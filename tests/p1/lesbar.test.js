// Vor dem Bild im Hintergrund bleibt alles gut lesbar: jeder Text, der ohne deckende Fläche auf der Seite steht, hat mindestens
// 4,5:1 Kontrast (große Schrift 3:1) gegen das, was wirklich dahinter gezeichnet ist – je Bereich, hell und dunkel, Computer und Handy,
// oben und beim Scrollen. Die Durchgänge „-bewegt“ messen, während sich das Bild bewegt, angehalten zu den ungünstigsten Zeitpunkten
// (Welle, Münze, Glanz, Rauch; das Bild ganz links und ganz rechts). NUR=desk-dunkel,… führt einzelne Durchgänge aus, NUR=alles alle.
const {seite, ok, ende} = require('./hilfe');
const SEK = [['fonds', '#fonds'], ['aktien', '#aktien'], ['tagesgeld', '#tagesgeld'], ['festgeld', '#festgeld'], ['anleihen', '#anleihen'],
  ['edelmetalle', '#edelmetalle'], ['aa', '#aktienanleihen'], ['bauspar', '#bausparen'], ['darlehen', '#darlehen'], ['krypto', '#krypto'], ['vorsorge', '#altersvorsorge'], ['rente', '#rente'],
  ['versicherungen', '#versicherungen'], ['rv', '#rentenversicherung'], ['bu', '#berufsunfaehigkeit']];

// andere Farben im Bild, in vier Durchgängen
const FARBEN = [...['silber', 'platin', 'palladium'].map(m => ['edelmetalle', '#' + m]), ...['ethereum', 'solana', 'xrp', 'tron', 'uniswap', 'algorand'].map(c => ['krypto', '#' + c])];

// Texte sammeln, dann durchsichtig machen und nur den Hintergrund fotografieren
const texte = (p, v) => p.evaluate(v => {
  const c = document.createElement('canvas').getContext('2d', {willReadFrequently: true});
  const farbe = s => { c.clearRect(0, 0, 1, 1); c.fillStyle = s; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data]; };
  const oben = Math.max(0, (innerWidth < 1100 ? document.querySelector('.nav') : document.getElementById('eil')).getBoundingClientRect().bottom);
  const L = [], T = [];
  for (const id of ['aktstand', 'v-' + v]) for (let W = document.createTreeWalker(document.getElementById(id), NodeFilter.SHOW_TEXT), n; (n = W.nextNode());) T.push(n);
  for (const n of T) {
    const e = n.parentElement;
    if (!n.data.trim() || !e.checkVisibility({checkOpacity: true, checkVisibilityCSS: true}) || e.closest('.sr,[disabled],svg')) continue;
    let deckt = false, sicht = [0, oben, innerWidth, innerHeight];
    for (let a = e; a && a.id !== 'inhalt' && a.id !== 'aktstand'; a = a.parentElement) {
      const s = getComputedStyle(a);
      if (s.backgroundImage !== 'none' || farbe(s.backgroundColor)[3] > 250) { deckt = true; break; }
      if (/auto|scroll|hidden|clip/.test(s.overflowX)) { const r = a.getBoundingClientRect(); sicht = [Math.max(sicht[0], r.left), Math.max(sicht[1], r.top), Math.min(sicht[2], r.right), Math.min(sicht[3], r.bottom)]; }
    }
    if (deckt) continue;
    const s = getComputedStyle(e), g = document.createRange();
    g.selectNodeContents(n);
    for (const r of g.getClientRects()) {
      const x = Math.max(r.left, sicht[0]), y = Math.max(r.top, sicht[1]), x2 = Math.min(r.right, sicht[2]), y2 = Math.min(r.bottom, sicht[3]);
      if (x2 - x < 3 || y2 - y < 6) continue;
      const px = parseFloat(s.fontSize);
      L.push({t: n.data.trim().slice(0, 40), f: farbe(s.color).slice(0, 3), min: px >= 24 || px >= 18.66 && +s.fontWeight >= 700 ? 3 : 4.5, r: [x, y, x2 - x, y2 - y].map(Math.round)});
    }
  }
  return L;
}, v);
const messen = (p, bild, L) => p.evaluate(async ({bild, L}) => {
  const i = new Image();
  i.src = 'data:image/png;base64,' + bild;
  await i.decode();
  const c = Object.assign(document.createElement('canvas'), {width: i.width, height: i.height}).getContext('2d', {willReadFrequently: true});
  c.drawImage(i, 0, 0);
  const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, hell = (a, b, d) => .2126 * lin(a) + .7152 * lin(b) + .0722 * lin(d);
  return L.map(x => {
    const d = c.getImageData(...x.r).data, H = [];
    for (let k = 0; k < d.length; k += 4) H.push(hell(d[k], d[k + 1], d[k + 2]));
    H.sort((a, b) => a - b);
    const t = hell(...x.f), dunkel = t < H[H.length >> 1], b = H[Math.floor((H.length - 1) * (dunkel ? .02 : .98))];  // die ungünstigsten 2 %, also auch eine Linie quer durchs Wort
    return {...x, k: Math.round((Math.max(t, b) + .05) / (Math.min(t, b) + .05) * 100) / 100};
  });
}, {bild, L});
const pruefe = async (p, v, y) => {
  await p.evaluate(y => scrollTo({top: y, behavior: 'instant'}), y);
  await p.waitForTimeout(y ? 90 : 40);
  const L = await texte(p, v);
  await p.evaluate(() => document.documentElement.classList.add('ohnetext'));
  const bild = (await p.screenshot()).toString('base64');
  await p.evaluate(() => document.documentElement.classList.remove('ohnetext'));
  return messen(p, bild, L);
};

