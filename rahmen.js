/* Anlage-Vergleich: Rahmen der Seite.
   Seitenleiste (am Handy als ausklappbares Menü), Einstellungen mit Konto (Hell/Dunkel, Farbthema, Bewegung),
   die wichtige Meldung ganz oben, 3D-Übergänge zwischen den Bereichen, Betragsfelder mit Schieberegler
   und der einklappbare Anlage-Finder. Die Einstellungen (auch die des Steuerrechners aus steuer.js) liegen im
   Browser und, wenn jemand angemeldet ist, privat in data/users/<id>/einstellungen, damit sie auf allen Geräten gleich sind. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const root = document.documentElement;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const okUrl = u => typeof u === 'string' && /^https:\/\/[^\s"'<>]+$/.test(u) ? u : '';
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const breit = matchMedia('(min-width: 1100px)');
const fein = matchMedia('(hover: hover) and (pointer: fine)');
const NB = '\u00a0';
const nf0 = new Intl.NumberFormat('de-DE', {maximumFractionDigits: 0});
const nf2 = new Intl.NumberFormat('de-DE', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const pz = v => nf2.format(v) + NB + '%';
const EKEY = 'anlageEinst';
const MODI = ['auto', 'hell', 'dunkel'];
const THEMEN = ['blau', 'gruen', 'orange', 'tuerkis', 'violett', 'pink'];
// Farbwahl aus der Zeit vor den Farbthemen („Chartfarben“) → passendes Thema
const ALT_PALETTE = {standard: 'blau', tuerkis: 'tuerkis', beere: 'pink', kontrast: 'blau'};
const GRUND = {modus: 'dunkel', thema: 'blau', leiste: 'schmal', bewegung: true, eilWeg: ''};
const GRUND0 = {...GRUND};
const E = {...GRUND};
let Et = 0;
let finderZu = true; // Anlage-Finder: bei jedem Öffnen der Seite zu, wird nicht gespeichert
const bewegung = () => E.bewegung && !reduce.matches && !!Element.prototype.animate;

/* ---------- Einstellungen ---------- */
function uebernimm(x) {
  if (!x || typeof x !== 'object') return;
  const v2 = x.v === 2;
  // Vor Version 2 war „Automatisch“ die Vorgabe und damit keine eigene Wahl: dann bleibt es beim bisherigen Stand.
  if (MODI.includes(x.modus) && (v2 || x.modus !== 'auto')) E.modus = x.modus;
  if (v2 && THEMEN.includes(x.thema)) E.thema = x.thema;
  else if (!v2 && Object.prototype.hasOwnProperty.call(ALT_PALETTE, x.palette)) E.thema = ALT_PALETTE[x.palette];
  if (x.leiste === 'schmal' || x.leiste === 'fest') E.leiste = x.leiste;
  if (typeof x.bewegung === 'boolean') E.bewegung = x.bewegung;
  if (typeof x.eilWeg === 'string' && x.eilWeg.length < 200) E.eilWeg = x.eilWeg;
  if (typeof x.t === 'number' && isFinite(x.t)) Et = x.t;
}
function anwenden() {
  if (E.modus === 'auto') delete root.dataset.modus; else root.dataset.modus = E.modus;
  if (E.thema === 'blau') delete root.dataset.thema; else root.dataset.thema = E.thema;
  if (E.leiste === 'fest') root.dataset.leiste = 'fest'; else delete root.dataset.leiste;
  if (E.bewegung) delete root.dataset.bewegung; else root.dataset.bewegung = 'aus';
  for (const r of document.querySelectorAll('input[name=modus], input[name=sbmodus]')) r.checked = r.value === E.modus;
  for (const r of document.querySelectorAll('input[name=thema]')) r.checked = r.value === E.thema;
  if ($('e-3d')) $('e-3d').checked = E.bewegung;
  const pin = $('sbpin');
  if (pin) {
    const t = E.leiste === 'fest' ? 'Seitenleiste einklappen' : 'Seitenleiste fixieren';
    pin.setAttribute('aria-label', t);
    pin.title = t;
    pin.querySelector('.sbtx').textContent = E.leiste === 'fest' ? 'Einklappen' : 'Fixieren';
  }
}
const alles = () => ({...E, v: 2, steuer: window.anlageSteuer?.zustand(), infl: window.anlageInflation?.zustand(), t: Et});
const lokal = () => { try { localStorage.setItem(EKEY, JSON.stringify(alles())); } catch {} };
function speichern() { Et = Date.now(); lokal(); syncBald(); }
// Öffentliche Seite: Hell/Dunkel und Farbthema aus dem Admin sind die Grundwerte. Wer selbst nichts gewählt hat (Et 0),
// bekommt sie; sonst gilt die eigene Wahl. Beim Laden gilt der zuletzt gesehene Stand (wie im Kopf-Skript).
function vorgabeAussehen(a) {
  if (!a || typeof a !== 'object') return;
  GRUND.modus = MODI.includes(a.modus) ? a.modus : GRUND0.modus;
  GRUND.thema = THEMEN.includes(a.thema) ? a.thema : GRUND0.thema;
  if (Et === 0) { E.modus = GRUND.modus; E.thema = GRUND.thema; }
}
try { uebernimm(JSON.parse(localStorage.getItem(EKEY) || 'null')); } catch {}
if (window.anlageSteuerung) { try { vorgabeAussehen(JSON.parse(localStorage.getItem('anlageVorgaben') || 'null')); } catch {} }
anwenden();
document.addEventListener('anlage-vorgaben', e => {
  vorgabeAussehen(e.detail?.aussehen);
  if (Et === 0) anwenden();
  eilZeigen();
});

