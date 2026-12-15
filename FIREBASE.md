# Firebase: was einmal eingerichtet werden muss

Die Mini-Games haben ein eigenes Firebase-Projekt: **`games-a0cd4`**. Mit der
Kids-App teilen sie nichts mehr – nicht das Projekt, nicht die Datenbank, nicht
die Konten, nicht die Zahlen.

In der Datenbank steht die Bestenliste:

```
miniScores/<spiel>_<spieler>
    game        "towerStack"     welches Spiel
    spieler     "mini_a7f3…"     die Kennung, die das Gerät sich selbst gab
    name        "Jonas"          was in der Liste steht
    punkte      42               der Bestwert, er fällt nie
    versuche    7                wie oft gespielt wurde
    erstesMs / updatedAtMs       Uhrzeiten, für die Reihenfolge bei Gleichstand
```

Lesen darf jeder, auch ohne Konto – die Liste ist der Sinn der Sache.
Schreiben auch, aber nur in dieser Form (`firestore.rules`). Löschen darf nur
der Admin.

Führt der Admin zwei Namen oder einen Namen von mehreren Geräten zusammen,
bleibt für jede Kennung, deren Einträge dabei verschwinden, ein Zettel:

```
miniUmzuege/<kennung>
    nach        "mini_k2p9…"    unter dieser Kennung geht es weiter
    name        "Efraim"         unter diesem Namen
    updatedAtMs
```

Das Gerät fragt beim Öffnen nach seiner eigenen Kennung und zieht mit um
(README, «Umzüge»). Lesen darf jeder ein einzelnes Dokument, auflisten und
schreiben nur der Admin.

Daneben `miniGeister` (Aufzeichnungen für Spiele mit festem Level – zur Zeit
nutzt sie keines), `config/miniGames`
(welche Spiele offen sind) und die Turniere:

```
miniTurniere/<id>                    anlegen, ändern, löschen: nur der Admin
    name, beschreibung, spiele, startMs, endeMs, versuche,
    zaehlt, wertung, aufgaben, sichtbar, verdeckt, aktiv,
    nurLive (nur im Multiplayer – keine Versuche)

miniTurniere/<id>/eintraege/<spiel>_<spieler>
    game, spieler, name          wie in miniScores
    punkte                       bester Versuch oder die Summe
    versuche                     wie viele begonnen wurden
    offen                        ob einer läuft, dessen Ergebnis noch aussteht

miniTurniere/<id>/live/<code>-<zeit>  schreiben: nur der Admin
    name, gewicht (0–3), endstand [{ spieler, name, punkte, platz }],
    runden, spiele, erstelltMs   der Endstand eines Multiplayers (live.js)
```

Der Name eines Turniers ist zugleich sein Link: automatisch ein Stück vom
Namen und acht Zeichen Zufall, oder ein eigener, den der Admin wählt
(`hotdog` → games.alae.app/hotdog). Beide müssen `[a-z0-9-]{6,48}` sein.

Daneben die Presets des Adminbereichs – nur für den Admin, auch das Lesen:

```
miniPresets/<kennung>                anlegen, ändern, lesen, löschen: nur der Admin
    name                             unter diesem Namen steht es in der Auswahl
    turnier                          die Einstellungen des Formulars (eine Map)
    gespeichertMs
```

Ein einzelnes Turnier lesen darf jeder, der seinen Namen kennt; auflisten
lassen sich nur die öffentlichen (`sichtbar == "alle"`). Ein Versuch darf nur
beginnen, solange das Turnier läuft und nicht angehalten ist, nur in seinen
Spielen und nur bis zur Zahl der Versuche – die Regeln lesen das Turnier
dafür nach. Ein Versuch zählt ab seinem Beginn, sein Ergebnis kommt danach
genau einmal, bis zehn Minuten nach dem Ende – auch wenn das Turnier
inzwischen angehalten wurde: Anhalten hält neue Versuche auf, es nimmt
keinem die Runde weg, die er gerade spielt.

Keine der Abfragen braucht einen zusammengesetzten Index: gefragt wird immer
nur nach einem Feld. Es gibt also nichts, was von Hand nach Firebase müsste.

Daneben gibt es eine **Realtime Database** für den Multiplayer (Lobby,
gemeinsamer Start, Punkte in Echtzeit):

```
https://games-a0cd4-default-rtdb.europe-west1.firebasedatabase.app
    Standort Belgien (europe-west1), angelegt im gesperrten Modus
```

