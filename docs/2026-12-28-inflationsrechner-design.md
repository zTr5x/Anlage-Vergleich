# Inflationsrechner in allen Bereichen

Auftrag vom 28.12.2026: Für das Altersvorsorgedepot und jede andere Anlage ein Inflationsrechner, aufklappbar genau wie der
Steuerrechner. Er zeigt, was das Geld wert ist, wenn man es zu normalen Sparbuchzinsen von 0,1 bis 1 % anlegt, wie groß der
Unterschied zur Anlage ist, wie viel Kaufkraft verloren geht und was das Geld in Zukunft wert ist, mit einer Grafik, die auf
die Eingaben reagiert.

## So sieht er aus
Am Anfang zu, mit dem Satz „Was ist dein Geld später noch wert?“. Einmal aufgeklappt, ist er in allen Bereichen offen; auch
Inflation und Sparbuchzins gelten überall und werden mit den Einstellungen gespeichert.

1. Sparbuch und Anlage nebeneinander: Wert in heutiger Kaufkraft, gewonnen oder verloren, darunter der Betrag auf dem Konto.
2. Ein Satz mit dem Unterschied. Bei Sparplänen dazu, was eingezahlt wurde.
3. Grafik über die ganze Zeit: Anlage, Sparbuch, Eingezahltes. Die Fläche zwischen Eingezahltem und Sparbuch ist die
   verlorene Kaufkraft. Mit Maus, Finger oder Pfeiltasten steht jeder Zeitpunkt im Kasten.
4. Regler: Inflation (0 bis 8 %), Sparbuchzins (0,1 bis 1 %) und, wo es Sinn hat, die Dauer. Knöpfe stellen das Ziel der EZB,
   den letzten Monatswert und das Jahr mit der höchsten Inflation der letzten zehn Jahre ein.
5. Was 100 € später kosten und was aus der Kaufkraft in den letzten Jahren wirklich geworden ist. Quellen darunter.

## Wo er steht
Unter dem Steuerrechner: Tagesgeld, Festgeld, Anleihen, Aktienanleihen, Bausparen, Edelmetalle, Kryptowährungen, Fonds (einmal
anlegen und Sparplan), auch in den aufgeklappten Zeilen. Beim Altersvorsorgedepot unter dem Rechner. Die Seite „Aktien“ hatte
keinen Rechner; dafür gibt es dort jetzt einen kleinen mit Betrag, Dauer und Rendite. Bei Darlehen und auf der Vergleichsseite
gibt es ihn nicht. Die Suche findet ihn unter „Inflation“, „Kaufkraft“ und „Sparbuch“.

## Rechenwerk (inflation.js, ohne Seite prüfbar)
- Kaufkraft heute = Betrag ÷ (1 + Inflation)^Jahre. Das Sparbuch bekommt dieselben Einzahlungen am selben Tag wie die Anlage.
- Ist der Steuerrechner an, zählt auf beiden Seiten, was nach Steuern bleibt. Sonst vor Steuern, der Hinweis sagt es.
- Feste Laufzeit bei Anleihen, Aktienanleihen, Bausparen, Kryptowährungen und Altersvorsorge. Sonst lässt sich die Dauer im
  Kasten weiterstellen; Festgeld wird dann zum gleichen Zins neu angelegt.
- Altersvorsorge: Aufs Sparbuch geht nur das eigene Geld, ohne Zulagen und Steuervorteil.
- Gezeigte Unterschiede entstehen aus den gezeigten Zahlen, damit alles aufgeht.

Zum Nachrechnen: 100 € in 10 Jahren sind bei 2 % heute 82,03 € wert. 10.000 € zu 0,5 % über 10 Jahre werden 10.511,40 €, in
heutiger Kaufkraft 8.623,01 €.

## Zahlen und Quellen
Fest eingetragen als Grundstock, einmal am Tag erneuert vom Datenlauf (update_inflation.py → inflation/zahlen):

| Zahl | Quelle |
|---|---|
| Verbraucherpreisindex je Jahr seit 1991 | https://www.zinsen-berechnen.de/inflation/tabelle-inflationsrate.php (Statistisches Bundesamt) |
| Inflation im letzten Monat | https://www.test.de/Inflationsrate-aktuell-Oelpreisschock-treibt-Inflation-6293503-0/ (Statistisches Bundesamt) |
| Durchschnittszins auf Sparbüchern | https://www.tagesgeldvergleich.net/zinsradar/deutschland.html (Bundesbank) |
| Ziel von 2 % | https://www.ecb.europa.eu/mopo/strategy/pricestab/html/index.de.html |

Der Datenlauf übernimmt nur, was eindeutig ist: Der Monatswert muss in mindestens zwei Sätzen gleich stehen, der Index lückenlos
sein, ein älterer Wert ersetzt nie einen neueren. Ist etwas unklar oder bleibt ein Wert lange aus, steht ein Hinweis auf der
Admin-Seite.

## Nebenbei behoben
Safari hält beim Auf- und Zuklappen den angetippten Knopf nicht von selbst an seinem Platz. Weil sich mit einem Kasten alle
öffnen, sprang die Seite, auch beim Steuerrechner. `anlageSteuer.halten` gleicht das aus.

Sprünge in einen anderen Bereich (Suche, Vergleich, Adressen wie `#altersvorsorge-angebote`) landeten weit neben dem Ziel, weil der
Bereich beim Hereinfliegen kurz verkleinert und gekippt ist. `anlageRolle` in index.html rechnet mit der Lage im Layout und hält
das Ziel am Platz, bis jemand selbst etwas tut. Neue Sprünge bitte darüber, nicht über `scrollIntoView`. Alle Wege prüft
`tests/p1/sprung.test.js`.
