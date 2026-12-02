/**
 * 题库生成器（v1.0）
 *
 * 为什么用脚本生成而不是手写 JSON：
 * 1. LaTeX 排版串与 sympy 校验式由同一份参数派生，永远不会不同步
 * 2. 加题只需加参数，不必重复抄四遍选项
 * 3. 选项的「错误方向」按题型模板统一设计，避免出现数学等价的歧义选项
 *
 * 产出：src/data/questions.json（v2 结构，带 tex / options(LaTeX) / exprs / verify）
 * 生成后必须跑 tools/verify-math.py 做符号核验，核验不过的题不允许进游戏。
 *
 * 用法：node tools/gen-bank.mjs
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = join(__dirname, '..', 'src', 'data', 'questions.json');

const questions = [];
const counters = {};
function nextId(prefix) {
  counters[prefix] = (counters[prefix] || 0) + 1;
  return `${prefix}-${String(counters[prefix]).padStart(2, '0')}`;
}

/** 统一的题目构造：options 传 [{t: LaTeX, e: sympy}]，answer 是正确项下标 */
function add({ prefix, topic, difficulty, prompt, tex, options, answer, explanation, verify }) {
  const manual = verify && verify.kind === 'manual';
  questions.push({
    id: nextId(prefix),
    topic,
    difficulty,
    prompt: fixLatex(prompt),
    tex: fixLatex(tex),
    options: options.map((o) => fixLatex(o.t)),
    // 概念题没有可机验表达式，exprs 置 null，交由 verify 的 note 人工推导
    exprs: manual ? null : options.map((o) => o.e),
    answer,
    explanation: fixLatex(explanation),
    verify,
  });
}

/**
 * LaTeX 归一化。
 *
 * 起因：批量替换/拼接把 `\pi`、`\int` 写成了单反斜杠，JS 里 `\p`、`\i`
 * 是无效转义，会被直接吞掉，于是 `\pi` 变成 `pi`——界面上显示成斜体 p、i，
 * 而 KaTeX 并不报错，之前的检查抓不到。
 * 这里把「没有反斜杠的已知命令名」补回反斜杠，作为最后一道保险。
 */
const LATEX_COMMANDS = [
  'pi', 'theta', 'alpha', 'beta', 'gamma', 'delta', 'lambda', 'mu', 'sigma', 'omega', 'infty',
  'frac', 'dfrac', 'cfrac', 'sqrt', 'cdot', 'times', 'div', 'pm',
  'left', 'right', 'big', 'Big',
  'sin', 'cos', 'tan', 'cot', 'sec', 'csc',
  'arcsin', 'arccos', 'arctan', 'arccot',
  'ln', 'log', 'exp',
  'int', 'sum', 'prod', 'lim', 'partial',
  'ne', 'le', 'ge', 'approx', 'equiv',
  'quad', 'qquad', 'text', 'mathrm', 'operatorname', 'displaystyle',
  'to', 'rightarrow', 'infty',
];
const CMD_RE = new RegExp(
  '(?<![\\\\A-Za-z])(' + LATEX_COMMANDS.slice().sort((a, b) => b.length - a.length).join('|') + ')(?![A-Za-z])',
  'g'
);
function fixLatex(s) {
  if (typeof s !== 'string') return s;
  // 先保护 \operatorname{...} 与 \text{...} 的花括号内容，避免把里面的
  // 命令名（如 \operatorname{arccot} 里的 arccot）再加一层反斜杠
  const keep = [];
  let out = s.replace(/\\(operatorname|text|mathrm)\{[^}]*\}/g, (m) => {
    keep.push(m);
    return `\u0000${keep.length - 1}\u0000`;
  });
  out = out.replace(CMD_RE, '\\$1');
  out = out.replace(/\u0000(\d+)\u0000/g, (_, i) => keep[Number(i)]);
  return out;
}


/** 把选项数组按正确项下标重排，正确答案的位置随题轮换，避免总选 A */
function rotate(list, k) {
  const n = list.length;
  const out = [];
  for (let i = 0; i < n; i++) out.push(list[(i + k) % n]);
  return out;
}

const DERIV_PROMPT = '求下列函数的导数：';
const INT_PROMPT = '求下列不定积分：';
const DEF_PROMPT = '计算下列定积分：';

// ─────────────────────────── 幂函数求导 ───────────────────────────

const powerCases = [
  { n: 2, d: 1 },
  { n: 3, d: 1 },
  { n: 4, d: 1 },
  { n: 5, d: 2 },
  { n: 6, d: 2 },
  { n: 7, d: 2 },
  { n: 8, d: 3 },
];
powerCases.forEach(({ n, d }, i) => {
  const correct = { t: `${n}x^{${n - 1}}`, e: `${n}*x**${n - 1}` };
  const wrongs = [
    { t: `${n}x^{${n}}`, e: `${n}*x**${n}` },
    { t: `${n - 1}x^{${n - 1}}`, e: `${n - 1}*x**${n - 1}` },
    { t: `x^{${n - 1}}`, e: `x**${n - 1}` },
  ];
  const opts = rotate([correct, ...wrongs], i % 4);
  add({
    prefix: 'P',
    topic: 'power',
    difficulty: d,
    prompt: DERIV_PROMPT,
    tex: `\\dfrac{d}{dx}\\left(x^{${n}}\\right) = ?`,
    options: opts,
    answer: opts.indexOf(correct),
    explanation: `幂函数求导公式 $(x^{n})' = n\\,x^{n-1}$。这里 $n = ${n}$，指数往下降一级，原指数提出来当系数，所以结果是 $${n}x^{${n - 1}}$。`,
    verify: { kind: 'deriv', f: `x**${n}`, domain: 'all' },
  });
});

// 特殊幂：1/x, √x, x^(1/3), x^-3, x^-2
const powerSpecial = [
  {
    tex: '\\dfrac{d}{dx}\\left(\\dfrac{1}{x}\\right)',
    f: '1/x',
    correct: { t: '-\\dfrac{1}{x^{2}}', e: '-1/x**2' },
    wrongs: [
      { t: '\\dfrac{1}{x^{2}}', e: '1/x**2' },
      { t: '-\\dfrac{1}{x}', e: '-1/x' },
      { t: '\\ln|x|', e: 'log(Abs(x))' },
    ],
    expl: '把 $\\dfrac{1}{x}$ 写成 $x^{-1}$，用幂函数公式：$(x^{-1})\' = -1\\cdot x^{-2} = -\\dfrac{1}{x^{2}}$。$\\ln|x|$ 是 $\\int \\dfrac{1}{x}\\,dx$ 的结果，求导与积分方向相反。',
    domain: 'nonzero',
  },
  {
    tex: '\\dfrac{d}{dx}\\left(\\sqrt{x}\\right)',
    f: 'sqrt(x)',
    correct: { t: '\\dfrac{1}{2\\sqrt{x}}', e: '1/(2*sqrt(x))' },
    wrongs: [
      { t: '\\dfrac{1}{\\sqrt{x}}', e: '1/sqrt(x)' },
      { t: '2\\sqrt{x}', e: '2*sqrt(x)' },
      { t: '-\\dfrac{1}{2\\sqrt{x}}', e: '-1/(2*sqrt(x))' },
    ],
    expl: '$\\sqrt{x} = x^{\\frac{1}{2}}$，套 $(x^{n})\' = n\\,x^{n-1}$：$n = \\dfrac{1}{2}$，得 $\\dfrac{1}{2}x^{-1/2} = \\dfrac{1}{2\\sqrt{x}}$。定义域 $x > 0$。',
    domain: 'positive',
  },
  {
    tex: '\\dfrac{d}{dx}\\left(x^{\\frac{1}{3}}\\right)',
    f: 'x**(1/3)',
    correct: { t: '\\dfrac{1}{3}x^{-\\frac{2}{3}}', e: 'x**(-2/3)/3' },
    wrongs: [
      { t: '3x^{\\frac{2}{3}}', e: '3*x**(2/3)' },
      { t: '\\dfrac{1}{3}x^{\\frac{4}{3}}', e: 'x**(4/3)/3' },
      { t: '-\\dfrac{1}{3}x^{-\\frac{4}{3}}', e: '-x**(-4/3)/3' },
    ],
    expl: '指数 $\\dfrac{1}{3}$ 往下减一，得 $\\dfrac{1}{3} - 1 = -\\dfrac{2}{3}$，系数仍是 $\\dfrac{1}{3}$，所以是 $\\dfrac{1}{3}x^{-\\frac{2}{3}}$。',
    domain: 'positive',
  },
  {
    tex: '\\dfrac{d}{dx}\\left(x^{-3}\\right)',
    f: 'x**(-3)',
    correct: { t: '-3x^{-4}', e: '-3*x**(-4)' },
    wrongs: [
      { t: '-3x^{-2}', e: '-3*x**(-2)' },
      { t: '3x^{-4}', e: '3*x**(-4)' },
      { t: '-3x^{-3}', e: '-3*x**(-3)' },
    ],
    expl: '负指数同样按 $(x^{n})\' = n\\,x^{n-1}$ 处理：$n = -3$，得 $-3x^{-4}$。指数减一会变得更负，不要把负号丢了。',
    domain: 'nonzero',
  },
  {
    tex: '\\dfrac{d}{dx}\\left(2x^{3}\\right)',
    f: '2*x**3',
    correct: { t: '6x^{2}', e: '6*x**2' },
    wrongs: [
      { t: '2x^{2}', e: '2*x**2' },
      { t: '6x^{3}', e: '6*x**3' },
      { t: '3x^{2}', e: '3*x**2' },
    ],
    expl: '常数倍法则：$(2x^{3})\' = 2\\cdot(x^{3})\' = 2\\cdot 3x^{2} = 6x^{2}$。系数和指数要相乘，别只留一个。',
    domain: 'all',
  },
  {
    tex: '\\dfrac{d}{dx}\\left(x^{2} + 3x + 5\\right)',
    f: 'x**2 + 3*x + 5',
    correct: { t: '2x + 3', e: '2*x + 3' },
    wrongs: [
      { t: '2x + 3x', e: '2*x + 3*x' },
      { t: '2x + 8', e: '2*x + 8' },
      { t: 'x^{2} + 3', e: 'x**2 + 3' },
    ],
    expl: '逐项求导：$(x^{2})\' = 2x$，$(3x)\' = 3$，常数 $5$ 的导数是 $0$，所以结果是 $2x + 3$。',
    domain: 'all',
  },
  {
    tex: '\\dfrac{d}{dx}\\left(4x^{5} - 2x\\right)',
    f: '4*x**5 - 2*x',
    correct: { t: '20x^{4} - 2', e: '20*x**4 - 2' },
    wrongs: [
      { t: '20x^{4} - 2x', e: '20*x**4 - 2*x' },
      { t: '4x^{4} - 2', e: '4*x**4 - 2' },
      { t: '20x^{5} - 2', e: '20*x**5 - 2' },
    ],
    expl: '逐项求导：$(4x^{5})\' = 4\\cdot 5x^{4} = 20x^{4}$，$(-2x)\' = -2$，答案 $20x^{4} - 2$。',
    domain: 'all',
  },
];

powerSpecial.forEach((c, i) => {
  const opts = rotate([c.correct, ...c.wrongs], (i + 2) % 4);
  add({
    prefix: 'P',
    topic: 'power',
    difficulty: i < 2 ? 2 : 3,
    prompt: DERIV_PROMPT,
    tex: `${c.tex} = ?`,
    options: opts,
    answer: opts.indexOf(c.correct),
    explanation: c.expl,
    verify: { kind: 'deriv', f: c.f, domain: c.domain },
  });
});

// ─────────────────────────── 指数函数求导 ───────────────────────────

