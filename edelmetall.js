/* Anlage-Vergleich: Edelmetalle (#edelmetalle).
   Preise aus edelmetalle/liste (Spotpreise von comdirect.de, in Euro umgerechnet mit dem EZB-Referenzkurs; ETCs mit
   Kursen und Kennzahlen von hippoverse.finanzfluss.de), Kursverläufe aus emkurse/ISIN.
   Zeigt Preis und Chart je Metall, vergleicht Barren und Münzen mit Wertpapieren (ist der Gewinn nach einem Jahr
   steuerfrei? mit Quellen) und rechnet, was nach Kosten und Steuern bleibt. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const ok = v => typeof v === 'number' && isFinite(v);
const NB = '\u00a0';
const NF = new Map();
const nf = (d, min = d) => { const k = d + '/' + min; let f = NF.get(k); if (!f) NF.set(k, f = new Intl.NumberFormat('de-DE', {minimumFractionDigits: min, maximumFractionDigits: d})); return f; };
const eur0 = v => ok(v) ? nf(0).format(Math.round(v)).replace('-', '−') + NB + '€' : '–';
const eur2 = v => ok(v) ? nf(2).format(v).replace('-', '−') + NB + '€' : '–';
const usd2 = v => ok(v) ? nf(2).format(v) + NB + 'US-$' : '–';
const pz = (v, d = 2) => ok(v) ? nf(d).format(v).replace('-', '−') + NB + '%' : '–';
const spz = (v, d = 2) => ok(v) ? (v > 0 ? '+' : v < 0 ? '−' : '±') + nf(d).format(Math.abs(v)) + NB + '%' : '–';
const rund = (v, d) => Math.round(v * 10 ** d) / 10 ** d;
const klasse = v => ok(v) ? (rund(v, 2) > 0 ? 'up' : rund(v, 2) < 0 ? 'down' : '') : '';
const pfeil = v => ok(v) && rund(v, 2) !== 0 ? (v > 0 ? '▲ ' : '▼ ') : '';
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9&]+/g, ' ').trim();
const D = () => window.anlage || (window.anlage = {});
const ST = () => window.anlageSteuer;
const bewegt = () => !matchMedia('(prefers-reduced-motion: reduce)').matches && document.documentElement.dataset.bewegung !== 'aus';
const okUrl = u => typeof u === 'string' && /^https:\/\/[^\s"'<>]+$/.test(u) ? u : null;
const MON = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];
const dmy = s => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(s || '')); return m ? `${+m[3]}.${+m[2]}.${m[1]}` : ''; };
const ZEIT = new Intl.DateTimeFormat('de-DE', {timeZone: 'Europe/Berlin', day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit'});
const zeitText = iso => { const t = Date.parse(iso); return isFinite(t) ? ZEIT.format(t) + ' Uhr' : ''; };
const UNZE = 31.1034768;

const METALLE = [['gold', 'Gold'], ['silber', 'Silber'], ['platin', 'Platin'], ['palladium', 'Palladium']];
const MNAME = Object.fromEntries(METALLE);
// Kurs, an dem der Chart je Metall gezeigt wird (längste Reihe)
const REF = {gold: 'DE000A0S9GB0', silber: 'JE00B1VS3333', platin: 'JE00B1VS2W53', palladium: 'JE00B1VS3002'};
const PER = [['m1', '1 Monat', '1 M.'], ['m6', '6 Monate', '6 M.'], ['y1', '1 Jahr', '1 J.'], ['y3', '3 Jahre', '3 J.'], ['y5', '5 Jahre', '5 J.'], ['y10', '10 Jahre', '10 J.'], ['max', 'Max', 'Max.']];
const PERSATZ = {m1: 'In einem Monat', m6: 'In 6 Monaten', y1: 'In einem Jahr', y3: 'In 3 Jahren', y5: 'In 5 Jahren', y10: 'In 10 Jahren', max: 'Seit Beginn der Kursreihe'};
// Haltedauer im Rechner: [Schlüssel, Text, kurz, Jahre]
const DAUER = [['m6', '6 Monate', '6 M.', 0.5, '6 Monaten'], ['j1', '1 Jahr und 1 Tag', '1 J.+1 T.', 1 + 1 / 365, '1 Jahr und 1 Tag'], ['j3', '3 Jahre', '3 J.', 3, '3 Jahren'], ['j5', '5 Jahre', '5 J.', 5, '5 Jahren'], ['j10', '10 Jahre', '10 J.', 10, '10 Jahren']];
const ENTW = [-10, 0, 5, 10];
const SKEY = 'edelmetallRechner';

/* ---------- Quellen ---------- */
const Q = {
  bfh15: ['BFH VIII R 4/15: Xetra-Gold nach einem Jahr steuerfrei', 'https://www.steuerschroeder.de/blog/xetra-gold-inhaberschuldverschreibungen-gewinne-aus-der-veraeusserung-oder-einloesung-sind-ein-jahr-nach-der-anschaffung-nicht-steuerbar/'],
  bfh18: ['BFH IX R 33/17: Einlösung von Xetra-Gold nicht steuerbar', 'https://www.beck-aktuell.de/heute-im-recht/rechtsprechung/bfh-einloesung-von-xetra-gold-inhaberschuldverschreibungen-ist-nicht-steuerbar-2018-03-14'],
  bfh20: ['BFH VIII R 7/17: Gold Bullion Securities nach einem Jahr steuerfrei', 'https://blogs.pwc.de/de/steuern-und-recht/article/228089/gewinne-aus-der-veraeusserung-von-gold-bullion-securities-inhaberschuldverschreibungen-sind-ein-jahr-nach-der-anschaffung-nicht-steuerbar/'],
  bmf21: ['BMF-Schreiben vom 19.02.2021 folgt dem BFH', 'https://www.otto-schmidt.de/news/steuerrecht/einzelfragen-zur-abgeltungsteuer-2021-02-25.html'],
  bfh21: ['BFH VIII R 15/18: Gold-ETF als Fonds ist steuerpflichtig', 'https://www.ey.com/de_de/technical/steuernachrichten/kein-steuerfreies-gold-in-etfs'],
  euwaxSt: ['boerse-online: steuerfreie Gold- und Silber-ETCs', 'https://www.boerse-online.de/nachrichten/geld-und-vorsorge/steuerfreie-kursgewinne-mit-gold-und-silber-nur-bei-diesen-etcs-20384333.html'],
  euwax: ['Stiftung Warentest: Euwax Gold II', 'https://www.test.de/Euwax-Gold-II-Jedes-Gramm-Gold-lieferbar-5270279-0/'],
  xvse: ['extraETF: Xetra-Gold oder Euwax Gold?', 'https://extraetf.com/wissen/xetra-gold-vs-euwax-gold'],
  ausl: ['Stiftung Warentest: Gold ausliefern lassen', 'https://www.test.de/gold-goldpreis-etc-auslieferung-euwax-xetra-kosten-6237114-0/'],
  testBank: ['Stiftung Warentest: Steuerfreistellung nicht bei allen Banken', 'https://www.test.de/Xetra-Gold-Steuerfreistellung-nicht-bei-allen-Banken-5588496-0/'],
  extra: ['extraETF: Besteuerung von Gold-ETCs', 'https://extraetf.com/wissen/besteuerung-von-gold-etc'],
  silber: ['boerse-online: Silber-ETCs und die Steuerfreiheit', 'https://www.boerse-online.de/nachrichten/aktien/warnung-bei-silber-etcs-diese-details-entscheiden-ueber-die-steuerfreiheit--20399286.html'],
  fintip: ['Finanztip: Steuern auf Gold, Silber und Co.', 'https://www.finanztip.de/daily/so-viel-steuern-zahlst-du-auf-gold-silber-co/'],
  p23: ['§ 23 EStG: private Veräußerungsgeschäfte', 'https://www.gesetze-im-internet.de/estg/__23.html'],
  fg: ['Freigrenze 1.000 € seit 2024', 'https://www.lohnsteuer-kompakt.de/steuerwissen/private-veraeusserungsgeschaefte-erhoehung-der-freigrenze-auf-1-000-euro/'],
  gold: ['Gold verkaufen: wann Steuern anfallen', 'https://www.steuerschroeder.de/blog/gold-verkaufen-wann-steuern-anfallen/'],
  ust: ['§ 25c UStG: Anlagegold ohne Umsatzsteuer', 'https://www.gesetze-im-internet.de/ustg_1980/__25c.html'],
  ustSilber: ['Umsatzsteuer auf Silber', 'https://www.goldsilbershop.de/silber-mehrwertsteuer.html'],
  ustDiff: ['Differenzbesteuerung bei Münzen', 'https://www.kettner-edelmetalle.de/wissen/differenzbesteuerung-geaendert'],
};
const quellen = keys => keys.filter(k => Q[k]).map(k => `<li><a href="${esc(Q[k][1])}" target="_blank" rel="noopener">${esc(Q[k][0])}</a></li>`).join('');

/* ---------- Kaufwege ----------
   art: phys (zum Anfassen), mit (Wertpapier mit Lieferanspruch), ohne (ohne Lieferanspruch), offen (nicht geprüft)
   steuer: frei (nach mehr als einem Jahr steuerfrei, vorher § 23 EStG), abg (immer Abgeltungsteuer), offen */
