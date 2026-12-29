/* Anlage-Vergleich: Bauspar-Vergleich (#bausparen).
   Tarife aus der Sammlung „bauspar“, Quellen in meta/bauspar. Rechnet für jede Bausparsumme und Sparrate
   Zuteilung, Guthaben, Darlehen, Rückzahlung und Tilgungsdauer. Alle Werte sind Näherungen.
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

const S = {tarife: new Map(), meta: null, da: false, fehler: '', bs: 50000, rate: null, ein: 0, ziel: '', land: '', kasse: '', sort: 'sz', offen: new Set(), gebaut: false};
window.anlageAnfang(S, ['bs', 'rate', 'ein', 'ziel', 'land', 'kasse', 'sort', 'offen'], () => {
  speichern(); S.gebaut = false;  // baut sich beim nächsten Zeigen neu auf
  if (window.anlageZiel?.v === 'bauspar') liste();
  kachel();
});
try {
  const x = JSON.parse(localStorage.getItem(SKEY) || 'null');
  if (x && typeof x === 'object') {
    if (ok(x.bs)) S.bs = x.bs;
    if (ok(x.rate) || x.rate === null) S.rate = x.rate;
    if (ok(x.ein)) S.ein = x.ein;
    if (ZIELE.some(z => z[0] === x.ziel)) S.ziel = x.ziel;
    if (LAENDER.includes(x.land)) S.land = x.land;
    if (typeof x.kasse === 'string') S.kasse = x.kasse;
    if (SORT.some(z => z[0] === x.sort)) S.sort = x.sort;
  }
} catch {}
const speichern = () => { try { localStorage.setItem(SKEY, JSON.stringify({bs: S.bs, rate: S.rate, ein: S.ein, ziel: S.ziel, land: S.land, kasse: S.kasse, sort: S.sort})); } catch {} };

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

/* ---------- Rechnung ---------- */
/* Sparphase Monat für Monat: Zuteilung, wenn das Mindestsparguthaben erreicht, die Mindestsparzeit um und die
   Bewertungszahl groß genug ist. Bei den Tarifen des Verbands steckt sie in k (Summe der Monatsguthaben), bei den LBS
   gilt (Guthaben + Zinsen × zf) / (bzTeil ‰ der Bausparsumme) ≥ bz, ausgezahlt wird „warte“ Monate später.
   Zinsen werden jährlich gutgeschrieben. Der Bonus der LBS liegt auf einem Sonderkonto, er zählt nicht zum Guthaben. */
