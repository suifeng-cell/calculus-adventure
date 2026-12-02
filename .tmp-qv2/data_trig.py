# -*- coding: utf-8 -*-
"""新增题目：三角函数求导 T-09 ~ T-22（14 题，d1 5 / d2 4 / d3 5）。"""

from model import Q

TRIG = [
    Q(
        "T-09", "trig", 1, "求导：d/dx (3 sin x) = ?", r"\dfrac{d}{dx}\left(3\sin x\right)",
        [
            (r"-3\cos x", "-3*cos(x)"),
            (r"3\cos x", "3*cos(x)"),
            (r"3\sin x", "3*sin(x)"),
            (r"\cos x", "cos(x)"),
        ],
        1,
        r"常数倍法则：$(3\sin x)' = 3\cos x$。",
        {"kind": "deriv", "f": "3*sin(x)", "domain": "all"},
    ),
    Q(
        "T-10", "trig", 1, "求导：d/dx (sin x + cos x) = ?", r"\dfrac{d}{dx}\left(\sin x + \cos x\right)",
        [
            (r"\cos x + \sin x", "cos(x) + sin(x)"),
            (r"-\sin x - \cos x", "-sin(x) - cos(x)"),
            (r"\cos x - \sin x", "cos(x) - sin(x)"),
            (r"\sin x - \cos x", "sin(x) - cos(x)"),
        ],
        2,
        r"逐项求导：$(\sin x)' = \cos x$，$(\cos x)' = -\sin x$，所以结果是 $\cos x - \sin x$。",
        {"kind": "deriv", "f": "sin(x) + cos(x)", "domain": "all"},
    ),
    Q(
        "T-11", "trig", 1, "求导：d/dx (2 cos x) = ?", r"\dfrac{d}{dx}\left(2\cos x\right)",
        [
            (r"-2\sin x", "-2*sin(x)"),
            (r"2\sin x", "2*sin(x)"),
            (r"-2\cos x", "-2*cos(x)"),
            (r"2\cos x", "2*cos(x)"),
        ],
        0,
        r"$(2\cos x)' = 2\cdot(-\sin x) = -2\sin x$。$\cos$ 求导的负号不能丢。",
        {"kind": "deriv", "f": "2*cos(x)", "domain": "all"},
    ),
    Q(
        "T-12", "trig", 1, "求导：d/dx (sin x - x) = ?", r"\dfrac{d}{dx}\left(\sin x - x\right)",
        [
            (r"\cos x + 1", "cos(x) + 1"),
            (r"\cos x", "cos(x)"),
            (r"1 - \cos x", "1 - cos(x)"),
            (r"\cos x - 1", "cos(x) - 1"),
        ],
        3,
        r"$(\sin x)' = \cos x$，$(x)' = 1$，所以 $(\sin x - x)' = \cos x - 1$。",
        {"kind": "deriv", "f": "sin(x) - x", "domain": "all"},
    ),
    Q(
        "T-13", "trig", 1, "求导：d/dx (x + cos x) = ?", r"\dfrac{d}{dx}\left(x + \cos x\right)",
        [
            (r"1 + \sin x", "1 + sin(x)"),
            (r"1 - \sin x", "1 - sin(x)"),
            (r"-\sin x", "-sin(x)"),
            (r"1 + \cos x", "1 + cos(x)"),
        ],
        1,
        r"$(x)' = 1$，$(\cos x)' = -\sin x$，所以 $(x + \cos x)' = 1 - \sin x$。",
        {"kind": "deriv", "f": "x + cos(x)", "domain": "all"},
    ),
    Q(
        "T-14", "trig", 2, "求导：d/dx (sin 4x) = ?", r"\dfrac{d}{dx}\left(\sin 4x\right)",
        [
            (r"\cos 4x", "cos(4*x)"),
            (r"4\sin 4x", "4*sin(4*x)"),
            (r"4\cos 4x", "4*cos(4*x)"),
            (r"-4\cos 4x", "-4*cos(4*x)"),
        ],
        2,
        r"$(\sin u)' = \cos u\cdot u'$，$u = 4x$，$u' = 4$，得 $4\cos 4x$。",
        {"kind": "deriv", "f": "sin(4*x)", "domain": "all"},
    ),
    Q(
        "T-15", "trig", 2, "求导：d/dx (cot 2x) = ?", r"\dfrac{d}{dx}\left(\cot 2x\right)",
        [
            (r"-\dfrac{2}{\sin^{2}(2x)}", "-2/sin(2*x)**2"),
            (r"\dfrac{2}{\sin^{2}(2x)}", "2/sin(2*x)**2"),
            (r"-\dfrac{2}{\cos^{2}(2x)}", "-2/cos(2*x)**2"),
            (r"-\dfrac{1}{\sin^{2}(2x)}", "-1/sin(2*x)**2"),
        ],
        0,
        r"$(\cot u)' = -\dfrac{u'}{\sin^{2}u}$，$u = 2x$，$u' = 2$，得 $-\dfrac{2}{\sin^{2}(2x)}$。",
        {"kind": "deriv", "f": "cot(2*x)", "domain": "cot"},
    ),
    Q(
        "T-16", "trig", 2, "求导：d/dx (tan x + x) = ?", r"\dfrac{d}{dx}\left(\tan x + x\right)",
        [
            (r"\dfrac{1}{\cos^{2}x}", "1/cos(x)**2"),
            (r"\dfrac{1}{\sin^{2}x}", "1/sin(x)**2"),
            (r"\cos^{2}x", "cos(x)**2"),
            (r"\dfrac{1}{\cos^{2}x} + 1", "1/cos(x)**2 + 1"),
        ],
        3,
        r"$(\tan x)' = \dfrac{1}{\cos^{2}x}$，$(x)' = 1$，所以结果是 $\dfrac{1}{\cos^{2}x} + 1$。",
        {"kind": "deriv", "f": "tan(x) + x", "domain": "tan"},
    ),
    Q(
        "T-17", "trig", 2, "求导：d/dx (3 cos x + 2 sin x) = ?", r"\dfrac{d}{dx}\left(3\cos x + 2\sin x\right)",
        [
            (r"3\sin x + 2\cos x", "3*sin(x) + 2*cos(x)"),
            (r"-3\sin x + 2\cos x", "-3*sin(x) + 2*cos(x)"),
            (r"-3\sin x - 2\cos x", "-3*sin(x) - 2*cos(x)"),
            (r"3\sin x - 2\cos x", "3*sin(x) - 2*cos(x)"),
        ],
        1,
        r"$(3\cos x)' = -3\sin x$，$(2\sin x)' = 2\cos x$，所以结果是 $-3\sin x + 2\cos x$。",
        {"kind": "deriv", "f": "3*cos(x) + 2*sin(x)", "domain": "all"},
    ),
    Q(
        "T-18", "trig", 3, "求导：d/dx (x cos x) = ?", r"\dfrac{d}{dx}\left(x\cos x\right)",
        [
            (r"\cos x + x\sin x", "cos(x) + x*sin(x)"),
            (r"-\cos x - x\sin x", "-cos(x) - x*sin(x)"),
            (r"\cos x - x\sin x", "cos(x) - x*sin(x)"),
            (r"-\sin x", "-sin(x)"),
        ],
        2,
        r"乘积法则：$u = x$，$v = \cos x$，得 $1\cdot\cos x + x\cdot(-\sin x) = \cos x - x\sin x$。",
        {"kind": "deriv", "f": "x*cos(x)", "domain": "all"},
    ),
    Q(
        "T-19", "trig", 3, "求导：d/dx (sin x · cos x) = ?", r"\dfrac{d}{dx}\left(\sin x\cos x\right)",
        [
            (r"\sin 2x", "sin(2*x)"),
            (r"\cos 2x", "cos(2*x)"),
            (r"-\cos 2x", "-cos(2*x)"),
            (r"2\cos 2x", "2*cos(2*x)"),
        ],
        1,
        r"乘积法则：$(\sin x\cos x)' = \cos x\cos x + \sin x(-\sin x) = \cos^{2}x - \sin^{2}x$，由倍角公式等于 $\cos 2x$。",
        {"kind": "deriv", "f": "sin(x)*cos(x)", "domain": "all"},
    ),
    Q(
        "T-20", "trig", 3, "求导：d/dx (cos²x) = ?", r"\dfrac{d}{dx}\left(\cos^{2}x\right)",
        [
            (r"\sin 2x", "sin(2*x)"),
            (r"2\sin 2x", "2*sin(2*x)"),
            (r"\cos 2x", "cos(2*x)"),
            (r"-\sin 2x", "-sin(2*x)"),
        ],
        3,
        r"把 $\cos^{2}x$ 看成 $u^{2}$（$u = \cos x$）：$(u^{2})' = 2u u' = 2\cos x\cdot(-\sin x) = -\sin 2x$。",
        {"kind": "deriv", "f": "cos(x)**2", "domain": "all"},
    ),
    Q(
        "T-21", "trig", 3, "求导：d/dx (x sin x + cos x) = ?", r"\dfrac{d}{dx}\left(x\sin x + \cos x\right)",
        [
            (r"x\cos x", "x*cos(x)"),
            (r"\cos x", "cos(x)"),
            (r"x\sin x", "x*sin(x)"),
            (r"\sin x + x\cos x", "sin(x) + x*cos(x)"),
        ],
        0,
        r"$(x\sin x)' = \sin x + x\cos x$，$(\cos x)' = -\sin x$，相加得 $\sin x + x\cos x - \sin x = x\cos x$。",
        {"kind": "deriv", "f": "x*sin(x) + cos(x)", "domain": "all"},
    ),
    Q(
        "T-22", "trig", 3, "求导：d/dx (sin 3x · cos 3x) = ?", r"\dfrac{d}{dx}\left(\sin 3x\cos 3x\right)",
        [
            (r"-3\sin 6x", "-3*sin(6*x)"),
            (r"3\sin 6x", "3*sin(6*x)"),
            (r"3\cos 6x", "3*cos(6*x)"),
            (r"6\cos 6x", "6*cos(6*x)"),
        ],
        2,
        r"乘积法则：$(\sin 3x\cos 3x)' = 3\cos 3x\cos 3x + \sin 3x\cdot(-3\sin 3x) = 3(\cos^{2}3x - \sin^{2}3x) = 3\cos 6x$。",
        {"kind": "deriv", "f": "sin(3*x)*cos(3*x)", "domain": "all"},
    ),
]
