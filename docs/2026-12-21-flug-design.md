# Flug-Animation und Bilder für alle Vergleiche – Entwurf

Stand 21.12.2026, vom Nutzer so freigegeben („Bau sie direkt ein, ich vertrau dir“).

> **Geändert am 22.12.2026:** Das Banner über den Vergleichen gibt es nicht mehr. Dasselbe Bild ist jetzt der ruhige Hintergrund
> der Seite, und der Flug endet damit, dass es dorthin zurücksinkt: siehe `2026-12-22-hintergrund-design.md`.

## Warum
Die Website soll schöner aussehen und sich beim Wechseln in einen Vergleich anfühlen, als fliege man in die Seite hinein
(Wunsch: „wenn man im Homescreen auf z. B. Fonds klickt, dass man praktisch in einen Chart reinfliegt … für alle Vergleiche“).

## Was gebaut wird
- **Bilder:** Jede Kachel der Startseite bekommt ein eigenes, gezeichnetes Bild statt der dünnen Linie:
  Fonds Chart-Landschaft, Aktien Kerzen-Chart, Tagesgeld Münzstapel, Festgeld Tresor, Anleihen Urkunde mit Flaggen,
  Edelmetalle Goldbarren, Aktienanleihen Urkunde mit Chart und Barriere, Bausparen Haus, Darlehen Schlüssel.
  Meine Anlagen bekommt für sein Banner ein Ringdiagramm.
- **Banner:** Oben auf jeder Vergleichsseite steht dasselbe Bild als flaches Banner im Stil der Kachel.
- **Flug:** Antippen einer Kachel: Die Kachel wird bildschirmgroß, man fliegt in ihr Bild hinein (auf einen Brennpunkt
  zu, mit vorbeiziehenden Lichtpunkten), dann kommt die Vergleichsseite aus der Tiefe. Unter einer Sekunde.
  Tippen oder eine Taste während des Flugs überspringt ihn.
- **Kurze Version:** Bei jedem anderen Weg in einen Vergleich (Seitenleiste, Suche, Finder, Links) kommt die Seite
  aus der Tiefe und das Banner-Bild setzt sich (Zoom auf 1).
- **Ruhig:** Ist „Bewegung“ in den Einstellungen aus oder will das Gerät reduzierte Bewegung, gibt es keine Animation;
  die Bilder bleiben.

## Regeln
- Alle Bilder sind eigene SVG-Zeichnungen (keine Fotos, keine fremden Bilder), dekorativ (aria-hidden),
  in den Farben des Bereichs; Bereiche mit Karten-Hintergrund richten sich nach Hell/Dunkel und Farbthema.
- Die Seite darf nie hinter der Flug-Ebene hängen bleiben: Fehler oder Zeitüberschreitung führen sofort zur
  normalen Navigation.
- Strg-/Mittelklick, Zurück-Taste und Doppelklick verhalten sich normal.
- Nichts davon ändert Daten, Texte oder Bedienung der Vergleiche.

## Ansätze
- **Gewählt:** eigenes Skript mit Web Animations: Kopie der Kachel als feste Ebene, Ausschnitt (clip-path) wächst von
  der Kachel auf den Bildschirm, das SVG zoomt auf seinen Brennpunkt; danach übernimmt der Seitenwechsel mit einem
  Einflug aus der Tiefe. Läuft in allen aktuellen Browsern, auch im Claude-Artifact.
- Verworfen: View Transitions API allein (nicht überall verfügbar, Zwischenbilder schwer zu steuern);
  Fotos oder fremde Illustrationen (Bildrechte, Ladezeit, passen nicht zu den Farbthemen).

## Danach (eigener Schritt)
Firmenlogos statt Buchstaben bei Unternehmensanleihen, Top Movers und Aktienanleihen, nur mit frei nutzbaren Logos.
