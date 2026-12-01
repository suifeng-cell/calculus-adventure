/**
 * 二维码生成工具
 * 用法：
 *   node tools/make-qr.mjs http://192.168.5.3:5173/
 *   node tools/make-qr.mjs https://你的用户名.github.io/仓库名/  -o qr-pages.png
 *
 * 不传 URL 时，自动探测本机局域网 IPv4 并拼上 5173 端口（开发调试用）。
 */
import { writeFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import QRCode from 'qrcode';

function lanUrl(port = 5173) {
  const nets = networkInterfaces();
  const candidates = [];
  for (const [name, list] of Object.entries(nets)) {
    for (const net of list ?? []) {
      if (net.family !== 'IPv4' || net.internal) continue;
      if (net.address.startsWith('169.254.')) continue;
      candidates.push({ name, address: net.address });
    }
  }
  // 优先常见家用/校园网段
  const preferred =
    candidates.find((c) => c.address.startsWith('192.168.')) ??
    candidates.find((c) => c.address.startsWith('10.')) ??
    candidates.find((c) => /^172\.(1[6-9]|2\d|3[01])\./.test(c.address)) ??
    candidates[0];
  if (!preferred) throw new Error('未找到局域网 IPv4 地址');
  return { url: `http://${preferred.address}:${port}/`, iface: preferred.name, address: preferred.address };
}

const args = process.argv.slice(2);
const outIdx = args.findIndex((a) => a === '-o' || a === '--out');
const out = outIdx >= 0 ? args[outIdx + 1] : 'qr.png';
const urlArg = args.filter((a, i) => !a.startsWith('-') && i !== outIdx + 1)[0];

const target = urlArg ?? lanUrl().url;

await QRCode.toFile(out, target, {
  type: 'png',
  width: 640,
  margin: 2,
  errorCorrectionLevel: 'M',
  color: { dark: '#0d1030ff', light: '#ffffffff' },
});

console.log(JSON.stringify({ ok: true, url: target, png: out }, null, 2));
