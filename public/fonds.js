/* Anlage-Vergleich: Startseite, Fondsliste, Fonds-Detail, Fonds-Vergleich und Markt-News.
   Daten aus der Datenbank des Artifacts: fonds, fondsinfo, kurse, marktnews, fondswunsch. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const NF = new Map();
const nf = d => { let f = NF.get(d); if (!f) NF.set(d, f = new Intl.NumberFormat('de-DE', {minimumFractionDigits: d, maximumFractionDigits: d})); return f; };
const ok = v => typeof v === 'number' && isFinite(v);
const rund = (v, d) => Math.round(v * 10 ** d) / 10 ** d;
const sgn = (v, d) => { const r = rund(v, d); return r > 0 ? '+' : r < 0 ? '−' : ''; };
const NB = '\u00a0';
const zahl = (v, d) => nf(d).format(v).replace('-', '−');
const pct = (v, d = 2) => ok(v) ? sgn(v, d) + nf(d).format(Math.abs(v)) + NB + '%' : '–';
const pz = (v, d = 2) => ok(v) ? zahl(v, d) + NB + '%' : '–';
const eur0 = v => ok(v) ? zahl(Math.round(v), 0) + NB + '€' : '–';
const whgZ = (v, whg, d = 2) => ok(v) ? zahl(v, d) + NB + (!whg || whg === 'EUR' ? '€' : whg) : '–';
const gross = v => !ok(v) ? '–' : v >= 1e9 ? nf(1).format(v / 1e9) + NB + 'Mrd.' + NB + '€' : v >= 1e6 ? nf(0).format(v / 1e6) + NB + 'Mio.' + NB + '€' : nf(0).format(v) + NB + '€';
const dmy = s => /^\d{4}-\d\d-\d\d/.test(s || '') ? `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)}` : '';
const tag = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
const okUrl = u => typeof u === 'string' && /^https:\/\/[^\s"'<>\\]+$/.test(u) ? u : null;
const nz = (v, d) => ok(v) ? v : d;
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9&ß]+/g, ' ').trim();
const MON = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];
const datumLang = t => { const d = new Date(t); return `${d.getUTCDate()}. ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
const ZEIT = new Intl.DateTimeFormat('de-DE', {timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit'});
const BTAG = new Intl.DateTimeFormat('en-CA', {timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit'});
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const LAND = (() => {
  let dn = null;
  try { dn = new Intl.DisplayNames(['de'], {type: 'region'}); } catch {}
  const X = {US: 'USA', GB: 'Großbritannien', KR: 'Südkorea', TW: 'Taiwan', HK: 'Hongkong', AE: 'Ver. Arab. Emirate', CZ: 'Tschechien', RU: 'Russland', NL: 'Niederlande'};
  return c => { if (!c) return ''; if (X[c]) return X[c]; try { return dn ? dn.of(c) : c; } catch { return c; } };
})();

const PER = [['d1', '1T', '1 Tag'], ['w1', '1W', '1 Woche'], ['m1', '1M', '1 Monat'], ['m3', '3M', '3 Monate'], ['m6', '6M', '6 Monate'],
  ['y1', '1J', '1 Jahr'], ['y3', '3J', '3 Jahre'], ['y5', '5J', '5 Jahre'], ['max', 'Max', 'seit Auflage']];
const PERL = Object.fromEntries(PER.map(p => [p[0], p]));
// Tagesänderung aus dem letzten Kurs und dem Vortag (wie im Fondskopf), sonst die Angabe aus den Stammdaten
const tagAend = f => {
  const k = f?.kurs;
  return k && ok(k.wert) && ok(k.vortag) && k.vortag > 0 ? {d1: (k.wert / k.vortag - 1) * 100, datum: k.datum, kurs: true}
    : {d1: f?.perf?.d1, datum: f?.stand, kurs: false};
};
// Angaben, die mehr als 60 Tage hinter dem neuesten Fonds liegen (z. B. geschlossene Fonds), sind keine Zahlen von heute
const zuAlt = d => typeof d === 'string' && !!S.neust && tag(S.neust) - tag(d) > 60 * 864e5;
const perfVon = (f, per) => {
  if (per !== 'd1') return zuAlt(f?.stand) ? undefined : f?.perf?.[per];
  const t = tagAend(f);
  return zuAlt(t.datum) ? undefined : t.d1;
};
const KLASSE = {aktien: 'Aktien', anleihen: 'Anleihen', misch: 'Mischfonds', immobilien: 'Immobilien', geldmarkt: 'Geldmarkt', rohstoffe: 'Rohstoffe'};
const REGION = {welt: 'Welt', eu: 'Europa', de: 'Deutschland', us: 'USA', em: 'Schwellenländer', asien: 'Asien'};
const REPL = {physical_full: 'physisch, vollständig', physical_sample: 'physisch, optimiert', synthetic: 'synthetisch (Swap)'};
const INTERVALL = {annually: 'jährlich', quarterly: 'vierteljährlich', twice_a_year: 'halbjährlich', monthly: 'monatlich'};
const SRI_TXT = ['', 'sehr niedriges', 'niedriges', 'eher niedriges', 'mittleres', 'eher hohes', 'hohes', 'sehr hohes'];
const FONDSART = {aktien: 'Aktienfonds', anleihen: 'Rentenfonds', misch: 'Mischfonds', immobilien: 'offener Immobilienfonds', geldmarkt: 'Geldmarktfonds', rohstoffe: 'Rohstofffonds'};
const PERSATZ = {d1: 'Zum Vortag', w1: 'In einer Woche', m1: 'In einem Monat', m3: 'In 3 Monaten', m6: 'In 6 Monaten', y1: 'In einem Jahr', y3: 'In 3 Jahren', y5: 'In 5 Jahren', max: 'Seit Auflage'};
const ANLAGE_CLS = {Aktien: 'a1', Anleihen: 'a2', 'Liquidität': 'a3', Sonstiges: 'a4', Vorzugsaktien: 'a5', Wandelanleihen: 'a6'};
const SORT_TXT = {vol: 'Fondsvolumen', perf: 'Wertentwicklung', ter: 'Kosten', risk: 'Risiko', kvg: 'Anbieter', neu: 'Auflagedatum', name: 'Name'};
// Klasse „Immobilien“, drei Sorten: Fonds und ETFs mit Immobilienaktien und REITs, offene Immobilienfonds mit eigenen Gebäuden
// (nach deutschem oder österreichischem Recht), sonstige wie Dachfonds
const immoArt = f => f.klasse !== 'immobilien' ? '' : f.typ === 'ETF' || /EPRA|REIT|GPR /i.test(f.index || '') || /equit|securit/i.test(f.name) ? 'aktien'
  : /^(DE|AT)/.test(f.isin) && f.isin !== 'DE0009847483' ? 'offen' : 'sonst';  // DE0009847483 (Ampega Real Estate Plus) ist ein Dachfonds
const IMMO = {aktien: ['Immobilienaktien', 'Immobilienaktien-Fonds', 'Immobilienaktien-Fonds'], offen: ['Offener Immobilienfonds', 'Offener Immobilienfonds', 'offener Immobilienfonds'], sonst: ['Immobilienfonds', 'Immobilienfonds', 'Immobilienfonds']};
const artKurz = f => IMMO[immoArt(f)]?.[0] || KLASSE[f.klasse];
const artLang = f => f.typ === 'ETF' && f.klasse === 'immobilien' ? 'Immobilienaktien-ETF' : IMMO[immoArt(f)]?.[1] || FONDSART[f.klasse];
/* Fonds, die gerade keine Anteile zurücknehmen ('zu'), aufgelöst werden ('ende') oder nur einen Teil auszahlen ('teil', mit Prozent).
   Von Hand geprüft, Stand RSTAND: [Art, seit, Quelle, Adresse, Prozent] */
const RSTAND = '2026-12-22', WT = 'Stiftung Warentest', KRISE = 'https://www.test.de/DWS-Grundbesitz-Europa-Krise-bei-offenen-Immobilienfonds-verschaerft-sich-6353683-0/';
const RUECKGABE = {
  DE000A1CUAY0: ['zu', '2026-01-15', WT, 'https://www.test.de/Offener-Immobilienfonds-Wertgrund-WohnSelect-stoppt-Auszahlungen-an-Anleger-6275614-0/'],
  DE000A2ATC31: ['zu', '2026-10-20', WT, KRISE],
  DE000A2PFZU6: ['zu', '2026-11-30', WT, KRISE],
  LU0054734388: ['zu', '2022-03-01', 'Cash.', 'https://www.cash-online.de/a/ukraine-krieg-union-investment-stellt-temporaer-anteilscheingeschaeft-fuer-osteuropa-fonds-ein-587596/'],
  DE000A111Z29: ['ende', '2026-03-25', WT, 'https://www.test.de/Offener-Immobilienfonds-UBS-Euroinvest-Immobilien-wird-abgewickelt-6293444-0/'],
  DE0006791825: ['ende', '2026-06-29', WT, 'https://www.test.de/Offener-Immobilienfonds-Kanam-Grund-Leading-Cities-Invest-wird-abgewickelt-6179982-0/'],
  DE000A0YFRV7: ['ende', '2026-10-13', 'Cash.', 'https://www.cash-online.de/a/catella-real-estate-ag-beendet-offenen-immobilienfonds-catella-max-727568/'],
  AT0000615158: ['ende', '2023-10-23', 'LLB Immo KAG', 'https://llbimmo.at/de/home/fonds/semper-real-estate'],
  DE0009807008: ['teil', '2026-10-28', WT, KRISE, 10],
  DE0009807081: ['teil', '2026-12-07', WT, KRISE, 25],
};
const tagLang = iso => new Date(iso + 'T00:00:00Z').toLocaleDateString('de-DE', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'});
function rueckgabe(f) {
  const r = RUECKGABE[f.isin];
  if (!r) return null;
  const [art, seit, quelle, url, q] = r;
  return {art, quelle, url, stand: tagLang(RSTAND),
    marke: art === 'teil' ? `Rückgabe nur zu ${q}${NB}%` : art === 'ende' ? 'wird aufgelöst' : 'Rückgabe ausgesetzt',
    kurz: art === 'teil' ? `Derzeit nur zu ${q}${NB}%` : 'Derzeit nicht',
    text: art === 'teil' ? `Die Fondsgesellschaft zahlt fällige Rückgaben seit ${tagLang(seit)} nur zu ${q}${NB}% aus. Für den Rest verfällt der Auftrag, du musst ihn neu stellen.`
      : `${art === 'ende' ? 'Der Fonds wird aufgelöst. ' : ''}Die Fondsgesellschaft nimmt seit ${tagLang(seit)} keine Anteile zurück.${art === 'ende' ? ' Das Geld kommt nach und nach aus dem Verkauf der Immobilien.' : ''}`};
}
const MARKT = [['IE00B4L5Y983', 'MSCI World'], ['IE00B5BMR087', 'S&P 500'], ['IE00B53SZB19', 'Nasdaq 100'], ['DE0005933931', 'DAX'],
  ['IE00B53L3W79', 'Euro Stoxx 50'], ['IE00BKM4GZ66', 'Schwellenländer']];
const ARTEN = {aktien: ['Aktien', 'cv-aktien'], notenbank: ['Notenbanken', 'cv-notenbank'], rohstoffe: ['Rohstoffe', 'cv-rohstoffe'],
  fonds: ['Fonds & ETFs', 'cv-fonds'], konjunktur: ['Konjunktur', 'cv-konjunktur']};
const IC = {
  aktien: '<path d="M3 17l5-5 4 3 7-8"/><path d="M14 7h5v5"/>',
  notenbank: '<path d="M3 9l9-5 9 5"/><path d="M5 10v7M9.5 10v7M14.5 10v7M19 10v7"/><path d="M3 20h18"/>',
  rohstoffe: '<path d="M4 18h7l-1.5-5h-4zM13 18h7l-1.5-5h-4zM8.5 11h7L14 6h-4z"/>',
  fonds: '<path d="M12 3v9h9"/><path d="M20.5 15.5A9 9 0 1 1 8.5 3.7"/>',
  konjunktur: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z"/>'};
const svgIc = (k, cls) => `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${IC[k] || IC.aktien}</svg>`;

/* ---------- Zustand ---------- */
const lade = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v ?? d; } catch { return d; } };
const merke = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const F0 = {q: '', typ: '', klasse: '', kvg: '', region: '', sri: [], avd: false, sort: 'vol', per: 'y1'};
// Risikoklassen 1 bis 7 (SRI aus dem Basisinformationsblatt), aufsteigend und ohne Doppelte
const sriWahl = v => Array.isArray(v) ? [1, 2, 3, 4, 5, 6, 7].filter(k => v.includes(k)) : [];
// „3“, „2 und 3“, „1 bis 3“, „1, 3 und 6“
const sriText = L => L.length > 2 && L[L.length - 1] - L[0] === L.length - 1 ? `${L[0]} bis ${L[L.length - 1]}`
  : L.length > 1 ? `${L.slice(0, -1).join(', ')} und ${L[L.length - 1]}` : String(L[0] ?? '');
const S = {
  db: null, fonds: new Map(), neust: '', da: false, fehler: '', info: new Map(), kurse: new Map(), news: [], newsDa: false, welt: null,
  f: {...F0}, n: 30, ziel: null, dper: 'y1', vper: 'y1', rper: '3',
  rech: {betrag: 10000, jahre: 10, rendite: 5, aa: true}, top: null, liste: [],
  spar: {rate: 100, jahre: 20, rendite: 5, dyn: 2},
};
window.anlageAnfang(S, ['f', 'n', 'dper', 'vper', 'rper', 'rech', 'spar'], wieder => {
  merke('fondsFilter', {...S.f, q: ''}); merke('fondsRechner', S.rech); merke('fondsSparplan', S.spar);
  steuerSetzen(); $('fq').value = S.f.q;
  const per = S.dper;
  dIsin = null; vKey = '';  // die Fondsseite und der Fondsteil im Vergleich zeichnen sich neu
  zeige();
  if (wieder && dIsin && S.dper !== per) { S.dper = per; $('dp-' + per).checked = true; zeichneKurs(dF); }
  if (S.ziel?.v === 'vergleich') document.dispatchEvent(new CustomEvent('anlage-vergleich'));
});
Object.assign(S.f, lade('fondsFilter', {})); Object.assign(S.rech, lade('fondsRechner', {})); Object.assign(S.spar, lade('fondsSparplan', {}));
if (!PERL[S.f.per]) S.f.per = 'y1';
S.f.sri = sriWahl(S.f.sri);
S.f.avd = S.f.avd === true;
// Logos der Fondsgesellschaften (Wikimedia Commons bzw. Wikipedia); Xtrackers ist die ETF-Marke der DWS
const KVG_LOGO = {
  'iShares': 'kvg-ishares.webp', 'BlackRock': 'kvg-blackrock.webp', 'Xtrackers': 'kvg-dws.webp', 'DWS': 'kvg-dws.webp',
  'Amundi': 'kvg-amundi.webp', 'Vanguard': 'kvg-vanguard.webp', 'SPDR': 'kvg-ssga.webp', 'Invesco': 'kvg-invesco.webp',
  'UBS': 'kvg-ubs.webp', 'Union Investment': 'kvg-union-investment.webp', 'L&G': 'kvg-lg.webp', 'Deka': 'kvg-deka.webp',
  'WisdomTree': 'kvg-wisdomtree.webp', 'VanEck': 'kvg-vaneck.webp', 'Fidelity': 'kvg-fidelity.webp',
  'Allianz Global Investors': 'kvg-allianz-gi.webp', 'Nordea': 'kvg-nordea.webp', 'J.P. Morgan': 'kvg-jpmorgan.webp',
  'HSBC': 'kvg-hsbc.webp', 'Franklin Templeton': 'kvg-franklin.webp', 'Commerz Real': 'kvg-commerz-real.webp',
  'Baader Bank': 'kvg-baader.webp', 'Robeco': 'kvg-robeco.webp', 'DNB': 'kvg-dnb.webp',
  'Flossbach von Storch': 'kvg-flossbach.webp', 'Morgan Stanley': 'kvg-morgan-stanley.webp', 'WestInvest': 'kvg-deka.webp',
};
const hue = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.codePointAt(0)) % 360; return h; };
function logo(f, cls) {
  const k = f?.kvg || '';
  const datei = KVG_LOGO[k];
  if (datei) return `<span class="logo ${cls}"><img src="logos/${esc(datei)}" alt="" loading="lazy" decoding="async"></span>`;
  const t = k.length > 12 ? k.split(/\s+/).map(w => w[0]).join('').slice(0, 3).toUpperCase() : k;
  return `<span class="logo mono kvg ${cls}${t.length > 7 ? ' lang' : ''}" style="--h:${hue(k)}" aria-hidden="true">${esc(t || '?')}</span>`;
}
// Aktive ETFs bilden keinen Index nach; die Quelle nennt für sie keine Art der Nachbildung
const aktivEtf = f => f.typ === 'ETF' && (f.repl ? f.repl === 'not_applicable' : /\bactive\b|aktiv/i.test(f.name));
const istIndex = f => f.typ === 'ETF' ? !aktivEtf(f) : /\bindex\b/i.test(f.name);
const typText = f => f.typ === 'ETF' ? (aktivEtf(f) ? 'Aktiver ETF' : 'ETF') : istIndex(f) ? 'Indexfonds' : 'Aktiver Fonds';
const indexName = f => /^\s*(n\/?a|none|not (benchmarked|available))\s*$/i.test(f.index || '') ? '' : f.index || '';
const kn = f => f.kurz2 || f.kurz;
const ertragText = f => f.ertrag === 'aus' ? 'ausschüttend' : 'thesaurierend';
const href = isin => '#fonds-' + String(isin).toLowerCase();
const perfKlasse = v => ok(v) ? (rund(v, 2) > 0 ? 'up' : rund(v, 2) < 0 ? 'down' : '') : '';
const pfeil = v => ok(v) && rund(v, 2) !== 0 ? (v > 0 ? '▲ ' : '▼ ') : '';

