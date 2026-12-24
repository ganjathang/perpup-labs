//! Writes a declaration so that it can be read in one way only.
//!
//! Every constant starts with `@` and shows all arguments and universes, every universe parameter
//! starts with `$`. A part of a name that is not a plain word stands in «», so it cannot pass for
//! syntax. Every bound variable has a name that no other bound variable or constant of the
//! text has, so none can hide another. Every character outside ASCII in a name or a string is written as
//! `\u{..}`.
//!
//! Two different statements therefore give two different texts, as long as the constants in them
//! mean the same. A text shows the names of constants and not what stands behind them.

use nanoda_lib::env::Declar;
use nanoda_lib::expr::{BinderStyle, Expr};
use nanoda_lib::level::Level;
use nanoda_lib::name::Name;
use nanoda_lib::util::{ExprPtr, LevelPtr, LevelsPtr, NamePtr, TcCtx};
use std::collections::HashSet;

const MAX_BYTES: usize = 200_000;
/// Nested brackets. Chains of arguments and of binders do not count.
const MAX_DEPTH: usize = 200;
const WORDS: [&str; 7] = ["Prop", "Type", "Sort", "fun", "let", "proj", "max"];

pub struct TooLong;

struct Writer<'x, 't, 'p> {
    ctx: &'x TcCtx<'t, 'p>,
    out: String,
    scope: Vec<String>,
    used: HashSet<String>,
    depth: usize,
}

/// ASCII only. A letter from another alphabet can look like a Latin one, so it is written as a number.
fn plain(c: char) -> bool {
    c.is_ascii_graphic()
}

fn is_word(text: &str) -> bool {
    text.starts_with(|c: char| c == '_' || (plain(c) && c.is_alphabetic()))
        && text.chars().all(|c| matches!(c, '_' | '\'' | '!' | '?') || (plain(c) && c.is_alphanumeric()))
}

fn escape(c: char) -> String { format!("\\u{{{:x}}}", c as u32) }

fn visible(c: char) -> String { if plain(c) || c == ' ' { c.to_string() } else { escape(c) } }

/// A name with every part in «» that is not a plain word. Numbers without «» are number parts.
fn name_text<'t, 'p: 't>(ctx: &TcCtx<'t, 'p>, n: NamePtr<'t>) -> String {
    let (parent, part) = match ctx.read_name(n) {
        Name::Anon => return "[anonymous]".to_string(),
        Name::Str(p, s, _) => {
            let text = ctx.read_string(s);
            let quoted = || format!("«{}»", text.chars().map(|c| if matches!(c, '«' | '»' | '\\') { escape(c) } else { visible(c) }).collect::<String>());
            (p, if is_word(text) { text.to_string() } else { quoted() })
        }
        Name::Num(p, i, _) => (p, i.to_string()),
    };
    match ctx.read_name(parent) {
        Name::Anon => part,
        _ => format!("{}.{part}", name_text(ctx, parent)),
    }
}

impl<'t, 'p: 't> Writer<'_, 't, 'p> {
    fn put(&mut self, text: &str) -> Result<(), TooLong> {
        self.out.push_str(text);
        if self.out.len() > MAX_BYTES { Err(TooLong) } else { Ok(()) }
    }

    fn constant(&self, name: NamePtr<'t>, levels: LevelsPtr<'t>) -> String {
        format!("@{}{}", name_text(self.ctx, name), self.levels(levels))
    }

    fn levels(&self, levels: LevelsPtr<'t>) -> String {
        let all: Vec<String> = self.ctx.read_levels(levels).iter().map(|l| self.level(*l)).collect();
        if all.is_empty() { String::new() } else { format!(".{{{}}}", all.join(", ")) }
    }

