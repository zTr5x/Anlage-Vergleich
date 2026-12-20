# Öffentliche Website „Anlage-Vergleich“ – Entwurf

Stand: 20.12.2026 · Ansatz und Variante a vom Nutzer freigegeben („Ja bitte alles so einbauen“).

## Absicht und Warum
Der Nutzer und andere nutzen die Seite in Beratungsgesprächen. Sie soll **ohne Claude-Konto** und unter einer
**eigenen Adresse (www…)** laufen. Nur der Nutzer bekommt einen **Admin-Zugang** und stellt dort ein:
eigene Meldung oben, Angebote steuern, Texte ändern, Aussehen vorgeben.

Befund, der den Ansatz bestimmt: Im Claude-Artifact liefert die Datenbank Daten nur an angemeldete Claude-Nutzer
(`claude.use("db")` ist für Abgemeldete `null`), und die Adresse bleibt claude.ai/… Die Seite braucht daher ein
eigenes Zuhause.

## Ziele
- Alle heutigen Bereiche (Tagesgeld, Festgeld, Bausparen, Fonds/ETFs, Aktien Top Movers, Anleihen, Aktienanleihen,
  Edelmetalle, Darlehen, Meine Anlagen, Finder, Steuerrechner, Suche) ohne Claude-Konto nutzbar, inklusive Paket 1.
- Nächtliche Aktualisierung **ohne Claude-Kontingent** (GitHub Actions mit den vorhandenen Skripten).
- **Variante a**: Zuerst nur für eingeladene Personen (Anmeldung mit E-Mail und Einmal-Code). Später per Einstellung
  in Cloudflare „für alle“, ohne Umbau.
- Admin unter `/admin`, nur für die E-Mail-Adresse des Nutzers; Änderungen sind sofort sichtbar.

## Nicht-Ziele
- Konten oder geräteübergreifendes Speichern für Besucher („Meine Anlagen“ und Einstellungen bleiben im Browser).
- Funktionen, die Claude brauchen: Anmeldung mit Claude, „Online nach Neuigkeiten suchen“, von Claude geschriebene
  Markt-News. Diese Abschnitte werden auf der öffentlichen Seite ausgeblendet.
- Geld verdienen, Werbung, Tracking.
- Aktien-Suche und produktübergreifender Vergleich (Pakete 2 und 3) gehören nicht zu diesem Umzug; sie kommen danach
  und laufen dann auf beiden Seiten.

## Anti-Ziele
- Daten der Anbieter für jeden offen, solange keine Erlaubnis da ist.
- Anfragen an Dritte beim Laden (Google Fonts, Tracker, fremde Skripte) – Datenschutz.
- Ein Admin-Zugang, den andere erraten oder mitbenutzen können; die Admin-Adresse oder E-Mail im Code.
- Eine Seite, die wochenlang veraltet, ohne dass es jemand merkt.

## Rahmen
- Kosten: nur die eigene Adresse (Domain). GitHub (privates Projekt, 2.000 Actions-Minuten im Monat) und Cloudflare
  (Pages, Functions, KV, Zero Trust bis 50 Personen) kostenlos. Zero Trust fragt bei der Anmeldung eventuell nach
  einer Zahlungsart, ohne etwas zu berechnen; will der Nutzer das nicht, gilt die Ausweich-Lösung (siehe unten).
- Recht: Impressum und Datenschutzerklärung mit Angaben des Nutzers. Erlaubnis der Datenanbieter (biallo,
  tagesgeldvergleich.net, finanzfluss, comdirect) einholen, bevor die Seite für alle offen ist. Keine Rechtsberatung.
- Diese Sitzung erreicht GitHub, aber nicht die Cloudflare-Programmierschnittstelle: Die Einrichtung bei Cloudflare
  macht der Nutzer nach Schritt-für-Schritt-Anleitung.
- Die Claude-Seite bleibt als private Version bestehen.

## Ansätze
1. **Claude-Link öffentlich teilen, Domain leitet weiter** – verworfen: keine Daten für Leute ohne Claude-Konto,
   Adresse bleibt claude.ai.
2. **GitHub Pages, Admin über einen GitHub-Zugangsschlüssel** – verworfen: im kostenlosen Plan sind Code und Daten
   öffentlich, Admin-Anmeldung per Schlüssel unhandlich, kein Zugangsschutz für Variante a.
3. **Cloudflare Pages + Functions + KV, Code privat auf GitHub, Anmeldung über Cloudflare Access (E-Mail-Code),
   Daten nachts über GitHub Actions** – **gewählt**: kostenlos, Anmeldung ohne Passwörter, Admin-Änderungen sofort,
   Variante a eingebaut.

