// Claude-Version: Die Seite liest Fonds, Kurse, Anleihen, Gold, Krypto und Co. aus den Dateien in daten/ (claude-daten.js),
// Tagesgeld und Nachrichten aus der Datenbank. Die Datenbank hier kennt nur Letztere und merkt sich, wonach sie gefragt wird.
const {REPO, STAND, starten, oeffnen, pruefe, melde, ende} = require('./hilfe');
const {execFileSync} = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');

const ANSICHTEN = {start: '#start', tagesgeld: '#tagesgeld', festgeld: '#festgeld', bauspar: '#bausparen', rente: '#rente', vorsorge: '#altersvorsorge', versicherungen: '#versicherungen', rv: '#rentenversicherung', lv: '#lebensversicherung', rlv: '#risikoleben', bu: '#berufsunfaehigkeit', fonds: '#fonds',
  aktien: '#aktien', anleihen: '#anleihen', aa: '#aktienanleihen', edelmetalle: '#edelmetalle', krypto: '#krypto', darlehen: '#darlehen'};
const AUS_DATENBANK = ['angebote', 'meta', 'news', 'log', 'marktnews'];
const lies = s => fs.readdirSync(path.join(STAND, s)).map(f => ({id: f.slice(0, -5), data: JSON.parse(fs.readFileSync(path.join(STAND, s, f), 'utf8'))}));

// läuft vor der Seite: window.claude wie im Artifact, nur mit den kleinen Sammlungen
function datenbank(sammlungen) {
  window.__gefragt = [];
  const da = (id, x) => ({id, exists: x !== undefined, metadata: {fromCache: false}, data: () => structuredClone(x)});
  const abfrage = (name, docs) => ({
    orderBy: (f, r) => abfrage(name, docs.filter(d => d.data[f] !== undefined).sort((a, b) => (a.data[f] < b.data[f] ? -1 : 1) * (r === 'desc' ? -1 : 1))),
    limit: n => abfrage(name, docs.slice(0, n)),
    onSnapshot: ok => { setTimeout(() => ok({docs: docs.map(d => da(d.id, d.data)), empty: !docs.length, size: docs.length, metadata: {fromCache: false}}), 5); return () => {}; },
  });
  const db = {
    collection: name => { window.__gefragt.push(name); return abfrage(name, sammlungen[name] || []); },
    doc: pfad => {
      window.__gefragt.push(pfad);
      const [s, id] = pfad.split('/'), get = async () => da(id, sammlungen[s]?.find(d => d.id === id)?.data);
      return {get, set: async () => {}, onSnapshot: ok => { get().then(ok); return () => {}; }};
    },
  };
  window.claude = {use: async n => (n === 'db' ? db : null)};
}

