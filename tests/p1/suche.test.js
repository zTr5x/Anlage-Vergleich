// Task 4: Suche in der Seitenleiste (Lupe auch in der schmalen Leiste); die Suche auf der Startseite geht weiter.
const {seite, ok, ende} = require('./hilfe');
// Misst jede Option der Liste. Ist sie unter dem sichtbaren Teil der Leiste, wird nur die Leiste senkrecht gescrollt
// (kein scrollIntoView: das würde auch waagrecht abgeschnittene Inhalte „sichtbar“ machen).
const messen = (p, liste) => p.evaluate(id => {
  const sb = document.getElementById('sb');
  const L = [...document.querySelectorAll(`#${id} [role=option]`)].map(li => {
    let r = li.getBoundingClientRect();
    const s = sb.getBoundingClientRect();
    if (r.bottom > s.bottom) sb.scrollTop += r.bottom - s.bottom + 4;
    else if (r.top < s.top) sb.scrollTop -= s.top - r.top + 4;
    r = li.getBoundingClientRect();
    const s2 = sb.getBoundingClientRect();
    const mitte = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2);
    const gut = r.height > 0 && r.left >= Math.max(0, s2.left) - 1 && r.right <= Math.min(innerWidth, s2.right) + 1
      && r.top >= -1 && r.bottom <= innerHeight + 1 && li.contains(mitte);
    return {t: li.textContent.trim().slice(0, 30), gut, r: [r.left, r.top, r.right, r.bottom].map(Math.round), s: [s2.left, s2.right].map(Math.round)};
  });
  return {L, quer: sb.scrollLeft};
}, liste);
const zustand = p => p.evaluate(() => ({weit: document.getElementById('sb').classList.contains('weit'),
  fokus: document.activeElement?.id || '', hash: location.hash, zu: document.getElementById('sbsbox')?.hidden}));
(async () => {
  {
    const s = await seite();
    const p = s.page;
    const lupe = await p.$('#sblupe');
    const vorher = await zustand(p);
    let nach = {};
    if (lupe) { await p.click('#sblupe'); await p.waitForTimeout(400); nach = await zustand(p); }
    ok('lupe_oeffnet', lupe && !vorher.weit && nach.weit && nach.fokus === 'sbsuche', `lupe=${!!lupe} vorher=${JSON.stringify(vorher)} nachher=${JSON.stringify(nach)}`);
    let m = {L: []};
    if (nach.fokus === 'sbsuche') { await p.keyboard.type('Deka'); await p.waitForTimeout(500); m = await messen(p, 'sbsliste'); }
    const schlecht = m.L.filter(o => !o.gut);
    ok('treffer', m.L.length >= 1 && !schlecht.length && m.quer === 0, `anzahl=${m.L.length} quer=${m.quer} abgeschnitten=${JSON.stringify(schlecht.slice(0, 3))}`);
    // Maus verlässt die Leiste, während man die Treffer liest: Leiste und Treffer bleiben sichtbar
    await p.mouse.move(900, 450);
    await p.waitForTimeout(700);
    const z = await zustand(p);
    const m2 = m.L.length ? await messen(p, 'sbsliste') : {L: []};
    ok('offen_beim_lesen', z.weit && m2.L.length >= 1 && m2.L.every(o => o.gut), `zustand=${JSON.stringify(z)} anzahl=${m2.L.length}`);
    // Mit der Tastatur wählen
    const h0 = await p.evaluate(() => location.hash);
    if (m.L.length) { await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); await p.waitForTimeout(900); }
    const z2 = await zustand(p);
    ok('waehlen', m.L.length && z2.hash !== h0 && z2.zu === true, `vorher=${h0} nachher=${JSON.stringify(z2)}`);
    await s.zu('leiste');
  }
  {
    const s = await seite();
    const p = s.page;
    await p.click('#gsuche');
    await p.keyboard.type('Deka');
    await p.waitForTimeout(500);
    const n = await p.$$eval('#gsliste [role=option]', l => l.length);
    ok('startseite_geht_noch', n >= 1, `optionen=${n}`);
    await s.zu('startseite');
  }
  {
    // Unter 1100 px bleibt das Menü wie bisher: keine Suche in der Leiste
    const s = await seite({device: 'iPhone 13'});
    const p = s.page;
    await p.tap('#navbtn');
    await p.waitForTimeout(600);
    const sichtbar = await p.evaluate(() => { const e = document.getElementById('sbs'); return !!e && e.getBoundingClientRect().height > 0; });
    ok('handy_ohne_leistensuche', !sichtbar, `sichtbar=${sichtbar}`);
    await s.zu('handy');
  }
  ende();
})().catch(e => { console.log('FAIL absturz: ' + e.message); process.exit(1); });
