/* Anlage-Vergleich: Vergleich über alle Anlagearten.

   Teil 1: Eine gemeinsame Liste mit höchstens fünf Anlagen (localStorage anlageVergleich) für den Knopf „Vergleichen“
   (button[data-vgl], von knopf(), in allen Detailansichten), die Häkchen der Fondsliste, den Balken unten und die Zahl in
   der Seitenleiste. Ein Eintrag ist {key, name, f}: Der Anfang der Kennung nennt den Bereich
   (tg, fg, bs, fd, ak, an, aa, em, kr), f ist die Farbe 0 bis 4 und bleibt, wenn andere Einträge gehen.

   Teil 2: Die Seite #vergleich mit Suche, Karten, „Was bringt es?“ in Euro, Fragen und Eckdaten. Was sie zeigt, liefert jeder
   Bereich selbst: window.anlage.tgVgl, fgVgl, bsvVgl, fdVgl, akVgl, anVgl, aaVgl, emVgl, krVgl, je (Kennung ohne Kürzel, {A: Betrag, J: Jahre,
   p: angenommene Wertentwicklung in % im Jahr, sie gilt ab mehr als 10 Jahren für alles mit Kurs: So weit reicht kein Rückblick}).
   Antwort: undefined, solange Daten laden; null, wenn es das Produkt nicht mehr gibt; sonst
     name, kurz, art          Texte für Karte und Zeilen
     logo(cls), zeig()        HTML des Logos; öffnet das Produkt in seinem Bereich
     zahl {v, t}              die wichtigste Zahl und was sie bedeutet
     ertrag {summe, jahre, art, wie, steuer} oder null, dann steht in warum der Grund
                              art: 'fest' zugesagt, 'offen' veränderlich, 'max' höchstens, 'rueck' Rückblick, 'annahme' mit p gerechnet; steuer: Angaben für steuer.js
     warn [Text, …]           worauf man achten muss
     fragen {zusage, sicher, frei, kosten, steuer}   je [kurz, Erklärung, Quelle? [Name, Adresse]]
     daten [[Name, Wert], …]  Eckdaten
   Die Seite reiht nicht und empfiehlt nichts: Die Reihenfolge ist die der Auswahl. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const LKEY = 'anlageVergleich', ALT = 'fondsVergleich', MAX = 5;
const KENNUNG = /^(?:(?:tg|fg|bs|av|vs):[A-Za-z0-9][A-Za-z0-9:._-]{0,80}|(?:fd|ak|an|aa|em|kr):[A-Z]{2}[A-Z0-9]{9}\d|em:phys-[a-z]{4,12}|kr:coin-[a-z]{2,8})$/;

/* ---------- Gemeinsame Liste ---------- */
const freieFarbe = E => [0, 1, 2, 3, 4].find(f => !E.some(e => e.f === f));
// Der Speicher im Browser kann alles enthalten: nur bekannte Kennungen, jede einmal, jede Farbe einmal
function sauber(x) {
  const out = [];
  for (const e of Array.isArray(x) ? x : []) {
    const key = typeof e?.key === 'string' ? e.key : '';
    if (out.length >= MAX || !KENNUNG.test(key) || out.some(y => y.key === key)) continue;
    const name = typeof e.name === 'string' ? e.name.trim().slice(0, 120) : '';
    out.push({key, name: name || key.slice(key.indexOf(':') + 1), f: Number.isInteger(e.f) && e.f >= 0 && e.f < MAX && !out.some(y => y.f === e.f) ? e.f : -1});
  }
  for (const e of out) if (e.f < 0) e.f = freieFarbe(out);
  return out;
}
const json = s => { try { return JSON.parse(s); } catch { return null; } };
function lesen() {
  let neu = null, alt = null;
  try { neu = localStorage.getItem(LKEY); alt = localStorage.getItem(ALT); } catch {}
  if (neu !== null) return sauber(json(neu));
  const F = json(alt);  // frühere Auswahl, als es den Vergleich nur für Fonds gab
  return sauber((Array.isArray(F) ? F : []).map(isin => ({key: 'fd:' + isin})));
}
function schreiben() { try { localStorage.setItem(LKEY, JSON.stringify(L)); localStorage.removeItem(ALT); } catch {} }
let L = lesen();
let frisch = false;  // in diesem Aufruf geändert: Dann begleitet der Balken durch alle Bereiche
const hat = key => L.some(e => e.key === key);
const farbe = key => 's' + ((L.find(e => e.key === key)?.f ?? 0) + 1);
function setzen(p, an) {
  const key = String((typeof p === 'string' ? p : p?.key) || '');
  if (!KENNUNG.test(key)) return false;
  if (hat(key) === an) return true;
  if (an && L.length >= MAX) {
    hinweis('Höchstens fünf Anlagen lassen sich gleichzeitig vergleichen.', {text: 'Zum Vergleich', fn: () => { location.hash = 'vergleich'; }});
    return false;
  }
  L = an ? sauber(L.concat({key, name: p?.name || NAMEN.get(key), f: freieFarbe(L)})) : L.filter(e => e.key !== key);
  geaendert();
  return true;
}
function geaendert(alsBeispiel = false) { frisch = true; S.beispiel = alsBeispiel; schreiben(); zeigen(); }

