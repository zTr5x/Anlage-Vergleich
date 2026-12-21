# Paket 1: Entscheidungen beim Bauen

Stand: 21.12.2026. Hier steht jede Entscheidung, die ich beim Bauen von Paket 1 selbst getroffen habe,
und was es kostet, falls sie falsch war. Die Schlussprüfung war eine Selbstprüfung (kein zweiter, unabhängiger Prüfer).

## Mit sichtbarer Wirkung

| Bereich | Entscheidung | Folge, falls falsch |
|---|---|---|
| Farben | Im Thema **Grün** sind die Diagrammfarben Grün, Violett, **Pink**, Blau, Gelb (geplant war Orange an 3. Stelle). Grün neben Orange war bei Farbsehschwäche nicht unterscheidbar. | Grün-Diagramme zeigen Pink statt Orange als 3. Farbe. |
| Farben | Im Thema **Violett** sind die Farben Violett, Gelb, Aqua, Blau, Pink (Pink und Blau getauscht), weil Pink neben Aqua bei Farbsehschwäche gleich aussah. | Keine sichtbare. |
| Farben | Im Thema **Pink** sind auch der aktive Schalter und die Info-Blasen rosa getönt, nicht grau. | Keine. |
| Farben | Text auf farbigen Flächen bleibt wie bisher weiß (nur auf Gelb im hellen Modus dunkel). | Weiß auf hellem Pink, Orange oder Aqua ist schwach lesbar, wie heute schon im Standard-Thema. |
| Farben | Eine eigene Wahl „Hell“ oder „Dunkel“ gilt jetzt auch dann, wenn die Claude-App selbst anders eingestellt ist. Vorher startete die Seite in der hellen App hell. „Automatisch“ folgt weiter der App. | Falls die App ihre Farbe künftig noch stärker erzwingt, gewinnt sie wieder (die Prüfung würde das zeigen). |
| Leiste | Der Ausklapp-Knopf „›“ (für Tablets ohne Maus) steht unter dem Namen und zeigt „Einklappen“, wenn die Leiste offen ist. Auf dem Tablet schließt sie beim Tippen daneben oder beim Wechsel des Bereichs. | Keine. |
| Leiste | Der Name „Anlage-Vergleich“ wird bei Platzmangel mit „…“ gekürzt; der Anheften-Knopf ist 40 statt 44 Pixel groß und in der schmalen Leiste versteckt. | Etwas kleinere Klickfläche für „Anheften“. |
| Leiste | Die Zahl bei „Meine Anlagen“ sitzt in der schmalen Leiste auf dem Symbol. | Keine. |
| Leiste | In der schmalen Leiste gibt es keinen Bildlaufbalken mehr (unter Windows nahm er 10 Pixel weg). Ausgeklappt oder angeheftet ist er wieder da; das Mausrad scrollt immer. | In einem niedrigen Fenster zeigt nur das abgeschnittene letzte Symbol, dass es weitergeht. |
| Leisten-Suche | Gibt es nur am Computer (ab 1100 Pixel). Am Handy bleibt die Suche auf der Startseite. | Am Handy keine Suche im Menü. |
| Leisten-Suche | In der Trefferliste der Leiste fehlt die Werte-Spalte, Logos sind kleiner (sonst bleibt für Namen kaum Platz). | Werte stehen nur in der Startseiten-Suche und auf den Seiten. |
| Leisten-Suche | Escape schließt zuerst die Trefferliste, beim zweiten Druck die Leiste. Die Lupe ist mit der Tab-Taste nicht eigens erreichbar; die Tastatur landet direkt im Suchfeld. | Keine. |
| News | Überschrift „Nachrichten“ ist kleiner (20 Pixel), damit sie über der schmalen Zeile nicht dominiert. | Weniger auffällig. |
| News | Pfeile zum Blättern auch am Handy sichtbar (dort eine Meldung je Ansicht). | Handy-Höhe 144 statt höchstens 150 Pixel, passt. |
| News | Der Kurztext unter der Überschrift entfällt; Überschrift und Kurztext stehen im Hinweis beim Darüberfahren. | Am Handy ist eine abgeschnittene Überschrift nur durch Öffnen ganz lesbar. |
| News | Bei Meldungen mit Bank bleibt rechts ein kleiner Link „Quelle“; „›“ heißt „im Rechner zeigen“, „↗“ heißt „Quelle öffnen“. | Etwas weniger Platz für die Überschrift am Handy. |
| Edelmetalle | Die Tabelle rechnet mit dem genauen Unzenpreis, nicht mit dem gespeicherten, auf Cent gerundeten Grammpreis. Ab 1.000 € zeigt sie ganze Euro. | 1 kg weicht von „1000 × Grammpreis“ um wenige Euro ab; die Unzen-Zeile zeigt z. B. 3.417 € statt 3.416,83 €. |
| Edelmetalle | Der doppelte Preisblock in den Details der Barren-Zeile ist weg (die Tabelle zeigt dieselben Werte). Reihenfolge im physischen Teil: Steuer-Karte, Barren-Zeile, Tabelle. | Keine. |
| Edelmetalle | Bei Gold steht der Steuertext ohne „Keine:“ am Anfang; bei den anderen Metallen mit „Umsatzsteuer:“ davor. | Keine. |
| Edelmetalle | Gibt es zu einem Metall keine Wertpapiere, steht dort ein kurzer Satz statt einer leeren Liste. | Keine. |
| Edelmetalle | Bei Silber zeigt die Spalte „mit 19 % Umsatzsteuer“ alle Größen, auch „1 Unze“, obwohl Münzen oft nur auf die Marge besteuert werden. Der Hinweis unter der Tabelle sagt das. | Jemand hält den 19-%-Wert für den Münzpreis statt für eine Obergrenze. |
| Einstellungen | Ein noch offener Tab mit der alten Seitenversion kann beim Ändern einer Einstellung das neue Farbthema einmal durch das alte (umgerechnete) ersetzen. | Das Thema springt einmal zurück; die nächste Wahl gilt wieder. |
| Finder | Der Anlage-Finder ist schon im Grundgerüst der Seite zu, damit er beim Laden nicht kurz offen aufblitzt. Auf/Zu wird nicht gespeichert. | Keine. |

