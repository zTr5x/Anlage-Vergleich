/* Anlage-Vergleich: Bilder der Vergleiche, der Flug in sie hinein und das Bild als ruhiger Hintergrund.
   Jeder Vergleich hat ein eigenes, gezeichnetes Bild (SVG, keine Fotos): unten rechts auf seiner farbigen Kachel der
   Startseite und groß im Hintergrund seiner Seite. Dort ist es dasselbe Bild, nach links ruhig weitergezeichnet. */
(() => {
'use strict';
// Bereich → Kachel-Klasse auf der Startseite und Ansicht (#v-…); auch: weitere Ansichten mit demselben Bild
const SEK = {
  fonds: {kachel: 't-fonds', view: 'fonds'},
  aktien: {kachel: 't-ak', view: 'aktien'},
  tagesgeld: {kachel: 't-tg', view: 'tagesgeld'},
  festgeld: {kachel: 't-fg', view: 'festgeld'},
  anleihen: {kachel: 't-an', view: 'anleihen'},
  edelmetalle: {kachel: 't-em', view: 'edelmetalle'},
  krypto: {kachel: 't-kr', view: 'krypto'},
  aa: {kachel: 't-aa', view: 'aa'},
  bauspar: {kachel: 't-bsv', view: 'bauspar'},
  rente: {kachel: 't-rt', view: 'rente'},
  vorsorge: {kachel: 't-av', view: 'vorsorge'},
  versicherungen: {kachel: 't-vs', view: 'versicherungen', auch: ['rv', 'lv', 'rlv', 'bu']},
  darlehen: {kachel: 't-dl', view: 'darlehen'},
};
const NUR_KACHEL = {vergleich: 't-vg'};  // Kachel mit Bild, aber ohne Flug und ohne Hintergrund
// Bereiche, deren Bild es in mehreren Farben gibt: Attribut, das am Bereich steht (edelmetall.js, krypto.js) und mit an das Bild kommt
const VARIANTE = {edelmetalle: 'metall', krypto: 'krypto'};

const sekZu = v => Object.keys(SEK).find(k => SEK[k].view === v || SEK[k].auch?.includes(v)) || null;

/* ---------- Zeichenhilfen ---------- */
const R = n => Math.round(n * 10) / 10;
// fester Startwert: jedes Bild sieht bei jedem Laden gleich aus
const zufall = s => () => (s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296;
const klemm = (v, a, b) => Math.max(a, Math.min(b, v));
// glatte Linie durch alle Punkte (Catmull-Rom als kubische Bézier-Stücke)
function glatt(P) {
  let d = `M${R(P[0][0])} ${R(P[0][1])}`;
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i - 1] || P[i], b = P[i], c = P[i + 1], e = P[i + 2] || c;
    d += `C${R(b[0] + (c[0] - a[0]) / 6)} ${R(b[1] + (c[1] - a[1]) / 6)} ${R(c[0] - (e[0] - b[0]) / 6)} ${R(c[1] - (e[1] - b[1]) / 6)} ${R(c[0])} ${R(c[1])}`;
  }
  return d;
}
const funkeln = (x, y, s, o = .9, farbe = 'currentColor') => {
  const [a, b] = [R(x), R(y)];
  return `<path d="M${a} ${R(y - s)}Q${a} ${b} ${R(x + s)} ${b}Q${a} ${b} ${a} ${R(y + s)}Q${a} ${b} ${R(x - s)} ${b}Q${a} ${b} ${a} ${R(y - s)}Z" fill="${farbe}" opacity="${o}"/>`;
};
// Glanzlicht: kleiner weißer Stern in einem weichen Schein, ganz auf dem Motiv (am Rand sähe es auf hellem Grund aus wie ein fehlendes Stück)
const blitz = (g, x, y, r) => `<circle cx="${R(x)}" cy="${R(y)}" r="${R(r * 1.9)}" fill="url(#${g('bl')})"/>` + funkeln(x, y, r, 1, '#fff');
const schein = g => `<radialGradient id="${g('bl')}"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".45" stop-color="#fff" stop-opacity=".3"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>`;
const welle = (x, y, r) => `<circle cx="${R(x)}" cy="${R(y)}" r="${r}" fill="none" stroke="currentColor" stroke-width="1.8"/>`;
const schatten = (cx, cy, rx, ry, o = .22) => `<ellipse cx="${R(cx)}" cy="${R(cy)}" rx="${rx}" ry="${ry}" fill="#000" opacity="${o}"/>`;
const glanz = (g, farbe = 'currentColor', o = .5) =>
  `<radialGradient id="${g('gl')}"><stop offset="0" stop-color="${farbe}" stop-opacity="${o}"/><stop offset="1" stop-color="${farbe}" stop-opacity="0"/></radialGradient>`;
const auslauf = (g, y, o = .1) => `<linearGradient id="${g('hu')}" gradientUnits="userSpaceOnUse" x1="0" y1="${y}" x2="0" y2="220"><stop offset="0" stop-color="currentColor" stop-opacity="${o}"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient>`;
const leuchten = (g, cx, cy, r) => `<circle cx="${R(cx)}" cy="${R(cy)}" r="${R(Math.min(r, cy - 1))}" fill="url(#${g('gl')})"/>`;
const deckung = (x, ox, i) => R(ox > 0 ? klemm(.22 + .7 * x / ox, .22, .92) : klemm(.85 - i * .12, .3, .85));
// Münze von schräg oben: Oberseite um (cx, y), Rand d hoch
function muenze(cx, y, rx, ry, d, farbe = 'currentColor') {
  const l = R(cx - rx);
  return `<path d="M${l} ${R(y)}v${d}a${rx} ${ry} 0 0 0 ${R(2 * rx)} 0v${-d}Z" fill="${farbe}" fill-opacity=".52"/>` +
    `<path d="M${l} ${R(y + d)}a${rx} ${ry} 0 0 0 ${R(2 * rx)} 0" fill="none" style="stroke:var(--kf,${farbe})" stroke-width="1.3"/>` +
    `<ellipse cx="${R(cx)}" cy="${R(y)}" rx="${rx}" ry="${ry}" fill="${farbe}" fill-opacity=".92"/>` +
    `<ellipse cx="${R(cx)}" cy="${R(y)}" rx="${R(rx * .72)}" ry="${R(ry * .68)}" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="1.2"/>`;
}
function stapel(cx, boden, n, {rx = 24, ry = 7.5, d = 8.5, farbe, o = 1} = {}) {
  let s = '';
  for (let i = 0; i < n; i++) s += muenze(cx, boden - d - i * d, rx, ry, d, farbe);
  return o < 1 ? `<g opacity="${o}">${s}</g>` : s;
}
function pfeilspitze(a, b, lang = 11, breit = 6) { // Spitze am Punkt b, Richtung von a nach b
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l;
  const t = [b[0] + ux * 6, b[1] + uy * 6];
  return `M${R(t[0])} ${R(t[1])}L${R(t[0] - ux * lang - uy * breit)} ${R(t[1] - uy * lang + ux * breit)}L${R(t[0] - ux * lang + uy * breit)} ${R(t[1] - uy * lang - ux * breit)}Z`;
}
const rosette = (cx, cy, ro, ri, n) => {
  let d = '';
  for (let i = 0; i < 2 * n; i++) {
    const r = i % 2 ? ri : ro, w = Math.PI * i / n - Math.PI / 2;
    d += (i ? 'L' : 'M') + R(cx + r * Math.cos(w)) + ' ' + R(cy + r * Math.sin(w));
  }
  return d + 'Z';
};
// Flaggen der Euro-Staaten ohne Wappen, 28 × 18, leicht wehend
const WELLE = 'M0 0Q7 -2.4 14 0T28 0V18Q21 20.4 14 18T0 18Z';
const FLAGGE = {
  DE: ['h', '#000', '#dd0000', '#ffce00'], FR: ['v', '#0055a4', '#fff', '#ef4135'], IT: ['v', '#009246', '#fff', '#ce2b37'],
  ES: ['h121', '#aa151b', '#f1bf00', '#aa151b'], NL: ['h', '#ae1c28', '#fff', '#21468b'], BE: ['v', '#000', '#fae042', '#ed2939'],
  AT: ['h', '#c8102e', '#fff', '#c8102e'], IE: ['v', '#169b62', '#fff', '#ff883e'], LU: ['h', '#ea141d', '#fff', '#51adda'],
  EE: ['h', '#0072ce', '#000', '#fff'], LV: ['h212', '#9e3039', '#fff', '#9e3039'], LT: ['h', '#fdb913', '#006a44', '#c1272d'],
  FI: ['kreuz', '#fff', '#002f6c'], GR: ['gr', '#0d5eaf', '#fff'],
};
function flagge(code, x, y, g) {
  const [art, a, b, c] = FLAGGE[code];
  let s;
  if (art === 'v') s = [a, b, c].map((f, i) => `<rect x="${R(i * 28 / 3)}" y="-3" width="${R(28 / 3 + .4)}" height="24" fill="${f}"/>`).join('');
  else if (art === 'kreuz') s = `<rect x="0" y="-3" width="28" height="24" fill="${a}"/><rect x="8" y="-3" width="5" height="24" fill="${b}"/><rect x="0" y="6.5" width="28" height="5" fill="${b}"/>`;
  else if (art === 'gr') {
    s = `<rect x="0" y="-3" width="28" height="24" fill="${a}"/>`;
    for (let i = 1; i < 9; i += 2) s += `<rect x="0" y="${R(i * 2)}" width="28" height="2" fill="${b}"/>`;
    s += `<rect x="0" y="-3" width="10" height="13" fill="${a}"/><rect x="4" y="-3" width="2" height="13" fill="${b}"/><rect x="0" y="4" width="10" height="2" fill="${b}"/>`;
  } else {
    const t = art === 'h121' ? [4.5, 13.5] : art === 'h212' ? [7.2, 10.8] : [6, 12];
    s = `<rect x="0" y="-3" width="28" height="${t[0] + 3.4}" fill="${a}"/><rect x="0" y="${t[0]}" width="28" height="${R(t[1] - t[0] + .4)}" fill="${b}"/><rect x="0" y="${t[1]}" width="28" height="${R(21 - t[1])}" fill="${c}"/>`;
  }
  return `<g transform="translate(${R(x)} ${R(y)})"><g clip-path="url(#${g('fw')})">${s}</g><path d="${WELLE}" fill="none" stroke="currentColor" stroke-opacity=".4" stroke-width=".9"/></g>`;
}
const fahne = (code, x, oben, boden, g, o = 1) =>
  `<g opacity="${o}"><path d="M${R(x)} ${R(oben - 3)}V${boden}" stroke="currentColor" stroke-opacity=".6" stroke-width="1.8" stroke-linecap="round"/>` +
  `<circle cx="${R(x)}" cy="${R(oben - 4)}" r="1.9" fill="currentColor" opacity=".8"/>${flagge(code, x + 1, oben, g)}</g>`;
function haus(x, boden, w, h, o) {
  return `<g opacity="${o}"><rect x="${R(x)}" y="${R(boden - h)}" width="${R(w)}" height="${R(h)}" fill="currentColor" fill-opacity=".12" stroke="currentColor" stroke-opacity=".35" stroke-width="1.2"/>` +
    `<path d="M${R(x - 3)} ${R(boden - h)}L${R(x + w / 2)} ${R(boden - h - w * .45)}L${R(x + w + 3)} ${R(boden - h)}Z" fill="currentColor" fill-opacity=".22" stroke="currentColor" stroke-opacity=".35" stroke-width="1.2" stroke-linejoin="round"/>` +
    `<rect x="${R(x + w * .34)}" y="${R(boden - h * .7)}" width="${R(w * .3)}" height="${R(h * .3)}" rx="1" fill="currentColor" fill-opacity=".5"/></g>`;
}
const baum = (x, r, o, boden = 206) =>
  `<g opacity="${o}"><path d="M${R(x)} ${boden}V${R(boden - r * 1.7)}" stroke="currentColor" stroke-opacity=".7" stroke-width="2.4" stroke-linecap="round"/>` +
  `<circle cx="${R(x)}" cy="${R(boden - r * 2.25)}" r="${R(r)}" fill="currentColor" fill-opacity=".2" stroke="currentColor" stroke-opacity=".55" stroke-width="1.4"/></g>`;

// Edelmetalle: Farben der Barren je Metall. v Vorderseite, s Seite, t Oberseite (jeweils Verlauf), k Kante, l Licht; m die stehende Münze
// (Mitte, Rand, Kante, Stern) – vor dem Gold liegt eine silberne, sonst ist sie aus dem Metall selbst.
const METALL = {
  gold: {v: ['#fbe08a', '#d49b18'], s: ['#b98410', '#8a5e0a'], t: ['#fff7d6', '#ffd56e'], k: '#5c3d04', l: '#ffe7a3', m: ['#c9d1d8', '#97a2ad', '#6f7a84', '#7d8790']},
  silber: {v: ['#eef2f5', '#a1abb5'], s: ['#828d97', '#5a646e'], t: ['#ffffff', '#d3dae0'], k: '#3b444d', l: '#e4ebf2', m: ['#c9d1d8', '#97a2ad', '#6f7a84', '#7d8790']},
  platin: {v: ['#dde9ee', '#88a6b1'], s: ['#688592', '#435d68'], t: ['#f9fdfe', '#bfd3dc'], k: '#263f49', l: '#d2e6ee', m: ['#c3d6dd', '#8ca8b3', '#5f7d89', '#6d8b97']},
  palladium: {v: ['#f1e4e0', '#b39d97'], s: ['#907a74', '#66524d'], t: ['#fffbf9', '#dccac5'], k: '#443430', l: '#f2e3de', m: ['#dccdc8', '#af9c96', '#88746e', '#96827c']},
};
// Kryptowährungen: Farben der Münze, [Licht, Fläche, Rand]
const KRYPTO = {
  btc: ['#ffcf87', '#f7931a', '#b45a00'], eth: ['#b4c2ff', '#627eea', '#3b4fae'], sol: ['#d6b3ff', '#9945ff', '#5f20bd'], xrp: ['#a9bac9', '#5c7085', '#324152'],
  ada: ['#96b5ff', '#2b5fe0', '#12389a'], ltc: ['#b3d3ee', '#4684a8', '#24566f'], dot: ['#ffa9d8', '#e6007a', '#94004f'],
  trx: ['#ffb1ab', '#e5202f', '#93101b'], uni: ['#ffb8d8', '#f5358c', '#ab0057'], algo: ['#cfcfcf', '#7a7a7a', '#3c3c3c'],
};

/* ---------- Die Bilder ----------
   Jedes Bild: viewBox 0 0 W 220, das Motiv in den rechten 360 Einheiten (ab ox = W − 360), links davon ruhiger
   weitergezeichnet. fx/fy: Brennpunkt, in den der Flug hineinführt. Ebenen: zb hinten, zl Licht, zm Motiv, zf vorn.
   zx: das Teil mit der eigenen kleinen Bewegung im Hintergrund, [Art, Mittelpunkt x, y, Zeichnung]; Rad und Rauch
   (dreh, rauch) gehören auch stehend zum Bild, Welle, fallende Münze und Blitzen (puls, muenze, blitz) nicht. */
const ZEICHNE = {
  fonds(W, g) { // Chart-Landschaft: steigende Linie bis zu einem hellen Punkt
    const ox = W - 360, z = zufall(11), fx = ox + 318, fy = 56;
    const P = [[0, 204], [26, 198], [48, 201], [72, 186], [96, 189], [120, 170], [144, 173], [166, 150], [188, 156], [210, 131],
      [232, 136], [256, 108], [278, 112], [298, 82], [318, 56]].map(([x, y]) => [ox + x, y]);
    // im Hintergrund läuft die Linie nach links flach weiter: hinter dem Text bleibt es ruhig
    for (let x = ox - 26, i = 1; ox > 0 && x > -40; x -= 26, i++) P.unshift([x, R(klemm(204 + 4 * Math.sin(i / 2.3) + (z() - .5) * 6, 194, 212))]);
    const linie = glatt(P);
    const B = [];
    for (let x = -20; x <= W + 40; x += 30) B.push([x, R(178 - 30 * x / W + 10 * Math.sin(x / 61) + 6 * Math.sin(x / 23 + 1))]);
    let gitter = '';
    for (const y of [62, 102, 142, 182]) gitter += `<path d="M0 ${y}H${W + 40}"/>`;
    return {fx, fy,
      defs: glanz(g, 'currentColor', .55) + auslauf(g, 140) +
        `<linearGradient id="${g('li')}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${ox + 60}" y2="0"><stop offset="0" stop-color="currentColor" stop-opacity="${ox > 0 ? .3 : 1}"/><stop offset="1" stop-color="currentColor"/></linearGradient>` +
        `<linearGradient id="${g('fl')}" gradientUnits="userSpaceOnUse" x1="0" y1="50" x2="0" y2="220"><stop offset="0" stop-color="currentColor" stop-opacity=".42"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient>`,
      zb: `<g fill="none" stroke="currentColor" stroke-opacity=".1">${gitter}</g>` +
        `<path d="${glatt(B)}L${W + 40} 220L-20 220Z" fill="url(#${g('hu')})"/>`,
      zl: leuchten(g, fx, fy, 86),
      zm: `<path d="${linie}L${R(P[P.length - 1][0])} 220L${R(P[0][0])} 220Z" fill="url(#${g('fl')})"/>` +
        `<path d="${linie}" fill="none" stroke="url(#${g('li')})" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>` +
        [P.length - 13, P.length - 9, P.length - 5].filter(i => i > 0).map(i => `<circle cx="${R(P[i][0])}" cy="${R(P[i][1])}" r="2.8" fill="currentColor" opacity=".8"/>`).join(''),
      zf: `<circle cx="${fx}" cy="${fy}" r="22" fill="none" stroke="currentColor" stroke-opacity=".22" stroke-width="1.2"/>` +
        `<circle cx="${fx}" cy="${fy}" r="12.5" fill="none" stroke="currentColor" stroke-opacity=".55" stroke-width="1.6"/>` +
        `<circle cx="${fx}" cy="${fy}" r="6.5" fill="currentColor"/>` +
        funkeln(ox + 292, 30, 6, .85) + funkeln(ox + 346, 84, 4, .7) + funkeln(ox + 266, 66, 3, .55),
      zx: ['puls', fx, fy, welle(fx, fy, 12)],
    };
  },
  aktien(W, g) { // Kerzen-Chart, grün und rot, die letzte Kerze leuchtet
    const ox = W - 360, z = zufall(23), st = 31.33;
    const K = [[196, 184, 178, 202], [184, 190, 180, 196], [190, 168, 162, 194], [168, 160, 150, 172], [160, 172, 156, 178],
      [172, 140, 134, 176], [140, 128, 118, 146], [128, 138, 122, 144], [138, 100, 94, 142], [100, 64, 52, 104]].map((k, i) => [ox + 40 + i * st, ...k]);
    // im Hintergrund nach links weiter, klein und flach am unteren Rand
    for (let x = ox + 40 - st, c = 196; ox > 0 && x > -20; x -= st) {
      const o = R(klemm(c + (z() - .46) * 15, 186, 211));
      K.unshift([x, o, c, R(Math.min(o, c) - 2 - z() * 5), R(Math.min(218, Math.max(o, c) + 2 + z() * 5))]);
      c = o;
    }
    const kerze = ([x, o, cl, h, l]) => {
      const op = ox > 0 && x < ox + 39 ? R(Math.max(.35, deckung(x, ox, 0))) : 1;
      return `<g class="k-${cl <= o ? 'auf' : 'ab'}"${op < 1 ? ` opacity="${op}"` : ''}><path d="M${R(x)} ${h}V${l}" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>` +
        `<rect x="${R(x - 7)}" y="${Math.min(o, cl)}" width="14" height="${R(Math.max(2.5, Math.abs(o - cl)))}" rx="2.5" fill="currentColor"/></g>`;
    };
    const S = K.map((k, i) => {
      const t = K.slice(Math.max(0, i - 2), i + 1);
      return [k[0], R(t.reduce((s, x) => s + x[2], 0) / t.length)];
    });
    const fx = ox + 40 + 9 * st, fy = K[K.length - 1][3];
    let gitter = '';
    for (const y of [62, 102, 142, 182]) gitter += `<path d="M0 ${y}H${W + 40}"/>`;
    return {fx, fy,
      defs: glanz(g, 'currentColor', .5),
      zb: `<g fill="none" stroke="currentColor" stroke-opacity=".1">${gitter}</g>`,
      zl: leuchten(g, fx, 70, 78),
      zm: K.map(kerze).join('') +
        `<path d="${glatt(S)}" fill="none" stroke="currentColor" stroke-opacity=".5" stroke-width="1.8" stroke-linecap="round"/>`,
      zf: `<circle cx="${R(fx)}" cy="${fy}" r="10" fill="none" stroke="currentColor" stroke-opacity=".5" stroke-width="1.4"/>` +
        `<circle cx="${R(fx)}" cy="${fy}" r="4.5" fill="currentColor"/>` + funkeln(ox + 300, 34, 5.5, .85) + funkeln(ox + 346, 74, 3.5, .7),
      zx: ['puls', fx, fy, welle(fx, fy, 10)],
    };
  },
  tagesgeld(W, g) { // Münzstapel, die wachsen
    const ox = W - 360, z = zufall(5);
    let links = '';
    for (let x = ox + 136, i = 0; ox > 0 && x > -20; x -= 56, i++) {
      const n = klemm(Math.round(1 + 2 * Math.pow(klemm(x / (ox + 136), 0, 1), 1.4) + (z() - .5) * .8), 1, 3);
      links += stapel(x, 206, n, {rx: 20, ry: 6.3, d: 7.2, o: deckung(x, ox, i)});
    }
    const a = [ox + 240, 116], b = [ox + 282, 106];
    return {fx: ox + 312, fy: 121,
      defs: glanz(g, 'currentColor', .5),
      zb: links + schatten(ox + 250, 207, 124, 8),
      zl: leuchten(g, ox + 312, 118, 84),
      zm: stapel(ox + 192, 206, 3) + stapel(ox + 250, 206, 6) + stapel(ox + 312, 206, 10) +
        `<path d="M${ox + 150} 176C${ox + 196} 136 ${a[0]} ${a[1]} ${b[0]} ${b[1]}" fill="none" stroke="currentColor" stroke-opacity=".85" stroke-width="2.6" stroke-linecap="round"/>` +
        `<path d="${pfeilspitze(a, b)}" fill="currentColor" opacity=".85"/>`,
      zf: funkeln(ox + 340, 100, 6) + funkeln(ox + 290, 90, 3.5, .7) + funkeln(ox + 352, 136, 3, .6),
      zx: ['muenze', ox + 312, 112.5, muenze(ox + 312, 112.5, 24, 7.5, 8.5)],
    };
  },
  festgeld(W, g) { // Tresor mit Rad, daneben eine Wand aus Schließfächern
    const ox = W - 360, tx = ox + 196, ty = 56, tw = 150, th = 148, cx = tx + 72, cy = ty + 76;
    let wand = '';
    for (let x = tx - 58, i = 0; ox > 0 && x > -50; x -= 52, i++) {
      let s = '';
      for (let y = 72; y < 200; y += 33) s += `<rect x="${x}" y="${y}" width="46" height="27" rx="4" fill="currentColor" fill-opacity=".07" stroke="currentColor" stroke-opacity=".32" stroke-width="1.2"/>` +
        `<circle cx="${x + 38}" cy="${y + 13.5}" r="2.6" fill="currentColor" fill-opacity=".55"/><rect x="${x + 8}" y="${y + 10}" width="16" height="7" rx="1.5" fill="none" stroke="currentColor" stroke-opacity=".35"/>`;
      wand += `<g opacity="${R(deckung(x, ox, i) * .6)}">${s}</g>`;
    }
    let speichen = '', griffe = '';
    for (const w of [45, 135, 225, 315]) {
      const c = Math.cos(w * Math.PI / 180), s = Math.sin(w * Math.PI / 180);
      speichen += `M${R(cx + c * 9)} ${R(cy + s * 9)}L${R(cx + c * 46)} ${R(cy + s * 46)}`;
      griffe += `<circle cx="${R(cx + c * 48)}" cy="${R(cy + s * 48)}" r="4.8"/>`;
    }
    return {fx: cx, fy: cy,
      defs: glanz(g, 'currentColor', .45),
      zb: wand + schatten(tx + tw / 2, 208, 90, 6),
      zl: leuchten(g, cx, cy, 92),
      zm: `<rect x="${tx}" y="${ty}" width="${tw}" height="${th}" rx="16" fill="currentColor" fill-opacity=".14" stroke="currentColor" stroke-opacity=".8" stroke-width="2.4"/>` +
        `<rect x="${tx + 12}" y="${ty + 12}" width="${tw - 24}" height="${th - 24}" rx="11" fill="currentColor" fill-opacity=".07" stroke="currentColor" stroke-opacity=".5" stroke-width="1.6"/>` +
        `<g fill="currentColor" opacity=".72">${[-36, -6, 24].map(d => `<rect x="${tx + 5}" y="${cy + d}" width="11" height="8" rx="2"/>`).join('')}` +
        `<rect x="${tx + tw - 4}" y="${ty + 26}" width="8" height="18" rx="2"/><rect x="${tx + tw - 4}" y="${ty + th - 44}" width="8" height="18" rx="2"/>` +
        `<rect x="${tx + 14}" y="${ty + th}" width="20" height="6" rx="2"/><rect x="${tx + tw - 34}" y="${ty + th}" width="20" height="6" rx="2"/></g>` +
        `<circle cx="${tx + tw - 32}" cy="${ty + 30}" r="8" fill="none" stroke="currentColor" stroke-opacity=".7" stroke-width="1.6"/><path d="M${tx + tw - 32} ${ty + 30}V${ty + 24}" stroke="currentColor" stroke-opacity=".7" stroke-width="1.6" stroke-linecap="round"/>`,
      zf: funkeln(ox + 342, 46, 6) + funkeln(ox + 320, 30, 3.5, .7) + funkeln(tx + 20, ty + 22, 3, .6),
      zx: ['dreh', cx, cy, `<circle cx="${cx}" cy="${cy}" r="36" fill="none" stroke="currentColor" stroke-opacity=".9" stroke-width="3.4"/>` +
        `<circle cx="${cx}" cy="${cy}" r="27" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-width="1.2"/>` +
        `<path d="${speichen}" stroke="currentColor" stroke-opacity=".9" stroke-width="3.4" stroke-linecap="round"/>` +
        `<g fill="currentColor">${griffe}</g><circle cx="${cx}" cy="${cy}" r="9" fill="currentColor"/>`],
    };
  },
  anleihen(W, g) { // Urkunde mit Siegel und Zinsscheinen, dahinter Flaggen der Euro-Staaten
    const ox = W - 360, z = zufall(13), cx = ox + 262;
    const REIHE = ['ES', 'NL', 'BE', 'AT', 'IE', 'FI', 'LU', 'EE', 'LV', 'LT', 'GR', 'FR', 'IT', 'DE'];
    let links = '';
    for (let x = ox + 168, i = 0; ox > 0 && x > -30; x -= 44, i++) links += fahne(REIHE[i % REIHE.length], x, R(30 + z() * 24), 206, g, deckung(x, ox, i));
    let scheine = '';
    for (let i = 0; i < 4; i++) scheine += `<rect x="${R(ox + 207 + i * 28.5)}" y="176" width="24" height="22" rx="2" fill="currentColor" fill-opacity=".06" stroke="currentColor" stroke-opacity=".5"/>` +
      `<circle cx="${R(ox + 219 + i * 28.5)}" cy="187" r="3.2" fill="currentColor" fill-opacity=".45"/>`;
    return {fx: cx, fy: 132,
      defs: glanz(g, 'currentColor', .45) + `<clipPath id="${g('fw')}"><path d="${WELLE}"/></clipPath>`,
      zb: `<path d="M0 206H${W + 40}" stroke="currentColor" stroke-opacity=".22"/>` + links + schatten(cx, 209, 80, 6),
      zl: leuchten(g, cx, 128, 86),
      zm: fahne('DE', ox + 214, 28, 90, g) + fahne('FR', ox + 262, 34, 90, g) + fahne('IT', ox + 310, 24, 90, g) +
        `<g transform="rotate(-4 ${cx} 134)">` +
        `<rect x="${ox + 196}" y="64" width="132" height="142" rx="6" fill="currentColor" fill-opacity=".1" stroke="currentColor" stroke-opacity=".8" stroke-width="2"/>` +
        `<rect x="${ox + 204}" y="72" width="116" height="126" rx="3" fill="none" stroke="currentColor" stroke-opacity=".5" stroke-width="1.6" stroke-dasharray=".1 3.6" stroke-linecap="round"/>` +
        `<rect x="${ox + 226}" y="84" width="72" height="7" rx="3.5" fill="currentColor" fill-opacity=".75"/>` +
        `<rect x="${ox + 216}" y="99" width="92" height="4" rx="2" fill="currentColor" fill-opacity=".35"/><rect x="${ox + 228}" y="108" width="68" height="4" rx="2" fill="currentColor" fill-opacity=".35"/>` +
        `<path d="M${cx - 8} 144L${cx - 13} 164L${cx - 7} 160L${cx - 3} 166L${cx} 146ZM${cx + 8} 144L${cx + 13} 164L${cx + 7} 160L${cx + 3} 166L${cx} 146Z" fill="currentColor" fill-opacity=".65"/>` +
        `<path d="${rosette(cx, 132, 19, 16, 16)}" fill="currentColor" fill-opacity=".92"/>` +
        `<circle cx="${cx}" cy="132" r="11" fill="none" style="stroke:var(--kf,#fff)" stroke-opacity=".6" stroke-width="1.3"/>` +
        `<path d="M${ox + 204} 170H${ox + 320}" stroke="currentColor" stroke-opacity=".55" stroke-dasharray="3 3"/>${scheine}</g>`,
      zf: funkeln(ox + 296, 116, 5.5) + funkeln(ox + 230, 148, 3.2, .7) + funkeln(ox + 346, 62, 3.5, .7),
      zx: ['puls', cx, 132, welle(cx, 132, 19)],
    };
  },
  edelmetalle(W, g, metall) { // Barren als Pyramide, davor eine Münze
    const ox = W - 360, z = zufall(19), F = METALL[metall] || METALL.gold;
    const barren = (x, y, o = 1, k = 1) => {
      const w = 80 * k, h = 24 * k, i = 8 * k, dx = 11 * k, dy = 10 * k;
      const P = (...p) => 'M' + p.map(([a, b]) => R(a) + ' ' + R(b)).join('L') + 'Z';
      return `<g opacity="${o}" stroke="${F.k}" stroke-opacity=".55" stroke-width="1" stroke-linejoin="round">` +
        `<path d="${P([x, y], [x + w, y], [x + w - i, y - h], [x + i, y - h])}" fill="url(#${g('gv')})"/>` +
        `<path d="${P([x + w, y], [x + w + dx, y - dy], [x + w - i + dx, y - h - dy], [x + w - i, y - h])}" fill="url(#${g('gs')})"/>` +
        `<path d="${P([x + i, y - h], [x + w - i, y - h], [x + w - i + dx, y - h - dy], [x + i + dx, y - h - dy])}" fill="url(#${g('gt')})"/>` +
        `<path d="${P([x + i + 14 * k, y - h - 3 * k], [x + w - i - 10 * k, y - h - 3 * k], [x + w - i - 6 * k, y - h - 7 * k], [x + i + 18 * k, y - h - 7 * k])}" fill="none" stroke-opacity=".35"/></g>`;
    };
    const stehend = (cx, cy, r, o = 1) => `<g opacity="${o}"><circle cx="${R(cx)}" cy="${R(cy)}" r="${r}" fill="url(#${g('mu')})" stroke="${F.m[2]}" stroke-opacity=".7"/>` +
      `<circle cx="${R(cx)}" cy="${R(cy)}" r="${R(r * .77)}" fill="none" stroke="${F.m[2]}" stroke-opacity=".5"/>` +
      `<path d="${rosette(cx, cy, r * .33, r * .14, 5)}" fill="${F.m[3]}" fill-opacity=".6"/></g>`;
    const liegend = (cx, cy, rx, o = 1) => `<ellipse cx="${R(cx)}" cy="${R(cy)}" rx="${rx}" ry="${R(rx * .3)}" fill="url(#${g('gv')})" stroke="${F.k}" stroke-opacity=".5" opacity="${o}"/>`;
    const verlauf = (id, [a, b], ziel = 'x2="0" y2="1"') => `<linearGradient id="${g(id)}" x1="0" y1="0" ${ziel}><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
    let links = '';
    for (let x = ox + 128, i = 0; ox > 0 && x > -30; x -= 46, i++) {
      const o = deckung(x, ox, i), r = z();
      links += r < .4 ? liegend(x, 205, 14, o) : r < .75 ? stehend(x, 193, 12, o) : barren(x - 24, 206, o, .6);
    }
    return {fx: ox + 270, fy: 147,
      defs: glanz(g, F.l, .62) + schein(g) + verlauf('gv', F.v) + verlauf('gs', F.s) + verlauf('gt', F.t, 'x2="1" y2="1"') +
        `<radialGradient id="${g('mu')}" cx=".38" cy=".34" r=".75"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="${F.m[0]}"/><stop offset="1" stop-color="${F.m[1]}"/></radialGradient>`,
      zb: schatten(ox + 262, 207, 104, 7, .28) + links,
      zl: leuchten(g, ox + 268, 150, 98),
      zm: barren(ox + 178, 204) + barren(ox + 262, 204) + barren(ox + 224, 176) + stehend(ox + 166, 186, 20) + liegend(ox + 318, 208, 17),
      zf: funkeln(ox + 300, 134, 7, .95) + funkeln(ox + 246, 154, 4, .8) + funkeln(ox + 340, 174, 3.5, .7) + funkeln(ox + 184, 166, 3, .6),
      zx: ['blitz', ox + 282, 153, blitz(g, ox + 282, 153, 10)],
    };
  },
  krypto(W, g, coin) { // Kette aus Blöcken, davor eine große Münze mit dem Zeichen der Währung (krypto.js)
    const ox = W - 360, [licht, flaeche, rand] = KRYPTO[coin] || KRYPTO.btc, form = window.anlage?.krForm?.(coin) || '';
    const cx = ox + 246, cy = 138, r = 64, dick = 11;
    // Würfel um seine vordere Ecke (x, y)
    const block = (x, y, s, o = 1) => {
      const a = R(s * .866), h = R(s / 2), ecke = `M${R(x)} ${R(y)}`;
      return `<g opacity="${o}" fill="currentColor" stroke="currentColor" stroke-opacity=".85" stroke-width="1.6" stroke-linejoin="round"><path d="${ecke}l${-a} ${-h}v${s}l${a} ${h}Z" fill-opacity=".34"/>` +
        `<path d="${ecke}l${a} ${-h}v${s}l${-a} ${h}Z" fill-opacity=".16"/><path d="${ecke}l${-a} ${-h}l${a} ${-h}l${a} ${h}Z" fill-opacity=".6"/></g>`;
    };
    const glied = (x1, y1, x2, y2, o = 1) => { // Kettenglied zwischen zwei Würfeln
      const l = Math.hypot(x2 - x1, y2 - y1);
      return `<rect x="${R(-l / 2)}" y="-4.5" width="${R(l)}" height="9" rx="4.5" transform="translate(${R((x1 + x2) / 2)} ${R((y1 + y2) / 2)}) rotate(${R(Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI)})" fill="none" stroke="currentColor" stroke-opacity=".7" stroke-width="2.4" opacity="${o}"/>`;
    };
    let links = '', vx = ox + 142, vy = 176;
    for (let x = ox + 84, i = 0; ox > 0 && x > -30; x -= 58, i++) {
      const o = deckung(x, ox, i), y = 180 + Math.sin(x / 41) * 9;
      links += glied(x + 11, y + 4, vx - (i ? 11 : 15), vy + 4, o) + block(x, y, 17, o);
      vx = x; vy = y;
    }
    const zeichen = (dx, dy, farbe) => `<g transform="translate(${R(cx - r + dx)} ${R(cy - r + dy)}) scale(${r / 16})" fill="${farbe}">${form}</g>`;
    return {fx: cx, fy: cy,
      defs: glanz(g, licht, .6) + `<clipPath id="${g('kr')}"><path d="M${cx} ${cy - r}h${-dick}a${r} ${r} 0 0 0 0 ${2 * r}h${dick}Z"/></clipPath><radialGradient id="${g('kf')}" cx=".3" cy=".22" r=".95"><stop offset="0" stop-color="${licht}"/><stop offset=".38" stop-color="${flaeche}"/><stop offset="1" stop-color="${rand}"/></radialGradient>`,
      zb: schatten(cx - 4, 207, 62, 6.5, .3) + schatten(ox + 334, 206, 22, 4, .2) + links,
      zl: leuchten(g, cx, cy, 112),
      zm: glied(ox + 157, 180, cx - r + 6, 172) + block(ox + 142, 176, 24) + glied(cx + r - 14, 172, ox + 319, 178) + block(ox + 334, 174, 24) +
        `<path d="M${cx} ${cy - r}h${-dick}a${r} ${r} 0 0 0 0 ${2 * r}h${dick}Z" fill="${rand}"/>` +
        `<path d="M${cx - dick / 2} ${cy - r}a${r} ${r} 0 0 0 0 ${2 * r}" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="${dick + 4}" stroke-dasharray="1.3 3.4" clip-path="url(#${g('kr')})"/>` +
        `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${g('kf')})" stroke="${rand}" stroke-width="1.4"/>` +
        `<circle cx="${cx}" cy="${cy}" r="${R(r * .885)}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.8"/>` + zeichen(1.6, 2.2, rand) + zeichen(0, 0, '#fff'),
      zf: funkeln(ox + 312, 74, 6.5, .95) + funkeln(ox + 336, 116, 3.6, .7) + funkeln(ox + 172, 92, 4, .7),
      zx: ['puls', ox + 334, 174, welle(ox + 334, 174, 13)],
    };
  },
  aa(W, g) { // Urkunde mit Kurslinie über der gestrichelten Barriere und hohem Kupon
    const ox = W - 360, z = zufall(31);
    const P = [[204, 126], [220, 118], [236, 132], [252, 121], [268, 140], [284, 116], [300, 124], [322, 100]].map(([x, y]) => [ox + x, y]);
    const E = [];
    for (let x = ox + 200; ox > 0 && x > -24; x -= 22) E.unshift([x, R(122 + Math.sin(x / 23) * 8 + (z() - .5) * 12)]);
    const fx = ox + 322, fy = 100, kurs = glatt(P);
    let scheine = '';
    for (let i = 0; i < 4; i++) scheine += `<rect x="${R(ox + 200 + i * 33)}" y="178" width="28.5" height="20" rx="2" fill="currentColor" fill-opacity=".06" stroke="currentColor" stroke-opacity=".5"/>`;
    return {fx, fy,
      defs: glanz(g, 'currentColor', .5),
      zb: (ox > 0 ? `<path d="M0 150H${ox + 190}" stroke="currentColor" stroke-opacity=".4" stroke-width="1.6" stroke-dasharray="5 4"/>` +
        `<path d="${glatt(E)}" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-width="2"/>` : '') + schatten(ox + 265, 208, 86, 6),
      zl: leuchten(g, fx, fy, 78),
      zm: `<rect x="${ox + 190}" y="50" width="150" height="154" rx="8" fill="currentColor" fill-opacity=".1" stroke="currentColor" stroke-opacity=".8" stroke-width="2"/>` +
        `<rect x="${ox + 206}" y="66" width="58" height="7" rx="3.5" fill="currentColor" fill-opacity=".75"/><rect x="${ox + 206}" y="79" width="84" height="4" rx="2" fill="currentColor" fill-opacity=".35"/>` +
        `<path d="${kurs}L${fx} 150L${ox + 204} 150Z" fill="currentColor" fill-opacity=".14"/>` +
        `<path d="M${ox + 204} 150H${ox + 326}" stroke="currentColor" stroke-opacity=".75" stroke-width="1.6" stroke-dasharray="5 4"/>` +
        `<path d="${kurs}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<path d="M${ox + 198} 172H${ox + 332}" stroke="currentColor" stroke-opacity=".55" stroke-dasharray="3 3"/>${scheine}` +
        `<circle cx="${ox + 336}" cy="56" r="18" fill="currentColor" fill-opacity=".95"/>` +
        `<g fill="none" style="stroke:var(--kf,#fff)" stroke-width="2.2" stroke-linecap="round"><circle cx="${ox + 330}" cy="50" r="3.2"/><circle cx="${ox + 342}" cy="62" r="3.2"/><path d="M${ox + 329} 65L${ox + 343} 47"/></g>`,
      zf: `<circle cx="${fx}" cy="${fy}" r="10" fill="none" stroke="currentColor" stroke-opacity=".5" stroke-width="1.4"/><circle cx="${fx}" cy="${fy}" r="5" fill="currentColor"/>` +
        funkeln(ox + 300, 84, 5) + funkeln(ox + 354, 96, 3.2, .7) + funkeln(ox + 214, 100, 3, .5),
      zx: ['puls', fx, fy, welle(fx, fy, 10)],
    };
  },
  bauspar(W, g) { // Haus mit erleuchtetem Fenster, davor Münzen, daneben ein Baum
    const ox = W - 360, z = zufall(17), LICHT = '#ffe08a';
    const H = [];
    for (let x = -10; x <= W + 40; x += 40) H.push([x, R(182 + Math.sin(x / 53) * 7 + (z() - .5) * 6)]);
    let links = '';
    for (let x = ox + 128, i = 0; ox > 0 && x > -20; x -= 52, i++) {
      const o = deckung(x, ox, i);
      links += i % 2 ? baum(x, R(10 + z() * 5), o) : stapel(x, 206, klemm(3 - Math.floor(i / 2), 1, 3), {rx: 13, ry: 4.2, d: 5.4, farbe: '#ffe39a', o});
    }
    const kreuz = (x, y, w, h) => `<path d="M${x + w / 2} ${y}V${y + h}M${x} ${y + h / 2}H${x + w}" stroke="currentColor" stroke-opacity=".7" stroke-width="1.4"/>`;
    return {fx: ox + 262, fy: 96,
      defs: glanz(g, LICHT, .55) + auslauf(g, 172),
      zb: `<path d="${glatt(H)}L${W + 40} 220L-10 220Z" fill="url(#${g('hu')})"/>` +
        `<path d="M0 206H${W + 40}" stroke="currentColor" stroke-opacity=".4" stroke-width="1.5"/>` + links,
      zl: leuchten(g, ox + 262, 100, 82),
      zm: stapel(ox + 154, 206, 2, {rx: 15, ry: 4.8, d: 6, farbe: '#ffe39a'}) + stapel(ox + 180, 206, 4, {rx: 15, ry: 4.8, d: 6, farbe: '#ffe39a'}) +
        `<rect x="${ox + 290}" y="74" width="14" height="30" fill="currentColor" fill-opacity=".3" stroke="currentColor" stroke-opacity=".8" stroke-width="2"/>` +
        `<rect x="${ox + 206}" y="116" width="112" height="90" fill="currentColor" fill-opacity=".15" stroke="currentColor" stroke-opacity=".85" stroke-width="2.4" stroke-linejoin="round"/>` +
        `<path d="M${ox + 194} 122L${ox + 262} 62L${ox + 330} 122Z" fill="currentColor" fill-opacity=".28" stroke="currentColor" stroke-opacity=".95" stroke-width="2.6" stroke-linejoin="round"/>` +
        `<rect x="${ox + 248}" y="160" width="28" height="46" rx="3" fill="currentColor" fill-opacity=".3" stroke="currentColor" stroke-opacity=".85" stroke-width="1.6"/><circle cx="${ox + 270}" cy="184" r="1.8" fill="currentColor"/>` +
        `<rect x="${ox + 218}" y="136" width="22" height="22" rx="2" fill="currentColor" fill-opacity=".18" stroke="currentColor" stroke-opacity=".75" stroke-width="1.6"/>` + kreuz(ox + 218, 136, 22, 22) +
        `<rect x="${ox + 284}" y="136" width="22" height="22" rx="2" fill="${LICHT}" stroke="currentColor" stroke-opacity=".85" stroke-width="1.6"/>` + kreuz(ox + 284, 136, 22, 22) +
        `<circle cx="${ox + 262}" cy="96" r="10" fill="${LICHT}" stroke="currentColor" stroke-opacity=".9" stroke-width="2"/>` + kreuz(ox + 252, 86, 20, 20) +
        baum(ox + 346, 16, .95),
      zf: funkeln(ox + 232, 84, 4.5, .85) + funkeln(ox + 344, 108, 4, .8) + funkeln(ox + 286, 52, 2.8, .6),
      zx: ['rauch', ox + 297, 52, `<path d="M${ox + 297} 70c-9-8 7-13-1-21s7-12 1-19" fill="none" stroke="currentColor" stroke-opacity=".4" stroke-width="2" stroke-linecap="round"/>`],
    };
  },
  darlehen(W, g) { // Hausschlüssel, dahinter eine Straße mit Häusern
    const ox = W - 360, z = zufall(41), cx = ox + 296, cy = 116;
    let strasse = '';
    for (let x = ox + 150, i = 0; ox > 0 && x > -40; i++) {
      const w = R(26 + z() * 22), h = R(22 + z() * 26);
      strasse += haus(x - w, 206, w, h, deckung(x, ox, i));
      x -= w + 8 + z() * 10;
    }
    const bogen = `M${cx - 42} ${cy}a42 42 0 1 0 84 0a42 42 0 1 0 -84 0Z` +
      `M${cx} ${cy - 24}L${cx + 21} ${cy - 5}H${cx + 15}V${cy + 21}H${cx - 15}V${cy - 5}H${cx - 21}Z`;
    return {fx: cx, fy: cy + 4,
      defs: glanz(g, 'currentColor', .55) + schein(g),
      zb: (ox > 0 ? `<path d="M0 206H${W + 40}" stroke="currentColor" stroke-opacity=".25"/>` + strasse : '') + schatten(ox + 250, 188, 96, 7, .18),
      zl: leuchten(g, cx, cy + 2, 88),
      zm: `<rect x="${ox + 168}" y="110" width="96" height="12" rx="4" fill="currentColor" fill-opacity=".95"/>` +
        `<path d="M${ox + 170} 122v26h9v-9h9v14h9v-11h12v-20Z" fill="currentColor" fill-opacity=".95"/>` +
        `<rect x="${ox + 246}" y="104" width="10" height="24" rx="3" fill="currentColor"/>` +
        `<path d="${bogen}" fill="currentColor" fill-opacity=".95" fill-rule="evenodd"/>` +
        `<circle cx="${cx}" cy="${cy}" r="35" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="1.2"/>` +
        `<circle cx="${ox + 332}" cy="80" r="16" fill="none" stroke="currentColor" stroke-opacity=".8" stroke-width="3.2"/>` +
        `<path d="M${ox + 178} 113.5H${ox + 238}" stroke="#fff" stroke-opacity=".35" stroke-width="2" stroke-linecap="round"/>`,
      zf: funkeln(ox + 258, 70, 5.5) + funkeln(ox + 350, 130, 3.6, .7) + funkeln(ox + 222, 92, 3, .55),
      zx: ['blitz', cx - 21, cy - 21, blitz(g, cx - 21, cy - 21, 11)],
    };
  },
  rente(W, g) { // Tempel auf drei Säulen (gesetzliche, betriebliche und private Rente) vor der tiefen Sonne, davor Zypressen
    const ox = W - 360, z = zufall(53), cx = ox + 262, LICHT = '#ffd9a0', H = [], F = [];
    for (let x = -10; x <= W + 40; x += 45) { H.push([x, R(199 + Math.sin(x / 70) * 3.6 + (z() - .5) * 2)]); F.push([x, R(174 + Math.sin(x / 96 + 2) * 9 + (z() - .5) * 4)]); }
    const zypresse = (x, boden, h, o) => { const b = h * .16, u = boden - 5; return `<g opacity="${o}"><path d="M${R(x)} ${boden}V${R(u - 6)}" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M${R(x)} ${R(boden - h)}C${R(x + b * .55)} ${R(boden - h * .78)} ${R(x + b)} ${R(boden - h * .55)} ${R(x + b)} ${R(boden - h * .32)}Q${R(x + b)} ${R(u)} ${R(x)} ${R(u)}Q${R(x - b)} ${R(u)} ${R(x - b)} ${R(boden - h * .32)}C${R(x - b)} ${R(boden - h * .55)} ${R(x - b * .55)} ${R(boden - h * .78)} ${R(x)} ${R(boden - h)}Z" fill="currentColor"/></g>`; };
    // nach links weiter: Hügel mit einzelnen und kleinen Gruppen von Zypressen
    let links = '';
    for (let x = ox + 88, i = 0; ox > 0 && x > -30; x -= 74, i++) {
      const o = R(deckung(x, ox, i) * .55);
      links += zypresse(x, 204, 44 + z() * 22, o);
      if (i % 2) links += zypresse(x + 17, 205, 28 + z() * 12, R(o * .8));
    }
    const saeule = x => `<path d="M${x - 10} 118H${x + 10}L${x + 12} 183H${x - 12}Z" fill="url(#${g('sa')})"/>` +
      `<path d="M${x - 5} 122L${x - 6} 180M${x} 122V180M${x + 5} 122L${x + 6} 180" stroke="#000" stroke-opacity=".16" stroke-width="1.8" stroke-linecap="round"/>` +
      `<rect x="${x - 15}" y="110" width="30" height="8.5" rx="2.5" fill="currentColor"/><rect x="${x - 15}" y="182" width="30" height="7" rx="2" fill="currentColor"/>`;
    return {fx: cx + 26, fy: 152,
      defs: glanz(g, LICHT, .62) + auslauf(g, 192, .22) + schein(g) + `<linearGradient id="${g('sa')}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="currentColor"/><stop offset=".5" stop-color="currentColor" stop-opacity=".97"/><stop offset="1" stop-color="currentColor" stop-opacity=".72"/></linearGradient>` +
        `<linearGradient id="${g('so')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3d8"/><stop offset="1" stop-color="#ffbf73"/></linearGradient>`,
      zb: `<path d="${glatt(F)}L${W + 40} 220L-10 220Z" fill="currentColor" fill-opacity=".07"/>` + links +
        `<path d="${glatt(H)}L${W + 40} 220L-10 220Z" fill="url(#${g('hu')})"/><path d="${glatt(H)}" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-width="1.4"/>`,
      zl: leuchten(g, cx, 140, 118),
      zm: `<circle cx="${cx}" cy="152" r="37" fill="url(#${g('so')})"/>` + zypresse(ox + 144, 206, 62, .55) + zypresse(ox + 162, 207, 42, .4) + zypresse(ox + 350, 207, 52, .5) + schatten(cx, 207, 96, 4.6, .2) +
        `<path d="M${cx - 90} 198H${cx + 90}V206H${cx - 90}Z" fill="currentColor"/><path d="M${cx - 90} 198H${cx + 90}V206H${cx - 90}Z" fill="#000" fill-opacity=".14"/><path d="M${cx - 80} 189H${cx + 80}V198H${cx - 80}Z" fill="currentColor"/>` +
        saeule(cx - 54) + saeule(cx) + saeule(cx + 54) +
        `<rect x="${cx - 78}" y="99" width="156" height="11.5" rx="2" fill="currentColor" fill-opacity=".94"/><path d="M${cx} 52L${cx + 88} 93Q${cx + 90} 99 ${cx + 84} 99H${cx - 84}Q${cx - 90} 99 ${cx - 88} 93Z" fill="currentColor"/>` +
        `<path d="M${cx} 64L${cx + 62} 92.5H${cx - 62}Z" fill="#000" fill-opacity=".12"/><path d="M${cx - 70} 104.5H${cx + 70}" stroke="#000" stroke-opacity=".14" stroke-width="1.8" stroke-linecap="round"/>` +
        `<circle cx="${cx}" cy="82" r="8.5" fill="url(#${g('so')})"/>`,
      zf: funkeln(ox + 344, 74, 5.5, .85) + funkeln(ox + 172, 92, 4.2, .7) + funkeln(ox + 326, 48, 3.2, .6),
      zx: ['blitz', cx + 44, 91, blitz(g, cx + 44, 91, 10)],
    };
  },
  vorsorge(W, g) { // Sonnenuntergang am Meer, davor Liegestuhl und Sonnenschirm
    const ox = W - 360, z = zufall(29), sx = ox + 288, sy = 124, HOR = 154, SONNE = '#ffd99a';
    const H = [];
    for (let x = -10; x <= W + 40; x += 45) H.push([x, R(200 + Math.sin(x / 61) * 3.4 + (z() - .5) * 2)]);
    const boot = (x, k, o) => `<g transform="translate(${R(x)} ${HOR}) scale(${k})" opacity="${o}"><path d="M-10 0L-7 4.6H8L11 0Z" fill="currentColor"/><path d="M-.6 -2V-23L10.5 -2Z" fill="currentColor" fill-opacity=".8"/><path d="M-3 -2V-17L-10.5 -2Z" fill="currentColor" fill-opacity=".5"/></g>`;
    const wellen = (x, y, b, o) => `<path d="M${R(x)} ${R(y)}q${R(b / 4)} -3.4 ${R(b / 2)} 0t${R(b / 2)} 0" fill="none" stroke="currentColor" stroke-opacity="${o}" stroke-width="1.6" stroke-linecap="round"/>`;
    const vogel = (x, y, k, o) => `<path d="M${R(x)} ${y}q${R(4 * k)} ${R(-4.6 * k)} ${R(8 * k)} 0q${R(4 * k)} ${R(-4.6 * k)} ${R(8 * k)} 0" fill="none" stroke="currentColor" stroke-opacity="${o}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`;
    // nach links weiter: Meer mit kleinen Wellen, ab und zu ein Segelboot, Möwen
    let links = '';
    for (let x = ox + 112, i = 0; ox > 0 && x > -40; x -= 64, i++) {
      const o = R(deckung(x, ox, i) * .7);
      links += wellen(x, 163 + (i * 7) % 24, 22 + z() * 14, o);
      if (i % 3 === 1) links += boot(x + 6, R(.8 + z() * .35), o);
      if (i % 4 === 2) links += vogel(x + 10, R(70 + z() * 26), 1, R(o * .8));
    }
    // Schirm: vier Bahnen von der Spitze zum gewellten Rand
    const X = [-46, -23, 0, 23, 46], bahn = i => { const a = X[i], b = X[i + 1]; return `<path d="M0 -40Q${R(a * .98)} -31 ${a} 0Q${(a + b) / 2} -8 ${b} 0Q${R(b * .98)} -31 0 -40Z" fill="currentColor" fill-opacity="${i % 2 ? .5 : .96}"/>`; };
    return {fx: sx, fy: sy,
      defs: glanz(g, SONNE, .62) + auslauf(g, 192, .22) + `<linearGradient id="${g('so')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6df"/><stop offset="1" stop-color="#ffbf6e"/></linearGradient>`,
      zb: `<path d="M0 ${HOR}H${W + 40}" stroke="currentColor" stroke-opacity=".4" stroke-width="1.4"/>` + links + wellen(ox + 156, 170, 26, .4) + wellen(ox + 330, 182, 24, .45) +
        `<path d="${glatt(H)}L${W + 40} 220L-10 220Z" fill="url(#${g('hu')})"/><path d="${glatt(H)}" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-width="1.4"/>` + vogel(ox + 236, 66, 1.1, .75) + vogel(ox + 262, 55, .8, .6),
      zl: leuchten(g, sx, sy, 104),
      zm: `<path d="M${sx - 41.5} ${HOR}A51 51 0 1 1 ${sx + 41.5} ${HOR}Z" fill="url(#${g('so')})"/>` +
        `<g stroke="${SONNE}" stroke-width="3.4" stroke-linecap="round">${[[162, 38, .9], [170, 27, .75], [178, 32, .6], [186, 17, .45]].map(([y, b, o]) => `<path d="M${sx - b} ${y}H${sx + b}" stroke-opacity="${o}"/>`).join('')}</g>` + boot(ox + 346, .78, .95) +
        schatten(ox + 212, 206, 52, 4.4, .2) +
        `<g transform="translate(${ox + 196} 104) rotate(-11)"><path d="M0 -47V102" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>${X.slice(0, 4).map((_, i) => bahn(i)).join('')}<circle cy="-46" r="3" fill="currentColor"/></g>` +
        `<path d="M${ox + 206} 158L${ox + 240} 206M${ox + 258} 181L${ox + 214} 206" stroke="currentColor" stroke-opacity=".85" stroke-width="3" stroke-linecap="round"/>` +
        `<path d="M${ox + 207} 157Q${ox + 220} 196 ${ox + 260} 180" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/>`,
      zf: funkeln(ox + 344, 82, 5.5, .85) + funkeln(ox + 232, 96, 4, .7) + funkeln(ox + 322, 58, 3.2, .6),
      zx: ['puls', sx, sy, welle(sx, sy, 20)],
    };
  },
  versicherungen(W, g) { // großer Schirm im Regen, darunter ist es trocken: ein Haus mit Licht und ein paar Münzen
    const ox = W - 360, z = zufall(71), cx = ox + 252, LICHT = '#ffdf9e', H = [];
    for (let x = -10; x <= W + 40; x += 45) H.push([x, R(201 + Math.sin(x / 66) * 3 + (z() - .5) * 2)]);
    const regen = (x, y, l, o) => `<path d="M${R(x)} ${R(y)}l${R(-l * .3)} ${R(l)}" stroke="currentColor" stroke-opacity="${R(o * 10) / 10}" stroke-width="2" stroke-linecap="round"/>`;
    // nach links weiter: leichter Regen, darunter kleine Häuser
    let links = '';
    for (let x = ox + 96, i = 0; ox > 0 && x > -30; x -= 66, i++) {
      const o = deckung(x, ox, i);
      links += regen(x + 10, 74 + z() * 40, 15, R(o * .55)) + regen(x - 24, 112 + z() * 34, 12, R(o * .45));
      if (i % 3 !== 1) links += haus(x - 12, 204, 24 + z() * 8, 22 + z() * 10, R(o * .7));
    }
    // Schirm: fünf Bahnen von der Spitze zum gewellten Rand
    const X = [-98, -61, -21, 21, 61, 98], rand = 124, zug = (f, y) => `${R(cx + f)} ${rand + y}`;
    const bahn = i => { const a = X[i], b = X[i + 1]; return `M${zug(0, -60)}C${zug(a * .64, -59)} ${zug(a, -37)} ${zug(a, 0)}Q${zug((a + b) / 2, -13)} ${zug(b, 0)}C${zug(b, -37)} ${zug(b * .64, -59)} ${zug(0, -60)}Z`; };
    return {fx: cx - 40, fy: 158,
      defs: glanz(g, LICHT, .7) + auslauf(g, 192, .22) + schein(g) + `<linearGradient id="${g('li')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff4d6"/><stop offset="1" stop-color="#ffc870"/></linearGradient>`,
      zb: links + `<path d="${glatt(H)}L${W + 40} 220L-10 220Z" fill="url(#${g('hu')})"/><path d="${glatt(H)}" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-width="1.4"/>` +
        [[136, 92, 15, .6], [116, 138, 15, .5], [150, 62, 12, .45], [318, 40, 14, .55], [342, 58, 16, .7]].map(([x, y, l, o]) => regen(ox + x, y, l, o)).join(''),
      zl: leuchten(g, cx - 36, 160, 74),
      zm: schatten(cx, 206, 88, 4.6, .2) +
        `<path d="M${cx} 62V178q0 13 11 13t11 -12" fill="none" stroke="currentColor" stroke-width="4.4" stroke-linecap="round"/>` +
        `<path d="M${cx - 66} 166H${cx - 14}V206H${cx - 66}Z" fill="currentColor"/><path d="M${cx - 74} 168L${cx - 40} 138L${cx - 6} 168Z" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="M${cx - 66} 169H${cx - 14}V175H${cx - 66}Z" fill="#000" fill-opacity=".14"/>` +
        `<rect x="${cx - 48}" y="177" width="16" height="16" rx="2" fill="url(#${g('li')})"/><path d="M${cx - 40} 177V193M${cx - 48} 185H${cx - 32}" stroke="#000" stroke-opacity=".28" stroke-width="1.6"/>` +
        stapel(cx + 46, 207, 4, {rx: 20, ry: 6.4, d: 8}) + stapel(cx + 80, 208, 2, {rx: 17, ry: 5.6, d: 8}) +
        X.slice(0, 5).map((_, i) => `<path d="${bahn(i)}" fill="currentColor" fill-opacity="${i % 2 ? .6 : .97}"/>`).join('') + `<path d="${bahn(4)}" fill="#000" fill-opacity=".1"/><path d="M${zug(0, -68)}V${rand - 58}" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>`,
      zf: funkeln(ox + 338, 150, 4.6, .8) + funkeln(ox + 146, 122, 4, .7) + funkeln(ox + 312, 142, 3, .6),
      zx: ['blitz', cx - 40, 92, blitz(g, cx - 40, 92, 10)],
    };
  },
  vergleich(W, g) { // drei Produkte nebeneinander, jedes mit Zeichen, Zeilen und Balken, das beste in der Mitte; nur für die Kachel
    const ox = W - 360, cx = ox + 258;
    const karte = (x, h, b, o, zeichen) => { const mx = ox + x + 26, my = 206 - h + 23; return `<rect x="${ox + x}" y="${206 - h}" width="52" height="${h}" rx="8" fill="currentColor" fill-opacity="${o}" stroke="currentColor" stroke-opacity=".85" stroke-width="2"/>` +
      `<circle cx="${mx}" cy="${my}" r="12" fill="currentColor" fill-opacity=".92"/><g transform="translate(${mx} ${my})" fill="none" style="stroke:var(--kf,#fff)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${zeichen}</g>` +
      `<path d="M${ox + x + 12} ${206 - h + 46}h28M${ox + x + 12} ${206 - h + 54}h18" stroke="currentColor" stroke-opacity=".5" stroke-width="3" stroke-linecap="round"/>` +
      `<path d="M${ox + x + 12} 198V${201.5 - b}q0-3.5 3.5-3.5h21q3.5 0 3.5 3.5V198Z" fill="url(#${g('ba')})" stroke="currentColor" stroke-opacity=".7" stroke-width="1.4" stroke-linejoin="round"/>`; };
    const prozent = '<circle cx="-3.6" cy="-3.4" r="2"/><circle cx="3.6" cy="3.4" r="2"/><path d="M-4.4 5L4.4 -5"/>', kurs = '<path d="M-6 4L-2 -.5L1 2L6 -4M2.4 -4H6V-.4"/>', stueck = '<circle r="6"/><path d="M0 -3V3M-3 0H3"/>';
    return {fx: cx, fy: 83,
      defs: glanz(g, 'currentColor', .5) + `<linearGradient id="${g('ba')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="currentColor" stop-opacity=".85"/><stop offset="1" stop-color="currentColor" stop-opacity=".25"/></linearGradient>`,
      zb: schatten(cx, 208, 98, 6.5),
      zl: leuchten(g, cx, 104, 92),
      zm: karte(170, 104, 30, .1, prozent) + karte(232, 146, 76, .2, kurs) + karte(294, 122, 50, .1, stueck),
      zf: funkeln(ox + 306, 62, 6, .9) + funkeln(ox + 208, 80, 4, .7) + funkeln(ox + 352, 66, 3.2, .6),
      zx: ['', 0, 0, '']};
  },
};