/* ---------- Datenbank ---------- */
async function verbinde() {
  const C = window.claude;
  if (!C?.use) { S.fehler = 'Die Fondsdaten können hier nicht geladen werden.'; zeige(); return; }
  const timer = setTimeout(() => { if (!S.da) { S.fehler = S.fonds.size ? '' : 'Die Fondsdaten antworten gerade nicht. Bitte später noch einmal öffnen.'; zeige(); } }, 10000);
  let db = null;
  try { db = window.anlageDb ? window.anlageDb() : await C.use('db'); } catch {}
  if (!db) { clearTimeout(timer); S.fehler = 'Die Fondsdaten können hier gerade nicht geladen werden.'; zeige(); return; }
  S.db = db;
  db.collection('fonds').onSnapshot(snap => {
    const m = new Map(), zahl = new Map();
    for (const d of snap.docs) {
      const x = d.data();
      if (!x || typeof x.isin !== 'string' || typeof x.name !== 'string') continue;
      m.set(x.isin, typeof x.kurz === 'string' && x.kurz ? x : {...x, kurz: x.name});
      zahl.set(m.get(x.isin).kurz, (zahl.get(m.get(x.isin).kurz) || 0) + 1);
    }
    // gleiche Kurznamen (z. B. thesaurierend und ausschüttend) für den Vergleich unterscheidbar machen
    for (const [isin, x] of m) if (zahl.get(x.kurz) > 1) m.set(isin, {...x, kurz2: `${x.kurz} (${x.ertrag === 'aus' ? 'ausschüttend' : 'thesaurierend'}${x.hedged ? ', währungsgesichert' + (typeof x.whg === 'string' && /^[A-Z]{3}$/.test(x.whg) && x.whg !== 'EUR' ? ' in ' + x.whg : '') : ''})`});
    S.fonds = m; S.info.clear(); S.kurse.clear();
    S.neust = [...m.values()].reduce((a, f) => typeof f.stand === 'string' && f.stand > a && tag(f.stand) <= Date.now() ? f.stand : a, '');
    if (!snap.metadata.fromCache) { S.da = true; clearTimeout(timer); S.fehler = ''; }
    zeige();
    window.anlage.fonds = m;
    document.dispatchEvent(new CustomEvent('anlage-daten', {detail: 'fonds'}));
  }, () => { clearTimeout(timer); S.fehler = 'Die Fondsdaten konnten nicht geladen werden.'; zeige(); });
  db.collection('marktnews').orderBy('datum', 'desc').limit(40).onSnapshot(s => {
    S.news = s.docs.map(d => d.data()).filter(n => n && typeof n.titel === 'string' && typeof n.datum === 'string');
    S.newsDa = true; zeigeNews();
  }, () => { S.newsDa = true; zeigeNews(); });
}
function hole(map, pfad, isin) {
  if (!S.db) return Promise.resolve(null);
  if (!map.has(isin)) map.set(isin, S.db.doc(pfad + '/' + isin).get().then(s => (s.exists ? s.data() : null), () => { map.delete(isin); return null; }));
  return map.get(isin);
}
const holeInfo = isin => hole(S.info, 'fondsinfo', isin);
const holeKurse = isin => hole(S.kurse, 'kurse', isin);
function reihe(k) {
  if (!k || !Array.isArray(k.p) || !/^\d{4}-\d\d-\d\d$/.test(k.t0 || '')) return null;
  const t0 = tag(k.t0), out = [];
  for (const e of k.p) if (Array.isArray(e) && ok(e[0]) && ok(e[1]) && e[1] > 0) out.push([t0 + e[0] * 864e5, e[1]]);
  out.sort((a, b) => a[0] - b[0]);
  return out.length > 1 ? out : null;
}
/* Tagesverlauf des letzten Handelstags (nur ETFs): {pts, vor, datum, zeit} */
function intraTag(k) {
  const i = k && k.intra;
  if (!i || !Array.isArray(i.p) || typeof i.ab !== 'string') return null;
  const ab = Date.parse(i.ab);
  if (!Number.isFinite(ab)) return null;
  const pts = [];
  for (const e of i.p) if (Array.isArray(e) && ok(e[0]) && ok(e[1]) && e[1] > 0) pts.push([ab + e[0] * 6e4, e[1]]);
  pts.sort((a, b) => a[0] - b[0]);
  if (pts.length < 2) return null;
  const t = pts[pts.length - 1][0];
  return {pts, vor: ok(i.vor) && i.vor > 0 ? i.vor : null, datum: BTAG.format(t), zeit: ZEIT.format(t)};
}
function ausschnitt(pts, per) {
  if (!pts) return null;
  if (per === 'max') return pts;
  if (per === 'd1') return pts.slice(-2);
  const ende = new Date(pts[pts.length - 1][0]);
  const d = new Date(ende);
  ({w1: () => d.setUTCDate(d.getUTCDate() - 7), m1: () => d.setUTCMonth(d.getUTCMonth() - 1), m3: () => d.setUTCMonth(d.getUTCMonth() - 3),
    m6: () => d.setUTCMonth(d.getUTCMonth() - 6), y1: () => d.setUTCFullYear(d.getUTCFullYear() - 1), y3: () => d.setUTCFullYear(d.getUTCFullYear() - 3),
    y5: () => d.setUTCFullYear(d.getUTCFullYear() - 5)}[per] || (() => {}))();
  const t = d.getTime();
  let i = pts.findIndex(p => p[0] >= t);
  if (i < 0) return null;
  if (i > 0 && pts[i][0] > t) i--;
  const s = pts.slice(i);
  return s.length > 1 ? s : null;
}

/* ---------- Ansicht ---------- */
function zeige() {
  const z = S.ziel || window.anlageZiel || {v: 'start'};
  standZeile();
  startKacheln();
  if (z.v === 'fonds') { liste(); maerkte(); }
  else if (z.v === 'detail') detail(z.isin);
}
function standZeile() {
  const el = $('fstand');
  if (!el) return;
  if (!S.fonds.size) { el.textContent = S.fehler || 'Fonds werden geladen …'; return; }
  // der neueste Kurs der ganzen Liste, bei Börsenkursen mit Uhrzeit
  const k = [...S.fonds.values()].map(f => f.kurs).filter(k => typeof k?.datum === 'string' && tag(k.datum) <= Date.now())
    .reduce((a, k) => k.datum + (k.zeit || '') > a.datum + (a.zeit || '') ? k : a, {datum: S.neust});
  el.textContent = `${nf(0).format(S.fonds.size)} Fonds und ETFs\u00a0· neueste\u00a0Kurse\u00a0vom\u00a0${dmy(k.datum)}${k.zeit ? `,\u00a0${k.zeit}\u00a0Uhr` : ''}`
    + (document.documentElement.dataset.ort === 'web' ? '\u00a0· alle\u00a0zwei\u00a0Stunden\u00a0aktualisiert' : '');
}

/* ---------- Startseite ---------- */
function startKacheln() {
  window.anlageKachel('fonds', S.fonds.size > 0 && nf(0).format(S.fonds.size), '', 'Fonds und ETFs');
  window.anlageKachel('tg', ok(S.top?.zins) && nf(2).format(S.top.zins), '%', 'höchster Zins');
}
document.addEventListener('tg-top', e => { S.top = e.detail || null; startKacheln(); });

/* ---------- Markt-News ---------- */
function datumRel(iso) {
  if (!/^\d{4}-\d\d-\d\d/.test(iso)) return '';
  const heute = new Date(); const h = Date.UTC(heute.getFullYear(), heute.getMonth(), heute.getDate());
  const d = Math.round((h - tag(iso)) / 864e5);
  return d <= 0 ? 'Heute' : d === 1 ? 'Gestern' : d < 7 ? `vor ${d} Tagen` : dmy(iso);
}
function newsKarte(n, gross) {
  const [name, cls] = ARTEN[n.art] || ARTEN.aktien;
  const url = okUrl(n.url);
  const zahl = typeof n.zahl === 'string' && n.zahl.length <= 14 ? n.zahl : null;
  const titel = esc(n.titel);
  return `<li class="nc${gross ? ' gross' : ''}">
    <div class="cv ${cls}" aria-hidden="true"><span class="cv-tag">${esc(name)}</span>${svgIc(n.art, 'cv-deko')}${zahl
      ? `<div class="cv-z"><b>${esc(zahl)}</b>${typeof n.zahlText === 'string' ? `<em>${esc(n.zahlText)}</em>` : ''}</div>`
      : `<span class="cv-ic">${svgIc(n.art, '')}</span>`}</div>
    <div class="nb"><p class="ntop"><span class="sr">${esc(name)}, </span>${esc(datumRel(n.datum))}${typeof n.quelle === 'string' && n.quelle ? ' · ' + esc(n.quelle) : ''}</p>
      <h3>${url ? `<a class="ncl" href="${esc(url)}" target="_blank" rel="noopener">${titel}</a>` : titel}</h3>
      ${typeof n.text === 'string' && n.text ? `<p class="nt">${esc(n.text)}</p>` : ''}
      ${url ? '<p class="nfoot"><span class="nmore" aria-hidden="true">Weiterlesen ›</span></p>' : ''}</div></li>`;
}
function zeigeNews() {
  const art = document.querySelector('input[name=mart]:checked')?.value || '';
  const liste = S.news.filter(n => !art || n.art === art);
  const tr = $('mnews');
  if (tr) {
    tr.innerHTML = liste.length ? liste.slice(0, 24).map((n, i) => newsKarte(n, i === 0 && !art)).join('')
      : `<li class="nleer">${S.newsDa ? 'Gerade keine Markt-News.' : 'Markt-News werden geladen …'}</li>`;
    pfeile();
  }
  const st = $('snews');
  if (st) {
    st.innerHTML = S.news.length ? S.news.slice(0, 3).map(n => newsKarte(n, false)).join('') : `<li class="nleer">${S.newsDa ? 'Gerade keine Markt-News.' : 'Markt-News werden geladen …'}</li>`;
  }
}
function pfeile() {
  const tr = $('mnews');
  if (!tr || !$('mprev')) return;
  $('mprev').disabled = tr.scrollLeft < 8;
  $('mnext').disabled = tr.scrollLeft + tr.clientWidth > tr.scrollWidth - 8;
}
function blaettern(r) {
  const tr = $('mnews');
  const c = tr.querySelector('.nc');
  if (!c) return;
  tr.scrollBy({left: r * (c.getBoundingClientRect().width + 16), behavior: reduce.matches ? 'auto' : 'smooth'});
}

/* ---------- Märkte heute ---------- */
function maerkte() {
  const el = $('mkt');
  if (!el) return;
  const items = MARKT.map(([isin, name]) => [S.fonds.get(isin), name]).filter(([f]) => f);
  $('mktsec').hidden = !items.length;
  el.innerHTML = items.map(([f, name]) => { const t = tagAend(f); return `<li><a href="${href(f.isin)}"><span class="mn">${esc(name)}</span></a>
    <b class="mv ${perfKlasse(t.d1)}">${esc(pfeil(t.d1) + pct(t.d1))}</b>
    <span class="ms">1 Jahr ${esc(pct(f.perf?.y1, 1))}</span>
    <span class="mq">Stand ${esc(dmy(t.datum).slice(0, 6))} · ${esc(f.kurz)}</span></li>`; }).join('');
}

