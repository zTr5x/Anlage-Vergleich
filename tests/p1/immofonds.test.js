// Angaben bei Fonds, die leicht falsch werden. Immobilienfonds: drei Sorten sauber getrennt (Fonds mit Immobilienaktien, offene Immobilienfonds, Dachfonds), passende
// Teilfreistellung, ein Hinweis bei Fonds, die gerade keine oder nur einen Teil der Anteile zurücknehmen; Indexfonds sind nicht
// „aktiv“; Zahlen von vor Jahren stehen nicht da, als wären sie von heute.
// Daten: Export mit allen Fonds (EXPORT_FONDS, sonst live-export-voll); nur dort sind alle Immobilienfonds dabei.
process.env.EXPORT = process.env.EXPORT_FONDS || 'live-export-voll';
const fs = require('fs');
const {seite, ok, ende, faktenPruefen, SCHLIMM} = require('./hilfe');
const FD = fs.readFileSync('/tmp/claude-0/s/621507983099/scratchpad/' + process.env.EXPORT + '/fonds.jsonl', 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l).data);

/* Von Hand eingeteilt, nach Name, Index und Fondsgesellschaft */
const AKTIEN = ['BE0058187841', 'FR0000170193', 'IE0033534557', 'IE00B0T0GQ85', 'IE00B83ZLT36', 'IE00BYM2RD39', 'LU0209137388', 'LU0216734045', 'LU0224508670', 'LU0266012235', 'LU0555017424', 'LU0705259769',
  'LU0842063009', 'LU1218206172', 'LU1237520744', 'LU2615889271'];
const DACH = ['LU0498013860', 'DE0009847483'];
const immo = FD.filter(f => f.klasse === 'immobilien'), sorte = f => f.typ === 'ETF' || AKTIEN.includes(f.isin) ? 'aktien' : DACH.includes(f.isin) ? 'dach' : 'offen';
const AUSLAND = ['DE0007483612', 'DE0009805515', 'DE0009805556', 'DE000DK0LLA6', 'DE000DK0TWX8'];  // 80 % Teilfreistellung laut Datenquelle
/* Rückgabe gestoppt oder begrenzt, Stand Dezember 2026: Stiftung Warentest, FMA, Fondsgesellschaften */
const STOPP = {DE000A1CUAY0: ['zu', '15. Januar 2026'], DE000A111Z29: ['ende', '25. März 2026'], DE0006791825: ['ende', '29. Juni 2026'], DE000A0YFRV7: ['ende', '13. Oktober 2026'], DE000A2ATC31: ['zu', '20. Oktober 2026'],
  DE000A2PFZU6: ['zu', '30. November 2026'], DE0009807008: ['teil', '28. Oktober 2026', '10 %'], DE0009807081: ['teil', '7. Dezember 2026', '25 %'], AT0000615158: ['ende', '23. Oktober 2023'],
  LU0054734388: ['zu', '1. März 2022']};  // kein Immobilienfonds: UniEM Osteuropa, wegen der Russland-Sanktionen
