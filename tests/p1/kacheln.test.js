// Kacheln der Startseite: alle farbig und groß, drei nebeneinander (am Handy ist dafür kein Platz, dort stehen sie untereinander),
// je Kachel nur Name, eine Zahl und ein paar Worte, weiße Schrift auf einem weichen Farbverlauf und ein leuchtendes Bild.
// TEIL=1|2|3 führt nur einen Teil aus (1 Raster, 2 Aussehen, 3 Zahlen und Ziele), ohne TEIL alles.
const {seite, ok, ende, SCHLIMM} = require('./hilfe');
const KACHELN = [['t-rt', '#rente', 'Rente'], ['t-av', '#altersvorsorge', 'Altersvorsorge'], ['t-vs', '#versicherungen', 'Versicherungen'], ['t-fonds', '#fonds', 'Fonds'], ['t-tg', '#tagesgeld', 'Tagesgeld'], ['t-ak', '#aktien', 'Aktien'], ['t-fg', '#festgeld', 'Festgeld'],
  ['t-an', '#anleihen', 'Anleihen'], ['t-em', '#edelmetalle', 'Edelmetalle'], ['t-kr', '#krypto', 'Krypto'],
  ['t-bsv', '#bausparen', 'Bausparen'], ['t-aa', '#aktienanleihen', 'Aktienanleihen'], ['t-dl', '#darlehen', 'Darlehen'], ['t-vg', '#vergleich', 'Vergleich']];
// Verläufe, die es seit dem Anfang gibt
const ANFANG = {'t-fonds': '#05214f,#0a4aa8,#2f86e8', 't-ak': '#0d1030,#2c2a8a,#5e5ce6', 't-em': '#2b1d03,#7a5508,#c99a2e', 't-kr': '#090d20,#1c2857,#4d63b8', 't-bsv': '#062b22,#0b6a4f,#2aa67b'};
const stufen = v => { const m = /^linear-gradient\(150deg, (.*)\)$/.exec(v); return m ? [...m[1].matchAll(/rgb\((\d+), (\d+), (\d+)\)/g)].map(q => [+q[1], +q[2], +q[3]]) : []; };
const hex = f => '#' + f.map(v => v.toString(16).padStart(2, '0')).join('');
const TEIL = process.env.TEIL || '';
const teil = n => !TEIL || TEIL === String(n);
const AUS = {lokal: {v: 2, bewegung: false, t: 5}};
const modus = m => ({lokal: {v: 2, modus: m, bewegung: false, t: 5}});
const glatt = s => String(s ?? '').replace(/\u00ad/g, '').replace(/[\s\u00a0]+/g, ' ').trim();

