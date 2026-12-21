/* Anlage-Vergleich: Bilder der Vergleiche und der Flug in sie hinein.
   Jeder Vergleich hat ein eigenes, gezeichnetes Bild (SVG, keine Fotos): unten rechts auf seiner Kachel der Startseite
   und als breites Banner oben auf seiner Seite. Das Banner zeigt dasselbe Bild, nach links weitergezeichnet. */
(() => {
'use strict';
// Bereich → Kachel-Klasse auf der Startseite und Ansicht (#v-…)
const SEK = {
  fonds: {kachel: 't-fonds', view: 'fonds'},
  aktien: {kachel: 't-ak', view: 'aktien'},
  tagesgeld: {kachel: 't-tg', view: 'tagesgeld'},
  festgeld: {kachel: 't-fg', view: 'festgeld'},
  anleihen: {kachel: 't-an', view: 'anleihen'},
  edelmetalle: {kachel: 't-em', view: 'edelmetalle'},
  aa: {kachel: 't-aa', view: 'aa'},
  bauspar: {kachel: 't-bsv', view: 'bauspar'},
  darlehen: {kachel: 't-dl', view: 'darlehen'},
  meine: {kachel: '', view: 'meine'},
};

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
const funkeln = (x, y, s, o = .9) => {
  const [a, b] = [R(x), R(y)];
  return `<path d="M${a} ${R(y - s)}Q${a} ${b} ${R(x + s)} ${b}Q${a} ${b} ${a} ${R(y + s)}Q${a} ${b} ${R(x - s)} ${b}Q${a} ${b} ${a} ${R(y - s)}Z" fill="currentColor" opacity="${o}"/>`;
};
const schatten = (cx, cy, rx, ry, o = .22) => `<ellipse cx="${R(cx)}" cy="${R(cy)}" rx="${rx}" ry="${ry}" fill="#000" opacity="${o}"/>`;
const glanz = (g, farbe = 'currentColor', o = .5) =>
  `<radialGradient id="${g('gl')}"><stop offset="0" stop-color="${farbe}" stop-opacity="${o}"/><stop offset="1" stop-color="${farbe}" stop-opacity="0"/></radialGradient>`;
const leuchten = (g, cx, cy, r) => `<circle cx="${R(cx)}" cy="${R(cy)}" r="${R(Math.min(r, cy - 1))}" fill="url(#${g('gl')})"/>`;
const deckung = (x, ox, i) => R(ox > 0 ? klemm(.22 + .7 * x / ox, .22, .92) : klemm(.85 - i * .12, .3, .85));
// Münze von schräg oben: Oberseite um (cx, y), Rand d hoch
function muenze(cx, y, rx, ry, d, farbe = 'currentColor') {
  const l = R(cx - rx);
  return `<path d="M${l} ${R(y)}v${d}a${rx} ${ry} 0 0 0 ${R(2 * rx)} 0v${-d}Z" fill="${farbe}" fill-opacity=".52"/>` +
    `<path d="M${l} ${R(y + d)}a${rx} ${ry} 0 0 0 ${R(2 * rx)} 0" fill="none" stroke="${farbe}" stroke-width="1.3"/>` +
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

/* ---------- Die Bilder ----------
   Jedes Bild: viewBox 0 0 W 220, das Motiv in den rechten 360 Einheiten (ab ox = W − 360), links davon ruhiger
   weitergezeichnet. fx/fy: Brennpunkt, in den der Flug hineinführt. Ebenen: zb hinten, zm Motiv, zf vorn. */
const ZEICHNE = {
  fonds(W, g) { // Chart-Landschaft: steigende Linie bis zu einem hellen Punkt
    const ox = W - 360, z = zufall(11);
    const M = [[0, 204], [26, 198], [48, 201], [72, 186], [96, 189], [120, 170], [144, 173], [166, 150], [188, 156], [210, 131],
      [232, 136], [256, 108], [278, 112], [298, 82], [318, 56]].map(([x, y]) => [ox + x, y]);
    const fx = ox + 318, fy = 56;
    let P = M;
    if (ox > 0) { // Banner: dieselbe Kurve, nur über die ganze Breite gezogen
      P = [];
      for (let x = -12, i = 0; x < fx - 14; x += 24, i++) {
        const t = klemm(x / fx, 0, 1);
        P.push([x, R(klemm(200 - 144 * Math.pow(t, 2.3) + 7 * Math.sin(x / 47) + (z() - .5) * 13 * (1 - t * .5), 60, 212))]);
      }
      P.push([fx, fy]);
    }
    const linie = glatt(P);
    const B = [];
    for (let x = -20; x <= W + 40; x += 30) B.push([x, R(178 - 30 * x / W + 10 * Math.sin(x / 61) + 6 * Math.sin(x / 23 + 1))]);
    let gitter = '';
    for (const y of [62, 102, 142, 182]) gitter += `<path d="M0 ${y}H${W}"/>`;
    return {fx, fy,
      defs: glanz(g, 'currentColor', .55) + `<linearGradient id="${g('fl')}" gradientUnits="userSpaceOnUse" x1="0" y1="50" x2="0" y2="220"><stop offset="0" stop-color="currentColor" stop-opacity=".42"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient>`,
      zb: `<g fill="none" stroke="currentColor" stroke-opacity=".1">${gitter}</g>` +
        `<path d="${glatt(B)}L${W + 40} 220L-20 220Z" fill="currentColor" opacity=".07"/>` + leuchten(g, fx, fy, 86),
      zm: `<path d="${linie}L${R(P[P.length - 1][0])} 220L${R(P[0][0])} 220Z" fill="url(#${g('fl')})"/>` +
        `<path d="${linie}" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>` +
        [P.length - 13, P.length - 9, P.length - 5].filter(i => i > 0).map(i => `<circle cx="${R(P[i][0])}" cy="${R(P[i][1])}" r="2.8" fill="currentColor" opacity=".8"/>`).join(''),
      zf: `<circle cx="${fx}" cy="${fy}" r="22" fill="none" stroke="currentColor" stroke-opacity=".22" stroke-width="1.2"/>` +
        `<circle cx="${fx}" cy="${fy}" r="12.5" fill="none" stroke="currentColor" stroke-opacity=".55" stroke-width="1.6"/>` +
        `<circle cx="${fx}" cy="${fy}" r="6.5" fill="currentColor"/>` +
        funkeln(ox + 292, 30, 6, .85) + funkeln(ox + 346, 84, 4, .7) + funkeln(ox + 266, 66, 3, .55),
    };
  },
  aktien(W, g) { // Kerzen-Chart, grün und rot, die letzte Kerze leuchtet
    const ox = W - 360, z = zufall(23), st = 31.33;
    const K = [[196, 184, 178, 202], [184, 190, 180, 196], [190, 168, 162, 194], [168, 160, 150, 172], [160, 172, 156, 178],
      [172, 140, 134, 176], [140, 128, 118, 146], [128, 138, 122, 144], [138, 100, 94, 142], [100, 64, 52, 104]].map((k, i) => [ox + 40 + i * st, ...k]);
    const V = [];
    if (ox > 0) { // Banner: alle Kerzen neu, steigend über die ganze Breite; die letzte bleibt die helle Kerze
      const n = Math.floor((ox + 40 + 9 * st - 6) / st) + 1;
      let c = 206;
      for (let i = 0; i < n - 1; i++) {
        const t = i / (n - 1), ziel = 204 - 132 * Math.pow(t, 2.2);
        const o = c, cl = R(klemm(ziel + (z() - .5) * 16, 60, 210));
        V.push([ox + 40 + 9 * st - (n - 1 - i) * st, o, cl, R(Math.min(o, cl) - 2 - z() * 7), R(Math.min(218, Math.max(o, cl) + 2 + z() * 7))]);
        c = cl;
      }
      const o = c, cl = R(Math.min(64, o - 10));
      K.length = 0;
      K.push([ox + 40 + 9 * st, o, cl, R(cl - 12), R(o + 4)]);
    }
    const kerze = ([x, o, cl, h, l], op = 1) => {
      const f = cl <= o ? '#8ff0a4' : '#ffb3ad';
      return `<g opacity="${op}"><path d="M${R(x)} ${h}V${l}" stroke="${f}" stroke-width="2" stroke-linecap="round"/>` +
        `<rect x="${R(x - 7)}" y="${Math.min(o, cl)}" width="14" height="${R(Math.max(2.5, Math.abs(o - cl)))}" rx="2.5" fill="${f}"/></g>`;
    };
    const A = [...V, ...K], S = A.map((k, i) => {
      const t = A.slice(Math.max(0, i - 2), i + 1);
      return [k[0], R(t.reduce((s, x) => s + x[2], 0) / t.length)];
    });
    const fx = ox + 40 + 9 * st, fy = K[K.length - 1][3];
    let gitter = '';
    for (const y of [62, 102, 142, 182]) gitter += `<path d="M0 ${y}H${W}"/>`;
    return {fx, fy,
      defs: glanz(g, 'currentColor', .5),
      zb: `<g fill="none" stroke="currentColor" stroke-opacity=".1">${gitter}</g>` + leuchten(g, fx, 70, 78),
      zm: V.map(k => kerze(k, R(Math.max(.4, deckung(k[0], ox, 0))))).join('') + K.map(k => kerze(k)).join('') +
        `<path d="${glatt(S)}" fill="none" stroke="currentColor" stroke-opacity=".5" stroke-width="1.8" stroke-linecap="round"/>`,
      zf: `<circle cx="${R(fx)}" cy="${fy}" r="10" fill="none" stroke="currentColor" stroke-opacity=".5" stroke-width="1.4"/>` +
        `<circle cx="${R(fx)}" cy="${fy}" r="4.5" fill="currentColor"/>` + funkeln(ox + 300, 34, 5.5, .85) + funkeln(ox + 346, 74, 3.5, .7),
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
      zb: leuchten(g, ox + 312, 118, 84) + schatten(ox + 250, 207, 124, 8),
      zm: links + stapel(ox + 192, 206, 3) + stapel(ox + 250, 206, 6) + stapel(ox + 312, 206, 10) +
        `<path d="M${ox + 150} 176C${ox + 196} 136 ${a[0]} ${a[1]} ${b[0]} ${b[1]}" fill="none" stroke="currentColor" stroke-opacity=".85" stroke-width="2.6" stroke-linecap="round"/>` +
        `<path d="${pfeilspitze(a, b)}" fill="currentColor" opacity=".85"/>`,
      zf: funkeln(ox + 340, 100, 6) + funkeln(ox + 290, 90, 3.5, .7) + funkeln(ox + 352, 136, 3, .6),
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
      zb: wand + leuchten(g, cx, cy, 92) + schatten(tx + tw / 2, 208, 90, 6),
      zm: `<rect x="${tx}" y="${ty}" width="${tw}" height="${th}" rx="16" fill="currentColor" fill-opacity=".14" stroke="currentColor" stroke-opacity=".8" stroke-width="2.4"/>` +
        `<rect x="${tx + 12}" y="${ty + 12}" width="${tw - 24}" height="${th - 24}" rx="11" fill="currentColor" fill-opacity=".07" stroke="currentColor" stroke-opacity=".5" stroke-width="1.6"/>` +
        `<g fill="currentColor" opacity=".72">${[-36, -6, 24].map(d => `<rect x="${tx + 5}" y="${cy + d}" width="11" height="8" rx="2"/>`).join('')}` +
        `<rect x="${tx + tw - 4}" y="${ty + 26}" width="8" height="18" rx="2"/><rect x="${tx + tw - 4}" y="${ty + th - 44}" width="8" height="18" rx="2"/>` +
        `<rect x="${tx + 14}" y="${ty + th}" width="20" height="6" rx="2"/><rect x="${tx + tw - 34}" y="${ty + th}" width="20" height="6" rx="2"/></g>` +
        `<circle cx="${tx + tw - 32}" cy="${ty + 30}" r="8" fill="none" stroke="currentColor" stroke-opacity=".7" stroke-width="1.6"/><path d="M${tx + tw - 32} ${ty + 30}V${ty + 24}" stroke="currentColor" stroke-opacity=".7" stroke-width="1.6" stroke-linecap="round"/>` +
        `<circle cx="${cx}" cy="${cy}" r="36" fill="none" stroke="currentColor" stroke-opacity=".9" stroke-width="3.4"/>` +
        `<circle cx="${cx}" cy="${cy}" r="27" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-width="1.2"/>` +
        `<path d="${speichen}" stroke="currentColor" stroke-opacity=".9" stroke-width="3.4" stroke-linecap="round"/>` +
        `<g fill="currentColor">${griffe}</g><circle cx="${cx}" cy="${cy}" r="9" fill="currentColor"/>`,
      zf: funkeln(ox + 342, 46, 6) + funkeln(ox + 320, 30, 3.5, .7) + funkeln(tx + 20, ty + 22, 3, .6),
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
      zb: `<path d="M0 206H${W}" stroke="currentColor" stroke-opacity=".22"/>` + links + leuchten(g, cx, 128, 86) + schatten(cx, 209, 80, 6),
      zm: fahne('DE', ox + 214, 28, 90, g) + fahne('FR', ox + 262, 34, 90, g) + fahne('IT', ox + 310, 24, 90, g) +
        `<g transform="rotate(-4 ${cx} 134)">` +
        `<rect x="${ox + 196}" y="64" width="132" height="142" rx="6" fill="currentColor" fill-opacity=".1" stroke="currentColor" stroke-opacity=".8" stroke-width="2"/>` +
        `<rect x="${ox + 204}" y="72" width="116" height="126" rx="3" fill="none" stroke="currentColor" stroke-opacity=".5" stroke-width="1.6" stroke-dasharray=".1 3.6" stroke-linecap="round"/>` +
        `<rect x="${ox + 226}" y="84" width="72" height="7" rx="3.5" fill="currentColor" fill-opacity=".75"/>` +
        `<rect x="${ox + 216}" y="99" width="92" height="4" rx="2" fill="currentColor" fill-opacity=".35"/><rect x="${ox + 228}" y="108" width="68" height="4" rx="2" fill="currentColor" fill-opacity=".35"/>` +
        `<path d="M${cx - 8} 144L${cx - 13} 164L${cx - 7} 160L${cx - 3} 166L${cx} 146ZM${cx + 8} 144L${cx + 13} 164L${cx + 7} 160L${cx + 3} 166L${cx} 146Z" fill="currentColor" fill-opacity=".65"/>` +
        `<path d="${rosette(cx, 132, 19, 16, 16)}" fill="currentColor" fill-opacity=".92"/>` +
        `<circle cx="${cx}" cy="132" r="11" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="1.3"/>` +
        `<path d="M${ox + 204} 170H${ox + 320}" stroke="currentColor" stroke-opacity=".55" stroke-dasharray="3 3"/>${scheine}</g>`,
      zf: funkeln(ox + 296, 116, 5.5) + funkeln(ox + 230, 148, 3.2, .7) + funkeln(ox + 346, 62, 3.5, .7),
    };
  },
  edelmetalle(W, g) { // Goldbarren als Pyramide, davor eine Silbermünze
    const ox = W - 360, z = zufall(19);
    const barren = (x, y, o = 1, k = 1) => {
      const w = 80 * k, h = 24 * k, i = 8 * k, dx = 11 * k, dy = 10 * k;
      const P = (...p) => 'M' + p.map(([a, b]) => R(a) + ' ' + R(b)).join('L') + 'Z';
      return `<g opacity="${o}" stroke="#5c3d04" stroke-opacity=".55" stroke-width="1" stroke-linejoin="round">` +
        `<path d="${P([x, y], [x + w, y], [x + w - i, y - h], [x + i, y - h])}" fill="url(#${g('gv')})"/>` +
        `<path d="${P([x + w, y], [x + w + dx, y - dy], [x + w - i + dx, y - h - dy], [x + w - i, y - h])}" fill="url(#${g('gs')})"/>` +
        `<path d="${P([x + i, y - h], [x + w - i, y - h], [x + w - i + dx, y - h - dy], [x + i + dx, y - h - dy])}" fill="url(#${g('gt')})"/>` +
        `<path d="${P([x + i + 14 * k, y - h - 3 * k], [x + w - i - 10 * k, y - h - 3 * k], [x + w - i - 6 * k, y - h - 7 * k], [x + i + 18 * k, y - h - 7 * k])}" fill="none" stroke-opacity=".35"/></g>`;
    };
    const silber = (cx, cy, r, o = 1) => `<g opacity="${o}"><circle cx="${R(cx)}" cy="${R(cy)}" r="${r}" fill="url(#${g('si')})" stroke="#6f7a84" stroke-opacity=".7"/>` +
      `<circle cx="${R(cx)}" cy="${R(cy)}" r="${R(r * .77)}" fill="none" stroke="#6f7a84" stroke-opacity=".5"/>` +
      `<path d="${rosette(cx, cy, r * .33, r * .14, 5)}" fill="#7d8790" fill-opacity=".6"/></g>`;
    const liegend = (cx, cy, rx, o = 1) => `<ellipse cx="${R(cx)}" cy="${R(cy)}" rx="${rx}" ry="${R(rx * .3)}" fill="url(#${g('gv')})" stroke="#5c3d04" stroke-opacity=".5" opacity="${o}"/>`;
    let links = '';
    for (let x = ox + 128, i = 0; ox > 0 && x > -30; x -= 46, i++) {
      const o = deckung(x, ox, i), r = z();
      links += r < .4 ? liegend(x, 205, 14, o) : r < .75 ? silber(x, 193, 12, o) : barren(x - 24, 206, o, .6);
    }
    return {fx: ox + 270, fy: 147,
      defs: glanz(g, '#ffe7a3', .62) +
        `<linearGradient id="${g('gv')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbe08a"/><stop offset="1" stop-color="#d49b18"/></linearGradient>` +
        `<linearGradient id="${g('gs')}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b98410"/><stop offset="1" stop-color="#8a5e0a"/></linearGradient>` +
        `<linearGradient id="${g('gt')}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff7d6"/><stop offset="1" stop-color="#ffd56e"/></linearGradient>` +
        `<radialGradient id="${g('si')}" cx=".38" cy=".34" r=".75"><stop offset="0" stop-color="#fff"/><stop offset=".55" stop-color="#c9d1d8"/><stop offset="1" stop-color="#97a2ad"/></radialGradient>`,
      zb: leuchten(g, ox + 268, 150, 98) + schatten(ox + 262, 207, 104, 7, .28) + links,
      zm: barren(ox + 178, 204) + barren(ox + 262, 204) + barren(ox + 224, 176) + silber(ox + 166, 186, 20) + liegend(ox + 318, 208, 17),
      zf: funkeln(ox + 300, 134, 7, .95) + funkeln(ox + 246, 154, 4, .8) + funkeln(ox + 340, 174, 3.5, .7) + funkeln(ox + 184, 166, 3, .6),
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
        `<path d="${glatt(E)}" fill="none" stroke="currentColor" stroke-opacity=".35" stroke-width="2"/>` : '') + leuchten(g, fx, fy, 78) + schatten(ox + 265, 208, 86, 6),
      zm: `<rect x="${ox + 190}" y="50" width="150" height="154" rx="8" fill="currentColor" fill-opacity=".1" stroke="currentColor" stroke-opacity=".8" stroke-width="2"/>` +
        `<rect x="${ox + 206}" y="66" width="58" height="7" rx="3.5" fill="currentColor" fill-opacity=".75"/><rect x="${ox + 206}" y="79" width="84" height="4" rx="2" fill="currentColor" fill-opacity=".35"/>` +
        `<path d="${kurs}L${fx} 150L${ox + 204} 150Z" fill="currentColor" fill-opacity=".14"/>` +
        `<path d="M${ox + 204} 150H${ox + 326}" stroke="currentColor" stroke-opacity=".75" stroke-width="1.6" stroke-dasharray="5 4"/>` +
        `<path d="${kurs}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` +
        `<path d="M${ox + 198} 172H${ox + 332}" stroke="currentColor" stroke-opacity=".55" stroke-dasharray="3 3"/>${scheine}` +
        `<circle cx="${ox + 336}" cy="56" r="18" fill="currentColor" fill-opacity=".95"/>` +
        `<g fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"><circle cx="${ox + 330}" cy="50" r="3.2"/><circle cx="${ox + 342}" cy="62" r="3.2"/><path d="M${ox + 329} 65L${ox + 343} 47"/></g>`,
      zf: `<circle cx="${fx}" cy="${fy}" r="10" fill="none" stroke="currentColor" stroke-opacity=".5" stroke-width="1.4"/><circle cx="${fx}" cy="${fy}" r="5" fill="currentColor"/>` +
        funkeln(ox + 300, 84, 5) + funkeln(ox + 354, 96, 3.2, .7) + funkeln(ox + 214, 100, 3, .5),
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
      defs: glanz(g, LICHT, .55),
      zb: `<path d="${glatt(H)}L${W + 40} 220L-10 220Z" fill="currentColor" opacity=".07"/>` + leuchten(g, ox + 262, 100, 82) +
        `<path d="M0 206H${W}" stroke="currentColor" stroke-opacity=".4" stroke-width="1.5"/>` + links,
      zm: stapel(ox + 154, 206, 2, {rx: 15, ry: 4.8, d: 6, farbe: '#ffe39a'}) + stapel(ox + 180, 206, 4, {rx: 15, ry: 4.8, d: 6, farbe: '#ffe39a'}) +
        `<rect x="${ox + 290}" y="74" width="14" height="30" fill="currentColor" fill-opacity=".3" stroke="currentColor" stroke-opacity=".8" stroke-width="2"/>` +
        `<rect x="${ox + 206}" y="116" width="112" height="90" fill="currentColor" fill-opacity=".15" stroke="currentColor" stroke-opacity=".85" stroke-width="2.4" stroke-linejoin="round"/>` +
        `<path d="M${ox + 194} 122L${ox + 262} 62L${ox + 330} 122Z" fill="currentColor" fill-opacity=".28" stroke="currentColor" stroke-opacity=".95" stroke-width="2.6" stroke-linejoin="round"/>` +
        `<rect x="${ox + 248}" y="160" width="28" height="46" rx="3" fill="currentColor" fill-opacity=".3" stroke="currentColor" stroke-opacity=".85" stroke-width="1.6"/><circle cx="${ox + 270}" cy="184" r="1.8" fill="currentColor"/>` +
        `<rect x="${ox + 218}" y="136" width="22" height="22" rx="2" fill="currentColor" fill-opacity=".18" stroke="currentColor" stroke-opacity=".75" stroke-width="1.6"/>` + kreuz(ox + 218, 136, 22, 22) +
        `<rect x="${ox + 284}" y="136" width="22" height="22" rx="2" fill="${LICHT}" stroke="currentColor" stroke-opacity=".85" stroke-width="1.6"/>` + kreuz(ox + 284, 136, 22, 22) +
        `<circle cx="${ox + 262}" cy="96" r="10" fill="${LICHT}" stroke="currentColor" stroke-opacity=".9" stroke-width="2"/>` + kreuz(ox + 252, 86, 20, 20) +
        baum(ox + 346, 16, .95),
      zf: `<path d="M${ox + 297} 70c-9-8 7-13-1-21s7-12 1-19" fill="none" stroke="currentColor" stroke-opacity=".4" stroke-width="2" stroke-linecap="round"/>` +
        funkeln(ox + 232, 84, 4.5, .85) + funkeln(ox + 344, 108, 4, .8) + funkeln(ox + 286, 52, 2.8, .6),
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
      defs: glanz(g, 'currentColor', .55),
      zb: `<path d="M0 206H${W}" stroke="currentColor" stroke-opacity=".25"/>` + strasse + leuchten(g, cx, cy + 2, 88) + schatten(ox + 250, 188, 96, 7, .18),
      zm: `<rect x="${ox + 168}" y="110" width="96" height="12" rx="4" fill="currentColor" fill-opacity=".95"/>` +
        `<path d="M${ox + 170} 122v26h9v-9h9v14h9v-11h12v-20Z" fill="currentColor" fill-opacity=".95"/>` +
        `<rect x="${ox + 246}" y="104" width="10" height="24" rx="3" fill="currentColor"/>` +
        `<path d="${bogen}" fill="currentColor" fill-opacity=".95" fill-rule="evenodd"/>` +
        `<circle cx="${cx}" cy="${cy}" r="35" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="1.2"/>` +
        `<circle cx="${ox + 332}" cy="80" r="16" fill="none" stroke="currentColor" stroke-opacity=".8" stroke-width="3.2"/>` +
        `<path d="M${ox + 178} 113.5H${ox + 238}" stroke="#fff" stroke-opacity=".35" stroke-width="2" stroke-linecap="round"/>`,
      zf: funkeln(ox + 258, 70, 5.5) + funkeln(ox + 350, 130, 3.6, .7) + funkeln(ox + 222, 92, 3, .55),
    };
  },
  meine(W, g) { // Ringdiagramm in den Farben des Themas, daneben Konten-Kärtchen
    const ox = W - 360, z = zufall(7), cx = ox + 292, cy = 112;
    let ring = '', off = 0;
    [38, 26, 20, 16].forEach((t, i) => {
      ring += `<circle cx="${cx}" cy="${cy}" r="52" fill="none" stroke-width="22" pathLength="100" stroke-dasharray="${R(t - 1.4)} ${R(101.4 - t)}" stroke-dashoffset="${-off}" transform="rotate(-90 ${cx} ${cy})" style="stroke:var(--s${i + 1})"/>`;
      off += t;
    });
    let karten = '';
    for (let i = 0; i < 3; i++) {
      const y = 66 + i * 36;
      karten += `<rect x="${ox + 150}" y="${y}" width="84" height="28" rx="7" fill="currentColor" fill-opacity=".08" stroke="currentColor" stroke-opacity=".3" stroke-width="1.2"/>` +
        `<circle cx="${ox + 164}" cy="${y + 14}" r="5" style="fill:var(--s${i + 1})"/><rect x="${ox + 176}" y="${y + 9}" width="${44 - i * 8}" height="4.5" rx="2.2" fill="currentColor" fill-opacity=".5"/>` +
        `<rect x="${ox + 176}" y="${y + 17}" width="30" height="3.5" rx="1.7" fill="currentColor" fill-opacity=".25"/>`;
    }
    let links = '';
    for (let x = ox + 110, i = 0; ox > 0 && x > -30; x -= 64, i++) {
      let s = '';
      for (let j = 0; j < 4; j++) { const h = R(14 + z() * 40); s += `<rect x="${x + j * 11}" y="${R(204 - h)}" width="8" height="${h}" rx="2" style="fill:var(--s${j + 1})"/>`; }
      links += `<g opacity="${R(deckung(x, ox, i) * .7)}">${s}</g>`;
    }
    return {fx: cx, fy: cy,
      defs: glanz(g, 'currentColor', .4),
      zb: `<path d="M0 206H${W}" stroke="currentColor" stroke-opacity=".22"/>` + links + leuchten(g, cx, cy, 92) + schatten(cx, 200, 62, 5, .15),
      zm: karten + `<circle cx="${cx}" cy="${cy}" r="28" fill="currentColor" fill-opacity=".06"/>` + ring +
        `<path d="M${cx - 10} ${cy + 5}l10-10l10 10" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>`,
      zf: funkeln(cx + 50, cy - 58, 5.5) + funkeln(cx - 62, cy - 44, 3, .6) + funkeln(cx + 66, cy + 20, 3.2, .7),
    };
  },
};

let nr = 0;
// Bild eines Bereichs als SVG-Text. art: k Kachel, b Banner, f Flug (nur für eindeutige Kennungen); W: Breite der viewBox
function bild(sek, art = 'k', W = 360) {
  const zeichne = ZEICHNE[sek];
  if (!zeichne) return '';
  const pre = `fb-${sek}-${art}${++nr}`;
  const b = zeichne(W, n => pre + '-' + n);
  return `<svg class="bild b-${sek}" viewBox="0 0 ${W} 220" preserveAspectRatio="${W > 360 ? 'xMaxYMid slice' : 'xMidYMid meet'}" aria-hidden="true" focusable="false" ` +
    `data-fx="${R(b.fx)}" data-fy="${R(b.fy)}"><defs>${b.defs || ''}</defs><g class="zb">${b.zb}</g><g class="zm">${b.zm}</g><g class="zf">${b.zf}</g></svg>`;
}

// Bilder in die Kacheln und Banner über die Vergleiche setzen
for (const [sek, o] of Object.entries(SEK)) {
  const t = o.kachel && document.querySelector('.tiles .' + o.kachel);
  if (t && !t.querySelector(':scope > svg.bild')) t.insertAdjacentHTML('beforeend', bild(sek, 'k'));
  const h = document.querySelector(`#v-${o.view} header.hero`);
  if (h && !h.querySelector(':scope > .banner')) h.insertAdjacentHTML('afterbegin', `<div class="banner bn-${sek}" aria-hidden="true">${bild(sek, 'b', 1100)}</div>`);
}

/* ---------- Der Flug: von der Kachel in ihren Vergleich ----------
   Tippt man auf der Startseite eine Kachel an, wächst sie auf den ganzen Bildschirm, und man fliegt in ihr Bild hinein,
   auf seinen hellen Punkt zu. Dann wechselt die Ansicht, und die Seite kommt aus der Tiefe (landen, aus rahmen.js gerufen).
   Ein Tipp oder eine Taste springt sofort ans Ziel. Ohne Bewegung (Einstellung oder Gerät) gibt es keinen Flug. */
const NAV = 440;         // ms bis zum Wechsel der Ansicht: dann deckt die Ebene alles
const AUSBLENDEN = 440;  // ms, in denen die Ebene beim Landen verschwindet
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
  let farbe = cs.backgroundColor;
  if (cs.backgroundImage === 'none' && (farbe === 'transparent' || /,\s*0\)$/.test(farbe))) farbe = getComputedStyle(document.body).backgroundColor;
  grund.style.backgroundColor = farbe;
  grund.style.backgroundImage = cs.backgroundImage;
  const licht = document.createElement('div');
  licht.className = 'flug-licht';
  root.append(grund, licht);
  root.insertAdjacentHTML('beforeend', bild(sek, 'f'));
  const svg = root.lastElementChild;
  svg.style.cssText = `left:${R(rb.left)}px;top:${R(rb.top)}px;width:${R(rb.width)}px;height:${R(rb.height)}px`;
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
  spiel(grund, [
    {clipPath: `inset(${px(rt.top)} ${px(vw - rt.right)} ${px(vh - rt.bottom)} ${px(rt.left)} round ${cs.borderTopLeftRadius})`, opacity: 0},
    {opacity: 1, offset: .32},
    {clipPath: 'inset(0px 0px 0px 0px round 0px)', opacity: 1},
  ], {duration: 400, easing: 'cubic-bezier(.3,0,.15,1)', fill: 'forwards'});
  // 2. Das Bild: erst in die Mitte, dann immer schneller auf seinen hellen Punkt zu
  const s0 = Math.min(rb.width / 360, rb.height / 220);
  const fx = (rb.width - 360 * s0) / 2 + +svg.dataset.fx * s0, fy = (rb.height - 220 * s0) / 2 + +svg.dataset.fy * s0;
  svg.style.transformOrigin = `${R(fx)}px ${R(fy)}px`;
  const dx = R(vw / 2 - rb.left - fx), dy = R(vh / 2 - rb.top - fy), K = klemm(2.4 * Math.max(vw, vh) / rb.height, 6, 18);
  const zu = (k, o, op = 1) => ({transform: `translate(${dx}px,${dy}px) scale(${R(K ** k * 100) / 100})`, offset: o, opacity: op});
  spiel(svg, [
    {transform: 'translate(0px,0px) scale(1)', opacity: 1, easing: 'cubic-bezier(.3,0,.2,1)'},
    zu(.25, .3), zu(.42, .45), zu(.6, .6), zu(.8, .78, .55), zu(1, 1, 0),
  ], {duration: 900, fill: 'forwards'});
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
  f.ende = setTimeout(abbrechen, 3000);
  diag('Flug → ' + f.view);
}

