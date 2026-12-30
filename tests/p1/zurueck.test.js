// Das Rädchen links in der Leiste, in der Zeile „Fixieren“ ganz rechts, setzt alles zurück, was man auf der Seite gemacht hat. „Rückgängig“ holt es wieder.
// Jeder Bereich wird kräftig verstellt (jedes Feld, zwei Zeilen offen) und muss danach aussehen wie frisch geöffnet.  NUR=ort,tagesgeld,… führt einzelne Durchgänge aus.
process.env.EXPORT = process.env.EXPORT_FONDS || 'live-export-voll';
const {seite, ok, ende, SCHLIMM} = require('./hilfe');
const RUHIG = {lokal: {v: 2, modus: 'dunkel', bewegung: false, t: 5}};
const kurz = x => (typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 1100);
const geh = async (p, hash, warte = 700) => { await p.evaluate(h => { location.hash = h; }, hash); await p.waitForTimeout(warte); };

// Was man in einem Bereich sieht: jedes Feld mit seinem Wert, jeder Schalter, alles Aufgeklappte und der ganze Text. Wartet, bis sich nichts mehr ändert
const bild = (p, sel) => p.evaluate(async sel => {
  const einmal = () => {
    const W = document.querySelector(sel), F = {}, n = {};
    for (const e of W.querySelectorAll('input, select, textarea, button[aria-pressed], button[aria-expanded], [role=tab], details')) {
      if (e.closest('.stx, .inf')) continue;  // die beiden Rechner haben ihren eigenen Durchgang
      const wahl = e.type === 'radio' || e.type === 'checkbox';
      let k = e.id || `${e.tagName} ${e.name || ''} ${wahl ? e.value : ''} ${JSON.stringify(e.dataset)} ${e.className}`;
      n[k] = (n[k] || 0) + 1;
      if (n[k] > 1) k += ' #' + n[k];
      F[k] = e.tagName === 'DETAILS' ? e.open : wahl ? e.checked : 'value' in e && e.tagName !== 'BUTTON' ? e.value : ['pressed', 'expanded', 'selected'].map(a => e.getAttribute('aria-' + a)).join('/');
    }
    return {F, T: W.innerText.replace(/[\u00a0\s]+/g, ' ').trim()};
  };
  let a = JSON.stringify(einmal()), ruhig = 0;
  for (let i = 0; i < 40 && ruhig < 2; i++) { await new Promise(r => setTimeout(r, 140)); const b = JSON.stringify(einmal()); ruhig = a === b ? ruhig + 1 : 0; a = b; }
  return JSON.parse(a);
}, sel);
// Wo sich zwei Bilder unterscheiden
function anders(a, b) {
  const L = [];
  for (const k of new Set([...Object.keys(a.F), ...Object.keys(b.F)])) if (a.F[k] !== b.F[k]) L.push(`${k}: ${JSON.stringify(a.F[k])} → ${JSON.stringify(b.F[k])}`);
  if (a.T !== b.T) { let i = 0; while (a.T[i] === b.T[i]) i++; L.push(`Text ab ${i}: „${a.T.slice(Math.max(0, i - 30), i + 70)}“ → „${b.T.slice(Math.max(0, i - 30), i + 70)}“`); }
  return L;
}
// Alles verstellen, was zu sehen ist: Auswahlfelder, Regler, Beträge, Suche, Schalter, Optionen; danach „mehr anzeigen“ und drei Zeilen auf. Die beiden Rechner haben ihren eigenen Durchgang
const verstellen = (p, sel) => p.evaluate(async sel => {
  const W = document.querySelector(sel), warte = ms => new Promise(r => setTimeout(r, ms)), fertig = new Set();
  const feuer = (e, ...T) => { for (const t of T) e.dispatchEvent(new Event(t, {bubbles: true})); };
  const da = e => e.isConnected && !e.disabled && !e.closest('.stx, .inf, .gpanel, .nur-claude') && (e.checkVisibility() || (/radio|checkbox/.test(e.type) && document.querySelector(`label[for="${CSS.escape(e.id)}"]`)?.checkVisibility()));
  const einmal = k => { if (fertig.has(k)) return false; fertig.add(k); return true; };
  for (let runde = 0; runde < 2; runde++) {
    for (const id of [...W.querySelectorAll('select[id]')].map(e => e.id)) {
      const e = document.getElementById(id);
      if (!e || !da(e) || e.options.length < 2 || !einmal(id)) continue;
      const o = [...e.options].filter(o => !o.disabled && o.value !== e.value);
      if (!o.length) continue;
      e.value = o[Math.min(1, o.length - 1)].value; feuer(e, 'input', 'change'); await warte(15);
    }
    for (const id of [...W.querySelectorAll('input[id]')].map(e => e.id)) {
      const e = document.getElementById(id);
      if (!e || !da(e) || e.type === 'hidden' || e.type === 'radio' || e.getAttribute('role') === 'combobox' || !einmal(id)) continue;
      if (e.type === 'checkbox') { if (e.dataset.cmp) continue; e.click(); }
      else if (e.type === 'range') { const a = +e.min, b = +e.max, v = +e.value; e.value = a + (b - a) * (v > (a + b) / 2 ? .3 : .7); feuer(e, 'input', 'change'); }
      else { e.value = e.type === 'search' ? 'an' : '12.345'; feuer(e, 'input', 'change'); e.dispatchEvent(new FocusEvent('focusout', {bubbles: true})); e.dispatchEvent(new FocusEvent('blur')); }
      await warte(15);
    }
    for (const name of new Set([...W.querySelectorAll('input[type=radio]')].map(e => e.name))) {
      if (name === 'dltab') continue;  // Ratenkredit oder Baufinanzierung: siehe adresse
      const L = [...W.querySelectorAll(`input[type=radio][name="${name}"]`)].filter(da), x = L.filter(e => !e.checked).pop();
      if (x && einmal('radio ' + name)) { x.click(); await warte(15); }
    }
    await warte(150);
  }
  for (const b of W.querySelectorAll('#alle, #fmehr, #aamehr, #avmehr, #akmehr, #analle, #fgalle')) if (da(b)) { b.click(); await warte(60); }
  const zeilen = () => [...W.querySelectorAll('button.bsk[aria-expanded=false], .more[aria-expanded=false], #fbtn[aria-expanded=false], #infobtn[aria-expanded=false], .vfm[aria-expanded=false]')].filter(e => !e.closest('.stx, .inf'));
  for (let i = 0; i < 3; i++) { const z = zeilen()[0]; if (!z) break; z.click(); await warte(60); }
  await warte(450);  // manche Bereiche speichern erst nach einem Moment
  return [...fertig];
}, sel);
// Das Rädchen drücken, wie man es am Computer tut: mit der Maus über die Leiste, dann ganz rechts in der Zeile
async function rad(p) {
  await p.mouse.move(1277, 450);
  if (!await p.locator('#sbzr').count()) return false;
  await p.hover('#sbpin');
  await p.click('#sbzr', {timeout: 3000}).catch(e => ok('rad_laesst_sich_druecken', false, String(e).slice(0, 300)));
  await p.mouse.move(1277, 450);
  await p.waitForTimeout(350);
  return true;
}
const zurueck = p => p.click('#hinweis button', {timeout: 2000}).then(() => true, () => false);

