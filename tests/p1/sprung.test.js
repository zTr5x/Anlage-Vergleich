// Wege in einen anderen Bereich: aus Suche und Vergleich zu einer Zeile, und Adressen mit Sprungmarke.
// Beim Hereinfliegen ist der Bereich kurz verkleinert. Das Ziel muss danach trotzdem da stehen, wo es hingehört.
// Kommt darüber noch etwas dazu, bleibt es dort, bis jemand selbst etwas tut. NUR=computer,handy,ruhig,halten wählt Teile.
process.env.EXPORT = process.env.EXPORT || 'live-export-neu';
const fs = require('fs');
const {seite, ok, ende} = require('./hilfe');
const ROH = '/tmp/claude-0/s/621507983099/scratchpad/' + process.env.EXPORT + '/';
const roh = n => fs.readFileSync(ROH + n + '.jsonl', 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l));
const doc = (n, id) => roh(n).find(x => x.id === id).data;
const NUR = (process.env.NUR || '').split(',').filter(Boolean), dran = t => !NUR.length || NUR.includes(t);
const letzte = L => L[L.length - 1];

// Ziele möglichst weit unten in ihrer Liste: Dort fällt ein falscher Maßstab am meisten auf
const TG = roh('angebote').filter(x => x.data.aktiv !== false), FG = doc('festgeld', 'liste').angebote, DL = doc('darlehen', 'liste'), MK = Object.fromEntries(roh('maerkte').map(x => [x.id, x.data]));
const AN = MK.anleihen.firmen, AV = doc('vorsorge', 'liste').angebote, VS = doc('versicherung', 'liste').angebote, AA = doc('aktienanleihen', 'liste').items, EM = doc('edelmetalle', 'liste').produkte;
const IX = MK.movers.indizes.find(i => i.id === 'mdax') || MK.movers.indizes[0], KR = doc('krypto', 'liste').anbieter.liste;
const schlusslicht = [...FG].filter(a => a.z?.[12]).sort((a, b) => a.z[12] - b.z[12])[0];
const WEGE = [
  // Name, Funktion in window.anlage mit Werten oder Adresse, Ziel (leer: die Zeile, in der danach der Zeiger der Tastatur steht), Lage
  ['tagesgeld', {f: 'tgZeige', a: [TG[0].id, 10000, 12]}, '#result', 'oben'],
  ['inflation', {suche: 'inflationsrechner'}, '#inf-tg', 'oben'],
  ['festgeld', {f: 'fgZeige', a: [schlusslicht.id]}, '', 'oben'],
  ['bausparen', {f: 'bsvZeige', a: [letzte(roh('bauspar')).id]}, '', 'oben'],
  ['aktienanleihen', {f: 'aaZeige', a: [letzte(AA).isin]}, '', 'oben'],
  ['kredit', {f: 'dlZeige', a: ['rk', letzte(DL.raten).id]}, '', 'oben'],
  ['baufinanzierung', {f: 'dlZeige', a: ['bf', letzte(DL.bau).id]}, '', 'oben'],
  ['anleihe', {f: 'anZeige', a: [{isin: letzte(AN).isin}]}, '', 'oben'],
  ['anleihe_adresse', {h: '#anleihe-' + AN[AN.length >> 1].isin.toLowerCase()}, '', 'oben'],
  ['anleihen_gruppe', {f: 'anZeige', a: [{gr: 'bank'}]}, '#anlh', 'oben'],
  ['zinskurve', {h: '#zinskurve'}, '#ankh', 'oben'],
  ['edelmetall', {f: 'emZeige', a: [{isin: letzte(EM).isin}]}, '', 'oben'],
  ['edelmetall_muenzen', {f: 'emZeige', a: [{metall: 'gold', phys: true}]}, '', 'oben'],
  ['kryptoboerse', {f: 'krZeige', a: [{boerse: letzte(KR).id}]}, '', 'oben'],
  ['aktie', {f: 'akZeige', a: [{ix: IX.id, k: letzte(IX.verlierer).isin || letzte(IX.verlierer).n}]}, '', 'mitte'],
  ['altersvorsorge_angebot', {f: 'avZeige', a: [letzte(AV).id]}, '', 'oben'],
  ...['finder', 'rechner', 'varianten', 'angebote', 'fonds', 'wissen'].map(t => ['altersvorsorge_' + t, {h: '#altersvorsorge-' + t}, '#av-' + t, 'oben']),
  ...['gesetzlich', 'gesamt', 'ausgaben', 'luecke', 'wissen'].map(t => ['rente_' + t, {h: '#rente-' + t}, '#rt-' + t, 'oben']),
  ['rentenluecke_suche', {suche: 'rentenlücke'}, '#rt-luecke', 'oben'],
  ...['rv', 'lv', 'rlv', 'bu'].map(b => ['versicherung_' + b, {f: 'vsZeige', a: [letzte(VS.filter(a => a.b === b)).id]}, '', 'oben']),
  ...['finder', 'rechner', 'angebote', 'wissen'].map(t => ['rentenversicherung_' + t, {h: '#rentenversicherung-' + t}, '#rv-' + t, 'oben']),
  ...['finder', 'rechner', 'angebote'].map(t => ['berufsunfaehigkeit_' + t, {h: '#berufsunfaehigkeit-' + t}, '#bu-' + t, 'oben']),
  ['versicherungen_alle', {h: '#versicherungen-alle'}, '#vs-alle', 'oben'],
];

