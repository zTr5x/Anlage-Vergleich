// Task 5: Tagesgeld-News als schmale Zeile statt großer Karten.
const {seite, ok, ende} = require('./hilfe');
const hoehe = p => p.evaluate(() => Math.round(document.getElementById('nachrichten').getBoundingClientRect().height));
(async () => {
  {
    const s = await seite({hash: '#tagesgeld', warte: 2500});
    const p = s.page;
    const h = await hoehe(p);
    ok('klein_computer', h > 0 && h <= 130, `hoehe=${h}`);
    const z = await p.evaluate(() => {
      const li = document.querySelector('#news .nz');
      if (!li) return null;
      const t = li.querySelector('.nzt');
      return {ws: t ? getComputedStyle(t).whiteSpace : '', th: t ? Math.round(t.getBoundingClientRect().height) : -1, lh: Math.round(li.getBoundingClientRect().height)};
    });
    ok('eine_zeile', !!z && z.ws === 'nowrap' && z.th > 0 && z.th <= 48 && z.lh <= 48, JSON.stringify(z));
    const x0 = await p.evaluate(() => document.getElementById('news').scrollLeft);
    await p.click('#nnext');
    await p.waitForTimeout(800);
    const x1 = await p.evaluate(() => document.getElementById('news').scrollLeft);
    ok('blaettern', x1 > x0, `vorher=${x0} nachher=${x1}`);
    // Klick auf eine Meldung zu einer Bank wählt die Bank im Rechner (wie früher die Karte)
    const pick = await p.evaluate(() => {
      const b = document.querySelector('#news .nz [data-pick]');
      return b ? b.dataset.pick : null;
    });
    const mitBank = await p.evaluate(() => document.querySelectorAll('#news [data-pick]').length);
    let bank = {};
    if (pick) {
      await p.locator('#news .nz:has([data-pick])').first().click();
      await p.waitForTimeout(800);
      bank = await p.evaluate(() => ({id: document.getElementById('bank').value, text: document.getElementById('bankq').value}));
    }
    ok('klick_waehlt_bank', !!pick && bank.id === pick && bank.text && bank.text !== 'Bestes Angebot (automatisch)',
      `zeilenMitBank=${pick ? 'ja' : 'nein'} meldungenMitBank=${mitBank} pick=${pick} feld=${JSON.stringify(bank)}`);
    // Filter „Leitzins“: nur noch Leitzins-Zeilen (oder der Hinweis, dass es keine gibt)
    await p.click('label[for=na-leitzins]');
    await p.waitForTimeout(500);
    const f = await p.evaluate(() => {
      const L = [...document.querySelectorAll('#news .nz')];
      return {n: L.length, alle: L.every(li => li.classList.contains('nz-leitzins')), leer: !!document.querySelector('#news .nleer'), karten: document.querySelectorAll('#news .nc').length};
    });
    ok('filter', (f.n >= 1 && f.alle) || (f.n === 0 && f.leer && f.karten === 0), JSON.stringify(f));
    await s.zu('computer');
  }
  {
    const s = await seite({device: 'iPhone 13', hash: '#tagesgeld', warte: 2500});
    const h = await hoehe(s.page);
    ok('klein_handy', h > 0 && h <= 150, `hoehe=${h}`);
    await s.zu('handy');
  }
  ende();
})().catch(e => { console.log('FAIL absturz: ' + e.message); process.exit(1); });