/* ---------- Konto ---------- */
const AVATAR = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'%3E%3Crect width='40' height='40' rx='20' fill='%23aeaeb2'/%3E%3Ccircle cx='20' cy='16' r='7' fill='%23fff'/%3E%3Cpath d='M7.5 34c2-6.5 6.8-9.5 12.5-9.5s10.5 3 12.5 9.5' fill='%23fff'/%3E%3C/svg%3E";
let uid = null, udb = null, geladen = false, syncT = 0;
function kontoZeigen(me) {
  const drin = !!me?.id, name = me?.name || '';
  const bild = me?.avatarUrl || AVATAR;
  for (const id of ['sbava', 'ekava', 'navava']) { const img = $(id); if (img && img.getAttribute('src') !== bild) img.src = bild; }
  // öffentliche Seite: kein Claude-Konto, der Knopf öffnet nur die Einstellungen
  const web = root.dataset.ort === 'web';
  $('sbname').textContent = web ? 'Einstellungen' : name || (drin ? 'Dein Konto' : 'Konto');
  $('sbsub').textContent = web ? 'Darstellung und Steuern' : drin ? 'Angemeldet' : 'Einstellungen';
  $('ekname').textContent = name || (drin ? 'Angemeldet' : 'Nicht angemeldet');
  $('ektext').textContent = drin
    ? 'Du bist mit deinem Claude-Konto angemeldet. Deine Einstellungen sind privat in deinem Konto gespeichert und gelten auf all deinen Geräten.'
    : 'Angemeldet wird mit deinem Claude-Konto. Ohne Anmeldung bleiben deine Einstellungen nur in diesem Browser.';
  $('ekan').hidden = drin;
}
async function konto() {
  kontoZeigen(null);
  const C = window.claude;
  if (!C?.use || root.dataset.ort === 'web') return;
  const user = await C.use('user').catch(() => null);
  const me = user ? await user.me().catch(() => null) : null;
  kontoZeigen(me);
  uid = me?.id || null;
  if (!uid) return;
  udb = await C.use('db').catch(() => null);
  if (!udb) return;
  try {
    const s = await udb.doc('data/users/' + uid + '/einstellungen').get();
    const x = s.exists ? s.data() : null;
    if (x && typeof x.t === 'number' && x.t > Et) { uebernimm(x); window.anlageSteuer?.setzen(x.steuer, {quelle: 'konto'}); window.anlageInflation?.setzen(x.infl, {quelle: 'konto'}); anwenden(); lokal(); eilZeigen(); finderZustand(false); }
    geladen = true;
  } catch {}
  diagSenden();
}
// Liegen Berichte vom Absturz-Protokoll (siehe Kopf von index.html) bereit, kommen sie privat ins Konto (höchstens 10).
async function diagSenden() {
  const D = window.anlageDiag, neu = D ? D.offen() : [];
  if (!neu.length || !udb || !uid) return;
  try {
    const ref = udb.doc('data/users/' + uid + '/diagnose');
    const s = await ref.get();
    const alt = s.exists && Array.isArray(s.data()?.berichte) ? s.data().berichte : [];
    await ref.set({berichte: alt.concat(neu).slice(-10), t: Date.now()});
    D.erledigt(neu.length);
  } catch {}
}
function syncBald() {
  if (!udb || !uid || !geladen) return;
  clearTimeout(syncT);
  syncT = setTimeout(() => { udb.doc('data/users/' + uid + '/einstellungen').set(alles()).catch(() => {}); }, 900);
}

/* ---------- Seitenleiste ---------- */
const sb = $('sb'), schirm = $('sbschirm'), navbtn = $('navbtn'), spalte = document.querySelector('.spalte');
let sbAuf = false;
function leiste(auf, fokus = true) {
  if (auf && breit.matches) auf = false;
  if (auf === sbAuf) return;
  sbAuf = auf;
  sb.classList.toggle('auf', auf);
  schirm.classList.toggle('auf', auf);
  navbtn.setAttribute('aria-expanded', String(auf));
  spalte.inert = auf;
  if (!fokus) return;
  if (auf) (sb.querySelector('.sbnav [aria-current=page]') || sb.querySelector('.sbnav a'))?.focus({preventScroll: true});
  else navbtn.focus({preventScroll: true});
}
navbtn.addEventListener('click', () => leiste(!sbAuf));
$('sbzu').addEventListener('click', () => leiste(false));
schirm.addEventListener('click', () => leiste(false, false));
addEventListener('hashchange', () => leiste(false, false));
addEventListener('keydown', e => { if (e.key === 'Escape' && sbAuf) leiste(false); });
breit.addEventListener('change', () => { if (breit.matches) leiste(false, false); });
// Wischen mit dem Finger: Am Handy schließt Wischen nach links das Menü. Am Computer und Tablet klappt Wischen nach
// rechts die schmale Leiste aus und Wischen nach links wieder ein (weit() unten).
let wisch = null;
sb.addEventListener('touchstart', e => {
  wisch = e.touches.length === 1 && (sbAuf || breit.matches) ? {x: e.touches[0].clientX, y: e.touches[0].clientY} : null;
}, {passive: true});
sb.addEventListener('touchmove', e => {
  if (!wisch || sbAuf || e.touches.length !== 1) return;
  const dx = e.touches[0].clientX - wisch.x, dy = e.touches[0].clientY - wisch.y;
  if (Math.abs(dy) > 24 && Math.abs(dy) > Math.abs(dx)) { wisch = null; return; } // eher Bildlauf in der Leiste
  if (Math.abs(dx) < 30) return;
  wisch = null;
  weit(dx > 0);
}, {passive: true});
sb.addEventListener('touchend', e => {
  if (!wisch) return;
  const t = e.changedTouches[0], dx = t.clientX - wisch.x, dy = t.clientY - wisch.y;
  wisch = null;
  if (sbAuf && dx < -60 && Math.abs(dy) < Math.abs(dx) * 0.6) leiste(false, false);
}, {passive: true});
sb.addEventListener('touchcancel', () => { wisch = null; }, {passive: true});

