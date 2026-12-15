# «Games Admin» – das Widget «Aktivität» für Android

Ein Zusammenzug aus dem Register **Aktivität** im Adminbereich, auf dem
Startbildschirm des Telefons. Nur für den Admin: Das Widget liest mit dessen
Anmeldung.

Chrome auf Android kennt keine Widgets für Web-Apps. Darum gibt es dafür eine
kleine eigene App, «Games Admin». Sie zeigt nur, ob das Widget angemeldet
ist; der Adminbereich selbst öffnet sich im Browser. Gebaut ist sie wie das
Widget «Was trumpfst du?» im Jass-Repo (dort `android/WIDGET-BAUPLAN.md`),
nur ohne Trusted Web Activity und ohne Rechnen im Widget.

![Das Widget über eine ganze Seite](app/src/main/res/drawable-nodpi/widget_vorschau.png)

## Was es zeigt

Von oben nach unten:

| Teil | Was | Woher (`/api/widget`) |
|---|---|---|
| Kopf | «Stand 14:31»; «· lädt …» beim Fragen, «· offline», wenn es ohne Netz die letzten Zahlen zeigt; ↻ fragt sofort | `stand` |
| **Live** | wer gerade spielt: ● spielt, ‖ eben fertig, gelb «Wochencup»; ab fünf «+ N weitere» | Realtime Database, `amSpielen` und `turnierAmSpielen/<Woche>` – dieselben Zettel wie «Live» auf der Startseite |
| **Zuletzt gespielt** | die letzten drei Namen, je mit ihrer letzten Runde: Spiel, Punkte mit Einheit, «Turnier» oder «Multiplayer», Uhrzeit; oben rechts die Runden von heute | Firestore `miniRunden` (die letzten 20, dazu eine Zählung ab Mitternacht) |
| **Datenbank heute** | Lesevorgänge seit 9:00 (dem Tag des Kontingents), Anteil am Kontingent als Balken (grün, ab 60 % gelb, ab 85 % rot), geschrieben, gestern | Cloud Monitoring, wie «Datenbank heute» im Adminbereich |
| **Wochencup KW n** | die ersten drei der Gesamtwertung, wie viele mitspielen, wie lange noch | Firestore `miniTurniere/woche-…` mit Einträgen und Multiplayern – dieselbe Rechnung wie die Turnierseite |

Gedacht ist es über eine ganze Seite (4 × 5 Felder). Ist es kleiner gezogen,
fallen zuerst Live und dann der Wochencup weg (`AktivitaetWidget.teile`).

Tippen: auf den Wochencup → die Turnierseite der Woche; sonst → der
Adminbereich. Geht ein Teil schief, sagt er es an seiner Stelle, und die
anderen stehen trotzdem da.

## Wie oft es fragt, und was das kostet

Von sich aus **einmal in der Stunde** (`updatePeriodMillis`; Android legt die
Zeitpunkte selbst und fasst sie mit anderen zusammen), sonst nur auf ↻ und
gleich nach dem Verbinden. Jede Frage kostet in Firestore rund **60
Lesevorgänge**: 20 Runden, eine Zählung, das Dokument des Wochencups und
seine Einträge (einer je Name und Spiel). Das sind ohne ↻ etwa 1’500 am Tag,
3 % des freien Kontingents. Cloud Monitoring und die Realtime Database kosten
keine Lesevorgänge.

## Installieren und verbinden

Ab Android 8.

1. **App laden.** Auf dem Telefon den Adminbereich öffnen → Bereich
   «Android-Widget» → «App herunterladen» (`https://games.alae.app/downloads/games-admin.apk`,
   sobald der Netlify-Deploy veröffentlicht ist). Die Datei öffnen,
   «Installation aus dieser Quelle» für Chrome erlauben, installieren.
2. **Verbinden.** Im selben Bereich auf «Widget verbinden» tippen (oder in der
   App auf «Im Adminbereich anmelden», das öffnet genau diese Stelle). Chrome
   fragt, ob «Games Admin» geöffnet werden soll → öffnen. Die App sagt «Widget
   verbunden» und lädt.
3. **Widget hinlegen.** In der App «Widget auf den Startbildschirm legen» –
   oder Startbildschirm lange drücken → Widgets → Games Admin → «Aktivität».
   Am besten auf eine eigene Seite und dort ganz gross ziehen.

Ist die App beim Verbinden nicht installiert, kommt Chrome mit
`/admin?widget=fehlt` zurück, und der Adminbereich sagt das.

## Die Anmeldung

«Widget verbinden» (`admin.js`, `baueWidget`) öffnet

    intent://verbinden#Intent;scheme=alaegamesadmin;package=app.alae.games.admin;S.token=<Refresh-Token>;…;end

- Das ist das **Refresh-Token** der Anmeldung im Adminbereich (Firebase), nicht
  das Passwort. Damit holt sich die App bei Google (`securetoken.googleapis.com`)
  jede Stunde ein frisches ID-Token und fragt mit ihm `/api/widget`
  (`Konto.java`). Die Function prüft es wie `/api/nutzung`: von Google
  signiert, dieses Projekt, die Adresse des Admins mit bestätigter E-Mail.
