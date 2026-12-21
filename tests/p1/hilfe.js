// Gemeinsame Test-Hilfen für Paket 1: Seite mit echten Daten öffnen (Harness h7), Speicher vorbelegen, Ergebnis melden.
process.env.EXPORT = process.env.EXPORT || 'live-export-neu';
const {oeffnen} = require('/tmp/claude-0/s/621507983099/scratchpad/test7/h7.js');
let fehler = 0;
function ok(name, bed, detail) {
  if (bed) console.log('OK ' + name);
  else { fehler++; console.log('FAIL ' + name + ': ' + detail); }
}
// Öffnet die Seite. lokal: Inhalt für localStorage 'anlageEinst'; kontoDoc: Konto-Einstellungen, die konto() liest.
// Beides wird vor dem Laden der Seite gesetzt (einmal öffnen, dann neu laden mit vorbelegtem Speicher).
async function seite(opts = {}, {lokal, kontoDoc} = {}) {
  const s = await oeffnen(opts);
  if (lokal !== undefined || kontoDoc) {
    await s.ctx.addInitScript(({lokal, kontoDoc}) => {
      if (lokal !== undefined && !sessionStorage.getItem('__p1')) {
        localStorage.setItem('anlageEinst', JSON.stringify(lokal));
        sessionStorage.setItem('__p1', '1');
      }
      if (kontoDoc && window.claude) {
        const use0 = window.claude.use;
        window.claude.use = async n => {
          const x = await use0(n);
          if (n !== 'db' || !x) return x;
          return {...x, doc: p => {
            const d = x.doc(p);
            if (!/^data\/users\/[^/]+\/einstellungen$/.test(p)) return d;
            const k = () => JSON.parse(JSON.stringify(kontoDoc));
            return {...d, get: () => new Promise(r => setTimeout(() => r({id: 'einstellungen', exists: true, data: k, get: f => k()[f], metadata: {}}), 300))};
          }};
        };
      }
    }, {lokal, kontoDoc});
    await s.page.reload();
    await s.page.waitForTimeout(opts.warte || 1800);
  }
  s.zu = async (name) => {
    const schlimm = s.log.filter(l => l.startsWith('PAGEERROR') || l.startsWith('CRASH'));
    if (schlimm.length) ok(name + '_ohne_fehler', false, schlimm.join(' | ').slice(0, 600));
    await s.browser.close();
  };
  return s;
}
const ende = () => { console.log(fehler ? `${fehler} Fehler` : 'alle OK'); process.exit(fehler ? 1 : 0); };
module.exports = {seite, ok, ende};
