#!/usr/bin/env python3
"""Usage: run.py <work folder of build.sh> <percolator-lean> <lean-svm> <prooftab questions.js>
Runs ReadingCount.lean on each built environment and writes reading.json and texture.json next to this script.
Needs the pinned Lean toolchain and Node on PATH."""
import json, os, re, subprocess, sys
from pathlib import Path

COMMIT = "39b7c3de5049875e42bb155da5bb22c7060711b0"
PINS = {"percolatorLean": "6655750bab025f10365ccdbc0953364709e09d12",
        "leanSvm": "82b05a6123e7655fecdeae77a544747364f3cfad",
        "leanToolchain": "611c117bfaf7b7ae1cfcf246ce6fba31e8f509e9"}
SOURCES = "protocol/generations/g0003/sources"
TREES = {"CurveHandlers": "curve", "Trader": "trader"}  # every other namespace is in the wrapper environment

here = Path(__file__).resolve().parent
work, pl, svm, questions_js = (Path(a).resolve() for a in sys.argv[1:5])
sources = work / "src" / SOURCES

listing = "import(process.argv[1]).then(m => console.log(JSON.stringify(m.QUESTIONS.map(q => [q.id, q.needs]))))"
questions = json.loads(subprocess.run(["node", "-e", listing, questions_js.as_uri()], capture_output=True, text=True, check=True).stdout)


def locate(tree, module):
    """(shown path, class, file to read) of a module in one built environment."""
    parts = module.split(".")
    relative = "/".join(parts) + ".lean"
    if parts[0] == "Percolator":
        return f"percolator-lean/{relative}", "percolator", pl / relative
    if parts[0] == "LeanSVM":
        return f"lean-svm/{relative}", "leansvm", svm / relative
    if parts[0] != "PerpUpG0003":
        sys.exit(f"unclassified module {module}")
    built = work / "trees" / tree / relative
    if len(parts) == 3:
        folder = parts[1].lower()
        inside = f"{folder}/{relative}"
    elif parts[1] == "Policy":
        inside = f"policy/{relative}"
    else:
        found = [f"{d}/{parts[1]}.lean" for d in ("tools/proofs", "curve/proofs", "wrapper/proofs", "policy/proofs/trader")
                 if (sources / d / f"{parts[1]}.lean").is_file()]
        if len(found) != 1:
            sys.exit(f"cannot place {module}: {found}")
        inside = found[0]
    original = sources / inside
    if not original.is_file():
        return f"generated/{tree}/{relative}", "generated", built
    if original.read_bytes() != built.read_bytes():
        sys.exit(f"{inside} differs from what was compiled")
    return f"{SOURCES}/{inside}", "models" if "/proofs/" in f"/{inside}" else "ours", original


def lean_path(tree):
    libraries = [svm / ".lake/build/lib/lean", work / "trees" / tree]
    if tree == "trader":
        libraries.insert(0, pl / ".lake/build/lib/lean")
    return ":".join(map(str, libraries))


wanted = sorted({name for _, needs in questions for name in needs})
by_tree = {}
for name in wanted:
    by_tree.setdefault(TREES.get(name.split(".")[1], "wrapper"), []).append(name)

readings, files = {}, {}
for tree, names in by_tree.items():
    run = work / "run" / tree
    run.mkdir(parents=True, exist_ok=True)
    (run / "ReadingCount.lean").write_bytes((here / "ReadingCount.lean").read_bytes())
    environment = dict(os.environ, LEAN_PATH=f"{lean_path(tree)}:{run}")
    lean = lambda *args: subprocess.run(["lean", *args], cwd=run, env=environment, check=True)
    lean("-o", "ReadingCount.olean", "ReadingCount.lean")
    modules = sorted({f"PerpUpG0003.{'TraderFacts' if n.split('.')[1] == 'Trader' else n.split('.')[1]}" for n in names})
    (run / "names.txt").write_text("".join(f"{n}\n" for n in names))
    (run / "files.tsv").write_text("".join(f"{m}\t{locate(tree, m)[2]}\n" for m in modules))
    (run / "Run.lean").write_text("".join(f"import {m}\n" for m in modules)
                                  + 'import ReadingCount\n#reading_count "names.txt" "files.tsv" "out.json"\n')
    lean("Run.lean")
    for theorem in json.loads((run / "out.json").read_text()):
        path, _, file = locate(tree, theorem["module"])
        files[path] = file
        terms = []
        for term in theorem["terms"]:
            term_path, kind, term_file = locate(tree, term["module"])
            files[term_path] = term_file
            terms.append({"name": term["declaration"], "file": term_path, "from": term["from"], "to": term["to"], "class": kind})
        readings[theorem["name"]] = theorem | {"file": path, "terms": terms}


def outermost(terms):
    """One entry per range that no other range of the same file holds, in file order."""
    kept = []
    for t in sorted(terms, key=lambda t: (t["file"], t["from"], -t["to"], len(t["name"]), t["name"])):
        if not (kept and kept[-1]["file"] == t["file"] and t["to"] <= kept[-1]["to"]):
            kept.append(t)
    return kept


def lines(entries):
    return {(e["file"], n) for e in entries for n in range(e["from"], e["to"] + 1)}


text = {path: file.read_text().split("\n") for path, file in files.items()}