const expCases = [
  {
    tex: '\\dfrac{d}{dx}\\left(e^{x}\\right)',
    f: 'exp(x)',
    correct: { t: 'e^{x}', e: 'exp(x)' },
    wrongs: [
      { t: 'xe^{x}', e: 'x*exp(x)' },
      { t: 'e^{x+1}', e: 'exp(x+1)' },
      { t: 'e^{x-1}', e: 'exp(x-1)' },
    ],
    expl: '$e^{x}$ 的导数还是 $e^{x}$，这是自然指数最核心的性质。',
    domain: 'all',
  },
  {
    tex: '\\dfrac{d}{dx}\\left(e^{2x}\\right)',
    f: 'exp(2*x)',
    correct: { t: '2e^{2x}', e: '2*exp(2*x)' },
    wrongs: [
      { t: 'e^{2x}', e: 'exp(2*x)' },
      { t: '2xe^{2x}', e: '2*x*exp(2*x)' },
      { t: '\\dfrac{e^{2x}}{2}', e: 'exp(2*x)/2' },
    ],
    expl: '链式法则：$(e^{u})\' = e^{u}\\cdot u\'$。这里 $u = 2x$，$u\' = 2$，所以结果是 $2e^{2x}$。内层导数不能漏。',
    domain: 'all',
  },
  {
    tex: '\\dfrac{d}{dx}\\left(e^{-x}\\right)',
    f: 'exp(-x)',
    correct: { t: '-e^{-x}', e: '-exp(-x)' },
    wrongs: [
      { t: 'e^{-x}', e: 'exp(-x)' },
      { t: '-xe^{-x}', e: '-x*exp(-x)' },
      { t: '\\dfrac{e^{-x}}{x}', e: 'exp(-x)/x' },
    ],
    expl: '链式法则：$u = -x$，$u\' = -1$，所以 $(e^{-x})\' = e^{-x}\\cdot(-1) = -e^{-x}$。',
    domain: 'all',
  },
  {
    tex: '\\dfrac{d}{dx}\\left(2^{x}\\right)',
    f: '2**x',
    correct: { t: '2^{x}\\ln 2', e: '2**x*log(2)' },
    wrongs: [
      { t: '2^{x}', e: '2**x' },
      { t: '2\\cdot 2^{x}', e: '2*2**x' },
      { t: '\\dfrac{2^{x}}{\\ln 2}', e: '2**x/log(2)' },
    ],
    expl: '一般指数函数：$(a^{x})\' = a^{x}\\ln a$。$a = 2$ 时要乘 $\\ln 2$，不是乘 $2$。',
    domain: 'all',
  },
  {
    tex: '\\dfrac{d}{dx}\\left(3^{x}\\right)',
    f: '3**x',
    correct: { t: '3^{x}\\ln 3', e: '3**x*log(3)' },
    wrongs: [
      { t: '3^{x}', e: '3**x' },
      { t: '3\\cdot 3^{x}', e: '3*3**x' },
      { t: '\\dfrac{3^{x}}{\\ln 3}', e: '3**x/log(3)' },
    ],
    expl: '$(a^{x})\' = a^{x}\\ln a$，取 $a = 3$ 得 $3^{x}\\ln 3$。',
    domain: 'all',
  },
  {
    tex: '\\dfrac{d}{dx}\\left(xe^{x}\\right)',
    f: 'x*exp(x)',
    correct: { t: '(1 + x)e^{x}', e: '(1 + x)*exp(x)' },
    wrongs: [
      { t: 'e^{x}', e: 'exp(x)' },
      { t: 'xe^{x}', e: 'x*exp(x)' },
      { t: '(x - 1)e^{x}', e: '(x - 1)*exp(x)' },
    ],
    expl: '乘积法则 $(uv)\' = u\'v + uv\'$：$u = x$，$v = e^{x}$，得 $1\\cdot e^{x} + x\\cdot e^{x} = (1+x)e^{x}$。',
    domain: 'all',
  },
  {
    tex: '\\dfrac{d}{dx}\\left(e^{3x}\\right)',
    f: 'exp(3*x)',
    correct: { t: '3e^{3x}', e: '3*exp(3*x)' },
    wrongs: [
      { t: 'e^{3x}', e: 'exp(3*x)' },
      { t: '3xe^{3x}', e: '3*x*exp(3*x)' },
      { t: '\\dfrac{e^{3x}}{3}', e: 'exp(3*x)/3' },
    ],
    expl: '链式法则：$u = 3x$，$u\' = 3$，所以 $(e^{3x})\' = 3e^{3x}$。',
    domain: 'all',
  },
  {
    tex: '\\dfrac{d}{dx}\\left(e^{x^{2}}\\right)',
    f: 'exp(x**2)',
    correct: { t: '2xe^{x^{2}}', e: '2*x*exp(x**2)' },
    wrongs: [
      { t: 'e^{x^{2}}', e: 'exp(x**2)' },
      { t: '2e^{x^{2}}', e: '2*exp(x**2)' },
      { t: 'x^{2}e^{x^{2}}', e: 'x**2*exp(x**2)' },
    ],
    expl: '链式法则：$u = x^{2}$，$u\' = 2x$，所以 $(e^{x^{2}})\' = 2x\\,e^{x^{2}}$。',
    domain: 'all',
  },
];

expCases.forEach((c, i) => {
  const opts = rotate([c.correct, ...c.wrongs], i % 4);
  add({
    prefix: 'E',
    topic: 'exp',
    difficulty: i < 2 ? 1 : i < 5 ? 2 : 3,
    prompt: DERIV_PROMPT,
    tex: `${c.tex} = ?`,
    options: opts,
    answer: opts.indexOf(c.correct),
    explanation: c.expl,
    verify: { kind: 'deriv', f: c.f, domain: c.domain },
  });
});

// ─────────────────────────── 对数函数求导 ───────────────────────────

const logCases = [
  {
    tex: '\\dfrac{d}{dx}\\left(\\ln x\\right)',
    f: 'log(x)',
    correct: { t: '\\dfrac{1}{x}', e: '1/x' },
    wrongs: [
      { t: '\\dfrac{\\ln x}{x}', e: 'log(x)/x' },
      { t: '\\dfrac{1}{x\\ln x}', e: '1/(x*log(x))' },
      { t: 'x', e: 'x' },
    ],
    expl: '$(\\ln x)\' = \\dfrac{1}{x}$，定义域 $x > 0$。这是必须背下来的基本公式。',
    domain: 'positive',
  },
  {
    tex: '\\dfrac{d}{dx}\\left(\\ln 3x\\right)',
    f: 'log(3*x)',
    correct: { t: '\\dfrac{1}{x}', e: '1/x' },
    wrongs: [
      { t: '\\dfrac{3}{x}', e: '3/x' },
      { t: '\\dfrac{1}{3x}', e: '1/(3*x)' },
      { t: '\\dfrac{\\ln 3}{x}', e: 'log(3)/x' },
    ],
    expl: '链式法则：$(\\ln 3x)\' = \\dfrac{1}{3x}\\cdot 3 = \\dfrac{1}{x}$。也可先化简 $\\ln 3x = \\ln 3 + \\ln x$，常数项求导为 $0$。',
    domain: 'positive',
  },
  {
    tex: '\\dfrac{d}{dx}\\left(\\lg x\\right)',
    f: 'log(x, 10)',
    correct: { t: '\\dfrac{1}{x\\ln 10}', e: '1/(x*log(10))' },
    wrongs: [
      { t: '\\dfrac{1}{x}', e: '1/x' },
      { t: '\\dfrac{\\ln 10}{x}', e: 'log(10)/x' },
      { t: '\\dfrac{1}{10x}', e: '1/(10*x)' },
    ],
    expl: '一般对数：$(\\log_a x)\' = \\dfrac{1}{x\\ln a}$。$\\lg x = \\log_{10}x$，$a = 10$，所以是 $\\dfrac{1}{x\\ln 10}$。',
    domain: 'positive',
  },
  {
    tex: '\\dfrac{d}{dx}\\left(\\ln x^{2}\\right)',
    f: 'log(x**2)',
    correct: { t: '\\dfrac{2}{x}', e: '2/x' },
    wrongs: [
      { t: '\\dfrac{1}{x^{2}}', e: '1/x**2' },
      { t: '2x', e: '2*x' },
      { t: '\\dfrac{1}{2x}', e: '1/(2*x)' },
    ],
    expl: '链式法则：$(\\ln x^{2})\' = \\dfrac{1}{x^{2}}\\cdot 2x = \\dfrac{2}{x}$。当 $x \\ne 0$ 时 $\\ln x^{2} = 2\\ln|x|$，求导结果一致。',
    domain: 'nonzero',
  },
  {
    tex: '\\dfrac{d}{dx}\\left(x\\ln x\\right)',
    f: 'x*log(x)',
    correct: { t: '\\ln x + 1', e: 'log(x) + 1' },
    wrongs: [
      { t: '\\ln x', e: 'log(x)' },
      { t: '\\dfrac{1}{x}', e: '1/x' },
      { t: 'x + \\ln x', e: 'x + log(x)' },
    ],
    expl: '乘积法则：$u = x$，$v = \\ln x$，得 $1\\cdot\\ln x + x\\cdot\\dfrac{1}{x} = \\ln x + 1$。',
    domain: 'positive',
  },
  {
    tex: '\\dfrac{d}{dx}\\left(\\log_2 x\\right)',
    f: 'log(x, 2)',
    correct: { t: '\\dfrac{1}{x\\ln 2}', e: '1/(x*log(2))' },
    wrongs: [
      { t: '\\dfrac{1}{x}', e: '1/x' },
      { t: '\\dfrac{\\ln 2}{x}', e: 'log(2)/x' },
      { t: '\\dfrac{2}{x}', e: '2/x' },
    ],
    expl: '$(\\log_a x)\' = \\dfrac{1}{x\\ln a}$，取 $a = 2$。分子是 $1$，分母多一个 $\\ln a$，方向别记反。',
    domain: 'positive',
  },
  {
    tex: '\\dfrac{d}{dx}\\left(\\ln 5x\\right)',
    f: 'log(5*x)',
    correct: { t: '\\dfrac{1}{x}', e: '1/x' },
    wrongs: [
      { t: '\\dfrac{5}{x}', e: '5/x' },
      { t: '\\dfrac{1}{5x}', e: '1/(5*x)' },
      { t: '\\dfrac{\\ln 5}{x}', e: 'log(5)/x' },
    ],
    expl: '$\\ln 5x = \\ln 5 + \\ln x$，常数 $\\ln 5$ 求导为 $0$，只剩 $\\dfrac{1}{x}$。',
    domain: 'positive',
  },
];

logCases.forEach((c, i) => {
  const opts = rotate([c.correct, ...c.wrongs], (i + 1) % 4);
  add({
    prefix: 'L',
    topic: 'log',
    difficulty: i < 2 ? 1 : i < 4 ? 2 : 3,
    prompt: DERIV_PROMPT,
    tex: `${c.tex} = ?`,
    options: opts,
    answer: opts.indexOf(c.correct),
    explanation: c.expl,
    verify: { kind: 'deriv', f: c.f, domain: c.domain },
  });
});

// ─────────────────────────── 三角函数求导 ───────────────────────────

