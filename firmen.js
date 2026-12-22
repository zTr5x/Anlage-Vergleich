/* Anlage-Vergleich: Firmenlogos. Eine Tabelle für Top Movers, Aktienanleihen, Anleihen, Fonds-Positionen und „Meine Anlagen“.
   Aufgenommen sind nur geprüfte, frei nutzbare Logos (Quellen: docs/logos-quellen.md) und die Bank-Logos, die es auf der Seite schon gibt.
   Wer hier fehlt, bekommt weiter seine Buchstaben. */
(() => {
'use strict';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const D = () => window.anlage || (window.anlage = {});

// Datei in logos/ (ohne „fa-“, mit „=“ davor eine schon vorhandene Datei) | ISIN der Aktien | Namen
const TABELLE = `
3m|US88579Y1010|3M
abbvie|US00287Y1091|AbbVie
accenture|IE00B4BNMY34|Accenture
adidas|DE000A1EWWW0|Adidas
adobe|US00724F1012|Adobe, Adobe Systems
adp|US0530151036|Automatic Data Processing, ADP
adyen|NL0012969182 US00783V1044|Adyen
airbus|NL0000235190|Airbus
akamai|US00971T1016|Akamai
allianz|DE0008404005|Allianz
alphabet|US02079K1079 US02079K3059|Alphabet
amazon|US0231351067|Amazon
amd|US0079031078|Advanced Micro Devices, AMD
ameriprise|US03076C1062|Ameriprise Financial
amex|US0258161092|American Express
apple|US0378331005|Apple
arm|US0420682058|Arm
asml|NL0010273215|ASML
atlassian|GB00BZ09BD16|Atlassian
att|US00206R1023|AT&T
autodesk|US0527691069|Autodesk
autozone|US0533321024|AutoZone
axa|FR0000120628|AXA
bayer|DE000BAY0017|Bayer
bbva|ES0113211835|BBVA, Banco Bilbao Vizcaya Argentaria
bechtle|DE0005158703|Bechtle
bestbuy|US0865161014|Best Buy
blackrock|US09247X1019|BlackRock
bmw|DE0005190003 DE0005190037|BMW, Bayerische Motoren Werke
bnp|FR0000131104|BNP Paribas
boeing|US0970231058|Boeing
bofa|US0605051046|Bank of America
brenntag|DE000A1DAHH0 US1071801013|Brenntag
broadcom|US11135F1012|Broadcom
capitalone|US14040H1059|Capital One, Capital One Financial
cardinalhealth|US14149Y1082|Cardinal Health
charter|US16117M3051|Charter Communications
chevron|US1667641005|Chevron
cisco|US17275R1023|Cisco, Cisco Systems
citi|US1729674242|Citigroup
cme|US12572Q1058|CME
cocacola|US1912161007|Coca-Cola
coinbase|US19260Q1076|Coinbase, Coinbase Global
colgate|US1941621039|Colgate-Palmolive
comcast||Comcast
costco|US22160K1051|Costco, Costco Wholesale
cvs|US1266501006|CVS, CVS Health
db||Deutsche Bahn
delta|US2473617023|Delta Air Lines
dhl|DE0005552004|DHL, Deutsche Post, Deutsche Post DHL
disney|US2546871060|Walt Disney, Disney
dominos|US25754A2015|Domino's Pizza
dupont|US2635341090|DuPont de Nemours, DuPont
ebay|US2786421030|eBay
eon|DE000ENAG999|E.ON
equinix|US29444U5020|Equinix
expedia|US30212P3038|Expedia
fedex|US31428X1063|FedEx
ferrari|NL0011585146|Ferrari
fiserv|US3377381088|Fiserv
ford|US3453708600|Ford, Ford Motor
fortinet|US34959E1091|Fortinet
fox|US35137L1052 US35137L2043|Fox
freenet|DE000A0Z2ZZ5|freenet
generalmills||General Mills
gm|US37045V1008|General Motors
goldman|US38141G1040|Goldman Sachs
hasbro|US4180561072|Hasbro
hilton|US43300A2033|Hilton, Hilton Worldwide
homedepot|US4370761029|Home Depot
hp|US40434L1052 US4282361033|HP
ibm|US4592001014|IBM, International Business Machines
intel|US4581401001|Intel
intuit|US4612021034|Intuit
ionos|DE000A3E00M1|IONOS
jpmorgan|US46625H1005|JPMorgan Chase, J.P. Morgan Chase
lilly|US5324571083|Eli Lilly
lockheed|US5398301094|Lockheed Martin
lowes|US5486611073|Lowe's
lufthansa|DE0008232125|Lufthansa, Deutsche Lufthansa
marriott|US5719032022|Marriott, Marriott International
mastercard|US57636Q1040|Mastercard
mcdonalds|US5801351017|McDonald's
merckus|US58933Y1055|Merck & Co.
meta|US30303M1027|Meta Platforms
metlife|US59156R1086|MetLife
micron|US5951121038|Micron
microsoft|US5949181045|Microsoft
mondelez|US6092071058|Mondelez, Mondelez International
mtbank|US55261F1049|M&T Bank
nasdaq|US6311031081|Nasdaq
nestle|CH0038863350 US6410694060|Nestlé
netapp|US64120L1044|NetApp
netflix|US64110L1061|Netflix
nextera|US3025711041|NextEra Energy
nike|US6541061031|Nike
nokia|FI0009000681|Nokia
nvidia|US67066G1040|Nvidia
nxp|NL0009538784|NXP Semiconductors
oebb||ÖBB, ÖBB-Infrastruktur, Österreichische Bundesbahnen
oracle|US68389X1054|Oracle
orange|FR0000133308|Orange
palantir|US69608A1088|Palantir
paloalto|US6974351057|Palo Alto Networks
paychex|US7043261079|Paychex
paypal|US70450Y1038|PayPal
pg|US7427181091|Procter & Gamble
progressive|US7433151039|Progressive
qualcomm|US7475251036|Qualcomm
rockwell|US7739031091|Rockwell Automation
rtl|LU0061462528|RTL
salesforce|US79466L3024|Salesforce
sandisk|US80004C2008|SanDisk
santander|ES0113900J37|Banco Santander, Santander
sap|DE0007164600|SAP
sartorius|DE0007165607 DE0007165631|Sartorius
schneider|FR0000121972|Schneider Electric
schwab|US8085131055|Charles Schwab
seagate|IE00BKVD2N49|Seagate
servicenow|US81762P1021|ServiceNow
shopify|CA82509L1076 US82509L1070|Shopify
siemens|DE0007236101|Siemens
sncf||SNCF, SNCF Réseau
softbank|JP3436100006|SoftBank
springernature|DE000SPG1003|Springer Nature
stellantis|NL00150001Q9|Stellantis, PSA (Stellantis)
stmicro|NL0000226223|STMicroelectronics
taketwo|US8740541094|Take-Two Interactive, Take-Two Interactive Software
target|US87612E1064|Target
teamviewer|DE000A2YN900|TeamViewer
telefonica|ES0178430E18|Telefónica
telekom|DE0005557508|Deutsche Telekom, Telekom
tesla|US88160R1014|Tesla, Tesla Motors
ti|US8825081040|Texas Instruments
toyota|JP3633400001|Toyota, Toyota Motor
trimble|US8962391004 US8962391186 US896239AB68|Trimble
tui|DE000TUAG000 DE000TUAG505|TUI
uber|US90353T1007|Uber
verisign|US92343E1029|VeriSign
visa|US92826C8394|Visa
walmart|US9311421039|Walmart, Wal-Mart Stores
wellsfargo|US9497461015|Wells Fargo
weltbank||Weltbank, IDA (Weltbankgruppe)
westerndigital|US9581021055|Western Digital
workday|US98138H1014|Workday
zalando|DE000ZAL1111|Zalando
=commerzbank|DE000CBK1001|Commerzbank
=deutsche-bank|DE0005140008|Deutsche Bank
=dkb-bank||DKB, Deutsche Kreditbank
=grenke|DE000A161N30|Grenke
=hypovereinsbank||HypoVereinsbank
=ikb||IKB, IKB Deutsche Industriebank
=ing|NL0011821202|ING, ING Bank
=klarna||Klarna
=kvg-amundi|FR0004125920|Amundi
=kvg-dws|DE000DWS1007|DWS
=kvg-franklin|US3546131018|Franklin Resources
=kvg-hsbc|GB0005405286|HSBC
=kvg-invesco|BMG491BT1088|Invesco
=kvg-morgan-stanley|US6174464486|Morgan Stanley
=kvg-nordea|FI4000297767|Nordea, Nordea Bank
=kvg-ubs|CH0244767585|UBS
`;

/* ---------- Namen vergleichen ---------- */
// Rechtsformen und Füllwörter zählen nicht: „SAP SE“, „Sap“ und „SAP AG“ sind dieselbe Firma
const WEG = new Set('ag se sa nv plc inc corp corporation company co kgaa ltd limited spa ab asa oyj group groep gruppe holding holdings hldgs the and und technology technologies'.split(' '));
// Zusätze zur Aktiengattung am Ende: „REGISTERED SHARES DL -,01“, „Class A“, „VZ O.N.“
const GATTUNG = / (registered|inhaber|namens|vinkulierte|bearer|ordinary|participating|acciones|actions|aktien|aand|class|cl|reg|vz|st|dl|eo|on|adr|ads)\b.*$/;
function norm(name) {
  let s = String(name ?? '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\.com\b/g, '').replace(/[.'’`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  // zwei verschiedene Firmen: Merck & Co. aus den USA und die Merck KGaA aus Darmstadt
  if (/^merck\b/.test(s)) return /\bco\b/.test(s) && !/\bkgaa\b/.test(s) ? 'merckus' : 'merckde';
  const w = s.replace(GATTUNG, '').split(' ').filter(x => x && !WEG.has(x));
  if (w.length > 1 && /^[abc]$/.test(w[w.length - 1])) w.pop();  // „Nike B“, „Alphabet C“
  return w.join('');
}
const NACH_ISIN = new Map(), NACH_NAME = new Map();
for (const z of TABELLE.trim().split('\n')) {
  const [d, isins, namen] = z.split('|');
  const e = {datei: d[0] === '=' ? d.slice(1) : 'fa-' + d, land: new Set()};
  for (const i of isins.split(' ')) if (i) { NACH_ISIN.set(i, e.datei); e.land.add(i.slice(0, 2)); }
  for (const n of namen.split(',')) NACH_NAME.set(norm(n), e);
}
// Die ISIN der Aktie geht vor. Ist sie unbekannt, zählt der Name nur, wenn das Land zu den bekannten ISINs passt.
function finde(o) {
  const isin = typeof o?.isin === 'string' ? o.isin.toUpperCase() : '';
  if (NACH_ISIN.has(isin)) return NACH_ISIN.get(isin);
  const e = NACH_NAME.get(norm(o?.name));
  return e && (!isin || !e.land.size || e.land.has(isin.slice(0, 2))) ? e.datei : '';
}

/* ---------- Zeichen ---------- */
const farbe = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.codePointAt(0)) % 360; return h; };
function buchstaben(name) {
  const w = String(name ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^A-Za-z0-9]+/).filter(Boolean);
  const k = w.filter(x => !WEG.has(x.toLowerCase())), t = k.length ? k : w;
  return ((t.length > 1 ? t[0][0] + t[1][0] : (t[0] || '?').slice(0, 2)) || '?').toUpperCase();
}
// Logo als HTML oder '' (dann zeigt der Bereich seine eigenen Buchstaben)
function firma(o, cls) {
  const d = finde(o);
  return d ? `<span class="logo ${esc(cls)}"><img src="logos/${esc(d)}.webp" alt="" loading="lazy" decoding="async"></span>` : '';
}
// Logo oder Buchstaben, für Listen ohne eigene Buchstaben
const firmaZeichen = (o, cls) => firma(o, cls) || `<span class="logo mono ${esc(cls)}" style="--h:${farbe(o?.name)}" aria-hidden="true">${esc(buchstaben(o?.name))}</span>`;

Object.assign(D(), {firma, firmaZeichen});
})();
