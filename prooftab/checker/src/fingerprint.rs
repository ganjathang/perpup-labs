//! Fingerprints of declarations, computed from what nanoda has read and will check.
//!
//! A fingerprint covers the declaration and, through every constant it mentions, everything
//! behind it. Of a theorem, an opaque constant or an axiom only the statement is visible from
//! outside, so mentioning it brings in the fingerprint of the statement and not of the proof.
//! Two chunks that agree on a fingerprint therefore agree on the whole meaning.
//!
//! Left out, because the kernel gives them no meaning: names of bound variables, the kind of
//! bracket around them, and the `nondep` mark of `let`. The exporter keeps whichever spelling it
//! met first, so these differ between two exports of the same library.

use crate::sha256::{sha256, Hash};
use nanoda_lib::env::{Declar, DeclarInfo, ReducibilityHint};
use nanoda_lib::expr::Expr;
use nanoda_lib::level::Level;
use nanoda_lib::name::Name;
use nanoda_lib::util::{ExportFile, ExprPtr, LevelPtr, LevelsPtr, NamePtr, TcCtx};
use std::collections::HashMap;

/// Collects the parts of one hash input. Every part has a fixed length or a length prefix.
struct Input(Vec<u8>);

impl Input {
    fn new(tag: u8) -> Self { Input(vec![tag]) }
    fn hash(mut self, h: &Hash) -> Self {
        self.0.extend_from_slice(h);
        self
    }
    fn number(mut self, n: u64) -> Self {
        self.0.extend_from_slice(&n.to_le_bytes());
        self
    }
    fn bytes(self, b: &[u8]) -> Self {
        let mut out = self.number(b.len() as u64);
        out.0.extend_from_slice(b);
        out
    }
    fn done(self) -> Hash { sha256(&self.0) }
}

mod tag {
    pub const ANONYMOUS: u8 = 0;
    pub const NAME_TEXT: u8 = 1;
    pub const NAME_NUMBER: u8 = 2;
    pub const ZERO: u8 = 10;
    pub const SUCC: u8 = 11;
    pub const MAX: u8 = 12;
    pub const IMAX: u8 = 13;
    pub const PARAM: u8 = 14;
    pub const VAR: u8 = 20;
    pub const SORT: u8 = 21;
    pub const CONST: u8 = 22;
    pub const APP: u8 = 23;
    pub const LAMBDA: u8 = 24;
    pub const PI: u8 = 25;
    pub const LET: u8 = 26;
    pub const PROJ: u8 = 27;
    pub const NAT: u8 = 28;
    pub const STRING: u8 = 29;
    pub const STATEMENT: u8 = 40;
    pub const THEOREM: u8 = 41;
    pub const OPAQUE: u8 = 42;
    pub const DEFINITION: u8 = 43;
    pub const QUOT: u8 = 44;
    pub const BLOCK: u8 = 45;
    pub const TYPE: u8 = 46;
    pub const CONSTRUCTOR: u8 = 47;
    pub const RECURSOR: u8 = 48;
    pub const RULE: u8 = 49;
    /// Stands for "the block that is being hashed" where a block mentions itself.
    pub const SELF: u8 = 60;
}

#[derive(Clone, Copy)]
pub struct Fingerprint {
    /// Name, universe parameters and type.
    pub statement: Hash,
    /// The statement and everything else in the declaration.
    pub full: Hash,
    /// What a declaration that mentions this one depends on.
    pub outside: Hash,
}

pub struct Fingerprints<'x, 't, 'p> {
    ctx: &'x TcCtx<'t, 'p>,
    names: HashMap<NamePtr<'t>, Hash>,
    levels: HashMap<LevelPtr<'t>, Hash>,
    exprs: Vec<Option<Hash>>,
    outside: HashMap<NamePtr<'t>, Hash>,
    /// A name that nobody could tell from another one on a screen.
    hidden: Option<String>,
}