const trigCases = [
  {
    tex: '\\dfrac{d}{dx}\\left(\\sin x\\right)',
    f: 'sin(x)',
    correct: { t: '\\cos x', e: 'cos(x)' },
    wrongs: [
      { t: '-\\cos x', e: '-cos(x)' },
      { t: '\\sin x', e: 'sin(x)' },
      { t: '-\\sin x', e: '-sin(x)' },
    ],
    expl: '$(\\sin x)\' = \\cos x$。对应的 $(\\cos x)\' = -\\sin x$，两个公式的符号别记混。',
    domain: 'all',
  },
  {
    tex: '\\dfrac{d}{dx}\\left(\\cos x\\right)',
    f: 'cos(x)',
    correct: { t: '-\\sin x', e: '-sin(x)' },
    wrongs: [
      { t: '\\sin x', e: 'sin(x)' },
      { t: '-\\cos x', e: '-cos(x)' },
      { t: '\\cos x', e: 'cos(x)' },
    ],
    expl: '$(\\cos x)\' = -\\sin x$，余弦求导会带一个负号，这是最常见的失分点。',
    domain: 'all',
  },
  {
    tex: '\\dfrac{d}{dx}\\left(\\tan x\\right)',
    f: 'tan(x)',
    correct: { t: '\\dfrac{1}{\\cos^{2}x}', e: '1/cos(x)**2' },
    wrongs: [
      { t: '\\dfrac{1}{\\sin^{2}x}', e: '1/sin(x)**2' },
      { t: '\\cos^{2}x', e: 'cos(x)**2' },
      { t: '-\\dfrac{1}{\\cos^{2}x}', e: '-1/cos(x)**2' },
    ],
    expl: '$(\\tan x)\' = \\sec^{2}x = \\dfrac{1}{\\cos^{2}x}$，也等于 $1 + \\tan^{2}x$。定义域 $x \\ne \\dfrac{\\pi}{2} + k\\pi$。',
    domain: 'tan',
  },
  {
    tex: '\\dfrac{d}{dx}\\left(\\cot x\\right)',
    f: 'cot(x)',
    correct: { t: '-\\dfrac{1}{\\sin^{2}x}', e: '-1/sin(x)**2' },
    wrongs: [
      { t: '\\dfrac{1}{\\sin^{2}x}', e: '1/sin(x)**2' },
      { t: '-\\dfrac{1}{\\cos^{2}x}', e: '-1/cos(x)**2' },
      { t: '\\dfrac{1}{\\cos^{2}x}', e: '1/cos(x)**2' },
    ],
    expl: '$(\\cot x)\' = -\\csc^{2}x = -\\dfrac{1}{\\sin^{2}x}$。与 $\\tan x$ 的导数为正相反，这里带负号。',
    domain: 'cot',
  },
  {
    tex: '\\dfrac{d}{dx}\\left(\\sin 2x\\right)',
    f: 'sin(2*x)',
    correct: { t: '2\\cos 2x', e: '2*cos(2*x)' },
    wrongs: [
      { t: '\\cos 2x', e: 'cos(2*x)' },
      { t: '-2\\cos 2x', e: '-2*cos(2*x)' },
      { t: '2\\sin 2x', e: '2*sin(2*x)' },
    ],
    expl: '链式法则：$(\\sin u)\' = \\cos u\\cdot u\'$。$u = 2x$，$u\' = 2$，得 $2\\cos 2x$。',
    domain: 'all',
  },
  {
    tex: '\\dfrac{d}{dx}\\left(\\cos 3x\\right)',
    f: 'cos(3*x)',
    correct: { t: '-3\\sin 3x', e: '-3*sin(3*x)' },
    wrongs: [
      { t: '3\\sin 3x', e: '3*sin(3*x)' },
      { t: '-\\sin 3x', e: '-sin(3*x)' },
      { t: '-3\\cos 3x', e: '-3*cos(3*x)' },
    ],
    expl: '$(\\cos u)\' = -\\sin u\\cdot u\'$，$u = 3x$，$u\' = 3$，得 $-3\\sin 3x$。负号和系数都不能少。',
    domain: 'all',
  },
  {
    tex: '\\dfrac{d}{dx}\\left(\\tan 3x\\right)',
    f: 'tan(3*x)',
    correct: { t: '\\dfrac{3}{\\cos^{2}3x}', e: '3/cos(3*x)**2' },
    wrongs: [
      { t: '\\dfrac{1}{\\cos^{2}3x}', e: '1/cos(3*x)**2' },
      { t: '\\dfrac{3}{\\cos^{2}x}', e: '3/cos(x)**2' },
      { t: '-\\dfrac{3}{\\cos^{2}3x}', e: '-3/cos(3*x)**2' },
    ],
    expl: '链式法则：$(\\tan u)\' = \\dfrac{u\'}{\\cos^{2}u}$。$u = 3x$，$u\' = 3$，所以是 $\\dfrac{3}{\\cos^{2}3x}$。',
    domain: 'tan3',
  },
  {
    tex: '\\dfrac{d}{dx}\\left(x\\sin x\\right)',
    f: 'x*sin(x)',
    correct: { t: '\\sin x + x\\cos x', e: 'sin(x) + x*cos(x)' },
    wrongs: [
      { t: 'x\\cos x', e: 'x*cos(x)' },
      { t: '\\sin x - x\\cos x', e: 'sin(x) - x*cos(x)' },
      { t: '\\cos x + x\\sin x', e: 'cos(x) + x*sin(x)' },
    ],
    expl: '乘积法则：$u = x$，$v = \\sin x$，得 $1\\cdot\\sin x + x\\cdot\\cos x$。',
    domain: 'all',
  },
  {
    tex: '\\dfrac{d}{dx}\\left(\\sin\\left(x^{2}\\right)\\right)',
    f: 'sin(x**2)',
    correct: { t: '2x\\cos\\left(x^{2}\\right)', e: '2*x*cos(x**2)' },
    wrongs: [
      { t: '\\cos\\left(x^{2}\\right)', e: 'cos(x**2)' },
      { t: '2x\\sin\\left(x^{2}\\right)', e: '2*x*sin(x**2)' },
      { t: '-2x\\cos\\left(x^{2}\\right)', e: '-2*x*cos(x**2)' },
    ],
    expl: '链式法则：$u = x^{2}$，$u\' = 2x$，$(\\sin u)\' = \\cos u\\cdot u\' = 2x\\cos(x^{2})$。',
    domain: 'all',
  },
  {
    tex: '\\dfrac{d}{dx}\\left(\\cos 5x\\right)',
    f: 'cos(5*x)',
    correct: { t: '-5\\sin 5x', e: '-5*sin(5*x)' },
    wrongs: [
      { t: '5\\sin 5x', e: '5*sin(5*x)' },
      { t: '-\\sin 5x', e: '-sin(5*x)' },
      { t: '-5\\cos 5x', e: '-5*cos(5*x)' },
    ],
    expl: '$(\\cos u)\' = -\\sin u\\cdot u\'$，$u = 5x$，$u\' = 5$，得 $-5\\sin 5x$。',
    domain: 'all',
  },
];

trigCases.forEach((c, i) => {
  const opts = rotate([c.correct, ...c.wrongs], i % 4);
  add({
    prefix: 'T',
    topic: 'trig',
    difficulty: i < 2 ? 1 : i < 7 ? 2 : 3,
    prompt: DERIV_PROMPT,
    tex: `${c.tex} = ?`,
    options: opts,
    answer: opts.indexOf(c.correct),
    explanation: c.expl,
    verify: { kind: 'deriv', f: c.f, domain: c.domain },
  });
});

// ─────────────────────────── 基本积分 ───────────────────────────

const integralCases = [
  { n: 2, c: '\\dfrac{x^{3}}{3}', e: 'x**3/3' },
  { n: 3, c: '\\dfrac{x^{4}}{4}', e: 'x**4/4' },
  { n: 4, c: '\\dfrac{x^{5}}{5}', e: 'x**5/5' },
  { n: 5, c: '\\dfrac{x^{6}}{6}', e: 'x**6/6' },
];
integralCases.forEach(({ n, c, e }, i) => {
  const correct = { t: `${c} + C`, e };
  const wrongs = [
    { t: `x^{${n + 1}} + C`, e: `x**${n + 1}` },
    { t: `${n + 1}x^{${n + 1}} + C`, e: `${n + 1}*x**${n + 1}` },
    { t: `\\dfrac{x^{${n}}}{${n}} + C`, e: `x**${n}/${n}` },
  ];
  const opts = rotate([correct, ...wrongs], (i + 1) % 4);
  add({
    prefix: 'I',
    topic: 'integral',
    difficulty: n <= 3 ? 1 : 2,
    prompt: INT_PROMPT,
    tex: `\\int x^{${n}}\\,dx = ?`,
    options: opts,
    answer: opts.indexOf(correct),
    explanation: `幂函数积分：$\\int x^{n}\\,dx = \\dfrac{x^{n+1}}{n+1} + C$（$n \\ne -1$）。$n = ${n}$ 时指数升到 $${n + 1}$，再除以 $${n + 1}$，得 $\\dfrac{x^{${n + 1}}}{${n + 1}} + C$。不定积分必须写常数 $C$。`,
    verify: { kind: 'antideriv', f: `x**${n}`, domain: 'all' },
  });
});

const integralSpecial = [
  {
    tex: '\\int \\dfrac{1}{x}\\,dx',
    f: '1/x',
    correct: { t: '\\ln|x| + C', e: 'log(x)' },
    wrongs: [
      { t: '\\dfrac{1}{x^{2}} + C', e: '1/x**2' },
      { t: '-\\ln|x| + C', e: '-log(x)' },
      { t: 'x\\ln x + C', e: 'x*log(x)' },
    ],
    expl: '$x^{-1}$ 是幂函数积分 $n = -1$ 的特例，不能套 $\\dfrac{x^{n+1}}{n+1}$（分母会变成 $0$）。结果是 $\\ln|x| + C$，绝对值保证 $x < 0$ 时也成立。',
    domain: 'positive',
  },
  {
    tex: '\\int e^{x}\\,dx',
    f: 'exp(x)',
    correct: { t: 'e^{x} + C', e: 'exp(x)' },
    wrongs: [
      { t: 'xe^{x} + C', e: 'x*exp(x)' },
      { t: '\\dfrac{e^{x}}{x} + C', e: 'exp(x)/x' },
      { t: '\\ln x + C', e: 'log(x)' },
    ],
    expl: '$e^{x}$ 的积分还是 $e^{x}$。对 $e^{x} + C$ 求导得 $e^{x}$，正好回到被积函数。',
    domain: 'all',
  },
  {
    tex: '\\int \\sin x\\,dx',
    f: 'sin(x)',
    correct: { t: '-\\cos x + C', e: '-cos(x)' },
    wrongs: [
      { t: '\\cos x + C', e: 'cos(x)' },
      { t: '-\\sin x + C', e: '-sin(x)' },
      { t: '\\sin x + C', e: 'sin(x)' },
    ],
    expl: '因为 $(\\cos x)\' = -\\sin x$，反过来 $\\int \\sin x\\,dx = -\\cos x + C$。负号在 $\\cos$ 前面。',
    domain: 'all',
  },
  {
    tex: '\\int \\cos x\\,dx',
    f: 'cos(x)',
    correct: { t: '\\sin x + C', e: 'sin(x)' },
    wrongs: [
      { t: '-\\sin x + C', e: '-sin(x)' },
      { t: '\\cos x + C', e: 'cos(x)' },
      { t: '-\\cos x + C', e: '-cos(x)' },
    ],
    expl: '因为 $(\\sin x)\' = \\cos x$，所以 $\\int \\cos x\\,dx = \\sin x + C$。',
    domain: 'all',
  },
  {
    tex: '\\int \\dfrac{1}{\\cos^{2}x}\\,dx',
    f: '1/cos(x)**2',
    correct: { t: '\\tan x + C', e: 'tan(x)' },
    wrongs: [
      { t: '-\\tan x + C', e: '-tan(x)' },
      { t: '\\cot x + C', e: 'cot(x)' },
      { t: '\\cos x + C', e: 'cos(x)' },
    ],
    expl: '因为 $(\\tan x)\' = \\dfrac{1}{\\cos^{2}x}$，所以 $\\int \\sec^{2}x\\,dx = \\tan x + C$。',
    domain: 'tan',
  },
  {
    tex: '\\int 2^{x}\\,dx',
    f: '2**x',
    correct: { t: '\\dfrac{2^{x}}{\\ln 2} + C', e: '2**x/log(2)' },
    wrongs: [
      { t: '2^{x}\\ln 2 + C', e: '2**x*log(2)' },
      { t: '\\dfrac{2^{x+1}}{x+1} + C', e: '2**(x+1)/(x+1)' },
      { t: 'x\\cdot 2^{x} + C', e: 'x*2**x' },
    ],
    expl: '指数函数积分：$\\int a^{x}\\,dx = \\dfrac{a^{x}}{\\ln a} + C$。这里是**除以** $\\ln a$，和求导的乘法正好相反。',
    domain: 'all',
  },
  {
    tex: '\\int \\left(3x^{2} + 1\\right)dx',
    f: '3*x**2 + 1',
    correct: { t: 'x^{3} + x + C', e: 'x**3 + x' },
    wrongs: [
      { t: 'x^{3} + C', e: 'x**3' },
      { t: '6x + C', e: '6*x' },
      { t: '3x^{3} + x + C', e: '3*x**3 + x' },
    ],
    expl: '逐项积分：$\\int 3x^{2}\\,dx = x^{3}$，$\\int 1\\,dx = x$，所以是 $x^{3} + x + C$。',
    domain: 'all',
  },
  {
    tex: '\\int e^{2x}\\,dx',
    f: 'exp(2*x)',
    correct: { t: '\\dfrac{1}{2}e^{2x} + C', e: 'exp(2*x)/2' },
    wrongs: [
      { t: '2e^{2x} + C', e: '2*exp(2*x)' },
      { t: 'e^{2x} + C', e: 'exp(2*x)' },
      { t: '\\dfrac{e^{2x}}{2x} + C', e: 'exp(2*x)/(2*x)' },
    ],
    expl: '复合的反向操作：$\\int e^{kx}\\,dx = \\dfrac{1}{k}e^{kx} + C$。$k = 2$ 时是**除以** $2$，不是乘 $2$。',
    domain: 'all',
  },
  {
    tex: '\\int \\left(2x + 5\\right)dx',
    f: '2*x + 5',
    correct: { t: 'x^{2} + 5x + C', e: 'x**2 + 5*x' },
    wrongs: [
      { t: 'x^{2} + 5 + C', e: 'x**2 + 5' },
      { t: '2x^{2} + 5x + C', e: '2*x**2 + 5*x' },
      { t: '\\dfrac{x^{2}}{2} + 5x + C', e: 'x**2/2 + 5*x' },
    ],
    expl: '$\\int 2x\\,dx = x^{2}$，$\\int 5\\,dx = 5x$，得 $x^{2} + 5x + C$。漏写 $C$ 不算对。',
    domain: 'all',
  },
];

integralSpecial.forEach((c, i) => {
  const opts = rotate([c.correct, ...c.wrongs], (i + 2) % 4);
  add({
    prefix: 'I',
    topic: 'integral',
    difficulty: i < 3 ? 1 : i < 6 ? 2 : 3,
    prompt: INT_PROMPT,
    tex: `${c.tex} = ?`,
    options: opts,
    answer: opts.indexOf(c.correct),
    explanation: c.expl,
    verify: { kind: 'antideriv', f: c.f, domain: c.domain },
  });
});

// ─────────────────────────── 定积分 ───────────────────────────

