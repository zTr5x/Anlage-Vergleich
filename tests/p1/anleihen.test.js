// Anleihen: sechs Gruppen (Bund, Staaten mit Flaggen, Bundesländer, EU und Förderbanken, Banken, Unternehmen).
// Daten: Export mit maerkte/staaten, laender, foerder und banken (EXPORT_ANL, sonst live-export-anl).
process.env.EXPORT = process.env.EXPORT_ANL || 'live-export-anl';
const fs = require('fs');
const {seite, ok, ende} = require('./hilfe');
const EXP = '/tmp/claude-0/s/621507983099/scratchpad/' + process.env.EXPORT + '/maerkte.jsonl';
const docs = Object.fromEntries(fs.readFileSync(EXP, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)).map(x => [x.id, x.data]));
const LAND = {FR: 'Frankreich', IT: 'Italien', ES: 'Spanien', NL: 'Niederlande', BE: 'Belgien', AT: 'Österreich', FI: 'Finnland', IE: 'Irland', PT: 'Portugal',
  LU: 'Luxemburg', GR: 'Griechenland', SK: 'Slowakei', LV: 'Lettland', EE: 'Estland', CY: 'Zypern', MT: 'Malta', LT: 'Litauen', BG: 'Bulgarien',
  RO: 'Rumänien', PL: 'Polen', HU: 'Ungarn', IL: 'Israel', CL: 'Chile', AR: 'Argentinien', UY: 'Uruguay', US: 'USA', GB: 'Großbritannien', SE: 'Schweden'};
const AMTLICH = {FR: 'Französische Republik', IT: 'Italienische Republik', ES: 'Königreich Spanien', NL: 'Königreich der Niederlande', BE: 'Königreich Belgien',
  AT: 'Republik Österreich', FI: 'Republik Finnland', IE: 'Irland', PT: 'Portugiesische Republik', LU: 'Großherzogtum Luxemburg', GR: 'Hellenische Republik',
  SK: 'Slowakische Republik', LV: 'Republik Lettland', EE: 'Republik Estland', CY: 'Republik Zypern', MT: 'Republik Malta', RO: 'Rumänien', PL: 'Republik Polen'};
const landVon = new Map(docs.staaten.staaten.map(x => [x.isin, x.land]));
// so prüft die Seite, ob eine Anleihe gezeigt werden kann
const zeigbar = x => typeof x.kurs === 'number' && x.kurs >= 1 && x.kurs <= 500 && typeof x.rendite === 'number' && x.rendite >= -10 && x.rendite <= 60
  && /^\d{4}-\d\d-\d\d$/.test(x.faellig || '') && Date.parse(x.faellig) > Date.now();
const jahreBis = x => (Date.parse(x.faellig) - Date.now()) / (365.25 * 864e5);
const teil = {land: docs.laender?.laender || [], foerder: docs.foerder?.foerder || [], bank: docs.banken?.banken || [], firma: docs.anleihen.firmen || []};
const firmaAusland = (docs.anleihen.firmen || []).find(x => x.land && x.land !== 'DE' && LAND[x.land] && zeigbar(x));
const gruppe = async (p, g) => { await p.click(`label[for=angr-${g}]`); await p.waitForTimeout(700); };
const zeilen = p => p.evaluate(() => [...document.querySelectorAll('#anl li.bsr')].map(li => ({isin: li.id.slice(4), flagge: !!li.querySelector('.logo.flagge svg'),
  name: li.querySelector('.bsm b')?.textContent || ''})));

