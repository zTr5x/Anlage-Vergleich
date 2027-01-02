/* Anlage-Vergleich: Steuerrechner für alle Bereiche.
   Rechnet Abgeltungsteuer, Solidaritätszuschlag und Kirchensteuer auf Kapitalerträge (§ 32d EStG),
   zieht vorher den Freibetrag (Sparerpauschbetrag) und bei Fonds die Teilfreistellung ab und zeigt,
   wofür die Steuer gezahlt wird. Der Rechner ist immer erst eingeklappt; auf geht nur der, den jemand antippt.
   Die Werte darin gelten für alle Bereiche; gespeichert werden sie mit den übrigen Einstellungen (rahmen.js).

   Ein Bereich zeigt den Rechner so:
     anlageSteuer.zeige(element oder id, {ertrag, was, wann, freiJahre, jahre, teilfrei, tfWahl, tfKey, hinweis, steuerfrei, privat})
   jahre: Erträge je Kalenderjahr in zeitlicher Folge (etwa bei Anleihen: Stückzinsen, Zinsen, Kursgewinn am Ende). Dann wird
   Jahr für Jahr gerechnet: Verluste werden in die Folgejahre vorgetragen, der Freibetrag gilt in jedem Jahr höchstens einmal.
   privat: true rechnet einen privaten Veräußerungsgewinn (§ 23 EStG, z. B. Gold unter einem Jahr) mit dem
   persönlichen Steuersatz und der Freigrenze von 1.000 € im Jahr statt mit der Abgeltungsteuer.
   oder als HTML-Text, der erst aufgebaut wird, wenn er sichtbar ist:
     anlageSteuer.markup(id, {...})
   Rechnet der Bereich selbst (Versicherungen), gibt er die fertige Aufstellung hinein: zeige(id, {eigen: {…}}), beschrieben in versicherung-steuer.js.
   Eigene Felder dazu stehen vorher als <div class="stxwahl"> im Element, sie kommen oben in den Kasten.
   offen(id): Ist dieser Rechner aufgeklappt? Dann zeigt der Bereich sein Ergebnis nach Steuern.
   Ändert sich ein Wert oder geht ein Rechner auf oder zu, kommt das Ereignis „anlage-steuer“ (beim Klappen steht seine id in detail.kasten). */
