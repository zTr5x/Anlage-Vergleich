// Öffentliche Seite, lange offen: Alle zwei Stunden entstehen neue Daten. Die Seite merkt das an /version.json, holt sie nach
// und zeichnet nur die Bereiche neu, in denen sich etwas geändert hat. Neu geladen werden muss sie dafür nicht.
const {bauen, starten, oeffnen, pruefe, ende, basisUrl} = require('./hilfe');

// wartet auf echte Zeit: Die Uhr der Seite geht im Test vor
const pause = ms => new Promise(ok => setTimeout(ok, ms));
const bis = async (fn, ms = 5000) => { const ende = Date.now() + ms; for (;;) { if (await fn()) return true; if (Date.now() > ende) return false; await pause(50); } };
const VIERTEL = '16:00';   // etwas mehr als der Abstand von 15 Minuten

// Seite mit eigener Uhr und Daten, die der Test ändern kann:
//   z.fassung      was /version.json meldet (null: nicht erreichbar)
//   z.stand        wann die Daten geholt wurden, steht auch in /version.json
//   z.neu[name]    ändert die Antwort von /daten/name.json, name auch „kurse/ISIN“
//   z.kaputt       Namen, die der Server gerade nicht liefert
//   z.warten[name] diese Antwort kommt erst, wenn das Versprechen erfüllt ist
//   z.abrufe       was die Seite geholt hat; z.ereignisse() die Bereiche, die sie neu gezeichnet hat
async function offen(hash, groesse = {}) {
  const s = await oeffnen({pfad: null, ...groesse}), p = s.page;
  const z = {...s, p, fassung: 'A', stand: '2026-12-23T11:41:00+01:00', neu: {}, kaputt: new Set(), warten: {}, abrufe: []};
  await p.route(u => u.pathname === '/version.json', r => {
    z.abrufe.push('version');
    return z.fassung === null ? r.fulfill({status: 503, body: ''}) : r.fulfill({json: {gebaut: z.fassung, daten: z.stand}});
  });
  await p.route(u => /^\/daten\/.+\.json$/.test(u.pathname), async r => {
    const name = new URL(r.request().url()).pathname.slice(7, -5);
    z.abrufe.push(name);
    await z.warten[name];
    if (z.kaputt.has(name)) return r.fulfill({status: 503, body: ''});
    const a = await r.fetch();
    if (!z.neu[name] || !a.ok()) return r.fulfill({response: a});
    const j = await a.json();
    z.neu[name](j);
    return r.fulfill({response: a, json: j});
  });
  z.ereignisse = () => p.evaluate(() => window.__neu.splice(0));
  z.text = id => p.evaluate(id => (document.getElementById(id)?.textContent || '').replace(/\u00a0/g, ' ').trim(), id);
  z.vor = async (dauer = VIERTEL) => { z.abrufe = []; await p.clock.fastForward(dauer); };
  await p.clock.install();
  await p.goto(basisUrl() + '/' + hash, {waitUntil: 'load'});
  await p.evaluate(() => { window.__neu = []; document.addEventListener('anlage-daten', e => window.__neu.push(e.detail)); });
  // Die großen Listen der Anleihen lädt die Seite erst kurz nach dem Start
  await p.clock.fastForward('00:02');
  await bis(() => z.abrufe.includes('maerkte/banken'));
  return z;
}
const doc = (j, id) => j.docs.find(d => d.id === id).data;

