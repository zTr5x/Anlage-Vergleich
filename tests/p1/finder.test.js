// Anlage-Finder: genau eine Empfehlung je Sparziel (keine Aufteilung), passend zu Ziel, Zeit und Risiko.
// Langfristige Ziele bekommen nie ein Tagesgeldkonto, auch nicht für die monatliche Rate. Fonds kommen von Union Investment.
// Daten: Export mit allen Fonds (EXPORT_FONDS, sonst live-export-voll).
process.env.EXPORT = process.env.EXPORT_FONDS || 'live-export-voll';
const fs = require('fs');
const {seite, ok, ende, SCHLIMM} = require('./hilfe');
const lies = n => new Map(fs.readFileSync('/tmp/claude-0/s/621507983099/scratchpad/' + process.env.EXPORT + `/${n}.jsonl`, 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l).data).filter(f => f.isin).map(f => [f.isin, f]));
const FD = lies('fonds'), KURSE = lies('kurse');
// Von Hand ausgesucht: der größte passende Fonds von Union Investment, bei regelmäßigen Erträgen der mit den häufigsten Ausschüttungen.
// UniGlobal Vorsorge ist ein wenig größer als UniGlobal, es gibt ihn aber nur in den Riester-Verträgen (UniProfiRente).
const UNION = [[{ziel: 'anschaffung', dauer: 2, risiko: 2}, 'LU0262776809'], [{ziel: 'rente', dauer: 5, risiko: 2}, 'DE000A0RPAM5'], [{ziel: 'rente', dauer: 5, risiko: 3}, 'DE0008491044'], [{ziel: 'rente', dauer: 5, risiko: 4}, 'DE0008491051'],
  [{ziel: 'ertrag', dauer: 4, risiko: 2}, 'LU2090750089'], [{ziel: 'ertrag', dauer: 4, risiko: 3}, 'LU1390462189'], [{ziel: 'ertrag', dauer: 5, risiko: 4}, 'LU1570401114']];
const glatt = s => String(s || '').replace(/[\u00a0\u202f]/g, ' ').replace(/\s+/g, ' ').trim();
const kurz = o => JSON.stringify(o).slice(0, 700);
const NUR = process.env.NUR ? process.env.NUR.split(',') : null;

// Von Hand festgelegt, je Dauer 1 bis 5: [sicher einmalig, sicher monatlich, vorsichtig, ausgewogen, chancenorientiert]
const lang = [['kurz', 'kurz', 'kurz', 'kurz', 'kurz'], ['fg', 'kurz', 'kurz', 'kurz', 'kurz'], ['fg', 'kurz', 'misch2', 'misch3', 'misch3'], ['fg', 'kurz', 'misch2', 'misch3', 'aktien'], ['fg', 'kurz', 'misch2', 'misch3', 'aktien']];
const alle = a => [a, a, a, a, a];
const SOLL = {
  notgroschen: [1, 2, 3, 4, 5].map(() => alle('tg')),
  anschaffung: [alle('tg'), ['tg', 'tg', 'kurz', 'kurz', 'kurz'], ['fg', 'kurz', 'kurz', 'kurz', 'kurz'], ['fg', 'kurz', 'misch2', 'misch3', 'misch3'], ['fg', 'kurz', 'misch2', 'misch3', 'aktien']],
  wohnen: [alle('tg'), ['tg', 'tg', 'kurz', 'kurz', 'kurz'], alle('bsv'), alle('bsv'), alle('bsv')],
  rente: lang, aufbau: lang, ertrag: lang,
};

