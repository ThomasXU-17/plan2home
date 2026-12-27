import { execFile } from 'node:child_process';
import { open, readFile, realpath, stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { dirname, extname, join, sep } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: { port: { type: 'string', default: '4173' }, open: { type: 'boolean' }, local: { type: 'boolean' }, project: { type: 'boolean' } },
});
const port = Number(values.port);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  console.error('请用 --port 指定 1 到 65535 之间的整数。');
  process.exit(1);
}

const root = join(dirname(fileURLToPath(import.meta.url)), values.local ? 'dist-local' : 'dist');
const prefix = values.project ? '/plan2home' : '';
const host = '127.0.0.1';
const origin = `http://${host}:${port}`;
const types = new Map(Object.entries({
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.glb': 'model/gltf-binary', '.svg': 'image/svg+xml', '.webp': 'image/webp',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
  '.avif': 'image/avif', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
}));

// 不接收目录索引、Windows 盘符、隐藏文件或指向其他路径的链接。
async function asset(url) {
  const path = decodeURIComponent(url.split('?')[0]);
  if (!path.startsWith('/') || /[\\:\0]/.test(path)) return;
  const parts = path === '/' ? ['index.html'] : path.slice(1).split('/');
  if (parts.some(part => !part || part.startsWith('.') || /[. ]$/.test(part))) return;
  const file = join(root, ...parts);
  const type = types.get(extname(file));
  if (!type || !file.startsWith(root + sep) || await realpath(file) !== file) return;
  return { file, type };
}

const index = await asset('/').catch(() => null);
if (!index || !(await stat(index.file)).isFile()) {
  console.error('未找到网页。请先在 web 目录执行 npm run ' + (values.local ? 'build:local' : 'build') + '。');
  process.exit(1);
}

const server = createServer(async (req, res) => {
  if (req.headers.host !== `${host}:${port}` ||
      (req.headers.origin && req.headers.origin !== origin)) {
    return res.writeHead(403).end();
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return res.writeHead(405, { Allow: 'GET, HEAD' }).end();
  }
  let handle;
  try {
    if (!req.url.startsWith(prefix + '/')) return res.writeHead(404).end();
    const item = await asset(req.url.slice(prefix.length));
    if (!item) return res.writeHead(404).end();
    handle = await open(item.file, 'r');
    const info = await handle.stat();
    if (!info.isFile()) return res.writeHead(404).end();
    res.writeHead(200, {
      'Content-Type': item.type,
      'Content-Length': info.size,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Cross-Origin-Resource-Policy': 'same-origin',
      'Content-Security-Policy': [
        "default-src 'self'", "connect-src 'self' blob: data:", "img-src 'self' blob: data:",
        "style-src 'self' 'unsafe-inline'", "worker-src 'self' blob:", "object-src 'none'",
        "base-uri 'none'", "frame-ancestors 'none'", "form-action 'none'",
      ].join('; '),
    });
    if (req.method === 'HEAD') return res.end();
    await pipeline(handle.createReadStream(), res);
  } catch {
    if (!res.headersSent) res.writeHead(404).end();
    else res.destroy();
  } finally {
    await handle?.close();
  }
});

const url = origin + prefix + '/';
function launch() {
  if (values.open && process.platform === 'win32') {
    execFile('rundll32.exe', ['url.dll,FileProtocolHandler', url], { windowsHide: true }, error => {
      if (error) console.warn('请在浏览器打开 ' + url);
    });
  }
}
server.on('error', async error => {
  if (error.code === 'EADDRINUSE' && values.open) {
    // 双击启动器时只复用内容与当前构建一致的本地服务。
    try {
      const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(1500) });
      const expected = await readFile(index.file);
      if (res.ok && Number(res.headers.get('content-length')) === expected.length
          && expected.equals(Buffer.from(await res.arrayBuffer()))) {
        console.log('复用现有预览 ' + url);
        launch();
        return;
      }
    } catch { /* 输出端口占用提示 */ }
  }
  console.error(error.code === 'EADDRINUSE'
    ? `端口 ${port} 正在使用。请关闭旧预览，或用 --port 指定其他端口。`
    : `本机预览启动失败（${error.code}）。`);
  process.exitCode = 1;
});
server.listen(port, host, () => {
  console.log(`Plan2Home  ${origin}${prefix}/\n关闭此窗口或按 Ctrl+C 停止预览。`);
  launch();
});
