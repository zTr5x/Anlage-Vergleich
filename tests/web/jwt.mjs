// Testhilfe: RSA-Schlüssel und signierte Anmelde-Token wie von Cloudflare Access (RS256), nur für Tests.
export const sek = ms => Math.floor(ms / 1000);
const b64 = x => Buffer.from(x).toString('base64url');

export async function macheSchluessel(kid) {
  const p = await crypto.subtle.generateKey({name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256'},
    true, ['sign', 'verify']);
  const jwk = await crypto.subtle.exportKey('jwk', p.publicKey);
  return {privat: p.privateKey, jwk: {kid, kty: jwk.kty, alg: 'RS256', use: 'sig', n: jwk.n, e: jwk.e}};
}

// kopf/inhalt als Objekte; ohne privaten Schlüssel bleibt die Signatur leer (für alg "none")
export async function signiere(privat, kopf, inhalt) {
  const daten = b64(JSON.stringify(kopf)) + '.' + b64(JSON.stringify(inhalt));
  const sig = privat ? new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', privat, new TextEncoder().encode(daten))) : new Uint8Array();
  return daten + '.' + b64(sig);
}

// ein gültiges Token für das Test-Team (ACCESS_TEAM=test.cloudflareaccess.com, ACCESS_AUD=test-aud)
export const TEST_ENV = {ACCESS_TEAM: 'test.cloudflareaccess.com', ACCESS_AUD: 'test-aud', OWNER_EMAIL: 'admin@example.test'};
export function testToken(schluessel, email, jetzt = Date.now(), mehr = {}) {
  return signiere(schluessel.privat, {alg: 'RS256', kid: schluessel.jwk.kid, typ: 'JWT'},
    {iss: 'https://' + TEST_ENV.ACCESS_TEAM, aud: [TEST_ENV.ACCESS_AUD], email, iat: sek(jetzt), nbf: sek(jetzt), exp: sek(jetzt) + 3600, type: 'app', ...mehr});
}