const auf = async p => { if (await p.evaluate(() => document.getElementById('fiinhalt').hidden)) { await p.click('#fizu'); await p.waitForTimeout(700); } };
// Angaben setzen wie ein Mensch, der klickt: nur was genannt ist
const setze = (p, a) => p.evaluate(async a => {
  const f = document.getElementById('fiform');
  if (a.neu) for (const r of f.querySelectorAll('input[type=radio]')) r.checked = false;
  for (const [n, v] of [['fziel', a.ziel], ['fdauer', a.dauer], ['frisiko', a.risiko]]) {
    if (v == null) continue;
    const r = f.querySelector(`input[name="${n}"][value="${v}"]`); r.checked = true; r.dispatchEvent(new Event('change', {bubbles: true}));
  }
  for (const [id, v] of [['fbetrag', a.betrag], ['frate', a.rate]]) if (v != null) { const i = document.getElementById(id); i.value = String(v); i.dispatchEvent(new Event('input', {bubbles: true})); }
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
}, a);
const lage = p => p.evaluate(() => {
  const e = document.getElementById('fierg'), k = [...e.querySelectorAll('.fib')], z = [...e.querySelectorAll('.fip li')], a = z[0]?.querySelector('a');
  return {karten: k.length, produkte: z.length, balken: e.querySelectorAll('.fibar').length, titel: k[0]?.querySelector('h4')?.textContent || '', karte: k[0]?.innerText || '', text: e.innerText,
    ziel: a ? {href: a.getAttribute('href'), tg: a.dataset.tg || '', fg: a.dataset.fg || '', fgp: a.dataset.fgp || '', bsv: a.dataset.bsv || ''} : null, logo: !!z[0]?.querySelector('.logo'),
    dauer: document.querySelector('input[name=fdauer]:checked')?.value || '', status: document.getElementById('fistatus').textContent, ende: !document.getElementById('fiende').hidden};
});
const fonds = x => FD.get((x.ziel?.href || '').replace('#fonds-', '').toUpperCase());
// Art allein aus dem empfohlenen Produkt ablesen
function art(x) {
  if (!x.ziel) return 'nichts';
  if (x.ziel.tg) return 'tg';
  if (x.ziel.fg) return 'fg';
  if (x.ziel.bsv) return 'bsv';
  const f = fonds(x);
  if (!f) return 'unbekannt ' + x.ziel.href;
  if (f.klasse === 'anleihen' && f.sri === 1) return 'kurz';
  if (f.klasse === 'misch') return 'misch' + f.sri;
  if (f.klasse === 'aktien' && f.region === 'welt' && f.sri >= 3 && f.sri <= 4) return 'aktien';
  return f.klasse + f.sri;
}

async function tabelle() {
  const s = await seite({hash: '#start', warte: 2600});
  const p = s.page;
  await auf(p);
  const falsch = [], mehr = [], worte = [], aus = [], spar = [], risiko = [], ohneLogo = [], andere = [], jahre = [];
  let n = 0;
  for (const [ziel, D] of Object.entries(SOLL)) for (let d = 1; d <= 5; d++) for (const [i, r, betrag, rate] of [[0, 1, 10000, 0], [1, 1, 0, 200], [1, 1, 10000, 200], [2, 2, 10000, 0], [2, 2, 0, 200], [3, 3, 10000, 0], [3, 3, 0, 200], [4, 4, 10000, 0], [4, 4, 0, 200]]) {
    await setze(p, {neu: true, ziel, dauer: d, risiko: r, betrag, rate});
    const x = await lage(p), a = art(x), wo = `${ziel}/${d}/${r}/${betrag}+${rate}`, f = fonds(x);
    n++;
    if (a !== D[d - 1][i]) falsch.push(`${wo}: ${a} statt ${D[d - 1][i]}`);
    if (x.karten !== 1 || x.produkte !== 1 || x.balken) mehr.push(`${wo}: ${x.karten} Karten, ${x.produkte} Produkte`);
    if (SCHLIMM.test(x.text)) worte.push(`${wo}: ${SCHLIMM.exec(x.text)[0]}`);
    if (!x.logo) ohneLogo.push(wo);
    if (ziel === 'ertrag' && f && f.ertrag !== 'aus') aus.push(`${wo}: ${f.kurz}`);
    if (['rente', 'aufbau', 'ertrag'].includes(ziel) && /Tagesgeld|Sparkonto/.test(x.karte)) spar.push(`${wo}: ${glatt(x.karte).slice(0, 120)}`);
    // Fonds, der schon stärker gefallen ist, als es zur Wahl passt
    if (f && r < 4) { const dd = f.risk?.ddmax; if (!(dd >= [0, -6, -20, -40][r])) risiko.push(`${wo}: ${f.kurz} ${dd}`); }
    if (f && f.kvg !== 'Union Investment') andere.push(`${wo}: ${f.kurz}`);
    // das Jahr beim Rückgang ist der Beginn der Kurse, nicht die Auflage: UniGlobal gibt es seit 1960, Kurse erst ab 1999
    if (f) { const j = /Fonds seit (?:dem Start )?(\d{4}) zwischendurch/.exec(glatt(x.text))?.[1], ab = KURSE.get(f.isin).t0.slice(0, 4); if (j !== ab) jahre.push(`${wo}: ${f.kurz} ${j} statt ${ab}`); }
  }
  ok('eine_anlage_je_ziel', !falsch.length && n === 270, `${falsch.length} von ${n}: ${kurz(falsch.slice(0, 8))}`);
  ok('nie_mehr_als_eine', !mehr.length, `${mehr.length}: ${kurz(mehr.slice(0, 5))}`);
  ok('langfristig_nie_sparkonto', !spar.length, kurz(spar.slice(0, 4)));
  ok('ertraege_werden_ausgezahlt', !aus.length, kurz(aus.slice(0, 5)));
  ok('fonds_von_union', !andere.length, kurz(andere.slice(0, 5)));
  ok('rueckgang_seit_wann', !jahre.length, `${jahre.length}: ${kurz(jahre.slice(0, 5))}`);
  ok('rueckgang_passt_zum_risiko', !risiko.length, kurz(risiko.slice(0, 5)));
  ok('keine_programmreste', !worte.length, kurz(worte.slice(0, 5)));
  ok('empfehlung_mit_logo', !ohneLogo.length, kurz(ohneLogo.slice(0, 5)));
  await s.zu('tabelle');
}