// kurzer Hinweis unten, verschwindet nach sechs Sekunden (oder ms); aktion {text, fn} ergibt einen Knopf dazu
let hinweisT = 0;
function hinweis(text, aktion, ms = 6000) {
  let t = $('hinweis');
  if (!t) { t = document.createElement('div'); t.id = 'hinweis'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.innerHTML = `<span>${esc(text)}</span>` + (aktion ? `<button type="button">${esc(aktion.text)}</button>` : '');
  if (aktion) t.querySelector('button').onclick = () => { t.hidden = true; aktion.fn(); };
  t.hidden = false;
  clearTimeout(hinweisT);
  hinweisT = setTimeout(() => { t.hidden = true; }, ms);
}

/* ---------- Knopf „Vergleichen“ ---------- */
const NAMEN = new Map();  // Kennung → Name aus dem Bereich, für den Klick auf den Knopf
const IC_WAAGE = '<svg class="mki waage" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.2v11.3M5.2 13.7h5.6M3.2 4.4h9.6"/><path d="M1.2 9.3 3.2 4.6l2 4.7a2.1 2.1 0 0 1-4 0zM10.8 9.3l2-4.7 2 4.7a2.1 2.1 0 0 1-4 0z"/></svg>';
const IC_OK = '<svg class="mki" viewBox="0 0 14 14" aria-hidden="true"><path d="M2.8 7.4 5.6 10l5.6-6"/></svg>';
const inhalt = an => an ? IC_OK + 'Im Vergleich' : IC_WAAGE + 'Vergleichen';
function knopf(p) {
  const key = String(p?.key || '');
  if (!KENNUNG.test(key)) return '';
  NAMEN.set(key, String(p.name || ''));
  if (NAMEN.size > 500) NAMEN.delete(NAMEN.keys().next().value);
  const an = hat(key);
  return `<button type="button" class="vglb" data-vgl="${esc(key)}" aria-pressed="${an}">${inhalt(an)}</button>`;
}
function knoepfe() {
  for (const b of document.querySelectorAll('button[data-vgl]')) {
    const an = hat(b.dataset.vgl);
    if (b.getAttribute('aria-pressed') === String(an)) continue;
    b.setAttribute('aria-pressed', String(an));
    b.innerHTML = inhalt(an);
  }
}
document.addEventListener('click', e => {
  const b = e.target instanceof Element ? e.target.closest('button[data-vgl]') : null;
  if (!b) return;
  e.preventDefault(); e.stopPropagation();
  setzen(b.dataset.vgl, !hat(b.dataset.vgl));
}, true);

/* ---------- Balken unten und Zahl in der Seitenleiste ---------- */
const OHNE_BALKEN = new Set(['start', 'vergleich']);
function balken() {
  const v = window.anlageZiel?.v || 'start', n = L.length;
  $('cmpbar').hidden = !n || OHNE_BALKEN.has(v) || !(frisch || v === 'fonds' || v === 'detail');
  $('cmpn').textContent = n === 1 ? '1 Anlage ausgewählt' : `${n} Anlagen ausgewählt`;
}
function zeigen() {
  document.querySelector('.sbnav a[data-nav="vergleich"] .sbz').textContent = L.length || '';
  balken();
  knoepfe();
  document.dispatchEvent(new CustomEvent('anlage-vergleich'));
}

/* ---------- Alte Links #vergleich-ISIN-ISIN ---------- */
// Die Fonds aus dem Link stehen vorn, was schon da war, bleibt, solange Platz ist. Danach steht nur noch #vergleich in der Adresse,
// sonst kämen entfernte Fonds beim Neuladen zurück.
function ausLink(z) {
  if (z?.v !== 'vergleich' || !z.isins?.length) return;
  const neu = z.isins.map(i => 'fd:' + i);
  L = sauber([...neu.map(key => L.find(e => e.key === key) || {key}), ...L.filter(e => !neu.includes(e.key))]);
  geaendert();
  location.replace(location.href.replace(/#.*$/, '') + '#vergleich');
}

/* ---------- Hilfen für die Fakten der Bereiche (tgVgl, fgVgl, …) ---------- */
const NB = '\u00a0';
// langen Text an einer Wortgrenze kürzen
// Lange Wörter lassen sich trennen: weiches Trennzeichen an der Wortfuge, sonst bricht ein schmaler Kasten sie mitten in der Silbe
const weich = s => esc(s).replace(/([a-zäöüß])(?=[Vv]ersicherung|lebensv|kammer\b|unfähig|praxis\b|Depot\b|Plan\b)|(Conti)(?=nentale)|(Gesundheits)(?=fragen|prüfung)/g, '$&\u00ad');
function kuerze(s, n) {
  const t = String(s ?? '').replace(/[ \t\r\n]+/g, ' ').trim();
  return t.length <= n ? t : t.slice(0, n - 2).replace(/[ \u00a0]+\S*$/, '').replace(/[,;:.]+$/, '') + ' …';
}
const satz = s => { const t = String(s ?? '').trim(); return !t || /[.!?…]$/.test(t) ? t : t + '.'; };
// Einlagensicherung in Worten: aus dem Text der Daten („100.000 Euro gesetzlich (…) + freiwillig: …“) wird {kurz, text, warn}
function schutz(roh, land, rating, A) {
  const s = String(roh || '').trim().replace(/\.+$/, '');
  if (!s) return {kurz: 'Nicht bekannt', text: 'Zur Einlagensicherung steht hier keine Angabe. Frag die Bank danach.', warn: ''};
  if (/Selbsthilfefonds/i.test(s)) return {kurz: 'Keine gesetzliche Einlagensicherung', warn: 'Hier gilt keine gesetzliche Einlagensicherung.',
    text: 'Das Geld ist über den Selbsthilfefonds der Wohnungsgenossenschaften abgesichert. Das ist eine freiwillige Einrichtung der Branche; einen Rechtsanspruch auf Geld daraus gibt es laut ihrem Verband nicht.'};
  if (/keine Einlagensicherung/i.test(s)) return {kurz: 'Keine Einlagensicherung', warn: 'Hier gilt keine Einlagensicherung.',
    text: `Dahinter steht statt der Einlagensicherung einer Bank: ${s.replace(/,?\s*keine Einlagensicherung/i, '')}.`};
  const wo = land ? ` Land der Einlagensicherung: ${land}${rating ? `, S&P-Rating ${rating}` : ''}.` : '';
  const z = (/^[\d.]*\d/.exec(s) || [''])[0];
  if (!z) return {kurz: 'Siehe Angaben der Bank', text: satz(kuerze(s, 400)) + wo, warn: ''};
  const kr = /SEK|Kronen/i.test(s), chf = /CHF|Franken/i.test(s);
  let frei = (/(?:\+\s*freiwillig:|(?:zuzüglich|plus) freiwillige)\s+(.+)$/i.exec(s) || [])[1] || '';
  if (/^keine$/i.test(frei)) frei = '';
  const wer = (/gesetzlich \((.+?)\)(?:\s*\+\s*freiwillig.*)?$/i.exec(s) || [])[1] || '';
  const grenze = z + NB + (kr ? 'Schwedische Kronen' : chf ? 'Schweizer Franken' : '€');
  return {
    kurz: (kr || chf ? 'Bis ' : 'Gesetzlich bis ') + grenze,
    text: satz(`Gesetzlich geschützt sind ${grenze} pro Person und Bank${wer ? `, zuständig: ${wer}` : ''}`)
      + (kr || chf ? ' Wie viel das in Euro ist, hängt vom Wechselkurs ab.' : '') + (frei ? ` Dazu kommt freiwillig: ${satz(frei)}` : '') + wo,
    warn: kr || chf ? (A > 9e4 ? `Dieser Betrag kann über der Grenze von ${z}${NB}${kr ? 'Schwedischen Kronen' : 'Schweizer Franken'} liegen. Der Teil darüber ist gesetzlich nicht geschützt.` : '')
      : A > Number(z.replace(/\./g, '')) ? `Der Teil über ${grenze} ist gesetzlich nicht geschützt${frei ? '; dafür gibt es nur die freiwillige Sicherung' : ''}.` : '',
  };
}

/* ---------- Die Seite „Vergleich“ ---------- */
const D = () => window.anlage || {};
const ST = () => window.anlageSteuer;
const ok = v => typeof v === 'number' && isFinite(v);
const NF = [0, 1, 2].map(d => new Intl.NumberFormat('de-DE', {minimumFractionDigits: d, maximumFractionDigits: d}));
const euro = (v, d = 0) => NF[d].format(Math.abs(v)) + NB + '€';
const plus = (v, d = 0) => { const r = Math.round(v * 10 ** d); return (r > 0 ? '+' : r < 0 ? '−' : '') + euro(v, d); };
// Kürzel → Funktion mit den Fakten, Name der Art, Satz für ein Produkt, das es nicht mehr gibt
const BEREICH = {
  tg: ['tgVgl', 'Tagesgeld', 'Dieses Konto gibt es hier nicht mehr.'],
  fg: ['fgVgl', 'Festgeld', 'Dieses Angebot gibt es hier nicht mehr oder nicht mehr mit dieser Laufzeit.'],
  bs: ['bsvVgl', 'Bausparvertrag', 'Diesen Tarif gibt es hier nicht mehr.'],
  av: ['avVgl', 'Altersvorsorgedepot', 'Dieses Angebot gibt es hier nicht mehr.'],
  vs: ['vsVgl', 'Versicherung', 'Dieses Angebot gibt es hier nicht mehr.'],
  fd: ['fdVgl', 'Fonds', 'Diesen Fonds gibt es hier nicht mehr.'],
  ak: ['akVgl', 'Aktie', 'Diese Aktie steht nicht mehr in den Top Movers. Nur für die Aktien dort haben wir Kurse.'],
  an: ['anVgl', 'Anleihe', 'Diese Anleihe gibt es hier nicht mehr. Vielleicht ist sie schon zurückgezahlt.'],
  aa: ['aaVgl', 'Aktienanleihe', 'Diese Aktienanleihe gibt es hier nicht mehr. Vielleicht ist sie schon fällig.'],
  em: ['emVgl', 'Edelmetall', 'Dieses Produkt gibt es hier nicht mehr.'],
  kr: ['krVgl', 'Kryptowährung', 'Das gibt es hier bei den Kryptowährungen nicht mehr.'],
};
const bereich = key => BEREICH[key.slice(0, key.indexOf(':'))];
const ARTEN = {
  fest: ['fest zugesagt', 'gilt, wenn du bis zum Ende wartest und der Anbieter zahlt'],
  offen: ['kann sich ändern', 'gerechnet mit dem Zins von heute'],
  max: ['höchstens', 'nur wenn es gut ausgeht, sonst weniger oder ein Verlust'],
  rueck: ['Rückblick', 'so war es bisher'],
  annahme: ['Annahme', 'gerechnet mit der Wertentwicklung, die du oben einstellst'],
};

// Betrag, Dauer und ob nach Steuern; feld ist der getippte Betrag, 0 heißt leer
const RKEY = 'anlageVergleichRechnung', DAUERN = [1, 3, 5, 10, 20, 30, 40], PMAX = 12;
const WARTEN = 10000;  // so lange „Wird geladen …“, danach der Hinweis, dass etwas fehlt
const ANFANG = Object.freeze({A: 10000, J: 5, netto: false, p: 6});
const S = {...ANFANG, feld: 0, beispiel: false, seit: new Map(), auf: new Set()};  // seit: Kennung → lädt seit; auf: aufgeklappte Fragen
{
  let r = null;
  try { r = json(localStorage.getItem(RKEY)); } catch {}
  if (ok(r?.A) && r.A > 0) S.A = Math.min(r.A, 1e9);
  if (DAUERN.includes(r?.J)) S.J = r.J;
  S.netto = r?.netto === true;
  if (ok(r?.p) && r.p >= 0 && r.p <= PMAX) S.p = r.p;
  S.feld = S.A;
}
const merken = () => { try { localStorage.setItem(RKEY, JSON.stringify({A: S.A, J: S.J, netto: S.netto, p: S.p})); } catch {} };
const sichtbar = () => window.anlageZiel?.v === 'vergleich';

function fakten(key) {
  const f = D()[bereich(key)[0]];
  try { return f ? f(key.slice(key.indexOf(':') + 1), {A: S.A, J: S.J, p: S.p}) : undefined; }
  catch (e) { console.error('Vergleich', key, e); return undefined; }  // ein einzelner Fehler soll nicht die ganze Seite anhalten
}
// „5 Jahre“, „1,8 Jahre“, „11 Monate“, „20 Tage“; dativ für „in …“
function dauer(j, dativ = false) {
  const x = Math.round(j * 10) / 10, m = Math.round(j * 12), n = dativ ? 'n' : '';
  if (x >= 1) return `${NF[x % 1 ? 1 : 0].format(x)} Jahr${x === 1 ? '' : 'e' + n}`;
  if (m >= 1) return `${m} Monat${m === 1 ? '' : 'e' + n}`;
  const t = Math.max(1, Math.round(j * 365));
  return `${t} Tag${t === 1 ? '' : 'e' + n}`;
}
// Endet das Angebot deutlich früher oder später als die gewählte Dauer?
function laufzeit(key, e) {
  if (e.art !== 'fest' && e.art !== 'max') return '';
  const luft = Math.max(.25, S.J * .1), fg = key.startsWith('fg:');
  if (e.jahre < S.J - luft) return `Läuft ${fg ? '' : 'noch '}${dauer(e.jahre)}. Danach musst du neu anlegen.`;
  if (e.jahre > S.J + luft) return `Läuft ${fg ? '' : 'noch '}${dauer(e.jahre)}, länger als du geplant hast. ${fg ? 'Vorher kommst du meist nicht an dein Geld.' : 'Vorher kannst du nur zum Kurs des Tages verkaufen.'}`;
  return '';
}
// Einträge einer Liste abgleichen und nur Geändertes neu schreiben: Der Fokus und die Logos bleiben, wo sie sind
const geschrieben = new WeakMap();
function abgleichen(ul, E) {
  const da = new Map([...ul.children].map(li => [li.dataset.key, li]));
  let platz = ul.firstElementChild;
  for (const {key, cls, html} of E) {
    let li = da.get(key);
    da.delete(key);
    if (!li) { li = document.createElement('li'); li.dataset.key = key; }
    if (li.className !== cls) li.className = cls;
    if (geschrieben.get(li) !== html) { geschrieben.set(li, html); li.innerHTML = html; }
    if (li === platz) platz = li.nextElementSibling; else ul.insertBefore(li, platz);
  }
  for (const li of da.values()) li.remove();
}

const punkt = r => `<i class="key ${r.c}"></i>`;
function karte(r) {
  const {key} = r.e, [, art, fort] = bereich(key), f = r.f;
  const weg = `<button type="button" class="rnd vweg" data-weg="${esc(key)}" aria-label="${esc(r.name)} aus dem Vergleich entfernen">×</button>`;
  if (!f) {
    const text = f === null ? fort : r.lang ? 'Die Daten konnten gerade nicht geladen werden. Bitte später noch einmal öffnen.' : 'Wird geladen …';
    return {key, cls: `vkarte ${r.c} ${f === null ? 'fort' : r.lang ? 'fehlt' : 'laedt'}`, html: `<div class="vkk"><span class="vks">${weich(art)}</span>${weg}</div><span class="vkn">${weich(r.name)}</span><p class="vkt">${esc(text)}</p>`};
  }
  return {key, cls: 'vkarte ' + r.c, html: `<div class="vkk">${f.logo('lg-vk')}${weg}</div>
    <button type="button" class="vkn" data-zeig="${esc(key)}" title="${esc(f.name)}"><span>${weich(r.name)}</span><span class="vkz" aria-hidden="true">${NB}›</span></button>
    <span class="vks">${weich(f.art)}</span><b class="vkp">${esc(f.zahl.v)}</b><span class="vkpl">${esc(f.zahl.t)}</span>
    <dl class="vkf"><div><dt>Zusage</dt><dd>${esc(f.fragen.zusage[0])}</dd></div><div><dt>Verfügbar</dt><dd>${esc(f.fragen.frei[0])}</dd></div></dl>`};
}

// Ertrag pro Jahr in Euro als Balken mit gemeinsamer Nulllinie. Bei verschieden langen Laufzeiten vergleicht nur der Wert pro Jahr
// fair, die Summe steht mit ihrer eigenen Laufzeit daneben.
function bringt(R) {
  const leer = !(S.feld > 0), st = ST().zustand(), an = S.netto;
  $('vbringt').hidden = !R.length;
  $('vbl').hidden = $('vbfuss').hidden = leer;
  $('vbkopf').textContent = leer ? 'Bitte gib einen Betrag ein.' : `Ertrag aus ${euro(S.A)} pro Jahr, ${an ? 'nach' : 'vor'} Steuern. Darunter steht, was in der ganzen Zeit zusammenkommt.`;
  if (leer || !R.length) return;
  const Z = R.map(r => {
    const e = r.f.ertrag;
    if (!e) return {r};
    const summe = an ? ST().rechne({...e.steuer, ertrag: e.summe}).netto : e.summe;
    return {r, e, summe, pa: summe / e.jahre};
  });
  const P = Z.filter(z => z.e).map(z => z.pa), lo = Math.min(0, ...P), hi = Math.max(0, ...P), spanne = hi - lo || 1;
  const d = P.length && P.every(v => Math.abs(v) < 100) ? 2 : 0, teil = v => (v / spanne * 100).toFixed(2) + '%';
  $('vbl').style.setProperty('--z', teil(-lo));
  abgleichen($('vbl'), Z.map(({r, e, summe, pa}) => ({key: r.e.key, cls: r.c, html: `<span class="vdn">${punkt(r)}<span>${weich(r.name)}${e ? `<small>${ARTEN[e.art][0]}</small>` : ''}</span></span>`
    + (e ? `<span class="vdt nl" aria-hidden="true"><i data-art="${e.art}" class="${pa < 0 ? 'minus' : ''}" style="left:${teil(Math.min(0, pa) - lo)};width:${teil(Math.abs(pa))}"></i></span>
      <span class="vdv"><b${pa < 0 ? ' class="down"' : ''}>${esc(plus(pa, d))}</b><small>zusammen${NB}${esc(plus(summe, d).replace('+', ''))} in${NB}${esc(dauer(e.jahre, true).replace(' ', NB))}</small></span>
      <span class="vdw">${esc([satz(e.wie), laufzeit(r.e.key, e)].filter(Boolean).join(' '))}</span>`
      : `<span class="vdw ohne">${esc(r.f.warum)}</span>`)})));
  const da = Object.keys(ARTEN).filter(a => Z.some(z => z.e?.art === a));
  $('vleg').innerHTML = da.map(a => `<li><i data-art="${a}"></i><span><b>${ARTEN[a][0]}:</b> ${ARTEN[a][1]}</span></li>`).join('');
  $('vbnote').textContent = [da.includes('annahme') ? 'Die Annahme ist keine Vorhersage: Es kann mehr, weniger oder ein Verlust werden.' : '', da.includes('rueck') ? 'Vergangene Wertentwicklung sagt nichts Sicheres über die Zukunft: Es kann mehr, weniger oder ein Verlust werden.' : '',
    Z.some(z => /^(fd|an|aa|(em|kr):[A-Z])/.test(z.r.e.key) && z.e) ? 'Ordergebühren und Depotkosten deiner Bank sind nicht eingerechnet.' : ''].filter(Boolean).join(' ');
  $('vsteuer').hidden = !an;
  $('vsttext').textContent = `Nach Steuern heißt: mit Abgeltungsteuer und Soli${st.kirche ? `, ${st.satz}${NB}% Kirchensteuer` : ''} und ${euro(st.frei)} Freibetrag im Jahr`
    + (Z.some(z => z.e?.steuer?.privat) ? `, bei Edelmetallen und Kryptowährungen bis zu einem Jahr mit ${st.est}${NB}% persönlichem Steuersatz` : '') + '. Jede Anlage ist für sich gerechnet.';
}

function achtung(R) {
  const W = R.flatMap(r => r.f.warn.map((t, i) => ({key: r.e.key + '#' + i, cls: r.c, html: `${punkt(r)}<span><b>${weich(r.name)}:</b> ${esc(t)}</span>`})));
  $('vachtung').hidden = !W.length;
  abgleichen($('vwarn'), W);
}

const quelle = q => q ? ` <a href="${esc(q[1])}" target="_blank" rel="noopener">${esc(q[0])}</a>` : '';
function fragen(R) {
  $('vfragen').hidden = !R.length;
  for (const ul of document.querySelectorAll('#vfragen .vfr')) {
    const id = ul.dataset.fuer, auf = S.auf.has(id);
    ul.className = 'vfr n' + R.length;
    abgleichen(ul, R.map(r => ({key: r.e.key, cls: r.c, html: `<span class="vfn">${punkt(r)}<span>${weich(r.name)}</span></span>` + (id === 'daten'
      ? `<dl class="vfd">${r.f.daten.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`
      : `<b>${esc(r.f.fragen[id][0])}</b><p${auf ? '' : ' hidden'}>${esc(r.f.fragen[id][1])}${quelle(r.f.fragen[id][2])}</p>`)})));
    if (id === 'daten') ul.hidden = !auf;
  }
  for (const b of document.querySelectorAll('#vfragen .vfm')) {
    const auf = S.auf.has(b.dataset.fuer);
    b.setAttribute('aria-expanded', String(auf));
    b.firstChild.textContent = auf ? 'Weniger' : b.dataset.fuer === 'daten' ? 'Anzeigen' : 'Erklärung';
  }
}

let warteT = 0;
function seite() {
  if (!sichtbar()) return;
  const n = L.length, jetzt = performance.now();
  $('vleer').hidden = n > 0;
  $('vinhalt').hidden = !n;
  $('vs').hidden = n >= MAX;
  $('vplatz').textContent = !n ? '' : n >= MAX ? 'Mehr als fünf passen nicht nebeneinander. Entferne eine, wenn du eine andere dazunehmen willst.' : n === MAX - 1 ? 'Noch ein Platz frei.' : `Noch ${['', '', 'zwei', 'drei', 'vier'][MAX - n]} Plätze frei.`;
  $('vhin').hidden = !S.beispiel;
  $('vnetto').checked = S.netto;
  $('vann').hidden = !(S.J > 10 && L.some(e => /^(fd|em|kr):/.test(e.key)));
  const R = L.map(e => ({e, c: farbe(e.key), f: fakten(e.key)}));
  for (const r of R) {
    if (r.f !== undefined) { S.seit.delete(r.e.key); continue; }
    if (!S.seit.has(r.e.key)) S.seit.set(r.e.key, jetzt);
    r.lang = jetzt - S.seit.get(r.e.key) >= WARTEN;
  }
  // zwei mit demselben kurzen Namen (zwei Laufzeiten einer Bank) brauchen den ganzen
  for (const r of R) r.name = !r.f ? r.e.name : R.some(x => x !== r && x.f?.kurz === r.f.kurz) ? r.f.name : r.f.kurz;
  const neu = R.filter(r => r.f && r.f.name !== r.e.name);
  if (neu.length) { for (const r of neu) r.e.name = r.f.name; schreiben(); }
  const G = R.filter(r => r.f);
  $('vkarten').className = 'vkarten n' + n;
  abgleichen($('vkarten'), R.map(karte));
  bringt(G);
  achtung(G);
  fragen(G);
  D().fondsTeil?.(S.A, S.J, S.p);
  clearTimeout(warteT);
  if (R.some(r => r.f === undefined && !r.lang)) warteT = setTimeout(seite, WARTEN);
}
let baldT = 0;
const bald = () => { clearTimeout(baldT); baldT = setTimeout(seite, 40); };

// je ein Angebot aus fünf Bereichen, nach festen Regeln ausgesucht (sie stehen im Hinweis #vhin)
function beispiel() {
  const d = D(), M = S.J * 12, P = [];
  const t = d.tgBeste?.(S.A, M, 1)?.[0]?.o, g = d.fgBeste?.(S.A, M, 1)?.[0], b = d.anBundNah?.(S.J), w = d.besteFonds?.('aktien', {}, 1)?.[0];
  if (t) P.push('tg:' + t.id);
  if (g) P.push(`fg:${g.a.id}:${g.m}`);
  if (b) P.push('an:' + b.isin);
  if (w) P.push('fd:' + w.isin);
  if (fakten('em:phys-gold')) P.push('em:phys-gold');
  if (P.length < 3) { hinweis('Die Daten laden noch. Versuch es gleich noch einmal.'); return; }
  L = sauber(P.map(key => ({key})));
  geaendert(true);
  zurUeberschrift();
}
const zurUeberschrift = () => document.querySelector('#v-vergleich h1').focus({preventScroll: true});

$('vbeispiel').addEventListener('click', beispiel);
$('vleeren').addEventListener('click', () => { L = []; geaendert(); zurUeberschrift(); });
$('vbetrag').addEventListener('input', () => {
  const v = Number($('vbetrag').value.replace(/[^\d,]/g, '').replace(',', '.')) || 0;
  S.feld = Math.min(v, 1e9);
  if (S.feld > 0) { S.A = S.feld; merken(); }
  bald();
});
$('vbetrag').addEventListener('blur', () => { if (S.feld > 0) $('vbetrag').value = NF[0].format(Math.round(S.A)); });
$('vjahre').addEventListener('change', e => { S.J = Number(e.target.value); merken(); bald(); });
$('vann').addEventListener('input', e => { if (e.target.id === 'vannahme') { S.p = Number(e.target.value); merken(); bald(); } });
$('vnetto').addEventListener('change', e => { S.netto = e.target.checked; merken(); bald(); });
$('vstein').addEventListener('click', () => window.anlageRahmen?.einstellungen('esteuer'));
$('vkarten').addEventListener('click', e => {
  const z = e.target.closest('[data-zeig]'), w = e.target.closest('[data-weg]');
  if (z) { fakten(z.dataset.zeig)?.zeig(); return; }
  if (!w) return;
  const i = L.findIndex(x => x.key === w.dataset.weg);
  setzen(w.dataset.weg, false);
  // der Fokus geht auf die nächste Karte, sonst fiele er auf den Seitenanfang
  const naechste = (L[i] || L[i - 1])?.key, b = [...document.querySelectorAll('#vkarten [data-weg]')].find(x => x.dataset.weg === naechste);
  if (b) b.focus({preventScroll: true}); else zurUeberschrift();
});
$('vfragen').addEventListener('click', e => {
  const b = e.target.closest('.vfm');
  if (!b) return;
  const id = b.dataset.fuer;
  if (!S.auf.delete(id)) S.auf.add(id);
  seite();
});
function dazu(p) {
  if (hat(p.key)) { hinweis('Schon im Vergleich.'); return; }
  setzen(p, true);
  if (L.length >= MAX) zurUeberschrift();  // das Suchfeld ist jetzt weg
}

$('cmpclear').addEventListener('click', () => { L = []; geaendert(); });
addEventListener('ansicht', e => { ausLink(e.detail); balken(); S.seit.clear(); seite(); });
addEventListener('storage', e => { if (e.key === LKEY) { L = lesen(); zeigen(); } });  // in einem anderen Tab geändert
document.addEventListener('anlage-vergleich', seite);
document.addEventListener('anlage-daten', bald);
document.addEventListener('anlage-steuer', bald);
// Alles zurücksetzen (Rädchen in der Seitenleiste): die Liste, der Balken unten und was auf der Seite eingestellt ist
(window.anlageStaende ||= []).push({
  stand: () => ({L, A: S.A, J: S.J, netto: S.netto, p: S.p, auf: [...S.auf], beispiel: S.beispiel, frisch}),
  setzen(x) {
    x ||= {L: [], ...ANFANG, auf: [], beispiel: false, frisch: false};
    L = sauber(x.L); frisch = x.frisch;
    Object.assign(S, {A: x.A, J: x.J, netto: x.netto, p: x.p, feld: x.A, auf: new Set(x.auf), beispiel: x.beispiel});
    felder(); merken(); schreiben(); zeigen();
  },
});
window.anlageVergleich = {hinweis, knopf, hat, setzen, liste: () => L.map(e => ({...e})), farbe, kuerze, satz, schutz, weich};
const felder = () => { $('vbetrag').value = NF[0].format(Math.round(S.A)); $('vj-' + S.J).checked = true; window.anlageRegler.setzen('vannahme', S.p); };
function start() {
  $('vann').innerHTML = window.anlageRegler.html({id: 'vannahme', name: 'Angenommene Wertentwicklung im Jahr', min: 0, max: PMAX, step: .5, wert: S.p, text: v => NF[v % 1 ? 1 : 0].format(v) + NB + '%',
    marken: [0, 3, 6, 9, 12].map(v => [v, v + NB + '%']), unten: '<p class="cnote">Der Rückblick reicht nur zehn Jahre. Darüber rechnen wir Fonds, Edelmetalle und Krypto mit deiner Annahme, vor Kosten. Für Anleihen- und Geldmarktfonds nimmst du besser weniger.</p>'});
  felder();
  D().suchfeld?.({inp: 'vsuche', box: 'vsbox', ul: 'vsliste', note: 'vsnote', wrap: 'vs', pre: 'vso-', vgl: {dauer: () => S.J, waehle: dazu}});
  schreiben(); ausLink(window.anlageZiel); zeigen();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
