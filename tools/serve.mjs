// Tiny static server for local play. No dependencies.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url)),
  port = Number(process.env.PORT || 8080);
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2',
};
export const server = createServer(async (q, r) => {
  try {
    const p = decodeURIComponent(new URL(q.url, 'http://x').pathname),
      f = normalize(join(root, p.endsWith('/') ? `${p}index.html` : p));
    if (!f.startsWith(root.endsWith(sep) ? root : root + sep) || f.includes(`${sep}.`)) throw new Error('outside');
    const b = await readFile(f);
    r.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    r.end(b);
  } catch {
    r.writeHead(404);
    r.end('not found');
  }
});
if (process.argv[1] === fileURLToPath(import.meta.url))
  server.listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
