/* Anlage-Vergleich: Darlehen-Vergleich (#darlehen, #ratenkredit, #baufinanzierung).
   Ratenkredite (Verbraucherdarlehen) und Baufinanzierungen (Immobiliendarlehen) aus darlehen/liste (Quelle: biallo.de).
   Rechnet Monatsrate, Zinskosten und Restschuld und zeigt, wie flexibel ein Kredit ist (Sondertilgung, Ratenpause,
   Tilgungswechsel). Der Darlehensfinder fragt Zweck, Betrag und Monatsrate ab und stellt die drei besten Angebote nebeneinander. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const ok = v => typeof v === 'number' && isFinite(v);
const NB = '\u00a0';
const NF = new Map();
const nf = (d, min = d) => { const k = d + '/' + min; let f = NF.get(k); if (!f) NF.set(k, f = new Intl.NumberFormat('de-DE', {minimumFractionDigits: min, maximumFractionDigits: d})); return f; };
const pz = (v, d = 2) => ok(v) ? nf(d).format(v) + NB + '%' : '–';
const pzk = v => ok(v) ? nf(2, 0).format(v) + NB + '%' : '–';
const eur0 = v => ok(v) ? nf(0).format(Math.round(v)) + NB + '€' : '–';
const eur2 = v => ok(v) ? nf(2).format(v) + NB + '€' : '–';
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9&]+/g, ' ').trim();
const normB = s => String(s || '').toLowerCase().replace(/[^a-z0-9äöüß]+/g, '');
const D = () => window.anlage || (window.anlage = {});
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const bewegt = () => !matchMedia('(prefers-reduced-motion: reduce)').matches && document.documentElement.dataset.bewegung !== 'aus';
const okUrl = u => typeof u === 'string' && /^https:\/\/[^\s"'<>]+$/.test(u) ? u : null;
const gross = s => s ? s[0].toUpperCase() + s.slice(1) : '';
const NEIN = /^\s*(nein|keine?|nicht möglich|-)\s*\.?\s*$/i;

/* ---------- Auswahl ---------- */
const RK_LZ = [[12, '1 Jahr', '1 J.'], [24, '2 Jahre', '2 J.'], [36, '3 Jahre', '3 J.'], [48, '4 Jahre', '4 J.'], [60, '5 Jahre', '5 J.'], [84, '7 Jahre', '7 J.'], [120, '10 Jahre', '10 J.']];
const FI_LZ = [12, 24, 36, 48, 60, 72, 84, 96, 108, 120];  // Finder: kürzeste Laufzeit, deren Rate ins Budget passt
const BIND = [5, 10, 15, 20];
const TILG = [1, 1.5, 2, 2.5, 3, 4, 5];
const BEL = [60, 80, 90, 100];
const BON = [['mitte', 'Durchschnittlich (Zwei-Drittel-Zins)'], ['gut', 'Sehr gut (niedrigster Zins)'], ['schwach', 'Eher schwach (höchster Zins)']];
const RK_SORT = [['zins', 'Niedrigste Kosten zuerst'], ['bis', 'Niedrigster Höchstzins zuerst'], ['test', 'Beste Bewertung bei biallo.de'], ['name', 'Bank (A–Z)']];
const BF_SORT = [['zins', 'Niedrigster Zins zuerst'], ['rate', 'Niedrigste Monatsrate zuerst'], ['test', 'Beste Bewertung bei biallo.de'], ['name', 'Bank (A–Z)']];
const NK = 0.055, MAKLER = 0.0357;  // Kaufnebenkosten in Bayern: Grunderwerbsteuer 3,5 %, Notar und Grundbuch rund 2 %; Makler 3,57 %
const ZWECK = [
  ['auto', 'Auto', 'Neu- oder Gebrauchtwagen', '<path d="M5 16.5 7.4 11a2.5 2.5 0 0 1 2.3-1.5h8.6a2.5 2.5 0 0 1 2.3 1.5l2.4 5.5"/><rect x="3.5" y="16" width="21" height="5.5" rx="2"/><path d="M7 21.5v2M21 21.5v2"/><circle cx="8.5" cy="18.8" r=".9"/><circle cx="19.5" cy="18.8" r=".9"/>'],
  ['anschaffung', 'Anschaffung', 'Möbel, Technik, Reise', '<path d="M4.5 9.5h19l-1.6 13a2 2 0 0 1-2 1.8H8.1a2 2 0 0 1-2-1.8z"/><path d="M10 12.5V8a4 4 0 0 1 8 0v4.5"/>'],
  ['umschuldung', 'Umschuldung', 'Teure Kredite ablösen', '<path d="M5 10h16l-4-4"/><path d="M23 18H7l4 4"/>'],
  ['modern', 'Modernisieren', 'Umbau, Heizung, Bad', '<rect x="5" y="4.5" width="15" height="6" rx="1.5"/><path d="M20 7.5h2.5v6H13v3"/><rect x="11.5" y="16.5" width="3" height="7" rx="1"/>'],
  ['immobilie', 'Immobilie kaufen', 'Haus oder Wohnung', '<path d="M4 13 14 4.5 24 13"/><path d="M6.5 11v12.5h15V11"/><path d="M11.5 23.5v-6.5h5v6.5"/>'],
  ['frei', 'Freie Verwendung', 'Ohne festen Zweck', '<ellipse cx="11" cy="9" rx="6.5" ry="3"/><path d="M4.5 9v4c0 1.7 2.9 3 6.5 3s6.5-1.3 6.5-3V9"/><path d="M10.6 18.6c.3 1.6 3.1 2.9 6.4 2.9 3.6 0 6.5-1.3 6.5-3v-4c0-1.5-2.3-2.7-5.3-3"/>']];
const ZWECK_NAME = Object.fromEntries(ZWECK.map(z => [z[0], z[1]]));
const ZWECK_HINWEIS = {
  auto: 'Viele Banken haben für Autos einen eigenen Autokredit, der etwas günstiger sein kann. Die Ratenkredite hier sind frei verwendbar.',
  anschaffung: 'Ein Ratenkredit ist meist deutlich günstiger als der Dispokredit deines Girokontos.',
  umschuldung: 'Löst du einen alten Ratenkredit vorzeitig ab, darf die Bank höchstens 1 % der Restschuld als Vorfälligkeitsentschädigung verlangen, bei weniger als einem Jahr Restlaufzeit 0,5 %.',
  modern: 'Für größere Umbauten und neue Heizungen gibt es auch Förderkredite der KfW, frag deine Bank danach.',
  frei: 'Die Ratenkredite hier sind frei verwendbar, die Bank fragt nicht nach dem Zweck.'};
const WICHTIG_RK = [['pause', 'Ratenpause möglich'], ['sonder', 'Kostenlos sondertilgen'], ['fest', 'Zins nicht von der Bonität abhängig']];
const WICHTIG_BF = [['sonder', 'Kostenlos sondertilgen'], ['wechsel', 'Tilgung kostenlos ändern'], ['bayern', 'Bank aus Bayern'], ['ohnev', 'Ohne Vermittler']];
const SKEY = 'darlehenRechner';

/* ---------- Banken ---------- */
// Banken, die es auch im Tagesgeld-Vergleich gibt (Name bei biallo.de → Angebot dort): Logo und Website von dort
const TG = {dkbdeutschekreditbank: 'dkb', ing: 'ing', openbankdeutschland: 'openbank', postbank: 'postbank', targobank: 'targobank', bankofscotland: 'bank-of-scotland', hypovereinsbank: 'hvb'};
const tgId = a => TG[normB(a.bank)] || '';
function web(a) {
  const id = tgId(a);
  if (!id || !D().tgAngebote) return null;
  const u = okUrl(D().tgAngebote().find(x => x.id === id)?.web);
  if (!u) return null;
  try { return new URL(u).origin + '/'; } catch { return null; }
}
function zurBank(a) {
  const w = web(a), t = testLink(a);
  const tl = t ? `<a href="${esc(t)}" target="_blank" rel="noopener">Test bei biallo.de ›</a>` : '';
  return w ? `<a href="${esc(w)}" target="_blank" rel="noopener">Zur Bank ›</a>` : tl;
}
function bankLink(a, w) {
  return w ? `<a href="${esc(w)}" target="_blank" rel="noopener">Zur Website der Bank ›</a>` : '';
}
// „Zu meinen Anlagen“: Kredite stehen dort mit Restschuld
function merkRk(r) {
  const M = window.anlageMeine, a = r.a;
  return M && !r.weg ? M.merkKnopf({art: 'kredit', key: 'rk:' + a.id + ':' + r.n, name: a.bank + ' Ratenkredit', anbieter: a.bank, tgid: tgId(a), zins: r.soll, monate: r.n, rate: r.rate, betrag: r.B, route: '#ratenkredit'}) : '';
}
function merkBf(r) {
  const M = window.anlageMeine, a = r.a;
  return M ? M.merkKnopf({art: 'kredit', key: 'bf:' + a.id + ':' + r.j + ':' + r.bel, name: a.bank + ' Baufinanzierung', anbieter: a.bank, tgid: tgId(a), zins: r.soll,
    monate: isFinite(r.voll) && r.voll > 0 ? Math.min(600, Math.ceil(r.voll)) : 600, rate: r.rate, betrag: r.d, route: '#baufinanzierung'}) : '';
}
const testLink = a => typeof a.testLink === 'string' && /^https:\/\/www\.biallo\.de\/[^\s"'<>]*$/.test(a.testLink) ? a.testLink : null;
function logo(a, cls) {
  if (D().tgLogo) return D().tgLogo({id: tgId(a), bank: a.bank}, cls);
  return `<span class="logo mono ${cls}" aria-hidden="true">${esc(String(a.bank).slice(0, 2).toUpperCase())}</span>`;
}
const BAYERN = /hypovereinsbank|sparda-bank (münchen|nürnberg|ostbayern)|\bsparkasse|raiffeisen|volksbank|vr[ -]bank|psd bank (nürnberg|münchen)|bayer|münchen|nürnberg|augsburg|regensburg|würzburg|oberpfalz|allgäu|franken/i;
const gruppe = a => a.vermittler ? 'vermittler' : BAYERN.test(a.bank) ? 'bayern' : 'bund';
const GRUPPE = {bayern: 'Bank aus Bayern', vermittler: 'Vermittler', bund: 'Bundesweit'};

/* ---------- Zustand ---------- */
const S = {doc: null, da: false, fehler: '', tab: 'rk', gebaut: false, offen: new Set(), fiZu: false,
  rk: {betrag: 10000, lz: 36, bon: 'mitte', sort: 'zins', pause: false, sonder: false, fest: false},
  bf: {preis: 400000, ek: 100000, makler: false, bind: 10, tilg: 2, ort: '80331', sort: 'zins', ohnev: false, bayern: false, sonder: false},
  fi: {zweck: '', betrag: 10000, rate: 300, preis: 400000, ek: 100000, budget: 1600, bind: 10, w: []}};
const zahlIn = (v, lo, hi) => ok(v) && v >= lo && v <= hi;
try {
  const x = JSON.parse(localStorage.getItem(SKEY) || 'null');
  if (x && typeof x === 'object') {
    if (x.tab === 'rk' || x.tab === 'bf') S.tab = x.tab;
    S.fiZu = x.fiZu === true;
    const r = x.rk || {}, b = x.bf || {}, f = x.fi || {};
    if (zahlIn(r.betrag, 1, 1e7)) S.rk.betrag = r.betrag;
    if (RK_LZ.some(l => l[0] === r.lz)) S.rk.lz = r.lz;
    if (BON.some(z => z[0] === r.bon)) S.rk.bon = r.bon;
    if (RK_SORT.some(z => z[0] === r.sort)) S.rk.sort = r.sort;
    for (const k of ['pause', 'sonder', 'fest']) S.rk[k] = r[k] === true;
    if (zahlIn(b.preis, 1, 1e8)) S.bf.preis = b.preis;
    if (zahlIn(b.ek, 0, 1e8)) S.bf.ek = b.ek;
    S.bf.makler = b.makler === true;
    if (BIND.includes(b.bind)) S.bf.bind = b.bind;
    if (TILG.includes(b.tilg)) S.bf.tilg = b.tilg;
    if (/^\d{5}$/.test(b.ort || '')) S.bf.ort = b.ort;
    if (BF_SORT.some(z => z[0] === b.sort)) S.bf.sort = b.sort;
    for (const k of ['ohnev', 'bayern', 'sonder']) S.bf[k] = b[k] === true;
    if (ZWECK.some(z => z[0] === f.zweck)) S.fi.zweck = f.zweck;
    for (const [k, hi] of [['betrag', 1e7], ['rate', 1e6], ['preis', 1e8], ['ek', 1e8], ['budget', 1e6]]) if (zahlIn(f[k], 0, hi)) S.fi[k] = f[k];
    if (BIND.includes(f.bind)) S.fi.bind = f.bind;
    if (Array.isArray(f.w)) S.fi.w = f.w.filter(w => typeof w === 'string' && w.length < 12).slice(0, 6);
  }
} catch {}
const speichern = () => { try { localStorage.setItem(SKEY, JSON.stringify({tab: S.tab, fiZu: S.fiZu, rk: S.rk, bf: S.bf, fi: S.fi})); } catch {} };
Object.assign(window.anlageGeld ||= {}, {
  rkbetrag: {min: 1000, max: 100000, chips: [3000, 5000, 10000, 20000, 50000]},
  bfpreis: {min: 50000, max: 2e6, chips: [250000, 400000, 600000, 800000]},
  bfek: {max: 1e6, chips: [30000, 60000, 100000, 200000]},
  dfbetrag: {min: 1000, max: 100000, chips: [3000, 5000, 10000, 20000, 50000]},
  dfrate: {max: 3000, chips: [100, 200, 300, 500, 800]},
  dfpreis: {min: 50000, max: 2e6, chips: [250000, 400000, 600000, 800000]},
  dfek: {max: 1e6, chips: [30000, 60000, 100000, 200000]},
  dfbudget: {max: 6000, chips: [800, 1200, 1600, 2000, 2500]}});

/* ---------- Texte ---------- */
function dauer(m, dativ) {
  if (m < 12 || m % 12) return m + NB + (m === 1 ? 'Monat' : dativ ? 'Monaten' : 'Monate');
  const j = m / 12;
  return j + NB + (j === 1 ? 'Jahr' : dativ ? 'Jahren' : 'Jahre');
}
const jahre = (j, dativ) => nf(1, 0).format(j) + NB + (j === 1 ? 'Jahr' : dativ ? 'Jahren' : 'Jahre');
function datumText(iso) {
  const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(iso || ''));
  return m ? `${+m[3]}. ${MONATE[+m[2] - 1]} ${m[1]}` : '';
}
const sonderFrei = a => !!a.sondertilgung && (/kosten(frei|los)|ohne vorfällig/i.test([a.sonder, a.info, a.kuend].filter(Boolean).join(' ')) || (typeof a.vfe === 'string' && NEIN.test(a.vfe)));
const pauseText = a => a.pause && !NEIN.test(a.pause) ? (/^individuell$/i.test(a.pause.trim()) ? 'individuell vereinbar' : a.pause) : a.ratenpause ? 'möglich' : null;
const neinText = v => typeof v === 'string' && v ? (NEIN.test(v) ? 'keine' : v) : null;
const bfSonderFrei = a => /kosten(frei|los)/i.test([a.sonder, ...(a.merkmale || [])].join(' '));
const bfWechselFrei = a => /kosten(frei|los)/i.test(a.wechsel || '');
const kurzBereit = s => { const m = /ab\s*(\d+)\.\s*Monat/i.exec(s || ''); return m ? `Bereitstellungszins ab ${m[1]}. Monat` : ''; };
const kurzSonder = s => { const m = /(\d+(?:[,.]\d+)?)\s*%\s*(?:p\.?\s*a\.?\s*)?kosten(?:frei|los)/i.exec(s || ''); return m ? `${m[1].replace('.', ',')} % im Jahr kostenlos sondertilgen` : ''; };