let nr = 0;
// Zeichnung eines Bereichs mit eindeutigen Kennungen. art: k Kachel, f Flug, h Hintergrund; W: Breite der viewBox; variante: Metall oder Währung
function zeichnung(sek, art, W, variante) {
  const pre = `fb-${sek}-${art}${++nr}`;
  return ZEICHNE[sek](W, n => pre + '-' + n, variante);
}
// Bild für Kachel und Flug als SVG-Text. rand: Einheiten Luft oben, unten und (doppelt) rechts um das Bild
function bild(sek, art = 'k', rand = 0) {
  const b = zeichnung(sek, art, 360), steht = /dreh|rauch/.test(b.zx[0]) ? b.zx[3] : '';
  return `<svg class="bild b-${sek}" viewBox="0 ${-rand} ${360 + 2 * rand} ${220 + 2 * rand}" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false" ` +
    `data-fx="${R(b.fx)}" data-fy="${R(b.fy)}"><defs>${b.defs}</defs><g class="zb">${b.zb}</g><g class="zl">${b.zl}</g><g class="zm">${b.zm}${steht}</g><g class="zf">${b.zf}</g></svg>`;
}

for (const [sek, kachel] of [...Object.entries(SEK).map(([k, o]) => [k, o.kachel]), ...Object.entries(NUR_KACHEL)]) {
  const t = document.querySelector('.tiles .' + kachel);
  if (t && !t.querySelector(':scope > svg.bild')) t.insertAdjacentHTML('beforeend', bild(sek));
}

