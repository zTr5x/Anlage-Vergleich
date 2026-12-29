# Bereich „Altersvorsorge“ (Altersvorsorgedepot)

Auftrag vom 28.12.2026: Erklärung, Rechner mit Grundzulage, Ehegattenförderung, Kinderzulage, Sonderausgabenabzug,
Rendite, Versicherung und Leibrente, die Möglichkeiten mit Kapitalschutz, ein Vergleich der Angebote (steckt eine
Versicherung drin, und wie viel Rendite frisst sie), die Fondsauswahl und das beste Angebot für einen selbst.

## Ziel
Jemand ohne Vorwissen versteht in einer Minute, was das Altersvorsorgedepot ist, sieht an eigenen Zahlen, was der
Staat dazugibt und was am Ende im Monat herauskommt, und bekommt genau ein passendes Angebot genannt. Auch im
Beratungsgespräch benutzbar.

Nicht Ziel: Rechts- oder Steuerberatung, Bewertungen einzelner Anbieter mit Noten, erfundene Kosten.

## Aufbau der Seite (#altersvorsorge)
1. **Kopf** mit einem Satz, Stand der Angebote und Sprungmarken.
2. **So geht’s**: vier Schritte (einzahlen, Staat legt drauf, anlegen, ab 65 auszahlen).
3. **Dein Angebot**: vier Fragen, genau eine Empfehlung mit Begründung. Steht seit 29.12.2026 über dem Rechner; wer dort
   zieht, ändert am Vorschlag nur die Zahl „Kosten bis zur Rente“, damit der Rechner nicht springt.
4. **Rechner** in drei Schritten, links die Angaben, rechts sofort das Ergebnis. Ganz oben steht die Auswahl „Mit welchem
   Angebot rechnen?“ mit Suche über alle Angebote: Das gewählte Angebot stellt Art, Versicherung und Kosten ein. Daneben
   „Alles zurücksetzen“: Der ganze Bereich steht wieder auf Anfang, „Rückgängig“ holt die Eingaben zurück. Hell, Steuern und
   andere Einstellungen der Seite bleiben dabei, wie sie sind.
   1. *Deine Förderung*: Beitrag im Monat, Alter, Rentenbeginn, Kinder, Partner, Einkommen → Zulagen und Steuervorteil im Jahr.
   2. *Dein Vermögen*: Art des Vertrags (selbst wählen, Standarddepot, Garantie 80 %, Garantie 100 %), Versicherung ohne
      oder mit, Rendite, Kosten
      → Vermögen zum Rentenbeginn und was Kosten, Versicherung und Garantie davon wegnehmen.
   3. *Deine Rente*: Auszahlplan oder lebenslange Rente, Anteil auf einmal, Steuersatz im Alter → Betrag im Monat vor und
      nach Steuern, Vergleich mit einem normalen ETF-Depot ohne Förderung.
5. **Mit Garantie? Mit Versicherung?**: die vier Arten untereinander, jede ohne und mit Versicherung, gerechnet mit den eigenen
   Angaben und den üblichen Kosten. Vier Marktverläufe zum Umschalten, jeder mit einem Satz erklärt: Dein Wert (die Rendite aus
   Schritt 2), Schwach (3 %), Stillstand (0 %), Verlust (−3 %).
6. **Angebote**: Liste mit Filtern (Art, Versicherung, Beratung vor Ort, lebenslange Rente), sortiert nach Kosten. Jede
   Zeile zeigt Kosten im Jahr, ob eine Versicherung drin ist und was die Kosten bis zur Rente ausmachen.
7. **Fonds**: welche Fonds hineindürfen (Risikoklasse 1 bis 5), Auswahl aus dem eigenen Bestand, Fonds der Standarddepots.
8. **Gut zu wissen**: Riester, Eigenheim, Tod, vorzeitig aussteigen, Krankenkasse, mit Quellen.

