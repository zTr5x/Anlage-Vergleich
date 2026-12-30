// Auswahlfelder am Computer: Das Feld klappt auf wie gewohnt. Tippt man dabei los, leuchten die Einträge auf, die so anfangen; mit jedem
// Buchstaben werden es weniger, Enter nimmt den Treffer. Eine Suchzeile gibt es nicht. Am Handy bleibt die Auswahl des Geräts.
process.env.EXPORT = process.env.EXPORT_FONDS || 'live-export-voll';
const {seite, ok, ende} = require('./hilfe');
const RUHIG = {lokal: {v: 2, modus: 'dunkel', bewegung: false, t: 5}};
const kurz = x => JSON.stringify(x)?.slice(0, 460);
const falt = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss').replace(/\s/g, ' ');
const eintraege = (p, id) => p.evaluate(id => [...document.getElementById(id).options].map(o => o.text.replace(/\s+/g, ' ').trim()), id);
const wert = (p, id) => p.evaluate(id => { const s = document.getElementById(id); return [s.value, s.selectedOptions[0].text.replace(/\s+/g, ' ').trim()]; }, id);
// Die aufgeklappte Liste, null wenn keine da ist
const liste = p => p.evaluate(() => {
  const W = document.getElementById('wahlfeld'), L = W?.querySelector('[role=listbox]');
  if (!L) return null;
  const O = [...L.querySelectorAll('[role=option]')], l = L.getBoundingClientRect(), t = o => o ? o.textContent.replace(/\s+/g, ' ').trim() : '';
  const da = o => { const r = o.getBoundingClientRect(); return r.top >= l.top - 1 && r.bottom <= l.bottom + 1; }, akt = document.getElementById(L.getAttribute('aria-activedescendant') || '-');
  return {texte: O.map(t), an: O.filter(o => o.classList.contains('an')).map(t), fett: O.map(o => o.querySelector('.an b, b')?.textContent).filter(Boolean),
    akt: t(akt), aktDa: !!akt && da(akt), wahl: O.filter(o => o.getAttribute('aria-selected') === 'true').map(t), felder: W.querySelectorAll('input, textarea, [contenteditable]').length,
    fokus: document.activeElement === L, name: L.getAttribute('aria-label'), melde: W.querySelector('[role=status]')?.textContent || '', oben: L.scrollTop,
    // was man wirklich liest: alles bis auf die Ansage für Vorleseprogramme
    sicht: [...W.children].filter(x => !x.classList.contains('sr') || x.getBoundingClientRect().width > 1).flatMap(x => x.innerText.split('\n')).map(s => s.replace(/\s+/g, ' ').trim()).filter(Boolean)};
});
const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// zählt, wie oft das Feld eine Änderung meldet
const horche = (p, id) => p.evaluate(id => { window.__m = []; for (const a of ['input', 'change']) document.getElementById(id).addEventListener(a, e => window.__m.push(a + (e.bubbles ? '' : '!') + ':' + e.target.value)); }, id);

