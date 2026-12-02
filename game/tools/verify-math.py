"""
数学题库符号级核查工具

对工程内的固定题库（src/data/questions.json）逐题做三件事：

1. 数学正确性：用 sympy 符号运算验证「标准答案」确实是题目的正确答案
   - deriv     ：求导题，检查 simplify(diff(f) - 答案) == 0
   - antideriv ：积分题，检查 simplify(diff(答案) - 被积函数) == 0（+C 是常数，不影响求导）
   - defint    ：定积分题，检查数值与原函数代入上下限的结果一致
2. 选项歧义：检查每个错误选项与标准答案**确实不同**（符号证明不同，或数值采样处不同）
3. 结构合法性：选项数量、答案下标、文本重复、表达式可解析

任何一项不通过都会让脚本以非零码退出，并写进报告。

用法：
    python tools/verify-math.py [--json 输出路径] [--md 输出路径]
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import sympy as sp
from sympy import Abs, E, I, pi, simplify, diff, integrate, sympify, symbols
from sympy.core.sympify import SympifyError

ROOT = Path(__file__).resolve().parent.parent
BANK = ROOT / "src" / "data" / "questions.json"

# 符号表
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

# 各类定义域的安全采样点（避开奇点）
SAMPLES = {
    "all": [-2.37, -1.13, -0.41, 0.37, 1.29, 2.71],
    "positive": [0.31, 0.77, 1.43, 2.19, 3.61, 5.07],
    "nonzero": [-2.41, -1.07, -0.53, 0.37, 1.19, 2.83],
    "tan": [-1.21, -0.53, 0.41, 0.87, 1.31],          # 避开 ±π/2
    "cot": [-2.31, -1.87, -0.93, -0.41, 0.53, 1.07],  # 避开 kπ
    "tan3": [-0.47, -0.19, 0.11, 0.29, 0.43],          # 避开 ±π/6
    "unit": [0.12, 0.31, 0.47, 0.66, 0.83, -0.55],      # 反三角函数定义域 (-1,1)
}


def parse(expr_str: str, extra_symbols: dict | None = None):
    local = dict(LOCALS)
    if extra_symbols:
        for name, assumption in extra_symbols.items():
            if assumption == "positive":
                local[name] = symbols(name, positive=True)
            else:
                local[name] = symbols(name)
    return sympify(expr_str, locals=local)


def num(expr):
    """把 sympy 表达式转成 float（不能转就返回 None）"""
    try:
        val = complex(sp.N(expr, 30))
    except Exception:
        return None
    if abs(val.imag) > 1e-12:
        return None
    return val.real


def samples_for(domain: str):
    return SAMPLES.get(domain, SAMPLES["all"])


def eval_at(expr, pts, symbols_used):
    """在采样点上求值，返回列表（无法求值的点为 None）"""
    out = []
    sub_symbols = [s for s in symbols_used if s.name == "x"]
    for p in pts:
        try:
            v = complex(sp.N(expr.subs({"x": p}), 20))
            out.append(None if abs(v.imag) > 1e-9 else v.real)
        except Exception:
            out.append(None)
    return out


def symbolic_zero(expr) -> bool | None:
    """判断表达式是否恒为 0。True/False；无法判定返回 None。"""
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


def check_deriv(q: dict) -> dict:
    """求导题：diff(f) 应等于 exprs[answer]"""
    v = q["verify"]
    f = parse(v["f"], v.get("symbols"))
    claimed = parse(q["exprs"][q["answer"]], v.get("symbols"))
    true_deriv = diff(f, x)

    resid = simplify(true_deriv - claimed)
    sym_ok = symbolic_zero(resid)

    method = "符号运算"
    if sym_ok is not True:
        pts = samples_for(v.get("domain", "all"))
        left = eval_at(true_deriv, pts, [x])
        right = eval_at(claimed, pts, [x])
        pairs = [(l, r) for l, r in zip(left, right) if l is not None and r is not None]
        worst = max((abs(l - r) / max(1.0, abs(r)) for l, r in pairs), default=None)
        sym_ok = worst is not None and worst < 1e-8
        method = f"符号+数值（最大相对偏差 {worst:.2e}）" if worst is not None else "符号运算"

    return {
        "ok": bool(sym_ok),
        "method": method,
        "detail": f"{v['f']} 的导数为 {sp.simplify(true_deriv)}（标准答案声明 {q['exprs'][q['answer']]}）",
        "expr_check": f"diff({v['f']}) = {sp.simplify(true_deriv)}; answer = {q['exprs'][q['answer']]}",
    }


def check_antideriv(q: dict) -> dict:
    """积分题：diff(答案) 应等于被积函数"""
    v = q["verify"]
    f = parse(v["f"])
    claimed = parse(q["exprs"][q["answer"]])
    d = simplify(diff(claimed, x) - f)

    sym_ok = symbolic_zero(d)
    method = "符号运算"
    if sym_ok is not True:
        pts = samples_for(v.get("domain", "all"))
        left = eval_at(diff(claimed, x), pts, [x])
        right = eval_at(f, pts, [x])
        pairs = [(l, r) for l, r in zip(left, right) if l is not None and r is not None]
        worst = max((abs(l - r) / max(1.0, abs(r)) for l, r in pairs), default=None)
        sym_ok = worst is not None and worst < 1e-8
        method = f"符号+数值（最大相对偏差 {worst:.2e}）" if worst is not None else "符号运算"

    note = v.get("note") or ""
    return {
        "ok": bool(sym_ok),
        "method": method,
        "detail": f"d/dx({q['exprs'][q['answer']]}) = {sp.simplify(diff(claimed, x))}，被积函数为 {v['f']}" + (f"；{note}" if note else ""),
    }


def check_defint(q: dict) -> dict:
    """定积分题：数值必须一致"""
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
        "method": "定积分符号求值",
        "detail": f"∫_[{v['a']},{v['b']}] {v['f']} dx = {sp.simplify(exact)}，标准答案声明 {q['exprs'][q['answer']]}",
        "value": str(sp.simplify(exact)),
    }


def check_distractors(q: dict) -> dict:
    """错误选项必须与标准答案确实不同"""
    if not q.get("exprs"):
        return {"ok": True, "method": "不适用", "detail": "非表达式题，人工核查", "bad": []}
    qv = q["verify"]
    extra = qv.get("symbols")
    try:
        correct = parse(q["exprs"][q["answer"]], extra)
    except SympifyError as e:
        return {"ok": False, "method": "解析", "detail": f"标准答案无法解析：{e}", "bad": []}

    domain = qv.get("domain", "all")
    pts = samples_for(domain)
    bad = []
    for i, es in enumerate(q["exprs"]):
        if i == q["answer"]:
            continue
        try:
            other = parse(es, extra)
        except SympifyError as e:
            bad.append(f"{q['options'][i]}（无法解析：{e}）")
            continue
        # 符号上能否证明二者相同？
        if symbolic_zero(simplify(correct - other)) is True:
            bad.append(f"{q['options'][i]}（与标准答案数学等价）")
            continue
        # 数值上是否处处相同
        a_vals = eval_at(correct, pts, [x])
        b_vals = eval_at(other, pts, [x])
        pairs = [(u, v) for u, v in zip(a_vals, b_vals) if u is not None and v is not None]
        if pairs and all(abs(u - v) <= 1e-9 * max(1.0, abs(u)) for u, v in pairs):
            bad.append(f"{q['options'][i]}（与标准答案数值等价）")

    return {
        "ok": not bad,
        "method": "逐项与标准答案比对（符号+数值）",
        "detail": "全部错误选项均与标准答案不同" if not bad else "存在等价选项",
        "bad": bad,
    }


def check_structure(q: dict) -> list[str]:
    problems = []
    if len(q.get("options", [])) != 4:
        problems.append(f"选项数量为 {len(q.get('options', []))}，应为 4")
    if not (0 <= q.get("answer", -1) < 4):
        problems.append("answer 下标越界")
    if q.get("exprs") is not None and len(q["exprs"]) != len(q["options"]):
        problems.append("exprs 与 options 长度不一致")
    if len(set(q.get("options", []))) != len(q.get("options", [])):
        problems.append("存在完全相同的选项文本")
    if q.get("topic") not in {"power", "exp", "log", "trig", "integral", "defint"}:
        problems.append(f"未知知识点 {q.get('topic')}")
    return problems


def main() -> int:
    out_json = ROOT / "tools" / "math-check-report.json"
    out_md = ROOT.parent / "数学核查记录.md"
    argv = sys.argv[1:]
    if "--json" in argv:
        out_json = Path(argv[argv.index("--json") + 1])
    if "--md" in argv:
        out_md = Path(argv[argv.index("--md") + 1])

    bank = json.loads(BANK.read_text(encoding="utf-8"))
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
        elif kind == "manual":
            r = {"ok": True, "method": "人工推导", "detail": q["verify"].get("note", "")}
        else:
            r = {"ok": False, "method": "未知", "detail": f"未支持的 kind: {kind}"}

        dist = check_distractors(q)
        ok = r["ok"] and dist["ok"] and not struct
        results.append(
            {
                "id": q["id"],
                "topic": q["topic"],
                "topicName": bank["meta"]["topics"][q["topic"]],
                "difficulty": q.get("difficulty", 0),
                "prompt": q["prompt"],
                "answerText": q["options"][q["answer"]],
                "kind": kind,
                "correct": r,
                "distractors": dist,
                "structure": struct,
                "ok": ok,
            }
        )

    total = len(results)
    failed = [r for r in results if not r["ok"]]
    manual = [r for r in results if r["kind"] == "manual"]

    print(f"题库共 {total} 题，通过 {total - len(failed)} 题，失败 {len(failed)} 题（其中人工推导 {len(manual)} 题）")
    for r in failed:
        print(f"  [FAIL] {r['id']} {r['prompt']}")
        if not r["correct"]["ok"]:
            print(f"         正确性：{r['correct']['detail']}")
        if not r["distractors"]["ok"]:
            print(f"         选项歧义：{r['distractors']['bad']}")
        for s in r["structure"]:
            print(f"         结构：{s}")

    topics = {}
    for r in results:
        t = topics.setdefault(r["topicName"], {"n": 0, "ok": 0})
        t["n"] += 1
        t["ok"] += 1 if r["ok"] else 0
    print("\n知识点分布：")
    for name, t in topics.items():
        print(f"  {name}: {t['ok']}/{t['n']} 通过")

    report = {
        "source": str(BANK.relative_to(ROOT)),
        "total": total,
        "passed": total - len(failed),
        "failed": len(failed),
        "manualChecked": len(manual),
        "topics": topics,
        "results": results,
    }
    out_json.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")

    # ── Markdown 核查记录 ──
    lines = [
        "# 数学题库核查记录",
        "",
        "> 本文件由 `tools/verify-math.py` 自动生成，内容来自对 `game/src/data/questions.json` 的实际运行结果。",
        "> 核查工具：sympy 符号运算 + 定义域内数值采样双重复核。",
        "",
        "## 一、核查结论",
        "",
        f"- 题库总量：**{total}** 题",
        f"- 通过：**{total - len(failed)}** 题",
        f"- 失败：**{len(failed)}** 题",
        f"- 其中人工推导核查：**{len(manual)}** 题（无机器可判表达式，逐条记录推导理由）",
        "",
        "## 二、知识点覆盖",
        "",
        "| 知识点 | 通过/总数 |",
        "| --- | --- |",
    ]
    for name, t in topics.items():
        lines.append(f"| {name} | {t['ok']}/{t['n']} |")

    lines += [
        "",
        "## 三、核查方法说明",
        "",
        "| 题型 | 核查方法 |",
        "| --- | --- |",
        "| 求导题 | 用 sympy 对题目函数求导，与标准答案化简比对，差为 0 判定通过；无法符号证明时在定义域内取 6 个采样点做数值比对（相对误差 < 1e-8） |",
        "| 积分题 | 对标准答案（去掉 +C）求导，必须还原出被积函数，其余同上 |",
        "| 定积分题 | 用 sympy 精确求定积分，与标准答案做符号比对，不能证明相等时退回数值比对（误差 < 1e-9） |",
        "| 选项歧义 | 每个错误选项逐一与标准答案比较：符号上等价、或数值上处处相等，即判定为歧义选项并判失败 |",
        "",
        "## 四、逐题记录",
        "",
        "| 编号 | 知识点 | 题目 | 标准答案 | 核查方法 | 结果 |",
        "| --- | --- | --- | --- | --- | --- |",
    ]
    for r in results:
        status = "通过" if r["ok"] else "**未通过**"
        prompt = r["prompt"].replace("|", "\\|")
        lines.append(
            f"| {r['id']} | {r['topicName']} | {prompt} | {r['answerText']} | {r['correct']['method']} | {status} |"
        )

    lines += ["", "## 五、判定明细", ""]
    for r in results:
        lines.append(f"### {r['id']}　{r['prompt']}")
        lines.append("")
        lines.append(f"- 知识点：{r['topicName']}　难度：{r['difficulty']}")
        lines.append(f"- 标准答案：**{r['answerText']}**")
        lines.append(f"- 正确性核查（{r['correct']['method']}）：{r['correct']['detail']}")
        if r["distractors"].get("bad"):
            lines.append(f"- 选项歧义：**{'; '.join(r['distractors']['bad'])}**")
        else:
            lines.append(f"- 选项歧义：{r['distractors']['detail']}")
        if r["structure"]:
            lines.append(f"- 结构问题：{'; '.join(r['structure'])}")
        lines.append(f"- 结论：{'通过' if r['ok'] else '未通过'}")
        lines.append("")

    out_md.write_text("\n".join(lines), encoding="utf-8")
    print(f"\n报告已写入：{out_json.name} / {out_md.name}")
    return 0 if not failed else 1


if __name__ == "__main__":
    sys.exit(main())