/* ---------- Das Bild als Hintergrund ----------
   #hg liegt hinter dem Inhalt. Je Bereich ein Satz: Bühne mit dem Bild in fünf Ebenen (hinten, Licht, Motiv, das Teil mit der
   eigenen Bewegung, Funken), ein Schleier, der es hinter dem Text dämpft, und die Farbstimmung. Lage und Bewegung stehen im CSS.
   Am Computer steht das Bild fest und tritt beim Weiterlesen zurück (fern), am Handy scrollt es mit der Überschrift weg. */
const RAND = 16;  // px, die das Bild seitlich übersteht, damit beim ruhigen Ziehen kein Rand sichtbar wird
const LUFT = 26;  // Einheiten rechts neben dem Motiv, damit es ganz zu sehen ist
const inhalt = document.getElementById('inhalt');
const hg = document.createElement('div');
hg.id = hg.className = 'hg';
hg.setAttribute('aria-hidden', 'true');
inhalt.prepend(hg);
let satz = null;  // {sek, variante, el, buehne, schleier, W, e: px je Einheit, x/y: heller Punkt in der Bühne}

function zeichnen(s) {
  const H = parseFloat(getComputedStyle(s.buehne).height), B = hg.clientWidth;
  if (!H || !B) return;  // ausgeblendet (hoher Kontrast, Druck)
  s.e = H / 220;
  const W = Math.max(420, Math.ceil((B + 2 * RAND) / s.e / 60) * 60);
  if (W !== s.W) {
    s.W = W;
    const b = zeichnung(s.sek, 'h', W - LUFT, s.variante);
    const svg = (klasse, teil, defs = '', stil = '') => `<svg class="${klasse}" viewBox="0 0 ${W} 220" preserveAspectRatio="xMaxYMax meet" focusable="false"${stil}>${defs}<g>${teil}</g></svg>`;
    // die Hülle des beweglichen Teils zieht mit dem Motiv, das Teil darin hat seine eigene Bewegung um seinen Mittelpunkt
    const [art, x, y, teil] = b.zx, um = ` style="transform-origin:${(x / W * 100).toFixed(3)}% ${(y / 2.2).toFixed(3)}%"`;
    s.buehne.innerHTML = svg('hg-b', b.zb, `<defs>${b.defs}</defs>`) + svg('hg-l', b.zl) + svg('hg-m', b.zm) +
      `<div class="hg-x" style="aspect-ratio:${W}/220">${svg('x-' + art, teil, '', um)}</div>` + svg('hg-s', b.zf);
    s.buehne.dataset.fx = R(b.fx);
    s.buehne.dataset.fy = R(b.fy);
  }
  s.x = B + RAND - (W - s.buehne.dataset.fx) * s.e;
  s.y = s.buehne.dataset.fy * s.e;
  s.buehne.style.transformOrigin = `${R(s.x)}px ${R(s.y)}px`;
}
// Lage und Breite nachführen: Meldung oben zu, Leiste fixiert, Fenster geändert
function messen() {
  hg.style.setProperty('--ob', Math.round(inhalt.getBoundingClientRect().top + scrollY) + 'px');
  if (satz) zeichnen(satz);
}
// Bild zur Ansicht v einsetzen, das alte geht. Das neue bewegt danach landen().
function zeigen(v) {
  const sek = sekZu(v);
  const variante = VARIANTE[sek] ? document.getElementById('v-' + v).dataset[VARIANTE[sek]] : undefined;
  if (sek === (satz?.sek ?? null)) { if (sek && variante !== satz.variante) umfaerben(variante); return; }
  const alt = satz?.el, hell = getComputedStyle(hg).opacity;
  for (const x of [...hg.children]) if (x !== alt) x.remove();
  satz = null;
  if (sek) {
    const el = neuerSatz(sek, variante);
    // das neue Bild steht gleich voll da, auch wenn man auf der Seite davor weit unten war (fern)
    hg.style.transition = 'none';
    hg.classList.remove('fern');
    hg.append(el);
    messen();
    hg.style.transition = '';
  }
  if (!alt) return;
  if (!bewegt()) { alt.remove(); return; }
  const a = alt.animate([{opacity: getComputedStyle(alt).opacity * (sek ? hell : 1)}, {opacity: 0}], {duration: 300, easing: 'ease-out', fill: 'forwards'});
  a.onfinish = () => alt.remove();
}
function neuerSatz(sek, variante) {
  const el = document.createElement('div');
  el.className = 'hg-satz b-' + sek;
  el.dataset.sek = sek;
  if (variante) el.dataset[VARIANTE[sek]] = variante;
  el.innerHTML = '<div class="hg-buehne"></div><div class="hg-schleier"></div><div class="hg-farbe"></div>';
  satz = {sek, variante, el, buehne: el.children[0], schleier: el.children[1]};
  return el;
}
// Anderes Metall, andere Währung: dieselbe Zeichnung in den neuen Farben blendet genau über die alte. Beide ziehen im Gleichtakt weiter, es ändert sich nur die Farbe.
function umfaerben(variante) {
  const alt = satz.el;
  for (const x of [...hg.children]) if (x !== alt) x.remove();
  for (const a of landung.splice(0)) a.cancel();
  const el = neuerSatz(satz.sek, variante);
  hg.append(el);
  zeichnen(satz);
  if (!bewegt()) { alt.remove(); return; }
  const takt = s => s.getAnimations({subtree: true}).filter(a => a.animationName), vor = takt(alt);
  takt(el).forEach((a, i) => { if (!vor[i]) return; if (vor[i].startTime !== null) a.startTime = vor[i].startTime; else a.currentTime = vor[i].currentTime; });
  el.classList.add('misch');
  const o = {duration: 420, easing: 'linear', fill: 'backwards'};
  alt.animate([{opacity: getComputedStyle(alt).opacity}, {opacity: 0}], {...o, fill: 'both'});
  el.animate([{opacity: 0}, {opacity: 1}], o).onfinish = () => { alt.remove(); el.classList.remove('misch'); };
}

