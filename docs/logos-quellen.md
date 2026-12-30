# Firmenlogos: Quellen und Lizenzen

Die Logos von Unternehmen stehen neben ihrem Namen (Top Movers, Anleihen, Aktienanleihen, Fonds-Positionen, Vergleich). Welches Unternehmen welches Logo bekommt, legt die Tabelle in `firmen.js` fest.

- Die Bilder stehen zu je sechs in den Paketen `logos/firmen-1.css`, `logos/firmen-2.css` und so weiter, denn eine Fassung des Artifacts darf höchstens 512 Dateien haben. Die Seite holt ein Paket erst, wenn sie ein Logo daraus zeigt. In einem Paket steht pro Logo eine Zeile: `.fa-kürzel{background-image:url(data:image/webp;base64,…)}`.
- Neues Logo: als WebP (höchstens 320 × 128 Pixel, weißer Grund, ohne Rand) in ein neues Paket schreiben oder in eines mit weniger als sechs Logos, in `firmen.js` unter dieser Paketnummer eintragen und hier eine Zeile ergänzen. Was zusammen gezeigt wird, gehört in dasselbe Paket.
- Aufgenommen ist, was Wikimedia Commons als gemeinfrei oder CC0 führt, meist weil das Logo nur aus Schrift und einfachen Formen besteht. Geprüft am 22.12.2026, die Versicherer am 30.12.2026.
- Das Logo von Nvidia steht dort unter der Apache-Lizenz 2.0.
- Seit dem 30.12.2026 kommen auch Logos unter CC BY-SA 4.0 dazu, wenn das Unternehmen sie erkennbar selbst hochgeladen hat oder sie nur aus Schrift und einfachen Formen bestehen. Dafür müssen Datei, Urheber, Lizenz und die Änderung (zugeschnitten und verkleinert) genannt sein: im Fuß der Seite unter „Firmenlogos“, in `logos/LIZENZEN.txt` und hier in der letzten Spalte (`CC BY-SA 4.0, Urheber`). `tests/web/test_bauen.py` prüft das.
- Quelle „Commons“: Das Vorschaubild von Wikimedia Commons wurde geladen, auf weißen Grund gesetzt, ohne Rand zugeschnitten und verkleinert. Ein gleichmäßig hellgrauer Hintergrund (CATL, Compass Group) wurde dabei weiß.
- Quelle „Paket“: Die Zeichnung stammt aus einem der npm-Pakete `@thesvg/icons` 4.1.8 (MIT), `brands-logo` 1.0.3 (MIT) oder `@iconify-json/logos` 1.2.21 (CC0). Sie wurde von Hand mit dem Bild bei Wikimedia Commons verglichen: Es ist dasselbe Logo, die Farben können abweichen.
- „Teil oder andere Anordnung“ heißt: Gezeigt ist nur das Zeichen oder ein Teil des Schriftzugs, oder Zeichen und Schrift stehen anders zueinander. Geprüft wurde das am Seitenverhältnis gegenüber dem Bild bei Wikimedia Commons.
- Das Logo von VW und Mercedes-Benz ist das Zeichen der Automarke, nicht der Schriftzug des Konzerns.
- Die Lizenztexte liegen in `logos/LIZENZEN.txt`.
- Marken bleiben Marken: Die Logos kennzeichnen nur das jeweilige Unternehmen und stehen nicht für eine Partnerschaft.