Ihre Regeln stehen in `database.rules.json`. Firestore bleibt für alles, was
bleibt; die Realtime Database nur für das, was während eines Multiplayers
hin und her geht (`live.js`) – und für das Live-Zuschauen im Turnier
(`turnier.js`, `geist.js`):

```
live/<code>                      lesen: wer den Link hat (zehn Zeichen im
                                 Code, nicht zu erraten; vier von früher)
    info       name, host, hostKennung, erstellt,
               programm, einstellungen            schreiben: nur der Admin
    zustand    phase (lobby · runde · pause · ende),
               nr, saat, startUm, endeUm, dabei   schreiben: nur der Admin
    spieler/<kennung>       name, online, seit    der Spieler selbst
    punkte/<nr>/<kennung>   p, fertig, t          der Spieler selbst
    lage/<kennung>          n, t, a, b, c, p, v   der Spieler selbst

liveOffen/<code>        name, seit                lesen: jeder (auch als Liste)
                                                  schreiben: nur der Admin
turnierLive/<turnier>   code, name, seit          schreiben: nur der Admin

turnierMitschauen/<turnier>/<kennung>             lesen: wer das Turnier kennt
    name, lebt
    runde      id, spiel, saat, start
    teile/<n>  ein Stück Proben (JSON, bis 8000 Zeichen)
    ende       p, o, z                            der Spieler selbst

mitschauen/<kennung>    dasselbe in der App       lesen: wer die Kennung kennt
                                                  der Spieler selbst
amSpielen/<kennung>     name, spiel, p, lebt,     lesen: jeder (auch als Liste)
                        fertig                    der Spieler selbst
turnierAmSpielen/<turnier>/<kennung>              lesen: wer das Turnier kennt
    name, spiel, p, lebt, fertig                  der Spieler selbst
zuschauer/<spieler>/<kennung>                     lesen: wer den Spieler kennt
    name, lebt                                    der Zuschauer selbst
```

`liveOffen` sind die Multiplayer, die für alle sichtbar sind: Die Startseite
liest die Liste ohne SDK und zeigt dann «Multiplayer». Einer nur mit Link
steht dort nie. Sonst lässt sich nichts auflisten, die Wurzel ist zu. Wie bei der Bestenliste gibt
es für Spieler kein Konto: Die Regeln prüfen, was geschrieben wird (eine
Kennung `mini_…`, ein Name bis 24 Zeichen, Punkte als Zahl, keine
zusätzlichen Felder) und dass es den Multiplayer gibt – nicht, wer schreibt.
Anlegen, steuern und löschen darf nur der Admin, mit derselben Prüfung wie
in Firestore (bestätigte Adresse). «Abschliessen» löscht den ganzen
Multiplayer samt seinem Eintrag in `liveOffen`; liegen bleibt nichts.

`turnierMitschauen` hält je Spieler und Turnier nur die letzte Runde, damit
andere live zuschauen können (README, «Live zuschauen»). Eine neue Runde
überschreibt sie ganz; wie bei den Spielern eines Multiplayers prüfen die
Regeln die Form und die Kennung, nicht wer schreibt. `mitschauen` ist
dasselbe für die Runden in der App, und `amSpielen` der kleine Zettel dazu,
an dem die Startseite sieht, wer gerade was spielt (README, «Zuschauen in der
App») – auflisten lassen sich nur die Zettel, nicht die Läufe.
`turnierAmSpielen` sind die Zettel je Turnier (README, «Wer gerade spielt»):
Die Turnierseite hört sie, die Startseite die der öffentlichen Turniere.
Unter `zuschauer/<spieler>` meldet sich, wer gerade zuschaut – daran sieht
der Spieler «Alain schaut gerade zu» (README, «Wer mir zuschaut»); lesen
lässt sich das nur je Spieler, nicht als Liste über alle.

## 1. Die Regeln fahren von selbst nach Firebase

`firestore.rules` und `database.rules.json` im Repository sind die Wahrheit. In
der Firebase-Console wird an den Regeln **nichts von Hand** geändert – sonst laufen zwei Fassungen
auseinander, und welche gilt, sieht man erst, wenn etwas nicht mehr geht.

`.github/workflows/firestore-rules.yml` macht das:

| wann | was |
|---|---|
| Pull Request | beide Regeln in ihren Emulatoren durchspielen (`npm run test:rules`), und – wenn ein Prüfschlüssel hinterlegt ist – von Firebase gegenlesen lassen |
| Merge nach `main` | erst die Firestore-Regeln veröffentlichen, dann die der Realtime Database (zwei Schritte) |