/* Computer und Tablet (ab 1100 px): schmale Leiste nur mit Symbolen. Maus oder Stift darüber (auch an Geräten mit
   Touch-Bildschirm), Wischen nach rechts oder die Tastatur klappt sie über dem Inhalt aus, ohne dass die Seite springt;
   der Pfeil oben fixiert sie (sie bleibt offen und schiebt den Inhalt zur Seite) und löst sie wieder. */
const pinBtn = $('sbpin');
let weitT = 0, mausDrin = false;
const istWeit = () => sb.classList.contains('weit');
function weit(auf) {
  clearTimeout(weitT);
  if (auf && (!breit.matches || E.leiste === 'fest')) auf = false;
  if (auf === istWeit()) return;
  sb.classList.toggle('weit', auf);
}
const maus = e => e.pointerType === 'mouse' || e.pointerType === 'pen';
// pointerover/-out statt -enter/-leave: steht die Maus beim Laden schon über der Leiste, gibt es kein „enter“
sb.addEventListener('pointerover', e => { if (!maus(e) || mausDrin) return; mausDrin = true; weit(true); });
sb.addEventListener('pointerout', e => {
  if (!maus(e) || sb.contains(e.relatedTarget)) return;
  mausDrin = false;
  clearTimeout(weitT);
  // Mit der Tastatur hineingegangen? Dann bleibt sie offen, bis der Fokus die Leiste verlässt.
  weitT = setTimeout(() => { const f = document.activeElement; if (!(sb.contains(f) && f.matches(':focus-visible'))) weit(false); }, 250);
});
sb.addEventListener('focusin', e => { if (e.target.matches(':focus-visible')) weit(true); });
sb.addEventListener('focusout', e => { if (!sb.contains(e.relatedTarget) && !mausDrin) weit(false); });
document.addEventListener('pointerdown', e => { if (istWeit() && !mausDrin && !sb.contains(e.target)) weit(false); });
// Escape schließt erst eine offene Trefferliste (die ruft preventDefault auf), dann die Leiste
addEventListener('keydown', e => { if (e.key === 'Escape' && istWeit() && !e.defaultPrevented) weit(false); });
addEventListener('hashchange', () => { if (!mausDrin) weit(false); });
breit.addEventListener('change', () => { if (!breit.matches) weit(false); });
pinBtn.addEventListener('click', () => {
  E.leiste = E.leiste === 'fest' ? 'schmal' : 'fest';
  speichern();
  anwenden();
  if (E.leiste === 'fest') weit(false); else if (mausDrin) weit(true);
});
window.anlageLeiste = {oeffnen: () => weit(true), zu: () => weit(false)};

/* ---------- Alles zurücksetzen (Rädchen rechts neben „Fixieren“) ----------
   Jeder Bereich meldet in anlageStaende an, was man bei ihm einstellen kann (siehe anlageAnfang in index.html). Das Rädchen stellt alle auf den
   Anfang, „Rückgängig“ in der Meldung unten bringt den Stand von vorher wieder. Man bleibt, wo man ist; Aussehen und Leiste (Einstellungen) bleiben auch. */
const ALLE = window.anlageStaende, radBtn = $('sbzr');
ALLE.push({stand: () => ({zu: finderZu}), setzen(x) { finderZu = x ? x.zu : true; finderZustand(false); }});
const staende = () => ALLE.map(a => JSON.stringify(a.stand()));
let davor = null, danach = '';
function setzeAlle(L) {
  const y = scrollY;
  ALLE.forEach((a, i) => {
    try { a.setzen(L ? JSON.parse(L[i]) : null); } catch (e) { setTimeout(() => { throw e; }); }  // ein Fehler in einem Bereich hält die anderen nicht auf
  });
  scrollTo({top: y, behavior: 'instant'});
}
radBtn.addEventListener('click', () => {
  leiste(false, false);  // am Handy liegt die Meldung sonst unter dem Menü
  if (bewegung()) radBtn.querySelector('svg').animate([{transform: 'rotate(0deg)'}, {transform: 'rotate(-360deg)'}], {duration: 640, easing: 'cubic-bezier(.3,.7,.2,1)'});
  const jetzt = staende();
  if (jetzt.join() !== danach) davor = jetzt;  // sonst zweimal gedrückt: „Rückgängig“ führt weiter zu dem, was vor dem ersten Mal da war
  setzeAlle(null);
  danach = staende().join();
  window.anlageVergleich.hinweis('Alles zurückgesetzt.', {text: 'Rückgängig', fn: () => setzeAlle(davor)}, 12000);
});