| Kürzel | Unternehmen | Gezeigt | Quelle | Eintrag bei Wikimedia Commons | Lizenz dort |
| --- | --- | --- | --- | --- | --- |
| fa-1und1 | 1&1 | ganzes Logo | Commons | 1&1 logo.svg | gemeinfrei |
| fa-2genergy | 2G Energy | ganzes Logo | Commons | 2G Energy Logo.svg | gemeinfrei |
| fa-3m | 3M | ganzes Logo | Paket | 3M wordmark.svg | gemeinfrei |
| fa-aarealbank | Aareal Bank | ganzes Logo | Commons | Aareal Bank logo.svg | gemeinfrei |
| fa-abanca | Abanca | ganzes Logo | Commons | Abanca logo.svg | gemeinfrei |
| fa-abb | ABB | ganzes Logo | Commons | ABB logo.svg | gemeinfrei |
| fa-abbottlaboratories | Abbott Laboratories | ganzes Logo | Commons | Abbott Laboratories 2025 logo.svg | gemeinfrei |
| fa-abbvie | AbbVie | ganzes Logo | Commons | AbbVie logo.svg | gemeinfrei |
| fa-abnamro | ABN AMRO | ganzes Logo | Commons | ABN AMRO logo.svg | gemeinfrei |
| fa-accenture | Accenture | ganzes Logo | Commons | Accenture.svg | gemeinfrei |
| fa-accor | Accor | ganzes Logo | Commons | Logo Accor.png | gemeinfrei |
| fa-adb | Asiatische Entwicklungsbank | ganzes Logo | Commons | ADB logo & wordmark.svg | gemeinfrei |
| fa-adcb | Abu Dhabi Commercial Bank | ganzes Logo | Commons | Abu Dhabi Commercial Bank logo.svg | gemeinfrei |
| fa-addtech | Addtech | ganzes Logo | Commons | Addtech logo.svg | gemeinfrei |
| fa-adecco | Adecco | ganzes Logo | Commons | Adecco logo.svg | gemeinfrei |
| fa-adesso | adesso | ganzes Logo | Commons | Adesso AG logo.svg | gemeinfrei |
| fa-adidas | Adidas | ganzes Logo | Paket | Adidas 2022 logo.svg | gemeinfrei |
| fa-adobe | Adobe | ganzes Logo | Paket | Adobe Corporate wordmark.svg | gemeinfrei |
| fa-adp | Automatic Data Processing | ganzes Logo | Paket | Automatic Data Processing (logo).svg | gemeinfrei |
| fa-adtran | Adtran | ganzes Logo | Commons | Adtran Logo 2022.svg | gemeinfrei |
| fa-advanceautoparts | Advance Auto Parts | ganzes Logo | Commons | Advance Auto Parts logo 2024.svg | gemeinfrei |
| fa-advantest | Advantest | ganzes Logo | Commons | ADVANTEST company logos.svg | gemeinfrei |
| fa-adyen | Adyen | ganzes Logo | Paket | Adyen Corporate Logo.svg | gemeinfrei |
| fa-aedifica | Aedifica | ganzes Logo | Commons | Aedifica logo.svg | gemeinfrei |
| fa-aegon | Aegon | ganzes Logo | Commons | Aegon Logo 2023.svg | gemeinfrei |
| fa-aena | Aena | ganzes Logo | Commons | Aena Logo New.svg | gemeinfrei |
| fa-aercap | AerCap | ganzes Logo | Commons | AerCap logo.svg | gemeinfrei |
| fa-aes | AES | ganzes Logo | Commons | AES Corporation logo.svg | gemeinfrei |
| fa-afdb | Afrikanische Entwicklungsbank | ganzes Logo | Commons | Logo Afrikanische Entwicklungsbank.svg | gemeinfrei |
| fa-ageas | Ageas | ganzes Logo | Commons | Ageas.svg | gemeinfrei |
| fa-agilent | Agilent | ganzes Logo | Commons | Agilent Technologies-Logo.svg | gemeinfrei |
| fa-agnicoeaglemines | Agnico Eagle Mines | ganzes Logo | Commons | Agnico-Eagle.svg | gemeinfrei |
| fa-aholddelhaize | Ahold Delhaize | ganzes Logo | Commons | Ahold Delhaize.svg | gemeinfrei |
| fa-aia | AIA | ganzes Logo | Commons | AIA wordmark logo.svg | gemeinfrei |
| fa-aig | American International Group | ganzes Logo | Commons | AIG logo.svg | gemeinfrei |
| fa-aiib | Asiatische Infrastrukturbank | ganzes Logo | Commons | AIIB logo.svg | gemeinfrei |
| fa-airbnb | Airbnb | ganzes Logo | Commons | Airbnb Logo Bélo.svg | gemeinfrei |
| fa-airbus | Airbus | ganzes Logo | Paket | Airbus Logo 2017.svg | gemeinfrei |
| fa-airfranceklm | Air France-KLM | ganzes Logo | Commons | Air France KLM Group logo.svg | gemeinfrei |
| fa-airliquide | Air Liquide | ganzes Logo | Commons | Air Liquide - logo (France, 2017).svg | gemeinfrei |
| fa-airproductschemicals | Air Products & Chemicals | ganzes Logo | Commons | Logo Air Products.svg | gemeinfrei |
| fa-aixtron | Aixtron | ganzes Logo | Commons | Aixtron Logo.svg | gemeinfrei |
| fa-akamai | Akamai | ganzes Logo | Commons | Akamai-2025.svg | gemeinfrei |
| fa-akerbp | Aker BP | ganzes Logo | Commons | AkerBP.svg | gemeinfrei |
| fa-akzonobel | Akzo Nobel | ganzes Logo | Commons | AkzoNobel.svg | gemeinfrei |
| fa-alaskaair | Alaska Air Group | ganzes Logo | Commons | Alaska Air Group.svg | gemeinfrei |
| fa-albemarle | Albemarle | ganzes Logo | Commons | Albermarle Corporation.svg | gemeinfrei |
| fa-albertsons | Albertsons | ganzes Logo | Commons | Albertsons Companies (logo).png | gemeinfrei |
| fa-alcon | Alcon | ganzes Logo | Commons | Alcon Logo 2019.svg | gemeinfrei |
| fa-alibaba | Alibaba | ganzes Logo | Commons | Alibaba en logo.svg | gemeinfrei |
| fa-aligntech | Align Technology | ganzes Logo | Commons | Align Technology logo.svg | gemeinfrei |
| fa-alliantenergy | Alliant Energy | ganzes Logo | Commons | Alliant Energy logo.svg | gemeinfrei |
| fa-allianz | Allianz | ganzes Logo | Paket | Allianz.svg | gemeinfrei |
| fa-allstate | Allstate | ganzes Logo | Commons | Allstate wordmark.svg | gemeinfrei |
| fa-ally | Ally Financial | ganzes Logo | Commons | Ally Financial.svg | gemeinfrei |
| fa-alphabet | Alphabet | ganzes Logo | Paket | Alphabet Inc Logo 2015.svg | gemeinfrei |
| fa-alrajhibank | Al Rajhi Bank | ganzes Logo | Commons | Al Rajhi Bank Logo.svg | gemeinfrei |
| fa-alstom | Alstom | ganzes Logo | Commons | Alstom logo.svg | gemeinfrei |
| fa-altria | Altria | ganzes Logo | Commons | Altria Group.svg | gemeinfrei |
| fa-alzchem | AlzChem | ganzes Logo | Commons | Alzchem Logo.svg | gemeinfrei |
| fa-amadeus | Amadeus | ganzes Logo | Commons | Amadeus Organization logo 2024.svg | CC0 |
| fa-amadeusfire | Amadeus FiRe | ganzes Logo | Commons | Amadeus Fire Logo 2024.svg | gemeinfrei |
| fa-amazon | Amazon | ganzes Logo | Paket | Amazon 2024.svg | gemeinfrei |
| fa-amcor | Amcor | ganzes Logo | Commons | Amcor logo.svg | gemeinfrei |
| fa-amd | Advanced Micro Devices | ganzes Logo | Paket | AMD Logo.svg | gemeinfrei |
| fa-ameren | Ameren | ganzes Logo | Commons | Ameren logo.svg | gemeinfrei |
| fa-americamovil | America Movil | ganzes Logo | Commons | Logo de América Móvil.svg | gemeinfrei |
| fa-americanelectricpower | American Electric Power | ganzes Logo | Commons | AEP logo.svg | gemeinfrei |
| fa-americantower | American Tower | ganzes Logo | Commons | American Tower Corporation logo.svg | gemeinfrei |
| fa-americanwaterworks | American Water Works | ganzes Logo | Commons | American Water Works Company Logo.svg | gemeinfrei |
| fa-ameriprise | Ameriprise Financial | ganzes Logo | Paket | Ameriprise Financial logo.svg | gemeinfrei |
| fa-ametek | Ametek | ganzes Logo | Commons | Ametek-Logo.svg | gemeinfrei |
| fa-amex | American Express | ganzes Logo | Paket | American Express logo (2018).svg | gemeinfrei |
| fa-amgen | Amgen | ganzes Logo | Commons | Amgen.svg | gemeinfrei |
| fa-amphenol | Amphenol | ganzes Logo | Commons | Logo Amphenol.svg | gemeinfrei |
| fa-amprion | Amprion | ganzes Logo | Commons | Amprion logo.svg | gemeinfrei |
| fa-amrize | Amrize | ganzes Logo | Commons | Amrize Logo 2025.svg | gemeinfrei |
| fa-analogdevices | Analog Devices | ganzes Logo | Commons | Analog Devices Logo.svg | gemeinfrei |
| fa-andritz | Andritz | ganzes Logo | Commons | Andritz Logo.svg | gemeinfrei |
| fa-angloamerican | Anglo American | ganzes Logo | Commons | Anglo American logo.JPG | gemeinfrei |
| fa-anheuserbuschinbev | AB InBev | ganzes Logo | Commons | Anheuser-Busch InBev - logo (Belgium, 2022-).svg | gemeinfrei |
| fa-anthropic | Anthropic | ganzes Logo | Commons | Anthropic logo.svg | gemeinfrei |
| fa-anz | ANZ | ganzes Logo | Commons | ANZ-Logo-2009.svg | gemeinfrei |
| fa-aon | Aon | ganzes Logo | Commons | Aon Corporation logo.svg | gemeinfrei |
| fa-aosmith | A. O. Smith | ganzes Logo | Commons | AO Smith logo.svg | gemeinfrei |
| fa-apollo | Apollo Global Management | ganzes Logo | Commons | Apollo Global Management logo.svg | gemeinfrei |
| fa-apple | Apple | ganzes Logo | Paket | Apple logo black.svg | gemeinfrei |
| fa-appliedmaterials | Applied Materials | ganzes Logo | Commons | Applied Materials Logo.svg | gemeinfrei |
| fa-aptiv | Aptiv | ganzes Logo | Commons | Aptiv logo.svg | gemeinfrei |
| fa-aravel | Aravel Group | ganzes Logo | Commons | Aravel Group Logo 2026.svg | gemeinfrei |
| fa-arcelormittal | ArcelorMittal | ganzes Logo | Commons | Arcelor Mittal.svg | gemeinfrei |
| fa-archerdanielsmidland | Archer Daniels Midland | ganzes Logo | Commons | Archer Daniels Midland logo.svg | gemeinfrei |
| fa-argenta | Argenta Spaarbank | ganzes Logo | Commons | Argenta logo.svg | gemeinfrei |
| fa-argenx | argenx | ganzes Logo | Commons | Argenx.svg | gemeinfrei |
| fa-aristanetworks | Arista Networks | ganzes Logo | Commons | Arista-networks-logo.svg | gemeinfrei |
| fa-arm | Arm | ganzes Logo | Commons | Arm logo 2025.svg | gemeinfrei |
| fa-aroundtown | Aroundtown | ganzes Logo | Commons | Aroundtown SA logo.svg | gemeinfrei |
| fa-asminternational | ASM International | ganzes Logo | Commons | ASM Logo.svg | gemeinfrei |
| fa-asml | ASML | ganzes Logo | Paket | ASML Holding N.V. logo.svg | gemeinfrei |
| fa-asrnederland | ASR Nederland | ganzes Logo | Commons | ASR Nederland logo 2024.svg | gemeinfrei |
| fa-assaabloy | Assa Abloy | ganzes Logo | Commons | Assa Abloy.svg | gemeinfrei |
| fa-astaenergysolutions | Asta Energy Solutions | ganzes Logo | Commons | Asta Energy Solutions Logo 2014.svg | gemeinfrei |
| fa-astrazeneca | AstraZeneca | ganzes Logo | Commons | Astrazeneca text logo.svg | gemeinfrei |
| fa-atevia | Atevia | ganzes Logo | Commons | Atevia logo.svg | gemeinfrei |
| fa-athora | Athora | ganzes Logo | Commons | Logo Athora.svg | gemeinfrei |
| fa-atkinsrealis | AtkinsRéalis | ganzes Logo | Commons | AtkinsRéalis logo.svg | gemeinfrei |
| fa-atlascopco | Atlas Copco | ganzes Logo | Commons | Atlas-Copco-Logo.svg | gemeinfrei |
| fa-atlassian | Atlassian | ganzes Logo | Commons | Atlassian-logo.svg | gemeinfrei |
| fa-atmosenergy | Atmos Energy | ganzes Logo | Commons | Atmos Energy Logo.svg | gemeinfrei |
| fa-atos | Atos | ganzes Logo | Commons | Atos Group Logo.svg | gemeinfrei |
| fa-ats | AT&S | ganzes Logo | Commons | AT&S Logo.svg | gemeinfrei |
| fa-att | AT&T | ganzes Logo | Paket | AT&T logo 2016.svg | gemeinfrei |
| fa-aumovio | Aumovio SE | ganzes Logo | Commons | Aumovio Logo 2025.svg | gemeinfrei |
| fa-aurubis | Aurubis | ganzes Logo | Commons | Aurubis-Logo.svg | gemeinfrei |
| fa-auto1 | Auto1 Group | ganzes Logo | Commons | Auto1 Group logo.svg | gemeinfrei |
| fa-autodesk | Autodesk | ganzes Logo | Commons | Autodesk Logo 2021.svg | gemeinfrei |
| fa-autostrade | Autostrade per l'Italia | ganzes Logo | Commons | Autostrade per l'Italia logo 2024.svg | gemeinfrei |
| fa-autotrader | Auto Trader Group | ganzes Logo | Commons | AutoTrader logo.svg | gemeinfrei |
| fa-autozone | AutoZone | Teil oder andere Anordnung | Paket | Logo of AutoZone.png | gemeinfrei |
| fa-avalonbay | AvalonBay | ganzes Logo | Commons | Avalon-Bay-logo.jpg | gemeinfrei |
| fa-averydennison | Avery Dennison | ganzes Logo | Commons | Avery Dennison logo red.svg | gemeinfrei |
| fa-aviva | Aviva | ganzes Logo | Commons | Aviva Logo.svg | gemeinfrei |
| fa-axa | AXA | ganzes Logo | Paket | AXA Logo.svg | gemeinfrei |
| fa-axisbank | Axis Bank | ganzes Logo | Commons | AXISBank Logo.svg | gemeinfrei |
| fa-axonenterprise | Axon Enterprise | ganzes Logo | Commons | AXON Company logo.svg | gemeinfrei |
| fa-b3 | B3 | ganzes Logo | Commons | Logotipo da B3.svg | gemeinfrei |
| fa-baaderbank | Baader Bank | ganzes Logo | Commons | Baader Bank logo.svg | gemeinfrei |
| fa-babcockinternational | Babcock International | ganzes Logo | Commons | Babcock Logo 2025.svg | gemeinfrei |
| fa-baesystems | BAE Systems | ganzes Logo | Commons | BAE Systems logo.svg | gemeinfrei |
| fa-bajajfinance | Bajaj Finance | ganzes Logo | Commons | Bajaj Finance Logo.svg | gemeinfrei |
| fa-bakerhughes | Baker Hughes | ganzes Logo | Commons | Baker Hughes logo.svg | gemeinfrei |
| fa-ball | Ball Corporation | ganzes Logo | Commons | Ball Corporation logo 2024.svg | gemeinfrei |
| fa-banijay | Banijay Entertainment | ganzes Logo | Commons | BANIJAY ENTERTAINMENT LOGO.png | gemeinfrei |
| fa-bankaustria | Bank Austria | ganzes Logo | Commons | Bank Austria logo.svg | gemeinfrei |
| fa-bankinter | Bankinter | ganzes Logo | Commons | Bankinter.svg | gemeinfrei |
| fa-bankjuliusbaer | Julius Bär | ganzes Logo | Commons | Julius Bär Logo.svg | gemeinfrei |
| fa-bankofireland | Bank of Ireland | ganzes Logo | Commons | Bank of Ireland Logo 2020.svg | gemeinfrei |
| fa-banorte | Grupo Financiero Banorte | ganzes Logo | Commons | Banorte logo.svg | gemeinfrei |
| fa-barclays | Barclays | ganzes Logo | Commons | Barclays wordmark.svg | gemeinfrei |
| fa-barrick | Barrick Mining | ganzes Logo | Commons | Barrick Gold logo.svg | gemeinfrei |
| fa-basf | BASF | ganzes Logo | Commons | BASF-Logo bw.svg | gemeinfrei |
| fa-basilea | Basilea Pharmaceutica | ganzes Logo | Commons | Logo Basilea.svg | gemeinfrei |
| fa-bat | British American Tobacco | ganzes Logo | Commons | Bat logo20.svg | gemeinfrei |
| fa-bathbodyworks | Bath & Body Works | ganzes Logo | Commons | Bath & Body Works logo.svg | gemeinfrei |
| fa-baxterinternational | Baxter International | ganzes Logo | Commons | Baxter.svg | gemeinfrei |
| fa-bayer | Bayer | ganzes Logo | Paket | Logo Bayer.svg | gemeinfrei |
| fa-bayernlb | BayernLB | ganzes Logo | Commons | Bayernlb-logo.svg | gemeinfrei |
| fa-baywa | BayWa | ganzes Logo | Commons | BayWa Logo.svg | gemeinfrei |
| fa-bbbiotech | BB Biotech | ganzes Logo | Commons | BB Biotech Logo 2022.svg | gemeinfrei |
| fa-bbva | BBVA | ganzes Logo | Paket | BBVA logo 2025.svg | gemeinfrei |
| fa-bechtle | Bechtle | ganzes Logo | Commons | Logo Bechtle.svg | gemeinfrei |
| fa-bectondickinson | Becton Dickinson | ganzes Logo | Commons | BD (company) logo.svg | gemeinfrei |
| fa-befesa | Befesa | ganzes Logo | Commons | Befesa-Logo.svg | gemeinfrei |
| fa-beiersdorf | Beiersdorf | ganzes Logo | Commons | Beiersdorf Logo.svg | gemeinfrei |
| fa-belfius | Belfius | ganzes Logo | Commons | Belfius.svg | gemeinfrei |
| fa-belimo | Belimo | ganzes Logo | Commons | Belimo-Logo.svg | gemeinfrei |
| fa-bellcanada | Bell Canada | ganzes Logo | Commons | Bell logo.svg | gemeinfrei |
| fa-bentley | Bentley Systems | ganzes Logo | Commons | Bentley Systems wordmark.svg | gemeinfrei |
| fa-berkshirehathaway | Berkshire Hathaway | ganzes Logo | Commons | Berkshire-Hathaway-Logo.svg | gemeinfrei |
| fa-bertrandt | Bertrandt | ganzes Logo | Commons | Bertrandt logo.svg | gemeinfrei |
| fa-besi | BE Semiconductor Industries | ganzes Logo | Commons | BE Semiconductor (Besi).svg | gemeinfrei |
| fa-bestbuy | Best Buy | ganzes Logo | Paket | Best Buy logo 2018.svg | gemeinfrei |
| fa-betathome | bet-at-home | ganzes Logo | Commons | Bet-at-home logo.svg | gemeinfrei |
| fa-bhartiairtel | Bharti Airtel | ganzes Logo | Commons | Airtel logo.svg | gemeinfrei |
| fa-bhp | BHP | ganzes Logo | Commons | BHP 2017 logo.svg | gemeinfrei |
| fa-bijoubrigitte | Bijou Brigitte | ganzes Logo | Commons | Bijou Brigitte logo 2013.png | gemeinfrei |
| fa-bilfinger | Bilfinger | ganzes Logo | Commons | Bilfinger 2012.jpg | gemeinfrei |
| fa-biogen | Biogen | ganzes Logo | Commons | Biogen logo.svg | gemeinfrei |
| fa-biomarinpharmaceutical | BioMarin Pharmaceutical | ganzes Logo | Commons | BioMarin logo.svg | gemeinfrei |
| fa-biorad | Bio-Rad | ganzes Logo | Commons | Bio-Rad Laboratories Logo.svg | gemeinfrei |
| fa-biotechne | Bio-Techne | ganzes Logo | Commons | Bio-Techne logo.svg | gemeinfrei |
| fa-blackberry | BlackBerry | ganzes Logo | Commons | Blackberry Logo.svg | gemeinfrei |
| fa-blackrock | BlackRock | ganzes Logo | Paket | BlackRock wordmark.svg | gemeinfrei |
| fa-blackstone | Blackstone | ganzes Logo | Commons | The Blackstone Group logo (2).svg | gemeinfrei |
| fa-block | Block | ganzes Logo | Commons | Block-lockup black.svg | gemeinfrei |
| fa-bloomenergy | Bloom Energy | ganzes Logo | Commons | Bloom Energy logo.svg | gemeinfrei |
| fa-bmo | Bank of Montreal | ganzes Logo | Commons | BMO Logo.svg | gemeinfrei |
| fa-bmw | BMW | ganzes Logo | Commons | BMW logo (gray).svg | gemeinfrei |
| fa-bngbank | BNG Bank | ganzes Logo | Commons | BNG Bank logo 2024.svg | gemeinfrei |
| fa-bnp | BNP Paribas | ganzes Logo | Paket | BNP Paribas.svg | gemeinfrei |
| fa-bny | Bank of New York Mellon | ganzes Logo | Commons | BNY logo 2024.svg | gemeinfrei |
| fa-boeing | Boeing | ganzes Logo | Paket | Boeing full logo.svg | gemeinfrei |
| fa-boersestuttgart | Boerse Stuttgart Group | ganzes Logo | Commons | Boerse Stuttgart Group Logo 2024.svg | gemeinfrei |
| fa-bofa | Bank of America | Teil oder andere Anordnung | Paket | Bank of America logo.svg | gemeinfrei |
| fa-booking | Booking Holdings | ganzes Logo | Commons | Logo of Booking Holdings Inc,(lock up, stacked with Brands, full color).PNG | gemeinfrei |
| fa-borgwarner | BorgWarner | ganzes Logo | Commons | BorgWarner Logo Dark Blue (1).svg | gemeinfrei |
| fa-borussiadortmund | Borussia Dortmund | ganzes Logo | Commons | Borussia Dortmund logo.svg | gemeinfrei |
| fa-bosch | Bosch | ganzes Logo | Commons | Bosch-logo.svg | gemeinfrei |
| fa-bostonscientific | Boston Scientific | ganzes Logo | Commons | Boston Scientific Logo.svg | gemeinfrei |
| fa-bouygues | Bouygues | ganzes Logo | Commons | Bouygues logo.svg | gemeinfrei |
| fa-bp | BP | ganzes Logo | Commons | Bp textlogo.svg | gemeinfrei |
| fa-bpifrance | Bpifrance | ganzes Logo | Commons | Bpifrance logo.svg | gemeinfrei |
| fa-brenntag | Brenntag | ganzes Logo | Commons | Brenntag Logo 2022.svg | gemeinfrei |
| fa-bristolmyerssquibb | Bristol-Myers Squibb | ganzes Logo | Commons | Bristol-Myers Squibb logo (2020).svg | gemeinfrei |
| fa-broadcom | Broadcom | Teil oder andere Anordnung | Paket | Broadcom logo (2016-present).svg | gemeinfrei |
| fa-broadridge | Broadridge Financial Solutions | ganzes Logo | Commons | Broadridge Financial Solutions Logo.svg | gemeinfrei |
| fa-brookfield | Brookfield | ganzes Logo | Commons | Brookfield Asset Management logo.svg | gemeinfrei |
| fa-btgroup | BT Group | ganzes Logo | Commons | BT Group 2022.svg | gemeinfrei |
| fa-bunge | Bunge | ganzes Logo | Commons | Bunge Limited Logo.svg | gemeinfrei |
| fa-bxp | BXP | ganzes Logo | Commons | Bxp boston logo.png | gemeinfrei |
| fa-byd | BYD | ganzes Logo | Commons | BYD Company, Ltd. - Logo.svg | gemeinfrei |
| fa-cadence | Cadence | ganzes Logo | Commons | Cadence-Logo.svg | gemeinfrei |
| fa-caimmo | CA Immo | ganzes Logo | Commons | CA Immo logo.svg | gemeinfrei |
| fa-caixabank | CaixaBank | ganzes Logo | Commons | Logo CaixaBank.svg | gemeinfrei |
| fa-cameco | Cameco | ganzes Logo | Commons | Cameco Logo.svg | gemeinfrei |
| fa-campbells | Campbell's | ganzes Logo | Commons | Campbell's 2021.svg | gemeinfrei |
| fa-cancom | Cancom | ganzes Logo | Commons | Cancom logo.svg | gemeinfrei |
| fa-canon | Canon | ganzes Logo | Commons | Canon wordmark.svg | gemeinfrei |
| fa-capgemini | Capgemini | ganzes Logo | Commons | Capgemini 201x logo.svg | gemeinfrei |
| fa-capitaland | CapitaLand | ganzes Logo | Commons | CapitaLand Logo.svg | gemeinfrei |
| fa-capitalone | Capital One | ganzes Logo | Paket | Capital One logo.svg | gemeinfrei |
| fa-cardinalhealth | Cardinal Health | ganzes Logo | Paket | Cardinal Health Logo.svg | gemeinfrei |
| fa-carlsberg | Carlsberg | ganzes Logo | Commons | Carlsberg Group.png | gemeinfrei |
| fa-carlzeissmeditec | Carl Zeiss Meditec | ganzes Logo | Commons | Zeiss logo.svg | gemeinfrei |
| fa-carmax | CarMax | ganzes Logo | Commons | CarMax New Logo.svg | gemeinfrei |
| fa-carrier | Carrier | ganzes Logo | Commons | Logo of the Carrier Corporation.svg | gemeinfrei |
| fa-castellum | Castellum | ganzes Logo | Commons | Castellum logo.svg | gemeinfrei |
| fa-caterpillar | Caterpillar | ganzes Logo | Commons | Caterpillar logo.svg | gemeinfrei |
| fa-catl | CATL | ganzes Logo | Commons | Contemporary Amperex Technology (2024) logo.jpg | gemeinfrei |
| fa-cboe | Cboe Global Markets | ganzes Logo | Commons | Cboe Global Markets Logo.svg | gemeinfrei |
| fa-cbre | CBRE | ganzes Logo | Commons | CBRE Group.svg | gemeinfrei |
| fa-cdw | CDW | ganzes Logo | Commons | CDW Logo.svg | gemeinfrei |
| fa-ceconomy | Ceconomy | ganzes Logo | Commons | Ceconomy Logo 2025.svg | gemeinfrei |
| fa-celanese | Celanese | ganzes Logo | Commons | Logo Celanese.svg | gemeinfrei |
| fa-cellnextelecom | Cellnex Telecom | ganzes Logo | Commons | Cellnex Telecom logo.svg | gemeinfrei |
| fa-celltrion | Celltrion | ganzes Logo | Commons | Celltrion logo.png | gemeinfrei |
| fa-cemex | Cemex | ganzes Logo | Commons | Cemex logo 2023.png | gemeinfrei |
| fa-cencora | Cencora | ganzes Logo | Commons | Cencora logo.png | gemeinfrei |
| fa-centene | Centene | ganzes Logo | Commons | Centene Corporation Logo.svg | gemeinfrei |
| fa-centerpointenergy | CenterPoint Energy | ganzes Logo | Commons | CenterPoint Energy logo.svg | gemeinfrei |
| fa-cewe | CEWE | ganzes Logo | Commons | Cewe logo.svg | gemeinfrei |
| fa-cez | CEZ | ganzes Logo | Commons | ČEZ logo.svg | gemeinfrei |
| fa-cfindustries | CF Industries | ganzes Logo | Commons | CF Industries New Logo.svg | gemeinfrei |
| fa-charlesriver | Charles River Laboratories | ganzes Logo | Commons | Charles River Laboratories Logo.svg | gemeinfrei |
| fa-charter | Charter Communications | ganzes Logo | Commons | Charter Communications Logo.svg | gemeinfrei |
| fa-charterhall | Charter Hall | ganzes Logo | Commons | Charter Hall.png | gemeinfrei |
| fa-checkpoint | Check Point | ganzes Logo | Commons | Check Point logo 2022.svg | gemeinfrei |
| fa-chevron | Chevron | ganzes Logo | Paket | Chevron Logo.svg | gemeinfrei |
| fa-chinadevelopmentbank | China Development Bank | ganzes Logo | Commons | PRC China Development Bank (CDB) logo.svg | gemeinfrei |
| fa-chrobinson | C. H. Robinson | ganzes Logo | Commons | C. H. Robinson logo.svg | gemeinfrei |
| fa-chubb | Chubb | ganzes Logo | Commons | Chubb-Limited-logo.svg | gemeinfrei |
| fa-chubuelectric | Chubu Electric Power | ganzes Logo | Commons | CHUBU Electric Power logo.svg | gemeinfrei |
| fa-cintas | Cintas | ganzes Logo | Commons | Cintas-Logo.SVG | gemeinfrei |
| fa-cisco | Cisco | ganzes Logo | Paket | Cisco logo blue 2016.svg | gemeinfrei |
| fa-citi | Citigroup | ganzes Logo | Paket | Citi logo March 2023.svg | gemeinfrei |
| fa-citizensfinancial | Citizens Financial Group | ganzes Logo | Commons | Citizens Financial Group logo.svg | gemeinfrei |
| fa-clorox | Clorox | ganzes Logo | Commons | The Clorox Company logo, 2021.svg | gemeinfrei |
| fa-cloudflare | Cloudflare | ganzes Logo | Commons | Cloudflare Logo.svg | gemeinfrei |
| fa-cmacgm | CMA CGM | ganzes Logo | Commons | CMA CGM logo.svg | gemeinfrei |
| fa-cme | CME | ganzes Logo | Paket | CME Group Logo.svg | gemeinfrei |
| fa-cocacola | Coca-Cola | Teil oder andere Anordnung | Paket | The Coca-Cola Company (2020).svg | gemeinfrei |
| fa-coface | Coface | ganzes Logo | Commons | Logo Coface-2022.jpg | gemeinfrei |
| fa-cognizant | Cognizant | ganzes Logo | Commons | Cognizant logo 2022.svg | gemeinfrei |
| fa-coinbase | Coinbase | ganzes Logo | Commons | Coinbase.svg | gemeinfrei |
| fa-colgate | Colgate-Palmolive | ganzes Logo | Paket | Colgate-Palmolive (2025).svg | gemeinfrei |
| fa-coloplast | Coloplast | ganzes Logo | Commons | Coloplast logo.jpeg | gemeinfrei |
| fa-comcast | Comcast | ganzes Logo | Paket | Comcast.svg | gemeinfrei |
| fa-comfortsystems | Comfort Systems USA | ganzes Logo | Commons | Comfort Systems USA logo.svg | gemeinfrei |
| fa-compassgroup | Compass Group | ganzes Logo | Commons | Compass Group logo.jpeg | gemeinfrei |
| fa-computacenter | Computacenter | ganzes Logo | Commons | Computacenter logo.svg | gemeinfrei |
| fa-conocophillips | ConocoPhillips | ganzes Logo | Commons | ConocoPhillips Logo.svg | gemeinfrei |
| fa-consolidatededison | Consolidated Edison | ganzes Logo | Commons | ConEd logo.svg | gemeinfrei |
| fa-continental | Continental | ganzes Logo | Commons | Continental wordmark.svg | gemeinfrei |
| fa-coopercompanies | Cooper Companies | ganzes Logo | Commons | Cooper companies logo.png | gemeinfrei |
| fa-copart | Copart | ganzes Logo | Commons | Copart logo.svg | gemeinfrei |
| fa-corescientific | Core Scientific | ganzes Logo | Commons | Core Scientific logo.svg | gemeinfrei |
| fa-coreweave | CoreWeave | ganzes Logo | Commons | CoreWeave logo.svg | gemeinfrei |
| fa-corning | Corning | ganzes Logo | Commons | Corning Incorporated Logo.svg | gemeinfrei |
| fa-corpay | Corpay | ganzes Logo | Commons | Corpay Logo.svg | gemeinfrei |
| fa-corteva | Corteva | ganzes Logo | Commons | Corteva logo.svg | gemeinfrei |
| fa-costar | CoStar Group | ganzes Logo | Commons | CoStar Group logo.svg | gemeinfrei |
| fa-costco | Costco | ganzes Logo | Paket | Costco Wholesale logo 2010-10-26.svg | gemeinfrei |
| fa-covestro | Covestro | ganzes Logo | Commons | Covestro Logo.svg | gemeinfrei |
| fa-cpkc | Canadian Pacific Kansas City | ganzes Logo | Commons | CPKC Wordmark.svg | gemeinfrei |
| fa-credem | Credito Emiliano | ganzes Logo | Commons | Credito Emiliano Logo.svg | gemeinfrei |
| fa-creditacceptance | Credit Acceptance | ganzes Logo | Commons | Credit Acceptance logo.svg | gemeinfrei |
| fa-creditagricole | Crédit Agricole | ganzes Logo | Commons | Crédit Agricole 2020 logo.svg | gemeinfrei |
| fa-creditmutuel | Crédit Mutuel | ganzes Logo | Commons | Crédit Mutuel 2022 logo.svg | gemeinfrei |
| fa-crelan | Crelan | ganzes Logo | Commons | Crelan logo.svg | gemeinfrei |
| fa-crh | CRH | ganzes Logo | Commons | CRH Logo.svg | gemeinfrei |
| fa-crowdstrike | CrowdStrike | ganzes Logo | Commons | CrowdStrike logo.svg | gemeinfrei |
| fa-crowncastle | Crown Castle | ganzes Logo | Commons | Crown Castle Logo.svg | gemeinfrei |
| fa-csl | CSL | ganzes Logo | Commons | CSL (Unternehmen) logo.svg | gemeinfrei |
| fa-csx | CSX | ganzes Logo | Commons | CSX Corporation logo.svg | gemeinfrei |
| fa-ctseventim | CTS Eventim | ganzes Logo | Commons | Eventim 4c pos.svg | gemeinfrei |
| fa-cummins | Cummins | ganzes Logo | Commons | Cummins logo.svg | gemeinfrei |
| fa-curtisswright | Curtiss-Wright | ganzes Logo | Commons | Curtiss-Wright logo.svg | gemeinfrei |
| fa-cvs | CVS | Teil oder andere Anordnung | Paket | CVS Health Logo.svg | gemeinfrei |
| fa-daimlertruck | Daimler Truck | ganzes Logo | Commons | Daimler Truck Logo.svg | gemeinfrei |
| fa-danaher | Danaher | ganzes Logo | Commons | Danaher Corporation logo.svg | gemeinfrei |
| fa-danone | Danone | ganzes Logo | Commons | Danone Logo.png | gemeinfrei |
| fa-danskebank | Danske Bank | ganzes Logo | Commons | Danske Bank Logo.svg | gemeinfrei |
| fa-dassaultsystemes | Dassault Systèmes | ganzes Logo | Commons | Dassault systemes logo.svg | gemeinfrei |
| fa-davita | DaVita | ganzes Logo | Commons | DaVita logo.svg | gemeinfrei |
| fa-dayforce | Dayforce | ganzes Logo | Commons | Dayforce logo.svg | gemeinfrei |
| fa-db | Deutsche Bahn | ganzes Logo | Paket | Deutsche Bahn AG-Logo.svg | gemeinfrei |
| fa-dbj | Development Bank of Japan | ganzes Logo | Commons | Dbj logo.svg | gemeinfrei |
| fa-deckers | Deckers Outdoor | ganzes Logo | Commons | Deckers Brands logo.png | gemeinfrei |
| fa-deliveryhero | Delivery Hero | ganzes Logo | Commons | Delivery Hero Logo.svg | gemeinfrei |
| fa-dell | Dell Technologies | ganzes Logo | Commons | Dell Technologies logo.svg | gemeinfrei |
| fa-delta | Delta Air Lines | Teil oder andere Anordnung | Paket | Delta logo.svg | gemeinfrei |
| fa-deltaelectronics | Delta Electronics | ganzes Logo | Commons | DELTA Electronics Logo.png | gemeinfrei |
| fa-dentsplysirona | Dentsply Sirona | ganzes Logo | Commons | Dentsply sirona logo.svg | gemeinfrei |
| fa-desjardins | Desjardins | ganzes Logo | Commons | Desjardins Group logo.svg | gemeinfrei |
| fa-deutscheboerse | Deutsche Börse | Teil oder andere Anordnung | Commons | Mds-logo-data.png | gemeinfrei |
| fa-deutschepfandbriefbank | Deutsche Pfandbriefbank | ganzes Logo | Commons | Pbb Deutsche Pfandbriefbank Logo.jpg | gemeinfrei |
| fa-deutschewohnen | Deutsche Wohnen | ganzes Logo | Commons | Deutsche Wohnen logo.svg | gemeinfrei |
| fa-deutz | Deutz | ganzes Logo | Commons | Deutz Logo 2026.svg | gemeinfrei |
| fa-devonenergy | Devon Energy | ganzes Logo | Commons | Devon-Energy-Logo.svg | gemeinfrei |
| fa-dexcom | DexCom | ganzes Logo | Commons | Dexcom logo.svg | gemeinfrei |
| fa-dexia | Dexia | ganzes Logo | Commons | Dexia Logo 2012.svg | gemeinfrei |
| fa-dhl | DHL | ganzes Logo | Commons | DHL Group 06.2023.svg | gemeinfrei |
| fa-diageo | Diageo | ganzes Logo | Commons | Diageo - logo (United Kingdom, 1997).svg | gemeinfrei |
| fa-digi | Digi Communications | ganzes Logo | Commons | Digi 2024 Logo.svg | gemeinfrei |
| fa-digitalrealty | Digital Realty | ganzes Logo | Commons | Digital Realty TM Brandmark RGB Black.svg | gemeinfrei |
| fa-dior | Christian Dior | ganzes Logo | Commons | Dior Logo 2022.svg | gemeinfrei |
| fa-disney | Walt Disney | ganzes Logo | Paket | The Walt Disney company logo.svg | gemeinfrei |
| fa-dmgmori | DMG Mori | ganzes Logo | Commons | DMG Mori logo.svg | gemeinfrei |
| fa-dnb | DNB | ganzes Logo | Commons | DNB Logo.svg | gemeinfrei |
| fa-dollargeneral | Dollar General | ganzes Logo | Commons | Dollar General logo.svg | gemeinfrei |
| fa-dollartree | Dollar Tree | ganzes Logo | Commons | Dollar Tree logo.svg | gemeinfrei |
| fa-dominionenergy | Dominion Energy | ganzes Logo | Commons | Dominion Energy logo.svg | gemeinfrei |
| fa-dominos | Domino's Pizza | ganzes Logo | Paket | Domino's 2025.svg | gemeinfrei |
| fa-doordash | DoorDash | ganzes Logo | Commons | DoorDash Logo.svg | gemeinfrei |
| fa-douglas | Douglas | ganzes Logo | Commons | Douglas Logo 06.2018.svg | gemeinfrei |
| fa-dover | Dover | ganzes Logo | Commons | Dover Corporation logo.svg | gemeinfrei |
| fa-dow | Dow | ganzes Logo | Commons | Dow Chemical logo.svg | gemeinfrei |
| fa-dpworld | DP World | ganzes Logo | Commons | DP World 2021 logo.svg | gemeinfrei |
| fa-draegerwerk | Drägerwerk | ganzes Logo | Commons | Dräger Logo.svg | gemeinfrei |
| fa-drhorton | D. R. Horton | ganzes Logo | Commons | D. R. Horton logo.svg | gemeinfrei |
| fa-dsmfirmenich | DSM-Firmenich | ganzes Logo | Commons | DSM-Firmenich Logo 2023.svg | gemeinfrei |
| fa-dsv | DSV | ganzes Logo | Commons | DSV Logo.svg | gemeinfrei |
| fa-duerr | Dürr | ganzes Logo | Commons | Dürr Group Logo.svg | gemeinfrei |
| fa-dukeenergy | Duke Energy | ganzes Logo | Commons | Duke Energy logo.svg | gemeinfrei |
| fa-dupont | DuPont de Nemours | ganzes Logo | Paket | DuPont logo.svg | gemeinfrei |
| fa-dxctechnology | DXC Technology | ganzes Logo | Commons | DXC-Logo-2025.svg | gemeinfrei |
| fa-dzbank | DZ Bank | ganzes Logo | Commons | DZ Bank.svg | gemeinfrei |
| fa-dzhyp | DZ Hyp | ganzes Logo | Commons | DZ Hyp.svg | gemeinfrei |
| fa-eastmanchemical | Eastman Chemical | ganzes Logo | Commons | Eastman Chemical Company logo.svg | gemeinfrei |
| fa-eaton | Eaton | ganzes Logo | Commons | Eaton Corporation Logo.svg | gemeinfrei |
| fa-ebay | eBay | ganzes Logo | Paket | EBay logo.svg | gemeinfrei |
| fa-ebrd | Europäische Bank für Wiederaufbau und Entwicklung | ganzes Logo | Commons | EBRD logo.png | gemeinfrei |
| fa-eckertziegler | Eckert & Ziegler | ganzes Logo | Commons | Eckert logo.svg | gemeinfrei |
| fa-ecolab | Ecolab | ganzes Logo | Commons | Ecolab.svg | gemeinfrei |
| fa-edenred | Edenred | ganzes Logo | Commons | Edenred.svg | gemeinfrei |
| fa-edf | EDF | ganzes Logo | Commons | Électricité de France logo.svg | gemeinfrei |
| fa-edp | EDP | ganzes Logo | Commons | EDP 2022.svg | gemeinfrei |
| fa-edwardslifesciences | Edwards Lifesciences | ganzes Logo | Commons | Edwards Lifesciences.svg | gemeinfrei |
| fa-efsf | EFSF | ganzes Logo | Commons | EFSF Logo.svg | gemeinfrei |
| fa-eib | Europäische Investitionsbank | ganzes Logo | Commons | European Investment Bank logo.svg | gemeinfrei |
| fa-einhell | Einhell Germany | ganzes Logo | Commons | Einhell Germany logo.svg | gemeinfrei |
| fa-eldoradogold | Eldorado Gold | ganzes Logo | Commons | L Eldorado Gold Primary Horiz LTGreen-LTBlack RGB.svg | gemeinfrei |
| fa-electronicarts | Electronic Arts | ganzes Logo | Commons | Electronic Arts 2020.svg | gemeinfrei |
| fa-elevancehealth | Elevance Health | ganzes Logo | Commons | Elevance Health Logo 2022.svg | gemeinfrei |
| fa-elia | Elia | ganzes Logo | Commons | Elia Group Logo 2019.svg | gemeinfrei |
| fa-elmos | Elmos Semiconductor | ganzes Logo | Commons | Elmos Semiconductor logo.svg | gemeinfrei |
| fa-emaar | Emaar Properties | ganzes Logo | Commons | Emaar logo.svg | gemeinfrei |
| fa-emerson | Emerson Electric | ganzes Logo | Commons | Logo Emerson.svg | gemeinfrei |
| fa-enbw | EnBW | ganzes Logo | Commons | EnBW Logo 2022.svg | gemeinfrei |
| fa-endeavourmining | Endeavour Mining | ganzes Logo | Commons | Endeavour Mining logo.svg | gemeinfrei |
| fa-endesa | Endesa | ganzes Logo | Commons | Endesa.svg | gemeinfrei |
| fa-enel | Enel | ganzes Logo | Commons | Enel logo 2026.png | gemeinfrei |
| fa-energiekontor | Energiekontor | ganzes Logo | Commons | Energiekontor 201x logo.svg | gemeinfrei |
| fa-enexis | Enexis | ganzes Logo | Commons | Enexis logo 01.png | gemeinfrei |
| fa-engie | Engie | ganzes Logo | Commons | Logo-engie.svg | gemeinfrei |
| fa-eni | Eni | ganzes Logo | Commons | Eni wordmark.svg | gemeinfrei |
| fa-enphaseenergy | Enphase Energy | ganzes Logo | Commons | Enphase logo.svg | gemeinfrei |
| fa-eogresources | EOG Resources | ganzes Logo | Commons | EOG Resources logo.svg | gemeinfrei |
| fa-eon | E.ON | ganzes Logo | Paket | Logo E.ON.svg | gemeinfrei |
| fa-epam | EPAM Systems | ganzes Logo | Commons | Effective Programming for America logo.svg | gemeinfrei |
| fa-eqt | EQT | ganzes Logo | Commons | EQT (Unternehmen) logo.svg | gemeinfrei |
| fa-equifax | Equifax | ganzes Logo | Commons | Equifax.svg | gemeinfrei |
| fa-equinix | Equinix | ganzes Logo | Paket | Equinix logo.svg | gemeinfrei |
| fa-equinor | Equinor | ganzes Logo | Commons | Equinor.svg | gemeinfrei |
| fa-equityresidential | Equity Residential | ganzes Logo | Commons | Equity Residential logo.svg | gemeinfrei |
| fa-ericsson | Ericsson | ganzes Logo | Commons | Ericsson (2018).svg | gemeinfrei |
| fa-erste | Erste Group | ganzes Logo | Commons | Erste Group Logo 2023.svg | gemeinfrei |
| fa-esm | ESM | ganzes Logo | Commons | ESM Logo.svg | gemeinfrei |
| fa-essexproperty | Essex Property Trust | ganzes Logo | Commons | Essex Property Trust logo.svg | gemeinfrei |
| fa-essilorluxottica | EssilorLuxottica | ganzes Logo | Commons | Logo EssilorLuxottica.svg | gemeinfrei |
| fa-essity | Essity | ganzes Logo | Commons | Essity Logo neu.svg | gemeinfrei |
| fa-esteelauder | Estée Lauder | ganzes Logo | Commons | Estée Lauder Companies logo.svg | gemeinfrei |
| fa-etsy | Etsy | ganzes Logo | Commons | Etsy logo.svg | gemeinfrei |
| fa-eurazeo | Eurazeo | ganzes Logo | Commons | Eurazeo logo.png | gemeinfrei |
| fa-eurobank | Eurobank | ganzes Logo | Commons | Eurobank logo 2021.svg | gemeinfrei |
| fa-eurofins | Eurofins | ganzes Logo | Commons | Eurofins Scientific logo.png | gemeinfrei |
| fa-euronext | Euronext | ganzes Logo | Commons | New Euronext logo.svg | gemeinfrei |
| fa-evergy | Evergy | ganzes Logo | Commons | Evergy logo.svg | gemeinfrei |
| fa-eversourceenergy | Eversource Energy | ganzes Logo | Commons | Eversource Transparent.png | gemeinfrei |
| fa-evonikindustries | Evonik | ganzes Logo | Commons | Logo Evonik 2020.svg | gemeinfrei |
| fa-evotec | Evotec | ganzes Logo | Commons | Evotec.svg | gemeinfrei |
| fa-ewe | EWE | ganzes Logo | Commons | EWE-CO OnLight M rgb.svg | gemeinfrei |
| fa-exelon | Exelon | ganzes Logo | Commons | Exelon logo.svg | gemeinfrei |
| fa-expedia | Expedia | ganzes Logo | Commons | Expedia Group logo.svg | gemeinfrei |
| fa-expeditors | Expeditors | ganzes Logo | Commons | Expeditors logo.svg | gemeinfrei |
| fa-experian | Experian | ganzes Logo | Commons | Experian logo.svg | gemeinfrei |
| fa-exxonmobil | ExxonMobil | ganzes Logo | Commons | Exxon Mobil Logo.svg | gemeinfrei |
| fa-factset | FactSet | ganzes Logo | Commons | FactSet wordmark.svg | gemeinfrei |
| fa-fanniemae | Fannie Mae | ganzes Logo | Commons | Fannie Mae Logo.png | gemeinfrei |
| fa-fanuc | Fanuc | ganzes Logo | Commons | Fanuc logo.svg | gemeinfrei |
| fa-fastenal | Fastenal | ganzes Logo | Commons | Fastenal logo.svg | gemeinfrei |
| fa-fastretailing | Fast Retailing | ganzes Logo | Commons | FAST RETAILING logo.svg | gemeinfrei |
| fa-federalrealty | Federal Realty | ganzes Logo | Commons | Federal Realty Investment Trust logo.svg | gemeinfrei |
| fa-fedex | FedEx | ganzes Logo | Paket | FedEx Wordmark.svg | gemeinfrei |
| fa-femsa | Fomento Económico Mexicano | ganzes Logo | Commons | FEMSA Logo.svg | gemeinfrei |
| fa-ferguson | Ferguson | ganzes Logo | Commons | Ferguson plc logo.svg | gemeinfrei |
| fa-ferrari | Ferrari | Teil oder andere Anordnung | Paket | Ferrari wordmark.svg | gemeinfrei |
| fa-ferrovial | Ferrovial | ganzes Logo | Commons | Ferrovial Logo.svg | gemeinfrei |
| fa-ferroviestato | Ferrovie dello Stato Italiane | ganzes Logo | Commons | Logo Ferrovie dello Stato Italiane.svg | gemeinfrei |
| fa-fico | Fair Isaac | ganzes Logo | Commons | FICO logo blue 2019.png | gemeinfrei |
| fa-fielmann | Fielmann | ganzes Logo | Commons | Fielmann Group AG Logo.svg | gemeinfrei |
| fa-fifththird | Fifth Third | ganzes Logo | Commons | Fifth Third Bank logo (2023, horizontal, color with blue wordmark).svg | gemeinfrei |
| fa-finecobank | FinecoBank | ganzes Logo | Commons | FinecoBank Logo.svg | gemeinfrei |
| fa-finnair | Finnair | ganzes Logo | Commons | Finnair Logo.svg | gemeinfrei |
| fa-firstenergy | FirstEnergy | ganzes Logo | Commons | FirstEnergy Logo.svg | gemeinfrei |
| fa-firstquantum | First Quantum Minerals | ganzes Logo | Commons | First Quantum Minerals logo.svg | gemeinfrei |
| fa-fis | Fidelity National Information Services | ganzes Logo | Commons | FIS logo.svg | gemeinfrei |
| fa-fiserv | Fiserv | ganzes Logo | Commons | Fiserv Logo.svg | gemeinfrei |
| fa-flatexdegiro | flatexDEGIRO | ganzes Logo | Commons | FlatexDEGIRO.svg | gemeinfrei |
| fa-flex | Flex | ganzes Logo | Commons | Flex logo (2015).svg | gemeinfrei |
| fa-flowserve | Flowserve | ganzes Logo | Commons | Flowserve.svg | gemeinfrei |
| fa-fmc | FMC | ganzes Logo | Commons | FMC Corporation logo.svg | gemeinfrei |
| fa-ford | Ford | ganzes Logo | Paket | Ford logo flat.svg | gemeinfrei |
| fa-formycon | Formycon | ganzes Logo | Commons | Formycon logo.svg | gemeinfrei |
| fa-fortinet | Fortinet | Teil oder andere Anordnung | Paket | Fortinet logo.svg | gemeinfrei |
| fa-fortive | Fortive | ganzes Logo | Commons | Fortive Logo.svg | gemeinfrei |
| fa-fox | Fox | ganzes Logo | Commons | FOX wordmark.svg | gemeinfrei |
| fa-foxconn | Foxconn | ganzes Logo | Commons | Foxconn Logo.svg | gemeinfrei |
| fa-franconevada | Franco-Nevada | ganzes Logo | Commons | Franco-Nevada logo.svg | gemeinfrei |
| fa-fraport | Fraport | ganzes Logo | Commons | Fraport Logo 2019.svg | gemeinfrei |
| fa-freddiemac | Freddie Mac | ganzes Logo | Commons | Freddie Mac.svg | gemeinfrei |
| fa-freenet | freenet | ganzes Logo | Commons | Freenet Logo 2022.svg | gemeinfrei |
| fa-fresenius | Fresenius | ganzes Logo | Commons | Fresenius Logo.svg | gemeinfrei |
| fa-freseniusmedicalcare | Fresenius Medical Care | ganzes Logo | Commons | Fresenius Medical Care logo.svg | gemeinfrei |
| fa-friedrichvorwerk | Friedrich Vorwerk | ganzes Logo | Commons | Logo Vorwerk Group.svg | gemeinfrei |
| fa-frontline | Frontline | ganzes Logo | Commons | Frontline Logo.svg | gemeinfrei |
| fa-fujielectric | Fuji Electric | ganzes Logo | Commons | Fuji Electric company logo.svg | gemeinfrei |
| fa-galderma | Galderma | ganzes Logo | Commons | Galderma newer logo.svg | gemeinfrei |
| fa-galpenergia | Galp | ganzes Logo | Commons | Galp Logo 2024.svg | gemeinfrei |
| fa-gap | Gap | ganzes Logo | Commons | New Gap logo.svg | gemeinfrei |
| fa-garmin | Garmin | ganzes Logo | Commons | Garmin logo 2006.svg | gemeinfrei |
| fa-gartner | Gartner | ganzes Logo | Commons | Gartner logo.svg | gemeinfrei |
| fa-gea | GEA | ganzes Logo | Commons | GEA Logo 2022.svg | gemeinfrei |
| fa-geaerospace | GE Aerospace | ganzes Logo | Commons | GE Aerospace logo.svg | gemeinfrei |
| fa-geberit | Geberit | ganzes Logo | Commons | Geberit-Logo.svg | gemeinfrei |
| fa-gecina | Gecina | ganzes Logo | Commons | Gecina Logo 2018.svg | gemeinfrei |
| fa-gehealthcare | GE HealthCare | ganzes Logo | Commons | GE HealthCare logo 2023.svg | gemeinfrei |
| fa-gendigital | Gen Digital | ganzes Logo | Commons | Gen logo.svg | gemeinfrei |
| fa-generac | Generac | ganzes Logo | Commons | Generac Power Systems logo.png | gemeinfrei |
| fa-generali | Generali | ganzes Logo | Commons | Generali wordmark logo.svg | gemeinfrei |
| fa-generalmills | General Mills | ganzes Logo | Paket | General Mills logo.svg | gemeinfrei |
| fa-genmab | Genmab | ganzes Logo | Commons | Genmab.svg | gemeinfrei |
| fa-genuineparts | Genuine Parts | ganzes Logo | Commons | Genuine Parts Company logo.svg | gemeinfrei |
| fa-gerresheimer | Gerresheimer | ganzes Logo | Commons | Gerresheimer-logo.svg | CC0 |
| fa-gevernova | GE Vernova | ganzes Logo | Commons | GE Vernova logo.svg | gemeinfrei |
| fa-gfttechnologies | GFT Technologies | ganzes Logo | Commons | GFT-Technologies Logo SafeSpace DarkBlue rgb 2025.svg | gemeinfrei |
| fa-ginniemae | Ginnie Mae | ganzes Logo | Commons | Ginnie Mae Logo.png | gemeinfrei |
| fa-givaudan | Givaudan | ganzes Logo | Commons | Givaudan logotype.svg | gemeinfrei |
| fa-glencore | Glencore | ganzes Logo | Commons | Glencore logo.svg | gemeinfrei |
| fa-globalpayments | Global Payments | ganzes Logo | Commons | Global Payments Inc. logo.svg | gemeinfrei |
| fa-globelife | Globe Life | ganzes Logo | Commons | Globe Life logo.svg | gemeinfrei |
| fa-gm | General Motors | Teil oder andere Anordnung | Paket | General motors logo with wordmark.svg | gemeinfrei |
| fa-godaddy | GoDaddy | ganzes Logo | Commons | GoDaddy logo.svg | gemeinfrei |
| fa-goldman | Goldman Sachs | ganzes Logo | Commons | Goldman Sachs logo.svg | gemeinfrei |
| fa-grandcityproperties | Grand City Properties | ganzes Logo | Commons | GCP logo 2021.svg | gemeinfrei |
| fa-grifols | Grifols | ganzes Logo | Commons | Grifols.svg | gemeinfrei |
| fa-groupeadp | Aéroports de Paris | ganzes Logo | Commons | Groupe ADP.svg | gemeinfrei |
| fa-grupomexico | Grupo Mexico | ganzes Logo | Commons | Logo de Grupo México.svg | gemeinfrei |
| fa-gruppotim | Telecom Italia | ganzes Logo | Commons | Gruppo TIM logo (2019-present).svg | gemeinfrei |
| fa-gsk | GSK | ganzes Logo | Commons | GSK Logo PNG5.png | CC0 |
| fa-guardanthealth | Guardant Health | ganzes Logo | Commons | Guardant Health logo RGB 2024.svg | gemeinfrei |
| fa-gxo | GXO Logistics | ganzes Logo | Commons | GXO Logistics logo.svg | gemeinfrei |
| fa-haleon | Haleon | ganzes Logo | Commons | Haleon.svg | gemeinfrei |
| fa-halliburton | Halliburton | ganzes Logo | Commons | Halliburton logo.svg | gemeinfrei |
| fa-hamburgcommercialbank | Hamburg Commercial Bank | ganzes Logo | Commons | Hamburg Commercial Bank Logo 2019.svg | gemeinfrei |
| fa-hannoverrueck | Hannover Rück | ganzes Logo | Commons | Hannover RE Logo 2024.svg | gemeinfrei |
| fa-hapaglloyd | Hapag-Lloyd | ganzes Logo | Commons | Hapag-Lloyd.svg | gemeinfrei |
| fa-hasbro | Hasbro | ganzes Logo | Paket | Hasbro logo.svg | gemeinfrei |
| fa-hca | HCA Healthcare | ganzes Logo | Commons | 2019 HCA logo.svg | gemeinfrei |
| fa-hdfcbank | HDFC Bank | ganzes Logo | Commons | HDFC-Bank-Logo.svg | gemeinfrei |
| fa-healthpeak | Healthpeak Properties | ganzes Logo | Commons | Healthpeak Properties logo.svg | gemeinfrei |
| fa-heidelbergmaterials | Heidelberg Materials | ganzes Logo | Commons | HeidelbergCement 2022 logo.svg | gemeinfrei |
| fa-heimstaden | Heimstaden | ganzes Logo | Commons | Heimstaden logo.svg | gemeinfrei |
| fa-heineken | Heineken | ganzes Logo | Commons | Heineken logo.svg | gemeinfrei |
| fa-helaba | Helaba | ganzes Logo | Commons | Helaba Logo 2019.svg | gemeinfrei |
| fa-hella | Hella | ganzes Logo | Commons | Forvia Hella Logo 2022.svg | gemeinfrei |
| fa-henkel | Henkel | ganzes Logo | Commons | Henkel-Logo.svg | gemeinfrei |
| fa-hensoldt | Hensoldt | ganzes Logo | Commons | Hensoldt Logo 2020.svg | gemeinfrei |
| fa-hermes | Hermès | ganzes Logo | Commons | Hermes wordmark.svg | gemeinfrei |
| fa-hershey | Hershey | ganzes Logo | Commons | HersheyCo.svg | gemeinfrei |
| fa-hexagon | Hexagon | ganzes Logo | Commons | Hexagon logo.svg | gemeinfrei |
| fa-hhla | HHLA | ganzes Logo | Commons | HHLA.svg | gemeinfrei |
| fa-hii | Huntington Ingalls Industries | ganzes Logo | Commons | HII logo.svg | gemeinfrei |
| fa-hilton | Hilton | ganzes Logo | Paket | Hilton Worldwide logo.svg | gemeinfrei |
| fa-hitachi | Hitachi | ganzes Logo | Commons | Hitachi 2025 logo.svg | gemeinfrei |
| fa-hkex | Hong Kong Exchanges and Clearing | ganzes Logo | Commons | HKEX logo 2016.svg | gemeinfrei |
| fa-holcim | Holcim | ganzes Logo | Commons | LogoHolcim2021.svg | gemeinfrei |
| fa-hologic | Hologic | ganzes Logo | Commons | Hologic logo.svg | gemeinfrei |
| fa-homedepot | Home Depot | ganzes Logo | Paket | The Home Depot logo.svg | gemeinfrei |
| fa-homepro | Home Product Center | ganzes Logo | Commons | HomePro Logo.svg | gemeinfrei |
| fa-honda | Honda | ganzes Logo | Commons | Honda Logo.svg | gemeinfrei |
| fa-honeywell | Honeywell | ganzes Logo | Commons | Logo honeywell.svg | gemeinfrei |
| fa-hormel | Hormel | ganzes Logo | Commons | Hormel Foods logo.png | gemeinfrei |
| fa-hornbach | Hornbach | ganzes Logo | Commons | Hornbach Logo black.svg | gemeinfrei |
| fa-hosthotelsresorts | Host Hotels & Resorts | ganzes Logo | Commons | Logo Host Hotels & Resorts.svg | gemeinfrei |
| fa-howmetaerospace | Howmet Aerospace | ganzes Logo | Commons | Howmet Aerospace logo.svg | gemeinfrei |
| fa-hoya | Hoya | ganzes Logo | Commons | Hoya Corporation logo.svg | gemeinfrei |
| fa-hp | HP | ganzes Logo | Paket | HP logo 2025.svg | gemeinfrei |
| fa-hpenterprise | Hewlett Packard Enterprise | ganzes Logo | Commons | Hewlett Packard Enterprise logo 2025 expanded.svg | gemeinfrei |
| fa-hugoboss | Hugo Boss | ganzes Logo | Commons | Hugo Boss logo 2021.svg | gemeinfrei |
| fa-humana | Humana | ganzes Logo | Commons | Humana logo.svg | gemeinfrei |
| fa-huntingtonbank | Huntington Bancshares | ganzes Logo | Commons | Huntington Bancshares Inc. logo.svg | gemeinfrei |
| fa-hyundaimotor | Hyundai Motor | ganzes Logo | Commons | Hyundai Motor Company logo.svg | gemeinfrei |
| fa-iberdrola | Iberdrola | ganzes Logo | Commons | Logo Iberdrola (2023).svg | gemeinfrei |
| fa-ibm | IBM | ganzes Logo | Paket | IBM logo.svg | gemeinfrei |
| fa-icbc | ICBC | ganzes Logo | Commons | ICBC China logo.svg | gemeinfrei |
| fa-ice | Intercontinental Exchange | ganzes Logo | Commons | Logo of the IntercontinentalExchange.svg | gemeinfrei |
| fa-icicibank | ICICI Bank | ganzes Logo | Commons | ICICI Bank Logo.svg | gemeinfrei |
| fa-ico | ICO | ganzes Logo | Commons | InstitutoCréditoOficial.svg | gemeinfrei |
| fa-idexxlaboratories | IDEXX Laboratories | ganzes Logo | Commons | IDEXX Labs.svg | gemeinfrei |
| fa-iff | International Flavors & Fragrances | ganzes Logo | Commons | International Food and Fragrances logo (blue).svg | gemeinfrei |
| fa-ihi | IHI | ganzes Logo | Commons | IHI.svg | gemeinfrei |
| fa-iliad | Iliad | ganzes Logo | Commons | Iliad logo.svg | gemeinfrei |
| fa-illinoistoolworks | Illinois Tool Works | ganzes Logo | Commons | ITW.svg | gemeinfrei |
| fa-illumina | Illumina | ganzes Logo | Commons | Illumina logo.svg | gemeinfrei |
| fa-imperialbrands | Imperial Brands | ganzes Logo | Commons | Imperial Brands logo.svg | gemeinfrei |
| fa-incyte | Incyte | ganzes Logo | Commons | Incyte logo.svg | gemeinfrei |
| fa-inditex | Inditex | ganzes Logo | Commons | Inditex logo black.svg | gemeinfrei |
| fa-indus | Indus Holding | ganzes Logo | Commons | Logo INDUS Holding AG 2026.svg | gemeinfrei |
| fa-infineon | Infineon | ganzes Logo | Commons | Infineon-Logo.svg | gemeinfrei |
| fa-infosys | Infosys | ganzes Logo | Commons | Infosys logo.svg | gemeinfrei |
| fa-ingersollrand | Ingersoll Rand | ganzes Logo | Commons | Ingersoll Rand logo.svg | gemeinfrei |
| fa-ingrammicro | Ingram Micro | ganzes Logo | Commons | Ingram Micro logo new.svg | gemeinfrei |
| fa-init | INIT | ganzes Logo | Commons | Init logo.svg | gemeinfrei |
| fa-innolight | Zhongji Innolight | ganzes Logo | Commons | Zhongji Innolight.png | gemeinfrei |
| fa-instonerealestate | Instone Real Estate | ganzes Logo | Commons | Instone Real Estate Logo 03.2021.svg | gemeinfrei |
| fa-intel | Intel | ganzes Logo | Commons | Intel logo 2023.svg | gemeinfrei |
| fa-internationalpaper | International Paper | ganzes Logo | Commons | InternationalPaper logo 2023.svg | gemeinfrei |
| fa-intesasanpaolo | Intesa Sanpaolo | ganzes Logo | Commons | Intesa Sanpaolo - logo (Italy, 2007-).svg | gemeinfrei |
| fa-intrum | Intrum | ganzes Logo | Commons | Intrum Logo RGB Black.jpg | gemeinfrei |
| fa-intuit | Intuit | ganzes Logo | Paket | Intuit logo 2022.svg | gemeinfrei |
| fa-intuitivesurgical | Intuitive Surgical | ganzes Logo | Commons | Intuitive CorpLogoTM Blue PNG.png | gemeinfrei |
| fa-investor | Investor AB | ganzes Logo | Commons | Investor AB logo.svg | gemeinfrei |
| fa-ionos | IONOS | ganzes Logo | Paket | Ionos Logo 2022.svg | gemeinfrei |
| fa-ipgphotonics | IPG Photonics | ganzes Logo | Commons | IPG Photonics logo.svg | gemeinfrei |
| fa-iqvia | IQVIA | ganzes Logo | Commons | Iqvia-logo-color.svg | gemeinfrei |
| fa-itauunibanco | Itau Unibanco | ganzes Logo | Commons | Itaú Unibanco logo 2023.svg | gemeinfrei |
| fa-itochu | Itochu | ganzes Logo | Commons | Itochu-Logo.svg | gemeinfrei |
| fa-itt | ITT | ganzes Logo | Commons | ITT logo.svg | gemeinfrei |
| fa-jab | JAB Holding | ganzes Logo | Commons | JAB Holding logo.svg | gemeinfrei |
| fa-jabil | Jabil | ganzes Logo | Commons | Jabil Circuit Logo.svg | gemeinfrei |
| fa-jackhenryassociates | Jack Henry & Associates | ganzes Logo | Commons | Jack-henry-logo.svg | gemeinfrei |
| fa-jacobs | Jacobs Solutions | ganzes Logo | Commons | Jacobs Engineering Group 2019 logo.svg | gemeinfrei |
| fa-jenoptik | Jenoptik | ganzes Logo | Commons | Jenoptik-Logo (Blue).svg | gemeinfrei |
| fa-jeronimomartins | Jeronimo Martins | ganzes Logo | Commons | Logo Jerónimo Martins.svg | gemeinfrei |
| fa-jfrog | JFrog | ganzes Logo | Commons | JFrog logo.png | gemeinfrei |
| fa-johndeere | Deere | ganzes Logo | Commons | John Deere text only.png | gemeinfrei |
| fa-johnsonjohnson | Johnson & Johnson | ganzes Logo | Commons | JNJ Logo New.svg | gemeinfrei |
| fa-jostwerke | Jost Werke | ganzes Logo | Commons | Logo Jost.svg | gemeinfrei |
| fa-jpmorgan | JPMorgan Chase | ganzes Logo | Paket | Logo of JPMorganChase 2024.svg | gemeinfrei |
| fa-jreast | East Japan Railway | ganzes Logo | Commons | Logo JR East.svg | gemeinfrei |
| fa-jungheinrich | Jungheinrich AG | ganzes Logo | Commons | Jungheinrich-Logo.svg | gemeinfrei |
| fa-kakao | Kakao | ganzes Logo | Commons | Kakao CI yellow.svg | gemeinfrei |
| fa-katjes | Katjes | ganzes Logo | Commons | Katjes Logo 06.2025.svg | gemeinfrei |
| fa-katjesgreenfood | Katjesgreenfood | ganzes Logo | Commons | Katjesgreenfood Firmenlogo.png | gemeinfrei |
| fa-kazatomprom | Kazatomprom | ganzes Logo | Commons | Kazatomprom logo new.svg | gemeinfrei |
| fa-kbc | KBC | ganzes Logo | Commons | KBC logo.svg | gemeinfrei |
| fa-kddi | KDDI | ganzes Logo | Commons | KDDI logos.svg | gemeinfrei |
| fa-kenvue | Kenvue | ganzes Logo | Commons | Kenvue logo.svg | gemeinfrei |
| fa-kering | Kering | ganzes Logo | Commons | Kering-logo.svg | gemeinfrei |
| fa-kesko | Kesko | ganzes Logo | Commons | Kesko logo.svg | gemeinfrei |
| fa-keurigdrpepper | Keurig Dr Pepper | ganzes Logo | Commons | Keurig Dr Pepper.svg | gemeinfrei |
| fa-keybank | KeyCorp | ganzes Logo | Commons | KeyBank.png | gemeinfrei |
| fa-keyence | Keyence | ganzes Logo | Commons | Keyence.svg | gemeinfrei |
| fa-kfw | KfW | ganzes Logo | Commons | KfW Bankengruppe.svg | gemeinfrei |
| fa-kia | Kia | ganzes Logo | Commons | KIA logo3.svg | gemeinfrei |
| fa-kimberlyclark | Kimberly-Clark | ganzes Logo | Commons | Kimberly-Clark logo.svg | gemeinfrei |
| fa-kimcorealty | Kimco Realty | ganzes Logo | Commons | Kimco Logo.png | gemeinfrei |
| fa-kingspan | Kingspan | ganzes Logo | Commons | Kingspan Group logo.svg | gemeinfrei |
| fa-kinross | Kinross Gold | ganzes Logo | Commons | Kinross Gold logo.svg | gemeinfrei |
| fa-kion | Kion Group | ganzes Logo | Commons | Kion Group logo.svg | gemeinfrei |
| fa-kkr | KKR | ganzes Logo | Commons | Kohlberg Kravis Roberts (logo).svg | gemeinfrei |
| fa-kla | KLA | ganzes Logo | Commons | KLA Corp. logo.svg | gemeinfrei |
| fa-klepierre | Klépierre | ganzes Logo | Commons | Klepierre logo.jpeg | gemeinfrei |
| fa-kloeckner | Klöckner & Co | ganzes Logo | Commons | KCO Logo RGB color.svg | gemeinfrei |
| fa-kohls | Kohl's | ganzes Logo | Commons | Kohl's logo.svg | gemeinfrei |
| fa-kone | Kone | ganzes Logo | Commons | Kone Logo 2023.svg | gemeinfrei |
| fa-kongsberg | Kongsberg Gruppen | ganzes Logo | Commons | Kongsberg logo.svg | gemeinfrei |
| fa-kontron | Kontron | ganzes Logo | Commons | Kontron logo.svg | gemeinfrei |
| fa-kpn | KPN | ganzes Logo | Commons | 2026 KPN logo Digital Groen RGB SVG.svg | gemeinfrei |
| fa-kraftheinz | Kraft Heinz | ganzes Logo | Commons | KraftHeinz.svg | gemeinfrei |
| fa-krones | Krones | ganzes Logo | Commons | Krones Logo.svg | gemeinfrei |
| fa-krungthaicard | Krungthai Card | ganzes Logo | Commons | Krungthai Card Logo.svg | gemeinfrei |
| fa-ks | K+S | ganzes Logo | Commons | Kpluss-logo.svg | gemeinfrei |
| fa-ktcorp | KT | ganzes Logo | Commons | KT Corp 2D logo.svg | gemeinfrei |
| fa-kuaishou | Kuaishou | ganzes Logo | Commons | Kuaishou logo.png | gemeinfrei |
| fa-kuehnenagel | Kühne + Nagel | ganzes Logo | Commons | Kühne + Nagel logo.svg | gemeinfrei |
| fa-kurita | Kurita Water Industries | ganzes Logo | Commons | Kurita company logo.svg | gemeinfrei |
| fa-kwssaat | KWS Saat | ganzes Logo | Commons | KWS Saat logo.svg | gemeinfrei |
| fa-kyocera | Kyocera | ganzes Logo | Commons | Kyocera logo.svg | gemeinfrei |
| fa-l3harristechnologies | L3Harris Technologies | ganzes Logo | Commons | L3Harris Technologies logo.svg | gemeinfrei |
| fa-labanquepostale | La Banque Postale | ganzes Logo | Commons | Logo La Banque postale 2022.svg | gemeinfrei |
| fa-laiqon | LAIQON | ganzes Logo | Commons | Laiqon Logo.svg | gemeinfrei |
| fa-lambweston | Lamb Weston | ganzes Logo | Commons | Lamb Weston logo.svg | gemeinfrei |
| fa-lamresearch | Lam Research | ganzes Logo | Commons | Lam-Research-Logo.svg | gemeinfrei |
| fa-landsec | Land Securities | ganzes Logo | Commons | Landsec logo.svg | gemeinfrei |
| fa-lansforsakringar | Länsförsäkringar | ganzes Logo | Commons | Länsförsäkringar logo.svg | gemeinfrei |
| fa-lanxess | Lanxess | ganzes Logo | Commons | LanXess-Logo.svg | gemeinfrei |
| fa-larsentoubro | Larsen & Toubro | ganzes Logo | Commons | Larsen-&-Toubro-Logo.svg | gemeinfrei |
| fa-lattice | Lattice Semiconductor | ganzes Logo | Commons | Lattice Semiconductor logo.svg | gemeinfrei |
| fa-lbank | L-Bank | ganzes Logo | Commons | Logo L-Bank.svg | gemeinfrei |
| fa-lbbw | LBBW | ganzes Logo | Commons | Landesbank Baden-Württemberg logo.svg | gemeinfrei |
| fa-legalgeneral | Legal & General | ganzes Logo | Commons | Legal & General wordmark.svg | gemeinfrei |
| fa-leggettplatt | Leggett & Platt | ganzes Logo | Commons | Leggett & Platt logo.svg | gemeinfrei |
| fa-legimmobilien | LEG Immobilien | ganzes Logo | Commons | LEG Immobilien Logo 2021.svg | gemeinfrei |
| fa-legrand | Legrand | ganzes Logo | Commons | Logo Legrand SA.svg | gemeinfrei |
| fa-leidos | Leidos | ganzes Logo | Commons | Leidos logo 2023.svg | gemeinfrei |
| fa-lennar | Lennar | ganzes Logo | Commons | Lennar Corporation logo.png | gemeinfrei |
| fa-lennox | Lennox International | ganzes Logo | Commons | Lennox International logo.svg | gemeinfrei |
| fa-lenovo | Lenovo | ganzes Logo | Commons | Lenovo Global Corporate Logo.png | gemeinfrei |
| fa-leonardo | Leonardo | ganzes Logo | Commons | Logo Leonardo.svg | gemeinfrei |
| fa-lfafoerderbankbayern | LfA Förderbank Bayern | ganzes Logo | Commons | LfA Förderbank Bayern logo.svg | gemeinfrei |
| fa-lgenergysolution | LG Energy Solution | ganzes Logo | Commons | LG Energy Solution logo EN.svg | gemeinfrei |
| fa-lilly | Eli Lilly | ganzes Logo | Paket | Eli Lilly and Company.svg | gemeinfrei |
| fa-linde | Linde | ganzes Logo | Commons | Linde plc logo.png | gemeinfrei |
| fa-lindtspruengli | Lindt & Sprüngli | ganzes Logo | Commons | Lindt sprungli textlogo.png | gemeinfrei |
| fa-linkreit | Link Real Estate Investment Trust | ganzes Logo | Commons | LINK REIT logo.svg | gemeinfrei |
| fa-lkq | LKQ | ganzes Logo | Commons | LKQ Corporation logo.svg | gemeinfrei |
| fa-lloyds | Lloyds Banking Group | ganzes Logo | Commons | Lloyds 2024 wordmark.svg | gemeinfrei |
| fa-loblaw | Loblaw | ganzes Logo | Commons | Loblaw Companies Limited logo EN.svg | gemeinfrei |
| fa-lockheed | Lockheed Martin | ganzes Logo | Commons | Lockheed Martin logo (2).svg | gemeinfrei |
| fa-loews | Loews | ganzes Logo | Commons | Loews-Corporation-Logo.svg | gemeinfrei |
| fa-logitech | Logitech | ganzes Logo | Commons | Logitech logo.svg | gemeinfrei |
| fa-londonstockexchange | London Stock Exchange | ganzes Logo | Commons | Lseg logo pos rgb (1).png | gemeinfrei |
| fa-lonza | Lonza | ganzes Logo | Commons | Lonza Logo.svg | gemeinfrei |
| fa-loreal | L'Oréal | ganzes Logo | Commons | L'Oréal logo.svg | gemeinfrei |
| fa-lowes | Lowe's | ganzes Logo | Paket | Lowes Companies Logo.svg | gemeinfrei |
| fa-loxam | Loxam | ganzes Logo | Commons | Loxam Logo.svg | gemeinfrei |
| fa-lpkf | LPKF Laser & Electronics | ganzes Logo | Commons | LPKF Logo 2024.svg | gemeinfrei |
| fa-lufthansa | Lufthansa | Teil oder andere Anordnung | Paket | Lufthansa Logo 2018.svg | gemeinfrei |
| fa-lululemon | Lululemon | ganzes Logo | Commons | Lululemon Athletica logo.svg | gemeinfrei |
| fa-lumentechnologies | Lumen Technologies | ganzes Logo | Commons | Lumen Technologies logo.svg | gemeinfrei |
| fa-lumentum | Lumentum | ganzes Logo | Commons | Lumentum logo dark 2015.svg | gemeinfrei |
| fa-lvmh | LVMH | ganzes Logo | Commons | LVMH wordmark.svg | gemeinfrei |
| fa-lyondellbasell | LyondellBasell | ganzes Logo | Commons | Logo of LyondellBasell (2023).svg | gemeinfrei |
| fa-macquarie | Macquarie | ganzes Logo | Commons | Macquarie Logo.svg | gemeinfrei |
| fa-macys | Macy's | ganzes Logo | Commons | Macy's Inc. Logo 2023.png | CC0 |
| fa-maersk | Maersk | ganzes Logo | Commons | Maersk Group Logo.svg | gemeinfrei |
| fa-mahle | Mahle | ganzes Logo | Commons | Mahle (Unternehmen) 2020 logo.svg | gemeinfrei |
| fa-marathonpetroleum | Marathon Petroleum | ganzes Logo | Commons | Marathon Petroleum logo 2022.svg | gemeinfrei |
| fa-marriott | Marriott | ganzes Logo | Commons | Marriott International.svg | gemeinfrei |
| fa-marshmclennan | Marsh McLennan | ganzes Logo | Commons | Marsh h rgb c.svg | gemeinfrei |
| fa-martinmariettamaterials | Martin Marietta Materials | ganzes Logo | Commons | Martin Marietta logo.svg | gemeinfrei |
| fa-marvelltechnology | Marvell Technology | ganzes Logo | Commons | Marvell Logo.svg | gemeinfrei |
| fa-masco | Masco | ganzes Logo | Commons | Masco Co. logo.svg | gemeinfrei |
| fa-mastercard | Mastercard | ganzes Logo | Commons | Mastercard 2019 logo.svg | gemeinfrei |
| fa-match | Match Group | ganzes Logo | Commons | Match Group Logo 2018.png | gemeinfrei |
| fa-mbb | MBB | ganzes Logo | Commons | Logo MBB SE.svg | gemeinfrei |
| fa-mccormick | McCormick | ganzes Logo | Commons | McCormick.svg | gemeinfrei |
| fa-mcdonalds | McDonald's | ganzes Logo | Paket | McDonald's Golden Arches.svg | gemeinfrei |
| fa-mckesson | McKesson | ganzes Logo | Commons | McKesson logo.svg | gemeinfrei |
| fa-mediatek | MediaTek | ganzes Logo | Commons | MediaTek Logo wiki.svg | gemeinfrei |
| fa-medios | Medios | ganzes Logo | Commons | Medios logo.svg | gemeinfrei |
| fa-medtronic | Medtronic | ganzes Logo | Commons | Medtronic logo.svg | gemeinfrei |
| fa-meituan | Meituan | ganzes Logo | Commons | Meituan English Logo.png | gemeinfrei |
| fa-mercadolibre | Mercado Libre | ganzes Logo | Commons | Mercado Libre wordmark (Spanish version).svg | gemeinfrei |
| fa-mercedes | Mercedes-Benz | ganzes Logo | Commons | Mercedes-Benz Star (1969-1986, 2025-).svg | gemeinfrei |
| fa-merckde | Merck KGaA | ganzes Logo | Commons | Logo Merck KGaA 2015.svg | gemeinfrei |
| fa-merckus | Merck & Co. | ganzes Logo | Paket | Merck Logo.svg | gemeinfrei |
| fa-merlinproperties | Merlin Properties | ganzes Logo | Commons | MerlinProperties-Logo.png | CC0 |
| fa-meta | Meta Platforms | ganzes Logo | Paket | Meta Platforms Inc. logo.svg | gemeinfrei |
| fa-methanex | Methanex | ganzes Logo | Commons | Methanex.svg | gemeinfrei |
| fa-metlen | Metlen Energy & Metals | ganzes Logo | Commons | Metlen Energy & Metals (logo).svg | gemeinfrei |
| fa-metlife | MetLife | ganzes Logo | Commons | MetLife logo.svg | gemeinfrei |
| fa-metro | Metro | ganzes Logo | Commons | Metro Wholesale & Food Specialist logo.svg | gemeinfrei |
| fa-metso | Metso | ganzes Logo | Commons | Metso Logo 2023.svg | gemeinfrei |
| fa-mettlertoledo | Mettler-Toledo | ganzes Logo | Commons | Mettler Toledo.svg | gemeinfrei |
| fa-mhi | Mitsubishi Heavy Industries | ganzes Logo | Commons | Mitsubishi heavyindustries mhi logo.svg | gemeinfrei |
| fa-michelin | Michelin | ganzes Logo | Commons | Michelin Wordmark.svg | gemeinfrei |
| fa-microchiptechnology | Microchip Technology | ganzes Logo | Commons | Microchip-Logo.svg | gemeinfrei |
| fa-micron | Micron | ganzes Logo | Paket | Micron Technology logo 2024.svg | gemeinfrei |
| fa-microsoft | Microsoft | ganzes Logo | Paket | Microsoft logo (2012).svg | gemeinfrei |
| fa-midea | Midea | ganzes Logo | Commons | Midea.svg | gemeinfrei |
| fa-millenniumbcp | Banco Comercial Português | ganzes Logo | Commons | Millennium bcp 2024 logo.svg | gemeinfrei |
| fa-mitsubishi | Mitsubishi | ganzes Logo | Commons | Mitsubishi-Corporation-Logo.svg | gemeinfrei |
| fa-mitsubishielectric | Mitsubishi Electric | ganzes Logo | Commons | Mitsubishi Electric logo.svg | gemeinfrei |
| fa-mitsubishiestate | Mitsubishi Estate | ganzes Logo | Commons | Mitsubishi logo.svg | gemeinfrei |
| fa-mitsui | Mitsui & Co | ganzes Logo | Commons | Mitsui Bussan logo.svg | gemeinfrei |
| fa-mitsuifudosan | Mitsui Fudosan | ganzes Logo | Commons | Mitsui Fudosan logo (2024).svg | gemeinfrei |
| fa-mizuhofinancial | Mizuho Financial | ganzes Logo | Commons | Mizuho logo.svg | gemeinfrei |
| fa-mlp | MLP | ganzes Logo | Commons | MLP-Logo.svg | gemeinfrei |
| fa-moderna | Moderna | ganzes Logo | Commons | Moderna logo.svg | gemeinfrei |
| fa-mohawkindustries | Mohawk Industries | ganzes Logo | Commons | Mohawk Industries logo.svg | gemeinfrei |
| fa-molina | Molina Healthcare | ganzes Logo | Commons | Molina Healthcare logo.svg | gemeinfrei |
| fa-molsoncoorsbrewing | Molson Coors | ganzes Logo | Commons | Molson Coors Beverage Company logo.svg | gemeinfrei |
| fa-moncler | Moncler | ganzes Logo | Commons | Logo Moncler Group.svg | gemeinfrei |
| fa-mondelez | Mondelez | ganzes Logo | Commons | Mondelez International.svg | gemeinfrei |
| fa-mondi | Mondi | ganzes Logo | Commons | Mondi Logo.svg | gemeinfrei |
| fa-monolithicpowersystems | Monolithic Power Systems | ganzes Logo | Commons | Monolithic Power Systems Logo.svg | gemeinfrei |
| fa-moodys | Moody's | ganzes Logo | Commons | Moody's new logo.png | gemeinfrei |
| fa-moog | Moog | ganzes Logo | Commons | Moog.svg | gemeinfrei |
| fa-mosaic | Mosaic | ganzes Logo | Commons | Mosaic Logo.svg | gemeinfrei |
| fa-motorola | Motorola Solutions | ganzes Logo | Commons | Motorola Solutions Logo.svg | gemeinfrei |
| fa-msci | MSCI | ganzes Logo | Commons | MSCI logo.svg | gemeinfrei |
| fa-mtbank | M&T Bank | ganzes Logo | Commons | M&T Bank wordmark.svg | gemeinfrei |
| fa-mtuaeroengines | MTU Aero Engines | ganzes Logo | Commons | MTU Aero Engines Logo.svg | gemeinfrei |
| fa-muenchenerhyp | Münchener Hyp | ganzes Logo | Commons | Logo MünchenerHyp.svg | gemeinfrei |
| fa-mufg | Mitsubishi UFJ Financial | ganzes Logo | Commons | Mitsubishi UFJ Financial Group.svg | gemeinfrei |
| fa-mundys | Mundys | ganzes Logo | Commons | Mundys.svg | gemeinfrei |
| fa-munichre | Munich Re | ganzes Logo | Commons | Münchener Rück logo.svg | gemeinfrei |
| fa-muratamanufacturing | Murata Manufacturing | ganzes Logo | Commons | Logo muRata.svg | gemeinfrei |
| fa-mutares | Mutares | ganzes Logo | Commons | Mutares Logo 2017.svg | gemeinfrei |
| fa-mvvenergie | MVV Energie | ganzes Logo | Commons | MVV Energie Logo 2023.svg | gemeinfrei |
| fa-nagarro | Nagarro | ganzes Logo | Commons | Nagarro logo new.svg | gemeinfrei |
| fa-nasdaq | Nasdaq | ganzes Logo | Paket | NASDAQ Logo.svg | gemeinfrei |
| fa-nationalgrid | National Grid | ganzes Logo | Commons | Nattygridlogo.svg | gemeinfrei |
| fa-naturgy | Naturgy | ganzes Logo | Commons | Naturgy.svg | gemeinfrei |
| fa-natwest | NatWest | ganzes Logo | Commons | NatWest wordmark.svg | gemeinfrei |
| fa-naver | Naver | ganzes Logo | Commons | Naver Logotype.svg | gemeinfrei |
| fa-nbg | National Bank of Greece | ganzes Logo | Commons | NationalBankGreece wordmark 2024.svg | gemeinfrei |
| fa-nec | NEC | ganzes Logo | Commons | NEC logo.svg | gemeinfrei |
| fa-nemetschek | Nemetschek | ganzes Logo | Commons | Nemetschek AG Logo.svg | gemeinfrei |
| fa-neste | Neste | ganzes Logo | Commons | Neste logo.png | gemeinfrei |
| fa-nestle | Nestlé | ganzes Logo | Paket | Nestlé textlogo.svg | gemeinfrei |
| fa-netapp | NetApp | ganzes Logo | Commons | NetApp logo.svg | gemeinfrei |
| fa-netflix | Netflix | ganzes Logo | Paket | Netflix 2014 logo.svg | gemeinfrei |
| fa-netskope | Netskope | ganzes Logo | Commons | Netskope Logo.svg | gemeinfrei |
| fa-newell | Newell Brands | ganzes Logo | Commons | Newell Brands logo.svg | gemeinfrei |
| fa-newmont | Newmont | ganzes Logo | Commons | Newmont Corporation - Logo.svg | gemeinfrei |
| fa-newprinces | NewPrinces | ganzes Logo | Commons | NewPrinces.svg | gemeinfrei |
| fa-news | News Corp | ganzes Logo | Commons | News Corp logo 2013.svg | gemeinfrei |
| fa-nexans | Nexans | ganzes Logo | Commons | Nexans logo.svg | gemeinfrei |
| fa-nexi | Nexi | ganzes Logo | Commons | Nexi Logo.svg | gemeinfrei |
| fa-nextera | NextEra Energy | ganzes Logo | Paket | NextEra Energy logo (1).svg | gemeinfrei |
| fa-nib | Nordische Investitionsbank | ganzes Logo | Commons | Nordic Investment Bank logo.svg | gemeinfrei |
| fa-nibc | NIBC | ganzes Logo | Commons | NIBC logo.png | CC0 |
| fa-nike | Nike | ganzes Logo | Paket | Logo NIKE.svg | gemeinfrei |
| fa-nintendo | Nintendo | ganzes Logo | Commons | Nintendo.svg | gemeinfrei |
| fa-nn | NN Group | ganzes Logo | Commons | NN Group logo.jpeg | gemeinfrei |
| fa-nokia | Nokia | ganzes Logo | Paket | Nokia 2023.svg | gemeinfrei |
| fa-nomura | Nomura | ganzes Logo | Commons | Nomura Holdings logo.svg | gemeinfrei |
| fa-nordex | Nordex | ganzes Logo | Commons | Nordex Group Logo.svg | gemeinfrei |
| fa-nordlb | Nord/LB | ganzes Logo | Commons | Nord LB logo.svg | gemeinfrei |
| fa-nordson | Nordson | ganzes Logo | Commons | Nordson Corporation Logo.svg | gemeinfrei |
| fa-northropgrumman | Northrop Grumman | ganzes Logo | Commons | Northrop Grumman logo blue-on-clear 2020.svg | gemeinfrei |
| fa-norwegiancruiseline | Norwegian Cruise Line | ganzes Logo | Commons | NCLH logo.png | gemeinfrei |
| fa-nov | NOV | ganzes Logo | Commons | National-Oilwell-Varco-Logo.svg | gemeinfrei |
| fa-novartis | Novartis | ganzes Logo | Commons | Novartis-Logo-2023.svg | gemeinfrei |
| fa-novobanco | Novo Banco | ganzes Logo | Commons | Novobanco logo.svg | gemeinfrei |
| fa-nrgenergy | NRG Energy | ganzes Logo | Commons | Logo NRG Energy.svg | gemeinfrei |
| fa-nrwbank | NRW.Bank | ganzes Logo | Commons | NRW-Bank-Logo.svg | gemeinfrei |
| fa-ntt | NTT | ganzes Logo | Commons | NTT 2025.svg | gemeinfrei |
| fa-nubank | Nu Holdings | ganzes Logo | Commons | Nubank logo 2021.svg | gemeinfrei |
| fa-nucor | Nucor | ganzes Logo | Commons | Nucor.svg | gemeinfrei |
| fa-nvidia | Nvidia | ganzes Logo | Paket | NVIDIA logo.svg | Apache License 2.0 |
| fa-nwbbank | Nederlandse Waterschapsbank | ganzes Logo | Commons | Nederlandse Waterschapsbank bank.svg | gemeinfrei |
| fa-nxp | NXP Semiconductors | ganzes Logo | Commons | NXP Semiconductors logo 2023.svg | gemeinfrei |
| fa-nykredit | Nykredit | ganzes Logo | Commons | Nykredit logo.png | CC0 |
| fa-occidentalpetroleum | Occidental Petroleum | ganzes Logo | Commons | Occidental-Petroleum-Logo.svg | gemeinfrei |
| fa-odfjelldrilling | Odfjell Drilling | ganzes Logo | Commons | Odfjell drilling logo.svg | gemeinfrei |
| fa-odido | Odido | ganzes Logo | Commons | Odido 2023 Logo.png | gemeinfrei |
| fa-oebb | ÖBB | ganzes Logo | Paket | Logo ÖBB.svg | gemeinfrei |
| fa-ohb | OHB | ganzes Logo | Commons | OHB Logo.svg | gemeinfrei |
| fa-okta | Okta | ganzes Logo | Commons | Okta logo (2023).svg | gemeinfrei |
| fa-omnicom | Omnicom | ganzes Logo | Commons | Omnicom.svg | gemeinfrei |
| fa-omterra | Omterra | ganzes Logo | Commons | Omterra Logo 2026.svg | gemeinfrei |
| fa-omv | OMV | ganzes Logo | Commons | OMV Logo 2024.svg | gemeinfrei |
| fa-onsemi | ON Semiconductor | ganzes Logo | Commons | Onsemi logo 2021.svg | gemeinfrei |
| fa-ooredoo | Ooredoo | ganzes Logo | Commons | Ooredoo logo.svg | gemeinfrei |
| fa-opcorporate | OP Corporate Bank | ganzes Logo | Commons | OP Financial Group.svg | gemeinfrei |
| fa-oracle | Oracle | ganzes Logo | Paket | Oracle logo.svg | gemeinfrei |
| fa-orange | Orange | ganzes Logo | Paket | Orange logo.svg | gemeinfrei |
| fa-oreillyautoparts | O'Reilly Automotive | ganzes Logo | Commons | O'Reilly Auto Parts Logo.svg | gemeinfrei |
| fa-organon | Organon | ganzes Logo | Commons | Organon-logo.svg | gemeinfrei |
| fa-orix | Orix | ganzes Logo | Commons | ORIX Logo.svg | gemeinfrei |
| fa-ormat | Ormat Technologies | ganzes Logo | Commons | Ormat Technologies logo.svg | gemeinfrei |
| fa-orsted | Ørsted | ganzes Logo | Commons | Ørsted logo.svg | gemeinfrei |
| fa-otis | Otis Worldwide | ganzes Logo | Commons | Otis logo navy.svg | gemeinfrei |
| fa-otp | OTP Bank | ganzes Logo | Commons | Otp bank Logo.svg | gemeinfrei |
| fa-ottobock | Ottobock | ganzes Logo | Commons | Otto Bock logo.svg | gemeinfrei |
| fa-paccar | Paccar | ganzes Logo | Commons | PACCAR-logo.svg | gemeinfrei |
| fa-packagingcorp | Packaging Corporation of America | ganzes Logo | Commons | Packaging Corporation of America logo.svg | gemeinfrei |
| fa-palantir | Palantir | ganzes Logo | Commons | Palantir Technologies logo.svg | gemeinfrei |
| fa-paloalto | Palo Alto Networks | ganzes Logo | Paket | PaloAltoNetworks 2020 Logo.svg | gemeinfrei |
| fa-panasonic | Panasonic | ganzes Logo | Commons | Panasonic Group logo.svg | gemeinfrei |
| fa-paramount | Paramount Skydance | ganzes Logo | Commons | Paramount Skydance Logo.svg | gemeinfrei |
| fa-parkerhannifin | Parker-Hannifin | ganzes Logo | Commons | Parker Hannifin.svg | gemeinfrei |
| fa-partnersgroup | Partners Group | ganzes Logo | Commons | Partners Group Logo 2024.svg | gemeinfrei |
| fa-patrizia | Patrizia | ganzes Logo | Commons | Patrizia Immobilien logo.svg | gemeinfrei |
| fa-paychex | Paychex | ganzes Logo | Paket | Paychex logo.svg | gemeinfrei |
| fa-paycom | Paycom | ganzes Logo | Commons | Paycom logo (2015).png | gemeinfrei |
| fa-paypal | PayPal | ganzes Logo | Commons | PayPal 2024.svg | gemeinfrei |
| fa-pcc | PCC | ganzes Logo | Commons | PCC Logo 2024.svg | gemeinfrei |
| fa-pekao | Bank Polska Kasa Opieki | ganzes Logo | Commons | Bank Pekao SA Logo (2017).svg | gemeinfrei |
| fa-pentair | Pentair | ganzes Logo | Commons | Pentair Schroff Logo.svg | gemeinfrei |
| fa-pepco | Pepco Group | ganzes Logo | Commons | Pepco logo.svg | gemeinfrei |
| fa-pepsico | PepsiCo | ganzes Logo | Commons | PepsiCo (2025, wordmark).svg | gemeinfrei |
| fa-performancefood | Performance Food Group | ganzes Logo | Commons | Performance Food Group logo.svg | gemeinfrei |
| fa-pernodricard | Pernod Ricard | ganzes Logo | Commons | Pernod Ricard logo 2019.svg | gemeinfrei |
| fa-perrigo | Perrigo | ganzes Logo | Commons | Perrigo logo.svg | gemeinfrei |
| fa-petrobras | Petrobras | ganzes Logo | Commons | Petrobras horizontal logo.svg | gemeinfrei |
| fa-pfeiffervacuum | Pfeiffer Vacuum | ganzes Logo | Commons | Pfeiffer Vacuum + Fab Solutions Logo 2024.svg | gemeinfrei |
| fa-pfizer | Pfizer | ganzes Logo | Commons | Pfizer (2021).svg | gemeinfrei |
| fa-pg | Procter & Gamble | ganzes Logo | Paket | Procter & Gamble logo.svg | gemeinfrei |
| fa-pge | PG&E | ganzes Logo | Commons | Pacific Gas and Electric Company logo.svg | gemeinfrei |
| fa-philipmorris | Philip Morris International | ganzes Logo | Commons | Pmi logo text only.svg | gemeinfrei |
| fa-philips | Philips | ganzes Logo | Commons | Philips logo new.svg | gemeinfrei |
| fa-phillips66 | Phillips 66 | ganzes Logo | Commons | Phillips 66 logo.svg | gemeinfrei |
| fa-pinganinsurance | Ping An Insurance | ganzes Logo | Commons | Ping An Logo (2022).svg | gemeinfrei |
| fa-pinnaclewestcapital | Pinnacle West Capital | ganzes Logo | Commons | Pinnacle West Capital logo.png | gemeinfrei |
| fa-pko | PKO Bank Polski | ganzes Logo | Commons | PKO BP logo 2026.svg | gemeinfrei |
| fa-pncfinancialservices | PNC Financial Services | ganzes Logo | Commons | PNClogo.svg | gemeinfrei |
| fa-pne | PNE | ganzes Logo | Commons | PNE AG logo.svg | gemeinfrei |
| fa-porsche | Porsche AG | ganzes Logo | Commons | Porsche Wortmarke.svg | gemeinfrei |
| fa-porschese | Porsche SE | ganzes Logo | Commons | Porsche SE Logo.svg | gemeinfrei |
| fa-posteitaliane | Poste Italiane | ganzes Logo | Commons | Logo Poste Italiane.svg | gemeinfrei |
| fa-ppgindustries | PPG Industries | ganzes Logo | Commons | PPG Logo.svg | gemeinfrei |
| fa-ppl | PPL | ganzes Logo | Commons | Pennsylvania Power and Light logo.svg | gemeinfrei |
| fa-principalfinancial | Principal Financial Group | ganzes Logo | Commons | Principal Financial Group logo.svg | gemeinfrei |
| fa-procredit | ProCredit Holding | ganzes Logo | Commons | Logo der ProCredit Holding (Frankfurt, Deutschland).png | gemeinfrei |
| fa-progressive | Progressive | ganzes Logo | Commons | Logo of the Progressive Corporation.svg | gemeinfrei |
| fa-prokon | Prokon | ganzes Logo | Commons | Prokon Logo CMYK.png | gemeinfrei |
| fa-prologis | Prologis | ganzes Logo | Commons | Prologis Logo Current.svg | gemeinfrei |
| fa-prosiebensat1media | ProSiebenSat.1 | ganzes Logo | Commons | ProSiebenSat.1 Media SE Logo.svg | gemeinfrei |
| fa-prosus | Prosus | ganzes Logo | Commons | Prosus logo.svg | gemeinfrei |
| fa-prysmian | Prysmian | ganzes Logo | Commons | Prysmian Logo.svg | gemeinfrei |
| fa-pseg | Public Service Enterprise | ganzes Logo | Commons | PSEG logo.svg | gemeinfrei |
| fa-pspswissproperty | PSP Swiss Property | ganzes Logo | Commons | Logo PSP Swiss Property.svg | gemeinfrei |
| fa-ptc | PTC | ganzes Logo | Commons | PTC logo.svg | gemeinfrei |
| fa-publicstorage | Public Storage | ganzes Logo | Commons | Public Storage Logo.svg | gemeinfrei |
| fa-pultegroup | PulteGroup | ganzes Logo | Commons | PulteGroup logo.svg | gemeinfrei |
| fa-puma | Puma | ganzes Logo | Commons | Puma-logo-(text).svg | gemeinfrei |
| fa-pvatepla | PVA TePla | ganzes Logo | Commons | PVA TePla Logo 2009.svg | gemeinfrei |
| fa-pvh | PVH | ganzes Logo | Commons | Phillips-Van Heusen logo.svg | gemeinfrei |
| fa-qiagen | Qiagen | ganzes Logo | Commons | Qiagen Logo.svg | gemeinfrei |
| fa-qnity | Qnity Electronics | ganzes Logo | Commons | Qnity Electronics logo.jpg | gemeinfrei |
| fa-qorvo | Qorvo | ganzes Logo | Commons | Qorvo logo black.png | gemeinfrei |
| fa-qualcomm | Qualcomm | ganzes Logo | Paket | Qualcomm-Logo.svg | gemeinfrei |
| fa-qualys | Qualys | ganzes Logo | Commons | Logo-Qualys.svg | gemeinfrei |
| fa-rabobank | Rabobank | ganzes Logo | Commons | Rabobank text logo.svg | gemeinfrei |
| fa-rainbowrobotics | Rainbow Robotics | ganzes Logo | Commons | Rainbow Robotics Logo Black.png | gemeinfrei |
| fa-rakuten | Rakuten | ganzes Logo | Commons | Rakuten Global Brand Logo.svg | gemeinfrei |
| fa-ralphlauren | Ralph Lauren | ganzes Logo | Commons | Ralph Lauren logo.svg | gemeinfrei |
| fa-randstad | Randstad | ganzes Logo | Commons | Randstad Logo.svg | gemeinfrei |
| fa-rational | Rational | ganzes Logo | Commons | Rational AG 201x logo.svg | gemeinfrei |
| fa-raymondjamesfinancial | Raymond James Financial | ganzes Logo | Commons | Raymond James Logo.JPG | gemeinfrei |
| fa-rayonier | Rayonier | ganzes Logo | Commons | Rayonier logo.svg | gemeinfrei |
| fa-rbi | Raiffeisen Bank International | ganzes Logo | Commons | Logo Raiffeisen Bank International RBI relaunch 2023.svg | gemeinfrei |
| fa-rci | RCI Banque | ganzes Logo | Commons | RCI Banque logo.png | gemeinfrei |
| fa-realtyincome | Realty Income | ganzes Logo | Commons | Realty Income logo.svg | gemeinfrei |
| fa-recruit | Recruit | ganzes Logo | Commons | Recruit Holdings logo.svg | gemeinfrei |
| fa-redcarepharmacy | Redcare Pharmacy | ganzes Logo | Commons | Redcare Pharmacy Logo 2023.svg | gemeinfrei |
| fa-redeia | Redeia | ganzes Logo | Commons | Redeia logo.svg | gemeinfrei |
| fa-regencycenters | Regency Centers | ganzes Logo | Commons | Regency Centers Corporation logo.svg | gemeinfrei |
| fa-regeneron | Regeneron | ganzes Logo | Commons | Regeneron logo.svg | gemeinfrei |
| fa-regionsfinancial | Regions Financial | ganzes Logo | Commons | Regions Financial Corp logo.svg | gemeinfrei |
| fa-relx | RELX | ganzes Logo | Commons | RELX logo.svg | gemeinfrei |
| fa-renault | Renault | ganzes Logo | Commons | 2021 Renault Group logo.svg | gemeinfrei |
| fa-renk | Renk | ganzes Logo | Commons | RENK Logo RGB.svg | gemeinfrei |
| fa-rentenbank | Rentenbank | ganzes Logo | Commons | Rentenbank logo.svg | gemeinfrei |
| fa-repsol | Repsol | ganzes Logo | Commons | Repsol 2025.svg | gemeinfrei |
| fa-republicservices | Republic Services | ganzes Logo | Commons | Republic Services logo.svg | gemeinfrei |
| fa-resmed | ResMed | ganzes Logo | Commons | Resmed Logo 2025.png | CC0 |
| fa-revvity | Revvity | ganzes Logo | Commons | Revvity Logo.png | gemeinfrei |
| fa-rga | Reinsurance Group of America | ganzes Logo | Commons | Reinsurance Group of America logo.jpg | gemeinfrei |
| fa-rheinmetall | Rheinmetall | ganzes Logo | Commons | Rheinmetall Logo 2021.svg | gemeinfrei |
| fa-richemont | Richemont | ganzes Logo | Commons | Logo Richemont.svg | gemeinfrei |
| fa-riotinto | Rio Tinto | ganzes Logo | Commons | Rio Tinto.svg | gemeinfrei |
| fa-roberthalf | Robert Half | ganzes Logo | Commons | Robert Half logo.svg | gemeinfrei |
| fa-robinhood | Robinhood | ganzes Logo | Commons | Robinhood Markets logo.png | gemeinfrei |
| fa-roblox | Roblox | ganzes Logo | Commons | Roblox Corporation 2025 logo.svg | gemeinfrei |
| fa-roche | Roche | ganzes Logo | Commons | Hoffmann-La Roche logo.svg | gemeinfrei |
| fa-rocketlab | Rocket Lab | ganzes Logo | Commons | Rocket Lab logo.svg | gemeinfrei |
| fa-rockwell | Rockwell Automation | ganzes Logo | Commons | Rockwell Automation logo (2019).svg | gemeinfrei |
| fa-rogers | Rogers Communications | ganzes Logo | Commons | Rogers Communications (2015).svg | gemeinfrei |
| fa-rollins | Rollins | ganzes Logo | Commons | Rollins, Inc. Logo.svg | gemeinfrei |
| fa-rollsroyce | Rolls-Royce | ganzes Logo | Commons | Rolls royce holdings logo.svg | gemeinfrei |
| fa-ropertechnologies | Roper Technologies | ganzes Logo | Commons | Roper Technologies logo.svg | gemeinfrei |
| fa-rossstores | Ross Stores | ganzes Logo | Commons | Ross Stores logo.svg | gemeinfrei |
| fa-royalbankofcanada | Royal Bank of Canada | ganzes Logo | Commons | RBC logo.jpg | CC0 |
| fa-royalcaribbean | Royal Caribbean | ganzes Logo | Commons | Royal Caribbean Group logo.svg | gemeinfrei |
| fa-royalgold | Royal Gold | ganzes Logo | Commons | Royal Gold logo.svg | gemeinfrei |
| fa-rtl | RTL | ganzes Logo | Commons | RTL Group 2021.svg | gemeinfrei |
| fa-rtx | RTX | ganzes Logo | Commons | RTX Raytheon Technologies logo.svg | gemeinfrei |
| fa-rubrik | Rubrik | ganzes Logo | Commons | Rubrik Logo.svg | gemeinfrei |
| fa-rwe | RWE | ganzes Logo | Commons | RWE Logo 2020.svg | gemeinfrei |
| fa-saab | Saab | ganzes Logo | Commons | Saab wordmark blue.svg | gemeinfrei |
| fa-sabesp | Sabesp | ganzes Logo | Commons | Sabesp.svg | gemeinfrei |
| fa-safholland | SAF-Holland | ganzes Logo | Commons | SAFHolland.svg | gemeinfrei |
| fa-safran | Safran | ganzes Logo | Commons | Safran 2016 logo.svg | gemeinfrei |
| fa-sage | Sage Group | ganzes Logo | Commons | Sage-logo svg.svg | gemeinfrei |
| fa-saintgobain | Saint-Gobain | ganzes Logo | Commons | Saint-Gobain Logo 2025.png | gemeinfrei |
| fa-salesforce | Salesforce | ganzes Logo | Paket | Salesforce.com logo.svg | gemeinfrei |
| fa-salmar | SalMar | ganzes Logo | Commons | SalMar.svg | gemeinfrei |
| fa-samsungelectronics | Samsung Electronics | ganzes Logo | Commons | Samsung wordmark.svg | gemeinfrei |
| fa-samsunglife | Samsung Life Insurance | ganzes Logo | Commons | Samsung Life Insurance logo.svg | gemeinfrei |
| fa-sandisk | SanDisk | ganzes Logo | Commons | SanDisk 2024 logo.svg | gemeinfrei |
| fa-sandoz | Sandoz | ganzes Logo | Commons | Sandoz-Blue.svg | gemeinfrei |
| fa-sandvik | Sandvik | ganzes Logo | Commons | SANDVIK.svg | gemeinfrei |
| fa-sanofi | Sanofi | ganzes Logo | Commons | Sanofi-2022.svg | gemeinfrei |
| fa-santander | Banco Santander | Teil oder andere Anordnung | Paket | Banco Santander Logotipo.svg | gemeinfrei |
| fa-sap | SAP | ganzes Logo | Paket | SAP 2011 logo.svg | gemeinfrei |
| fa-sartorius | Sartorius | ganzes Logo | Paket | Sartorius-Logo-2020.svg | gemeinfrei |
| fa-saudiaramco | Saudi Aramco | ganzes Logo | Commons | Saudi aramco logo.svg | gemeinfrei |
| fa-sbacommunications | SBA Communications | ganzes Logo | Commons | SBA Communications Logo.svg | gemeinfrei |
| fa-sbiholdings | SBI Holdings | ganzes Logo | Commons | SBI Holdings logo.svg | gemeinfrei |
| fa-schaeffler | Schaeffler | ganzes Logo | Commons | Schaeffler logo.svg | gemeinfrei |
| fa-schalke | FC Schalke 04 | ganzes Logo | Commons | FC Schalke 04 Logo.svg | gemeinfrei |
| fa-schneider | Schneider Electric | ganzes Logo | Commons | Schneider Electric 2007.svg | gemeinfrei |
| fa-schottpharma | Schott Pharma | ganzes Logo | Commons | Schott Pharma Logo 2022.svg | gemeinfrei |
| fa-schwab | Charles Schwab | ganzes Logo | Paket | Charles Schwab Corporation logo.svg | gemeinfrei |
| fa-scor | SCOR | ganzes Logo | Commons | Scor.svg | gemeinfrei |
| fa-scotiabank | Scotiabank | ganzes Logo | Commons | Scotiabank logo.svg | gemeinfrei |
| fa-scout24 | Scout24 | ganzes Logo | Commons | Scout24 Logo 2020.svg | gemeinfrei |
| fa-sea | Sea | ganzes Logo | Commons | Sea Group logo.svg | gemeinfrei |
| fa-seagate | Seagate | ganzes Logo | Paket | Seagate logo.svg | gemeinfrei |
| fa-seb | Skandinaviska Enskilda Banken | ganzes Logo | Commons | SEB Logo.svg | gemeinfrei |
| fa-secunet | secunet | ganzes Logo | Commons | Secunet Security Networks Logo 2020.svg | gemeinfrei |
| fa-sentinelone | SentinelOne | ganzes Logo | Commons | SentinelOne logo.svg | gemeinfrei |
| fa-servicenow | ServiceNow | ganzes Logo | Commons | ServiceNow logo.svg | gemeinfrei |
| fa-ses | SES | ganzes Logo | Commons | SES S.A. 2025.svg | gemeinfrei |
| fa-severntrent | Severn Trent | ganzes Logo | Commons | Severn Trent logo.svg | gemeinfrei |
| fa-sfcenergy | SFC Energy | ganzes Logo | Commons | SFC-Energy-Logo.svg | gemeinfrei |
| fa-sglcarbon | SGL Carbon | ganzes Logo | Commons | SGL Carbon Logo.svg | gemeinfrei |
| fa-sgs | SGS | ganzes Logo | Commons | SGS Logo.svg | gemeinfrei |
| fa-shell | Shell | ganzes Logo | Commons | Shell wordmark 2019.svg | gemeinfrei |
| fa-sherwinwilliams | Sherwin-Williams | ganzes Logo | Commons | Sherwin-Williams wordmark.svg | gemeinfrei |
| fa-shimano | Shimano | ganzes Logo | Commons | Shimano logo.svg | gemeinfrei |
| fa-shinhan | Shinhan Bank | ganzes Logo | Commons | Shinhan Bank Logo (ENG).svg | gemeinfrei |
| fa-shopify | Shopify | ganzes Logo | Paket | Shopify logo 2018.svg | gemeinfrei |
| fa-siemens | Siemens | ganzes Logo | Paket | Siemens AG logo.svg | gemeinfrei |
| fa-siemensenergy | Siemens Energy | ganzes Logo | Commons | Siemens Energy logo.svg | gemeinfrei |
| fa-siemenshealthineers | Siemens Healthineers | ganzes Logo | Commons | Siemens Healthineers logo.svg | gemeinfrei |
| fa-sig | SIG Group | ganzes Logo | Commons | SIG Holding logo.svg | gemeinfrei |
| fa-signify | Signify | ganzes Logo | Commons | Signify logo.svg | gemeinfrei |
| fa-sika | Sika | ganzes Logo | Commons | Logo Sika AG.svg | gemeinfrei |
| fa-siltronic | Siltronic | ganzes Logo | Commons | Siltronic Logo.svg | gemeinfrei |
| fa-simmo | S IMMO | ganzes Logo | Commons | S IMMO logo.svg | gemeinfrei |
| fa-simonproperty | Simon Property | ganzes Logo | Commons | Simon Property Group Logo 2014.svg | gemeinfrei |
| fa-siriusxm | Sirius XM | ganzes Logo | Commons | Sirius XM logo 2023.svg | gemeinfrei |
| fa-sixt | Sixt | ganzes Logo | Commons | Sixt Logo 2023.svg | gemeinfrei |
| fa-sk | SK Inc | ganzes Logo | Commons | SK logo.svg | gemeinfrei |
| fa-skhynix | SK hynix | ganzes Logo | Commons | SK Hynix.svg | gemeinfrei |
| fa-skyworks | Skyworks | ganzes Logo | Commons | Skyworks logo.svg | gemeinfrei |
| fa-slb | SLB | ganzes Logo | Commons | SLB Logo 2022.svg | gemeinfrei |
| fa-sma | SMA Solar Technology | ganzes Logo | Commons | Logo SMA.svg | gemeinfrei |
| fa-smccorp | SMC | ganzes Logo | Commons | Logo SMC Corporation.svg | gemeinfrei |
| fa-smfg | Sumitomo Mitsui Financial | ganzes Logo | Commons | SMFG logo 2018.svg | gemeinfrei |
| fa-smurfitwestrock | Smurfit Westrock | ganzes Logo | Commons | Smurfit Westrock (logo).svg | gemeinfrei |
| fa-snam | Snam | ganzes Logo | Commons | Snam Logo.svg | gemeinfrei |
| fa-snapon | Snap-on | ganzes Logo | Commons | Snap-on logo.svg | gemeinfrei |
| fa-sncf | SNCF | Teil oder andere Anordnung | Paket | SNCF Réseau.png | gemeinfrei |
| fa-snowflake | Snowflake | ganzes Logo | Commons | Snowflake Logo.svg | gemeinfrei |
| fa-societegenerale | Société Générale | ganzes Logo | Commons | Logo-SG-Société-Générale.svg | gemeinfrei |
| fa-softbank | SoftBank | ganzes Logo | Commons | SoftBank Group logo.svg | gemeinfrei |
| fa-solvay | Solvay | ganzes Logo | Commons | Solvay Logo 2023.svg | gemeinfrei |
| fa-solventum | Solventum | ganzes Logo | Commons | Solventum logo 2024.png | gemeinfrei |
| fa-sonova | Sonova | ganzes Logo | Commons | Sonova Logo.svg | gemeinfrei |
| fa-sony | Sony | ganzes Logo | Commons | Sony logo.svg | gemeinfrei |
| fa-southern | Southern Company | ganzes Logo | Commons | Southern Company newer logo.svg | gemeinfrei |
| fa-southwestairlines | Southwest Airlines | ganzes Logo | Commons | Southwest Airlines logo 2014.svg | gemeinfrei |
| fa-spacex | SpaceX | ganzes Logo | Commons | SpaceX-Logo.svg | gemeinfrei |
| fa-spglobal | S&P Global | ganzes Logo | Commons | S&P Global logo.svg | gemeinfrei |
| fa-spie | SPIE | ganzes Logo | Commons | SPIE (Unternehmen) logo.svg | gemeinfrei |
| fa-spotify | Spotify | ganzes Logo | Commons | Spotify New Full Logo RGB Green.png | CC0 |
| fa-springernature | Springer Nature | Teil oder andere Anordnung | Paket | Springer Nature Logo.svg | gemeinfrei |
| fa-sse | SSE | ganzes Logo | Commons | SSE plc 2021 logo.svg | gemeinfrei |
| fa-stabilus | Stabilus | ganzes Logo | Commons | Stabilus.svg | gemeinfrei |
| fa-stada | Stada | ganzes Logo | Commons | Stada logo.svg | gemeinfrei |
| fa-standardchartered | Standard Chartered | ganzes Logo | Commons | Standard Chartered (2021).svg | gemeinfrei |
| fa-stanleyblackdecker | Stanley Black & Decker | ganzes Logo | Commons | Stanley Black & Decker Logo.svg | gemeinfrei |
| fa-starbucks | Starbucks | ganzes Logo | Commons | Starbucks coffee wordmark.png | gemeinfrei |
| fa-statestreet | State Street | ganzes Logo | Commons | State-street-logo-final.svg | gemeinfrei |
| fa-steeldynamics | Steel Dynamics | ganzes Logo | Commons | Steel Dynamics.svg | gemeinfrei |
| fa-stellantis | Stellantis | ganzes Logo | Paket | Stellantis.svg | gemeinfrei |
| fa-steris | STERIS | ganzes Logo | Commons | Steris logo.svg | gemeinfrei |
| fa-stifel | Stifel Financial | ganzes Logo | Commons | Stifel Financial Corp wordmark.svg | gemeinfrei |
| fa-stmicro | STMicroelectronics | Teil oder andere Anordnung | Paket | ST logo 2020 blue V.svg | gemeinfrei |
| fa-sto | Sto | ganzes Logo | Commons | Sto Logo.svg | gemeinfrei |
| fa-storebrand | Storebrand | ganzes Logo | Commons | Storebrand-logo.svg | gemeinfrei |
| fa-strabag | Strabag | ganzes Logo | Commons | Strabag SE Logo 2008.svg | gemeinfrei |
| fa-strategy | Strategy | ganzes Logo | Commons | Strategy logo (2025).svg | gemeinfrei |
| fa-straumann | Straumann | ganzes Logo | Commons | Straumann Logo.svg | gemeinfrei |
| fa-stroeer | Ströer | ganzes Logo | Commons | Ströer Media logo.svg | gemeinfrei |
| fa-stryker | Stryker | ganzes Logo | Commons | Stryker logo.svg | gemeinfrei |
| fa-subsea7 | Subsea 7 | ganzes Logo | Commons | Subsea7.svg | gemeinfrei |
| fa-suedzucker | Südzucker | ganzes Logo | Commons | Südzucker-Logo.svg | gemeinfrei |
| fa-sulzer | Sulzer | ganzes Logo | Commons | Sulzer AG logo.svg | gemeinfrei |
| fa-sunhungkai | Sun Hung Kai Properties | ganzes Logo | Commons | Sun Hung Kai Properties logo.svg | gemeinfrei |
| fa-supermicro | Super Micro Computer | ganzes Logo | Commons | Super Micro Computer Logo.svg | gemeinfrei |
| fa-sussmicrotec | Süss Microtec | ganzes Logo | Commons | Suss logo 2024.svg | gemeinfrei |
| fa-svenskahandelsbanken | Svenska Handelsbanken | ganzes Logo | Commons | Handelsbanken.svg | gemeinfrei |
| fa-swatch | Swatch Group | ganzes Logo | Commons | Swatch-group.svg | gemeinfrei |
| fa-swedbank | Swedbank | ganzes Logo | Commons | Swedbank wordmark.svg | gemeinfrei |
| fa-swisscom | Swisscom | ganzes Logo | Commons | Swisscom Logo 2025.svg | gemeinfrei |
| fa-swissprimesite | Swiss Prime Site | ganzes Logo | Commons | Swiss Prime Site Logo 2023.svg | gemeinfrei |
| fa-swissre | Swiss Re | ganzes Logo | Commons | Swiss Re 2013 logo.svg | gemeinfrei |
| fa-symrise | Symrise | ganzes Logo | Commons | Symrise wordmark logo.svg | gemeinfrei |
| fa-synchronyfinancial | Synchrony Financial | ganzes Logo | Commons | Synchrony Financial logo.svg | gemeinfrei |
| fa-synopsys | Synopsys | ganzes Logo | Commons | Synopsys Logo.svg | gemeinfrei |
| fa-sysco | Sysco | ganzes Logo | Commons | Sysco-Logo.svg | gemeinfrei |
| fa-tagimmobilien | TAG Immobilien | ganzes Logo | Commons | TAG Immobilien logo.svg | gemeinfrei |
| fa-takedapharmaceutical | Takeda | ganzes Logo | Commons | Takeda Pharmaceutical Company logo.svg | gemeinfrei |
| fa-taketwo | Take-Two Interactive | ganzes Logo | Commons | Take-Two Interactive Logo.svg | gemeinfrei |
| fa-takkt | Takkt | ganzes Logo | Commons | Takkt logo.svg | gemeinfrei |
| fa-talanx | Talanx | ganzes Logo | Commons | Talanx.svg | gemeinfrei |
| fa-tapestry | Tapestry | ganzes Logo | Commons | Tapestry logo.svg | gemeinfrei |
| fa-target | Target | Teil oder andere Anordnung | Paket | Target logo.svg | gemeinfrei |
| fa-tcenergy | TC Energy | ganzes Logo | Commons | TC Energy Logo May 2019.svg | gemeinfrei |
| fa-tcs | Tata Consultancy Services | ganzes Logo | Commons | Tcs-logo-1.svg | gemeinfrei |
| fa-tdcnet | TDC Net | ganzes Logo | Commons | TDC NET logo.svg | gemeinfrei |
| fa-teamviewer | TeamViewer | Teil oder andere Anordnung | Paket | TeamViewer logo new.svg | gemeinfrei |
| fa-technipfmc | TechnipFMC | ganzes Logo | Commons | TechnipFMC logo.svg | gemeinfrei |
| fa-teck | Teck Resources | ganzes Logo | Commons | Teck Resources logo.svg | gemeinfrei |
| fa-teconnectivity | TE Connectivity | ganzes Logo | Commons | TE Connectivity logo.svg | gemeinfrei |
| fa-teledyne | Teledyne | ganzes Logo | Commons | Teledyne logo.svg | gemeinfrei |
| fa-teleflex | Teleflex | ganzes Logo | Commons | Teleflex logo.svg | gemeinfrei |
| fa-telefonica | Telefónica | ganzes Logo | Commons | Telefónica 2021 logo.svg | gemeinfrei |
| fa-telekom | Deutsche Telekom | ganzes Logo | Paket | Deutsche Telekom 2022.svg | gemeinfrei |
| fa-telenor | Telenor | ganzes Logo | Commons | Telenor Group Logo.svg | gemeinfrei |
| fa-teleperformance | Teleperformance | ganzes Logo | Commons | Teleperformance logo.svg | gemeinfrei |
| fa-telkomindonesia | Telkom Indonesia | ganzes Logo | Commons | Logo Telkom Indonesia 2013.png | gemeinfrei |
| fa-tempusai | Tempus AI | ganzes Logo | Commons | Tempus AI logo.svg | gemeinfrei |
| fa-tencent | Tencent | ganzes Logo | Commons | Tencent logo 2017.svg | gemeinfrei |
| fa-tenethealthcare | Tenet Healthcare | ganzes Logo | Commons | Tenet Health logo.png | gemeinfrei |
| fa-tennet | TenneT | ganzes Logo | Commons | Logo of TenneT.svg | gemeinfrei |
| fa-teradyne | Teradyne | ganzes Logo | Commons | Teradyne logo 2014.svg | gemeinfrei |
| fa-terna | Terna | ganzes Logo | Commons | Logo Terna.svg | gemeinfrei |
| fa-tesla | Tesla | ganzes Logo | Commons | Tesla Motors.svg | gemeinfrei |
| fa-tetratech | Tetra Tech | ganzes Logo | Commons | Tetra Tech.svg | gemeinfrei |
| fa-teva | Teva Pharmaceutical Industries | ganzes Logo | Commons | Teva Pharmaceuticals logo.png | gemeinfrei |
| fa-textron | Textron | ganzes Logo | Commons | Textron.svg | gemeinfrei |
| fa-thales | Thales | ganzes Logo | Commons | Thales Logo.svg | gemeinfrei |
| fa-thermofisherscientific | Thermo Fisher Scientific | ganzes Logo | Commons | Thermo Fisher Scientific logo.svg | gemeinfrei |
| fa-thomsonreuters | Thomson Reuters | ganzes Logo | Commons | Thomson Reuters logo (2020).jpg | gemeinfrei |
| fa-thyssenkrupp | thyssenkrupp | ganzes Logo | Commons | Thyssenkrupp AG Logo 2015.svg | gemeinfrei |
| fa-ti | Texas Instruments | ganzes Logo | Paket | TexasInstruments-Logo.svg | gemeinfrei |
| fa-tjx | TJX | ganzes Logo | Commons | TJX Logo.svg | gemeinfrei |
| fa-tkms | TKMS | ganzes Logo | Commons | TKMS Logo 2025.svg | gemeinfrei |
| fa-tko | TKO Group | ganzes Logo | Commons | TKO Group Holdings Logo 2025.svg | gemeinfrei |
| fa-tmobileus | T-Mobile US | ganzes Logo | Commons | T-Mobile US Logo 2022 RGB Magenta on Transparent.svg | gemeinfrei |
| fa-tokiomarine | Tokio Marine | ganzes Logo | Commons | Tokio Marine Logo.svg | gemeinfrei |
| fa-tokyoelectron | Tokyo Electron | ganzes Logo | Commons | Tokyo Electron logo.svg | gemeinfrei |
| fa-tonies | Tonies | ganzes Logo | Commons | Tonies Logo 2025.svg | gemeinfrei |
| fa-torontodominionbank | Toronto-Dominion Bank | ganzes Logo | Commons | Toronto-Dominion Bank logo.svg | gemeinfrei |
| fa-totalenergies | TotalEnergies | ganzes Logo | Commons | TotalEnergies wordmark (2021-present).svg | gemeinfrei |
| fa-toyota | Toyota | ganzes Logo | Paket | Toyota Symbol.svg | gemeinfrei |
| fa-tractorsupply | Tractor Supply | ganzes Logo | Commons | TractorSupplyCompanylogo.svg | gemeinfrei |
| fa-tradedesk | The Trade Desk | ganzes Logo | Commons | The Trade Desk.svg | gemeinfrei |
| fa-trane | Trane Technologies | ganzes Logo | Commons | TraneTechnologieslogo.svg | gemeinfrei |
| fa-transdigm | TransDigm | ganzes Logo | Commons | TransDigm Group logo.svg | gemeinfrei |
| fa-transocean | Transocean | ganzes Logo | Commons | Transocean logo.svg | gemeinfrei |
| fa-traton | Traton | ganzes Logo | Commons | Traton Group logo.svg | gemeinfrei |
| fa-trendmicro | Trend Micro | ganzes Logo | Commons | Trend Micro logo.svg | gemeinfrei |
| fa-trimble | Trimble | ganzes Logo | Commons | Trimble Logo.svg | gemeinfrei |
| fa-tripadvisor | Tripadvisor | ganzes Logo | Commons | Tripadvisor 2025 Logo.svg | gemeinfrei |
| fa-troweprice | T. Rowe Price | ganzes Logo | Commons | T. Rowe Price Logo 2017.png | gemeinfrei |
| fa-truistfinancial | Truist Financial | ganzes Logo | Commons | Truist Financial logo.svg | gemeinfrei |
| fa-tsmc | TSMC | ganzes Logo | Commons | TSMC wordmark.svg | gemeinfrei |
| fa-tui | TUI | Teil oder andere Anordnung | Paket | TUI-AG-Logo.svg | gemeinfrei |
| fa-tuicruises | TUI Cruises | ganzes Logo | Commons | TUI Cruises logo.svg | gemeinfrei |
| fa-tysonfoods | Tyson Foods | ganzes Logo | Commons | Tyson Foods corporate logo (2024).svg | gemeinfrei |
| fa-uber | Uber | ganzes Logo | Paket | Uber logo 2018.svg | gemeinfrei |
| fa-ucb | UCB | ganzes Logo | Commons | Ucb Logo.svg | gemeinfrei |
| fa-uhs | Universal Health Services | ganzes Logo | Commons | UHS logo.svg | gemeinfrei |
| fa-ultabeauty | Ulta Beauty | ganzes Logo | Commons | Ulta Beauty logo.svg | gemeinfrei |
| fa-umb | UMB Financial | ganzes Logo | Commons | UMB Financial logo.svg | gemeinfrei |
| fa-underarmour | Under Armour | ganzes Logo | Commons | Under armour logo.svg | gemeinfrei |
| fa-underberg | Underberg | ganzes Logo | Commons | Underberg logo.svg | gemeinfrei |
| fa-unicredit | UniCredit | ganzes Logo | Commons | Unicredit logo.svg | gemeinfrei |
| fa-unilever | Unilever | ganzes Logo | Commons | Unilever text logo.svg | gemeinfrei |
| fa-unionpacific | Union Pacific | ganzes Logo | Commons | Union pacific railroad logo.svg | gemeinfrei |
| fa-uniper | Uniper | ganzes Logo | Commons | Uniper logo.svg | gemeinfrei |
| fa-unipol | Unipol Gruppo | ganzes Logo | Commons | Logo Unipol 2025.svg | gemeinfrei |
| fa-unitedairlines | United Airlines | ganzes Logo | Commons | United Airlines wordmark.svg | gemeinfrei |
| fa-unitedhealth | UnitedHealth | ganzes Logo | Commons | UnitedHealth Group logo.svg | gemeinfrei |
| fa-unitedinternet | United Internet | ganzes Logo | Commons | UnitedInternet logo.svg | gemeinfrei |
| fa-unitedrentals | United Rentals | ganzes Logo | Commons | United Rentals Logo.svg | gemeinfrei |
| fa-unitedutilities | United Utilities | ganzes Logo | Commons | United Utilities logo.svg | gemeinfrei |
| fa-unum | Unum | ganzes Logo | Commons | Unum Group logo.svg | gemeinfrei |
| fa-uob | United Overseas Bank | ganzes Logo | Commons | UOB Logo (2022).svg | gemeinfrei |
| fa-ups | United Parcel Service | ganzes Logo | Commons | United Parcel Service logo 2014.svg | gemeinfrei |
| fa-usbancorp | U.S. Bancorp | ganzes Logo | Commons | US Bancorp logo 2023 color.svg | gemeinfrei |
| fa-usfoods | US Foods | ganzes Logo | Commons | US Foods logo.svg | gemeinfrei |
| fa-valeo | Valeo | ganzes Logo | Commons | Valeo Logo.svg | gemeinfrei |
| fa-valeroenergy | Valero Energy | ganzes Logo | Commons | Valero Energy logo.svg | gemeinfrei |
| fa-varenergi | Vår Energi | ganzes Logo | Commons | Varenergi logo.svg | gemeinfrei |
| fa-veeva | Veeva Systems | ganzes Logo | Commons | Veeva Systems Logo.svg | gemeinfrei |
| fa-ventas | Ventas | ganzes Logo | Commons | Ventas Logo.svg | gemeinfrei |
| fa-veolia | Veolia | ganzes Logo | Commons | Veolia logo.svg | gemeinfrei |
| fa-veralto | Veralto | ganzes Logo | Commons | Veralto logo.svg | gemeinfrei |
| fa-verbio | Verbio | ganzes Logo | Commons | Verbio logo.svg | gemeinfrei |
| fa-verbund | Verbund | ganzes Logo | Commons | Verbund.svg | gemeinfrei |
| fa-verisign | VeriSign | ganzes Logo | Paket | Verisign logo.svg | gemeinfrei |
| fa-verizoncommunications | Verizon | ganzes Logo | Commons | Verizon 2024.svg | gemeinfrei |
| fa-vertexpharmaceuticals | Vertex Pharmaceuticals | ganzes Logo | Commons | VertexPharma-logo2.png | gemeinfrei |
| fa-vertiv | Vertiv | ganzes Logo | Commons | Vertiv logo.svg | gemeinfrei |
| fa-verve | Verve Group | ganzes Logo | Commons | Verve Logo 2024.svg | gemeinfrei |
| fa-vestas | Vestas | ganzes Logo | Commons | Vestas.svg | gemeinfrei |
| fa-vf | VF | ganzes Logo | Commons | VF Corporation logo.svg | gemeinfrei |
| fa-viasat | Viasat | ganzes Logo | Commons | Viasat.svg | gemeinfrei |
| fa-viatris | Viatris | ganzes Logo | Commons | Viatris.svg | gemeinfrei |
| fa-vig | Vienna Insurance Group | ganzes Logo | Commons | Vienna Insurance Group.svg | gemeinfrei |
| fa-villeroyboch | Villeroy & Boch | ganzes Logo | Commons | Villeroy & Boch logo.svg | gemeinfrei |
| fa-vinci | Vinci | ganzes Logo | Commons | Vinci (Unternehmen) logo.svg | gemeinfrei |
| fa-vincorion | Vincorion | ganzes Logo | Commons | Vincorion Logo 2019.svg | gemeinfrei |
| fa-viridien | Viridien | ganzes Logo | Commons | Viridien Logo 2024.svg | gemeinfrei |
| fa-visa | Visa | ganzes Logo | Commons | Visa Inc. logo (2021–present).svg | gemeinfrei |
| fa-vivendi | Vivendi | ganzes Logo | Commons | Logo vivendi.svg | gemeinfrei |
| fa-vodafone | Vodafone | ganzes Logo | Commons | Vodafone logo 2017.svg | gemeinfrei |
| fa-voestalpine | Voestalpine | ganzes Logo | Commons | Voestalpine 2017 logo.svg | gemeinfrei |
| fa-volvo | Volvo | ganzes Logo | Commons | Volvo-Spread-Word-Mark-Black.svg | gemeinfrei |
| fa-vonovia | Vonovia | ganzes Logo | Commons | Vonovia Logo.svg | gemeinfrei |
| fa-vontier | Vontier | ganzes Logo | Commons | Cdnlogo.com vontier-logo.svg | CC0 |
| fa-vornadorealtytrust | Vornado Realty Trust | ganzes Logo | Commons | Vornado Realty Trust logo.png | gemeinfrei |
| fa-vossloh | Vossloh | ganzes Logo | Commons | Vossloh Logo.svg | gemeinfrei |
| fa-vulcanmaterials | Vulcan Materials | ganzes Logo | Commons | Vulcan Materials logo.svg | gemeinfrei |
| fa-vw | Volkswagen | ganzes Logo | Commons | Volkswagen logo 2019.svg | gemeinfrei |
| fa-vwbank | Volkswagen Bank | ganzes Logo | Commons | Volkswagen Bank logo.svg | gemeinfrei |
| fa-wabtec | Wabtec | ganzes Logo | Commons | Wabtec logo.svg | gemeinfrei |
| fa-wackerchemie | Wacker Chemie | ganzes Logo | Commons | Wacker Chemie.svg | gemeinfrei |
| fa-wackerneuson | Wacker Neuson | ganzes Logo | Commons | Wacker neuson group logo.svg | gemeinfrei |
| fa-walmart | Walmart | ganzes Logo | Paket | Walmart logo (2025).svg | gemeinfrei |
| fa-warnerbrosdiscovery | Warner Bros. Discovery | ganzes Logo | Commons | Warner Bros. Discovery.svg | gemeinfrei |
| fa-washtec | WashTec | ganzes Logo | Commons | WashTec AG logo.svg | gemeinfrei |
| fa-wastemanagement | Waste Management | ganzes Logo | Commons | Waste Management partial logo.svg | gemeinfrei |
| fa-waters | Waters | ganzes Logo | Commons | Waters Corporation Logo.svg | gemeinfrei |
| fa-weichai | Weichai Power | ganzes Logo | Commons | Weichai Logo Transparent3.png | gemeinfrei |
| fa-weir | Weir Group | ganzes Logo | Commons | Weir-Logo.svg | gemeinfrei |
| fa-wellsfargo | Wells Fargo | ganzes Logo | Paket | Wells Fargo Logo (2020).svg | gemeinfrei |
| fa-welltower | Welltower | ganzes Logo | Commons | Welltower Logo 2025.svg | gemeinfrei |
| fa-weltbank | Weltbank | ganzes Logo | Commons | The World Bank logo.svg | gemeinfrei |
| fa-werderbremen | Werder Bremen | ganzes Logo | Commons | SV-Werder-Bremen-Logo.svg | gemeinfrei |
| fa-westerndigital | Western Digital | ganzes Logo | Paket | WD Logo.svg | gemeinfrei |
| fa-westernunion | Western Union | ganzes Logo | Commons | Western Union current logo.svg | gemeinfrei |
| fa-westpac | Westpac | ganzes Logo | Commons | Westpac logo.svg | gemeinfrei |
| fa-westpharma | West Pharmaceutical Services | ganzes Logo | Commons | Logo of West Pharmaceutical Services (2020).svg | gemeinfrei |
| fa-westwing | Westwing | ganzes Logo | Commons | Westwing-Logo-2023.svg | gemeinfrei |
| fa-weyerhaeuser | Weyerhaeuser | ganzes Logo | Commons | Weyerhaeuser.svg | gemeinfrei |
| fa-whirlpool | Whirlpool | ganzes Logo | Commons | Whirlpool Corporation Logo (as of 2017).svg | gemeinfrei |
| fa-wienerberger | Wienerberger | ganzes Logo | Commons | Wienerberger logo.svg | gemeinfrei |
| fa-wiley | John Wiley & Sons | ganzes Logo | Commons | Wiley logo.svg | gemeinfrei |
| fa-williams | Williams Companies | ganzes Logo | Commons | Williams Companies logo.svg | gemeinfrei |
| fa-williamssonoma | Williams-Sonoma | ganzes Logo | Commons | Williams-Sonoma, Inc. logo.png | gemeinfrei |
| fa-wolterskluwer | Wolters Kluwer | ganzes Logo | Commons | Wolterskluwer neu.png | gemeinfrei |
| fa-woodward | Woodward | ganzes Logo | Commons | Woodward Logo.svg | gemeinfrei |
| fa-workday | Workday | ganzes Logo | Paket | Workday logo.svg | gemeinfrei |
| fa-wpp | WPP | ganzes Logo | Commons | WPP 2020 logo.svg | gemeinfrei |
| fa-wuerth | Würth | ganzes Logo | Commons | Würth Group Logo 2010.svg | gemeinfrei |
| fa-wuerttembergische | Wüstenrot & Württembergische | ganzes Logo | Commons | Wüstenrot & Württembergische logo.svg | gemeinfrei |
| fa-wuxiapptec | WuXi AppTec | ganzes Logo | Commons | WuXi AppTec Logo.png | CC0 |
| fa-wwgrainger | W. W. Grainger | ganzes Logo | Commons | W. W. Grainger logo.svg | gemeinfrei |
| fa-wynnresorts | Wynn Resorts | ganzes Logo | Commons | Wynn Resorts logo 2025.png | gemeinfrei |
| fa-xcelenergy | Xcel Energy | ganzes Logo | Commons | Xcel-energy.svg | gemeinfrei |
| fa-xerox | Xerox | ganzes Logo | Commons | Xerox logo.svg | gemeinfrei |
| fa-xiaomi | Xiaomi | ganzes Logo | Commons | Xiaomi logo (2021-).svg | gemeinfrei |
| fa-xylem | Xylem | ganzes Logo | Commons | Xylem Logo.svg | gemeinfrei |
| fa-yumbrands | Yum! Brands | ganzes Logo | Commons | Yum! Brands logo.svg | gemeinfrei |
| fa-zalando | Zalando | Teil oder andere Anordnung | Paket | Zalando Logo 2024.svg | gemeinfrei |
| fa-zealnetwork | ZEAL Network | ganzes Logo | Commons | ZEAL.svg | gemeinfrei |
| fa-zf | ZF | ganzes Logo | Commons | ZF logo STD Blue 3CC.svg | gemeinfrei |
| fa-zijin | Zijin Mining | ganzes Logo | Commons | Zijin Mining Logo.svg | gemeinfrei |
| fa-zimmerbiomet | Zimmer Biomet | ganzes Logo | Commons | Zimmer Biomet logo.svg | gemeinfrei |
| fa-zoetis | Zoetis | ganzes Logo | Commons | Zoetis logo.svg | gemeinfrei |
| fa-zoom | Zoom Communications | ganzes Logo | Commons | Zoom Communications Logo.svg | gemeinfrei |
| fa-zscaler | Zscaler | ganzes Logo | Commons | Zscaler logo.png | gemeinfrei |
| fa-zurichinsurance | Zurich Insurance | ganzes Logo | Commons | Zurich Insurance Group logo.svg | gemeinfrei |