Ein Merge nach `main` wirkt **sofort** auf die Produktionsdatenbank. Anders als
bei Netlify gibt es hier kein gesperrtes Publishing dazwischen.

### Einzurichten (einmal)

So ist es hier wirklich eingerichtet – der Schlüssel stammt aus der
Firebase-Console, nicht aus einem selbst angelegten Dienstkonto:

1. **Schlüssel holen.** Firebase-Console → *Projekteinstellungen* →
   *Dienstkonten* → *Neuen privaten Schlüssel generieren*. Heraus kommt eine
   JSON-Datei für das Konto, das Firebase jedem Projekt mitgibt:
   `firebase-adminsdk-…@games-a0cd4.iam.gserviceaccount.com`.
2. **Diesem Konto zwei Rollen geben** – Google Cloud Console → *IAM und
   Verwaltung* → *IAM*, den Eintrag `firebase-adminsdk-…` bearbeiten:
   - `Administrator von Firebase-Regeln` (`roles/firebaserules.admin`) – die
     Regeln veröffentlichen.
   - `Service Usage-Nutzer` (`roles/serviceusage.serviceUsageConsumer`) –
     nachsehen dürfen, ob die Firestore-API eingeschaltet ist. Die Firebase
     CLI tut das vor jedem Deploy, und ohne dieses Recht bricht sie ab,
     bevor sie überhaupt an die Regeln kommt:

     ```
     Error: … serviceusage.googleapis.com/v1/projects/games-a0cd4/services/
     firestore.googleapis.com had HTTP Error: 403,
     Permission denied to get service [firestore.googleapis.com]
     ```
   - `Firebase Realtime Database Admin` (`roles/firebasedatabase.admin`) –
     die Regeln der Realtime Database veröffentlichen. Die Grundrolle des
     Admin-SDK-Kontos deckt das wahrscheinlich schon ab; mit der Rolle ist es
     sicher.

   **Auf die Projekt-ID schauen, nicht auf den Namen.** Genau daran ist es
   hier einmal gescheitert: Es gab zwei Google-Cloud-Projekte, beide hiessen
   in der Console „Games", und die Rollen landeten in `games-4ec1a` statt in
   `games-a0cd4`. Die ID steht klein unter dem Namen – und im
   Workflow-Protokoll steht, welches Konto wirklich benutzt wird:

   ```
   Dienstkonto:          firebase-adminsdk-fbsvc@games-a0cd4.iam.gserviceaccount.com
   Projekt im Schlüssel: games-a0cd4
   ```

   Nach dem Speichern dauert es ein paar Minuten, bis die Rollen wirken. Die
   Console sagt das auch.
3. **GitHub-Umgebung anlegen:** Repository → *Settings* → *Environments* →
   *New environment*, Name **`produktion`**. Unter *Deployment branches* nur
   `main` zulassen.
4. **Secret hinterlegen:** in dieser Umgebung (nicht im Repository!) das Secret
   **`FIREBASE_SERVICE_ACCOUNT`** anlegen, Inhalt = die JSON-Datei **im
   Klartext**, so wie Google sie herunterlädt. Nicht base64-kodiert –
   `scripts/pruefe-dienstkonto.mjs` sagt es sonst im Workflow.

Warum in einer Umgebung und nicht im Repository: Bei einem Pull Request läuft
der Workflow in der Fassung, die im Pull Request steht. Läge der Schlüssel als
gewöhnliches Repository-Secret bereit, könnte jeder, der einen Branch pushen
darf, diesen Workflow umschreiben und damit veröffentlichen, ohne je nach
`main` mergen zu dürfen. Eine Umgebung gibt ihre Secrets nur an einen Job, der
sie anfordert – und nur von den Branches, die in ihrer Regel stehen.

### Weniger Rechte, wenn es sein soll

Das Admin-SDK-Konto darf von Haus aus mehr, als für Regeln nötig wäre (unter
anderem voller Lese- und Schreibzugriff auf Firestore). Wer das enger haben
will, legt in der Cloud Console ein eigenes Dienstkonto an, gibt ihm nur die
drei Rollen von oben und legt dessen Schlüssel ins Secret. Der Workflow merkt
davon nichts – er benutzt, was im Secret steht, und schreibt dessen Adresse
ins Protokoll.

### Freiwillig

