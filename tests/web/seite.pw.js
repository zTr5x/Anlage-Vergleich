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
const ANSICHTEN = {start: '#start', tagesgeld: '#tagesgeld', festgeld: '#festgeld', bauspar: '#bausparen', fonds: '#fonds',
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

  // ---------- Kurse ändern sich auch tagsüber: Eine offene Seite holt sie nach, ohne neu zu laden ----------
  {
    const s = await oeffnen({pfad: null});
    const p = s.page;
    let abrufe = [], neu = null;
    await p.route(u => /^\/daten\/(krypto|edelmetalle)\.json$/.test(u.pathname), async r => {
      const name = /(krypto|edelmetalle)/.exec(new URL(r.request().url()).pathname)[1];
      abrufe.push(name);
      const a = await r.fetch(), j = await a.json(), d = j.docs.find(x => x.id === 'liste').data;
      if (neu && name === 'krypto') { d.coins.eth.eur = neu; d.spotZeit = '2026-12-23T13:41:00.000Z'; }
      await r.fulfill({response: a, json: j});
    });
    const preis = () => p.evaluate(() => (document.getElementById('krpreis')?.textContent || '').replace(/\u00a0/g, ' '));
    // wartet auf echte Zeit: Die Uhr der Seite geht im Test vor
    const bis = async (fn, ms = 5000) => { const ende = Date.now() + ms; for (;;) { if (await fn()) return true; if (Date.now() > ende) return false; await new Promise(ok => setTimeout(ok, 50)); } };
    const ruhe = () => new Promise(ok => setTimeout(ok, 400));
    await p.clock.install();
    await p.goto(basisUrl() + '/#krypto', {waitUntil: 'load'});
    await pruefe('neue_kurse_auf_der_offenen_seite', async () => {
      if (!await bis(async () => /^\d/.test(await preis()), 10000)) return 'kein Kurs: ' + await preis();
      await p.click('label[for="krc-eth"]');
      await p.fill('#krbetrag', '2500');
      if (!await bis(async () => await preis() === '1.425,16 €')) return 'Ethereum nicht gewählt: ' + await preis();
      abrufe = [];
      await p.clock.fastForward('10:00');
      await ruhe();
      if (abrufe.length) return 'zu früh nachgesehen: ' + abrufe.join(', ');
      // nichts Neues: Die Seite wird nicht neu gezeichnet
      await p.evaluate(() => { window.__neu = 0; document.addEventListener('anlage-daten', () => window.__neu++); });
      await p.clock.fastForward('06:00');
      if (!await bis(() => abrufe.length >= 2)) return 'nach 16 Minuten nicht nachgesehen: ' + abrufe.join(', ');
      await ruhe();
      if ([...abrufe].sort().join() !== 'edelmetalle,krypto') return 'andere Abrufe: ' + abrufe.join(', ');
      if (await p.evaluate(() => window.__neu)) return 'ohne neue Kurse neu gezeichnet';
      neu = 1498.76;
      await p.clock.fastForward('16:00');
      if (!await bis(async () => await preis() === '1.498,76 €')) return 'neuer Kurs nicht gezeigt: ' + await preis();
      const r = await p.evaluate(() => ({stand: document.getElementById('krstand').textContent.replace(/\u00a0/g, ' '), betrag: document.getElementById('krbetrag').value,
        fokus: document.activeElement?.id, coin: document.querySelector('input[name=krcoin]:checked')?.id, neu: window.__neu}));
      return (/14:41 Uhr/.test(r.stand) && /^2\.?500$/.test(r.betrag) && r.fokus === 'krbetrag' && r.coin === 'krc-eth' && r.neu === 1) || JSON.stringify(r);
    });
    await pruefe('im_hintergrund_erst_beim_zurueckkommen', async () => {
      const sicht = weg => p.evaluate(weg => { Object.defineProperty(document, 'hidden', {configurable: true, get: () => weg}); document.dispatchEvent(new Event('visibilitychange')); }, weg);
      await sicht(true);
      abrufe = [];
      await p.clock.fastForward('02:00:00');
      await ruhe();
      if (abrufe.length) return 'im Hintergrund nachgesehen: ' + abrufe.join(', ');
      neu = 1512.34;
      await sicht(false);
      if (!await bis(async () => await preis() === '1.512,34 €')) return 'nach dem Zurückkommen alter Kurs: ' + await preis();
      // gleich noch einmal weg und zurück: kein neuer Abruf
      abrufe = [];
      await sicht(true); await sicht(false);
      await ruhe();
      return !abrufe.length || 'sofort wieder nachgesehen: ' + abrufe.join(', ');
    });
    await s.zu('neue_kurse');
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
