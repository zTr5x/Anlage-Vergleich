# Bild als Hintergrund der Vergleiche – Entwurf

Stand 22.12.2026. Wunsch: „Die Übergänge sind schon sehr gut, aber … dass es in den Hintergrund verschwindet, dass das Bild,
was dann aktuell oben drüber ist, der Hintergrund ist. Kann auch ruhig animiert sein, darf halt nicht überladen sein, dass man
vor allem noch alles scharf erkennt.“ Gestaltung nach „Bau sie direkt ein, ich vertrau dir“ ohne weitere Rückfrage.

## Was sich ändert
- Der Kasten mit dem Bild über der Überschrift (Banner) fällt weg. Dasselbe Bild liegt groß hinter der Seite, dazu eine
  Farbstimmung des Bereichs (Fonds blau, Gold golden, Bausparen grün …).
- Nach dem Flug von der Kachel sinkt das Bild zurück auf seinen Platz im Hintergrund, während der Inhalt nach vorn kommt.
  Man sieht dabei immer nur ein Bild. Auf allen anderen Wegen (Seitenleiste, Suche, Links) setzt sich das neue Bild kurz.
- Im Ruhezustand bewegt es sich ruhig: das Motiv zieht langsam ein paar Pixel, das Licht atmet, Funken glimmen.
- Dazu hat jeder Bereich genau **eine** kleine eigene Bewegung, alle 6 bis 11 Sekunden, mit langen Pausen: eine Welle am
  Kurspunkt (Fonds, Aktien, Aktienanleihen) und am Siegel (Anleihen), eine Münze fällt auf den Stapel (Tagesgeld), das Rad
  am Tresor dreht eine Vierteldrehung (Festgeld), Gold und Schlüssel glänzen kurz auf (Edelmetalle, Darlehen), aus dem
  Kamin steigt Rauch (Bausparen). Beim Landen stehen sie noch, damit nur ein Bild zu sehen ist.

## Regeln
- **Lesbarkeit geht vor.** Jeder Text, der direkt auf der Seite steht, hat mindestens 4,5:1 Kontrast (große Schrift 3:1) gegen das,
  was wirklich dahinter liegt, hell und dunkel, am Handy und am Computer, auch mitten in der Bewegung
  (`tests/p1/lesbar.test.js` misst das).
  Hinter Überschrift und Text dämpft ein Schleier in der Seitenfarbe das Bild. Karten, Tabellen und Felder bleiben deckend.
- **Beim Lesen Ruhe.** Am Computer bleibt das Bild stehen, tritt beim Weiterscrollen auf etwa ein Drittel zurück und bewegt sich
  nicht mehr. Am Handy und Tablet steht es über der Überschrift und scrollt mit ihr weg: Hinter Listen läuft nichts durch.
- **Landung ohne Doppelbild, auch auf langsamen Geräten.** Die Ansicht wechselt erst, wenn die Kachel den ganzen Bildschirm
  verdeckt, und gelandet wird erst, wenn die neue Seite gezeichnet ist (höchstens eine halbe Sekunde gewartet; ein schnelles
  Gerät wartet nicht merklich). Alle Bewegungen der Landung beginnen im selben, vorher festgelegten Augenblick (60 ms Vorlauf),
  bis dahin bleibt das Bild des Flugs genau auf seiner Bahn. Es hat immer nur eine Bewegung: zwei gleichzeitig rechnet der
  Browser auf dem Haupt-Thread, dann hinkt es nach und man sieht es doppelt.
- **Gleich da.** Das neue Bild steht beim Ankommen sofort in voller Stärke, auch wenn man auf der Seite davor weit unten war.
- **Kein Mehr an Höhe.** Der Inhalt beginnt nicht tiefer als vorher. Ohne Bild (Druck, hoher Kontrast) bleibt auch keine Lücke.
- **Saubere Zeilen.** Text und Stand-Zeile im Kopf brechen ausgeglichen um; Datum, Zahl mit ihrem Wort und Indexnamen bleiben
  zusammen, kein „·“ am Zeilenanfang.
- Bewegt werden nur `transform` und `opacity` auf ganzen Ebenen; im Ruhezustand rechnet die Seite dafür nichts (gemessen).
  Die Eigenschaft `translate` geht nicht: damit rechnet der Browser 60-mal in der Sekunde. Deshalb hat das bewegte Teil eine Hülle.
  Auch der blinkende Punkt der Meldung oben ist darauf umgestellt.
- Der Glanz liegt ganz auf dem Metall und läuft weich aus. Am Rand sähe er auf hellem Grund aus wie ein fehlendes Stück.
- „Bewegung aus“ und reduzierte Bewegung am Gerät: Bild ja, Bewegung nein. Hoher Kontrast und Druck: kein Bild.
- Übersicht, Vergleich und die Seite eines einzelnen Fonds bleiben ohne Bild.

## Ansätze
- **Gewählt:** eine feste Ebene hinter der ganzen Seite, das Bild in getrennten Schichten (hinten, Licht, Motiv, bewegtes
  Teil, Funken), darüber Schleier und Farbstimmung. Funktioniert in allen aktuellen Browsern und im Claude-Artifact.
- Verworfen: Bild nur hinter der Überschrift, das mit wegscrollt (wirkt nicht wie ein Hintergrund); durchscheinende Karten
  (Zahlen würden unscharf); Unschärfe auf dem Bild (der Wunsch war „alles scharf“).