## Bausparkassen

Die Logos der Bausparkassen sind einzelne Dateien, `logos/bsv-*.webp` (höchstens 320 × 128 Pixel, weißer Grund, ohne Rand). Welche Bausparkasse welche Datei bekommt, steht in `bauspar.js` (`LOGO`) und für ihre Festgelder und Baufinanzierungen in `index.html` (`LOGO_NAME`). Geprüft am 23.12.2026: Lizenz bei Wikimedia Commons, Aussehen im Vergleich mit den Logos auf bausparkassen.de und lbs.de.

- LBS: Ein Logo für alle fünf Landesbausparkassen, ohne die Zeile „Bausparkasse der Sparkassen“, so wie heute auf lbs.de.
- Schwäbisch Hall: nur das Zeichen (rote Steine auf Gelb). Der ganze Schriftzug ist fast zehnmal so breit wie hoch und wäre in den Listen nicht lesbar.
- Alte Leipziger und Bausparkasse Mainz: Ihre Logos stehen in den Paketen mit den Firmenlogos (`fa-alteleipziger`, `fa-bausparkassemainz`, siehe „Versicherer“).
- Ohne Logo: Badenia (kein freies Logo gefunden). Dort steht der Name in der Kachel.

| Datei | Bausparkasse | Gezeigt | Quelle | Eintrag bei Wikimedia Commons | Lizenz dort |
| --- | --- | --- | --- | --- | --- |
| bsv-bhw | BHW | ganzes Logo | Commons | BHW Bausparkasse logo.svg | gemeinfrei |
| bsv-debeka | Debeka | ganzes Logo | Commons | Debeka 2023 logo.svg | gemeinfrei |
| bsv-lbs | LBS | ohne Zusatzzeile | Commons | Landesbausparkassen.svg | gemeinfrei |
| bsv-schwaebisch-hall | Schwäbisch Hall | nur das Zeichen | Commons | Bausparkasse Schwäbisch Hall Logo 07.2021.svg | gemeinfrei |
| bsv-signal-iduna | Signal Iduna | ganzes Logo | Commons | Signal Iduna logo.svg | gemeinfrei |
| bsv-wuestenrot | Wüstenrot | ganzes Logo | Commons | Logo Wüstenrot Bausparkasse AG.svg | gemeinfrei |