const LAEUFE = {};
for (const [g, opts] of [['desk', {w: 1280, h: 860}], ['breit', {w: 1720, h: 900}], ['handy', {w: 390, h: 780}], ['tablet', {w: 820, h: 1000}]])
  for (const [m, modus, theme] of [['dunkel', 'dunkel', 'dark'], ['hell', 'hell', 'light']]) LAEUFE[g + '-' + m] = {opts: {...opts, theme}, lokal: {v: 2, modus, bewegung: false, t: 5}};
LAEUFE['desk-pink-dunkel'] = {opts: {w: 1280, h: 860, theme: 'dark'}, lokal: {v: 2, modus: 'dunkel', thema: 'pink', bewegung: false, t: 5}};
LAEUFE['desk-pink-hell'] = {opts: {w: 1280, h: 860, theme: 'light'}, lokal: {v: 2, modus: 'hell', thema: 'pink', bewegung: false, t: 5}};
for (const n of ['desk-dunkel', 'desk-hell', 'handy-dunkel', 'handy-hell']) LAEUFE[n + '-bewegt'] = {opts: LAEUFE[n].opts, lokal: {...LAEUFE[n].lokal, bewegung: true}, bewegt: true};
// Bild anhalten: das eigene Teil bei seinem Anteil t, das ganze Bild ganz rechts oder ganz links
const anhalten = (p, t, zug) => p.evaluate(([t, zug]) => {
  let n = 0;
  for (const a of document.getElementById('hg').getAnimations({subtree: true})) {
    if (a.constructor.name !== 'CSSAnimation') { a.finish(); continue; }
    const teil = a.effect.target.parentElement.matches('.hg-x');
    a.pause();
    a.currentTime = a.effect.getTiming().duration * (teil ? t : /zug/.test(a.animationName) ? zug : 0);
    if (teil) n++;
  }
  return n;
}, [t, zug]);

async function lauf(name) {
  const {opts, lokal, bewegt} = LAEUFE[name], s = await seite({...opts, hash: '#fonds', warte: 1200}, {lokal}), p = s.page;
  await p.addStyleTag({content: '.ohnetext :is(#aktstand,#inhalt .view *){color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important}.ohnetext #inhalt .view :is(svg,img,.logo){visibility:hidden!important}'});
  await p.evaluate(() => window.anlageStand('2026-12-28T09:33:00+01:00'));
  const schlecht = [];
  let n = 0, min = {k: 99}, probe = 0;
  for (const [v, hash] of /^(desk|handy)-(dunkel|hell)$/.test(name) ? [...SEK, ...FARBEN] : SEK) {
    await p.evaluate(h => { location.hash = h; }, hash);
    await p.waitForTimeout(bewegt ? 1000 : 200);
    for (const [y, t, zug] of bewegt ? [[0, .27, .25], [0, .36, .75], [0, .48, .25]] : [[0], [50], [330]]) {
      if (bewegt && await anhalten(p, t, zug) !== 1) schlecht.push(v + ' bewegt sich nicht');
      const L = await pruefe(p, v, y);
      n += L.length;
      for (const x of L) { if (x.k < min.k) min = {...x, wo: `${hash}@${bewegt ? t : y}`}; if (x.k < x.min) schlecht.push(`${hash}@${bewegt ? t : y} „${x.t}“ ${x.k}`); }
    }
    // Gegenprobe: ohne Schleier fällt dieselbe Messung durch (sonst würde sie nichts messen)
    if (name === 'desk-dunkel' && v === 'anleihen') {
      await p.addStyleTag({content: '.hg-schleier{visibility:hidden}'}).then(async h => { probe = (await pruefe(p, v, 0)).filter(x => x.k < x.min).length; await h.evaluate(e => e.remove()); });
      ok('gegenprobe_ohne_schleier', probe > 0, 'die Messung findet nichts');
    }
  }
  ok('lesbar_' + name, n > 100 && schlecht.length === 0, `${n} Texte, ${schlecht.length} zu schwach: ${schlecht.slice(0, 14).join(' | ')}`);
  console.log(`   ${name}: ${n} Texte, kleinster Kontrast ${min.k} („${min.t}“, ${min.wo})`);
  await s.zu(name);
}
(async () => {
  const L = process.env.NUR === 'alles' ? Object.keys(LAEUFE) : (process.env.NUR || 'desk-dunkel,desk-hell,breit-dunkel,handy-dunkel,handy-hell,tablet-hell,desk-pink-hell,desk-hell-bewegt,handy-dunkel-bewegt,handy-hell-bewegt').split(',');
  const los = async () => { while (L.length) await lauf(L.shift()); };
  await Promise.all([los(), los(), los()]);
  ende();
})();
