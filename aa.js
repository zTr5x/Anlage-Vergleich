/* Anlage-Vergleich: Aktienanleihen-Vergleich (#aktienanleihen).
   Daten im Dokument aktienanleihen/liste: die meistgehandelten Aktienanleihen bei comdirect, jeden Abend neu. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const ok = v => typeof v === 'number' && isFinite(v);
const NB = '\u00a0';
const NF = new Map();
const nf = (d, min = d) => { const k = d + '/' + min; let f = NF.get(k); if (!f) NF.set(k, f = new Intl.NumberFormat('de-DE', {minimumFractionDigits: min, maximumFractionDigits: d})); return f; };
const zahl = (v, d, min = d) => nf(d, min).format(v).replace('-', '−');
const pz = (v, d = 2) => ok(v) ? zahl(v, d) + NB + '%' : '–';
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/[^a-z0-9&]+/g, ' ').trim();
const hue = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.codePointAt(0)) % 360; return h; };
const D = () => window.anlage || (window.anlage = {});
const DAUER_J = [1, 1, 2, 4, 7, 15];
const MON = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'];
const MONATE = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const SKEY = 'aaVergleich';

/* ---------- Namen ---------- */
const GROSS = new Set(['AG', 'SE', 'SA', 'NV', 'N.V.', 'S.A.', 'PLC', 'AS', 'VZ', 'ASML', 'BASF', 'BMW', 'DHL', 'HSBC', 'ING', 'K+S', 'LVMH', 'MTU', 'OMV', 'RWE', 'SAP', 'SMA', 'TUI', 'UBS', 'USA', 'CTS', 'CSG', 'DAX', 'MDAX', 'SDAX', 'E.ON', 'IBM', 'AMD', 'BYD', 'ABB', 'BNP', 'DZ', 'LBBW', 'STOXX', 'S&P', 'ETF', 'GSK', 'BP', 'AT&T', 'NIO', 'HP', 'ASM', 'SAAB']);
const KLEIN = {INC: 'Inc.', 'INC.': 'Inc.', CORP: 'Corp.', 'CORP.': 'Corp.', LTD: 'Ltd.', 'LTD.': 'Ltd.', CO: 'Co.', 'CO.': 'Co.', KGAA: 'KGaA', AND: 'and', OF: 'of', THE: 'The', 'GROUP': 'Group', 'TECDAX': 'TecDAX'};
const NAMEN = {'BAYERISCHE MOTOREN WERKE AG': 'BMW AG', 'MUENCHENER RUECKVERSICHERUNGS-GESELLSCHAFT AG': 'Münchener Rück AG', 'NOVO-NORDISK AS B': 'Novo Nordisk', 'EURO STOXX 50': 'Euro Stoxx 50', 'NASDAQ 100': 'Nasdaq 100', 'LVMH MOET HENNESSY LOUIS VUITTON SE': 'LVMH', 'DEUTSCHE BOERSE AG': 'Deutsche Börse AG', 'SUEDZUCKER AG': 'Südzucker AG', 'STMICROELECTRONICS N.V.': 'STMicroelectronics N.V.', 'PROCTER & GAMBLE CO': 'Procter & Gamble', 'MERCK & CO. INC.': 'Merck & Co.', 'HERMES INTERNATIONAL SA': 'Hermès International SA', 'K+S AG': 'K+S AG'};
function bwName(s) {
  const roh = String(s || '').trim();
  if (NAMEN[roh]) return NAMEN[roh];
  let t = roh.replace(/\s+(REGISTERED SHARES|INHABER-AKTIEN|NAMENS-AKTIEN|ACCIONES|AAND\.AAN|VINKULIERTE|ACTIONS|AKTIEN|O\.N\.|EO\s|DL\s|SF\s|CL\.?\s?[AB]\b|CLASS\s[AB]\b|REG\.).*$/i, '').trim();
  if (t !== t.toUpperCase()) return t;
  return t.split(/(\s+|-)/).map(w => {
    if (/^\s+$|^-$/.test(w) || !w) return w;
    if (GROSS.has(w)) return w;
    if (KLEIN[w]) return KLEIN[w];
    if (/\d/.test(w) && w.length <= 4) return w;
    if (/^[A-Z]{1,2}\.?$/.test(w)) return w;
    return w.charAt(0) + w.slice(1).toLowerCase();
  }).join('');
}
function kurzLogo(a) {
  const w = a.name.replace(/(^|\s)(AG|SE|SA|N\.V\.|NV|Inc\.|Corp\.|PLC|Ltd\.|KGaA|& Co\.?|Co\.)(?=\s|$)/g, ' ').trim().split(/\s+/);
  const t = a.idx ? w.slice(0, 2).join(' ') : /^(Deutsche|Banco|Carl|First|The|Bayerische)$/.test(w[0]) && w[1] ? (w[0] === 'Deutsche' && w[1] === 'Bank' ? 'DB' : w[1]) : w[0];
  return t.length <= 11 ? t : w[0].slice(0, 2).toUpperCase();
}
function logo(a, cls) {
  const f = !a.idx && D().firma?.({name: a.bw}, cls);
  if (f) return f;
  const t = kurzLogo(a);
  return `<span class="logo mono kvg ${cls}${t.length > 7 ? ' lang' : ''}" style="--h:${hue(a.bw)}" aria-hidden="true">${esc(t)}</span>`;
}

