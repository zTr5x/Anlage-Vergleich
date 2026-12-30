/* Anlage-Vergleich: Rechenwerk für Bausparverträge (window.anlageBauspar), ohne Seite.

   Ein Tarif t kommt aus der Sammlung „bauspar“ (Felder: update_bauspar.py). Beträge sind Euro, Zeiten Monate, Sätze Prozent im Jahr.
   Gerechnet wird Monat für Monat, alle Ergebnisse sind Näherungen. Die Beispiele aus den Quellen stehen in tests/web/bauspar.test.mjs. */
(() => {
'use strict';
const ok = v => typeof v === 'number' && isFinite(v);
const REST = 40;     // „schnellstmöglich“: So viel Prozent der Bausparsumme sollen am Ende noch als Darlehen bleiben
const LANGE = 600;   // länger als 50 Jahre rechnet niemand
const plusAb = t => t.gzPlusAb ?? 60;  // ab so vielen Monaten gibt es den Zinsbonus
const entgelt = (t, bs) => ok(t.gebuehrProT) ? Math.min(t.gebuehrMax || Infinity, Math.round(t.gebuehrProT * Math.floor(bs / 1000) * 100) / 100) : t.gebuehr || 0;
const bekannt = t => ok(t.k) || ok(t.zf);  // Wie die Bewertungszahl wächst, veröffentlichen nicht alle

/* ---------- Ansparen bis zur Zuteilung ----------
   Zuteilung, wenn das Mindestsparguthaben erreicht, die Mindestsparzeit um und die Bewertungszahl groß genug ist. Bei den Tarifen des
   Verbands steckt sie in k (Summe der Monatsguthaben), bei den LBS gilt (Guthaben + Zinsen × zf) / (bzTeil ‰ der Bausparsumme) ≥ bz,
   ausgezahlt wird „warte“ Monate später. Zinsen werden jährlich gutgeschrieben. Der Bonus der LBS liegt auf einem Sonderkonto, er zählt nicht zum Guthaben.
   rate null heißt: Regelsparbeitrag. opt.annahme: Mindestguthaben in Prozent für Tarife, die keines nennen.
   Ist die Bausparsumme voll (Monat voll), wird nichts mehr eingezahlt.
   Ergebnis: zut (Monat der Zuteilung) mit tMg, tMsz und tBz (Monat, in dem Guthaben, Sparzeit und Bewertungszahl reichen), pfad (Guthaben nach jedem Monat),
   bzPfad (Bewertungszahl in Prozent des Ziels), eingezahlt, zinsen, bonus, guthaben, darlehen, rateD, tilg und zinsD.
   Statt zut steht nie (Rate zu niedrig) oder weg (Bausparsumme gibt es hier nicht). frueh: Bewertungszahl nicht bekannt, zut ist der früheste Termin */
function rechne(t, bs, rate, ein, opt) {
  const r = kopf(t, bs, rate, ein, opt);
  if (r.weg) return r;
  if (r.mgEur != null) sparen(r, LANGE);
  darlehen(r);
  return r;
}
function kopf(t, bs, rate, ein, opt) {
  const r = {t, bs, ein};
  if (ok(t.minBS) && bs < t.minBS) { r.weg = {art: 'ab', grenze: t.minBS}; return r; }
  if (ok(t.maxBS) && bs > t.maxBS) { r.weg = {art: 'bis', grenze: t.maxBS}; return r; }
  r.regel = t.spar / 1000 * bs;
  r.rate = rate != null ? rate : r.regel;
  r.gebuehr = (t.ag + (t.vp || 0)) / 100 * bs;
  r.entgelt = entgelt(t, bs);
  if (!ok(t.mg) && opt?.annahme) r.annahme = opt.annahme;
  const mg = ok(t.mg) ? t.mg : r.annahme;
  r.mgEur = ok(mg) ? mg / 100 * bs : null;
  return r;
}
// knapp: nur zut und guthaben, ohne die beiden Verläufe (für die Suche nach der passenden Rate)
function sparen(r, bis, knapp) {
  const {t, bs, ein} = r, lbs = ok(t.zf), kennt = bekannt(t), ziel = lbs ? t.bz * t.bzTeil / 1000 * bs : (t.k || 0) * bs;
  let bal = ein - r.gebuehr, sald = 0, offen = 0, zinsen = 0, reif = 0, plus = 0, einBonus = 0, jahr = ein, mj = 0, summe = ein;
  const pfad = [Math.max(0, bal)], bzPfad = [0];
  r.tMg = r.tBz = r.voll = null; r.tMsz = t.msz || 0;
  for (let m = 1; m <= bis; m++) {
    const zahlt = Math.min(r.rate, Math.max(0, bs - bal - offen));
    bal += zahlt - r.entgelt / 12; summe += zahlt;
    if (r.voll === null && bal + offen + r.entgelt / 12 >= bs) r.voll = m;
    if (bal > 0) {
      offen += bal * t.gz / 1200; sald += bal;
      if (t.gzPlus && m <= (t.gzPlusBis || LANGE)) plus += bal * t.gzPlus / 1200;
    }
    if (m % 12 === 0) { bal += offen; zinsen += offen; offen = 0; }
    const da = bal + offen, wert = lbs ? da + (zinsen + offen) * t.zf : sald;
    if (r.tMg === null && da >= r.mgEur) r.tMg = m;
    if (kennt) {
      if (r.tBz === null && wert >= ziel) r.tBz = m;
      if (!knapp) bzPfad.push(r.tBz ? 100 : Math.min(100, Math.max(0, wert / ziel * 100)));
    }
    if (!reif) {
      if (m >= r.tMsz && da >= r.mgEur && (!kennt || wert >= ziel)) reif = m;
      // Bonus auf Einzahlungen: höchstens auf die Regelsparbeiträge des Jahres, nur bis zur Zuteilungsreife
      jahr += zahlt; mj++;
      if (t.bonusEin && (reif || m % 12 === 0)) { einBonus += Math.min(jahr, mj * r.regel) * t.bonusEin / 100; jahr = mj = 0; }
    }
    if (!reif || m < reif + (t.warte || 0)) { if (!knapp) pfad.push(Math.max(0, da)); continue; }
    bal += offen; zinsen += offen;
    r.zut = m;
    r.extra = lbs;
    r.bonus = (t.gzPlus && m >= plusAb(t) ? plus : 0) + einBonus;
    if (!lbs) bal += r.bonus;
    r.zinsen = zinsen;
    r.eingezahlt = summe;
    r.guthaben = bal;
    r.darlehen = Math.max(0, bs - bal);
    r.frueh = !kennt;
    pfad.push(r.guthaben + (lbs ? r.bonus : 0));
    break;
  }
  if (!r.zut) r.nie = true;
  if (!knapp) { r.pfad = pfad; r.bzPfad = kennt ? bzPfad : null; }
}

/* ---------- Zurückzahlen ---------- */
function darlehen(r) {
  const {t, bs} = r;
  if (r.darlehen === 0) { r.rateD = r.jahr = 0; return; }
  r.rateD = ok(t.ztb) ? t.ztb / 1000 * bs : ok(t.ztbDarl) && ok(r.darlehen) ? t.ztbDarl / 100 * r.darlehen : null;
  if (ok(r.rateD)) r.jahr = r.rateD * 12;
  if (t.agio && r.darlehen > 0) r.agio = t.agio / 100 * r.darlehen;
  const x = tilge(r);
  if (x) { r.tilg = x.monate; r.zinsD = x.zinsen; }
}
// Darlehen mit eigener Monatsrate (nie weniger als vereinbart): Die Darlehensgebühr wird mitfinanziert, die letzte Rate ist kleiner. pfad: Restschuld nach jedem Monat
function tilge(r, wunsch) {
  const z = r.t.sz;
  if (!(r.darlehen > 0) || !ok(z) || !(r.rateD > 0)) return null;
  const rate = Math.max(r.rateD, ok(wunsch) ? wunsch : 0), pfad = [r.darlehen + (r.agio || 0)];
  let rest = pfad[0], zinsen = 0;
  while (rest > 0 && pfad.length <= 2 * LANGE) {
    const zi = rest * z / 1200;
    zinsen += zi;
    rest = Math.max(0, rest + zi - rate);
    if (rest <= .005) rest = 0;
    pfad.push(rest);
  }
  return rest ? null : {rate, monate: pfad.length - 1, zinsen, gezahlt: pfad[0] + zinsen, pfad};
}

/* ---------- Wie viel im Monat? ---------- */
const rund = v => v > 100 ? Math.ceil(v / 5) * 5 : v;  // krumme Beträge spart niemand
const kurz = (t, bs, rate, ein, bis = LANGE) => { const r = kopf(t, bs, rate, ein); if (!r.weg && r.mgEur != null) sparen(r, bis, true); return r; };
// Kleinste Rate in vollen Euro, mit der der Vertrag nach höchstens „monate“ Monaten zugeteilt wird. Das Guthaben darf dabei nicht über die Bausparsumme wachsen
// nahe: ungefähr diese Rate wird es sein, von dort aus wird in größer werdenden Schritten gesucht (spart die meisten Rechnungen)
function mindest(t, bs, ein, monate, nahe = 1) {
  const lauf = R => kurz(t, bs, R, ein, monate), da = R => lauf(R).zut <= monate;
  const voll = Math.ceil(bs / Math.max(1, Math.min(monate, LANGE) - (t.warte || 0)) * 1.2) + 1;
  let b = Math.max(1, Math.min(voll, Math.round(nahe))), a = -1, schritt = Math.max(1, b >> 4);
  if (da(b)) { while (a < 0 && b > 0) { const m = Math.max(0, b - schritt); if (da(m)) b = m; else a = m; schritt *= 2; } }
  else { do { if (b >= voll) return null; a = b; b = Math.min(voll, b + schritt); schritt *= 2; } while (!da(b)); }
  while (b - a > 1) { const m = (a + b) >> 1; if (da(m)) b = m; else a = m; }
  return b === 0 || lauf(b).guthaben < bs ? b : null;
}
const noetig = (t, bs, ein, monate) => { const r = ok(t.mg) ? mindest(t, bs, ein, monate) : null; return r === null ? null : rund(r); };
// So viel im Monat, dass der Vertrag so früh wie möglich zugeteilt wird und trotzdem noch REST Prozent als Darlehen bleiben. Nie langsamer als laut Anbieter
const merk = new Map();
function schnell(t, bs, ein) {
  if (!ok(t.mg)) return null;
  const k = t.id + '/' + bs + '/' + ein, alt = merk.get(k);
  if (alt && alt.t === t) return alt.v;
  const reg = kurz(t, bs, null, ein);
  let v = null;
  if (!reg.weg) {
    const grenze = Math.max((100 - REST) / 100 * bs, reg.guthaben || 0, kurz(t, bs, 0, ein).guthaben || 0);
    let a = r0(t), b = reg.zut || LANGE, da = [b, reg.rate];  // da: letzter Treffer, je früher, desto höher die Rate
    const passt = T => { const R = mindest(t, bs, ein, T, da[1] * Math.pow(da[0] / T, 1.4)); if (R !== null) da = [T, R]; return R !== null && kurz(t, bs, R, ein, T).guthaben <= grenze ? R : null; };
    if (passt(b) !== null) {
      while (b - a > 1) { const m = (a + b) >> 1; if (passt(m) !== null) b = m; else a = m; }
      for (let x = b - 1; x >= Math.max(1, b - 3); x--) if (passt(x) !== null) b = x;  // die Grenze springt mit den vollen Monaten
      v = rund(passt(b));
    } else v = reg.rate;
  }
  if (merk.size > 400) merk.clear();
  merk.set(k, {t, v});
  return v;
}
const r0 = t => Math.max(0, (t.msz || 0) + (t.warte || 0) - 1);  // davor geht es nie

/* ---------- Was kostet und was bringt es? ---------- */
// Alles zusammen: Gebühren und Darlehenszinsen, abzüglich der Zinsen fürs Sparen
const kosten = r => r.gebuehr + r.entgelt * r.zut / 12 + (r.agio || 0) + (r.darlehen > 0 ? r.zinsD ?? NaN : 0) - r.zinsen - (r.bonus || 0);
// Rendite im Jahr fürs reine Sparen, nach Gebühren: Wer so viel einzahlt, müsste diesen Zins bekommen, um am Ende dasselbe zu haben
function rendite(r) {
  const n = r.zut, ende = r.guthaben + (r.extra ? r.bonus || 0 : 0), raten = Math.min(r.voll || n, n);
  const rate = r.voll ? (r.eingezahlt - r.ein) / raten : r.rate;  // beim vollen Vertrag ist die letzte Rate kleiner, das macht keinen Unterschied
  if (!(n > 0) || !(r.ein + rate * raten > 0)) return null;
  const wert = q => r.ein * Math.pow(q, n) + rate * Math.pow(q, n - raten) * (Math.abs(q - 1) < 1e-12 ? raten : q * (Math.pow(q, raten) - 1) / (q - 1));
  let a = .9, b = 1.1;
  for (let i = 0; i < 80; i++) { const m = (a + b) / 2; if (wert(m) < ende) a = m; else b = m; }
  return (Math.pow((a + b) / 2, 12) - 1) * 100;
}

/* ---------- Welcher Vertrag passt? ----------
   f: zweck (kauf, modern, energie, abloesen, sparen), bs, ein, modus (tarif, schnell, selbst), rate, jahre (null: egal), hoechst (Monatsrate später, null: egal), land, alter,
   wichtig (kosten, zins, rate, schnell).
   liste: Rechnungen der passenden Tarife, die beste zuerst. zuTeuer: Unter der höchsten Rate bleibt keiner, vorn steht der mit der kleinsten.
   zuSpaet: Bis zum Termin schafft es keiner, noetig ist die kleinste Rate, mit der es beim ersten der Liste klappt */
const hoechstalter = t => { const m = /^Nur für Einzelpersonen unter (\d+) Jahren/.exec(t.info || ''); return m ? m[1] - 1 : Infinity; };
const rateFuer = (t, f) => f.modus === 'schnell' ? schnell(t, f.bs, f.ein) : f.modus === 'selbst' ? f.rate : null;
function waehle(T, f) {
  const sparziel = f.zweck === 'sparen', arten = sparziel ? ['sparen', 'darlehen'] : f.zweck === 'energie' ? ['darlehen', 'energie'] : ['darlehen'];
  const termin = f.jahre > 0 ? Math.round(f.jahre * 12) : 0, n = v => ok(v) ? v : Infinity, eff = r => Array.isArray(r.t.eff) ? r.t.eff[0] : Infinity;
  const da = T.filter(t => arten.includes(t.art) && (!t.laender || t.laender.includes(f.land)) && f.alter <= hoechstalter(t)
    && f.bs >= (t.minBS || 0) && f.bs <= (t.maxBS || Infinity) && (sparziel || ok(t.sz)));
  const mass = sparziel ? r => -n(rendite(r)) : {zins: eff, rate: r => n(r.rateD), schnell: r => r.zut}[f.wichtig] || (r => n(kosten(r)));
  const L = da.map(t => rechne(t, f.bs, rateFuer(t, f), f.ein)).filter(r => r.zut && !(r.frueh && (termin || !sparziel && f.wichtig === 'schnell')))
    .map(r => [mass(r), r]).sort((a, b) => a[0] - b[0] || eff(a[1]) - eff(b[1]) || a[1].zut - b[1].zut).map(x => x[1]);
  const e = {liste: L};
  if (!sparziel && f.hoechst > 0) {
    e.liste = L.filter(r => n(r.rateD) <= f.hoechst + .5);
    if (!e.liste.length && L.length) { e.zuTeuer = true; e.liste = [...L].sort((a, b) => n(a.rateD) - n(b.rateD)); }
  }
  const recht = termin ? e.liste.filter(r => r.zut <= termin) : e.liste;
  if (recht.length || !e.liste.length) { e.liste = recht; return e; }
  const K = e.liste.map(r => [noetig(r.t, f.bs, f.ein, termin), r]).filter(x => x[0] !== null).sort((a, b) => a[0] - b[0]);
  e.zuSpaet = true; e.noetig = K.length ? K[0][0] : null;
  e.liste = K.length ? [K[0][1], ...e.liste.filter(r => r !== K[0][1])] : [...e.liste].sort((a, b) => a.zut - b.zut);
  return e;
}

window.anlageBauspar = {REST, plusAb, entgelt, bekannt, rechne, tilge, noetig, schnell, rateFuer, kosten, rendite, hoechstalter, waehle};
})();
