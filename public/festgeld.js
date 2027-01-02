/* Anlage-Vergleich: Festgeld-Vergleich (#festgeld).
   Angebote aus festgeld/liste (Quelle: biallo.de): Online-Banken, Broker und die Hausbanken in Bayern
   (Sparkassen, Volks- und Raiffeisenbanken aus 27 Orten und Filialbanken). Rechnet die Zinsen für Betrag
   und Laufzeit und zeigt, wie viel mehr oder weniger es bei der Hausbank gibt. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const ok = v => typeof v === 'number' && isFinite(v);
const NB = '\u00a0';
const NF = new Map();
const nf = (d, min = d) => { const k = d + '/' + min; let f = NF.get(k); if (!f) NF.set(k, f = new Intl.NumberFormat('de-DE', {minimumFractionDigits: min, maximumFractionDigits: d})); return f; };
const pz = (v, d = 2) => ok(v) ? nf(d).format(v) + NB + '%' : '–';
const eur0 = v => ok(v) ? nf(0).format(Math.round(v)) + NB + '€' : '–';
const eur2 = v => ok(v) ? nf(2).format(v) + NB + '€' : '–';
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9&]+/g, ' ').trim();
const normB = s => String(s || '').toLowerCase().replace(/[^a-z0-9äöüß]+/g, '');
const D = () => window.anlage || (window.anlage = {});
const ST = () => window.anlageSteuer;
const IN = () => window.anlageInflation;
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const bewegt = () => !matchMedia('(prefers-reduced-motion: reduce)').matches && document.documentElement.dataset.bewegung !== 'aus';

// Laufzeiten zur Auswahl: [Monate, Text, kurz]
const LZ = [[3, '3 Monate', '3 M.'], [6, '6 Monate', '6 M.'], [12, '1 Jahr', '1 J.'], [24, '2 Jahre', '2 J.'], [36, '3 Jahre', '3 J.'], [60, '5 Jahre', '5 J.'], [120, '10 Jahre', '10 J.']];
const ARTEN = [['', 'Alle'], ['bund', 'Online-Banken'], ['broker', 'Broker'], ['bayern', 'Hausbanken in Bayern']];
const ART_NAME = {bund: 'Online-Bank', broker: 'Broker', bayern: 'Hausbank'};
const SORT = [['zins', 'Höchster Zins zuerst'], ['eur', 'Meiste Zinsen in Euro zuerst'], ['test', 'Beste Bewertung bei biallo.de'], ['name', 'Bank (A–Z)']];
const SICHER = [['', 'Alle Länder'], ['de', 'Nur deutsche Einlagensicherung'], ['aa', 'Länder mit Rating AA oder besser']];
const AA = new Set(['AAA', 'AA+', 'AA', 'AA-']);
const SKEY = 'festgeldRechner';
const TOP = 15;
// Banken, die es auch im Tagesgeld-Vergleich gibt (Name bei biallo.de → Angebot dort): Logo und Website von dort
const TG = {'1822direkt': '1822direkt', akfbank: 'akf', akbank: 'akbank', ayvensbank: 'ayvens', bbbank: 'bbbank', bbva: 'bbva', bmwbank: 'bmw-bank',
  bankofscotland: 'bank-of-scotland', bank11: 'bank11', bigbank: 'bigbank', bunq: 'bunq', badenwürttembergischebank: 'bw-bank', comdirectbank: 'comdirect',
  commerzbank: 'commerzbank', consorsbank: 'consorsbank', crditagricolesavings: 'credit-agricole', dhbbank: 'dhb', distingobank: 'distingo',
  dkbdeutschekreditbank: 'dkb', denizbank: 'denizbank', deutscheapothekerundärztebank: 'apobank', deutschebank: 'deutsche-bank', fcmbank: 'fcm-bank',
  ferratumbank: 'ferratum', fordmoney: 'ford-money', gefabank: 'gefa', grenkebank: 'grenke', hamburgdirectbank: 'hamburg-direct', hanseaticbank: 'hanseatic',
  hypovereinsbank: 'hvb', ikbdeutscheindustriebank: 'ikb', ing: 'ing', jtdirektbank: 'jt-direktbank', klarnabank: 'klarna', merkurprivatbank: 'merkur',
  nibc: 'nibc', nexentbank: 'nexent', norisbank: 'norisbank', opeldirektbank: 'opel-direktbank', openbankdeutschland: 'openbank', pbbdirekt: 'pbb-direkt',
  postbank: 'postbank', procreditbank: 'procredit', psdbankrheinneckarsaar: 'psd-rns', renaultbankdirekt: 'renault', scalablecapital: 'scalable',
  südtirolersparkasse: 'suedtiroler-sparkasse', suressedirektbank: 'suresse', tfbank: 'tf-bank', targobank: 'targobank', umweltbank: 'umweltbank',
  vrbankniederbayernoberpfalz: 'vr-niederbayern', volksbankmittweida: 'vb-mittweida', volkswagenbank: 'vw-bank', willbe: 'willbe', ethikbank: 'ethikbank'};
const tgId = a => TG[normB(a.bank)] || '';
const okUrl = u => typeof u === 'string' && /^https:\/\/[^\s"'<>]+$/.test(u) ? u : null;
function web(a) {
  const id = tgId(a);
  if (!id || !D().tgAngebote) return null;
  const o = D().tgAngebote().find(x => x.id === id);
  return okUrl(o?.web);
}
const testLink = a => typeof a.testLink === 'string' && /^https:\/\/www\.biallo\.de\/[^\s"'<>]*$/.test(a.testLink) ? a.testLink : null;
function logo(a, cls) {
  if (D().tgLogo) return D().tgLogo({id: tgId(a), bank: a.bank, land: a.land}, cls);
  return `<span class="logo mono ${cls}" aria-hidden="true">${esc(String(a.bank).slice(0, 2).toUpperCase())}</span>`;
}

const S = {doc: null, orte: new Map(), da: false, fehler: '', betrag: 10000, lz: 12, ort: '', art: '', sort: 'zins', sicher: '', ohneNeu: false, abzug: false,
  hb: '', wahl: '', offen: new Set(), alle: false, gebaut: false};  // wahl: Angebot im Rechner, '' = automatisch das beste
window.anlageAnfang(S, ['betrag', 'lz', 'ort', 'art', 'sort', 'sicher', 'ohneNeu', 'abzug', 'hb', 'wahl', 'offen', 'alle'], () => {
  speichern(); S.gebaut = false;  // baut sich beim nächsten Zeigen neu auf
  if (window.anlageZiel?.v === 'festgeld') liste();
});
try {
  const x = JSON.parse(localStorage.getItem(SKEY) || 'null');
  if (x && typeof x === 'object') {
    if (ok(x.betrag) && x.betrag > 0 && x.betrag <= 1e9) S.betrag = x.betrag;
    if (LZ.some(l => l[0] === x.lz)) S.lz = x.lz;
    if (typeof x.ort === 'string' && x.ort.length < 40) S.ort = x.ort;
    if (ARTEN.some(z => z[0] === x.art)) S.art = x.art;
    if (SORT.some(z => z[0] === x.sort)) S.sort = x.sort;
    if (SICHER.some(z => z[0] === x.sicher)) S.sicher = x.sicher;
    S.ohneNeu = x.ohneNeu === true; S.abzug = x.abzug === true;
    if (typeof x.hb === 'string' && x.hb.length < 120) S.hb = x.hb;
    if (typeof x.wahl === 'string' && x.wahl.length < 80) S.wahl = x.wahl;
  }
} catch {}
const speichern = () => { try { localStorage.setItem(SKEY, JSON.stringify({betrag: S.betrag, lz: S.lz, ort: S.ort, art: S.art, sort: S.sort, sicher: S.sicher, ohneNeu: S.ohneNeu, abzug: S.abzug, hb: S.hb, wahl: S.wahl})); } catch {} };
(window.anlageGeld ||= {}).fgbetrag = {max: 1e6, chips: [5e3, 1e4, 25e3, 5e4, 1e5]};
// Für den Inflationsrechner: Nach der Laufzeit wird das Geld zum gleichen Zins wieder angelegt
function inflOpt(r) {
  const ende = amEnde(r.a, r.m);
  return {name: 'Festgeld', mit: 'dem Festgeld', jahre: r.m / 12, ein: () => r.A, wert: t => r.A * (1 + r.zins / r.A) ** (12 * t / r.m),
    steuer: t => ({freiJahre: ende ? Math.max(1, 12 * t / Math.max(12, r.m)) : t}),
    verlaengern: `Nach ${dauer(r.m, true)} wird das Geld in der Rechnung zum gleichen Zins neu angelegt.`};
}

/* ---------- Texte ---------- */
function dauer(m, dativ) {
  if (m < 12 || m % 12) return m + NB + (m === 1 ? 'Monat' : dativ ? 'Monaten' : 'Monate');
  const j = m / 12;
  return j + NB + (j === 1 ? 'Jahr' : dativ ? 'Jahren' : 'Jahre');
}
function datumText(iso) {
  const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(iso || ''));
  return m ? `${+m[3]}. ${MONATE[+m[2] - 1]} ${m[1]}` : '';
}
const gross = s => s ? s[0].toUpperCase() + s.slice(1) : '';
// Zinsen am Ende der Laufzeit (dann einmal versteuert) oder jedes Jahr
const amEnde = (a, m) => m <= 12 || (/laufzeitende/i.test(a.zahlung || '') && !/jährlich/i.test(a.zahlung || ''));
function zahlungKurz(a, m) {
  if (m <= 12) return 'am Ende';
  const z = a.zahlung || '';
  if (/monatlich/i.test(z)) return 'monatlich';
  if (/vierteljährlich/i.test(z)) return 'vierteljährlich';
  if (/jährlich/i.test(z)) return 'jährlich';
  if (/laufzeitende/i.test(z)) return 'am Ende';
  return '–';
}
function ortText(a, kurz) {
  if (!Array.isArray(a.orte) || !a.orte.length) return a.art === 'bayern' ? (kurz ? 'mit Filialen in Bayern' : 'bundesweit, mit Filialen in Bayern') : (kurz ? '' : 'bundesweit');
  const n = a.orte.map(o => S.orte.get(o)?.name).filter(Boolean);
  if (n.length >= S.orte.size && S.orte.size) return kurz ? 'in ganz Bayern' : 'in allen 27 Orten des Vergleichs';
  if (kurz) return n.length > 2 ? `${n.slice(0, 2).join(', ')} und ${n.length - 2} weitere` : n.join(' und ');
  return n.join(', ');
}