## Ohne sichtbare Wirkung (Technik, Tests)

- Ein lokales Git-Archiv angelegt (Ausgangsstand 9b4b9e3 auf master, alle Arbeit auf dem Zweig `paket1`).
- Gemeinsame Test-Hilfe `tests/p1/hilfe.js` für alle Paket-1-Tests.
- Die alte Chartfarben-Auswahl blieb bis Aufgabe 2 übergangsweise im Code (nie so veröffentlicht).
- Hinweistext im Farbthema-Fenster („auch bei Rot-Grün-Schwäche unterscheidbar“) ist durch das Prüfskript belegt.
- Leiste: Maus-Erkennung über pointerover/pointerout, weil Chromium sonst beim Laden mit Maus über der Leiste nichts meldet.
- Leiste öffnet sich per Tastatur nur bei sichtbarem Tastatur-Fokus, damit ein Mausklick sie nicht offen hält.
- Leisten-Suche steht direkt unter dem Kopf der Leiste (nicht in der Kopfzeile, dort ist kein Platz).
- Sichtbarkeit der Treffer wird je Treffer geprüft, nachdem nur die Leiste gescrollt wurde; Zusatzprüfung „Treffer bleiben offen, wenn die Maus die Leiste verlässt“.
- „Alle … zu …“-Zeilen in der Leistenliste linksbündig ohne den großen Abstand der allgemeinen Regel.
- News: Liste heißt intern `nzlauf`, damit die Karten-Stile der Fonds- und Start-News nicht greifen; nur ungenutzte Bausteine der alten Karten entfernt; Pfeil-Beschriftung „Vorherige/Nächste Meldung“.
- News-Test „blättern“ war schon vorher grün und bleibt als Wächter.
- Edelmetalle: der Test „Barren klappt auf“ wurde nach dem Code geschrieben und per Gegenprobe belegt (Code entfernt → Fehler, wieder da → grün).
- Testhilfe kann echte Bildlaufbalken einschalten (für die Leisten-Prüfung).
- Der Abschluss-Commit „Paket 1 veröffentlicht“ ist leer und hält nur die Artifact-Version 1797815365-705f fest.

## Bewusst offen gelassen (Kleinigkeiten)

- In `anleihen.js` (Zeile 594) steht in einem Kommentar noch „vier Chartfarben“; am Verhalten ändert das nichts.
- Die schmale Leiste klappt schon beim ersten Darüberfahren auf, ohne kurze Wartezeit. Fährt man mit der Maus über den linken Rand, blitzt sie kurz auf.
