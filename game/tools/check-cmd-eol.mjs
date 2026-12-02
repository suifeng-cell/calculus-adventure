/**
 * 检查所有 .cmd / .bat 是否为 CRLF 换行。
 *
 * 背景：cmd.exe 按 CRLF 逐行解析批处理，只有 LF 的文件会让脚本在解析阶段
 * 就退出（表现为双击后窗口一闪而过、零输出）。文本编辑器默认写 LF，
 * 所以加一道自动检查，避免这类问题回流。
 *
 * 用法：node tools/check-cmd-eol.mjs [要扫描的目录，默认仓库根]
 * 退出码：0 全部合格 / 1 存在只有 LF 的文件
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = process.argv[2] ? process.argv[2] : join(here, '..', '..');
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', '.installers', '.pylibs', '.npm-cache', '.tmp']);

const bad = [];
const ok = [];

function walk(dir) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return;
  }
  for (const name of entries) {
    const full = join(dir, name);
    let st;
    try {
      st = statSync(full);
    } catch {
      continue;
    }
    if (st.isDirectory()) {
      if (SKIP_DIRS.has(name) || name.startsWith('.')) continue;
      walk(full);
      continue;
    }
    if (!/\.(cmd|bat)$/i.test(name)) continue;

    const buf = readFileSync(full);
    let crlf = 0;
    let lfOnly = 0;
    for (let i = 0; i < buf.length; i++) {
      if (buf[i] === 0x0a) {
        if (i > 0 && buf[i - 1] === 0x0d) crlf++;
        else lfOnly++;
      }
    }
    const record = { file: relative(root, full), crlf, lfOnly };
    if (lfOnly > 0) bad.push(record);
    else ok.push(record);
  }
}

walk(root);

for (const f of ok) {
  console.log(`  OK   ${f.file}  (CRLF=${f.crlf})`);
}
for (const f of bad) {
  console.log(`  FAIL ${f.file}  裸 LF=${f.lfOnly} 行 —— cmd.exe 会解析失败`);
}

if (bad.length) {
  console.log(`\n${bad.length} 个批处理文件换行符不合格。`);
  console.log('修复方式（PowerShell）：');
  console.log('  Get-ChildItem -Filter *.cmd | ForEach-Object {');
  console.log('    $t = [IO.File]::ReadAllText($_.FullName) -replace "`r`n","`n" -replace "`n","`r`n"');
  console.log('    [IO.File]::WriteAllText($_.FullName, $t, (New-Object Text.UTF8Encoding $false)) }');
  process.exit(1);
}
console.log(`\n全部 ${ok.length} 个批处理文件换行符合格。`);
