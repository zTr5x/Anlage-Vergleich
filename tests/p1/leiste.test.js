// Seitenleiste am Computer und Tablet schmal. Sie klappt über dem Inhalt aus, wenn die Maus darüber fährt (auch an
// Geräten mit Touch-Bildschirm) oder der Finger nach rechts über sie wischt; der Pfeil oben fixiert sie und löst sie wieder.
const {seite, ok, ende} = require('./hilfe');
const mass = p => p.evaluate(() => ({sb: Math.round(document.getElementById('sb').getBoundingClientRect().width),
  spalte: Math.round(document.querySelector('.spalte').getBoundingClientRect().left), weit: document.getElementById('sb').classList.contains('weit'),
  auf: document.getElementById('sb').classList.contains('auf'), fest: document.documentElement.dataset.leiste === 'fest'}));
const nahe = (a, b) => Math.abs(a - b) <= 2;
async function warteAuf(p, f, ms) { const t0 = Date.now(); let m; while (Date.now() - t0 < ms) { m = await mass(p); if (f(m)) return m; await p.waitForTimeout(40); } return m; }
const pfeil = p => p.evaluate(() => {
  const b = document.getElementById('sbpin');
  if (!b) return {fehlt: true};
  const r = b.getBoundingClientRect(), cs = getComputedStyle(b);
  return {sichtbar: r.width > 0 && r.height > 0 && cs.visibility !== 'hidden', links: Math.round(r.left), rechts: Math.round(r.right),
    oben: Math.round(r.top), name: b.getAttribute('aria-label') || '', text: b.textContent.trim(), dreh: getComputedStyle(b.querySelector('svg')).transform};
});
// Wischen mit einem Finger: echte Touch-Ereignisse über das DevTools-Protokoll
async function wischen(s, [x0, y0], [x1, y1]) {
  const cdp = await s.ctx.newCDPSession(s.page);
  await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x: x0, y: y0}]});
  for (let i = 1; i <= 8; i++) {
    await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{x: x0 + (x1 - x0) * i / 8, y: y0 + (y1 - y0) * i / 8}]});
    await s.page.waitForTimeout(16);
  }
  await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []});
  await cdp.detach();
}
(async () => {
  {
    const s = await seite();
    const p = s.page;
    const m0 = await mass(p);
    ok('start_schmal', nahe(m0.sb, 72) && nahe(m0.spalte, 72), JSON.stringify(m0));
    const f0 = await pfeil(p);
    ok('pfeil_in_schmaler_leiste', f0.sichtbar && f0.links >= 0 && f0.rechts <= 73 && f0.oben < 140 && /fixieren/i.test(f0.name), JSON.stringify(f0));
    await p.mouse.move(36, 450);
    const m1 = await warteAuf(p, m => nahe(m.sb, 252), 400);
    ok('hover_breit_ohne_sprung', nahe(m1.sb, 252) && m1.spalte === m0.spalte, `vorher=${JSON.stringify(m0)} nachher=${JSON.stringify(m1)}`);
    await p.mouse.move(900, 450);
    const m2 = await warteAuf(p, m => nahe(m.sb, 72), 800);
    ok('weg_schmal', nahe(m2.sb, 72), JSON.stringify(m2));
    // Fixieren: ein Klick auf den Pfeil, danach bleibt die Leiste offen, auch nach dem Neuladen
    await p.click('#sbpin', {timeout: 3000}).catch(() => {});
    await p.mouse.move(900, 450);
    await p.waitForTimeout(700);
    const m3 = await mass(p), f3 = await pfeil(p);
    await p.reload(); await p.waitForTimeout(1500);
    const m4 = await mass(p);
    ok('pfeil_fixiert', m3.fest && nahe(m3.sb, 252) && nahe(m3.spalte, 252) && /einklappen/i.test(f3.name) && /Einklappen/.test(f3.text)
      && f3.dreh.startsWith('matrix(-1') && m4.fest && nahe(m4.sb, 252) && nahe(m4.spalte, 252),
      `nachKlick=${JSON.stringify(m3)} pfeil=${JSON.stringify(f3)} nachLaden=${JSON.stringify(m4)}`);
    // Lösen: noch ein Klick auf den Pfeil
    await p.click('#sbpin', {timeout: 3000}).catch(() => {});
    await p.mouse.move(900, 450);
    const m5 = await warteAuf(p, m => nahe(m.sb, 72) && nahe(m.spalte, 72), 900);
    const f5 = await pfeil(p);
    ok('pfeil_loest', !m5.fest && nahe(m5.sb, 72) && nahe(m5.spalte, 72) && /fixieren/i.test(f5.name) && f5.dreh === 'none',
      `${JSON.stringify(m5)} pfeil=${JSON.stringify(f5)}`);
    await s.zu('maus');
  }
  {
    const s = await seite();
    const p = s.page;
    let ziel = false;
    for (let i = 0; i < 12 && !ziel; i++) {
      await p.keyboard.press('Tab');
      ziel = await p.evaluate(() => document.activeElement === document.querySelector('.sbnav a'));
    }
    await p.waitForTimeout(300);
    const m = await mass(p);
    ok('tastatur', ziel && m.weit, `fokusAufErstemLink=${ziel} ${JSON.stringify(m)}`);
    await s.zu('tastatur');
  }
  {
    // Tablet quer (Touch-Bildschirm): Maus bzw. Trackpad, Finger und Pfeil
    const s = await seite({device: 'iPad Pro 11 landscape'});
    const p = s.page;
    const fein = await p.evaluate(() => matchMedia('(hover: hover) and (pointer: fine)').matches);
    await p.mouse.move(36, 450);
    const h1 = await warteAuf(p, m => m.weit && nahe(m.sb, 252), 700);
    await p.mouse.move(900, 450);
    const h2 = await warteAuf(p, m => !m.weit && nahe(m.sb, 72), 900);
    ok('touchgeraet_maus_hover', h1.weit && nahe(h1.sb, 252) && !h2.weit && nahe(h2.sb, 72), `feineMaus=${fein} drueber=${JSON.stringify(h1)} weg=${JSON.stringify(h2)}`);
    await wischen(s, [30, 520], [190, 526]);
    const w1 = await warteAuf(p, m => m.weit, 600);
    ok('wischen_auf', w1.weit && nahe(w1.sb, 252) && nahe(w1.spalte, 72), JSON.stringify(w1));
    await wischen(s, [200, 520], [40, 516]);
    const w2 = await warteAuf(p, m => !m.weit && nahe(m.sb, 72), 600);
    ok('wischen_zu', !w2.weit && nahe(w2.sb, 72), JSON.stringify(w2));
    await p.tap('.sbnav a[href="#fonds"]');
    await p.waitForTimeout(800);
    const hash = await p.evaluate(() => location.hash);
    ok('tippen_oeffnet_bereich', hash === '#fonds', `hash=${hash}`);
    await p.tap('#sbpin', {timeout: 3000}).catch(() => {});
    const t1 = await warteAuf(p, m => m.fest && nahe(m.sb, 252) && nahe(m.spalte, 252), 900);
    await p.tap('#sbpin', {timeout: 3000}).catch(() => {});
    const t2 = await warteAuf(p, m => !m.fest && nahe(m.sb, 72) && nahe(m.spalte, 72), 900);
    ok('pfeil_tippen', t1.fest && nahe(t1.sb, 252) && nahe(t1.spalte, 252) && !t2.fest && nahe(t2.sb, 72) && nahe(t2.spalte, 72),
      `fixiert=${JSON.stringify(t1)} geloest=${JSON.stringify(t2)}`);
    await s.zu('tablet');
  }
  {
    const s = await seite({device: 'iPhone 13'});
    const p = s.page;
    await p.tap('#navbtn');
    await p.waitForTimeout(600);
    const m = await mass(p), f = await pfeil(p);
    ok('handy_unveraendert', m.auf && m.sb > 250 && !f.sichtbar, `${JSON.stringify(m)} pfeil=${JSON.stringify(f)}`);
    await wischen(s, [250, 420], [60, 424]);
    const z = await warteAuf(p, x => !x.auf, 800);
    ok('handy_wischen_zu', !z.auf, JSON.stringify(z));
    await s.zu('handy');
  }
  {
    // Niedriges Fenster mit echten Bildlaufbalken (wie unter Windows): die schmale Leiste zeigt keinen Balken,
    // der den Symbolen Platz wegnimmt; aufgeklappt darf er wieder da sein.
    const s = await seite({w: 1280, h: 700, balken: true});
    const p = s.page;
    await p.mouse.move(900, 400);
    await p.waitForTimeout(600);
    const balken = () => p.evaluate(() => { const sb = document.getElementById('sb'), cs = getComputedStyle(sb);
      return {balken: sb.offsetWidth - sb.clientWidth - parseFloat(cs.borderLeftWidth) - parseFloat(cs.borderRightWidth),
        rollbar: sb.scrollHeight > sb.clientHeight, weit: sb.classList.contains('weit')}; });
    const b = await balken();
    ok('kurz_ohne_balken', b.balken === 0 && b.rollbar && !b.weit, JSON.stringify(b));
    await s.zu('kurz_ohne_balken');
  }
  ende();
})().catch(e => { console.log('FAIL absturz: ' + e.message); process.exit(1); });
