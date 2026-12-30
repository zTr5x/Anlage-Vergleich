// Vergleichsseite, lange Dauer: 20, 30 und 40 Jahre. So weit reicht kein Rückblick, deshalb rechnet die Seite bei Fonds, Edelmetallen und Krypto mit
// einer Annahme, die man mit einem Regler einstellt. Kosten gehen davon ab. Die Erwartungen sind hier aus den Rohdaten nachgerechnet.
process.env.EXPORT = process.env.EXPORT_ANL || 'live-export-anl';
const {seite, ok, ende, SCHLIMM} = require('./hilfe');
const fs = require('fs');
const ROH = '/tmp/claude-0/s/621507983099/scratchpad/' + process.env.EXPORT + '/';
const roh = n => fs.readFileSync(ROH + n + '.jsonl', 'utf8').split('\n').filter(l => l.trim()).map(l => JSON.parse(l)).map(x => ({id: x.id, d: x.data}));
const FD = roh('fonds').map(x => x.d), kurz = x => JSON.stringify(x).slice(0, 700), nah = (a, b, t = 1) => Math.abs(a - b) <= t;
const WELT = 'IE00B4L5Y983', welt = FD.find(f => f.isin === WELT);
// ein Fonds mit Ausgabeaufschlag und deutlich höheren Kosten
const teuer = FD.filter(f => f.klasse === 'aktien' && f.aa >= 3 && f.ter > 1.2 && f.kurs !== null).sort((a, b) => (b.vol || 0) - (a.vol || 0))[0];
const TG = roh('angebote').map(x => ({...x.d, id: x.id})).find(o => o.aktiv !== false && !o.aktion && !o.min && !o.max && o.stufen?.length === 1 && o.stufen[0][1] > 1);
const zahl = s => { const m = /([+−-]?)\s*([\d.]+(?:,\d+)?)/.exec(String(s).replace(/\u00a0/g, ' ')); return m ? (m[1] === '−' || m[1] === '-' ? -1 : 1) * Number(m[2].replace(/\./g, '').replace(',', '.')) : NaN; };
const lies = p => p.evaluate(() => {
  const t = e => (e?.innerText || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim(), da = e => !!e && !e.closest('[hidden]') && e.getClientRects().length > 0;
  return {B: Object.fromEntries([...document.querySelectorAll('#vbringt li[data-key]')].map(li => [li.dataset.key, {pa: t(li.querySelector('.vdv b')), summe: t(li.querySelector('.vdv small')), art: li.querySelector('.vdt i[data-art]')?.dataset.art || '', wie: t(li.querySelector('.vdw'))}])),
    regler: da(document.getElementById('vannahme')), wert: document.getElementById('vannahme')?.value, J: document.querySelector('input[name=vjahre]:checked')?.value,
    legende: t(document.getElementById('vleg')), note: t(document.getElementById('vbnote')), detail: t(document.getElementById('vderg')), alles: t(document.getElementById('v-vergleich'))};
});
async function mit(p, keys, e = {}) {
  await p.evaluate(([L, e]) => {
    localStorage.setItem('anlageVergleich', JSON.stringify(L)); localStorage.setItem('anlageVergleichRechnung', JSON.stringify(e)); history.replaceState(null, '', '#vergleich');
  }, [keys.map((k, i) => ({key: k, name: 'Name ' + i, f: i})), {A: 10000, J: 5, netto: false, ...e}]);
  await p.reload();
  await p.waitForFunction(n => document.querySelectorAll('#vkarten li[data-key]').length === n && !document.querySelector('#vkarten li.laedt'), keys.length, {timeout: 9000}).catch(() => {});
  await p.waitForTimeout(250);
}
const waehle = async (p, j) => { await p.click(`label[for="vj-${j}"]`); await p.waitForTimeout(450); return lies(p); };
const schieb = async (p, v) => { await p.evaluate(v => { const e = document.getElementById('vannahme'); e.value = v; for (const t of ['input', 'change']) e.dispatchEvent(new Event(t, {bubbles: true})); }, v); await p.waitForTimeout(400); return lies(p); };
// Fonds: Aufschlag am Anfang weg, dann jedes Jahr die Annahme minus laufende Kosten
const fondsSoll = (f, A, J, r) => { let m = A / (1 + (f.aa || 0) / 100); for (let j = 0; j < J; j++) m *= (1 + r / 100) * (1 - f.ter / 100); return m - A; };

(async () => {
  const F = 'fd:' + WELT, T = 'fd:' + teuer.isin, G = 'em:phys-gold', SI = 'em:phys-silber', K = 'kr:coin-btc', Z = 'tg:' + TG.id;
  {
    const s = await seite({hash: '#vergleich', w: 1716, h: 1000, warte: 2400}), p = s.page;
    await mit(p, [F, T, G, K, Z]);
    const wahl = await p.$$eval('#vjahre input', L => L.map(i => i.value));
    ok('dauer_bis_40_jahre', kurz(wahl) === kurz(['1', '3', '5', '10', '20', '30', '40']), kurz(wahl));
    const a = await lies(p);
    ok('kurz_ohne_annahme', !a.regler && a.B[F].art === 'rueck', kurz([a.regler, a.B[F]]));
    const x = await waehle(p, 40);
    ok('regler_da_mit_6_prozent', x.regler && x.wert === '6' && x.J === '40', kurz([x.regler, x.wert, x.J]));
    ok('fonds_40_jahre', x.B[F].art === 'annahme' && nah(zahl(x.B[F].pa), fondsSoll(welt, 1e4, 40, 6) / 40, 1) && /in 40 Jahren/.test(x.B[F].summe), kurz([x.B[F], fondsSoll(welt, 1e4, 40, 6)]));
    ok('teurer_fonds_40_jahre', nah(zahl(x.B[T].pa), fondsSoll(teuer, 1e4, 40, 6) / 40, 1) && /Kosten/.test(x.B[T].wie) && /Ausgabeaufschlag/.test(x.B[T].wie), kurz([x.B[T], fondsSoll(teuer, 1e4, 40, 6)]));
    ok('gold_und_krypto_40_jahre', [G, K].every(k => x.B[k].art === 'annahme' && nah(zahl(x.B[k].pa), 1e4 * (1.06 ** 40 - 1) / 40, 1)), kurz([x.B[G], x.B[K]]));
    // Tagesgeld bleibt beim Zins von heute, über so lange Zeit mit Zinseszins
    const zins = TG.stufen[0][1];
    ok('tagesgeld_mit_zinseszins', x.B[Z].art === 'offen' && nah(zahl(x.B[Z].pa), 1e4 * ((1 + zins / 100) ** 40 - 1) / 40, 1) && /mit Zinseszins/.test(x.B[Z].wie), kurz([TG.id, zins, x.B[Z]]));
    ok('annahme_erklaert', /Annahme/.test(x.legende) && !/Rückblick/.test(x.legende) && !SCHLIMM.test(x.alles), kurz([x.legende, SCHLIMM.exec(x.alles)?.[0]]));
    ok('fonds_im_detail_40_jahre', /nach 40 Jahren/.test(x.detail) && /in 40 Jahren kosten/.test(x.detail), x.detail.slice(0, 400));
    const y = await schieb(p, 4);
    ok('regler_wirkt', nah(zahl(y.B[F].pa), fondsSoll(welt, 1e4, 40, 4) / 40, 1) && nah(zahl(y.B[G].pa), 1e4 * (1.04 ** 40 - 1) / 40, 1) && y.B[Z].pa === x.B[Z].pa, kurz([y.B[F], y.B[G], y.B[Z]]));
    const z = await waehle(p, 20);
    ok('zwanzig_jahre', nah(zahl(z.B[F].pa), fondsSoll(welt, 1e4, 20, 4) / 20, 1) && /in 20 Jahren/.test(z.B[F].summe), kurz(z.B[F]));
    await p.reload(); await p.waitForTimeout(2600);
    const g = await lies(p);
    ok('gemerkt', g.J === '20' && g.wert === '4' && g.regler, kurz([g.J, g.wert, g.regler]));
    const zehn = await waehle(p, 10);
    ok('zehn_jahre_wieder_rueckblick', !zehn.regler && zehn.B[F].art === 'rueck', kurz([zehn.regler, zehn.B[F]]));
    await p.evaluate(() => document.getElementById('sbzr').click()); await p.waitForTimeout(600);
    await mit(p, [SI], {J: 30});
    const si = await lies(p);
    ok('nach_zuruecksetzen_6_prozent', si.wert === '6', si.wert);
    ok('silber_mit_umsatzsteuer', nah(zahl(si.B[SI].pa), (1e4 / 1.19 * 1.06 ** 30 - 1e4) / 30, 1) && /Umsatzsteuer/.test(si.B[SI].wie), kurz(si.B[SI]));
    // nur Produkte mit fester Laufzeit oder Zins: kein Regler nötig
    await mit(p, [Z], {J: 40});
    ok('ohne_kurs_kein_regler', !(await lies(p)).regler, 'Regler ohne Zweck');
    // das Beispiel geht auch mit 40 Jahren
    await mit(p, [], {J: 40});
    await p.click('#vbeispiel'); await p.waitForTimeout(1200);
    const b = await lies(p);
    ok('beispiel_mit_40_jahren', Object.keys(b.B).length >= 4 && !SCHLIMM.test(b.alles), kurz([Object.keys(b.B), SCHLIMM.exec(b.alles)?.[0]]));
    await s.zu('computer');
  }
  for (const w of [1280, 390, 320]) {
    const s = await seite({hash: '#vergleich', w, h: 850, warte: 2200}), p = s.page;
    await mit(p, [F, G], {J: 40});
    const m = await p.evaluate(() => { const L = [...document.querySelectorAll('#vjahre label')].map(l => l.getBoundingClientRect()), r = document.getElementById('vannahme').getBoundingClientRect();
      return {quer: document.documentElement.scrollWidth - innerWidth, zeilen: new Set(L.map(b => Math.round(b.top))).size, klein: Math.round(Math.min(...L.map(b => b.height))), schmal: Math.round(Math.min(...L.map(b => b.width))), raus: Math.round(Math.max(...L.map(b => b.right), r.right) - innerWidth),
        cut: [...document.querySelectorAll('#vjahre label')].filter(l => l.scrollWidth > l.clientWidth + 1).map(l => l.textContent)}; });
    ok('passt_' + w, m.quer <= 0 && m.zeilen === 1 && m.klein >= 44 && m.schmal >= 34 && m.raus < 0 && !m.cut.length, kurz(m));
    await s.zu('breite_' + w);
  }
  ende();
})().catch(e => { console.log('FAIL abbruch: ' + e.stack.slice(0, 500)); process.exit(1); });
