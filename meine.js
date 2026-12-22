/* Anlage-Vergleich: Meine Anlagen.

   Knopf „Zu meinen Anlagen“ (button[data-merk], von merkKnopf()) in den Detailansichten. Gespeichert wird
   privat in data/users/<id>/lists/anlagen (ein Dokument je Anlage, das sieht nur die Person selbst), ohne Konto im Browser.
   Die Ansicht #meine-anlagen schätzt den Stand von heute: Zinsen seit dem Anlagetag, Kurse der Fonds und ETCs aus
   kurse/ISIN und emkurse/ISIN, Börsenkurse der Anleihen aus der Sammlung maerkte (AN_DOCS) und der Aktienanleihen aus aktienanleihen/liste. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const ok = v => typeof v === 'number' && Number.isFinite(v);
const NB = '\u00a0';
const NF = {};
const nf = (a, b = a) => NF[a + '-' + b] || (NF[a + '-' + b] = new Intl.NumberFormat('de-DE', {minimumFractionDigits: a, maximumFractionDigits: b}));
const eur0 = v => nf(0).format(Math.round(v)) + NB + '€';
const eur2 = v => nf(2).format(v) + NB + '€';
const pz = v => nf(2).format(v) + NB + '%';
const plus = (v, f) => (v > 0.004 ? '+' : v < -0.004 ? '−' : '') + f(Math.abs(v));
const D = () => window.anlage || (window.anlage = {});
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const LKEY = 'anlageMeine';

const ARTEN = {
  tagesgeld: ['Tagesgeld', '#tagesgeld'], festgeld: ['Festgeld', '#festgeld'], bauspar: ['Bausparen', '#bausparen'],
  fonds: ['Fonds und ETFs', '#fonds'], anleihe: ['Anleihen', '#anleihen'], aktienanleihe: ['Aktienanleihen', '#aktienanleihen'],
  edelmetall: ['Edelmetalle', '#edelmetalle'], kredit: ['Kredite', '#darlehen']};
const BETRAG_TEXT = {kredit: 'Kreditbetrag', bauspar: 'Bausparsumme', anleihe: 'Kaufpreis', aktienanleihe: 'Kaufpreis'};

/* ---------- Knopf „Zu meinen Anlagen“ ---------- */
const MERK = new Map();  // Schlüssel des Produkts → Angaben aus dem Bereich
const ICON_PLUS = '<svg class="mki" viewBox="0 0 14 14" aria-hidden="true"><path d="M7 2.5v9M2.5 7h9"/></svg>';
const ICON_OK = '<svg class="mki" viewBox="0 0 14 14" aria-hidden="true"><path d="M2.8 7.4 5.6 10l5.6-6"/></svg>';
function merkKnopf(p, opt = {}) {
  if (!p || !ARTEN[p.art] || !p.key) return '';
  const key = String(p.key).slice(0, 120);
  MERK.set(key, Object.assign({}, p, {key}));
  if (MERK.size > 500) MERK.delete(MERK.keys().next().value);
  const merk = `<button type="button" class="${opt.pill ? 'pill ghost' : 'linkbtn'} merk" data-merk="${esc(key)}" aria-haspopup="dialog">${merkInhalt(key)}</button>`;
  // daneben „Vergleichen“ (vergleich.js), außer bei Krediten
  const vgl = p.art !== 'kredit' && window.anlageVergleich?.knopf(p, opt) || '';
  return opt.pill ? vgl + merk : merk + vgl;
}
const merkInhalt = key => A.liste.some(x => x.key === key) ? ICON_OK + 'In meinen Anlagen' : ICON_PLUS + 'Zu meinen Anlagen';
function knopfAufwerten(b) {
  const sig = A.v + ':' + (A.liste.some(x => x.key === b.dataset.merk) ? 1 : 0);
  if (b.dataset.mv === sig) return;
  b.dataset.mv = sig;
  b.innerHTML = merkInhalt(b.dataset.merk);
}

// alle Merk-Knöpfe in einem Teil der Seite auf den Stand bringen (das Element selbst kann schon ein Knopf sein)
function aufwerten(root) {
  if (!root || !root.querySelectorAll) return;
  if (root.matches?.('button[data-merk]')) knopfAufwerten(root);
  for (const b of root.querySelectorAll('button[data-merk]')) knopfAufwerten(b);
}
new MutationObserver(ms => {
  for (const m of ms) for (const n of m.addedNodes) if (n.nodeType === 1) aufwerten(n);
}).observe(document.body, {childList: true, subtree: true});