const LAEUFE = {
  // Der Wunsch selbst: Fonds, Feld „Anbieter“
  async anbieter() {
    const s = await seite({hash: '#fonds', w: 1280, h: 900, warte: 2600}, RUHIG), p = s.page;
    const L = await eintraege(p, 'fkvg'), U = L.filter(t => falt(t).startsWith('u'));
    await horche(p, 'fkvg');
    await p.click('#fkvg');
    const a = await liste(p);
    ok('klappt_auf_wie_gewohnt', !!a && gleich(a.texte, L) && a.fokus && gleich(a.wahl, [L[0]]) && a.akt === L[0] && L.length > 40 && /Anbieter/.test(a.name), kurz([a && {...a, texte: a.texte.length, sicht: 0}, L.length]));
    ok('keine_suchzeile', !!a && a.felder === 0 && a.an.length === 0 && gleich(a.sicht, L), kurz(a && [a.felder, a.an, a.sicht.length]));
    await p.keyboard.press('u');
    const b = await liste(p);
    ok('u_laesst_alle_mit_u_aufleuchten', !!b && U.length > 1 && gleich(b.an, U) && b.akt === U[0] && b.aktDa && b.texte.length === L.length && b.fett.every(x => falt(x) === 'u'), kurz([U, b && {...b, texte: 0, sicht: 0}]));
    ok('auch_dann_keine_suchzeile', !!b && b.felder === 0 && gleich(b.sicht, L) && new RegExp(`\\b${U.length}\\b`).test(b.melde), kurz(b && [b.felder, b.sicht.length, b.melde]));
    let n = U.length, stufen = [n], gut = true;
    for (const k of 'nion') { await p.keyboard.press(k); const x = await liste(p); gut = gut && !!x && x.an.length <= n && x.an.length > 0 && x.aktDa && x.akt === x.an[0]; n = x?.an.length; stufen.push(n); }
    const c = await liste(p);
    ok('wird_mit_jedem_buchstaben_enger', gut && n === 1 && /^Union Investment/.test(c?.akt), kurz([stufen, c?.akt]));
    await p.keyboard.press('Enter'); await p.waitForTimeout(500);
    const w = await wert(p, 'fkvg'), m = await p.evaluate(() => window.__m), f = await p.evaluate(() => document.activeElement.id);
    ok('enter_nimmt_den_treffer', await liste(p) === null && w[0] === 'Union Investment' && f === 'fkvg' && gleich(m, ['input:Union Investment', 'change:Union Investment']), kurz([w, m, f]));
    const zeilen = await p.evaluate(() => [...document.querySelectorAll('#fliste > li')].slice(0, 12).map(x => x.innerText.replace(/\s+/g, ' ')));
    ok('liste_ist_gefiltert', zeilen.length > 5 && zeilen.every(z => /Uni|Union/.test(z)), kurz(zeilen.map(z => z.slice(0, 40))));
    // Noch einmal auf: Die Wahl ist markiert und im Bild, Escape lässt alles wie es war
    await p.click('#fkvg'); const d = await liste(p);
    ok('wieder_auf_mit_der_wahl', !!d && /^Union Investment/.test(d.akt) && d.aktDa && gleich(d.wahl, [d.akt]) && !d.an.length, kurz(d && [d.akt, d.aktDa, d.wahl]));
    await p.keyboard.press('d'); await p.keyboard.press('Escape');
    ok('escape_aendert_nichts', await liste(p) === null && (await wert(p, 'fkvg'))[0] === 'Union Investment' && (await p.evaluate(() => window.__m.length)) === 2 && await p.evaluate(() => document.activeElement.id) === 'fkvg', kurz(await wert(p, 'fkvg')));
    await s.zu('anbieter');
  },

  // Tastatur: Buchstabe auf dem geschlossenen Feld, Löschen, Pfeile, Vertipper, neuer Anfang nach einer Pause
  async tasten() {
    const s = await seite({hash: '#fonds', w: 1280, h: 900, warte: 2600}, RUHIG), p = s.page;
    const L = await eintraege(p, 'fkvg'), mit = t => L.filter(x => falt(x).startsWith(t) && x !== L[0]);
    await p.focus('#fkvg'); await p.keyboard.press('d');
    let x = await liste(p);
    ok('buchstabe_klappt_auf', !!x && mit('d').length > 1 && gleich(x.an, mit('d')) && x.akt === mit('d')[0], kurz(x && [x.an, x.akt]));
    await p.keyboard.press('ArrowDown'); x = await liste(p);
    ok('pfeil_geht_zum_naechsten_treffer', x?.akt === mit('d')[1], kurz(x?.akt));
    await p.keyboard.press('ArrowUp'); await p.keyboard.press('ArrowUp'); x = await liste(p);
    ok('pfeil_bleibt_bei_den_treffern', x?.akt === mit('d')[0], kurz(x?.akt));
    await p.keyboard.press('d'); x = await liste(p);
    ok('gleicher_buchstabe_geht_weiter', x?.akt === mit('d')[1] && gleich(x.an, mit('d')), kurz(x?.akt));
    await p.keyboard.press('e'); await p.keyboard.press('k'); x = await liste(p); const dek = mit('dek');
    ok('weiter_getippt', dek.length > 0 && gleich(x?.an, dek), kurz(x?.an));
    await p.keyboard.press('q'); x = await liste(p);
    ok('vertipper_zaehlt_nicht', gleich(x?.an, dek), kurz(x?.an));
    await p.keyboard.press('Backspace'); await p.keyboard.press('Backspace'); x = await liste(p);
    ok('ruecktaste_macht_wieder_weiter', gleich(x?.an, mit('d')), kurz(x?.an));
    await p.keyboard.press('Backspace'); x = await liste(p);
    ok('alles_geloescht', !!x && x.an.length === 0 && x.melde === '', kurz(x && [x.an, x.melde]));
    await p.keyboard.type('dek'); await p.waitForTimeout(1700); await p.keyboard.press('x'); x = await liste(p);
    ok('nach_einer_pause_neu', mit('x').length > 0 && gleich(x?.an, mit('x')), kurz(x?.an));
    await p.keyboard.press('Escape'); await p.keyboard.press('ArrowDown'); x = await liste(p);
    ok('pfeil_klappt_auf', !!x && x.akt === L[0] && !x.an.length, kurz(x?.akt));
    await p.keyboard.press('End'); x = await liste(p); const e = x?.akt; await p.keyboard.press('Home'); const h = (await liste(p))?.akt; await p.keyboard.press('PageDown'); const pd = (await liste(p))?.akt;
    ok('ende_anfang_blaettern', e === L.at(-1) && x.aktDa && h === L[0] && L.indexOf(pd) >= 5, kurz([e, h, pd]));
    // Tab übernimmt und geht zum nächsten Feld
    await p.keyboard.type('ama'); await p.keyboard.press('Tab'); await p.waitForTimeout(300);
    const t = await p.evaluate(() => [document.getElementById('fkvg').value, document.activeElement.id]);
    ok('tab_uebernimmt_und_geht_weiter', falt(t[0]).startsWith('ama') === mit('ama').length > 0 && t[1] === 'fregion' && await liste(p) === null, kurz([t, mit('ama')]));
    // Ein Wort mitten im Namen, wenn kein Name so anfängt; Leerzeichen gehören dazu
    await p.focus('#fkvg'); await p.keyboard.type('investment p'); x = await liste(p);
    const innen = L.filter(y => /investment p/i.test(y));
    ok('wort_im_namen', innen.length ? gleich(x?.an, innen) : !!x, kurz([x?.an, innen]));
    await p.keyboard.press('Escape');
    // Strg-Kürzel und F-Tasten gehören dem Browser
    await p.focus('#fkvg'); await p.keyboard.press('Control+c'); await p.keyboard.press('F2');
    ok('kuerzel_klappen_nicht_auf', await liste(p) === null, '');
    await s.zu('tasten');
  },

  // Maus: zeigen, wählen, daneben klicken, Mausrad
  async maus() {
    const s = await seite({hash: '#fonds', w: 1280, h: 900, warte: 2600}, RUHIG), p = s.page;
    const L = await eintraege(p, 'fkvg'); await horche(p, 'fkvg');
    const ort = q => p.evaluate(q => { const r = document.querySelector(q).getBoundingClientRect(); return {x: r.left, y: r.top, w: r.width, h: r.height, u: r.bottom, r: r.right}; }, q);
    await p.click('#fkvg');
    const f = await ort('#fkvg'), w = await ort('#wahlfeld');
    ok('liegt_am_feld', Math.abs(w.x - f.x) < 2 && w.w >= f.w - 1 && (Math.abs(w.y - f.u - 6) < 3 || Math.abs(f.y - w.u - 6) < 3) && w.y >= 0 && w.u <= 900, kurz([f, w]));
    await p.click('#fkvg');
    ok('noch_ein_klick_klappt_zu', await liste(p) === null && (await p.evaluate(() => window.__m.length)) === 0, '');
    await p.click('#fkvg'); await p.mouse.click(8 + w.r + 40 > 1270 ? 90 : w.r + 40, w.y + 80);
    ok('klick_daneben_klappt_zu', await liste(p) === null && (await wert(p, 'fkvg'))[0] === '' && (await p.evaluate(() => window.__m.length)) === 0, kurz(await wert(p, 'fkvg')));
    await p.click('#fkvg');
    const y0 = await p.evaluate(() => scrollY);
    await p.mouse.move(w.x + 60, w.y + 120); await p.mouse.wheel(0, 260); await p.waitForTimeout(250);
    const a = await liste(p), y1 = await p.evaluate(() => scrollY);
    ok('mausrad_blaettert_nur_die_liste', !!a && a.oben > 100 && y0 === y1, kurz([a?.oben, y0, y1]));
    await p.mouse.move(w.x + 64, w.y + 160); await p.waitForTimeout(60);
    const b = await liste(p), unter = await p.evaluate(([x, y]) => document.elementFromPoint(x, y).closest('[role=option]').textContent.replace(/\s+/g, ' ').trim(), [w.x + 64, w.y + 160]);
    ok('zeigen_markiert', b?.akt === unter && L.includes(unter), kurz([b?.akt, unter]));
    await p.mouse.click(w.x + 64, w.y + 160); await p.waitForTimeout(300);
    ok('klick_waehlt', await liste(p) === null && (await wert(p, 'fkvg'))[1] === unter && (await p.evaluate(() => window.__m.map(x => x.split(':')[0]).join())) === 'input,change', kurz([await wert(p, 'fkvg'), unter]));
    // Gedrückt halten, zum Eintrag ziehen, loslassen
    await p.mouse.move(f.x + 40, f.y + 20); await p.mouse.down(); const d = await ort('#wahlfeld'), da = await p.evaluate(([x, y]) => document.elementFromPoint(x, y).closest('[role=option]').textContent.replace(/\s+/g, ' ').trim(), [d.x + 60, d.y + 150]);
    await p.mouse.move(d.x + 60, d.y + 140); await p.mouse.move(d.x + 60, d.y + 150); await p.mouse.up(); await p.waitForTimeout(250);
    ok('ziehen_und_loslassen', await liste(p) === null && (await wert(p, 'fkvg'))[1] === da && da !== unter, kurz([await wert(p, 'fkvg'), da]));
    // Tippen, während die Maus über der Liste ruht: Der Treffer bleibt markiert, auch wenn die Liste unter der Maus wegrollt
    await p.click('#fkvg'); await p.mouse.move(w.x + 70, w.y + 200); await p.keyboard.type('un'); await p.waitForTimeout(300);
    const c = await liste(p);
    ok('ruhende_maus_stoert_nicht', c?.akt === c?.an[0] && /^Un/.test(c?.akt), kurz([c?.akt, c?.an]));
    // Rollt die Seite, bleibt die Liste am Feld; ist das Feld aus dem Bild, klappt sie zu
    await p.evaluate(() => scrollBy({top: 60, behavior: 'instant'})); await p.waitForTimeout(120);
    const f2 = await ort('#fkvg'), w2 = await p.evaluate(() => { const r = document.getElementById('wahlfeld')?.getBoundingClientRect(); return r && {y: r.top, u: r.bottom}; });
    ok('bleibt_am_feld', !!w2 && (Math.abs(w2.y - f2.u - 6) < 3 || Math.abs(f2.y - w2.u - 6) < 3), kurz([f2, w2]));
    await p.evaluate(() => scrollBy({top: 1600, behavior: 'instant'})); await p.waitForTimeout(120);
    ok('feld_weg_liste_zu', await liste(p) === null, '');
    // Bereich gewechselt: zu
    await p.evaluate(() => scrollTo({top: 0, behavior: 'instant'})); await p.click('#fkvg'); await p.evaluate(() => { location.hash = 'krypto'; }); await p.waitForTimeout(400);
    ok('bereich_gewechselt_liste_zu', await liste(p) === null, '');
    await s.zu('maus');
  },

  // Zwischenüberschriften (Regierungsbezirke, Arten von Herausgebern) bleiben und zählen nicht als Einträge
  async gruppen() {
    const s = await seite({hash: '#festgeld', w: 1280, h: 900, warte: 2400}, RUHIG), p = s.page;
    for (const [h, id, tipp] of [['festgeld', 'fgort', 'm'], ['anleihen', 'anem', 'b']]) {
      await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(1400);
      if (h === 'anleihen') { await p.evaluate(() => document.getElementById('angr-alle').click()); await p.waitForTimeout(500); }  // „Emittent“ gibt es bei „Alle“
      await p.locator('#' + id).scrollIntoViewIfNeeded(); await p.waitForTimeout(200);
      const G = await p.evaluate(id => [...document.querySelectorAll('#' + id + ' optgroup')].map(g => [g.label.replace(/\s+/g, ' ').trim(), g.querySelectorAll('option').length]), id), L = await eintraege(p, id);
      await p.click('#' + id);
      const a = await liste(p), g = await p.evaluate(() => [...document.querySelectorAll('#wahlfeld [role=group]')].map(x => [x.getAttribute('aria-label').replace(/\s+/g, ' ').trim(), x.querySelectorAll('[role=option]').length]));
      ok('gruppen_' + id, G.length > 2 && gleich(g, G) && gleich(a?.texte, L) && G.every(([n]) => a.sicht.includes(n)), kurz([G, g]));
      await p.keyboard.press(tipp);
      const b = await liste(p), soll = L.slice(1).filter(t => falt(t).startsWith(tipp));
      ok('gruppen_tippen_' + id, soll.length > 1 && gleich(b?.an, soll) && b.aktDa, kurz([b?.an, soll]));
      await p.keyboard.press('Enter'); await p.waitForTimeout(400);
      ok('gruppen_wahl_' + id, (await wert(p, id))[1] === soll[0], kurz([await wert(p, id), soll[0]]));
    }
    await s.zu('gruppen');
  },

  // Jedes Auswahlfeld der Seite: klappt auf, passt ins Fenster, zeigt alle Einträge und die Wahl; ein anderer Eintrag kommt an
  async alle() {
    const s = await seite({hash: '#start', w: 1280, h: 760, warte: 2200}, RUHIG), p = s.page, schlecht = [], gesehen = new Set();
    const pruefe = async (wo, sel) => {
      const ids = await p.evaluate(sel => [...document.querySelectorAll(sel + ' select')].filter(e => e.checkVisibility()).map(e => e.id), sel);
      for (const id of ids) {
        if (gesehen.has(id)) continue; gesehen.add(id);
        const nein = x => schlecht.push(`${wo} #${id}: ${x}`), q = '#' + id;
        for (const block of ['center', 'end']) {
          await p.evaluate(([id, block]) => document.getElementById(id).scrollIntoView({block, behavior: 'instant'}), [id, block]); await p.waitForTimeout(90);
          const L = await eintraege(p, id), w0 = await wert(p, id);
          await p.click(q);
          const a = await liste(p), r = await p.evaluate(() => { const r = document.getElementById('wahlfeld')?.getBoundingClientRect(); return r && [r.left, r.top, innerWidth - r.right, innerHeight - r.bottom, r.height].map(Math.round); });
          if (!a) { nein('klappt nicht auf'); break; }
          if (!gleich(a.texte, L)) nein('andere Einträge');
          if (!gleich(a.wahl, [w0[1]]) || a.akt !== w0[1] || !a.aktDa) nein('Wahl nicht markiert: ' + kurz([a.wahl, a.akt, w0[1], a.aktDa]));
          if (r.some(x => x < 0) || r[4] < Math.min(L.length, 3) * 44) nein('passt nicht ins Fenster: ' + r);
          if (!a.name) nein('ohne Namen');
          if (block === 'center' || L.length < 2) { await p.keyboard.press('Escape'); continue; }
          await p.keyboard.press(w0[1] === L.at(-1) ? 'Home' : 'End'); const ziel = (await liste(p)).akt;
          await p.keyboard.press('Enter'); await p.waitForTimeout(260);
          const w1 = await p.evaluate(id => { const s = document.getElementById(id); return s && [s.value, s.selectedOptions[0]?.text.replace(/\s+/g, ' ').trim(), document.activeElement === s]; }, id);
          if (!w1 || w1[1] !== ziel) nein('Wahl kommt nicht an: ' + kurz([w1, ziel]));
          else if (!w1[2]) nein('Fokus ist weg');
        }
      }
    };
    for (const h of ['tagesgeld', 'festgeld', 'bausparen', 'rente', 'altersvorsorge', 'rentenversicherung', 'lebensversicherung', 'risikoleben', 'berufsunfaehigkeit', 'fonds', 'fonds-ie00b4l5y983', 'aktienanleihen', 'anleihen', 'edelmetalle', 'krypto', 'ratenkredit', 'baufinanzierung']) {
      await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(900);
      // Filter, Steuer- und Inflationsrechner aufklappen: Darin stecken weitere Felder
      await p.evaluate(() => { for (const b of document.querySelectorAll('.views > :not([hidden]) :is(#fbtn, .stxk), [id^=v-]:not([hidden]) :is(#fbtn, .stxk)')) if (b.getAttribute('aria-expanded') === 'false') b.click(); document.getElementById('angr-alle')?.click(); }); await p.waitForTimeout(400);
      await pruefe(h, '[id^=v-]:not([hidden])');
    }
    await p.click('#sbkonto'); await p.waitForTimeout(400);
    await pruefe('einstellungen', '#einst');
    ok('alle_auswahlfelder', schlecht.length === 0 && gesehen.size >= 24 && gesehen.has('anem') && gesehen.has('es-est') && gesehen.has('rrendite'), `${gesehen.size} Felder: ${schlecht.slice(0, 6).join(' | ').slice(0, 900)}`);
    // Escape in der Liste schließt nur die Liste, nicht das Fenster darunter
    await p.locator('#es-est').scrollIntoViewIfNeeded(); await p.click('#es-est'); const da = !!(await liste(p)); await p.keyboard.press('Escape'); await p.waitForTimeout(100);
    ok('einstellungen_bleiben_offen', da && await liste(p) === null && await p.evaluate(() => document.getElementById('einst').open), kurz(da));
    await s.zu('alle');
  },

  // Handy und Tablet: antippen öffnet die Auswahl des Geräts, unsere Liste bleibt weg
  async finger() {
    for (const device of ['iPhone 13', 'Pixel 7']) {
      const s = await seite({hash: '#fonds', device, warte: 2600}, RUHIG), p = s.page, n = device.split(' ')[0];
      await p.locator('#fkvg').scrollIntoViewIfNeeded(); await p.waitForTimeout(200);
      const vorher = await p.evaluate(() => { window.__d = null; document.addEventListener('mousedown', e => { if (e.target.id === 'fkvg') window.__d = e.defaultPrevented; }); return document.getElementById('fkvg').value; });
      await p.tap('#fkvg'); await p.waitForTimeout(250);
      ok('finger_eigene_auswahl_' + n, await liste(p) === null && await p.evaluate(() => window.__d) !== true, kurz([await p.evaluate(() => window.__d), vorher]));
      await p.selectOption('#fkvg', 'Union Investment'); await p.waitForTimeout(300);
      ok('finger_wahl_' + n, (await wert(p, 'fkvg'))[0] === 'Union Investment', kurz(await wert(p, 'fkvg')));
      await s.zu('finger');
    }
  },

  // Lesbar in allen Farben: normale, leuchtende, markierte und blasse Einträge
  async lesbar() {
    for (const [modus, thema] of [['dunkel', ''], ['hell', ''], ['dunkel', 'pink'], ['hell', 'orange'], ['dunkel', 'gruen']]) {
      const s = await seite({hash: '#fonds', w: 1280, h: 900, warte: 2400}, {lokal: {v: 2, modus, ...(thema && {thema}), bewegung: false, t: 5}}), p = s.page;
      await p.click('#fkvg');
      const messen = () => p.evaluate(() => {
        const c = document.createElement('canvas').getContext('2d', {willReadFrequently: true});
        const rgb = (...L) => { c.clearRect(0, 0, 1, 1); for (const x of L) { c.fillStyle = x; c.fillRect(0, 0, 1, 1); } return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3); };
        const lum = v => { const [r, g, b] = v.map(x => { x /= 255; return x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
        const k = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
        const W = document.getElementById('wahlfeld'), grund = getComputedStyle(W).backgroundColor, misch = (a, b, o) => a.map((x, i) => x * o + b[i] * (1 - o));
        return [...W.querySelectorAll('[role=option]')].map(o => { const s = getComputedStyle(o), f = rgb(grund, s.backgroundColor), g = rgb(grund), d = +s.opacity;
          return {an: o.classList.contains('an'), akt: o.id === W.querySelector('[role=listbox]').getAttribute('aria-activedescendant'), kon: +k(misch(rgb(grund, s.backgroundColor, s.color), g, d), misch(f, g, d)).toFixed(2), ab: +k(misch(f, g, d), g).toFixed(2), px: parseFloat(s.fontSize), h: Math.round(o.getBoundingClientRect().height), grund: f.join()}; });
      });
      const a = await messen(); await p.keyboard.press('d'); const b = await messen(), an = b.filter(x => x.an), aus = b.filter(x => !x.an);
      const t = modus + (thema ? '_' + thema : '');
      ok('lesbar_' + t, a.every(x => x.kon >= 7 && x.px >= 15 && x.h >= 44) && an.every(x => x.kon >= 4.5) && aus.every(x => x.kon >= 3), kurz([Math.min(...a.map(x => x.kon)), Math.min(...an.map(x => x.kon)), Math.min(...aus.map(x => x.kon)), a[0]]));
      // Es leuchtet wirklich: eigene Fläche hinter den Treffern, die Markierung hebt sich noch einmal ab
      ok('leuchtet_' + t, an.length > 1 && an.every(x => x.ab >= 1.18) && new Set(an.map(x => x.grund)).size === 2 && aus.every(x => x.ab < 1.05) && Math.min(...an.map(x => x.kon)) > 1.6 * Math.max(...aus.map(x => x.kon)) * .75, kurz([an.slice(0, 2), aus[0]]));
      await s.zu('lesbar');
    }
  },

  // Schmales Fenster am Computer: Die Liste ragt nirgends hinaus, auch bei langen Einträgen
  async schmal() {
    const s = await seite({hash: '#fonds', w: 420, h: 700, warte: 2600}, RUHIG), p = s.page;
    for (const id of ['fkvg', 'fsort', 'fregion']) {
      await p.locator('#' + id).scrollIntoViewIfNeeded(); await p.click('#' + id);
      const r = await p.evaluate(() => { const r = document.getElementById('wahlfeld')?.getBoundingClientRect(), L = document.querySelector('#wahlfeld [role=listbox]'); return r && {l: r.left, r: innerWidth - r.right, o: r.top, u: innerHeight - r.bottom, quer: L.scrollWidth - L.clientWidth, seite: document.documentElement.scrollWidth - innerWidth}; });
      ok('schmal_' + id, !!r && r.l >= 0 && r.r >= 0 && r.o >= 0 && r.u >= 0 && r.quer <= 0 && r.seite <= 0, kurz(r));
      await p.keyboard.press('Escape');
    }
    await s.zu('schmal');
  },
};

(async () => {
  const nur = process.env.NUR ? process.env.NUR.split(',') : Object.keys(LAEUFE);
  for (const n of nur) await LAEUFE[n]();
  ende();
})();
