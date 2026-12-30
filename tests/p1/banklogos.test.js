// Logos der Banken: Sparkassen, Volks- und Raiffeisenbanken, Sparda- und PSD-Banken tragen das Zeichen ihrer Gruppe, viele kleinere Banken ihr eigenes.
// Wo es kein freies Logo gibt, stehen Buchstaben. Gilt für Tagesgeld, Festgeld, Hausbank, Darlehen und Krypto. NUR=regeln|tagesgeld|festgeld|krypto prüft einen Teil.
const {seite, ok, ende, datei, kaputt} = require('./hilfe');
const NUR = (process.env.NUR || '').split(',').filter(Boolean), teil = n => !NUR.length || NUR.includes(n);
const kurz = x => JSON.stringify(x).slice(0, 900);
// Name der Bank → Datei; '' heißt Buchstaben
const SOLL = [
  // Gruppen
  ['Sparkasse', 'bank-sparkasse'], ['Kreissparkasse Augsburg', 'bank-sparkasse'], ['Stadtsparkasse München', 'bank-sparkasse'], ['Sparkasse Allgäu', 'bank-sparkasse'],
  ['Ostseesparkasse Rostock', 'bank-sparkasse'], ['Hamburger Sparkasse', 'bank-sparkasse'], ['MBS Direkt', 'bank-sparkasse'],
  ['Volksbank', 'bank-vr'], ['Volksbank Raiffeisenbank Dachau', 'bank-vr'], ['Raiffeisenbank München-Süd', 'bank-vr'], ['VR Bank Augsburg-Ostallgäu', 'bank-vr'], ['VR-Bank Ismaning', 'bank-vr'],
  ['Genossenschaftsbank Unterallgäu', 'bank-vr'], ['Münchner Bank', 'bank-vr'],
  ['Sparda-Bank München', 'bank-sparda'], ['PSD Bank München', 'bank-psd'],
  // einzelne Banken
  ['Isbank', 'bank-isbank'], ['Creditplus Bank', 'bank-creditplus'], ['Oberbank', 'bank-oberbank'], ['VakifBank International', 'bank-vakifbank'], ['Ziraat Bank', 'bank-ziraat'],
  ['Fürstlich Castell\'sche Bank', 'bank-castell'], ['Dr. Klein', 'bank-dr-klein'], ['GarantiBank International', 'bank-garanti'],
  ['SWK Bank', 'fa-swkbank'], ['Fondsdepot Bank', 'fa-fondsdepotbank'], ['BKM - Bausparkasse Mainz', 'fa-bausparkassemainz'], ['Alte Leipziger', 'fa-alteleipziger'],
  ['Oldenburgische Landesbank', 'avd-olb'], ['BNP Paribas S.A.', 'fa-bnp'], ['MLP Finanzdienstleistungen', 'fa-mlp'],
  // hatten schon eins und behalten es
  ['Berliner Sparkasse', 'berliner-sparkasse'], ['BW-Bank', 'bw-bank'], ['Debeka Bausparkasse', 'bsv-debeka'],
  // gehören nicht zur Gruppe oder haben kein freies Logo: Buchstaben
  ['Volksbank Vorarlberg, Kleinwalsertal', ''], ['Landesbausparkasse Süd', ''], ['Badenia Bausparkasse', ''], ['Spar- und Bauverein Hannover', ''],
  ['Berliner Bau- und Wohnungsgenossenschaft von 1892', ''], ['MEINE BANK', ''], ['Deutsche Skatbank', ''], ['HoistSpar', ''], ['abcbank', ''],
];
(async () => {
  if (teil('regeln')) {
    const s = await seite({hash: '#tagesgeld', warte: 1800}), p = s.page;
    const ist = await p.evaluate(L => L.map(([bank]) => window.anlage.tgLogo({id: '', bank}, 'lg-row')), SOLL);
    const falsch = SOLL.map(([b, soll], i) => [b, soll, datei(ist[i]), / mono /.test(ist[i])]).filter(([, soll, d, mono]) => d !== soll || mono !== !soll);
    ok('namen_zu_dateien', !falsch.length, kurz(falsch));
    // die Südtiroler Sparkasse ist eine italienische Bank und bekommt nicht das Zeichen der deutschen Sparkassen
    const st = await p.evaluate(() => window.anlage.tgLogo({id: '', bank: 'Südtiroler Sparkasse'}, 'lg-row'));
    ok('suedtirol_eigenes', datei(st) !== 'bank-sparkasse', st);
    // jede Datei, auf die eine Regel zeigt, lässt sich laden
    const kaputte = await p.evaluate(async L => {
      const box = document.createElement('div'); document.body.append(box);
      box.innerHTML = L.map(([bank]) => window.anlage.tgLogo({id: '', bank}, 'lg-row')).join('');
      const r = await Promise.all([...box.querySelectorAll('img')].map(async i => { i.loading = 'eager'; await i.decode().catch(() => {}); return i.naturalWidth ? null : i.getAttribute('src'); }));
      const n = box.querySelectorAll('img').length; box.remove(); return [n, r.filter(Boolean)];
    }, SOLL);
    ok('dateien_da', kaputte[0] >= 25 && !kaputte[1].length, kurz(kaputte));
    await s.zu('regeln');
  }
  if (teil('tagesgeld')) {
    const s = await seite({hash: '#tagesgeld', warte: 1800}), p = s.page;
    const feld = await p.evaluate(() => document.getElementById('hausbankLogo').innerHTML);
    ok('hausbank_feld', datei(feld) === 'bank-sparkasse', feld);
    await p.click('#hausbankq');
    await p.waitForTimeout(250);
    const wahl = await p.evaluate(() => [...document.querySelectorAll('#hausbanklist [role=option]')].slice(0, 3).map(e => [e.innerText.replace(/\s+/g, ' ').trim(), e.querySelector('.logo')?.outerHTML || '']));
    ok('hausbank_liste', datei(wahl[0][1]) === 'bank-sparkasse' && /^Sparkasse/.test(wahl[0][0]) && datei(wahl[1][1]) === 'bank-vr' && /^Volks- oder Raiffeisenbank/.test(wahl[1][0]) && / mono /.test(wahl[2][1]), kurz(wahl));
    await p.keyboard.press('Escape');
    await p.evaluate(() => { const b = document.getElementById('alle'); if (!b.hidden) b.click(); });
    await p.waitForTimeout(400);
    const ohne = await p.evaluate(() => [...document.querySelectorAll('#liste li')].filter(l => l.querySelector('.logo.mono')).map(l => l.querySelector('.pick').innerText.replace(/\s+/g, ' ')));
    ok('tagesgeld_fast_alle', ohne.length <= 1, kurz(ohne));
    ok('tagesgeld_heil', !(await kaputt(p, '#v-tagesgeld')).length, kurz(await kaputt(p, '#v-tagesgeld')));
    await s.zu('tagesgeld');
  }
  if (teil('festgeld')) {
    const s = await seite({hash: '#festgeld', warte: 1800}), p = s.page;
    await p.evaluate(() => { const b = document.getElementById('fgalle'); if (b && !b.hidden) b.click(); });
    await p.waitForTimeout(500);
    const L = await p.evaluate(() => [...document.querySelectorAll('#fgl .bsk')].map(b => [b.querySelector('.bsm b').innerText.trim(), b.querySelector('.logo')?.outerHTML || '']));
    const gruppe = L.filter(([n]) => /sparkasse|volksbank|raiffeisen|^VR[ -]|^Sparda|^PSD/i.test(n) && !/bausparkasse|südtirol|vorarlberg|berliner sparkasse/i.test(n));
    ok('festgeld_gruppen', gruppe.length >= 60 && gruppe.every(([, h]) => datei(h)), kurz(gruppe.filter(([, h]) => !datei(h)).map(x => x[0])));
    // nur diese Banken haben kein freies Logo (Gründe in docs/logos-quellen.md)
    const OHNE = ['CA Auto Bank', 'HoistSpar', 'Yapi Kredi Bank Nederland', 'Yapi Kredi Bank Deutschland', 'Ascory Bank', 'Myntro', 'KT Bank', 'Kommunalkredit Invest', 'Bankhaus Rautenschlein', 'Oyak Anker Bank',
      'Allgemeine Beamtenbank', 'abcbank', 'MEINE BANK', 'Spar- und Bauverein Hannover', 'Volksbank Vorarlberg, Kleinwalsertal', 'MMV Bank',
      'Deutsche Skatbank', 'Steyler Ethik Bank', 'Cronbank', 'Berliner Bau- und Wohnungsgenossenschaft von 1892', 'mediserv Bank', 'Schrobenhausener Bank', 'Evenord-Bank', 'Vietin Bank'];
    const ohne = [...new Set(L.filter(([, h]) => !datei(h)).map(x => x[0]))].filter(n => !OHNE.includes(n));
    ok('festgeld_fast_alle', L.length > 150 && !ohne.length, `n=${L.length} ohne=${ohne.length} ` + kurz(ohne));
    ok('festgeld_heil', !(await kaputt(p, '#v-festgeld')).length, kurz(await kaputt(p, '#v-festgeld')));
    await s.zu('festgeld');
  }
  if (teil('krypto')) {
    const s = await seite({hash: '#krypto', warte: 2000}), p = s.page;
    const B = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#krboersen .bsk')].map(b => [b.dataset.id, b.querySelector('.logo')?.outerHTML || ''])));
    ok('boersen_alle', Object.keys(B).length >= 10 && Object.values(B).every(Boolean), kurz(Object.entries(B).filter(x => !x[1])));
    ok('boersen_neu', datei(B['kraken-pro']) === 'bank-kraken' && datei(B.bitvavo) === 'bank-bitvavo', kurz([B['kraken-pro'], B.bitvavo]));
    ok('boersen_buchstaben', ['finst', 'bitpanda'].every(x => / mono /.test(B[x])), kurz([B.finst, B.bitpanda]));
    const H = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#krbank li[data-bank]')].map(l => [l.dataset.bank, l.querySelector('.logo')?.outerHTML || ''])));
    ok('hausbanken', datei(H.vr) === 'bank-vr' && datei(H.spk) === 'bank-sparkasse', kurz(H));
    ok('krypto_heil', !(await kaputt(p, '#v-krypto')).length, kurz(await kaputt(p, '#v-krypto')));
    await s.zu('krypto');
  }
  ende();
})().catch(e => { console.log('FAIL absturz: ' + e.message); process.exit(1); });