(() => {
'use strict';
const NB = '\u00a0';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const nf0 = new Intl.NumberFormat('de-DE', {maximumFractionDigits: 0});
const nf1 = new Intl.NumberFormat('de-DE', {maximumFractionDigits: 1});
const nf2 = new Intl.NumberFormat('de-DE', {minimumFractionDigits: 2, maximumFractionDigits: 2});
const eur2 = v => nf2.format(v).replace('-', '−') + NB + '€';
const eur0 = v => nf0.format(v).replace('-', '−') + NB + '€';
const minus = v => '−' + NB + nf2.format(Math.abs(v)) + NB + '€';
const pz = v => nf2.format(v) + NB + '%';
const c2 = v => Math.round(v * 100) / 100;
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const bewegung = () => !reduce.matches && document.documentElement.dataset.bewegung !== 'aus' && !!Element.prototype.animate;

/* ---------- Einstellungen ---------- */
const STD = Object.freeze({kirche: true, satz: 9, frei: 1000, est: 30});
// Persönlicher Steuersatz (Grenzsteuersatz) für private Veräußerungsgewinne: 14 % bis 45 % (§ 32a EStG)
const EST = [14, 20, 25, 30, 35, 42, 45];
const FREIGRENZE = 1000;  // § 23 Abs. 3 Satz 5 EStG, seit 2024
const S = {...STD};
function uebernimm(x) {
  if (!x || typeof x !== 'object') return;
  if (typeof x.kirche === 'boolean') S.kirche = x.kirche;
  if (x.satz === 8 || x.satz === 9) S.satz = x.satz;
  if (typeof x.frei === 'number' && isFinite(x.frei) && x.frei >= 0 && x.frei <= 1e6) S.frei = Math.round(x.frei);
  if (EST.includes(x.est)) S.est = x.est;
}
const geld = s => { const v = Number(String(s ?? '').replace(/\./g, '').replace(',', '.').replace(/[^\d.]/g, '')); return isFinite(v) ? v : NaN; };
try {
  const e = JSON.parse(localStorage.getItem('anlageEinst') || 'null');
  if (e && e.steuer) uebernimm(e.steuer);
  else {
    // Wer den alten Tagesgeld-Rechner schon eingestellt hatte, behält Kirchensteuer, Satz und Freibetrag
    const p = JSON.parse(localStorage.getItem('tagesgeld-vergleich-v3') || 'null');
    if (p && typeof p === 'object') {
      if (typeof p['st-kirche'] === 'boolean') S.kirche = p['st-kirche'];
      if (p.kist === '8') S.satz = 8;
      const v = geld(p.freibetrag);
      if (typeof p.freibetrag === 'string' && v >= 0 && v <= 1e6) S.frei = Math.round(v);
    }
  }
} catch {}
const zustand = () => ({...S});
function setzen(x, o = {}) {
  const vorher = JSON.stringify(S);
  uebernimm(x);
  if (JSON.stringify(S) === vorher) return false;
  halten(o.fest, () => {
    alleFuellen(o.panel || null);
    melden({quelle: o.quelle || 'nutzer'});
  });
  return true;
}
const melden = x => document.dispatchEvent(new CustomEvent('anlage-steuer', {detail: {...S, ...x}}));

/* ---------- Auf und zu ----------
   Jeder Kasten hat seinen eigenen Stand, auch beim Inflationsrechner (inflation.js). Offen bleibt er nur, solange man dort ist: In einem anderen
   Bereich, bei einem anderen Fonds und nach dem Zuklappen seiner Zeile ist er wieder zu. Gespeichert wird das nicht.
   neu(id, anim) füllt den Kasten nach jeder Änderung und sagt dem Bereich Bescheid */
function klappStand(neu) {
  const M = new Set(), hier = z => `${z?.v} ${z?.isin}`;
  let ort = '';
  const zu = id => { if (M.delete(id)) neu(id, false); };
  addEventListener('ansicht', e => { if (hier(e.detail) !== ort) for (const id of [...M]) zu(id); });
  return {
    hat: id => M.has(id),
    stelle(id, auf, anim) {
      if (M.has(id) === auf) return;
      if (auf) { ort = hier(window.anlageZiel); M.add(id); } else M.delete(id);
      neu(id, anim);
    },
    // Zeile zugeklappt oder nicht mehr da. Ein Kasten, den sein Bereich selbst ausblendet (kein Betrag), behält seinen Stand
    pruefen() { for (const id of [...M]) { const el = document.getElementById(id); if (!el || (!el.hidden && !sichtbar(el))) zu(id); } },
    alleZu() { for (const id of [...M]) zu(id); },
  };
}
const AUF = klappStand((id, anim) => {
  const el = document.getElementById(id);
  if (el?.classList.contains('gebaut')) fuellen(el, anim);
  melden({quelle: 'kasten', kasten: id});
});

/* ---------- Rechnen ---------- */
// KapESt = Bemessungsgrundlage / (4 + k), k = Kirchensteuersatz (0,08 oder 0,09); ohne Kirchensteuer 25 %
function rechne(o = {}) {
  const brutto = c2(Number(o.ertrag) || 0);
  const r = {brutto, tfSatz: Math.min(1, Math.max(0, Number(o.teilfrei) || 0)), tf: 0, freiMax: 0, frei: 0, basis: 0, kap: 0, soli: 0, kist: 0, summe: 0, netto: brutto,
    k: S.kirche ? S.satz / 100 : 0, steuerfrei: !!o.steuerfrei};
  if (o.privat) {
    // Privater Veräußerungsgewinn: unter der Freigrenze steuerfrei, sonst der ganze Gewinn mit dem persönlichen Satz.
    // Vereinfacht: ohne Soli (fällt auf die Einkommensteuer nur bei hohem Einkommen an) und ohne den Abzug der Kirchensteuer.
    Object.assign(r, {privat: true, tfSatz: 0, est: 0, estSatz: S.est / 100, unterFG: false});
    if (r.steuerfrei || !(brutto > 0)) return r;
    if (brutto < FREIGRENZE) { r.unterFG = true; return r; }
    r.basis = brutto;
    r.est = c2(brutto * r.estSatz);
    r.kist = c2(r.est * r.k);
    r.summe = c2(r.est + r.kist);
    r.netto = c2(brutto - r.summe);
    return r;
  }
  if (r.steuerfrei || !(brutto > 0)) return r;
  r.tf = c2(brutto * r.tfSatz);
  const rest = c2(brutto - r.tf);
  const J = Array.isArray(o.jahre) ? o.jahre.filter(v => typeof v === 'number' && isFinite(v)) : [];
  if (J.length) {
    // Jahr für Jahr: erst Verluste aus den Vorjahren verrechnen, dann den Freibetrag des Jahres
    let vortrag = 0, frei = 0, basis = 0, n = 0;
    for (const e of J) {
      const x = c2(e * (1 - r.tfSatz)) - vortrag;
      if (x <= 0) { vortrag = -x; continue; }
      vortrag = 0; n++;
      const f = Math.min(S.frei, x);
      frei += f; basis += x - f;
    }
    r.jahre = Math.max(1, n);
    r.freiMax = c2(S.frei * r.jahre);
    r.frei = c2(Math.min(frei, rest));
    r.basis = c2(Math.max(0, Math.min(basis, rest - r.frei)));
  } else {
    r.freiMax = c2(S.frei * Math.max(1, Number(o.freiJahre) || 1));
    r.frei = Math.min(rest, r.freiMax);
    r.basis = c2(Math.max(0, rest - r.frei));
  }
  r.kap = c2(r.basis / (4 + r.k));
  r.soli = c2(r.kap * 0.055);
  r.kist = c2(r.kap * r.k);
  r.summe = c2(r.kap + r.soli + r.kist);
  r.netto = c2(brutto - r.summe);
  return r;
}
// Verluste mit Aktien: Stand nach dem Beschluss des Bundesverfassungsgerichts vom 17.11.2026 (2 BvL 3/21). Kommt die neue Regel, hier ändern
const AKTIENVERLUST = {text: 'Verluste mit Aktien lassen sich vorerst nur mit Aktiengewinnen verrechnen. Das Bundesverfassungsgericht verlangt dafür bis Ende 2027 eine neue Regel.',
  quelle: ['Stiftung Warentest: Aktienverluste', 'https://www.test.de/Aktienverluste-Verfassungsgericht-kippt-enge-Begrenzung-der-Verlustverrechnung-6364379-0/']};

/* ---------- Aufbau ---------- */
const TF = new Map();  // Teilfreistellung, die jemand für einen Fonds selbst gewählt hat
const TF_WAHL = [[0, '0 % (Renten, Geldmarkt, Rohstoffe)'], [15, '15 % (Mischfonds)'], [30, '30 % (Aktienfonds)'], [60, '60 % (Immobilienfonds)'], [80, '80 % (Immobilien Ausland)']];
const OPT = new WeakMap();
const ICON = '<svg viewBox="0 0 24 24"><circle cx="7.5" cy="7.5" r="2.6"/><circle cx="16.5" cy="16.5" r="2.6"/><path d="M18.5 5.5 5.5 18.5"/></svg>';
let nr = 0;
function freiOptionen() {
  const L = [[1000, 'allein: 1.000 €'], [2000, 'als Paar: 2.000 €'], [0, 'schon verbraucht: 0 €']];
  if (!L.some(([v]) => v === S.frei)) L.push([S.frei, 'noch frei: ' + eur0(S.frei)]);
  return L.map(([v, t]) => `<option value="${v}"${v === S.frei ? ' selected' : ''}>${esc(t)}</option>`).join('');
}
const estOptionen = () => EST.map(v => `<option value="${v}"${v === S.est ? ' selected' : ''}>${v} %${v === 14 ? ' (Eingangssteuersatz)' : v === 42 ? ' (Spitzensteuersatz)' : v === 45 ? ' (Reichensteuer)' : ''}</option>`).join('');
function steuerung(p, o) {
  return `<div class="stxctl">
      <label class="sw stxsw" for="${p}-ki"><span>Kirchensteuer</span><input type="checkbox" role="switch" id="${p}-ki" data-st="kirche"><span class="tr" aria-hidden="true"></span></label>
      <div class="seg stxsatz" role="radiogroup" aria-label="Kirchensteuersatz" id="${p}-satz">
        <input type="radio" name="${p}-satz" id="${p}-s8" value="8" data-st="satz"><label for="${p}-s8">8 %</label>
        <input type="radio" name="${p}-satz" id="${p}-s9" value="9" data-st="satz"><label for="${p}-s9">9 %</label>
      </div>
      <div class="stxsel" id="${p}-fbw"><label for="${p}-fb">Freibetrag pro Jahr</label><select id="${p}-fb" data-st="frei"></select></div>
      <div class="stxsel" id="${p}-estw" hidden><label for="${p}-est">Dein Steuersatz</label><select id="${p}-est" data-st="est">${estOptionen()}</select></div>
      ${o.tfWahl ? `<div class="stxsel"><label for="${p}-tf">Teilfreistellung</label><select id="${p}-tf" data-tf>${TF_WAHL.map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</select></div>` : ''}
    </div>`;
}
function bauen(el) {
  if (el.classList.contains('gebaut')) return;
  if (!el.id) el.id = 'stx' + (++nr);
  const p = el.id, o = OPT.get(el) || {}, felder = el.querySelector(':scope > .stxwahl');
  el.classList.add('stx', 'gebaut');
  el.innerHTML = `<button type="button" class="stxk" id="${p}-k" aria-expanded="false" aria-controls="${p}-b">
      <span class="stxi" aria-hidden="true">${ICON}</span>
      <span class="stxt"><b>Steuerrechner</b><small>Was bleibt dir nach Steuern?</small></span>
      <span class="tr stxtr" aria-hidden="true"></span>
    </button>
    <div class="stxb" id="${p}-b" role="group" aria-labelledby="${p}-k" hidden>
      <div class="stxin">
        <div class="stxl">
          <p class="stxh"><span id="${p}-hl">Nach Steuern bleiben dir</span><b id="${p}-n">–</b><span class="stxhs" id="${p}-hs"></span></p>
          <div class="stxbar" id="${p}-bar" role="img"><i class="sn"></i><i class="sa"></i><i class="ss"></i><i class="sk"></i></div>
          <ul class="stxleg" id="${p}-leg"></ul>
          <p class="stxvor" id="${p}-vor" hidden></p>
        </div>
        <dl class="stxtab" id="${p}-tab"></dl>
      </div>
      ${steuerung(p, o)}
      <p class="stxhin" id="${p}-hin"></p>
    </div>`;
  if (felder) document.getElementById(p + '-b').prepend(felder);
}
const zeile = (k, v, cls = '', sub = '') => `<div${cls ? ` class="${cls}"` : ''}><dt>${esc(k)}${sub ? `<small>${esc(sub)}</small>` : ''}</dt><dd>${esc(v)}</dd></div>`;
function tfSatz(o) {
  if (o.tfKey && TF.has(o.tfKey)) return TF.get(o.tfKey);
  return Math.min(1, Math.max(0, Number(o.teilfrei) || 0));
}
function fuellen(el, anim) {
  const o = OPT.get(el);
  if (!o) return;
  const p = el.id, q = s => document.getElementById(p + s);
  const btn = q('-k'), body = q('-b');
  if (!btn || !body) return;
  if (o.eigen) { eigenes(q, o.eigen, anim); oeffnen(el, AUF.hat(p), anim); return; }
  const r = rechne({...o, teilfrei: tfSatz(o)});
  const was = o.was || 'Ertrag', wann = o.wann ? ' ' + o.wann : '';
  // Kopfzahl
  const hl = q('-hl'), n = q('-n'), hs = q('-hs');
  if (r.steuerfrei) {
    hl.textContent = r.brutto < 0 ? 'Nach Steuern' : 'Steuerfrei';
    zahl(n, r.brutto, anim);
    hs.textContent = o.steuerfrei === true ? `Auf ${eur2(r.brutto)} ${was}${wann} fällt keine Steuer an.` : String(o.steuerfrei);
  } else if (r.privat && r.unterFG) {
    hl.textContent = 'Steuerfrei';
    zahl(n, r.brutto, anim);
    hs.textContent = `Auf ${eur2(r.brutto)} ${was}${wann} fällt keine Steuer an: Der Gewinn liegt unter der Freigrenze von 1.000 € im Jahr.`;
  } else if (!(r.brutto > 0)) {
    hl.textContent = 'Nach Steuern';
    n.textContent = eur2(r.brutto); n.dataset.v = r.brutto;
    hs.textContent = r.brutto < 0 ? 'Ein Verlust wird nicht besteuert. Er lässt sich mit späteren Gewinnen verrechnen.' : 'Ohne Ertrag fällt keine Steuer an.';
  } else {
    hl.textContent = 'Nach Steuern bleiben dir';
    zahl(n, r.netto, anim);
    hs.textContent = r.summe > 0
      ? `von ${eur2(r.brutto)} ${was}${wann}. Du zahlst ${eur2(r.summe)} Steuern, das sind ${pz(r.summe / r.brutto * 100)} davon.`
      : `von ${eur2(r.brutto)} ${was}${wann}. Keine Steuer: Der Betrag liegt unter deinem Freibetrag.`;
  }
  // Balken: was bleibt, Abgeltungsteuer, Soli, Kirchensteuer (feste Farben je Teil)
  const bar = q('-bar'), teile = [r.netto > 0 ? r.netto : 0, r.privat ? r.est : r.kap, r.soli, r.kist];
  bar.querySelectorAll('i').forEach((i, k) => { i.style.flexGrow = String(teile[k]); i.hidden = !(teile[k] > 0); });
  bar.setAttribute('aria-label', r.summe > 0
    ? (r.privat ? `Von ${eur2(r.brutto)} bleiben ${eur2(r.netto)}. Steuern: Einkommensteuer ${eur2(r.est)}${r.kist ? ', Kirchensteuer ' + eur2(r.kist) : ''}.`
      : `Von ${eur2(r.brutto)} bleiben ${eur2(r.netto)}. Steuern: Abgeltungsteuer ${eur2(r.kap)}, Soli ${eur2(r.soli)}${r.kist ? ', Kirchensteuer ' + eur2(r.kist) : ''}.`)
    : `${eur2(Math.max(0, r.netto))} ohne Steuern.`);
  bar.hidden = !(r.brutto > 0);
  const leg = [['sn', 'Bleibt dir', r.netto], ['sa', r.privat ? 'Einkommensteuer' : 'Abgeltungsteuer', r.privat ? r.est : r.kap], ['ss', 'Soli', r.soli], ['sk', 'Kirchensteuer', r.kist]].filter(([, , v], i) => i === 0 || v > 0);
  q('-leg').innerHTML = r.brutto > 0 ? leg.map(([c, t, v]) => `<li><i class="${c}" aria-hidden="true"></i>${esc(t)} <b>${esc(eur2(v))}</b></li>`).join('') : '';
  q('-leg').hidden = !(r.brutto > 0);
  // Aufstellung
  let tab = zeile(was + ' vor Steuern', eur2(r.brutto));
  if (r.steuerfrei) tab += zeile('Steuern', '0,00' + NB + '€', 'sum');
  else if (r.privat && r.brutto > 0) {
    if (r.unterFG) {
      tab += zeile('Freigrenze 1.000 € im Jahr', 'nicht erreicht', 'ab', 'Darunter bleibt der Gewinn steuerfrei, gezählt werden alle privaten Verkäufe im Jahr');
      tab += zeile('Steuern', '0,00' + NB + '€', 'aus');
    } else {
      tab += zeile('Freigrenze 1.000 € im Jahr', 'überschritten', 'aus', 'Ab 1.000 € ist der ganze Gewinn zu versteuern, nicht nur der Teil darüber');
      tab += zeile('Zu versteuern', eur2(r.basis), 'sum');
      tab += zeile(`Einkommensteuer ${S.est} %`, minus(r.est), 'st sa', 'Dein persönlicher Steuersatz, geht an Bund, Länder und Gemeinden');
      tab += zeile('Solidaritätszuschlag', 'nicht eingerechnet', 'aus', 'Auf die Einkommensteuer erst bei hohem Einkommen: 2026 ab 20.350 € Einkommensteuer im Jahr (allein)');
      tab += S.kirche ? zeile(`Kirchensteuer ${S.satz} %`, minus(r.kist), 'st sk', 'auf die Einkommensteuer, geht an deine Kirche') : zeile('Kirchensteuer', 'ausgeschaltet', 'aus');
    }
  } else if (r.brutto > 0) {
    if (r.tf > 0) tab += zeile(`Teilfreistellung ${nf0.format(r.tfSatz * 100)} %`, minus(r.tf), 'ab', 'Dieser Teil ist bei Fonds steuerfrei');
    if (r.freiMax > 0) tab += zeile('Freibetrag', minus(r.frei), 'ab', ((r.jahre || o.freiJahre) > 1 ? `${eur0(S.frei)} pro Jahr, ${nf1.format(r.jahre || o.freiJahre)} Jahre` : `${eur0(S.frei)} pro Jahr`) + (r.frei < r.freiMax ? `, davon ${eur2(r.freiMax - r.frei)} noch frei` : ''));
    tab += zeile('Zu versteuern', eur2(r.basis), 'sum');
    if (r.basis > 0) {
      tab += zeile(`Abgeltungsteuer ${pz(100 / (4 + r.k))}`, minus(r.kap), 'st sa', 'Einkommensteuer auf Kapitalerträge, geht an Bund, Länder und Gemeinden');
      tab += zeile('Solidaritätszuschlag 5,5 %', minus(r.soli), 'st ss', 'Zuschlag auf die Abgeltungsteuer, geht an den Bund');
      tab += S.kirche ? zeile(`Kirchensteuer ${S.satz} %`, minus(r.kist), 'st sk', 'auf die Abgeltungsteuer, geht an deine Kirche') : zeile('Kirchensteuer', 'ausgeschaltet', 'aus');
    } else tab += zeile('Steuern', '0,00' + NB + '€', 'aus', 'alles im Freibetrag');
  }
  tab += zeile('Nach Steuern', eur2(r.netto), 'end');
  q('-tab').innerHTML = tab;
  schalter(q, !o.privat, !!o.privat);
  const tf = q('-tf');
  if (tf) tf.value = String(Math.round(tfSatz(o) * 100));
  const hin = [];
  if (r.privat && !r.steuerfrei) hin.push('Verkaufst du innerhalb eines Jahres, ist der Gewinn ein privates Veräußerungsgeschäft (§ 23 EStG): Er wird mit deinem persönlichen Steuersatz besteuert, wenn alle solchen Gewinne im Jahr zusammen 1.000 € oder mehr erreichen. Nach mehr als einem Jahr ist er steuerfrei. Vereinfacht gerechnet.');
  if (S.kirche && r.kap > 0) hin.push(`Mit Kirchensteuer sinkt die Abgeltungsteuer auf ${pz(100 / (4 + r.k))}, weil die Kirchensteuer abziehbar ist. ${S.satz === 9 ? '8 % gelten in Bayern und Baden-Württemberg.' : '8 % gelten in Bayern und Baden-Württemberg, sonst 9 %.'}`);
  if (o.hinweis) hin.push(String(o.hinweis));
  q('-hin').textContent = hin.join(' ');
  q('-hin').hidden = !hin.length;
  oeffnen(el, AUF.hat(p), anim);
}
// Kirchensteuer, dazu je nach Rechnung der Freibetrag (frei) oder der eigene Steuersatz (est)
function schalter(q, frei, est) {
  const satz = q('-satz'), fb = q('-fb'), es = q('-est');
  q('-ki').checked = S.kirche;
  satz.hidden = !S.kirche;
  for (const i of satz.querySelectorAll('input')) i.checked = +i.value === S.satz;
  if (document.activeElement !== fb) fb.innerHTML = freiOptionen();
  q('-fbw').hidden = !frei;
  q('-estw').hidden = !est;
  if (document.activeElement !== es) es.value = String(S.est);
}
// Fertige Aufstellung aus einem Bereich, der selbst rechnet. Nur was sich geändert hat, wird neu geschrieben: So läuft die Bewegung beim Öffnen zu Ende
function eigenes(q, e, anim) {
  const f = e.format || eur2, bar = q('-bar'), T = e.teile.filter(t => t[2] > 0), vor = q('-vor'), hin = q('-hin'), setze = (n, html) => { if (n._html !== html) n.innerHTML = n._html = html; };
  q('-hl').textContent = e.kopf;
  zahl(q('-n'), e.zahl, anim, f);
  q('-hs').textContent = e.text;
  for (const i of bar.children) { const t = T.find(t => i.classList.contains(t[0])); i.style.flexGrow = String(t ? t[2] : 0); i.hidden = !t; }
  bar.setAttribute('aria-label', T.map(([, n, v]) => `${n} ${f(v)}`).join(', ') + '.');
  setze(q('-leg'), T.map(([c, n, v]) => `<li><i class="${c}" aria-hidden="true"></i>${esc(n)} <b>${esc(f(v))}</b></li>`).join(''));
  bar.hidden = q('-leg').hidden = !T.length;
  vor.hidden = !e.vorteil;
  setze(vor, e.vorteil ? `<b>${esc(e.vorteil.kopf)}</b> ${esc(e.vorteil.text)}` : '');
  setze(q('-tab'), e.tab.map(z => zeile(...z)).join(''));
  schalter(q, e.frei, false);
  q('-ki').closest('.stxctl').hidden = !e.kirche && !e.frei;
  hin.textContent = e.hin || '';
  hin.hidden = !e.hin;
}
// Kopfzahl zählt sanft zum neuen Wert
function zahl(n, v, anim, text = eur2) {
  const alt = Number(n.dataset.v);
  n.dataset.v = v;
  cancelAnimationFrame(n._r);
  if (!anim || !bewegung() || !isFinite(alt) || alt === v || n.closest('[hidden]')) { n.textContent = text(v); return; }
  const t0 = performance.now(), d = Math.abs(v - alt) > Math.abs(v) * 0.6 ? 700 : 320;
  const schritt = t => { const k = Math.min(1, (t - t0) / d), f = 1 - Math.pow(1 - k, 3); n.textContent = text(k < 1 ? c2(alt + (v - alt) * f) : v); if (k < 1) n._r = requestAnimationFrame(schritt); };
  n._r = requestAnimationFrame(schritt);
}
function oeffnen(el, auf, anim) {
  const btn = document.getElementById(el.id + '-k'), body = document.getElementById(el.id + '-b');
  btn.setAttribute('aria-expanded', String(auf));
  btn.querySelector('small').textContent = auf ? 'Ausblenden' : 'Was bleibt dir nach Steuern?';
  klappen(el, body, auf, anim, {dabei() {
    body.querySelectorAll('.stxtab > div').forEach((z, i) => z.animate([{opacity: 0, transform: 'translate3d(0,8px,0)'}, {opacity: 1, transform: 'none'}], {duration: 380, delay: 140 + i * 40, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards'}));
    body.querySelector('.stxbar')?.animate([{transform: 'scaleX(0)'}, {transform: 'scaleX(1)'}], {duration: 700, delay: 120, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards'});
    const n = document.getElementById(el.id + '-n'), v = Number(n.dataset.v);
    if (isFinite(v) && v > 0) { n.dataset.v = 0; zahl(n, v, true, OPT.get(el)?.eigen?.format); }
  }});
}
// Kasten auf- und zuklappen, auch beim Inflationsrechner (inflation.js). inhalt() füllt beim Öffnen, was die Breite braucht; dabei() bewegt den Inhalt mit
function klappen(el, body, auf, anim, {inhalt, dabei} = {}) {
  el.classList.toggle('auf', auf);
  if (body._a) {
    if (body._dir === auf) return;  // läuft schon in diese Richtung
    body._a.cancel();
  }
  if (body.hidden === !auf) return;
  if (!anim || !bewegung() || !sichtbar(el)) { body.hidden = !auf; if (auf) inhalt?.(); return; }
  body._dir = auf;
  if (auf) {
    body.hidden = false;
    inhalt?.();
    const h = body.offsetHeight;
    body.style.overflow = 'clip';
    const a = body._a = body.animate([
      {height: '0px', opacity: 0, transform: 'perspective(1200px) translate3d(0,-10px,-40px) rotateX(-14deg)'},
      {height: h + 'px', opacity: 1, transform: 'perspective(1200px) translate3d(0,0,0) rotateX(0deg)'}], {duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)'});
    a.onfinish = a.oncancel = () => { body.style.overflow = ''; body._a = null; };
    dabei?.();
    setTimeout(() => { const r = body.getBoundingClientRect(); if (r.bottom > innerHeight && r.top > 80) body.scrollIntoView({block: 'nearest', behavior: 'smooth'}); }, 540);
  } else {
    const h = body.offsetHeight;
    body.style.overflow = 'clip';
    const a = body._a = body.animate([
      {height: h + 'px', opacity: 1, transform: 'perspective(1200px) rotateX(0deg)'},
      {height: '0px', opacity: 0, transform: 'perspective(1200px) translate3d(0,-6px,-30px) rotateX(-10deg)'}], {duration: 280, easing: 'cubic-bezier(.4,0,.6,1)'});
    a.onfinish = () => { body.hidden = true; body.style.overflow = ''; body._a = null; };
    a.oncancel = () => { body.style.overflow = ''; body._a = null; };
  }
}
// Ändert sich etwas über dem, was gerade bedient wird, bleibt es an seinem Platz im Bild. Chrome und Firefox machen das von selbst, Safari nicht
function halten(el, tun) {
  if (!el || CSS.supports('overflow-anchor', 'auto')) { tun(); return; }
  const y = el.getBoundingClientRect().top;
  tun();
  const d = el.getBoundingClientRect().top - y;
  if (d) scrollBy({top: d, behavior: 'instant'});
}
function alleFuellen(quelle) {
  for (const el of document.querySelectorAll('.stx.gebaut')) fuellen(el, el === quelle);
  einstellungenFuellen();
}
function zeige(el, o) {
  if (typeof el === 'string') el = document.getElementById(el);
  if (!el) return;
  if (!o) { el.hidden = true; return; }
  OPT.set(el, {...o});
  el.hidden = false;
  const neu = !el.classList.contains('gebaut');
  bauen(el);
  fuellen(el, !neu);
}
const markup = (id, o) => `<div class="stx" id="${esc(id)}" data-stx="${esc(JSON.stringify(o))}"></div>`;
// HTML-Rechner erst aufbauen, wenn sie zu sehen sind (z. B. eine aufgeklappte Zeile)
const sichtbar = el => el.checkVisibility ? el.checkVisibility() : el.offsetParent !== null;
let mRaf = 0;
function aufbauenWoSichtbar() {
  mRaf = 0;
  AUF.pruefen();
  for (const el of document.querySelectorAll('.stx[data-stx]:not(.gebaut)')) {
    if (!sichtbar(el)) continue;
    let o;
    try { o = JSON.parse(el.dataset.stx); } catch { continue; }
    if (!o || typeof o !== 'object') continue;
    OPT.set(el, o);
    bauen(el);
    fuellen(el, false);
  }
}
new MutationObserver(() => { if (!mRaf) mRaf = requestAnimationFrame(aufbauenWoSichtbar); })
  .observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['hidden']});

/* ---------- Einstellungen-Fenster ---------- */
function einstellungenFuellen() {
  const box = document.getElementById('esteuer');
  if (!box) return;
  if (!box.firstChild) {
    box.innerHTML = `<div class="grp">
      <div class="trow"><label class="sw" for="es-ki">Kirchensteuer<input type="checkbox" role="switch" id="es-ki" data-st="kirche"><span class="tr" aria-hidden="true"></span></label></div>
      <div class="trow" id="es-satzrow"><span id="es-sl">Kirchensteuersatz</span><div class="seg" role="radiogroup" aria-labelledby="es-sl">
        <input type="radio" name="es-satz" id="es-s8" value="8" data-st="satz"><label for="es-s8">8 %</label>
        <input type="radio" name="es-satz" id="es-s9" value="9" data-st="satz"><label for="es-s9">9 %</label></div></div>
      <div class="trow"><label for="es-fb" id="es-fbl">Freibetrag pro Jahr</label><div class="unit stxunit"><input type="text" id="es-fb" inputmode="numeric" autocomplete="off" data-st="freitext" aria-describedby="es-fbh"><span>€</span></div></div>
      <div class="trow"><label for="es-est">Persönlicher Steuersatz</label><select id="es-est" data-st="est" aria-describedby="es-esth">${estOptionen()}</select></div>
    </div>
    <p class="hint" id="es-fbh">Sparerpauschbetrag: 1.000 € pro Person, 2.000 € für Ehepaare. Nutzt du ihn schon bei einer anderen Bank, trag den Rest ein. Kirchensteuer: 8 % in Bayern und Baden-Württemberg, sonst 9 %.</p>
    <p class="hint" id="es-esth">Der persönliche Steuersatz gilt für Gewinne aus Gold, Silber & Co., die du innerhalb eines Jahres verkaufst. Gemeint ist der Satz auf zusätzliches Einkommen (Grenzsteuersatz).</p>`;
  }
  document.getElementById('es-ki').checked = S.kirche;
  // Ohne Kirchensteuer bleibt die Satz-Zeile stehen und ist nur gesperrt: so springt das Fenster beim Umschalten nicht.
  document.getElementById('es-satzrow').classList.toggle('aus', !S.kirche);
  for (const i of box.querySelectorAll('input[data-st=satz]')) { i.checked = +i.value === S.satz; i.disabled = !S.kirche; }
  const fb = document.getElementById('es-fb');
  if (document.activeElement !== fb) fb.value = nf0.format(S.frei);
  const es = document.getElementById('es-est');
  if (es && document.activeElement !== es) es.value = String(S.est);
}

/* ---------- Bedienung ---------- */
const panelVon = t => t.closest?.('.stx.gebaut') || null;
document.addEventListener('click', e => {
  const b = e.target.closest?.('.stxk');
  if (!b) return;
  const el = panelVon(b);
  if (!el) return;
  if (bewegung()) b.querySelector('.stxi')?.animate([{transform: 'rotateY(0deg) scale(1)'}, {transform: 'rotateY(180deg) scale(1.12)'}, {transform: 'rotateY(360deg) scale(1)'}], {duration: 620, easing: 'cubic-bezier(.3,.7,.2,1)'});
  halten(b, () => AUF.stelle(el.id, !AUF.hat(el.id), true));
});
document.addEventListener('change', e => {
  const t = e.target, st = t.dataset?.st, el = panelVon(t);
  const o = {panel: el, fest: el && t.closest('.stxctl')};
  if (st === 'kirche') setzen({kirche: t.checked}, o);
  else if (st === 'satz' && t.checked) setzen({satz: +t.value}, o);
  else if (st === 'frei') setzen({frei: +t.value}, o);
  else if (st === 'est') setzen({est: +t.value}, o);
  else if (st === 'freitext') { const v = geld(t.value); if (v >= 0 && v <= 1e6) setzen({frei: Math.round(v)}); t.value = nf0.format(S.frei); }
  else if ('tf' in (t.dataset || {}) && el) {
    const o = OPT.get(el), v = Math.min(80, Math.max(0, +t.value || 0)) / 100;
    if (o?.tfKey) TF.set(o.tfKey, v); else if (o) o.teilfrei = v;
    halten(t.closest('.stxctl'), () => {
      for (const x of document.querySelectorAll('.stx.gebaut')) if (x === el || (o?.tfKey && OPT.get(x)?.tfKey === o.tfKey)) fuellen(x, x === el);
      document.dispatchEvent(new CustomEvent('anlage-teilfrei'));
    });
  }
});
let tippT = 0;
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset?.st !== 'freitext') return;
  clearTimeout(tippT);
  tippT = setTimeout(() => { const v = geld(t.value); if (v >= 0 && v <= 1e6) setzen({frei: Math.round(v)}); }, 350);
});

// Alles zurücksetzen (Rädchen in der Seitenleiste): Kästen zu, Werte wie am Anfang. „Rückgängig“ bringt die Werte wieder, aufgeklappt wird nichts
(window.anlageStaende ||= []).push({stand: () => [{...S}, [...TF]], setzen(x) {
  AUF.alleZu();
  TF.clear();
  for (const [k, v] of x?.[1] || []) TF.set(k, v);
  if (!setzen(x?.[0] || STD, {quelle: 'reset'})) alleFuellen();
}});
window.anlageSteuer = {AKTIENVERLUST, STD, EST, FREIGRENZE, zustand, setzen, rechne, offen: AUF.hat, alleZu: AUF.alleZu, teilfrei: tfSatz, zeige, markup, klappStand, klappen, halten, zaehlen: zahl, bewegung, sichtbar};
einstellungenFuellen();
})();
