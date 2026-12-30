// Darlehen: Vorne steht der Zins, die Monatsrate dahinter in Klammern mit „mtl.“. Was der Kredit können soll (Ratenpause, Sondertilgung, fester Zins …),
// wählt man oben in der Karte und nicht erst unten an der Liste. NUR=zins|oben|finder|schmal prüft einen Teil.
const {seite, ok, ende, SCHLIMM} = require('./hilfe');
const RUHIG = {lokal: {v: 2, modus: 'dunkel', bewegung: false, t: 5}};
const kurz = x => JSON.stringify(x).slice(0, 700);
const MUSTER = /^(\d{1,2},\d\d) % \((\d[\d.]*) € mtl\.\)$/;
const w = (p, t) => p.waitForTimeout(t);
// Text ohne das, was nur Vorleser hören; feste Leerzeichen werden normale
const lies = (p, sel) => p.evaluate(sel => { const e = document.querySelector(sel); if (!e) return ''; const k = e.cloneNode(true); for (const x of k.querySelectorAll('.sr')) x.remove(); return k.textContent.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim(); }, sel);
const zeilen = (p, art) => p.evaluate(art => [...document.querySelectorAll(`#${art}l li.bsr:not(.fgweg)`)].map(li => ({bank: li.querySelector('.bsm b').textContent, sub: li.querySelector('.bsm small').textContent,
  k: [...li.querySelectorAll('.fk b')].map(b => b.textContent.replace(/\u00a0/g, ' ')), l: [...li.querySelectorAll('.fk span')].map(b => b.textContent)})), art);
const euro = t => Math.round(+String(t).replace(/[^\d,]/g, '').replace(',', '.'));
const ART = {rk: {hash: '#ratenkredit', wahl: ['rkpause', 'rksonder', 'rkfest']}, bf: {hash: '#baufinanzierung', wahl: ['bfsonder', 'bfbayern', 'bfohnev']}};
const oben = (p, art) => p.evaluate(({art, wahl}) => {
  const f = document.getElementById(art + 'form'), res = document.getElementById(art + 'res').getBoundingClientRect(), L = document.getElementById(art + 'l');
  return {imFormular: wahl.every(id => f.contains(document.getElementById(id))), ueberErgebnis: wahl.every(id => document.querySelector(`label[for="${id}"]`)?.getBoundingClientRect().bottom <= res.top),
    unten: wahl.filter(id => { const x = document.getElementById(id); return x && (L.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING || x.closest('.filter')); }), badge: document.getElementById(art + 'badge').textContent,
    bank: document.getElementById(art + 'bank').textContent, kann: [...document.querySelectorAll(`#${art}kann li`)].map(li => [li.className, li.textContent]), n: L.querySelectorAll('li.bsr:not(.fgweg)').length};
}, {art, wahl: ART[art].wahl});