const defCases = [
  {
    tex: '\\int_{0}^{1} x\\,dx',
    f: 'x', a: '0', b: '1',
    correct: { t: '\\dfrac{1}{2}', e: '1/2' },
    wrongs: [
      { t: '1', e: '1' },
      { t: '0', e: '0' },
      { t: '2', e: '2' },
    ],
    expl: '被积函数 $x$ 的原函数是 $\\dfrac{x^{2}}{2}$。代入上限 $1$ 得 $\\dfrac{1}{2}$，代入下限 $0$ 得 $0$，相减得 $\\dfrac{1}{2}$。',
  },
  {
    tex: '\\int_{0}^{2} x^{2}\\,dx',
    f: 'x**2', a: '0', b: '2',
    correct: { t: '\\dfrac{8}{3}', e: '8/3' },
    wrongs: [
      { t: '4', e: '4' },
      { t: '\\dfrac{2}{3}', e: '2/3' },
      { t: '8', e: '8' },
    ],
    expl: '原函数是 $\\dfrac{x^{3}}{3}$。代入 $2$ 得 $\\dfrac{8}{3}$，代入 $0$ 得 $0$，结果是 $\\dfrac{8}{3}$。',
  },
  {
    tex: '\\int_{0}^{1} x^{2}\\,dx',
    f: 'x**2', a: '0', b: '1',
    correct: { t: '\\dfrac{1}{3}', e: '1/3' },
    wrongs: [
      { t: '\\dfrac{1}{2}', e: '1/2' },
      { t: '1', e: '1' },
      { t: '\\dfrac{2}{3}', e: '2/3' },
    ],
    expl: '原函数 $\\dfrac{x^{3}}{3}$，代入上下限：$\\dfrac{1}{3} - 0 = \\dfrac{1}{3}$。',
  },
  {
    tex: '\\int_{0}^{\\pi} \\sin x\\,dx',
    f: 'sin(x)', a: '0', b: 'pi',
    correct: { t: '2', e: '2' },
    wrongs: [
      { t: '0', e: '0' },
      { t: '1', e: '1' },
      { t: '-2', e: '-2' },
    ],
    expl: '原函数 $-\\cos x$。代入 $\\pi$ 得 $-\\cos\\pi = 1$，代入 $0$ 得 $-\\cos 0 = -1$，相减 $1 - (-1) = 2$。',
  },
  {
    tex: '\\int_{0}^{\\frac{\pi}{2}} \\cos x\\,dx',
    f: 'cos(x)', a: '0', b: 'pi/2',
    correct: { t: '1', e: '1' },
    wrongs: [
      { t: '0', e: '0' },
      { t: '2', e: '2' },
      { t: '-1', e: '-1' },
    ],
    expl: '原函数 $\\sin x$。$\\sin\\dfrac{\\pi}{2} - \\sin 0 = 1 - 0 = 1$。',
  },
  {
    tex: '\\int_{1}^{e} \\dfrac{1}{x}\\,dx',
    f: '1/x', a: '1', b: 'E',
    correct: { t: '1', e: '1' },
    wrongs: [
      { t: 'e', e: 'E' },
      { t: 'e - 1', e: 'E - 1' },
      { t: '\\ln 2', e: 'log(2)' },
    ],
    expl: '原函数 $\\ln|x|$。$\\ln e - \\ln 1 = 1 - 0 = 1$。这里的 $e$ 是自然常数，$\\ln e = 1$。',
  },
  {
    tex: '\\int_{0}^{1} e^{x}\\,dx',
    f: 'exp(x)', a: '0', b: '1',
    correct: { t: 'e - 1', e: 'E - 1' },
    wrongs: [
      { t: 'e', e: 'E' },
      { t: '1', e: '1' },
      { t: 'e + 1', e: 'E + 1' },
    ],
    expl: '原函数 $e^{x}$。$e^{1} - e^{0} = e - 1$，注意 $e^{0} = 1$ 而不是 $0$。',
  },
  {
    tex: '\\int_{-1}^{1} x^{3}\\,dx',
    f: 'x**3', a: '-1', b: '1',
    correct: { t: '0', e: '0' },
    wrongs: [
      { t: '\\dfrac{1}{2}', e: '1/2' },
      { t: '2', e: '2' },
      { t: '\\dfrac{1}{4}', e: '1/4' },
    ],
    expl: '$x^{3}$ 是奇函数，积分区间 $[-1, 1]$ 关于原点对称，正负部分恰好抵消，结果为 $0$。直接算也一样：$\\dfrac{x^{4}}{4}$ 代入得 $\\dfrac{1}{4} - \\dfrac{1}{4} = 0$。',
  },
  {
    tex: '\\int_{0}^{1} \\left(2x + 1\\right)dx',
    f: '2*x + 1', a: '0', b: '1',
    correct: { t: '2', e: '2' },
    wrongs: [
      { t: '1', e: '1' },
      { t: '3', e: '3' },
      { t: '\\dfrac{3}{2}', e: '3/2' },
    ],
    expl: '原函数 $x^{2} + x$。代入 $1$ 得 $2$，代入 $0$ 得 $0$，结果是 $2$。',
  },
  {
    tex: '\\int_{0}^{2} \\left(x + 1\\right)dx',
    f: 'x + 1', a: '0', b: '2',
    correct: { t: '4', e: '4' },
    wrongs: [
      { t: '3', e: '3' },
      { t: '2', e: '2' },
      { t: '\\dfrac{9}{2}', e: '9/2' },
    ],
    expl: '原函数 $\\dfrac{x^{2}}{2} + x$。代入 $2$ 得 $2 + 2 = 4$，代入 $0$ 得 $0$，结果为 $4$。',
  },
  {
    tex: '\\int_{0}^{1} \\left(3x^{2} + 2x\\right)dx',
    f: '3*x**2 + 2*x', a: '0', b: '1',
    correct: { t: '2', e: '2' },
    wrongs: [
      { t: '1', e: '1' },
      { t: '5', e: '5' },
      { t: '\\dfrac{3}{2}', e: '3/2' },
    ],
    expl: '原函数 $x^{3} + x^{2}$。代入 $1$ 得 $1 + 1 = 2$，代入 $0$ 得 $0$，结果是 $2$。',
  },
  {
    tex: '\\int_{-1}^{1} x^{2}\\,dx',
    f: 'x**2', a: '-1', b: '1',
    correct: { t: '\\dfrac{2}{3}', e: '2/3' },
    wrongs: [
      { t: '0', e: '0' },
      { t: '\\dfrac{1}{3}', e: '1/3' },
      { t: '1', e: '1' },
    ],
    expl: '$x^{2}$ 是偶函数，区间对称，结果等于 $2\\int_{0}^{1}x^{2}dx = \\dfrac{2}{3}$。直接算：$\\dfrac{x^{3}}{3}$ 代入得 $\\dfrac{1}{3} - \\left(-\\dfrac{1}{3}\\right) = \\dfrac{2}{3}$。',
  },
];

defCases.forEach((c, i) => {
  const opts = rotate([c.correct, ...c.wrongs], i % 4);
  add({
    prefix: 'D',
    topic: 'defint',
    difficulty: i < 2 ? 1 : i < 9 ? 2 : 3,
    prompt: DEF_PROMPT,
    tex: `${c.tex} = ?`,
    options: opts,
    answer: opts.indexOf(c.correct),
    explanation: c.expl,
    verify: { kind: 'defint', f: c.f, a: c.a, b: c.b },
  });
});

// ─────────────────────────── 附加：概念题（人工推导） ───────────────────────────

add({
  prefix: 'M',
  topic: 'integral',
  difficulty: 3,
  prompt: '公式 $\\int x^{n}\\,dx = \\dfrac{x^{n+1}}{n+1} + C$ 成立的条件是？',
  tex: '\\int x^{n}\\,dx = \\dfrac{x^{n+1}}{n+1} + C\\ \\text{成立的条件是？}',
  options: [
    { t: 'n \\ne -1', e: 'n != -1' },
    { t: 'n \\ne 0', e: 'n != 0' },
    { t: 'n > 0', e: 'n > 0' },
    { t: 'n \\text{ 为任意实数}', e: 'all real' },
  ],
  answer: 0,
  explanation:
    '当 $n = -1$ 时分母 $n + 1 = 0$，公式失效，此时要用 $\\int x^{-1}\\,dx = \\ln|x| + C$。$n$ 取其它实数值（包括负数和分数）都成立，所以「$n > 0$」限制过强。',
  verify: {
    kind: 'manual',
    note: '由分母 n+1 ≠ 0 直接得出 n ≠ -1；反例 x⁻¹ 验证 n = -1 时公式失效（其结果应为 ln|x|）',
  },
});

// ─────────────────────────── 扩充题（v1.0 加量） ───────────────────────────

/** 求导题简写 */
function addDeriv({ prefix, topic, difficulty, tex, f, correct, wrongs, expl, domain }) {
  const opts = rotate([correct, ...wrongs], questions.length % 4);
  add({
    prefix,
    topic,
    difficulty,
    prompt: DERIV_PROMPT,
    tex: `${tex} = ?`,
    options: opts,
    answer: opts.indexOf(correct),
    explanation: expl,
    verify: { kind: 'deriv', f, domain: domain || 'all' },
  });
}

/** 积分题简写 */
function addIntegral({ difficulty, tex, f, correct, wrongs, expl, domain }) {
  const opts = rotate([correct, ...wrongs], questions.length % 4);
  add({
    prefix: 'I',
    topic: 'integral',
    difficulty,
    prompt: INT_PROMPT,
    tex: `${tex} = ?`,
    options: opts,
    answer: opts.indexOf(correct),
    explanation: expl,
    verify: { kind: 'antideriv', f, domain: domain || 'all' },
  });
}

/** 定积分题简写 */
function addDefint({ difficulty, tex, f, a, b, correct, wrongs, expl }) {
  const opts = rotate([correct, ...wrongs], questions.length % 4);
  add({
    prefix: 'D',
    topic: 'defint',
    difficulty,
    prompt: DEF_PROMPT,
    tex: `${tex} = ?`,
    options: opts,
    answer: opts.indexOf(correct),
    explanation: expl,
    verify: { kind: 'defint', f, a, b },
  });
}

// 幂函数续
addDeriv({
  prefix: 'P', topic: 'power', difficulty: 2,
  tex: '\\dfrac{d}{dx}\\left(5x^{4}\\right)', f: '5*x**4',
  correct: { t: '20x^{3}', e: '20*x**3' },
  wrongs: [
    { t: '5x^{3}', e: '5*x**3' },
    { t: '20x^{4}', e: '20*x**4' },
    { t: '4x^{3}', e: '4*x**3' },
  ],
  expl: '常数倍法则：$(5x^{4})\' = 5\\cdot 4x^{3} = 20x^{3}$。',
});
addDeriv({
  prefix: 'P', topic: 'power', difficulty: 2,
  tex: '\\dfrac{d}{dx}\\left(-3x^{2}\\right)', f: '-3*x**2',
  correct: { t: '-6x', e: '-6*x' },
  wrongs: [
    { t: '6x', e: '6*x' },
    { t: '-3x', e: '-3*x' },
    { t: '-6x^{2}', e: '-6*x**2' },
  ],
  expl: '$(-3x^{2})\' = -3\\cdot 2x = -6x$。负号跟着系数一起走。',
});
addDeriv({
  prefix: 'P', topic: 'power', difficulty: 2,
  tex: '\\dfrac{d}{dx}\\left(x^{3} - x\\right)', f: 'x**3 - x',
  correct: { t: '3x^{2} - 1', e: '3*x**2 - 1' },
  wrongs: [
    { t: '3x^{2} - x', e: '3*x**2 - x' },
    { t: '3x^{2}', e: '3*x**2' },
    { t: 'x^{2} - 1', e: 'x**2 - 1' },
  ],
  expl: '逐项求导：$(x^{3})\' = 3x^{2}$，$(-x)\' = -1$，所以是 $3x^{2} - 1$。',
});
addDeriv({
  prefix: 'P', topic: 'power', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(\\dfrac{1}{x^{2}}\\right)', f: '1/x**2',
  correct: { t: '-\\dfrac{2}{x^{3}}', e: '-2/x**3' },
  wrongs: [
    { t: '\\dfrac{2}{x^{3}}', e: '2/x**3' },
    { t: '-\\dfrac{2}{x}', e: '-2/x' },
    { t: '-\\dfrac{1}{2x}', e: '-1/(2*x)' },
  ],
  expl: '$\\dfrac{1}{x^{2}} = x^{-2}$，所以 $(x^{-2})\' = -2x^{-3} = -\\dfrac{2}{x^{3}}$。',
  domain: 'nonzero',
});
addDeriv({
  prefix: 'P', topic: 'power', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(\\dfrac{3}{x}\\right)', f: '3/x',
  correct: { t: '-\\dfrac{3}{x^{2}}', e: '-3/x**2' },
  wrongs: [
    { t: '\\dfrac{3}{x^{2}}', e: '3/x**2' },
    { t: '-\\dfrac{3}{x}', e: '-3/x' },
    { t: '\\dfrac{1}{x^{2}}', e: '1/x**2' },
  ],
  expl: '$\\dfrac{3}{x} = 3x^{-1}$，所以 $(3x^{-1})\' = -3x^{-2} = -\\dfrac{3}{x^{2}}$。',
  domain: 'nonzero',
});
addDeriv({
  prefix: 'P', topic: 'power', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(x^{\\frac{3}{2}}\\right)', f: 'x**(3/2)',
  correct: { t: '\\dfrac{3}{2}x^{\\frac{1}{2}}', e: '3*x**(1/2)/2' },
  wrongs: [
    { t: '\\dfrac{3}{2}x^{\\frac{3}{2}}', e: '3*x**(3/2)/2' },
    { t: '\\dfrac{2}{3}x^{\\frac{1}{2}}', e: '2*x**(1/2)/3' },
    { t: '\\dfrac{1}{2}x^{\\frac{1}{2}}', e: 'x**(1/2)/2' },
  ],
  expl: '指数 $\\dfrac{3}{2}$ 减一得 $\\dfrac{1}{2}$，系数仍是 $\\dfrac{3}{2}$，所以是 $\\dfrac{3}{2}x^{\\frac{1}{2}}$。',
  domain: 'positive',
});
addDeriv({
  prefix: 'P', topic: 'power', difficulty: 2,
  tex: '\\dfrac{d}{dx}\\left(7x^{2} + 2x - 1\\right)', f: '7*x**2 + 2*x - 1',
  correct: { t: '14x + 2', e: '14*x + 2' },
  wrongs: [
    { t: '14x + 2 - 1', e: '14*x + 2 - 1' },
    { t: '7x + 2', e: '7*x + 2' },
    { t: '14x^{2} + 2', e: '14*x**2 + 2' },
  ],
  expl: '逐项求导：$(7x^{2})\' = 14x$，$(2x)\' = 2$，常数 $-1$ 的导数为 $0$，结果是 $14x + 2$。',
});