/* ---------- Fondsliste ---------- */
function gefiltert(ohne) {
  const f = S.f, w = norm(f.q).split(' ').filter(Boolean);
  let l = [...S.fonds.values()];
  if (f.typ === 'etf') l = l.filter(x => x.typ === 'ETF'); else if (f.typ === 'fonds') l = l.filter(x => x.typ !== 'ETF');
  if (f.klasse && ohne !== 'klasse') l = l.filter(x => x.klasse === f.klasse);
  if (f.kvg && ohne !== 'kvg') l = l.filter(x => x.kvg === f.kvg);
  if (f.region) l = l.filter(x => x.region === f.region);
  if (f.avd) l = l.filter(x => x.avd === true);  // darf in ein Altersvorsorgedepot
  if (f.sri.length && ohne !== 'sri') l = l.filter(x => f.sri.includes(x.sri));
  if (w.length) l = l.filter(x => { const h = norm([x.kurz, x.name, x.isin, x.wkn, x.kvg, x.index, artLang(x)].join(' ')); return w.every(t => h.includes(t)); });
  if (ohne) return l;
  const per = f.per;
  const SO = {
    vol: (a, b) => nz(b.vol, 0) - nz(a.vol, 0),
    perf: (a, b) => nz(perfVon(b, per), -1e9) - nz(perfVon(a, per), -1e9),
    ter: (a, b) => nz(a.ter, 1e9) - nz(b.ter, 1e9),
    risk: (a, b) => nz(a.sri, 9) - nz(b.sri, 9) || nz(a.risk?.v3, 1e9) - nz(b.risk?.v3, 1e9),
    kvg: (a, b) => String(a.kvg || '~').localeCompare(String(b.kvg || '~'), 'de') || nz(b.vol, 0) - nz(a.vol, 0),
    neu: (a, b) => String(b.auflage || '').localeCompare(String(a.auflage || '')),
    name: (a, b) => String(a.kurz).localeCompare(String(b.kurz), 'de')};
  const s = SO[f.sort] || SO.vol;
  return l.sort((a, b) => s(a, b) || String(a.kurz).localeCompare(String(b.kurz), 'de'));
}
function zeile(f) {
  const per = S.f.per, p = perfVon(f, per);
  const an = VGL().hat(vglKey(f.isin)), St = window.anlageSteuerung;
  const sub = [typText(f), f.kvg, [artKurz(f), ['offen', 'sonst'].includes(immoArt(f)) ? '' : REGION[f.region]].filter(Boolean).join(' '), f.ertrag === 'aus' ? 'ausschüttend' : 'thesaurierend', rueckgabe(f)?.marke].filter(Boolean).join(' · ');
  return `<li class="frow${St?.hoch('fonds', f.isin) ? ' hoch' : ''}" data-isin="${esc(f.isin)}">${logo(f, 'lg-row')}
    <div class="fmain"><h3><a class="fpick" href="${href(f.isin)}">${esc(f.kurz)}</a>${St?.marken('fonds', f.isin) || ''}</h3><p class="fsub">${esc(sub)}</p></div>
    <div class="fk k1"><b class="${perfKlasse(p)}">${esc(pct(p))}</b><span>${esc(PERL[per][2])}</span></div>
    <div class="fk k2"><b>${esc(pz(f.ter))}</b><span>Kosten p. a.</span></div>
    <div class="fk k3"><b class="sri">${esc(f.sri ?? '–')}</b><span>Risiko</span></div>
    <label class="fcmp"><input type="checkbox" data-cmp="${esc(f.isin)}"${an ? ' checked' : ''}><span>Vergleich<span class="sr">: ${esc(kn(f))}</span></span></label></li>`;
}
function liste() {
  const ul = $('fliste');
  if (!ul) return;
  if (!S.fonds.size) { ul.innerHTML = `<li class="leer">${esc(S.fehler || 'Fonds werden geladen …')}</li>`; $('fcount').textContent = ''; $('fmehr').hidden = true; return; }
  klassenZeigen();
  const l = gefiltert();
  S.liste = l;
  zaehler();
  const n = Math.min(l.length, S.n);
  let html = '';
  if (S.f.sort === 'kvg') {
    const anz = new Map();
    for (const f of l) anz.set(f.kvg, (anz.get(f.kvg) || 0) + 1);
    let vorher = null;
    for (const f of l.slice(0, n)) {
      if (f.kvg !== vorher) {
        vorher = f.kvg;
        const k = anz.get(f.kvg);
        html += `<li class="fgrp">${logo(f, 'lg-grp')}<b>${esc(f.kvg || 'Ohne Angabe')}</b><span class="n">${esc(nf(0).format(k))} Fonds</span></li>`;
      }
      html += zeile(f);
    }
  } else {
    // Vorgaben aus dem Admin (nur öffentliche Seite): Angeheftete zuerst (nicht beim Sortieren nach Fondsgesellschaft)
    const St = window.anlageSteuerung;
    html = (St ? St.vorn('fonds', l, f => f.isin) : l).slice(0, n).map(zeile).join('');
  }
  ul.innerHTML = l.length ? html
    : `<li class="leer">${S.f.sri.length ? `Keine Fonds mit Risikoklasse ${sriText(S.f.sri)} in dieser Auswahl.` : 'Keine Fonds gefunden.'} <button type="button" class="linkbtn" data-reset>Suche und Filter zurücksetzen</button></li>`;
  const gefilt = S.f.q || S.f.typ || S.f.klasse || S.f.kvg || S.f.region || S.f.avd || S.f.sri.length;
  $('fcount').textContent = (gefilt ? `${nf(0).format(l.length)} von ${nf(0).format(S.fonds.size)} Fonds` : `${nf(0).format(S.fonds.size)} Fonds und ETFs`)
    + (S.f.sri.length ? ` · Risikoklasse ${sriText(S.f.sri)}` : '') + ` · sortiert nach ${SORT_TXT[S.f.sort] || 'Fondsvolumen'}`;
  const rest = l.length - n;
  $('fmehr').hidden = rest <= 0;
  $('fmehr').textContent = `Weitere ${Math.min(30, rest)} anzeigen`;
}
// Auf der Risikoskala stehen nur Klassen, in denen es überhaupt Fonds gibt. Verschwindet eine, fällt sie auch aus der Auswahl
function klassenZeigen() {
  const da = new Set([...S.fonds.values()].map(f => f.sri));
  for (const inp of document.querySelectorAll('#fsri input')) inp.hidden = inp.nextElementSibling.hidden = !da.has(+inp.value);
  if (S.da && S.f.sri.some(k => !da.has(k))) { S.f.sri = S.f.sri.filter(k => da.has(k)); steuerSetzen(); }
  // Der Haken fürs Altersvorsorgedepot steht nur da, wenn es Angaben dazu gibt
  const avd = [...S.fonds.values()].some(f => f.avd === true);
  $('favd').closest('.checks').hidden = !avd;
  if (S.da && !avd && S.f.avd) { S.f.avd = false; steuerSetzen(); }
}
// Anzahl je Fondsart (Knöpfe), je Risikoklasse (Skala) und je Anbieter (Auswahl), jeweils unter den übrigen Filtern
let kvgKey = '';
function zaehler() {
  const proK = new Map(), lk = gefiltert('klasse');
  for (const f of lk) proK.set(f.klasse, (proK.get(f.klasse) || 0) + 1);
  for (const inp of document.querySelectorAll('input[name=fklasse]')) {
    const n = inp.value ? (proK.get(inp.value) || 0) : lk.length;
    const c = inp.nextElementSibling?.querySelector('.cnt');
    if (c) c.textContent = nf(0).format(n);
    inp.disabled = !!inp.value && !n && S.f.klasse !== inp.value;
  }
  // jede gezeigte Risikoklasse bleibt wählbar, auch wenn die übrigen Filter gerade keinen Fonds übrig lassen
  const proS = new Map();
  for (const f of gefiltert('sri')) proS.set(f.sri ?? 0, (proS.get(f.sri ?? 0) || 0) + 1);
  for (const inp of document.querySelectorAll('#fsri input')) inp.nextElementSibling.querySelector('.cnt').textContent = nf(0).format(proS.get(+inp.value) || 0);
  const ohneK = S.f.sri.length ? proS.get(0) || 0 : 0;
  $('frisn').hidden = !ohneK;
  $('frisn').textContent = ohneK ? `${nf(0).format(ohneK)} Fonds ohne Angabe zur Risikoklasse ${ohneK === 1 ? 'steht' : 'stehen'} nur unter „Alle“.` : '';
  const sel = $('fkvg');
  if (!sel) return;
  const alle = [...new Set([...S.fonds.values()].map(f => f.kvg).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de'));
  const key = alle.join('|');
  if (key !== kvgKey) {
    kvgKey = key;
    sel.innerHTML = '<option value="">Alle Anbieter</option>' + alle.map(k => `<option value="${esc(k)}">${esc(k)}</option>`).join('');
    if (S.f.kvg && !alle.includes(S.f.kvg)) S.f.kvg = '';
    sel.value = S.f.kvg;
  }
  const proA = new Map(), la = gefiltert('kvg');
  for (const f of la) proA.set(f.kvg, (proA.get(f.kvg) || 0) + 1);
  for (const o of sel.options) {
    const n = o.value ? (proA.get(o.value) || 0) : la.length;
    o.textContent = (o.value || 'Alle Anbieter') + ` (${nf(0).format(n)})`;
  }
}
function steuerSetzen() {
  const f = S.f;
  if ($('fq').value !== f.q && document.activeElement !== $('fq')) $('fq').value = f.q;
  for (const [name, v] of [['ftyp', f.typ], ['fper', f.per], ['fklasse', f.klasse]]) { const r = document.querySelector(`input[name=${name}][value="${v}"]`); if (r) r.checked = true; }
  $('fregion').value = f.region; $('fsort').value = f.sort; $('favd').checked = f.avd;
  for (const inp of document.querySelectorAll('#fsri input')) inp.checked = f.sri.includes(+inp.value);
  $('fr-alle').setAttribute('aria-pressed', String(!f.sri.length));
  if ([...$('fkvg').options].some(o => o.value === f.kvg)) $('fkvg').value = f.kvg;
}
function filterNeu() {
  S.f = {q: $('fq').value.slice(0, 80), typ: document.querySelector('input[name=ftyp]:checked')?.value || '',
    klasse: document.querySelector('input[name=fklasse]:checked')?.value || '', kvg: $('fkvg').value,
    region: $('fregion').value, avd: $('favd').checked, sri: sriWahl([...document.querySelectorAll('#fsri input:checked')].map(i => +i.value)),
    sort: $('fsort').value, per: document.querySelector('input[name=fper]:checked')?.value || 'y1'};
  $('fr-alle').setAttribute('aria-pressed', String(!S.f.sri.length));
  S.n = 30;
  merke('fondsFilter', Object.assign({}, S.f, {q: ''}));
  liste();
}

/* ---------- Vergleichsauswahl (gemeinsame Liste in vergleich.js) ---------- */
const VGL = () => window.anlageVergleich;
const vglKey = isin => 'fd:' + isin;
function haekchen() { document.querySelectorAll('#fliste input[data-cmp]').forEach(c => { c.checked = VGL().hat(vglKey(c.dataset.cmp)); }); }

/* ---------- Diagramme ---------- */
function nice(a, b, n) {
  const span = b - a;
  if (!(span > 0)) return [a];
  const s0 = span / n, mag = 10 ** Math.floor(Math.log10(s0)), q = s0 / mag;
  const st = (q <= 1 ? 1 : q <= 2 ? 2 : q <= 2.5 ? 2.5 : q <= 5 ? 5 : 10) * mag;
  const out = [];
  for (let v = Math.ceil(a / st) * st; v <= b + st * 1e-9; v += st) out.push(+v.toFixed(10));
  return out;
}
function xTicks(t0, t1, n, zeit) {
  const span = t1 - t0, D = 864e5, out = [], seen = new Set();
  const fmt = zeit ? t => ZEIT.format(t) : span <= 100 * D ? t => { const d = new Date(t); return `${d.getUTCDate()}. ${MON[d.getUTCMonth()]}`; }
    : span <= 3 * 365 * D ? t => { const d = new Date(t); return `${MON[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(2)}`; }
      : t => String(new Date(t).getUTCFullYear());
  for (let i = 0; i <= n; i++) {
    const t = t0 + span * i / n, s = fmt(t);
    if (!seen.has(s)) { seen.add(s); out.push([t, s]); }
  }
  return out;
}
const naechster = (ts, t) => {
  let lo = 0, hi = ts.length - 1;
  if (hi < 0) return -1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (ts[m] < t) lo = m + 1; else hi = m; }
  return lo > 0 && Math.abs(ts[lo - 1] - t) < Math.abs(ts[lo] - t) ? lo - 1 : lo;
};
/* Linien-Diagramm mit Fadenkreuz. reihen: [{name, cls, pts: [[t, wert], ...]}], opt: {fmt, proz, label, flaeche, rot,
   xt: n => [[t, Text], ...] eigene Marken unten, y: [von, bis] mindestens zeigen, band: [oben, unten] färbt, wo die Reihe unten unter der Reihe oben liegt,
   letzteOben: Im Kasten am Fadenkreuz steht die letzte Reihe zuerst, leer: Text, wenn es nichts zu zeichnen gibt} */
function linie(box, reihen, opt) {
  reihen = reihen.filter(r => r.pts && r.pts.length > 1);
  if (!reihen.length) {
    box._alt?.abort();
    for (const a of ['role', 'aria-label', 'tabindex']) box.removeAttribute(a);
    box.innerHTML = `<p class="leer">${esc(opt.leer || 'Für diesen Zeitraum gibt es zu wenige Kurse.')}</p>`;
    return;
  }
  const W = Math.max(280, Math.round(box.clientWidth || 640)), H = opt.h || (W < 560 ? 220 : 290);
  const M = {t: 12, r: W < 560 ? 50 : 60, b: 28, l: 4};
  let t0 = Infinity, t1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const r of reihen) for (const [t, v] of r.pts) { if (t < t0) t0 = t; if (t > t1) t1 = t; if (v < y0) y0 = v; if (v > y1) y1 = v; }
  if (opt.proz) { y0 = Math.min(y0, 0); y1 = Math.max(y1, 0); }
  if (ok(opt.ref)) { y0 = Math.min(y0, opt.ref); y1 = Math.max(y1, opt.ref); }
  if (opt.y) { y0 = Math.min(y0, opt.y[0]); y1 = Math.max(y1, opt.y[1]); }
  if (y1 - y0 < 1e-9) { y1 += Math.abs(y1) * .01 || 1; y0 -= Math.abs(y0) * .01 || 1; }
  const pad = (y1 - y0) * .08; y0 -= pad; y1 += pad;
  let n = W < 560 ? 3 : 4, yt = nice(y0, y1, n);
  while (yt.length < 3 && ++n < 12) yt = nice(y0, y1, n);  // zwei Linien sind zu wenig zum Ablesen
  const yl = yt.map(v => opt.tick ? opt.tick(v) : opt.fmt(v));
  M.r = Math.max(M.r, 13 + Math.max(...yl.map(s => [...s].reduce((n, c) => n + (/[\s.,]/.test(c) ? 3.5 : 7), 0))));  // Platz für lange Beschriftungen wie „100.000 €“
  const pw = W - M.l - M.r, ph = H - M.t - M.b;
  const X = t => M.l + (t1 === t0 ? pw / 2 : (t - t0) / (t1 - t0) * pw);
  const Y = v => M.t + (1 - (v - y0) / (y1 - y0)) * ph;
  const xt = opt.xt ? opt.xt(W < 560 ? 3 : 5) : xTicks(t0, t1, W < 560 ? 3 : 5, opt.zeit);
  const f1 = v => Math.round(v * 10) / 10;
  let g = '';
  yt.forEach((v, i) => { g += `<line class="gl" x1="${M.l}" x2="${W - M.r + 6}" y1="${f1(Y(v))}" y2="${f1(Y(v))}"/><text class="ax" x="${W - M.r + 10}" y="${f1(Y(v) + 4)}">${esc(yl[i])}</text>`; });
  if (opt.proz) g += `<line class="bl" x1="${M.l}" x2="${W - M.r + 6}" y1="${f1(Y(0))}" y2="${f1(Y(0))}"/>`;
  if (ok(opt.ref)) g += `<line class="rl" x1="${M.l}" x2="${W - M.r + 6}" y1="${f1(Y(opt.ref))}" y2="${f1(Y(opt.ref))}"/>`;
  xt.forEach(([t, s], i) => { g += `<text class="ax" x="${f1(X(t))}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === xt.length - 1 && !opt.xt ? 'end' : 'middle'}">${esc(s)}</text>`; });
  let lines = '';
  if (opt.band) {
    const [o, u] = opt.band.map(k => reihen[k].pts);
    if (o.some(([, v], i) => v - u[i][1] > (y1 - y0) * .002)) {
      const rand = [...o, ...o.map(([t, v], i) => [t, Math.min(v, u[i][1])]).reverse()];
      lines += `<path class="bd" d="${rand.map(([t, v], i) => (i ? 'L' : 'M') + f1(X(t)) + ',' + f1(Y(v))).join('')}Z"/>`;
    }
  }
  for (const r of reihen) {
    const d = r.pts.map(([t, v], i) => (i ? 'L' : 'M') + f1(X(t)) + ',' + f1(Y(v))).join('');
    if (opt.flaeche && reihen.length === 1) {
      const basis = opt.proz ? Y(0) : M.t + ph;
      lines += `<path class="ar ${r.cls}" d="${d}L${f1(X(r.pts[r.pts.length - 1][0]))},${f1(basis)}L${f1(X(r.pts[0][0]))},${f1(basis)}Z"/>`;
    }
    lines += `<path class="ln ${r.cls}" d="${d}"/>`;
    const [lt, lv] = r.pts[r.pts.length - 1];
    lines += `<circle class="dot ${r.cls}" r="4" cx="${f1(X(lt))}" cy="${f1(Y(lv))}"/>`;
  }
  const xd = reihen.map(r => `<circle class="dot xd ${r.cls}" r="4.5" visibility="hidden"/>`).join('');
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">${g}${lines}<line class="xh" y1="${M.t}" y2="${M.t + ph}" visibility="hidden"/>${xd}<rect class="hit" x="0" y="0" width="${W}" height="${H}" fill="transparent"/></svg><div class="tip" hidden></div>`;
  box.tabIndex = 0;
  box.setAttribute('role', 'img');
  box.setAttribute('aria-label', opt.label || '');
  const svg = box.querySelector('svg'), tip = box.querySelector('.tip'), xh = box.querySelector('.xh'), dots = [...box.querySelectorAll('.xd')];
  const ts = reihen.map(r => r.pts.map(p => p[0]));
  const alleT = [...new Set(ts.flat())].sort((a, b) => a - b);
  let cur = -1;
  function an(t) {
    let tx = null;
    const rows = [];
    reihen.forEach((r, i) => {
      const j = naechster(ts[i], t);
      if (j < 0) return;
      const [pt, pv] = r.pts[j];
      dots[i].setAttribute('cx', f1(X(pt))); dots[i].setAttribute('cy', f1(Y(pv))); dots[i].setAttribute('visibility', 'visible');
      if (tx === null) tx = pt;
      rows.push([r, pv]);
    });
    if (tx === null) return;
    xh.setAttribute('x1', f1(X(tx))); xh.setAttribute('x2', f1(X(tx))); xh.setAttribute('visibility', 'visible');
    const mehr = reihen.length > 1;
    if (opt.letzteOben) rows.reverse();
    tip.innerHTML = `<span class="tl">${esc(opt.tl ? opt.tl(tx) : opt.zeit ? ZEIT.format(tx) + ' Uhr' : datumLang(tx))}</span>` + rows.map(([r, v]) =>
      `<span class="trw">${mehr ? `<i class="${r.cls}"></i>` : ''}<b>${esc(opt.fmt(v))}</b>${mehr ? `<span class="tl">${esc(r.name)}</span>` : ''}</span>`).join('');
    tip.hidden = false;
    const bw = box.clientWidth, bx = X(tx) / W * bw, tw = tip.offsetWidth;
    tip.style.left = Math.max(0, Math.min(bw - tw, bx > bw / 2 ? bx - tw - 14 : bx + 14)) + 'px';
  }
  function aus() { tip.hidden = true; xh.setAttribute('visibility', 'hidden'); dots.forEach(d => d.setAttribute('visibility', 'hidden')); }
  const zuT = e => { const r = svg.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width * W; return t0 + (x - M.l) / pw * (t1 - t0); };
  svg.addEventListener('pointermove', e => an(zuT(e)));
  svg.addEventListener('pointerdown', e => an(zuT(e)));
  svg.addEventListener('pointerleave', aus);
  // Neu gezeichnet wird oft in denselben Kasten: Was zum alten Bild gehört, hört auf
  box._alt?.abort();
  const {signal} = box._alt = new AbortController();
  box.addEventListener('focus', () => { cur = alleT.length - 1; an(alleT[cur]); }, {signal});
  box.addEventListener('blur', aus, {signal});
  box.addEventListener('keydown', e => {
    const k = e.key;
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(k)) return;
    e.preventDefault();
    cur = k === 'Home' ? 0 : k === 'End' ? alleT.length - 1 : Math.max(0, Math.min(alleT.length - 1, cur + (k === 'ArrowLeft' ? -1 : 1) * Math.max(1, Math.round(alleT.length / 60))));
    an(alleT[cur]);
  }, {signal});
}
/* Säulen je Zeitraum (wenn noch kein Kursverlauf da ist) */
function saeulen(box, f) {
  const per = ['w1', 'm1', 'm3', 'm6', 'y1', 'y3', 'y5'].filter(k => ok(f.perf?.[k]));
  if (!per.length) { box.innerHTML = '<p class="leer">Noch keine Wertentwicklung vorhanden.</p>'; return; }
  const W = Math.max(280, Math.round(box.clientWidth || 640)), H = W < 560 ? 220 : 260;
  const M = {t: 26, b: 30, l: 4, r: 4};
  const vs = per.map(k => f.perf[k]);
  let lo = Math.min(0, ...vs), hi = Math.max(0, ...vs);
  if (hi - lo < 1e-9) hi = 1;
  const ph = H - M.t - M.b, Y = v => M.t + (1 - (v - lo) / (hi - lo)) * ph;
  const bw = (W - M.l - M.r) / per.length, sw = Math.min(24, bw * .5);
  let s = `<line class="bl" x1="${M.l}" x2="${W - M.r}" y1="${Y(0)}" y2="${Y(0)}"/>`;
  per.forEach((k, i) => {
    const v = f.perf[k], x = M.l + bw * i + (bw - sw) / 2, y0 = Y(0), y1 = Y(v), h = Math.max(1, Math.abs(y1 - y0)), pos = v >= 0;
    const r = Math.min(4, h, sw / 2);
    const top = pos ? y0 - h : y0;
    const d = pos
      ? `M${x},${y0}V${top + r}Q${x},${top} ${x + r},${top}H${x + sw - r}Q${x + sw},${top} ${x + sw},${top + r}V${y0}Z`
      : `M${x},${y0}V${y0 + h - r}Q${x},${y0 + h} ${x + r},${y0 + h}H${x + sw - r}Q${x + sw},${y0 + h} ${x + sw},${y0 + h - r}V${y0}Z`;
    s += `<path class="col ${pos ? 'pos' : 'neg'}" d="${d}"/>`;
    s += `<text class="vl" x="${x + sw / 2}" y="${pos ? top - 6 : y0 - 6}" text-anchor="middle">${esc(pct(v, 1))}</text>`;
    s += `<text class="ax" x="${x + sw / 2}" y="${H - 6}" text-anchor="middle">${esc(PERL[k][1])}</text>`;
  });
  box.removeAttribute('tabindex');
  box.setAttribute('role', 'img');
  box.setAttribute('aria-label', 'Wertentwicklung: ' + per.map(k => `${PERL[k][2]} ${pct(f.perf[k], 1)}`).join(', '));
  box.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">${s}</svg>`;
}
// zeichen: Funktion, die zu einem Namen ein kleines Logo liefert (nur bei den größten Positionen)
function balken(rows, fmt, max, zeichen) {
  const m = max ?? Math.max(...rows.map(r => r[1]), 1e-9);
  return `<ol class="bars${zeichen ? ' mitlogo' : ''}">${rows.map(([n, v]) => `<li>${zeichen ? zeichen(n) : ''}<span class="bn">${esc(n)}</span><span class="bt"><i style="width:${Math.max(0.6, Math.min(100, v / m * 100)).toFixed(2)}%"></i></span><b>${esc(fmt(v))}</b></li>`).join('')}</ol>`;
}
function segbar(rows) {
  const sum = rows.reduce((a, r) => a + r[1], 0) || 1;
  const teile = rows.filter(r => r[1] > 0);
  return `<div class="segbar" role="img" aria-label="${esc(teile.map(([n, v]) => `${n} ${pz(v, 1)}`).join(', '))}">${teile.map(([n, v]) =>
    `<i class="${ANLAGE_CLS[n] || 'a4'}" style="flex:${(v / sum * 100).toFixed(3)} 1 0">${v / sum >= .14 ? `<span>${esc(pz(v, 0))}</span>` : ''}</i>`).join('')}</div>
    <ul class="legend">${teile.map(([n, v]) => `<li><i class="${ANLAGE_CLS[n] || 'a4'}"></i>${esc(n)} ${esc(pz(v, 1))}</li>`).join('')}</ul>`;
}

