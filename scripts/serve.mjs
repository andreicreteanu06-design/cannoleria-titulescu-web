// A local stand-in for Cloudflare Pages: clean addresses, 404.html and the response headers from _headers,
// so the tests meet the same rules a visitor does. Usage: node scripts/serve.mjs <folder> <port> [--live]
// --live runs dist/_worker.js too, so the menu comes from the restaurant's Google Sheet. The tests never use it: they must not reach Google.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = resolve(process.argv[2] ?? '.');
const port = Number(process.argv[3] ?? 4173);
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8' };

// "/assets/*" on a line of its own, then its headers, indented.
const rules = [];
for (const line of readFileSync(join(root, '_headers'), 'utf8').split(/\r?\n/)) {
  if (/^\//.test(line)) rules.push([line.trim().replace(/\*$/, ''), {}]);
  else if (/^\s+\S+:/.test(line)) { const at = line.indexOf(':'); rules.at(-1)[1][line.slice(0, at).trim()] = line.slice(at + 1).trim(); }
}
const headersFor = (path) => Object.assign({}, ...rules.filter(([start]) => path.startsWith(start)).map(([, h]) => h));
const isFile = (p) => existsSync(p) && statSync(p).isFile();
// Windows holds a file for a moment while the antivirus reads it: try again instead of falling over.
async function read(file, tries = 20) {
  try { return await readFile(file); } catch (e) { if (tries && e.code === 'EBUSY') { await wait(50); return read(file, tries - 1); } throw e; }
}

const worker = process.argv.includes('--live') && (await import(pathToFileURL(join(root, '_worker.js')))).default;
const workerPaths = worker ? JSON.parse(readFileSync(join(root, '_routes.json'), 'utf8')).include : [];
const kept = new Map();
globalThis.caches = { default: { match: async (k) => kept.get(k)?.clone(), put: async (k, r) => { kept.set(k, r); } } };
const env = { ASSETS: { fetch: async (r) => new Response(await read(join(root, new URL(r.url ?? r).pathname))) } };

const answer = async (req, res) => {
  try {
    const { pathname, search } = new URL(req.url, 'http://localhost');
    const path = decodeURIComponent(pathname);
    const at = join(root, path);
    if (at !== root && !at.startsWith(root + sep)) return res.writeHead(403).end();
    // Text goes out compressed, as on Cloudflare, so a speed test here weighs what a visitor downloads.
    const send = (status, headers, body) => {
      const zip = /text|json|svg/.test(headers['Content-Type'] ?? headers['content-type']) && /gzip/.test(req.headers['accept-encoding']);
      res.writeHead(status, zip ? { ...headers, 'Content-Encoding': 'gzip' } : headers).end(zip ? gzipSync(body) : body);
    };
    if (workerPaths.includes(path)) {
      const r = await worker.fetch(new Request(`http://localhost:${port}${path}`), env, { waitUntil() {} });
      return send(r.status, Object.fromEntries(r.headers), Buffer.from(await r.arrayBuffer()));
    }
    if (path.endsWith('.html')) return res.writeHead(308, { Location: pathname.replace(/(index)?\.html$/, '') + search }).end();
    const file = !path.startsWith('/_') && [at, `${at}.html`, join(at, 'index.html')].find(isFile);
    const body = await read(file || join(root, '404.html'));
    send(file ? 200 : 404, { ...headersFor(path), 'Content-Type': TYPES[extname(file || '404.html')] ?? 'application/octet-stream', ...(worker && { 'Cache-Control': 'no-cache' }) }, body); // --live is the preview: always the latest picture
  } catch (e) {
    console.error(req.url, e.message);
    res.writeHead(e instanceof URIError ? 400 : 500).end();
  }
};
// "localhost" is two addresses; answering on one leaves the browser waiting on the other. Neither is reachable from the network.
for (const host of ['127.0.0.1', '::1']) createServer(answer).listen(port, host, () => console.log(`${root} on http://localhost:${port} (${host})`));
