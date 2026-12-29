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

Kommt danach. Angebote nur mit Quelle und Stand, keine erfundenen Beiträge, Überschüsse oder Noten. Wo es nur Beispiele gibt (Risikoleben,
Berufsunfähigkeit), stehen veröffentlichte Spannen da.