// Hash, Ausschnitt der Seite, wie viele Felder sich beim Verstellen mindestens ändern müssen
const BEREICHE = {
  start: ['start', '#v-start', 5], tagesgeld: ['tagesgeld', '#v-tagesgeld', 9], festgeld: ['festgeld', '#v-festgeld', 9], bausparen: ['bausparen', '#v-bauspar', 7],
  vorsorge: ['altersvorsorge', '#v-vorsorge', 18], rente: ['rente', '#v-rente', 25],
  versicherungen: ['versicherungen', '#v-versicherungen', 4], rv: ['rentenversicherung', '#v-rv', 14], lv: ['lebensversicherung', '#v-lv', 9], rlv: ['risikoleben', '#v-rlv', 11], bu: ['berufsunfaehigkeit', '#v-bu', 10], fonds: ['fonds', '#v-fonds', 7], fondsseite: ['fonds-ie00b4l5y983', '#v-detail', 8], aktien: ['aktien', '#v-aktien', 4],
  anleihen: ['anleihen', '#v-anleihen', 5], aktienanleihen: ['aktienanleihen', '#v-aa', 6], edelmetalle: ['edelmetalle', '#v-edelmetalle', 5], krypto: ['krypto', '#v-krypto', 5],
  ratenkredit: ['ratenkredit', '#v-darlehen', 6], baufinanzierung: ['baufinanzierung', '#v-darlehen', 6],
};
async function bereich(name) {
  const [hash, sel, min] = BEREICHE[name], s = await seite({hash: '#' + hash, w: 1280, h: 900, warte: 2400}, RUHIG), p = s.page;
  if (name === 'start') await p.evaluate(() => document.getElementById('fizu').click());  // der Finder ist zu Beginn zu
  const A = await bild(p, sel);
  if (name === 'start') { A.F.fizu = 'null/false/null'; await p.evaluate(() => document.getElementById('fizu').click()); await p.waitForTimeout(100); }
  const frisch = name === 'start' ? await bild(p, sel) : A;
  if (name === 'start') await p.evaluate(() => document.getElementById('fizu').click());
  await verstellen(p, sel);
  const B = await bild(p, sel), n = Object.keys(frisch.F).filter(k => frisch.F[k] !== B.F[k]).length;
  ok(name + '_ist_verstellt', n >= min && B.T !== frisch.T, `${n} Felder: ${kurz(anders(frisch, B))}`);
  // Erklärungen zum Aufklappen sind danach zu, „Rückgängig“ klappt sie nicht wieder auf
  await p.evaluate(sel => { for (const x of [...document.querySelectorAll(sel + ' details > summary')].slice(0, 3)) x.click(); }, sel);
  const lage = await p.evaluate(() => { scrollTo({top: 260, behavior: 'instant'}); return [scrollY, location.hash]; });
  const da = await rad(p), C = await bild(p, sel);
  ok(name + '_wie_frisch_geoeffnet', da && !anders(frisch, C).length, kurz(anders(frisch, C)));
  const danach = await p.evaluate(() => [scrollY, location.hash, document.documentElement.scrollHeight - innerHeight]);
  ok(name + '_bleibt_an_der_stelle', danach[1] === lage[1] && Math.abs(danach[0] - Math.min(lage[0], danach[2])) < 2, kurz([lage, danach]));
  const zr = await zurueck(p), E = await bild(p, sel);
  ok(name + '_rueckgaengig', zr && !anders(B, E).length, kurz(anders(B, E)));
  await rad(p);
  await p.waitForTimeout(500);
  await p.reload(); await p.waitForTimeout(2400);
  const F = await bild(p, sel);
  ok(name + '_auch_nach_neuladen', !anders(frisch, F).length, kurz(anders(frisch, F)));
  ok(name + '_ohne_programmreste', ![C, E, F].some(x => SCHLIMM.test(x.T)), '');
  await s.zu(name);
}