(async () => {
  await starten(bauen());

  {
    const z = await offen('#krypto'), p = z.p;
    const preis = () => z.text('krpreis');
    const ether = wert => { z.neu.krypto = j => { const d = doc(j, 'liste'); d.coins.eth.eur = wert; d.spotZeit = '2026-12-23T13:41:00.000Z'; }; };
    await pruefe('neue_daten_auf_der_offenen_seite', async () => {
      if (!await bis(async () => /^\d/.test(await preis()), 10000)) return 'kein Kurs: ' + await preis();
      await p.click('label[for="krc-eth"]');
      await p.fill('#krbetrag', '2500');
      if (!await bis(async () => await preis() === '1.425,16 €')) return 'Ethereum nicht gewählt: ' + await preis();
      await z.ereignisse();
      await z.vor('10:00');
      await pause(400);
      if (z.abrufe.length) return 'zu früh nachgesehen: ' + z.abrufe.join(', ');
      // nichts Neues: Die Seite holt nur die Fassung und zeichnet nichts
      await z.vor('06:00');
      if (!await bis(() => z.abrufe.length)) return 'nach 16 Minuten nicht nachgesehen';
      await pause(400);
      if (z.abrufe.join() !== 'version') return 'andere Abrufe: ' + z.abrufe.join(', ');
      if ((await z.ereignisse()).length) return 'ohne neue Daten neu gezeichnet';
      // neue Fassung: Alle offenen Listen kommen neu, gezeichnet wird nur der Bereich mit anderen Zahlen
      ether(1498.76); z.fassung = 'B';
      await z.vor();
      if (!await bis(async () => await preis() === '1.498,76 €')) return 'neuer Kurs nicht gezeigt: ' + await preis();
      await bis(() => z.abrufe.includes('aktienanleihen'));
      await pause(400);
      const fehlt = ['version', 'angebote', 'meta/status', 'news', 'log', 'fonds', 'festgeld', 'bauspar', 'darlehen', 'edelmetalle', 'aktienanleihen', 'maerkte/movers', 'maerkte/anleihen']
        .filter(n => !z.abrufe.includes(n));
      if (fehlt.length) return 'nicht neu geholt: ' + fehlt.join(', ') + ' (Abrufe: ' + z.abrufe.join(', ') + ')';
      const doppelt = z.abrufe.filter((n, i) => z.abrufe.indexOf(n) !== i);
      if (doppelt.length) return 'mehrfach geholt: ' + doppelt.join(', ');
      const neu = await z.ereignisse();
      if (neu.join() !== 'kr') return 'andere Bereiche neu gezeichnet: ' + neu.join(', ');
      const r = await p.evaluate(() => ({betrag: document.getElementById('krbetrag').value, fokus: document.activeElement?.id, coin: document.querySelector('input[name=krcoin]:checked')?.id}));
      if (!/14:41 Uhr/.test(await z.text('krstand')) || !/^2\.?500$/.test(r.betrag) || r.fokus !== 'krbetrag' || r.coin !== 'krc-eth') return JSON.stringify([await z.text('krstand'), r]);
      // dieselbe Fassung: nichts mehr zu holen
      await z.vor();
      await pause(400);
      return z.abrufe.join() === 'version' || 'danach noch einmal geholt: ' + z.abrufe.join(', ');
    });
    await pruefe('im_hintergrund_erst_beim_zurueckkommen', async () => {
      const sicht = weg => p.evaluate(weg => { Object.defineProperty(document, 'hidden', {configurable: true, get: () => weg}); document.dispatchEvent(new Event('visibilitychange')); }, weg);
      await sicht(true);
      ether(1512.34); z.fassung = 'C';
      await z.vor('02:00:00');
      await pause(400);
      if (z.abrufe.length) return 'im Hintergrund nachgesehen: ' + z.abrufe.join(', ');
      await sicht(false);
      if (!await bis(async () => await preis() === '1.512,34 €')) return 'nach dem Zurückkommen alter Kurs: ' + await preis();
      await pause(400);
      // gleich noch einmal weg und zurück: kein neuer Abruf
      z.abrufe = [];
      await sicht(true); await sicht(false);
      await pause(400);
      return !z.abrufe.length || 'sofort wieder nachgesehen: ' + z.abrufe.join(', ');
    });
    await pruefe('zeit_oben_zieht_mit', async () => {
      const oben = () => z.text('aktstand'), alt = await oben(), neu = 'Zuletzt aktualisiert: 23.12.2026, 15:41 Uhr';
      z.stand = '2026-12-23T15:41:00+01:00'; z.fassung = 'D';
      await z.vor();
      if (alt !== 'Zuletzt aktualisiert: 23.12.2026, 11:41 Uhr' || !await bis(async () => await oben() === neu)) return alt + ' → ' + await oben();
      // Antwortet der Server gerade nicht, bleibt die letzte bekannte Zeit stehen
      z.fassung = null;
      await z.vor();
      if (!await bis(() => z.abrufe.length)) return 'nicht nachgesehen';
      await pause(300);
      return await oben() === neu || 'nach dem Ausfall: ' + await oben();
    });
    await z.zu('neue_daten');
  }

  // Fällt eine Datei beim Nachholen aus, bleibt der Bereich, wie er ist, und kommt beim nächsten Mal nach
  {
    const z = await offen('#krypto'), p = z.p;
    const preis = () => z.text('krpreis');
    await pruefe('eine_datei_faellt_aus', async () => {
      if (!await bis(async () => /^\d/.test(await preis()), 10000)) return 'kein Kurs: ' + await preis();
      const alt = await preis(), stand = await z.text('krstand');
      await pause(400);
      await z.ereignisse();
      z.fassung = 'B'; z.kaputt.add('krypto');
      z.neu.krypto = j => { doc(j, 'liste').coins.btc.eur = 61234.5; };
      z.neu.edelmetalle = j => { doc(j, 'liste').metalle.gold.eurOz = 3999.5; };
      await z.vor();
      if (!await bis(async () => (await p.evaluate(() => window.__neu)).includes('em'))) return 'Edelmetalle nicht neu gezeichnet: ' + z.abrufe.join(', ');
      await pause(400);
      if (await preis() !== alt || await z.text('krstand') !== stand) return 'Krypto trotz Ausfall geändert: ' + await preis() + ' / ' + await z.text('krstand');
      await z.ereignisse();
      z.kaputt.clear();
      await z.vor();
      if (!await bis(async () => await preis() === '61.234,50 €')) return 'nicht nachgeholt: ' + await preis();
      await pause(400);
      if (z.abrufe.join() !== 'version,krypto,krkurse/btc') return 'mehr als nötig nachgeholt: ' + z.abrufe.join(', ');
      const neu = await z.ereignisse();
      if (neu.join() !== 'kr') return 'auch neu gezeichnet: ' + neu.join(', ');
      await z.vor();
      await pause(400);
      return z.abrufe.join() === 'version' || 'danach noch einmal geholt: ' + z.abrufe.join(', ');
    });
    await z.zu('eine_datei_faellt_aus');
  }

  // Antwortet /version.json nicht, bleibt alles, wie es ist; ist sie wieder da, holt die Seite die Daten sicherheitshalber neu
  {
    const s = await offen('#krypto');
    await pruefe('ohne_fassung', async () => {
      const preis = () => s.text('krpreis');
      if (!await bis(async () => /^\d/.test(await preis()), 10000)) return 'kein Kurs: ' + await preis();
      s.fassung = null;
      s.neu.krypto = j => { doc(j, 'liste').coins.btc.eur = 61234.5; };
      await s.vor();
      await pause(400);
      if (s.abrufe.join() !== 'version') return 'ohne Fassung geholt: ' + s.abrufe.join(', ');
      s.fassung = 'B';
      await s.vor();
      return await bis(async () => await preis() === '61.234,50 €') || 'nicht nachgeholt: ' + await preis();
    });
    await s.zu('ohne_fassung');
  }

  // Das Gerät schläft mitten in einem Abruf ein: Beim Aufwachen gibt es eine neue Fassung, und der alte Abruf scheitert erst danach
  {
    const z = await offen('#krypto'), p = z.p, NAME = 'kurse/DE0005933956';
    await pruefe('haengender_abruf', async () => {
      const lies = () => p.evaluate(n => window.claude.use('db').then(db => db.doc(n).get()).then(d => (d.exists ? 'da' : 'fehlt'), e => `${e.name} ${e.code}`), NAME);
      let los;
      z.warten[NAME] = new Promise(ok => { los = ok; });
      const erster = lies();
      if (!await bis(() => z.abrufe.includes(NAME))) return 'nicht geholt';
      z.fassung = 'B';
      await z.vor();
      if (!await bis(() => z.abrufe.includes('maerkte/movers'))) return 'neue Fassung nicht geholt: ' + z.abrufe.join(', ');
      delete z.warten[NAME];
      const zweiter = await lies();
      z.kaputt.add(NAME); los();
      const a = await erster;
      const dritter = await lies(), wieoft = z.abrufe.filter(n => n === NAME).length;
      return (a === 'Error unavailable' && zweiter === 'da' && dritter === 'da' && wieoft === 1) || JSON.stringify([a, zweiter, dritter, wieoft]);
    });
    await z.zu('haengender_abruf');
  }

  // Fonds: neuer Kurs auf der offenen Detailseite samt Kursverlauf (eigene Datei) und ein neuer Fonds in der Liste
  {
    const ISIN = 'DE0005933956', z = await offen('#fonds-' + ISIN.toLowerCase()), p = z.p;
    await pruefe('neuer_kurs_und_neuer_fonds', async () => {
      const ende = () => p.evaluate(() => document.getElementById('dcnote')?.textContent.replace(/\u00a0/g, ' ') || '');
      if (!await bis(() => p.evaluate(() => !!document.querySelector('#dchart svg path')), 10000)) return 'kein Kursverlauf: ' + await ende();
      const vorher = await p.evaluate(() => document.getElementById('dbody').innerText.replace(/\u00a0/g, ' '));
      if (/234,56/.test(vorher)) return 'der neue Kurs steht schon da';
      z.neu.fonds = j => {
        const f = doc(j, ISIN);
        f.kurs.wert = 234.56; f.h += 'x';
      };
      z.neu['kurse/' + ISIN] = j => { const l = j.p[j.p.length - 1]; j.p.push([l[0] + 1, 234.56]); };
      z.fassung = 'B';
      await z.vor();
      if (!await bis(() => p.evaluate(() => /234,56/.test(document.getElementById('dbody').innerText)))) return 'neuer Kurs fehlt auf der Detailseite';
      if (!await bis(() => z.abrufe.includes('kurse/' + ISIN))) return 'Kursverlauf nicht neu geholt: ' + z.abrufe.join(', ');
      // Kommt der Kursverlauf beim nächsten Mal nicht an, bleibt der alte stehen
      const linie = () => p.evaluate(() => document.querySelector('#dchart svg path.ln')?.getAttribute('d') || '');
      await pause(400);
      const alt = await linie();
      z.kaputt.add('kurse/' + ISIN); z.fassung = 'C';
      z.neu.fonds = j => { const f = doc(j, ISIN); f.kurs = {...f.kurs, wert: 245.67, datum: '2026-12-22', zeit: '14:47'}; f.perf.w1 = 7.77; f.h += 'y'; };
      await z.vor();
      if (!await bis(() => p.evaluate(() => /7,77/.test(document.querySelector('#dbody .ptab').innerText)))) return 'Wertentwicklung nicht neu';
      await pause(400);
      if (!alt || await linie() !== alt) return `Kursverlauf ist weg: ${await ende()}`;
      await p.evaluate(() => { location.hash = '#fonds'; });
      if (!await bis(async () => /^6 Fonds und ETFs · neueste Kurse vom 22\.12\.2026, 14:47 Uhr · alle zwei/.test(await z.text('fstand')))) return 'Stand: ' + await z.text('fstand');
      z.neu.fonds = j => { j.docs.push({id: 'LU0000000991', data: {...doc(j, ISIN), isin: 'LU0000000991', name: 'Ganz Neuer Testfonds', kurz: 'Ganz Neuer Testfonds'}}); };
      z.fassung = 'D';
      await z.vor();
      if (!await bis(async () => /^7 Fonds/.test(await z.text('fstand')))) return 'Anzahl mit dem neuen Fonds: ' + await z.text('fstand');
      return await p.evaluate(() => [...document.querySelectorAll('#fliste .frow')].some(l => l.dataset.isin === 'LU0000000991')) || 'neuer Fonds nicht in der Liste';
    });
    await z.zu('neuer_fonds');
  }

  // Wer die Fondsseite gerade liest oder dort rechnet, wird von neuen Kursen nicht gestört: Feld, Schreibmarke, Aufgeklapptes und Scrollposition bleiben
  for (const [geraet, w, h] of [['breit', 1280, 900], ['schmal', 390, 800]]) {
    const ISIN = 'DE0008474024', z = await offen('#fonds-' + ISIN.toLowerCase(), {w, h}), p = z.p;
    await pruefe('fondsseite_bleibt_stehen_' + geraet, async () => {
      if (!await bis(() => p.evaluate(() => !!document.querySelector('#dchart svg path') && !!document.getElementById('dlall')), 10000)) return 'Fondsseite nicht vollständig';
      await p.click('#dlall');
      if (await p.evaluate(() => !!document.getElementById('stx-fd-k'))) await p.click('#stx-fd-k');
      await p.fill('#rbetrag', '54321');
      await pause(400);
      const lage = () => p.evaluate(() => { const e = document.activeElement, t = id => (document.getElementById(id)?.textContent || '').replace(/\u00a0/g, ' ');
        return {selbes: e === window.__feld, id: e.id, wert: e.value, marke: e.selectionStart, laender: document.getElementById('dlall')?.getAttribute('aria-expanded'), steuer: document.getElementById('stx-fd-k')?.getAttribute('aria-expanded'),
          oben: Math.round(e.getBoundingClientRect().top), preis: t('dwert'), jahr: document.querySelector('#dbody .kpis .kpi:last-child b').textContent, woche: document.querySelector('#dbody .ptab tbody tr td').textContent, karte: !!document.querySelector('#dkarte svg')}; });
      // Das Aufklappen des Steuerrechners scrollt sanft nach: erst ausrollen lassen, dann ins Bild holen
      const ruhig = async () => { let y = -1, n = 0; await bis(async () => { const x = await p.evaluate(() => scrollY); n = x === y ? n + 1 : 0; y = x; return n >= 6; }); };
      await ruhig();
      await p.evaluate(() => { const e = document.getElementById('rbetrag'); window.__feld = e; e.scrollIntoView({block: 'center', behavior: 'instant'}); e.setSelectionRange(2, 2); });
      await ruhig();
      const a = await lage();
      z.neu.fonds = j => { const f = doc(j, ISIN); f.kurs.wert = 234.56; f.perf.w1 = 7.77; f.pa.y5 = 8.88; f.h += 'x'; };
      z.neu['kurse/' + ISIN] = j => { const l = j.p[j.p.length - 1]; j.p.push([l[0] + 1, 234.56]); };
      z.neu['fondsinfo/' + ISIN] = j => { j.laender[0][1] = 43.21; };
      z.fassung = 'B';
      await z.vor();
      if (!await bis(async () => /234,56/.test((await lage()).preis))) return 'neuer Kurs fehlt: ' + JSON.stringify(await lage());
      await pause(600);
      const b = await lage();
      if (!/43,2/.test(await z.text('dlaender'))) return 'Länder nicht neu: ' + (await z.text('dlaender')).slice(0, 200);
      if (!/7,77/.test(b.woche) || !/8,88/.test(b.jahr)) return 'Wertentwicklung nicht neu: ' + JSON.stringify(b);
      for (const k of ['selbes', 'id', 'wert', 'marke', 'laender', 'steuer', 'karte']) if (a[k] !== b[k]) return `${k}: ${a[k]} → ${b[k]}`;
      // Das Feld steht noch an derselben Stelle im Fenster, auch wenn darüber eine Zeile dazukommt
      return (a.selbes && a.id === 'rbetrag' && a.marke === 2 && a.oben > 200 && a.laender === 'true' && Math.abs(a.oben - b.oben) <= 2) || JSON.stringify([a, b]);
    });
    await z.zu('fondsseite_' + geraet);
  }

  // Edelmetalle: Zum neuen Preis gehört auch der neue Kursverlauf
  {
    const z = await offen('#edelmetalle'), p = z.p;
    await pruefe('edelmetalle_kursverlauf', async () => {
      if (!await bis(() => p.evaluate(() => !!document.querySelector('#v-edelmetalle .chart svg path')), 10000)) return 'kein Kursverlauf';
      const vorher = z.abrufe.filter(n => n.startsWith('emkurse/'));
      z.neu.edelmetalle = j => { doc(j, 'liste').metalle.gold.eurOz = 3999.5; };
      z.fassung = 'B';
      await z.vor();
      return await bis(() => z.abrufe.some(n => n.startsWith('emkurse/'))) || `Kursverlauf nicht neu geholt (vorher ${vorher.join(', ')}): ` + z.abrufe.join(', ');
    });
    await z.zu('edelmetalle_kursverlauf');
  }

  await ende();
})();
