# Anleitung: Die Seite mit Cloudflare online stellen

Diese Anleitung machst du einmal. Danach läuft alles von selbst: GitHub holt etwa alle zwei Stunden neue Daten,
baut die Seite und legt sie auf den Zweig `seite`. Cloudflare veröffentlicht diesen Zweig unter deiner Adresse.

So ist es eingerichtet:

- Die ganze Seite ist nur für eingeladene E-Mail-Adressen offen (Anmeldung mit einem Code per E-Mail).
- `/admin` öffnest nur du.
- Kosten: Cloudflare und GitHub kosten in dieser Größe nichts. Du zahlst nur die Domain.

Deine Domain ist `anlage-vergleich.cloud`. Die Seite liegt später unter `https://www.anlage-vergleich.cloud`.

Platzhalter in dieser Anleitung:

- `<projekt>`: der Name des Pages-Projekts aus Schritt 5, z. B. `anlage-vergleich`
- `<team>`: der Team-Name aus Schritt 3

Die Knöpfe heißen hier wie in der englischen Cloudflare-Oberfläche. Am einfachsten stellst du sie für die
Einrichtung auf Englisch: Profil (rechts oben) → Preferences → Language. Cloudflare ändert seine Menüs ab und zu.
Findest du einen Knopf nicht, such im Menü nach dem Wort in Anführungszeichen.

Hinweis: Impressum und Datenschutz sind Vorlagen, keine Rechtsberatung. Lass sie prüfen, bevor die Seite für alle
offen ist.

## A. Konto und Domain

1. Öffne <https://dash.cloudflare.com/sign-up> und leg ein Konto an (E-Mail und Passwort). Bestätige die E-Mail.
2. Domain eintragen: Klicke auf „Add a domain“ (bzw. „Onboard a domain“), gib `anlage-vergleich.cloud` ein (ohne
   `www`) und wähle den Plan „Free“. Cloudflare zeigt dir zwei Nameserver. Trag diese bei dem Anbieter ein, bei dem
   du die Domain gekauft hast (dort meist unter „Nameserver“ oder „DNS“). Folge dabei den Hinweisen von Cloudflare
   (z. B. DNSSEC beim Anbieter vorher ausschalten). Warte, bis Cloudflare die Domain als „Active“ zeigt (meist unter
   einer Stunde, manchmal bis zu einem Tag). Hast du die Domain direkt bei Cloudflare gekauft, ist sie schon da.

## B. Anmeldung mit Code einrichten (Zero Trust)

3. Klicke links auf „Zero Trust“. Wähle einen Team-Namen, z. B. deinen Seitennamen ohne Leerzeichen. Daraus wird
   die Adresse `<team>.cloudflareaccess.com`. Wähle den Plan „Free“. Cloudflare fragt nach Zahlungsdaten, berechnet
   für den Free-Plan aber nichts.
4. Schalte die Anmeldung mit E-Mail-Code ein: In Zero Trust unter „Integrations“ → „Identity providers“ (ältere
   Ansicht: „Settings“ → „Authentication“ → „Login methods“) auf „Add new“ klicken und „One-time PIN“ wählen.
   Speichern. Ohne diesen Schritt können sich Eingeladene ohne Cloudflare-Konto nicht anmelden.

## C. Die Seite verbinden (Pages)

5. Klicke links auf „Workers & Pages“ → „Create“ → Reiter „Pages“ → „Connect to Git“.
   - Verbinde GitHub. Erlaube Cloudflare nur das Projekt „Anlage-Vergleich“ („Only select repositories“).
   - Wähle das Projekt „Anlage-Vergleich“ → „Begin setup“.
   - Project name: z. B. `anlage-vergleich` (das ist `<projekt>`).
   - Production branch: `seite`
   - Framework preset: `None`
   - Build command: `exit 0`
   - Build output directory: `public`
   - Klicke auf „Save and Deploy“. Nach etwa einer Minute ist die Seite unter `https://<projekt>.pages.dev`
     erreichbar. Das ist noch ohne Schutz; das änderst du in Schritt 7.
