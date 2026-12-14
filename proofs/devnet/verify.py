"""Check the Devnet model pairs and the integrity of the separate source excerpts."""
import hashlib
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parent
VERSION = "611c117bfaf7b7ae1cfcf246ce6fba31e8f509e9"
CASES = {
    "activation": """#guard run (some ∘ Nat.succ) (fun _ => none) some some false 2 == 3
#guard run (some ∘ Nat.succ) (fun _ => none) some some true 2 == 2
#guard run (some ∘ Nat.succ) some (fun _ => none) some false 2 == 2
#guard run (some ∘ Nat.succ) some some (fun _ => none) true 2 == 2""",
    "capacity": """#guard reduce 70 100 11 6 == some 9
#guard reduce 70 100 11 7 == some 11
#guard reduce 70 100 11 8 == none
#guard reduce 0 100 11 0 == some 11""",
    "lot": """#guard release 0 604799 40 1 none == none
#guard release 0 604800 40 1 none == some (39,1,1)
#guard release 0 604800 40 1 (some 1) == none
#guard release 0 604801 40 1 (some 1) == some (39,1,2)""",
    "margin": """#guard permits 100 50 10
#guard !permits 100 51 10
#guard !permits 100 101 0""",
    "price": """#guard allowed 9925 10000 && allowed 10075 10000
#guard !allowed 9924 10000 && !allowed 10076 10000
#guard allowed 99 99 && !allowed 100 99 && !allowed 0 0""",
    "purchase": """#guard buy 100 1 9999999999 1900000000000 190 == some (1,1,190)
#guard buy 100 1 9999999999 1900000000000 191 == none
#guard buy 1 1 9999999999 1900000000000 0 == none""",
    "receipt": """#guard edit ⟨1,2,3,7⟩ 1 2 3 6 false == some ⟨1,2,4,1⟩
#guard edit ⟨1,2,4,1⟩ 1 2 3 1 false == none
#guard edit ⟨1,2,3,7⟩ 4 2 3 6 false == none
#guard edit ⟨1,2,3,7⟩ 1 5 3 6 false == none
#guard edit ⟨1,2,3,7⟩ 1 2 3 6 true == none
#guard edit ⟨1,2,3,0⟩ 1 2 3 6 true == some ⟨1,2,4,6⟩""",
    "redemption": """#guard redeem 2 5 10 100 5 20 1 50 40 true == some (4,21,30,20)
#guard redeem 2 5 10 100 5 21 1 50 40 true == none
#guard redeem 1 5 10 100 5 0 1 50 40 false == none
#guard redeem 2 5 10 0 5 0 1 50 40 false == some (4,1,50,40)
#guard redeem 2 5 10 0 5 0 1 50 40 true == none""",
    "remainder": """#guard queue 25 1667 2500 == 16
#guard queue 1 1667 2500 == 0
#guard queue 1 2500 2500 == 1""",
    "roles": """#guard forward [10,11,2,7,12,13,14,5,15,8,16] == some (16,[12,13,14,7,5,15,8])
#guard forward [10,11,2,7,12,13,14,5,15,8,16,17] == some (16,[12,13,14,7,5,15,8])
#guard forward [10,11,2,15,12,13,14,5,7,8,16] != some (16,[12,13,14,7,5,15,8])
#guard forward [10,11,2,7,12,13,14,5,15,8] == none""",
    "sale": """#guard sell 1 1 10000 0 0 9905 == some (0,9905,95)
#guard sell 1 1 10000 0 0 9906 == none
#guard sell 1 1 1 0 0 1 == some (0,1,0)
#guard sell 1 2 49 100 1 1 == none
#guard sell 1 2 50 100 1 49 == some (1,49,1)""",
}
EXCERPTS = ("Arithmetic SyncPayload VaultQueue LinkedQueue Writeback "
            "Curve SOL500 Credit Rights VaultDispatch").split()