/* ---------- Weltkarte ---------- */
const STUFEN = [0.5, 2, 5, 10, 25];
const stufe = w => { let i = 0; while (i < STUFEN.length && w >= STUFEN[i]) i++; return i + 1; };
const STUFE_TXT = ['unter 0,5 %', '0,5 bis 2 %', '2 bis 5 %', '5 bis 10 %', '10 bis 25 %', 'ab 25 %'];
function weltDaten() {
  if (!S.welt) S.welt = fetch('karte/welt.json').then(r => (r.ok ? r.json() : Promise.reject(new Error(r.status)))).catch(e => { S.welt = null; throw e; });
  return S.welt;
}
async function karte(box, laender) {
  let w;
  try { w = await weltDaten(); } catch { box.innerHTML = '<p class="leer">Die Weltkarte konnte nicht geladen werden. Die Länder stehen in der Liste.</p>'; return; }
  if (!box.isConnected) return;
  const anteil = new Map(laender.map(([c, v]) => [c, v]));
  const name = c => LAND(c) || (w.namen && w.namen[c]) || c;
  let s = '';
  w.laender.forEach((l, i) => {
    const v = anteil.get(l.id);
    s += `<path d="${esc(l.d)}" class="${v ? 'k' + stufe(v) : 'k0'}" data-i="${i}"/>`;
  });
  w.punkte.forEach((p, i) => { const v = anteil.get(p.id); if (v) s += `<circle cx="${p.x}" cy="${p.y}" r="3.6" class="pt k${stufe(v)}" data-p="${i}"/>`; });
  const top = laender.slice(0, 3).map(([c, v]) => `${name(c)} ${pz(v, 1)}`).join(', ');
  box.innerHTML = `<svg viewBox="0 0 ${w.w} ${w.h}" aria-hidden="true">${s}</svg><div class="tip" hidden></div>`;
  box.tabIndex = 0;
  box.setAttribute('role', 'img');
  box.setAttribute('aria-label', `Weltkarte der Länder-Anteile. Am größten: ${top}. Mit den Pfeiltasten durch die Länder gehen.`);
  const svg = box.querySelector('svg'), tip = box.querySelector('.tip');
  let akt = null, idx = -1;
  const reihenfolge = laender.map(([c]) => c);
  function zeigeLand(el, code, cx, cy) {
    if (akt) akt.classList.remove('on');
    akt = el;
    if (el) { el.classList.add('on'); el.parentNode.appendChild(el); }
    const v = anteil.get(code);
    tip.innerHTML = `<b>${esc(v ? pz(v, v < 1 ? 2 : 1) : 'kein Anteil')}</b><span class="tl">${esc(name(code))}</span>`;
    tip.hidden = false;
    const bw = box.clientWidth, tw = tip.offsetWidth, th = tip.offsetHeight;
    tip.style.left = Math.max(0, Math.min(bw - tw, cx - tw / 2)) + 'px';
    tip.style.top = Math.max(0, cy - th - 12) + 'px';
  }
  function aus() { if (akt) akt.classList.remove('on'); akt = null; tip.hidden = true; }
  const posVon = el => { const r = el.getBoundingClientRect(), b = box.getBoundingClientRect(); return [r.left - b.left + r.width / 2, r.top - b.top + r.height / 2]; };
  svg.addEventListener('pointermove', e => {
    const el = e.target.closest('[data-i],[data-p]');
    if (!el) { aus(); return; }
    const code = el.dataset.i != null ? w.laender[+el.dataset.i].id : w.punkte[+el.dataset.p].id;
    if (!code) { aus(); return; }
    const b = box.getBoundingClientRect();
    zeigeLand(el, code, e.clientX - b.left, e.clientY - b.top);
  });
  svg.addEventListener('pointerleave', aus);
  box.addEventListener('blur', aus);
  box.addEventListener('keydown', e => {
    if (e.key === 'Escape') { aus(); return; }
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key) || !reihenfolge.length) return;
    e.preventDefault();
    idx = (idx + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 1) + reihenfolge.length) % reihenfolge.length;
    const code = reihenfolge[idx];
    const li = w.laender.findIndex(l => l.id === code), pi = w.punkte.findIndex(p => p.id === code);
    const el = li >= 0 ? svg.querySelector(`[data-i="${li}"]`) : pi >= 0 ? svg.querySelector(`[data-p="${pi}"]`) : null;
    if (!el) { tip.innerHTML = `<b>${esc(pz(anteil.get(code), 1))}</b><span class="tl">${esc(name(code))} (nicht auf der Karte)</span>`; tip.hidden = false; tip.style.left = '8px'; tip.style.top = '8px'; return; }
    const [x, y] = posVon(el);
    zeigeLand(el, code, x, y);
  });
}

/* ---------- Kosten ---------- */
function kosten(f, A, J, r, mitAA) {
  const aa = mitAA && ok(f.aa) ? f.aa / 100 : 0, ter = ok(f.ter) ? f.ter / 100 : 0;
  const inv = A / (1 + aa);
  let mit = inv, ohne = A, kTer = 0;
  for (let j = 0; j < J; j++) { const g = mit * (1 + r); const c = g * ter; kTer += c; mit = g - c; ohne *= 1 + r; }
  return {aa: A - inv, ter: kTer, weniger: ohne - mit, mit, ohne};
}
function alternative(f) {
  const etfs = [...S.fonds.values()].filter(x => x.typ === 'ETF' && x.isin !== f.isin && ok(x.ter) && !x.hedged);
  let l = f.index ? etfs.filter(x => x.index === f.index) : [];
  if (!l.length) l = etfs.filter(x => x.klasse === f.klasse && x.region === f.region && nz(x.vol, 0) >= 5e8);
  if (!l.length && f.klasse === 'misch') l = etfs.filter(x => /LifeStrategy/i.test(x.name));
  l.sort((a, b) => a.ter - b.ter || nz(b.vol, 0) - nz(a.vol, 0));
  const a = l[0];
  return a && (a.ter < nz(f.ter, 0) - 1e-9 || nz(f.aa, 0) > 0) ? a : null;
}

/* ---------- Fonds-Detail ---------- */
let dIsin = null, dF = null, dInfo = null;   // gezeigter Fonds, seine Daten und Angaben beim letzten Zeichnen
function beschreibung(f, info) {
  const l = info?.laender || [], sek = info?.sektoren || [], an = info?.anlage || [];
  const teile = [];
  if (istIndex(f)) { const wer = f.typ === 'ETF' ? 'ETF' : 'Fonds'; teile.push(indexName(f) ? `Der ${wer} bildet den Index ${indexName(f)} nach` : `Der ${wer} bildet einen Index nach`); }
  else teile.push(`Ein aktiv verwalteter ${aktivEtf(f) ? 'ETF' : IMMO[immoArt(f)]?.[2] || FONDSART[f.klasse] || 'Fonds'} von ${f.kvg}: Das Fondsmanagement wählt die Anlagen selbst aus`);
  let s = teile[0];
  if (ok(f.pos) && f.pos > 0) s += ` und hält ${nf(0).format(f.pos)} ${immoArt(f) === 'offen' ? 'Positionen' : 'Wertpapiere'}${l.length ? ` aus ${l.length} ${l.length === 1 ? 'Land' : 'Ländern'}` : ''}`;
  s += '.';
  if (l.length) s += ` Am stärksten vertreten: ${l.slice(0, 3).map(([c, v]) => `${LAND(c)} (${pz(v, 1)})`).join(', ')}.`;
  if (sek.length) s += ` Größte Branche ist ${sek[0][0]} mit ${pz(sek[0][1], 1)}.`;
  const ak = an.filter(([n]) => n !== 'Aktien' && n !== 'Liquidität' && n !== 'Sonstiges');
  if (an.length && (an[0][0] !== 'Aktien' || ak.length)) s += ` Aufteilung: ${an.slice(0, 3).map(([n, v]) => `${pz(v, 0)} ${n}`).join(', ')}.`;
  if (ok(f.top10) && f.top10 > 0) s += ` Die zehn größten Positionen machen ${pz(f.top10, 1)} aus.`;
  return s;
}
function detail(isin) {
  const body = $('dbody');
  if (!body) return;
  const f = S.fonds.get(isin);
  if (!f) {
    dIsin = null;
    body.innerHTML = !S.da && !S.fehler ? '<p class="leer">Fonds wird geladen …</p>'
      : `<h1 tabindex="-1" class="dleer">Diesen Fonds gibt es hier noch nicht</h1><p class="lead2">ISIN ${esc(isin)}.<span class="nur-claude"> Du kannst ihn in der Fondsliste unten bei „Fonds nicht dabei?“ vormerken.</span></p><p><a class="pill" href="#fonds">Zur Fondsliste</a></p>`;
    return;
  }
  if (dIsin === isin && (dF.h || dF.aktualisiert) === (f.h || f.aktualisiert)) return;
  const neu = dIsin !== isin;
  if (neu) { S.dper = ok(f.perf?.y1) ? 'y1' : 'max'; dInfo = null; }
  // Neue Zahlen für den offenen Fonds: nur austauschen, was sich geändert hat. Eingaben, Aufgeklapptes und die Scrollposition bleiben;
  // Kurs und Kursverlauf (.dkurs) zeichnen sich unten an Ort und Stelle neu
  const teile = detailTeile(f), vorher = neu ? [] : detailTeile(dF);
  dIsin = isin; dF = f;
  if (vorher.length !== teile.length) { body.innerHTML = teile.join(''); dHier = ''; dSprung = null; dnavPlatz(); markiere(ABSCHNITTE[0][0]); if (!neu) woBinIch(); }
  else teile.forEach((t, i) => { if (t !== vorher[i] && !body.children[i].matches('.dkurs')) body.children[i].outerHTML = t; });
  kursKopf(f);
  zeichneKurs(f);
  rechner(f);
  sparRechner(f);
  risiko(f);
  fakten(f, dInfo);
  holeInfo(isin).then(info => { if (dIsin === isin) infoZeigen(f, info); });
  holeKurse(isin).then(k => { if (dIsin === isin) { kursKopf(f); zeichneKurs(f); risiko(f); } });
}
/* Leiste mit den Abschnitten der Fondsseite: springt genau hin und zeigt beim Rollen, wo man gerade ist.
   Nach einem Klick gilt der angeklickte, bis jemand selbst rollt: Ganz unten auf der Seite kommt er vielleicht nicht bis nach oben */
