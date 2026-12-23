// Ganz junge Fonds, wie sie der Zwei-Stunden-Takt von selbst aufnimmt: kaum Zahlen, keine oder nur zwei Kurse, keine Länder und Branchen.
// Nirgends Programmreste, nichts Falsches: „pro Jahr“ erst nach einem ganzen Jahr. Dazu aktive ETFs: Sie bilden keinen Index nach.
const {seite, ok, ende, SCHLIMM} = require('./hilfe');
const glatt = s => String(s || '').replace(/ /g, ' ').replace(/\s+/g, ' ').trim();
const kurz = o => JSON.stringify(o).slice(0, 700);

const G = {typ: 'ETF', kvg: 'Union Investment', wkn: null, klasse: 'aktien', region: 'welt', ter: 0.55, sri: 4, vol: 50446103, auflage: '2026-10-15', ertrag: 'thes', intervall: null, index: null, pos: null, top10: null,
  repl: 'not_applicable', whg: 'EUR', kurswhg: 'EUR', domizil: 'IE', hedged: false, perf: {}, pa: {}, risk: {}, stand: '2026-12-22', kurs: null, quelle: 'https://www.finanzfluss.de/informer/etf/x/'};
const kurs = {wert: 10, datum: '2026-12-22', vortag: 10.1, art: 'boerse'};
const F = {
  LU0000000991: {...G, name: 'Probe Leer Global UCITS ETF', kurz: 'Probe Leer Global'},
  LU0000000992: {...G, name: 'Probe Zwei Kurse UCITS ETF', kurz: 'Probe Zwei Kurse', kurs, index: 'Not Available', pos: 271, repl: 'physical_full'},
  LU0000000993: {...G, name: 'Probe Halbes Jahr UCITS ETF', kurz: 'Probe Halbes Jahr', kurs, index: 'MSCI ACWI NR EUR', pos: 271, top10: 32.6, perf: {d1: -0.35, w1: 4.55, m1: 3.59, max: -2}, pa: {max: -2}},
  LU0000000994: {...G, typ: 'Fonds', name: 'Probe Mischfonds', kurz: 'Probe Mischfonds', klasse: 'misch', repl: null, index: 'NA', kurs: {...kurs, art: 'nav'}, perf: {m1: 1.96, max: -0.69}, pa: {max: -0.69}}};
for (const [isin, f] of Object.entries(F)) f.isin = isin;
const dazu = {fonds: F, fondsinfo: Object.fromEntries(Object.keys(F).map(isin => [isin, {isin}])),
  kurse: {LU0000000992: {isin: 'LU0000000992', whg: 'EUR', art: 'boerse', t0: '2026-12-21', p: [[0, 10.1], [1, 10]]}}};
const AKTIV = 'IE00BF4G7183';  // JPM Europe Research Enhanced: aktiv, schon lange auf der Seite

