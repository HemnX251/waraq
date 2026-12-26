// Zero-dependency server: serves the app and proxies the few hosts that block browser requests.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Readable } from 'node:stream';
import { setCatalogs, catalogAuth } from './catalogs.js';

const ROOT = fileURLToPath(new URL('./public', import.meta.url));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const HOSTS = ['api.mangadex.org', 'uploads.mangadex.org', 'gutendex.com', 'www.gutenberg.org'];

export function isAllowed(raw) {
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' && !u.port && !u.username &&
      (HOSTS.includes(u.hostname) || u.hostname.endsWith('.mangadex.network'));
  } catch { return false; }
}

async function proxy(target, res) {
  // Redirects are followed by hand so every hop is checked against the allowlist.
  for (let hop = 0; hop < 5; hop++) {
    const auth = catalogAuth(target); // looked up per hop, so a sign-in never follows a redirect elsewhere
    if (auth === undefined && !isAllowed(target)) { res.writeHead(403); return res.end('Host not allowed'); }
    const r = await fetch(target, { redirect: 'manual', signal: AbortSignal.timeout(30000),
      headers: { 'User-Agent': 'Waraq/0.1', ...(auth ? { Authorization: auth } : {}) } });
    const next = r.headers.get('location');
    if (r.status >= 300 && r.status < 400 && next) { target = new URL(next, target).href; continue; }
    res.writeHead(r.status, {
      'Content-Type': r.headers.get('content-type') || 'application/octet-stream',
      'Cache-Control': r.ok ? 'public, max-age=300' : 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': 'sandbox'
    });
    if (!r.body) return res.end();
    return Readable.fromWeb(r.body).on('error', () => res.destroy()).pipe(res);
  }
  res.writeHead(508); res.end('Too many redirects');
}

export const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/catalogs' && req.method === 'POST') {
      // Only this computer may choose which hosts the proxy reaches. The Host and header checks
      // stop other websites from doing it through the browser.
      const local = ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress) &&
        /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || '') && req.headers['x-waraq'] === '1';
      if (!local) { res.writeHead(403); return res.end(); }
      let body = '';
      for await (const chunk of req) if ((body += chunk).length > 100000) throw new Error('Too large');
      setCatalogs(JSON.parse(body));
      res.writeHead(204); return res.end();
    }
    if (url.pathname === '/proxy') return await proxy(url.searchParams.get('url') || '', res);
    const path = decodeURIComponent(url.pathname);
    const file = normalize(join(ROOT, path === '/' ? 'index.html' : path));
    if (!file.startsWith(ROOT + sep)) { res.writeHead(403); return res.end(); }
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(body);
  } catch (e) {
    if (!res.headersSent) res.writeHead(e.code === 'ENOENT' || e.code === 'EISDIR' ? 404 : 502);
    res.end('Request failed');
  }
});

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const port = Number(process.env.PORT) || 3000;
  server.listen(port, process.env.HOST || '127.0.0.1', () => console.log(`Waraq running on http://localhost:${port}`));
}
