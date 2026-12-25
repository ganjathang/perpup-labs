"""The toy file's expected reading: every needed declaration with its doc comment, no proof-only one."""
import json, sys

result = json.load(open(sys.argv[1]))[0]
source = open(sys.argv[2]).read().split("\n")
terms = {t["declaration"]: (t["from"], t["to"]) for t in result["terms"]}
line = lambda text: next(i for i, s in enumerate(source, 1) if s.startswith(text))

assert {"Toy.Pair", "Toy.total", "Toy.small", "Toy.bounded", "Toy.hidden"} <= set(terms)
# besides these only what Lean generates for the structure, inside its own lines
assert {n for n in terms if not n.startswith("Toy.Pair")} == {"Toy.total", "Toy.small", "Toy.bounded", "Toy.hidden"}, sorted(terms)
assert all(terms["Toy.Pair"][0] <= a and b <= terms["Toy.Pair"][1] for n, (a, b) in terms.items() if n.startswith("Toy.Pair."))
assert "Toy.proofOnly" not in terms
assert "Toy.total_eq" not in terms and "Toy.total_eq" not in result["theoremsMet"], "the proof was walked"
assert result["theoremsMet"] == ["Toy.bound_ok"], result["theoremsMet"]
assert result["opaque"] == ["Toy.hidden"]
assert terms["Toy.Pair"] == (line("/-- A pair"), line("  right")), terms["Toy.Pair"]
assert terms["Toy.total"] == (line("/-- Used by the statement"), line("  | ⟨a, b⟩")), terms["Toy.total"]
assert (result["from"], result["to"]) == (line("theorem total_small"), line("    x + hidden")), (result["from"], result["to"])
assert result["unmapped"] == []
print("ok: the rule on the toy file")