const kurz = o => JSON.stringify(o).slice(0, 700);
const glatt = s => String(s || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();

(async () => {
  const s = await seite({hash: '#fonds', warte: 2600});
  const p = s.page;
  ok('daten', immo.length >= 59 && AKTIEN.concat(DACH).every(i => immo.some(f => f.isin === i)) && Object.keys(STOPP).every(i => FD.some(f => f.isin === i)), String(immo.length));

  /* ---------- Fondsliste ---------- */
  await p.click('label[for="fk-immobilien"]'); await p.waitForTimeout(400);
  for (let n = 0; n < 8 && await p.$eval('#fmehr', b => !b.hidden && b.offsetParent !== null); n++) { await p.click('#fmehr'); await p.waitForTimeout(150); }
  const zeilen = async () => Object.fromEntries((await p.$$eval('#fliste .frow', L => L.map(li => [li.dataset.isin, [li.querySelector('.fsub').textContent, li.querySelector('.k1 b').textContent]]))).map(([i, t]) => [i, t.map(glatt)]));
  const Z1 = await zeilen();
  await p.click('label[for="fk-alle"]');
  const Z2 = {};
  for (const q of ['UniEM Osteuropa', 'Vanguard', 'Amundi Index', 'MSCI World']) { await p.fill('#fq', q); await p.waitForTimeout(400); Object.assign(Z2, await zeilen()); }
  const alleZ = {...Z2, ...Z1}, Z = Object.fromEntries(Object.entries(alleZ).map(([i, [t]]) => [i, t]));
  const WORT = {aktien: t => /Immobilienaktien/.test(t) && !/Offener/i.test(t), offen: t => /Offener Immobilienfonds/.test(t), dach: t => /Immobilienfonds/.test(t) && !/Offener|Immobilienaktien/i.test(t)};
  const falsch = immo.filter(f => !WORT[sorte(f)](Z[f.isin] || '')).map(f => `${f.name}: ${Z[f.isin]}`);
  ok('liste_bezeichnung', !falsch.length, `${falsch.length} falsch: ` + kurz(falsch));
  // wer gerade nicht oder nur teilweise auszahlt, steht schon in der Liste damit da
  const stumm = Object.entries(STOPP).filter(([i, [a, , q]]) => !(a === 'teil' ? new RegExp('Rückgabe nur zu ' + q) : a === 'ende' ? /wird aufgelöst/ : /Rückgabe ausgesetzt/).test(Z[i] || '')).map(([i]) => i + ' ' + Z[i]);
  const laut = immo.filter(f => !STOPP[f.isin] && /ausgesetzt|aufgelöst|nur zu/.test(Z[f.isin] || '')).map(f => f.name);
  ok('liste_rueckgabe', !stumm.length && !laut.length, kurz([stumm, laut]));

  // Indexfonds von Vanguard und anderen wählt niemand aktiv aus; echte aktive Fonds heißen weiter so
  const index = FD.filter(f => f.typ === 'Fonds' && /\bindex\b/i.test(f.name) && Z[f.isin]);
  ok('liste_indexfonds', index.length >= 10 && index.every(f => /^Indexfonds · /.test(Z[f.isin])) && /^Aktiver Fonds · /.test(Z.DE0009805507) && /^ETF · /.test(Z.IE00B4L5Y983), kurz(index.map(f => Z[f.isin])));
  // Zahlen aus 2022 und 2023 sind keine „1 Jahr“-Zahlen von heute
  ok('liste_veraltet', alleZ.LU0054734388?.[1] === '–' && alleZ.LU1681039480?.[1] === '–' && /%/.test(alleZ.DE0009805507?.[1]), kurz([alleZ.LU0054734388, alleZ.LU1681039480, alleZ.DE0009805507]));

  /* ---------- Fondsseite ---------- */
  const oeffne = async isin => {
    await p.evaluate(i => { location.hash = '#fonds-' + i.toLowerCase(); }, isin);
    await p.waitForFunction(i => document.querySelector('#dbody .dids')?.textContent.includes(i), isin, {timeout: 6000}).catch(() => {});
    await p.waitForTimeout(250);
    const x = await p.evaluate(() => ({
      art: Object.fromEntries([...document.querySelectorAll('#dfacts > div')].map(d => [d.querySelector('dt').textContent, d.querySelector('dd').textContent])),
      text: document.getElementById('dbes')?.textContent, tf: document.querySelector('#stx-fd select[data-tf]')?.value, hin: document.querySelector('#stx-fd .stxhin')?.textContent || '',
      stopp: document.querySelector('#dbody .fstopp')?.innerText || '', quelle: document.querySelector('#dbody .fstopp a')?.href || '', alles: document.getElementById('dbody').innerText}));
    return {...x, stopp: glatt(x.stopp), hin: glatt(x.hin)};
  };
  const axa = await oeffne('FR0000170193');
  ok('seite_immobilienaktien', axa.art.Fondsart === 'Immobilienaktien-Fonds' && !/offene/i.test(axa.text) && /Verkaufsprospekt/.test(axa.art.Teilfreistellung || '') && axa.tf === '0' && /Teilfreistellung/.test(axa.hin), kurz([axa.art.Fondsart, axa.art.Teilfreistellung, axa.text, axa.tf, axa.hin]));
  const amp = await oeffne('DE0009847483');
  ok('seite_dachfonds', amp.art.Fondsart === 'Immobilienfonds' && !/offene/i.test(amp.text) && amp.tf === '0' && !amp.stopp, kurz([amp.art.Fondsart, amp.text, amp.tf]));
  const uni = await oeffne('DE0009805507'), glo = await oeffne('DE0009805556');
  ok('seite_offener_fonds', uni.art.Fondsart === 'Offener Immobilienfonds' && /offener Immobilienfonds/.test(uni.text) && /^60 %/.test(glatt(uni.art.Teilfreistellung)) && uni.tf === '60' && !uni.stopp && glo.tf === '80' && /^80 %/.test(glatt(glo.art.Teilfreistellung)), kurz([uni.art.Teilfreistellung, uni.tf, uni.stopp, glo.art.Teilfreistellung, glo.tf]));
  // die Datenquelle meldet bei manchen reinen Aktienfonds und den meisten Mischfonds 0 %: das steht dann nicht als Tatsache da
  const div = await oeffne('DE0009848119'), welt = await oeffne('IE00B4L5Y983'), misch = await oeffne(FD.find(f => f.klasse === 'misch' && f.tfs === 0).isin), rent = await oeffne(FD.find(f => f.klasse === 'anleihen' && f.tfs === 0).isin);
  ok('seite_teilfreistellung', !div.art.Teilfreistellung && div.tf === '30' && /^30 %/.test(glatt(welt.art.Teilfreistellung)) && !misch.art.Teilfreistellung && misch.tf === '15' && rent.art.Teilfreistellung === 'keine' && rent.tf === '0', kurz([div.art.Teilfreistellung, welt.art.Teilfreistellung, misch.art.Teilfreistellung, misch.tf, rent.art.Teilfreistellung]));

  const van = await oeffne('IE00B03HCZ61');
  ok('seite_indexfonds', van.art.Art === 'Indexfonds' && !/aktiv/i.test(van.text) && /Index MSCI World/.test(glatt(van.text)), kurz([van.art.Art, van.text]));

  // Hinweis mit Datum, Stand und Quelle auf jeder betroffenen Fondsseite
  const schlecht = [];
  for (const [i, [a, seit, q]] of Object.entries(STOPP)) {
    const x = await oeffne(i), t = x.stopp;
    const passt = t.includes(seit) && /Stand (2\d|3\d)\. Dezember 2026/.test(t) && /^https:\/\//.test(x.quelle) && !SCHLIMM.test(x.alles)
      && (a === 'teil' ? t.includes(q) && !/keine Anteile/.test(t) : /keine Anteile/.test(t)) && (a === 'ende') === /aufgelöst/.test(t);
    if (!passt) schlecht.push(i + ': ' + t + ' ' + x.quelle);
  }
  ok('seite_rueckgabe', !schlecht.length, kurz(schlecht));

  /* ---------- Fakten für den Vergleich, alle Fonds ---------- */
  const F = (await faktenPruefen(p, {fd: FD.map(f => f.isin)})).fd;
  ok('fakten_alle_fonds', !F.fehler.length && !F.laedt && F.da === FD.length, kurz(F));
  const X = await p.evaluate(L => Object.fromEntries(L.map(i => { const x = window.anlage.fdVgl?.(i, {A: 10000, J: 5}); return [i, x && {art: x.art, warn: x.warn, frei: x.fragen.frei, steuer: x.fragen.steuer, tf: x.ertrag?.steuer?.teilfrei}]; })), immo.map(f => f.isin).concat('LU0054734388'));
  const g = i => glatt(JSON.stringify(X[i] || {frei: ['', ''], warn: []}));
  // Fristen von 24 und 12 Monaten gibt es nur bei offenen Immobilienfonds nach deutschem Recht
  const frist = immo.filter(f => (sorte(f) === 'offen' && f.isin.startsWith('DE') && !['zu', 'ende'].includes(STOPP[f.isin]?.[0])) !== (/24 Monate/.test(g(f.isin)) && /12 Monate/.test(g(f.isin)))).map(f => f.name + ' ' + g(f.isin));
  ok('vergleich_fristen', !frist.length, `${frist.length}: ` + kurz(frist));
  const tf = immo.filter(f => X[f.isin]?.tf !== undefined && X[f.isin].tf !== (sorte(f) !== 'offen' ? 0 : AUSLAND.includes(f.isin) ? .8 : .6)).map(f => f.name + ' ' + X[f.isin].tf);
  ok('vergleich_teilfreistellung', !tf.length && immo.filter(f => X[f.isin]?.tf !== undefined).length > 40, kurz(tf));
  const st = Object.entries(STOPP).filter(([i, [a, seit, q]]) => { const x = X[i], w = glatt(x?.warn.join(' ')), k = glatt(x?.frei[0]); return !(w.includes(seit) && (a === 'teil' ? k === `Derzeit nur zu ${q}` : k === 'Derzeit nicht')); }).map(([i]) => g(i));
  ok('vergleich_rueckgabe', !st.length && !X.DE0009805507?.warn.length, kurz(st));
  const alt = await p.evaluate(() => ['LU0054734388', 'LU1681039480'].map(i => { const x = window.anlage.fdVgl?.(i, {A: 10000, J: 5}); return x && [x.ertrag, x.warum, x.zahl]; }));
  ok('vergleich_veraltet', alt.every(x => x && x[0] === null) && /28\.02\.2022/.test(alt[0][1]) && /29\.11\.2023/.test(alt[1][1]) && alt.every(x => !/im Jahr, letzte/.test(x[2].t)), kurz(alt));
  await s.zu('immofonds');
  ende();
})();