## Weitere Banken

Banken mit einem Tagesgeld-Angebot haben ihr Logo schon länger. Für Festgeld, Darlehen, Hausbank und Krypto kamen einzelne Dateien dazu, `logos/bank-*.webp` (höchstens 320 × 128 Pixel, weißer Grund, ohne Rand). Welche Bank welche Datei bekommt, steht in `index.html` (`LOGO_NAME` nach Namen, `LOGO_GRUPPE` für Banken einer Gruppe). Geprüft am 30.12.2026:

- Sparkassen, Volks- und Raiffeisenbanken, Sparda-Banken und PSD-Banken tragen das Zeichen ihrer Gruppe. Die Südtiroler Sparkasse und die Volksbank Vorarlberg gehören nicht dazu.
- Volks- und Raiffeisenbanken: nur das gemeinsame Zeichen, ohne den Namen der einzelnen Bank.
- GarantiBank International nutzt seit Juni 2019 die Marke der Gruppe, Garanti BBVA.
- Bitvavo: nur das Zeichen. Kraken: Zeichen der Marke, Lizenzangabe auf der Seite „public domain“.
- SWK Bank, Fondsdepot Bank, Bausparkasse Mainz und Alte Leipziger: Ihre Logos stehen in den Paketen mit den Firmenlogos (siehe „Versicherer“).
- Ohne Logo: Yapı Kredi (hochgeladen von jemand anderem, Quelle ist eine fremde Website), VietinBank (gemeinfrei, das Bild kam noch nicht an).
- Ohne Logo, weil dort nur eine frühere Fassung frei ist: Kommunalkredit, Bitpanda.
- Ohne Logo, weil dort bisher keines gefunden wurde oder nur das Logo der Konzernmutter: CA Auto Bank, HoistSpar, KT Bank, OYAK ANKER Bank, abcbank, Steyler Ethik Bank, Allgemeine Beamtenbank, Ascory Bank, Bankhaus Rautenschlein, Cronbank, Deutsche Skatbank, Evenord-Bank, MEINE BANK, mediserv Bank, MMV Bank, Myntro, Schrobenhausener Bank, Finst.

