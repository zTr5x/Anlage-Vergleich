// Bausparen, Landesbausparkassen: Rechnung gegen die amtlichen Beispiele, Bundesland, Bonus, Gebühren, Finder, Suche.
process.env.EXPORT = process.env.EXPORT_ANL || 'live-export-anl';
const {seite, datei, ok, ende} = require('./hilfe');
const setze = async (p, bs, rate, ein) => {  // im Rechner, danach richtet sich die Liste; rate '' heißt: laut Anbieter
  for (const [id, v] of [['#bsum', bs], ['#bein', ein]]) await p.fill(id, String(v));
  await p.evaluate(rate => {
    if (rate === '') { document.querySelector('label[for=bsm-tarif]').click(); return; }
    const e = document.getElementById('brate'); e.value = rate; e.dispatchEvent(new Event('input', {bubbles: true}));
  }, rate);
  await p.waitForTimeout(450);
};
// Zeilen der Details als {Name: Wert}; dazu Hinweise und Links
const werte = (p, id) => p.evaluate(id => {
  const b = document.querySelector(`#bsr-${id} button.bsk`), d = document.getElementById('bsd-' + id);
  if (!b || !d) return null;
  if (b.getAttribute('aria-expanded') !== 'true') b.click();
  const o = {};
  for (const dt of d.querySelectorAll('dt')) o[dt.textContent] = dt.nextElementSibling.textContent.replace(/\u00a0/g, ' ');
  o.hin = [...d.querySelectorAll('.bsn li')].map(li => li.textContent.replace(/\u00a0/g, ' '));
  o.links = [...d.querySelectorAll('.fglinks a')].map(a => [a.textContent, a.href, a.target, a.rel]);
  o.sub = b.querySelector('.bsm small').textContent;
  return o;
}, id);
const monate = s => (Number((/(\d+) Jahr/.exec(s) || [])[1]) || 0) * 12 + (Number((/(\d+) Monat/.exec(s) || [])[1]) || 0);
const euro = s => { const m = /([\d.]+) €/.exec(s || ''); return m ? Number(m[1].replace(/\./g, '')) : null; };
const nah = (a, b, d) => typeof a === 'number' && Math.abs(a - b) <= d;
const lage = p => p.evaluate(() => ({
  ids: [...document.querySelectorAll('#bsl > li.bsr')].map(li => li.id.slice(4)), zahl: document.getElementById('bscount').textContent,
  land: document.getElementById('bsland')?.value, laender: [...document.querySelectorAll('#bsland option')].map(o => o.textContent),
  kasse: document.getElementById('bskasse').value, kassen: [...document.querySelectorAll('#bskasse option')].map(o => o.textContent),
  hinweis: document.getElementById('bslhint')?.textContent || '', stand: document.getElementById('bsstand').textContent,
  quer: document.documentElement.scrollWidth - document.documentElement.clientWidth}));