Dazu: Kachel auf der Startseite (zwölfte, damit volle Dreierreihen), Eintrag in der Leiste, Suche, Vergleich
(Kennung `av:`), Link vom Anlage-Finder beim Ziel „Altersvorsorge“, Admin-Texte wie bei allen Bereichen.

## Rechenwerk (vorsorge-rechnen.js, ohne Seite prüfbar)
Regeln und Beispiele aus Finanztip, biallo und der Broschüre der Bausparkassen (Quellen auf der Seite):

- Grundzulage: 50 % bis 360 €, 25 % von 360 bis 1.800 € Eigenbeitrag im Jahr, höchstens 540 €. Unter 120 € im Jahr nichts.
- Kinderzulage: 1 € je eigenem Euro, höchstens 300 € je Kind und Jahr mit Kindergeld.
- Berufseinsteigerbonus: einmal 200 €, wenn der Vertrag vor dem 25. Geburtstag beginnt.
- Ehepartner ohne eigenen Anspruch: eigener Vertrag, mindestens 120 € im Jahr; Grundzulage 50 % der geförderten Beiträge des
  anderen, höchstens 175 €.
- Sonderausgabenabzug: Eigenbeitrag bis 1.800 € plus Zulagen (mit mittelbar gefördertem Partner bis 1.920 €). Der Steuervorteil
  ist nur der Teil, der über die Zulagen hinausgeht (Günstigerprüfung), Tarif 2026 (§ 32a EStG), Paare mit Splitting. Ohne
  Soli und Kirchensteuer.
- Sparphase: Beiträge monatlich, Zulagen und Steuererstattung Mitte des Folgejahres. Rendite nach Kosten = Rendite − Kosten.
- Standarddepot: letzte 5 Jahre zu 50 %, letzte 2 Jahre zu 70 % im sicheren Teil.
- Garantie (Modellrechnung): Von jeder Einzahlung liegt so viel sicher, dass sie bis zur Rente auf den garantierten Betrag
  wächst; nur der Rest nimmt an der Rendite teil.
- Auszahlung: Plan bis mindestens 85 (Annuität) oder lebenslange Rente = Vermögen ÷ 10.000 × Rentenfaktor, bis 30 % auf einmal.
- Steuer im Alter: geförderter Teil voll mit dem persönlichen Satz; ungeförderter Teil beim Plan der halbe Gewinn (ab 62 und
  12 Jahren), bei der Rente der Ertragsanteil.
- Vergleichsdepot: gleiche eigene Beiträge, gleiche Rendite, 0,2 % Kosten, Abgeltungsteuer mit 30 % Teilfreistellung und
  Freibetrag wie im Steuerrechner der Seite.

## Daten
- `update_vorsorge.py` holt einmal am Tag die Angebotsliste (Finanzfluss-Vergleich) und legt sie mit `vorsorge-fest.json`
  zusammen. Dort stehen von Hand geprüfte Angaben zu Versicherern, Garantie-Produkten, Union Investment und Deka, jede mit
  Quelle und Datum. Übernommen werden nur Tatsachen, keine Noten und keine Texte der Quelle.
- Ergebnis: `vorsorge/liste` (Angebote, Stand, Marktwerte für Versicherungen). Teil „vorsorge“ in web/nacht.py.
- Kosten ohne sichere Angabe heißen „noch nicht veröffentlicht“; beim Standarddepot steht die gesetzliche Obergrenze (1,0 %) dabei.
- Fonds der Standarddepots kommen in die feste Zusatzliste der Fonds, soweit die Quelle sie kennt.

## Entscheidungen, die auch anders gingen
- Voreinstellung 150 € im Monat (volle Förderung), 35 Jahre, Rente mit 67, 6 % Rendite, 45.000 € Einkommen, allein, ohne Kinder.
- Steuererstattung wird nicht mit angelegt, solange der Schalter aus ist.
- Rentenfaktor 25 € je 10.000 € (Durchschnitt heute), Steuersatz im Alter 20 %, beides verstellbar.
- Empfehlung: günstigstes Angebot nach Ablauf von Kostenerstattungen, das alle Antworten erfüllt und Kosten nennt.