/* ---------- Werte ---------- */
const heute = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()); };
const tage = iso => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(iso || ''); return m ? Math.round((Date.UTC(+m[1], +m[2] - 1, +m[3]) - heute()) / 864e5) : null; };
const monatKurz = iso => { const m = /^(\d{4})-(\d\d)/.exec(iso || ''); return m ? MON[+m[2] - 1] + ' ' + m[1] : ''; };
const datumLang = iso => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(iso || ''); return m ? `${+m[3]}. ${MONATE[+m[2] - 1]} ${m[1]}` : ''; };
function restText(d) {
  if (!ok(d)) return '';
  if (d < 45) return `noch ${d} ${d === 1 ? 'Tag' : 'Tage'}`;
  const m = Math.round(d / 30.44);
  if (m < 24) return `noch ${m} Monate`;
  const j = Math.round(m / 6) / 2;
  return `noch ${nf(1, 0).format(j)} Jahre`;
}
/* Risiko: nach dem Puffer bis zur Schwelle; ein sehr hoher Zins hebt die Stufe an, weil er stark schwankende Basiswerte anzeigt */
const STUFE = [['niedrig', 'r1'], ['mittel', 'r2'], ['erhöht', 'r3'], ['hoch', 'r4'], ['sehr hoch', 'r5']];
function stufe(a) {
  if (!ok(a.puffer)) return null;
  const p = a.puffer >= 40 ? 0 : a.puffer >= 25 ? 1 : a.puffer >= 15 ? 2 : a.puffer >= 5 ? 3 : 4;
  const k = a.kup >= 20 ? 3 : a.kup >= 12 ? 2 : a.kup >= 8 ? 1 : 0;
  return Math.max(p, k);
}
const risiko = a => { const s = stufe(a); return s == null ? [null, 'unbekannt', 'r0'] : [s, ...STUFE[s]]; };
const einheit = a => a.idx ? 'Pkt.' : a.whg === 'EUR' ? '€' : a.whg === 'USD' ? '$' : a.whg || '';
const preis = (a, v) => ok(v) ? zahl(v, v >= 1000 ? 0 : 2) + NB + einheit(a) : '–';
const schwelle = a => ok(a.barr) ? a.barr : a.strike;

const S = {liste: [], stand: '', quelle: '', da: false, fehler: '', q: '', puffer: 0, art: '', em: '', lz: '', sort: 'rang', betrag: 10000, offen: new Set(), gebaut: false, zeigen: 40};
try {
  const x = JSON.parse(localStorage.getItem(SKEY) || 'null');
  if (x && typeof x === 'object') for (const k of ['puffer', 'art', 'em', 'lz', 'sort']) if (k in x) S[k] = x[k];
  if (x && ok(x.betrag) && x.betrag > 0 && x.betrag <= 1e7) S.betrag = x.betrag;
} catch {}
const speichern = () => { try { localStorage.setItem(SKEY, JSON.stringify({puffer: S.puffer, art: S.art, em: S.em, lz: S.lz, sort: S.sort, betrag: S.betrag})); } catch {} };
(window.anlageGeld ||= {}).aabetrag = {max: 1e6, chips: [5e3, 1e4, 25e3, 5e4, 1e5]};
const eur2 = v => zahl(v, 2) + NB + '€';
const eur0 = v => zahl(v, 0) + NB + '€';

