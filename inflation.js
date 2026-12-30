/* Anlage-Vergleich: Inflationsrechner für alle Bereiche, aufklappbar wie der Steuerrechner (steuer.js).
   Er zeigt, was dasselbe Geld auf einem Sparbuch wert wäre, was die Anlage bringt und was davon nach der Inflation übrig bleibt,
   alles in heutiger Kaufkraft. Wie der Steuerrechner ist er immer erst eingeklappt. Die Werte (Inflation, Zins auf dem Sparbuch) gelten für alle
   Bereiche; gespeichert werden sie mit den übrigen Einstellungen (rahmen.js).

   Ein Bereich zeigt den Rechner so:
     anlageInflation.zeige(element oder id, {name, mit, wo, jahre, wert, ein, ende, steuer, verlaengern, wann, hinweis, rund})
   name: Überschrift der Spalte („Tagesgeld“), mit: im Satz nach „mit“ („dem Tagesgeld“), wo: sonst „Auf dem Konto“, ihr: true spricht ein Paar an
   jahre: Dauer aus dem Bereich. wert(t): Wert nach t Jahren vor Steuern, ein(t): bis dahin eingezahlt.
   ende: true, wenn die Raten am Monatsende kommen (sonst am Anfang)
   steuer(t): Angaben für anlageSteuer.rechne. Ist der Steuerrechner darüber offen (inf-tg: stx-tg), zählt auf beiden Seiten, was nach Steuern bleibt.
     ertrag nur angeben, wenn er nicht Wert minus Einzahlung ist (Bausparen: Die Abschlussgebühr mindert die Steuer nicht)
   verlaengern: Die Jahre lassen sich hier weiterstellen (wert und ein rechnen dann über die Dauer des Bereichs hinaus);
     ein Text steht dann als Hinweis dabei
   wann: Text für das Ende („Mit 67“), sonst „Nach 10 Jahren“. rund: auf so viele Euro gerundet
   oder als HTML-Text, der erst aufgebaut wird, wenn er sichtbar ist:
     anlageInflation.markup(id, {...})
   oeffne(id) klappt ihn auf (aus der Suche). Ändert sich ein Wert, kommt das Ereignis „anlage-inflation“. */
