// Testserver für die öffentliche Seite: liefert einen gebauten Ordner aus und setzt die Regeln aus dessen _headers
// (wie Cloudflare Pages), dazu die echten Einstellungs-Functions (lib/api.js) mit einem Speicher im Arbeitsspeicher
// und einem Testschlüssel statt Cloudflare Access. Nur für Tests auf diesem Rechner (bindet an 127.0.0.1).
//   node tests/web/server.mjs --public DIR --port N
// Testhilfen (gibt es nur hier, nie auf der echten Seite):
//   /__test/token?email=E     ein Access-Token für E (Team test.cloudflareaccess.com, AUD test-aud; Besitzer admin@example.test)
//   /__test/kv                GET/PUT/DELETE den gespeicherten Wert (roh)
//   /__test/verzoegerung?ms=N /api/einstellungen antwortet erst nach N ms
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {macheOeffentlich, macheAdmin} from '../../lib/api.js';
import {macheSchluessel, testToken, TEST_ENV} from './jwt.mjs';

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

// Einstellungen: Speicher im Arbeitsspeicher, echte Handler
let roh = null, verzoegerung = 0, schluessel = null, admin = null;
const kv = {get: async (k, typ) => (k !== 'einstellungen' || roh === null ? null : typ === 'json' ? JSON.parse(roh) : roh), put: async (k, v) => { roh = String(v); }};
const env = {...TEST_ENV, EINSTELLUNGEN: kv};
const oeffentlich = macheOeffentlich();

async function koerper(req) {
  const teile = [];
  for await (const c of req) teile.push(c);
  return Buffer.concat(teile);
}
async function alsRequest(req, url) {
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) for (const x of [].concat(v)) if (x !== undefined) headers.append(k, x);
  const body = ['GET', 'HEAD'].includes(req.method) ? undefined : await koerper(req);
  return new Request(url, {method: req.method, headers, body});
}
async function zurueck(res, r) {
  const h = {};
  r.headers.forEach((v, k) => { h[k] = v; });
  res.writeHead(r.status, h);
  res.end(Buffer.from(await r.arrayBuffer()));
}
const ctx = request => ({request, env, params: {}, data: {}, waitUntil() {}, next: async () => new Response('', {status: 404})});

// (req, res, url) → true, wenn beantwortet
const routen = [
  async (req, res, url) => {
    if (url.pathname !== '/api/einstellungen') return false;
    if (verzoegerung) await new Promise(r => setTimeout(r, verzoegerung));
    await zurueck(res, await oeffentlich(ctx(await alsRequest(req, url))));
    return true;
  },
  async (req, res, url) => {
    if (url.pathname !== '/api/admin/einstellungen') return false;
    await zurueck(res, await admin(ctx(await alsRequest(req, url))));
    return true;
  },
  async (req, res, url) => {
    if (url.pathname === '/__test/token') {
      res.writeHead(200, {'Content-Type': 'text/plain'}).end(await testToken(schluessel, url.searchParams.get('email') || ''));
    } else if (url.pathname === '/__test/kv') {
      if (req.method === 'PUT') { roh = String(await koerper(req)); res.writeHead(204).end(); }
      else if (req.method === 'DELETE') { roh = null; res.writeHead(204).end(); }
      else res.writeHead(200, {'Content-Type': 'application/json'}).end(roh === null ? 'null' : roh);
    } else if (url.pathname === '/__test/verzoegerung') {
      verzoegerung = Math.max(0, Number(url.searchParams.get('ms')) || 0);
      res.writeHead(204).end();
    } else return false;
    return true;
  },
];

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

export async function starte() {
  schluessel = await macheSchluessel('k1');
  admin = macheAdmin({holeJwks: async () => ({keys: [schluessel.jwk]})});
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://' + (req.headers.host || '127.0.0.1:' + PORT));
    try {
      for (const r of routen) if (await r(req, res, url)) return;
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