Ein zweites Dienstkonto mit denselben drei Rollen, hinterlegt als
**Repository**-Secret `FIREBASE_SERVICE_ACCOUNT_PRUEFUNG`, lässt Firebase die
Regeln schon im Pull Request gegenlesen (`--dry-run`, veröffentlicht nichts).
Fehlt es, wird der Schritt übersprungen statt zu scheitern.

### Wenn der Deploy scheitert

Der Job bricht laut ab und veröffentlicht nichts – die Datenbank behält die
Regeln, die sie hatte. Zwei Fälle kommen vor:

- **403 auf `serviceusage`** – die zweite Rolle oben fehlt, oder sie sitzt am
  falschen Konto oder am falschen Projekt. Das Protokoll sagt beides: Der
  Schritt „Schlüssel prüfen" druckt die Adresse des Dienstkontos und die
  Projekt-ID aus dem Schlüssel. Genau dort nachtragen, ein paar Minuten
  warten, dann den Job in GitHub → Actions neu starten („Re-run failed
  jobs") oder den Workflow von Hand starten („Run workflow" auf `main`).
- **Der Schlüssel ist kein JSON** – `scripts/pruefe-dienstkonto.mjs` sagt es
  im Protokoll. Meist wurde die Datei base64-kodiert ins Secret gelegt;
  gebraucht wird der Klartext.
- **Nur der Schritt der Realtime Database ist rot** (z. B. „Could not get
  instance details" oder „Unexpected error while deploying database rules")
  – dem Konto fehlt das Recht dafür. Die Firestore-Regeln sind dann schon
  draussen, sie kommen im Schritt davor. Die dritte Rolle oben nachtragen, ein
  paar Minuten warten, Job neu starten.

Solange die Regeln nicht draussen sind, gilt, was in Firebase steht. Bei
einer frisch im Produktionsmodus angelegten Datenbank ist das „alles zu": Die
Spiele laden, aber jede Bestenliste bleibt leer, und kein Eintrag lässt sich
schreiben. Wer nicht auf den Workflow warten will, kopiert `firestore.rules`
einmal von Hand in die Console – der nächste Merge schreibt ohnehin dieselbe
Fassung.

## 2. Anmeldung – nur für den Adminbereich

Die Spielseiten laden `firebase-auth` gar nicht erst. Angemeldet wird
ausschliesslich unter `/admin`, mit drei Wegen: Google, E-Mail-Link, Passwort.

Wer Admin ist, entscheidet `firestore.rules` (`istAdmin`): die Adresse muss in
der Liste stehen **und bestätigt sein** (`email_verified`). Bei Google und beim
E-Mail-Link ist sie das von sich aus, beim Passwort erst nach dem Klick auf den
Bestätigungslink.

Eine weitere Adresse aufnehmen heisst: Zeile in `firestore.rules` (`istAdmin`)
**und** in `admin.js` (`ADMINS`). Die zweite ist nur Höflichkeit – sie sorgt
dafür, dass jemand eine verständliche Meldung bekommt statt einer leeren
Seite. Schutz ist allein die erste: Die Datenbank fragt nicht den Browser.

### Einzurichten in der Firebase-Console

*Authentication → Settings → Authorized domains* muss enthalten:

- `games.alae.app`
- `gamesrepo.netlify.app`
- `localhost` (steht meist schon da)

Ohne das schlägt Google-Anmeldung und E-Mail-Link mit
`auth/unauthorized-domain` fehl. Der Adminbereich sagt das dann auch so.

Die Deploy Previews von Netlify stehen dort nicht – und müssen es nicht: Dort
meldet Google über `games.alae.app` an (README, Der Adminbereich). Der
E-Mail-Link geht in einer Vorschau nicht, das Passwort schon.

## 3. Die Nutzung im Adminbereich

Oben im Adminbereich steht im Kasten **«Datenbank heute»**, wie viel Firestore
heute gelesen, geschrieben und gelöscht hat – gegen das Gratiskontingent
(50’000 / 20’000 / 20’000 am Tag) –, und das Lesen der letzten 14 Tage. Das
sind dieselben Zahlen wie in der Firebase-Konsole unter *Nutzung und
Abrechnung*, mit denselben Tagen (pazifische Zeit, bei uns meist 9 bis 9 Uhr).
Unter «Anti-Cheat» steht dazu, wie viel Speicher die Datenbank belegt (Daten
und Indexe, gegen das freie GiB) – aus derselben Abfrage, mit derselben Rolle.