async function beispiele() {
  const s = await seite({hash: '#start', warte: 2600});
  const p = s.page;
  await auf(p);
  const zeig = async a => { await setze(p, {neu: true, ...a}); return lage(p); };
  // Konsum: kurze Laufzeit
  let x = await zeig({ziel: 'anschaffung', dauer: 2, risiko: 2, betrag: 5000, rate: 0});
  ok('konsum_uniopti', x.ziel?.href === '#fonds-lu0262776809' && /UniOpti4/.test(x.karte) && /kurz/i.test(x.titel) && /Risikoklasse 1/.test(glatt(x.karte)), kurz(x));
  // je Wahl genau der von Hand ausgesuchte Fonds, und es steht offen dabei, dass nur Union Investment zur Wahl steht
  const daneben = [];
  for (const [a, isin] of UNION) {
    x = await zeig({betrag: 10000, rate: 0, ...a});
    if (fonds(x)?.isin !== isin) daneben.push(`${a.ziel}/${a.dauer}/${a.risiko}: ${fonds(x)?.kurz || x.ziel?.href} statt ${FD.get(isin).kurz}`);
    else if (!/nur Fonds von Union Investment/.test(glatt(x.text))) daneben.push(FD.get(isin).kurz + ' ohne Hinweis');
  }
  ok('union_fonds_je_wahl', !daneben.length, kurz(daneben));
  x = await zeig({ziel: 'ertrag', dauer: 4, risiko: 3, betrag: 10000, rate: 0});
  ok('ertraege_alle_drei_monate', /alle drei Monate/.test(x.karte), glatt(x.karte));
  x = await zeig({ziel: 'ertrag', dauer: 5, risiko: 4, betrag: 10000, rate: 0});
  ok('dividendenfonds', x.titel === 'Dividendenfonds weltweit' && /Dividende/.test(x.karte) && !/ETF/.test(x.karte), glatt(x.karte));
  // Altersvorsorge mit monatlicher Rate: ein weltweiter Aktienfonds, kein Wort vom Sparkonto
  x = await zeig({ziel: 'rente', dauer: 5, risiko: 4, betrag: 0, rate: 200});
  ok('altersvorsorge_monatlich', art(x) === 'aktien' && /200 € im Monat/.test(glatt(x.text)) && /Sparplan/.test(x.karte) && x.titel === 'Aktienfonds weltweit' && /1,\d\d % Kosten im Jahr · bis 5 % Ausgabeaufschlag/.test(glatt(x.karte)) && !/kostet wenig|ETF/.test(x.karte), kurz(x));
  ok('rueckgang_in_euro', /−\d+ %/.test(glatt(x.text)) && /10\.000 €/.test(glatt(x.text)) && /auch mehr/.test(x.text), glatt(x.text).slice(0, 900));
  x = await zeig({ziel: 'rente', dauer: 5, risiko: 4, betrag: 20000, rate: 0});
  const dd = fonds(x)?.risk?.ddmax;
  ok('rueckgang_gerechnet', glatt(x.text).includes(Math.round(-dd / 100 * 20000).toLocaleString('de-DE') + ' €'), kurz([dd, glatt(x.text).slice(0, 700)]));
  // ausgewogen: Mischfonds
  x = await zeig({ziel: 'aufbau', dauer: 4, risiko: 3, betrag: 10000, rate: 100});
  ok('ausgewogen_mischfonds', art(x) === 'misch3' && fonds(x).kurz === 'UniRak' && x.titel === 'Mischfonds', kurz([x.titel, fonds(x)?.kurz]));
  // Festgeld: Laufzeit passt zur Zeit, Zinsen in Euro
  x = await zeig({ziel: 'rente', dauer: 3, risiko: 1, betrag: 10000, rate: 0});
  ok('sicher_festgeld', x.ziel?.fg && JSON.parse(x.ziel.fgp).lz === 36 && /3 Jahre/.test(glatt(x.karte)) && /€ Zinsen/.test(glatt(x.karte)) && /100\.000 €/.test(glatt(x.text)), kurz(x));
  x = await zeig({ziel: 'ertrag', dauer: 4, risiko: 1, betrag: 10000, rate: 0});
  ok('festgeld_zahlt_jaehrlich', x.ziel?.fg && /jedes Jahr/.test(x.karte), glatt(x.karte));
  // Wohneigentum: Bausparvertrag, das Risiko muss niemand angeben
  x = await zeig({ziel: 'wohnen', dauer: 4, betrag: 10000, rate: 200});
  ok('wohnen_ohne_risikofrage', art(x) === 'bsv' && /Bausparvertrag/.test(x.titel) && /Bausparsumme/.test(glatt(x.karte)), kurz(x));
  const egal = await p.evaluate(() => document.getElementById('frtext').textContent);
  ok('risiko_egal_steht_da', /bei jedem Risiko gleich/.test(egal), egal);
  // zu wenig für einen Bausparvertrag: ehrlicher Hinweis statt eines anderen Produkts
  x = await zeig({ziel: 'wohnen', dauer: 4, betrag: 1000, rate: 0});
  ok('wohnen_zu_wenig', x.karten === 1 && x.produkte === 0 && /Sparrate/.test(x.karte), kurz(x));
  // Notgroschen: eine Frage reicht
  x = await zeig({ziel: 'notgroschen', betrag: 8000, rate: 0});
  ok('notgroschen_sofort', art(x) === 'tg' && /Tagesgeld/.test(x.titel) && !/Union/.test(x.text.replace(/So entsteht die Empfehlung[^]*?(?=Eine einfache)/, '')), kurz(x));
  // über der gesetzlichen Einlagensicherung
  x = await zeig({ziel: 'notgroschen', betrag: 150000, rate: 0});
  ok('ueber_100000', /100\.000 € pro Person und Bank/.test(glatt(x.karte)), glatt(x.karte));
  // Angaben fehlen
  x = await zeig({ziel: 'rente', dauer: 5, betrag: 10000, rate: 0});
  ok('risiko_fehlt', x.karten === 0 && /wie viel Risiko/.test(x.text) && !x.ende, kurz(x));
  x = await zeig({ziel: 'rente', dauer: 5, risiko: 4, betrag: 0, rate: 0});
  ok('betrag_fehlt', x.karten === 0 && /Betrag/.test(x.text), kurz(x));
  x = await zeig({ziel: 'rente', dauer: 5, risiko: 4, betrag: 10000, rate: 0});
  ok('ansage', /^Empfehlung: /.test(x.status) && x.status.includes(fonds(x).kurz), x.status);
  ok('weiter_unten', x.ende, kurz(x.ende));
  // Daten fehlen noch: keine erfundene Empfehlung, kein Knopf ins Leere
  const ohne = (wie, a) => p.evaluate(wie).then(() => zeig(a));
  x = await ohne(() => { window.alt = window.anlage.fgBeste; window.anlage.fgBeste = () => null; }, {ziel: 'rente', dauer: 4, risiko: 1, betrag: 10000, rate: 0});
  ok('laedt_noch', x.karten === 1 && x.produkte === 0 && /werden geladen/.test(x.karte) && !/ansehen/.test(x.karte) && !/0 %/.test(glatt(x.text)), kurz(x));
  x = await ohne(() => { window.anlage.fgBeste = () => []; }, {ziel: 'rente', dauer: 4, risiko: 1, betrag: 10000, rate: 0});
  ok('kein_angebot', x.produkte === 0 && /kein passendes Festgeld/.test(x.karte), kurz(x));
  // ohne Fonds von Union Investment: der günstigste weltweite ETF, dann auch ohne den Satz zu Union und ohne Startjahr (Börsenkurse beginnen oft später)
  x = await ohne(() => { window.anlage.fgBeste = window.alt; window.altF = window.anlage.fonds; window.anlage.fonds = new Map([...window.altF].filter(([, f]) => f.kvg !== 'Union Investment')); }, {ziel: 'aufbau', dauer: 4, risiko: 3, betrag: 10000, rate: 0});
  const sichtbar = glatt(x.text).replace(/So entsteht die Empfehlung.*?(?=Eine einfache)/, '');
  ok('ohne_union_guenstigster_etf', fonds(x)?.typ === 'ETF' && fonds(x).ter <= .5 && !/Union/.test(sichtbar) && /Fonds bisher zwischendurch/.test(sichtbar), sichtbar);
  x = await zeig({ziel: 'rente', dauer: 5, risiko: 4, betrag: 10000, rate: 0});
  ok('ohne_union_aktien_etf', x.titel === 'Aktien-ETF weltweit' && fonds(x)?.typ === 'ETF' && /kostet wenig/.test(x.karte), kurz(x));
  await p.evaluate(() => { window.anlage.fonds = window.altF; });
  // das Beispiel auf der Vergleichsseite nimmt weiter den günstigsten ETF, so steht es dort im Hinweis
  const neutral = await p.evaluate(() => { const f = window.anlage.besteFonds('aktien', {}, 1)[0]; return [f.typ, f.kurz]; });
  ok('vergleichsseite_unveraendert', neutral[0] === 'ETF', neutral.join());
  // Texte rund um den Finder
  const t = await p.evaluate(() => ({alles: document.getElementById('finder').innerText, konsum: document.querySelector('label[for="fz-anschaffung"] b').textContent}));
  ok('ziel_heisst_konsum', t.konsum === 'Konsum', t.konsum);
  ok('einleitung_eine_empfehlung', /genau eine Empfehlung/.test(t.alles) && !/aufteilen könntest|Aufteilung|Dein Vorschlag/.test(t.alles), t.alles.slice(0, 400));
  // Text zum Risiko: So viel sind die Fonds wirklich schon gefallen (UniRak 37 %, UniGlobal 54 %)
  const rt = [];
  for (const r of [2, 3, 4]) { await setze(p, {risiko: r}); rt.push(glatt(await p.evaluate(() => document.getElementById('frtext').textContent))); }
  ok('risikotext_passt', /10 bis 20 %/.test(rt[0]) && /20 bis 40 %/.test(rt[1]) && /50 % und mehr/.test(rt[2]), kurz(rt));
  // Regeln zum Nachlesen, ohne die alte Aufteilung
  const w = await p.evaluate(() => { const d = document.querySelector('.fiwie'); d.open = true; return d.innerText; });
  ok('regeln_erklaert', /Konsum/.test(w) && /Altersvorsorge/.test(w) && /Risikoklasse/.test(glatt(w)) && /größte/.test(w) && /Union Investment/.test(w) && /Riester/.test(w) && !/Aktienanteil|Aktienanleihen/.test(w), w);
  await s.zu('beispiele');
}