/* ---------- Oberfläche ---------- */
const PUFFER = [[0, 'Alle'], [10, 'ab 10 %'], [20, 'ab 20 %'], [30, 'ab 30 %'], [40, 'ab 40 %']];
const LZ = [['', 'Alle Laufzeiten'], ['6', 'bis 6 Monate'], ['12', 'bis 1 Jahr'], ['24', 'bis 2 Jahre'], ['99', 'über 2 Jahre']];
const SORT = [['rang', 'Meistgehandelt'], ['kup', 'Höchster Zins'], ['puffer', 'Größter Puffer'], ['kurz', 'Kürzeste Laufzeit'], ['lang', 'Längste Laufzeit']];
function bauen() {
  const el = $('aa-inhalt');
  if (!el || S.gebaut) return;
  S.gebaut = true;
  el.innerHTML = `
  <section class="wrap" aria-label="Kurz erklärt">
    <ul class="aakurz">
      <li><b>Fester Zins</b><span>Den Zins bekommst du in jedem Fall, auch wenn die Aktie fällt.</span></li>
      <li><b>Die Schwelle entscheidet</b><span>Liegt der Basiswert am Bewertungstag über der Schwelle, gibt es 100 % zurück. Darunter bekommst du Aktien oder deren Gegenwert.</span></li>
      <li><b>Puffer</b><span>So weit darf der Basiswert noch fallen, bis er die Schwelle erreicht. Je größer, desto sicherer.</span></li>
    </ul>
  </section>
  <section class="wrap sec aasec" aria-labelledby="aalh">
    <div class="lhead"><h2 id="aalh">Alle Aktienanleihen</h2></div>
    <div class="filter">
      <div class="ctl"><label for="aaq">Suchen</label><input type="search" id="aaq" placeholder="Basiswert, Emittent, ISIN oder WKN" autocomplete="off" spellcheck="false" enterkeyhint="search"></div>
      <fieldset class="ctl"><legend>Puffer bis zur Schwelle</legend>
        <div class="seg" id="aapuffer">${PUFFER.map(([v, t]) => `<input type="radio" name="aapuffer" id="ap-${v}" value="${v}"${v === S.puffer ? ' checked' : ''}><label for="ap-${v}">${esc(t)}</label>`).join('')}</div>
      </fieldset>
      <div class="fgrid">
        <div class="ctl"><label for="aabetrag">Dein Anlagebetrag</label><div class="unit"><input type="text" id="aabetrag" inputmode="numeric" autocomplete="off" value="${esc(nf(0).format(S.betrag))}"><span>€</span></div></div>
        <div class="ctl"><label for="aaart">Basiswert</label><select id="aaart"><option value="">Aktien und Indizes</option><option value="aktie"${S.art === 'aktie' ? ' selected' : ''}>Nur Aktien</option><option value="index"${S.art === 'index' ? ' selected' : ''}>Nur Indizes</option></select></div>
        <div class="ctl"><label for="aaem">Emittent</label><select id="aaem"><option value="">Alle Emittenten</option></select></div>
        <div class="ctl"><label for="aalz">Laufzeit</label><select id="aalz">${LZ.map(([v, t]) => `<option value="${v}"${v === S.lz ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
        <div class="ctl"><label for="aasort">Sortieren nach</label><select id="aasort">${SORT.map(([v, t]) => `<option value="${v}"${v === S.sort ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></div>
      </div>
    </div>
    <p class="fcount" id="aacount" aria-live="polite"></p>
    <ol class="bsl aal" id="aal"><li class="leer">Aktienanleihen werden geladen …</li></ol>
    <div class="mehr"><button type="button" class="pill ghost" id="aamehr" hidden>Weitere anzeigen</button></div>
  </section>
  <section class="wrap sec" aria-labelledby="aawh">
    <h2 id="aawh">Worauf du achten solltest</h2>
    <ol class="bsweg aaweg">
      <li><b>Zins und Risiko gehören zusammen</b><p>Ein hoher Zins heißt fast immer: Der Markt hält einen Kurssturz unter die Schwelle für wahrscheinlicher. Vergleiche deshalb immer den Puffer mit.</p></li>
      <li><b>Basispreis oder Barriere</b><p>Bei der klassischen Aktienanleihe ist die Schwelle der Basispreis. Bei „Protect“-Papieren gibt es zusätzlich eine tiefere Barriere; erst darunter wird in Aktien zurückgezahlt, dann aber gerechnet ab dem Basispreis.</p></li>
      <li><b>Emittentenrisiko</b><p>Aktienanleihen sind Schuldverschreibungen der Bank. Geht sie pleite, kann das Geld verloren sein. Eine Einlagensicherung wie beim Tagesgeld gibt es nicht.</p></li>
    </ol>
  </section>`;
  $('aaq').value = S.q;
  let t = 0;
  $('aaq').addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { S.q = e.target.value; S.zeigen = 40; liste(); }, 120); });
  $('aapuffer').addEventListener('change', e => { S.puffer = +e.target.value; S.zeigen = 40; speichern(); liste(); });
  $('aaart').addEventListener('change', e => { S.art = e.target.value; S.zeigen = 40; speichern(); liste(); });
  $('aaem').addEventListener('change', e => { S.em = e.target.value; S.zeigen = 40; speichern(); liste(); });
  $('aalz').addEventListener('change', e => { S.lz = e.target.value; S.zeigen = 40; speichern(); liste(); });
  $('aasort').addEventListener('change', e => { S.sort = e.target.value; speichern(); liste(); });
  let bt = 0;
  $('aabetrag').addEventListener('input', e => {
    const v = Number(String(e.target.value).replace(/\./g, '').replace(',', '.').replace(/[^\d.]/g, ''));
    if (!(v > 0 && v <= 1e7)) return;
    clearTimeout(bt); bt = setTimeout(() => { S.betrag = v; speichern(); liste(); }, 160);
  });
  $('aabetrag').addEventListener('focusout', e => { e.target.value = nf(0).format(S.betrag); });
  $('aamehr').addEventListener('click', () => { S.zeigen += 40; liste(); });
  $('aal').addEventListener('click', e => {
    const b = e.target.closest('button.bsk');
    if (!b) return;
    const id = b.dataset.id, auf = !S.offen.has(id);
    if (auf) S.offen.add(id); else S.offen.delete(id);
    b.closest('li').classList.toggle('auf', auf);
    b.setAttribute('aria-expanded', String(auf));
    const d = $('aad-' + id);
    if (d) d.hidden = !auf;
  });
}
function emListe() {
  const sel = $('aaem');
  if (!sel) return;
  const L = [...new Set(S.liste.map(a => a.em))].sort((a, b) => a.localeCompare(b, 'de'));
  if (S.em && !L.includes(S.em)) S.em = '';
  sel.innerHTML = '<option value="">Alle Emittenten</option>' + L.map(x => `<option${x === S.em ? ' selected' : ''}>${esc(x)}</option>`).join('');
}
function passt(a, f = S) {
  if (f.puffer && !(a.puffer >= f.puffer)) return false;
  if (f.art === 'aktie' && a.idx) return false;
  if (f.art === 'index' && !a.idx) return false;
  if (f.em && a.em !== f.em) return false;
  if (f.lz) { const m = a.tage / 30.44, g = +f.lz; if (g === 99 ? m <= 24 : m > g) return false; }
  if (f.q) { const t = norm(f.q).split(' ').filter(Boolean); if (!t.every(w => a.such.includes(w))) return false; }
  return true;
}
function sortiere(L) {
  const f = {
    rang: (a, b) => a.rang - b.rang,
    kup: (a, b) => b.kup - a.kup || b.puffer - a.puffer,
    puffer: (a, b) => (b.puffer ?? -999) - (a.puffer ?? -999) || b.kup - a.kup,
    kurz: (a, b) => a.tage - b.tage || b.kup - a.kup,
    lang: (a, b) => b.tage - a.tage || b.kup - a.kup,
  }[S.sort] || (() => 0);
  return L.sort(f);
}
const fk = (cls, b, s) => `<span class="fk ${cls}"><b>${b}</b><span>${s}</span></span>`;
// über der Schwelle: Abstand in % vom Kurs; darunter: wie weit der Kurs unter der Schwelle liegt, in % der Schwelle
const pufferWert = a => !ok(a.puffer) ? null : a.puffer >= 0 || !ok(a.kurs) ? a.puffer : (a.kurs - schwelle(a)) / schwelle(a) * 100;
function pufferText(a) {
  const p = pufferWert(a);
  return ok(p) ? zahl(p, 1) + NB + '%' : '–';
}
function zeile(a) {
  const id = a.isin, auf = S.offen.has(id), [, rt, rk] = risiko(a);
  const sub = [a.em, monatKurz(a.fael) ? 'bis ' + monatKurz(a.fael) : ''].filter(Boolean).join(' · ');
  const k1 = fk('k1', esc(pz(a.kup)), 'Zins im Jahr');
  const k2 = fk('k2', esc(preis(a, schwelle(a))), ok(a.barr) ? 'Barriere' : 'Basispreis');
  const k3 = `<span class="fk k3"><b class="${rk}">${esc(pufferText(a))}</b><span>Puffer, Risiko ${esc(rt)}</span></span>`;
  const k4 = fk('k4', esc(monatKurz(a.fael)), esc(restText(a.tage)));
  return `<li class="bsr${auf ? ' auf' : ''}" id="aar-${esc(id)}"><button type="button" class="bsk" data-id="${esc(id)}" aria-expanded="${auf}" aria-controls="aad-${esc(id)}">${logo(a, 'lg-row')}`
    + `<span class="bsm"><b>${esc(a.name)}</b><small>${esc(sub)}</small></span><span class="bsz">${k1}${k2}${k3}${k4}</span>`
    + `<svg class="bsch" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7.5 5 5 5-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`
    + `<div class="bsd" id="aad-${esc(id)}"${auf ? '' : ' hidden'}>${details(a)}</div></li>`;
}
const zeilen = rows => rows.filter(([, v]) => v != null && v !== '').map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('');
// Briefkurs und Rendite vom letzten Handelstag, wenn die Quelle gerade (z. B. am Wochenende) keine zeigt
function kursStand(a) {
  const d = typeof a.qStand === 'string' ? new Date(a.qStand) : null;
  return d && !isNaN(d) ? ' (Stand ' + d.toLocaleDateString('de-DE', {day: 'numeric', month: 'numeric', timeZone: 'Europe/Berlin'}) + ')' : '';
}
function details(a) {
  const [, rt] = risiko(a), s = schwelle(a);
  const daten = [
    ['ISIN / WKN', a.isin + (a.wkn ? ' / ' + a.wkn : '')],
    ['Emittent', a.em],
    ['Basiswert', a.name + (a.idx ? ' (Index)' : '')],
    ['Kurs des Basiswerts', ok(a.kurs) ? 'ca. ' + preis(a, a.kurs) : '–'],
    ['Basispreis', preis(a, a.strike)],
    ok(a.barr) ? ['Barriere', preis(a, a.barr) + ` (${nf(0).format(a.barr / a.strike * 100)} % des Basispreises)`] : null,
    ['Zins (Kupon)', pz(a.kup) + ' im Jahr'],
    ['Bewertungstag', datumLang(a.fael) + (ok(a.tage) ? ', ' + restText(a.tage) : '')],
    ok(a.brief) ? ['Kaufkurs (Brief)', pz(a.brief) + kursStand(a)] : null,
    ok(a.rend) ? ['Rendite bis zum Ende', 'höchstens ' + pz(a.rend) + ' im Jahr' + kursStand(a)] : null,
    ok(a.vol) ? ['Handelsvolumen', nf(0).format(a.vol)] : null,
  ].filter(Boolean);
  // Beispiel: Was passiert am Bewertungstag?
  const unten = ok(a.barr) ? a.barr * 0.95 : a.strike * 0.9;
  const wert = Math.max(0, Math.min(100, unten / a.strike * 100));
  let ende = `Liegt ${a.name} am ${datumLang(a.fael)} über ${preis(a, s)}, bekommst du 100 % zurück, dazu ${pz(a.kup)} Zins pro Jahr. `;
  ende += ok(a.barr)
    ? `Liegt der Kurs darunter, bekommst du Aktien oder Geld im Wert des Kurses, gerechnet ab dem Basispreis von ${preis(a, a.strike)}: bei ${preis(a, unten)} wären das nur noch rund ${nf(0).format(wert)} %. Die Zinsen bekommst du trotzdem.`
    : `Liegt der Kurs darunter, bekommst du Aktien oder Geld im Wert des Kurses: bei ${preis(a, unten)}, also 10 % unter dem Basispreis, rund ${nf(0).format(wert)} %. Die Zinsen bekommst du trotzdem.`;
  const lage = !ok(a.puffer) ? '' : a.puffer >= 0
    ? `Der Basiswert steht gerade ${zahl(a.puffer, 1)} % über der Schwelle (Risiko ${rt}).`
    : `Der Basiswert steht gerade ${zahl(-pufferWert(a), 1)} % unter der Schwelle (Risiko ${rt}). Bleibt es dabei, gibt es am Ende Aktien statt 100 %.`;
  const links = [
    a.kid ? `<a href="${esc(a.kid)}" target="_blank" rel="noopener">Basisinformationsblatt (PDF) ↗</a>` : '',
    `<a href="https://www.comdirect.de/inf/zertifikate/${esc(a.isin)}" target="_blank" rel="noopener">Aktueller Kurs bei comdirect ↗</a>`,
  ].filter(Boolean).join('');
  // Ertrag im besten Fall (Rückzahlung zu 100 %): mit der Rendite zum Briefkurs, sonst mit dem Zins bei Kauf zu 100 %
  const T = Math.max(0, a.tage || 0), satz = ok(a.rend) ? a.rend : a.kup;
  const ertrag = ok(satz) ? S.betrag * satz / 100 * T / 365 : null;
  const mein = ok(ertrag) ? `<p class="aatx aaerg">Mit ${esc(eur0(S.betrag))} bekommst du im besten Fall <b>${esc(eur2(ertrag))}</b> Ertrag bis ${esc(monatKurz(a.fael))}${ok(a.rend) ? ` (${esc(pz(a.rend))} im Jahr zum Kaufkurs)` : ''}.</p>` : '';
  const stx = ok(ertrag) && window.anlageSteuer ? window.anlageSteuer.markup('stx-aa-' + a.isin, {ertrag: Math.round(ertrag * 100) / 100, was: 'Ertrag', wann: 'bis ' + monatKurz(a.fael),
    hinweis: 'Gerechnet für den besten Fall: Zins und Kursgewinn sind Kapitalerträge. Wird in Aktien zurückgezahlt, übernehmen die Aktien in der Regel den Kaufpreis der Anleihe; der Verlust zählt steuerlich erst beim Verkauf der Aktien. ' + window.anlageSteuer.AKTIENVERLUST.text}) : '';
  return `<div class="bsg"><div class="bsb"><h4>Das Papier</h4><dl>${zeilen(daten)}</dl></div>`
    + `<div class="bsb"><h4>Was am Ende passiert</h4><p class="aatx">${esc(ende)}</p>${lage ? `<p class="aatx">${esc(lage)}</p>` : ''}${mein}<p class="aalinks">${links}${merk(a)}</p></div></div>`
    + stx
    + `<ul class="bsn"><li>Der Zins ist auf den Nennwert bezogen. Kaufst du über oder unter 100 %, ändert sich deine Rendite. Kosten der Bank sind nicht eingerechnet.</li></ul>`;
}
// „Zu meinen Anlagen“ (meine.js): der Wert von heute kommt aus dem Briefkurs in aktienanleihen/liste
function merk(a) {
  const M = window.anlageMeine;
  return M ? M.merkKnopf({art: 'aktienanleihe', key: 'aa:' + a.isin, name: a.name + (ok(a.kup) ? ' ' + pz(a.kup) : ''), anbieter: a.em || '', isin: a.isin,
    kupon: ok(a.kup) ? a.kup : null, ende: String(a.fael || '').slice(0, 10), kurs: ok(a.brief) ? a.brief : null, betrag: ok(S.betrag) && S.betrag > 0 ? S.betrag : null, route: '#aktienanleihen'}) : '';
}
function liste() {
  bauen();
  const ul = $('aal');
  if (!ul) return;
  stand();
  if (!S.liste.length) {
    ul.innerHTML = `<li class="leer">${esc(S.fehler || 'Aktienanleihen werden geladen …')}</li>`;
    $('aacount').textContent = ''; $('aamehr').hidden = true;
    return;
  }
  const L = sortiere(S.liste.filter(a => passt(a)));
  ul.innerHTML = L.length ? L.slice(0, S.zeigen).map(zeile).join('') : '<li class="leer">Keine Aktienanleihe passt zu dieser Auswahl.</li>';
  $('aacount').textContent = L.length ? `${L.length} ${L.length === 1 ? 'Aktienanleihe' : 'Aktienanleihen'}` : '';
  $('aamehr').hidden = L.length <= S.zeigen;
}
function stand() {
  const el = $('aastand');
  if (!el) return;
  if (!S.liste.length) { el.textContent = S.fehler || 'Aktienanleihen werden geladen …'; return; }
  const d = new Date(S.stand);
  const zeit = isNaN(d) ? '' : `Stand ${d.toLocaleDateString('de-DE', {day: 'numeric', month: 'long', year: 'numeric'})}, ${d.toLocaleTimeString('de-DE', {hour: '2-digit', minute: '2-digit'})} Uhr`;
  el.textContent = [`Die ${S.liste.length} meistgehandelten Aktienanleihen bei comdirect`, zeit].filter(Boolean).join(' · ');
}
function kachel() {
  const z = $('t-aa-zins'), t = $('t-aa-live');
  const best = S.liste.filter(a => stufe(a) <= 1 && a.tage >= 180).sort((a, b) => b.kup - a.kup)[0];
  if (z) z.innerHTML = best ? `${esc(nf(2).format(best.kup))}<small>%</small>` : '';
  if (t) t.textContent = best ? `Höchster Zins bei niedrigem oder mittlerem Risiko: ${best.name}` : '';
}