const ABSCHNITTE = [['dkurs', 'Kurs'], ['dwh', 'Wertentwicklung'], ['dih', 'Länder'], ['dpos', 'Größte Positionen'], ['dch', 'Kosten'], ['dsph', 'Sparplan'], ['drh', 'Risiko'], ['dsh', 'Steckbrief']];
let dHier = '', dSprung = null, dBild = 0;
// Am Computer bleibt die Leiste beim Rollen genau dort stehen, wo sie am Anfang steht: Sonst läge nach dem ersten Klick ein anderer Eintrag unter der Maus.
// Es zählt die Lage im Layout, beim Hereinfliegen ist die Seite kurz kleiner und gekippt
function dnavPlatz() {
  const nav = $('dnav');
  let y = 0;
  for (let e = $('dbody'); e; e = e.offsetParent) y += e.offsetTop;
  if (nav && nav.style.getPropertyValue('--do') !== y + 'px') nav.style.setProperty('--do', y + 'px');
}
function markiere(id) {
  const ul = $('dnav')?.firstElementChild;
  if (!ul || dHier === id) return;
  dHier = id;
  for (const b of ul.querySelectorAll('button')) {
    if (b.dataset.zu !== id) { b.removeAttribute('aria-current'); continue; }
    b.setAttribute('aria-current', 'location');
    if (ul.scrollWidth > ul.clientWidth) ul.scrollTo({left: b.offsetLeft - (ul.clientWidth - b.offsetWidth) / 2, behavior: 'auto'});
  }
}
function woBinIch() {
  dBild = 0;
  if (!$('dnav')?.offsetParent) return;
  dnavPlatz();
  const unten = scrollY > 2 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
  if (dSprung) {
    // Der Rollbalken meldet weder Rad noch Klick: Ist der Abschnitt nach der Ankunft nicht mehr am Platz, hat jemand gerollt
    const {ziel, bis} = dSprung, rand = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) + parseFloat(getComputedStyle(ziel).scrollMarginTop);
    const weg = ziel.getBoundingClientRect().top - rand;
    if (Math.abs(weg) < 3 || (unten && weg > 0)) { dSprung.da = true; return; }
    if (!dSprung.da && performance.now() < bis) return;  // noch unterwegs
    dSprung = null;
  }
  markiere((unten ? ABSCHNITTE[ABSCHNITTE.length - 1] : ABSCHNITTE.filter(([id]) => $(id).getBoundingClientRect().top <= innerHeight * .35).pop() || ABSCHNITTE[0])[0]);
}
// Auch ohne Rollen kann sich alles verschieben, zum Beispiel, wenn jemand die Meldung ganz oben schließt
{
  const neuMessen = () => { dBild ||= requestAnimationFrame(woBinIch); };
  for (const t of ['scroll', 'resize']) addEventListener(t, neuMessen, {passive: true});
  new ResizeObserver(neuMessen).observe(document.body);
}
for (const t of ['wheel', 'touchmove', 'pointerdown', 'keydown']) addEventListener(t, () => { dSprung = null; }, {passive: true, capture: true});
$('dbody')?.addEventListener('click', e => {
  const b = e.target.closest('#dnav button'), ziel = b && $(b.dataset.zu);
  if (!ziel) return;
  markiere(b.dataset.zu); dSprung = {ziel, bis: performance.now() + 2500};
  ziel.tabIndex = -1; ziel.focus({preventScroll: true});
  window.anlageRolle(ziel);
});
// Fondsseite als Liste ihrer Teile, je Teil genau ein Element
function detailTeile(f) {
  const sri = f.sri, stopp = rueckgabe(f), alt = zuAlt(f.stand);
  return [`
  <header class="dh">${logo(f, 'lg-hero')}<div class="dht">
    <p class="dkick">${esc(typText(f))} · ${esc(f.kvg)}</p>
    <h1 tabindex="-1">${esc(f.name)}</h1>
    <p class="dids"><span>ISIN ${esc(f.isin)}</span>${f.wkn ? `<span>WKN ${esc(f.wkn)}</span>` : ''}<button type="button" class="linkbtn copy" data-copy="${esc(f.isin)}">ISIN kopieren</button></p>
  </div></header>`, `
  <div class="dact">${VGL().knopf({key: vglKey(f.isin), name: f.name})}<span id="ddok"></span></div>`,
  stopp ? `<div class="note fstopp" role="note"><b>${stopp.art === 'teil' ? 'Rückgabe ist begrenzt' : 'Rückgabe ist gestoppt'}</b><p>${esc(stopp.text)}</p><p class="fsq">Stand ${esc(stopp.stand)}, Quelle: <a href="${esc(stopp.url)}" target="_blank" rel="noopener">${esc(stopp.quelle)}</a>. Ob das noch gilt, sagt dir die Fondsgesellschaft oder deine Bank.</p></div>` : '', `
  <nav class="dnav" id="dnav" aria-label="Auf dieser Seite"><ul>${ABSCHNITTE.map(([id, n]) => `<li><button type="button" data-zu="${id}">${n}</button></li>`).join('')}</ul></nav>`, `
  <section class="box dkurs" id="dkurs" aria-labelledby="dkh">
    <h2 id="dkh" class="sr">Kurs und Kursverlauf</h2>
    <div class="dpreis"><b id="dwert"${f.kurs && ok(f.kurs.wert) ? '' : ' hidden'}>${f.kurs && ok(f.kurs.wert) ? esc(whgZ(f.kurs.wert, f.kurswhg)) : ''}</b><span class="delta" id="ddelta"></span></div>
    <p class="dstand" id="dstand"></p>
    <fieldset class="ctl dper"><legend class="sr">Zeitraum</legend><div class="seg segs" id="dper">${PER.map(([k, s, l]) =>
      `<input type="radio" name="dper" id="dp-${k}" value="${k}"${k === S.dper ? ' checked' : ''}><label for="dp-${k}" title="${esc(l)}"><span aria-hidden="true">${esc(s)}</span><span class="sr">${esc(l)}</span></label>`).join('')}</div></fieldset>
    <div class="chart" id="dchart"></div>
    <p class="cnote" id="dcnote"></p>
  </section>`, `
  <div class="kpis">
    <div class="kpi"><span>Laufende Kosten</span><b>${esc(pz(f.ter))}</b><small>pro Jahr${ok(f.aa) && f.aa > 0 ? ` · Ausgabeaufschlag ${esc(pz(f.aa, f.aa % 1 ? 2 : 0))}` : ''}</small></div>
    <div class="kpi"><span>Risikoklasse</span><b>${sri ? `${sri} von 7` : '–'}</b><small>${sri ? esc(SRI_TXT[sri]) + ' Risiko' : ''}</small></div>
    <div class="kpi"><span>Fondsvolumen</span><b>${esc(gross(f.vol))}</b><small>${f.pos ? esc(nf(0).format(f.pos)) + ' Positionen' : ''}</small></div>
    <div class="kpi"><span>Aufgelegt</span><b>${esc(dmy(f.auflage) || '–')}</b><small>${f.auflage ? 'vor ' + esc(jahreSeit(f.auflage)) : ''}</small></div>
    <div class="kpi"><span>Erträge</span><b>${esc(f.ertrag === 'aus' ? 'Ausschüttend' : 'Thesaurierend')}</b><small>${f.ertrag === 'aus' ? esc(INTERVALL[f.intervall] || '') : 'werden wieder angelegt'}</small></div>
    <div class="kpi"><span>Wertentwicklung 5 Jahre</span><b class="${perfKlasse(f.pa?.y5)}">${ok(f.pa?.y5) ? esc(pct(f.pa.y5)) : '–'}</b><small>${ok(f.pa?.y5) ? 'pro Jahr' + (alt ? `, Stand ${esc(dmy(f.stand))}` : '') : 'noch keine 5 Jahre'}</small></div>
  </div>`, `
  <section class="dsec" aria-labelledby="dwh"><h2 id="dwh">Wertentwicklung</h2>
    <div class="tscroll"><table class="ptab"><thead><tr><th scope="col">Zeitraum</th><th scope="col">Gesamt</th><th scope="col">Pro Jahr</th></tr></thead><tbody>${PER.map(([k, , l]) => {
      const pa = {y1: 'y1', y3: 'y3', y5: 'y5', max: 'max'}[k];
      if (!ok(f.perf?.[k]) || (k === 'd1' && tagAend(f).kurs)) return '';
      return `<tr><th scope="row">${esc(l)}</th><td class="${perfKlasse(f.perf[k])}">${esc(pfeil(f.perf[k]) + pct(f.perf[k]))}</td><td>${pa && ok(f.pa?.[pa]) && k !== 'y1' && (k !== 'max' || ok(f.perf.y1)) ? esc(pct(f.pa[pa])) : ''}</td></tr>`;
    }).join('')}</tbody></table></div>
    <p class="cnote">In ${esc(f.kurswhg && f.kurswhg !== 'EUR' ? f.kurswhg : 'Euro')}, Ausschüttungen wieder angelegt, ohne Ausgabeaufschlag und Depotkosten. Stand ${esc(dmy(f.stand))}. Vergangene Wertentwicklung ist kein verlässlicher Hinweis auf die Zukunft.</p>
  </section>`, `
  <section class="dsec" aria-labelledby="dih"><h2 id="dih">Worin investiert der Fonds?</h2>
    <p class="lead2" id="dbes">${esc(beschreibung(f, null))}</p>
    <div class="box dmap"><h3>Länder</h3><div class="karte" id="dkarte"><p class="leer">Weltkarte wird geladen …</p></div>
      <div class="kleg" aria-hidden="true">${STUFE_TXT.map((t, i) => `<span><i class="k${i + 1}"></i>${esc(t)}</span>`).join('')}<span><i class="k0"></i>nicht enthalten</span></div>
      <div id="dlaender"></div></div>
    <div class="dgrid" id="dpos">
      <div class="box"><h3>Größte Positionen</h3><div id="dtop"><p class="leer">Wird geladen …</p></div></div>
      <div class="box"><h3>Branchen</h3><div id="dsek"><p class="leer">Wird geladen …</p></div></div>
    </div>
    <div class="box"><h3>Anlageklassen</h3><div id="danl"><p class="leer">Wird geladen …</p></div></div>
  </section>`, `
  <section class="dsec" aria-labelledby="dch"><h2 id="dch">Kosten</h2>
    <div class="kpis k3">
      <div class="kpi"><span>Laufende Kosten (TER)</span><b>${esc(pz(f.ter))}</b><small>jedes Jahr, schon im Kurs abgezogen</small></div>
      <div class="kpi"><span>Ausgabeaufschlag</span><b>${ok(f.aa) ? esc(pz(f.aa, f.aa % 1 ? 2 : 0)) : f.typ === 'ETF' ? 'keiner' : '–'}</b><small>${f.typ === 'ETF' ? 'an der Börse fallen Ordergebühren an' : 'einmalig beim Kauf, oft mit Rabatt'}</small></div>
      <div class="kpi"><span>Rücknahmegebühr</span><b>${ok(f.rn) ? (f.rn ? esc(pz(f.rn)) : 'keine') : '–'}</b><small>beim Verkauf an die Fondsgesellschaft</small></div>
    </div>
    <form class="box rech" id="drech" novalidate>
      <h3>Kostenrechner</h3>
      <div class="rgrid">
        <div class="ctl"><label for="rbetrag">Anlagebetrag</label><div class="unit"><input type="text" id="rbetrag" inputmode="numeric" autocomplete="off" value="${esc(nf(0).format(S.rech.betrag))}"><span>€</span></div></div>
        <fieldset class="ctl"><legend>Anlagedauer</legend><div class="seg" id="rjahre">${[5, 10, 20, 30].map(j => `<input type="radio" name="rjahre" id="rj${j}" value="${j}"${S.rech.jahre === j ? ' checked' : ''}><label for="rj${j}">${j} J.</label>`).join('')}</div></fieldset>
        <div class="ctl"><label for="rrendite">Angenommene Rendite</label><select id="rrendite">${[2, 3, 4, 5, 6, 7, 8].map(r => `<option value="${r}"${S.rech.rendite === r ? ' selected' : ''}>${r} % pro Jahr</option>`).join('')}</select></div>
      </div>
      ${ok(f.aa) && f.aa > 0 ? `<label class="chk"><input type="checkbox" id="raa"${S.rech.aa ? ' checked' : ''}> Ausgabeaufschlag zahlen (viele Online-Broker geben Rabatt)</label>` : ''}
      <div id="rerg" aria-live="polite"></div>
      <div class="stx" id="stx-fd" hidden></div>
      <div class="inf" id="inf-fd" hidden></div>
    </form>
  </section>`, `
  <section class="dsec" aria-labelledby="dsph"><h2 id="dsph">Sparplan</h2>
    <form class="box rech" id="dspar" novalidate>
      <h3>Sparplan mit Dynamisierung</h3>
      <p class="rtext sptxt">Bei der Dynamisierung steigt deine Rate jedes Jahr um einen festen Prozentsatz. So hält sie mit der Inflation Schritt, und dein Vermögen verliert nicht an Kaufkraft.</p>
      <div class="rgrid">
        <div class="ctl"><label for="srate">Monatliche Rate</label><div class="unit"><input type="text" id="srate" inputmode="numeric" autocomplete="off" value="${esc(nf(0).format(S.spar.rate))}"><span>€</span></div></div>
        <fieldset class="ctl"><legend>Dauer</legend><div class="seg">${[10, 20, 30, 40].map(j => `<input type="radio" name="sjahre" id="sj${j}" value="${j}"${S.spar.jahre === j ? ' checked' : ''}><label for="sj${j}">${j} J.</label>`).join('')}</div></fieldset>
        <fieldset class="ctl"><legend>Dynamisierung pro Jahr</legend><div class="seg">${[0, 2, 3, 5].map(d => `<input type="radio" name="sdyn" id="sd${d}" value="${d}"${S.spar.dyn === d ? ' checked' : ''}><label for="sd${d}">${d ? d + ' %' : 'keine'}</label>`).join('')}</div></fieldset>
        <div class="ctl"><label for="srendite">Angenommene Rendite</label><select id="srendite">${[2, 3, 4, 5, 6, 7, 8].map(r => `<option value="${r}"${S.spar.rendite === r ? ' selected' : ''}>${r} % pro Jahr</option>`).join('')}</select></div>
        <div class="ctl"><label for="sinfl">Inflation</label><select id="sinfl">${inflOptionen()}</select></div>
      </div>
      <div id="sperg" aria-live="polite"></div>
      <ul class="legend spleg"><li><i class="key s1"></i>Vermögen</li><li><i class="key s2"></i>Kaufkraft in heutigem Geld</li><li><i class="key grau"></i>Eingezahlt</li></ul>
      <div class="chart" id="spchart"></div>
      <div class="stx" id="stx-sp" hidden></div>
      <div class="inf" id="inf-sp" hidden></div>
    </form>
  </section>`, `
  <section class="dsec" aria-labelledby="drh"><h2 id="drh">Risiko</h2>
    <div class="box">
      <h3>Risikoklasse laut Basisinformationsblatt</h3>
      ${sri ? `<div class="srib" role="img" aria-label="Risikoklasse ${sri} von 7">${[1, 2, 3, 4, 5, 6, 7].map(i => `<span class="${i === sri ? 'on' : ''}">${i}</span>`).join('')}</div>
      <div class="srileg"><span>niedriges Risiko</span><span>hohes Risiko</span></div>
      <p class="rtext">Klasse ${sri}: ${esc(SRI_TXT[sri])} Risiko. Die Einstufung beruht vor allem auf den Kursschwankungen der letzten Jahre.</p>` : '<p class="leer">Keine Risikoklasse angegeben.</p>'}
    </div>
    <fieldset class="ctl rper"><legend>Kennzahlen über</legend><div class="seg" id="rper">${[['1', '1 Jahr'], ['3', '3 Jahre'], ['5', '5 Jahre'], ['10', '10 Jahre'], ['max', 'Max']].map(([k, l]) =>
      `<input type="radio" name="rper" id="rp${k}" value="${k}"${S.rper === k ? ' checked' : ''}><label for="rp${k}">${esc(l)}</label>`).join('')}</div></fieldset>
    <div id="rkpi"></div>
    <div class="box ddd" id="dddbox" hidden><h3>Verluste vom Höchststand</h3><div class="chart" id="dddchart"></div><p class="cnote">Wie weit der Kurs jeweils unter seinem bisherigen Höchststand lag.</p></div>
  </section>`, `
  <section class="dsec" aria-labelledby="dsh"><h2 id="dsh">Steckbrief</h2><dl class="facts" id="dfacts"></dl><div id="dklassen"></div>
    <p class="cnote">Daten von <a href="${esc(okUrl(f.quelle) || 'https://www.finanzfluss.de/')}" target="_blank" rel="noopener">finanzfluss.de</a>, zuletzt aktualisiert ${esc(dmy(String(f.aktualisiert || '').slice(0, 10)))}. Angaben ohne Gewähr, keine Anlageberatung.</p>
  </section>`].filter(Boolean);
}
function jahreSeit(iso) {
  const j = (Date.now() - tag(iso)) / (365.25 * 864e5);
  return j < 1 ? `${Math.max(1, Math.round(j * 12))} Monaten` : `${nf(j < 10 ? 1 : 0).format(j)} Jahren`;
}
async function kursKopf(f) {
  const k = await holeKurse(f.isin);
  if (dIsin !== f.isin) return;
  const pts = reihe(k);
  let wert = f.kurs?.wert, datum = f.kurs?.datum, vor = f.kurs?.vortag, zeit = f.kurs?.zeit, art = f.kurs?.art;
  if (pts) {
    wert = pts[pts.length - 1][1]; datum = new Date(pts[pts.length - 1][0]).toISOString().slice(0, 10); vor = pts[pts.length - 2][1];
    zeit = null; art = k.art || art;
    const it = intraTag(k);
    if (it && it.datum === datum) { vor = it.vor || vor; zeit = it.zeit; }
  }
  const nav = art ? art === 'nav' : f.typ !== 'ETF';
  $('dwert').textContent = ok(wert) ? whgZ(wert, f.kurswhg) : '';
  $('dwert').hidden = !ok(wert);
  const d1 = ok(wert) && ok(vor) && vor > 0 ? (wert / vor - 1) * 100 : f.perf?.d1;
  const dd = $('ddelta');
  dd.className = 'delta ' + perfKlasse(d1) + (ok(wert) ? '' : ' allein');
  const y1 = f.perf?.y1;
  dd.textContent = ok(d1) ? `${pfeil(d1)}${pct(d1)}${ok(wert) && ok(vor) ? ` (${sgn(wert - vor, 2)}${nf(2).format(Math.abs(wert - vor))})` : ''} zum Vortag`
    : !ok(wert) && ok(y1) ? `${pfeil(y1)}${pct(y1)} in einem Jahr` : '';
  if (!ok(d1) && !ok(wert) && ok(y1)) dd.className = 'delta ' + perfKlasse(y1) + ' allein';
  $('dstand').textContent = [datum && ok(wert) ? `${nav ? 'Rücknahmepreis' : zeit ? 'Kurs' : 'Schlusskurs'} vom ${dmy(datum)}${zeit && typeof zeit === 'string' ? `, ${zeit} Uhr` : ''}` : '', ok(wert) && !nav && !zeit && f.boerse ? f.boerse : '', !ok(wert) ? `Stand ${dmy(f.stand)} · der Kurs in Euro folgt mit der nächsten Aktualisierung` : ''].filter(Boolean).join(' · ');
}
async function zeichneKurs(f) {
  const box = $('dchart');
  if (!box) return;
  const k = await holeKurse(f.isin);
  if (dIsin !== f.isin || !box.isConnected) return;
  const pts = reihe(k), per = S.dper;
  if (!pts) {
    saeulen(box, f);
    $('dcnote').textContent = 'Wertentwicklung je Zeitraum. Der Kursverlauf als Linie erscheint, sobald die Kursdaten geladen sind.';
    return;
  }
  const fmt = v => whgZ(v, k.whg || f.kurswhg, v >= 1000 ? 0 : 2);
  const it = per === 'd1' ? intraTag(k) : null;
  if (it && it.datum === new Date(pts[pts.length - 1][0]).toISOString().slice(0, 10)) {
    const ref = it.vor || it.pts[0][1], last = it.pts[it.pts.length - 1][1];
    const c1 = (last / ref - 1) * 100;
    linie(box, [{name: f.kurz, cls: 's1', pts: it.pts}], {fmt, flaeche: true, zeit: true, ref: it.vor, tick: v => zahl(v, Number.isInteger(+v.toFixed(6)) || Math.abs(v) >= 100 ? 0 : 2),
      label: `Kursverlauf am ${dmy(it.datum)}: von ${fmt(it.pts[0][1])} auf ${fmt(last)}, ${pct(c1, 1)} zum Vortag`});
    $('dcnote').innerHTML = `Am ${esc(dmy(it.datum))}: <b class="${perfKlasse(c1)}">${esc(pct(c1))}</b> zum Vortag · letzter Kurs ${esc(it.zeit)} Uhr${it.vor ? ' · gestrichelt: Schlusskurs am Vortag' : ''}`;
    return;
  }
  const s = ausschnitt(pts, per);
  if (!s) { box.innerHTML = '<p class="leer">Für diesen Zeitraum gibt es noch keine Kurse.</p>'; $('dcnote').textContent = ''; return; }
  const chg = (s[s.length - 1][1] / s[0][1] - 1) * 100;
  linie(box, [{name: f.kurz, cls: 's1', pts: s}], {fmt, flaeche: true, tick: v => zahl(v, Number.isInteger(+v.toFixed(6)) || Math.abs(v) >= 100 ? 0 : 2),
    label: `Kursverlauf ${PERL[per][2]}: von ${fmt(s[0][1])} auf ${fmt(s[s.length - 1][1])}, ${pct(chg, 1)}`});
  $('dcnote').innerHTML = `${esc(PERSATZ[per])}: <b class="${perfKlasse(chg)}">${esc(pct(chg))}</b>${per === 'd1' && f.typ !== 'ETF' ? ' · Fonds werden einmal pro Handelstag bewertet.' : ''}${per !== 'd1' && f.ertrag === 'aus' ? ' · Kursverlauf ohne Ausschüttungen' : ''}`;
}
function infoZeigen(f, info) {
  dInfo = info;
  fakten(f, info);
  $('dbes').textContent = beschreibung(f, info);
  const dok = info?.dok || {};
  const kid = okUrl(dok.kid), fs = okUrl(dok.factsheet);
  $('ddok').innerHTML = (kid ? `<a href="${esc(kid)}" target="_blank" rel="noopener">Basisinformationsblatt (PDF)</a>` : '')
    + (fs ? `<a href="${esc(fs)}" target="_blank" rel="noopener">Factsheet (PDF)</a>` : '');
  // dieselben Angaben wie beim letzten Mal: Karte und Listen bleiben, wie sie sind
  const box = $('dkarte'), inhalt = JSON.stringify([info?.laender, info?.top10, info?.sektoren, info?.anlage, !info, f.top10]);
  if (box._inhalt === inhalt) return;
  box._inhalt = inhalt;
  const l = (info?.laender || []).filter(r => ok(r[1]));
  if (l.length) {
    karte(box, l);
    const zeig = alle => { $('dlaender').innerHTML = `<h4 class="sr">Länder als Liste</h4>${balken((alle ? l : l.slice(0, 10)).map(([c, v]) => [LAND(c), v]), v => pz(v, v < 1 ? 2 : 1))}${l.length > 10 ? `<button type="button" class="linkbtn" id="dlall" aria-expanded="${alle}">${alle ? 'Weniger anzeigen' : `Alle ${l.length} Länder anzeigen`}</button>` : ''}`; };
    zeig($('dlall')?.getAttribute('aria-expanded') === 'true');
    $('dlaender').onclick = e => { if (e.target.id === 'dlall') { const a = e.target.getAttribute('aria-expanded') !== 'true'; zeig(a); $('dlall').focus(); } };
  } else {
    box.innerHTML = `<p class="leer">${info ? 'Für diesen Fonds gibt es keine Länderaufteilung.' : 'Länderdaten folgen.'}</p>`;
    $('dlaender').innerHTML = '';
  }
  // Papiere ohne Zins heißen in der Quelle manchmal „… 366%“: eine dreistellige Zahl ist dort nie ein Zinssatz und fällt deshalb weg
  const top = Array.isArray(info?.top10) ? info.top10.filter(t => t && typeof t.n === 'string' && ok(t.w)).map(t => ({...t, n: t.n.replace(/ \d{3,}%$/, '')})) : [];
  // Logos und Flaggen nur, wenn mehrere bekannte Firmen oder Staaten dabei sind: neben anderen Fonds wären Buchstaben ohne Nutzen
  const F = window.anlage, zeichen = n => F.staatZeichen?.(n, 'lg-pos') || F.firma?.({name: n}, 'lg-pos') || '', mitLogo = top.filter(t => zeichen(t.n)).length >= 3;
  $('dtop').innerHTML = top.length ? balken(top.map(t => [t.n, t.w]), v => pz(v, 1), null, mitLogo ? n => zeichen(n) || F.firmaZeichen({name: n}, 'lg-pos') : null)
    : `<p class="leer">${ok(f.top10) && f.top10 > 0 ? `Die zehn größten Positionen machen ${esc(pz(f.top10, 1))} des Fonds aus. Die Namen folgen mit der nächsten Aktualisierung.` : 'Noch keine Angaben.'}</p>`;
  const sek = (info?.sektoren || []).filter(r => ok(r[1]));
  $('dsek').innerHTML = sek.length ? balken(sek, v => pz(v, 1)) : '<p class="leer">Keine Branchenaufteilung vorhanden.</p>';
  const anl = (info?.anlage || []).filter(r => ok(r[1]));
  $('danl').innerHTML = anl.length ? segbar(anl.slice(0, 6)) : '<p class="leer">Keine Angaben.</p>';
}
function fakten(f, info) {
  const zeilen = [
    ['Fondsgesellschaft', f.kvg], ['Art', typText(f)], ['Fondsart', artLang(f)], ['Region', REGION[f.region]],
    ['Aktiensplit', Array.isArray(f.split) && f.split[1] > 1 ? `am ${dmy(f.split[0])} im Verhältnis 1:${nf(0).format(f.split[1])}, frühere Kurse sind umgerechnet` : ''],
    ['Vergleichsindex', indexName(f)], ['Nachbildung', REPL[f.repl]], ['Ertragsverwendung', ertragText(f) + (f.ertrag === 'aus' && INTERVALL[f.intervall] ? ', ' + INTERVALL[f.intervall] : '')],
    ['Fondswährung', f.whg], ['Fondsdomizil', LAND(f.dom)], ['Auflagedatum', dmy(f.auflage)],
    ['Fondsvolumen', gross(f.vol) + (info?.volDatum ? ` (${dmy(info.volDatum)})` : '')], ['Positionen', ok(f.pos) ? nf(0).format(f.pos) : ''],
    ['Teilfreistellung', tfAngabe(f)],
    ['Sparplan möglich', f.sparplan ? `bei ${f.sparplan} Brokern` : ''], ['Depotbank', info?.depotbank], ['Wirtschaftsprüfer', info?.pruefer],
    ['Wertpapierleihe', info ? (info.sicherheitenleihe ? 'ja' : 'nein') : ''], ['Nachhaltigkeit', f.esg ? 'nachhaltig ausgerichtet' : ''],
    ['OGAW (UCITS)', info ? (info.ucits ? 'ja' : 'nein') : '']];
  $('dfacts').innerHTML = zeilen.filter(([, v]) => v).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
  const ae = (info?.aehnlich || []).filter(a => a && typeof a.isin === 'string' && /^[A-Z]{2}[A-Z0-9]{9}\d$/.test(a.isin));
  $('dklassen').innerHTML = ae.length ? `<h3 class="h3s">Andere Anteilsklassen und ähnliche Fonds</h3><ul class="aelist">${ae.slice(0, 6).map(a => {
    const da = S.fonds.get(a.isin);
    const txt = `${esc(a.name || a.isin)} <span>· ${esc(a.isin)} · ${a.aus ? 'ausschüttend' : 'thesaurierend'}${ok(a.ter) ? ' · ' + esc(pz(a.ter)) + ' Kosten' : ''}</span>`;
    return `<li>${da ? `<a href="${href(a.isin)}">${txt}</a>` : txt}</li>`;
  }).join('')}</ul>` : '';
}
// Teilfreistellung nach Fondsart (§ 20 InvStG): Aktienfonds 30 %, Mischfonds 15 %, offene Immobilienfonds 60 %, mit Schwerpunkt im Ausland 80 %.
// Bei Fonds mit Immobilienaktien und Dachfonds hängt sie an den Anlagebedingungen: gerechnet wird dann ohne
const teilfrei = f => f.klasse === 'aktien' || (f.klasse === 'misch' && f.tfs === 30) ? 0.3 : f.klasse === 'misch' ? 0.15 : immoArt(f) === 'offen' ? (f.tfs === 80 ? 0.8 : 0.6) : 0;
// Die Datenquelle meldet bei manchen reinen Aktienfonds und den meisten Mischfonds 0 %: im Steckbrief steht nur, was zur Fondsart passt
function tfAngabe(f) {
  const v = Math.round(teilfrei(f) * 100), a = immoArt(f);
  if (a) return a === 'offen' ? `${v} % (Immobilienfonds)` : 'steht im Verkaufsprospekt';
  if (v) return f.tfs === v ? `${v} % (${v === 30 ? 'Aktienfonds' : 'Mischfonds'})` : '';
  return f.tfs === 0 ? 'keine' : '';
}
function steuerRechner(f, k, A, J) {
  const a = immoArt(f), tfText = f.klasse === 'misch' ? ' Mischfonds bekommen 15 % Teilfreistellung, wenn sie laut Anlagebedingungen mindestens 25 % in Aktien anlegen.'
    : a && a !== 'offen' ? ` Bei ${a === 'aktien' ? 'Fonds mit Immobilienaktien' : 'diesem Fonds'} hängt die Teilfreistellung von den Anlagebedingungen ab; sie steht im Verkaufsprospekt.` : '';
  window.anlageSteuer?.zeige('stx-fd', {ertrag: k.mit - A, was: 'Gewinn', wann: `nach ${J} Jahren`, teilfrei: teilfrei(f), tfWahl: true, tfKey: f.isin,
    hinweis: `Vereinfacht gerechnet: Steuer beim Verkauf nach ${J} Jahren mit dem Freibetrag eines Jahres. In den Jahren davor zahlst du schon Steuer auf Ausschüttungen oder die Vorabpauschale; sie wird beim Verkauf angerechnet.` + tfText});
  const q = (1 + S.rech.rendite / 100) * (1 - (ok(f.ter) ? f.ter / 100 : 0));
  IN()?.zeige('inf-fd', {name: 'Fonds', mit: 'dem Fonds', wo: 'Im Depot', jahre: J, ein: () => A, wert: t => (A - k.aa) * q ** t, steuer: () => steuerWie(f), verlaengern: WEITER});
}
// Für den Inflationsrechner: Steuer wie im Steuerrechner darüber, auch mit der dort gewählten Teilfreistellung
const IN = () => window.anlageInflation, WEITER = 'Gerechnet wird durchgehend mit der gleichen Rendite.';
// Die Inflation im Sparplan ist dieselbe wie im Inflationsrechner. Ein dort eingestellter Zwischenwert kommt in die Auswahl dazu
const inflRate = () => IN()?.zustand().rate ?? 2, rateText = v => nf(1, 0).format(v) + NB + '%';
const inflOptionen = () => [...new Set([0, 1, 2, 3, 4, inflRate()])].sort((a, b) => a - b).map(r => `<option value="${r}"${r === inflRate() ? ' selected' : ''}>${r ? rateText(r) + ' pro Jahr' : 'nicht einrechnen'}</option>`).join('');
let sparRate = null;  // mit dieser Inflation steht der Sparplan gerade da
document.addEventListener('anlage-inflation', () => {
  const f = S.fonds.get(dIsin), e = $('sinfl');
  if (!f || !e || sparRate === inflRate()) return;
  e.innerHTML = inflOptionen();
  sparRechner(f, true);
});
const steuerWie = f => ({teilfrei: window.anlageSteuer.teilfrei({tfKey: f.isin, teilfrei: teilfrei(f)})});
function rechner(f) {
  const box = $('rerg');
  if (!box) return;
  const A = S.rech.betrag, J = S.rech.jahre, r = S.rech.rendite / 100, mitAA = S.rech.aa && ok(f.aa) && f.aa > 0;
  const k = kosten(f, A, J, r, mitAA);
  const alt = alternative(f);
  const ka = alt ? kosten(alt, A, J, r, false) : null;
  const rows = [[f.kurz + ' (dieser Fonds)', k.weniger, 's1']];
  if (ka) rows.push([alt.kurz + ' (ETF)', ka.weniger, 'grau']);
  const m = Math.max(...rows.map(x => x[1]), 1e-9);
  box.innerHTML = `<div class="rhero"><b>${esc(eur0(k.weniger))}</b><span>weniger Vermögen nach ${J} Jahren durch Kosten</span></div>
    <p class="rtext">Aus ${esc(eur0(A))} werden bei ${nf(0).format(S.rech.rendite)} % Rendite ohne Kosten ${esc(eur0(k.ohne))}, mit Kosten ${esc(eur0(k.mit))}.
    Davon ${mitAA ? `Ausgabeaufschlag ${esc(eur0(k.aa))}, ` : ''}laufende Kosten ${esc(eur0(k.ter))}, der Rest ist entgangene Rendite auf die gezahlten Kosten.</p>
    ${ka ? `<h4 class="h4s">Im Vergleich zu einem günstigen ETF</h4><ol class="bars cbars">${rows.map(([n, v, c]) =>
      `<li><span class="bn">${esc(n)}</span><span class="bt"><i class="${c}" style="width:${Math.max(0.8, v / m * 100).toFixed(2)}%"></i></span><b>${esc(eur0(v))}</b></li>`).join('')}</ol>
      <p class="rtext">${k.weniger - ka.weniger > 1 ? `Mit dem <a href="${href(alt.isin)}">${esc(alt.kurz)}</a> (${esc(pz(alt.ter))} pro Jahr) hättest du nach ${J} Jahren rund ${esc(eur0(k.weniger - ka.weniger))} mehr.` : 'Dieser Fonds gehört zu den günstigsten seiner Art.'}</p>` : ''}`;
  steuerRechner(f, k, A, J);
}
/* ---------- Sparplan mit Dynamisierung ---------- */
// Monatliche Rate zu Monatsbeginn, jedes Jahr um dyn höher; laufende Kosten und Ausgabeaufschlag gehen ab
function sparplan(f, R, J, r, dyn, infl, mitAA) {
  const aa = mitAA && ok(f.aa) ? f.aa / 100 : 0, ter = ok(f.ter) ? f.ter / 100 : 0;
  const g = Math.pow(1 + r, 1 / 12) * Math.pow(1 - ter, 1 / 12);
  let wert = 0, ein = 0, rate = R;
  const pts = [[0, 0, 0, 0]];
  for (let m = 1; m <= J * 12; m++) {
    if (m > 1 && (m - 1) % 12 === 0) rate *= 1 + dyn;
    ein += rate;
    wert = (wert + rate / (1 + aa)) * g;
    pts.push([m, wert, ein, wert / Math.pow(1 + infl, m / 12)]);
  }
  return {wert, ein, rateEnde: rate, real: wert / Math.pow(1 + infl, J), pts};
}
const tsdEur = v => Math.abs(v) >= 1e4 ? zahl(v / 1000, 0) + NB + 'Tsd.' : zahl(v, 0) + NB + '€';
// nurZahlen: Die Kästen für Steuer und Inflation darunter bleiben, wie sie sind
function sparRechner(f, nurZahlen) {
  const box = $('sperg');
  if (!box) return;
  const P = S.spar, R = P.rate, J = P.jahre, d = P.dyn / 100, rate = sparRate = inflRate(), inf = rate / 100, infText = rateText(rate);
  const mitAA = S.rech.aa && ok(f.aa) && f.aa > 0;
  const mit = sparplan(f, R, J, P.rendite / 100, d, inf, mitAA), ohne = d ? sparplan(f, R, J, P.rendite / 100, 0, inf, mitAA) : null;
  const k = [
    ['Eingezahlt', eur0(mit.ein), d ? `Rate steigt von ${eur0(R)} auf ${eur0(mit.rateEnde)}` : `${J * 12} Raten zu ${eur0(R)}`],
    [`Vermögen nach ${J} Jahren`, eur0(mit.wert), mit.wert > mit.ein ? `davon ${eur0(mit.wert - mit.ein)} Ertrag, nach Kosten` : 'nach Kosten'],
    ['Kaufkraft in heutigem Geld', eur0(mit.real), inf ? `bei ${infText} Inflation pro Jahr` : 'ohne Inflation gerechnet'],
  ];
  let txt = '';
  if (ohne) txt += `<p class="rtext">Ohne Dynamisierung zahlst du ${esc(eur0(ohne.ein))} ein und hast am Ende ${esc(eur0(ohne.wert))}${inf ? `, in heutigem Geld ${esc(eur0(ohne.real))}` : ''}. Mit ${P.dyn} % Dynamisierung sind es <b>${esc(eur0(mit.wert - ohne.wert))} mehr</b>${inf ? `, in heutigem Geld ${esc(eur0(mit.real - ohne.real))} mehr` : ''}.</p>`;
  if (inf) {
    const fest = R / Math.pow(1 + inf, J);
    txt += `<p class="rtext">Bei ${infText} Inflation ist eine feste Rate von ${esc(eur0(R))} in ${J} Jahren nur noch ${esc(eur0(fest))} wert.`
      + (d >= inf ? ` Mit ${P.dyn} % Dynamisierung hält deine Rate mit der Inflation Schritt.` : d > 0 ? ` Mit ${P.dyn} % Dynamisierung gleichst du einen Teil davon aus.` : ` Eine Dynamisierung von ${infText} pro Jahr würde das ausgleichen.`) + '</p>';
  }
  box.innerHTML = `<div class="kpis k3">${k.map(([a, b, c]) => `<div class="kpi"><span>${esc(a)}</span><b>${esc(b)}</b><small>${esc(c)}</small></div>`).join('')}</div>${txt}`;
  const jetzt = new Date(), y0 = jetzt.getUTCFullYear(), m0 = jetzt.getUTCMonth();
  const T = m => Date.UTC(y0, m0 + m, 1);
  const reihe = i => mit.pts.map(p => [T(p[0]), p[i]]);
  const reihen = [{name: 'Vermögen', cls: 's1', pts: reihe(1)}];
  if (inf) reihen.push({name: 'Kaufkraft heute', cls: 's2', pts: reihe(3)});
  reihen.push({name: 'Eingezahlt', cls: 'grau', pts: reihe(2)});
  document.querySelector('#dspar .spleg li:nth-child(2)').hidden = !inf;
  linie($('spchart'), reihen, {fmt: eur0, tick: tsdEur, h: 240, tl: t => { const d = new Date(t); return MON[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); },
    label: `Sparplan über ${J} Jahre: eingezahlt ${eur0(mit.ein)}, Vermögen ${eur0(mit.wert)}` + (inf ? `, Kaufkraft in heutigem Geld ${eur0(mit.real)}` : '')});
  if (nurZahlen) return;
  window.anlageSteuer?.zeige('stx-sp', {ertrag: mit.wert - mit.ein, was: 'Gewinn', wann: `nach ${J} Jahren`, teilfrei: teilfrei(f), tfWahl: true, tfKey: f.isin,
    hinweis: `Vereinfacht gerechnet: Steuer beim Verkauf nach ${J} Jahren mit dem Freibetrag eines Jahres. Vorher fallen Steuern auf Ausschüttungen oder die Vorabpauschale an; sie werden beim Verkauf angerechnet.`});
  const lang = sparplan(f, R, Math.max(40, J), P.rendite / 100, d, 0, mitAA).pts;
  IN()?.zeige('inf-sp', {name: 'Sparplan', mit: 'dem Sparplan', wo: 'Im Depot', jahre: J, ein: t => lang[Math.round(t * 12)][2], wert: t => lang[Math.round(t * 12)][1], steuer: () => steuerWie(f), verlaengern: WEITER});
}
async function risiko(f) {
  const box = $('rkpi');
  if (!box) return;
  const p = S.rper, r = f.risk || {};
  const v = r['v' + p], dd = r['dd' + p], sh = r['s' + p];
  const sTxt = !ok(sh) ? '' : sh < 0 ? 'schwach: weniger Ertrag als der risikolose Zins' : sh < 0.5 ? 'mäßig' : sh < 1 ? 'gut' : 'sehr gut';
  box.innerHTML = `<div class="kpis k3">
    <div class="kpi"><span>Schwankung (Volatilität)</span><b>${ok(v) ? esc(pz(v, 1)) : '–'}</b><small>${ok(v) ? `In einem typischen Jahr schwankte der Wert um rund ±${esc(nf(0).format(v))} %.` : 'noch nicht genug Daten'}</small></div>
    <div class="kpi"><span>Größter Verlust</span><b class="${ok(dd) && dd < 0 ? 'down' : ''}">${ok(dd) ? esc(pct(dd, 1)) : '–'}</b><small>${ok(dd) ? 'stärkster Rückgang vom Höchststand' : 'noch nicht genug Daten'}</small></div>
    <div class="kpi"><span>Sharpe-Quote</span><b>${ok(sh) ? esc(nf(2).format(sh)) : '–'}</b><small>${ok(sh) ? `Ertrag pro Risiko: ${esc(sTxt)}` : 'noch nicht genug Daten'}</small></div></div>`;
  const k = await holeKurse(f.isin);
  if (dIsin !== f.isin) return;
  const pts = reihe(k);
  const bx = $('dddbox');
  if (!pts || !bx) { if (bx) bx.hidden = true; return; }
  const per = {1: 'y1', 3: 'y3', 5: 'y5', 10: 'max', max: 'max'}[p];
  const s = p === '10' ? ausschnitt(pts, 'max')?.filter(x => x[0] >= pts[pts.length - 1][0] - 3652.5 * 864e5) : ausschnitt(pts, per);
  if (!s || s.length < 3) { bx.hidden = true; return; }
  let hoch = -Infinity, tief = 0;
  const d = s.map(([t, x]) => { hoch = Math.max(hoch, x); const w = (x / hoch - 1) * 100; tief = Math.min(tief, w); return [t, w]; });
  bx.hidden = false;
  linie($('dddchart'), [{name: 'Abstand zum Höchststand', cls: 'rot', pts: d}], {fmt: v => pct(v, 1), tick: v => zahl(v, 0) + NB + '%', proz: true, flaeche: true, h: 180,
    label: `Verluste vom Höchststand über ${p === 'max' ? 'die gesamte Zeit' : p + ' Jahre'}: größter Rückgang ${pct(tief, 1)}`});
}

