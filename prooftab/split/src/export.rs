//! Reads a lean4export file (format 3.1.0) into compact tables.
//!
//! Nothing here is trusted. A wrong split can only make the browser refuse.

use serde::Deserialize;
use serde_json::Value;
use std::collections::HashMap;
use std::io::{BufRead, BufReader};

pub type Id = u32;

pub enum Name {
    Anonymous,
    Str(Id, String),
    Num(Id, u64),
}

#[derive(Clone)]
pub enum Level {
    Zero,
    Succ(Id),
    Max(Id, Id),
    IMax(Id, Id),
    Param(Id),
}

pub enum Expr {
    Var(u32),
    Sort(Id),
    Const(Id, Box<[Id]>),
    App(Id, Id),
    Lam { pi: bool, name: Id, info: BinderInfo, ty: Id, body: Id },
    Let(Box<Let>),
    Proj { ty: Id, idx: u32, of: Id },
    Nat(Box<str>),
    Str(Box<str>),
}

#[derive(Deserialize)]
pub struct Let {
    pub name: Id,
    #[serde(rename = "type")]
    pub ty: Id,
    pub value: Id,
    pub body: Id,
    pub nondep: bool,
}

#[derive(Clone, Copy, Deserialize)]
pub enum BinderInfo {
    #[serde(rename = "default")]
    Default,
    #[serde(rename = "implicit")]
    Implicit,
    #[serde(rename = "strictImplicit")]
    StrictImplicit,
    #[serde(rename = "instImplicit")]
    InstImplicit,
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Kind {
    Axiom,
    Theorem,
    Opaque,
    Definition,
    Quot,
    Inductive,
}

impl Kind {
    /// The kernel never looks inside a finished theorem or an opaque constant unless it
    /// unfolds a theorem on purpose. Later chunks get only the statement.
    pub fn statement_is_enough(self) -> bool { matches!(self, Kind::Theorem | Kind::Opaque) }
}

/// One declaration line. An inductive block with its constructors and recursors is one unit.
pub struct Unit {
    pub kind: Kind,
    pub json: Value,
    pub names: Vec<Id>,
    pub bytes: usize,
}

pub struct Export {
    pub meta: String,
    pub names: Vec<Name>,
    pub levels: Vec<Level>,
    pub exprs: Vec<Expr>,
    pub units: Vec<Unit>,
    pub unit_of: HashMap<Id, usize>,
}

#[derive(Deserialize)]
struct StrName { pre: Id, str: String }
#[derive(Deserialize)]
struct NumName { pre: Id, i: u64 }
#[derive(Deserialize)]
struct ConstExpr { name: Id, us: Vec<Id> }
#[derive(Deserialize)]
struct AppExpr { r#fn: Id, arg: Id }
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Binder { name: Id, r#type: Id, body: Id, binder_info: BinderInfo }
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ProjExpr { type_name: Id, idx: u32, r#struct: Id }

/// All table lines share this shape: one index field and one content field.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Line {
    r#in: Option<Id>,
    il: Option<Id>,
    ie: Option<Id>,
    str: Option<StrName>,
    num: Option<NumName>,
    succ: Option<Id>,
    max: Option<[Id; 2]>,
    imax: Option<[Id; 2]>,
    param: Option<Id>,
    bvar: Option<u32>,
    sort: Option<Id>,
    r#const: Option<ConstExpr>,
    app: Option<AppExpr>,
    lam: Option<Binder>,
    #[serde(rename = "forallE")]
    forall: Option<Binder>,
    #[serde(rename = "letE")]
    r#let: Option<Let>,
    proj: Option<ProjExpr>,
    nat_val: Option<String>,
    str_val: Option<String>,
}

fn id(v: &Value) -> Id { v.as_u64().expect("index expected") as Id }

fn unit(line: &str, bytes: usize) -> Unit {
    let json: Value = serde_json::from_str(line).expect("declaration line");
    let (key, body) = json.as_object().and_then(|o| o.iter().next()).expect("declaration object");
    let kind = match key.as_str() {
        "axiom" => Kind::Axiom,
        "thm" => Kind::Theorem,
        "opaque" => Kind::Opaque,
        "def" => Kind::Definition,
        "quot" => Kind::Quot,
        "inductive" => Kind::Inductive,
        other => panic!("unknown declaration kind {other}"),
    };
    let names = if kind == Kind::Inductive {
        ["types", "ctors", "recs"]
            .iter()
            .flat_map(|part| body[*part].as_array().expect("block part"))
            .map(|d| id(&d["name"]))
            .collect()
    } else {
        vec![id(&body["name"])]
    };
    Unit { kind, names, bytes, json }
}

pub fn read(path: &str) -> Export {
    let mut reader = BufReader::with_capacity(1 << 20, std::fs::File::open(path).expect("open export"));
    let mut meta = String::new();
    reader.read_line(&mut meta).expect("read");
    assert!(meta.starts_with("{\"meta\""), "the first line has to be the metadata");
    let mut out = Export {
        meta: meta.trim_end().to_string(),
        names: vec![Name::Anonymous],
        levels: vec![Level::Zero],
        exprs: Vec::new(),
        units: Vec::new(),
        unit_of: HashMap::new(),
    };
    let mut line = String::new();
    let mut bytes = 0;
    loop {
        line.clear();
        if reader.read_line(&mut line).expect("read") == 0 {
            return out;
        }
        bytes += line.len();
        let is_unit = ["{\"thm\"", "{\"def\"", "{\"inductive\"", "{\"axiom\"", "{\"opaque\"", "{\"quot\""]
            .iter()
            .any(|p| line.starts_with(p));
        if is_unit {
            let unit = unit(&line, std::mem::take(&mut bytes));
            for name in &unit.names {
                assert!(out.unit_of.insert(*name, out.units.len()).is_none(), "declared twice");
            }
            out.units.push(unit);
            continue;
        }
        let l: Line = serde_json::from_str(&line).expect("table line");
        if let Some(i) = l.r#in {
            assert_eq!(i as usize, out.names.len());
            out.names.push(match (l.str, l.num) {
                (Some(s), _) => Name::Str(s.pre, s.str),
                (_, Some(n)) => Name::Num(n.pre, n.i),
                _ => panic!("unknown name line {line}"),
            });
        } else if let Some(i) = l.il {
            assert_eq!(i as usize, out.levels.len());
            out.levels.push(match (l.succ, l.max, l.imax, l.param) {
                (Some(a), ..) => Level::Succ(a),
                (_, Some([a, b]), ..) => Level::Max(a, b),
                (_, _, Some([a, b]), _) => Level::IMax(a, b),
                (.., Some(n)) => Level::Param(n),
                _ => panic!("unknown level line {line}"),
            });
        } else if let Some(i) = l.ie {
            assert_eq!(i as usize, out.exprs.len());
            let binder = |b: Binder, pi| Expr::Lam { pi, name: b.name, info: b.binder_info, ty: b.r#type, body: b.body };
            let expr = if let Some(a) = l.app {
                Expr::App(a.r#fn, a.arg)
            } else if let Some(b) = l.lam {
                binder(b, false)
            } else if let Some(b) = l.forall {
                binder(b, true)
            } else if let Some(c) = l.r#const {
                Expr::Const(c.name, c.us.into())
            } else if let Some(v) = l.bvar {
                Expr::Var(v)
            } else if let Some(s) = l.sort {
                Expr::Sort(s)
            } else if let Some(x) = l.r#let {
                Expr::Let(Box::new(x))
            } else if let Some(p) = l.proj {
                Expr::Proj { ty: p.type_name, idx: p.idx, of: p.r#struct }
            } else if let Some(n) = l.nat_val {
                Expr::Nat(n.into())
            } else if let Some(s) = l.str_val {
                Expr::Str(s.into())
            } else {
                panic!("unknown expression line {line}")
            };
            out.exprs.push(expr);
        } else {
            panic!("unknown line {line}");
        }
    }
}

impl Export {
    pub fn name(&self, id: Id) -> String {
        match &self.names[id as usize] {
            Name::Anonymous => String::new(),
            Name::Str(0, s) => s.clone(),
            Name::Num(0, n) => n.to_string(),
            Name::Str(p, s) => format!("{}.{s}", self.name(*p)),
            Name::Num(p, n) => format!("{}.{n}", self.name(*p)),
        }
    }
}
