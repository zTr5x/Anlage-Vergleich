// Task 2: sechs Farbthemen für die ganze Seite statt „Chartfarben“, lesbar in Hell und Dunkel.
const {seite, ok, ende} = require('./hilfe');
const THEMEN = ['blau', 'gruen', 'orange', 'tuerkis', 'violett', 'pink'];
// Liest Farben so, wie der Browser sie zeichnet (light-dark() und color-mix() aufgelöst), als [r,g,b]
const farben = (page, thema, modus, namen) => page.evaluate(({thema, modus, namen}) => {
  const r = document.documentElement;
  if (thema === 'blau') delete r.dataset.thema; else r.dataset.thema = thema;
  r.dataset.modus = modus;
  const cv = document.createElement('canvas'); cv.width = cv.height = 1;
  const g = cv.getContext('2d', {willReadFrequently: true});
  const p = document.createElement('i'); document.body.appendChild(p);
  const aus = {};
  for (const n of namen) {
    p.style.color = `var(${n})`;
    const css = getComputedStyle(p).color;
    g.clearRect(0, 0, 1, 1); g.fillStyle = '#000'; g.fillStyle = css; g.fillRect(0, 0, 1, 1);
    aus[n] = [...g.getImageData(0, 0, 1, 1).data].slice(0, 3);
  }
  p.remove();
  return aus;
}, {thema, modus, namen});
const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const kontrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
(async () => {
  const s = await seite();
  const p = s.page;
  const anz = await p.evaluate(() => ({n: document.querySelectorAll('#ethema input[name=thema]').length,
    farben: !!document.getElementById('sbfarben'), epal: !!document.getElementById('epal')}));
  ok('sechs_themen', anz.n === 6 && !anz.farben && !anz.epal, JSON.stringify(anz));

  // Umschalten wie ein Mensch: Einstellungen öffnen, Pink anklicken, neu laden
  let w = 'nicht geprüft';
  if (anz.n === 6) {
    await p.evaluate(() => window.anlageRahmen.einstellungen());
    await p.waitForTimeout(500);
    await p.click('label[for=et-pink]');
    await p.waitForTimeout(600);
    const t1 = await p.evaluate(() => document.documentElement.dataset.thema);
    await p.reload(); await p.waitForTimeout(1500);
    const t2 = await p.evaluate(() => document.documentElement.dataset.thema);
    const gewaehlt = await p.evaluate(() => document.getElementById('et-pink').checked);
    w = `vorher=${t1} nachLaden=${t2} angehakt=${gewaehlt}`;
    ok('wechsel', t1 === 'pink' && t2 === 'pink' && gewaehlt, w);
  } else ok('wechsel', false, w);

  const NAMEN = ['--blue', '--ink', '--mut', '--bg', '--card', '--s1', '--up', '--down', '--red'];
  const F = {};
  for (const t of THEMEN) for (const m of ['hell', 'dunkel']) F[t + '_' + m] = await farben(p, t, m, NAMEN);
  const gleich = (a, b) => a.join() === b.join();
  const anders = [];
  for (const t of THEMEN.slice(1)) for (const m of ['hell', 'dunkel']) {
    if (gleich(F[t + '_' + m]['--s1'], F['blau_' + m]['--s1'])) anders.push(t + '/' + m + ' --s1 wie Blau');
    if (gleich(F[t + '_' + m]['--blue'], F['blau_' + m]['--blue'])) anders.push(t + '/' + m + ' --blue wie Blau');
  }
  ok('farben_anders', !anders.length, anders.join(', '));

  for (const t of THEMEN) for (const m of ['hell', 'dunkel']) {
    const f = F[t + '_' + m], schlecht = [];
    for (const vorne of ['--blue', '--ink', '--mut']) for (const hinten of ['--bg', '--card']) {
      const k = kontrast(f[vorne], f[hinten]);
      if (k < 4.5) schlecht.push(`${vorne} auf ${hinten} ${k.toFixed(2)}`);
    }
    ok(`kontrast_${t}_${m}`, !schlecht.length, schlecht.join(', '));
  }

  const fest = [];
  for (const t of THEMEN.slice(1)) for (const m of ['hell', 'dunkel']) for (const n of ['--up', '--down', '--red'])
    if (!gleich(F[t + '_' + m][n], F['blau_' + m][n])) fest.push(`${t}/${m} ${n}`);
  ok('gewinn_verlust_fest', !fest.length, fest.join(', '));
  await s.zu('themen');
  ende();
})().catch(e => { console.log('FAIL absturz: ' + e.message); process.exit(1); });
