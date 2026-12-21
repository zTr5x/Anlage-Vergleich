// Öffentliche Seite (gebaut aus der Fixture): Daten kommen aus /daten/…, Claude-Teile sind versteckt,
// Meine Anlagen bleiben im Browser, Schreiben wird abgelehnt. Keine Seitenfehler, keine CSP-Verstöße, nur eigene Anfragen.
const {bauen, starten, oeffnen, pruefe, melde, ende} = require('./hilfe');

// Ansicht → Adresse (wie ziel() in index.html sie versteht)
const ANSICHTEN = {start: '#start', tagesgeld: '#tagesgeld', festgeld: '#festgeld', bauspar: '#bausparen', fonds: '#fonds',
  aktien: '#aktien', anleihen: '#anleihen', aa: '#aktienanleihen', edelmetalle: '#edelmetalle', darlehen: '#darlehen', meine: '#meine'};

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
          return v === 'meine' || /\d/.test(t);  // Meine Anlagen: ein Hinweis ohne Zahl
        }, v, {timeout: 10000}).then(() => true, () => false);
        if (!fertig) schlecht.push(v + ': ' + await p.evaluate(v => document.querySelector('#v-' + v + ' .stand')?.textContent.trim() ?? '(keine Ansicht)', v));
      }
      return schlecht.length ? schlecht.join(' | ') : true;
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
    await pruefe('meine_anlagen_lokal', async () => {
      await p.waitForSelector('#info button[data-merk]', {timeout: 10000});
      const bank = await p.$eval('#rBank', e => (e.firstChild?.textContent || e.textContent).trim());
      await p.click('#info button[data-merk]');
      await p.waitForFunction(() => document.getElementById('merkdlg')?.open, null, {timeout: 5000});
      await p.click('#merkok');
      await p.waitForFunction(() => !document.getElementById('merkdlg')?.open, null, {timeout: 5000});
      await p.evaluate(() => { location.hash = '#meine'; });
      const gelistet = () => p.waitForFunction(b => (document.getElementById('ma-inhalt')?.innerText || '').includes(b), bank, {timeout: 8000}).then(() => true, () => false);
      if (!await gelistet()) return `nach dem Merken nicht in Meine Anlagen: ${bank}`;
      await p.reload({waitUntil: 'load'});
      if (!await gelistet()) return `nach dem Neuladen nicht mehr in Meine Anlagen: ${bank}`;
      return true;
    });
    await s.zu('meine');
  }

  await ende();
})().catch(async e => { melde('lauf', false, e && e.stack || e); await ende(); });