(() => {
'use strict';
const zahl = v => typeof v === 'number' && isFinite(v) ? v : 0;

/* ---------- Zahlen aus der Statistik ----------
   Jahreswerte des Verbraucherpreisindex (2020 = 100, Statistisches Bundesamt, Tabelle bei zinsen-berechnen.de), die letzte Monatsrate
   (Statistisches Bundesamt, bei Stiftung Warentest) und der durchschnittliche Zins auf Spareinlagen (Bundesbank, bei tagesgeldvergleich.net).
   Neuere Werte kommen aus inflation/zahlen dazu (update_inflation.py), siehe ganz unten. */
const D = {
  vpi: {1991: 61.9, 1992: 65, 1993: 67.9, 1994: 69.7, 1995: 71, 1996: 72, 1997: 73.4, 1998: 74, 1999: 74.5, 2000: 75.5, 2001: 77, 2002: 78.1, 2003: 78.9, 2004: 80.2,
    2005: 81.5, 2006: 82.8, 2007: 84.7, 2008: 86.9, 2009: 87.2, 2010: 88.1, 2011: 90, 2012: 91.7, 2013: 93.1, 2014: 94, 2015: 94.5, 2016: 95, 2017: 96.4, 2018: 98.1,
    2019: 99.5, 2020: 100, 2021: 103.1, 2022: 110.2, 2023: 116.7, 2024: 119.3, 2025: 121.9},
  monat: {wert: 2.6, monat: '2026-11'},
  sparbuch: {wert: .78, monat: '2026-10'},
};
const letztes = () => Math.max(...Object.keys(D.vpi).map(Number));
const sprung = (a, b) => b / a > .95 && b / a < 1.15;  // so viel ändert sich der Index höchstens von Jahr zu Jahr
function neu(x) {
  if (!x || typeof x !== 'object') return false;
  const vorher = JSON.stringify(D);
  if (x.vpi && typeof x.vpi === 'object') {
    for (let j = letztes() + 1; zahl(x.vpi[j]) && sprung(D.vpi[j - 1], x.vpi[j]); j++) D.vpi[j] = x.vpi[j];
  }
  for (const [k, lo, hi] of [['monat', -5, 20], ['sparbuch', 0, 5]]) {
    const n = x[k];
    if (n && typeof n.wert === 'number' && n.wert >= lo && n.wert <= hi && /^20\d\d-(0[1-9]|1[0-2])$/.test(n.monat) && n.monat >= D[k].monat) D[k] = {wert: n.wert, monat: n.monat};
  }
  return JSON.stringify(D) !== vorher;
}
const daten = () => JSON.parse(JSON.stringify(D));

/* ---------- Einstellungen ---------- */
const STD = Object.freeze({rate: 2, spar: .5});
const GRENZE = {rate: [0, 8], spar: [.1, 1]};
const S = {...STD};
function uebernimm(x) {
  if (!x || typeof x !== 'object') return;
  for (const [k, [lo, hi]] of Object.entries(GRENZE)) if (typeof x[k] === 'number' && x[k] >= lo && x[k] <= hi) S[k] = Math.round(x[k] * 10) / 10;
}
try { uebernimm(JSON.parse(localStorage.getItem('anlageEinst') || 'null')?.infl); } catch {}
const zustand = () => ({...S});
let nachher = () => {};  // füllt die Kästen neu, siehe unten
function setzen(x, o = {}) {
  const vorher = JSON.stringify(S);
  uebernimm(x);
  if (JSON.stringify(S) === vorher) return false;
  nachher(o);
  return true;
}

/* ---------- Rechnen ---------- */
// Was ein Betrag, den es in t Jahren gibt, in heutigem Geld wert ist
const real = (v, t, rate = S.rate) => v / (1 + rate / 100) ** t;

// Monat für Monat: Das Sparbuch bekommt dieselben Einzahlungen am selben Tag wie die Anlage.
// pts: [Jahre, Anlage, Sparbuch, Eingezahlt], alles in heutiger Kaufkraft. w: {jahre, rate, spar} statt der eingestellten Werte; netto: nach Steuern
function rechne(o, w = {}) {
  const rate = zahl(w.rate ?? S.rate), spar = zahl(w.spar ?? S.spar), i = 1 + rate / 100, T = Math.max(1 / 365, zahl(w.jahre ?? o.jahre)), n = Math.ceil(T * 12 - 1e-9);
  const wert = t => zahl(o.wert(t)), ein = t => zahl(o.ein(t));
  let e = ein(0), s = e, er = e, vt = 0;
  const P = [[0, wert(0), s, e, er]];
  for (let m = 1; m <= n; m++) {
    const t = m === n ? T : m / 12, q = (1 + spar / 100) ** (t - vt), neu = ein(t), d = neu - e;
    s = o.ende ? s * q + d : (s + d) * q;
    er += d / i ** (o.ende ? t : vt);
    e = neu; vt = t;
    P.push([t, wert(t), s, e, er]);
  }
  // Steuern fallen am Ende an. Auf dem Weg dorthin zählt der Teil, der zum Gewinn bis dahin gehört, bei eigenem Ertrag der Teil der Zeit.
  // steuer(T) liefert die Angaben für den Steuerrechner oder {summe}: So viel Steuer ist es, anderswo ausgerechnet
  const st = typeof window.anlageSteuer?.rechne === 'function' ? window.anlageSteuer : null, netto = !!(o.steuer && w.netto && st);
  const nach = (k, opt) => {
    const eigen = zahl(opt?.ertrag), g = P[n][k] - e, ertrag = eigen || g, fertig = typeof opt?.summe === 'number';
    const x = !netto ? 0 : fertig ? zahl(opt.summe) : ertrag > 0 ? zahl(st.rechne({...opt, ertrag}).summe) : 0;
    return p => p[k] - (x ? x * (eigen || !(g > 0) ? p[0] / T : Math.min(1, Math.max(0, (p[k] - p[3]) / g))) : 0);
  };
  const A = nach(1, netto ? o.steuer(T) : null), B = nach(2, {freiJahre: T});
  const seite = f => { const konto = f(P[n]), r = konto / i ** T; return {konto, real: r, diff: r - er}; };
  const anlage = seite(A), sparbuch = seite(B), k = Math.ceil(n / 160);
  return {jahre: T, rate, spar, netto, anlage, sparbuch, ein: {konto: e, real: er}, mehr: anlage.real - sparbuch.real, preis: 100 * i ** T,
    pts: P.filter((p, m) => m % k === 0 || m === n).map(p => [p[0], A(p) / i ** p[0], B(p) / i ** p[0], p[4]])};
}
// Dieselbe Zeit zurück: Was ist aus der Kaufkraft von betrag geworden? Gerechnet mit den Jahreswerten
function rueckblick(jahre, betrag) {
  const J = Object.keys(D.vpi).map(Number), bis = Math.max(...J), n = Math.min(bis - Math.min(...J), Math.max(1, Math.round(zahl(jahre)))), von = bis - n, f = D.vpi[von] / D.vpi[bis];
  return {von, bis, jahre: n, wert: betrag * f, rate: ((1 / f) ** (1 / n) - 1) * 100};
}

const API = window.anlageInflation = {STD, zustand, setzen, daten, neu, real, rechne, rueckblick};
if (typeof document === 'undefined') return;  // beim Testen der Rechnung ohne Browser

/* ---------- Schreibweisen ---------- */
const NB = '\u00a0', ST = window.anlageSteuer;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const F0 = new Intl.NumberFormat('de-DE', {maximumFractionDigits: 0}), F1 = new Intl.NumberFormat('de-DE', {maximumFractionDigits: 1}), FX = new Intl.NumberFormat('de-DE', {maximumFractionDigits: 2});
const F2 = new Intl.NumberFormat('de-DE', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const pz = v => F1.format(v) + NB + '%';
const euro = (v, f) => f.format(v || 0).replace('-', '−') + NB + '€';
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const monatText = m => `${MONATE[m.slice(5) - 1]} ${m.slice(0, 4)}`;
const monatKurz = m => { const n = MONATE[m.slice(5) - 1]; return `${n.length > 4 ? n.slice(0, 3) + '.' : n} ${m.slice(0, 4)}`; };
// „10 Jahre“, „18 Monate“, „4 Jahre und 3 Monate“, „20 Tage“; dativ: nach „10 Jahren“
function dauer(t, dativ) {
  const n = (z, eins, viele) => `${F0.format(z)}${NB}${z === 1 ? eins : viele + (dativ ? 'n' : '')}`, m = Math.round(t * 12), j = Math.floor(m / 12);
  if (m < 2 && Math.abs(t * 12 - m) > .04 || !m) return n(Math.max(1, Math.round(t * 365)), 'Tag', 'Tage');
  if (m < 24 && m % 12) return n(m, 'Monat', 'Monate');
  return n(j, 'Jahr', 'Jahre') + (m % 12 ? ' und ' + n(m % 12, 'Monat', 'Monate') : '');
}
// Marken unter der Grafik: heute, dann in gleichen Schritten; n: so viele höchstens
function achse(T, n) {
  const M = T * 12, schritt = [1, 2, 3, 6, 12, 24, 60, 120, 240].find(s => M / s <= n) || 240, L = [[0, 'heute']];
  if (M < 2) return [...L, [T, dauer(T)]];
  for (let m = schritt; m <= M + .01; m += schritt) L.push([m / 12, m % 12 ? `${m}${NB}Mon.` : dauer(m / 12)]);
  return L;
}

/* ---------- Kasten ---------- */
const Q = [['Preise seit 1991', 'https://www.zinsen-berechnen.de/inflation/tabelle-inflationsrate.php'], ['Inflation zuletzt', 'https://www.test.de/Inflationsrate-aktuell-Oelpreisschock-treibt-Inflation-6293503-0/'],
  ['Zins auf Sparbüchern', 'https://www.tagesgeldvergleich.net/zinsradar/deutschland.html'], ['Ziel der EZB', 'https://www.ecb.europa.eu/mopo/strategy/pricestab/html/index.de.html']];
const FRAGE = 'Was ist dein Geld später noch wert?';
const K = new WeakMap();  // Kasten -> {o, jahre: hier gestellt oder null, alt: beim nächsten Sehen neu füllen, breite}
const TEXT = new Map();   // Angaben zu Kästen, die als HTML-Text entstehen (Funktionen passen nicht in ein Attribut)
const maxJahre = o => Math.max(40, Math.ceil(o.jahre));
// Das Jahr mit der höchsten Inflation der letzten zehn, als Beispiel zum Einstellen
function schlimmstes() {
  const b = letztes(), L = Array.from({length: 10}, (_, i) => b - i).filter(j => D.vpi[j - 1]).map(j => [(D.vpi[j] / D.vpi[j - 1] - 1) * 100, j]);
  return L.sort((x, y) => y[0] - x[0])[0];
}
const raten = () => { const [r, j] = schlimmstes(); return [[2, 'EZB-Ziel'], [D.monat.wert, monatKurz(D.monat.monat)], [r, j]].map(([v, t]) => [Math.round(Math.min(GRENZE.rate[1], Math.max(GRENZE.rate[0], v)) * 10) / 10, t]); };

function bauen(el) {
  const p = el.id, b = K.get(el), R = window.anlageRegler;
  el.classList.add('inf', 'gebaut');
  const spalte = (s, c) => `<div class="infs ${c}" data-s="${s}"><p class="infn"></p><b></b><p class="infd"></p><small></small></div>`;
  el.innerHTML = `<button type="button" class="stxk infk" id="${p}-k" aria-expanded="false" aria-controls="${p}-b">
      <span class="stxi infi" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3.5 6.5l6 6 4-4 7 7.5M20.5 10.5V16H15"/></svg></span>
      <span class="stxt"><b>Inflations&shy;rechner</b><small>${FRAGE}</small></span>
      <span class="tr stxtr" aria-hidden="true"></span>
    </button>
    <div class="stxb infb" id="${p}-b" role="group" aria-labelledby="${p}-k" hidden>
      <p class="infh" id="${p}-h"></p>
      <div class="infz">${spalte('spar', 's2')}${spalte('anlage', 's1')}</div>
      <p class="infu" id="${p}-u" aria-live="polite"></p>
      <div class="chart" id="${p}-c"></div>
      <ul class="legend infl" id="${p}-l"></ul>
      <div class="infr">
        ${R.html({id: p + '-ir', name: 'Inflation im Jahr', min: GRENZE.rate[0], max: GRENZE.rate[1], step: .1, wert: S.rate, text: pz})}
        <div class="gchips infc" id="${p}-ch" role="group" aria-label="Inflation einstellen wie"></div>
        <div class="infj" id="${p}-jw">${R.html({id: p + '-ij', name: 'Dauer', min: 1, max: maxJahre(b.o), step: 1, wert: 1, text: v => dauer(b.jahre ?? b.o.jahre ?? v)})}<button type="button" class="linkbtn infzu" id="${p}-zu" hidden></button></div>
        ${R.html({id: p + '-is', name: 'Sparbuchzins', min: GRENZE.spar[0], max: GRENZE.spar[1], step: .1, wert: S.spar, text: pz, unten: `<p class="hint" id="${p}-sh"></p>`})}
      </div>
      <p class="infp" id="${p}-p"></p>
      <p class="stxhin" id="${p}-hin"></p>
      <p class="stxhin infq">Quellen: ${Q.map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`).join(' · ')}</p>
    </div>`;
  breiten?.observe($(p + '-c'));
}

// Alle Zahlen, Texte und Regler; die Grafik zuletzt
function inhalt(el) {
  const b = K.get(el), o = b.o, p = el.id, q = s => $(p + s), r = b.r = rechne(o, {jahre: b.jahre ?? o.jahre, netto: ST.offen(p.replace(/^inf-/, 'stx-'))});
  // Beträge ab 1.000 € in ganzen Euro, darunter mit Cent; o.rund: so gerundet wie im Bereich. Unterschiede aus den gezeigten Zahlen, damit alles aufgeht
  const cent = Math.max(r.anlage.konto, r.sparbuch.konto, r.ein.konto) < 1000, k = cent ? 100 : 1 / (o.rund || 1), rd = v => Math.round(v * k) / k, g = b.geld = v => euro(rd(v), cent ? F2 : F0);
  const ein = rd(r.ein.real), T = r.jahre, plan = r.ein.konto - zahl(o.ein(0)) > .005, mit = o.mit || 'der Anlage', wer = o.ihr ? 'habt ihr' : 'hast du';
  q('-h').textContent = `${o.wann && b.jahre === null ? o.wann : 'Nach ' + dauer(T, true)}, in heutiger Kaufkraft`;
  const seite = (s, titel, x, wo) => {
    const e = el.querySelector(`.infs[data-s=${s}]`), d = rd(rd(x.real) - ein), n = e.querySelector('b'), t = e.querySelector('.infd');
    e.querySelector('.infn').textContent = titel;
    cancelAnimationFrame(n._r); n.dataset.v = x.real; n.textContent = g(x.real);
    t.textContent = d ? `${g(Math.abs(d))} Kaufkraft ${d > 0 ? 'gewonnen' : 'verloren'}` : 'Kaufkraft gehalten';
    t.dataset.r = d ? d > 0 ? 'plus' : 'minus' : '';
    e.querySelector('small').textContent = `${wo}: ${g(x.konto)}`;
  };
  seite('spar', `Sparbuch, ${pz(S.spar)}`, r.sparbuch, 'Auf dem Konto');
  seite('anlage', o.name, r.anlage, o.wo || 'Auf dem Konto');
  el.querySelector('.infz').style.setProperty('--n', Math.max(...[...el.querySelectorAll('.infs b')].map(n => n.textContent.length)));
  const mehr = rd(rd(r.anlage.real) - rd(r.sparbuch.real));
  q('-u').textContent = `Mit ${mit} ${wer} am Ende ${mehr ? `${g(Math.abs(mehr))} ${mehr > 0 ? 'mehr' : 'weniger'} Kaufkraft als` : 'genauso viel Kaufkraft wie'} mit dem Sparbuch.`
    + (plan ? ` Eingezahlt ${wer} bis dahin ${euro(r.ein.konto, cent ? F2 : F0)}, in heutiger Kaufkraft ${g(r.ein.real)}.` : '');
  // Was Preise machen: von heute aus und im Rückblick über dieselbe Zeit
  const betrag = plan ? 1e4 : r.ein.konto, z = rueckblick(T, betrag), f = betrag < 1000 ? F2 : F0;
  q('-p').textContent = (S.rate ? `Was heute 100${NB}€ kostet, kostet in ${dauer(T, true)} ${euro(r.preis, r.preis < 101 ? F2 : F0)}. ` : 'Ohne Inflation bleiben die Preise gleich. ')
    + `So war es zuletzt: ${euro(betrag, f)} aus dem Jahr ${z.von} hatten ${z.bis} nur noch die Kaufkraft von ${euro(z.wert, f)} (${pz(z.rate)} Inflation${z.jahre > 1 ? ' im Jahr' : ''}).`;
  const laenger = b.jahre !== null && b.jahre > o.jahre + .01;
  q('-hin').textContent = [r.netto ? 'Gerechnet nach Steuern, wie im Steuerrechner eingestellt.' : o.steuer ? 'Gerechnet vor Steuern.' : '',
    laenger ? typeof o.verlaengern === 'string' ? o.verlaengern : `Nach ${dauer(o.jahre, true)} geht es in der Rechnung genauso weiter.` : '', o.hinweis, 'In Wirklichkeit schwanken Inflation und Zinsen.'].filter(Boolean).join(' ');
  // Regler: Sie gelten überall, also auch hier mitgehen
  const R = window.anlageRegler, j = q('-ij');
  q('-jw').hidden = !o.verlaengern;
  if (+j.max !== maxJahre(o)) j.max = maxJahre(o);
  R.setzen(p + '-ij', Math.max(1, Math.round(T)));
  R.setzen(p + '-ir', S.rate);
  R.setzen(p + '-is', S.spar);
  q('-zu').hidden = b.jahre === null || Math.abs(b.jahre - o.jahre) < .01;
  q('-zu').textContent = `Wie oben: ${dauer(o.jahre)}`;
  q('-sh').textContent = `Im Schnitt ${FX.format(D.sparbuch.wert)}${NB}% (${monatText(D.sparbuch.monat)})`;
  q('-ch').innerHTML = raten().map(([v, t]) => `<button type="button" data-rate="${v}" aria-pressed="${v === S.rate}">${esc(t)}: ${pz(v)}</button>`).join('');
  zeichnen(el);
}

// Grafik: Anlage, Sparbuch und Eingezahltes in heutiger Kaufkraft. Der Ausschnitt umfasst immer 1 bis 3 % Inflation: So bewegen sich beim Schieben die Linien, nicht die Skala
function zeichnen(el) {
  const b = K.get(el), o = b.o, r = b.r, box = $(el.id + '-c'), linie = window.anlage?.chartLinie;
  if (!r) return;
  if (!linie) { addEventListener('load', () => zeichnen(el), {once: true}); return; }
  const reihe = (n, name, cls) => ({name, cls, pts: r.pts.map(p => [p[0], p[n]])});
  const rand = [1, 3].flatMap(rate => rechne(o, {jahre: r.jahre, rate, netto: r.netto}).pts.flatMap(p => p.slice(1))), y = [Math.min(...rand), Math.max(...rand)];
  const klein = y[1] - y[0] < 8 && y[1] < 1000, gross = v => Math.abs(v) >= 1e6 ? `${FX.format(v / 1e6)}${NB}Mio.${NB}€` : euro(v, klein ? F2 : F0);
  linie(box, [reihe(3, 'Eingezahlt', 'grau'), reihe(2, 'Sparbuch', 's2'), reihe(1, o.name, 's1')], {fmt: b.geld, tick: gross, y, band: [0, 1], letzteOben: true, h: box.clientWidth < 560 ? 200 : 240,
    xt: n => achse(r.jahre, n), tl: t => t ? 'Nach ' + dauer(t, true) : 'Heute',
    label: `Kaufkraft über ${dauer(r.jahre)} in heutigem Geld. Am Ende: ${o.name} ${b.geld(r.anlage.real)}, Sparbuch ${b.geld(r.sparbuch.real)}, eingezahlt ${b.geld(r.ein.real)}.`});
  b.breite = box.clientWidth;
  $(el.id + '-l').innerHTML = `<li><i class="key s1"></i>${esc(o.name)}</li><li><i class="key s2"></i>Sparbuch</li><li><i class="key grau"></i>Eingezahlt</li>${box.querySelector('.bd') ? '<li><i class="infv"></i>Verlorene Kaufkraft</li>' : ''}`;
}
// Beim Aufklappen: Zahlen zählen hoch, Linien laufen von heute los
function auftritt(el) {
  const b = K.get(el);
  for (const n of el.querySelectorAll('.infs b')) { const v = +n.dataset.v; n.dataset.v = 0; ST.zaehlen(n, v, true, b.geld); }
  for (const l of $(el.id + '-c').querySelectorAll('path.ln')) {
    const L = Math.ceil(l.getTotalLength()) + 1;
    l.animate([{strokeDasharray: `${L} ${L}`, strokeDashoffset: L}, {strokeDasharray: `${L} ${L}`, strokeDashoffset: 0}], {duration: 850, delay: 160, easing: 'cubic-bezier(.35,.1,.25,1)', fill: 'backwards'});
  }
  for (const f of $(el.id + '-c').querySelectorAll('.bd,.dot:not(.xd)')) f.animate([{opacity: 0, offset: 0}], {duration: 420, delay: 780, fill: 'backwards'});
}

function fuellen(el, anim) {
  const b = K.get(el), knopf = $(el.id + '-k'), body = $(el.id + '-b');
  if (!b || !knopf || !body) return;
  const da = ST.sichtbar(el), auf = AUF.hat(el.id);
  b.alt = auf && !da;
  knopf.setAttribute('aria-expanded', String(auf));
  knopf.querySelector('small').textContent = auf ? 'Ausblenden' : FRAGE;
  if (auf && da && !body.hidden) inhalt(el);
  ST.klappen(el, body, auf, anim, {inhalt: () => { if (da) inhalt(el); }, dabei: () => auftritt(el)});
}
function zeige(el, o) {
  if (typeof el === 'string') el = $(el);
  if (!el) return;
  if (!o) { el.hidden = true; return; }
  const b = K.get(el);
  // Andere Dauer im Bereich: Der Rechner geht wieder mit
  if (b) { if (Math.abs(b.o.jahre - o.jahre) > 1e-6) b.jahre = null; b.o = o; } else K.set(el, {o, jahre: null, alt: false, breite: 0});
  el.hidden = false;
  if (!el.classList.contains('gebaut')) bauen(el);
  fuellen(el, false);
}
const markup = (id, o) => { TEXT.set(id, o); return `<div class="inf" id="${esc(id)}" data-inf></div>`; };

// Kästen aus HTML-Text erst aufbauen, wenn sie zu sehen sind (z. B. eine aufgeklappte Zeile); offene Kästen füllen, sobald ihr Bereich zu sehen ist
let mRaf = 0;
function nachsehen() {
  mRaf = 0;
  AUF.pruefen();
  for (const el of document.querySelectorAll('.inf[data-inf]:not(.gebaut)')) if (TEXT.has(el.id) && ST.sichtbar(el)) zeige(el, TEXT.get(el.id));
  for (const el of document.querySelectorAll('.inf.gebaut.auf')) if (K.get(el)?.alt && ST.sichtbar(el)) fuellen(el, false);
}
new MutationObserver(() => { if (!mRaf) mRaf = requestAnimationFrame(nachsehen); })
  .observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['hidden']});
// Ändert sich die Breite (Fenster, Seitenleiste), wird die Grafik passend neu gezeichnet
const breiten = typeof ResizeObserver === 'function' ? new ResizeObserver(L => {
  for (const {target: c} of L) {
    const el = c.closest('.inf'), b = el && K.get(el);
    if (b?.breite && c.clientWidth && Math.abs(c.clientWidth - b.breite) > 1) requestAnimationFrame(() => { if (c.isConnected && c.clientWidth) zeichnen(el); });
  }
}) : null;

const AUF = ST.klappStand((id, anim) => { const el = $(id); if (el?.classList.contains('gebaut')) fuellen(el, anim); });  // auf und zu, je Kasten
// o.fest: was gerade bedient wird. Es bleibt an seinem Platz, auch wenn sich Kästen und Texte darüber ändern
nachher = o => ST.halten(o.fest, () => {
  for (const el of document.querySelectorAll('.inf.gebaut')) fuellen(el, el === o.panel);
  document.dispatchEvent(new CustomEvent('anlage-inflation', {detail: {...S, quelle: o.quelle || 'nutzer'}}));
});
for (const e of ['anlage-steuer', 'anlage-teilfrei']) document.addEventListener(e, () => { for (const el of document.querySelectorAll('.inf.gebaut')) fuellen(el, false); });

document.addEventListener('click', e => {
  const el = e.target.closest?.('.inf.gebaut'), b = el && K.get(el);
  if (!b) return;
  const knopf = e.target.closest('.infk'), wahl = e.target.closest('[data-rate]');
  if (knopf) {
    if (ST.bewegung()) knopf.querySelector('.infi').animate([{transform: 'rotateY(0deg) scale(1)'}, {transform: 'rotateY(180deg) scale(1.12)'}, {transform: 'rotateY(360deg) scale(1)'}], {duration: 620, easing: 'cubic-bezier(.3,.7,.2,1)'});
    ST.halten(knopf, () => AUF.stelle(el.id, !AUF.hat(el.id), true));
  } else if (wahl) {
    const i = [...wahl.parentElement.children].indexOf(wahl);
    setzen({rate: +wahl.dataset.rate}, {panel: el, fest: wahl.parentElement});
    $(el.id + '-ch').children[i]?.focus({preventScroll: true});
  } else if (e.target.closest('.infzu')) {
    const j = $(el.id + '-ij');
    b.jahre = null;
    ST.halten(j, () => inhalt(el));
    j.focus({preventScroll: true});
  }
});
document.addEventListener('input', e => {
  const el = e.target.closest?.('.inf.gebaut'), b = el && K.get(el), id = e.target.id;
  if (!b) return;
  if (id === el.id + '-ir') setzen({rate: +e.target.value}, {panel: el, fest: e.target});
  else if (id === el.id + '-is') setzen({spar: +e.target.value}, {panel: el, fest: e.target});
  else if (id === el.id + '-ij') { b.jahre = +e.target.value; ST.halten(e.target, () => inhalt(el)); }
});
Object.assign(API, {zeige, markup, dauer, oeffne: id => AUF.stelle(id, true, false), alleZu: AUF.alleZu});
// Alles zurücksetzen (Rädchen in der Seitenleiste), wie beim Steuerrechner. Auch die eigene Dauer je Kasten ist wieder die des Bereichs
(window.anlageStaende ||= []).push({stand: zustand, setzen(x) {
  AUF.alleZu();
  const L = [...document.querySelectorAll('.inf.gebaut')];
  for (const el of L) K.get(el).jahre = null;
  if (!setzen(x || STD, {quelle: 'reset'})) for (const el of L) fuellen(el, false);
}});

// Neuere Zahlen aus dem Datenlauf; ohne sie gelten die fest eingetragenen. Woher die Daten kommen, ist erst klar, wenn alle Skripte da sind
addEventListener('DOMContentLoaded', async () => {
  try {
    const db = window.anlageDb ? window.anlageDb() : await window.claude?.use('db');
    db?.doc('inflation/zahlen').onSnapshot(s => { if (s.exists && neu(s.data())) for (const el of document.querySelectorAll('.inf.gebaut')) fuellen(el, false); }, () => {});
  } catch {}
});
})();
