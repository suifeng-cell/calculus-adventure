// 直接下载 PyPI 上的纯 Python wheel（sympy / mpmath），供离线解包使用
import { createWriteStream, statSync } from 'node:fs';
import { mkdir, rm } from 'node:fs/promises';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';

const OUT = 'D:\\AI\\高数小游戏\\.pylibs-pkgs';
await mkdir(OUT, { recursive: true });

async function pickWheel(pkg) {
  const res = await fetch(`https://pypi.org/pypi/${pkg}/json`, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`${pkg} meta ${res.status}`);
  const j = await res.json();
  const ver = j.info.version;
  const files = j.releases[ver] || [];
  const whl = files.find((f) => f.filename.endsWith('.whl') && f.filename.includes('py3-none-any'));
  if (!whl) throw new Error(`${pkg} no pure wheel; available: ${files.map((f) => f.filename).join(', ')}`);
  return { pkg, ver, url: whl.url, filename: whl.filename, size: whl.size };
}

for (const pkg of ['mpmath', 'sympy']) {
  const w = await pickWheel(pkg);
  const dest = `${OUT}\\${w.filename}`;
  await rm(dest, { force: true });
  const res = await fetch(w.url, { signal: AbortSignal.timeout(120000) });
  if (!res.ok) throw new Error(`${pkg} download ${res.status}`);
  await pipeline(Readable.fromWeb(res.body), createWriteStream(dest));
  console.log(JSON.stringify({ ...w, dest, bytes: statSync(dest).size }));
}