// 指数续
addDeriv({
  prefix: 'E', topic: 'exp', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(e^{-2x}\\right)', f: 'exp(-2*x)',
  correct: { t: '-2e^{-2x}', e: '-2*exp(-2*x)' },
  wrongs: [
    { t: '2e^{-2x}', e: '2*exp(-2*x)' },
    { t: '-e^{-2x}', e: '-exp(-2*x)' },
    { t: 'e^{-2x}', e: 'exp(-2*x)' },
  ],
  expl: '链式法则：$u = -2x$，$u\' = -2$，得 $(e^{-2x})\' = -2e^{-2x}$。',
});
addDeriv({
  prefix: 'E', topic: 'exp', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(e^{\\frac{x}{2}}\\right)', f: 'exp(x/2)',
  correct: { t: '\\dfrac{1}{2}e^{\\frac{x}{2}}', e: 'exp(x/2)/2' },
  wrongs: [
    { t: '2e^{\\frac{x}{2}}', e: '2*exp(x/2)' },
    { t: 'e^{\\frac{x}{2}}', e: 'exp(x/2)' },
    { t: '\\dfrac{1}{2}e^{2x}', e: 'exp(2*x)/2' },
  ],
  expl: '链式法则：$u = \\dfrac{x}{2}$，$u\' = \\dfrac{1}{2}$，所以结果是 $\\dfrac{1}{2}e^{\\frac{x}{2}}$。',
});
addDeriv({
  prefix: 'E', topic: 'exp', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(5^{x}\\right)', f: '5**x',
  correct: { t: '5^{x}\\ln 5', e: '5**x*log(5)' },
  wrongs: [
    { t: '5^{x}', e: '5**x' },
    { t: '5\\cdot 5^{x}', e: '5*5**x' },
    { t: '\\dfrac{5^{x}}{\\ln 5}', e: '5**x/log(5)' },
  ],
  expl: '$(a^{x})\' = a^{x}\\ln a$，取 $a = 5$ 就是 $5^{x}\\ln 5$。',
});
addDeriv({
  prefix: 'E', topic: 'exp', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(x^{2}e^{x}\\right)', f: 'x**2*exp(x)',
  correct: { t: '\\left(x^{2} + 2x\\right)e^{x}', e: '(x**2 + 2*x)*exp(x)' },
  wrongs: [
    { t: 'x^{2}e^{x}', e: 'x**2*exp(x)' },
    { t: '2xe^{x}', e: '2*x*exp(x)' },
    { t: '\\left(x^{2} - 2x\\right)e^{x}', e: '(x**2 - 2*x)*exp(x)' },
  ],
  expl: '乘积法则：$u = x^{2}$，$v = e^{x}$，得 $2x\\,e^{x} + x^{2}e^{x} = (x^{2} + 2x)e^{x}$。',
});

// 对数续
addDeriv({
  prefix: 'L', topic: 'log', difficulty: 2,
  tex: '\\dfrac{d}{dx}\\left(\\ln x^{3}\\right)', f: 'log(x**3)',
  correct: { t: '\\dfrac{3}{x}', e: '3/x' },
  wrongs: [
    { t: '\\dfrac{1}{3x}', e: '1/(3*x)' },
    { t: '\\dfrac{1}{x^{3}}', e: '1/x**3' },
    { t: '3x^{2}', e: '3*x**2' },
  ],
  expl: '$(\\ln x^{3})\' = \\dfrac{1}{x^{3}}\\cdot 3x^{2} = \\dfrac{3}{x}$。也可以先化简成 $3\\ln x$ 再求导。',
  domain: 'positive',
});
addDeriv({
  prefix: 'L', topic: 'log', difficulty: 2,
  tex: '\\dfrac{d}{dx}\\left(\\log_3 x\\right)', f: 'log(x, 3)',
  correct: { t: '\\dfrac{1}{x\\ln 3}', e: '1/(x*log(3))' },
  wrongs: [
    { t: '\\dfrac{1}{x}', e: '1/x' },
    { t: '\\dfrac{\\ln 3}{x}', e: 'log(3)/x' },
    { t: '\\dfrac{3}{x}', e: '3/x' },
  ],
  expl: '$(\\log_a x)\' = \\dfrac{1}{x\\ln a}$，取 $a = 3$。',
  domain: 'positive',
});
addDeriv({
  prefix: 'L', topic: 'log', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(\\ln\\dfrac{1}{x}\\right)', f: 'log(1/x)',
  correct: { t: '-\\dfrac{1}{x}', e: '-1/x' },
  wrongs: [
    { t: '\\dfrac{1}{x}', e: '1/x' },
    { t: '-\\dfrac{1}{x^{2}}', e: '-1/x**2' },
    { t: '-\\ln x', e: '-log(x)' },
  ],
  expl: '$\\ln\\dfrac{1}{x} = -\\ln x$，所以导数是 $-\\dfrac{1}{x}$。也可以用链式法则直接算。',
  domain: 'positive',
});
addDeriv({
  prefix: 'L', topic: 'log', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(x^{2}\\ln x\\right)', f: 'x**2*log(x)',
  correct: { t: '2x\\ln x + x', e: '2*x*log(x) + x' },
  wrongs: [
    { t: '2x\\ln x', e: '2*x*log(x)' },
    { t: 'x^{2}\\cdot\\dfrac{1}{x}', e: 'x**2*(1/x)' },
    { t: '2x + \\ln x', e: '2*x + log(x)' },
  ],
  expl: '乘积法则：$u = x^{2}$，$v = \\ln x$，得 $2x\\ln x + x^{2}\\cdot\\dfrac{1}{x} = 2x\\ln x + x$。',
  domain: 'positive',
});
addDeriv({
  prefix: 'L', topic: 'log', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(\\ln\\left(x + 1\\right)\\right)', f: 'log(x+1)',
  correct: { t: '\\dfrac{1}{x + 1}', e: '1/(x+1)' },
  wrongs: [
    { t: '\\dfrac{1}{x}', e: '1/x' },
    { t: '\\dfrac{1}{x + 1} + 1', e: '1/(x+1) + 1' },
    { t: '\\ln\\left(x + 1\\right)', e: 'log(x+1)' },
  ],
  expl: '链式法则：$u = x + 1$，$u\' = 1$，所以 $(\\ln(x+1))\' = \\dfrac{1}{x+1}$。定义域 $x > -1$。',
  domain: 'all',
});

// 三角续
addDeriv({
  prefix: 'T', topic: 'trig', difficulty: 2,
  tex: '\\dfrac{d}{dx}\\left(\\sin 4x\\right)', f: 'sin(4*x)',
  correct: { t: '4\\cos 4x', e: '4*cos(4*x)' },
  wrongs: [
    { t: '\\cos 4x', e: 'cos(4*x)' },
    { t: '4\\sin 4x', e: '4*sin(4*x)' },
    { t: '-4\\cos 4x', e: '-4*cos(4*x)' },
  ],
  expl: '$(\\sin u)\' = \\cos u\\cdot u\'$，$u = 4x$，$u\' = 4$，得 $4\\cos 4x$。',
});
addDeriv({
  prefix: 'T', topic: 'trig', difficulty: 2,
  tex: '\\dfrac{d}{dx}\\left(\\cos\\dfrac{x}{2}\\right)', f: 'cos(x/2)',
  correct: { t: '-\\dfrac{1}{2}\\sin\\dfrac{x}{2}', e: '-sin(x/2)/2' },
  wrongs: [
    { t: '\\dfrac{1}{2}\\sin\\dfrac{x}{2}', e: 'sin(x/2)/2' },
    { t: '-2\\sin\\dfrac{x}{2}', e: '-2*sin(x/2)' },
    { t: '-\\sin\\dfrac{x}{2}', e: '-sin(x/2)' },
  ],
  expl: '$(\\cos u)\' = -\\sin u\\cdot u\'$，$u = \\dfrac{x}{2}$，$u\' = \\dfrac{1}{2}$，得 $-\\dfrac{1}{2}\\sin\\dfrac{x}{2}$。',
});
addDeriv({
  prefix: 'T', topic: 'trig', difficulty: 2,
  tex: '\\dfrac{d}{dx}\\left(\\sin x + \\cos x\\right)', f: 'sin(x) + cos(x)',
  correct: { t: '\\cos x - \\sin x', e: 'cos(x) - sin(x)' },
  wrongs: [
    { t: '\\cos x + \\sin x', e: 'cos(x) + sin(x)' },
    { t: '-\\cos x + \\sin x', e: '-cos(x) + sin(x)' },
    { t: '\\cos x - 1', e: 'cos(x) - 1' },
  ],
  expl: '逐项求导：$(\\sin x)\' = \\cos x$，$(\\cos x)\' = -\\sin x$，所以是 $\\cos x - \\sin x$。',
});
addDeriv({
  prefix: 'T', topic: 'trig', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(\\tan\\dfrac{x}{2}\\right)', f: 'tan(x/2)',
  correct: { t: '\\dfrac{1}{2\\cos^{2}\\dfrac{x}{2}}', e: '1/(2*cos(x/2)**2)' },
  wrongs: [
    { t: '\\dfrac{1}{\\cos^{2}\\dfrac{x}{2}}', e: '1/cos(x/2)**2' },
    { t: '\\dfrac{2}{\\cos^{2}\\dfrac{x}{2}}', e: '2/cos(x/2)**2' },
    { t: '-\\dfrac{1}{2\\cos^{2}\\dfrac{x}{2}}', e: '-1/(2*cos(x/2)**2)' },
  ],
  expl: '$(\\tan u)\' = \\dfrac{u\'}{\\cos^{2}u}$，$u = \\dfrac{x}{2}$，$u\' = \\dfrac{1}{2}$，得 $\\dfrac{1}{2\\cos^{2}\\frac{x}{2}}$。',
});
addDeriv({
  prefix: 'T', topic: 'trig', difficulty: 2,
  tex: '\\dfrac{d}{dx}\\left(2\\sin x\\right)', f: '2*sin(x)',
  correct: { t: '2\\cos x', e: '2*cos(x)' },
  wrongs: [
    { t: '\\cos x', e: 'cos(x)' },
    { t: '-2\\cos x', e: '-2*cos(x)' },
    { t: '2\\sin x', e: '2*sin(x)' },
  ],
  expl: '常数倍法则：$(2\\sin x)\' = 2\\cos x$。',
});
addDeriv({
  prefix: 'T', topic: 'trig', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(x\\cos x\\right)', f: 'x*cos(x)',
  correct: { t: '\\cos x - x\\sin x', e: 'cos(x) - x*sin(x)' },
  wrongs: [
    { t: '\\cos x + x\\sin x', e: 'cos(x) + x*sin(x)' },
    { t: '-x\\sin x', e: '-x*sin(x)' },
    { t: '\\cos x + \\sin x', e: 'cos(x) + sin(x)' },
  ],
  expl: '乘积法则：$u = x$，$v = \\cos x$，得 $1\\cdot\\cos x + x\\cdot(-\\sin x) = \\cos x - x\\sin x$。',
});
addDeriv({
  prefix: 'T', topic: 'trig', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(\\tan 2x\\right)', f: 'tan(2*x)',
  correct: { t: '\\dfrac{2}{\\cos^{2}2x}', e: '2/cos(2*x)**2' },
  wrongs: [
    { t: '\\dfrac{1}{\\cos^{2}2x}', e: '1/cos(2*x)**2' },
    { t: '\\dfrac{2}{\\cos^{2}x}', e: '2/cos(x)**2' },
    { t: '-\\dfrac{2}{\\cos^{2}2x}', e: '-2/cos(2*x)**2' },
  ],
  expl: '链式法则：$u = 2x$，$u\' = 2$，$(\\tan u)\' = \\dfrac{u\'}{\\cos^{2}u} = \\dfrac{2}{\\cos^{2}2x}$。',
});

