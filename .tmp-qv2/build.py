"""Assemble questions-v2.json from the hand-authored parts (temp tooling)."""

from __future__ import annotations

import json
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from data_base import BASE
from data_power import POWER
from data_exp import EXP
from data_log import LOG
from data_trig import TRIG
from data_integral import INTEGRAL
from data_defint import DEFINT

OUT = Path(r"D:\AI\高数小游戏\game\src\data\questions-v2.json")

QUESTIONS = BASE + POWER + EXP + LOG + TRIG + INTEGRAL + DEFINT

META = {
    "name": "微积分冒险：公式之境 固定题库（v2 · LaTeX 版）",
    "version": "2.0.0",
    "updated": "2026-12-02",
    "totalQuestions": len(QUESTIONS),
    "note": (
        "本文件是 v2 固定题库的唯一真源，共 %d 题，覆盖幂函数求导、指数求导、对数求导、"
        "三角函数求导、基本积分公式、简单定积分六个知识点。"
        "每题的 tex 字段是题干的 LaTeX，options 是四个选项的 LaTeX，"
        "两者都不带 $ 定界符，由渲染层自行包裹；"
        "exprs 数组与 options 一一对应，是供 tools/verify-math.py 这类脚本做 sympy 符号核验的表达式字符串，"
        "积分题不含 +C，定积分题写数值表达式；answer 是正确选项在 options 中的下标（0-3）。"
    ) % len(QUESTIONS),
    "topics": {
        "power": "幂函数求导",
        "exp": "指数函数求导",
        "log": "对数函数求导",
        "trig": "三角函数求导",
        "integral": "基本积分公式",
        "defint": "简单定积分",
    },
}

PREFIX_TOPIC = {"P": "power", "E": "exp", "L": "log", "T": "trig", "I": "integral", "D": "defint"}


def validate():
    errors = []
    ids = [q["id"] for q in QUESTIONS]
    if len(set(ids)) != len(ids):
        dup = [i for i, c in Counter(ids).items() if c > 1]
        errors.append("duplicate ids: %s" % dup)
    for q in QUESTIONS:
        prefix = q["id"].split("-")[0]
        if PREFIX_TOPIC.get(prefix) != q["topic"]:
            errors.append("%s: id prefix/topic mismatch" % q["id"])
        if len(q["options"]) != 4:
            errors.append("%s: options != 4" % q["id"])
        if not (isinstance(q["answer"], int) and 0 <= q["answer"] <= 3):
            errors.append("%s: answer invalid" % q["id"])
        if q["verify"]["kind"] != "manual":
            if not isinstance(q["exprs"], list) or len(q["exprs"]) != 4:
                errors.append("%s: exprs != 4" % q["id"])
            if any(e is None for e in q["exprs"]):
                errors.append("%s: exprs has None" % q["id"])
        for field in ("prompt", "tex", "explanation"):
            if not str(q.get(field, "")).strip():
                errors.append("%s: empty %s" % (q["id"], field))
        for field in ("tex", "options"):
            val = q[field]
            vals = val if isinstance(val, list) else [val]
            if any("$" in v for v in vals):
                errors.append("%s: %s contains $" % (q["id"], field))
        if len(set(q["options"])) != 4:
            errors.append("%s: duplicate option text" % q["id"])
    manual = [q["id"] for q in QUESTIONS if q["verify"]["kind"] == "manual"]
    if len(manual) > 2:
        errors.append("too many manual questions: %s" % manual)
    if not (115 <= len(QUESTIONS) <= 125):
        errors.append("total %d outside 115-125" % len(QUESTIONS))
    return errors


def main():
    errors = validate()
    if errors:
        print("VALIDATION FAILED")
        for e in errors:
            print("  -", e)
        return 1

    bank = {"meta": META, "questions": QUESTIONS}
    OUT.write_text(json.dumps(bank, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    tc = Counter(q["topic"] for q in QUESTIONS)
    dc = Counter(q["difficulty"] for q in QUESTIONS)
    ac = Counter(q["answer"] for q in QUESTIONS)
    print("wrote %s" % OUT)
    print("total %d" % len(QUESTIONS))
    print("topics:", dict(tc))
    print("difficulty:", dict(sorted(dc.items())))
    print("answer index:", dict(sorted(ac.items())))
    for t in ["power", "exp", "log", "trig", "integral", "defint"]:
        sub = Counter(q["difficulty"] for q in QUESTIONS if q["topic"] == t)
        print("  %-9s %s total=%d" % (t, dict(sorted(sub.items())), tc[t]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