/* ---------- Für Startseite und Suche ---------- */
function beste(e, betrag, n = 3) {
  if (!S.liste.length) return S.da ? [] : null;
  const J = DAUER_J[e?.dauer] || 2, min = e?.risiko >= 4 ? 20 : 30, max = e?.risiko >= 4 ? 2 : 1;
  const L = S.liste.filter(a => a.puffer >= min && stufe(a) <= max && a.tage >= 180 && a.tage <= J * 366).sort((a, b) => b.kup - a.kup);
  const out = [], seen = new Set();
  for (const a of L) { if (seen.has(a.bw)) continue; seen.add(a.bw); out.push(a); if (out.length >= n) break; }
  return out;
}
function zeileStart(a) {
  return `<li><a href="#aktienanleihen" data-aa="${esc(a.isin)}">${logo(a, 'lg-opt')}`
    + `<span class="pn"><b>${esc(a.name)}</b><small>${esc([a.em, 'Puffer ' + pufferText(a), 'bis ' + monatKurz(a.fael)].join(' · '))}</small></span>`
    + `<span class="pw">${esc(pz(a.kup))}<small>Zins im Jahr</small></span></a></li>`;
}
function zeige(isin) {
  bauen();
  const a = S.liste.find(x => x.isin === isin);
  if (a) {
    if (!passt(a)) {
      S.q = ''; S.puffer = 0; S.art = ''; S.em = ''; S.lz = '';
      $('aaq').value = ''; $('ap-0').checked = true; $('aaart').value = ''; $('aaem').value = ''; $('aalz').value = '';
      speichern();
    }
    S.offen.add(isin);
    const L = sortiere(S.liste.filter(x => passt(x)));
    const i = L.indexOf(a);
    if (i >= S.zeigen) S.zeigen = i + 1;
  }
  liste();
  const hin = () => requestAnimationFrame(() => {
    const li = $('aar-' + isin);
    if (!li) return;
    li.scrollIntoView({block: 'start'});
    li.querySelector('button')?.focus({preventScroll: true});
  });
  if (window.anlageZiel?.v === 'aa') hin();
  else { addEventListener('ansicht', hin, {once: true}); location.hash = 'aktienanleihen'; }
}
function suche(tok, q) {
  const start = (s, w) => s.startsWith(w) || s.includes(' ' + w);
  const T = [];
  for (const a of S.liste) {
    if (!tok.every(w => a.such.includes(w))) continue;
    const exakt = tok.length === 1 && (norm(a.isin) === tok[0] || norm(a.wkn) === tok[0]);
    T.push([(exakt ? 1e4 : 0) + (start(norm(a.name), tok[0]) ? 100 : 0) - a.rang / 1000, a]);
  }
  if (!T.length) return [];
  T.sort((x, y) => y[0] - x[0]);
  const items = T.slice(0, 4).map(([, a]) => ({
    html: `${logo(a, 'lg-opt')}<span class="ot"><span class="sr">Aktienanleihe: </span><b>${esc(a.name)}</b><small>${esc(['Aktienanleihe', a.em, 'bis ' + monatKurz(a.fael)].join(' · '))}</small></span><span class="ow">${esc(pz(a.kup))}<small>Zins</small></span>`,
    p: {key: 'aa:' + a.isin, name: `${a.name} ${pz(a.kup)}`}, go: () => zeige(a.isin)}));
  if (T.length > 4) items.push({mehr: true, html: `Alle ${T.length} Aktienanleihen zu „${esc(String(q).trim())}“ ›`, go: () => {
    bauen(); S.q = String(q).trim(); S.puffer = 0; S.art = ''; S.em = ''; S.lz = ''; S.zeigen = 40;
    $('aaq').value = S.q; $('ap-0').checked = true; $('aaart').value = ''; $('aaem').value = ''; $('aalz').value = '';
    speichern(); liste(); location.hash = 'aktienanleihen';
  }});
  return items;
}
/* ---------- Fakten für den Vergleich über alle Anlagearten (vergleich.js) ---------- */
// undefined: lädt noch, null: gibt es nicht mehr
function vglFakten(isin, {A}) {
  const V = window.anlageVergleich, a = S.liste.find(x => x.isin === isin);
  if (!a) return S.da ? null : undefined;
  const satz = ok(a.rend) ? a.rend : a.kup, s = preis(a, schwelle(a)), am = datumLang(a.fael), rt = risiko(a)[1], pw = pufferWert(a), av = window.anlageSteuer.AKTIENVERLUST;
  const name = `${a.name} ${pz(a.kup)}`;
  return {
    name: V.kuerze(name, 120), kurz: V.kuerze(name, 60), art: V.kuerze(`Aktienanleihe · ${a.em} · bis ${monatKurz(a.fael)}`, 70), logo: cls => logo(a, cls),
    zeig: () => zeige(isin),
    zahl: {v: pz(a.kup), t: 'Zins im Jahr'},
    ertrag: {summe: A * satz / 100 * a.tage / 365, jahre: a.tage / 365, art: 'max', wie: `${pz(satz)} im Jahr, wenn der Kurs am Ende über ${s} liegt`, steuer: {}},
    warum: '',
    warn: [ok(pw) && pw < 0 ? `Der Basiswert steht gerade ${zahl(-pw, 1)}${NB}% unter der Schwelle. Bleibt es dabei, bekommst du am Ende weniger als 100${NB}% zurück.` : ''].filter(Boolean),
    fragen: {
      zusage: ['Nur der Zins', `Den Zins von ${pz(a.kup)} im Jahr bekommst du auch dann, wenn der Basiswert fällt. Die Rückzahlung hängt vom Kurs ab: Liegt ${a.name} am ${am} über ${s}, gibt es 100${NB}% zurück. Sonst bekommst du Aktien oder Geld im Wert des Kurses, also weniger.`],
      sicher: ['Kursrisiko und Risiko der Bank', (ok(pw) && pw >= 0 ? `Bis zur Schwelle darf der Kurs noch ${pufferText(a)} fallen (Risiko ${rt}). ` : 'Der Kurs steht unter der Schwelle. ') + `Liegt er am Ende darunter, kannst du viel Geld verlieren. Aktienanleihen sind Schuldverschreibungen der Bank: Geht ${a.em} pleite, kann das Geld verloren sein. Eine Einlagensicherung wie beim Tagesgeld gibt es nicht.`],
      frei: [`Im ${monatKurz(a.fael)}, vorher zum Tageskurs`, `Der ${am} ist der Bewertungstag, kurz danach bekommst du Geld oder Aktien. Vorher kannst du an der Börse verkaufen. Der Kurs kann dann deutlich unter deinem Kaufpreis liegen.`],
      kosten: ['Im Preis enthalten, dazu Ordergebühr', `Die Kosten der Bank stecken im Kaufkurs; wie hoch sie sind, steht im Basisinformationsblatt. Ordergebühren und Depotkosten hängen von deiner Bank ab und sind nicht eingerechnet.`],
      steuer: ['Abgeltungsteuer auf Zins und Kursgewinn', `Zins und Kursgewinn sind Kapitalerträge. Bekommst du Aktien, zählt ein Verlust erst, wenn du sie verkaufst. ${av.text}`, av.quelle],
    },
    daten: [['ISIN', a.isin], ['Emittent', a.em], ['Basiswert', a.name + (a.idx ? ' (Index)' : '')], ['Kurs des Basiswerts', ok(a.kurs) ? 'ca. ' + preis(a, a.kurs) : ''], ['Basispreis', preis(a, a.strike)],
      ['Barriere', ok(a.barr) ? preis(a, a.barr) : ''], ['Bewertungstag', am]].filter(z => z[1]).map(([k, v]) => [k, V.kuerze(v, 200)]),
  };
}
Object.assign(D(), {aaBeste: beste, aaZeile: zeileStart, aaZeige: zeige, aaSuche: suche, aaVgl: vglFakten});

