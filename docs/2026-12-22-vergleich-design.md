# Vergleich über alle Produktarten – Entwurf

Stand 22.12.2026. Wunsch vom 20.12.2026: „die Option, Sachen zu vergleichen, muss noch etwas überarbeitet werden: mach links
eine Seite, wo man jederzeit zu dem Vergleich kommt. Man muss auch unterschiedliche Produkte miteinander vergleichen können:
Aktienanleihen, Aktien, Fonds …“ Freigabe: „Bau sie direkt ein, ich vertrau dir“.

## Warum
Bisher lassen sich nur Fonds vergleichen, und der Weg dorthin führt nur über die Fondsliste. Gebraucht wird die Seite auch in
Beratungsgesprächen: Tagesgeld, Festgeld, Anleihe, Fonds und Gold nebeneinander, mit demselben Betrag gerechnet.
Auf einen Blick soll man sehen: Was bringt es? Wie sicher ist es? Wann komme ich an mein Geld? Was kostet es?

## Was gebaut wird
- **Seitenleiste:** Eintrag „Vergleich“ direkt unter „Übersicht“, immer erreichbar, mit der Anzahl der ausgewählten Anlagen.
- **Auswählen:** In jeder Detailansicht steht der Knopf „Vergleichen“ (danach „Im Vergleich ✓“).
  Alle Anlagearten sind möglich: Tagesgeld, Festgeld, Bausparen, Fonds und ETFs, Aktien (aus den Top Movers), Anleihen,
  Aktienanleihen, Edelmetalle. Höchstens fünf auf einmal. Die Häkchen in der Fondsliste bleiben.
- **Seite „Vergleich“:** Betrag und Dauer (1, 3, 5, 10 Jahre) gelten für alles.
  1. Oben ein Suchfeld über alle Bereiche, auch für einzelne Anleihen. Darunter Karten: Logo, Name, Art, wichtigste Zahl,
     Zusage, Verfügbarkeit, Entfernen. Der Name öffnet das Angebot in seinem Bereich.
  2. „Was bringt es?“: ein Balken je Anlage mit dem Ertrag in Euro. Fest zugesagt, veränderlich, höchstens und Rückblick sind
     unterschiedlich gezeichnet und beschriftet. Vor oder nach Steuern, mit dem Steuerrechner der Seite.
  3. Fragen statt Kennzahlen: Was ist zugesagt? Wie sicher ist das Geld? Wann komme ich an das Geld? Was kostet es?
     Welche Steuer fällt an? Die kurze Antwort steht immer da, die Erklärung (mit Quelle, wo es eine gibt) klappt auf.
     Dazu „Darauf achten“ mit Warnhinweisen, nur wenn es welche gibt, und Eckdaten.
  4. Ab zwei Fonds darunter der bisherige Fondsvergleich (Unterschied in Euro, Kursverlauf, Kennzahlen).
- **Noch nichts ausgewählt:** kurze Erklärung, Suche und „Beispiel ansehen“ (je ein Angebot aus Tagesgeld, Festgeld,
  Bundesanleihe, Welt-ETF und Gold, zum Betrag und zur Dauer passend).

## Regeln
- Keine Rangliste, keine Punkte, kein Sieger, keine Empfehlung. Keine erfundenen Ratings und keine Aussagen, die nicht in den
  Daten oder in einer Quelle stehen.
