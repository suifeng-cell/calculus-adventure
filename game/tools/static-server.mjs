/**
 * 极简静态服务器：把某个目录挂在指定前缀下，用于本地模拟
 * 「部署到子路径」的场景（GitHub Pages 项目页就是 /仓库名/ 这种子路径）。
 *
 * 用法：
 *   node tools/static-server.mjs <目录> [前缀] [端口]
 *   node tools/static-server.mjs ../dist /repo 8099
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';

const [, , dir = 'dist', prefix = '/', portArg = '8099'] = process.argv;
const root = normalize(join(process.cwd(), dir));
const port = Number(portArg);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    let p = decodeURIComponent(url.pathname);

    if (prefix !== '/' && !p.startsWith(prefix)) {
      // 前缀不匹配，重定向到前缀根
      res.writeHead(302, { Location: prefix + '/' });
      res.end();
      return;
    }
    p = p.slice(prefix.length) || '/';
    if (p.endsWith('/')) p += 'index.html';

    const file = join(root, p);
    if (!file.startsWith(root)) {
      res.writeHead(403).end('forbidden');
      return;
    }

    const info = await stat(file);
    if (info.isDirectory()) {
      res.writeHead(302, { Location: prefix + p + '/' }).end();
      return;
    }
    const body = await readFile(file);
    res.writeHead(200, {
      'Content-Type': MIME[extname(file)] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    });
    res.end(body);
  } catch (e) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('404 ' + e.message);
  }
}).listen(port, '0.0.0.0', () => {
  console.log(`serving ${root} at http://127.0.0.1:${port}${prefix}/`);
});