- `package=` im Link sorgt dafür, dass Chrome es nur dieser App gibt, nie einer
  anderen mit demselben Schema.
- Die App hält es nur in ihren privaten Einstellungen: kein Backup, keine
  Übertragung auf ein neues Telefon (`allowBackup="false"`,
  `xml/keine_sicherung.xml`).
- **Abmelden** in der App vergisst es. Ganz ungültig wird es, wenn sich das
  Passwort ändert oder alle Sitzungen des Kontos in Firebase widerrufen
  werden. Dann sagt das Widget «Die Anmeldung gilt nicht mehr» – neu
  verbinden.
- Schickt jemand der App ein fremdes Token, ist es nicht das des Admins: Die
  Function antwortet 403, und das Widget sagt «nicht die des Admins». Lesen
  kann damit niemand etwas.

## Bauen und testen

Braucht JDK 17+ und das Android-SDK (Plattform 36). In `local.properties`
(ignoriert) steht `sdk.dir=…`.

```sh
cd android
./gradlew testDebugUnitTest   # Widget, Anmeldung, Übergabe; Bilder in app/build/widget/
./gradlew lintRelease
./gradlew assembleDebug       # app/build/outputs/apk/debug/app-debug.apk
```

Die Tests laufen mit Robolectric. Google und games.alae.app sind
nachgemacht (`NachgemachtesNetz`), alle Namen erfunden. `WidgetTest.bild`
rendert das Widget mit echter Android-Grafik als PNG (ganze Seite, kleiner,
schmal, offline, Fehler, viele live, nicht angemeldet), so sieht man
Änderungen am Layout ohne Telefon. `widget_vorschau.png` (die Vorschau in der
Widget-Auswahl) ist eines davon. `StartTest` öffnet den Link genau so, wie ihn
der Adminbereich baut.

Die CI (`.github/workflows/android.yml`) läuft bei Änderungen in `android/`
und legt die Bilder als Artefakt ab. `scripts/pruefen.mjs` prüft dazu, dass
App und Adminbereich dasselbe meinen: Web-Schlüssel aus `cloud.js`, Link,
Schema, Paket, Download-Pfad. Die Function selbst prüft Abschnitt 20l, den
Bereich im Adminbereich `scripts/check-spiele.mjs` (4j3).

Was beim Bauen schon schiefging:

| Was passierte | Ursache | Lösung |
|---|---|---|
| Ein Hinweis («Keine Verbindung») blieb stehen, obwohl die Zahlen wieder da waren | Android wendet neue RemoteViews auf die alte Ansicht an (`reapply`): Was einmal sichtbar war, bleibt es | Jede Sichtbarkeit bei jedem Zeichnen setzen (`AktivitaetWidget.ansicht`); Test `einHinweisVerschwindetWieder` |
| Alle Stellen öffneten dieselbe Seite | gleicher requestCode für mehrere `PendingIntent` | je Stelle ein eigener Code (`oeffne`) |
| Maven Central antwortet 429 (Cloud-Session) | Ratenbegrenzung | Google-Spiegel `https://maven-central.storage-download.googleapis.com/maven2` in einem Gradle-Init-Skript (Jass, `WIDGET-BAUPLAN.md`) |

## Signieren und veröffentlichen

Der Schlüssel liegt **nie** im Repo (das Repo ist öffentlich; `.gitignore`
und `scripts/pruefen.mjs` passen darauf auf). Ein Update installiert sich nur
über eine App mit demselben Schlüssel. Geht er verloren: App deinstallieren,
mit einem neuen Schlüssel neu installieren und neu verbinden. Anderes hängt
nicht an ihm (keine Asset Links).

Fingerabdruck (SHA-256) des aktuellen Schlüssels (Alias `games-admin`):
`04:48:A6:4B:87:60:08:D1:55:D1:56:B6:63:5D:AA:C7:1B:89:5E:AE:4E:80:B0:EF:1F:01:25:14:F6:FF:25:E9`

Eine neue Version:

1. `def versionNr` in `app/build.gradle` um eins erhöhen.
2. Signiert bauen und ablegen:
   ```sh
   cd android
   GAMES_ADMIN_KEYSTORE=/pfad/games-admin-widget.keystore GAMES_ADMIN_KEYSTORE_PASSWORT=… ./gradlew assembleRelease
   cp app/build/outputs/apk/release/app-release.apk ../downloads/games-admin.apk
   ```
3. PR und Merge, den Netlify-Deploy veröffentlichen, im Adminbereich neu
   herunterladen und über die alte installieren. Das Widget bleibt liegen,
   die Anmeldung auch.

Oder aus GitHub: Secrets `GAMES_ADMIN_KEYSTORE_B64` (die Keystore-Datei
base64) und `GAMES_ADMIN_KEYSTORE_PASSWORT` anlegen, dann Actions →
«Android-Widget» → «Run workflow». Die signierte APK liegt danach als
Artefakt `games-admin-apk` beim Lauf; sie gehört dann noch nach
`downloads/games-admin.apk`.
