# Rente und Versicherungen

Stand: 29. Dezember 2026. Zwei neue Teile der Seite, in dieser Reihenfolge gebaut:

1. **Rente** (`#rente`): Rentenrechner mit gesetzlicher Rente, weiteren Renten, Ausgaben im Alter und Rentenlücke, alles auch in heutiger Kaufkraft.
2. **Versicherungen** (`#versicherungen`) mit Rentenversicherung, Lebensversicherung (mit und ohne Kapital), Risikoleben und Berufsunfähigkeit.
   Jeder Unterbereich in dieser Reihenfolge: Welches Angebot passt zu mir, Rechner, alle Angebote.

## Rente

Kachel ganz oben unter „Alle Vergleiche“, links neben der Altersvorsorge. Eine Seite, vier Schritte, dann „Gut zu wissen“:

1. **Gesetzliche Rente.** Schätzen (Bruttogehalt, seit wann eingezahlt, Jahre ohne Beiträge, Kinder) oder der Betrag aus der Renteninformation.
   Rentenbeginn 63 bis 70 mit Abschlag und Zuschlag.
2. **Deine ganze Rente.** Dazu kommen Altersvorsorgedepot (auf Wunsch aus dem Rechner nebenan), private Rentenversicherung, Betriebsrente, Riester,
   Rürup, Lebensversicherung, Depot, Miete, Sonstiges, für Paare die Rente des Partners. Kranken- und Pflegeversicherung und Steuern gehen ab.
3. **Was brauchst du im Alter?** Ausgabenrechner je Posten (Wohnen, Essen, Reisen, Gesundheit …) oder die Faustregel „80 % vom Netto“.
4. **Reicht das?** Rentenlücke, Verlauf über das Alter, nötiges Vermögen und Sparrate im ETF-Depot und im Altersvorsorgedepot.

Dateien: `rente-rechnen.js` (Rechenwerk, `window.anlageRente`, Tests in `tests/web/rente.test.mjs`) und `rente.js` (Seite).

### Rechenregeln und Annahmen

| Was | Wert | Quelle |
| --- | --- | --- |
| Rentenwert ab 1.7.2026 | 42,52 € | Bundesregierung, DRV |
| Durchschnittsentgelt | 2026: 51.944 €, 2027: 53.452 € | DRV |
| Beitragsbemessungsgrenze Rente im Jahr | 2026: 101.400 €, 2027: 106.200 € | DRV |
| Beitragsbemessungsgrenze Krankenversicherung im Monat | 2026: 5.812,50 €, 2027: 6.375 € | DRV, TK |
| Regelaltersgrenze | Jahrgang 1958: 66 Jahre, dann je Jahrgang 2 Monate mehr, ab 1964: 67 | Finanztip |
| Abschlag, Zuschlag | −0,3 % je Monat (höchstens 14,4 %), +0,5 % je Monat | Finanztip |
| 45 Beitragsjahre | ohne Abschlag 24 Monate vor der Regelaltersgrenze | DRV, cash-online |
| Kindererziehung | 3 Punkte je Kind (Mütterrente 3 ab 2027) | Finanztip, DRV |
| Steuerpflichtiger Teil | Rentenbeginn 2026: 84 %, je Jahr 0,5 Punkte mehr, ab 2058: 100 % | finanz.de |
| Krankenversicherung auf die gesetzliche Rente | 7,3 % + halber Zusatzbeitrag (2,9 %) = 8,75 % | BMG |
| Pflegeversicherung | 3,6 %, ohne Kinder 2026: 4,2 %, 2027: 4,5 % | Haufe, AOK |
| Betriebsrente | Freibetrag KV, Freigrenze PV 2026: 197,75 €, 2027: 206,50 €; sonst voller Satz | TK, test.de |
| Zuschuss für privat Versicherte | 8,75 % der Rente, höchstens der halbe Beitrag | DRV |
| Rentenerhöhung im Jahr | 1,7 % (einstellbar) | Finanztip |
| Inflation | 2 % (einstellbar, gemeinsam mit dem Inflationsrechner) | EZB |
| Zins in der Rente | 2,5 % (wie im Altersvorsorge-Rechner) | Annahme |
| Rendite beim Sparen | 6 %, Depotkosten 0,2 % | Finanztip |
| Reichen bis | 95 (einstellbar) | Annahme, Finanztip rät bis 100 |

