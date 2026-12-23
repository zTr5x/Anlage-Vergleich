// Edelmetalle: Kurs, Diagramm, Barren-Zeichen, Rechner und das Bild im Hintergrund tragen die Farbe des gewählten Metalls.
// Jedes Wertpapier hat ein Logo, in der Liste, im Rechner und in der Suche.
const {seite, ok, ende, kaputt} = require('./hilfe');
const M = ['gold', 'silber', 'platin', 'palladium'];
const waehle = async (p, m, ms = 700) => { await p.evaluate(m => document.querySelector(`label[for=emm-${m}]`).click(), m); await p.waitForTimeout(ms); };
const kurz = x => JSON.stringify(x).slice(0, 900);
const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
const hell = ([r, g, b]) => .2126 * lin(r) + .7152 * lin(g) + .0722 * lin(b);
const kontrast = (a, b) => { const [x, y] = [hell(a), hell(b)].sort((m, n) => n - m); return Math.round((x + .05) / (y + .05) * 100) / 100; };
function lch([r, g, b]) {
  const [R, G, B] = [r, g, b].map(lin), c = Math.cbrt;
  const l = c(.4122214708 * R + .5363325363 * G + .0514459929 * B), m = c(.2119034982 * R + .6806995451 * G + .1073969566 * B), s = c(.0883024619 * R + .2817188376 * G + .6299787005 * B);
  const a = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, d = .0259040371 * l + .7827717662 * m - .808675766 * s;
  return {C: Math.hypot(a, d), H: (Math.atan2(d, a) * 180 / Math.PI + 360) % 360};
}
// So sehen die Metalle aus: Gold kräftig gelb, Silber fast grau, Platin kühl bläulich, Palladium warm und blass
const PASST = {
  gold: x => x.C > .08 && x.H > 60 && x.H < 105,
  silber: x => x.C < .02,
  platin: x => x.C >= .03 && x.C < .1 && x.H > 190 && x.H < 250,
  palladium: x => x.C >= .02 && x.C < .08 && (x.H < 55 || x.H > 330),
};
// Farben der Seite als [r,g,b]: Kurs, Linie im Diagramm, Zeichen der Barren, bester Balken, erster Verlauf im Bild, Karte
const farben = p => p.evaluate(() => {
  const c = document.createElement('canvas').getContext('2d', {willReadFrequently: true});
  const f = s => { c.clearRect(0, 0, 1, 1); c.fillStyle = s; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3); };
  const q = (s, e) => { const x = document.querySelector(s); return x ? f(getComputedStyle(x)[e]) : null; };
  const satz = [...document.querySelectorAll('#hg .hg-satz')].pop(), b = document.getElementById('empreis'), cs = getComputedStyle(b);
  const karte = document.querySelector('.emcard'), z = document.querySelector('#eml-phys .logo.embar');
  return {kurs: f(cs.color), linie: q('#emchart path.ln', 'stroke'), zeichen: z && f(getComputedStyle(z).color), zeichengrund: z && f(getComputedStyle(z).backgroundColor), balken: q('#emres i.best', 'backgroundColor'),
    bild: satz && f(getComputedStyle(satz.querySelector('.hg-m stop, .hg-b stop')).stopColor), barren: satz && [...satz.querySelectorAll('linearGradient stop')].map(s => f(getComputedStyle(s).stopColor)),
    verlauf: (cs.backgroundImage.match(/(?:rgba?|color|oklab|oklch)\([^)]*\)/g) || []).map(f), karte: f(getComputedStyle(karte).backgroundColor), feld: q('#emres .cr.an', 'backgroundColor'),
    wahl: document.querySelector('input[name=emmet]:checked')?.value, satz: [...document.querySelectorAll('#hg .hg-satz')].map(s => s.dataset.metall), titel: document.getElementById('emk').textContent};
});
const gleich = (a, b) => !!a && !!b && a.every((v, i) => Math.abs(v - b[i]) <= 1);