impl<'x, 't, 'p: 't> Fingerprints<'x, 't, 'p> {
    pub fn new(ctx: &'x TcCtx<'t, 'p>) -> Self {
        Fingerprints { ctx, names: HashMap::new(), levels: HashMap::new(), exprs: Vec::new(), outside: HashMap::new(), hidden: None }
    }

    fn name(&mut self, n: NamePtr<'t>) -> Hash {
        if let Some(h) = self.names.get(&n) {
            return *h;
        }
        let h = match self.ctx.read_name(n) {
            Name::Anon => Input::new(tag::ANONYMOUS),
            Name::Str(p, s, _) => {
                let p = self.name(p);
                let text = self.ctx.read_string(s);
                if text.contains(invisible) {
                    self.hidden.get_or_insert_with(|| text.chars().map(|c| if invisible(c) { c.escape_unicode().to_string() } else { c.to_string() }).collect());
                }
                Input::new(tag::NAME_TEXT).hash(&p).bytes(text.as_bytes())
            }
            Name::Num(p, i, _) => {
                let p = self.name(p);
                Input::new(tag::NAME_NUMBER).hash(&p).number(i)
            }
        }
        .done();
        self.names.insert(n, h);
        h
    }

    fn level(&mut self, l: LevelPtr<'t>) -> Hash {
        if let Some(h) = self.levels.get(&l) {
            return *h;
        }
        let h = match self.ctx.read_level(l) {
            Level::Zero => Input::new(tag::ZERO),
            Level::Succ(a, _) => {
                let a = self.level(a);
                Input::new(tag::SUCC).hash(&a)
            }
            Level::Max(a, b, _) => {
                let (a, b) = (self.level(a), self.level(b));
                Input::new(tag::MAX).hash(&a).hash(&b)
            }
            Level::IMax(a, b, _) => {
                let (a, b) = (self.level(a), self.level(b));
                Input::new(tag::IMAX).hash(&a).hash(&b)
            }
            Level::Param(n, _) => {
                let n = self.name(n);
                Input::new(tag::PARAM).hash(&n)
            }
        }
        .done();
        self.levels.insert(l, h);
        h
    }

    fn level_list(&mut self, mut input: Input, ls: LevelsPtr<'t>) -> Input {
        let ls = self.ctx.read_levels(ls);
        input = input.number(ls.len() as u64);
        for l in ls.iter() {
            input = input.hash(&self.level(*l));
        }
        input
    }

    fn mentioned(&self, n: NamePtr<'t>, block: &[NamePtr<'t>]) -> Result<Hash, String> {
        if block.contains(&n) {
            return Ok(Input::new(tag::SELF).done());
        }
        self.outside.get(&n).copied().ok_or_else(|| format!("{:?} is used before it is declared", self.ctx.debug_print(n)))
    }

    /// Hashes `root` without recursion. `local` replaces the shared memory inside a block, because
    /// there the names of the block mean "this block" and not a finished declaration.
    fn expr(
        &mut self,
        root: ExprPtr<'t>,
        block: &[NamePtr<'t>],
        local: &mut HashMap<ExprPtr<'t>, Hash>,
    ) -> Result<Hash, String> {
        let mut stack = vec![root];
        while let Some(&e) = stack.last() {
            if self.known(e, block, local).is_some() {
                stack.pop();
                continue;
            }
            let expr = self.ctx.read_expr(e);
            let (children, count) = match expr {
                Expr::App { fun, arg, .. } => ([fun, arg, arg], 2),
                Expr::Pi { binder_type, body, .. } | Expr::Lambda { binder_type, body, .. } => {
                    ([binder_type, body, body], 2)
                }
                Expr::Let { binder_type, val, body, .. } => ([binder_type, val, body], 3),
                Expr::Proj { structure, .. } => ([structure; 3], 1),
                _ => ([e; 3], 0),
            };
            let before = stack.len();
            let mut found = [[0u8; 32]; 3];
            for i in 0..count {
                match self.known(children[i], block, local) {
                    Some(h) => found[i] = h,
                    None => stack.push(children[i]),
                }
            }
            if stack.len() > before {
                continue;
            }
            let h = self.node(expr, &found, block)?;
            if !block.is_empty() {
                local.insert(e, h);
            } else {
                if self.exprs.len() <= e.idx() {
                    self.exprs.resize(e.idx() + 1, None);
                }
                self.exprs[e.idx()] = Some(h);
            }
            stack.pop();
        }
        Ok(self.known(root, block, local).expect("just computed"))
    }

    fn known(&self, e: ExprPtr<'t>, block: &[NamePtr<'t>], local: &HashMap<ExprPtr<'t>, Hash>) -> Option<Hash> {
        if block.is_empty() {
            self.exprs.get(e.idx()).copied().flatten()
        } else {
            local.get(&e).copied()
        }
    }

    fn node(&mut self, expr: Expr<'t>, child: &[Hash; 3], block: &[NamePtr<'t>]) -> Result<Hash, String> {
        Ok(match expr {
            Expr::Var { dbj_idx, .. } => Input::new(tag::VAR).number(dbj_idx.into()),
            Expr::Sort { level, .. } => Input::new(tag::SORT).hash(&self.level(level)),
            Expr::Const { name, levels, .. } => {
                let input = Input::new(tag::CONST).hash(&self.name(name)).hash(&self.mentioned(name, block)?);
                self.level_list(input, levels)
            }
            Expr::App { .. } => Input::new(tag::APP).hash(&child[0]).hash(&child[1]),
            Expr::Lambda { .. } => Input::new(tag::LAMBDA).hash(&child[0]).hash(&child[1]),
            Expr::Pi { .. } => Input::new(tag::PI).hash(&child[0]).hash(&child[1]),
            Expr::Let { .. } => Input::new(tag::LET).hash(&child[0]).hash(&child[1]).hash(&child[2]),
            Expr::Proj { ty_name, idx, .. } => Input::new(tag::PROJ)
                .hash(&self.name(ty_name))
                .hash(&self.mentioned(ty_name, block)?)
                .number(idx as u64)
                .hash(&child[0]),
            Expr::NatLit { ptr, .. } => {
                Input::new(tag::NAT).bytes(&self.ctx.read_bignum(ptr).ok_or("number literal without value")?.to_bytes_le())
            }
            Expr::StringLit { ptr, .. } => Input::new(tag::STRING).bytes(self.ctx.read_string(ptr).as_bytes()),
            Expr::Local { .. } => return Err("free variable in the file".to_string()),
        }
        .done())
    }

    fn statement(
        &mut self,
        info: &DeclarInfo<'t>,
        block: &[NamePtr<'t>],
        local: &mut HashMap<ExprPtr<'t>, Hash>,
    ) -> Result<Hash, String> {
        let input = Input::new(tag::STATEMENT).hash(&self.name(info.name));
        let input = self.level_list(input, info.uparams);
        Ok(input.hash(&self.expr(info.ty, block, local)?).done())
    }

    /// One declaration, or all members of one inductive block in file order.
    pub fn unit(&mut self, members: &[&Declar<'t>]) -> Result<Fingerprint, String> {
        let print = self.print(members)?;
        self.hidden.take().map_or(Ok(print), |name| Err(format!("a name has invisible characters: {name}")))
    }

    /// An expression of a declaration that `unit` has already seen.
    pub fn of_expr(&mut self, e: ExprPtr<'t>) -> Result<Hash, String> { self.expr(e, &[], &mut HashMap::new()) }

    fn print(&mut self, members: &[&Declar<'t>]) -> Result<Fingerprint, String> {
        let mut local = HashMap::new();
        let first = members[0];
        let is_block = matches!(first, Declar::Inductive(_) | Declar::Constructor(_) | Declar::Recursor(_));
        if is_block {
            return self.block(members, &mut local);
        }
        let statement = self.statement(first.info(), &[], &mut local)?;
        let mut with_value = |f: &mut Self, tag, val| -> Result<Input, String> {
            Ok(Input::new(tag).hash(&statement).hash(&f.expr(val, &[], &mut local)?))
        };
        let (full, only_statement_visible) = match first {
            Declar::Axiom { .. } => (statement, true),
            Declar::Theorem { val, .. } => (with_value(self, tag::THEOREM, *val)?.done(), true),
            Declar::Opaque { val, .. } => (with_value(self, tag::OPAQUE, *val)?.done(), true),
            Declar::Definition { val, hint, .. } => {
                let (kind, height) = match hint {
                    ReducibilityHint::Opaque => (0, 0),
                    ReducibilityHint::Regular(h) => (1, u64::from(*h)),
                    ReducibilityHint::Abbrev => (2, 0),
                };
                (with_value(self, tag::DEFINITION, *val)?.number(kind).number(height).done(), false)
            }
            Declar::Quot { .. } => (Input::new(tag::QUOT).hash(&statement).done(), false),
            _ => unreachable!("blocks are handled above"),
        };
        let outside = if only_statement_visible { statement } else { full };
        self.outside.insert(first.info().name, outside);
        Ok(Fingerprint { statement, full, outside })
    }

    fn block(
        &mut self,
        members: &[&Declar<'t>],
        local: &mut HashMap<ExprPtr<'t>, Hash>,
    ) -> Result<Fingerprint, String> {
        let names: Vec<NamePtr<'t>> = members.iter().map(|d| d.info().name).collect();
        let mut input = Input::new(tag::BLOCK).number(members.len() as u64);
        for member in members {
            let statement = self.statement(member.info(), &names, local)?;
            let list = |f: &mut Self, mut input: Input, names: &[NamePtr<'t>]| {
                input = input.number(names.len() as u64);
                for n in names {
                    input = input.hash(&f.name(*n));
                }
                input
            };
            let part = match member {
                Declar::Inductive(d) => {
                    let part = Input::new(tag::TYPE)
                        .hash(&statement)
                        .number(d.is_recursive.into())
                        .number(d.is_nested.into())
                        .number(d.num_params.into())
                        .number(d.num_indices.into());
                    let part = list(self, part, &d.all_ind_names);
                    list(self, part, &d.all_ctor_names)
                }
                Declar::Constructor(d) => Input::new(tag::CONSTRUCTOR)
                    .hash(&statement)
                    .hash(&self.name(d.inductive_name))
                    .number(d.ctor_idx.into())
                    .number(d.num_params.into())
                    .number(d.num_fields.into()),
                Declar::Recursor(d) => {
                    let part = Input::new(tag::RECURSOR)
                        .hash(&statement)
                        .number(d.num_params.into())
                        .number(d.num_indices.into())
                        .number(d.num_motives.into())
                        .number(d.num_minors.into())
                        .number(d.is_k.into());
                    let mut part = list(self, part, &d.all_inductives).number(d.rec_rules.len() as u64);
                    for rule in d.rec_rules.iter() {
                        let value = self.expr(rule.val, &names, local)?;
                        let rule = Input::new(tag::RULE)
                            .hash(&self.name(rule.ctor_name))
                            .number(rule.ctor_telescope_size_wo_params.into())
                            .hash(&value);
                        part = part.hash(&rule.done());
                    }
                    part
                }
                _ => return Err("an inductive block contains another kind of declaration".to_string()),
            };
            input = input.hash(&part.done());
        }
        let full = input.done();
        for name in names {
            self.outside.insert(name, full);
        }
        Ok(Fingerprint { statement: full, full, outside: full })
    }

    /// The name as text. Different names never give the same text: a part is put in «» when it
    /// contains anything that could be read as a separator, a number or an escape.
    pub fn name_text(&self, n: NamePtr<'t>) -> String {
        let (parent, part) = match self.ctx.read_name(n) {
            Name::Anon => return "[anonymous]".to_string(),
            Name::Str(p, s, _) => (p, quote(self.ctx.read_string(s))),
            Name::Num(p, i, _) => (p, i.to_string()),
        };
        match self.ctx.read_name(parent) {
            Name::Anon => part,
            _ => format!("{}.{part}", self.name_text(parent)),
        }
    }
}

/// Control characters, blanks other than the space, and characters without any picture of their own.
fn invisible(c: char) -> bool {
    c.is_control()
        || (c.is_whitespace() && c != ' ')
        || matches!(u32::from(c),
            0xad | 0x34f | 0x600..=0x605 | 0x61c | 0x6dd | 0x70f | 0x890..=0x891 | 0x8e2 | 0x115f..=0x1160 | 0x17b4..=0x17b5
            | 0x180b..=0x180f | 0x200b..=0x200f | 0x202a..=0x202e | 0x2060..=0x206f | 0x2800 | 0x3164 | 0xfe00..=0xfe0f | 0xfeff
            | 0xffa0 | 0xfff0..=0xfffb | 0x110bd | 0x110cd | 0x13430..=0x1343f | 0x1bca0..=0x1bca3 | 0x1d173..=0x1d17a | 0xe0000..=0xe0fff)
}

fn quote(part: &str) -> String {
    let odd = |c: char| matches!(c, '.' | '«' | '»' | '\\' | '[') || c.is_control() || c.is_whitespace();
    if !part.is_empty() && !part.starts_with(|c: char| c.is_ascii_digit()) && !part.contains(odd) {
        return part.to_string();
    }
    let escape = |c: char| if matches!(c, '«' | '»' | '\\') || c.is_control() { format!("\\u{{{:x}}}", c as u32) } else { c.to_string() };
    format!("«{}»", part.chars().map(escape).collect::<String>())
}

/// The declarations of the file as units: single declarations, or whole inductive blocks.
pub fn units<'a, 'p>(file: &'a ExportFile<'p>) -> Vec<Vec<&'a Declar<'p>>> {
    let all: Vec<&Declar> = file.declars.values().collect();
    let mut out = Vec::new();
    let mut at = 0;
    while at < all.len() {
        let size = file.mutual_block_sizes.get(&all[at].info().name).map_or(1, |(_, size)| *size);
        out.push(all[at..at + size].to_vec());
        at += size;
    }
    out
}
