# Bauplan für die zehn neuen Spiele (22.12.2026)

Du baust EIN neues Spiel für die arcade (games.alae.app): kurze, harte Skill-Spiele, die sich
erwachsene Freunde als Link schicken und in Turnieren um die Bestenliste spielen. Dein Arbeitsordner ist
ein eigener git worktree (`/home/user/games-<seite>`, Branch `spiel/<seite>`). Neun andere Agenten bauen
gleichzeitig andere Spiele. Alles im Repo ist auf Deutsch in Schweizer Schreibweise (ss statt ß,
«Guillemets», ä/ö/ü im Text) – auch Kommentare und Commits.

BP = `/tmp/claude-0/s/355052759298/scratchpad/bauplan`

## Was der Besitzer will (seine Worte, verdichtet)
- «Sie müssen flüssig sein, beeindruckend aussehen und wirklich Spass machen. Nimm dir für jedes Spiel wirklich Zeit.»
- Kurze Runden, Prinzip nach 1–2 Runden klar, Schwierigkeit steigt schnell, hoher Skill, hohe Lernkurve:
  Man soll üben müssen und merken, dass man besser wird. «Das kann ich besser» → gleich nochmal.
- Lieblingsspiele: Kaminfeger, Dachläufer, Kreidebahn, Auge des Sturms (kaminfeger.js, dachlaeufer.js,
  kreidebahn.js, sturmauge.js), dazu Hängebrücke, Flohzirkus, Doppelgänger, Fluglotse, Fledermaus.
- Beim ersten Start ein Wow-Effekt. Für Erwachsene – nichts für Kinder vereinfachen.
- Frühere Rückmeldungen, aus denen du lernen sollst:
  - Zu schwer am Anfang (Stampfwerk, Glockenturm, Kugelfisch, Tresor, Fischteich): nach 10–20 Versuchen nie weiter als ein paar
    Punkte. Die Simulation hatte viel mehr versprochen, weil sie den Weg kennt; ein Mensch muss erst lesen. → Die ersten
    5–8 Sekunden wirklich leicht und lesbar.
  - Zu leicht/eintönig (Schattentheater «etwas zu einfach», Eispalast «zu eintönig und auch eher zu einfach», Dachläufer anfangs):
    → danach zügig steile Rampe UND Abwechslung: alle paar Sekunden etwas Neues.
  - «Komplett unvorhersehbar ist zu schwer» (Tresor). Neues kommt einzeln, an fester Stelle, beim ersten Mal langsam und
    gut angekündigt; erst später in Kombination.
  - Steuerung (Zündschnur «nicht so gut», Dominobahn «ständiges Nachgreifen»): direkt, ohne Verzögerung, ohne Nachgreifen,
    leichtes Korrigieren; der Finger verdeckt nichts Wichtiges.
  - Gefahren sollen den Ausschlag geben, nicht ein reiner Zeitdruck.
  - Keine Anzeigen wie «Perfekt!», «Knapp!» oder Zählungen, die weder Punkte bringen noch das Spiel verändern. Bonuspunkte
    («+6») am Ort des Geschehens sind gut.

## Zielwerte für die Schwierigkeit
Erste Runde eines Neulings: 10–20 s. Geübt (nach ~20 Runden): 30–60 s. Könner: 90–150 s. Nach spätestens 3–4 Minuten
ist es für jeden unmöglich. Die Punkte trennen gut von sehr gut (keine Deckelung, keine Gleichstände in Massen).
Mindestens vier bis sechs verschiedene Elemente oder Muster, die zwischen Sekunde ~8 und ~60 nacheinander dazukommen,
dazu ein sichtbarer Wandel von Bild und Stimmung mit dem Fortschritt (Tageszeit, Ort, Wetter, Farbe).
Prüfe das mit nachgebildeten Menschen (NICHT nur mit dem allwissenden Piloten): Sie sehen nur, was auf dem Bild ist,
reagieren 220–300 ms verzögert, streuen ±30–70 ms bzw. ein paar Millimeter und lesen Neues beim ersten Mal langsamer.
Drei Stufen (Neuling, geübt, Könner), je 30+ Läufe, nur im Rechenkern ohne Browser, Laufzeit unter einer Minute.
Und Gegenproben: nichts tun, wild drücken, Dauerhalten, in der Ecke sitzen – jede dumme Strategie muss früh scheitern oder
kaum Punkte bringen. Wenn Festhalten oder Hämmern reicht, ist das Spiel kaputt.