Die Zahlen stehen nicht in Firestore, sondern in **Cloud Monitoring**. Dorthin
kommt der Browser nicht; es braucht ein Google-Konto, das Messwerte lesen darf.
Das hat die Netlify Function `netlify/functions/nutzung.mjs` (`/api/nutzung`):
ein eigenes Dienstkonto mit genau einer Rolle, **Monitoring-Betrachter** – es
kann Zahlen lesen, aber weder die Datenbank noch sonst etwas im Projekt. Die
Function antwortet nur dem Admin: Sie prüft das ID-Token der Anmeldung (von
Google signiert, dieses Projekt, bestätigte Adresse aus `ADMINS`).

Ein Aufbau des Adminbereichs fragt einmal (sieben kleine Abfragen bei Cloud
Monitoring); der Tab merkt sich die Zahlen 10 Minuten, «Neu laden» fragt
neu. In Firestore kostet das **keinen** Lesevorgang.

### Einzurichten (einmal)

1. **Dienstkonto anlegen.** [Google Cloud Console](https://console.cloud.google.com)
   → oben das Projekt **`games-a0cd4`** wählen (auf die ID schauen, nicht auf
   den Namen – siehe oben) → *IAM und Verwaltung* → *Dienstkonten* →
   *Dienstkonto erstellen*.
   - Name: `nutzung-admin` (frei wählbar)
   - Rolle: **Monitoring-Betrachter** (`roles/monitoring.viewer`, englisch
     «Monitoring Viewer») – nur diese.
   - *Fertig*.

   **Nicht** den Schlüssel aus der Firebase-Konsole nehmen (*Projekteinstellungen*
   → *Dienstkonten* → «Neuen privaten Schlüssel generieren»): Das ist das Konto
   `firebase-adminsdk-…@games-a0cd4.iam.gserviceaccount.com`, und das darf fast
   alles – Regeln ändern, Nutzer löschen, Tokens für andere Konten ausstellen.
   Läge sein Schlüssel in Netlify, wäre bei einem Leck das ganze Projekt offen.
2. **Schlüssel erzeugen.** Das neue Dienstkonto anklicken → *Schlüssel* →
   *Schlüssel hinzufügen* → *Neuen Schlüssel erstellen* → **JSON**. Der
   Browser lädt eine Datei herunter.
3. **In Netlify hinterlegen.** Netlify → Projekt *gamesrepo* → *Project
   configuration* → *Environment variables* → *Add a variable*, zweimal:

   | Key | Value (aus der JSON-Datei) |
   |---|---|
   | `NUTZUNG_KONTO` | der Wert von `client_email`, z. B. `nutzung-admin@games-a0cd4.iam.gserviceaccount.com` |
   | `NUTZUNG_SCHLUESSEL` | der Wert von `private_key`, ganz: von `-----BEGIN PRIVATE KEY-----` bis `-----END PRIVATE KEY-----\n`. Die `\n` darin dürfen so bleiben. |

   Bei beiden *Contains secret values* anhaken; als *Scope* genügt
   **Functions**.
4. **Neu bauen und veröffentlichen.** Die Function sieht die Variablen erst
   nach einem neuen Deploy: *Deploys* → *Trigger deploy* → *Deploy project* –
   und weil Auto Publishing gesperrt ist, den fertigen Deploy danach von Hand
   veröffentlichen.
5. **Die JSON-Datei löschen.** Der Schlüssel steht jetzt in Netlify; eine
   Kopie im Download-Ordner braucht es nicht.

Was der Kasten sagt, wenn etwas fehlt:

| Meldung | Was zu tun ist |
|---|---|
| «gibt es nur auf der Site bei Netlify» | lokal (`scripts/local-pwa-server.cjs`) gibt es die Function nicht – das ist richtig so |
| «In Netlify fehlen NUTZUNG_KONTO und NUTZUNG_SCHLUESSEL» | Schritt 3, danach Schritt 4 |
| «Google nimmt das Dienstkonto nicht an» | Adresse und Schlüssel gehören nicht zusammen, oder der Schlüssel wurde gelöscht |
| «Das Dienstkonto … darf keine Messwerte lesen» | Der Kasten nennt das Konto, das die Function benutzt (in Netlify ist der Wert als Geheimnis nicht mehr zu sehen). Genau dieses braucht unter *IAM und Verwaltung* → ***IAM*** im Projekt `games-a0cd4` die Rolle Monitoring-Betrachter – nicht im Tab *Berechtigungen* des Dienstkontos, dort steht nur, wer das Konto benutzen darf. Wirkt nach ein paar Minuten. |
| «Die Cloud Monitoring API ist im Projekt ausgeschaltet» | *APIs und Dienste* → *Bibliothek* → «Cloud Monitoring API» → *Aktivieren* |

Einen Schlüssel loswerden (verloren, geteilt, nicht mehr gebraucht): beim
Dienstkonto unter *Schlüssel* löschen. Dann einen neuen erzeugen und in
Netlify ersetzen. Mehr als Zahlen lesen konnte er nie.

Dieselben zwei Variablen braucht das **Android-Widget** des Admins
(`netlify/functions/widget/widget.mjs`, `/api/widget`, siehe
[android/README.md](android/README.md)) für «Datenbank heute». Fehlen sie,
zeigt das Widget alles andere und an dieser Stelle «Nicht eingerichtet».
Firestore liest diese Function nicht mit dem Dienstkonto, sondern mit dem
ID-Token des Admins – es gelten dieselben Regeln wie im Adminbereich.

## 4. Was hier NICHT steht

Keine Konten von Spielern, kein Fortschritt, keine Käufe, keine Besuchszahlen.
Wer über einen Mini-Link hereinkommt, hinterlässt eine Zeile in `miniScores`,
sobald er seinen Namen einträgt, und in einem Turnier eine in dessen Liste –
dazu seine Runden (`miniRunden`, mit Aufzeichnung auch der Lauf in
`miniLaeufe`, bis der Admin ihn löscht) – und sonst nichts.

## 5. Die alten Ergebnisse

Bis zur Trennung lagen die Ergebnisse im Projekt der Kids-App
(`lernapp-8d944`, Sammlung `miniScores`). Die sind **nicht** mitgekommen: Ein
neues Projekt ist eine neue, leere Datenbank. Die Liste fängt bei null an.

Falls dort noch etwas stehen soll, was sich lohnt: Ein Umzug ginge über das
Admin-SDK mit demselben Dienstkonto-Schlüssel, der für die Regeln ohnehin
gebraucht wird. Über den Browser ginge es nicht – die Regeln lassen einen
Eintrag nur mit `versuche == 1` anlegen, und damit wäre die Zahl der Runden
verloren.

## 6. Der Anti-Cheat-Bericht

Die Analyse läuft in Claude Code (`scripts/anti-cheat.mjs`, im README unter
**Anti-Cheat**). Ihr Bericht nennt Namen; ins Repository darf er nicht, es ist
öffentlich. Deshalb bringt ihn ein Workflow in die Datenbank:
`.github/workflows/anti-cheat.yml`, nur von Hand gestartet (`workflow_dispatch`,
der Bericht als Eingabe), nur von `main`, mit dem Schlüssel aus der Umgebung
**`produktion`** – demselben Secret `FIREBASE_SERVICE_ACCOUNT` wie für die
Regeln. Einzurichten ist dafür nichts weiter.

Das Skript dahinter (`scripts/anti-cheat-schreiben.mjs`) schreibt mit dem
Admin-SDK nach `antiCheat/bericht` und löscht auf Wunsch Läufe aus
`miniLaeufe`. Das darf das Admin-SDK-Konto von Haus aus. Wer nach **Weniger
Rechte** ein eigenes Konto nur mit den drei Rollen für die Regeln hinterlegt
hat, gibt ihm dazu `Cloud Datastore-Nutzer` (`roles/datastore.user`) – sonst
endet dieser Workflow mit `PERMISSION_DENIED`, und nur dieser.

Ins Protokoll schreibt das Skript nur Zahlen (wie viele Befunde je Stufe, wie
viele Läufe gelöscht). Die Eingabe liest es aus der Datei des Ereignisses,
sie steht in keinem Befehl und in keiner Umgebungsvariablen des Workflows.

Wie die Regeln wirkt das **sofort** auf die Datenbank.

## Prüfen, ohne etwas anzufassen

```
npm run test:rules        Regeln in den Emulatoren durchspielen (Firestore
                          und Realtime Database). Braucht Java, kein Netz,
                          keine Zugangsdaten.
npm run pruefen           Dateien: zeigen alle Stellen auf dasselbe
                          Projekt? Kennen die Regeln dieselben Spiele wie
                          mini-games.js? Tut die Function der Nutzung, was
                          sie soll (mit einem nachgemachten Google)?
```