/* ---------- Fondsteil der Vergleichsseite (vergleich.js), ab zwei Fonds ---------- */
let vKey = '';
// Dauer in Jahren → „vor …“ und „der letzten …“
const VOR = {1: ['vor einem Jahr', 'der letzten 12 Monate'], 3: ['vor 3 Jahren', 'der letzten 3 Jahre'], 5: ['vor 5 Jahren', 'der letzten 5 Jahre'], 10: ['vor 10 Jahren', 'der letzten 10 Jahre']};
const vFarbe = f => VGL().farbe(vglKey(f.isin));
const vFonds = () => VGL().liste().filter(e => e.key.startsWith('fd:')).map(e => S.fonds.get(e.key.slice(3))).filter(Boolean);
const chk = '<svg class="vchk" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.4l2.9 2.9 6.1-6.6"/></svg>';
function fondsTeil(A, J, p) {
  const box = $('vfonds'), fs = vFonds();
  if (!box) return;
  const key = fs.length < 2 ? '' : fs.map(f => f.isin + (f.h || '') + vFarbe(f)).join();
  if (key !== vKey || !key) {
    vKey = key;
    box.innerHTML = !key ? '' : `<h2 class="vh2">Die Fonds im Detail</h2>
      <section class="box vdiff" aria-labelledby="vdh"><h3 id="vdh" class="h3s">Was macht der Unterschied?</h3><div id="vderg" aria-live="polite"></div></section>
      <section class="box dkurs" aria-labelledby="vch"><h3 id="vch" class="h3s">Wertentwicklung</h3>
        <fieldset class="ctl"><legend class="sr">Zeitraum</legend><div class="seg segs" id="vper">${PER.map(([k, s, l]) => `<input type="radio" name="vper" id="vp-${k}" value="${k}"${k === S.vper ? ' checked' : ''}><label for="vp-${k}" title="${esc(l)}"><span aria-hidden="true">${esc(s)}</span><span class="sr">${esc(l)}</span></label>`).join('')}</div></fieldset>
        <ul class="legend vleg">${fs.map(f => `<li><i class="key ${vFarbe(f)}"></i>${esc(kn(f))}</li>`).join('')}</ul>
        <div class="chart" id="vchart"></div><p class="cnote" id="vcnote"></p></section>
      <section class="dsec" aria-labelledby="vth"><h3 id="vth" class="h3s">Alle Kennzahlen</h3><div id="vtab"></div></section>`;
    if (key) vChart(fs);
  }
  if (!key) return;
  vUnterschied(fs, A, J, p);
  vTabelle(fs, A);
}
// der Abstand zwischen dem besten und dem schwächsten Fonds im Rückblick und die Kosten für die Zukunft
function vUnterschied(fs, A, J, p) {
  if (J > 10) { vLang(fs, A, J, p); return; }
  const [vor, letzte] = VOR[J];
  const mit = fs.map(f => ({f, end: ok(perfVon(f, 'y' + J)) ? A * (1 + perfVon(f, 'y' + J) / 100) : null})).filter(r => r.end != null).sort((a, b) => b.end - a.end);
  const hi = mit[0], lo = mit[mit.length - 1];
  const kopf = mit.length < 2 ? 'Für diesen Zeitraum gibt es noch nicht genug Werte.'
    : hi.end - lo.end < 1 ? `Mit <b>${esc(eur0(A))}</b> ${vor} hättest du heute bei allen Fonds fast gleich viel.`
    : `Mit <b>${esc(eur0(A))}</b> ${vor} angelegt hättest du heute im <a href="${href(hi.f.isin)}">${esc(kn(hi.f))}</a> <b class="vdplus">${esc(eur0(hi.end - lo.end))} mehr</b> als im <a href="${href(lo.f.isin)}">${esc(kn(lo.f))}</a>.`;
  // Kosten für die Zukunft: 10 Jahre, 5 % Rendite, mit Ausgabeaufschlag
  const kText = vKosten(fs, A, 10, .05);
  $('vderg').innerHTML = `<p class="vdkopf">${kopf}</p>
    ${kText}
    <p class="cnote">Gerechnet mit der tatsächlichen Wertentwicklung ${letzte}, vor Steuern, Ausschüttungen wieder angelegt. Die laufenden Kosten sind darin schon abgezogen, ein Ausgabeaufschlag nicht. Die Kosten für die nächsten 10 Jahre sind mit 5 % Rendite pro Jahr geschätzt. Vergangene Wertentwicklung sagt nichts über die Zukunft.</p>`;
}
// Kosten je Fonds als Balken: der Rest an Geld, der ohne sie da wäre
function vKosten(fs, A, J, r) {
  const ko = fs.map(f => ({f, k: ok(f.ter) ? kosten(f, A, J, r, true).weniger : null})).filter(x => x.k != null);
  if (ko.length < 2) return '';
  const ks = ko.slice().sort((a, b) => a.k - b.k), g = ks[0], t = ks[ks.length - 1], km = Math.max(...ko.map(x => x.k), 1);
  return `<h4 class="vdh3">Was dich die Kosten in ${J > 10 ? J : `den nächsten ${J}`} Jahren kosten</h4>
      <p class="rtext">${t.k - g.k >= 1 ? `Beim <a href="${href(g.f.isin)}">${esc(kn(g.f))}</a> gehen dir rund <b>${esc(eur0(g.k))}</b> an Kosten verloren, beim <a href="${href(t.f.isin)}">${esc(kn(t.f))}</a> rund <b>${esc(eur0(t.k))}</b>. Das sind <b class="vdplus">${esc(eur0(t.k - g.k))}</b> Unterschied.` : 'Die Kosten sind bei allen Fonds fast gleich.'}</p>
      <ol class="vdbars vdk">${ko.map(({f, k}) => `<li class="${vFarbe(f)}"><span class="vdn"><i class="key ${vFarbe(f)}"></i>${esc(kn(f))}</span><span class="vdt" role="img" aria-label="${esc(`${kn(f)}: ${eur0(k)} Kosten in ${J} Jahren`)}"><i class="vdc" style="width:${Math.max(0.8, k / km * 100).toFixed(2)}%"></i></span><span class="vdv"><b>${esc(eur0(k))}</b><small>${esc(pz(f.ter))} pro Jahr${f.aa > 0 ? ' + ' + esc(pz(f.aa, f.aa % 1 ? 2 : 0)) + ' Aufschlag' : ''}</small></span></li>`).join('')}</ol>`;
}
// 20 Jahre und mehr: Alle Fonds entwickeln sich in der Rechnung gleich, der Unterschied kommt nur von den Kosten
function vLang(fs, A, J, p) {
  const mit = fs.filter(f => ok(f.ter)).map(f => ({f, end: kosten(f, A, J, p / 100, true).mit})).sort((a, b) => b.end - a.end), hi = mit[0], lo = mit[mit.length - 1];
  const kopf = mit.length < 2 ? 'Für diesen Vergleich fehlen die Kosten der Fonds.'
    : hi.end - lo.end < 1 ? `Aus <b>${esc(eur0(A))}</b> wird nach ${J} Jahren bei allen Fonds fast gleich viel.`
    : `Aus <b>${esc(eur0(A))}</b> wird nach ${J} Jahren im <a href="${href(hi.f.isin)}">${esc(kn(hi.f))}</a> <b class="vdplus">${esc(eur0(hi.end - lo.end))} mehr</b> als im <a href="${href(lo.f.isin)}">${esc(kn(lo.f))}</a>, nur wegen der Kosten.`;
  $('vderg').innerHTML = `<p class="vdkopf">${kopf}</p>
    ${vKosten(fs, A, J, p / 100)}
    <p class="cnote">Gerechnet mit ${esc(pz(p, p % 1 ? 1 : 0))} Wertentwicklung im Jahr für alle Fonds, vor Steuern. Davon gehen die laufenden Kosten und am Anfang der volle Ausgabeaufschlag ab. Das ist eine Annahme, keine Vorhersage.</p>`;
}
function vTabelle(fs, A) {
  const box = $('vtab');
  if (!box) return;
  const best = (vals, hoch) => { const v = vals.filter(ok); if (v.length < 2 || v.every(x => x === v[0])) return null; return hoch ? Math.max(...v) : Math.min(...v); };
  const G = [
    ['Rendite', [
      ['Wertentwicklung 1 Jahr', f => perfVon(f, 'y1'), v => pct(v), true],
      ['Wertentwicklung 3 Jahre', f => perfVon(f, 'y3'), v => pct(v), true],
      ['Wertentwicklung 5 Jahre', f => perfVon(f, 'y5'), v => pct(v), true],
      ['Pro Jahr seit 5 Jahren', f => zuAlt(f.stand) ? null : f.pa?.y5, v => pct(v), true]]],
    ['Kosten', [
      ['Laufende Kosten', f => f.ter, v => pz(v), false],
      ['Ausgabeaufschlag', f => f.aa ?? (f.typ === 'ETF' ? 0 : null), v => v ? pz(v, v % 1 ? 2 : 0) : 'keiner', false],
      [`Kosten in 10 Jahren für ${eur0(A)}`, f => ok(f.ter) ? Math.round(kosten(f, A, 10, .05, true).weniger) : null, v => eur0(v), false]]],
    ['Risiko', [
      ['Risikoklasse', f => f.sri, v => `${v} von 7`, false],
      ['Schwankung 3 Jahre', f => f.risk?.v3, v => pz(v, 1), false],
      ['Größter Verlust 5 Jahre', f => f.risk?.dd5, v => pct(v, 1), true],
      ['Sharpe-Quote 3 Jahre', f => f.risk?.s3, v => nf(2).format(v), true]]],
    ['Fakten', [
      ['Fondsvolumen', f => f.vol, v => gross(v), true],
      ['Positionen', f => f.pos, v => nf(0).format(v), true],
      ['Aufgelegt', f => f.auflage, v => dmy(v), null],
      ['Erträge', f => ertragText(f), v => v, null],
      ['Größtes Land', f => f.land1 ? `${LAND(f.land1[0])} ${pz(f.land1[1], 1)}` : null, v => v, null],
      ['Art', f => typText(f) + ' · ' + f.kvg, v => v, null]]]];
  const n = fs.length;
  const gruppen = G.map(([titel, R]) => {
    const zeilen = R.map(([name, get, fmt, hoch]) => {
      const vals = fs.map(get);
      if (vals.every(v => v == null || v === '')) return '';
      const b = hoch === null || n < 2 ? null : best(vals, hoch);
      return `<tr><th scope="row">${esc(name)}</th>${vals.map(v => {
        const leer = v == null || v === '', ist = b !== null && v === b;
        return `<td${ist ? ' class="best"' : ''}>${leer ? '–' : ist ? `<span class="vbw">${chk}${esc(fmt(v))}</span><span class="sr"> (bester Wert)</span>` : esc(fmt(v))}</td>`;
      }).join('')}</tr>`;
    }).join('');
    return zeilen ? `<tbody><tr class="vgh"><th scope="colgroup" colspan="${n + 1}">${esc(titel)}</th></tr>${zeilen}</tbody>` : '';
  }).join('');
  box.innerHTML = `<div class="tscroll"><table class="vtab"><thead><tr><th scope="col"><span class="sr">Kennzahl</span></th>${fs.map(f => `<th scope="col"><span class="vth"><i class="key ${vFarbe(f)}"></i>${esc(kn(f))}</span></th>`).join('')}</tr></thead>${gruppen}</table></div>
    ${n > 1 ? `<p class="cnote"><span class="vbw mini">${chk}</span> markiert den besten Wert je Zeile. Kosten in 10 Jahren bei 5 % Rendite pro Jahr, mit Ausgabeaufschlag.</p>` : ''}`;
}
async function vChart(fs) {
  const box = $('vchart');
  if (!box) return;
  box.innerHTML = '<p class="leer">Kursverläufe werden geladen …</p>';
  const ks = await Promise.all(fs.map(f => holeKurse(f.isin)));
  if (!box.isConnected) return;
  const per = S.vper;
  const reihen = fs.map((f, i) => {
    const s = ausschnitt(reihe(ks[i]), per);
    if (!s) return null;
    const b = s[0][1];
    return {name: kn(f), cls: vFarbe(f), pts: s.map(([t, v]) => [t, (v / b - 1) * 100])};
  });
  if (reihen.every(r => !r)) {
    vSaeulen(box, fs, per);
    $('vcnote').textContent = 'Die Kursverläufe erscheinen, sobald die Kursdaten geladen sind. Bis dahin: Wertentwicklung im gewählten Zeitraum.';
    return;
  }
  const fehlt = fs.filter((f, i) => !reihen[i]).map(kn);
  linie(box, reihen.filter(Boolean), {fmt: v => pct(v, 1), tick: v => zahl(v, 0) + NB + '%', proz: true,
    label: `Wertentwicklung im Vergleich, ${PERL[per][2]}: ` + fs.map(f => `${kn(f)} ${pct(perfVon(f, per), 1)}`).join(', ')});
  const aus = fs.filter((f, i) => reihen[i] && f.ertrag === 'aus').map(kn);
  $('vcnote').textContent = 'Alle Linien starten bei 0 %, so ist die Wertentwicklung direkt vergleichbar.' + (aus.length && per !== 'd1' ? ` ${aus.length === 1 ? aus[0] + ' schüttet aus; seine Linie zeigt' : 'Die ausschüttenden Fonds zeigen'} den Kurs ohne Ausschüttungen.` : '') + (fehlt.length ? ` Für ${fehlt.join(', ')} fehlen Kurse in diesem Zeitraum.` : '');
}
function vSaeulen(box, fs, per) {
  const rows = fs.map(f => [kn(f), perfVon(f, per), vFarbe(f)]).filter(r => ok(r[1]));
  if (!rows.length) { box.innerHTML = '<p class="leer">Für diesen Zeitraum gibt es keine Werte.</p>'; return; }
  const m = Math.max(...rows.map(r => Math.abs(r[1])), 1e-9);
  box.removeAttribute('tabindex');
  box.innerHTML = `<ol class="bars dbars">${rows.map(([n, v, c]) => `<li><span class="bn">${esc(n)}</span><span class="bt${v < 0 ? ' neg' : ''}"><i class="${c}" style="width:${Math.max(0.8, Math.abs(v) / m * 100).toFixed(2)}%"></i></span><b class="${perfKlasse(v)}">${esc(pct(v, 1))}</b></li>`).join('')}</ol>`;
}
/* ---------- ISIN-Prüfung und Wunschliste ---------- */
function isinOk(s) {
  if (!/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(s)) return false;
  const z = s.slice(0, 11).split('').map(c => (/\d/.test(c) ? c : String(c.charCodeAt(0) - 55))).join('');
  let sum = 0, dbl = true;
  for (let i = z.length - 1; i >= 0; i--) { let x = +z[i]; if (dbl) { x *= 2; if (x > 9) x -= 9; } sum += x; dbl = !dbl; }
  return (10 - sum % 10) % 10 === +s[11];
}
async function wunsch(e) {
  e.preventDefault();
  const st = $('fwstat'), isin = $('fwisin').value.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!isinOk(isin)) { st.textContent = 'Das ist keine gültige ISIN. Eine ISIN hat 12 Zeichen, zum Beispiel LU0323578657.'; return; }
  if (S.fonds.has(isin)) { location.hash = href(isin); return; }
  if (!S.db) { st.textContent = 'Gerade keine Verbindung zur Datenbank.'; return; }
  st.textContent = 'Wird vorgemerkt …';
  try {
    await S.db.doc('fondswunsch/' + isin).set({isin, zeit: new Date().toISOString()});
    st.textContent = `Vorgemerkt: ${isin}. Wenn es zu diesem Fonds öffentliche Daten gibt, erscheint er nach der nächsten Aktualisierung.`;
    $('fwisin').value = '';
  } catch { st.textContent = 'Das Vormerken hat nicht geklappt. Bitte später noch einmal versuchen.'; }
}