const entgelt = (t, bs) => ok(t.gebuehrProT) ? Math.min(t.gebuehrMax || Infinity, Math.round(t.gebuehrProT * Math.floor(bs / 1000) * 100) / 100) : t.gebuehr || 0;
function rechne(t, bs, rateIn, ein) {
  const r = {t, bs, ein};
  if (ok(t.minBS) && bs < t.minBS) { r.weg = 'ab ' + eur0(t.minBS); return r; }
  if (ok(t.maxBS) && bs > t.maxBS) { r.weg = 'bis ' + eur0(t.maxBS); return r; }
  r.regel = t.spar / 1000 * bs;
  r.rate = rateIn != null ? rateIn : r.regel;
  r.gebuehr = (t.ag + (t.vp || 0)) / 100 * bs;
  r.entgelt = entgelt(t, bs);
  r.mgEur = ok(t.mg) ? t.mg / 100 * bs : null;
  if (r.mgEur != null) {
    const lbs = ok(t.zf), kziel = ok(t.k) ? t.k * bs : 0, bziel = lbs ? t.bz * t.bzTeil / 1000 * bs : 0;
    let bal = ein - r.gebuehr, sald = 0, offen = 0, zinsen = 0, reif = 0, plus = 0, einBonus = 0, jahr = ein, mj = 0;
    r.pfad = [Math.max(0, bal)];  // Guthaben nach jedem Monat, für den Inflationsrechner
    for (let m = 1; m <= 600; m++) {
      bal += r.rate - r.entgelt / 12;
      if (bal > 0) {
        offen += bal * t.gz / 1200; sald += bal;
        if (t.gzPlus && m <= (t.gzPlusBis || 600)) plus += bal * t.gzPlus / 1200;
      }
      if (m % 12 === 0) { bal += offen; zinsen += offen; offen = 0; }
      if (!reif) {
        if (m >= (t.msz || 0) && bal + offen >= r.mgEur && sald >= kziel && bal + offen + (lbs ? (zinsen + offen) * t.zf : 0) >= bziel) reif = m;
        // Bonus auf Einzahlungen: höchstens auf die Regelsparbeiträge des Jahres, nur bis zur Zuteilungsreife
        jahr += r.rate; mj++;
        if (t.bonusEin && (reif || m % 12 === 0)) { einBonus += Math.min(jahr, mj * r.regel) * t.bonusEin / 100; jahr = mj = 0; }
      }
      if (reif && m >= reif + (t.warte || 0)) {
        bal += offen; zinsen += offen;
        r.zut = m;
        r.extra = lbs;
        r.bonus = (t.gzPlus && m >= plusAb(t) ? plus : 0) + einBonus;
        if (!lbs) bal += r.bonus;
        r.zinsen = zinsen;
        r.eingezahlt = ein + r.rate * m;
        r.guthaben = Math.min(bal, bs);
        r.darlehen = Math.max(0, bs - bal);
        r.pfad.push(r.guthaben + (lbs ? r.bonus : 0));
        r.frueh = !lbs && !ok(t.k);
        break;
      }
      r.pfad.push(Math.min(bs, Math.max(0, bal + offen)));
    }
    if (!r.zut) r.nie = true;
  }
  const Dl = r.darlehen;
  if (Dl === 0) { r.rateD = 0; r.jahr = 0; return r; }
  r.rateD = ok(t.ztb) ? t.ztb / 1000 * bs : ok(t.ztbDarl) && ok(Dl) ? t.ztbDarl / 100 * Dl : null;
  if (ok(r.rateD)) r.jahr = r.rateD * 12;
  if (t.agio && Dl > 0) r.agio = t.agio / 100 * Dl;
  if (Dl > 0 && ok(t.sz) && r.rateD > 0) {
    // Darlehen Monat für Monat; die Darlehensgebühr wird mitfinanziert, die letzte Rate ist kleiner
    let rest = Dl + (r.agio || 0), z = 0, n = 0;
    while (rest > 0.005 && n < 1200) { const zi = rest * t.sz / 1200; z += zi; rest = Math.max(0, rest + zi - r.rateD); n++; }
    if (rest <= 0.005) { r.tilg = n; r.zinsD = z; }
  }
  return r;
}
const plusAb = t => t.gzPlusAb ?? 60;  // ab so vielen Monaten gibt es den Zinsbonus
const sparBonus = t => !!t.gzPlus || t.art === 'sparen' || /Sparzahlungen|Einzahlungen|Zinsplus/.test(t.bonus || '');
const gzWert = r => r.t.gz + (r.t.gzPlus && r.zut >= plusAb(r.t) ? r.t.gzPlus : 0);

