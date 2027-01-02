// Einstellungen der öffentlichen Seite (aus dem Admin, gespeichert in Cloudflare KV): Form, Grenzen, Prüfung.
// saeubere() ist streng: unbekannte Schlüssel und falsche Typen sind Fehler. Fehlende Teile kommen aus LEER.
// Text bleibt unverändert (bis auf Leerzeichen am Rand); die Seite schreibt ihn nur mit textContent.

export const BEREICHE = ['start', 'tagesgeld', 'festgeld', 'bauspar', 'fonds', 'aktien', 'anleihen', 'aa', 'edelmetalle', 'krypto', 'rente', 'vorsorge', 'versicherungen', 'rv', 'lv', 'rlv', 'bu', 'darlehen'];
export const STEUERBAR = ['tagesgeld', 'festgeld', 'fonds'];
export const THEMEN = ['blau', 'gruen', 'orange', 'tuerkis', 'violett', 'pink'];
export const MODI = ['auto', 'hell', 'dunkel'];
export const FLAGS = ['weg', 'hoch', 'pin'];
export const GRENZEN = {titel: 120, text: 300, link: 300, bereichTitel: 80, intro: 300, fuss: 300, name: 40, impressum: 120, telefon: 40, ids: 500};
const ID = /^[A-Za-z0-9._-]{1,80}$/;

const tief = x => { if (x && typeof x === 'object') { Object.values(x).forEach(tief); Object.freeze(x); } return x; };
export const LEER = tief({
  v: 0,
  geaendert: '',
  meldung: {an: false, titel: '', text: '', link: '', bis: ''},
  steuerung: {tagesgeld: {}, festgeld: {}, fonds: {}},
  texte: {bereiche: {}, fuss: ''},
  aussehen: {name: '', modus: '', thema: ''},
  impressum: {name: '', strasse: '', ort: '', email: '', telefon: ''},
});

const istObjekt = x => !!x && typeof x === 'object' && !Array.isArray(x);
const zeichen = s => [...s].length;