Wo ein Logo fehlt, stehen Buchstaben oder der Name in der Kachel.

| Datei | Bank | Gezeigt | Quelle | Eintrag bei Wikimedia Commons | Lizenz dort |
| --- | --- | --- | --- | --- | --- |
| bank-bitvavo | Bitvavo | nur das Zeichen | Commons | Bitvavo-mark-black.svg | gemeinfrei |
| bank-castell | Fürstlich Castell'sche Bank | ganzes Logo | Commons | Logo Fuerstlich Castellsche Bank.svg | gemeinfrei |
| bank-creditplus | Creditplus Bank | ganzes Logo | Commons | Creditplus Bank logo.svg | gemeinfrei |
| bank-dr-klein | Dr. Klein | ohne Zusatzzeile | Commons | Dr.klein-logo 2022.svg | gemeinfrei |
| bank-garanti | GarantiBank International | ganzes Logo | Commons | Garanti BBVA 2019.svg | gemeinfrei |
| bank-isbank | Isbank | ganzes Logo | Commons | Isbank logo.svg | gemeinfrei |
| bank-kraken | Kraken | ganzes Logo | Commons | K-logo-wikipedia.svg | gemeinfrei |
| bank-oberbank | Oberbank | ganzes Logo | Commons | Oberbank Logo.svg | gemeinfrei |
| bank-psd | PSD-Banken | ganzes Logo | Commons | PSD Bank logo.svg | gemeinfrei |
| bank-sparda | Sparda-Banken | ganzes Logo | Commons | Sparda Bank 2003 logo.svg | gemeinfrei |
| bank-sparkasse | Sparkassen | ganzes Logo | Commons | Sparkasse.svg | gemeinfrei |
| bank-vakifbank | VakifBank International | ganzes Logo | Commons | Vakıfbank logo.svg | gemeinfrei |
| bank-vr | Volks- und Raiffeisenbanken | nur das Zeichen | Commons | Volksbank Raiffeisenbank Rosenheim-Chiemsee eG Logo 2015.svg | gemeinfrei |
| bank-ziraat | Ziraat Bank | ganzes Logo | Commons | Ziraat Bankası 2025 Logo.svg | gemeinfrei |

