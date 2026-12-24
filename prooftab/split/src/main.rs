//! prooftab-split <export.ndjson> <out dir> [--target-mb N] [--keep NAME] [--apart PREFIX] [--covered FILE] [--only NAME] [--text]
//!
//! Cuts a lean4export file into chunks that nanoda can check one by one. See
//! HOW-IT-HOLDS.md for why the parts together prove the whole.

#[path = "../../checker/wrapper/src/columns.rs"]
#[allow(dead_code)]
mod columns;
mod export;
mod write;

use export::{read, Export, Expr, Id, Kind, Level};
use std::collections::{HashMap, HashSet};
use std::path::Path;

/// Units that a declaration mentions: in its statement, and in its full content.
struct Uses {
    statement: Vec<u32>,
    full: Vec<u32>,
}

/// The checker builds these by itself when it meets a literal.
const NAT_LITERAL: [&str; 1] = ["Nat"];
const STRING_LITERAL: [&str; 5] = ["Nat", "String", "String.ofList", "Char.ofNat", "List"];

fn uses(export: &Export) -> Vec<Uses> {
    let by_name: HashMap<String, u32> = export
        .unit_of
        .iter()
        .filter(|(n, _)| matches!(export.names[**n as usize], export::Name::Str(p, _) if p == 0 || matches!(export.names[p as usize], export::Name::Str(0, _))))
        .map(|(n, u)| (export.name(*n), *u as u32))
        .collect();
    let named = |names: &[&str]| -> Vec<u32> { names.iter().filter_map(|n| by_name.get(*n).copied()).collect() };
    let (nat, string, eq) = (named(&NAT_LITERAL), named(&STRING_LITERAL), named(&["Eq"]));

    let mut seen = vec![0u32; export.exprs.len()];
    let mut stamp = 0;
    let mut walk = |roots: Vec<Id>| -> Vec<u32> {
        stamp += 1;
        let mut found = HashSet::new();
        let mut stack = roots;
        let unit = |n: &Id| *export.unit_of.get(n).unwrap_or_else(|| panic!("{} is not declared", export.name(*n))) as u32;
        while let Some(e) = stack.pop() {
            if std::mem::replace(&mut seen[e as usize], stamp) == stamp {
                continue;
            }
            match &export.exprs[e as usize] {
                Expr::Var(_) | Expr::Sort(_) => {}
                Expr::Nat(_) => found.extend(&nat),
                Expr::Str(_) => found.extend(&string),
                Expr::Const(n, _) => {
                    found.insert(unit(n));
                }
                Expr::App(a, b) => stack.extend([*a, *b]),
                Expr::Lam { ty, body, .. } => stack.extend([*ty, *body]),
                Expr::Let(l) => stack.extend([l.ty, l.value, l.body]),
                Expr::Proj { ty, of, .. } => {
                    found.insert(unit(ty));
                    stack.push(*of);
                }
            }
        }
        let mut found: Vec<u32> = found.into_iter().collect();
        found.sort_unstable();
        found
    };
    let id = |v: &serde_json::Value| v.as_u64().expect("index") as Id;
    export
        .units
        .iter()
        .map(|unit| {
            let body = unit.json.as_object().and_then(|o| o.values().next()).expect("declaration");
            if unit.kind == Kind::Inductive {
                let mut roots = Vec::new();
                for part in ["types", "ctors", "recs"] {
                    for d in body[part].as_array().expect("part") {
                        roots.push(id(&d["type"]));
                        roots.extend(d["rules"].as_array().into_iter().flatten().map(|r| id(&r["rhs"])));
                    }
                }
                let full = walk(roots);
                return Uses { statement: full.clone(), full };
            }
            let mut statement = walk(vec![id(&body["type"])]);
            if unit.kind == Kind::Quot {
                statement.extend(&eq);
            }
            let full = match body.get("value") {
                Some(v) => walk(vec![id(&body["type"]), id(v)]),
                None => statement.clone(),
            };
            Uses { statement, full }
        })
        .collect()
}

/// Everything the chunk has to contain: its own units in full, and the rest as short as possible.
/// `rank` is the order of all units that every chunk follows.
fn contents(export: &Export, uses: &[Uses], own: &[usize], rank: &[usize]) -> Vec<(usize, bool)> {
    let own_set: HashSet<usize> = own.iter().copied().collect();
    let mut inside: HashMap<usize, bool> = HashMap::new();
    let mut todo: Vec<usize> = own.to_vec();
    while let Some(u) = todo.pop() {
        let short = !own_set.contains(&u) && export.units[u].kind.statement_is_enough();
        if inside.insert(u, short).is_some() {
            continue;
        }
        let needed = if short { &uses[u].statement } else { &uses[u].full };
        todo.extend(needed.iter().map(|n| *n as usize).filter(|n| !inside.contains_key(n)));
    }
    let mut all: Vec<_> = inside.into_iter().collect();
    all.sort_unstable_by_key(|(u, _)| rank[*u]);
    all
}