// 积分续
addIntegral({
  difficulty: 2,
  tex: '\\int x^{6}\\,dx', f: 'x**6',
  correct: { t: '\\dfrac{x^{7}}{7} + C', e: 'x**7/7' },
  wrongs: [
    { t: 'x^{7} + C', e: 'x**7' },
    { t: '6x^{5} + C', e: '6*x**5' },
    { t: '\\dfrac{x^{6}}{6} + C', e: 'x**6/6' },
  ],
  expl: '指数从 $6$ 升到 $7$，再除以 $7$：$\\dfrac{x^{7}}{7} + C$。',
});
addIntegral({
  difficulty: 2,
  tex: '\\int \\sqrt{x}\\,dx', f: 'sqrt(x)',
  correct: { t: '\\dfrac{2}{3}x^{\\frac{3}{2}} + C', e: '2*x**(3/2)/3' },
  wrongs: [
    { t: '\\dfrac{1}{2\\sqrt{x}} + C', e: '1/(2*sqrt(x))' },
    { t: '\\dfrac{3}{2}x^{\\frac{3}{2}} + C', e: '3*x**(3/2)/2' },
    { t: '\\dfrac{2}{3}x^{\\frac{2}{3}} + C', e: '2*x**(2/3)/3' },
  ],
  expl: '$\\sqrt{x} = x^{\\frac{1}{2}}$，积分后指数变 $\\dfrac{3}{2}$，再除以 $\\dfrac{3}{2}$（等于乘 $\\dfrac{2}{3}$），得 $\\dfrac{2}{3}x^{\\frac{3}{2}} + C$。',
  domain: 'positive',
});
addIntegral({
  difficulty: 3,
  tex: '\\int \\dfrac{1}{x^{2}}\\,dx', f: '1/x**2',
  correct: { t: '-\\dfrac{1}{x} + C', e: '-1/x' },
  wrongs: [
    { t: '\\dfrac{1}{x} + C', e: '1/x' },
    { t: '-\\dfrac{1}{2x^{3}} + C', e: '-1/(2*x**3)' },
    { t: '\\dfrac{2}{x^{3}} + C', e: '2/x**3' },
  ],
  expl: '$\\dfrac{1}{x^{2}} = x^{-2}$，积分得 $\\dfrac{x^{-1}}{-1} = -\\dfrac{1}{x}$，加 $C$。',
  domain: 'nonzero',
});
addIntegral({
  difficulty: 2,
  tex: '\\int 3e^{x}\\,dx', f: '3*exp(x)',
  correct: { t: '3e^{x} + C', e: '3*exp(x)' },
  wrongs: [
    { t: 'e^{x} + C', e: 'exp(x)' },
    { t: '3xe^{x} + C', e: '3*x*exp(x)' },
    { t: '\\dfrac{3e^{x}}{x} + C', e: '3*exp(x)/x' },
  ],
  expl: '常数可以直接提到积分号外：$\\int 3e^{x}dx = 3\\int e^{x}dx = 3e^{x} + C$。',
});
addIntegral({
  difficulty: 3,
  tex: '\\int \\left(x + \\dfrac{1}{x}\\right)dx', f: 'x + 1/x',
  correct: { t: '\\dfrac{x^{2}}{2} + \\ln|x| + C', e: 'x**2/2 + log(x)' },
  wrongs: [
    { t: '\\dfrac{x^{2}}{2} + \\dfrac{1}{x^{2}} + C', e: 'x**2/2 + 1/x**2' },
    { t: 'x^{2} + \\ln|x| + C', e: 'x**2 + log(x)' },
    { t: '\\dfrac{x^{2}}{2} - \\ln|x| + C', e: 'x**2/2 - log(x)' },
  ],
  expl: '逐项积分：$\\int x\\,dx = \\dfrac{x^{2}}{2}$，$\\int \\dfrac{1}{x}dx = \\ln|x|$，合计 $\\dfrac{x^{2}}{2} + \\ln|x| + C$。',
  domain: 'positive',
});
addIntegral({
  difficulty: 1,
  tex: '\\int 5\\,dx', f: '5',
  correct: { t: '5x + C', e: '5*x' },
  wrongs: [
    { t: '5 + C', e: '5' },
    { t: '\\dfrac{5x^{2}}{2} + C', e: '5*x**2/2' },
    { t: '0 + C', e: '0' },
  ],
  expl: '常数的积分是「常数 × 变量」：$\\int 5\\,dx = 5x + C$。',
});
addIntegral({
  difficulty: 2,
  tex: '\\int \\sin 5x\\,dx', f: 'sin(5*x)',
  correct: { t: '-\\dfrac{1}{5}\\cos 5x + C', e: '-cos(5*x)/5' },
  wrongs: [
    { t: '\\dfrac{1}{5}\\cos 5x + C', e: 'cos(5*x)/5' },
    { t: '-5\\cos 5x + C', e: '-5*cos(5*x)' },
    { t: '-\\cos 5x + C', e: '-cos(5*x)' },
  ],
  expl: '复合的反向操作：$\\int \\sin kx\\,dx = -\\dfrac{1}{k}\\cos kx + C$。$k = 5$ 时是**除以** $5$。',
});
addIntegral({
  difficulty: 3,
  tex: '\\int e^{-x}\\,dx', f: 'exp(-x)',
  correct: { t: '-e^{-x} + C', e: '-exp(-x)' },
  wrongs: [
    { t: 'e^{-x} + C', e: 'exp(-x)' },
    { t: '-\\dfrac{e^{-x}}{x} + C', e: '-exp(-x)/x' },
    { t: 'xe^{-x} + C', e: 'x*exp(-x)' },
  ],
  expl: '$\\int e^{kx}dx = \\dfrac{1}{k}e^{kx} + C$，$k = -1$ 时得 $-e^{-x} + C$。',
});

// 定积分续
addDefint({
  difficulty: 1,
  tex: '\\int_{1}^{2} x\\,dx', f: 'x', a: '1', b: '2',
  correct: { t: '\\dfrac{3}{2}', e: '3/2' },
  wrongs: [
    { t: '\\dfrac{1}{2}', e: '1/2' },
    { t: '1', e: '1' },
    { t: '2', e: '2' },
  ],
  expl: '原函数 $\\dfrac{x^{2}}{2}$。代入 $2$ 得 $2$，代入 $1$ 得 $\\dfrac{1}{2}$，相减 $2 - \\dfrac{1}{2} = \\dfrac{3}{2}$。',
});
addDefint({
  difficulty: 2,
  tex: '\\int_{0}^{4} \\sqrt{x}\\,dx', f: 'sqrt(x)', a: '0', b: '4',
  correct: { t: '\\dfrac{16}{3}', e: '16/3' },
  wrongs: [
    { t: '8', e: '8' },
    { t: '\\dfrac{8}{3}', e: '8/3' },
    { t: '4', e: '4' },
  ],
  expl: '原函数 $\\dfrac{2}{3}x^{\\frac{3}{2}}$。代入 $4$ 得 $\\dfrac{2}{3}\\cdot 8 = \\dfrac{16}{3}$，代入 $0$ 得 $0$。',
});
addDefint({
  difficulty: 2,
  tex: '\\int_{0}^{\\frac{\pi}{2}} \\sin x\\,dx', f: 'sin(x)', a: '0', b: 'pi/2',
  correct: { t: '1', e: '1' },
  wrongs: [
    { t: '2', e: '2' },
    { t: '0', e: '0' },
    { t: '\\dfrac{1}{2}', e: '1/2' },
  ],
  expl: '原函数 $-\\cos x$。代入 $\\dfrac{\\pi}{2}$ 得 $-\\cos\\dfrac{\\pi}{2} = 0$，代入 $0$ 得 $-1$，相减 $0 - (-1) = 1$。',
});
addDefint({
  difficulty: 2,
  tex: '\\int_{0}^{1} \\left(x^{2} + 1\\right)dx', f: 'x**2 + 1', a: '0', b: '1',
  correct: { t: '\\dfrac{4}{3}', e: '4/3' },
  wrongs: [
    { t: '\\dfrac{1}{3}', e: '1/3' },
    { t: '1', e: '1' },
    { t: '2', e: '2' },
  ],
  expl: '原函数 $\\dfrac{x^{3}}{3} + x$。代入 $1$ 得 $\\dfrac{1}{3} + 1 = \\dfrac{4}{3}$，代入 $0$ 得 $0$。',
});
addDefint({
  difficulty: 3,
  tex: '\\int_{1}^{2} \\dfrac{1}{x}\\,dx', f: '1/x', a: '1', b: '2',
  correct: { t: '\\ln 2', e: 'log(2)' },
  wrongs: [
    { t: '\\dfrac{1}{2}', e: '1/2' },
    { t: '1', e: '1' },
    { t: '2', e: '2' },
  ],
  expl: '原函数 $\\ln|x|$。$\\ln 2 - \\ln 1 = \\ln 2$。',
});
addDefint({
  difficulty: 3,
  tex: '\\int_{-2}^{2} x^{3}\\,dx', f: 'x**3', a: '-2', b: '2',
  correct: { t: '0', e: '0' },
  wrongs: [
    { t: '8', e: '8' },
    { t: '4', e: '4' },
    { t: '\\dfrac{32}{4}', e: '8' },
  ],
  expl: '$x^{3}$ 是奇函数，区间 $[-2, 2]$ 关于原点对称，积分结果为 $0$。',
});
addDefint({
  difficulty: 2,
  tex: '\\int_{0}^{1} 3x^{2}\\,dx', f: '3*x**2', a: '0', b: '1',
  correct: { t: '1', e: '1' },
  wrongs: [
    { t: '3', e: '3' },
    { t: '\\dfrac{1}{3}', e: '1/3' },
    { t: '2', e: '2' },
  ],
  expl: '原函数 $x^{3}$。代入 $1$ 得 $1$，代入 $0$ 得 $0$，结果是 $1$。',
});
addDefint({
  difficulty: 3,
  tex: '\\int_{0}^{1} e^{2x}\\,dx', f: 'exp(2*x)', a: '0', b: '1',
  correct: { t: '\\dfrac{e^{2} - 1}{2}', e: '(E**2 - 1)/2' },
  wrongs: [
    { t: 'e^{2} - 1', e: 'E**2 - 1' },
    { t: '\\dfrac{e^{2}}{2}', e: 'E**2/2' },
    { t: '2e^{2} - 2', e: '2*E**2 - 2' },
  ],
  expl: '原函数 $\\dfrac{1}{2}e^{2x}$。代入 $1$ 得 $\\dfrac{e^{2}}{2}$，代入 $0$ 得 $\\dfrac{1}{2}$，相减得 $\\dfrac{e^{2} - 1}{2}$。',
});

// ─────────────────────────── 反三角与复合函数（v3.0 加难） ───────────────────────────

// 反三角函数求导
addDeriv({
  prefix: 'T', topic: 'trig', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(\\arcsin x\\right)', f: 'asin(x)',
  correct: { t: '\\dfrac{1}{\\sqrt{1 - x^{2}}}', e: '1/sqrt(1 - x**2)' },
  wrongs: [
    { t: '\\dfrac{1}{\\sqrt{x^{2} - 1}}', e: '1/sqrt(x**2 - 1)' },
    { t: '-\\dfrac{1}{\\sqrt{1 - x^{2}}}', e: '-1/sqrt(1 - x**2)' },
    { t: '\\dfrac{1}{1 + x^{2}}', e: '1/(1 + x**2)' },
  ],
  expl: '$(\\arcsin x)\' = \\dfrac{1}{\\sqrt{1 - x^{2}}}$，定义域 $-1 < x < 1$。分母是 $\\sqrt{1-x^{2}}$，别和 $\\arctan$ 的 $1+x^{2}$ 搞混。',
  domain: 'unit',
});
addDeriv({
  prefix: 'T', topic: 'trig', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(\\arccos x\\right)', f: 'acos(x)',
  correct: { t: '-\\dfrac{1}{\\sqrt{1 - x^{2}}}', e: '-1/sqrt(1 - x**2)' },
  wrongs: [
    { t: '\\dfrac{1}{\\sqrt{1 - x^{2}}}', e: '1/sqrt(1 - x**2)' },
    { t: '-\\dfrac{1}{1 + x^{2}}', e: '-1/(1 + x**2)' },
    { t: '\\dfrac{1}{1 + x^{2}}', e: '1/(1 + x**2)' },
  ],
  expl: '$(\\arccos x)\' = -\\dfrac{1}{\\sqrt{1 - x^{2}}}$。和 $\\arcsin$ 相比只差一个负号，$\\arccos$ 是递减的。',
  domain: 'unit',
});
addDeriv({
  prefix: 'T', topic: 'trig', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(\\arctan x\\right)', f: 'atan(x)',
  correct: { t: '\\dfrac{1}{1 + x^{2}}', e: '1/(1 + x**2)' },
  wrongs: [
    { t: '\\dfrac{1}{\\sqrt{1 - x^{2}}}', e: '1/sqrt(1 - x**2)' },
    { t: '-\\dfrac{1}{1 + x^{2}}', e: '-1/(1 + x**2)' },
    { t: '\\dfrac{1}{1 - x^{2}}', e: '1/(1 - x**2)' },
  ],
  expl: '$(\\arctan x)\' = \\dfrac{1}{1 + x^{2}}$，定义域是全体实数，所以没有根号。',
});
addDeriv({
  prefix: 'T', topic: 'trig', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(\\arcsin 2x\\right)', f: 'asin(2*x)',
  correct: { t: '\\dfrac{2}{\\sqrt{1 - 4x^{2}}}', e: '2/sqrt(1 - 4*x**2)' },
  wrongs: [
    { t: '\\dfrac{1}{\\sqrt{1 - 4x^{2}}}', e: '1/sqrt(1 - 4*x**2)' },
    { t: '\\dfrac{2}{\\sqrt{1 - x^{2}}}', e: '2/sqrt(1 - x**2)' },
    { t: '\\dfrac{2}{1 + 4x^{2}}', e: '2/(1 + 4*x**2)' },
  ],
  expl: '链式法则：$(\\arcsin u)\' = \\dfrac{u\'}{\\sqrt{1 - u^{2}}}$。$u = 2x$，$u\' = 2$，所以是 $\\dfrac{2}{\\sqrt{1 - 4x^{2}}}$。',
  domain: 'unit',
});
addDeriv({
  prefix: 'T', topic: 'trig', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(\\arctan 3x\\right)', f: 'atan(3*x)',
  correct: { t: '\\dfrac{3}{1 + 9x^{2}}', e: '3/(1 + 9*x**2)' },
  wrongs: [
    { t: '\\dfrac{1}{1 + 9x^{2}}', e: '1/(1 + 9*x**2)' },
    { t: '\\dfrac{3}{1 + 3x^{2}}', e: '3/(1 + 3*x**2)' },
    { t: '\\dfrac{3}{\\sqrt{1 - 9x^{2}}}', e: '3/sqrt(1 - 9*x**2)' },
  ],
  expl: '链式法则：$(\\arctan u)\' = \\dfrac{u\'}{1 + u^{2}}$。$u = 3x$，$u\' = 3$，$u^{2} = 9x^{2}$，得 $\\dfrac{3}{1 + 9x^{2}}$。',
});