## Spielgefühl
Jede Eingabe wirkt im selben Bild. Bewegungen haben Gewicht (Beschleunigung, Nachschwingen, Stauchen und Strecken).
Treffer, Beinahe-Tod, Punkte und Tod haben Wucht: Teilchen, kurzes Rütteln (sparsam), Klang mit wechselnder Tonhöhe,
kurzes Einfrieren (≤ 80 ms, nur wo es die Eingabe nicht stört). Der Tod ist lesbar (man sieht, woran es lag), schnell und schön;
bis zur Tafel höchstens ~1,2 s. Neustart sofort. Beinahe-Treffer fair: Trefferflächen etwas kleiner als das Bild, bei Belohnungen etwas grösser.

## Aussehen
2D-Canvas (WebGL nur, wenn du es wirklich brauchst – siehe schwarm.js/duenneseis.js). Der Stil des Hauses: stimmungsvolle Nacht- und
Dämmerungsszenen, reiche Silhouetten, warmes Licht gegen kühle Tiefe, Parallaxe, Dunst, feine Details, eigener Charakter.
Schau dir zuerst `bilder/kaminfeger-hoch.webp`, `bilder/sturmauge-hoch.webp`, `bilder/kreidebahn-hoch.webp`,
`bilder/haengebruecke-quer.webp`, `bilder/fluglotse-hoch.webp`, `bilder/laternenanzuender-quer.webp` an – das ist die Messlatte, du
sollst sie erreichen oder übertreffen. Hochkant am Handy (390×844) UND quer am Rechner (1440×900) müssen beide komponiert aussehen,
nicht bloss gestreckt oder mit leeren Rändern. Figuren sauber gezeichnet und animiert, keine Strichmännchen, keine Emojis.
Das Entscheidende (Figur, Gefahren, Ziel) hebt sich auf einen Blick ab – auch mitten im Effekt.

**Arbeite in Schleifen:** Bildschirmfotos (Start, Mitte, spät, Tod; hoch und quer) mit dem Read-Werkzeug wirklich anschauen,
ehrlich mit der Messlatte vergleichen, drei Schwächen benennen, verbessern. Mindestens drei solche Runden am Aussehen und mindestens
zwei am Spielgefühl (Streifen aus Einzelbildern, `streifen()`), bevor du es für fertig erklärst.

**Flüssig:** Auf iPhone/iPad rastert Canvas 2D auf dem Prozessor. Deshalb: Hintergründe und alles Grossflächige einmal in eigene
Canvases vormalen und 1:1 auflegen; keine ganzflächigen Verläufe/Overlays je Bild, kein `filter`, kein `shadowBlur` je Bild, Licht als
vorgemaltes Bild je Farbe, Teilchen gedeckelt und wiederverwendet, keine Müllhalde im Takt (keine neuen Arrays/Objekte in heissen Schleifen).
Auflösung über `LernappGameShell` (`bildpunkte`) und Güte-Regler wie in den neueren Spielen (`gueteTakt`). Feste Rechenschritte, das Bild
dazwischen interpoliert. Messen: `ctx.getImageData(0,0,1,1)` nach dem Zeichnen erzwingt das Rastern; Ziel im Mittel ≤ 7 ms bei 390×844 dpr 3 und
≤ 12 ms bei 1440×900 dpr 2 auf diesem Rechner, keine Ausreisser über 25 ms beim Erscheinen von Neuem. Messungen kurz (< 60 s) und mit `schwer.sh --allein`.

