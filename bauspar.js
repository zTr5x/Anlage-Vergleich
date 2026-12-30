/* Anlage-Vergleich: Bausparen (#bausparen). Von oben nach unten:
   1 „Welcher Bausparvertrag passt zu dir?“ mit genau einer Empfehlung, dann der Rechner für einen Vertrag (2 Ansparen, 3 Zurückzahlen, alles zusammen),
   zuletzt alle Verträge. Die Antworten auf die Fragen füllen den Rechner; was man im Rechner verstellt, ändert die Empfehlung nicht.
   Gerechnet wird in bauspar-rechnen.js, alle Werte sind Näherungen. Tarife aus der Sammlung „bauspar“, Quellen in meta/bauspar.
   Die Landesbausparkassen (LBS) gibt es nur in ihren Bundesländern (Feld laender). */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const ok = v => typeof v === 'number' && isFinite(v);
const NB = '\u00a0';
const NF = new Map();
const nf = (d, min = d) => { const k = d + '/' + min; let f = NF.get(k); if (!f) NF.set(k, f = new Intl.NumberFormat('de-DE', {minimumFractionDigits: min, maximumFractionDigits: d})); return f; };
const pz = (v, d = 2) => ok(v) ? nf(d).format(v) + NB + '%' : '–';
const pm = v => ok(v) ? nf(2, 0).format(v) + NB + '‰' : '–';
const pz0 = v => ok(v) ? nf(2, 0).format(v) + NB + '%' : '–';
const eur0 = v => ok(v) ? nf(0).format(Math.round(v)) + NB + '€' : '–';
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9&]+/g, ' ').trim();
const hue = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.codePointAt(0)) % 360; return h; };
const D = () => window.anlage || (window.anlage = {});
const M = window.anlageBauspar, {plusAb, entgelt} = M;
const DAUER_J = [1, 1, 2, 4, 7, 15];
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

// Bilder in logos/bsv-*.webp; ohne Bild steht der Name in der Kachel (docs/logos-quellen.md)
const LOGO = {BHW: 'bhw', Debeka: 'debeka', 'Schwäbisch Hall': 'schwaebisch-hall', 'Signal Iduna': 'signal-iduna', 'Wüstenrot': 'wuestenrot'};
const KURZ = {'Alte Leipziger': 'AL', 'Bausparkasse Mainz': 'BKM'};
const ART_TAG = {sparen: 'Spartarif', sofort: 'Sofortfinanzierung', riester: 'Wohn-Riester', energie: 'nur energetisch'};
const ZIELE = [['', 'Alle'], ['darlehen', 'Günstiges Darlehen'], ['sparen', 'Sparen mit Bonus'], ['riester', 'Wohn-Riester'], ['sofort', 'Sofortfinanzierung']];
const SORT = [['sz', 'Niedrigster Darlehenszins'], ['eff', 'Niedrigster Effektivzins'], ['zut', 'Schnellste Zuteilung'], ['gz', 'Höchster Guthabenzins'], ['rp', 'Niedrigste Rückzahlung im Jahr'], ['kasse', 'Bausparkasse (A–Z)']];
const LAENDER = ['Baden-Württemberg', 'Bayern', 'Berlin', 'Brandenburg', 'Bremen', 'Hamburg', 'Hessen', 'Mecklenburg-Vorpommern', 'Niedersachsen', 'Nordrhein-Westfalen', 'Rheinland-Pfalz', 'Saarland', 'Sachsen', 'Sachsen-Anhalt', 'Schleswig-Holstein', 'Thüringen'];
const SKEY = 'bausparRechner';
const MIN = 5000;    // kleinste Bausparsumme
const ANNAHME = 50;  // So viel Prozent Guthaben nimmt der Rechner an, wenn ein Tarif kein Mindestguthaben nennt
const EGAL = 21;     // rechtes Ende des Reglers für den Termin
const ZWECKE = [['kauf', 'Kaufen, bauen, umbauen'], ['energie', 'Energetisch sanieren'], ['abloesen', 'Kredit ablösen'], ['sparen', 'Einfach sparen']];
const MODI = [['schnell', 'Schnellst\u00admöglich'], ['tarif', 'Laut Anbieter'], ['selbst', 'Selbst']];
const ALTER = [[24, 'bis 24'], [29, '25–29'], [30, 'ab 30']];
const WICHTIG = [['kosten', 'Unterm Strich günstig'], ['zins', 'Niedriger Zins'], ['rate', 'Kleine Rate'], ['schnell', 'Schnell zugeteilt']];
const GSUM = {min: 1e4, max: 5e5, chips: [2e4, 5e4, 1e5, 2e5]}, GEIN = {max: 1e5, chips: [1e3, 5e3, 1e4, 2e4]};
Object.assign(window.anlageGeld ||= {}, {bfsum: GSUM, bfein: GEIN, bfrate: {max: 2000, chips: [50, 100, 200, 500]}, bsum: GSUM, bein: GEIN});
const FRAGEN = Object.freeze({zweck: 'kauf', bs: 50000, jahre: null, modus: 'tarif', rate: 200, ein: 0, hoechst: null, alter: 30, wichtig: 'kosten'});

// f: Antworten auf die Fragen. bs, modus, rate, ein, wahl und mehr gehören zum Rechner (wahl leer: der beste Vertrag, mehr: Euro über der vereinbarten Rate). Der Rest gilt für die Liste
const S = {tarife: new Map(), meta: null, da: false, fehler: '', f: {...FRAGEN}, bs: 50000, modus: 'tarif', rate: null, ein: 0, wahl: '', mehr: 0,
  ziel: '', land: '', kasse: '', sort: 'sz', offen: new Set(), gebaut: false};
// Was gerade auf der Seite steht: b Ergebnis der Fragen, t und r Vertrag und Rechnung, rate im Monat, til Rückzahlung, hin Hinweis nach einer Änderung
const E = {b: null, t: null, id: '', r: null, rate: null, til: null, hin: ''};
window.anlageAnfang(S, ['f', 'bs', 'modus', 'rate', 'ein', 'wahl', 'mehr', 'ziel', 'land', 'kasse', 'sort', 'offen'], () => {
  E.id = E.hin = ''; speichern(); S.gebaut = false;  // baut sich beim nächsten Zeigen neu auf
  if (window.anlageZiel?.v === 'bauspar') zeichnen();
  kachel();
});
const eins = (L, v) => L.some(z => z[0] === v), im = (v, a, b) => ok(v) && v >= a && v <= b;
try {
  const x = JSON.parse(localStorage.getItem(SKEY) || 'null');
  if (x && typeof x === 'object') {
    for (const k of ['bs', 'rate', 'ein']) if (im(x[k], 0, 1e8)) S[k] = x[k];
    if (x.v === 2) {
      if (eins(MODI, x.modus) && (x.modus !== 'selbst' || S.rate !== null)) S.modus = x.modus;
      if (typeof x.wahl === 'string') S.wahl = x.wahl;
      if (im(x.mehr, 0, 1e6)) S.mehr = x.mehr;
      const f = x.f && typeof x.f === 'object' ? x.f : {}, n = {...FRAGEN};
      for (const [k, L] of [['zweck', ZWECKE], ['modus', MODI], ['alter', ALTER], ['wichtig', WICHTIG]]) if (eins(L, f[k])) n[k] = f[k];
      for (const k of ['bs', 'rate', 'ein', 'hoechst']) if (im(f[k], 0, 1e8)) n[k] = f[k];
      if (im(f.jahre, 2, EGAL - 1)) n.jahre = f.jahre;
      S.f = n;
    } else {  // Stand von vor den Fragen: Eine leere Rate hieß Regelsparbeitrag
      S.modus = S.rate === null ? 'tarif' : 'selbst';
      S.f = {...FRAGEN, bs: S.bs, ein: S.ein, modus: S.modus, rate: S.rate ?? FRAGEN.rate};
    }
    if (eins(ZIELE, x.ziel)) S.ziel = x.ziel;
    if (LAENDER.includes(x.land)) S.land = x.land;
    if (typeof x.kasse === 'string') S.kasse = x.kasse;
    if (eins(SORT, x.sort)) S.sort = x.sort;
  }
} catch {}
const speichern = () => { try { localStorage.setItem(SKEY, JSON.stringify({v: 2, f: S.f, bs: S.bs, modus: S.modus, rate: S.rate, ein: S.ein, wahl: S.wahl, mehr: S.mehr, ziel: S.ziel, land: S.land, kasse: S.kasse, sort: S.sort})); } catch {} };

/* ---------- Texte ---------- */
const plural = (n, a, b) => n + NB + (n === 1 ? a : b);
function dauerKurz(m) {
  const j = Math.floor(m / 12), r = m % 12;
  if (!j) return plural(r, 'Monat', 'Monate');
  return j + NB + 'J.' + (r ? ' ' + r + NB + 'Mon.' : '');
}
function dauerLang(m, dativ) {
  const j = Math.floor(m / 12), r = m % 12;
  const J = plural(j, 'Jahr', dativ ? 'Jahren' : 'Jahre'), M = plural(r, 'Monat', dativ ? 'Monaten' : 'Monate');
  return j && r ? J + ' und ' + M : j ? J : M;
}
function monatAb(m) {
  const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + m);
  return MONATE[d.getMonth()] + ' ' + d.getFullYear();
}
function datumText(iso) {
  const m = /^(\d{4})-(\d\d)(?:-(\d\d))?/.exec(String(iso || ''));
  if (!m) return '';
  return m[3] ? `${+m[3]}. ${MONATE[+m[2] - 1]} ${m[1]}` : `${MONATE[+m[2] - 1]} ${m[1]}`;
}
const heute = () => { const d = new Date(), z = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + z(d.getMonth() + 1) + '-' + z(d.getDate()); };
const gilt = tag => !tag || String(tag) >= heute();  // Frist JJJJ-MM-TT, der Tag selbst zählt noch
const tagKurz = iso => String(iso).split('-').reverse().join('.');
// neuer Riester-Vertrag möglich? Eigener Riester-Tarif oder Variante, deren Frist noch läuft
const riester = t => t.art === 'riester' || (!!t.riester && gilt(t.riesterBis));
const tname = t => String(t.tarif).replace(/ %/g, NB + '%');
const name = t => t.kasse + ' ' + tname(t);
const effText = t => !Array.isArray(t.eff) ? '' : t.eff[0] === t.eff[1] ? pz(t.eff[0]) : `${nf(2).format(t.eff[0])} bis ${pz(t.eff[1])}`;
const effMin = t => Array.isArray(t.eff) ? t.eff[0] : 99;
const waehlbar = t => /wählbar/.test(t.ztbText || '');
const istLbs = k => /^LBS /.test(k);
const dabei = t => !S.land || !t.laender || t.laender.includes(S.land);  // im gewählten Bundesland zu haben (ohne Wahl: irgendwo)
const sicher = t => !t.laender || (!!S.land && t.laender.includes(S.land));  // auch ohne Wahl des Bundeslands zu haben
const passtKasse = t => !S.kasse || t.kasse === S.kasse || (S.kasse === 'LBS' && istLbs(t.kasse));
const und = L => L.length < 2 ? L.join('') : L.slice(0, -1).join(', ') + ' und ' + L[L.length - 1];
const eurG = v => Number.isInteger(v) ? eur0(v) : nf(2).format(v) + NB + '€';
function logo(t, cls) {
  const k = t.kasse, bild = istLbs(k) ? 'lbs' : Object.hasOwn(LOGO, k) ? LOGO[k] : '', txt = KURZ[k] || k;
  if (bild) return `<span class="logo ${cls}"><img src="logos/bsv-${bild}.webp" alt="" loading="lazy" decoding="async"></span>`;
  return `<span class="logo mono kvg ${cls}${txt.length > 7 ? ' lang' : ''}" style="--h:${hue(k)}" aria-hidden="true">${esc(txt)}</span>`;
}