6. Vorschau-Zweige ausschalten: Im Projekt „Settings“ → „Build“ (bzw. „Builds & deployments“) → „Branch control“.
   Bei „Preview branch“ bzw. „Automatic deployments“ für Vorschauen „None“ wählen. Speichern.
7. Die Zweitadresse `…pages.dev` schützen (nur du):
   1. Im Projekt „Settings“ → „General“ → „Access policy“ → „Enable access policy“.
   2. In Zero Trust → „Access“ (bzw. „Access controls“) → „Applications“ erscheint jetzt eine App für
      `*.<projekt>.pages.dev`. Öffne sie → „Configure“ bzw. „Edit“. Lösche unter „Public hostname“ im Feld
      „Subdomain“ den Stern `*`. Speichern. Diese App schützt jetzt `<projekt>.pages.dev`. Kommt beim Speichern ein
      Fehler, ändere den Namen der App (z. B. auf `pages.dev`) und speichere noch einmal.
   3. Zurück im Pages-Projekt: „Settings“ → „General“ → „Access policy“ noch einmal einschalten. Das legt eine
      zweite App an, die alle Vorschau-Adressen `*.<projekt>.pages.dev` schützt.
   4. Stell bei beiden Apps unter „Policies“ ein: Action „Allow“, Include „Emails“ → nur deine eigene E-Mail.
8. Speicher für die Admin-Einstellungen:
   1. Links „Storage & Databases“ → „KV“ → „Create“ (bzw. „Create a namespace“). Name: `anlage-einstellungen`.
   2. Im Pages-Projekt „Settings“ → „Bindings“ → „Add“ → „KV namespace“.
   3. Variable name: `EINSTELLUNGEN` (genau so, groß geschrieben). KV namespace: `anlage-einstellungen`. Speichern.
9. Eigene Adresse: Im Pages-Projekt „Custom domains“ → „Set up a custom domain“ → `www.anlage-vergleich.cloud` eingeben →
   bestätigen. Liegt die Domain bei Cloudflare, trägt Cloudflare alles selbst ein. Wichtig: Diesen Schritt vor
   Teil D machen. Cloudflare kann eine Adresse nicht mehr hinzufügen, die schon geschützt ist.

   Damit auch `anlage-vergleich.cloud` ohne `www` zur Seite führt:
   1. Links „DNS“ → „Records“ → „Add record“: Type `AAAA`, Name `@`, IPv6 address `100::`, Proxy status an
      (orange Wolke). Speichern. `100::` ist nur ein Platzhalter, Cloudflare leitet vorher weiter.
   2. Links „Rules“ → „Overview“ → „Create rule“ → „Redirect Rule“. Bietet Cloudflare die Vorlage „Redirect from
      root to WWW“ an, nimm sie. Sonst: Name `Ohne www`, Bedingung „Hostname“ „equals“ `anlage-vergleich.cloud`,
      Typ „Dynamic“, Ausdruck `concat("https://www.anlage-vergleich.cloud", http.request.uri.path)`, Status `301`,
      „Preserve query string“ an. Mit „Deploy“ speichern.

## D. Wer darf rein (Access)

10. App „Admin“ (nur du):
    1. Zero Trust → „Access“ (bzw. „Access controls“) → „Applications“ → „Add an application“ → „Self-hosted“.
    2. Application name: `Admin`.
    3. „Add public hostname“: Subdomain `www`, Domain `anlage-vergleich.cloud`, Path `admin`.
    4. Noch einmal „Add public hostname“: Subdomain `www`, Domain `anlage-vergleich.cloud`, Path `api/admin`.
    5. Policy anlegen: Name `Nur ich`, Action „Allow“, Include „Emails“ → deine eigene E-Mail.
    6. Speichern. Öffne die App noch einmal und kopiere unter „Additional settings“ bzw. „Overview“ den Wert
       „Application Audience (AUD) Tag“. Du brauchst ihn in Schritt 12.