const LBS = i => i.startsWith('lbs-');
(async () => {
  const teile = [
  async () => {
    const s = await seite({hash: '#bausparen', warte: 1800});
    const p = s.page;
    // Ansparzeit und Tilgungszeit von den Tarifseiten der LBS Süd: 50.000 €, Regelsparbeitrag, Abschlussgebühr vorab eingezahlt
    await setze(p, 50000, '', 800);
    const sued = {'lbs-sued-sprinter': [71, 98], 'lbs-sued-ankommer-5': [121, 148], 'lbs-sued-ankommer-6': [96, 115], 'lbs-sued-ankommer-35': [182, 230], 'lbs-sued-zinssparer': [141, 75]};
    const ist = {};
    for (const [id, [an, til]] of Object.entries(sued)) {
      const w = await werte(p, id);
      ist[id] = w && [monate(w.Zuteilung), an, monate(w['Abbezahlt nach']), til, /frühestens/.test(w.Zuteilung)];
    }
    ok('sued_zeiten_wie_veroeffentlicht', Object.values(ist).every(x => x && nah(x[0], x[1], 2) && nah(x[2], x[3], 2) && !x[4]), JSON.stringify(ist));
    await setze(p, 50000, '', 500);
    const bb = await werte(p, 'lbs-sued-bonusbringer');
    ok('sued_bonusbringer', bb && nah(monate(bb.Zuteilung), 83, 2) && nah(monate(bb['Abbezahlt nach']), 120, 2) && nah(euro(bb.Bonus), 1185, 15) && /extra/.test(bb.Bonus), JSON.stringify(bb));
    // Amtliche Darlehensbeispiele (30.000 € Darlehen bei 50.000 € Bausparsumme): Laufzeit und Zinsen auf den Euro genau
    const beispiele = {'lbs-nw-fin-10v1': [20870, 134, 3298], 'lbs-nw-fin-12': [20875, 209, 6406], 'lbs-nw-fin-mini': [20880, 78, 940], 'lbs-nw-mod-ecosprint': [20830, 83, 2956]};
    const d = {};
    for (const [id, [ein, n, z]] of Object.entries(beispiele)) {
      await setze(p, 50000, 0, ein);
      const w = await werte(p, id);
      d[id] = w && [euro(w.Bauspardarlehen), monate(w['Abbezahlt nach']), n, euro(w['Zinsen fürs Darlehen']), z];
    }
    ok('darlehen_wie_amtliche_beispiele', Object.values(d).every(x => x && nah(x[0], 30000, 5) && x[1] === x[2] && nah(x[3], x[4], 3)), JSON.stringify(d));
    // Beispiel der LBS NordWest: 20.000 €, 60 € im Monat, 143 Monate, 840 € Bonus, 496,14 € Zinsen, 15 € im Jahr
    await setze(p, 20000, 60, 0);
    const y = await werte(p, 'lbs-nw-young');
    ok('nordwest_beispiel', y && monate(y.Zuteilung) === 143 && euro(y.Bonus) === 840 && nah(euro(y.Zinsen), 496, 3) && /15 € im Jahr/.test(y['Kontogebühr']), JSON.stringify(y));
    // Der Bonus liegt auf einem Sonderkonto: Er steckt weder im Guthaben noch im Darlehen
    ok('bonus_extra', y && /extra/.test(y.Bonus) && nah(euro(y['Guthaben bei Zuteilung']) + euro(y.Bauspardarlehen), 20000, 2)
      && nah(euro(y['Guthaben bei Zuteilung']), 143 * 60 - 200 - 179 + 497, 5), JSON.stringify(y));
    // Darlehensgebühr (Agio) wird mitfinanziert und mit zurückgezahlt
    await setze(p, 50000, '', 0);
    const m = await werte(p, 'lbs-ht-home-m');
    ok('agio_mitfinanziert', m && nah(euro(m['Darlehensgebühr'].split('=')[1]), 266, 3) && monate(m['Abbezahlt nach']) === 96 && nah(euro(m['Zinsen fürs Darlehen']), 1697, 5), JSON.stringify(m));
    // Zinsbonus: eigene Zeile, erst ab der Mindestdauer; Jahresentgelt je 1.000 €, höchstens 30 €
    const plus = await werte(p, 'lbs-nw-plus'), kl = await werte(p, 'lbs-saar-klimafit');
    ok('zinsbonus', plus && nah(euro(plus.Bonus), 702, 10) && /0,25 % \+ 0,75 %/.test(plus.Guthabenzins) && kl && nah(euro(kl.Bonus), 570, 10), JSON.stringify([plus, kl]));
    await setze(p, 50000, 700, 0);
    const kf = await werte(p, 'lbs-saar-klimafit');
    ok('zinsbonus_zu_frueh', kf && monate(kf.Zuteilung) < 84 && /erst .*7 Jahre/.test(kf.Bonus), JSON.stringify(kf));
    await setze(p, 50000, '', 0);
    const g50 = await werte(p, 'lbs-sued-sprinter'), ht = await werte(p, 'lbs-ht-flex');
    await setze(p, 250000, '', 0);
    const g250 = await werte(p, 'lbs-sued-sprinter');
    await setze(p, 20000, '', 0);
    const fu = await werte(p, 'lbs-ht-future');
    ok('kontogebuehr', /^15 € im Jahr/.test(g50['Kontogebühr']) && /^30 € im Jahr/.test(g250['Kontogebühr']) && /^12 € im Jahr/.test(ht['Kontogebühr']) && fu && !fu['Kontogebühr'], JSON.stringify([g50, g250, ht, fu].map(x => x && x['Kontogebühr'])));
    // Hinweis zur Zuständigkeit und Weg zur Tarifseite
    ok('zustaendig', /^Die LBS Süd ist zuständig für Bayern, Baden-Württemberg und Rheinland-Pfalz\.$/.test(g50.hin[0]) && /^Die LBS Hessen-Thüringen ist zuständig für Hessen und Thüringen\.$/.test(ht.hin[0]), JSON.stringify([g50.hin[0], ht.hin[0]]));
    const l = g50.links.find(x => /Tarifseite/.test(x[0]));
    ok('tarifseite', l && l[0] === 'Tarifseite der LBS Süd ›' && l[1] === 'https://www.lbs.de/unternehmen/bausparkassen/lbs-sued/tarife/sprinter' && l[2] === '_blank' && /noopener/.test(l[3]), JSON.stringify(g50.links));
    ok('stand_je_tarif', g50.hin.some(h => /Stand der Tarifdaten: Dezember 2026/.test(h)), JSON.stringify(g50.hin));
    await s.zu('rechnung');
  },
  async () => {
    const s = await seite({hash: '#bausparen', warte: 1800});
    const p = s.page;
    const a = await lage(p);
    ok('alle_bundeslaender', a.land === '' && a.laender.length === 17 && a.laender[0] === 'Alle Bundesländer' && ['Bayern', 'Saarland', 'Thüringen'].every(x => a.laender.includes(x)), JSON.stringify([a.land, a.laender]));
    ok('fuenf_lbs_zur_wahl', ['LBS Hessen-Thüringen', 'LBS NordOst', 'LBS NordWest', 'LBS Saar', 'LBS Süd'].every(k => a.kassen.includes(k)) && a.kassen.includes('Alle Landesbausparkassen (LBS)') && a.kassen.length === 15, JSON.stringify(a.kassen));
    ok('hinweis_wahl', /Bundesland/.test(a.hinweis) && /zuständig/.test(a.hinweis), a.hinweis);
    const sub = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#bsl > li.bsr')].map(li => [li.id.slice(4), li.querySelector('.bsm small').textContent])));
    ok('regional_steht_dabei', Object.entries(sub).every(([i, t]) => LBS(i) === /regional/.test(t)) && Object.keys(sub).some(LBS), JSON.stringify(sub).slice(0, 600));
    const logos = await p.evaluate(() => [...document.querySelectorAll('#bsl > li.bsr[id^=bsr-lbs] .logo')].map(e => e.outerHTML));
    ok('logo_lbs', logos.length > 20 && logos.every(h => datei(h) === 'bsv-lbs'), JSON.stringify(logos.slice(0, 5)));
    // alle Landesbausparkassen auf einmal
    await p.selectOption('#bskasse', {label: 'Alle Landesbausparkassen (LBS)'}); await p.waitForTimeout(300);
    const nur = await lage(p);
    ok('nur_lbs', nur.ids.length > 30 && nur.ids.every(LBS) && /von 5 Bausparkassen/.test(nur.zahl), JSON.stringify([nur.zahl, nur.ids.length]));
    // Bayern: von den Landesbausparkassen bleibt nur die LBS Süd; die Auswahl „Alle LBS“ wird dort zur LBS Süd
    await p.selectOption('#bsland', 'Bayern'); await p.waitForTimeout(300);
    const nb = await lage(p);
    ok('lbs_wird_lbs_sued', nb.kasse === 'LBS Süd' && nb.ids.length === 6 && nb.ids.every(i => i.startsWith('lbs-sued')), JSON.stringify([nb.kasse, nb.ids]));
    await p.selectOption('#bskasse', ''); await p.waitForTimeout(300);
    const b = await lage(p);
    ok('bayern', b.ids.filter(LBS).every(i => i.startsWith('lbs-sued')) && b.ids.filter(LBS).length === 6 && b.ids.some(i => i.startsWith('sh-')) && b.kassen.filter(k => /LBS/.test(k)).join() === 'LBS Süd' && b.kassen.length === 10, JSON.stringify([b.ids, b.kassen]));
    ok('bayern_hinweis', /In Bayern ist die LBS Süd zuständig/.test(b.hinweis), b.hinweis);
    ok('nicht_mehr_regional', !await p.evaluate(() => [...document.querySelectorAll('#bsl .bsm small')].some(e => /regional/.test(e.textContent))), 'regional');
    // bleibt gemerkt
    await p.reload(); await p.waitForTimeout(1800);
    const g = await lage(p);
    ok('land_gemerkt', g.land === 'Bayern' && g.ids.join() === b.ids.join(), JSON.stringify([g.land, g.ids.length, b.ids.length]));
    // eine Bausparkasse, die es im neuen Land nicht gibt, wird wieder abgewählt
    await p.selectOption('#bskasse', {label: 'LBS Süd'}); await p.waitForTimeout(200);
    await p.selectOption('#bsland', 'Saarland'); await p.waitForTimeout(300);
    const sa = await lage(p);
    ok('anderes_land', sa.kasse === '' && /Im Saarland ist die LBS Saar zuständig/.test(sa.hinweis) && sa.ids.filter(LBS).every(i => i.startsWith('lbs-saar')) && sa.ids.some(i => !LBS(i)), JSON.stringify([sa.kasse, sa.hinweis, sa.ids]));
    ok('kopfzeile', /^79 Tarife von 13 Bausparkassen/.test(sa.stand) && !/Tarifstand/.test(sa.stand), sa.stand);
    // Fußtext: Rechenweg und Quellen passen zu den neuen Tarifen
    const fuss = await p.evaluate(() => { const L = [...document.querySelectorAll('footer [data-fuer~=bauspar]')]; return {t: L.map(e => e.textContent).join(' '), l: L.flatMap(e => [...e.querySelectorAll('a')].map(a => a.href))}; });
    ok('fusstext', !/sind nicht dabei/.test(fuss.t) && !/Kontogebühren, Förderung und Steuern sind nicht/.test(fuss.t) && /Kontogebühr/.test(fuss.t)
      && ['lbs-sued/tarife', 'lbs-nordwest/tarife', 'lbs-nordost/tarife', 'lbs-ht/tarife', 'lbs-saar/tarife-saar'].every(u => fuss.l.includes('https://www.lbs.de/unternehmen/bausparkassen/' + u)), JSON.stringify(fuss).slice(0, 900));
    // … und der Rechner ist erklärt: was „schnellstmöglich“ heißt, womit bei BHW gerechnet wird, woher Sondertilgung und Bewertungszahl stammen
    ok('fusstext_rechner', /[Ss]chnellstmöglich/.test(fuss.t) && /40\s%/.test(fuss.t) && /BHW/.test(fuss.t) && /50\s%/.test(fuss.t)
      && ['https://www.bausparkassen.de/bausparen/bauspar-lexikon/', 'https://www.finanztip.de/bausparvertrag/bewertungszahl-bausparvertrag/'].every(u => fuss.l.includes(u)), JSON.stringify(fuss).slice(0, 2200));
    // Suche: Kasse und Bundesland; der Treffer öffnet den Tarif, auch wenn gerade ein anderes Land gewählt ist
    const S = await p.evaluate(() => window.anlage.bsvSuche(['lbs', 'bayern']).map(x => { const d = document.createElement('div'); d.innerHTML = x.html; return d.textContent; }));
    ok('suche_lbs_bayern', S.length === 5 && S.slice(0, 4).every(t => /LBS Süd/.test(t)) && /Alle 6 Bauspartarife von LBS Süd/.test(S[4]), JSON.stringify(S));
    await p.evaluate(() => window.anlage.bsvSuche(['sprinter', 'lbs'])[0].go()); await p.waitForTimeout(500);
    const t = await lage(p);
    ok('suche_oeffnet_tarif', t.land === '' && t.ids.includes('lbs-sued-sprinter') && await p.evaluate(() => document.querySelector('#bsr-lbs-sued-sprinter')?.classList.contains('auf')), JSON.stringify([t.land, t.ids.length]));
    const S2 = await p.evaluate(() => { const L = window.anlage.bsvSuche(['landesbausparkasse']); const d = document.createElement('div'); d.innerHTML = L[4].html; L[4].go(); return d.textContent; }); await p.waitForTimeout(400);
    const alle = await lage(p);
    ok('suche_alle_lbs', /Alle 38 Bauspartarife der LBS/.test(S2) && alle.ids.length > 30 && alle.ids.every(LBS), JSON.stringify([S2, alle.ids.length]));
    await s.zu('land');
  },
  async () => {
    // Finder auf der Startseite: ohne Bundesland nur Bausparkassen, die es überall gibt
    const s = await seite({hash: '#start', warte: 1800});
    const p = s.page;
    const kassen = () => p.evaluate(() => { const L = window.anlage.bsvBeste({dauer: 4}, 0, 300, 9) || []; return [...L].map(r => r.t.kasse); });
    const ohne = await kassen(), kachel = (await p.textContent('.t-bsv')).replace(/\s+/g, ' ');
    ok('finder_ohne_land', ohne.length >= 3 && !ohne.some(k => /^LBS/.test(k)), JSON.stringify(ohne));
    ok('kachel', /ab \d,\d\d %Darlehen effektiv/.test(kachel) && !/0,69|1,46|1,51|1,77/.test(kachel), kachel);
    await p.evaluate(() => { location.hash = 'bausparen'; }); await p.waitForTimeout(900);
    await p.selectOption('#bsland', 'Bayern'); await p.waitForTimeout(300);
    const mit = await kassen();
    ok('finder_mit_land', mit.includes('LBS Süd') && !mit.some(k => /^LBS/.test(k) && k !== 'LBS Süd'), JSON.stringify(mit));
    await s.zu('finder');
  },
  async () => {
    for (const [name, w] of [['iphone', 320], ['handy', 390]]) {
      const s = await seite({hash: '#bausparen', w, h: 800, warte: 1800});
      for (const id of ['lbs-sued-sprinter', 'lbs-nw-plus', 'lbs-ht-comfort-s', 'lbs-no-komfort22']) await werte(s.page, id);
      await s.page.waitForTimeout(300);
      const l = await lage(s.page);
      const wahl = await s.page.evaluate(() => ['bsland', 'bskasse'].map(i => { const r = document.getElementById(i).getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right), Math.round(r.height)]; }));
      ok(name + '_passt', l.quer <= 0 && l.ids.length > 50 && wahl.every(r => r[0] >= 0 && r[1] <= w && r[2] >= 40), JSON.stringify([l.quer, l.ids.length, wahl]));
      await s.zu(name);
    }
  }];
  await Promise.all(teile.map(f => f().catch(e => ok('abbruch', false, String(e && e.stack || e).slice(0, 700)))));
  ende();
})();