## Anbieter von Altersvorsorgedepots

Banken, Broker und Fondsgesellschaften behalten das Logo, das sie schon in den anderen Bereichen haben. Neu dazu kamen einzelne Dateien, `logos/avd-*.webp` (höchstens 320 × 128 Pixel, weißer Grund, ohne Rand). Welcher Anbieter welche Datei bekommt, steht in `vorsorge-fest.json` (`logo`). Geprüft am 28.12.2026, jedes Logo auch gegen das Bild, das der Anbieter heute selbst nutzt:

- flatex: der linke Teil des Logos von flatexDEGIRO. Das eigene Logo bei Wikimedia Commons trägt noch den alten Zusatz „Online Broker“.
- Württembergische: ohne die Zeile „Partner von Wüstenrot“, so wie heute.
- Alte Leipziger, BarmeniaGothaer, DEVK, Hannoversche, LV 1871 und Stuttgarter: Ihre Logos stehen in den Paketen mit den Firmenlogos (siehe „Versicherer“), in `vorsorge-fest.json` als `fa:Name`.
- Ohne Logo, weil bei Wikimedia Commons nur eine frühere Fassung frei ist: Bitpanda.
- Ohne Logo, weil dort bisher keines gefunden wurde: Trading 212, Finanzen invest, Sunrise, UnitPlus, Oskar, Evergreen, bevestor, justTRADE, S Broker, Helvetia.

