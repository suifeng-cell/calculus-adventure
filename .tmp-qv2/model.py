"""Question constructor helpers for the v2 bank build (temp tooling, not shipped)."""

SKILL = {
    "power": "power",
    "exp": "power",
    "log": "power",
    "trig": "trig",
    "integral": "integral",
    "defint": "integral",
}


def Q(qid, topic, difficulty, prompt, tex, opts, answer, explanation, verify):
    """opts: list of (latex, sympy_expr) or (latex, None) for manual questions."""
    options = [o[0] for o in opts]
    if verify.get("kind") == "manual":
        exprs = None
    else:
        exprs = [o[1] for o in opts]
    return {
        "id": qid,
        "topic": topic,
        "skill": SKILL[topic],
        "difficulty": difficulty,
        "prompt": prompt,
        "tex": tex,
        "options": options,
        "exprs": exprs,
        "answer": answer,
        "explanation": explanation,
        "verify": verify,
    }
