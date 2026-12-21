// Testserver für die öffentliche Seite: liefert einen gebauten Ordner aus und setzt die Regeln aus dessen _headers
// (wie Cloudflare Pages). Nur für Tests auf diesem Rechner (bindet an 127.0.0.1).
//   node tests/web/server.mjs --public DIR --port N
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : d; };
const PUB = path.resolve(arg('public', 'public'));
const PORT = Number(arg('port', 8788));
const TYPEN = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8'};

// _headers: Zeilen ohne Einrückung sind Pfade (mit * am Ende als Präfix), eingerückte Zeilen „Name: Wert“
function regeln() {
  const out = [];
  let akt = null;
  let text = '';
  try { text = fs.readFileSync(path.join(PUB, '_headers'), 'utf8'); } catch { return out; }
  for (const zeile of text.split('\n')) {
    if (!zeile.trim() || zeile.trim().startsWith('#')) continue;
    if (!/^\s/.test(zeile)) { akt = {muster: zeile.trim(), kopf: []}; out.push(akt); continue; }
    const i = zeile.indexOf(':');
    if (akt && i > 0) akt.kopf.push([zeile.slice(0, i).trim(), zeile.slice(i + 1).trim()]);
  }
  return out;
}
const passt = (muster, p) => muster.endsWith('*') ? p.startsWith(muster.slice(0, -1)) : p === muster;
function kopfFuer(p) {
  const h = {};
  for (const r of regeln()) if (passt(r.muster, p)) for (const [k, v] of r.kopf) h[k] = v;
  return h;
}

// Erweiterungen (API, Testhilfen) hängen sich hier ein: (req, res, url) → true, wenn beantwortet
export const routen = [];

function statisch(req, res, url) {
  let p;
  try { p = decodeURIComponent(url.pathname); } catch { res.writeHead(400).end(); return; }
  let datei = path.resolve(PUB, '.' + p);
  if (datei !== PUB && !datei.startsWith(PUB + path.sep)) { res.writeHead(403).end(); return; }
  try { if (fs.statSync(datei).isDirectory()) datei = path.join(datei, 'index.html'); } catch {}
  fs.readFile(datei, (err, inhalt) => {
    if (err) { res.writeHead(404, {'Content-Type': 'text/plain; charset=utf-8', ...kopfFuer(p)}).end('404'); return; }
    res.writeHead(200, {'Content-Type': TYPEN[path.extname(datei)] || 'application/octet-stream', ...kopfFuer(p)});
    res.end(req.method === 'HEAD' ? undefined : inhalt);
  });
}

export function starte() {
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1:' + PORT);
    try {
      for (const r of routen) if (await r(req, res, url, kopfFuer)) return;
      statisch(req, res, url);
    } catch (e) {
      if (!res.headersSent) res.writeHead(500, {'Content-Type': 'text/plain'});
      res.end(String(e && e.stack || e));
    }
  });
  server.listen(PORT, '127.0.0.1', () => console.log('bereit ' + PORT));
  return server;
}

if (import.meta.url === 'file://' + process.argv[1]) starte();