/* ---------- Speicher der Anlagen ---------- */
const A = {liste: [], v: 0, modus: 'lokal', db: null, pfad: '', da: false, fehler: '', migriert: false, ab: null, nurAnsicht: false, owner: false};
const tagOk = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v) && !isNaN(Date.parse(v));
function normal(x) {
  if (!x || typeof x !== 'object' || !ARTEN[x.art]) return null;
  const s = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
  const num = (v, lo, hi) => (ok(v) && v >= lo && v <= hi ? v : null);
  const it = {id: s(x.id, 40), art: x.art, key: s(x.key, 120), name: s(x.name, 120) || ARTEN[x.art][0], anbieter: s(x.anbieter, 80),
    isin: /^[A-Z]{2}[A-Z0-9]{9}\d$/.test(x.isin || '') ? x.isin : null, betrag: num(x.betrag, 0.01, 1e9), start: tagOk(x.start) ? x.start : null,
    zins: num(x.zins, -5, 100), monate: num(x.monate, 1, 600), ende: tagOk(x.ende) ? x.ende : null, kupon: num(x.kupon, 0, 100),
    nominal: num(x.nominal, 0.01, 1e10), kurs: num(x.kurs, 0.0001, 1e6), rate: num(x.rate, 0, 1e7), tgid: s(x.tgid, 60),
    route: typeof x.route === 'string' && /^#[a-z0-9-]{1,60}$/.test(x.route) ? x.route : ARTEN[x.art][1], t: num(x.t, 0, 1e14) || 0};
  if (!/^[a-z0-9]{4,40}$/.test(it.id) || it.betrag === null || !it.start) return null;
  return it;
}
const ohneNull = it => Object.fromEntries(Object.entries(it).filter(([, v]) => v !== null && v !== ''));
function lokalLesen() {
  try { const x = JSON.parse(localStorage.getItem(LKEY) || '[]'); return (Array.isArray(x) ? x : []).map(normal).filter(Boolean); } catch { return []; }
}
function lokalSchreiben(L) { try { if (L.length) localStorage.setItem(LKEY, JSON.stringify(L.map(ohneNull))); else localStorage.removeItem(LKEY); } catch {} }
function gesetzt(L) {
  A.liste = L.sort((a, b) => (a.start < b.start ? 1 : a.start > b.start ? -1 : b.t - a.t));
  A.v++;
  zeigen();
  aufwerten(document);
}
// Wer die Seite nur ansehen darf (Betrachter, Kommentierende, Besucher von außerhalb), kann nichts ins Konto schreiben,
// auch nicht in den eigenen privaten Bereich: Die Datenbank lehnt das mit invalid_argument ab. Dann bleiben die Anlagen
// für den Rest des Besuchs in diesem Browser, und nichts von dem, was schon zu sehen war, verschwindet.
const abgelehnt = e => !!e && e.code === 'invalid_argument';
function nurLokal() {
  if (A.modus !== 'konto') return;
  if (A.ab) { try { A.ab(); } catch {} A.ab = null; }
  const L = lokalLesen();
  for (const x of A.liste) if (!L.some(y => y.id === x.id)) L.push(x);
  A.modus = 'lokal'; A.nurAnsicht = true; A.da = true; A.fehler = '';
  lokalSchreiben(L); gesetzt(L);
}
// ein Schreibversuch ins Konto; bei einer kurzen Störung (unavailable) noch einmal nach einer kleinen Pause
async function insKonto(fn) {
  try { return await fn(); } catch (e) {
    if (!e || e.code !== 'unavailable') throw e;
    await new Promise(r => setTimeout(r, 300 + Math.random() * 500));
    return fn();
  }
}
async function speichern(it) {
  const x = normal(it);
  if (!x) throw new Error('ungültig');
  if (A.modus === 'konto') {
    try { await insKonto(() => A.db.doc(A.pfad + '/' + x.id).set(ohneNull(x))); return x; } catch (e) { if (!abgelehnt(e)) throw e; nurLokal(); }
  }
  const L = A.liste.filter(y => y.id !== x.id).concat(x);
  lokalSchreiben(L); gesetzt(L);
  return x;
}
async function entfernen(id) {
  if (A.modus === 'konto') {
    try { await insKonto(() => A.db.doc(A.pfad + '/' + id).delete()); return; } catch (e) { if (!abgelehnt(e)) throw e; nurLokal(); }
  }
  const L = A.liste.filter(y => y.id !== id);
  lokalSchreiben(L); gesetzt(L);
}
const neueId = () => 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/* ---------- Schätzung „heute“ ---------- */
const tagMs = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
const heuteMs = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
const heuteText = () => new Date(heuteMs()).toISOString().slice(0, 10);
const datum = s => { const [y, m, d] = s.split('-'); return `${d}.${m}.${y}`; };
const datumMs = t => new Date(t).toISOString().slice(0, 10);
function plusMonate(s, m) { const d = new Date(tagMs(s)); d.setUTCMonth(d.getUTCMonth() + m); return d.toISOString().slice(0, 10); }
function reihe(k) {
  if (!k || !Array.isArray(k.p) || !tagOk(k.t0)) return null;
  const t0 = tagMs(k.t0), out = [];
  for (const e of k.p) if (Array.isArray(e) && ok(e[0]) && ok(e[1]) && e[1] > 0) out.push([t0 + e[0] * 864e5, e[1]]);
  out.sort((a, b) => a[0] - b[0]);
  return out.length > 1 ? out : null;
}
function preisAm(pts, t) {  // letzter Kurs am oder vor dem Tag; vor Beginn der Reihe keiner
  if (!pts || t < pts[0][0] - 4 * 864e5) return null;
  let p = pts[0][1];
  for (const [ti, v] of pts) { if (ti > t) break; p = v; }
  return p;
}
const MARKT = {kurse: new Map(), anleihen: null, aa: null};
function kursReihe(it) {
  if (!A.db || !it.isin) return null;
  const pfad = (it.art === 'fonds' ? 'kurse/' : 'emkurse/') + it.isin;
  if (!MARKT.kurse.has(pfad)) {
    MARKT.kurse.set(pfad, 'laedt');
    A.db.doc(pfad).get().then(s => { MARKT.kurse.set(pfad, s.exists ? reihe(s.data()) : null); zeigen(); }, () => { MARKT.kurse.set(pfad, null); zeigen(); });
  }
  const r = MARKT.kurse.get(pfad);
  return r === 'laedt' ? 'laedt' : r || null;
}
const AN_DOCS = ['anleihen', 'staaten', 'laender', 'foerder', 'banken'], AN_LISTEN = ['bund', 'firmen', 'staaten', 'laender', 'foerder', 'banken'];
function marktDoc(teil) {
  if (!A.db) return null;
  if (MARKT[teil] === null) {
    MARKT[teil] = 'laedt';
    // ein fehlendes oder nicht lesbares Dokument zählt als leer
    const lies = p => A.db.doc(p).get().then(s => (s.exists ? s.data() : null), () => null);
    const liste = v => (Array.isArray(v) ? v : []);
    Promise.all(teil === 'anleihen' ? AN_DOCS.map(id => lies('maerkte/' + id)) : [lies('aktienanleihen/liste')]).then(docs => {
      const m = new Map(), d = docs[0];
      const L = teil === 'anleihen' ? docs.flatMap(x => AN_LISTEN.flatMap(g => liste(x?.[g]))) : liste(d?.items);
      for (const x of L) if (x && typeof x.isin === 'string') m.set(x.isin, teil === 'anleihen' ? {kurs: x.kurs, stz: x.stz, datum: x.datum} : {kurs: x.brief, datum: x.kursZeit || d?.stand});
      MARKT[teil] = m; zeigen();
    }).catch(() => { MARKT[teil] = new Map(); zeigen(); });
  }
  return MARKT[teil] === 'laedt' ? 'laedt' : MARKT[teil];
}
function schaetze(it) {
  const heute = heuteMs(), t0 = tagMs(it.start), tage = Math.max(0, (heute - t0) / 864e5);
  const r = {wert: null, angelegt: it.betrag, jahr: null, laedt: false, zeilen: []};
  const z = it.zins ?? 0;
  if (it.art === 'tagesgeld') {
    const zinsen = it.betrag * z / 100 * tage / 365;
    r.wert = it.betrag + zinsen; r.jahr = it.betrag * z / 100;
    let jetzt = null;
    if (it.tgid && D().tgAngebote && D().tgZins) { const o = D().tgAngebote().find(x => x.id === it.tgid); if (o) jetzt = D().tgZins(o, it.betrag); }
    r.zeilen = [['Zins beim Speichern', pz(z)], ok(jetzt) && Math.abs(jetzt - z) >= 0.01 ? ['Zins für Neukunden heute', pz(jetzt)] : null, ['Zinsen bisher ca.', eur2(zinsen)], ['Zinsen im Jahr ca.', eur2(r.jahr)]];
  } else if (it.art === 'festgeld') {
    const M = it.monate || 12, ende = plusMonate(it.start, M), dauer = (tagMs(ende) - t0) / 864e5, t = Math.min(tage, dauer);
    const zinsen = it.betrag * z / 100 * t / 365, gesamt = it.betrag * z / 100 * M / 12;
    r.wert = it.betrag + zinsen; r.jahr = tage < dauer ? it.betrag * z / 100 : 0; r.ende = ende;
    r.zeilen = [['Zins', pz(z) + ' im Jahr'], ['Endet am', datum(ende) + (tage >= dauer ? ' (abgelaufen)' : '')], ['Zinsen bisher ca.', eur2(zinsen)], ['Zinsen bis zum Ende ca.', eur2(gesamt)]];
  } else if (it.art === 'bauspar') {
    const d0 = new Date(t0), d1 = new Date(heute);
    const mon = Math.max(0, (d1.getUTCFullYear() - d0.getUTCFullYear()) * 12 + d1.getUTCMonth() - d0.getUTCMonth() + (d1.getUTCDate() >= d0.getUTCDate() ? 1 : 0));
    const ein = (it.rate || 0) * mon;
    r.angelegt = ein; r.wert = ein;
    r.zeilen = [ok(it.rate) ? ['Sparrate', eur2(it.rate) + ' im Monat'] : null, ['Eingezahlt ca.', eur0(ein) + ` (${mon} ${mon === 1 ? 'Rate' : 'Raten'})`], ok(it.zins) ? ['Guthabenzins', pz(it.zins)] : null];
  } else if (it.art === 'fonds' || it.art === 'edelmetall') {
    const pts = kursReihe(it);
    if (pts === 'laedt') r.laedt = true;
    else if (pts) {
      const p0 = preisAm(pts, t0), last = pts[pts.length - 1];
      if (p0) { r.wert = it.betrag * last[1] / p0; r.seit = datumMs(last[0]); }
      r.zeilen = [['Kurs seit dem Kauf', p0 ? plus((last[1] / p0 - 1) * 100, pz) : 'Kursreihe beginnt später'], ['Kurs vom', datum(datumMs(last[0]))]];
    } else r.zeilen = [['Kurs', 'noch keine Kursdaten']];
  } else if (it.art === 'anleihe') {
    const m = marktDoc('anleihen'), N = it.nominal;
    if (m === 'laedt') r.laedt = true;
    const k = m && m !== 'laedt' ? m.get(it.isin) : null;
    // wie beim Kauf mit den aufgelaufenen Stückzinsen, die bekommt man beim Verkauf dazu
    if (N && k && ok(k.kurs)) r.wert = N * (k.kurs + (ok(k.stz) && k.stz > 0 && k.stz < 30 ? k.stz : 0)) / 100;
    const vorbei = it.ende && tagMs(it.ende) <= heute;
    r.jahr = N && !vorbei ? N * (it.kupon || 0) / 100 : 0; r.ende = it.ende;
    r.zeilen = [N ? ['Nennwert', eur2(N)] : null, ok(it.kupon) ? ['Kupon', pz(it.kupon) + ' im Jahr'] : null, k && ok(k.kurs) ? ['Kurs heute', nf(2).format(k.kurs) + NB + '%'] : null,
      it.ende ? ['Rückzahlung', datum(it.ende) + (N ? ' zu ' + eur2(N) : '')] : null];
  } else if (it.art === 'aktienanleihe') {
    const m = marktDoc('aa');
    if (m === 'laedt') r.laedt = true;
    const k = m && m !== 'laedt' ? m.get(it.isin) : null, N = it.nominal || (ok(it.kurs) ? it.betrag / (it.kurs / 100) : it.betrag);
    if (N && k && ok(k.kurs)) r.wert = N * k.kurs / 100;
    const vorbei = it.ende && tagMs(it.ende) <= heute;
    r.jahr = N && !vorbei ? N * (it.kupon || 0) / 100 : 0; r.ende = it.ende;
    r.zeilen = [ok(it.kupon) ? ['Zins', pz(it.kupon) + ' im Jahr'] : null, k && ok(k.kurs) ? ['Kurs heute', nf(2).format(k.kurs) + NB + '%'] : null, it.ende ? ['Bewertungstag', datum(it.ende)] : null];
  } else if (it.art === 'kredit') {
    const n = it.monate || 60, i = z / 100 / 12, B = it.betrag;
    const R = ok(it.rate) && it.rate > 0 ? it.rate : i ? B * i / (1 - Math.pow(1 + i, -n)) : B / n;
    const d0 = new Date(t0), d1 = new Date(heute);
    const k = Math.min(n, Math.max(0, (d1.getUTCFullYear() - d0.getUTCFullYear()) * 12 + d1.getUTCMonth() - d0.getUTCMonth()));
    const rest = Math.max(0, i ? B * Math.pow(1 + i, k) - R * (Math.pow(1 + i, k) - 1) / i : B - R * k);
    r.angelegt = 0; r.rest = rest; r.ende = plusMonate(it.start, n);
    r.zeilen = [['Sollzins', pz(z) + ' im Jahr'], ['Monatsrate', eur2(R)], ['Restschuld ca.', eur0(rest)], ['Abbezahlt ca.', datum(r.ende)]];
  }
  r.zeilen = r.zeilen.filter(Boolean);
  return r;
}

/* ---------- Ansicht „Meine Anlagen“ ---------- */
const hue = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.codePointAt(0)) % 360; return h; };
function kuerzel(s) {
  const w = String(s || '').split(/[\s\-–\/()]+/).filter(x => /^[\p{L}\p{N}]/u.test(x));
  return ((w.length > 1 ? w[0][0] + w[1][0] : (w[0] || '?').slice(0, 2)) || '?').toUpperCase();
}
function logo(it) {
  if (['tagesgeld', 'festgeld', 'kredit', 'bauspar'].includes(it.art) && D().tgLogo && it.anbieter) {
    try { return D().tgLogo({id: it.tgid || '', bank: it.anbieter}, 'lg-row'); } catch {}
  }
  // Fonds, Anleihen und Aktienanleihen: dasselbe Zeichen wie in ihren Listen, bei Aktienanleihen das der Aktie
  const L = D(), z = it.art === 'fonds' ? it.anbieter && L.fondsLogo?.({kvg: it.anbieter}, 'lg-row')
    : it.art === 'anleihe' ? L.anLogo?.(it.isin, 'lg-row') || L.firma?.({name: it.anbieter}, 'lg-row')
    : it.art === 'aktienanleihe' ? L.firma?.({name: it.name.replace(/\s+[\d.,]+\s*%$/, '')}, 'lg-row') : '';
  if (z) return z;
  const t = it.anbieter || it.name;
  const metall = it.art === 'edelmetall' && !it.anbieter ? [['gold', 'Au'], ['silber', 'Ag'], ['platin', 'Pt'], ['palladium', 'Pd']].find(([w]) => it.name.toLowerCase().includes(w)) : null;
  return `<span class="logo mono lg-row" style="--h:${hue(t)}" aria-hidden="true">${esc(metall ? metall[1] : kuerzel(t))}</span>`;
}
// den Anbieter nicht wiederholen, wenn er schon im Namen steht
const anbText = it => it.anbieter && !it.name.toLowerCase().startsWith(it.anbieter.toLowerCase()) ? it.anbieter : '';
function karte(it) {
  const r = schaetze(it), kredit = it.art === 'kredit';
  const wert = kredit ? r.rest : r.wert;
  const delta = !kredit && ok(r.wert) ? r.wert - r.angelegt : null;
  const sub = [anbText(it), (kredit ? 'seit ' : 'angelegt am ') + datum(it.start)].filter(Boolean).join(' · ');
  const wertText = r.laedt && !ok(wert) ? 'lädt …' : ok(wert) ? eur0(wert) : eur0(it.betrag);
  const wertSub = kredit ? 'Restschuld ca.' : ok(r.wert) ? 'heute ca.' : 'angelegt';
  return `<li class="mak" id="ma-${esc(it.id)}"><div class="makk">${logo(it)}<span class="makt"><b>${esc(it.name)}</b><small>${esc(sub)}</small></span>`
    + `<span class="makw"><b>${esc(wertText)}</b><small>${esc(wertSub)}${ok(delta) && Math.abs(delta) >= 0.5 ? ` <em class="${delta > 0 ? 'up' : 'down'}">${esc(plus(delta, eur0))}</em>` : ''}</small></span></div>`
    + `<dl class="makd"><div><dt>${esc(BETRAG_TEXT[it.art] || 'Angelegt')}</dt><dd>${esc(eur2(it.betrag))}</dd></div>`
    + r.zeilen.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('') + '</dl>'
    + `<div class="maka"><a href="${esc(it.route)}">Zum Bereich ›</a><span class="makb"><button type="button" class="linkbtn" data-ma-edit="${esc(it.id)}">Bearbeiten</button>`
    + `<button type="button" class="linkbtn weg" data-ma-weg="${esc(it.id)}">Entfernen</button></span></div></li>`;
}
function summen() {
  let angelegt = 0, wert = 0, jahr = 0, n = 0, laedt = false, rest = 0, kredite = 0;
  const jeArt = new Map();
  for (const it of A.liste) {
    const r = schaetze(it);
    if (it.art === 'kredit') { kredite++; rest += r.rest || 0; continue; }
    n++; angelegt += r.angelegt; wert += ok(r.wert) ? r.wert : r.angelegt; jahr += r.jahr || 0; laedt = laedt || r.laedt;
    jeArt.set(it.art, (jeArt.get(it.art) || 0) + (ok(r.wert) ? r.wert : r.angelegt));
  }
  return {angelegt, wert, jahr, n, laedt, rest, kredite, jeArt};
}
let zeigT = 0;
function zeigen() { cancelAnimationFrame(zeigT); zeigT = requestAnimationFrame(zeigenJetzt); }
function zeigenJetzt() {
  banner();
  const box = $('ma-inhalt');
  if (!box) return;
  const st = $('mastand');
  if (st) st.textContent = A.modus !== 'konto'
    ? (A.nurAnsicht ? 'Nur in diesem Browser gespeichert, weil du diese Seite nur ansehen darfst. Niemand sonst sieht sie, auch der Besitzer der Seite nicht.'
      : 'Nur in diesem Browser gespeichert. Niemand sonst sieht sie, auch der Besitzer der Seite nicht.')
    : A.owner ? 'Privat in deinem Konto gespeichert: Nur du siehst sie. Jeder Besucher hat seine eigene, private Liste.'
    : 'Privat in deinem Konto gespeichert: Nur du siehst deine Anlagen, auch der Besitzer der Seite nicht.';
  if (!A.da) { box.innerHTML = '<p class="leer wrap">Deine Anlagen werden geladen …</p>'; return; }
  if (A.fehler && !A.liste.length) { box.innerHTML = `<p class="leer wrap">${esc(A.fehler)}</p>`; return; }
  if (!A.liste.length) {
    box.innerHTML = `<div class="wrap"><div class="box maleer"><span class="maico" aria-hidden="true"><svg viewBox="0 0 28 28"><rect x="4" y="9" width="20" height="14" rx="3"/><path d="M10 9V7.5A2.5 2.5 0 0 1 12.5 5h3A2.5 2.5 0 0 1 18 7.5V9"/><path d="M4 15h20"/></svg></span>`
      + '<h2>Noch keine Anlagen gespeichert</h2><p>Öffne ein Angebot und tippe auf „Zu meinen Anlagen“. Hier siehst du dann, wie viel du angelegt hast, was es heute ungefähr wert ist und wie viel Zinsen im Jahr dazukommen.</p>'
      + '<p class="malinks"><a class="pill ghost" href="#tagesgeld">Tagesgeld</a><a class="pill ghost" href="#festgeld">Festgeld</a><a class="pill ghost" href="#fonds">Fonds und ETFs</a></p></div></div>';
    return;
  }
  const s = summen();
  const delta = s.wert - s.angelegt;
  let h = '<div class="wrap">';
  if (s.n) {
    h += `<section class="box masum" aria-labelledby="masumh"><h2 id="masumh" class="sr">Zusammenfassung</h2><div class="stats">`
      + `<div class="stat"><b>${esc(eur0(s.angelegt))}</b><span>angelegt in ${s.n} ${s.n === 1 ? 'Anlage' : 'Anlagen'}</span></div>`
      + `<div class="stat"><b>${esc(eur0(s.wert))}</b><span>heute ca.${Math.abs(delta) >= 0.5 ? ` <em class="${delta > 0 ? 'up' : 'down'}">${esc(plus(delta, eur0))}</em>` : ''}</span></div>`
      + `<div class="stat"><b>${esc(eur0(s.jahr))}</b><span>Zinsen und Kupons im Jahr ca.</span></div></div>`;
    if (s.jeArt.size > 1) {
      const L = [...s.jeArt].sort((a, b) => b[1] - a[1]), max = L[0][1] || 1;
      h += '<h3 class="mavh">Verteilung</h3><ul class="mav">' + L.map(([art, v]) => `<li><span class="mavn">${esc(ARTEN[art][0])}</span>`
        + `<span class="mavb" aria-hidden="true"><i style="width:${Math.max(2, v / max * 100).toFixed(1)}%"></i></span>`
        + `<span class="mavw">${esc(eur0(v))}<small>${esc(nf(0).format(s.wert ? v / s.wert * 100 : 0))}${NB}%</small></span></li>`).join('') + '</ul>';
    }
    h += '</section>';
  }
  for (const art of Object.keys(ARTEN)) {
    const L = A.liste.filter(x => x.art === art);
    if (!L.length) continue;
    const summe = L.reduce((t, it) => t + (art === 'kredit' ? (schaetze(it).rest || 0) : it.betrag), 0);
    h += `<section class="magr" aria-labelledby="mag-${art}"><h2 id="mag-${art}">${esc(ARTEN[art][0])} <span>${L.length} · ${esc(eur0(summe))}${art === 'kredit' ? ' Restschuld' : ''}</span></h2>`
      + (art === 'kredit' ? '<p class="hint">Kredite zählen nicht zu den Summen oben.</p>' : '')
      + `<ul class="mal">${L.map(karte).join('')}</ul></section>`;
  }
  box.innerHTML = h + '</div>';
}
function banner() {
  const b = $('mabanner');
  if (!b) return;
  const s = A.liste.length ? summen() : null;
  b.hidden = !s || !s.n;
  const nav = document.querySelector('[data-nav="meine"] .sbz');
  if (nav) nav.textContent = A.liste.length ? String(A.liste.length) : '';
  if (b.hidden) return;
  const delta = s.wert - s.angelegt;
  b.innerHTML = `<span class="mabi" aria-hidden="true"><svg viewBox="0 0 28 28"><rect x="4" y="9" width="20" height="14" rx="3"/><path d="M10 9V7.5A2.5 2.5 0 0 1 12.5 5h3A2.5 2.5 0 0 1 18 7.5V9"/><path d="M4 15h20"/></svg></span>`
    + `<span class="mabt"><b>Meine Anlagen</b><small>${s.n} ${s.n === 1 ? 'Anlage' : 'Anlagen'}${s.kredite ? ` und ${s.kredite} ${s.kredite === 1 ? 'Kredit' : 'Kredite'}` : ''} · ${esc(eur0(s.angelegt))} angelegt</small></span>`
    + `<span class="mabw"><b>${esc(eur0(s.wert))}</b><small>heute ca.${Math.abs(delta) >= 0.5 ? ` <em class="${delta > 0 ? 'up' : 'down'}">${esc(plus(delta, eur0))}</em>` : ''}</small></span><span class="mabp" aria-hidden="true">›</span>`;
}

