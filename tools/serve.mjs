// Serves dist/ under the same strict content policy as the hosted page, to catch blocked loads before publishing.
// Run it to play the built game on port 4180. tools/check.mjs starts its own copy and reads what was sent.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
const T = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
const DIST = fileURLToPath(new URL('../dist', import.meta.url));

/** `sent` hears about every request: the path, its status and its size in bytes. `first` is a script that every page runs before its own. */
export const serve = (port, sent = () => {}, first = '') => new Promise((ready) => {
  const server = createServer(async (q, r) => {
    const p = posix.normalize(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html');
    try {
      let b = await readFile(join(DIST, p));
      if (first && p.endsWith('.html')) b = Buffer.from(`${b}`.replace('<head>', `<head><script>${first}</script>`));
      sent(p, 200, b.length, q);
      r.writeHead(200, { 'content-type': T[extname(p)] ?? 'application/octet-stream', 'content-security-policy': "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'" });
      r.end(b);
    } catch { sent(p, 404, 0, q); r.writeHead(404).end(); }
  }).listen(port, '127.0.0.1', () => ready(server));
});
if (process.argv[1] === fileURLToPath(import.meta.url)) await serve(4180);
