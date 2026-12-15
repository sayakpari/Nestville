// Serves apps/web/dist the way Vercel will: vercel.json headers, /api and /uploads proxied to the
// API (default http://localhost:4000), SPA fallback. Used for Lighthouse and CSP checks.
// Usage: node scripts/serve-prod.mjs [port] [apiOrigin]
import { createServer, request } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = path.resolve(fileURLToPath(import.meta.url), '../../apps/web');
const dist = path.join(root, 'dist');
const port = Number(process.argv[2] ?? 4173);
const api = new URL(process.argv[3] ?? 'http://localhost:4000');
const config = JSON.parse(await readFile(path.join(root, 'vercel.json'), 'utf8'));
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
};

const toRegex = (src) => new RegExp(`^${src.replace(/:path\*/g, '.*')}$`);
const headersFor = (url) =>
  config.headers.filter((h) => toRegex(h.source).test(url)).flatMap((h) => h.headers);

createServer(async (req, res) => {
  const url = req.url.split('?')[0];
  if (url.startsWith('/api/') || url.startsWith('/uploads/')) {
    const p = request(
      {
        host: api.hostname,
        port: api.port,
        path: req.url,
        method: req.method,
        headers: { ...req.headers, host: api.host },
      },
      (r) => {
        res.writeHead(r.statusCode, r.headers);
        r.pipe(res);
      },
    );
    p.on('error', () => res.writeHead(502).end('API not reachable'));
    return void req.pipe(p);
  }
  let file = path.join(dist, decodeURIComponent(url));
  if (
    !file.startsWith(dist) ||
    !(await stat(file)
      .then((s) => s.isFile())
      .catch(() => false))
  )
    file = path.join(dist, 'index.html');
  const type = TYPES[path.extname(file)] ?? 'application/octet-stream';
  let body = await readFile(file);
  const headers = { 'Content-Type': type };
  for (const h of headersFor(url)) headers[h.key] = h.value;
  delete headers['Strict-Transport-Security'];
  headers['Content-Security-Policy'] = headers['Content-Security-Policy']?.replace(
    '; upgrade-insecure-requests',
    '',
  );
  if (/text|javascript|json|svg/.test(type) && /gzip/.test(req.headers['accept-encoding'] ?? '')) {
    body = gzipSync(body);
    headers['Content-Encoding'] = 'gzip';
  }
  res.writeHead(200, headers).end(body);
}).listen(port, () =>
  console.log(`Production preview on http://localhost:${port} (API ${api.origin})`),
);
