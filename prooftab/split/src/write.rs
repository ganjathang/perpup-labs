//! Builds one chunk: the tables it needs, renumbered, and its declarations in the original order.

use crate::columns::{Column, Encoder, Op};
use crate::export::{Export, Expr, Id, Kind, Level, Name, Unit};
use serde_json::{json, Value};

const UNUSED: Id = Id::MAX;

/// Old index to new index. `mark` first, then `number` once.
struct Table(Vec<Id>);

impl Table {
    fn new(len: usize) -> Self { Table(vec![UNUSED; len]) }
    fn mark(&mut self, i: Id) -> bool { std::mem::replace(&mut self.0[i as usize], 0) == UNUSED }
    fn number(&mut self, first: Id) {
        self.0.iter_mut().filter(|v| **v != UNUSED).zip(first..).for_each(|(v, i)| *v = i)
    }
    fn get(&self, i: Id) -> Id {
        assert_ne!(self.0[i as usize], UNUSED);
        self.0[i as usize]
    }
}

pub struct Tables<'e> {
    export: &'e Export,
    names: Table,
    levels: Table,
    exprs: Table,
    param_of: &'e std::collections::HashMap<Id, Id>,
    stack: Vec<Id>,
}

fn id(v: &Value) -> Id { v.as_u64().expect("index") as Id }

/// Calls `f` for every index in a declaration, with the field that says which table it points to.
fn each_index(kind: Kind, json: &mut Value, statement_only: bool, f: &mut dyn FnMut(&str, &mut Value)) {
    let body = json.as_object_mut().and_then(|o| o.values_mut().next()).expect("declaration");
    let mut visit = |d: &mut Value| {
        for (key, value) in d.as_object_mut().expect("object") {
            match key.as_str() {
                "name" | "induct" => f("name", value),
                "type" => f("expr", value),
                "value" if !statement_only => f("expr", value),
                "all" | "ctors" => value.as_array_mut().expect("list").iter_mut().for_each(|v| f("name", v)),
                "levelParams" => value.as_array_mut().expect("list").iter_mut().for_each(|v| f("param", v)),
                "rules" => value.as_array_mut().expect("list").iter_mut().for_each(|r| {
                    f("name", &mut r["ctor"]);
                    f("expr", &mut r["rhs"]);
                }),
                _ => {}
            }
        }
    };
    if kind == Kind::Inductive {
        for part in ["types", "ctors", "recs"] {
            body[part].as_array_mut().expect("part").iter_mut().for_each(&mut visit);
        }
    } else {
        visit(body)
    }
}

/// The statement of a theorem or opaque constant, written as an axiom.
fn statement(unit: &Unit) -> Value {
    let body = unit.json.as_object().and_then(|o| o.values().next()).expect("declaration");
    json!({ "axiom": {
        "isUnsafe": false, "levelParams": body["levelParams"], "name": body["name"], "type": body["type"],
    }})
}

impl<'e> Tables<'e> {
    pub fn new(export: &'e Export, param_of: &'e std::collections::HashMap<Id, Id>) -> Self {
        Tables {
            export,
            param_of,
            names: Table::new(export.names.len()),
            levels: Table::new(export.levels.len()),
            exprs: Table::new(export.exprs.len()),
            stack: Vec::new(),
        }
    }

    fn mark_name(&mut self, mut n: Id) {
        while n != 0 && self.names.mark(n) {
            n = match self.export.names[n as usize] {
                Name::Str(p, _) | Name::Num(p, _) => p,
                Name::Anonymous => 0,
            }
        }
    }

    fn mark_level(&mut self, l: Id) {
        let mut todo = vec![l];
        while let Some(l) = todo.pop() {
            if l == 0 || !self.levels.mark(l) {
                continue;
            }
            match self.export.levels[l as usize] {
                Level::Zero => {}
                Level::Succ(a) => todo.push(a),
                Level::Max(a, b) | Level::IMax(a, b) => todo.extend([a, b]),
                Level::Param(n) => self.mark_name(n),
            }
        }
    }

    fn mark_expr(&mut self, e: Id) {
        let export = self.export;
        self.stack.push(e);
        while let Some(e) = self.stack.pop() {
            if !self.exprs.mark(e) {
                continue;
            }
            match &export.exprs[e as usize] {
                Expr::Var(_) | Expr::Nat(_) | Expr::Str(_) => {}
                Expr::Sort(l) => self.mark_level(*l),
                Expr::Const(n, us) => {
                    self.mark_name(*n);
                    us.iter().for_each(|u| self.mark_level(*u));
                }
                Expr::App(a, b) => self.stack.extend([*a, *b]),
                Expr::Lam { name, ty, body, .. } => {
                    self.mark_name(*name);
                    self.stack.extend([*ty, *body]);
                }
                Expr::Let(l) => {
                    self.mark_name(l.name);
                    self.stack.extend([l.ty, l.value, l.body]);
                }
                Expr::Proj { ty, of, .. } => {
                    self.mark_name(*ty);
                    self.stack.push(*of);
                }
            }
        }
    }