/* ---------- Ereignisse ---------- */
function binden() {
  steuerSetzen();
  $('fq').addEventListener('input', filterNeu);
  for (const id of ['ftyp', 'fklasse', 'fkvg', 'fregion', 'fsort', 'fper', 'fsri', 'favd']) $(id).addEventListener('change', filterNeu);
  $('fr-alle').addEventListener('click', () => { for (const inp of document.querySelectorAll('#fsri input')) inp.checked = false; filterNeu(); });
  $('fmehr').addEventListener('click', () => {
    const n = S.n; S.n += 30; liste();
    $('fliste').querySelectorAll('.frow')[n]?.querySelector('.fpick')?.focus({preventScroll: true});
  });
  $('fliste').addEventListener('click', e => { if (e.target.closest('[data-reset]')) { S.f = Object.assign({}, F0, {per: S.f.per}); steuerSetzen(); $('fq').value = ''; filterNeu(); $('fq').focus(); } });
  $('fliste').addEventListener('change', e => {
    const c = e.target.closest('input[data-cmp]');
    if (!c) return;
    const isin = c.dataset.cmp;
    if (!VGL().setzen({key: vglKey(isin), name: S.fonds.get(isin)?.name}, c.checked)) c.checked = false;
  });
  $('fwunsch').addEventListener('submit', wunsch);
  document.addEventListener('anlage-vergleich', haekchen);
  $('mprev').addEventListener('click', () => blaettern(-1));
  $('mnext').addEventListener('click', () => blaettern(1));
  $('mnews').addEventListener('scroll', () => requestAnimationFrame(pfeile), {passive: true});
  $('mnews').addEventListener('keydown', e => { if (e.target === e.currentTarget && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); blaettern(e.key === 'ArrowLeft' ? -1 : 1); } });
  $('mart').addEventListener('change', () => { zeigeNews(); $('mnews').scrollLeft = 0; pfeile(); });
  // Alles zurücksetzen (Rädchen in der Seitenleiste): was nur in den Feldern steht
  window.anlageStaende.push({stand: () => ({art: document.querySelector('input[name=mart]:checked')?.value || '', wunsch: $('fwisin').value}), setzen(x) {
    $('ma-' + (x?.art || 'alle')).checked = true; zeigeNews(); $('mnews').scrollLeft = 0; pfeile();
    $('fwisin').value = x?.wunsch || ''; $('fwstat').textContent = '';
  }});
  const db = $('dbody');
  db.addEventListener('click', async e => {
    const c = e.target.closest('[data-copy]');
    if (c) { try { await navigator.clipboard.writeText(c.dataset.copy); c.textContent = 'Kopiert ✓'; } catch { c.textContent = c.dataset.copy; } setTimeout(() => { c.textContent = 'ISIN kopieren'; }, 2000); }
  });
  db.addEventListener('change', e => {
    const f = S.fonds.get(dIsin);
    if (!f) return;
    if (e.target.name === 'dper') { S.dper = e.target.value; zeichneKurs(f); }
    else if (e.target.name === 'rper') { S.rper = e.target.value; risiko(f); }
    else if (e.target.name === 'rjahre' || e.target.id === 'rrendite' || e.target.id === 'raa') {
      S.rech.jahre = +document.querySelector('input[name=rjahre]:checked')?.value || 10;
      S.rech.rendite = +$('rrendite').value || 5;
      S.rech.aa = $('raa') ? $('raa').checked : S.rech.aa;
      merke('fondsRechner', S.rech); rechner(f);
      if (e.target.id === 'raa') sparRechner(f);
    }
    else if (e.target.name === 'sjahre' || e.target.name === 'sdyn' || e.target.id === 'srendite') {
      S.spar.jahre = +document.querySelector('input[name=sjahre]:checked')?.value || 20;
      S.spar.dyn = +(document.querySelector('input[name=sdyn]:checked')?.value ?? 0);
      S.spar.rendite = +$('srendite').value || 5;
      merke('fondsSparplan', S.spar); sparRechner(f);
    }
    else if (e.target.id === 'sinfl') IN()?.setzen({rate: +e.target.value});
  });
  db.addEventListener('input', e => {
    if (e.target.id === 'srate') {
      const v = +String(e.target.value).replace(/\./g, '').replace(',', '.').replace(/[^\d.]/g, '');
      if (v > 0 && v <= 1e6) { S.spar.rate = v; merke('fondsSparplan', S.spar); const f = S.fonds.get(dIsin); if (f) sparRechner(f); }
      return;
    }
    if (e.target.id !== 'rbetrag') return;
    const v = +String(e.target.value).replace(/\./g, '').replace(',', '.').replace(/[^\d.]/g, '');
    if (v > 0 && v <= 1e9) { S.rech.betrag = v; merke('fondsRechner', S.rech); const f = S.fonds.get(dIsin); if (f) rechner(f); }
  });
  db.addEventListener('focusout', e => {
    if (e.target.id === 'rbetrag') e.target.value = nf(0).format(S.rech.betrag);
    else if (e.target.id === 'srate') e.target.value = nf(0).format(S.spar.rate);
  });
  db.addEventListener('submit', e => e.preventDefault());
  $('vfonds').addEventListener('change', e => { if (e.target.name === 'vper') { S.vper = e.target.value; vChart(vFonds()); } });
  let rz = 0, lastW = innerWidth;
  addEventListener('resize', () => {
    pfeile();
    if (innerWidth === lastW) return;
    lastW = innerWidth;
    clearTimeout(rz);
    rz = setTimeout(() => {
      const z = S.ziel || {};
      const f = S.fonds.get(dIsin);
      if (z.v === 'detail' && f) { zeichneKurs(f); risiko(f); }
      if (z.v === 'vergleich' && vKey) vChart(vFonds());
    }, 200);
  });
}
/* ---------- Fakten für den Vergleich über alle Anlagearten (vergleich.js) ---------- */
// Was den Preis bewegt, je Fondsart; zugesagt ist bei Fonds nichts
const BEWEGT = {aktien: 'Der Kurs schwankt mit der Börse. Am Ende kannst du mehr oder weniger haben, als du eingezahlt hast.', anleihen: 'Steigen die Zinsen oder zahlt ein Schuldner nicht, fällt der Kurs.',
  misch: 'Der Fonds mischt mehrere Anlagen. Sein Kurs kann steigen und fallen.', geldmarkt: 'Der Fonds legt sehr kurzfristig an. Der Kurs schwankt deshalb kaum, der Ertrag folgt den aktuellen Zinsen.',
  rohstoffe: 'Der Kurs folgt den Rohstoffpreisen und kann stark steigen und fallen.', offen: 'Der Preis hängt an den Mieten und am Wert der Gebäude. Werden sie niedriger bewertet, fällt er.',
  sonst: 'Der Preis hängt am Wert der Immobilien und Fonds, in die er anlegt.'};