const LAEUFE = {
  async zins() {
    for (const art of ['rk', 'bf']) {
      const s = await seite({hash: ART[art].hash, w: 1280, h: 1000, warte: 2300}, RUHIG), p = s.page; p.setDefaultTimeout(6000);
      const pruef = async n => {
        const t = await lies(p, `#${art}num`), m = MUSTER.exec(t), L = await zeilen(p, art), b = await lies(p, `#${art}bank`), sub = await lies(p, `#${art}sub`);
        const z = L.find(x => b.startsWith(x.bank)) || L[0], min = Math.min(...L.map(x => +x.k[0].replace(' %', '').replace(',', '.')));
        ok(`${art}_${n}`, m && z && z.k[0] === m[1] + ' %' && euro(z.k[1]) === euro(m[2]) && (art === 'bf' || +m[1].replace(',', '.') === min), kurz({t, z, min}));
        ok(`${art}_${n}_text`, /^effektiver Jahreszins/.test(sub) && (art === 'rk' ? /\d+ Raten/ : /fest für \d+ Jahre/).test(sub) && !/€/.test(sub) && !SCHLIMM.test(sub), sub);
      };
      await pruef('zins_vorn');
      ok(art + '_vorleser', /Effektiver Jahreszins/i.test(await p.textContent(`#${art}num .sr`)), await p.textContent(`#${art}num`));
      // anderer Betrag, andere Laufzeit: beides geht mit
      const vor = await lies(p, `#${art}num`);
      await p.fill(art === 'rk' ? '#rkbetrag' : '#bfpreis', art === 'rk' ? '25.000' : '550.000'); await w(p, 400);
      await p.click(art === 'rk' ? 'label[for=rklz-60]' : 'label[for=bfbind-15]'); await w(p, 400);
      ok(art + '_andere_angaben', await lies(p, `#${art}num`) !== vor, vor);
      await pruef('zins_vorn_danach');
      // Vergleich darunter und Liste: Zins zuerst, Rate dahinter
      if (art === 'rk') {
        const k = await p.evaluate(() => [...document.querySelectorAll('#rkcmp .n small')].map(e => e.textContent.replace(/\u00a0/g, ' ')));
        ok('rk_vergleich', k.length > 3 && k.every(t => MUSTER.test(t)), kurz(k));
      }
      const L = await zeilen(p, art);
      ok(art + '_liste', L.length > 3 && L.every(x => /^\d{1,2},\d\d %$/.test(x.k[0]) && /€$/.test(x.k[1]) && x.l[1] === 'mtl. Rate'), kurz(L[0]));
      await s.zu(art + '_zins');
    }
  },
  async oben() {
    for (const art of ['rk', 'bf']) {
      const s = await seite({hash: ART[art].hash, w: 1280, h: 1000, warte: 2300}, RUHIG), p = s.page; p.setDefaultTimeout(6000);
      const a = await oben(p, art);
      ok(art + '_wuensche_oben', a.imFormular && a.ueberErgebnis && !a.unten.length, kurz(a));
      ok(art + '_was_er_kann', a.kann.length >= 3 && a.kann.every(([c, t]) => /^(ja|nein)$/.test(c) && t.length > 6 && !SCHLIMM.test(t)), kurz(a.kann));
      // Jeder Wunsch wirkt auf das Ergebnis oben und auf die Liste
      for (const [i, id] of ART[art].wahl.entries()) {
        await p.click(`label[for="${id}"]`); await w(p, 250);
        const b = await oben(p, art), k = b.kann.map(x => x.join(':')).join('|');
        const passt = {rkpause: /ja:Ratenpause/, rksonder: /ja:Kostenlos sondertilgen/, rkfest: /ja:Zins für alle gleich/, bfsonder: /ja:.*sondertilg/i, bfbayern: /Bank aus Bayern/, bfohnev: /^(?!.*Vermittler, sucht)/}[id];
        ok(`${art}_${id}_wirkt`, b.n > 0 && b.n <= a.n && (i === 2 && art === 'bf' || b.n < a.n) && passt.test(k) && (b.n === 1 || b.badge.includes(String(b.n))), kurz(b));
        await p.click(`label[for="${id}"]`); await w(p, 200);
      }
      ok(art + '_wieder_alle', (await oben(p, art)).n === a.n, '');
      // bleibt gemerkt
      await p.click(`label[for="${ART[art].wahl[0]}"]`); await w(p, 250);
      await p.reload(); await w(p, 2300);
      ok(art + '_gemerkt', await p.isChecked('#' + ART[art].wahl[0]) && (await oben(p, art)).n < a.n, kurz(await oben(p, art)));
      // alles gewählt: Entweder passt etwas, oder die Seite sagt es
      for (const id of ART[art].wahl) if (!await p.isChecked('#' + id)) await p.click(`label[for="${id}"]`);
      await w(p, 300);
      const c = await oben(p, art);
      ok(art + '_alle_wuensche', c.n > 0 && MUSTER.test(await lies(p, `#${art}num`)) || /Kein (Kredit|Angebot) passt/.test(c.bank) && !c.kann.length, kurz(c));
      await s.zu(art + '_oben');
    }
  },
  async finder() {
    const s = await seite({hash: '#darlehen', w: 1280, h: 1000, warte: 2300}, RUHIG), p = s.page; p.setDefaultTimeout(6000);
    await p.click('#dfzu');
    for (const z of ['auto', 'immobilie']) {
      await p.click(`label[for="dfz-${z}"]`); await w(p, 400);
      const K = await p.evaluate(() => [...document.querySelectorAll('#dferg .dfk')].map(k => ({r: [...k.querySelector('.dfrate').childNodes].filter(x => x.className !== 'sr').map(x => x.textContent).join('').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim(), dt: [...k.querySelectorAll('dt')].map(x => x.textContent), t: k.textContent})));
      const eng = await p.evaluate(() => [...document.querySelectorAll('#dferg .dfrate small')].map(e => [e.getClientRects().length, Math.round(e.parentNode.getBoundingClientRect().height)]));
      ok(`finder_${z}_rate_in_einer_zeile`, eng.length === 3 && eng.every(([n, h]) => n === 1 && h < 60), kurz(eng));
      ok(`finder_${z}_zins_vorn`, K.length === 3 && K.every(k => MUSTER.test(k.r) && !k.dt.some(t => /Effektiver Zins/.test(t)) && !SCHLIMM.test(k.t)), kurz(K));
    }
    // „Alle … für diese Angaben“: Die Angaben gehen in den Vergleich darunter über
    await p.click('#dferg [data-dlalle]'); await w(p, 600);
    ok('finder_uebernehmen', await p.isChecked('#dlt-bf') && MUSTER.test(await lies(p, '#bfnum')), await lies(p, '#bfnum'));
    await s.zu('finder');
  },
  // schmal und breit: Zins und Rate passen nebeneinander oder sauber untereinander, nichts ragt heraus
  async schmal() {
    for (const [b, h] of [[320, 700], [390, 800], [700, 900], [1100, 900], [1716, 1000]]) for (const art of ['rk', 'bf']) {
      const s = await seite({hash: ART[art].hash, w: b, h, warte: 1900}, RUHIG), p = s.page; p.setDefaultTimeout(6000);
      const x = await p.evaluate(art => {
        const n = document.getElementById(art + 'num'), r = n.closest('.card').getBoundingClientRect(), k = [...n.children].filter(e => !e.classList.contains('sr')).map(e => e.getBoundingClientRect());
        const wuensche = [...document.querySelectorAll(`#${art}form .chips label`)].map(e => e.getBoundingClientRect());
        return {quer: document.documentElement.scrollWidth - innerWidth, raus: [...k, ...wuensche].filter(q => q.left < r.left + 8 || q.right > r.right - 8).length, hoch: wuensche.filter(q => q.height < 43.5).length, n: k.length};
      }, art);
      ok(`schmal_${b}_${art}`, x.quer <= 0 && !x.raus && !x.hoch && x.n >= 2, kurz(x));
      await s.zu(`schmal_${b}_${art}`);
    }
  },
};
(async () => {
  for (const n of (process.env.NUR || Object.keys(LAEUFE).join()).split(',')) await LAEUFE[n]().catch(e => ok(n + '_abbruch', false, String(e).slice(0, 400)));
  ende();
})();