(async () => {
  {
    const s = await seite({hash: '#anleihen', warte: 2500});
    const p = s.page;
    await gruppe(p, 'staat');
    const seg = await p.$$eval('#anform .angr label', L => L.map(l => l.textContent.trim()));
    ok('sechs_gruppen', JSON.stringify(seg) === JSON.stringify(['Bund', 'Staaten', 'Bundesländer', 'EU & Förderbanken', 'Banken', 'Unternehmen']), JSON.stringify(seg));
    const chips = await p.$$eval('#anfx input[name=anland]', L => L.map(i => ({v: i.value, flagge: !!i.nextElementSibling?.querySelector('svg'), t: i.nextElementSibling?.textContent.trim()})));
    const laender = chips.filter(c => c.v);
    ok('staaten_ausserhalb_euro', ['RO', 'PL', 'HU'].every(k => laender.some(c => c.v === k)), laender.map(c => c.v).join(' '));
    ok('land_chips', chips[0]?.v === '' && laender.length >= 5 && laender.every(c => LAND[c.v] && c.flagge && c.t.startsWith(LAND[c.v])), JSON.stringify(chips).slice(0, 400));
    const Z = await zeilen(p);
    ok('liste_staaten', Z.length >= 5 && Z.every(z => landVon.has(z.isin) && z.flagge && z.name.startsWith(LAND[landVon.get(z.isin)])), JSON.stringify(Z.slice(0, 4)) + ' n=' + Z.length);
    const held = await p.evaluate(() => ({flagge: !!document.querySelector('#anlogo .logo.flagge svg'), name: document.getElementById('anname').textContent}));
    ok('held_flagge', held.flagge && Object.values(LAND).some(n => held.name.startsWith(n)), JSON.stringify(held));
    // das Land mit den meisten Anleihen wählen: nur noch dessen Anleihen
    const zahl = await p.$$eval('#anfx input[name=anland]', L => L.filter(i => i.value).map(i => [i.value, Number((i.nextElementSibling.querySelector('.cnt')?.textContent || '0').replace(/\./g, ''))]));
    const [land] = zahl.sort((a, b) => b[1] - a[1])[0] || [];
    await p.click(`label[for=anland-${land}]`);
    await p.waitForTimeout(600);
    const Z2 = await zeilen(p);
    ok('land_filter', Z2.length > 0 && Z2.every(z => landVon.get(z.isin) === land), `${land}: ` + JSON.stringify(Z2.map(z => landVon.get(z.isin))));
    // Details: Art und amtlicher Name des Staats
    await p.click('#anl li.bsr button.bsk');
    await p.waitForTimeout(700);
    const det = await p.evaluate(() => document.querySelector('#anl li.bsr .bsd')?.textContent || '');
    ok('details', det.includes('Staatsanleihe') && det.includes(AMTLICH[land]), land + ': ' + det.slice(0, 300));
    // Zinskurve: farbig nur die Anleihen der Auswahl (hier das Land) und der Bund, die übrigen grau im Hintergrund
    // im Bild: Restlaufzeit bis 30 Jahre (die Achse endet dort) und Rendite bis 8 %
    const imBild = docs.staaten.staaten.filter(x => x.land === land && zeigbar(x) && !x.alt && jahreBis(x) > 0.08 && jahreBis(x) <= 30 && x.rendite <= 8 && x.rendite > -3).length;
    const kurve = await p.evaluate(() => ({leg: [...document.querySelectorAll('#anleg li')].map(l => l.textContent.trim()), farbig: document.querySelectorAll('#ankurve circle.dot.s4').length,
      grau: document.querySelectorAll('#ankurve circle.dot.dim').length, bund: document.querySelectorAll('#ankurve circle.dot.s1').length}));
    ok('kurve', kurve.farbig === imBild && kurve.grau > 100 && kurve.bund > 30 && kurve.leg.includes(`${LAND[land]} ${imBild}`) && kurve.leg.some(t => /^Übrige Anleihen \d/.test(t)),
      `soll ${imBild}: ` + JSON.stringify(kurve));
    // Anleihen mit mehr als 30 Jahren Restlaufzeit kleben nicht am rechten Rand, sie stehen in der Notiz unter der Kurve
    const alleDocs = [...docs.anleihen.bund, ...docs.staaten.staaten, ...teil.land, ...teil.foerder, ...teil.bank, ...teil.firma].filter(x => zeigbar(x) && !x.alt && x.rendite <= 8 && x.rendite > -3);
    const lang = alleDocs.filter(x => jahreBis(x) > 30).length, kurz = alleDocs.filter(x => jahreBis(x) > 0.08 && jahreBis(x) <= 30).length;
    const k30 = await p.evaluate(() => ({punkte: document.querySelectorAll('#ankurve circle.dot').length, note: document.getElementById('anknote').textContent}));
    ok('kurve_bis_30_jahre', lang > 0 && k30.punkte === kurz && k30.note.includes(`${lang} Anleihen mit mehr als 30 Jahren Restlaufzeit`),
      `lang=${lang} kurz=${kurz} ` + JSON.stringify(k30));
    const stand = await p.$eval('#anstand0', e => e.textContent).catch(() => '');
    ok('stand', /^[\d.]+ Anleihen: \d+ vom Bund, \d+ von Staaten, \d+ von Bundesländern und Städten, \d+ von EU und Förderbanken, \d+ von Banken, \d+ von Unternehmen/.test(stand), stand);
    // Suche nach einem Land
    const su = await p.evaluate(() => (window.anlage.anSuche(['frankreich']) || []).map(x => x.html || ''));
    ok('suche_land', su.some(h => h.includes('Frankreich') && h.includes('flagge')), JSON.stringify(su).slice(0, 300));
    // In meine Anlagen: Kurs von heute kommt aus maerkte/staaten
    const merk = await p.$('#anl li.bsr .bsd button[data-merk]');
    let meine = 'kein Merk-Knopf';
    if (merk) {
      await merk.click();
      await p.waitForFunction(() => document.getElementById('merkdlg')?.open, null, {timeout: 5000});
      await p.click('#merkok');
      await p.waitForFunction(() => !document.getElementById('merkdlg')?.open, null, {timeout: 5000});
      await p.evaluate(() => { location.hash = '#meine-anlagen'; });
      await p.waitForTimeout(1500);
      meine = await p.$eval('#v-meine', e => e.textContent);
    }
    ok('meine_kurs', /Kurs heute/.test(meine) && Object.values(LAND).some(n => meine.includes(n)), meine.slice(0, 300));
    // Bund mit deutscher Flagge statt Schriftzug
    await p.evaluate(() => { location.hash = '#anleihen'; });
    await p.waitForTimeout(900);
    await gruppe(p, 'bund');
    const bund = await p.evaluate(() => ({held: !!document.querySelector('#anlogo .logo.flagge svg'), zeilen: [...document.querySelectorAll('#anl li.bsr')].every(li => li.querySelector('.logo.flagge svg'))}));
    ok('bund_flagge', bund.held && bund.zeilen, JSON.stringify(bund));
    // Unternehmen aus dem Euroraum: Sitz des Emittenten in den Details
    if (firmaAusland) {
      await p.evaluate(isin => window.anlage.anZeige({isin}), firmaAusland.isin);
      await p.waitForTimeout(900);
      const t = await p.evaluate(isin => document.getElementById('anr-' + isin)?.querySelector('.bsd')?.textContent || '', firmaAusland.isin);
      ok('firma_sitz', t.includes('Sitz des Emittenten') && t.includes(LAND[firmaAusland.land]), firmaAusland.isin + ': ' + t.slice(0, 300));
    } else ok('firma_sitz', false, 'keine ausländische Unternehmensanleihe im Export');
    await s.zu('desktop');
  }
  {
    // Bundesländer, EU und Förderbanken, Banken
    const s = await seite({hash: '#anleihen', warte: 2500});
    const p = s.page;
    const ekVon = new Map(Object.values(teil).flat().map(x => [x.isin, x.ek])), xVon = new Map(Object.values(teil).flat().map(x => [x.isin, x]));
    const alleZeigen = async () => { const b = await p.$('#analle:not([hidden])'); if (b) { await b.click(); await p.waitForTimeout(500); } };
    await p.click('label[for=anlz-alle]');
    await gruppe(p, 'land');
    const bl = await p.$$eval('#anfx input[name=anbl]', L => L.map(i => [i.value, i.nextElementSibling?.textContent.trim()]));
    ok('bundeslaender_chips', bl[0]?.[0] === '' && bl.length >= 12 && bl.some(([k, t]) => k === 'landnw' && /^Nordrhein-Westfalen \d/.test(t)), JSON.stringify(bl).slice(0, 400));
    await p.click('label[for=anbl-landnw]');
    await p.waitForTimeout(500);
    const ZL = await zeilen(p);
    ok('bundesland_filter', ZL.length > 0 && ZL.every(z => ekVon.get(z.isin) === 'landnw' && z.name.startsWith('Nordrhein-Westfalen')), JSON.stringify(ZL.slice(0, 3)));
    await p.click('#anl li.bsr button.bsk');
    await p.waitForTimeout(500);
    const dl = await p.evaluate(() => document.querySelector('#anl li.bsr .bsd')?.textContent || '');
    ok('bundesland_details', dl.includes('Anleihe eines Bundeslands') && dl.includes('Land Nordrhein-Westfalen'), dl.slice(0, 300));
    // Städte: ein gemeinsamer Knopf am Ende statt einer je Stadt, und der richtige Schuldner in den Details
    const st = bl.filter(([k]) => k && !k.startsWith('land'));
    await p.click('label[for=anbl-staedte]', {timeout: 3000}).catch(() => {});
    await p.waitForTimeout(400);
    await alleZeigen();
    const ZS = await zeilen(p), staedte = teil.land.filter(x => !x.ek.startsWith('land'));
    ok('staedte_chip', st.length === 1 && st[0][0] === 'staedte' && /^Städte \d/.test(st[0][1]) && bl[bl.length - 1][0] === 'staedte' && ZS.length > 0 && ZS.every(z => !ekVon.get(z.isin).startsWith('land')),
      JSON.stringify(st) + ' ' + JSON.stringify(ZS.slice(0, 3)));
    const schuldner = {};
    for (const x of [staedte.find(x => x.ek.startsWith('stadt')), staedte.find(x => x.ek === 'nrwstaedteanleihe'), teil.land.find(x => x.ek === 'landgemeinsam'), teil.land.find(x => x.ek === 'landbe')].filter(Boolean)) {
      await p.evaluate(i => window.anlage.anZeige({isin: i}), x.isin);
      await p.waitForTimeout(500);
      schuldner[x.ek.startsWith('stadt') ? 'stadt' : x.ek] = await p.evaluate(i => document.getElementById('anr-' + i)?.querySelector('.anrisk')?.textContent || '', x.isin);
    }
    ok('schuldner', /Schuldner ist die Stadt selbst/.test(schuldner.stadt) && /Mehrere Städte in Nordrhein-Westfalen geben diese Anleihe gemeinsam aus/.test(schuldner.nrwstaedteanleihe)
      && !/Bundesland selbst/.test(schuldner.nrwstaedteanleihe) && /Mehrere Bundesländer geben/.test(schuldner.landgemeinsam) && /das Bundesland selbst/.test(schuldner.landbe), JSON.stringify(schuldner).slice(0, 900));
    // Oben steht eine Anleihe mit Umsatz; ohne Umsatz ist der Kurs nur ein Anhaltspunkt
    await p.click('label[for=anbl-alle]');
    await p.click('label[for=anlz-alle]');
    await p.waitForTimeout(500);
    await alleZeigen();
    const still = await p.evaluate(() => ({held: document.querySelector('#aninfo [data-zeige]')?.dataset.zeige, badge: document.getElementById('anbadge').textContent, note: document.getElementById('annote').textContent,
      sub: [...document.querySelectorAll('#anl li.bsr')].map(li => [li.id.slice(4), li.querySelector('.bsm small').textContent])}));
    const ohne = new Set(teil.land.filter(x => x.v30 === 0).map(x => x.isin)), mit = teil.land.filter(x => x.v30 !== 0 && !x.alt && jahreBis(x) >= 0.25 && still.sub.some(z => z[0] === x.isin));
    ok('held_mit_umsatz', ohne.size > 0 && still.held && !ohne.has(still.held) && still.held === mit.sort((a, b) => b.rendite - a.rendite)[0].isin
      && new RegExp('Höchste Rendite von ' + mit.length + ' Anleihen$').test(still.badge) && /keinen Umsatz an der Börse/.test(still.note) && /nicht oben als höchste Rendite/.test(still.note), JSON.stringify([still.held, still.badge, mit.length, ohne.size]));
    ok('ohne_umsatz_in_liste', still.sub.length > 50 && still.sub.every(([i, t]) => ohne.has(i) === /30 Tage ohne Umsatz/.test(t)), JSON.stringify(still.sub.filter(([i, t]) => ohne.has(i) !== /ohne Umsatz/.test(t)).slice(0, 3)));
    const eineOhne = still.sub.find(([i]) => ohne.has(i));
    await p.evaluate(i => window.anlage.anZeige({isin: i}), eineOhne[0]);
    await p.waitForTimeout(500);
    const dOhne = await p.evaluate(i => document.getElementById('anr-' + i)?.querySelector('.bsd')?.textContent || '', eineOhne[0]);
    ok('ohne_umsatz_details', /Gehandelt in 30 Tagen\s*nichts/.test(dOhne) && /In den letzten 30 Tagen gab es an der Börse keinen Umsatz/.test(dOhne), dOhne.slice(0, 500));
    // EU und Förderbanken: Auswahl nach Art und Emittent
    await gruppe(p, 'foerder');
    const fb = await p.$$eval('#anfx input[name=anfb]', L => L.map(i => i.nextElementSibling?.firstChild.textContent.trim()));
    ok('foerder_chips', JSON.stringify(fb) === JSON.stringify(['Alle', 'Deutsche Förderbanken', 'EU, EIB und Rettungsfonds', 'Weltbank und andere']), JSON.stringify(fb));
    const foerder = {};
    for (const k of ['de', 'eu', 'int']) {
      await p.click(`label[for=anfb-${k}]`);
      await p.waitForTimeout(400);
      await alleZeigen();
      foerder[k] = [...new Set((await zeilen(p)).map(z => ekVon.get(z.isin)))];
    }
    ok('foerder_arten', foerder.de.includes('kfw') && foerder.de.includes('nrwbank') && !foerder.de.includes('eu') && foerder.eu.includes('eu') && foerder.eu.includes('eib')
      && foerder.eu.every(k => ['eu', 'eib', 'efsf', 'esm'].includes(k)) && foerder.int.includes('weltbank'), JSON.stringify(foerder));
    await p.click('label[for=anfb-alle]');
    await p.selectOption('#anem', 'eu');
    await p.waitForTimeout(500);
    const ZE = await zeilen(p);
    ok('eu_mit_flagge', ZE.length > 5 && ZE.every(z => z.flagge && z.name.startsWith('Europäische Union')), JSON.stringify(ZE.slice(0, 3)));
    // Banken: Pfandbriefe getrennt, mit der richtigen Deckung
    await gruppe(p, 'bank');
    const bk = await p.$$eval('#anfx input[name=anpf]', L => L.map(i => i.nextElementSibling?.firstChild.textContent.trim()));
    ok('banken_chips', JSON.stringify(bk) === JSON.stringify(['Alle', 'Pfandbriefe', 'Ohne Pfandbriefe']), JSON.stringify(bk));
    await p.click('label[for=anpf-pfand]');
    await p.waitForTimeout(400);
    await alleZeigen();
    const ZP = await zeilen(p);
    ok('pfandbriefe', ZP.length > 20 && ZP.every(z => xVon.get(z.isin)?.pfand), `${ZP.length} ` + JSON.stringify(ZP.filter(z => !xVon.get(z.isin)?.pfand).slice(0, 3)));
    for (const [art, soll] of [['h', /Hypothekenpfandbrief: abgesichert durch Immobilienkredite/], ['o', /Öffentlicher Pfandbrief: abgesichert durch Kredite der Bank an Staat/]]) {
      const isin = ZP.map(z => z.isin).find(i => xVon.get(i).pfand === art);
      await p.evaluate(i => window.anlage.anZeige({isin: i}), isin);
      await p.waitForTimeout(700);
      const t = await p.evaluate(i => document.getElementById('anr-' + i)?.querySelector('.bsd')?.textContent || '', isin);
      ok('pfandbrief_' + art, soll.test(t), isin + ': ' + t.slice(-300));
    }
    await p.click('label[for=anpf-ohne]');
    await p.waitForTimeout(400);
    await alleZeigen();
    const ZO = await zeilen(p);
    ok('ohne_pfandbriefe', ZO.length > 20 && ZO.every(z => ekVon.has(z.isin) && !xVon.get(z.isin).pfand), String(ZO.length));
    const emBank = await p.$$eval('#anem option', L => L.map(o => o.value));
    ok('banken_emittenten', emBank.includes('lbbw') && emBank.includes('deutschebank') && !emBank.includes('kfw') && !emBank.includes('eon'), emBank.slice(0, 20).join(' '));
    // Kurz vor der Rückzahlung ist die Rendite aufs Jahr hochgerechnet und oft verzerrt: steht in der Liste, aber nicht oben
    await p.click('label[for=anpf-alle]');
    await p.waitForTimeout(400);
    const bald = teil.bank.filter(x => jahreBis(x) > 0.03 && jahreBis(x) < 0.25), hoch = Math.max(...bald.map(x => x.rendite));
    const kz = await p.evaluate(() => ({held: document.querySelector('#aninfo [data-zeige]')?.dataset.zeige, note: document.getElementById('annote').textContent, erste: document.querySelector('#anl li.bsr')?.id.slice(4)}));
    ok('held_nicht_kurz_vor_ende', bald.length > 0 && hoch > 7 && bald.some(x => x.isin === kz.erste) && !bald.some(x => x.isin === kz.held) && /weniger als drei Monate/.test(kz.note), JSON.stringify([bald.length, hoch, kz]));
    // Emittent und Filter schließen sich nie gegenseitig aus: Die letzte Wahl gilt, die andere geht auf „Alle“
    const wahl = () => p.evaluate(() => ({pf: document.querySelector('#anfx input[name=anpf]:checked').value, em: document.getElementById('anem').value,
      n: document.querySelectorAll('#anl li.bsr').length, namen: [...document.querySelectorAll('#anl li.bsr .bsm b')].map(b => b.textContent)}));
    const ohnePf = [...new Set(teil.bank.map(x => x.ek))].find(k => teil.bank.filter(x => x.ek === k).length > 1 && !teil.bank.some(x => x.ek === k && x.pfand));
    const mitPf = teil.bank.find(x => x.pfand && x.ek !== ohnePf).ek;
    await p.click('label[for=anpf-pfand]');
    await p.selectOption('#anem', mitPf);
    await p.waitForTimeout(400);
    const w1 = await wahl();
    await p.selectOption('#anem', ohnePf);
    await p.waitForTimeout(400);
    const w2 = await wahl();
    await p.click('label[for=anpf-pfand]');
    await p.waitForTimeout(400);
    const w3 = await wahl();
    ok('emittent_und_filter', w1.pf === 'pfand' && w1.em === mitPf && w1.n > 0 && w2.pf === '' && w2.em === ohnePf && w2.n > 0 && w3.pf === 'pfand' && w3.em === '' && w3.n > 0,
      JSON.stringify([ohnePf, mitPf, w1, w2, w3]).slice(0, 700));
    await p.click('label[for=anpf-ohne]');
    await p.waitForTimeout(400);
    // In meine Anlagen: Kurs von heute kommt auch aus maerkte/banken
    await p.click('#anl li.bsr button.bsk');
    await p.waitForTimeout(500);
    await p.click('#anl li.bsr .bsd button[data-merk]');
    await p.waitForFunction(() => document.getElementById('merkdlg')?.open, null, {timeout: 5000});
    await p.click('#merkok');
    await p.waitForFunction(() => !document.getElementById('merkdlg')?.open, null, {timeout: 5000});
    await p.evaluate(() => { location.hash = '#meine-anlagen'; });
    await p.waitForTimeout(1500);
    const mb = await p.$eval('#v-meine', e => e.textContent);
    ok('meine_kurs_bank', /Kurs heute/.test(mb), mb.slice(0, 300));
    await p.evaluate(() => { location.hash = '#anleihen'; });
    await p.waitForTimeout(700);
    // Unternehmen: keine Banken und keine öffentlichen Herausgeber mehr
    await gruppe(p, 'firma');
    await p.click('label[for=anrt-alle]');
    await p.waitForTimeout(400);
    const emFirma = await p.$$eval('#anem option', L => L.map(o => o.value));
    ok('unternehmen_rein', emFirma.includes('eon') && emFirma.includes('bmw') && !['lbbw', 'deutschebank', 'kfw', 'eu', 'landnw'].some(k => emFirma.includes(k)), emFirma.slice(0, 20).join(' '));
    // Suche: Gruppen, Herausgeber, Pfandbriefe
    const su = t => p.evaluate(w => (window.anlage.anSuche(w) || []).map(x => x.html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()), t);
    const s1 = await su(['pfandbrief']), s2 = await su(['lbbw']), s3 = await su(['bundeslander']), s4 = await su(['europaische', 'union']);
    ok('suche_gruppen', s1.some(t => /Anleihen von Banken/.test(t)) && s2.some(t => /LBBW/.test(t)) && s3.some(t => /Anleihen der Bundesländer/.test(t)) && s4.some(t => /Europäische Union/.test(t)),
      JSON.stringify([s1, s2, s3, s4]).slice(0, 500));
    // Adressen der Gruppen
    const wege = {};
    for (const h of ['laenderanleihen', 'pfandbriefe', 'staatsanleihen', 'unternehmensanleihen']) {
      await p.evaluate(x => { location.hash = '#' + x; }, h);
      await p.waitForTimeout(500);
      wege[h] = await p.evaluate(() => document.querySelector('#anform input[name=angr]:checked')?.value);
      await p.evaluate(() => { location.hash = '#anleihen'; });
      await p.waitForTimeout(250);
    }
    ok('wege', JSON.stringify(wege) === JSON.stringify({laenderanleihen: 'land', pfandbriefe: 'bank', staatsanleihen: 'staat', unternehmensanleihen: 'firma'}), JSON.stringify(wege));
    await s.zu('neue_gruppen');
  }
  for (const [name, opts] of [['iphone', {device: 'iPhone SE'}], ['handy375', {w: 375, h: 740}], ['tablet600', {w: 600, h: 900}], ['schmal800', {w: 800, h: 800}],
    ['breit1280', {w: 1280, h: 900}]]) {
    const s = await seite({hash: '#anleihen', warte: 2500, ...opts});
    const p = s.page;
    await gruppe(p, 'bank');
    const m = await p.evaluate(() => {
      const seg = document.querySelector('#anform .angr');
      const L = [...seg.querySelectorAll('label')];
      const lz = document.querySelector('#anform .anlz'), LL = [...lz.querySelectorAll('label')], stats = [...document.querySelectorAll('#anstats .stat')].map(x => x.offsetTop);
      return {lz: lz.scrollWidth - lz.clientWidth, lzl: LL.filter(l => l.scrollWidth > l.clientWidth + 1).map(l => l.textContent.trim()), stats: new Set(stats).size,
        seg: seg.scrollWidth - seg.clientWidth, labels: L.filter(l => l.scrollWidth > l.clientWidth + 1).map(l => l.textContent.trim()),
        zweizeilig: L.filter(l => l.offsetHeight > 46).map(l => l.textContent.trim()),
        rechts: Math.round(Math.max(...L.map(l => l.getBoundingClientRect().right))), breite: document.documentElement.clientWidth,
        seite: document.documentElement.scrollWidth - document.documentElement.clientWidth};
    });
    ok(name + '_gruppen_passen', m.seg <= 1 && !m.labels.length && !m.zweizeilig.length && m.rechts <= m.breite && m.seite <= 1, JSON.stringify(m));
    ok(name + '_laufzeiten_passen', m.lz <= 1 && !m.lzl.length, JSON.stringify([m.lz, m.lzl]));
    ok(name + '_kennzahlen', name === 'iphone' || name === 'handy375' ? m.stats === 3 : m.stats === 1, 'Reihen: ' + m.stats);
    await s.zu(name);
  }
  {
    // ältere Daten: nur maerkte/anleihen, Förderbanken und Banken stehen noch bei den Unternehmen
    const s = await seite({hash: '#anleihen'});
    await s.ctx.addInitScript(() => {
      if (!sessionStorage.getItem('gesetzt')) { localStorage.setItem('anleihenRechner', JSON.stringify({gr: 'staat', lz: '', betrag: 10000})); sessionStorage.setItem('gesetzt', '1'); }
      const use0 = window.claude.use;
      window.claude.use = async n => {
        const x = await use0(n);
        if (n !== 'db' || !x) return x;
        return {...x, doc: pf => {
          const d = x.doc(pf);
          if (!/^maerkte\/(staaten|laender|foerder|banken)$/.test(pf)) return d;
          const leer = {id: pf.split('/')[1], exists: false, data: () => undefined, get: () => undefined, metadata: {fromCache: false}};
          return {...d, get: async () => leer, onSnapshot: cb => { setTimeout(() => cb(leer), 100); return () => {}; }};
        }};
      };
    });
    await s.page.reload();
    await s.page.waitForTimeout(2500);
    const r = await s.page.evaluate(() => ({bund: document.getElementById('angr-bund')?.checked, aus: ['staat', 'land', 'foerder', 'bank'].filter(g => document.getElementById('angr-' + g)?.disabled),
      zeilen: document.querySelectorAll('#anl li.bsr').length, stand: document.getElementById('anstand0').textContent}));
    ok('alte_daten', r.bund && r.aus.join() === 'staat,land,foerder,bank' && r.zeilen > 0 && !/ 0 von/.test(r.stand), JSON.stringify(r));
    await s.zu('alte_daten');
  }
  ende();
})().catch(e => { console.log('FAIL abbruch: ' + e.message); process.exit(1); });