// undefined: lädt noch, null: gibt es nicht mehr
function vglFakten(isin, {A, J, p: ann = 6}) {
  const V = VGL(), f = S.fonds.get(isin);
  if (!f) return S.da ? null : undefined;
  const a = immoArt(f), stopp = rueckgabe(f), alt = zuAlt(f.stand), tf = teilfrei(f), v = Math.round(tf * 100), etf = f.typ === 'ETF';
  const p = perfVon(f, 'y' + J), lang = [J, 5, 3, 1].find(j => j <= J && ok(perfVon(f, 'y' + j)) && ok(f.pa?.['y' + j]));
  const zeit = j => j === 1 ? 'im letzten Jahr' : `in den letzten ${j} Jahren`;
  const dd = ok(f.risk?.dd5) ? [f.risk.dd5, 'in den letzten 5 Jahren'] : [f.risk?.ddmax, 'seit dem Start'];
  const fremd = f.kurswhg && f.kurswhg !== 'EUR' ? {USD: 'US-Dollar', CHF: 'Schweizer Franken', GBP: 'britischen Pfund'}[f.kurswhg] || f.kurswhg : '';
  const frist = a === 'offen' && f.isin.startsWith('DE') ? 'Anteile musst du mindestens 24 Monate halten und die Rückgabe 12 Monate vorher ankündigen.' : '';
  const agio = f.aa > 0 ? 'bis zu ' + pz(f.aa, f.aa % 1 ? 2 : 0) : '';
  const jung = typeof f.auflage === 'string' && tag(f.auflage) > Date.now() - J * 365.25 * 864e5;
  return {
    name: f.kurz2 || f.kurz || f.name, kurz: V.kuerze(kn(f), 60), art: [typText(f), artKurz(f), ['offen', 'sonst'].includes(a) ? '' : REGION[f.region]].filter(Boolean).join(' · '), logo: cls => logo(f, cls),
    zeig: () => { location.hash = href(isin); },
    zahl: lang ? {v: pct(f.pa['y' + lang]), t: lang === 1 ? 'im letzten Jahr' : `im Jahr, letzte ${lang} Jahre`} : {v: pz(f.ter), t: 'laufende Kosten im Jahr'},
    ertrag: J > 10 ? (ok(f.ter) ? {summe: kosten(f, A, J, ann / 100, true).mit - A, jahre: J, art: 'annahme', wie: `${pz(ann, ann % 1 ? 1 : 0)} im Jahr, davon gehen ${pz(f.ter)} laufende Kosten ab${agio ? ` und beim Kauf der Ausgabeaufschlag von ${agio}` : ''}`, steuer: {teilfrei: tf}} : null)
      : ok(p) ? {summe: A * p / 100, jahre: J, art: 'rueck', wie: `${pct(p)} ${zeit(J)}${fremd ? `, gerechnet in ${fremd}` : ''}${agio ? `. Der Ausgabeaufschlag von ${agio} beim Kauf ist nicht abgezogen` : ''}`, steuer: {teilfrei: tf}} : null,
    warum: J > 10 ? 'Zu diesem Fonds fehlen die laufenden Kosten.' : alt ? `Die Zahlen dieses Fonds sind vom ${dmy(f.stand)} und damit zu alt für einen Vergleich.`
      : `Es gibt noch keine Zahlen für ${J === 1 ? 'ein Jahr' : J + ' Jahre'}${jung ? `: Der Fonds ist erst seit dem ${dmy(f.auflage)} am Markt` : ''}.`,
    warn: [stopp ? `${stopp.text.replace(/\.$/, '')} (Stand ${stopp.stand}).` : '', fremd && ok(p) ? `Die Wertentwicklung ist in ${fremd} gerechnet. In Euro kann sie anders ausfallen.` : ''].filter(Boolean),
    fragen: {
      zusage: ['Nichts', `Weder Ertrag noch Rückzahlung sind zugesagt. ${BEWEGT[a && a !== 'aktien' ? a : a ? 'aktien' : f.klasse] || BEWEGT.misch}`],
      sicher: ['Sondervermögen, aber Kursrisiko', `Dein Anteil bleibt deiner, auch wenn die Fondsgesellschaft pleitegeht (Sondervermögen). Vor Kursverlusten schützt das nicht.`
        + (f.sri ? ` Risikoklasse ${f.sri} von 7: ${SRI_TXT[f.sri]} Risiko.` : '') + (ok(dd[0]) && rund(dd[0], 1) < 0 && !alt ? ` Stärkster Rückgang ${dd[1]}: ${pct(dd[0], 1)}.` : '')],
      frei: stopp ? [stopp.kurz, stopp.text + (stopp.art === 'teil' ? ` Außerdem gilt: ${frist}` : ' Vielleicht findest du an der Börse einen Käufer, dort oft nur mit Abschlag.')]
        : frist ? ['Erst nach 24 Monaten', `${frist} Ein Verkauf an der Börse kann früher möglich sein, dann zum Kurs des Tages.`]
        : a === 'offen' || a === 'sonst' ? ['Mit Fristen', 'Wie oft und mit welcher Frist du Anteile zurückgeben kannst, steht im Verkaufsprospekt.']
        : ['Jeden Börsentag', etf ? 'Du kannst an jedem Handelstag an der Börse verkaufen, zum Kurs des Tages.' : 'Du kannst Anteile in der Regel an jedem Börsentag zurückgeben, zum Preis des Tages.'],
      kosten: [`${pz(f.ter)} im Jahr${agio ? `, ${agio} beim Kauf` : ''}`, `Laufende Kosten: bei ${eur0(A)} rund ${eur0(A * nz(f.ter, 0) / 100)} im Jahr. Sie sind in der Wertentwicklung schon abgezogen.`
        + (agio ? ` Beim Kauf kommt ein Ausgabeaufschlag von ${agio} dazu, oft mit Rabatt.` : etf || f.aa === 0 ? '' : ' Ob ein Ausgabeaufschlag dazukommt, steht im Basisinformationsblatt.')
        + (f.rn > 0 ? ` Bei der Rückgabe kostet es ${pz(f.rn)}.` : '') + ' Ordergebühren und Depotkosten hängen von deiner Bank ab.'],
      steuer: [v ? `${v}${NB}% des Gewinns steuerfrei` : 'Abgeltungsteuer auf den Gewinn', (v ? `Diese Teilfreistellung gilt für ${f.klasse === 'immobilien' ? 'offene Immobilienfonds' : v === 30 ? 'Aktienfonds' : 'Mischfonds, die laut Anlagebedingungen mindestens 25 % in Aktien anlegen'}. Auf den Rest fällt Abgeltungsteuer an.`
        : 'Gewinne und Ausschüttungen sind Kapitalerträge.' + (a ? ' Ob ein Teil steuerfrei bleibt (Teilfreistellung), steht im Verkaufsprospekt.' : '')) + ' Schon vor dem Verkauf zahlst du Steuer auf Ausschüttungen oder die Vorabpauschale; sie wird beim Verkauf angerechnet.'],
    },
    daten: [['ISIN', f.isin], ['Fondsgesellschaft', f.kvg], ['Vergleichsindex', indexName(f)], ['Fondsvolumen', ok(f.vol) ? gross(f.vol) : ''], ['Erträge', ertragText(f)], ['Aufgelegt', dmy(f.auflage)], ['Zahlen vom', dmy(f.stand)]]
      .filter(z => z[1]).map(([k, x]) => [k, V.kuerze(x, 200)]),
  };
}
/* ---------- Für die Startseite: Anlage-Finder und Suche ---------- */
window.anlage = window.anlage || {};
Object.assign(window.anlage, {
  fondsLogo: (f, cls) => logo(f, cls),
  // Linien-Diagramm mit Fadenkreuz, auch für Edelmetalle und Anleihen
  chartLinie: (box, reihen, opt) => linie(box, reihen, opt),
  // Kursreihe eines Metalls oder einer Kryptowährung ({t0, p}): ein Kurs je Tag, am Ende der Kurs von jetzt (zeit: von wann er ist).
  // Er zählt für seinen Tag, wie in update_edelmetall.py und update_krypto.py. null: noch kein Verlauf
  kursReihe(k, wert, zeit) {
    const pts = reihe(k), t = Date.parse(zeit), heute = t ? tag(BTAG.format(t)) : NaN;
    return pts && ok(wert) && heute >= pts[pts.length - 1][0] ? [...pts.filter(p => p[0] < heute), [heute, wert]] : pts;
  },
  // Kurse der letzten n Monate ab dem letzten Kurs am oder vor dem Stichtag (gibt es ihn im Monat nicht, zählt dessen letzter Tag).
  // null: so weit reichen die Kurse nicht zurück
  kurseSeit(pts, n) {
    const d = new Date(pts[pts.length - 1][0]), m = d.getUTCFullYear() * 12 + d.getUTCMonth() - n, j = Math.floor(m / 12), mo = m - j * 12;
    const z = Date.UTC(j, mo, Math.min(d.getUTCDate(), new Date(Date.UTC(j, mo + 1, 0)).getUTCDate()));
    let i = pts.length - 1;
    while (i >= 0 && pts[i][0] > z) i--;
    return i >= 0 && i < pts.length - 1 && z - pts[i][0] <= 15 * 864e5 ? pts.slice(i) : null;
  },
  // Fondsliste nur mit dieser Fondsart öffnen, auf Wunsch auch nur mit diesen Risikoklassen
  fondsKlasse(k, sri) {
    S.f = Object.assign({}, F0, {per: S.f.per, sort: S.f.sort, klasse: KLASSE[k] ? k : '', sri: sriWahl(sri)});
    steuerSetzen();
    $('fq').value = '';
    filterNeu();
    location.hash = 'fonds';
  },
  // Fondsliste mit dieser Suche und ohne andere Filter öffnen
  fondsSuchen(q) {
    S.f = Object.assign({}, F0, {per: S.f.per, sort: S.f.sort});
    steuerSetzen();
    $('fq').value = String(q || '').slice(0, 80);
    filterNeu();
    location.hash = 'fonds';
  },
  // Fondsliste mit allen Fonds öffnen, die in ein Altersvorsorgedepot dürfen
  fondsAvd() {
    S.f = Object.assign({}, F0, {per: S.f.per, avd: true});
    steuerSetzen();
    $('fq').value = '';
    filterNeu();
    location.hash = 'fonds';
  },
  fondsTeil, fdVgl: vglFakten,
});
addEventListener('ansicht', e => { S.ziel = e.detail; if (e.detail.v !== 'detail') dIsin = null; if (e.detail.v !== 'vergleich') vKey = ''; zeige(); if (e.detail.v === 'fonds') requestAnimationFrame(pfeile); });
addEventListener('claude:export', e => {
  if (!S.fonds.size) return;
  const l = S.liste.length ? S.liste : gefiltert();
  e.detail.setRows('#fliste', l.map(f => ({
    'Name': f.name, 'ISIN': f.isin, 'WKN': f.wkn || '', 'Art': typText(f), 'Fondsgesellschaft': f.kvg || '', 'Fondsart': artLang(f) || '',
    'Region': REGION[f.region] || '', 'Index': f.index || '', 'Laufende Kosten (%)': f.ter ?? '', 'Ausgabeaufschlag (%)': f.aa ?? '', 'Risikoklasse': f.sri ?? '',
    ...Object.fromEntries(PER.map(([k, , l2]) => ['Wertentwicklung ' + l2 + ' (%)', ok(perfVon(f, k)) ? +perfVon(f, k).toFixed(2) : ''])),
    'Volatilität 3 Jahre (%)': f.risk?.v3 ?? '', 'Größter Verlust 5 Jahre (%)': f.risk?.dd5 ?? '', 'Fondsvolumen (€)': f.vol ?? '',
    'Aufgelegt': dmy(f.auflage), 'Erträge': ertragText(f), 'Stand': dmy(f.stand)})));
});
binden();
S.ziel = window.anlageZiel || null;
S.top = window.tgTop || null;
zeige();
zeigeNews();
verbinde();
})();