// Ansicht wechseln, während die Ebene alles deckt
function navigieren() {
  const f = flug;
  if (!f || f.nav) return;
  f.nav = true;
  location.hash = f.href;
  // landet die Seite nicht (kein Übergang), die Ebene trotzdem ausblenden
  f.notfall = setTimeout(() => { if (flug === f && !f.gelandet) aufsetzen(null); }, 700);
}

// Landen: die Ebene blendet aus, das Banner-Bild setzt sich, die Seite kommt aus der Tiefe
function aufsetzen(el) {
  const f = flug;
  if (!f || f.gelandet) return;
  f.gelandet = f.nav = true;
  clearTimeout(f.timer);
  clearTimeout(f.notfall);
  const a = f.root.animate([{opacity: 1}, {opacity: 0}], {duration: AUSBLENDEN, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards'});
  f.anim.push(a);
  a.onfinish = () => { if (flug === f) aufraeumen(); };
  if (el) { setzen(el, 1.24, 860); kommen(el); }
  diag('Flug gelandet');
}

function kommen(el) {
  const o = `50% ${Math.round(Math.max(0, innerHeight * .42 - el.getBoundingClientRect().top))}px`;
  el.style.transformOrigin = o;
  const a = el.animate([{opacity: .25, transform: 'perspective(1400px) translate3d(0,0,-320px)'}, {opacity: 1, transform: 'perspective(1400px) translate3d(0,0,0)'}],
    {duration: 680, easing: 'cubic-bezier(.16,.84,.24,1)'});
  landung.push(a);
  a.onfinish = a.oncancel = () => { if (el.style.transformOrigin === o) el.style.transformOrigin = ''; };
}

// Das Banner-Bild setzt sich: es kommt etwas größer herein und schrumpft auf seinen Platz, um seinen hellen Punkt
function setzen(el, k = 1.1, ms = 720) {
  const svg = el?.querySelector('.banner > svg.bild');
  const w = svg?.clientWidth, h = svg?.clientHeight;
  if (!w || !h) return;
  const vb = svg.viewBox.baseVal, s = Math.max(w / vb.width, h / vb.height);
  svg.style.transformOrigin = `${R(w - vb.width * s + +svg.dataset.fx * s)}px ${R((h - vb.height * s) / 2 + +svg.dataset.fy * s)}px`;
  landung.push(svg.animate([{transform: `scale(${k})`, opacity: .35}, {transform: 'scale(1)', opacity: 1}], {duration: ms, easing: 'cubic-bezier(.2,.75,.25,1)'}));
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
// Sonst die kurze Version: nur das Banner-Bild setzt sich, die Seite kommt mit dem Übergang aus rahmen.js.
function landen(neu, alt, el) {
  for (const a of landung.splice(0)) a.cancel();
  if (flug && flug.view === neu && !flug.gelandet) { aufsetzen(el); return true; }
  if (flug) abbrechen();
  setzen(el);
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
  else if (!f.gelandet) aufsetzen(document.getElementById('v-' + f.view));
});
addEventListener('pageshow', e => { if (e.persisted) abbrechen(); });

window.anlageFlug = {bild, SEK, landen};
})();
