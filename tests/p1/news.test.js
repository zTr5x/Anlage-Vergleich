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
    // Was nicht mehr stimmt, steht nicht mehr da: Meldungen vor einer Berichtigung derselben Bank und solche mit abgelaufener Frist in der Überschrift
    const log = (datum, zeit, ...e) => ({datum, zeit, quelle: 'Test', eintraege: e.map(([id, text]) => ({id, bank: 'Prüfbank (Mutterhaus AG)', text}))});
    const news = (datum, titel) => ({datum, titel, text: '', art: 'angebot', quelle: 'biallo.de', url: 'https://www.biallo.de/'});
    const s = await seite({hash: '#tagesgeld', warte: 500, dazu: {
      log: {
        t1: log('2027-03-08', '2027-03-08T09:00:00+01:00', ['ing', 'P1 Zinsticker nennt 3,75 %'], ['dkb', 'P2 erhöht auf 1,10 %']),
        t2: log('2027-03-09', '2027-03-09T09:00:00+01:00', ['ing', 'P3 Dauerzins 3,00 % → 3,60 %']),
        t3: log('2027-03-09', '2027-03-09T14:30:00+01:00', ['ing', 'P4 Aktionszins 3,75 % → 3,50 % (Angabe berichtigt)']),
        t4: log('2027-03-09', '2027-03-09T14:00:00.000Z', ['ing', 'P5 Dauerzins 0,75 % → 0,80 %'], ['dkb', 'P6 zahlt 3,00 % bis 12.3.2027 (bis 20.000 €)']),
      },
      news: {
        n1: news('2027-03-01', 'P7 Festgeld noch bis 4. März'), n2: news('2027-03-01', 'P8 Neugeld-Aktion: Bis 10.03.2027 einzahlen'),
        n3: news('2027-03-02', 'P9 Zinsen bis 10.000 € und bis zu 4 % für alle'), n4: news('2027-12-30', 'P10 Aktion bis zum 4. Januar'),
        n5: news('2027-03-01', 'P11 Abschluss bis 5.3., dafür 3,10 % bis 30. Juni 2027'),
      },
    }});
    const am = async zeit => {
      await s.page.clock.setFixedTime(new Date(zeit));
      await s.page.reload();
      await s.page.waitForTimeout(1500);
      return s.page.evaluate(() => [...document.querySelectorAll('#news .nzt')].map(e => /\bP(\d+) /.exec(e.textContent)?.[1]).filter(Boolean).sort((a, b) => a - b).join());
    };
    const a = await am('2027-03-10T10:00:00+01:00');
    // der Zusatz in Klammern hinter dem Namen der Bank würde in der schmalen Zeile die Meldung verdecken
    const n = await s.page.evaluate(() => [...document.querySelectorAll('#news .nzt')].map(e => e.firstChild.textContent).filter(x => / P\d+ /.test(x) && x.startsWith('Prüf')));
    ok('name_kurz', n.length === 4 && n.every(x => /^Prüfbank P\d+ /.test(x)), JSON.stringify(n));
    ok('nach_berichtigung', a === '2,4,5,6,8,9,10,11', a);
    const b = await am('2027-03-11T10:00:00+01:00');
    ok('frist_vorbei', b === '2,4,5,6,9,10,11', b);
    const c = await am('2028-01-04T10:00:00+01:00'), d = await am('2028-01-05T10:00:00+01:00');
    ok('frist_ueber_jahreswechsel', c === '2,4,5,9,10' && d === '2,4,5,9', JSON.stringify([c, d]));
    await s.zu('veraltet');
  }
  {
    const s = await seite({device: 'iPhone 13', hash: '#tagesgeld', warte: 2500});
    const h = await hoehe(s.page);
    ok('klein_handy', h > 0 && h <= 150, `hoehe=${h}`);
    await s.zu('handy');
  }
  ende();
})().catch(e => { console.log('FAIL absturz: ' + e.message); process.exit(1); });