    fn level(&self, mut l: LevelPtr<'t>) -> String {
        let mut plus = 0;
        while let Level::Succ(inner, _) = self.ctx.read_level(l) {
            (l, plus) = (inner, plus + 1);
        }
        let base = match self.ctx.read_level(l) {
            Level::Zero => return plus.to_string(),
            Level::Param(n, _) => format!("${}", name_text(self.ctx, n)),
            Level::Max(a, b, _) => format!("(max {} {})", self.level(a), self.level(b)),
            Level::IMax(a, b, _) => format!("(imax {} {})", self.level(a), self.level(b)),
            Level::Succ(..) => unreachable!("removed above"),
        };
        if plus == 0 { base } else { format!("({base}+{plus})") }
    }

    /// A new name close to the original one. It never comes back, not even after its scope.
    fn bind(&mut self, original: NamePtr<'t>) -> String {
        let word = match self.ctx.read_name(original) {
            Name::Str(_, s, _) => self.ctx.read_string(s).to_string(),
            _ => String::new(),
        };
        let fine = word.starts_with(|c: char| plain(c) && c.is_alphabetic())
            && word.chars().all(|c| plain(c) && (c.is_alphanumeric() || matches!(c, '_' | '\'')))
            && !WORDS.contains(&word.as_str());
        let base = if fine { word } else { "x".to_string() };
        let mut name = base.clone();
        for n in 1.. {
            if self.used.insert(name.clone()) {
                break;
            }
            name = format!("{base}_{n}");
        }
        name
    }

    fn nested(&mut self, e: ExprPtr<'t>) -> Result<(), TooLong> {
        let simple = match self.ctx.read_expr(e) {
            Expr::Var { .. } | Expr::Const { .. } | Expr::NatLit { .. } | Expr::StringLit { .. } | Expr::Proj { .. } => true,
            Expr::Sort { level, .. } => matches!(self.ctx.read_level(level), Level::Zero),
            _ => false,
        };
        if simple {
            return self.expr(e);
        }
        self.put("(")?;
        self.expr(e)?;
        self.put(")")
    }

    fn expr(&mut self, e: ExprPtr<'t>) -> Result<(), TooLong> {
        self.depth += 1;
        if self.depth > MAX_DEPTH {
            return Err(TooLong);
        }
        let outer = self.scope.len();
        self.chain(e)?;
        self.scope.truncate(outer);
        self.depth -= 1;
        Ok(())
    }

    /// Follows binders to the right without going deeper.
    fn chain(&mut self, mut e: ExprPtr<'t>) -> Result<(), TooLong> {
        loop {
            match self.ctx.read_expr(e) {
                Expr::Pi { binder_name, binder_style, binder_type, body, .. } => {
                    self.binder("∀ ", binder_name, binder_style, binder_type, ", ")?;
                    e = body;
                }
                Expr::Lambda { binder_name, binder_style, binder_type, body, .. } => {
                    self.binder("fun ", binder_name, binder_style, binder_type, " => ")?;
                    e = body;
                }
                Expr::Let { binder_name, binder_type, val, body, .. } => {
                    let name = self.bind(binder_name);
                    self.put(&format!("let {name} : "))?;
                    self.expr(binder_type)?;
                    self.put(" := ")?;
                    self.expr(val)?;
                    self.put("; ")?;
                    self.scope.push(name);
                    e = body;
                }
                _ => return self.simple(e),
            }
        }
    }

    fn binder(
        &mut self, word: &str, name: NamePtr<'t>, style: BinderStyle, kind: ExprPtr<'t>, end: &str,
    ) -> Result<(), TooLong> {
        let (open, close) = match style {
            BinderStyle::Default => ("(", ")"),
            BinderStyle::Implicit => ("{", "}"),
            BinderStyle::StrictImplicit => ("{{", "}}"),
            BinderStyle::InstanceImplicit => ("[", "]"),
        };
        let name = self.bind(name);
        self.put(&format!("{word}{open}{name} : "))?;
        self.expr(kind)?;
        self.scope.push(name);
        self.put(close)?;
        self.put(end)
    }

