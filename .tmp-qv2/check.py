"""Sympy verification for questions-v2.json (mirrors game/tools/verify-math.py)."""

from __future__ import annotations

import json
import sys
from pathlib import Path

sys.path.insert(0, r"D:\AI\高数小游戏\.pylibs")

import sympy as sp
from sympy import Abs, E, I, pi, simplify, diff, integrate, sympify, symbols
from sympy.core.sympify import SympifyError

TARGET = Path(r"D:\AI\高数小游戏\game\src\data\questions-v2.json")

x = symbols("x", real=True)
a_pos = symbols("a", positive=True)

LOCALS = {
    "x": x,
    "a": a_pos,
    "E": E,
    "pi": pi,
    "I": I,
    "Abs": Abs,
    "exp": sp.exp,
    "log": sp.log,
    "ln": sp.log,
    "sqrt": sp.sqrt,
    "sin": sp.sin,
    "cos": sp.cos,
    "tan": sp.tan,
    "cot": sp.cot,
    "sec": sp.sec,
    "csc": sp.csc,
}

SAMPLES = {
    "all": [-2.37, -1.13, -0.41, 0.37, 1.29, 2.71],
    "positive": [0.31, 0.77, 1.43, 2.19, 3.61, 5.07],
    "nonzero": [-2.41, -1.07, -0.53, 0.37, 1.19, 2.83],
    "tan": [-1.21, -0.53, 0.41, 0.87, 1.31],
    "cot": [-2.31, -1.87, -0.93, -0.41, 0.53, 1.07],
    "tan3": [-0.47, -0.19, 0.11, 0.29, 0.43],
}

DOMAINS = set(SAMPLES)
TOPICS = {"power", "exp", "log", "trig", "integral", "defint"}


def parse(expr_str, extra_symbols=None):
    local = dict(LOCALS)
    if extra_symbols:
        for name, assumption in extra_symbols.items():
            if assumption == "positive":
                local[name] = symbols(name, positive=True)
            else:
                local[name] = symbols(name)
    return sympify(expr_str, locals=local)


def num(expr):
    try:
        val = complex(sp.N(expr, 30))
    except Exception:
        return None
    if abs(val.imag) > 1e-12:
        return None
    return val.real


def samples_for(domain):
    return SAMPLES.get(domain, SAMPLES["all"])


def eval_at(expr, pts, symbols_used):
    out = []
    sub_symbols = [s for s in symbols_used if s.name == "x"]
    for p in pts:
        try:
            v = complex(sp.N(expr.subs({"x": p}), 20))
            out.append(None if abs(v.imag) > 1e-9 else v.real)
        except Exception:
            out.append(None)
    return out


def symbolic_zero(expr):
    try:
        if expr == 0:
            return True
        s = simplify(expr)
        if s == 0 or s.is_zero is True:
            return True
        n = sp.nsimplify(s)
        if n == 0:
            return True
        return False
    except Exception:
        return None


def check_deriv(q):
    v = q["verify"]
    f = parse(v["f"], v.get("symbols"))
    claimed = parse(q["exprs"][q["answer"]], v.get("symbols"))
    true_deriv = diff(f, x)
    resid = simplify(true_deriv - claimed)
    sym_ok = symbolic_zero(resid)
    method = "symbolic"
    if sym_ok is not True:
        pts = samples_for(v.get("domain", "all"))
        left = eval_at(true_deriv, pts, [x])
        right = eval_at(claimed, pts, [x])
        pairs = [(l, r) for l, r in zip(left, right) if l is not None and r is not None]
        worst = max((abs(l - r) / max(1.0, abs(r)) for l, r in pairs), default=None)
        sym_ok = worst is not None and worst < 1e-8
        method = "symbolic+numeric (worst rel dev %s)" % (
            ("%.2e" % worst) if worst is not None else "n/a"
        )
    return {
        "ok": bool(sym_ok),
        "method": method,
        "detail": "diff(%s) = %s ; answer = %s"
        % (v["f"], sp.simplify(true_deriv), q["exprs"][q["answer"]]),
    }


def check_antideriv(q):
    v = q["verify"]
    f = parse(v["f"])
    claimed = parse(q["exprs"][q["answer"]])
    d = simplify(diff(claimed, x) - f)
    sym_ok = symbolic_zero(d)
    method = "symbolic"
    if sym_ok is not True:
        pts = samples_for(v.get("domain", "all"))
        left = eval_at(diff(claimed, x), pts, [x])
        right = eval_at(f, pts, [x])
        pairs = [(l, r) for l, r in zip(left, right) if l is not None and r is not None]
        worst = max((abs(l - r) / max(1.0, abs(r)) for l, r in pairs), default=None)
        sym_ok = worst is not None and worst < 1e-8
        method = "symbolic+numeric (worst rel dev %s)" % (
            ("%.2e" % worst) if worst is not None else "n/a"
        )
    return {
        "ok": bool(sym_ok),
        "method": method,
        "detail": "d/dx(%s) = %s ; integrand = %s"
        % (q["exprs"][q["answer"]], sp.simplify(diff(claimed, x)), v["f"]),
    }


