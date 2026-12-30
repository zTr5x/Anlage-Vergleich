// Kopiert die Website-Dateien in den Testordner, den der lokale Testserver ausliefert (scratchpad/site7).
const fs = require('fs'), path = require('path');
const QUELLE = path.join(__dirname, '..', '..');
const ZIEL = process.env.P1_ZIEL || '/tmp/claude-0/s/621507983099/scratchpad/site7';
const DATEIEN = ['index.html', 'aa.js', 'aktien.js', 'anleihen.js', 'bauspar.js', 'bauspar-rechnen.js', 'darlehen.js', 'edelmetall.js',
  'festgeld.js', 'firmen.js', 'flug.js', 'fonds.js', 'inflation.js', 'krypto.js', 'rahmen.js', 'rente-rechnen.js', 'rente.js', 'start.js', 'steuer.js', 'vergleich.js',
  'versicherung-rechnen.js', 'versicherung-steuer.js', 'versicherung-teile.js', 'versicherung.js', 'vorsorge-rechnen.js', 'vorsorge.js', 'wahlfeld.js'];
for (const f of DATEIEN) fs.copyFileSync(path.join(QUELLE, f), path.join(ZIEL, f));
// Hier kommt alles aus der nachgebauten Datenbank; die Daten-Dateien der Claude-Version prüft tests/web/claude.pw.js
const INDEX = path.join(ZIEL, 'index.html');
fs.writeFileSync(INDEX, fs.readFileSync(INDEX, 'utf8').replace(/<!--claude:daten-->.*?<!--\/claude:daten-->\n?/s, ''));
for (const f of fs.readdirSync(ZIEL)) if (f.endsWith('.js') && !DATEIEN.includes(f)) fs.rmSync(path.join(ZIEL, f));  // Skripte, die es nicht mehr gibt
fs.rmSync(path.join(ZIEL, 'logos'), {recursive: true, force: true});  // sonst blieben gelöschte Logos im Testordner stehen
fs.cpSync(path.join(QUELLE, 'logos'), path.join(ZIEL, 'logos'), {recursive: true});
console.log('kopiert: ' + DATEIEN.length + ' Dateien');
