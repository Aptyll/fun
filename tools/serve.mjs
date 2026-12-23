// Serves dist/ under the same strict content policy as the hosted page, to catch blocked loads before publishing.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
const T = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
createServer(async (q, r) => {
  const p = normalize(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html');
  try {
    const b = await readFile(join('dist', p));
    r.writeHead(200, { 'content-type': T[extname(p)] ?? 'application/octet-stream', 'content-security-policy': "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'" });
    r.end(b);
  } catch { r.writeHead(404).end(); }
}).listen(4180, '127.0.0.1');