/* ---------- Oberfläche ---------- */
function geld(el) {
  const s = String(el?.value || '').replace(/[^\d,]/g, '').replace(',', '.');
  return s === '' ? null : Math.max(0, Number(s) || 0);
}
const fmt = v => v == null ? '' : nf(0).format(Math.round(v));
function bauen() {
  const el = $('bs-inhalt');
  if (!el || S.gebaut) return;
  S.gebaut = true;
  el.innerHTML = `
  <section class="wrap" aria-label="Bauspar-Rechner">
    <form class="card bsrech" id="bsform" novalidate>
      <div class="bsin">
        <div class="ctl"><label for="bsum">Bausparsumme</label><div class="unit"><input type="text" id="bsum" inputmode="numeric" autocomplete="off" value="${fmt(S.bs)}"><span>€</span></div></div>
        <div class="ctl"><label for="brate">Monatlich sparen</label><div class="unit"><input type="text" id="brate" inputmode="numeric" autocomplete="off" placeholder="wie im Tarif" value="${fmt(S.rate)}" aria-describedby="bshint"><span>€</span></div></div>
        <div class="ctl"><label for="bein">Einmalzahlung zu Beginn</label><div class="unit"><input type="text" id="bein" inputmode="numeric" autocomplete="off" value="${fmt(S.ein)}"><span>€</span></div></div>
      </div>
      <p class="bshint" id="bshint">Leer lassen, dann spart jeder Tarif mit seinem Regelsparbeitrag. Die Bausparsumme ist Guthaben plus Darlehen.</p>
    </form>
  </section>
  <section class="wrap sec bssec" aria-labelledby="bslh">
    <div class="lhead"><h2 id="bslh">Alle Bauspartarife</h2></div>
    <div class="filter">
      <fieldset class="ctl"><legend>Wofür</legend>
        <div class="chips" id="bsziel">${ZIELE.map(([v, t]) => `<input type="radio" name="bsziel" id="bz-${v || 'alle'}" value="${v}"${v === S.ziel ? ' checked' : ''}><label for="bz-${v || 'alle'}">${esc(t)}</label>`).join('')}</div>
      </fieldset>
      <div class="fgrid">
        <div class="ctl"><label for="bsland">Bundesland</label><select id="bsland" aria-describedby="bslhint"><option value="">Alle Bundesländer</option>${LAENDER.map(l => `<option${l === S.land ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></div>
        <div class="ctl"><label for="bskasse">Bausparkasse</label><select id="bskasse"><option value="">Alle Bausparkassen</option></select></div>
        <div class="ctl"><label for="bssort">Sortieren nach</label><select id="bssort">${SORT.map(([v, t]) => `<option value="${v}"${v === S.sort ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
      </div>
      <p class="bshint" id="bslhint"></p>
    </div>
    <p class="fcount" id="bscount" aria-live="polite"></p>
    <ol class="bsl" id="bsl"><li class="leer">Bauspartarife werden geladen …</li></ol>
    <p class="cnote" id="bsweg"></p>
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
  </section>`;
  const form = $('bsform');
  form.addEventListener('submit', e => e.preventDefault());
  form.addEventListener('input', () => { lesen(); planen(); });
  form.addEventListener('focusout', e => { if (e.target.matches('input')) { const v = geld(e.target); e.target.value = fmt(v); } });
  $('bsziel').addEventListener('change', e => { S.ziel = e.target.value; speichern(); liste(); });
  $('bsland').addEventListener('change', e => { S.land = e.target.value; kassenListe(); speichern(); liste(); kachel(); });
  $('bskasse').addEventListener('change', e => { S.kasse = e.target.value; speichern(); liste(); });
  $('bssort').addEventListener('change', e => { S.sort = e.target.value; speichern(); liste(); });
  $('bsl').addEventListener('click', e => {
    const b = e.target.closest('button.bsk');
    if (!b) return;
    const id = b.dataset.id, auf = !S.offen.has(id);
    if (auf) S.offen.add(id); else S.offen.delete(id);
    const li = b.closest('li');
    li.classList.toggle('auf', auf);
    b.setAttribute('aria-expanded', String(auf));
    const d = $('bsd-' + id);
    if (d) d.hidden = !auf;
  });
  kassenListe(); zielListe();
}
function lesen() {
  const bs = geld($('bsum')), rate = geld($('brate')), ein = geld($('bein'));
  S.bs = bs || 0; S.rate = rate; S.ein = ein || 0;
  speichern();
}
let planT = 0;
const planen = () => { clearTimeout(planT); planT = setTimeout(liste, 120); };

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
function alleLaender() { S.land = ''; const el = $('bsland'); if (el) el.value = ''; }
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
function alleRechnen(bs, rate, ein) {
  return [...S.tarife.values()].map(t => rechne(t, bs, rate, ein));
}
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
    + `<div class="bsd" id="bsd-${esc(id)}"${auf ? '' : ' hidden'}>${details(r)}</div></li>`;
}
const zeilen = rows => rows.filter(([, v]) => v != null && v !== '').map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
function details(r) {
  const t = r.t, bs = r.bs;
  const gebuehr = `${pz0(t.ag)} = ${eur0(t.ag / 100 * bs)}` + (t.vp ? `, dazu ${pz0(t.vp)} Variantenpreis = ${eur0(t.vp / 100 * bs)}` : '');
  const rateText = r.rate !== r.regel ? `${eur0(r.rate)} (Regelsparbeitrag ${eur0(r.regel)})` : `${eur0(r.rate)} (${pm(t.spar)} der Bausparsumme)`;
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
  const zins = r.zut ? r.zinsen + (r.bonus || 0) : 0;
  // Riester-Verträge werden nicht laufend besteuert: Der Rechner für die Abgeltungsteuer passt hier nicht
  const stx = zins > 0 && t.art !== 'riester' && window.anlageSteuer ? window.anlageSteuer.markup('stx-bs-' + t.id, {ertrag: Math.round(zins * 100) / 100, was: 'Zinsen', wann: 'bis zur Zuteilung', freiJahre: r.zut / 12,
    hinweis: 'Guthabenzinsen und Bonuszinsen sind Kapitalerträge; die Bausparkasse zieht die Steuer bei der Gutschrift ab. Wohnungsbauprämie und Arbeitnehmersparzulage sind steuerfrei.'}) : '';
  const inf = r.zut && window.anlageInflation ? window.anlageInflation.markup('inf-bs-' + t.id, {name: 'Bausparvertrag', mit: 'dem Bausparvertrag', wo: 'Auf dem Bausparkonto', jahre: r.zut / 12,
    ein: j => r.ein + r.rate * Math.round(j * 12), wert: j => r.pfad[Math.round(j * 12)], steuer: t.art === 'riester' ? null : () => ({ertrag: zins, freiJahre: r.zut / 12}),
    hinweis: `Die Abschlussgebühr ist abgezogen. Das Darlehen danach zählt hier nicht mit${t.art === 'riester' ? ', die Riester-Zulagen auch nicht' : ''}.`}) : '';
  return `<div class="bsg"><div class="bsb"><h4>Sparphase</h4><dl>${zeilen(spar)}</dl></div><div class="bsb"><h4>Darlehensphase</h4><dl>${zeilen(darl)}</dl></div></div>`
    + stx + inf + (hin.length ? `<ul class="bsn">${hin.map(h => `<li>${esc(h)}</li>`).join('')}${t.art === 'riester' ? '<li>Steuern: Bei Riester versteuerst du die Leistungen erst im Ruhestand (<a href="https://www.finanztip.de/riester/wohn-riester/wohnfoerderkonto/" target="_blank" rel="noopener">Finanztip</a>).</li>' : ''}</ul>` : '') + links(r);
}
// „Vergleichen“ und die Tarifseite der Bausparkasse
function links(r) {
  const t = r.t, L = [];
  if (window.anlageVergleich) L.push(window.anlageVergleich.knopf({key: 'bs:' + t.id, name: name(t)}));
  if (/^https:\/\/www\.lbs\.de\//.test(t.url || '')) L.push(`<a href="${esc(t.url)}" target="_blank" rel="noopener">Tarifseite der ${esc(t.kasse)} ›</a>`);
  return L.length ? `<p class="fglinks">${L.join('')}</p>` : '';
}
function bsWert() {
  const bs = Math.min(Math.max(S.bs || 0, 0), 2e6);
  return bs;
}
function liste() {
  bauen();
  const ul = $('bsl');
  if (!ul) return;
  stand(); landHinweis();
  if (!S.tarife.size) {
    ul.innerHTML = `<li class="leer">${esc(S.fehler || 'Bauspartarife werden geladen …')}</li>`;
    $('bscount').textContent = ''; $('bsweg').textContent = '';
    return;
  }
  const bs = bsWert();
  if (bs < 5000) {
    ul.innerHTML = '<li class="leer">Gib eine Bausparsumme ab 5.000 € ein.</li>';
    $('bscount').textContent = ''; $('bsweg').textContent = '';
    return;
  }
  const alle = alleRechnen(bs, S.rate, S.ein).filter(r => dabei(r.t) && passtZiel(r.t, S.ziel) && passtKasse(r.t));
  const L = sortiere(alle.filter(r => !r.weg), S.sort), weg = alle.filter(r => r.weg);
  ul.innerHTML = L.length ? L.map(zeile).join('') : '<li class="leer">Kein Tarif passt zu dieser Auswahl.</li>';
  const kassen = new Set(L.map(r => r.t.kasse)).size;
  $('bscount').textContent = L.length ? `${L.length} ${L.length === 1 ? 'Tarif' : 'Tarife'} von ${kassen} ${kassen === 1 ? 'Bausparkasse' : 'Bausparkassen'} für ${eur0(bs)} Bausparsumme` : '';
  const ab = weg.filter(r => /^ab/.test(r.weg)).length;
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
function beste(e, ein, mon, n = 3) {
  if (!S.tarife.size) return null;
  const J = DAUER_J[e?.dauer] || 7;
  const roh = (mon * 12 * J + ein) / 0.45;
  const bs = Math.min(500000, Math.max(10000, Math.round(roh / 5000) * 5000));
  const out = [];
  if (!(mon > 0) && ein < 4600) { out.hinweis = 'Mit diesem Betrag allein wird kein Bausparvertrag zuteilungsreif. Mit einer monatlichen Sparrate geht es.'; return out; }
  const L = [...S.tarife.values()].filter(t => t.art === 'darlehen' && ok(t.sz) && Array.isArray(t.eff) && sicher(t))
    .map(t => rechne(t, bs, mon > 0 ? mon : 0, ein)).filter(r => !r.weg && r.zut);
  let pool = L.filter(r => r.zut <= J * 12 * 1.15);
  if (!pool.length) pool = L.sort((a, b) => a.zut - b.zut).slice(0, 6);
  pool.sort((a, b) => effMin(a.t) - effMin(b.t) || a.zut - b.zut);
  const seen = new Set();
  for (const r of pool) {
    if (seen.has(r.t.kasse)) continue;
    seen.add(r.t.kasse);
    out.push(Object.assign(r, {p: {bs, rate: mon > 0 ? Math.round(mon) : 0, ein: Math.round(ein)}}));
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
function zeigeTarif(id, p) {
  bauen();
  if (p && typeof p === 'object') {
    if (ok(p.bs) && p.bs >= 5000) S.bs = p.bs;
    if (ok(p.rate)) S.rate = p.rate;
    if (ok(p.ein)) S.ein = p.ein;
    $('bsum').value = fmt(S.bs); $('brate').value = fmt(S.rate); $('bein').value = fmt(S.ein);
  }
  const t = S.tarife.get(id);
  if (t) {
    if (!passtZiel(t, S.ziel)) { S.ziel = ''; const r = $('bz-alle'); if (r) r.checked = true; }
    if (!dabei(t)) alleLaender();
    if (!passtKasse(t)) S.kasse = '';
    kassenListe();
    S.offen.add(id);
  }
  speichern();
  liste();
  const hin = () => requestAnimationFrame(() => {
    const li = $('bsr-' + id);
    if (!li) return;
    window.anlageRolle(li);
    li.querySelector('button')?.focus({preventScroll: true});
  });
  if (window.anlageZiel?.v === 'bauspar') hin();
  else { addEventListener('ansicht', hin, {once: true}); location.hash = 'bausparen'; }
}
function suche(tok) {
  const start = (s, w) => s.startsWith(w) || s.includes(' ' + w);
  const T = [];
  for (const t of S.tarife.values()) {
    const s = norm(`${t.kasse} ${t.tarif} ${ART_TAG[t.art] || ''} ${t.laender ? 'landesbausparkasse' : ''} bausparen bausparvertrag bauspartarif`);
    const l = t.laender ? norm(t.laender.join(' ')) : '';  // das Bundesland allein genügt nicht: „Berlin“ meint meist etwas anderes
    if (!tok.every(w => s.includes(w) || l.includes(w)) || !tok.some(w => s.includes(w))) continue;
    T.push([(!/^bauspar/.test(tok[0]) && start(norm(t.kasse), tok[0]) ? 100 : 0) + (t.laender && sicher(t) ? 50 : 0) - (ok(t.sz) ? t.sz : 9), t]);
  }
  if (!T.length) return [];
  T.sort((a, b) => b[0] - a[0]);
  const items = T.slice(0, 4).map(([, t]) => ({
    html: `${logo(t, 'lg-opt')}<span class="ot"><span class="sr">Bausparen: </span><b>${esc(name(t))}</b><small>${esc(['Bausparen', 'Guthabenzins ' + pz(t.gz)].join(' · '))}</small></span><span class="ow">${esc(ok(t.sz) ? pz(t.sz) : 'variabel')}<small>Darlehenszins</small></span>`,
    p: {key: 'bs:' + t.id, name: name(t)}, go: () => zeigeTarif(t.id, null)}));
  if (T.length > 4) {
    const kassen = [...new Set(T.map(([, t]) => t.kasse))], k = kassen.length === 1 ? kassen[0] : kassen.every(istLbs) ? 'LBS' : '';
    const n = [...S.tarife.values()].filter(t => k === 'LBS' ? istLbs(t.kasse) : t.kasse === k).length;
    items.push({mehr: true, html: k ? `Alle ${n} Bauspartarife ${k === 'LBS' ? 'der LBS' : 'von ' + esc(k)} ›` : 'Alle Bauspartarife ›', go: () => {
      bauen(); S.kasse = k; S.ziel = ''; const r = $('bz-alle'); if (r) r.checked = true;
      if (k === 'LBS' || (k && !dabei(T[0][1]))) alleLaender();
      kassenListe(); speichern(); liste();
      location.hash = 'bausparen';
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
async function verbinde() {
  const C = window.claude;
  if (!C?.use) { S.fehler = 'Die Bauspartarife können hier nicht geladen werden.'; liste(); return; }
  const timer = setTimeout(() => { if (!S.da && !S.tarife.size) { S.fehler = 'Die Bauspartarife antworten gerade nicht. Bitte später noch einmal öffnen.'; liste(); } }, 10000);
  let db = null;
  try { db = window.anlageDb ? window.anlageDb() : await C.use('db'); } catch {}
  if (!db) { clearTimeout(timer); S.fehler = 'Die Bauspartarife können hier gerade nicht geladen werden.'; liste(); return; }
  db.collection('bauspar').onSnapshot(snap => {
    const m = new Map();
    for (const d of snap.docs) { const x = d.data(); if (gueltig(x) && gilt(x.bis)) m.set(x.id, x); }
    S.tarife = m;
    if (!snap.metadata?.fromCache) { S.da = true; clearTimeout(timer); }
    S.fehler = m.size ? '' : (S.da ? 'Gerade sind keine Bauspartarife gespeichert.' : '');
    D().bsv = m;
    kassenListe(); zielListe(); liste(); kachel();
    document.dispatchEvent(new CustomEvent('anlage-daten', {detail: 'bsv'}));
  }, () => { clearTimeout(timer); S.fehler = 'Die Bauspartarife konnten nicht geladen werden.'; liste(); });
  try {
    const d = await db.doc('meta/bauspar').get();
    if (d.exists) { S.meta = d.data(); liste(); }
  } catch {}
}
addEventListener('ansicht', e => { if (e.detail?.v === 'bauspar') liste(); });
if (window.anlageZiel?.v === 'bauspar') liste();
verbinde();
})();
