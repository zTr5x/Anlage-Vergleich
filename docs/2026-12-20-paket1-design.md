# Paket 1: Seitenleiste, News-Zeile, Farben, Edelmetalle, Finder – Entwurf

Stand: 20.12.2026 · Vom Nutzer freigegeben („Ja bitte alles so einbauen“).

## Warum
Die Seite wird in Beratungsgesprächen genutzt. Sie soll beim Öffnen aufgeräumt wirken: wenig, was ablenkt,
schnell zu jedem Bereich, eigene Farben. Edelmetall-Preise sollen ohne Umrechnen verständlich sein.

## Was gebaut wird
1. **Seitenleiste (Computer, ab 1100 px Breite)**
   - Standard beim ersten Besuch: schmale Leiste (nur Symbole).
   - Maus darüber oder Tastatur-Fokus darin: klappt **über** dem Inhalt aus (Schatten), der Inhalt bleibt stehen.
     Maus weg: nach kurzer Verzögerung wieder schmal.
   - Oben ein Knopf „Anheften“: Leiste bleibt offen und schiebt den Inhalt wie heute; wird gemerkt.
   - Lupe oben in der Leiste: Suche nach Namen (dieselbe Suche wie auf der Startseite), auch in der schmalen Leiste.
   - Ohne Maus (Tablet quer ab 1100 px): Tippen auf die Lupe oder einen Ausklapp-Knopf öffnet sie.
   - Unter 1100 px: Menü wie bisher.
2. **Tagesgeld-News**: statt großer Karten (≈ 580 px Computer, ≈ 630 px Handy) eine schmale Zeile:
   Farbpunkt je Art, Datum, Überschrift (eine Zeile), Pfeile zum Blättern, Klick öffnet die Meldung wie bisher.
   Die Filter bleiben, kleiner.
3. **Farben**
   - Start in **Dunkel**. Eine eigene Wahl (Hell/Automatisch/Dunkel) wird gemerkt.
     Gespeicherte Einstellungen aus der Zeit vor dieser Änderung mit „Automatisch“ zählen als „nicht gewählt“ → Dunkel.
   - In den Einstellungen statt „Chartfarben“: **Farbthema** für die ganze Seite (Akzentfarbe, Hervorhebungen,
     Diagramme): Blau (Standard), Grün, Orange, Türkis, Violett, **Pink** (Pink zusätzlich mit rosa getönten
     Flächen und Hintergründen). Gewinn/Verlust bleiben grün/rot.
   - Der Knopf „Chartfarben“ in der Seitenleiste fällt weg. Alte Palettenwahl wird auf ein passendes Thema übertragen.
4. **Edelmetalle**
   - Zwei getrennte Teile: **Physisch** (Barren, Münzen) und **Digital** (Wertpapiere wie Xetra-Gold, EUWAX Gold, ETCs).
   - Bei Physisch eine Tabelle: 1 g, 10 g, 1 Unze (31,1035 g), 50 g, 100 g, 250 g, 500 g, 1 kg mit dem
     Materialwert zum letzten gespeicherten Tagespreis, je Metall.
   - Hinweis: Händler nehmen einen Aufschlag, bei kleinen Barren einen höheren (ohne erfundene Zahlen).
5. **Anlage-Finder**: bei jedem Öffnen der Seite zu.

## Nicht-Ziele
Keine neuen Datenquellen, keine Händlerpreise, keine Änderung am Handy-Menü.

## Anti-Ziele
Seite springt beim Überfahren der Leiste · Themen mit schlecht lesbarem Text · Diagrammfarben, die man nicht
unterscheiden kann · verlorene Einstellungen oder „Meine Anlagen“.

## Rahmen
Gespeicherte Schlüssel (`anlageEinst`, Konto-Einstellungen) bleiben gültig. „Bewegung reduzieren“ wird beachtet.
Jedes Thema in Hell und Dunkel: Kontrast für Text, Diagrammfarben mit dem Paletten-Prüfskript geprüft.

## Ansätze
- Leiste: **über dem Inhalt ausklappen** (gewählt) · Inhalt verschieben (verworfen: springt bei jeder Mausbewegung) ·
  ganz verstecken (verworfen: der Nutzer will „halb eingeklappt“, man soll erahnen, dass dort etwas ist).
- Farben: **Themen für die ganze Seite** (gewählt) · nur Diagrammpaletten (verworfen: wirkt wie bisher gleichförmig,
  kein Pink-Modus möglich).

## Dem Bauer überlassen
Genaue Farbwerte, Breite der schmalen Leiste, Zeiten der Animation, Symbol für „Anheften“.