// 反三角函数积分
addIntegral({
  difficulty: 3,
  tex: '\\int \\dfrac{1}{\\sqrt{1 - x^{2}}}\\,dx', f: '1/sqrt(1 - x**2)',
  correct: { t: '\\arcsin x + C', e: 'asin(x)' },
  wrongs: [
    { t: '\\arccos x + C', e: 'acos(x)' },
    { t: '\\arctan x + C', e: 'atan(x)' },
    { t: '\\ln\\left|x + \\sqrt{1 - x^{2}}\\right| + C', e: 'log(x + sqrt(1 - x**2))' },
  ],
  expl: '因为 $(\\arcsin x)\' = \\dfrac{1}{\\sqrt{1 - x^{2}}}$，所以 $\\int \\dfrac{1}{\\sqrt{1 - x^{2}}}dx = \\arcsin x + C$。$\\arccos$ 的导数是负的，不能选。',
  domain: 'unit',
});
addIntegral({
  difficulty: 3,
  tex: '\\int \\dfrac{1}{1 + x^{2}}\\,dx', f: '1/(1 + x**2)',
  correct: { t: '\\arctan x + C', e: 'atan(x)' },
  wrongs: [
    { t: '\\arcsin x + C', e: 'asin(x)' },
    { t: '-\\arctan x + C', e: '-atan(x)' },
    { t: '\\ln\\left(1 + x^{2}\\right) + C', e: 'log(1 + x**2)' },
  ],
  expl: '因为 $(\\arctan x)\' = \\dfrac{1}{1 + x^{2}}$，所以 $\\int \\dfrac{1}{1 + x^{2}}dx = \\arctan x + C$。',
});
addIntegral({
  difficulty: 3,
  tex: '\\int \\dfrac{2}{1 + x^{2}}\\,dx', f: '2/(1 + x**2)',
  correct: { t: '2\\arctan x + C', e: '2*atan(x)' },
  wrongs: [
    { t: '\\arctan 2x + C', e: 'atan(2*x)' },
    { t: '\\dfrac{1}{2}\\arctan x + C', e: 'atan(x)/2' },
    { t: '2\\arcsin x + C', e: '2*asin(x)' },
  ],
  expl: '常数可以提到积分号外：$\\int \\dfrac{2}{1+x^{2}}dx = 2\\int\\dfrac{1}{1+x^{2}}dx = 2\\arctan x + C$。注意不是 $\\arctan 2x$。',
});

// 复合函数求导（链式法则）
addDeriv({
  prefix: 'C', topic: 'trig', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(\\sin\\left(x^{2}\\right)\\right)', f: 'sin(x**2)',
  correct: { t: '2x\\cos\\left(x^{2}\\right)', e: '2*x*cos(x**2)' },
  wrongs: [
    { t: '\\cos\\left(x^{2}\\right)', e: 'cos(x**2)' },
    { t: '2x\\sin\\left(x^{2}\\right)', e: '2*x*sin(x**2)' },
    { t: '2\\cos\\left(x^{2}\\right)', e: '2*cos(x**2)' },
  ],
  expl: '链式法则：外层 $\\sin$ 求导得 $\\cos$，内层 $x^{2}$ 求导得 $2x$，相乘得 $2x\\cos(x^{2})$。',
});
addDeriv({
  prefix: 'C', topic: 'exp', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(e^{3x^{2}}\\right)', f: 'exp(3*x**2)',
  correct: { t: '6xe^{3x^{2}}', e: '6*x*exp(3*x**2)' },
  wrongs: [
    { t: 'e^{3x^{2}}', e: 'exp(3*x**2)' },
    { t: '3xe^{3x^{2}}', e: '3*x*exp(3*x**2)' },
    { t: '6x^{2}e^{3x^{2}}', e: '6*x**2*exp(3*x**2)' },
  ],
  expl: '链式法则：$u = 3x^{2}$，$u\' = 6x$，所以 $(e^{u})\' = e^{u}\\cdot u\' = 6xe^{3x^{2}}$。',
});
addDeriv({
  prefix: 'C', topic: 'log', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(\\ln\\left(x^{2} + 1\\right)\\right)', f: 'log(x**2 + 1)',
  correct: { t: '\\dfrac{2x}{x^{2} + 1}', e: '2*x/(x**2 + 1)' },
  wrongs: [
    { t: '\\dfrac{1}{x^{2} + 1}', e: '1/(x**2 + 1)' },
    { t: '\\dfrac{2x}{x^{2}}', e: '2*x/x**2' },
    { t: '\\dfrac{1}{2x}', e: '1/(2*x)' },
  ],
  expl: '链式法则：$u = x^{2} + 1$，$u\' = 2x$，得 $\\dfrac{2x}{x^{2}+1}$。分母是 $u$ 本身，分子是 $u\'$。',
});
addDeriv({
  prefix: 'C', topic: 'power', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(\\sqrt{x^{2} + 1}\\right)', f: 'sqrt(x**2 + 1)',
  correct: { t: '\\dfrac{x}{\\sqrt{x^{2} + 1}}', e: 'x/sqrt(x**2 + 1)' },
  wrongs: [
    { t: '\\dfrac{1}{2\\sqrt{x^{2} + 1}}', e: '1/(2*sqrt(x**2 + 1))' },
    { t: '\\dfrac{2x}{\\sqrt{x^{2} + 1}}', e: '2*x/sqrt(x**2 + 1)' },
    { t: '\\dfrac{1}{\\sqrt{x^{2} + 1}}', e: '1/sqrt(x**2 + 1)' },
  ],
  expl: '$\\sqrt{u} = u^{1/2}$，$(u^{1/2})\' = \\dfrac{1}{2}u^{-1/2}\\cdot u\'$。$u = x^{2}+1$，$u\' = 2x$，得 $\\dfrac{2x}{2\\sqrt{x^{2}+1}} = \\dfrac{x}{\\sqrt{x^{2}+1}}$。',
});
addDeriv({
  prefix: 'C', topic: 'power', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(2x + 3\\right)^{5}', f: '(2*x + 3)**5',
  correct: { t: '10\\left(2x + 3\\right)^{4}', e: '10*(2*x + 3)**4' },
  wrongs: [
    { t: '5\\left(2x + 3\\right)^{4}', e: '5*(2*x + 3)**4' },
    { t: '2\\left(2x + 3\\right)^{4}', e: '2*(2*x + 3)**4' },
    { t: '10\\left(2x + 3\\right)^{5}', e: '10*(2*x + 3)**5' },
  ],
  expl: '链式法则：外层 $u^{5}$ 求导得 $5u^{4}$，内层 $2x+3$ 求导得 $2$，相乘得 $10(2x+3)^{4}$。',
});
addDeriv({
  prefix: 'C', topic: 'trig', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(\\cos\\left(3x + 1\\right)\\right)', f: 'cos(3*x + 1)',
  correct: { t: '-3\\sin\\left(3x + 1\\right)', e: '-3*sin(3*x + 1)' },
  wrongs: [
    { t: '3\\sin\\left(3x + 1\\right)', e: '3*sin(3*x + 1)' },
    { t: '-\\sin\\left(3x + 1\\right)', e: '-sin(3*x + 1)' },
    { t: '-3\\cos\\left(3x + 1\\right)', e: '-3*cos(3*x + 1)' },
  ],
  expl: '$(\\cos u)\' = -\\sin u\\cdot u\'$。$u = 3x+1$，$u\' = 3$，得 $-3\\sin(3x+1)$。',
});
addDeriv({
  prefix: 'C', topic: 'log', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(\\ln\\left(\\sin x\\right)\\right)', f: 'log(sin(x))',
  correct: { t: '\\dfrac{\\cos x}{\\sin x}', e: 'cos(x)/sin(x)' },
  wrongs: [
    { t: '\\dfrac{1}{\\sin x}', e: '1/sin(x)' },
    { t: '\\dfrac{\\cos x}{\\sin^{2}x}', e: 'cos(x)/sin(x)**2' },
    { t: '-\\dfrac{\\cos x}{\\sin x}', e: '-cos(x)/sin(x)' },
  ],
  expl: '链式法则：$u = \\sin x$，$u\' = \\cos x$，$(\\ln u)\' = \\dfrac{u\'}{u} = \\dfrac{\\cos x}{\\sin x}$（也就是 $\\cot x$）。',
});
addDeriv({
  prefix: 'C', topic: 'exp', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(\\sin\\left(e^{x}\\right)\\right)', f: 'sin(exp(x))',
  correct: { t: 'e^{x}\\cos\\left(e^{x}\\right)', e: 'exp(x)*cos(exp(x))' },
  wrongs: [
    { t: '\\cos\\left(e^{x}\\right)', e: 'cos(exp(x))' },
    { t: 'e^{x}\\sin\\left(e^{x}\\right)', e: 'exp(x)*sin(exp(x))' },
    { t: '-e^{x}\\cos\\left(e^{x}\\right)', e: '-exp(x)*cos(exp(x))' },
  ],
  expl: '链式法则：外层 $\\sin$ 求导得 $\\cos$，内层 $e^{x}$ 求导还是 $e^{x}$，相乘得 $e^{x}\\cos(e^{x})$。',
});

// 更难的混合
addDeriv({
  prefix: 'C', topic: 'trig', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(x^{2}\\sin x\\right)', f: 'x**2*sin(x)',
  correct: { t: '2x\\sin x + x^{2}\\cos x', e: '2*x*sin(x) + x**2*cos(x)' },
  wrongs: [
    { t: '2x\\cos x', e: '2*x*cos(x)' },
    { t: 'x^{2}\\cos x', e: 'x**2*cos(x)' },
    { t: '2x\\sin x - x^{2}\\cos x', e: '2*x*sin(x) - x**2*cos(x)' },
  ],
  expl: '乘积法则：$u = x^{2}$，$v = \\sin x$，得 $2x\\sin x + x^{2}\\cos x$。',
});
addDeriv({
  prefix: 'C', topic: 'exp', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(e^{x}\\cos x\\right)', f: 'exp(x)*cos(x)',
  correct: { t: 'e^{x}\\left(\\cos x - \\sin x\\right)', e: 'exp(x)*(cos(x) - sin(x))' },
  wrongs: [
    { t: 'e^{x}\\left(\\cos x + \\sin x\\right)', e: 'exp(x)*(cos(x) + sin(x))' },
    { t: '-e^{x}\\sin x', e: '-exp(x)*sin(x)' },
    { t: 'e^{x}\\cos x', e: 'exp(x)*cos(x)' },
  ],
  expl: '乘积法则：$u = e^{x}$，$v = \\cos x$，得 $e^{x}\\cos x + e^{x}(-\\sin x) = e^{x}(\\cos x - \\sin x)$。',
});
addIntegral({
  difficulty: 3,
  tex: '\\int \\cos 3x\\,dx', f: 'cos(3*x)',
  correct: { t: '\\dfrac{1}{3}\\sin 3x + C', e: 'sin(3*x)/3' },
  wrongs: [
    { t: '3\\sin 3x + C', e: '3*sin(3*x)' },
    { t: '\\sin 3x + C', e: 'sin(3*x)' },
    { t: '-\\dfrac{1}{3}\\sin 3x + C', e: '-sin(3*x)/3' },
  ],
  expl: '$\\int \\cos kx\\,dx = \\dfrac{1}{k}\\sin kx + C$，$k = 3$ 时是除以 $3$。',
});
addIntegral({
  difficulty: 3,
  tex: '\\int \\left(e^{x} + \\dfrac{1}{x}\\right)dx', f: 'exp(x) + 1/x',
  correct: { t: 'e^{x} + \\ln|x| + C', e: 'exp(x) + log(x)' },
  wrongs: [
    { t: 'e^{x} - \\ln|x| + C', e: 'exp(x) - log(x)' },
    { t: 'e^{x} + \\dfrac{1}{x} + C', e: 'exp(x) + 1/x' },
    { t: 'xe^{x} + \\ln|x| + C', e: 'x*exp(x) + log(x)' },
  ],
  expl: '逐项积分：$\\int e^{x}dx = e^{x}$，$\\int \\dfrac{1}{x}dx = \\ln|x|$，合计 $e^{x} + \\ln|x| + C$。',
  domain: 'positive',
});

