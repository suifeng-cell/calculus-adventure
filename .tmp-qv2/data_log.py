# -*- coding: utf-8 -*-
"""新增题目：对数函数求导 L-07 ~ L-16（10 题，d1 4 / d2 3 / d3 3）。"""

from model import Q

LOG = [
    Q(
        "L-07", "log", 1, "求导：d/dx (ln x + x) = ?（x > 0）", r"\dfrac{d}{dx}\left(\ln x + x\right)",
        [
            (r"\dfrac{1}{x}", "1/x"),
            (r"\dfrac{1}{x} + 1", "1/x + 1"),
            (r"\dfrac{1}{x} + x", "1/x + x"),
            (r"1 + x", "1 + x"),
        ],
        1,
        r"$(\ln x)' = \dfrac{1}{x}$，$(x)' = 1$，所以 $(\ln x + x)' = \dfrac{1}{x} + 1$。",
        {"kind": "deriv", "f": "log(x) + x", "domain": "positive"},
    ),
    Q(
        "L-08", "log", 1, "求导：d/dx (5 ln x) = ?（x > 0）", r"\dfrac{d}{dx}\left(5\ln x\right)",
        [
            (r"\dfrac{1}{x}", "1/x"),
            (r"\dfrac{1}{5x}", "1/(5*x)"),
            (r"\dfrac{5}{x}", "5/x"),
            (r"5\ln x", "5*log(x)"),
        ],
        2,
        r"常数倍法则：$(5\ln x)' = 5\cdot\dfrac{1}{x} = \dfrac{5}{x}$。",
        {"kind": "deriv", "f": "5*log(x)", "domain": "positive"},
    ),
    Q(
        "L-09", "log", 1, "求导：d/dx (ln 7) = ?", r"\dfrac{d}{dx}\left(\ln 7\right)",
        [
            (r"0", "0"),
            (r"\dfrac{1}{7}", "1/7"),
            (r"7", "7"),
            (r"\ln 7", "log(7)"),
        ],
        0,
        r"$\ln 7$ 是一个常数（约等于 1.9459），常数的导数是 0。别看到 $\ln$ 就直接写 $\dfrac{1}{7}$。",
        {"kind": "deriv", "f": "log(7)", "domain": "all"},
    ),
    Q(
        "L-10", "log", 1, "求导：d/dx (x - ln x) = ?（x > 0）", r"\dfrac{d}{dx}\left(x - \ln x\right)",
        [
            (r"1 + \dfrac{1}{x}", "1 + 1/x"),
            (r"1 - x", "1 - x"),
            (r"\dfrac{1}{x} - 1", "1/x - 1"),
            (r"1 - \dfrac{1}{x}", "1 - 1/x"),
        ],
        3,
        r"$(x)' = 1$，$(\ln x)' = \dfrac{1}{x}$，所以 $(x - \ln x)' = 1 - \dfrac{1}{x}$。",
        {"kind": "deriv", "f": "x - log(x)", "domain": "positive"},
    ),
    Q(
        "L-11", "log", 2, "求导：d/dx (ln x⁵) = ?（x > 0）", r"\dfrac{d}{dx}\left(\ln x^{5}\right)",
        [
            (r"\dfrac{1}{5x}", "1/(5*x)"),
            (r"\dfrac{5}{x}", "5/x"),
            (r"\dfrac{1}{x^{5}}", "1/x**5"),
            (r"5x^{4}", "5*x**4"),
        ],
        1,
        r"先化简：$\ln(x^{5}) = 5\ln x$（$x > 0$），求导得 $\dfrac{5}{x}$。直接用链式法则也对：$\dfrac{1}{x^{5}}\cdot 5x^{4} = \dfrac{5}{x}$。",
        {"kind": "deriv", "f": "log(x**5)", "domain": "positive"},
    ),
    Q(
        "L-12", "log", 2, "求导：d/dx (ln √x) = ?（x > 0）", r"\dfrac{d}{dx}\left(\ln\sqrt{x}\right)",
        [
            (r"\dfrac{1}{\sqrt{x}}", "1/sqrt(x)"),
            (r"\dfrac{1}{2\sqrt{x}}", "1/(2*sqrt(x))"),
            (r"\dfrac{1}{2x}", "1/(2*x)"),
            (r"\dfrac{1}{x}", "1/x"),
        ],
        2,
        r"$\ln\sqrt{x} = \ln(x^{1/2}) = \dfrac{1}{2}\ln x$，求导得 $\dfrac{1}{2x}$。",
        {"kind": "deriv", "f": "log(sqrt(x))", "domain": "positive"},
    ),
    Q(
        "L-13", "log", 2, "求导：d/dx (ln(1/x)) = ?（x > 0）", r"\dfrac{d}{dx}\left(\ln\dfrac{1}{x}\right)",
        [
            (r"-\dfrac{1}{x}", "-1/x"),
            (r"\dfrac{1}{x}", "1/x"),
            (r"-\dfrac{1}{x^{2}}", "-1/x**2"),
            (r"-\ln x", "-log(x)"),
        ],
        0,
        r"$\ln\dfrac{1}{x} = -\ln x$，求导得 $-\dfrac{1}{x}$。符号是这道题的关键。",
        {"kind": "deriv", "f": "log(1/x)", "domain": "positive"},
    ),
    Q(
        "L-14", "log", 3, "求导：d/dx (x² ln x) = ?（x > 0）", r"\dfrac{d}{dx}\left(x^{2}\ln x\right)",
        [
            (r"2x\ln x", "2*x*log(x)"),
            (r"x\ln x + 2x", "x*log(x) + 2*x"),
            (r"2x + \ln x", "2*x + log(x)"),
            (r"2x\ln x + x", "2*x*log(x) + x"),
        ],
        3,
        r"乘积法则：$u = x^{2}$，$v = \ln x$，得 $2x\ln x + x^{2}\cdot\dfrac{1}{x} = 2x\ln x + x$。",
        {"kind": "deriv", "f": "x**2*log(x)", "domain": "positive"},
    ),
    Q(
        "L-15", "log", 3, "求导：d/dx (log₃ x²) = ?（x > 0）", r"\dfrac{d}{dx}\left(\log_{3}x^{2}\right)",
        [
            (r"\dfrac{2}{x\ln 3}", "2/(x*log(3))"),
            (r"\dfrac{1}{x\ln 3}", "1/(x*log(3))"),
            (r"\dfrac{2}{x\ln 2}", "2/(x*log(2))"),
            (r"\dfrac{2x}{\ln 3}", "2*x/log(3)"),
        ],
        0,
        r"换底：$\log_{3}(x^{2}) = \dfrac{\ln(x^{2})}{\ln 3} = \dfrac{2\ln x}{\ln 3}$，求导得 $\dfrac{2}{x\ln 3}$。底数 3 带来的 $\ln 3$ 在分母上。",
        {"kind": "deriv", "f": "log(x**2, 3)", "domain": "positive"},
    ),
    Q(
        "L-16", "log", 3, "求导：d/dx (x ln x - x) = ?（x > 0）", r"\dfrac{d}{dx}\left(x\ln x - x\right)",
        [
            (r"\ln x + 1", "log(x) + 1"),
            (r"1", "1"),
            (r"\ln x", "log(x)"),
            (r"\dfrac{1}{x}", "1/x"),
        ],
        2,
        r"$(x\ln x)' = \ln x + 1$，$(x)' = 1$，所以 $(x\ln x - x)' = \ln x + 1 - 1 = \ln x$。这个结果反过来给出 $\int\ln x\,dx = x\ln x - x + C$。",
        {"kind": "deriv", "f": "x*log(x) - x", "domain": "positive"},
    ),
]