const ART = {phys: 'Zum Anfassen', mit: 'Wertpapier mit Lieferanspruch', ohne: 'Wertpapier ohne Lieferanspruch', offen: 'Wertpapier (ETC)'};
const PHYS = {
  gold: {name: 'Goldbarren und Münzen', ust: 0, ustText: 'Keine: Anlagegold ist von der Umsatzsteuer befreit.', q: ['p23', 'fg', 'gold', 'ust']},
  silber: {name: 'Silberbarren', ust: 19, ustText: '19 % auf Silberbarren. Bei Münzen hängt es vom Händler ab, manche werden nur auf die Marge besteuert.', q: ['p23', 'fg', 'ustSilber', 'ustDiff', 'fintip']},
  platin: {name: 'Platinbarren', ust: 19, ustText: '19 % auf Barren. Die Befreiung gilt nur für Anlagegold.', q: ['p23', 'fg', 'ust']},
  palladium: {name: 'Palladiumbarren', ust: 19, ustText: '19 % auf Barren. Die Befreiung gilt nur für Anlagegold.', q: ['p23', 'fg', 'ust']},
};
const FAKT = {
  DE000A0S9GB0: {kurz: 'Xetra-Gold', art: 'mit', steuer: 'frei', kosten: 0.3, gramm: 1, firma: 'Deutsche Börse Commodities',
    kostenText: 'Verwahrentgelt 0,025 % im Monat (0,3 % im Jahr), das deine Bank berechnet. Sehr enge Spanne an der Börse.',
    liefer: 'Möglich, aber mit Gebühren: für einen 1-kg-Barren rund 374 € laut Stiftung Warentest.',
    extra: 'Wie Banken die Steuerfreiheit umsetzen, ist laut Stiftung Warentest unterschiedlich: prüfe deine Abrechnung.',
    q: ['bfh15', 'bfh18', 'xvse', 'ausl', 'testBank']},
  DE000EWG2LD7: {kurz: 'EUWAX Gold II', art: 'mit', steuer: 'frei', kosten: 0, gramm: 1, firma: 'Boerse Stuttgart Commodities',
    kostenText: 'Keine laufenden Kosten. Die Spanne beim Handel liegt bei etwa 0,4 bis 0,5 %.',
    liefer: 'Ab 100 g kostenlos.', q: ['euwaxSt', 'euwax', 'xvse']},
  GB00B00FHZ82: {kurz: 'Gold Bullion Securities', art: 'mit', steuer: 'frei', liefer: 'Mit Anspruch auf Lieferung von Gold.', q: ['bfh20', 'bmf21']},
  IE00B4ND3602: {kurz: 'iShares Physical Gold', art: 'ohne', steuer: 'abg', liefer: 'Nicht möglich (laut extraETF).', q: ['extra']},
  DE000A1E0HR8: {kurz: 'Xtrackers Physical Gold (EUR)', art: 'ohne', steuer: 'abg', liefer: 'Nicht möglich (laut extraETF).', q: ['extra']},
  IE00B4NCWG09: {kurz: 'iShares Physical Silver', art: 'ohne', steuer: 'abg', liefer: 'Laut BlackRock nicht nach einem Jahr steuerfrei.', q: ['silber']},
};
const MARKE = {'iShares': 'iShares', 'Xtrackers': 'Xtrackers', 'DB ETC PLC': 'Xtrackers', 'Invesco': 'Invesco', 'Amundi': 'Amundi', 'WisdomTree': 'WisdomTree'};
const STEUER_TEXT = {frei: 'Nach 1 Jahr steuerfrei', abg: 'Immer Abgeltungsteuer', offen: 'Vor dem Kauf prüfen'};
const ICH = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.4l2.9 2.9 6.1-6.6"/></svg>';
const IX = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 4.5l7 7M11.5 4.5l-7 7"/></svg>';
const IQ = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6 6.2a2 2 0 1 1 2.6 1.9c-.4.2-.6.5-.6 1v.6"/><path d="M8 11.6v.1"/></svg>';
const CHEV = '<svg class="bsch" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7.5 5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const BARREN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 18.5 6.2 11h11.6l2.7 7.5z"/><path d="M7.8 11 9 7.2h6l1.2 3.8"/></svg>';
const badge = st => `<span class="embd ${st}">${st === 'frei' ? ICH : st === 'abg' ? IX : IQ}${esc(STEUER_TEXT[st])}</span>`;

/* ---------- Zustand ---------- */
const S = {doc: null, da: false, fehler: '', metall: 'gold', per: 'y1', ref: {}, betrag: 10000, dauer: 'j1', entw: 5, wahl: '', offen: new Set(), gebaut: false,
  kurse: new Map(), db: null, chartNr: 0};
window.anlageAnfang(S, ['metall', 'per', 'ref', 'betrag', 'dauer', 'entw', 'wahl', 'offen'], wieder => {
  if (!wieder && istDa() && MNAME[window.anlageZiel.metall]) S.metall = window.anlageZiel.metall;  // #silber
  speichern(); S.gebaut = false;  // baut sich beim nächsten Zeigen neu auf
  faerben();
  if (istDa()) zeigen();
});
try {
  const x = JSON.parse(localStorage.getItem(SKEY) || 'null');
  if (x && typeof x === 'object') {
    if (MNAME[x.metall]) S.metall = x.metall;
    if (PER.some(p => p[0] === x.per)) S.per = x.per;
    if (ok(x.betrag) && x.betrag > 0 && x.betrag <= 1e8) S.betrag = x.betrag;
    if (DAUER.some(d => d[0] === x.dauer)) S.dauer = x.dauer;
    if (ENTW.includes(x.entw)) S.entw = x.entw;
  }
} catch {}
const speichern = () => { try { localStorage.setItem(SKEY, JSON.stringify({metall: S.metall, per: S.per, betrag: S.betrag, dauer: S.dauer, entw: S.entw})); } catch {} };
(window.anlageGeld ||= {}).embetrag = {max: 1e6, chips: [1e3, 5e3, 1e4, 25e3, 5e4]};

const produkte = () => S.doc ? S.doc.produkte : [];
const produkt = isin => produkte().find(p => p.isin === isin) || null;
const kurzName = p => FAKT[p.isin]?.kurz || p.name;
const fakt = p => FAKT[p.isin] || {art: 'offen', steuer: 'offen'};
const kostenVon = p => { const f = fakt(p); return ok(f.kosten) ? f.kosten : ok(p.ter) ? p.ter : null; };
// Alle Kaufwege eines Metalls: Barren zuerst, dann Wertpapiere (steuerlich geprüfte zuerst, dann nach Volumen)
function wege(m) {
  const L = [{id: 'phys-' + m, phys: true, metall: m, name: PHYS[m].name, art: 'phys', steuer: 'frei', kosten: 0, ust: PHYS[m].ust}];
  const rang = {mit: 0, ohne: 1, offen: 2};
  const P = produkte().filter(p => p.metall === m).map(p => { const f = fakt(p); return {id: p.isin, p, metall: m, name: kurzName(p), art: f.art, steuer: f.steuer, kosten: kostenVon(p), ust: 0}; });
  P.sort((a, b) => rang[a.art] - rang[b.art] || (b.p.vol || 0) - (a.p.vol || 0));
  return L.concat(P);
}
// Zeichen für Barren und Münzen in der Farbe des Metalls
const barren = (m, cls) => `<span class="logo embar ${cls}" data-metall="${m}" aria-hidden="true">${BARREN}</span>`;
function logo(w, cls) {
  if (w.phys) return barren(w.metall, cls);
  const f = FAKT[w.id];
  const kvg = MARKE[w.p.emittent] || (f && f.firma) || w.p.emittent || '';
  if (D().fondsLogo && MARKE[w.p.emittent]) return D().fondsLogo({kvg}, cls);
  const lg = D().firma?.({name: kvg}, cls);
  if (lg) return lg;
  const t = kvg.split(/\s+/).filter(Boolean).map(x => x[0]).join('').slice(0, 3).toUpperCase() || 'ETC';
  let h = 7; for (const c of kvg) h = (h * 31 + c.codePointAt(0)) % 360;
  return `<span class="logo mono ${cls}" style="--h:${h}" aria-hidden="true">${esc(t)}</span>`;
}

