// Wer erst auf der Startseite ist und dann in einen Bereich wechselt, sieht dort dasselbe wie jemand, der ihn direkt öffnet: alles gefüllt, nichts „wird geladen“.
process.env.EXPORT = process.env.EXPORT_FONDS || 'live-export-voll';
const {seite, ok, ende} = require('./hilfe');
const RUHIG = {lokal: {v: 2, modus: 'dunkel', bewegung: false, t: 5}};
const BEREICHE = {tagesgeld: 'v-tagesgeld', festgeld: 'v-festgeld', fonds: 'v-fonds', 'fonds-ie00b4l5y983': 'v-detail', vergleich: 'v-vergleich', aktienanleihen: 'v-aa', bausparen: 'v-bauspar',
  altersvorsorge: 'v-vorsorge', rente: 'v-rente', versicherungen: 'v-versicherungen', rentenversicherung: 'v-rv', lebensversicherung: 'v-lv', risikoleben: 'v-rlv', berufsunfaehigkeit: 'v-bu', darlehen: 'v-darlehen', edelmetalle: 'v-edelmetalle', krypto: 'v-krypto', aktien: 'v-aktien', anleihen: 'v-anleihen'};
// Text und Felder, sobald sich nichts mehr ändert
const bild = (p, id) => p.evaluate(async id => {
  const lies = () => { const W = document.getElementById(id); return W.innerText.replace(/[\u00a0\s]+/g, ' ').trim() + ' | ' + [...W.querySelectorAll('input, select')].map(e => (e.id || e.name) + '=' + (/radio|checkbox/.test(e.type) ? e.checked : e.value)).join(' '); };
  let a = lies(), ruhig = 0;
  for (let i = 0; i < 40 && ruhig < 3; i++) { await new Promise(r => setTimeout(r, 140)); const b = lies(); ruhig = a === b ? ruhig + 1 : 0; a = b; }
  return a;
}, id);
(async () => {
  const S = {};
  await Promise.all(Object.entries(BEREICHE).reduce((T, e, i) => { (T[i % 3] ||= []).push(e); return T; }, []).map(async T => {
    for (const [h, id] of T) { const s = await seite({hash: '#' + h, warte: 2200}, RUHIG); S[h] = await bild(s.page, id); await s.zu(h); }
  }));
  const s = await seite({hash: '#start', warte: 3000}, RUHIG), p = s.page;
  for (const [h, id] of Object.entries(BEREICHE)) {
    await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(300);
    const a = S[h], b = await bild(p, id);
    let i = 0; while (i < a.length && a[i] === b[i]) i++;
    ok('gleich_' + h, a === b && !/w(ird|erden) geladen/.test(b), a === b ? 'wird noch geladen' : `ab ${i}: „${a.slice(Math.max(0, i - 40), i + 80)}“ statt „${b.slice(Math.max(0, i - 40), i + 80)}“`);
  }
  await s.zu('start');
  ende();
})();