// ─────────────────────────── 反三角专题（v3.1 加难） ───────────────────────────

// 反三角函数求导（进阶）
addDeriv({
  prefix: 'A', topic: 'trig', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(\\operatorname{arccot} x\\right)', f: 'acot(x)',
  correct: { t: '-\\dfrac{1}{1 + x^{2}}', e: '-1/(1 + x**2)' },
  wrongs: [
    { t: '\\dfrac{1}{1 + x^{2}}', e: '1/(1 + x**2)' },
    { t: '-\\dfrac{1}{\\sqrt{1 - x^{2}}}', e: '-1/sqrt(1 - x**2)' },
    { t: '\\dfrac{1}{1 - x^{2}}', e: '1/(1 - x**2)' },
  ],
  expl: '$(\\operatorname{arccot} x)\' = -\\dfrac{1}{1+x^{2}}$。它和 $\\arctan$ 只差一个负号，因为 $\\operatorname{arccot} x = \\dfrac{\\pi}{2} - \\arctan x$。',
});

addDeriv({
  prefix: 'A', topic: 'trig', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(\\arcsin\\dfrac{x}{2}\\right)', f: 'asin(x/2)',
  correct: { t: '\\dfrac{1}{\\sqrt{4 - x^{2}}}', e: '1/sqrt(4 - x**2)' },
  wrongs: [
    { t: '\\dfrac{1}{2\\sqrt{4 - x^{2}}}', e: '1/(2*sqrt(4 - x**2))' },
    { t: '\\dfrac{1}{\\sqrt{1 - x^{2}}}', e: '1/sqrt(1 - x**2)' },
    { t: '\\dfrac{2}{\\sqrt{4 - x^{2}}}', e: '2/sqrt(4 - x**2)' },
  ],
  expl: '链式法则：$u = \\dfrac{x}{2}$，$u\' = \\dfrac{1}{2}$，得 $\\dfrac{1/2}{\\sqrt{1 - x^{2}/4}}$。上下同乘 $2$ 化简为 $\\dfrac{1}{\\sqrt{4 - x^{2}}}$。',
  domain: 'unit',
});

addDeriv({
  prefix: 'A', topic: 'trig', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(\\arctan\\left(x^{2}\\right)\\right)', f: 'atan(x**2)',
  correct: { t: '\\dfrac{2x}{1 + x^{4}}', e: '2*x/(1 + x**4)' },
  wrongs: [
    { t: '\\dfrac{2x}{1 + x^{2}}', e: '2*x/(1 + x**2)' },
    { t: '\\dfrac{1}{1 + x^{4}}', e: '1/(1 + x**4)' },
    { t: '\\dfrac{2x}{1 + 2x^{2}}', e: '2*x/(1 + 2*x**2)' },
  ],
  expl: '链式法则：$u = x^{2}$，$u\' = 2x$，$(\\arctan u)\' = \\dfrac{u\'}{1 + u^{2}} = \\dfrac{2x}{1 + x^{4}}$。注意 $u^{2} = x^{4}$。',
});

addDeriv({
  prefix: 'A', topic: 'trig', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(\\arccos 3x\\right)', f: 'acos(3*x)',
  correct: { t: '-\\dfrac{3}{\\sqrt{1 - 9x^{2}}}', e: '-3/sqrt(1 - 9*x**2)' },
  wrongs: [
    { t: '\\dfrac{3}{\\sqrt{1 - 9x^{2}}}', e: '3/sqrt(1 - 9*x**2)' },
    { t: '-\\dfrac{5}{\\sqrt{1 - 9x^{2}}}', e: '-1/sqrt(1 - 9*x**2)' },
    { t: '-\\dfrac{3}{\\sqrt{1 - 3x^{2}}}', e: '-3/sqrt(1 - 3*x**2)' },
  ],
  expl: '$u = 3x$，$u\' = 3$，$(\\arccos u)\' = -\\dfrac{u\'}{\\sqrt{1 - u^{2}}} = -\\dfrac{3}{\\sqrt{1 - 9x^{2}}}$。',
  domain: 'unit',
});

addDeriv({
  prefix: 'A', topic: 'trig', difficulty: 3,
  tex: '\\dfrac{d}{dx}\\left(x\\arcsin x\\right)', f: 'x*asin(x)',
  correct: { t: '\\arcsin x + \\dfrac{x}{\\sqrt{1 - x^{2}}}', e: 'asin(x) + x/sqrt(1 - x**2)' },
  wrongs: [
    { t: '\\arcsin x', e: 'asin(x)' },
    { t: '\\dfrac{x}{\\sqrt{1 - x^{2}}}', e: 'x/sqrt(1 - x**2)' },
    { t: '\\arcsin x - \\dfrac{x}{\\sqrt{1 - x^{2}}}', e: 'asin(x) - x/sqrt(1 - x**2)' },
  ],
  expl: '乘积法则：$u = x$，$v = \\arcsin x$，得 $1\\cdot\\arcsin x + x\\cdot\\dfrac{1}{\\sqrt{1-x^{2}}}$。',
  domain: 'unit',
});

// 反三角函数积分（进阶）
addIntegral({
  difficulty: 3,
  tex: '\\int \\dfrac{1}{\\sqrt{4 - x^{2}}}\\,dx', f: '1/sqrt(4 - x**2)',
  correct: { t: '\\arcsin\\dfrac{x}{2} + C', e: 'asin(x/2)' },
  wrongs: [
    { t: '2\\arcsin\\dfrac{x}{2} + C', e: '2*asin(x/2)' },
    { t: '\\arcsin 2x + C', e: 'asin(2*x)' },
    { t: '\\dfrac{1}{2}\\arcsin x + C', e: 'asin(x)/2' },
  ],
  expl: '套公式 $\\int\\dfrac{dx}{\\sqrt{a^{2}-x^{2}}} = \\arcsin\\dfrac{x}{a} + C$。这里 $a = 2$，所以是 $\\arcsin\\dfrac{x}{2} + C$。',
  domain: 'unit',
});

addIntegral({
  difficulty: 3,
  tex: '\\int \\dfrac{3}{1 + x^{2}}\\,dx', f: '3/(1 + x**2)',
  correct: { t: '3\\arctan x + C', e: '3*atan(x)' },
  wrongs: [
    { t: '\\arctan 3x + C', e: 'atan(3*x)' },
    { t: '\\dfrac{1}{3}\\arctan x + C', e: 'atan(x)/3' },
    { t: '3\\arcsin x + C', e: '3*asin(x)' },
  ],
  expl: '常数可提到积分号外：$3\\int\\dfrac{dx}{1+x^{2}} = 3\\arctan x + C$。不是 $\\arctan 3x$，那个的导数带系数 $3$ 在分母里。',
});

addIntegral({
  difficulty: 3,
  tex: '\\int \\dfrac{1}{1 + 4x^{2}}\\,dx', f: '1/(1 + 4*x**2)',
  correct: { t: '\\dfrac{1}{2}\\arctan 2x + C', e: 'atan(2*x)/2' },
  wrongs: [
    { t: '\\arctan 2x + C', e: 'atan(2*x)' },
    { t: '2\\arctan 2x + C', e: '2*atan(2*x)' },
    { t: '\\dfrac{1}{2}\\arctan x + C', e: 'atan(x)/2' },
  ],
  expl: '把分母写成 $1 + (2x)^{2}$，令 $u = 2x$，$dx = \\dfrac{du}{2}$，得 $\\dfrac{1}{2}\\arctan 2x + C$。',
});

addIntegral({
  difficulty: 3,
  tex: '\\int \\dfrac{x}{\\sqrt{1 - x^{2}}}\\,dx', f: 'x/sqrt(1 - x**2)',
  correct: { t: '-\\sqrt{1 - x^{2}} + C', e: '-sqrt(1 - x**2)' },
  wrongs: [
    { t: '\\sqrt{1 - x^{2}} + C', e: 'sqrt(1 - x**2)' },
    { t: '\\arcsin x + C', e: 'asin(x)' },
    { t: '-\\dfrac{1}{\\sqrt{1 - x^{2}}} + C', e: '-1/sqrt(1 - x**2)' },
  ],
  expl: '凑微分：$x\\,dx = -\\dfrac{1}{2}d(1 - x^{2})$，所以原式 $= -\\dfrac{1}{2}\\int (1-x^{2})^{-1/2}\\,d(1-x^{2}) = -\\sqrt{1-x^{2}} + C$。',
  domain: 'unit',
});

addIntegral({
  difficulty: 3,
  tex: '\\int \\dfrac{e^{x}}{1 + e^{2x}}\\,dx', f: 'exp(x)/(1 + exp(2*x))',
  correct: { t: '\\arctan\\left(e^{x}\\right) + C', e: 'atan(exp(x))' },
  wrongs: [
    { t: '\\ln\\left(1 + e^{2x}\\right) + C', e: 'log(1 + exp(2*x))' },
    { t: '\\arctan\\left(e^{2x}\\right) + C', e: 'atan(exp(2*x))' },
    { t: '\\dfrac{1}{2}\\arctan\\left(e^{2x}\\right) + C', e: 'atan(exp(2*x))/2' },
  ],
  expl: '令 $u = e^{x}$，$du = e^{x}dx$，则 $1 + e^{2x} = 1 + u^{2}$，原式化为 $\\int\\dfrac{du}{1+u^{2}} = \\arctan u + C$。',
});

addIntegral({
  difficulty: 3,
  tex: '\\int \\dfrac{1}{\\sqrt{1 - 9x^{2}}}\\,dx', f: '1/sqrt(1 - 9*x**2)',
  correct: { t: '\\dfrac{1}{3}\\arcsin 3x + C', e: 'asin(3*x)/3' },
  wrongs: [
    { t: '\\arcsin 3x + C', e: 'asin(3*x)' },
    { t: '3\\arcsin 3x + C', e: '3*asin(3*x)' },
    { t: '\\dfrac{1}{3}\\arcsin x + C', e: 'asin(x)/3' },
  ],
  expl: '令 $u = 3x$，$dx = \\dfrac{du}{3}$，得 $\\dfrac{1}{3}\\int\\dfrac{du}{\\sqrt{1-u^{2}}} = \\dfrac{1}{3}\\arcsin 3x + C$。',
  domain: 'unit',
});

// ─────────────────────────── 汇总 ───────────────────────────

// ─────────────────────────── 难度下限过滤 ───────────────────────────
// 难度 1 的题（如 (x²)′、∫x²dx、∫₀¹x dx）对大学生来说太简单，
// 会拖慢战斗节奏，直接从正式题库剔除。这些基本公式仍会以
// 复合形式出现（例如 (x²+3x+5)′、∫(x+1/x)dx）。
const MIN_DIFFICULTY = 2;
const droppedLow = [];
for (let i = questions.length - 1; i >= 0; i--) {
  if ((questions[i].difficulty || 1) < MIN_DIFFICULTY) {
    droppedLow.push(questions[i].id);
    questions.splice(i, 1);
  }
}
console.log(`已剔除 ${droppedLow.length} 道过简题（难度 < ${MIN_DIFFICULTY}）：${droppedLow.join(', ')}`);

const TOPICS = {
  power: '幂函数求导',
  exp: '指数函数求导',
  log: '对数函数求导',
  trig: '三角函数求导',
  integral: '基本积分公式',
  defint: '简单定积分',
};

const bank = {
  meta: {
    name: '微积分冒险：公式之境 固定题库',
    version: '2.0.0',
    updated: new Date().toISOString().slice(0, 10),
    totalQuestions: questions.length,
    note:
      '本文件由 game/tools/gen-bank.mjs 生成，运行时不生成任何新题。exprs 与 options 一一对应，供 tools/verify-math.py 做 sympy 符号核验；tex 用于 KaTeX 排版。',
    topics: TOPICS,
  },
  questions,
};

writeFileSync(OUT, JSON.stringify(bank, null, 2) + '\n', 'utf8');

const byTopic = {};
for (const q of questions) byTopic[q.topic] = (byTopic[q.topic] || 0) + 1;
console.log(`已生成 ${questions.length} 题 → ${OUT}`);
console.log(Object.entries(byTopic).map(([k, v]) => `${TOPICS[k]} ${v}`).join('　'));