## Aufbau (entschieden)
- **Privates GitHub-Projekt** mit der Seite (HTML, JS, Logos, Karte), den Update-Skripten, Cloudflare Functions und
  dem nächtlichen Ablauf.
- **Daten als Dateien** (JSON) statt Datenbank. Die Seite lädt sie per `fetch` aus `/daten/…`; Fonds-Kursverläufe
  einzeln bei Bedarf, wie heute.
- **Nachts** (GitHub Actions): die vorhandenen Skripte holen Tagesgeld, Fonds, Aktienanleihen, Märkte, Edelmetalle,
  Festgeld/Darlehen und wöchentlich Bauspartarife und schreiben die Dateien. Teile, die heute Claude erledigt
  (Markt-News, Prüfen von Hand gepflegter Tagesgeld-Zahlen, Lesen geänderter Bauspar-PDFs), entfallen; was das
  Prüfskript als „prüfen“ meldet, erscheint als Hinweis im Admin.
- **Veröffentlichen**: Cloudflare Pages baut die Seite bei jeder Änderung neu. Die Daten wachsen nicht endlos im
  Verlauf des Projekts an.
- **Admin** (`/admin`, geschützt durch Cloudflare Access, nur die E-Mail des Nutzers; die Function prüft zusätzlich
  die von Access bestätigte E-Mail gegen einen in Cloudflare hinterlegten Wert):
  - Meldung oben: Titel, Text, Link, an/aus, Ablaufdatum. Solange sie aktiv ist, ersetzt sie die automatische Meldung.
  - Angebote steuern: je Angebot ausblenden oder hervorheben, oben anheften (zuerst Tagesgeld, Festgeld und Fonds;
    weitere Bereiche danach).
  - Texte ändern: Überschrift und Einleitung je Bereich, Fußzeile.
  - Aussehen: Standard-Farbthema, Start hell oder dunkel, Name der Seite.
  - Gespeichert in Cloudflare KV; die Seite liest die Einstellungen beim Start über `/api/einstellungen`.
  - Sicherheit: Die Admin-Function prüft das Access-Token selbst (Signatur, Zielgruppe, E-Mail), damit auch ein
    Aufruf über die Zweitadresse `…pages.dev` nichts ändern kann; die Zweitadresse wird ebenfalls geschützt.
- **Zugang (Variante a)**: Cloudflare Access schützt die ganze Seite; erlaubt sind die eingeladenen E-Mail-Adressen
  (Liste in Cloudflare). „Für alle“: Regel für die Seite auf „jeder“ stellen; `/admin` bleibt geschützt.
- **Recht und Datenschutz**: Seiten „Impressum“ und „Datenschutz“; Schrift Inter liegt auf der eigenen Seite; keine
  Anfragen an fremde Server beim Laden.
- **Überwachung**: Jeder Bereich zeigt seinen Stand. Scheitert die nächtliche Aktualisierung, schickt GitHub dem
  Nutzer eine E-Mail.
- **Vorlage** für eine kurze Erlaubnis-Anfrage an die Datenanbieter.

## Ausweich-Lösung, falls Cloudflare Zero Trust nicht gewünscht ist
Anmeldung mit Passwort statt E-Mail-Code: Der Nutzer legt im Admin Zugänge für Eingeladene an; Passwörter werden nur
als Hash gespeichert, Anmeldung über ein sicheres Cookie. Mehr eigener Code, sonst gleich.

## Was der Nutzer tun muss
1. GitHub-Konto anlegen (falls keins) und unter claude.ai/connect-github mit Claude verbinden.
2. Das private Projekt über das Formular anlegen, das Claude schickt.
3. Cloudflare-Konto anlegen; Adresse (Domain) kaufen und bei Cloudflare eintragen.
4. Nach Anleitung bei Cloudflare: Pages mit dem GitHub-Projekt verbinden, KV anlegen und verknüpfen, Zero Trust
   (Free) einrichten, Zugang für Eingeladene und für `/admin` anlegen, eigene E-Mail als Admin hinterlegen.
5. Angaben für Impressum und Datenschutz schicken.
6. Die Datenanbieter mit der Vorlage um Erlaubnis fragen.

## Dem Bauer überlassen
Dateiformate und Aufteilung der Daten, Build-Schritt und Zweig-Strategie, Zwischenspeicherung, Tests,
wie die Skripte Dateien statt Datenbank-Befehlen schreiben, Gestaltung der Admin-Seite.
