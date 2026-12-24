//! A short form of a lean4export file: the same lines in the same order, stored by column.
//!
//! References become distances to the current line and every field gets its own column, which
//! compresses far better. Nothing here has to be trusted: the decoder writes ordinary export lines,
//! and only what nanoda reads from them is fingerprinted and checked.
//!
//! Layout: `MAGIC`, then the byte length of each column, then the columns. Numbers are LEB128.

pub const MAGIC: &[u8] = b"PROOFTAB-PART-1\n";

/// One byte per line says what the line is.
#[derive(Clone, Copy)]
pub enum Op {
    App = 0,
    Lambda = 1,
    Pi = 5,
    Const = 9,
    Var = 10,
    Let = 11,
    LetNondep = 12,
    Proj = 13,
    Sort = 14,
    Nat = 15,
    Text = 16,
    NameText = 17,
    NameNumber = 18,
    Succ = 19,
    Max = 20,
    IMax = 21,
    Param = 22,
    /// A declaration or the metadata, kept as text.
    Plain = 23,
}

#[derive(Clone, Copy)]
pub enum Column {
    Ops,
    AppFn,
    AppArg,
    BinderType,
    BinderBody,
    BinderName,
    ConstName,
    ConstLevels,
    Var,
    LetValue,
    ProjType,
    ProjIndex,
    ProjOf,
    Sort,
    Literal,
    NameParent,
    NameText,
    NameNumber,
    Level,
    Plain,
}
const COLUMNS: usize = Column::Plain as usize + 1;
const BRACKETS: [&str; 4] = ["default", "implicit", "strictImplicit", "instImplicit"];

fn push_number(out: &mut Vec<u8>, mut n: u64) {
    while n > 127 {
        out.push(n as u8 | 128);
        n >>= 7;
    }
    out.push(n as u8);
}

#[derive(Default)]
pub struct Encoder {
    columns: [Vec<u8>; COLUMNS],
}

impl Encoder {
    pub fn op(&mut self, op: u8) { self.columns[Column::Ops as usize].push(op) }
    pub fn number(&mut self, column: Column, n: u64) { push_number(&mut self.columns[column as usize], n) }
    /// Text ends with a zero byte. JSON text never contains one.
    pub fn text(&mut self, column: Column, text: &str) {
        assert!(!text.contains(['\0', '\n']));
        self.columns[column as usize].extend_from_slice(text.as_bytes());
        self.columns[column as usize].push(0);
    }
    pub fn finish(self) -> Vec<u8> {
        let mut out = MAGIC.to_vec();
        self.columns.iter().for_each(|c| push_number(&mut out, c.len() as u64));
        self.columns.iter().for_each(|c| out.extend_from_slice(c));
        out
    }
}

pub struct Decoder {
    bytes: Vec<u8>,
    at: [usize; COLUMNS],
    end: [usize; COLUMNS],
    names: u64,
    levels: u64,
    exprs: u64,
}

type Text = Result<String, String>;

impl Decoder {
    pub fn new(bytes: Vec<u8>) -> Result<Self, String> {
        if !bytes.starts_with(MAGIC) {
            return Err("not a ProofTab part".to_string());
        }
        let mut d = Decoder { at: [MAGIC.len(); COLUMNS], end: [bytes.len(); COLUMNS], bytes, names: 1, levels: 1, exprs: 0 };
        let mut lengths = [0usize; COLUMNS];
        for length in &mut lengths {
            *length = d.number(Column::Ops)? as usize;
        }
        let mut start = d.at[0];
        for (i, length) in lengths.into_iter().enumerate() {
            d.at[i] = start;
            start = start.checked_add(length).filter(|end| *end <= d.bytes.len()).ok_or("a column is cut off")?;
            d.end[i] = start;
        }
        if start != d.bytes.len() {
            return Err("extra bytes after the last column".to_string());
        }
        Ok(d)
    }

    /// Bytes of the line column read so far, and its length.
    pub fn progress(&self) -> (usize, usize) {
        let done: usize = self.at.iter().sum::<usize>();
        let start: usize = self.end.iter().sum();
        let left = start - done;
        (self.bytes.len() - left, self.bytes.len())
    }

    fn byte(&mut self, column: Column) -> Result<u8, String> {
        let i = column as usize;
        if self.at[i] >= self.end[i] {
            return Err("a column ends too early".to_string());
        }
        self.at[i] += 1;
        Ok(self.bytes[self.at[i] - 1])
    }

    fn number(&mut self, column: Column) -> Result<u64, String> {
        let mut out = 0u64;
        for shift in (0..63).step_by(7) {
            let byte = self.byte(column)?;
            out |= u64::from(byte & 127) << shift;
            if byte < 128 {
                return Ok(out);
            }
        }
        Err("number too long".to_string())
    }

    fn text(&mut self, column: Column) -> Text {
        let i = column as usize;
        let rest = &self.bytes[self.at[i]..self.end[i]];
        let length = rest.iter().position(|b| *b == 0).ok_or("text without an end")?;
        let text = std::str::from_utf8(&rest[..length]).map_err(|e| e.to_string())?;
        if text.contains('\n') {
            return Err("line break inside a line".to_string());
        }
        self.at[i] += length + 1;
        Ok(text.to_string())
    }

