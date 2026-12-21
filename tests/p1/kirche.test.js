// Einstellungen: Ein Klick oder Tipp auf Schalter und Auswahlknöpfe darf das Fenster nicht verschieben.
// Fehler war: Beim Wechsel des Kirchensteuersatzes (8 % / 9 %) rutschte der ganze Inhalt nach oben, unten blieb eine leere Fläche.
const {seite, ok, ende} = require('./hilfe');

// Ein Element nur im Inhaltsbereich des Fensters ins Bild holen (nicht das Fenster selbst rollen).
const insBild = (p, sel) => p.evaluate(sel => {
  const b = document.querySelector('#einst .dlgbody'), e = document.querySelector(sel);
  b.scrollTop += e.getBoundingClientRect().top - b.getBoundingClientRect().top - 120;
}, sel);
const lage = (p, sel) => p.evaluate(sel => ({
  fenster: document.getElementById('einst').scrollTop,
  oben: Math.round(document.querySelector(sel).getBoundingClientRect().top)}), sel);

async function pruefe(geraet, opts, druecken) {
  const s = await seite(opts);
  const p = s.page;
  await p.evaluate(() => window.anlageRahmen.einstellungen());
  await p.waitForTimeout(700);
  // Nichts darf aus dem Fenster herausragen, sonst lässt es sich selbst verschieben.
  const f = await p.evaluate(() => { const d = document.getElementById('einst'); return {sh: d.scrollHeight, ch: d.clientHeight}; });
  ok(`${geraet}_fenster_ohne_ueberstand`, f.sh <= f.ch + 1, JSON.stringify(f));
  for (const [was, sel, id, soll] of [
    ['satz8', 'label[for=es-s8]', 'es-s8', true],
    ['satz9', 'label[for=es-s9]', 'es-s9', true],
    ['kirche_aus', 'label[for=es-ki]', 'es-ki', null],
    ['kirche_an', 'label[for=es-ki]', 'es-ki', null],
    ['thema', 'label[for=et-gruen]', 'et-gruen', true]]) {
    if (!was.startsWith('kirche_an')) { await insBild(p, sel); await p.waitForTimeout(300); }
    const vorher = await lage(p, sel);
    const an0 = await p.evaluate(id => document.getElementById(id).checked, id);
    await druecken(p, sel);
    await p.waitForTimeout(400);
    const nachher = await lage(p, sel);
    const an = await p.evaluate(id => document.getElementById(id).checked, id);
    const stimmt = soll === null ? an !== an0 : an === soll;
    ok(`${geraet}_${was}_bleibt_stehen`, nachher.fenster === 0 && Math.abs(nachher.oben - vorher.oben) <= 2 && stimmt,
      `vorher=${JSON.stringify(vorher)} nachher=${JSON.stringify(nachher)} gewaehlt=${an}`);
    if (id === 'es-ki') {
      // Ohne Kirchensteuer bleibt die Satz-Zeile stehen, ist aber gesperrt; mit Kirchensteuer wieder wählbar.
      const z = await p.evaluate(() => ({sichtbar: !document.getElementById('es-satzrow').hidden,
        gesperrt: document.getElementById('es-s8').disabled && document.getElementById('es-s9').disabled}));
      ok(`${geraet}_${was}_satzzeile`, z.sichtbar && z.gesperrt === !an, JSON.stringify(z) + ' kirche=' + an);
    }
  }
  await s.zu(geraet);
}

(async () => {
  await pruefe('pc', {w: 1280, h: 900, theme: 'dark'}, (p, sel) => p.click(sel));
  await pruefe('handy', {device: 'iPhone 13', theme: 'dark'}, (p, sel) => p.tap(sel));
  ende();
})().catch(e => { console.log('FAIL absturz: ' + e.message); process.exit(1); });
