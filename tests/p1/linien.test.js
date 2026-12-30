// Trennlinien in den Listen sind gerade: Ein Rahmen nur unten biegt sich an einer runden Zeile an den Enden nach oben.
// Geprüft wird jeder Bereich mit seinen Listen, dazu, dass die Listen überhaupt noch eine Linie haben.
const {seite, ok, ende} = require('./hilfe');
const B = ['fonds', 'aktien', 'tagesgeld', 'festgeld', 'anleihen', 'edelmetalle', 'aktienanleihen', 'bausparen', 'darlehen', 'krypto', 'altersvorsorge', 'rente', 'versicherungen', 'rentenversicherung', 'lebensversicherung', 'risikoleben', 'berufsunfaehigkeit', 'vergleich', 'start'];
(async () => {
  const s = await seite({hash: '#start', warte: 1500}, {lokal: {v: 2, modus: 'hell', bewegung: false, t: 5}}), p = s.page;
  const krumm = [], ohne = [], gesehen = {};
  for (const b of B) {
    await p.evaluate(b => { location.hash = '#' + b; }, b);
    await p.waitForTimeout(700);
    if (b === 'tagesgeld') await p.evaluate(() => { const a = document.getElementById('alle'); if (a && document.getElementById('liste').hidden) a.click(); });
    await p.mouse.move(2, 2); await p.waitForTimeout(150);
    const r = await p.evaluate(() => {
      const c = document.createElement('canvas').getContext('2d', {willReadFrequently: true});
      const sicht = f => { c.clearRect(0, 0, 1, 1); c.fillStyle = f; c.fillRect(0, 0, 1, 1); return c.getImageData(0, 0, 1, 1).data[3] > 0; };
      const rand = (s, x) => parseFloat(s['border' + x + 'Width']) > 0 && s['border' + x + 'Style'] !== 'none' && sicht(s['border' + x + 'Color']);
      const K = [], O = [], Z = {};
      for (const e of document.querySelectorAll('main *, #inhalt *')) {
        if (!e.checkVisibility()) continue;
        const s = getComputedStyle(e);
        if (rand(s, 'Bottom') && !rand(s, 'Top') && parseFloat(s.borderBottomLeftRadius) > 2) K.push(e.tagName + '.' + e.className);
      }
      for (const k of ['.row', '.frow', '.bsr', '.avv>li']) {
        const L = [...document.querySelectorAll(k)].filter(e => e.checkVisibility() && !e.matches('.sel,.auf,.an'));
        if (!L.length) continue;
        Z[k] = L.length;
        for (const e of L.slice(0, 5)) {
          const s = getComputedStyle(e, '::after');
          if (s.content === 'none' || s.height !== '1px' || !sicht(s.backgroundColor) || parseFloat(s.borderRadius) > 0 || parseFloat(s.width) < e.clientWidth - 40) O.push(k + ' ' + JSON.stringify([s.content, s.height, s.width, s.backgroundColor]));
        }
      }
      return {K: [...new Set(K)], O: [...new Set(O)], Z};
    });
    for (const k of r.K) krumm.push(b + ': ' + k);
    for (const o of r.O) ohne.push(b + ': ' + o);
    for (const [k, n] of Object.entries(r.Z)) gesehen[k] = (gesehen[k] || 0) + n;
  }
  ok('keine_gebogenen_linien', !krumm.length, krumm.join(' | ').slice(0, 900));
  ok('listen_haben_linien', !ohne.length, ohne.join(' | ').slice(0, 900));
  ok('alle_listen_gesehen', ['.row', '.frow', '.bsr', '.avv>li'].every(k => gesehen[k] > 0), JSON.stringify(gesehen));
  await s.zu('linien');
  ende();
})().catch(e => { console.log('FAIL absturz: ' + e.message); process.exit(1); });