- Vergangene Wertentwicklung heißt immer „Rückblick“ und steht nie ohne den Hinweis, dass sie nichts zusagt.
- Passt der Betrag nicht (Mindest- oder Höchstbetrag), steht das da, statt still anders zu rechnen.
- Unterschiedliche Laufzeiten: Verglichen wird der Ertrag pro Jahr; die Summe steht mit ihrer eigenen Laufzeit daneben.
- Verschwindet ein Angebot aus den Daten, bleibt die Karte mit dem gespeicherten Namen stehen und sagt das.
- Alte Links (#vergleich-ISIN-ISIN) und eine alte Fondsauswahl funktionieren weiter.
- Kredite bleiben draußen: Sie sind keine Anlage. Darlehen haben ihren eigenen Vergleich.
- Bausparen bekommt keinen Euro-Ertrag, denn dort zählt vor allem der feste Darlehenszins.
- Bei Aktien gibt es nur den Tageskurs aus den Top Movers, keinen Rückblick. Das steht so da.
- Was die Zahl verzerrt, steht daneben: Ausgabeaufschlag nicht abgezogen, nur ein Teil des Betrags angelegt (Stückelung),
  Umsatzsteuer bei Silberbarren, Aktion ohne genanntes Ende.

## Aufbau im Code
- Neu `vergleich.js`: Liste (localStorage `anlageVergleich`), Knopf, Seite, Balken, Fragen. Kennt die Bereiche nicht im Einzelnen.
- Jeder Bereich liefert über `window.anlage` eine Funktion `…Vgl(rest, {A, J})` mit den Fakten eines Produkts:
  Name, Art, Logo, Ziel, Zins oder Rendite pro Jahr, Summe mit Zeitraum, Art der Zusage, Steuer-Angaben, Texte zu den Fragen.
- Jeder Bereich setzt den Knopf mit `anlageVergleich.knopf({key, name})` in seine Detailansicht.
- `start.js`: Die Suche liefert zu einzelnen Produkten auch den Eintrag für den Vergleich; das Suchfeld wird wiederverwendet.
- `fonds.js`: Der bisherige Fondsvergleich zeichnet nur noch seinen eigenen Teil und benutzt die gemeinsame Liste.

## Dabei korrigiert: Immobilienfonds
- Fonds mit Immobilienaktien hießen „Offener Immobilienfonds“ und bekamen dessen Teilfreistellung (60 %). Jetzt unterscheidet
  `immoArt` in `fonds.js` Immobilienaktien, offene Immobilienfonds und sonstige wie Dachfonds; Fristen (24 Monate halten, 12 Monate vorher
  kündigen) stehen nur bei offenen Fonds.
- Zehn Fonds nehmen Anteile gerade nicht oder nur begrenzt zurück (neun Immobilienfonds und UniEM Osteuropa). Das steht in der Liste, auf der Fondsseite und im Vergleich,
  mit Datum und Quelle.
- Zahlen, die mehr als 60 Tage älter als die des neuesten Fonds sind, gelten nicht mehr als aktuelle Wertentwicklung.

## Von Hand zu pflegen
Diese Angaben kommen aus Artikeln, nicht aus den nächtlichen Daten. Sie tragen ihren Stand sichtbar.
- `RUECKGABE` und `RSTAND` in `fonds.js`: Rückgabe-Stopps der zehn Fonds, geprüft am 22.12.2026.
- `AKTIENVERLUST` in `steuer.js`: Verluste mit Aktien lassen sich nur mit Aktiengewinnen verrechnen. Das Bundesverfassungsgericht
  hat die Regel am 17.11.2026 beanstandet (2 BvL 3/21), sie gilt bis zu einer neuen, längstens bis 31.12.2027.

## Ansätze
- **Gewählt:** eigene Seite mit gemeinsamer Liste; jeder Bereich liefert seine Fakten.
- Verworfen: den Fondsvergleich um andere Produkte erweitern. Seine Kennzahlen (Schwankung, Volumen, Sharpe) gibt es bei
  Zinsprodukten nicht, die Tabelle bestünde aus Strichen.
- Den Bereich „Meine Anlagen“ (`meine.js`, Liste der eigenen Anlagen) gibt es seit dem 22.12.2026 nicht mehr. Der letzte Stand damit ist Commit 0a6a05b1; alte Links wie `#meine-anlagen` führen auf die Übersicht.

## Später denkbar
Link zum Verschicken eines gemischten Vergleichs, Druckansicht für das Beratungsgespräch.
