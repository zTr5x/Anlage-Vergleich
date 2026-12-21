// Impressum und Datenschutz: die Angaben des Betreibers kommen aus den Einstellungen (/api/einstellungen)
// und werden nur als Text eingesetzt. Ohne Namen, oder wenn die Einstellungen nicht kommen, steht dort „Angaben folgen.“
(() => {
  'use strict';
  const FELDER = ['name', 'strasse', 'ort', 'email', 'telefon'];
  const text = (o, k) => (o && typeof o[k] === 'string') ? o[k].trim() : '';

  function zeige(imp) {
    const da = !!text(imp, 'name');
    for (const el of document.querySelectorAll('[data-feld]')) {
      const k = el.dataset.feld, v = da && FELDER.includes(k) ? text(imp, k) : '';
      el.textContent = v;
      if (el.tagName === 'A') {
        if (v && k === 'email') el.href = 'mailto:' + v.split('@').map(encodeURIComponent).join('@');
        else el.removeAttribute('href');
      }
      const zeile = el.closest('[data-zeile]');
      if (zeile) zeile.hidden = !v;
    }
    // ein Block mit Angaben erscheint nur, wenn er etwas zu zeigen hat
    for (const b of document.querySelectorAll('[data-angaben]'))
      b.hidden = !da || ![...b.querySelectorAll('[data-feld]')].some(e => e.textContent);
    for (const l of document.querySelectorAll('[data-leer]')) l.hidden = da;
  }

  // eigener Name der Seite aus dem Admin (Aussehen)
  function seitenname(aussehen) {
    const n = text(aussehen, 'name');
    if (!n) return;
    for (const el of document.querySelectorAll('[data-seitenname]')) el.textContent = n;
    document.title = document.title.replace('Anlage-Vergleich', n);
  }

  const ab = new AbortController(), uhr = setTimeout(() => ab.abort(), 4000);
  fetch('/api/einstellungen', {cache: 'no-store', signal: ab.signal, headers: {Accept: 'application/json'}})
    .then(r => r.ok ? r.json() : null)
    .catch(() => null)
    .then(w => {
      clearTimeout(uhr);
      const ok = !!w && typeof w === 'object' && !Array.isArray(w);
      zeige(ok ? w.impressum : null);
      if (ok) seitenname(w.aussehen);
    });
})();