/* ---------- Aufbau ---------- */
const geld = el => { const s = String(el?.value || '').replace(/[^\d,]/g, '').replace(',', '.'); return s === '' ? null : Math.max(0, Number(s) || 0); };
const fmt = v => v == null ? '' : nf(0).format(Math.round(v));
function bauen() {
  const el = $('em-inhalt');
  if (!el || S.gebaut) return;
  S.gebaut = true;
  el.innerHTML = `
  <section class="wrap" aria-label="Preis und Chart">
    <div class="card emcard">
      <div class="seg emmet" role="radiogroup" aria-label="Metall">${METALLE.map(([v, t]) => `<input type="radio" name="emmet" id="emm-${v}" value="${v}"${v === S.metall ? ' checked' : ''}><label for="emm-${v}">${esc(t)}</label>`).join('')}</div>
      <div class="emhero" aria-live="polite">
        <p class="emk" id="emk">Goldpreis</p>
        <p class="empreis"><b id="empreis">–</b><small id="emeinh">je Feinunze</small></p>
        <p class="emsub" id="emsub"></p>
        <p class="dstand" id="emquelle"></p>
      </div>
      <div class="emchartkopf">
        <div class="seg fglz emper" role="radiogroup" aria-label="Zeitraum">${PER.map(([v, t, k]) => `<input type="radio" name="emper" id="emp-${v}" value="${v}"${v === S.per ? ' checked' : ''}><label for="emp-${v}"><span class="fgl">${esc(t)}</span><span class="fgk" aria-hidden="true">${esc(k)}</span></label>`).join('')}</div>
        <div class="ctl emrefctl"><label for="emref">Kurs von</label><select id="emref"></select></div>
      </div>
      <div class="chart" id="emchart"><p class="leer">Der Chart wird geladen …</p></div>
      <p class="cnote" id="emcnote"></p>
      <div class="stats emstats" id="emstats"></div>
    </div>
  </section>
  <section class="wrap sec" aria-labelledby="emwh">
    <h2 id="emwh">So kaufst du Gold</h2>
    <p class="lead2" id="emwl">Nach einem Jahr steuerfrei? Das gilt nicht für jedes Wertpapier.</p>
    <h3 class="emteil" id="emph">Physisch: Barren und Münzen</h3>
    <ul class="emweg" id="emweg-phys"></ul>
    <ol class="bsl eml" id="eml-phys"><li class="leer">Wird geladen …</li></ol>
    <div class="card emgrk">
      <table class="emgr" id="emgr">
        <caption id="emgrt">Materialwert je Größe</caption>
        <thead><tr><th scope="col">Größe</th><th scope="col">Materialwert</th></tr></thead>
        <tbody></tbody>
      </table>
      <div class="emgrn" id="emgrnote"></div>
    </div>
    <h3 class="emteil" id="emdh">Digital: Wertpapiere</h3>
    <ul class="emweg" id="emweg"></ul>
    <ol class="bsl eml" id="eml"><li class="leer">Kaufwege werden geladen …</li></ol>
    <p class="cnote" id="emlnote"></p>
  </section>
  <section class="wrap sec" aria-labelledby="emrh">
    <h2 id="emrh">Was bleibt dir?</h2>
    <p class="lead2">Rechne durch, was am Ende übrig bleibt: nach laufenden Kosten und, wenn du willst, nach Steuern.</p>
    <div class="card emrech">
      <form class="controls emform" id="emform" autocomplete="off" novalidate>
        <div class="ctl"><label for="embetrag">Betrag</label><div class="unit"><input type="text" id="embetrag" inputmode="numeric" autocomplete="off" value="${fmt(S.betrag)}"><span>€</span></div></div>
        <fieldset class="ctl"><legend>Preis pro Jahr</legend>
          <div class="seg ementw">${ENTW.map(v => `<input type="radio" name="ementw" id="eme-${v}" value="${v}"${v === S.entw ? ' checked' : ''}><label for="eme-${v}">${esc(spz(v, 0).replace('±', ''))}</label>`).join('')}</div>
        </fieldset>
        <fieldset class="ctl emdauerctl"><legend>Wie lange du es behältst</legend>
          <div class="seg fglz emdauer">${DAUER.map(([v, t, k]) => `<input type="radio" name="emdauer" id="emd-${v}" value="${v}"${v === S.dauer ? ' checked' : ''}><label for="emd-${v}"><span class="fgl">${esc(t)}</span><span class="fgk" aria-hidden="true">${esc(k)}</span></label>`).join('')}</div>
        </fieldset>
      </form>
      <p class="bshint" id="emhist"></p>
      <p class="emaus" id="emaus" hidden></p>
      <div class="cmp emcmp" id="emres"></div>
      <p class="emfazit" id="emfazit"></p>
      <div class="stx" id="stx-em" hidden></div>
      <div class="inf" id="inf-em" hidden></div>
      <p class="cnote" id="emrnote">Ohne Kauf- und Verkaufskosten (Ordergebühr, Spanne, Händler-Aufschlag) und ohne Lagerkosten für Barren. Laufende Kosten: bei Xetra-Gold das Verwahrentgelt, bei ETCs die laufenden Kosten (TER) laut Anbieter.</p>
    </div>
  </section>
  <section class="wrap sec" aria-labelledby="emgh">
    <h2 id="emgh">Gut zu wissen</h2>
    <ul class="bsweg emwis" id="emwis"></ul>
  </section>`;

  el.querySelector('.emmet').addEventListener('change', e => { if (e.target.name === 'emmet') metallWahl(e.target.value); });
  el.querySelector('.emper').addEventListener('change', e => { if (e.target.name === 'emper') { S.per = e.target.value; speichern(); chart(); } });
  $('emref').addEventListener('change', e => { S.ref[S.metall] = e.target.value; chart(); });
  const form = $('emform');
  form.addEventListener('submit', e => e.preventDefault());
  form.addEventListener('input', e => {
    if (e.target.id !== 'embetrag') return;
    const v = geld(e.target);
    if (!(v > 0 && v <= 1e9)) return;
    S.betrag = v; speichern(); planen();
  });
  form.addEventListener('focusout', e => { if (e.target.id === 'embetrag') e.target.value = fmt(S.betrag); });
  form.addEventListener('change', e => {
    if (e.target.name === 'emdauer') { S.dauer = e.target.value; speichern(); rechner(); }
    else if (e.target.name === 'ementw') { S.entw = +e.target.value; speichern(); rechner(); }
  });
  $('emres').addEventListener('click', e => {
    const b = e.target.closest('button[data-w]');
    if (!b) return;
    S.wahl = b.dataset.w;
    rechner();
    $('stx-em')?.querySelector('.stxk')?.focus({preventScroll: true});
  });
  const klickListe = e => {
    const zeig = e.target.closest('button[data-chart]');
    if (zeig) {
      S.ref[S.metall] = zeig.dataset.chart;
      chart();
      $('emchart').closest('.card').scrollIntoView({block: 'start', behavior: bewegt() ? 'smooth' : 'auto'});
      return;
    }
    const b = e.target.closest('button.bsk');
    if (!b) return;
    const id = b.dataset.id, auf = !S.offen.has(id);
    if (auf) S.offen.add(id); else S.offen.delete(id);
    const li = b.closest('li');
    li.classList.toggle('auf', auf);
    b.setAttribute('aria-expanded', String(auf));
    const d = li.querySelector('.bsd');
    if (auf) {
      d.innerHTML = details(wege(S.metall).find(w => w.id === id));
      d.hidden = false;
      if (bewegt()) d.animate([{opacity: 0, transform: 'perspective(1000px) translate3d(0,-8px,-30px) rotateX(-8deg)'}, {opacity: 1, transform: 'none'}], {duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)'});
    } else d.hidden = true;
  };
  $('eml').addEventListener('click', klickListe);
  $('eml-phys').addEventListener('click', klickListe);
}
// Das Metall steht am Bereich: danach richten sich die Farben von Kurs, Linie, Balken (index.html) und das Bild im Hintergrund (flug.js)
function faerben() {
  $('v-edelmetalle').dataset.metall = S.metall;
  window.anlageFlug?.metall();
}
let planT = 0;
function planen() { clearTimeout(planT); planT = setTimeout(rechner, 120); }
function metallWahl(m) {
  if (!MNAME[m] || m === S.metall) return;
  S.metall = m; S.wahl = ''; speichern();
  const r = $('emm-' + m); if (r) r.checked = true;
  faerben();
  alles(true);
}

/* ---------- Preis ---------- */
function preis(anim) {
  const m = S.metall, x = S.doc?.metalle?.[m];
  $('emk').textContent = MNAME[m] + 'preis';
  const b = $('empreis');
  if (!x || !ok(x.eur)) {
    b.textContent = '–';
    $('emsub').textContent = S.doc ? `Für ${MNAME[m]} gibt es gerade keinen Preis.` : '';
    $('emquelle').textContent = '';
    return;
  }
  zahl(b, x.eur, anim);
  const teile = [`${eur2(x.eurG)} je Gramm`];
  if (ok(x.diffPz)) teile.push(`<span class="${klasse(x.diffPz)}">${esc(pfeil(x.diffPz) + pz(Math.abs(x.diffPz)))}</span> zum Vortag`);
  $('emsub').innerHTML = teile.map(t => t.includes('<span') ? t : esc(t)).join(' · ');
  const fx = S.doc.eurusd;
  const q = [];
  if (x.quelle === 'Xetra-Gold') q.push(`Aus dem Kurs von Xetra-Gold vom ${dmy(x.datum)} (1 Anteil = 1 g Gold)`);
  else {
    if (ok(x.usd)) q.push(`Spotpreis ${usd2(x.usd)} je Unze`);
    if (fx && ok(fx.wert)) q.push(`umgerechnet mit dem ${fx.quelle === 'EZB' ? 'Euro-Referenzkurs der EZB' : 'Devisenkurs'} vom ${dmy(fx.datum)} (1 € = ${nf(4).format(fx.wert)} US-$)`);
    if (S.doc.spotZeit) q.push('Stand ' + zeitText(S.doc.spotZeit));
  }
  if (ok(x.diffPz) && x.quelle !== 'Xetra-Gold') q.push('Veränderung in US-Dollar');
  $('emquelle').textContent = q.join(' · ');
}
// Preis zählt sanft zum neuen Wert
function zahl(n, v, anim) {
  const alt = Number(n.dataset.v);
  n.dataset.v = v;
  cancelAnimationFrame(n._r);
  if (!anim || !bewegt() || !isFinite(alt) || alt === v) { n.textContent = eur2(v); return; }
  const t0 = performance.now(), d = 620;
  const schritt = t => { const k = Math.min(1, (t - t0) / d), f = 1 - Math.pow(1 - k, 3); n.textContent = eur2(alt + (v - alt) * f); if (k < 1) n._r = requestAnimationFrame(schritt); };
  n._r = requestAnimationFrame(schritt);
}

/* ---------- Chart ---------- */
function refIsin() {
  const m = S.metall, L = produkte().filter(p => p.metall === m);
  const w = S.ref[m];
  if (w && L.some(p => p.isin === w)) return w;
  return L.some(p => p.isin === REF[m]) ? REF[m] : L[0]?.isin || '';
}
function refOptionen() {
  const sel = $('emref'), m = S.metall;
  const L = produkte().filter(p => p.metall === m);
  const ref = refIsin();
  sel.innerHTML = L.map(p => `<option value="${esc(p.isin)}"${p.isin === ref ? ' selected' : ''}>${esc(kurzName(p))}</option>`).join('');
  sel.disabled = L.length < 2;
}
function holeKurse(isin) {
  if (!S.db || !isin) return Promise.resolve(null);
  if (!S.kurse.has(isin)) S.kurse.set(isin, S.db.doc('emkurse/' + isin).get().then(s => (s.exists ? s.data() : null), () => { S.kurse.delete(isin); return null; }));
  return S.kurse.get(isin);
}
const tag = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
function reihe(k) {
  if (!k || !Array.isArray(k.p) || !/^\d{4}-\d\d-\d\d$/.test(k.t0 || '')) return null;
  const t0 = tag(k.t0), out = [];
  for (const e of k.p) if (Array.isArray(e) && ok(e[0]) && ok(e[1]) && e[1] > 0) out.push([t0 + e[0] * 864e5, e[1]]);
  out.sort((a, b) => a[0] - b[0]);
  return out.length > 1 ? out : null;
}
function ausschnitt(pts, per) {
  if (per === 'max') return pts;
  const d = new Date(pts[pts.length - 1][0]);
  const n = {m1: [0, 1], m6: [0, 6], y1: [1, 0], y3: [3, 0], y5: [5, 0], y10: [10, 0]}[per] || [1, 0];
  d.setUTCFullYear(d.getUTCFullYear() - n[0]);
  d.setUTCMonth(d.getUTCMonth() - n[1]);
  const t = d.getTime();
  let i = pts.findIndex(p => p[0] >= t);
  if (i < 0) return null;
  if (i > 0 && t - pts[i - 1][0] < pts[i][0] - t) i--;
  const s = pts.slice(i);
  return s.length > 1 ? s : null;
}
const datumLang = t => { const d = new Date(t); return `${d.getUTCDate()}. ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
async function chart() {
  const box = $('emchart');
  if (!box || !S.doc) return;
  const nr = ++S.chartNr;
  refOptionen();
  const isin = refIsin(), p = produkt(isin);
  if (!p) { box.innerHTML = '<p class="leer">Für dieses Metall gibt es noch keinen Kursverlauf.</p>'; $('emcnote').textContent = ''; return; }
  const k = await holeKurse(isin);
  if (nr !== S.chartNr || !box.isConnected) return;
  const pts = reihe(k);
  if (!pts) { box.innerHTML = '<p class="leer">Der Kursverlauf folgt mit der nächsten Aktualisierung.</p>'; $('emcnote').textContent = ''; return; }
  const s = ausschnitt(pts, S.per);
  const linie = D().chartLinie;
  if (!s || !linie) { box.innerHTML = '<p class="leer">Für diesen Zeitraum gibt es zu wenige Kurse.</p>'; $('emcnote').textContent = ''; return; }
  const chg = (s[s.length - 1][1] / s[0][1] - 1) * 100;
  const gramm = FAKT[isin]?.gramm, name = kurzName(p);
  const per = PERSATZ[S.per];
  if (gramm) {
    linie(box, [{name, cls: 's1', pts: s}], {flaeche: true, fmt: v => `${nf(2).format(v)} € je Gramm`, tick: v => nf(v >= 100 ? 0 : 2).format(v) + ' €', tl: datumLang,
      label: `${MNAME[S.metall]} ${per.toLowerCase()}: von ${eur2(s[0][1])} auf ${eur2(s[s.length - 1][1])} je Gramm, ${spz(chg, 1)}`});
    $('emcnote').innerHTML = `${esc(per)}: <b class="${klasse(chg)}">${esc(spz(chg))}</b> · Börsenkurs von ${esc(name)} in Euro (1 Anteil = 1 g ${esc(MNAME[S.metall])})`;
  } else {
    const v0 = s[0][1], proz = s.map(([t, v]) => [t, (v / v0 - 1) * 100]);
    linie(box, [{name, cls: 's1', pts: proz}], {flaeche: true, proz: true, fmt: v => spz(v, 1), tick: v => spz(v, 0), tl: datumLang,
      label: `${name} ${per.toLowerCase()}: ${spz(chg, 1)}`});
    $('emcnote').innerHTML = `${esc(per)}: <b class="${klasse(chg)}">${esc(spz(chg))}</b> · Wertentwicklung von ${esc(name)} in Euro, nach den laufenden Kosten des Wertpapiers`;
  }
  kennzahlen(p);
}
function kennzahlen(p) {
  const st = [];
  const z = (wert, text, cls = '') => st.push(`<div class="stat"><b class="${cls}">${esc(wert)}</b><span>${esc(text)}</span></div>`);
  if (ok(p.perf?.y1)) z(spz(p.perf.y1, 1), 'in einem Jahr', klasse(p.perf.y1));
  if (ok(p.pa?.y5)) z(spz(p.pa.y5, 1), 'pro Jahr in 5 Jahren', klasse(p.pa.y5));
  if (ok(p.pa?.y10)) z(spz(p.pa.y10, 1), 'pro Jahr in 10 Jahren', klasse(p.pa.y10));
  if (ok(p.risk?.dd1)) z(pz(p.risk.dd1, 1), 'größter Rückgang in einem Jahr', 'down');
  $('emstats').innerHTML = st.join('');
}

/* ---------- Kaufwege ---------- */
function wegKarten() {
  const m = S.metall, n = MNAME[m];
  const mit = wege(m).filter(w => w.art === 'mit').map(w => w.name), ohne = wege(m).filter(w => w.art === 'ohne').map(w => w.name);
  const karte = (st, titel, text) => `<li class="emw ${st}"><span class="embd ${st}">${st === 'frei' ? ICH : st === 'abg' ? IX : IQ}${esc(STEUER_TEXT[st])}</span><b>${esc(titel)}</b><p>${esc(text)}</p></li>`;
  const k = [karte('frei', `${n} zum Anfassen`, m === 'gold' ? 'Barren und Münzen. Gewinne sind nach mehr als einem Jahr steuerfrei, Anlagegold kostet keine Umsatzsteuer.'
    : `Barren. Gewinne sind nach mehr als einem Jahr steuerfrei. Beim Kauf zahlst du aber 19 % Umsatzsteuer.`)];
  if (mit.length) k.push(karte('frei', 'Wertpapier mit Lieferanspruch', `${mit.join(', ')}: Du kannst dir das ${n} liefern lassen, deshalb gilt dieselbe Regel wie bei Barren.`));
  if (m === 'gold') k.push(karte('abg', 'Ohne Lieferanspruch und Gold-Fonds', `${ohne.join(' und ')}: Gewinne zählen zu den Kapitalerträgen, egal wie lange du sie hältst. Das gilt auch für Gold-Fonds (ETFs).`));
  else if (m === 'silber') k.push(karte('offen', `${n}-ETCs`, `Nur mit Lieferanspruch nach einem Jahr steuerfrei. Bei ${ohne.join(', ') || 'iShares Physical Silver'} laut BlackRock nicht, bei anderen vor dem Kauf prüfen.`));
  else k.push(karte('offen', `${n}-ETCs`, 'Ob der Gewinn nach einem Jahr steuerfrei ist, hängt vom Lieferanspruch ab. Prüfe das vor dem Kauf beim Anbieter.'));
  $('emweg-phys').innerHTML = k[0];
  $('emweg').innerHTML = k.slice(1).join('');
}
function liste() {
  const m = S.metall, L = wege(m);
  $('emwh').textContent = `So kaufst du ${MNAME[m]}`;
  wegKarten();
  $('eml-phys').innerHTML = L.filter(w => w.phys).map(zeile).join('');
  $('eml').innerHTML = L.filter(w => !w.phys).map(zeile).join('') || '<li class="leer">Zu diesem Metall haben wir gerade keine Wertpapiere.</li>';
  const offen = L.filter(w => w.steuer === 'offen').length;
  $('emlnote').textContent = (offen ? `Bei ${offen === 1 ? 'einem Wertpapier' : offen + ' Wertpapieren'} haben wir keine verlässliche Quelle zur Steuer nach einem Jahr gefunden: Dort steht „Vor dem Kauf prüfen“. ` : '')
    + 'Kosten im Jahr: laufende Kosten laut Anbieter, bei Xetra-Gold das Verwahrentgelt. Wertentwicklung in Euro.';
}
// Preistabelle: Materialwert je Größe (Gramm Feingewicht; die Unze ist die Feinunze), bei 19 % Umsatzsteuer eine Spalte mehr
const GROESSEN = [['1 g', 1], ['10 g', 10], ['1 Unze', UNZE], ['50 g', 50], ['100 g', 100], ['250 g', 250], ['500 g', 500], ['1 kg', 1000]];
const euro = v => ok(v) ? (Math.abs(v) < 1000 ? eur2(v) : eur0(v)) : '–';
function einheiten() {
  const t = $('emgr');
  if (!t) return;
  const m = S.metall, x = S.doc?.metalle?.[m], ph = PHYS[m], ust = ph.ust;
  // Grammpreis aus dem Unzenpreis: das gespeicherte eurG ist auf Cent gerundet (bis zu 5 € Unterschied je kg)
  const g = x && ok(x.eur) ? x.eur / UNZE : null;
  $('emgrt').textContent = `Materialwert je Größe: ${MNAME[m]}`;
  t.tHead.rows[0].innerHTML = `<th scope="col">Größe</th><th scope="col">Materialwert</th>${ust ? `<th scope="col">mit ${ust} % Umsatzsteuer</th>` : ''}`;
  t.tBodies[0].innerHTML = GROESSEN.map(([name, gr]) => {
    const w = g == null ? null : g * gr;
    return `<tr><th scope="row">${esc(name)}</th><td>${esc(euro(w))}</td>${ust ? `<td>${esc(euro(ok(w) ? w * (1 + ust / 100) : null))}</td>` : ''}</tr>`;
  }).join('');
  const stand = S.doc?.spotZeit ? zeitText(S.doc.spotZeit) : x?.datum ? dmy(x.datum) : '';
  $('emgrnote').innerHTML = [
    g == null ? `Für ${MNAME[m]} gibt es gerade keinen Preis.` : `Reiner Materialwert zum zuletzt gespeicherten Tagespreis${stand ? ` (Stand ${stand})` : ''}.`,
    'Beim Händler kosten Barren und Münzen mehr als ihr Materialwert. Je kleiner der Barren oder die Münze, desto höher ist dieser Aufschlag meist.',
    ust ? `Umsatzsteuer: ${ph.ustText}` : ph.ustText.replace(/^Keine:\s*/, ''),
    '1 Unze ist hier die Feinunze: 31,1035 g reines Metall.'
  ].map(z => `<p>${esc(z)}</p>`).join('');
}
function zeile(w) {
  const auf = S.offen.has(w.id), id = w.id.replace(/[^A-Za-z0-9-]/g, '');
  const p = w.p;
  const kosten = w.phys ? '–' : ok(w.kosten) ? pz(w.kosten, 2).replace(',00', '') : '–';
  // Barren: Wertentwicklung wie der Metallpreis, nur bei Gold genau bekannt (Xetra-Gold, 1 Anteil = 1 g)
  const y1 = w.phys ? (w.metall === 'gold' ? produkt(REF.gold)?.perf?.y1 : null) : p?.perf?.y1;
  const sub = w.phys ? `${ART.phys}${w.ust ? ' · 19 % Umsatzsteuer' : ' · ohne Umsatzsteuer'}` : `${ART[w.art]}${p.emittent ? ' · ' + (MARKE[p.emittent] || FAKT[w.id]?.firma || p.emittent) : ''}`;
  const kurs = w.phys ? (ok(S.doc?.metalle?.[w.metall]?.eurG) ? eur2(S.doc.metalle[w.metall].eurG) : '–') : ok(p?.kurs?.wert) ? eur2(p.kurs.wert) : '–';
  return `<li class="bsr${auf ? ' auf' : ''}" id="emr-${esc(id)}"><button type="button" class="bsk" data-id="${esc(w.id)}" aria-expanded="${auf}" aria-controls="emd-${esc(id)}">${logo(w, 'lg-row')}`
    + `<span class="bsm"><b>${esc(w.name)}</b><small>${esc(sub)}</small></span>`
    + `<span class="bsz"><span class="fk emst"><b>${badge(w.steuer)}</b><span>Steuer</span></span>`
    + `<span class="fk"><b>${esc(kosten)}</b><span>${w.phys ? 'Lagerung extra' : 'Kosten im Jahr'}</span></span>`
    + `<span class="fk"><b class="${klasse(y1)}">${esc(ok(y1) ? spz(y1, 1) : '–')}</b><span>1 Jahr</span></span>`
    + `<span class="fk"><b>${esc(kurs)}</b><span>${w.phys ? 'Preis je Gramm' : 'Kurs'}</span></span></span>`
    + `${CHEV}</button><div class="bsd" id="emd-${esc(id)}"${auf ? '' : ' hidden'}>${auf ? details(w) : ''}</div></li>`;
}
function details(w) {
  if (!w) return '';
  // lange Texte stehen unter ihrer Bezeichnung statt rechtsbündig daneben
  const dl = rows => `<dl>${rows.filter(r => r && r[1] != null && r[1] !== '').map(([k, v]) => { const l = String(v).length > 34 ? ' class="emlang"' : ''; return `<dt${l}>${esc(k)}</dt><dd${l}>${esc(v)}</dd>`; }).join('')}</dl>`;
  let h = '<div class="bsg">';
  if (w.phys) {
    const ph = PHYS[w.metall];
    h += `<div class="bsb"><h4>Steuer und Kosten</h4>${dl([['Steuer nach 1 Jahr', 'steuerfrei'], ['Verkauf innerhalb eines Jahres', 'persönlicher Steuersatz, wenn alle privaten Verkaufsgewinne im Jahr 1.000 € erreichen'], ['Umsatzsteuer', ph.ustText], ['Laufende Kosten', 'keine, aber Lagerung (z. B. Schließfach) zahlst du selbst'], ['Kauf und Verkauf', 'Der Händler verkauft teurer, als er zurückkauft. Je kleiner der Barren, desto größer meist der Abstand.']])}</div>`;
    h += '</div>';
    h += `<div class="fglinks">${vglKnopf(w)}</div>`;
    h += `<ul class="bsn emq">${quellen(ph.q)}</ul>`;
    return h;
  }
  const p = w.p, f = fakt(p);
  const steuerZeile = w.steuer === 'frei' ? 'steuerfrei' : w.steuer === 'abg' ? 'Abgeltungsteuer, egal wie lange du es hältst' : 'nicht geprüft: hängt vom Lieferanspruch ab';
  h += `<div class="bsb"><h4>Steuer und Kosten</h4>${dl([['Steuer nach 1 Jahr', steuerZeile], w.steuer === 'frei' ? ['Verkauf innerhalb eines Jahres', 'persönlicher Steuersatz, wenn alle privaten Verkaufsgewinne im Jahr 1.000 € erreichen'] : null,
    ['Kosten im Jahr', f.kostenText || (ok(p.ter) ? `${pz(p.ter)} laufende Kosten laut Anbieter` : '–')], ['Lieferung des Metalls', f.liefer || (w.art === 'offen' ? 'beim Anbieter prüfen' : '–')]])}${f.extra ? `<p class="bshint">${esc(f.extra)}</p>` : ''}</div>`;
  const vol = ok(p.vol) ? (p.vol >= 1e9 ? nf(1).format(p.vol / 1e9) + ' Mrd. €' : nf(0).format(p.vol / 1e6) + ' Mio. €') : null;
  h += `<div class="bsb"><h4>Das Wertpapier</h4>${dl([['ISIN', p.isin], ['WKN', p.wkn], ['Herausgeber', p.emittent], ['Verwahrstelle', p.verwahrer], ['Aufgelegt', dmy(p.seit)], ['Volumen', vol],
    ['Risikoklasse', ok(p.sri) ? `${p.sri} von 7` : null], ['Kurs', ok(p.kurs?.wert) ? `${eur2(p.kurs.wert)} vom ${dmy(p.kurs.datum)}${p.boerse ? ' (' + p.boerse + ')' : ''}` : null]])}</div>`;
  const pf = p.perf || {}, pa = p.pa || {}, rk = p.risk || {};
  h += `<div class="bsb"><h4>Wertentwicklung</h4>${dl([['6 Monate', ok(pf.m6) ? spz(pf.m6, 1) : null], ['1 Jahr', ok(pf.y1) ? spz(pf.y1, 1) : null], ['3 Jahre', ok(pf.y3) ? spz(pf.y3, 1) : null],
    ['5 Jahre pro Jahr', ok(pa.y5) ? spz(pa.y5, 1) : null], ['10 Jahre pro Jahr', ok(pa.y10) ? spz(pa.y10, 1) : null], ['Schwankung 1 Jahr', ok(rk.v1) ? pz(rk.v1, 1) : null], ['Größter Rückgang 1 Jahr', ok(rk.dd1) ? pz(rk.dd1, 1) : null]])}</div>`;
  h += '</div>';
  const kid = okUrl(p.dok?.kid), fs = okUrl(p.dok?.factsheet);
  h += `<div class="fglinks">${vglKnopf(w)}<button type="button" class="linkbtn" data-chart="${esc(p.isin)}">Im Chart zeigen</button>${kid ? `<a href="${esc(kid)}" target="_blank" rel="noopener">Basisinformationsblatt (PDF)</a>` : ''}${fs ? `<a href="${esc(fs)}" target="_blank" rel="noopener">Factsheet (PDF)</a>` : ''}</div>`;
  if (f.q) h += `<ul class="bsn emq">${quellen(f.q)}</ul>`;
  return h;
}
function vglKnopf(w) {
  const id = w && (w.phys ? w.id : w.p?.isin);
  return id ? window.anlageVergleich?.knopf({key: 'em:' + id, name: w.name}) || '' : '';
}

/* ---------- Rechner ---------- */
function rechneWeg(w, A, T, g) {
  const ust = w.ust || 0, k = ok(w.kosten) ? w.kosten : 0;
  const start = A / (1 + ust / 100);
  const brutto = start * Math.pow(1 + g / 100, T);
  const ende = brutto * Math.pow(1 - k / 100, T);
  const gewinn = ende - A;
  const r = {w, A, T, ende, gewinn, kosten: brutto - ende, ustEur: A - start, steuer: 0, netto: ende, frei: false, privat: false};
  const st = ST();
  if (w.steuer === 'frei') {
    if (T > 1) r.frei = true;
    else if (st) { r.privat = true; const x = st.rechne({ertrag: gewinn, privat: true}); r.steuer = x.summe; r.unterFG = x.unterFG; }
  } else if (st) r.steuer = st.rechne({ertrag: gewinn}).summe;
  r.netto = ende - r.steuer;
  return r;
}
function rechner() {
  if (!S.gebaut || !S.doc) return;
  const m = S.metall, A = S.betrag, d = DAUER.find(x => x[0] === S.dauer) || DAUER[1], T = d[3], g = S.entw;
  const an = !!ST()?.offen('stx-em');
  const R = wege(m).filter(w => w.steuer !== 'offen').map(w => rechneWeg(w, A, T, g));
  const wert = r => an ? r.netto : r.ende;
  R.sort((a, b) => wert(b) - wert(a));
  if (!R.some(r => r.w.id === S.wahl)) S.wahl = R[0]?.w.id || '';
  const max = Math.max(...R.map(wert), 1);
  const ref = produkt(REF[m]);
  const hist = [];
  if (ok(ref?.pa?.y10)) hist.push(`in den letzten 10 Jahren ${spz(ref.pa.y10, 1)} pro Jahr`);
  if (ok(ref?.perf?.y1)) hist.push(`im letzten Jahr ${spz(ref.perf.y1, 1)}`);
  $('emhist').textContent = hist.length ? `Zum Vergleich ${kurzName(ref)}: ${hist.join(', ')}. Vergangene Preise sagen nichts über die Zukunft.` : '';
  const aus = $('emaus');
  aus.hidden = an;
  aus.innerHTML = an ? '' : 'Vor Steuern gerechnet. Klapp unten den <b>Steuerrechner</b> auf: Dann siehst du, was dir nach Steuern bleibt. Gerade hier ist der Unterschied groß.';
  const sub = r => {
    const t = [];
    t.push(r.gewinn >= 0 ? `${eur0(r.gewinn)} Gewinn` : `${eur0(-r.gewinn)} Verlust`);
    if (r.ustEur > 0.5) t.push(`${eur0(r.ustEur)} Umsatzsteuer`);
    if (r.kosten > 0.5) t.push(`${eur0(r.kosten)} Kosten`);
    if (r.w.phys) t.push('ohne Händler-Aufschlag');
    if (an) t.push(r.frei ? 'steuerfrei' : r.steuer > 0 ? `${eur0(r.steuer)} Steuer` : r.privat && r.unterFG ? 'steuerfrei (Freigrenze)' : 'keine Steuer');
    return t.join(' · ');
  };
  $('emres').innerHTML = R.map((r, i) => `<button type="button" class="cr emr${r.w.id === S.wahl ? ' an' : ''}" data-w="${esc(r.w.id)}" aria-pressed="${r.w.id === S.wahl}">`
    + `<span>${logo(r.w, 'lg-opt')}<span><b>${esc(r.w.name)}</b><small>${esc(sub(r))}</small></span></span>`
    + `<i style="width:${Math.max(2, wert(r) / max * 100).toFixed(1)}%"${i === 0 ? ' class="best"' : ''}></i><b>${esc(eur0(wert(r)))}</b></button>`).join('');
  // Fazit: bester Weg gegen den schwächsten
  const f = $('emfazit');
  if (R.length > 1) {
    const a = R[0], z = R[R.length - 1], diff = wert(a) - wert(z);
    const grund = an && a.steuer < z.steuer - 1 ? (a.frei ? ', weil der Gewinn nach mehr als einem Jahr steuerfrei ist' : ', vor allem wegen der Steuer') : z.ustEur > 0.5 ? ', vor allem wegen der Umsatzsteuer auf Barren' : z.kosten > a.kosten + 1 ? ', vor allem wegen der Kosten' : '';
    const haendler = R.some(x => x.w.phys) ? ' Bei Barren und Münzen kommt noch der Aufschlag des Händlers dazu.' : '';
    f.innerHTML = (diff >= 1 ? `Nach ${esc(d[4])} bleiben dir mit <b>${esc(a.w.name)}</b> ${esc(eur0(diff))} mehr als mit ${esc(z.w.name)}${esc(grund)}.` : 'Alle Wege enden hier ungefähr gleich.') + esc(haendler);
  } else f.textContent = '';
  // Steuerrechner für den gewählten Weg
  const r = R.find(x => x.w.id === S.wahl);
  const st = ST();
  if (r && st) {
    const was = 'Gewinn', wann = `mit ${r.w.name} nach ${d[4]}`;
    let o;
    if (r.frei) o = {ertrag: Math.round(r.gewinn * 100) / 100, was, wann, steuerfrei: r.gewinn > 0 ? `Nach mehr als einem Jahr ist der Gewinn von ${eur2(r.gewinn)} steuerfrei (§ 23 EStG)${r.w.phys ? '' : ', weil ' + r.w.name + ' einen Lieferanspruch hat'}.` : true};
    else if (r.privat) o = {ertrag: Math.round(r.gewinn * 100) / 100, was, wann, privat: true};
    else o = {ertrag: Math.round(r.gewinn * 100) / 100, was, wann, hinweis: `${r.w.name} hat keinen Lieferanspruch: Der Gewinn zählt zu den Kapitalerträgen, auf ihn fällt Abgeltungsteuer an, egal wie lange du das Wertpapier hältst.`};
    st.zeige('stx-em', o);
  } else st?.zeige('stx-em', null);
  const weg = t => rechneWeg(r.w, A, t, g);
  window.anlageInflation?.zeige('inf-em', r ? {name: r.w.name, mit: r.w.name, wo: 'Wert in Euro', wann: 'Nach ' + d[4], jahre: T, ein: () => A, wert: t => weg(t).ende,
    steuer: t => { const x = weg(t); return {steuerfrei: x.frei, privat: x.privat}; }, verlaengern: g ? `Der Preis ändert sich in der Rechnung jedes Jahr um ${spz(g, 0)}.` : 'Der Preis bleibt in der Rechnung gleich.'} : null);
}

/* ---------- Gut zu wissen ---------- */
function wissen() {
  const ref = produkt(REF[S.metall]), dd = ref?.risk?.dd1, n = MNAME[S.metall];
  $('emwis').innerHTML = [
    ['Ein Jahr und ein Tag', `${n} zum Anfassen und Wertpapiere mit Lieferanspruch: Gewinne sind nach mehr als einem Jahr steuerfrei. Verkaufst du früher, zählt dein persönlicher Steuersatz, wenn alle privaten Verkaufsgewinne im Jahr zusammen 1.000 € erreichen.`],
    ['Umsatzsteuer', 'Anlagegold ist von der Umsatzsteuer befreit. Silber, Platin und Palladium kosten als Barren 19 % Umsatzsteuer, die du erst über Preisgewinne wieder hereinholst.'],
    ['Keine Zinsen', `Edelmetalle zahlen weder Zinsen noch Dividenden. Du verdienst nur, wenn der Preis steigt, und er schwankt stark${ok(dd) ? `: ${kurzName(ref)} lag in den letzten zwölf Monaten zeitweise ${pz(Math.abs(dd), 0)} unter seinem Hoch` : ''}.`],
  ].map(([t, x]) => `<li><b>${esc(t)}</b><p>${esc(x)}</p></li>`).join('');
}

/* ---------- Gesamtbild ---------- */
function alles(anim) {
  stand();
  if (!S.gebaut || !S.doc) return;
  preis(anim);
  chart();
  liste();
  einheiten();
  rechner();
  wissen();
}
function zeigen() {
  bauen();
  if (!S.doc) { stand(); return; }
  alles(false);
}
const istDa = () => window.anlageZiel?.v === 'edelmetalle';
function stand() {
  const el = $('emstand');
  if (!el) return;
  if (!S.doc) { el.textContent = S.fehler || 'Edelmetallpreise werden geladen …'; return; }
  const t = [`${produkte().length} Wertpapiere auf Gold, Silber, Platin und Palladium`];
  if (S.doc.spotZeit) t.push('Preise\u00a0vom\u00a0' + zeitText(S.doc.spotZeit));
  else { const d = produkte().map(p => p.kurs?.datum).filter(Boolean).sort().pop(); if (d) t.push('Kurse\u00a0vom\u00a0' + dmy(d)); }
  el.textContent = t.join('\u00a0· ');
}
function kachel() {
  const eur = S.doc?.metalle?.gold?.eur;
  window.anlageKachel('em', ok(eur) && nf(0).format(Math.round(eur)), '€', '1 Unze Gold');
}

/* ---------- Für Startseite und Suche ---------- */
function zeige(p) {
  bauen();
  if (p?.metall && MNAME[p.metall]) { if (p.metall !== S.metall) { S.metall = p.metall; S.wahl = ''; const r = $('emm-' + p.metall); if (r) r.checked = true; speichern(); } }
  if (p?.isin) { const x = produkt(p.isin); if (x) { if (x.metall !== S.metall) { S.metall = x.metall; const r = $('emm-' + x.metall); if (r) r.checked = true; } S.offen.add(p.isin); } }
  faerben();
  const id = p?.isin || (p?.phys && MNAME[p.metall] ? 'phys-' + p.metall : '');  // phys: die Zeile mit Barren und Münzen aufklappen
  if (id) S.offen.add(id);
  if (S.doc) alles(false);
  const hin = () => requestAnimationFrame(() => {
    const li = id ? $('emr-' + id) : null;
    if (li) { window.anlageRolle(li); li.querySelector('button')?.focus({preventScroll: true}); }
  });
  if (istDa()) hin();
  else { addEventListener('ansicht', hin, {once: true}); location.hash = 'edelmetalle'; }
}
// v: Suche auf der Seite „Vergleich“, dann stehen für das Metall selbst die Barren
function suche(tok, _, v) {
  if (!S.doc || !tok.length) return [];
  const T = [];
  const allg = /^(edelmetall|edelm|metall|rohstoff|barren|muenze|munze)/.test(tok[0]);
  for (const [m, n] of METALLE) {
    const s = norm(`${n} ${n}preis ${n}kurs edelmetall edelmetalle barren muenzen rohstoff ${m === 'gold' ? 'goldbarren goldmuenzen krugerrand' : ''}`);
    if (!tok.every(w => s.includes(w))) continue;
    const x = S.doc.metalle?.[m];
    if (!x || !ok(x.eur)) continue;
    T.push([allg ? 300 - METALLE.findIndex(q => q[0] === m) : norm(n).startsWith(tok[0]) ? 400 : 250, {
      html: `${barren(m, 'lg-opt')}<span class="ot"><span class="sr">Edelmetall: </span><b>${esc(v ? PHYS[m].name : n + 'preis')}</b><small>${esc((v ? 'zum Anfassen, ' : '') + eur2(x.eurG))} je Gramm</small></span><span class="ow">${esc(eur2(x.eur))}<small>je Feinunze</small></span>`,
      p: {key: 'em:phys-' + m, name: PHYS[m].name}, go: () => zeige({metall: m})}]);
  }
  for (const p of produkte()) {
    const f = fakt(p);
    const s = norm(`${p.name} ${kurzName(p)} ${p.isin} ${p.wkn || ''} ${MNAME[p.metall]} etc edelmetall ${p.emittent || ''}`);
    if (!tok.every(w => s.includes(w))) continue;
    const nm = norm(kurzName(p));
    T.push([(tok.every(w => nm.includes(w)) ? 200 : 0) + (nm.startsWith(tok[0]) ? 100 : 0) + (f.steuer === 'offen' ? 0 : 20) + Math.min(10, (p.vol || 0) / 3e9), {
      html: `${logo({id: p.isin, p}, 'lg-opt')}<span class="ot"><span class="sr">Edelmetall: </span><b>${esc(kurzName(p))}</b><small>${esc([MNAME[p.metall], STEUER_TEXT[f.steuer]].join(' · '))}</small></span><span class="ow">${esc(ok(p.kurs?.wert) ? eur2(p.kurs.wert) : '–')}<small>Kurs</small></span>`,
      p: {key: 'em:' + p.isin, name: kurzName(p)}, go: () => zeige({isin: p.isin})}]);
  }
  if (!T.length) return [];
  T.sort((x, y) => y[0] - x[0]);
  const items = T.slice(0, 4).map(x => x[1]);
  if (T.length > 4) items.push({mehr: true, html: `Alle Edelmetalle ›`, go: () => { location.hash = 'edelmetalle'; }});
  return items;
}
/* ---------- Fakten für den Vergleich über alle Anlagearten (vergleich.js) ---------- */
// id: ISIN oder phys-METALL. undefined: lädt noch, null: gibt es nicht mehr
function vglFakten(id, {A, J, p: ann = 6}) {
  if (!S.doc) return S.da ? null : undefined;
  const phys = id.startsWith('phys-'), p = phys ? null : produkt(id), m = phys ? id.slice(5) : p?.metall;
  if (!MNAME[m] || (!phys && !p)) return null;
  const V = window.anlageVergleich, w = wege(m).find(x => x.id === id), n = MNAME[m], f = phys ? null : fakt(p), ust = w.ust || 0, frei = w.steuer === 'frei';
  // Barren wie ein Wertpapier auf das Metall: bei Gold Xetra-Gold (1 Anteil = 1 g), sonst mit dessen kleinen laufenden Kosten
  const q = phys ? produkt(REF[m]) : p, v = q?.perf?.['y' + J], lang = [J, 5, 3, 1].find(j => j <= J && ok(q?.pa?.['y' + j]));
  const je = S.doc.metalle?.[m]?.eurG, dd = q?.risk?.dd1, extra = f && ok(f.kosten) && f.kosten > 0;
  const zeit = J === 1 ? 'im letzten Jahr' : `in den letzten ${J} Jahren`;
  return {
    name: w.name, kurz: V.kuerze(w.name, 60), art: phys ? `${n} zum Anfassen` : `${n} · ${ART[w.art]}`, logo: cls => logo(w, cls),
    zeig: () => zeige(phys ? {metall: m, phys: true} : {isin: id}),
    zahl: phys && ok(je) ? {v: eur2(je), t: 'Materialwert je Gramm'} : lang ? {v: spz(q.pa['y' + lang]), t: lang === 1 ? 'im letzten Jahr' : `im Jahr, letzte ${lang} Jahre`} : {v: ok(p?.kurs?.wert) ? eur2(p.kurs.wert) : 'kein Kurs', t: 'Kurs'},
    ertrag: J > 10 ? {summe: A / (1 + ust / 100) * ((1 + ann / 100) * (1 - (w.kosten > 0 ? w.kosten : 0) / 100)) ** J - A, jahre: J, art: 'annahme',
        wie: `${pz(ann, ann % 1 ? 1 : 0)} im Jahr${ust ? `, abzüglich ${ust}${NB}% Umsatzsteuer beim Kauf` : w.kosten > 0 ? `, davon gehen ${pz(w.kosten)} laufende Kosten ab` : ''}`, steuer: frei ? {steuerfrei: true} : {}}
      : ok(v) ? {summe: A / (1 + ust / 100) * (1 + v / 100) - A, jahre: J, art: 'rueck', wie: ust ? `${n} ${spz(v)} ${zeit}, abzüglich ${ust}${NB}% Umsatzsteuer beim Kauf` : `${spz(v)} ${zeit}`,
      steuer: frei ? (J > 1 ? {steuerfrei: true} : {privat: true}) : {}} : null,
    warum: `Es gibt noch keine Zahlen für ${J === 1 ? 'ein Jahr' : J + ' Jahre'}${p?.seit ? `: Das Wertpapier ist erst seit dem ${dmy(p.seit)} am Markt` : ''}.`,
    warn: ust ? [`Beim Kauf zahlst du ${ust}${NB}% Umsatzsteuer. Erst wenn der Preis so weit gestiegen ist, dass er sie ausgleicht, machst du Gewinn.`] : [],
    fragen: {
      zusage: ['Nichts', 'Edelmetalle zahlen keine Zinsen. Du verdienst nur, wenn der Preis steigt, und er schwankt stark.' + (ok(dd) && rund(dd, 1) < 0 ? ` In den letzten zwölf Monaten lag er zeitweise ${pz(Math.abs(dd), 0)} unter seinem Hoch.` : '')],
      sicher: phys ? ['Gehört dir, du musst es selbst schützen', 'Barren und Münzen gehören dir direkt, es kann kein Herausgeber pleitegehen. Vor Diebstahl musst du sie selbst schützen, zum Beispiel in einem Schließfach. Vor fallenden Preisen schützt das nicht.']
        : ['Kursrisiko und Risiko des Herausgebers', `Das Wertpapier ist eine Schuldverschreibung, kein Sondervermögen wie ein Fonds. Geht der Herausgeber pleite, kann Geld verloren gehen.${p.verwahrer ? ` Das ${n} dahinter verwahrt ${p.verwahrer}.` : ''}${ok(p.sri) ? ` Risikoklasse ${p.sri} von 7.` : ''}`],
      frei: phys ? ['Jederzeit, zum Ankaufspreis des Händlers', 'Du kannst jederzeit an einen Händler verkaufen. Er zahlt weniger, als er selbst verlangt. Je kleiner der Barren, desto größer ist meist der Abstand.']
        : ['Jeden Börsentag', `Du kannst an jedem Handelstag an der Börse verkaufen, zum Kurs des Tages.${w.art === 'mit' && f.liefer ? ` Lieferung des Metalls: ${f.liefer}` : ''}`],
      kosten: phys ? [ust ? `${ust}${NB}% Umsatzsteuer und Händleraufschlag` : 'Aufschlag des Händlers, Lagerung', `${ust ? 'Umsatzsteuer: ' + PHYS[m].ustText : PHYS[m].ustText.replace(/^Keine: /, '')} Der Aufschlag des Händlers und die Lagerung kommen dazu, beides ist hier nicht eingerechnet.`]
        : [w.kosten > 0 ? `${pz(w.kosten)} im Jahr` : w.kosten === 0 ? 'Keine laufenden Kosten' : 'Siehe Anbieter', (f.kostenText ? f.kostenText : ok(p.ter) ? `${pz(p.ter)} laufende Kosten laut Anbieter, in der Wertentwicklung schon abgezogen.` : 'Die Kosten stehen im Basisinformationsblatt.')
          + (extra ? ' Dieses Entgelt ist in der Wertentwicklung nicht abgezogen.' : '') + ' Ordergebühren und Depotkosten hängen von deiner Bank ab.'],
      steuer: frei ? ['Nach mehr als einem Jahr steuerfrei', `Nach mehr als einem Jahr ist der Gewinn steuerfrei.${phys ? '' : ' Das liegt am Anspruch auf Lieferung.'} Verkaufst du früher, zählt dein persönlicher Steuersatz, wenn alle privaten Verkaufsgewinne im Jahr zusammen 1.000 € erreichen.${f?.extra ? ' ' + f.extra : ''}`]
        : w.steuer === 'abg' ? ['Immer Abgeltungsteuer', 'Du hast keinen Anspruch auf Lieferung des Metalls. Deshalb zählt der Gewinn zu den Kapitalerträgen, egal wie lange du das Wertpapier hältst.']
        : ['Vor dem Kauf prüfen', 'Ob der Gewinn nach mehr als einem Jahr steuerfrei ist, hängt vom Anspruch auf Lieferung ab. Dazu haben wir keine verlässliche Quelle gefunden. Nach Steuern rechnen wir hier vorsichtig mit Abgeltungsteuer.'],
    },
    daten: (phys ? [['Materialwert je Gramm', ok(je) ? eur2(je) : ''], ['Materialwert je Feinunze', ok(S.doc.metalle?.[m]?.eur) ? eur2(S.doc.metalle[m].eur) : ''], ['Umsatzsteuer', ust ? `${ust}${NB}%` : 'keine']]
      : [['ISIN', p.isin], ['Herausgeber', p.emittent], ['Kurs', ok(p.kurs?.wert) ? `${eur2(p.kurs.wert)} vom ${dmy(p.kurs.datum)}` : ''], ['Verwahrstelle', p.verwahrer], ['Aufgelegt', dmy(p.seit)]])
      .filter(z => z[1]).map(([k, x]) => [k, V.kuerze(x, 200)]),
  };
}
Object.assign(D(), {emSuche: suche, emZeige: zeige, emVgl: vglFakten});

/* ---------- Datenbank ---------- */
function aufbereiten(doc) {
  if (!doc || typeof doc !== 'object') return null;
  const metalle = {};
  for (const [m] of METALLE) {
    const x = doc.metalle?.[m];
    if (!x || !ok(x.eur) || x.eur <= 0 || x.eur > 1e6) continue;
    metalle[m] = {eur: x.eur, eurG: ok(x.eurG) ? x.eurG : x.eur / UNZE, usd: ok(x.usd) ? x.usd : null, diffPz: ok(x.diffPz) && Math.abs(x.diffPz) < 50 ? x.diffPz : null,
      quelle: x.quelle === 'Xetra-Gold' ? 'Xetra-Gold' : null, datum: typeof x.datum === 'string' ? x.datum : null};
  }
  const P = [];
  for (const p of Array.isArray(doc.produkte) ? doc.produkte : []) {
    if (!p || typeof p.isin !== 'string' || !/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(p.isin) || typeof p.name !== 'string' || !MNAME[p.metall]) continue;
    const t = (v, n = 90) => typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null;
    const zahlen = o => { const out = {}; if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) if (ok(v)) out[k] = v; return out; };
    P.push({isin: p.isin, wkn: t(p.wkn, 8), name: t(p.name), metall: p.metall, emittent: t(p.emittent, 60), ter: ok(p.ter) && p.ter >= 0 && p.ter < 5 ? p.ter : null,
      seit: t(p.seit, 10), vol: ok(p.vol) ? p.vol : null, sri: Number.isInteger(p.sri) && p.sri >= 1 && p.sri <= 7 ? p.sri : null, verwahrer: t(p.verwahrer, 80),
      perf: zahlen(p.perf), pa: zahlen(p.pa), risk: zahlen(p.risk), dok: {kid: okUrl(p.dok?.kid), factsheet: okUrl(p.dok?.factsheet)},
      kurs: p.kurs && ok(p.kurs.wert) ? {wert: p.kurs.wert, datum: t(p.kurs.datum, 10), vortag: ok(p.kurs.vortag) ? p.kurs.vortag : null} : null,
      boerse: t(p.boerse, 40)});
  }
  if (!P.length && !Object.keys(metalle).length) return null;
  return {metalle, produkte: P, eurusd: doc.eurusd && ok(doc.eurusd.wert) ? {wert: doc.eurusd.wert, datum: String(doc.eurusd.datum || ''), quelle: doc.eurusd.quelle === 'EZB' ? 'EZB' : 'comdirect'} : null,
    spotZeit: typeof doc.spotZeit === 'string' ? doc.spotZeit : null};
}
async function verbinde() {
  const C = window.claude;
  if (!C?.use) { S.fehler = 'Die Edelmetallpreise können hier nicht geladen werden.'; stand(); return; }
  const timer = setTimeout(() => { if (!S.da && !S.doc) { S.fehler = 'Die Edelmetallpreise antworten gerade nicht. Bitte später noch einmal öffnen.'; stand(); } }, 10000);
  let db = null;
  try { db = window.anlageDb ? window.anlageDb() : await C.use('db'); } catch {}
  if (!db) { clearTimeout(timer); S.fehler = 'Die Edelmetallpreise können hier gerade nicht geladen werden.'; stand(); return; }
  S.db = db;
  db.collection('edelmetalle').onSnapshot(snap => {
    let doc = null;
    for (const d of snap.docs) if (d.id === 'liste') doc = d.data();
    const x = aufbereiten(doc);
    if (!snap.metadata?.fromCache) { S.da = true; clearTimeout(timer); }
    const erst = !S.doc;
    if (x) { S.doc = x; S.fehler = ''; S.kurse.clear(); }
    else if (S.da) { S.doc = null; S.fehler = 'Gerade sind keine Edelmetallpreise gespeichert.'; }
    if (S.gebaut && S.doc) alles(!erst); else stand();
    kachel();
    document.dispatchEvent(new CustomEvent('anlage-daten', {detail: 'em'}));
  }, () => { clearTimeout(timer); S.fehler = 'Die Edelmetallpreise konnten nicht geladen werden.'; stand(); });
}
document.addEventListener('anlage-steuer', () => { if (S.gebaut && S.doc) rechner(); });
addEventListener('ansicht', e => {
  if (e.detail?.v !== 'edelmetalle') return;
  if (e.detail.metall && MNAME[e.detail.metall] && e.detail.metall !== S.metall) { S.metall = e.detail.metall; S.wahl = ''; speichern(); const r = $('emm-' + S.metall); if (r) r.checked = true; }
  faerben();
  zeigen();
});
let rsT = 0, rsW = innerWidth;
addEventListener('resize', () => {
  if (!istDa() || innerWidth === rsW) return;
  rsW = innerWidth;
  clearTimeout(rsT);
  rsT = setTimeout(() => chart(), 200);
});
if (istDa() && MNAME[window.anlageZiel.metall]) S.metall = window.anlageZiel.metall;
faerben();
if (istDa()) zeigen();
verbinde();
})();