/* ---------- Rechnung ---------- */
// biallo.de rechnet den Ertrag für 10.000 €; der Faktor (Ertrag ÷ Betrag) gilt für jeden Betrag
function rechne(a, A, m) {
  const z = a.z?.[m];
  if (!Array.isArray(z) || !ok(z[0]) || !(z[0] > 0)) return null;
  const p = z[0], f = ok(z[1]) && z[1] >= 0 && z[1] < 3 ? z[1] : p / 100 * m / 12;
  const r = {a, p, A, m, zins: Math.round(A * f * 100) / 100};
  if (ok(a.min) && A < a.min) r.weg = 'min';
  else if (ok(a.max) && a.max > 0 && A > a.max) r.weg = 'max';
  return r;
}
function passt(a, ohne) {
  if (S.ort && Array.isArray(a.orte) && !a.orte.includes(S.ort)) return false;
  if (ohne !== 'art' && S.art && a.art !== S.art) return false;
  if (S.sicher === 'de' && a.land !== 'Deutschland') return false;
  if (S.sicher === 'aa' && !AA.has(a.rating)) return false;
  if (S.ohneNeu && a.neu) return false;
  if (S.abzug && a.abzug !== true) return false;
  return true;
}
const SORTF = {
  zins: (x, y) => y.p - x.p || y.zins - x.zins || x.a.bank.localeCompare(y.a.bank, 'de'),
  eur: (x, y) => y.zins - x.zins || y.p - x.p || x.a.bank.localeCompare(y.a.bank, 'de'),
  test: (x, y) => (y.a.test || 0) - (x.a.test || 0) || y.p - x.p,
  name: (x, y) => x.a.bank.localeCompare(y.a.bank, 'de') || y.p - x.p,
};
const angebote = () => S.doc?.angebote || [];
function steuerOpt(r) {
  const a = r.a, ende = amEnde(a, r.m);
  const hin = [ende && r.m > 12 ? 'Die Zinsen gibt es erst am Ende der Laufzeit. Sie werden dann auf einmal versteuert, der Freibetrag zählt nur einmal.'
    : r.m > 12 ? 'Die Zinsen werden jedes Jahr gezahlt und versteuert, der Freibetrag zählt in jedem Jahr.' : '',
  a.abzug === false ? 'Diese Bank führt keine Abgeltungsteuer ab: Die Zinsen gibst du in deiner Steuererklärung an (Anlage KAP).'
    : a.abzug === true ? 'Die Bank zieht die Steuer bei der Zinszahlung ab. Damit sie deinen Freibetrag berücksichtigt, braucht sie einen Freistellungsauftrag von dir.'
    : 'Ob die Bank die Steuer selbst abführt, ist nicht bekannt. Sonst gibst du die Zinsen in deiner Steuererklärung an (Anlage KAP).'].filter(Boolean).join(' ');
  return {ertrag: r.zins, was: 'Zinsen', wann: 'in ' + dauer(r.m, true), freiJahre: ende ? 1 : r.m / 12, hinweis: hin};
}

