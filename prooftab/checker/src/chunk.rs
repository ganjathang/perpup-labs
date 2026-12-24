//! Checks one file and says exactly what was checked and what was only assumed.
//!
//! A chunk alone proves nothing about its assumptions. `join.js` accepts a set of reports only
//! when every assumption of every chunk was checked, in the same form, somewhere in the set.

use crate::claim::{self, Request};
use crate::columns::{Decoder, MAGIC};
use crate::fingerprint::{units, Fingerprints};
use crate::sha256::hex;
use crate::statement;
use nanoda_lib::env::Declar;
use nanoda_lib::parser::parse_export_file;
use nanoda_lib::pretty_printer::PpOptions;
use nanoda_lib::util::Config;
use std::collections::HashSet;
use std::io::{BufRead, Read};
use std::sync::Mutex;

pub const PHASE_READ: u32 = 0;
pub const PHASE_FINGERPRINT: u32 = 1;
pub const PHASE_CHECK: u32 = 2;
const READ_REPORTS: usize = 100;

pub type Progress = fn(phase: u32, done: usize, total: usize, name: &str);

/// Where the work stands, for the text of a refusal or a crash.
pub static POSITION: Mutex<String> = Mutex::new(String::new());

fn position(text: String) { *POSITION.lock().unwrap() = text; }

/// Gives nanoda one export line at a time, from plain text or from the short form in `columns.rs`.
struct ExportReader {
    source: Source,
    current: Vec<u8>,
    used: usize,
    line: usize,
    reported: usize,
    progress: Progress,
}

enum Source {
    Text { bytes: Vec<u8>, at: usize },
    Columns(Decoder),
}

impl ExportReader {
    fn new(bytes: Vec<u8>, progress: Progress) -> Result<Self, String> {
        let source =
            if bytes.starts_with(MAGIC) { Source::Columns(Decoder::new(bytes)?) } else { Source::Text { bytes, at: 0 } };
        Ok(ExportReader { source, current: Vec::new(), used: 0, line: 0, reported: 0, progress })
    }

    fn next_line(&mut self) -> std::io::Result<()> {
        self.used = 0;
        self.current.clear();
        let (done, total) = match &mut self.source {
            Source::Text { bytes, at } => {
                let rest = &bytes[*at..];
                let end = rest.iter().position(|b| *b == b'\n').map_or(rest.len(), |i| i + 1);
                self.current.extend_from_slice(&rest[..end]);
                *at += end;
                (*at, bytes.len())
            }
            Source::Columns(decoder) => {
                if let Some(line) = decoder.line().map_err(std::io::Error::other)? {
                    self.current.extend_from_slice(line.as_bytes());
                    self.current.push(b'\n');
                }
                decoder.progress()
            }
        };
        self.line += usize::from(!self.current.is_empty());
        if done - self.reported >= total / READ_REPORTS || (done == total && self.reported != total) {
            self.reported = done;
            position(format!("near line {}", self.line));
            (self.progress)(PHASE_READ, done, total, "");
        }
        Ok(())
    }
}

impl Read for ExportReader {
    fn read(&mut self, out: &mut [u8]) -> std::io::Result<usize> {
        let n = self.fill_buf()?.read(out)?;
        self.consume(n);
        Ok(n)
    }
}

impl BufRead for ExportReader {
    fn fill_buf(&mut self) -> std::io::Result<&[u8]> {
        if self.used == self.current.len() {
            self.next_line()?;
        }
        Ok(&self.current[self.used..])
    }
    fn consume(&mut self, n: usize) { self.used += n }
}

/// Every axiom is let in here and listed in the report as an assumption. The joiner judges each
/// one by the fingerprint of its statement, never by its name alone.
fn config() -> Config {
    Config {
        export_file_path: None,
        use_stdin: true,
        permitted_axioms: None,
        unpermitted_axiom_hard_error: false,
        num_threads: 1,
        stack_size_bytes: 1,
        nat_extension: true,
        string_extension: true,
        pp_declars: None,
        unknown_pp_declar_hard_error: false,
        pp_options: PpOptions::new_default(),
        pp_output_path: None,
        pp_to_stdout: false,
        print_success_message: false,
        print_axioms: false,
        unsafe_permit_all_axioms: true,
    }
}

pub fn json(s: &str) -> String {
    let mut out = String::with_capacity(s.len() + 2);
    out.push('"');
    for c in s.chars() {
        match c {
            '"' => out.push_str("\\\""),
            '\\' => out.push_str("\\\\"),
            c if c.is_control() => out.push_str(&format!("\\u{:04x}", c as u32)),
            c => out.push(c),
        }
    }
    out.push('"');
    out
}