11. App „Seite“ (Eingeladene):
    1. „Add an application“ → „Self-hosted“. Application name: `Seite`.
    2. „Add public hostname“: Subdomain `www`, Domain `anlage-vergleich.cloud`, Path leer lassen.
    3. Policy anlegen: Name `Eingeladene`, Action „Allow“, Include „Emails“ → deine E-Mail und die E-Mails aller,
       die die Seite sehen dürfen.
    4. Speichern.

## E. Werte für den Admin eintragen

12. Im Pages-Projekt „Settings“ → „Variables and Secrets“ (ältere Ansicht: „Environment variables“), Umgebung
    „Production“. Drei Einträge mit „Add“:
    - `OWNER_EMAIL`: deine E-Mail. Typ „Secret“ (bzw. „Encrypt“ anklicken).
    - `ACCESS_TEAM`: `<team>.cloudflareaccess.com` (die Adresse aus Schritt 3).
    - `ACCESS_AUD`: der AUD-Wert aus Schritt 10.6.
    Speichern.
13. Neu veröffentlichen, damit Speicher und Werte gelten: Im Pages-Projekt „Deployments“ → beim obersten Eintrag
    auf „…“ → „Retry deployment“. Warte, bis „Success“ dasteht.

## F. Ausprobieren

14. Öffne `https://www.anlage-vergleich.cloud`. Gib deine E-Mail ein. Du bekommst einen Code per E-Mail. Nach der Eingabe
    siehst du die Seite.
15. Öffne `https://www.anlage-vergleich.cloud/admin`.
    - Unter „Impressum“ trägst du Name, Anschrift und E-Mail ein und klickst auf „Speichern“. Die Angaben
      erscheinen dann im Impressum und in der Datenschutzerklärung.
    - Steht oben „Der Admin ist noch nicht fertig eingerichtet“: Schritte 8, 12 und 13 prüfen.
    - Steht „Kein Zugriff“: Prüfe, ob in Schritt 10 deine E-Mail steht und `OWNER_EMAIL` genau dieselbe ist, und ob
      `ACCESS_AUD` der Wert der App „Admin“ ist. Öffne den Admin immer über `www.anlage-vergleich.cloud`, nicht über
      `…pages.dev`.

## G. GitHub: Aktualisierung und E-Mail bei Fehlern

16. E-Mail bei Fehlern einschalten: Auf github.com rechts oben dein Bild → „Settings“ → „Notifications“. Unter
    „System“ → „Actions“ im Auswahlfeld „Email“ ankreuzen und „Only notify for failed workflows“ wählen. Speichern.
    GitHub schreibt dir dann, wenn der Lauf in der Nacht scheitert oder Daten zu alt sind.
17. Einmal von Hand starten: Im GitHub-Projekt „Anlage-Vergleich“ → „Actions“ → links „Seite bauen“
    → „Run workflow“ → Haken bei „Daten neu holen“ lassen → „Run workflow“. Ein Lauf dauert etwa 15 Minuten.
    Danach baut Cloudflare die Seite neu.

## H. Im Alltag

- **Alle zwei Stunden:** Rund um die Uhr holt GitHub, was seit dem letzten Mal neu sein kann: Zinsen, Kurse und neue
  Fonds. GitHub startet solche Läufe oft mit etwas Verspätung. Aktien, Anleihen und Aktienanleihen kommen nur neu,
  wenn seitdem Börsenhandel war, die Hausbanken beim Festgeld und die Bauspartarife einmal in der Woche. Klappt ein
  Lauf nicht, bleibt die Seite, wie sie ist, und der nächste kommt in zwei Stunden. Wann die Daten zuletzt geholt
  wurden, steht unten auf jeder Seite.
- **Neue Fonds:** Jeder Lauf sucht auch nach Fonds und ETFs, die höchstens ein halbes Jahr alt sind, und nimmt bis zu
  zehn davon auf, zuerst Union Investment und Deka. Du findest sie bei den Fonds mit der Sortierung „Neueste Fonds
  zuerst“ und im Bericht des Laufs.