/* ---------- Blatt zum Speichern und Bearbeiten ---------- */
let dlg = null, aktiv = null;  // aktiv: {it (bestehend oder neu), neu: bool}
function blattBauen() {
  if (dlg) return;
  dlg = document.createElement('dialog');
  dlg.className = 'dlg mdlg'; dlg.id = 'merkdlg'; dlg.setAttribute('aria-labelledby', 'merkh');
  dlg.innerHTML = `<form class="dlgin" id="merkform" novalidate><div class="dlgkopf"><h2 id="merkh">Zu meinen Anlagen</h2>`
    + `<button type="button" class="sbzu" id="merkzu" aria-label="Schließen"><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M4.5 4.5l9 9M13.5 4.5l-9 9"/></svg></button></div>`
    + `<div class="dlgbody"><div class="mkopf" id="merkprod"></div>`
    + `<label class="mfeld" for="merkbetrag"><span id="merkbl">Angelegter Betrag</span><span class="mein"><input id="merkbetrag" inputmode="decimal" autocomplete="off" enterkeyhint="done"><i aria-hidden="true">€</i></span></label>`
    + `<label class="mfeld" for="merkstart"><span id="merksl">Angelegt am</span><input type="date" id="merkstart"></label>`
    + `<p class="mfehler" id="merkfehler" role="alert" hidden></p><p class="hint" id="merkhint"></p>`
    + `<div class="mknoepfe"><button type="submit" class="pill" id="merkok">Speichern</button><button type="button" class="linkbtn" id="merknoch" hidden>Als weitere Anlage speichern</button>`
    + `<button type="button" class="linkbtn weg" id="merkweg" hidden>Entfernen</button></div></div></form>`;
  document.body.append(dlg);
  $('merkzu').addEventListener('click', blattZu);
  dlg.addEventListener('click', e => { if (e.target === dlg) blattZu(); });
  dlg.addEventListener('cancel', e => { e.preventDefault(); blattZu(); });
  $('merkform').addEventListener('submit', e => { e.preventDefault(); blattSpeichern(false); });
  $('merknoch').addEventListener('click', () => blattSpeichern(true));
  $('merkweg').addEventListener('click', async () => { if (aktiv && !aktiv.neu) { const it = aktiv.it; blattZu(); await wegMitUndo(it); } });
  $('merkbetrag').addEventListener('blur', e => { const v = zahl(e.target.value); if (ok(v) && v > 0) e.target.value = nf(0, 2).format(v); });
}
function zahl(s) {
  const t = String(s || '').replace(/[€\s\u00a0]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
  const v = Number(t);
  return t && Number.isFinite(v) ? v : NaN;
}
const laufText = m => m % 12 ? m + ' Monate' : m / 12 + (m === 12 ? ' Jahr' : ' Jahre');
function blattOeffnen(it, neu) {
  blattBauen();
  aktiv = {it, neu};
  $('merkh').textContent = neu ? 'Zu meinen Anlagen' : 'Anlage bearbeiten';
  const fakten = [ARTEN[it.art][0], ok(it.zins) && it.art !== 'bauspar' ? pz(it.zins) + ' Zins' : '', ok(it.kupon) ? pz(it.kupon) + ' Kupon' : '',
    it.art === 'festgeld' && it.monate ? 'für ' + laufText(it.monate) : '', it.art === 'kredit' && it.monate ? laufText(it.monate) : '', ok(it.rate) && it.art === 'bauspar' ? eur2(it.rate) + ' im Monat' : '',
    it.ende && (it.art === 'anleihe' || it.art === 'aktienanleihe') ? 'bis ' + datum(it.ende) : '', it.isin || ''].filter(Boolean);
  $('merkprod').innerHTML = `${logo(it)}<span class="makt"><b>${esc(it.name)}</b><small>${esc([anbText(it), ...fakten].filter(Boolean).join(' · '))}</small></span>`;
  $('merkbl').textContent = BETRAG_TEXT[it.art] || 'Angelegter Betrag';
  $('merksl').textContent = it.art === 'kredit' ? 'Aufgenommen am' : it.art === 'bauspar' ? 'Abgeschlossen am' : 'Angelegt am';
  $('merkbetrag').value = ok(it.betrag) ? nf(0, 2).format(it.betrag) : '';
  $('merkstart').value = it.start || heuteText();
  $('merkstart').max = plusMonate(heuteText(), 12);
  $('merkfehler').hidden = true;
  $('merkhint').textContent = it.art === 'fonds' || it.art === 'edelmetall' ? 'Den Wert von heute rechnen wir mit dem Kurs seit diesem Tag.'
    : it.art === 'anleihe' ? 'Gespeichert wird auch der Nennwert, den du dafür bekommst; damit rechnen wir Kupon und Rückzahlung.'
    : it.art === 'tagesgeld' ? 'Tagesgeldzinsen können sich ändern. Wir rechnen mit dem Zins von heute.'
    : it.art === 'aktienanleihe' ? 'Den Wert von heute rechnen wir mit dem Briefkurs vom letzten Abend.'
    : it.art === 'kredit' ? 'Die Restschuld rechnen wir mit gleicher Monatsrate, ohne Sondertilgungen.'
    : it.art === 'bauspar' && ok(it.rate) ? `Eingezahlt rechnen wir mit deiner Sparrate von ${eur2(it.rate)} im Monat.` : '';
  $('merkok').textContent = neu ? 'Speichern' : 'Änderungen speichern';
  $('merknoch').hidden = neu;
  $('merkweg').hidden = neu;
  if (!dlg.open) {
    dlg.showModal();
    if (!reduce.matches && window.anlageRahmen?.bewegung?.() !== false && dlg.animate) dlg.animate([{opacity: 0, transform: 'perspective(1100px) translate3d(0,24px,-60px) rotateX(9deg)'}, {opacity: 1, transform: 'none'}], {duration: 360, easing: 'cubic-bezier(.2,.8,.2,1)'});
  }
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) $('merkbetrag').focus(); else $('merkok').focus();
}
function blattZu() { if (dlg?.open) dlg.close(); aktiv = null; }
async function blattSpeichern(weitere) {
  if (!aktiv) return;
  const v = zahl($('merkbetrag').value), start = $('merkstart').value, f = $('merkfehler');
  const fehler = !(v > 0) || v > 1e9 ? 'Bitte gib einen Betrag ein.' : !tagOk(start) ? 'Bitte gib ein Datum ein.' : start > $('merkstart').max ? 'Das Datum liegt zu weit in der Zukunft.' : '';
  if (fehler) { f.textContent = fehler; f.hidden = false; return; }
  const alt = aktiv.it;
  const it = Object.assign({}, alt, {betrag: Math.round(v * 100) / 100, start, t: Date.now()});
  if (aktiv.neu || weitere) it.id = neueId();
  // der Nennwert einer Anleihe wächst mit dem Betrag mit
  if (ok(alt.nominal) && ok(alt.betrag) && alt.betrag > 0 && it.betrag !== alt.betrag) it.nominal = Math.round(alt.nominal * it.betrag / alt.betrag * 100) / 100;
  // ebenso die Monatsrate eines Kredits
  if (it.art === 'kredit' && ok(alt.rate) && ok(alt.betrag) && alt.betrag > 0 && it.betrag !== alt.betrag) it.rate = Math.round(alt.rate * it.betrag / alt.betrag * 100) / 100;
  const knopf = $('merkok'), bearbeitet = !aktiv.neu && !weitere;
  knopf.disabled = true;
  try {
    const x = await speichern(it);
    blattZu();
    toast(bearbeitet ? 'Änderungen gespeichert.' : `„${x.name}“ ist jetzt in deinen Anlagen.`, window.anlageZiel?.v === 'meine' ? null : {text: 'Ansehen', fn: () => { location.hash = '#meine-anlagen'; }});
  } catch {
    f.textContent = 'Speichern hat nicht geklappt. Bitte versuch es noch einmal.'; f.hidden = false;
  } finally { knopf.disabled = false; }
}
async function wegMitUndo(it) {
  try {
    await entfernen(it.id);
    toast(`„${it.name}“ entfernt.`, {text: 'Rückgängig', fn: () => speichern(it).catch(() => {})});
  } catch { toast('Entfernen hat nicht geklappt.'); }
}
let toastT = 0;
function toast(text, aktion) {
  let t = $('matoast');
  if (!t) { t = document.createElement('div'); t.id = 'matoast'; t.className = 'toast matoast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.innerHTML = `<span>${esc(text)}</span>` + (aktion ? `<button type="button" class="matb">${esc(aktion.text)}</button>` : '');
  if (aktion) t.querySelector('.matb').onclick = () => { t.hidden = true; aktion.fn(); };
  t.hidden = false;
  clearTimeout(toastT);
  toastT = setTimeout(() => { t.hidden = true; }, 6000);
}

document.addEventListener('click', e => {
  const t = e.target instanceof Element ? e.target : null;
  if (!t) return;
  const m = t.closest('button[data-merk]');
  if (m) {
    e.preventDefault(); e.stopPropagation();
    const key = m.dataset.merk, da = A.liste.find(x => x.key === key), p = MERK.get(key);
    if (da) blattOeffnen(da, false);
    else if (p) blattOeffnen(Object.assign({start: heuteText()}, p, {id: '', betrag: ok(p.betrag) && p.betrag > 0 ? p.betrag : null}), true);
    return;
  }
  const ed = t.closest('[data-ma-edit]');
  if (ed) { const it = A.liste.find(x => x.id === ed.dataset.maEdit); if (it) blattOeffnen(it, false); return; }
  const w = t.closest('[data-ma-weg]');
  if (w) { const it = A.liste.find(x => x.id === w.dataset.maWeg); if (it) wegMitUndo(it); }
}, true);

/* ---------- Start ---------- */
async function start() {
  A.liste = lokalLesen();
  A.v++;
  const C = window.claude;
  if (!C?.use) { A.da = true; zeigen(); return; }
  zeigen();
  const [db, user] = await Promise.all([C.use('db').catch(() => null), C.use('user').catch(() => null)]);
  A.db = db;  // zum Lesen der Kurse für „Wert heute“, auch wenn die Anlagen im Browser bleiben
  if (user) A.owner = !!(await user.isOwner().catch(() => false));
  // die eigene id (wie in den Regeln für data/users/<id>), sonst die aus me()
  let uid = user && user.id ? await user.id().catch(() => null) : null;
  if (typeof uid !== 'string' || !uid) { const me = user ? await user.me().catch(() => null) : null; uid = me && typeof me.id === 'string' && me.id ? me.id : null; }
  // Schreiben dürfen erst Mitwirkende; Betrachter und Besucher von außerhalb nicht (null: nichts bekannt, dann entscheidet der erste Schreibversuch)
  const darf = user && typeof user.can === 'function' ? await user.can('data.write').catch(() => null) : null;
  if (darf === false) A.nurAnsicht = true;
  if (!db || !uid || darf === false) { A.da = true; zeigen(); return; }
  A.modus = 'konto'; A.pfad = 'data/users/' + uid + '/lists/anlagen';
  const timer = setTimeout(() => { if (!A.da) { A.da = true; A.fehler = 'Deine Anlagen konnten gerade nicht geladen werden.'; zeigen(); } }, 10000);
  A.ab = db.collection(A.pfad).onSnapshot(s => {
    clearTimeout(timer);
    if (A.modus !== 'konto') return;
    A.da = true; A.fehler = '';
    const L = s.docs.map(d => normal(Object.assign({}, d.data(), {id: d.id}))).filter(Boolean);
    gesetzt(L);
    // was vorher nur im Browser lag, einmal ins Konto übernehmen (erst nach einer Antwort vom Server)
    if (!A.migriert && !s.metadata?.fromCache) {
      A.migriert = true;
      const lokal = lokalLesen().filter(x => !L.some(y => y.id === x.id));
      // erst ein Eintrag: Darf dieser Besucher nicht schreiben, wird so nur ein Versuch abgelehnt
      const eins = x => db.doc(A.pfad + '/' + x.id).set(ohneNull(x));
      if (lokal.length) eins(lokal[0]).then(() => Promise.all(lokal.slice(1).map(eins))).then(() => lokalSchreiben([]), e => { if (abgelehnt(e)) nurLokal(); });
      else lokalSchreiben([]);
    }
  }, () => { clearTimeout(timer); if (A.modus !== 'konto') return; A.da = true; A.fehler = 'Deine Anlagen konnten gerade nicht geladen werden.'; zeigen(); });
}
addEventListener('ansicht', e => { if (e.detail?.v === 'meine') zeigen(); });
document.addEventListener('anlage-daten', () => { if (window.anlageZiel?.v === 'meine') zeigen(); });

window.anlageMeine = {merkKnopf, toast};
start();
})();
