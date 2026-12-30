/* Anlage-Vergleich: Firmenlogos. Eine Tabelle für Top Movers, Aktienanleihen, Anleihen, Fonds-Positionen und Versicherer.
   Aufgenommen sind nur geprüfte, frei nutzbare Logos (Quellen: docs/logos-quellen.md) und die Bank-Logos, die es auf der Seite schon gibt.
   Wer hier fehlt, bekommt weiter seine Buchstaben. */
(() => {
'use strict';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const D = () => window.anlage || (window.anlage = {});

// Kürzel | ISIN der Aktien | Namen. Die Bilder stehen zu je sechs in einer Datei: unter „# 7“ die aus logos/firmen-7.css, denn ein Artifact darf höchstens 512 Dateien haben.
// Mit „=“ davor ist es der Name einer eigenen Datei in logos/.
const TABELLE = `
=commerzbank|DE000CBK1001|Commerzbank
=deutsche-bank|DE0005140008|Deutsche Bank
=dkb-bank||DKB, Deutsche Kreditbank
=grenke|DE000A161N30|Grenke
=hypovereinsbank||HypoVereinsbank
=ikb||IKB, IKB Deutsche Industriebank
=ing|NL0011821202|ING, ING Bank, ING Belgium, ING-DiBa, ING Bk
=klarna||Klarna
=kvg-amundi|FR0004125920|Amundi
=kvg-dws|DE000DWS1007|DWS
=kvg-franklin|US3546131018|Franklin Resources
=kvg-hsbc|GB0005405286|HSBC, Hongkong and Shanghai Banking
=kvg-invesco|BMG491BT1088|Invesco
=kvg-morgan-stanley|US6174464486|Morgan Stanley, Morgan Stanley Bank National Association
=kvg-nordea|FI4000297767|Nordea, Nordea Bank, Nordea Mortgage Bank
=kvg-ubs|CH0244767585|UBS, UBS Switzerland
# 1
microsoft|US5949181045|Microsoft
nvidia|US67066G1040|Nvidia
alphabet|US02079K1079 US02079K3059|Alphabet
amazon|US0231351067|Amazon
apple|US0378331005|Apple
tsmc|TW0002330008 US8740391003|TSMC, Taiwan Semiconductor Manufacturing, Taiwan Semiconductor
# 2
broadcom|US11135F1012|Broadcom
meta|US30303M1027|Meta Platforms, Meta
asml|NL0010273215|ASML
lilly|US5324571083|Eli Lilly
tesla|US88160R1014|Tesla, Tesla Motors
allianz|DE0008404005|Allianz
# 3
sap|DE0007164600|SAP
samsungelectronics|KR7005930003|Samsung Electronics, Samsung Electronics Pfd
siemens|DE0007236101|Siemens
amd|US0079031078|Advanced Micro Devices, AMD
micron|US5951121038|Micron
jpmorgan|US46625H1005|JPMorgan Chase, J.P. Morgan Chase, JPMorgan
# 4
deutscheboerse|DE0005810055|Deutsche Börse, Deutsche Börse Commodities
infineon|DE0006231004|Infineon, Infineon Technologies
siemensenergy||Siemens Energy
munichre|DE0008430026|Munich Re, Münchener Rück, Münchener Rückversicherungs-Gesellschaft, Munchener Ruckversicherungs-Gesellschaft, Munich Reinsurance
bayer|DE000BAY0017|Bayer
telekom|DE0005557508|Deutsche Telekom, Telekom
# 5
airbus|NL0000235190|Airbus
vonovia|DE000A1ML7J1|Vonovia
eon|DE000ENAG999|E.ON
dhl|DE0005552004|DHL, Deutsche Post, Deutsche Post DHL
vw|DE0007664005 DE0007664039|Volkswagen, VW, Volkswagen International Finance, Volkswagen Financial Services, VW Financial Services, VW Leasing, Volkswagen Leasing
bmw|DE0005190003 DE0005190037|BMW, Bayerische Motoren Werke
# 6
rwe|DE0007037129|RWE
adidas|DE000A1EWWW0|Adidas
basf|DE000BASF111|BASF
daimlertruck|DE000DTR0CK8|Daimler Truck
fresenius|DE0005785604|Fresenius
gea|DE0006602006|GEA
# 7
hannoverrueck|DE0008402215|Hannover Rück, Hannover Re
henkel|DE0006048408 DE0006048432|Henkel
mercedes|DE0007100000|Mercedes-Benz, Mercedes-Benz Group, Daimler, Mercedes-Benz International
merckde|DE0006599905|Merck KGaA
continental|DE0005439004|Continental
mtuaeroengines|DE000A0D9PT0|MTU Aero Engines
# 8
porschese|DE000PAH0038|Porsche SE, Porsche Automobil Holding SE
siemenshealthineers|DE000SHL1006|Siemens Healthineers
symrise|DE000SYM9999|Symrise
beiersdorf|DE0005200000|Beiersdorf
brenntag|DE000A1DAHH0 US1071801013|Brenntag
freseniusmedicalcare|DE0005785802|Fresenius Medical Care
# 9
heidelbergmaterials|DE0006047004|Heidelberg Materials, HeidelbergCement
qiagen|NL0000240000|Qiagen
rheinmetall|DE0007030009|Rheinmetall
scout24|DE000A12DM80|Scout24
zalando|DE000ZAL1111|Zalando
nestle|CH0038863350 US6410694060|Nestlé
# 10
goldman|US38141G1040|Goldman Sachs, Goldman Sachs International Bank, Goldman Sachs International
linde|IE000S9YS762|Linde
toyota|JP3633400001|Toyota, Toyota Motor
rabobank||Rabobank, Cooperatieve Rabobank
lufthansa|DE0008232125|Lufthansa, Deutsche Lufthansa
anheuserbuschinbev|BE0974293251|AB InBev, Anheuser-Busch InBev
# 11
evonikindustries|DE000EVNK013|Evonik, Evonik Industries
omv|AT0000743059|OMV
veolia|FR0000124141|Veolia, Veolia Environnement
edf|FR0010242511|EDF, Électricité de France
engie|FR0010208488|Engie
eni|IT0003132476|Eni
# 12
nordlb||Nord/LB, Norddeutsche Landesbank, Norddeutsche Landesbank Girozentrale
tennet||TenneT, TenneT Holding, TenneT Netherlands
aarealbank|DE0005408116|Aareal Bank
bayernlb||BayernLB, Bayerische Landesbank
dzbank||DZ Bank, DZ Bank AG Deutsche Zentral-Genossenschaftsbank
hamburgcommercialbank||Hamburg Commercial Bank
# 13
lbbw||LBBW, Landesbank Baden-Württemberg, Landesbank Baden-Wurttemberg
orange|FR0000133308|Orange
rci||RCI Banque
telefonica|ES0178430E18|Telefónica, Telefonica Europe
ucb|BE0003739530|UCB
enbw|DE0005220008|EnBW, EnBW Energie Baden-Württemberg, EnBW Energie Baden-Wurttemberg
# 14
helaba||Helaba, Landesbank Hessen-Thüringen, Landesbank Hessen-Thüringen Girozentrale, Lbk Hess-Thur Giro
lanxess|DE0005470405|Lanxess
metro||Metro
muenchenerhyp||Münchener Hyp, Münchener Hypothekenbank
novobanco||Novo Banco
sixt|DE0007231326 DE0007231334|Sixt
# 15
stellantis|NL00150001Q9|Stellantis, PSA (Stellantis), Stellantis Financial Services US
bankaustria||Bank Austria
bngbank||BNG Bank, BNG, N V Bk Nederlandse Gemeenten, Bng Bk
covestro|DE0006062144|Covestro
db||Deutsche Bahn
deutschepfandbriefbank|DE0008019001|Deutsche Pfandbriefbank
# 16
dzhyp||DZ Hyp
ewe||EWE
fraport|DE0005773303|Fraport
geaerospace|US3696041033 US3696043013|GE Aerospace, General Electric
gruppotim|IT0003497168|Telecom Italia, Gruppo TIM
hella|DE000A13SX22|Hella, Forvia Hella
# 17
intrum|SE0000936478|Intrum, Intrum Investments and Financing
katjes||Katjes, Katjes International
katjesgreenfood||Katjesgreenfood
kion|DE000KGX8881|Kion Group
laiqon|DE000A12UP29|LAIQON
newprinces|IT0005385213|NewPrinces
# 18
oebb||ÖBB, ÖBB-Infrastruktur, Österreichische Bundesbahnen
pcc||PCC
pne|DE000A0JBPG2|PNE
prokon||Prokon, Prokon Regenerative Energien
schaeffler|DE000SHA0019|Schaeffler
schalke||FC Schalke 04
# 19
simmo|AT0000652250|S IMMO
sncf||SNCF, SNCF Réseau
suedzucker|DE0007297004|Südzucker
underberg||Underberg, Semper idem Underberg
voestalpine|AT0000937503|Voestalpine
wienerberger|AT0000831706|Wienerberger
# 20
wuerth||Würth
santander|ES0113900J37|Banco Santander, Santander, Santander UK
iberdrola|ES0144580Y14|Iberdrola, Iberdrola International, Iberdrola Intl
unilever|GB00B10RZP78|Unilever
walmart|US9311421039|Walmart, Wal-Mart Stores
merckus|US58933Y1055|Merck & Co.
# 21
palantir|US69608A1088|Palantir
unitedhealth|US91324P1021|UnitedHealth
lvmh|FR0000121014|LVMH, LVMH Moët Hennessy Louis Vuitton
newmont|US6516391066|Newmont, Newmont Mining
pg|US7427181091|Procter & Gamble
hensoldt|DE000HAG0005|Hensoldt
# 22
thyssenkrupp|DE0007500001|thyssenkrupp
uber|US90353T1007|Uber
bloomenergy|US0937121079|Bloom Energy
ctseventim|DE0005470306|CTS Eventim
danone|FR0000120644|Danone
nemetschek|DE0006452907|Nemetschek
# 23
vinci|FR0000125486|Vinci
coinbase|US19260Q1076|Coinbase, Coinbase Global
puma|DE0006969603|Puma
softbank|JP3436100006|SoftBank
aixtron|DE000A0WMPJ6|Aixtron
alstom|FR0010220475|Alstom
# 24
bechtle|DE0005158703|Bechtle
hermes|FR0000052292|Hermès, Hermès International
sandisk|US80004C2008|SanDisk
aurubis|DE0006766504|Aurubis
carlzeissmeditec|DE0005313704|Carl Zeiss Meditec
deutz|DE0006305006|Deutz
# 25
eckertziegler|DE0005659700|Eckert & Ziegler, Eckert & Ziegler Strahlen- und Medizintechnik
fielmann|DE0005772206|Fielmann
flatexdegiro|DE000FTG1111|flatexDEGIRO
gerresheimer|DE000A0LD6E6|Gerresheimer
jungheinrich|DE0006219934|Jungheinrich AG
ks|DE000KSAG888|K+S
# 26
sma|DE000A0DJ6J9|SMA Solar Technology
stmicro|NL0000226223|STMicroelectronics
tui|DE000TUAG000 DE000TUAG505|TUI
vossloh|DE0007667107|Vossloh
wackerchemie|DE000WCH8881|Wacker Chemie
westerndigital|US9581021055|Western Digital
# 27
legimmobilien|DE000LEG1110|LEG Immobilien
sartorius|DE0007165607 DE0007165631|Sartorius
talanx|DE000TLX1005|Talanx
nordex|DE000A0D6554|Nordex, Nordex SE Akt. nach Kapitalherabsetzung
porsche|DE000PAG9113|Porsche AG, Dr. Ing. h.c. F. Porsche AG
aroundtown|CY0105562116 LU1673108939|Aroundtown
# 28
deliveryhero|DE000A2E4K43|Delivery Hero
tagimmobilien|DE0008303504|TAG Immobilien
ionos|DE000A3E00M1|IONOS
traton|DE000TRAT0N7|Traton
aumovio|DE000AUM0V10|Aumovio SE
auto1|DE000A2LQ884|Auto1 Group
# 29
bilfinger|DE0005909006|Bilfinger
deutschewohnen|DE000A0HN5C6|Deutsche Wohnen
evotec|DE0005664809|Evotec
freenet|DE000A0Z2ZZ5|freenet
hugoboss|DE000A1PHFF7|Hugo Boss
jenoptik|DE0006229107|Jenoptik
# 30
krones|DE0006335003|Krones
rational|DE0007010803|Rational
redcarepharmacy|NL0012044747|Redcare Pharmacy
rtl|LU0061462528|RTL
schottpharma|DE000A3ENQ51|Schott Pharma
stroeer|DE0007493991|Ströer
# 31
sussmicrotec|DE000A1K0235|Süss Microtec
teamviewer|DE000A2YN900|TeamViewer
tkms|DE000TKMS001|TKMS
unitedinternet|DE0005089031|United Internet
grandcityproperties|LU0775917882|Grand City Properties
secunet|DE0007276503|secunet, secunet Security Networks
# 32
sfcenergy|DE0007568578|SFC Energy
1und1|DE0005545503|1&1
adesso|DE000A0Z23Q5|adesso
adtran|US00738A1060 DE0005103006|Adtran, Adtran Networks
alzchem|DE000A1MBDZ0|AlzChem
amadeusfire|DE0005093108|Amadeus FiRe
# 33
baywa|DE0005194005 DE0005194062|BayWa
befesa|LU1704650164|Befesa
bertrandt|DE0005232805|Bertrandt
borussiadortmund|DE0005493092|Borussia Dortmund
cancom|DE0005419105|Cancom
ceconomy|DE0007257503 DE0007257537|Ceconomy
# 34
cewe|DE0005403901|CEWE, CeWe Stiftung
douglas||Douglas
draegerwerk|DE0005550636|Drägerwerk, Dräger
duerr|DE0005565204|Dürr
elmos|DE0005677108|Elmos Semiconductor, Elmos
energiekontor|DE0005313506|Energiekontor
# 35
formycon|DE000A1EWVY8|Formycon
friedrichvorwerk|DE000A255F11|Friedrich Vorwerk
gfttechnologies|DE0005800601|GFT Technologies
hornbach|DE0006083405|Hornbach, Hornbach Holding
indus|DE0006200108|Indus Holding
jostwerke|DE000JST4000|Jost Werke
# 36
kloeckner|DE000KC01000|Klöckner & Co
kontron|AT0000A0E9W5|Kontron
kwssaat|DE0007074007|KWS Saat
lpkf|DE0006450000|LPKF Laser & Electronics, LPKF
mbb|DE000A0ETBQ4|MBB
medios|DE000A1MMCC8|Medios
# 37
mlp|DE0006569908|MLP
mutares|DE000A0SMSH2 DE000A2NB650|Mutares
nagarro|DE000A3H2200|Nagarro
ohb|DE0005936124|OHB
ottobock|DE000BCK2223|Ottobock
patrizia|DE000PAT1AG3|Patrizia
# 38
pfeiffervacuum||Pfeiffer Vacuum
prosiebensat1media|DE000PSM7770|ProSiebenSat.1, ProSiebenSat.1 Media
pvatepla|DE0007461006|PVA TePla
renk|DE0007850000|Renk
safholland|LU0307018795|SAF-Holland
sglcarbon|DE0007235301|SGL Carbon
# 39
siltronic|DE000WAF3001|Siltronic
springernature|DE000SPG1003|Springer Nature
stabilus|LU1066226637|Stabilus
takkt|DE0007446007|Takkt
tonies|LU2333563281|Tonies
verbio|DE000A0JL9W6|Verbio
# 40
verve|SE0018538068|Verve Group
villeroyboch|DE0007657231|Villeroy & Boch
wackerneuson|DE000WACK012|Wacker Neuson
washtec|DE0007507501|WashTec
westwing|DE000A2N4H07|Westwing
wuerttembergische|DE0008051004|Wüstenrot & Württembergische
# 41
zealnetwork|GB00BHD66J44|ZEAL Network
totalenergies|FR0000120271|TotalEnergies, Total
schneider|FR0000121972|Schneider Electric
bbva|ES0113211835|BBVA, Banco Bilbao Vizcaya Argentaria
bnp|FR0000131104|BNP Paribas, BNP Paribas Issuance, BNP Paribas Fortis
intesasanpaolo|IT0000072618|Intesa Sanpaolo
# 42
unicredit|IT0005239360|UniCredit, UniCredit Bank, Unicredit Bank Czech Republi, Unicredit Bk Gmb
sanofi|FR0000120578|Sanofi
loreal|FR0000120321|L'Oréal
axa|FR0000120628|AXA, AXA Banque
airliquide|FR0000120073|Air Liquide
safran|FR0000073272|Safran
# 43
enel|IT0003128367|Enel
ferrari|NL0011585146|Ferrari
essilorluxottica|FR0000121667|EssilorLuxottica
inditex|ES0148396007|Inditex, Industria de Diseno Textil, Industria de Diseno Textil SA Share From Split
kering|FR0000121485|Kering
prosus|NL0013654783|Prosus
# 44
adyen|NL0012969182 US00783V1044|Adyen
argenx|NL0010832176|argenx
saintgobain|FR0000125007|Saint-Gobain, Compagnie de Saint-Gobain
wolterskluwer|NL0000395903 NL0006177032 US9778742059|Wolters Kluwer
pernodricard|FR0000120693|Pernod Ricard
aholddelhaize|NL0011794037|Ahold Delhaize
# 45
nokia|FI0009000681|Nokia
johnsonjohnson|US4781601046|Johnson & Johnson
visa|US92826C8394|Visa
verizoncommunications|US92343V1044|Verizon, Verizon Communications
cisco|US17275R1023|Cisco, Cisco Systems
cocacola|US1912161007|Coca-Cola
# 46
chevron|US1667641005|Chevron
homedepot|US4370761029|Home Depot
disney|US2546871060|Walt Disney, Disney
salesforce|US79466L3024|Salesforce
ibm|US4592001014|IBM, International Business Machines
amgen|US0311621009|Amgen
# 47
caterpillar|US1491231015|Caterpillar, Caterpillar Financial Services
mcdonalds|US5801351017|McDonald's
amex|US0258161092|American Express
nike|US6541061031|Nike
3m|US88579Y1010|3M
boeing|US0970231058|Boeing
# 48
honeywell|US4385161066 US4385162056|Honeywell, Honeywell International
sherwinwilliams|US8243481061|Sherwin-Williams
astrazeneca|GB0009895292|AstraZeneca
paloalto|US6974351057|Palo Alto Networks
lamresearch|US5128071082|Lam Research
appliedmaterials|US0382221051|Applied Materials
# 49
crowdstrike|US22788C1053|CrowdStrike
ti|US8825081040|Texas Instruments
pepsico|US7134481081|PepsiCo
analogdevices|US0326541051|Analog Devices
comcast||Comcast
intel|US4581401001|Intel
# 50
zscaler||Zscaler
arm|US0420682058|Arm
booking|US09857L1089|Booking Holdings
exelon|US30161N1019|Exelon
fortinet|US34959E1091|Fortinet
qualcomm|US7475251036|Qualcomm
# 51
ropertechnologies|US7766961061|Roper Technologies
workday|US98138H1014|Workday
xcelenergy|US98389B1008|Xcel Energy
adobe|US00724F1012|Adobe, Adobe Systems
intuitivesurgical|US46120E6023|Intuitive Surgical
kla|US4824801009|KLA
# 52
marvelltechnology|US5738741041|Marvell Technology
mercadolibre|US58733R1023|Mercado Libre
netflix|US64110L1061|Netflix
shopify|CA82509L1076 US82509L1070|Shopify
autodesk|US0527691069|Autodesk
csx|US1264081035|CSX
# 53
doordash|US25809K1051|DoorDash
fastenal|US3119001044|Fastenal
keurigdrpepper|US49271V1008|Keurig Dr Pepper
kraftheinz|US5007541064|Kraft Heinz, Kraft Heinz Foods
mondelez|US6092071058|Mondelez, Mondelez International
nxp|NL0009538784|NXP Semiconductors, NXP
# 54
paypal|US70450Y1038|PayPal
starbucks|US8552441094|Starbucks
strategy||Strategy, MicroStrategy
synopsys|US8716071076|Synopsys
taketwo|US8740541094|Take-Two Interactive, Take-Two Interactive Software, Take-Two
adp|US0530151036|Automatic Data Processing, ADP
# 55
airbnb|US0090661010|Airbnb
americanelectricpower|US0255371017|American Electric Power
axonenterprise|US05464C1018|Axon Enterprise
bakerhughes|US05722G1004|Baker Hughes
biogen||Biogen
cadence|US1273871087|Cadence, Cadence Design Systems, Cadence Design
# 56
charter|US16117M3051|Charter Communications, Charter
cintas|US1729081059|Cintas
cognizant||Cognizant, Cognizant Technology Solutions
copart|US2172041061|Copart
costar|US22160N1090|CoStar Group
costco|US22160K1051|Costco, Costco Wholesale
# 57
dexcom||DexCom
electronicarts|US2855121099|Electronic Arts
ferrovial|ES0118900010 NL0015001FS8|Ferrovial
gehealthcare|US36266G1076|GE HealthCare
intuit|US4612021034|Intuit
lululemon|US5500211090|Lululemon, Lululemon Athletica
# 58
marriott|US5719032022|Marriott, Marriott International
microchiptechnology|US5950171042|Microchip Technology
onsemi|US6821891057|ON Semiconductor, onsemi
oreillyautoparts|US67103H1077|O'Reilly Automotive, O'Reilly Auto Parts, O'Reilly
paccar|US6937181088|Paccar
paychex|US7043261079|Paychex
# 59
regeneron|US75886F1075|Regeneron, Regeneron Pharmaceuticals
rossstores|US7782961038|Ross Stores
seagate|IE00BKVD2N49|Seagate
thomsonreuters|CA8849031056|Thomson Reuters
tmobileus|US8725901040|T-Mobile US
warnerbrosdiscovery|US9344231041|Warner Bros. Discovery
# 60
shell|GB00B03MLX29 GB00B03MM408|Shell, Royal Dutch Shell
skhynix|KR7000660001|SK hynix
roche|CH0012032048 CH0012032113|Roche, Roche Holding AG GS, Roche Holding AG Dividend Right Cert.
tencent|KYG875721634|Tencent
novartis|CH0012005267|Novartis
mastercard|US57636Q1040|Mastercard
# 61
welltower|US95040Q1040|Welltower
alibaba|KYG017191142 US01609W1027|Alibaba
mediatek||MediaTek
prologis|US74340W1036|Prologis
simonproperty|US8288061091 US8288062081 US8288063071 US8288066041 US8288067031 US8288068021 US8288068773 US8288068856|Simon Property
abbvie|US00287Y1091|AbbVie
# 62
creditmutuel||Crédit Mutuel, Banque Fédérative du Crédit Mutuel
digitalrealty|US2538681030|Digital Realty, Digital Realty Trust
equinix|US29444U5020|Equinix
creditagricole|FR0000045072|Crédit Agricole, Crédit Agricole Consumer, Crédit Agricole Corporate and Investment Bank, Crédit Agricole Corporate & Investment Bank, Crédit Agricole Assurances
thermofisherscientific|US8835561023|Thermo Fisher Scientific
equityresidential|US29476L1070|Equity Residential
# 63
ventas||Ventas
nextera|US3025711041|NextEra Energy, NextEra Energy Capital
hdfcbank||HDFC Bank
publicstorage|US74460D1090|Public Storage
att|US00206R1023|AT&T
barclays|GB0031348658|Barclays, Barclays Bank
# 64
bofa|US0605051046|Bank of America, Bk Of Amer
icicibank|INE090A01021 US45104G1040|ICICI Bank
mizuhofinancial|JP3885780001|Mizuho Financial, Mizuho Bank
royalbankofcanada|CA7800871021|Royal Bank of Canada
aedifica|BE0003851681|Aedifica
cloudflare|US18915M1071|Cloudflare
# 65
realtyincome|US7561091049|Realty Income
klepierre|FR0000121964|Klépierre
merlinproperties|ES0105025003|Merlin Properties
mufg|JP3902900004 US6068221042|Mitsubishi UFJ Financial, Mitsubishi UFJ Trust & Banking
smfg|JP3890350006|Sumitomo Mitsui Financial
sony||Sony
# 66
swissprimesite|CH0008038389|Swiss Prime Site
abnamro|NL0011540547|ABN AMRO, ABN AMRO Bank, Abn Amro Bk
agnicoeaglemines|CA0084741085|Agnico Eagle Mines
berkshirehathaway|US0846701086 US0846707026|Berkshire Hathaway
catl|CNE100003662|CATL, Contemporary Amperex Technology
ecolab|US2788651006|Ecolab
# 67
nationalgrid|GB00B08SNH34 GB00BDR05C01|National Grid, National Grid North America
accenture|IE00B4BNMY34|Accenture
advantest|JP3122400009|Advantest
americanwaterworks|US0304201033|American Water Works
bat|GB0002875804|British American Tobacco, BAT International Finance
caixabank|ES0140609019|CaixaBank
# 68
dnb|NO0010161896|DNB, DnB Bank, DnB Boligkreditt
fanniemae|US3135861090|Fannie Mae, Federal National Mortgage Association
foxconn|TW0002317005|Foxconn, Hon Hai Precision Industry, Hon Hai Precision
hitachi|JP3788600009|Hitachi
ntt|JP3735400008|NTT, NTT Finance
pfizer|US7170811035|Pfizer
# 69
pinganinsurance|CNE1000003X6|Ping An Insurance, Ping An Insurance of China
pspswissproperty|CH0018294154|PSP Swiss Property
recruit|JP3970300004|Recruit
teleperformance|FR0000051807|Teleperformance
torontodominionbank|CA8911605092|Toronto-Dominion Bank
unitedutilities|GB0006462336|United Utilities
# 70
veralto||Veralto
abb|CH0012221716|ABB
bp|DE0008618737 GB0007980591|BP
capgemini|FR0000125338|Capgemini
cme|US12572Q1058|CME
exxonmobil|US30231G1022|ExxonMobil
# 71
icbc|CNE1000003G1|ICBC, Industrial and Commercial Bank of China
kfw||KfW, Kreditanstalt für Wiederaufbau
lloyds||Lloyds Banking Group, Lloyds Banking, Lloyds Bank
natwest||NatWest, NatWest Markets, National Westminster Bank
rollsroyce||Rolls-Royce
rubrik|US7811541090|Rubrik
# 72
sabesp|BRSBSPACNOR5 US20441A1025|Sabesp, Companhia de Saneamento Basico do Estado de Sao Paulo
scotiabank|CA0641491075|Scotiabank, Bank of Nova Scotia
unionpacific|US9078181081|Union Pacific
wellsfargo|US9497461015|Wells Fargo, Wells Fargo Bank, Wells Fargo Bk Natl Assn
americantower|US03027X1000|American Tower
citi|US1729674242|Citigroup
# 73
compassgroup||Compass Group
eib||Europäische Investitionsbank, EIB, European Investment Bank, European Invt Bk
kbc|BE0003565737|KBC, KBC Bank
keyence|JP3236200006|Keyence
mitsubishi|JP3898400001|Mitsubishi
mitsubishiestate|JP3899600005|Mitsubishi Estate
# 74
mitsuifudosan|JP3893200000|Mitsui Fudosan
okta|US6792951054|Okta
repsol|ES0173516115|Repsol, Repsol International Finance, Repsol Europe
republicservices|US7607591002|Republic Services
seb|SE0000148884|Skandinaviska Enskilda Banken
severntrent|GB00B1FH8J72|Severn Trent
# 75
societegenerale|FR0000130809|Société Générale
vestas|DK0010268606|Vestas, Vestas Wind Systems
westpac|AU000000WBC1|Westpac, Westpac Banking, Westpac Securities Nz
xylem|US98419M1009|Xylem
agilent|US00846U1016|Agilent, Agilent Technologies
aia|HK0000069689|AIA
# 76
amadeus|ES0109067019|Amadeus, Amadeus IT Group
aristanetworks|US0404131064|Arista Networks
asrnederland|NL0011872643|ASR Nederland
b3|BRBVMFACNOR3|B3, B3 SA - Brasil Bolsa Balcao
bhp|AU000000BHP4 GB00BH0P3Z91|BHP, BHP Billiton
bosch||Bosch, Robert Bosch
# 77
checkpoint|IL0010824113|Check Point, Check Point Software, Check Point Software Technologies
ferguson|JE00BFNWV485|Ferguson, Ferguson Enterprises
franconevada||Franco-Nevada
freddiemac||Freddie Mac, Federal Home Loan Mortgage
galderma||Galderma
jfrog||JFrog
# 78
legrand|FR0010307819|Legrand
londonstockexchange||London Stock Exchange, LSEG
mckesson||McKesson
moderna|US60770K1079|Moderna
nykredit||Nykredit, Nykredit Realkredit
petrobras|BRPETRACNPR6|Petrobras, Petroleo Brasileiro, Petroleo Brasileiro SA Petrobras
# 79
prysmian|IT0004176001|Prysmian
riotinto||Rio Tinto
royalgold|US7802871084|Royal Gold
snowflake|US8334451098|Snowflake
swedbank|SE0000242455|Swedbank
tenethealthcare|US88033G4073|Tenet Healthcare
# 80
tokyoelectron|JP3571400005|Tokyo Electron
usfoods||US Foods
viatris|US92556V1061|Viatris
wpp|JE00B8KF9B49|WPP
xiaomi|KYG9830T1067|Xiaomi
abbottlaboratories|US0028241000|Abbott Laboratories
# 81
airfranceklm||Air France-KLM
anz|AU000000ANZ3|ANZ, Australia and New Zealand Banking Group
asminternational|NL0000334118|ASM International
autostrade||Autostrade per l'Italia
babcockinternational|GB0009697037|Babcock International
barrick||Barrick Mining, Barrick Gold
# 82
bhartiairtel|INE397D01016|Bharti Airtel
bmo|CA0636711016|Bank of Montreal, BMO
cameco|CA13321L1085|Cameco
castellum|SE0000379190|Castellum
consolidatededison|US2091151041|Consolidated Edison
coreweave|US21873S1087|CoreWeave
# 83
cpkc||Canadian Pacific Kansas City, CPKC
danaher|US2358511028|Danaher
danskebank|DK0010274414|Danske Bank
deltaelectronics|TW0002308004|Delta Electronics
emerson||Emerson Electric, Emerson
erste|AT0000652011|Erste Group, Erste Bank, Erste Group Bank
# 84
fiserv|US3377381088|Fiserv
ford|US3453708600|Ford, Ford Motor, Ford Motor Credit
geberit|CH0030170408|Geberit
generali|IT0000062072|Generali, Assicurazioni Generali
gevernova||GE Vernova
ginniemae||Ginnie Mae, Government National Mortgage Association
# 85
gsk||GSK
guardanthealth||Guardant Health
heimstaden||Heimstaden, Heimstaden Bostad
imperialbrands||Imperial Brands
innolight||Zhongji Innolight
itt|US45073V1089|ITT
# 86
jab||JAB Holding, JAB
legalgeneral||Legal & General
medtronic|IE00BTN1Y115|Medtronic
meituan|KYG596691041|Meituan
millenniumbcp||Banco Comercial Português, Millennium bcp
netskope||Netskope
# 87
philipmorris|US7181721090|Philip Morris International
relx||RELX
rga|US7593516047|Reinsurance Group of America
schwab|US8085131055|Charles Schwab
sentinelone||SentinelOne
servicenow|US81762P1021|ServiceNow
# 88
ses|LU0088087324|SES
slb|AN8068571086|SLB, Schlumberger
smurfitwestrock||Smurfit Westrock
spotify||Spotify, Spotify Technology
storebrand||Storebrand
svenskahandelsbanken|SE0000193120|Svenska Handelsbanken
# 89
teva||Teva Pharmaceutical Industries, Teva Pharmaceutical, Teva
ups|US9113121068|United Parcel Service, UPS
wastemanagement|US94106L1098|Waste Management
weir|GB0009465807|Weir Group
wuxiapptec||WuXi AppTec
zijin||Zijin Mining
# 90
akamai|US00971T1016|Akamai
amcor|AU000000AMC4|Amcor, Amcor UK
bectondickinson|US0758871091|Becton Dickinson
block|US8522341036|Block
cardinalhealth|US14149Y1082|Cardinal Health
cencora|US03073E1055|Cencora, AmerisourceBergen
# 91
dukeenergy|US26441C2044|Duke Energy
eaton|IE00B8KQN827|Eaton
eversourceenergy|US30040W1080|Eversource Energy
fedex|US31428X1063|FedEx
garmin||Garmin
gendigital|US6687711084|Gen Digital
# 92
generac|US3687361044|Generac
gm|US37045V1008|General Motors
hpenterprise|US42824C1099|Hewlett Packard Enterprise
nucor|US6703461052|Nucor
oracle|US68389X1054|Oracle
parkerhannifin|US7010941042|Parker-Hannifin
# 93
robinhood|US7707001027|Robinhood, Robinhood Markets
southern|US8425871071|Southern Company
spglobal|US78409V1044|S&P Global
stryker|US8636671013|Stryker
target|US87612E1064|Target
tjx|US8725401090|TJX, TJX Companies
# 94
vertexpharmaceuticals|US92532F1003|Vertex Pharmaceuticals
williams|US9694571004|Williams Companies
airproductschemicals|US0091581068|Air Products & Chemicals, Air Products and Chemicals
ametek|US0311001004|Ametek
amphenol|US0320951017|Amphenol
bestbuy|US0865161014|Best Buy
# 95
bristolmyerssquibb|US1101221083|Bristol-Myers Squibb
cdw|US12514G1085|CDW
charlesriver|US1598641074|Charles River Laboratories, Charles River Laboratories International
chubb|CH0044328745 US1712321017|Chubb
coopercompanies|US2166484020|Cooper Companies, CooperCompanies
corpay||Corpay
# 96
cvs|US1266501006|CVS, CVS Health
ebay|US2786421030|eBay
elevancehealth|US0367521038|Elevance Health
eqt|SE0012853455|EQT
generalmills||General Mills
hosthotelsresorts|US44107P1049|Host Hotels & Resorts
# 97
howmetaerospace|US03965L1008 US4432011082|Howmet Aerospace
hp|US40434L1052 US4282361033|HP
humana|US4448591028|Humana
huntingtonbank||Huntington Bancshares, Huntington Bank
idexxlaboratories|US45168D1046|IDEXX Laboratories
ingersollrand|IE00B6330302 US45687V1061|Ingersoll Rand
# 98
iqvia|US46266C1053|IQVIA
johndeere|US2441991054|Deere, John Deere
lowes|US5486611073|Lowe's, Lowe's Companies
masco|US5745991068|Masco
match||Match Group
mettlertoledo|US5926881054|Mettler-Toledo, Mettler-Toledo International
# 99
molina|US60855R1005|Molina Healthcare
monolithicpowersystems|US6098391054|Monolithic Power Systems
motorola|US6200763075|Motorola Solutions
netapp|US64120L1044|NetApp
paycom|US70432V1026|Paycom, Paycom Software
pentair|IE00BLS09M33|Pentair
# 100
phillips66|US7185461040|Phillips 66
pncfinancialservices|US6934751057|PNC Financial Services
progressive|US7433151039|Progressive
revvity||Revvity
rtx|US75513E1010|RTX
sbacommunications|US78410G1040|SBA Communications
# 101
statestreet|US8574771031|State Street
teradyne|US8807701029|Teradyne
trane||Trane Technologies
transdigm||TransDigm
ultabeauty|US90384S3031|Ulta Beauty
unitedrentals|US9113631090|United Rentals
# 102
usbancorp|US9029733048|U.S. Bancorp, U.S. Bank National Association, US Bank
vertiv|US92537N1081|Vertiv
wabtec|US9297401088|Wabtec, Wabtec Transportation Netherlands
waters||Waters
weyerhaeuser|US9621661043|Weyerhaeuser
wwgrainger|US3848021040|W. W. Grainger
# 103
wynnresorts|US9831341071|Wynn Resorts
aes|US00130H1059|AES
aig|US0268747849|American International Group, AIG
albemarle|US0126531013|Albemarle
aligntech|US0162551016|Align Technology
alliantenergy|US0188021085|Alliant Energy
# 104
allstate|US0200021014|Allstate
altria|US02209S1033|Altria
ameren|US0236081024|Ameren
ameriprise|US03076C1062|Ameriprise Financial
aon|GB00B5BT0K07 IE00BLP1HW54|Aon
aosmith|US8318652091|A. O. Smith
# 105
apollo||Apollo Global Management
aptiv|JE00B783TY65|Aptiv
archerdanielsmidland|US0394831020|Archer Daniels Midland
atmosenergy|US0495601058|Atmos Energy
autozone|US0533321024|AutoZone
avalonbay|US0534841012|AvalonBay, AvalonBay Communities
# 106
averydennison|US0536111091|Avery Dennison
ball|US0584981064|Ball Corporation
baxterinternational|US0718131099|Baxter International
biotechne||Bio-Techne
blackrock|US09247X1019|BlackRock
blackstone||Blackstone
# 107
bostonscientific|US1011371077|Boston Scientific
broadridge||Broadridge Financial Solutions
bunge|BMG169621056|Bunge, Bunge Global
bxp|US1011211018|BXP, Boston Properties
campbells|US1344291091|Campbell's, Campbell Soup
capitalone|US14040H1059|Capital One, Capital One Financial
# 108
carmax|US1431301027|CarMax
carrier|US14448C1045|Carrier, Carrier Global
cboe||Cboe Global Markets
cbre|US12504L1098|CBRE
centene|US15135B1017|Centene
centerpointenergy|US15189T1079|CenterPoint Energy
# 109
cfindustries|US1252691001|CF Industries
chrobinson|US12541W2098|C. H. Robinson, C. H. Robinson Worldwide
citizensfinancial|US1746101054|Citizens Financial Group
clorox|US1890541097|Clorox
colgate|US1941621039|Colgate-Palmolive
comfortsystems||Comfort Systems USA
# 110
conocophillips|US20825C1045|ConocoPhillips
corning|US2193501051|Corning
corteva|US22052L1044|Corteva
crh|IE0001827041|CRH
crowncastle|US22822V1017|Crown Castle, Crown Castle International
cummins|US2310211063|Cummins
# 111
davita|US23918K1088|DaVita
dayforce|US15677J1088|Dayforce
deckers|US2435371073|Deckers Outdoor, Deckers Brands
dell|US24703L2025|Dell Technologies
delta|US2473617023|Delta Air Lines
devonenergy|US25179M1036|Devon Energy
# 112
dollargeneral|US2566771059|Dollar General
dollartree|US2567461080|Dollar Tree
dominionenergy|US25746U1097|Dominion Energy
dominos|US25754A2015|Domino's Pizza
dover|US2600031080|Dover
dow||Dow, Dow Chemical
# 113
drhorton|US23331A1097|D. R. Horton
dupont|US2635341090|DuPont de Nemours, DuPont
edwardslifesciences|US28176E1082|Edwards Lifesciences
eogresources|US26875P1012|EOG Resources
epam|US29414B1044|EPAM Systems
equifax|US2944291051|Equifax
# 114
essexproperty||Essex Property Trust
esteelauder|US5184391044|Estée Lauder, Estée Lauder Companies
evergy|US30034W1062|Evergy
expedia|US30212P3038|Expedia
expeditors|US3021301094|Expeditors, Expeditors International of Washington, Expeditors International
factset|US3030751057|FactSet, FactSet Research Systems
# 115
federalrealty|US3137451015|Federal Realty, Federal Realty Investment Trust
fico|US3032501047|Fair Isaac, FICO
fifththird||Fifth Third, Fifth Third Bancorp
firstenergy|US3379321074|FirstEnergy
fis|US31620M1062|Fidelity National Information Services
fortive|US34959J1088|Fortive
# 116
fox|US35137L1052 US35137L2043|Fox
gartner|US3666511072|Gartner
genuineparts|US3724601055|Genuine Parts
globalpayments|US37940X1028|Global Payments
globelife|US37959E1029|Globe Life
godaddy|US3802371076|GoDaddy
# 117
halliburton|US4062161017|Halliburton
hasbro|US4180561072|Hasbro
hca|US40412C1018|HCA Healthcare
healthpeak||Healthpeak Properties
hershey|US4278661081|Hershey
hii|US4464131063|Huntington Ingalls Industries
# 118
hilton|US43300A2033|Hilton, Hilton Worldwide
hologic|US4364401012|Hologic
hormel|US4404521001|Hormel, Hormel Foods
ice|US45866F1049|Intercontinental Exchange
iff|US4595061015|International Flavors & Fragrances
illinoistoolworks|US4523081093|Illinois Tool Works
# 119
incyte|US45337C1027|Incyte
internationalpaper|US4601461035|International Paper
jabil|US4663131039|Jabil
jackhenryassociates|US4262811015|Jack Henry & Associates
jacobs|US4698141078|Jacobs Solutions, Jacobs, Jacobs Engineering
kenvue|US49177J1025|Kenvue
# 120
keybank|US4932671088|KeyCorp, KeyBank
kimberlyclark|US4943681035|Kimberly-Clark
kimcorealty|US49446R1095|Kimco Realty
kkr||KKR
l3harristechnologies|US5024311095|L3Harris Technologies
leidos|US5253271028|Leidos
# 121
lennar|US5260571048|Lennar
lennox||Lennox International
lockheed|US5398301094|Lockheed Martin
loews|US5404241086|Loews
lyondellbasell|NL0009434992|LyondellBasell
marathonpetroleum|US56585A1025|Marathon Petroleum
# 122
marshmclennan|US5717481023|Marsh McLennan, Marsh & McLennan, Marsh & McLennan Companies, Marsh
martinmariettamaterials||Martin Marietta Materials, Martin Marietta
mccormick|US5797802064|McCormick
metlife|US59156R1086|MetLife
mohawkindustries|US6081901042|Mohawk Industries
molsoncoorsbrewing|US60871R2094|Molson Coors, Molson Coors Beverage, Molson Coors Brewing
# 123
moodys|US6153691059|Moody's
mosaic|US61945C1036|Mosaic
msci|US55354G1004|MSCI
mtbank|US55261F1049|M&T Bank
nasdaq|US6311031081|Nasdaq
news|AU000000NWS2 US65249B1098 US65249B2088|News Corp
# 124
nordson||Nordson
northropgrumman|US6668071029|Northrop Grumman
norwegiancruiseline||Norwegian Cruise Line
nrgenergy|US6293775085|NRG Energy
occidentalpetroleum|US6745991058|Occidental Petroleum
omnicom|US6819191064|Omnicom
# 125
otis|US68902V1070|Otis Worldwide, Otis
packagingcorp||Packaging Corporation of America
paramount|US69932A2042|Paramount Skydance, Paramount Global
pge|US69331C1080|PG&E, Pacific Gas and Electric
pinnaclewestcapital|US7234841010|Pinnacle West Capital
ppgindustries|US6935061076|PPG Industries
# 126
ppl|US69351T1060|PPL
principalfinancial||Principal Financial Group
pseg|US7445731067|Public Service Enterprise, PSEG, Public Service Electric and Gas
ptc|US69370C1009|PTC
pultegroup||PulteGroup
qnity||Qnity Electronics
# 127
ralphlauren|US7512121010|Ralph Lauren
raymondjamesfinancial|US7547301090|Raymond James Financial, Raymond James
regencycenters|US7588491032|Regency Centers
regionsfinancial|US7591EP1005|Regions Financial
resmed|US7611521078|ResMed
rockwell|US7739031091|Rockwell Automation
# 128
rollins|US7757111049|Rollins
royalcaribbean|LR0008862868|Royal Caribbean, Royal Caribbean Cruises
skyworks|US83088M1027|Skyworks, Skyworks Solutions
snapon|US8330341012|Snap-on
solventum|US83444M1018|Solventum
southwestairlines|US8447411088|Southwest Airlines
# 129
stanleyblackdecker|US8545021011|Stanley Black & Decker
steeldynamics|US8581191009|Steel Dynamics
steris|US8591521005 IE00BFY8C754|STERIS
supermicro||Super Micro Computer, Supermicro
synchronyfinancial|US87165B1035|Synchrony Financial
sysco|US8718291078|Sysco
# 130
tapestry|US8760301072|Tapestry
teconnectivity|CH0102993182 IE000IVNQZ81|TE Connectivity
teledyne|US8793601050|Teledyne, Teledyne Technologies
textron|US8832031012|Textron
tko|US87256C1018|TKO Group
tractorsupply|US8923561067|Tractor Supply
# 131
tradedesk|US88339J1051|The Trade Desk, Trade Desk
trimble|US8962391004 US8962391186 US896239AB68|Trimble
troweprice|US74144T1088|T. Rowe Price
truistfinancial|US89832Q1094|Truist Financial
tysonfoods|US9024941034|Tyson Foods
uhs|US9139031002|Universal Health Services
# 132
unitedairlines|US9100471096|United Airlines
valeroenergy|US91913Y1001|Valero Energy
verisign|US92343E1029|VeriSign
vulcanmaterials|US9291601097|Vulcan Materials
westpharma|US9553061055|West Pharmaceutical Services
williamssonoma|US9699041011|Williams-Sonoma
# 133
yumbrands|US9884981013|Yum! Brands
zimmerbiomet|US98956P1021|Zimmer Biomet
zoetis|US98978V1035|Zoetis
andritz|AT0000730007|Andritz
ats|AT0000969985|AT&S, AT&S Austria Technologie & Systemtechnik
caimmo|AT0000641352|CA Immo
# 134
rbi|AT0000606306|Raiffeisen Bank International
strabag|AT000000STR1|Strabag
verbund|AT0000746409|Verbund
csl|AU000000CSL8|CSL
macquarie|AU000000MQG1|Macquarie
ageas|BE0974264930|Ageas
# 135
solvay|BE0003470755|Solvay
aegon|BMG0112X1056|Aegon
odfjelldrilling|BMG671801022|Odfjell Drilling
itauunibanco|BRITUBACNPR1 US4655621062|Itau Unibanco
blackberry|CA09228F1036|BlackBerry
firstquantum|CA3359341052|First Quantum Minerals
# 136
kinross|CA4969024047|Kinross Gold
loblaw|CA5394811015|Loblaw, Loblaw Companies
methanex|CA59151K1084|Methanex
rogers|CA7751092007|Rogers Communications
adecco|CH0012138605|Adecco
alcon|CH0432492467|Alcon
# 137
bankjuliusbaer|CH0102484968|Julius Bär, Bank Julius Bär
basilea|CH0011432447|Basilea Pharmaceutica
bbbiotech|CH0038389992|BB Biotech
belimo|CH1101098163|Belimo
dsmfirmenich|CH1216478797|DSM-Firmenich
givaudan|CH0010645932|Givaudan
# 138
holcim|CH0012214059|Holcim
kuehnenagel|CH0025238863|Kühne + Nagel, Kühne + Nagel International
lindtspruengli|CH0010570759|Lindt & Sprüngli, Chocoladefabriken Lindt & Sprüngli, Lindt & Sprungli, Chocoladefabriken Lindt & Sprungli
logitech|CH0025751329|Logitech
lonza|CH0013841017|Lonza
partnersgroup|CH0024608827|Partners Group
# 139
richemont|CH0210483332|Richemont
sandoz|CH1243598427|Sandoz
sgs|CH0002497458|SGS
sig|CH0435377954|SIG Group, SIG Combibloc
sika|CH0418792922|Sika
sonova|CH0012549785|Sonova
# 140
straumann|CH0012280076|Straumann
sulzer|CH0038388911|Sulzer
swatch|CH0012255144 CH0012255151|Swatch Group
swisscom|CH0008742519|Swisscom
swissre|CH0126881561|Swiss Re
transocean|CH0048265513|Transocean
# 141
zurichinsurance|CH0011075394|Zurich Insurance
byd|CNE100000296|BYD
midea|CNE100001QQ5|Midea
weichai|CNE1000004L9|Weichai Power
frontline|CY0200352116|Frontline
cez|CZ0005112300|CEZ
# 142
atevia|DE000CMBT111|Atevia
dmgmori|DE0005878003|DMG Mori
hhla|DE000A0S8488|HHLA, Hamburger Hafen und Logistik
init|DE0005759807|INIT, INIT Innovation in Traffic Systems
instonerealestate|DE000A2NBX80|Instone Real Estate
mvvenergie|DE000A0H52F5|MVV Energie
# 143
procredit|DE0006223407|ProCredit Holding
sto|DE0007274136|Sto
uniper|DE000UNSE018 DE000UNSE026 DE000UNSE2N1|Uniper
vincorion|DE000VNC0014|Vincorion
carlsberg|DK0010181676 DK0010181759|Carlsberg
coloplast|DK0060448595|Coloplast
# 144
dsv|DK0010262914|DSV
genmab|DK0010272202|Genmab
maersk|DK0010244508|Maersk, A.P. Moller Maersk
orsted|DK0060094928|Ørsted, Orsted
aena|ES0105046009|Aena
bankinter|ES0113679I37|Bankinter
# 145
cellnextelecom|ES0105066007|Cellnex Telecom
endesa|ES0130670112|Endesa
naturgy|ES0116870314|Naturgy, Naturgy Energy
kesko|FI0009000202|Kesko
kone|FI0009000566|Kone
neste|FI0009013296|Neste
# 146
accor|FR0000120404|Accor
atos|FR0000051732|Atos
bouygues|FR0000120503|Bouygues
coface|FR0010667147|Coface
dassaultsystemes|FR0000130650|Dassault Systèmes
dior|FR0000130403|Christian Dior
# 147
edenred|FR0010908533|Edenred
eurazeo|FR0000121121|Eurazeo
eurofins|FR0000038259|Eurofins, Eurofins Scientific
gecina|FR0010040865|Gecina
groupeadp|FR0010340141|Aéroports de Paris, Groupe ADP
michelin|FR0000121261|Michelin
# 148
nexans|FR0000044448|Nexans
renault|FR0000131906|Renault
scor|FR0010411983|SCOR
spie|FR0012757854|SPIE
thales|FR0000121329|Thales
valeo|FR0000130338 FR0013176526|Valeo
# 149
vivendi|FR0000127771|Vivendi
atlassian|GB00BZ09BD16 US0494681010|Atlassian
autotrader|GB00BVYVFW23|Auto Trader Group, Auto Trader
aviva|GB00BPQY8M80|Aviva
baesystems|GB0002634946|BAE Systems
btgroup|GB0030913577|BT Group, British Telecommunications
# 150
computacenter|GB00BV9FP302|Computacenter
diageo|GB0002374006|Diageo
haleon|GB00BMX86B70|Haleon
sage|GB00B8C3BL03|Sage Group
sse|GB0007908733|SSE
standardchartered|GB0004082847|Standard Chartered, Standard Chartered Bank
# 151
technipfmc|GB00BDSFG982|TechnipFMC
vodafone|GB00BH4HKS39|Vodafone
eurobank|GRS323003012|Eurobank
hkex|HK0388045442|Hong Kong Exchanges and Clearing, HKEX
lenovo|HK0992009065|Lenovo
linkreit|HK0823032773|Link Real Estate Investment Trust, Link REIT
# 152
sunhungkai|HK0016000132|Sun Hung Kai Properties
otp|HU0000061726|OTP Bank
bankofireland|IE00BD1RP616|Bank of Ireland
kingspan|IE0004927939|Kingspan
perrigo|IE00BGH1M568|Perrigo
axisbank|INE238A01034|Axis Bank
# 153
tcs|INE467B01029|Tata Consultancy Services
credem|IT0003121677|Credito Emiliano, Credem
finecobank|IT0000072170|FinecoBank, FinecoBank Banca Fineco
leonardo|IT0003856405|Leonardo
moncler|IT0004965148|Moncler
nexi|IT0005366767|Nexi
# 154
posteitaliane|IT0003796171|Poste Italiane
unipol|IT0004810054|Unipol Gruppo, Unipol, Unipol Assicurazioni
glencore|JE00B4T3BW64|Glencore
canon|JP3242800005|Canon
chubuelectric|JP3526600006|Chubu Electric Power
fanuc|JP3802400006|Fanuc
# 155
fastretailing|JP3802300008|Fast Retailing
fujielectric|JP3820000002|Fuji Electric
honda|JP3854600008|Honda, Honda Motor, American Honda
hoya|JP3837800006|Hoya
ihi|JP3134800006|IHI
itochu|JP3143600009|Itochu
# 156
kddi|JP3496400007|KDDI
kyocera|JP3249600002|Kyocera
mhi|JP3900000005|Mitsubishi Heavy Industries
mitsubishielectric|JP3902400005|Mitsubishi Electric
mitsui|JP3893600001|Mitsui & Co
muratamanufacturing|JP3914400001|Murata Manufacturing
# 157
nec|JP3733000008|NEC
nintendo|JP3756600007|Nintendo
nomura|JP3762600009|Nomura
panasonic|JP3866800000|Panasonic
rakuten|JP3967200001|Rakuten
sbiholdings|JP3436120004|SBI Holdings
# 158
shimano|JP3358000002|Shimano
smccorp|JP3162600005|SMC
takedapharmaceutical|JP3463000004 US8740602052|Takeda, Takeda Pharmaceutical
tokiomarine|JP3910660004|Tokio Marine
trendmicro|JP3637300009|Trend Micro
kakao|KR7035720002|Kakao
# 159
kia|KR7000270009|Kia
ktcorp|KR7030200000|KT
naver|KR7035420009|Naver
nubank|KYG6683N1034|Nu Holdings, Nubank
arcelormittal|LU1598757687|ArcelorMittal
subsea7|LU0075646355|Subsea 7
# 160
americamovil|MXP001691213 US02390A1016|America Movil
banorte|MXP370711014|Grupo Financiero Banorte, Banorte
grupomexico|MXP370841019|Grupo Mexico
aercap|NL0000687663|AerCap
akzonobel|NL0013267909|Akzo Nobel
besi|NL0012866412|BE Semiconductor Industries, Besi
# 161
digi|NL0012294474|Digi Communications, RCS & RDS, Digi Romania
euronext|NL0006294274|Euronext
kpn|NL0000009082|KPN, Koninklijke KPN
nn|NL0010773842|NN Group
pepco|NL0015000AU7|Pepco Group
philips|NL0000009538|Philips, Koninklijke Philips
# 162
randstad|NL0000379121|Randstad
signify|NL0011821392|Signify, Philips Lighting
akerbp|NO0010345853|Aker BP
equinor|NO0010096985|Equinor, Statoil
salmar|NO0010310956|SalMar
telenor|NO0010063308|Telenor
# 163
varenergi|NO0011202772|Vår Energi
pekao|PLPEKAO00016|Bank Polska Kasa Opieki, Bank Pekao
pko|PLPKO0000016|PKO Bank Polski, PKO BP
edp|PTEDP0AM0009|EDP, EDP Energias de Portugal, Energias de Portugal, EDP Servicios Financieros Espana
galpenergia|PTGAL0AM0009|Galp, Galp Energia
jeronimomartins|PTJMT0AE0001|Jeronimo Martins
# 164
alrajhibank|SA0007879113|Al Rajhi Bank
saudiaramco|SA14TG012N13|Saudi Aramco, Saudi Arabian Oil
addtech|SE0014781795|Addtech
assaabloy|SE0007100581|Assa Abloy
atlascopco|SE0006886750 SE0006886768 SE0017486889|Atlas Copco
ericsson|SE0000108649 SE0000108656|Ericsson
# 165
essity|SE0009922164|Essity
hexagon|SE0000103699|Hexagon
investor|SE0015811963|Investor AB
sandvik|SE0000667891 US8002122013|Sandvik
volvo|SE0000115420 SE0000115446|Volvo
advanceautoparts|US00751Y1064|Advance Auto Parts
# 166
alaskaair|US0116591092|Alaska Air Group
anthropic|US03703U1079|Anthropic
bathbodyworks|US0708301041|Bath & Body Works
bentley|US08265T2087|Bentley Systems
biomarinpharmaceutical|US09061G1013|BioMarin Pharmaceutical
bny|US0640581007|Bank of New York Mellon, BNY
# 167
borgwarner|US0997241064|BorgWarner
celanese|US1508701034|Celanese, Celanese US
cemex|US1512908898|Cemex
corescientific|US21874A1060|Core Scientific
creditacceptance|US2253101016|Credit Acceptance
curtisswright|US2315611010|Curtiss-Wright
# 168
dentsplysirona|US24906P1093|Dentsply Sirona
dxctechnology|US23355L1061|DXC Technology, DXC
eastmanchemical|US2774321002|Eastman Chemical
enphaseenergy|US29355A1079|Enphase Energy
etsy|US29786A1060|Etsy
flowserve|US34354P1057|Flowserve
# 169
fmc|US3024913036|FMC
gap|US3647601083|Gap
hyundaimotor|USY384721251|Hyundai Motor
illumina|US4523271090|Illumina
infosys|US4567881085|Infosys
ipgphotonics|US44980X1090|IPG Photonics
# 170
kohls|US5002551043|Kohl's
lambweston|US5132721045|Lamb Weston
lattice|US5184151042|Lattice Semiconductor
leggettplatt|US5246601075|Leggett & Platt
lumentechnologies|US1567001060|Lumen Technologies
newell|US6512291062|Newell Brands
# 171
nov|US6370711011|NOV, National Oilwell Varco
organon|US68622V1061|Organon
performancefood|US71377A1034|Performance Food Group
pvh|US6936561009|PVH
qorvo|US74736K1016|Qorvo
qualys|US74758T3032|Qualys
# 172
rayonier|US7549071030|Rayonier
roberthalf|US7703231032|Robert Half
rocketlab|US7731211089|Rocket Lab
sea|US81141R1005|Sea
siriusxm|US82968B1035|Sirius XM
stifel|US8606301021|Stifel Financial
# 173
teleflex|US8793691069|Teleflex
tempusai|US88023B1035|Tempus AI
tetratech|US88162G1031|Tetra Tech
tripadvisor|US8969452015|Tripadvisor
underarmour|US9043111072|Under Armour
unum|US91529Y1064|Unum
# 174
veeva|US9224751084|Veeva Systems
vf|US9182041080|VF
viasat|US92552V1008|Viasat
vontier|US9288811014|Vontier
vornadorealtytrust|US9290421091|Vornado Realty Trust
westernunion|US9598021098|Western Union
# 175
whirlpool|US9633201069|Whirlpool
wiley|US9682232064|John Wiley & Sons, Wiley
woodward|US9807451037|Woodward
xerox|US9841211033|Xerox
zoom|US98980L1017|Zoom Communications, Zoom Video Communications
2genergy||2G Energy
# 176
abanca||Abanca, ABANCA Corporación Bancaria
adb||Asiatische Entwicklungsbank, Asian Development Bank, Asian Dev Bk Adb
adcb||Abu Dhabi Commercial Bank
afdb||Afrikanische Entwicklungsbank, African Development Bank
aiib||Asiatische Infrastrukturbank, Asian Infrastructure Investment Bank
albertsons||Albertsons, Albertsons Companies
# 177
ally||Ally Financial
amprion||Amprion
amrize||Amrize
angloamerican||Anglo American
aravel||Aravel Group
argenta||Argenta Spaarbank, Argenta
# 178
astaenergysolutions||Asta Energy Solutions
athora||Athora
atkinsrealis||AtkinsRéalis
baaderbank||Baader Bank
bajajfinance||Bajaj Finance
banijay||Banijay Entertainment
# 179
belfius||Belfius, Belfius Bank
bellcanada||Bell Canada
betathome||bet-at-home
bijoubrigitte||Bijou Brigitte
biorad||Bio-Rad, Bio-Rad Laboratories
bpifrance||Bpifrance
# 180
brookfield||Brookfield, Brookfield Asset Management
capitaland||CapitaLand, CapitaLand Investment
celltrion||Celltrion
charterhall||Charter Hall
chinadevelopmentbank||China Development Bank
cmacgm||CMA CGM
# 181
crelan||Crelan
dbj||Development Bank of Japan
desjardins||Desjardins, Fédération des caisses Desjardins du Québec
dexia||Dexia
dpworld||DP World
ebrd||Europäische Bank für Wiederaufbau und Entwicklung, European Bank for Reconstruction and Development, EBRD, Euro Bk Recon&Dev
# 182
efsf||EFSF, Europäische Finanzstabilisierungsfazilität, European Financial Stability Facility, European Financial Stability Fund
einhell||Einhell Germany, Einhell
eldoradogold||Eldorado Gold
elia||Elia, Elia Transmission Belgium
emaar||Emaar Properties
endeavourmining||Endeavour Mining
# 183
enexis||Enexis
esm||ESM, Europäischer Stabilitätsmechanismus, European Stability Mechanism
experian||Experian
femsa||Fomento Económico Mexicano, FEMSA
ferroviestato||Ferrovie dello Stato Italiane
finnair||Finnair
# 184
flex||Flex
grifols||Grifols
gxo||GXO Logistics
hapaglloyd||Hapag-Lloyd
heineken||Heineken
homepro||Home Product Center
# 185
ico||ICO, ICO Spanien, Instituto de Crédito Oficial
iliad||Iliad
ingrammicro||Ingram Micro
jreast||East Japan Railway
kazatomprom||Kazatomprom, National Atomic Company Kazatomprom
kongsberg||Kongsberg Gruppen, Kongsberg
# 186
krungthaicard||Krungthai Card
kuaishou||Kuaishou
kurita||Kurita Water Industries
labanquepostale||La Banque Postale
landsec||Land Securities, Landsec
lansforsakringar||Länsförsäkringar, Länsförsäkringar Hypotek
# 187
larsentoubro||Larsen & Toubro
lbank||L-Bank, L-Bank Bw Foerdbk
lfafoerderbankbayern||LfA Förderbank Bayern
lgenergysolution||LG Energy Solution
lkq||LKQ
loxam||Loxam
# 188
lumentum||Lumentum
macys||Macy's
mahle||Mahle
metlen||Metlen Energy & Metals
metso||Metso
mondi||Mondi
# 189
moog||Moog
mundys||Mundys
nbg||National Bank of Greece
nib||Nordische Investitionsbank, Nordic Investment Bank
nibc||NIBC, NIBC Bank
nrwbank||NRW.Bank
# 190
nwbbank||Nederlandse Waterschapsbank, NWB Bank
odido||Odido
omterra||Omterra
ooredoo||Ooredoo
opcorporate||OP Corporate Bank
orix||Orix
# 191
ormat||Ormat Technologies
rainbowrobotics||Rainbow Robotics
redeia||Redeia, Red Eléctrica
rentenbank||Rentenbank, Landwirtschaftliche Rentenbank
roblox||Roblox
saab||Saab
# 192
samsunglife||Samsung Life Insurance
shinhan||Shinhan Bank
sk||SK Inc
snam||Snam
spacex||SpaceX, Space Exploration Technologies
stada||Stada, Stada Arzneimittel
# 193
tcenergy||TC Energy
tdcnet||TDC Net
teck||Teck Resources
telkomindonesia||Telkom Indonesia, Telekomunikasi Indonesia
terna||Terna
tuicruises||TUI Cruises
# 194
umb||UMB Financial
uob||United Overseas Bank, UOB
vig||Vienna Insurance Group
viridien||Viridien
vwbank||Volkswagen Bank
weltbank||Weltbank, IDA (Weltbankgruppe), International Bank for Reconstruction and Development, International Bank for Reconstruction & Development
# 195
boersestuttgart||Boerse Stuttgart, Boerse Stuttgart Commodities
werderbremen||Werder Bremen
zf||ZF, ZF Friedrichshafen, ZF Europe
# 196
europa||Europa Versicherung
hannoversche||Hannoversche
lv1871||LV 1871
nuernberger||Nürnberger Versicherung
stuttgarter||Stuttgarter Versicherung
continentale||Continentale Versicherung
# 197
alteleipziger||Alte Leipziger
liechtensteinlife||Liechtenstein Life
interrisk||InterRisk
muenchenerverein||Münchener Verein
canadalife||Canada Life
ideal||IDEAL Versicherung
# 198
hdi||HDI
baloise||Baloise
barmeniagothaer||BarmeniaGothaer
dialog||Dialog Versicherung
swisslife||Swiss Life
devk||DEVK
# 199
huk24||HUK24
wgv||WGV
dela||DELA Lebensversicherungen
versicherungskammer||Versicherungskammer Bayern
svsparkassen||SV SparkassenVersicherung
# 200
swkbank||SWK Bank
fondsdepotbank||Fondsdepot Bank
bausparkassemainz||Bausparkasse Mainz, BKM
`;

/* ---------- Namen vergleichen ---------- */
// Rechtsformen und Füllwörter zählen nicht: „SAP SE“, „Sap“ und „SAP AG“ sind dieselbe Firma
const WEG = new Set(('ag aktiengesellschaft se sa sau nv bv ua plc inc pbc corp corporation company co kgaa kg gmbh eg ltd limited ulc llc lp spa ab abp publ as asa oyj socimi '
  + 'group grp groep gruppe holding holdings hldg hldgs the and und technology technologies').split(' '));
// Kurslisten und Fonds kürzen ab: „Philip Morris Intl“, „Lloyds Bk“
const KURZ = {intl: 'international', natl: 'national', bk: 'bank'};
// Zusätze am Ende: Aktiengattung („REGISTERED SHARES DL -,01“, „Class A“, „VZ O.N.“, „Pfd“, „GS“), Zweigstelle („London Branch“)
const GATTUNG = / (registered|regshs|inhaber|namens?|vinkulierte|bearer|ordinary|participating|pfd|prf|shares?|shs|dividend|acciones|actions|aktien|akt|act|aand|class|cl|reg|vz|st|dl|eo|on|adr|ads|sab de cv)\b.*$| (dr|gs|ord|gdr|cv|new)$/;
const ZWEIG = / (new york|[a-z]+) branch\b.*$/;
// Töchter, die nur Geld für die Firma aufnehmen: „BMW Finance N.V.“, „BP Capital Markets PLC“
const TOCHTER = / (fin|finan|finance|finanzas|financieringsmaatschappij|funding|emisiones|capital (markets|funding|international)|global markets)\b.*$/;
// Zinssatz und alles danach bei Anleihen in Fonds: „BNP Paribas SA 3.583%“, „Merck & Co FRN 4.29818%“
const ZINS = /(^|\s)(frn\b|\d+([.,]\d+)?\s?%).*$/;
// Andere Firmen, die ohne ihre Rechtsform oder ohne „&“ genauso heißen würden: EQT (Erdgas, USA) und die EQT AB, Metro (Kanada) und die Metro AG, PGE (Polen) und PG&E (USA)
const ANDERE = new Set(['eqt corp', 'metro inc', 'pge', 'pge sa']);
function norm(name) {
  let s = String(name ?? '').toLowerCase().replace(ZINS, '').replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/ø/g, 'o').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\.com\b/g, '').replace(/[.'’`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  if (ANDERE.has(s)) return '';
  // zwei verschiedene Firmen: Merck & Co. aus den USA und die Merck KGaA aus Darmstadt
  if (/^merck\b/.test(s)) return /\bco\b/.test(s) && !/\bkgaa\b/.test(s) ? 'merckus' : 'merckde';
  // ebenso die Porsche AG (Autos) und die Porsche Automobil Holding SE (Beteiligung an VW)
  if (/\bporsche\b/.test(s)) return /\b(se|automobil)\b/.test(s) ? 'porschese' : 'porscheag';
  const w = s.replace(/ (n v|b v|s a|a s)\b/g, m => ' ' + m.replace(/ /g, '')).replace(ZWEIG, '').replace(GATTUNG, '').replace(TOCHTER, '').split(' ').filter(x => x && !WEG.has(x)).map(x => Object.hasOwn(KURZ, x) ? KURZ[x] : x);
  if (w.length > 1 && /^[abc]$/.test(w[w.length - 1])) w.pop();  // „Nike B“, „Alphabet C“
  return w.join('');
}
const NACH_ISIN = new Map(), NACH_NAME = new Map();
let paket = 0;
for (const z of TABELLE.trim().split('\n')) {
  if (z[0] === '#') { paket = +z.slice(1); continue; }
  const [d, isins, namen] = z.split('|'), eigen = d[0] === '=';
  const e = {datei: eigen ? d.slice(1) : 'fa-' + d, paket: eigen ? 0 : paket, land: new Set()};
  for (const i of isins.split(' ')) if (i) { NACH_ISIN.set(i, e); e.land.add(i.slice(0, 2)); }
  for (const n of namen.split(',')) NACH_NAME.set(norm(n), e);
}
// Die ISIN der Aktie geht vor. Ist sie unbekannt, zählt der Name nur, wenn das Land zu den bekannten ISINs passt.
function finde(o) {
  const isin = typeof o?.isin === 'string' ? o.isin.toUpperCase() : '';
  if (NACH_ISIN.has(isin)) return NACH_ISIN.get(isin);
  const e = NACH_NAME.get(norm(o?.name));
  return e && (!isin || !e.land.size || e.land.has(isin.slice(0, 2))) ? e : null;
}

/* ---------- Zeichen ---------- */
const farbe = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.codePointAt(0)) % 360; return h; };
function buchstaben(name) {
  const w = String(name ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^A-Za-z0-9]+/).filter(Boolean);
  const k = w.filter(x => !WEG.has(x.toLowerCase())), t = k.length ? k : w;
  return ((t.length > 1 ? t[0][0] + t[1][0] : (t[0] || '?').slice(0, 2)) || '?').toUpperCase();
}
// Ein Paket wird geholt, sobald das erste Logo daraus gebraucht wird. Kommt es nicht an, versucht es die nächste Anzeige noch einmal.
const geholt = new Set();
function hole(n) {
  if (geholt.has(n)) return;
  geholt.add(n);
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  const v = document.documentElement.dataset.logos;  // nur auf der öffentlichen Seite (web/bauen.py): sonst bliebe nach einem Update das alte Paket im Browser
  l.href = `logos/firmen-${n}.css${v ? '?v=' + v : ''}`;
  l.onerror = () => { geholt.delete(n); l.remove(); };
  document.head.append(l);
}
// Logo als HTML oder '' (dann zeigt der Bereich seine eigenen Buchstaben)
function firma(o, cls) {
  const e = finde(o);
  if (!e) return '';
  if (e.paket) hole(e.paket);
  return `<span class="logo ${esc(cls)}">${e.paket ? `<i class="${e.datei}"></i>` : `<img src="logos/${esc(e.datei)}.webp" alt="" loading="lazy" decoding="async">`}</span>`;
}
// Logo oder Buchstaben, für Listen ohne eigene Buchstaben
const firmaZeichen = (o, cls) => firma(o, cls) || `<span class="logo mono ${esc(cls)}" style="--h:${farbe(o?.name)}" aria-hidden="true">${esc(buchstaben(o?.name))}</span>`;

// Logo eines Anbieters, wie es in seinen Angaben steht: „fa:Name“ meint einen Namen aus der Tabelle, alles andere eine Datei in logos/
const anbieterLogo = (logo, cls) => { const name = /^fa:(.+)/.exec(logo || '')?.[1]; return name ? firma({name}, cls) : logo ? `<span class="logo ${esc(cls)}"><img src="logos/${esc(logo)}.webp" alt="" loading="lazy" decoding="async"></span>` : ''; };
// Ohne Logo steht der Name in der Kachel, wenn nötig in zwei Zeilen
const namensschild = (name, cls, text = name) => `<span class="logo mono kvg schild ${esc(cls)}${text.length > 7 ? ' lang' : ''}" style="--h:${farbe(name)}" aria-hidden="true">${esc(text)}</span>`;

Object.assign(D(), {firma, firmaZeichen, anbieterLogo, namensschild});
})();
