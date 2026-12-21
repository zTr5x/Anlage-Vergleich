// Task 3: Seitenleiste am Computer schmal, klappt beim Überfahren über dem Inhalt aus, lässt sich anheften.
const {seite, ok, ende} = require('./hilfe');
const mass = p => p.evaluate(() => ({sb: Math.round(document.getElementById('sb').getBoundingClientRect().width),
  spalte: Math.round(document.querySelector('.spalte').getBoundingClientRect().left), weit: document.getElementById('sb').classList.contains('weit')}));
const nahe = (a, b) => Math.abs(a - b) <= 2;
async function warteAuf(p, f, ms) { const t0 = Date.now(); let m; while (Date.now() - t0 < ms) { m = await mass(p); if (f(m)) return m; await p.waitForTimeout(40); } return m; }
(async () => {
  {
    const s = await seite();
    const p = s.page;
    const m0 = await mass(p);
    ok('start_schmal', nahe(m0.sb, 72) && nahe(m0.spalte, 72), JSON.stringify(m0));
    await p.mouse.move(36, 450);
    const m1 = await warteAuf(p, m => nahe(m.sb, 252), 400);
    ok('hover_breit_ohne_sprung', nahe(m1.sb, 252) && m1.spalte === m0.spalte, `vorher=${JSON.stringify(m0)} nachher=${JSON.stringify(m1)}`);
    await p.mouse.move(900, 450);
    const m2 = await warteAuf(p, m => nahe(m.sb, 72), 800);
    ok('weg_schmal', nahe(m2.sb, 72), JSON.stringify(m2));
    // Anheften: Leiste aufklappen, Knopf oben drücken
    await p.mouse.move(36, 450);
    await warteAuf(p, m => nahe(m.sb, 252), 600);
    let m3 = {}, gedrueckt = null, m4 = {};
    if (await p.$('#sbpin')) {
      await p.click('#sbpin');
      await p.mouse.move(900, 450);
      await p.waitForTimeout(700);
      m3 = await mass(p);
      gedrueckt = await p.getAttribute('#sbpin', 'aria-pressed');
      await p.reload(); await p.waitForTimeout(1500);
      m4 = await mass(p);
    }
    ok('anheften', nahe(m3.sb, 252) && nahe(m3.spalte, 252) && gedrueckt === 'true' && nahe(m4.sb, 252) && nahe(m4.spalte, 252),
      `nachKlick=${JSON.stringify(m3)} aria=${gedrueckt} nachLaden=${JSON.stringify(m4)}`);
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
    const s = await seite({device: 'iPad Pro 11 landscape'});
    const p = s.page;
    const sichtbar = await p.evaluate(() => { const b = document.getElementById('sbweit'); if (!b) return false; const r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(b).visibility !== 'hidden'; });
    let weit = false, hash = '';
    if (sichtbar) {
      await p.tap('#sbweit');
      await p.waitForTimeout(500);
      weit = (await mass(p)).weit;
      await p.tap('.sbnav a[href="#fonds"]');
      await p.waitForTimeout(800);
      hash = await p.evaluate(() => location.hash);
    }
    ok('tablet_ohne_hover', sichtbar && weit && hash === '#fonds', `knopfSichtbar=${sichtbar} weit=${weit} hash=${hash}`);
    await s.zu('tablet');
  }
  {
    const s = await seite({device: 'iPhone 13'});
    const p = s.page;
    await p.tap('#navbtn');
    await p.waitForTimeout(600);
    const auf = await p.evaluate(() => document.getElementById('sb').classList.contains('auf'));
    const breite = await p.evaluate(() => Math.round(document.getElementById('sb').getBoundingClientRect().width));
    ok('handy_unveraendert', auf && breite > 250, `auf=${auf} breite=${breite}`);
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