/* ---------- Rechnung ---------- */
const sollAusEff = eff => (Math.pow(1 + eff / 100, 1 / 12) - 1) * 1200;  // Monatszins aus dem effektiven Jahreszins
const annuitaet = (B, soll, n) => { const i = soll / 1200; return i > 0 ? B * i / (1 - Math.pow(1 + i, -n)) : B / n; };
const r2 = v => Math.round(v * 100) / 100;
const raten = () => S.doc?.raten || [];
const bau = () => S.doc?.bau || [];

// Zins für Betrag und Laufzeit: Betragsstufe darunter, sonst die nächste Laufzeit oder die Zinstabelle der Bank
function rkZins(a, B, n) {
  const bs = Object.keys(a.z).map(Number).sort((x, y) => x - y);
  if (!bs.length) return null;
  let b = bs[0];
  for (const k of bs) if (k <= B) b = k;
  const t = a.z[b];
  let z = t[n];
  if (!z) {
    const ms = Object.keys(t).map(Number).sort((x, y) => Math.abs(x - n) - Math.abs(y - n) || x - y);
    const nah = ms.length ? t[ms[0]] : null, s = a.soll?.[n];
    z = s && ok(s[1]) ? [s[1], nah?.[1] ?? null, nah?.[2] ?? null] : nah;
  }
  return z && ok(z[0]) ? {eff: z[0], von: ok(z[1]) ? Math.min(z[1], z[0]) : null, bis: ok(z[2]) ? Math.max(z[2], z[0]) : null, b} : null;
}
function rkRechne(a, B, n, bon = 'mitte') {
  const z = rkZins(a, B, n);
  if (!z) return null;
  const eff = bon === 'gut' && z.von != null ? z.von : bon === 'schwach' && z.bis != null ? z.bis : z.eff;
  const kost = e => { const rate = r2(annuitaet(B, sollAusEff(e), n)); return r2(rate * n - B); };
  const soll = sollAusEff(eff), rate = r2(annuitaet(B, soll, n));
  const r = {a, B, n, bon, eff, eff23: z.eff, von: z.von, bis: z.bis, b: z.b, soll, rate, gesamt: r2(rate * n)};
  r.kosten = r2(r.gesamt - B);
  r.kVon = z.von != null ? kost(z.von) : r.kosten;
  r.kBis = z.bis != null ? kost(z.bis) : r.kosten;
  r.rVon = z.von != null ? r2(annuitaet(B, sollAusEff(z.von), n)) : null;
  r.rBis = z.bis != null ? r2(annuitaet(B, sollAusEff(z.bis), n)) : null;
  r.unklar = bon === 'schwach' && a.bonitaet && z.bis == null;  // Höchstzins nicht veröffentlicht
  if (ok(a.min) && B < a.min) r.weg = 'min';
  else if (ok(a.max) && B > a.max) r.weg = 'max';
  else if (ok(a.lzMin) && n < a.lzMin) r.weg = 'lzmin';
  else if (ok(a.lzMax) && n > a.lzMax) r.weg = 'lzmax';
  return r;
}
const wegText = r => r.weg === 'min' ? 'erst ab ' + eur0(r.a.min) : r.weg === 'max' ? 'höchstens ' + eur0(r.a.max)
  : r.weg === 'lzmin' ? 'erst ab ' + dauer(r.a.lzMin) : r.weg === 'lzmax' ? 'höchstens ' + dauer(r.a.lzMax) : '';
function rkPasst(a) {
  if (S.rk.pause && !a.ratenpause) return false;
  if (S.rk.sonder && !sonderFrei(a)) return false;
  if (S.rk.fest && a.bonitaet) return false;
  return true;
}
const RK_SORTF = {
  zins: (x, y) => (x.unklar - y.unklar) || x.kosten - y.kosten || x.a.bank.localeCompare(y.a.bank, 'de'),
  bis: (x, y) => ((x.bis == null && x.a.bonitaet) - (y.bis == null && y.a.bonitaet)) || (x.bis ?? x.eff23) - (y.bis ?? y.eff23) || x.kosten - y.kosten,
  test: (x, y) => (y.a.test || 0) - (x.a.test || 0) || x.kosten - y.kosten,
  name: (x, y) => x.a.bank.localeCompare(y.a.bank, 'de') || x.kosten - y.kosten,
};

// Baufinanzierung: Darlehen aus Kaufpreis, Nebenkosten und Eigenkapital
function bfDarlehen(preis, ek, makler) {
  const nk = r2(preis * (NK + (makler ? MAKLER : 0)));
  const d = Math.max(0, preis + nk - ek);
  const bel = preis > 0 ? d / preis * 100 : 0;
  return {preis, ek, nk, d, bel, stufe: BEL.find(b => bel <= b + 0.5) ?? null};
}
function bfRechne(a, d, j, bel, tilg) {
  const z = a.z?.[j]?.[bel];
  if (!Array.isArray(z) || !ok(z[0]) || !ok(z[1])) return null;
  const [soll, eff] = z, n = j * 12, i = soll / 1200;
  const rate = r2(d * (soll + tilg) / 1200);
  const f = Math.pow(1 + i, n);
  let rest = d * f - rate * (f - 1) / i, zinsen;
  const voll = rate > d * i ? -Math.log(1 - d * i / rate) / Math.log(1 + i) : Infinity;  // Monate bis schuldenfrei
  if (rest <= 0) { rest = 0; zinsen = rate * voll - d; } else zinsen = rate * n - (d - rest);
  return {a, d, j, bel, tilg, soll, eff, rate, rest: r2(rest), zinsen: r2(zinsen), voll};
}
function bfPasst(a, ohne) {
  if (!a.plz.includes(S.bf.ort)) return false;
  if (ohne !== 'filter') {
    if (S.bf.ohnev && a.vermittler) return false;
    if (S.bf.bayern && gruppe(a) !== 'bayern') return false;
    if (S.bf.sonder && !bfSonderFrei(a)) return false;
  }
  return true;
}
const BF_SORTF = {
  zins: (x, y) => x.eff - y.eff || x.rate - y.rate || x.a.bank.localeCompare(y.a.bank, 'de'),
  rate: (x, y) => x.rate - y.rate || x.eff - y.eff,
  test: (x, y) => (y.a.test || 0) - (x.a.test || 0) || x.eff - y.eff,
  name: (x, y) => x.a.bank.localeCompare(y.a.bank, 'de') || x.eff - y.eff,
};
const bfOrte = () => Object.entries(S.doc?.orte || {});

/* ---------- Bausteine ---------- */
const fmt = v => v == null ? '' : nf(0).format(Math.round(v));
const geld = el => { const s = String(el?.value || '').replace(/[^\d,]/g, '').replace(',', '.'); return s === '' ? null : Math.max(0, Number(s) || 0); };
const did = (art, id) => art + '-' + String(id).replace(/[^a-zA-Z0-9_-]/g, '_');
function fk(cls, b, s) { return `<span class="fk ${cls}"><b>${b}</b><span>${s}</span></span>`; }
const dl = rows => rows.filter(r => r && r[1] != null && r[1] !== '').map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
const CHEV = '<svg class="bsch" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7.5 5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const HAKEN = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8.5 3 3 6-7"/></svg>';
const STRICH = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 8h8"/></svg>';
const check = (ja, t) => `<li class="${ja ? 'ja' : 'nein'}">${ja ? HAKEN : STRICH}<span>${esc(t)}</span></li>`;
const seg = (name, liste, wert) => liste.map(([v, t, k]) => `<input type="radio" name="${name}" id="${name}-${String(v).replace('.', '_')}" value="${v}"${v === wert ? ' checked' : ''}><label for="${name}-${String(v).replace('.', '_')}">${k ? `<span class="fgl">${esc(t)}</span><span class="fgk" aria-hidden="true">${esc(k)}</span>` : esc(t)}</label>`).join('');

// Zahl zählt sanft zum neuen Wert
function zaehle(n, v, f) {
  if (!n) return;
  const alt = Number(n.dataset.v);
  n.dataset.v = v;
  cancelAnimationFrame(n._r);
  if (!bewegt() || !isFinite(alt) || alt === v) { n.textContent = f(v); return; }
  const t0 = performance.now();
  const schritt = t => { const k = Math.min(1, (t - t0) / 520), e = 1 - Math.pow(1 - k, 3); n.textContent = f(alt + (v - alt) * e); if (k < 1) n._r = requestAnimationFrame(schritt); };
  n._r = requestAnimationFrame(schritt);
}
function stats(box, liste) {
  if (box.children.length !== liste.length) box.innerHTML = liste.map(() => '<div class="stat"><b></b><span></span></div>').join('');
  liste.forEach(([v, l, f], i) => { const s = box.children[i]; if (ok(v)) zaehle(s.querySelector('b'), v, f); else s.querySelector('b').textContent = v ?? '–'; s.querySelector('span').textContent = l; });
}