/// "all", or positions of units such as "3-17,20".
fn selected(ranges: &str, count: usize) -> Result<Vec<bool>, String> {
    if ranges == "all" {
        return Ok(vec![true; count]);
    }
    let mut out = vec![false; count];
    for part in ranges.split(',').filter(|p| !p.is_empty()) {
        let (from, to) = part.split_once('-').unwrap_or((part, part));
        let number = |s: &str| s.parse::<usize>().map_err(|_| format!("bad range {part}"));
        let (from, to) = (number(from)?, number(to)?);
        out.get_mut(from..=to).ok_or_else(|| format!("range {part} is outside the file"))?.fill(true);
    }
    Ok(out)
}

fn kind(d: &Declar) -> &'static str {
    match d {
        Declar::Axiom { .. } => "axiom",
        Declar::Theorem { .. } => "theorem",
        Declar::Opaque { .. } => "opaque",
        Declar::Definition { .. } => "definition",
        Declar::Quot { .. } => "quotient",
        Declar::Inductive(_) | Declar::Constructor(_) | Declar::Recursor(_) => "inductive",
    }
}

/// Returns one JSON line with counts and the texts asked for in `show`, then one line per unit.
/// A line of `show` is a name, or a request for bytes as in `claim.rs`.
/// Only checked declarations get a text, and each text comes with the fingerprint in its line.
/// The lines: kind, checked or assumed, statement hash, full hash, names. Tabs separate.
/// With empty `ranges` nothing is checked and every unit is reported as assumed.
pub fn check_chunk(bytes: Vec<u8>, ranges: &str, show: &str, progress: Progress) -> Result<String, String> {
    position("before the first line".to_string());
    let reader = ExportReader::new(bytes, progress)?;
    let (file, skipped) = parse_export_file(reader, config()).map_err(|e| e.to_string())?;
    if !skipped.is_empty() {
        return Err(format!("the checker skipped {skipped:?}"));
    }
    let units = units(&file);
    let check = selected(ranges, units.len())?;
    let request = show.lines().find_map(Request::parse);
    let show: HashSet<&str> = show.lines().filter(|l| !l.contains('\t')).collect();

    let mut lines = Vec::with_capacity(units.len());
    let mut texts = Vec::new();
    let mut labels = Vec::with_capacity(units.len());
    let mut arguments = Vec::new();
    file.with_ctx(|ctx| -> Result<(), String> {
        let mut prints = Fingerprints::new(ctx);
        for (i, unit) in units.iter().enumerate() {
            let names: Vec<String> = unit.iter().map(|d| prints.name_text(d.info().name)).collect();
            position(format!("fingerprint of {}", names[0]));
            let print = prints.unit(unit)?;
            let kind = kind(unit[0]);
            // An axiom has nothing that could be checked away. It always stays an assumption.
            let state = if check[i] && kind != "axiom" { "checked" } else { "assumed" };
            let statement = if matches!(kind, "axiom" | "theorem" | "opaque") { hex(&print.statement) } else { "-".into() };
            let full = if kind == "axiom" { "-".into() } else { hex(&print.full) };
            if state == "checked" {
                let hash = if statement == "-" { &full } else { &statement };
                for (d, name) in unit.iter().zip(&names).filter(|(_, n)| show.contains(n.as_str())) {
                    let text = statement::write(ctx, d).map_or("null".to_string(), |t| json(&t));
                    texts.push(format!("{}:{{\"hash\":\"{hash}\",\"text\":{text}}}", json(name)));
                }
            }
            if let (Some(request), Declar::Theorem { info, .. }, "checked") = (&request, unit[0], state) {
                if names[0] == request.theorem {
                    arguments = claim::arguments(ctx, &mut prints, info)?;
                }
            }
            lines.push(format!("{kind}\t{state}\t{statement}\t{full}\t{}", names.join("\t")));
            labels.push(names.into_iter().next().expect("a unit has a name"));
            if i % 256 == 0 || i + 1 == units.len() {
                progress(PHASE_FINGERPRINT, i + 1, units.len(), "");
            }
        }
        Ok(())
    })?;

    let total = check.iter().filter(|c| **c).count();
    let mut done = 0;
    let mut claim = String::new();
    for ((unit, label), _) in units.iter().zip(&labels).zip(&check).filter(|(_, c)| **c) {
        position(format!("declaration {} of {total}, {label}", done + 1));
        progress(PHASE_CHECK, done, total, label);
        unit.iter().for_each(|d| file.check_declar(d));
        if let (Some(request), Declar::Theorem { info, .. }) = (&request, unit[0]) {
            if label == request.theorem {
                claim = format!(",\"claim\":{{{}:{}}}", json(label), claim::read(&file, *info, request, &arguments)?);
            }
        }
        done += 1;
    }
    progress(PHASE_CHECK, done, total, "");
    position("after the kernel checks".to_string());

    let head = format!(
        "{{\"declarations\":{},\"units\":{},\"checked\":{done},\"shown\":{{{}}}{claim}}}",
        file.declars.len(),
        units.len(),
        texts.join(",")
    );
    lines.insert(0, head);
    Ok(lines.join("\n"))
}