## Technik – was jedes Spiel erfüllt
Lies zuerst (gezielt, nicht alles): README.md Abschnitte «Ein Spiel dazunehmen», «Die Klänge», «Gegner und Geister», «Die besten Läufe anschauen»;
und als Vorlage EIN neues Spiel, das deinem ähnlich ist, vollständig (Vorschlag steht in deinem Auftrag). Halte dich an dessen Aufbau
(Kopfkommentar, K-Konstanten, reiner Rechenkern `kern` ohne DOM, Zeichnen getrennt, `window.Lernapp<Name>` mit den Prüfhilfen `state, view, kern, K, halte,
autopilot, losGehts, takt, kursText`), damit Turnier, Wochencup, Multiplayer (live-spiel.js), Geister, Replay, Bestenliste, Neustart-Knopf und Ergebnistafel
von selbst gehen.
- Zufall nur aus `LernappZufall.fuer("<id>")`, `neu()` je Runde. Alles, was die Aufgabe entscheidet, hängt an Saat und Spielzeit, nie an der Bildrate.
  Was vom Spielen abhängt (Funken fürs Auge), nimmt `Math.random`.
- Aufzeichnung mit `geist.js`, beim Zuschauen (`zuschauenTakt`) rechnet das Spiel aus Saat + Eingabe Schritt für Schritt genau neu; `eingabe` in ANSEHBAR setzen.
  Beim Zuschauen lenkt der Finger nicht, Klänge kommen auch dort, der Tod ist zu sehen, dann die Tafel; ein zweites Mal ansehen geht auch.
- Eine Zahl, grösser ist besser. Tafel: Zahl, darunter die Rechnung (wenn aus mehreren Teilen), ein Satz, woran es endete, und Sekunden.
- Steuerung mit Finger, Maus UND Tasten; Mehrfinger wo nötig; `touch-action: none`; kein Markieren, kein Kontextmenü. Der Satz vor dem Start (`<praefix>-prompt`) erklärt die Regel
  in höchstens zwei kurzen Sätzen. Neulinge (< 3 Runden) bekommen im Spiel kurze, unaufdringliche Hinweise am Ort.
- `prefers-reduced-motion`: kein Rütteln. Unsichtbarer Tab: Pause wie in den anderen Spielen.
- Klang: nur vorhandene erzeugte Klänge aus klang.js (`SYNTH`, `SCHLEIFE`) mit eigenen Plätzen `<seite>.<name>` (nur a–z), dazu Tonhöhe/Lautstärke nach Spielgeschehen.
  8–14 Plätze, eine Kulisse. Brauchst du wirklich einen neuen Klang, sag es im Bericht, statt klang.js zu ändern.

## Gemeinsame Dateien – NIE von Hand ändern
highscore.js, klang.js, mini-games.js, netlify/functions/widget/spiele.mjs, scripts/pruefen.mjs, scripts/seiten-bauen.mjs, scripts/check-spiele.mjs, styles.css, README.md
und alle erzeugten HTML-Dateien trägt ein Skript ein. Du schreibst nur in `.bau/`:
- `.bau/reg.json`: {seite, id, titel, praefix, einheit, block, global, text, baut, tierKommentar, ansehbar, ansehbarKommentar, klangKommentar, klang:{"<seite>.<name>":{s:"…",schleife:true}}, kursText?}
  (`text`: Der Teil vor « – » wird og:description, inkl. «Titel: » 10–80 Zeichen; dann Szene und Regeln in 2–4 Sätzen, wie bei den anderen in seiten-bauen.mjs.)