const gehe = (p, wohin, ziel) => p.evaluate(async ({wohin, ziel}) => {
  const w = ms => new Promise(f => setTimeout(f, ms));
  if (window.anlageZiel.v !== 'start') { location.hash = '#start'; await w(650); }
  scrollTo({top: 400, behavior: 'instant'}); await w(40);
  if (wohin.h) location.hash = wohin.h;
  else if (wohin.suche) {
    const i = document.getElementById('gsuche');
    i.focus(); i.value = wohin.suche; i.dispatchEvent(new Event('input', {bubbles: true})); await w(350);
    document.querySelector('#gsliste [role=option]').click();
  } else window.anlage[wohin.f](...wohin.a);
  // bis die Seite steht: 300 ms ohne Rollen und ohne laufende Bewegung des Bereichs
  let y = -1, seit = performance.now(); const start = seit;
  while (performance.now() - start < 4000) {
    await w(50);
    if (Math.abs(scrollY - y) > .5 || document.getAnimations().some(a => a.playState === 'running' && a.effect?.target?.classList?.contains('view'))) { y = scrollY; seit = performance.now(); }
    if (performance.now() - seit > 300 && performance.now() - start > 700) break;
  }
  const el = ziel ? document.querySelector(ziel) : document.activeElement?.closest('li');
  if (!el) return {fehlt: document.activeElement?.outerHTML.slice(0, 80) || 'kein Ziel'};
  const r = el.getBoundingClientRect(), pad = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
  return {oben: Math.round(r.top), unten: Math.round(r.bottom), hoch: Math.round(r.height), soll: Math.round(pad + (parseFloat(getComputedStyle(el).scrollMarginTop) || 0)), pad, fenster: innerHeight,
    ende: scrollY >= document.documentElement.scrollHeight - innerHeight - 2, y: Math.round(scrollY)};
}, {wohin, ziel});
const passt = (r, lage) => {
  if (r.fehlt) return false;
  if (lage === 'mitte' && r.hoch < r.fenster - r.pad) return r.oben >= r.pad - 2 && r.unten <= r.fenster + 2;
  return Math.abs(r.oben - r.soll) <= 3 || (r.ende && r.oben > r.soll);
};

(async () => {
  for (const [teil, opts, lokal, wege] of [
    ['computer', {w: 1280, h: 900}, undefined, WEGE],
    ['handy', {w: 390, h: 844}, undefined, WEGE],
    ['ruhig', {w: 1280, h: 900}, {v: 2, modus: 'dunkel', bewegung: false, t: 5}, WEGE.filter(x => /festgeld|muenzen|angebote/.test(x[0]))],
  ]) {
    if (!dran(teil)) continue;
    const s = await seite(opts, {lokal});
    for (const [name, wohin, ziel, lage] of wege) {
      let r; try { r = await gehe(s.page, wohin, ziel); } catch (e) { r = {fehlt: String(e).slice(0, 200)}; }
      ok(`${teil}_${name}`, passt(r, lage), JSON.stringify(r));
    }
    await s.zu(teil);
  }
  if (dran('halten')) {
    // Über dem Ziel kommt noch etwas dazu, sofort oder erst später: Es bleibt stehen. Danach selbst gerollt: Niemand holt die Seite zurück
    const s = await seite({w: 1280, h: 900}), p = s.page;
    const dazu = (px, ms = 0) => p.evaluate(({px, ms}) => new Promise(f => setTimeout(() => { const d = document.createElement('div'); d.className = 'dazu'; d.style.height = px + 'px'; document.getElementById('av-was').before(d); requestAnimationFrame(() => requestAnimationFrame(f)); }, ms)), {px, ms});
    const wo = () => p.evaluate(() => Math.round(document.getElementById('av-varianten').getBoundingClientRect().top)), warte = ms => p.waitForTimeout(ms);
    const hin = async h => { await p.evaluate(h => { location.hash = h; }, h); };
    await hin('#altersvorsorge-varianten'); await dazu(300, 60); await dazu(200, 150); await warte(1300);
    const waehrend = await wo(); await dazu(260); await warte(150); const danach = await wo();
    ok('halten_waehrend', waehrend === -12, waehrend); ok('halten_danach', danach === -12, danach);
    // der gleiche Bereich, sanft gerollt, und dabei wächst es
    await hin('#altersvorsorge-finder'); await warte(1200); await hin('#altersvorsorge-varianten'); await dazu(300, 200); await warte(1500);
    ok('halten_sanft', await wo() === -12, await wo());
    await p.mouse.move(700, 450); await p.mouse.wheel(0, 500); await warte(500);
    const gerollt = await wo(); await dazu(220); await warte(300); const bleibt = await wo();
    ok('losgelassen_rad', gerollt < -400 && Math.abs(bleibt - gerollt) <= 230 && bleibt !== -12, JSON.stringify([gerollt, bleibt]));
    // mit dem Rollbalken gibt es kein Ereignis der Maus
    await hin('#altersvorsorge-finder'); await warte(1200); await hin('#altersvorsorge-varianten'); await warte(1400);
    await p.evaluate(() => scrollBy({top: 700, behavior: 'instant'})); await warte(200); await dazu(180); await warte(300);
    const balken = await wo(); ok('losgelassen_balken', balken < -400, balken);
    // ein anderer Bereich: Das alte Ziel zieht nicht mehr
    await hin('#altersvorsorge-finder'); await warte(300); await hin('#fonds'); await warte(700); await dazu(150); await warte(200);
    ok('losgelassen_wechsel', await p.evaluate(() => scrollY) === 0, await p.evaluate(() => scrollY));
    await s.zu('halten');
  }
  ende();
})();