(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'claude-version-'));
  process.on('exit', () => fs.rmSync(tmp, {recursive: true, force: true}));
  // die Dateien wie im Artifact; nur Google Fonts fällt weg, weil hier nichts nach draußen gehen soll
  for (const f of fs.readdirSync(REPO)) if (/\.js$/.test(f) && !f.startsWith('update_')) fs.copyFileSync(path.join(REPO, f), path.join(tmp, f));
  for (const d of ['logos', 'karte']) fs.cpSync(path.join(REPO, d), path.join(tmp, d), {recursive: true});
  fs.writeFileSync(path.join(tmp, 'index.html'), fs.readFileSync(path.join(REPO, 'index.html'), 'utf8').replace(/<!--web:schrift-->[\s\S]*?<!--\/web:schrift-->/, ''));
  execFileSync('python3', ['-I', path.join(REPO, 'web', 'claude_daten.py'), '--stand', STAND, '--aus', path.join(tmp, 'daten')], {stdio: 'pipe'});
  await starten(tmp);

  const s = await oeffnen({init: datenbank, initArg: Object.fromEntries(AUS_DATENBANK.map(n => [n, lies(n)]))}), p = s.page;
  const geladen = [];
  p.on('request', r => { const m = /\/daten\/([\w.-]+)\.json$/.exec(r.url()); if (m) geladen.push(m[1]); });

  // oben auf der Seite: die Zeit aus daten/stand.json (bericht.json der Fixture: 21.12.2026, 3:41 Uhr)
  await pruefe('zuletzt_aktualisiert', async () => {
    const lies = () => p.evaluate(() => { const e = document.getElementById('aktstand'); return [(e?.textContent || '').replace(/\u00a0/g, ' '), !!e?.checkVisibility()]; });
    await p.waitForFunction(() => document.getElementById('aktstand')?.textContent, null, {timeout: 5000}).catch(() => {});
    const r = await lies();
    return (r[0] === 'Zuletzt aktualisiert: 21.12.2026, 03:41 Uhr' && r[1]) || JSON.stringify(r);
  });

  await pruefe('alle_bereiche_haben_daten', async () => {
    const schlecht = [];
    for (const [v, h] of Object.entries(ANSICHTEN)) {
      await p.evaluate(x => { location.hash = x; }, h);
      const gut = await p.waitForFunction(v => {
        const el = document.getElementById('v-' + v), st = el?.querySelector('.stand')?.textContent.trim();
        return !!el && !el.hidden && (st === undefined || (/\d/.test(st) && !/geladen/i.test(st)));
      }, v, {timeout: 10000}).then(() => true, () => false);
      if (!gut) schlecht.push(v + ': ' + await p.evaluate(v => document.querySelector('#v-' + v + ' .stand')?.textContent.trim() ?? '-', v));
    }
    return schlecht.length ? schlecht.join(' | ') : true;
  });

  await pruefe('fonds_mit_kursen_und_bestand', async () => {
    const {id, data} = lies('fonds')[0], info = lies('fondsinfo').find(x => x.id === id).data;
    await p.evaluate(x => { location.hash = '#fonds-' + x; }, id);
    const position = (info.top10 || [])[0]?.name || '';
    const da = await p.waitForFunction(([name, position]) => {
      const b = document.getElementById('dbody');
      return !!b && b.textContent.includes(name) && b.textContent.includes(position) && !!b.querySelector('svg path[d*="L"], svg polyline');
    }, [data.kurz || data.name, position], {timeout: 8000}).then(() => true, () => false);
    return da && geladen.some(f => f.startsWith('kurse-')) && geladen.some(f => f.startsWith('fondsinfo-')) || `Fonds ${id}, Position „${position}“, geladen: ${geladen.join(' ')}`;
  });

  // auch die Zahlen für den Inflationsrechner: aus daten/inflation.json (Fixture: Dezember 2026), nicht die fest eingetragenen
  await pruefe('inflation_zahlen', async () => {
    await p.evaluate(() => { location.hash = '#tagesgeld'; });
    await p.click('#inf-tg-k', {timeout: 8000});
    return p.waitForFunction(() => /Dez\. 2026: 2,4/.test(document.getElementById('inf-tg-ch')?.textContent), null, {timeout: 5000})
      .then(() => true, () => p.evaluate(() => document.getElementById('inf-tg-ch')?.textContent || 'kein Kasten'));
  });

  await pruefe('nachrichten_aus_der_datenbank', async () => {
    await p.evaluate(() => { location.hash = '#fonds'; });
    const titel = lies('marktnews')[0].data.titel;
    return p.waitForFunction(t => document.querySelector('section[aria-labelledby=mnh]')?.textContent.includes(t), titel, {timeout: 5000}).then(() => true, () => 'fehlt: ' + titel);
  });

  await pruefe('datenbank_nur_fuer_den_rest', async () => {
    const fremd = (await p.evaluate(() => window.__gefragt)).filter(x => !AUS_DATENBANK.includes(x.split('/')[0]));
    return !fremd.length || fremd.join(' ');
  });
  melde('jede_datei_nur_einmal', new Set(geladen).size === geladen.length && geladen.length > 0, geladen.join(' '));
  await s.zu('claude');
  await ende();
})();
