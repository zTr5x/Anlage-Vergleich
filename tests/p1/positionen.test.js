// Größte Positionen eines Fonds: Logos für Firmen, Flaggen für Staaten, nichts wenn die Seite kaum einen Namen kennt.
process.env.EXPORT = process.env.EXPORT_ANL || 'live-export-anl';
const fs = require('fs');
const {seite, ok, ende, datei, kaputt} = require('./hilfe');
const EXP = '/tmp/claude-0/s/621507983099/scratchpad/' + process.env.EXPORT + '/';
const infos = fs.readFileSync(EXP + 'fondsinfo.jsonl', 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l).data).filter(d => Array.isArray(d.top10));

(async () => {
  {
    const welt = infos.find(d => ['NVIDIA Corp', 'Apple Inc', 'Microsoft Corp', 'Amazon.com Inc'].every(n => d.top10.some(t => t.n === n)));
    const renten = infos.find(d => d.top10.length >= 5 && d.top10.every(t => /^(Germany|France|Italy|Spain|United States Treasury)\b/.test(t.n)) && d.top10.some(t => /^United States/.test(t.n)));
    const s = await seite({hash: '#fonds-' + welt.isin.toLowerCase(), warte: 2600});
    const p = s.page;
    const lies = () => p.$$eval('#dtop li', L => L.map(li => ({n: li.querySelector('.bn').textContent, logos: li.querySelectorAll('.logo').length, bild: li.querySelector('.logo :is(img, i)')?.outerHTML || '',
      land: li.querySelector('.logo.flagge:has(svg)')?.dataset.land || ''})));
    const P = await lies(), von = n => datei(P.find(x => x.n.trim() === n)?.bild);
    ok('fonds_positionen', P.length >= 5 && P.every(x => x.logos === 1) && von('Apple Inc') === 'fa-apple' && von('Microsoft Corp') === 'fa-microsoft' && von('NVIDIA Corp') === 'fa-nvidia', JSON.stringify(P));
    const k = await kaputt(p, '#dtop');
    ok('fonds_bilder', !k.length, k.join(' '));
    const oeffne = async d => { await p.evaluate(i => { location.hash = '#fonds-' + i.toLowerCase(); }, d.isin); await p.waitForTimeout(1800); return lies(); };
    // Staatsanleihen bekommen die Flagge ihres Landes
    const LANDVON = {Germany: 'DE', France: 'FR', Italy: 'IT', Spain: 'ES', United: 'US'};
    const R = renten ? await oeffne(renten) : [];
    ok('fonds_staatsanleihen', R.length >= 5 && R.every(x => x.logos === 1 && !x.bild && x.land === LANDVON[x.n.trim().match(/^\w+/)[0]]), renten?.isin + ' ' + JSON.stringify(R.slice(0, 4)));
    // kennt die Seite weniger als drei Namen, bleibt die Liste ohne Zeichen: Buchstaben allein nützen nichts
    const zahl = await p.evaluate(L => L.map(([i, N]) => [i, N.filter(n => window.anlage.firma({name: n}, 'x') || window.anlage.staatZeichen?.(n, 'x')).length]), infos.filter(d => d.top10.length >= 5).map(d => [d.isin, d.top10.map(t => t.n)]));
    const fremd = infos.find(d => d.isin === zahl.find(z => z[1] < 3)?.[0]), D = fremd ? await oeffne(fremd) : [];
    ok('fonds_unbekannt', D.length >= 5 && D.every(x => x.logos === 0), fremd?.isin + ' ' + JSON.stringify(D.slice(0, 3)));
    // sind es Firmen und Staaten gemischt, hat jede Zeile genau ein Zeichen
    const misch = infos.find(d => d.top10.length >= 5 && d.top10.some(t => /^Germany \(/.test(t.n)) && d.top10.some(t => t.n === 'Microsoft Corp')) || infos.find(d => d.top10.some(t => /Treasury/.test(t.n)) && d.top10.some(t => t.n === 'Microsoft Corp'));
    const G = misch ? await oeffne(misch) : [];
    ok('fonds_gemischt', G.length >= 5 && G.every(x => x.logos === 1) && G.some(x => x.land) && G.some(x => datei(x.bild) === 'fa-microsoft'), misch?.isin + ' ' + JSON.stringify(G.slice(0, 4)));
    // manche Papiere ohne Zins heißen in der Quelle „… 366%“: das ist kein Zinssatz und steht deshalb nicht in der Liste, echte Zinssätze schon
    const ohneZins = infos.find(d => d.top10.some(t => /^\w+ \(.* 366%$/.test(t.n)) && d.top10.some(t => /\) \d+(\.\d+)?%$/.test(t.n) && !/ 366%$/.test(t.n)));
    const Z = ohneZins ? await oeffne(ohneZins) : [], roh = ohneZins ? ohneZins.top10.map(t => t.n) : [];
    ok('fonds_zinsangabe', Z.length >= 5 && Z.every((x, i) => x.n.trim() === roh[i].replace(/ 366%$/, '')), ohneZins?.isin + ' ' + JSON.stringify(Z.filter(x => /366/.test(x.n)).slice(0, 3)));
    // Schreibweisen der Staaten in den Fonds, und Namen, die nur so ähnlich klingen
    const staat = {'Germany (Federal Republic Of) 0.5%': 'DE', 'France(Govt Of) 4.75%': 'FR', 'Italy(Rep Of) 5%': 'IT', 'Spain (Kingdom of) 4.2%': 'ES', 'US Treasury Note 1.25%': 'US', 'Us Treasury N/B 5% 26-30/09/2031': 'US', 'United States Treasury Bills 0%': 'US',
      'United Kingdom of Great Britain and Northern Ireland 0.875%': 'GB', 'United Kingdom (Government Of) 4.25%': 'GB', 'European Union 2.75%': 'EU', 'Slovak (Republic of) 3.75%': 'SK', 'Czech (Republic of)': 'CZ', 'Mexico (United Mexican States) 8.5%': 'MX',
      "China (People's Republic Of) 3.81%": 'CN', 'Luxembourg (Grand Duchy Of) 0%': 'LU', 'Israel (State Of)': 'IL', 'Japan (Government Of) 0.8%': 'JP', 'New Zealand(Govt) 3%': 'NZ', 'Brazil (Federative Republic) 10.25%': 'BR', 'Republic Of Turkey 6%': 'TR', 'Australia (Commonwealth of) 1.75%': 'AU'};
    const anders = ['Commonwealth Bank of Australia', 'Securitas Treasury Ireland Designated Activity Co.', 'Zurich Finance (Ireland) II DAC', 'Treasury Corporation of Victoria', 'Bank Of China Ltd Class H', 'Flemish Community (Vlaamse Gemeenschap) 3.125%', 'Nordrhein-Westfalen (Land) 0.95%',
      'China Construction Bank Corp Class H', 'UniImmo: Deutschland', 'Euro BTP Future Dec 26', 'Republic Services Inc', 'constructor (Republic Of)', 'United Kingdom Index Fund', 'iShares Germany (DE) UCITS ETF', 'Ivory (Republic Of', '', null];
    const F = await p.evaluate(({staat, anders}) => {
      const f = n => window.anlage.staatZeichen?.(n, 'lg-pos') ?? 'fehlt';
      return {staat: staat.map(n => [n, f(n)]), anders: anders.map(n => [n, f(n)])};
    }, {staat: Object.keys(staat), anders});
    const ff = F.staat.filter(([n, h]) => !h.includes(`data-land="${staat[n]}"`) || !h.includes('<svg')).map(([n]) => n), fa = F.anders.filter(([, h]) => h !== '').map(([n]) => n);
    ok('staaten_erkannt', !ff.length && !fa.length, 'fehlt: ' + ff.join(' | ') + ' zu viel: ' + fa.join(' | '));
    await s.zu('fonds');
  }
  ende();
})();