// Die Dauer wird passend zum Ziel vorausgewählt, aber nie gegen eine eigene Wahl geändert
async function vorauswahl() {
  const s = await seite({hash: '#start', warte: 2400});
  const p = s.page;
  await auf(p);
  const dauer = () => p.evaluate(() => document.querySelector('input[name=fdauer]:checked')?.value || '');
  const hin = () => p.evaluate(() => document.getElementById('fdtext')?.textContent || '');
  const L = [];
  for (const z of ['rente', 'anschaffung', 'aufbau', 'wohnen', 'ertrag', 'notgroschen']) { await p.click(`label[for="fz-${z}"]`); await p.waitForTimeout(60); L.push(z + ':' + await dauer()); }
  ok('dauer_vorausgewaehlt', L.join() === 'rente:5,anschaffung:2,aufbau:4,wohnen:4,ertrag:4,notgroschen:', L.join());
  await p.click('label[for="fz-rente"]'); await p.waitForTimeout(60);
  const h = await hin();
  ok('vorauswahl_steht_da', /Altersvorsorge/.test(h) && /änder/i.test(h), h);
  await p.click('label[for="fd3"]'); await p.waitForTimeout(60);
  ok('eigene_wahl_ohne_hinweis', !(await hin()), await hin());
  await p.click('label[for="fz-anschaffung"]'); await p.waitForTimeout(60);
  ok('eigene_wahl_bleibt', (await dauer()) === '3', await dauer());
  // beim nächsten Besuch gemerkt: eigene Wahl bleibt eigene Wahl
  await p.reload(); await p.waitForTimeout(2200); await auf(p);
  await p.click('label[for="fz-rente"]'); await p.waitForTimeout(60);
  ok('eigene_wahl_gemerkt', (await dauer()) === '3', await dauer());
  // Zurücksetzen: danach wird wieder vorausgewählt
  await p.click('#fireset'); await p.waitForTimeout(500);
  const leer = await lage(p);
  ok('zurueckgesetzt', !leer.dauer && !leer.karten && !leer.ende, kurz(leer));
  await p.click('label[for="fz-rente"]'); await p.waitForTimeout(60);
  ok('nach_zuruecksetzen_wieder', (await dauer()) === '5', await dauer());
  // Stand von früher (ohne Merkmal): gespeicherte Dauer gilt als eigene Wahl
  await p.evaluate(() => localStorage.setItem('anlageFinder', JSON.stringify({ziel: 'aufbau', dauer: '1', risiko: '4', betrag: '2.500', rate: '0'})));
  await p.reload(); await p.waitForTimeout(2200); await auf(p);
  const alt = await lage(p);
  ok('alter_stand', alt.dauer === '1' && art(alt) === 'kurz', kurz(alt));
  await p.click('label[for="fz-rente"]'); await p.waitForTimeout(60);
  ok('alter_stand_bleibt', (await dauer()) === '1', await dauer());
  await s.zu('vorauswahl');
}

