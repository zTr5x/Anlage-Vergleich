// Anleihen: Staatsanleihen aus dem Euroraum als eigene Gruppe „Euro-Staaten“ mit Flaggen, Unternehmen aus dem ganzen Euroraum.
// Daten: Export mit maerkte/staaten (EXPORT_STAAT, sonst live-export-staat).
process.env.EXPORT = process.env.EXPORT_STAAT || 'live-export-staat';
const fs = require('fs');
const {seite, ok, ende} = require('./hilfe');
const EXP = '/tmp/claude-0/s/621507983099/scratchpad/' + process.env.EXPORT + '/maerkte.jsonl';
const docs = Object.fromEntries(fs.readFileSync(EXP, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)).map(x => [x.id, x.data]));
const LAND = {FR: 'Frankreich', IT: 'Italien', ES: 'Spanien', NL: 'Niederlande', BE: 'Belgien', AT: 'Österreich', FI: 'Finnland', IE: 'Irland', PT: 'Portugal',
  LU: 'Luxemburg', GR: 'Griechenland', SK: 'Slowakei', LV: 'Lettland', EE: 'Estland', CY: 'Zypern', MT: 'Malta'};
const AMTLICH = {FR: 'Französische Republik', IT: 'Italienische Republik', ES: 'Königreich Spanien', NL: 'Königreich der Niederlande', BE: 'Königreich Belgien',
  AT: 'Republik Österreich', FI: 'Republik Finnland', IE: 'Irland', PT: 'Portugiesische Republik', LU: 'Großherzogtum Luxemburg', GR: 'Hellenische Republik',
  SK: 'Slowakische Republik', LV: 'Republik Lettland', EE: 'Republik Estland', CY: 'Republik Zypern', MT: 'Republik Malta'};
const landVon = new Map(docs.staaten.staaten.map(x => [x.isin, x.land]));
// so prüft die Seite, ob eine Anleihe gezeigt werden kann
const zeigbar = x => typeof x.kurs === 'number' && x.kurs >= 1 && x.kurs <= 500 && typeof x.rendite === 'number' && x.rendite >= -10 && x.rendite <= 60
  && /^\d{4}-\d\d-\d\d$/.test(x.faellig || '') && Date.parse(x.faellig) > Date.now();
const jahreBis = x => (Date.parse(x.faellig) - Date.now()) / (365.25 * 864e5);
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
    ok('vier_gruppen', JSON.stringify(seg) === JSON.stringify(['Bund', 'Euro-Staaten', 'Förderbanken', 'Unternehmen']), JSON.stringify(seg));
    const chips = await p.$$eval('#anfx input[name=anland]', L => L.map(i => ({v: i.value, flagge: !!i.nextElementSibling?.querySelector('svg'), t: i.nextElementSibling?.textContent.trim()})));
    const laender = chips.filter(c => c.v);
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
    const alleDocs = [...docs.anleihen.bund, ...docs.anleihen.firmen, ...docs.staaten.staaten].filter(x => zeigbar(x) && !x.alt && x.rendite <= 8 && x.rendite > -3);
    const lang = alleDocs.filter(x => jahreBis(x) > 30).length, kurz = alleDocs.filter(x => jahreBis(x) > 0.08 && jahreBis(x) <= 30).length;
    const k30 = await p.evaluate(() => ({punkte: document.querySelectorAll('#ankurve circle.dot').length, note: document.getElementById('anknote').textContent}));
    ok('kurve_bis_30_jahre', lang > 0 && k30.punkte === kurz && k30.note.includes(`${lang} Anleihen mit mehr als 30 Jahren Restlaufzeit`),
      `lang=${lang} kurz=${kurz} ` + JSON.stringify(k30));
    const stand = await p.$eval('#anstand0', e => e.textContent).catch(() => '');
    ok('stand', /\d+ Staatsanleihen aus dem Euroraum/.test(stand), stand);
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
  for (const [name, opts] of [['iphone', {device: 'iPhone SE'}], ['handy375', {w: 375, h: 740}], ['tablet600', {w: 600, h: 900}], ['schmal800', {w: 800, h: 800}],
    ['breit1280', {w: 1280, h: 900}]]) {
    const s = await seite({hash: '#anleihen', warte: 2500, ...opts});
    const p = s.page;
    await gruppe(p, 'staat');
    const m = await p.evaluate(() => {
      const seg = document.querySelector('#anform .angr');
      const L = [...seg.querySelectorAll('label')];
      return {seg: seg.scrollWidth - seg.clientWidth, labels: L.filter(l => l.scrollWidth > l.clientWidth + 1).map(l => l.textContent.trim()),
        zweizeilig: L.filter(l => l.offsetHeight > 46).map(l => l.textContent.trim()),
        rechts: Math.round(Math.max(...L.map(l => l.getBoundingClientRect().right))), breite: document.documentElement.clientWidth,
        seite: document.documentElement.scrollWidth - document.documentElement.clientWidth};
    });
    ok(name + '_gruppen_passen', m.seg <= 1 && !m.labels.length && !m.zweizeilig.length && m.rechts <= m.breite && m.seite <= 1, JSON.stringify(m));
    await s.zu(name);
  }
  {
    // ohne maerkte/staaten (z. B. ältere Daten): Bund statt leerer Liste, keine Fehler
    const s = await seite({hash: '#anleihen'});
    await s.ctx.addInitScript(() => {
      localStorage.setItem('anleihenRechner', JSON.stringify({gr: 'staat', lz: '', betrag: 10000}));
      const use0 = window.claude.use;
      window.claude.use = async n => {
        const x = await use0(n);
        if (n !== 'db' || !x) return x;
        return {...x, doc: pf => {
          const d = x.doc(pf);
          if (pf !== 'maerkte/staaten') return d;
          const leer = {id: 'staaten', exists: false, data: () => undefined, get: () => undefined, metadata: {fromCache: false}};
          return {...d, get: async () => leer, onSnapshot: cb => { setTimeout(() => cb(leer), 100); return () => {}; }};
        }};
      };
    });
    await s.page.reload();
    await s.page.waitForTimeout(2500);
    const r = await s.page.evaluate(() => ({bund: document.getElementById('angr-bund')?.checked, staatAus: document.getElementById('angr-staat')?.disabled,
      zeilen: document.querySelectorAll('#anl li.bsr').length}));
    ok('ohne_staaten', r.bund && r.staatAus && r.zeilen > 0, JSON.stringify(r));
    await s.zu('ohne_staaten');
  }
  ende();
})().catch(e => { console.log('FAIL abbruch: ' + e.message); process.exit(1); });