/* ---------- Datenbank ---------- */
function aufbereiten(x) {
  if (!x || typeof x.isin !== 'string' || !/^[A-Z]{2}[A-Z0-9]{9}\d$/.test(x.isin) || typeof x.bw !== 'string' || typeof x.em !== 'string'
    || !ok(x.kup) || !ok(x.strike) || typeof x.fael !== 'string') return null;
  const a = {...x, name: bwName(x.bw), tage: tage(x.fael), rang: ok(x.rang) ? x.rang : 999, wkn: typeof x.wkn === 'string' ? x.wkn : ''};
  if (!(a.tage > 0)) return null;
  if (typeof a.kid === 'string' && !/^https:\/\//.test(a.kid)) delete a.kid;
  a.such = norm([a.name, a.bw, a.em, a.isin, a.wkn, 'aktienanleihe aktienanleihen', a.idx ? 'index' : 'aktie'].join(' '));
  return a;
}
async function verbinde() {
  const C = window.claude;
  if (!C?.use) { S.fehler = 'Die Aktienanleihen können hier nicht geladen werden.'; liste(); return; }
  const timer = setTimeout(() => { if (!S.da && !S.liste.length) { S.fehler = 'Die Aktienanleihen antworten gerade nicht. Bitte später noch einmal öffnen.'; liste(); } }, 10000);
  let db = null;
  try { db = await C.use('db'); } catch {}
  if (!db) { clearTimeout(timer); S.fehler = 'Die Aktienanleihen können hier gerade nicht geladen werden.'; liste(); return; }
  db.collection('aktienanleihen').onSnapshot(snap => {
    let doc = null;
    for (const d of snap.docs) if (d.id === 'liste') doc = d.data();
    const items = Array.isArray(doc?.items) ? doc.items.map(aufbereiten).filter(Boolean) : [];
    S.liste = items; S.stand = typeof doc?.stand === 'string' ? doc.stand : ''; S.quelle = doc?.quelle || '';
    if (!snap.metadata?.fromCache) { S.da = true; clearTimeout(timer); }
    S.fehler = items.length ? '' : (S.da ? 'Gerade sind keine Aktienanleihen gespeichert.' : '');
    emListe(); liste(); kachel();
    document.dispatchEvent(new CustomEvent('anlage-daten', {detail: 'aa'}));
  }, () => { clearTimeout(timer); S.fehler = 'Die Aktienanleihen konnten nicht geladen werden.'; liste(); });
}
addEventListener('ansicht', e => { if (e.detail?.v === 'aa') liste(); });
if (window.anlageZiel?.v === 'aa') liste();
verbinde();
})();
