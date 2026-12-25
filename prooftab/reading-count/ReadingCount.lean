/-
The counting rule. `#reading_count "names.txt" "files.tsv" "out.json"` walks each named theorem's *statement*
through Lean's environment and writes, per theorem, the declarations a reader needs to know what it says.

names.txt: one full theorem name per line. files.tsv: `module<TAB>source file` for every module whose
theorem statements are to be located.
-/
import Lean
open Lean Elab Command Meta

namespace ReadingCount

/-- Modules where reading stops: the language and its standard libraries. -/
def boundaryRoots : List Name := [`Init, `Std, `Lean, `Mathlib, `Batteries, `Aesop, `Qq, `ProofWidgets]

def moduleOf (env : Environment) (n : Name) : Name :=
  match env.getModuleIdxFor? n with
  | some i => env.header.moduleNames[i.toNat]!
  | none => env.header.mainModule

def isBoundary (m : Name) : Bool := boundaryRoots.contains m.getRoot

/-- The declaration whose source holds `n`: `n` itself, or the nearest enclosing name with a source range in the
same module (auxiliary declarations Lean generates, such as `f.match_1`, have none). -/
partial def sourceOf (n : Name) : CoreM (Option (Name × DeclarationRanges)) := do
  let env ← getEnv
  let rec go (c : Name) : CoreM (Option (Name × DeclarationRanges)) := do
    if c.isAnonymous then return none
    if env.contains c && moduleOf env c == moduleOf env n then
      if let some r ← findDeclarationRanges? c then
        -- an auxiliary matcher can carry a range of its own inside its parent; take the parent's
        let auxiliary := (← isMatcher c) || isAuxRecursor env c || isNoConfusion env c
        if !auxiliary then return some (c, r)
    go c.getPrefix
  go n

structure Walk where
  seen : NameSet := {}
  terms : Array Name := #[]
  theorems : Array Name := #[]
  opaques : Array Name := #[]
  irreducibles : Array Name := #[]
  axiomsMet : Array Name := #[]
  boundary : NameSet := {}

partial def visit (n : Name) : StateT Walk MetaM Unit := do
  if (← get).seen.contains n then return
  modify fun w => { w with seen := w.seen.insert n }
  let env ← getEnv
  let m := moduleOf env n
  if isBoundary m then
    modify fun w => { w with boundary := w.boundary.insert m }
    return
  let some info := env.find? n | throwError "unknown constant {n}"
  let follow (e : Expr) : StateT Walk MetaM Unit := e.getUsedConstants.forM visit
  let take : StateT Walk MetaM Unit := modify fun w => { w with terms := w.terms.push n }
  let proofMet : StateT Walk MetaM Unit := modify fun w => { w with theorems := w.theorems.push n }
  if (getReducibilityStatusCore env n) matches .irreducible then
    modify fun w => { w with irreducibles := w.irreducibles.push n }
  match info with
  | .thmInfo _ => proofMet
  | .defnInfo d =>
    -- a proof written as a `def` is a proof all the same
    if (← isProp d.type) then proofMet else take; follow d.type; follow d.value
  | .opaqueInfo o =>
    modify fun w => { w with opaques := w.opaques.push n }
    take; follow o.type
  | .axiomInfo a =>
    modify fun w => { w with axiomsMet := w.axiomsMet.push n }
    take; follow a.type
  | .inductInfo i =>
    take; follow i.type
    i.all.forM visit
    i.ctors.forM visit
  | .ctorInfo c => take; follow c.type; visit c.induct
  | .recInfo r => take; follow r.type; r.all.forM visit
  | .quotInfo q => take; follow q.type

/-- First and last line of the statement: from the `theorem` keyword to the end of its type. -/
def statementLines (file : String) (ranges : DeclarationRanges) : CommandElabM (Nat × Nat) := do
  let text ← IO.FS.readFile file
  let input := Parser.mkInputContext text file
  let start := input.fileMap.ofPosition ranges.range.pos
  let pmctx : Parser.ParserModuleContext :=
    { env := ← getEnv, options := ← getOptions, currNamespace := `PerpUpG0003, openDecls := [] }
  let (stx, _, messages) := Parser.parseCommand input pmctx { pos := start } {}
  let some thm := stx.find? (·.isOfKind ``Lean.Parser.Command.theorem)
    | throwError "no theorem at {file}:{ranges.range.pos.line}: {← messages.toList.mapM (·.data.toString)}"
  let some first := thm[0].getPos? | throwError "no position"
  let some last := thm[2].getTailPos? | throwError "no statement end"
  return ((input.fileMap.toPosition first).line, (input.fileMap.toPosition last).line)

def names (a : Array Name) : Json := toJson ((a.map toString).qsort (· < ·))

def countOne (files : Std.HashMap String String) (theoremName : Name) : CommandElabM Json := do
  let env ← getEnv
  let some (.thmInfo info) := env.find? theoremName | throwError "not a theorem: {theoremName}"
  let (_, walk) ← liftTermElabM <| (info.type.getUsedConstants.forM visit).run {}
  let mut terms : Array Json := #[]
  let mut unmapped : Array Name := #[]
  for n in walk.terms do
    let m := moduleOf env n
    match ← liftCoreM (sourceOf n) with
    | none => unmapped := unmapped.push n
    | some (outer, r) =>
      terms := terms.push <| Json.mkObj [("name", toString n), ("declaration", toString outer),
        ("module", toString m), ("from", toJson r.range.pos.line), ("to", toJson r.range.endPos.line)]
  let module := moduleOf env theoremName
  let some ranges ← liftCoreM (findDeclarationRanges? theoremName) | throwError "no range: {theoremName}"
  let some file := files[toString module]? | throwError "no source file for {module}"
  let (first, last) ← statementLines file ranges
  let axioms ← liftCoreM (collectAxioms theoremName)
  return Json.mkObj [("name", toString theoremName), ("module", toString module), ("from", toJson first),
    ("to", toJson last), ("axioms", names axioms), ("terms", Json.arr terms), ("theoremsMet", names walk.theorems),
    ("opaque", names walk.opaques), ("irreducible", names walk.irreducibles), ("axiomsMet", names walk.axiomsMet),
    ("unmapped", names unmapped), ("boundary", names walk.boundary.toArray)]

syntax (name := readingCount) "#reading_count " str str str : command

@[command_elab readingCount] def elabReadingCount : CommandElab := fun stx => do
  let some namesFile := stx[1].isStrLit? | throwUnsupportedSyntax
  let some filesFile := stx[2].isStrLit? | throwUnsupportedSyntax
  let some out := stx[3].isStrLit? | throwUnsupportedSyntax
  let mut files : Std.HashMap String String := {}
  for line in (← IO.FS.readFile filesFile).splitOn "\n" do
    if let [m, f] := line.splitOn "\t" then files := files.insert m f
  let mut result : Array Json := #[]
  for line in (← IO.FS.readFile namesFile).splitOn "\n" do
    unless line.isEmpty do result := result.push (← countOne files line.toName)
  IO.FS.writeFile out (Json.arr result).pretty

end ReadingCount
