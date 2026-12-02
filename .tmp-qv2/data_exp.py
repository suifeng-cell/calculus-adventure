# -*- coding: utf-8 -*-
"""新增题目：指数函数求导 E-07 ~ E-18（12 题，d1 5 / d2 3 / d3 4）。"""

from model import Q

EXP = [
    Q(
        "E-07", "exp", 1, "求导：d/dx (e^(3x)) = ?", r"\dfrac{d}{dx}\left(e^{3x}\right)",
        [
            (r"e^{3x}", "exp(3*x)"),
            (r"3xe^{3x}", "3*x*exp(3*x)"),
            (r"3e^{3x}", "3*exp(3*x)"),
            (r"\dfrac{e^{3x}}{3}", "exp(3*x)/3"),
        ],
        2,
        r"链式法则：$(e^{u})' = e^{u}u'$。$u = 3x$，$u' = 3$，得 $3e^{3x}$。",
        {"kind": "deriv", "f": "exp(3*x)", "domain": "all"},
    ),
    Q(
        "E-08", "exp", 1, "求导：d/dx (5eˣ) = ?", r"\dfrac{d}{dx}\left(5e^{x}\right)",
        [
            (r"e^{x}", "exp(x)"),
            (r"5e^{x}", "5*exp(x)"),
            (r"5xe^{x}", "5*x*exp(x)"),
            (r"5e^{x+1}", "5*exp(x+1)"),
        ],
        1,
        r"常数倍法则：$(5e^{x})' = 5e^{x}$。$e^{x}$ 的导数还是 $e^{x}$，常数 5 原样保留。",
        {"kind": "deriv", "f": "5*exp(x)", "domain": "all"},
    ),
    Q(
        "E-09", "exp", 1, "求导：d/dx (eˣ + x) = ?", r"\dfrac{d}{dx}\left(e^{x} + x\right)",
        [
            (r"e^{x}", "exp(x)"),
            (r"e^{x} + x", "exp(x) + x"),
            (r"e^{x+1}", "exp(x+1)"),
            (r"e^{x} + 1", "exp(x) + 1"),
        ],
        3,
        r"逐项求导：$(e^{x})' = e^{x}$，$(x)' = 1$，所以 $(e^{x} + x)' = e^{x} + 1$。",
        {"kind": "deriv", "f": "exp(x) + x", "domain": "all"},
    ),
    Q(
        "E-10", "exp", 1, "求导：d/dx (e^(x+1)) = ?", r"\dfrac{d}{dx}\left(e^{x+1}\right)",
        [
            (r"e^{x}", "exp(x)"),
            (r"e", "E"),
            (r"e^{x+1}", "exp(x+1)"),
            (r"e^{x} + 1", "exp(x) + 1"),
        ],
        2,
        r"先把 $e^{x+1}$ 拆成 $e\cdot e^{x}$，常数倍求导得 $e\cdot e^{x} = e^{x+1}$。指数上加一个常数不改变「导数等于自己」这件事。",
        {"kind": "deriv", "f": "exp(x+1)", "domain": "all"},
    ),
    Q(
        "E-11", "exp", 1, "求导：d/dx (3ˣ) = ?", r"\dfrac{d}{dx}\left(3^{x}\right)",
        [
            (r"3^{x}\ln 3", "3**x*log(3)"),
            (r"3^{x}", "3**x"),
            (r"x3^{x-1}", "x*3**(x-1)"),
            (r"\dfrac{3^{x}}{\ln 3}", "3**x/log(3)"),
        ],
        0,
        r"$(a^{x})' = a^{x}\ln a$，取 $a = 3$ 得 $3^{x}\ln 3$。$\ln 3$ 是常数因子，不能漏，也不能写成除以 $\ln 3$。",
        {"kind": "deriv", "f": "3**x", "domain": "all"},
    ),
    Q(
        "E-12", "exp", 2, "求导：d/dx (e^(-2x)) = ?", r"\dfrac{d}{dx}\left(e^{-2x}\right)",
        [
            (r"2e^{-2x}", "2*exp(-2*x)"),
            (r"-2e^{-2x}", "-2*exp(-2*x)"),
            (r"-2xe^{-2x}", "-2*x*exp(-2*x)"),
            (r"-e^{-2x}", "-exp(-2*x)"),
        ],
        1,
        r"$u = -2x$，$u' = -2$，$(e^{-2x})' = e^{-2x}\cdot(-2) = -2e^{-2x}$。",
        {"kind": "deriv", "f": "exp(-2*x)", "domain": "all"},
    ),
    Q(
        "E-13", "exp", 2, "求导：d/dx (e^(2x)/2) = ?", r"\dfrac{d}{dx}\left(\dfrac{e^{2x}}{2}\right)",
        [
            (r"\dfrac{1}{2}e^{2x}", "exp(2*x)/2"),
            (r"2e^{2x}", "2*exp(2*x)"),
            (r"e^{2x}", "exp(2*x)"),
            (r"\dfrac{e^{2x}}{4}", "exp(2*x)/4"),
        ],
        2,
        r"先把系数 $\dfrac{1}{2}$ 提出来：$\left(\dfrac{1}{2}e^{2x}\right)' = \dfrac{1}{2}\cdot 2e^{2x} = e^{2x}$。系数 $\dfrac{1}{2}$ 与链式法则产生的 2 正好约掉。",
        {"kind": "deriv", "f": "exp(2*x)/2", "domain": "all"},
    ),
    Q(
        "E-14", "exp", 2, "求导：d/dx (e^(4x) - e^(-x)) = ?", r"\dfrac{d}{dx}\left(e^{4x} - e^{-x}\right)",
        [
            (r"4e^{4x} - e^{-x}", "4*exp(4*x) - exp(-x)"),
            (r"4e^{4x} + e^{-x}", "4*exp(4*x) + exp(-x)"),
            (r"e^{4x} + e^{-x}", "exp(4*x) + exp(-x)"),
            (r"\dfrac{e^{4x}}{4} - e^{-x}", "exp(4*x)/4 - exp(-x)"),
        ],
        1,
        r"逐项求导：$(e^{4x})' = 4e^{4x}$，$(e^{-x})' = -e^{-x}$，所以 $(e^{4x} - e^{-x})' = 4e^{4x} - (-e^{-x}) = 4e^{4x} + e^{-x}$。两个负号相遇变正号。",
        {"kind": "deriv", "f": "exp(4*x) - exp(-x)", "domain": "all"},
    ),
    Q(
        "E-15", "exp", 3, "求导：d/dx (x²·eˣ) = ?", r"\dfrac{d}{dx}\left(x^{2}e^{x}\right)",
        [
            (r"(x^{2} + 2)e^{x}", "(x**2 + 2)*exp(x)"),
            (r"2xe^{x}", "2*x*exp(x)"),
            (r"x^{2}e^{x}", "x**2*exp(x)"),
            (r"(x^{2} + 2x)e^{x}", "(x**2 + 2*x)*exp(x)"),
        ],
        3,
        r"乘积法则 $(uv)' = u'v + uv'$，$u = x^{2}$，$v = e^{x}$：$2x\,e^{x} + x^{2}e^{x} = (x^{2} + 2x)e^{x}$。",
        {"kind": "deriv", "f": "x**2*exp(x)", "domain": "all"},
    ),
    Q(
        "E-16", "exp", 3, "求导：d/dx (e^(2x)·e^(3x)) = ?", r"\dfrac{d}{dx}\left(e^{2x}\cdot e^{3x}\right)",
        [
            (r"5e^{5x}", "5*exp(5*x)"),
            (r"6e^{5x}", "6*exp(5*x)"),
            (r"5e^{6x}", "5*exp(6*x)"),
            (r"e^{5x}", "exp(5*x)"),
        ],
        0,
        r"先合并：$e^{2x}\cdot e^{3x} = e^{5x}$，所以导数是 $5e^{5x}$。用乘积法则算也一样：$2e^{2x}e^{3x} + 3e^{2x}e^{3x} = 5e^{5x}$。",
        {"kind": "deriv", "f": "exp(2*x)*exp(3*x)", "domain": "all"},
    ),
    Q(
        "E-17", "exp", 3, "求导：d/dx (2e^(-x) + e^(2x)) = ?", r"\dfrac{d}{dx}\left(2e^{-x} + e^{2x}\right)",
        [
            (r"2e^{-x} + 2e^{2x}", "2*exp(-x) + 2*exp(2*x)"),
            (r"-2e^{-x} + e^{2x}", "-2*exp(-x) + exp(2*x)"),
            (r"-2e^{-x} + 2e^{2x}", "-2*exp(-x) + 2*exp(2*x)"),
            (r"-2e^{x} + 2e^{2x}", "-2*exp(x) + 2*exp(2*x)"),
        ],
        2,
        r"$(2e^{-x})' = 2\cdot(-e^{-x}) = -2e^{-x}$，$(e^{2x})' = 2e^{2x}$，合起来是 $-2e^{-x} + 2e^{2x}$。",
        {"kind": "deriv", "f": "2*exp(-x) + exp(2*x)", "domain": "all"},
    ),
    Q(
        "E-18", "exp", 3, "求导：d/dx (2ˣ + x²) = ?", r"\dfrac{d}{dx}\left(2^{x} + x^{2}\right)",
        [
            (r"2^{x} + 2x", "2**x + 2*x"),
            (r"2^{x}\ln 2 + 2x", "2**x*log(2) + 2*x"),
            (r"x2^{x-1} + 2x", "x*2**(x-1) + 2*x"),
            (r"2^{x}\ln 2 + x^{2}", "2**x*log(2) + x**2"),
        ],
        1,
        r"指数项按 $(2^{x})' = 2^{x}\ln 2$，幂函数项按 $(x^{2})' = 2x$，所以结果是 $2^{x}\ln 2 + 2x$。两类函数混在一起时最容易把 $2^{x}$ 当成幂函数。",
        {"kind": "deriv", "f": "2**x + x**2", "domain": "all"},
    ),
]
