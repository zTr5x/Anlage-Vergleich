/* Versicherungen: was im Steuerrechner steht (window.anlageVersSteuer), ohne Seite. Gerechnet wird in versicherung-rechnen.js, gezeigt in steuer.js (eigen).
   st ist der Stand des Steuerrechners: {kirche, satz: 8 oder 9, frei: Freibetrag im Jahr}.
   Jede Funktion gibt {kopf, zahl, text, format, teile, tab, vorteil, hin, kirche, frei} zurück:
   teile [[Farbe, Name, Betrag]] für den Balken, tab [[Name, Betrag, Art, Erklärung]] für die Aufstellung, vorteil {kopf, text}: was die Begünstigung ausmacht,
   kirche und frei: Diese Schalter gehören hierher.
   Beträge im Monat stehen auf den Cent da, einmalige auf den Euro. Gerundet wird Zeile für Zeile, so geht die Aufstellung genau auf. */
(() => {
'use strict';
const VS = window.anlageVers, V = window.anlageVorsorge, R = window.anlageRente, NB = '\u00a0';
const nf = (d, min = d) => new Intl.NumberFormat('de-DE', {minimumFractionDigits: min, maximumFractionDigits: d});
const N0 = nf(0), N2 = nf(2), P2 = nf(2, 0);
const eur0 = v => N0.format(Math.round(v) || 0) + NB + '€', eur2 = v => N2.format(v) + NB + '€', pz = v => P2.format(v) + NB + '%';
const minus = (f, v) => '−' + NB + f(v), c2 = v => Math.round(v * 100) / 100;
const GRUND = 12348;  // Grundfreibetrag 2026, steht auch im Steuertarif (vorsorge-rechnen.js)
const kirchensatz = st => st.kirche ? st.satz / 100 : 0;

// Einkommensteuer e und Kirchensteuer k: die Teile für den Balken und die Zeilen dazu. f schreibt den Betrag
function einkommensteuer(st, e, k, f, name, sub) {
  const tab = !e ? [['Einkommensteuer', f(0), 'aus', sub]] : [[name, minus(f, e), 'st sa', sub], kirche(st, k, f, 'auf die Einkommensteuer')];
  return {teile: [['sa', 'Einkommensteuer', e], ['sk', 'Kirchensteuer', k]], tab};
}
const kirche = (st, k, f, worauf) => st.kirche ? [`Kirchensteuer ${st.satz}${NB}%`, minus(f, k), 'st sk', worauf] : ['Kirchensteuer', 'ausgeschaltet', 'aus'];

/* ---------- Jeden Monat Rente ----------
   p: {brutto im Monat, anteil: so viel Prozent zählen, satz: Steuersatz in der Rente, ab: Alter beim Start} oder für Rürup
   {jahr: Beginn, foerder: aus absetzen(), rate: Beitrag im Monat, jahre: bis zur Rente} */
function rente(p, st) {
  const brutto = c2(p.brutto), zaehlt = c2(brutto * p.anteil / 100), steuer = b => { const e = c2(b * p.satz / 100); return [e, c2(e * kirchensatz(st))]; };
  const [e, k] = steuer(zaehlt), netto = c2(brutto - e - k), mehr = c2(steuer(brutto).reduce((a, b) => a + b) - e - k), F = p.foerder;
  const x = einkommensteuer(st, e, k, eur2, `Einkommensteuer ${pz(p.satz)}`, e ? 'Dein Steuersatz in der Rente' : '');
  return {
    kopf: 'Nach Steuern bleiben dir im Monat', zahl: netto, format: eur2, kirche: true, frei: false,
    text: `von ${eur2(brutto)}, solange du lebst. ${e ? `Du zahlst ${eur2(c2(e + k))} Steuern.` : 'Du zahlst keine Steuern.'}`,
    teile: [['sn', 'Bleibt dir', netto], ...x.teile],
    tab: [['Rente im Monat', eur2(brutto)], [F ? `Davon zählen ${pz(p.anteil)}` : `Davon zählen nur ${pz(p.anteil)}`, eur2(zaehlt), 'sum', F ? `So viel ist es bei einem Rentenbeginn ${p.jahr}` : `Mit ${p.ab} beim Start, danach immer gleich`], ...x.tab, ['Nach Steuern', eur2(netto), 'end']],
    vorteil: F ? F.zurueck >= 1 ? {kopf: `${eur0(F.zurueck)} im Jahr vom Finanzamt zurück`, text: `Die Beiträge kannst du absetzen. Der Vertrag kostet dich damit ${eur2(F.kostet)} statt ${eur0(p.rate)} im Monat, bis zur Rente sparst du zusammen ${eur0(Math.round(F.zurueck * p.jahre / 100) * 100)}.`} : null
      : mehr > 0 ? {kopf: `${eur2(mehr)} Steuervorteil im Monat`, text: `So viel mehr wäre es, wenn nicht nur ${pz(p.anteil)} deiner Rente zählen würden.`} : null,
    hin: F ? `Absetzen lassen sich 2026 höchstens ${eur0(VS.RUERUP)} im Jahr, bei Paaren das Doppelte. Beiträge zur gesetzlichen Rente zählen mit.`
      : 'Bist du freiwillig gesetzlich krankenversichert, zahlst du auf private Renten auch Beiträge an die Krankenkasse.',
  };
}

/* ---------- Alles auf einmal ----------
   p: {wert, ein: selbst eingezahlt, jahre: Laufzeit, alter: bei der Auszahlung, fonds: so viel vom Gewinn kommt aus Fonds (0 bis 1), satz} */
function einmal(p, st) {
  const kist = kirchensatz(st), wert = Math.round(p.wert), ein = Math.round(p.ein), gewinn = wert - ein, abgelt = 100 * (1.055 + kist) / (4 + kist), mit = p.satz * (1 + kist);
  const rechne = o => VS.auszahlung({wert, ein, jahre: p.jahre, alter: p.alter, fonds: p.fonds, satz: mit, abgelt, frei: st.frei, ...o}), x = rechne();
  const teilfrei = Math.round(x.teilfrei), haelfte = Math.round(x.haelfte), rest = Math.max(0, gewinn) - teilfrei - haelfte, frei = Math.min(rest, Math.round(x.frei)), basis = rest - frei;
  const e = x.halb ? Math.round(basis * p.satz / 100) : Math.round(basis / (4 + kist)), soli = x.halb ? 0 : Math.round(e * .055), k = Math.round(e * kist), steuer = e + soli + k, netto = wert - steuer;
  const S = x.halb ? einkommensteuer(st, e, k, eur0, `Einkommensteuer ${pz(p.satz)}`, e ? 'Dein Steuersatz bei der Auszahlung' : '')
    : {teile: [['sa', 'Abgeltungsteuer', e], ['ss', 'Soli', soli], ['sk', 'Kirchensteuer', k]], tab: !e ? [['Steuern', eur0(0), 'aus']] : [[`Abgeltungsteuer ${pz(100 / (4 + kist))}`, minus(eur0, e), 'st sa', 'auf den Gewinn'], ['Solidaritätszuschlag 5,5' + NB + '%', minus(eur0, soli), 'st ss', 'auf die Abgeltungsteuer'], kirche(st, k, eur0, 'auf die Abgeltungsteuer')]};
  // Mit 62 und nach zwölf Jahren wäre es weniger
  const spaeter = x.halb ? 0 : Math.round(x.steuer - rechne({jahre: 12, alter: 62}).steuer), vorteil = Math.round(x.vorteil);
  return {
    kopf: 'Nach Steuern bleiben dir', zahl: netto, format: eur0, kirche: true, frei: true,
    text: `von ${eur0(wert)} auf einmal. ` + (gewinn <= 0 ? 'Ohne Gewinn fällt keine Steuer an.' : steuer ? `Du zahlst ${eur0(steuer)} Steuern auf den Gewinn.` : basis ? 'Du zahlst keine Steuern.' : 'Du zahlst keine Steuern: Was vom Gewinn zählt, liegt unter deinem Freibetrag.'),
    teile: [['sn', 'Bleibt dir', netto], ...S.teile],
    tab: [['Auszahlung', eur0(wert)], ['Selbst eingezahlt', minus(eur0, ein), gewinn > 0 ? 'ab' : 'aus'], gewinn < 0 ? ['Verlust', eur0(-gewinn), 'sum'] : ['Gewinn', eur0(gewinn), 'sum'],
      ...(gewinn > 0 ? [teilfrei ? [`Bei Fonds steuerfrei, ${VS.TEILFREI}${NB}%`, minus(eur0, teilfrei), 'ab', p.fonds < 1 ? 'nur auf den Teil in Fonds' : ''] : null, x.halb ? ['Nur der halbe Gewinn zählt', minus(eur0, haelfte), 'ab', 'ab 62 und nach zwölf Jahren'] : null,
        st.frei ? ['Freibetrag', minus(eur0, frei), 'ab', 'für alle Kapitalerträge im Jahr zusammen'] : null, ['Zu versteuern', eur0(basis), 'sum'], ...S.tab] : []), ['Nach Steuern', eur0(netto), 'end']].filter(Boolean),
    vorteil: x.halb && vorteil > 0 ? {kopf: `${eur0(vorteil)} Steuervorteil`, text: 'Weil nur der halbe Gewinn zählt, mit deinem Steuersatz statt der Abgeltungsteuer auf alles.'} : null,
    hin: gewinn <= 0 ? '' : x.halb ? 'Die Versicherung zieht erst Abgeltungsteuer auf den ganzen Gewinn ab. Was zu viel war, holst du dir mit der Steuererklärung zurück (Anlage KAP). Eine große Auszahlung kann deinen Steuersatz in dem Jahr erhöhen.'
      : spaeter > 0 ? `Ab 62 und nach zwölf Jahren zählt nur der halbe Gewinn, dann mit deinem Steuersatz. Dann wären es ${eur0(spaeter)} weniger Steuern.` : 'Ab 62 und nach zwölf Jahren zählt nur der halbe Gewinn.',
  };
}

/* ---------- Im Todesfall ----------
   p: {betrag, wer, kreuz: Jeder versichert das Leben des anderen (nur wenn es zur Wahl steht), depot: Steuer auf den Gewinn, die bei einem Depot abginge} */
const WER = {ehe: 'Ehepartner', kind: 'Kind', enkel: 'Enkel', partner: 'Partner ohne Trauschein'};
function erbe(p) {
  const betrag = Math.round(p.betrag), x = VS.erbschaft(betrag, p.wer), voll = Math.round(x.steuer), steuer = p.kreuz ? 0 : voll, netto = betrag - steuer, depot = Math.round(p.depot || 0);
  return {
    kopf: 'Nach Steuern kommen an', zahl: netto, format: eur0, kirche: false, frei: false,
    text: `von ${eur0(betrag)}. ` + (steuer ? `${eur0(steuer)} gehen als Erbschaftsteuer ab.` : p.kreuz ? 'Keine Steuer: Das Geld kommt aus dem eigenen Vertrag und wird nicht vererbt.' : `Keine Steuer: Frei sind ${eur0(x.freibetrag)}.`),
    teile: [['sn', 'Kommt an', netto], ['sa', 'Erbschaftsteuer', steuer]],
    tab: [['Auszahlung im Todesfall', eur0(betrag)], ['Einkommensteuer', 'keine', 'aus', 'fällt im Todesfall nicht an'],
      ...(p.kreuz ? [['Erbschaftsteuer', 'keine', 'aus', 'jeder bekommt das Geld aus dem eigenen Vertrag']] : [['Freibetrag', minus(eur0, Math.round(x.frei)), 'ab', `${eur0(x.freibetrag)} für ${WER[p.wer]}`], ['Zu versteuern', eur0(x.basis), 'sum'],
        steuer ? [`Erbschaftsteuer ${pz(x.satz)}`, minus(eur0, steuer), 'st sa', x.gemildert ? 'etwas weniger, weil es knapp über einer Stufe liegt' : ''] : ['Erbschaftsteuer', eur0(0), 'aus']]), ['Nach Steuern', eur0(netto), 'end']],
    vorteil: p.kreuz ? voll ? {kopf: `${eur0(voll)} gespart`, text: 'So viel Erbschaftsteuer wäre es, wenn du dein eigenes Leben versicherst und das Geld vererbst.'} : null
      : depot > 0 ? {kopf: `${eur0(depot)} Steuervorteil`, text: 'So viel Steuer auf den Gewinn ginge bei einem ETF-Depot vorher ab.'} : null,
    hin: [p.kreuz === false && steuer ? `Schließt ihr die Verträge über Kreuz ab, kommen ${eur0(steuer)} mehr an: Jeder versichert dann das Leben des anderen.` : '',
      p.kreuz ? '' : 'Der Freibetrag gilt für alles, was jemand von dir erbt, auch für Haus und Erspartes. Für Bestattung und Nachlass sind je Erbfall noch einmal 15.000' + NB + '€ frei, sie sind hier nicht eingerechnet.'].filter(Boolean).join(' '),
  };
}

/* ---------- Berufsunfähig ----------
   p: {rente im Monat, jahre: so lange läuft sie, jahr: Beginn, staat: aus staat(), wenn die volle Rente vom Staat dazukommt} */
function bu(p, st) {
  const S = p.staat, voll = S ? c2(S.voll) : 0, kv = S ? c2(S.voll - S.netto) : 0, k = kirchensatz(st), x = VS.buSteuer({rente: p.rente, jahre: p.jahre, staat: voll, kv, jahr: p.jahr, kirche: 100 * k});
  const e = c2(x.steuer / (1 + k)), kist = c2(e * k), netto = c2(p.rente + voll - kv - e - kist), vorteil = c2(x.vorteil), E = einkommensteuer(st, e, kist, eur2, 'Einkommensteuer', 'im Monat, nach dem Steuertarif 2026');
  return {
    kopf: 'Nach Steuern bleiben dir im Monat', zahl: netto, format: eur2, kirche: true, frei: false,
    text: `von ${eur2(c2(p.rente + voll))}. ` + (e ? `Du zahlst ${eur2(c2(e + kist))} Steuern.` : `Du zahlst keine Steuern: Frei sind ${eur0(GRUND)} im Jahr.`),
    teile: [['sn', 'Bleibt dir', netto], ['ss', 'Kranken- und Pflegekasse', kv], ...E.teile],
    tab: [['BU-Rente', eur2(p.rente)], S ? S.warte ? ['Volle Rente vom Staat', 'noch nichts', 'aus', 'gibt es meist erst nach fünf Beitragsjahren'] : ['Volle Rente vom Staat', eur2(voll)] : null,
      kv ? ['Kranken- und Pflegekasse', minus(eur2, kv), 'st ss', 'nur auf die Rente vom Staat'] : null, [`Von der BU-Rente zählen nur ${pz(x.anteil)}`, eur2(x.pflichtig / 12), 'ab', `weil sie noch ${p.jahre} ${p.jahre === 1 ? 'Jahr' : 'Jahre'} läuft`],
      voll ? [`Von der Rente vom Staat zählen ${pz(R.anteil(p.jahr))}`, eur2(x.staat / 12), 'ab', `bei einem Beginn ${p.jahr}`] : null, ['Zu versteuern im Jahr', eur0(x.zve), 'sum', `Bis ${eur0(GRUND)} bleibt alles steuerfrei`], ...E.tab, ['Nach Steuern', eur2(netto), 'end']].filter(Boolean),
    vorteil: vorteil >= .01 ? {kopf: `${eur2(vorteil)} Steuervorteil im Monat`, text: 'So viel mehr wäre es, wenn die ganze BU-Rente zählen würde.'} : null,
    hin: 'Gerechnet ohne weiteres Einkommen. ' + (voll ? 'Pflichtversicherte zahlen auf die BU-Rente keine Beiträge an die Krankenkasse.' : 'Bist du freiwillig gesetzlich krankenversichert, gehen von der BU-Rente noch rund 20' + NB + '% an Kranken- und Pflegekasse. Pflichtversicherte zahlen darauf nichts.'),
  };
}

window.anlageVersSteuer = {WER, rente, einmal, erbe, bu};
})();
