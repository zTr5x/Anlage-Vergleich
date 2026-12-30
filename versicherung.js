/* Versicherungen: die Übersicht (#versicherungen) mit „Welche Versicherung passt zu dir?“ und vier Bereiche, alle gleich aufgebaut:
   Dein Angebot (immer genau eines), Rechner, alle Angebote, Gut zu wissen.
   Was die Bereiche unterscheidet (Fragen, Felder, Texte), steht in versicherung-teile.js, gerechnet wird in versicherung-rechnen.js,
   was der Steuerrechner zeigt, macht versicherung-steuer.js.
   Die Angebote kommen aus versicherung/liste (update_versicherung.py).

   k ist überall der Bereich und die Vorsilbe seiner ids: rv Rentenversicherung, lv Lebensversicherung, rlv Risikoleben, bu Berufsunfähigkeit; vs ist die Übersicht. */
(() => {
'use strict';
const VS = window.anlageVers, R = window.anlageRente, KEY = 'versicherungen', K = ['rv', 'lv', 'rlv', 'bu'], ZEIGE = 12, VIELE = 1e6;
const $ = id => document.getElementById(id), D = () => window.anlage || (window.anlage = {});
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const ok = v => typeof v === 'number' && isFinite(v);
const NB = '\u00a0', NF = new Map();
const nf = (d, min = d) => { const k = d + '/' + min; let f = NF.get(k); if (!f) NF.set(k, f = new Intl.NumberFormat('de-DE', {minimumFractionDigits: min, maximumFractionDigits: d})); return f; };
const eur0 = v => ok(v) ? nf(0).format(Math.round(v) || 0).replace('-', '−') + NB + '€' : '–';
const eurG = v => ok(v) ? (Number.isInteger(v) ? eur0(v) : nf(2).format(v) + NB + '€') : '–';
const eur2 = v => ok(v) ? nf(2).format(v) + NB + '€' : '–';
const rund = v => Math.abs(v) < 1e4 ? Math.round(v / 10) * 10 : Math.round(v / 100) * 100;  // Beträge in vielen Jahren sind nie auf den Euro genau
const eurR = v => eur0(rund(v));
const pz = v => ok(v) ? nf(2).format(v) + NB + '%' : '–';                             // 0,32 %
const pz0 = v => ok(v) ? nf(2, 0).format(v).replace('-', '−') + NB + '%' : '–';       // 6 %
const weich = s => window.anlageVergleich.weich(s);  // lange Wörter lassen sich am Handy an der Wortfuge trennen
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9&]+/g, ' ').trim();
const und = L => L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' und ' + L[L.length - 1];
const fest = s => String(s).replace(/(\d) (€|%)/g, '$1' + NB + '$2');
const tag = (iso, lang) => { const t = typeof iso === 'string' ? Date.parse(iso.length === 10 ? iso + 'T12:00:00Z' : iso) : NaN; return t > 0 ? new Intl.DateTimeFormat('de-DE', {timeZone: 'Europe/Berlin', day: lang ? 'numeric' : '2-digit', month: lang ? 'long' : '2-digit', year: 'numeric'}).format(t) : ''; };
const heute = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; };
const link = (text, url) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(text)}</a>`;
const fmt = v => nf(0).format(Math.round(v));
const geld = el => { const s = el.value.replace(/[^\d,]/g, '').replace(',', '.'); return Math.max(0, Number(s) || 0); };

/* ---------- Bausteine ---------- */
const klein = (t, id) => `<p class="bshint"${id ? ` id="${id}"` : ''}>${t}</p>`;
const hin = t => t ? `<p class="avhin">${t}</p>` : '';
const fk = z => z ? `<span class="fk"><b>${esc(z[0])}</b><span>${esc(fest(z[1]))}</span></span>` : '<span class="fk"></span>';
const reihe = L => { const Z = L.filter(Boolean), punkt = Z.some(z => z[2]); return Z.length ? `<dl>${Z.map(([n, v, c]) => `<dt>${punkt ? `<i${c ? ` style="--c:var(--${c})"` : ''}></i>` : ''}${esc(n)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : ''; };
const balken = L => { const T = L.filter(([, v]) => v > 0); return T.length ? `<div class="segbar" role="img" aria-label="${esc(T.map(([n, v]) => `${n} ${eur0(v)}`).join(', '))}">${T.map(([, v, c]) => `<i style="--c:var(--${c});flex:${Math.round(v)} 0 0"></i>`).join('')}</div>` : ''; };
const vergleich = (L, f = eur0) => { const max = Math.max(...L.map(z => z[1]), 1); return `<div class="cmp">${L.map(([n, v, c]) => `<div class="cr"><span><b>${esc(n)}</b></span><i style="width:${Math.max(1, v / max * 100).toFixed(1)}%;--c:var(--${c})"></i><b>${f(v)}</b></div>`).join('')}</div>`; };
const wahl = (cls, name, L, an) => `<div class="${cls}" role="radiogroup">${L.map(([v, t]) => `<input type="radio" name="${name}" id="${name}-${v || 'alle'}" value="${v}"${v === an ? ' checked' : ''}><label for="${name}-${v || 'alle'}">${esc(t)}</label>`).join('')}</div>`;
const feld = (titel, inhalt, id) => `<fieldset class="ctl"${id ? ` id="${id}"` : ''}><legend>${esc(titel)}</legend>${inhalt}</fieldset>`;
// Ergebnis eines Schritts: Überschrift, große Zahl, Zeile darunter, der Rest als HTML
function zeig(k, n, kopf, zahl, unter, rest) {
  const e = $(`${k}-erg${n}`), z = e.querySelector('.avg2');
  e.querySelector('.avg1').textContent = kopf;
  z.textContent = zahl; z.style.setProperty('--n', zahl.length);
  e.querySelector('.avg3').textContent = unter;
  e.querySelector('.avr').innerHTML = fest(rest);
}
// Schreibt nur, wenn sich etwas geändert hat: Ein Knopf darin behält sonst seinen Fokus nicht
const steht = new WeakMap();
const setze = (el, html) => { if (steht.get(el) !== html) { steht.set(el, html); el.innerHTML = html; } };

/* ---------- Angaben ----------
   je Bereich q: Antworten aus „Dein Angebot“, r: Rechner (ang: gewähltes Angebot), f: Filter der Liste. A: alle Angebote */
const S = {uebersicht: {}, offen: new Set(), n: Object.fromEntries(K.map(k => [k, ZEIGE])), A: new Map(), da: false, fehler: '', stand: ''};
// Stand des Steuerrechners (st), Kirchensteuer als Teil der Einkommensteuer (k), Freibetrag und Abgeltungsteuer mit Soli und Kirchensteuer in Prozent
function steuern() {
  const st = window.anlageSteuer?.zustand?.() || {kirche: true, satz: 9, frei: 1000}, k = st.kirche ? st.satz / 100 : 0;
  return {st, k, frei: st.frei, abgelt: 100 * (1.055 + k) / (4 + k)};
}
const real = (v, t) => window.anlageInflation?.real(v, t) ?? v / 1.02 ** t;
const liste = k => [...S.A.values()].filter(a => a.b === k);
// ETF-Policen, die es für den Beitrag im Rechner gibt, die günstigste zuerst. Ändern sich die Angaben nicht, ist es dieselbe Liste
let P = {k: '', A: null, L: [], eff: new Map()};
function policen() {
  const {rate, ab, alter, rendite} = S.rv.r, p = {rate, jahre: ab - alter, rendite}, k = Object.values(p).join();
  if (P.k !== k || P.A !== S.A) P = {k, A: S.A, L: VS.guenstig(liste('rv').filter(a => a.art === 'etf'), p), eff: new Map(), p};
  return P.L;
}
// Kosten einer Police im Jahr, auch wenn der Beitrag für sie zu klein ist
function eff(a) {
  const x = policen().find(y => y.a === a);
  if (x) return x.eff;
  if (!P.eff.has(a.id)) P.eff.set(a.id, VS.effektiv({...P.p, k: a}));
  return P.eff.get(a.id);
}
const text = (id, t) => { const e = $(id); if (e && e.textContent !== t) e.textContent = t; };
const H = {esc, ok, NB, nf, eur0, eurG, eur2, eurR, rund, pz, pz0, und, link, hin, reihe, balken, vergleich, zeig, S, VS, R, real, steuern, heute, liste, policen, eff, text,
  hinweis: (k, f, t) => text(`${k}-${f}-h`, fest(t)),
  steuer: (k, e) => window.anlageSteuer?.zeige('stx-' + k, e ? {eigen: e} : null),
  inflation: (k, o) => window.anlageInflation?.zeige('inf-' + k, o && o.jahre > 0 ? {ihr: false, ende: true, rund: 100, ...o} : null)};
const {TEILE, uebersicht, wissen: WISSEN, wo, testWort, nachName} = window.anlageVersTeile(H);
for (const k of K) {
  const T = TEILE[k];
  S[k] = {q: {}, r: {...Object.fromEntries(Object.entries(T.r).map(([f, o]) => [f, o.wert])), ang: ''}, f: {art: '', anb: '', sort: T.sortieren[0][0], ort: false, online: false}};
  for (const [f, o] of Object.entries(T.r)) if (o.typ === 'geld') (window.anlageGeld ||= {})[`${k}-${f}`] = {max: 2.5 * o.chips[o.chips.length - 1], chips: o.chips};
}
const ANFANG = Object.fromEntries(K.map(k => [k, JSON.stringify(S[k])]));
const gebaut = new Set();
let davor = {};  // je Bereich die Angaben vor dem Zurücksetzen, für „Rückgängig“
window.anlageAnfang(S, ['uebersicht', ...K, 'offen', 'n'], () => { gebaut.clear(); davor = {}; speichern(); const k = ANSICHT[window.anlageZiel?.v]; if (k) bauen(k); });

const erlaubt = (o, v) => o.typ === 'regler' ? ok(v) && ((v >= o.min && v <= o.max) || (!!o.frei && v === 0)) : o.typ === 'geld' ? ok(v) && v >= 0 && v <= o.max : o.wahl.some(w => w[0] === v);
const antworten = (F, x) => Object.fromEntries(F.filter(f => f.art === 'haken' ? x?.[f.id] === true : f.wahl.some(w => w[0] === x?.[f.id])).map(f => [f.id, x[f.id]]));
// Manche Grenzen hängen von anderen Angaben ab: Die Rente beginnt zum Beispiel nie vor dem heutigen Alter
function begrenzen(k) {
  const r = S[k].r;
  for (const [f, g] of Object.entries(TEILE[k].grenzen?.(r) || {})) r[f] = Math.min(g.max ?? Infinity, Math.max(g.min ?? -Infinity, r[f]));
}
try {
  const x = JSON.parse(localStorage.getItem(KEY) || 'null');
  S.uebersicht = antworten(uebersicht.fragen, x?.uebersicht);
  for (const k of K) {
    const {q, r} = x?.[k] || {};
    S[k].q = antworten(TEILE[k].fragen, q);
    for (const [f, o] of Object.entries(TEILE[k].r)) if (erlaubt(o, r?.[f])) S[k].r[f] = r[f];
    if (typeof r?.ang === 'string') S[k].r.ang = r.ang.slice(0, 60);
    begrenzen(k);
  }
} catch {}
// Antworten zur Gesundheit (privat) bleiben nicht im Speicher des Browsers
function speichern() {
  const ohne = k => Object.fromEntries(Object.entries(S[k].q).filter(([id]) => !TEILE[k].fragen.find(f => f.id === id).privat));
  try { localStorage.setItem(KEY, JSON.stringify({uebersicht: S.uebersicht, ...Object.fromEntries(K.map(k => [k, {q: ohne(k), r: S[k].r}]))})); } catch {}
}
const gewaehlt = k => S.A.get(S[k].r.ang);
const wert = (k, f) => TEILE[k].wert ? TEILE[k].wert(f, S[k].r, gewaehlt(k)) : S[k].r[f];
// Gerechnet wird mit jedem Angebot; was der Anbieter nicht nennt, kommt aus dem Schnitt. Nur eine ETF-Police ganz ohne Kosten im Vergleich fällt weg
const rechenbar = a => a.art !== 'etf' || VS.hatKosten(a);

/* ---------- Angebote aus der Datenbank: Was nicht stimmt, bleibt weg ---------- */
const ARTEN = {rv: ['etf', 'fonds', 'misch', 'klassisch', 'sofort', 'ruerup'], lv: ['klassisch', 'fonds'], rlv: ['risiko'], bu: ['bu']};
const satz = v => typeof v === 'string' && !!v.trim(), zahl = v => ok(v) && v >= 0, adresse = v => typeof v === 'string' && /^https:\/\/[\w.-]+\//.test(v), an = v => v === true;
const listeAus = f => v => { const L = Array.isArray(v) ? v.filter(f) : []; return L.length ? L : undefined; }, alle = (o, F) => !!o && typeof o === 'object' && F.every(([k, f]) => f(o[k]));
const FELDER = [
  [zahl, 'min minEinmal maxAlter bp bpAb gp gpAb gpMin fix fixAb fixBis zp entn rp rpEin rfg rfa etf bis ff platz von einmalig rente100 ab todBis'], [an, 'depot sonder plan teil pause nurGz online ort jung'],
  [satz, 'text tod gesund stand'], [adresse, 'url pib'], [v => typeof v === 'string' && /^(fa:[\p{L}\d +-]{1,40}|[a-z0-9-]{1,40})$/u.test(v), 'logo'], [v => ['monat', 'einmal', 'beides'].includes(v), 'zahlung'],
  [v => alle(v, [['kosten', zahl], ['rente', zahl]]), 'tip'], [v => alle(v, [['jahr', zahl]]) && (zahl(v.l) || zahl(v.g)), 'zins'], [v => alle(v, [['wort', satz], ['heft', satz]]), 'test'],
];
const LISTEN = {
  punkte: satz, anlage: satz, summe: satz, zweck: satz, zuz: zahl, stufen: v => Array.isArray(v) && satz(v[0]) && satz(v[1]), quellen: v => alle(v, [['name', satz], ['url', adresse]]),
  empf: v => alle(v, [['wer', satz], ['wann', satz], ['was', satz]]), rating: v => alle(v, [['wer', satz], ['was', satz], ['note', satz]]),
  preise: v => alle(v, [['euro', zahl], ['alter', zahl]]) && (alle(v, [['summe', zahl], ['jahre', zahl]]) || alle(v, [['rente', zahl], ['bis', zahl], ['beruf', satz]])),
};
function gueltig(x) {
  if (!x || typeof x !== 'object' || typeof x.id !== 'string' || !Object.hasOwn(ARTEN, x.b) || !ARTEN[x.b].includes(x.art) || !new RegExp(`^${x.b}-[a-z0-9-]{1,40}$`).test(x.id) || !satz(x.anbieter) || !satz(x.name)) return null;
  const a = {id: x.id, b: x.b, art: x.art, anbieter: x.anbieter, name: x.name};
  for (const [f, L] of FELDER) for (const k of L.split(' ')) if (f(x[k])) a[k] = x[k];
  for (const k in LISTEN) { const L = listeAus(LISTEN[k])(x[k]); if (L) a[k] = L; }
  if (zahl(x.garantie)) a.garantie = x.garantie; else if (listeAus(zahl)(x.garantie)) a.garantie = x.garantie.filter(zahl);
  if (a.test) a.test = {wort: a.test.wort, heft: a.test.heft, ...(zahl(a.test.note) ? {note: a.test.note} : {}), teile: listeAus(t => Array.isArray(t) && satz(t[0]) && zahl(t[1]))(a.test.teile) || []};
  a.quellen ||= [];
  return a;
}
// Anbieter ohne freies Logo: ihr Name, so wie sie ihn selbst schreiben
const SCHILD = {'Deutsche Ärzteversicherung': 'Deutsche Ärzte', 'Die Bayerische': 'die Bayerische', 'Inter': 'INTER', 'MyLife': 'myLife'};
const logo = (a, cls) => D().anbieterLogo(a.logo, cls) || D().namensschild(a.anbieter, cls, SCHILD[a.anbieter]);

/* ---------- Seiten aufbauen ---------- */
const TEIL = {vs: [['finder', 'Was passt zu dir?'], ['alle', 'Alle vier'], ['wissen', 'Gut zu wissen']]};
for (const k of K) TEIL[k] = [['finder', 'Dein Angebot'], ['rechner', 'Rechner'], ['angebote', 'Angebote'], ['wissen', 'Gut zu wissen']];
const hash = k => k === 'vs' ? 'versicherungen' : TEILE[k].hash, ANSICHT = {versicherungen: 'vs', ...Object.fromEntries(K.map(k => [k, k]))};
const BILD = {  // 18 × 18, Linien
  vs: 'M2.6 9.2a6.4 6 0 0 1 12.8 0zM9 3.2V2M9 9.2v4.5a1.5 1.5 0 0 0 3 0', rv: 'M3.2 4.4h11.6v10H3.2zM3.2 7.6h11.6M6.3 2.8v2.6M11.7 2.8v2.6M7.2 11.1h3.6',
  lv: 'M9 14.9 3.7 9.5a3.3 3.3 0 0 1 4.7-4.7L9 5.4l.6-.6a3.3 3.3 0 0 1 4.7 4.7z', rlv: 'M9 2.5l5.5 2v4.1c0 3.3-2.2 5.6-5.5 7-3.3-1.4-5.5-3.7-5.5-7V4.5zM6.6 8.9l1.7 1.7 3.2-3.3', bu: 'M2.8 6.2h12.4v8.2H2.8zM6.6 6V4.6a1 1 0 0 1 1-1h2.8a1 1 0 0 1 1 1V6M9 8.3v4M7 10.3h4',
};
const bild = k => `<svg viewBox="0 0 18 18" aria-hidden="true"><path d="${BILD[k]}"/></svg>`;
const abschnitt = (k, t, titel, lead, inhalt) => `<section class="wrap sec avsec" id="${k}-${t}" aria-labelledby="${k}-h-${t}"><h2 id="${k}-h-${t}">${titel}</h2>${lead ? `<p class="lead2">${lead}</p>` : ''}${inhalt}</section>`;
const leiste = k => `<nav class="wrap avsprung" aria-label="Auf dieser Seite">${TEIL[k].map(([t, n]) => `<a href="#${hash(k)}-${t}">${n}</a>`).join('')}</nav>`;
const wissen = (k, L) => abschnitt(k, 'wissen', 'Gut zu wissen', '', `<div class="avfragen">${L.map(([t, h]) => `<details><summary>${t}</summary><div>${fest(h)}</div></details>`).join('')}</div>`);
const frage = (k, x, q) => {
  const id = `${k}-q-${x.id}`;
  return x.art === 'haken' ? `<div class="checks" id="${id}-box"><label for="${id}"><input type="checkbox" id="${id}"${q[x.id] ? ' checked' : ''}>${esc(x.titel)}</label></div>` : feld(x.titel, wahl(x.art, id, x.wahl, q[x.id]), id + '-box');
};
const finder = (k, F, q) => `<div class="card avs avfinder"><div class="avgrid"><form class="avin" id="${k}-ff" autocomplete="off" novalidate>${F.map(x => frage(k, x, q)).join('')}</form><div class="avferg" id="${k}-ferg" aria-live="polite"></div></div></div>`;
function eingabefeld(k, f) {
  const o = TEILE[k].r[f], id = `${k}-${f}`, v = wert(k, f), unten = o.unten === true ? klein('', id + '-h') : o.unten ? klein(fest(o.unten)) : '';
  const {name, min, max, step, text, marken} = o;
  return `<div class="vsf" id="${id}-box">${o.typ === 'regler' ? window.anlageRegler.html({id, name, min, max, step, wert: v, text, marken, unten})
    : o.typ === 'geld' ? `<div class="ctl"><label for="${id}">${esc(name)}</label><div class="unit"><input type="text" id="${id}" inputmode="numeric" autocomplete="off" value="${fmt(v)}"><span>€</span></div>${unten}</div>`
      : o.typ === 'wahl' ? `<div class="ctl"><label for="${id}">${esc(name)}</label><select id="${id}">${o.wahl.map(([w, t]) => `<option value="${w}"${w === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>${unten}</div>`
        : feld(name, wahl(o.typ, id, o.wahl, v) + unten)}</div>`;
}
// mehr: noch etwas unter den Feldern, weg: unter dem Ergebnis
const schritt = (k, n, [titel, felder, weg, mehr]) => `<section class="card avs" id="${k}-s${n}" aria-labelledby="${k}-sh${n}"><h3 class="avh" id="${k}-sh${n}"><i aria-hidden="true">${n}</i><span>${titel}</span></h3><div class="avgrid"><div class="avin">${felder.map(f => eingabefeld(k, f)).join('')}${mehr || ''}</div>
  <div class="averg" id="${k}-erg${n}"><div class="avgross" aria-live="polite"><p class="avg1"></p><p class="avg2"></p></div><div class="avteile"><p class="avg3"></p><div class="avr"></div></div>${weg || ''}</div></div></section>`;
function rechner(k) {
  const T = TEILE[k], n = `${k}-ang`, felder = F => F.map(f => eingabefeld(k, f)).join('');
  const reset = `<button type="button" class="pill ghost avreset" id="${k}-reset"><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3.5 9a5.5 5.5 0 1 0 1.7-4"/><path d="M3.2 2.8v3.4h3.4"/></svg>Alles zurücksetzen</button>`;
  const angebot = `<div class="ctl"><label id="${n}l" for="${n}q">Angebot</label><div class="combo" id="${n}box"><span class="cbl" id="${n}Logo"></span><input type="text" id="${n}q" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="${n}list" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done"><input type="hidden" id="${n}" value=""><ul class="lb" id="${n}list" role="listbox" aria-labelledby="${n}l" hidden></ul></div></div>`;
  return `<form id="${k}-form" autocomplete="off" novalidate><div class="card avwahl">${felder(T.oben)}<div class="avwo">${angebot}${reset}</div><p class="avstat" id="${k}-stat" role="status"></p><div class="avangf" id="${n}f" hidden></div></div>${T.davor || ''}${T.schritte.map((s, i) => schritt(k, i + 1, s)).join('')}</form>`
    + `<div class="stx" id="stx-${k}" hidden><div class="stxwahl">${felder(T.steuerfelder)}</div></div>`
    + (T.dazu ? `<div class="inf" id="inf-${k}" hidden></div>` : '') + '<p class="cnote">Eine Rechnung mit Annahmen, kein Angebot und keine Beratung.</p>';
}
function angeboteHtml(k) {
  const T = TEILE[k], f = S[k].f, online = T.fragen.some(x => x.id === 'wo' && x.wahl.some(w => w[0] === 'online')), haken = (id, t) => `<label><input type="checkbox" id="${k}-${id}"${f[id] ? ' checked' : ''}>${t}</label>`;
  return `<form class="filter" id="${k}-filter" autocomplete="off" novalidate>${T.arten.length ? feld('Art', wahl('chips', `${k}-art`, [['', 'Alle'], ...T.arten], f.art)) : ''}
    <div class="fgrid"><div class="ctl"><label for="${k}-anb">Anbieter</label><select id="${k}-anb"><option value="">Alle Anbieter</option></select></div>
    <div class="ctl"><label for="${k}-sort">Sortieren nach</label><select id="${k}-sort">${T.sortieren.map(([v, t]) => `<option value="${v}"${v === f.sort ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></div></div>
    <div class="checks">${haken('ort', 'Beratung vor Ort')}${online ? haken('online', 'Online abschließen') : ''}</div></form>
    <p class="fcount" id="${k}-zahl" aria-live="polite"></p><ol class="bsl avl" id="${k}-liste"></ol><button type="button" class="pill ghost avmehr" id="${k}-mehr" hidden></button>`;
}
const WAHL = {};  // Auswahlfeld „Angebot“ je Bereich
function bauen(k) {
  if (gebaut.has(k)) return;
  gebaut.add(k);
  const el = $(`${k}-inhalt`), T = TEILE[k];
  if (k === 'vs') {
    el.innerHTML = leiste(k) + abschnitt(k, 'finder', 'Welche Versicherung passt zu dir?', '', finder(k, uebersicht.fragen, S.uebersicht))
      + abschnitt(k, 'alle', 'Alle vier im Vergleich', '', `<ul class="vsarten" id="vs-arten">${K.map(x => `<li><a href="#${TEILE[x].hash}"><span class="vsi">${bild(x)}</span><span class="vsm"><b>${weich(TEILE[x].name)}</b><small>${TEILE[x].satz}</small></span><span class="vsz" id="vs-n-${x}"></span></a></li>`).join('')}</ul>`) + wissen(k, WISSEN);
  } else {
    el.innerHTML = leiste(k) + abschnitt(k, 'finder', 'Was passt am besten zu dir?', '', finder(k, T.fragen, S[k].q)) + abschnitt(k, 'rechner', T.titel, T.lead.rechner, rechner(k)) + abschnitt(k, 'angebote', 'Welche Angebote gibt es?', T.lead.angebote, angeboteHtml(k)) + wissen(k, T.wissen);
    const zurWahl = () => liste(k).filter(a => rechenbar(a) && (!T.zurWahl || T.zurWahl(a, S[k].r))).sort(nachName).map(a => { const [sub, r] = T.inListe(a); return {a, v: a.id, t: `${a.anbieter} – ${a.name}`, sub, r}; });
    WAHL[k] = window.anlageAuswahl(`${k}-ang`, () => [{v: '', t: 'Kein bestimmtes Angebot', immer: true, sub: T.wahltext}, ...zurWahl()], {chip: (x, cls) => x.a ? logo(x.a, cls) : '', leer: 'Kein Angebot gefunden'});
  }
  zeichnen(k);
}
function zeichnen(k) {
  if (k === 'vs') { for (const x of K) text('vs-n-' + x, S.A.size ? `${liste(x).length} Angebote` : ''); rat(); return; }
  felder(k); rechnen(k); anbieter(k); angebote(k); fragen(k);
}
function stand() { for (const k of ['vs', ...K]) text(k + '-stand', S.stand ? 'Stand: ' + tag(S.stand, true) : ''); }

/* ---------- Rechner ---------- */
// Felder passend zu den Angaben zeigen und auf ihren Wert stellen
function felder(k) {
  const T = TEILE[k], r = S[k].r, V = T.sicht(r, gewaehlt(k)), G = T.grenzen?.(r) || {};
  for (const [f, o] of Object.entries(T.r)) {
    const id = `${k}-${f}`, v = wert(k, f);
    $(id + '-box').hidden = V[f] === false;
    if (o.typ === 'regler') window.anlageRegler.setzen(id, v, G[f]);
    else if (o.typ === 'geld') { if (document.activeElement !== $(id)) $(id).value = fmt(v); }
    else if (o.typ === 'wahl') $(id).value = v;
    else $(`${id}-${v}`).checked = true;
  }
  $('stx-' + k).querySelector('.stxwahl').hidden = T.steuerfelder.every(f => V[f] === false);
  let nr = 0;
  T.stufen(r).forEach(([sichtbar, titel], i) => {
    const s = $(`${k}-s${i + 1}`), h = s.querySelector('.avh');
    s.hidden = !sichtbar;
    if (sichtbar) h.firstChild.textContent = ++nr;
    if (titel) h.lastChild.textContent = titel;
  });
  T.umbau?.(r);
  WAHL[k].set(gewaehlt(k) ? r.ang : '');
}
function rechnen(k) {
  const T = TEILE[k], r = S[k].r, a = gewaehlt(k), el = $(`${k}-angf`);
  T.rechnen(r, a);
  el.hidden = !a;
  if (!a) return;
  const x = T.angaben(a, r);
  setze(el, `<div class="avangz">${x.zahlen.filter(Boolean).slice(0, 4).map(fk).join('')}</div><p class="bshint">${esc(fest(x.text.join(' ')))}</p><p class="fglinks"><button type="button" class="linkbtn" data-zeige="${a.id}">Alle Einzelheiten</button>${zumAnbieter(a)}<button type="button" class="linkbtn" data-weg>Auswahl entfernen</button></p>`);
}
function eingabe(k, f, v, el) {
  const T = TEILE[k], r = S[k].r;
  r[f] = v;
  begrenzen(k);
  T.nach?.(f, r, gewaehlt(k));
  window.anlageSteuer.halten(el, () => { felder(k); rechnen(k); });
  speichern(); spaeter(k);
}
// Liste und Vorschlag hängen auch von den Angaben im Rechner ab. Beim Ziehen am Regler kommen sie erst nach, wenn er kurz steht
let uhr = 0, gelistet = null;
function spaeter(k) {
  clearTimeout(uhr);
  uhr = setTimeout(() => {
    if (!gebaut.has(k)) return;
    if (k === 'rv' && policen() !== gelistet) angebote(k);
    window.anlageSteuer.halten($(`${k}-rechner`), () => fragen(k, true));
  }, 120);
}
// q: die Antworten aus „Dein Angebot“, wenn die Wahl von dort kommt
function waehle(k, id, q = {}) {
  const T = TEILE[k], a = S.A.get(id), r = S[k].r, geht = !!a && rechenbar(a);
  r.ang = geht ? id : '';
  if (geht) { T.nimm(a, r, q); begrenzen(k); }
  felder(k); rechnen(k); speichern(); spaeter(k);
}
function damitRechnen(id, q) {
  const k = S.A.get(id)?.b;
  if (!k) return;
  waehle(k, id, q);
  springe(k, 'rechner');
}

/* ---------- Alles zurücksetzen ---------- */
// Baut den Bereich mit diesen Angaben neu auf. Der Knopf bleibt dabei an seiner Stelle im Bild und behält den Fokus
function aufbauen(k, json) {
  const knopf = () => $(`${k}-reset`), y = knopf().getBoundingClientRect().top;
  S[k] = JSON.parse(json); S.n[k] = ZEIGE;
  for (const id of [...S.offen]) if (id.startsWith(k + '-')) S.offen.delete(id);
  gebaut.delete(k); bauen(k); speichern();
  scrollBy({top: knopf().getBoundingClientRect().top - y, behavior: 'instant'});
  knopf().focus({preventScroll: true});
}
function zuruecksetzen(k) {
  const vorher = JSON.stringify(S[k]);
  aufbauen(k, ANFANG[k]);
  davor[k] = vorher;
  $(`${k}-stat`).innerHTML = 'Alles steht wieder auf Anfang. <button type="button" class="linkbtn">Rückgängig</button>';
}
// Wer danach weiterrechnet, braucht den Hinweis und das Rückgängig nicht mehr
const hinweisWeg = k => { if (davor[k]) { davor[k] = ''; $(`${k}-stat`).textContent = ''; } };

/* ---------- Angebote ---------- */
const HAEUSER = [[/(^|\.)test\.de$/, 'Zum Test ›'], [/(^|\.)finanztip\.de$/, 'Zu Finanztip ›'], [/(^|\.)finanzfluss\.de$/, 'Zu Finanzfluss ›'], [/(^|\.)(versicherungsbote|versicherungsjournal|verivox|my-finanzheld|morgenundmorgen|transparent-beraten|biallo|cash-online)\.(de|com)$/, 'Zur Quelle ›']];
const zumAnbieter = a => { if (!a.url) return ''; const h = a.url.split('/')[2]; return link((HAEUSER.find(([r]) => r.test(h)) || [0, 'Zum Anbieter ›'])[1], a.url); };
const passt = k => { const f = S[k].f; return a => (!f.art || TEILE[k].artPasst(a, f.art)) && (!f.anb || a.anbieter === f.anb) && (!f.ort || a.ort === true) && (!f.online || a.online === true); };
function anbieter(k) {
  const s = $(`${k}-anb`), L = [...new Set(liste(k).map(a => a.anbieter))].sort((a, b) => a.localeCompare(b, 'de')), f = S[k].f;
  if (S.da && f.anb && !L.includes(f.anb)) f.anb = '';
  setze(s, '<option value="">Alle Anbieter</option>' + L.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join(''));
  s.value = f.anb;
}
// Filter lösen, die Reihenfolge bleibt
function alleArten(k, anb = '') {
  Object.assign(S[k].f, {art: '', anb, ort: false, online: false});
  if ($(`${k}-art-alle`)) $(`${k}-art-alle`).checked = true;
  for (const f of ['ort', 'online']) if ($(`${k}-${f}`)) $(`${k}-${f}`).checked = false;
  anbieter(k);
}
function angebote(k) {
  const ul = $(`${k}-liste`), mehr = $(`${k}-mehr`), alle = liste(k), an = ul.contains(document.activeElement) && document.activeElement.closest('li').id;
  if (k === 'rv') gelistet = policen();
  const L = alle.filter(passt(k)).sort(S[k].f.sort === 'name' ? nachName : TEILE[k].ordnung(S[k].f.sort, S[k].r)), Z = L.slice(0, S.n[k]);
  ul.innerHTML = Z.map(zeile).join('') || `<li class="leer">${alle.length ? 'Kein Angebot passt zu dieser Auswahl. <button type="button" class="linkbtn" data-frei>Filter zurücksetzen</button>' : esc(S.fehler || (S.da ? 'Gerade sind hier keine Angebote gespeichert.' : 'Angebote werden geladen …'))}</li>`;
  text(`${k}-zahl`, !alle.length ? '' : L.length === alle.length ? `${alle.length} Angebote` : `${L.length} von ${alle.length} Angeboten`);
  mehr.hidden = L.length <= Z.length; mehr.textContent = `Alle ${L.length} zeigen`;
  if (an) $(an)?.querySelector('button').focus({preventScroll: true});
}
function zeile(a) {
  const auf = S.offen.has(a.id), T = TEILE[a.b], art = T.arten.length ? T.artName(a) : '', doppelt = art && norm(a.name).includes(norm(art).slice(0, 8));
  return `<li class="bsr${auf ? ' auf' : ''}" id="vsr-${a.id}"><button type="button" class="bsk" data-id="${a.id}" aria-expanded="${auf}" aria-controls="vsd-${a.id}">${logo(a, 'lg-row')}<span class="bsm"><b>${weich(a.anbieter)}</b><small>${weich(a.name + (art && !doppelt ? ' · ' + art : ''))}</small></span><span class="bsz">${T.spalten(a).map(fk).join('')}</span><svg class="bsch" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7.5 5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button><div class="bsd" id="vsd-${a.id}"${auf ? '' : ' hidden'}>${auf ? details(a) : ''}</div></li>`;
}
function klappe(b) {
  const a = S.A.get(b.dataset.id), auf = !S.offen.has(a.id), li = b.closest('li'), d = li.querySelector('.bsd');
  if (auf) S.offen.add(a.id); else S.offen.delete(a.id);
  li.classList.toggle('auf', auf); b.setAttribute('aria-expanded', String(auf));
  if (auf) d.innerHTML = details(a);
  d.hidden = !auf;
}
const block = (titel, L) => { const Z = L.filter(z => z && z[1]); return Z.length ? `<div class="bsb"><h4>${titel}</h4><dl>${Z.map(([n, v]) => `<dt>${weich(fest(n))}</dt><dd>${weich(fest(v))}</dd>`).join('')}</dl></div>` : ''; };
const vonBis = (v, ab, f) => ok(v) ? v === 0 ? 'Nichts' : ok(ab) && ab < v ? `${f(ab)} bis ${f(v)}` : f(v) : '', ja = v => v ? 'Ja' : '';
const beispiel = p => p.summe ? `${eur0(p.summe)} für ${p.jahre} Jahre, Alter ${p.alter}` : `${eur0(p.rente)} Rente bis ${p.bis}, Alter ${p.alter}, ${p.beruf}`;
// Alles, was über ein Angebot bekannt ist. Was fehlt, steht nicht da
function details(a) {
  const T = TEILE[a.b], g = a.garantie, preis = a.preise || [], tarife = new Set(preis.map(p => p.tarif)).size > 1;
  const B = [
    block('Kosten', [a.art === 'etf' && VS.hatKosten(a) ? [`Zusammen, bei ${eur0(S.rv.r.rate)} im Monat`, pz(eff(a)) + ' im Jahr'] : null, ['Vom Beitrag', vonBis(a.bp, a.bpAb, pz0)], ['Vom Guthaben im Jahr', vonBis(a.gp, a.gpAb, pz0) + (a.gpMin ? `, mindestens ${eur0(a.gpMin)}` : '')],
      ['Fest im Jahr', vonBis(a.fix, a.fixAb, eur0) + (a.fixBis ? `, ab ${eur0(a.fixBis)} Einzahlung nichts` : '')], ['Von Zuzahlungen', vonBis(a.zp, null, pz0)], ['Je Entnahme', vonBis(a.entn, null, eur0)], ['Von der Rente', vonBis(a.rp, null, pz0)],
      ['Zum Rentenbeginn', a.rpEin ? pz0(a.rpEin) + ' vom Guthaben' : ''], ['Abschluss über Honorarberater', a.einmalig ? eur0(a.einmalig) + ' einmalig' : '']]),
    block('Rente', [['Garantiert im Monat je 10.000 €', a.rfg ? eurG(a.rfg) : ''], ['Zurzeit im Monat je 10.000 €', a.rfa ? eurG(a.rfa) : ''], ['Im Monat für 100.000 €', a.rente100 ? eur2(a.rente100) : ''], ['Garantiert von den Beiträgen', g ? Array.isArray(g) ? g.map(v => nf(0).format(v)).join(', ').replace(/, (\S+)$/, ' oder $1') + ' %' : pz0(g) : ''],
      [`Laufende Verzinsung ${a.zins?.jahr}`, a.zins?.l ? pz0(a.zins.l) : ''], [`Gesamtverzinsung ${a.zins?.jahr}`, a.zins?.g ? pz0(a.zins.g) : '']]),
    block('Vertrag', [['Einzahlen', {monat: 'Jeden Monat', einmal: 'Einmalig', beides: 'Jeden Monat oder einmalig'}[a.zahlung]], ['Mindestens im Monat', a.min ? eur0(a.min) : ''], ['Mindestens einmalig', a.minEinmal ? eur0(a.minEinmal) : ''],
      ['Zuzahlungen', a.zuz ? a.zuz.length > 1 ? `${eur0(a.zuz[0])} bis ${eur0(a.zuz[1])}` : 'ab ' + eur0(a.zuz[0]) : ''], ['Höchstes Alter beim Abschluss', a.maxAlter ? String(a.maxAlter) : ''], ['Im Todesfall', a.tod], ['Gesundheit', a.gesund], ['Beitrag aussetzen', ja(a.pause)], ['Geld entnehmen', a.bis ? `bis ${a.bis} Jahre` : ''],
      ['Nur einen Teil als Rente nehmen', ja(a.teil)], ['Auszahlplan statt Rente', ja(a.plan)], ['Fonds ins eigene Depot holen', ja(a.depot)], ['Fonds sind bei einer Pleite geschützt', ja(a.sonder)], ['Geld für Erben in der Rente', a.nurGz ? 'nur in der Garantiezeit' : ''],
      ['Summe', a.summe ? und(a.summe.map(s => ({gleich: 'gleichbleibend', fallend: 'gleichmäßig fallend', kredit: 'sinkt mit dem Kredit'}[s] || ''))) : ''], ['Abschluss', wo(a)]]),
    block('Tests und Bewertungen', [['Stiftung Warentest', a.test ? testWort(a) : ''], ...(a.test?.teile || []).map(([n, v]) => [n, nf(1).format(v)]), ['Vergleich von Finanzfluss', a.platz ? `Platz ${a.platz} von ${a.von}` : ''],
      ['Finanztip, Kosten', a.tip ? nf(1, 0).format(a.tip.kosten) + ' von 100 Punkten' : ''], ['Finanztip, garantierte Rente', a.tip ? nf(1, 0).format(a.tip.rente) + ' von 100 Punkten' : ''], ...(a.rating || []).map(x => [`${x.wer}, ${x.was}`, x.note]), ...(a.empf || []).map(x => [`${x.wer}, ${x.wann}`, x.was])]),
    block('Preisbeispiele im Monat', [['Los geht es ab', a.ab ? eur2(a.ab) : ''], ...preis.map(p => [(tarife && p.tarif ? p.tarif + ': ' : '') + beispiel(p), eur2(p.euro)])]),
    a.stufen ? `<div class="bsb vsst"><h4>Stufen</h4><dl>${a.stufen.map(([n, t]) => `<dt>${esc(n)}</dt><dd>${weich(fest(t))}</dd>`).join('')}</dl></div>` : '',
  ].join('');
  const N = `${a.anbieter} ${a.name}`, Q = a.quellen.map(q => link(q.name, q.url)).join(' · ');
  return `${a.text ? `<p class="vstext">${esc(a.text)}</p>` : ''}<div class="bsg">${B}</div>${a.punkte ? `<ul class="bsn">${a.punkte.map(p => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}`
    + `<p class="fglinks">${window.anlageVergleich.knopf({key: 'vs:' + a.id, name: N})}${rechenbar(a) ? `<button type="button" class="linkbtn" data-rechne="${a.id}">Damit rechnen</button>` : ''}${zumAnbieter(a)}${a.pib ? link('Produktblatt (PDF) ›', a.pib) : ''}</p>`
    + `<p class="avq">Stand ${tag(a.stand || S.stand)}${Q ? ` · Quelle${a.quellen.length > 1 ? 'n' : ''}: ${Q}` : ''}</p>`;
}
// Ein Angebot aufgeklappt zeigen, auch wenn ein Filter es verdeckt
function zeige(id) {
  const a = S.A.get(id), k = a?.b;
  if (!a) return;
  S.offen.add(id); S.n[k] = VIELE;
  if (gebaut.has(k)) { if (!passt(k)(a)) alleArten(k); angebote(k); } else { if (!passt(k)(a)) Object.assign(S[k].f, {art: '', anb: '', ort: false, online: false}); bauen(k); }
  const los = () => requestAnimationFrame(() => { const li = $('vsr-' + id); if (!li) return; window.anlageRolle(li, {sofort: true}); li.querySelector('button').focus({preventScroll: true}); });
  if (window.anlageZiel?.v === k) los(); else { addEventListener('ansicht', los, {once: true}); location.hash = TEILE[k].hash; }
}

/* ---------- Dein Angebot: genau ein Vorschlag ---------- */
const sichtbar = (x, q) => !x.wenn || x.wenn(q), moeglich = (w, q) => !w[2] || w[2](q);
// Was zählt: die Antworten auf Fragen, die gerade zu sehen sind. Fehlt eine, ist es null
function antwort(F, q) {
  const a = {};
  for (const x of F) {
    if (!sichtbar(x, q)) continue;
    if (x.art === 'haken') a[x.id] = q[x.id] === true;
    else if (x.wahl.some(w => w[0] === q[x.id] && moeglich(w, q))) a[x.id] = q[x.id];
    else return null;
  }
  return a;
}
/* Bedingungen B aus versicherung-teile.js, die unwichtigste zuerst: [Name, Funktion, Art]. Passt kein Angebot zu allen, fallen möglichst wenige und möglichst
   unwichtige weg. Art 'wert': Dafür ist nichts veröffentlicht, 'satz': Der Name ist schon der ganze Satz */
function vorschlag(k, q) {
  const x = TEILE[k].suche(q, S[k].r), A = liste(k).filter(x.hart), B = x.B;
  for (let weg = 0; weg < 1 << B.length; weg++) {
    const L = A.filter(a => B.every(([, f], i) => weg >> i & 1 || f(a))).sort(x.ordnung);
    if (L.length) return {a: L[0], zahl: L.length, gruende: x.gruende, weg: B.filter((b, i) => weg >> i & 1 && !b[1](L[0])).reverse()};
  }
  return null;
}
const nochNichts = t => `<p class="avfleer">${esc(t)}</p>`;
function karte(k, q) {
  const T = TEILE[k], v = vorschlag(k, q);
  if (!v) return nochNichts('Dafür steht hier gerade kein Angebot.');
  const a = v.a, art = t => v.weg.filter(b => b[2] === t).map(b => typeof b[0] === 'function' ? b[0](a) : b[0]), fehlt = art(undefined), rechne = rechenbar(a);
  const nicht = [fehlt.length ? `Es passt nicht bei: ${und(fehlt)}.` : '', ...art('wert').map(t => `Für ${t} gibt es hier keinen veröffentlichten Wert.`), ...art('satz')].filter(Boolean).join(' ');
  return `<div class="avfk" data-angebot="${a.id}"><p class="avfh">${fehlt.length ? 'Am nächsten kommt' : 'Das passt zu dir'}</p><div class="avfz">${logo(a, 'lg-row')}<div><b>${weich(a.anbieter)}</b><span>${weich(a.name)}</span></div></div>${nicht ? `<p class="avfn">${esc(fest(nicht))}</p>` : ''}`
    + `<div class="avangz">${T.zahlen(a).filter(Boolean).slice(0, 4).map(fk).join('')}</div><ul class="avfw">${v.gruende(a, v.zahl).filter(Boolean).map(t => `<li>${esc(fest(t))}</li>`).join('')}</ul>`
    + `<div class="avfb">${rechne ? `<button type="button" class="pill" data-rechne="${a.id}">Damit rechnen</button>` : ''}<button type="button" class="${rechne ? 'linkbtn' : 'pill'}" data-zeige="${a.id}">Alle Einzelheiten</button>${zumAnbieter(a)}</div><p class="cnote">${esc(T.hinweis)}</p></div>`;
}
// still: Die Änderung kommt aus dem Rechner, dann liest ein Vorleseprogramm sie nicht vor
function fragen(k, still) {
  const T = TEILE[k], q = S[k].q, el = $(`${k}-ferg`);
  for (const x of T.fragen) {
    $(`${k}-q-${x.id}-box`).hidden = !sichtbar(x, q);
    for (const w of x.wahl || []) if (w[2]) { const i = $(`${k}-q-${x.id}-${w[0]}`), an = moeglich(w, q); i.disabled = !an; i.nextElementSibling.hidden = !an; }
  }
  const a = antwort(T.fragen, q);
  el.ariaLive = still ? 'off' : 'polite';
  setze(el, !a ? nochNichts('Beantworte die Fragen, dann steht hier das Angebot, das am besten zu dir passt.') : T.statt?.(a) || (liste(k).length ? karte(k, a) : nochNichts(S.fehler || (S.da ? 'Gerade sind hier keine Angebote gespeichert.' : 'Angebote werden geladen …'))));
}
// Übersicht: welche der vier zuerst wichtig ist
function rat() {
  const el = $('vs-ferg'), q = antwort(uebersicht.fragen, S.uebersicht), x = q && uebersicht.rat(q);
  setze(el, !x ? nochNichts('Beantworte die vier Fragen, dann steht hier, welche Versicherung zu dir passt.')
    : `<div class="avfk"${x.k ? ` data-angebot="${x.k}"` : ''}><p class="avfh">${x.kopf}${x.k ? '' : '.'}</p>${x.k ? `<div class="avfz"><span class="vsi">${bild(x.k)}</span><div><b>${weich(x.k === 'bu' ? 'Berufsunfähigkeitsversicherung' : TEILE[x.k].name)}</b></div></div>` : ''}<ul class="avfw">${x.warum.map(t => `<li>${fest(t)}</li>`).join('')}</ul>${x.k ? `<div class="avfb"><a class="pill" href="#${TEILE[x.k].hash}-finder">Passendes Angebot finden</a></div>` : ''}</div>`);
}

/* ---------- Eingaben ----------
   Alles hängt am Rahmen des Bereichs: So geht es auch, nachdem er neu aufgebaut wurde */
function verdrahten(k) {
  const el = $(`${k}-inhalt`), T = TEILE[k], name = t => ((t.type === 'radio' ? t.name : t.id) || '').slice(k.length + 1), zumFeld = t => T && Object.hasOwn(T.r, name(t)) ? T.r[name(t)] : null, tippt = o => o?.typ === 'regler' || o?.typ === 'geld';
  el.addEventListener('submit', e => e.preventDefault());
  el.addEventListener('input', e => {
    const t = e.target, o = zumFeld(t);
    if (!tippt(o)) return;
    hinweisWeg(k);
    eingabe(k, name(t), o.typ === 'geld' ? Math.min(geld(t), o.max) : +t.value, t);
  });
  el.addEventListener('focusout', e => { if (zumFeld(e.target)?.typ === 'geld') e.target.value = fmt(S[k].r[name(e.target)]); });
  el.addEventListener('change', e => {
    const t = e.target, n = name(t), o = zumFeld(t), w = t.type === 'checkbox' ? t.checked : t.value;
    if (tippt(o)) return;
    hinweisWeg(k);
    if (o) eingabe(k, n, w, t);
    else if (n === 'ang') waehle(k, w);
    else if (n.startsWith('q-')) { (k === 'vs' ? S.uebersicht : S[k].q)[n.slice(2)] = w; if (k === 'vs') rat(); else fragen(k); speichern(); }
    else if (T && Object.hasOwn(S[k].f, n)) { S[k].f[n] = w; S.n[k] = ZEIGE; angebote(k); }
  });
  el.addEventListener('click', e => {
    const b = e.target.closest('button,a[href^="#"]'), d = b?.dataset;
    if (!b) return;
    if (b.tagName === 'A') {
      // Steht das Ziel schon in der Adresse, gibt es keinen neuen Aufruf der Ansicht
      if (b.getAttribute('href') === location.hash && !e.metaKey && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); springe(k, location.hash.slice(hash(k).length + 2)); }
    } else if (b.id === `${k}-reset`) zuruecksetzen(k);
    else if (b.closest(`#${k}-stat`)) { const x = davor[k]; davor[k] = ''; aufbauen(k, x); }
    else if (d.rechne) damitRechnen(d.rechne, b.closest(`#${k}-ferg`) ? antwort(T.fragen, S[k].q) || {} : {});
    else if (d.zeige) zeige(d.zeige);
    else if ('weg' in d) { waehle(k, ''); $(`${k}-angq`).focus({preventScroll: true}); }
    else if ('frei' in d) { alleArten(k); angebote(k); }
    else if (b.matches('.bsk')) klappe(b);
    else if (b.id === `${k}-mehr`) { S.n[k] = VIELE; angebote(k); }
    else if (b.id === `${k}-dazu`) D().rtDazu?.(T.dazu(S[k].r, gewaehlt(k)));
  });
}

/* ---------- Startseite, Suche, Vergleich über alle Anlagearten ---------- */
const wortlaut = s => ' ' + norm(s).replace(/\br v\b/g, 'ruv') + ' ';
const ZIELE = [['vs', 'Versicherungen', 'Welche passt zu dir?', ' versicherung versicherungen versicherungsvergleich versichern police absichern absicherung '], ...K.map(k => [k, TEILE[k].name, TEILE[k].satz, wortlaut(TEILE[k].name + ' ' + TEILE[k].worte)])];
const hin2 = (k, t) => { const h = `${hash(k)}-${t}`; if (location.hash === '#' + h) springe(k, t); else location.hash = h; };
function suche(tok) {
  const W = tok.join(' ').replace(/\br v\b/g, 'ruv').split(' ').filter(Boolean);
  if (!W.length || W.some(w => w.length < 2) || W.join() === 'uni') return [];  // „uni“ meint die Fonds von Union Investment
  const wie = s => Math.min(...W.map(w => s.includes(` ${w} `) ? 2 : s.includes(' ' + w) ? 1 : 0));  // ganzes Wort vor Wortanfang
  const Z = ZIELE.map(z => [wie(z[3]), z]).filter(x => x[0]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  const items = Z.map(([k, n, t]) => ({html: `<span class="logo mono akico lg-opt" aria-hidden="true">${bild(k)}</span><span class="ot"><b>${n}</b><small>${t}</small></span>`, go: () => { location.hash = hash(k); }}));
  // Angebote: Mindestens ein Wort meint den Anbieter oder den Tarif, die anderen dürfen auch die Art der Versicherung sein. Kurze Wörter zählen nur am Anfang des Anbieters
  const T = [...S.A.values()].filter(a => {
    const anb = wortlaut(a.anbieter), eigen = anb + wortlaut(a.name), bereich = ZIELE.find(z => z[0] === a.b)[3], trifft = w => w.length < 4 ? anb.startsWith(' ' + w) : eigen.includes(' ' + w);
    return W.some(trifft) && W.every(w => trifft(w) || (w.length > 1 && (bereich.includes(' ' + w) || wortlaut(TEILE[a.b].artName(a)).includes(' ' + w))));
  }), vorn = a => wortlaut(a.anbieter).startsWith(' ' + W[0]) ? 0 : 1;
  T.sort((a, b) => vorn(a) - vorn(b));
  for (const a of T.slice(0, 4)) {
    const z = TEILE[a.b].zahlen(a).find(Boolean);
    items.push({html: `${logo(a, 'lg-opt')}<span class="ot"><b>${esc(a.anbieter)}</b><small>${esc(a.name)} · ${esc(TEILE[a.b].name)}</small></span>${z ? `<span class="ow">${esc(z[0])}<small>${esc(z[1])}</small></span>` : ''}`, p: {key: 'vs:' + a.id, name: `${a.anbieter} ${a.name}`}, go: () => zeige(a.id)});
  }
  const einer = T.length > 4 && T.every(a => a.anbieter === T[0].anbieter) ? T[0].anbieter : '';
  if (einer) for (const k of K.filter(k => T.filter(a => a.b === k).length > 1)) items.push({mehr: true, html: `${esc(einer)}: alle Angebote zur ${TEILE[k].name} ›`, go: () => { S.n[k] = ZEIGE; bauen(k); alleArten(k, einer); angebote(k); hin2(k, 'angebote'); }});
  else if (!T.length && Z[0] && Z[0][0] !== 'vs' && S.A.size) items.push({mehr: true, html: `Alle ${liste(Z[0][0]).length} Angebote ›`, go: () => hin2(Z[0][0], 'angebote')});
  return items;
}
// undefined: lädt noch, null: gibt es hier nicht (mehr)
function vglFakten(id) {
  const a = S.A.get(id), N = window.anlageVergleich;
  if (!a) return S.da ? null : undefined;
  const x = TEILE[a.b].fakten(a), name = a.anbieter + ' ' + a.name;
  return {name, kurz: N.kuerze(name, 60), art: x.art, logo: cls => logo(a, cls), zeig: () => zeige(a.id), zahl: x.zahl, ertrag: null, warum: x.warum, warn: x.warn,
    fragen: Object.fromEntries(Object.entries(x.fragen).map(([q, [t, y]]) => [q, [fest(t), fest(y).trim()]])), daten: [...x.daten, ['Stand', tag(a.stand || S.stand, true)]].filter(z => z[1]).map(([n, t]) => [n, N.kuerze(fest(t), 200)])};
}
Object.assign(D(), {vsSuche: suche, vsVgl: vglFakten, vsZeige: zeige});

/* ---------- Ansicht ---------- */
const springe = (k, teil, sofort) => { if (TEIL[k].some(t => t[0] === teil)) window.anlageRolle($(`${k}-${teil}`), {sofort}); };
function zeigen(k, teil, sofort) {
  bauen(k);
  if (teil) requestAnimationFrame(() => springe(k, teil, sofort));
}
let vorher = '';
addEventListener('ansicht', e => { const z = e.detail || {}, k = ANSICHT[z.v]; if (k) zeigen(k, z.teil, vorher !== z.v); vorher = z.v; });
for (const t of ['anlage-steuer', 'anlage-inflation']) document.addEventListener(t, () => { for (const k of K) if (gebaut.has(k)) rechnen(k); });
for (const k of ['vs', ...K]) verdrahten(k);
if (ANSICHT[window.anlageZiel?.v]) { vorher = window.anlageZiel.v; zeigen(ANSICHT[vorher], window.anlageZiel.teil, true); }

/* ---------- Datenbank ---------- */
function neueDaten() {
  for (const k of K) {
    const a = gewaehlt(k), T = TEILE[k], r = S[k].r;
    // Zinsen und Renten des gewählten Angebots können sich seit dem letzten Besuch geändert haben
    if (a ? !rechenbar(a) || (T.passt && !T.passt(a, r)) : S.da) r.ang = ''; else if (a) T.frisch?.(a, r);
  }
  stand();
  for (const k of gebaut) zeichnen(k);
}
(async function verbinde() {
  const C = window.claude, weg = t => { S.fehler = t; neueDaten(); };
  if (!C?.use) { weg('Die Angebote können hier nicht geladen werden.'); return; }
  const timer = setTimeout(() => { if (!S.da && !S.A.size) weg('Die Angebote antworten gerade nicht. Bitte später noch einmal öffnen.'); }, 10000);
  let db = null;
  try { db = window.anlageDb ? window.anlageDb() : await C.use('db'); } catch {}
  if (!db) { clearTimeout(timer); weg('Die Angebote können hier gerade nicht geladen werden.'); return; }
  db.collection('versicherung').onSnapshot(snap => {
    const m = new Map(), x = snap.docs.find(d => d.id === 'liste')?.data();
    for (const y of Array.isArray(x?.angebote) ? x.angebote : []) { const a = gueltig(y); if (a && !m.has(a.id)) m.set(a.id, a); }
    S.A = m; S.stand = satz(x?.stand) ? x.stand : '';
    if (!snap.metadata?.fromCache) { S.da = true; clearTimeout(timer); }
    S.fehler = m.size || !S.da ? '' : 'Gerade sind keine Angebote gespeichert.';
    neueDaten();
    if (m.size) window.anlageKachel?.('vs', String(m.size), '', 'Angebote im Vergleich');
    document.dispatchEvent(new CustomEvent('anlage-daten', {detail: 'vs'}));
  }, () => { clearTimeout(timer); weg('Die Angebote konnten nicht geladen werden.'); });
})();
})();