/* ---------- Einstellungen-Fenster ---------- */
const dlg = $('einst');
function einstellungen(abschnitt) {
  leiste(false, false);
  if (!dlg.open) {
    dlg.showModal();
    if (bewegung()) dlg.animate([{opacity: 0, transform: 'perspective(1100px) translate3d(0,24px,-60px) rotateX(9deg)'}, {opacity: 1, transform: 'perspective(1100px) translate3d(0,0,0) rotateX(0deg)'}], {duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)'});
  }
  const ziel = abschnitt && $(abschnitt);
  if (ziel) {
    ziel.scrollIntoView({block: 'start'});
    (ziel.querySelector('input:checked') || ziel.querySelector('input'))?.focus({preventScroll: true});
  }
}
function einstZu() {
  if (!dlg.open || dlg.dataset.zu) return;
  if (!bewegung()) { dlg.close(); return; }
  dlg.dataset.zu = '1';
  const a = dlg.animate([{opacity: 1, transform: 'perspective(1100px) translate3d(0,0,0) rotateX(0deg)'}, {opacity: 0, transform: 'perspective(1100px) translate3d(0,18px,-40px) rotateX(6deg)'}], {duration: 190, easing: 'ease-in'});
  a.onfinish = a.oncancel = () => { delete dlg.dataset.zu; dlg.close(); };
}
dlg.addEventListener('cancel', e => { if (bewegung()) { e.preventDefault(); einstZu(); } });
dlg.addEventListener('click', e => { if (e.target === dlg) einstZu(); });
$('einstzu').addEventListener('click', einstZu);
$('sbkonto').addEventListener('click', () => einstellungen());
$('navkonto').addEventListener('click', () => einstellungen());

// Hell/Dunkel mit sanfter Überblendung, wo der Browser das kann
function sanft(fn) {
  if (bewegung() && document.startViewTransition) { try { document.startViewTransition(fn); return; } catch {} }
  fn();
}
document.addEventListener('change', e => {
  const t = e.target;
  if (t.name === 'modus' || t.name === 'sbmodus') { E.modus = t.value; speichern(); sanft(anwenden); }
  else if (t.name === 'thema' && THEMEN.includes(t.value)) { E.thema = t.value; speichern(); sanft(anwenden); }
  else if (t.id === 'e-3d') { E.bewegung = t.checked; speichern(); anwenden(); }
});
$('ereset').addEventListener('click', () => {
  Object.assign(E, GRUND);
  window.anlageSteuer?.setzen(window.anlageSteuer.STD, {quelle: 'reset'});
  window.anlageInflation?.setzen(window.anlageInflation.STD, {quelle: 'reset'});
  speichern();
  sanft(anwenden);
  eilZeigen();
  finderZustand(false);
  $('estatus').textContent = 'Alle Einstellungen sind zurückgesetzt.';
  setTimeout(() => { $('estatus').textContent = ''; }, 4000);
});

/* ---------- Wichtige Meldung ganz oben ---------- */
const TAG = 864e5;
const eil = {meta: null, news: [], markt: []};
let eilAkt = null;
const tagVon = iso => typeof iso === 'string' && /^\d{4}-\d\d-\d\d/.test(iso) ? Date.parse(iso.slice(0, 10) + 'T00:00:00') : NaN;
const datumLang = iso => new Date(tagVon(iso)).toLocaleDateString('de-DE', {day: 'numeric', month: 'long'});
// Meldung aus dem Admin (öffentliche Seite): solange sie an ist und nicht abgelaufen, vor der automatischen
const ROUTE = {bauspar: '#bausparen', aa: '#aktienanleihen', rv: '#rentenversicherung', lv: '#lebensversicherung', rlv: '#risikoleben', bu: '#berufsunfaehigkeit'};
const kurzHash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) >>> 0; return h.toString(36); };
const heuteIso = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
function adminMeldung() {
  const m = window.anlageVorgabenWert?.meldung;
  if (!m || !m.an || !(m.titel || m.text) || (m.bis && heuteIso() > m.bis)) return null;
  const extern = m.link.startsWith('https://'), b = m.link.startsWith('#') ? m.link.slice(1) : '';
  const link = extern ? okUrl(m.link) : b ? ROUTE[b] || '#' + b : '';
  return {key: 'a-' + kurzHash(m.titel + '|' + m.text + '|' + m.link), kopf: (m.titel || m.text).slice(0, 160), txt: m.titel ? m.text : '', link, extern: extern && !!link};
}
function eilWaehlen() {
  const admin = adminMeldung();
  if (admin) return admin;
  const heute = Date.now();
  const lz = eil.meta?.leitzins;
  if (lz && typeof lz.satz === 'number' && isFinite(lz.satz)) {
    const ab = tagVon(lz.ab);
    if (ab && Math.abs(ab - heute) <= 30 * TAG) {
      const vorher = typeof lz.vorher === 'number' && isFinite(lz.vorher) ? lz.vorher : null;
      const verb = vorher === null || vorher === lz.satz ? '' : lz.satz > vorher ? 'hebt' : 'senkt';
      return {key: 'lz-' + lz.ab + '-' + lz.satz,
        kopf: verb ? `EZB ${verb} den Leitzins auf ${pz(lz.satz)}` : `EZB-Leitzins bei ${pz(lz.satz)}`,
        txt: (ab > heute ? 'gilt ab ' : 'seit ') + datumLang(lz.ab), link: '#tagesgeld', extern: false};
    }
  }
  const frisch = n => n && typeof n.titel === 'string' && n.titel && heute - tagVon(n.datum) <= 4 * TAG;
  const n = eil.markt.find(m => m.art === 'notenbank' && frisch(m)) || eil.news.find(m => m.art === 'leitzins' && frisch(m));
  if (!n) return null;
  const url = okUrl(n.url);
  return {key: 'n-' + String(n.datum).slice(0, 10) + '-' + n.titel.slice(0, 60), kopf: n.titel.slice(0, 160), txt: '', link: url || '#fonds', extern: !!url};
}
function eilZeigen() {
  const m = eilWaehlen(), el = $('eil');
  eilAkt = m;
  if (!m || m.key === E.eilWeg) { el.hidden = true; return; }
  const a = $('eila');
  $('eilkopf').textContent = m.kopf;
  $('eiltxt').textContent = m.txt ? ' · ' + m.txt : '';
  if (m.link) a.href = m.link; else a.removeAttribute('href');
  if (m.extern) { a.target = '_blank'; a.rel = 'noopener'; } else { a.removeAttribute('target'); a.removeAttribute('rel'); }
  el.hidden = false;
}
$('eilzu').addEventListener('click', () => {
  if (!eilAkt) return;
  E.eilWeg = eilAkt.key;
  speichern();
  const el = $('eil');
  if (!bewegung()) { el.hidden = true; return; }
  el.style.overflow = 'hidden';
  const a = el.animate([{height: el.offsetHeight + 'px', opacity: 1}, {height: '0px', opacity: 0}], {duration: 260, easing: 'cubic-bezier(.4,0,.6,1)'});
  a.onfinish = a.oncancel = () => { el.hidden = true; el.style.overflow = ''; };
});
async function eilStart() {
  const C = window.claude;
  if (!C?.use) return;
  const db = await C.use('db').catch(() => null);
  if (!db) return;
  const daten = d => (d.docs || []).map(x => x.data()).filter(x => x && typeof x === 'object');
  db.doc('meta/status').onSnapshot(s => { eil.meta = s.exists ? s.data() : null; eilZeigen(); }, () => {});
  db.collection('news').orderBy('datum', 'desc').limit(8).onSnapshot(s => { eil.news = daten(s); eilZeigen(); }, () => {});
  db.collection('marktnews').orderBy('datum', 'desc').limit(12).onSnapshot(s => { eil.markt = daten(s); eilZeigen(); }, () => {});
}

