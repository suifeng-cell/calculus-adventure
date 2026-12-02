/**
 * 公式可解析性检查：把题库里每一段 LaTeX 都交给 KaTeX 真解析一遍。
 *
 * 起因：一次批量替换把 \frac 写成了单反斜杠，JS 把 \f 当成换页符吞掉，
 * 生成出 23 道含控制字符的题，界面上直接红字吐出 LaTeX 源码。
 * 这类错误肉眼看不出来，必须靠解析器兜住。
 *
 * 用法：node tools/check-tex.mjs    退出码 0 = 全部可解析
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import katex from 'katex';

const here = dirname(fileURLToPath(import.meta.url));
const bankPath = join(here, '..', 'src', 'data', 'questions.json');
const bank = JSON.parse(readFileSync(bankPath, 'utf8'));

const problems = [];
const CONTROL = /[\x00-\x08\x0B\x0C\x0E-\x1F]/;

function check(label, tex) {
  if (!tex) return;
  if (CONTROL.test(tex)) {
    problems.push(`${label}：含控制字符（多半是 \\f、\\b、\\t 被 JS 当转义吃掉了）`);
    return;
  }
  try {
    katex.renderToString(tex, { throwOnError: true, strict: false });
  } catch (e) {
    problems.push(`${label}：${String(e.message).slice(0, 90)}　原文 ${String(tex).slice(0, 60)}`);
  }
}

for (const q of bank.questions) {
  check(`${q.id}.tex`, q.tex);
  q.options.forEach((opt, i) => check(`${q.id}.opt${i}`, opt));
  const re = /\$([^$]+)\$/g;
  let m;
  while ((m = re.exec(q.explanation || '')) !== null) {
    check(`${q.id}.explanation`, m[1]);
  }
}

if (problems.length) {
  console.log(`✗ ${problems.length} 处公式有问题：`);
  for (const p of problems.slice(0, 30)) console.log('  ' + p);
  if (problems.length > 30) console.log(`  …还有 ${problems.length - 30} 处`);
  process.exit(1);
}

console.log(`✓ ${bank.questions.length} 道题的全部公式均可被 KaTeX 正常解析`);