/* ---------- Oberfläche ---------- */
const sparBonus = t => !!t.gzPlus || t.art === 'sparen' || /Sparzahlungen|Einzahlungen|Zinsplus/.test(t.bonus || '');
const gzWert = r => r.t.gz + (r.t.gzPlus && r.zut >= plusAb(r.t) ? r.t.gzPlus : 0);

function geld(el) {
  const s = String(el?.value || '').replace(/[^\d,]/g, '').replace(',', '.');
  return s === '' ? null : Math.max(0, Number(s) || 0);
}
const fmt = v => v == null ? '' : nf(0).format(Math.round(v));
const regler = o => window.anlageRegler.html(o);
const stell = (id, v, neu) => window.anlageRegler.setzen(id, v, neu);
const wahl = (cls, name, vor, L, an) => `<div class="${cls}" role="radiogroup">${L.map(([v, t]) => `<input type="radio" name="${name}" id="${vor}${v}" value="${v}"${v === an ? ' checked' : ''}><label for="${vor}${v}">${esc(t)}</label>`).join('')}</div>`;
const feld = (titel, inhalt) => `<fieldset class="ctl"><legend>${titel}</legend>${inhalt}</fieldset>`;
const klein = (t, id) => `<p class="bshint"${id ? ` id="${id}"` : ''}>${t}</p>`;
const geldfeld = (id, name, v, unten = '') => `<div class="ctl"><label for="${id}" id="${id}l">${name}</label><div class="unit"><input type="text" id="${id}" inputmode="numeric" autocomplete="off" value="${fmt(v)}"><span>€</span></div>${unten}</div>`;
const laenderwahl = (id, mehr = '') => `<select id="${id}"${mehr}><option value="">Alle Bundesländer</option>${LAENDER.map(l => `<option${l === S.land ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
const ergebnis = id => `<div class="averg" id="${id}"><div class="avgross" aria-live="polite"><p class="avg1"></p><p class="avg2"></p></div><div class="avteile"><p class="avg3"></p><div class="avr"></div></div></div>`;
const schritt = (n, id, titel, felder, unten) => `<section class="card avs" id="bs-${id}" aria-labelledby="bsh${n}"><h3 class="avh" id="bsh${n}"><i aria-hidden="true">${n}</i>${titel}</h3><div class="avgrid"><div class="avin">${felder}</div>${ergebnis('bserg' + n)}</div>${unten}</section>`;
// Zeilen mit Text und Zahl; mit Farbe steht ein Kästchen davor
const reihe = L => { const Z = L.filter(Boolean), punkt = Z.some(z => z[2]); return `<dl>${Z.map(([k, v, c]) => `<dt>${punkt ? `<i${c ? ` style="--c:var(--${c})"` : ''}></i>` : ''}${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`; };
const balken = L => { const T = L.filter(([, v]) => v > .5); return `<div class="segbar" role="img" aria-label="${esc(T.map(([n, v]) => `${n} ${eur0(v)}`).join(', '))}">${T.map(([, v, c]) => `<i style="--c:var(--${c});flex:${Math.round(v)} 0 0"></i>`).join('')}</div>`; };
function zeig(id, kopf, zahl, unter, rest) {
  const e = $(id), z = e.querySelector('.avg2');
  e.querySelector('.avg1').innerHTML = kopf; z.textContent = zahl; z.style.setProperty('--n', zahl.length);
  e.querySelector('.avg3').innerHTML = unter; e.querySelector('.avr').innerHTML = rest;
}
const quelle = (t, u) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
const Q = {lexikon: 'https://www.bausparkassen.de/bausparen/bauspar-lexikon/', bz: 'https://www.finanztip.de/bausparvertrag/bewertungszahl-bausparvertrag/'};

function bauen() {
  const el = $('bs-inhalt');
  if (!el || S.gebaut) return;
  S.gebaut = true;
  const f = S.f;
  const fragen = feld('Wofür sparst du?', wahl('chips', 'bfzweck', 'bfz-', ZWECKE, f.zweck))
    + `<div><div class="bspaar">${geldfeld('bfsum', 'Wie viel Geld brauchst du?', f.bs)}${geldfeld('bfein', 'Was hast du schon gespart?', f.ein)}</div>${klein('', 'bfsumh')}</div>`
    + regler({id: 'bfjahre', name: '<span id="bfjahrel">In wie vielen Jahren brauchst du es?</span>', min: 2, max: EGAL, step: 1, wert: f.jahre ?? EGAL, text: v => v >= EGAL ? 'egal' : v + NB + 'Jahre', marken: [[2, '2'], [5, '5'], [10, '10'], [15, '15'], [EGAL, 'egal']]})
    + `<div>${feld('Wie viel willst du im Monat sparen?', wahl('seg', 'bfmodus', 'bfm-', MODI, f.modus))}${klein('', 'bfmodush')}<div class="bsrbox" id="bfratebox">${geldfeld('bfrate', 'Dein Betrag im Monat', f.rate)}</div></div>`
    + `<div id="bfhoechstbox">${regler({id: 'bfhoechst', name: 'Wie hoch darf die Rate danach höchstens sein?', min: 0, max: 100, step: 10, wert: 100, text: () => S.f.hoechst === null ? 'egal' : eur0(S.f.hoechst), marken: []})}</div>`
    + `<div><div class="bspaar"><div class="ctl"><label for="bfland">Bundesland</label>${laenderwahl('bfland')}</div>${feld('Wie alt bist du?', wahl('seg', 'bfalter', 'bfa-', ALTER, f.alter))}</div>${klein('', 'bflandh')}</div>`
    + `<div id="bfwichtigbox">${feld('Was ist dir am wichtigsten?', wahl('chips', 'bfwichtig', 'bfw-', WICHTIG, f.wichtig))}</div>`;
  const ansparen = geldfeld('bsum', 'Bausparsumme', S.bs)
    + `<div>${feld('Wie viel sparst du im Monat?', wahl('seg', 'bsmodus', 'bsm-', MODI, S.modus))}<div class="bsrbox">${regler({id: 'brate', name: 'Sparrate im Monat', min: 0, max: 1000, step: 5, wert: 0, text: () => eur0(E.rate), marken: [], unten: klein('', 'bsratehin')})}</div></div>`
    + geldfeld('bein', 'Einmalzahlung zu Beginn', S.ein);
  const verlauf = `<div class="bsgraf" id="bsgraf">
      <div><p class="avzw">So wächst dein Guthaben</p><div class="chart" id="bschart1"></div><ul class="legend" id="bslegende1"></ul></div>
      <div><p class="avzw">So wächst die Bewertungszahl</p><div class="chart" id="bschart2"></div>${klein('', 'bsbzh')}</div>
    </div>`;
  const tilgen = regler({id: 'bstr', name: 'Deine Rate im Monat', min: 0, max: 100, step: 10, wert: 0, text: () => ok(E.r?.rateD) ? eur0(E.r.rateD + S.mehr) : '–', marken: [],
    unten: klein(`Mehr als vereinbart darfst du jederzeit zahlen, ohne Aufpreis (${quelle('Bauspar-Lexikon', Q.lexikon)}). Weniger geht nicht.`)})
    + '<div class="bsrest" id="bsrest"><p class="avzw">So sinkt deine Restschuld</p><div class="chart" id="bschart3"></div><ul class="legend" id="bslegende3"></ul></div>';
  el.innerHTML = `
  <section class="wrap" id="bs-finder" aria-labelledby="bsfh">
    <form class="card avs" id="bsfform" autocomplete="off" novalidate>
      <h2 class="avh" id="bsfh"><i aria-hidden="true">1</i>Welcher Bausparvertrag passt zu dir?</h2>
      <div class="avgrid"><div class="avin">${fragen}</div>${ergebnis('bsbest')}</div>
    </form>
  </section>
  <section class="wrap sec" id="bs-rechner" aria-labelledby="bsrh">
    <h2 id="bsrh" tabindex="-1">Rechne deinen Vertrag durch</h2>
    <form id="bsform" autocomplete="off" novalidate>
      <div class="card avwahl" id="bswahl">
        <div class="avwo">
          <div class="ctl"><label for="bsangq" id="bsangl">Welchen Bausparvertrag möchtest du?</label>
            <div class="combo" id="bsangbox"><span class="cbl" id="bsangLogo" aria-hidden="true"></span><input type="text" id="bsangq" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="bsanglist" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="Bausparkasse oder Tarif suchen"><input type="hidden" id="bsang"><ul class="lb" id="bsanglist" role="listbox" aria-labelledby="bsangl" hidden></ul></div></div>
          <button type="button" class="pill ghost avreset" id="bsauto" hidden>Besten Vertrag nehmen</button>
        </div>
        ${klein('', 'bswahlh')}
        <div class="avangf" id="bsangf"><div class="avangz" id="bsangz"></div><p class="fglinks" id="bsangk"></p></div>
      </div>
      ${schritt(2, 'sparen', 'Ansparen', ansparen, verlauf)}
      ${schritt(3, 'tilgen', 'Zurückzahlen', tilgen, '')}
      <section class="card avs" id="bs-blick" aria-labelledby="bsbh"><h3 class="avh" id="bsbh">Alles zusammen</h3><div class="avgrid" id="bsblick"></div></section>
    </form>
    <div class="stx" id="stx-bs" hidden></div><div class="inf" id="inf-bs" hidden></div>
  </section>
  <section class="wrap sec" aria-labelledby="bswh">
    <h2 id="bswh">So funktioniert Bausparen</h2>
    <ol class="bsweg">
      <li><b>Ansparen</b><p>Du zahlst monatlich ein, bis das Mindestsparguthaben erreicht ist, meist 30 bis 50 % der Bausparsumme. Bei Abschluss fällt eine Gebühr an, meist 1 bis 1,6 % der Bausparsumme.</p></li>
      <li><b>Zuteilung</b><p>Ist genug angespart und die Bewertungszahl erreicht, wird der Vertrag zuteilungsreif. Du bekommst dann die ganze Bausparsumme: dein Guthaben plus das Bauspardarlehen.</p></li>
      <li><b>Darlehen</b><p>Das Darlehen zahlst du mit festen Monatsraten zurück. Der Zins steht schon beim Abschluss fest, auch wenn die Bauzinsen bis dahin steigen.</p></li>
    </ol>
    <div class="box bsfoerd">
      <h3>Förderung vom Staat</h3>
      <ul>
        <li><b>Wohnungsbauprämie:</b> 10 % auf bis zu 700 € Einzahlungen im Jahr (Paare 1.400 €), wenn dein zu versteuerndes Einkommen höchstens 35.000 € beträgt (Paare 70.000 €).</li>
        <li><b>Arbeitnehmersparzulage:</b> 9 % auf bis zu 470 € vermögenswirksame Leistungen im Jahr, bis 40.000 € zu versteuerndem Einkommen (Paare 80.000 €).</li>
        <li><b>Wohn-Riester:</b> Neue Verträge mit der alten Förderung gibt es ${gilt('2026-12-31') ? 'nur bis 31. Dezember 2026' : 'seit 1. Januar 2027 nicht mehr'}, bestehende laufen weiter (<a href="https://www.bundesfinanzministerium.de/Content/DE/FAQ/reform-der-privaten-altersvorsorge.html" target="_blank" rel="noopener">Bundesfinanzministerium</a>). ${gilt('2026-12-31') ? 'Ab 2027 heißt der Nachfolger' : 'Der Nachfolger heißt'} Eigenheimrente (<a href="https://www.schwaebisch-hall.de/foerderungen/altersvorsorgereformgesetz/eigenheimrente.html" target="_blank" rel="noopener">Schwäbisch Hall</a>).</li>
      </ul>
      <p class="cnote">Damit du die Förderung behältst, musst du das Geld meist fürs Wohnen verwenden. Die genauen Bedingungen nennt die Bausparkasse.</p>
    </div>
  </section>
  <section class="wrap sec bssec" aria-labelledby="bslh">
    <div class="lhead"><h2 id="bslh" tabindex="-1">Alle Bausparverträge</h2></div>
    <div class="filter">
      <fieldset class="ctl"><legend>Wofür</legend>
        <div class="chips" id="bsziel">${ZIELE.map(([v, t]) => `<input type="radio" name="bsziel" id="bz-${v || 'alle'}" value="${v}"${v === S.ziel ? ' checked' : ''}><label for="bz-${v || 'alle'}">${esc(t)}</label>`).join('')}</div>
      </fieldset>
      <div class="fgrid">
        <div class="ctl"><label for="bsland">Bundesland</label>${laenderwahl('bsland', ' aria-describedby="bslhint"')}</div>
        <div class="ctl"><label for="bskasse">Bausparkasse</label><select id="bskasse"><option value="">Alle Bausparkassen</option></select></div>
        <div class="ctl"><label for="bssort">Sortieren nach</label><select id="bssort">${SORT.map(([v, t]) => `<option value="${v}"${v === S.sort ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
      </div>
      <p class="bshint" id="bslhint"></p>
    </div>
    <p class="fcount" id="bscount" aria-live="polite"></p>
    <ol class="bsl" id="bsl"><li class="leer">Bauspartarife werden geladen …</li></ol>
    <p class="cnote" id="bsweg"></p>
  </section>`;
  for (const form of [$('bsfform'), $('bsform')]) {
    form.addEventListener('submit', e => e.preventDefault());
    form.addEventListener('focusout', e => { if (e.target.matches('.unit > input')) e.target.value = fmt(geld(e.target)); });
  }
  for (const art of ['input', 'change']) { $('bsfform').addEventListener(art, antwort); $('bsform').addEventListener(art, stellen); }
  el.addEventListener('click', druck);
  $('bsziel').addEventListener('change', e => { S.ziel = e.target.value; speichern(); liste(); });
  $('bsland').addEventListener('change', e => land(e.target.value));
  $('bskasse').addEventListener('change', e => { S.kasse = e.target.value; speichern(); liste(); });
  $('bssort').addEventListener('change', e => { S.sort = e.target.value; speichern(); liste(); });
  wahlFeld = window.anlageAuswahl('bsang', wahlItems, {chip: (x, cls) => x.a ? logo(x.a, cls) : `<span class="logo mono ${cls}" style="--h:150">★</span>`, leer: 'Kein Bausparvertrag gefunden.'});
  if (breiten) { breiten.disconnect(); for (const i of [1, 2, 3]) breiten.observe($('bschart' + i)); }
}
let wahlFeld = null;
const wahlItems = () => [{v: '', t: 'Der beste für dich (automatisch)', immer: true, sub: E.b?.liste[0] ? 'zurzeit ' + name(E.b.liste[0].t) : ''},
  ...[...S.tarife.values()].filter(dabei).map(t => ({v: t.id, t: name(t), a: t, r: ok(t.sz) ? pz(t.sz) : 'variabel', sub: [ART_TAG[t.art], t.laender ? 'nur in ' + und(t.laender) : ''].filter(Boolean).join(' · '),
    such: ['Bausparvertrag Bauspartarif', ART_TAG[t.art], t.laender ? 'Landesbausparkasse ' + t.laender.join(' ') : ''].join(' ')})).sort((x, y) => x.t.localeCompare(y.t, 'de', {numeric: true}))];

/* ---------- Eingaben ---------- */
// Alle Felder auf den Stand bringen, außer dem, in dem gerade getippt wird
function felder() {
  const wert = (id, v) => { const e = $(id); if (document.activeElement !== e) e.value = fmt(v); }, an = id => { $(id).checked = true; };
  wert('bfsum', S.f.bs); wert('bfein', S.f.ein); wert('bfrate', S.f.rate); wert('bsum', S.bs); wert('bein', S.ein);
  an('bfz-' + S.f.zweck); an('bfm-' + S.f.modus); an('bfa-' + S.f.alter); an('bfw-' + S.f.wichtig); an('bsm-' + S.modus);
  stell('bfjahre', S.f.jahre ?? EGAL);
  for (const i of ['bfland', 'bsland']) $(i).value = S.land;
}
// Die Antworten füllen den Rechner: gleiche Beträge, der beste Vertrag, die Rate wie vereinbart
function uebernimm() {
  Object.assign(S, {bs: S.f.bs, ein: S.f.ein, modus: S.f.modus, wahl: '', mehr: 0});
  if (S.f.modus === 'selbst') S.rate = S.f.rate;
  E.hin = '';
}
function neueAntwort(n) {
  if (Object.keys(n).every(k => n[k] === S.f[k])) return;
  S.f = {...S.f, ...n};
  uebernimm(); speichern(); felder(); finder(); rechner(); planen();
}
function antwort({target: e}) {
  const n = {bfsum: () => ({bs: geld(e) || 0}), bfein: () => ({ein: geld(e) || 0}), bfrate: () => ({rate: geld(e) || 0}),
    bfjahre: () => ({jahre: +e.value >= EGAL ? null : +e.value}), bfhoechst: () => ({hoechst: +e.value >= +e.max ? null : +e.value})}[e.id];
  if (e.id === 'bfland') { if (e.value !== S.land) { uebernimm(); land(e.value); } }
  else if (n) neueAntwort(n());
  else if (e.type === 'radio' && e.checked) neueAntwort({[{bfzweck: 'zweck', bfmodus: 'modus', bfalter: 'alter', bfwichtig: 'wichtig'}[e.name]]: e.name === 'bfalter' ? +e.value : e.value});
}
function stellen({target: e}) {
  const alt = JSON.stringify([S.bs, S.ein, S.modus, S.rate, S.wahl, S.mehr]);
  if (e.id === 'bsum') { S.bs = geld(e) || 0; E.hin = ''; }
  else if (e.id === 'bein') S.ein = geld(e) || 0;
  else if (e.id === 'brate') { S.modus = 'selbst'; S.rate = +e.value; $('bsm-selbst').checked = true; }
  else if (e.id === 'bstr') S.mehr = +e.value;
  else if (e.id === 'bsang') vertragWaehlen(e.value);
  else if (e.name === 'bsmodus' && e.checked) { if (e.value === 'selbst' && S.modus !== 'selbst') S.rate = Math.round(E.rate || 0); S.modus = e.value; }
  if (JSON.stringify([S.bs, S.ein, S.modus, S.rate, S.wahl, S.mehr]) === alt) return;
  speichern(); rechner();
  if (e.id !== 'bstr' && e.id !== 'bsang') planen();
}
// Einen Vertrag in den Rechner holen. Passt die Bausparsumme nicht zu seinen Grenzen, rückt sie an die Grenze
function vertragWaehlen(id) {
  const t = S.tarife.get(id);
  S.wahl = t ? id : ''; S.mehr = 0; E.hin = '';
  if (!t || S.bs < MIN) return;
  const neu = Math.max(t.minBS || 0, Math.min(t.maxBS || Infinity, S.bs));
  if (neu !== S.bs) { E.hin = `Bausparsumme auf ${eur0(neu)} geändert: ${neu < S.bs ? 'Mehr' : 'Weniger'} gibt es bei diesem Vertrag nicht.`; S.bs = neu; felder(); planen(); }
}
// Den gewählten Vertrag gibt es nicht mehr oder nicht in diesem Bundesland: wieder der beste
const wahlPruefen = () => { if (S.tarife.size && !(S.tarife.has(S.wahl) && dabei(S.tarife.get(S.wahl)))) S.wahl = ''; };
function land(l) {
  S.land = l;
  wahlPruefen();
  speichern(); zeichnen(); kachel();
}
function druck(e) {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.id === 'bszurechner') { uebernimm(); speichern(); felder(); rechner(); planen(); zumRechner(); }
  else if (b.id === 'bsnoetig') neueAntwort({modus: 'selbst', rate: +b.value});
  else if (b.id === 'bsauto') { vertragWaehlen(''); speichern(); rechner(); $('bsangq').focus({preventScroll: true}); }
  else if (b.id === 'bsgrenze') { S.bs = +b.value; E.hin = ''; speichern(); felder(); rechner(); planen(); }
  else if (b.dataset.rechner) { vertragWaehlen(b.dataset.rechner); speichern(); rechner(); zumRechner(); }
  else if (b.dataset.zeile) zeigeTarif(b.dataset.zeile, null);
  else if (b.classList.contains('bsk')) {
    const id = b.dataset.id, auf = !S.offen.has(id), d = $('bsd-' + id);
    if (auf) S.offen.add(id); else S.offen.delete(id);
    if (auf && !d.firstChild) d.innerHTML = details(rechneMit(S.tarife.get(id)));
    b.closest('li').classList.toggle('auf', auf);
    b.setAttribute('aria-expanded', String(auf));
    d.hidden = !auf;
  }
}
let planT = 0;
const planen = () => { clearTimeout(planT); planT = setTimeout(liste, 120); };
function zeichnen() { bauen(); if (!S.gebaut) return; stand(); kassenListe(); zielListe(); felder(); finder(); rechner(); liste(); }

/* ---------- 1. Der beste Vertrag ---------- */
const GRUND = {kosten: 'kostet unterm Strich keiner weniger', zins: 'hat keiner einen niedrigeren Effektivzins', rate: 'hat keiner eine kleinere Rate', schnell: 'wird keiner früher zugeteilt'};
const strich = k => !ok(k) ? null : k < 0 ? ['Plus unterm Strich', eur0(-k)] : ['Kosten unterm Strich', eur0(k)];
const zutText = r => `${r.frueh ? 'frühestens ' : ''}in ${dauerLang(r.zut, true)}`;
// Bonus fürs Abschließen: Was nur für Jüngere gilt, steht nur bei ihnen
const bonusText = (t, alter) => String(t.bonus || '').split('; ').filter(x => !(alter >= 30 ? /Jugend|Junge/ : alter >= 25 ? /unter 25|15- bis 25/ : /^$/).test(x)).join('; ');
function finder() {
  const f = S.f, spar = f.zweck === 'sparen', T = [...S.tarife.values()];
  $('bfratebox').hidden = f.modus !== 'selbst';
  $('bfhoechstbox').hidden = $('bfwichtigbox').hidden = spar;
  $('bfsuml').textContent = spar ? 'Wie viel willst du ansparen?' : 'Wie viel Geld brauchst du?';
  $('bfsumh').textContent = spar ? 'Rechne mit der doppelten Bausparsumme: Zugeteilt wird meist, wenn die Hälfte angespart ist.' : 'Das ist die Bausparsumme: dein Guthaben plus das Darlehen.';
  $('bfjahrel').textContent = f.zweck === 'abloesen' ? 'In wie vielen Jahren endet deine Zinsbindung?' : 'In wie vielen Jahren brauchst du es?';
  $('bfmodush').textContent = {schnell: `So viel, dass der Vertrag früh zugeteilt wird und noch mindestens ${M.REST}${NB}% Darlehen bleiben.`, tarif: 'Jeder Vertrag rechnet mit der Rate, die seine Bausparkasse vorsieht.', selbst: ''}[f.modus];
  $('bfmodush').hidden = f.modus === 'selbst';
  $('bflandh').textContent = S.land ? '' : 'Mit deinem Bundesland zählen auch die Verträge deiner Landesbausparkasse (LBS).';
  $('bflandh').hidden = !!S.land;
  hoechstRegler();
  E.b = T.length && f.bs >= MIN && f.ein < f.bs ? M.waehle(T, {...f, land: S.land}) : null;
  const r = E.b?.liste[0], el = $('bsbest');
  el.dataset.id = r ? r.t.id : '';
  el.classList.toggle('leer', !r);
  if (!r) {
    zeig('bsbest', '', '', !T.length ? esc(S.fehler || 'Bauspartarife werden geladen …') : f.bs < MIN ? `Gib eine Summe ab ${eur0(MIN)} ein.`
      : f.ein >= f.bs ? 'Du hast schon so viel gespart, wie du brauchst. Dafür ist kein Bausparvertrag nötig.' : 'Kein Vertrag passt zu diesen Angaben. Ändere eine Antwort.', '');
    return;
  }
  const t = r.t, n = E.b.liste.length, k = M.kosten(r), eff = Array.isArray(t.eff) ? t.eff : null;
  const satz = E.b.zuSpaet ? E.b.noetig === null ? `In ${f.jahre} Jahren schafft es kein Vertrag. Am schnellsten geht es mit diesem.`
      : `In ${f.jahre} Jahren klappt es ${{tarif: 'mit der Rate laut Anbieter', schnell: 'so', selbst: `mit ${eur0(f.rate)} im Monat`}[f.modus]} nicht. Mit ${eur0(E.b.noetig)} im Monat schafft es dieser Vertrag.`
    : E.b.zuTeuer ? `So niedrig ist keine Rate. Die kleinste hat dieser Vertrag: ${eur0(r.rateD)} im Monat.`
    : n === 1 ? 'Nur dieser Vertrag passt zu deinen Angaben.' : `Von ${n} passenden Verträgen ${spar ? 'bringt keiner mehr' : GRUND[f.wichtig]}.`;
  const nicht = [...new Set(T.filter(x => dabei(x) && ['darlehen', 'energie', 'sparen'].includes(x.art) && (!ok(x.mg) || (!M.bekannt(x) && (f.jahre || (!spar && f.wichtig === 'schnell'))))).map(x => x.kasse))];
  const bonus = bonusText(t, f.alter), Z = spar
    ? [['Du sparst im Monat', eur0(r.rate)], ['Zuteilung', zutText(r)], ['Du zahlst ein', eur0(r.eingezahlt)], ['Zinsen und Bonus', eur0(r.zinsen + (r.bonus || 0))], ['Gebühren', eur0(r.gebuehr + r.entgelt * r.zut / 12)]]
    : [['Du sparst im Monat', eur0(r.rate)], ['Zuteilung', zutText(r)], ['Bauspardarlehen', r.darlehen > 0 ? eur0(r.darlehen) : 'nicht nötig'], r.darlehen > 0 ? ['Rate danach', `${eur0(r.rateD)} im Monat`] : null, strich(k)];
  zeig('bsbest', `<span class="bsbk">Der beste für dich</span><span class="bsbn">${logo(t, 'lg-row')}<span><b>${esc(t.kasse)}</b><small>${esc(tname(t))}</small></span></span>`,
    spar ? pz(M.rendite(r)).replace('-', '−') : eff ? pz(eff[0]) : 'variabel',
    esc(spar ? 'Rendite im Jahr, nach Gebühren' : 'effektiver Jahreszins fürs Darlehen' + (eff && eff[1] > eff[0] ? `, je nach Rate bis ${pz(eff[1])}` : '')),
    `<p class="bsgrund">${esc(satz)}</p>${E.b.zuSpaet && E.b.noetig !== null ? `<p class="bsknopf"><button type="button" class="pill ghost" id="bsnoetig" value="${E.b.noetig}">${eur0(E.b.noetig)} im Monat nehmen</button></p>` : ''}${reihe(Z)}`
    + `<div class="avfb"><button type="button" class="pill" id="bszurechner">Im Rechner ansehen</button>${window.anlageVergleich ? window.anlageVergleich.knopf({key: 'bs:' + t.id, name: name(t)}) : ''}</div>`
    + (bonus ? `<p class="avhin"><b>Bonus:</b> ${esc(bonus)}.</p>` : '')
    + (spar ? '<p class="avhin">Nur zum Sparen lohnt sich oft auch <a href="#festgeld">Festgeld</a>. Vergleich die Zinsen.</p>' : `<p class="avhin"><b>${strich(k)?.[0] || 'Unterm Strich'}:</b> Gebühren und Darlehenszinsen minus Zinsen fürs Sparen.</p>`)
    + (nicht.length ? `<p class="avhin">Nicht dabei: ${esc(und(nicht))}. Wann dort zugeteilt wird, lässt sich nicht berechnen.</p>` : ''));
}
// Höchste Rate: Grenzen und Schritte hängen an der Bausparsumme (2 bis 15 Promille), ganz rechts ist sie egal
function hoechstRegler() {
  const bs = Math.max(MIN, S.f.bs), step = bs < 3e4 ? 5 : bs < 15e4 ? 10 : 50, rund = v => Math.round(v * bs / 1000 / step) * step, h = S.f.hoechst;
  const min = Math.min(rund(2), h ?? Infinity), max = Math.max(rund(15), h ?? 0) + step;
  $('bfhoechst').step = step;
  stell('bfhoechst', h ?? max, {min, max, marken: [[min, eur0(min)], [max, 'egal']]});
}

/* ---------- 2. und 3.: der Rechner für einen Vertrag ---------- */
function rechner() {
  const t = E.t = S.tarife.get(S.wahl) || E.b?.liste[0]?.t || null, bs = S.bs;
  if (t && E.id && E.id !== t.id) S.mehr = 0;  // anderer Vertrag: wieder die vereinbarte Rate
  if (t) E.id = t.id;
  wahlFeld.set(S.tarife.has(S.wahl) ? S.wahl : '');
  $('bsauto').hidden = !S.wahl;
  $('bswahlh').textContent = !t ? (S.tarife.size ? 'Wähl hier einen Vertrag aus oder ändere oben eine Antwort.' : S.fehler || 'Bauspartarife werden geladen …')
    : [E.hin, S.wahl ? '' : `Zurzeit ${name(t)}, der beste aus Schritt 1.`, t.laender && !S.land ? `Gibt es nur in ${und(t.laender)}.` : '', t.bis ? `Neue Verträge nur bis ${tagKurz(t.bis)}.` : ''].filter(Boolean).join(' ');
  $('bswahlh').hidden = !$('bswahlh').textContent;
  $('bsangf').hidden = $('bs-sparen').hidden = !t;
  if (!t) { E.r = E.til = null; E.rate = S.rate || 0; stell('brate', E.rate, {min: 0, max: Math.max(1000, E.rate), marken: []}); nichts(); return; }
  const eff = Array.isArray(t.eff) ? t.eff : null;
  $('bsangz').innerHTML = fk('', esc(pz(t.gz)), sparBonus(t) ? 'Guthabenzins + Bonus' : 'Guthabenzins') + fk('', esc(ok(t.sz) ? pz(t.sz) : 'variabel'), 'Darlehenszins')
    + fk('', eff ? (eff[1] > eff[0] ? 'ab ' : '') + esc(pz(eff[0])) : '–', 'Darlehen effektiv') + fk('', esc(pz0(t.ag + (t.vp || 0))), 'Abschlussgebühr');
  $('bsangk').innerHTML = `<button type="button" class="linkbtn" data-zeile="${esc(t.id)}">Alle Einzelheiten</button>${tarifseite(t)}`;
  // Rate im Monat: Der Regler zeigt immer, womit gerechnet wird
  const regel = t.spar / 1000 * bs, geht = bs >= MIN && S.ein < bs, schnell = geht ? M.schnell(t, bs, S.ein) : null, f = {modus: S.modus, rate: S.rate, bs, ein: S.ein};
  E.r = geht ? M.rechne(t, bs, M.rateFuer(t, f), S.ein, {annahme: ANNAHME}) : null;
  E.rate = S.modus === 'selbst' ? S.rate : S.modus === 'schnell' ? schnell ?? regel : regel;
  const hoch = Math.max(1.25 * (schnell || 0), 2 * regel, bs / 50, E.rate, 50), stufe = hoch > 2000 ? 500 : hoch > 500 ? 100 : 50, max = Math.ceil(hoch / stufe) * stufe;
  $('brate').step = max > 200 ? 5 : 1;
  stell('brate', E.rate, {min: 0, max, marken: [[0, eur0(0)], [max / 2, eur0(max / 2)], [max, eur0(max)]]});
  const mehr = E.rate - regel;
  $('bsratehin').textContent = S.modus === 'schnell' && schnell === null && geht && !E.r.weg ? `Schnellstmöglich lässt sich hier nicht berechnen: Die ${t.kasse} nennt kein Mindestguthaben. Darum steht hier die Rate laut Anbieter.`
    : S.modus === 'tarif' ? 'Diese Rate sieht die Bausparkasse vor (Regelsparbeitrag).'
    : mehr > .5 ? `${eur0(mehr)} mehr als laut Anbieter. Solche Sonderzahlungen kann die Bausparkasse ablehnen, frag vorher.`
    : mehr < -.5 ? `Laut Anbieter sind es ${eur0(regel)}. Frag die Bausparkasse, ob du weniger zahlen darfst.` : 'So viel wie laut Anbieter.';
  ansparen();
  if (!E.r?.zut) { nichts(); return; }
  tilgen(); blick(); kaesten(); grafiken();
}
// Ohne Zuteilung gibt es nichts zurückzuzahlen und keine Grafik
function nichts() {
  for (const i of ['bsgraf', 'bs-tilgen', 'bs-blick']) $(i).hidden = true;
  for (const i of [1, 2, 3]) $('bschart' + i).innerHTML = '';
  window.anlageSteuer?.zeige('stx-bs', null); window.anlageInflation?.zeige('inf-bs', null);
}
function ansparen() {
  const r = E.r, t = E.t, bs = S.bs;
  $('bsgraf').hidden = !r?.zut;
  if (!r) {
    if (bs < MIN) zeig('bserg2', 'Bausparsumme', 'ab ' + eur0(MIN), 'Gib eine höhere Summe ein.', '');
    else zeig('bserg2', 'Einmalzahlung', 'zu hoch', 'Sie muss kleiner sein als die Bausparsumme.', '');
    return;
  }
  if (r.weg) {
    const g = r.weg.grenze;
    zeig('bserg2', r.weg.art === 'ab' ? 'Diesen Vertrag gibt es erst ab' : 'Diesen Vertrag gibt es nur bis', eur0(g), 'Nimm eine andere Bausparsumme oder einen anderen Vertrag.',
      `<p class="bsknopf"><button type="button" class="pill ghost" id="bsgrenze" value="${g}">${eur0(g)} nehmen</button></p>`);
    return;
  }
  if (r.nie) { zeig('bserg2', 'Bis zur Zuteilung', 'über 50' + NB + 'J.', 'Die Rate ist zu niedrig. Zahl mehr ein, dann geht es schneller.', ''); return; }
  // Was zur Zuteilung fehlt: Balken auf derselben Zeitachse, der längste entscheidet
  const B = [['msz', 'Mindestsparzeit', '', r.tMsz], ['mg', r.annahme ? 'Guthaben (Annahme)' : 'Mindestguthaben', eur0(r.mgEur), r.tMg], ['bz', 'Bewertungszahl', '', r.tBz]];
  const spaet = Math.max(...B.map(b => b[3] || 0), 1);
  const wann = B.map(([k, titel, zusatz, m]) => `<div class="cr${m === spaet ? ' an' : m ? '' : ' ohne'}" data-b="${k}"><span>${titel}${zusatz ? ` <small>${zusatz}</small>` : ''}</span><i style="width:${((m || 0) / spaet * 100).toFixed(1)}%"></i><b>${m ? esc(dauerKurz(m)) : k === 'bz' ? 'nicht bekannt' : 'keine'}</b></div>`).join('');
  const geb = r.gebuehr + r.entgelt * r.zut / 12, monat = monatAb(r.zut);
  const satz = [r.frueh ? `Frühestens im ${monat}.` : `Voraussichtlich im ${monat}.`,
    r.annahme ? `Annahme: Zuteilung bei ${ANNAHME}${NB}% Guthaben. Die ${t.kasse} nennt kein Mindestguthaben.` : r.frueh ? `Die ${t.kasse} veröffentlicht nicht, wie die Bewertungszahl wächst. Es kann länger dauern.` : '',
    r.voll && r.voll < r.zut ? `Nach ${dauerLang(r.voll, true)} ist der Vertrag voll, dann zahlst du nichts mehr ein.` : ''].filter(Boolean).join(' ');
  zeig('bserg2', r.frueh ? 'Zuteilung frühestens nach' : 'Bis zur Zuteilung', dauerKurz(r.zut), esc(satz),
    `<p class="avzw">Wann ist was erreicht?</p><div class="cmp" id="bswann">${wann}</div>`
    + (t.warte ? `<p class="avhin">Danach dauert es noch ${dauerLang(t.warte)} bis zur Auszahlung.</p>` : '')
    + `<p class="avzw">Deine ${eur0(bs)} setzen sich so zusammen</p>${balken([['Guthaben', Math.min(bs, r.guthaben), 's1'], ['Bauspardarlehen', r.darlehen, 's2']])}`
    + reihe([['Du zahlst ein', eur0(r.eingezahlt)], ['Zinsen', '+' + eur0(r.zinsen)], r.bonus && !r.extra ? ['Bonus', '+' + eur0(r.bonus)] : null, ['Gebühren', '−' + eur0(geb)],
      ['Dein Guthaben', eur0(r.guthaben), 's1'], ['Bauspardarlehen', r.darlehen > 0 ? eur0(r.darlehen) : 'kein Darlehen nötig', 's2'], r.bonus && r.extra ? ['Bonus', eur0(r.bonus) + ' extra'] : null]));
}
function tilgen() {
  const r = E.r, el = $('bs-tilgen');
  el.hidden = !(r.darlehen > 0);
  E.til = null;
  if (el.hidden) return;
  const D0 = r.darlehen, fest = M.tilge(r), regel = r.rateD, t = r.t;
  $('bstr').closest('.rgl').hidden = $('bsrest').hidden = !fest;
  if (!fest) {
    zeig('bserg3', 'Darlehenszins', 'offen', 'Er steht erst bei der Zuteilung fest. Darum lässt sich die Rückzahlung noch nicht berechnen.', reihe([['Bauspardarlehen', eur0(D0)], ok(regel) ? ['Rate laut Anbieter', eur0(regel)] : null]));
    return;
  }
  const step = D0 < 2e4 ? 5 : 10, max = Math.ceil(Math.max(10 * step, Math.min(3 * regel, D0 / 12 - regel)) / step) * step;
  S.mehr = Math.min(S.mehr, max);
  $('bstr').step = step;
  stell('bstr', S.mehr, {min: 0, max, marken: [[0, 'laut Anbieter'], [max, eur0(regel + max)]]});
  const x = E.til = M.tilge(r, regel + S.mehr), weniger = fest.monate - x.monate;
  zeig('bserg3', 'Abbezahlt nach', dauerKurz(x.monate), esc(weniger > 0 ? `${dauerKurz(weniger)} früher als laut Anbieter, und du sparst ${eur0(fest.zinsen - x.zinsen)} Zinsen.` : `Das Darlehen ist im ${monatAb(r.zut + x.monate)} zurückgezahlt.`),
    reihe([['Bauspardarlehen', eur0(D0)], ['Darlehenszins', pz(t.sz)], r.agio ? ['Darlehensgebühr', eur0(r.agio)] : null, ['Zinsen fürs Darlehen', eur0(x.zinsen)], ['Du zahlst zurück', eur0(x.gezahlt)]])
    + (waehlbar(t) || /je nach/.test(t.ztbText || '') ? `<p class="avhin">Rate laut Anbieter: ${esc(t.ztbText)}.</p>` : ''));
}
// Von heute bis schuldenfrei, und was es kostet
function blick() {
  const r = E.r, x = E.til, dl = r.darlehen > 0, k = dl && !x ? NaN : M.kosten({...r, zinsD: x?.zinsen}), kr = r.entgelt * r.zut / 12;
  const T = [['Ansparen', r.zut, 's1', `${r.frueh ? 'frühestens ' : ''}bis ${monatAb(r.zut)}`], x ? ['Zurückzahlen', x.monate, 's2', `bis ${monatAb(r.zut + x.monate)}`] : null].filter(Boolean);
  $('bs-blick').hidden = false;
  $('bsblick').innerHTML = `<div class="avin"><div><p class="avzw">${x ? `In ${dauerLang(r.zut + x.monate, true)} bist du schuldenfrei` : dl ? 'Bis zur Zuteilung' : 'Ohne Schulden ans Ziel'}</p>`
    + `<div class="segbar bszeit" role="img" aria-label="${esc(T.map(z => `${z[0]} ${dauerKurz(z[1])}`).join(', '))}">${T.map(z => `<i style="--c:var(--${z[2]});flex:${z[1]} 0 0"></i>`).join('')}</div>`
    + `<ul class="bsphasen">${T.map(z => `<li><i style="--c:var(--${z[2]})"></i><span><b>${z[0]}</b><small>${esc(z[3])}</small></span><strong>${esc(dauerKurz(z[1]))}</strong></li>`).join('')}</ul></div></div>`
    + `<div class="avferg"><p class="avg1">${ok(k) && k < 0 ? 'Das bleibt dir unterm Strich mehr' : 'Das kostet es unterm Strich'}</p><p class="avg2" style="--n:${ok(k) ? eur0(Math.abs(k)).length : 5}">${ok(k) ? eur0(Math.abs(k)) : 'offen'}</p>`
    + reihe([['Abschlussgebühr', eur0(r.gebuehr)], kr > .5 ? ['Kontogebühr', '+' + eur0(kr)] : null, r.agio ? ['Darlehensgebühr', '+' + eur0(r.agio)] : null, x ? ['Zinsen fürs Darlehen', '+' + eur0(x.zinsen)] : dl ? ['Zinsen fürs Darlehen', 'offen'] : null,
      ['Zinsen fürs Sparen', '−' + eur0(r.zinsen)], r.bonus ? ['Bonus', '−' + eur0(r.bonus)] : null]) + '<p class="avhin">Ohne Förderung vom Staat und ohne Steuern.</p></div>';
}
// Steuer- und Inflationsrechner, beide zugeklappt. Riester-Verträge werden nicht laufend besteuert: Die Abgeltungsteuer passt dort nicht
function kaesten() {
  const r = E.r, t = r.t, zins = r.zinsen + (r.bonus || 0), riest = t.art === 'riester';
  window.anlageSteuer?.zeige('stx-bs', zins > 0 && !riest ? {ertrag: Math.round(zins * 100) / 100, was: 'Zinsen', wann: 'bis zur Zuteilung', freiJahre: r.zut / 12,
    hinweis: 'Guthabenzinsen und Bonuszinsen sind Kapitalerträge; die Bausparkasse zieht die Steuer bei der Gutschrift ab. Wohnungsbauprämie und Arbeitnehmersparzulage sind steuerfrei.'} : null);
  window.anlageInflation?.zeige('inf-bs', {name: 'Bausparvertrag', mit: 'dem Bausparvertrag', wo: 'Auf dem Bausparkonto', jahre: r.zut / 12,
    ein: j => Math.min(r.eingezahlt, r.ein + r.rate * Math.round(j * 12)), wert: j => r.pfad[Math.round(j * 12)], steuer: riest ? null : () => ({ertrag: zins, freiJahre: r.zut / 12}),
    hinweis: `Die Abschlussgebühr ist abgezogen. Das Darlehen danach zählt hier nicht mit${riest ? ', die Riester-Zulagen auch nicht' : ''}.`});
}
/* Grafiken: Guthaben und Bewertungszahl bis zur Zuteilung, danach die Restschuld. Ein Punkt je Monat */
const jahrmarken = (n, k) => { const J = n / 12, s = [1, 2, 3, 5, 10].find(x => J / x <= k) || 20, L = []; for (let j = s; j * 12 < n * .82; j += s) if (j * 12 > n * .16) L.push([j * 12, j + NB + 'J.']); return L; };
function grafiken() {
  const linie = D().chartLinie, r = E.r, x = E.til, box = i => $('bschart' + i);
  if (!r?.zut || !box(1).clientWidth) return;
  if (!linie) { addEventListener('load', () => grafiken(), {once: true}); return; }
  const n = r.zut, punkte = P => P.map((v, m) => [m, v]), hoch = () => box(1).clientWidth < 380 ? 190 : 220, danach = m => m ? 'Nach ' + dauerLang(m, true) : 'Heute';
  linie(box(1), [{name: 'Guthaben', cls: 's1', pts: punkte(r.pfad)}], {fmt: eur0, y: [0, r.mgEur], ref: r.mgEur, flaeche: true, h: hoch(), tl: danach, xt: k => [[0, 'Heute'], ...jahrmarken(n, k), [n, 'Zuteilung']],
    label: `Dein Guthaben wächst in ${dauerLang(n, true)} auf ${eur0(r.pfad[n])}. ${r.annahme ? 'Angenommen für die Zuteilung' : 'Mindestens nötig'}: ${eur0(r.mgEur)}.`});
  $('bslegende1').innerHTML = `<li><i class="key s1"></i>Guthaben</li><li><i class="key bsref"></i>${r.annahme ? 'Annahme' : 'Mindestguthaben'} ${eur0(r.mgEur)}</li>`;
  const bz = r.bzPfad;
  box(2).hidden = !bz;
  if (bz) linie(box(2), [{name: 'Bewertungszahl', cls: 's1', pts: punkte(bz)}], {fmt: v => nf(0).format(v) + NB + '%', y: [0, 100], ref: 100, flaeche: true, h: hoch(), tl: danach, xt: k => [[0, 'Heute'], ...jahrmarken(n, k), [n, 'Zuteilung']],
    label: `Die Bewertungszahl erreicht nach ${dauerLang(r.tBz || n, true)} ihr Ziel.`});
  else box(2).innerHTML = '';
  $('bsbzh').innerHTML = bz ? `100${NB}% heißt: Ziel erreicht. Sie wächst mit Guthaben und Zeit, mehr Einzahlung macht sie schneller (${quelle('Finanztip', Q.bz)}).`
    : `Die ${esc(r.t.kasse)} veröffentlicht nicht, wie sie wächst. Die Zuteilung kann deshalb später kommen als hier gerechnet.`;
  for (const i of [1, 2, 3]) box(i)._w = box(i).clientWidth;
  if (!x) { box(3).innerHTML = ''; return; }
  const fest = S.mehr > 0 ? M.tilge(r) : null, lang = Math.max(x.monate, fest?.monate || 0);
  linie(box(3), [{name: fest ? 'mit deiner Rate' : 'Restschuld', cls: 's2', pts: punkte(x.pfad)}, ...(fest ? [{name: 'laut Anbieter', cls: 'grau', pts: punkte(fest.pfad)}] : [])], {fmt: eur0, y: [0, x.pfad[0]], flaeche: true, h: hoch(),
    tl: m => m ? 'Nach ' + dauerLang(m, true) : 'Bei der Zuteilung', xt: k => [[0, 'Zuteilung'], ...jahrmarken(lang, k), [lang, dauerKurz(lang)]],
    label: `Restschuld: ${eur0(x.pfad[0])} bei der Zuteilung, nach ${dauerLang(x.monate, true)} ist sie weg.${fest ? ` Laut Anbieter dauert es ${dauerLang(fest.monate)}.` : ''}`});
  $('bslegende3').innerHTML = fest ? `<li><i class="key s2"></i>mit ${eur0(x.rate)} im Monat</li><li><i class="key grau"></i>laut Anbieter, ${eur0(fest.rate)} im Monat</li>` : `<li><i class="key s2"></i>Restschuld mit ${eur0(x.rate)} im Monat</li>`;
}
// Ändert sich die Breite (Fenster, Seitenleiste), werden die Grafiken passend neu gezeichnet
const breiten = typeof ResizeObserver === 'function' ? new ResizeObserver(L => { if (L.some(({target: c}) => c._w && c.clientWidth && Math.abs(c.clientWidth - c._w) > 1)) requestAnimationFrame(grafiken); }) : null;

/* ---------- Alle Verträge ---------- */
// Zur Wahl stehen nur Bausparkassen, die es im gewählten Bundesland gibt
function kassenListe() {
  const sel = $('bskasse');
  if (!sel || !S.tarife.size) return;
  const k = [...new Set([...S.tarife.values()].filter(dabei).map(t => t.kasse))].sort((a, b) => a.localeCompare(b, 'de'));
  const lbs = k.filter(istLbs);
  if (S.kasse === 'LBS' && lbs.length < 2) S.kasse = lbs[0] || '';
  if (S.kasse && S.kasse !== 'LBS' && !k.includes(S.kasse)) S.kasse = '';
  sel.innerHTML = '<option value="">Alle Bausparkassen</option>'
    + (lbs.length > 1 ? `<option value="LBS"${S.kasse === 'LBS' ? ' selected' : ''}>Alle Landesbausparkassen (LBS)</option>` : '')
    + k.map(x => `<option${x === S.kasse ? ' selected' : ''}>${esc(x)}</option>`).join('');
}
function landHinweis() {
  const el = $('bslhint');
  if (!el) return;
  const k = S.land && [...S.tarife.values()].find(t => t.laender?.includes(S.land))?.kasse;
  el.textContent = k ? `${S.land === 'Saarland' ? 'Im' : 'In'} ${S.land} ist die ${k} zuständig. Die anderen Landesbausparkassen sind ausgeblendet.`
    : 'Jede Landesbausparkasse (LBS) ist nur für ihre Bundesländer zuständig. Wähl dein Bundesland, dann siehst du nur Tarife, die es bei dir gibt.';
}
function alleLaender() { S.land = ''; for (const i of ['bsland', 'bfland']) if ($(i)) $(i).value = ''; }
// „Wohn-Riester“ steht nur zur Wahl, solange ein Tarif das noch anbietet
function zielListe() {
  if (!S.tarife.size) return;
  const da = [...S.tarife.values()].some(riester);
  for (const el of [$('bz-riester'), document.querySelector('label[for=bz-riester]')]) if (el) el.hidden = !da;
  if (!da && S.ziel === 'riester') { S.ziel = ''; const r = $('bz-alle'); if (r) r.checked = true; speichern(); }
}
const passtZiel = (t, z) => !z || (z === 'darlehen' ? ['darlehen', 'energie'].includes(t.art)
  : z === 'riester' ? riester(t) : t.art === z);
function sortiere(L, s) {
  const n = v => ok(v) ? v : Infinity;
  const f = {
    sz: (a, b) => n(a.t.sz) - n(b.t.sz) || effMin(a.t) - effMin(b.t),
    eff: (a, b) => effMin(a.t) - effMin(b.t) || n(a.t.sz) - n(b.t.sz),
    zut: (a, b) => n(a.zut) - n(b.zut) || n(a.t.sz) - n(b.t.sz),
    gz: (a, b) => gzWert(b) - gzWert(a) || n(a.t.sz) - n(b.t.sz),
    rp: (a, b) => n(a.jahr) - n(b.jahr) || n(a.t.sz) - n(b.t.sz),
    kasse: (a, b) => a.t.kasse.localeCompare(b.t.kasse, 'de') || n(a.t.sz) - n(b.t.sz),
  }[s] || (() => 0);
  return L.sort(f);
}
// Die Liste rechnet mit Summe, Sparrate und Einmalzahlung aus dem Rechner
const rechneMit = t => M.rechne(t, S.bs, M.rateFuer(t, S), S.ein);
function fk(cls, b, s) { return `<span class="fk ${cls}"><b>${b}</b><span>${s}</span></span>`; }
function zeile(r) {
  const t = r.t, id = t.id, auf = S.offen.has(id);
  const sub = [t.kasse, ART_TAG[t.art], t.laender && !S.land ? 'regional' : ''].filter(Boolean).join(' · ');
  const k1 = S.sort === 'eff' && Array.isArray(t.eff) ? fk('k1', (t.eff[0] === t.eff[1] ? '' : 'ab ') + esc(pz(t.eff[0])), 'Darlehen effektiv')
    : ok(t.sz) ? fk('k1', esc(pz(t.sz)), 'Darlehenszins') : fk('k1', 'variabel', 'Darlehenszins');
  const k2 = fk('k2', esc(pz(t.gz)), sparBonus(t) ? 'Guthabenzins + Bonus' : 'Guthabenzins');
  const k3 = r.zut ? fk('k3', esc(dauerKurz(r.zut)), r.frueh ? 'frühestens Zuteilung' : 'bis zur Zuteilung')
    : r.nie ? fk('k3', '–', 'Sparrate zu niedrig') : fk('k3', 'offen', 'nach Bewertungszahl');
  const k4 = r.jahr === 0 ? fk('k4', '0' + NB + '€', 'kein Darlehen nötig')
    : ok(r.jahr) ? fk('k4', (waehlbar(t) ? 'ab ' : '') + esc(eur0(r.jahr)), 'Rückzahlung im Jahr') : fk('k4', '–', 'Rückzahlung im Jahr');
  return `<li class="bsr${auf ? ' auf' : ''}" id="bsr-${esc(id)}"><button type="button" class="bsk" data-id="${esc(id)}" aria-expanded="${auf}" aria-controls="bsd-${esc(id)}">${logo(t, 'lg-row')}`
    + `<span class="bsm"><b>${esc(tname(t))}</b><small>${esc(sub)}</small></span><span class="bsz">${k1}${k2}${k3}${k4}</span>`
    + `<svg class="bsch" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7.5 5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`
    + `<div class="bsd" id="bsd-${esc(id)}"${auf ? '' : ' hidden'}>${auf ? details(r) : ''}</div></li>`;
}
const zeilen = rows => rows.filter(([, v]) => v != null && v !== '').map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
function details(r) {
  const t = r.t, bs = r.bs;
  const gebuehr = `${pz0(t.ag)} = ${eur0(t.ag / 100 * bs)}` + (t.vp ? `, dazu ${pz0(t.vp)} Variantenpreis = ${eur0(t.vp / 100 * bs)}` : '');
  const rateText = r.rate !== r.regel ? `${eur0(r.rate)} (laut Anbieter ${eur0(r.regel)})` : `${eur0(r.rate)} (${pm(t.spar)} der Bausparsumme)`;
  const zut = r.zut ? `${r.frueh ? 'frühestens ' : 'ca. '}${monatAb(r.zut)}, nach ${dauerLang(r.zut, true)}`
    : r.nie ? 'mit dieser Sparrate nicht in 50 Jahren' : 'hängt nur von der Bewertungszahl ab';
  const spar = [
    ['Bausparsumme', eur0(bs)],
    ['Abschlussgebühr', gebuehr],
    r.entgelt ? ['Kontogebühr', eurG(r.entgelt) + ' im Jahr'] : null,
    ['Monatliche Sparrate', rateText],
    r.ein > 0 ? ['Einmalzahlung', eur0(r.ein)] : null,
    ['Guthabenzins', pz(t.gz) + (t.gzPlus ? ` + ${pz(t.gzPlus)} ${istLbs(t.kasse) ? 'Bonus' : 'Zinsplus'}` : '')],
    ['Mindestsparguthaben', ok(t.mg) ? `${pz0(t.mg)} = ${eur0(r.mgEur)}` : 'keines'],
    t.msz ? ['Mindestsparzeit', dauerLang(t.msz)] : null,
    ['Zuteilung', zut],
    r.zut ? ['Eingezahlt bis dahin', eur0(r.eingezahlt)] : null,
    r.zut ? ['Zinsen' + (r.bonus && !r.extra ? ' und Zinsplus' : ''), eur0(r.zinsen + (r.extra ? 0 : r.bonus || 0))] : null,
    r.extra && (t.gzPlus || t.bonusEin) ? ['Bonus', r.bonus ? eur0(r.bonus) + ', kommt extra dazu' : `keiner, den gibt es erst nach ${dauerLang(plusAb(t), true)}`] : null,
    r.zut ? ['Guthaben bei Zuteilung', eur0(r.guthaben)] : null,
  ].filter(Boolean);
  const Dl = r.darlehen;
  const darl = [
    ['Bauspardarlehen', Dl === 0 ? 'nicht nötig, das Guthaben reicht' : ok(Dl) ? eur0(Dl) : 'Bausparsumme minus Guthaben'],
    ['Darlehenszins', ok(t.sz) ? pz(t.sz) : (t.szText || 'variabel')],
    ['Effektiver Jahreszins', effText(t) || '–'],
    r.agio ? ['Darlehensgebühr', `${pz0(t.agio)} = ${eur0(r.agio)}`] : null,
    Dl !== 0 ? ['Monatsrate (Zins und Tilgung)', ok(r.rateD) ? (waehlbar(t) ? 'ab ' : '') + eur0(r.rateD) : '–'] : null,
    Dl !== 0 ? ['Rückzahlung im Jahr', ok(r.jahr) ? (waehlbar(t) ? 'ab ' : '') + eur0(r.jahr) : '–'] : null,
    r.tilg ? ['Abbezahlt nach', 'ca. ' + dauerLang(r.tilg)] : null,
    r.zinsD ? ['Zinsen fürs Darlehen', 'ca. ' + eur0(r.zinsD)] : null,
  ].filter(Boolean);
  const stand = String(t.stand || S.meta?.quellen?.[0]?.datum || '').slice(0, 7);  // ohne eigenen Stand: aus der Übersicht des Verbands
  const hin = [
    t.laender ? `Die ${t.kasse} ist zuständig für ${und(t.laender.map(l => l === 'Saarland' ? 'das Saarland' : l))}.` : '',
    t.ztbText ? 'Rate: ' + t.ztbText + '.' : '',
    t.gzText ? 'Guthabenzins: ' + t.gzText + '.' : '',
    t.bonus ? 'Bonus: ' + t.bonus + '.' : '',
    t.info || '',
    t.bis ? `Neue Verträge gibt es nur noch bis ${tagKurz(t.bis)}.` : '',
    t.riester && riester(t) ? `Auch als Wohn-Riester (${t.riester}), neu nur noch bis ${tagKurz(t.riesterBis)}.` : '',
    r.frueh ? 'Die Bewertungszahl dieses Tarifs ist nicht veröffentlicht. Angegeben ist der früheste Termin nach Mindestsparguthaben und Mindestsparzeit; die Zuteilung kann später kommen.' : '',
    r.zut && r.rate < r.regel - 0.5 ? `Deine Sparrate liegt unter dem Regelsparbeitrag von ${eur0(r.regel)}. Frag die Bausparkasse, ob das geht.` : '',
    stand ? `Stand der Tarifdaten: ${datumText(stand)}.` : '',
  ].filter(Boolean);
  return `<div class="bsg"><div class="bsb"><h4>Sparphase</h4><dl>${zeilen(spar)}</dl></div><div class="bsb"><h4>Darlehensphase</h4><dl>${zeilen(darl)}</dl></div></div>`
    + (hin.length ? `<ul class="bsn">${hin.map(h => `<li>${esc(h)}</li>`).join('')}${t.art === 'riester' ? '<li>Steuern: Bei Riester versteuerst du die Leistungen erst im Ruhestand (<a href="https://www.finanztip.de/riester/wohn-riester/wohnfoerderkonto/" target="_blank" rel="noopener">Finanztip</a>).</li>' : ''}</ul>` : '') + links(r);
}
// „Vergleichen“, der Weg in den Rechner und die Tarifseite der Bausparkasse
function links(r) {
  const t = r.t, L = [];
  if (window.anlageVergleich) L.push(window.anlageVergleich.knopf({key: 'bs:' + t.id, name: name(t)}));
  if (r.zut || r.mgEur == null) L.push(`<button type="button" class="linkbtn" data-rechner="${esc(t.id)}">Oben im Rechner zeigen</button>`);
  L.push(tarifseite(t));
  return `<p class="fglinks">${L.join('')}</p>`;
}
const tarifseite = t => /^https:\/\/www\.lbs\.de\//.test(t.url || '') ? `<a href="${esc(t.url)}" target="_blank" rel="noopener">Tarifseite der ${esc(t.kasse)} ›</a>` : '';
function liste() {
  const ul = $('bsl');
  if (!ul) return;
  landHinweis();
  if (!S.tarife.size) {
    ul.innerHTML = `<li class="leer">${esc(S.fehler || 'Bauspartarife werden geladen …')}</li>`;
    $('bscount').textContent = ''; $('bsweg').textContent = '';
    return;
  }
  const bs = S.bs;
  if (bs < MIN || S.ein >= bs) {
    ul.innerHTML = `<li class="leer">${bs < MIN ? `Gib oben eine Bausparsumme ab ${eur0(MIN)} ein.` : 'Die Einmalzahlung muss kleiner sein als die Bausparsumme.'}</li>`;
    $('bscount').textContent = ''; $('bsweg').textContent = '';
    return;
  }
  const alle = [...S.tarife.values()].filter(t => dabei(t) && passtZiel(t, S.ziel) && passtKasse(t)).map(rechneMit);
  const L = sortiere(alle.filter(r => !r.weg), S.sort), weg = alle.filter(r => r.weg);
  ul.innerHTML = L.length ? L.map(zeile).join('') : '<li class="leer">Kein Tarif passt zu dieser Auswahl.</li>';
  const kassen = new Set(L.map(r => r.t.kasse)).size;
  $('bscount').textContent = L.length ? `${L.length} ${L.length === 1 ? 'Tarif' : 'Tarife'} von ${kassen} ${kassen === 1 ? 'Bausparkasse' : 'Bausparkassen'} für ${eur0(bs)} Bausparsumme, ${{tarif: 'Sparrate laut Anbieter', schnell: 'schnellstmöglich gespart', selbst: eur0(S.rate) + ' im Monat'}[S.modus]}` : '';
  const ab = weg.filter(r => r.weg.art === 'ab').length;
  $('bsweg').textContent = weg.length ? `${weg.length} weitere ${weg.length === 1 ? 'Tarif gibt' : 'Tarife gibt'} es nur für ${ab === weg.length ? 'höhere' : ab ? 'andere' : 'niedrigere'} Bausparsummen.` : '';
}
function stand() {
  const el = $('bsstand');
  if (!el) return;
  if (!S.tarife.size) { el.textContent = S.fehler || 'Bauspartarife werden geladen …'; return; }
  const n = S.tarife.size, k = new Set([...S.tarife.values()].map(t => t.kasse)).size;
  const g = S.meta?.geprueft;
  el.textContent = [`${n} Tarife von ${k} Bausparkassen`, g ? ('geprüft am ' + datumText(g)).replace(/ /g, '\u00a0') : ''].filter(Boolean).join('\u00a0· ');
}
function kachel() {
  const E = [...S.tarife.values()].filter(t => Array.isArray(t.eff) && sicher(t)).map(t => t.eff[0]);
  window.anlageKachel('bsv', E.length > 0 && nf(2).format(Math.min(...E)), '%', 'Darlehen effektiv', 'ab');
}

/* ---------- Für Startseite und Suche ---------- */
// Dieselbe Auswahl wie in Schritt 1. Die Bausparsumme ist so groß, dass bis zum Termin knapp die Hälfte angespart ist; je Bausparkasse ein Tarif
function beste(e, ein, mon, n = 3) {
  if (!S.tarife.size) return null;
  const J = DAUER_J[e?.dauer] || 7, out = [];
  if (!(mon > 0) && ein < 4600) { out.hinweis = 'Mit diesem Betrag allein wird kein Bausparvertrag zuteilungsreif. Mit einer monatlichen Sparrate geht es.'; return out; }
  const p = {bs: Math.min(500000, Math.max(10000, Math.round((mon * 12 * J + ein) / 0.45 / 5000) * 5000)), rate: mon > 0 ? Math.round(mon) : 0, ein: Math.round(ein), jahre: Math.max(2, Math.round(J * 1.15))};
  const seen = new Set();
  for (const r of M.waehle([...S.tarife.values()], {...FRAGEN, ...p, modus: 'selbst', land: S.land}).liste) {
    if (seen.has(r.t.kasse)) continue;
    seen.add(r.t.kasse);
    out.push(Object.assign(r, {p}));
    if (out.length >= n) break;
  }
  if (!out.length) out.hinweis = 'Mit dieser Sparrate wird kein Tarif rechtzeitig zuteilungsreif.';
  return out;
}
function zeileStart(r) {
  const t = r.t;
  const info = [`Bausparsumme ${eur0(r.bs)}`, r.zut ? `Zuteilung ${r.frueh ? 'frühestens' : 'ca.'} ${monatAb(r.zut)}` : ''].filter(Boolean).join(' · ');
  return `<li><a href="#bausparen" data-bsv="${esc(t.id)}" data-bsvp="${esc(JSON.stringify(r.p || {bs: r.bs}))}">${logo(t, 'lg-opt')}`
    + `<span class="pn"><b>${esc(name(t))}</b><small>${esc(info)}</small></span>`
    + `<span class="pw">${esc(pz(t.sz))}<small>Darlehenszins, effektiv ${esc(effText(t))}</small></span></a></li>`;
}
// Auf die Seite wechseln, wenn sie nicht schon offen ist, und dort hinspringen
function dort(ziel, fokus) {
  const hin = () => requestAnimationFrame(() => { const e = ziel(); if (e) { window.anlageRolle(e); (fokus(e) || e).focus({preventScroll: true}); } });
  if (window.anlageZiel?.v === 'bauspar') hin();
  else { addEventListener('ansicht', hin, {once: true}); location.hash = 'bausparen'; }
}
const zumRechner = () => dort(() => $('bs-rechner'), () => $('bsrh'));
const zurListe = () => dort(() => $('bslh').closest('section'), () => $('bslh'));
// Einen Tarif zeigen: mit den Angaben p (von der Startseite) oben im Rechner, sonst aufgeklappt in der Liste
function zeigeTarif(id, p) {
  bauen();
  const t = S.tarife.get(id), mit = t && p && typeof p === 'object';
  if (t && !dabei(t)) alleLaender();
  if (mit) {
    const n = {...FRAGEN, alter: S.f.alter};
    if (ok(p.bs) && p.bs >= MIN) n.bs = p.bs;
    if (ok(p.ein)) n.ein = p.ein;
    if (ok(p.rate)) { n.modus = 'selbst'; n.rate = p.rate; }
    if (im(p.jahre, 2, EGAL - 1)) n.jahre = p.jahre;
    S.f = n;
    uebernimm();
    if (M.waehle([...S.tarife.values()], {...n, land: S.land}).liste[0]?.t !== t) vertragWaehlen(id);
  } else if (t) {
    if (!passtZiel(t, S.ziel)) { S.ziel = ''; $('bz-alle').checked = true; }
    if (!passtKasse(t)) S.kasse = '';
    S.offen.add(id);
  }
  speichern();
  zeichnen();
  if (mit) zumRechner(); else dort(() => $('bsr-' + id), li => li.querySelector('button'));
}
const ZEICHEN = '<span class="logo mono akico lg-opt" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="3"/><path d="M8.5 7.5h7M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01"/></svg></span>';
const RECHNER = ' bausparrechner bausparen bausparvertrag rechner zuteilung zuteilungsreif bewertungszahl ansparen ansparphase ansparzeit sondertilgung bauspardarlehen zinsen';
function suche(tok) {
  const start = (s, w) => s.startsWith(w) || s.includes(' ' + w);
  const T = [];
  for (const t of S.tarife.values()) {
    const s = norm(`${t.kasse} ${t.tarif} ${ART_TAG[t.art] || ''} ${t.laender ? 'landesbausparkasse' : ''} bausparen bausparvertrag bauspartarif`);
    const l = t.laender ? norm(t.laender.join(' ')) : '';  // das Bundesland allein genügt nicht: „Berlin“ meint meist etwas anderes
    if (!tok.every(w => s.includes(w) || l.includes(w)) || !tok.some(w => s.includes(w))) continue;
    T.push([(!/^bauspar/.test(tok[0]) && start(norm(t.kasse), tok[0]) ? 100 : 0) + (t.laender && sicher(t) ? 50 : 0) - (ok(t.sz) ? t.sz : 9), t]);
  }
  const items = tok.every(w => RECHNER.includes(' ' + w)) && tok.some(w => /^(bausparr|rechne|zuteil|bewert|anspar|sondert)/.test(w))
    ? [{html: `${ZEICHEN}<span class="ot"><b>Bausparrechner</b><small>Zuteilung, Zinsen und Rückzahlung</small></span>`, go: zumRechner}] : [];
  if (!T.length) return items;
  T.sort((a, b) => b[0] - a[0]);
  items.push(...T.slice(0, 4).map(([, t]) => ({
    html: `${logo(t, 'lg-opt')}<span class="ot"><span class="sr">Bausparen: </span><b>${esc(name(t))}</b><small>${esc(['Bausparen', 'Guthabenzins ' + pz(t.gz)].join(' · '))}</small></span><span class="ow">${esc(ok(t.sz) ? pz(t.sz) : 'variabel')}<small>Darlehenszins</small></span>`,
    p: {key: 'bs:' + t.id, name: name(t)}, go: () => zeigeTarif(t.id, null)})));
  if (T.length > 4) {
    const kassen = [...new Set(T.map(([, t]) => t.kasse))], k = kassen.length === 1 ? kassen[0] : kassen.every(istLbs) ? 'LBS' : '';
    const n = [...S.tarife.values()].filter(t => k === 'LBS' ? istLbs(t.kasse) : t.kasse === k).length;
    items.push({mehr: true, html: k ? `Alle ${n} Bauspartarife ${k === 'LBS' ? 'der LBS' : 'von ' + esc(k)} ›` : 'Alle Bauspartarife ›', go: () => {
      bauen(); S.kasse = k; S.ziel = ''; $('bz-alle').checked = true;
      if (k === 'LBS' || (k && !dabei(T[0][1]))) alleLaender();
      speichern(); zeichnen(); zurListe();
    }});
  }
  return items;
}
/* ---------- Fakten für den Vergleich über alle Anlagearten (vergleich.js) ---------- */
// undefined: lädt noch, null: gibt es nicht mehr. Eine Euro-Zahl gibt es hier nicht: Sie hängt am späteren Darlehen.
function fakten(id) {
  const V = window.anlageVergleich, t = S.tarife.get(id);
  if (!t) return S.da ? null : undefined;
  const bs = Math.min(Math.max(50000, t.minBS || 0), t.maxBS || Infinity), g = entgelt(t, bs), plus = t.gzPlus ? pz(t.gz + t.gzPlus) : '';
  const weg = [ok(t.mg) ? `mindestens ${pz0(t.mg)} der Bausparsumme angespart sind` : '', t.msz ? `${dauerLang(t.msz)} Mindestsparzeit um sind` : ''].filter(Boolean);
  const stand = String(t.stand || S.meta?.quellen?.[0]?.datum || '').slice(0, 7);
  return {
    name: name(t), kurz: V.kuerze(name(t), 60), art: 'Bausparvertrag' + ({sparen: ' zum Sparen', energie: ' für Klimaschutz', riester: ' mit Riester', sofort: ' zur Sofortfinanzierung'}[t.art] || ''), logo: cls => logo(t, cls),
    zeig: () => zeigeTarif(t.id, null),
    zahl: t.art === 'sparen' ? {v: pz(t.gz), t: plus ? `Guthabenzins, mit Bonus bis ${plus}` : 'Guthabenzins im Jahr'} : {v: ok(t.sz) ? pz(t.sz) : 'variabel', t: 'Darlehenszins im Jahr'},
    ertrag: null, warn: [],
    warum: 'Beim Bausparen sparst du auf ein späteres Darlehen hin. Was das bringt, hängt von Bausparsumme, Sparrate und Darlehen ab. Das rechnet der Bereich Bausparen für dich aus.',
    fragen: {
      zusage: ['Zinsen fürs Sparen und fürs Darlehen', `Guthabenzins: ${t.gzText ? t.gzText : pz(t.gz)}. Darlehenszins: ${ok(t.sz) ? pz(t.sz) : t.szText || 'variabel'}. Beides steht im Vertrag.`
        + (plus ? ` Mit Bonus sind es bis zu ${plus} Guthabenzins, dafür gelten Bedingungen.` : '') + ' Der Termin der Auszahlung (Zuteilung) ist nicht zugesagt.'],
      sicher: ['Gesetzlich bis 100.000' + NB + '€', `Dein Guthaben ist eine Einlage: Gesetzlich geschützt sind 100.000${NB}€ pro Person und Bausparkasse.`],
      frei: ['Erst mit der Zuteilung', `Die Bausparsumme bekommst du erst, wenn der Vertrag zugeteilt ist.${weg.length ? ` Das geht frühestens, wenn ${weg.join(' und ')}.` : ''} Den Termin legt die Bausparkasse fest.`],
      kosten: [`${pz0(t.ag + (t.vp || 0))} der Bausparsumme`, `Abschlussgebühr ${pz0(t.ag)}${t.vp ? ` und Variantenpreis ${pz0(t.vp)}` : ''} der Bausparsumme: Bei ${eur0(bs)} sind das ${eur0((t.ag + (t.vp || 0)) / 100 * bs)}. `
        + (g ? `Dazu kommen ${eurG(g)} Kontogebühr im Jahr.` : 'Eine Kontogebühr ist nicht genannt.')],
      steuer: t.art === 'riester' ? ['Erst im Ruhestand', 'Bei Riester versteuerst du die Leistungen erst im Ruhestand.']
        : ['Abgeltungsteuer auf die Zinsen', 'Guthabenzinsen und Bonuszinsen sind Kapitalerträge; die Bausparkasse zieht die Steuer bei der Gutschrift ab. Wohnungsbauprämie und Arbeitnehmersparzulage sind steuerfrei.'],
    },
    daten: [['Effektiver Jahreszins', effText(t)], ['Regelsparbeitrag im Monat', `${pm(t.spar)} der Bausparsumme`], ['Mindestsparguthaben', ok(t.mg) ? `${pz0(t.mg)} der Bausparsumme` : 'keines'],
      ['Mindestsparzeit', t.msz ? dauerLang(t.msz) : ''], ['Bundesländer', t.laender ? und(t.laender) : ''], ['Hinweis', t.info], ['Stand', stand ? datumText(stand) : '']].filter(z => z[1]).map(([k, v]) => [k, V.kuerze(v, 200)]),
  };
}
Object.assign(D(), {bsvBeste: beste, bsvZeile: zeileStart, bsvZeige: zeigeTarif, bsvSuche: suche, bsvVgl: fakten, bsvNamen: () => [...new Set([...S.tarife.values()].map(t => t.kasse))]});

/* ---------- Datenbank ---------- */
function gueltig(x) {
  return x && typeof x.id === 'string' && typeof x.kasse === 'string' && typeof x.tarif === 'string' && ok(x.ag) && ok(x.spar) && ok(x.gz)
    && (x.mg == null || ok(x.mg)) && (ok(x.ztb) || ok(x.ztbDarl));
}
// Neue Daten: Die Seite wird erst gebaut, wenn man sie ansieht
function neu() {
  wahlPruefen();
  if (window.anlageZiel?.v === 'bauspar') zeichnen();
}
async function verbinde() {
  const C = window.claude;
  const weg = f => { S.fehler = f; neu(); };
  if (!C?.use) { weg('Die Bauspartarife können hier nicht geladen werden.'); return; }
  const timer = setTimeout(() => { if (!S.da && !S.tarife.size) weg('Die Bauspartarife antworten gerade nicht. Bitte später noch einmal öffnen.'); }, 10000);
  let db = null;
  try { db = window.anlageDb ? window.anlageDb() : await C.use('db'); } catch {}
  if (!db) { clearTimeout(timer); weg('Die Bauspartarife können hier gerade nicht geladen werden.'); return; }
  db.collection('bauspar').onSnapshot(snap => {
    const m = new Map();
    for (const d of snap.docs) { const x = d.data(); if (gueltig(x) && gilt(x.bis)) m.set(x.id, x); }
    S.tarife = m;
    if (!snap.metadata?.fromCache) { S.da = true; clearTimeout(timer); }
    S.fehler = m.size ? '' : (S.da ? 'Gerade sind keine Bauspartarife gespeichert.' : '');
    D().bsv = m;
    neu(); kachel();
    document.dispatchEvent(new CustomEvent('anlage-daten', {detail: 'bsv'}));
  }, () => { clearTimeout(timer); weg('Die Bauspartarife konnten nicht geladen werden.'); });
  try {
    const d = await db.doc('meta/bauspar').get();
    if (d.exists) { S.meta = d.data(); neu(); }
  } catch {}
}
addEventListener('ansicht', e => { if (e.detail?.v === 'bauspar') zeichnen(); });
if (window.anlageZiel?.v === 'bauspar') zeichnen();
verbinde();
})();