- Alles wird in heutigem Geld gerechnet: Beträge „in Euro von dann“ werden mit der Inflation zurückgerechnet, dann gilt der Steuertarif von heute.
- Der steuerfreie Teil der Rente ist ein fester Eurobetrag ab Rentenbeginn, er verliert also mit der Inflation an Wert.
- Private Renten und Auszahlpläne bleiben gleich hoch, wenn nichts anderes eingestellt ist. Mieten und Ausgaben steigen mit der Inflation.
- Grundlage ist das geltende Recht. Die Rentenreform (Kopplung an die Lebenserwartung ab Jahrgang 1968) ist Ende 2026 nur ein Entwurf.

### Startwerte im Ausgabenrechner

Durchschnitt der Alleinlebenden (1.918 €) und der Paare ohne Kinder (3.523 €) aus der Einkommens- und Verbrauchsstichprobe 2023
(Statistisches Bundesamt). Freizeit und Gaststätten sind dort zusammen mit Reisen erfasst: Eine Haupturlaubsreise (1.636 € je Person, Deutsche
Tourismusanalyse) ist herausgerechnet, der Rest teilt sich auf Restaurant und Hobbys auf. Die Summe bleibt der amtliche Durchschnitt.
Im eigenen Haus: Nebenkosten und Rücklage statt Miete (Mieterbund: 2,67 € je m² im Monat; Schwäbisch Hall: 2 € je m² Rücklage).

## Versicherungen

Kachel neben der Altersvorsorge. `#versicherungen` ist die Übersicht, darunter liegen vier eigene Seiten: `#rentenversicherung`,
`#lebensversicherung`, `#risikoleben`, `#berufsunfaehigkeit`.

- **Übersicht:** vier Fragen („Was willst du absichern?“ …) führen zu genau einer Versicherung oder ehrlich zu keiner. Darunter die vier Arten.
- **Jede der vier Seiten in derselben Reihenfolge:** Welches Angebot passt zu dir → Rechner → alle Angebote → Gut zu wissen.
- **Links in der Leiste** stehen die vier Arten nur, solange man bei den Versicherungen ist. Sonst rutschen Fonds, Festgeld und Co. aus dem Blick.
- **Rentenrechner:** Die eigene Rentenversicherung lässt sich mit einem Knopf in den Rentenrechner übernehmen, die Lebensversicherung genauso.
- **Vergleich, Suche, Steuer- und Inflationsrechner, Zurücksetzen** funktionieren wie in den anderen Bereichen (Kennung `vs:<Angebot>`).

### So wird empfohlen

| Seite | Regel |
| --- | --- |
| Übersicht | Lebt man von der Arbeit: Berufsunfähigkeit. Hängt jemand vom Geld ab: Risikoleben. Rentenversicherung nur, wenn man eine Rente bis ans Lebensende will. Lebensversicherung mit Kapital nur zum Vererben. |
| Rentenversicherung | Fest: Einzahlung (monatlich, einmal, sofort) und Rürup ja oder nein. Danach zählen Anlage, Abschlussweg und Mindestbetrag, sortiert wird nach dem Wichtigsten (Kosten, garantierte Rente oder Testnote). |
| … fast gleich teuer | Liegen Policen höchstens 0,05 Punkte über der günstigsten, gewinnt die höhere garantierte Rente. |
| Lebensversicherung | Nur für Sparen oder Vererben. Geht es nur um Schutz, führt die Seite zur Risikolebensversicherung. |
| Risikoleben | Empfehlungen von Finanztip zuerst, dann Sterne von Morgen & Morgen, dann das günstigste Preisbeispiel je 100.000 €. |
| Berufsunfähigkeit | Testnote der Stiftung Warentest oder die Bewertung der Leistungspraxis von Franke und Bornberg. |

- Passt kein Angebot zu allen Antworten, fällt die unwichtigste Bedingung weg, und die Seite sagt, welche.
- Antworten zur Gesundheit („Rauchst du?“, „ernste Beschwerden?“) werden nie gespeichert.