/* ---------- Aufbau ---------- */
function bauen() {
  const el = $('dl-inhalt');
  if (!el || S.gebaut) return;
  S.gebaut = true;
  const f = S.fi;
  el.innerHTML = `
  <section class="wrap fisec dfsec" aria-labelledby="dfh">
    <div class="fibox dfbox" id="dfbox">
      <div class="fikopf">
        <div><p class="fikick">Darlehensfinder</p><h2 id="dfh">Welcher Kredit passt zu dir?</h2></div>
        <div class="fiknopf">
          <button type="button" class="rnd" id="dfreset" aria-label="Darlehensfinder zurücksetzen" title="Zurücksetzen"><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3.5 9a5.5 5.5 0 1 0 1.7-4"/><path d="M3.2 2.8v3.4h3.4"/></svg></button>
          <button type="button" class="rnd dfzu" id="dfzu" aria-expanded="true" aria-controls="dfinhalt" aria-label="Darlehensfinder einklappen" title="Einklappen"><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M4.5 11.5 9 7l4.5 4.5"/></svg></button>
        </div>
      </div>
      <p class="fizus" id="dfzus" hidden></p>
      <div id="dfinhalt">
        <p class="filead">Drei Fragen, und du siehst die drei besten Kredite für dich nebeneinander, mit Monatsrate, Kosten und allem, was flexibel ist.</p>
        <form class="fiform" id="dfform" novalidate>
          <fieldset class="fiq"><legend><span class="fin" aria-hidden="true">1</span>Wofür brauchst du das Geld?</legend>
            <div class="zk">${ZWECK.map(([v, t, s, svg]) => `<input type="radio" name="dfzweck" id="dfz-${v}" value="${v}"${v === f.zweck ? ' checked' : ''}><label for="dfz-${v}"><svg viewBox="0 0 28 28" aria-hidden="true">${svg}</svg><b>${esc(t)}</b><span>${esc(s)}</span></label>`).join('')}</div>
          </fieldset>
          <fieldset class="fiq" id="dfq-rk"><legend><span class="fin" aria-hidden="true">2</span>Wie viel brauchst du, und was kannst du im Monat zahlen?</legend>
            <div class="fibetr">
              <div class="ctl"><label for="dfbetrag">Kreditbetrag</label><div class="unit"><input type="text" id="dfbetrag" inputmode="numeric" autocomplete="off" value="${fmt(f.betrag)}"><span>€</span></div></div>
              <div class="ctl"><label for="dfrate">Höchstens im Monat</label><div class="unit"><input type="text" id="dfrate" inputmode="numeric" autocomplete="off" value="${fmt(f.rate)}"><span>€</span></div></div>
            </div>
          </fieldset>
          <fieldset class="fiq" id="dfq-bf" hidden><legend><span class="fin" aria-hidden="true">2</span>Was kostet die Immobilie, und was kannst du im Monat zahlen?</legend>
            <div class="fibetr dfbetr3">
              <div class="ctl"><label for="dfpreis">Kaufpreis</label><div class="unit"><input type="text" id="dfpreis" inputmode="numeric" autocomplete="off" value="${fmt(f.preis)}"><span>€</span></div></div>
              <div class="ctl"><label for="dfek">Eigenkapital</label><div class="unit"><input type="text" id="dfek" inputmode="numeric" autocomplete="off" value="${fmt(f.ek)}"><span>€</span></div></div>
              <div class="ctl"><label for="dfbudget">Höchstens im Monat</label><div class="unit"><input type="text" id="dfbudget" inputmode="numeric" autocomplete="off" value="${fmt(f.budget)}"><span>€</span></div></div>
            </div>
            <div class="ctl dfbindctl"><p class="dfl" id="dfbindl">Wie lange soll der Zins fest sein?</p>
              <div class="seg" role="radiogroup" aria-labelledby="dfbindl">${seg('dfbind', BIND.map(j => [j, j + ' Jahre']), f.bind)}</div>
            </div>
          </fieldset>
          <fieldset class="fiq"><legend><span class="fin" aria-hidden="true">3</span>Was ist dir wichtig?</legend>
            <div class="chips" id="dfwichtig"></div>
            <p class="fihint">Du kannst das leer lassen, dann zählt nur der Preis.</p>
          </fieldset>
        </form>
        <div class="fierg dferg" id="dferg"></div>
      </div>
      <p class="sr" id="dfstatus" aria-live="polite"></p>
    </div>
  </section>
  <section class="wrap dlwahl" aria-labelledby="dlvh">
    <h2 id="dlvh">Alle Angebote im Vergleich</h2>
    <div class="seg dltab" role="radiogroup" aria-labelledby="dlvh">
      <input type="radio" name="dltab" id="dlt-rk" value="rk"${S.tab === 'rk' ? ' checked' : ''}><label for="dlt-rk">Ratenkredit</label>
      <input type="radio" name="dltab" id="dlt-bf" value="bf"${S.tab === 'bf' ? ' checked' : ''}><label for="dlt-bf">Baufinanzierung</label>
    </div>
  </section>
  <div class="dlpanel" id="dl-rk"${S.tab === 'rk' ? '' : ' hidden'}>
    <section class="wrap" aria-label="Ratenkredit-Rechner">
      <div class="card">
        <form class="controls" id="rkform" autocomplete="off" novalidate>
          <div class="ctl"><label for="rkbetrag">Kreditbetrag</label><div class="unit"><input type="text" id="rkbetrag" inputmode="numeric" autocomplete="off" value="${fmt(S.rk.betrag)}"><span>€</span></div></div>
          <div class="ctl"><label for="rkbon">Deine Bonität</label><select id="rkbon">${BON.map(([v, t]) => `<option value="${v}"${v === S.rk.bon ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
          <fieldset class="ctl fglzctl"><legend>Laufzeit</legend><div class="seg fglz">${seg('rklz', RK_LZ, S.rk.lz)}</div></fieldset>
        </form>
        <div class="result" id="rkres" aria-live="polite">
          <div class="rlogo" id="rklogo"></div>
          <div class="kick"><span class="badge" id="rkbadge" hidden></span></div>
          <h2 id="rkbank" tabindex="-1">Kredite werden geladen …</h2>
          <p class="num dlnum" id="rknum">–</p>
          <p class="sub" id="rksub"></p>
          <div class="stats" id="rkstats"></div>
        </div>
        <div class="info" id="rkinfo"></div>
      </div>
    </section>
    <section class="wrap sec" aria-labelledby="rkch">
      <h2 id="rkch">Was dich der Kredit kostet</h2>
      <p class="lead2" id="rkcl">Zinsen über die ganze Laufzeit, je nach Bonität.</p>
      <div id="rkcmp"></div>
    </section>
    <section class="wrap sec bssec" aria-labelledby="rklh">
      <div class="lhead"><h2 id="rklh">Alle Ratenkredite</h2></div>
      <div class="filter">
        <div class="fgrid"><div class="ctl"><label for="rksort">Sortieren nach</label><select id="rksort">${RK_SORT.map(([v, t]) => `<option value="${v}"${v === S.rk.sort ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></div></div>
        <div class="checks">
          <label><input type="checkbox" id="rkpause"${S.rk.pause ? ' checked' : ''}> Ratenpause möglich</label>
          <label><input type="checkbox" id="rksonder"${S.rk.sonder ? ' checked' : ''}> Kostenlos sondertilgen</label>
          <label><input type="checkbox" id="rkfest"${S.rk.fest ? ' checked' : ''}> Zins nicht von der Bonität abhängig</label>
        </div>
      </div>
      <p class="fcount" id="rkcount" aria-live="polite"></p>
      <ol class="bsl dll" id="rkl"><li class="leer">Kredite werden geladen …</li></ol>
      <p class="cnote" id="rkweg"></p>
    </section>
  </div>
  <div class="dlpanel" id="dl-bf"${S.tab === 'bf' ? '' : ' hidden'}>
    <section class="wrap" aria-label="Baufinanzierungs-Rechner">
      <div class="card">
        <form class="controls" id="bfform" autocomplete="off" novalidate>
          <div class="ctl"><label for="bfpreis">Kaufpreis</label><div class="unit"><input type="text" id="bfpreis" inputmode="numeric" autocomplete="off" value="${fmt(S.bf.preis)}"><span>€</span></div></div>
          <div class="ctl"><label for="bfek">Eigenkapital</label><div class="unit"><input type="text" id="bfek" inputmode="numeric" autocomplete="off" value="${fmt(S.bf.ek)}"><span>€</span></div></div>
          <fieldset class="ctl fglzctl"><legend>Zinsbindung, so lange ist der Zins fest</legend><div class="seg">${seg('bfbind', BIND.map(j => [j, j + ' Jahre']), S.bf.bind)}</div></fieldset>
          <div class="ctl"><label for="bftilg">Tilgung am Anfang</label><select id="bftilg">${TILG.map(t => `<option value="${t}"${t === S.bf.tilg ? ' selected' : ''}>${esc(pzk(t))} im Jahr</option>`).join('')}</select></div>
          <div class="ctl"><label for="bfort">Wo liegt die Immobilie?</label><select id="bfort"></select></div>
          <div class="checks fglzctl"><label><input type="checkbox" id="bfmakler"${S.bf.makler ? ' checked' : ''}> Mit Makler (3,57 % Provision)</label></div>
        </form>
        <p class="bshint" id="bfhint"></p>
        <div class="result" id="bfres" aria-live="polite">
          <div class="rlogo" id="bflogo"></div>
          <div class="kick"><span class="badge" id="bfbadge" hidden></span></div>
          <h2 id="bfbank" tabindex="-1">Baufinanzierungen werden geladen …</h2>
          <p class="num dlnum" id="bfnum">–</p>
          <p class="sub" id="bfsub"></p>
          <div class="stats" id="bfstats"></div>
        </div>
        <div class="info" id="bfinfo"></div>
      </div>
    </section>
    <section class="wrap sec" aria-labelledby="bfch">
      <h2 id="bfch">Bank aus Bayern, bundesweit oder Vermittler?</h2>
      <p class="lead2" id="bfcl"></p>
      <div id="bfcmp"></div>
    </section>
    <section class="wrap sec bssec" aria-labelledby="bflh">
      <div class="lhead"><h2 id="bflh">Alle Baufinanzierungen</h2></div>
      <div class="filter">
        <div class="fgrid"><div class="ctl"><label for="bfsort">Sortieren nach</label><select id="bfsort">${BF_SORT.map(([v, t]) => `<option value="${v}"${v === S.bf.sort ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></div></div>
        <div class="checks">
          <label><input type="checkbox" id="bfsonder"${S.bf.sonder ? ' checked' : ''}> Kostenlos sondertilgen</label>
          <label><input type="checkbox" id="bfbayern"${S.bf.bayern ? ' checked' : ''}> Nur Banken aus Bayern</label>
          <label><input type="checkbox" id="bfohnev"${S.bf.ohnev ? ' checked' : ''}> Ohne Vermittler</label>
        </div>
      </div>
      <p class="fcount" id="bfcount" aria-live="polite"></p>
      <ol class="bsl dll" id="bfl"><li class="leer">Baufinanzierungen werden geladen …</li></ol>
      <p class="cnote" id="bfweg"></p>
    </section>
  </div>
  <section class="wrap sec" aria-labelledby="dlwh">
    <h2 id="dlwh">Gut zu wissen</h2>
    <ul class="bsweg dlwis">
      <li><b>Effektiver Jahreszins</b><p>Er enthält alle Kosten des Kredits und macht Angebote vergleichbar. Bei bonitätsabhängigen Krediten steht der Zins, den mindestens zwei Drittel der Kunden bekommen. Mit schwacher Bonität wird es teurer.</p></li>
      <li><b>Erst Konditionen anfragen</b><p>Eine Konditionsanfrage siehst nur du in deiner SCHUFA-Auskunft, sie verschlechtert deinen Score nicht. So kannst du bei mehreren Banken nach deinem persönlichen Zins fragen.</p></li>
      <li><b>Flexibel bleiben</b><p>Mit kostenlosen Sondertilgungen zahlst du schneller zurück und sparst Zinsen. Eine Ratenpause hilft bei Engpässen, die Zinsen laufen dabei aber weiter.</p></li>
      <li><b>Steuern</b><p>Zinsen für private Kredite und die selbst bewohnte Immobilie kannst du nicht von der Steuer absetzen. Bei einer vermieteten Wohnung zählen sie als Werbungskosten.</p></li>
    </ul>
  </section>`;
  ortOptionen();
  einrichten();
  wichtigChips();
  finderZustand(false);
}

function ortOptionen() {
  const sel = $('bfort');
  if (!sel) return;
  const O = bfOrte();
  const L = O.length ? O : [['80331', 'München'], ['90402', 'Nürnberg']];
  if (!L.some(([p]) => p === S.bf.ort)) S.bf.ort = L[0][0];
  sel.innerHTML = L.map(([p, n]) => `<option value="${esc(p)}"${p === S.bf.ort ? ' selected' : ''}>${esc(n === 'München' ? 'München und Oberbayern' : n === 'Nürnberg' ? 'Nürnberg und Franken' : n)}</option>`).join('');
  sel.value = S.bf.ort;
}

function einrichten() {
  // Darlehensfinder
  const ff = $('dfform');
  ff.addEventListener('submit', e => e.preventDefault());
  ff.addEventListener('change', e => {
    const t = e.target;
    if (t.name === 'dfzweck') { const war = S.fi.zweck === 'immobilie'; S.fi.zweck = t.value; if (war !== (t.value === 'immobilie')) { S.fi.w = []; wichtigChips(); } }
    else if (t.name === 'dfbind') S.fi.bind = +t.value;
    else if (t.name === 'dfw') S.fi.w = [...$('dfwichtig').querySelectorAll('input:checked')].map(x => x.value);
    else if (t.type === 'text') { const v = geld(t); if (v != null) S.fi[t.id.slice(2)] = v; }
    speichern(); finderBald();
  });
  ff.addEventListener('input', e => {
    const t = e.target;
    if (t.type !== 'text') return;
    const v = geld(t);
    if (v == null) return;
    S.fi[t.id.slice(2)] = v; speichern(); finderBald();
  });
  ff.addEventListener('focusout', e => { const t = e.target; if (t.type === 'text') t.value = fmt(S.fi[t.id.slice(2)]); });
  $('dferg').addEventListener('click', e => {
    const b = e.target.closest('[data-dlz]');
    if (b) { e.preventDefault(); const [art, id] = b.dataset.dlz.split('|'); zeigeAngebot(art, id, JSON.parse(b.dataset.dlp || 'null')); return; }
    const m = e.target.closest('[data-dlalle]');
    if (m) { e.preventDefault(); uebernehmen(); }
  });
  $('dfzu').addEventListener('click', () => { S.fiZu = !S.fiZu; speichern(); finderZustand(true); });
  $('dfreset').addEventListener('click', () => {
    Object.assign(S.fi, {zweck: '', betrag: 10000, rate: 300, preis: 400000, ek: 100000, budget: 1600, bind: 10, w: []});
    for (const r of ff.querySelectorAll('input[name=dfzweck]')) r.checked = false;
    for (const id of ['betrag', 'rate', 'preis', 'ek', 'budget']) $('df' + id).value = fmt(S.fi[id]);
    const b = $('dfbind-10'); if (b) b.checked = true;
    wichtigChips();
    if (S.fiZu) { S.fiZu = false; finderZustand(true); }
    speichern(); finder();
    $('dfstatus').textContent = 'Der Darlehensfinder ist zurückgesetzt.';
    $('dfz-auto')?.focus({preventScroll: true});
    const r = $('dfbox').getBoundingClientRect();
    if (r.top < 0) $('dfbox').scrollIntoView({block: 'start', behavior: bewegt() ? 'smooth' : 'instant'});
  });
  // Auswahl Ratenkredit / Baufinanzierung
  for (const r of document.querySelectorAll('input[name=dltab]')) r.addEventListener('change', e => tab(e.target.value, true));
  // Ratenkredit
  const rf = $('rkform');
  rf.addEventListener('submit', e => e.preventDefault());
  rf.addEventListener('input', e => {
    if (e.target.id !== 'rkbetrag') return;
    const v = geld(e.target);
    if (!(v > 0 && v <= 1e7)) return;
    S.rk.betrag = v; speichern(); bald(rkListe);
  });
  rf.addEventListener('change', e => {
    if (e.target.name === 'rklz') { S.rk.lz = +e.target.value; speichern(); rkListe(); }
    else if (e.target.id === 'rkbon') { S.rk.bon = e.target.value; speichern(); rkListe(); }
  });
  rf.addEventListener('focusout', e => { if (e.target.id === 'rkbetrag') e.target.value = fmt(S.rk.betrag); });
  $('rksort').addEventListener('change', e => { S.rk.sort = e.target.value; speichern(); rkListe(); });
  for (const k of ['pause', 'sonder', 'fest']) $('rk' + k).addEventListener('change', e => { S.rk[k] = e.target.checked; speichern(); rkListe(); });
  // Baufinanzierung
  const bf = $('bfform');
  bf.addEventListener('submit', e => e.preventDefault());
  bf.addEventListener('input', e => {
    const t = e.target;
    if (t.id !== 'bfpreis' && t.id !== 'bfek') return;
    const v = geld(t);
    if (v == null || v > 1e8) return;
    S.bf[t.id.slice(2)] = v; speichern(); bald(bfListe);
  });
  bf.addEventListener('change', e => {
    const t = e.target;
    if (t.name === 'bfbind') S.bf.bind = +t.value;
    else if (t.id === 'bftilg') S.bf.tilg = +t.value;
    else if (t.id === 'bfort') S.bf.ort = t.value;
    else if (t.id === 'bfmakler') S.bf.makler = t.checked;
    else return;
    speichern(); bfListe();
  });
  bf.addEventListener('focusout', e => { const t = e.target; if (t.id === 'bfpreis' || t.id === 'bfek') t.value = fmt(S.bf[t.id.slice(2)]); });
  $('bfsort').addEventListener('change', e => { S.bf.sort = e.target.value; speichern(); bfListe(); });
  for (const k of ['sonder', 'bayern', 'ohnev']) $('bf' + k).addEventListener('change', e => { S.bf[k] = e.target.checked; speichern(); bfListe(); });
  // Zeilen aufklappen
  for (const [ul, art] of [[$('rkl'), 'rk'], [$('bfl'), 'bf']]) ul.addEventListener('click', e => {
    const b = e.target.closest('button.bsk');
    if (!b) return;
    const key = art + '|' + b.dataset.id, auf = !S.offen.has(key);
    if (auf) S.offen.add(key); else S.offen.delete(key);
    const li = b.closest('li');
    li.classList.toggle('auf', auf);
    b.setAttribute('aria-expanded', String(auf));
    const d = li.querySelector('.bsd');
    if (!d) return;
    if (auf && !d.childElementCount) {
      const r = letzte[art]?.find(x => x.a.id === b.dataset.id);
      if (r) d.innerHTML = art === 'rk' ? rkDetails(r) : bfDetails(r);
    }
    d.hidden = !auf;
  });
  for (const id of ['rkinfo', 'bfinfo']) $(id).addEventListener('click', e => {
    const b = e.target.closest('[data-zeige]');
    if (b) zeigeAngebot(id.slice(0, 2), b.dataset.zeige);
  });
}
let baldT = 0;
const bald = f => { clearTimeout(baldT); baldT = setTimeout(f, 120); };

function tab(neu, anim) {
  if (neu !== 'rk' && neu !== 'bf') return;
  bauen();
  const alt = S.tab;
  S.tab = neu; speichern();
  const r = $('dlt-' + neu);
  if (r && !r.checked) r.checked = true;
  $('dl-rk').hidden = neu !== 'rk';
  $('dl-bf').hidden = neu !== 'bf';
  if (neu === 'rk') rkListe(); else bfListe();
  if (anim && alt !== neu && bewegt()) {
    const el = $('dl-' + neu), d = neu === 'bf' ? 1 : -1;
    el.animate([{opacity: 0, transform: `perspective(1400px) translate3d(${d * 44}px,0,-70px) rotateY(${-d * 7}deg)`}, {opacity: 1, transform: 'perspective(1400px) translate3d(0,0,0) rotateY(0deg)'}],
      {duration: 480, easing: 'cubic-bezier(.16,.84,.24,1)'});
  }
  if (anim) { try { history.replaceState(null, '', '#' + (neu === 'bf' ? 'baufinanzierung' : 'ratenkredit')); } catch {} }
}

/* ---------- Ratenkredit ---------- */
let letzte = {rk: [], bf: []};
function rkHeld(r, n) {
  if (!r) {
    $('rkbank').textContent = !(S.rk.betrag > 0) ? 'Bitte gib einen Kreditbetrag ein.' : S.doc ? 'Kein Kredit passt zu deiner Auswahl.' : (S.fehler || 'Kredite werden geladen …');
    for (const id of ['rklogo', 'rkstats', 'rkinfo']) $(id).innerHTML = '';
    $('rkbadge').hidden = true; $('rknum').textContent = '–'; $('rksub').textContent = '';
    return;
  }
  const a = r.a;
  $('rklogo').innerHTML = logo(a, 'lg-hero');
  $('rkbank').innerHTML = `${esc(a.bank)} <span>${esc(a.produkt)}</span>`;
  const b = $('rkbadge');
  b.textContent = n > 1 ? `Günstigster von ${nf(0).format(n)} Krediten` : 'Einziger passender Kredit';
  b.hidden = false;
  const num = $('rknum');
  if (!num.querySelector('.dlv')) num.innerHTML = '<span class="sr">Monatsrate: </span><span class="dlv"></span><small>€</small>';
  zaehle(num.querySelector('.dlv'), r.rate, v => nf(0).format(Math.round(v)));
  const bonT = r.bon === 'gut' ? ' bei sehr guter Bonität' : r.bon === 'schwach' ? ' bei schwacher Bonität' : '';
  const sp = a.bonitaet && r.von != null && r.bis != null && r.bon === 'mitte' ? ` Je nach Bonität ${nf(2).format(r.von)} bis ${pz(r.bis)}.` : !a.bonitaet ? ' Der Zins ist für alle gleich.' : '';
  $('rksub').textContent = `im Monat, ${r.n} Raten. ${pz(r.eff)} effektiver Jahreszins${bonT}.${sp}`;
  stats($('rkstats'), [[r.kosten, 'Zinsen insgesamt', eur0], [r.gesamt, 'Zahlst du zurück', eur0], [r2(r.soll), 'Sollzins, fest', v => pz(v)]]);
  const fakten = [a.ratenpause ? 'Ratenpause ' + pauseText(a) : '', sonderFrei(a) ? 'kostenlos sondertilgen' : a.sondertilgung ? 'Sondertilgung möglich' : '',
    ok(a.min) && ok(a.max) ? `${eur0(a.min)} bis ${eur0(a.max)}` : '', ok(a.lzMin) && ok(a.lzMax) ? `${a.lzMin} bis ${a.lzMax} Monate` : ''].filter(Boolean);
  const w = web(a), t = testLink(a);
  $('rkinfo').innerHTML = `<p>${esc(gross(fakten.join(' · ')))}</p>${a.voraus ? `<p>Voraussetzungen: ${esc(a.voraus)}</p>` : ''}<div class="links">${bankLink(a, w)}${merkRk(r)}`
    + `<button type="button" class="linkbtn" data-zeige="${esc(a.id)}">Alle Bedingungen ›</button>${t ? `<a href="${esc(t)}" target="_blank" rel="noopener">Test bei biallo.de ›</a>` : ''}</div>`;
}
// Spanne der Zinskosten je nach Bonität, mit Punkt für die gewählte Bonität
function rkVergleich(gut) {
  const box = $('rkcmp');
  if (!gut.length) { box.innerHTML = '<p class="leer">Für diese Auswahl gibt es gerade keinen Kredit.</p>'; return; }
  const L = [...gut].sort(RK_SORTF.zins);
  const max = Math.max(...L.map(r => Math.max(r.kBis, r.kosten)), 1) * 1.04;
  const p = v => (Math.max(0, v) / max * 100).toFixed(2);
  const bestK = Math.min(...L.filter(r => !r.unklar).map(r => r.kosten));
  let html = `<ul class="dlsp" role="list">${L.map(r => {
    const spanne = r.kVon < r.kBis - 0.5;
    const klein = spanne ? `${nf(0).format(Math.round(r.kVon))} bis ${eur0(r.kBis)}` : r.a.bonitaet && r.bis == null ? 'Höchstzins nicht angegeben' : r.a.bonitaet ? '' : 'für alle gleich';
    return `<li class="${r.kosten === bestK && !r.unklar ? 'best' : ''}"><span class="n"><b>${esc(r.a.bank)}</b><small>${esc(pz(r.eff))} · ${esc(eur0(r.rate))} im Monat</small></span>`
      + `<span class="dlbahn" aria-hidden="true">${spanne ? `<i class="sp" style="left:${p(r.kVon)}%;width:${(p(r.kBis) - p(r.kVon)).toFixed(2)}%"></i>` : ''}<i class="pt" style="left:${p(r.kosten)}%"></i></span>`
      + `<span class="w">${esc(eur0(r.kosten))}${klein ? `<small>${esc(klein)}</small>` : ''}</span></li>`;
  }).join('')}</ul>`;
  html += `<p class="dlleg" aria-hidden="true"><span><i class="pt"></i>Zinsen bei ${S.rk.bon === 'gut' ? 'sehr guter' : S.rk.bon === 'schwach' ? 'schwacher' : 'durchschnittlicher'} Bonität</span><span><i class="sp"></i>Spanne vom niedrigsten bis zum höchsten Zins</span></p>`;
  const K = L.filter(r => !r.unklar), g = K[0], t = K[K.length - 1];
  if (g && t && t !== g && t.kosten - g.kosten >= 1) {
    html += `<div class="gain"><p class="gnum dlspar">${esc(eur0(t.kosten - g.kosten))}</p><p>sparst du bei ${esc(g.a.bank)} gegenüber ${esc(t.a.bank)}, dem teuersten Angebot für ${esc(eur0(S.rk.betrag))} in ${esc(dauer(S.rk.lz, true))}.</p></div>`;
  }
  const schwach = Math.max(...L.map(r => r.kBis));
  if (S.rk.bon !== 'schwach' && L.some(r => r.kBis > r.kosten + 0.5)) html += `<p class="cnote">Mit schwacher Bonität können es bis zu ${esc(eur0(schwach))} Zinsen werden. Wie gut deine Bonität ist, erfährst du bei einer Konditionsanfrage.</p>`;
  box.innerHTML = html;
}
function rkZeile(r) {
  const a = r.a, key = 'rk|' + a.id, auf = S.offen.has(key), id = did('rk', a.id);
  const sub = [a.produkt, a.ratenpause ? 'Ratenpause' : '', sonderFrei(a) ? 'kostenlos sondertilgen' : a.sondertilgung ? 'Sondertilgung' : '', a.bonitaet ? '' : 'Zins für alle gleich'].filter(Boolean).join(' · ');
  const spanne = a.bonitaet ? (r.von != null && r.bis != null ? `${nf(2).format(r.von)}–${pz(r.bis)}` : r.von != null && r.von < r.eff23 ? 'ab ' + pz(r.von) : 'k. A.') : 'fest';
  return `<li class="bsr${auf ? ' auf' : ''}${r.weg ? ' fgweg' : ''}" id="dlr-${esc(id)}"><button type="button" class="bsk" data-id="${esc(a.id)}" aria-expanded="${auf}" aria-controls="dld-${esc(id)}">${logo(a, 'lg-row')}`
    + `<span class="bsm"><b>${esc(a.bank)}</b><small>${esc(sub)}</small></span><span class="bsz dlz">`
    + fk('k1', esc(pz(r.eff)), 'eff. Zins im Jahr') + fk('k2', esc(r.weg ? wegText(r) : eur2(r.rate)), r.weg ? (/lz/.test(r.weg) ? 'Laufzeit' : 'Kreditbetrag') : 'im Monat')
    + fk('k3', esc(r.weg ? '–' : eur0(r.kosten)), 'Zinsen gesamt') + fk('k4', esc(spanne), a.bonitaet ? 'je nach Bonität' : 'für alle')
    + `</span>${CHEV}</button><div class="bsd" id="dld-${esc(id)}"${auf ? '' : ' hidden'}>${auf ? rkDetails(r) : ''}</div></li>`;
}
function rkDetails(r) {
  const a = r.a;
  const fuer = [['Kreditbetrag', eur0(r.B)], ['Laufzeit', `${dauer(r.n)} (${r.n} Raten)`], ['Effektiver Jahreszins', pz(r.eff)], ['Sollzins, fest', pz(r2(r.soll))],
    r.weg ? ['Hinweis', wegText(r)] : ['Monatsrate', eur2(r.rate)], r.weg ? null : ['Zinsen insgesamt', eur2(r.kosten)], r.weg ? null : ['Zahlst du zurück', eur2(r.gesamt)]];
  const bon = a.bonitaet ? [['Zinsspanne', r.von != null && r.bis != null ? `${pz(r.von)} bis ${pz(r.bis)}` : r.von != null ? 'ab ' + pz(r.von) + ', Höchstzins nicht angegeben' : 'nicht angegeben'],
    ['Zwei-Drittel-Zins', pz(r.eff23)], r.rVon != null && r.rBis != null ? ['Monatsrate dann', `${eur0(r.rVon)} bis ${eur0(r.rBis)}`] : null,
    r.kVon < r.kBis - 0.5 ? ['Zinsen dann', `${eur0(r.kVon)} bis ${eur0(r.kBis)}`] : null] : [['Zins', 'für alle Kunden gleich']];
  const flex = [['Sondertilgung', a.sonder ? gross(a.sonder) : a.sondertilgung ? 'möglich' : 'keine Angabe'], ['Ratenpause', gross(pauseText(a) || (a.pause ? 'nein' : 'keine Angabe'))],
    ['Vorfälligkeits\u00adentschädigung', gross(neinText(a.vfe) || '') || null], ['Kündigung', a.kuend ? gross(a.kuend) : null],
    ['Restschuld\u00adversicherung', a.rsv ? gross(a.rsv === 'optional' ? 'freiwillig' : neinText(a.rsv)) : null],
    ['Kreditbetrag', ok(a.min) && ok(a.max) ? `${eur0(a.min)} bis ${eur0(a.max)}` : null], ['Laufzeit', ok(a.lzMin) && ok(a.lzMax) ? `${a.lzMin} bis ${a.lzMax} Monate` : null]];
  // Zins je Laufzeit für diesen Betrag
  const t = a.z[r.b] || {};
  const lz = Object.keys(t).map(Number).filter(m => ok(t[m]?.[0])).sort((x, y) => x - y);
  let zinsen = '';
  if (lz.length > 1 && lz.some(m => t[m][0] !== t[lz[0]][0])) {
    const pmax = Math.max(...lz.map(m => t[m][0]), 0.01);
    zinsen = `<div class="bsb"><h4>Zins je Laufzeit</h4><ol class="fglzt">${lz.map(m => `<li${m === r.n ? ' class="an" aria-current="true"' : ''}><span>${esc(dauer(m))}</span><i style="width:${(t[m][0] / pmax * 100).toFixed(1)}%"></i><b>${esc(pz(t[m][0]))}</b></li>`).join('')}</ol></div>`;
  } else if (lz.length) zinsen = `<div class="bsb"><h4>Zins je Laufzeit</h4><p class="dlgleich">Gleicher Zins für alle Laufzeiten von ${esc(dauer(lz[0]))} bis ${esc(dauer(lz[lz.length - 1]))}.</p></div>`;
  const hin = [a.voraus ? 'Voraussetzungen: ' + a.voraus : '', a.info || ''].filter(Boolean);
  const w = web(a), tl = testLink(a);
  const links = [bankLink(a, w), merkRk(r), tl && `<a href="${esc(tl)}" target="_blank" rel="noopener">Test und Bedingungen bei biallo.de ›</a>`].filter(Boolean);
  return `<div class="bsg"><div class="bsb"><h4>Für dich</h4><dl>${dl(fuer)}</dl></div><div class="bsb"><h4>Bonität</h4><dl>${dl(bon)}</dl></div><div class="bsb"><h4>Flexibilität</h4><dl>${dl(flex)}</dl></div>${zinsen}</div>`
    + (hin.length ? `<ul class="bsn">${hin.map(h => `<li>${esc(h)}</li>`).join('')}</ul>` : '')
    + (links.length ? `<p class="fglinks">${links.join('')}</p>` : '');
}
function rkListe() {
  bauen();
  const ul = $('rkl');
  if (!ul) return;
  stand();
  if (!S.doc) { ul.innerHTML = `<li class="leer">${esc(S.fehler || 'Kredite werden geladen …')}</li>`; rkHeld(null); $('rkcmp').innerHTML = ''; $('rkcount').textContent = ''; $('rkweg').textContent = ''; return; }
  const B = S.rk.betrag, n = S.rk.lz;
  const R = raten().map(a => rkRechne(a, B, n, S.rk.bon)).filter(Boolean);
  const L = R.filter(r => rkPasst(r.a)), gut = L.filter(r => !r.weg).sort(RK_SORTF[S.rk.sort] || RK_SORTF.zins), weg = L.filter(r => r.weg);
  letzte.rk = L;
  const top = [...gut].sort(RK_SORTF.zins)[0];
  rkHeld(top || null, gut.length);
  rkVergleich(gut);
  ul.innerHTML = gut.length || weg.length ? [...gut, ...weg].map(rkZeile).join('') : '<li class="leer">Kein Kredit passt zu dieser Auswahl.</li>';
  $('rkcount').textContent = gut.length ? `${gut.length} ${gut.length === 1 ? 'Kredit' : 'Kredite'} für ${eur0(B)} in ${dauer(n, true)}${S.rk.bon === 'mitte' ? '' : S.rk.bon === 'gut' ? ', bei sehr guter Bonität' : ', bei schwacher Bonität'}` : '';
  const ohne = raten().length - R.length;
  $('rkweg').textContent = [weg.length ? `${weg.length} ${weg.length === 1 ? 'Kredit passt' : 'Kredite passen'} nicht zu Betrag oder Laufzeit und ${weg.length === 1 ? 'steht' : 'stehen'} deshalb am Ende.` : '',
    ohne > 0 ? `${ohne} ohne Zinsangabe für diese Auswahl.` : ''].filter(Boolean).join(' ');
}

/* ---------- Baufinanzierung ---------- */
function bfHinweis(x) {
  const el = $('bfhint');
  if (!el) return;
  if (!(x.preis > 0)) { el.textContent = 'Bitte gib den Kaufpreis ein.'; return; }
  if (x.d <= 0) { el.textContent = 'Dein Eigenkapital reicht für Kaufpreis und Nebenkosten, du brauchst kein Darlehen.'; return; }
  const nkT = S.bf.makler ? 'Grunderwerbsteuer 3,5 %, Notar und Grundbuch rund 2 %, Makler 3,57 %' : 'Grunderwerbsteuer 3,5 %, Notar und Grundbuch rund 2 %';
  el.textContent = `Darlehen ${eur0(x.d)}: Kaufpreis plus ${eur0(x.nk)} Nebenkosten (${nkT}) minus Eigenkapital. Das sind ${nf(0).format(Math.round(x.bel))} % vom Kaufpreis`
    + (x.stufe ? (Math.round(x.bel) === x.stufe ? '.' : `, gerechnet wird mit den Zinsen für ${x.stufe} %.`) : '.')
    + (S.bf.bind > 10 ? ' Auch bei längerer Zinsbindung darfst du nach 10 Jahren mit sechs Monaten Frist kündigen, ohne Vorfälligkeitsentschädigung.' : '');
}
function bfHeld(r, n, x) {
  if (!r) {
    $('bfbank').textContent = !S.doc ? (S.fehler || 'Baufinanzierungen werden geladen …') : !(x.d > 0) ? 'Kein Darlehen nötig.'
      : !x.stufe ? 'Mehr als 100 % des Kaufpreises finanziert hier keine Bank.' : 'Kein Angebot passt zu deiner Auswahl.';
    for (const id of ['bflogo', 'bfstats', 'bfinfo']) $(id).innerHTML = '';
    $('bfbadge').hidden = true; $('bfnum').textContent = '–';
    $('bfsub').textContent = x.d > 0 && !x.stufe ? 'Mit mehr Eigenkapital oder einem günstigeren Kauf sinkt der Anteil.' : '';
    return;
  }
  const a = r.a;
  $('bflogo').innerHTML = logo(a, 'lg-hero');
  $('bfbank').innerHTML = `${esc(a.bank)} <span>${esc(a.produkt)}</span>`;
  const b = $('bfbadge');
  b.textContent = n > 1 ? `Günstigste von ${nf(0).format(n)} Baufinanzierungen` : 'Einzige passende Baufinanzierung';
  b.hidden = false;
  const num = $('bfnum');
  if (!num.querySelector('.dlv')) num.innerHTML = '<span class="sr">Monatsrate: </span><span class="dlv"></span><small>€</small>';
  zaehle(num.querySelector('.dlv'), r.rate, v => nf(0).format(Math.round(v)));
  $('bfsub').textContent = `im Monat. ${pz(r.eff)} effektiver Jahreszins, ${pz(r.soll)} Sollzins, fest für ${jahre(r.j)}.`;
  const frei = isFinite(r.voll) ? jahre(Math.ceil(r.voll / 12 * 2) / 2) : '–';
  stats($('bfstats'), [[r.rest, `Restschuld nach ${jahre(r.j, true)}`, eur0], [r.zinsen, `Zinsen in ${jahre(r.j, true)}`, eur0], [frei, 'bis schuldenfrei, wenn der Zins bleibt']]);
  const fakten = [GRUPPE[gruppe(a)], kurzSonder(a.sonder) || (bfSonderFrei(a) ? 'kostenlos sondertilgen' : ''), bfWechselFrei(a) ? 'Tilgung kostenlos änderbar' : '', kurzBereit(a.bereit)].filter(Boolean);
  const w = web(a), t = testLink(a);
  $('bfinfo').innerHTML = `<p>${esc(fakten.join(' · '))}</p><div class="links">${bankLink(a, w)}${merkBf(r)}`
    + `<button type="button" class="linkbtn" data-zeige="${esc(a.id)}">Alle Bedingungen ›</button>${t ? `<a href="${esc(t)}" target="_blank" rel="noopener">Test bei biallo.de ›</a>` : ''}</div>`;
}
function bfVergleich(alle, x) {
  const box = $('bfcmp');
  $('bfcl').textContent = x.d > 0 ? `Zinsen in den ersten ${jahre(S.bf.bind, true)} für ${eur0(x.d)} Darlehen, mit ${pzk(S.bf.tilg)} Tilgung.` : '';
  if (!alle.length) { box.innerHTML = '<p class="leer">Für diese Auswahl gibt es gerade kein Angebot.</p>'; return; }
  const zeilen = [];
  for (const g of ['bayern', 'bund', 'vermittler']) {
    const r = alle.filter(r => gruppe(r.a) === g).sort(BF_SORTF.zins)[0];
    if (r) zeilen.push({t: g === 'bayern' ? 'Beste Bank aus Bayern' : g === 'bund' ? 'Beste bundesweite Bank' : 'Bester Vermittler', name: r.a.bank, eff: r.eff, eur: r.zinsen, cls: g});
  }
  const sn = alle.reduce((s, r) => s + r.zinsen, 0) / alle.length, se = alle.reduce((s, r) => s + r.eff, 0) / alle.length;
  if (alle.length >= 3) zeilen.push({t: `Im Schnitt von ${alle.length} Angeboten`, name: 'Durchschnitt', eff: se, eur: sn, cls: 'hb mein'});
  const max = Math.max(...zeilen.map(z => z.eur), 1);
  const best = zeilen.filter(z => z.cls !== 'hb mein').reduce((x, y) => y.eur < x.eur ? y : x, zeilen[0]);
  let html = `<div class="cmp fgcmp dlcmp" role="list">${zeilen.map(z => `<div class="cr ${z.cls}${z === best ? ' best' : ''}" role="listitem"><span><b>${esc(z.name)}</b><small>${esc(z.t)} · ${esc(pz(z.eff))}</small></span><i style="width:${Math.max(2, z.eur / max * 100).toFixed(1)}%"></i><b>${esc(eur0(z.eur))}</b></div>`).join('')}</div>`;
  const bay = zeilen.find(z => z.cls === 'bayern');
  const d = (bay && bay !== best ? bay.eur : sn) - best.eur;
  if (d >= 1) html += `<div class="gain"><p class="gnum dlspar">${esc(eur0(d))}</p><p>weniger Zinsen in ${esc(jahre(S.bf.bind, true))} bei ${esc(best.name)} als ${bay && bay !== best ? 'bei der besten Bank aus Bayern' : 'im Schnitt'}.</p></div>`;
  html += `<p class="cnote">Vermittler wie Dr. Klein suchen das Angebot bei vielen Banken aus, auch bei Sparkassen und Volksbanken. Ihr Zins gilt oft nur bei guter Bonität.</p>`;
  box.innerHTML = html;
}
function bfZeile(r) {
  const a = r.a, key = 'bf|' + a.id, auf = S.offen.has(key), id = did('bf', a.id);
  const sub = [a.produkt, GRUPPE[gruppe(a)], kurzSonder(a.sonder) || (bfSonderFrei(a) ? 'kostenlos sondertilgen' : ''), kurzBereit(a.bereit)].filter(Boolean).join(' · ');
  return `<li class="bsr${auf ? ' auf' : ''}" id="dlr-${esc(id)}"><button type="button" class="bsk" data-id="${esc(a.id)}" aria-expanded="${auf}" aria-controls="dld-${esc(id)}">${logo(a, 'lg-row')}`
    + `<span class="bsm"><b>${esc(a.bank)}</b><small>${esc(sub)}</small></span><span class="bsz dlz">`
    + fk('k1', esc(pz(r.eff)), 'eff. Zins im Jahr') + fk('k2', esc(eur0(r.rate)), 'im Monat')
    + fk('k3', esc(eur0(r.rest)), `Rest nach ${r.j}${NB}J.`) + fk('k4', esc(eur0(r.zinsen)), `Zinsen in ${r.j}${NB}J.`)
    + `</span>${CHEV}</button><div class="bsd" id="dld-${esc(id)}"${auf ? '' : ' hidden'}>${auf ? bfDetails(r) : ''}</div></li>`;
}
function bfDetails(r) {
  const a = r.a;
  const frei = isFinite(r.voll) ? 'nach ' + jahre(Math.ceil(r.voll / 12 * 2) / 2, true) : null;
  const fuer = [['Darlehen', eur0(r.d)], ['Beleihung', `bis ${r.bel} % vom Kaufpreis`], ['Sollzins, fest', `${pz(r.soll)} für ${jahre(r.j)}`], ['Effektiver Jahreszins', pz(r.eff)],
    ['Monatsrate', eur2(r.rate)], ['Tilgung am Anfang', pzk(r.tilg) + ' im Jahr'], [`Restschuld nach ${jahre(r.j, true)}`, eur0(r.rest)], [`Zinsen in ${jahre(r.j, true)}`, eur0(r.zinsen)],
    ['Schuldenfrei', frei ? frei + ', wenn der Zins bleibt' : null]];
  const bed = [['Angebot', [GRUPPE[gruppe(a)], a.gebiet && !/^bundesweit/i.test(GRUPPE[gruppe(a)]) ? a.gebiet : ''].filter(Boolean).join(', ')], ['Sondertilgung', a.sonder ? gross(a.sonder) : null],
    ['Tilgung ändern', a.wechsel ? gross(a.wechsel) : null], ['Bereitstellungszins', a.bereit ? gross(a.bereit) : null], ['Laufzeiten', a.laufzeit || null]];
  // Effektiver Zins je Zinsbindung und Beleihung
  const tab = `<div class="bsb dlkt"><h4>Effektiver Zins je Zinsbindung und Beleihung</h4><table><thead><tr><th scope="col"><span class="sr">Zinsbindung</span></th>${BEL.map(b => `<th scope="col">${b}${NB}%</th>`).join('')}</tr></thead><tbody>`
    + BIND.map(j => `<tr><th scope="row">${j}${NB}J.</th>${BEL.map(b => { const z = a.z?.[j]?.[b]; const an = j === r.j && b === r.bel; return `<td${an ? ' class="an" aria-current="true"' : ''}>${z ? esc(nf(2).format(z[1])) : '–'}</td>`; }).join('')}</tr>`).join('')
    + '</tbody></table></div>';
  const hin = (a.merkmale || []).filter(m => !/bereitstellungszins|sondertilgung/i.test(m));
  const w = web(a), tl = testLink(a);
  const links = [bankLink(a, w), merkBf(r), tl && `<a href="${esc(tl)}" target="_blank" rel="noopener">Test und Bedingungen bei biallo.de ›</a>`].filter(Boolean);
  return `<div class="bsg"><div class="bsb"><h4>Für dich</h4><dl>${dl(fuer)}</dl></div><div class="bsb"><h4>Bedingungen</h4><dl>${dl(bed)}</dl></div>${tab}</div>`
    + (hin.length ? `<ul class="bsn"><li>${esc(hin.join(' · '))}</li></ul>` : '')
    + (links.length ? `<p class="fglinks">${links.join('')}</p>` : '');
}
function bfListe() {
  bauen();
  const ul = $('bfl');
  if (!ul) return;
  stand();
  const x = bfDarlehen(S.bf.preis, S.bf.ek, S.bf.makler);
  bfHinweis(x);
  if (!S.doc) { ul.innerHTML = `<li class="leer">${esc(S.fehler || 'Baufinanzierungen werden geladen …')}</li>`; bfHeld(null, 0, x); $('bfcmp').innerHTML = ''; $('bfcount').textContent = ''; $('bfweg').textContent = ''; return; }
  const R = x.d > 0 && x.stufe ? bau().filter(a => bfPasst(a, 'filter')).map(a => bfRechne(a, x.d, S.bf.bind, x.stufe, S.bf.tilg)).filter(Boolean) : [];
  const gut = R.filter(r => bfPasst(r.a)).sort(BF_SORTF[S.bf.sort] || BF_SORTF.zins);
  letzte.bf = gut;
  bfHeld([...gut].sort(BF_SORTF.zins)[0] || null, gut.length, x);
  bfVergleich(R, x);
  ul.innerHTML = gut.length ? gut.map(bfZeile).join('') : `<li class="leer">${x.d > 0 && x.stufe ? 'Kein Angebot passt zu dieser Auswahl.' : 'Passe Kaufpreis und Eigenkapital an.'}</li>`;
  const ort = (S.doc.orte || {})[S.bf.ort];
  $('bfcount').textContent = gut.length ? `${gut.length} ${gut.length === 1 ? 'Angebot' : 'Angebote'} für ${eur0(x.d)}, ${S.bf.bind} Jahre fest, Beleihung bis ${x.stufe} %${ort ? ', Immobilie bei ' + ort : ''}` : '';
  const ohne = x.d > 0 && x.stufe ? bau().filter(a => bfPasst(a)).length - gut.length : 0;
  $('bfweg').textContent = ohne > 0 ? `${ohne} ${ohne === 1 ? 'weiteres Angebot gibt' : 'weitere Angebote gibt'} es nicht für ${S.bf.bind} Jahre Zinsbindung und ${x.stufe} % Beleihung.` : '';
}

/* ---------- Darlehensfinder ---------- */
function wichtigChips() {
  const box = $('dfwichtig');
  if (!box) return;
  const L = S.fi.zweck === 'immobilie' ? WICHTIG_BF : WICHTIG_RK;
  box.innerHTML = L.map(([v, t]) => `<input type="checkbox" name="dfw" id="dfw-${v}" value="${v}"${S.fi.w.includes(v) ? ' checked' : ''}><label for="dfw-${v}">${esc(t)}</label>`).join('');
  $('dfq-rk').hidden = S.fi.zweck === 'immobilie';
  $('dfq-bf').hidden = S.fi.zweck !== 'immobilie';
}
function finderSumme() {
  const f = S.fi;
  if (!f.zweck) return '';
  return (f.zweck === 'immobilie' ? [ZWECK_NAME[f.zweck], eur0(f.preis) + ' Kaufpreis', eur0(f.ek) + ' Eigenkapital', 'höchstens ' + eur0(f.budget) + ' im Monat', f.bind + ' Jahre fest']
    : [ZWECK_NAME[f.zweck], eur0(f.betrag), 'höchstens ' + eur0(f.rate) + ' im Monat']).join(' · ');
}
function finderZustand(anim) {
  const box = $('dfbox');
  if (!box) return;
  const z = S.fiZu, s = finderSumme();
  $('dfzus').textContent = z ? (s ? 'Deine Angaben: ' + s : 'Noch keine Angaben.') : '';
  const h0 = anim && bewegt() ? box.offsetHeight : 0;
  $('dfinhalt').hidden = z;
  $('dfzus').hidden = !z;
  const b = $('dfzu');
  b.setAttribute('aria-expanded', String(!z));
  b.setAttribute('aria-label', z ? 'Darlehensfinder aufklappen' : 'Darlehensfinder einklappen');
  b.title = z ? 'Aufklappen' : 'Einklappen';
  box.classList.toggle('zu', z);
  if (!h0) return;
  const h1 = box.offsetHeight;
  box.style.overflow = 'clip';
  const a = box.animate([{height: h0 + 'px'}, {height: h1 + 'px'}], {duration: 460, easing: 'cubic-bezier(.2,.8,.2,1)'});
  a.onfinish = a.oncancel = () => { box.style.overflow = ''; };
}
let finderT = 0;
const finderBald = () => { cancelAnimationFrame(finderT); finderT = requestAnimationFrame(finder); };
let fiLetzt = null, fiHtml = '';
function finder() {
  const el = $('dferg');
  if (!el) return;
  const f = S.fi;
  fiLetzt = null;
  if (!f.zweck) { el.innerHTML = '<p class="fiwait">Wähle oben, wofür du das Geld brauchst.</p>'; return; }
  if (!S.doc) { el.innerHTML = `<p class="fiwait">${esc(S.fehler || 'Kredite werden geladen …')}</p>`; return; }
  const html = f.zweck === 'immobilie' ? finderBf() : finderRk();
  if (html === fiHtml && el.childElementCount) return;
  fiHtml = html;
  el.innerHTML = html;
  const k = el.querySelectorAll('.dfk');
  if (k.length && bewegt()) k.forEach((c, i) => c.animate([{opacity: 0, transform: 'perspective(1200px) translate3d(0,18px,-40px) rotateX(8deg)'}, {opacity: 1, transform: 'perspective(1200px) translate3d(0,0,0) rotateX(0deg)'}],
    {duration: 520, delay: i * 70, easing: 'cubic-bezier(.16,.84,.24,1)', fill: 'backwards'}));
  const st = k.length ? `${k.length} Vorschläge, am günstigsten ${el.querySelector('.dfk b')?.textContent || ''}` : 'Kein passender Kredit';
  if ($('dfstatus').textContent !== st) $('dfstatus').textContent = st;
}
function finderRk() {
  const f = S.fi, B = f.betrag, M = f.rate;
  if (!(B > 0)) return '<p class="fiwait">Gib den Kreditbetrag ein.</p>';
  if (!(M > 0)) return '<p class="fiwait">Gib ein, wie viel du höchstens im Monat zahlen kannst.</p>';
  const W = new Set(f.w), R = [], zuKlein = [];
  for (const a of raten()) {
    if (ok(a.min) && B < a.min || ok(a.max) && B > a.max) continue;
    let gef = null, laengste = null;
    for (const n of FI_LZ) {
      if (ok(a.lzMin) && n < a.lzMin || ok(a.lzMax) && n > a.lzMax) continue;
      const r = rkRechne(a, B, n);
      if (!r || r.weg) continue;
      laengste = r;
      if (r.rate <= M + 0.005) { gef = r; break; }
    }
    if (gef) R.push(gef); else if (laengste) zuKlein.push(laengste);
  }
  const ausw = R.filter(r => (!W.has('pause') || r.a.ratenpause) && (!W.has('sonder') || sonderFrei(r.a)) && (!W.has('fest') || !r.a.bonitaet)).sort((x, y) => x.kosten - y.kosten || x.n - y.n);
  const kopf = `<h3>Deine Top ${Math.min(3, ausw.length) || 3}</h3><p class="fisum">${esc(finderSumme())}</p>`;
  if (!R.length) {
    const min = zuKlein.sort((x, y) => x.rate - y.rate)[0];
    return kopf + `<p class="dfleer">${min ? `Mit ${esc(eur0(M))} im Monat reicht es bei keinem Kredit. Für ${esc(eur0(B))} brauchst du mindestens ${esc(eur0(Math.ceil(min.rate)))} im Monat, bei ${esc(min.a.bank)} mit ${esc(dauer(min.n, true))} Laufzeit.` : `Für ${esc(eur0(B))} gibt es gerade keinen Ratenkredit im Vergleich.`}</p>`;
  }
  if (!ausw.length) return kopf + `<p class="dfleer">Kein Kredit erfüllt alles, was dir wichtig ist. Nimm einen Haken bei „Was ist dir wichtig?“ heraus.</p>`;
  const top = ausw.slice(0, 3);
  fiLetzt = {art: 'rk', r: top[0]};
  let html = kopf + `<ol class="dftop">${top.map((r, i) => {
    const a = r.a;
    const ch = [check(sonderFrei(a), sonderFrei(a) ? 'Kostenlos sondertilgen' : a.sondertilgung ? 'Sondertilgung möglich, nicht immer kostenlos' : 'Sondertilgung: keine Angabe'),
      check(a.ratenpause, a.ratenpause ? 'Ratenpause ' + pauseText(a) : 'Ratenpause: ' + (a.pause ? 'nein' : 'keine Angabe')),
      check(!a.bonitaet, a.bonitaet ? (r.von != null && r.bis != null ? `Zins je nach Bonität ${nf(2).format(r.von)} bis ${pz(r.bis)}` : 'Zins hängt von der Bonität ab') : 'Zins für alle gleich')];
    return `<li class="dfk${i ? '' : ' p1'}"><span class="dfpl">${i ? 'Platz ' + (i + 1) : 'Am günstigsten'}</span>`
      + `<div class="dfkopf">${logo(a, 'lg-opt')}<span><b>${esc(a.bank)}</b><small>${esc(a.produkt)}</small></span></div>`
      + `<p class="dfrate">${esc(eur0(r.rate))}<small>im Monat</small></p>`
      + `<dl>${dl([['Laufzeit', dauer(r.n)], ['Effektiver Zins', pz(r.eff)], ['Zinsen insgesamt', eur0(r.kosten)], ['Zahlst du zurück', eur0(r.gesamt)]])}</dl>`
      + `<ul class="dfcheck">${ch.join('')}</ul>`
      + `<p class="dfkl"><a href="#ratenkredit" data-dlz="rk|${esc(a.id)}" data-dlp="${esc(JSON.stringify({betrag: B, lz: r.n}))}">Details ›</a>${zurBank(a)}</p></li>`;
  }).join('')}</ol>`;
  const teuer = ausw[ausw.length - 1];
  if (ausw.length > 1 && teuer.kosten - top[0].kosten >= 1) html += `<div class="dfspar"><b>${esc(eur0(teuer.kosten - top[0].kosten))}</b><p>weniger Zinsen als beim teuersten passenden Kredit (${esc(teuer.a.bank)}). Die Laufzeit ist jeweils die kürzeste, bei der die Rate in dein Budget passt.</p></div>`;
  const h = ZWECK_HINWEIS[f.zweck];
  html += `${h ? `<p class="fialt">${esc(h)}</p>` : ''}<p class="dfmehr"><button type="button" class="pill ghost" data-dlalle>Alle Ratenkredite für diese Angaben ›</button></p>`
    + '<p class="fihin">Gerechnet mit dem Zwei-Drittel-Zins der Banken. Deinen persönlichen Zins erfährst du erst bei der Anfrage.</p>';
  return html;
}
function finderBf() {
  const f = S.fi;
  const x = bfDarlehen(f.preis, f.ek, false);
  const kopf = `<h3>Deine Top 3</h3><p class="fisum">${esc(finderSumme())}</p>`;
  if (!(f.preis > 0)) return '<p class="fiwait">Gib den Kaufpreis ein.</p>';
  if (x.d <= 0) return kopf + '<p class="dfleer">Dein Eigenkapital reicht für Kaufpreis und Nebenkosten, du brauchst kein Darlehen.</p>';
  if (!x.stufe) return kopf + `<p class="dfleer">Du müsstest ${esc(nf(0).format(Math.round(x.bel)))} % des Kaufpreises finanzieren. Mehr als 100 % finanziert hier keine Bank, dafür fehlen ${esc(eur0(x.d - x.preis))} Eigenkapital.</p>`;
  if (!(f.budget > 0)) return kopf + '<p class="fiwait">Gib ein, wie viel du höchstens im Monat zahlen kannst.</p>';
  const W = new Set(f.w), R = [];
  let minRate = Infinity;
  for (const a of bau()) {
    const z = a.z?.[f.bind]?.[x.stufe];
    if (!z) continue;
    let tilg = f.budget * 12 / x.d * 100 - z[0];
    if (tilg < 1) { minRate = Math.min(minRate, x.d * (z[0] + 1) / 1200); continue; }
    tilg = Math.min(10, Math.floor(tilg * 100) / 100);
    const r = bfRechne(a, x.d, f.bind, x.stufe, tilg);
    if (r) R.push(r);
  }
  const ausw = R.filter(r => (!W.has('sonder') || bfSonderFrei(r.a)) && (!W.has('wechsel') || bfWechselFrei(r.a)) && (!W.has('bayern') || gruppe(r.a) === 'bayern') && (!W.has('ohnev') || !r.a.vermittler))
    .sort((p, q) => p.eff - q.eff || p.zinsen - q.zinsen);
  // gleiche Bank nur einmal (z. B. zwei Tarife der Sparda-Bank München)
  const seen = new Set(), top = [];
  for (const r of ausw) { if (seen.has(r.a.bank)) continue; seen.add(r.a.bank); top.push(r); if (top.length === 3) break; }
  if (!R.length) return kopf + `<p class="dfleer">${isFinite(minRate) ? `Für ${esc(eur0(x.d))} Darlehen brauchst du mindestens ${esc(eur0(Math.ceil(minRate)))} im Monat, damit du wenigstens 1 % im Jahr tilgst.` : `Für ${f.bind} Jahre Zinsbindung und ${x.stufe} % Beleihung gibt es gerade kein Angebot.`}</p>`;
  if (!top.length) return kopf + '<p class="dfleer">Kein Angebot erfüllt alles, was dir wichtig ist. Nimm einen Haken bei „Was ist dir wichtig?“ heraus.</p>';
  fiLetzt = {art: 'bf', r: top[0], x};
  let html = `<h3>Deine Top ${top.length}</h3><p class="fisum">${esc(finderSumme())}</p><p class="dfinfo">Darlehen ${esc(eur0(x.d))} (mit ${esc(eur0(x.nk))} Nebenkosten), ${esc(nf(0).format(Math.round(x.bel)))} % vom Kaufpreis.</p>`;
  html += `<ol class="dftop">${top.map((r, i) => {
    const a = r.a;
    const frei = isFinite(r.voll) ? 'nach ' + jahre(Math.ceil(r.voll / 12 * 2) / 2, true) : '–';
    const ch = [check(bfSonderFrei(a), bfSonderFrei(a) ? (kurzSonder(a.sonder) || 'Kostenlos sondertilgen') : a.sonder ? 'Sondertilgung gegen Aufpreis' : 'Sondertilgung: keine Angabe'),
      check(bfWechselFrei(a), bfWechselFrei(a) ? 'Tilgung kostenlos änderbar' : a.wechsel ? 'Tilgung ändern: ' + a.wechsel : 'Tilgung ändern: keine Angabe'),
      check(!a.vermittler, a.vermittler ? 'Vermittler, sucht die Bank aus' : GRUPPE[gruppe(a)])];
    return `<li class="dfk${i ? '' : ' p1'}"><span class="dfpl">${i ? 'Platz ' + (i + 1) : 'Am günstigsten'}</span>`
      + `<div class="dfkopf">${logo(a, 'lg-opt')}<span><b>${esc(a.bank)}</b><small>${esc(a.produkt)}</small></span></div>`
      + `<p class="dfrate">${esc(eur0(r.rate))}<small>im Monat</small></p>`
      + `<dl>${dl([['Effektiver Zins', pz(r.eff)], ['Tilgung', pzk(r.tilg) + ' im Jahr'], [`Rest nach ${r.j} Jahren`, eur0(r.rest)], [`Zinsen in ${r.j} Jahren`, eur0(r.zinsen)], ['Schuldenfrei', frei]])}</dl>`
      + `<ul class="dfcheck">${ch.join('')}</ul>`
      + `<p class="dfkl"><a href="#baufinanzierung" data-dlz="bf|${esc(a.id)}" data-dlp="${esc(JSON.stringify({preis: f.preis, ek: f.ek, bind: f.bind, tilg: TILG.reduce((p, q) => Math.abs(q - r.tilg) < Math.abs(p - r.tilg) ? q : p, 2)}))}">Details ›</a>${zurBank(a)}</p></li>`;
  }).join('')}</ol>`;
  const teuer = ausw[ausw.length - 1];
  if (ausw.length > 1 && teuer.zinsen - top[0].zinsen >= 1) html += `<div class="dfspar"><b>${esc(eur0(teuer.zinsen - top[0].zinsen))}</b><p>weniger Zinsen in ${esc(jahre(f.bind, true))} als beim teuersten passenden Angebot (${esc(teuer.a.bank)}).</p></div>`;
  html += `<p class="fialt">Die Rate ist dein Monatsbetrag, die Tilgung ergibt sich daraus. Nebenkosten für Bayern: Grunderwerbsteuer 3,5 %, Notar und Grundbuch rund 2 %, die solltest du aus dem Eigenkapital zahlen.</p>`
    + `<p class="dfmehr"><button type="button" class="pill ghost" data-dlalle>Alle Baufinanzierungen für diese Angaben ›</button></p>`
    + '<p class="fihin">Zinsen für eine Immobilie in München oder Nürnberg. Den verbindlichen Zins nennt die Bank nach Prüfung von Einkommen und Immobilie.</p>';
  return html;
}
// Finder-Angaben in den Vergleich übernehmen
function uebernehmen() {
  const f = S.fi;
  if (f.zweck === 'immobilie') {
    Object.assign(S.bf, {preis: f.preis, ek: f.ek, bind: f.bind, makler: false});
    if (fiLetzt?.art === 'bf') S.bf.tilg = TILG.reduce((p, q) => Math.abs(q - fiLetzt.r.tilg) < Math.abs(p - fiLetzt.r.tilg) ? q : p, 2);
    $('bfpreis').value = fmt(S.bf.preis); $('bfek').value = fmt(S.bf.ek); $('bfmakler').checked = false; $('bftilg').value = String(S.bf.tilg);
    const b = $('bfbind-' + S.bf.bind); if (b) b.checked = true;
    tab('bf', true);
  } else {
    S.rk.betrag = f.betrag;
    if (fiLetzt?.art === 'rk') S.rk.lz = RK_LZ.map(l => l[0]).reduce((p, q) => Math.abs(q - fiLetzt.r.n) < Math.abs(p - fiLetzt.r.n) ? q : p, 36);
    $('rkbetrag').value = fmt(S.rk.betrag);
    const r = $('rklz-' + S.rk.lz); if (r) r.checked = true;
    tab('rk', true);
  }
  speichern();
  requestAnimationFrame(() => $('dlvh')?.scrollIntoView({block: 'start', behavior: bewegt() ? 'smooth' : 'auto'}));
}

/* ---------- Für Startseite und Suche ---------- */
function stand() {
  const el = $('dlstand');
  if (!el) return;
  if (!S.doc) { el.textContent = S.fehler || 'Kredite werden geladen …'; return; }
  el.textContent = [`${raten().length} Ratenkredite und ${bau().length} Baufinanzierungen`, S.doc.stand ? 'Stand ' + datumText(S.doc.stand) : ''].filter(Boolean).join(' · ');
}
function kachel() {
  const z = $('t-dl-zins'), l = $('t-dl-live');
  if (!z || !l) return;
  const R = raten().map(a => rkRechne(a, 10000, 36)).filter(r => r && !r.weg).sort(RK_SORTF.zins);
  if (!R.length) { z.textContent = ''; l.textContent = ''; return; }
  const bf = bau().map(a => a.z?.[10]?.[80]?.[1]).filter(ok).sort((x, y) => x - y)[0];
  z.innerHTML = `${esc(nf(2).format(R[0].eff))}<small>%</small>`;
  l.innerHTML = `Ratenkredit über 10.000 € für 3 Jahre bei <b>${esc(R[0].a.bank)}</b>${bf ? ` · Baufinanzierung 10 Jahre fest ab ${esc(pz(bf))}` : ''}`;
}
function zeigeAngebot(art, id, p) {
  bauen();
  if (art === 'bf') {
    if (p && typeof p === 'object') {
      if (zahlIn(p.preis, 1, 1e8)) S.bf.preis = p.preis;
      if (zahlIn(p.ek, 0, 1e8)) S.bf.ek = p.ek;
      if (BIND.includes(p.bind)) S.bf.bind = p.bind;
      if (TILG.includes(p.tilg)) S.bf.tilg = p.tilg;
      S.bf.makler = false;
    }
    const a = bau().find(x => x.id === id);
    if (a) {
      if (!a.plz.includes(S.bf.ort) && a.plz.length) S.bf.ort = a.plz[0];
      if (!bfPasst(a)) Object.assign(S.bf, {ohnev: false, bayern: false, sonder: false});
      const x = bfDarlehen(S.bf.preis, S.bf.ek, S.bf.makler);
      if (x.stufe && !a.z?.[S.bf.bind]?.[x.stufe]) { const j = BIND.find(j => a.z?.[j]?.[x.stufe]); if (j) S.bf.bind = j; }
      S.offen.add('bf|' + id);
    }
    $('bfpreis').value = fmt(S.bf.preis); $('bfek').value = fmt(S.bf.ek); $('bftilg').value = String(S.bf.tilg); $('bfort').value = S.bf.ort; $('bfmakler').checked = S.bf.makler;
    for (const k of ['ohnev', 'bayern', 'sonder']) $('bf' + k).checked = S.bf[k];
    const b = $('bfbind-' + S.bf.bind); if (b) b.checked = true;
  } else {
    if (p && typeof p === 'object') {
      if (zahlIn(p.betrag, 1, 1e7)) S.rk.betrag = p.betrag;
      if (ok(p.lz)) S.rk.lz = RK_LZ.map(l => l[0]).reduce((x, y) => Math.abs(y - p.lz) < Math.abs(x - p.lz) ? y : x, 36);
    }
    const a = raten().find(x => x.id === id);
    if (a) {
      if (ok(a.min) && S.rk.betrag < a.min) S.rk.betrag = a.min;
      if (ok(a.max) && S.rk.betrag > a.max) S.rk.betrag = a.max;
      const lz = RK_LZ.map(l => l[0]).filter(m => (!ok(a.lzMin) || m >= a.lzMin) && (!ok(a.lzMax) || m <= a.lzMax));
      if (lz.length && !lz.includes(S.rk.lz)) S.rk.lz = lz.reduce((x, y) => Math.abs(y - S.rk.lz) < Math.abs(x - S.rk.lz) ? y : x);
      if (!rkPasst(a)) Object.assign(S.rk, {pause: false, sonder: false, fest: false});
      S.offen.add('rk|' + id);
    }
    $('rkbetrag').value = fmt(S.rk.betrag);
    for (const k of ['pause', 'sonder', 'fest']) $('rk' + k).checked = S.rk[k];
    const r = $('rklz-' + S.rk.lz); if (r) r.checked = true;
  }
  speichern();
  tab(art, false);
  const hin = () => requestAnimationFrame(() => {
    const li = $('dlr-' + did(art, id));
    if (!li) return;
    li.scrollIntoView({block: 'start', behavior: bewegt() ? 'smooth' : 'auto'});
    li.querySelector('button')?.focus({preventScroll: true});
  });
  if (window.anlageZiel?.v === 'darlehen') hin();
  else { addEventListener('ansicht', hin, {once: true}); location.hash = art === 'bf' ? 'baufinanzierung' : 'ratenkredit'; }
}
function suche(tok) {
  const start = (s, w) => s.startsWith(w) || s.includes(' ' + w);
  const kred = /^(kredit|ratenkredit|darlehen|privatkredit|sofortkredit|autokredit|verbraucher|baufinanzierung|baufi|hypothek|immobilien|anschlussfinanz)/.test(tok[0] || '');
  const T = [];
  for (const a of raten()) {
    const s = norm(`${a.bank} ${a.produkt} kredit ratenkredit darlehen privatkredit verbraucherdarlehen autokredit`);
    if (!tok.every(w => s.includes(w))) continue;
    const r = rkRechne(a, Math.max(10000, a.min || 0), 36);
    if (!r) continue;
    const nb = norm(a.bank);
    T.push([(!kred && tok.every(w => nb.includes(w)) ? 200 : 0) + (!kred && start(nb, tok[0]) ? 100 : 0) + 20 - r.eff, {art: 'rk', a, html: `${logo(a, 'lg-opt')}<span class="ot"><span class="sr">Ratenkredit: </span><b>${esc(a.bank)}</b><small>${esc([a.produkt, 'Ratenkredit über ' + eur0(r.B) + ', 3 Jahre'].join(' · '))}</small></span><span class="ow">${esc(pz(r.eff))}<small>eff. Zins</small></span>`}]);
  }
  for (const a of bau()) {
    const s = norm(`${a.bank} ${a.produkt} baufinanzierung immobilienkredit immobiliendarlehen hypothek darlehen kredit`);
    if (!tok.every(w => s.includes(w))) continue;
    const z = a.z?.[10]?.[80] || a.z?.[10]?.[60] || Object.values(Object.values(a.z || {})[0] || {})[0];
    if (!z) continue;
    const nb = norm(a.bank);
    T.push([(!kred && tok.every(w => nb.includes(w)) ? 200 : 0) + (!kred && start(nb, tok[0]) ? 100 : 0) + 10 - z[1], {art: 'bf', a, html: `${logo(a, 'lg-opt')}<span class="ot"><span class="sr">Baufinanzierung: </span><b>${esc(a.bank)}</b><small>${esc([a.produkt, a.z?.[10]?.[80] ? '10 Jahre fest, 80 % Beleihung' : GRUPPE[gruppe(a)]].join(' · '))}</small></span><span class="ow">${esc(pz(z[1]))}<small>eff. Zins</small></span>`}]);
  }
  if (!T.length) return [];
  T.sort((x, y) => y[0] - x[0]);
  const items = T.slice(0, 4).map(([, t]) => ({html: t.html, go: () => zeigeAngebot(t.art, t.a.id)}));
  if (T.length > 4) items.push({mehr: true, html: `Alle ${nf(0).format(T.length)} Kredite ›`, go: () => { location.hash = 'darlehen'; }});
  return items;
}
Object.assign(D(), {dlSuche: suche, dlZeige: zeigeAngebot, dlNamen: () => [...new Set([...raten(), ...bau()].map(a => a?.bank).filter(Boolean))]});

/* ---------- Datenbank ---------- */
function aufbereiten(doc) {
  if (!doc || typeof doc !== 'object') return null;
  const t = (v, n = 300) => typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null;
  const zahl = (v, lo, hi) => ok(v) && v >= lo && v <= hi ? v : null;
  const R = [];
  for (const a of Array.isArray(doc.raten) ? doc.raten : []) {
    if (!a || typeof a.id !== 'string' || typeof a.bank !== 'string' || !a.z || typeof a.z !== 'object') continue;
    const z = {};
    for (const [b, tb] of Object.entries(a.z)) {
      if (!/^\d{3,7}$/.test(b) || !tb || typeof tb !== 'object') continue;
      for (const [m, v] of Object.entries(tb)) if (/^\d{1,3}$/.test(m) && Array.isArray(v) && zahl(v[0], 0.01, 30) != null) (z[+b] ||= {})[+m] = [v[0], zahl(v[1], 0, 30), zahl(v[2], 0, 30)];
    }
    if (!Object.keys(z).length) continue;
    const soll = {};
    for (const [m, v] of Object.entries(a.soll && typeof a.soll === 'object' ? a.soll : {})) if (/^\d{1,3}$/.test(m) && Array.isArray(v) && zahl(v[1], 0.01, 30) != null) soll[+m] = [zahl(v[0], 0, 30), v[1]];
    R.push({id: a.id.slice(0, 40), bank: a.bank.slice(0, 90), produkt: t(a.produkt, 90) || 'Ratenkredit', test: zahl(a.test, 0, 5), testLink: t(a.testLink, 300), z, soll,
      merkmale: Array.isArray(a.merkmale) ? a.merkmale.map(m => t(m, 80)).filter(Boolean).slice(0, 8) : [], bonitaet: a.bonitaet === true,
      min: zahl(a.min, 0, 1e7), max: zahl(a.max, 0, 1e8), lzMin: zahl(a.lzMin, 1, 600), lzMax: zahl(a.lzMax, 1, 600), voraus: t(a.voraus, 300), info: t(a.info, 700),
      sondertilgung: a.sondertilgung === true, ratenpause: a.ratenpause === true, pause: t(a.pause, 120), sonder: t(a.sonder, 200), vfe: t(a.vfe, 160), kuend: t(a.kuend, 160), rsv: t(a.rsv, 60)});
  }
  const B = [];
  for (const a of Array.isArray(doc.bau) ? doc.bau : []) {
    if (!a || typeof a.id !== 'string' || typeof a.bank !== 'string' || !a.z || typeof a.z !== 'object') continue;
    const z = {};
    for (const [j, tb] of Object.entries(a.z)) {
      if (!BIND.includes(+j) || !tb || typeof tb !== 'object') continue;
      for (const [bl, v] of Object.entries(tb)) if (BEL.includes(+bl) && Array.isArray(v) && zahl(v[0], 0.01, 15) != null && zahl(v[1], 0.01, 15) != null) (z[+j] ||= {})[+bl] = [v[0], v[1]];
    }
    if (!Object.keys(z).length) continue;
    B.push({id: a.id.slice(0, 40), bank: a.bank.slice(0, 90), produkt: t(a.produkt, 90) || 'Baufinanzierung', test: zahl(a.test, 0, 5), testLink: t(a.testLink, 300), z,
      bundesweit: a.bundesweit === true, merkmale: Array.isArray(a.merkmale) ? a.merkmale.map(m => t(m, 90)).filter(Boolean).slice(0, 8) : [],
      plz: Array.isArray(a.plz) ? a.plz.filter(p => typeof p === 'string' && /^\d{5}$/.test(p)) : [], laufzeit: t(a.laufzeit, 120), bereit: t(a.bereit, 160), sonder: t(a.sonder, 220),
      wechsel: t(a.wechsel, 160), gebiet: t(a.gebiet, 120), vermittler: a.vermittler === true});
  }
  const orte = {};
  for (const [p, n] of Object.entries(doc.bf?.orte && typeof doc.bf.orte === 'object' ? doc.bf.orte : {})) if (/^\d{5}$/.test(p) && typeof n === 'string') orte[p] = n.slice(0, 40);
  if (!R.length && !B.length) return null;
  return {stand: typeof doc.stand === 'string' ? doc.stand : '', raten: R, bau: B, orte};
}
function alles() {
  if (!S.gebaut) return;
  stand();
  if (S.tab === 'rk') rkListe(); else bfListe();
  finder();
}
async function verbinde() {
  const C = window.claude;
  if (!C?.use) { S.fehler = 'Die Kredite können hier nicht geladen werden.'; alles(); return; }
  const timer = setTimeout(() => { if (!S.da && !S.doc) { S.fehler = 'Die Kredite antworten gerade nicht. Bitte später noch einmal öffnen.'; alles(); } }, 10000);
  let db = null;
  try { db = await C.use('db'); } catch {}
  if (!db) { clearTimeout(timer); S.fehler = 'Die Kredite können hier gerade nicht geladen werden.'; alles(); return; }
  db.collection('darlehen').onSnapshot(snap => {
    let doc = null;
    for (const d of snap.docs) if (d.id === 'liste') doc = d.data();
    const x = aufbereiten(doc);
    if (!snap.metadata?.fromCache) { S.da = true; clearTimeout(timer); }
    if (x) { S.doc = x; S.fehler = ''; if (S.gebaut) ortOptionen(); }
    else if (S.da) { S.doc = null; S.fehler = 'Gerade sind keine Kredite gespeichert.'; }
    alles(); kachel(); stand();
    document.dispatchEvent(new CustomEvent('anlage-daten', {detail: 'dl'}));
  }, () => { clearTimeout(timer); S.fehler = 'Die Kredite konnten nicht geladen werden.'; alles(); });
}
function zeigen(z) {
  bauen();
  if (z?.tab && z.tab !== S.tab) { tab(z.tab, false); finder(); }
  else alles();
}
addEventListener('ansicht', e => { if (e.detail?.v === 'darlehen') zeigen(e.detail); });
// Tagesgeld-Daten bringen Logos und Websites der Banken mit
document.addEventListener('anlage-daten', e => { if (e.detail === 'tg' && S.doc && window.anlageZiel?.v === 'darlehen') alles(); });
if (window.anlageZiel?.v === 'darlehen') zeigen(window.anlageZiel);
verbinde();
})();