def tactic_lines(keys):
    """A rough count of lines inside tactic blocks that sit within counted definitions (termination and bound proofs):
    from a line with `by` or `decreasing_by` on, everything indented deeper."""
    found = set()
    for path, content in text.items():
        outer = None
        for number, line in enumerate(content, 1):
            indent = len(line) - len(line.lstrip())
            if outer is not None:
                if line.strip() and indent <= outer:
                    outer = None
                else:
                    found.add((path, number))
                    continue
            if (path, number) in keys and "/-" not in line and re.search(r"\bby\b|decreasing_by", line.split("--")[0]):
                found.add((path, number))
                outer = indent
    return len(found & keys)


def code_lines(keys):
    """Lines that are neither blank nor wholly comment (block comments nest; no string holds a comment marker)."""
    code = set()
    for path, content in text.items():
        depth = 0
        for number, line in enumerate(content, 1):
            rest, has_code, i = line, False, 0
            while i < len(rest):
                if rest.startswith("/-", i):
                    depth += 1; i += 2
                elif depth and rest.startswith("-/", i):
                    depth -= 1; i += 2
                elif not depth and rest.startswith("--", i):
                    break
                else:
                    has_code |= not depth and not rest[i].isspace(); i += 1
            if has_code:
                code.add((path, number))
    return len(code & keys)


def summary(terms):
    keys = lines(terms)
    by_class = {c: len(lines([t for t in terms if t["class"] == c])) for c in ("ours", "models", "percolator", "leansvm", "generated")}
    return by_class | {"lines": len(keys), "codeLines": code_lines(keys),
                       "files": {f: len({n for p, n in keys if p == f}) for f in sorted({p for p, _ in keys})}}


def statement_entry(name):
    r = readings[name]
    return {"name": name, "file": r["file"], "from": r["from"], "to": r["to"]}


all_statements = [statement_entry(n) for n in wanted]
all_terms = outermost([t for n in wanted for t in readings[n]["terms"]])
union = lines(all_statements) | lines(all_terms)

program_files = sorted(p for p in sources.rglob("*.lean") if not {"proofs", "testing"} & set(p.relative_to(sources).parts))
proof_files = sorted(p for p in sources.rglob("*.lean") if "proofs" in p.relative_to(sources).parts)
count = lambda paths: sum(len(p.read_text().splitlines()) for p in paths)  # a last line without a newline counts


def upstream(checkout, folder):
    tracked = subprocess.run(["git", "-C", str(checkout), "ls-files", "*.lean"], capture_output=True, text=True, check=True).stdout.split()
    return {"allLean": count(checkout / f for f in tracked), "library": count(checkout / f for f in tracked if f.startswith(folder + "/"))}


def collect(key, names):
    return sorted({x for n in names for x in readings[n][key]})


result = {
    "commit": COMMIT, "pins": PINS,
    "total": {"programs": count(program_files), "proofs": count(proof_files),
              "upstream": {"percolatorLean": upstream(pl, "Percolator"), "leanSvm": upstream(svm, "LeanSVM")}},
    "statements": {"theorems": len(wanted), "lines": len(lines(all_statements)), "codeLines": code_lines(lines(all_statements))},
    "terms": summary(all_terms),
    "union": {"lines": len(union), "codeLines": code_lines(union),
              "tacticProofLinesInDefinitionsRough": tactic_lines(lines(all_terms)),
              "fromProgramAndProofFiles": sum(1 for f, _ in union if f.startswith(SOURCES)),
              "fromPercolatorLean": sum(1 for f, _ in union if f.startswith("percolator-lean/")),
              "fromLeanSvm": sum(1 for f, _ in union if f.startswith("lean-svm/")),
              "fromGeneratedFiles": sum(1 for f, _ in union if f.startswith("generated/"))},
    "axioms": {n: readings[n]["axioms"] for n in wanted},
    "theoremsMet": {"count": len(collect("theoremsMet", wanted)), "names": collect("theoremsMet", wanted)},
    "opaque": collect("opaque", wanted), "irreducible": collect("irreducible", wanted),
    "axiomsInStatements": collect("axiomsMet", wanted), "unmapped": collect("unmapped", wanted),
    "boundary": collect("boundary", wanted),
    "questions": [],
}
for number, needs in questions:
    terms = outermost([t for n in needs for t in readings[n]["terms"]])
    statements = [statement_entry(n) for n in needs]
    result["questions"].append({
        "id": number, "theorems": statements, "statementLines": len(lines(statements)),
        "termLines": len(lines(terms)), "lines": len(lines(statements) | lines(terms)), "terms": terms})
(here / "reading.json").write_text(json.dumps(result, indent=1, ensure_ascii=False) + "\n")

lengths, statement_at, own_at, at = [], [], [], 0
statement_keys, own_keys = lines(all_statements), lines([t for t in all_terms if t["class"] in ("ours", "models")])
for path in program_files + proof_files:
    shown = f"{SOURCES}/{path.relative_to(sources)}"
    for number, line in enumerate(path.read_text().splitlines(), 1):
        lengths.append(min(len(line), 120))
        if (shown, number) in statement_keys: statement_at.append(at)
        if (shown, number) in own_keys: own_at.append(at)
        at += 1
(here / "texture.json").write_text(json.dumps([lengths, statement_at, own_at], separators=(",", ":")) + "\n")
print(json.dumps({k: result[k] for k in ("total", "statements", "union")}, indent=1))
print({k: v for k, v in result["terms"].items() if k != "files"})