    fn simple(&mut self, e: ExprPtr<'t>) -> Result<(), TooLong> {
        match self.ctx.read_expr(e) {
            Expr::Var { dbj_idx, .. } => {
                let at = self.scope.len().checked_sub(1 + usize::from(dbj_idx)).expect("the kernel refused loose variables");
                let name = self.scope[at].clone();
                self.put(&name)
            }
            Expr::Sort { level, .. } => match self.level(level).as_str() {
                "0" => self.put("Prop"),
                "1" => self.put("Type"),
                other => self.put(&format!("Sort {other}")),
            },
            Expr::Const { name, levels, .. } => self.put(&self.constant(name, levels)),
            Expr::App { .. } => {
                let (mut fun, mut args) = (e, Vec::new());
                while let Expr::App { fun: f, arg, .. } = self.ctx.read_expr(fun) {
                    args.push(arg);
                    fun = f;
                }
                self.nested(fun)?;
                for arg in args.into_iter().rev() {
                    self.put(" ")?;
                    self.nested(arg)?;
                }
                Ok(())
            }
            Expr::Proj { ty_name, idx, structure, .. } => {
                self.put(&format!("(proj @{} {} ", name_text(self.ctx, ty_name), idx + 1))?;
                self.nested(structure)?;
                self.put(")")
            }
            Expr::NatLit { ptr, .. } => self.put(&self.ctx.read_bignum(ptr).expect("a number literal has a value").to_string()),
            Expr::StringLit { ptr, .. } => {
                let text = self.ctx.read_string(ptr).replace('\\', "\\\\").replace('"', "\\\"");
                self.put(&format!("\"{}\"", text.chars().map(visible).collect::<String>()))
            }
            Expr::Pi { .. } | Expr::Lambda { .. } | Expr::Let { .. } => unreachable!("handled by chain"),
            Expr::Local { .. } => unreachable!("the reader refused free variables"),
        }
    }
}

/// Names of all constants in the text. Variables have to stay away from them.
fn taken<'t, 'p: 't>(ctx: &TcCtx<'t, 'p>, roots: &[ExprPtr<'t>]) -> HashSet<String> {
    let (mut todo, mut seen, mut out) = (roots.to_vec(), HashSet::new(), HashSet::new());
    while let Some(e) = todo.pop() {
        if !seen.insert(e) {
            continue;
        }
        match ctx.read_expr(e) {
            Expr::Const { name, .. } => {
                out.insert(name_text(ctx, name));
            }
            Expr::App { fun, arg, .. } => todo.extend([fun, arg]),
            Expr::Pi { binder_type, body, .. } | Expr::Lambda { binder_type, body, .. } => todo.extend([binder_type, body]),
            Expr::Let { binder_type, val, body, .. } => todo.extend([binder_type, val, body]),
            Expr::Proj { ty_name, structure, .. } => {
                out.insert(name_text(ctx, ty_name));
                todo.push(structure);
            }
            _ => {}
        }
    }
    out
}

/// Kind, name and statement. A definition also shows its content, because its meaning is there. An
/// inductive type shows its type only, so its text does not tell which constructors it has.
pub fn write<'t, 'p: 't>(ctx: &TcCtx<'t, 'p>, d: &Declar<'t>) -> Result<String, TooLong> {
    let (word, value) = match d {
        Declar::Axiom { .. } => ("axiom", None),
        Declar::Theorem { .. } => ("theorem", None),
        Declar::Opaque { .. } => ("opaque", None),
        Declar::Definition { val, .. } => ("def", Some(*val)),
        Declar::Quot { .. } => ("quotient", None),
        Declar::Inductive(_) => ("inductive", None),
        Declar::Constructor(_) => ("constructor", None),
        Declar::Recursor(_) => ("recursor", None),
    };
    let info = d.info();
    let mut used = taken(ctx, &[Some(info.ty), value].into_iter().flatten().collect::<Vec<_>>());
    used.insert(name_text(ctx, info.name));
    let mut w = Writer { ctx, out: String::new(), scope: Vec::new(), used, depth: 0 };
    let head = format!("{word} {} : ", w.constant(info.name, info.uparams));
    w.put(&head)?;
    w.expr(info.ty)?;
    if let Some(value) = value {
        w.put(" := ")?;
        w.expr(value)?;
    }
    Ok(w.out)
}
