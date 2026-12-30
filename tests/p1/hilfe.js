// Gemeinsame Test-Hilfen für Paket 1: Seite mit echten Daten öffnen (Harness h7), Speicher vorbelegen, Ergebnis melden.
process.env.EXPORT = process.env.EXPORT || 'live-export-neu';
const {oeffnen} = require('/tmp/claude-0/s/621507983099/scratchpad/test7/h7.js');
let fehler = 0;
function ok(name, bed, detail) {
  if (bed) console.log('OK ' + name);
  else { fehler++; console.log('FAIL ' + name + ': ' + detail); }
}
// Öffnet die Seite. lokal: Inhalt für localStorage 'anlageEinst'; kontoDoc: Konto-Einstellungen, die konto() liest.
// Beides wird vor dem Laden der Seite gesetzt (einmal öffnen, dann neu laden mit vorbelegtem Speicher).
async function seite(opts = {}, {lokal, kontoDoc} = {}) {
  const s = await oeffnen(opts);
  if (lokal !== undefined || kontoDoc) {
    await s.ctx.addInitScript(({lokal, kontoDoc}) => {
      if (lokal !== undefined && !sessionStorage.getItem('__p1')) {
        localStorage.setItem('anlageEinst', JSON.stringify(lokal));
        sessionStorage.setItem('__p1', '1');
      }
      if (kontoDoc && window.claude) {
        const use0 = window.claude.use;
        window.claude.use = async n => {
          const x = await use0(n);
          if (n !== 'db' || !x) return x;
          return {...x, doc: p => {
            const d = x.doc(p);
            if (!/^data\/users\/[^/]+\/einstellungen$/.test(p)) return d;
            const k = () => JSON.parse(JSON.stringify(kontoDoc));
            return {...d, get: () => new Promise(r => setTimeout(() => r({id: 'einstellungen', exists: true, data: k, get: f => k()[f], metadata: {}}), 300))};
          }};
        };
      }
    }, {lokal, kontoDoc});
    await s.page.reload();
    await s.page.waitForTimeout(opts.warte || 1800);
  }
  s.zu = async (name) => {
    const schlimm = s.log.filter(l => l.startsWith('PAGEERROR') || l.startsWith('CRASH'));
    if (schlimm.length) ok(name + '_ohne_fehler', false, schlimm.join(' | ').slice(0, 600));
    await s.browser.close();
  };
  return s;
}
// Kürzel eines Logos aus seinem HTML: „fa-bmw“ aus einem Paket oder der Dateiname ohne Ordner und Endung; '' wenn keins da ist
const datei = h => { const m = /logos\/([\w-]+)\.webp|class="(fa-[a-z0-9]+)"/.exec(h || ''); return m ? m[1] || m[2] : ''; };
// alle Logos in einem Bereich wirklich laden (einzelne Dateien laden sonst erst beim Hinscrollen) und kaputte melden
const kaputt = (p, wo) => p.evaluate(async wo => {
  const pruefe = async b => {
    if (b.tagName === 'IMG') { b.loading = 'eager'; await b.decode().catch(() => {}); return b.naturalWidth ? null : b.getAttribute('src'); }
    // aus einem Paket: Hintergrundbild, das mit der CSS-Datei ankommt
    let u = '';
    for (let n = 0; n < 60 && !u; n++) { u = /^url\("(data:image\/webp;base64,[^"]+)"\)$/.exec(getComputedStyle(b).backgroundImage)?.[1] || ''; if (!u) await new Promise(r => setTimeout(r, 50)); }
    const i = new Image(), r = b.getBoundingClientRect();
    i.src = u;
    await i.decode().catch(() => {});
    return i.naturalWidth && (!b.offsetParent || (r.width >= 16 && r.height >= 12)) ? null : `${b.className || '(ohne Klasse)'} ${i.naturalWidth} px, Kasten ${Math.round(r.width)}x${Math.round(r.height)}`;
  };
  return (await Promise.all([...document.querySelectorAll(wo + ' .logo :is(img, i)')].map(pruefe))).filter(Boolean);
}, wo);
// Texte, die nie auf der Seite stehen dürfen: Programmreste und leere Beträge
const SCHLIMM = /undefined|\bNaN\b|\bnull\b|\[object|Infinity|\$\{|–\s*€/;
// Fakten für den Vergleich: prüft in der Seite jedes Produkt eines Bereichs (alle = {tg: [ids], fd: [isins] …}) auf Vollständigkeit und saubere Texte
const faktenPruefen = (p, alle) => p.evaluate(({alle, schlimm}) => {
  const S = new RegExp(schlimm), NAME = {tg: 'tgVgl', fg: 'fgVgl', bs: 'bsvVgl', fd: 'fdVgl', aa: 'aaVgl', em: 'emVgl', an: 'anVgl', ak: 'akVgl', kr: 'krVgl', av: 'avVgl', vs: 'vsVgl'};
  const FRAGEN = ['zusage', 'sicher', 'frei', 'kosten', 'steuer'], ARTEN = ['fest', 'offen', 'max', 'rueck', 'annahme'], out = {};
  const text = (v, n) => typeof v === 'string' && v.trim() === v && v.length > 0 && v.length <= n && !S.test(v) && !/ {2}|\.\.(?!\.)| [.,;:!?](?!\d)|,,/.test(v);
  for (const [a, L] of Object.entries(alle)) {
    const f = window.anlage[NAME[a]], o = out[a] = {n: L.length, da: 0, fehlt: 0, laedt: 0, fehler: []};
    const nein = (id, w, x) => { if (o.fehler.length < 6) o.fehler.push(`${id}: ${w} ${JSON.stringify(x) ?? ''}`.slice(0, 260)); else o.mehr = (o.mehr || 0) + 1; };
    if (typeof f !== 'function') { o.fehler.push('Funktion fehlt'); continue; }
    for (const id of L) for (const [A, J] of [[10000, 5], [500, 1], [250000, 10], [10000, 3], [10000, 40]]) {
      let x; try { x = f(id, {A, J}); } catch (e) { nein(id, 'wirft', String(e)); break; }
      if (x === undefined) { o.laedt++; break; }
      if (x === null) { o.fehlt++; break; }
      if (A === 10000 && J === 5) o.da++;
      for (const [k, n] of [['name', 120], ['kurz', 60], ['art', 70]]) if (!text(x[k], n)) nein(id, k, x[k]);
      if (!text(x.zahl?.v, 24) || !text(x.zahl?.t, 40)) nein(id, 'zahl', x.zahl);
      if (!/class="logo|class="[^"]*\blogo\b/.test(x.logo?.('lg-vk') || '')) nein(id, 'logo', x.logo?.('lg-vk'));
      if (typeof x.zeig !== 'function') nein(id, 'zeig', '');
      for (const q of FRAGEN) if (!Array.isArray(x.fragen?.[q]) || !text(x.fragen[q][0], 48) || !text(x.fragen[q][1], 620)) nein(id, 'frage ' + q, x.fragen?.[q]);
      if (!Array.isArray(x.warn) || !x.warn.every(w => text(w, 300))) nein(id, 'warn', x.warn);
      if (!Array.isArray(x.daten) || !x.daten.length || !x.daten.every(z => z.length === 2 && text(z[0], 40) && text(z[1], 200))) nein(id, 'daten', x.daten);
      if (x.ertrag === null) { if (!text(x.warum, 300)) nein(id, 'warum', x.warum); }
      else if (!Number.isFinite(x.ertrag?.summe) || !(x.ertrag.jahre > 0) || !ARTEN.includes(x.ertrag.art) || !text(x.ertrag.wie, 170) || typeof x.ertrag.steuer !== 'object') nein(id, 'ertrag', x.ertrag);
      if (/sieger|empfehl|beste wahl|top-angebot/i.test(JSON.stringify([x.fragen, x.warn, x.warum]))) nein(id, 'wertend', '');
    }
  }
  return out;
}, {alle, schlimm: SCHLIMM.source});
const ende = () => { console.log(fehler ? `${fehler} Fehler` : 'alle OK'); process.exit(fehler ? 1 : 0); };
module.exports = {seite, ok, ende, datei, kaputt, faktenPruefen, SCHLIMM};