/* ---------- Der Flug: von der Kachel in ihren Vergleich ----------
   Tippt man auf der Startseite eine Kachel an, wächst sie auf den ganzen Bildschirm, und man fliegt in ihr Bild hinein,
   auf seinen hellen Punkt zu. Dann wechselt die Ansicht: das Bild sinkt in den Hintergrund, die Seite kommt nach vorn
   (landen, aus rahmen.js gerufen).
   Ein Tipp oder eine Taste springt sofort ans Ziel. Ohne Bewegung (Einstellung oder Gerät) gibt es keinen Flug. */
const NAV = 440;         // ms bis zum Wechsel der Ansicht: dann deckt die Ebene alles
const AUSBLENDEN = 440;  // ms, in denen die Ebene beim Landen verschwindet
const SINKEN = 1050;     // ms, in denen das Bild auf seinen Platz im Hintergrund sinkt
const SANFT = 'cubic-bezier(.3,-.05,.12,1)';
const RUHIG = 40;        // ms zwischen zwei Bildern: darunter hat das Gerät wieder Luft
const VORLAUF = 60;      // ms zwischen Planen und Beginn der Landung
const MOD = new Set(['Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'OS', 'CapsLock', 'Fn']);
let flug = null, landung = [];
const bewegt = () => !!window.anlageRahmen?.bewegung?.();
const diag = t => window.anlageDiag?.schritt?.(t);

function starten(a, tile, sek) {
  const vw = innerWidth, vh = innerHeight;
  const rt = tile.getBoundingClientRect(), cs = getComputedStyle(tile);
  const kb = tile.querySelector(':scope > svg.bild');
  let rb = kb?.getBoundingClientRect();
  if (!rb?.width) rb = {left: vw / 2 - 100, top: vh / 2 - 61, width: 200, height: 122};
  const root = document.createElement('div');
  root.className = 'flug b-' + sek;
  root.setAttribute('aria-hidden', 'true');
  const f = flug = {sek, view: SEK[sek].view, href: a.getAttribute('href'), tile, root, nav: false, gelandet: false, anim: []};
  // Grund in der Farbe der Kachel, Licht in der Mitte, das Bild der Kachel, Funken
  const grund = document.createElement('div');
  grund.className = 'flug-grund';
  root.style.cssText = `color:${kb ? getComputedStyle(kb).color : cs.color};--kf:${cs.backgroundColor}`;  // Bild in denselben Farben wie auf der Kachel
  grund.style.backgroundColor = cs.backgroundColor;
  grund.style.backgroundImage = cs.backgroundImage;
  const licht = document.createElement('div');
  licht.className = 'flug-licht';
  root.append(grund, licht);
  // das Bild der Kachel an seiner Stelle, mit Luft darum: sonst reißt das Leuchten am Bildrand ab
  root.insertAdjacentHTML('beforeend', bild(sek, 'f', 40));
  const svg = root.lastElementChild, s0 = Math.min(rb.width / 360, rb.height / 220);
  const links = rb.left + (rb.width - 360 * s0) / 2, oben = rb.top + (rb.height - 220 * s0) / 2 - 40 * s0;
  svg.style.cssText = `left:${R(links)}px;top:${R(oben)}px;width:${R(440 * s0)}px;height:${R(300 * s0)}px`;
  const funken = [];
  for (let i = 0; i < 22; i++) { const x = document.createElement('i'); x.className = 'flug-funke'; funken.push(x); }
  root.append(...funken);
  root.addEventListener('mousedown', e => e.preventDefault());
  root.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); if (e.detail < 2) ueberspringen(); });
  root.addEventListener('dblclick', e => { e.preventDefault(); e.stopPropagation(); });
  root.addEventListener('wheel', e => { e.preventDefault(); ueberspringen(); }, {passive: false});
  root.addEventListener('touchmove', e => e.preventDefault(), {passive: false});
  addEventListener('keydown', taste, true);
  tile.classList.add('fliegt');
  document.body.append(root);

  const spiel = (el, kf, o) => { const x = el.animate(kf, o); f.anim.push(x); return x; };
  const px = v => Math.max(0, Math.round(v)) + 'px';
  // 1. Die Kachel wächst auf den ganzen Bildschirm
  f.deckt = spiel(grund, [
    {clipPath: `inset(${px(rt.top)} ${px(vw - rt.right)} ${px(vh - rt.bottom)} ${px(rt.left)} round ${cs.borderTopLeftRadius})`, opacity: 0},
    {opacity: 1, offset: .32},
    {clipPath: 'inset(0px 0px 0px 0px round 0px)', opacity: 1},
  ], {duration: 400, easing: 'cubic-bezier(.3,0,.15,1)', fill: 'forwards'});
  // 2. Das Bild: in die Mitte und auf seinen hellen Punkt zu. Bis die Seite da ist, wird es langsamer; von dort sinkt es zurück.
  const fx = +svg.dataset.fx * s0, fy = (40 + +svg.dataset.fy) * s0;
  svg.style.transformOrigin = `${R(fx)}px ${R(fy)}px`;
  const dx = R(vw / 2 - links - fx), dy = R(vh / 2 - oben - fy), K = klemm(2.4 * Math.max(vw, vh) / rb.height, 6, 18);
  const weg = [[270, .25], [405, .42], [620, .5], [1500, .56]].map(([ms, k]) => [ms, R(K ** k * 100) / 100]);
  const hinein = spiel(svg, [
    {transform: 'translate(0px,0px) scale(1)', easing: 'cubic-bezier(.3,0,.2,1)'},
    ...weg.map(([ms, k]) => ({...lage(dx, dy, k), offset: ms / 1500})),
  ], {duration: 1500, fill: 'forwards'});
  Object.assign(f, {svg, hinein, weg, dx, dy, s0, x: links + fx, y: oben + fy});
  // 3. Das Licht, auf das man zufliegt
  spiel(licht, [{opacity: 0, transform: 'scale(.15)'}, {opacity: .5, transform: 'scale(.7)', offset: .45}, {opacity: .6, transform: 'scale(2.3)'}],
    {duration: 680, delay: 180, easing: 'cubic-bezier(.4,0,.75,.6)', fill: 'both'});
  // 4. Funken fliegen von der Mitte nach außen vorbei
  const weit = Math.hypot(vw, vh) / 2;
  funken.forEach((x, i) => {
    const w = R(i * 360 / 22 + Math.random() * 12), r0 = R(20 + Math.random() * 80), r1 = R(weit * (.75 + Math.random() * .45));
    spiel(x, [
      {transform: `rotate(${w}deg) translateX(${r0}px) scaleX(.3)`, opacity: 0},
      {opacity: 1, offset: .25},
      {transform: `rotate(${w}deg) translateX(${r1}px) scaleX(2.6)`, opacity: 0},
    ], {duration: R(420 + Math.random() * 200), delay: R(140 + Math.random() * 300), easing: 'cubic-bezier(.45,0,.85,.45)', fill: 'both'});
  });
  f.timer = setTimeout(navigieren, NAV);
  f.ende = setTimeout(ueberspringen, 3000);  // der Browser zeichnet nicht weiter (anderer Tab): ohne Flug ans Ziel
  diag('Flug → ' + f.view);
}