const LAEUFE = {
  async farben() {
    const s = await seite({hash: '#edelmetalle', w: 1280, h: 900, warte: 2200, theme: 'dark'}, {lokal: {v: 2, modus: 'dunkel', bewegung: false, t: 5}}), p = s.page;
    const F = {};
    for (const m of ['silber', 'gold', 'platin', 'palladium']) { await waehle(p, m); F[m] = await farben(p); }
    const L = Object.fromEntries(M.map(m => [m, F[m].kurs && lch(F[m].kurs)]));
    ok('kurs_in_metallfarbe', M.every(m => F[m].wahl === m && PASST[m](L[m])), kurz(L));
    const fehl = M.filter(m => !gleich(F[m].kurs, F[m].linie) || !gleich(F[m].kurs, F[m].zeichen) || !gleich(F[m].kurs, F[m].balken));
    ok('linie_zeichen_rechner_gleich', fehl.length === 0, kurz(fehl.map(m => [m, F[m].kurs, F[m].linie, F[m].zeichen, F[m].balken])));
    // jeder Verlauf der Barren im Bild gehört zum Metall: bei Silber keine gelbe Fläche mehr
    const bild = M.map(m => [m, F[m].satz.join(), (F[m].barren || []).map(lch).filter(x => x.C > .012)]);
    ok('bild_in_metallfarbe', bild.every(([m, d, b]) => d === m && (m === 'silber' ? b.every(x => x.C < .035) : b.length >= 3 && b.every(x => m === 'gold' ? x.H > 55 && x.H < 110 || x.C < .03 : m === 'platin' ? x.H > 185 && x.H < 255 : x.H < 70 || x.H > 330))),
      kurz(bild.map(([m, d, b]) => [m, d, b.map(x => Math.round(x.C * 1000) + '@' + Math.round(x.H))])));
    // Die Stimmung im Hintergrund wechselt mit
    const st = await p.evaluate(async () => {
      const out = [];
      for (const m of ['gold', 'silber', 'platin', 'palladium']) { document.querySelector(`label[for=emm-${m}]`).click(); await new Promise(r => setTimeout(r, 150)); out.push(getComputedStyle(document.querySelector('#hg .hg-satz .hg-farbe')).backgroundImage); }
      return out;
    });
    ok('stimmung_je_metall', new Set(st).size === 4, st.map(x => x.slice(0, 90)).join(' | '));
    await s.zu('farben');
  },
  async lesbar() {
    const schwach = [];
    let n = 0;
    await Promise.all([['dunkel', 'dark', 'blau'], ['hell', 'light', 'blau'], ['dunkel', 'dark', 'pink'], ['hell', 'light', 'pink']].map(async ([modus, theme, thema]) => {
      const s = await seite({hash: '#edelmetalle', w: 1280, h: 900, warte: 2000, theme}, {lokal: {v: 2, modus, thema, bewegung: false, t: 5}}), p = s.page;
      for (const m of ['silber', 'gold', 'platin', 'palladium']) {
        await waehle(p, m, 400);
        const f = await farben(p), wo = `${modus}/${thema}/${m}`;
        n++;
        if (f.verlauf.length < 2) schwach.push(wo + ' ohne Verlauf');
        for (const v of f.verlauf) if (kontrast(v, f.karte) < 3) schwach.push(`${wo} Kurs ${v} ${kontrast(v, f.karte)}`);
        if (kontrast(f.kurs, f.karte) < 4.5) schwach.push(`${wo} Schrift ${kontrast(f.kurs, f.karte)}`);
        if (kontrast(f.zeichen, f.zeichengrund) < 3) schwach.push(`${wo} Zeichen ${kontrast(f.zeichen, f.zeichengrund)}`);
        if (f.feld && kontrast(f.balken, f.feld) < 3) schwach.push(`${wo} Balken ${kontrast(f.balken, f.feld)}`);
      }
      await s.zu('lesbar_' + modus + thema);
    }));
    ok('gut_lesbar', n === 16 && !schwach.length, schwach.join(' | ').slice(0, 900));
  },
  // Der Verlauf im Kurs schneidet nichts ab: gleiche Ausdehnung wie mit einfacher Farbe
  async ganz() {
    const s = await seite({hash: '#silber', w: 1280, h: 900, warte: 2200, theme: 'dark'}, {lokal: {v: 2, modus: 'dunkel', bewegung: false, t: 5}}), p = s.page;
    const kasten = async () => {
      const r = await p.evaluate(() => { const r = document.getElementById('empreis').getBoundingClientRect(); return {x: r.left - 20, y: r.top - 20, width: r.width + 20, height: r.height + 50}; });
      await p.evaluate(() => { document.getElementById('emeinh').style.visibility = document.getElementById('emsub').style.visibility = 'hidden'; });
      const b = (await p.screenshot({clip: r})).toString('base64');
      return p.evaluate(async b => {
        const i = new Image(); i.src = 'data:image/png;base64,' + b; await i.decode();
        const c = Object.assign(document.createElement('canvas'), {width: i.width, height: i.height}).getContext('2d'); c.drawImage(i, 0, 0);
        const d = c.getImageData(0, 0, i.width, i.height).data; let x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1;
        for (let k = 0; k < d.length; k += 4) if (Math.max(Math.abs(d[k] - d[0]), Math.abs(d[k + 1] - d[1]), Math.abs(d[k + 2] - d[2])) > 40) { const x = (k / 4) % i.width, y = Math.floor(k / 4 / i.width); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
        return [x0, y0, x1, y1];
      }, b);
    };
    const mit = await kasten();
    await p.addStyleTag({content: '#empreis{background:none!important;-webkit-text-fill-color:currentColor!important}'});
    const ohne = await kasten();
    ok('kurs_nicht_abgeschnitten', mit[2] - mit[0] > 200 && mit.every((v, i) => Math.abs(v - ohne[i]) <= 1), kurz({mit, ohne}));
    await s.zu('ganz');
    // Kontrastmodus des Systems: der Kurs bleibt sichtbar
    const t = await seite({hash: '#silber', w: 1280, h: 900, warte: 1800});
    await t.page.emulateMedia({forcedColors: 'active'});
    await t.page.waitForTimeout(200);
    const fc = await t.page.evaluate(() => { const c = getComputedStyle(document.getElementById('empreis')); return {f: c.webkitTextFillColor, b: c.backgroundImage}; });
    ok('hoher_kontrast', fc.b === 'none' && !/, 0\)$|transparent/.test(fc.f), kurz(fc));
    await t.zu('kontrast');
  },
  // Beim Wechsel blendet das neue Bild über das alte, an derselben Stelle, und das alte ist danach weg
  async wechsel() {
    const s = await seite({hash: '#edelmetalle', w: 1280, h: 900, warte: 3500}), p = s.page;
    const w = await p.evaluate(async () => {
      const lage = () => [...document.querySelectorAll('#hg .hg-satz')].map(s => ({m: s.dataset.metall, x: ['.hg-b', '.hg-m', '.hg-s'].map(k => Math.round(s.querySelector(k).getBoundingClientRect().left * 10) / 10), o: +getComputedStyle(s).opacity}));
      const bild = () => new Promise(r => requestAnimationFrame(() => r()));
      const vor = lage();
      document.querySelector('label[for=emm-silber]').click();
      const L = [];
      for (let i = 0; i < 12; i++) { await bild(); L.push(lage()); }
      await new Promise(r => setTimeout(r, 700));
      return {vor, L, nach: lage()};
    });
    const zwei = w.L.filter(l => l.length === 2);
    ok('blendet_ueber', zwei.length > 0 && w.L.every(l => l.length <= 2) && zwei.every(l => l.some(x => x.m === 'gold') && l.some(x => x.m === 'silber')), kurz(w.L.slice(0, 3)));
    ok('springt_nicht', zwei.length > 0 && zwei.every(l => l[0].x.every((x, i) => Math.abs(x - l[1].x[i]) <= .4)), kurz(zwei.slice(0, 2)));
    ok('altes_bild_weg', w.nach.length === 1 && w.nach[0].m === 'silber', kurz(w.nach));
    // schnell hin und her: am Ende stimmt alles, und es bleibt ein Bild
    for (const m of ['gold', 'platin', 'silber', 'palladium']) { await waehle(p, m, 60); }
    await p.waitForTimeout(900);
    const f = await farben(p);
    ok('schnell_gewechselt', f.satz.join() === 'palladium' && f.wahl === 'palladium' && PASST.palladium(lch(f.kurs)) && f.titel === 'Palladiumpreis', kurz(f));
    // dasselbe Metall noch einmal: das Bild wird nicht neu gezeichnet
    await p.evaluate(() => { document.querySelector('#hg .hg-satz').__alt = 1; location.hash = '#palladium'; });
    await p.waitForTimeout(500);
    ok('gleiches_metall_behaelt_bild', await p.evaluate(() => document.querySelector('#hg .hg-satz').__alt === 1), 'neu gezeichnet');
    await s.zu('wechsel');
  },
  // Egal auf welchem Weg man zu einem Metall kommt: Seite und Bild haben dieselbe Farbe
  async wege() {
    const s = await seite({hash: '#silber', w: 1280, h: 900, warte: 2200}), p = s.page;
    const stand = async () => { const f = await farben(p); return [f.wahl, f.satz.join(), M.find(m => PASST[m](lch(f.kurs)))].join('/'); };
    const E = {direkt: await stand()};
    await p.evaluate(() => { location.hash = '#platin'; }); await p.waitForTimeout(900);
    E.adresse = await stand();
    await p.reload(); await p.waitForTimeout(2000);
    await p.evaluate(() => { location.hash = '#edelmetalle'; }); await p.waitForTimeout(600);
    E.gemerkt = await stand();
    await p.evaluate(() => { location.hash = '#start'; }); await p.waitForTimeout(900);
    await p.evaluate(() => window.anlage.emSuche(['palladium'])[0].go()); await p.waitForTimeout(1300);
    E.suche = await stand();
    await p.evaluate(() => window.anlage.emZeige({isin: 'IE00B4NCWG09'})); await p.waitForTimeout(900);
    E.wertpapier = await stand();
    ok('auf_jedem_weg', E.direkt === 'silber/silber/silber' && E.adresse === 'platin/platin/platin' && E.gemerkt === 'platin/platin/platin' && E.suche === 'palladium/palladium/palladium' && E.wertpapier === 'silber/silber/silber', kurz(E));
    // Flug von der goldenen Kachel, zuletzt war Silber gewählt: landet auf Silber, die Kachel bleibt golden
    await p.evaluate(() => { location.hash = '#start'; }); await p.waitForTimeout(1000);
    const kachel = await p.evaluate(() => getComputedStyle(document.querySelector('.tiles .t-em svg.bild linearGradient stop')).stopColor);
    await p.click('.tiles .t-em a.tcl'); await p.waitForTimeout(2600);
    const rest = await p.evaluate(() => ({flug: !!document.querySelector('.flug'), n: document.querySelectorAll('#hg .hg-satz').length}));
    ok('flug_landet_richtig', await stand() === 'silber/silber/silber' && !rest.flug && rest.n === 1 && PASST.gold(lch(kachel.match(/\d+/g).slice(0, 3).map(Number))), kurz({E: await stand(), rest, kachel}));
    // In der Suche trägt jedes Barren-Zeichen die Farbe seines Metalls
    const z = await p.evaluate(() => { const d = document.createElement('div'); d.innerHTML = window.anlage.emSuche(['barren']).map(x => x.html).join(''); document.getElementById('v-start').append(d); document.getElementById('v-start').hidden = false; const L = [...d.querySelectorAll('.logo.embar')].map(l => getComputedStyle(l).color); d.remove(); return L; });
    ok('zeichen_in_der_suche', z.length === 4 && new Set(z).size === 4, kurz(z));
    await s.zu('wege');
  },
  async logos() {
    const s = await seite({hash: '#edelmetalle', w: 1280, h: 900, warte: 2200}, {lokal: {v: 2, modus: 'dunkel', bewegung: false, t: 5}}), p = s.page;
    const ohne = [], kap = [];
    let n = 0, r = 0;
    for (const m of ['silber', 'gold', 'platin', 'palladium']) {
      await waehle(p, m);
      const x = await p.evaluate(() => ({z: [...document.querySelectorAll('#eml li')].map(l => [l.querySelector('.bsm b')?.textContent, !!l.querySelector('.logo:not(.mono) :is(img,i)')]), r: [...document.querySelectorAll('#emres .emr')].map(l => [l.querySelector('b')?.textContent, !!l.querySelector('.logo:not(.mono) :is(img,i,svg)')])}));
      n += x.z.length; r += x.r.length;
      for (const [t, da] of [...x.z, ...x.r]) if (!da) ohne.push(m + ': ' + t);
      kap.push(...await kaputt(p, '#v-edelmetalle'));
    }
    ok('jedes_wertpapier_mit_logo', n === 15 && !ohne.length && !kap.length, kurz({n, ohne, kap}));
    ok('rechner_mit_logos', r >= 9 && !ohne.length, kurz({r, ohne}));
    await waehle(p, 'gold');
    const w = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#eml li')].map(l => [l.querySelector('.bsm b').textContent, l.querySelector('.logo i')?.className || l.querySelector('.logo img')?.getAttribute('src') || ''])));
    ok('xetra_und_euwax', w['Xetra-Gold'] === 'fa-deutscheboerse' && w['EUWAX Gold II'] === 'fa-boersestuttgart', kurz(w));
    // die Kennzahlen unter dem Diagramm stehen in einer Reihe, auch auf dem Tablet
    const reihe = [];
    for (const w of [1280, 820, 600]) { await p.setViewportSize({width: w, height: 900}); await p.waitForTimeout(500); reihe.push(await p.evaluate(() => { const L = [...document.querySelectorAll('#emstats .stat')].map(x => x.getBoundingClientRect()), k = document.querySelector('.emcard').getBoundingClientRect(); return [L.length, new Set(L.map(r => Math.round(r.top))).size, L.every(r => r.left >= k.left && r.right <= k.right)].join(); })); }
    ok('kennzahlen_in_einer_reihe', reihe.every(x => x === '4,1,true'), reihe.join(' | '));
    await s.zu('logos');
  },
  async handy() {
    for (const w of [390, 320]) {
      const s = await seite({hash: '#silber', w, h: 800, warte: 2000}), p = s.page;
      const x = await p.evaluate(() => {
        const B = document.documentElement.clientWidth, raus = [];
        for (const e of document.querySelectorAll('#v-edelmetalle .emcmp *, #v-edelmetalle .emhero *, #v-edelmetalle .emmet *')) { const r = e.getBoundingClientRect(); if (r.width && (r.right > B + 1 || r.left < -1)) raus.push(e.className || e.tagName); }
        const k = document.querySelector('.emcard').getBoundingClientRect(), pr = document.getElementById('empreis').getBoundingClientRect();
        return {quer: document.documentElement.scrollWidth - B, raus: raus.slice(0, 5), innen: pr.left >= k.left && pr.right <= k.right,
          z: [...document.querySelectorAll('#emres .emr')].map(b => { const l = b.querySelector('.logo')?.getBoundingClientRect(), t = b.querySelector('span > span:last-child').getBoundingClientRect(); return l && l.right <= t.left && Math.abs((l.top + l.bottom) / 2 - (t.top + t.bottom) / 2) <= 2; })};
      });
      ok('handy_' + w, x.quer <= 0 && !x.raus.length && x.innen && x.z.length > 0 && x.z.every(Boolean), kurz(x));
      await s.zu('handy_' + w);
    }
  },
};
(async () => {
  const L = (process.env.NUR || Object.keys(LAEUFE).join()).split(',');
  const los = async () => { while (L.length) { const n = L.shift(); await LAEUFE[n]().catch(e => ok(n, false, 'Absturz: ' + String(e).slice(0, 500))); } };
  await Promise.all([los(), los(), los()]);
  ende();
})();