/// Positions inside the chunk, as "3-17,20", of the units the checker has to check itself.
fn ranges(contents: &[(usize, bool)], own: &HashSet<usize>) -> String {
    let mut out: Vec<(usize, usize)> = Vec::new();
    for (at, _) in contents.iter().enumerate().filter(|(_, (u, _))| own.contains(u)) {
        match out.last_mut() {
            Some((_, end)) if *end + 1 == at => *end = at,
            _ => out.push((at, at)),
        }
    }
    out.iter().map(|(a, b)| if a == b { a.to_string() } else { format!("{a}-{b}") }).collect::<Vec<_>>().join(",")
}

/// The part as ordinary lean4export text, for other checkers and for tests.
fn plain(part: Vec<u8>) -> Vec<u8> {
    let mut decoder = columns::Decoder::new(part).expect("own part");
    let mut out = Vec::new();
    while let Some(line) = decoder.line().expect("own part") {
        out.extend_from_slice(line.as_bytes());
        out.push(b'\n');
    }
    out
}

fn main() {
    let mut args = std::env::args().skip(1);
    let (input, out_dir) = (args.next().expect("export file"), args.next().expect("output folder"));
    let (mut target, mut only, mut keep, mut apart, mut covered) = (20.0f64, None, None, None, HashMap::new());
    let mut text = false;
    while let Some(flag) = args.next() {
        if flag == "--text" {
            text = true;
            continue;
        }
        let value = args.next().expect("value");
        match flag.as_str() {
            "--target-mb" => target = value.parse().expect("number"),
            "--only" => only = Some(value),
            // Leave out everything this declaration does not need.
            "--keep" => keep = Some(value),
            // Names that start like this go into parts of their own, so that the other parts can be reused.
            "--apart" => apart = Some(value),
            // Names whose content was already checked in another set of chunks, one per line, in
            // the order of that set.
            "--covered" => covered = std::fs::read_to_string(value).expect("read").lines().enumerate().map(|(i, l)| (l.to_string(), i)).collect(),
            _ => panic!("unknown flag {flag}"),
        }
    }
    let export = read(&input);
    let uses = uses(&export);
    let param_of: HashMap<Id, Id> = export
        .levels
        .iter()
        .enumerate()
        .filter_map(|(i, l)| if let Level::Param(n) = l { Some((*n, i as Id)) } else { None })
        .collect();

    let needed: Option<HashSet<usize>> = keep.map(|name| {
        let wanted = |unit: &export::Unit| unit.names.iter().any(|n| export.name(*n) == name);
        let mut todo = vec![export.units.iter().position(wanted).expect("--keep names a declaration of the file")];
        let mut found = HashSet::new();
        while let Some(u) = todo.pop() {
            if found.insert(u) {
                todo.extend(uses[u].full.iter().map(|n| *n as usize));
            }
        }
        found
    });

    let mut selected: Vec<(bool, usize)> = Vec::new();
    for (u, unit) in export.units.iter().enumerate() {
        let name = export.name(unit.names[0]);
        // An axiom has nothing to check. Chunks that mention it carry it, and the joiner judges it.
        let skip = unit.kind == Kind::Axiom
            || needed.as_ref().is_some_and(|n| !n.contains(&u))
            || covered.contains_key(&name)
            || only.as_ref().is_some_and(|o| *o != name);
        if !skip {
            selected.push((apart.as_ref().is_some_and(|p| name.starts_with(p.as_str())), u));
        }
    }
    selected.sort_unstable();
    let mut groups: Vec<Vec<usize>> = Vec::new();
    let (mut bytes, mut last) = (0, false);
    for (special, u) in selected {
        let size = export.units[u].bytes;
        if groups.is_empty() || special != last || (bytes > 0 && bytes + size > (target * 1e6) as usize) {
            groups.push(Vec::new());
            bytes = 0;
        }
        (bytes, last) = (bytes + size, special);
        groups.last_mut().expect("group").push(u);
    }

    // Two exports may list the same declarations in different orders. Covered ones keep the order of
    // the set they come from. None of them needs an uncovered one, so those can all come later.
    let rank: Vec<usize> = export
        .units
        .iter()
        .enumerate()
        .map(|(u, unit)| covered.get(&export.name(unit.names[0])).copied().unwrap_or(covered.len() + u))
        .collect();

    std::fs::create_dir_all(&out_dir).expect("output folder");
    let mut chunks = Vec::new();
    for (i, own) in groups.iter().enumerate() {
        let contents = contents(&export, &uses, own, &rank);
        let part = write::Tables::new(&export, &param_of).write(&contents);
        let (file, bytes) = if text { (format!("chunk-{i:03}.ndjson"), plain(part)) } else { (format!("chunk-{i:03}.part"), part) };
        let size = bytes.len();
        std::fs::write(Path::new(&out_dir).join(&file), bytes).expect("write chunk");
        let check = ranges(&contents, &own.iter().copied().collect());
        eprintln!("{file}: {:.1} MB, checks {}, carries {}", size as f64 / 1e6, own.len(), contents.len() - own.len());
        chunks.push(serde_json::json!({ "file": file, "bytes": size, "check": check, "checks": own.len(), "units": contents.len() }));
    }
    let manifest = serde_json::json!({ "chunks": chunks });
    std::fs::write(Path::new(&out_dir).join("chunks.json"), format!("{manifest:#}\n")).expect("manifest");
}
