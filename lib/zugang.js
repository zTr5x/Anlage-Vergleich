// Prüft die Anmeldung von Cloudflare Access selbst, statt sich darauf zu verlassen, dass Access davor steht:
// Signatur (nur RS256, Schlüssel nach kid vom Team), Aussteller, Zielgruppe (AUD der Admin-Anwendung), Gültigkeit
// (60 s Spielraum) und die bestätigte E-Mail gegen OWNER_EMAIL. Alle drei Werte kommen nur aus den Cloudflare-Variablen.
// Nur Web-APIs (fetch, crypto.subtle), läuft in Cloudflare Functions und in Node 22.

const SPIEL = 60;                     // Sekunden Spielraum für exp/nbf
const HALTEN = 10 * 60 * 1000;        // Schlüssel 10 Minuten behalten
const NEU_FRUEHESTENS = 30 * 1000;    // bei unbekannter kid höchstens alle 30 s neu holen
const MAX_TOKEN = 16 * 1024;

async function vonCloudflare(team) {
  const r = await fetch(`https://${team}/cdn-cgi/access/certs`, {headers: {Accept: 'application/json'}});
  if (!r.ok) throw new Error('Schlüssel von Access: ' + r.status);
  return r.json();
}

// je Holfunktion und Team: {zeit, schluessel: Map(kid → CryptoKey)}
const vorrat = new WeakMap();
async function importiere(jwks) {
  const m = new Map();
  for (const k of Array.isArray(jwks?.keys) ? jwks.keys : []) {
    if (!k || k.kty !== 'RSA' || typeof k.kid !== 'string' || typeof k.n !== 'string' || typeof k.e !== 'string') continue;
    if (k.alg && k.alg !== 'RS256') continue;
    try {
      m.set(k.kid, await crypto.subtle.importKey('jwk', {kty: 'RSA', n: k.n, e: k.e, alg: 'RS256', ext: true},
        {name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256'}, false, ['verify']));
    } catch { /* kaputter Schlüssel: überspringen */ }
  }
  return m;
}
async function schluessel(team, kid, holen, jetzt) {
  let jeTeam = vorrat.get(holen);
  if (!jeTeam) vorrat.set(holen, jeTeam = new Map());
  let v = jeTeam.get(team);
  if (!v || jetzt - v.zeit > HALTEN) {
    v = {zeit: jetzt, schluessel: await importiere(await holen(team))};
    jeTeam.set(team, v);
  } else if (!v.schluessel.has(kid) && jetzt - v.zeit >= NEU_FRUEHESTENS) {
    v = {zeit: jetzt, schluessel: await importiere(await holen(team))};
    jeTeam.set(team, v);
  }
  return v.schluessel.get(kid) || null;
}

function bytes(b64url) {
  if (typeof b64url !== 'string' || !/^[A-Za-z0-9_-]*$/.test(b64url)) throw new Error('kein base64url');
  const s = atob(b64url.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - b64url.length % 4) % 4));
  return Uint8Array.from(s, c => c.charCodeAt(0));
}
const objekt = b64url => {
  const x = JSON.parse(new TextDecoder().decode(bytes(b64url)));
  if (!x || typeof x !== 'object' || Array.isArray(x)) throw new Error('kein Objekt');
  return x;
};
function keks(request, name) {
  for (const teil of (request.headers.get('Cookie') || '').split(';')) {
    const i = teil.indexOf('=');
    if (i > 0 && teil.slice(0, i).trim() === name) return teil.slice(i + 1).trim();
  }
  return '';
}
// Team-Adresse wie <name>.cloudflareaccess.com; „https://…/“ und Leerzeichen werden toleriert
function teamAdresse(wert) {
  const t = String(wert || '').trim().toLowerCase().replace(/^https:\/\//, '').replace(/\/+$/, '');
  return /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.cloudflareaccess\.com$/.test(t) ? t : '';
}

const nein = (status, grund) => ({ok: false, status, grund});

export async function pruefeZugang(request, env, {jetzt = Date.now(), holeJwks = vonCloudflare} = {}) {
  const roh = String(env?.ACCESS_TEAM || '').trim();
  const aud = String(env?.ACCESS_AUD || '').trim();
  const besitzer = String(env?.OWNER_EMAIL || '').trim().toLowerCase();
  if (!roh || !aud || !besitzer) return nein(503, 'Der Admin-Zugang ist noch nicht eingerichtet (OWNER_EMAIL, ACCESS_TEAM, ACCESS_AUD).');
  const team = teamAdresse(roh);
  if (!team) return nein(503, 'ACCESS_TEAM muss die Team-Adresse sein, z. B. meinteam.cloudflareaccess.com.');

  const token = request.headers.get('Cf-Access-Jwt-Assertion') || keks(request, 'CF_Authorization');
  if (!token) return nein(401, 'Nicht angemeldet.');
  const ungueltig = nein(403, 'Die Anmeldung ist ungültig.');
  if (token.length > MAX_TOKEN) return ungueltig;
  const teile = token.split('.');
  if (teile.length !== 3) return ungueltig;
  let kopf, inhalt, sig;
  try { kopf = objekt(teile[0]); inhalt = objekt(teile[1]); sig = bytes(teile[2]); } catch { return ungueltig; }
  if (kopf.alg !== 'RS256' || typeof kopf.kid !== 'string' || !sig.length) return ungueltig;

  let key;
  try { key = await schluessel(team, kopf.kid, holeJwks, jetzt); } catch { return nein(503, 'Die Schlüssel von Cloudflare Access sind gerade nicht erreichbar.'); }
  if (!key) return ungueltig;
  let echt = false;
  try { echt = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, sig, new TextEncoder().encode(teile[0] + '.' + teile[1])); } catch { echt = false; }
  if (!echt) return ungueltig;

  const sek = jetzt / 1000;
  const zielgruppe = Array.isArray(inhalt.aud) ? inhalt.aud : [inhalt.aud];
  if (inhalt.iss !== 'https://' + team) return ungueltig;
  if (!zielgruppe.includes(aud)) return ungueltig;
  if (typeof inhalt.exp !== 'number' || inhalt.exp < sek - SPIEL) return nein(403, 'Die Anmeldung ist abgelaufen. Bitte neu laden.');
  if (inhalt.nbf !== undefined && (typeof inhalt.nbf !== 'number' || inhalt.nbf > sek + SPIEL)) return ungueltig;
  const email = typeof inhalt.email === 'string' ? inhalt.email.trim().toLowerCase() : '';
  if (!email || email !== besitzer) return nein(403, 'Kein Zugang zum Admin.');
  return {ok: true, email};
}