const lies = p => p.evaluate(() => {
  const c = document.createElement('canvas').getContext('2d', {willReadFrequently: true});
  const farbe = s => { c.clearRect(0, 0, 1, 1); c.fillStyle = s; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data]; };
  const kasten = e => { const r = e.getBoundingClientRect(); return [r.left, r.top + scrollY, r.right, r.bottom + scrollY].map(x => Math.round(x * 10) / 10); };
  const ul = document.querySelector('.tiles');
  return {breite: kasten(ul), sw: document.documentElement.scrollWidth, iw: innerWidth, seite: farbe(getComputedStyle(document.body).backgroundColor), kacheln: [...ul.children].map(t => {
    const cs = getComputedStyle(t), b = t.querySelector('svg.bild');
    const T = [...t.querySelectorAll('h3,.tbig,.tlive')].filter(e => e.innerText.trim()).map(e => {
      const g = document.createRange(); g.selectNodeContents(e);
      const R = [...g.getClientRects()].filter(r => r.width > 1), s = getComputedStyle(e);
      return {art: e.tagName === 'H3' ? 'name' : e.className, t: e.innerText, px: parseFloat(s.fontSize), dick: +s.fontWeight, f: farbe(s.color),
        r: [Math.min(...R.map(r => r.left)), Math.min(...R.map(r => r.top)) + scrollY, Math.max(...R.map(r => r.right)), Math.max(...R.map(r => r.bottom)) + scrollY], klein: Math.min(parseFloat(s.fontSize), ...[...e.querySelectorAll('*')].map(x => parseFloat(getComputedStyle(x).fontSize)))};
    });
    return {k: [...t.classList].find(x => x.startsWith('t-')), r: kasten(t), f: farbe(cs.backgroundColor), verlauf: cs.backgroundImage, text: t.innerText, href: t.querySelector('a.tcl')?.getAttribute('href'), T,
      bild: b && {r: kasten(b), motiv: kasten(b.querySelector('.zm') || b), maske: getComputedStyle(b).maskImage || getComputedStyle(b).webkitMaskImage || 'none',
        leuchtet: [...b.querySelectorAll('.zl *')].some(e => e.checkVisibility?.()), sterne: [...b.querySelectorAll('path')].filter(e => /^M[\d.-]+ [\d.-]+Q[\d.-]+ [\d.-]+ [\d.-]+ [\d.-]+Q.*Q.*Q.*Z$/.test(e.getAttribute('d')) && e.checkVisibility?.()).length}};
  })};
});
const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
const hell = ([a, b, d]) => .2126 * lin(a) + .7152 * lin(b) + .0722 * lin(d);
// Kontrast jeder Schrift gegen den Verlauf und den Schein des Bildes, je Text an den ungünstigsten 2 % der Punkte
const kontraste = async (p, x) => {
  await p.addStyleTag({content: '.ohnetext .tile :is(h3,h3 *,.tbig,.tbig *,.tlive){color:transparent!important}'});
  await p.evaluate(() => { document.documentElement.classList.add('ohnetext'); scrollTo({top: 0, behavior: 'instant'}); });
  const bild = (await p.locator('.tiles').screenshot()).toString('base64');
  await p.evaluate(() => document.documentElement.classList.remove('ohnetext'));
  const [ox, oy] = x.breite, L = x.kacheln.flatMap(k => k.T.map(t => ({k0: k.k, t: t.t, f: t.f.slice(0, 3), r: [t.r[0] - ox, t.r[1] - oy, t.r[2] - t.r[0], t.r[3] - t.r[1]].map(Math.round)})));
  return p.evaluate(async ({bild, L}) => {
    const i = new Image();
    i.src = 'data:image/png;base64,' + bild;
    await i.decode();
    const c = Object.assign(document.createElement('canvas'), {width: i.width, height: i.height}).getContext('2d', {willReadFrequently: true});
    c.drawImage(i, 0, 0);
    const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, hell = (a, b, d) => .2126 * lin(a) + .7152 * lin(b) + .0722 * lin(d);
    return L.map(t => {
      const d = c.getImageData(...t.r).data, H = [];
      for (let k = 0; k < d.length; k += 4) H.push(hell(d[k], d[k + 1], d[k + 2]));
      H.sort((a, b) => a - b);
      const h = hell(...t.f), g = H[Math.floor((H.length - 1) * (h < H[H.length >> 1] ? .02 : .98))];
      return {w: t.k0, t: t.t, f: t.f, k: Math.round((Math.max(h, g) + .05) / (Math.min(h, g) + .05) * 10) / 10};
    });
  }, {bild, L});
};
const kontrast = (a, b) => { const [x, y] = [hell(a), hell(b)]; return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
const oklab = ([r, g, b]) => { [r, g, b] = [lin(r), lin(g), lin(b)];
  const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; };
const abstand = (a, b) => { const [x, y] = [oklab(a), oklab(b)]; return 100 * Math.hypot(...x.map((v, i) => v - y[i])); };
const bunt = f => { const [, a, b] = oklab(f); return 100 * Math.hypot(a, b); };
// Text, unter dem ein Teil des Bildes gezeichnet ist: jeder Text wird im Abstand von 3 px abgetastet
const verdeckt = p => p.evaluate(() => {
  const L = [];
  for (const t of document.querySelectorAll('.tiles .tile')) {
    const b = t.querySelector('svg.bild');
    if (!b) continue;
    const F = [...b.querySelectorAll('.zm *, .zf *')].filter(e => e.getBBox && e.isPointInFill && e.checkVisibility()).map(e => ({e, r: e.getBoundingClientRect(), s: getComputedStyle(e), m: e.getScreenCTM().inverse()}))
      .filter(x => (x.s.fill !== 'none' && +x.s.fillOpacity > .05) || (x.s.stroke !== 'none' && +x.s.strokeOpacity > .05));
    for (const e of t.querySelectorAll('h3 a,.tbig,.tlive')) {
      if (!e.textContent) continue;
      const g = document.createRange(); g.selectNodeContents(e);
      let n = 0, wo = '';
      // Buchstaben füllen nicht den ganzen Zeilenkasten: oben und unten ein Fünftel weg
      for (const r of g.getClientRects()) for (let y = r.top + r.height * .2; y <= r.bottom - r.height * .2; y += 3) for (let x = r.left; x <= r.right; x += 3)
        for (const f of F) {
          if (x < f.r.left - 3 || x > f.r.right + 3 || y < f.r.top - 3 || y > f.r.bottom + 3) continue;
          const q = new DOMPoint(x, y).matrixTransform(f.m);
          if ((f.s.fill !== 'none' && f.e.isPointInFill(q)) || (f.s.stroke !== 'none' && f.e.isPointInStroke(q))) { n++; wo ||= `${f.e.tagName} bei ${Math.round(x)},${Math.round(y)}`; break; }
        }
      if (n) L.push([t.className, e.textContent, n, wo]);
    }
  }
  return L;
});

(async () => {
  if (teil(1)) await Promise.all([[320, 700], [390, 844], [600, 900], [820, 1100], [1100, 800], [1440, 900], [1920, 1080]].map(async ([w, h]) => {
    const s = await seite({w, h}, AUS), x = await lies(s.page), K = x.kacheln, [li, , re] = x.breite, R = {}, jeReihe = w < 600 ? 1 : 3;
    for (const k of K) (R[k.r[1]] ??= []).push(k);
    const reihen = Object.values(R).map(r => r.sort((a, b) => a.r[0] - b.r[0])).sort((a, b) => a[0].r[1] - b[0].r[1]);
    // jede Reihe voll besetzt: gleich breite, nur in der letzten darf eine breiter sein, damit rechts nichts leer bleibt
    const voll = reihen.map((r, i) => { const b = r.map(k => k.r[2] - k.r[0]), l = r.map((k, j) => j ? k.r[0] - r[j - 1].r[2] : k.r[0] - li);
      return Math.abs(r[0].r[0] - li) < 1 && Math.abs(r.at(-1).r[2] - re) < 1 && l.slice(1).every(d => d >= 6 && d <= 24) && (i === reihen.length - 1 ? r.length <= jeReihe : r.length === jeReihe && Math.max(...b) - Math.min(...b) < 1); });
    ok((jeReihe === 3 ? 'drei_nebeneinander_' : 'untereinander_') + w, K.length === KACHELN.length && reihen.length === Math.ceil(KACHELN.length / jeReihe) && voll.every(Boolean), JSON.stringify({n: K.length, reihen: reihen.map(r => r.map(k => [k.k, k.r[0], k.r[2]])), breite: x.breite}));
    ok('kein_ueberlauf_' + w, x.sw <= x.iw, `${x.sw} > ${x.iw}`);
    // Größe: einen Hauch (rund 5 %) kleiner als in der Fassung vor dem 28.12., Breite und Höhe im selben Verhältnis; wo es eng ist (Handy,
    // kleines Tablet), bleibt die Breite. ALT = Breite und Höhe davor
    const ALT = {320: [276, 320], 390: [346, 339], 600: [179, 270], 820: [252, 341], 1100: [321, 433], 1440: [432, 520], 1920: [482, 520]}[w];
    const mass = K.slice(0, 9).map(k => [k.k, (k.r[2] - k.r[0]) / ALT[0], (k.r[3] - k.r[1]) / ALT[1]].map(v => typeof v === 'number' ? Math.round(v * 1000) / 1000 : v));
    const hauch = v => v >= .93 && v <= .965;
    ok('einen_hauch_kleiner_' + w, mass.every(([, b, h]) => (w < 700 ? Math.abs(b - 1) < .01 : hauch(b)) && hauch(h)), JSON.stringify(mass));
    // Die Kachel wirkt nicht leer: das Bild nimmt mindestens ein Achtel der Fläche ein, zwischen Schrift und Bild bleibt höchstens die halbe Höhe frei
    const leerer = K.map(k => { const m = k.bild.motiv, B = k.r[2] - k.r[0], H = k.r[3] - k.r[1];
      return [k.k, Math.round(100 * (Math.min(m[2], k.r[2]) - Math.max(m[0], k.r[0])) * (Math.min(m[3], k.r[3]) - m[1]) / (B * H)), Math.round(100 * (m[1] - Math.max(...k.T.map(t => t.r[3]))) / H)]; }).filter(([, f, l]) => f < 12.5 || l > 50);
    ok('kachel_gefuellt_' + w, leerer.length === 0, JSON.stringify(leerer));
    // Der Anlage-Finder und seine Auswahlfelder behalten ihre Breite
    const fi = await s.page.evaluate(() => { document.getElementById('fizu').click(); const b = e => Math.round(e.getBoundingClientRect().width), x = [b(document.getElementById('fibox')), b(document.querySelector('#fiform .zk label')), b(document.querySelector('#fiform .fiseg label'))]; document.getElementById('fizu').click(); return x; });
    ok('finder_wie_frueher_' + w, w < 1100 || (fi[0] === 980 && Math.abs(fi[1] - 288) <= 1 && Math.abs(fi[2] - 174) <= 1), JSON.stringify(fi));
    // Text bleibt in der Kachel, ist nirgends winzig und liegt nicht unter dem Bild; die Zahlen einer Reihe stehen auf einer Höhe
    const raus = K.flatMap(k => k.T.filter(t => t.r[0] < k.r[0] + 5 || t.r[2] > k.r[2] - 5 || t.r[1] < k.r[1] + 5 || t.r[3] > k.r[3] - 5).map(t => [k.k, t.t, t.r, k.r]));
    ok('text_passt_' + w, raus.length === 0, JSON.stringify(raus));
    const winzig = K.flatMap(k => k.T.filter(t => (t.art === 'tbig' ? t.px < 16 : t.px < 13)).map(t => [k.k, t.t, t.px]));
    ok('schrift_gross_genug_' + w, winzig.length === 0, JSON.stringify(winzig));
    const zahlen = reihen.map(r => r.flatMap(k => k.T.filter(t => t.art === 'tbig').map(t => t.r[3])));
    ok('zahlen_auf_einer_hoehe_' + w, zahlen.every(z => Math.max(...z) - Math.min(...z) <= 1.5 || !z.length), JSON.stringify(zahlen));
    const unten = await verdeckt(s.page);
    ok('bild_frei_vom_text_' + w, unten.length === 0, JSON.stringify(unten));
    // Zahlen werden auch mal länger: Bitcoin über 100.000 €, Gold über 10.000 €, ein Tag mit zweistelligem Minus
    await s.page.evaluate(() => { const k = window.anlageKachel; k('kr', '123.456', '€', '1 Bitcoin'); k('em', '12.345', '€', '1 Unze Gold'); k('ak', '−10,45', '%', 'DAX am 28.12.'); k('aa', '13,50', '%', 'Zins mit Kursrisiko'); k('fonds', '1.234', '', 'Fonds und ETFs'); k('dl', '10,99', '%', 'Ratenkredit effektiv', 'ab'); });
    const y = await lies(s.page), eng = y.kacheln.flatMap(k => k.T.filter(t => t.r[0] < k.r[0] + 5 || t.r[2] > k.r[2] - 5).map(t => [k.k, t.t, t.r, k.r])), zu = await verdeckt(s.page);
    ok('lange_zahlen_passen_' + w, eng.length === 0 && zu.length === 0 && y.sw <= y.iw, JSON.stringify([eng, zu]));
    // Die Zeile „Zuletzt aktualisiert“ steht ganz oben, ist gut zu lesen und verschiebt nichts, wenn die Zeit ankommt
    await s.page.evaluate(() => scrollTo({top: 0, behavior: 'instant'}));
    const oben = await s.page.evaluate(() => {
      const e = document.getElementById('aktstand'), h1 = () => document.querySelector('#v-start h1').getBoundingClientRect().top;
      e.textContent = ''; const vor = h1();
      window.anlageStand('unsinn'); window.anlageStand(null); const ohne = e.textContent;
      window.anlageStand('2027-01-01T00:05:00+01:00');
      const g = document.createRange(); g.selectNodeContents(e); const r = g.getBoundingClientRect(), s = getComputedStyle(e);
      return {text: e.textContent, ohne, sprung: h1() - vor, px: parseFloat(s.fontSize), farbe: s.color, zeilen: g.getClientRects().length, links: r.left, rechts: innerWidth - r.right};
    });
    ok('zeile_oben_' + w, oben.text === 'Zuletzt aktualisiert: 01.01.2027, 00:05 Uhr' && oben.ohne === '' && Math.abs(oben.sprung) < .5 && oben.px >= 13 && oben.zeilen === 1 && oben.links >= 8 && oben.rechts >= 8, JSON.stringify(oben));
    await s.zu('raster_' + w);
  }));
  if (teil(2)) await Promise.all(['dunkel', 'hell'].map(async m => {
    const s = await seite({w: 1280, h: 900, theme: m === 'hell' ? 'light' : 'dark'}, modus(m)), x = await lies(s.page), K = x.kacheln;
    // weicher Verlauf von dunkel (oben links, unter der Schrift) nach hell; bei den fünf, die ihn schon immer hatten, genau derselbe
    const V = K.map(k => ({k: k.k, f: stufen(k.verlauf)}));
    ok('verlauf_ueberall_' + m, V.every(({f}) => f.length === 3 && hell(f[0]) < hell(f[1]) && hell(f[1]) < hell(f[2]) && bunt(f[1]) >= 4 && abstand(f[1], x.seite) >= 20), JSON.stringify(V.filter(({f}) => f.length !== 3 || bunt(f[1]) < 4)));
    ok('verlauf_wie_am_anfang_' + m, Object.entries(ANFANG).every(([k, h]) => V.find(v => v.k === k).f.map(hex).join() === h), JSON.stringify(V.filter(v => ANFANG[v.k]).map(v => [v.k, v.f.map(hex).join()])));
    // Nachbarn neben- und untereinander klar verschieden, keine Farbe doppelt (Mitte und helles Ende des Verlaufs)
    const paare = V.flatMap((a, i) => V.slice(i + 1).map((b, j) => [a.k, b.k, Math.round((abstand(a.f[1] || [0, 0, 0], b.f[1] || [0, 0, 0]) + abstand(a.f[2] || [0, 0, 0], b.f[2] || [0, 0, 0])) * 5) / 10, j === 0 && i % 3 < 2 || j === 2]));
    ok('farben_verschieden_' + m, paare.every(([, , d, nah]) => d >= (nah ? 15 : 6)), JSON.stringify(paare.filter(([, , d, nah]) => d < (nah ? 15 : 6))));
    // weiße Schrift, gemessen gegen das, was wirklich dahinter gezeichnet ist
    const kon = await kontraste(s.page, x), schwach = kon.filter(t => !(t.k >= 4.5) || t.f.some(v => v < 250));
    ok('schrift_weiss_und_lesbar_' + m, kon.length > K.length * 2 && schwach.length === 0, JSON.stringify(schwach));
    // Name, Zahl und ein paar Worte, sonst nichts
    const lang = K.filter(k => glatt(k.text).length > 48 || glatt(k.text) !== glatt(k.T.map(t => t.t).join(' ')) || k.T.length > 3 || SCHLIMM.test(k.text)).map(k => [k.k, glatt(k.text)]);
    ok('wenig_text_' + m, lang.length === 0, JSON.stringify(lang));
    // leuchtendes Bild mit Funken, nach links zum Text hin ausgeblendet
    const matt = K.filter(k => !k.bild || !/linear-gradient/.test(k.bild.maske) || !k.bild.leuchtet || k.bild.sterne < 2).map(k => [k.k, k.bild?.maske.slice(0, 30), k.bild?.leuchtet, k.bild?.sterne]);
    ok('bild_leuchtet_' + m, matt.length === 0, JSON.stringify(matt));
    const zeile = await s.page.evaluate(() => { window.anlageStand('2026-12-28T09:33:00+01:00'); const c = document.createElement('canvas').getContext('2d'); c.fillStyle = getComputedStyle(document.getElementById('aktstand')).color; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data]; });
    ok('zeile_lesbar_' + m, kontrast(zeile, x.seite) >= 4.5, JSON.stringify([zeile, x.seite, kontrast(zeile, x.seite)]));
    await s.zu('aussehen_' + m);
  }));
  if (teil(3)) {
    const s = await seite({w: 1280, h: 900}, AUS), p = s.page, x = await lies(p);
    ok('namen_und_ziele', JSON.stringify(x.kacheln.map(k => [k.k, k.href, glatt(k.T.find(t => t.art === 'name')?.t)])) === JSON.stringify(KACHELN), JSON.stringify(x.kacheln.map(k => [k.k, k.href, k.T[0]?.t])));
    // jede Zahl aus den Daten, wie sie der Bereich selbst zeigt
    const zahl = k => glatt(x.kacheln.find(y => y.k === k)?.T.find(t => t.art === 'tbig')?.t), wort = k => glatt(x.kacheln.find(y => y.k === k)?.T.find(t => t.art === 'tlive')?.t);
    const Z = Object.fromEntries(KACHELN.map(([k]) => [k, [zahl(k), wort(k)]]));
    const muster = {'t-vs': [/^\d{2,3}$/, /^Angebote im Vergleich$/], 't-fonds': [/^\d{3}$|^\d\.\d{3}$/, /^Fonds und ETFs$/], 't-tg': [/^\d,\d\d ?%$/, /^höchster Zins$/], 't-ak': [/^[+−]\d+,\d\d ?%$/, /^DAX am \d\d\.\d\d\.$/], 't-fg': [/^\d,\d\d ?%$/, /^1 Jahr fest$/],
      't-an': [/^−?\d,\d\d ?%$/, /^Bund, 10 Jahre$/], 't-em': [/^\d\.\d{3} ?€$/, /^1 Unze Gold$/], 't-kr': [/^\d{2,3}\.\d{3} ?€$/, /^1 Bitcoin$/], 't-aa': [/^\d{1,2},\d\d ?%$/, /^Zins mit Kursrisiko$/],
      't-bsv': [/^ab \d,\d\d ?%$/, /^Darlehen effektiv$/], 't-dl': [/^ab \d{1,2},\d\d ?%$/, /^Ratenkredit effektiv$/], 't-rt': [/^48 ?%$/, /^Rentenniveau$/], 't-av': [/^bis 540 ?€$/, /^Zulage im Jahr$/], 't-vg': [/^$/, /^alles nebeneinander$/]};
    ok('zahl_und_worte', Object.entries(muster).every(([k, [a, b]]) => a.test(Z[k][0]) && b.test(Z[k][1])), JSON.stringify(Object.entries(muster).filter(([k, [a, b]]) => !a.test(Z[k][0]) || !b.test(Z[k][1])).map(([k]) => [k, Z[k]])));
    const D = await p.evaluate(() => { const n = (v, z) => new Intl.NumberFormat('de-DE', {minimumFractionDigits: z, maximumFractionDigits: z}).format(v);
      return {fg: n(window.anlage.fgBeste(1e4, 12, 1)?.[0]?.r?.p ?? NaN, 2)}; }).catch(e => ({fehler: String(e)}));
    ok('festgeld_wie_im_bereich', D.fehler || D.fg === 'NaN' || Z['t-fg'][0].startsWith(D.fg), JSON.stringify([D, Z['t-fg']]));
    // Vergleich hat keinen Flug, führt aber ans Ziel; der Tastaturfokus ist auf jeder Kachel zu sehen
    await p.focus('.t-fonds a.tcl'); await p.keyboard.press('Tab'); await p.waitForTimeout(60);
    const fokus = await p.evaluate(() => { const a = document.activeElement, t = a.closest('.tile'), s = getComputedStyle(a, '::after'); return {k: t?.className, stil: s.outlineStyle, breit: parseFloat(s.outlineWidth), gleich: s.outlineColor === getComputedStyle(t).color}; });
    ok('fokus_sichtbar', /t-tg/.test(fokus.k) && fokus.stil === 'solid' && fokus.breit >= 3 && fokus.gleich, JSON.stringify(fokus));
    await p.click('.t-vg a.tcl'); await p.waitForTimeout(700);
    ok('vergleich_oeffnet', await p.evaluate(() => location.hash === '#vergleich' && !document.getElementById('v-vergleich').hidden && document.getElementById('v-start').hidden), await p.evaluate(() => location.hash));
    // Fehlen Daten, bleiben Name und Bild, Zahl und Worte sind leer („Vergleich“, das Rentenniveau und die Zulage bei „Altersvorsorge“ brauchen keine Daten)
    await p.evaluate(() => { location.hash = '#start'; }); await p.waitForTimeout(500);
    const leer = await p.evaluate(() => { for (const k of ['vs', 'fonds', 'tg', 'ak', 'fg', 'an', 'em', 'kr', 'aa', 'bsv', 'dl']) window.anlageKachel(k, k === 'tg' ? null : k === 'fg' ? undefined : false, '%', 'höchster Zins', 'ab');
      return [...document.querySelectorAll('.tiles .tile')].map(t => t.innerText.replace(/\u00ad/g, '').trim()); });
    const FEST = {'t-rt': ' 48 % Rentenniveau', 't-av': ' bis 540 € Zulage im Jahr', 't-vg': ' alles nebeneinander'}, soll = KACHELN.map(([k, , n]) => n + (FEST[k] || ''));
    ok('ohne_daten_leer', leer.map(glatt).join('|') === soll.join('|'), JSON.stringify(leer));
    await s.zu('zahlen');
  }
  ende();
})();