def check_defint(q):
    v = q["verify"]
    f = parse(v["f"])
    lo = parse(str(v["a"]))
    hi = parse(str(v["b"]))
    exact = integrate(f, (x, lo, hi))
    claimed = parse(q["exprs"][q["answer"]])
    resid = simplify(exact - claimed)
    ok = symbolic_zero(resid)
    if ok is not True:
        ne, nc = num(exact), num(claimed)
        ok = ne is not None and nc is not None and abs(ne - nc) < 1e-9
    return {
        "ok": bool(ok),
        "method": "definite integral",
        "detail": "integral_[%s,%s] %s dx = %s ; answer = %s"
        % (v["a"], v["b"], v["f"], sp.simplify(exact), q["exprs"][q["answer"]]),
    }


def check_distractors(q):
    if not q.get("exprs"):
        return {"ok": True, "method": "n/a", "bad": []}
    qv = q["verify"]
    extra = qv.get("symbols")
    correct = parse(q["exprs"][q["answer"]], extra)
    domain = qv.get("domain", "all")
    pts = samples_for(domain)
    bad = []
    for i, es in enumerate(q["exprs"]):
        if i == q["answer"]:
            continue
        try:
            other = parse(es, extra)
        except SympifyError as e:
            bad.append("%s (parse error: %s)" % (q["options"][i], e))
            continue
        if symbolic_zero(simplify(correct - other)) is True:
            bad.append("%s (symbolically equivalent)" % q["options"][i])
            continue
        a_vals = eval_at(correct, pts, [x])
        b_vals = eval_at(other, pts, [x])
        pairs = [(u, v) for u, v in zip(a_vals, b_vals) if u is not None and v is not None]
        if pairs and all(abs(u - v) <= 1e-9 * max(1.0, abs(u)) for u, v in pairs):
            bad.append("%s (numerically equivalent)" % q["options"][i])
    return {"ok": not bad, "method": "vs answer", "bad": bad}


def check_structure(q):
    problems = []
    if len(q.get("options", [])) != 4:
        problems.append("options count %d != 4" % len(q.get("options", [])))
    if not isinstance(q.get("answer"), int) or not (0 <= q["answer"] < 4):
        problems.append("answer index invalid")
    kind = q.get("verify", {}).get("kind")
    if kind not in ("deriv", "antideriv", "defint", "manual"):
        problems.append("bad verify.kind %r" % (kind,))
    if kind in ("deriv", "antideriv", "defint"):
        if not isinstance(q.get("exprs"), list) or len(q["exprs"]) != len(q.get("options", [])):
            problems.append("exprs length mismatch")
        if q["verify"].get("domain") not in DOMAINS:
            problems.append("bad domain %r" % (q["verify"].get("domain"),))
    else:
        if q.get("exprs") is not None:
            problems.append("manual question must have exprs null")
        if not q["verify"].get("note"):
            problems.append("manual question missing note")
    if q.get("topic") not in TOPICS:
        problems.append("unknown topic")
    if q.get("difficulty") not in (1, 2, 3):
        problems.append("bad difficulty")
    tex = q.get("tex")
    if not isinstance(tex, str) or not tex.strip():
        problems.append("missing tex")
    if isinstance(tex, str) and "$" in tex:
        problems.append("tex contains $")
    for i, o in enumerate(q.get("options", [])):
        if not isinstance(o, str) or not o.strip():
            problems.append("option %d empty" % i)
        if isinstance(o, str) and "$" in o:
            problems.append("option %d contains $" % i)
    if len(set(q.get("options", []))) != len(q.get("options", [])):
        problems.append("duplicate option text")
    expl = q.get("explanation") or ""
    if "$" not in expl:
        problems.append("explanation has no $...$ math")
    return problems


def main():
    bank = json.loads(TARGET.read_text(encoding="utf-8"))
    questions = bank["questions"]
    results = []
    for q in questions:
        kind = q["verify"]["kind"]
        struct = check_structure(q)
        if kind == "deriv":
            r = check_deriv(q)
        elif kind == "antideriv":
            r = check_antideriv(q)
        elif kind == "defint":
            r = check_defint(q)
        else:
            r = {"ok": True, "method": "manual", "detail": q["verify"].get("note", "")}
        dist = check_distractors(q)
        results.append({"q": q, "correct": r, "dist": dist, "struct": struct,
                        "ok": r["ok"] and dist["ok"] and not struct})

    failed = [r for r in results if not r["ok"]]
    print("total %d, pass %d, fail %d" % (len(results), len(results) - len(failed), len(failed)))
    for r in failed:
        q = r["q"]
        print("\n[FAIL] %s %s" % (q["id"], q["prompt"]))
        if not r["correct"]["ok"]:
            print("   correct: " + r["correct"]["detail"])
        if not r["dist"]["ok"]:
            print("   distractor: %s" % r["dist"]["bad"])
        for s in r["struct"]:
            print("   struct: " + s)

    from collections import Counter
    tc = Counter(r["q"]["topic"] for r in results)
    dc = Counter(r["q"]["difficulty"] for r in results)
    ac = Counter(r["q"]["answer"] for r in results)
    print("\nby topic:", dict(tc))
    print("by difficulty:", dict(sorted(dc.items())))
    print("by answer index:", dict(sorted(ac.items())))
    man = [r["q"]["id"] for r in results if r["q"]["verify"]["kind"] == "manual"]
    print("manual:", man)
    print("\nper-topic difficulty:")
    for t in ["power", "exp", "log", "trig", "integral", "defint"]:
        sub = Counter(r["q"]["difficulty"] for r in results if r["q"]["topic"] == t)
        print("  %-9s %s total=%d" % (t, dict(sorted(sub.items())), tc[t]))
    return 0 if not failed else 1


if __name__ == "__main__":
    sys.exit(main())