    /// A stored distance back from line `from`, as the number of the line meant.
    fn back(&mut self, column: Column, from: u64) -> Result<u64, String> {
        from.checked_sub(self.number(column)?).ok_or_else(|| "reference before the first line".to_string())
    }

    /// The next export line, or `None` at the end.
    pub fn line(&mut self) -> Result<Option<String>, String> {
        use Column as C;
        let ops = C::Ops as usize;
        if self.at[ops] == self.end[ops] {
            return if self.at == self.end { Ok(None) } else { Err("a column is longer than needed".to_string()) };
        }
        let op = self.byte(C::Ops)?;
        let (name, level, expr) = (self.names, self.levels, self.exprs);
        match op {
            17..=18 => self.names += 1,
            19..=22 => self.levels += 1,
            0..=16 => self.exprs += 1,
            _ => {}
        }
        Ok(Some(match op {
            0 => format!(r#"{{"app":{{"arg":{},"fn":{}}},"ie":{expr}}}"#, self.back(C::AppArg, expr)?, self.back(C::AppFn, expr)?),
            1..=8 => format!(
                r#"{{"{}":{{"binderInfo":"{}","body":{},"name":{},"type":{}}},"ie":{expr}}}"#,
                if op < 5 { "lam" } else { "forallE" },
                BRACKETS[usize::from((op - 1) % 4)],
                self.back(C::BinderBody, expr)?,
                self.number(C::BinderName)?,
                self.back(C::BinderType, expr)?,
            ),
            9 => {
                let count = self.number(C::ConstLevels)?;
                let mut levels = Vec::new();
                for _ in 0..count {
                    levels.push(self.number(C::ConstLevels)?.to_string());
                }
                format!(r#"{{"const":{{"name":{},"us":[{}]}},"ie":{expr}}}"#, self.number(C::ConstName)?, levels.join(","))
            }
            10 => format!(r#"{{"bvar":{},"ie":{expr}}}"#, self.number(C::Var)?),
            11 | 12 => format!(
                r#"{{"ie":{expr},"letE":{{"body":{},"name":{},"nondep":{},"type":{},"value":{}}}}}"#,
                self.back(C::BinderBody, expr)?,
                self.number(C::BinderName)?,
                op == 12,
                self.back(C::BinderType, expr)?,
                self.back(C::LetValue, expr)?,
            ),
            13 => format!(
                r#"{{"ie":{expr},"proj":{{"idx":{},"struct":{},"typeName":{}}}}}"#,
                self.number(C::ProjIndex)?,
                self.back(C::ProjOf, expr)?,
                self.number(C::ProjType)?,
            ),
            14 => format!(r#"{{"ie":{expr},"sort":{}}}"#, self.number(C::Sort)?),
            15 => format!(r#"{{"ie":{expr},"natVal":{}}}"#, self.text(C::Literal)?),
            16 => format!(r#"{{"ie":{expr},"strVal":{}}}"#, self.text(C::Literal)?),
            17 => format!(r#"{{"in":{name},"str":{{"pre":{},"str":{}}}}}"#, self.back(C::NameParent, name)?, self.text(C::NameText)?),
            18 => format!(r#"{{"in":{name},"num":{{"i":{},"pre":{}}}}}"#, self.number(C::NameNumber)?, self.back(C::NameParent, name)?),
            19 => format!(r#"{{"il":{level},"succ":{}}}"#, self.number(C::Level)?),
            20 => format!(r#"{{"il":{level},"max":[{},{}]}}"#, self.number(C::Level)?, self.number(C::Level)?),
            21 => format!(r#"{{"il":{level},"imax":[{},{}]}}"#, self.number(C::Level)?, self.number(C::Level)?),
            22 => format!(r#"{{"il":{level},"param":{}}}"#, self.number(C::Level)?),
            23 => self.text(C::Plain)?,
            _ => return Err(format!("unknown line kind {op}")),
        }))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample() -> Vec<u8> {
        let mut e = Encoder::default();
        e.op(Op::Plain as u8);
        e.text(Column::Plain, r#"{"meta":{}}"#);
        e.op(Op::NameText as u8);
        e.number(Column::NameParent, 1);
        e.text(Column::NameText, r#""Nat""#);
        e.op(Op::Var as u8);
        e.number(Column::Var, 300);
        e.op(Op::App as u8);
        e.number(Column::AppFn, 1);
        e.number(Column::AppArg, 1);
        e.finish()
    }

    fn lines(bytes: Vec<u8>) -> Result<Vec<String>, String> {
        let mut d = Decoder::new(bytes)?;
        let mut out = Vec::new();
        while let Some(line) = d.line()? {
            out.push(line);
        }
        Ok(out)
    }

    #[test]
    fn gives_back_the_lines() {
        let want = [r#"{"meta":{}}"#, r#"{"in":1,"str":{"pre":0,"str":"Nat"}}"#, r#"{"bvar":300,"ie":0}"#, r#"{"app":{"arg":0,"fn":0},"ie":1}"#];
        assert_eq!(lines(sample()).unwrap(), want);
    }

    #[test]
    fn refuses_every_shortened_file_and_extra_bytes() {
        let good = sample();
        for length in 0..good.len() {
            assert!(lines(good[..length].to_vec()).is_err(), "accepted {length} bytes");
        }
        assert!(lines([good, vec![0]].concat()).is_err());
    }
}
