// Öffentliche Seite (gebaut aus der Fixture): Daten kommen aus /daten/…, Claude-Teile sind versteckt,
// die Auswahl für den Vergleich bleibt im Browser, Schreiben wird abgelehnt. Keine Seitenfehler, keine CSP-Verstöße, nur eigene Anfragen.
const {bauen, starten, oeffnen, pruefe, melde, ende, basisUrl, STAND} = require('./hilfe');
const fs = require('fs'), path = require('path'), {pathToFileURL} = require('url');

// Vorgaben aus dem Admin für die nächste Seite: in den Speicher des Testservers (wie KV)
let LEER = null;
const mische = (ziel, mehr) => { for (const [k, v] of Object.entries(mehr)) { if (v && typeof v === 'object' && !Array.isArray(v) && ziel[k] && typeof ziel[k] === 'object') mische(ziel[k], v); else ziel[k] = v; } return ziel; };
const vorgaben = async (mehr = {}) => {
  const r = await fetch(basisUrl() + '/__test/kv', {method: 'PUT', body: JSON.stringify(mische(structuredClone(LEER), mehr))});
  if (r.status !== 204) throw new Error('Vorgaben nicht gesetzt: ' + r.status);
};
const keineVorgaben = () => fetch(basisUrl() + '/__test/kv', {method: 'DELETE'});
const verzoegern = ms => fetch(basisUrl() + '/__test/verzoegerung?ms=' + ms);
const angebot = id => JSON.parse(fs.readFileSync(path.join(STAND, 'angebote', id + '.json'), 'utf8'));
const tag = (plus = 0) => { const d = new Date(Date.now() + plus * 864e5); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const warte = (p, fn, arg, ms = 6000) => p.waitForFunction(fn, arg, {timeout: ms}).then(() => true, () => false);
// Wo taucht ein Tagesgeld-Angebot auf: Liste, Bankauswahl, Suche in der Seitenleiste
async function tgSpuren(p, id, bank, produkt) {
  await p.waitForSelector('#liste li[data-id]', {timeout: 10000});
  const inListe = await p.evaluate(id => !!document.querySelector(`#liste li[data-id="${CSS.escape(id)}"]`), id);
  await p.click('#bankq');
  await p.waitForSelector('#banklist [role=option]', {timeout: 4000});
  const inAuswahl = await p.evaluate(t => [...document.querySelectorAll('#banklist [role=option] .ot')].some(e => e.firstChild?.textContent === t), bank + ' – ' + produkt);
  await p.keyboard.press('Escape');
  await p.click('#sblupe');
  await p.waitForTimeout(300);
  await p.keyboard.type(bank);
  await p.waitForTimeout(700);
  const inSuche = await p.evaluate(b => [...document.querySelectorAll('#sbsliste [role=option]')].some(li => (li.querySelector('.sr')?.textContent || '').startsWith('Tagesgeld') && li.querySelector('b')?.textContent === b), bank);
  return {inListe, inAuswahl, inSuche};
}

// Ansicht → Adresse (wie ziel() in index.html sie versteht)
const ANSICHTEN = {start: '#start', tagesgeld: '#tagesgeld', festgeld: '#festgeld', bauspar: '#bausparen', rente: '#rente', vorsorge: '#altersvorsorge', versicherungen: '#versicherungen', rv: '#rentenversicherung', lv: '#lebensversicherung', rlv: '#risikoleben', bu: '#berufsunfaehigkeit', fonds: '#fonds',
  aktien: '#aktien', anleihen: '#anleihen', aa: '#aktienanleihen', edelmetalle: '#edelmetalle', krypto: '#krypto', darlehen: '#darlehen'};

(async () => {
  await starten(bauen());

  {
    const s = await oeffnen();
    const p = s.page;
    await pruefe('abschnitte_laden', async () => {
      const schlecht = [];
      for (const [v, h] of Object.entries(ANSICHTEN)) {
        await p.evaluate(x => { location.hash = x; }, h);
        const fertig = await p.waitForFunction(v => {
          const el = document.getElementById('v-' + v);
          if (!el || el.hidden) return false;
          const st = el.querySelector('.stand');
          if (!st) return true;
          const t = st.textContent.trim();
          if (!t || /geladen/i.test(t)) return false;
          return /\d/.test(t);
        }, v, {timeout: 10000}).then(() => true, () => false);
        if (!fertig) schlecht.push(v + ': ' + await p.evaluate(v => document.querySelector('#v-' + v + ' .stand')?.textContent.trim() ?? '(keine Ansicht)', v));
      }
      return schlecht.length ? schlecht.join(' | ') : true;
    });

    // Die Zahlen für den Inflationsrechner kommen aus dem Datenstand (Fixture: Dezember 2026) und nicht aus den fest eingetragenen
    await pruefe('inflation_zahlen', async () => {
      await p.evaluate(() => { location.hash = '#tagesgeld'; });
      await p.waitForSelector('#inf-tg-k', {timeout: 8000});
      await p.click('#inf-tg-k');
      const da = await warte(p, () => /Dez\. 2026: 2,4/.test(document.getElementById('inf-tg-ch')?.textContent) && /0,81/.test(document.getElementById('inf-tg-sh')?.textContent));
      const r = await p.evaluate(() => ['-ch', '-sh', '-u'].map(s => document.getElementById('inf-tg' + s)?.textContent).join(' | '));
      await p.click('#inf-tg-k');
      return (da && /Kaufkraft/.test(r)) || r;
    });

    // Firmenlogos kommen als Hintergrundbild aus einem Paket (logos/firmen-N.css): Das muss auch mit der strengen CSP der Website gehen
    await pruefe('firmenlogos', async () => {
      await p.evaluate(() => { const k = document.createElement('div'); k.id = 't-fa'; k.innerHTML = window.anlage.firma({name: 'SAP SE'}, 'lg-row') + window.anlage.firma({name: 'Commerzbank AG'}, 'lg-row'); document.body.append(k); });
      const da = await warte(p, () => {
        const i = document.querySelector('#t-fa i'), b = document.querySelector('#t-fa img');
        return !!i && !!b && /^url\("data:image\/webp;base64,/.test(getComputedStyle(i).backgroundImage) && i.getBoundingClientRect().height > 20;
      });
      const r = await p.evaluate(async () => { const b = new Image(); b.src = getComputedStyle(document.querySelector('#t-fa i') || document.body).backgroundImage.slice(5, -2); await b.decode().catch(() => {}); return b.naturalWidth; });
      await p.evaluate(() => document.getElementById('t-fa').remove());
      return (da && r > 40) || `Logo nicht da (Breite ${r})`;
    });

    // Skripte und CSS nur mit Version in der Adresse: Sonst nimmt der Browser nach einem Update noch Stunden die alten
    await pruefe('adressen_mit_version', async () => {
      const L = await p.evaluate(() => performance.getEntriesByType('resource').map(e => new URL(e.name)).filter(u => u.origin === location.origin && /\.(js|css)$/.test(u.pathname)).map(u => u.pathname + u.search));
      const ohne = L.filter(x => !/\?v=[0-9a-f]{10}$/.test(x));
      return L.length < 25 || !L.some(x => x.startsWith('/logos/firmen-')) ? 'nur ' + L.length + ' Dateien gesehen' : ohne.length ? ohne.slice(0, 5).join(' ') : true;
    });
    await pruefe('claude_teile_versteckt', async () => {
      const r = await p.evaluate(() => ['section[aria-labelledby=ekh]', '#pruefbox', '#pruefen', 'section.snews', 'section[aria-labelledby=mnh]']
        .map(sel => { const l = document.querySelectorAll(sel); return [sel, l.length, l.length ? getComputedStyle(l[0]).display : '-']; }));
      const schlecht = r.filter(([, n, d]) => n !== 1 || d !== 'none');
      return schlecht.length ? JSON.stringify(schlecht) : true;
    });

    // ohne Claude-Konto: der Knopf unten in der Seitenleiste heißt „Einstellungen“
    await pruefe('einstellungen_knopf', async () => {
      const r = await p.evaluate(() => [document.getElementById('sbname')?.textContent, document.getElementById('sbsub')?.textContent]);
      return (r[0] === 'Einstellungen' && r[1] === 'Darstellung und Steuern') || JSON.stringify(r);
    });

    // Wann die Daten zuletzt geholt wurden (bericht.json der Fixture: 21.12.2026, 3:41 Uhr) steht unten auf jeder Seite, der Takt auch bei den Fonds
    await pruefe('stand_der_daten', async () => {
      await p.evaluate(() => { location.hash = '#fonds'; });
      const r = await p.evaluate(() => { const e = document.getElementById('datenstand'), z = e?.closest('p');
        return {zeile: (z?.textContent || '').replace(/\u00a0/g, ' '), sichtbar: !!z?.checkVisibility(), fonds: document.getElementById('fstand').textContent.replace(/\u00a0/g, ' ')}; });
      return (r.sichtbar && /etwa alle zwei Stunden.*\. Zuletzt: 21\.12\.2026, 03:41 Uhr\.$/.test(r.zeile) && /^6 Fonds und ETFs · neueste Kurse vom 18\.12\.2026, 22:47 Uhr · alle zwei Stunden aktualisiert$/.test(r.fonds)) || JSON.stringify(r);
    });

    // … und klein ganz oben, in jedem Bereich gleich: über der Überschrift, unter Meldung und Kopfzeile, nicht unter dem Bild
    await pruefe('zuletzt_aktualisiert', async () => {
      const schlecht = [];
      for (const h of ['#start', '#fonds', '#krypto', '#vergleich', '#start']) {
        await p.evaluate(h => { location.hash = h; scrollTo(0, 0); }, h);
        await p.waitForTimeout(120);
        const r = await p.evaluate(() => { const e = document.getElementById('aktstand'); if (!e) return {fehlt: true};
          const g = document.createRange(); g.selectNodeContents(e); const a = g.getBoundingClientRect(), s = getComputedStyle(e), h = document.querySelector('.view:not([hidden]) h1').getBoundingClientRect();
          const kopf = Math.max(0, ...['#eil', '.nav'].map(q => document.querySelector(q)).filter(x => x?.checkVisibility()).map(x => x.getBoundingClientRect().bottom));
          return {text: e.textContent.replace(/\u00a0/g, ' '), px: parseFloat(s.fontSize), oben: a.top - kopf, abstand: h.top - a.bottom, hoch: a.height, links: a.left, rechts: innerWidth - a.right, hg: document.getElementById('hg').getBoundingClientRect().top - a.bottom}; });
        if (!(r.text === 'Zuletzt aktualisiert: 21.12.2026, 03:41 Uhr' && r.px >= 13 && r.px <= 15 && r.oben >= 0 && r.oben <= 24 && r.abstand >= 8 && r.hoch < 40 && r.links >= 8 && r.rechts >= 8)) schlecht.push([h, r]);
      }
      return schlecht.length ? JSON.stringify(schlecht) : true;
    });

    // Wer weitergeht, während die Seite noch sanft rollt, landet trotzdem oben, und zurück geht es an die alte Stelle
    await pruefe('wechsel_beim_rollen', async () => {
      const schlecht = [];
      for (const nach of [120, 260, 400]) {
        const r = await p.evaluate(async nach => {
          const w = ms => new Promise(f => setTimeout(f, ms)), bild = () => new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f)));
          const zu = h => new Promise(f => { if (location.hash === h) { f(); return; } addEventListener('ansicht', () => bild().then(f), {once: true}); location.hash = h; }), y = () => Math.round(scrollY);
          await zu('#start'); await zu('#tagesgeld');
          scrollTo({top: 0, behavior: 'instant'}); await w(80);
          document.querySelector('footer').scrollIntoView({behavior: 'smooth'});
          await w(nach);
          const weg = y(); await zu('#fonds'); const oben = y();
          await zu('#tagesgeld'); const zurueck = y(); await zu('#fonds');
          return {nach, weg, oben, zurueck};
        }, nach);
        if (r.oben || Math.abs(r.zurueck - r.weg) > 400) schlecht.push(r);
      }
      return schlecht.length ? JSON.stringify(schlecht) : true;
    });

    // Beim Hereinfliegen ist der Bereich kurz verkleinert: Die Überschrift der Sprungmarke steht danach trotzdem oben im Bild (alle Wege: tests/p1/sprung.test.js)
    await pruefe('sprungmarke_nach_wechsel', async () => {
      const r = await p.evaluate(async () => {
        const w = ms => new Promise(f => setTimeout(f, ms));
        document.querySelector('footer').scrollIntoView({behavior: 'smooth'}); await w(200);
        location.hash = '#altersvorsorge-angebote'; await w(1300);
        const oben = Math.round(document.getElementById('avah').getBoundingClientRect().top); location.hash = '#fonds';
        return oben;
      });
      return r >= 0 && r <= 120 ? true : 'Überschrift bei ' + r;
    });

    // Vormerken schreibt in die Datenbank von Claude: Hier könnte es nur scheitern, also gibt es das Feld nicht
    await pruefe('fonds_vormerken_nur_in_claude', async () => {
      const lies = () => p.evaluate(() => ({feld: !!document.getElementById('fwunsch')?.checkVisibility(), text: document.querySelector('main').innerText.replace(/\u00a0/g, ' ')}));
      const liste = await lies();
      await p.evaluate(() => { location.hash = '#fonds-lu0323578657'; });
      await p.waitForFunction(() => /gibt es hier noch nicht/.test(document.getElementById('dbody').textContent));
      const fehlt = await lies();
      await p.evaluate(() => { location.hash = '#fonds'; });
      return (!liste.feld && !/vormerk/i.test(liste.text) && /ISIN LU0323578657/.test(fehlt.text) && !/vormerk/i.test(fehlt.text)) || JSON.stringify([liste.feld, fehlt.text.slice(0, 300)]);
    });

    await pruefe('recht_links', async () => {
      const r = await p.evaluate(() => ['/impressum.html', '/datenschutz.html'].map(h => {
        const a = document.querySelector(`footer a[href="${h}"]`);
        return [h, !!a && a.checkVisibility()];
      }));
      return r.every(([, sichtbar]) => sichtbar) || JSON.stringify(r);
    });

    await pruefe('schreiben_abgelehnt', async () => {
      const r = await p.evaluate(async () => {
        const db = await window.claude.use('db');
        const ref = db.doc('angebote/x');
        const out = [];
        for (const [n, f] of [['set', () => ref.set({})], ['update', () => ref.update({a: 1})], ['delete', () => ref.delete()]]) {
          try { await f(); out.push(n + ': kein Fehler'); } catch (e) { out.push(n + ': ' + (e && e.code)); }
        }
        return out;
      });
      return r.every(x => x.endsWith('permission-denied')) || r.join(', ');
    });
    await s.zu('seite');
  }

  {
    const s = await oeffnen({pfad: '/#fonds'});
    const p = s.page;
    const kurse = [];
    p.on('request', r => { const m = /\/daten\/kurse\/([A-Z0-9]+)\.json$/.exec(new URL(r.url()).pathname); if (m) kurse.push(m[1]); });
    await pruefe('fonds_kurse_bei_bedarf', async () => {
      await p.waitForSelector('#fliste .fpick', {timeout: 10000});
      await p.waitForTimeout(500);
      const vorher = kurse.length;
      const isin = (await p.$eval('#fliste .fpick', a => a.getAttribute('href'))).replace('#fonds-', '').toUpperCase();
      await p.click('#fliste .fpick');
      const gezeichnet = await p.waitForFunction(() => {
        const b = document.getElementById('dchart');
        return !!b && !!b.querySelector('svg path') && !/sobald die Kursdaten geladen sind/.test(document.getElementById('dcnote')?.textContent || '');
      }, null, {timeout: 10000}).then(() => true, () => false);
      if (vorher) return `Kurse schon vor dem Öffnen geladen: ${kurse.slice(0, vorher).join(', ')}`;
      if (!kurse.includes(isin)) return `keine Anfrage für kurse/${isin}.json (Anfragen: ${kurse.join(', ') || 'keine'})`;
      return gezeichnet || 'Kursverlauf nicht gezeichnet: ' + await p.evaluate(() => document.getElementById('dcnote')?.textContent || '(kein Hinweis)');
    });
    await s.zu('fonds');
  }

  {
    const s = await oeffnen({pfad: '/#tagesgeld'});
    const p = s.page;
    await pruefe('vergleich_lokal', async () => {
      await p.waitForSelector('#info button[data-vgl]', {timeout: 10000});
      const bank = await p.$eval('#rBank', e => (e.firstChild?.textContent || e.textContent).trim());
      await p.click('#info button[data-vgl]');
      await p.evaluate(() => { location.hash = '#vergleich'; });
      const gelistet = () => warte(p, b => (document.getElementById('vkarten')?.innerText || '').includes(b), bank, 8000);
      if (!await gelistet()) return `nach dem Klick auf „Vergleichen“ nicht im Vergleich: ${bank}`;
      await p.reload({waitUntil: 'load'});
      if (!await gelistet()) return `nach dem Neuladen nicht mehr im Vergleich: ${bank}`;
      return true;
    });
    await s.zu('vergleich');
  }

  // ---------- Vorgaben aus dem Admin (Task 5) ----------
  LEER = (await import(pathToFileURL(path.join(__dirname, '..', '..', 'lib', 'schema.js')).href)).LEER;

  // Kontrolle ohne Vorgaben: Ränge, Festgeld- und Fondsreihenfolge, wo ein Angebot überall auftaucht
  const K = {};
  {
    await keineVorgaben();
    const s = await oeffnen({pfad: '/#tagesgeld'});
    const p = s.page;
    await pruefe('kontrolle_ohne_vorgaben', async () => {
      await p.waitForSelector('#liste li.row[data-id]', {timeout: 10000});
      const r = await p.evaluate(() => ({ids: [...document.querySelectorAll('#liste li.row:not(.off)')].map(li => [li.dataset.id, li.querySelector('.rk')?.textContent]),
        best: document.getElementById('rBank').firstChild?.textContent.trim()}));
      if (r.ids.length < 5) return 'zu wenige Angebote: ' + JSON.stringify(r);
      K.zweit = r.ids[1][0]; K.fuenft = r.ids[4][0]; K.best = r.best;
      if (r.ids[4][1] !== '5') return 'Rang 5 fehlt: ' + JSON.stringify(r.ids);
      const a = angebot(K.zweit);
      K.bank = a.bank; K.produkt = a.produkt;
      const sp = await tgSpuren(p, K.zweit, a.bank, a.produkt);
      if (!sp.inListe || !sp.inAuswahl || !sp.inSuche) return 'Angebot ohne Vorgaben nicht überall zu finden: ' + JSON.stringify(sp);
      await p.evaluate(() => { location.hash = '#festgeld'; });
      await p.waitForSelector('#fgl .bsk[data-id]', {timeout: 10000});
      K.fg = await p.$eval('#fgl .bsk[data-id]', b => b.dataset.id);
      await p.evaluate(() => { location.hash = '#fonds'; });
      await p.waitForSelector('#fliste .frow', {timeout: 10000});
      K.fonds = await p.$$eval('#fliste .frow', l => l.map(li => li.dataset.isin));
      return K.fonds.length >= 3 || 'zu wenige Fonds: ' + K.fonds.join(',');
    });
    await s.zu('kontrolle');
  }

  {
    await vorgaben({meldung: {an: true, titel: 'Hinweis vom Betreiber', link: '#festgeld'}});
    const s = await oeffnen({pfad: '/#tagesgeld'});
    const p = s.page;
    await pruefe('meldung_ersetzt_automatik', async () => {
      if (!await warte(p, () => document.getElementById('eilkopf')?.textContent === 'Hinweis vom Betreiber' && !document.getElementById('eil').hidden))
        return 'Meldung: ' + await p.evaluate(() => JSON.stringify([document.getElementById('eilkopf')?.textContent, document.getElementById('eil')?.hidden]));
      await p.click('#eila');
      return await warte(p, () => !document.getElementById('v-festgeld').hidden, null, 4000) || 'Festgeld nicht geöffnet: ' + await p.evaluate(() => location.hash);
    });
    await s.zu('meldung');
  }

  {
    await vorgaben({meldung: {an: true, titel: 'Abgelaufene Meldung', bis: tag(-1)}});
    const s = await oeffnen({pfad: '/#tagesgeld'});
    const p = s.page;
    await pruefe('meldung_abgelaufen', async () => {
      if (await warte(p, () => document.getElementById('eilkopf')?.textContent === 'Abgelaufene Meldung', null, 3500)) return 'abgelaufene Meldung wird gezeigt';
      // bis heute: noch zu sehen
      await vorgaben({meldung: {an: true, titel: 'Abgelaufene Meldung', bis: tag(0)}});
      await p.reload({waitUntil: 'load'});
      return await warte(p, () => document.getElementById('eilkopf')?.textContent === 'Abgelaufene Meldung') || 'Meldung mit bis = heute fehlt';
    });
    await s.zu('meldung_bis');
  }

  {
    const boese = '<img src=x onerror=alert(1)>';
    await vorgaben({meldung: {an: true, titel: boese, text: '<b>fett</b>'}});
    const s = await oeffnen({pfad: '/#tagesgeld'});
    const p = s.page;
    await pruefe('meldung_html_als_text', async () => {
      if (!await warte(p, t => document.getElementById('eilkopf')?.textContent === t, boese))
        return 'Titel nicht wörtlich: ' + await p.evaluate(() => document.getElementById('eilkopf')?.innerHTML);
      const r = await p.evaluate(() => ({img: document.querySelectorAll('#eil img, #eil b').length, txt: document.getElementById('eiltxt').textContent}));
      return (r.img === 0 && r.txt.includes('<b>fett</b>')) || JSON.stringify(r);
    });
    await s.zu('meldung_html');
  }

  if (K.zweit) {
    await vorgaben({steuerung: {tagesgeld: {[K.zweit]: {weg: true}}}});
    const s = await oeffnen({pfad: '/#tagesgeld'});
    const p = s.page;
    await pruefe('ausblenden_ueberall', async () => {
      const sp = await tgSpuren(p, K.zweit, K.bank, K.produkt);
      return (!sp.inListe && !sp.inAuswahl && !sp.inSuche) || `${K.zweit} noch zu sehen: ${JSON.stringify(sp)}`;
    });
    await s.zu('ausblenden');
  }

  if (K.fuenft) {
    await vorgaben({steuerung: {tagesgeld: {[K.fuenft]: {pin: true}}}});
    const s = await oeffnen({pfad: '/#tagesgeld'});
    const p = s.page;
    await pruefe('anheften_echter_rang', async () => {
      await p.waitForSelector('#liste li.row[data-id]', {timeout: 10000});
      await p.waitForTimeout(300);
      const r = await p.evaluate(() => {
        const li = document.querySelector('#liste li.row');
        return {id: li?.dataset.id, rk: li?.querySelector('.rk')?.textContent, marke: li?.querySelector('.st-pin')?.textContent || '',
          best: document.getElementById('rBank').firstChild?.textContent.trim()};
      });
      return (r.id === K.fuenft && r.rk === '5' && r.marke === 'Angeheftet' && r.best === K.best) || `erwartet ${K.fuenft} mit Rang 5, Rechner ${K.best}: ${JSON.stringify(r)}`;
    });
    await s.zu('anheften');
  }

  if (K.fg && K.fonds) {
    const pinIsin = K.fonds[K.fonds.length - 1], hochIsin = K.fonds[1];
    await vorgaben({steuerung: {festgeld: {[K.fg]: {hoch: true}}, fonds: {[pinIsin]: {pin: true}, [hochIsin]: {hoch: true}}}});
    const s = await oeffnen({pfad: '/#festgeld'});
    const p = s.page;
    await pruefe('hervorheben_festgeld_fonds', async () => {
      await p.waitForSelector('#fgl .bsk[data-id]', {timeout: 10000});
      const fg = await p.evaluate(id => { const b = document.querySelector(`#fgl .bsk[data-id="${CSS.escape(id)}"]`), li = b?.closest('li');
        return {da: !!b, marke: b?.querySelector('.st-hoch')?.textContent || '', hoch: !!li?.classList.contains('hoch')}; }, K.fg);
      await p.evaluate(() => { location.hash = '#fonds'; });
      await p.waitForSelector('#fliste .frow', {timeout: 10000});
      const fo = await p.evaluate(([pin, hoch]) => {
        const l = [...document.querySelectorAll('#fliste .frow')], h = l.find(li => li.dataset.isin === hoch);
        return {erst: l[0]?.dataset.isin, pinMarke: l[0]?.querySelector('.st-pin')?.textContent || '', hochMarke: h?.querySelector('.st-hoch')?.textContent || '', hochKlasse: !!h?.classList.contains('hoch')};
      }, [pinIsin, hochIsin]);
      const gut = fg.da && fg.marke === 'Hervorgehoben' && fg.hoch && fo.erst === pinIsin && fo.pinMarke === 'Angeheftet' && fo.hochMarke === 'Hervorgehoben' && fo.hochKlasse;
      return gut || JSON.stringify({fg, fo, pinIsin, hochIsin});
    });
    await s.zu('hervorheben');
  }

  {
    await vorgaben({texte: {bereiche: {tagesgeld: {titel: 'Zinsen im Überblick', intro: ''}}, fuss: 'Betrieben von Test'}, aussehen: {name: 'Meine Zinsseite'}});
    const s = await oeffnen({pfad: '/#tagesgeld'});
    const p = s.page;
    await pruefe('texte_und_name', async () => {
      await warte(p, () => document.querySelector('#v-tagesgeld h1')?.textContent === 'Zinsen im Überblick');
      const r = await p.evaluate(() => ({h1: document.querySelector('#v-tagesgeld h1')?.textContent, titel: document.title, brand: document.querySelector('.brand')?.textContent,
        sb: document.querySelector('.sbbrand .sbtx')?.textContent, fuss: document.getElementById('fusstext')?.textContent, fussDa: !!document.getElementById('fusstext')?.checkVisibility(),
        lead: document.querySelector('#v-tagesgeld .lead')?.textContent}));
      const gut = r.h1 === 'Zinsen im Überblick' && r.titel === 'Meine Zinsseite' && r.brand === 'Meine Zinsseite' && r.sb === 'Meine Zinsseite'
        && r.fuss === 'Betrieben von Test' && r.fussDa && r.lead.startsWith('Betrag eingeben');
      return gut || JSON.stringify(r);
    });
    await s.zu('texte');
  }

  {
    await vorgaben({aussehen: {modus: 'hell', thema: 'gruen'}});
    // merkt sich die Farben, sobald das Dokument geparst ist (vor den Vorgaben vom Server, wenn der langsam ist)
    const s = await oeffnen({pfad: '/#tagesgeld', init: () => {
      document.addEventListener('DOMContentLoaded', () => { window.__start = {modus: document.documentElement.dataset.modus || '', thema: document.documentElement.dataset.thema || ''}; });
    }});
    const p = s.page;
    await pruefe('aussehen_neuer_besucher', async () => {
      if (!await warte(p, () => document.documentElement.dataset.modus === 'hell' && document.documentElement.dataset.thema === 'gruen'))
        return 'erster Besuch: ' + await p.evaluate(() => JSON.stringify(document.documentElement.dataset));
      await verzoegern(6000);
      await p.reload({waitUntil: 'load'});
      await p.waitForTimeout(1000);
      const r = await p.evaluate(() => ({start: window.__start, jetzt: {modus: document.documentElement.dataset.modus, thema: document.documentElement.dataset.thema}}));
      await verzoegern(0);
      return (r.start?.modus === 'hell' && r.start?.thema === 'gruen' && r.jetzt.modus === 'hell' && r.jetzt.thema === 'gruen') || 'beim Neuladen: ' + JSON.stringify(r);
    });
    await verzoegern(0);
    await s.zu('aussehen');
  }

  {
    await vorgaben({aussehen: {modus: 'hell', thema: 'gruen'}});
    const s = await oeffnen({pfad: '/#tagesgeld', init: () => {
      localStorage.setItem('anlageEinst', JSON.stringify({v: 2, modus: 'dunkel', thema: 'pink', t: 5}));
    }});
    const p = s.page;
    await pruefe('aussehen_eigene_wahl_bleibt', async () => {
      await warte(p, () => window.anlageVorgabenWert?.aussehen?.thema === 'gruen');
      await p.waitForTimeout(500);
      const r = await p.evaluate(() => ({modus: document.documentElement.dataset.modus, thema: document.documentElement.dataset.thema, vorgabe: window.anlageVorgabenWert?.aussehen}));
      return (r.vorgabe?.thema === 'gruen' && r.modus === 'dunkel' && r.thema === 'pink') || JSON.stringify(r);
    });
    await s.zu('eigene_wahl');
  }

  {
    await keineVorgaben();
    await verzoegern(6000);
    const s = await oeffnen({pfad: null});
    const p = s.page;
    await pruefe('api_langsam', async () => {
      const t0 = Date.now();
      await p.goto(basisUrl() + '/#tagesgeld', {waitUntil: 'commit'});
      const da = await p.waitForSelector('#liste li.row[data-id]', {timeout: 4000}).then(() => true, () => false);
      return da || `nach ${Date.now() - t0} ms noch keine Angebote`;
    });
    await verzoegern(0);
    await s.zu('api_langsam');
  }

  {
    await keineVorgaben();
    const s = await oeffnen({pfad: '/#tagesgeld'});
    const p = s.page;
    await pruefe('ausgeblendet_im_vergleich', async () => {
      await p.waitForSelector('#info button[data-vgl]', {timeout: 10000});
      const id = (await p.$eval('#info button[data-vgl]', b => b.dataset.vgl)).replace(/^tg:/, '');
      const bank = await p.$eval('#rBank', e => (e.firstChild?.textContent || '').trim());
      await p.click('#info button[data-vgl]');
      await vorgaben({steuerung: {tagesgeld: {[id]: {weg: true}}}});
      await p.goto(basisUrl() + '/#vergleich', {waitUntil: 'load'});
      await p.reload({waitUntil: 'load'});
      // die Karte bleibt mit dem Namen stehen und sagt, dass es das Konto hier nicht mehr gibt
      const da = await warte(p, b => { const k = document.querySelector('#vkarten li.fort'); return !!k && k.innerText.includes(b) && /gibt es hier nicht mehr/.test(k.innerText); }, bank, 8000);
      const weg = await p.evaluate(() => window.anlageVorgabenWert && Object.keys(window.anlageVorgabenWert.steuerung.tagesgeld));
      return (da && Array.isArray(weg) && weg.includes(id)) || `ausgewählt ${id} (${bank}); Karte: ${da}; Vorgaben: ${JSON.stringify(weg)}`;
    });
    await s.zu('vergleich_versteckt');
  }
  await keineVorgaben();

  // ---------- Schrift, Impressum und Datenschutz (Task 6) ----------
  const text = p => p.evaluate(() => document.querySelector('main')?.innerText || '');
  const sichtbareFelder = p => p.evaluate(() => [...document.querySelectorAll('[data-feld]')].filter(e => e.checkVisibility()).map(e => e.dataset.feld));
  {
    const s = await oeffnen({pfad: '/impressum.html'});
    const p = s.page;
    await pruefe('impressum_ohne_angaben', async () => {
      const da = await warte(p, () => (document.querySelector('main')?.innerText || '').includes('Angaben folgen.'), null, 6000);
      const felder = await sichtbareFelder(p);
      return (da && !felder.length) || `Hinweis da: ${da}; sichtbare Felder: ${felder.join(', ')}`;
    });
    await s.zu('impressum_leer');
  }
  {
    // der Name enthält HTML: er muss als Text erscheinen
    const A = {name: 'Erika <b>Muster</b>', strasse: 'Musterweg 1', ort: '12345 Musterstadt', email: 'kontakt@example.test', telefon: '+49 30 1234567'};
    await vorgaben({impressum: A, aussehen: {name: 'Zinsblick'}});
    let s = await oeffnen({pfad: '/impressum.html'});
    let p = s.page;
    await pruefe('impressum_mit_angaben', async () => {
      const da = await warte(p, n => (document.querySelector('main')?.innerText || '').includes(n), A.name, 6000);
      const t = await text(p);
      const r = await p.evaluate(() => ({mail: document.querySelector('a[data-feld=email]')?.getAttribute('href'),
        fett: !!document.querySelector('main b'), marke: document.querySelector('header')?.innerText, titel: document.title}));
      const fehlt = Object.keys(A).filter(k => !t.includes(A[k]));
      // der eigene Name der Seite aus dem Admin steht auch hier
      const name = r.marke?.includes('Zinsblick') && r.titel.includes('Zinsblick') && !r.titel.includes('Anlage-Vergleich');
      return (da && !fehlt.length && r.mail === 'mailto:' + A.email && !r.fett && !t.includes('Angaben folgen.') && name)
        || JSON.stringify({da, fehlt, mail: r.mail, fett: r.fett, folgen: t.includes('Angaben folgen.'), marke: r.marke, titel: r.titel});
    });
    await s.zu('impressum_voll');

    s = await oeffnen({pfad: '/datenschutz.html'});
    p = s.page;
    await pruefe('datenschutz_verantwortlich', async () => {
      const da = await warte(p, n => (document.querySelector('main')?.innerText || '').includes(n), A.name, 6000);
      const t = await text(p);
      const fehlt = ['Cloudflare', 'CF_Authorization', 'localStorage', 'Art. 6 Abs. 1 lit. f DSGVO', 'Beschwerde'].filter(w => !t.includes(w));
      return (da && !fehlt.length) || JSON.stringify({da, fehlt});
    });
    await s.zu('datenschutz');
  }
  await keineVorgaben();
  {
    const s = await oeffnen({pfad: '/'});
    const p = s.page;
    await pruefe('schrift_lokal', async () => {
      // Der Testbrowser hat Inter als Systemschrift (fontconfig ordnet -apple-system und BlinkMacSystemFont ihr zu),
      // dann braucht die Seite die eigene Datei nicht von selbst: anfordern, wie es ein Windows- oder Android-Browser tut.
      await p.evaluate(() => Promise.all(['16px Inter', '700 16px Inter'].map(f => document.fonts.load(f).catch(() => null))));
      const geladen = await warte(p, () => [...document.fonts].some(f => f.family.replace(/["']/g, '') === 'Inter' && f.status === 'loaded'), null, 8000);
      const r = await p.evaluate(() => ({check: document.fonts.check('16px Inter'),
        dateien: performance.getEntriesByType('resource').map(e => e.name).filter(n => /\.(woff2?|ttf|otf)(\?|$)/.test(n))}));
      const lokal = r.dateien.some(n => { const u = new URL(n); return u.hostname === '127.0.0.1' && u.pathname === '/schrift/InterVariable.woff2'; });
      return (geladen && r.check && lokal) || JSON.stringify({geladen, ...r});
    });
    await s.zu('schrift');
  }

  await ende();
})().catch(async e => { melde('lauf', false, e && e.stack || e); await ende(); });