const LAEUFE = {
  // Wo das Rädchen sitzt und wann man es sieht
  async ort() {
    const s = await seite({hash: '#festgeld', w: 1280, h: 900, warte: 2000}, RUHIG), p = s.page;
    const lage = () => p.evaluate(() => {
      const k = e => { const r = e.getBoundingClientRect(); return {x: r.left, r: r.right, y: r.top, b: r.width, h: r.height, m: r.top + r.height / 2}; }, z = document.getElementById('sbzr'), sb = document.getElementById('sb');
      if (!z) return null;
      return {rad: k(z), pin: k(document.getElementById('sbpin')), leiste: k(sb), innen: sb.clientWidth, sicht: z.checkVisibility({visibilityProperty: true, opacityProperty: true}), name: z.getAttribute('aria-label'), titel: z.title,
        dreh: getComputedStyle(z.querySelector('svg')).transform, oben: !!document.elementFromPoint(k(z).x + k(z).b / 2, k(z).m)?.closest('#sbzr')};
    });
    await p.mouse.move(700, 400);
    const schmal = await lage();
    ok('schmale_leiste_ohne_rad', !!schmal && !schmal.sicht, kurz(schmal));
    if (!schmal) { await s.zu('ort'); return; }
    await p.hover('#sb'); await p.waitForTimeout(500);
    const weit = await lage();
    // in der Zeile „Fixieren“ ganz rechts, groß genug zum Treffen, nicht über dem Knopf daneben
    ok('in_der_zeile_fixieren_ganz_rechts', weit.sicht && weit.oben && Math.abs(weit.rad.m - weit.pin.m) < 2 && weit.innen - (weit.rad.r - weit.leiste.x) <= 16 && weit.rad.b >= 44 && weit.rad.h >= 44 && weit.pin.r <= weit.rad.x + .5 && weit.pin.b > 120, kurz(weit));
    ok('rad_sagt_was_es_tut', weit.name === 'Alles zurücksetzen' && weit.titel === 'Alles zurücksetzen', kurz(weit));
    // Fixieren geht wie bisher. Fixiert ist das Rädchen immer zu sehen, und es dreht sich nicht mit dem Pfeil um
    await p.click('#sbpin'); await p.mouse.move(700, 400); await p.waitForTimeout(500);
    const fest = await lage();
    ok('fixiert_immer_zu_sehen', fest.sicht && await p.evaluate(() => document.documentElement.dataset.leiste === 'fest') && fest.dreh === 'none' && Math.abs(fest.rad.m - fest.pin.m) < 2, kurz(fest));
    await p.click('#sbzr'); await p.waitForTimeout(250);
    ok('bleibt_fixiert', await p.evaluate(() => document.documentElement.dataset.leiste === 'fest' && JSON.parse(localStorage.getItem('anlageEinst')).leiste === 'fest'), '');
    // Tastatur: im schmalen Zustand ist das Rädchen kein Halt; offen ist es der nächste nach „Fixieren“
    await p.click('#sbpin'); await p.mouse.move(700, 400); await p.waitForTimeout(500);
    await p.evaluate(() => document.querySelector('.sbbrand').focus());
    await p.keyboard.press('Tab'); await p.waitForTimeout(350);
    const pin = await p.evaluate(() => document.activeElement.id);
    await p.keyboard.press('Tab');
    const z = await p.evaluate(() => document.activeElement.id);
    await p.keyboard.press('Enter'); await p.waitForTimeout(250);
    ok('mit_der_tastatur', pin === 'sbpin' && z === 'sbzr' && await p.evaluate(() => document.activeElement.id === 'sbzr' && !document.getElementById('hinweis').hidden), kurz([pin, z]));
    await s.zu('ort');
  },

  // Handy: im Menü an derselben Stelle, mit Text. Danach ist das Menü zu und die Meldung zu sehen
  async handy() {
    const s = await seite({hash: '#festgeld', device: 'iPhone 13', warte: 2200}, RUHIG), p = s.page;
    const A = await bild(p, '#v-festgeld');
    await verstellen(p, '#v-festgeld');
    await p.evaluate(() => window.scrollTo({top: 300, behavior: 'instant'}));
    await p.tap('#navbtn'); await p.waitForTimeout(500);
    const x = await p.evaluate(() => { const z = document.getElementById('sbzr'); if (!z) return null; z.scrollIntoView({block: 'nearest', behavior: 'instant'}); const r = z.getBoundingClientRect(), t = z.querySelector('.sbzt'); return {text: t?.innerText.trim(), sicht: t?.checkVisibility(), h: r.height, pin: getComputedStyle(document.getElementById('sbpin')).display, mitte: !!document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('#sbzr')}; });
    ok('handy_mit_text', !!x && x.sicht && x.text === 'Alles zurücksetzen' && x.h >= 44 && x.pin === 'none' && x.mitte, kurz(x));
    // Sie steht unten bei Hell/Dunkel und dem Konto: Ein zweiter Tipp auf den Menü-Knopf trifft sie nicht aus Versehen
    const ort = await p.evaluate(() => { const y = q => document.querySelector(q)?.getBoundingClientRect(), L = [...document.querySelectorAll('.sbnav a')].pop().getBoundingClientRect(), z = y('#sbzr'), f = y('.sbmodus'), n = y('#navbtn'); return z && {drunter: z.top >= L.bottom, davor: z.bottom <= f.top + 1, weg: z.top > n.bottom + 100}; });
    ok('handy_unten_bei_den_einstellungen', !!ort && ort.drunter && ort.davor && ort.weg, kurz(ort));
    if (x) await p.tap('#sbzr');
    await p.waitForTimeout(700);
    const y = await p.evaluate(() => { const h = document.getElementById('hinweis'), r = h?.getBoundingClientRect(); return {auf: document.getElementById('sb').classList.contains('auf'), text: h && !h.hidden ? h.innerText : '', frei: !!h && !!document.elementFromPoint(r.left + 20, r.top + r.height / 2)?.closest('#hinweis'), breit: document.documentElement.scrollWidth - innerWidth, rand: r && [r.left, innerWidth - r.right]}; });
    ok('handy_menue_zu_meldung_da', !y.auf && /Alles zurückgesetzt/.test(y.text) && /Rückgängig/.test(y.text) && y.frei && y.breit <= 0 && y.rand[0] >= 0 && y.rand[1] >= 0, kurz(y));
    const C = await bild(p, '#v-festgeld');
    ok('handy_wie_frisch', !anders(A, C).length, kurz(anders(A, C)));
    await s.zu('handy');
  },

  // Aussehen und Bedienung sind Einstellungen, keine Eingaben: Sie bleiben
  async bleibt() {
    const s = await seite({hash: '#krypto', w: 1280, h: 900, warte: 2200}, {lokal: {v: 2, modus: 'hell', thema: 'pink', leiste: 'fest', bewegung: false, eilWeg: 'abc', t: 5}}), p = s.page;
    const lies = () => p.evaluate(() => { const e = JSON.parse(localStorage.getItem('anlageEinst')), r = document.documentElement.dataset; return [e.modus, e.thema, e.leiste, e.bewegung, e.eilWeg, r.modus, r.thema, r.leiste, r.bewegung]; });
    const a = await lies();
    await verstellen(p, '#v-krypto'); await rad(p);
    const b = await lies();
    ok('aussehen_bleibt', JSON.stringify(a) === JSON.stringify(b) && b[1] === 'pink' && b[2] === 'fest', kurz([a, b]));
    await p.reload(); await p.waitForTimeout(1500);
    ok('aussehen_bleibt_nach_neuladen', JSON.stringify(await lies()) === JSON.stringify(a), kurz(await lies()));
    await s.zu('bleibt');
  },

  // Beide Rechner: zu, und ihre Werte wie am Anfang. Rückgängig bringt die Werte wieder, aufgeklappt wird dabei nichts
  async rechner() {
    const s = await seite({hash: '#festgeld', w: 1280, h: 900, warte: 2200}, RUHIG), p = s.page;
    const lies = () => p.evaluate(() => ({st: window.anlageSteuer.zustand(), inf: window.anlageInflation.zustand(), offen: [...document.querySelectorAll('.stx.gebaut, .inf.gebaut')].filter(e => !document.getElementById(e.id + '-b').hidden || e.classList.contains('auf')).map(e => e.id)}));
    const A = await lies();
    const klick = async id => { await p.evaluate(id => { const k = document.getElementById(id + '-k'); k.scrollIntoView({block: 'center', behavior: 'instant'}); k.click(); }, id); await p.waitForTimeout(200); };
    await klick('stx-fg'); await klick('inf-fg');
    const eigene = () => p.evaluate(() => document.getElementById('inf-fg-ij').value);
    const j0 = await eigene();
    await p.evaluate(() => {
      const f = (id, v, ...T) => { const e = document.getElementById(id); if (e.type === 'checkbox') e.click(); else { e.value = v; for (const t of T) e.dispatchEvent(new Event(t, {bubbles: true})); } };
      f('stx-fg-fb', '2000', 'change'); f('stx-fg-ki'); f('inf-fg-ir', '4', 'input', 'change'); f('inf-fg-is', '0.1', 'input', 'change'); f('inf-fg-ij', '20', 'input', 'change');
    });
    await p.waitForTimeout(250);
    const B = await lies(), j1 = await eigene();
    ok('rechner_verstellt', B.st.frei === 2000 && !B.st.kirche && B.inf.rate === 4 && B.inf.spar === .1 && B.offen.length === 2 && j1 === '20', kurz([B, j0, j1]));
    await rad(p);
    const C = await lies();
    ok('rechner_wie_am_anfang', JSON.stringify([C.st, C.inf]) === JSON.stringify([A.st, A.inf]) && !C.offen.length, kurz([A, C]));
    const l = await p.evaluate(() => JSON.parse(localStorage.getItem('anlageEinst')));
    ok('rechner_auch_gespeichert', l.steuer.frei === 1000 && l.steuer.kirche === true && l.infl.rate === 2, kurz(l));
    await klick('inf-fg');
    ok('eigene_dauer_vergessen', await eigene() === j0, kurz([j0, await eigene()]));
    await klick('inf-fg');
    await zurueck(p); await p.waitForTimeout(300);
    const E = await lies();
    ok('rechner_rueckgaengig', JSON.stringify([E.st, E.inf]) === JSON.stringify([B.st, B.inf]) && !E.offen.length, kurz([B, E]));
    // Selbst gewählte Teilfreistellung bei einem Fonds
    await geh(p, 'fonds-ie00b4l5y983', 1800);
    const tf = () => p.evaluate(() => document.getElementById('stx-fd-tf')?.value);
    const t0 = await tf();
    await p.evaluate(() => { const e = document.getElementById('stx-fd-tf'); e.value = '80'; e.dispatchEvent(new Event('change', {bubbles: true})); }); await p.waitForTimeout(200);
    const t1 = await tf(); await rad(p); await p.waitForTimeout(300);
    const t2 = await tf(); await zurueck(p); await p.waitForTimeout(300);
    ok('teilfreistellung_wie_am_anfang', t0 === '30' && t1 === '80' && t2 === '30' && await tf() === '80', kurz([t0, t1, t2, await tf()]));
    await s.zu('rechner');
  },

  // Vergleichsseite: Liste, Betrag, Dauer, Schalter und aufgeklappte Fragen
  async vergleich() {
    const s = await seite({hash: '#vergleich', w: 1280, h: 900, warte: 2600}, RUHIG), p = s.page;
    const A = await bild(p, '#v-vergleich'), n = () => p.evaluate(() => [document.querySelector('.sbnav a[data-nav=vergleich] .sbz').textContent, window.anlageVergleich.liste(), document.getElementById('cmpbar').hidden]);
    await p.evaluate(() => {
      const V = window.anlageVergleich, F = [...window.anlage.fonds.values()].filter(f => f.typ === 'ETF').slice(0, 2);
      for (const x of [{key: 'em:phys-gold'}, ...F.map(f => ({key: 'fd:' + f.isin, name: f.name}))]) V.setzen(x, true);
      V.setzen('em:phys-gold', false); V.setzen({key: 'kr:coin-btc', name: 'Bitcoin'}, true);  // so sind die Farben nicht einfach der Reihe nach
    });
    await p.waitForTimeout(700);
    await verstellen(p, '#v-vergleich');
    const B = await bild(p, '#v-vergleich'), b = await n();
    ok('vergleich_gefuellt', b[1].length === 3 && b[0] === '3' && B.F.vbetrag !== A.F.vbetrag && B.F.vnetto === true, kurz([b, B.F.vbetrag]));
    await rad(p);
    const C = await bild(p, '#v-vergleich'), c = await n();
    ok('vergleich_wieder_leer', !anders(A, C).length && !c[1].length && c[0] === '' && c[2], kurz([anders(A, C), c]));
    await zurueck(p);
    const E = await bild(p, '#v-vergleich'), e = await n();
    ok('vergleich_rueckgaengig', !anders(B, E).length && JSON.stringify(e) === JSON.stringify(b), kurz([anders(B, E), b, e]));
    // Der Balken unten in einem anderen Bereich geht auch weg
    await geh(p, 'fonds', 900);
    const f1 = await n(); await rad(p); const f2 = await n();
    ok('balken_unten_weg', !f1[2] && f2[2] && await p.evaluate(() => ![...document.querySelectorAll('#fliste input[data-cmp]')].some(c => c.checked)), kurz([f1, f2]));
    await p.reload(); await p.waitForTimeout(1800);
    ok('vergleich_leer_nach_neuladen', !(await n())[1].length, kurz(await n()));
    await s.zu('vergleich');
  },

  // Alle Bereiche nacheinander verstellt, einmal gedrückt: Jeder ist wieder wie am Anfang, auch die, die man gerade nicht sieht
  async alles() {
    const s = await seite({hash: '#start', w: 1280, h: 900, warte: 2800}, RUHIG), p = s.page, A = {}, L = Object.entries(BEREICHE).filter(([k]) => k !== 'start');
    for (const [k, [hash, sel]] of L) { await geh(p, hash, k === 'fondsseite' ? 1300 : 450); A[k] = await bild(p, sel); }
    for (const [, [hash, sel]] of L) { await geh(p, hash, 350); await verstellen(p, sel); }
    await geh(p, 'start', 500);
    await p.fill('#gsuche', 'gold'); await p.waitForTimeout(200);
    await rad(p);
    ok('suche_leer', await p.evaluate(() => document.getElementById('gsuche').value === '' && document.getElementById('gsbox')?.hidden !== false), '');
    const falsch = [], y = [];
    for (const [k, [hash, sel]] of L) {
      await geh(p, hash, k === 'fondsseite' ? 1300 : 350);
      y.push(await p.evaluate(() => scrollY));
      const d = anders(A[k], await bild(p, sel));
      if (d.length) falsch.push([k, d.slice(0, 4)]);
    }
    ok('alle_bereiche_wie_am_anfang', !falsch.length, kurz(falsch));
    ok('jeder_bereich_faengt_oben_an', y.every(v => v === 0), kurz(y));
    await s.zu('alles');
  },

  // Was in der Adresse steht, ist der Ort, an dem man ist: Dort bleibt man, alles andere ist wieder wie am Anfang
  async adresse() {
    const s = await seite({hash: '#darlehen', w: 1280, h: 900, warte: 2200}, RUHIG), p = s.page;
    const tab = () => p.evaluate(() => [document.querySelector('input[name=dltab]:checked').value, location.hash, document.getElementById('dl-bf').hidden]);
    const t0 = await tab();
    await p.evaluate(() => document.getElementById('dlt-bf').click()); await p.waitForTimeout(300);
    const t1 = await tab(); await rad(p); const t2 = await tab();
    ok('bleibt_bei_der_baufinanzierung', t0[0] === 'rk' && t1[0] === 'bf' && t1[1] === '#baufinanzierung' && JSON.stringify(t1) === JSON.stringify(t2), kurz([t0, t1, t2]));
    await geh(p, 'krypto', 500); await rad(p); await geh(p, 'darlehen', 700);
    ok('sonst_wieder_ratenkredit', (await tab())[0] === 'rk', kurz(await tab()));
    // Über einen Link mit eigener Auswahl gekommen: Die bleibt, und nur sie
    for (const [hash, wahl, anders] of [['silber', '#emm-silber', '#emm-platin'], ['ethereum', '#krc-eth', '#krc-sol'], ['aktien-dow', '#aki-dow', '#aki-sdax'], ['staatsanleihen', '#angr-staat', '#angr-firma']]) {
      await geh(p, hash, 900);
      const an = q => p.evaluate(q => document.querySelector(q).checked, q), a = await an(wahl);
      await p.evaluate(q => document.querySelector(q).click(), anders); await p.waitForTimeout(300);
      const b = await an(anders); await rad(p); await p.waitForTimeout(300);
      const c = await an(wahl); await zurueck(p); await p.waitForTimeout(300);
      ok('auswahl_aus_der_adresse_' + hash, a && b && c && await an(anders), kurz([a, b, c, await an(anders)]));
    }
    await s.zu('adresse');
  },

  // Zweimal gedrückt (Doppelklick): „Rückgängig“ bringt trotzdem das Eingestellte wieder, nicht den leeren Stand
  async doppelt() {
    const s = await seite({hash: '#edelmetalle', w: 1280, h: 900, warte: 2200}, RUHIG), p = s.page;
    await verstellen(p, '#v-edelmetalle');
    const B = await bild(p, '#v-edelmetalle');
    await p.hover('#sbpin'); await p.waitForTimeout(300);
    if (await p.locator('#sbzr').count()) await p.dblclick('#sbzr');
    await p.mouse.move(1277, 450); await p.waitForTimeout(300);
    const zr = await zurueck(p), E = await bild(p, '#v-edelmetalle');
    ok('doppelklick_verliert_nichts', zr && !anders(B, E).length, kurz(anders(B, E)));
    // Danach etwas Neues eingestellt und wieder gedrückt: Jetzt zählt das Neue
    await rad(p);
    await p.evaluate(() => { const e = document.getElementById('embetrag'); e.value = '7.000'; e.dispatchEvent(new Event('input', {bubbles: true})); }); await p.waitForTimeout(300);
    const N = await bild(p, '#v-edelmetalle');
    await rad(p); await zurueck(p);
    const F = await bild(p, '#v-edelmetalle');
    ok('rueckgaengig_gilt_dem_letzten_stand', !anders(N, F).length && F.F.embetrag === '7.000', kurz(anders(N, F)));
    await s.zu('doppelt');
  },

  // Mit Bewegung dreht sich das Rädchen einmal, ohne bleibt es still. Die Meldung bleibt lange genug für „Rückgängig“
  async bewegung() {
    for (const [name, an] of [['an', true], ['aus', false]]) {
      const s = await seite({hash: '#krypto', w: 1280, h: 900, warte: 2000}, {lokal: {...RUHIG.lokal, bewegung: an}}), p = s.page;
      if (!await p.locator('#sbzr').count()) { ok('rad_dreht_' + name, false, 'kein Rädchen'); await s.zu('bewegung'); continue; }
      await p.hover('#sbpin'); await p.waitForTimeout(400);
      const L = await p.evaluate(() => { document.getElementById('sbzr').click(); return document.querySelector('#sbzr svg').getAnimations().length; });
      ok('rad_dreht_' + name, an ? L > 0 : L === 0, String(L));
      if (!an) { await p.waitForTimeout(8000); ok('meldung_bleibt_lange_genug', await p.evaluate(() => !document.getElementById('hinweis').hidden), ''); }
      await s.zu('bewegung');
    }
  },
};
for (const k of Object.keys(BEREICHE)) LAEUFE[k] = () => bereich(k);

(async () => {
  const nur = (process.env.NUR || '').split(',').filter(Boolean);
  for (const [k, f] of Object.entries(LAEUFE)) if (!nur.length || nur.includes(k)) {
    try { await f(); } catch (e) { ok(k, false, String(e.stack || e).slice(0, 700)); }
  }
  ende();
})();