/* ---------- Oberfläche ---------- */
const geld = el => { const s = String(el?.value || '').replace(/[^\d,]/g, '').replace(',', '.'); return s === '' ? null : Math.max(0, Number(s) || 0); };
const fmt = v => v == null ? '' : nf(0).format(Math.round(v));
function ortOptionen() {
  const bez = new Map();
  for (const o of S.orte.values()) { if (!bez.has(o.bezirk)) bez.set(o.bezirk, []); bez.get(o.bezirk).push(o); }
  return `<option value="">Ganz Bayern</option>` + [...bez].map(([b, L]) => `<optgroup label="${esc(b)}">${L.map(o => `<option value="${esc(o.id)}"${o.id === S.ort ? ' selected' : ''}>${esc(o.name)}</option>`).join('')}</optgroup>`).join('');
}
// Feld mit Suche und Logos (window.anlageAuswahl)
const suchfeld = (id, text) => `<div class="combo" id="${id}box"><span class="cbl" id="${id}Logo" aria-hidden="true"></span><input type="text" id="${id}q" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="${id}list" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="${text}"><input type="hidden" id="${id}"><ul class="lb" id="${id}list" role="listbox" aria-labelledby="${id}l" hidden></ul></div>`;
function bauen() {
  const el = $('fg-inhalt');
  if (!el || S.gebaut) return;
  S.gebaut = true;
  el.innerHTML = `
  <section class="wrap" aria-label="Festgeld-Rechner">
    <div class="card">
      <form class="controls" id="fgform" autocomplete="off" novalidate>
        <div class="ctl"><label for="fgbetrag">Betrag</label><div class="unit"><input type="text" id="fgbetrag" inputmode="numeric" autocomplete="off" value="${fmt(S.betrag)}"><span>€</span></div></div>
        <div class="ctl"><label for="fgangq" id="fgangl">Welches Festgeld möchtest du?</label>
          ${suchfeld('fgang', 'Bank, Ort oder Produkt suchen')}</div>
        <fieldset class="ctl fglzctl"><legend>Anlagedauer, Zins fest für die ganze Zeit</legend>
          <div class="seg fglz">${LZ.map(([m, t, k]) => `<input type="radio" name="fglz" id="fglz-${m}" value="${m}"${m === S.lz ? ' checked' : ''}><label for="fglz-${m}"><span class="fgl">${esc(t)}</span><span class="fgk" aria-hidden="true">${esc(k)}</span></label>`).join('')}</div>
        </fieldset>
      </form>
      <div class="result" id="fgres" aria-live="polite">
        <div class="rlogo" id="fglogo"></div>
        <div class="kick"><span class="badge" id="fgbadge" hidden></span><button type="button" class="linkbtn" id="fgauto" hidden>Bestes Angebot zeigen</button></div>
        <h2 id="fgbank" tabindex="-1">Festgeld-Angebote werden geladen …</h2>
        <p class="num" id="fgnum">–</p>
        <p class="sub" id="fgsub"></p>
        <div class="stats" id="fgstats"></div>
      </div>
      <div class="stx" id="stx-fg" hidden></div>
      <div class="inf" id="inf-fg" hidden></div>
      <div class="info" id="fginfo"></div>
    </div>
  </section>
  <section class="wrap sec" aria-labelledby="fghh">
    <h2 id="fghh">Hausbank, Online-Bank oder Broker?</h2>
    <p class="lead2">Das beste Festgeld jeder Art für deinen Betrag, deine Laufzeit und deine Region.</p>
    <div class="fghbs">
      <div class="hbsel"><label for="fgort">Deine Region</label><select id="fgort"><option value="">Ganz Bayern</option></select></div>
      <div class="hbsel"><label for="fghbq" id="fghbl">Deine Hausbank</label>${suchfeld('fghb', 'Bank suchen')}</div>
      <p class="hint" id="fghbh"></p>
    </div>
    <div id="fgcmp"></div>
  </section>
  <section class="wrap sec bssec" aria-labelledby="fglh">
    <div class="lhead"><h2 id="fglh">Alle Festgeld-Angebote</h2></div>
    <div class="filter">
      <fieldset class="ctl fart"><legend>Art der Bank</legend>
        <div class="chips" id="fgart">${ARTEN.map(([v, t]) => `<input type="radio" name="fgart" id="fga-${v || 'alle'}" value="${v}"${v === S.art ? ' checked' : ''}><label for="fga-${v || 'alle'}">${esc(t)} <span class="cnt"></span></label>`).join('')}</div>
      </fieldset>
      <div class="fgrid">
        <div class="ctl"><label for="fgsort">Sortieren nach</label><select id="fgsort">${SORT.map(([v, t]) => `<option value="${v}"${v === S.sort ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
        <div class="ctl"><label for="fgsicher">Einlagensicherung</label><select id="fgsicher">${SICHER.map(([v, t]) => `<option value="${v}"${v === S.sicher ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
      </div>
      <div class="checks">
        <label><input type="checkbox" id="fgneu"${S.ohneNeu ? ' checked' : ''}> Auch für Bestandskunden und vorhandenes Geld</label>
        <label><input type="checkbox" id="fgabzug"${S.abzug ? ' checked' : ''}> Bank führt die Steuer automatisch ab</label>
      </div>
    </div>
    <p class="fcount" id="fgcount" aria-live="polite"></p>
    <ol class="bsl fgl" id="fgl"><li class="leer">Festgeld-Angebote werden geladen …</li></ol>
    <div class="mehr"><button type="button" class="pill ghost" id="fgalle" hidden>Alle Angebote anzeigen</button></div>
    <p class="cnote" id="fgweg"></p>
  </section>
  <section class="wrap sec" aria-labelledby="fgwh">
    <h2 id="fgwh">Gut zu wissen</h2>
    <ul class="bsweg fgwis">
      <li><b>Fester Zins</b><p>Der Zins steht für die ganze Laufzeit fest, auch wenn die Zinsen am Markt fallen. Dafür kommst du vor dem Ende meist nicht an dein Geld.</p></li>
      <li><b>Geschützt bis 100.000 €</b><p>In der EU sind Einlagen bis 100.000 € pro Person und Bank gesetzlich geschützt. Wie verlässlich der Schutz ist, hängt vom Land ab, deshalb steht das Rating des Landes dabei.</p></li>
      <li><b>Hausbank vor Ort</b><p>Sparkassen, Volks- und Raiffeisenbanken bieten ihr Festgeld oft nur Kunden aus ihrer Region an, meist als Sparbrief oder Termingeld. Dafür gibt es eine Filiale und eine Beratung vor Ort.</p></li>
    </ul>
  </section>`;
  $('fgort').innerHTML = ortOptionen();
  $('fgort').value = S.ort;
  const form = $('fgform');
  form.addEventListener('submit', e => e.preventDefault());
  form.addEventListener('input', e => {
    if (e.target.id !== 'fgbetrag') return;
    const v = geld(e.target);
    if (!(v > 0 && v <= 1e9)) return;
    S.betrag = v; speichern(); planen();
  });
  form.addEventListener('change', e => {
    if (e.target.name === 'fglz') { S.lz = +e.target.value; speichern(); liste(); }
    else if (e.target.id === 'fgang') waehle(e.target.value);
  });
  const zeichen = (x, cls) => x.a ? logo(x.a, cls) : `<span class="logo mono ${cls}" style="--h:211">${x.v || x.z || '★'}</span>`;
  wahlFeld = window.anlageAuswahl('fgang', wahlItems, {chip: zeichen, leer: 'Kein Festgeld gefunden.'});
  hbFeld = window.anlageAuswahl('fghb', hbItems, {chip: zeichen, leer: 'Keine Hausbank gefunden.'});
  $('fgres').addEventListener('click', e => {
    const b = e.target.closest('[data-lz]');
    if (b) laufzeit(+b.dataset.lz);
    else if (e.target.id === 'fgauto') waehle('');
    else return;
    speichern(); liste();
    $('fgbank').focus({preventScroll: true});
  });
  $('fgort').addEventListener('change', e => { S.ort = e.target.value; speichern(); liste(); });
  form.addEventListener('focusout', e => { if (e.target.id === 'fgbetrag') e.target.value = fmt(S.betrag); });
  $('fghb').addEventListener('change', e => { S.hb = e.target.value; speichern(); liste(); });
  $('fgart').addEventListener('change', e => { S.art = e.target.value; S.alle = false; speichern(); liste(); });
  $('fgsort').addEventListener('change', e => { S.sort = e.target.value; speichern(); liste(); });
  $('fgsicher').addEventListener('change', e => { S.sicher = e.target.value; speichern(); liste(); });
  $('fgneu').addEventListener('change', e => { S.ohneNeu = e.target.checked; speichern(); liste(); });
  $('fgabzug').addEventListener('change', e => { S.abzug = e.target.checked; speichern(); liste(); });
  $('fgalle').addEventListener('click', () => { S.alle = true; liste(); });
  $('fgl').addEventListener('click', e => {
    const w = e.target.closest('[data-rechner]');
    if (w) { waehle(w.dataset.rechner); window.anlageRolle($('fgres')); $('fgbank').focus({preventScroll: true}); return; }
    const b = e.target.closest('button.bsk');
    if (!b) return;
    const id = b.dataset.id, auf = !S.offen.has(id);
    if (auf) S.offen.add(id); else S.offen.delete(id);
    const li = b.closest('li');
    li.classList.toggle('auf', auf);
    b.setAttribute('aria-expanded', String(auf));
    const d = li.querySelector('.bsd');
    if (!d) return;
    if (auf && !d.childElementCount) { const r = letzte?.gut.find(x => x.a.id === id); if (r) d.innerHTML = details(r); }
    d.hidden = !auf;
  });
  $('fginfo').addEventListener('click', e => {
    const b = e.target.closest('[data-zeige]');
    if (b) zeigeAngebot(b.dataset.zeige);
  });
}
// Angebot für den Rechner oben: alle zur Wahl, die Zinsen gelten für die eingestellte Laufzeit
let wahlFeld = null, hbFeld = null;
const wahlItems = () => [{v: '', t: 'Bestes Angebot (automatisch)', immer: true, sub: letzte?.top ? 'zurzeit ' + letzte.top.a.bank : ''},
  ...angebote().map(a => ({v: a.id, t: `${a.bank} – ${a.produkt}`, a, r: rechne(a, S.betrag, S.lz) ? pz(a.z[S.lz][0]) : '',
    sub: [ART_NAME[a.art], ortText(a, true), a.neu ? gross(a.neu) : ''].filter(Boolean).join(' · '), such: 'Festgeld Sparbrief Termingeld ' + ortText(a, false)})).sort((x, y) => x.t.localeCompare(y.t, 'de'))];
const laufzeiten = a => LZ.map(l => l[0]).filter(m => a.z?.[m]);
function laufzeit(m) { S.lz = m; const r = $('fglz-' + m); if (r) r.checked = true; }
function waehle(id) {
  const a = angebote().find(x => x.id === id), hat = a ? laufzeiten(a) : [];
  S.wahl = a ? id : '';
  if (hat.length && !hat.includes(S.lz)) laufzeit(hat.sort((x, y) => Math.abs(x - S.lz) - Math.abs(y - S.lz))[0]);
  speichern(); liste();
}
let planT = 0;
const planen = () => { clearTimeout(planT); planT = setTimeout(liste, 120); };

// Hausbanken der Region mit ihrem besten Zins für die eingestellte Laufzeit; die gewählte bleibt immer dabei
function hbItems() {
  const M = new Map();
  for (const a of angebote()) {
    if (a.bank !== S.hb && (a.art !== 'bayern' || (S.ort && Array.isArray(a.orte) && !a.orte.includes(S.ort)))) continue;
    const x = M.get(a.bank) || {v: a.bank, t: a.bank, a, p: 0, sub: ortText(a, true)};
    x.p = Math.max(x.p, rechne(a, S.betrag, S.lz)?.p || 0); x.r = x.p ? pz(x.p) : '';
    M.set(a.bank, x);
  }
  if (S.hb && !M.has(S.hb)) M.set(S.hb, {v: S.hb, t: S.hb, a: {bank: S.hb}});
  return [{v: '', t: `Hausbanken in ${S.orte.get(S.ort)?.name || 'Bayern'} im Schnitt`, z: 'Ø', immer: true}, ...[...M.values()].sort((x, y) => x.t.localeCompare(y.t, 'de'))];
}

// Zahl zählt sanft zum neuen Wert
function zaehle(n, v, f) {
  if (!n) return;
  const alt = Number(n.dataset.v);
  n.dataset.v = v;
  cancelAnimationFrame(n._r);
  if (!bewegt() || !isFinite(alt) || alt === v) { n.textContent = f(v); return; }
  const t0 = performance.now();
  const schritt = t => { const k = Math.min(1, (t - t0) / 520), e = 1 - Math.pow(1 - k, 3); n.textContent = f(alt + (v - alt) * e); if (k < 1) n._r = requestAnimationFrame(schritt); };
  n._r = requestAnimationFrame(schritt);
}

// r: gewähltes oder bestes Angebot, platz: sein Rang unter n passenden Angeboten
function held(r, n, platz) {
  const st = ST();
  $('fgauto').hidden = !S.wahl || platz === 1;
  if (!r) {
    $('fgbank').textContent = !(S.betrag > 0) ? 'Bitte gib einen Betrag ein.' : S.doc ? 'Kein Angebot passt zu deiner Auswahl.' : (S.fehler || 'Festgeld-Angebote werden geladen …');
    $('fgbadge').hidden = true; $('fglogo').innerHTML = ''; $('fgnum').textContent = '–'; $('fgsub').textContent = ''; $('fgstats').innerHTML = ''; $('fginfo').innerHTML = '';
    st?.zeige('stx-fg', null);
    IN()?.zeige('inf-fg', null);
    return;
  }
  const a = r.a;
  $('fglogo').innerHTML = logo(a, 'lg-hero');
  $('fgbank').innerHTML = `${esc(a.bank)} <span>${esc(a.produkt)}</span>`;
  const b = $('fgbadge');
  b.textContent = platz > 1 ? `Platz ${nf(0).format(platz)} von ${nf(0).format(n)}` : n > 1 ? `Bestes von ${nf(0).format(n)} Angeboten` : 'Einziges passendes Angebot';
  b.hidden = !platz;
  const num = $('fgnum'), box = $('fgstats');
  info(r);
  if (!ok(r.p) || r.weg) { st?.zeige('stx-fg', null); IN()?.zeige('inf-fg', null); }
  if (!ok(r.p)) {
    num.textContent = '–';
    $('fgsub').textContent = `Für ${dauer(r.m)} gibt es dieses Festgeld nicht.`;
    box.innerHTML = `<div class="fgandere">${laufzeiten(a).map(m => `<button type="button" class="pill ghost" data-lz="${m}">${esc(dauer(m))}</button>`).join('')}</div>`;
    return;
  }
  if (!num.querySelector('.fgv')) num.innerHTML = '<span class="sr">Zins im Jahr: </span><span class="fgv"></span><small>%</small>';
  zaehle(num.querySelector('.fgv'), r.p, v => nf(2).format(v));
  $('fgsub').textContent = `im Jahr, fest für ${dauer(r.m)}` + (a.neu ? ` · ${gross(a.neu)}` : '') + '.';
  if (r.weg) { box.innerHTML = `<p class="sub">Dieses Festgeld gibt es ${r.weg === 'min' ? 'erst ab ' + esc(eur0(a.min)) : 'nur bis ' + esc(eur0(a.max))}.</p>`; return; }
  const opt = steuerOpt(r), an = !!st?.offen('stx-fg'), netto = an ? st.rechne(opt).netto : r.zins;
  const stats = [[netto, `Zinsen ${an ? 'nach' : 'vor'} Steuern in ${dauer(r.m, true)}`, eur2], [r.A + netto, 'Guthaben am Ende', eur2]];
  if (box.children.length !== stats.length + 1) {
    box.innerHTML = stats.map(() => '<div class="stat"><b></b><span></span></div>').join('') + '<div class="stat"><b></b><span></span></div>';
  }
  stats.forEach(([v, l, f], i) => { const s = box.children[i]; zaehle(s.querySelector('b'), Math.round(v * 100) / 100, f); s.querySelector('span').textContent = l; });
  const last = box.children[stats.length];
  last.querySelector('b').textContent = a.rating || '–';
  last.querySelector('span').textContent = 'Einlagensicherung ' + (a.land || '');
  st?.zeige('stx-fg', opt);
  IN()?.zeige('inf-fg', inflOpt(r));
}
function info(r) {
  const a = r.a;
  const fakten = [ART_NAME[a.art], `Zinszahlung ${zahlungKurz(a, r.m)}`, a.ident ? `Kontoeröffnung per ${a.ident}-Ident` : '',
    a.abzug === true ? 'Steuer wird abgeführt' : a.abzug === false ? 'Steuer nicht automatisch' : '', ok(a.min) && a.min > 1 ? 'ab ' + eur0(a.min) : ''].filter(Boolean);
  const w = web(a), t = testLink(a);
  $('fginfo').innerHTML = `<p>${esc(fakten.join(' · '))}</p><div class="links">${vglKnopf(r)}${bankLink(a, w)}`
    + `<button type="button" class="linkbtn" data-zeige="${esc(a.id)}">Alle Bedingungen ›</button>${t ? `<a href="${esc(t)}" target="_blank" rel="noopener">Test bei biallo.de ›</a>` : ''}</div>`;
}

function bankLink(a, w) {
  return w ? `<a href="${esc(w)}" target="_blank" rel="noopener">Zur Website der Bank ›</a>` : '';
}
const vglKnopf = r => window.anlageVergleich?.knopf({key: 'fg:' + r.a.id + ':' + r.m, name: r.a.bank}) || '';

function vergleich(R) {
  const box = $('fgcmp');
  if (!box) return;
  const ort = S.orte.get(S.ort)?.name;
  $('fghbh').textContent = ort ? `Sparkassen, Volks- und Raiffeisenbanken mit Angeboten für ${ort} und Filialbanken.` : 'Sparkassen, Volks- und Raiffeisenbanken aus ganz Bayern und Filialbanken. Mit deiner Region zählen nur die Angebote, die es dort gibt.';
  const gut = R.filter(r => !r.weg);
  if (!gut.length) { box.innerHTML = '<p class="leer">Für diese Auswahl gibt es gerade kein Angebot.</p>'; return; }
  const best = art => gut.filter(r => r.a.art === art).sort(SORTF.eur)[0] || null;
  const zeilen = [];
  for (const [art, t] of [['bund', 'Beste Online-Bank'], ['broker', 'Bester Broker'], ['bayern', ort ? `Beste Hausbank für ${ort}` : 'Beste Hausbank in Bayern']]) {
    const r = best(art);
    if (r) zeilen.push({t, name: r.a.bank, p: r.p, eur: r.zins, cls: art === 'bayern' ? 'hb' : ''});
  }
  let hb = null;
  if (S.hb) {
    const r = R.filter(x => x.a.bank === S.hb && !x.weg).sort(SORTF.eur)[0];
    hb = r ? {t: 'Deine Hausbank', name: r.a.bank, p: r.p, eur: r.zins, cls: 'hb mein'} : {t: 'Deine Hausbank', name: S.hb, fehlt: true};
  } else {
    const H = gut.filter(r => r.a.art === 'bayern' && Array.isArray(r.a.orte));
    if (H.length >= 2) {
      const p = H.reduce((s, r) => s + r.p, 0) / H.length, e = H.reduce((s, r) => s + r.zins, 0) / H.length;
      hb = {t: `Im Schnitt von ${H.length} Hausbank-Angeboten`, name: ort ? `Hausbanken für ${ort}` : 'Hausbanken in Bayern', p, eur: e, cls: 'hb mein'};
    }
  }
  if (hb && !hb.fehlt) zeilen.push(hb);
  const max = Math.max(...zeilen.map(z => z.eur), 0.01);
  const top = zeilen.reduce((x, y) => y.eur > x.eur ? y : x, zeilen[0]);
  const w = v => Math.max(2, v / max * 100).toFixed(1);
  let html = `<div class="cmp fgcmp" role="list">${zeilen.map(z => `<div class="cr ${z.cls}" role="listitem"><span><b>${esc(z.name)}</b><small>${esc(z.t)} · ${esc(pz(z.p))}</small></span><i style="width:${w(z.eur)}%"></i><b>${esc(eur2(z.eur))}</b></div>`).join('')}</div>`;
  if (hb?.fehlt) html += `<p class="cnote">${esc(hb.name)} hat für ${esc(dauer(S.lz))} und ${esc(eur0(S.betrag))} gerade kein Festgeld im Vergleich.</p>`;
  else if (hb) {
    const d = top.eur - hb.eur;
    html += `<div class="gain">${d < 0.005 ? '<p class="gnum">Gleich viel</p><p>Deine Hausbank zahlt so viel wie das beste Angebot.</p>'
      : `<p class="gnum">+${esc(eur2(d))}</p><p>mehr Zinsen in ${esc(dauer(S.lz, true))} bei ${esc(top.name)} als ${S.hb ? 'bei deiner Hausbank' : 'bei den Hausbanken im Schnitt'}</p>`}</div>`;
  }
  html += `<p class="cnote">Zinsen vor Steuern für ${esc(eur0(S.betrag))} in ${esc(dauer(S.lz, true))}. ${S.sicher || S.ohneNeu || S.abzug ? 'Deine Filter unten gelten auch hier.' : ''}</p>`;
  box.innerHTML = html;
}

function fk(cls, b, s) { return `<span class="fk ${cls}"><b>${b}</b><span>${s}</span></span>`; }
const did = id => 'fgd-' + String(id).replace(/[^a-zA-Z0-9_-]/g, '_');
function zeile(r) {
  const a = r.a, id = a.id, auf = S.offen.has(id), St = window.anlageSteuerung;
  const sub = [a.produkt, ART_NAME[a.art], ortText(a, true), a.neu ? gross(a.neu) : ''].filter(Boolean).join(' · ');
  return `<li class="bsr${auf ? ' auf' : ''}${r.weg ? ' fgweg' : ''}${St?.hoch('festgeld', String(id)) ? ' hoch' : ''}" id="fgr-${esc(did(id).slice(4))}"><button type="button" class="bsk" data-id="${esc(id)}" aria-expanded="${auf}" aria-controls="${esc(did(id))}">${logo(a, 'lg-row')}`
    + `<span class="bsm"><b>${esc(a.bank)}${St?.marken('festgeld', String(id)) || ''}</b><small>${esc(sub)}</small></span><span class="bsz fgz">`
    + fk('k1', esc(pz(r.p)), 'Zins im Jahr') + fk('k2', esc(r.weg ? (r.weg === 'min' ? 'ab ' + eur0(a.min) : 'bis ' + eur0(a.max)) : eur0(r.zins)), r.weg ? 'Anlagebetrag' : 'Zinsen in ' + dauer(r.m, true))
    + fk('k3', esc(zahlungKurz(a, r.m)), 'Zinszahlung') + fk('k4', esc(a.rating || '–'), esc(a.land || 'Einlagensicherung'))
    + `</span><svg class="bsch" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7.5 5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`
    + `<div class="bsd" id="${esc(did(id))}"${auf ? '' : ' hidden'}>${auf ? details(r) : ''}</div></li>`;
}
const dl = rows => rows.filter(([, v]) => v != null && v !== '').map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
function details(r) {
  const a = r.a;
  const lz = Object.keys(a.z || {}).map(Number).filter(m => ok(a.z[m]?.[0])).sort((x, y) => x - y);
  const pmax = Math.max(...lz.map(m => a.z[m][0]), 0.01);
  const zinsen = `<div class="bsb"><h4>Zins je Laufzeit</h4><ol class="fglzt">${lz.map(m => `<li${m === r.m ? ' class="an" aria-current="true"' : ''}><span>${esc(dauer(m))}</span><i style="width:${(a.z[m][0] / pmax * 100).toFixed(1)}%"></i><b>${esc(pz(a.z[m][0]))}</b></li>`).join('')}</ol></div>`;
  const fuer = [['Anlagebetrag', eur0(r.A)], ['Laufzeit', dauer(r.m)], ['Zins im Jahr', pz(r.p)],
    r.weg ? ['Hinweis', r.weg === 'min' ? `erst ab ${eur0(a.min)}` : `höchstens ${eur0(a.max)}`] : ['Zinsen', eur2(r.zins)], r.weg ? null : ['Guthaben am Ende', eur2(r.A + r.zins)]].filter(Boolean);
  const bed = [['Mindestanlage', ok(a.min) ? eur0(a.min) : null], ['Höchstanlage', ok(a.max) && a.max > 0 ? eur0(a.max) : null],
    ['Zinszahlung', a.zahlung ? gross(a.zahlung) + (a.zz ? ', mit Zinseszins' : '') : null], ['Nur', a.neu ? a.neu.replace(/^nur /, '') : null],
    ['Abgeltungsteuer', a.abzug === true ? 'zieht die Bank ab' : a.abzug === false ? 'zieht die Bank nicht ab' : null],
    ['Kontoeröffnung', a.ident ? a.ident + '-Ident' : null], ['Einlagensicherung', [a.land, a.rating ? 'Rating ' + a.rating : ''].filter(Boolean).join(', ') || null],
    ['Angeboten', ortText(a, false)]];
  const hin = [a.sicherung, a.info, ...(Array.isArray(a.hinweise) ? a.hinweise : [])].filter(x => typeof x === 'string' && x);
  const w = web(a), t = testLink(a);
  const links = [vglKnopf(r), `<button type="button" class="linkbtn" data-rechner="${esc(a.id)}">Oben im Rechner zeigen</button>`, bankLink(a, w), t && `<a href="${esc(t)}" target="_blank" rel="noopener">Test und Bedingungen bei biallo.de ›</a>`].filter(Boolean);
  return `<div class="bsg"><div class="bsb"><h4>Für dich</h4><dl>${dl(fuer)}</dl></div><div class="bsb"><h4>Bedingungen</h4><dl>${dl(bed)}</dl></div>${zinsen}</div>`
    + (hin.length ? `<ul class="bsn">${hin.map(h => `<li>${esc(h)}</li>`).join('')}</ul>` : '')
    + (links.length ? `<p class="fglinks">${links.join('')}</p>` : '');
}

function zaehler(R) {
  const n = new Map();
  for (const r of R) if (!r.weg && passt(r.a, 'art')) n.set(r.a.art, (n.get(r.a.art) || 0) + 1);
  for (const inp of document.querySelectorAll('input[name=fgart]')) {
    const c = inp.nextElementSibling?.querySelector('.cnt');
    const v = inp.value ? (n.get(inp.value) || 0) : [...n.values()].reduce((s, x) => s + x, 0);
    if (c) c.textContent = nf(0).format(v);
  }
}

let letzte = null;
function liste() {
  bauen();
  const ul = $('fgl');
  if (!ul) return;
  stand();
  if (!S.doc) {
    ul.innerHTML = `<li class="leer">${esc(S.fehler || 'Festgeld-Angebote werden geladen …')}</li>`;
    held(null); $('fgcount').textContent = ''; $('fgweg').textContent = ''; $('fgcmp').innerHTML = '';
    return;
  }
  const A = S.betrag, m = S.lz;
  const R = [];
  let ohneLz = 0;
  for (const a of angebote()) {
    const r = rechne(a, A, m);
    if (r) R.push(r); else if (passt(a)) ohneLz++;
  }
  const L = R.filter(r => passt(r.a)), gut = L.filter(r => !r.weg).sort(SORTF[S.sort] || SORTF.zins), weg = L.filter(r => r.weg).sort(SORTF.zins);
  const top = S.sort === 'zins' || S.sort === 'eur' ? gut[0] : [...gut].sort(SORTF.eur)[0];
  letzte = {A, m, gut, top};
  if (S.wahl && !angebote().some(a => a.id === S.wahl)) { S.wahl = ''; speichern(); }
  $('fgang').value = S.wahl;
  const eigen = S.wahl ? R.find(r => r.a.id === S.wahl) || {a: angebote().find(a => a.id === S.wahl), A, m} : null;
  const reihenfolge = S.sort === 'zins' || S.sort === 'eur' ? gut : [...gut].sort(SORTF.eur);
  held(A > 0 ? eigen || top || null : null, gut.length, eigen ? reihenfolge.indexOf(eigen) + 1 : top ? 1 : 0);
  $('fghb').value = S.hb;
  wahlFeld?.show(); hbFeld?.show();
  vergleich(R.filter(r => passt(r.a, 'art')));
  zaehler(R);
  // Vorgaben aus dem Admin (nur öffentliche Seite): Angeheftete zuerst; Bestwert oben und Vergleich bleiben objektiv
  const St = window.anlageSteuerung, reihe = St ? St.vorn('festgeld', gut, r => String(r.a.id)) : gut;
  const zeig = S.alle ? reihe : reihe.slice(0, TOP);
  ul.innerHTML = zeig.length ? zeig.map(zeile).join('') : '<li class="leer">Kein Angebot passt zu dieser Auswahl.</li>';
  $('fgalle').hidden = gut.length <= zeig.length;
  $('fgalle').textContent = `Alle ${nf(0).format(gut.length)} Angebote anzeigen`;
  const banken = new Set(gut.map(r => r.a.bank)).size;
  $('fgcount').textContent = gut.length ? `${nf(0).format(gut.length)} ${gut.length === 1 ? 'Angebot' : 'Angebote'} von ${nf(0).format(banken)} ${banken === 1 ? 'Bank' : 'Banken'}${S.ort ? ' · Hausbanken nur für ' + S.orte.get(S.ort)?.name : ''} · Zinsen vor Steuern für ${eur0(A)} in ${dauer(m, true)}` : '';
  const t = [];
  if (weg.length) t.push(`${weg.length} ${weg.length === 1 ? 'weiteres Angebot passt' : 'weitere Angebote passen'} nicht zu ${eur0(A)} (Mindest- oder Höchstbetrag).`);
  if (ohneLz) t.push(`${ohneLz} ${ohneLz === 1 ? 'Angebot gibt' : 'Angebote gibt'} es nicht für ${dauer(m)}.`);
  $('fgweg').textContent = t.join(' ');
}
function stand() {
  const el = $('fgstand');
  if (!el) return;
  if (!S.doc) { el.textContent = S.fehler || 'Festgeld-Angebote werden geladen …'; return; }
  const L = angebote(), b = new Set(L.map(a => a.bank)).size, h = L.filter(a => Array.isArray(a.orte)).length;
  el.textContent = [`${nf(0).format(L.length)} Angebote von ${nf(0).format(b)} Banken, ${nf(0).format(h)} davon von Hausbanken in Bayern`,
    S.doc.stand ? ('Stand ' + datumText(S.doc.stand)).replace(/ /g, '\u00a0') : ''].filter(Boolean).join('\u00a0· ');
}
function kachel() {
  const R = angebote().map(a => rechne(a, 10000, 12)).filter(r => r && !r.weg).sort(SORTF.zins);
  window.anlageKachel('fg', R.length > 0 && nf(2).format(R[0].p), '%', '1 Jahr fest');
}

/* ---------- Für Startseite und Suche ---------- */
// ausgezahlt: nur Angebote, die ihre Zinsen laufend auszahlen (nicht ansammeln und nicht erst am Ende)
function beste(A, m, n = 3, ausgezahlt = false) {
  if (!S.doc) return null;
  const lz = LZ.map(l => l[0]).reduce((x, y) => Math.abs(y - m) < Math.abs(x - m) ? y : x, 12);
  const out = [], seen = new Set();
  for (const r of angebote().map(a => rechne(a, A, lz)).filter(r => r && !r.weg && (!ausgezahlt || (r.a.zahlung && !r.a.zz && !amEnde(r.a, lz)))).sort(SORTF.eur)) {
    if (seen.has(r.a.bank)) continue;
    seen.add(r.a.bank); out.push(r);
    if (out.length >= n) break;
  }
  return out;
}
function zeileStart(r) {
  return `<li><a href="#festgeld" data-fg="${esc(r.a.id)}" data-fgp="${esc(JSON.stringify({betrag: Math.round(r.A), lz: r.m}))}">${logo(r.a, 'lg-opt')}`
    + `<span class="pn"><b>${esc(r.a.bank)}</b><small>${esc([r.a.produkt, 'fest für ' + dauer(r.m)].join(' · '))}</small></span>`
    + `<span class="pw">${esc(pz(r.p))}<small>${esc(eur0(r.zins))} Zinsen in ${esc(dauer(r.m, true))}</small></span></a></li>`;
}
function zeigeAngebot(id, p) {
  bauen();
  if (p && typeof p === 'object') {
    if (ok(p.betrag) && p.betrag > 0) { S.betrag = p.betrag; $('fgbetrag').value = fmt(S.betrag); }
    if (LZ.some(l => l[0] === p.lz)) { S.lz = p.lz; const r = $('fglz-' + p.lz); if (r) r.checked = true; }
  }
  const a = angebote().find(x => x.id === id);
  if (a) {
    if (S.art && a.art !== S.art) { S.art = ''; const r = $('fga-alle'); if (r) r.checked = true; }
    if (S.ort && Array.isArray(a.orte) && !a.orte.includes(S.ort)) { S.ort = ''; $('fgort').value = ''; }
    if (!passt(a)) { S.sicher = ''; S.ohneNeu = false; S.abzug = false; $('fgsicher').value = ''; $('fgneu').checked = false; $('fgabzug').checked = false; }
    if (ok(a.min) && S.betrag < a.min) { S.betrag = a.min; $('fgbetrag').value = fmt(S.betrag); }
    if (ok(a.max) && a.max > 0 && S.betrag > a.max) { S.betrag = a.max; $('fgbetrag').value = fmt(S.betrag); }
    if (!a.z?.[S.lz]) { const m = Object.keys(a.z || {}).map(Number).filter(x => LZ.some(l => l[0] === x)).sort((x, y) => Math.abs(x - 12) - Math.abs(y - 12))[0]; if (m) { S.lz = m; const r = $('fglz-' + m); if (r) r.checked = true; } }
    S.offen.add(id);
    S.alle = true;
  }
  speichern();
  liste();
  const hin = () => requestAnimationFrame(() => {
    const li = $('fgr-' + did(id).slice(4));
    if (!li) return;
    window.anlageRolle(li);
    li.querySelector('button')?.focus({preventScroll: true});
  });
  if (window.anlageZiel?.v === 'festgeld') hin();
  else { addEventListener('ansicht', hin, {once: true}); location.hash = 'festgeld'; }
}
// v: Suche auf der Seite „Vergleich“ ({J: Dauer in Jahren}), dann mit der Laufzeit, die der Dauer am nächsten kommt
function suche(tok, q, v) {
  const ziel = v ? v.J * 12 : 12;
  const start = (s, w) => s.startsWith(w) || s.includes(' ' + w);
  const T = [];
  const fest = /^(festgeld|sparbrief|termingeld|festzins)/.test(tok[0] || '');
  for (const a of angebote()) {
    const s = norm(`${a.bank} ${a.produkt} festgeld sparbrief termingeld festzins ${ART_NAME[a.art] || ''} ${ortText(a, false)}`);
    if (!tok.every(w => s.includes(w))) continue;
    const m = v ? LZ.map(l => l[0]).filter(x => a.z?.[x]).sort((x, y) => Math.abs(x - ziel) - Math.abs(y - ziel))[0] : 12;
    const r = rechne(a, 10000, m) || (v ? null : rechne(a, 10000, Number(Object.keys(a.z || {})[0])));
    if (!r) continue;
    const nb = norm(a.bank);
    T.push([(!fest && tok.every(w => nb.includes(w)) ? 200 : 0) + (!fest && start(nb, tok[0]) ? 100 : 0) + r.p - (v ? Math.abs(r.m - ziel) : 0), r]);
  }
  if (!T.length) return [];
  T.sort((x, y) => y[0] - x[0]);
  const items = T.slice(0, 4).map(([, r]) => ({
    html: `${logo(r.a, 'lg-opt')}<span class="ot"><span class="sr">Festgeld: </span><b>${esc(r.a.bank)}</b><small>${esc([r.a.produkt, 'Festgeld ' + dauer(r.m)].join(' · '))}</small></span><span class="ow">${esc(pz(r.p))}<small>Zins im Jahr</small></span>`,
    p: {key: `fg:${r.a.id}:${r.m}`, name: `${r.a.bank} ${r.a.produkt || 'Festgeld'}, ${dauer(r.m)}`}, go: () => zeigeAngebot(r.a.id, {lz: r.m})}));
  if (T.length > 4) items.push({mehr: true, html: `Alle ${nf(0).format(T.length)} Festgeld-Angebote ›`, go: () => { location.hash = 'festgeld'; }});
  return items;
}
/* ---------- Fakten für den Vergleich über alle Anlagearten (vergleich.js) ---------- */
// id ist „Angebot:Monate“. undefined: lädt noch, null: gibt es nicht mehr
function fakten(id, {A}) {
  const V = window.anlageVergleich, i = String(id).lastIndexOf(':'), m = Number(String(id).slice(i + 1));
  const a = angebote().find(x => x.id === String(id).slice(0, i)), r = a ? rechne(a, A, m) : null;
  if (!r) return S.da ? null : undefined;
  const s = V.schutz(a.sicherung, a.land, a.rating, A), st = steuerOpt(r), z = zahlungKurz(a, m);
  const zz = r.zins > A * r.p / 100 * m / 12 * 1.001;  // mehr als der einfache Zins: Die Zinsen werden mitverzinst
  return {
    name: `${a.bank} ${a.produkt || 'Festgeld'}, ${dauer(m)}`, kurz: V.kuerze(a.bank, 60), art: `Festgeld, ${dauer(m)}`, logo: cls => logo(a, cls),
    zeig: () => zeigeAngebot(a.id, {betrag: A, lz: m}),
    zahl: {v: pz(r.p), t: 'fester Zins im Jahr'},
    ertrag: r.weg ? null : {summe: r.zins, jahre: m / 12, art: 'fest', wie: `${pz(r.p)} im Jahr, fest für ${dauer(m)}${zz ? ', mit Zinseszins' : ''}`, steuer: {freiJahre: st.freiJahre}},
    warum: r.weg === 'min' ? `Dieses Angebot gibt es erst ab ${eur0(a.min)}.` : r.weg ? `Diese Bank nimmt höchstens ${eur0(a.max)}.` : '',
    warn: [s.warn, a.neu ? V.satz(`Dieses Angebot gilt ${a.neu}`) : ''].filter(Boolean),
    fragen: {
      zusage: [`Der Zins, fest für ${dauer(m)}`, 'Der Zins steht für die ganze Laufzeit fest, auch wenn die Zinsen am Markt fallen. Am Ende bekommst du dein Geld zurück.'
        + (z === 'am Ende' ? ' Die Zinsen gibt es am Ende der Laufzeit.' : z === '–' ? '' : ` Die Zinsen werden ${z} gezahlt.`)],
      sicher: [s.kurz, s.text],
      frei: [`Erst nach ${dauer(m, true)}`, 'Vor dem Ende der Laufzeit kommst du meist nicht an dein Geld.'],
      kosten: ['Keine genannt', 'In den Angaben zu diesem Angebot stehen keine Kosten.'],
      steuer: [a.abzug === true ? 'Abgeltungsteuer, zieht die Bank ab' : a.abzug === false ? 'Abgeltungsteuer, selbst angeben' : 'Abgeltungsteuer', st.hinweis],
    },
    daten: [['Zinszahlung', a.zahlung ? gross(a.zahlung) + (a.zz ? ', mit Zinseszins' : '') : ''], ['Mindestanlage', ok(a.min) ? eur0(a.min) : ''], ['Höchstanlage', ok(a.max) && a.max > 0 ? eur0(a.max) : ''],
      ['Kontoeröffnung', a.ident ? a.ident + '-Ident' : ''], ['Art der Bank', ART_NAME[a.art]], ['Angeboten', ortText(a, false)], ['Hinweis', a.info]].filter(x => x[1]).map(([k, v]) => [k, V.kuerze(v, 200)]),
  };
}
Object.assign(D(), {fgBeste: beste, fgZeile: zeileStart, fgZeige: zeigeAngebot, fgSuche: suche, fgVgl: fakten, fgNamen: () => [...new Set(angebote().map(a => a.bank).filter(Boolean))]});

/* ---------- Datenbank ---------- */
const zahlOk = (v, lo, hi) => ok(v) && v >= lo && v <= hi;
function aufbereiten(doc) {
  if (!doc || !Array.isArray(doc.angebote)) return null;
  const orte = new Map();
  for (const o of Array.isArray(doc.orte) ? doc.orte : []) if (o && typeof o.id === 'string' && typeof o.name === 'string') orte.set(o.id, {id: o.id, name: o.name, bezirk: typeof o.bezirk === 'string' ? o.bezirk : 'Bayern'});
  const L = [];
  for (const a of doc.angebote) {
    if (!a || typeof a.id !== 'string' || typeof a.bank !== 'string' || !a.z || typeof a.z !== 'object') continue;
    const z = {};
    for (const [m, v] of Object.entries(a.z)) if (Array.isArray(v) && zahlOk(v[0], 0.001, 15) && /^\d{1,3}$/.test(m)) z[+m] = [v[0], zahlOk(v[1], 0, 3) ? v[1] : null];
    if (!Object.keys(z).length) continue;
    const t = (v, n = 600) => typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : null;
    L.push({id: a.id, bank: a.bank.slice(0, 90), produkt: t(a.produkt, 90) || 'Festgeld', art: ['bund', 'broker', 'bayern'].includes(a.art) ? a.art : 'bund',
      land: t(a.land, 40), rating: t(a.rating, 6), test: zahlOk(a.test, 0, 5) ? a.test : null, testLink: t(a.testLink, 300), z,
      orte: Array.isArray(a.orte) ? a.orte.filter(o => orte.has(o)) : null, neu: t(a.neu, 90), min: zahlOk(a.min, 0, 1e9) ? a.min : null, max: zahlOk(a.max, 0, 1e12) ? a.max : null,
      zahlung: t(a.zahlung, 80), zz: a.zz === true, abzug: typeof a.abzug === 'boolean' ? a.abzug : null, sicherung: t(a.sicherung, 300), ident: a.ident === 'Video' || a.ident === 'Post' ? a.ident : null,
      info: t(a.info, 700), hinweise: Array.isArray(a.hinweise) ? a.hinweise.map(h => t(h, 200)).filter(Boolean).slice(0, 4) : null});
    if (L[L.length - 1].orte && !L[L.length - 1].orte.length) L[L.length - 1].orte = null;
  }
  return {stand: typeof doc.stand === 'string' ? doc.stand : '', orte, angebote: L};
}
async function verbinde() {
  const C = window.claude;
  if (!C?.use) { S.fehler = 'Die Festgeld-Angebote können hier nicht geladen werden.'; liste(); return; }
  const timer = setTimeout(() => { if (!S.da && !S.doc) { S.fehler = 'Die Festgeld-Angebote antworten gerade nicht. Bitte später noch einmal öffnen.'; liste(); } }, 10000);
  let db = null;
  try { db = window.anlageDb ? window.anlageDb() : await C.use('db'); } catch {}
  if (!db) { clearTimeout(timer); S.fehler = 'Die Festgeld-Angebote können hier gerade nicht geladen werden.'; liste(); return; }
  db.collection('festgeld').onSnapshot(snap => {
    let doc = null;
    for (const d of snap.docs) if (d.id === 'liste') doc = d.data();
    const x = aufbereiten(doc);
    if (!snap.metadata?.fromCache) { S.da = true; clearTimeout(timer); }
    if (x && x.angebote.length) {
      S.doc = {stand: x.stand, angebote: x.angebote}; S.orte = x.orte; S.fehler = '';
      if (S.ort && !S.orte.has(S.ort)) S.ort = '';
      if (S.gebaut) { $('fgort').innerHTML = ortOptionen(); $('fgort').value = S.ort; }
    } else if (S.da) { S.doc = null; S.fehler = 'Gerade sind keine Festgeld-Angebote gespeichert.'; }
    liste(); kachel();
    document.dispatchEvent(new CustomEvent('anlage-daten', {detail: 'fg'}));
  }, () => { clearTimeout(timer); S.fehler = 'Die Festgeld-Angebote konnten nicht geladen werden.'; liste(); });
}
document.addEventListener('anlage-steuer', e => { if (window.anlageZiel?.v === 'festgeld' && S.doc && (e.detail?.kasten ?? 'stx-fg') === 'stx-fg') liste(); });
addEventListener('ansicht', e => { if (e.detail?.v === 'festgeld') liste(); });
if (window.anlageZiel?.v === 'festgeld') liste();
verbinde();
})();