- **Bericht:** Im Admin unter „Stand und Hinweise“ siehst du jeden Teil (in Ordnung oder Fehler), wann er
  zuletzt geklappt hat und Hinweise zum Prüfen, z. B. neue Bedingungen bei einem Tagesgeld-Angebot oder ein neues
  Bauspar-Tarifblatt. Ändert sich bei einem Angebot nur der Zins, übernimmt ihn der Lauf selbst. Einen Hinweis zum
  Tagesgeld schickst du am besten Claude: Was geprüft ist, steht danach in `tagesgeld-geprueft.json` und gilt, bis
  die Quelle etwas Neues zeigt. Die ausführliche Fassung steht auf GitHub unter „Actions“ → letzter Lauf → „Summary“.
- **Grenze bei Cloudflare:** Der kostenlose Tarif erlaubt 500 Bauten im Monat. Zwölf Läufe am Tag sind höchstens 372.
  Sind es zusammen mit Änderungen an der Seite 420, kommt bis zum Monatsende nur noch der Lauf in der Nacht.
  Änderungen an der Seite laufen weiter.
- **Wann eine E-Mail kommt:** Nur der Lauf in der Nacht prüft alles. Er meldet sich, wenn ein Teil länger als
  48 Stunden nicht geklappt hat (Aktienanleihen: 4 Tage, Bausparen: 8 Tage) oder Daten älter sind als erlaubt
  (Tagesgeld, Festgeld, Darlehen: 4 Tage; Aktien, Anleihen, Aktienanleihen, Edelmetalle, Kryptowährungen, Fonds:
  6 Tage; Bausparen: 10 Tage).
- **Wenn lange nichts geändert wird:** GitHub schaltet Läufe nach Zeitplan in öffentlichen Projekten von selbst ab, wenn
  sich dort 60 Tage nichts getan hat
  ([GitHub](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows)). Ob die
  eigenen Läufe der Seite als Änderung zählen, steht dort nicht. Bleibt der Stand unten auf der Seite stehen: GitHub →
  „Actions“ → links „Seite bauen“ → „Enable workflow“. Jede Änderung an der Seite lässt die 60 Tage neu beginnen.
- **Bauspar-Tarifblatt geändert:** Die Seite aktualisiert Bauspartarife dann nicht von selbst; die Werte müssen von
  Hand übertragen werden. Nach 10 Tagen kommt deshalb jede Nacht eine E-Mail, bis das erledigt ist. Bitte dafür
  Claude, die Tarife zu übertragen.
- **Jemanden einladen:** Zero Trust → „Access“ → „Applications“ → „Seite“ → „Policies“ → „Eingeladene“ → E-Mail
  hinzufügen → Speichern. Zum Ausladen die E-Mail wieder löschen.
- **Kein Besucherzähler:** Schalte „Web Analytics“ im Pages-Projekt nicht ein. Es lädt ein fremdes Skript, das die
  Seite blockiert, und die Datenschutzerklärung sagt „kein Tracking“.

## I. Später: Seite für alle öffnen

Vorher: Erlaubnis der Datenanbieter einholen (Vorlage: `docs/vorlage-erlaubnis.md`) und Impressum und Datenschutz
prüfen lassen.

1. Zero Trust → „Access“ → „Applications“ → „Seite“ → „Policies“ → „Eingeladene“ öffnen.
2. Action auf „Bypass“ stellen, bei Include „Everyone“ wählen. Speichern. Jetzt kommt jeder ohne Anmeldung auf die
   Seite. Die App „Admin“ bleibt geschützt.
3. Die Datenschutzerklärung beschreibt dann eine Anmeldung, die es nicht mehr gibt. Bitte Claude, den Abschnitt
   „Anmeldung“ anzupassen. Soll die Seite in Suchmaschinen erscheinen, muss auch `web/robots.txt` geändert werden
   (zurzeit: nicht aufnehmen).