/* ---------- 3D-Übergänge zwischen den Bereichen ---------- */
const TIEFE = {start: 0, tagesgeld: 1, festgeld: 1, bauspar: 1, fonds: 1, aktien: 1, anleihen: 1, aa: 1, edelmetalle: 1, krypto: 1, rente: 1, vorsorge: 1, versicherungen: 1, rv: 2, lv: 2, rlv: 2, bu: 2, darlehen: 1, vergleich: 1, detail: 2};
const REIHE = ['start', 'vergleich', 'tagesgeld', 'festgeld', 'bauspar', 'rente', 'vorsorge', 'versicherungen', 'rv', 'lv', 'rlv', 'bu', 'fonds', 'aktien', 'anleihen', 'aa', 'edelmetalle', 'krypto', 'darlehen', 'detail'];
let laufend = null;
function uebergang(neu, alt) {
  if (!bewegung() || !alt || neu === alt && neu !== 'detail') return;
  const el = $('v-' + neu);
  if (!el) return;
  laufend?.cancel();
  // Flug von einer Kachel (flug.js): er landet selbst
  if (window.anlageFlug?.landen(neu, alt, el)) { einblendenPlanen(el); return; }
  const d = (TIEFE[neu] ?? 1) - (TIEFE[alt] ?? 1);
  let von, nach;
  if (d > 0) { von = 'translate3d(0,30px,-120px) rotateX(7deg)'; nach = 'translate3d(0,0,0) rotateX(0deg)'; }
  else if (d < 0) { von = 'translate3d(0,-12px,70px) rotateX(-4deg)'; nach = 'translate3d(0,0,0) rotateX(0deg)'; }
  else {
    const r = REIHE.indexOf(neu) >= REIHE.indexOf(alt) ? 1 : -1;
    von = `translate3d(${r * 60}px,0,-90px) rotateY(${-r * 10}deg)`; nach = 'translate3d(0,0,0) rotateY(0deg)';
  }
  const top = el.getBoundingClientRect().top;
  el.style.transformOrigin = `50% ${Math.round(Math.max(0, innerHeight * 0.42 - top))}px`;
  const a = el.animate([{opacity: 0, transform: 'perspective(1400px) ' + von}, {opacity: 1, transform: 'perspective(1400px) ' + nach}],
    {duration: 540, easing: 'cubic-bezier(.16,.84,.24,1)'});
  laufend = a;
  window.anlageDiag?.schritt(`3D-Übergang ${alt} → ${neu}, Höhe ${Math.round(el.scrollHeight)} px`);
  a.onfinish = a.oncancel = () => { window.anlageDiag?.schritt('Übergang fertig'); if (laufend === a) { el.style.transformOrigin = ''; laufend = null; } };
  einblendenPlanen(el);
}

