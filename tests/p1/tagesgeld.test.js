// Tagesgeld-Rechner: Angaben unter dem Ergebnis. Die Mindestanlage steht genau einmal da, der übrige Hinweis bleibt.
const {seite, ok, ende} = require('./hilfe');
(async () => {
  const pruef = {id: 'pruef', bank: 'Prüfbank Eins', produkt: 'Tagesgeld', aktiv: true, aktion: null, stufen: [[null, 2]], stufenart: 'teil', min: 5000, max: null, land: 'Deutschland', rating: 'AAA',
    neukunde: null, bedingungen: 'Nur für Mitglieder. Mindestanlage 5.000 €. Kündigung per Brief.', tags: [], typ: 'Direktbank', steuer: true, stand: '2026-12-25'};
  const s = await seite({hash: '#tagesgeld', warte: 2000, dazu: {angebote: {pruef}}}), p = s.page;
  const info = async bank => {
    await p.fill('#bankq', bank);
    await p.waitForTimeout(300);
    await p.locator('#banklist [role=option]').first().click();
    await p.waitForTimeout(500);
    return p.evaluate(() => ({bank: document.getElementById('rBank').innerText, zeilen: [...document.querySelectorAll('#info > p')].map(e => e.innerText.replace(/\s+/g, ' ').trim())}));
  };
  const falsch = [];
  for (const [bank, min] of [['akf bank', '2.500'], ['Lea Bank', '5.000'], ['Morrow Bank', '5.000'], ['Volksbank Mittweida', '1.000'], ['Advanzia Bank', '5.000'], ['GEFA Bank', '10.000']]) {
    const x = await info(bank), n = x.zeilen.join('\n').split('Mindestanlage').length - 1;
    if (!x.bank.startsWith(bank) || n !== 1 || !x.zeilen[0].includes(`Mindestanlage ${min} €`) || x.zeilen.includes('')) falsch.push(JSON.stringify([bank, n, x]));
  }
  ok('mindestanlage_einmal', !falsch.length, falsch.join(' | ').slice(0, 900));
  const e = await info('Prüfbank Eins');
  ok('hinweis_bleibt', e.zeilen[1] === 'Nur für Mitglieder. Kündigung per Brief.', JSON.stringify(e));
  // Banksuche: Alle getippten Wörter müssen vorkommen, die Reihenfolge ist egal
  const suche = async t => { await p.click('#rBank'); await p.click('#bankq'); await p.fill('#bankq', t); await p.waitForTimeout(200); return p.evaluate(() => ({leer: !!document.querySelector('#banklist .none'), z: [...document.querySelectorAll('#banklist [role=option] .ot')].map(e => e.innerText.replace(/\s+/g, ' ').trim())})); };
  const zwei = await suche('mittweida volksbank'), eins = await suche('Volksbank Mittweida');
  ok('suche_zwei_woerter', !zwei.leer && /^Volksbank Mittweida/.test(zwei.z[0]) && zwei.z[0] === eins.z[0], JSON.stringify([zwei, eins]).slice(0, 500));
  const nichts = await suche('mittweida gibtesnicht');
  ok('suche_ohne_treffer', nichts.leer, JSON.stringify(nichts).slice(0, 300));
  await p.keyboard.press('Escape');
  await s.zu('rechner');
  ende();
})().catch(e => { console.log('FAIL absturz: ' + e.message); process.exit(1); });
