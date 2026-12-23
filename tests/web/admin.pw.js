// Admin-Seite (/admin/): Zugang nur mit dem Access-Token des Besitzers; Speichern landet im Speicher (wie KV)
// und wirkt auf der Seite. Keine Seitenfehler, keine CSP-Verstöße, nur eigene Anfragen.
const {bauen, starten, oeffnen, pruefe, melde, ende, basisUrl} = require('./hilfe');
const path = require('path'), {pathToFileURL} = require('url');

const kvLesen = async () => (await fetch(basisUrl() + '/__test/kv')).json();
const kvSetzen = async w => { const r = await fetch(basisUrl() + '/__test/kv', {method: 'PUT', body: JSON.stringify(w)}); if (r.status !== 204) throw new Error('KV: ' + r.status); };
const kvLeeren = () => fetch(basisUrl() + '/__test/kv', {method: 'DELETE'});
const token = async () => (await fetch(basisUrl() + '/__test/token?email=admin%40example.test')).text();
const warte = (p, fn, arg, ms = 6000) => p.waitForFunction(fn, arg, {timeout: ms}).then(() => true, () => false);

// Admin mit Token öffnen und warten, bis die Einstellungen geladen sind
async function admin() {
  const s = await oeffnen({pfad: '/admin/', kopf: {'Cf-Access-Jwt-Assertion': await token()}});
  await s.page.waitForSelector('#formular:not([hidden])', {timeout: 10000});
  return s;
}
// „Speichern“ drücken und die Meldung abwarten
async function speichern(p) {
  await p.click('#speichern');
  await warte(p, () => ['ok', 'fehler'].includes(document.getElementById('status')?.dataset.art), null, 8000);
  return p.$eval('#status', e => e.innerText);
}
const OK = 'Gespeichert. Auf der Seite in etwa einer Minute sichtbar.';