// Ansicht wechseln, während die Ebene alles deckt
function navigieren() {
  const f = flug;
  if (!f || f.nav) return;
  // auf langsamen Geräten etwas später: sonst bliebe am Rand ein Streifen der Übersicht stehen, solange die neue Seite gezeichnet wird
  if (f.deckt.playState === 'running') { f.deckt.finished.then(() => { if (flug === f) navigieren(); }, () => {}); return; }
  f.nav = true;
  location.hash = f.href;
  // landet die Seite nicht (kein Übergang), die Ebene trotzdem ausblenden
  f.notfall = setTimeout(() => { if (flug === f && !f.gelandet) aufsetzen(null); }, 700);
}

// Die neue Seite erst fertig zeichnen lassen: solange deckt die Ebene alles, und der Flug läuft ruhig weiter
function anfliegen(el) {
  const f = flug;
  if (f.wartet) return;
  f.wartet = true;
  clearTimeout(f.notfall);
  let erst, vor;
  const bild = t => {
    if (flug !== f) return;
    erst ??= t;
    if (t - vor < RUHIG || t - erst > 500) return aufsetzen(el);
    vor = t;
    requestAnimationFrame(bild);
  };
  requestAnimationFrame(bild);
}

// Alles bei der Landung beginnt im selben Augenblick, VORLAUF ms nach dem Planen. Bis dahin hat auch ein langsames Gerät die
// Bewegungen an die Grafikseite übergeben. Ohne festen Beginn finge jede an, wenn sie dort ankommt, und das Bild spränge.
function planen(e, kf, o) {
  const a = e.animate(kf, {delay: VORLAUF, fill: 'backwards', ...o});
  a.startTime = document.timeline.currentTime;
  return a;
}
const lage = (dx, dy, k) => ({transform: `translate(${dx}px,${dy}px) scale(${k})`});
// Größe des Bildes ms nach dem Abflug: zwischen den Punkten des Wegs gleichmäßig, nach dem letzten bleibt sie
function groesse(weg, ms) {
  let i = 1;
  while (i < weg.length - 1 && weg[i][0] <= ms) i++;
  const [a, b] = [weg[i - 1], weg[i]];
  return a[1] + (b[1] - a[1]) * klemm((ms - a[0]) / (b[0] - a[0]), 0, 1);
}