export function saeubere(roh) {
  const fehler = [];
  if (!istObjekt(roh)) return {ok: false, fehler: ['Die Einstellungen müssen ein Objekt sein.']};

  const nurBekannte = (obj, erlaubt, pfad) => {
    for (const k of Object.keys(obj)) if (!erlaubt.includes(k)) fehler.push(`${pfad ? pfad + '.' : ''}${k}: unbekannt`);
  };
  const teil = (obj, k, pfad) => {
    if (obj[k] === undefined) return {};
    if (!istObjekt(obj[k])) { fehler.push(`${pfad}: muss ein Objekt sein`); return {}; }
    return obj[k];
  };
  const text = (obj, k, pfad, max, vorgabe = '') => {
    const v = obj[k];
    if (v === undefined) return vorgabe;
    if (typeof v !== 'string') { fehler.push(`${pfad}: muss Text sein`); return vorgabe; }
    const t = v.trim();
    if (zeichen(t) > max) fehler.push(`${pfad}: höchstens ${max} Zeichen`);
    return t;
  };
  const wahl = (obj, k, pfad, liste) => {
    const t = text(obj, k, pfad, 20);
    if (t && !liste.includes(t)) fehler.push(`${pfad}: unbekannt (${liste.join(', ')})`);
    return t;
  };

  nurBekannte(roh, Object.keys(LEER), '');
  const v = roh.v === undefined ? 0 : roh.v;
  if (!Number.isSafeInteger(v) || v < 0) fehler.push('v: muss eine ganze Zahl ab 0 sein');
  const geaendert = text(roh, 'geaendert', 'geaendert', 40);

  // Meldung oben
  const m = teil(roh, 'meldung', 'meldung');
  nurBekannte(m, Object.keys(LEER.meldung), 'meldung');
  if (m.an !== undefined && typeof m.an !== 'boolean') fehler.push('meldung.an: muss an oder aus sein');
  const link = text(m, 'link', 'meldung.link', GRENZEN.link);
  if (link && !linkOk(link)) fehler.push('meldung.link: nur https://… oder #bereich (z. B. #tagesgeld)');
  const bis = text(m, 'bis', 'meldung.bis', 10);
  if (bis && !datumOk(bis)) fehler.push('meldung.bis: Datum als JJJJ-MM-TT');
  const meldung = {an: m.an === true, titel: text(m, 'titel', 'meldung.titel', GRENZEN.titel), text: text(m, 'text', 'meldung.text', GRENZEN.text), link, bis};

  // Angebote steuern
  const s = teil(roh, 'steuerung', 'steuerung');
  nurBekannte(s, STEUERBAR, 'steuerung');
  const steuerung = {};
  for (const b of STEUERBAR) {
    const quelle = teil(s, b, 'steuerung.' + b), aus = {};
    for (const [id, f] of Object.entries(quelle)) {
      const pfad = `steuerung.${b}.${id}`;
      if (!ID.test(id)) { fehler.push(`steuerung.${b}: ungültige id ${JSON.stringify(id.slice(0, 40))}`); continue; }
      if (!istObjekt(f)) { fehler.push(`${pfad}: muss ein Objekt sein`); continue; }
      nurBekannte(f, FLAGS, pfad);
      const e = {};
      for (const k of FLAGS) {
        if (f[k] === undefined) continue;
        if (typeof f[k] !== 'boolean') { fehler.push(`${pfad}.${k}: muss an oder aus sein`); continue; }
        if (f[k]) e[k] = true;
      }
      if (Object.keys(e).length) aus[id] = e;
    }
    if (Object.keys(aus).length > GRENZEN.ids) fehler.push(`steuerung.${b}: höchstens ${GRENZEN.ids} Angebote`);
    steuerung[b] = aus;
  }

  // Texte
  const t = teil(roh, 'texte', 'texte');
  nurBekannte(t, Object.keys(LEER.texte), 'texte');
  const tb = teil(t, 'bereiche', 'texte.bereiche');
  nurBekannte(tb, BEREICHE, 'texte.bereiche');
  const bereiche = {};
  for (const b of BEREICHE) {
    if (tb[b] === undefined) continue;
    const pfad = 'texte.bereiche.' + b, q = teil(tb, b, pfad);
    nurBekannte(q, ['titel', 'intro'], pfad);
    const e = {titel: text(q, 'titel', pfad + '.titel', GRENZEN.bereichTitel), intro: text(q, 'intro', pfad + '.intro', GRENZEN.intro)};
    if (e.titel || e.intro) bereiche[b] = e;
  }
  const texte = {bereiche, fuss: text(t, 'fuss', 'texte.fuss', GRENZEN.fuss)};

  // Aussehen
  const a = teil(roh, 'aussehen', 'aussehen');
  nurBekannte(a, Object.keys(LEER.aussehen), 'aussehen');
  const aussehen = {name: text(a, 'name', 'aussehen.name', GRENZEN.name), modus: wahl(a, 'modus', 'aussehen.modus', MODI), thema: wahl(a, 'thema', 'aussehen.thema', THEMEN)};

  // Impressum
  const i = teil(roh, 'impressum', 'impressum');
  nurBekannte(i, Object.keys(LEER.impressum), 'impressum');
  const impressum = {
    name: text(i, 'name', 'impressum.name', GRENZEN.impressum),
    strasse: text(i, 'strasse', 'impressum.strasse', GRENZEN.impressum),
    ort: text(i, 'ort', 'impressum.ort', GRENZEN.impressum),
    email: text(i, 'email', 'impressum.email', GRENZEN.impressum),
    telefon: text(i, 'telefon', 'impressum.telefon', GRENZEN.telefon),
  };
  if (impressum.email && !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(impressum.email)) fehler.push('impressum.email: keine gültige E-Mail-Adresse');
  if (impressum.telefon && !/^[0-9 +()/.-]+$/.test(impressum.telefon)) fehler.push('impressum.telefon: nur Ziffern, Leerzeichen und + ( ) / - .');

  if (fehler.length) return {ok: false, fehler};
  return {ok: true, wert: {v, geaendert, meldung, steuerung, texte, aussehen, impressum}};
}

export function linkOk(link) {
  if (link.startsWith('#')) return BEREICHE.includes(link.slice(1));
  if (!link.startsWith('https://') || /\s/.test(link)) return false;
  try {
    const u = new URL(link);
    return u.protocol === 'https:' && !!u.hostname && !u.username && !u.password;
  } catch { return false; }
}
function datumOk(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}
