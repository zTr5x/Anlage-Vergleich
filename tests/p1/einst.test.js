// Task 1: Start in Dunkel, Einstellungen Version 2, Anlage-Finder beim Öffnen zu.
const {seite, ok, ende} = require('./hilfe');
const modus = p => p.evaluate(() => document.documentElement.dataset.modus);
const finder = p => p.evaluate(() => ({zu: document.getElementById('fibox').classList.contains('zu'),
  inhaltWeg: document.getElementById('fiinhalt').hidden, aria: document.getElementById('fizu').getAttribute('aria-expanded')}));
const finderIstZu = f => f.zu && f.inhaltWeg && f.aria === 'false';
(async () => {
  {
    const s = await seite();
    const m = await modus(s.page);
    ok('frisch_dunkel', m === 'dunkel', 'modus=' + m);
    await s.zu('frisch_dunkel');
  }
  {
    const s = await seite({}, {lokal: {modus: 'auto', palette: 'beere', bewegung: true, t: 5}});
    const m = await modus(s.page), t = await s.page.evaluate(() => document.documentElement.dataset.thema);
    ok('alt_auto_wird_dunkel', m === 'dunkel' && t === 'pink', `modus=${m} thema=${t}`);
    await s.zu('alt_auto_wird_dunkel');
  }
  {
    const s = await seite({}, {lokal: {v: 2, modus: 'hell', t: 5}});
    const m = await modus(s.page);
    ok('v2_hell_bleibt', m === 'hell', 'modus=' + m);
    await s.zu('v2_hell_bleibt');
  }
  {
    const s = await seite({}, {lokal: {v: 2, modus: 'auto', t: 5}});
    const m = await modus(s.page);
    ok('v2_auto_bleibt', m === undefined, 'modus=' + m);
    await s.zu('v2_auto_bleibt');
  }
  {
    const s = await seite({}, {lokal: {v: 2, modus: 'dunkel', finderZu: false, t: 5}});
    const f = await finder(s.page);
    ok('finder_zu', finderIstZu(f), JSON.stringify(f));
    await s.zu('finder_zu');
  }
  {
    const s = await seite();
    await s.page.evaluate(() => window.anlageRahmen.einstellungen());
    await s.page.waitForTimeout(500);
    await s.page.click('label[for=em-hell]');
    await s.page.waitForTimeout(600);
    await s.page.reload();
    await s.page.waitForTimeout(1500);
    const m = await modus(s.page);
    const v = await s.page.evaluate(() => { try { return JSON.parse(localStorage.getItem('anlageEinst')).v; } catch { return null; } });
    ok('wahl_gespeichert', m === 'hell' && v === 2, `modus=${m} v=${v}`);
    await s.zu('wahl_gespeichert');
  }
  {
    const kt = Date.now() + 1e6;
    const s = await seite({}, {lokal: {v: 2, modus: 'hell', t: 1}, kontoDoc: {modus: 'auto', finderZu: false, bewegung: true, t: kt}});
    await s.page.waitForTimeout(1200);
    const m = await modus(s.page), f = await finder(s.page);
    const t = await s.page.evaluate(() => { try { return JSON.parse(localStorage.getItem('anlageEinst')).t; } catch { return null; } });
    ok('konto_alt_ignoriert', t === kt && m === 'hell' && finderIstZu(f), `kontoGelesen=${t === kt} modus=${m} finder=${JSON.stringify(f)}`);
    await s.zu('konto_alt_ignoriert');
  }
  ende();
})().catch(e => { console.log('FAIL absturz: ' + e.message); process.exit(1); });
