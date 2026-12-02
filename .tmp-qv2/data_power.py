# -*- coding: utf-8 -*-
"""新增题目：幂函数求导 P-09 ~ P-20（12 题，d1 4 / d2 3 / d3 5）。"""

from model import Q

POWER = [
    Q(
        "P-09", "power", 1, "求导：d/dx (x⁷) = ?", r"\dfrac{d}{dx}\left(x^{7}\right)",
        [
            (r"7x^{8}", "7*x**8"),
            (r"7x^{7}", "7*x**7"),
            (r"7x^{6}", "7*x**6"),
            (r"x^{6}", "x**6"),
        ],
        2,
        r"幂函数求导公式 $(x^{n})' = n x^{n-1}$。这里 $n = 7$，指数 7 提到前面做系数，指数本身减 1，得 $7x^{6}$。",
        {"kind": "deriv", "f": "x**7", "domain": "all"},
    ),
    Q(
        "P-10", "power", 1, "求导：d/dx (x¹⁰) = ?", r"\dfrac{d}{dx}\left(x^{10}\right)",
        [
            (r"10x^{10}", "10*x**10"),
            (r"10x^{9}", "10*x**9"),
            (r"9x^{10}", "9*x**10"),
            (r"x^{9}", "x**9"),
        ],
        1,
        r"$(x^{10})' = 10x^{10-1} = 10x^{9}$。常见错误是把指数也留着变成 $10x^{10}$，或者忘了把指数减 1。",
        {"kind": "deriv", "f": "x**10", "domain": "all"},
    ),
    Q(
        "P-11", "power", 1, "求导：d/dx (5x²) = ?", r"\dfrac{d}{dx}\left(5x^{2}\right)",
        [
            (r"10x", "10*x"),
            (r"5x", "5*x"),
            (r"10x^{2}", "10*x**2"),
            (r"2x", "2*x"),
        ],
        0,
        r"常数倍法则：$(5x^{2})' = 5\cdot 2x = 10x$。系数 5 乘上 $x^{2}$ 的导数 $2x$，指数减 1 后 $x$ 的一次方通常省略不写。",
        {"kind": "deriv", "f": "5*x**2", "domain": "all"},
    ),
    Q(
        "P-12", "power", 1, "求导：d/dx (x⁸/8) = ?", r"\dfrac{d}{dx}\left(\dfrac{x^{8}}{8}\right)",
        [
            (r"8x^{7}", "8*x**7"),
            (r"\dfrac{x^{8}}{8}", "x**8/8"),
            (r"\dfrac{x^{7}}{7}", "x**7/7"),
            (r"x^{7}", "x**7"),
        ],
        3,
        r"$\dfrac{x^{8}}{8} = \dfrac{1}{8}x^{8}$，所以导数是 $\dfrac{1}{8}\cdot 8x^{7} = x^{7}$。系数 $\dfrac{1}{8}$ 与求导产生的 8 正好约掉。",
        {"kind": "deriv", "f": "x**8/8", "domain": "all"},
    ),
    Q(
        "P-13", "power", 2, "求导：d/dx (6√x) = ?（x > 0）", r"\dfrac{d}{dx}\left(6\sqrt{x}\right)",
        [
            (r"\dfrac{6}{\sqrt{x}}", "6/sqrt(x)"),
            (r"3\sqrt{x}", "3*sqrt(x)"),
            (r"\dfrac{3}{\sqrt{x}}", "3/sqrt(x)"),
            (r"\dfrac{1}{2\sqrt{x}}", "1/(2*sqrt(x))"),
        ],
        2,
        r"$\sqrt{x} = x^{1/2}$，$(\sqrt{x})' = \dfrac{1}{2\sqrt{x}}$，再乘常数 6 得 $\dfrac{6}{2\sqrt{x}} = \dfrac{3}{\sqrt{x}}$。",
        {"kind": "deriv", "f": "6*sqrt(x)", "domain": "positive"},
    ),
    Q(
        "P-14", "power", 3, "求导：d/dx (x⁻²) = ?（x ≠ 0）", r"\dfrac{d}{dx}\left(x^{-2}\right)",
        [
            (r"2x^{-3}", "2*x**(-3)"),
            (r"-2x^{-2}", "-2*x**(-2)"),
            (r"-2x^{-1}", "-2*x**(-1)"),
            (r"-2x^{-3}", "-2*x**(-3)"),
        ],
        3,
        r"$x^{-2}$ 按公式 $(x^{n})' = n x^{n-1}$ 求导，$n = -2$，得 $-2x^{-2-1} = -2x^{-3}$。负指数的题最容易丢负号。",
        {"kind": "deriv", "f": "x**(-2)", "domain": "nonzero"},
    ),
    Q(
        "P-15", "power", 2, "求导：d/dx (x³ - 2x² + 4) = ?", r"\dfrac{d}{dx}\left(x^{3} - 2x^{2} + 4\right)",
        [
            (r"3x^{2} - 4x + 4", "3*x**2 - 4*x + 4"),
            (r"3x^{2} - 4x", "3*x**2 - 4*x"),
            (r"3x^{2} - 2x", "3*x**2 - 2*x"),
            (r"x^{2} - 4x", "x**2 - 4*x"),
        ],
        1,
        r"逐项求导：$(x^{3})' = 3x^{2}$，$(-2x^{2})' = -4x$，常数 4 的导数是 0，所以结果是 $3x^{2} - 4x$。",
        {"kind": "deriv", "f": "x**3 - 2*x**2 + 4", "domain": "all"},
    ),
    Q(
        "P-16", "power", 3, "求导：d/dx (x^(5/2)) = ?（x > 0）", r"\dfrac{d}{dx}\left(x^{5/2}\right)",
        [
            (r"\dfrac{5}{2}x^{5/2}", "5*x**(5/2)/2"),
            (r"\dfrac{2}{5}x^{3/2}", "2*x**(3/2)/5"),
            (r"\dfrac{5}{2}x^{7/2}", "5*x**(7/2)/2"),
            (r"\dfrac{5}{2}x^{3/2}", "5*x**(3/2)/2"),
        ],
        3,
        r"$x^{5/2}$ 是分数指数幂，$n = \dfrac{5}{2}$，导数为 $\dfrac{5}{2}x^{5/2-1} = \dfrac{5}{2}x^{3/2}$。分数指数相减：$\dfrac{5}{2} - 1 = \dfrac{3}{2}$。",
        {"kind": "deriv", "f": "x**(5/2)", "domain": "positive"},
    ),
    Q(
        "P-17", "power", 3, "求导：d/dx (3x⁻⁴) = ?（x ≠ 0）", r"\dfrac{d}{dx}\left(3x^{-4}\right)",
        [
            (r"12x^{-5}", "12*x**(-5)"),
            (r"-12x^{-4}", "-12*x**(-4)"),
            (r"-12x^{-5}", "-12*x**(-5)"),
            (r"-4x^{-5}", "-4*x**(-5)"),
        ],
        2,
        r"常数 3 先不动：$(3x^{-4})' = 3\cdot(-4)x^{-4-1} = -12x^{-5}$。负号来自指数 $-4$ 提到前面。",
        {"kind": "deriv", "f": "3*x**(-4)", "domain": "nonzero"},
    ),
    Q(
        "P-18", "power", 3, "求导：d/dx (x² + 1/x) = ?（x ≠ 0）", r"\dfrac{d}{dx}\left(x^{2} + \dfrac{1}{x}\right)",
        [
            (r"2x + \dfrac{1}{x^{2}}", "2*x + 1/x**2"),
            (r"2x - \dfrac{1}{x^{2}}", "2*x - 1/x**2"),
            (r"2x - \dfrac{1}{x}", "2*x - 1/x"),
            (r"2x + \ln|x|", "2*x + log(Abs(x))"),
        ],
        1,
        r"把 $\dfrac{1}{x}$ 写成 $x^{-1}$ 后逐项求导：$(x^{2})' = 2x$，$(x^{-1})' = -x^{-2} = -\dfrac{1}{x^{2}}$，合起来是 $2x - \dfrac{1}{x^{2}}$。",
        {"kind": "deriv", "f": "x**2 + 1/x", "domain": "nonzero"},
    ),
    Q(
        "P-19", "power", 3, "求导：d/dx (1/√x) = ?（x > 0）", r"\dfrac{d}{dx}\left(\dfrac{1}{\sqrt{x}}\right)",
        [
            (r"\dfrac{1}{2}x^{-3/2}", "x**(-3/2)/2"),
            (r"-\dfrac{1}{2}x^{-1/2}", "-x**(-1/2)/2"),
            (r"-2x^{-3/2}", "-2*x**(-3/2)"),
            (r"-\dfrac{1}{2}x^{-3/2}", "-x**(-3/2)/2"),
        ],
        3,
        r"$\dfrac{1}{\sqrt{x}} = x^{-1/2}$，导数为 $-\dfrac{1}{2}x^{-1/2-1} = -\dfrac{1}{2}x^{-3/2}$。负号和分数指数都要保留。",
        {"kind": "deriv", "f": "1/sqrt(x)", "domain": "positive"},
    ),
    Q(
        "P-20", "power", 3, "求导：d/dx (2√x + 3/x) = ?（x > 0）", r"\dfrac{d}{dx}\left(2\sqrt{x} + \dfrac{3}{x}\right)",
        [
            (r"\dfrac{1}{\sqrt{x}} + \dfrac{3}{x^{2}}", "1/sqrt(x) + 3/x**2"),
            (r"\dfrac{1}{\sqrt{x}} - \dfrac{3}{x^{2}}", "1/sqrt(x) - 3/x**2"),
            (r"\sqrt{x} - \dfrac{3}{x^{2}}", "sqrt(x) - 3/x**2"),
            (r"\dfrac{1}{2\sqrt{x}} - \dfrac{3}{x^{2}}", "1/(2*sqrt(x)) - 3/x**2"),
        ],
        1,
        r"逐项求导：$(2\sqrt{x})' = 2\cdot\dfrac{1}{2\sqrt{x}} = \dfrac{1}{\sqrt{x}}$，$\left(\dfrac{3}{x}\right)' = -\dfrac{3}{x^{2}}$，所以结果是 $\dfrac{1}{\sqrt{x}} - \dfrac{3}{x^{2}}$。",
        {"kind": "deriv", "f": "2*sqrt(x) + 3/x", "domain": "positive"},
    ),
]