/* ---------- Beim Scrollen sanft einblenden ---------- */
let io = null;
const RV = '.tile, .tsh, .snews, .box, .card';
function einblendenPlanen(scope) {
  if (!bewegung() || !('IntersectionObserver' in window)) return;
  io ??= new IntersectionObserver(es => {
    for (const e of es) {
      if (!e.isIntersecting) continue;
      const t = e.target;
      io.unobserve(t);
      t.classList.add('rv-da');
      t.classList.remove('rv-warte');
      setTimeout(() => t.classList.remove('rv-da'), 1000);
    }
  }, {rootMargin: '0px 0px -6% 0px'});
  for (const el of scope.querySelectorAll(RV)) {
    if (el.dataset.rv) continue;
    el.dataset.rv = '1';
    const r = el.getBoundingClientRect();
    if (!r.height || r.top < innerHeight * 0.94) continue;
    el.classList.add('rv-warte');
    io.observe(el);
  }
}

/* ---------- Kacheln kippen leicht mit der Maus ---------- */
let kippEl = null, kippRaf = 0, kippPos = null;
function kippLos(t) { t.classList.remove('kipp'); t.style.transform = ''; }
document.addEventListener('pointermove', e => {
  if (!fein.matches || !bewegung() || e.pointerType !== 'mouse') return;
  const t = e.target.closest?.('.tiles .tile') || null;
  if (t !== kippEl) { if (kippEl) kippLos(kippEl); kippEl = t; }
  if (!t) return;
  kippPos = [e.clientX, e.clientY];
  if (kippRaf) return;
  kippRaf = requestAnimationFrame(() => {
    kippRaf = 0;
    if (!kippEl || !kippPos) return;
    const r = kippEl.getBoundingClientRect(), x = (kippPos[0] - r.left) / r.width - .5, y = (kippPos[1] - r.top) / r.height - .5;
    kippEl.classList.add('kipp');
    kippEl.style.transform = `perspective(1100px) rotateX(${(-y * 5).toFixed(2)}deg) rotateY(${(x * 6).toFixed(2)}deg) translateZ(0)`;
    kippEl.style.setProperty('--mx', ((x + .5) * 100).toFixed(1) + '%');
    kippEl.style.setProperty('--my', ((y + .5) * 100).toFixed(1) + '%');
  });
}, {passive: true});
document.addEventListener('pointerleave', () => { if (kippEl) { kippLos(kippEl); kippEl = null; } });

/* ---------- Betragsfelder: tippen, schieben, antippen ---------- */
const GELD = {
  fbetrag: {max: 1e6, chips: [5e3, 1e4, 25e3, 5e4, 1e5]},
  frate: {max: 5000, chips: [50, 100, 250, 500, 1000]},
  betrag: {max: 1e6, chips: [5e3, 1e4, 25e3, 5e4, 1e5]},
  rbetrag: {max: 1e6, chips: [1e3, 1e4, 25e3, 5e4, 1e5]},
  srate: {max: 5000, chips: [25, 50, 100, 250, 500]},
  vbetrag: {max: 1e6, chips: [1e3, 1e4, 25e3, 5e4, 1e5]},
  bsum: {min: 1e4, max: 5e5, chips: [2e4, 5e4, 1e5, 2e5]},
  brate: {max: 2000, chips: [50, 100, 200, 500]},
  bein: {max: 1e5, chips: [1e3, 5e3, 1e4, 2e4]},
};
Object.assign(GELD, window.anlageGeld || {});
window.anlageGeld = GELD;  // andere Bereiche tragen ihre Felder hier ein
const wert = s => { const v = Number(String(s ?? '').replace(/\./g, '').replace(',', '.').replace(/[^\d.]/g, '')); return isFinite(v) ? v : 0; };
const feuer = (el, typ) => el.dispatchEvent(new Event(typ, {bubbles: true}));
const schrittWert = v => v < 1000 ? 10 : v < 1e4 ? 100 : v < 1e5 ? 500 : v < 1e6 ? 5000 : 10000;
const rund = v => { const s = schrittWert(v); return Math.round(v / s) * s; };
const zuWert = (t, c) => { const min = c.min || 0; return rund(min + (c.max - min) * Math.pow(t / 1000, 3)); };
const zuT = (v, c) => { const min = c.min || 0; return Math.round(1000 * Math.cbrt(Math.max(0, Math.min(1, (v - min) / (c.max - min))))); };
const tippen = () => { try { navigator.vibrate?.(6); } catch {} };

