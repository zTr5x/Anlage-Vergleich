// Auswahlfelder am Computer: Tippt man in der aufgeklappten Liste los, leuchten die Einträge auf, die so anfangen; mit jedem Buchstaben werden
// es weniger, Enter nimmt den Treffer. Eine Suchzeile gibt es absichtlich nicht.
// Das gilt für jedes <select> der Seite, ohne dass die Bereiche davon wissen: Das Feld bleibt, wie es ist, nur die Liste des Browsers wird durch
// diese hier ersetzt; eine Wahl kommt wie sonst als „input“ und „change“ an. Finger, Stift, iPhone und iPad behalten die Auswahl des Geräts.
{
const APFEL = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const PAUSE = 1500;  // so lange (ms) gilt ein Buchstabe, der nirgends passt, als Vertipper; danach beginnt mit ihm ein neues Wort
const esc = s => s.replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const falt = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/\s/g, ' ');
let S = null, finger = false;  // S: die offene Liste

// Wo der getippte Text im Namen steht: ganz vorn, mit innen auch am Anfang eines anderen Worts
function stelle(s, t, innen) {
  for (let i = 0; i < s.length; i++) {
    if (i && !/[\s\-–/(„&.]/.test(s[i - 1])) continue;
    if (falt(s.slice(i)).startsWith(t)) { let j = i; while (falt(s.slice(i, j)).length < t.length) j++; return [i, j]; }
    if (!innen) return null;
  }
  return null;
}
// Passende Einträge: Namen, die so anfangen; „Alle …“ nur, wenn sonst keiner so anfängt; dann Wörter mitten im Namen
function treffer(t) {
  const L = S.O.filter(o => !o.aus), such = (L, innen) => L.map(o => [o, stelle(o.t, t, innen)]).filter(x => x[1]);
  for (const [M, innen] of [[L.filter(o => o.opt.value), false], [L, false], [L, true]]) { const T = such(M, innen); if (T.length) return T; }
  return [];
}
function leuchte(t) {
  const T = new Map(t ? treffer(t) : []);
  S.text = t; S.an = [...T.keys()];
  for (const o of S.O) {
    const x = T.get(o);
    o.el.classList.toggle('an', !!x);
    o.el.innerHTML = x ? `${esc(o.t.slice(0, x[0]))}<b>${esc(o.t.slice(...x))}</b>${esc(o.t.slice(x[1]))}` : esc(o.t);
  }
  S.W.classList.toggle('sucht', !!t);
  S.W.lastChild.textContent = t ? `${t}: ${T.size} ${T.size === 1 ? 'Eintrag' : 'Einträge'}` : '';
  if (T.size) { markiere(S.an[0]); roll(S.an[0], S.an[S.an.length - 1], true); }
}
function tippe(k) {
  const alt = S.text, lang = performance.now() - S.zeit > PAUSE;
  S.zeit = performance.now();
  if (treffer(alt + k).length) leuchte(alt + k);
  else if (alt === k) { const L = S.an, o = L[(L.indexOf(S.akt) + 1) % L.length]; markiere(o); roll(o); }  // derselbe Buchstabe noch einmal: der nächste
  else if (lang && treffer(k).length) leuchte(k);
}
function markiere(o) {
  S.akt?.el.classList.remove('akt');
  S.akt = o;
  o.el.classList.add('akt');
  S.L.setAttribute('aria-activedescendant', o.el.id);
}
// a bis b ins Bild holen; passt nicht alles, kommt a nach oben, mit einer Zeile davor
function roll(a, b = a, oben) {
  const L = S.L, von = a.el.offsetTop - 6, bis = b.el.offsetTop + b.el.offsetHeight + 6;
  if (von >= L.scrollTop && bis <= L.scrollTop + L.clientHeight) return;
  L.scrollTop = oben ? von - a.el.offsetHeight : von < L.scrollTop ? von : bis - L.clientHeight;
}
function weiter(n) {
  const L = S.text ? S.an : S.O.filter(o => !o.aus), o = L[Math.max(0, Math.min(L.length - 1, L.indexOf(S.akt) + n))];
  if (o) { markiere(o); roll(o); }
}

function platz(neu) {
  const {sel, W, L} = S, r = sel.getBoundingClientRect(), H = innerHeight, B = document.documentElement.clientWidth;
  if (!r.width || r.bottom < 8 || r.top > H - 8) return zu();  // das Feld ist aus dem Bild gerollt
  if (neu) {
    const unten = H - r.bottom - 14, oben = r.top - 14;
    S.hoch = unten < Math.min(L.scrollHeight, 280) && oben > unten;
    L.style.maxHeight = Math.max(110, Math.min(420, S.hoch ? oben : unten)) + 'px';
    W.style.minWidth = Math.min(r.width, B - 16) + 'px';
    W.style.width = W.offsetWidth + 'px';  // bleibt beim Tippen gleich breit
  }
  W.style.left = Math.max(8, Math.min(r.left, B - W.offsetWidth - 8)) + 'px';
  W.style.top = (S.hoch ? r.top - 6 - W.offsetHeight : r.bottom + 6) + 'px';
}
function auf(sel) {
  zu();
  sel.focus({preventScroll: true});  // ein Betrag im Feld davor wird dabei übernommen, bevor die Einträge gelesen werden
  const O = [], W = document.createElement('div');
  const zeile = opt => {
    const t = opt.text.trim();
    return `<div role="option" id="wf-${O.push({opt, t, aus: opt.disabled}) - 1}" aria-selected="${opt.selected}"${opt.disabled ? ' aria-disabled="true"' : ''}>${esc(t)}</div>`;
  };
  W.id = 'wahlfeld'; W.className = 'wf';
  W.innerHTML = `<div class="wfl" role="listbox" tabindex="-1" aria-label="${esc((sel.getAttribute('aria-label') || sel.labels[0]?.textContent || '').trim())}">${[...sel.children].map(c =>
    c.tagName === 'OPTGROUP' ? `<div role="group" aria-label="${esc(c.label)}"><div class="wfg" aria-hidden="true">${esc(c.label)}</div>${[...c.children].map(zeile).join('')}</div>` : zeile(c)).join('')}</div><p class="sr" role="status"></p>`;
  if (!O.length) return;
  (sel.closest('dialog') || document.body).append(W);  // über einem offenen Fenster (Einstellungen) liegt nur, was darin steht
  const L = W.firstChild;
  for (const o of O) o.el = document.getElementById('wf-' + O.indexOf(o));
  S = {sel, W, L, O, an: [], akt: null, text: '', zeit: 0, hoch: false};
  sel.classList.add('wfauf');
  platz(true);
  const wahl = O.find(o => o.opt.selected) || O[0];
  markiere(wahl); L.scrollTop = wahl.el.offsetTop - (L.clientHeight - wahl.el.offsetHeight) / 2;
  L.addEventListener('keydown', taste);
  L.addEventListener('blur', () => zu());
  W.addEventListener('mousedown', e => e.preventDefault());  // die Tastatur bleibt bei der Liste
  W.addEventListener('mousemove', e => {  // nur echte Bewegung: Beim Tippen rollt die Liste unter der ruhenden Maus weg
    const o = unter(e), ort = e.screenX + ' ' + e.screenY;
    if (S && o && !o.aus && S.maus !== undefined && S.maus !== ort && o !== S.akt) markiere(o);
    if (S) S.maus = ort;
  });
  W.addEventListener('click', e => nimm(unter(e)));
  L.focus({preventScroll: true});
}
const unter = e => { const el = e.target.closest?.('[role=option]'); return el && S?.O.find(o => o.el === el); };
function zu(zurueck) {
  if (!S) return;
  const {sel, W} = S;
  S = null;
  sel.classList.remove('wfauf');
  if (zurueck) sel.focus({preventScroll: true});
  W.remove();
}
function nimm(o) {
  if (!S || !o || o.aus) return;
  const {sel} = S;
  zu(true);
  // Sind die Einträge inzwischen neu geschrieben worden, zählt der mit demselben Wert
  const opt = sel.contains(o.opt) ? o.opt : [...sel.options].find(x => x.value === o.opt.value);
  if (!opt || opt.selected) return;
  opt.selected = true;
  for (const a of ['input', 'change']) sel.dispatchEvent(new Event(a, {bubbles: true}));
}

const WEGE = {ArrowDown: () => weiter(1), ArrowUp: () => weiter(-1), PageDown: () => weiter(8), PageUp: () => weiter(-8), Home: () => weiter(-1e9), End: () => weiter(1e9),
  Enter: () => nimm(S.akt), Escape: () => zu(true), Backspace: () => { if (S.text) leuchte(S.text.slice(0, -1)); }};
function taste(e) {
  if (e.ctrlKey || e.metaKey) return;
  if (e.key === 'Tab') return nimm(S.akt);  // übernimmt; der Browser geht dann vom Feld aus weiter
  if (WEGE[e.key]) WEGE[e.key]();
  else if (e.key === ' ' && !S.text) nimm(S.akt);
  else if (e.key.length === 1) tippe(falt(e.key));
  else return;
  e.preventDefault(); e.stopPropagation();
}
const meins = x => x instanceof HTMLSelectElement && !x.disabled && !x.multiple && x.size < 2 && !APFEL;
document.addEventListener('pointerdown', e => {
  finger = e.pointerType !== 'mouse';
  if (S && !S.W.contains(e.target) && e.target !== S.sel) zu();
}, true);
document.addEventListener('mousedown', e => {
  if (e.button || finger || !meins(e.target)) return;
  e.preventDefault();  // sonst käme die Liste des Browsers
  if (S?.sel === e.target) return zu(true);
  auf(e.target);
  if (S) S.zug = true;  // gedrückt halten, zum Eintrag ziehen, loslassen
});
document.addEventListener('mouseup', e => { if (S?.zug) { S.zug = false; nimm(unter(e)); } });
document.addEventListener('keydown', e => {
  const k = e.key, zeichen = k.length === 1 && k !== ' ' && !e.altKey;
  if (S || !meins(e.target) || e.ctrlKey || e.metaKey || !(zeichen || [' ', 'Enter', 'ArrowDown', 'ArrowUp', 'F4'].includes(k))) return;
  e.preventDefault();
  auf(e.target);
  if (S && zeichen) tippe(falt(k));
});
addEventListener('scroll', e => { if (S && !S.W.contains(e.target)) platz(); }, {capture: true, passive: true});
addEventListener('resize', () => zu());
addEventListener('ansicht', () => zu());
}