Wo ein Logo fehlt, steht der Name in der Kachel.

| Datei | Anbieter | Gezeigt | Quelle | Eintrag bei Wikimedia Commons | Lizenz dort |
| --- | --- | --- | --- | --- | --- |
| avd-allianz | Allianz | ganzes Logo | Commons | Allianz.svg | gemeinfrei |
| avd-axa | AXA | ganzes Logo | Commons | AXA Logo.svg | gemeinfrei |
| avd-ergo | ERGO | ganzes Logo | Commons | ERGO Kindlustusgrupi logo.svg | gemeinfrei |
| avd-flatex | flatex | nur der Schriftzug von flatex | Commons | FlatexDEGIRO.svg | gemeinfrei |
| avd-fnz | FNZ | ganzes Logo | Commons | FNZ Bank SE Logo 2023.svg | gemeinfrei |
| avd-huk-coburg | HUK-COBURG | ganzes Logo | Commons | Huk-coburg-2024.svg | gemeinfrei |
| avd-olb | OLB | ganzes Logo | Commons | Logo Oldenburgische Landesbank ab 27.11.2024.svg | gemeinfrei |
| avd-ruv | R+V | ganzes Logo | Commons | R+V Versicherung Logo 2020.svg | gemeinfrei |
| avd-volkswohl-bund | Volkswohl Bund | ganzes Logo | Commons | Volkswohl Bund-Lebensversicherung logo.svg | gemeinfrei |
| avd-wuerttembergische | Württembergische | ohne Zusatzzeile | Commons | Wuerttembergische.svg | gemeinfrei |
| avd-zurich | Zurich | ganzes Logo | Commons | Zurich Insurance Group Logo Horizontal.svg | gemeinfrei |