async function wege() {
  const s = await seite({hash: '#start', warte: 2600});
  const p = s.page;
  const zurueck = async a => { await p.evaluate(() => { location.hash = '#start'; }); await p.waitForTimeout(900); await auf(p); await setze(p, {neu: true, ...a}); };
  const knopf = '#fierg .fiak a.pill', weiter = '#fierg .fiak a.fiweiter';
  await zurueck({ziel: 'rente', dauer: 5, risiko: 3, betrag: 10000, rate: 0});
  const f = fonds(await lage(p));
  await p.click(knopf); await p.waitForTimeout(1100);
  const h = await p.evaluate(() => location.hash);
  ok('knopf_zum_fonds', f && h === '#fonds-' + f.isin.toLowerCase(), h);
  await zurueck({ziel: 'rente', dauer: 5, risiko: 3, betrag: 10000, rate: 0});
  const t = glatt(await p.textContent(weiter));
  await p.click(weiter); await p.waitForTimeout(1200);
  const l = await p.evaluate(() => ({h: location.hash, k: document.querySelector('#fklasse input:checked, input[name=fklasse]:checked')?.value, sri: [...document.querySelectorAll('#fsri input:checked')].map(i => i.value).join(), n: document.getElementById('fcount').textContent}));
  ok('alle_passenden_fonds', /Mischfonds/.test(t) && /Risikoklasse 3/.test(t) && l.h === '#fonds' && l.sri === '3' && /Risikoklasse 3/.test(glatt(l.n)) && l.k === 'misch', kurz([t, l]));
  await zurueck({ziel: 'notgroschen', betrag: 7000, rate: 0});
  await p.click(knopf); await p.waitForTimeout(1100);
  const tg = await p.evaluate(() => [location.hash, document.getElementById('betrag').value]);
  ok('knopf_zum_tagesgeld', tg.join() === '#tagesgeld,7.000', tg.join());
  await zurueck({ziel: 'rente', dauer: 4, risiko: 1, betrag: 10000, rate: 0});
  await p.click(knopf); await p.waitForTimeout(1300);
  const fg = await p.evaluate(() => [location.hash, !!document.querySelector('#fgl .det:not([hidden]), #fgl [aria-expanded=true]')]);
  ok('knopf_zum_festgeld', fg.join() === '#festgeld,true', fg.join());
  await zurueck({ziel: 'wohnen', dauer: 4, betrag: 10000, rate: 200});
  await p.click(knopf); await p.waitForTimeout(1300);
  const b = await p.evaluate(() => [location.hash, document.getElementById('brate').value]);
  ok('knopf_zum_bausparen', b.join() === '#bausparen,200', b.join());
  await s.zu('wege');
}