// Landen: die Ebene blendet aus, das Bild sinkt in den Hintergrund, die Seite kommt aus der Tiefe
function aufsetzen(el) {
  const f = flug;
  if (!f || f.gelandet) return;
  f.gelandet = f.nav = true;
  clearTimeout(f.timer);
  clearTimeout(f.notfall);
  const a = planen(f.root, [{opacity: 1}, {opacity: 0}], {duration: AUSBLENDEN, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'both'});
  f.anim.push(a);
  a.onfinish = () => { if (flug === f) aufraeumen(); };
  if (el) { sinken(f); kommen(el); }
  diag('Flug gelandet');
}

function kommen(el) {
  const o = `50% ${Math.round(Math.max(0, innerHeight * .42 - el.getBoundingClientRect().top))}px`;
  el.style.transformOrigin = o;
  const a = planen(el, [{opacity: .25, transform: 'perspective(1400px) translate3d(0,0,-320px)'}, {opacity: 1, transform: 'perspective(1400px) translate3d(0,0,0)'}],
    {duration: 680, easing: 'cubic-bezier(.16,.84,.24,1)'});
  landung.push(a);
  a.onfinish = a.oncancel = () => { if (el.style.transformOrigin === o) el.style.transformOrigin = ''; };
}

// Das Bild des Flugs und das im Hintergrund liegen genau übereinander und sinken gemeinsam auf den Platz: man sieht nur eins
function sinken(f) {
  const s = satz;
  if (s?.sek !== f.sek || !s.e || !f.svg) return;
  const h = hg.getBoundingClientRect(), x = h.left + s.x, y = h.top + s.buehne.offsetTop + s.y;  // heller Punkt in Ruhe
  const zeit = document.timeline.currentTime, jetzt = zeit - (f.hinein.startTime ?? zeit - NAV), los = jetzt + VORLAUF;  // ms seit dem Abflug
  const k = groesse(f.weg, los), D = VORLAUF + SINKEN;
  landung.push(planen(s.buehne, [lage(f.x + f.dx - x, f.y + f.dy - y, f.s0 * k / s.e), lage(0, 0, 1)], {duration: SINKEN, easing: SANFT}));
  // das Bild des Flugs bleibt bis zum Beginn genau auf seiner Bahn und sinkt dann mit
  const bahn = [[jetzt, groesse(f.weg, jetzt)], ...f.weg.filter(p => p[0] > jetzt && p[0] < los), [los, k]];
  f.anim.push(planen(f.svg, [...bahn.map(([ms, g]) => ({...lage(f.dx, f.dy, g), offset: (ms - jetzt) / D, easing: ms === los ? SANFT : 'linear'})),
    lage(x - f.x, y - f.y, s.e / f.s0)], {delay: 0, duration: D, fill: 'both'}));
  // der Flug hinein endet hier: mit zwei Bewegungen am selben Bild liefe es auf dem Haupt-Thread, hinkte nach und wäre doppelt zu sehen
  f.hinein.cancel();
  landung.push(planen(s.schleier, [{opacity: 0}, {opacity: 0, offset: .12}, {opacity: 1}], {duration: 760, easing: 'ease-out'}));
}