async function lauf(name, opts) {
  const s = await seite({hash: '#fonds', warte: 2200, dazu, ...opts}), p = s.page;
  await p.fill('#fq', 'Probe'); await p.waitForTimeout(400);
  const L = await p.$$eval('#fliste .frow', L => L.map(li => [li.dataset.isin, li.innerText]));
  ok(name + '_liste', L.length === 4 && L.every(([, t]) => !SCHLIMM.test(t)), kurz(L));
  // „Neueste zuerst“: Die vier jungen stehen vorn, der jüngste ganz oben; bei gleichem Tag entscheidet der Name
  await p.fill('#fq', ''); await p.selectOption('#fsort', 'neu'); await p.waitForTimeout(400);
  const N = await p.evaluate(() => ({isins: [...document.querySelectorAll('#fliste .frow')].map(li => li.dataset.isin), n: document.getElementById('fcount').textContent}));
  const tage = await p.evaluate(L => { const m = window.anlage.fonds; return L.map(i => m.get(i).auflage || ''); }, N.isins);
  ok(name + '_neueste_zuerst', Object.keys(F).every(i => N.isins.slice(0, 40).includes(i)) && tage.every((t, i) => !i || t <= tage[i - 1]) && /sortiert nach Auflagedatum$/.test(N.n), kurz([N.isins.slice(0, 6), tage.slice(0, 8), N.n]));
  await p.selectOption('#fsort', 'vol');
  // Über der Liste steht der neueste Kurs, bei Börsenkursen mit Uhrzeit; wie oft die öffentliche Seite holt, steht hier nicht
  const stand = await p.evaluate(() => document.getElementById('fstand').textContent.replace(/\u00a0/g, ' '));
  const neust = await p.evaluate(() => { const k = [...window.anlage.fonds.values()].map(f => f.kurs).filter(k => k?.datum).sort((a, b) => (a.datum + (a.zeit || '')).localeCompare(b.datum + (b.zeit || ''))).pop(); return k.datum.split('-').reverse().join('.') + (k.zeit ? `, ${k.zeit} Uhr` : ''); });
  ok(name + '_neuester_kurs', stand.endsWith(' Fonds und ETFs · neueste Kurse vom ' + neust), kurz([stand, neust]));
  const seiteZu = async isin => {
    await p.evaluate(h => { location.hash = h; }, '#fonds-' + isin.toLowerCase());
    await p.waitForFunction(i => document.querySelector('#dbody')?.innerText.includes(i), isin, {timeout: 8000}); await p.waitForTimeout(500);
    return p.evaluate(() => ({h: document.querySelector('#dbody h1').textContent, art: document.querySelector('#dbody .dkick').textContent, text: document.getElementById('dbody').innerText, lead: document.getElementById('dbes').textContent,
      jahr: Object.fromEntries([...document.querySelectorAll('#dbody .ptab tbody tr')].map(r => [r.cells[0].textContent, r.cells[2].textContent])),
      brief: Object.fromEntries([...document.querySelectorAll('#dbody dl')].flatMap(d => [...d.querySelectorAll('dt')].map(t => [t.textContent, t.nextElementSibling?.textContent])))}));
  };
  const S = {};
  for (const isin of Object.keys(F)) {
    const x = S[isin] = await seiteZu(isin);
    ok(`${name}_seite_${isin.slice(-1)}`, x.h === F[isin].name && !SCHLIMM.test(x.text) && !/not available|not benchmarked|\bn\/?a\b/i.test(x.text), kurz([x.h, x.text.match(SCHLIMM)?.[0], x.lead, x.brief]));
  }
  ok(name + '_pro_jahr_erst_nach_einem_jahr', S.LU0000000993.jahr['seit Auflage'] === '' && S.LU0000000994.jahr['seit Auflage'] === '', kurz([S.LU0000000993.jahr, S.LU0000000994.jahr]));
  // aktive ETFs
  const akt = await seiteZu(AKTIV), idx = await seiteZu('IE00B4L5Y983');
  ok(name + '_aeltere_fonds_weiter_mit_pro_jahr', /\d %$/.test(glatt(idx.jahr['seit Auflage'])), kurz(idx.jahr));
  ok(name + '_aktiver_etf', [S.LU0000000991, S.LU0000000993, akt].every(x => /^Aktiver ETF · /.test(x.art) && /^Ein aktiv verwalteter ETF von .+: Das Fondsmanagement wählt die Anlagen selbst aus/.test(x.lead) && !/bildet/.test(x.lead)), kurz([S.LU0000000993.art, S.LU0000000993.lead, akt.art, akt.lead]));
  ok(name + '_index_etf_wie_bisher', /^ETF · /.test(idx.art) && /^Der ETF bildet den Index MSCI World nach/.test(idx.lead) && /^ETF · /.test(S.LU0000000992.art) && /^Der ETF bildet einen Index nach und hält 271 Wertpapiere/.test(S.LU0000000992.lead), kurz([idx.art, idx.lead, S.LU0000000992.lead]));
  // alle vier im Vergleich
  await p.evaluate(L => localStorage.setItem('anlageVergleich', JSON.stringify(L)), Object.keys(F).map((i, n) => ({key: 'fd:' + i, name: F[i].kurz, f: n})));
  await p.goto(p.url().replace(/#.*/, '#vergleich')); await p.reload(); await p.waitForTimeout(2200);
  const v = await p.evaluate(() => ({t: document.querySelector('main').innerText, breit: document.documentElement.scrollWidth - innerWidth}));
  ok(name + '_vergleich', !SCHLIMM.test(v.t) && Object.values(F).every(f => v.t.includes(f.kurz)) && (v.t.match(/noch keine Zahlen für 5 Jahre/g) || []).length === 4 && v.breit <= 1, kurz([v.t.match(SCHLIMM)?.[0], v.breit, glatt(v.t).slice(200, 700)]));
  await s.zu(name);
}
(async () => {
  await Promise.all([lauf('desk', {}), lauf('handy', {device: 'iPhone 13'})]);
  ende();
})().catch(e => { console.log('FAIL Abbruch: ' + e.stack); process.exit(1); });