async function handy() {
  await Promise.all([[390, 844, 'dark'], [360, 740, 'light'], [344, 740, 'dark'], [320, 640, 'light'], [820, 1100, 'dark'], [1280, 900, 'light']].map(async ([w, h, m]) => {
    const s = await seite({w, h, theme: m, hash: '#start', warte: 2400});
    const p = s.page, schlecht = [];
    await auf(p);
    for (const a of [{ziel: 'anschaffung', dauer: 2, risiko: 2}, {ziel: 'rente', dauer: 5, risiko: 4}, {ziel: 'rente', dauer: 5, risiko: 2}, {ziel: 'ertrag', dauer: 4, risiko: 3}, {ziel: 'ertrag', dauer: 4, risiko: 2}, {ziel: 'ertrag', dauer: 5, risiko: 4}, {ziel: 'rente', dauer: 4, risiko: 1, rate: 0}, {ziel: 'wohnen', dauer: 4}, {ziel: 'notgroschen'}]) {
      await setze(p, {neu: true, betrag: 10000, rate: 150, ...a});
      const x = await p.evaluate(() => {
        const W = document.documentElement.clientWidth, k = document.querySelector('#fierg .fib').getBoundingClientRect();
        const raus = [...document.querySelectorAll('#fierg *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > W + 1 || r.left < -1); }).map(e => e.className || e.tagName);
        const name = document.querySelector('#fierg .fip .pn b'), kn = document.querySelector('#fierg .fiak a.pill').getBoundingClientRect(), wert = document.querySelector('#fierg .fip .pw').getBoundingClientRect();
        // kein Trennpunkt am Anfang einer Zeile
        const punkt = [...document.querySelectorAll('#fierg .fisum, #fierg .pn small')].filter(e => {
          const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), r = document.createRange(); let n, vor = null, weg = false;
          while ((n = w.nextNode())) for (let i = 0; i < n.length; i++) {
            if (/\s/.test(n.data[i])) continue;
            r.setStart(n, i); r.setEnd(n, i + 1); const o = r.getBoundingClientRect().top;
            if (n.data[i] === '·' && vor != null && o > vor + 4) weg = true;
            vor = o;
          }
          return weg;
        }).map(e => e.className || 'kleiner Text');
        return {punkt, quer: document.documentElement.scrollWidth - W, raus: raus.slice(0, 4), ab: name.scrollWidth - name.clientWidth, knopf: [Math.round(kn.width), Math.round(kn.height)], innen: wert.right <= k.right + 1 && kn.right <= k.right + 1};
      });
      if (x.quer > 0 || x.punkt.length || x.raus.length || x.ab > 1 || x.knopf[1] < 44 || !x.innen) schlecht.push(`${a.ziel}/${a.risiko || ''}: ${JSON.stringify(x)}`);
    }
    ok(`passt_${w}`, !schlecht.length, kurz(schlecht.slice(0, 3)));
    await s.zu('handy_' + w);
  }));
}

(async () => {
  for (const [n, f] of Object.entries({tabelle, beispiele, vorauswahl, wege, handy})) if (!NUR || NUR.includes(n)) await f();
  ende();
})();