(async () => {
  await starten(bauen());
  const {LEER} = await import(pathToFileURL(path.join(__dirname, '..', '..', 'lib', 'schema.js')).href);
  await kvLeeren();

  {
    const s = await oeffnen({pfad: '/admin/'});
    await pruefe('ohne_token_kein_zugriff', async () => {
      const da = await warte(s.page, () => (document.getElementById('zugang')?.innerText || '').includes('Kein Zugriff. Bitte über die Anmeldung öffnen.'));
      const form = await s.page.evaluate(() => document.getElementById('formular')?.hidden);
      return (da && form === true) || JSON.stringify({da, form});
    });
    await s.zu('ohne_token');
  }

  {
    const s = await admin();
    const p = s.page;
    await pruefe('hinweise', async () => {
      const da = await warte(p, () => (document.getElementById('stand')?.innerText || '').includes('Produktseite zeigt geänderte Zinsen'));
      const t = await p.$eval('#stand', e => e.innerText);
      return (da && t.includes('1822direkt')) || t.slice(0, 400);
    });

    await pruefe('bericht', async () => {
      const t = await p.$eval('#stand', e => e.innerText);
      const zeilen = await p.$$eval('#stand table tbody tr', l => l.map(tr => [...tr.cells].map(c => c.textContent)));
      const k = zeilen.find(z => z[0] === 'Tagesgeld');
      return (/Daten geholt: 21\.12\.2026/.test(t) && !/Nachtlauf|merk|produktseiten/.test(t) && !!k && k[1] === 'in Ordnung · 4 Änderungen'
        && /^21\.12\.2026/.test(k[2]) && k[3] === '61 s') || JSON.stringify([t.slice(0, 200), zeilen]);
    });

    await pruefe('meldung_speichern', async () => {
      await p.check('#m-an');
      await p.fill('#m-titel', 'Neue Zinsen');
      await p.fill('#m-text', 'Ab Montag gelten neue Zinsen.');
      await p.fill('#m-link', '#festgeld');
      const st = await speichern(p);
      const kv = await kvLesen();
      if (!st.includes(OK) || kv?.meldung?.an !== true || kv.meldung.titel !== 'Neue Zinsen' || kv.meldung.link !== '#festgeld')
        return JSON.stringify({st, meldung: kv?.meldung});
      const seite = await oeffnen({pfad: '/'});
      // oben steht der Titel, dahinter der Text
      const da = await warte(seite.page, () => document.getElementById('eilkopf')?.textContent === 'Neue Zinsen'
        && !document.getElementById('eil').hidden && document.getElementById('eiltxt')?.textContent.includes('Ab Montag gelten neue Zinsen.'), null, 8000);
      await seite.zu('meldung_auf_seite');
      return da || 'Meldung nicht auf der Seite';
    });

    await pruefe('steuerung_speichern', async () => {
      await p.click('[role=tab][data-bereich=tagesgeld]');
      await p.fill('#st-suche', '1822direkt');
      await warte(p, () => { const l = [...document.querySelectorAll('#st-liste [data-id]')]; return l.length > 0 && l.every(r => /1822direkt/i.test(r.innerText)); });
      const id = await p.$eval('#st-liste [data-id]', r => r.dataset.id);
      await p.check(`#st-liste [data-id="${id}"] input[data-flag=weg]`);
      const st = await speichern(p);
      const kv = await kvLesen();
      // „nur gesteuerte“ zeigt genau dieses Angebot
      await p.fill('#st-suche', '');
      await p.check('#st-nur');
      await warte(p, () => document.querySelectorAll('#st-liste [data-id]').length === 1);
      const nur = await p.$$eval('#st-liste [data-id]', l => l.map(r => r.dataset.id));
      return (st.includes(OK) && kv?.steuerung?.tagesgeld?.[id]?.weg === true && nur.length === 1 && nur[0] === id)
        || JSON.stringify({id, st, tagesgeld: kv?.steuerung?.tagesgeld, nur});
    });

    await pruefe('ungueltiger_link', async () => {
      const vorher = JSON.stringify(await kvLesen());
      await p.fill('#m-link', 'javascript:alert(1)');
      const st = await speichern(p);
      const nachher = JSON.stringify(await kvLesen());
      const art = await p.$eval('#status', e => e.dataset.art);
      return (art === 'fehler' && st.includes('nur https://') && vorher === nachher) || JSON.stringify({st, art, gleich: vorher === nachher});
    });
    await s.zu('admin');
  }

  {
    // Der Wert ändert sich im Speicher, während die Admin-Seite offen ist
    await kvSetzen({...structuredClone(LEER), v: 5});
    const s = await admin();
    const p = s.page;
    await pruefe('konflikt', async () => {
      await kvSetzen({...structuredClone(LEER), v: 6, meldung: {...LEER.meldung, titel: 'Von woanders'}});
      await p.fill('#m-titel', 'Anderer Titel');
      const st = await speichern(p);
      const kv = await kvLesen();
      return (st.includes('Inzwischen woanders geändert. Bitte neu laden.') && kv.meldung.titel === 'Von woanders') || JSON.stringify({st, titel: kv.meldung.titel});
    });
    await s.zu('konflikt');
  }

  {
    await kvLeeren();
    const s = await admin();
    const p = s.page;
    await pruefe('texte_aussehen', async () => {
      const ph = await p.$eval('details[data-bereich=tagesgeld] [data-feld=titel]', e => e.placeholder);
      await p.fill('#a-name', 'Zinsblick');
      await p.selectOption('#a-thema', 'pink');
      await p.click('details[data-bereich=tagesgeld] summary');
      await p.fill('details[data-bereich=tagesgeld] [data-feld=titel]', 'Tagesgeld heute');
      const st = await speichern(p);
      const kv = await kvLesen();
      if (!st.includes(OK) || kv?.aussehen?.name !== 'Zinsblick' || kv.aussehen.thema !== 'pink' || kv.texte?.bereiche?.tagesgeld?.titel !== 'Tagesgeld heute')
        return JSON.stringify({st, aussehen: kv?.aussehen, texte: kv?.texte});
      const seite = await oeffnen({pfad: '/#tagesgeld'});
      const da = await warte(seite.page, () => document.querySelector('.brand')?.textContent === 'Zinsblick'
        && document.querySelector('#v-tagesgeld h1')?.textContent === 'Tagesgeld heute' && document.documentElement.dataset.thema === 'pink', null, 8000);
      const r = await seite.page.evaluate(() => [document.querySelector('.brand')?.textContent, document.querySelector('#v-tagesgeld h1')?.textContent, document.documentElement.dataset.thema]);
      await seite.zu('texte_auf_seite');
      // Platzhalter: der eingebaute Titel aus index.html
      return (da && ph === 'Tagesgeld-Vergleich') || JSON.stringify({platzhalter: ph, seite: r});
    });

    await pruefe('impressum_speichern', async () => {
      await p.fill('#i-name', 'Erika Muster');
      await p.fill('#i-strasse', 'Musterweg 1');
      await p.fill('#i-ort', '12345 Musterstadt');
      await p.fill('#i-email', 'kontakt@example.test');
      const st = await speichern(p);
      const kv = await kvLesen();
      if (!st.includes(OK) || kv?.impressum?.name !== 'Erika Muster') return JSON.stringify({st, impressum: kv?.impressum});
      const seite = await oeffnen({pfad: '/impressum.html'});
      const da = await warte(seite.page, () => (document.querySelector('main')?.innerText || '').includes('Erika Muster')
        && (document.querySelector('main')?.innerText || '').includes('12345 Musterstadt'), null, 6000);
      await seite.zu('impressum_auf_seite');
      return da || 'Impressum zeigt die Angaben nicht';
    });
    await s.zu('admin_texte');
  }
  await kvLeeren();

  await ende();
})().catch(async e => { melde('lauf', false, e && e.stack || e); await ende(); });