### Startwerte und Rechenregeln

| Was | Wert | Quelle |
| --- | --- | --- |
| Rentenversicherung | 150 € im Monat, 35 Jahre, Rente ab 67, 6 % Rendite | Annahme, Finanztip (6 %) |
| Kosten mit Fonds | 1,9 % im Jahr | BaFin über Finanztip |
| Klassisch | 2,6 % Verzinsung (2026 im Schnitt 2,62 %), 1,1 Punkte Kosten | Finanztip |
| Rentenfaktor | 27 € je 10.000 € (Spanne der ETF-Policen steht daneben) | Annahme, Finanzfluss |
| Steuern auf die Rente | Ertragsanteil, mit 67: 17 %, mal eigener Satz (20 %) | Finanztip |
| Auszahlung auf einmal | nach 12 Jahren und ab 62 halber Gewinn, Fonds 15 % frei, sonst Abgeltungsteuer | Finanztip |
| Lebensversicherung | 100 € im Monat, 2,35 % nach Kosten, 8 € davon für Risikoleben | Versicherungsbote, Finanztip |
| Risikoleben | 4 Jahresgehälter plus Kredit, bis das jüngste Kind 25 ist, höchstens bis 75 | Finanztip (Drei- bis Fünffaches) |
| Berufsunfähigkeit | rund 80 % vom Netto, bis 67; Durchschnittspreise je Beruf für 1.800 € Rente mit 30 | Finanztip, Umrechnung nach Alter: Allianz |
| Vom Staat | volle Erwerbsminderungsrente aus denselben Regeln wie im Rentenrechner | Deutsche Rentenversicherung |

### Angebote

- 92 Angebote: 51 Rentenversicherungen (15 ETF-Policen, 7 gemischte, 6 mit Fonds, 7 klassische, 10 Sofortrenten, 6 Rürup-Renten),
  7 Lebensversicherungen, 12 Risikolebensversicherungen, 22 Berufsunfähigkeitsversicherungen.
- `update_versicherung.py` holt die ETF-Policen aus dem Vergleich von Finanzfluss (einmal am Tag, Teil „versicherung“ in web/nacht.py) und fügt
  die von Hand geprüften Angebote aus `versicherung-fest.json` dazu. Jedes hat eine Quelle mit Adresse und einen Stand.
- Keine erfundenen Beiträge, Überschüsse oder Noten. Was ein Anbieter nicht veröffentlicht, bleibt leer oder heißt „steht im Angebot“.
  Preise bei Risikoleben und Berufsunfähigkeit sind veröffentlichte Beispiele für andere Personen und so beschriftet.
- Finanzfluss nennt die höchste Note seiner Bewertung nicht. Deshalb steht dort nur der Platz („Platz 1 von 15“).
- `versicherung-fest.json` muss einmal im Jahr von Hand geprüft werden (Tests, Preise, Verzinsung).

Dateien: `versicherung-rechnen.js` (Rechenwerk, `window.anlageVers`), `versicherung-teile.js` (was die vier Seiten unterscheidet),
`versicherung-steuer.js` (was im Steuerkasten steht), `versicherung.js` (Aufbau, Eingaben, Listen, Suche, Vergleich). Tests in
`tests/web/versicherung.test.mjs`, `tests/web/versicherung-steuer.test.mjs`, `tests/web/test_versicherung.py` und `tests/p1/versicherung.test.js`.

Steuern (30. Dezember 2026): In allen vier Bereichen steht unter dem Rechner der Steuerkasten aus `steuer.js`, in seiner zweiten Betriebsart
(`eigen`): Die Aufstellung kommt fertig aus `versicherung-steuer.js`. Rente vom Privatvertrag mit Ertragsanteil, Rürup mit Anteil nach Rentenbeginn,
Auszahlung auf einmal mit halbem Gewinn ab 62 und zwölf Jahren, Todesfall mit Erbschaftsteuer, BU-Rente nach § 55 EStDV und Steuertarif.
Jedes Angebot lässt sich oben auswählen („Damit rechnen“). Was der Anbieter nicht veröffentlicht, steht im Kasten als Annahme.