ALLOWED = {
    "'Solution.target' does not depend on any axioms",
    *("'Solution.target' depends on axioms: [" + names + "]" for names in
      ("propext", "propext, Quot.sound", "propext, Classical.choice, Quot.sound")),
}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def verify_files():
    expected = {"README.md", "verify.py", "Residual.lean"} | {f"evidence/{x}.lean.inc" for x in EXCERPTS}
    expected.update(f"{model}/{name}.lean" for model in CASES for name in ("Bounty", "Solution"))
    actual = {p.relative_to(ROOT).as_posix() for p in ROOT.rglob("*")
              if p.is_file() or p.is_symlink()}
    require(actual == expected | {"SHA256SUMS"}, "unexpected or missing files")
    require(not (ROOT / "SHA256SUMS").is_symlink(), "manifest link")
    manifest = (ROOT / "SHA256SUMS").read_text(encoding="utf-8").splitlines()
    require(len(manifest) == len(expected), "manifest size")
    for line, name in zip(manifest, sorted(expected)):
        src = ROOT / name
        require(not src.is_symlink() and src.resolve() == src, name)
        require(line == hashlib.sha256(src.read_bytes()).hexdigest() + "  " + name, name)
        if name.endswith(".lean"):
            require(not re.search(r"\b(sorry|admit|unsafe|axiom|extern|implemented_by|macro|macro_rules|"
                                  r"syntax|elab|elab_rules|run_cmd|run_elab|run_meta|eval|initialize|"
                                  r"set_option|instance|deriving_handler)\b",
                                  src.read_text(encoding="utf-8")), name)


def check_residual(lean):
    inputs = {
        "statement/Bounty.lean": "ea0dab280f2fff2a4e7fa39c40d916c393c4b9ebb6de6ed9e3aa62236f1bd0ec",
        "solution/Solution.lean": "ddf31a9f427f0aed4260a046d05d2a64ad261f0aa6c2060aadbd635be2caac15",
        "devnet/Residual.lean": None,
    }
    with tempfile.TemporaryDirectory() as temp:
        for name, pin in inputs.items():
            path = ROOT.parent / name
            data = path.read_bytes()
            require(pin is None or hashlib.sha256(data).hexdigest() == pin, name)
            (Path(temp) / path.name).write_bytes(data)
            result = subprocess.run([lean, "-DwarningAsError=true", "-o", path.stem + ".olean", path.name],
                                    cwd=temp, env=dict(os.environ, LEAN_PATH=temp), text=True,
                                    capture_output=True, timeout=90)
            require(result.returncode == 0, name + "\n" + result.stderr + result.stdout)
        lines = result.stdout.splitlines()
        names = ["Residual." + n for n in
                 ("historical_rounding", "zero_queue", "stale_retry", "residual", "last_atom")]
        names.append("OrderBoundary.order_matters")
        require(len(lines) == len(names), "residual result count")
        for line, name in zip(lines, names):
            require(line in {x.replace("Solution.target", name) for x in ALLOWED}, line)
        (Path(temp) / "Start.lean").write_text(
            "import Residual\nopen Bounty\n"
            "example : step ⟨1000,0,2⟩ ⟨500,0,2500,1667,0,7⟩ 0 0 2 25 true =\n"
            "    some (⟨975,25,3⟩,⟨525,25,2500,1667,16,23⟩) := by decide\n",
            encoding="utf-8")
        subprocess.run([lean, "-DwarningAsError=true", "Start.lean"], cwd=temp,
                       env=dict(os.environ, LEAN_PATH=temp), check=True, timeout=90)
        print("Start PASS")
        print("Residual PASS", len(lines), "results")


def check(lean, model):
    with tempfile.TemporaryDirectory() as temp:
        work = Path(temp)
        env = dict(os.environ, LEAN_PATH=temp)
        for unit in ("Bounty", "Cases", "Solution", "Check"):
            filename = unit + ".lean"
            if unit == "Cases":
                code = "import Bounty\nopen Bounty\n" + CASES[model] + "\n"
            elif unit == "Check":
                code = ("import Solution\nopen Bounty\nexample : Bounty.Target := Solution.target\n"
                        "#print axioms Solution.target\n")
            else:
                code = (ROOT / model / filename).read_text(encoding="utf-8")
            (work / filename).write_text(code, encoding="utf-8")
            result = subprocess.run([lean, "-DwarningAsError=true", "-o", unit + ".olean", filename],
                                    cwd=temp, env=env, text=True, capture_output=True, timeout=90)
            require(result.returncode == 0, model + "\n" + result.stdout + result.stderr)
            if unit == "Check":
                require(result.stdout.strip() in ALLOWED, result.stdout)
        print(model, "PASS", CASES[model].count("#guard"), "examples")


if __name__ == "__main__":
    verify_files()
    lean = shutil.which("lean")
    require(lean is not None, "Install Lean 4.36.0 first")
    lean = os.path.abspath(lean)
    require(VERSION in subprocess.check_output([lean, "--version"], text=True), "Lean version")
    check_residual(lean)
    for model in CASES:
        check(lean, model)
    print(len(CASES), "models checked.", len(EXCERPTS), "excerpt files hashed only.")