## Versicherer

Die Logos der Versicherer stehen in den Paketen `logos/firmen-196.css` bis `logos/firmen-199.css`, drei Logos von Banken und Bausparkassen daneben in `logos/firmen-200.css`. Welcher Versicherer welches Logo bekommt, steht in `versicherung-fest.json` (`logos`) und `vorsorge-fest.json` (`logo`): `fa:Name` meint den Namen aus der Tabelle in `firmen.js`. Geprüft am 30.12.2026: Lizenz bei Wikimedia Commons, Aussehen im Vergleich mit den Logos, die heute genutzt werden.

- Alte Leipziger: nur das Zeichen der Gruppe. Münchener Verein, Stuttgarter, DELA, Bausparkasse Mainz und Fondsdepot Bank: ohne die Zeile darunter. Swiss Life: ohne „Asset Managers“.
- Canada Life: ohne das kleine ™. Continentale: schwarz, die Zeichnung ist dieselbe wie heute.
- DEVK: dort als gemeinfrei geführt und zugleich unter CC BY 3.0, Urheber DEVK.
- Stuttgarter: dort als gemeinfrei und unter CC BY-SA 4.0 geführt, hier vorsichtshalber mit Namensnennung.
- Ohne Logo, weil bei Wikimedia Commons keines steht: die Bayerische, Condor, myLife, PrismaLife, uniVersa.
- Ohne Logo, weil dort nur ein früheres steht: INTER (von 2010, neues Design seit 2024), Standard Life (neue Marke seit 2026), Deutsche Ärzteversicherung (von 2011, heutiger Stand unklar).

Wo ein Logo fehlt, steht der Name in der Kachel.

| Kürzel | Unternehmen | Gezeigt | Quelle | Eintrag bei Wikimedia Commons | Lizenz dort |
| --- | --- | --- | --- | --- | --- |
| fa-alteleipziger | Alte Leipziger | Teil oder andere Anordnung | Commons | Logo ALH Gruppe.svg | CC BY-SA 4.0, Vu-alt-ah |
| fa-baloise | Baloise | ganzes Logo | Commons | Baloise Logo 2022.svg | gemeinfrei |
| fa-barmeniagothaer | BarmeniaGothaer | ganzes Logo | Commons | BarmeniaGothaer Logo.svg | gemeinfrei |
| fa-bausparkassemainz | Bausparkasse Mainz | Teil oder andere Anordnung | Commons | BKM 2024 UZ 72DPI.svg | CC BY-SA 4.0, BKM Kommunikation |
| fa-canadalife | Canada Life | ganzes Logo | Commons | CanadaLife E TM cmyk.svg | gemeinfrei |
| fa-continentale | Continentale | ganzes Logo | Commons | Continentale logo.svg | gemeinfrei |
| fa-dela | DELA | Teil oder andere Anordnung | Commons | DELA Logo sRGB.jpg | CC BY-SA 4.0, DELA Lebensversicherungen |
| fa-devk | DEVK | ganzes Logo | Commons | DEVK logo.svg | gemeinfrei |
| fa-dialog | Dialog | ganzes Logo | Commons | Dialog Versicherungen Logo.jpg | CC BY-SA 4.0, FH-Dialog |
| fa-europa | Europa | ganzes Logo | Commons | Europa Versicherung logo.svg | gemeinfrei |
| fa-fondsdepotbank | Fondsdepot Bank | Teil oder andere Anordnung | Commons | Fondsdepot Bank Logo.svg | CC BY-SA 4.0, Fondsdepot Bank |
| fa-hannoversche | Hannoversche | ganzes Logo | Commons | Logo der Hannoversche ab Juni 2018.png | gemeinfrei |
| fa-hdi | HDI | ganzes Logo | Commons | HDI-Logo.svg | gemeinfrei |
| fa-huk24 | HUK24 | ganzes Logo | Commons | HUK24 Logo 2026.svg | gemeinfrei |
| fa-ideal | IDEAL | ganzes Logo | Commons | Ideal-versicherung.svg | gemeinfrei |
| fa-interrisk | InterRisk | ganzes Logo | Commons | InterRisk-Logo.jpg | gemeinfrei |
| fa-liechtensteinlife | Liechtenstein Life | ganzes Logo | Commons | Logo LLA berry black RGB.png | CC0 |
| fa-lv1871 | LV 1871 | ganzes Logo | Commons | LV 1871 logo.svg | CC BY-SA 4.0, JoPfeifff |
| fa-muenchenerverein | Münchener Verein | Teil oder andere Anordnung | Commons | Logo muenchener-verein.svg | gemeinfrei |
| fa-nuernberger | Nürnberger | ganzes Logo | Commons | Logo Nürnberger.png | CC BY-SA 4.0, NV1884 |
| fa-stuttgarter | Stuttgarter | Teil oder andere Anordnung | Commons | Logo Stuttgarter Lebensversicherung 2021.png | CC BY-SA 4.0, Stuttgarter Lebensversicherung a.G. |
| fa-svsparkassen | SV SparkassenVersicherung | ganzes Logo | Commons | SV SparkassenVersicherung logo.svg | gemeinfrei |
| fa-swisslife | Swiss Life | Teil oder andere Anordnung | Commons | Swiss Life Asset Managers logo.svg | gemeinfrei |
| fa-swkbank | SWK Bank | ganzes Logo | Commons | SWK Bank 2020 logo.svg | CC BY-SA 4.0, Swk 35 |
| fa-versicherungskammer | Versicherungskammer Bayern | ganzes Logo | Commons | Logo Konzern Versicherungskammer Bayern.svg | gemeinfrei |
| fa-wgv | WGV | ganzes Logo | Commons | WGV Logo 2022.svg | gemeinfrei |