function live(inp) {
  const v = inp.value, pos = inp.selectionStart ?? v.length;
  if (!/^[\d.\s]*(,\d*)?$/.test(v)) return;
  const [ganz, dez] = v.split(',');
  const ziffern = ganz.replace(/\D/g, '');
  if (ziffern.length > 10) return;
  const vor = v.slice(0, pos).replace(/[^\d,]/g, '').length;
  const neu = (ziffern ? nf0.format(Number(ziffern)) : '') + (dez !== undefined ? ',' + dez.slice(0, 2) : '');
  if (neu === v) return;
  inp.value = neu;
  let n = 0, p = 0;
  while (p < neu.length && n < vor) { if (/[\d,]/.test(neu[p])) n++; p++; }
  if (document.activeElement === inp) inp.setSelectionRange(p, p);
}
function panel(inp) {
  const c = GELD[inp.id], ctl = inp.closest('.ctl');
  if (!c || !ctl) return null;
  let p = ctl.querySelector(':scope > .gpanel');
  if (p) return p;
  ctl.classList.add('gctl');
  const name = (ctl.querySelector('label')?.textContent || 'Betrag').trim();
  p = document.createElement('div');
  p.className = 'gpanel';
  p.id = 'gp-' + inp.id;
  p.hidden = true;
  p.innerHTML = `<input type="range" class="gslider" id="gs-${esc(inp.id)}" min="0" max="1000" step="1" aria-label="${esc(name)} mit Schieberegler einstellen">
    <div class="gchips" role="group" aria-label="${esc(name)} schnell wählen">${c.chips.map(v => `<button type="button" data-v="${v}">${nf0.format(v)}${NB}€</button>`).join('')}</div>`;
  ctl.append(p);
  return p;
}
function regler(inp) {
  const p = $('gp-' + inp.id), c = GELD[inp.id];
  if (!p || !c) return;
  const s = p.querySelector('.gslider'), t = zuT(wert(inp.value), c);
  if (+s.value !== t) s.value = t;
  s.style.setProperty('--p', (t / 10) + '%');
  const v = wert(inp.value);
  for (const b of p.querySelectorAll('.gchips button')) b.setAttribute('aria-pressed', String(+b.dataset.v === v));
}
function puls(inp) {
  const u = inp.closest('.unit');
  if (!u || !bewegung()) return;
  u.classList.remove('gpuls');
  void u.offsetWidth;
  u.classList.add('gpuls');
}
let offen = null;
function auf(inp) {
  const p = panel(inp);
  if (!p) return;
  if (offen && offen !== p) zu(offen);
  regler(inp);
  if (!p.hidden) return;
  p.hidden = false;
  offen = p;
  // nicht über den rechten Rand hinaus: auf schmalen Bildschirmen nach links rücken
  p.style.left = p.style.right = '';
  const r = p.getBoundingClientRect(), W = document.documentElement.clientWidth;
  const sh = Math.max(0, Math.min(r.right - (W - 12), r.left - 12));
  if (sh > 0) { p.style.left = -sh + 'px'; p.style.right = sh + 'px'; }
  if (bewegung()) p.animate([{opacity: 0, transform: 'perspective(900px) translate3d(0,-8px,0) rotateX(-16deg)'}, {opacity: 1, transform: 'perspective(900px) translate3d(0,0,0) rotateX(0deg)'}], {duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)'});
}
function zu(p) { if (!p) return; p.hidden = true; if (offen === p) offen = null; }
function zaehle(inp, ziel) {
  const von = wert(inp.value), dauer = bewegung() && von !== ziel ? 440 : 0, t0 = performance.now();
  cancelAnimationFrame(inp._zr);
  const schritt = now => {
    const k = dauer ? Math.min(1, (now - t0) / dauer) : 1, f = 1 - Math.pow(1 - k, 3);
    inp.value = nf0.format(Math.round(von + (ziel - von) * f));
    regler(inp);
    feuer(inp, 'input');
    if (k < 1) inp._zr = requestAnimationFrame(schritt);
    else { feuer(inp, 'change'); puls(inp); }
  };
  inp._zr = requestAnimationFrame(schritt);
}
addEventListener('input', e => {
  const t = e.target;
  if (t.id in GELD && e.isTrusted) { live(t); regler(t); return; }
  if (t.classList?.contains('gslider')) {
    const inp = t.closest('.ctl')?.querySelector('.unit input'), c = inp && GELD[inp.id];
    if (!c) return;
    const alt = wert(inp.value), v = zuWert(+t.value, c);
    t.style.setProperty('--p', (+t.value / 10) + '%');
    if (v === alt) return;
    if (c.chips.some(x => (alt < x) !== (v < x))) tippen();
    inp.value = nf0.format(v);
    for (const b of t.parentElement.querySelectorAll('.gchips button')) b.setAttribute('aria-pressed', String(+b.dataset.v === v));
    feuer(inp, 'input');
  }
}, true);
addEventListener('change', e => {
  const t = e.target;
  if (t.classList?.contains('gslider')) { const inp = t.closest('.ctl')?.querySelector('.unit input'); if (inp) { feuer(inp, 'change'); puls(inp); } }
}, true);
document.addEventListener('focusin', e => {
  const t = e.target;
  if (t.id in GELD && t.closest('.unit')) { auf(t); return; }
  if (offen && !offen.parentElement.contains(t)) zu(offen);
});
document.addEventListener('pointerdown', e => { if (offen && !offen.parentElement.contains(e.target)) zu(offen); });
document.addEventListener('click', e => {
  const b = e.target.closest?.('.gchips button');
  if (!b) return;
  const inp = b.closest('.ctl')?.querySelector('.unit input');
  if (!inp) return;
  tippen();
  zaehle(inp, +b.dataset.v);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && offen) {
    const inp = offen.parentElement.querySelector('.unit input');
    zu(offen);
    if (inp && document.activeElement !== inp) inp.focus();
    return;
  }
  const inp = e.target;
  if (!(inp.id in GELD) || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') || e.altKey || e.metaKey || e.ctrlKey) return;
  e.preventDefault();
  const v = wert(inp.value), s = (v < 1000 ? 50 : v < 1e4 ? 500 : v < 1e5 ? 1000 : 10000) * (e.shiftKey ? 10 : 1);
  const n = Math.max(GELD[inp.id].min || 0, Math.min(1e9, (e.key === 'ArrowUp' ? Math.floor(v / s) + 1 : Math.ceil(v / s) - 1) * s));
  inp.value = nf0.format(n);
  regler(inp);
  feuer(inp, 'input');
  feuer(inp, 'change');
  puls(inp);
});
// Wird ein Betrag von woanders gesetzt (Finder, Suche), passt sich der Regler an
document.addEventListener('focusout', e => { if (e.target.id in GELD) setTimeout(() => regler(e.target), 0); });

/* ---------- Anlage-Finder: zurücksetzen, einklappen, weiter ---------- */
const labelText = n => {
  const r = document.querySelector(`input[name="${n}"]:checked`);
  const l = r && document.querySelector(`label[for="${CSS.escape(r.id)}"]`);
  return l ? (l.querySelector('b') || l).textContent.replace(/\u00ad/g, '').trim() : '';
};
function finderSumme() {
  if (!$('fiform')) return '';
  const teile = [labelText('fziel'), labelText('fdauer'), labelText('frisiko')].filter(Boolean);
  const b = wert($('fbetrag').value), r = wert($('frate').value);
  if (b > 0) teile.push(nf0.format(b) + NB + '€');
  if (r > 0) teile.push(nf0.format(r) + NB + '€ im Monat');
  return teile.join(' · ');
}
function finderZustand(anim) {
  const box = $('fibox');
  if (!box) return;
  const z = finderZu, s = finderSumme();
  $('fizus').textContent = z ? (s ? 'Deine Angaben: ' + s : 'Noch keine Angaben.') : '';
  const h0 = anim && bewegung() ? box.offsetHeight : 0;
  $('fiinhalt').hidden = z;
  $('fizus').hidden = !z;
  const b = $('fizu');
  b.setAttribute('aria-expanded', String(!z));
  b.setAttribute('aria-label', z ? 'Anlage-Finder aufklappen' : 'Anlage-Finder einklappen');
  b.title = z ? 'Aufklappen' : 'Einklappen';
  box.classList.toggle('zu', z);
  if (!h0) return;
  const h1 = box.offsetHeight;
  box.style.overflow = 'clip';
  const a = box.animate([{height: h0 + 'px'}, {height: h1 + 'px'}], {duration: 460, easing: 'cubic-bezier(.2,.8,.2,1)'});
  a.onfinish = a.oncancel = () => { box.style.overflow = ''; };
  if (z) { const r = box.getBoundingClientRect(); if (r.top < 0) box.scrollIntoView({block: 'start', behavior: 'smooth'}); }
}
function finderEinrichten() {
  if (!$('fibox')) return;
  $('fizu').addEventListener('click', () => { finderZu = !finderZu; finderZustand(true); });
  $('fifertig').addEventListener('click', () => { finderZu = true; finderZustand(true); $('fizu').focus({preventScroll: true}); });
  $('fireset').addEventListener('click', () => {
    for (const r of $('fiform').querySelectorAll('input[type=radio]')) r.checked = false;
    $('fbetrag').value = '10.000';
    $('frate').value = '0';
    feuer($('fiform'), 'change');
    if (finderZu) { finderZu = false; finderZustand(true); }
    $('fistatus').textContent = 'Der Anlage-Finder ist zurückgesetzt.';
    $('fz-notgroschen')?.focus({preventScroll: true});
    const r = $('fibox').getBoundingClientRect();
    if (r.top < 0) $('fibox').scrollIntoView({block: 'start', behavior: bewegung() ? 'smooth' : 'instant'});
  });
  const ende = () => { $('fiende').hidden = !$('fierg').querySelector('.fib'); };
  new MutationObserver(ende).observe($('fierg'), {childList: true});
  ende();
  finderZustand(false);
}

/* ---------- Start ---------- */
// Die Werte im Steuer- und Inflationsrechner gehören zu den Einstellungen (vom Konto geladene nicht gleich zurückschreiben; auf- und zuklappen zählt nicht)
for (const n of ['anlage-steuer', 'anlage-inflation']) document.addEventListener(n, e => { if (!['konto', 'kasten'].includes(e.detail?.quelle)) speichern(); });
window.anlageRahmen = {uebergang, einstellungen, bewegung};
finderEinrichten();
addEventListener('ansicht', () => requestAnimationFrame(() => einblendenPlanen(document.querySelector('.view:not([hidden])') || document)));
requestAnimationFrame(() => einblendenPlanen(document.querySelector('.view:not([hidden])') || document));
konto();
eilStart();
})();