// Kurze Version: das neue Bild erscheint etwas größer und setzt sich auf seinen Platz
function setzen(s) {
  landung.push(s.el.animate([{opacity: 0}, {opacity: 1}], {duration: 420, easing: 'ease-out'}));
  landung.push(s.buehne.animate([{transform: 'scale(1.12)'}, {transform: 'scale(1)'}], {duration: 800, easing: 'cubic-bezier(.2,.75,.25,1)'}));
}

function aufraeumen() {
  const f = flug;
  if (!f) return;
  flug = null;
  clearTimeout(f.timer);
  clearTimeout(f.notfall);
  clearTimeout(f.ende);
  removeEventListener('keydown', taste, true);
  for (const a of f.anim) a.cancel();
  f.root.remove();
  f.tile.classList.remove('fliegt');
}

function abbrechen() {
  if (!flug) return;
  diag('Flug abgebrochen');
  aufraeumen();
}

// Tipp oder Taste: sofort ans Ziel
function ueberspringen() {
  const f = flug;
  if (!f) return;
  if (!f.nav) { f.nav = true; location.hash = f.href; }
  for (const a of landung) a.finish();
  aufraeumen();
}

function taste(e) {
  if (!flug || MOD.has(e.key) || e.ctrlKey || e.metaKey || e.altKey || /^F\d{1,2}$/.test(e.key)) return;
  e.preventDefault();
  ueberspringen();
}

