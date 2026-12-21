// Kopiert die Website-Dateien in den Testordner, den der lokale Testserver ausliefert (scratchpad/site7).
const fs = require('fs'), path = require('path');
const QUELLE = path.join(__dirname, '..', '..');
const ZIEL = '/tmp/claude-0/s/621507983099/scratchpad/site7';
const DATEIEN = ['index.html', 'aa.js', 'aktien.js', 'anleihen.js', 'bauspar.js', 'darlehen.js', 'edelmetall.js',
  'festgeld.js', 'flug.js', 'fonds.js', 'meine.js', 'rahmen.js', 'start.js', 'steuer.js'];
for (const f of DATEIEN) fs.copyFileSync(path.join(QUELLE, f), path.join(ZIEL, f));
console.log('kopiert: ' + DATEIEN.length + ' Dateien');