    /// `units` in the original order; the flag says that only the statement is written.
    pub fn write(mut self, units: &[(usize, bool)]) -> Vec<u8> {
        let export = self.export;
        let mut declarations: Vec<(Kind, bool, Value)> = units
            .iter()
            .map(|(u, short)| {
                let unit = &export.units[*u];
                (unit.kind, *short, if *short { statement(unit) } else { unit.json.clone() })
            })
            .collect();
        for (kind, short, json) in &mut declarations {
            each_index(*kind, json, *short, &mut |table, v| match table {
                "name" => self.mark_name(id(v)),
                "expr" => self.mark_expr(id(v)),
                _ => {
                    self.mark_name(id(v));
                    self.mark_level(self.param_of[&id(v)])
                }
            });
        }
        self.names.0[0] = 0;
        self.levels.0[0] = 0;
        self.names.number(0);
        self.levels.number(0);
        self.exprs.number(0);

        let mut out = Encoder::default();
        self.write_tables(&mut out);
        for (kind, short, json) in &mut declarations {
            each_index(*kind, json, *short, &mut |table, v| {
                *v = Value::from(if table == "expr" { self.exprs.get(id(v)) } else { self.names.get(id(v)) })
            });
            out.op(Op::Plain as u8);
            out.text(Column::Plain, &json.to_string());
        }
        out.finish()
    }

    fn write_tables(&self, out: &mut Encoder) {
        let used = |t: &Table, first: usize| -> Vec<usize> { (first..t.0.len()).filter(|i| t.0[*i] != UNUSED).collect() };
        let text = |s: &str| serde_json::to_string(s).expect("string");
        out.op(Op::Plain as u8);
        out.text(Column::Plain, &self.export.meta);
        for i in used(&self.names, 1) {
            let mut start = |op: Op, parent: Id| {
                out.op(op as u8);
                out.number(Column::NameParent, u64::from(self.names.0[i] - self.names.get(parent)));
            };
            match &self.export.names[i] {
                Name::Str(p, s) => {
                    start(Op::NameText, *p);
                    out.text(Column::NameText, &text(s));
                }
                Name::Num(p, n) => {
                    start(Op::NameNumber, *p);
                    out.number(Column::NameNumber, *n);
                }
                Name::Anonymous => unreachable!(),
            }
        }
        for i in used(&self.levels, 1) {
            let at = |l: Id| self.levels.get(l);
            let (op, parts) = match self.export.levels[i] {
                Level::Succ(a) => (Op::Succ, vec![at(a)]),
                Level::Max(a, b) => (Op::Max, vec![at(a), at(b)]),
                Level::IMax(a, b) => (Op::IMax, vec![at(a), at(b)]),
                Level::Param(n) => (Op::Param, vec![self.names.get(n)]),
                Level::Zero => unreachable!(),
            };
            out.op(op as u8);
            parts.into_iter().for_each(|p| out.number(Column::Level, p.into()));
        }
        for i in used(&self.exprs, 0) {
            let back = |e: Id| u64::from(self.exprs.0[i] - self.exprs.get(e));
            let name = |n: Id| u64::from(self.names.get(n));
            match &self.export.exprs[i] {
                Expr::App(a, b) => {
                    out.op(Op::App as u8);
                    out.number(Column::AppFn, back(*a));
                    out.number(Column::AppArg, back(*b));
                }
                Expr::Lam { pi, name: n, info, ty, body } => {
                    out.op(if *pi { Op::Pi } else { Op::Lambda } as u8 + *info as u8);
                    out.number(Column::BinderBody, back(*body));
                    out.number(Column::BinderName, name(*n));
                    out.number(Column::BinderType, back(*ty));
                }
                Expr::Const(n, us) => {
                    out.op(Op::Const as u8);
                    out.number(Column::ConstName, name(*n));
                    out.number(Column::ConstLevels, us.len() as u64);
                    us.iter().for_each(|u| out.number(Column::ConstLevels, self.levels.get(*u).into()));
                }
                Expr::Var(v) => {
                    out.op(Op::Var as u8);
                    out.number(Column::Var, (*v).into());
                }
                Expr::Sort(l) => {
                    out.op(Op::Sort as u8);
                    out.number(Column::Sort, self.levels.get(*l).into());
                }
                Expr::Let(l) => {
                    out.op(if l.nondep { Op::LetNondep } else { Op::Let } as u8);
                    out.number(Column::BinderBody, back(l.body));
                    out.number(Column::BinderName, name(l.name));
                    out.number(Column::BinderType, back(l.ty));
                    out.number(Column::LetValue, back(l.value));
                }
                Expr::Proj { ty, idx, of } => {
                    out.op(Op::Proj as u8);
                    out.number(Column::ProjIndex, (*idx).into());
                    out.number(Column::ProjOf, back(*of));
                    out.number(Column::ProjType, name(*ty));
                }
                Expr::Nat(v) => {
                    out.op(Op::Nat as u8);
                    out.text(Column::Literal, &text(v));
                }
                Expr::Str(s) => {
                    out.op(Op::Text as u8);
                    out.text(Column::Literal, &text(s));
                }
            }
        }
    }
}