// Aus rahmen.js beim Wechsel der Ansicht gerufen. true: der Flug landet hier, rahmen.js macht keinen eigenen Übergang.
// Sonst die kurze Version: das Bild setzt sich, die Seite kommt mit dem Übergang aus rahmen.js.
function landen(neu, alt, el) {
  for (const a of landung.splice(0)) a.cancel();
  if (flug && flug.view === neu && !flug.gelandet) { anfliegen(el); return true; }
  if (flug) abbrechen();
  if (satz && sekZu(neu) === satz.sek && sekZu(alt) !== satz.sek) setzen(satz);  // zwischen Ansichten mit demselben Bild bleibt es ruhig stehen
  return false;
}

document.addEventListener('click', e => {
  if (flug || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest?.('.tiles a.tcl');
  const tile = a?.closest('.tile');
  if (!tile || !bewegt()) return;
  const sek = Object.keys(SEK).find(k => SEK[k].kachel && tile.classList.contains(SEK[k].kachel));
  const href = a.getAttribute('href') || '';
  if (!sek || !/^#[\w-]+$/.test(href) || href === location.hash) return;
  e.preventDefault();
  try { starten(a, tile, sek); } catch (err) {
    diag('Flug ging nicht: ' + err);
    aufraeumen();
    location.hash = href;
  }
});
// Zurück während des Flugs oder ein anderes Ziel: Flug abbrechen. Läuft nach dem Wechsel der Ansicht (index.html).
addEventListener('popstate', () => { if (flug && !flug.nav) abbrechen(); });
addEventListener('hashchange', () => {
  const f = flug;
  if (!f) return;
  if (window.anlageZiel?.v !== f.view) abbrechen();
  else if (!f.gelandet) anfliegen(document.getElementById('v-' + f.view));
});
addEventListener('pageshow', e => { if (e.persisted) abbrechen(); });

// Hintergrund: gleich beim Laden und bei jedem Wechsel der Ansicht (vor landen)
const fern = () => hg.classList.toggle('fern', scrollY > 40);
zeigen(document.body.dataset.view);
addEventListener('ansicht', e => { zeigen(e.detail?.v); requestAnimationFrame(fern); });
addEventListener('scroll', fern, {passive: true});
if ('ResizeObserver' in window) {
  const ro = new ResizeObserver(messen);
  for (const x of [hg, document.getElementById('eil'), document.querySelector('.nav')]) if (x) ro.observe(x);
} else addEventListener('resize', messen);

const nachziehen = sek => () => { if (satz?.sek === sek) zeigen(SEK[sek].view); };
window.anlageFlug = {bild, SEK, landen, metall: nachziehen('edelmetalle'), krypto: nachziehen('krypto')};
})();
