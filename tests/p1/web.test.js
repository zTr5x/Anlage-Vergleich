// Öffentliche Website, Task 3: Im Artifact bleibt alles wie vorher. Teile nur fürs Web (.nur-web) sind versteckt,
// der Konto-Teil der Einstellungen ist sichtbar, und die Steuerung der öffentlichen Seite gibt es hier nicht.
const {seite, ok, ende} = require('./hilfe');
(async () => {
  const s = await seite({hash: '#tagesgeld', warte: 2000});
  const p = s.page;
  const r = await p.evaluate(() => ({
    nurWeb: [...document.querySelectorAll('.nur-web')].map(e => getComputedStyle(e).display),
    steuerung: typeof window.anlageSteuerung,
    ort: document.documentElement.dataset.ort || '',
  }));
  ok('nur_web_versteckt', r.nurWeb.length > 0 && r.nurWeb.every(d => d === 'none'), JSON.stringify(r.nurWeb));
  ok('keine_steuerung', r.steuerung === 'undefined' && r.ort === '', JSON.stringify(r));
  await p.click('#sbkonto');
  await p.waitForTimeout(600);
  const konto = await p.evaluate(() => {
    const k = document.querySelector('section[aria-labelledby=ekh]');
    return k ? {display: getComputedStyle(k).display, sichtbar: k.checkVisibility()} : null;
  });
  ok('konto_sichtbar', !!konto && konto.display !== 'none' && konto.sichtbar, JSON.stringify(konto));
  await s.zu('web');
  ende();
})();
