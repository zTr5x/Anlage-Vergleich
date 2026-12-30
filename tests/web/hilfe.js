// Gemeinsame Hilfen für die Browser-Tests der öffentlichen Seite (seite.pw.js, admin.pw.js):
// Fixture bauen, Testserver starten, Seite öffnen, Prüfungen melden. Jede Seite wird auf Seitenfehler,
// Verstöße gegen die Content-Security-Policy und Anfragen an fremde Rechner überwacht.
const {chromium} = require('playwright');
const {spawn, execFileSync} = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path'), net = require('net');

const REPO = path.join(__dirname, '..', '..');
const STAND = path.join(REPO, 'tests', 'web', 'fixture', 'stand');
let fehler = 0, tmp = null, server = null, browser = null, basis = '';

function melde(name, gut, detail) {
  if (gut) console.log('OK ' + name);
  else { fehler++; console.log('FAIL ' + name + ': ' + String(detail || '').slice(0, 800)); }
}

// Baut die Fixture mit web/bauen.py in einen frischen Ordner und gibt den public-Ordner zurück.
function bauen(stand = STAND) {
  tmp = tmp || fs.mkdtempSync(path.join(os.tmpdir(), 'web-test-'));
  const pub = path.join(tmp, 'public');
  execFileSync('python3', ['-I', path.join(REPO, 'web', 'bauen.py'), '--stand', stand, '--aus', pub], {stdio: 'pipe'});
  return pub;
}

const freierPort = () => new Promise((ok, nein) => {
  const s = net.createServer();
  s.once('error', nein);
  s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => ok(p)); });
});

// Startet tests/web/server.mjs für den gebauten Ordner; gibt die Basis-Adresse zurück.
async function starten(pub) {
  const port = await freierPort();
  server = spawn(process.execPath, [path.join(__dirname, 'server.mjs'), '--public', pub, '--port', String(port)], {stdio: ['ignore', 'pipe', 'inherit']});
  await new Promise((ok, nein) => {
    const t = setTimeout(() => nein(new Error('Testserver startet nicht')), 10000);
    server.stdout.on('data', d => { if (String(d).includes('bereit')) { clearTimeout(t); ok(); } });
    server.once('exit', c => nein(new Error('Testserver beendet: ' + c)));
  });
  basis = 'http://127.0.0.1:' + port;
  return basis;
}

// Öffnet eine Seite in einem frischen Kontext. opts: pfad, w, h, kopf (zusätzliche Kopfzeilen), init (Funktion für addInitScript), initArg
async function oeffnen(opts = {}) {
  browser = browser || await chromium.launch();
  const ctx = await browser.newContext({viewport: {width: opts.w || 1280, height: opts.h || 900}, locale: 'de-DE',
    extraHTTPHeaders: opts.kopf || {}});
  if (opts.init) await ctx.addInitScript(opts.init, opts.initArg);
  const log = [], fremd = [];
  ctx.on('request', r => { const u = new URL(r.url()); if (!['127.0.0.1'].includes(u.hostname) && !u.protocol.startsWith('data')) fremd.push(r.url()); });
  const page = await ctx.newPage();
  page.on('pageerror', e => log.push('PAGEERROR ' + (e.stack || e.message)));
  page.on('console', m => { const t = m.text(); if (/Content Security Policy/i.test(t)) log.push('CSP ' + t); });
  page.on('dialog', d => { log.push('DIALOG ' + d.message()); d.dismiss().catch(() => {}); });
  if (opts.pfad !== null) await page.goto(basis + (opts.pfad || '/'), {waitUntil: 'load'});
  const s = {page, ctx, log, fremd};
  // schließt den Kontext und meldet Seitenfehler, CSP-Verstöße und fremde Anfragen dieses Kontexts
  s.zu = async name => {
    const schlimm = log.filter(l => /^(PAGEERROR|CSP|DIALOG)/.test(l));
    if (schlimm.length) melde(name + '_ohne_fehler', false, schlimm.join(' | '));
    if (fremd.length) melde(name + '_nur_eigene_anfragen', false, [...new Set(fremd)].join(' '));
    // Anfragen, die ein Test umleitet, können noch unterwegs sein: Sie dürfen beim Schließen nichts mehr melden
    await page.unrouteAll({behavior: 'ignoreErrors'});
    await ctx.close();
  };
  return s;
}

// Führt eine Prüfung aus; eine Ausnahme zählt als FAIL.
async function pruefe(name, fn) {
  try { const r = await fn(); if (r !== undefined) melde(name, r === true, r); }
  catch (e) { melde(name, false, e && e.message || e); }
}

async function ende() {
  try { if (browser) await browser.close(); } catch {}
  if (server) server.kill();
  if (tmp) fs.rmSync(tmp, {recursive: true, force: true});
  console.log(fehler ? `${fehler} Fehler` : 'alle OK');
  process.exit(fehler ? 1 : 0);
}

module.exports = {REPO, STAND, bauen, starten, oeffnen, pruefe, melde, ende, basisUrl: () => basis};
