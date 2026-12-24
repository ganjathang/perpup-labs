//! Takes the bytes out of a checked statement such as `ChainRefines elfBytes … entry`.
//!
//! nanoda itself computes the value of the chosen argument. Here only the finished result is read:
//! constructors, list cells and numbers. Names prove nothing, so whoever uses the bytes has to
//! compare the fingerprint of the relation, which covers all of these types, with a known one.

use crate::chunk::json;
use crate::fingerprint::Fingerprints;
use crate::sha256::hex;
use nanoda_lib::env::{DeclarInfo, EnvLimit};
use nanoda_lib::expr::Expr;
use nanoda_lib::tc::TypeChecker;
use nanoda_lib::util::{ExportFile, ExprPtr, NamePtr, TcCtx};

const MAX_BYTES: usize = 16 * 1024 * 1024;

/// Which argument of which relation holds the bytes. Written `theorem<TAB>relation<TAB>position`.
pub struct Request<'a> {
    pub theorem: &'a str,
    relation: &'a str,
    argument: usize,
}

impl<'a> Request<'a> {
    pub fn parse(line: &'a str) -> Option<Self> {
        let mut parts = line.split('\t');
        let (theorem, relation, argument) = (parts.next()?, parts.next()?, parts.next()?.parse().ok()?);
        Some(Request { theorem, relation, argument })
    }
}

struct Reader<'a, 'x, 't, 'p> {
    tc: &'a mut TypeChecker<'x, 't, 'p>,
}

impl<'t, 'p: 't> Reader<'_, '_, 't, 'p> {
    /// Computes `e` and returns the last arguments of the constructor `name`, or nothing when it is another one.
    fn constructor(&mut self, e: ExprPtr<'t>, name: &str, fields: usize) -> Option<Vec<ExprPtr<'t>>> {
        let (head, mut args) = self.apply(e);
        let Expr::Const { name: found, .. } = self.tc.ctx.read_expr(head) else { return None };
        if self.name(found) != name || args.len() < fields {
            return None;
        }
        Some(args.split_off(args.len() - fields))
    }

    fn name(&self, n: NamePtr<'t>) -> String { Fingerprints::new(self.tc.ctx).name_text(n) }

    fn apply(&mut self, e: ExprPtr<'t>) -> (ExprPtr<'t>, Vec<ExprPtr<'t>>) {
        let value = self.tc.whnf(e);
        split(self.tc.ctx, value)
    }

    fn byte(&mut self, e: ExprPtr<'t>) -> Option<u8> {
        let bits = self.constructor(e, "UInt8.ofBitVec", 1)?[0];
        let fin = self.constructor(bits, "BitVec.ofFin", 1)?[0];
        let value = self.constructor(fin, "Fin.mk", 2)?[0];
        let value = self.tc.whnf(value);
        match self.tc.ctx.read_expr(value) {
            Expr::NatLit { ptr, .. } => u8::try_from(self.tc.ctx.read_bignum(ptr)?).ok(),
            _ => (self.constructor(value, "Nat.zero", 0).is_some()).then_some(0),
        }
    }

    fn bytes(&mut self, e: ExprPtr<'t>) -> Option<Vec<u8>> {
        let array = self.constructor(e, "ByteArray.mk", 1)?[0];
        let mut list = self.constructor(array, "Array.mk", 1)?[0];
        let mut out = Vec::new();
        while let Some(cell) = self.constructor(list, "List.cons", 2) {
            out.push(self.byte(cell[0])?);
            list = cell[1];
            if out.len() > MAX_BYTES {
                return None;
            }
        }
        self.constructor(list, "List.nil", 0).map(|_| out)
    }
}

/// `R a b c` as `R` and its arguments.
fn split<'t, 'p: 't>(ctx: &TcCtx<'t, 'p>, mut head: ExprPtr<'t>) -> (ExprPtr<'t>, Vec<ExprPtr<'t>>) {
    let mut args = Vec::new();
    while let Expr::App { fun, arg, .. } = ctx.read_expr(head) {
        args.push(arg);
        head = fun;
    }
    args.reverse();
    (head, args)
}

/// Fingerprints of the arguments, for a statement that `prints` has already seen.
pub fn arguments<'t, 'p: 't>(ctx: &TcCtx<'t, 'p>, prints: &mut Fingerprints<'_, 't, 'p>, info: &DeclarInfo<'t>) -> Result<Vec<String>, String> {
    split(ctx, info.ty).1.into_iter().map(|arg| prints.of_expr(arg).map(|h| hex(&h))).collect()
}

/// One JSON object: what was asked, the fingerprints of all arguments and the bytes in hex.
pub fn read<'p>(file: &ExportFile<'p>, info: DeclarInfo<'p>, request: &Request, arguments: &[String]) -> Result<String, String> {
    file.with_ctx(|ctx| {
        let (head, args) = split(ctx, info.ty);
        let relation = match ctx.read_expr(head) {
            Expr::Const { name, .. } => Fingerprints::new(ctx).name_text(name),
            _ => String::new(),
        };
        if relation != request.relation || request.argument >= args.len() {
            return Err(format!("{} does not state {} about bytes", request.theorem, request.relation));
        }
        let bytes = ctx.with_tc(EnvLimit::ByName(info.name), |tc| Reader { tc }.bytes(args[request.argument]));
        let bytes = bytes.ok_or_else(|| format!("the bytes in {} cannot be read", request.theorem))?;
        let hex: String = bytes.iter().map(|b| format!("{b:02x}")).collect();
        let arguments: Vec<String> = arguments.iter().map(|h| json(h)).collect();
        let (relation, argument) = (json(&relation), request.argument);
        Ok(format!("{{\"relation\":{relation},\"argument\":{argument},\"arguments\":[{}],\"bytes\":\"{hex}\"}}", arguments.join(",")))
    })
}