- `.bau/style.css`: dein Block (Muster: «Laternenanzünder» in styles.css; die Listen -platz/-feld/-prompt macht das Skript)
- `.bau/pruefblock.mjs`: dein Prüfblock, beginnt mit `  // --- 4gNN. <Titel>: … ----` (zwei Leerzeichen Einrückung)
- `.bau/readme.md`: dein Abschnitt, beginnt mit `### <Titel> (Dezember 2026)` (50–110 Zeilen: Regel, Welt, Kurve mit Zahlen, Fairness, Bild, Aufzeichnung, Prüfung)
Dann im Arbeitsordner: `node $BP/registrieren.mjs <seite>` (holt die gemeinsamen Dateien frisch von origin/main und setzt alles ein; beliebig wiederholbar – nach jeder Änderung in `.bau/`).
Nur `firestore.rules` änderst du einmal mit dem **Edit-Werkzeug** (nie per Skript): nach `"lampLighter",` die Zeile `"<id>",`.
Eigene Dateien: `<seite>.js`, `scripts/vorfuehrung/<seite>.mjs`, `bilder/<seite>-{quer,hoch,klein}.webp` (aufnehmen mit
`$BP/schwer.sh node scripts/filme-aufnehmen.mjs --standbild <seite> --port <dein Port+100>`; das Bild soll den packendsten Moment zeigen – anschauen!).

## Browserläufe
- Immer über `$BP/seite.mjs` öffnen (`oeffne, ende, bildzeit, streifen` – Kommentar dort lesen). Es ersetzt cloud.js; eine Seite direkt zu öffnen
  schriebe in die ECHTE Datenbank. Das ist verboten.
- Jeden Browserlauf mit `$BP/schwer.sh …` starten (Warteschlange, 4 Kerne für alle). Eigene Skripte unter `.bau/` ablegen. Vieles geht ganz ohne Browser: den Rechenkern in node laufen lassen.
- Halte einzelne Läufe kurz (rund eine Minute); teile Langes in unabhängige Teile. Im Spiel vorspulen mit `takt()` statt in Echtzeit warten.
- Nur eigene Prozesse beenden (nach PID), nie `pkill node/chrome`.
- Prüfen am Schluss: `PORT=<dein Port> $BP/schwer.sh node $BP/teillauf.mjs 4gNN 4g2` (eigener Block + «derselbe Lauf»), `node scripts/pruefen.mjs`, `node scripts/seiten-bauen.mjs --pruefen`.
  Der eigene Prüfblock: Pilot kommt in festen Welten weit, dieselbe Saat = derselbe Lauf, nichts tun scheitert, Kurve, Neues an fester Stelle, Steuerung mit Finger/Maus/Tasten,
  Tafel mit Rechnung, Aufzeichnung und zweimal Zuschauen identisch, keine Klassen ohne Regel. Vorlage: Block 4g86. Mit Abstand zu Schwellen prüfen (nichts, was unter Last wackelt).

## Ablauf und Abgabe
1. Kern + Steuerung + grobes Bild zuerst; früh prüfen, ob das Prinzip Spass machen kann. Stimmt etwas am Entwurf im Auftrag nicht, verbessere ihn – der Auftrag
   beschreibt die Idee, nicht jede Zahl. Die Kernidee und die Steuerung bleiben.
2. Schwierigkeit, Abwechslung, Bild, Klang, Politur. 3. Eintragen, Prüfblock, Vorführung, Standbilder, README.
- **Sichere oft:** mindestens alle 20–30 Minuten `git add -A && git commit -qm "WIP <Titel>: …"` im eigenen Worktree. NIE pushen, keine anderen Branches, keine PRs – das macht die Hauptsitzung.
- Schlusscommit «Neues Spiel: <Titel> – …» mit kurzer Beschreibung und am Ende genau:
  ```
  Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01Tf8qq9KQib3LzAuUMoWiLf
  ```
  Sonst nirgends im Repo ein Modellname.
- Bündle Schritte (mehrere Befehle je Aufruf, grosse Dateien in wenigen Schreibvorgängen), du hast ein Schrittlimit. Lies grosse Dateien gezielt.
- Schreib kurz nach jedem grösseren Schritt eine Zeile nach `$BP/stand/<seite>.md` (was steht, was fehlt) – falls die Sitzung unterbrochen wird.
- Schlussbericht (dein letzter Text, höchstens 25 Zeilen): Regel und Steuerung in zwei Sätzen, Elemente mit Zeitpunkt, simulierte Zeiten/Punkte je Stufe, Bildzeiten hoch/quer,
  was die Prüfungen sagen (wörtlich, auch Fehlschläge), was du für schwach oder unsicher hältst. Ehrlich, ohne Werbung.
