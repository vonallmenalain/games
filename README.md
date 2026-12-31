# arcade

Die Spiele aus [Gripszug](https://kids.alae.app) einzeln, für alle, ohne Konto.

Ein Link, ein Spiel, eine Bestenliste, auf der alle stehen:

    https://games.alae.app/turmbau

Gedacht zum Weitergeben. Wer den Link öffnet, spielt sofort: keine Anmeldung,
keine Schranke, kein Zug, der wächst. Nur die Frage, wer die höchste Zahl
schafft. Unter `/` stehen alle Spiele nebeneinander, dazu die Hall of Fame –
und eine Gesamtwertung über alle Spiele, in der mehr Spiele niemandem einen
Vorteil verschaffen.

Und ab und zu ein Turnier: eine eigene Rangliste mit Anfang und Ende, für
alle auf der Startseite oder nur für die, denen man den Link schickt.

    https://games.alae.app/turnier?t=herbstcup-k3m9x2p7

Oder, wenn der Admin den Link selbst gewählt hat, kurz:

    https://games.alae.app/hotdog

## Wie das hier gebaut ist

Kein Build-Werkzeug, kein Framework, keine Abhängigkeiten im Browser ausser
dem Firebase-SDK. Die Site sind die Dateien im Wurzelverzeichnis; Netlify
kopiert sie nach `dist/` (`netlify/build.mjs`) und veröffentlicht das.

    index.html            die Startseite «arcade»: alle Spiele als Bilder,
                          ihre Bestenlisten
    turmbau.html …        dreiundvierzig Spielseiten, erzeugt
    turnier.html          die Turnierseite, erzeugt
    live.html             der Multiplayer, erzeugt
    viererreihe.html      Viererreihe, erzeugt
    tictactoe.html        Tic Tac Toe, erzeugt
    schiffe.html          Schiffe versenken, erzeugt
    kaesekaestchen.html   Käsekästchen, erzeugt
    muehle.html           Mühle, erzeugt
    schach.html           Schach, erzeugt
    paare.html            Paare finden, erzeugt
    farbcode.html         Farbcode knacken, erzeugt
    blitzpaar.html        Blitzpaar, erzeugt
    schatzkarte.html      Schatzkarte & Kompass, erzeugt
    malen.html            Malen und Raten, erzeugt
    wackelturm.html       Wackelturm zu zweit, erzeugt
    zwillinge.html        Zwillings-Labyrinth, erzeugt
    bohnen.html           Bohnen säen, erzeugt
    wolf.html             Wolf und Schafe, erzeugt
    ratetier.html         Rate-Tier, erzeugt
    brueckenschlag.html   Brückenschlag, erzeugt
    kippen.html           Steine kippen, erzeugt
    rechnen.html          Rechenduell, erzeugt
    leiter.html           Leiterspiel, erzeugt
    baumeister.html       Baumeister, erzeugt
    echo.html             Echo-Duett, erzeugt
    kanu.html             Kanu zu zweit, erzeugt
    weichensteller.html   Weichensteller, erzeugt
    raumschiff.html       Raumschiff-Crew, erzeugt
    garten.html           Gemüsegarten, erzeugt
    einhorninsel.html     Einhorninsel, erzeugt
    himmelszauber.html    Himmelmagie, ein eigenes Spiel, erzeugt
    reitplatzferien.html  Reitplatzferien, ein eigenes Spiel, erzeugt
    admin.html            der Adminbereich, erzeugt
    app.webmanifest       erzeugt
    service-worker.js     erzeugt

    mini-games.js         die Liste der Spiele, die Knöpfe, die Bestenliste,
                          die Bühne der Start- und der Turnierseite, das
                          Regal mit allen Spielen, die Auswertung der
                          Startseite
    bilder/               die Bilder der Startseite: echte Runden, im richtigen
                          Moment aufgenommen (quer, hoch, klein)
    filme/                die Filme von früher (ausgeschaltet, mini-games.js,
                          FILME)
    cloud.js              Firestore: miniScores lesen, schreiben, umbenennen,
                          miniUmzuege (wohin eine zusammengeführte Kennung zog) –
                          miniRunden, jede Runde mit ihrer Uhrzeit (nur für
                          den Admin), miniGeister, die Aufzeichnungen der
                          Läufe, miniLaeufe, jede Runde mit Aufzeichnung (für
                          die Anti-Cheat-Analyse), und miniTurniere mit ihren
                          Einträgen.
    turnier.js            der Turniermodus: die Turnierseite, der Hinweis auf
                          der Startseite, die Sperre vor dem Spiel, der Versuch,
                          das Ergebnis, die Gesamtwertung – und der
                          Wochencup: die Woche, die Startseite mit ihm
    admin.js              anmelden, aufräumen, Turniere ausrichten. Der
                          einzige Ort mit Anmeldung; die Spielseiten laden
                          firebase-auth gar nicht erst.
    live.js               der Multiplayer: Sichtbarkeit, Lobby, Leitung, Runden,
                          Wertung, Podest – über die Realtime Database
    zwei.js               der Rahmen der Spiele zu zweit: Menü, Computer als
                          Gegner, Duell, Warteraum, Code, im Turnier «Mit
                          Lena spielen», Bilanz, Töne
    vier.js               der Rahmen der Spiele zu viert an zwei Tablets:
                          Plätze, Karte, Runde, Ergebnis, die Leitung
    vier-kern.js          dasselbe ohne Bild: der Ablauf als Züge, Packen,
                          Zufall aus der Saat, die Simulation
    vier-werk.js          ihre Werkzeuge: Tiere, Finger, Funken, Klang, Stimme
    vier.css              das Aussehen des Rahmens
    vierhufe*.js, zauberkueche*.js, einhornsalon*.js, schwungtuch*.js,
    doppelschloss*.js     die fünf Spiele: <seite>-logik.js ohne Bild,
                          <seite>.js Bild und Finger, <seite>.css
    vorlesen.js           Vorlesen auf Wunsch: ein Lautsprecher neben den
                          Texten der Spiele zu zweit (Sprachausgabe des
                          Geräts, Deutsch)
    viererreihe.js        Viererreihe: das Brett mit den fallenden Steinen
    viererreihe-ki.js     das Brett von Viererreihe und der Computer, ohne Bild
    tictactoe.js          Tic Tac Toe: neun Felder, Regeln und Computer
    schiffe.js            Schiffe versenken: zwei Meere, die versteckte
                          Flotte, Regeln und Computer
    kaesekaestchen.js     Käsekästchen: Punkte, Striche, Kästchen, Regeln
                          und Computer
    muehle.js             Mühle: das Brett, setzen, ziehen, springen,
                          nehmen, Regeln und Computer
    schach.js             Schach: Brett, alle Regeln, Computer
    paare.js              Paare finden: Karten, Regeln, ein Computer, der
                          sich erinnert (oder vergisst)
    farbcode.js           Farbcode knacken: Tafeln, der versteckte Code,
                          Regeln und Computer
    blitzpaar.js          Blitzpaar: Runden, wer zuerst tippt, ein Computer
                          mit Reaktionszeit
    schatzkarte.js        Schatzkarte & Kompass: die Insel, Karte und
                          Kompass, ein Computer als Partner
    malen.js              Malen und Raten: das Blatt, die Striche live, die
                          Bilder des Computers
    wackelturm.js         Wackelturm zu zweit: Himmel, Klötze, wann der Turm
                          kippt, ein Computer als Partner
    zwillinge.js          Zwillings-Labyrinth: vier Labyrinthe, Türen und
                          Platten, ein Computer als Zwilling
    bohnen.js             Bohnen säen: Mulden, Töpfe, säen Bohne für Bohne,
                          ein Computer in vier Stufen
    wolf.js               Wolf und Schafe: die Wiese, Rollen im Wechsel,
                          ein Computer als Schafe und als Wolf
    ratetier.js           Rate-Tier: 16 Tiere, acht Fragen mit Bild, die
                          geheimen Tiere aus der Saat, ein Computer
    brueckenschlag.js     Brückenschlag: Sechsecke, Ketten von Rand zu Rand,
                          ein Computer, der in Gedanken zu Ende spielt
    kippen.js             Steine kippen: einklemmen und kippen, aussetzen,
                          ein Computer, der den Wert der Ecken kennt
    rechnen.js            Rechenduell: Aufgaben in fünf Stufen, jede auf
                          ihrer, das Seil, ein Computer, der mitrechnet
    leiter.js             Leiterspiel: drei Bretter, zwei Würfel zur Wahl,
                          Leitern und Rutschen, ein Computer
    baumeister.js         Baumeister: Pläne aus der Saat, merken, fragen,
                          antworten, setzen, ein Computer als Partner
    echo.js               Echo-Duett: vier Klangfelder, die Melodie wächst,
                          drei Herzen, ein Computer als Partner
    echtzeit.js           der Baustein für Spiele zu zweit in Echtzeit:
                          «Los!», Aktionen mit Tick, das Ende als Zug, Uhr
    kanu.js               Kanu zu zweit: der Fluss, zwei Paddel, die
                          Simulation in Ticks, ein Computer als Partner
    weichensteller.js     Weichensteller: Loks, drei Weichen, vier Bahnhöfe,
                          die Simulation in Ticks, ein Computer als Partner
    raumschiff.js         Raumschiff-Crew: drei Bahnen, Asteroiden, Schild,
                          die Simulation in Ticks, ein Computer als Partner
    garten.js             Gemüsegarten: neun Beete, Tag und Nacht, Wetter,
                          Schnecken, ein Computer als Partner
    himmelszauber.js      Himmelmagie: Auswahl, Magien, Stall, Spielstand
    himmelszauber-flug.js  der Flug: Stufen, Hindernisse, die 15 Zauber
    himmelszauber-bild.js  seine Bilder und Farben, Stimme, Musik, Klänge
    reitplatzferien.js    Reitplatzferien: das Buch, die Knöpfe, die Steuerung,
                          die Malstube, der Spielstand
    reitplatz-spiel.js    seine Welt: Figuren bewegen, Magie, Sprünge, Gegner
    reitplatz-abenteuer.js  die Geschichte, die Ereignisse, das Rennen, die
                          Tunnel-Länder
    reitplatz-weite.js    die weite Welt: Räuber, Kreuzchen, Blitze, Nacht,
                          Lehrerinnen, Töggel, Düsterland
    reitplatz-stuben.js   die Stuben: Zimmer, Bäckerei, Feenhaus …
    reitplatz-haus.js     die neuen Häuser: der grosse Stall, Basteln, Kochen,
                          Bank, Feenpalast, böse Häuser, Thronsaal
    reitplatz-land.js     die Länder: Hof, Grummoria, Wolken, Eis, Grau, Düster
    reitplatz-figuren.js  Einhörner, Mädchen, Tiere und Gegner aus Teilen
    reitplatz-bild.js     die Zeichenfläche (WebGL): Papier, Schatten, Licht
    reitplatz-klang.js    Stimme, Musik und Klänge
    reitplatz-atlas.js    wo welches Teil auf den Bögen liegt
    einhorninsel.js       Einhorninsel: der Rahmen, der Spielstand, das
                          Vorlesen, Magien verteilen, die Insel, Geschichte
    einhorninsel-logik.js  die Regeln der Partie und der Knobel-Orte, ohne Bild
    einhorninsel-geheim.js  Klanggrotte, Zauberbäckerei, Spiegelpalast: die
                          Regeln, ohne Bild
    einhorninsel-karten.js  die Insel und die Karten der freien Welten, als Text
    einhorninsel-karten2.js  die Geheime Insel und ihre freien Welten
    einhorninsel-welt.js  die freie Welt: laufen, zaubern, Murrlinge, Tore,
                          ohne Bild
    einhorninsel-buehne.js  wie sie aussieht, die Steuerung, der Abgleich
                          zwischen zwei Geräten
    einhorninsel-szenen.js  die Knobel-Orte: Klinik, Tal, Flug, Schloss
    einhorninsel-szenen2.js  Klanggrotte, Zauberbäckerei, Spiegelpalast
    einhorninsel-ritt.js  der Reitplatz: ein Parcours in Echtzeit
    einhorninsel-fahrt.js  Lorenfahrt, Schatzsee, Drachenflug und der Weg über
                          den Regenbogen, in Echtzeit
    einhorninsel-stall.js  Stall, Sattlerei und die Karte der Insel
    einhorninsel-bild.js  ihre Bilder, die Stimme, Musik und Klänge
    einhorninsel-texte.js  alles, was gesprochen wird
    live-spiel.js         ein Spiel als Runde eines Multiplayers: Countdown,
                          gemeinsamer Start, Punkte melden, Zeitende
    game-shell.js         die gemeinsame Bühne: Leiste, Zeitbalken,
                          Spielfläche, Ergebnis – und wie fein eine
                          Leinwand gemalt wird (bildpunkte)
    geist.js              die Gegner: Platz 1 und die eigene Bestmarke als
                          Schalter über der Spielfläche, mitlaufend oder als
                          Zielmarke, dazu die Aufzeichnung der eigenen Runde
    game-cloud.js         der Spielstand während einer Runde. Er überlebt die
                          Seite nicht, und das ist Absicht.
    zufall.js             der Zufall. Ohne Turnier in der Adresse würfelt
                          jede Runde ihre eigene Saat; mit einem bekommt
                          jeder im selben Versuch denselben Lauf.
    kids.js               Ton, Konfetti – und der Ton-Knopf oben rechts:
                          ein Tipp öffnet den Regler mit Lautstärke und
                          Stumm (gilt für alles, auch klang.js)
    vollbild.js           der Knopf fürs Vollbild und der Rahmen, in dem es
                          über Seitenwechsel bestehen bleibt
    train-art.js          die Lok und die zwei Handgriffe, mit denen hier
                          jede Zeichnung entsteht (el, shade)
    train-scenes.js       die Landschaften der App. Geladen, aber nicht mehr
                          aufgebaut: Die Spiele stehen im Vollbild.
    highscore.js          welches Spiel wie heisst und wozu es gehört
    styles.css            das Aussehen
    pwa.js                Service Worker anmelden, Installation anbieten

    firestore.rules       die Regeln der Datenbank. Sie fahren von selbst
                          nach Firebase, sobald sie auf main stehen.
    database.rules.json   die Regeln der Realtime Database (Multiplayer),
                          auf demselben Weg

    scripts/seiten-bauen.mjs   baut die erzeugten Dateien aus einer Tabelle
    scripts/pruefen.mjs        hält alles zusammen, ohne Browser
    scripts/check-spiele.mjs   spielt jedes Spiel einmal durch, im Browser
    scripts/check-live.mjs     spielt einen Multiplayer mit vier Geräten durch
    scripts/filme-aufnehmen.mjs  nimmt die Bilder (und Filme) der Startseite auf – wie sich
                               jedes Spiel dabei selbst spielt, steht in
                               scripts/vorfuehrung/<seite>.mjs
    scripts/check-viererreihe.mjs  spielt Viererreihe im Browser: gegen den
                               Computer und ein Duell mit drei Geräten
    scripts/check-zwei.mjs     spielt jedes andere Spiel zu zweit im Browser:
                               Computer, Duell, Startseite, Turnier
    scripts/check-einhorninsel.mjs  spielt die Einhorninsel zu zweit durch,
                               mit echten Klicks
    scripts/check-vier.mjs     spielt jedes Spiel zu viert auf zwei Tablets:
                               Rahmen, Neuladen, ein Tablet fehlt, Grössen
    scripts/check-<seite>.mjs  je Spiel zu viert: seine Gesten, mit echten
                               Fingern auf beiden Tablets zugleich
    scripts/vier-geraete.mjs   die zwei Tablets und ihre Finger, für beide
    scripts/vier-probe.mjs     vier Robis spielen jede Etappe ohne Bild
    scripts/vier-stimme.mjs    nimmt die Sätze der Spiele zu viert auf
    scripts/einhorninsel-loesung.mjs  kennt zu jeder Lage der Einhorninsel den
                               nächsten guten Zug (für die Prüfungen)
    scripts/einhorninsel-automat.mjs  läuft mit zwei Einhörnern durch jede
                               Karte der freien Welt
    scripts/himmelszauber-stimme.mjs  nimmt die Sätze von Himmelmagie auf
    scripts/reitplatz-stimme.mjs  nimmt die Sätze von Reitplatzferien auf
    scripts/einhorninsel-stimme.mjs  nimmt ihre Sätze auf (nur neue und
                               geänderte)
    scripts/check-zuschauen.mjs  schaut den anderen zu, in jedem Spiel, in dem
                               man ausscheidet, und vergleicht die Bilder
    scripts/test-rules.mjs     spielt die Regeln im Emulator durch
    scripts/anti-cheat.mjs     die Anti-Cheat-Analyse, für Claude Code: liest die
                               Läufe, entwirft den Bericht, schickt ihn ab
    scripts/anti-cheat-schreiben.mjs  legt den Bericht in die Datenbank und
                               löscht Läufe (im Workflow anti-cheat.yml)
    scripts/icons-bauen.mjs    rendert das Zeichen der App aus icons/icon.svg
                               (die zwei alae-Winkel als 8-Bit-Figur) und
                               icons/favicon.svg in alle Grössen, dazu das
                               Bild zu geteilten Links (icons/vorschau.svg →
                               vorschau.jpg): npm run icons

## Ein Spiel dazunehmen

1. `<spiel>.js` schreiben – oder aus dem Repository der App herüberkopieren,
   dazu seinen Abschnitt aus deren `styles.css`. Die Spiele hängen nur an
   `LernappGameShell`, `LernappGameCloud`, `LernappKids`, `LernappTrainArt`,
   `LernappZufall` und `LernappHighscore`; alles davon gibt es hier.
2. Eine Zeile in `SPIELE` in `scripts/seiten-bauen.mjs`, eine in
   `mini-games.js` und eine in `highscore.js` (Titel, Bereich, Einheit).
   Dazu in `mini-games.js` unter `SEIT` der Tag, an dem es dazukommt – zwei
   Wochen lang steht es dann im Regal der Startseite unter «Neu».
3. `npm run bauen && npm run pruefen`

Ein Spiel, das würfelt, nimmt seine Zahlen aus `LernappZufall.fuer(<spiel>)`
statt aus `Math.random` – und ruft `neu()` zu Beginn jeder Runde. Ohne Turnier
in der Adresse würfelt `neu()` eine frische Saat (aus `Math.random`), so
zufällig wie vorher, aber aufschreibbar: Die Aufzeichnung eines Laufs trägt
sie (`geist.js`), und wer ihn anschaut, baut mit `halte(saat)` dieselbe Welt
wieder auf. Mit Turnier spielen alle denselben Lauf: den ersten Versuch alle
gleich, den zweiten auch – aber einen anderen als den ersten. `npm run
pruefen` besteht darauf. Auch wer mitten in der Runde neu anfängt, hat einen
Versuch gebraucht und bekommt den nächsten Lauf: Dieselbe Seite gibt keine
Runde zweimal aus (`turnier.js`, `stelleZufall`). Bis Dezember 2026 kam im
Wochencup ab dem zweiten Neustart immer wieder dasselbe Level.

Nur was die Aufgabe entscheidet, kommt aus dem Turnier-Zufall. Was davon
abhängt, wie jemand spielt – Funken beim perfekten Treffer, der
Schwanzschlag eines Fisches –, bleibt bei `Math.random`. Sonst zöge der
bessere Spieler mehr Zahlen, und ab seinem ersten Funken liefe sein Lauf
anders als der aller anderen.

**Wichtig:** Welche Spiele in die Bestenliste schreiben dürfen, steht auch in
`firestore.rules` (Funktion `miniSpiele`) – ein neues Spiel braucht dort
seinen Namen, sonst weist die Datenbank jeden Eintrag ab. `npm run pruefen`
hält die beiden Listen zusammen, und der Merge nach `main` bringt die Regeln
nach Firebase. Die Namen stehen dort als Text mit Kommas, nicht als Liste:
Firestore rechnet je Zugriff höchstens 1000 Ausdrücke, und in einer Liste zählt
jeder Eintrag – mit 110 Spielen ging im Turnier kein neuer Name mehr.

Geeignet ist ein Spiel, das genau eine Zahl liefert, bei der grösser besser
ist. Spiele mit Sternen je Level taugen nicht: Am Ende hätten alle drei, und
die Liste sagte nichts mehr.

Und es soll von selbst zu einem Ende kommen: eine feste Uhr wie bei Blätter im
Strom, eine feste Zahl Runden wie bei Wo hält der Zug? oder wenigstens ein
Deckel wie beim Heizer. Eine Runde, die eine Viertelstunde dauern kann, ist
keine Runde mehr, die man jemandem schickt.

### Die Spiele vom Oktober 2026

Kurze Runden, schnell schwerer, viel Können: Jedes würfelt seine Welt aus
`zufall.js` (im Turnier für alle dieselbe), und in jedem beweist ein
Autopilot in `npm run pruefen:browser` (Abschnitte 4g18–4g24), dass die Welt
schaffbar ist. Am 28. Oktober ersetzte das Turmspringen das Skispringen
(dessen Bestenliste `skiJump` bleibt in der Datenbank liegen, die Regeln
nehmen keine neuen Einträge mehr an), und der Freitaucher kam dazu. Die Schrauben für die Schwierigkeit stehen als Konstanten oben
in der jeweiligen Datei.

**Jongleur** (`jongleur.js`, `juggler`) – In der Zirkusmanege jongliert ein
Jongleur im Scheinwerferlicht. Ein Tipp links wirft mit der linken Hand,
rechts mit der rechten. Jeder Ball fliegt in die andere Hand, und keine Hand
darf zwei halten. Wer gleich nach dem Fang wirft, wirft perfekt: Der Ball
zieht eine goldene Spur und rückt in den gleichmässigen Takt. Länger halten
wirft höher und schafft Platz. Alle zehn Fänge wirft ein Clown mit
Trommelwirbel ein weiteres Ding ein, später auch Keulen, Fackeln, schwere
Kugeln und einen Apfel, und die Bälle fliegen immer schneller. Gezählt werden
die Fänge. Die besten Runden lassen sich Zug um Zug anschauen.

**Turmspringen** (`turmspringen.js`, `highDive`) – Ein Sprungturm aus Stahl
in einem Bergsee, die Alpen dahinter, auf den Booten das Publikum. Acht
Sprünge, jeder von einer anderen Höhe – gewürfelt aus einem Band, das mit
jedem Sprung steigt, von 8–11 m bis 24–27 m (`BAENDER`). Den Absprung macht
der Springer selbst. In der Luft gibt es eine Regel: Halten heisst Päckchen,
er dreht; Loslassen heisst strecken, die Drehung hört auf (aus vollem
Päckchen dreht er beim Öffnen noch ein gutes Dutzend Grad nach). Ins Wasser
geht es senkrecht, Kopf oder Füsse voran, und gestreckt. Jede halbe
Drehung ist ein Punkt; fast genau senkrecht und ganz gestreckt ist
«perfekt» und zählt doppelt, mehrere perfekte in Folge dreifach und
vierfach. Ein Bauch- oder Rückenklatscher oder eine Arschbombe beendet die
Runde, sonst endet sie nach dem achten Sprung. Mehr Drehung bringt mehr,
lässt aber weniger Zeit zum Öffnen – ganz oben passen gut zweieinhalb
Saltos hinein. Dazu wird es Abend und unter Flutlicht Nacht. Im ersten
Sprung sagt das Spiel, wann halten und wann loslassen. (Umgebaut im
November 2026, siehe unten.)

Das Bild dazu (seit dem 12. November 2026, die Rechnung ist dieselbe): Es
springen abwechselnd eine Frau und ein Mann, Sprung um Sprung (`FIGUREN`) –
Körper mit Gelenken, von der Seite gezeichnet (`maleFigur`), eine Haltung ist
ein Satz Winkel (`POSEN`). Auf dem Brett wird von den Füssen her gerechnet
(`bodenPose`, `zweiGlieder`): Der Anlauf ist ein Gang, bei dem kein Fuss
rutscht (`GANG`), an der Kante geht es in die Knie, die Arme holen aus und
schwingen hoch. In der Luft mischt sich die Haltung aus Päckchen und
gestreckt (`flugPose`), im Wasser gleitet die Figur hinunter, schwimmt hoch
und tritt Wasser (`schwimmPose`). Weil sie grösser gezeichnet ist, als sie
gerechnet wird, liegt das Brett im Bild etwas tiefer und endet dort, wo ihre
Zehen stehen (`deckHoehe`, `kanteVorn`). Beim Eintauchen schiesst Wasser
hoch (`platsch`, `spritzer`): eine Krone aus Strahlen, die sich lösen und in
Tropfen zerfallen, Schaum und Ringe auf dem See, ein Wellenberg, der davon
läuft, und unter Wasser eine Schleppe aus Blasen – klein bei einem sauberen
Sprung, breit beim Klatscher, mit einer Säule bei der Arschbombe.

**Fallschirm** (`fallschirm.js`, `skyDive`) – Sprung um Sprung aus dem
Flugzeug über einem Tal mit See, Fluss, Dorf und Wäldern, von oben gesehen.
Ein Tipp zieht den Schirm, so spät wie möglich, ein Tipp fängt die Landung
ab. (Umgebaut Ende November 2026, siehe «Fallschirm: zwei Momente» unten;
vorher wurde im freien Fall gelenkt, an Hindernissen vorbei und unter dem
Schirm auf Ringe.)

**Holzfäller** (`holzfaeller.js`, `lumberCut`) – Holzfäller-Show auf einer
Waldlichtung zur goldenen Stunde. Baumstämme fliegen in hohem Bogen ins Bild
und drehen sich. Ein gerader Wisch quer durch einen Stamm schneidet ihn – je
näher am roten Strich, desto mehr Punkte: «Perfekt» gibt 10, perfekte
Schnitte in Folge vervielfachen die Punkte bis ×5, Goldstämme zählen doppelt.
Die zwei Hälften fliegen mit Sägemehl und Spänen auseinander und zeigen ihre
Jahresringe. Drei Äxte: Ein Stamm, der ungeschnitten fällt, ein Schnitt weit
neben dem Strich, durch einen Ast oder durch einen Nagelstamm kostet je eine.
Welle um Welle fliegen die Stämme schneller, drehen stärker und kommen zu
zweit bis zu viert, manche tragen zwei Striche. Jeder Schnitt ist ein Zug,
der sich in der Hall of Fame und im Multiplayer genau nachspielen lässt.

**Fledermaus** (`fledermaus.js`, `batEcho`) – Eine Fledermaus fliegt durch
eine stockdunkle Höhle, die immer schneller nach rechts weiterzieht. Rechts
tippen ist ein Flügelschlag, links tippen ein Ruf: Ein Ring aus Schall läuft
durch die Höhle, die Kanten von Fels und Tropfsteinen glühen cyan und violett
auf und verblassen wieder – den Weg voraus muss man sich merken. Rufe gibt es
drei zu Beginn, und sie laden nicht von selbst nach: Neue bringen nur die
gelben Glühwürmchen (je einen); wer keinen mehr hat, fliegt blind. Später
kommen Spinnen am Faden, Tropfsteine, die sich lösen, und Gabeln mit einer
Sackgasse. Gezählt werden die Meter. Jeder Abschnitt hat einen freien
Korridor, den der Autopilot in der Prüfung bis 2000 m abfliegt.

**Zeitlupen-Ninja** (`ninja.js`, `timeNinja`) – Ein nächtlicher Dojo-Hof,
von oben gesehen, Raum über Raum. Die Zeit läuft nur, wenn der Ninja läuft:
Wer stillsteht, sieht Pfeile, Wurfsterne und Kirschblüten fast reglos in der
Luft hängen – wer rennt, sieht die Welt in normalem Tempo. Gesteuert wird
mit Finger oder Maus, irgendwo im Bild: Ziehen gibt die Richtung, Halten
läuft weiter, jede neue Zugrichtung lenkt ihn genau dorthin (es zählt, wohin
der Finger zuletzt gezogen hat, nicht, wo er aufgesetzt wurde), erst
Loslassen hält ihn an; am Rechner auch mit Pfeiltasten/WASD. Der Weg führt
an Bogenschützen, Klingen, Fallen und den Lichtkegeln der Wächter vorbei zum
Tor. Jeder Raum gibt 10 Punkte, jede Schriftrolle «+3
Punkte», und der **Tempo-Bonus** oben links zeigt gross, was ein Raum in
echter Zeit noch dazugibt: +10 bis 4 s, +6 bis 7 s, +3 bis 12 s, mit einem
Balken, der abläuft – Stehenbleiben kostet keine Punkte, nur diesen Bonus.
Am Tor steht nur der Tempo-Bonus («Tempo-Bonus +6»), auch beim Zuschauen;
die 10 Punkte des Raums zählen still mit. Der erste Treffer beendet die Runde. Die Räume werden immer dichter, und
beim Zuschauen stehen Pfeile und Klingen genau dort, wo sie damals waren.

**Freitaucher** (`freitaucher.js`, `freeDive`) – Ein Atemzug, so tief man
sich traut: fünf Tauchgänge an fünf Plätzen (Bucht, Riffkante, Quallenfeld,
Muränenriff, Nachttauchgang), jeder tiefer, von 21 bis 42 m. Halten heisst
schwimmen – Flossenschlag um Flossenschlag dorthin, wo der Finger liegt (am
Rechner mit den Pfeiltasten) –, Loslassen gleiten. Wie beim echten
Freitauchen trägt das Wasser oben, in 11 m schwebt der Taucher, darunter
sinkt er von selbst, immer schneller: Hinunter ist leicht, hinauf teuer.
Jeder Schlag kostet Luft, gleiten fast keine; der Luftring um den Taucher
läuft leer, und sein weisser Strich sagt, wie viel der Weg nach oben kostet.
Auf dem Grund liegen Muscheln mit Perlen – je tiefer, desto wertvoller (1,
2, 3, 5, 8) –, sie zählen erst, wenn sie oben sind. Strömung zieht quer,
Quallen stechen (Luft weg, kurz kein Schlag), Muränen reissen die beste
Perle aus dem Netz, nachts leuchten nur Perlen und Quallen. Geht die Luft
aus, ist es ein Blackout: Das Netz ist weg und die Runde vorbei. Wer zu
lange an der Oberfläche liegt, lässt den Platz aus. Gezählt werden die
Perlen.

### Drei Umbauten (November 2026): zurück zu einer Regel

Die Spiele, die am meisten Freude machen (Tier 1: Turmbau, Brückenbauer,
Lianenschwung, Tunnelflug, Drift-Rennen …), haben eines gemeinsam: eine
Regel, die in einen Satz passt, das Können im *Wann* und *Wie viel*, der
erste Fehler beendet die Runde, und über dem Überleben liegt eine
«Perfekt»-Schicht. Drei Spiele wurden daraufhin umgebaut. Ihre Bestenlisten
zählen nach den alten Regeln – der Admin leert sie beim Veröffentlichen
(«Bestenliste leeren»); die Aufzeichnungen tragen eine neue Fassung, alte
Läufe werden nicht mehr abgespielt.

**Turmspringen** (`highDive`, Fassung `t2`) – Vorher sieben Regeln: Ring an
der Kante, ein Drall, der nie aufhört, Böen, Kompass, Pflicht je Höhe, drei
Richter. Jetzt: Halten dreht, Loslassen hält die Drehung an, senkrecht
hinein; acht Sprünge von gewürfelten Höhen, halbe Drehungen als Punkte,
perfekt ×2 bis ×4 (oben beschrieben). Die Schrauben: `W_PAECK`, `OEFFNEN`,
`PERFEKT`, `KLATSCH`, `KETTE_MAX`, `BAENDER`. Prüfung 4g19: Ein Autopilot
springt jede Welt perfekt durch, ein gieriger kommt nicht durch.

**Seiltänzer** (`ropeWalk`, Fassung `t2`) – Vorher kippte er von allein
wie ein Stab auf der Fingerspitze, und Halten (rechts) und Loslassen (links)
wirkten immer: dauerndes Ausgleichen ohne lesbaren Moment. Jetzt zwei
Knöpfe wie im Slalom: links halten lehnt nach links, rechts nach rechts,
ohne Finger richtet er sich auf (`AUFRICHT`). Das Spiel sind die Böen, die
man kommen sieht: Jede wirft um, wer nicht gegenhält, und wer zu lange
hält, kippt nach der anderen Seite (`STANGE` ist stärker als das
Aufrichten). Ab 120 m folgen Doppelböen, erst von der einen, dann gleich von
der anderen Seite. Gezählt werden weiter die Meter. (Bis Dezember 2026 hiess
eine Böe, durch die er kaum schief kam, «pariert», mehrere in Folge zählten
oben neben den Metern hoch, und wer beinahe fiel, las «knapp!» mit einem
Hauch Zeitlupe – an den Metern änderte beides nichts, darum ist es weg.)
Prüfung 4g12: Ein genauer Autopilot geht bis 1500 m, einer, der eine
Viertelsekunde zu spät reagiert, fällt lange vorher; ohne Eingabe wirft die
erste Böe.

Seit dem 12. November 2026 (Fassung `t4`) kommt mehr als Wind, und es wird
früh ernst. Die Steuerung ist dieselbe; neu sind die **Störungen**
(`neuesEreignis`): Böen; ein **Vogel, der auf einem Ende der Stange
landet** (`VOGEL_LAST`) – solange er sitzt, zieht er diese Seite hinunter,
und wenn er auffliegt, ist das Gewicht auf einmal weg; ab 55 m manchmal zwei,
links und rechts, und wer zuerst kam, fliegt zuerst (`PAAR_AB`); ein
**Vogel, der ihn rammt** (`RAMME_STOSS`) – ein Ruck zur anderen Seite, Federn
fliegen, und durch kommt nur, wer sich vorher hineinlehnt. Man sieht jede kommen: Blätter und Pfeile vor der Böe, den
Vogel im Anflug (dazu ein Flattern), den Rammvogel mit Strichen dahinter.
Eine Welle, die das Seil entlanglief (Fassung `t3`), gibt es nicht mehr –
die Läufe mit ihr zählen bei Geist und Zuschauen nicht mehr mit. Die Vögel sind je Landschaft andere: Dohlen in der Schlucht,
Tauben in der Stadt, Möwen bei den Gipfeln. Die erste Böe kommt nach gut
zwei Sekunden (`STOER_AB`), der erste Vogel nach gut fünf (`VOGEL_AB`),
danach folgt eine Störung dicht auf die andere (`ABSTAND`, in Sekunden), die
Schwere wächst über rund 90 m statt 300 m (`SCHWER_WEG`), und Doppelböen
kommen ab 45 m statt ab 120 m (`DOPPEL_AB`). Simulierte
Spieler fallen im Mittel nach 10 bis 60 Sekunden statt nach 30 bis 190.
Prüfung 4g12: Der genaue Autopilot (der sich vor einem Rammvogel kurz
hineinlehnt) geht weiter bis 1500 m; eine Böe ist
nachgerechnet lang genug, um einen Untätigen umzuwerfen; die erste Böe kommt
vor der vierten Sekunde, der erste Vogel vor der achten, in der ersten
halben Minute mindestens zehn Störungen; wer einen Vogel auf der Stange
nicht ausgleicht, kippt zu ihm hin.

**Planetenhüpfer** (`planetHop`, Fassung `p3`) – Vorher brachte ein Sprung
10 bis 100 Punkte, je nachdem, wie viel Sauerstoff noch übrig war – man sah
nie, warum es wie viel gab. Jetzt zählt jeder neue Planet einen Punkt, ein
Volltreffer (auf die Mitte des Planeten, `VOLL`) eine Reihe dazu wie beim
Froschsprung (bis `KETTE_MAX`), und goldene Ringe laufen über die
Lufthülle. Der Sauerstoff ist nur noch die Uhr: knapp zwei Runden um den
Planeten (`LUFT0`, `LUFT_MIN`), dann ist die Runde vorbei. Prüfung 4g6:
Wer auf die Mitte wartet, holt deutlich mehr je Planet.

### Hammerwurf und Entenfamilie (November 2026)

Zwei neue Spiele nach dem Muster von Tier 1: eine Regel, das Können im
*Wann*, der erste Fehler beendet die Runde, und eine «Perfekt»-Schicht
darüber. Beide in 2D, von oben gesehen.

**Hammerwurf** (`hammerwurf.js`, `hammerThrow`) – Ein Stadion am Abend:
Wurfkreis im Käfig, davor der Sektor im Rasen. Der Werfer dreht sich mit
dem Hammer, Drehung um Drehung schneller (`W0`, `W_PLUS`). Ein Tipp lässt
los, und der Hammer fliegt tangential weiter – genau die Mittellinie
hinauf, wenn er rechts vom Werfer steht. Je länger er dreht, desto weiter
fliegt er (`WEITE0` bis `WEITE_MAX`), aber desto kürzer ist der
Augenblick, in dem er in den Sektor zeigt. Nach `DREH_MAX` Drehungen tritt
er über. Jeder Wurf muss über die Qualifikationslinie (`Q0` + `Q_PLUS` je
Wurf); die rückt hinaus, bis keine Drehung mehr reicht – nach gut einem
Dutzend Würfen endet jede Runde von selbst. Gezählt werden die Meter;
«Mitte!» (ein Drittel des Sektors, `MITTE`) gibt +5 m, in Folge +10, +15,
+20. Netz, ungültig, zu kurz oder übergetreten beendet die Runde. Der
Sektor wird schmaler (`SEKTOR`). Gewürfelt wird nur der Wind, Wurf um Wurf
(±`WIND_MAX` m/s, Rücken- oder Gegenwind auf die Weite); die Fahne neben
dem Käfig und die Anzeige zeigen ihn. Unter dem Ring steht, die wievielte
Drehung es ist und wie weit der Hammer jetzt flöge. Jeder Wurf ist ein Zug
(Richtung, Tempo, Ausgang) – so lässt sich ein Lauf anschauen und im
Multiplayer zuschauen. Prüfung 4g30: Ein Autopilot kommt auf neun Würfe
und mehr und tritt dann über, einer auf die Mittellinie holt mehr; erst, nie, Netz,
daneben enden je mit ihrem Grund.

**Entenfamilie** (`entenfamilie.js`, `duckCrossing`) – Eine Entenmutter
zieht mit ihren Küken zum See, Fluss um Fluss, und auf den Flüssen kreuzen
Ruderboote, Kanus, Flösse, Motorboote und Dampfer in Bahnen. Halten heisst
schwimmen, Loslassen warten. Die Küken folgen in einer Kette; wartet die
Mutter, rücken sie auf (`ABSTAND_ENG`), schwimmt sie, ziehen sie sich
wieder auseinander (`ABSTAND`). Ein Boot trifft – Ende. Sicher sind nur
die Ufer und die Seerosenfelder. Jedes Ufer bringt ein Küken mehr
(`KUEKEN_START` bis `KUEKEN_MAX`): Die Kette wird länger, und dieselbe
Lücke reicht nicht mehr. Dazu mehr Bahnen, schnellere Boote, seltener
Seerosen. Je Fluss so viele Punkte, wie Küken ankommen; in einem Zug (ohne
anzuhalten, solange eine Ente im Wasser ist) doppelt. Die Runde dauert
90 Sekunden (`DAUER`), die Sonne geht dabei unter.

Schaffbar ist jeder Fluss durch eine *grüne Welle*: Alle Bahnen eines
Flusses wiederholen sich im selben Takt (`takt`, schnelle Bahnen mehrmals
darin), und einmal je Takt liegt in jeder Bahn genau dann eine Lücke vor
der Familie, wenn sie bei vollem Tempo dort ankommt – mit `SPIEL` Metern
Luft. Die übrigen Lücken sind zufällig, manche reichen nur für die halbe
Familie. Wie die Flüsse liegen, hängt nur an ihrer Nummer; die Boote
kommen aus `zufall.js`. Die Ufer sind so breit, dass die ganze Familie
darauf wartet (`ufer`). Weiter weg als `VORAUS` verschwinden die Boote im
Dunst – auf jedem Bildschirm sieht man gleich weit. Aufgezeichnet werden
Höhe der Mutter und Zahl der Küken; beim Anschauen fahren dieselben Boote,
und die Küken folgen nach derselben Regel. Prüfung 4g31: Ein Autopilot, der
am Ufer auf die Welle wartet (`querungOk`, `wartenBisWelle`), quert auf
jeder Welt in 90 s mindestens sechs Flüsse, jeden in einem Zug; wer blind
losschwimmt, wird bald erwischt.

### Höhlenfahrt (November 2026)

Drei neue Spiele nach dem Muster der beliebtesten: kurze Runden, schnell
schwer, viel Können. Das erste ist ein Spiel mit einer einzigen Bremse.

**Höhlenfahrt** (`grubenlore.js`, `mineCart`; bis zum 18. November 2026
«Grubenlore» – Datei, Adresse `/grubenlore` und die Schlüssel im
Speicher behalten den alten Namen, damit verschickte Links, Rekorde und
Läufe weiter gelten) – Eine Lore jagt durch ein
altes Bergwerk, immer bergab, von der Seite gesehen. Sie rollt von allein;
wer spielt, hat nur die Bremse: **Halten bremst, Loslassen rollt** (am
Rechner Leertaste, Pfeil nach unten oder S). Jede Stelle im Stollen verträgt
ein anderes Tempo:

    Felsdach   Eine Kuppe, dahinter ein niedriges, rot-weiss gestreiftes
               Dach. Wer zu schnell über den Scheitel kommt, hebt ab und
               hängt im Fels.
    Schacht    Das Gleis bricht ab und geht drüben tiefer weiter. Wer zu
               langsam ist, stürzt hinein.
    Pochwerk   Stampfer schlagen im Takt auf das Gleis (`stampfHoehe`) –
               mehrere versetzt wie eine grüne Welle. Durch muss man,
               wenn sie oben sind.
    Senke      Ein scharfer Knick mit roten Schwellen: Wer hineinrauscht,
               dem bricht die Achse (`G_KNICK`).
    Looping    Braucht Schwung – sonst fällt die Lore oben heraus.

Vor jeder Stelle steht ein Signal (rot: langsam, grün: laufen lassen, gelb:
im Takt). Wie schnell genau, zeigt nichts an – das ist Gefühl. (Bis zum
18. November 2026 schwebte über der Lore ein Tempo-Fenster: ein Balken mit
dem Band der nächsten Stelle und einem Zeiger, womit die Lore dort ankäme.
Es ist weg.) Jede Stelle hat ihren gefährlichen Rand: so schnell, wie es
unter dem Dach und durch die Senke gerade noch geht, so langsam, wie es über
den Schacht und durch den Looping gerade noch reicht, oder knapp unter einem
Stampfer durch. Wer dort durchfährt, fährt **«haarscharf»** und bekommt
Vorsprung (`BONUS`: 5, 7, 9 m – in Folge immer mehr).

Vorsprung worauf? **Hinter der Lore stürzt der Stollen ein.** Der Einsturz
folgt nach der Uhr und wird immer schneller (`EINSTURZ_V0` bis
`EINSTURZ_V1`); weiter als `VORSPRUNG_MAX` hängt ihn niemand ab. Wer zu
vorsichtig bremst, wird eingeholt, jede Berührung mit Fels, Stampfer oder
Schacht beendet die Runde sofort. Gezählt wird nur, wie weit die Lore
kommt, in Metern. Mit der Tiefe wird das Gleis steiler, die Bänder schmaler,
die Stellen dichter – und das Bergwerk wechselt sein Gesicht: Alter Stollen,
Kristallgrotte, Smaragdsee, Glutkammer, Goldader (`BIOME`, nur das Bild).

Gerechnet wird in Metern auf einem Gleis aus Punkten im Abstand `DS`; wo die
Lore ist, sagt ihr Weg darauf. Trägt das Gleis sie nicht mehr (Fliehkraft
und Gewicht zusammen unter null), hebt sie ab, fliegt frei und setzt wieder
auf – härter als `V_HART` quer zum Gleis ist das Ende. Unter Schritttempo
fällt sie nie, solange niemand bremst (`V_PUMPE`: der Hauer pumpt); sie
bleibt also nirgends liegen.

**Immer schaffbar, von jedem Tempo aus.** Jede Stelle wird erst für sich
allein gebaut und von ihrem Messpunkt aus – dem Scheitel der Kuppe, der
Kante des Schachts, dem Knick, dem Fuss des Loopings – mit jedem Tempo
einmal abgefahren (`fenster`): Daraus entsteht ihr Band. Dann legt
`naechstesStueck` davor so viel Gleis, dass man aus vollem Tempo
(`V_DECKEL`) auf das Band herunterbremsen und aus dem Stand dorthin Schwung
holen kann (ein steiler Anlauf, wenn nötig) – und rechnet beides nach, bis
es stimmt. Wo das Signal grün zeigt, kommt man mit jedem Tempo ohne Bremse
heil durch (`rolltHeil`): Der Anlauf folgt der Wurfbahn der schnellsten
Lore, damit dort keine abhebt (`sturz`). Jeder Stampfer ist mindestens
`S_OFFEN_MIN` Sekunden offen: genug, um aus dem Stand davor
hindurchzukommen. Das Gleis kommt aus `zufall.js`;
die ersten drei Stellen stehen fest (Kuppe, Schacht, Kuppe), damit man
beides lernt.

Das Bild: Im Stollen schaut man wie in einen Schnitt hinein – Fels unten und
oben, dazwischen die Rückwand mit Ausbau aus Holz, im Fels alte Gänge mit
Laternen und Erznester. Im Saal fehlt die Rückwand; das Gleis liegt auf einem
Sims, auf einem Gerüst oder über dem Abgrund. Licht ist ein fertiges Bild je
Farbe, das hell über die Szene gelegt wird (`schein`), der Grund des Bildes
wird klein gemalt und gestreckt (`himmelBild`). Stockt das Bild trotzdem,
wird es gröber statt langsamer (`gueteTakt`).

Aufgezeichnet werden der Weg auf dem Gleis, die Höhe darüber und die
Neigung: Gegner fahren als Lore aus Licht auf dem Gleis mit, das im Bild
ist, und ein angeschauter Lauf baut mit seiner Saat dasselbe Bergwerk.
Prüfung 4g32: Ein Pilot (`pilot` – er rollt, solange Rollen heil durch die
nächste Stelle führt oder er danach noch anhalten könnte) stösst auf keiner
Welt je an; ihn holt nach mindestens 450 m der Einsturz. Wer nie bremst,
hängt an der ersten Kuppe im Felsdach, wer immer bremst, wird eingeholt.

### Zwei Rotoren (November 2026)

**Zwei Rotoren** (`rotoren.js`, `twinRotor`) – Eine Renndrohne bei Nacht
über den Dächern der Stadt, von der Seite gesehen. Sie hat zwei Rotoren, und
jeder hat seinen Daumen: **Links hält den linken Rotor, rechts den rechten**
(am Rechner A oder Pfeil links, L oder Pfeil rechts; Leertaste beide).

    beide    Die Drohne richtet sich auf und steigt.
    einer    Sie kippt von ihm weg (`KIPP`) und zieht zur Seite – der linke
             Rotor schiebt nach rechts, der rechte nach links – und hält
             dabei knapp nicht die Höhe.
    keiner   Sie fällt.

Die Drohne leuchtet links rot und rechts grün, die beiden Knöpfe unten
ebenso: So sieht man, welcher Daumen welcher Rotor ist. Geflogen wird durch
einen Parcours aus Lichttoren, eines nach dem andern; das nächste leuchtet,
und liegt es ausserhalb des Bildes, zeigt ein Pfeil am Rand hin. Der Weg
führt nach rechts durch die Nacht und dabei **auf und ab**: meist im
Zickzack, manchmal zweimal in dieselbe Richtung – und je weiter man kommt,
desto höher hinauf und tiefer hinunter liegt das nächste Tor (`HUB`, `hub`:
erst rund 5 m, ab dem zehnten Tor rund 10 m, ab dem fünfundzwanzigsten rund
13 m, bis fast über die ganze Höhe zwischen `HOCH_MIN` und `HOCH_MAX`). Die
Tore stehen quer zum Weg – am Scheitel eines Zickzacks aufrecht, auf einer
langen Steigung fast liegend (dann geht es von unten oder von oben
hindurch) – und **stehen still**. (Bis zum 18. November 2026 schoben sich ab
dem zwölften Tor manche hin und her und wiegten sich ab dem
vierundzwanzigsten um ihre Mitte; schwer wird es jetzt durch den Weg.) Wer
einen Pfosten berührt oder ein Dach, ist draussen.

**Die Uhr ist der Akku** (`AKKU_MAX` Sekunden, ein Ring um die Drohne): Jedes
Tor lädt ihn nach, mit jedem Tor etwas weniger (`akkuLaden`), am Ende zu
wenig – so endet jede Runde von selbst. Vor dem ersten Tor läuft er halb so
schnell ab. Wie knapp das Ganze ist, sagt eine Zahl: `AKKU_TEMPO` (1,36 – der
Akku ist 1,36-mal so schnell leer wie mit zehn Sekunden und drei je Tor;
bis zum 18. November 2026 war es 1,2, dann kurz 1,56, was zu knapp war –
jetzt hält er wieder rund 1,15-mal so lang). Der Testpilot kam mit 1,2 und
dem alten Weg im Schnitt 32 Tore weit, mit 1,56 und dem Auf und Ab rund 14,
mit 1,36 rund 17. Gezählt werden die Tore; wer mitten hindurchfliegt (das goldene
Stück der Öffnung, `MITTIG`), fliegt **«mittig»**: Das zählt mehr, in Folge
immer mehr (bis `KETTE_MAX` dazu), und lädt den Akku ein Stück weiter.

Gerechnet wird in Metern: Die Drohne ist ein Körper mit Lage, Fahrt und
Neigung; die Neigung folgt den Daumen wie an einer straffen Feder
(`KIPP_FEDER`, `KIPP_DAEMPF`), der Schub zeigt immer nach «oben» aus Sicht
der Drohne, die Luft bremst (`LUFT_X`, `LUFT_Y`). Die Tore kommen aus
`zufall.js`, die Dächer hängen an festen Zahlen und bleiben unter den Toren.
Die Tore stehen still; Aufzeichnungen tragen seit dem neuen Weg die Fassung
`t2`.

Das Bild: Himmel und Stadt werden einmal gemalt (der Himmel klein und
gestreckt, die Stadt als zwei breite Bilder, die sich wiederholen) und
danach nur noch verschoben; Licht ist ein fertiges Bild je Farbe (`licht`).
Stockt das Bild, wird es gröber statt langsamer (`gueteTakt`).

Aufgezeichnet werden Ort und Neigung: Gegner fliegen als Drohne aus Licht
mit, durch ihren eigenen Parcours, und ein angeschauter Flug baut mit seiner
Saat dieselben Tore. Prüfung 4g33: Ein Pilot (`pilot` – er weiss, wie er an
jedem Ort fliegen möchte, `wunsch`, und probiert alle Folgen aus zwei kurzen
Griffen durch) fliegt auf jeder Welt durch mindestens elf Tore, die meisten
mittig; kein Tor bewegt sich, und ab dem fünfundzwanzigsten geht es im
Schnitt mindestens 9 m und fast doppelt so weit hinauf oder hinunter wie am
Anfang. Wer nichts drückt, landet auf einem Dach; wer beide hält, steigt,
bis der Akku leer ist.

### Augenmass (November 2026)

**Augenmass** (`augenmass.js`, `eyeMeasure`) – Das Geschwister von «Wo hält
der Zug?», nur ohne Zahlen: Auf dem Zeichentisch liegt eine Blaupause, und
auf jedem Blatt steht eine Aufgabe. **Das Fadenkreuz an die Stelle
schieben und bestätigen** (mit dem Finger: irgendwo ziehen, dann der Knopf;
am Rechner schwebt das Fadenkreuz mit der Maus, ein Klick antwortet; Pfeile
schieben um einen Viertelmillimeter, Enter antwortet).

Zehn Blätter je Runde aus 18 Arten: zwei leichte, vier mittlere, vier
schwere, jede Art höchstens einmal (`LEICHT`, `MITTEL`, `SCHWER`, `PLAN`):

    leicht   der Mittelpunkt eines Kreises · die Mitte eines Rechtecks ·
             einen Winkel halbieren · das Lot von einem Punkt auf eine Linie
    mittel   einen Punkt spiegeln · die vierte Ecke eines Rechtecks · die
             dritte Ecke des gleichseitigen Dreiecks · eine Vierteldrehung
             um einen Punkt · ein Bogen, der bis zur Wand weiterläuft · die
             Bande
    schwer   der Mittelpunkt eines Bogens · der Kreis durch drei Punkte ·
             der Inkreis · zwei Banden · über die Bande ins Loch · der Wurf
             (wo landet der Ball?) · das Rad, das eine Umdrehung rollt · der
             Tunnel

(Bis zum 18. November 2026 waren es 21: Der Schwerpunkt des Dreiecks, der
Treffpunkt zweier Kugeln und die halbe Fläche sind wieder entfernt.)

**Das Rad ist jedes Mal anders** (`BAU.rad`): mal winzig, mal mehr als
doppelt so gross (`RAD_KLEIN` bis `RAD_GROSS`), der Boden mal kürzer, mal
länger, und die Stelle liegt irgendwo zwischen seinem ersten Drittel und
kurz vor dem Ende. Davor war das Rad fast immer gleich gross und der Boden
gleich lang – die Stelle lag stets dort, wo sie in der Vorschau gelegen
hatte, und wer sie sich merkte, bekam zehn Punkte. Darum ist jetzt auch
das **Beispiel der Vorschau** sichtlich eine andere Aufgabe
(`beispielFuer`): Seine Lösung liegt, wenn es sich würfeln lässt, nirgends
dort, wo die des Blattes liegt – weder auf dem Blatt gedacht noch im
kleinen Kasten der Vorschau –, und ein Rad ist deutlich grösser oder
kleiner als das des Blattes.

**Mit einem Lineal ist keine davon getan.** Was sich bloss abmessen liess
(die Mitte einer Strecke, ein Drittel, eine Länge abtragen, eine Linie bis
zur Wand verlängern), gibt es nicht mehr: Überall muss etwas in Gedanken
gebaut oder vorhergesagt werden – ein Spiegelbild, ein Abprall, eine
Flugbahn, ein krummer Bogen, das Pi beim Rad.

**Vor jedem Blatt steht die Vorschau** (seit dem 18. November 2026): der Name
der Aufgabe, ein Satz, was zu tun ist (`TUN`), und ein Beispiel, das sich
selbst löst – eine zweite Aufgabe derselben Art, klein in einem Kasten: erst
die Figur, dann zeichnen sich die Hilfslinien ein, was rollt, rollt, und die
richtige Stelle leuchtet auf (`zeichneBeispiel`, mit denselben Handgriffen
wie das Blatt). Die Uhr läuft dabei nicht. Erst ein Tipp (oder Enter) legt
das Blatt hin (`blattLos`). Davor war die Zeit schon am Laufen, während man
noch las, worum es geht. Wer gar nicht tippt, bekommt das Blatt nach
30 Sekunden (`VORSCHAU`; die letzten fünf zählen sichtbar herunter) – eine
Runde soll von selbst zu Ende gehen. Die Beispiele werden nach den zehn
Blättern gewürfelt: Die Blätter einer Saat sind dieselben wie zuvor.

Liegt das Blatt da, ist die Zeit knapp, und je einfacher das Blatt, desto
knapper: sechs Sekunden für ein leichtes, sieben für ein mittleres, acht für
ein schweres (`ZEITEN`, der Strich über dem Blatt). Ist die Zeit um, zählt
die Stelle, an der das Fadenkreuz steht; wer es noch gar nicht bewegt hat,
bekommt nichts.

Das Blatt ist ein Quadrat von 100 × 100 Millimetern, so gross, wie der
Bildschirm es hergibt, und gerechnet wird überall in diesen Millimetern –
ein Millimeter daneben ist auf jedem Gerät gleich viel. Bis zu zehn Punkte
je Blatt, und die zehn sind schwer: Sie gelten bis 0,6 mm, auf einem Handy
zwei Bildpunkte. Danach fällt es steil (`GRENZEN`, `punkteFuer`); die
schweren Aufgaben messen etwas nachsichtiger (`mass`). **Ein Raster hat das
Blatt absichtlich nicht**, und keine Figur liegt gerade im Bild (`schief`;
nur der Wurf und das Rad brauchen ihr Unten). Wo eine Antwort nur auf einer
Linie liegen kann (die Stelle an der Wand, der Schnitt durchs Dreieck),
läuft das Fadenkreuz auf dieser Bahn (`aufBahn`); die Wand, auf der die
Antwort liegt, ist gelb wie das Fadenkreuz. Beim gleichseitigen Dreieck
gibt es zwei richtige Ecken – es gilt die, die der Antwort näher liegt
(`auch`, `richte`).

**Im Tunnel** rollt die Kugel von selbst los, eine halbe Sekunde nachdem
das Blatt daliegt (`TUNNEL_START`) – was zu tun ist, stand in der Vorschau.
Sie rollt in den Tunnel, und der Tipp sagt, wann sie beim Pfeil sein muss –
gemessen wird, wo sie im Augenblick des Tipps war (nach der Zeit des Tipps,
nicht des nächsten Bildes). Ein Tipp, solange sie noch zu sehen ist, gilt
nicht; wer gar nicht tippt, bekommt am Ende der Schiene nichts. (Bis zur
Vorschau liess erst ein Tipp die Kugel los.)

Unter dem Finger sieht man nichts – auf einem Handy wird das Fadenkreuz
darum geschoben wie der Zeiger auf einem **Tastfeld**. Es liegt schon auf
dem Blatt, wenn dieses hingelegt wird (`startOrt`: mitten auf dem Blatt,
bei einer Bahn an deren Anfang – beides verrät nichts über die Lösung). Wo
der Finger aufsetzt, ist gleich: auf dem Blatt, daneben, darunter. Zieht
er, geht das Fadenkreuz denselben Weg mit, Bildpunkt für Bildpunkt; die
ersten `SCHLUPF` Bildpunkte gelten noch nicht als Ziehen, damit ein
aufgesetzter Finger oder ein Tipp nichts verrückt. Loslassen ändert nichts –
man greift nach, so oft man will, und es geht von dort weiter, wo es liegt.
Am Rand des Blattes bleibt es stehen wie ein Mauszeiger am Bildschirmrand.
Zu sehen ist nur das Fadenkreuz. Die Antwort ist der Knopf
**«Bestätigen»** (`bestaetige`): unter dem Blatt (Handy hoch), links unter
der Frage (Handy quer) oder rechts neben dem Blatt (Tablet quer) – `messen`
gibt ihm seinen Platz, und das Blatt rückt dafür ein Stück hinauf. Er gilt
beim Loslassen auf dem Knopf (wer sich vertippt, zieht den Finger weg), auch
während ein anderer Finger das Fadenkreuz noch hält, und er ist nur da,
solange ein Blatt daliegt. Wer bloss tippt statt zu ziehen, liest kurz
«Ziehen bewegt das Fadenkreuz»; das Titelbild sagt auf einem Handy
«Irgendwo ziehen · dann bestätigen». Ist die Zeit um, zählt das Fadenkreuz
nur, wenn es bewegt wurde (`gesetzt`). Und weil die Fingerkuppe beim Abheben
abrollt, bleibt es nach einem ruhigen Halt dort, wo es kurz davor lag
(`ruhigeStelle`) – auch wenn der Finger davor lange ganz still lag.

**Das Fadenkreuz ist überall frei** (seit dem 18. November 2026). Davor lief
es bei Aufgaben mit einer Wand, einer Bande, einem Boden oder einem Bogen
(`bahn`) nur auf dieser Bahn. Jetzt lässt es sich überallhin schieben, und
gemessen wird wie immer der Abstand zur richtigen Stelle – wer neben der
Wand bestätigt, liegt eben daneben. An der Bahn **haftet** es aber: Näher
als `HAFT` Millimeter liegt es auf ihr, als Reiter quer zur Bahn gemalt
statt als Fadenkreuz; weiter weg steht es um `HAFT` näher an ihr als die
freie Stelle, die der Zeiger führt (`haften`, `state.frei`). So springt
nichts: Es kommt an der Wand an, bleibt ein Stück weit kleben und löst sich
stetig wieder. Mit dem Finger (und den Pfeiltasten) klebt es fester
(`schiebe`): Solange es haftet, zählt quer zur Bahn nur, was über die
Hälfte des Wegs längs hinausgeht – wer schräg an der Wand entlangfährt,
bleibt auf ihr, und erst ein Zug von ihr weg löst es. Am Anfang liegt es
auf der Bahn.

Maus und Stift zeigen genau dorthin, wo sie stehen: Mit der Maus schwebt
das Fadenkreuz mit, der Klick ist die Antwort, und einen Knopf gibt es
nicht. Womit gespielt wird, sagt der letzte Tipp (`mitFinger`). (Zwei
Anläufe davor: erst sass das Fadenkreuz unter dem Finger, mit einer Lupe
daneben; dann stand es fest versetzt über ihm, an einem Griff, und
Loslassen war die Antwort. Beides war mit dem Finger verwirrend.)

Nach jeder Antwort wird nachgemessen: Die Lösung zeichnet sich in Grün ein
(die Durchmesser, die Diagonalen, das Lot mit seinem rechten Winkel, die
gleichen Winkel an der Bande), was rollt, rollt jetzt wirklich (die Kugel
über die Banden ins Loch, der Ball durch die Luft, das Rad mit seinem
Ventil eine Umdrehung weit, daneben ein Massstab), ein Stempel nennt
Punkte und Millimeter, und der **Messschieber** unter dem Blatt fährt so
weit auf, wie es daneben war. Die zehn Kästchen füllen sich Blatt für Blatt;
quer steht links die Stückliste mit allen Abweichungen und rechts das
Schriftfeld des Plans.

Das Bild: Das Papier (Blau, Lampenlicht, Korn, Fasern, Rahmen) wird einmal
gemalt und danach nur noch hingelegt; jedes Blatt entsteht Strich für Strich
wie von einem Plotter (`zeichneTeile`, mit einem hellen Punkt an der
Stiftspitze). Stockt ein Gerät, wird das Bild gröber statt langsamer
(`gueteTakt`).

Aufgezeichnet werden die Züge (`meldeZug`: jede Vorschau, jedes neue Blatt,
das Fadenkreuz unterwegs, die Antwort) – damit lassen sich die besten Runden
anschauen, und im Multiplayer sehen die anderen dasselbe, auch die Vorschau. Die Blätter kommen aus
`zufall.js`: In einem Turnier bekommen alle dieselben zehn. Mit den neuen
Blättern tragen die Aufzeichnungen die Fassung z3 (z2 bis zu den 21 Arten). Prüfung 4g34: Jede Runde
hat ihre zwei, vier und vier Blätter mit ihrer Zeit, alles liegt auf dem
Blatt, jede der 18 Arten hat ihren Satz und ihr Beispiel und lässt sich
zeichnen, beantworten und nachmessen; die Vorschau wartet auf den Tipp und
lässt die Uhr stehen,
zehn genaue Antworten geben hundert Punkte, drei Millimeter daneben geben,
was die Tabelle sagt; die Uhr, der Finger, die Tasten und der Tunnel tun,
was sie sollen – mit dem Finger liegt das Fadenkreuz von Anfang an da, es
geht den Weg des Fingers mit, wo immer er zieht, springt beim Nachgreifen
nicht und bleibt am Rand stehen; ein Tipp verrückt nichts, Loslassen ist
keine Antwort, der Knopf «Bestätigen» schon (auch während ein Finger das
Fadenkreuz hält, nicht aber, wenn man von ihm wegzieht); die Maus zeigt
genau hin und hat keinen Knopf; der Knopf hat hoch, quer und auf dem
Tablet seinen Platz neben dem Blatt; an einer Bande bleibt das Fadenkreuz
kleben, wenn man schräg an ihr entlangzieht, löst sich quer dazu ohne
Sprung, ist dann frei und klebt wieder, wenn es zurückkommt, und eine
Antwort neben der Bande wird nach ihrem Abstand gemessen; das Rad streut in
Grösse und Lage, und sein Beispiel ist ein anderes –, und eine
aufgezeichnete Runde zeigt beim Anschauen dieselben Blätter und dieselben
Punkte.

**Die Testrunde** (`/augenmass?alle`, im Adminbereich «▶ Alle Aufgaben»):
alle 18 Arten nacheinander, die leichten zuerst – zum Ausprobieren, ohne
Bestenliste und Aufzeichnung, mit dem Knopf «Überspringen». Die Kästchen und
die Stückliste zeigen die zehn, zu denen das jetzige Blatt gehört; die
Tafel nennt, welche Blätter unter fünf Punkten blieben. Wie sie gebaut ist,
steht bei Kopfkino.

### Feuerseil (November 2026)

Das erste von drei Spielen nach alten Partyspielen – hier das brennende
Springseil, bei dem man reihum ausschied, bis nur noch einer stand.

**Feuerseil** (`feuerseil.js`, `fireRope`) – Ein Dorfplatz bei Nacht:
Lichterketten, Giebel, ein Kirchturm, dahinter die Berge, davor das Publikum.
Zwei Feuerkünstler schwingen ein brennendes Seil, in der Mitte steht ein
Mädchen mit Zopf. **Tippen heisst hüpfen, Halten springt höher** – geht das
Seil unten durch, muss sie über den Flammen sein. Die erste Berührung
beendet die Runde. Der erste Tipp startet nur; gesprungen wird ab dem
zweiten.

Der Sprung springt sofort ab (`absprung`), und solange der Finger liegt,
trägt er weiter (`G`, `V0`, `SCHNITT`): kurz getippt gut 30 cm hoch und 0,28 s
lang, ganz gehalten 67 cm und eine halbe Sekunde (`sprungProfil`). Hoch ist
sicher, aber lang in der Luft; flach ist schnell wieder unten, aber knapp.
Ein Tipp kurz vor der Landung springt gleich wieder ab (`PUFFER`).

Das Seil wird Strophe um Strophe schneller – sechs Durchgänge sind eine
Strophe (`STROPHE`), die Umlaufzeit fällt von 1,15 s je Strophe auf 92,5 %
(`P0`, `P_FAKTOR`) –, und die Flammen schlagen höher (`FLAMME0` bis
`FLAMME_MAX`: 14 bis 38 cm). Ab der dritten Strophe hat jede ihre Figur
(`stropheBauen`, nie zweimal dieselbe hintereinander):

    gleich      gleichmässig, im Tempo der Strophe
    wechsel     ein Durchgang langsam, einer schnell
    zeitlupe    zwei Durchgänge fast doppelt so lang – wer im Takt
                weiterhüpft, landet zu früh
    zoegern     das Seil hängt oben einen Augenblick (0,2 bis 0,4 s)
    doppel      ein zweites Seil, blau, gegenläufig; halb versetzt oder
                (ab Strophe 9) «kurz–lang»
    kehre       oben kehrt das Seil um und kommt von der anderen Seite
    schnapper   ab dem höchsten Punkt schnappt es schneller herunter
    wild        ab Strophe 11: jeder Durchgang etwas anderes

Das Seil misst in Umdrehungen (`seilSchritt`: 0 ist unten, 0,5 oben; es
kommt vorn herunter und geht hinten hinauf), und sein Tempo folgt dem Ziel
des Durchgangs mit etwas Nachzug (`NACHZUG`) – jeden Tempowechsel sieht man
kommen, wenn man hinschaut statt mitzuzählen. Das zweite Seil hängt fest am
ersten (`versatz − u`). Wo das Seil schneller dreht, als ein Hüpfer dauert,
hilft nur noch ein hoher Sprung über zwei Durchgänge.

Jedes Seil, das unten durchgeht, ist ein Punkt. Geht es höchstens `PERFEKT`
Schritte (ein Dreissigstel einer Sekunde) vor oder nach dem höchsten Punkt
des Sprungs durch, ist das «Perfekt» und gibt einen Punkt dazu, in Folge
zwei, drei und vier (`KETTE_MAX`, `wertung`). Und jede Runde endet: Ab
Strophe 17 (`ENDE_AB`) wachsen die Flammen Strophe um Strophe um 6 cm, bis
über jede Sprunghöhe – die besten Runden dauern gut 70 Sekunden.

Gerechnet wird in 240 Schritten je Sekunde und nur mit Plus, Minus, Mal und
Geteilt (`periodeBei` nimmt mal statt `Math.pow`): So ist eine Runde auf
jedem Gerät dieselbe. Aufgezeichnet werden die Züge – jedes Drücken und
Loslassen mit seinem Schritt (`meldeZug`) –, und wer zuschaut, rechnet
dieselbe Runde mit denselben Zügen nach (`zuschauenTakt`, wie beim
Jongleur). Gewürfelt wird nur die Folge der Figuren, je Strophe sieben
Zahlen; im Turnier bekommen alle dieselbe.

Das Bild: Der Hintergrund ist einmal gemalt (`hintergrundBauen`), das Seil
ein Bogen aus 26 Punkten mit vierzig Flammenzungen (`zeichneSeil`), im
Mittel etwas höher gemalt als gerechnet – wer über die gemalten kommt, ist
sicher drüber. Die Füsse stehen genau auf der gerechneten Höhe. Hinten ist
das Seil blasser, vorn heller und vor der Figur. Prüfung 4g35: Ein Autopilot,
der das Seil vorausrechnet (`vorschau`), kommt auf jeder Welt über achtzig
Seile und endet doch von selbst; wer nie, zu früh oder zu flach springt,
sieht die Tafel mit dem Grund; Halten springt höher und länger; und ein
aufgezeichneter Lauf endet beim Anschauen im selben Schritt mit derselben
Zahl.

### Flaggenkommando (November 2026)

Das zweite nach einem alten Partyspiel: der Kapitän, der Flaggen hebt, und
alle heben mit – bis einer die falsche erwischt.

**Flaggenkommando** (`flaggen.js`, `flagCommand`) – Auf der Brücke eines
Segelschiffs steht der Kapitän mit einem roten Wimpel und einer gelben Fahne,
unten auf dem Deck ein Matrose mit denselben zwei. Eine Regel: **Zeig immer,
was der Kapitän zeigt.** Links halten hebt den roten Wimpel, rechts halten
die gelbe Fahne – gehalten, nicht getippt: Oben bleibt eine Flagge nur,
solange der Daumen liegt (am Rechner A oder ← und L, D oder →). Die zwei
Knöpfe unten zeigen, wo; gedrückt wird die ganze Hälfte.

Der Kapitän gibt Kommando um Kommando (`kommandoGeben`): rot, gelb, beide,
keine – nie zweimal dasselbe. Mit jedem läuft eine Frist (der Balken an der
Brücke), und sobald unten steht, was oben steht, zählt es (`bestaetigen`):
ein Punkt. In den ersten 55 % der Frist (`BLITZ`, der goldene Teil) ist es
ein «Blitz» und gibt einen Punkt dazu, in Folge zwei und drei (`KETTE_MAX`).
Wer schnell ist, bekommt das nächste Kommando früher.

Drei Fehler gibt es, und jeder beendet die Runde (`patzer`):

    falsch    eine Flagge heben, die der Kapitän nicht oben hat
    gesenkt   eine Flagge senken, die er oben hat (ausser in der Frist)
    langsam   die Frist ist um, und unten steht nicht, was oben steht

Sechs Kommandos sind eine Welle (`WELLE`), und mit jeder fällt die Frist –
von einer Sekunde auf 90,5 % je Welle (`FRIST0`, `FRIST_FAKTOR`), ab Welle 15
um feste Schritte, ab Welle 25 ist sie null (`ENDE_AB`): Jede Runde endet.
Dazu kommen die Einfälle des Kapitäns:

    beide     ab Welle 3 auch beide Flaggen auf einmal
    Finten    ab Welle 4 zuckt ein Arm, als käme ein Kommando: Er steigt wie
              ein echtes, bleibt knapp unter der Hälfte hängen und fällt
              zurück (`finteGeben`, `armKapitaen`). Der Pfiff kommt auch dann.
              Wer auf die erste Bewegung reagiert, hebt falsch – oder senkt,
              was oben bleiben sollte.
    Kehrt     ab Welle 6 dreht er sich manchmal um. Den Wimpel hält er in
              derselben Hand; im Bild ist er jetzt rechts. Es gilt die Farbe,
              nicht die Seite – und die Form: Wimpel ist dreieckig, die Fahne
              viereckig mit Punkt.

Dazu zieht ein Sturm auf (`wetter`): Der Himmel wird dunkel, das Schiff
rollt, es regnet. Gerechnet wird in 240 ganzen Schritten je Sekunde; eine
Pose ist eine Zahl aus zwei Bits. Gewürfelt werden die Kommandos, die Pausen,
die Finten und die Kehren (`welleBauen`, je Welle 31 Zahlen) – im Turnier für
alle dieselben. Aufgezeichnet werden die Züge wie beim Feuerseil: jedes
Drücken und Loslassen mit seinem Schritt, und wer zuschaut, rechnet die Runde
damit nach. Prüfung 4g36: Ein Autopilot mit einer Viertelsekunde Reaktion
kommt auf jeder Welt genau bis in die sechzehnte Welle (90 Kommandos, 48
davon Blitz); auch der schnellste endet mit Welle 25; wer nie hebt, falsch
hebt, tippt statt hält oder einer Finte folgt, sieht die Tafel mit dem Grund;
und ein aufgezeichneter Lauf endet beim Anschauen im selben Schritt mit
derselben Zahl.

### Zeitgefühl (November 2026)

Das dritte nach einem alten Partyspiel – dort lief eine Uhr verdeckt, und wer
dem Augenblick am nächsten kam, gewann. Hier ist es das Geschwister von
«Augenmass»: zehn Aufgaben, bis zu hundert Punkte je Aufgabe, nur wird nicht
Länge geschätzt, sondern Zeit.

**Zeitgefühl** (`zeitgefuehl.js`, `timeSense`) – Auf der Werkbank eines
Uhrmachers liegt eine Stoppuhr aus Messing. Sie läuft an – und verschwindet.
Wer spielt, zählt im Kopf weiter und **tippt im richtigen Augenblick**, oder
**hält so lange, wie es verlangt ist** (ein Finger irgendwo im Bild, am
Rechner Leertaste oder Enter). Danach zeigt die Uhr, was sie beim Tipp
wirklich zeigte, und darunter steht, wie weit es daneben war.

Zehn Aufgaben je Runde: erst drei leichte, dann vier mittlere, dann drei
schwere (`PLAN`), je aus den Arten ihrer Stufe gewürfelt, keine zweimal
(`LEICHT`, `MITTEL`, `SCHWER`, `aufgabenFuer`) – achtzehn Arten gibt es,
also ist jede Runde etwas anders. Die Zeiten sind gewürfelt (`wuerfle`):

    leicht   Stoppuhr    «Stoppe bei 3,50.» Die Ziffern laufen bis zur
                         Hälfte, dann stehen Striche da (2,5 bis 4 s).
             Countdown   Zwei Zahlen sieht man, den Rest zählt man selbst:
                         tippen bei null (4 oder 5 s).
             Zeiger      Der Zeiger läuft einmal ums Blatt (3 bis 4,5 s) und
                         verschwindet nach 40 %: tippen, wenn er oben ist.
             Kerze       Sie brennt gleichmässig herunter (3 bis 4,5 s bis
                         zur Marke am Massstab); nach 45 % kommt der Deckel:
                         tippen, wenn die Flamme die Marke erreicht.
    mittel   Takt        Vier Schläge leuchten (alle 0,45 bis 0,75 s), vier
                         bleiben stumm: tippen auf den achten.
             Nachhalten  Eine Lampe brennt 1,5 bis 3 s. Danach genauso lange
                         halten.
             Blind       «Halte genau 2,5 Sekunden.» Ohne jede Vorgabe.
             Lange Uhr   Stoppen bei 5,5 bis 7 s – zu sehen sind nur die
                         ersten anderthalb.
             Zwei Zeiger Ein roter und ein türkiser Zeiger drehen
                         verschieden schnell – oder gegeneinander
                         («Gegenläufig»). Sie verschwinden nach 45 %:
                         tippen, wenn sie sich treffen (2,8 bis 4,2 s; vorher
                         treffen sie sich nie).
             Pendel      Es schwingt von rechts aussen los (eine Schwingung
                         1,3 bis 1,9 s), links zählt eine Marke mit; nach gut
                         einer Schwingung kommt der Deckel: tippen, wenn es
                         zum dritten (vierten) Mal ganz links ist.
             Ball        Er läuft zwischen zwei Wänden hin und her (eine
                         Strecke 0,45 bis 0,75 s); der «müde Ball» behält bei
                         jedem Anprall nur 85 % seines Tempos (`MUEDE`).
                         Nach gut zwei Strecken kommt der Deckel: tippen,
                         wenn er zum dritten (vierten) Mal rechts anschlägt.
    schwer   Zeitlupe    Die Uhr geht halb, drei viertel, anderthalb oder
                         doppelt so schnell wie die Zeit. Gestoppt und
                         gemessen wird nach dem, was sie zeigt (`faktor`).
             Doppelt     Die Lampe brennt – halten soll man doppelt oder
                         halb so lange.
             Störung     Die Uhr verschwindet nach einem guten Drittel, und
                         an ihrer Stelle laufen rote Zahlen im falschen
                         Tempo (×1,4 oder ×0,7). Sie lügen.
             Sanduhr     Der Sand rinnt gleichmässig (3,5 bis 5,5 s), aber
                         die Hälften sind Kegel mit engem Hals (`HALS`): Der
                         Pegel fällt zum Schluss immer schneller
                         (`sandBei`). Nach 70 % kommt der Deckel: tippen,
                         wenn sie leer ist.
             Glas füllen Wasser läuft gleichmässig in einen Kelch, eine Vase
                         oder eine Flasche (`GLAESER`, rund gerechnet): Wo das
                         Glas breit ist, steigt es langsam (`glasBei`). Nach
                         65 % der Zeit kommt der Deckel: tippen, wenn es
                         voll ist (3,2 bis 5 s).
             Zwei Blinker Zwei Lampen blinken im Verhältnis 2 : 3, 3 : 4,
                         2 : 5 oder 3 : 5, beide zuerst bei null: tippen, wenn
                         sie wieder zugleich aufleuchten (3 bis 4,2 s). Man
                         sieht jede mindestens einmal blinken.
             Bremszeiger Der Zeiger bremst gleichmässig, bis er nach knapp
                         einer bis anderthalb Runden steht (3 bis 4,5 s); er
                         verschwindet nach 60 %: tippen, wenn er stehen
                         bleibt.

Was man bei Kerze, Pendel, Ball, Sanduhr, Glas und Blinkern zuerst sieht,
deckt danach ein Deckel aus Messing zu, wie bei einer Taschenuhr
(`zeichneDeckel`). In der Auflösung ist er weg: Golden steht da, wie es im
Augenblick des Ziels aussah (die Zeiger am Treffpunkt, das Pendel links
aussen, der Ball an der rechten Wand, bei den Blinkern beide Takte als
Punktreihen mit dem gemeinsamen Blinken), und daneben, wie es beim eigenen
Tipp stand. Pendel, Ball und Blinker klingen bei jedem Ausschlag, Anprall
und Blinken, solange man sie sieht.

**Vor jeder Aufgabe steht die Uhr** (seit dem 18. November 2026). Die
Aufgabe liegt da – ihr Name, ihr Satz, die Uhr auf ihrem Anfang –, und
darunter ruft ein Feld «Tippe, wenn du bereit bist». Erst der Tipp (oder
Leertaste, Enter) lässt die Uhr anlaufen (`aufgabeLos`, `ANLAUF` ms
später); er ist nicht schon die Antwort. So liest man in Ruhe, was verlangt
ist – vorher lief die Uhr 0,7 Sekunden, nachdem die Aufgabe erschienen war,
und wer noch las, hatte den Anfang verpasst. Das gilt auch für die erste
Aufgabe: Der Tipp auf dem Titelbild legt sie hin, der nächste startet sie.
Ein Tipp gleich nach dem Hinlegen zählt noch nicht (`WARTE_SPERRE` – er galt
der letzten Aufgabe). Ewig wartet die Uhr nicht, eine Runde soll von selbst
zu Ende gehen: Nach `WARTE` Sekunden (30) läuft sie von allein, und in den
letzten fünf zählt das Feld sichtbar herunter. Die Aufgaben selbst sind
unverändert.

**Jede Hundertstelsekunde daneben kostet einen Punkt** (`punkteFuer`), bei
den mittleren 0,8, bei den schweren 0,6 (`KOSTEN`): Sieben Hundertstel neben
dem Ziel sind 93 Punkte, eine Sekunde ist null. Tausend sind das Dach. Bis
drei Hundertstel ist eine Antwort «haargenau» (`GENAU`: goldene Schrift,
Funken), unter einem halben Hundertstel steht «Auf die Hundertstel!» da.

Gemessen wird der Zeitstempel des Fingers, nicht das nächste Bild (`zeitVon`),
auf ganze Millisekunden – mit derselben Zahl rechnet, wer später zuschaut.
Ein Tipp, solange die Vorgabe noch zu sehen ist, gilt nicht – «Noch nicht»
(`ab`). Wer gar nicht tippt, bekommt nichts: Zweieinhalb Sekunden nach dem
Augenblick geht es weiter (`NACHLAUF`); eine Halte-Aufgabe wartet sechs
Sekunden auf den Finger (`WARTEN`), und wer hält und nicht mehr loslässt,
wird drei Sekunden über dem Soll abgelöst (`HALT_MEHR`). Solange man die
Uhr sieht, tickt sie – jede Sekunde, jeder sichtbare Schlag.

**Die Stempelkarte** (seit dem 18. November 2026, `zeichneStempelkarte`) –
wie die Stückliste bei «Augenmass», nur passend zur Zeit: eine Stechkarte,
wie sie neben der Stempeluhr einer Fabrik steckt. Cremefarbenes Papier, rot
der Kopf, je Aufgabe eine Zeile mit Nummer, Stufe (der farbige Punkt) und
Name; was noch kommt, ist verdeckt (· · ·), die Aufgabe, die gerade dran
ist, steht türkis im Schlitz. Jede Antwort wird gestempelt: die Abweichung
in Tinte (+0,04, −0,11, ohne Antwort ein Strich) und die Punkte in einem
violetten Stempel, ein wenig schief, der beim Antworten mit einem kleinen
Ruck aufs Papier kommt (`STEMPEL_MS`; unter 50 Punkten rot). Unten die
Summe von tausend. Wo links neben der Uhr Platz ist (Computer, Tablet quer,
Handy quer), liegt sie dort, leicht schräg; sonst unter der Uhr – gross, wo
es Platz hat (Tablet hoch), am Handy hoch in zwei Spalten ohne die
Abweichung (die steht dort ohnehin gross unter der Uhr), mit der Summe im
Kopf. Dafür rückt die Uhr hinauf und wird, wenn es sein muss, etwas
kleiner (`messen`).

Unten stehen zehn Felder, eines je Aufgabe: vorher ein Punkt in der Farbe
der Stufe, danach die Punkte – ausser am Handy hoch, wo die Stempelkarte
ihren Platz hat. Aufgezeichnet werden die Züge (`meldeZug`:
jede neue Aufgabe, der Tipp, der ihre Uhr startet, der Beginn eines
Haltens, die Antwort) – damit lassen sich die besten Runden anschauen, und
im Multiplayer sehen die anderen dasselbe, auch das Warten; wer zuschaut,
lässt die Uhr selbst laufen und rechnet die Antwort nach (`zuschauenTakt`).
Das Warten ist ein eigener Zug (4), der Start trägt eine 1 – ältere
Aufzeichnungen ohne beides laufen wie bisher. Mit den acht neuen Arten
(19. November 2026) würfelt dieselbe Saat andere Aufgaben, darum ist die
Fassung seither z2. Im Turnier bekommen alle dieselben zehn Aufgaben.
Prüfung 4g37: Jede Runde hat ihre drei, vier und drei Aufgaben, keine Art
zweimal, mit Zeiten aus ihrem Band, und über dreissig Runden kommt jede der
achtzehn Arten dran; die neuen Arten rechnen richtig (die Zeiger treffen
sich bei ihrem Ziel und vorher nie, das Pendel ist dann links aussen, der
Ball rechts, die Sanduhr leer, das Glas voll, beide Blinker blinken, der
Bremszeiger steht); die Punkte fallen nach der Regel, zehn genaue Antworten geben
tausend; ein Tipp gilt erst, wenn die Vorgabe weg ist, gemessen wird sein
Augenblick (oder wie lange gehalten wurde), und wer nicht antwortet, bekommt
nichts; jede Aufgabe wartet zuerst (die Uhr steht, ein Tipp gleich nach dem
Hinlegen zählt nicht, der nächste oder die Leertaste lässt sie anlaufen und
ist noch keine Antwort, und nach `WARTE` Sekunden läuft sie von selbst); die
Stempelkarte liegt auf fünf Bildgrössen neben oder unter der Uhr, ganz im
Bild und nie auf ihr; und eine aufgezeichnete Runde zeigt beim Anschauen
dieselben Aufgaben und dieselben Punkte.

**Die Testrunde** von Zeitgefühl (`/zeitgefuehl?alle`, im Adminbereich
«▶ Alle Aufgaben»): jede Art einmal, Zeitlupe und Zeitraffer, Doppelt und
Halb, die zwei Zeiger gleich und gegenläufig, der Ball frisch und müde,
Kelch, Vase und Flasche je für sich – vierundzwanzig Aufgaben, ohne
Bestenliste und Aufzeichnung, mit dem Knopf «Überspringen». Wie sie gebaut ist, steht bei Kopfkino.

### Kletterwand (November 2026)

**Kletterwand** (`kletterwand.js`, `speedClimb`) – Speedklettern an einem
Turm, der nicht aufhört. Die Kamera steht schräg hinter der Kletterin; wer
spielt, tippt den nächsten Griff an, und sie greift hin – abwechselnd mit
der linken und der rechten Hand, immer vom zuletzt gepackten Griff aus
(`tippe`, `greife`). Gezählt werden die Meter.

**Genau.** Jeder Griff hat in der Mitte seinen Bolzen. Je näher der Tipp
daran sitzt (gemessen am Halbmesser des Griffs: `PERFEKT`, `GUT`, `KNAPP`),
desto besser der Halt: «perfekt» gibt viel Kraft zurück und Schwung, «gut»
etwas, «knapp» fast nichts. Wer knapp daneben tippt (bis `DANEBEN`), ist
abgerutscht – die Runde ist vorbei. Ein Tipp weit weg von allen Griffen tut
nichts, einer auf einen Griff ausser Reichweite auch nicht («zu weit»).
Weil ein Finger nicht auf den Millimeter trifft, ist auf dem Bildschirm
keine Grenze enger als ein paar Punkte (`FINGER`: 8, 15 und 22 für perfekt,
gut und knapp) – das zählt, wo die Griffe klein sind: weit oben und auf
einem Handy im Querformat. Hochkant rückt die Kamera so nah, dass die Wand
das Bild fast füllt (`kameraStellen`).

**Schnell.** Der Ring neben ihrer Hüfte ist die Kraft: Sie läuft ab, solange
sie hängt (`KRAFT_AB`), weiter oben schneller und über achtzig Metern mit
jedem Meter noch etwas mehr (`KRAFT_AB_JE_METER`) – so endet jede Runde.
Jeder Griff gibt ein Stück zurück (`KRAFT_PLUS`). Ist sie leer, gehen die
Hände auf; unter einem guten Viertel zittern die Arme.

**Weit.** Perfekte Griffe hintereinander geben Schwung (`SCHWUNG_PLUS`, der
blaue Bogen am Ring). Mit Schwung reicht sie weiter (`reichweite`, von
`R_STAND` bis `R_SPRUNG`): Dann lässt sich ein Griff überspringen – ein
Sprung, bei dem beide Hände loslassen, und der den halben Schwung kostet.
Goldene Griffe liegen weit und sind klein; sie geben die halbe Kraft zurück.

**Es wird von selbst schwerer** (`schwere`): Die Griffe werden kleiner
(`radius`) und liegen weiter auseinander, ab 18 Metern bröckeln manche
(`AB_BRUCH`: wer zu lange daran hängt, fällt mit ihnen – `BRUCH_ZEIT`), ab
40 Metern gleiten manche auf einer Schiene hin und her (`AB_PENDEL`), bis
sie gepackt sind. Alle 25 Meter wechselt die Farbe der Zone. Der Turm ist
immer kletterbar: Der nächste Griff der Hauptlinie liegt nie weiter weg, als
sie ohne Schwung reicht (`R_HAUPT`), auch wenn er oder sein Vorgänger auf
der Schiene ganz am Rand steht (`naechsterGriff`).

**Das Bild** ist WebGL 2 ohne Bibliothek, wie Schwarm und Welle. Die
Kletterin ist ein Netz, das in jedem Bild aus ihrer Haltung neu entsteht
(`haltungBei`, `kletterinBauen`): Fest sind nur die vier Enden – zwei Hände
an ihren Griffen, zwei Füsse auf ihren Tritten. Brust und Becken hängen an
Federn darunter (`ruheZiel`), Ellbogen und Knie ergeben sich aus den Längen
der Glieder (`gelenk`), die Füsse steigen von selbst nach, sobald ein Bein
zu gestreckt oder zu gestaucht ist – auf einen Griff, wenn einer passt
(`trittFuer`) –, der Kopf schaut dem Griff nach, zu dem die Hand unterwegs
ist, Zopf und Kreidebeutel schwingen als kleine Ketten hinterher
(`kettenTakt`). Gezählt wird beim Tipp, bewegt wird danach: Jeder Griff
kommt in eine Warteschlange (`fig.warte`), und wer schneller tippt, als sie
greift, lässt sie schneller greifen. Fällt sie, reisst es die Arme hoch,
das Seil fängt sie, und sie sitzt im Gurt, eine Hand am Seil, die Füsse an
der Wand (`fallBeginnen`, `fallTakt`); nahe am Boden fällt sie weniger tief.
Ihr Schatten und der der Griffe liegt als weiche Maske auf der Wand
(`SCHATTEN`). Drumherum der Turm mit Platten, Bohrungen, Meterstrichen und
gemalten Zahlen, das Tal mit See und Bergen in drei Staffeln, über 62
Metern das Wolkenmeer (`WOLKEN_HOCH`). Das Tal sinkt schneller weg, als sie
steigt (im Programm des Himmels zählt jeder Meter fürs Auge bis zu
sechsfach): Nach hundert Metern liegen die Hügel unter ihr, nach dreihundert
die halben Berge – so sieht man, wie hoch man ist. Kommen die Bilder zu
langsam, wird die Welt mit weniger Bildpunkten gezeichnet (`gueteTakt`).

Drei Stimmungen derselben Welt stehen bereit (`STIMMUNG`: der Abend über dem
Tal; die Nacht mit Mond, den Lichtern der Dörfer im Tal und einem
Scheinwerfer, der ihr folgt – `scheinwerfer`; der Morgen am Fels) und drei
Aufzüge (`KLEID`) – zum Ausprobieren über die Adresse:
`/kletterwand?stil=nacht&kleid=1`. Ohne Angabe gilt der Abend.

Aufgezeichnet werden die Züge (`meldeZug`: jeder Griff mit seiner Nummer und
Güte, und das Ende mit seinem Grund) – damit lassen sich die besten Läufe
anschauen, und im Multiplayer sehen die anderen dasselbe. Im Turnier
bekommen alle dieselbe Wand.
Prüfung 4g38: Die Hauptlinie ist auf jeder gewürfelten Wand ohne Schwung zu
klettern, goldene Griffe nur mit; Bröckelgriffe und Schienen kommen erst ab
ihrer Höhe, und die Griffe werden kleiner; die Güte zählt nach dem Abstand
vom Bolzen (mit den Mindestmassen für den Finger), die Hände wechseln sich
ab, ein weiter Griff geht nur mit Schwung und ist dann ein Sprung; die Kraft
ist nach gut sechs Sekunden leer;
wer an einem bröckelnden Griff hängen bleibt, fällt mit ihm, wer weitergeht,
nicht; ein genauer Pilot kommt weit über zweihundert Meter und fällt doch,
ein langsamer kommt keine sechzig weit; ein Tipp auf den Bolzen im Bild
packt den Griff perfekt, und sind die Züge abgearbeitet, liegen die Hände
an den Griffen, die gezählt wurden; wer daneben tippt, fällt ins Seil (ganz
unten nicht in den Boden), und die Tafel nennt den Grund; ein Lauf in
echter Zeit wird hinterlegt und angeschaut – dieselbe Wand, am Schluss
dieselbe Zahl.

### Freihand (November 2026)

**Freihand** (`freihand.js`, `freeHand`) – Das Geschwister von Augenmass und
Zeitgefühl, nur wird nicht gezeigt oder getippt, sondern gezeichnet: zehn
Blätter auf dem Zeichentisch, ein Bleistift, kein Lineal und kein Zirkel.
Jedes Blatt verlangt eine Form – in einem Zug, mit dem Finger, der Maus oder
dem Stift. Wer absetzt, ist fertig. Danach legt der Rotstift die ideale Form
darüber, und gemessen wird, wie weit der Strich im Schnitt daneben liegt: in
Millimetern des Blattes (100 × 100), auf den Hundertstel. Bis zu hundert
Punkte je Blatt, tausend im Ganzen.

**Die siebzehn Arten** (`BAU`), nach Schwere – jede Runde zieht zwei leichte,
vier mittlere und vier schwere, jede höchstens einmal (`PLAN`):

- leicht: Gerade von A nach B, Kreis um M durch P, Lot von P auf die Linie,
  Parallele (gleich lang, von P aus)
- mittel: Quadrat und gleichseitiges Dreieck über einer Strecke, Winkel
  halbieren, Spiegelbild einer Figur, Kreisbogen um M von A nach B, freier
  Kreis (irgendwo, mindestens doppelt so gross wie die Münze),
  Mittelsenkrechte durch einen Ring
- schwer: Kreis durch drei Punkte, eine Figur um Z drehen, ein Dreieck von Z
  aus aufs Doppelte strecken, Tangente von P an den Kreis, eine Welle
  fortsetzen, das regelmässige Fünfeck um M

Jede Art baut ihr Blatt im Rohen und wird dann irgendwo hingelegt, wo es mit
Rand passt (`lege`). Wo zwei Formen gelten (das Quadrat links oder rechts der
Strecke, die eine oder die andere Tangente), zählt die, der der Strich näher
kommt.

**Gemessen wird in beide Richtungen** (`messe`): Strich und Form werden alle
halben Millimeter abgetastet; gezählt wird, wie weit die Punkte des Strichs
im Schnitt von der Form weg sind – und die Punkte der Form vom Strich. Die
Abweichung ist das Mittel aus beidem. Wer nur die halbe Form zeichnet, liegt
mit dem Strich richtig und verliert trotzdem; wer darüber hinauskritzelt,
ebenso. Der freie Kreis wird an dem Kreis gemessen, der am besten durch den
Strich geht (`kreisFit`); ist er kleiner als verlangt, zählt die Abweichung
mehr, und jeder fehlende Millimeter einen halben dazu. Die Punkte fallen
nach einer Tabelle (`KNOTEN`: bis 0,3 mm hundert, 1 mm achtzig, 2,2 mm
fünfzig, ab 8,5 mm null), je Art strenger oder milder (`MASS`: die Gerade
mal 1,5, das Fünfeck mal 0,85). Ab 92 Punkten ist ein Blatt «haargenau».

**Der Strich, wie er gewertet wird** (`schreibe`), ist nicht jede Regung des
Fingers, sondern ein Linienzug aus höchstens 48 Punkten, jeder auf ein
Zwanzigstelmillimeter gerundet: Ein neuer Punkt entsteht, sobald die Gerade
vom letzten Punkt zum Finger das dazwischen Gezeichnete um mehr als gut ein
Zehntelmillimeter verfehlt (`TREUE`). So wird er Punkt um Punkt gemeldet,
während er entsteht – im Multiplayer sehen die anderen den Strich wachsen,
und wer eine Runde anschaut, misst denselben Linienzug. Ein Strich unter
sechs Millimetern ist ein Tupfer: Er wird weggewischt und ist keine Antwort.

**Der Ablauf**: Vor jedem Blatt steht, was zu tun ist, mit einem Beispiel,
das sich selbst zeichnet (`zeichneVorschau`, ein zweites Blatt derselben
Art). Erst ein Tipp legt das Blatt hin; dann läuft die Uhr – acht, neun oder
zehn Sekunden fürs Überlegen und Zeichnen (`ZEITEN`), der Balken unter dem
Blatt. Ist sie um, zählt der Strich, wie er dasteht; ohne Strich gibt es
nichts. Die Lösung: Der Rotstift zieht die Form, feine rote Fransen zeigen,
wo der Strich daneben lag, und der Stempel mit den Punkten fällt aufs
Papier, dorthin, wo am meisten Platz ist (`stempelOrt`). Unten (quer: rechts)
liegt die Mappe: zehn Blättchen mit dem, was gezeichnet wurde, ganz klein.

Das Bild ist Canvas 2D: das Papier einmal gemalt (Korn, Schatten, Klebband),
der Strich mit einem Muster aus Graphitkorn, der Bleistift in der Hand,
solange gezeichnet wird; er kratzt hörbar übers Papier, so laut, wie er
schnell ist. Aufgezeichnet werden die Züge (`meldeZug`: Vorschau, Blatt,
jeder Punkt des Strichs, Absetzen, Zeit um) – im Turnier bekommen alle
dieselben zehn Blätter.
Prüfung 4g39: Jede Runde hat ihre zwei, vier und vier Blätter, jedes passt
aufs Blatt, und die ideale Form gibt hundert Punkte; verschoben, halb
gezeichnet oder zu klein wird gemessen, wie die Tabelle sagt; der Linienzug
folgt dem Finger auf drei Zehntelmillimeter und hat nie mehr als 48 Punkte;
in der Vorschau und gleich nach dem Hinlegen lässt sich nicht zeichnen, ein
Tupfer ist keine Antwort, die Zeit um heisst null Punkte oder der Strich,
wie er dasteht; mit der Maus entsteht der Strich unter dem Zeiger; eine
Runde in echter Zeit wird hinterlegt und angeschaut – dieselben Blätter,
dieselben Punkte je Blatt.

**Die Testrunde** von Freihand (`/freihand?alle`, im Adminbereich
«▶ Alle Aufgaben»): alle 17 Arten nacheinander, die leichten zuerst – ohne
Bestenliste und Aufzeichnung, mit dem Knopf «Überspringen». Die Mappe zeigt
die zehn, zu denen das jetzige Blatt gehört. Wie sie gebaut ist, steht bei
Kopfkino.

### Kopfkino (November 2026)

**Kopfkino** (`kopfkino.js`, `mindsEye`) – Das vierte Geschwister nach
Augenmass, Zeitgefühl und Freihand, diesmal fürs Vorstellungsvermögen: zehn
Aufgaben aus elf Arten auf einer Leinwand, der Film dazu läuft im Kopf. Erst nach der
Antwort läuft er wirklich – als Auflösung, die man sieht.

**Die elf Arten** (`BAU`), jede in drei Stufen – zuerst die sechs der
ersten Fassung:

- **Falten und lochen** (`faltenBau`): Ein Blatt aus 4 × 4 Feldern wird ein-
  bis dreimal gefaltet und dann gelocht. Anzutippen sind alle Felder, die
  nach dem Auffalten ein Loch haben (zwei, vier oder acht). Auflösung: Das
  Blatt klappt Faltung um Faltung wieder auf.
- **Würfelnetz** (`netzBau`): eines der elf Netze, gedreht und gespiegelt.
  Leicht und mittel: Welche Fläche liegt dem Stern gegenüber? Schwer: Welche
  Kante trifft auf die rote? Auflösung: Das Netz faltet sich zum Würfel
  (`netzLage` – jedes Feld dreht sich um die Kante zu seinem Nachbarn).
- **Ansicht** (`ansichtBau`): Wie sieht der Stapel aus der Richtung des
  Pfeils aus? In jeder Spalte wird angetippt, wie hoch sie ist – schwer von
  hinten, also seitenverkehrt. Auflösung: Die Kamera schwenkt in die
  Richtung und legt sich flach.
- **Dieselbe Figur** (`drehenBau`): eine Kette aus Würfeln mit Knicken in
  alle Richtungen; eine der drei (schwer: vier) Figuren darunter ist
  dieselbe, nur gedreht, die anderen sind ihr Spiegelbild. Auflösung: Die
  Figur dreht sich in die Lage der richtigen.
- **Würfel rollen** (`rollenBau`): Ein Spielwürfel rollt drei, fünf oder
  sieben Felder den Pfeilen nach – welche Zahl liegt am Ende oben?
  Auflösung: Er rollt wirklich, Kante um Kante.
- **Schnitt** (`schnittBau`, ab der mittleren Stufe): Eine Ebene durch drei
  Punkte schneidet den Würfel – wie viele Ecken hat die Schnittfläche?
  Auflösung: Die Fläche erscheint, die Kamera schwenkt um den Würfel.

Dazu die fünf der zweiten Fassung (November 2026):

- **Welcher Würfel?** (`musterBau`): ein Netz mit sechs Zeichen und drei
  oder vier Würfel, von denen genau einer daraus entsteht. Die falschen
  zeigen zwei Zeichen nebeneinander, die sich gegenüberliegen, oder
  dieselben drei verkehrt herum um die Ecke; schwer haben die Zeichen eine
  Richtung (Pfeil, Keil, Ecke), und eines ist verdreht. Was es wirklich
  gibt, rechnet `musterAnsicht` über alle 24 Lagen. Auflösung: Das Netz
  faltet sich und dreht sich in die Lage des richtigen Bildes.
- **Lücke füllen** (`lueckeBau`): Einem Würfel aus 3 × 3 × 3 fehlt ein Stück
  aus vier bis sechs Würfeln – jeder fehlende ist von einer der drei Seiten
  her zu sehen. Welches Teil passt? Die anderen haben einen Würfel
  woanders, schwer ist das Spiegelbild dabei. Auflösung: Das Teil dreht
  sich in seine Lage und fährt in die Lücke.
- **Drehkörper** (`drehkoerperBau`): Eine flache Form dreht sich um eine
  Achse – welcher Körper entsteht? Leicht die Grundkörper (Zylinder, Kegel,
  Kugel …), mittel Rohr, Ring, Sanduhr und ihre Verwandten, schwer drei
  Abschnitte aus dem Zufall gegen Körper, die auf dem Kopf stehen, eine
  Stufe statt einer Schräge oder eine Bohrung haben. Auflösung: Die Form
  dreht sich und zieht den Körper nach (`drehFlaechen`).
- **Laser und Spiegel** (`laserBau`): ein Feld aus 4 × 4 bis 6 × 6 Zellen
  mit schrägen Spiegeln, darunter solche, die nur da stehen. Anzutippen ist
  die Stelle am Rand, an der der Strahl das Feld verlässt. Auflösung: Der
  Strahl läuft durch.
- **Zahnräder** (`zahnradBau`): vier bis neun Räder – leicht eine Kette,
  dann verzweigt, schwer mit einem geraden und einem gekreuzten Riemen. Das
  goldene dreht im Uhrzeigersinn; anzutippen sind alle, die es auch tun.
  Die Zähne greifen wirklich ineinander (die Phase jedes Rades folgt aus
  der seines Antriebs). Auflösung: Das Getriebe läuft an.

Nach dem Probespielen sind vier Arten wieder herausgefallen: Würfel zählen
(aus der ersten Fassung), Würfel anmalen, Drei Schatten und Kugelbahn – und
mit den beiden Zählaufgaben die Eingabe einer Zahl (das Ziffernfeld). Die
Aufzeichnungen tragen seither die Fassung z3: Dieselbe Saat zieht andere
Aufgaben als mit z1 (sieben Arten) und z2 (fünfzehn).

Jede Runde zieht drei leichte, vier mittlere und drei schwere Aufgaben
(`PLAN`). Zuerst kommen die Arten dran, die in der Runde noch fehlen
(`aufgabenFuer`) – bei elf Arten sind es also zehn verschiedene, und eine
setzt aus.

**Gewertet wird richtig mal schnell** (`punkteFuer`): bis zu hundert Punkte
je Aufgabe, tausend im Ganzen. Eine Aufgabe hat 14, 18 oder 24 Sekunden
(`ZEITEN`); im ersten guten Drittel (`VOLL`) gibt eine richtige Antwort
alles, danach fällt es bis zum Schluss auf die Hälfte (`SPAET`) – der Balken
unter der Leinwand ist so lange golden, daneben steht, was eine richtige
Antwort jetzt gäbe. Falsch gibt nichts. Wo sich eine Antwort aus Teilen
setzt, zählt auch «fast» (`anteilFuer`): Bei den Feldern kostet jedes
falsche eines der richtigen, bei den Spalten zählt jede für sich. Ist die
Zeit um, zählt, was eingegeben ist.

**Der Ablauf** ist der der Geschwister: Vor jeder Aufgabe die Vorschau –
was zu tun ist, mit einem Beispiel derselben Art, das sich selbst auflöst –,
die Uhr läuft erst nach dem Tipp. Unten (quer: rechts) der Filmstreifen mit
zehn Bildern, eines je Aufgabe.

**Die Testrunde** (`/kopfkino?alle`, im Adminbereich der Knopf
«▶ Alle Aufgaben» im Fenster des Spiels): jede Art in jeder Stufe
nacheinander – leicht, mittel, schwer, dann die nächste Art, 32 Aufgaben
(`testAufgaben`). Zum Ausprobieren: Sie geht in keine Bestenliste, wird
nicht aufgezeichnet, und ihre Tafel nennt statt eines Rekords, welche
Aufgaben daneben gingen (`testEnde`, `showResult` mit `eintragen: false`).
`?alle=laser,zahnrad` nimmt nur diese Arten. Der Filmstreifen zeigt die
zehn, zu denen die aktuelle Aufgabe gehört. Im Turnier, im Live-Modus und
beim Zuschauen gibt es sie nicht. Oben links steht in der Testrunde der
Knopf **«Überspringen»** (game-shell.js, `ueberspringen`; auch die Taste N):
Er führt zur Vorschau der nächsten Aufgabe, ohne die jetzige zu lösen, und
nach der letzten zur Tafel; im Streifen steht dann «–». Dieselbe Testrunde
haben Freihand (17 Blätter), Zeitgefühl (24 Aufgaben – Zeitlupe und
Zeitraffer, Doppelt und Halb, die Zeiger gleich und gegenläufig, der Ball
frisch und müde, die drei Gläser je für sich) und Augenmass (18 Blätter), je
mit `?alle` und dem Knopf «▶ Alle Aufgaben» im Adminbereich. Die Prüfung
dazu (in 4g40) klickt sich in allen vier mit «Überspringen» bis zur Tafel.

**Das Bild** ist Canvas 2D mit einer kleinen Welt in drei Richtungen
(`sicht`, `buehne`, `male3d`): eine Kamera ohne Fluchtpunkt, die sich drehen
und kippen lässt; Körper werden von hinten nach vorn gemalt, jede Seite in
ihrem Licht, das immer von links oben hinter der Kamera kommt. Auf eine
Seite lässt sich zeichnen, als wäre sie flach (die Augen des Spielwürfels,
der Stern). Jede Art malt Frage, Eingabe und Auflösung selbst (`MALEN`) und
trägt ein, was sich antippen lässt (`bietet`).

Aufgezeichnet werden die Züge (`meldeZug`: Vorschau, Aufgabe, jede Eingabe,
die Antwort mit ihrer Zeit) – im Turnier bekommen alle dieselben zehn
Aufgaben.
Prüfung 4g40: Jede Runde hat ihre drei, vier und drei Aufgaben aus zehn
verschiedenen Arten; was als richtig gilt, wird auf einem zweiten Weg
nachgerechnet (das Blatt Feld für Feld nachgefaltet, das Netz zum Würfel
geschlossen, der Würfel Kante um Kante gerollt, die Ansicht aus der
Blickrichtung der Kamera vermessen, die Figur gegen ihr Spiegelbild, die
Schnittfläche in ihrer Ebene; jeder Würfel in allen 24 Lagen gegen das
Netz gehalten, die Lücke gegen die Gestalt jedes Teils, der Laser Zelle um
Zelle verfolgt, das Getriebe Rad um Rad gedreht samt Zahn auf Lücke); die
fünf Arten der zweiten Fassung lassen sich mit dem Finger lösen; die Testrunde hat jede Art in jeder Stufe der Reihe nach und
zählt nicht (Prüfung 4j: «▶ Alle Aufgaben» öffnet sie); die Punkte
fallen nach richtig mal schnell, «fast» zählt für Teile; in der Vorschau
zählt kein Tipp, ist die Zeit um, zählt die Eingabe, wie sie dasteht; was
das Bild anbietet, lässt sich mit dem Finger antippen; eine Runde in echter
Zeit wird hinterlegt und angeschaut – dieselben Aufgaben, dieselben Punkte.

### Eisstock (November 2026)

**Eisstock** (`eisstock.js`, `iceStock`) – Das fünfte Geschwister nach
Augenmass, Zeitgefühl, Freihand und Kopfkino, diesmal fürs Gefühl in der
Hand: zehn Bahnen auf dem Eis, je ein Schub. Der Stock soll mitten im Ziel
liegen bleiben; gemessen wird auf den Zentimeter.

**Der Schub** ist eine Schleuder: irgendwo aufsetzen, zurückziehen,
loslassen (`zielBeginn`, `zielZu`, `zielEnde`). Die Richtung des Zugs ist die
Richtung des Schubs, seine Länge die Kraft. Für die volle reicht ein kurzes
Stück (`view.zug`: gut ein Drittel der kürzeren Bildseite, 110 bis 220
Bildpunkte – am Handy gut zwei Zentimeter), so geht es auch nahe am
Bildrand ganz auf. Bis 80 % des Zugs wächst die Kraft gleichmässig bis 0,7
– das reicht für jede Bahn –, auf dem letzten Stück schnell bis zur vollen
(`kraftAus`, `KNIE_ZUG`, `KNIE_KRAFT`). Damit sich die Kraft trotz des
kurzen Wegs fein stellen lässt, gibt es den **Feinzug**: Wer den Finger
langsam bewegt, spannt nur zu 30 % (`FEIN`, unter `FEIN_LANGSAM` Bildpunkten
je Sekunde; ab `FEIN_SCHNELL` zählt jeder ganz). Beim Loslassen gilt, wie
zuletzt gezogen war, nicht das Zucken beim Abheben. Um den Stock zeigt ein
Bogen mit zehn Strichen die Kraft, ein kurzer Pfeil die Richtung; den Weg
zeigt nichts. Ein Zug unter `KRAFT_MIN` gilt nicht.

**Abbrechen** (`zielAbbrechen`): Während gezogen wird, zeigt ein Ring mit
einem ✕, wo der Finger aufsetzte. Zurück in den Ring, und er wird rot
(«loslassen = abbrechen») – Loslassen schiebt dann nicht. Auch ein zweiter
Finger, die rechte Maustaste oder Escape brechen ab. Kurz steht
«Abgebrochen» beim Stock, und es lässt sich neu ziehen. Mit der Tastatur:
Pfeile drehen und spannen, die Leertaste schiebt.

**Das Eis** (`schritt`) rechnet in festen Schritten, 240 je Sekunde, nur
aus Winkel und Kraft (auf Zehntausendstel gerundet, `zugVon`): Derselbe
Schub endet immer am selben Ort. Die Kraft ist das Tempo – halbe Kraft ist
ein Viertel des Wegs, volle trägt `WEIT` = 42 Meter: Voll aufgezogen
schiesst der Stock mit gut 14 m/s los (`TEMPO`) und kracht von Bande zu
Bande. Es gibt nur ein Eis, überall gleich glatt (`BREMSE` = 2,5 m/s²): Man
soll sich an es gewöhnen können. Bande und Balken
werfen den Stock zurück und nehmen ihm ein Fünftel des Tempos quer zur
Bande; die gebogene Bande (`kurven`, ein Kreisbogen) federt kaum
(`PRALL_KURVE`) – wer sie schräg trifft, schmiegt sich an und gleitet an ihr
entlang. Zwei Stöcke stossen sich wie Kugeln.

**Die zehn Arten** (`BAU`):

- leicht – **Geradeaus** und **Schräg**: nur Richtung und Kraft.
- mittel – **Über die Bande** (ein Balken quer über der geraden Linie),
  **Die Gasse** (zwischen zwei fremden Stöcken hindurch), **Anstossen** (es
  zählt der goldene Stock, den der eigene trifft) und **Die Kurve** (eine
  gebogene Bande oben in einer Ecke lenkt den Stock ums Eck ins Ziel).
- schwer – **Zwei Banden** (zwei Balken im Z, der Weg führt im Zickzack
  über zwei Banden), **Der Rückweg** (das Ziel liegt hinter einem langen
  Balken: durch die Lücke und über zwei Banden zurück), **Die Wende** (eine
  Wand mitten durchs Eis, oben eine Kehre: auf der einen Seite hinauf, auf
  der anderen hinunter) und **Über Bande anstossen** (der goldene Stock
  liegt hinter einem Balken und will über die Bande getroffen sein).

Jede Runde hat jede Art einmal: die zwei leichten, die vier mittleren, die
vier schweren (`PLAN`, `bahnenFuer`). Jede Bahn hat einen Schub mitten ins
Ziel (er steht als `tipp` dabei): bei den leichten und der Gasse der gerade,
bei **Über die Bande** der vorgerechnete Weg über die Seitenbande
(`ueberBande`). Anstossen, die Kurve und die schweren kommen aus einem
Probeschuss (`ausProbe`, `probeschuss`): erst die Geometrie (Balken,
Kurven, Stöcke), dann ein Schub, der zu ihr passt – und wo der Stock, der
zählt, liegen bleibt, ist das Ziel. Verlangt wird, was die Art ausmacht
(zwei Banden, mindestens 70° bzw. 150° an der Kurve entlang, die Bande vor
dem goldenen Stock), und ein freier Platz für das Ziel; führt die gerade
Linie dorthin, legt `sperre` einen Balken quer darüber, der dem Weg des
Probeschusses nicht in die Quere kommt.

**Gewertet wird der Abstand** des Stocks, der zählt, zur Mitte des Ziels
(`abstandVon`, `punkteFuer`): bis 3 cm hundert Punkte, bei 10 cm 92, bei
20 cm 80, bei 40 cm 62, bei 70 cm 42, bei 1,1 m 24, ab 2,3 m nichts
(`KNOTEN`). Eine Bahn hat 12, 15 oder 20 Sekunden (`ZEITEN`); ist die Zeit
um, gilt der Zug, wie er gerade gespannt ist – ohne Zug gibt es nichts.

**Der Ablauf** ist der der Geschwister: Vor jeder Bahn die Vorschau – was zu
tun ist, mit einem Beispiel derselben Art, das sich selbst spielt –, die
Uhr läuft erst nach dem Tipp, und erst dann liegt die Bahn da. Nach der
Fahrt zieht sich das Massband von der Mitte zum Stock, mit dem Abstand und
den Punkten. Unten (quer: rechts) zehn Scheiben, eine je Bahn.

**Der Löser** (`suche`, `loese`) findet für jede Bahn den besten Schub:
Führt der Tipp genau ins Ziel, ist er es. Sonst sucht er zuerst um den Tipp
(oder um die gerade Linie zum Stock, der zählt), dann immer feiner; nur wenn das
nicht ins Ziel führt, das ganze Raster. Er ist eine Folge kleiner Schritte
– das Beispiel der Vorschau verteilt sie über viele Bilder
(`beispielTakt`), damit nichts ruckelt; die Prüfung und die Vorführung
rechnen ihn in einem Zug.

**Das Bild** ist Canvas 2D von oben: die Eisfläche mit Kratzern und Glanz
in einem Rahmen aus Holz (einmal gemalt, `eisMalen`), die Ringe des Ziels
unter dem Eis, der Stock mit Stahlring und Knauf, seine Spur, Eisstaub beim
Schub und bei jedem Stoss. Hochkant liegt das Ziel oben, quer rechts
(`mitT`, `ortIn`) – gerechnet wird immer in Metern der Bahn.

Ein früheres Eisstock (Oktober 2026, `iceStone`: wischen, sechs Steine) ist
entfernt und bleibt es – `scripts/pruefen.mjs` hält fest, dass seine
Kennung, seine Seite («curling») und sein Speicherplatz nicht zurückkommen.
Dieses hier ist ein neues Spiel mit eigener Kennung (`iceStock`) und eigenem
Speicherplatz (`lernapp.icestock`); nichts Altes mischt sich unter die
neuen Bestwerte.

Aufgezeichnet werden die Züge (`meldeZug`: Vorschau, Bahn, das Zielen, der
Schub, das Ergebnis) – im Turnier bekommen alle dieselben zehn Bahnen, und
wer zuschaut, rechnet denselben Schub mit denselben Schritten.
Prüfung 4g41: Jede Runde hat ihre zwei, vier und vier Bahnen; für jede Art
gibt es einen Schub mitten ins Ziel, und derselbe Schub endet am selben
Ort; halbe Kraft ist ein Viertel des Wegs, Schnee bremst, Glatteis trägt,
Bande und Balken werfen zurück, der Hang zieht, beim Anstossen zählt der
goldene Stock; aus dem Zug des Fingers werden Richtung und Kraft; in der
Vorschau und gleich nach dem Hinlegen lässt sich nicht zielen, ein Zug, der
kaum einer ist, gilt nicht; ist die Zeit um, gilt der gespannte Zug; mit
dem Zeiger lässt sich hochkant und quer schieben; eine Runde in echter Zeit
wird hinterlegt und angeschaut – dieselben Bahnen, dieselben Punkte.

### Schwarm (November 2026): das erste Spiel in 3D

**Schwarm** (`schwarm.js`, `flockFlight`, Fassung `t2`) – Ein Starenschwarm
zieht im Abendlicht über das Meer, der Sonne entgegen; die Kamera fliegt
dicht dahinter. Die Regel: **Links lenkt nach links, rechts nach rechts,
beide zusammen ballen den Schwarm. Aufgefächert zählt er, geballt kommt er
durch.** Am Rechner lenken die Pfeiltasten oder A/D; ↓, S und die
Leertaste ballen (links und rechts zugleich auch).

Umgebaut am 12. November 2026 nach dem Muster von Tier 1 und 2. Vorher
verlor auch ein perfekter Autopilot je Lauf rund 370 Vögel und gewann
ebenso viele dazu: Der Schwarm war breiter als die Lücken, Vögel wichen von
selbst um Felsen aus, kleine Trupps kamen beim blossen Folgen des Wegs dazu
– und wer immer 2 m neben der Linie flog, machte nur 16 % weniger Punkte.
Die Bestenliste zählt nach den alten Regeln; der Admin leert sie beim
Veröffentlichen («Bestenliste leeren»). Läufe aus `t1` werden nicht mehr
abgespielt.

**Jede Reihe ist ein Tor.** Ob Felsnadeln, ein grosser Fels mitten im Weg
(drum herum, durch die Lücke zwischen ihm und einer Nadel), ein Felsbogen,
eine Felswand mit Spalt, ein Windpark oder eine Stromleitung (nur zwischen
den zwei hohen Masten ist es frei): Am freien Weg lässt jede Reihe eine
Lücke, links und rechts gleich weit (`torDazu`), und in ihrer Mitte hängt
ein goldener Ring, so gross wie das, was dort noch perfekt ist. Wer die
**Mitte des Schwarms** – ein warmer Schein zwischen den Vögeln – genau
hindurchführt (am Anfang auf 1 m, am Schluss auf 0,6 m, `PERFEKT0`/
`PERFEKT_MIN`) und dabei keinen Vogel verliert, fliegt «perfekt»: Der Ring
blüht auf, und Vögel schliessen sich an – das erste perfekte Tor in Folge
bringt 2, dann 4, 6, 8, 10 (`KETTE`). Oben links steht «Perfekt ×n». Ein Tor,
das nicht perfekt ist, bricht die Kette; daneben steht, wie weit und auf
welcher Seite («◂ 1,3 m»). Gewertet wird, wenn der letzte Vogel durch ist,
auch durch die Dicke einer Wand (`DURCH`). Vögel wachsen also nur aus Genauigkeit – und
grosse Trupps an heiklen Stellen (am Rand, hinter einem zweiten, engeren
Spalt, im Durchlass neben einem grossen Fels; `TRUPP`) kommen nur, wenn die
Mitte durch ihren Ring geht. Wer einen holt, verlässt das Tor: Die Kette
bricht.

**Was trifft, ist, was man sieht** (`trifft`). Kein Vogel weicht von selbst
aus, und keiner fliegt je über den Rand des Schwarms hinaus (`masse`): Was
beim Durchflug über den Fels hinausragt, bleibt hängen – genau dort, wo es
den Fels berührt; der Rand des Bilds glüht auf dieser Seite, und dort steht
«−23». **Trifft die Mitte des Schwarms den Fels, ist die Runde vorbei**
(«Am Fels zerschellt», wie der Körper im Felsflug). Unter einem Dutzend
Vögeln (`MINDEST`) zerstreut sich der Schwarm.

**Ballen.** Aufgefächert ist der Schwarm breit (`radiusBei`: 150 Vögel gut
17 m) und zählt: Hundert Vögel bringen alle dreissig Meter einen Punkt
(`PUNKTE_JE_100M`). Liegen beide Seiten gut eine Zehntelsekunde auf
(`BALL_VERZUG` – ein Daumenwechsel ballt nicht), zieht er sich zu einer
dichten Kugel zusammen (`ballRadiusBei`: 150 Vögel gut 3 m; `BALL_ZU`,
`BALL_LANG_ZU`), passt durch jeden Spalt – lenkt aber nicht und zählt
nicht. Loslassen fächert ihn wieder auf (`BALL_AUF`; die Länge wächst
langsamer, `BALL_LANG_AUF`, und nie so schnell, dass hinten einer
rückwärts flöge – wer durch ist, bleibt durch). Das
Können liegt im Wann und Wie lange: vorher genau ausrichten, so spät wie
möglich ballen, sofort wieder lösen und weiterlenken – wer zu früh ballt,
kommt nicht mehr zur Mitte, wer zu früh löst, lässt das Ende am Fels. Ein
grosser Schwarm zählt schneller, muss aber öfter ballen. Gelenkt wird
nicht sofort, sondern wie ein Band (`LENK_ZEIT`): Wer zu spät umlenkt,
kommt nicht mehr hinüber.

**Der Falke** (ab `FALKE_AB`, auf offenen Stücken; später zwei kurz
hintereinander). Man sieht ihn voraus kreisen, ein Ring hält ihn auch vor
dem dunklen Himmel fest, er schreit – dann legt er die Flügel an und stösst
`FALKE_STOSS` Sekunden später auf die Mitte des Schwarms. Ist der geballt,
greift er ins Leere; wer erst in den letzten `FALKE_SPAET` Sekunden geballt
hat, hat ihn «pariert» (die Kette wächst wie bei einem perfekten Tor), wer
früher ballte, war zu früh (die Kette bricht). Aufgefächert reisst er ein
Sechstel heraus (`FALKE_RAUB`). Vor der ersten Wand und vor dem ersten
Falken sagt eine Tafel einmal, was zu tun ist.

Die Runde endet nach 3600 m am Schlafplatz – hinter drei letzten
Felswänden, deren Spalten nur noch einen Ball durchlassen
(`SCHLUSS_SPALTEN`); jeder Vogel, der ankommt, zählt noch einen Punkt.
Unterwegs wird es Abend – Goldene Stunde, Sonnenuntergang, Abendrot, Blaue
Stunde, Nacht –, schneller (von 38 auf gut 70 m/s) und enger.

Wie die anderen würfelt es seine Welt aus `zufall.js`. Zuerst kommt ein
Feld Nadeln, dann ein grosser Fels, dann die erste Wand (`erstesBallen`),
danach, wie es fällt. Die Reihen eines Felds liegen in der Zeit
auseinander (`REIHE_T0`/`REIHE_T_MIN`), und von Tor zu Tor geht der freie
Weg (`wegBei`) nie weiter zur Seite, als sich in der Zeit lenken lässt –
abzüglich der Pause, in der man an einem Tor geballt ist und anfährt
(`T_PAUSE`); verlangt wird am Anfang gut die Hälfte dessen, was der
Schwarm zur Seite kann, am Schluss gut vier Fünftel (`anteilBei`,
`reichBei`). Wo ein Vogel im Schwarm fliegt, folgt aus seiner Nummer, die
Windräder drehen nach der Flugzeit, und der Falke hängt an der Strecke –
wer gleich fliegt, verliert dieselben Vögel. Aufgezeichnet werden Strecke,
Seite und Schwarmgrösse (`a`, `b`, `c`); in `c` stehen 2000 dazu, solange er
geballt ist (`GEBALLT_C`), und 0 nach dem Zerschellen. Beim Anschauen
fliegt der Schwarm denselben Weg durch denselben Abend, ballt an denselben
Stellen und ist so gross wie damals. Die Gegner fliegen als kleiner
Schwarm aus Licht mit.

Gemessen mit Autopiloten, die die Welt kennen (je sechs Welten): Wer jedes
Tor in der Mitte trifft und kurz davor ballt, kommt immer an, verliert
keinen Vogel, ist an jedem Tor perfekt und holt gut 700 Punkte – in jeder
Welt fast gleich viel (vorher schwankte derselbe Pilot zwischen 294 und 474).
Wer an jedem Tor im Mittel einen halben Meter danebenliegt, holt gut
80 %, mit knapp einem Meter gut die Hälfte, mit anderthalb Metern gut ein
Drittel; wer immer 2 m danebenfliegt, ein Viertel, wer nie ballt, ebenso.
Ein Pilot mit einer Zehntelsekunde Reaktionszeit kommt an, mit 0,15 s im
Mittel bis gut 2800 m, mit einer Viertelsekunde bis knapp 1400 m. Wer eine
knappe Sekunde zu früh ballt, kommt nicht mehr zur Mitte und zerschellt
nach rund 900 m; wer nichts tut, nach gut 400 m.
Abschnitt 4g25 in `npm run pruefen:browser` rechnet nach, dass jedes Tor
auf seiner ganzen Breite frei und der Weg lenkbar ist, und lässt diese
Piloten fliegen.

**Gezeichnet wird mit WebGL 2**, ohne Bibliothek – das Repository bleibt ohne
Abhängigkeiten. Sechs kleine Programme stehen in `schwarm.js`: der Himmel
(Verlauf, Sonne, Wolken, Berge, Mond und Sterne aus der Blickrichtung), das
Wasser, alles Feste (ein Netz je Form, viele Male gezeichnet), die Vögel (je
eine Scheibe, die zur Kamera schaut; Rumpf und schlagende Flügel entstehen
im Programm), die Seile und alles, was leuchtet. Die Spiegelung im Wasser
ist die Welt, auf den Kopf gestellt und noch einmal gezeichnet; das Wasser
legt sich darüber und lässt davon stehen, was es spiegelt – kein zweites
Bild im Speicher. Der Falke und die Gegner stehen fast ohne Dunst im Bild,
sonst verschwänden sie vor dem Abendhimmel. Zahlen und Namen liegen auf
einer zweiten Leinwand (2D) darüber. Kommen die Bilder zu langsam, zeichnet
das Spiel die Welt mit weniger Bildpunkten (`gueteTakt`), die Zahlen
bleiben scharf. Ohne WebGL 2 steht ein Satz da statt einer Welt.

Die Schrauben stehen oben in der Datei: `Z_ENDE`, `V0`/`V_MAX`, `QUER0`,
`LENK_ZEIT`/`LOS_ZEIT` (wie flink er lenkt), die des Ballens (`BALL_…`,
`GEBALLT`), `START_VOEGEL`, `MINDEST`, `PUNKTE_JE_100M`, `PERFEKT0`/
`PERFEKT_MIN` und `KETTE`, `TRUPP`, `BREIT0`/`BREIT_MIN` (die Breite der
Lücken), `SPALT0`/`SPALT_MIN` und `SCHLUSS_SPALTEN` (die Spalten der
Felswände), `T_PAUSE` und `REIHE_T0`/`REIHE_T_MIN` (wie dicht die Tore
kommen), die des Falken (`FALKE_…`), die Masse der Hindernisse – und
`ABEND`, die fünf Lichter mit Sonnenstand und Farben.

### Die Welle (November 2026)

**Die Welle** (`welle.js`, `waveRide`) – Eine riesige, durchscheinende Welle
bei Sonnenuntergang, und eine Surferin, die sie entlangfährt; die Kamera
sitzt dicht hinter ihr, wie eine Helmkamera in der Röhre. Hinter ihr bricht
die Welle – der Schaum jagt sie. Gelenkt wird in drei Richtungen: links
halten fährt die Wand hinauf (dort ist sie), rechts halten hinunter, und
wer loslässt, fährt geradeaus und sinkt dabei nur ganz langsam. Ein Finger,
der über die Mitte gleitet, nimmt die Richtung mit; liegen zwei, gilt der
zuletzt gesetzte. Am Rechner: Pfeil nach oben oder links, W, A und die
Leertaste hinauf – Pfeil nach unten oder rechts, S und D hinunter. Vor dem
ersten Druck stehen unten links und rechts die zwei Felder mit ihren
Sätzen; während der Fahrt leuchten sie leise auf, solange sie gedrückt
sind (auf einem Gerät mit Fingern immer, am Rechner nur am Anfang).

Zwei Grössen entscheiden: `h`, wie hoch sie an der Wand steht (0 das Tal, 1
die Lippe), und `d`, wie viele Meter sie vor dem Schaum ist. **Ihr Tempo ist
Schwung, der bleibt** (`physik`): Hinunter gibt der Hang das volle Tempo
(`HANG`), hinauf kostet er nur einen Teil davon (`HEBT` – die Welle hebt
mit). Darum gibt jedes Auf und Ab Schwung: Wer rhythmisch rauf und runter
pumpt, wird schneller als auf jeder Linie (gemessen gut 15 %), und wer von
hoch oben hinunterschiesst, holt sich einen Stoss Tempo. Was sie über das
Tempo ihrer Linie hinaus hat, verliert sie nur langsam (`TRAEG_SCHWUNG`) –
hoch an der Wand aber rasch (`TRAEG_HOCH`, ab `BREMS_AB`): Dort bremst es,
und dort fällt sie tiefer in die Röhre. Die Höhe stellt also die Tiefe ein,
Pumpen holt sie wieder heraus. Ganz unten im Flachen verhungert sie, unter
der Lippe geht es zäh hinauf (`ZAEH`), und wer davonfährt, dem fehlt bald
die Kraft der Welle (die Tasche: nahe am Schaum schiebt sie am stärksten).
Bringt ein Abstieg deutlich Tempo, steht kurz «Schwung!» an der Surferin;
oben links stehen unter dem Abstand ihr Tempo in km/h und Pfeile – grün
nach rechts, wenn sie dem Schaum davonfährt, rot nach links, wenn er
aufholt.

Punkte gibt es nur in der Röhre, dort, wo das Dach über ihr zu ist (`d`
unter 9 m, `ROEHRE`): je Sekunde umso mehr, je tiefer sie darin steckt
(`punkteBei`), mal die Serie – sie wächst in 30 Sekunden ohne Unterbruch von
×1 auf ×4 und beginnt neu, sobald sie die Röhre verlässt. Ganz dicht am
Schaum reisst der Sog zurück (`SOG`): Wer zu gierig ist, kommt nur mit
Pumpen wieder heraus. Verschluckt sie der Schaum (`d` unter null) oder
trägt es sie über die Lippe (`h` über 1), ist die Runde vorbei. Sonst läuft
die Welle nach 80 Sekunden am Strand aus, mit einem kleinen Bonus – und
unterwegs sinkt die Sonne von der goldenen Stunde ins Abendrot.

Wie die anderen würfelt es seine Welt aus `zufall.js`: die Abschnitte der
Welle. In einem schnellen zieht der Schaum für zwei bis vier Sekunden an, in
einem langsamen lässt er nach, später kommen kurze Doppelschläge; mit der
Zeit werden die Pausen kürzer, die Welle schneller (`C0` bis `C1`) und die
Schulter kleiner (`TASCHE_FERN`). Wo ein schneller Abschnitt kommt, läuft
voraus weisse Gischt die Lippe entlang, und oben links wandert ein roter
Strich über dem Balken auf den Schaum zu. Der Schaum hängt nur an der Zeit
(`schaumBei`), nie daran, wie jemand fährt. Schaffbar bleibt jede Welle: Wer
so gut pumpt wie ein geübter Mensch (`PUMP_IDEAL`), behält nachgerechnet
`RESERVE` Meter Luft (`ideallinie` – wo nicht, zieht der Abschnitt weniger
stark an, für alle gleich). Der Autopilot in `npm run pruefen:browser`
(Abschnitt 4g26) pumpt bis an den Strand, ein zweiter stellt mit der Höhe
seine Tiefe in der Röhre ein und holt dort ein Vielfaches der Punkte; wer
nichts tut, sinkt ins Flache und wird verschluckt. Aufgezeichnet werden
Strecke, Höhe an der Wand und Abstand zum Schaum (`a`, `b`, `c`, je mal
100), seit der neuen Steuerung in Fassung `t2`; beim Anschauen fährt die
Surferin auf derselben Welle, und die Gegner fahren als Surfer aus Licht
mit – so tief in der Röhre, wie sie damals waren.

**Gezeichnet wird wie der Schwarm mit WebGL 2**, in einem Durchgang. Die
Welle ist ein Netz, von dem jede Ecke nur weiss, in welcher Reihe und wo im
Querschnitt sie liegt; die Form entsteht im Programm aus zwei Zahlen je
Reihe (`formBei`): wie weit die Lippe überwirft und wie eng der Bogen ist –
voraus eine runde Dünung, zum Schaum hin die Röhre mit dem fallenden
Vorhang. Die Farbe des Wassers ist, was durchscheint (dünn golden, dicker
smaragdgrün, ganz dick fast nichts mehr), was sich spiegelt (der Himmel,
unter dem Dach die Röhre selbst) und der Schaum, der in Streifen die Wand
hinaufzieht. Dazu Himmel und offenes Meer in einem Programm, die Surferin,
die Spur ihres Bretts mit einem weichen Schatten darunter, Gischt, Tropfen
und Sprühnebel als weiche Scheiben – und auf der zweiten Leinwand die
Zahlen und, wenn es knapp war, Tropfen auf der Linse. Drei Klänge: die
Brandung (der Fahrtwind, in der Röhre lauter), ein hohles Rauschen, wenn
sich das Dach schliesst, und der Brecher am Schluss.

**Die Surferin** (`surferinBauen`) ist aus glatten Flächen gebaut, jede ein
Gitter aus Ringen (`netzSchreiber`, `roehre`): der Rumpf Ring um Ring vom
Becken bis zum Hals (`RUMPF` – breit in den Hüften, schmal in der Taille),
Arme und Beine als Röhren, die sich an Knie und Ellbogen rund biegen
(`gelenkLinie`; wo die Gelenke liegen, rechnet `gelenk` aus den Längen der
Glieder), Hände, Füsse flach auf dem Deck, ein Kopf mit Haar und einem
Pferdeschwanz mit Haarband. Sie trägt einen Neoprenanzug mit langen Ärmeln
und kurzen Beinen, türkis über den Schultern, an den Seiten ein Streifen in
Koralle. Das Brett: ein Shortboard von 1,86 m mit Rocker, runden Kanten,
hellem Deck mit Holzstreifen, türkisem Boden, drei Finnen, einem gerillten
Pad am Heck und einer Leash zum hinteren Knöchel (`BRETT_UMRISS`,
`BRETT_DICKE`, `BRETT_ROCKER`). Ihr Netz entsteht in jedem Bild neu aus
ihrer Haltung (`haltungBei`) – geduckt in der Röhre, beim Hinauf in den
Knien, beim Hinunter gestreckt, die Arme im Gleichgewicht, tief in der
Röhre die hintere Hand an der Wand; der Körper richtet sich gegenüber dem
Brett zur Senkrechten auf, und der Pferdeschwanz flattert im Fahrtwind und
schwingt in den Kurven nach (`haltungTakt`). Die Zahl der Ecken, die
Dreiecke, Farben und Stoffe bleiben dabei dieselben; das Programm der Figur
gibt jedem Stoff (Haut, Anzug, Deck, Boden, Haar, Finne) sein Licht und sein
Muster. Die Gegner fahren mit zwei festen Haltungen (aufrecht, geduckt) als
Licht.

Die Schrauben stehen oben in der Datei: `DAUER`, `ROEHRE`, `C0`/`C1`,
`PSI_AUF`/`PSI_AB`/`PSI_FREI` (wie steil hinauf, hinunter und wie sacht sie
ohne Lenken sinkt), `LINIE` (wie schnell die Welle in welcher Höhe trägt),
`HANG`/`HEBT` (wie viel Schwung ein Auf und Ab gibt), `TRAEG_SCHWUNG`/
`TRAEG_HOCH`/`TRAEG_SCHUB`, `ZAEH`, `TASCHE_NAH`/`TASCHE_FERN`, `SOG`,
`STEIL_OBEN`, die Punkte (`P_RAND`, `P_TIEF`, `P_HOCH`, `SERIE_VOLL`),
`PUMP_IDEAL` und `RESERVE` – und `ABEND`, die drei Lichter, sowie `FORM`,
der Querschnitt nach dem Abstand vor dem Schaum.

### Steinhüpfer (November 2026)

**Steinhüpfer** (`steinhuepfer.js`, `stoneSkip`, Fassung `t2`) – Ein
flacher Stein hüpft über einen spiegelglatten Bergsee, bei Tagesanbruch; die
Kamera fliegt hinter ihm her. Eine Regel: **Drücken, wenn der Stein aufsetzt –
und halten, so weit er springen soll.** Solange der Finger liegt, steigt der
Stein gleichmässig (`V_AUF`, nie kürzer als `HALT_MIN`, nie länger als
`HALT_MAX`); wer loslässt, dem fällt er im Bogen (`G`) aufs Wasser. Ein Tipp
trägt ihn knapp eine halbe Sekunde weit und einen halben Meter hoch, voll
gehalten gut eine Sekunde weit und gut zwei Meter hoch (`flugDauer`,
`hoeheNach`). Der erste Druck wirft ihn aus der Hand – nach derselben Regel;
einen Pendel-Wurf gibt es nicht mehr. Gezählt werden die Meter; nach 700 m
liegt das andere Ufer.

Umgebaut Ende November 2026 nach dem Muster des Dachläufers («Dachläufer auf
dem Wasser»). Vorher war der Wurf ein Zeiger, der zwischen «zu steil» und «zu
flach» pendelte, und danach ein Tipp beim Aufsetzen, der nur entschied, wie
viel Schwung blieb – Seerosen und Treibholz kosteten Schwung, Böen und Wellen
verlängerten oder stauchten den Bogen. Die Bestenliste zählt nach den alten
Regeln; der Admin leert sie beim Veröffentlichen («Bestenliste leeren»).
Läufe der Fassung `t1` werden nicht mehr abgespielt.

**Der Moment.** Das Zeichen bleibt das Spiegelbild: Stein und Spiegelbild
kommen einander entgegen, und wo sie sich treffen, setzt er auf – dort wird
gedrückt. Gilt der Druck (bis `K` daneben, am Ufer ±240 ms, draussen ±70 ms,
`fenster`), hebt der Stein ab; wie genau er sass, ändert an den Metern nichts
und wird darum seit Dezember 2026 auch nicht mehr bewertet (früher «Perfekt»,
«Gut», «Knapp» und eine Serie). Wer früher drückt, dessen Druck verfällt;
wer später kommt, dessen Stein pflügt erst durchs Wasser (`PFLUG`, mit acht
Zehnteln seines Tempos) und hebt dort ab, wohin er gepflügt ist; fehlt der
Druck ganz, versinkt er. Ein Druck kurz vor dem Aufsetzen gilt für den
nächsten Hüpfer, und wer dann noch liegt, hält ihn schon.

**Was übersprungen werden muss.** Auf der Bahn liegen Seerosenfelder (flach,
beliebig lang), Treibholz (ein Stamm quer zur Bahn), Entenfamilien, Felsen
und Ruderboote mit Fischer (`HOCH`: 8 cm bis 1,1 m). Wer darauf landet oder
hineinfliegt, ist aus (`stoesst`) – mal muss man lang halten (über ein
breites Feld, über ein Boot), mal nur tippen (eine schmale Lücke davor
treffen), und weiter draussen folgt Hindernis auf Hindernis. Die Enten auf
der Bahn fliegen zur Seite auf, sobald der Stein über sie hinweg ist. Damit
man in der Tiefe des Bilds sieht, wohin es geht, liegt auf dem Wasser ein
**Ring** (`vorschau`, `zeichneRing`): Solange der Finger liegt, wandert er
mit und zeigt, wo der Stein landet, wenn man jetzt loslässt – golden über
freiem Wasser, rot, wo er anstösst; danach bleibt er blasser dort, wo er
landen wird. Wer noch nie gespielt hat, bekommt in den ersten Hüpfern Worte
dazu und einen Ring, der sich auf die Stelle des Aufsetzens zusammenzieht.
Auf der Tafel steht, woran es lag und nach wie vielen Hüpfern.

**Der See entsteht aus dem Zufall, und er ist immer zu schaffen**
(`neueWelt`, `fuellen`): Zuerst der Weg, dann die Hindernisse. Der Weg ist
eine Folge freier Stücke Wasser. Für das nächste Stück wird ein Bogen
geplant – kurz, mittel oder lang gehalten (`plaene`) – und gerechnet, wo
landet, wer irgendwo im hinteren Teil des Stücks abhebt (weiter vorn bringt
ihn ein Tipp dorthin) oder um die Luft zu spät drückt und noch pflügt, und
auf den Plan zielt, aber um die Luft kürzer oder länger hält: Das ist das
nächste freie Stück. Was dazwischen liegt, füllen die Hindernisse; hohe
stehen nur, wo alle diese Bögen darüber hinweggehen (`bereich`), davor und
dahinter Seerosen, und ein Rand, an dem einer streift, rückt zurück. Früh
bleibt manches Stück leer und hinter dem Plan noch Wasser frei (`zugabe`),
weiter draussen nicht mehr. Die ersten 42 m (`FREI_BIS`) und die letzten
60 m vor dem anderen Ufer sind frei. Jedes Stück zieht immer gleich viele
Zahlen aus `zufall.js`, gleich zu Beginn der Runde – im Turnier haben alle
denselben See.

Schwerer wird es mit der Strecke: Der Stein wird schneller (`tempoBei`: von
11 auf gut 16 m/s), die Luft um den Weg dünner (`luftBei`: ±100 ms
nach dem freien Anfang, ±56 ms nach 200 m, ±33 ms nach 400 m, vor dem Ufer
bis ±14 ms), die Fenster für den Druck enger, und die Hindernisse rücken
zusammen (`schwereBei`). Ein genauer Spieler braucht bis zum anderen Ufer
knapp 50 Sekunden.

Ausgespielt mit nachgebildeten Spielern, die beim Aufsetzen drücken und so
lange halten, dass sie mitten auf freiem Wasser landen (die Mitte der
längsten sicheren Spanne, `sichererHalt`) – beides um dieselbe Streuung
daneben (Mitte aus je 30 Läufen):

| Streuung (Druck und Loslassen) | Meter | Zeit | |
|---|---|---|---|
| 100 ms | 105 | 10 s | meist am Druck gescheitert (zu früh, zu spät) |
| 70 ms | 203 | 17 s | |
| 50 ms | 270 | 22 s | fast nur noch auf den Seerosen gelandet |
| 35 ms | 343 | 27 s | |
| 25 ms | 441 | 33 s | |
| 20 ms | 525 | 39 s | einer von dreissig am anderen Ufer |

Das Modell kennt den Ring auf den Millimeter und zielt immer auf die beste
Spanne – wer eine Lücke falsch liest, kommt weniger weit.

Drücken und Loslassen gelten zu ihrer Zeit, nicht erst im nächsten Bild
(`ablauf`, `naechstesEreignis`); ein Bogen ist eine Formel (`neuerBogen`,
`bogenFest`), die Strecke, das Spiel und der Ring sehen dieselbe Bahn. Ein
Loslassen, das zwischen zwei Bildern vor dem Anschlag kam, gilt noch
(`amAnschlag`), ebenso ein Druck, der kurz vor dem Ende des Fensters kam.

**Gezeichnet wird wie der Schwarm mit WebGL 2**, in einem Durchgang, mit
sieben kleinen Programmen. Himmel, Wolken und die drei Bergketten entstehen
aus der Blickrichtung (`HIMMEL_FS`: jede Kette ein Grat aus dem Rauschen,
die Kante zwischen Licht und Schatten läuft vom Gipfel schräg hinab, oben
liegt Schnee, auf dem das erste Licht liegt). Unter dem Horizont trifft der
Blick das Wasser, und was es dort neigt – die Ringe des Steins (die jüngsten
sechzehn als Wellen), die Wellen um ein Boot –, verbiegt das Spiegelbild.
Ufer, Wald, Steg und Kiesel sind ein einziges grosses Netz, einmal gebaut
(`landBauen`; der See ist immer derselbe Ort), gespiegelt darunter
gezeichnet; das Wasser legt sich darüber und lässt stehen, was es spiegelt.
Dazu Schilf, die Spur der Ringe (höchstens die jüngsten 44, `RINGE_SPUR`),
die Seerosenblätter als Scheiben auf dem Wasser mit Blüten, Treibholz,
Felsbrocken (`felsNetz`), Enten und Boote als Netze mit Abzügen, Tropfen
und Licht. Unterwegs steht die Kamera höher als in der Hand und
schaut steiler hinab (`KAM_FLUG`, `NICK_FLUG`): So liegt vor dem Stein offen
auf dem Wasser, was er überspringen muss. Mit der Strecke geht die Sonne auf
(`MORGEN`: Morgengrauen, Alpenglühen, Sonnenaufgang bei gut 200 m, goldener
Morgen), und versinkt der Stein, dreht sich die Kamera um und zeigt die Kette
seiner Ringe. Gemessen im Software-Raster (SwiftShader, doppelte
Bildpunkte, bei 200 m): vorher 125 bis 148 ms je Bild, jetzt 140 bis 150 ms (die Messung schwankt mit der Last; die dichteren Hindernisse kosten etwas, Seerosenblätter und die Spur der Ringe sind dafür ausgedünnt) – auf einem echten Gerät zeichnet WebGL auf der Grafikkarte, und wird es zu langsam, zeichnet die Welt mit weniger Bildpunkten (`gueteTakt`). Zwei eigene Klänge: ein helles Plitsch bei
jedem Hüpfer (`plitsch`, mit mehr Tempo tiefer) und die Vögel am Ufer; dazu
Wurf und das Versinken aus vorhandenen.

Aufgezeichnet werden Strecke und Höhe (`a` mal 10, `b` mal 100) und in `c`
(`ortC`), wie viele Hüpfer es waren und woran die Runde endete (mal 4096);
ältere Läufe tragen dazu noch, wie der letzte Druck sass (mal 1024) und wie
oft es knapp war (mal 65536), was das Anschauen überliest. Beim Anschauen
hüpft der Stein über denselben See, hinterlässt dieselben Ringe und endet am
selben Hindernis; die Gegner hüpfen als
Steine aus Licht daneben.

Prüfung 4g29: Der See ist geordnet (die ersten und letzten Meter frei, nichts
übereinander, alle fünf Arten, weiter draussen dichter), Luft, Fenster und
Tempo folgen ihren Kurven, länger halten trägt weiter. Ein Autopilot, der
genau beim Aufsetzen drückt und auf die Mitte der sicheren Spanne hält,
erreicht in drei gewürfelten Runden das andere Ufer, auch mit dreissig
Schritten in der Sekunde; einer, der dem Weg folgt und um neun Zehntel der
Luft zu spät drückt und abwechselnd kürzer und länger hält, ebenso. Wer um
±55 ms streut, kommt nicht an; nichts tun, dauernd halten, zu früh und zu
spät drücken enden beim ersten Aufsetzen; wer immer nur tippt, landet bald
auf einem Hindernis. Leertaste und Finger werfen, halten und drücken; ein
angeschauter Lauf zeigt denselben See, dieselben Hüpfer und dieselbe Zahl.

Die Schrauben stehen oben in der Datei: `V_AUF`, `G`, `HALT_MIN`/`HALT_MAX`,
`V0`/`VMAX`/`V_WEG` (Tempo), `P0`/`P_MIN`/`K0`/`K_MIN` (Fenster),
`LUFT0`/`LUFT_MIN`/`LUFT_WEG`/`LUFT_UFER` (Luft), `SCHWER_WEG`, `FREI_BIS`,
`PFLUG`, `KNAPP_UEBER` – und `MORGEN`, die fünf Lichter.

### Eiskanal (November 2026)

**Eiskanal** (`eiskanal.js`, `iceRun`) – Eine Bobfahrt bei Nacht, aus dem
Schlitten gesehen: eine Rinne aus Eis im Flutlicht, 1400 m lang, 110 m
Gefälle, vom Starthaus (40 km/h) bis ins Ziel (bei voller Fahrt gut
130 km/h). Wer links aufs Bild hält, lenkt nach links, wer rechts hält, nach
rechts (am Rechner Pfeiltasten oder A/D; liegen zwei Finger auf, gilt der
letzte). Quer in der Rinne ist der Schlitten ein Pendel: In der Kurve drückt
ihn die Fliehkraft die Aussenwand hinauf, die Schwerkraft zieht ihn zurück,
und dazwischen schwingt er um die ruhige Linie (`linieBei`). Lenken schiebt
ihn zur Seite – und kostet Tempo, in einer schnellen Kurve mehr als auf der
Geraden. Auf den Geraden stehen niedrige Banden: Jede Berührung nimmt Tempo,
und der dritte harte Schlag (`HART`, `SCHLAEGE`) kippt den Bob. In den Kurven
wächst die Aussenwand zur Steilwand mit einer Lippe aus Licht und einem
Sonnensegel darüber; wer über die Lippe hinausschiesst, ist draussen.

Gezählt wird die Strecke – je 10 m ein Punkt, 140 im Ziel – und im Ziel die
Zeit: Jede Zehntelsekunde unter der Richtzeit (`RICHTZEIT`, 61 s) bringt
fünf Punkte dazu (`BONUS_JE_ZEHNTEL`). Eine Fahrt mit viel Lenken kommt so
auf gut 200, eine gute auf 300, die beste auf über 450. An zwei Toren steht
die Zwischenzeit gegen die eigene beste Fahrt auf diesem Gerät, grün oder
rot (die Bahn ist jedes Mal eine andere, aber immer gleich lang und gleich
steil). Oben links der Tacho, die Zeit, die Strecke und drei Kufen für die
Schläge, die der Bob noch aushält; oben in der Mitte die Ansage der nächsten
Kurve; unten auf der Haube der Querschnitt der Rinne mit dem Schlitten
darin – das Ende ist weiss, wo eine Bande steht, und orange, wo es eine
Lippe ist, ein grüner Strich zeigt die ruhige Linie.

Wie die anderen würfelt es seine Welt aus `zufall.js`: Geraden, Kurven,
S-Kurven, ein Kreisel (mit Gegenkurve, damit die Bahn sich nicht kreuzt) und
ein Labyrinth aus schnellen Wechseln, nach unten enger (`RADIUS0`/`RADIUS1`,
`UEBERGANG0`/`UEBERGANG1`) – immer genau 1400 m. Kreuzt sich ein Wurf, fehlt
ihm Kreisel oder Labyrinth oder müsste eine Wand höher sein, als sie sein
kann, wird neu gewürfelt, aus demselben Zufall. Wie hoch jede Wand ist,
folgt aus der Bahn selbst: `bahnRechnen` fährt sie einmal bei vollem Tempo
ab (`vf`, ohne Lenkkosten) mit einem Schlitten, der ruhig gegen sein Pendeln
lenkt und nur einen Teil der Lenkung braucht (die Sollfahrt, `bahn.soll`,
Schrauben `SOLL_…`). Die Wand reicht dort so hoch, wie er kommt, plus Luft:
oben 30 Grad, unten 14 (`LUFT0`, `LUFT1`, `LUFT_FORM`) – das ist die
Schraube für «schwer». Unter 16 Grad über der Bande (`STEIL`) bleibt es eine
Bande, darüber ist es eine Lippe. So ist jede Bahn ohne Bande fahrbar; der
Abschnitt 4g27 in `npm run pruefen:browser` rechnet die Sollfahrt nach, und
ein Autopilot fährt ins Ziel. Wer nichts tut, schiesst nach einem Drittel
der Bahn über eine Lippe. Aufgezeichnet werden Strecke, Lage von Rand zu
Rand und Tempo (`a`, `b`, `c`); beim Anschauen liegt der Bob Bild für Bild
dort, wo er damals lag. Die Gegner fahren als Bob aus Licht mit.

**Gezeichnet wird mit WebGL 2** wie im Schwarm, in einem Durchgang und mit
sechs Programmen: der Himmel (Nacht, Sterne, Mond mit Hof, Nordlicht, Berge
– und unter dem Horizont das Tal mit den Lichtern der Dörfer), die Bahn,
alles Feste daneben (Tannen, Masten, Tore), der Bob, der Schneefall und
alles, was leuchtet. Die Bahn ist ein einziges Netz entlang ihrer Raumkurve,
einmal je Runde gebaut (`bahnNetz`): Jede Ecke weiss, wo sie im Querschnitt
liegt und woraus sie ist – Eis, Bande oder Lippe, Schnee, Sonnensegel,
Tafel. Die Flutlichter hängen alle 24 m mitten über der Bahn; wo die
nächsten drei sind, folgt darum aus der Strecke allein, und Licht und Glanz
entstehen je Bildpunkt, ohne dass ein Licht übergeben wird. Auf dem Eis ist
der Glanz in Fahrtrichtung gestreckt: Die Lichter ziehen als Streifen über
die Wände, dazu Kufenrillen, Reif, Fugen, die vorbeifliegen, und zwei blanke
Spuren entlang der Sollfahrt – sie zeigen die Linie. Die Kamera sitzt im
Schlitten und rollt mit der Lage in der Rinne; unten im Bild die Haube, in
deren Lack die Flutlichter wandern. Die Flocken des Schneefalls ziehen mit
dem Tempo Striche. Kommen die Bilder zu langsam, zeichnet das Spiel die Welt
mit weniger Bildpunkten (`gueteTakt`). Vier Klänge, alle aus vorhandenen:
die Kufen auf dem Eis und der Fahrtwind als Kulissen, die mit dem Tempo
gehen, ein dumpfer Schlag an der Bande und der Sturz.

Die Schrauben stehen oben in der Datei: `LAENGE`, `GEFAELLE`, `ROHR`,
`BANDE`, `STEIL`, `LUFT0`/`LUFT1`/`LUFT_FORM`, die Fahrt (`V_START`, `ROLL`,
`LUFT_W`, `GRIFF`, `DAEMPFUNG`, `LENK_KOSTEN`), die Bande (`HART`, `SANFT`,
`BANDE_FEST`, `BANDE_JE`, `SCHLAEGE`) und die Punkte (`RICHTZEIT`,
`BONUS_JE_ZEHNTEL`).

### Felsflug (November 2026)

**Felsflug** (`felsflug.js`, `cliffFlight`) – Im Wingsuit durch eine
Alpenschlucht, im Morgenlicht; die Kamera fliegt dicht hinter und über dem
Flieger und legt sich mit ihm in die Kurve. Wer links aufs Bild hält, zieht
nach links, wer rechts hält, nach rechts (am Rechner Pfeiltasten oder A/D;
liegen zwei Finger auf, gilt der letzte); die Höhe hält der Flieger von
selbst. Er steht auf einer Felsnadel, und der erste Druck ist der Absprung.
Die Schlucht windet sich talwärts, und es wird immer schneller: von 130 auf
250 km/h (`V0`, `V_MAX`). Im Weg stehen Felsnasen, die aus der Wand ragen,
Felstürme mitten in der Schlucht (links oder rechts vorbei, später zwischen
zweien hindurch), eine Klamm, in der beide Wände an den Weg heranrücken,
Felsbögen, eine Steinbrücke mit Pfeilern, Tannen auf Felsbändern – und ein
Massiv, das die Schlucht teilt: auf einer Seite breit, auf der anderen ein
Spalt. **Der erste Kontakt beendet die Runde**; es zählt der Körper
(`KOERPER`), nicht die Flügelspitze.

Seit November 2026 ist die Schlucht auf Flughöhe ein **Gang**: Die Wand steht
nur wenige Meter neben dem freien Weg (`gangBei`, `LUFT0`, `LUFT_MIN`) und
folgt ihm in jede Kurve; darüber öffnet sich die Schlucht. Vorne ist der Gang
gut 20 m breit und biegt in weiten Bögen, ab `ENG_AB` (220 m) wird er
enger und kurviger, und ab `ENG_VOLL` (2600 m) ist er Wand an Wand kaum
mehr acht Meter breit und schlägt Haken: Serpentinen (`kurven`), dichtere
Hindernisse, kurze Pausen, und der Weg verlangt gut zwei Drittel dessen, was
der Flieger zur Seite kann (`engeBei`, `anteilBei`). Der Flieger ist ein Mensch im
Wingsuit (`fliegerNetz`): Helm mit Visier, Gurtzeug, Handschuhe und Schuhe,
die Flügel Zelle an Zelle; sein Netz entsteht in jedem Bild neu aus seiner
Haltung (`fliegerPose`) – er steht auf der Kanzel, breitet im Absprung Arme
und Beine aus, nimmt in der Kurve den inneren Arm zurück, der Stoff zittert
im Fahrtwind, und am Schirm greift er nach den Leinen.

Gezählt wird die Nähe zum Fels. Fliegen allein bringt einen Punkt je Sekunde
(`GRUND`). Wer näher als viereinhalb Meter an Wand, Turm, Pfeiler oder Tanne
vorbeizieht (`NAH`), bekommt mehr – je näher, desto steiler mehr, bis
sechsmal so viel unter anderthalb Metern (`GANZ_NAH`, `NAH_MAL`, `NAH_HOCH`). Dazu
die Serie, die als Zahl am Flieger steht: Sie steigt, solange der Fels nah
ist, bis ×1,6 (`SERIE_MAX`), und fällt, wenn man in der Mitte fliegt. Wer an
einer Nase, einem Turm, einem Pfeiler, einer Tanne oder durch einen Bogen
näher als 2,2 m vorbeikommt, fliegt «haarscharf» und bekommt 3 bis 8
Punkte mal die Serie (`HAAR`, `HAAR_PUNKTE`) – ein Ruck, und die Zeit hält
für einen Wimpernschlag den Atem an. Wer statt der breiten Seite den Spalt
neben einem Massiv nimmt, bekommt 12 mal die Serie (`SPALT_PUNKTE`). Nach
4300 m (`Z_ENDE`, 85 Sekunden) öffnet sich das Tal: Schirm auf, Landung auf
der Wiese, 30 Punkte dazu (`LANDE_PUNKTE`). Dorthin kommt nur, wer die Haken
am Schluss vorausahnt – ein Pilot mit gut einer Zehntelsekunde Reaktionszeit
schafft im Mittel rund 2600 m, mit einer Fünftelsekunde rund 2000 m (vorher
landeten beide meist im Tal). Um ein Massiv herum geht der Gang über gut
hundert Meter in die offene Seite über – rückte die Wand auf einmal heran,
stünde sie quer im Weg.
Den Fels sieht und hört man kommen: Auf seiner Seite glüht der Rand des
Bilds, Windstreifen ziehen dort vorbei, Staub und Steinchen lösen sich von
der Wand, und ein Rauschen wird lauter.

Wie die anderen würfelt es seine Welt aus `zufall.js`. Zuerst entsteht der
freie Weg (`wegBei`): Punkt für Punkt nie weiter zur Seite, als sich in der
Zeit lenken lässt – die Biegung der Schlucht selbst ist eingerechnet
(`reichBis`), verlangt wird am Anfang die Hälfte dessen, was der Flieger
zur Seite kann, am Schluss knapp drei Viertel (`anteilBei`). Darum herum
stellen die Abschnitte ihre Hindernisse, und auf der Breite `breiteBei(z)`
(von 9,5 m auf 5 m, `BREIT0`/`BREIT_MIN`) steht am Weg nichts: Die Wände
weichen dort zurück (`backe`), ein Turm wird schlanker (`raeumeWeg`). Die
Wände sind zwei Reihen von Knoten, alle vier Meter einer (`wandL`, `wandR`):
Dort steht der Fels auf Flughöhe, und genau diese Knoten sind auch Ecken
des gezeichneten Netzes – was man sieht, ist, woran man anstösst. Der
Abschnitt 4g28 in `npm run pruefen:browser` geht den Weg Meter für Meter ab
(frei auf seiner Breite, nie zu steil, hinten eng und hakig), ein Autopilot,
der die Kurven vorausnimmt, folgt ihm bis ins Tal, und wer nichts tut,
prallt nach rund zehn Sekunden an. Aufgezeichnet
werden Strecke, Seite und Schräglage (`a`, `b`, `c`; nach dem Aufprall
steht in `c` die Zahl 314; Fassung `t2` seit dem Gang); beim Anschauen
fliegt der Flieger denselben Weg durch dieselbe Schlucht. Die Gegner fliegen
als Flieger aus Licht mit.

**Gezeichnet wird mit WebGL 2** wie im Schwarm, in einem Durchgang und mit
sieben Programmen: die Wände, der Bach, alles Feste (ein Netz je Form, viele
Male gezeichnet: Türme, Brocken, Tannen, Pfeiler, der Flieger, sein Schirm),
der Himmel (danach – nur dort, wo noch nichts steht), die Bänder (Rauchfahne,
Windstreifen, Seile, Wasserfälle, Sonnenstrahlen), die Scheiben (Staub,
Lichter) und die Dohlen. Die Schlucht entsteht laufend in Kacheln von 64 m
(`kachelBauen`): je Seite ein Gitter vom Bachbett über das Ufer und die Wand
bis hinauf auf die Schulter des Bergs, dazu die Flanken eines Massivs und
das Band des Bachs; 22 Kacheln liegen im Speicher und werden mit einem
Aufruf gezeichnet. Wohin eine Fläche schaut, rechnet das Programm aus ihren
Ecken (kantig, wie gebrochener Fels); die Schichten, das Gras auf den
Bändern und der Schnee weiter oben folgen aus Höhe und Neigung. Wie viel
Sonne eine Ecke bekommt, wird beim Bauen der Kachel ausgerechnet
(`sonneBei`: ein Strahl zur Sonne, Stück um Stück über das Gelände) – so
liegt die eine Wand im warmen Licht und die andere im blauen Schatten, und
wo die Schlucht zur Sonne hin biegt, fällt das Licht bis auf den Bach.
Dunst macht Fernes hell, zur Sonne hin golden. Hochkant gehört die Höhe
den Wänden. Kommen die Bilder zu langsam, zeichnet das Spiel die Welt mit
weniger Bildpunkten (`gueteTakt`). Fünf Klänge, alle aus vorhandenen: der
Fahrtwind und das Rauschen des Felsens als Kulissen (die eine geht mit dem
Tempo, die andere mit der Nähe), ein Zischen bei «haarscharf», der Aufprall
und der Schirm.

Die Schrauben stehen oben in der Datei: `Z_ENDE`, `V0`/`V_MAX`,
`QUER0`/`QUER_ZU` und `TRAEG_AN`/`TRAEG_AB` (wie flink er zur Seite zieht),
`BREIT0`/`BREIT_MIN` (die Breite des freien Wegs – die Schraube für
«schwer»), die Punkte (`GRUND`, `NAH`, `GANZ_NAH`, `NAH_MAL`, `NAH_HOCH`,
`SERIE_…`, `HAAR`, `HAAR_PUNKTE`, `SPALT_PUNKTE`, `LANDE_PUNKTE`) und in
`abschnitt()`, ab wann welches Hindernis vorkommt.

### Kranhafen: jedes Schiff ein Auftrag (November 2026)

**Kranhafen** (`kranhafen.js`, `craneHarbor`, Fassung `z2`) – Das Spiel
bleibt ein Tipp: Der Container pendelt, die Laufkatze fährt, das Schiff
schaukelt, ein Tipp lässt los, und ein Container im Wasser beendet die
Runde. Neu ist, was die Schiffe wollen: Jedes bringt einen **Auftrag**,
schon das erste – jeder der fünf einmal in gewürfelter Reihenfolge, dann
ein Schiff zum Durchatmen, das nur gestapelt werden will, dann wieder alle
(`auftragsFolge`, aus `zufall.js` – im Turnier für alle dieselben; bis zum
13. November wollten die ersten zwei Schiffe nur gestapelt werden). Ist das
erste Schiff eine Eilfracht, läuft ihre Uhr erst ab dem ersten Tipp
(`fristAb`):

| Auftrag | Was er verlangt |
|---|---|
| Hochhaus | neun, später zehn Container auf einen Stapel (bisher höchstens acht); hängt der Stapel hoch, hängt der Container tiefer (`FALL_MIN`, `SEIL_MIN`) |
| Treppe | drei Stellplätze, Umrisse für 1 – 2 – 3 (später 2 – 3 – 4), auf- oder abwärts |
| Sortieren | zwei, später drei Stellplätze mit Farbflagge (rot, blau, grün, gelb, lila – `SORTIER_FARBEN`); jeder Container auf den Platz seiner Farbe |
| Eilfracht | fünf oder sechs Container, bevor die Uhr abläuft (gut zwei Sekunden je Container) – sonst legt das Schiff halbvoll ab |
| Gefahrgut | Container mit Warnraute: Eine knappe Landung an der Kante ist hier schon daneben |

Beim Einlaufen springt unten auf dem Wasser ein **Frachtbrief** auf
(Schiff, Auftrag, ein Satz, was er bringt) und ist wieder weg, bevor der
erste Container frei ist; am Vormast weht ein Wimpel mit dem Zeichen des
Auftrags, oben links steht er neben dem Schiff, mit dem Bonus, der noch zu
holen ist, und bei der Eilfracht mit der Uhr (die letzten drei Sekunden
zählen hörbar herunter).

**Gezählt werden Punkte**, nicht mehr Container: Jeder Container zählt 1,
perfekt 2, perfekt in Folge 3 und 4 (`PERFEKT_MAX`). Ein erfüllter Auftrag
gibt beim Ablegen 5 dazu (`BONUS`), makellos – jeder Container perfekt –
10 (`BONUS_MAKELLOS`). Wer einen Container falsch hinstellt, verpatzt den
Auftrag: Er bleibt stehen, das Schiff legt trotzdem ab, nur ohne Bonus. Die
Bestenliste zählte bis dahin Container – der Admin leert sie beim
Veröffentlichen («Bestenliste leeren»); alte Läufe (Fassung `z1`) werden
nicht mehr abgespielt.

**Mehrere Stellplätze.** Die Schiffe für Treppe und Sortieren sind länger
(eine Luke je Platz, `SPALTE_P` auseinander, `schiffMalen`) und schaukeln
weniger weit; die Laufkatze fährt langsam über alle hinweg, welcher Platz
es wird, entscheidet der Augenblick des Loslassens. Wo ein Container
aufschlägt, rechnet `kontakt()`: auf dem Höchsten, was unter ihm liegt und
sich mit ihm überschneidet – Luke oder Container (`auflagen()`). Wie auf
einem echten Containerschiff halten Zellführungen die Stapel gerade: Ein
Container steht höchstens `FUEHRUNG` neben der Mitte seines Platzes; wer
seitlich an einen Stapel stösst oder auf dessen Kante keinen Halt findet,
rutscht daran entlang in den Schacht daneben (`fallBisKontakt`). Ins
Wasser geht dort nur, wer ganz aussen am Schiff vorbeifällt. Ohne die
Führungen lehnten ungenaue Stapel in den Platz daneben und sperrten ihn.
Berührt wird nur, was auch auf seiner Höhe ist: Wer tiefer fällt als die
Unterkante eines Stapels, ist an ihm vorbei (bis zum 13. November prallte
ein Container dort noch ab und fiel unsichtbar ewig weiter – es kam kein
neuer). Dazu wacht `waechter()`: Fehlt im Spiel der Container, hängt sofort
ein neuer da; fällt einer länger als fünf Sekunden, ist er daneben. Ein
Fehler in einem Bild hält die Schleife nicht mehr an, und nach der
Zurück-Geste oder aus dem Hintergrund läuft sie wieder (`weiterLaufen`).

Zuschauen und Anschauen: Jeder Zug sagt den ganzen Stand – Schiff,
Container, Stellplatz, wo er steht, die Punkte danach (siehe `meldeZug`).
Legt die Eilfracht ab, weil ihre Zeit um ist, sagt es ein eigener Zug
(`c` endet auf 3) – oder, wenn es nach einer Landung geschieht, derselbe.

Die Prüfung 4g15 spielt mehrere Häfen über vierzehn Schiffe (die Folge:
fünf Aufträge, ein Schiff zum Stapeln, wieder fünf): Ein genauer
Autopilot erfüllt jeden Auftrag makellos (die Eilfracht in ihrer Zeit) und
findet für jeden Container in höchstens acht Sekunden einen Augenblick; ein
ungenauer erfüllt ebenso jeden; ein falsch sortierter Container verpatzt
genau seinen Auftrag; eine Eilfracht, die man verstreichen lässt, legt
leer ab; ein Container neben einem Stapel unter dessen Unterkante ist
daneben, auch mit Wind gegen den Stapel; ein fehlender wird ersetzt; und ein
Fehlwurf beendet die Runde.

### Nach zwei Turnierabenden (November 2026)

Neun Leute, zwei Abende, ein Turnier mit Link und ein Multiplayer mit acht
Geräten. Vier Dinge daraus:

**Auf iPhone und iPad ruckelte es** – in Safari wie in Chrome, am stärksten
im Lianenschwung; auf Android lief alles flüssig. Auf Apple-Geräten ist
jeder Browser WebKit, und WebKit rastert eine Leinwand (canvas 2D) Bild für
Bild auf dem Prozessor. Das kostet nach Bildpunkten, und die Spiele malten
mit bis zu 2,5 je CSS-Pixel. Mit Rastern auf dem Prozessor gemessen braucht
der Lianenschwung bei 2,5 rund 10 ms je Bild, bei 2 rund 6 ms; Drift-Rennen,
Höhlenfahrt, Planetenhüpfer, Froschsprung, Windschichten und Tunnelflug
liegen ähnlich hoch oder höher.
Darum misst jedes Spiel seine Leinwand jetzt mit der Bühne
(`game-shell.js`):

- `bildpunkte(cssW, cssH, obergrenze)` – auf iPhone und iPad höchstens 2
  Bildpunkte je CSS-Pixel und höchstens 2,2 Millionen insgesamt (für das
  grosse iPad), sonst wie bisher. Dazu die Güte: Während einer Runde (Bühne
  in «play») misst die Bühne die Abstände der Bilder; liegen sie über gut
  eine Sekunde im Mittel über 24 ms, malt jede Leinwand mit einem Fünftel
  weniger Bildpunkten je Richtung, bis auf 0,6 – wie es zwölf Spiele schon
  selbst tun (`gueteTakt`), jetzt für alle.
- `geraetDpr()` – nur die Obergrenze für Apple, für die zwölf Spiele mit
  eigenem `gueteTakt`.

Dazu liefen in zwanzig Spielen die Ringe des Hinweises vor dem ersten
Druck (`-tipp-fuell`, `-tipp-ring`) unsichtbar weiter, die ganze Runde
lang; WebKit rechnet solche SVG-Animationen nicht auf der Grafikkarte. Sie
halten jetzt an, sobald die Runde läuft (`styles.css`, bei `.cm-time`).
Geprüft ist das nur in Chromium mit Rastern auf dem Prozessor – auf einem
iPhone selbst hat es noch niemand gesehen.

**Wo hält der Zug?: alle zwischen 84 und 86.** Je Zahl gab es nur die
Zehner-Stufen 0 bis 10, und nach zehn Zahlen lagen fast alle gleichauf.
Jetzt gibt es bis 100 je Zahl, also bis 1000 je Runde: Die Zehner sind die
alten Bänder, die Einer sagen, wo im Band die Lok hielt (`punkteFuer`,
stetig zwischen den Grenzen). Über dem Gleis steht dazu «Zahl 3 von 10»,
die erledigten Punkte sind hell. Die Aufzeichnungen tragen die Fassung
`z2`; Läufe von vorher werden nicht mehr abgespielt, und ihre Punkte (bis
100) stehen in der Bestenliste unter allen neuen – der Admin leert sie
beim Veröffentlichen («Bestenliste leeren»), in einem laufenden Turnier
auch dort (siehe Der Adminbereich, Die Bestenliste eines Spiels im
Turnier).

**Ein Druck kam nicht an** – im Multiplayer, im Slalom und im Tunnelflug,
je bei einem Spieler: Wer im Countdown schon drückte, dessen Finger
verschluckte die Sperre (siehe Multiplayer, Eine Runde).

**Die Wahl der Spiele beim Anlegen eines Multiplayers** stand in der
Reihenfolge, in der die Spiele dazukamen – unter fünfzig war keines zu
finden. Jetzt nach Tier und Alphabet (siehe Multiplayer, Anlegen).

### Gratwanderung (November 2026)

**Gratwanderung** (`gratwanderung.js`, `ridgeRun`) – Ein Steinbock rennt über
einen schmalen Grat hoch über dem Nebelmeer. Der Grat läuft im Zickzack, der
Steinbock immer schräg; eine Regel: Ein Tipp wechselt die Richtung. Wer die
Kehre verpasst, rennt über die Kante und stürzt. Jede Kehre gibt einen Punkt,
eine perfekte zwei, jede weitere perfekte in Folge drei – perfekt ist, wer
nach der Kehre mitten auf dem Grat läuft (`PERFEKT`). Wer zu früh oder zu
spät wendet, läuft näher an einer Kante weiter und hat an der nächsten Kehre
weniger Luft. Auf der Tafel: Kehren, davon perfekt, Meter.

Schwerer wird es mit der Strecke, nicht mit der Uhr: schneller, schmaler
(`HALB0` bis `HALB_MIN`), die Kehren dichter – einzeln, als Traverse oder
als Treppe im Takt (`laengeFuer`). **Das Tempo hat keine Obergrenze**
(seit dem 1. Dezember 2026, auf Wunsch): Zum Anstieg von `V0` gegen
`V_MAX`, der den Anfang trägt, kommt ein zweiter, der erst langsam anläuft
und dann ungebremst weiter steigt (`V_STEIG`, `V_KNIE`). Vorher näherte sich
das Tempo 256 Einheiten je Sekunde und blieb dort; nach einem Kilometer
wurde es kaum noch schwerer. Das Fenster für eine Kehre ist am Start 170 ms
vor und nach dem besten Moment, nach 200 Metern gut 100, nach 400 Metern
75, nach einem Kilometer 46, nach zwei 32, nach drei 25, nach fünf knapp 20
– und es wird immer enger, bis eine Kehre so gut wie unmöglich ist.

Ausgespielt mit einem nachgebildeten Spieler, dessen Tipp je Kehre einmal
um den besten Moment streut (bei einer Tanne allein zielt er ein Stück von
ihr weg), je 30 Läufe, Median:

| Streuung | Kehren | Meter | Sekunden | woran es meist lag |
|---|---|---|---|---|
| 130 ms | 2 | 62 | 4 | Kante |
| 90 ms | 7 | 161 | 10 | Kante |
| 60 ms | 12 | 272 | 16 | Kante |
| 40 ms | 20 | 439 | 23 | Kante, Tanne |
| 25 ms | 35 | 835 | 38 | Tanne, Kante |
| 15 ms | 67 | 1794 | 66 | Kante, Tanne |

Der Nebel ist darin nicht enthalten – der nachgebildete Spieler kennt den
Grat; wer ihn erst sehen muss, hat es im Nebel schwerer.

**Der Felsturm.** Jedes achte Stück (das 8., 16., 24. …, `FELS_JE`) ist
breiter, und an seinem linken oder rechten Rand steht ein Felsturm – über
die Mitte hinaus (`felsFuer`). Vorbei kommt nur, wer schon die Kehre davor
früh oder spät nimmt und so in der Gasse daneben läuft; dort ist dann auch
«perfekt» (`ziel`), und dort verläuft die alte Fährte. Am Anfang ist das
Stück gut doppelt so breit wie ein gewöhnliches und die Gasse so breit wie
ein ganzes gewöhnliches Stück, später schrumpfen beide (`FELS_BREIT0/1`,
`FELS_GASSE0/1`: am ersten Fels ±100 ms, nach einem Kilometer ±40). Der
Abstand ist fest, damit es fair bleibt; gewürfelt ist nur die Seite. Das
Stück ist lang, der Fels steht in seiner Mitte, und davor und danach liegt
ein ruhiges Stück – keine Treppe führt in den Fels. Breit ist es von seiner
Kehre bis zur nächsten, beide eingeschlossen; das Stück davor weitet sich
auf seinem letzten Teil, das danach verengt sich auf seinem ersten. Begehbar
ist seither genau, was gemalt ist (`randBei`: von Station zu Station
gerade). Wer in den Fels rennt, prallt zurück und bleibt im Schnee liegen
(`prall`).

**Die Tannen** (seit dem 1. Dezember 2026). Genau zwischen zwei Felsen –
auf dem 12., 20., 28. … Stück (`TANNE_JE`, `TANNE_AB`, ab `TANNE_ERST`) –
stehen verschneite Tannen (`tanneFuer`, `zeichneTanne`). Die ersten zwei
Mal steht eine allein, ganz links oder ganz rechts am Rand: Sie ragt bis
`TANNE_RAND0` (später `TANNE_RAND1`) der halben Breite an die Mitte heran
und verbietet so die eine Seite – wer an der Kehre davor auf ihrer Seite
landet (zu früh oder zu spät, je nach Seite), rennt hinein. Ab dem 28. Stück
(`TANNE_DOPPEL`, dort immer, danach an der Hälfte bis drei Vierteln dieser
Stücke) stehen zwei auf gleicher Höhe, links und rechts: Zwischen ihnen
bleibt eine Gasse von ±`TANNE_GASSE0` bis ±`TANNE_GASSE1` der halben Breite
um die Mitte – durch kommt nur, wer genau in der Mitte läuft, und
«perfekt» liegt immer darin. Am ersten Doppel (rund 600 m) sind das gut
±30 ms statt ±60 für eine gewöhnliche Kehre. Die Tannen stehen so weit von
beiden Kehren, dass auch die späteste Kehre davor und die früheste danach
vor bzw. hinter ihnen liegt; gezählt wird, ob ein Rechenschritt die Tanne
überstreicht (`hindernisBei`), damit auch bei hohem Tempo keiner durch sie
hindurchrennt. Gewürfelt sind Seite, einzeln oder zu zweit und wo im Stück
sie stehen; der Rhythmus ist fest. Wer hineinrennt, prallt zurück wie am
Fels, und von der Tanne rieselt Schnee.

**Der Nebel** (seit dem 1. Dezember 2026). Zwischendurch ziehen Nebelbänke
aus dem Nebelmeer über den Grat (`nebelBis`, `dichteBei`): die erste nach
gut 170 m (`NEBEL_ERST`) und nur zwei Sekunden Lauf lang, danach länger –
nach einem Kilometer sechs bis neun Sekunden (`NEBEL_LANG0/1`) – und mit
kürzeren Pausen (`NEBEL_PAUSE0/1`), an beiden Enden über gut eine halbe
Sekunde dichter werdend. Wer in einer Bank läuft, sieht den Grat noch
`NEBEL_SICHT0` (am Anfang 1,6 Sekunden) bis `NEBEL_SICHT1` (später 1,15
Sekunden) voraus klar, beim eigenen Tempo; dahinter verschwimmt er und ist
bei knapp dem Doppelten weg. Felstürme und Tannen ragen aus dem Nebel: Sie
sieht man doppelt so weit, als blasse Umrisse – rechtzeitig für die Kehre
davor. Gerechnet wird, wie viel Nebel zwischen dem Steinbock und jeder
Stelle voraus liegt (`nebelMessen`, einmal je Bild); was ganz im Nebel
liegt, wird gar nicht gemalt, und Himmel, Ketten und Meer bekommen die
Farbe des Nebels (`vernebelt`) – kein Schleier über dem ganzen Bild, nur
andere Farben. Gegner voraus verschwinden im Nebel mit, sonst verrieten sie
den Grat. Der Nebel ist nur Bild: Wo seine Bänke liegen, folgt aus einer
eigenen Zahl der Saat – im Turnier und beim Zuschauen derselbe Nebel. Die
Bildzeit ist dabei nicht gestiegen (im selben Lauf mit Rastern auf dem
Prozessor gemessen, alt gegen neu: hoch 11,6 gegen 9,5–10,1 ms, quer 9,0–9,7
gegen 8,3–8,7 ms bei 400 m).

Ein Tipp gilt zu seiner Zeit, nicht erst im nächsten Bild: `tippen` rechnet
die Strecke bis zum Zeitstempel des Tipps nach (`voraus`), bevor gewendet
wird. Bei einem Fenster von 60 ms wäre ein Bild mehr oder weniger sonst ein
Viertel davon – und ein Gerät mit 120 Bildern je Sekunde im Vorteil.

Das Bild: von hinten oben auf den Grat, wie er sich in die Ferne schlängelt
– eine Bergflanke aus Flächen, auf einer Seite im Licht, auf der anderen im
Schatten, darunter das Nebelmeer, am Horizont vier ferne Ketten. Gerechnet
wird in drei Richtungen und mit einer Kamera projiziert (`proj`,
`kameraStellen`); gemalt von hinten nach vorn, Scheibe um Scheibe
(`zeichneScheibe`), dazwischen die Reihen des Nebelmeers (`zeichneReihe`).
Weit weg ist jede Flanke nur noch eine Fläche (`GROB_AB`), und eine Reihe
Wolken ist ein einziger Umriss statt vieler Kreise – beides, damit es auf
dem iPhone flüssig bleibt (gemessen: gut 6 ms je Bild quer, 8 hoch, mit
Rastern auf dem Prozessor). Unterwegs wandert der Tag (`ZEITEN`, alle
`TAG_WEG` Meter): Morgenrot, Tag, Abendrot, Nacht mit Vollmond und
Polarlicht – und das Licht wandert mit, von links über oben nach rechts.
Vor dem ersten Tipp steht die Kamera tief hinter dem Steinbock neben dem
Gipfelkreuz, der Himmel füllt fast das halbe Bild; mit dem Start steigt sie
auf (`state.blick`). An jeder zehnten Kehre steht eine Fahne mit ihrer Zahl.

Aufgezeichnet werden der Ort (quer, voraus) und die Richtung: Gegner rennen
als Steinbock aus Licht mit, und ein angeschauter Lauf steckt mit seiner
Saat denselben Grat (Fassung `t3` seit Tannen, Nebel und Tempo ohne
Obergrenze, `t2` seit es die Felstürme gibt; ältere Läufe gehören zu einem
anderen Grat und werden nicht mehr gezeigt). Sechs Klänge, alle aus vorhandenen: Wind
und Hufe als Kulisse, ein Klack je Kehre, ein Pling für die perfekte, Sturz
und Fall. Prüfung 4g42: Ein Autopilot nimmt auf vier Graten bis 1500 m jede
Kehre perfekt; wer nichts tut, zu spät oder mitten im Stück wendet, stürzt;
spät im Fenster gibt einen Punkt statt zwei. Die Felstürme stehen genau auf
jedem achten Stück und auf beiden Seiten; wer dort in die Mitte einbiegt,
prallt hinein, wer am Rand der Gasse läuft, kommt vorbei – und ein Lauf, der
am Fels endet, endet auch beim Zuschauen dort. Die Tannen stehen genau auf
dem 12., 20., 28. … Stück, erst allein, ab dem 28. auch zu zweit, auf beiden
Seiten und weit genug von den Kehren; wer auf die Seite einer Tanne einbiegt
(allein oder zu zweit), rennt hinein, wer daneben, knapp vor ihrem Rand oder
zwischen zweien läuft, kommt durch. Das Fenster wird immer enger (nach 4 km
unter 25 ms). Die erste Nebelbank beginnt nach 170 m und ist kurz, die
späteren sind mehr als doppelt so lang; mitten in einer Bank ist der Grat
eine Sekunde voraus noch ganz klar und bei gut zwei Sekunden weg, Fels und
Tannen doppelt so weit noch ganz klar.

### Kaminfeger (November 2026)

**Kaminfeger** (`kaminfeger.js`, `chimneySweep`) – Eine enge Gasse in einer
Winternacht, zwei unendlich hohe Häuser, dazwischen der Mond. Ein Kaminfeger
hängt an der Wand und rutscht langsam ab; eine Regel: Ein Tipp, und er
springt an die Wand gegenüber – immer im selben Bogen, anderthalb Stockwerke
höher (`HUB`). Der Moment des Absprungs entscheidet also, wo er aufsetzt, und
an den Wänden hängen Laternen, Wirtshausschilder, Balkone, Fahnen,
Fensterläden, Blumenkästen, Wäsche, Stechpalmen, ein Ofenrohr, ein Vogelhaus
– und auf manchem Sims sitzt eine Katze (elf Arten, `ARTEN`). Wer etwas
berührt – darauf landet oder hineinrutscht –, stürzt. Von unten steigt
der Rauch und holt ein, wer zu lange hängt. Gezählt werden die Meter.

Die Gasse entsteht aus dem Zufall, und sie ist immer zu schaffen
(`naechsterBesuch`): Zuerst der Weg – Besuch um Besuch, wo er landet, wie
weit er rutscht, wo er abspringt –, dann die Hindernisse in den Raum
dazwischen. Um den Weg bleibt Luft (`LUFT0` bis `LUFT_MIN`): Wer so viel
früher oder später springt, kommt durch. Drei Lagen: **muss** (gleich über
der Landung gegenüber hängt etwas – wer sofort springt, landet darin, also
erst rutschen), **Zange** (gleich darunter hängt auch etwas – es bleibt genau
das Fenster) und sonst manchmal eines irgendwo. Was weit in die Gasse ragt
(Balkon, Schild), hängt nur dort, wo darunter niemand abspringt, der gleich
hindurchflöge (`kopf`).

Schwerer wird es mit der Höhe: Er rutscht schneller (`RUTSCH0` bis
`RUTSCH_MAX`), der Rauch steigt schneller, die Luft wird dünner, es muss
öfter gewartet werden. Die ersten Meter sind zum Hineinfinden – wer schnell
tippt, ist rasch oben, und die Gasse soll ihn nicht nach drei Sprüngen
stellen: An den ersten vier Besuchen hängt noch gar nichts (`EINSTIEG`),
danach muss erst selten gewartet werden (14 % statt später 62 %), eine Zange
ist die Ausnahme, und um den Weg bleibt viel Luft (`LUFT0`). Das Fenster für
einen Sprung, der warten muss, ist am Start gut eine halbe Sekunde vor und
nach dem besten Moment, nach 50 Metern 200 ms, nach 100 Metern 120, nach 250
Metern 65. Ausgespielt mit einem nachgebildeten Spieler, der jede Lage
erkennt: 100 ms Streuung geben im Mittel 80 Meter (elf Sekunden), 70 ms 105,
50 ms 145, 35 ms 210, 20 ms gut 450. Auf der Tafel stehen die Meter,
darunter woran die Runde endete und die Sprünge. Eine Landung haarscharf an
einem Hindernis wird nicht mehr eigens angesagt («Haarscharf!» bis
Dezember 2026, ebenso der mit jedem Sprung im Fluss höhere Sprungklang) –
beides brachte keine Meter.

Die Luft gilt über eine ganze Folge von Sprüngen: Wer zu spät abgesprungen
ist, bleibt so tief, solange er sofort weiterspringt – erst wo er warten
muss, rutscht er wieder auf den Weg. Darum merkt sich jeder Besuch, wie hoch
oder tief jemand dort sein darf (`hoch`, `tief`), und nicht nur die Luft
seiner eigenen Höhe: Sie wird nach oben kleiner, und sonst stünde ein
Hindernis dem im Weg, der unten noch innerhalb der Luft war.

Ein Tipp gilt zu seiner Zeit (`tippen`, `voraus`), und ein Tipp kurz vor dem
Aufsetzen gilt für den nächsten Sprung (`PUFFER`) – wer im Takt bleibt,
verliert nichts.

Das Bild: Fachwerk, Backstein und Stein, in den Fenstern Licht, Vorhänge,
Schwibbögen, Lichterketten, Sterne und Katzen, Schnee auf jedem Sims; der
Mond, dahinter die Dächer der Stadt, weiter oben Wolkenbänke, durch die man
steigt, und das Polarlicht. Je Bauart sind acht Stockwerke einmal gemalt und
werden nur noch aufgelegt, Punkt auf Punkt (`kacheln`; `view.s` ist so
gewählt, dass ein Stockwerk eine ganze Zahl Bildpunkte hoch ist). Auch der
Himmel steht in einem eigenen Bild (`himmelBild`) und wird nur alle paar
Meter neu gemalt – Verlauf und Mondhof waren die Hälfte der Zeit eines
Bildes. Gemessen mit Rastern auf dem Prozessor: gut 5 ms je Bild hoch, gut 4
quer.

Der Rauch steigt im Bild schon während des Sprungs weich mit
(`rauchImBild`). Im Spiel bleibt er nie weiter als `RAUM` unter dem höchsten
Punkt, und der springt bei jeder Landung um `HUB` – wer im Fluss klettert,
zog den Rauch so jedes Mal um anderthalb Stockwerke auf einmal nach. Hochkant
liegt er genau am unteren Rand, und dort sprang er bei jeder Landung ins
Bild (bis gut 120 Bildpunkte in einem Bild). Wo der Sprung endet, steht beim
Absprung fest: Der gezeichnete Rauch steigt im Flug dorthin (`glatt`) und
steht bei der Landung genau, wo er im Spiel steht. Im Flug holt der Rauch
niemanden, sonst ist der gezeichnete der echte; das Spiel selbst ist
unverändert.

Aufgezeichnet werden der Ort und die Haltung (welche Wand, hängt, rutscht,
fliegt): Gegner springen als Kaminfeger aus Licht mit, und ein angeschauter
Lauf baut mit seiner Saat dieselbe Gasse (Fassung `t1`). Sieben Klänge, alle
aus vorhandenen. Prüfung 4g43: Ein Autopilot kommt nach dem Weg durch vier
Gassen bis 400 m, auch um neun Zehntel der Luft früher oder später; wer
immer sofort springt, landet im ersten Hindernis, das zum Warten zwingt; wer
nichts tut, stürzt.

### Dachläufer (November 2026)

**Dachläufer** (`dachlaeufer.js`, `roofRun`) – Abenddämmerung über der
Altstadt am See. Ein Bote mit rotem Schal rennt über die Dächer, von selbst
und immer schneller (`TEMPO0` bis `TEMPO_MAX`: von 15 auf bald 33 Meter in
der Sekunde). Eine Regel: **Halten springt, und länger halten springt
weiter.** Solange der Finger liegt, steigt er gleichmässig (`V_AUF`, nie
kürzer als `HALT_MIN`, nie länger als `HALT_MAX`); wer loslässt, beendet den
Auftrieb, und von da an fällt er im Bogen. Ein Tipp trägt 0,40 Sekunden
weit, voll gehalten 0,82. Zwischen den Dächern liegen Lücken, und die Dächer
liegen verschieden hoch. Wer zu kurz springt, prallt an die Hauswand; wer zu
weit springt, fliegt über das nächste Dach hinaus; wer gar nicht springt,
fällt in die Lücke. Der erste Fehler beendet die Runde. Gezählt werden die
Meter.

Die Strecke entsteht aus dem Zufall, und sie ist immer zu schaffen
(`naechstesDach`): Zuerst der Weg – wo er abspringt, wie lange er hält, wo er
landet –, dann die Dächer darum. Jedes Dach beginnt kurz vor der frühesten
Landung und endet kurz nach dem spätesten Absprung dieses Wegs, mit Luft
(`LUFT0` bis `LUFT_MIN`, in Sekunden): Wer so viel früher oder später
abspringt **und** so viel kürzer oder länger hält, kommt durch. Manche Dächer
sind lang, andere **eng** – nur ein Tritt, gleich danach der nächste Sprung –,
und mit der Strecke werden es mehr. Wie viel höher das nächste Dach liegen
darf, richtet sich danach, wie hoch der kürzeste geplante Sprung kommt
(`KOPF`).

Schwerer wird es mit der Strecke: Er wird schneller, die Luft wird dünner
(am Start 75 ms, nach 100 Metern 53, nach 300 Metern 34, nie unter 27), enge
Dächer häufen sich (von 40 % auf 86 %).

**Türme.** Nach den ersten 90 Metern stehen zwischen den Häusern Uhrtürme:
so schmal, dass er landen und gleich wieder abspringen muss (`turm`,
`zeichneTurm`). Für den Sprung auf einen Turm und den von ihm weg gilt nur
gut die Hälfte der Luft (`TURM_LUFT`) – früheste und späteste Landung liegen
dichter beisammen, der nächste Absprung folgt sofort, und so wird das Dach
schmal: 50 bis 100 Einheiten, eine Sechstel- bis Viertelsekunde Lauf. Weiter
hinten ist bald jedes dritte Dach ein Turm (`TURM_OFT`), und erst nach
`TURM_REIHE` Metern stehen auch zwei hintereinander.

Seit Ende November 2026 ist das Spiel damit deutlich härter – nach der
Rückmeldung, dass nach zwei, drei Versuchen fast 2000 Meter zu schaffen
waren (vorher: Tempo bis 27 m/s, Luft nie unter 40 ms, keine Türme).
Ausgespielt mit einem nachgebildeten Spieler, der auf die geplante Landung
zielt und dessen Absprung und Haltezeit streuen (Mitte aus je 40 Läufen):
100 ms Streuung geben 80 Meter, 50 bis 70 ms um 190, 35 ms 390 (16
Sekunden), 25 ms 430, 15 ms 1000 (35 Sekunden; vorher stürzte dieser Spieler
praktisch nie). Das Modell ist grob – wer hält und zuschaut, wie hoch er
steigt, trifft besser als ein reiner Takt.
Auf der Tafel stehen die Meter, darunter woran die Runde endete und die
Sprünge. Ein Absprung an der Kante oder eine Landung gleich dahinter wird
nicht mehr eigens angesagt («Kante!», «Knapp!» bis Dezember 2026) – sie
brachte keine Meter.

Drücken und Loslassen gelten zu ihrer Zeit (`druecken`, `loslassen`,
`vorholen`), und wer kurz vor dem Aufsetzen drückt (bis 0,11 s davor,
`PUFFER`), springt im selben Augenblick weiter – **ohne Landung** (seit dem
1. Dezember 2026, auf Wunsch): kein Einknicken, kein Landestaub, kein
Landeklang, nur ein Abdruck (`absprung(durch)`). Vorher knickte er nach
jedem Aufsetzen 0,125 s ein, auch wenn er schon wieder in der Luft war, und
es sah nach einer Pause aus. Wer gleich nach dem Aufsetzen drückt, knickt
ebenfalls nicht weiter ein. Die Haltezeit zählt dabei ab dem Druck, nicht ab
dem Absprung (`vorher`, `bisFest`, `haltBis`): Wer 0,08 s vor dem Aufsetzen
drückt und kurz davor loslässt, springt 0,08 s weit gehalten (vorher nur
`HALT_MIN`); wer weiter hält, steigt so lange, wie der Finger insgesamt lag,
höchstens `HALT_MAX`. Wer auf dem Dach drückt, für den ist alles wie
vorher. Beim Zuschauen federt er ebenso ohne Landung ab, wenn die
Aufzeichnung ihn vom Fallen direkt ins Steigen zeigt. Prüfung 4g44 (Teil 7)
rechnet beides nach. Steigen und Bogen sind genau gerechnet (`luftSchritt`), damit die
Strecke und das Spiel dieselbe Bahn sehen, wie fein auch geteilt wird. Quer
sieht niemand viel weiter voraus als hochkant (`view.vorn`).

Das Bild: Der Himmel wandert mit der Strecke von der goldenen Stunde über das
Abendrot in die blaue Stunde und in die Nacht (`HIMMEL`): Die Sonne sinkt in
die Senke der Berge und spiegelt sich im See, Wolkenbänke leuchten von unten,
ein Zug Vögel, die ersten Sterne, später der Mond. Davor die Altstadt am Ufer
mit Türmen und Giebeln, dann die Dächer gleich hinter der Strecke mit Kaminen,
Antennen und Wäscheleinen, vorn die Häuser der Strecke mit Licht in den
Fenstern und, auf den Dächern, Kaminen, Antennen, Aufgängen, Wassertanks,
Oberlichtern, Wäsche und Lichterketten (nur Bild, nichts steht im Weg).
Himmel, Berge und See stehen in einem eigenen Bild (`himmelBild`) und werden
nur alle acht Meter neu gemalt; die Stadt und die Fassaden sind Kacheln
(`ebenenNeu`), einmal gemalt und dann Punkt auf Punkt aufgelegt (`view.s` ist
so gewählt, dass eine Fensterspalte eine ganze Zahl Bildpunkte breit ist).
Gemessen mit Rastern auf dem Prozessor: gut 2 ms je Bild, hoch wie quer.

Aufgezeichnet werden der Ort und die Haltung (steht, rennt, steigt, fällt):
Gegner rennen als Boten aus Licht mit, und ein angeschauter Lauf baut mit
seiner Saat dieselbe Strecke (Fassung `t2`, seit es die Türme gibt). Sieben
Klänge, alle aus vorhandenen. Prüfung 4g44: Ein Autopilot kommt nach dem Weg
über vier Strecken bis 600 m, auch um neun Zehntel der Luft früher und
kürzer oder später und länger; wer nichts tut, fällt in die erste Lücke; wer
zu kurz hält, prallt an die Wand; wer zu lang hält, fliegt über das nächste
Dach hinaus. Türme stehen erst nach 90 Metern, bieten höchstens drei
Zehntelsekunden Lauf und sind im Mittel klar schmaler als die engen Dächer.

### Stampfwerk (November 2026)

**Stampfwerk** (`stampfwerk.js`, `stampMill`) – Eine alte Hammerschmiede bei
Nacht. An einer langen Welle hängen schwere Hämmer und stampfen im Takt;
darunter muss eine Maus durch. Eine Regel, die es hier noch nicht gab:
**Halten heisst laufen, loslassen heisst stehen.** Ein Hammer ist offen,
solange sein Kopf über der Maus hängt – die Nocke hebt ihn, oben zittert er
kurz und seine Bahn glüht auf, dann fällt er. Wer unter ihm ist, wenn er
unten ankommt, oder in ihn hineinläuft, hat verloren; ebenso, wen der Dampf
einholt, der von hinten kommt (`DAMPF0` bis `DAMPF1`, nie weiter zurück als
`RAUM0` bis `RAUM1`). Der erste Fehler beendet die Runde. Gezählt werden die
Hämmer, unter denen sie durch ist.

Der Takt jedes Hammers hängt allein an der Spielzeit seit dem Start
(`state.uhr`, `phaseBei`): nicht an der Bildrate, nicht am Zufall während der
Runde. Vor dem Start steht das Werk still, mit dem ersten Druck läuft es an
(`ANLAUF`) – im Turnier sehen so alle dasselbe. Was das Bild zeigt
(`hoeheBei`) und was zählt (`offenBei`), ist dieselbe Rechnung. Von der Maus
zählt der Leib (`MAUS`), nicht Nasenspitze und Schwanz.

Die Strecke entsteht aus dem Zufall, und sie ist immer zu schaffen
(`naechsteEinheit`): Zuerst der Weg – wo sie vor einem Hammer hält, wie lange
sie wartet, wann sie losläuft –, dann die Takte um ihn herum. Jeder Hammer
ist offen, wenn dieser Weg unter ihm durchführt, dazu davor und danach die
Luft (`LUFT0` bis `LUFT1`) und etwas Spiel. Zwei und drei Hämmer dicht
nebeneinander öffnen deshalb nacheinander: eine Welle, unter der sie in einem
Zug durch muss. Dazu enge Paare mit einer Insel dazwischen, auf der sie gerade
Platz hat. Gewartet wird auf dem Weg nie so lange, dass er nicht `VORSPRUNG`
(1,2) mal so schnell bliebe wie der Dampf.

Schwerer wird es mit der Strecke: Das Fenster für den Start aus dem Stand ist
am Anfang 480 bis 580 ms breit, nach 10 Hämmern 335 bis 405, nach 20 Hämmern
230 bis 285, nach 40 Hämmern 170 bis 215, am Ende gut 100; die Hämmer
schlagen rascher und ungleicher, sie stehen enger, öfter zu zweit und zu
dritt, der Dampf wird schneller (34 bis 64 Einheiten je Sekunde; sie läuft
120). Die ersten fünf Hämmer sind zum Hineinfinden (`EINSTIEG`, `stufeBei`):
Sie stampfen langsam, bleiben lange oben und stehen einzeln und weit
auseinander; erst danach zieht es an, dann aber rasch (`LUFT_WEG`). So ist
es seit Ende November 2026 – nach der Rückmeldung, dass nach zwanzig
Versuchen bei 14 Hämmern Schluss war (vorher: 340 bis 440 ms am Anfang,
schon nach vier Hämmern Doppelhämmer). Ausgespielt mit einem nachgebildeten
Spieler, der durchläuft, wo der Takt es erlaubt, und sonst hält und das
nächste Fenster nimmt: 100 ms Streuung geben im Mittel 13 Hämmer (16 s;
vorher 4), 70 ms 21 (23 s; vorher 11), 50 ms 33 (33 s), 35 ms 40 (43 s),
25 ms 51 (50 s; vorher 68). Auf der Tafel stehen die Hämmer und darunter,
woran es lag. «Perfekt!» (in den ersten 75 ms hinein) und «Haarscharf!» (in
den letzten 60 ms hinaus) gab es bis Dezember 2026; sie brachten keinen
Hammer mehr und sind weg.

Drücken und Loslassen gelten zu ihrer Zeit, nicht erst im nächsten Bild
(`druecken`, `loslassen`, `nachholen`, `voraus`). Im Live-Modus kommt ein
Finger, der schon im Countdown liegt, beim «Los!» an (`halten: true`).

Das Bild: die Schmiede von der Seite. Hinten die Mauer mit dem Bogenfenster,
dem Mond und seinem kalten Lichtkegel, die glühende Esse, das Wasserrad und
zwei Zahnräder, die sich drehen; vorn die Welle mit den Nocken, die Hämmer an
ihren Stielen und unter dem Boden die Glut hinter Gittern. Jeder Schlag wirft
Funken und einen Schein, die Platte glüht nach, und das Bild bebt kurz (ohne
Bewegung nicht). Mauer und Boden sind einmal gemalt und werden nur noch
aufgelegt, Punkt auf Punkt (`wandBild`, `bodenBild`; die Mauer zieht
langsamer vorbei), ebenso Hammerkopf, Schein und Dampf. Gemessen mit Rastern
auf dem Prozessor: gut 2,5 ms je Bild hoch, gut 3 quer.

Aufgezeichnet werden der Ort der Maus und die Spielzeit: Gegner laufen als
Mäuse aus Licht mit, und ein angeschauter Lauf baut mit seiner Saat dieselbe
Strecke und lässt die Hämmer zur aufgezeichneten Zeit stampfen (Fassung
`t2`, seit dem sanfteren Einstieg). Acht Klänge, alle aus vorhandenen. Prüfung 4g45: Ein Autopilot kommt
nach dem Weg durch vier Strecken bis 80 Hämmer, auch etwas zu spät
losgelassen und um neun Zehntel der Luft früher oder später; wer dauernd
hält, läuft in den ersten Hammer; wer nichts tut, den holt der Dampf; beim
Zuschauen steht die Maus nie unter einem Hammer, der unten ist.

### Bienenflug (November 2026)

**Bienenflug** (`bienenflug.js`, `beeFlight`) – Eine Sommerwiese im
Abendlicht, von oben gesehen. In der Mitte eine grosse Blüte, um sie kreist
eine Biene; eine Regel: Ein Tipp, und sie kehrt um. Auf ihrer Bahn erscheint
Pollen – wer hindurchfliegt, sammelt ihn, und wer zu lange braucht, dem
verfällt er (der Ring um das Korn läuft ab). Wespen fliegen quer über die
Wiese und kreuzen die Bahn an zwei Stellen: Wer dort ist, wenn sie kommt, ist
erwischt, und die Runde ist aus. Gezählt wird der Pollen.

Nichtstun überlebt nicht: Die Biene fliegt mit Nektar (der Ring um das Herz
der Blüte), ein voller Ring reicht am Start 6,5 Sekunden, später 3,6
(`ZEHR0`, `ZEHR_MIN`), und jeder Pollen füllt ein Fünftel nach (`GEWINN`).
Wer nach dem Start nichts tut, den erwischt die erste Wespe nach gut drei
Sekunden; wer dauernd tippt, kommt nicht vom Fleck und hat nach gut sechs
Sekunden keinen Nektar mehr.

Jede Wespe kündigt sich an: eine gestrichelte Linie über die Wiese und an
beiden Kreuzungen ein roter Ring mit einem zweiten, der sich schliesst – ist
er zu, ist sie da. Am Start 1,7 Sekunden vorher, später knapp eine
(`vorwarn`); dazu das Summen, das lauter wird. Weit draussen lauert sie und
schiebt sich heran, die letzten Meter fliegt sie, wie sie trifft
(`wespeWeg`).

Die Runde entsteht aus dem Zufall, hängt nur an der Spielzeit seit dem Start
und ist immer zu schaffen (`naechstesStueck`, `setzeWespen`): Zuerst der Weg
– wann wird umgekehrt, Stück um Stück –, dann der Pollen auf diesen Weg und
die Wespen darum herum. Um den Weg liegt ein Band (`band`): Darin bleibt, wer
jede Kehre um bis zu `luft` Sekunden zu früh oder zu spät nimmt – gemessen
an dem Moment, der ihn genau auf den Weg brächte. Keine Wespe kommt diesem
Band auf ihrem ganzen Flug näher als Treffer plus Rand (`frei`); passt eine
nicht, rückt sie weg, dreht ihre Sehne oder entfällt. Gleich hinter dem Band
beissen sie:

- **Riegel** – kreuzt kurz nach der Kehre dort, wo die Biene wäre, wäre sie
  nicht umgekehrt. Wer um mehr als die Luft zu spät umkehrt, ist ihr im Weg.
  An der ersten Kehre immer – sie lehrt die Regel –, danach an acht bis
  neuneinhalb von zehn.
- **Zange** – kreuzt kurz nach der Kehre vor dem Band: Wer viel zu früh
  umgekehrt ist, fliegt ihr entgegen. Erst nach rund zehn Sekunden, später
  an jeder zweiten Kehre.
- **Streuner** – irgendwo gegenüber, ohne Absicht; mit der Zeit öfter. So
  sind bald zwei Wespen gleichzeitig unterwegs.

Der Pollen eines Stücks liegt nie näher als zweimal die Luft an einer Kehre
(so erreicht ihn auch, wer im Band vor oder hinter dem Weg fliegt), das
letzte Korn aber genau dort – es zieht die Biene dorthin, wo der Riegel
wartet. Das ist der Moment des Spiels: das Korn noch holen und umkehren,
bevor der Ring zu ist.

Schwerer wird es mit der Zeit:

| Spielzeit | Luft je Kehre | Biene (Runde) | Vorwarnung | Nektar reicht |
|---|---|---|---|---|
| 0 s | ±155 ms | 3,7 s | 1,7 s | 6,5 s |
| 10 s | ±92 ms | 2,9 s | 1,5 s | 5,6 s |
| 20 s | ±63 ms | 2,5 s | 1,3 s | 5,0 s |
| 40 s | ±43 ms | 2,2 s | 1,1 s | 4,3 s |
| 60 s und mehr | ±39 ms | 2,0 s | 1,0 s | 3,9 s |

Das erste Stück ist fast eine ganze Runde lang und ohne Wespe: Zeit zum
Hineinfinden. Nachgebildete Spieler (jede Kehre streut um den besten Moment)
kommen mit 55 bis 70 ms Streuung im Mittel 19 bis 24 Sekunden weit (25 bis
33 Pollen), mit 25 ms rund 50 Sekunden (knapp 90 Pollen).

Auf der Tafel steht der Pollen – darunter, woran es lag, und die Zeit. Bis
Dezember 2026 gab es dazu «Haarscharf!», wenn eine Wespe knapp vorbeiflog,
und «Serie 10!», «Serie 20!» … für Pollen in Folge (mit längerer Spur und
höherem Ton); beides brachte keinen Pollen und ist weg.

Ein Tipp gilt zu seiner Zeit, nicht erst im nächsten Bild (`tippen`,
`voraus`), und der Ort der Biene hängt nur an den Zeiten ihrer Kehren
(`bogen`), nicht an der Länge der Rechenschritte.

Das Bild: Die Wiese wird einmal gemalt (`wieseMalen`) – Gras aus ein paar
tausend Halmen, Klee, Gänseblümchen, Hahnenfuss, Vergissmeinnicht,
Tautropfen, die Blüte mit drei Kränzen Blütenblättern und einem Herz voller
Staubgefässe, das goldene Abendlicht, Lichtbahnen, dunkle Halme im
Vordergrund – und dann nur noch aufgelegt, Punkt auf Punkt. Je Bild kommen
die Biene mit schwirrenden Flügeln und Pollenspur, die Wespen, der Pollen,
Pusteblumen-Samen und Lichtstaub dazu; das Leuchten sind kleine vorgemalte
Scheine (`scheineMalen`). Gemessen im Software-Raster (Median je Bild):
iPhone hochkant 2,6 ms, quer 2,1 ms, iPad 3,7 ms. Auf dem Handy quer bleibt
die Bahn klein – sie muss unter die Zeile mit den Bestmarken passen.

Die Gegner fliegen als Bienen aus Licht mit, und die besten Läufe lassen
sich anschauen: Aufgezeichnet werden der Winkel, die Spielzeit und die
Richtung (`a`, `b`, `c`), und beim Zuschauen laufen Wespen und Pollen nach
der Spielzeit der Aufzeichnung – deckungsgleich zur Biene.

Prüfung 4g46: Der Autopilot nach dem Weg kommt in vier gewürfelten Runden
auf 80 Pollen, ohne einen zu verpassen und ohne einer Wespe nahe zu kommen; ebenso, wer
jede Kehre um neun Zehntel der Luft zu früh, zu spät oder im Wechsel nimmt.
Deutlich zu spät an der ersten Kehre, nichts tun und dauernd tippen enden
bald; die Tafel erscheint; ein angeschauter Lauf zeigt dieselbe Runde und
dieselbe Zahl.

### Marsrover (November 2026)

**Marsrover** (`marsrover.js`, `marsRover`) – Abend auf dem Mars. Ein Rover
fährt von der Seite gesehen von selbst über die Ebene, nach rechts, und wird
langsam schneller. Eine Regel: Ein Tipp funkt «Springen» von der Erde – aber
der Befehl braucht Zeit bis zum Mars, und der Rover springt erst, wenn das
Signal ankommt, immer im selben Bogen (`SPRUNG` 0,68 s, `HOCH`). Wer tippt,
wenn das Hindernis da ist, ist zu spät: Man muss vorausdenken. Gezählt werden
die Meter.

Die Verzögerung wächst mit der Strecke («der Mars entfernt sich»), in Stufen
von 0,05 s, und steht oben im Bild («Signal 0,45 s»); wächst sie, blinkt die
Zahl, «+0,05 s» steigt daneben auf, und es klingt. Darunter die Funkstrecke
von der Erde zum Mars mit jedem Befehl, der unterwegs ist. Am Himmel läuft
jeder Befehl als Lichtpuls von der Erde – einem hellen blauen Punkt über der
Sonne – zur Antenne des Rovers; kommt er an, blinkt sie, und er springt.
Mehrere Befehle dürfen zugleich unterwegs sein. Kommt einer an, während der
Rover in der Luft ist, verpufft er (die Antenne blinkt rot, «verpufft»). Beim
Tipp erscheint am Boden voraus eine dezente Marke, wo der Sprung beginnen
wird: eine Rückmeldung nach dem Entschluss, mit der man den Verzug lernt –
zielen lässt sich damit nichts, ein Befehl ist nicht zurückzuholen.

Die Hindernisse: **Krater** (überspringen; wer am Boden über den Rand fährt,
stürzt hinein), **Felsen** (überspringen; der gemalte Umriss ist genau der,
an dem er prallt) und **Felsbögen**, unter denen man nicht springen darf –
die Unterkante hängt knapp über dem Mast (`DECKE`), wer darunter abhebt,
stösst an. Sie kommen als Lagen (`naechsterAbschnitt`): einzeln, zu zweit
und zu dritt kurz hintereinander (dann sind zwei Befehle zugleich unterwegs),
ein Bogen gleich vor einem Krater oder Fels (springen erst, wenn der Mast
frei ist) oder gleich hinter der Landung (wer zu spät springt, landet unter
ihm). Jeder achte Abschnitt ist besonders, im festen Wechsel und vorher
angesagt: der 8., 24., 40. ein **Funkschatten** – Phobos, den man über den
Himmel auf die Erde zuwandern sieht, steht vor ihr, und das Signal braucht
0,3 s länger (höchstens 1,2 s; um den Weg etwas mehr Luft) –, der 16., 32.,
48. eine **Schlucht** mit Felsinseln, über die es in zwei, ab der zweiten in
drei Sprüngen geht.

Die Strecke entsteht aus dem Zufall und hängt nur an der Spielzeit seit dem
Start: Der Rover fährt immer gleich schnell (`xBei`), ob er springt oder
nicht. Sie ist immer zu schaffen – zuerst der Weg (wann er abspringt), dann
die Hindernisse darum, so gross, dass jeder Sprung bis zu `luft` zu früh oder
zu spät noch gelingt (Krater genau gerechnet, Felsen über ihr Fenster
gesucht: `felsFenster`). Jeder Abschnitt wird nachgeprüft (`sicher`): alle
Ecken der Luft, über den letzten Sprung davor hinweg. Der Verzug gilt nach
der Zeit des Tipps: Ein Abschnitt bekommt seinen ab dem Moment, ab dem kein
Befehl für den Sprung davor mehr rechtzeitig käme, und kein Sprung beginnt,
bevor ein danach getippter Befehl ankommen kann – für jeden Sprung gilt
genau der Verzug, der beim Tippen oben steht.

| Spielzeit | Strecke | Luft je Sprung | Verzug | Tempo |
|---|---|---|---|---|
| 0–5 s | 0–60 m | ±160 ms | 0,25 s | 13 m/s |
| 10 s | 130 m | ±133 ms | 0,25–0,35 s | 14 m/s |
| 20 s | 270 m | ±96 ms | 0,45 s | 15 m/s |
| 30 s | 420 m | ±73 ms | 0,6 s | 15 m/s |
| 45 s | 660 m | ±55 ms | 0,7 s | 16 m/s |
| 60 s | 900 m | ±46 ms | 0,8 s | 17 m/s |
| 90 s | 1400 m | ±40 ms | 0,95 s | 17 m/s |

Im Funkschatten 0,3 s mehr (der erste nach rund 14 s: 0,65–0,7 s). Die ersten
Sekunden sind zum Hineinfinden: Der erste Befehl ist «Losfahren» (er braucht
0,25 s wie jeder), der erste Krater kommt nach 2,4 s, die ersten vier Lagen
stehen einzeln und weit auseinander. Nachgebildete Spieler, deren Tipp um den
besten Moment streut (Normalverteilung): 70 ms kommen im Mittel 19 s weit
(260 m), 40 ms 39 s (570 m), 20 ms 90 s (1500 m). Wer nichts tut, fällt nach
2,6 s in den ersten Krater; wer dauernd tippt, ist nach wenigen Sekunden
draussen.

Ein Tipp gilt zu seiner Zeit, nicht erst im nächsten Bild (`tippen`,
`voraus`). Auf der Tafel: die Meter, darunter, woran es lag, die Zeit und der
letzte Verzug.

Das Bild: ein Marsabend. Der Himmel oben fast schon Nacht mit Sternen, darunter
ochsenblut und butterscotch, um die tief stehende Sonne aber blau – auf dem
Mars streut der Staub das blaue Licht nach vorn. Darüber die Erde als
Abendstern mit dem Mond, Phobos und Deimos. Am Horizont der Olympus Mons,
flach und riesig, davor Tafelberge mit Schichten (die Westwände im letzten
Licht), Dünen mit scharfen Kämmen, eine Staubhose, die Ebene mit Kies und
nahe dunkle Steine; feiner Staub treibt im Wind. Der Rover: sechs Räder an
Kipphebeln, die dem Boden einzeln folgen, Aluminiumräder mit Stollen, Kasten
mit Goldfolie, Radionuklidbatterie, Schüssel, Funkantenne, Mast mit
Kamerakopf, gefalteter Arm, Scheinwerfer und eine rote Lampe; beim Sprung
hängen die Räder aus, beim Landen federt er, und Staub fliegt; im Sand bleibt
seine Spur. Der Sturz: Am Fels oder Bogen überschlägt er sich, ein Rad fliegt
davon, Funken und Staub; im Krater kippt er vornüber hinein. Dann im Rauschen
der Funkspruch «VERBINDUNG VERLOREN». Beim ersten Start gleitet die Kamera vom
Sternenhimmel mit der Erde («Erde») hinunter zum Rover, dessen Lichter
angehen; dann «Tippen – der Befehl braucht Zeit bis zum Mars.»

Himmel, Horizont, Tafelberge, Dünen, Ebene und Vordergrund sind vorgemalt und
werden Punkt auf Punkt aufgelegt (`ebenenNeu`; ein Stück Ebene ist eine ganze
Zahl Bildpunkte breit). Wird es Abend (`abendBei`), malt sich der Himmel
Streifen um Streifen in ein zweites Bild, das danach getauscht wird – kein
Bild stockt. Gemessen im Software-Raster (Median je Bild): iPhone hochkant
2,7 ms, quer 2,6 ms, iPad 4,3–4,8 ms. Damit man überall gleich weit voraus
sieht (`SICHT`), ist der Rover hochkant klein und steht quer weiter in der
Mitte.

Die Gegner fahren als Rover aus Licht mit, und die besten Läufe lassen sich
anschauen: Aufgezeichnet werden der Weg, die Höhe und im letzten Bit, ob er
fliegt, darüber, wie viele Befehle gefunkt sind (`a`, `b`, `c`, Fassung
`t1`); beim Zuschauen laufen auch die Lichtpulse. Zehn Klänge, alle aus
vorhandenen.

Prüfung 4g47: Der Autopilot nach dem Weg kommt über vier Strecken bis 100 s,
ohne dass die Planung ausweichen muss; ebenso, wer jeden Sprung um 95 % der
Luft zu früh, zu spät oder im Wechsel nimmt. Alle Lagen kommen vor, jeder
achte Abschnitt ist im Wechsel Funkschatten oder Schlucht. Deutlich zu spät
am ersten Krater, nichts tun, dauernd tippen und ein Sprung unter einem Bogen
enden bald; ein Befehl, der in der Luft ankommt, verpufft. Die Tafel
erscheint; ein angeschauter Lauf zeigt dieselbe Strecke, dieselbe Zahl und
denselben Sturz.

### Spiegelsee (November 2026)

**Spiegelsee** (`spiegelsee.js`, `mirrorLake`) – ein stiller Bergsee im
Morgengrauen. Eine Läuferin rennt von selbst am Ufer entlang nach rechts und
wird langsam schneller; darunter läuft ihr Spiegelbild kopfüber im Wasser
mit. Eine Regel: Ein Tipp lässt beide zugleich springen – die Läuferin
hinauf, das Spiegelbild hinab in die Tiefe des Sees, immer im selben Bogen
(`SPRUNG` 0,6 s, `HOCH`). Einen Doppelsprung gibt es nicht: Ein Tipp in der
Luft verfällt. Gezählt werden die Meter.

Aber der See zeigt nicht die Wirklichkeit. Die ersten Sekunden spiegelt er
treu – unten steht genau, was oben steht, und man lernt den Sprung an einem
Stein, einem Baumstamm und einem Ast. Dann erwacht er, angesagt («Der See
erwacht»): Nach einer ruhigen Strecke läuft ein Lichtschimmer von der
Läuferin aus über die Wasserlinie, und unten sinkt die Nacht in die Tiefe,
mit Mond, Sternen und Lichtfäden, während oben die Morgenröte bleibt. Von da
an geht die Spiegelwelt eigene Wege: Unten stehen andere Hindernisse als
oben, und ein Sprung muss für beide Welten passen. Man liest zwei Welten
zugleich.

Die Bildsprache ist in beiden Welten dieselbe. Was den Weg berührt, muss man
überspringen – oben **Steine**, **Baumstämme**, **Fischkisten**,
**Eisblöcke** und ein **Steinbock**, der kurz vorher vom Fels auf den Weg
springt; unten, was von der Wasserlinie in die Tiefe hängt: **Eiskristalle**,
**Schilf**, **Wurzeln**, **Seerosen**, **Zapfen aus Stein**, die Unterseite
von **Eisschollen**. Was frei über dem Kopf hängt, darunter springt man nicht
– oben **Äste** (Lärche, Weide, Föhre), **Felsdächer**, ein **Fischernetz**,
ein **Überhang voller Eiszapfen** und **Vögel**, die tief übers Ufer
streichen; unten, was tiefer im Wasser schwebt: **Hechte**, **Quallen**,
**Treibholz**, ein **Fischschwarm**. Unter jedem liegt auf dem Weg ein
Schatten, unten ein Schein auf der Wasserlinie: so weit reicht es. Vögel und
Fischschwärme ziehen ihr entgegen; der **springende Hecht** verrät sich
vorher durch eine Bugwelle, schiesst aus dem Wasser und fliegt in dem Moment
unter ihr hindurch, in dem sie am höchsten ist – in beiden Welten zugleich.
Gerechnet wird in beiden Welten gleich (`trifft`): Höhen zählen vom Weg weg,
oben nach oben, unten nach unten. Die Lagen (`naechsterAbschnitt`,
`baueLage`): einzeln, oben und unten zugleich, zu zweit und zu dritt kurz
hintereinander, meist in wechselnden Welten, als Zange (ein Teil über dem
Kopf gleich vor oder hinter einem zum Überspringen, oder beides, die
Klammer) und der springende Hecht.

**Etagen.** Ein Abschnitt kann eine Etage höher liegen (`ETAGE`, ein Steg auf
Pfählen, ein Felsband, ein Band aus Eis – je nach Landschaft): Die Läuferin
läuft die Rampe von selbst hinauf und wieder hinab. Liegt der Weg höher,
liegt das Spiegelbild entsprechend tiefer im See (die Wasserlinie bleibt die
Spiegelachse), und was unten von der Wasserlinie hängt, reicht weiter hinab
– man muss sich neu einlesen. Gerechnet wird mit dem Boden des Wegs
(`bodenBei`); der Bogen eines Sprungs beginnt auf dem Boden, von dem sie
abspringt, und endet, wo er den Boden wieder trifft (`bewege` – auf einer
Rampe hinab also etwas später).

**Das Spiegeltor.** Ein Bogen aus Licht über dem Weg, im See gespiegelt,
angesagt («Spiegeltor – die Welten tauschen», beim ersten «… – ein Tipp
springt wie immer»). Wer hindurchläuft, für den kippt das ganze Bild um die
waagrechte Achse (`DREH` 0,75 s, in der Drehung mit Perspektive): Danach
steht die Nachtwelt oben aufrecht, und das Ufer im Morgenlicht hängt
kopfüber unten im See. Die Regeln bleiben gleich – ein Tipp, beide springen
–, nur sieht man jetzt die andere Welt aufrecht. Das nächste Tor kippt
zurück, immer bevor die nächste Landschaft beginnt: So öffnet sich jede
aufrecht. Ein Tor steht genau an seiner Stelle (reichte ein Abschnitt zu nahe
heran, kommt statt seiner schon das Tor); davor bleibt der Weg mindestens
`TOR_RUHE` = 0,6 s frei, dahinter die Drehung und knapp eine Sekunde. Das Tor
ist **Pflicht** (es steht auf dem Weg): So erlebt jeder an derselben Stelle
dasselbe Umdenken, die Läufe im Turnier bleiben vergleichbar, und ob die
Welt gekippt ist, folgt allein aus dem Ort.

**Der Lehrpfad (die ersten rund 400 m).** Statt Wiederholung etwa alle 50 m
etwas Neues (`LEHRPFAD`): bei 26 m der erste Stein, bei rund 60 m der Ast,
bei rund 110–130 m erwacht der See, dann eine Lage mit Stein oben und Qualle
unten, der erste Steg eine Etage höher (ab 140 m, meist um 195 m), der
springende Hecht (ab 190 m, meist um 225 m) und **um 250 m das erste
Spiegeltor** (235–270 m). In der gekippten Welt kommen zum Eingewöhnen zwei
oder drei ruhige Abschnitte – je ein Hindernis oder oben und unten zugleich
eines, mit etwas mehr Luft –, bis das nächste Tor bei 350 m die Welt
zurückkippt; die zweite Landschaft öffnet sich bei 400 m aufrecht. Die
Ansagen des Lehrpfads (Steg, Hecht, Tor) folgen dicht aufeinander und
warten darum aufeinander, statt sich zu verdrängen.

**Danach je Landschaft eine feste Folge** (`FOLGE`), alles angesagt, im
Wechsel: im Schilfgürtel (und im Gletschersee) Nebel (um 465 m), der
Holzsteg (um 555 m) und eine Etage (um 630 m); im Felsufer (und im
Lärchenufer) eine Etage (um 740 m), ein Spiegeltor (um 790 m) und das Tor
zurück (bei 945 m, vor dem Gletschersee). Nach jedem weiteren Tor ist der
erste Abschnitt ruhig. **Nebel**: Er zieht über das Ufer und verdeckt die
Hindernisse, aber der See zeigt sie für diesen Abschnitt wieder treu
gespiegelt – man liest die obere Welt aus dem Spiegel. **Holzsteg**: Lücken
in den Brettern, ab dem zweiten mit Hechten darunter.

**Vier Landschaften**, je rund 300 m, im Kreis, mit Namen angesagt: das
**Lärchenufer** im Alpenglühen (wie bisher), der **Schilfgürtel** im Gold des
Sonnenaufgangs (sanfte Hügel, ein Dorf mit Kirche, Weiden, ein Bootshaus mit
Steg, ein Ruderboot auf dem fernen See, dessen Wellen das Spiegelbild kurz
kräuseln; die Nacht in Rosé und Violett), das **Felsufer** an einem klaren
Morgen (Türme und Zinnen, Wände mit Bändern, Föhren, zwei Wasserfälle, deren
Gischt den Spiegel kräuselt; Polarlicht in Smaragd) und der
**Gletschersee** in kaltem Licht (eine Gletscherzunge bis ans Wasser,
Seracs, Steinmänner; der Spiegel ist Eis, mit Rissen und Blau). Jede hat
ihren Himmel, ihre Berge, Hänge, Bäume, ihr Ufer, ihre Nacht und ihre
Hindernisse; der Übergang ist eine Naht, die mit dem Weg durchs Bild zieht
(links die alte Landschaft, rechts die neue, dazwischen ein weicher Saum).

Die Strecke entsteht aus dem Zufall und hängt nur an der Spielzeit seit dem
Start: Die Läuferin rennt immer gleich schnell (`xBei`), ob sie springt oder
nicht, und was sich bewegt, bewegt sich nach der Spielzeit. Sie ist immer zu
schaffen – zuerst der Weg (wann sie abspringt), dann die Hindernisse beider
Welten darum, so gross, dass jeder Sprung bis zu `luft` zu früh oder zu spät
noch gelingt. Jeder Abschnitt wird nachgeprüft (`sicher`, `folgeHaelt`): alle
Ecken der Luft, über den letzten Sprung davor hinweg, wie im Spiel gerechnet
(`bewege`).

| Spielzeit | Strecke | Luft je Sprung | Tempo |
|---|---|---|---|
| 0–5 s | 0–70 m | ±150 ms | 14 m/s |
| 10 s | 145 m | ±118 ms | 15 m/s |
| 20 s | 300 m | ±77 ms | 17 m/s |
| 30 s | 470 m | ±55 ms | 17 m/s |
| 45 s | 740 m | ±40 ms | 19 m/s |
| 60 s | 1020 m | ±34 ms | 19 m/s |
| 90 s | 1620 m | ±31 ms | 20 m/s |

Die ersten Sekunden sind zum Hineinfinden: Der erste Stein kommt nach 1,9 s,
die ersten Lagen stehen einzeln und weit auseinander, und der See erwacht
nach rund 8 bis 10 s; danach kommen die Kombinationen beider Welten zügig
(`schwere`), die Luft wird enger (`E_ZEIT` 16). Nachgebildete Spieler, deren
Tipp um den besten Moment streut (Normalverteilung, je 150 Läufe): 70 ms
kommen im Mittel 20 s weit (Median 320 m), 55 ms 25 s (410 m), 40 ms 31 s
(470 m), 30 ms 39 s (610 m), 20 ms 62 s (990 m). Das erste Spiegeltor
erreichen mit 70 ms zwei Drittel, mit 55 ms 91 %, mit 40 ms 98 %; zurück und
in die zweite Landschaft kommen mit 40 ms 80 %. Wer nichts tut, stolpert
nach 2,1 s über den ersten Stein; wer dauernd tippt, stösst nach wenigen
Sekunden an. Was die Nachbildung nicht kennt – eine Welt falsch gelesen, das
Umdenken in der gekippten Welt –, macht es schwerer.

Ein Tipp gilt zu seiner Zeit, nicht erst im nächsten Bild (`tippen`,
`voraus`). Auf der Tafel: die Meter, darunter, woran es lag, und die Zeit.

Das Bild: oben ein Schweizer Bergsee – ein Panorama um einen steilen Zahn,
die Gipfel im ersten Licht, Schnee, Felsrippen und Gletscher; darüber die
letzten Sterne, die Venus und lange, von unten beleuchtete Wolken, Vögel.
Davor Hänge, dann Bäume gleich hinter dem Weg und das Ufer. Unten erst ihr
treues Spiegelbild (dunkler, blauer, mit feinen Wellen), nach dem Erwachen
die Nacht des Sees: die Berge niedriger und im Mondlicht, ein Himmel mit
Milchstrasse, Mond und Polarlicht, Licht, das in Bahnen durchs Wasser fällt,
Lichter in den gespiegelten Bäumen, Teilchen, die zur Wasserlinie hinauf
schweben, und ganz unten ein Grund mit Steinen. Die Wasserlinie lebt: ein
heller Streif, Glitzern, Ringe, wo die Läuferin aufsetzt und wo das
Spiegelbild eintaucht. Die Läuferin: Jacke in Petrol, weisse Schuhe mit
roter Sohle, Stirnband, ein senffarbener Schal und ein kastanienroter
Pferdeschwanz, die im Lauf wehen und wippen, Atemwolken in der kalten Luft;
ihr Spiegelbild ist dieselbe Figur, im erwachten See im Spiegelton mit
leuchtendem Umriss. Die Stürze: Über einen Stein, einen Stamm oder den Hecht
stolpert sie, am Ast prallt sie zurück; durch eine Steglücke fällt sie ins
Wasser; stösst das Spiegelbild an, zerspringt der See wie Glas. Auf der Tafel
steht, woran es lag – für jedes Hindernis jeder Landschaft. Beim ersten Start glühen die
Gipfel erst auf; dann «Tippen – du und dein Spiegelbild springen zugleich.»

Himmel und Berge (und ihr Spiegelbild, schon gespiegelt), Hänge, Wald, Ufer
und die Nacht des Sees sind vorgemalt und werden Punkt auf Punkt aufgelegt;
für die gekippte Welt die Nacht aufrecht und das Ufer gespiegelt. Im
Speicher sind nur die Ebenen der Landschaft, in der sie läuft, und der
nächsten (`vorratPlanen`): Die nächste wird Ebene um Ebene gemalt, je ein
Schritt in einem Bild, das Zeit übrig hat (`malenWeiter`); grosse Flächen in
Bändern, gespiegeltes Kopieren in Stücken, und jeder Schritt wird gleich
fertig gemalt (`fertigMalen`) – sonst schöbe der Browser die Arbeit auf das
Bild, das die Ebene zuerst braucht. Gemessen im Software-Raster (Median je
Bild, auf demselben Rechner zur selben Zeit wie Marsrover): iPhone hochkant
3,3–3,9 ms (Marsrover 2,9), quer 3,8–5,2 ms (2,9–3,2), iPad 5,6–6,5 ms
(5,4–5,9); in der gut einen Sekunde, in der die Naht einer neuen Landschaft
durchs Bild zieht, bis 4,4, 6,2 und 8 ms; gekippt ein wenig mehr als
aufrecht. Damit man überall gleich weit voraus sieht (`SICHT`), steht die
Läuferin quer weiter in der Mitte; quer reichen die Gipfel hinter die
Bestmarken, das Spiel bleibt darunter.

Die Gegner laufen als Läuferinnen aus Licht mit, und die besten Läufe lassen
sich anschauen: Aufgezeichnet werden der Weg, die Höhe über dem Weg am Ufer
und in c, ob sie springt (Bit 0), ob die Welt gekippt ist (Bit 1), darüber
die Zahl der Sprünge (`a`, `b`, `c`, Fassung `t3`). Achtzehn Klänge, alle aus
vorhandenen: Vögel und Wind als Kulisse, Schritte, Sprung, Landung, das
Eintauchen des Spiegelbilds, das Erwachen, der Nebel, der Steg, Stolpern,
der Ast, das Wasser und das Glas; dazu das Tor und das Kippen, eine neue
Landschaft, der Hecht und die Vögel.

Prüfung 4g48: Der Autopilot nach dem Weg kommt über vier Strecken bis 100 s,
ohne dass die Planung ausweichen muss, ebenso wer jeden Sprung um 95 % der
Luft zu früh, zu spät oder im Wechsel nimmt. Alle Lagen und besonderen
Abschnitte kommen vor, in beiden Welten beide Arten, Vögel, Fische und
Hechte; vor dem Erwachen steht alles oben und gespiegelt; das Tor kippt und
das nächste zurück. In 20 Strecken bringt der Lehrpfad Steg, Hecht und das
erste Tor (230–275 m), dahinter mindestens zwei ruhige Abschnitte, das Tor
zurück bis 355 m, bei 365 m ist die Welt wieder aufrecht; im Felsufer kippt
ein Tor sie wieder und vor dem Gletschersee zurück. Deutlich zu spät am
ersten Stein, nichts tun, dauernd tippen, ein Sprung unter dem Ast und einer
über dem, was unten schwebt, enden bald; ein Tipp in der Luft verfällt; die
Aufzeichnung trägt Sprung, Kippen und die Zahl der Sprünge. Die Tafel
erscheint; ein angeschauter Lauf, der durch das erste Tor kommt und
dahinter in der gekippten Welt stürzt, zeigt dieselbe Strecke, dieselbe
Zahl und denselben Sturz.

### Seifenblase (November 2026)

**Seifenblase** (`seifenblase.js`, `soapBubble`) – ein Sommerabend. Aus dem
Ring über der Schale auf dem Gartentisch steigt eine Seifenblase auf, und vor
ihr windet sich eine **Rennstrecke** in den Abendhimmel: eine Bahn zwischen
zwei schillernden Lichtbändern, die mal links, mal rechts, schräg hinauf,
quer hinüber und auch **wieder hinunter** führt. Man berührt die Blase nie:
**Ein Tipp irgendwo aufs Bild bläst einen kurzen Luftstoss von der Stelle
des Fingers weg**, und die Blase treibt vom Finger fort – umso stärker, je
näher man tippt. Unter ihr getippt steigt sie schneller, links von ihr
treibt sie nach rechts, über ihr drückt man sie hinunter (gegen ihren
Auftrieb). Wer sie selbst trifft (näher als 6 cm an ihre Mitte), dem
zerplatzt sie unter dem Finger – und **wer den Rand der Bahn berührt, dem
auch**. Es zählt, wie weit man auf der Bahn kommt und wie schnell
(«Punkte und Tacho», unten).

Die Steuerung in Zahlen (`stossBei`): Die Blase ist 14 cm gross. Ein Stoss
gibt dicht neben ihr 80 cm/s, 22 cm weiter halb so viel, 40 cm von ihrer
Mitte gut 30, 70 cm noch etwa 8, ab 95 cm nichts mehr. Der Luftwiderstand
(`TAU_X`, `TAU_Y`) lässt einen Stoss in 0,65 s auf gut ein Drittel abklingen;
ein Stoss von J cm/s trägt sie so um 0,65 × J cm weit. Stösse zählen
zusammen. Von selbst steigt sie immer gleich, mit 32 cm/s (`AUFTRIEB`).
Sonst weht kein Wind – nur in den angesagten Abschnitten (unten). Nach
jedem Stoss wabert sie. Mit der Tastatur: ← und → schieben, ↑ und
Leertaste blasen hinauf, ↓ drückt hinunter – je ein Stoss aus mittlerem
Abstand.

**Die Bahn** entsteht aus dem Zufall und hängt nur an der Saat, die Runde nur
an Spielzeit, Saat und den Tipps (Zeit und Ort in der Welt). Zuerst die
Mittellinie (alle 2 cm ein Punkt, `state.bahn`), **Figur um Figur**
(`naechsteFigur`, `figurZuege`), jede aus Geraden und Kreisbögen, jede
beginnt und endet nach oben, am höchsten Punkt, den sie erreicht:

| Figur | Weg |
|---|---|
| Gerade | nur hinauf – zum Rasen |
| Bogen | schräg hinüber und wieder hinauf |
| Querfahrt | quer hinüber und wieder hinauf |
| Zickzack | schräg hin und her, drei Schläge |
| Schikane | quer hinüber, hinauf, quer zurück, hinauf – eng |
| Tauchgang | quer hinüber, **senkrecht hinunter** (von oben stossen), quer weiter, wieder hinauf |

Die ersten fünf stehen fest (Bogen, Querfahrt, Gerade, ein flacher
Tauchgang, Zickzack), danach würfelt die Saat, mit der Zeit öfter Schikane,
Zickzack und Tauchgang. Eine Figur passt nur, wenn kein Punkt einem früheren
Stück (oder sich selbst, weiter hinten) näher kommt als beide halben Breiten
und 22 cm Himmel dazu und keiner in die Bahn eines Vogels gerät (`passt`,
ein Gitter `raster`); sonst andersherum, kleiner, als Bogen – zuletzt eine
Gerade hinauf, die immer passt (weil jede Figur an ihrem höchsten Punkt
endet). Die Bögen sind nie enger als die Bahn breit ist (Halbmesser
mindestens halbe Breite + 12 cm), sodass auch der innere Rand ein Bogen
bleibt. Dann die Breite (weich von Figur zu Figur), dann, was sich bewegt.
Wo die Blase ist, sucht `naechster` auf der Mittellinie (nah beim letzten
Punkt, dann genau auf den Strecken): wie weit auf der Bahn (s), wie weit
von der Mitte – ist das mehr als die halbe Breite weniger ihr Halbmesser,
ist sie geplatzt.

| Zeitplan | Strecke | Plan-Tempo | halbe Breite | Luft je Seite | Bogen | Luft (Zeit) | Nebel dahinter |
|---|---|---|---|---|---|---|---|
| 0 s | 0 m | 34 cm/s | 44 cm | 37 cm | 110 cm | ±0,36 s | 1,5 m |
| 10 s | 4 m | 46 cm/s | 39 cm | 32 cm | 83 cm | ±0,30 s | 1,0 m |
| 20 s | 9 m | 56 cm/s | 30 cm | 23 cm | 66 cm | ±0,24 s | 83 cm |
| 30 s | 15 m | 64 cm/s | 24 cm | 17 cm | 55 cm | ±0,20 s | 76 cm |
| 60 s | 37 m | 80 cm/s | 18 cm | 11 cm | 41 cm | ±0,15 s | 72 cm |
| 100 s | 72 m | 91 cm/s | 16 cm | 9 cm | 37 cm | ±0,14 s | 72 cm |

**Hindernisse erst später**: Die ersten Abschnitte sind nur Bahn – breit,
weite Bögen, lange Geraden, schön zum Rasen; nichts kreuzt, nichts wird eng.
Erst wo der Zeitplan bei 15 s steht (`HINDERNIS_AB`, nach gut 6 m Bahn)
kreuzen **Schwalben** (im Abendrot), **Mauersegler** und **Wolkenfetzen**
auf festen, sichtbaren Bahnen – Schwalben und Segler in flachen Schleifen
quer über ein senkrechtes Stück, Fetzen treiben einmal hindurch – und an
**Engstellen** wird die Bahn für ein kurzes Stück schmal (gut halb so
breit). Wann ein Vogel kreuzt, entscheidet der Bau (`phasenSuchen`): so,
dass er weg ist, wenn eine Blase im Zeitplan kommt – auch wer «luft» zu
früh oder zu spät ist, über die ganze Breite. Wer schneller ist als der
Plan, muss ihn selbst abpassen. Jeder achte Abschnitt ist besonders, im
festen Wechsel und einen Abschnitt vorher angesagt: der 8., 24., 40. mit
**Rückenwind** (goldene Pfeile ziehen die Bahn entlang; er trägt mit 85
cm/s – rasen!), der 16., 32., 48. eine Gerade mit einer **Böe** quer über
die Bahn (gut 35 bis 48 cm/s, sichtbare Windstreifen; man tippt von der
Windseite dagegen). Hinter der Blase **kriecht der Abendnebel die Bahn
entlang** (`nebelS`), dem Zeitplan nach, anfangs 1,5 m dahinter, bald gut
70 cm – wer trödelt oder zu lange bremst, den holt er ein.

Nachgebildete Spieler (der Autopilot `pilot` mit 0,15 s Reaktionszeit,
höchstens alle 0,22 s ein Tipp, nicht näher als 21 cm an der Blase, die
Tipp-Orte normalverteilt gestreut, je 24 Läufe):

| Spieler | Median Zeit | Strecke | Ø | Faktor | Punkte (Median / Mittel / bester) |
|---|---|---|---|---|---|
| Anfänger, ±17 cm (gut 30 Bildpunkte hochkant) | 14 s | 6 m | 1,5 km/h | ×1,00 | 62 / 60 / 150 |
| ±10 cm | 34 s | 18 m | 1,9 km/h | ×1,00 | 179 / 191 / 292 |
| vorsichtig, ±5 cm, dem Zeitplan nach | 52 s | 30,5 m | 2,1 km/h | ×1,00 | 305 / 304 / 495 |
| Raser, ±5 cm, bis 150 cm/s, in Kurven langsamer, passt Vögel ab | 51 s | 33 m | 2,4 km/h | ×1,08 | 350 / 339 / 442 |
| ohne Streuung und Verzug, dem Zeitplan nach (12 Läufe) | 100 s | 71,5 m | 2,6 km/h | ×1,00 | 715 / 708 / 716 |
| ohne Streuung und Verzug, Raser bis 180 cm/s (12 Läufe) | 98 s | 81 m | 3,1 km/h | ×1,15 | 895 / 784 / 1025 |

Anfänger landen so bei 10 bis 20 s, Geübte bei 40 bis 70 s. Der Raser kommt
gleich weit wie der Vorsichtige und holt mehr; meist holen ihn ein Vogel,
den er nicht abgepasst hat, oder der Nebel, wenn er zu lange auf einen
gewartet hat. Was die Nachbildung nicht kennt – eine Kurve zu spät gesehen,
einen Vogel falsch gelesen –, macht es schwerer.

#### Punkte und Tacho

Die Punkte hängen nur an Strecke und Spielzeit (`punkteBei`, `faktorBei`):
die weiteste Stelle auf der Bahn in Dezimetern mal dem **Tempofaktor**. Der
Faktor misst das Ø (Strecke durch Spielzeit, in km/h: cm/s × 0,036) gegen
das Ø des Zeitplans (`sRef`; so schnell kriecht auch der Nebel: 1,4 km/h
nach 10 s, 1,8 nach 30 s, 2,2 nach 60 s): je km/h mehr 0,3 mehr, nie unter
×1, nie über ×2. Linear im Tempo, nicht im Verhältnis – so zählt das Tempo
deutlich, aber wer früh davonfliegt und dann zerplatzt, bekommt nicht mehr
als einer, der deutlich weiter kommt:

| Strecke | Zeit | Ø | Faktor | Punkte | |
|---|---|---|---|---|---|
| 30 m | 45 s | 2,4 km/h | ×1,11 | 333 | vorsichtig, etwas vor dem Plan |
| 30 m | 20 s | 5,4 km/h | ×2,00 | 600 | gleich weit, viel schneller: fast doppelt so viel |
| 20 m | 25 s | 2,9 km/h | ×1,34 | 269 | |
| 20 m | 15 s | 4,8 km/h | ×1,98 | 395 | schnell und recht weit: schlägt 30 m langsam |
| 10 m | 8 s | 4,5 km/h | ×1,93 | 193 | Raser, früh geplatzt: weniger als 30 m langsam |
| 50 m | 80 s | 2,3 km/h | ×1,00 | 500 | weit, im Plan: schlägt jeden frühen Raser |

Unten links steht ein **Tacho** aus Messing (`zeichneTacho`, `tachoOrt`):
Die rote Nadel zeigt das Tempo die Bahn entlang (0 bis 10 km/h, gedämpft,
unten im Fenster als Zahl), eine goldene Marke am Rand das eigene Ø, eine
fliederfarbene das Ø des Zeitplans – liegt Gold rechts von Flieder, steigt
der Faktor. Auf dem Schild darunter der Faktor (orange, sobald er über ×1
liegt), das Ø und die Punkte. Er steht nie dort, wo die Blase sein kann (die
Kamera schiebt sie notfalls darüber). Auf der Tafel: die Punkte, darunter,
woran sie zerplatzt ist, Strecke, Zeit, Ø und Faktor – etwa «Am Rand der
Bahn zerplatzt · 24,6 m Bahn in 31 s · Ø 2,9 km/h · ×1,32».

**Sicht**: Man sieht auf jedem Gerät gleich weit. Der Massstab (`messen`)
macht um den Blickpunkt 100 cm in jede Richtung sichtbar (`SICHT`) –
hochkant gibt die Breite das Mass, quer die Höhe; auf dem iPhone hochkant
sind das gut anderthalbmal so viel wie vorher. Der Blickpunkt liegt 42 cm
vor der Blase, in der Richtung, in die die Bahn auf dem nächsten Meter führt
(`blickZiel`) – so sieht man die nächste Kurve früh. Was weiter weg ist als
gut 110 cm vom Blickpunkt, verschwindet im Dunst (`sichtbar`): die Bahn, die
Vögel, die Winde – wer mehr Bildschirm hat, sieht nicht mehr.

**Das Bild**: ein tiefer Abendhimmel in einem einzigen hohen Bild, das mit
dem Weg auf der Bahn hinabgleitet (bei 100 m ist Nacht) – unten die Sonne
über den Alpen mit Strahlen und goldenen und rosa Wolkenbänken, darüber
Flieder und Violett, ganz oben Nacht, Sterne und die Mondsichel; davor
Hügel und das Dorf im Tal mit Kirchturm, das sinkt, wenn die Blase steigt.
Bäume gibt es keine mehr. Die **Stimmungen** wechseln mit dem Weg und werden
angesagt: Abendrot (goldene Bänder), Dämmerung ab 30 m (rosa), Blaue Stunde
ab 60 m (violett), Sternennacht ab 100 m (silbern). Jeder Rand der Bahn ist
ein Lichtband: ein farbiger Schein, ein dunkler Saum (er hebt es vom hellen
Himmel ab), der Kern, ein heller Grat, dazu kurze Lichter in den Farben
dünner Seifenhaut, die die Bänder entlang wandern; innen ein Hauch Film.
Alle zehn Meter ein feiner Strich quer mit der Zahl. Der Nebel füllt die
Bahn hinter seiner Grenze, vorn wallend. Beim Start steht die Bahn auf dem
Gartentisch (unten geschlossen), und beim ersten Start wächst die Blase
erst aus dem Ring. Die Blase ist ein vorgerechneter Seifenfilm in den
Farben dünner Schichten, der sich in ihr dreht, durch eine Maske, die zum
Rand hin mehr spiegelt; darüber Säume, Abendschein, Fensterkreuz, Glanzpunkt
und Gegenschein. Beim Platzen reisst die Haut auf, ein Ring aus bunten
Tröpfchen und Filmfetzen fliegt.

Himmel, Ferne, Tisch und Tacho sind vorgemalt und werden aufgelegt
(`ebenenNeu`); die Bahn wird je Bild gemalt, aber billig: Was ganz im Blick
ist, ist je Rand ein einziger Pfad (auf Geraden nur ihre Enden, vier Striche
in festen Farben), nur was im Dunst verschwindet, kommt stückweise mit
weniger Deckkraft. Gemessen im Software-Raster, zur selben Zeit wie
Marsrover (Median je Bild, beide von ihrer Vorführung gespielt):
iPhone hochkant 3,9–4,2 ms (Marsrover 3,6), iPad 5,7–6,8 ms (Marsrover
5,5–6,4); der Rechner war dabei belastet, die Zahlen schwanken um ein halbes
bis eine Millisekunde. Ein runder Verlauf als Dunst über der ganzen Bahn
kostete auf dem iPad gut 2 ms mehr – darum blendet sie Stück um Stück aus.

Die Gegner fliegen als Blasen aus Licht mit (mit «+3 m» oder «−2 m» auf der
Bahn), und die besten Läufe lassen sich anschauen: Aufgezeichnet werden der
Ort (x in Vierteln, y in Halben) und in `c` die Luftstösse – wie viele (mal
1024), aus welcher Richtung der letzte kam (32 Stufen) und wie weit der
Finger weg war (in 3 cm) –, am Schluss negativ, woran sie zerplatzt ist
(Fassung `t3` seit der Rennstrecke; `t2` zählte die Höhe in einer Gasse,
`t1` Meter). Beim Zuschauen entsteht dieselbe Bahn, und jeder Stoss
erscheint mit Ring und Linien von dort, wo der Finger war. Zehn Klänge, alle
aus vorhandenen: Grillen am Anfang und der Fahrtwind (lauter, je schneller)
als Kulisse, das Pusten, das Platzen mit glitzerndem Nachhall, Tropfen (wenn
der Nebel sie holt), die neue Stimmung (eine Harfe), die Ansage, der
Rückenwind (ein Zischen) und die Böe.

Prüfung 4g49: Der Autopilot kommt über vier gewürfelte Bahnen bis 100 s,
höchstens dreimal mit einer Ersatzgeraden, mit mindestens 600 Punkten, und
der Tacho schlägt aus; alle sechs Figuren und alle drei Hindernisse kommen
vor, die Bahn führt mindestens einen Meter senkrecht hinunter; kein
Hindernis und keine Engstelle, bevor der Plan bei 15 s ist; jeder achte
Abschnitt ist im Wechsel Rückenwind oder Böe und wird angesagt. Mit wenig
gestreuten Tipps (±5 cm, alle 0,2 s) kommt er im Median über 40 s, mit stark
gestreuten (±22 cm, gut 40 Bildpunkte hochkant) nicht über 32 s. Der Raser
(gleich genau, 160 cm/s, in Kurven langsamer, er passt ab, was kreuzt) ist
im Ø mindestens 0,6 km/h schneller als der Vorsichtige und holt mindestens
vier Fünftel von dessen Punkten; in jedem Lauf sind die Punkte genau
`punkteBei(Strecke, Zeit)`. Die Formel an festen Stellen: 30 m in 20 s
mindestens 1,4-mal so viel wie in 45 s, 60 m in 70 s mindestens doppelt so
viel wie 15 m in 10 s, der Deckel ×2, wer dem Plan folgt ×1. Nichts tun,
dauernd unter ihr tippen und sie seitwärts stossen enden bald am Rand, sie
berühren unter dem Finger, nur bremsen auf dem Tisch oder im Nebel; die
Bahn wird schmaler, der Plan schneller, die Luft kürzer, und der Stoss fällt
mit dem Abstand. Die Tafel erscheint mit den Punkten und «Strecke in Zeit ·
Ø · Faktor»; der Tacho steht auf sechs Bildschirmen (hochkant, quer, iPad)
nie unter der Leiste und nie, wo die Blase sein kann, und ist gemalt; die
Sicht ist überall 100 cm. Ein angeschauter Lauf (Fassung `t3`) zeigt
dieselbe Bahn, dieselben Stösse, dieselben Punkte und dasselbe Platzen.

### Wasserläufer (November 2026)

**Wasserläufer** (`wasserlaeufer.js`, `pondSkater`) – ein Teich am
Nachmittag, von oben gesehen. Auf einem Seerosenblatt steht ein
Wasserläufer. **Gesteuert wird wie mit einer Schleuder**, auf jedem Gerät
gleich: Finger oder Maus irgendwo aufsetzen, zurückziehen, loslassen – das
ist ein Ruderschlag, **entgegen der Zugrichtung und so kräftig, wie weit
gezogen wurde**. Beim Ziehen zeigt ein Pfeil Richtung und Stärke (er wird
länger, dicker und wärmer – von Weiss über Gelb nach Rot), **aber nicht, wo
er landet**: Wie weit eine Stärke trägt, lernt man. Wer in den kleinen Kreis
um den Aufsetzpunkt zurückzieht, bricht ab. Der Wasserläufer steht still
(er wippt nur leicht), dreht sich zum Ziel, und seine Mittelbeine greifen
nach vorn und spannen sich wie ein Gummi. Ziel: von Blatt zu Blatt den Bach
hinauf.

Die Steuerung in Zahlen (`zugWert`, `schlag`): Der kleine Kreis, in dem
nichts geschieht, misst 4 % der kürzeren Bildseite (mindestens 12 Pixel);
volle Stärke bei 30 % der kürzeren Seite (90 bis 220 Pixel, auf dem iPhone
hochkant 117). Die Stärke 0 bis 1 gibt 14 bis 150 cm/s (`J_MIN`, `J_MAX`),
linear. Auf dem Wasser klingt das Gleiten in 0,35 s auf gut ein Drittel ab
(`TAU_W`), dazu bremst es fest um 10 cm/s² (`MU_W`): Stärke 0,25 trägt aus
dem Stand gut 13 cm, 0,5 gut 25 cm, 0,75 gut 36 cm, 1 knapp 48 cm – fast
genau linear, ein halber Zentimeter je Hundertstel. Ein Blatt bremst kaum
stärker als das Wasser (`TAU_B` 0,3 s, `MU_B` 14 cm/s²): Wer zu kräftig
schleudert, rutscht hinüber und auf der anderen Seite ins Wasser; gelandet
ist er unter 9 cm/s (`LANDEN_V`), wenn seine Mitte gut innerhalb des Randes
ist (2,2 cm, bei kleinen Blättern ein gutes Drittel des Halbmessers) – wer
am Rand zur Ruhe kommt, rutscht ab. Laub ist rau und hält fest. Ein Schlag
im Gleiten geht auch (mit der Schleuder, genauso), mehrere zählen zusammen;
das Kraftmass bleibt: zwei Schläge kurz nacheinander, dann kommt die Kraft
mit 1,2 Schlägen je Sekunde wieder. Mit der Tastatur: ← und → zielen (kurz
drücken knapp 3°, halten dreht weiter), ↑ zielt gerade bachauf, Leertaste
oder Enter halten lädt die Stärke (voll nach 0,9 s), loslassen schleudert,
Escape bricht ab.

**Die Blätter sinken schnell**, sobald er darauf sitzt (`haltBei`): ein
mittleres anfangs nach gut 2 s, später nach weniger als einer. **Ein Ring
aus Punkten** rund um das Blatt zeigt die Zeit, die bleibt – sie verlöschen
im Uhrzeigersinn, hellgrün, dann gelb, zuletzt rot und pulsierend; in der
letzten Zeit läuft das Blatt sichtbar voll. **Der Fisch kommt schneller**:
Auf offenem Wasser steigt fast sofort (`geduldBei`) ein Schatten unter ihm
auf, wird dunkler, folgt ihm und schnappt nach der Warnung (`warnungBei`) zu
– mit der Strecke immer früher. Wer vorher ein Blatt erreicht, dem schnappt
er ins Leere.

**Wege wählen:** Vorne liegt in jeder Reihe mehr als ein Blatt – meist drei,
in engen Bächen zwei –, verschieden gross: **ein grosses ist leicht zu
treffen, sinkt aber schneller; ein kleines ist schwer zu treffen und hält
länger** (die Haltezeit geht mit dem Halbmesser, ein grosses hält gut drei
Viertel so lang wie ein mittleres, ein kleines ein gutes Drittel länger).
Ab Reihe 6 pendelt manchmal eines in der Strömung hin und her (3 bis 6,5 cm,
alle 4,5 bis 7 s) – wer darauf landet, schleudert von einem fahrenden Blatt.
**Die Punkte: die Strecke, dazu Boni** (`werten`). Grundlage ist, wie weit
er den Bach hinaufkommt: **ein Punkt je 10 cm** (`PUNKT_CM`) bis zum
höchsten Blatt, auf dem er stand – je Reihe also zwei bis drei. Wer quer
oder zurück springt, bekommt nichts, auch im Kreis herum nicht. **Boni gibt
es nur für einen Sprung in eine neue Reihe**, je einen Punkt, und sie
steigen als Schrift über ihm auf:

- **Volltreffer** – mitten auf dem Blatt gelandet, höchstens 15 % des
  Halbmessers plus 2,5 mm neben der Mitte (`VOLL_ANTEIL`, `VOLL_CM`;
  auf einem grossen Blatt gut 1,5 cm, auf einem kleinen knapp 1 cm).
- **Knapp entwischt** – gelandet, als der Fisch höchstens 0,08 s vor dem
  Biss war (`KNAPP_S`). Weite Sprünge landen oft knapp; der Weg ist so
  gelegt, dass er vor dem Biss reicht.
- **Letzter Drücker** – abgesprungen, als dem alten Blatt nur noch ein
  Viertel seiner Zeit blieb (`DRUECKER_REST`, der Ring ist dann rot).
- **Kleines Blatt** – auf dem kleinen Blatt der Reihe gelandet, dem
  schwersten.

Simuliert (Autopilot mit Streuung, je 8 Läufe bis 120 s) machen die Boni
gut ein Zehntel der Punkte aus: geübt (±3°, ±5 %, 0,35 s) 52 s, 45 Reihen,
162 Punkte, davon 15 % Boni (Volltreffer bei 31 % der Reihen, knapp
entwischt bei 16 %); mittel (±6°, ±10 %, 0,5 s) 31 s, 71 Punkte, 10 %;
Anfänger (±10°, ±20 %, 0,7 s) 21 s, 28 Punkte, 10 %. Der Autopilot springt
sofort und nimmt meist das grosse Blatt – letzter Drücker und kleines Blatt
sind die Boni der Mutigen. Am Ende steht die Strecke in Metern und die
Summe der Boni auf der Tafel, beim Untergehen auch, woraus die Punkte
bestehen. Aufgezeichnet wird ab Fassung `t3` (die Punkte stehen im Takt);
Läufe der alten Zählung spielt der Geist nicht mehr ab.

| Reihe | Abstand | Blätter gross / mittel / klein | halten | Schatten + Warnung | Spielraum mindestens |
|---|---|---|---|---|---|
| 1 | 20 cm | 9,5 / 7,3 / 5,4 cm | 1,6 / 2,1 / 2,8 s | 0,3 + 0,85 s | ±7,5° / ±0,13 |
| 5 | 22 cm | 8,6 / 6,6 / 4,9 cm | 1,4 / 1,8 / 2,45 s | 0,28 + 0,8 s | ±6,5° / ±0,11 |
| 10 | 26 cm | 7,2 / 5,6 / 4,2 cm | 1,05 / 1,4 / 1,8 s | 0,24 + 0,73 s | ±5° / ±0,08 |
| 20 | 29 cm | 6,0 / 4,6 / 3,5 cm | 0,76 / 1,0 / 1,3 s | 0,21 + 0,66 s | ±3,7° / ±0,06 |
| 30 | 30 cm | 5,5 / 4,2 / 3,3 cm | 0,63 / 0,81 / 1,05 s | 0,2 + 0,62 s | ±3,2° / ±0,05 |
| 50 | 32 cm | 5,0 / 3,9 / 3,0 cm | 0,51 / 0,65 / 0,85 s | 0,2 + 0,56 s | ±2,8° / ±0,04 |

Die ersten drei Reihen sind zum Hineinfinden, danach wird es zügig schwerer
(`schwere`: nach 10 Reihen sechs Zehntel der Härte), und ab Reihe 18 kommt
eine zweite Rampe dazu (`spaet`), damit auch Geübte bald an ihre Grenze
kommen.

**Weg zuerst:** Die Welt entsteht aus dem Zufall und hängt nur an der Saat,
die Runde nur an Spielzeit, Saat und den Schlägen (Zeit, Richtung,
Stärke). Sie ist immer zu schaffen: Reihe um Reihe wird gelegt
(`reiheLegen`) und nachgerechnet (`fensterVon`, `fensterReicht`) – von
jedem Blatt der vorigen Reihe aus (aus der Mitte jedes Teils, aus dem
Stand; ein pendelndes von beiden Enden und aus der Mitte seines Weges)
muss mindestens ein stilles Blatt der neuen Reihe zu treffen sein, mit dem
Spielraum der Tabelle in der Richtung und in der Stärke, auch um sieben
Zehntel von beidem zugleich daneben, und bevor der Fisch schnappt. Sonst
wird die Reihe neu gelegt, enger und mit grösseren Blättern. Das Rechnen ist
ein Generator: Im Spiel bekommt es je Bild höchstens 2 ms und macht im
nächsten weiter (`planBis`). Ein Autopilot (`pilot`) rechnet mit derselben
Physik voraus, sucht das Fenster mit dem meisten Spielraum und schleudert
in seine Mitte – mit Streuung in Richtung und Stärke und einer
Reaktionszeit, wenn er einen Menschen nachahmen soll; merkt er im Gleiten,
dass es nicht reicht, schleudert er nach.

Nachgebildete Spieler (`pilot`, je Schlag normalverteilt daneben, je 20
Läufe bis 150 s): genau (±0°, 0,3 s Reaktion) überlebt immer (rund 135
Reihen); geübt (±3° in der Richtung, ±5 % in der Stärke, 0,35 s) kommt im
Median 60 s weit (51 Reihen, Hälfte zwischen 50 und 62 s); mittel (±6°,
±10 %, 0,5 s) 35 s; Anfänger (±10°, ±20 %, 0,7 s) 19 s (9 Reihen, Hälfte
zwischen 14 und 21 s). Keiner scheitert in den ersten zehn Sekunden.
Geübte gehen am Ende meist unter, weil das Blatt sinkt, während sie noch
zielen oder auf Kraft warten; Anfänger, weil der Fisch sie erwischt, wenn
das Nachschleudern zu lange dauert. Mit 0,5 s Reaktion, je 10 Läufe (Median):
±3° mit ±5/10/20 % in der Stärke 54/50/31 s, ±6° 41/40/28 s, ±10° 31/29/24 s.
Die Reaktionszeit zählt so viel wie die Streuung: ±3°/±5 % mit 0,7 s kommt
nur gut 30 s weit. Der
Autopilot kennt die Mitte jedes Fensters, ein Mensch nicht – es wird also
schwerer.

Jede achte Reihe ist besonders, im festen Wechsel und angesagt, sobald er
auf der Reihe davor sitzt (die dafür länger hält): die 8., 24., 40. eine
**Strömung** – ein Seitenbach reisst quer über den Weg (weisse Schlieren, ein
kiesiger Arm über beide Ufer), darauf treibt Ahornlaub; hinüber geht es auf
dem Laub (es ist rau und hält ihn, das Tempo des Laubs gibt der Schlag mit),
und wer zu weit mitgetragen wird, ist fort. Darüber wartet ein
Seerosenteppich fast so breit wie der Bach. Die 16., 32., 48. eine
**Hechtgrube** – tiefes, dunkles Wasser, ein grosser Hecht zieht seine
Kreise quer über den Weg, und der Teppich drüben liegt so weit (57 bis
66 cm), dass ein Schlag nicht reicht: **zwei Schleuderschläge, der zweite
im Gleiten**. Den Moment wählt man nach dem Hecht; der kleine Fisch ist
hier vorsichtiger (er wartet dreimal so lange).

Die Welt wechselt bachaufwärts, jede mit einem besonderen Abschnitt
beginnend: **der Seerosenteich** am Nachmittag (Schilf mit Rohrkolben,
Sumpfschwertlilien, Erlenzweige, Wasserlinsen, Libellen), **der Bachlauf**
zwischen bemoosten Steinen (Farne, Vergissmeinnicht, Buchenzweige, sanfte
Strömung bachab), **der Mühlenteich** im goldenen Licht (Ufermauer, Pfähle,
Brennnesseln, Kastanienzweige, Federn), **das Moor** in der Dämmerung
(torfbraunes Wasser mit rosa Himmel darin, Wollgras, Torfmoos, Birken,
Glühwürmchen) und **die Quelle** in der Nacht (Mond und Sterne im Wasser,
Fichten, Glühwürmchen). Dazwischen gehen Farben, Breite und Windung des
Baches über gut 30 cm ineinander über.

Das Bild: klares Wasser von oben – der Grund im Flachen sandig mit Kieseln,
in der Mitte tief, und das Licht der Sonne bündelt sich zu **Lichtnetzen**,
die über den Grund ziehen (vier Phasen, fest in den Kacheln, im Flachen
kräftig und in der Tiefe schwach, ineinander übergeblendet). Wo die Füsse des Wasserläufers das Wasser
eindrücken, sieht man helle Ringe – und am Grund **runde Schatten mit
hellem Rand**, weil jede Delle das Licht zur Seite lenkt; je tiefer das
Wasser, desto weiter versetzt. Beim Zielen greifen die Mittelbeine nach vorn,
beim Schlag schwingen sie zurück, und Ringe laufen aus – je kräftiger,
desto grösser. Die Seerosenblätter haben Kerbe, Adern,
einen zur Sonne hellen Rand, Glanz, Flecken und Wassertropfen, manche eine
Blüte; ihre Stängel und Schatten sieht man am Grund. Über den Ufern hängen
Zweige ins Bild, die näher an uns sind und schneller vorbeiziehen. Beim
ersten Start gleitet der Blick vom Bach oben hinunter zum Wasserläufer.

Grund, Wasserfarbe, Ufer, Pflanzen, Schatten der Blätter, stilles Treibgut,
die Seitenbäche und die Lichtnetze liegen in vorgemalten Kacheln, die Stufe
um Stufe gemalt werden, bevor sie ins Bild kommen, und dann Punkt auf Punkt
aufgelegt werden. Für die Lichtnetze trägt jede Kachel vier Ausschnitte so
breit wie das Wasser (`lichtnetzePhasen`): Beim Wechsel wird die neue Phase
einmal in die Kachel gelegt, im letzten Drittel jeder Phase die nächste
darüber geblendet. Je Bild kommen dazu: die Blätter, der Wasserläufer, die
Fische (der Hecht vorgedreht in 32 Richtungen), das Laub, Ringe, Glitzern,
Libellen (vorgemalt), Zweige und Blätter (auf ihren Inhalt zugeschnitten),
die Punkte des Rings (vorgemalt – ein gezeichneter Bogen kostete im
Software-Raster fast eine Millisekunde), der Pfeil beim Zielen. Gemessen
im Software-Raster (Median je Bild, abwechselnd mit dem Marsrover, an sechs
Stellen über die ganze Strecke): iPhone hochkant das 1,27fache des
Marsrovers (die Fassung mit der Drehung lag bei derselben Messung beim
1,18fachen); wo eine Strömung im Bild ist, bis gut das 1,4fache.

Die Gegner laufen als Wasserläufer aus Licht mit, und die besten Läufe
lassen sich anschauen: Aufgezeichnet werden der Ort (in Vierteln), in `c`
die Schläge (mal 10000), die Spannung beim Zielen (0 bis 9, mal 1000) und
die Blickrichtung (in Hundertsteln), am Schluss negativ, woran es endete.
So sehen Geist, Zuschauen und Mehrspieler dasselbe: wie er sich zum Ziel
dreht, die Beine spannt und schleudert – beim Zuschauen mit demselben
Pfeil. Fassung `t3` (seit den Punkten aus Strecke und Boni; `t2` zählte
Reihen; als Winkel – im Multiplayer dreht er sich zwischen zwei Proben
weiter, ein neuer Schlag oder eine neue Spannung springt). Jeder Schlag
steht zudem mit Zeit, Richtung und Stärke in `state.eingaben`. Dreizehn
Klänge, alle aus vorhandenen: Teich, Bach und Grillen als Kulisse, der
Ruderschlag (lauter, je kräftiger), die Landung, der Fisch, der aufsteigt,
das Schnappen, das Sinken, die Strömung, der Hecht, der Weltwechsel, die
Ansage und ein Bonus.

Prüfung 4g50: Mit der Maus wie ein Mensch – aufsetzen, schräg
zurückziehen: Er dreht sich zum Ziel, der Pfeil zeigt Richtung (entgegen
dem Zug) und Stärke (halber Zug, halbe Stärke), loslassen gibt genau diesen
Schlag; hinaus und zurück in den kleinen Kreis bricht ab; mit der Tastatur
zielen ← und →, die Leertaste lädt. Der Autopilot kommt über vier
gewürfelte Welten bis 80 s, ohne dass der Bau einer Reihe ausweichen muss,
mit ±1°/±2 % Streuung ebenso bis 60 s; alle fünf Welten kommen vor; jede
achte Reihe ist im Wechsel Strömung oder Hechtgrube und wird angesagt;
meist liegen drei Blätter in einer Reihe, verschieden gross, das grosse hält
kürzer, manche pendeln. Stark gestreut (±10°, ±20 %, 0,7 s) ist im Median
nach höchstens 26 s Schluss, wenig gestreut (±3°, ±5 %, 0,35 s) kommt über
35 s. Auf offenem Wasser kommt der Schatten des Fisches fast sofort und der
Biss anfangs nach höchstens 1,4 s, später deutlich früher; wer nichts tut,
geht mit dem ersten Blatt unter; die Kurve wird schwerer. Die Punkte sind
Strecke plus Boni (die Boni weniger als die Hälfte der Strecke); gestellt
gibt dieselbe Art Landung einmal keinen, einmal alle vier Boni, knapp
daneben keinen, und ein Sprung zurück auf eine tiefere Reihe nichts. Die
Tafel erscheint mit Punkten, Grund und Strecke; ein angeschauter Lauf
(Fassung `t3`) zeigt dieselbe Welt,
dieselben Schläge, dasselbe Zielen (den Pfeil), dieselbe Zahl und dasselbe
Ende.

### Polwechsel (November 2026)

**Polwechsel** (`polwechsel.js`, `poleSwitch`) – ein tiefer, senkrechter
Schacht. Eine Stahlkugel fällt hinunter, und die Wände links und rechts sind
aus Magneten: **rot** (Nordpol, «N»), **blau** (Südpol, «S»), dazwischen
graue, unmagnetische Platten. Die Kugel ist selbst ein Magnet, rot oder blau.
Eine Regel: **Ein Tipp polt sie um.** Ungleiche Farben ziehen sich an, gleiche
stossen sich ab, und so bestimmt die Polung zusammen mit den Farben der Wände,
wo die Kugel quer im Schacht liegt (`zielBahn`):

| Die Wände, von der Kugel aus | Wo sie hingeht |
|---|---|
| eine zieht an (die andere stösst ab oder ist grau) | an die Wand, die anzieht |
| eine stösst ab, die andere ist grau | an die graue Wand |
| beide stossen ab | in die Mitte |
| beide ziehen an, oder beide sind grau | sie bleibt, wo sie ist |

Quer durch den Schacht stehen **Sperren** mit einer Lücke links, in der Mitte
oder rechts, und an manchen Magneten sitzen **Stacheln**: Wer dort an der
Wand liegt – oder von der Wand angezogen wird –, ist hin. Weil die Farben der
Wände den Schacht hinunter wechseln, bedeutet dieselbe Polung an jeder Stelle
etwas anderes: Man liest die Farben voraus und polt im richtigen Moment um,
manchmal, um die Bahn zu wechseln, manchmal, um in ihr zu bleiben, wenn die
Wände ihre Farben tauschen. Die Farbe der Kugel wechselt nur mit einem Tipp,
nie von selbst – tauschen die Wände ihre Farben, wandert sie, bleibt aber, wie
sie ist. Der erste Tipp lässt die Kugel los (sie hängt am Halter oben im
Labor); jeder weitere polt um. Vor dem Start steht die Regel im Hinweis («Die
rote Kugel zieht es zu Blau, die blaue zu Rot»), und beim Loslassen wird sie
kurz angesagt. Gezählt wird die Tiefe in Metern.

**Die Bewegung quer** (`querSchritt`): Eine Wand, die anzieht oder abstösst,
wirkt mit `A0 + A1 · e^(−d/14)` (1000 + 2600 Einheiten/s², d der Abstand) –
je näher, desto stärker. Stossen beide ab, hält sie die Mitte wie eine Feder.
Nach einem Tipp ist sie so in 0,16 s an der anderen Wand (die eine zieht, die
andere stösst), in 0,2 s (nur eine stösst), in 0,3 s (nur eine zieht), in
0,24 s in der Mitte. Die Tiefe hängt nur an der Spielzeit (`yBei`), die Polung
bewegt sie nur quer; an einer anziehenden Wand schleift sie mit Funken, wird
aber nicht gebremst – so bleibt die Runde für alle gleich und ein Abschnitt
genau planbar.

**Abwechslung im festen Takt**: Ab dem 16. Abschnitt ist jeder achte
besonders, vorher angesagt – zuerst zweimal ein **Stromausfall** (der 16. und
24., nach rund 20 und 27 s), dann im Wechsel ein Wechselfeld und ein
Stromausfall (32., 48. … und 40., 56. …). Im **Stromausfall** («gerade durch –
die Farbe darf bleiben») gehen die Magnete aus, der Schacht wird dunkel, auf
den toten Magneten blinken grüne Notlichter; die Kugel fällt in ihrer Bahn
gerade durch eine Gasse aus drei Sperren, und danach geht es mit ihrer Farbe
weiter – umpolen muss man nicht (nach der Rückmeldung: «die Kugel darf die
bestehende Farbe behalten»). Wer will, kann es trotzdem: Im Dunkeln wirkt
keine Kraft, die Kugel bleibt in ihrer Bahn, leuchtet dort heller in ihrer
Farbe, jeder Tipp wechselt sie sichtbar (Puls, Klang), und unten zeigt ein Ring
in ihrer Farbe (mit Pfeil, solange das Ende noch unter dem Bild liegt), an
welche Wand sie geht, wenn der Strom wieder da ist, gestrichelt in der anderen,
wohin nach einem Tipp. Das erste **Wechselfeld** («im Takt umpolen») kommt nach
rund 35 s: Beide Wände
tauschen im Takt ihre Farben (0,6 s, später 0,4 s) – Rauten auf den Magneten
laden sich vor jedem Wechsel auf, er blitzt und tickt. Im ersten Wechselfeld
hält nur, wer bei jedem Wechsel umpolt; ab dem zweiten ist es gemischt:
Manche Lücken liegen auf der anderen Seite, dann trägt der Wechsel die Kugel
hinüber. Dazu fünf **Zonen**, mit Namen angesagt: das alte **Labor** (glasierte
Kacheln, Kupferleitung, Messuhren, eine Spule, eine Lampe im Drahtkorb), ab
70 m das **Bergwerk** (Fels mit Schichten und Erzadern, Türstöcke,
Grubenlampen), ab 180 m die **Kristallhöhle** (Drusen aus Magnetit, der
glitzert), ab 330 m die **Magmakammer** (Basaltsäulen, glühende Risse,
aufsteigende Glut) und ab 520 m der **Glühende Kern**. Die Lagen kommen nach
und nach: zuerst nur Wände in zwei Farben, ab dem fünften Abschnitt gleiche
Farben (die Mitte) und Stacheln, ab dem neunten graue Wände, ab dem zehnten
die Zange (zwei Sperren dicht hintereinander), später Reihen, in denen beide
Wände ziehen und die Kugel bleibt, wo sie ist.

Der Schacht entsteht aus dem Zufall, **Weg zuerst** (`naechsterAbschnitt`):
Ein Abschnitt beginnt, wenn die Kugel in ihrer Bahn angekommen ist; in ihrer
Reihe kommt ein Hindernis, das genau diese Bahn frei lässt (eine Sperre, die
Zange oder Stacheln an den anderen Wänden), dann die Grenze zur nächsten
Reihe, deren Farben mit der Polung danach die neue Bahn geben. Ist die Polung
eine andere, ist an der Grenze ein Tipp geplant. Die Grenze liegt so, dass die
Kugel ihre Bahn erst verlässt, wenn sie am Hindernis vorbei ist – auch wer um
die ganze Luft zu früh tippt –, und das nächste Hindernis kommt erst, wenn sie
in der neuen Bahn ist – auch wer um die ganze Luft zu spät tippt. Wie sie sich
dabei bewegt, wird genau nachgerechnet (`uebergangAb`), von der Kugel aus, wie
sie nach dem Plan gerade ist, und jeder Abschnitt wird mit allen Ecken der Luft
durch den echten Schacht geprüft (`sicher`), dazu alle Tipps gleich weit
daneben und jeder einzeln dazwischen – jeder Tipp genau zu seiner Zeit; hält
er nicht, folgt ein Versuch mit mehr Platz. Die Übergänge werden dicht
abgetastet, denn wie lange die Kugel unterwegs ist, wächst nicht immer mit dem
Abstand: Wer ganz früh tippt, schlägt vielleicht drüben an und kehrt früher um
als einer, der etwas später tippt. Eine Reihe ist mindestens 0,3 s lang und gut zwei Kugeln hoch.

| Spielzeit | Tiefe | Luft je Tipp | Fall | Sicht unter der Kugel |
|---|---|---|---|---|
| 0–8 s | 0–25 m | ±300 ms (bis 24 s dazu mehr Platz um den Weg) | 3,2 m/s | 4,4 s |
| 15 s | 54 m | ±300 ms | 5,2 m/s | 2,7 s |
| 20 s | 84 m | ±300 ms | 6,5 m/s | 2,2 s |
| 25 s | 119 m | ±213 ms | 7,7 m/s | 1,8 s |
| 30 s | 160 m | ±128 ms | 8,7 m/s | 1,6 s |
| 45 s | 312 m | ±57 ms | 11 m/s | 1,2 s |
| 60 s | 500 m | ±36 ms | 13,5 m/s | 1,0 s |
| 90 s | 949 m | ±20 ms | 16 m/s | 0,86 s |

Ab 33 s wird die Luft noch einmal stetig enger (`E_SPAET`), nie unter ±13 ms
– sonst fiele ein sehr genauer Spieler minutenlang. Die ersten gut zwanzig
Sekunden sind gemütlich, zum Hineinfinden. Nach den Rückmeldungen («am Anfang
noch ein bisschen langsamer», später «immer noch etwas zu schwer – nur 60 bis
70 Punkte nach mehr als zehn Versuchen») fällt die Kugel am Start nur 3,2 m/s
und wird bis 20 s nur sanft schneller, jeder Tipp hat bis 23 s ±300 ms und bis
24 s noch mehr Platz um den Weg, und die Härte (neue Lagen, mehr Tipps je
Sekunde, engere Luft) setzt erst ab 20 s ein und steigt flacher als zuvor; die
ganze frühere Kurve liegt so gut 12 s später. Der Schacht ist auch etwas
weiter zu sehen (`SICHT` 140 Einheiten unter der Kugel statt 128). Der erste
Abschnitt verlangt einen Tipp, der zweite keinen, dann kommen die Lagen nach
und nach; die Kristallhöhle (180 m) erreicht man nach gut 32 s. Je Sekunde sind
in den ersten zehn Sekunden 0,4 Tipps nötig, bis 30 s gut 0,5, nach 30 s gut
einer (mit dem ersten Wechselfeld), nach 45 s 1,3. Nachgebildete Spieler,
deren Tipp um den geplanten Moment streut (Normalverteilung, je 40 Läufe im
echten Spiel): 100 ms kommen im Median 39 s weit (246 m), 70 ms 46 s (320 m),
55 ms 50 s (375 m), 40 ms 53 s (410 m), 30 ms 65 s (565 m), 20 ms 100 s
(1100 m). Vorher waren es 23 s mit 100 ms und 29 s mit 70 ms. Wer die Farben falsch
liest, kommt weniger weit – das bildet die Rechnung nicht ab. Wer nichts tut,
zerschellt nach knapp 3 s; wer dauernd tippt, schon an der ersten Sperre.

Ein Tipp gilt zu seiner Zeit, nicht erst im nächsten Bild (`tippen`,
`voraus`). Auf der Tafel: die Meter, darunter, woran es lag, die Zeit und wie
oft umgepolt wurde. Bis Dezember 2026 hiess es «Knapp!» mit Funken, wenn die
Kugel ganz nah an einer Sperre vorbeikam – ohne Punkte, das ist weg.

**Das Bild.** Die Magnete leuchten von innen: vorn die Kupferwicklung, zum
Schacht hin der Polschuh in seiner Farbe, darauf «N» oder «S» (lesbar auch
ohne Farben), und ihr Licht fällt rot und blau in den Schacht. Eisenspäne auf
den Magneten neben der Kugel richten sich nach dem Feld. Zwischen Kugel und
Wand stehen **Feldlinien**: Zieht eine Wand an, verbinden Bögen Kugel und
Magnet, die Farbe geht von der einen in die andere über, und Lichtperlen
fliessen zur Wand; klebt sie an, umfassen kurze Bögen die Stelle. Stösst eine
Wand ab, laufen von Kugel und Magnet Wellen in ihrer gemeinsamen Farbe
aufeinander zu. Ein **Ring in der anderen Farbe** zeigt dezent, wohin ein Tipp
die Kugel gerade brächte. Die Kugel ist ganz in ihrer Farbe: satt rot mit «N»
oder satt blau mit «S», glänzend lackiert, mit Glanzlicht oben und einem
hellen Widerschein unten – so sieht man die Polung auf einen Blick, auch neben
einem Magneten der anderen Farbe; dessen Licht fällt nur als schmaler Saum um
sie herum, nie auf sie. Schein, Schweif, Puls und Funken beim Umpolen sind
immer in ihrer eigenen Farbe, und die Farbe wechselt sofort mit jedem Tipp –
und nur dann (nach der Rückmeldung, die Kugel solle konsequent rot oder blau
sein). Beim Anschlag an eine Wand Funken und ein Klack. Der Sturz:
Funkenregen, die Kugel prallt ab, verlischt in ihrer Farbe und fällt ins
Dunkel, die Magnete flackern (Kurzschluss). Beim
ersten Start gehen die Magnete von oben nach unten an. Die Rückwand zieht
langsamer vorbei als die Wände (Tiefe), an jeder Zonengrenze kreuzt ein
Träger; was in der Luft liegt, wechselt mit der Zone (Staub im Licht, Glitzern
im Magnetit, Glut). Die Hintergründe sind gedämpft und dunkel, leuchten
sollen die Magnete und die Kugel.

Rückwand und Wände je Zone, die Magnete (Kappe, Stück, Kappe), ihr Licht im
Schacht, Sperren, Stacheln, Kugel und Schein sind vorgemalt und werden Punkt
auf Punkt aufgelegt (ein Stück Wand ist eine ganze Zahl Bildpunkte hoch); die
Zonen werden im Voraus gemalt, eine je Bild, und was weit oben liegt, wird
freigegeben. Gemessen im Software-Raster, im Wechsel mit Marsrover auf
demselben Rechner (Median je Bild): iPhone hochkant 4,1–4,2 ms (Marsrover
3,8), quer 2,7–3,0 ms (4,0–4,3), iPad 5,4–5,9 ms (5,7–6,1). Hochkant und auf
dem iPad gibt die Sicht unter der Kugel (`SICHT`, 128 Einheiten) die Grösse
vor, quer ebenso – dort ist der Schacht darum schmal, damit man überall gleich
weit voraus sieht.

Die Gegner fallen als Kugeln aus Licht mit, und die besten Läufe lassen sich
anschauen: Aufgezeichnet werden der Ort quer (in Zehnteln), die Tiefe und in
`c` die Polung (unterstes Bit) und darüber, wie oft umgepolt wurde (Fassung
`t3` seit dem noch gemütlicheren Anfang; Läufe früherer Fassungen gehören zu
einem anderen Schacht). Zwölf Klänge, alle aus vorhandenen: das Brummen der Magnete (es folgt
dem Feld um die Kugel) und der Fallwind als Kulisse, das Umpolen, der
Anschlag an der Wand, Funken, der Zonenwechsel, die Ansage, Strom aus und
Strom an, der Takt des Wechselfelds, der Sturz und der Fall ins Dunkel.

Prüfung 4g51: Der Autopilot kommt über vier gewürfelte Schächte bis 100 s und
bis in den Kern, ohne dass die Planung ausweichen muss; ebenso, wer jeden Tipp
um 95 % der Luft zu früh, zu spät oder im Wechsel setzt. Alle Lagen, Wände und
Lücken kommen vor; ab dem 16. ist jeder achte Abschnitt besonders (zweimal
Stromausfall, dann im Wechsel Wechselfeld und Stromausfall), angesagt, und alle
Zonen werden angesagt. Den ersten Tipp
deutlich zu spät, nichts tun und dauernd tippen enden bald; im ersten
Stromausfall muss niemand umpolen (nach dem Plan kommt sie ohne Tipp durch),
aber ein Tipp im Dunkeln zählt: Sie wechselt dort die Farbe, bleibt in ihrer
Bahn und zerschellt nach dem Strom an der Sperre für die andere Seite; die
Regel stimmt;
die Luft wird enger, die Kugel schneller. Die Tafel erscheint; ein
angeschauter Lauf zeigt denselben Schacht, dieselbe Zahl und denselben Sturz.

### Liftboy (November 2026)

**Liftboy** (`liftboy.js`, `liftBoy`) – ein Grandhotel der Belle Époque bei
Nacht, ein hoher Lichthof mit Galerien, Palmen, Kronleuchtern und einem
Glasdach. Nebeneinander stehen Lifte aus Messing und Mahagoni, die laufen wie
ein Paternoster: In jedem Schacht eine endlose Kette offener Kabinen, ohne
Türen und ohne Halt, der eine Schacht hinauf, der nächste meist hinunter,
jeder in seinem Tempo. In einer Kabine steht der Liftboy (rote Uniform,
Käppi). Eine Regel: **Ein Tipp, und er steigt in die Kabine nebenan.**

Das gelingt nur, wenn drüben gerade eine Kabine auf seiner Höhe ist. Liegt
ihr Boden fast bündig mit seinem (`BUENDIG`), ist es «Bündig!»; innerhalb
von `LUFT_Y` (so viel Luft hat er über dem Käppi) geht es noch. Sonst endet
die Runde (`schrittBei`):

    stolpern   drüben liegt der Boden höher – über die Schwelle gestolpert
    kopf       drüben liegt er tiefer – den Kopf an der Decke angeschlagen
    leer       drüben ist keine Kabine (die Lücke der Kette, oder dort ist
               der Schacht zu)
    besetzt    in der Kabine steht ein Gepäckwagen, eine Dame mit
               Hutschachteln, ein Herr im Frack, der Zimmerservice, eine Palme
               oder ein Bernhardiner – sie trägt oben ein rotes Licht
    oben/unten er hat zu lange gewartet: Jeder Schacht ist nur in einem Band
               offen und beleuchtet, darüber dreht sich das Rad im
               Maschinenraum, darunter liegt der Keller

Gezählt werden **Punkte**: jeder Lift einer, und jeder bündige Wechsel einen
dazu («Bündig! +1») – wer sauber umsteigt, holt fast doppelt so viel wie
einer, der sich gerade noch hinüberrettet. Auf der Tafel stehen die Punkte,
darunter die Lifte und davon die bündigen. Bis Dezember 2026 zählte «Bündig»
dazu eine Serie hoch («Bündig ×3 +1», der Ton höher), und am Rand des
Fensters hiess es «Knapp!» – beides ohne Punkte, beides ist weg. Ein Tipp gilt zu seiner Zeit (`tippen`, `voraus`);
mitten im Schritt (`SCHRITT`, 0,2 s) zählt keiner. Der erste Tipp setzt die
Lifte in Gang. Vor seiner Kabine glänzt eine Stufe aus Messing – an ihr sieht
man, wie der Boden drüben steht.

Das Hotel entsteht aus dem Zufall und ist immer zu schaffen (`liftNeu`):
Zuerst der Weg – Lift um Lift, wann und auf welcher Höhe der Schritt in den
nächsten Schacht genau bündig ist –, dann die Kette drüben: so gelegt
(`y0`), dass in diesem Augenblick eine freie Kabine dort ist. Das Fenster ist
±`e` = `LUFT_Y` geteilt durch das Tempo, mit dem die zwei Böden aneinander
vorbeigleiten (gegenläufig die Summe der Tempi, gleichläufig der
Unterschied); die nächste Kabine gleitet erst eine Teilung (`P`) später
vorbei. Jede andere Kabine, die ihm vom frühesten möglichen Tipp bis zum
Hinausfahren bündig begegnet, ist besetzt (`blk`) – wer zu früh will, muss
sie vorbeiziehen lassen, und der Weg ist der einzige. Das offene Band reicht
in Fahrtrichtung so weit, dass er nach dem spätesten Tipp noch eine kurze
Reserve hat (`RESERVE0` bis `RESERVE1`), und nie länger als gut anderthalb
Sekunden Warten. Meist laufen Nachbarn gegeneinander (kurzes Fenster), ab und
zu gleich (`gleich`: sie überholen einander langsam, ein langes Fenster zum
Durchatmen). Der Weg bleibt im Hotel (`Y_UNTEN`, `Y_OBEN`): Wo er zu hoch
oder zu tief würde, kehrt die Richtung.

Schwerer wird es mit jedem Lift: Die Ketten laufen schneller (`TEMPO0` bis
`TEMPO_MAX`, über `TEMPO_WEG`), öfter ziehen besetzte Kabinen vorbei, die
Reserve wird knapper. Die ersten sechs Lifte (`EINSTIEG`) sind zum
Hineinfinden: langsam, nichts besetzt. Das Fenster bei gegenläufigen
Nachbarn (Mittel):

| Lift | 0 | 5 | 10 | 20 | 40 | 80 |
|---|---|---|---|---|---|---|
| Tempo der Kette | 13 | 18 | 30 | 52 | 77 | 92 |
| Fenster ±e | 310 ms | 220 ms | 135 ms | 75 ms | 52 ms | 43 ms |

Ausgespielt mit nachgebildeten Spielern, die auf den bündigen Moment zielen
und je Lift einmal streuen (Mitte aus je 40 Läufen; die erste Fassung dieser
Tabelle würfelte die Streuung in jedem Rechenschritt neu, das ergab Spieler,
die zu früh tippten):

| Streuung | Lifte | Punkte | Zeit | davon bündig |
|---|---|---|---|---|
| 100 ms | 10 | 15 | 13 s | 46 % |
| 70 ms | 15 | 24 | 18 s | 56 % |
| 50 ms | 20 | 33 | 21 s | 65 % |
| 35 ms | 28 | 47 | 29 s | 65 % |
| 20 ms | 67 | 111 | 55 s | 61 % |

Das Bündig-Band (`BUENDIG`, ±2 von ±`LUFT_Y` = ±8) ist ein Viertel des
Fensters: Am Anfang trifft man es oft, später nur noch mit Genauigkeit – so
bedeutet der Pluspunkt etwas, ohne dass er fast immer oder fast nie kommt.

Das Bild: Die Wand des Lichthofs mit ihren Galerien, Bögen, Zimmertüren,
Wandlampen und Palmen ist einmal gemalt (`wandMalen`) und steht weiter
hinten – kleiner und langsamer (`FERN`); gemalt wird sie nur, wo sie zu
sehen ist: über dem Gesims ganz, darunter in den Lücken zwischen den
Schächten. Davor hängen Kronleuchter (`NAH`). Schächte, Kabinen samt
Inhalt, Maschinenraum, Sims und Sockel sind vorgemalt und werden Punkt auf
Punkt aufgelegt. Mit den Liften wechselt die **Stimmung** und wird angesagt:
Abend, Ballnacht ab Lift 15 (Konfetti, Lichterketten), Mitternacht ab 35 (blau
und dunkel), Morgengrauen ab 60 – nach Liften, nicht nach Punkten – das Licht flackert kurz, dann sind die
Bilder neu getönt (`spritesToenen`), statt dass je Bild ein Licht über allem
läge. Gemessen im Software-Raster (Median je Bild): iPhone hochkant 3,3 ms,
quer 4,5 ms, iPad 10 ms bei 3,4 Mio. Bildpunkten (auf dem iPad selbst
höchstens 2,2 Mio.).

Die Gegner fahren als Liftboys aus Licht mit, und die besten Läufe lassen
sich anschauen: Aufgezeichnet werden der Ort quer und die Höhe (`a`, `b`, in
Zehnteln) und in `c`, ob er gerade umsteigt, woran er gestürzt ist und wie
oft es «Bündig!» hiess (Fassung `t2`, seit «Bündig» einen Punkt extra gibt;
Läufe der Fassung `t1` werden nicht mehr abgespielt). Beim Zuschauen stehen die Ketten zur
Zeit der Aufzeichnung, und er fährt in der Kabine, deren Boden dort ist.
Sechs Klänge, alle aus vorhandenen: das Summen der Maschinen, der Schritt,
«Bündig!», die neue Stimmung, der Sturz und der Fall.

Prüfung 4g52: Der Autopilot nach dem Weg kommt in vier gewürfelten Hotels
bis 120 Lifte, jedes Mal bündig (zwei Punkte je Lift); wer um neun Zehntel der Luft früher, später
oder im Wechsel tippt, kommt durch (am Rand des Fensters, ein Punkt je Lift), um ein Viertel mehr endet
es an der Schwelle oder an der Decke. Wer bei der ersten Kabine umsteigt, die
nach dem Schritt bündig vorbeikommt, steigt genau dort, wo das nicht die des
Wegs ist, in eine besetzte (oder ins Dunkel); wer nichts tut, fährt in den
Maschinenraum. Im Einstieg ist nichts besetzt, es gibt mindestens fünf Arten
besetzter Kabinen, gewartet wird in einem Fünftel bis drei Fünfteln der
Lifte, das Fenster wird von gut 200 ms an enger (nie unter 35 ms), und der
Weg bleibt im Hotel. Ein angeschauter Lauf zeigt dasselbe Hotel, dieselben
Lifte, dieselben «Bündig!» und denselben Sturz, und er steht dabei immer in
einer Kabine.

### Glockenturm (November 2026)

**Glockenturm** (`glockenturm.js`, `bellTower`; bis zum 30. November 2026
hiess es «Glockenstuhl» unter `/glockenstuhl` – `netlify.toml` leitet die alte
Adresse weiter, die Bestenliste ist dieselbe) – Heiliger Abend, das
Innere eines sehr hohen Kirchturms. Etage über Etage hängen Glocken im
hölzernen Glockenstuhl, jede schwingt in ihrem eigenen Takt, und von jeder
hängt ein Seil herab, unten der gestreifte Wollgriff. **Der Griff hebt und
senkt sich mit der schwingenden Glocke** (das Rad an ihrer Achse dreht mit).
An einem Griff hängt der Glöcknerjunge – rote Zipfelmütze, grüner Mantel –
und fährt mit auf und ab. Eine Regel: **Ein Tipp – er lässt los und springt
zum nächsten Seil.** Die Seile hängen abwechselnd links und rechts, jedes
höher als das letzte. Gezählt werden die Glocken.

Der Sprung nimmt die Geschwindigkeit des Seils mit (`bahn`): quer immer
gleich schnell (`VX`), nach oben mit `V0` plus dem, was das Seil gerade tut –
wer loslässt, während es hochzieht, fliegt höher. Drüben greift er von
selbst, sobald seine Hände das Seil erreichen (`ankunft`, `abstand`), aber
nur der Wollgriff hält: Darüber ist das Seil vereist («Am vereisten Seil
abgeglitten»), darunter ist nichts («Ins Leere gegriffen»). Jeder Griff
zählt eine Glocke, wo auf dem Wollgriff er auch sitzt – «Perfekt» (in der
Mitte, in Folge «Perfekt ×3» …) und «Knapp!» (am Rand) wurden bis Dezember
2026 angesagt und sind weg. Auf der Tafel stehen die Glocken und darunter,
woran es lag. Das Können: zwei Bewegungen zugleich lesen – das eigene Seil
und den Griff drüben, wo er ist, wenn man ankommt.

Warten ist erlaubt, aber nicht lange: Sobald er an einem Seil hängt, schwingt
dessen Glocke aus (`tauBei`), und wer zu lange hängt, dem werden die Hände
kalt – ein Ring aus Reif um die Hände sagt es knapp eine Sekunde vorher an,
dann rutscht er ab («Zu lange gehangen»). Wer nichts tut, fällt nach
wenigen Sekunden.

Der Turm entsteht aus dem Zufall und ist immer zu schaffen (`seilNeu`): Zuerst
der Weg – wann er von Seil A loslässt –, dann das nächste Seil B darum herum:
Takt, Phase und Höhe so, dass B's Griff genau bei der Ankunft dort ist, und
die zwei Höhen so schnell aneinander vorbeiziehen, dass das Fenster ±e breit
ist (`luftBei`, `griffBei`). Danach wird das Fenster Stück für Stück
gemessen ([`lo`, `hi`]). Folgt bald noch eines, gehört es dazu; sonst werden
die Hände kalt, bevor es kommt (`tend`) – so kommt niemand später bei B an,
als B's eigenes Fenster es verträgt (`spaetIn`). Was an einem Seil passt, hat
Stufen (`STUFEN`: erst wie geplant, dann mit mehr Spiel); die letzte passt
immer. Alles hängt nur an der Saat und der Spielzeit seit dem Start; ein Tipp
gilt zu seiner Zeit, nicht erst im nächsten Bild.

Ab dem siebten Seil fliegt manchmal eine Taube quer durch den Turm, ab der
35. Glocke eine Eule (`vogelLegen`): Sie sitzt erst gut anderthalb Sekunden
auf einem Sims an der Mauer, flattert und fliegt dann hinüber, auf der Höhe,
auf der der Weg die Mitte quert. Gelegt ist sie so, dass jeder Sprung im
Fenster frei ist (mit Rand) – und dass sie trifft, wer eine Zehntel- bis gut
eine Drittelsekunde vor dem Fenster springt. Wer ihr in die Bahn springt,
erschrickt und fällt.

**Gleichtakt im Einstieg** (seit dem 30. November 2026, nach der Rückmeldung,
dass nach über zehn Versuchen bei fünf Glocken Schluss war – ohne den Bogen
war das nächste Seil kaum zu treffen): In den ersten neun Glocken
(`EINSTIEG`) schwingen alle im selben Takt (1,95 s) und in derselben Phase –
alle Griffe heben und senken sich zusammen, und der Weg lässt meist dann
los, wenn das eigene Seil durch die Mitte hinaufzieht. So wird es ein Takt,
den man lernen kann, statt zweier Bewegungen, die gegeneinander laufen. Der
Bau sucht dort nur den Augenblick (die Phase des nächsten Seils steht fest,
`versatzBei`) und verlangt ein Fenster von mindestens ±220 ms (`E_SYNC`);
die Griffe sind etwas grösser (`G0`), die Glocken schwingen langsamer aus
(`TAU0`), die Hände halten länger (`R0`), und Tauben kommen erst ab der 14.
Glocke (`VOGEL_AB`). Bis zur 16. (`SYNC_ENDE`) geraten die Seile allmählich
gegeneinander (bis zu einer halben Schwingung), erst dann baut `seilNeu` frei
mit gewünschtem Fenster (`luftBei`).

Danach wird es rasch schwer: schneller (bis gut 1 s), mit mehr Hub,
kleineren Griffen (`G_EIN` bis `G1`) und rascherem Ausschwingen. Das Fenster
ist im Einstieg ±220 bis ±330 ms, bei der 10. Glocke gut ±220, bei der 20.
um ±100, bei der 40. um ±40, später um ±31. Ein Bogen aus Punkten zeigt bei
den ersten drei Sprüngen, wohin er jetzt flöge – grün, wenn er den Griff
erwischt.

Ausgespielt mit nachgebildeten Spielern, die je Seil einmal um den geplanten
Augenblick streuen (Mitte aus je 40 Läufen; vorher in Klammern):

| Streuung | Glocken | Zeit |
|---|---|---|
| 100 ms | 17 (8) | 33 s |
| 70 ms | 19 (11) | 35 s |
| 50 ms | 26 (15) | 42 s |
| 35 ms | 30 (22) | 47 s |
| 25 ms | 36 (32) | 54 s |
| 20 ms | 42 (50) | 60 s |

Der Gleichtakt hilft der Nachbildung wenig (sie kennt den Weg); einem
Menschen, der den Takt erst lesen muss, hilft er viel mehr.

**Klang als Clou:** Jedes gegriffene Seil schlägt seine Glocke an, und die
Glocken sind gestimmt (`MELODIE`, `noteVon`): Wer sauber klettert, spielt
«Stille Nacht» (Franz Xaver Gruber, 1818), die zweite Strophe einen Ton
höher, die dritte eine Quart. Tiefe Glocken sind grösser (`glockeAn`; bis
Dezember 2026 klangen nach drei, sechs «Perfekt» in Folge die Unteroktave
und das volle Geläut mit). Die Glocke selbst entsteht in klang.js (`glocke`:
Unterton, Prim, kleine Terz, Quint, Oktave, je mit eigenem Nachklang). Dazu
der Wind durch die Schallläden (lauter, je höher), der Absprung, das
Flattern der Vögel, die neue Stimmung, der Sturz und der Fall – sieben
Plätze.

Das Bild: hochkant der Turm von innen, quer im Schnitt, links und rechts die
verschneite Altstadt mit dem Christbaum auf dem Platz, Bergen und Mond. Die
Mauer aus Sandsteinquadern hat drei Arten von Geschossen (`OEFFNUNGEN`):
Schallarkaden mit Läden, die Rückseite des Zifferblatts der Turmuhr im
Mondlicht (spiegelverkehrt, kurz vor Mitternacht) und eine Rosette; durch
jede Öffnung sieht man hinaus, und Mondlicht fällt schräg herein. Die Mauer
zieht langsamer vorbei als die Glocken (`FERN_Y`). Die Stimmungen wechseln mit
den Glocken und werden angesagt: Heiliger Abend, Christmette ab 15,
Mitternacht ab 35 (blau, in der Stadt brennt weniger Licht), Polarlicht ab 60.
Mit der Höhe sinkt die Stadt, später ziehen Wolken vorbei. Aussicht, Mauer,
Kanten, Balken, Laternen, Wollgriffe und der Boden der Glockenstube sind
vorgemalt und werden 1:1 aufgelegt (`spritesToenen` tönt sie je Stimmung);
die Glocken und die Speichen der Räder sind Pfade – ein gedrehtes Bild kostete
auf dem Prozessor ein Vielfaches. Gemessen im Software-Raster (Median je
Bild): iPhone hochkant knapp 6 ms, quer 3,5 ms, iPad (2,2 Mio. Bildpunkte)
6,6 ms.

Die Gegner klettern als Glöckner aus Licht mit (mit dem Abstand in Glocken,
an der Höhe gemessen), und die besten Läufe lassen sich anschauen:
Aufgezeichnet werden der Ort der Hände (`a`, `b`, in Zehnteln) und in `c`, ob
er gerade fliegt, woran er gestürzt ist und wie oft er perfekt gegriffen hat
(Fassung `t2` seit dem Gleichtakt; Läufe der Fassung `t1` werden nicht mehr
abgespielt). Beim Zuschauen schwingen die Glocken zur Zeit der
Aufzeichnung, und er hängt am Griff seines Seils.

Prüfung 4g53: Der Autopilot nach dem Weg kommt in vier gewürfelten Türmen bis
100 Glocken, jedes Mal in der Mitte des Griffs; wer um neun Zehntel der Luft
früher, später oder im Wechsel loslässt, kommt durch (oft am Rand des
Griffs), ein Viertel vor
dem Fenster greift er daneben; wer nichts tut, dem werden nach wenigen
Sekunden die Hände kalt. Vögel gibt es, aber nicht im Einstieg; keiner liegt
im Fenster, jeder trifft, wer zu früh springt, und es gibt Tauben und Eulen.
Das Fenster bleibt im Einstieg über 180 ms und wird danach enger (nie unter 25 ms), der Takt rascher,
jedes Seil hängt höher, und die ersten 46 Glocken spielen «Stille Nacht». Ein
angeschauter Lauf zeigt denselben Turm, dieselben Glocken, denselben Sturz,
und er hängt dabei am Griff.

### Kugelfisch (November 2026)

**Kugelfisch** (`kugelfisch.js`, `pufferFish`) – Ein Korallenriff bei Nacht,
von der Seite gesehen. Die Strömung trägt einen kleinen Kugelfisch von selbst
nach rechts, langsam immer schneller (`V0` bis `VMAX`: von knapp 5 auf 9
Meter in der Sekunde, nur nach der Spielzeit, `xBei`). Eine Regel: **Halten
bläst ihn auf, Loslassen lässt die Luft raus.** Aufgeblasen ist er gross,
stachlig und steigt; schlank ist er klein und sinkt. Beides hängt zusammen
und braucht einen Moment: Ganz anschwellen dauert `T_AUF` (0,3 s), ganz
zusammenfallen `T_AB` (0,42 s), und steigen tut er erst ab gut der Hälfte.
Gezählt werden die Meter.

Unten liegt Sand, auf dem er ausruhen darf. Alles andere sticht oder brennt:
**Riffblöcke** voller Seeigel (aufblasen, drüber, wieder sinken), Gruppen von
ihnen unter einem Felsdach (**Seeigelfeld**), **Felsdächer** mit
Feuerkorallen und, ab der Nacht, **Vorhänge aus Quallen**. Unter einem
tiefen **Felsbogen** passt nur, wer schlank ist – und schlank sinkt er. Dazu
die **Räuber**: Ein Barrakuda wartet vorn, folgt der Höhe des Fischs und
schiesst heran; eine Muräne schnappt aus ihrem Loch, wenn er über einen
Block steigt. Beide schnappen nur nach einem schlanken Fisch: Wer im
Augenblick des Bisses zu mindestens `P_SCHRECK` (70 %) aufgeblasen ist,
schreckt sie mit seinen Stacheln ab. Ein roter Ring um den Kopf des Räubers
schliesst sich, bis er zubeisst (`vorwarnBei`: 1,5 s am Anfang, später
0,85 s). Gross sein heisst aber steigen, Richtung Dach: Wer zu früh
aufbläst, stösst dort an. Der erste Fehler beendet die Runde.

Wer einen Räuber abschreckt, sieht «Abgeschreckt». Auf der Tafel: die
Meter, darunter, woran es lag. Bis Dezember 2026 gab es dazu
«Stachelschreck!» (erst in den letzten 0,14 s vor dem Biss aufgeblasen) und
«Haarscharf!» (knapp an Stachel oder Nessel vorbei), in Folge mit Serie –
beides ohne Meter, beides ist weg.

**Fair gebaut.** Das Riff entsteht aus dem Zufall (`abschnittNeu`) und ist
immer zu schaffen: Zuerst der Weg – wann er aufbläst und wann er loslässt
(`plan.halten`) –, dann das Riff darum. Die Abschnitte (`ABSCHNITTE`: ruhe,
block, feld, bogen, raeuber, muraene) hängen an den Weg an, was sie brauchen,
und sagen nur, was sie wollen (`plan.absichten`: Seeigel, wo das Band hoch
genug über dem Sand liegt; ein enges Dach; ein Bogen). Um den Weg liegt ein
**Band** (`band`, `varianteRechnen`): Darin bleibt, wer bis zu `luftBei`
Sekunden früher oder später drückt und loslässt – nicht nur einmal, sondern
zweimal hintereinander (jeder Halt wird mit seinem Vorgänger verlängert und
verkürzt gerechnet). Weil mehr Halten den Fisch zu jeder Zeit höher bringt,
sind die beiden Varianten die Ränder des Bands. Aus dem Band folgt für jede
Probe des Riffs (alle `DX` Einheiten), wie tief das Dach höchstens hängen
(`ca`) und wie hoch ein Block höchstens ragen darf (`fa`) – gerechnet mit dem
Kreis des Fischs, dazu ein Rand (`randBei`: 4 bis 2 Einheiten). Ein enges
Dach liegt genau dort, ein weites höher; wo es von eng auf weit wechselt,
steigt es höchstens `STEIL` an. Die Räuber beissen so, dass auch erreicht,
wer um die Luft zu spät drückt (Barrakuda) oder zu früh loslässt (Muräne).

**Der Einstieg** (seit dem 30. November 2026, nach der Rückmeldung, dass die
Lücken schon früh sehr schmal waren und ein Barrakuda dazu es fast unmöglich
machte): Auf den ersten 140 Metern (`EIN_M`, gut 26 Sekunden) läuft die Uhr
der Schwierigkeit (`schwerUhr`) nur mit 0,4 (`EIN_TEMPO`). Die Luft um den Weg
und der Rand zum Fels (`randBei`, am Start 9 statt 4 Einheiten) bleiben dort
grösser, das Wasser über dem Sand höher, Räuber, Seeigelfelder und Muränen
kommen später, und kein Räuber beisst im Einstieg unter einem engen Dach.
Danach holt die Uhr über 25 Sekunden (`EIN_NACH`) auf, und es ist wieder die
bisherige Kurve.

| Zeit | 0 s | 10 s | 20 s | 30 s | 40 s | 60 s |
|---|---|---|---|---|---|---|
| Strecke | 0 m | 50 m | 105 m | 164 m | 226 m | 361 m |
| Luft (vorher) | 140 ms | 109 ms (76) | 85 ms (44) | 56 ms (29) | 25 ms (21) | 16 ms |
| Rand (vorher) | 9 (4) | 7,3 (3,0) | 6,0 (2,5) | 4,3 (2,2) | 2,6 | 2,1 |

Nie unter 14 ms (`E0`, `E_MIN`, `E_WEG`). Die ersten Abschnitte sind zum
Hineinfinden: anderthalb Sekunden Sand, zwei Blöcke, ein Bogen, ein Block,
dann der erste Barrakuda (allein, ohne Dach). Danach wird es dichter, die
Pausen auf dem Sand werden kürzer (`restBei`), die Dächer öfter eng.
Ausgespielt mit nachgebildeten Spielern, die jeden Druck und jedes Loslassen
um eine normalverteilte Streuung neben dem Weg setzen (Mitte aus je 30
Läufen; vorher in Klammern): 100 ms Streuung geben 127 m (43 m), 70 ms 163 m
(92), 50 ms 202 m (125), 20 ms 309 m (313). Am häufigsten enden die Läufe in
den Seeigeln, dann an der Feuerkoralle; Barrakudas erwischen vor allem die,
die stark streuen.

Drücken und Loslassen gelten zu ihrer Zeit, nicht erst im nächsten Bild
(`vorholen`), und der Fisch ist genau gerechnet (`fisch`: p steigt und fällt
gleichmässig, das Tempo hängt gerade an p, die Höhe ist also ein Stück
Parabel) – wie fein auch geteilt wird, Weg, Spiel, Autopilot und Zuschauen
sehen dieselbe Bahn. Im Live-Modus kommt ein Finger, der schon im Countdown
liegt, beim «Los!» an (`halten: true`).

**Das Bild.** Wasser, Mondschein und Lichtfinger (`hintergrundMalen`), das
ferne Riff (`fernMalen`) und dunkle Schattenrisse im Vordergrund
(`vornMalen`) sind einmal gemalt und werden aufgelegt; neu gemalt werden sie
nur viermal je Übergang der Stimmung (`stimmungStufe`). Das Riff selbst wird
in Stücken von `STUECK` Einheiten gemalt, sobald es feststeht (`stueckMalen`),
und dann Punkt auf Punkt aufgelegt: Sand mit Rippeln, Seesternen, Muscheln,
Seegras und leuchtenden Anemonen; Blöcke aus Hirnkoralle mit Seeigeln, deren
Stachelspitzen genau die Gefahrenlinie sind; Felsdächer mit Schwämmen und
Fächerkorallen, unten Feuerkorallen bis an die Linie; Quallenvorhänge. Liegt
ein Stück in einem Übergang, wird es in den Farben seines Anfangs und seines
Endes gemalt und quer überblendet – so gibt es an den Nähten keinen Sprung.
Je Bild kommen nur Plankton (es glimmt auf, wo der Fisch schwimmt), der
pulsierende Schein von Quallen, Anemonen und Feuerkorallen (ein vorgemalter
Fleck), die Räuber, Ringe, Blasen und der Fisch dazu. Vier Stimmungen,
angesagt mit einer Harfe: Dämmerung, Nacht (ab 110 m), Leuchtgarten (ab
240 m), Tiefseekante (ab 380 m). Gemessen im Software-Raster (Median je
Bild, 40 Sekunden ins Spiel): iPhone hochkant 2,7 ms, quer 2,8 ms, iPad 11 ms
bei 3,4 Millionen Bildpunkten (auf dem iPad sind es höchstens 2,2 Millionen,
geschätzt also gut 7 ms). Ein neues Stück kostet beim ersten Malen 5 bis
7 ms (iPhone), höchstens eines je Bild und bevor es ins Bild kommt.

Die Gegner schwimmen als Kugelfische aus Licht mit, und die besten Läufe
lassen sich anschauen: Aufgezeichnet werden Strecke, Höhe und in `c` wie
aufgeblasen (vier Bits) und woran er gestürzt ist (`ortC`; Läufe bis Anfang
Dezember 2026 zählen darüber noch Stachelschreck und haarscharf, das
Zuschauen überliest es; Fassung `t2` seit dem leichteren Einstieg, Läufe der
Fassung `t1` werden nicht mehr abgespielt). Beim Zuschauen folgt die Zeit
der Strecke (`tBeiX`): Räuber beissen und fliehen, wo sie damals bissen. Acht
Klänge, alle aus vorhandenen: das Meer als Kulisse, Blubbern beim Aufblasen,
Zischen beim Loslassen, das Abschrecken, die Flucht des Räubers, der Biss,
die Stimmung und der Stich.

Prüfung 4g54: Der Autopilot nach dem Weg kommt über vier gewürfelte Riffe
100 Sekunden weit, ohne Stachel oder Nessel nahe zu kommen, und schreckt Räuber ab; alle
Abschnitte und beide Räuber kommen vor, kein Räuber vor 8 Sekunden, keine
Muräne vor 16, und im Einstieg beisst keiner unter einem engen Dach. Wer jeden Druck und jedes Loslassen um neun Zehntel der Luft
früher, später oder im Wechsel setzt, kommt 80 Sekunden weit. Wer beim
Barrakuda eine halbe Sekunde zu spät aufbläst, wird geschnappt; wer nichts
tut, landet vor der sechsten Sekunde in den Seeigeln; wer dauernd hält, stösst
an die Decke. Die Luft wird von gut 120 ms an enger (nach 20 s noch über
70 ms, nach 40 s unter 50, nie unter 12 ms), die
Strömung schneller; die Tafel erscheint; ein angeschauter Lauf zeigt dasselbe
Riff, den Fisch nie im Fels und dieselbe Zahl.

### Schneeball (November 2026)

**Schneeball** (`schneeball.js`, `snowBall`, Fassung `t2`) – ein verschneiter
Hang über einem Bergdorf, am Nachmittag, von oben gesehen. Oben liegt ein
Schneeball, und der Hang zieht ihn hinunter. Umgebaut am 30. November 2026
nach der Rückmeldung des Nutzers: statt des Stosses vom Finger weg (Fassung
`t1`, ein Geschwister der Seifenblase) **nur noch links und rechts lenken wie
beim Slalom** – und dafür viel mehr, was ihn vom Slalom unterscheidet. Die
Bestenliste zählt nach den alten Regeln (Meter); der Admin leert sie beim
Veröffentlichen.

**Die Lenkung** (`physik`): Wer die linke Hälfte hält, dreht ihn nach links,
die rechte nach rechts (am Rechner Pfeiltasten oder A/D); liegen zwei Finger
auf, gilt der zuletzt gesetzte. Unten stehen die zwei Knöpfe wie beim Slalom.
Gedreht wird mit `OMEGA0` (2,1 Radiant in der Sekunde, ein grosser Ball
träger: mal (R0 / r) hoch 0,45), bis `PHI_MAX` (1,2 Radiant) aus der
Fallinie. **Anders als der Skifahrer behält der Ball seine Richtung nicht:
Ohne Finger rollt er von selbst zurück in die Fallinie** (`TAU_RUECK`, eine
halbe Sekunde) – dort ist er am schnellsten. Das Tempo folgt dem Hang mal cos
des Winkels (quer rollt er langsam, `TAU_V`), und jede Kurve aus der Fallinie
hinaus kostet ihn ein Fünftel seines Tempos je Radiant (`DREH_BREMS`; zurück
in die Fallinie kostet nichts). Wer gerade hinunterrollt, wird schnell; wer
dauernd hart kurvt, wird langsam, und die Lawine, die dem Zeitplan folgt,
holt ihn ein.

**Die Grösse ist die Entscheidung.** Der Ball beginnt mit 20 cm Halbmesser,
nimmt beim Rollen ein wenig Schnee auf (`WACHS`, 0,08 cm je Meter), und jeder
**Schneehaufen**, durch den er rollt, macht ihn sichtlich grösser (+5 cm,
`HAUFEN_R`; die Haufen glitzern und leuchten kalt). Die Grösse hat Stufen, am
Ball als Schild zu sehen: ×1 unter 30 cm, ×2 ab 30, ×3 ab 42, ×4 ab 54 (bis
64 cm, `STUFEN`).

| Grösser heisst … | |
|---|---|
| mehr Punkte | jeder Meter zählt so viel wie die Stufe |
| plattwalzen | Zäune und Schneemänner ab ×2, Schlitten und Holzstapel ab ×3 (`HART`; an jedem steht ein Schild mit der Stufe, golden, sobald sie reicht); +3 Punkte mal Stufe |
| etwas schneller | der Hang trägt ihn mal (r / R0) hoch 0,12 |
| träger | er dreht langsamer |
| enger | der Platz um den Weg ist für einen Ball im Plan gebaut (`rRef`: 22 bis 34 cm) – wer mehr sammelt, hat es enger |
| nicht durch jeden Torbogen | ein Bogen trägt «max ×2» oder «max ×3» |

**Kleiner wird er** in der Sonne (am Nachmittag) und auf gesalzenem Grund
(abends: gesalzene Plätze und quer über den Hang die gesalzene Strasse) – 30
cm Halbmesser in der Sekunde (`SCHMELZ`). Die Sonnenflecken liegen am Weg;
wer sie meidet, kurvt; die Strasse quert den ganzen Hang, dort hilft nur,
schnell hinüberzukommen.

**Was der Hang noch bringt:**

| Element | Was es tut |
|---|---|
| Schanze | Über die Kante fliegt er geradeaus weiter, wie er kam: in der Luft lenkt er nicht und trifft nichts als den Waldrand. Flugzeit 0,0016 s je cm/s, 0,32 bis 0,72 s (`luftDauer`). Gerade gelandet (unter 0,17 Radiant aus der Fallinie) gibt +5 Punkte mal Stufe, schief kostet Tempo. Hinter jeder Schanze bleibt der Weg gerade und die Flugbahn frei (`state.frei`). |
| Torbogen | Eine Mauer quer über den Hang, darin ein Bogen; durch passt nur, wer höchstens die Stufe auf dem Schild hat (sonst «Zu gross für den Torbogen»). Davor liegt auf dem Weg die Sonne oder ein gesalzener Platz, lang genug, dass auch der grösste Ball darin klein genug schmilzt; wer schon klein genug ist, rollt daneben vorbei und behält seine Grösse. Das Schild leuchtet rot, solange er zu gross ist. |
| Eis | Ein zugefrorener Weiher auf dem geraden Weg: Dort lenkt er nicht und bremst kaum. Wer schräg drauf kommt, gleitet schräg weiter – gleich dahinter stehen links und rechts Felsen. |
| Plattwalzen | Was ein Schild trägt, walzt er ab dessen Stufe platt; darunter zerfällt er daran. |

**Die Abschnitte** (`wegWeiter`): Ein Abschnitt dauert im Plan 2,4 s. Der Weg
schwingt in einer halben Kosinuswelle hinüber – nie steiler aus der Fallinie
als `PHI_PLAN` (0,5, später 0,9 Radiant), nie enger, als 85 % der Lenkung bei
dem Tempo hergeben, das der Hang dem Ball dort gibt (`DREH_PLAN`). Die ersten
drei sind der **Einstieg**: gerade, nichts am Weg, drei Schneehaufen auf dem
Weg, einer daneben, und im dritten die erste kleine Schanze. Auch die zwei
Schwünge danach sind noch frei von Riegel und Zange und nur dünn besetzt –
erst nach gut zwölf Sekunden steht der erste Riegel. Danach:

| Art | Wann | |
|---|---|---|
| hang | sonst | ein Schwung, mit Riegel (wer geradeaus rollt, trifft ihn), Zange und Füllung, manchmal mit Schanze am Anfang, Sonne oder Strasse und Haufen |
| tor | ab dem 10., in jedem vierten Schwung, nie zweimal hintereinander | geradeaus durch einen Torbogen |
| eis | ab dem 13., selten | geradeaus über das Eis |
| schanze | der 8., 32., 56. … | eine grosse Schanze (mit Fahnen) und gleich dahinter ein Bach ohne Brücke – so breit, dass ihn überspringt, wer mit zwei Dritteln des Tempos kommt, das der Hang dort gibt |
| bach | der 16., 40. … | ein Bach quer über den Hang, eine Brücke für jeden Ball |
| steil | der 24., 48. … | der Hang trägt ihn 1,4-mal so schnell |

Die besonderen werden einen Abschnitt vorher angesagt («Grosse Schanze
voraus – gerade drauf, mit Tempo über den Bach», «Torbogen voraus: max ×2 –
zu gross? In der Sonne schmilzt er», «Eis voraus»), ebenso beim ersten Mal
die Schanze, die Sonne und jede neue Stufe («×2 – jeder Meter zählt doppelt:
Zäune und Schneemänner walzt er jetzt platt»). Mit der Strecke wird es
schwerer: Die Luft um den Weg sinkt von 170 cm (ab 4 s) gegen 8 cm (`luftBei`:
nach 20 s gut 45), der Zeitplan wird schneller (`V_ZEIT` 42 s), die Schwünge
werden steiler und die Füllung dichter und näher am Weg. Die Lawine folgt
dem Plan erst gut sieben Meter, später knapp drei Meter dahinter.

**Punkte** (`physik`): Jeder Meter den Hang hinunter zählt so viel, wie die
Stufe gerade sagt (`state.roh`), dazu die Boni fürs Plattwalzen und für
gerade Landungen (`state.bonus`). Die Tafel nennt die Punkte, darunter, woran
er zerfiel, die Meter, die höchste Stufe, die Sprünge und was plattgewalzt
ist – etwa «An einem Felsen zerschellt · 211 m · bis ×3 · 6 Sprünge ·
2 platt». «Haarscharf!» (knapp an einem Hindernis vorbei, in Folge mit
Serie) gab es bis Dezember 2026; es brachte keine Punkte und ist weg.

Nachgebildete Spieler: Sie wollen, was der Autopilot will (`pilot`), alle
Zehntelsekunde neu, aber jede neue Absicht kommt um eine einmal je Absicht
gewürfelte Zeit zu spät an; je 16 Hänge:

| Streuung | Median Zeit | Median Punkte |
|---|---|---|
| 250 ms | 22 s | 137 |
| 150 ms | 31 s | 205 |
| 100 ms | 38 s | 212 |
| 50 ms | 69 s | 441 |
| 20 ms | 83 s | 523 |

Der genaue Autopilot (`pilotGenau`, er probiert jeden Griff eine
Zehntelsekunde lang aus) kommt meist über 90 s; wo er zerfällt, war er meist
grösser als der Ball im Plan. Weil die Nachbildung den Weg kennt, den ein
Mensch erst lesen muss, ist der Einstieg grosszügig gestimmt: Auch mit 250 ms
Streuung kommt man im Median gut 20 s weit, kaum jemand stürzt vor 15 s.

**Das Bild**: Haufen, Schanzen (die kleine mit rot-weissen Stangen, die
grosse mit Holz an den Seiten und Schweizer Fahnen), Sonnenflecken mit
glitzernden Tropfen, gesalzene Plätze und Strassen mit Salzkörnern und
Pflugwällen, das Eis mit spiegelnden Streifen und Rissen, die Mauer aus
Feldsteinen mit Bogen, Pfeilern und Schild, was plattgewalzt ist (Bretter,
Klumpen, ein Hut im Schnee). In der Luft wird der Ball grösser und sein
Schatten löst sich von ihm; die Spur setzt aus. Behoben: Die Zäune lagen im
Bild schief und zu kurz – ihre Enden hiessen wie der Rahmen (`x1`, `y1`) und
wurden von ihm überschrieben; der Zusammenstoss stimmte schon immer. Gemessen mit Rastern auf dem
Prozessor (Median je Bild, Mitte aus 60 Bildern nach 20, 45 und 80 s):
iPhone hochkant und quer 4,5 bis 6 ms; ein iPad-Bildschirm mit 2,7 Mio.
Bildpunkten 15 bis 19 ms – so viel wie der alte Schneeball im selben Lauf
(15 bis 25 ms); auf dem echten iPad malt er mit höchstens 2,2 Mio.

Die Gegner rollen als Schneebälle aus Licht mit, so gross, wie sie waren
(mit «+3 m» oder «−2 m»), und die besten Läufe lassen sich anschauen:
Aufgezeichnet werden der Ort (`a` quer in Halben, `b` den Hang hinunter in
cm) und in `c` der Halbmesser mal 8, der Finger (0 links, 1 keiner, 2
rechts, mal 2) und ob er fliegt (`inC`, `ausC`) – am Schluss negativ, woran
er zerfiel (Fassung `t2`; Läufe aus `t1` werden nicht mehr abgespielt).
Beim Zuschauen entsteht derselbe Hang, er hat die Grösse von damals, springt,
sammelt und walzt platt wie damals. Vierzehn Klänge, alle aus vorhandenen:
das Rollen (lauter, je schneller; auf dem Eis singen statt seiner die
Kufen), das Grollen der Lawine, der Haufen, Plattwalzen, Absprung, Landung,
das Zischen beim Schmelzen, das Zerfallen, ein Platsch im Bach,
die neue Stimmung, die Ansage, der Steilhang und die Brücke.

Prüfung 4g55: Der genaue Autopilot kommt auf vier festen Hängen 60 Sekunden
weit, sammelt mindestens drei Haufen, springt dreimal, landet gerade und
erreicht ×2; die Punkte sind genau Meter mal Stufe plus Boni; es gibt alle
Hindernisse, Sonne, Eis, Salz oder Strasse, Torbögen mit ×2 oder ×3, kleine
und grosse Schanzen; im Einstieg steht nichts am Weg, aber es liegen Haufen
darauf; jeder achte Abschnitt ist im Wechsel Schanze, Bach, Steilhang und
wird angesagt; Spieler mit 20 ms Streuung kommen im Median über 45 s und
klar weiter als solche mit 150 ms (höchstens 45 s); wer nichts tut, rollt
nach 5 bis 22 Sekunden in etwas hinein; wer dauernd hart hin und her kurvt,
kommt keine 40 Sekunden weit; ein grosser Ball walzt einen Schneemann platt
(+6), ein kleiner zerfällt daran; ein zu grosser Ball stösst an den Bogen,
ein kleiner kommt durch; die Sonne lässt ihn schmelzen, auf dem Eis lenkt er
nicht, ein Haufen macht ihn grösser; ein Meter mit ×2 zählt zwei; die Tafel
zeigt Punkte, Grund, Meter und Stufe; die Hälften lenken wie die Knöpfe. Ein
angeschauter Lauf (Fassung `t2`) zeigt denselben Hang, denselben Sprung,
dieselbe Grösse, dieselben Punkte und dasselbe Zerfallen, und der Ball
steckt dabei nie in einem Hindernis.

### Fallschirm: zwei Momente (November 2026)

**Fallschirm** (`fallschirm.js`, `skyDive`, Fassung `t2`) – Sprung um Sprung
aus dem Flugzeug über dem Tal, von oben gesehen, aus einer Kamera, die mit dem
Springer fällt. Eine Regel, ein Griff: **Ein Tipp zieht den Schirm – je
später, desto mehr; ein Tipp kurz vor dem Boden fängt ab.** Getippt wird
irgendwo aufs Bild (am Rechner Leertaste, Enter, ↑ oder W); gelenkt wird
nicht, der Springer hält von selbst aufs Ziel, auch aufs fahrende Floss.
Der erste Fehler beendet die Runde; gezählt werden Punkte.

Umgebaut Ende November 2026. Vorher hatte ein Sprung vier Teile und mehrere
Regeln: im freien Fall links und rechts gleiten, an Vogelschwärmen, Ballonen,
Gewitterwolken, Schirmen und Seglern vorbei, ein Wisch nach oben zog, unter
dem Schirm ging es gegen Wind und Böen auf Ringe (50/25/10), und derselbe
Wisch fing ab. Jetzt bleiben die zwei Momente, die das Spiel ausmachten. Die
Bestenliste zählt nach den alten Regeln – der Admin leert sie beim
Veröffentlichen («Bestenliste leeren»); Läufe der Fassung `t1` werden nicht
mehr abgespielt.

**Moment 1 – Ziehen.** Unter der Mindesthöhe (`hMinBei`, 45 bis 50 m) ist es
zu spät: Die Reserve geht von selbst auf, die Runde ist vorbei. Knapp darüber
liegt die goldene Zone (`perfektZugBei`: 200 ms Fall beim ersten Sprung,
120 ms beim dritten, 70 beim sechsten, 51 beim neunten, gegen 40): Dort
gezogen ist «Perfekt» (`ZUG_PERFEKT`, 50 Punkte). Darüber gibt es weniger,
je früher, desto weniger (`ZUG_GUT`, `ZUG_TAU`: alle 0,3 s gut ein Drittel),
und wer mehr als `ZU_FRUEH` (2,5 s) zu früh zieht, bekommt nichts. Wie gierig
man ist, entscheidet man selbst – das ist die Spannung des Ziehens. In der
ersten knappen halben Sekunde nach dem Absprung zählt kein Tipp (`T_RUHE`).

**Moment 2 – Abfangen.** Unter dem Schirm geht es rasch hinunter: hoch oben
in der Steilspirale (`SPIRALE_AB`, `SPIRALE_DAZU`, `V_SPIRALE`), unten ruhig
(`vSinkBei`, 11 bis 15 m/s). Das Band zum Abfangen liegt um `Z_ABFANG`
(2,8 m) und ist so hoch wie der Weg in `abfangBei` Sekunden beim ruhigen
Sinken: ±150 ms beim ersten Sprung, ±83 ms beim dritten, ±43 ms beim sechsten,
±31 ms beim neunten, gegen ±25 ms. Im Band ist die Landung weich
(`LAND_WEICH`, 20), in seiner Mitte (`PERFEKT_TEIL`, gut ein Drittel)
butterweich (`LAND_BUTTER`, 40, «Perfekt»). Zu früh (der Schirm trägt erst
und sackt dann durch), zu spät (er bremst kaum noch) oder gar nicht
abgefangen ist die Landung hart – das Ende. Ob es weich wird, entscheidet die
Höhe im Moment des Tipps (`abfangen`); was danach zu sehen ist
(`abfangSinken`), zeigt es nur.

«Perfekt» in Folge zählt hoch, über beide Momente hinweg: jede Stufe
`SERIE_JE` (10) mehr, höchstens `SERIE_MAX` (40). Oben links steht die
Serie («Perfekt ×5»), auf der Tafel die Landungen, wie viele davon perfekt
waren und woran es lag.

**Die zwei Ringe** – eine Sprache für beide Momente (`zeichneRinge`): Ein
weisser Ring zieht sich um den Springer zusammen, eine Sekunde lang
(`RING_VOR`), anderthalb Ringhalbmesser je Sekunde (`RING_JE_S`). Im freien
Fall trifft er den roten Kreis an der Mindesthöhe, der goldene Saum davor ist
die goldene Zone, ein blasser Saum darüber das Feld der vielen Punkte. Unter
dem Schirm trifft er das grüne Band, dessen helle Mitte butterweich ist. Der
Höhenmesser unten rechts zeigt dieselben Felder (rot, gold; grün) und unter
der Uhr, ab welcher Höhe es zu spät ist. In den ersten zwei Sprüngen steht
unter dem Ring, was zu tun ist; unten in der Mitte sagt ein Zeichen, was
der nächste Tipp tut, und leuchtet, wenn der Moment naht.

**Abwechslung über das Lesen, nicht über neue Regeln.** Abgesprungen wird
jedes Mal aus einer anderen Höhe (gut zwei bis zweieinhalb Sekunden Fall bis
zur Mindesthöhe) – so lässt sich der Moment nicht abzählen. Mit jedem Sprung
fällt man schneller (`vFallBei`, 140 bis 210 m/s) und sinkt der Schirm
schneller. Ab dem dritten Sprung wartet oft eine Böe unten über dem Ziel
(`boe`, `BOE_FAKTOR`, unter `BOE_BIS` = 26 m): **Thermik** (er sinkt gut
ein Drittel langsamer, der Ring zieht sich träger zusammen, das Band ist
länger offen) oder **Fallwind** (schneller, das Band ist rascher vorbei).
Sie wird angesagt, bevor er abspringt (im Band «Sprung 4 · Insel im See ·
Fallwind · mindestens 50 m»), steht oben links und ist zu sehen: In der
Thermik wirbeln Blätter hoch, im Fallwind stürzt Luft herab, und der
Windsack weht stärker. Landeplätze sind wie bisher Flugplatz, Wiese,
Strand, Insel, Lichtung, Dorfplatz, Floss und Boot – je weiter, desto
heikler anzusehen. Verschieden hohe Landeplätze (Hügel, Dach, Steg) gibt es
nicht: Von oben gesehen läse man ihre Höhe nicht, und der Höhenmesser zählt
ohnehin über dem Landeplatz. Über den Tag geht es mit jedem Sprung weiter in
den Abend und in die Nacht (`tagBei`).

Ein Sprung dauert gut sechs Sekunden: 0,85 s Anflug (`T_INTRO`), gut zwei
Sekunden freier Fall, eine halbe Sekunde Öffnen (`T_AUF`), anderthalb bis
zwei Sekunden unter dem Schirm, eine halbe abgefangen, 0,9 s am Boden
(`T_GELANDET`). Ein Tipp gilt zu seiner Zeit (`spielzeit`: der Zeitstempel
des Ereignisses, abzüglich `VERZUG` für Bild und Finger), am Anfang des
Rechenschritts, in den seine Zeit fällt – nicht erst im nächsten Bild.

Nachgebildete Spieler (jeder Tipp streut normalverteilt um den besten
Moment; abgefangen wird mitten im Band; gezogen «vernünftig» anderthalb
Streuungen über Rot oder mitten in der goldenen Zone, wenn die breiter ist,
«gierig» immer mitten in der goldenen Zone; Mitte aus je 40 Läufen):

| Streuung | vernünftig: Zeit | Sprünge | Punkte (Mitte / bester) | gierig: Zeit | Punkte (Mitte / bester) |
|---|---|---|---|---|---|
| 100 ms | 17 s | 3 | 163 / 398 | 13 s | 120 / 353 |
| 70 ms | 28 s | 4 | 311 / 848 | 20 s | 210 / 797 |
| 50 ms | 33 s | 5 | 394 / 987 | 28 s | 340 / 910 |
| 35 ms | 41 s | 6 | 593 / 964 | 40 s | 610 / 993 |
| 25 ms | 61 s | 9 | 1010 / 1650 | 46 s | 810 / 1198 |
| 20 ms | 64 s | 10 | 1114 / 1846 | 67 s | 1100 / 2002 |

Wer gierig zieht, scheitert früher am Ziehen, holt aber ähnlich viele
Punkte und die besten Runden; die Fehler verteilen sich auf zu spät
gezogen, zu früh und zu spät abgefangen. Ein Autopilot, der jeden Moment
genau trifft, springt beliebig weit (die Fenster werden nicht kleiner als
40 und ±25 ms).

Das Bild bleibt, wie es war: das Tal in Kacheln, Wolken (nur noch hoch
oben, wo kein Ring ist), Flugzeug, Schirm, Tageszeit. Das Ziel ist ein
Landekreuz statt der Ringe. Gemessen mit Rastern auf dem Prozessor (Malen
und Rastern eines Bildes, Mitte, alt und neu abwechselnd im selben Lauf):
iPhone hochkant 10 ms (vorher 15), quer 10 ms (15), iPad 15 ms (17–21) –
weniger als vorher, weil Hindernisse und Warnungen wegfallen.

Aufgezeichnet werden die Lage quer zum Ziel (a), die Höhe (b) und in c
Sprung, Teil und wie der letzte Moment ausging (`cKodieren`: Sprung ×
10000 + Teil × 1000 + Klasse × 100 + Punkte). Beim Zuschauen springt er über
denselben Plan, und jeder Moment zeigt, was er brachte. Die Gegner springen
als Springer aus Licht mit.

Prüfung 4g20: Ein Autopilot, der genau tippt, springt drei feste Welten bis
zum dreizehnten Sprung, jeder Moment perfekt; einer, der knapp an den
Rändern tippt (ein Fünftel der goldenen Zone über Rot, abwechselnd am oberen
und unteren Rand des Bandes), kommt ebenso weit, auch in Thermik und
Fallwind. Die Fenster werden Sprung um Sprung enger, der Ring erscheint nie
vor dem Ende der Ruhe, jedes Ziel liegt im Trockenen oder auf dem Deck.
Nachgebildete Spieler: mit 100 ms Streuung im Median unter 26 s, mit 20 ms
über 35 s. Wer nicht zieht, dem geht die Reserve auf; nicht, zu früh und zu
spät abgefangen ist hart, mit dem Grund. Ein Finger irgendwo aufs Bild
springt ab, ein Tipp in der Ruhe zählt nicht, einer danach zieht, ein Tipp
beim Öffnen fängt nicht ab; die Leertaste zieht. Ein angeschauter Lauf
(Fassung `t2`) springt dieselben Sprünge, landet butterweich wie gespielt
und endet mit derselben Zahl und demselben Grund.

### Heckenläufer (Dezember 2026)

**Heckenläufer** (`heckenlaeufer.js`, `hedgeRun`, Fassung `t2`) – das
Heckenlabyrinth eines Schlossgartens in der Abenddämmerung, von hinten
gesehen und in 3D (WebGL2 ohne Bibliothek, wie der Felsflug: Welt, Himmel und
Lichter als drei Programme, darüber eine Leinwand für Namen und Hinweise).
Ein Gärtnerjunge mit Strohhut rennt von selbst über den Kiesweg, und der
knickt immer wieder im rechten Winkel ab. Eine Regel: **Wischen.** Links und
rechts biegt an der nächsten Ecke ab, hoch springt, runter rutscht – am
Rechner die Pfeiltasten oder WASD. Wer an der Ecke geradeaus weiterläuft
oder auf die falsche Seite abbiegt, läuft in die Hecke; wer an der niedrigen
Hecke nicht springt, bleibt hängen; wer am Wasserbecken nicht springt, tritt
hinein; wer am Rosenbogen nicht rutscht, stösst an. Der erste Fehler beendet
die Runde. Gezählt werden die Meter – sonst nichts: keine Münzen, kein
Neigen, keine Ansagen.

**Gezeichnet** (neu am 10. Dezember 2026 – vorher sah alles aus Klötzen
gebaut aus): weich statt kantig. Jede Ecke trägt die Richtung ihrer Fläche,
das Licht ist darum rund. Die Hecken sind gezogene Profile mit runder Kuppe
und runden Enden, ihre Ränder wellen sich mit einem Rauschen im Raum
(`wand`, `wellen`), am Fuss sind sie dunkler. Das Laub ist ein Bild aus
Büscheln und Blättern (`laubBild`: Neigung, Tiefe in der Spalte, Helligkeit),
gelesen von oben oder von der Seite; es neigt die Fläche, die Spalten bleiben
dunkel. Licht: kühler Himmel von oben, die Glut im Norden warm und weich um
die Kanten, die vier nächsten Laternen als echte Lichter, und ein **Saum**
aus Abendlicht an allem, was zur Glut hin schaut – Kuppen, Schultern, Hut.
Dazu Nebel in die Tiefe. Der Junge besteht aus runden Teilen (Kapseln,
Kugeln, ein gedrehter Strohhut mit rotem Band), jedes einmal gebaut und in
jedem Bild nur neu gestellt (`figurStellen`), mit dunklem Umriss (die Teile
noch einmal, nach aussen geschoben, nur die Rückseite). Er springt mit
einem Knie voran, das andere Bein zieht angewinkelt nach, und landet auf
dem vorderen Fuss, federnd in den Knien; er rutscht seitlich, auf eine Hand
gestützt.

**Wie er läuft.** Der Laufschritt kommt aus echten Bewegungsaufnahmen: zehn
Laufzyklen eines Läufers aus der freien CMU-Datenbank
(mocap.cs.cmu.edu, Subject 9, 3,5 m/s; die Datenbank entstand mit Mitteln
der NSF, EIA-0196217), je Gelenk über die Phase gemittelt, links und rechts
zusammengelegt. Daraus ist ein Sprint gemacht – zeitlich
verzogen (kürzerer Bodenkontakt, das Bein schwingt früher durch) und in den
Werten nach den Mittelwerten von 79 Sprintern bei 9,9 m/s (Miyashiro et
al. 2019): Oberschenkel beim Aufsetzen 33° vor, beim Abheben 29° hinter der
Senkrechten, vorn bis 70° hoch, das Knie im Schwung bis 148° gebeugt, die
Ferse fast am Gesäss; die Arme um 90° gebeugt, im Sprint mit gut 130°
Ausschlag an der Schulter. Das Standbein steht fest auf dem Boden (der Fuss
rutscht nicht), die Hüfte federt beim Aufsetzen ein und fliegt dazwischen
im Bogen; Becken und Schultern drehen gegeneinander, der Rumpf neigt sich
vor, der Kopf bleibt ruhig, der Hut schwingt ein wenig nach. Im Spiel
stehen davon nur je Gelenk ein paar Fourier-Koeffizienten (`LAUF`, zwei
Zeilen: bei 8,5 m/s und ab 14 m/s, dazwischen gemischt), die
`haltungLauf` zur Haltung in 24 Zahlen zusammenrechnet: je schneller, desto
mehr Kniehub, Neigung und Armschwung. Schrittlänge und -takt folgen dem
Tempo, wie bisher. `figurStellen` baut die Figur daraus von innen nach
aussen – Becken, Beine mit Knie, Sprunggelenk und Sohle, Rumpf, Arme, Kopf
und Hut.

Die niedrige Hecke ist Buchs mit Blüten obenauf und zwei Windlichtern davor; das
Becken hat einen runden Steinrand, spiegelt den Himmel und trägt Seerosen;
der Rosenbogen ist ein eiserner Bogen voller Ranken und Rosen mit einer
dicken Girlande auf Hüfthöhe und einer Lichterkette darunter; weiter hinten
wird daraus ein Laubengang. Scharf bleibt es immer: volle Pixeldichte (bis
2), Kantenglättung, und kommen die Bilder zu langsam, wird zuerst am Detail
gespart (`view.fein`), die Auflösung sinkt nie unter vier Fünftel
(`GUETE_MIN`, `gueteTakt`).

**Lesbar.** Was hell und niedrig ist und Windlichter davor hat, wird
übersprungen (Hecke, Becken); was eine Girlande auf Hüfthöhe mit einer
Lichterkette darunter hat, wird unterrutscht (Rosenbogen – darüber offen,
man sieht den Gang dahinter, und er löst sich dicht vor der Kamera auf). An
jeder Ecke öffnet sich auf der Seite, auf die es weitergeht, ein Parterre
mit Rasen, niedrigem Buchs, einem Schmuckstück und am Weg einer **Laterne**:
Ab ihr gilt der Wisch für die Ecke. Hat er angesagt, wohin, leuchtet sie auf,
und er legt sich ein wenig in die Kurve. An der Hecke geradeaus stehen drei
Windlichter. Der Weg läuft nur nach Norden, Osten und Westen und nach jedem
Quergang wieder nach Norden (`stueckNeu`): Er kreuzt sich nie, und das
Schloss steht voraus oder zur Seite.

**Präzise, aber fair.** Ein Wisch gilt schon in der Bewegung (`wischBewegt`,
nach 14 Bildpunkten oder 4 % der kürzeren Seite), und zu seiner Zeit: Wische
zwischen zwei Bildern werden mit ihrem Zeitstempel eingerechnet (`vorholen`),
nicht erst im nächsten Bild. Für die Ecke gilt er ab der Laterne (`FENSTER`,
4,6 m vor der Eckenmitte) bis einen halben Meter danach (`SPAET`) – 0,6
Sekunden am Anfang, gut 0,3 bei vollem Tempo; einen Augenblick zu früh
(`VORMERK`, 0,1 s) wird noch vorgemerkt, sonst verfällt er folgenlos, und
vor der Ecke gilt der letzte. Sprung (`T_SPRUNG` 0,56 s, 1,15 m hoch) und
Rutschen (`T_RUTSCH` 0,46 s) sind kurz: Wer zu früh springt, landet auf der
Hecke oder im Becken, wer zu früh rutscht, steht unter der Girlande wieder
auf. Hoch kurz vor der Landung springt gleich wieder (`PUFFER_SPRUNG`),
runter in der Luft bringt ihn sofort auf den Boden und ins Rutschen. Nach
jeder Ecke sieht die Kamera `SICHT` Meter später in den neuen Gang, und erst
`leseBei` Sekunden danach geht das erste Fenster auf (0,87 s am Anfang, gut
0,4 weit hinten); das nächste erst, wenn auch wer spät gewischt hat, wieder
gelandet ist (`erledigt`), und dann noch `luftBei`. So ist jedes Stück zu
schaffen, wann immer in den Fenstern gewischt wird.

**Die Kurve.** Er rennt von Anfang an schnell (`V0` 8,5 bis `V1` 16 m/s;
vorher 6,5 bis 12,5). Die ersten 40 Meter gibt es nur Ecken (das erste Stück
ist 30 Meter lang), ab `AB_SPRUNG` die niedrige Hecke, ab `AB_RUTSCH` (90 m)
den Rosenbogen, ab `AB_DICHT` (150 m) das Becken und bis zu zwei
Hindernisse je Gang, ab `AB_KOMBI` (230 m) bis zu drei, enge Paare und
Hindernisse im Fenster der Ecke, ab `AB_VIER` (420 m) bis zu vier. Jedes
Neue steht zuerst allein in seinem Gang. Die Härte kommt aus dem Fenster:
`wBei` sagt, wie lange es für Sprung und Rutschen offen steht – 0,28 s bis
80 Meter, dann rasch weniger (0,19 s nach 200 m, 0,11 nach 400, 0,08 nach
700, nie unter 0,068) –, und `halbFuer` macht das Hindernis so lang, dass
genau das bleibt: Aus der Hecke wird ein Heckenblock, aus dem Becken ein
Bassin, aus dem Bogen ein Laubengang. Vorher war das Fenster nie unter 0,12
Sekunden, die Ecke gut eine Sekunde plus eine halbe vorgemerkt.

Ausgespielt mit nachgebildeten Spielern, deren Wische um eine feste Zeit
streuen (Mitte aus je 30 Läufen, höchstens 400 Sekunden; vorher → nachher):
15 ms über 4700 m → 981 m, 20 ms 4721 → 686, 25 ms 3098 → 558, 35 ms 1093 →
422 (39 s), 50 ms 795 → 298, 70 ms 608 → 216, 100 ms 357 → 145, 150 ms 215 →
113. Über 1000 Meter kommt im Modell nur, wer auf etwa 15 ms genau wischt.
Das Modell kennt den Weg, liest nichts und verwechselt keine Seite – ein
Mensch liegt darunter. Die Schrauben: `W_START`, `W_ENDE`, `W_WEG`,
`AB_LANG` (das Fenster), `leseBei`, `luftBei`, `schwereBei` (wie dicht).

Aufgezeichnet werden die Strecke, die Höhe und die Haltung (rennt, springt,
rutscht, wie gestürzt, an der Ecke geradeaus oder falsch – `ortC`): Gegner
rennen als Figuren aus Licht mit, und ein angeschauter Lauf baut mit seiner
Saat denselben Garten. Fassung `t2` seit dem schnelleren, engeren Garten:
Dieselbe Saat gibt einen anderen Garten als in `t1`, Läufe aus `t1` werden
nicht mehr abgespielt, und die Bestenliste zählt nach den alten Regeln – der
Admin leert sie beim Veröffentlichen («Bestenliste leeren»). Zehn Klänge,
alle aus vorhandenen. Prüfung 4g56: Ein Autopilot kommt in vier festen
Gärten 100 Sekunden weit, auch zwei Hundertstel vom Rand des Fensters; die
Elemente kommen der Reihe nach und zuerst allein, und sie werden länger;
nach jeder Ecke bleiben gut vier Zehntel zum Lesen; wer nichts tut, falsch
abbiegt, nicht springt oder nicht rutscht, stürzt, wie er soll; ein Wisch
ohne Ecke verfällt, ein knapp zu früher ist vorgemerkt; genaue Spieler
kommen klar weiter als ungenaue, aber nicht ewig; er ist von Anfang an
schnell, und das Fenster der Ecke liegt zwischen drei und sechseinhalb
Zehnteln; Wischen und Tasten tun, was sie sollen; ein eigener Lauf wird
hinterlegt und sieht angeschaut gleich aus.

### Flipperturm (Dezember 2026)

**Flipperturm** (`flipperturm.js`, `flipperTower`, Fassung `t1`) – ein alter
mechanischer Flipperkasten aus Nussbaum und Messing, hochkant und ohne Ende
(2D-Canvas): Etage über Etage, jede mit zwei Flippern und einem Schild, dessen
Glühbirnen aufleuchten, sobald die Kugel sie erreicht. Eine Regel: **Links
hebt alle linken Flipper, rechts alle rechten** – tippen schlägt, halten hält
sie oben, beide zugleich geht auch (am Rechner A und D oder die Pfeiltasten).
Hinauf geht es durch die **Klappe**: ein leuchtendes Stück in einer der beiden
Rampen der nächsten Etage. Von unten lässt sie die Kugel durch, von oben trägt
sie. Jede erreichte Etage zählt einen Punkt. Vorbei ist es erst, wenn der
**Boden** die Kugel holt – eine genietete Eisenplatte mit Glut darunter, die
von unten nachrückt wie der Rauch beim Kaminfeger, immer schneller
(`BLENDE_V0`, `BLENDE_A`), und nie weiter als `BLENDE_FERN` unter der höchsten
Etage zurückbleibt.

**Zielen und Fangen.** Wohin ein Schlag geht, bestimmt allein der Platz der
Kugel auf dem Flipper (`ZIEL`, `zielU`): nah am Drehpunkt steil hinauf auf die
eigene Seite, von der Spitze hinüber auf die andere, dazwischen in die tote
Mitte. Der Flipper trägt die Kugel dazu starr mit, bis er oben ist (`ritt`),
und entlässt sie mit festem Tempo auf gerader Bahn zum Zielpunkt – gleiche
Lage, gleicher Schuss. Weil die Kugel über den Flipper rollt (gemächlich:
`ROLL`, `ROLL_MAX`, Filz), ist der Platz eine Frage des Augenblicks. Wer es
genau will, fängt sie zuerst: Auf dem gehobenen Flipper rollt sie in die Kehle
am Drehpunkt und bleibt liegen, solange er gehalten wird. Loslassen, sie
rollt zur Spitze, und im rechten Moment schlagen. Aus dem Fang steht das
Fenster für die breite Klappe der ersten Etagen gut 0,2 Sekunden offen, für
die schmalste noch 0,06.

**Fair.** Fällt die Kugel zwischen den Flippern durch, lenkt sie der Giebel
darunter zur Seite, und sie landet eine Etage tiefer wieder auf einer Rampe:
Das kostet Zeit, nicht die Runde. Die Etagen 0 bis 3 haben einen Steg zwischen
den Flippern – da fällt nichts durch, und die Kugel bleibt an der Spitze
liegen, von wo der Schlag die breite Klappe gegenüber trifft. Liegt die Kugel
einmal still, wo kein Flipper hinkommt, stösst der Turm sie sanft an
(`schubs`). Gerechnet wird in festen Schritten (`TAKT`, 480 je Sekunde), mit
dem Durchgang durch die Klappe als Kreuzung der Bahn – nichts tunnelt, und
dieselben Eingaben geben denselben Lauf.

**Die Kurve.** Etagen 1 bis 5: Klappen von der Wand bis 20, im Wechsel rechts
und links. Ab 6 werden sie schmaler (`breiteBei`: 19,5 → 12,5 in Etage 12 →
8,5) und sitzen, wo `LernappZufall` will; ab 4 fehlt der Steg. Ab `STIFTE_AB`
(8) hängen Messingstifte im Raum, meist dicht neben einer der beiden
Ideal-Bahnen und nie auf ihnen, ab `BOCK_AB` (11) ein Prellbock, ab
`SCHIEBER_AB` (14) ein Schieber, der vor der Klappe hin und her fährt. Der
Boden steigt mit 6 Einheiten je Sekunde und 0,4 je Sekunde mehr (eine Etage
ist 112 hoch): Wer nichts tut, hat zwölf Sekunden; nach einer Minute holt er
alle vier Sekunden eine Etage. Ausgespielt mit nachgebildeten Spielern (je 24
Läufe, Mitte): Wer fängt und mit 20 ms Streuung schlägt, kommt 60 Sekunden
und 19 Etagen weit, mit 35 ms 43 s und 14, mit 60 ms 39 s und 10, mit 100 ms
34 s und 6. Wer nie fängt und im Lauf schlägt: 30 ms 44 s und 15, 120 ms 36 s
und 9. Blindes Tippen: 28 s und 6. Die Modelle kennen den Zielplatz und
zögern nie – ein Mensch liegt darunter. Die Schrauben: `BLENDE_A`,
`BLENDE_FERN`, `SCHMAL`, `SCHMAL_ZUG`, `STEG_BIS`, `ROLL_MAX`.

Aufgezeichnet werden der Ort der Kugel und welche Flipper oben sind (und dass
der Boden sie geholt hat, `ortC`), nach der Spielzeit (`uhr`): Gegner rollen
als Kugeln aus Licht mit, und ein angeschauter Lauf baut mit seiner Saat
denselben Turm. Der eingebaute Pilot (`pilot`) spielt für die Vorführung und
die Prüfung. Zehn Klänge, alle aus vorhandenen. Prüfung 4g57: Der Pilot ist in
vier festen Türmen nach 45 Sekunden weit oben, zweimal gleich; die Etagen
führen ihr Vokabular der Reihe nach ein; der erste Schlag trifft; auf dem
gehobenen Flipper bleibt die Kugel liegen; ein Schlag geht genau dann durch
die Klappe, wenn dorthin gezielt war; wer durchfällt, landet eine Etage tiefer
und kommt wieder hinauf; blindes Tippen bringt sie nie durch eine Wand;
genaue Spieler kommen klar höher als ungenaue; Finger und Tasten tun, was sie
sollen; ein eigener Lauf wird hinterlegt und sieht angeschaut gleich aus.

### Brio-Bahn (Dezember 2026, bis zum 30.12. «Stellwerk»)

**Brio-Bahn** (`brio-bahn.js`, `signalBox`, Fassung `z6`) – eine Holzbahn auf
einer Wolldecke, von oben (2D-Canvas). Eine Regel: **Jeder Zug muss in das
Haus seiner Farbe** (im Code: Bahnhof).
Ein Tipp auf eine Weiche stellt sie um, sofort und immer; es zählt die
nächste, bis ein Feld weit daneben (`GRIFF`). Jeder Zug, der richtig ankommt,
ist ein Punkt. Biegt einer falsch ab, ist die Runde vorbei: Die Lampe am
Tunnel wird rot, ein Ring zeigt die Weiche, ein zweiter das Haus, in das er
gehört hätte. Der erste Tipp startet nur.

**Der Name.** Seit dem 31.12.2026 heisst das Spiel Brio-Bahn und liegt unter
`/brio-bahn`; `netlify.toml` leitet `/stellwerk` dorthin. Gleich geblieben
sind die Kennung `signalBox` und der Speicherplatz `lernapp.stellwerk`: An
ihnen hängen Bestenliste, Aufzeichnungen und die eigenen Bestwerte.

**Zuerst das Spiel, dann das Bild.** Der Neubau vom 30.12.2026 war bewusst
nur das Spielprinzip; einen Tag später, als es stimmte, kam das Bild. Der Kern
(`kernBauen`) kennt kein Bild, das Gezeichnete steht in einem Teil («Das
Bild»): An den Regeln hat sich dabei nichts geändert.

**Die Holzbahn** (`bilder/brio-bahn/`, 14 WebP mit fester `?v=`-Nummer im
Code). Ausgesucht aus sechs Entwürfen; gewünscht war, dass das Spiel dem
Entwurfsbild so ähnlich wird wie nur möglich. Darum sind Schienen,
Drehscheiben, Tunnel, Häuser und Decke **aus dem Entwurf selbst geschnitten**
(mit Higgsfield gemacht, ebenso je eine aufgeräumte Fassung ohne Züge, ein
grosses Haus und die leere Decke). Der Entwurf liegt auf demselben Raster wie
das Spiel, ein Feld ist dort 250 Punkte breit. Nur Loks und Wagen sind aus
einer Szene in Blender gerechnet, weil es sie in 64 Richtungen braucht. Bis
dahin war alles aus dieser Szene; das Holz sah glatter aus und die Schatten
waren blasser.

Der Blick geht schräg von oben, gestreckt, bis der Boden unverzerrt ist: Ein
Feld bleibt ein Quadrat, was hoch ist, ragt nach oben. Das Licht kommt von
links oben, auch im Querformat; darum werden Teile nie einfach gedreht, jede
Richtung hat ihr eigenes Bild.

* **Geraden** sind vier Felder am Stück und schliessen am Ende wieder an den
  Anfang an. So läuft die Maserung über lange Strecken durch, und benachbarte
  Bretter sind ungleich hell.
* **Kurven** gibt es je Richtung drei. Aus dem Entwurf stammen nur ihre Fasern;
  geschnitten passten sie nicht: Im Entwurf ist kein Bogen wie der andere, die
  Rillen lagen bis zu 14 Bildpunkte neben denen der Geraden. Darum ist der
  Querschnitt gerechnet: am einen Ende genau der der stehenden, am anderen
  genau der der liegenden Geraden, dazwischen gleitend. Kanten, Rillen und Ton
  treffen sich so auf einen halben Bildpunkt.
* **Steckverbindungen** wie bei der echten Bahn: ein Zapfen mit rundem Kopf in
  der gleich geformten Nut. Sie sind kein Bild, `fugenBild` zeichnet sie in der
  Grösse des Schirms und darum immer scharf. Sie sitzen an den Enden der Kurven,
  rund um die Drehscheiben und auf langen Geraden alle zwei Felder
  (`fugenVon`); der Zapfen zeigt immer von der Scheibe weg, sonst läge er halb
  darunter.
* **Drehscheiben** haben drei Maserungen, der Pfeil liegt als helles Holz
  darauf.
* **Schatten.** Im Entwurf gemessen: am Holz fast schwarz, nach einem Fünftel
  Feld verlaufen (`VERLAUF`). `gleisSchatten` baut das aus vielen Strichen auf,
  jeder etwas weiter nach rechts unten. Haus, Tunnel und Scheibe haben ihren
  Schatten als Bild; auf den eigenen Schienen liegt er schwächer (`schatten`),
  weil sie höher sind als der Boden.

**Die Wolldecke** besteht aus zwei Bildern, die `deckeMalen` übereinanderlegt:
`falten` (Farbe und Falten, weich und klein) füllt das ganze Bild, `wolle` ist
das Gewebe als nahtlose Kachel auf Mittelgrau. So hat das Gewebe immer
denselben Massstab zur Bahn (`WOLLE`, 250 Bildpunkte je Feld, wie im Entwurf)
und ist überall gleich scharf. Vorher war es ein einziges Bild: oben und unten
unscharf wie ein Foto, auf dem Handy zu nah und auf dem Tablet hochgezogen.
Das Korn ist auf den Entwurf abgestimmt, vom feinsten Haar bis zur Flocke.

**Zehn Farben.** Die Häuser stehen fertig lackiert in einem Blatt (`haeuser`),
umgefärbt aus einem einzigen roten: Lack und Glanz sind getrennt, damit das
Licht auf jeder Farbe gleich liegt. Die Züge gibt es zweimal: mit schwarzem
Lack und als Unterschied zu weissem. `gefaerbt()` rechnet daraus jede Farbe
(weisser Anteil × Farbe + schwarzes Bild, im Umriss `-form`); Räder, Magnete
und Glanz bleiben, wie sie sind. Die Blätter der Züge entstehen einzeln, eines
je Bild, bevor die Farbe zum ersten Mal kommt (`vorbereiten`).

**Hineinfahren.** Haus und Tunnel sind hohl. Gemalt wird in Schichten: Schatten
und das Dunkel hinter dem Tor, dann die Züge, dann Wände und Dach. So
verschwindet ein Zug von selbst durchs Tor, unter das Dach oder hinter das
Haus. Im Tor wird er nach hinten dunkler (`tor`), und innen schimmert es in
der Farbe des Hauses. Der Kern vergisst ihn, sobald der Wagen im Feld ist; das Bild lässt ihn
in `state.einfahrt` noch ganz hineinfahren und hält ihn dort an, wo ihn
niemand mehr sieht (`HINEIN`, je nach Richtung).

**Was sich bewegt**, bleibt bei der Sache: Die Scheibe schwingt nach einem
Tipp in ihre neue Lage, neue Schienen werden Stück um Stück hingelegt und das
Haus daneben gestellt, bei einer Ankunft wackelt das Haus kurz. Fehlen die
Bilder, malt das Spiel einfache Formen und bleibt spielbar.

**Warum neu.** Bis Fassung `z2` gab es drei Weichen und vier Bahnhöfe, dazu
Stellscheiben, vorgemerkte Tipps, einen zweiten Tunnel und Schnellzüge. Fast
alles entschied sich an der ersten Weiche gleich nach der Ausfahrt. Gewünscht
waren mehr Farben und mehr Weichen, die nach und nach dazukommen, und mehr
Zeit zum Reagieren. Vorbild für das Prinzip: «Zügige Gedanken» von Lumosity.

**Das Netz wächst.** Es beginnt mit zwei Weichen und drei Farben. Mit festen
Zügen (`AB`: dem 7., 13., 20., 27., 35., 43. und 52., also nach rund 18, 36,
56, 74, 92, 110 und 127 Sekunden) erscheint mitten auf einem Gleis eine neue
Weiche, daraus wächst ein Gleis zu einem neuen Bahnhof in einer neuen Farbe,
bis neun Weichen und zehn Bahnhöfe da sind. Das geschieht `VORHER` (1,2 s),
bevor der erste Zug dorthin losfährt, mit einer Atempause davor (`PAUSE`).
Eine neue Weiche steht immer so, wie das Gleis schon lief: Ein Zug, der
unterwegs ist, wird nie abgelenkt.

**Zeit zum Reagieren.** Alle Züge fahren gleich schnell (`tempoBei`: 0,83
Felder je Sekunde, nach einer Minute 0,92, höchstens 1,15) – so fährt nie
einer auf. Bis zur ersten Weiche liegen mindestens gut drei Felder Gleis, also
gut vier Sekunden, und ein Zug kommt im Schnitt über mehrere Weichen,
verteilt über das ganze Netz. Schwer wird es, weil immer mehr Züge zugleich
unterwegs sind: `abstandBei` sinkt stetig von 3,15 Sekunden auf 1. Ein Zug
entscheidet sich `GNADE` (0,12 Felder) hinter dem Rand der Weiche; der Bogen
weicht bis dort um keine zwei Hundertstel ab, und ein Tipp im letzten Moment
zählt noch.

**Nach dem Spielen angepasst** (30.12.2026). Die erste Fassung (`z3`) wurde
zu schnell zu schwierig: neue Abschnitte nach 10, 20, 29, 40 … Sekunden, nach
einer Minute 1,49 Felder je Sekunde. `z4` war ruhiger (1,22), aber immer noch
zu schnell. Mit `z5` kam das Tempo nochmals herunter, und statt des dritten
beendet nun schon der erste falsche Zug die Runde (`LEBEN`). `z6`
(31.12.2026) ist noch ein kleines bisschen langsamer: Tempo, Abstände und
Pausen alle um rund acht Prozent. Nur die Züge zu bremsen, hätte mehr davon
zugleich auf die Schienen gebracht.

**Eine Weiche zeigt nur in eine Richtung.** Gezeichnet wird allein das
gestellte Gleis mit seinem Pfeil. Das andere lag anfangs dunkel darunter und
verwirrte; wohin es ginge, zeigt die Schiene, die neben der Scheibe weiterläuft.

**Jeder Zug hat genau eine Farbe**, ohne Zeichen. Zeichen auf Lok und Haus
gab es kurz, zweifarbige Züge auch; beides verwirrte. Zuerst kommen Rot, Blau
und Gelb, dann Grün, Schwarz und Orange, dann Violett, Rosa und Türkis;
innerhalb einer Gruppe mischt der Fahrplan (`FARB_GRUPPEN`). Weiss kommt so
gewünscht immer ganz am Schluss, mit der neunten Weiche.
Mehr als zehn sind es bewusst nicht. Der Lack (`ton`) ist so gewählt, dass
fertig beleuchtete Züge aller Paare mindestens 24 auseinander liegen
(CIEDE2000) und jeder Zug aussieht wie sein Haus; eine elfte Farbe käme einer
anderen deutlich näher. Die Töne stehen zweimal: in `FARBE` und fest in
`haeuser`.

**Die Netze** (`NETZE`) liegen auf 6 × 9 Feldern, im Querformat auf der Seite
(Spalten und Zeilen vertauscht). Zwölf sind fest eingetragen, jede Runde
nimmt eines davon, vielleicht gespiegelt. Jedes ist eine Zeile: Spalte und
Zeile, wo ein Gleis beginnt, dann der Weg in Himmelsrichtungen (`N O S W`);
das erste Gleis beginnt im Tunnel, jedes weitere an der nächsten neuen
Weiche. Gefunden hat sie eine Suche über sehr viele gewürfelte Netze: wenige
enge Kurven, Weichen nicht direkt hintereinander, kein Weg viel länger als
die anderen. Von den 24 besten sind es die zwölf, auf denen nachgebildete
Spieler am gleichmässigsten weit kommen (gemessen mit der Kurve von `z3`).

**Ausgespielt** (Dezember 2026, je 800 Läufe mit dem echten Kern) mit
nachgebildeten Spielern, die eins nach dem andern tun, das Dringendste
zuerst: Für jeden Zug an jeder Weiche schauen sie hin (`blick`), und steht
sie falsch, tippen sie (`griff`).

| Spieler | Blick / Griff | Züge (Median) | Dauer | Weichen |
|---|---|---|---|---|
| Neuling | 420 / 500 ms | 9 | 41 s | 4 |
| mittel | 300 / 360 ms | 18 | 67 s | 5 |
| gut | 210 / 270 ms | 40 | 116 s | 8 |
| Könner | 150 / 200 ms | 92 | 193 s | 9 |

Die Zahlen taugen zum Vergleich vorher/nachher, nicht als Mass. Wer nichts
tut, ist nach dem ersten Zug draussen. Die Schrauben: `AB`,
`tempoBei`, `abstandBei`, `STREU`, `PAUSE`, `LEBEN`.

**Derselbe Lauf.** Gerechnet wird in festen Schritten (`TAKT`, 120 je
Sekunde). Aufgezeichnet werden die Tipps (`geist.js`, `zuege`): `a` der
Schritt, `c` die laufende Nummer × 16 und welche Weiche. Wer einen Lauf
anschaut, stellt mit derselben Saat dieselben Weichen im selben Schritt. Im
Multiplayer reisen die Tipps davor mit (`b`, `meldeZug`); kommt einer zu spät
an, baut sich die Runde still bis hierher neu. Läufe
früherer Fassungen werden nicht mehr abgespielt, und ihre Punkte stehen noch
in der Bestenliste – der Admin leert sie beim Veröffentlichen
(«Bestenliste leeren»).

**Die Klänge** (31.12.2026 neu, fünf Aufnahmen `klang/brio-*.mp3`, mit
Higgsfield gemacht): alles klingt nach Holz auf einer Decke. Ein Klötzchen
klackt, wenn die Scheibe einrastet; bei der Ankunft tockt das Haus, jedes in
seinem eigenen Ton (`TONLEITER`); neue Schienen klacken Stück um Stück hin,
im Takt des Bildes; am Schluss purzeln ein paar Klötze. Darunter rollen leise
die Holzräder, lauter mit jedem Zug. Eine Ausfahrt klingt nicht. Vorher waren
es Grillen und Perlentöne auf 4300 Hz (z3), dann Weichenschlag, Dampf und
Bahnhofsgong. Bei neuen Klängen den Schwerpunkt unter etwa 700 Hz halten.

Prüfung 4g60: Alle Netze gehen auf, auch gespiegelt; der Pilot
kommt auf jedem zweieinhalb Minuten ohne Fehler durch, zweimal gleich; wer
nichts tut, ist bald draussen; das Netz wächst mit den richtigen Zügen, die
stetig dichter kommen, nicht zu früh und nicht zu schnell; ein Tipp legt sofort um und lenkt keinen Zug ab, der
schon auf der Weiche ist; gleich der erste falsche beendet die Runde; Finger
treffen hochkant und quer die richtige Weiche; ein eigener Lauf wird
hinterlegt und läuft angeschaut genau gleich ab.

### Drehwelt (Dezember 2026)

**Drehwelt** (`drehwelt.js`, `spinWorld`, Fassung `t2`) – ein Schacht voller
steinerner Kammern, eine unter der andern, von Fackeln beleuchtet, und darin
eine Murmel aus Glas (2D-Canvas). Eine Regel: **Die Murmel fällt immer nach
unten – links tippen dreht die ganze Kammer eine Vierteldrehung gegen den
Uhrzeiger, rechts mit ihm** (am Rechner Pfeil links/rechts oder A/D). Nach der
Drehung fällt sie, bis ein Stein sie hält. In jeder Kammer leuchtet türkis ein
**Ausgang** im Rahmen; fällt sie hindurch, ist die Kammer geschafft, und sie
fällt durch den Schacht in die nächste. Vorbei ist es, wenn sie an einen
**Stachel** stösst – oder wenn der **Sand**, der golden aus einem Loch in der
Rückwand rieselt, die Kammer gefüllt hat. Der Sand liegt immer waagrecht und
schwappt beim Drehen nach; wird es knapp, glimmt der Rand.

**Der Zähler.** Jede Kammer hat ihren Zähler, gross über der linken Fackel
(hochkant links neben der oberen; vor dem Start unter dem Hinweis, wo Platz
ist – `zaehlerOrt`): eine Scheibe mit Messingrand, darin die Zahl, rundum ein
Ring, der mit ihr abnimmt. Er steht auf **10**, solange man so schnell ist,
wie es überhaupt geht – die kürzeste Zeit für den kürzesten Weg ohne Zögern
(`bestzeit`: Drehungen und Fallzeiten) und eine Zehntelsekunde dazu (`HALT`).
Danach zählt er gleichmässig auf **0** hinunter (`zaehlerBei`), und im
Gleichschritt füllt der Sand die Kammer: bei 10 leer, bei 0 voll – dann ist die
Runde aus. Was er beim Hinausfallen zeigt (aufgerundet, mindestens 1), gibt
**Punkte**; die Punkte der Runde sind die Summe. Wer den kürzesten Weg ohne
Zögern tippt, bekommt in jeder Kammer 10. Unter 3 wird er rot und pulsiert,
bei 3, 2 und 1 tickt es; beim Fall in die nächste Kammer steht darin, was die
letzte gab („+7“), und er läuft erst wieder, wenn die Murmel liegt. Wie lange
er von 10 auf 0 braucht (`lauf`): je Zug der Kammer plus einen
`LAUF · e^(−(Kammer−1)/LAUF_ZUG)` Sekunden – 3 s in Kammer 1 (wer nichts tut,
ist nach gut sechs Sekunden verschüttet), 1,2 s je Zug in Kammer 10, 0,45 s
in Kammer 20, 0,17 s in Kammer 30. Die Kammern brauchen mehr Züge, die Zeit je
Zug wird knapper: Von 10 auf 0 braucht er am Anfang 6 bis 8 Sekunden, um
Kammer 20 noch 3 bis 4 (früher füllte der Sand eine Kammer in 15).

**Fair.** Die Kammern (5 bis 8 Felder im Quadrat) kommen aus `LernappZufall`
und werden gesucht (`kammerBauen`, Breitensuche über Ort und Schwerkraft,
`suche`): Jede ist schaffbar, und aus jeder Lage, in die man geraten kann,
führt ein Weg hinaus – ein falscher Zug kostet Punkte, nur ein Stachel die
Runde. Gerechnet wird in festen Schritten (`TAKT`, 240 je Sekunde) und in
ganzen Feldern: Wo die Murmel liegen bleibt, hängt nur von den Zügen ab, nicht
vom Zeitpunkt. Tipps während einer Drehung warten (höchstens zwei) und machen
alles schneller (`SCHNELL`); was beim Hinausfallen noch wartete, verfällt.

**Die Kurve.** Kammer 1 braucht eine Drehung, 2 und 3 zwei, ohne Stacheln.
Ab 4 (`STACHEL_AB`) liegen Stachelblöcke auf Fehlwegen – jede Kammer hat dann
mindestens eine Lage auf einem kürzesten Weg, in der der falsche Zug tödlich
ist –, ab 8 (`RAND_AB`) sitzen Stacheln auch im Rahmen. Die Züge steigen
(`plan`): 2–3 bis Kammer 5, 3–4 bis 8, 4–5 bis 12, 5–6 bis 18, danach 6–8.
Ausgespielt mit nachgebildeten Spielern (je 60 Läufe, Mitte; Bedenkzeit je
Kammer plus je Zug, Fehlerquote je Zug): sehr schnell (0,5 s + 0,3 s je Zug,
2 % Fehler) 118 Punkte in 17 Kammern und 78 s, menschlich sehr gut (0,8 +
0,45, 3 %) 81 Punkte in 14 Kammern, mittel (1,2 + 0,8, 7 %) 44 in 9, neu (1,8
+ 1,1, 12 %) 24 in 5 und 39 s. Wer die Züge voraustippt, ohne auf die Murmel
zu warten, holt in den ersten 14 Kammern fast immer 10 und kommt um 300. Die
ersten Kammern geben allen viel (sehr gut: 8–9 Punkte je Kammer), ab Kammer 15
nur noch dem, der wirklich schnell ist. Der Pilot ohne Fehler: 0,45 s je Zug
21 Kammern und 140 Punkte, 0,8 s 16 und 90, 1,4 s 10 und 48. Die Modelle
kennen den kürzesten Weg – ein Mensch liegt darunter. Die Schrauben: `HALT`,
`LAUF`, `LAUF_ZUG`, `plan`, `STACHEL_AB`, `RAND_AB`.

Aufgezeichnet werden der Ort der Murmel in der Kammer (Zehntel eines Feldes)
und in `c` die geschafften Kammern (mal `KAMMER_C`, 1024), die Drehungen der
Kammer und ob ein Stachel oder der Sand die Runde beendet hat (`ortJetzt`,
`cVon`, `cLesen`), nach der Spielzeit (`uhr`), dazu die Punkte: Gegner rollen
als Murmeln aus Licht mit, wenn sie dieselben Kammern hatten (dieselbe Saat,
so im Turnier) und gerade in derselben sind – sonst läge ihre Murmel womöglich
in einem Stein –, und ein angeschauter Lauf baut mit seiner Saat dieselben
Kammern; den Fall von Kammer zu Kammer und den Zähler rechnet das Zuschauen
selbst (`rausVon`, `zaehlerBei`), was eine Kammer gab, steht in den Punkten.
Fassung `t2` seit der Wertung mit dem Zähler (vorher zählte jede Kammer einen
Punkt): Geister und Aufzeichnungen aus `t1` laufen nicht mehr mit, die
Bestenliste bleibt (die neuen Punkte liegen weit über den alten Kammern). Der
eingebaute Pilot (`pilot`) spielt für die Vorführung und die Prüfung.
Neulingen (unter drei Runden) zeigt in der ersten Kammer ein Bogen, wohin es
geht. Neun Klänge, alle aus vorhandenen (`drehwelt.tick` für das Ticken; der
Kammerwechsel klackt seit Dezember 2026 nur noch leise – die Glocke dort nervte
auf Dauer).
Prüfung 4g62: Der Pilot kommt in vier festen Läufen weit und holt dabei
Punkte, zweimal gleich, und wer bedächtig spielt, scheitert erst nach einer
Weile am Sand; der Sand steht immer, wo der Zähler steht, und die Zahl ist der
Zähler aufgerundet; wer nichts tut, sieht 10 bis 0 (mit Ticken bei 3, 2, 1)
und ist nach gut sechs Sekunden verschüttet; der Zähler jeder Kammer hält
erst die 10 und fällt dann gleichmässig, wer den kürzesten Weg ohne Zögern
tippt, bekommt überall 10; jede Kammer ist schaffbar und ohne Sackgasse, das
Vokabular kommt der Reihe nach; ein Tipp dreht eine Vierteldrehung, zwei
warten; die Murmel liegt, wo die Wand sie hält; was der Zähler beim
Hinausfallen zeigt, gibt die Punkte, und beim Fall in die nächste Kammer
läuft er nicht; ein Stachel beendet die Runde; Finger und Tasten tun, was sie
sollen; die Tafel nennt Punkte, Kammern und Grund; ein eigener Lauf wird
hinterlegt und sieht angeschaut gleich aus, mit denselben Punkten und
demselben Zähler.

### Hängebrücke (Dezember 2026)

**Hängebrücke** (`haengebruecke.js`, `ropeBridge`, Fassung `t1`) – eine
morsche Seilbrücke durch eine Schlucht im Morgengrauen (2D-Canvas mit eigener
Projektion): Die Kamera steht hinter und über der Wanderin, die Brücke führt
vor ihr hinauf in den Dunst, wo am Ende der Schlucht die Sonne aufgeht. Eine
Regel: **Links ein Schritt aufs nächste Brett, rechts ein Sprung über das
nächste hinweg** (am Rechner A und D oder die Pfeiltasten; gedrückt wird die
ganze Bildhälfte, die zwei Knöpfe unten zeigen nur, wo). Gezählt wird das
weiteste Brett. Hinter ihr **reisst die Brücke** – von Anfang an dicht hinter
ihr, erst gemächlich, dann immer schneller, je weiter sie kommt; holt der Riss
sie ein, stürzt sie mit.

**Drei Bretter.** Heil, ein **Loch** (Schritt hinein: Sturz – also
überspringen) und **morsch** (dasselbe Braun, aber in drei Stücke gebrochen,
mit Rissen, Splittern und Spalten, das Mittelstück abgesackt und angebissen):
drauftreten geht, draufspringen nicht – wer per Sprung darauf landet, bricht
immer ein –, und wer darauf stehen bleibt, bricht nach `MORSCH_HAELT` (0,8 s)
ein; also drauftreten und gleich weiter (Schritt oder Sprung). Darüber
hinwegspringen geht. Hinter ihr zerbröckelt jedes morsche Brett. Was
getippt ist, geht nicht verloren: Bis zu `SCHLANGE` (4) Züge stehen an, und
eine gehaltene Taste läuft nicht weiter. Ein Schritt dauert 0,24 s, ein Sprung
0,34 s – Springen ist schneller, verlangt aber, zwei Bretter weit zu lesen.
Wer noch keine drei Runden gespielt hat, sieht die ersten zwei Löcher und die
ersten zwei morschen Bretter vorgemacht (Bogen, Ring, ein Satz, der passende
Knopf leuchtet).

**Fair.** Die Brücke ist aus Stücken gebaut (`STUECKE`), jedes hinter ein
paar heilen Brettern (`luecke`): Nach einem Loch kommt immer ein heiles Brett,
nie zwei Löcher hintereinander, nie mehr als drei morsche – jede Brücke ist zu
schaffen (`gueltig`). Gerechnet wird in festen Schritten (`TAKT`, 240 je
Sekunde); dieselben Tipps geben denselben Lauf.

**Die Kurve.** Die ersten fünf Bretter sind heil, bis Brett 30 kommen nur
einzelne Löcher mit drei bis fünf heilen Brettern dazwischen. Ab 30 morsche
Bretter, dann der Reihe nach (jedes Stück zuerst einmal für sich) Folgen
daraus – `LGL` ab 46, `MM` ab 56, `ML`, `LGM`, `MGM`, `MGL` bis 96, ab 110 die
langen (`LGLGL`, `MLGM`, `MMGL`, `LGMM`) –, und die Lücken schrumpfen auf ein
bis zwei Bretter. Der Riss beginnt 2,7 Bretter hinter dem Start
(`RISS_START`) und richtet sein Tempo nach der Strecke, nicht nach der Uhr
(`tempoRiss`): 1,8 Bretter je Sekunde am Start (`RISS_V0`), 2,5 bei Brett
100, 3,0 bei 200, 3,9 bei 500, gegen 6 hin (`RISS_VMAX`, halbwegs bei
`RISS_H` = 500). Er bleibt nie mehr als `RISS_FERN` (2,7) Bretter zurück – so
sieht man ihn unten im Bild die Bretter verschlingen, und Vorsprung lässt
sich nicht horten: Stehen bleiben liegt am Anfang anderthalb Sekunden drin,
bei Brett 100 gut eine, bei Brett 200 knapp eine. Ab Brett 650 reicht Gehen
allein nicht mehr, dann muss man springen. Ausgespielt mit nachgebildeten
Spielern (je 60 Läufe, Mitte), die die nächsten zwei Bretter lesen, nach
gestreuter Bedenkzeit tippen, ab und zu zögern und sich selten verlesen
(öfter, wenn der Riss nah ist): 0,20 s Bedenkzeit 54 s und 202 Bretter,
0,25 s 48 s und 151, 0,31 s 36 s und 97, 0,38 s 26 s und 60, 0,48 s 15 s und
30. Der Pilot ohne Bedenkzeit kommt gut acht Minuten weit (gut 2500
Bretter), blindes Tippen im Mittel neun Bretter weit (selten über zwanzig). Die Modelle sind gleichmässiger als ein Mensch. Die Schrauben:
`RISS_V0`, `RISS_VMAX`, `RISS_H`, `RISS_FERN`, `MORSCH_HAELT`, `luecke`,
`STUECKE`.

**Das Bild.** Der Himmel, die Felswände (drei Reihen, in Streifen nach Tiefe
im Dunst verblassend, Gegenlicht auf den Kanten) und der Dunst dazwischen sind
vorgemalt und werden nur aufgelegt; je Bild kommen Felsnadeln mit
Krüppelföhren, Nebelfetzen unter der Brücke, die Bretter, Trage- und Handseile
(der Wind wiegt die Brücke, wo sie steht, hängt sie durch), trudelnde Bretter
und Splitter dazu. Am Riss hängen die Seilenden lose hinab, jedes
reissende Brett trudelt mit Splittern davon, und zum Riss hin sackt die
Brücke ab – kommt er nah, sinkt auch ihr Brett. Ganz ruhig ist es nie: Je
näher er ist, desto stärker bebt die Brücke, es grollt, und von unten steigt
das Dunkel (`gefahr`, 0,3 bei `RISS_FERN`, 1 knapp hinter ihr). Quer steht die
Kamera tiefer und näher, damit die Wanderin gross bleibt und der Himmel im
Bild.

Aufgezeichnet werden ihr Ort, der Riss und ob sie springt, auf morschem Holz
steht oder gestürzt ist (`ortC`, dazu ein Bit, das mit jedem Zug wechselt),
nach der Spielzeit (`uhr`): Gegner laufen als blasse Wanderinnen mit, und ein
angeschauter Lauf baut mit seiner Saat dieselbe Brücke. Der eingebaute Pilot
(`pilot`) spielt für die Vorführung und die Prüfung. Neun Klänge, alle aus
vorhandenen. Prüfung 4g61: Der Pilot läuft in vier festen Brücken eine Minute
ohne Sturz, zweimal gleich; wer nichts tut, holt nach anderthalb Sekunden
der Riss; die Brücke führt Löcher, morsche Bretter und ihre Folgen der Reihe nach
ein, wird dichter und hält ihre Regeln; Loch, morsches Brett und die Schlange
der Tipps wirken wie vorgesehen; der Riss beginnt gemächlich, wird mit der
Strecke schneller und bleibt nie weiter als 2,7 Bretter zurück; blindes Tippen kommt nicht weit; schnelle
Spieler kommen klar weiter als langsame; Finger und Tasten tun, was sie
sollen; ein eigener Lauf wird hinterlegt und sieht angeschaut gleich aus.

### Zeitdreher (Dezember 2026)

**Zeitdreher** (`zeitdreher.js`, `clockRewind`, Fassung `t2`) – im Innern einer
riesigen Turmuhr (2D-Canvas, ein wenig von vorn gesehen): Eine Aufziehfigur
aus Messing läuft von selbst über den Laufsteg durchs Uhrwerk, immer etwas
schneller, und anhalten kann sie nicht. Eine Regel: **Halten dreht die Zeit
zurück** – irgendwo aufs Bild oder die Leertaste. Dann läuft das ganze Werk
rückwärts: Pendel, Räder, Gatter, Stege, die Zeiger des grossen Zifferblatts,
der Sand in den Sanduhren, die Funken, der Staub; nur die Figur läuft weiter,
und das Bild färbt sich kühl. Gezählt werden die Meter.

Gespult wird mit der **Feder** im Rücken der Figur: Der Schlüssel dreht sich
dabei sichtbar zurück, und unter dem Steg zeigt ein Messingstab, wie viel
noch da ist. Sie reicht für zwei Sekunden (`FEDER`) und zieht sich nur
langsam wieder auf (`LADEN`, 0,16 je Sekunde), und nur, solange kein Finger
liegt. Ist sie leer, läuft die Zeit vorwärts, auch wenn der Finger liegt –
sie ist das, womit man auf lange Sicht haushaltet.

Vier Dinge stehen im Weg, alle im **eigenen Takt** (`h.P`) – keines wartet
auf die Figur, jedes will abgepasst werden:

- **Pendel**: eine schwere Eisenkugel mit Messingband an einer Stange, die
  weit quer über den Steg schwingt (`PD_WEIT` 64 Einheiten zu jeder Seite,
  Takt `PD_TAKT` 2,5 bis 1,7 s). Oben am Träger zeigt ein gestrichelter Bogen,
  wie weit sie ausholt; eine Schleppe zeigt, woher sie kommt, und auf den
  Planken glüht ein roter Streifen auf, wenn sie gleich durchgeht.
  Verlangt: so spulen, dass die Figur zwischen zwei Durchgängen ankommt.
- **Gatter**: ein schweres Fallgitter mit Zähnen in einem eisernen Rahmen.
  Es geht hoch, hängt oben, ruckt kurz (ein Klacken, die Lampe blinkt gelb)
  und kracht herunter – wieder und wieder, alle `GT_TAKT` 1,9 bis 1,3 s,
  ganz zu gut ein Drittel davon. Verlangt: so spulen, dass die Figur
  ankommt, wenn es oben hängt.
- **Torrad**: ein Rad quer über dem Steg mit einem einzigen Tor, dessen Rand
  leuchtet, solange es unten steht (`RD_TAKT` 2,7 bis 1,8 s, Tor `RD_AUF`).
  Später kommen zwei dicht hintereinander, die sich gegeneinander drehen:
  Ein Spulen muss für beide stimmen.
- **Steg** über eine Lücke: Er fährt aus, liegt eine Weile drüben (eine
  Lampe leuchtet grün) und fährt wieder ein (gelb, dann rot; die Kante
  drüben glüht). Verlangt: so spulen, dass die Figur an die Lücke kommt,
  wenn er drüben liegt – wer zu wenig spult, kommt nach ihm, wer zu viel
  spult, vor ihm, und wer auf ihm spult, holt ihn unter den Füssen zurück.

In der ersten Fassung warteten Gatter und Steg auf eine Platte vor ihnen:
Das Gatter fiel, sobald die Figur darauftrat, und wer danach spulte, hielt
es oben – ohne jedes Timing. Der Steg fuhr aus, sobald sie darauftrat, und
wer nichts tat, kam hinüber. Beides war zu offensichtlich; die Platten sind
weg.

**Immer zu schaffen.** Die Strecke kommt aus `LernappZufall` (im Turnier für
alle dieselbe) und entsteht um einen Weg herum: Zuerst steht fest, wann er
wie lange spult (`T.halte`), dann wird jedes Hindernis so gestellt, dass er
hindurchkommt und seine Feder reicht (`RESERVE`). Jedes Hindernis läuft dazu
nach seiner eigenen Uhr: Sie beginnt, wenn es `SICHT` voraus vor der Figur
auftaucht (mehr ist im Bild nie zu sehen), und läuft von da an mit der Zeit
des Werks – vorwärts und rückwärts; eine Sekunde Spulen verschiebt es gegen
die Figur um zwei. Wo die Figur ist, hängt allein an der Spielzeit; gerechnet
wird in festen Schritten (`TAKT`, 120 je Sekunde), und Drücken und Loslassen
gelten zu der Zeit, zu der sie geschahen. Der erste Druck startet die Runde
und spult nicht. Neulinge (bis zum dritten Lauf) sehen bei den ersten zwei
Pendeln, Gattern, Torrädern und Stegen kurz vorher «Halten», und «Lass los»,
wenn sie über einer Lücke spulen.

**Die Kurve.** Jedes Ding kommt zuerst einmal allein und mit viel Luft, alle
3,2 s eines: Pendel (3,7 s), Pendel (6,9 s), Gatter (10,1 s), Torrad
(13,3 s), Steg (16,5 s) – jedes verlangt Spulen, und das Fenster, wie
lange, ist rund eine halbe Sekunde weit. Danach wird gemischt, und es wird rasch
dichter: ab `SANFT` (16 s) wächst die Härte bis `HART` (95 s) – Abstände,
Takte, Tore –, ab `PAAR_AB` (22 s) kommen zwei Dinge dicht hintereinander,
ab `RR_AB` (27 s) zwei Torräder im Gegenlauf, ab `SP_AB` (33 s) ein Steg mit
etwas gleich dahinter. Torräder kommen am häufigsten. Wie lange gehalten
werden darf: anfangs um 0,5 s, nach 20 s um 0,4 s, nach 50 s um 0,3 s,
nach anderthalb Minuten 0,15 bis 0,25 s (vorher: beim Gatter praktisch
beliebig, das erste Torrad erst nach gut 35 s, der erste Steg nach 25 s).

Ausgespielt mit nachgebildeten Spielern, die sehen, dass es ohne Spulen
nicht geht, nach einer Reaktionszeit halten, ein wenig vorausplanen (so
loslassen, dass auch das Nächste passt) und loslassen, wenn es sicher
aussieht – etwas später und gestreut (je 40 Läufe, Mitte; in Klammern die
alte Fassung mit denselben Spielern): 30 ms Streuung 93 s (109), 60 ms 80 s
(100), 120 ms 55 s (62), 150 ms 45 s (58). Vor 20 Sekunden scheitert bis
120 ms keiner, mit 150 ms jeder achte. Am häufigsten erwischt es einen am
Torrad, dann am Gatter und am Steg. Die Modelle sehen genau, wann es sicher
ist – ein Mensch liegt darunter. Wer nichts tut, scheitert am ersten Pendel.
Die Schrauben: `HART`, `ABSTAND`, `PD_TAKT`, `RD_TAKT`, `RD_AUF`, `GT_TAKT`,
`GT_AUF`, `SG_TAKT`, `SG_FENSTER`, `RESERVE`, `LADEN`.

Umgebaut am 10. Dezember 2026 (Fassung `t1` → `t2`). Die Bestenliste zählt
nach den alten Regeln – der Admin leert sie beim Veröffentlichen
(«Bestenliste leeren»); Läufe der Fassung `t1` werden nicht mehr abgespielt.

Aufgezeichnet werden der Ort der Figur, die Zeit des Werks und ob gespult
wird (`ortC`, nach der Spielzeit `uhr`): Gegner laufen als Figuren aus Licht
neben ihr – alle gleich schnell, wen es erwischt, der bleibt liegen –, und
ein angeschauter Lauf baut mit seiner Saat dieselbe Strecke und lässt das
Werk laufen, wie es damals lief. Der eingebaute Pilot folgt dem Weg (Vorführung
und Prüfung). Zehn Klänge, alle aus vorhandenen (die Ratsche beim Spulen, das
Tick-Tack des Werks, vorwärts wie rückwärts, das Klacken vor dem Fallen, das
Krachen des Gatters, das Einrasten des Stegs). Prüfung 4g58: Der Pilot kommt in
vier festen Strecken eine Minute weit, zweimal gleich; der Weg kommt durch
jede Strecke vier Minuten weit, ohne dass seine Feder leer wird; die ersten
fünf Dinge kommen der Reihe nach, der Steg vor 20 s, Torräder im Gegenlauf
kommen, und es wird dichter; Gatter und Steg gehen im eigenen Takt auf und
zu; Spulen, Feder und Laden rechnen genau; die ersten Fenster sind weit
genug, und wer dort nicht oder zu viel spult, scheitert; genaue Spieler
kommen klar weiter als ungenaue; Finger, Taste und Hinweis; die Tafel; ein
eigener Lauf wird hinterlegt und sieht angeschaut gleich aus.

### Dünnes Eis (Dezember 2026)

**Dünnes Eis** (`duenneseis.js`, `thinIce`, Fassung `t1`) – ein zugefrorener
Bergsee in der Mondnacht, mit Nordlicht, verschneiten Tannen und Laternen auf
dem Eis, von hinten gesehen und in 3D (WebGL2 ohne Bibliothek: das Eis als
eine Fläche, die Löcher, dünne Stellen, Risse, Spiegelung und die Bruchkante
selbst rechnet, dazu Welt, Himmel und Funken als eigene Programme). Eine
Läuferin mit Mütze und Schal fährt von selbst von unten nach oben über den
See. Eine Regel: **Halten lenkt.** Ein Finger auf der linken Hälfte zieht sie
nach links, auf der rechten nach rechts; loslassen, und sie fährt wieder
geradeaus (am Rechner die Pfeiltasten oder A und D; von zwei Fingern gilt der
zuletzt gekommene). Hinter ihr bricht das Eis: Die **Bruchkante** kommt nach,
immer schneller (`VK0` 4,2 bis `VK1` 11 m/s). Allein gleitet sie langsamer,
als die Kante nachkommt (`gleitBei`, 1,25 bis 1,8 m/s darunter) – Schwung
geben nur die **Laternen**: Jede, an der sie vorbeistreift, bringt `SCHUB`
(2,4 m/s) und zählt einen Punkt. Vorbei ist es, wenn sie in ein Wasserloch
fährt oder die Kante sie einholt.

**Lesbar.** Löcher sind dunkles, offenes Wasser mit Eisschollen am Rand;
dünnes Eis ist dunkel und voller Risse und bremst (`BREMS`), beendet aber
nichts; der Uferschnee bremst noch mehr und schiebt sie zurück aufs Eis. Die
Kante ist eine gezackte Bruchlinie mit Schollen im offenen Wasser dahinter;
kommt sie nahe, weicht die Kamera zurück, unten dunkelt es ein, und das
Grollen wird lauter. Eine Kratzspur zeigt, wo sie gefahren ist.

**Fair.** Durch jeden See führt ein unsichtbarer, sicherer Weg (`pfad`), und
kein Loch kommt ihm näher als `abstandBei` (1,7 m, später 0,9); jedes
Lochfeld lässt auf dem Weg eine Durchfahrt (`lueckeBei`, 4 m, später 2,2).
Der Rand eines Lochs trägt noch (`GNADE`). Die Kante beginnt 15 m hinter ihr
und bleibt nie weiter als `GUMMI` zurück – wer vorne ist, hat Luft, aber nie
viel. Gerechnet wird in festen Schritten (`TAKT`, 120 je Sekunde).

**Die Kurve.** Die ersten 70 Meter gibt es nur Laternen, ab `Z_DUENN` dünnes Eis – das erste neben dem Weg –, ab `Z_LOCH`
(140 m) Löcher – das erste allein –, ab `Z_FELD` (240 m) Lochfelder quer über
den See mit einer Durchfahrt – vor dem ersten bleibt es still –, ab `Z_FALLE`
(360 m) manchmal eine zweite Durchfahrt mit einer Laterne darin, die weit vom
Weg weglockt, und dahinter ein Loch in ihrer Flucht. Mit `hartBei` (`HART`,
220 m) wird der See dichter: mehr und grössere Löcher, engere Durchfahrten,
weitere Schwünge des Wegs, mehr Laternen neben ihm (`NEBEN0` 0,3 bis
`NEBEN1` 0,55) und hie und da dünnes Eis auf dem Weg. Ausgespielt mit
nachgebildeten Spielern (je 24 Läufe, Mitte; der Fahrer sieht den See um eine
Reaktionszeit zu spät, und sein Ziel liegt um eine langsam wandernde
Streuung daneben): 250 ms und 0,25 m kommen 128 Sekunden weit (71 Laternen),
320 ms und 0,4 m 95 s (49), 400 ms und 0,55 m 81 s (37), 480 ms und 0,75 m
60 s (27), 550 ms und 0,95 m, dazu wenig gierig, 48 s (17). Wer nichts tut,
hat 26 Sekunden. Die Modelle kennen den Weg und zögern nie – ein Mensch liegt
darunter. Die Schrauben: `VK1`, `TK`, `DEF0`, `DEF1`, `SCHUB`, `HART`,
`FREI1`, `LUECKE1`, `ABSTAND1`.

Aufgezeichnet werden die Strecke, die Lage quer und wie sie fährt (steht,
fährt, auf dünnem Eis, wie gestürzt – `ortC`), nach der Spielzeit (`uhr`):
Gegner fahren als Figuren aus Licht mit, und ein angeschauter Lauf baut mit
seiner Saat denselben See. Der eingebaute Fahrer (`pilot`) spielt für die
Vorführung und die Prüfung; die Laterne in der zweiten Durchfahrt lässt er
liegen. Neun Klänge, alle aus vorhandenen. Prüfung 4g59: Der Fahrer kommt in
vier festen Seen zwei Minuten weit; eine Laterne gibt Schwung, dünnes Eis
bremst; die Elemente kommen der Reihe nach und zuerst allein; der Weg hält
Abstand zu jedem Loch und bleibt auf dem Eis; wer nichts tut, wird
eingeholt oder fährt ins Wasser, wer ins Loch lenkt, fällt hinein; ohne
Laternen holt die Kante auf; genaue Spieler kommen klar weiter als ungenaue;
Finger und Tasten lenken, wie sie sollen; ein eigener Lauf wird hinterlegt
und sieht angeschaut gleich aus.

### Hütehund (Dezember 2026)

**Hütehund** (`huetehund.js`, `sheepDog`, Fassung `t4`, Einheit «Punkte») –
eine Alp im Abendlicht, von oben gesehen (2D-Canvas): Trockenmauern und Wald
links und rechts, Zäune mit hölzernen Gattern quer über den Hang, dazwischen
Felsbrocken, Felskanten über einem Tal mit Dorflichtern, reissende Bäche mit
einer Furt, Wölfe im Wald und ein Adler am Himmel. Eine Regel: **Der Hund
folgt dem Finger.**
Am Rechner rennt er dorthin, wo die Maus zeigt. Am Handy (Finger und Stift,
`pointerType` nicht «mouse») wie auf einem **Touchpad**: Der Finger kann
irgendwo liegen – hochkant meist unten, quer im Wald daneben –, und der Hund
geht seine Bewegung **eins zu eins** mit: gleich weit wie der Finger auf dem
Bild (`TOUCHPAD` 1) und gleich schnell. Aufsetzen packt den Hund dort, wo er
ist; absetzen und neu Ansetzen verschiebt nichts; aus der Alp und aus dem
Bild zieht der Finger ihn nicht hinaus. Das Ziel hängt dabei am Bild, nicht
an der Alp (`zeiger.zh`, die Höhe über dem unteren Bildrand): Steigt die
Kamera mit der Herde, steigt der Hund unter dem ruhenden Finger mit. Der Hund
selbst folgt seinem Ziel ohne Anlauf: Bis der Finger das nächste Mal zählt
(33 ms), ist er dort, höchstens 400 Einheiten je Sekunde (`V_HUND`) – mehr,
als ein Finger auf dem Bild je zieht. (Bis Dezember 2026 zog der Finger das
Ziel 1,5-mal so weit, es lag fest auf der Alp, und der Hund rannte mit
Anlauf hinterher, höchstens 150 je Sekunde: Der Finger lief ihm davon und
musste nachgreifen – deshalb damals Fassung `t3`.) So verdeckt er
weder Hund noch Herde (früher stand der Hund 44 Pixel über dem Finger, und
der Finger war doch im Weg). Solange ein Finger liegt, leuchtet das Ziel,
und ein feiner Ring liegt um den Hund («verbunden»); hebt er ab, verblasst
beides. Der Kern bekommt so oder so nur einen Punkt – Aufzeichnung, Gegner
und Zuschauen bleiben, wie sie waren. Die Kamera bleibt, wo sie war: Die
Herde steht auf gut einem Drittel der Höhe, darunter bleibt für den Daumen
Platz; sie höher zu stellen, liess das nächste Gatter seltener sehen (hochkant
97 statt 100 % der Zeit) und den Streifen unter dem Daumen nicht öfter frei –
liegt der Hund ganz unten, hält den Blick der Abendschatten fest. Die Schafe
fliehen vor dem Hund (`R_FLUCHT`, `K_FLUCHT`) und bleiben doch beieinander
(Schwarm: Zusammenhalt, Gleichschritt, Abstand); ist er weit weg, grasen
sie. So treibt man die Herde den Hang hinauf durch jedes Gatter.

**Die Herde ist das Leben.** Die Runde beginnt mit fünf Schafen. Ein Gatter
ist geschafft, sobald das letzte Schaf der Herde durch ist – dann fällt es
hinter ihr zu, und das Schaf, das gleich dahinter grast, gehört nun dazu:
hinter jedem Gatter eines. Ein verlorenes Schaf ist einfach fort; **vorbei ist
es erst, wenn keines mehr in der Herde ist** (dann steht in der Aufzeichnung
`c`, Bit 4). Verloren geht ein Schaf über die Kante, im Bach neben der Furt,
an einen Wolf, an den Adler oder an den **Abendschatten**, der von unten
nachsteigt: mit 3 Einheiten je Sekunde, je Sekunde 0,02 schneller, höchstens
7 (`SCH_V0`, `SCH_A`, `SCH_VMAX`), nie weiter als `SCH_FERN` unter dem
letzten Schaf. Er nimmt sich nur eines auf einmal und weicht danach um 15
zurück (`SCH_RUECK`) – wer nichts tut, verliert nach knapp 15 Sekunden das
erste Schaf und dann alle paar Sekunden das nächste. Oben links zeigt ein
Schild die Herde (ein Schaf und die Zahl): Es schüttelt sich rot, wenn eines
fehlt, und leuchtet golden, wenn eines dazukommt; wo eines verloren geht,
steigt ein «−1» auf.

**Punkte.** Je Gatter zählt jedes Schaf, das mit der Herde durchkommt, 2
Punkte (`SCHAF_PUNKTE`) – eine grosse Herde bringt am meisten. Dazu das
**Tempo:** Mit jedem Gatter beginnt oben in der Mitte eine Uhr bei 10
(`TEMPO_MAX`). Sie steht erst still – 30 % ihrer Dauer, ein feiner Ring
innen läuft ab (`TEMPO_FRIST`) –, dann zählt sie auf null: in 14 Sekunden
am ersten Gatter, je Gatter 1,1 mehr, höchstens 25 (`TEMPO_D0`, `TEMPO_ZUG`,
`TEMPO_DMAX`). Was sie zeigt, wenn das letzte Schaf durch ist, zählt
(aufgerundet, `tempoPunkte`); bei null gibt es nur keine Tempopunkte mehr.
**Die dichte Herde:** Solange die Herde durchs Gatter zieht, misst der Kern,
wie weit die Schafe im Mittel (quadratisch) von ihrer Mitte weg sind, geteilt
durch die Wurzel ihrer Zahl – eine grössere Herde braucht mehr Platz
(`dichte`). Bis 1,75 gibt es 5 Punkte dazu, ab 2,6 keinen, dazwischen stetig
(`DICHT_MAX`, `DICHT_GUT`, `DICHT_LOSE`, `dichtPunkte`). Ein Ring um die
Herde zeigt es, nahe am Gatter und solange sie hindurchzieht: gestrichelt
und hell, golden, wenn sie dicht beisammen ist. Über dem Gatter steigen die
Punkte auf («+19», darunter «5 Schafe» und «+3 dicht»), die Harfe klingt
höher, je schneller es ging, und eine Perle zur dichten Herde. Tempo und
Dichte ziehen gegeneinander: Wer hetzt, reisst die Herde auseinander. Die
Tafel zeigt «Deine Punkte», darunter nüchtern, was verloren ging und woran
(«Verloren: Wolf 3, Adler 2, Bach 1, Abendschatten 4»), dann Gatter, die
Punkte für die Schafe, Tempo, dichte Herde und Sekunden.

**Schwarze Schafe, ein Lamm.** Hinter dem ersten Gatter wartet ein **Lamm**
(kleiner, heller, 70 % so schnell, `LAMM_V`): Es zottelt hinterher und zieht
die Herde auseinander. Hinter dem zweiten Gatter grast das erste schwarze
Schaf, hinter dem sechsten das zweite; ab dem zehnten Abschnitt ist jedes
neue Schaf zu 20 % schwarz und zu 10 % ein Lamm. Ein schwarzes Schaf
gehorcht nicht immer: Nachdem es 6 bis 10 Sekunden getrieben wurde
(`TROTZ_NACH`, `TROTZ_STREU`; nur solange der Hund näher als `TROTZ_NAH` ist
und nie im Wasser oder nah an einer Gefahr), bleibt es stehen und schüttelt
den Kopf, der Hund bellt es an, ein Ausrufezeichen hüpft über ihm
(`TROTZ_ANK`, 0,55 s) – dann rennt es 1,1 s lang davon (`TROTZ_AUS`,
`TROTZ_V`), weg vom Gatter und zur Seite, nie zur Kante hin und nicht in die
Mauer; gerät es dabei in Gefahr, hält es an. Der Hund muss es zurückholen.

**Der Bach.** 17 breit (`BACH_HALB` 8,5), mit einer Furt, die am ersten Bach
50 breit ist und ab dem fünften Gatter je Gatter um 2 schmaler wird bis 24
(`FURT0`, `FURT_MIN`). Wer in der Furt steht, treibt bachab mit – am ersten
Bach 6,5 Einheiten je Sekunde, ab dem fünften Gatter je Gatter 0,5 mehr,
höchstens 13 (`STROM0`, `STROM_ZUG`, `STROM_MAX`), der Hund nur zu 35 %
(`STROM_HUND`). Bachab heisst: über die Kante, wo eine ist. Die Strömung ist
zu sehen: Wellen und Striche ziehen so schnell wie der Bach, Schaum spritzt
an den Ufern, und Zweige und Blätter treiben bachab; wer an den Rand der
Furt abdriftet, trägt den roten Ring der Gefahr. Eine ganze Herde
hinüberzubringen, gelingt nur, wer sie weit bachauf ansetzt und dicht hält.

**Die Wölfe.** Hat die Herde im Mittel die Höhe des Wolfs erreicht, lauert
er 1,5 Sekunden auf der Mauer (`WOLF_LAUER`; jeder weitere im selben
Abschnitt 0,3 s länger, `WOLF_LAUER2`): Es raschelt, ein Schein und Wellen
gehen von dort aus, ein grauer Kopf mit gelben Augen schiebt sich vor. Dann
jagt er aufs nächste Schaf der Herde zu (`WOLF_V`, `WOLF_A`), und die Schafe
fliehen vor ihm (`R_WOLF`, `K_WOLF`). Vertreiben geht nur mit Ausdauer: Um
jeden Wolf liegt ein gestrichelter Kreis (`WOLF_NAH` 9), und solange der Hund
darin ist, füllt sich der Balken über dem Wolf – in 1,1 Sekunden beim ersten
Wolf, je Abschnitt 0,15 mehr, höchstens 2,4 (`WOLF_VOLL0`, `WOLF_VOLL_ZUG`,
`WOLF_VOLL_MAX`). Erst wenn er voll ist, flieht der Wolf in den Wald
(`WOLF_FLUCHT`); ist der Hund weg, sinkt der Balken um 0,3 je Sekunde
(`WOLF_SINK`). Bedrängt (näher als `WOLF_AUS`), schlägt der Wolf einen Bogen
um den Hund. Erreicht er ein Schaf (`WOLF_BISS`), reisst er es und schleppt
es in den Wald. Beim ersten Wolf steht «Hund hin – vertreiben» über dem
Balken. Später kommen zwei, dann bis zu drei Wölfe zugleich, von beiden
Seiten: Einen nach dem anderen vertreibt man, und während der Hund beim einen
ist, holt der andere oft ein Schaf.

**Der Adler.** Er fliegt herbei (von oben gesehen, mit Flügelschlag und
Schatten am Boden), kreist mit seinem Schatten um die Herde (`ADLER_R`,
`ADLER_W`) und nimmt nach 2,6 Sekunden (später 1,7, `ADLER_KREIS0`,
`ADLER_KREIS1`) das Schaf ins Auge, das am weitesten von der Herde weg ist:
Es duckt sich und bleibt stehen, ein gestrichelter Ring um es zieht sich
zusammen und färbt sich rot. Nach 2 Sekunden (später 1,4, `ADLER_WARN0`,
`ADLER_WARN1`) stösst er herab; 0,55 s vorher schreit er (`ADLER_SCHREI`, ein
«!» springt auf). Abwehren lässt er sich **nur im letzten Augenblick:** Ist
der Hund in den letzten 0,3 Sekunden (`ADLER_FENSTER`) näher als 7,5 am Schaf
(`ADLER_SCHUTZ`), dreht er ab, kreist 1,3 s (`ADLER_PAUSE`) und versucht es
noch einmal – bis die Herde durchs Gatter ist; dann zieht er davon. Ist der
Hund **zu früh** dort, nimmt er ein anderes Schaf ins Auge und stösst schon
nach 0,7 s herab (`ADLER_NOCHMAL`; «zu früh – kurz weg»); ein Hund, der schon
dort stand, zählt erst, wenn er kurz weg war. Wen er packt, den trägt er mit
Flügelschlag davon. Solange ein Schaf der Herde im Wasser steht, nimmt er
keines ins Auge.

**Fair.** Kante, Bach und Wald stossen ein Schaf sanft zurück (`K_KANTE`,
`K_WASSER`, `K_WAND`) – es zögert dort, aber wer es hinüberjagt, verliert es.
Ein Schaf in Gefahr trägt einen roten Ring (auch, wenn ein Wolf nah ist).
Der Hund selbst springt nicht in den Abgrund. Wölfe und Adler jagen nur die
Herde, nie ein Schaf, das vorne noch grast. Neue Schafe grasen nie an der
Kante oder im Bach (wo der Zufall keinen Platz findet, nimmt die Alp den
ersten freien von unten her). Später liegt die Kante immer gegenüber dem
Gatter, durch das die Herde hereinkommt, und wo zwei Wölfe kommen, ist keine
Kante. Gerechnet wird in festen Schritten von 11 ms, nur mit
Grundrechenarten und Wurzeln; der Finger zählt alle drei Schritte (33 ms) –
genau im Takt der Aufzeichnung.

**Die Kurve.** Jede Gefahr kommt zuerst allein an festem Ort: Abschnitt 1
ein Fels, 2 der erste Wolf (und das Lamm), 3 die Kante rechts (und das erste
schwarze Schaf), 4 der Bach mit der breiten Furt, 5 der Adler, 6 zwei Wölfe,
7 der Adler über dem Bach (und das zweite schwarze Schaf), 8 Kante, Wolf und
Fels, 9 zwei Wölfe am Bach. Danach würfelt `LernappZufall` dicht: in jedem
Abschnitt ein Wolf oder der Adler, oft beides, zu 65 % Wölfe (ab dem
zwölften Abschnitt öfter zwei, ab dem dreizehnten auch drei), dazu Bach,
Kante und Felsen. Die Gatter werden von 46 um 2,6 je Gatter schmaler bis 18
(`GATTER_B0`, `GATTER_ZUG`, `GATTER_MIN`) und sitzen im Wechsel links und
rechts. Ausgespielt mit nachgebildeten Spielern, die wollen, was der Pilot
will, aber verspätet, gestreut, mit einem Finger von begrenztem Tempo und
einem ungenauen Gefühl für den Augenblick beim Adler (je 40 Läufe, Mitte):
120 ms Verzug 17 Gatter und 367 Punkte in 281 s, 250 ms 11 Gatter und 228
Punkte in 171 s, 500 ms 9 Gatter und 142 Punkte in 165 s. Die Mittleren
verlieren ihre Schafe zu 32 % an Wölfe, 25 % an den Bach, 13 % an den Adler,
12 % an die Kante und nur zu 19 % an den Abendschatten; der Adler holt sich
bei ihnen in gut der Hälfte der Abschnitte ein Schaf, bei den Ungenauen fast
immer. Schon der erste Wolf kostet die Ungenauen oft ein Schaf. (Vorher
endete die Runde beim ersten verlorenen Schaf, und das war fast immer der
Abendschatten: in 34, 25 und 38 von 40 Läufen; ein Wolf riss nie.) Die
Schrauben: `SCH_V0`, `SCH_A`, `SCH_RUECK`, `STROM0`, `STROM_ZUG`,
`WOLF_VOLL0`, `WOLF_VOLL_ZUG`, `WOLF_NAH`, `WOLF_SINK`, `ADLER_FENSTER`,
`ADLER_WARN0`, `ADLER_NOCHMAL`, `SCHAF_PUNKTE`, `TEMPO_D0`, `DICHT_GUT`,
`TROTZ_NACH`, `GATTER_ZUG`, `FURT_MIN`.

Umgebaut im Dezember 2026: Zuerst zählte jedes Gatter einen Punkt (Einheit
«Gatter», Fassung `t1`), die Schafe trugen ohne Bedeutung verschiedene
Wolle, die Furt war 36 bis 20 breit und ohne Strömung, und es gab keinen
Wolf. Bis Fassung `t3` war es beim ersten verlorenen Schaf vorbei, es gab
einen Wolf, den der Hund schon im Vorbeilaufen verscheuchte, keinen Adler,
einen schmalen Bach mit schwacher Strömung (3,2 bis 6,5), und der
Abendschatten stieg schneller (3,5, je Sekunde 0,05 mehr). Die Bestenliste
zählt nach den alten Regeln – der Admin leert sie beim Veröffentlichen
(«Bestenliste leeren»); Läufe älterer Fassungen werden nicht mehr
abgespielt.

Aufgezeichnet wird, wohin der Hund wollte (in halben Einheiten), ob der Finger
lag und dass die Herde fort war (`c`, Bit 4), nach der Spielzeit (`uhr`):
Gegner laufen als Hunde aus Licht mit, und ein angeschauter Lauf baut mit
seiner Saat dieselbe Alp und lässt die Herde – samt schwarzem Schaf,
Strömung, Wölfen und Adler – Schritt für Schritt genau so laufen wie damals.
Der eingebaute Pilot (`pilot`) spielt für die Vorführung und die Prüfung; er
vertreibt den drängendsten Wolf zuerst und wartet beim Adler vor dem Kreis
auf den letzten Augenblick. Sechzehn Klänge (Grillen, Bach, Pfiff, Harfe am
Gatter, eine Perle für die dichte Herde, Blätterrascheln, wenn ein Wolf
lauert, ein kurzes Wusch, wenn er flieht, ein Reissen, wenn er zubeisst, der
Schrei des Adlers und sein Flügelschlag) und ein gedämpftes «Wuff» des Hundes
(`wuff` in klang.js), wenn ein schwarzes Schaf bockt, ein Wolf flieht oder
der Adler abdreht – höchstens alle drei Sekunden. Die Schafglocken sind seit
Dezember 2026 stumm (das Gebimmel nervte auf Dauer); sie blitzen nur noch
auf, wenn ein Schaf erschrickt. Prüfung 4g63: Der Pilot kommt in vier festen
Alpen nach 45 Sekunden mit seiner Herde durch mehrere Gatter und holt Punkte
für Schafe und Tempo, zweimal gleich; die Uhr steht erst still und zählt dann
auf null, die dichte Herde gibt bis 5, und die Punkte sind Schafe, Tempo und
dichte Herde zusammen; wer nichts tut, verliert nach knapp fünfzehn Sekunden
das erste Schaf an den Abendschatten und dann eines nach dem anderen; die Alp
führt Felsen, Wolf, Kante, Bach, Adler und ihre Paare einzeln ein, danach ist
in jedem Abschnitt ein Wolf oder der Adler, bis zu drei Wölfe kommen von
beiden Seiten, bei zwei Wölfen keine Kante; Lamm und schwarze Schafe an ihrer
Stelle, die Gatter und Furten werden stetig schmaler, der Bach ist breit, die
Strömung wird stärker bis zum Höchsten, kein neues Schaf in der Gefahr; ein
Schaf flieht und grast, das Lamm langsamer; durch den Zaun geht es nur an
der Öffnung, und hinter der Herde ist das Gatter zu; Kante und Bach kosten
ein Schaf, die Furt nicht, aber dort treibt es bachab; das schwarze Schaf
bockt nach der Weile und rennt vom Gatter weg, ein weisses nie; der Wolf
lauert, jagt und reisst – ausser der Hund bleibt bei ihm, bis sein Balken
voll ist, auch noch, wenn er schon jagt; geht der Hund zu früh, reisst er
doch, und bei zwei Wölfen von beiden Seiten holt der eine ein Schaf, solange
der Hund beim anderen ist; der Adler nimmt das Schaf am weitesten draussen,
schreit 0,55 s vor dem Stoss und trägt es davon, abgewehrt ist er nur im
letzten Augenblick, zu früh nimmt er ein anderes, und nach dem Gatter zieht
er ab; genaue Spieler kommen klar weiter, bringen mehr Schafe durch und holen
mehr Punkte als ungenaue, die ihre Herde vor allem an Wolf, Adler, Bach und
Kante verlieren; die Maus führt den Hund dorthin, wo sie ist, der Finger wie
ein Touchpad: Aufsetzen packt den Hund, wo er ist, seine Bewegung zieht ihn
eins zu eins mit, auch rasch gezogen (120 Pixel in gut einer Zehntelsekunde)
ist der Hund gleich dort, steigt die Kamera, steigt er unter dem ruhenden
Finger mit, und Absetzen und neu Ansetzen springt nicht; die Tafel nennt die
verlorenen Schafe und woran; ein eigener Lauf wird hinterlegt und läuft
angeschaut genau gleich.

### Fischteich (Dezember 2026)

**Fischteich** (`fischteich.js`, `fishPond`, Fassung `z3`) – ein Teich von
oben, Fische in zwölf Farben. Eine Regel: **Tippe jeden Fisch an, bevor er
davonschwimmt – wer zuerst kam, geht zuerst.** Wer einen antippt, hat ihn:
Häkchen, ein Spritzer, und in 0,32 s ist er weggetaucht (`TAUCH_MS`).
Entwischt einer, den man nicht hatte, ist die Runde vorbei. Ein Punkt je
Fisch, kein Bonus. Ursprünglich aus der Kinder-App kopiert (Teiche mit 4, 5,
6 … Fischen); Anfang Dezember 2026 ein Strom, in dem Gefangene weiterschwammen
und ein zweiter Tipp auf einen davon die Runde beendete (#263). Das war
viel zu schwer: Der Nutzer kam nach fünf Versuchen nicht über zwei, drei
Fische. Deshalb neu gebaut, mit ruhigem Anfang.

**Wer zuerst kam, geht zuerst.** Die Fische kommen einer nach dem anderen
vom Rand (nie vom selben wie der vor ihnen) und gehen streng in dieser
Reihenfolge: Jeder erreicht den Rand mindestens 0,45 s nach dem vor ihm
(`ABGANG_ABSTAND`), auch wenn sie dicht nacheinander kamen und später kürzer
bleiben – etwa jeder fünfte wird dafür ein wenig länger behalten. Der
älteste, den man nicht hat, ist also immer der dringendste. Dass einer geht,
sieht man ihm 1,25 s vorher an (`abgang`, später 1 s): Er dreht zum nächsten
Rand, schlägt dreimal so schnell mit dem Schwanz und zieht an. Erreicht er
mit der Mitte den Rand, endet die Runde in genau diesem Augenblick, mit rotem
Ring um ihn («Der rote Fisch ist dir entwischt.»).

**Der Anfang.** Ein Fisch steht still im Teich, bis zum ersten Tipp – erst
dann läuft die Uhr (und im Turnier der Versuch). Trifft der erste Tipp ihn,
ist er schon gefangen. Der zweite und der dritte kommen je gut 1,2 s später
(`ERSTE_ABSTAENDE`), dann alle 1,2 s einer. Bis zur achten Sekunde – den
ersten sieben Fischen – schwimmen sie langsam (0,075 Teichbreiten je Sekunde)
in sanften Bögen: lange Strecken, höchstens 30° abgebogen, am Rand so wenig
wie möglich, keine Haken, keine Spurts.

**Der Steigerungslauf** (`KURVE`, Stützpunkte über die Sekunden der Runde,
dazwischen linear, kein Schritt): Ab dem achten Fisch kommen sie dichter,
bleiben kürzer, schwimmen schneller und unruhiger. Die Unruhe (`unruhe`, 0
bis 1) macht die Strecken kürzer, die Haken schärfer (bis 30° + 120° ×
Unruhe; über 75° ist ein Haken ein Wegpunkt, an dem der Fisch abbremst und
in die neue Richtung schiesst), bringt Zickzack (abwechselnd links und
rechts, bis 50 % der Strecken) und Spurts (2,2-mal so schnell, bis 35 %).
Median über 200 Saaten:

    Fisch  Sekunde  zugleich¹  im Teich²  Tempo³  Unruhe  Spurts  Haken bis  neue/s
      1       0       1         6,3 s     0,075   0       –        30°      0,83
      3       2,5     2,5       7,7 s     0,075   0       –        30°      0,83
      8       8,5     6,5       7,6 s     0,076   0,01    0 %      31°      0,84
     10      10,8     6,5       7,5 s     0,083   0,05    2 %      36°      0,86
     15      16,5     6,6       7,2 s     0,10    0,14    5 %      47°      0,92
     20      21,8     6,8       6,9 s     0,12    0,23    8 %      58°      0,97
     30      31,6     7,0       6,4 s     0,14    0,38   13 %      76°      1,08
     40      40,5     7,1       6,0 s     0,17    0,50   18 %      90°      1,18
     50      48,7     7,3       5,7 s     0,19    0,60   21 %     102°      1,27
     60      56,3     7,4       5,4 s     0,21    0,68   24 %     112°      1,36
     80      70,2     7,8       5,1 s     0,24    0,79   28 %     125°      1,52
    100      82,8     8,1       4,9 s     0,26    0,87   30 %     134°      1,67
    120      94,4     8,5       4,7 s     0,28    0,92   32 %     140°      1,79

    ¹ so viele wären im Teich, wenn keiner gefangen würde
    ² vom Hereinschwimmen, bis er mit der Mitte am Rand ist
    ³ Reisetempo in Teichbreiten je Sekunde

**Getroffen?** Der Nutzer schrieb, die Fische liessen sich «fast nicht
anklicken». Nachgemessen am Handy (Playwright, Touch, 390 × 844, der Finger
landet dort, wo der Fisch 80–150 ms vorher war): In der Fassung von #263
trafen nur gut sieben von zehn Tipps, die Fische waren klein (51 px, der
Körper gut 30 × 20 px), flink und spurteten von Anfang an – und ein Tipp
daneben landete oft auf einem schon gefangenen Fisch, der gleich aussah: Die
Runde war vorbei. Jetzt: Ein Fisch ist hochkant gut ein Fünftel der
Teichbreite gross (74 px statt 51), getroffen ist er in einer Ellipse längs
der Figur, das 1,3-fache von Länge und Höhe und mindestens 52 px in jede
Richtung (`MIN_TREFFER`, `trefferWert`), und auch dort, wo er in den letzten
0,12 s war (`NACHLAUF`) – mitten im Spurt eine halbe Länge. Mit demselben
Finger: 129 von 130 Tipps getroffen (der eine kam 0,3 s zu spät). Liegen
zwei Figuren unter dem Finger, beide im Kern, gewinnt der dringendste (der
zuerst geht): Dort kann niemand auf den einen gezielt haben, und es ist der,
an dem sonst die Runde endet. Sonst gewinnt der, auf dem der Finger liegt –
ein Fisch daneben wird nie dem vorgezogen, auf den man getippt hat
(`waehleTreffer`). Es gibt keine Sperre nach einem Fang mehr: Zwei Tipps
kurz nacheinander auf zwei Fische zählen beide, und ein zweiter Tipp auf
denselben geht ins Wasser – er ist ja weg.

**Ein Tipp ins Wasser kostet eine halbe Sekunde** (`ZOEGERN_MS`): So lange
fängt kein Tipp. Ein dunkler Ring zieht sich in dieser Zeit zusammen, ein
Tipp darin hinterlässt nur einen kleinen Punkt. Ohne diese Kosten wäre
Trommeln mit zwei Daumen der beste Weg: Im Spielermodell (siehe unten)
hielt ein Trommler mit 7–8 Tipps je Sekunde, der dem Fisch mit gut 0,2 s
Verspätung folgt, jede Runde bis an die Grenze von 400 s durch. Mit der
halben Sekunde fängt ein ungenauer Trommler (Streuung 22 px) 52 Fische, ein
sehr genauer 80 – ein guter, zielender Spieler 72. Wer zielt, merkt die
halbe Sekunde kaum: Bis er nach einem Fehltipp neu gezielt hat, ist sie um.
Der Tipp, der die Runde beginnt, kostet nichts, auch ins Wasser.

**Rein aus der Saat.** Der Strom (`neuerStrom`) ist eine Rechnung aus einer
einzigen Zahl, die die Runde aus `LernappZufall` zieht: wann welcher Fisch
kommt, wie er aussieht und seine ganze Bahn bis hinaus – Wegpunkte mit
Zeiten, dazwischen ein kubischer Bogen (Hermite, `ort`). Wo ein Fisch ist,
folgt aus der Uhr der Runde, nicht aus dem Bild davor; der Spieler nimmt nur
Fische heraus. Im Turnier schwimmt deshalb für alle derselbe Fisch dieselbe
Bahn, und wer zuschaut – im Multiplayer oder einen Lauf aus der Hall of Fame
–, sieht dieselbe Runde. Jede Farbe ist im Teich nur einmal, solange es geht
(erst wieder 0,8 s nach ihrem letzten Fisch, `FARB_PAUSE`); Geschwister und
Zwillinge gibt es nicht mehr – ohne Doppeltipp-Regel muss sich niemand mehr
merken, wen er schon hatte. Nur Schwanzschlag und Spritzer nehmen
`Math.random`. Ein Tab im Hintergrund beendet die Runde («Weggeschaut»): Die
Uhr liefe dort weiter, und anhalten hiesse, jeder Wechsel wäre eine Pause.

**Ausgespielt** mit nachgebildeten Spielern gegen den echten Strom und die
echte Treffer-Rechnung (je 200 Läufe, Teich 390 × 716): Tippzeit je Fisch
lognormal plus Zuschlag für Tempo und Unruhe des Ziels, der Finger dort, wo
der Fisch 80–150 ms vorher war, mit Streuung (mehr bei flinken Fischen),
nicht immer der älteste zuerst. Median (Quartile):

    Neuling   (0,8 s je Fisch)    30 Fische (26–33), 38 s
    mittel    (0,6 s)             48 Fische (44–51), 53 s
    gut       (0,45 s)            72 Fische (68–77), 70 s

Die Modelle taugen nur zum Vergleich: Für #263 sagten sie schwachen
Spielern zehn Fische voraus, der Nutzer schaffte zwei, drei. Ein Mensch
liegt darunter – gewollt sind nach den ersten Runden 10–20 Fische, und dass
auch gute nach gut einer Minute scheitern. Die Schrauben: `KURVE`,
`ERSTE_ABSTAENDE`, `ABGANG_ABSTAND`, `ZOEGERN_MS`, die Grösse in `masse`.

Aufgezeichnet werden die Fänge (`geist.js`, `zuege`; im Multiplayer dieselben
Züge, `meldeZug`), immer der ganze Stand: `b` wie viele vom ersten an
lückenlos gefangen sind, `a` welche danach als Bits, `c` was geschah (0 Fang
oder Anfang, 1 Seite verlassen, 2 entwischt). Wer entwischt ist, steht nicht
mehr im Zug: Es ist immer Fisch `b`, der erste, den man nicht hatte – wer
zuerst kam, geht zuerst. Läufe der Fassungen `z1` (die Teiche) und `z2` (der
Strom mit Doppeltipp) lassen sich nicht mehr anschauen, und ihre Bestwerte
sind mit den neuen nicht zu vergleichen. Prüfung 4g64: Der Strom ist dieselbe
Rechnung aus derselben Saat, beginnt mit einem Fisch, der zweite und dritte
folgen nach 1 bis 1,5 s; wer zuerst kam, geht zuerst, mindestens 0,45 s
auseinander; die ersten fünf schwimmen langsam und ohne Haken, die Steigerung
beginnt zwischen Fisch 5 und 10 und steigt stetig (Ankünfte, Tempo, Haken);
die Trefferfläche ist mindestens 48 px und gut das 1,3-fache der Figur, zählt
auch, wo ein Fisch im Spurt vor 0,11 s war, und wählt unter zweien richtig;
am Handy mit dem Finger: Der erste Tipp startet und fängt, der Fisch taucht
weg, zwei Tipps kurz nacheinander zählen beide, ein zweiter auf denselben
beendet nichts, nach einem Tipp ins Wasser fängt der nächste erst nach dem
Zögern; der älteste, den man nicht hat, entwischt am Rand, und die Tafel
nennt ihn; eine verlassene Seite beendet die Runde; im Turnier haben zwei
Spieler denselben Strom, im zweiten Versuch einen anderen; ein eigener Lauf
läuft angeschaut genau gleich ab.

### Kreidebahn (Dezember 2026)

**Kreidebahn** (`kreidebahn.js`, `chalkTrack`, Fassung `k2`, Einheit
«Punkte») – eine Schiefertafel bei Nacht, von der Seite gesehen (2D-Canvas):
Berge und Wolken in Kreide, Sterne, ein schraffierter Mond, Hügel mit Tannen
in grüner Kreide, unten die hölzerne Ablage mit Kreidestücken und Schwamm.
Ein Schlitten mit Fahrerin und Schal fährt auf der Linie, die du vor ihm
zeichnest. Eine Regel: **Der Finger hält die Höhe der Kreide.** Die Kreide
steht 4,5 m vor dem Schlitten (`D`) und rückt mit ihm vor; sie zeichnet auf
der Höhe, auf der der Finger liegt – auf der Tafel eins zu eins, wo auch
immer er liegt; über der Tafel steht sie zuoberst. Hochkant auf dem Handy
liegt der Daumen besser in der **Daumenleiste** unter der Tafel (siehe
unten): Dort zählt er gestreckt, feiner als auf der Tafel. So verdeckt der
Finger weder den Schlitten noch das, was kommt. **Halten zeichnet,
Loslassen hebt die Kreide ab:** Dann entsteht keine
Linie, und der Schlitten springt über die Lücke. Die Kreide geht nie aus. Am
Rechner zeigt die Maus die Höhe schon ohne Taste (die Kreide schwebt dort),
gezeichnet wird mit gedrückter Taste; mit den Tasten zeichnet Leertaste oder
Enter, und die Pfeile (oder W, S) schieben die Kreide, 7 m je Sekunde. Einen
Kreis «Maus hier» gibt es für Neue am Rechner nicht mehr (seit dem 13.12.2026):
Die Maus zeichnet, wo auch immer sie steht – den Ablauf sagt der Satz vor dem
ersten Klick. Mit dem Finger zeigt ein Kreis für die ersten Runden, wo er
hingehört («Finger hier», hochkant «Daumen hier» in der Leiste). Liegt
der Finger links der Kreide, führt eine gepunktete Linie auf gleicher Höhe
von ihm zu ihr. Die Kreide folgt dem
Finger wie an einer gedämpften Feder (`PEN_W`, 20 rad/s) – gleich nach der
vorgezeichneten Startrampe 3,5 m lang weicher (`PEN_W0`, `AUSLAUF`): Wo auch
immer der Finger zum Start liegt, die Linie biegt dorthin, statt eine Wand zu
ziehen.

**Die Maus wird eingefangen** (seit dem 16.12.2026): Am Rechner holt der
erste Klick in der Runde den Zeiger per Pointer Lock ins Spiel – er
verschwindet und kann nicht mehr aus dem Browserfenster wandern. Wer auf die
Kreide schaut statt auf den Zeiger, schob ihn sonst mit der Zeit über den
Rand: Dort kam keine Bewegung mehr an (die Kreide zog nur noch eine gerade
Linie), und ein Klick traf ein anderes Fenster. Eingefangen zählt nur, wie
weit sich die Maus bewegt (`movementY`), auf derselben Skala wie der freie
Zeiger davor (bei Zoom an den freien Bewegungen gemessen, `fang.skala`). An
den Rändern der Kreide (`PEN_MIN`, `PEN_MAX`, hochkant die Daumenleiste)
bleibt die Höhe stehen, und wer zurückfährt, zeichnet sofort wieder. Nicht
zählen leere Bewegungen, die ersten 100 ms nach dem Einfangen (Chromium
meldet dort einen Sprung) und Sätze über fast die halbe Höhe in einem Bild.
Ein neuer Klick setzt die Höhe nicht zurück. Escape gibt den Zeiger frei
(der Browser blendet beim Einfangen kurz einen Hinweis darauf ein), der
nächste Klick fängt ihn wieder; nach der Runde und beim Zuschauen ist er
frei. Kann der Browser keinen Pointer Lock, zählt die Maus wie bisher, wo
sie steht. Die Aufzeichnung ändert sich nicht (Fassung bleibt `k2`).

**Die Kamera** folgt dem Schlitten nur waagrecht. Senkrecht steht die Tafel
still – und sie fällt nach rechts ab, erst 10 %, nach 800 m 17 % (`S0`, `S1`,
`XS`). Ein ruhiger Finger zeichnet also eine Linie, die im Bild waagrecht
aussieht und doch sanft bergab führt: Der Schlitten fährt dort gemächlich
(8,5 m/s am Anfang, gut 11 später). Steil hinunter gezeichnet wird er schnell,
hinauf bremst er, und unter 0,5 m/s bleibt er stehen und kippt (`V_STEH`).
Dass es bergab geht, zeigen die Hügel: Sie steigen im Bild, je weiter er
fährt (`HANG_BILD`); Berge (0,05) und Hügel (0,22) ziehen langsamer vorbei.
Eine Kamera, die dem Schlitten auch senkrecht folgt, hätte den Finger zur
Höhe auf einer wandernden Tafel gemacht – ruhig gehalten hiesse dann etwas
anderes als ruhig gezeichnet. Quer steht die Kreide bei 60 % der Breite,
mindestens 15 m sind im Bild (`SICHT_B`); auf dem Handy quer, wo die Knöpfe
oben über dem Bild liegen, sind Rand oben und Ablage knapper (`OBEN_KNAPP`,
`UNTEN_KNAPP`), die Tafel wird so etwas grösser. 7 m vor der Kreide (`VOR`)
muss man auf jedem Bildschirm sehen. Weiter rechts ist die Tafel noch leer:
Felsen und nasse Stellen erscheinen erst dort, die Felsen mit etwas
Kreidestaub an der Kante – auf jedem Gerät gleich früh.

**Hochkant** trägt die Breite genau, was es braucht: hinter dem Schlitten ein
Stück Linie (`HINTEN`, 1,4 m), den Abstand zur Kreide, vor ihr die Sicht und
einen Hauch (`RECHTS_H`), zusammen 13,1 m – der Schlitten steht bei gut
10 %, die Kreide bei 45 %. Die Tafel wird so gross, wie die Breite es
zulässt (390 px breit: 29,8 px je Meter statt 26, der Schlitten 57 px lang),
und steht oben, gleich unter den Knöpfen, mit knappem Rand. Darunter, unter
der Ablage, liegt die **Daumenleiste**: eine zweite, dunklere Tafel mit
Linien und Zahlen 1 bis 8 (passend zu Kerben am linken Rand der Tafel),
hinten ein Dorf im Tal bei Nacht – Häuser mit Licht, eine Kirche, Rauch.
Der Daumen fährt dort hinauf und hinunter, und die Höhe zählt gestreckt:
höchstens 44 px je Meter Kreide (`DAUMEN_PX`), aber mindestens 1,25-mal so
fein wie die Tafel (`DAUMEN_G`), oben und unten 18 px Anschlag
(`DAUMEN_RAND`), unten über dem Rand des Geräts (`safe-area-inset-bottom`).
Ein gelber Schieber an beiden Rändern zeigt, wo die Kreide steht; liegt der
Daumen, umgibt ihn ein Kreis, und eine gepunktete Linie führt von ihm zur
Kreide. Jede Berührung behält, wo sie anfing: In der Leiste begonnen zählt
sie gestreckt, auch wenn der Daumen auf die Tafel hinaufrutscht; auf der
Tafel begonnen eins zu eins. Wer zuschaut (oder der Pilot spielt), sieht
einen blassen Daumen in der Leiste, der der Aufzeichnung folgt. Der Hinweis
zu Beginn steht in der Leiste, nicht über dem Schlitten. Nur der Finger
zählt je nach Format anders – Physik, Abstand, Sicht und Welt sind überall
gleich, und aufgezeichnet wird die Höhe der Kreide, nicht die des Fingers.

**Die Physik.** Auf der Linie gleitet er mit Schwerkraft (9,5), etwas
Reibung (`MU`) und Fahrtwind (`ZUG`); ohne Linie fliegt er einen Bogen und
dreht sich langsam in die Flugrichtung. Ist die Kreide abgehoben, liegt sie
über einer nassen Stelle oder ist er in der Luft, zeigen Punkte, wohin er
fliegt, wenn der Finger so bleibt (bis 190 Schritte, 2,1 s voraus – weit
genug über die längste nasse Stelle) – am Ende ein grünes Zeichen, wo er
landet, ein rosa, wo er stürzt. Gestürzt ist
er, wenn er schneller als 5,5 m/s senkrecht auf die Linie fällt (`VN_LAND`),
auf der Linie gegen einen Knick prallt (`VN_WAND`, 7,5), stehen bleibt,
gegen Fels stösst (vier Kreise an Kufen, Körper und Kopf, `KREISE`) oder
unten aus der Tafel fällt (`TIEFE`). Unter eine Linie, die höher liegt, taucht
er durch (`TOL`). **Fels:** Zacken ragen von unten herauf, Überhänge hängen
von oben herab, schraffiert. Auf Fels hält die Kreide nicht – die Linie
bricht dort ab (es bröckelt), und wer in den Zacken hineinzeichnet, fährt
hinein. Über einen Zacken hilft nur eine Schanze: vorher die Linie hinauf,
dann loslassen und hinter dem Fels wieder ansetzen. Unter einem Überhang
muss die Linie tief genug liegen, sonst stösst die Fahrerin den Kopf an.

**Nasse Stellen.** Alle 100 m, ab 100 m (`NASS_AB`, `NASS_ALLE`), ist die
Tafel nass gewischt: ein dunkler, glänzender Streifen von der Ablage bis
oben, mit Wischbögen vom Schwamm, Tropfspuren und einer Pfütze auf der
Ablage – was dort gezeichnet war (Hügel, Berge), ist weggewischt. Auf Nassem
hält keine Kreide: Die Linie bricht am Rand ab, es plitscht und tropft von
der Spitze. Die erste ist 4 m lang, jede weitere einen halben Meter länger,
höchstens 9,5 m (`NASS_L0`, `NASS_DL`, `NASS_L1`) – bei 600 m sind es 7 m.
Wo sie liegen und wie lang sie sind, steht fest, ohne Zufall. Davor bleibt
der Anlauf frei, erst 24, später 13 m (`NASS_ANLAUF0`, `NASS_ANLAUF1`),
dahinter 7 m (`NASS_FREI`). Hinüber kommt, wer Schwung holt, eine Schanze
zeichnet und dahinter tiefer auf seiner eigenen Linie landet. Die Kreide
darf dabei aufliegen (über Nassem zeichnet sie nichts) oder abgehoben sein –
und die Flugvorschau zeigt in beiden Fällen, wo er landet. Flach
gezeichnet oder ohne Schwung fällt er ins Nasse («Nicht über die nasse
Stelle gekommen»): Wer im Flug über eine nasse Stelle aus der Tafel fällt,
kam nicht hinüber. Die vorgeschlagene Bahn (für den Piloten und die
nachgebildeten Spieler): oben anfahren (5,2 bis 6,1 m), 10 m lang mit 25 %
hinunter (`NASS_TAUCH`, `NASS_TAUCH_S`), dann eine Schanze, 3 m lang und 1 m
hoch (`NASS_SCH_L`, `NASS_SCH_H`); die Landung liegt 1 m tiefer als der
Absprung, je Meter Nässe 6 cm mehr (`NASS_LANDE0`, `NASS_LANDE_L`), danach
ein Landehang. **Das Schild:** 50 m vorher (`ANSAGE`, gemessen von der
Kreide) steht oben auf der Tafel, zwischen Schlitten und Kreide, ein kleines
Schild mit Tropfen: «nass · 4,5 m» und darunter «in 37 m», bis die Kreide
die nasse Stelle erreicht. Gezählt wird in Metern, nicht nach dem Bild: Es
kommt auf jedem Format gleich früh und sagt dasselbe – auch hochkant, wo man
nur 7 m vor der Kreide sieht (bei 9 m/s eine knappe Sekunde, zu wenig für
Anlauf und Schanze). 50 m sind gut 5 Sekunden: genug, um sich hoch zu legen,
und es steht schon vor dem freien Anlauf da. Für Neue (die ersten drei
Runden) steht bei der ersten darunter, was zu tun ist. **Punkte:** jeder
Meter einer, in der Luft zwei (ein «×2» steht über dem Schlitten) – auch
über den nassen Stellen. Die Tafel zeigt «Deine Punkte» und gleich darunter
die Rechnung wie auf einem Kassenzettel, damit man sieht, dass die Luft
doppelt zählt: «87 m am Boden – 87», «22 m in der Luft **× 2** – + 44»,
«zusammen – 131» (die Luftmeter abgerundet, die am Boden so, dass sie
aufgeht). Darunter den Grund, die Sprünge (ab 250 ms Flug) und wie viele
nasse Stellen er überflog. Die Spitze in km/h steht seit dem 13.12.2026 nicht
mehr da. Die Rechnung kann jedes Spiel zeigen (`showResult({ rechnung })` in
`game-shell.js`), bisher tut es nur die Kreidebahn.

**Die Kurve.** Kurz und hart: Eine Runde endet nur mit einem Sturz. Die
ersten 36 m sind frei (`EINSTIEG`), der erste Fels steht nach rund 46 m,
niedrig und breit. Dann kommen die Hindernisse in fester Folge, jedes
zuerst für sich: Zacke, Überhang, Tor (Zacke unter Überhang), Zacke, Reihe
von Zacken, Welle (Zacke, dann Überhang), Tor, Kamin (Überhang, dann
Zacke), Slalom (über eine Zacke, unter einem Überhang durch, über die
nächste), Gasse (Zacken und Überhänge dicht an dicht, die Bahn schlängelt
sich durch), Tor; passt eines nicht mehr vor eine nasse Stelle, kommt
stattdessen eine Zacke oder ein Überhang. Danach würfelt `LernappZufall`,
mit der Zeit öfter die engen (Tore, Slaloms, Gassen). Über 440 m (`RAMPE`,
`KURVE` 1,15: erst sanft, dann zügig) wird es schwerer: Die Luft zwischen
der vorgeschlagenen Bahn und dem Zacken schrumpft von 1,5 auf 0,5 m
(`FREI_U0`, `FREI_U1`), unter dem Überhang über dem Kopf von 1,7 auf
0,55 m (`FREI_O0`, `FREI_O1`), der Anlauf vor dem Hindernis von 9 bis 13
auf 2 bis 4 m (`ANLAUF0`, `STREU0`, …). Die Bahn sucht eine mittlere Höhe
(4,4 m, vor einer nassen Stelle 5,4 m, gestreut um 2,6 m) und steigt nie
steiler als 8 % im Bild (`STEIG`, mehr, wo die Tafel steiler fällt) –
bergauf kostet Schwung. Felsen und Engstellen (weniger als 5 m zwischen
Zacke und Überhang) je 100 m, 40 Tafeln gemittelt:

| Meter | 0–100 | 100–200 | 200–300 | 300–400 | 400–500 | 500–600 | 600–1000 |
|---|---|---|---|---|---|---|---|
| Felsen | 3 | 7 | 13 | 14,5 | 18,5 | 21 | 20 |
| Engstellen | 0,1 | 0,8 | 3,7 | 4,3 | 5,6 | 6,7 | 6,3 |
| bis Fassung k1: Felsen | 2 | 7,6 | 9,1 | 10,1 | 11,5 | 13,5 | 13,8 |
| bis Fassung k1: Engstellen | 0 | 1 | 1,8 | 1,3 | 1,7 | 1,7 | 1,9 |

Wer nichts tut, fällt nach gut zwei Sekunden am Ende der Rampe aus der
Tafel. Ausgespielt mit nachgebildeten Spielern, die der vorgeschlagenen
Bahn folgen und zittern (je 24 Tafeln, immer zeichnend): 0,15 m Zittern und
80 ms Verzug kommen 540 bis 1410 m weit, Mitte 1110 m (knapp zwei Minuten);
0,3 m und 120 ms 310 bis 950 m, Mitte 620 m, 70 s; 0,5 m und 250 ms 110 bis
520 m, Mitte 240 m, 30 s – die Hälfte scheitert an der ersten oder zweiten
nassen Stelle; 0,8 m und 500 ms kommen gut 100 m weit, 15 s, bis zur ersten
nassen Stelle. Der Pilot fährt der Bahn nach 1500 m in 150 s, über 14 nasse
Stellen, ohne Sturz; springend knapp 1400 m, öfter in der Luft. Nachgebildete
Spieler sind zu gut – sie kennen die vorgeschlagene Bahn, die man im Spiel
nicht sieht, und zeichnen die Schanze ohne nachzudenken. Darum ist der Start
grosszügig (breite Hindernisse, erste nasse Stelle kurz, mit langem
Anlauf), und erwartet sind Runden von einer halben bis anderthalb Minuten.
Die Schrauben: `RAMPE`, `KURVE`, `FREI_U1`, `FREI_O1`, `ANLAUF1`,
`NASS_DL`, `NASS_L1`, `NASS_ANLAUF1`, `NASS_LANDE0`, `VN_LAND`, `S1`.

Gerechnet wird in festen Schritten von 11 ms, nur mit Grundrechenarten und
Wurzeln; der Finger zählt alle drei Schritte (33 ms). Aufgezeichnet werden,
wo der Schlitten ist (Dezimeter), die Höhe der Kreide (Promille) und ob sie
aufliegt, und dass er gestürzt ist (`c`: Höhe mal 8, plus 1, plus 4), nach
der Spielzeit (`uhr`): Gegner fahren als blasse Schlitten in ihrer Farbe mit,
und ein angeschauter Lauf baut mit seiner Saat dieselbe Tafel und fährt mit
genau denselben Höhen. Der eingebaute Pilot (`pilot`) spielt für die
Vorführung und die Prüfung; springend rechnet er jeden Sprung erst durch.
Das Bild ist vorgerendert (Tafel, Daumenleiste, Berge, Hügel, Felsen,
Schlitten, Kreide) und wird 1:1 kopiert; die Linie wird Punkt für Punkt in
Stücke von 6 m gemalt, mit Schein, Körnung und Staub, und wo die Kufen
fahren, verwischt sie ein wenig. Auf kleinem Massstab wird sie nicht dünner
als 3,6 px (`LINIE_PX`), die Felsen bekommen einen kräftigeren Rand. Jede
nasse Stelle ist ein eigenes vorgemaltes Bild (mit Verläufen, aber nur
einmal gemalt), das Schild ebenso; Felsen und nasse Stellen hinter der
Kamera fallen wieder weg. Zehn Klänge, darunter ein eigener: das leise
Kratzen der Kreide (`a-kreide`, gefiltertes Rauschen mit feinem Korn, heller
mit dem Tempo), dazu Fahrtwind, ein Wusch beim Absprung, ein weiches
Aufsetzen, Bröckeln am Fels, ein Plitsch, wo die Kreide auf Nasses trifft
(und wer hineinfällt), und drei Arten zu stürzen. Prüfung 4g65: Der Pilot
kommt in vier festen Tafeln in 45 s über drei nasse Stellen, springend
öfter und länger in der Luft, zweimal gleich, und die Kreide hat keinen Vorrat mehr
(nichts von «leer» oder Stummeln im Spiel); dieselbe Saat gibt dieselbe
Tafel, der Anfang ist frei, die Hindernisse kommen der Reihe nach, Luft und
Anlauf werden knapper; die nassen Stellen liegen genau alle 100 m, jede
einen halben Meter länger, ohne Fels davor und danach; der Anfang ist sanft,
und ab 200 m kommen deutlich mehr Felsen und Engstellen als bis Fassung k1;
gleich hoch gezeichnet fährt er, abwärts schneller, aufwärts bleibt er
stehen; auf Fels hält die Kreide nicht, in den Zacken und unter dem
Überhang zu hoch stürzt er, hoch abheben und ganz unten zeichnen ist zu hart
gelandet; über Nassem hält die Kreide nicht, mit Schwung und Schanze kommt
er hinüber, flach oder bergauf (ohne Schwung) fällt er ins Nasse; die
Flugvorschau über Nassem sagt genau, wo er landet oder dass er fällt; der
Pilot kommt 1500 m weit; wer nichts tut, fällt; genaue Spieler kommen klar
weiter als ungenaue, in Runden von 40 bis 110 s, und auch die ungenauen
bis zur ersten nassen Stelle; Maus, Finger und Tasten halten die Kreide, wo
sie sollen; hochkant (390×844, 360×780) nimmt das Spielband mindestens ein
Drittel der Höhe ein, steht oben, der Schlitten ist mindestens 50 px lang,
vor der Kreide sind 7 m zu sehen, und der Daumen in der Leiste führt die
Kreide gestreckt (auf der Tafel eins zu eins), aufgezeichnet wie auf der
Tafel; quer und am Rechner bleibt der Massstab; auf allen vier Formaten
kommt das Schild 50 m vorher, sagt dasselbe und steht ganz im Bild, und die
nasse Stelle ist dunkler als die Tafel daneben; ein eigener Lauf wird
hinterlegt (Fassung k2) und läuft angeschaut genau gleich, mit derselben
nassen Stelle.

### Feuerwerker (Dezember 2026)

**Feuerwerker** (`feuerwerker.js`, `fireworks`, Fassung `f1`, Einheit
«Punkte») – eine Sommernacht am See, von der Seite gesehen (2D-Canvas):
hinten Berge mit Schnee im Mondlicht, die Altstadt am Ufer mit Kirchturm,
Fenstern und Laternen, die sich im Wasser spiegeln; draussen auf dem See ein
Floss mit drei Mörsern, zwei Feuerwerkern und zwei Schweizer Fahnen, vorne am
Quai zwei Reihen Zuschauer als Scherenschnitt. Am Himmel erscheinen leuchtende
**Ringe**, und in jeden gehört eine Rakete – genau dann, wenn er zündet.

**Die Regel.** Jeder Ring hat eine **Zündschnur**: Ein Funke brennt sie entlang zum Gipfel des Rings, je Schlag des Pulses
einen Knoten weit (40°).
Oben zündet der Ring. Der grosse, helle Knoten in der Farbe der Rakete ist
der **Abschuss**: Wer tippt, wenn der Funke ihn erreicht, hat die Rakete beim
Zünden mitten im Ring. Die Farbe sagt, wie schnell sie steigt: **Rot** einen
Schlag weit, **Gold** zwei, **Blau** drei (sie wird oben langsamer, `BREMS`).
Die langsame muss also früher los als die schnelle – wer mehrere Ringe am
Himmel hat, schiesst sie oft in anderer Reihenfolge ab, als sie zünden.
Punkte gibt es für jeden gezündeten Ring nach dem Abstand der Rakete von der
Mitte: 3 im inneren Kreis (0,3 des Halbmessers), 2 bis 0,65, 1 bis zum Rand
(`R` = 9). Ausserhalb ist es eine **Fehlzündung** – zu früh (die Rakete ist
über den Ring hinaus, bevor er zündet), zu spät oder gar keine Rakete. **Drei
Fehlzündungen**, und die Show ist vorbei (oben links drei kleine Kugelbomben).
Ein Tipp auf ein Rohr ohne Rakete tut nichts; wer wahllos tippt, schiesst zu
früh. Ein Rohr bekommt seinen nächsten Ring frühestens einen halben Schlag, nachdem
sein letzter gezündet hat (`NACHLADEN`) – ein Tipp meint so nie zwei Ringe.
Der erste Tipp startet die Show nur; der erste Ring zündet 4,8 s danach.

**Steuerung.** Ein Tipp irgendwo aufs Bild schiesst aus dem Rohr, das gerade
schiesst und am nächsten liegt (links, Mitte, rechts; mehrere Finger zugleich
gehen). Am Rechner A, S, D (oder Pfeil links, Pfeil hoch/runter oder
Leertaste, Pfeil rechts; J, K, L); schiesst nur ein Rohr, nimmt jede Taste
dieses. Es zählt die Zeit des Tipps (`event.timeStamp`), nicht die des
nächsten Bildes: Die Tipps warten auf ihren Schritt (je 4,125 ms). Und jede
Rakete gilt als 30 ms früher abgeschossen, als der Tipp ankommt (`VORHALT`) –
was Finger, Bildschirm und Ton zusammen an Verzug haben, ungefähr; für alle
gleich. Wer neu ist (die ersten drei Runden), sieht beim ersten Ring, beim
ersten blauen und beim ersten roten einen Satz und einen Pfeil zum Rohr.

**Der Puls** (`periode`): eine leise, tiefe Pauke auf jedem Schlag, auf die
Millisekunde im Voraus bestellt; die Ringe pulsieren mit. 800 ms je Schlag bis
Schlag 14, dann zieht er gegen 360 ms an: Schlag 40 681 ms, 60 626 ms, 100
557 ms, 150 510 ms, 200 480 ms. **Die Ringe** (`stufe`): Die ersten vier
schiesst das mittlere Rohr allein, mit Gold und Blau, fünf bis sechs
Halbschläge zum Lesen; ab dem fünften Ring schiessen links und rechts (fünf Halbschläge
Lesezeit), Rot kommt mit dem siebten. Ab dem 17. schiessen alle drei, und die
Reihenfolgen kreuzen sich (vier Halbschläge); ab dem 31. zünden zwei Ringe
zugleich (15 %) und es gibt **Doppelringe** (12 %; zwei Raketen aus demselben
Rohr, einen Schlag auseinander, ein zweiter Reif innen); ab dem 45. zünden
Ringe auch zwischen zwei Schlägen, mit drei Halbschlägen Lesezeit, ab dem 71.
dichter. Die Fenster bei mittlerer Höhe: Gold am Anfang ±290 ms für einen
Punkt (±87 ms für drei), Rot ±145 ms (±43 ms); bei 480 ms je Schlag Rot
±87 ms (±26 ms), Blau ±260 ms. Wind und wandernde Ringe gibt es bewusst nicht als Regel: Mit einem
Tipp je Rakete gäben sie nichts zu entscheiden, nur Unlesbares. Der Wind
treibt nur den Rauch und die Fahnen.

**Wie lange eine Runde dauert** (nachgebildete Spieler, je 30 Shows: Bedenkzeit
nach dem Erscheinen eines Rings, Streuung um den Schlag, gelegentlich ein
vergessener Ring oder das falsche Rohr; dazu ein fester Verzug des Fingers
von 0, 60 oder 100 ms): genau (Streuung 35 ms, Bedenkzeit 150 ms) 116 / 101 /
66 s, mittel (55 ms, 220 ms) 81 / 74 / 55 s, schwach (80 ms, 300 ms) 61 / 58 /
47 s, neu (100 ms, 350 ms) 45 / 43 / 40 s im Mittel – neu sind das gut 20
Ringe. Der eingebaute Pilot trifft zwei Minuten lang jeden Ring mitten
hinein; wer nichts tut, verliert nach 13,6 s.

**Die Aufzeichnung.** Gerechnet wird in festen Schritten (`TAKT_MS` = 33/8 ms,
acht je Probe von geist.js); der Plan kommt aus dem Zufall (zufall.js, im
Turnier für alle derselbe). Je 33 ms Spielzeit: a die gezündeten Ringe, b die
Fehlzündungen, c die Abschüsse (je Rohr eine Ziffer zur Basis 9: in welchem
der acht Schritte es schoss) mal 8, dazu 4 am Ende. Die Abschüsse stehen in c,
weil geist.js c nie mittelt. Beim Zuschauen rechnet der Kern mit denselben
Abschüssen alles neu – Treffer, Fehlzündungen, Funken, Rauch und Töne. Die
Gegner zünden ihr Feuerwerk klein und fern von Booten vor der Stadt, mit
ihrer Laterne in ihrer Farbe und ihrem Namen darüber.

**Das Bild.** Himmel, Berge, Stadt und See sind vorgemalt und werden 1:1
kopiert; das Licht der Bouquets liegt als zweites vorgemaltes Bild darüber
(mit `globalAlpha`), ebenso der Lichtrand der Zuschauer. Jeder Stern ist ein
vorgemalter Leuchtpunkt mit Strich in Flugrichtung, frisch mit Hof; sieben
Arten Bouquets: Päonie, Crossette (die Sterne vierteln sich), schräger Ring,
Palme, Goldregen (hängt lange und rieselt), Chrysantheme mit grünem Kern,
blauer Ring mit Silber; mitten im Ring dazu eine weisse Knisterkrone. Der
Rauch treibt mit dem Wind und leuchtet, solange es hell ist. Der See spiegelt
die Bouquets als zitternde Lichtbahnen und jeden Stern als Strich. Vor dem
Start läuft ein kleines Vorprogramm. Mit `prefers-reduced-motion` gibt es
etwa ein Drittel der Sterne, kein Schaukeln, kaum Licht und keinen Blitz.

**Die Klänge** (zehn Plätze `feuerwerker.*`): der Puls (`pauke`), Abschuss mit
Zischen (`abschuss`), ein runder, tiefer Knall ohne Schärfe (`knall`, die
Grösse als Höhe), der Widerhall von den Bergen eine gute halbe Sekunde später
(`widerhall`), Knistern (`knistern`), eine Fehlzündung (`verpuffen`), ein
Klick fürs leere Rohr, das Ende (`whomp`), die Grillen am See und die Leute
am Quai (`a-publikum`: Murmeln und Applaus, der mit den Treffern dichter
wird).

**Prüfung 4g67:** Der Pilot trifft in vier festen Shows anderthalb Minuten
lang jeden Ring mitten hinein, zweimal gleich; wer nichts tut, verliert nach
dem dritten leeren Ring in 9 bis 20 s; der Plan führt Rohre, Rot,
Doppelringe und Halbschläge der Reihe nach ein, jede Farbe kommt oft genug,
jeder Ring lässt sich lesen, und der Puls zieht an; genau, knapp, zu früh, zu
spät, gar nicht und ein leeres Rohr wirken wie vorgesehen; blindes Tippen
kommt nicht weit; genaue Spieler kommen klar weiter als ungenaue, und die
ungenauen scheitern nicht in den ersten Sekunden; Taste und Klick schiessen
das richtige Rohr, links und rechts meinen ihre Seite; die Tafel nennt
Punkte, Ringe, Grund und Sekunden; ein eigener Lauf wird hinterlegt (Fassung
f1) und läuft angeschaut genau gleich – jeder Schuss gleich gut, dieselben
Fehlzündungen, mit Abschuss, Knall und Fehlzündung im Ton.

### Blitzfänger (Dezember 2026)

**Blitzfänger** (`blitzfaenger.js`, `lightningRod`, Fassung `b1`, Einheit
«Punkte») – ein Bergdorf in der Gewitternacht, von der Seite gesehen
(2D-Canvas): Bergketten mit Schnee, Wald am Hang, ein Bauernhaus, der Stall,
die Kirche mit Turm, Chalets, Tannen und Kühe auf der Weide, Pfützen im
Gras; darüber ein schweres Wolkenband und Regen. Aus der Wolke tastet sich
der Leitblitz in Stufen herab und verästelt sich, schwach leuchtend. Eine
Regel: **Ein Tipp setzt den Blitzableiter.** Gezählt wird nur, wo quer über
dem Dorf (Promille der Dorfbreite); ob oben oder unten getippt, ist gleich –
am besten tippt man unten auf die Wiese, dort verdeckt der Finger nichts von
dem, was herabkommt. Am Rechner zeigt die Maus schon ohne Taste, wo der
Ableiter hinkäme (ein blasser Stab), ein Klick setzt ihn. **Kein Umsetzen:**
Je laufendem Leitblitz steht ein Ableiter, weitere Tipps und Tipps in der
Pause zählen nicht. Der erste Tipp auf dem Startbild startet nur. Steht der
Ableiter nah genug am Einschlag (der Bogen um ihn zeigt, wie nah: anfangs
10 Einheiten von 100, zwischen Gruppe 8 und 18 enger bis 7, `R0`, `R1`),
fängt er den Blitz: Es zischt, die Spitze glüht, Funken fallen. Sonst
schlägt es ein, das Dorf leuchtet auf, ein Leben ist weg (drei hat man,
oben als drei Häuser) – und dort brennt es bis zum Schluss.

**Früh ist mehr wert.** Ein Fang bringt so viele Punkte, wie dem Leitblitz
beim Setzen noch Zeit blieb: 10 ganz am Anfang, 1 kurz vor dem Einschlag
(`WERT`, aufgerundet; ein Ring an der Wolke zählt herunter). Und sobald für
jeden laufenden Leitblitz ein Ableiter steht, stösst der Rest
zweieinhalbmal so schnell herab (`EILE`): Wer früh entscheidet, ist
schneller durch, und die nächsten Blitze kommen früher. Wer zu früh rät,
verliert Leben – die Wahl, wann man sich festlegt, ist das Spiel.

**Lesbar, nicht Glück.** Der Hauptast ist der hellste und dickste; er folgt
einer ruhigen Bahn (ohne Wind gerade, mit Wind gebogen), um die seine Stufen
nur zacken (`ZACKE0` 1,6, später 2,6 Einheiten). Wer die Bahn liest, sieht
früh, wohin er zielt. Seitenäste sind blass, langsamer und versiegen in der
Luft. Das Neue kommt der Reihe nach, jedes zuerst allein und mit einer
längeren Pause (`NEU_MS`, 1,1 s) und einem Satz dazu: **mehr Äste** ab
Gruppe 8 (eine Gruppe sind ein oder zwei Leitblitze, die zusammen kommen;
gezählt ab 0), **Täuschäste** ab 15 – sie zweigen früh ab, stossen 1,55- bis
1,85-mal so schnell vor wie der Hauptast und führen bei 30 bis 50 % des Wegs
fast immer, sind aber blasser und versiegen, bevor sie unten sind (im Mittel
nach 47 % der Zeit); die ersten zwei ohne andere Äste, danach jeder zweite,
später bis 62 %. **Wind** ab 22, in Stufen von −2 bis 2, zu sehen am Regen,
an den Tannen und am Rauch: Er biegt alle Äste gleich, je Stufe 6 Einheiten
bis zum Boden (`WIND_K`); vier Gruppen lang bleibt er gleich, zuerst sanft
(±1), dann dreht er. **Doppelblitze** ab 30: zwei Leitblitze, mindestens 32
Einheiten auseinander, zwei Ableiter; die ersten zwei gleichzeitig, ab 34
auch versetzt. **Der Wanderer** mit dem Schirm ab 38: Er geht quer durchs
Dorf; zielt ein Blitz näher als 11 Einheiten (`A`) an ihm vorbei, springt er
auf den Schirm – das letzte Viertel biegt zu ihm, und nur ein Ableiter beim
Wanderer fängt ihn. Trifft ihn ein Blitz, ist die Runde aus («Der Blitz traf
den Wanderer»). Sonst bleibt jeder Blitz mindestens 16 Einheiten von ihm weg.
Ab Gruppe 44 mischt sich alles, der Wanderer kommt alle zehn Gruppen für
vier Gruppen wieder. Nichts davon zielt näher als 7 Einheiten an den Rand.

**Die Kurve.** Kurz und fair: Eine Runde endet mit dem dritten Einschlag (oder
dem Wanderer). Die Vorwarnung – wie lange ein Leitblitz von der Wolke bis
zum Boden braucht, wenn man nichts setzt – wird von Gruppe zu Gruppe kürzer
(`T0`, `T_EIN`, `T1`, `KURVE_BIS`, `T_MIN`), die Pause davor auch (`PAUSE0`
bis `PAUSE1`):

| Gruppe | 0 | 8 | 15 | 22 | 30 | 38 | 50 | 60 | 70 | 90 | 120 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Leitblitz (ms) | 1750 | 1638 | 1535 | 1433 | 1316 | 1198 | 1022 | 876 | 729 | 646 | 560 |
| Pause (ms) | 1100 | 1036 | 980 | 924 | 860 | 796 | 700 | 620 | 620 | 620 | 620 |

Ausgespielt am Kern mit nachgebildeten Spielern (je 30 Welten; Verzug,
Streuung beim Tippen, Schätzfehler am Anfang der Bahn, ab welchem Anteil
des Wegs sie setzen, wie oft sie dem tiefsten statt dem hellsten Ast
folgen), Mitte der Punkte: Neue (setzen bei 55 %, 300 ms Verzug, grob)
69 Punkte, Gruppe 25, gut eine Minute – 17 % verlieren in den ersten zehn
Gruppen ein Leben, keiner zwei; Neue, die früh raten (30 %), 77 Punkte, aber
60 % verlieren früh ein Leben; geübte (40 %, 220 ms) 166 Punkte, Gruppe 33,
76 s; gute 257, Gruppe 40, 85 s; genaue (35 %, 150 ms) 384, Gruppe 62, knapp
zwei Minuten; ungenaue (35 %, 300 ms, grob) 75, Gruppe 17, 43 s. Der Pilot
(35 %) 653 Punkte, Gruppe 83, 134 s. Wer nichts tut, verliert nach der
dritten Gruppe, in rund 9 Sekunden. Im Browser in Echtzeit mit Fingertipps
gespielt (geübt) kam der Lauf auf 390×844 und auf 1280×800 gleich weit:
Gruppe 53, 266 Punkte, 112 s. Die Schrauben: `T1`, `KURVE_BIS`, `T_MIN`,
`R1`, `R_BIS`, `EILE`, `DRIFT0`–`DRIFT2`, `TAEUSCH_AB` und die anderen
`…_AB`.

**Licht.** Kein weisser Bildschirm und kein Flackern: Beim Einschlag wird
eine vorgemalte, erhellte Fassung des Dorfs (Himmel, Berge, Wände, Dächer)
mit höchstens 50 % Deckkraft darübergelegt und klingt in einer halben
Sekunde ab; neu aufleuchten kann das Dorf höchstens alle 0,4 s (bei einem
Doppelblitz einmal) – nie mehr als drei Mal in einer Sekunde. Mit
«Bewegung reduzieren» (`prefers-reduced-motion`) höchstens 16 %. Die Blitze selbst sind schmale Linien mit Schein (vorgemalte
Leuchtpunkte, `lighter`).

**Das Bild.** Hintergrund (Himmel, drei Bergketten mit Schnee, Dunst,
Waldhang, Dorf, Wiese) und Wolkenband sind vorgemalt, je dunkel und
erhellt, und werden 1:1 kopiert; die Wolken ziehen langsam. Der Regen sind
drei Schichten Striche, je ein Pfad, schräg mit dem Wind. Der Leitblitz wird
so gestreckt, dass der Hauptast genau auf dem Dach (oder im Gras) endet, das
unter seinem Ziel steht. Hochkant (390×844) steht ein eigenes, kleineres
Dorf (neun Teile statt vierzehn: Häuser, Kirche, Turm, Tannen, Weide) in
anderthalbfacher Grösse, damit man die
Häuser erkennt; quer und am Rechner das ganze Dorf. Auf dem Startbild läuft
eine stumme Vorführung (eine zufällige Welt, die ersten fünf Gruppen, von
einem Piloten gefangen) – das erste Bild ist schon ein Gewitter. Für Neue
(die ersten drei Runden) steht in den ersten zwei Gruppen ein Satz unten:
«Tipp dorthin, wo der hellste Ast einschlägt – je früher, desto mehr».

**Klänge** (sieben Plätze `blitzfaenger.*`): Regen als Kulisse (`a-regen`,
gefiltertes Rauschen mit Tropfen), das Knistern des Leitblitzes (`a-knistern`,
lauter, solange einer läuft), ein Klack beim Setzen, das Zischen am Ableiter
beim Fang (`blitz-fang`, weich, ohne Glocke), der Knall beim Einschlag
(`einschlag`), der Donner (`donner`, tief und rollend – je weiter der
Einschlag von der Mitte, desto später, bis gut eine Sekunde, und leiser) und
die Glut, wenn es brennt.

Gerechnet wird in festen Schritten von 11 ms mit einer eigenen Uhr je Gruppe,
nur mit Grundrechenarten; die Tipps zählen alle drei Schritte (33 ms). Die
Welt kommt aus `LernappZufall.fuer("lightningRod")`: Jede Gruppe bekommt aus
ihr eine Saat, und was sie ist, folgt aus ihrer Nummer und dieser Saat – im
Turnier für alle dieselben Blitze. Aufgezeichnet werden, wo der zuletzt
gesetzte Ableiter steht (`a`, Promille), wie viele es sind (`b`) und dass das
letzte Leben weg ist (`c`: 4), nach der Spielzeit (`uhr`): Gegner stehen als
blasse Ableiter in ihrer Farbe im Dorf, und ein angeschauter Lauf entsteht
mit seiner Saat Schritt für Schritt neu, mit genau denselben Tipps. Die Tafel
zeigt «Deine Punkte», darunter den Grund, wie viele Blitze gefangen, die
Punkte je Fang im Schnitt und wie viele Doppelblitze ganz gefangen.

Prüfung 4g68: Der Pilot kommt in vier festen Welten über Gruppe 40 und 250
Punkte, zweimal gleich, und das Dorf leuchtet dabei nie zwei Mal binnen
0,4 s auf; wer nichts tut, verliert nach höchstens vier Gruppen; dieselbe
Saat gibt dieselbe Welt, eine andere eine andere; das Neue kommt in Gruppe
8, 15, 22, 30 und 38, jedes zuerst allein (Täuschäste ohne Wind, Wind ohne
Täuschast, Doppelblitze gleichzeitig, der Wanderer zieht die ersten zwei
sicher an), später gemischt in genug Gruppen; Doppelblitze liegen mindestens
30 Einheiten auseinander, nichts am Rand; der Wanderer zieht nach der Regel
an; Täuschäste führen, sind blasser und versiegen in der Luft; die Kurve
fällt wie oben, der Fangbogen wird von 10 auf 7 enger; nah gesetzt fängt,
knapp daneben nicht, am Rand wie in der Mitte; je Leitblitz ein Ableiter,
in der Pause keiner, und mit Ableiter eilt er; die Punkte fallen von 10 auf
1, und früh setzen bringt fast doppelt so viel wie spät; drei Fehler beenden
die Runde, ein Blitz auf den Wanderer auch; genaue Spieler holen mindestens
zweieinhalbmal so viel wie ungenaue, in Runden von 50 bis 200 s, Neue
verlieren in den ersten zehn Gruppen höchstens ein Leben; keine Wertung ohne
Wirkung im Text; auf 390×844 (Finger), 1280×800 (Maus) und mit reduzierter
Bewegung startet der erste Tipp ohne Ableiter, der nächste setzt ihn genau
dort, ein zweiter und einer in der Pause zählen nicht, ein Tipp in den
Himmel zählt; hochkant ist das Dorf grösser, die Wolke liegt unter den
Knöpfen, der Fangbogen ist gut zu sehen, das Aufleuchten bleibt unter 50 %
(reduziert unter 20 %); ein eigener Lauf wird hinterlegt (Fassung b1) und
läuft angeschaut genau gleich, mit derselben Welt, denselben Ableitern und
demselben Ende.

### Lawinenpieps (Dezember 2026)

**Lawinenpieps** (`lawinenpieps.js`, `avalancheBeacon`, Fassung `l1`,
Einheit «Punkte», Bereich Problemlösen) – ein Lawinenkegel am Hang, von oben
und leicht schräg gesehen (2D-Canvas), im klaren Winterlicht: Pulverschnee
mit Windrippeln und Skispuren, die Sturzbahn ausgefegt, der Kegel voller
Schneebrocken und Fliessrillen, oben der Anriss, aussen Tannen und Felsen mit
langen blauen Schatten, ab und zu zieht der Schatten eines Hubschraubers
vorbei. Unter dem Schnee liegt jemand, und sein Suchgerät sendet. Deines
steht oben im Bild: **Distanz und Pfeil**, und es piepst, immer schneller, je
näher du kommst.

Die Regeln: Der Sender ist ein Dipol, der irgendwie im Schnee liegt. Der
Pfeil folgt darum nicht der geraden Linie, sondern **der Feldlinie** – er
führt im Bogen hin (der waagrechte Teil von 3(m·r̂)r̂ − m, zum Sender hin
gedreht). Die Distanz rechnet das Gerät aus der Feldstärke; in der Ferne
liest es je nach Lage bis gut ein Zehntel mehr oder weniger, nah (unter 3 m
waagrecht, `NAH`) misst es den wahren Abstand: **Direkt darüber zeigt es die
Tiefe – weniger nie.** Weiter als 40 m (`REICHWEITE`) zeigt es nichts («kein
Signal»): Dann geht man den Kegel ab, bis es anschlägt. Unter 3 m (`FEIN`)
verschwindet der Pfeil, ein Kreuz erscheint, und es bleibt die Zahl – **die
Feinsuche**: Wo sie am kleinsten ist, liegt er darunter. Dort **sondiert**
man: Die Sonde sticht 0,46 s; trifft sie bis 0,6 m neben dem Sender
(`TREFFER`), wird **gegraben**, sonst bleibt ein Loch im Schnee, und man
sticht daneben noch einmal. Gegraben wird, **solange der Knopf gehalten
wird** – losgelassen ruht die Schaufel –, 0,53 s plus 1,39 s je Meter Tiefe
(0,8 m: 1,65 s; 1,8 m: 3,0 s). Wer einen ausgräbt, bekommt **die Sekunden,
die seine Überlebensuhr noch zeigt, als Punkte**. Sind alle einer Lawine
draussen, kommt die nächste; läuft die Uhr ab, ist die Runde vorbei. Bei
mehreren zeigt das Gerät den stärksten und hält ihn, bis er draussen ist
(darunter «2 Signale»); ausgegrabene markiert es von selbst.

**Steuerung.** Am Handy führt der Finger den Retter **wie ein Touchpad**:
Er kann irgendwo liegen (meist unten im Bild), Aufsetzen packt den Retter,
wo er steht, und seine Bewegung zieht ihn eins zu eins mit (`TOUCHPAD` 1, in
Metern des Bildes), so schnell, wie er im Schnee rennen kann – was der
Finger schneller zieht, verfällt jenseits von 1,2 m (`VORSPRUNG`), und
losgelassen bleibt er stehen. Der grosse runde **Knopf unten rechts**
sondiert («Sondieren»), und auf einem Treffer wird er zur Schaufel («Halten:
graben»); sein Ring zeigt, wie weit gegraben ist, in der Feinsuche leuchtet
sein Rand. Am Rechner geht er **zur Maus** (wo sie im Bild ist, geht er hin
und bleibt), ein Klick sondiert, gehalten gräbt er; dazu Pfeiltasten oder
WASD, Leertaste und Enter. Damit die Maus ein Zeiger bleibt und kein
Joystick wird, folgt **die Kamera** erst, wenn er aus der Mitte des Bildes
geht (24 % der Breite, 20 % der Höhe). Zu Beginn jeder Lawine sieht man den
ganzen Kegel samt Start, dann fährt die Kamera zum Retter; nah am Sender
geht sie näher heran (statt 24 m nur noch 8,5 m auf der kurzen Bildseite),
beim Graben ganz. Ein Schild zu Beginn sagt, welche
Lawine, wie viele, wie viel Zeit – und was neu ist.

**Die Lawinen** führen eins nach dem andern ein, jedes zuerst allein: 1 nah
und flach (0,8 m, 13–16 m vom Start), 2 von unten, 3 ohne Signal am Start
(gut 46 m), 4 tief (1,8 m), 5 mit starkem Bogen (die Achse 75–90° schief,
der Pfeil zeigt am Start 65–90° neben den Verschütteten, dem Pfeil nach ist
der Weg 1,3- bis 1,4-mal so lang), 6 zwei Verschüttete, 7 **Schollen**, die
bremsen (dort geht er mit 42 % des Tempos, auf dem Kegel mit 85 %, im Pulver
6,5 m/s), 8 ein **Helfer, dessen Handy stört** (bis 9 m wackeln Zahl und
Pfeil, «Störung») – geht man zu ihm hin (1,6 m), schaltet er es aus, 9 zwei
mit Scholle, 10 drei Verschüttete. Danach würfelt der Zufall (`zufall.js` –
im Turnier für alle dieselben Lawinen, je Lawine eine Saat): grössere Kegel,
tiefer (bis 2,5 m), schiefer, öfter mehrere, Schollen und Störung. **Die
Uhr** misst die Zeit eines sauberen Laufs (dem Pfeil nach mit 85 % Tempo,
dazu je Verschüttetem 2,2 s Feinsuche, ein Stich und das Graben) und gibt
davon das 2,3fache plus 14 s – beides sinkt je Lawine (−0,09, −1,3 s) bis
zum 1,32fachen plus 1 s. Zum Beispiel: Lawine 1 31 s (sauber 7 s), 3 43 s
(15 s), 6 39 s (17 s), 8 23 s (10,5 s), 10 40 s (25 s), ab 11 gut das
Anderthalbfache. Die ersten vier Lawinen sind darum grosszügig: Nachgebildete
ungenaue Spieler (350 ms Verzug, die Hand um 0,5 m daneben, der Finger
höchstens 4 m/s) kommen alle über Lawine 4 hinaus und erreichen Lawine 5 bis
9 (im Schnitt 97 Punkte), genaue (150 ms, 0,15 m, 7 m/s) Lawine 6 bis 9
(123 Punkte). Der eingebaute Pilot kommt in vier Minuten bis Lawine 11 bis
14 (290 bis 330 Punkte); wer nichts tut, ist nach 32 s draussen.

Gerechnet wird in festen Schritten von 33 ms, in Metern, mit Grundrechenarten
und Wurzeln; der Retter steht auf einem Raster von 2 cm. Aufgezeichnet wird
je Schritt, wo er steht (`a`, `b` in 2 cm), und in `c`, ob der Knopf
gehalten ist (Bit 1), ob die Runde vorbei ist (Bit 2) und wie oft er gedrückt
wurde (ab Bit 4, die letzten sechs Bits) – nach der Spielzeit (`uhr`). Ein
angeschauter Lauf baut mit seiner Saat dieselben Lawinen, und der Retter geht
Schritt für Schritt, wo er damals ging, mit denselben Drücken; Sonde, Graben
und Uhr rechnet der Kern neu. Gegner zeigen sich nur als Punkte oben – im
Bild verrieten sie, wo die Verschütteten liegen. Nach dem Ende zeigt das
Bild, wo die übrigen lagen. Der eingebaute Pilot (`pilot`) weiss nur, was
sein Gerät zeigt: ohne Signal geht er den Kegel ab, mit Signal dem Pfeil
nach, unter 3 m sucht er im Kreuz die kleinste Zahl und sticht dort, sonst im
Kreis darum; am Handy eines Helfers geht er zuerst vorbei. Er spielt für die
Vorführung und die Prüfung. Der Boden wird in Kacheln von 512 px gemalt, je
Massstabstufe (8, 16, 32, 64 px je Meter) einmal und höchstens zwei neue je
Bild (bis dahin die gröbere Stufe), Bäume, Felsen und Hubschrauber als
vorgemalte Bilder: Das Bild bleibt auch auf älteren iPhones flüssig. Mit
`prefers-reduced-motion` fliegen weniger Teilchen, kein Pulver und kein
Glitzer, und nichts wackelt. Elf Klänge (`lawinenpieps.*`), fünf davon neu
in `klang.js`: das Piepsen des Geräts (ein runder, kurzer Sinuston, nah
höher), das Knirschen der Schritte, der Stich der Sonde, die Schaufel und ein
warmes Aufatmen, wenn einer draussen ist; dazu Wind, ein weiches Treffen,
das Klacken des Handys, das Rauschen der Störung, die Böe einer neuen Lawine
und ein sanftes Ende. Prüfung 4g70: dieselbe Saat gibt dieselben Lawinen;
das Neue kommt allein und in fester Folge (Tiefe, Bogen, Abstand); dem Pfeil
nach kommt man immer hin (höchstens 1,6-mal so weit), über ihm zeigt das
Gerät die Tiefe, nirgends weniger; die Uhr wird stetig knapper; am Start von
Lawine 3 kein Signal; das Handy stört nur nah und geht aus, wenn man zu ihm
geht; daneben gestochen bleibt ein Loch, getroffen gräbt nur der gehaltene
Knopf, so lange, wie die Tiefe verlangt, und es gibt die Sekunden der Uhr;
Scholle, Kegel und Pulver sind verschieden schnell; der Pilot kommt in vier
festen Welten über Lawine 10 hinaus, zweimal gleich; wer nichts tut, ist
nach der ersten Uhr draussen; genaue Spieler holen klar mehr als ungenaue,
und auch die ungenauen kommen über die ersten Lawinen; Maus, Tasten, Finger
(eins zu eins, zu rasch verfällt) und Knopf (drücken sticht, halten gräbt)
tun, was sie sollen; die Tafel nennt Grund, Lawine, Ausgegrabene und
Sekunden; ein eigener Lauf wird hinterlegt (Fassung `l1`) und läuft
angeschaut genau gleich.

### Dominobahn (Dezember 2026)

**Dominobahn** (`dominobahn.js`, `dominoRun`, Fassung `d2`, Einheit
«Punkte») – ein langer Holztisch am Abend, schräg von oben gesehen (2D-Canvas,
Blick aus 53°): Bretter aus Eiche, Nussbaum, Kirsche und Kiefer, darauf
Tassen mit Kaffee, Teekannen, Gläser, Teelichter mit flackernder Flamme,
Äpfel, Schalen, Bücherstapel, Stifte und Löffel, Kaffeeflecken; daneben auf
dem Boden Teppiche. Über dem Tisch hängen Lampen, alle 22 Einheiten eine: Wo
sie scheinen, ist es warm und hell, dazwischen dämmrig. Eine Murmel stösst
die Kette an. **Hinter deinem Finger kippt die Kette, und du legst die
Steine davor.** Der Stift (ein heller Ring mit einem Pfeil, wohin er
läuft) ist der Kopf der Kette. **Gesteuert wird wie im Zeitlupen-Ninja
(seit Dezember 2026, Fassung `d2`):** Ziehen gibt die Richtung – es zählt
die letzte Zugrichtung ab 8 Bildpunkten (`ZUG_SCHRITT`), nicht, wo der Finger
liegt –, und solange er liegt, läuft der Stift von selbst weiter, ohne
Nachgreifen. Wo der Finger liegt, zeigt ein leiser Ring mit Pfeil die
Richtung. Loslassen hält den Stift an, die Front nicht. Am Rechner zieht die
Maus mit gedrückter Taste, oder es gelten die Pfeiltasten und WASD. Die
Richtung wird in `kern.lenken` zu einem Ziel für den Stift (alle drei
Schritte): Er läuft auf einem Strahl vom letzten Stein aus, mit 9 Einheiten
je Sekunde (`V_STIFT0`) oder dem 1,35-fachen der Front (`V_STIFT_F`),
höchstens 20 (`V_STIFT_MAX`), und biegt je Stein höchstens 30°
(`DREH_COS`) – ein Zug zur Seite gibt einen Bogen, nie eine zu enge Kurve.
**Ein Zug gegen die Kette** (mehr als 125°, `ZURUECK_COS`) lässt ihn die
Kette zurücklaufen: Am Stein davor nimmt er den letzten auf (`UNDO_R`), und
so fort, solange gezogen wird und die Steine noch nicht fallen. Weiter als
bis zum oberen Rand der Sicht und zum Tischrand läuft er nicht. (Bis
Fassung `d1` führte der Finger den Stift wie ein Touchpad, eins zu eins; am
Handy musste man dauernd nachgreifen, und einen roten Stein nahm nur zurück,
wer den Stein davor traf.)

**Der Abstand wächst mit dem Tempo:** Ist der Stift einen Abstand vom
letzten Stein entfernt, steht dort der nächste – bis `V_RUHIG` (10
Einheiten je Sekunde) 0,9 (`A0`), schneller weiter, bei `V_GRENZE` (26)
1,4 (`A_MAX`); weil der Stift höchstens 20 läuft, bleibt es unter 1,25.
Wer zögert, wird eingeholt: Die Front kippt die ersten zwölf Sekunden ruhig
mit 3,6 (`V0`, `T0`), dann bis 50 s auf 12 (`V1`, `T1`) und danach jede
Sekunde 0,12 schneller (`V2`). Ein Stein ist 1,5 hoch, 0,8 breit.

**Was die Kette stoppen würde, ist vorher zu sehen:** Der nächste Stein
steht als Schatten am Stift, rot mit einem Wort, wenn er nicht hielte – zu
eng (mehr als 38° je Stein, `KNICK_COS`), auf einem Ding, im Kaffee, auf der
eigenen Kette, zu schräg über die Kante eines Läufers oder einer
Bücherstufe (mehr als 35°, `KANTE_COS`), in der Lücke oder zu weit. **Ein
solcher Stein wird nie gelegt:** Der Stift bleibt davor stehen und pulsiert
rot (`S.block`), bis eine andere Richtung frei ist; wer neu ist, liest
«Andere Richtung – oder kurz zurückziehen». Derweil kommt die Front näher –
holt sie ihn ein, nennt die Tafel, was im Weg war. **Lücken zwischen zwei
Tischen:** Wer gerade darauf zu legt, dessen
letzter Stein vor der Kante wird zum Rampenstein – dunkles Holz, doppelt so
hoch, er reicht 3,1 weit hinüber (`RAMPE_REICH`); der nächste Stein kommt
drüben hin. Über breite Lücken (3,1 bis 3,8, `BRETT0`, `BRETT1`) führt ein
schmales Brett. **Fähnchen** auf Korken (rot mit weissem Kreuz) stehen neben
der Bahn: Steht ein fallender Stein höchstens 1,5 daneben (`BONUS_R`), fällt
das Fähnchen um, +25 (`BONUS`). Es hindert nichts.

**Punkte:** jeder Stein, der fällt, einer – dazu die Fähnchen. Die Tafel am
Ende nennt, dass die Kette einholte (und was den Stift blockierte, wenn er
stand), wie viele Steine fielen, die Fähnchen und die Zeit.

**Die Welt** kommt aus der Saat (`LernappZufall.fuer("dominoRun")`, im
Turnier für alle dieselbe): ein Pfad mit Knoten, an dem die Abschnitte
liegen. Die ersten 22 Einheiten sind frei (`EINSTIEG`), dann kommt jedes
Hindernis zuerst allein, in fester Folge: Insel (Tasse oder Kanne mitten auf
der Bahn), Durchlass (Dinge quer über den Tisch, dazwischen eine Öffnung),
Fähnchen, Kaffeefleck, Läufer, Durchlass, Lücke, zwei Durchlässe,
Bücher-Treppe, Fähnchen, Brett. Danach gemischt, auch Slaloms (zwei
Durchlässe kurz hintereinander), und schwerer (`schwer`, über `RAMPE`
Einheiten): die Öffnungen enger (1,6 → 0,6, `ENGE0`, `ENGE1`) und weiter zur
Seite versetzt, die Lücken breiter (1,15 → 2,05), Läufer und Treppen
schräger, der Anlauf kürzer.

**Die Kurve:** Der Pilot kommt in jeder Welt gut zwei Minuten weit (137 s,
eingeholt, weil die Front dann schneller ist als der Stift mit höchstens
20 läuft); er hält die Richtung auf seine Bahn 1,8 Einheiten voraus und
zieht zurück, wenn der Stift 120 ms blockiert steht. Nachgebildete Spieler
lenken genauso, nur mit Verzug, Zittern in der Richtung und Zögern, bis sie
zurückziehen: genau (150 ms, 0,12, 350 ms) kommen im Median 66 s weit,
ungenau (0,6 Zittern) 38 s, spät (400 ms Verzug, 600 ms Zögern) 37 s;
die ersten 20 Sekunden übersteht jeder, das erste Brett trennt sie. Die
Nachbildung folgt der Bahn des Piloten – echte Spieler müssen die Lücken
zwischen den Dingen selbst finden.

Gerechnet wird in festen Schritten (11 ms), nur mit Grundrechenarten und
Wurzeln; der Finger zählt alle drei Schritte (33 ms). Aufgezeichnet werden,
wohin der Stift soll (Zehntel, `a` quer, `b` längs – das Ziel, das
`kern.lenken` aus der Richtung macht, nicht die Richtung selbst; `eingabe:
"ab"`), ob der Finger liegt
und dass die Kette steht (`c`: 1, plus 4), nach der Spielzeit (`uhr`):
Gegner ziehen als blasse Ringe in ihrer Farbe mit, und ein angeschauter Lauf
baut mit seiner Saat denselben Tisch und legt Stein für Stein dieselbe Kette,
mit allen Klängen. Der eingebaute Pilot (`pilot`) spielt für die Vorführung
und die Prüfung, auf Wunsch als Mensch mit Verzug und Zittern. Das Bild ist
vorgerendert: der Tisch in Kacheln (Holz, Licht der Lampen, Lücken, Läufer,
Bücher, Flecken, flache Dinge und Schatten), die hohen Dinge als Bilder je
Lichtstufe, Schein und Dampf als kleine Bilder; die Steine werden aus ihren
Flächen gerechnet – stehend, fallend, schindelartig liegend, mit Augen und
Schatten. Neun Klänge, darunter ein eigener: das trockene Klacken der Kette
(`domino`, kurzes Rauschen, ein heller Ton und etwas Körper; schneller
heisst etwas heller), dazu Legen, Zurücknehmen, der Rampenstein (Holzblock),
das Fähnchen (Marimba), der blockierte Stift (sanft abwärts, mit kurzem
Rütteln), der Stillstand und Grillen vor dem Fenster. Prüfung 4g66: Der
Pilot kommt im Spiel in drei Welten über 75 s, über Lücken und an
Fähnchen vorbei, ohne roten Stein, die Punkte stimmen, zweimal gleich;
dieselbe Saat gibt denselben Tisch, der Anfang ist frei, jedes Hindernis
kommt zuerst allein, später enger und breiter, und kein Ding steht neben
dem Tisch; die Front ist anfangs ruhig und wird stetig schneller; wer
nichts tut, ist nach drei Sekunden eingeholt; wer den Stift in jedes
Hindernis führt (zu weit, zu eng, Kette, Ding, Kaffee, Kante, neben dem
Brett in die Lücke), legt keinen roten Stein, sondern steht davor, bis die
Front ihn einholt, und die Tafel nennt, was im Weg war; eine gehaltene
Richtung lässt den Stift eine Sekunde lang mit 3,6 geradeaus laufen,
Loslassen hält ihn an, ein Zug zur Seite gibt einen Bogen von höchstens
30° je Stein, hin und her zappeln nie einen Knick; vor der Tasse bleibt er
stehen, 400 ms zurückgezogen nimmt er zwei Steine auf und legt danach
weiter; der Pilot kommt über zwei Minuten weit, genaue nachgebildete
Spieler klar weiter als ungenaue und späte, im Median 45 bis 110 s, keiner
unter 25 s; Maus, Finger und Pfeiltasten lassen den Stift laufen, Loslassen
hält ihn an, ein Zug zurück nimmt Steine auf; auf drei Formaten ist der
ganze Tisch und die ganze Sicht im Bild; ein eigener Lauf wird hinterlegt
(Fassung d2) und läuft angeschaut genau gleich, mit denselben Fähnchen und
ihrem Ton.

### Schneemann im Sommer (Dezember 2026)

**Schneemann im Sommer** (`schneemann.js`, `summerSnowman`, Fassung `s1`,
Einheit «Meter») – ein Dorfplatz im Hochsommer, von oben und ein wenig schräg
gesehen (2D-Canvas, hochkant, endlos nach oben): Kopfsteinpflaster,
Café-Terrassen auf Sandsteinplatten, ein Park mit Linden und Kiesweg, die
Promenade, der Markt, ein Velostreifen, eine Strasse mit Fussgängerstreifen,
die Liegewiese der Badi. Daneben die Dächer des Dorfs (Ziegel, Schiefer,
flach mit Kies; Kamine, Dachfenster, Sonnenzellen, jedes Haus mit Schatten),
Gärten mit Bäumen, Planschbecken und Trampolin, bei der Badi der See oder das
Becken mit Bahnen. In den Kacheln der Startseite und in den Listen heisst es kurz
«Schneemann» – der ganze Titel wäre dort abgeschnitten. Mitten drin ein
Schneemann – drei Kugeln, Kohleknöpfe,
Karotte, Zylinder, roter Schal, Zweigarme. Eine Regel: **Bleib im Schatten –
die Sonne schmilzt ihn.**

**Der Schneemann** watschelt (Schritte, Wiegen, Blick in die Richtung, in
die er geht), 21 Einheiten je Sekunde (`V0`, 4 Einheiten sind ein Meter),
geschmolzen bis 9 schneller (`V_KLEIN`). Wie viel von ihm noch da ist (`k`,
1 bis 0), sieht man: Er wird kleiner (bis auf 46 %), in der Sonne glänzt er
nass, tropft, dampft auf Asphalt, am Grill und in der Hitze, und hinter ihm
bleibt eine nasse Spur; im Schatten glitzert Reif. Ein Band oben zeigt `k`.
Bei null bleibt eine Pfütze mit Karotte, Kohle, Zweigen und Hut. **Schmelzen
je Sekunde** (Anteil der ganzen Grösse): in der Sonne am Morgen 0,12
(`SONNE0`), bis zum Mittag (110 s Spielzeit, `MITTAG`) 0,26 (`SONNE_MAX`) –
ein ganzer Schneemann hält in der Sonne erst gut 8, am Mittag knapp 4
Sekunden; auf Asphalt mal 1,7 (`ASPHALT`); im Schatten kühlt er 0,07 nach
(`KUEHL`), im Nebel des Brunnens 0,3 (`NEBEL`, 2,75 m um ihn). Am Grill
(2,25 m, `GRILL_R`) 0,4 mehr (`GRILL`), im Strahl des Rasensprengers 0,6 mehr
(`SPRENGER`) – auch im Schatten. **Die Hilfen:** ein Eiswürfel gibt 0,25
(`EIS`), der Glacestand am Tresen 0,5 (`GLACE`), je einmal.

**Die Schatten** werfen Wolken (sie ziehen), Sonnenschirme, Klappschirme (sie
flattern, klappen zu, bleiben zu und gehen wieder auf), Bäume (sie wiegen
sich), Marktstände und der Glacestand, Leute mit Sonnenschirm (sie gehen
quer), Velos und Lieferwagen (sie fahren), der Zeppelin und der Ballon (sie
ziehen langsam, mit grossem Schatten). Die Sonne steht oben rechts: Schatten
fallen nach unten und ein wenig nach links, am Morgen lang (1,3 mal die Höhe,
`LANG0`), am Mittag kurz (0,45, `LANG_MITTAG`). Gerechnet wird mit den Formen
(Kreise, Ellipsen, Kästen), gemalt mit denselben – was man sieht, gilt.

**Die Mittagshitze** steigt von unten nach: Sie beginnt 5 m unter ihm (`H0`),
steigt 3,4 Einheiten je Sekunde (`VH0`), je Sekunde 0,045 schneller, höchstens
9,5 (`VH_A`, `VH_MAX`); wer weiter als 8,5 m voraus ist (`VOR0`), treibt sie
an (0,07 je Einheit darüber, `K_VOR`), und weiter als 23 m (`VOR_MAX`) geht
er ihr nicht voraus. In ihr schmilzt er 0,8 je Sekunde (`HITZE`), auch im
Schatten. Sie liegt als flimmerndes Orange am unteren Rand, 3 m über ihm
(`UNTEN`); wer weit vorne geht, dem folgt das Bild, so dass höchstens 46 %
der Höhe unter ihm liegen (`VORN`). Die Meter: wie weit er kam.

**Die Steuerung.** Am Handy wie ein Touchpad (wie im Hütehund): Der Finger
liegt irgendwo, Aufsetzen packt den Schneemann, wo er ist, und seine Bewegung
zieht ihn eins zu eins mit (`TOUCHPAD` 1) – an der Leine: höchstens 2,5
Einheiten vor ihm (`LEINE`); was der Finger weiter zieht, verfällt. Ruht der
Finger, geht er mit der Hitze mit; Loslassen heisst stehen bleiben. Am
Rechner geht er zur Maus (ohne Taste; der erste Klick startet), oder mit den
Pfeiltasten, solange eine gedrückt ist. Kein Neigen.

**Die Kurve.** Ein Abschnitt ist 50 Einheiten (12,5 m). Die ersten 15 führen
eins nach dem andern ein, immer an derselben Stelle: Am Anfang steht er im
Schatten der Dorflinde, dann Wolken, der Brunnen (25 m), Sonnenschirme, der
erste Eiswürfel, ein Park mit Bäumen, Klappschirme, Velostreifen, die
Promenade mit Leuten, der Markt mit dem Glacestand, der Zeppelin, die Strasse
mit Lieferwagen, der Grill, der Rasensprenger, Schleierwolken (sie lösen
sich auf und ziehen sich wieder zusammen). Danach würfelt `LernappZufall`
zwei Bausteine je Abschnitt, und von 50 bis 350 m (Abschnitt 4 bis 28) wird
es schwerer: Die Schatten werden um ein Drittel kleiner und ziehen 1,9-mal so
schnell, Schleierwolken, Klappschirme und Wagen kommen öfter, die Klappschirme
klappen schneller, Grill oder Sprenger stehen in 24 bis 64 % der Abschnitte
(nie zwei in einem). Ein Brunnen steht alle sieben Abschnitte, der
Glacestand alle neun, dazwischen ab und zu ein Eiswürfel. Wer nichts tut,
ist nach knapp 7 Sekunden in der Mittagshitze geschmolzen. Ausgespielt mit
nachgebildeten Spielern, die wollen, was der Pilot will, aber verspätet,
gestreut und mit einem Finger, der nicht springt (je 7 Dörfer):
150 ms Verzug, 2 Einheiten Streuung: Mitte 96 s, 199 m; 250 ms, 4 Einheiten:
70 s, 138 m; 350 ms, 7 Einheiten: 51 s, 106 m (am kürzesten 43 s). Fast
alle schmelzen in der Sonne, wenn ein Schatten zu früh weiterzieht. Der Pilot
geht gut zweieinhalb Minuten weit. Nachgebildete Spieler sind zu gut – sie
sehen voraus, wie die Schatten ziehen –, darum ist der Anfang grosszügig
(grosse, langsame Schatten, die Dorflinde, der Brunnen früh); erwartet sind
nach zwei, drei Runden 45 bis 80 Sekunden. Die Schrauben: `SONNE0`,
`SONNE_MAX`, `MITTAG`, `VH0`, `VH_A`, `VOR0`, `K_VOR`, und in
`abschnittBauen` die Steigerung (`g`, `gr`, `tp`) und die Gefahren.

Gerechnet wird in festen Schritten von 11 ms, nur mit Grundrechenarten,
Wurzeln und einem Sinus als Polynom; der Finger zählt alle drei Schritte
(33 ms). Aufgezeichnet wird, wohin er will (`a`, `b` in halben Einheiten),
ob Finger, Maus oder Taste führen (`c` 1) und dass er geschmolzen ist (plus
4), nach der Spielzeit: Gegner gehen als blasse Schneemänner mit Namen und
Abstand in Metern mit, und ein angeschauter Lauf baut mit seiner Saat
dasselbe Dorf und geht genau gleich – mit denselben Eiswürfeln und Klängen,
und erst nach der Pfütze kommt die Tafel. Der eingebaute Pilot (`pilot`)
schaut alle 100 ms Ziele in Reichweite an (was ihn der Weg dorthin kostet,
ob er dort im Schatten bleibt, wie nah die Hitze ist) – für die Vorführung
und die Prüfung. Die Tafel zeigt «Deine Meter», darunter den Grund («In der
Sonne geschmolzen», «Die Mittagshitze hat ihn eingeholt», «Auf dem heissen
Asphalt geschmolzen», «Am Grill geschmolzen», «Vom Rasensprenger
zerflossen»), die Sekunden und die Eiswürfel und Glaces.

**Das Bild.** Der Boden ist je Abschnitt eine vorgemalte Kachel über die
ganze Breite (Pflaster, Platten, Rasen, Kies, Dächer, Gärten, Becken, Strasse
mit Randsteinen, Velostreifen, Brunnenbecken, Kreidemeter am Rand alle
25 m); Schirme, Kronen, Stände, Velos, Wagen, Zeppelin und der Schneemann
(Kugeln für Sonne und Schatten) sind vorgemalte Bilder und werden 1:1
aufgelegt. Die Schatten aller Dinge kommen je Bild in eine eigene Ebene (in
fünf Stufen weich gerandet) und werden multipliziert aufgelegt, kühl
getönt. Das Licht der Sonne (warm von oben rechts, heller zum Mittag) liegt
als CSS-Ebene darüber, nicht im Canvas. Ein Dach, das den Schneemann
verdecken würde, kommt halb durchsichtig hinter ihn. Beim ersten Öffnen
gleitet der Blick vom Platz zu ihm herab, und er winkt. Mit
`prefers-reduced-motion` gleitet nichts, es gibt weniger Tropfen und Funken,
und Wellen und Flattern ruhen. Sechzehn Klänge, leise und sommerlich, ohne
Glocken: Grillen (die Kulisse), die Badi von fern, das Plätschern am
Brunnen, das Brutzeln am Grill, das Rauschen des Sprengers, der Propeller
des Zeppelins, ein leises Zischen, solange er schmilzt (heller, je schneller),
knirschende Schritte, Tropfen, ein kühler Hauch, wenn er aus der Sonne in den
Schatten kommt, das Knacken eines Eiswürfels, ein Blubb an der Glace, der
Klappschirm, Velo und Lieferwagen im Vorbeifahren, und ein Platsch am Ende.
Neu erzeugt: `knirsch`, `eiswuerfel` und die Schleifen `a-zischen`,
`a-brutzeln`, `a-badi`.

Prüfung 4g69: Der Pilot ist in vier festen Dörfern nach einer Minute nicht
geschmolzen und mindestens 80 m weit, zweimal gleich; wer nichts tut,
schmilzt nach 4 bis 10 s in der Mittagshitze; das Dorf führt in sechs
Dörfern alles der Reihe nach ein, die Dorflinde steht am Anfang (und er in
ihrem Schatten), Brunnen und Glacestand kommen im festen Abstand, nie zwei
Gefahren in einem Abschnitt, und die Steigerung läuft von Abschnitt 4 bis
28; über 20 Dörfer sind die Schatten später kleiner und schneller, Grill und
Sprenger häufiger; die Sonne wird stärker und die Schatten kürzer, die
Mittagshitze steigt immer schneller und schneller für den, der weit vorne
geht; Sonne, Schatten, Nebel, Asphalt, Grill, Sprenger und Mittagshitze
wirken genau wie beschrieben (und geben den richtigen Grund), Eiswürfel und
Glace je einmal; genaue Spieler kommen klar weiter als ungenaue, die
mittleren in 45 bis 110 s, und auch die ungenauen nicht nur ein paar
Sekunden; die Maus führt ihn dorthin, wo sie ist, der Finger eins zu eins an
der Leine, die Pfeiltasten, solange gedrückt; die Tafel zeigt Meter, Grund
und Sekunden; ein eigener Lauf wird hinterlegt (Fassung s1) und läuft
angeschaut genau gleich, mit denselben Eiswürfeln und ihrem Klang.

### Auge des Sturms (Dezember 2026)

**Auge des Sturms** (`sturmauge.js`, `stormEye`, Fassung `e1`) – von oben
ins Auge eines Hurrikans über dem nächtlichen Meer (2D-Canvas): Rundum steht
die Wolkenwand, in ihr zucken Blitze, in der Mitte glitzert der Mond auf dem
Wasser. Eine Sturmschwalbe kreist auf einer festen Bahn um die Mitte. Eine
Regel: **Links halten fliegt gegen den Uhrzeigersinn, rechts halten mit
ihm** (am Rechner ← und → oder A und D; gedrückt wird die ganze Bildhälfte,
die zwei Knöpfe unten zeigen nur, wo); loslassen hält sie an. Aus der Wand
ziehen **Wolkenringe mit Lücken** zur Mitte zusammen; jeder Ring, durch
dessen Lücke sie kommt, zählt. Erfasst sie ein Ring, stürzt sie ins Meer.
Seitlich an eine Wand stossen ist kein Sturz – sie hält dort an (es stäubt
und flattert), nur wer beim Ankommen eines Rings unter seiner Wand ist,
stürzt.

**Die Ringe.** Jeder Ring hat sechs Sektoren, ein paar davon offen. Sie
kommen in Mustern, jedes zum ersten Mal für sich und an fester Stelle der
Kurve, danach nach Gewicht gewürfelt: das **Tor** (eine Lücke), das
**Doppel** (zwei Tore knapp hintereinander, versetzt), der **Zickzack**
(halb zu, halb offen im Wechsel), der **Kranz** (jeder zweite Sektor zu), das
**Gegenüber** (zwei Lücken einander gegenüber – man wählt), die
**Wendeltreppe** (die Lücke wandert Ring um Ring weiter), die **Schlange**
(sie springt einen Sektor hin oder her) und der **Wirbel** (violett, mit
Pfeilen: ein Ring, der sich dreht, während er herankommt, und die Schwalbe
vor seiner Wand herschiebt). Alle 20 s (`WENDE`) **kehrt der Sturm um** –
die Kamera dreht nun andersherum, in der Mitte zeigt ein Pfeil die neue
Richtung, es kracht –, und gleich danach kommt die **Böe**: eine lange
Wendeltreppe in die neue Richtung, fünf Ringe und mit jeder Wende einer mehr
(höchstens zehn), nach der ersten Wende mit doppelt breiten Lücken. Was
kommt, ist also vorhersehbar: neue Muster an festen Stellen, die Böe im
festen Takt.

**Fair.** Jeder Ring wird erst so spät gesetzt (`setze`), dass die Schwalbe
von jeder Stelle der vorigen Lücke aus rechtzeitig in eine seiner Lücken
kommt (`abstand` durch ihre Geschwindigkeit, dazu ein Rand), und er muss
lesbar bleiben: Der Weg dorthin muss in die Zeit passen, in der man ihn
sieht, abzüglich `LESE` (0,22 s). Passt ein Muster so nicht, beginnt es dort,
wo die vorige Lücke war, und passt es dann noch nicht, kommt an seiner Stelle
ein Tor (über 40 Saaten und je 130 s kommt das nie vor). Ob ein Ring trifft,
entscheidet nur seine Ankunftszeit auf der Bahn, nicht das Bild. Gerechnet
wird in festen Schritten (`TAKT`, 240 je Sekunde); die Ringe kommen aus der
Saat, dieselben Finger geben denselben Lauf. Die Kamera dreht, pulsiert und
kehrt um – das ist nur Bild, die Steuerung bleibt links/rechts.

**Die Kurve.** Die ersten vier Sekunden (`EINFLUG`) bleibt alles auf der
ersten Stufe, der erste Ring kommt nach 2,4 s mit einer breiten Lücke genau
dort, wo sie fliegt, und bis 12 s kommen nur Tore mit drei Sektoren Lücke.
Danach steigt die Stufe (`stufe`) bis zur Minute auf 1 und danach langsamer
weiter bis 1,5: Man sieht einen Ring statt 1,5 s noch 0,62 s kommen
(`SICHT_T0`, `SICHT_T1`, höchstens 0,55), die Schwalbe kreist statt 5,0 mit
6,8 rad/s (`W0`, `W1`, höchstens 7,6), die Lücken werden schmaler (drei, dann
zwei, dann meist einer) und die Ringe dichter (`randAussen`, `pause`). Doppel
kommt ab etwa 13 s, Zickzack 18 s, die erste Böe 21 s, Kranz 26 s, Gegenüber
30 s, Wendeltreppe 35 s, Schlange 40 s, Wirbel 47 s; nach 10, 20, 40 und 60 s
sind es etwa 5, 13, 40 und 76 Ringe. Ausgespielt mit nachgebildeten Spielern
(je 40 Läufe, Mitte), die einen Ring erst eine Reaktionszeit nach dem
Auftauchen sehen, eine Bewegung planen, sie ungenau halten (Fehler mit der
Dauer) und nach einer Pause nachbessern: 0,20 s Reaktion 101 s und 174
Ringe, 0,26 s 60 s und 76, 0,36 s 43 s und 44 (frühester Sturz nach 19 s).
Der Pilot (`pilot`) hält über drei Minuten durch; wer nichts tut, stürzt nach
gut 4 s am zweiten Ring, blindes Halten nach 2 bis 6 s. Die Modelle sind
gleichmässiger als ein Mensch, echte Anfänger stürzen früher. Die Schrauben:
`SICHT_T0`, `SICHT_T1`, `W0`, `W1`, `LESE`, `EINFLUG`, `VOLL`, die `ab` der
`MUSTER`, `breite`, `randAussen`, `pause`, `dicke`, `WENDE`.

**Das Bild.** Das Meer (Verlauf, Wellenkämme, Gischtstreifen), der
Mondglanz mit Glitzer in der Mitte, die Regenbänder draussen, die Wolkenwand
mit mondbeschienenen Kuppen und der Randschatten sind einmal vorgemalt und
werden je Bild nur gedreht aufgelegt. Je Bild kommen die Ringe dazu (unruhig
gebuchtet, mit Schatten, weichen Lichtkuppen und hellem Innenrand, von fern
nach nah), Blitze in der Wand (Zickzack mit Ast, ein Schein, der die nahen
Ringe aufhellt, Donner danach), Regen nur ausserhalb des Auges, die Bahn als
gestrichelter Kreis, Staubwolken an den Wänden, die Schwalbe mit
Flügelschlag, Schleppe und Schein, beim Sturz trudelnd mit Federn und einem
Platsch. Hochkant bleibt unten Platz für die Knöpfe. Wer noch keine drei
Runden gespielt hat, sieht in den ersten 16 s, welcher Knopf gerade hilft
(er leuchtet).

Aufgezeichnet werden ihr Winkel (in Tausendstelradiant, nicht auf eine Runde
gestutzt), die Richtung und ob sie an einer Wand anliegt oder gestürzt ist
(`ortC`), nach der Spielzeit (`uhr`): Gegner fliegen als blasse Schwalben
mit, und ein angeschauter Lauf baut mit seiner Saat dieselben Ringe. Neun
Klänge, alle aus vorhandenen: Sturm, Regen und Grollen als Schleifen, die mit
der Stufe lauter werden, Donner, ein Woosh je Ring, Flattern an der Wand, die
Böe bei der Wende, Brecher und Schrei beim Sturz.

Prüfung 4g71: Der Pilot fliegt in vier festen Stürmen 75 s ohne Sturz,
zweimal gleich; wer nichts tut, stürzt nach 3 bis 15 s an einem Ring; über
sechs Saaten beginnt der erste Ring dort, wo sie fliegt, bis 12 s kommen nur
Tore, die Muster der Reihe nach bis 55 s, die Böe nach jeder Wende, kein Ring
unerreichbar oder unlesbar; die Stufe, die Sichtzeit und das Tempo steigen wie
vorgesehen; ein Ring erfasst sie unter seiner Wand, lässt sie durch die
Lücke, hält sie seitlich nur an, und ein Wirbel schiebt sie; blindes Halten
kommt nicht weit; genaue Spieler kommen klar weiter als ungenaue, und auch
die ungenauen nicht nur ein paar Sekunden; Finger, Maus und Tasten tun, was
sie sollen, Anfänger sehen den Hinweis; die Tafel zeigt Ringe, Grund und
Sekunden; ein eigener Lauf wird hinterlegt (Fassung e1) und läuft angeschaut
gleich, mit denselben Ringen und Klängen.

### Hackbrett (Dezember 2026)

**Hackbrett** (`hackbrett.js`, `dulcimer`, Fassung `h1`, Einheit «Noten») –
ein altes Appenzeller Hackbrett liegt auf dem Nussbaumtisch einer Stube,
unter der Lampe, von oben gesehen und ein wenig in die Tiefe geneigt
(2D-Canvas, hoch wie quer): der Rahmen aus Nussbaum mit heller Ahorneinlage
und Rauten, der dunkle Resonanzboden mit Maserung und zwei Rosetten, die
Stege mit Beinkappen, die Anhänge- und die Stimmwirbel, daneben (quer) Noten,
Ersatzschlegel und der Stimmschlüssel. Vier Saitenchöre sind die vier
Spalten. Eine Regel: **Schlag die leuchtende Saite an – immer die unterste,
bevor sie über den Steg rutscht.**

**Die Noten.** Jede Zeile hat genau eine leuchtende Saite (beim Doppelgriff
zwei); die Zeilen rutschen dem Steg unten entgegen. Wer den Chor einer
Note anschlägt, spielt sie – egal wie früh, solange sie in Sicht ist (4,4
Zeilen, `SICHT`). Ein Tipp ins Leere (noch nichts in Sicht) tut nichts.
**Aus** ist es mit dem ersten Fehlgriff (ein Chor, auf dem die unterste
offene Note nicht liegt – auch ein zweiter Schlag auf dieselbe Saite eines
halben Doppelgriffs) und mit der ersten Note, die 0,8 Zeilen über den Steg
hinaus ist (`GNADE`). **Punkte:** jede angeschlagene Saite einen, dazu je
Zeile, die eine lange Note gehalten wird, einen. Loslassen ist kein Fehler,
es kostet nur diese Punkte; wer die nächste Note anschlägt, lässt die lange
los.

**Die Melodie.** Jeder Anschlag spielt die nächste Note eines Medleys
gemeinfreier Stücke, immer in derselben Folge: Morgenstimmung (Grieg, 1875,
24 Noten), Wiegenlied (Brahms, 1868, 27), Ode an die Freude (Beethoven,
1824, in D-Dur, 62), Menuett G-Dur (Petzold, 1725, beide Teile, 64), Für
Elise (Beethoven, 1810, 35), Eine kleine Nachtmusik (Mozart, 1787, 18), In
der Halle des Bergkönigs (Grieg, 1875, 26), Rondo alla turca (Mozart, 1783,
23) – 279 Noten, dann von vorn. Lange Noten liegen dort, wo die Melodie
einen Ton hält; der Doppelgriff spielt die Terz der Tonart darunter auf dem
linken Chor. Fängt ein Stück an, steht sein Titel mit Komponist und Jahr
auf einem Schild über dem Brett.

**Die Kurve.** Die ersten zehn Zeilen kommen ruhig und gleichmässig (1,9
Zeilen je Sekunde, `V0`, `RUHIG`), dann zieht das Tempo stetig an: je
Sekunde um 0,16 Zeilen je Sekunde (`ZUG`), höchstens 14 (`VMAX`) – nach
etwa 30 s sind es 5,7, nach 45 s 8. Alles Neue kommt an festen Stellen:
lange Noten ab der 25. Note (`LANG_AB`), Doppelgriffe ab der 57. jede achte
(`DOPPEL_AB`), ab der 161. jede vierte (`DICHT_AB`), dieselbe Saite zweimal
hintereinander erst ab der 41. (`GLEICH_AB`; nie dreimal, nie nach einer
langen Note oder einem Doppelgriff). Der Zufall (zufall.js; im Turnier für
alle derselbe) wählt nur die Chöre. Bis zur 12. Note gibt es also nichts
als einfache Noten auf wechselnden Chören.

**Die Steuerung.** Ein Finger irgendwo in der Spalte – die ganze Höhe zählt,
oben wie unten –, mehrere Finger zugleich für Doppelgriffe; gedrückt halten
für lange Noten. Am Rechner D F J K (oder 1 2 3 4). Der erste Tipp startet
nur. Der Ton kommt sofort beim Tippen, nicht erst mit dem nächsten Bild:
Ein Tipp, der sicher trifft, schlägt die Saite gleich an.

**Der Klang.** Jede Saite ist ein gezupftes Hackbrett nach Karplus-Strong,
in klang.js vorgerechnet und zwischengespeichert (`hackbrett`): drei leicht
verstimmte Saiten je Chor (die Schwebung), angeschlagen mit einem weichen
Schlegel und etwas Geräusch, mit dem Nachklingen eines Resonanzbodens; die
Tonhöhen der nächsten Noten werden schon vorher gerechnet (`stimmen`).
Gehaltene Noten klingen im Tremolo, beide Schlegel abwechselnd. Dazu ein
Fehlgriff (`hackbrett-fehl`: zwei Saiten einen Halbton auseinander, ein
Schnarren), das Ende (`whomp-weich`) und der Kachelofen (`a-knistern`). Vier
Plätze `hackbrett.*`.

**Aufzeichnung und Zuschauen** (geist.js, Fassung `h1`): je 33 ms a die
Zeile der untersten offenen Note, b ihr Stück, c die Anschläge (je Chor der
Schritt 1 bis 8, in dem er angeschlagen wurde, zur Basis 9, dazu der
Schritt des Loslassens) mal 8, dazu 4 am Ende. Die Anschläge stehen in c,
weil geist.js c nie mittelt. Beim Zuschauen rechnet der Kern mit denselben
Anschlägen alles neu – Noten, Halten, Fehler und Töne. Die Gegner sind
Lichter am Rand des Bretts, auf der Höhe, wo sie gerade spielen.

**Das Bild.** Tisch, Rahmen, Resonanzboden, Stege, Saiten und Lampenlicht
sind vorgemalt und werden 1:1 kopiert; die Noten sind vorgemalte Kapseln aus
Licht (gold, beim Fehler rot), in drei Stücken gestreckt. Was sich bewegt:
die Schlegel (sie fliegen zur nächsten Note und schlagen an, mit Schatten),
die angeschlagenen Saiten (sie schwingen), Funken, Staub im Lampenlicht und
beim Verpassen die Bahn, die ein Stück zurückrollt.

**Prüfung 4g72:** Der Pilot spielt in vier festen Läufen anderthalb Minuten
lang jede Note und hält jede lange, zweimal gleich; wer nichts tut, verpasst
die erste Note nach knapp zwei Sekunden; das Medley, die Chöre, die langen
Noten und die Doppelgriffe stehen, wo sie sollen, und das Tempo bleibt erst
ruhig und zieht dann an; Anschlag, Fehlgriff, Tipp ins Leere, Verpassen,
Doppelgriff und lange Note wirken wie vorgesehen; blindes Tippen kommt nicht
weit; flinke Spieler kommen klar weiter als langsame, ohne dass diese in den
ersten Sekunden scheitern – und auch die flinken nicht über Minuten; die
Taste startet, dann trifft sie, und der Ton kommt noch vor dem nächsten
Bild; ein Klick oben in der Spalte meint ihren Chor; zwei Finger spielen
den Doppelgriff, die gehaltene Taste die lange Note; die Tafel nennt Noten,
Grund, Stück und Sekunden; ein eigener Lauf wird hinterlegt und läuft
angeschaut genau gleich – dieselben Anschläge, dieselben gehaltenen Zeilen,
derselbe Fehlgriff, mit Saiten und Fehlgriff im Ton.

### Abseilen (Dezember 2026)

**Abseilen** (`abseilen.js`, `ropeTeam`, Fassung `t3`, Einheit «Punkte»; bis
zum 16. Dezember 2026 hiess es «Seilschaft» unter `/seilschaft` und ging
hinauf – `netlify.toml` leitet die alte Adresse weiter, die Bestenliste ist
dieselbe; Läufe der Fassungen `t1` und `t2`, noch ohne Pendel- und
Doppelhaken, lassen sich nicht mehr anschauen) – ein
Granitpfeiler im ersten Morgenlicht (2D-Canvas, von vorn, endlos nach
unten): oben der verschneite Gipfel mit dem Gipfelkreuz (Lärchenbalken,
in der Mitte ein Strahlenkranz aus Messing, der in der Sonne blinkt), tief
unten das Wolkenmeer, am Horizont zwei Bergketten im Alpenglühen; je tiefer
die Seilschaft kommt, desto höher steigt die Sonne, die Sterne verblassen,
die fernen Gipfel ragen höher, und das Wolkenmeer kommt herauf.
Zwei Bergsteiger (rote und türkise Jacke, von hinten gesehen) am gelben Seil:
**Einer hängt am Haken, der andere kreist am Seil gleichmässig um ihn
herum.** Eine Regel: **Tippen, wenn der Schwingende am leuchtenden Haken
ist** – dann klinkt er ein, der andere löst sich und schwingt weiter (der
Drehsinn bleibt). Wer daneben tippt, stürzt. Gezählt werden die Meter, die
der tiefste Anker unter dem ersten Haken liegt, dazu 10 je gepflücktem
Edelweiss. Am Anfang steht die Rote oben am Gipfelkreuz, der Türkise hängt
eine Seillänge darunter am ersten Haken. Tippen irgendwo aufs
Bild, am Rechner Leertaste, Enter oder eine Pfeiltaste; der erste Tipp
startet.

**Was man sieht.** Der nächste Haken liegt immer eine Seillänge (4,5 m) vom
Anker, mindestens 20° unter der Waagrechten; die Bahn ist als feine Punktlinie gezeichnet, und ein goldener Bogen
zeigt die Greifweite um den Haken. Ein Haken hält nur eine Weile: Ein Ring
um den Anker läuft ab (weiss, orange, rot, zuletzt blinkend), der Haken
wackelt, Steinchen rieseln, es bröckelt hörbar – dann bricht er aus. Am
ersten Haken sind das gut zwei Umläufe (`EXTRA0` 1,8 Runden über den ersten
Durchgang hinaus), am zehnten noch 1,2, zuletzt 0,35. Wer noch keine drei Runden
gespielt hat, sieht an den ersten drei Haken einen Ring aufgehen, solange
die Seilschaft in der Greifweite ist.

**Was dazukommt – im festen Takt, nie überraschend.** Die ersten vier Haken
(`SANFT`) liegen fast gerade hinunter, ohne Besonderes. Dann kommt fast mit
jedem Haken etwas Neues dazu, und ab dem 9. geht es jeden achten Haken
reihum (`ALLE`):

- **Felsnase** ab dem 5. Anker, mit der Zeit öfter: Fels ragt knapp hinter
  dem Haken in die Bahn. Wer zu spät ist, schlägt an – sie kürzt die
  Greifweite hinten auf 45 % (`FELS_SPAET`) und nimmt die zweite Runde. Sie
  steht nie auf einem Weg vor dem Haken (`gueltig`) und nie vor einem Pendel-
  oder Doppelhaken.
- **Edelweiss** an jedem achten Anker ab dem 6. (6, 14, 22 …): Es blüht auf
  der Bahn hinter dem Haken, und dieser Anker hält eine Runde länger. Wer eine
  Runde mehr schwingt, pflückt es (+10) – das Einzige, was man wählen kann:
  sicher weiter oder eine Runde riskieren. Es zählt nur, wenn man es holt.
- **Rost** ab dem 7. Haken, später häufiger (nie zwei hintereinander, nie vor
  einem Pendel- oder Doppelhaken): Ein rostiger Haken lässt sich nur mit 65 %
  der Greifweite treffen (`ROST_FENSTER`), und als Anker bröckelt er sofort –
  der nächste Haken liegt dafür nah (höchstens eine halbe Runde) und nah der
  Mitte der Wand.
- **Pendelhaken** ab dem 9. jeder achte (9, 17, 25 …): Der Karabiner hängt
  an einer 2,6 m langen violetten Bandschlinge (`PENDEL_L`) senkrecht unter
  ihrem Bohrhaken und schwingt hin und her – ein Hin und Her dauert 2 bis
  2,6 s (`PENDEL_P`), eine feine Bogenlinie zeigt seinen Weg. Er hängt fast
  senkrecht unter dem Anker, wo die Bahn waagrecht läuft, und schwingt so
  weit aus, dass er vom Anker aus gesehen nach beiden Seiten 1,35
  Greifweiten neben seiner Ruhe hängt (`PENDEL_AUS`): Wer im alten Takt
  tippt, dort, wo er ruht, greift ins Leere. Wann er erreicht ist, verschiebt
  sich je nach Lage der Schlinge um gut eine Greifweite (± 0,13 s), und die
  Greifweite dauert 0,7- bis 1,7-mal so lang wie an einem festen Haken – je
  nachdem, ob der Haken gegen den Schwingenden oder mit ihm schwingt. Der
  goldene Bogen der Greifweite wandert mit. Geschwungen wird nach der Uhr
  des Laufs (`hakenOrt`): Dieselbe Wand schwingt bei jedem Lauf gleich, und
  beim Zuschauen auch. Eingeklinkt, schwingt die Schlinge mit dem Kletterer
  gedämpft in die Ruhe zurück (`ankerBild`) – gerechnet wird ab da mit der
  Ruhe.
- **Umlenkhaken** ab dem 10. jeder achte (10, 18, 26 …), mit Pfeil: Wer dort
  einklinkt, schwingt danach andersherum.
- **Doppelhaken** ab dem 11. jeder achte (11 und 12, 19 und 20 …): zwei
  rot umrandete Haken, verbunden mit einer roten Schlinge, deren Pfeile die
  Reihenfolge zeigen. Der erste liegt 20° bis 40° unter der Waagrechten auf
  der Seite, wo der Schwingende wieder steigt; eingeklinkt, fällt der andere
  von knapp über der Waagrechten und ist nach 0,32 bis 0,42 s
  (`DOPPEL_ZEIT`, mindestens 0,12 Runden) am zweiten – also zweimal schnell
  hintereinander tippen.

Steinschlag gibt es nicht: Er wäre nicht vorherzusehen.

**Die Kurve.** Sie zieht früh an: Ein Umlauf dauert am Anfang 2,8 s (`U0`),
beim 10. Haken 2,26 s, beim 30. 1,73, zuletzt 1,42 (`UMIN`, `U_K` 20). Die
Greifweite ist am Anfang ±215 ms (`F0`), beim 5. Haken ±135, beim 10. ±115,
beim 30. ±97, zuletzt ±96 (`FMIN`, `F_K` 5,5) – die ersten Haken sind
gemütlich, die Greifweite wird aber bald eng; dafür bleibt sie zuletzt etwas
weiter als früher, weil Pendel, Doppel, Rost und Fels die Arbeit tun. Ein
Anker hält beim 10. Haken noch 1,2 Runden über den ersten Durchgang hinaus,
beim 30. 0,6 (`EXTRA_K` 18). Der Weg um den Anker bis zum nächsten Haken ist
am Anfang immer etwa eine halbe Runde und wird bald unregelmässig – mal ein
knappes Fünftel, mal fast eine ganze (`bogen`). Ausgespielt mit
nachgebildeten Spielern (je 2000 Läufe, Mitte; gestreute Hand, auf kurzen
Wegen ungenauer, am Pendelhaken 1,3-mal so ungenau, ab und zu ein
Aussetzer; in Klammern bis Fassung `t2`): Streuung 75 ms 7 Haken, 38 Punkte,
12 s (21 s); 55 ms 11 Haken, 55 Punkte, 17 s (35 s); 38 ms 24 Haken, 116
Punkte, 32 s (56 s); 27 ms 51 Haken, 249 Punkte, 59 s (82 s). Gestürzt wird
meist an der Felsnase, am Rost, am Pendelhaken und am zweiten Haken eines
Doppels. Der Pilot seilt sich in 40 von 40 Wänden vier Minuten ohne Sturz ab
(rund 270 Haken, 1400 Punkte); blindes Tippen kommt nicht über den ersten
Haken. Die Schrauben: `U0`, `UMIN`, `U_K`, `F0`, `FMIN`, `F_K`, `EXTRA0`,
`EXTRAMIN`, `EXTRA_K`, `bogen`, `felsOft`, `rostOft`, `PENDEL_AUS`,
`PENDEL_P`, `DOPPEL_ZEIT`.

**Fair.** Die Wand kommt aus dem Zufall (im Turnier für alle dieselbe) und
hält ihre Regeln (`gueltig`): jeder Haken eine Seillänge unter dem Anker,
erreichbar, bevor der Anker bricht – beim Pendelhaken in jeder Lage der
Schlinge, wann immer am Anker davor eingeklinkt wird (`bisHaken` sucht den
Zeitpunkt, `pendelSpaetestens` den spätesten) –, und keine Felsnase auf
einer Bahn vor einem Haken. Findet sich kein Ort, der alle Wünsche erfüllt,
geht der Haken lieber vom Wunschbogen ab als vom Fels. Über eine Felsnase wird erst entschieden, wenn alle Haken
stehen, deren Bahnen sie kreuzen könnte (`FELS_NACH`). Gerechnet wird in
festen Schritten (`TAKT`, 240 je Sekunde); ein Tipp gilt zu seiner Zeit,
nicht erst im nächsten Bild.

**Das Bild.** Himmel (24 Stufen nach der Höhe, mit Sonnenscheibe,
Lichtstrahlen und Sternen), die zwei Bergketten, das Wolkenmeer und die
Glanzlichter sind vorgemalt und werden nur aufgelegt; die Wand wird in
Stücken zu zehn Metern vorgemalt (Granitplatten mit Licht- und
Schattenkanten, Risse, Bänder mit Schnee, Flechten, Körnung, oben die
Gipfelkuppe mit Schneehaube und Wächte) und mit der Kamera geschoben;
solange der erste Haken der Anker ist, bleiben Gipfel und Kreuz im Bild. Je Bild kommen die Haken, die Bahn,
das Edelweiss mit Schimmer, die Felsnasen, die Pendelschlingen mit
Bohrhaken, Karabiner, Bogenlinie und einem Schleier, wenn er schnell
schwingt, die rote Schlinge eines Doppels, die zwei Kletterer (Helm,
Rucksack mit Seilring, Gurt mit Karabinern, der Arm greift nach dem Haken),
das Seil, Kreide- und Felsstaub, Funken beim Einklinken, Blütenblätter,
Wolkenfetzen vor der Wand und Dohlen dazu. Beim Sturz fliegt der Schwingende
in seiner Richtung weiter, der andere fällt vom Haken, das Seil spannt sich.
Hochkant und quer passt die Kamera den Massstab an, damit die Seilschaft
gross bleibt.

Aufgezeichnet werden der Winkel des Schwingenden (ohne Sprung beim
Einklinken), die Höhe des Ankers sowie Lage, Grund, Anker und Ort quer
(`ort`), nach der Spielzeit: Gegner seilen sich als Seilschaft aus Licht mit ab,
und ein angeschauter Lauf baut mit seiner Saat dieselbe Wand. Der eingebaute
Pilot (`pilot`) spielt für die Vorführung und die Prüfung. Zwölf Klänge, alle
aus vorhandenen (Wind und Bröckeln als Schleifen, Einklinken, Schwung,
Umlenkung, Edelweiss, Ausbruch, Fels, Fehlgriff, Fall, Dohle).

Prüfung 4g73: Das Startbild zeigt die Regel; der Pilot seilt sich in vier
festen Wänden eine Minute ohne Sturz ab und zählt richtig, zweimal gleich; wer
nichts tut, hängt gut zwei Umläufe am ersten Haken, dann bricht er aus; die
Wand führt in sechs Wänden hinunter, Felsnasen (ab 5), Edelweiss (6), Rost
(7), Pendel (9), Umlenkung (10) und Doppel (11 und 12) kommen der Reihe nach
und im festen Takt, nie Rost oder Fels vor einem Pendel- oder Doppelhaken,
der Pendelhaken hängt unter dem Anker und schwingt, die zwei Haken eines
Doppels liegen 0,3 bis 0,45 s auseinander, und sie hält ihre Regeln;
Umlauf, Greifweite und Haltezeit sind schon beim 10. Haken deutlich kürzer,
die Wege weiter; zu früh und zu spät ist ein Sturz, knapp in der
Greifweite nicht, die zweite Runde geht, die Felsnase nimmt die späte
Greifweite und die zweite Runde, das Edelweiss zählt 10, die Umlenkung dreht
den Schwung, Rost verkürzt Greifweite und Haltezeit; am Pendelhaken greift
ins Leere, wer dort tippt, wo er ruht, während er weit draussen hängt, am
Haken selbst – um mehr als eine halbe Greifweite verschoben – klinkt er
ein, und die Greifweite dauert je nach Lage der Schlinge kürzer oder länger;
am Doppel klinkt ein zweiter Tipp kurz nach dem ersten ein, ein zu später
greift daneben; blindes Tippen kommt nicht weit; genaue Spieler kommen klar
weiter als ungenaue, die nach 8 bis 16 s, aber selten in den ersten
Sekunden scheitern; Finger und Tasten tun, was sie sollen, die Tafel zeigt
Punkte, Grund und Höhe; ein eigener Lauf wird hinterlegt (Fassung t3) und
sieht angeschaut gleich aus, mit jedem Einklinken, dem Edelweiss und dem
Sturz.

### Flohzirkus (Dezember 2026)

**Flohzirkus** (`flohzirkus.js`, `fleaCircus`, Fassung `f1`, Einheit
«Punkte») – ein alter Flohzirkus unter der Lupe, nachts im Zelt (2D-Canvas,
hochkant, endlos nach oben). Das Feld ist 30 cm breit (`W`), zwischen zwei
Messingmasten mit Zentimeterteilung; das Bild steigt von der Manege
(Sägemehl, Podest, Rampenlicht, roter Samtvorhang mit Fransen, kreuzende
Scheinwerfer) über die Zeltbahnen mit Lichterketten (ab 330 cm) und
Wimpeln, das Netz und die Trapeze bis unter die Kuppel mit ihrem
Messingring – und darüber der Nachthimmel mit Sternen und Mond. Eine Regel:
**Zieh einen Strich unter den Floh – der Faden federt ihn hoch.**

**Der Faden.** Ein Strich (Finger oder Maus, vom Aufsetzen bis zum
Loslassen) spannt einen Seidenfaden, höchstens 15 cm lang (`L0`), zwischen
120 und 1300 cm Höhe kürzer bis 7,5 cm (`L1`, `L_AB`, `L_BIS`); was der Strich
länger ist, wird abgeschnitten. Erst ab 2,2 cm (`L_MIN`) ersetzt er den alten
Faden – es gibt immer nur einen. Ein Faden fängt nur von oben: Der Floh fliegt
von unten durch ihn hindurch und federt erst, wenn er auf ihn fällt –
senkrecht zum Faden weg, immer gleich stark (58 cm/s, `V`; flach gespannt
knapp 16 cm hoch). Flach geht es gerade hinauf, schräg zur Seite. Danach ist
der Faden verbraucht. Die Wände der Masten werfen ihn zurück (0,6, `WAND`).
Solange ein Faden gespannt ist, zeigen blasse Punkte, wohin er fliegen wird.

**Das Bild** wartet, bis der erste Faden hält, höchstens 5 s (`WARTE`) – so
lange hüpft der Floh auf seinem Podest, und das Podest federt ihn, bis das
Bild darüber hinweg ist. Dann steigt es, 3,5 cm/s (`U0`) und bis 1500 cm
Höhe immer schneller bis 20 cm/s (`U1`, `U_AB`, `U_BIS`), darüber je 100 cm
um 0,8 cm/s mehr (`U_NACH`); fliegt der Floh mehr als 30 cm über den unteren
Rand (`FOLGE`), folgt es ihm. Fällt er unten aus dem Bild, ist die Runde
vorbei. Ein Strich gilt so, wie er auf dem Glas gezogen wurde: Alle seine
Punkte rechnen mit der Höhe des Bilds beim Aufsetzen – ein Finger, der liegen
bleibt, während das Bild steigt, kippt den Faden nicht.

**Was ihm schadet:** Messer (von der Seite herein, später länger, zu zweit
übereinander oder als Gasse von beiden Seiten), Kerzen auf einem
Messingleuchter (Stange, Kerze und Flamme), Fackeln am Mast, Jonglierkeulen
(sie fliegen im Bogen über den Abschnitt und unten zurück), die drehende
Messerscheibe, der untere Bildrand und das Sägemehl. **Die Feuerreifen**: Wer
mitten hindurch hinaufspringt, bekommt 30 Punkte (`BONUS`, je Reifen einmal);
die beiden Enden des Rands sind tödlich. Die Punkte: die Höhe in Zentimetern
plus 30 je Feuerreifen. Den Faden fängt der Floh 1 cm über ihm (`R`),
getroffen wird er im Umkreis von 0,75 cm (`RH`) – etwas knapper, als er
gemalt ist.

**Die Kurve.** Die ersten 70 cm sind frei (`FREI`), dann ist ein Abschnitt
30 cm hoch (`HS`). Die ersten fünfzehn führen eins nach dem andern ein, immer
an derselben Stelle: ein Messer, Luft, der erste Feuerreifen (weit, mitten
über der Manege: wer flach spannt, springt gerade hindurch), eine Kerze, ein
Messer, eine Fackel, zwei Messer, der zweite Reifen, ein Leuchter mit zwei
Kerzen, die Keulen, eine Gasse, … die Messerscheibe (Abschnitt 14). Jeder
fünfte Abschnitt trägt einen Feuerreifen (`RING_ALLE`, ab Abschnitt 2), ab
dem vierten wandert er hin und her. Danach würfelt `LernappZufall`, und bis
Abschnitt 45 (`D_BIS`, gut 14 m) wird es schwerer: längere Messer, engere
Reifen (Öffnung 15 → 9 cm), die weiter und schneller wandern, schnellere
Keulen (drei statt zwei) und Scheiben (vier Klingen), weniger leere
Abschnitte, und ab Abschnitt 20 kommen zwei Dinge in einen. Wer nichts tut,
fällt nach knapp 9 Sekunden aus dem Bild. Ausgespielt mit nachgebildeten
Spielern, die wollen, was der Pilot will, aber verspätet, gestreut und schief
(je 30 bis 40 Zelte): 150 ms Verzug, 0,5 cm Streuung, 5° schief: Mitte
43 s, gut 1000 Punkte; 280 ms, 1 cm, 9°: 44 s, 830; 450 ms, 1,6 cm, 14°:
20 s, 400 (ein Zehntel unter 12 s). Der Pilot ohne Fehler kommt knapp eine
Minute weit, 1400 bis 1500 Punkte – die Steigerung des Bilds holt jeden ein.
Nachgebildete Spieler sind zu gut, darum ist der Anfang grosszügig (der erste
Reifen weit und in der Mitte, die ersten Leuchter schmal, das Bild langsam).
Die Schrauben: `V`, `G`, `L0`, `L1`, `U0`, `U1`, `U_BIS`, `U_NACH`, und in
`abschnittBauen` die Steigerung (`d`) und die Arten.

Gerechnet wird in festen Schritten von 11 ms, nur mit Grundrechenarten,
Wurzeln und einem Sinus als Polynom; der Finger zählt alle drei Schritte
(33 ms). Aufgezeichnet wird, wo der Floh ist (`a`, `b` in halben cm) und der
Finger (`c`: 2 · (Ort in Fünftelzentimetern) + liegt; 2 heisst «vorbei»),
nach der Spielzeit: Gegner fliegen als blasse Flöhe mit Namen mit, und ein
angeschauter Lauf baut mit seiner Saat dasselbe Zelt, spannt dieselben Fäden
und springt genau gleich – mit denselben Reifen und Klängen, und erst nach dem
Sturz kommt die Tafel. Der eingebaute Pilot (`pilot`) rechnet mit dem Kern
voraus, wo er den nächsten Faden spannt (Tiefe unter dem Floh, Neigung), und
zieht ihn wie ein Finger – für die Vorführung und die Prüfung. Die Tafel
zeigt «Deine Punkte», die Rechnung (Höhe + Feuerreifen × 30), den Grund («Aus
dem Bild gefallen», «Ins Sägemehl gefallen», «In ein Messer gesprungen», «An
einer Kerze verbrannt», «An einer Fackel verbrannt», «Von einer Keule
getroffen», «An der Messerscheibe hängen geblieben», «Am Rand des
Feuerreifens verbrannt») und die Sprünge.

**Das Bild.** Das Zelt hinten ist in Kacheln von 512 Bildpunkten vorgemalt
(Vorhang, Bahnen, Lichterketten, Wimpel, Netz, Trapeze, Kuppel, Sterne) und
zieht mit 0,3 der Geschwindigkeit (Parallaxe); Masten, Manege, Flammen,
Scheine und der Floh mit Zylinder sind vorgemalte Bilder und werden 1:1
aufgelegt. Flammen flackern und werfen Licht, Staub schwebt im Scheinwerfer,
der gespannte Faden schwingt nach, wenn er federt; beim Sturz fliegen
Sägemehl, Funken, Fasern oder der Hut, durch den Reifen Konfetti und «+30».
Der Rand der Lupe ist eine CSS-Ebene über dem Canvas. Zwölf Klänge aus dem
Vorrat: das Publikum im Zelt und das Knistern der Flammen (Schleifen, lauter
nahe am Feuer), ein Trommelwirbel zum Start, ein Klick beim Spannen, ein
Pling beim Federn (höher, je höher er ist), der Absprung vom Podest, ein Pop
an der Wand, eine kleine Fanfare im Reifen, Verpuffen, Stich, Klack und Fall.

Prüfung 4g74: Der Pilot kommt in vier festen Zelten mindestens 25 s und 700
Punkte weit, durch mindestens zwei Reifen, zweimal gleich; wer nichts tut,
hüpft auf dem Podest, das Bild wartet 5 s und er fällt nach 7,5 bis 10 s aus
dem Bild; die Welt führt in sechs Zelten alles der Reihe nach ein, die ersten
70 cm sind frei, Reifen in jedem fünften Abschnitt, der erste wandernde im
17., zwei Dinge erst ab dem 20., kein Messer sperrt das Feld; später längere
Messer, engere Reifen, schnellere Keulen und Scheiben, schnelleres Bild,
kürzere Fäden; der Faden federt senkrecht und immer gleich stark, fängt nur
von oben, hält einen Sprung, wird erst ab `L_MIN` ersetzt und auf die
erlaubte Länge gekürzt; Messer, Flamme, Reifenrand, Keule, Scheibe und der
untere Rand beenden die Runde, der Reifen gibt einmal 30; genaue Spieler
kommen klar weiter als ungenaue, die mittleren in 15 bis 80 s; Maus und
Finger spannen vom Aufsetzen bis zum Loslassen (auch ein schneller Strich
zwischen zwei Proben, auch bei steigendem Bild), ein zweiter Finger zählt
nicht; die Tafel zeigt die Rechnung, Grund und Sprünge; ein eigener Lauf wird
hinterlegt (Fassung f1) und läuft angeschaut genau gleich, mit denselben
Reifen und ihrem Klang.

### Töffli (Dezember 2026)

**Töffli** (`toeffli.js`, `mopedFlip`, Fassung `t1`, Einheit «Punkte») – eine
Passstrasse in der Abenddämmerung, von der Seite (2D-Canvas): hinten glühen
die Gipfel, davor Arvenwälder, Wiesen mit Heuschobern, Kühen und Hütten, in
deren Fenstern das Licht angeht. Mit jedem Meter wird es dunkler (Alpenglühen bei
0 m, Dämmerung bei 280 m, Nacht mit Mond und Sternen ab 700 m). Auf der
Strasse knattert ein Töffli mit Fahrer, Helm und Schal über Holzrampen,
Tobel und alle acht Abschnitte über die grosse Heuschanze. Eine Regel:
**Halten gibt Gas. In der Luft dreht Halten einen Salto rückwärts –
loslassen, und auf beiden Rädern landen.** Der Tank leert sich; jeder
gelandete Salto füllt ihn nach.

**Das Töffli.** Am Boden zieht Halten mit 8 m/s² aus dem Stand (`GAS`), bis
11,5 m/s (`VMAX0`, später 14, `VMAX1`); losgelassen rollt es aus (1,2 m/s²,
`ROLL`). Fällt die Strasse schneller weg als das Töffli fällt (Rampenkante,
Tobel), hebt es ab (Schwerkraft 14 m/s², `G`). In der Luft dreht Halten
einen Rückwärtssalto, immer gleich schnell (7,6 rad/s, später 10,5, `ROT`)
– erst nach einem kurzen Moment in der Luft (0,25 s, später 0,12,
`LUFT_ROT`), damit wer über die Kante Gas gibt, nicht schon dreht.
Loslassen hält die Drehung an; liegt das Töffli dann weniger als 0,8 rad
(später 0,3, `FOLGE`) neben der Flugbahn, legt es sich nach ihr und kurz vor
dem Boden nach dem Hang. Gelandet wird mit den Rädern, höchstens 0,62 rad
(gut 35°, `TOL`) schief; schief aufgesetzt kostet Schwung (bis 40 %,
`VERLUST`). **Schluss** ist, wenn es zu schief aufsetzt, Helm oder Brust
zuerst aufschlagen, es an eine Kante fährt, in den Tobel fällt, 1,5 s steht
(`STEHEN_S`) oder ohne Benzin 2,5 s ausrollt (`LEER_S`). **Der Tank** leert
sich je Sekunde um 5 % (`TANK_AB0`), später 9,5 % (`TANK_AB1`, höchstens
11 %); ein Salto füllt 32 % nach, ein Doppelsalto 80 %, ein dreifacher alles
(`TANK_SALTO`). **Punkte:** jeder Meter einer, dazu ein Salto 10, ein
Doppelsalto 30, ein dreifacher 60 – als «Salto +10» über dem Töffli, nur wenn
er gelandet ist.

**Die Strecke.** 24 m Strasse (`START`), dann Abschnitte: die ersten sieben
immer gleich – kleine Rampe, mittlere, kleiner Tobel, mittlere Rampe, ein
Stück Strasse, kleiner Tobel, grosse Rampe –, jeder achte die Heuschanze
(`HEU_ALLE`, immer gleich gebaut, 1,85 s Flug: Zeit für einen Doppelsalto).
Dazwischen würfelt `LernappZufall` Strasse (20 %, später 4 %, nie zweimal
hintereinander), Tobel (28 %, später 48 %) oder Rampen (klein, mittel,
gross); kleine Sprünge – Hüpfer, zu kurz für einen Salto – werden später
selten. Jede Rampe hat einen
Anlauf, einen Kicker und einen Landehang, dessen Neigung (8° bis 40°,
`HANG_MAX`) so gesucht wird, dass ein Flug mit vollem Gas so lange dauert,
wie es die Rampe verspricht (mittel 1,24 s, später 0,98; gross 1,62, später
1,3); ein Tobel ist so breit, dass er mit Schwung zu schaffen ist (60 % bis
gut 90 % der Weite bei voller Fahrt), und hinter einem mittleren Tobel ist
der Hang so gebaut, dass er so lange fliegt wie über eine mittlere Rampe.
Knapp hinter einer Kante fährt das Töffli in der Richtung weiter, aus der
es kam (`KNICK`), und hebt ab, statt die Wand hinunterzufahren. **Schwerer**
wird es ab 60 m auf
650 m (`EINSTIEG`, `RAMPE`): kürzere Anläufe (im Mittel 12,4 m früh, 10 m
spät), breitere Tobel (6 m, dann 7,7 m), kürzere Flüge, schnellere
Drehung, weniger Hilfe beim Ausrichten, ein durstigerer Motor. Ausgespielt
mit nachgebildeten Spielern, die dort loslassen, wo der Pilot loslassen
würde, aber nur in einem Fenster, das ihnen breit genug ist, gestreut und
etwas zu spät (je 7 Strecken): 30 ms Streuung, Fenster 90 ms: Mitte 91 s,
1173 m; 50 ms, 140 ms, 10 ms zu spät: 42 s, 506 m; 80 ms, 200 ms, 20 ms zu
spät: 22 s, 245 m. Wer keinen Salto wagt, stürzt am Anfang nicht, aber nach
gut 20 s (knapp 250 m) ist das Benzin alle. Der Pilot fährt ohne Ende (in
300 Strecken keiner, dem vor einer Minute das Benzin ausgeht).
Nachgebildete Spieler sehen die Fenster voraus, darum ist der Anfang
grosszügig (lange Flüge, viel Hilfe beim Ausrichten, langsame Drehung).
Die Schrauben: `ROT`, `FOLGE`, `LUFT_ROT`, `TOL`, `TANK_AB0`, `TANK_AB1`,
`TANK_SALTO`, `FLUG_MITTEL`, `FLUG_GROSS` und in `abschnitt` die Anteile.

**Bewusst anders als ein reines Physikspiel:** Die Drehung beginnt erst nach
einem Moment in der Luft, das Töffli legt sich ohne Halten nach der
Flugbahn (eine Hilfe, die mit der Strecke kleiner wird), die Landehänge
sind so gerechnet, dass die Flugzeit stimmt, und mit leerem Tank ist nach
2,5 s Schluss statt nach einer langen Talfahrt. So ist jeder Sprung lesbar
und fair, und das Können steckt im Loslassen.

**Die Steuerung.** Finger, Maus oder Stift irgendwo auf der Fläche halten;
am Rechner auch Leertaste, Enter oder Pfeil hoch. Der erste Druck startet
die Runde. Kein Neigen, kein zweiter Knopf.

Gerechnet wird in festen Schritten von 11 ms, in Metern, nur mit
Grundrechenarten und Wurzeln (Sinus und Arcustangens als Reihen); der
Finger zählt alle drei Schritte (33 ms). Aufgezeichnet wird, wo das Töffli
ist (`a`, `b` in Dezimetern), ob der Finger liegt (`c` 1), dass Schluss ist
(plus 4) und wie es geneigt ist (64stel einer Drehung mal 8), nach der
Spielzeit: Gegner fahren als blasse Töffli mit Namen mit, und ein
angeschauter Lauf baut mit seiner Saat dieselbe Strecke und fährt genau
gleich, mit denselben Saltos und Klängen; erst nach dem Sturz kommt die
Tafel. Der eingebaute Pilot (`pilot`) probiert beim Absprung aus, wie lange
er halten kann, und nimmt die meisten Saltos, deren Fenster breit genug ist
– für die Vorführung und die Prüfung. Die Tafel zeigt «Deine Punkte»,
darunter die Rechnung (Meter gefahren, Saltos, zusammen), den Grund («Zu
schief gelandet», «Kopfüber aufgeschlagen», «An der Kante hängen
geblieben», «In den Tobel gestürzt», «Stehen geblieben», «Benzin alle»),
die Sprünge und die Doppelsaltos.

**Das Bild.** Der Himmel ist eine vorgemalte Ebene (Verlauf, Glühen,
Wolkenstreifen, Mond), alle 6 m neu gemalt; Gipfel, Wald und Wiese sind
vorgemalte Kacheln in drei Tiefen, die 1:1 aufgelegt werden; Töffli und
Fahrer sind vorgemalte Bilder. Die Erde hat Schichten und Steine, ein
Tobel Felswände, Felsbänder und unten einen Bach; Holzrampen stehen auf
Stützen, die Heuschanze ist aus Ballen und trägt Fähnchen, alle 20 m steht
ein Pfosten. Bei
Nacht leuchtet der Scheinwerfer (ein vorgemalter Kegel, aufgehellt), aus dem
Auspuff kommt blauer Rauch, mit Gas mehr. Für Neue steht in den ersten
Runden unten ein kurzer Hinweis. Zwölf Klänge aus vorhandenen: der Motor
als Schleife (lauter mit Gas und Fahrt), Grillen am Abend, ein Kick beim
Start, ein Zischen beim Absprung, ein weiches Aufsetzen, das Klacken der
Holzrampe, eine Harfe beim Salto, eine kleine Fanfare beim Doppelsalto, das
Nachtanken, ein sanftes Absinken, wenn der Tank leer ist, ein Krachen beim
Sturz und ein Fall in den Tobel.

Prüfung 4g75: Vor dem Start steht die Regel in einem Satz; der Pilot kommt
in vier festen Strecken eine Minute weit (mindestens 500 m, acht Saltos und
ein Doppelsalto), zweimal gleich, und in 24 weiteren Strecken geht ihm vor
einer Minute das Benzin nicht aus; wer nichts tut, bleibt nach 1,5 s stehen;
sechs Strecken beginnen mit derselben Folge, und die Heuschanze steht
genau in jedem achten Abschnitt, nie folgen sich zwei Strassenstücke; über
20 Strecken sind die Tobel später
breiter und die Anläufe kürzer, Fahrt, Durst und Drehung steigen; Gas,
Ausrollen, das Drehen (erst nach dem Moment in der Luft) und Anhalten,
gerade, schiefe und kopfüber Landungen, Salto und Doppelsalto (Punkte und
Benzin), der Tobel und der leere Tank wirken wie beschrieben; genaue
Spieler kommen klar weiter als ungenaue, die mittleren in 25 bis 90 s, und
wer keinen Salto wagt, kommt durch den Anfang; Finger und Leertaste starten
und geben Gas; die Tafel rechnet Meter und Saltos zusammen; ein eigener
Lauf wird hinterlegt (Fassung t1) und läuft angeschaut genau gleich, mit
denselben Saltos und ihrem Klang.

### Leuchtturm (Dezember 2026)

**Leuchtturm** (`leuchtturm.js`, `lighthouse`, Fassung `l2`, Einheit
«Punkte») – ein Leuchtturm in einer Sturmnacht, aufgeschnitten und von
schräg oben gesehen (2D-Canvas). Um die Mittelsäule mit ihrer Wendeltreppe
liegen Böden aus Holz, Eisengittern und Messing, durch die Fenster zucken
Blitze, draussen schwappt die Brandung, und oben dreht das Leuchtfeuer.
Eine Flamme aus der Laterne – ein kleines Feuermonster mit grossen Augen
und Flammenschopf – hüpft im festen Takt. Eine Regel: **Ziehe
waagrecht, um den Turm zu drehen. Die Flamme fällt durch jede Luke ein
Stockwerk tiefer – eine Pfütze löscht sie, und bleibt sie zu lange oben,
geht ihr der Zug aus.**

**Die Flamme.** Sie hüpft immer gleich hoch, ein Hupf dauert 0,62 s (`HUPF_T`)
und wird mit jedem Stockwerk kürzer, bis 0,44 s nach 100 (`HUPF_T_MIN`,
`HUPF_N`). Liegt beim Aufsetzen eine Luke unter ihr, fällt sie durch; eine
Pfütze (nasse Bretter, der Regen kommt durchs Dach) löscht sie, mit 0,012
Umdrehungen Gnade am Rand (`GNADE`). **Der Zug:** Auf jedem Boden brennt sie
6,5 s (`ZUG0`), später nur noch 1,4 s (`ZUG_MIN`, `ZUG_N` 22), ab 150
Stockwerken je Stockwerk noch 0,004 s weniger bis 0,75 s (`ZUG_TIEF`,
`ZUG_SCHWUND`, `ZUG_BODEN`); jedes neue Stockwerk füllt ihn wieder. Wer drei Stockwerke am Stück fällt (`DURCH`),
glüht weiss und schlägt durch den nächsten Boden – auch durch eine Pfütze.
Weissglühend bleibt die Flamme, bis sie wieder aufsetzt (`glut`): Liegt dort
eine Pfütze, verdampft sie, und die Flamme hüpft weiter. **Punkte:** jedes
Stockwerk einer, jeder Durchschlag 5 dazu (`BONUS`), als «+5» im Bild.

**Der Turm.** Jeder Boden hat eine Luke, die ersten fünf 0,3 Umdrehungen breit,
nach 15 Stockwerken 0,22, nach 40 0,17, nach 100 0,13, zuletzt 0,1. Die
ersten sechs Böden sind trocken (`SANFT`), dann kommt eine Pfütze, ab 15 eher
zwei, ab 60 bis zu vier. Die Luke liegt weit weg von der vorigen. Im Umgang
von acht Böden (`UMGANG`) steht alles am festen Platz: ab 9 drei Gitterböden,
deren Luken fast übereinander liegen (ein Schacht – wer ihn trifft, schlägt
durch den vierten), ab 16 ein Drehboden aus Messing, der sich selbst dreht
(abwechselnd links und rechts, schneller mit der Tiefe), ab 20 eine Pfütze,
die hin und her schwappt (weiter und schneller mit der Tiefe). Fair bleibt
es so: Unter jeder Luke liegt im nächsten Boden keine Pfütze (auch nicht im
Schwappen), ein Drehboden ist trocken, und nach ihm kommt ein trockener.
`LernappZufall` würfelt Lage und Breite, je Boden aus der Saat und der
Nummer – hochkant und quer derselbe Turm.

**Nach dem Durchschlag entscheidet kein Zufall** (Fassung `l2`). Vorher war
die Landung danach Glückssache: Die Flamme fiel durch die Luke eines Bodens,
schlug durch den nächsten und landete zwei Böden tiefer – dort war es nur
unter der Luke direkt darüber trocken, nicht unter der, durch die sie fiel.
Am Kern nachgerechnet (12 Türme, je 110 Böden, 24 Stellen im Rund) endeten
so 4345 von 31 680 Durchschlägen (14 %) in einer Pfütze. Eine Regel im
Turm (auch zwei Böden tiefer trocken) hätte das behoben, aber ein Drittel
der Pfützen gekostet (ab 15 Stockwerken 0,59 statt 0,88 je Boden, ab 30
0,83 statt 1,26) – der Turm wäre spürbar leichter geworden. Die Glut lässt
den Turm, wie er ist, und man sieht sie: Solange die Flamme weiss glüht,
kann ihr keine Pfütze etwas anhaben. Der Zufall war der häufigste Grund,
dass eine Runde endete: Von je 20 nachgebildeten Läufen endeten so 17 der
genauen, 16 der mittleren und 7 der ungenauen. Ohne ihn kam der genaue
Spieler kaum noch an ein Ende – darum geht der Zug jetzt etwas schneller
zur Neige (`ZUG_MIN` 1,4 statt 1,6 s, `ZUG_N` 22 statt 36), und ab 80
Stockwerken wird er je Stockwerk um 6 ms knapper, bis 0,75 s – so dauern
gute Runden etwa so lang wie vorher, nur endet keine mehr durch Zufall. Jetzt endet eine Runde fast immer am Zug (sichtbar:
das Monster wird klein, blau und müde), selten in einer Pfütze.

Ausgespielt mit nachgebildeten Spielern (je 7 Türme): genau (dreht 1,3
Umdrehungen je s, zielt 0,02 daneben, wartet 80 ms): Mitte 145 Stockwerke
in 65 s (vorher 125 in 57 s); mittel (0,9, 0,045, 200 ms, übersieht manche
Pfütze): 61 in 47 s (vorher 45 in 35 s); ungenau (0,7, 0,06, 300 ms, wagt
keinen Schacht): 31 in 36 s, keiner vor 24 s (wie vorher).
Wer blind dreht, kommt etwa 11 Stockwerke weit. Simulierte Spieler sehen die
Böden voraus, darum ist der Anfang grosszügiger, als sie es bräuchten. Der
Pilot kommt in 24 Türmen 50 s und über 150 Stockwerke weit; bei 0,75 s Zug
endet auch sein Lauf irgendwann.

**Bewusst anders als im Auftrag:** Statt fauler oder glühender Bretter sind
es Pfützen – blaues Wasser liest sich neben warmem Holz und gelber Flamme
viel besser als rote Glut, und im Sturm zischt die Flamme darin aus. Die
«wandernde Glut» ist die schwappende Pfütze: Sie bewegt sich, aber
gleichmässig und vorhersehbar.

**Die Steuerung.** Waagrecht ziehen dreht den Turm so weit, wie der Finger
zieht (eine Umdrehung auf 2,7 Turmbreiten); am Rechner auch ←/→ oder A/D
(0,85 Umdrehungen je s). Der erste Zug startet die Runde.

Gerechnet wird in festen Schritten von 11 ms; die Hand zählt alle drei
Schritte (33 ms), in 2048steln einer Umdrehung (`TEIL`). Aufgezeichnet wird,
wie der Turm steht (`a`), wo die Flamme ist (`b`, Hundertstel Stockwerke)
und wie sie erlosch (`c`: 1 Pfütze, 2 kein Zug), nach der Spielzeit: Gegner
im selben Turm hüpfen als blasse Flammen mit Namen mit, und ein angeschauter
Lauf baut mit seiner Saat denselben Turm und spielt ihn genau nach, mit
denselben Durchschlägen und Klängen; erst nach dem Erlöschen kommt die
Tafel. Der eingebaute Pilot (`pilotZiel`) sucht beim nächsten Aufsetzen die
beste erreichbare Stellung – für die Vorführung und die Prüfung. Die Tafel
zeigt «Deine Punkte», darunter die Rechnung (Stockwerke, Durchschläge × 5,
zusammen), den Grund («In einer Pfütze erloschen», «Ohne Zug erloschen»)
und die Sekunden.

**Das Bild.** Himmel, Mauer (mit Fenstern, eine Kachel über zwei
Stockwerke), Säule, Gesims, Laterne und Glut sind vorgemalte Bilder, 1:1
aufgelegt; für Blitze gibt es helle Fassungen, die überblendet werden. Die
Böden werden von unten nach oben gezeichnet: Stirn, Bretter (Fugen, Gitter
oder Zahnkranz), Pfützen mit Glanz, dann die Säule mit den Stufen der
Wendeltreppe und dem Handlauf, dann die Flamme mit ihrem Lichtkreis.

**Das Feuermonster.** Ein glühender Tropfen mit drei flackernden
Flammenzungen als Schopf, grossen dunklen Augen mit zwei Lichtpunkten,
Bäckchen, Ärmchen und Füsschen. Der Körper ist vorgemalt, je Farbe einmal
(warm, weissglühend, blau ohne Zug, Kohle) und wird überblendet; Schopf,
Ärmchen und Gesicht sind ein paar kleine Pfade. Es blinzelt alle paar
Sekunden, schaut dorthin, woher der Turm dreht, wird beim Aufsetzen platt
und streckt sich im Flug. Das Gesicht sagt, was los ist: ein Lächeln beim
Hüpfen, «juhu» mit offenem Mund nach jedem neuen Stockwerk, grosse Augen und
ein «o» im freien Fall (die Ärmchen oben), zugekniffene Augen und ein
breites Grinsen, solange es weiss glüht, hochgezogene Brauen, ein zittriger
Mund und ein Schweisstropfen, wenn unter ihm eine Pfütze liegt (es würde
gleich darin landen), schwere Lider, wenn der Zug ausgeht, und erloschen ein
Stück Kohle mit geschlossenen Augen. Ohne Zug wird es kleiner (nur bis gut
die Hälfte) und bläulich. Die Gegner hüpfen als kleine Monster in ihrer Farbe
mit. Regen, Gischt, Funken (weiche, vorgemalte Punkte; im Fall eine Spur),
Splitter und Dampf sind wenige kleine Teilchen. Für Neue zeigt ein
Bogen auf dem obersten Boden zur Luke, unten wischt ein Finger. Zehn Klänge
aus vorhandenen: Sturm und Regen als Schleifen, ein Klacken beim Hüpfen (auf
Eisen heller), ein Wusch durch die Luke, ein Brecher beim Durchschlag, ein
Zischen in der Pfütze, ein Verpuffen ohne Zug, Donner und ein Knistern, wenn
der Zug knapp wird.

Prüfung 4g76: Vor dem Start steht die Regel in einem Satz; der Pilot kommt
in vier festen Türmen eine Minute weit (mindestens 100 Stockwerke und drei
Durchschläge), zweimal gleich, und in 24 weiteren am Kern anderthalb
Minuten; wer nichts tut, hüpft oben, bis nach 6,5 s der Zug ausgeht; zwölf
Türme haben denselben Takt der Böden, die ersten sechs sind trocken, unter
keiner Luke liegt eine Pfütze, Drehböden und die Böden danach sind trocken,
Schächte liegen übereinander; Luken, Zug, Hupf und Drehböden werden
schmaler, knapper und schneller, Pfützen mehr; Luke, Hüpfen, Pfütze und
Durchschlag wirken wie beschrieben; nach einem Durchschlag landet die Flamme
nie in einer Pfütze (am Kern in 12 Türmen an 24 Stellen je Boden: über
31 000 Durchschläge, über 4000 davon über einer Pfütze, die verdampft – mit
dem alten Kern endeten genau diese im Wasser), danach ist die Glut weg;
genaue Spieler kommen klar weiter als ungenaue, die mittleren in 20 bis 90 s, ungenaue überleben den Anfang, und
wer blind dreht, kommt nicht weit; Finger und Pfeiltasten starten und
drehen; die Tafel rechnet Stockwerke und Durchschläge zusammen; ein eigener
Lauf wird hinterlegt (Fassung l2) und läuft angeschaut genau gleich, mit
denselben Durchschlägen und ihrem Klang.

### Doppelgänger (Dezember 2026)

**Doppelgänger** (`doppelgaenger.js`, `doppelganger`, Fassung `d1`, Einheit
«Punkte») – nachts im Uhrturm, von oben (2D-Canvas): Man steht auf der
Rückseite des grossen Zifferblatts, Mondlicht fällt durchs Milchglas, die
Ziffern stehen spiegelverkehrt, die Schatten der Zeiger ziehen darüber,
ringsum Balken und Zahnräder aus Messing. Eine Regel: **Hol den Schlüssel
und geh durchs Tor, bevor die Uhr abläuft. Dann läuft die Zeit zurück – und
jedes frühere Ich geht seinen Weg noch einmal. Begegne keinem.**

**Die Schleife.** Eine Schleife dauert 7 s (`L0`), von der vierten an
knapper bis 5,2 s in der 16. (`L1`, `Q_AB`, `Q_BIS`), danach je Schleife
50 ms weniger bis 4,6 s (`L2`). Der Ring um das Zifferblatt und der Schatten
des grossen Zeigers zeigen, was bleibt; jede Sekunde tickt, die letzten drei
piepen. Rund um den Rand liegen 72 Türplätze (je 5°, `TUEREN`). Man kommt
durch die Tür herein, durch die man zuletzt hinausging (die erste: unten,
6 Uhr, `START`); das Tor ist eine Tür, die noch nie benutzt wurde, zu Beginn
70° bis 100° weiter am Rand, später bis gegenüber, und bis zur 14. Schleife
mindestens 15° von jeder benutzten (`ABSTAND`). Der Schlüssel liegt zuerst
nah (240 bis 380 Einheiten von der Tür, ohne grossen Umweg), später weiter
und mit mehr Umweg. Ohne Schlüssel bleibt das Tor zu (ein Klacken). Wer
durchs Tor geht, bekommt 10 Punkte und jede volle Sekunde, die noch auf der
Uhr stand («+14» über dem Tor); dann läuft die Zeit 0,9 s zurück (`RUECK`):
Ring und Zeiger drehen zurück, die Echos laufen ihre Wege rückwärts, und die
Figur tritt in die Tür, durch die die nächste Schleife beginnt.

**Die Echos.** Jeder Weg wird Schritt für Schritt festgehalten und endet in
der Tür des Tors. In jeder neuen Schleife geht jedes frühere Ich seinen Weg
noch einmal, alle zugleich und im selben Takt; durch sein Tor verschwindet
es. Kommen sich die Figur und ein Echo näher als 50 Einheiten (`KOLL`, auch
zwischen zwei Schritten gemessen), ist Schluss – ebenso, wenn die Uhr
abläuft. Weil das letzte Ich genau in die Tür zurückkommt, durch die man
hereinkam, kann man dort nicht stehen bleiben. Die Echos sind kalt und
durchscheinend, tragen ihre Nummer, eine feine Spur der letzten halben
Sekunde und drei Punkte, wohin sie gleich gehen (0,15, 0,3 und 0,45 s
voraus). Schwerer wird es von selbst – jede Schleife ein Echo mehr –, dazu
mit der knapperen Uhr und den weiteren Wegen (im Mittel rund 690 Einheiten
in den ersten vier Schleifen, gut 1000 ab der 15.). Wer eng und kurz läuft,
baut sich weniger Hindernisse. Ausgespielt mit nachgebildeten Spielern (je
40 Welten): mit kurzer Sicht (0,2 s), langsamem Blick (alle 165 ms) und
gestreut im Mittel 8 Schleifen in 24 s (jeder zehnte nur 4); genauer
(0,33 s, alle 100 ms) 19 Schleifen in gut einer Minute; der eingebaute
Pilot 24 Schleifen. Menschen sehen die Wege nicht so weit voraus wie diese
Spieler, darum ist der Anfang grosszügig (7 s, nahe Schlüssel, Tore nicht
gegenüber). Die Schrauben: `L0`, `L1`, `L2`, `Q_AB`, `Q_BIS`, `KOLL`, `V` und in
`neueSchleife` die Weiten.

**Die Steuerung.** Am Rechner läuft die Figur zur Maus (oder mit den
Pfeiltasten, WASD), höchstens 13 Einheiten je Schritt (394 je Sekunde, für
alle gleich, `V`). Am Handy wie beim Zeitlupen-Ninja: Der Finger kann
irgendwo liegen (auch unten am Rand – er verdeckt nichts), ein Wisch von
9 Pixeln (`ZUG_SCHRITT`) gibt die Richtung, und die Figur läuft darin
weiter, solange der Finger liegt, auch wenn er still ist – bis ein neuer
Wisch sie umlenkt; der Anker wandert dabei mit, kleine Korrekturen genügen.
Loslassen hält sie an. Ein Ring unter dem Finger mit einem Pfeil zeigt die
Richtung; mit der Maus zeigt ein feiner Ring, wohin sie will.
Der erste Tipp, Klick oder Pfeil startet die Runde. In den ersten drei
Runden zeigt in den ersten zwei Schleifen eine gestrichelte Linie zum
Schlüssel, dann zum Tor.

Gerechnet wird in ganzen Einheiten (2 cm, Halbmesser des Zifferblatts 500)
und festen Schritten von 33 ms, nur mit Grundrechenarten und Wurzeln (Sinus
als Reihe). Die Welt (Türen, Schlüssel, Zeiten) kommt nur aus der Saat
(`LernappZufall`), nie daraus, wie jemand spielt. Aufgezeichnet wird in jedem
Schritt, wo die Figur ist (`a`, `b`), und `c`: die Schleife mal 8, dazu 1 mit
Schlüssel, 2 während die Zeit zurückläuft, 4 am Schluss. Ein angeschauter
Lauf baut mit seiner Saat dieselben Türen und Schlüssel, die Figur geht
Schritt für Schritt aus der Aufzeichnung, und die Echos sind ihre eigenen
Wege von damals – deckungsgleich, mit denselben Toren und Klängen; erst nach
der Begegnung kommt die Tafel. Gegner (Platz 1, Bestmarke, im Live-Modus die
anderen) erscheinen nur als kleines Licht mit Namen, wo ihre Figur ging –
keine Figur, damit sie niemand für ein Echo hält. Der eingebaute Pilot
(`pilot`) kennt die Wege der Echos und probiert in jedem Schritt 65
Richtungen aus – für die Vorführung und die Prüfung. Die Tafel zeigt «Deine
Punkte», darunter die Rechnung (Schleifen × 10, Restzeit, zusammen), woran
es endete («Deinem 4. Ich begegnet», «Die Zeit ist abgelaufen») und die
schnellste Schleife.

**Das Bild.** Dachstuhl, Zahnräder, Mondlicht, das Milchglas mit seinen
Scheiben, Schlieren und spiegelverkehrten Ziffern und die Achse aus Messing
sind ein vorgemaltes Bild, das 1:1 aufgelegt wird; Figur, Echo, Schatten,
Schlüssel und Türen (zu mit Vorhängeschloss, offen golden, die Eingangstür
kühl, benutzte dunkel) sind vorgemalte Bilder, das Licht ein vorgemalter
Schein. Bewegt werden nur die Zeigerschatten, der Ring, die Figuren mit
ihren Spuren und ein paar Funken. Hochkant steht über dem Zifferblatt ein
Band mit Schleife, Zahl der früheren Ichs und der Zeit; quer dasselbe in
den Ecken. Zehn Klänge aus vorhandenen: Wind im Turm als Schleife, ein
fallender Ton während des Rücklaufs, ein Wusch beim Start jeder Schleife,
das Ticken, ein Piepen in den letzten drei Sekunden, ein Pling beim
Schlüssel, ein Klacken am verschlossenen Tor, eine Harfe beim Tor, ein
Widerhall bei der Begegnung und die Glocke, wenn die Zeit abläuft.

Prüfung 4g77: Vor dem Start steht die Regel in einem Satz; der Pilot kommt
in vier festen Welten über zehn Schleifen, zweimal gleich; wer nichts tut,
ist nach sieben Sekunden draussen; in zwölf Welten beginnt die erste
Schleife unten, jede weitere am letzten Tor, kein Tor kommt zweimal, die
Türen liegen getrennt, die Schlüssel auf dem Zifferblatt und zuerst nah,
und dieselbe Saat gibt dieselbe Welt; die Uhr wird von der vierten Schleife
an knapper und die Wege weiter; Gehen, das verschlossene Tor, Schlüssel,
Tor mit Restzeit, Rücklauf, der Beginn an der Tür und die Begegnung mit dem
früheren Ich (auch wer stehen bleibt) wirken wie beschrieben; ungenaue
Spieler kommen durch den Anfang, genaue klar weiter; Maus, Pfeiltaste und
Finger führen die Figur – ein Wisch gibt die Richtung, still liegen läuft
weiter, ein neuer Wisch lenkt um, Loslassen hält an; die Tafel rechnet Schleifen und
Restzeit zusammen; zwei eigene Läufe werden hinterlegt (Fassung d1) und
laufen angeschaut genau gleich – Figur und jedes Echo zu jeder Zeit am
selben Ort, mit denselben Toren und ihrem Klang.

### Spiegelkabinett (Dezember 2026)

**Spiegelkabinett** (`spiegelkabinett.js`, `mirrorCabinet`, Fassung `s1`,
Einheit «Punkte») – ein Spiegelkabinett auf dem nächtlichen Jahrmarkt, von
vorn (2D-Canvas): zwischen roten Samtvorhängen mit goldenen Fransen ein Brett
aus schwarzem Marmor in einem goldenen Rahmen voller Glühbirnen, hinten durch
den Spalt das Riesenrad und die Lichterketten des Rummels. Auf dem Brett
sieben mal sieben Felder, in fast jedem zweiten ein schräger Spiegel im
Goldrahmen. Links im Rahmen steht eine Messinglampe, und aus ihr läuft ein
Lichtstrahl, Feld für Feld, gleichmässig. Eine Regel: **Ein Tipp klappt
einen Spiegel um. Lenk den Lichtstrahl durch die Kristalle – trifft er den
Rahmen, ist es aus. Das Licht verblasst; jeder Kristall macht es wieder
hell.** Eine Denkaufgabe gegen die Uhr: Wer den Weg zwei, drei Spiegel
voraus sieht, klappt rechtzeitig.

**Der Strahl.** Er läuft mit 1,25 Feldern je Sekunde (`V0`), später 3,5
(`V1`), und biegt in der Mitte eines Feldes mit Spiegel ab: «/» schickt nach
rechts Laufendes nach oben, «\» nach unten. Ein Tipp klappt den Spiegel
darunter um (steht dort keiner, den nächsten in knapp acht Zehnteln eines
Feldes – der Finger muss nicht genau treffen); den Spiegel, durch dessen Feld der Strahl gerade
läuft, kann man nicht mehr klappen (er klemmt hörbar). Ein Kristall zählt
einen Punkt, jeder fünfte ist golden und zählt drei (`GOLD_ALLE`,
`GOLD_P`); der nächste schimmert schon, bevor er dran ist. **Das Licht**
reicht 14 s (`LICHT0`), später 7,5 s (`LICHT1`): Die Birnen im Rahmen gehen
eine nach der andern aus, und jeder Kristall macht sie alle wieder an – wer
im Kreis läuft, dem geht das Licht aus. **Schluss** ist, wenn der Strahl den
Rahmen trifft oder das Licht erlischt.

**Die Welt** kommt aus `LernappZufall` (im Turnier für alle dieselbe): welche
Felder Spiegel tragen (46 %, `DICHTE`, jede Zeile und Spalte mindestens
zwei), wie sie zu Beginn stehen, wo die Kristalle und die festen Spiegel
liegen. Sie ist gesucht: Von der Lampe aus muss der Strahl fast überall
hinkommen können (`NETZ`), der erste Kristall liegt genau einen Klapp weit
(der Spiegel vor der Lampe), und jeder weitere ist von überall, wo man den
vorigen erreichen kann, auf einem Weg zu erreichen, nach dem es weitergeht
(`LEBT`) – nicht näher als nötig und nicht weiter, als das Licht reicht
(`weite`). **Schwerer** wird es vom dritten bis zum dreissigsten Kristall
(`RAMPE_AB`, `RAMPE_BIS`): schnellerer Strahl, kürzeres Licht, weitere Wege
(im Mittel 4,4 Felder bei den ersten fünf, 7,7 vom 16. bis 30.). Nach dem
sechsten Kristall erscheint der erste feste Spiegel aus dunklem Eisen (nicht
klappbar), dann nach jedem dritten weiteren einer, höchstens neun
(`FEST_AB`, `FEST_ALLE`, `FEST_MAX`) – angekündigt, solange der Kristall
davor dran ist. Ausgespielt mit nachgebildeten Spielern, die alle `denk`
Sekunden neu hinschauen, für jeden Tipp `hand` Sekunden brauchen und sich
mit `irr` vertippen (je 30 Welten): 0,45 s, 0,26 s, 3 %: Mitte 85 s, 19
Kristalle; 0,7 s, 0,34 s, 6 %: 52 s, 11; 1,0 s, 0,42 s, 10 %: 39 s, 7. Wer
nichts tut, trifft nach gut 8 s den Rahmen. Menschen brauchen zum Verfolgen
des Strahls länger als die Nachbildung, darum ist der Anfang langsam und
der erste Kristall nur einen Tipp entfernt. Die Schrauben: `V0`, `V1`,
`LICHT0`, `LICHT1`, `LUFT0`, `LUFT1`, `RAMPE_AB`, `RAMPE_BIS`, `DICHTE`.

**Die Steuerung.** Finger, Maus oder Stift tippen auf einen Spiegel; der
erste Tipp startet die Runde. Am Rechner klappt die Leertaste den nächsten
klappbaren Spiegel vor dem Strahl, die Pfeile wählen ein Feld (goldener
Rahmen), Enter klappt es. Getippt wird, wann man will; umgeklappt wird alle
drei Schritte (33 ms) höchstens ein Spiegel, bis zu drei Tipps warten.
Quer auf dem Handy steht der Satz links und der Hinweis an Neue rechts neben
dem Brett, damit es so gross wie möglich wird.

Gerechnet wird in festen Schritten von 11 ms und in Feldern, nur mit
Grundrechenarten. Aufgezeichnet wird, wo der Strahl ist (`a`, `b` in
Zehnteln eines Feldes), und in `c`, wie viele Spiegel umgeklappt sind (mal
128), der zuletzt geklappte (Feld + 1, mal 2) und im untersten Bit, dass
Schluss ist: Gegner mit derselben Welt laufen als blasse Funken mit, und ein
angeschauter Lauf baut mit seiner Saat dasselbe Brett und lässt den Strahl
mit denselben Tipps Schritt für Schritt neu laufen, mit denselben Kristallen
und Klängen; erst nach dem Ende kommt die Tafel. Der eingebaute Pilot
(`pilot`) sucht den kürzesten Weg zum Kristall, nach dem es auch kurz zum
nächsten ist, und klappt die Spiegel darauf der Reihe nach – für die
Vorführung und die Prüfung. Die Tafel zeigt «Deine Punkte», darunter die
Rechnung (Kristalle, goldene × 3, zusammen), den Grund («Der Strahl traf
den Rahmen», «Das Licht ist erloschen»), die geklappten Spiegel und die
Zeit.

**Das Bild.** Himmel, Rummel, Vorhänge, Rahmen und Brett sind ein
vorgemaltes Bild, das 1:1 aufgelegt wird; Spiegel (klappbar und fest),
Kristalle und Birnen sind vorgemalte Bilder. Ein Spiegel dreht sich beim
Klappen sichtbar um, blitzt auf, wenn der Strahl abprallt, und wackelt, wenn
er klemmt; der Strahl ist eine leuchtende Linie mit Hof, vorn ein heller
Kopf, und ein Stück voraus zeigt eine gepunktete Spur, wohin er bis zum
übernächsten Spiegel läuft – mit einem roten Glühen, wo er sonst den Rahmen
träfe. Im Licht tanzt Staub, ein Kristall zerstiebt in
Funken mit «+1» (golden «+3»), am Rahmen sprühen Funken. Für Neue pulsiert
in den ersten Runden ein Ring um den Spiegel vor der Lampe, darunter ein
kurzer Hinweis. Elf Klänge aus vorhandenen: der Rummel und das Summen des
Lichts (lauter, je heller, höher, je schneller) als Schleifen, ein Woosh
beim Start, das Klicken eines Spiegels, ein Knirschen, wenn er klemmt, ein
Pling beim Abprallen, eine Glocke beim Kristall, eine kleine Fanfare beim
goldenen, ein Klacken beim festen Spiegel, ein Krachen am Rahmen und ein
sanftes Absinken, wenn das Licht erlischt.

Prüfung 4g78: Vor dem Start steht die Regel in einem Satz; der Pilot kommt
in vier festen Welten eine Minute weit (mindestens zehn Kristalle, zwei
goldene), zweimal gleich; wer nichts tut, ist nach wenigen Sekunden
draussen; in vier Welten liegt der erste Kristall genau einen Klapp weit,
die goldenen stehen an jeder fünften Stelle, die festen Spiegel kommen ab
dem sechsten Kristall bei jedem dritten und nie auf einen Kristall; später
läuft der Strahl schneller, das Licht hält kürzer, die Kristalle liegen
weiter weg; die Spiegel lenken richtig, der Spiegel unter dem Strahl und ein
fester klappen nicht, Rahmen, erloschenes Licht und Kristalle (Punkte,
goldene, Licht wieder voll, fester Spiegel) wirken wie beschrieben;
schnelle, genaue Spieler kommen klar weiter als langsame, die mittleren in
25 bis 120 s; Tipp, Leertaste und Pfeile + Enter starten und klappen den
richtigen Spiegel; die Tafel rechnet Kristalle und goldene zusammen; ein
eigener Lauf wird hinterlegt (Fassung s1) und läuft angeschaut zweimal
genau gleich, mit denselben Kristallen und ihrem Klang.

### Pickel (Dezember 2026)

**Pickel** (`pickel.js`, `iceAxe`, Fassung `p3`, Einheit «Meter») – eine
vereiste Felswand im Mondlicht, von der Seite (2D-Canvas): unten das Tal mit
dem Wald und den Lichtern eines Dorfs, darüber das Nebelmeer, zwei
verschneite Bergketten, oben Sterne, Mond und ein Nordlicht; je höher, desto
tiefer die Nacht. Ein Murmeltier mit rotem Helm und Stirnlampe klettert die
Wand hinauf – nur mit seinem kleinen Eispickel. Eine Regel: **Der Finger
führt den Pickel. Hakt er ins Eis, zieh dich daran hoch – schnell gewischt,
schleudert er dich hinauf. Nach oben oder weg von der Wand löst er sich.
Felswände und Glatteis halten nicht.** 60 Sekunden; es zählt die grösste
erreichte Höhe in Metern.

**Der Pickel.** Die Spitze strebt dorthin, wo der Finger sie haben will,
höchstens eine Armlänge vom Tier (2 m, `L`, mindestens 0,45 m, `LMIN`),
mit 12 m/s (`VT`). Trifft sie Eis oder einen verschneiten Absatz (Fels, der
nach oben schaut, `FELS_HALT`), hakt sie ein; an einer Felswand und an
Glatteis gleitet sie ab (Kratzen, Funken). **Eingehakt** bewegt der Finger
nicht mehr den Pickel, sondern das Tier: Ein Arm aus Feder und Dämpfer
(`KP`, `KD`, höchstens 36 m/s² Zug, `AMAX`) zieht es dorthin, wo der Pickel
zum Finger passt – wer den Pickel unter sich zieht, zieht sich hinauf, wer
ihn über sich stemmt, drückt sich hoch, nie weiter als eine Armlänge. Will
der Finger den Pickel nach oben oder aus der Wand (um 0,22 m, `LOS`), löst
er sich. **Schwung:** Wischt der Finger am eingehakten Pickel schneller als
6 m/s (`SCHWUNG_AB`, voll ab 16 m/s, `SCHWUNG_VOLL`), bremst der Dämpfer
kaum noch und der Arm zieht bis 34 m/s² kräftiger (`SCHWUNG_ZUG`); das
klingt in rund einer Sekunde ab (`SCHWUNG_HALT`). Das Tier schiesst dann
über sein Ziel hinaus (am Pickel höchstens 9,8 m/s, `VZUG`); kommt es mit
mehr als 4,5 m/s über die Armlänge (`REISS`), reisst der Pickel aus – Eis
stiebt –, das Tier fliegt weiter, und eine Viertelsekunde fasst der Pickel
nicht (`FREI`). Auf einem Absatz gestemmt, fliegt es so 5,2 m über den
Haken statt 2 m (in Fassung p2: 3,8 m). Wer ruhig zieht, bleibt am Pickel. **Wucht:** Der Schwung bleibt eine Weile im Tier –
gut eine Sekunde ganz (`WUCHT_HALT`), nach 2,3 s ist er weg (`WUCHT_BIS`),
im Stehen schneller. Reisst der Pickel in dieser Zeit ein zweites Mal aus,
wird das Tier hinaufgespickt: bis 16,5 m/s (`WUCHT_V`) statt rund 7,5, je
besser der erste Schwung war, desto mehr. So fliegt es 7 bis 10 m hoch, über
viele Stufen hinweg, und folgt dabei der Wand (`lenken`). Nach einem grossen
Wurf ist die meiste Wucht verbraucht, nach einem Absturz ganz. Angezeigt
wird das mit Absicht nirgends, weder im Startsatz noch im Bild: Man soll es
selbst herausfinden. Zu sehen und zu hören ist nur die Wirkung – ein
Schweif aus Schnee, der jauchzende Mund, ein «Hui», mehr Wind. **Klemmt die
Spitze** hinter einer Kante (unter einem Dach etwa, das Tier ist schon
darüber), rutscht sie heraus, sobald der Arm zu Ende ist (`ZERREN`) oder sie
sich ein Drittel einer Sekunde nicht rührt (`KLEMM`); bis p2 sass das Tier
dort für den Rest der Runde fest. **Das Tier** ist ein Kreis (0,3 m, `RB`) mit Schwerkraft (13 m/s²,
`G`); an steilen Wänden gleitet es, auf Böden reibt es (Glatteis fast gar
nicht), an einer Eiswand krallt es sich fest und rutscht höchstens 1,1 m/s
(`KRALLE_V`). Schlägt es mit mehr als 5,5 m/s auf (`STURZ_V`), ist es ein
Absturz – das kostet nur Zeit. Wer nichts tut, kommt nicht vom Fleck.

**Die Wand.** Eine Linie von unten nach oben, rechts davon Fels; jede Kante
ist Eis, Fels oder Glatteis. Alle zehn Meter ein Rastband mit Fähnchen
(`RAST`). Die ersten zehn Meter sind in jeder Wand gleich: griffige
Eisstufen, dazwischen zwei Felsstufen (über die Kante greifen) und eine
kurze Eiswand. Felsstufen sind höchstens so hoch, dass der Pickel von ihrem
Fuss über die Kante reicht (bis 1,95 m). Danach in fester Folge nach jedem Rastband ein Eisfall
(höher, später mit Glatteisstücken und überhängend), ein Dach (der Pickel
muss über die Kante greifen) und eine Glatteisplatte. Dazwischen würfelt
`LernappZufall` Stufen, Eiswände, Platten und Spalten; ab 8 m auf 52 m
(`EINSTIEG`, `RAMPE`) werden die Stufen höher, die Absätze schmaler, Fels
und Glatteis häufiger, die Wände höher und schiefer (im Mittel über 16
Wände: zwischen 10 und 30 m halten 90 % der Kanten, zwischen 60 und 90 m
78 %; Glatteis 2 %, dann 14 %). Unter einem Glatteisboden ist die Wand immer
Eis, und eine Glatteisplatte bleibt so klein, dass der Pickel von ihrem Fuss
über die Kante reicht – sonst gäbe es Stellen, über die kein Pickel reicht.
Ausgespielt mit nachgebildeten Spielern, die wie der Pilot zielen, aber
gestreut, später und mit langsamerem Finger, am Pickel ruhig (24 Wände,
Mitte): ohne Fehler 93 m, 5 cm Streuung, 150 ms, 10 m/s: 73 m; 10 cm,
250 ms, 7 m/s: 56 m; 25 cm, 500 ms, 4 m/s: 31 m; 35 cm, 700 ms, 3 m/s: 25 m –
fast wie in Fassung p2. Wer eingehakt schnell wischt, kommt mit 5 cm Streuung
auf 96 m, wer dabei Schwung auf Schwung holt, auf 220 m (10 cm, 200 ms:
161 m), mit vier bis acht Flügen über 5 m in jeder Runde. Simulationen waren bisher zu
optimistisch, darum ist der Einstieg so grosszügig.

**Die Steuerung.** Finger oder Stift: Wischen verschiebt den Pickel um den
Weg des Fingers (70 Bildpunkte je Meter, `TOUCH_PX`), wo auch immer er
liegt – der Finger verdeckt so nie das Tier. Maus: Der Pickel steht dort,
wo die Maus vom Tier aus steht; ein Klick startet. Keine Tastatur. Für Neue
steht in den ersten drei Runden unten, was der Finger gerade tut.

Gerechnet wird in festen Schritten von 11 ms, in Metern, nur mit
Grundrechenarten und Wurzeln; der Finger zählt alle drei Schritte (33 ms)
als Ziel des Pickels in Dreissigstelmetern (Fassung p1: Vierzigstelmeter).
Aufgezeichnet wird, wo das Tier
ist (`a`, `b` in Dezimetern), und das Ziel des Pickels (`c`, nach dem Ende
plus 16384): Gegner klettern als blasse Murmeltiere mit Namen mit, und ein
angeschauter Lauf baut mit seiner Saat dieselbe Wand und klettert Schritt
für Schritt genau gleich. Der eingebaute Pilot (`pilot`) sucht in
Reichweite den Haltepunkt am weitesten die Wand hinauf, führt die Spitze aus
der Luft hinein und zieht das Tier um die Kanten herum hinauf – am Pickel
ruhig, auf Wunsch (`schwung`) mit Schwung; steckt die Spitze hinter einer
Kante, führt er sie darum herum – für die Vorführung und die Prüfung. Die Tafel zeigt «Deine Meter», darunter die
Hiebe, die Abstürze und die Rastbänder.

**Das Bild.** Himmel, Bergketten mit Tal und Nebelmeer sind vorgemalte
Ebenen, die Wand vorgemalte Kacheln zu fünf Metern (Fels mit Schichten und
Rissen, Eis, Glatteis mit Glanz, Schnee auf allem, was nach oben schaut,
Mondlicht auf den Kanten, Eiszapfen unter Dächern); alles wird 1:1
aufgelegt. Was als Nächstes ins Bild kommt – zwei Kacheln der Wand und der
nächste Himmel –, entsteht nebenher, je Bild ein Schritt (`malSchritt`):
Hinaufgespickt fliegt das Tier in einer Drittelsekunde an einer Kachel
vorbei. Das Murmeltier ist in vier Mienen vorgemalt, Arm und Pickel
frisch; die Stirnlampe wirft einen vorgemalten Kegel. Beim Hieb splittert
Eis, auf Fels sprühen Funken, beim Landen stäubt Schnee. Eine Linie zeigt,
wie hoch es diese Runde schon war; die Uhr oben wird in den letzten zehn
Sekunden rot. Elf Klänge, zehn aus vorhandenen: der Hieb ins Eis, das Klacken
auf Fels, das Rutschen, das Lösen, Landung und Sturz im Schnee, eine Harfe
am Rastband, das Ticken der letzten fünf Sekunden, eine Glocke am Ende und
der Nachtwind als Schleife (mit der Höhe lauter, im Flug noch mehr); neu ist
`hui`, wenn es das Tier hinaufspickt.

Prüfung 4g79: Vor dem Start steht die Regel in einem Satz; der Pilot kommt
im Spiel in drei Wänden über 70 m, zweimal gleich, und die Runde dauert
genau 60 s; wer nichts tut, kommt nicht hoch; der Einstieg ist in 16 Wänden
gleich und ohne Glatteis, die Rastbänder stehen alle zehn Meter, die Dächer
bei 20, 50 und 80 m, und weiter oben hält weniger; Eis und verschneiter
Fels halten den Pickel, Felswand und Glatteis nicht; eingehakt zieht der
Finger das Tier hinauf, nie weiter als eine Armlänge, nach oben löst er
sich; der Pickel hakt aus 1,85 m in eine Eiswand; schnell gewischt, reisst
er aus und das Tier fliegt mehr als 1,2 m über die Armlänge, ruhig gezogen,
bleibt es am Pickel; gleich nochmals ausgerissen, fliegt es mindestens 5 m
hoch und anderthalbmal so schnell wie beim ersten Mal, nach drei Sekunden
nicht mehr; unter einem Dach eingeklemmt, kommt die Spitze von selbst
heraus; die Krallen bremsen an Eis, nicht an Fels, ein tiefer Fall ist ein
Absturz, ein kleiner nicht; der Pilot bleibt in 16 Wänden nirgends hängen,
genaue Spieler kommen klar höher als ungenaue und auch die ungenauesten
über 18 m, wer Schwung holt, kommt klar höher als wer ruhig zieht, und wer
Schwung auf Schwung holt, fast doppelt so hoch; Finger und Maus führen den Pickel wie beschrieben, und
mit echten Maus- und Fingerbewegungen klettert das Tier in 20 s fast so
hoch wie mit dem Pilot direkt; die Tafel zeigt Meter, Hiebe und
Rastbänder; ein eigener Lauf wird hinterlegt (Fassung p3) und läuft
angeschaut genau gleich, mit denselben Hieben und Rastbändern und ihrem
Klang.

### Fluglotse (Dezember 2026)

**Fluglotse** (`fluglotse.js`, `airTraffic`, Fassung `f1`, Einheit
«Landungen») – ein Flugplatz in einem Alpental in der Abenddämmerung, von
oben (2D-Canvas): ringsum Berge mit Schnee und Alpenglühen, ein Fluss, Wald,
ein Dorf mit Kirche und warmen Lichtern, ein Bergsee mit Steg, ein
Helikopterlandeplatz und die Piste mit Anflugbefeuerung, Tower und Hangar.
Flugzeuge kommen in festem, angesagtem Takt und fliegen geradeaus. Eine
Regel: **Zieh eine Linie vom Flugzeug auf seinen Platz – es fliegt sie ab.
Orange auf die Piste in Pfeilrichtung, Grün aufs H, Blau auf den See. Kommen
sich zwei zu nahe, ist die Runde vorbei.** Es zählen die Landungen.

**Die Welt** ist 100 × 140 Einheiten gross, Norden oben; im Querformat
liegt sie gedreht (Norden links), es ist dieselbe Welt. Vier Arten: das
Flugzeug (orange, 5,2 Einheiten je Sekunde, Radius 2,3), der Jet (rot-orange,
7,4, Radius 2,9), der Helikopter (grün, 4,3, Radius 2,1)
und das Wasserflugzeug (blau, 4,8, Radius 2,3). Flugzeug und Jet landen nur
auf der Piste, und nur in Pfeilrichtung nach Norden: im Tor vor der
Schwelle (`TOR`, x 56,5–67,5, y 95–109) mit einem Kurs, der mindestens zu
55 % nach Norden zeigt. Der Helikopter landet nur aufs H (`HELI`, Radius
6), das Wasserflugzeug nur auf dem See (`SEE`, Radius 6,5). Gelandet rollt
ein Flugzeug auf der Piste aus, Helikopter und Wasserflugzeug setzen sachte
in der Mitte auf; erst dann verschwinden sie. Am Rand kehren alle um, in
festen Drehschritten (schnelle drehen je Schritt öfter, damit der Bogen
klein bleibt).

**Der Finger.** Aufsetzen fasst das nächste Flugzeug in Griffweite (9
Einheiten, `GRIFF`) – auch wenn der Finger im selben Bild schon
weiterwischt, zählt, wo er aufsetzte. Ziehen malt seine Linie (alle 1,5
Einheiten ein Punkt, `PUNKT`), und das Flugzeug fliegt sie ab, auch nach dem
Loslassen. Erreicht die Linie den richtigen Platz (die Piste nur in
Pfeilrichtung), wird sie durchgezogen und leuchtet auf; was danach kommt,
zählt nicht mehr. Ein neuer Griff ersetzt die alte Linie. Ein Finger meint
die Stelle 8 Bildpunkte über der Berührung (`TOUCH_HOCH`), damit er das
Flugzeug nicht verdeckt. Keine Tastatur; der Satz vor dem Start sagt
«Finger oder Maus», und der erste Druck aufs Bild startet.

**Die Gefahr.** Kommen sich zwei näher als ihre Radien plus 7 Einheiten
(`WARN`) und nähern sie sich, leuchten beide rot, und ein Sonar ertönt;
berühren sie sich, gibt es einen Zusammenstoss, und die Runde ist vorbei.
Wer nichts tut, ist nach 30 bis 65 Sekunden vorbei.

**Der Takt.** Jedes Flugzeug wird 2,6 Sekunden vorher (`ANSAGE_MS`) mit
einem Pfeil am Rand angesagt, der sich als Ring füllt – das erste schon vor
dem Start; von drei gewürfelten Einflugorten nimmt die Ansage den, der am
weitesten von allen anderen liegt. Die ersten drei kommen in jeder Welt
gleich (nach 1, 6,5 und 11,5 Sekunden, alle drei orange, aus drei
verschiedenen Richtungen), die ersten zwölf in fester Folge (`FEST`: Flugzeuge, dann der erste
Helikopter, das erste Wasserflugzeug), ab dem dreizehnten jedes vierte ein
Jet (`JET_AB`, `JET_ALLE`), dazwischen würfelt `LernappZufall` Flugzeug,
Helikopter oder Wasserflugzeug. Nach dem dritten kommt das nächste nach 6,5
Sekunden (`TAKT0`), jedes weitere 0,33 Sekunden früher (`TAKT_AB`) bis
hinunter auf 1,6 Sekunden (`TAKT_MIN`, beim neunzehnten), danach je
Flugzeug 1,5 % kürzer (`TAKT_SPAET`) – ohne Ende. Ab 25 Sekunden
(`TEMPO_AB`) sind die Neuen je Sekunde 0,94 % schneller (`TEMPO_JE_S`).
Kein Wind, kein Nebel, keine Überraschung: Was kommt, steht am Rand.
Ausgespielt mit nachgebildeten Spielern, die wie der Pilot ziehen, aber
gestreut, später, mit langsamerem Finger und kürzerem Blick voraus (je 12
Welten, Mitte): ohne Fehler 24 Landungen in 102 s; 0,5 Einheiten Streuung,
250 ms, 80 Einheiten je Sekunde, 10 s voraus: 18 in 92 s; 1 Einheit, 500
ms, 60, 7 s: 17 in 89 s; 1,6, 800 ms, 45, 5 s: 16 in 87 s; 2,2, 1200 ms,
32, 3 s: 13 in 82 s. Die Kurve, nicht die Hand, setzt die Grenze: Ab etwa
90 Sekunden kommt alle Sekunde eines, und auch der Pilot hält kaum länger
als zwei Minuten. Simulationen waren bisher zu optimistisch, darum ist der
Anfang so grosszügig.

Gerechnet wird in festen Schritten von 33 ms, nur mit Grundrechenarten und
Wurzeln; die Drehung am Rand ist als feste Zahl hinterlegt. Der Finger wird
jeden Schritt in halben Einheiten gelesen und so aufgezeichnet (`a`, `b`;
`c` ist 1, solange er drückt, nach dem Ende plus 2): Ein angeschauter Lauf
baut mit seiner Saat denselben Plan und fliegt mit dem Finger von damals
Schritt für Schritt genau gleich. Der eingebaute Pilot (`pilot`) schaut
voraus (`kern.vorschau`), wer wem zu nahe kommt, nimmt das dringendste
Flugzeug und zieht ihm eine Linie auf seinen Platz – direkt, über einen
Seitenpunkt um die Piste herum oder mit Warteschleifen –, für die
Vorführung und die Prüfung. Die Tafel zeigt «Deine Landungen», darunter je
Art und die Zeit im Turm.

**Das Bild.** Das Tal ist einmal je Grösse vorgemalt (Gelände mit
Schattierung, Schnee mit Alpenglühen auf den Sonnenhängen, Fluss, Strassen,
Wald, Dorf, Flugplatz mit Pistenmarkierungen, Rollwegen und geparkten
Flugzeugen) und wird 1:1 aufgelegt. Darüber blinken Anflug-, Pisten- und
Seelichter und das Leuchtfeuer des Towers; die Flugzeuge sind vorgemalte
Bilder mit Schatten, Positionslichtern und Blitzern, der Helikopter mit
drehendem Rotor. Hält der Finger ein Flugzeug, leuchtet sein Platz auf. Die
Linie ist gestrichelt in seiner Farbe und wird durchgezogen, sobald sie den
Platz trifft. Beim Landen stäubt es (auf dem See Gischt) und steigt ein «+1»
auf; beim Zusammenstoss gibt es Feuer und Rauch, und das Bild ruckt. Für Neue
nennt in den ersten drei Runden ein Satz unten jede neue Art beim ersten
Auftauchen. Acht Klänge aus vorhandenen: der Piepser der Ansage, das Klicken
beim Fassen, ein Pling, wenn die Linie trifft, eine Glocke bei der Landung,
das Sonar der Warnung, ein kurzes Rauschen beim Umkehren, der Einschlag und
das Propellerbrummen als Schleife (mit dem Verkehr lauter).

Prüfung 4g80: Vor dem Start steht die Regel in einem Satz; der Pilot landet
im Spiel in drei Welten mindestens zehn, zweimal gleich, und die Runde
dauert 50 bis 150 s; wer nichts tut, landet (fast) nichts, ist nach 15 bis
90 s vorbei, und niemand fliegt aus dem Bild; die ersten drei sind in 16
Welten gleich, die ersten zwölf in fester Folge, dann jedes vierte ein Jet,
die Abstände werden immer kürzer, die Neuen schneller, und alle kommen von
aussen; jedes wird 2,6 s vorher angesagt und kommt pünktlich; Flugzeug und
Jet landen nur nach Norden auf der Piste, der Helikopter nur aufs H, das
Wasserflugzeug nur auf dem See; der Finger fasst das nächste Flugzeug in
Griffweite, es fliegt seine Linie ab und landet, eine Linie zum falschen
Platz zählt nicht; am Rand kehren alle um, auch ein schneller Jet bleibt im
Bild; vor einem Zusammenstoss warnt es deutlich früher, danach steht alles
still, und wer sich nicht nähert, wird nicht gewarnt; genaue Spieler landen
klar mehr als ungenaue, auch die ungenauesten kommen über den Anfang, und
niemand hält Minuten durch; mit echten Finger- und Mausbewegungen landet
das erste Flugzeug; die Tafel zeigt Landungen je Art und die Zeit im Turm,
und alle Klänge erklingen; ein eigener Lauf wird hinterlegt (Fassung f1)
und läuft zweimal angeschaut genau gleich, mit denselben Linien, Landungen,
ihrem Klang und demselben Zusammenstoss.

### Glühwurm (Dezember 2026)

**Glühwurm** (`gluehwurm.js`, `glowWorm`, Fassung `g1`, Einheit «Lichter») –
eine Sommernacht an einem runden Waldweiher, von oben (2D-Canvas): Seerosen
(eine blüht), Schilf mit Rohrkolben am Ufer, Steine, Farn und Gras in der
Wiese, Nebelschwaden, Mond und Sterne spiegeln sich im Wasser, draussen
blinken andere Glühwürmchen. Eine Regel: **Halte links oder rechts, und der
Glühwurm fliegt einen Bogen. Sammle die Lichter – jedes macht die
Leuchtspur länger. Flieg nicht in die eigene Spur und nicht ins Schilf.**
Gezählt werden die Lichter.

**Der Flug.** Der Glühwurm fliegt immer; Halten dreht ihn mit fester Rate
(der engste Bogen hat am Anfang 0,165 Weiher-Radien, `R0`, später 0,22,
`RMAX`), nichts halten fliegt geradeaus. Er beginnt unten in der Mitte und
fliegt nach oben, gemächlich (0,32 Radien je Sekunde, `V0`); schneller wird
er mit jedem Licht (`DV`) und jeder Sekunde (`DVT`), höchstens 1,12
(`VMAX`). Hinter ihm bleibt die Leuchtspur: am Anfang 0,55 lang (`L0`,
kürzer als ein voller Kreis – wer am Anfang kreist, kreist sicher), dazu
0,2 je Licht (`DL`) und 0,008 je Sekunde (`DLT`). Die ganze Spur ist
tödlich, nur das Stück gleich hinter dem Kopf nicht (`HALS`); das Schilf
beginnt am Wasserrand (`RAND`).

**Die Lichter.** Immer eins hell, das nächste blass voraus. Sie kommen aus
der Saat (`LernappZufall`), eins nach dem andern und für alle gleich, ganz
gleich, wo einer fliegt. Die ersten drei liegen immer gleich: geradeaus,
dann rechts oben, dann oben; danach bis zum 30. Licht immer weiter vom
vorigen (0,5 bis 0,8, später 0,75 bis 1,35 Radien), erst nah der Mitte
(höchstens 0,62, später 0,86) und nicht weit von der Richtung, aus der man
kommt (±1,75 rad, ab dem 15. Licht irgendwo). **Jedes fünfte Licht ist ein
Mondtropfen** (silbern, funkelnd): Er zählt wie jedes Licht, brennt aber
0,6 Spur ab (`MOND_KUERZER`) – fest alle fünf Lichter, damit man ihn
kommen sieht und darauf hinfliegen kann; die abgebrannte Spur verglimmt
rot. Er zählt bewusst nicht mehr als ein Licht: Alle holen die Lichter in
derselben Reihe, ein Bonus würde nur die Zahl aufblähen.

**Die Kurve.** Ausgespielt mit nachgebildeten Spielern, die wie der Pilot
planen, aber erst nach ihrer Bedenkzeit lenken (schwankend) und manchmal
daneben greifen (je 10 Nächte, Mitte): 80 ms Takt, 150 ms Bedenkzeit 23
Lichter in 58 s; 120 ms, 220 ms, 2 % daneben 13 in 40 s; 160 ms, 300 ms,
4 % 7 in 24 s; 220 ms, 380 ms, 6 % 7 in 28 s (die kürzeste Runde 10 s).
Der Pilot selbst 29 Lichter in 92 s. Simulationen waren bisher zu
optimistisch, darum ist der Anfang so ruhig.

**Die Steuerung.** Linke Bildhälfte, A oder Pfeil links: Bogen nach links;
rechte Hälfte, D oder Pfeil rechts: nach rechts; jeder Finger für sich, der
letzte zählt. Der erste Druck startet, Leertaste und Enter starten
geradeaus. Wer noch kaum gespielt hat, sieht in den ersten 16 Sekunden den
Knopf pulsieren, der zum Licht führt.

Gerechnet wird in festen Schritten von 1/240 s; die Spur ist eine Reihe
von Punkten (alle 0,008) in einem Raster von Fächern, damit die Suche nach
der nächsten Spur schnell bleibt. Aufgezeichnet wird, wo er ist (`a`, `b`
in Zweitausendsteln des Radius), und `c`: 1 links, 2 rechts, 4 erloschen,
dazu 8 je Licht. Gegner fliegen als farbige Lichtpunkte mit kurzem Schweif
und Namen mit; ein angeschauter Lauf baut mit seiner Saat dieselben Lichter,
der Glühwurm fliegt durch seine aufgezeichneten Orte, und die Spur entsteht
daraus neu. Der eingebaute Pilot (`pilot`, alle 50 ms) probiert neun kurze
Pläne (links, geradeaus, rechts, dann noch einmal eins davon) gegen die Spur
und das Ufer und nimmt den sichersten, der zum Licht führt – für die
Vorführung, den Hinweis und die Prüfung. Die Tafel zeigt «Deine Lichter»
und darunter, wie es endete und wie lange er flog.

**Das Bild.** Wiese, Farn, Steine, der Weiher mit Mond, Sternen und
Seerosen und das Schilf sind einmal vorgemalt (in voller Auflösung) und
werden 1:1 aufgelegt; Lichter, Glühwurm und Funken sind vorgemalte Scheine.
Die Spur sind vier Striche übereinander im Mischmodus «lighter» (weiter
Schein, Schein, heller Kern, Glanzlinie), ihr hinteres Ende wird blasser,
und alle anderthalb Sekunden läuft ein Lichtpuls hinab. Jedes Licht wirft
Wellenringe und Funken, auf dem gespiegelten Mond zittern helle Striche,
drei Nebelschwaden ziehen langsam über das Bild. Sieben Klänge aus
vorhandenen: das Losfliegen, ein Perlenklang je Licht (eine pentatonische
Leiter hinauf, nach jedem Mondtropfen von vorn und etwas höher), eine Harfe
für den Mondtropfen, das Verpuffen beim Erlöschen, ein Platschen am Schilf,
die Grillen der Sommernacht und das Summen der Flügel (je schneller, desto
lauter) als Schleifen.

Prüfung 4g82: Vor dem Start steht die Regel in einem Satz; der Pilot holt
im Spiel in vier Nächten über ein Dutzend Lichter, zweimal gleich; wer
nichts tut, holt das erste Licht und fliegt ins Schilf; die ersten drei
Lichter liegen immer gleich, die ersten zwölf nah der Mitte, die
Mondtropfen sind das 5., 10., … Licht, später liegen die Lichter weiter
auseinander, Tempo und Spur steigen; am Anfang lässt sich kreisen, mit
langer Spur fliegt er sich im Kreis in die eigene, geradeaus holt er das
erste Licht und endet im Schilf; blindes Halten holt kaum ein Licht, schnelle
Spieler kommen klar weiter als langsame, und auch die langsamsten fliegen
über sechs Sekunden; Tasten und Finger lenken wie beschrieben; die Tafel
zeigt Lichter und Grund; ein eigener Lauf wird hinterlegt (Fassung g1) und
fliegt angeschaut genau gleich, mit denselben Lichtern und ihrem Klang.

### Tresor (Dezember 2026)

**Tresor** (`tresor.js`, `safeCrack`, Fassung `r2`, Einheit «Punkte») –
nachts im Tresorraum einer Bank (2D-Canvas): Stahlplatten mit Nieten, eine
schwere runde Tür in einem Rahmen mit Sechskantbolzen, in der Mitte ein
grosses Zahlenschloss aus Messing mit hundert Strichen. Eine Taschenlampe
leuchtet von oben rechts darauf, Staub tanzt im Licht, hinten an der Wand
laufen drei Laserschranken, über der Tür sitzt die Rundumleuchte. Eine
Regel: **Tippe, sobald der Zeiger in der leuchtenden Kerbe steht – er kehrt
um, und die nächste leuchtet. Wer daneben tippt oder die Kerbe vorbeilässt,
löst den Alarm aus.** Die Runde endet mit dem Alarm; kurze Runden.

**Das Schloss.** Ein Zeiger läuft gleichmässig ums Zifferblatt, im ersten
Tresor 0,26 Umdrehungen je Sekunde (`V0`), je Tresor 0,055 mehr
(`V_PLUS`, höchstens 1,2). Die Kerbe ist erst 0,085 Umdrehungen breit
(`B0`, rund 31°), je Tresor nur noch 83 % davon (`B_FAKTOR`, mindestens
0,012). Dazu eine unsichtbare Gnade: 25 ms Zeigerlauf vor der Kerbe
(`FRUEH`) und 40 ms nach ihr (`SPAET`) zählen noch – das Auge sieht den
Zeiger immer etwas zu spät. Ein Tipp in diesem Fenster ist ein Klick: Der
Zeiger kehrt um, ein Riegel am Rand der Tür fährt zurück, und die nächste
Kerbe leuchtet – auf der anderen Seite, eine gewürfelte Laufzeit des
Zeigers hinter der vorigen (im ersten Tresor 0,95 bis 1,6 s, je Tresor
0,08 bzw. 0,1 s näher, bis 0,3 bis 0,7 s; die erste Kerbe jedes Tresors
1,25 s, später
0,8 s). Danach zählt 50 ms lang kein Tipp (`SPERRE`), ein Doppeltipp
schadet also nicht. Daneben getippt: Alarm («daneben»); die Kerbe ganz
überlaufen: Alarm («vorbei»). Das Zeitfenster ist im ersten Tresor 392 ms
lang, im dritten 223, im fünften 149, im achten 101 und ab dem zwölften
knapp 80 ms.

**Die Tresore.** Jeder Tresor hat so viele Kerben, wie er Riegel hat: der
erste drei, jeder weitere einen mehr (`KERBEN_PLUS`). Ist der letzte Riegel
zurück, schwingt die Tür am Scharnier auf (das Innere ist vorgemalt:
Schliessfächer, gestapelte Goldbarren, Bündel Banknoten, warmes Licht),
Münzen springen heraus, das Gold glitzert, und nach 1,5 s (`OFFEN_MS`) fällt
die Tür wieder ins Schloss, die Riegel schiessen heraus – der nächste
Tresor, der Zeiger beginnt oben im Uhrzeigersinn. Jede Kerbe zählt einen
Punkt, jeder offene Tresor fünf dazu (`BONUS`). Ein Messingschild auf der
Tür zeigt die Nummer des Tresors, darunter leuchtet je Kerbe ein Lämpchen.

**Im festen Takt.** Die ersten fünf Tresore haben nur gewöhnliche Kerben,
nach jedem Klick kehrt der Zeiger um – man lernt den Takt, nur schneller
und schmaler wird es. Ab dem sechsten Tresor endet jeder mit einer
**Doppelkerbe**: zwei Kerben hintereinander, dazwischen kehrt der Zeiger
nicht um – die zweite ist schon zu sehen, ein gestrichelter Bogen mit
einem Pfeil in der Mitte verbindet beide. Im sechsten Tresor liegen sie
0,55 bis 0,65 s auseinander (`DOPPEL_T`, `DOPPEL_T_PLUS`), je Tresor
0,04 s näher (`DOPPEL_T_N`), bis 0,32 s (`DOPPEL_T_MIN`). Ab dem achten **wandert** die zweite
Kerbe langsam (mit 22 % des Zeigertempos, `WANDER`), mit dem Zeiger oder
ihm entgegen; grüne Pfeilchen zeigen wohin, und der Weg zu ihr ist so
bemessen, dass er gleich lange dauert. Ab dem zehnten **schnappt** die
dritte zu, sobald der Zeiger ihre Mitte überquert (ein heller Strich, violett,
doppelt so breit, `SCHNAPP`): Sie gilt nur bis zur Mitte (mit der halben
Gnade dahinter, höchstens bis 45 % ihrer Breite, `SCHNAPP_REST` – sie
schnappt zu, solange der Zeiger noch in ihr steht). Wo die Kerben liegen, würfelt `LernappZufall` je Tresor
mit eigenem Würfel; im Turnier haben alle dasselbe Schloss.

**Die Kurve.** Ausgespielt am Kern mit nachgebildeten Spielern, die auf die
Mitte zielen und normalverteilt daneben tippen, stärker, wenn die Kerbe
kurz nach der vorigen kommt (unter 0,7 s bis doppelt so stark; je 300
Schlösser, Mitte): 15 ms Streuung 126 Punkte in 77 s (Tresor 11), 25 ms
79 Punkte in 53 s, 35 ms 55 Punkte in 40 s, 50 ms 39 Punkte in 28 s
(Tresor 5). Die Simulation kennt die Doppelkerbe schon, bevor sie kommt,
und war bisher zu optimistisch, darum ist der Anfang so grosszügig: Der
erste Tresor ist mit 50 ms Streuung fast sicher. Seit Fassung `r2`
(Dezember 2026, nach dem ersten Anspielen: die Doppelkerbe im dritten
Tresor kam zu früh und zu schnell) steigt die Kurve sanfter, und die
Besonderheiten kommen drei Tresore später.

**Die Steuerung.** Ein Tipp irgendwo auf die Bühne (nicht auf einen Knopf),
ein Klick oder die Leertaste (gehalten tippt sie nicht weiter). Der erste
Tipp startet nur, er zählt nicht. Ein Tipp fällt in den Rechenschritt, zu
dem er kam (aus der Zeit des Ereignisses), nicht erst ins nächste Bild. Für
Neue (die ersten drei Runden) pulsiert im ersten Tresor ein Ring um die
Kerbe.

Gerechnet wird in festen Schritten von 33/8 ms, in Umdrehungen. Die
Aufzeichnung (`geist.js`, alle 33 ms) hält fest, wie oft gezählt getippt
wurde (`a`), in welchem Schritt zuletzt (`b`, plus eins) und das Ende
(`c`: 1 daneben, 2 vorbei); zwischen zwei gezählten Tipps liegen wegen der
Sperre immer mehr als acht Schritte. Ein angeschauter Lauf baut mit seiner
Saat dasselbe Schloss und lässt den Zeiger Schritt für Schritt neu laufen,
jeder Tipp fällt in genau denselben Schritt. Gegner mit demselben Schloss
laufen als farbiger Punkt mit Namen am Rand der Scheibe mit (ihr Zeiger
wird aus ihrer Aufzeichnung nebenher neu gerechnet). Der eingebaute Pilot
tippt auf die Mitte (bei der Schnappkerbe etwas davor) – für die
Vorführung und die Prüfung. Die Tafel zeigt «Deine Punkte», darunter
Kerben und offene Tresore.

**Das Bild.** Wand, Rahmen, Scharniere, Leuchte, Lasersender, Lichtkegel
und dunkle Ecken sind ein vorgemaltes Bild in voller Grösse, die Tür
(gebürsteter Stahl mit Glanzfächern, Nietenkranz, geriffelter Messingrand,
Zifferblatt mit Strichen und Zahlen, Knauf) und das Innere je ein
vorgemaltes Bild; alles wird 1:1 aufgelegt. Frisch gemalt werden nur die
Kerben (ein dunkler Schlitz, darüber Schein und Kern), der Zeiger mit
seiner Spur, die Riegel, Funken und ein Lichtring beim Klick, der Staub,
die Laser und beim Alarm die drehenden roten Lichtkegel der Rundumleuchte
und ein roter Schein um die Tür – keine Fläche über das ganze Bild. Acht
Plätze in der Klangauswahl: das Einrasten (neu, `tresor-klick`, Kerbe um
Kerbe etwas höher), der Alarm (neu, `tresor-alarm`: eine Sirene, zweimal
auf und ab), die Riegel, die schwere Tür, der offene Tresor, das Gold, der
Start und das Summen im Tresorraum.

Geprüft (`check-spiele.mjs`, 4g83): die Regel vor dem Start; der Pilot
kommt in vier Schlössern eine Minute weit (mindestens bis Tresor 8),
dasselbe Schloss gibt denselben Lauf; wer nichts tut, lässt die erste Kerbe
nach 1,3 bis 1,7 s vorbei, wer gleich tippt, tippt daneben; die
ersten fünf Tresore haben nur gewöhnliche Kerben, die Besonderheiten kommen
in zwölf Schlössern im selben Takt, die Kerben liegen in jedem anders, die
Doppelkerbe liegt anfangs über eine halbe Sekunde auseinander und rückt
später näher; das Fenster ist anfangs über 350 ms, im fünften Tresor noch
über 140 ms, und wird Tresor um
Tresor kürzer (ab dem zwölften unter 85 ms); ein Klick kehrt den Zeiger um,
ein Doppeltipp zählt nicht, die Gnade an beiden Rändern, Doppel-, Wander-
und Schnappkerbe und der offene Tresor wirken wie beschrieben; genaue
Spieler kommen klar weiter als ungenaue, ungenaue knacken den ersten
Tresor und spielen keine 30 s, wer blind im Sekundentakt tippt, scheitert
sofort; Finger und Leertaste starten und klicken; die Tafel zeigt Kerben
und Tresore; ein eigener Lauf wird hinterlegt (Fassung r2) und läuft
angeschaut – zweimal – genau gleich, mit denselben Klicks und ihrem Klang
und dem Alarm vor der Tafel.

### Eispalast (Dezember 2026)

**Eispalast** (`eispalast.js`, `icePalace`, Fassung `e1`, Einheit «Punkte»)
– nachts tief im Berg, ein Palast aus Gletschereis (2D-Canvas): Die Wände
sind durchscheinend blau mit Rissen, Lufteinschlüssen und Eisblumen, ihre
Kanten leuchten, unter jeder Wand hängen kleine Zapfen, in den Blöcken
glimmen Laternen, Raureif glitzert. Ein Hermelin (weisses Fell, schwarze
Schwanzspitze) rutscht durch die Gänge. Eine Regel: **Wische – das Hermelin
rutscht, bis es anstösst. Klettere Gang um Gang nach oben, bevor dich das
Schmelzwasser einholt.** Kurze, harte Runden.

**Rutschen.** Ein Wisch (oder eine Pfeiltaste, WASD) schickt das Hermelin
in eine Richtung; es rutscht, bis es an eine Wand stösst – 14 Zellen je
Sekunde (`V0`), je Halle 0,7 mehr (`V_PLUS`), höchstens 21. Ein Wisch
während der Fahrt wartet und kommt dran, sobald es steht (höchstens zwei
warten; wer im selben Zug weiterwischt, hängt den nächsten an) – nichts
geht verloren. Ein Wisch gegen die Wand zählt nicht (ein kurzes Stupsen).
Der Palast ist 11 Zellen breit (die äusseren sind Mauer) und in Hallen zu
24 Zeilen geteilt; das Bild folgt dem Hermelin nach oben.

**Was im Palast liegt.** **Schneehaufen** halten mitten im Gang an.
**Eiszapfen** sind tödlich: Wer hineinrutscht, ist draussen. **Dünnes Eis**
trägt einmal – wer darüber rutscht oder davon wegrutscht, hinterlässt ein
Loch, und wer darauf stehen bleibt, bricht nach 1,1 s ein (`KNACK`, ab der
vierten Halle je Halle 0,07 s weniger, mindestens 0,6 s); das Eis knackt
und zittert dabei sichtbar. **Pfeilplatten** lenken mitten in der Fahrt um.
**Kristalle** (violett) zählen je 5 Punkte (`KRISTALL`). Schiebbare Blöcke
gibt es (noch) nicht: Sie hätten den Weg-zuerst-Bau und die Aufzeichnung
schwerer gemacht als sie dem Spiel bringen.

**Jede Halle zeigt ihr Neues zuerst allein.** Halle 1 hat nur Gänge, ab
der zweiten kommt das Neue an fester Stelle – der erste Zug der Halle hält
an einem Schneehaufen (Halle 2), der erste Seitengang endet an einem Zapfen
(3), der erste Halt ist dünnes Eis (4), der erste Zug führt über eine
Pfeilplatte (5), die erste Falle steht gleich neben einem Halt (6), der
erste Zug führt abwärts (7). Danach ruht das Neue drei Züge lang. Ein
Band über dem Bild sagt es an («Halle 4 · Dünnes Eis trägt nur einmal –
nicht stehen bleiben»), ab der achten «Das Wasser steigt schneller». Die
ersten drei Hallen haben abseits des Wegs nur Eis, ab der vierten gibt es
Nischen neben den Gängen (`dichteBei`), ab der achten auch dünnes Eis
mitten im Weg.

**Weg zuerst.** Die Welt entsteht aus der Saat (`LernappZufall`), Zug um
Zug: Zuerst wird der Weg gelegt (jeder Zug endet an einer Wand, einem
Schneehaufen oder einer Platte, die dafür gesetzt wird), dann wird das,
was er braucht, festgeschrieben, und erst dann kommt der Rest des Palasts
darum – Seitengänge mit Kristall oder Zapfen am Ende, Fallen, Nischen.
Jeder Halt kommt nur einmal vor, so kreist der Weg nie. Führt ein Zug in
eine Sackgasse, wird er zurückgenommen (bis zu zwölf Züge, `STAPEL`); was
tiefer als 14 Zeilen unter dem ältesten offenen Zug liegt, steht fest. So
ist jede Welt lösbar, und dieselbe Saat gibt denselben Palast – im Turnier
haben alle denselben.

**Das Schmelzwasser.** Es beginnt 4 Zeilen unter dem Start (`W_START`) und
steigt erst nach dem ersten Zug: 0,5 Zeilen je Sekunde (`W_V0`), je Zeile,
die es schon steht, 0,0085 mehr (`W_A`), höchstens 3,2 (`W_MAX`). Wer mehr
als 7 Zeilen voraus ist (`W_LUECKE`), den holt es mit 0,4 Zeilen je Sekunde
je Zeile Vorsprung schneller ein (`W_NACH`) – das Wasser bleibt also nah.
Es fängt, wenn es 0,45 Zeilen über dem Hermelin steht. Wer nach dem ersten
Zug gar nichts mehr tut, ist nach gut 16 s nass. Steht es unter dem Bild,
zeigt ein Pfeil unten, wie weit es noch ist.

**Die Punkte.** Die Höhe in Metern (die höchste erreichte Zeile) und 5 je
Kristall. Die Tafel zeigt «Deine Punkte», darunter die Rechnung (Meter,
Kristalle × 5, zusammen) und Grund, Halle und Sekunden.

**Die Kurve.** Ausgespielt am Kern (`spielen`) mit nachgebildeten Spielern,
die nach jedem Zug nachdenken (gestreut) und manchmal falsch wischen (je 15
bis 25 Welten, Mitte): 0,4 s und 2 % Fehler rund 190 Meter in 55 s
(Halle 8), 0,6 s und 5 % rund 120 Meter in 48 s (Halle 5), 0,85 s und 10 %
rund 85 Meter in 49 s (Halle 4), 1,2 s und 12 % rund 70 Meter in 60 s
(Halle 3). Der Pilot (260 ms je Zug) kommt in einer Minute 250 bis 300
Meter weit (Halle 11 bis 13). Die Simulationen sind eher zu optimistisch,
darum ist der Anfang grosszügig: Erst ab der sechsten Halle zieht das
Wasser an, und Fallen kommen erst dann.

Gerechnet wird in festen Schritten von 33/8 ms. Die Aufzeichnung
(`geist.js`, alle 33 ms, `a`/`b`/`c` in voller Rate) hält fest, wie viele
Züge (`a`), in welchem Schritt der letzte (`b`, plus eins) und seine
Richtung samt Ende (`c`: Richtung + 10 × 1 Wasser, 2 Zapfen, 3 Loch,
4 eingebrochen); zwischen zwei Zügen liegen immer mehr als acht Schritte.
Ein angeschauter Lauf baut mit seiner Saat denselben Palast und lässt das
Hermelin Schritt für Schritt neu rutschen, jeder Zug fällt in genau
denselben Schritt. Gegner laufen als blasses Hermelin in einem farbigen
Ring mit Namen mit. Der
eingebaute Pilot folgt dem Weg (und sucht, wer davon abkam, fünf Züge tief
zurück) – für die Vorführung und die Prüfung.

**Das Bild.** Die Eistextur (nahtlos, 11 × 8 Zellen), der Boden, die
Laternen, Kristalle, Funkeln, dünnes Eis, Loch, Wasserglanz, Rand und
Seitenwände sind vorgemalte Bilder; jede Zeile des Palasts wird einmal
als Streifen gemalt (Boden mit Lichtschein und Schatten, Schnee, Pfeile,
Zapfen, Wandkanten, Gravuren, Hallenschild) und aus einem Speicher (90
Zeilen) aufgelegt – frisch gemalt werden nur das Hermelin (gestaucht beim
Aufprall, gestreckt in der Fahrt, der Schwanz wedelt), knackendes Eis,
Löcher, Kristalle, Glitzern, Teilchen, das Licht der Laternen und das
Wasser mit Lichtnetz und Wellenkante. Elf Plätze in der Klangauswahl
(`eispalast.*`): das Rutschen, der Aufprall, die Landung im Schnee, der
Kristall, das Knacken, der Einbruch, die Pfeilplatte, die neue Halle, der
Zapfen, das Platschen und das Eis als Kulisse (Schleife).

Geprüft (`check-spiele.mjs`, 4g84): die Regel vor dem Start; in zwölf
Welten zeigt jede Halle ihr Neues zuerst (Schnee 2, Zapfen 3, dünnes Eis
4, Pfeile 5, Fallen 6, abwärts 7), kein Zapfen liegt vor dem Ende der
zweiten Halle, in den ersten drei Hallen liegt abseits des Wegs nur Eis;
wer den Weg abfährt, kommt in jeder Welt zehn Hallen weit; Schnee, Pfeil,
dünnes Eis (Einbruch nach genau `knackBei` Sekunden, Loch beim
Zurückrutschen), Zapfen und ein Wisch gegen die Wand wirken wie
beschrieben, vor der dritten Halle führt kein Wisch in einen Zapfen; das
Wasser wartet auf den ersten Zug, holt ein, wer stehen bleibt, und holt
schneller ein, wer weit voraus ist; Tempo, Knacken und Nischen folgen der
Kurve; der Pilot kommt in vier Welten eine Minute weit (bis Halle 9),
dieselbe Welt gibt denselben Lauf; flinke Spieler kommen klar weiter als
lahme, auch lahme schaffen drei Hallen, keine Runde dauert über 150 s;
Finger (auch angehängte Wische während der Fahrt) und Tasten ziehen, eine
gehaltene Taste nicht weiter; die Tafel zeigt Meter, Kristalle, Grund und
Halle; ein eigener Lauf wird hinterlegt (Fassung e1) und läuft angeschaut
– zweimal – genau gleich, mit denselben Zügen, ihrem Klang und dem Wasser
vor der Tafel.

### Eisbohrer (Dezember 2026)

**Eisbohrer** (`eisbohrer.js`, `iceDrill`, Fassung `e1`, Einheit «Punkte») –
ein Gletscher in einer klaren Nacht, seitlich aufgeschnitten (2D-Canvas):
oben Sterne, Mond und zwei Bergketten, auf dem Schnee ein Bohrturm aus Stahl
mit Arbeitslampe, rotem Motor und einem Schlitten voller Kisten, darunter
Schicht um Schicht Eis – klar, trüb oder tiefblau, mit Luftblasen, Rissen,
Kristallen, schräg gebrochenem Licht und ab und zu einem Fund (Blatt, Feder,
Muschel, Ammonit, Fischskelett, Knochen), nach unten immer dunkler und blauer.
Eine Regel: **Halten bohrt in die nächste Schicht, loslassen zieht den
Bohrer zurück. Kommt ein Felsbrocken an die Spitze, bricht er – und von oben
friert das Bohrloch nach.**

**Der Bohrer** steht fest. Die Schichten ziehen seitlich an ihm vorbei,
jede mit eigenem Tempo und eigener Richtung, und tragen Felsbrocken mit.
Halten bohrt mit 2 m/s (`BOHR`); ist die Schicht durch, rastet er 0,28 s an
der Grenze (`RAST`) – wer weiter hält, bohrt gleich in die nächste, wer in
der Rast loslässt, bleibt sicher an der Grenze. Loslassen mitten in einer
Schicht zieht ihn mit 6 m/s (`ZURUECK`) an ihre obere Grenze zurück; was dort
schon gebohrt war, ist verloren. Steckt die Spitze in einer Schicht, wenn
ein Brocken an den Bohrer kommt (0,06 m Gnade am Rand, `GNADE`), bricht er.
Die Gnade sieht man: Jeder Brocken steckt in einer Eishülle, die genau bis
an seinen Kasten reicht, der kantige Fels darin endet 0,06 m davor – streift
nur die Hülle das Loch, geht es noch gut.
Was durchbohrt ist, ist verrohrt und sicher. **Der Frost:** Er beginnt 2,2 m
über dem Schnee (`FROST0`) und kriecht mit 0,3 m/s herab, jede Sekunde
0,014 m/s schneller (`FROST_V`, `FROST_A`), nie mehr als 5,5 m über der
Grenze (`ABSTAND`); holt er die Spitze ein, friert sie ein. Man sieht ihn
als Reif, der von oben ins Bohrloch wächst, mit Eiskristallen an der Front;
links daneben steht, wie weit er noch weg ist («Frost 2.4 m», mit ↑, wenn
die Front über dem Bild liegt), nah funkelt er, und er knistert. **Punkte:** Die
k-te Schicht eines Zugs zählt k (höchstens 5, `KETTE_MAX`), als «+k» im Bild.

**Der Gletscher.** Ein fester Takt (`ADER` = 8): zuerst Schnee, jede achte
Schicht eine dünne Wasserader ohne Brocken – wer sie durchbohrt, taut das
Loch auf, der Frost fängt wieder 5,5 m weiter oben an. Bis zur neunten
ziehen alle Schichten nach rechts, danach in beide Richtungen
(`WECHSEL_AB`). Ab der 19. pendelt jede achte hin und her und wird an der
Wende sichtbar langsamer (ab der 43. mit zwei Brocken links und rechts der
Mitte: dann bleibt nur, an der Wende zu bohren), ab der 30. zieht jede achte
als Moräne voller kleiner Steine im gleichmässigen Takt schnell vorbei. Die
Schichten werden dicker (0,75 m → 1,1 m nach 20 → 1,65 m nach 60 → 2 m),
schneller (0,7 → 1,4 → 2,2 → 2,8 m/s) und voller (ein Brocken in den ersten
zwei, dann zwei, drei, vier, fünf, soweit Platz ist). Fair bleibt es so:
Zwischen zwei Brocken ist immer das 2,6-fache dessen frei, was der Bohrer
zum Durchkommen braucht, nach 40 Schichten noch das 1,35-fache, zuletzt
1,2-fach; in den ersten zwei Schichten steht der Bohrer im grössten Spalt,
der nächste Brocken kommt erst nach rund zwölf Sekunden. `LernappZufall`
würfelt Lage, Breite, Tempo und Richtung, je Schicht aus der Saat und der
Nummer – hochkant und quer derselbe Gletscher.

Ausgespielt mit nachgebildeten Spielern (je 11 Gletscher; sie sehen die
Brocken voraus und verschätzen sich um bis zu `streu` Meter): genau (120 ms,
0,06 m, bis vier Schichten am Stück): Mitte 120 Punkte, 71 Schichten in
88 s; mittel (200 ms, 0,14 m, bis drei): 61 Punkte, 38 Schichten in 52 s;
ungenau (300 ms, 0,3 m, bis zwei): 38 Punkte in 42 s; wer immer nur eine
Schicht bohrt: 38 Punkte in 56 s – die Gier zahlt sich aus. Wer blind hält,
bricht nach etwa sechs Schichten (20 Punkte, keiner nach 15 s), wer nichts
tut, friert nach gut sechs Sekunden oben ein. Am Ende holt jeden der Frost:
Auch der Pilot schafft selten mehr als anderthalb Minuten. Simulierte
Spieler sehen die Brocken voraus, darum ist der Anfang grosszügiger, als sie
es bräuchten.

**Bewusst anders als im Auftrag:** Nach jeder Schicht rastet der Bohrer
kurz – sonst müsste man auf die Hundertstelsekunde genau nach dem
Durchbruch loslassen, um eine Schicht zu behalten; so reicht ein Loslassen
nach dem Knirschen. Der Druck ist ein Frost, der das Bohrloch von oben
zufriert, und die Wasseradern in festem Abstand sind das Ziel, auf das man
hinbohrt.

**Die Steuerung.** Finger, Maus oder Stift irgendwo auf der Fläche halten;
am Rechner auch Leertaste, Enter oder ↓. Das erste Halten startet die Runde.

Gerechnet wird in festen Schritten von 11 ms; die Hand zählt alle drei
Schritte (33 ms). Aufgezeichnet wird, ob gehalten wird (`a`), wo die Spitze
ist (`b`, Zentimeter) und wie es endete (`c`: 1 Felsbrocken, 2 Frost), nach
der Spielzeit: Gegner im selben Gletscher bohren als blasse Spitzen mit
Namen neben dem Loch mit, und ein angeschauter Lauf baut mit seiner Saat
denselben Gletscher und bohrt ihn genau nach, mit denselben Schichten,
Ketten und Klängen; erst nach dem Ende kommt die Tafel. Der eingebaute
Pilot (`pilotZiel`) plant an jeder Grenze, wie viele Schichten er am Stück
für frei hält – für die Vorführung und die Prüfung. Die Tafel zeigt «Deine
Punkte», darunter die Rechnung (Schichten, Kettenbonus, zusammen), den
Grund («Am Felsbrocken zerbrochen», «Eingefroren»), die Tiefe und die
Sekunden.

**Das Bild.** Himmel mit Sternen, Mond und Bergen, der Bohrturm mit seinem
Licht auf dem Schnee, die Ränder (quer läuft der Gletscher neben der
offenen Spalte von 10,4 m gedämpft weiter, hell und deutlich ist hoch und
quer dasselbe Stück) und das Dunkel ganz unten sind vorgemalt. Jede Schicht
ist ein vorgemaltes Band von 14 m (`RING`) mit allem, was mitzieht – helle
und dunkle Tiefen im Eis, schräge Lichtbahnen, Schlieren, Luftblasen und
Blasenketten, feine Risse mit Schatten, Eiskristalle, Glanzpunkte, oben eine
Glanzkante, unten ein Schatten, die Funde und die Brocken (kantige Felsen
aus sieben Gesteinen – Granit, Basalt, Sandstein, Gneis, Quarz, Schiefer,
Jaspis – mit Facetten im Licht von oben links, in ihrer Eishülle, mit
Schatten, nie breiter als ihr Kasten) – und wird nur verschoben, 1:1
aufgelegt; Bänder weit oben fallen weg. Wendel, Bohrkopf, das offene Loch,
das gefrorene Loch und die Frostfront sind ebenfalls vorgemalt: Die Wendel
ist einen Gang länger gemalt und wird um einen Teil davon verschoben
aufgelegt – so dreht sie sich beim Bohren, die Gänge wandern nach oben.
Frisch gezeichnet werden nur das Rohr mit seinen Flanschen, die Kanten des
offenen Lochs, das Gestänge, die drei Schneiden des Kopfs, sein Licht im
Eis (heller beim Bohren, warm, je länger der Zug), zwei feine Striche unter
der Spitze, die zeigen, wo der Bohrer durchkommt, Eissplitter, Funken,
Tropfen, die Frostanzeige und alle fünf Meter die Tiefe links. Zehn
Klänge aus vorhandenen: der Motor (schneller beim Bohren), Wind über dem
Schnee, das Knacken im Gletscher (beide mit der Tiefe überblendet), das
Knirschen jeder Schicht (höher in der Kette), ein Klingen ab der zweiten,
das Zurückziehen, das Blubbern der Wasserader, das Krachen am Felsbrocken,
das Knistern des nahen Frosts und das Zufrieren.

Prüfung 4g81: Vor dem Start steht die Regel in einem Satz; der Pilot kommt
in vier Gletschern über 40 Schichten mit Ketten und Wasseradern, bis ihn
der Frost einholt, zweimal gleich und quer wie hoch; wer nichts tut,
friert oben ein; die Schichten folgen in 12 Gletschern dem festen Takt, die
ersten zwei tragen einen Brocken, der lange nicht kommt, die Richtungen
wechseln erst ab der neunten, und zwischen zwei Brocken ist immer genug
Platz; die Schichten werden dicker, schneller und voller, die Zeit, in der
man durchkommt, knapper, der Frost schneller, und ab der 43. pendeln zwei
Brocken; Durchbruch, Kette, Rast, Loslassen, Felsbrocken, Wasserader und
Frost wirken am Kern wie beschrieben; genaue Spieler kommen klar weiter als
ungenaue, Ketten lohnen sich, die Runden sind kurz, die ungenauen
überleben den Anfang, und wer blind hält, kommt nicht weit; Finger und
Leertaste bohren und ziehen zurück; die Tafel zeigt Schichten, Kettenbonus
und zusammen; ein eigener Lauf wird hinterlegt (Fassung e1) und läuft
angeschaut genau gleich – zweimal –, mit denselben Schichten, Ketten und
ihrem Klang.

### Zündschnur (Dezember 2026)

**Zündschnur** (`zuendschnur.js`, `fuseSpark`, Fassung `z1`, Einheit
«Punkte») – ein alter Estrich in der Nacht vor dem 1. August, von oben
(2D-Canvas): Dielen in Laufrichtung, links und rechts die Dachschräge mit
Sparren und Spinnweben, dazwischen Kisten mit Schablonenschrift, Truhen mit
Eisenbändern, Koffer mit Reiseaufklebern, Fässer, Jutesäcke, Bücherstapel,
Kommoden und Ständer. Durch die Dachluken fällt Mondlicht, durchs undichte
Dach tropft der Regen. Das einzige warme Licht ist der Funke: Er frisst sich
sprühend und rauchend die Schnur entlang, flackert und wirft harte Schatten
hinter jede Kiste; hinter ihm bleiben Asche und ein Brandfleck. Eine Regel:
**Leg die Schnur, bevor der Funke dich einholt.**

**Die Schnur** legt man selbst: Ihr Ende folgt dem Finger – nicht dorthin,
wo er liegt, sondern so, wie er sich bewegt (wie bei der Kreidebahn; der
Finger kann irgendwo liegen und verdeckt nichts). Das Ende wächst höchstens
mit 1,5 m/s (`LEGEN`) und läuft dem Finger nie mehr als 10 cm nach (`NAH`).
Sie liegt nur auf freiem Boden – nicht durch Kisten, Pfützen oder in die
Schräge – und nie über ihr eigenes, noch heiles Stück; an Kanten gleitet sie
entlang. Vor dem Funken liegen höchstens 78 cm heile Schnur (`L0`), je Meter
Weite 1,2 cm weniger, nie unter 40 cm (`L_MIN`): Weiter geht das Ende nicht.
Der Funke läuft mit 16 cm/s (`V0`), je Meter 1,4 cm/s schneller, höchstens
70 cm/s (`V_MAX`). Holt er das Ende ein, ist es aus. Ein Ring um das Ende
zeigt den Vorrat; wird es knapp (unter 0,9 s Vorsprung), pulsiert er rot.
**Punkte:** je 10 cm Weite einer, dazu 10 je gezündetes Feuerwerk.

**Tropfen.** Unter einer undichten Stelle tropft es im festen Takt; ein
blauer Ring füllt sich bis zum nächsten Tropfen (auch im Dunkeln sichtbar),
kurz davor hängt der Tropfen schon. Was beim Tropfen an heiler Schnur im
Ring liegt, ist nass; der Funke erlischt, sobald er hinkommt. Durch geht es
also nur nach einem Tropfen, und der Funke muss vor dem nächsten hinaus.
Davor liegt immer ein freier Vorraum (30 × 30 cm): Wer zu früh dran ist,
wartet dort oder legt eine Schlaufe – die Länge des Wegs ist das Timing.
Links und rechts des Rings stehen Kisten. Der Takt ist Durchbrennen plus
Luft: an der ersten Tropfstelle 3,6 s Luft (`LUFT_ERST`), danach 2,6 s,
je Abschnitt 0,045 s weniger, nie unter 0,6 s; der Ring wird von 12 auf
9 cm enger.

**Feuerwerk.** Vulkan, Feuerrad und Rakete stehen am Weg, mit einem
goldenen, gestrichelten Ring: Wer die Schnur hindurchlegt, zündet es, wenn
der Funke vorbeikommt – 10 Punkte, ein Funkenregen und ein Schwall Licht
(die Rakete steigt durch die Dachluke und zerplatzt).

**Kerzen** (später). Ihre Flamme flackert im festen Takt auf (alle 2,8 s,
mit der Weite bis 1,9 s): 0,8 s glimmt der helle Ring auf, dann brennt er
0,45 s. Liegt dann heile Schnur im Ring, fängt sie dort Feuer, und der Funke
springt vor – der Vorsprung ist weg; liegt das Ende selbst drin, ist es aus.

**Der Estrich** entsteht Abschnitt um Abschnitt (1 m) aus der Saat
(`LernappZufall`, im Turnier für alle derselbe) und ist immer zu schaffen:
Zuerst entsteht ein Weg, der pendelnd hinaufführt – mit dem Vorraum vor
jeder Tropfstelle und einem Abstecher durch jedes Feuerwerk –, dann kommt
das Gerümpel darum herum, nie näher als die Gasse (14 cm, je Abschnitt
0,3 cm enger, nie unter 6,5 cm). Der Weg läuft immer 40 cm voraus, damit
ihm später nichts in die Quere kommt. Neues kommt zuerst an fester Stelle
allein und mit einem Zettel daneben: Feuerwerk im dritten Abschnitt,
Tropfen im fünften (wieder im neunten), Pfützen frühestens im
achten, die Kerze im zwölften; danach würfelt der Zufall.

Ausgespielt mit nachgebildeten Spielern (je 10 Estriche; sie folgen dem
Piloten mit 170, 230 oder 300 ms Verzögerung, begrenztem Fingertempo,
Absetzen und Zittern): in der Mitte 155 bis 190 Punkte in 65 bis 100 s, die
schwächsten Läufe enden mit gut 50 Punkten an der ersten Tropfstelle; die
meisten scheitern an einer Tropfstelle oder an der ersten Kerze, das Tempo
unterscheidet die Profile kaum. Wer nichts tut, ist nach 1,5 s aus. Der Pilot selbst kommt unbegrenzt weit; simulierte Spieler
reagieren sauberer als Menschen, darum ist der Anfang grosszügig.

**Die Steuerung.** Finger irgendwo auf der Bühne ziehen; die Maus wird beim
ersten Klick eingefangen (Pointer Lock), dann schiebt jede Bewegung. Am
Rechner gehen auch die Pfeiltasten oder WASD. Die erste Berührung oder Taste
startet die Runde.

Gerechnet wird in festen Schritten von 11 ms; die Hand zählt alle drei
Schritte (33 ms). Aufgezeichnet wird, wohin der Finger das Ende zieht
(`a`, `b`, Millimeter, im vollen Takt: `eingabe: "ab"`) und wie es endete
(`c`: 1 eingeholt, 2 nass): Gegner im selben Estrich ziehen als blasse
Punkte mit Namen mit, und ein angeschauter Lauf legt mit seiner Saat und
derselben Hand dieselbe Schnur Schritt für Schritt neu, mit demselben
Feuerwerk und denselben Klängen; erst nach dem Erlöschen kommt die Tafel.
Der eingebaute Pilot (`pilotZiel`) folgt dem Weg und probiert vor jeder
Tropfstelle im Kopf, mit wie vielen Schlaufen er durchkommt – für die
Vorführung und die Prüfung. Die Tafel zeigt «Deine Punkte», darunter die
Rechnung (Weite, Feuerwerk, zusammen), den Grund («Der Funke hat das Ende
eingeholt», «Der Funke ist im Nassen erloschen») und die Sekunden.

**Das Bild.** Gemalt wird alles im Licht des Funkens; darüber liegt die
Nacht, nur um den Funken offen. Was hinter einer Kiste liegt, deckt die
Nacht wieder zu: harte Schatten, die mit dem Flackern zittern (je Kiste ein
Vieleck von ihrer Rückseite weg, in einer Lichtkarte von 1,28 m, die je
Bild 1:1 aufs Bild kommt – keine Vollbild-Ebene). Vorgemalt sind der Boden
(ein Stück von 64 cm, das sich wiederholt), jedes Gerümpel, Feuerwerk,
Kerze, Zettel und die Lichter. Tropfringe, goldene Ringe, Kerzenringe und
Zettel liegen über der Nacht, damit man sie vorausplanen kann. Klänge
(`zuendschnur.*`): Zischen der Lunte und Regen als Kulissen, Tropfen,
Zünden, Knistern, Knall, Kerze, Verpuffen und das Nasswerden.

### Schattentheater (Dezember 2026)

**Schattentheater** (`schattentheater.js`, `shadowPlay`, Fassung `s1`,
Einheit «Meter») – ein Dachboden bei Nacht, von vorn (2D-Canvas): Bretter
und Sparren, ein Dachfenster mit dem Mond und seinem kalten Strahl, an
einer Leine ein Leintuch mit Falten und Klammern, davor ein Tisch mit einer
flackernden Kerze. Auf dem Tisch stehen Dinge als dunkle Umrisse (Kisten,
Koffer, Bücher, Hocker, Kaktus, Gabeln im Glas, eine Flasche, eine Laterne
an der Schnur, eine schleichende Katze), und ihre Schatten fallen gross und
weich aufs Tuch. Eine Regel: **Schieb die Kerze, und die Schatten wandern.
Der kleine Schattenmann geht von selbst auf den Schatten – schliess die
Lücken, bevor er hinkommt.** Gezählt werden die Meter, die er geht.

**Die Geometrie.** Jedes Ding hat eine Tiefe k = D/d (Abstand Kerze–Tuch
durch Abstand Kerze–Ding): Dinge an der Wand haben k = 1, ihr Schatten
steht still; je näher ein Ding an der Kerze, desto grösser k. Ein Punkt
(x, y) des Dings landet bei x_s = L + (x − L)·k, y_s = y·k (L: wo die
Kerze steht, auf Tischhöhe). Vereinfacht, damit es lesbar bleibt: Die
Kerze steht fest in Wandkoordinaten (die Welt steht still, solange sie
still steht – man sieht eine Lücke zugehen), und die Höhen hängen nur an
k, nicht an L. Darum wirken Dinge nur seitlich: Brücken schiebt man unter
die Lücke, Stufen vor die hohe Wand, Stacheln auf den Sockel, die Laterne
über die Mulde. Die Kerze darf höchstens 1,6 hinter und 5 vor dem Mann
stehen (`U_MIN`, `U_MAX`), sie folgt dem Finger mit 12 Einheiten je
Sekunde (`KERZE_V`), den Tasten mit 6 (`TASTE_V`). Der Finger schiebt
relativ, irgendwo auf der Bühne, 1:1 auf dem Tuch gemessen.

**Der Mann.** Er geht von selbst, anfangs 1,6 Einheiten je Sekunde (`V0`),
dann jede Sekunde etwas schneller (`BESCHL` 0,03), höchstens 3,8 (`VMAX`);
10 Einheiten sind 3 Meter (`METER`). Er steigt Stufen bis 0,5 hoch
(`STUFE`), fällt, wo kein Schatten unter ihm ist, und landet, wenn einer
herankommt. Er verschwindet, wenn er ins Licht fällt (mehr als 1 unter
seinem Weg, `FALL`), an eine Wand höher als eine Stufe stösst, in Stacheln
tritt oder mit dem Kopf (Grösse 1, `KOERPER`) an eine hängende Laterne
stösst.

**Die Welt.** Sie kommt aus der Saat (`LernappZufall`) und ist für alle
gleich. Zuerst der Weg, dann die Dinge: Für jedes Stück wählt der Bau eine
Kerzenstelle, die von der vorigen aus bei begrenzter Kerzengeschwindigkeit
erreichbar ist, die man verschieben muss (stehen lassen scheitert) und von
der aus die Dinge so stehen, dass ihr Schatten genau dorthin fällt. Ein
Probelauf prüft jedes Stück (mit kleinen Abweichungen von der Ideal-Linie),
sonst wird es neu gebaut, nach fünf Versuchen kommt ein freies Stück. Die
ersten acht Stücke sind in jeder Welt gleich: drei Lücken mit Brücken an
der Wand, ein Fall, eine Stufe, eine Lücke, die Stacheln, eine Lücke; dann
Laterne, Doppellücke, Flasche und Katze. Jede neue Art wird einmal auf dem
Tuch angesagt (mit einer Harfe). Wo der Boden fehlt, zeigen Lichtpunkte die
Lücke; gefährliche Dinge, die noch nicht weggeschoben sind, glimmen rot.
Danach mischt der Bau die Arten (nie dieselbe besondere zweimal hinter
einander).

**Die Kurve.** Die ersten drei Stücke sind ruhig (Brücken nah an der Wand,
k 1,3 bis 1,4, viel Platz), bis zum 13. Stück steigt die Schwere rasch
(`schwer`), danach wird es noch einmal enger, kürzer und schneller
(`ueber`, bis zum 31. Stück): Die Pausen zwischen den Stücken schrumpfen
von gut 5,5 auf rund 2 Einheiten, die Brücken kommen näher an die Kerze
(k bis 2,4), das Fenster, in dem die Kerze richtig steht, schrumpft auf
rund ein Fünftel. Ausgespielt mit nachgebildeten Spielern (sehen 5,2 Einheiten
voraus, Bedenkzeit, erster Griff daneben, Zittern, je 9 Welten, Mitte):
fein (0,35 s) 50 Meter in 66 s, grob (0,65 s) 28 Meter in 43 s, Neuling
(0,9 s) 21 Meter in 34 s – keiner scheitert vor dem dritten Stück. Wer
nichts tut, fällt nach gut vier Sekunden ins erste Loch; die Kerze ganz
links oder rechts kommt nicht über das zweite Stück. Der Pilot geht in
150 s rund 146 Meter.

**Die Steuerung.** Finger oder Maus (gedrückt) irgendwo auf der Bühne
ziehen; A oder Pfeil links, D oder Pfeil rechts schieben, solange sie
gedrückt sind. Der erste Druck startet. Wer noch kaum gespielt hat, sieht
bei den ersten vier Stücken einen pulsierenden Ring auf dem Tisch, wohin
die Kerze gehört.

Gerechnet wird in festen Schritten von 1/120 s. Aufgezeichnet werden die
Kerze (`a`, Hundertstel, in voller Rate), die Höhe des Manns (`b`) und
`c`: 1 fällt, 2 verschwunden, dazu 4 × Grund (1 Licht, 2 Wand, 3
Stacheln, 4 Kopf). Gegner gehen als blasse Kerzen mit Namen mit; ein
angeschauter Lauf baut mit seiner Saat dieselbe Welt, und Kerze und Mann
stehen Bild für Bild dort, wo sie waren. Der eingebaute Pilot (`pilot`)
folgt der Ideal-Linie des Baus – für die Vorführung und die Prüfung. Die
Tafel zeigt «Deine Meter» und darunter, wie es endete und wie lange er
ging.

**Das Bild.** Dach, Tuch mit Falten, Leine, Klammern und Tisch sind eine
vorgemalte Kachel (12 Einheiten breit), Kerzenschein, Flamme, Mondhof,
Fenster und Mondstrahl vorgemalte Scheine. Die Schatten sind einfache
Pfade ohne Filter: ein Rand je Tiefe als breiter, blasser Strich (der
Halbschatten wird mit k breiter), darüber eine Füllung. Das Licht flackert
(die Dunkelheit um die Kerze atmet mit), Staub tanzt im Schein, der
Mondstrahl fällt schräg übers Tuch. Hochkant hat das Dach zwei Fenster je
Kachel, damit stets eins im Bild ist. Zwölf Klänge aus vorhandenen: das
Losgehen, das Knistern der Kerze, der Wind unterm Dach, die Schritte (je
schneller, desto lauter) als Schleifen; ein Holzklotz für jede Stufe, ein
sanftes Landen, eine Marimba je geschafftes Stück (eine Leiter hinauf), die
Harfe für Neues und je ein Klang für Licht, Wand, Stacheln und Kopf.

Prüfung 4g87: Vor dem Start steht die Regel; der Pilot geht im Spiel in
vier Welten eine Minute, zweimal gleich; wer nichts tut, scheitert am
ersten Loch; die ersten acht Stücke sind in jeder Welt gleich, Neues wird
genau einmal angesagt, die Pausen schrumpfen, Tempo und Schwere steigen;
die Kerze ganz am Rand oder blind kommt kaum weiter; schnelle Spieler kommen
klar weiter als langsame, und auch die langsamsten schaffen die ersten
Stücke; Tasten und Finger schieben wie beschrieben; die Tafel zeigt Meter
und Grund; ein eigener Lauf wird hinterlegt (Fassung s1) und läuft
angeschaut genau gleich, mit denselben Dingen und ihrem Klang.

### Laternenanzünder (Dezember 2026)

**Laternenanzünder** (`laternenanzuender.js`, `lampLighter`, Fassung `a1`,
Einheit «Punkte») – Heiligabend in der Altstadt, seitlich gesehen
(2D-Canvas): Fachwerk- und Bürgerhäuser mit Schwibbögen, Sternen und
Vorhängen in den Fenstern, Kränze an den Türen, Ladenfenster mit Namen,
viel Schnee auf den Dächern und Eiszapfen an der Traufe, dahinter eine
zweite Häuserreihe mit dem Münster. Ein Laternenanzünder fährt auf einem
alten Velo von selbst nach rechts, mit einer langen Stange, an deren Spitze
eine Flamme brennt. Eine Regel: **Die Flamme folgt dem Finger hinauf und
hinunter. Berührt sie einen Docht, brennt die Laterne – stösst die Stange
irgendwo an, bricht sie.**

**Die Stange.** Die Hand sitzt vor dem Lenker (`HAND_X` 0,42 m, 1,62 m
über der Strasse), die Spitze 3,15 m davor (`SPITZE`), zwischen 0,7 und
4,9 m hoch (`TIP_MIN`, `TIP_MAX`). Sie hängt an einer Feder (13 rad/s,
Dämpfung 0,58, `OM`, `ZETA`): Sie folgt dem Finger weich, mit einem kleinen
Nachschwingen – wer ruckt, schwingt über. Angestossen wird mit einer Spitze
von 0,09 m (`R_TIP`). **Laternen:** Kommt die Flamme bis auf 0,4 m an den
Docht (später 0,27 m, `R0`, `R1`), brennt sie – ein gestrichelter Ring um
jede dunkle Laterne zeigt genau diesen Abstand. Jede zählt einen Punkt, der
Stern auf dem Christbaum fünf (`STERN`). Eine verpasste Laterne kostet
nichts, aber die Strecke um sie bleibt dunkel: Die Hindernisse dort sieht
man nur noch als Schattenriss vor den Fenstern – nie ganz unsichtbar.
**Hindernisse:** Wirtshausschilder, Balkone (Lauben), Erker und Fahnen
hängen von oben und reichen bis an die Hauswand hinauf; Brunnen, Schneemänner
und Tannen stehen auf der Strasse; Wäscheleinen, Girlanden und Tannenäste
spannen sich quer über die Gasse. Was gemalt ist, ist so gross wie das, was
zählt, oder grösser – nie kleiner.

**Die Gasse.** Das Velo fährt die ersten 30 m 4,4 m/s (`V0`, `V_AB`), dann
gleichmässig schneller bis 9,2 m/s bei 620 m (`V1`, `V_BIS`), danach
langsamer weiter bis 10,8 m/s bei 1500 m (`V2`, `V_BIS2`). Die Gasse kommt
in Abschnitten zu sechs Laternen (`PRO`), in festem Takt: zuerst ein
Abschnitt ohne Hindernisse, im ersten nur Wirtshausschilder, im zweiten nur
Wäscheleinen und Girlanden, jeder achte ab dem dritten ein
**Weihnachtsmarkt** (unter den Lichterketten der Stände durch, die Laternen
hängen tief, am Ende ein Christbaum mit dem Stern oben), jeder achte ab dem
fünften das **Stadttor** (die Laterne hängt im Gewölbe, darüber die Decke),
jeder achte ab dem siebten der **Föhn** (Böen drücken die Spitze um
0,3 bis 0,59 m hinunter; man sieht sie als Schneeschlieren kommen und hört sie).
Jedes Neue kommt zuerst allein und wird oben angesagt («Wirtshausschilder –
unten durch», «Wäscheleinen und Girlanden», «Weihnachtsmarkt: …, oben der
Stern, +5», «Balkone, Erker, Brunnen», «Das Stadttor – …», «Föhn! …»).
Über 14 Abschnitte (`Q_BIS`) wird es eng: Die Laternen rücken von 7,4 auf
4,3 m zusammen, der Weg der Flamme darf steiler werden (1,25 → 3,9 m/s),
die Luft um ihn schrumpft von 0,8 auf 0,32 m, der Ring von 0,4 auf 0,27 m.
Zuerst wird der Weg der Flamme gewürfelt, dann die Hindernisse darum
herum – so ist jede Gasse lösbar. Mit dem Weg wird es Nacht: hell bis
110 m, dunkel ab 470 m (`HELL_BIS`, `NACHT_AB`). `LernappZufall` würfelt
alles aus der Saat und der Nummer des Abschnitts – hochkant und quer
dieselbe Gasse.

Ausgespielt mit nachgebildeten Spielern (je 40 Gassen; sie sehen den Weg
voraus, reagieren um `verzug` verspätet und irren um bis zu `fehler`
Meter): gut (60 ms, 0,1 m): Mitte 648 m, 119 Punkte, 17 Abschnitte in 99 s;
mittel (100 ms, 0,16 m): 559 m, 97 Punkte in 90 s; neu (160 ms, 0,24 m):
482 m, 72 Punkte in 76 s; schlecht (220 ms, 0,32 m): acht Abschnitte in
65 s. Gestürzt wird an allem, nicht an einer Art. Der Pilot kommt in zwölf
Gassen bis 2735 m (92 Abschnitte).

**Die Steuerung.** Am Telefon den Finger irgendwo hinlegen und hinauf- oder
hinunterziehen: Die Flamme folgt relativ (die Hand verdeckt nichts; oben und
unten fasst der Finger neu). Am Rechner folgt sie der Maus; ein Klick
startet und fängt den Zeiger (Pointer Lock) – dann zählt nur noch, wie weit
die Maus fährt. Pfeile ↑ ↓ gehen auch; Leertaste oder Enter starten.

Gerechnet wird in festen Schritten von 11 ms; der Finger zählt alle drei
Schritte (33 ms). Aufgezeichnet wird, wie weit das Velo ist (`a`,
Dezimeter), wo die Spitze ist (`b`, Zentimeter) und wohin der Finger will
(`c`: Promille der Höhe mal 8, dazu 1, wenn er liegt, und 4 am Ende): Gegner
in derselben Gasse fahren als blasse Velos mit Namen mit, und ein
angeschauter Lauf baut mit seiner Saat dieselbe Gasse und fährt sie genau
nach, mit denselben Laternen, Böen und Klängen; erst nach dem Sturz kommt
die Tafel. Der eingebaute Pilot fährt dem Weg nach – für die Vorführung und
die Prüfung. Die Tafel zeigt «Deine Punkte», mit Stern darunter die
Rechnung (Laternen, Sterne × 5, zusammen), dann den Grund («Am
Wirtshausschild hängen geblieben», «In der Wäsche verfangen», …), die
Meter und wie viele Laternen dunkel blieben.

**Das Bild.** Himmel (Abendrot, das in eine Sternennacht mit Vollmond
übergeht), die hintere Häuserreihe, die Häuser der Gasse, die Marktstände
und die Hindernisse sind vorgemalt – in 20 Stufen der Nacht – und werden
nur verschoben, 1:1 aufgelegt. Hindernisse gibt es zweimal vorgemalt, dunkel
und im Laternenlicht, und das helle wird so stark darübergelegt, wie das
Licht dort reicht. Das Licht der Laternen, die Flamme und die Spiegelung
auf der Strasse sind kleine vorgemalte Lichtflecken, vergrössert und
addiert aufgelegt. Frisch gezeichnet werden nur der Fahrer (Knie, Pedale,
Speichen), die Stange, die Flamme, Funken und Splitter, der Schnee (30
Flocken mit «weniger Bewegung», 80 hochkant, 120 quer), die Böen und die
Ansage. Hochkant liegt unter der Strasse eine nasse Fahrbahn: Dort ist Platz
für den Finger. Neun Klänge aus vorhandenen: Fahrt im Schnee, das Knistern
der Flamme und der Föhn (Kulissen), der Start, das Zünden, das Dunkelbleiben,
der Stern, die Böe und das Brechen der Stange.

Prüfung 4g86: Vor dem Start steht die Regel in einem Satz; der Pilot kommt
im Spiel in vier Gassen bis 400 m und bricht danach an einem Hindernis,
zweimal gleich und quer wie hoch, und am Kern in zwölf Gassen bis 1500 m,
ohne eine Laterne zu verpassen; die Abschnitte folgen dem Takt (erst nichts,
dann nur Schilder, nur Leinen und Girlanden, Markt mit Stern, Tor mit der
Laterne im Gewölbe, Föhn ohne Hindernisse, vorher keine Böe), die Gasse
wird enger, schneller und dunkler; Zünden, Verpassen, Anstossen, darunter
durch und die Böe wirken am Kern wie beschrieben; genaue Spieler kommen
klar weiter als ungenaue, auch die ungenauen überleben den Anfang, und
gestürzt wird an Verschiedenem; Finger, Pfeiltasten und Maus heben und
senken die Spitze, die Seite rollt nicht, der Satz geht weg; die Tafel
zeigt Laternen, Sterne × 5 und zusammen, Grund, Meter und dunkle Laternen;
ein eigener Lauf wird hinterlegt (Fassung a1) und läuft angeschaut genau
gleich – zweimal –, mit denselben Laternen und ihrem Klang.

### Klavierzügler (Dezember 2026)

`klavierzuegler.js`, Seite `/klavierzuegler`, Spiel `pianoHoist`, Einheit «Punkte», Fassung `k2`.

**Regel.** Ein Balken hängt an zwei Seilen vor einem Haus, darauf steht ein
Konzertflügel auf Rollen. Der Balken steigt von selbst, immer schneller. Links
halten (linke Bildhälfte, ← oder A) hebt das linke Ende, rechts halten (→, L
oder D) das rechte, beide zusammen: Es geht rascher hinauf. Eine Neigung
bleibt, bis man gegenhält, und der Flügel rollt mit seiner Trägheit zur tiefen
Seite. Über das Ende hinaus fällt er; vor einem offenen (dunklen) Fenster fällt
er hinein. Das Vorbild der Mechanik ist der Automat «Ice Cold Beer».

**Punkte.** Jeder Meter einer, dazu die Trinkgelder: In jedem fünften Stockwerk
winkt im goldenen Fenster die Kundschaft. Eine Lieferung bringt 10 + bis zu 20
für das Tempo (1,25 weniger je Sekunde seit der letzten) + 2 je Lieferung davor
(höchstens 10 davon). Was es gerade gäbe, steht über dem Fenster. Dann steht
der Balken 1,25 s still, und am Haken kommt der nächste
Flügel – immer wieder ein Flügel, seit der Fassung `k2` nichts anderes mehr.

**Der Wind** (`B_AN`, `B_WEHT`, `BOEE`) will Gegensteuer. 1,3 s vorher rauscht
es, Laub und Streifen ziehen von der Seite herein; dann weht er 3 s lang mit 1,6
bis 2,3 m/s² (je höher, je stärker) und schwillt dabei an und ab. Wer nichts tut,
rollt unten 2,2 m weit, oben vom Balken; rund ¼ s Gegenzug hält den Flügel, und
danach will der Balken wieder gerade gestellt sein. Die Wimpel unter dem Balken
zeigen Richtung und Stärke, Vorhänge und Seile wehen mit, die Zügelmänner stemmen
sich dagegen, und dem Flügel fliegen die Notenblätter davon.

**Die Welt** (`stockBauen`): Stockwerke zu 3,6 m mit zwei, drei oder vier
Fenstern. Der Bau sucht zuerst den Weg: Aus allen Mustern offener Fenster
kommen nur die in Frage, deren Lücke breit genug ist (1,25 m, später 0,56 m)
und in der Zeit bis dorthin erreichbar (`reich`). Bevorzugt wird, was zum
Rollen zwingt, und wo lange nichts offen stand – sitzen bleiben lohnt nirgends.
Alles Neue kommt allein und an fester Stelle:

| Stockwerk | Neu | bei einem guten Lauf nach |
| --- | --- | --- |
| 2 | ein offenes Fenster in der Mitte | 4 s |
| 5 | das goldene Fenster | 12 s |
| 8 | Rollläden, die im Takt auf- und zugehen (sie klappern vorher) | 19 s |
| 11 | Terrasse, zweites Haus; die erste Böe – im 12. steht darum nichts offen, im 13. beide Ecken | 28 s |
| 21 | drittes Haus; ein Seil knarrt 1,2 s und gibt dann 85 cm nach | 53 s |
| 31, 41, 51 | viertes bis sechstes Haus | 76, 95, 113 s |

**Schwierigkeit.** Tempo 0,95 m/s unten, 1,45 bei 60 m, 2,8 bei 200 m, 4,8 bei
300 m, danach weiter bis 14. Gemessen mit nachgebildeten Spielern (je 200 bis
400 Läufe, sie sehen 0,22–0,3 s verspätet, schätzen daneben und schauen verschieden weit
voraus), 10. / 50. / 90. Perzentil:

| Spieler | Sekunden | Punkte |
| --- | --- | --- |
| Neuling | 5 / 17 / 30 | 8 / 33 / 61 |
| geübt | 16 / 38 / 103 | 41 / 81 / 384 |
| Könner | 46 / 130 / 159 | 103 / 700 / 1173 |
| Pilot (ohne Verzug) | 170 / 183 / 205 | 902 / 1088 / 1550 |

Nichts tun endet nach 8 s im 2. Stock (8 Punkte), eine Seite halten nach 2 s,
beide halten nach 3 s, wildes Drücken nach 4 s (höchstens 19 Punkte). Wer den
Flügel an irgendeiner Stelle festhalten könnte, käme im besten Haus auf 116, im
mittleren auf 51 – und müsste sich dafür gegen jede Böe stemmen.

**Fairness.** Vor einem Fenster zählt die Mitte des Flügels; sie muss 10 cm
innerhalb des Rahmens stehen, damit er fällt, beim goldenen darf sie 6 cm
ausserhalb sein. Das Auge der Kamera steht immer auf der Höhe des Balkens und
folgt dem Flügel seitwärts: Dort liegen Flügel und Fenster im Bild genau
hintereinander, und verschieben kann sich nur, was weiter oben oder tiefer im
Zimmer ist. Gegenhalten über die Waagrechte rastet 70 ms ein, und die
Wasserwaage in der Mitte leuchtet. Ein Tipp, der zwischen zwei Schritten
beginnt und endet, zählt trotzdem.

**Das Bild.** WebGL 2 ohne Bibliothek: Alles ist ein und dieselbe Sorte Ecken
(28 Byte: Ort, Normale, Farbe, Muster, dazu wie sehr es leuchtet, glänzt, weht
oder wiegt). Jedes Stockwerk ist ein Netz mit echten Zimmern (2,3 m tief) und
wird mit zwei Aufrufen gezeichnet; gebaut wird es im Voraus, je Bild ein
Fenster (`stockSchritte`), damit nichts ruckelt. 24 Muster zu 512 × 512 – Stein,
Tapeten, 16 Papierleute, Schilder, Funken – malt `musterMalen` beim Laden auf
eine 2D-Leinwand. Ein Licht wandert mit den Laternen am Balken durch die
Zimmer, der Schatten von Balken und Flügel fällt über die Fassade (flachgedrückt,
mit Schablone). Sechs Häuser haben je eigene Wände, Himmel und Wetter; dazwischen
wird über neun Meter gemischt. Kommen die Bilder zu langsam, sinkt die Auflösung
(`gueteTakt`). Ohne WebGL 2 zeichnet `maleFlach` dieselbe Welt flach
(`?ohnegl` zum Ausprobieren).

**Klang.** Der Balken ist die Klaviatur: Beim Rollen klimpert der Flügel an
jeder Fuge, links tief, rechts hoch (pentatonisch). Abgeliefert setzt sich die
Kundschaft gleich hin und spielt ein paar Takte, bis der nächste Flügel aufsetzt
– sechs Stücke im Wechsel (`STUECKE`: «Für Elise», Flohwalzer, Türkischer
Marsch, «Sonata facile», zwei Läufe), auf denselben Saiten. Beim Absturz
klingen alle Saiten auf einmal.

**Aufzeichnung.** Gerechnet wird in Schritten von 11 ms, gezogen auf den Schritt
genau. Eine Probe (33 ms) fasst drei Schritte: `c` hält für jeden links (1) und
rechts (2) als Bits, dazu 64, wenn hier Schluss war; `a` und `b` sind der Ort des
Flügels in Zentimetern. Beim Zuschauen entsteht der Lauf aus Saat und `c` neu.

**Prüfung.** Block 4g88 in `scripts/check-spiele.mjs`: Pilot in festen Häusern,
gleiche Saat = gleicher Lauf, Neues an fester Stelle, immer ein Weg, Kurve,
Seile und Rollen, Wind (angesagt, spürbar, zu halten) und Seilruck, vier Spielerstufen, Gegenproben, Finger,
Tasten und Maus, Tafel, Bild ohne WebGL, Aufzeichnung und zweimal Zuschauen.

### Trychler (Dezember 2026)

**Trychler** (`trychler.js`, `bellRinger`, Fassung `t1`, Einheit «Punkte») –
Altjahrswoche im Haslital, von oben: Ein Trychler zieht mit der schweren
Treichel durch die Nacht und vertreibt die Geister. Eine Regel: **Der Finger
führt den Trychler, die Glocke schwingt am Lederriemen hinterher. Nur eine
schnelle Glocke vertreibt Geister – lass dich nicht berühren.**

**Die Glocke.** Arm und Riemen federn (`ARM`, `LRUHE`), der Riemen hält sie
bei 17 Einheiten (`L0`; der Platz misst 100 × 160) und lenkt ihren Schwung in
den Bogen um (`UMLENK`), und jeder Ruck des Trychlers gibt ihr einen
Gegenschwung mit (`WURF`): Ein kurzer Ruck hin und zurück reisst sie kräftig
herum. Ab Tempo 70 vertreibt sie (`SCHNELL`) – dann glüht sie, zieht eine
Sichel durch die Luft und schlägt an. Es zählt ihr Tempo über den Boden und
gegen den Trychler, hinterherziehen reicht also nicht. Jeder Treffer nimmt
ihr 13 % (`BREMSE`). Der n-te Geist im selben Schwung zählt n Punkte
(«+1 +2 +3» am Ort, das Hackbrett steigt mit); ein Schwung endet, wenn die
Glocke langsam wird, umkehrt oder einmal ganz herum ist. Wer immer in
dieselbe Richtung dreht, dem wickelt sich der Riemen um den Leib: Nach 1,2
freien Umdrehungen (`FREI`) wird er mit jeder weiteren 5,4 Einheiten kürzer,
und ganz aufgewickelt steckt man 1,1 s fest (`WIRR_MS`). Andersherum geht er
dreimal so schnell wieder auf.

**Die Geister** (`ARTEN`) kommen von den Rändern, jede Art zuerst allein und
immer zur selben Zeit: Irrlichter (0,5 s, langsam, in Reihen und Ketten –
Futter für weite Schwünge), Holzmasken (16 s – sie lauern ausser Reichweite,
weichen der Glocke aus und stossen zu, wenn sie auf der falschen Seite ist),
die Schnabelgeiss (28 s – bleibt stehen, zielt mit einer Linie im Schnee,
schiesst vor und ist dann ausser Atem), ein Rudel Nachthunde (39 s) und der
Bozen (48 s – gross, wirft die Glocke zurück; er braucht vollen Schwung oder
zwei Treffer und zählt dreifach). Von der 63. Sekunde an kommen Wellen aus
dem Topf, zuerst alle 5 s, je Sekunde 27 ms früher bis alle 1,5 s (`DICHT`,
`DICHT_JE`, `DICHT_MIN`), und alle 26 s wächst jede Welle; dazu werden alle
Arten mit der Zeit schneller (`je`), nach Mitternacht nochmals 12 %. Der Zug
wandert vom Dorfplatz an den Waldrand (27 s), in die Schlucht (57 s) und auf
den Kirchplatz um Mitternacht (90 s, `ORTE`); von 60 bis 78 und von 104 bis
118 s liegt Nebel (`NEBEL`), in dem man nur sieht, was nah am Licht ist oder
was eine Klangwelle gerade aufreisst.

Ausgespielt mit nachgebildeten Spielern (je 40 Nächte, Zeit und Punkte im
Mittel): ungeübt 23 s und 13, geübt 40 s und 30, gut 62 s und 64, der
eingebaute Pilot 127 s und 268 (höchstens knapp drei Minuten). Dumme Hände
scheitern früh: stehen bleiben 6 s, enge Kreise 13 s, weite 8 s, rütteln 8 s,
im Kreis rennen 14 s.

**Die Steuerung.** Der Finger liegt irgendwo und führt den Trychler um
seinen Weg, etwas verstärkt (`verstaerkung`: 1,65-mal, auf grossen Geräten
mindestens 0,27 Einheiten je Pixel); am Rand kehrt er sofort um, man muss
nie nachgreifen. Die Maus zeigt, wohin er läuft; Pfeile und WASD laufen im
Bild. Er rennt höchstens 135 Einheiten je Sekunde (`VMAX`, für alle gleich).
Neulinge (die ersten drei Runden) lesen kurze Hinweise am Ort.

Gerechnet wird in festen Schritten von 33 ms (je vier Teilschritte für den
Riemen), nur mit Grundrechenarten und Wurzeln. Der Plan der Nacht kommt aus
der Saat (`LernappZufall`) und hängt an der Spielzeit, nie daran, wie jemand
spielt. Aufgezeichnet wird je Schritt nur, wohin der Finger führt (`a`, `b`
in Viertel-Einheiten, `c` = 1 am Schluss); wer zuschaut, sieht den Lauf neu
entstehen, Glocke und jeder Geist auf die Stelle genau. Fürs Bild rechnet
`kern.vorschau` vom letzten Schritt bis zu diesem Bild weiter – jede Eingabe
wirkt im selben Bild. Die Tafel zeigt die Punkte, darunter Geister, Bozen × 3
und was mehrere im selben Schwung dazugaben, wer ihn erwischt hat, Sekunden
und den besten Schwung.

**Das Bild** ist ein Holzschnitt, der lebt. Unten liegt eine WebGL-Leinwand
mit einem einzigen Programm (`SCHNITT_FS`): Der Schnee besteht aus
gestochenen Linien, im Licht dünner, im Dunkeln dicker; jeder Schlag fährt
als Klangwelle hindurch, verbiegt Linien, Häuser und Berge und reisst den
Nebel auf; der nächste Ort kommt als Ring aus der Glocke. Darüber malt eine
2D-Leinwand Figuren (vorgemalte Bilder), Fackeln, Sichel, Riemen, Schnee und
Zahlen. Die Bilder der nächsten Orte entstehen in Häppchen von 2,5 ms
während des Spiels; der Zug wandert erst weiter, wenn sein Ort fertig ist.
Ein Regler (`gueteTakt`) malt den Holzschnitt gröber, dann auch die Figuren,
wenn die Bilder zu lange brauchen – und wieder fein, wenn das nichts bringt.
Ohne WebGL (oder ohne Grafikchip) liegt unten dasselbe als gemaltes Bild
(`grundMalen`), und ein zweites, hell beleuchtetes scheint um den Trychler
und in den Klangwellen durch. Vor dem Start zieht hinter
dem Satz schon ein Trychler durch die Nacht; der erste Tipp fegt seine
Geister weg. Im Querformat liegt die Welt gedreht im Bild, der Lauf ist
derselbe. Vierzehn Klänge aus vorhandenen: Glocke, Hackbrett, Verpuffen,
Atem am Rand, Klack der Maske, Holzblock für den Schnabel, Donner für den
Bozen, Wind und Schritte.

Prüfung 4g89: Der Pilot spielt vier feste Nächte vierzig Sekunden, dieselbe
gibt denselben Lauf, hoch wie quer; wer nichts tut, wird vom ersten Irrlicht
geholt; in zwölf Nächten kommt jede Art zuerst allein und zur selben Zeit;
die ruhende Glocke vertreibt nicht, ein Ruck macht sie schnell, drei im
selben Schwung zählen 1 + 2 + 3, stures Drehen wickelt den Riemen auf;
Kreisen, Rütteln und Rennen scheitern früh, gute Spieler kommen klar weiter
als ungeübte; Finger, Pfeile und Maus führen den Trychler; die Tafel rechnet
richtig; ohne WebGL läuft dieselbe Runde; ein eigener Lauf, zweimal
angeschaut, ist auf die Stelle genau derselbe.

### Apfelschuss (Dezember 2026)

Ein altes Schweizer Reiseplakat, das lebt: Tell kniet mit der Armbrust auf dem
Marktplatz von Altdorf, Walter und Hedwig werfen Äpfel hoch. Zurückziehen,
zielen, loslassen – **fällt ein Apfel zu Boden, ist die Runde vorbei**
(`apfelschuss.js`, Kennung `appleShot`, Einheit «Punkte»).

**Steuerung.** Wie eine Schleuder, auf jedem Gerät gleich: irgendwo aufsetzen,
zurückziehen, loslassen. Der Zug gibt Richtung und Kraft (nichts bis 9
CSS-Pixel, voll nach 66; wer weiter zieht, zielt feiner). Tasten: ← → drehen
(0,7 rad/s, gehalten nach 0,45 s 3,4), die Leertaste spannt in 0,26 s,
loslassen schiesst. Der Bolzen fliegt sichtbar (27 m/s, halb gezogen
langsamer) und fällt ein wenig: vorhalten. Nachladen 0,3 s; wer vorher
loslässt, schiesst, sobald der Bolzen liegt. Eine gepunktete Linie zeigt den
Anfang der Bahn – 6 m weit im ersten Abschnitt, später noch 2,6.

**Punkte.** Der erste Apfel eines Bolzens zählt 1, der zweite 2, der dritte 3:
Zwei auf einer Linie geben 3, drei 6, vier 10. Solche Linien sind kein
Zufall: `linie()` legt zuerst den Schuss fest (wann, wohin) und dann die
Würfe durch die Punkte, an denen der Bolzen vorbeikommt; `offen()` misst, wie
lange sie steht (im Mittel anfangs 0,9 s, spät 0,5 s, nie unter 0,1 s). Der
goldene Apfel gibt 5 dazu und darf fallen. Der Schuss gibt 10, 15, 20 …
Unter der Zahl auf der Tafel steht die Rechnung.

**Der Ablauf** ist fest (`PLAN`), gewürfelt ist, was darin fliegt; je Abschnitt
6–8 s, alles Neue zuerst allein und mit einer kurzen Ansage:

| Akt | Plakat | Abschnitte |
| --- | --- | --- |
| 1 | Altdorf, Gold | einzelne Äpfel, Paare, Hedwig wirft mit, ein ganzer Korb von der Wippe, **Der Schuss** |
| 2 | Abend | der goldene Apfel, Steine (der Bolzen prallt ab), das rollende Fass, gemischt, **Der Schuss** |
| 3 | Nacht | Wind, Pechtöpfe (nicht treffen!), das pendelnde Wirtshausschild, gemischt, **Der Schuss** |
| 4 | Föhn | Würfe aus den Lauben, dreimal gemischt (immer mit Wind), **Der Schuss** |
| 5 … | Schnee, Nordlicht, Morgen, dann von vorn ab Abend | viermal gemischt (drei, dann vier Dinge auf einmal), **Der Schuss** |

**Der Schuss.** Es wird still, das Plakat hat nur noch zwei Farben, Walter
steht mit dem Apfel auf dem Kopf vor der Linde. Ein Bolzen, neun Sekunden,
und die Hand zittert (zwei Schwingungen, 1,9° beim ersten, höchstens 4,4°;
nach 4,5 s mehr). Er steht jedes Mal weiter weg (6,5 bis 8,1 m), der Apfel wird
kleiner, ab dem dritten wippt er auf einem Fass. Daneben beendet die Runde; kommt
der Bolzen zu tief, springt Walter zur Seite, und er steckt im Stamm –
verletzt wird niemand.

**Die Kurve** (`schwere(k)`, 0 im zweiten Abschnitt, 1 im elften, höchstens 3):
Fallen 4,3 → 7,6 → 13 m/s², Halbmesser der Äpfel 50 → 41 → 34 cm, Äpfel je
Sekunde 0,5 → 1,2 → 2,1. Nachgebildete Spieler (sehen Neues 0,23–0,34 s
später, zielen auf 1,9–5,5° genau, 60 Läufe je Stufe, in der
Mitte der Reihe, in Klammern acht von zehn Läufen):

| | Zeit | Punkte | Äpfel je Bolzen |
| --- | --- | --- | --- |
| Neuling | 19 s (13–24) | 15 | 0,9 |
| Geübt | 60 s (34–91) | 107 | 1,3 |
| Könner | 112 s (75–145) | 217 | 1,4 |
| Pilot, der alles sieht | 192 s, nie über 320 | 507 | 1,6 |

Nichts tun endet nach 4 s mit 0 Punkten, blind schiessen nach 7–10 s mit 1–4.

**Fairness.** Ein Stein oder ein Pechtopf fliegt nie durch eine Linie, solange
sie offen steht (`imWeg`). Jeder Wurf ist zu sehen, bevor er kommt: Die Hand
holt 0,4 s aus, der Mehlsack fällt auf die Wippe, das Schild kommt in einer
Sekunde herunter. Fällt ein Apfel tief, zieht sich sein Schatten zusammen,
ein Ring blinkt am Boden, und das Volk raunt. Vor Dem Schuss wartet das Spiel,
bis der Himmel leer ist.

**Das Bild.** Flache Farben wie in einer Lithografie, sieben Plakate mit je
eigener Palette (`PLAKATE`), Rot gehört den Äpfeln. Wechselt die Stimmung,
läuft das neue Plakat als Kreis aus dem getroffenen Apfel; ist die Runde aus,
verliert das Blatt seine Farben vom gefallenen Apfel aus. Ab drei Äpfeln mit
einem Bolzen hält die Zeit kurz den Atem an (nur fürs Auge: Gerechnet wird in
denselben Schritten). Vor dem Start führt sich das Spiel selbst vor.

**Flüssig.** Jedes Plakat wird einmal gemalt, in rund 50 kleinen Stücken über
viele Bilder verteilt (`malTakt`, höchstens 3 ms je Bild, und immer schon
bevor es gebraucht wird), danach nur noch hingelegt. Äpfel, Steine und Töpfe
sind fertige Bilder, Teilchen kommen aus einem festen Vorrat (120), im
Kreiswechsel wird in Streifen kopiert statt maskiert. Die Auflösung regelt
`bildpunkte` (höchstens 3,4 Millionen Bildpunkte).

**Aufzeichnung.** Der Kern rechnet in Schritten von 11 ms, jede Bahn ist eine
Formel in der Zeit seit dem Abwurf. Aufgezeichnet wird alle 33 ms: a, wohin
die Armbrust zeigt (Grad), b, wie weit sie gespannt ist (0–15), c der Schuss
in diesen drei Schritten (Stärke, Richtung auf 0,1°, Schritt 1–3), 4 nach dem
Ende. Beim Zuschauen fällt jeder Schuss im selben Schritt wie damals. Die
Gegner stehen als blasse kleine Schützen hinten auf dem Platz und zielen, wie
sie gezielt haben.

**Klang.** Der Bolzen zischt davon; der getroffene Apfel platzt, als wäre er an
die Wand geworfen (`frucht` in `klang.js`): Einschlag, krachende Schale, nasses
Fleisch, Spritzer – jedes Mal ein wenig anders. Trifft derselbe Bolzen weiter,
steigt dahinter eine Saite von Apfel zu Apfel.

**Geprüft** (`scripts/check-spiele.mjs`, 4g93): Ablauf und Neues an fester
Stelle in zwölf Welten, die Kurve, der Pilot, drei Stufen nachgebildeter
Spieler, nichts tun und blind schiessen, jede Regel einzeln, Der Schuss
(getroffen, zu tief, darüber, gezögert), hoch wie quer derselbe Lauf, Finger,
Maus und Tasten, die Tafel mit Rechnung, die Aufzeichnung und zweimal
Zuschauen. Abstimmen lässt sich der Kern allein: Er steht zwischen
`// --- Kern: Anfang ---` und `// --- Kern: Ende ---` und braucht keinen Browser.

### Musketier (Dezember 2026)

**Musketier** (`musketier.js`, `musketeer`, Fassung `m2`, Einheit «Punkte»)
– ein Fechter allein gegen die ganze Garde, gemalt wie ein Plakat
(2D-Canvas): farbiges Papier, eine riesige Scheibe mit Rasterpunkten,
schwarze Tusche, dazu je Gegnerart eine einzige Signalfarbe. Auf zwei
geschwungenen Treppen kommen die Gegner von links und rechts herab, und
jeder Treffer spritzt ihre Farbe aufs Blatt, wo sie bleibt: Der Kampf malt
das Bild. Zwei Eingaben: **Links tippen (linke Bildhälfte, A, ←) sticht nach
links, rechts tippen nach rechts – aber nur, wer in Reichweite steht.**

**Der Stich.** Die Reichweite (`R` 2 m) ist auf den Boden gemalt, ihre
Spitze (`TIP` 0,32 m) leuchtet; wer in Reichweite steht, ist hell umrandet,
und der Streifen unter ihm leuchtet auf. Ein Stich trifft den vordersten auf
dieser Seite und zählt einen Punkt, ganz an der Spitze zwei – wer schnell und
genau sticht, holt fast das Doppelte. Er darf dem Gegner 80 ms vorauseilen
(`PUFFER`), im Duell 150 ms. Wer ins Leere sticht, stolpert und steht offen:
0,36 s, beim zweiten Mal innert 3,2 s schon 0,62, dann 0,95 und 1,3 s
(`STOLPER`, `KETTE`) – Hämmern scheitert darum in den ersten Sekunden. Wer
einen zu lange stehen lässt (`frist`: 1,3 s am Anfang, 0,55 s nach zwei
Minuten), wird getroffen: Ende. Der Gegner holt sichtbar aus, und in der
letzten Zeit blinkt sein Rand rot.

**Die Gegner,** jeder an Silhouette und Farbe zu erkennen, jeder zuerst
allein, langsamer und an fester Stelle (`NEU`):

- **Gardist** (blau) – ein Stich.
- **Hauptmann** (gold, gross, Federbusch; ab dem 7. Gegner, rund 9 s) – zwei
  Stiche; nach dem ersten fliegt der Federbusch.
- **Mantelträger** (violett; ab dem 15., rund 18 s) – springt nach dem ersten
  Stich mit einem Überschlag auf die andere Seite.
- **Messerwerfer** (grün; auf dem zweiten Blatt, rund 36 s) – bleibt auf der
  Treppe stehen und wirft; das Messer im richtigen Augenblick
  zurückschlagen, dann trifft es ihn selbst. Beim Ausholen leuchtet er grell
  auf, die Klinge blitzt und klingt; im Flug wirbelt sie als grosse, grell
  grüne Scheibe mit langer Spur, auf jedem Blatt gleich (`GRELL`,
  `messerFlug`). In Reichweite blinkt sie. Vom Ausholen bis in Reichweite
  vergehen immer mindestens 1,1 s, danach bleiben 0,35 s zum Zuschlagen
  (Fassung `m2`; in `m1` waren es 0,8 und 0,28 s, und man sah es kaum).
- **Schildträger** (türkis; rund 45 s) – erst offen, wenn er ausholt; vorher
  prallt der Stich ab und zählt als Fehlstich.
- **Läufer** (pink; auf dem dritten Blatt, rund 63 s) – doppelt so schnell wie
  die andern.

Die ersten zwei Male stellt ein Pinselhieb am oberen Rand jede Art mit
wenigen Worten vor (auf dem Gerät gemerkt).

**Das Duell.** Nach 22 bis 30 Gegnern (`JE_BOGEN`) springt ein Meister vom
Tor herab. In zwei Bahnen fallen Degen auf zwei Ringe; erreicht einer seinen
Ring, wird auf dieser Seite pariert. 6, 8, 10 … 14 Streiche in steigendem
Takt (`STREICHE`), jeder ein Punkt, der letzte Stich fünf dazu (`MEISTER`).
Danach ein Atemzug und ein neues Blatt: Schlosshof, Ballsaal, Dächer im
Gewitter, Wehrgang, Nebelsee, das rote Blatt – und wieder von vorn.

**Die Kurve.** Zwischen zwei Gegnern liegen am Anfang 1,02 s, nach 30 s
0,70, nach einer Minute 0,51, nach zwei 0,34, gegen 0,25 s hin (`B0`, `B1`,
`B_TAU`); im selben Mass laufen sie schneller. Dazu kommen Zwillinge im
halben Takt und mehr besondere Gegner (12 % auf dem ersten, 60 % ab dem
sechsten Blatt). **Fair:** Alles hängt an Saat und Spielzeit
(`LernappZufall`), nie an der Bildrate; nie werden zwei zugleich fällig,
zwischen zweien liegen mindestens 0,16 s (`LUECKE`); man sieht die nächsten vier bis
sechs Gegner auf beiden Treppen.

Ausgespielt mit nachgebildeten Menschen (je 60 Läufe; sie sehen nur, was im
Bild ist, reagieren verzögert, streuen und lesen Neues beim ersten Mal
langsamer): Neulinge in der Mitte 14 s und 15 Punkte, nach zehn Runden 40 s
und 59, geübt 69 s und 131, Könner 94 s und 216, die besten 147 s und 400
(längster Lauf 242 s). Nichts tun endet nach 3,9 s mit null Punkten, Hämmern
nach 4 bis 10 s mit höchstens neun.

**Das Bild.** Jedes Blatt wird einmal gemalt (Papier, Scheibe, Bauten,
Treppen, Bühne) und danach nur aufgelegt; das nächste entsteht nebenher in
kleinen Schritten, und der Wechsel ist ein Pinselhieb über den ganzen
Schirm. Kleckse trocknen nach 0,13 s in die Bühne ein. Der Nachklang
der Klinge ist mit Absicht `glocke` und nicht `hackbrett`: Jene Saite wird für
jede neue Tonhöhe erst beim Stich gerechnet und hielt das Bild an. Die Figuren sind
Gerippe aus Winkeln (`figur`, `H`), ihre Haltungen werden gemischt; der
Umhang ist eine Kette von neun Punkten, die nachschwingt. Beim Stich, der ein
Duell beendet, und beim Tod schlägt das Blatt für einen Augenblick um
(Tusche als Grund, eine Farbe) – nicht bei `prefers-reduced-motion`.

**Aufgezeichnet** werden nur die Tipps: `a` wie viele, `b` im wievielten
Schritt der letzte zum Stich wurde (+1), `c` seine Seite (1 links, 2 rechts,
dazu 10 am Ende). Beim Zuschauen entsteht der Kampf aus der Saat und
denselben Tipps Schritt für Schritt (11 ms) neu. Gegner mit
derselben Saat (Turnier) fechten klein und in ihrer Farbe vor der Bühne mit:
Ihr Lauf entsteht nebenher auf dieselbe Art. Die Tafel zeigt «Deine Punkte»,
darunter Stiche, Spitzen und Duelle × 5, wer ihn traf, auf welchem Blatt und
nach wie vielen Sekunden.

Prüfblock `4g91`: Pilot in zwölf Welten zwei Minuten ohne Fehlstich, dieselbe
Saat (hoch und quer) derselbe Lauf, dumme Strategien scheitern, jede Art an
ihrer Stelle und nach ihrer Regel, die Kurve, Finger, Maus und Tasten, die
Tafel, zweimal Zuschauen Schritt für Schritt gleich.

### Motte (Dezember 2026)

**Motte** (`motte.js`, `mothFlame`, Fassung `m1`, Einheit «Punkte») –
1. August, Nacht, hoch oben auf der Alp, senkrecht von oben gesehen: Ein
Höhenfeuer beleuchtet, was darum herum steht (Leute, Kühe, Zaun, Hütten,
Tannen), die Schatten zittern sternförmig nach aussen, hinter der Kante liegt
das Nebelmeer mit den Feuern der anderen Alpen. Darüber fliegt eine Motte.
Eine Regel: **Je näher am Feuer, desto mehr Punkte je Sekunde – desto dichter
die Funken. Kein Funke darf ihren hellen Kern treffen.**

**Punkte.** Vier Lichtkreise um das Feuer (Radius 178, 278, 386 und 500
Einheiten, `RINGE`) geben 10, 6, 3 und 1 Punkt je Sekunde (`SATZ`),
fortlaufend gezählt; ausserhalb gibt es nichts. Der Kreis, in dem sie fliegt,
leuchtet, die Zahl steht darin, und jeder Kreis weiter hinein klingt eine
Stufe höher. In der **Goldglut** nach jeder Stichflamme zählt alles doppelt.

**Was die Runde beendet.** Ein Funke (der Leib hat 9 Einheiten Radius, ein
Funke auch – gemalt sind beide grösser, die Flügel zählen nicht), das Feuer
selbst (84, in der Goldglut nur 44), die Stichflamme (286), ein Tropfen
Glutregen (34) oder die **Fledermaus**: Sie jagt, wer länger als 3,6 s
(später 2,2 s, `JAGD`, `JAGD_MIN`) im äussersten Kreis oder im Dunkeln
bleibt, ruft 0,9 s vorher, und ihre Bahn liegt als dunkles Band am Boden.

**Die Folge ist fest.** Jede Nacht kommen dieselben Muster zur selben Zeit;
die Saat dreht und spiegelt sie nur. So lassen sie sich üben. Jedes Neue kommt
zuerst allein: Kränze (0,9 s), Spirale (5 s), Fächer (10 s, rosa, gezielt –
ein Strahl zeigt 0,6 s vorher, wohin), **Stichflamme** (14 s: 1,7 s Warnung,
der rote Kreis; 1,15 s Flamme; 3,6 s Goldglut ohne neue Funken), Ringmauern
mit zwei Lücken (20 s), Rosette aus gekrümmten Bahnen (26 s), platzende
Scheite (31 s), Fledermaus quer durchs Licht mit Kränzen (37 s), Stichflamme
(41 s), Gegenlauf zweier Spiralen (47 s), Wind, der alle Funken versetzt
(52 s), Glutregen (57 s), Mauern mit Fächern (62 s), Stichflamme (68 s).
Danach der Reigen (`REIGEN`): immer zwei Muster zugleich, die Stärke `q`
steigt je Szene um 0,13, die Pausen schrumpfen und werden zu Überlappungen,
ab der zweiten Runde wird zu allem noch gezielt. Farben: Gold fliegt gerade,
Rosa zielt, Türkis und Violett drehen sich. Nach jeder Stichflamme brennt das
Feuer in einer anderen Farbe weiter (orange, magenta, grün, violett, Morgen)
und taucht die ganze Alp in ihr Licht.

Ausgespielt mit nachgebildeten Spielern (je 30 Nächte am Rechenkern; sie lesen
Neues um `lese` ms verspätet, zittern um `streu` Einheiten, beachten nur die
nächsten `sicht` Funken und planen `weit` Schritte voraus; Mitte, dahinter 10
und 90 %): Neuling 14 s (12–24), 42 Punkte; nach etwas Übung 64 s (24–77),
417 Punkte; gut 93 s (65–122), 656 Punkte; Könner 120 s (85–176), 880 Punkte,
längster Lauf 182 s. Menschen werden darunter liegen. Der Pilot, der alles
sofort sieht, kommt auch nicht über rund dreieinhalb Minuten hinaus. Gegenproben:
Stillhalten höchstens 12 s und 36 Punkte, am Rand 6,5 s und 0 Punkte (die
Fledermaus), in der Ecke 6,5 s und 6 Punkte, stur im Kreis 3 bis 10 s.

**Der Rechenkern.** Feste Schritte von 33 ms – genau eine Probe der
Aufzeichnung –, die Motte steht auf ganzen Einheiten. Jeder Funke folgt einer
geschlossenen Bahn aus Geburt und Zeit (`ort`: gerade oder mit Drehung, dazu
der Versatz durch den Wind); das Bild zeichnet ihn zwischen zwei Schritten
genau dort, wo er dann ist. Geprüft wird geschwenkt: der kürzeste Abstand auf
dem Weg beider innerhalb des Schritts. Höchstens 420 Funken in typisierten
Feldern (`MAX`), gespielt werden bis gut 200.

**Die Steuerung.** Der Finger liegt irgendwo und schiebt die Motte (sie geht
ein Fünftel weiter als er, `FINGER`); Absetzen und neu Ansetzen verschiebt
nichts, die Hand verdeckt sie nie. Die Maus führt sie direkt: Beim Klick zum
Start bleibt sie, wo sie ist, der Abstand zum Zeiger schmilzt mit der
Bewegung. Pfeiltasten und WASD fliegen mit fester Geschwindigkeit. Im Bild
steht sie immer sofort dort, wo die Hand sie hat; der Kern holt im nächsten
Schritt nach.

**Das Bild.** WebGL 2 ohne Bibliothek, drei kurze Programme: Die Alp
(`WELT_FRAG`) wird beim Start und beim Drehen des Geräts einmal in zwei
Texturen gemalt – Farbe und Schatten (`dingeMalen`) –, der Shader rechnet je
Bild nur Feuerschein, Lichtwellen, wehendes Gras, Tau, zitternde Schatten,
Kante und Nebel; das Feuer (`FEUER_FRAG`) sind zwei wandernde Rauschbilder;
alles andere ist ein einziger Stapel Vierecke aus einem gemalten Bogen
(`bogenMalen`: Motte, Fledermaus, Scheit, Lichter). Hinter jedem Funken liegt
ein 0,9 s langes Band Licht: Zusammen zeichnen sie das Muster nach wie eine
Langzeitbelichtung. Säume, Ringe und Kerne kommen in drei Lagen, damit jeder
Funke lesbar bleibt. Höchstens 3,2 Millionen Bildpunkte; `gueteTakt` malt mit
weniger, wenn es zäh wird; bleibt es das (WebGL ohne Grafikkarte), nimmt die
nächste Runde die 2D-Leinwand (`auf2d`). Geht der WebGL-Kontext verloren, wird er neu
aufgebaut. Ohne WebGL 2 zeichnet dieselbe Szene mit denselben Vierecken auf
eine 2D-Leinwand (`viereck2d`, `boden2dMalen`; zum Anschauen
`?ohne-webgl=1`). Bei `prefers-reduced-motion` rüttelt nichts.

**Aufgezeichnet** wird, wo die Motte war (`a`, `b`), und am Ende 4 und der
Grund mal 8 (`c`). Beim Zuschauen entstehen Muster, Wind, Fledermaus und
Punkte aus der Saat Schritt für Schritt neu; gestorben wird genau dann, wenn
die Aufzeichnung es sagt. Gegner fliegen als durchscheinende Motten mit. Die
Tafel rechnet vor: Sekunden je Lichtkreis mal Satz und die Goldglut, zusammen
genau die Punkte. Der eingebaute Pilot sucht auf einem Gitter um die Motte den
kühlsten Weg durch die nächsten anderthalb Sekunden – für die Vorführung und
die Prüfung (Block 4g90: Folge, Kurve, dumme Strategien, Steuerung, Tafel,
2D-Bild, zweimal Zuschauen).

### Kaleidoskop (Dezember 2026)

**Kaleidoskop** (`kaleidoskop.js`, `kaleidoscope`, Fassung `k1`, Einheit
«Punkte») – der Blick durch ein altes Messingrohr auf buntes, von hinten
beleuchtetes Glas. Darin leuchtet eine goldene Perle, und mit ihr jedes
ihrer Spiegelbilder. Eine Regel: **Man führt die Perle, die Spiegelbilder
ziehen genau gespiegelt mit – jede Perle darf Edelsteine holen, keine darf
eine Scherbe berühren.** Die Scherben kommen einzeln, quer durchs ganze
Rund: Man hat alle Sektoren zugleich im Blick.

**Die Spiegel.** Das Rund hat 300 Einheiten im Halbmesser (`R`). `k` Achsen
geben `2k` Perlen (`abbildungen`: Drehungen und Spiegelungen als Matrizen):
zuerst zwei, dann vier, sechs, acht; in einigen Stufen drehen sich die
Achsen langsam. Eine Perle zählt mit 8 Einheiten Halbmesser, wenn etwas
kommt (`TREFF`, gemalt sind 14), und mit 38, wenn sie einen Stein holt
(`GRIFF`). **Steine:** Es leuchtet immer einer, der nächste glimmt schon
schwach; er liegt meist so, dass ein anderes Bild näher dran ist als das,
das den letzten geholt hat (`steineSetzen`). Ein Stein zählt 10 Punkte und
fällt in 5,6 s (später 3 s) auf 2 – der Ring um ihn zeigt es –, jede
geschaffte Stufe 10 dazu. Wer 13 s (ab Stufe 12: 8 s) keinen Stein holt, dem
geht das Licht hinter dem Glas aus (Bogen innen am Ring).

**Die Stufen.** Nach drei bis neun Steinen (die Fassungen oben im Ring)
rastet das Rohr ein: gut eine Sekunde (`KLACK`), in der nichts trifft, das
Glas dreht sich, und von der Mitte her läuft ein Reif aus Licht nach aussen,
hinter dem das neue Muster steht. Die ersten zehn Stufen bringen je etwas
Neues, zuerst allein (`STUFEN`): 1 zwei Perlen und Splitter, 2 vier Perlen,
3 der Zeiger in der Mitte, 4 sechs Perlen, 5 das Pendel am Rand, 6 Wellen
aus der Mitte mit Lücken, 7 drehende Spiegel, 8 acht Perlen und
Spiegelscherben (magenta: Sie sind selbst gespiegelt, eine je Sektor),
9 Scherbenketten in Schlangenlinie, 10 ein Zeiger vom Rand. Danach folgen
sechs feste Paare reihum (`FOLGE`), bis Stufe 10 je Stufe 1,8 % schneller,
danach immer steiler (`tempo`: Stufe 20 1,4-mal, Stufe 30 2-mal). Alles
Rote ist gefährlich, meldet sich knapp eine Sekunde vorher am Rand (am
Anfang einer Stufe schon, während das Glas sich beruhigt) und zeigt seine
Bahn als feine Linie; Zeiger einer Stufe drehen in dieselbe Richtung. Auf einem Gitter im gefalteten Sektor wird
geprüft, dass es immer einen Ort gibt, an dem alle Bilder sicher sind – sonst
fällt die letzte Scherbe weg (`stueckBauen`).

Ausgespielt mit nachgebildeten Händen (sie sehen 200 bis 300 ms verspätet,
brauchen eine Weile, bis sie wissen, welches Bild den Stein holt, und haben
nicht alle Bilder im Auge; Mitte und die mittleren acht Zehntel von 60 bis
100 Welten): neu 15 s (9 bis 20), 77 Punkte, Stufe 3; geübt 37 s (19 bis
57), 307 Punkte, Stufe 6; Könner 83 s (50 bis 121), 1017 Punkte, Stufe 16.
Wer nichts tut, ist nach höchstens 13 s ohne Punkt dran, wildes Fuchteln
endet nach 4 s, und wer ohne hinzuschauen von Stein zu Stein fährt, nach
9 s. Auch der Pilot, der ohne Verzug sieht und lenkt, hält nur anderthalb
bis zweieinhalb Minuten.

**Die Steuerung.** Der Finger liegt irgendwo und zieht die Perle mit,
1,2-mal so weit (`FINGER`) – im Bild steht sie immer schon dort, wo der
Finger ist, der Kern liest sie alle 33 ms. Die Maus führt sie direkt (Klick
startet), Pfeile und WASD gehen auch.

**Das Bild** liegt in drei Leinwänden: hinten das Glas, darüber der
Messingring (einmal gemalt), vorne Perlen, Steine, Scherben (2D, vorgemalte
Bilder). Das Glas ist ein kleiner Shader (WebGL): Er faltet jeden Bildpunkt
in den Sektor und liest dort zwei vorgemalte, kachelbare Bilder – ein Mosaik
aus geschliffenen Scherben und Zierat (Perlen, Blüten, Butzenscheiben,
Drahtranken). Darin stehen keine Farben, sondern Anteile an drei Farben der
Stufe; so trägt dasselbe Glas zwölf Paletten (`GLAS`). Ausserhalb des Rings
stehen die Spiegel im Sechseck oder im Quadrat: Dort wiederholt sich das
Muster ins Weite. Im Spiel ist das Glas im Rund dunkel und leicht unscharf –
scharf und hell ist nur, was zählt. Wird das Bild zäh, malt der Shader
gröber (es fällt kaum auf), dann jedes zweite oder dritte Bild; reicht auch
das nicht oder gibt es kein WebGL, steht dort gemaltes Glas (`glasGemalt`,
vom Browser gedreht und überblendet). Ein verlorener WebGL-Kontext wird neu
aufgebaut.

**Das Ende.** Das Glas springt von der getroffenen Perle aus, in jedem
Sektor gespiegelt; ein roter Reif steht um genau diese Perle, und was sie
traf, bleibt stehen. Die Tafel sagt es auch («Der Zeiger traf eines deiner
Spiegelbilder · Stufe 5 · 24 s»), mit der Rechnung Edelsteine + Stufen × 10.

Gerechnet wird in Schritten von 33 ms, im Takt der Aufzeichnung: `a`, `b`,
wo die Perle ist, `c` geholte Steine mal 2, dazu 1 am Ende. Stufen, Steine
und Scherben kommen aus der Saat (`LernappZufall`), hoch wie quer gleich;
beim Zuschauen rechnet der Kern denselben Lauf noch einmal. Gegner sind
Lichter mit Namen aussen am Ring, in der Richtung, in der ihre Perle steht –
im Rund selbst hielte man sie für ein Spiegelbild. Geprüft im Block 4g92.

### Zapping (Dezember 2026)

**Zapping** (`zapping.js`, `channelZap`, Fassung `z1`, Einheit «Punkte») –
Grosis alter Röhrenfernseher schaltet von selbst um (2D-Canvas in
Schichten). Er steht in einer Stube aus den Siebzigern: Ogee-Tapete, Teak,
Häkeldeckli, Gummibaum, hinter dem Vorhang wird es Nacht; auf dem Gerät
sitzt der Kater und schaut mit. Alle paar Sekunden kommt ein anderer Kanal
mit einem eigenen Bild und einer Aufgabe in einem Wort. Eine Regel: **Mach,
was das Wort verlangt. Geht es daneben, brennt eine von drei Sicherungen
durch.** Sind alle drei durch, fällt das Bild zu einem Punkt zusammen, und
die Runde ist fertig.

**Die Punkte.** Ein geschaffter Kanal gibt zehn Punkte (`PUNKTE`) und bis zu
fünf dazu (`BONUS`) – je nach Kanal für Genauigkeit, Tempo oder Mut; im Bild
steht «+13», darunter «10 + 3 GENAU». Im Spielfilm zählt jeder Sprung und
jedes Tor fünf (`FILM_STUECK`), der ganze Film zwanzig (`FILM_GANZ`) und
eine neue Sicherung. Die Tafel rechnet vor: Kanäle × 10, Bonus, Spielfilme.

**Die Kanäle.** Einundzwanzig, je 2 bis 4 Sekunden, jeder in drei Stufen:

| Kanal | Wort | Geste | Bild |
| --- | --- | --- | --- |
| Kaminfeger | SPRING! | tippen | Bilderbuch bei Nacht |
| Turmbau | ABSETZEN! | tippen | Pixelgrafik |
| Tresor | KNACK IHN! | tippen | Film noir |
| Drehscheibe | WIRF! | tippen | Fernsehshow der Siebziger |
| Tagesschau | KLATSCH! | tippen, wenn die Fliege sitzt | Nachrichtenstudio |
| Western | WARTE … | tippen, wenn die Glocke schlägt | Stummfilm in Sepia |
| Dachläufer | DRÜBER! | halten | Neonstadt |
| Brückenbauer | BAU! | halten | Papierbastelei |
| Liftboy | BÜNDIG! | halten | Hotel im Querschnitt |
| Skispringen | ABSPRUNG! | halten, loslassen | Steindruckplakat |
| Slalom | SLALOM! | links, rechts | Direktübertragung |
| Penalty | HECHTE! | links, rechts | Flutlicht |
| Quizshow | RECHNE! | links, rechts | Studio der Achtziger |
| Seiltänzer | BALANCE! | links, rechts | Zirkusplakat |
| Holzfäller | SÄGEN! | hin und her ziehen | Holzschnitt |
| Fallschirm | ZIEH! | nach unten ziehen | Luftbild |
| Kochsendung | WENDEN! | nach oben wischen | Rösti in der Pfanne |
| Wetterbericht | WISCH! | in eine Richtung wischen | Wetterkarte der Schweiz |
| Heisser Draht | FOLGE! | auf und ab führen | Oszilloskop |
| Blitzfänger | DRUNTER! | hin und her führen | Tuschezeichnung |
| Roter Knopf | FINGER WEG! | nichts tun | Hochglanz-Werbespot |

Jeder Kanal ist ein Eintrag in `KANAL` (Titel, Wort, Geste, `neu`,
`schritt`, `ende`, `pilot`) und ein Eintrag in `BILD` (`hg` malt den Grund
einmal, `mal` das Bewegte je Bild) – ein neuer Kanal braucht nur diese zwei.

**Das Programm.** `LernappZufall` würfelt aus der Saat die Reihenfolge: Kein
Kanal kommt wieder, bis alle einmal dran waren, der erste ist einer der
leichtesten, in den ersten sechs kommt keiner der heiklen, und möglichst nie
folgt zweimal dieselbe Geste. Alle sechs Kanäle (`BLOCK`) kommt die
**Sendepause** mit Testbild: Danach läuft alles 0,65-mal schneller (`T_PLUS`,
ab dem vierten Block noch 0,23), die Musik auch, einen Halbton höher, und draussen
wird es später – Abendgold, Abendrot, blaue Stunde, Mondnacht, Schnee,
Nordlicht. Die ersten vier Kanäle sind freundlich, ab dem fünften gilt die
zweite Stufe, ab dem neunten die dritte (`STUFE2`, `STUFE3`: mehr Hürden,
kleinere Ziele, Finten). Alle zwölf Kanäle (`FILM`)
kommt nach der Sendepause ein **Spielfilm**: «Der Kaminfeger» (sechs
Sprünge), «Die Verfolgung» (fünf Dächer), «Die Lawine» (sieben Tore). Zwischen
zwei Kanälen liegen gut eine Sekunde (erst 0,46 s, bis das Ergebnis gelesen
ist, dann 0,72 s, `NACH`, `VOR`, später kürzer); das nächste Wort und das
Zeichen der Geste stehen schon im Schnee. Beim ersten Kanal sind es 1,05 s.

**Fairness.** Der Pilot schafft jeden Kanal auf jeder Stufe. Ein geübter
nachgebildeter Mensch (250 ms Verzug, 45 ms Streuung) schafft 99 % auf der
ersten, 97 % auf der zweiten, 88 % auf der dritten Stufe. Ein Wisch zählt bei
jedem Tempo gleich, und die Fenster von Fallschirm und Rösti werden nie kürzer
als 0,2 und 0,16 s. In den ersten drei Läufen steht zwölf Kanäle lang ein
Hinweis im Bild. Wer nichts tut,
schafft fast nur den roten Knopf; wer sechsmal in der Sekunde drückt, rät in der
Quizshow richtig und verliert sonst. Wer beim Umschalten noch vom letzten
Kanal her drückt, muss erst loslassen. Nach jedem Fehler steht im Bild, was
es war («zu spät gezogen», «falsch gerechnet»).

Ausgespielt mit nachgebildeten Spielern (je 300 Läufe, Mitte): neu
37 s, 103 Punkte, 8 Kanäle; geübt 68 s, 286 Punkte, 18 Kanäle; Könner 87 s, 395 Punkte, 24 Kanäle (bester 166 s, 827); Pilot 246 s, 1605 Punkte, 90 Kanäle. Nichts tun: 14 s und null Punkte,
dauernd halten und hämmern gleich viel.

**Die Steuerung.** Tippen, halten und ziehen geht überall auf dem Schirm,
gezogen wird immer relativ; links und rechts ist die Hälfte, auf der man
drückt. Ein Tipp, der kürzer ist als ein Rechenschritt, zählt trotzdem; ein
zweiter Finger gilt als neuer Druck. Mit der Maus gleich (ziehen auch ohne
Taste). Mit den Tasten: Leertaste tippt und hält, die Pfeile sind links,
rechts, wischen und führen – jeder Kanal geht damit.

**Das Bild.** Die Stube (`stubeMalen`), das Glas mit Wölbung, Zeilen und
Spiegelung (`glasMalen`), der Himmel im Fenster und der Lichtschein des
Fernsehers an der Wand sind eigene Leinwände, einmal gemalt; je Bild wird
nur die Röhre neu gemalt (höchstens 960 × 864 Bildpunkte), der Kater jedes
zweite Bild, das Bedienfeld nur bei einer Änderung. Den Grund des nächsten
Kanals malt `grundHolen` im Schneegestöber, seine Figuren liegen als Bilder
im `lager`, das der übernächste Kanal wieder räumt. Der Kater döst, spitzt beim
Umschalten die Ohren, freut sich und macht bei jeder Sicherung einen Buckel.
Vor dem Start zappt das Gerät für sich durch die Kanäle. Wer reduzierte
Bewegung wünscht, sieht kein Wackeln und kein Reissen. In der Live-Runde
leuchtet am unteren Bildrand je Person ein Lämpchen, solange ihr Gerät läuft.

Gerechnet wird in festen Schritten von 11 ms (`kern`, ohne DOM); gezogen
wird alle drei Schritte abgetastet (`EIN`). Aufgezeichnet wird, wie weit
gezogen war (`a`, `b`, Achtel einer Einheit), und je Schritt gedrückt, links,
rechts (`c`, Bit 512: Gerät aus). Beim **Zuschauen** rechnet derselbe Kern
aus Saat und Eingabe den Lauf neu, mit allen Klängen. Block 4g97 prüft das
Programm, jeden Kanal (Pilot, Mensch, nichts, hämmern, nur Tasten), ganze
Läufe, hoch gleich quer, Finger und Tasten, die Tafel und zweimal zuschauen.

### Rösselsprung (Dezember 2026)

`roesselsprung.js`, Seite `/roesselsprung`, Kennung `knightRun`, Fassung `r1`.
Ein endloses Schachbrett aus Marmor über einem Wolkenmeer, darauf ein weisses
Marmorpferd mit goldener Mähne. Vor ihm stehen Statuen aus Obsidian mit
glühenden Augen, hinter ihm brechen die Platten Reihe um Reihe weg.

**Die Regel.** Ein Tipp auf ein leuchtendes Feld, und es springt wie der
Springer im Schach (`K.SPRUNG` Schritte, 165 ms); zwei weitere Tipps merkt es
sich. Das nächste erreichbare Feld beim Finger gilt, bis 1,6 Felder daneben.
Tasten: zwei Pfeile, erst die Richtung mit den zwei Feldern, dann die Seite.
Wer auf einem Feld landet oder steht, das eine Figur bedroht, wird geschlagen.
Figuren, Säulen und Löcher verstellen die Linien. Wer auf einer ungedeckten
Figur landet, schlägt sie. Den König darf man immer schlagen, auch gedeckt; mit
ihm zerfallen alle Figuren bis `K.MATT_WEIT` Reihen vor ihm.

**Die Punkte.** Jede neue Reihe einer, dazu der Schachwert jeder geschlagenen
Figur (Bauer 1, Springer und Läufer 3, Turm 5, Dame 9), der König `K.KOENIG`.

**Die Welt.** Das Brett kommt in Abschnitten, die ersten vierzehn an fester
Stelle (`kern.PLAN`): frei, Bauern (ab Reihe 6), Läufer (14), Turm (22), alles
zusammen (30), das erste Tor (38, eine Engstelle von drei Spalten), feindliche
Springer (44), fehlende Felder (52), Dame (60), König (68), Säulen (78), das
zweite Tor (86), eine ziehende Figur (92). Danach würfelt der Zufall aus
sieben Arten, mit einem Tor in jedem sechsten Abschnitt und einem König drei
danach. Mit jedem Tor wechselt die Stimmung: goldene Stunde, Gewitter,
Nordlicht, Feuermorgen, heller Tag, Finsternis.

**Immer schaffbar.** Zuerst entsteht der Weg, Rösselsprung um Rösselsprung
(`wegBauen`), dann die Figuren: Keine bedroht je ein Feld des Wegs, auch nicht
durch andere Figuren hindurch, ziehende an beiden Enden ihrer Bahn nicht. So
bleibt er frei, wen man auch schlägt. Von neun Aufstellungen gilt die beste
(`bewerten`): genug bedrohte Abkürzungen, etwas zu schlagen, keine Sackgassen.

**Die Hilfe** (`kern.hilfe`). Bis zum ersten Tor glühen alle bedrohten Felder
rot. Danach nur noch schwach, stark beim Auftritt einer Figur und wenn es
blitzt (alle 4,2 s); ab dem zweiten Tor nur noch beim Auftritt, 1,5 bis 0,6 s
lang. Angesagt wird es («Ab hier ohne Hilfe»). Was zum ersten Mal vorkommt,
bleibt in seinem Abschnitt getönt, ziehende Figuren immer: Winkel am Boden
füllen sich bis zum Zug, und in den letzten 0,7 s glüht auf, was sie dann
bedrohen.

**Die Kurve.** Die Kante läuft mit `kern.tempo`: 1,15 Reihen je Sekunde am
Anfang, 1,7 bei Reihe 40, 2,1 bei 86, 2,4 bei 150, 2,9 bei 300, höchstens 4;
weiter als fünf Reihen bleibt sie nie zurück. Nachgebildete Menschen (sie
sehen, was getönt ist, übersehen sonst Linien, überlegen je Sprung 1,15 / 0,72
/ 0,43 s, die Geübten mit Luft länger) kommen im Mittel auf 31 / 50 / 53 s und
52 / 151 / 293 Punkte, die besten zehn Prozent auf 56 / 71 / 89 s und 120 / 245
/ 592, einer von hundert Könnern auf 114 s. Könner spielen also kaum länger als
Geübte, aber doppelt so weit. Nichts tun: null Punkte. Wild tippen: rund sieben.

**Das Bild** ist WebGL 2 ohne Bibliothek. Die Netze entstehen beim Laden:
Figuren aus Drehkörpern (`drehkoerper`), das Pferd aus Schläuchen mit dreizehn
Knochen (`pferdNetz`, `HALTUNG`). Marmor und Wolken sind zwei Texturen, einmal
aus Rauschen gebacken. Das Brett ist ein Aufruf mit 238 Platten; Kippen,
Fallen, Aufsteigen und Beben rechnet die Grafikkarte aus einer Zeile je Reihe.
Was je Feld gilt (bedroht, Ziel, Figur, da), steht in einer kleinen Textur.
Reihenfolge: Oberseiten in die Schablone, gespiegelte Figuren, das Brett halb
durchsichtig darüber, Schatten (jeder Bildpunkt einmal), Figuren, Himmel und
Wolken, die Riesen im Nebel, Licht und Wetter. Weit vorne wölbt sich das Brett
über einen Kamm (`view.q`), darum sieht man den Himmel, obwohl die Kamera steil
hinabschaut. `P()` rechnet dieselbe Kamera in JavaScript, für Finger und Texte.
Mehr als 3,2 Millionen Bildpunkte malt es nie. Stockt das Bild, fällt zuerst
die Spiegelung weg, dann senkt die Bühne die Auflösung, und ohne Grafikkarte
das Spiel noch zweimal selbst (`gueteTakt`). Ohne WebGL 2 (oder wenn die Grafikkarte nach einem Verlust nicht
wiederkommt) malt `bildZweid` dasselbe Brett in 2D; die Figuren rastert es
einmal aus denselben Netzen.

**Die Aufzeichnung.** Alle 33 ms eine Probe: a und b, wo er ist, c der Tipp der
drei Schritte davor (`1 + Sprung × 3 + Schritt`), dazu 64 nach dem Ende.
Höchstens ein Tipp je Probe; weitere warten einen Schritt. Beim Zuschauen
springt er mit denselben Tipps Schritt für Schritt neu.

**Geprüft** wird in Block 4g95: der Pilot über Reihe 150 in vier Welten,
dieselbe Saat derselbe Lauf, hoch wie quer, der Weg in zehn Welten, alle
Schachregeln am leeren Brett, Finger, Maus und Pfeile (auch ohne WebGL), die
Tafel mit Rechnung, zweimal Zuschauen.

### Jahreszeiten (Dezember 2026)

**Jahreszeiten** (`jahreszeiten.js`, `seasonRun`, Fassung `j1`, Einheit
«Punkte») – die Alpen, zweimal: ein Sommertag wie auf einem alten Reiseplakat
und dieselbe Gegend in einer Winternacht mit Mond und Nordlicht
(2D-Canvas), darunter ein Schnitt durch den Boden mit Murmeltierbauten,
Ammoniten, Stollen und Drusen. Eine Hirtin mit ihrem Gitzi im Räf rennt von
selbst nach rechts, immer schneller. Eine Eingabe: **Ein Tipp wechselt
Sommer und Winter.** Fürs Spiel gilt er sofort; im Bild läuft die neue
Jahreszeit in 0,3 s als Welle von der Hirtin aus über die Welt (`WELLE`), im
Winter mit kantigem, im Sommer mit rundem Rand. Vor dem ersten Tipp
verwandelt sich die Welt schon von selbst; der erste Tipp startet und
wechselt noch nichts.

**Zwei Gesichter.** Im Winter tragen See und Bach (Eis), über der Spalte
liegt eine Schneebrücke, die Kühe sind im Stall, die Heutriste ist
verfüttert, der Bär schläft. Im Sommer sind Wächten und Eisvorhänge weg, die
Galerie ist nicht voller Schnee, die Skischule ist zu Hause. Was in der
anderen Jahreszeit dort steht, zeigt immer etwas Festes: Schneestangen,
Weidezaun, gelbe Tafeln, das Tor der Skischule, die Stange der Triste.
**Der Schnee trägt:** Im Winter liegt der Boden einen Meter höher
(`SCHNEE`). Wächst er unter ihr, hebt er sie in 75 ms (`HEB`) und wirft sie
ein Stück (`WURF` 7,9 m/s) – so kommt sie auf Felsstufen. Zwischen den
Stangen vor einer Felswand hebt sie die ganze Wächte drei Meter hoch (der
Lift). Ein Doppeltipp auf dem Eis hüpft über einen Buckel. Wer auf Sommer
wechselt, fällt – unter das Dach der Galerie muss man rechtzeitig wechseln.
Die Wetterfront (Föhn oder Bise) wechselt von selbst: Danach stimmt der
gewohnte Rhythmus nicht mehr.

**Punkte:** die Meter, dazu 10 (`LOHN`) je Edelweiss (nur im Sommer, am
Boden) und je Eiskristall (nur im Winter, im Hüpfer); in der anderen
Jahreszeit sieht man sie als blassen Umriss.

**Der Weg** entsteht aus der Saat (`LernappZufall`), hochkant und quer
derselbe, und ist immer schaffbar: Zuerst steht, wann man tippt, dann kommen
die Dinge darum herum. Jedes neue Ding läuft der Kern selbst nach, auch mit
allen Tipps früher und später (`haelt`) – so viel Luft hat jeder Tipp
mindestens (`LUFT`: am Anfang 0,34 s, nach 18 s 0,13, nach einer Minute
0,07, nach 200 s 0,03). Ihr Tempo steigt mit dem Weg von 6,4 m/s auf 10 bei
190 m, 14 bei 760 m und 19,5 bei 2300 m (`TEMPO`). Zwischen zwei Tipps liegen
im Mittel zuerst 1,8 s, um 400 m 0,8 s, nach einem Kilometer unter 0,7 s.
Neues kommt überall in derselben Reihenfolge und einzeln (`FOLGE`): See
(3 s), Wächte (6), Kühe (8), Felsstufe (11), Galerie (17), Spalte (20),
Skischule (23), Heutriste (26), Bär (33), Bach mit Buckeln (35), Eisvorhang
(40), Lift (42), Wetterfront (46); dazwischen Rhythmusstrecken, wo die Tipps
im Takt liegen. Dann mischt der Zufall alles. In den ersten Runden steht
kurz oben, was neu ist («Winter: Das Eis trägt»), und über den ersten fünf
Tipps hängt ein Zeichen mit der nächsten Jahreszeit.

Ausgespielt mit nachgebildeten Spielern (je 60 Wege; sie erkennen ein Ding
verspätet, tippen ungenau und verwechseln manchmal etwas): Neulinge Mitte
23 s (11 bis 28), rund 350 Punkte; geübte 64 s (27 bis 105), 1290 Punkte;
Könner 121 s (56 bis 155), 2840 Punkte. Wer nichts tut, fällt nach 3,5 s in
den See; wer im Takt hämmert, kommt höchstens 17 s weit. Der Pilot kommt auf
zwölf Wegen 200 s weit.

**Die Steuerung.** Finger irgendwo, linke Maustaste, Leertaste, Enter oder
Pfeile. Ein Tipp gilt in dem Rechenschritt, in dem er geschah, nicht erst im
nächsten Bild. Bewusst etwas nachsichtig: Dinge, die beim Wechseln gerade in
ihr entstehen, zählen erst nach 66 ms (`GNADE`), eine Kante bis 0,45 m nimmt
sie als Tritt, und der See trägt noch, solange die Füsse höchstens 0,38 m
eingetaucht sind.

Gerechnet wird in festen Schritten von 11 ms. Aufgezeichnet wird alle drei
Schritte (33 ms), wo sie ist (`a`, Dezimeter), wie hoch über dem Boden (`b`,
Zentimeter) und in `c` 1 im Winter, 2 nach dem Ende, 4, 8 und 16 für die
Schritte, in denen getippt wurde: Gegner rennen als blasse Hirtinnen mit
Namen mit, und ein angeschauter Lauf baut mit seiner Saat denselben Weg und
rennt ihn aus denselben Tipps Schritt für Schritt neu, mit denselben
Klängen; nach dem Sturz sieht man eine Sekunde lang das Ende, dann kommt die
Tafel. Sie zeigt «Deine Punkte», darunter die Rechnung (Meter, Edelweiss
× 10, Eiskristalle × 10, zusammen), woran es endete («In die Kühe gelaufen»,
«Im Sommer in den See gefallen», …), die Sekunden und die Wechsel.

**Das Bild** ist je Jahreszeit vorgemalt und wird Punkt auf Punkt aufgelegt:
Himmel mit Alpen, ferne Hügel mit Dorf, See oder Viadukt samt roter Bahn,
nahe Wiesen (beide mit Parallaxe), der Weg in Kacheln zu 5 m, und Kühe, Bär,
Kinder, Wächten einzeln. Je Bild wird höchstens eine Kachel auf Vorrat
gemalt (`vorratTakt`) und gleich gerastert, damit ein Wechsel nie etwas malen
muss; solange eine Welle läuft, ruht der Vorrat. Nur in der Welle liegen beide
Welten übereinander, die neue im Kreis (bei einem schnellen Doppeltipp laufen
zwei Wellen ineinander); was dort steht, wächst aus dem Boden, sobald die
Welle es erreicht. Fünf
Stimmungen je Jahreszeit wandern mit dem Weg (Mittag, goldener Nachmittag,
Abendrot, Sommernacht, Morgen – Mondnacht, Nordlicht, violette Nacht,
Eisnacht, Wintermorgen); der Himmel wechselt die Stufe nur unter einer
Welle. Frisch gezeichnet werden die Hirtin (Knie, Arme, Zopf oder Schal als
kleine Kette), der Wasserfall, Funken und Flocken. Mit «weniger Bewegung»
rüttelt nichts, und es fliegt nur ein Drittel der Teilchen.

**Klang:** fünfzehn Plätze (`jahreszeiten.*`) – im Sommer Grillen, im Winter
Wind, darunter ihre Schritte; jeder Wechsel ist ein Ton einer kleinen
Melodie, im Winter Eis, im Sommer Marimba. **Prüfung:** Block 4g94 in
`check-spiele.mjs` (Pilot, Reihenfolge, Kurve, Schnee, See, Lohn, Hämmern,
Spielstufen, Steuerung, Tafel, zweimal Zuschauen).

### Fuchs und Meute (Dezember 2026)

**Fuchs und Meute** (`fuchs.js`, `foxHunt`, Fassung `f1`, Einheit «Punkte») –
eine Winternacht von oben: blaues Mondlicht auf dem Schnee, lange Schatten,
ein Hof mit warmen Fenstern, und jede Spur bleibt liegen. Eine Regel: **Halte
links oder rechts, und der Fuchs dreht; beide zusammen schlagen einen Haken.
Lock die Hunde in Bäume, Zäune und ineinander.** Der Fuchs rennt immer. Die
Hunde sind schneller, drehen aber weiter. Erwischt ihn einer, rennt er hart in
einen Baum, Felsen oder eine Wand oder fällt er in ein offenes Loch im Eis,
ist die Runde vorbei.

**Die Punkte.** Einer je Sekunde, drei je Huhn (sie sitzen, wo es eng ist:
zwischen zwei Bäumen, auf dünnem Eis), und für jeden Hund, der im Schnee
landet, fünf – innert drei Sekunden der nächste zehn, dann zwanzig, dann je
dreissig (`KETTE`, `KETTE_MS`). Davonlaufen lohnt sich also kaum, Austricksen
sehr. Verletzt wird niemand: Wer purzelt, sitzt benommen da, Sterne um den
Kopf, und trottet nach fünf Sekunden heim.

**Die Kurve in den Zahlen.** Der Fuchs rennt 7,2 m/s, mit der Zeit bis gut
10 (`V0`, `V_PLUS`, `HALB`), und dreht 3,75 rad/s (`W`): eine Vierteldrehung
in 0,46 s, ein Bogen von zwei Metern Radius. Die Lenkung greift nach 45 ms
(`TAU_W`), der Weg folgt der Nase nach 75 ms (`GRIFF`), auf dem Eis erst nach
400. Eine Bracke ist zehn Prozent schneller, braucht aber 3,7 m, die Dogge
5,4 m. Der **Haken** (`HAK_*`) bremst auf ein Achtel des Tempos und reisst in
höchstens 0,27 s um rund 170 Grad herum; wer früher loslässt, dreht weniger.
Danach zieht der Fuchs 0,42 s lang erst wieder an, und den nächsten Haken gibt
es nach 0,85 s – wer nur Haken schlägt, wird gefangen.

**Warum die Hunde krachen.** Jeder Hund hat eine Sichtweite. Mit Abstand
(`BLIND1`, 9 m) sieht er Bäume, Häuser, Hecken und dünnes Eis, weicht aus und
springt über den Zaun. Je näher er dem Fuchs kommt, desto weniger sieht er
sonst; unter 5,2 m (`BLIND0`, später 3,4) nur noch den Fuchs. Also muss man
ihn herankommen lassen. Zwei, die quer oder frontal zusammenstossen
(`PRALL`), purzeln beide.

**Die Meute.** Jede Art kommt zuerst allein, mit einem Satz dazu, zu fester
Zeit (`FOLGE`): am Anfang und nach 9 s die *Bracke*, die der Spur folgt; nach
17 s der *Windhund*, der sich duckt (0,42 s) und dann mit doppeltem Tempo
geradeaus schiesst; nach 25 s der *Sennenhund*, der den Weg abschneidet; nach
32 s zwei Bracken zusammen; nach 40 s die *Dogge*, die Zäune, Hecken und
andere Hunde niederwalzt und nur an Baum, Wand und Eis scheitert; nach 55 s
der *Dackel*, langsamer, aber so wendig wie der Fuchs und zu klein für jeden
Zaun. Ab 62 s kommen Rudel aus der Saat, alle von derselben Seite: erst zwei,
dann drei, vier, fünf Hunde, der Abstand sinkt von neun auf gut sechs
Sekunden, dazwischen bleibt ein Atemzug. Nach zweieinhalb Minuten werden sie
immer schneller (`SPAET`). Wer kreist, dem laufen sie quer durch den Kreis
entgegen (`imKreis`).

**Das Land** wächst ohne Ende aus der Saat, in Ringen um den Hof (`dichte`,
`ring`): Hofmatte mit Obstbäumen, Weidezaun (26 m), Wald mit Lichtungen, der
gefrorene Bach (60 m), Hecken, Zäune und Heustadel, Tannendickicht mit
Felsen, der See (133 m) – danach von vorn und dichter. Der Fuchs schlüpft
durch Zäune und (gebremst) durch Hecken, Hunde nicht. **Dünnes Eis**
(türkis, voller Sprünge) trägt nur ihn: Der Hund bricht ein, und das Loch
bleibt – dann auch für den Fuchs.

**Fairness.** Bäume stossen erst an 86 % ihres Stamms (`BAUM`), und nur ein
harter Stoss wirft den Fuchs um: Wer mit weniger als 5 m/s senkrecht zum Stamm
ankommt (`STOSS`), schrammt vorbei und verliert Tempo. Hühner holt man schon
im Vorbeirennen (`FANG_HUHN`). Der erste Hund muss erst aufwachen und ist neun
Sekunden lang langsamer. Wer ausser Sicht jagt, zeigt sich am Rand als
Augenpaar, je näher, desto grösser. Ein Haken, der ein Zehntel zu früh
gedrückt wird, zählt noch.

**Die Kurve der Schwierigkeit.** Ausgespielt mit nachgebildeten Spielern, die
die Lage von vor 0,30 / 0,25 / 0,21 s sehen, die Hunde etwas daneben, alle
0,26 / 0,19 / 0,14 s entscheiden und mit Streuung drücken (je 150 Läufe;
Mitte, in Klammern das mittlere halbe Feld): Neulinge 29 s (14–45) und 51
Punkte, Geübte 35 s (19–51) und 75, Könner 57 s (31–92, der beste 211) und
157. Die Streuung ist gross: Mit nur 30 Läufen springt die Mitte der Könner
zwischen 49 und 69 s. Wer nichts tut, kommt in der Mitte 15 Sekunden weit;
dauernd halten endet nach sechs bis sieben, wildes Drücken nach sechs. Der
eingebaute Pilot, der ohne Bedenkzeit plant, schafft über 40 Nächte in der
Mitte zwei Minuten (68–185 s), der beste Lauf 311 s.

**Die Steuerung.** Linke und rechte Bildhälfte, jeder Finger für sich; A und D
oder die Pfeile; Leertaste (auch Pfeil hinauf oder hinunter) schlägt den Haken
zur gehaltenen oder zuletzt gelenkten Seite, ebenso die rechte Maustaste. Der
erste Druck startet und lenkt schon. In den ersten drei Runden steht dreimal
ein kurzer Satz da, wenn er gerade hilft.

**Das Bild** malt WebGL 2 in drei Zügen: die Schatten aller Bäume, Zäune,
Häuser und Tiere als eigene Karte in halber Auflösung; der Schnee als eine
Fläche, deren Gefälle das Mondlicht fängt; alle Figuren als ein Stoss
Rechtecke aus einem Bilderbogen, den das Spiel beim Start selbst malt. Die
Spuren sind eine Höhenkarte (6 × 6 Kacheln, 48 m, im Ring), in die jede Pfote,
jedes Rutschen und jeder Sturz gestempelt wird. Fuchs und Hunde sind gebogene
Streifen mit vier Beinen und schwingendem Schwanz. Die Stimmung wandert
(`STUFEN`): Mondnacht, ab 26 s Schneefall, ab 62 s türkiser Nebel, ab 98 s das
Morgenrot; der Mond zieht dabei weiter, und mit ihm drehen die Schatten.
Fehlt WebGL 2 oder geht es verloren, malt eine gewöhnliche Leinwand dieselben
Figuren auf einfacheren Schnee (`?ohnegl` erzwingt das).

**Die Aufzeichnung.** Der Kern rechnet in Schritten von 11 ms, nur mit
+ − × ÷ und Wurzel (`sn`, `cs`, `at2` statt `Math.sin`). Alle drei Schritte
schreibt er eine Probe: a, b der Ort des Fuchses in Dezimetern, c die drei
Eingaben (0 bis 4, zur Basis 5) und 128 beim Ende. Beim Zuschauen rechnet das
Spiel den Lauf aus Saat und Eingaben neu; Meute, Spuren und Brüche sind genau
die von damals. Gegner laufen als blasse Füchse mit.

**Prüfung** (`4g96`): der Pilot in vier festen Nächten; dieselbe Saat, derselbe
Lauf; die Gegenproben (nichts tun, kreisen, Haken halten, wedeln, wild); die
festen Zeiten der Gäste; am leeren Feld Lenken, Haken, Baum, Streifen, Zaun,
Eis, Zusammenstoss, Huhn; Könner gegen Neulinge; Tasten, zwei Finger, Maus;
Tafel mit Rechnung und Grund; das Bild ohne WebGL; ein Lauf, aufgezeichnet und
zweimal angeschaut, auf den Schritt genau gleich.

### Drachenkampf (Dezember 2026)

Uttarayan, das Drachenfest über den Dächern (`drachenkampf.js`, Seite
`/drachenkampf`, id `kiteFight`, Bereich Geschwindigkeit). Eine Taste: **Halten**
zieht die Schnur straff, und der eigene Drachen schiesst der Nase nach, immer
schneller; **loslassen**, und er dreht sich an lockerer Schnur im Kreis und sinkt.
So steuert man echte Kampfdrachen. Fliegt der Drachen straff durch eine fremde
Schnur, ist sie gekappt: ein Punkt, jede weitere kurz danach im selben Zug einen mehr
(höchstens 0,6 s dazwischen, `KETTE`). Kommt ein Roter durch die eigene
Schnur, ist die Runde aus – ebenso auf den Dächern, in den Tauben und am Milan.

**Der Kern.** Zwischen den Marken `Kern: Anfang` und `Kern: Ende` steht die ganze
Regel ohne Bild und Klang: Schritte von 11 ms, Orte auf feste Bruchteile gerundet,
damit jedes Gerät dasselbe rechnet. Was kommt, folgt allein aus Saat und Spielzeit
(`neueWelt`, `weltBis`). Eine Schnur schneidet erst, wenn sie 0,12 s straff ist
(`SCHARF`): Hämmern bringt keinen einzigen Punkt. Das Ende der Schnur ist weich – der
Drachen wird herumgezogen. Über den Dächern bremst warme Luft einen Sturzflug, in den
ersten Sekunden kräftig – sie hebt dann sogar die Nase wieder an, denn Neulinge halten
zuerst einfach fest –, danach immer weniger; eine leichte Brise, die man an den
Fähnchen sieht, verschiebt jeden Takt, den jemand blind durchziehen will.

**Was wann kommt.** Ruhig stehende Drachen von Anfang an, bald auch kreisende (1),
ab 28 s Zwillinge an einer Schnur, ab 44 s Laternenketten (5; dort, wo eine Lampe
hängt, prallt man ab). Gefährliches kommt nach festem Programm, jedes Neue allein:

| Zeit | Neu |
| --- | --- |
| 13,5 s | der Jäger: zielt mit roter Bahn quer über den Himmel, stösst dann zu (3) |
| 28,5 s | die Böe: Fähnchen und Staub zeigen sie 1,9 s vorher an |
| 34 s | die Tauben: Pfeile am Rand, 2,1 s Warnung |
| 40,5 s | der rote Kreiser: Sein Kreis sägt, sobald er nicht mehr blinkt (3) |
| 62 s | der Meisterdrachen: drei Schnüre, jede einzeln zu kappen (1 je Schnur, 10 dazu) |
| 83 s | der Milan kreist vor der Sonne |
| 99,5 s | zwei Jäger zugleich |

Danach mischt sich alles; die Pausen schrumpfen von 5 auf 1,7 s, alle fünfzig
Sekunden kommt ein Meister. Jäger zielen zuerst 2,6 s, am Schluss 1,5 s – immer etwas
länger als eine volle Drehung (1,46 s), damit man jede Richtung noch erwischt. Ihr
Stoss wird von 800 auf 1600 Einheiten je Sekunde schneller. Einen trudelnden Drachen
kann man einfangen (2).

**Die Kurve, gerechnet** (40 Welten je Stufe, `pilotBauen` mit Streuung, Blindheit und
Reaktionszeit einer Hand; Mitte, in Klammern das beste Zehntel): Neuling 25 s (57) und
22 Punkte, geübt 31 s (65) und 42, sehr geübt 54 s (108) und 122, der Pilot ohne
Zittern 95 s (161) und rund 250, längstens 225 s. Nichts tun endet nach 9 s mit
0 Punkten, immer ziehen nach 8 s mit etwa 9, Hämmern (0,1 s) gibt 0 Punkte, blinder
Gleichtakt endet nach rund 25 s am Jäger oder auf den Dächern, mit etwa 20 Punkten.

**Und noch etwas.** Aus einem steilen Sturzflug kurz locker lassen und gleich wieder
ziehen: Die gespannte Schnur schleudert den Drachen mit fast doppeltem Tempo hinaus.
Im Spiel steht davon nichts; wer es findet, merkt es am Knall und am weissen Schweif.

**Das Bild** ist ein Stoffdruck aus Holzmodeln: Alle Formen werden einmal in reinem
Rot, Grün, Blau, Weiss und Schwarz gemalt (die «Druckformen»), erst die Grafikkarte
setzt die Druckfarben ein. So wandert der ganze Himmel samt Stadt von Safran über
Magenta in die Nacht, ohne dass etwas neu gemalt wird. Der Himmel ist ein kurzer
Shader (gebogte Stoffbahnen, Strahlen, Muster, Gewebe), alles andere sind Vierecke aus
einem Bogen in wenigen Aufrufen. Die Dächer im Bild sind genau die Dächer des Kerns.
Fremde Schnüre sind creme, die eigene ist dick und blau gesäumt, rote haben einen
hellen Saum. Gekappte Schnüre fallen als kleine Ketten. Ohne WebGL
(`?ohne-webgl=1` zeigt es) malen dieselben Vierecke auf eine gewöhnliche Leinwand;
fällt die Grafikkarte aus, baut sich das Bild danach neu auf.

**Der Klang.** Die straffe Schnur sirrt höher, je schneller der Drachen ist; locker
knattert das Papier. Jeder Schnitt zischt und gibt einen Tabla-Schlag, in der Kette
immer höher, dazu jubeln die Dächer. Die Roten klingeln mit Glöckchen, bevor sie
stossen.

**Aufzeichnung.** `a`, `b`: Ort des Drachens (für die Geister), `c`: in welchen der
drei Schritte vor der Probe gezogen war (1, 2, 4), dazu 8 am Schluss. Beim Zuschauen
rechnet der Kern den Lauf aus Saat und Zügen Schritt für Schritt neu; er endet dort,
wo er damals endete. Fassung `d1`; wer die Regel ändert, zählt sie hoch.

**Prüfung** (Block 4g104): Pilot in vier Welten im Spiel und in acht am Kern, dieselbe
Saat gibt denselben Lauf (hoch wie quer), Nichtstun, Dauerziehen, Hämmern und
Gleichtakt scheitern, Neues an fester Stelle, Finger, Maus und Tasten, die Tafel mit
ihrer Rechnung, das Bild ohne WebGL, ein eigener Lauf zweimal angeschaut.

### Töpferscheibe (Dezember 2026)

`toepferscheibe.js`, Seite `/toepferscheibe`, Spiel `potteryWheel`, Einheit
«Punkte», Fassung `t2` (bis `t1` sprang noch eine Katze auf den Tisch; jene Läufe
lassen sich nicht mehr anschauen).

**Regel.** Auf der Scheibe liegt ein nasser Klumpen, dahinter leuchtet der
Umriss der Bestellung. Man zieht den Rand mit dem Finger hinauf und folgt dem
Umriss: nach aussen wird das Gefäss weiter, nach innen enger, der ganze Ton
wächst als Drehkörper mit. Wer daneben liegt, bringt ihn ins Eiern; eiert er zu
stark, klatscht alles zusammen. Wer zögert, dem trocknet er von unten her weg
(hell und matt): Holt die trockene Stelle den Rand ein, bricht er. Wer reisst
statt zieht, dem reisst die Wand. Ist die bestellte Höhe erreicht, fährt das
Gefäss durch die Flammen, bekommt seine Glasur und fliegt ins Regal.

**Steuerung.** Der Finger (oder die Maus) nimmt den Rand von dort aus mit, wo er
aufsetzt – irgendwo im Bild, links oder rechts der Achse, gespiegelt. So
verdeckt er weder Rand noch Umriss. Zwischen zwei Gefässen muss man nicht
abheben: Der Ansatz wandert mit nach unten. Tasten: ↑ oder W zieht, ← → oder A D
machen enger und weiter. Der Rand folgt wie an einer straffen Feder (`OM` 24/s),
bei weichem Ton träge (`OM_W` 7,4/s).

**Punkte.** Gefäss k ist 9 + k wert, mal die Güte: im Mittel bis 0,03 Einheiten
neben dem Umriss alles, ab 0,21 nichts (die Scheibe misst 1,6 im Radius). Unter
35 % Güte kommt es zurück und zerbricht; beim zweiten Mal ist Schluss. **Der
Kniff**, den das Spiel nicht verrät: Wer ein Gefäss in einem einzigen raschen und
gleichmässigen Zug hochbringt (ein Ansatz, Güte mindestens 72 %, im Mittel 1,3-mal
so schnell, wie der Ton trocknet, Streuung unter einem Drittel), dem singt der
Ton, die Glasur bekommt Gold, und es gibt die Hälfte dazu. Auf der Tafel steht
nur, wie oft es Gold gab.

**Die Bestellungen** (`FEST`, `topfBauen`): Die Formen der ersten sechzehn sind
fest, ihre Masse aus der Saat. Neues kommt einzeln, beim ersten Mal mit einem
Satz und länger nassem Ton:

| Gefäss | was dazukommt |
| --- | --- |
| 1–4 | Schale, Becher, Vase, Flasche |
| 5 | der Ton sitzt nicht mittig, der Umriss pendelt – mitgehen |
| 8 | weicher Ton: träge, früher lenken |
| 10 | der Umriss erlischt nach 1,9 s (später 1,15 s) |
| 12, 13 | Zwillinge: dieselbe Form noch einmal, ohne Umriss |
| 16 | die Lampe: Man sieht den Umriss nur bis knapp über den Rand |

Ab 17 mischt die Saat vierzehn Formen mit keiner bis zwei Tücken; der erloschene
Umriss und die Lampe kommen nie zusammen.

**Die Kurve** (`TROCKNET`, `NASS`, `FREI`, `STRENG`, `HOECHST`, `RUHE`): Der Ton
trocknet mit 0,36 Einheiten je Sekunde beim ersten, 1,02 beim zehnten, 1,5 beim
zwanzigsten und 3,9 beim fünfzigsten Gefäss; schneller als 3,6 lässt er sich nicht
ziehen. Zugleich schrumpft, was als «auf der Linie» gilt, von 0,18 auf 0,05.
Nachgebildete Menschen (sie zittern, reagieren 220–300 ms verzögert, schneiden
Kurven, lesen Neues erst) kommen in je 200 Welten so weit (10 / 50 / 90 %):

| | Sekunden | Punkte (Mitte) | Gefässe |
| --- | --- | --- | --- |
| erstes Mal | 23 / 36 / 42 | 42 | 8 |
| Neuling | 33 / 48 / 62 | 123 | 13 |
| geübt | 47 / 66 / 90 | 285 | 20 |
| Könner | 76 / 105 / 131 | 1005 | 40 |
| Pilot | 100 / 145 / 178 | 2650 | 64 |

Nichts tun oder nur halten: 4,1 s, 0 Punkte. Gerade hinauf, hochreissen, hämmern:
unter 9 s, höchstens 21 Punkte.

**Das Bild** (WebGL 2): Der Ton ist ein echter Drehkörper – ein Netz, dessen
Weiten als Tafel in die Grafikkarte gehen –, mit Fingerrillen, die sich mitdrehen,
nassem Glanz vom Fenster und einer Trockenfront. Die Werkstatt ist einmal gemalt
(Farbe der Dinge) und wird mit einer kleinen Lichtkarte beleuchtet: rot die Sonne,
grün die Strahlen im Dunst, blau die Lampe. So wandert die Tageszeit mit jedem
Gefäss vom Morgen über die goldene Stunde in die Nacht, ohne dass etwas neu gemalt
wird. Neun Glasuren – attisch, Kobalt, Iznik, Raku mit Goldrissen, Bauhaus,
Majolika, minoisch, Kristall, Indigo – entstehen aus der Saat, ein Schritt je Bild
(`glasurSchritt`), während man zieht. Fertige Gefässe werden einmal in einen
Bildbogen gebrannt und stehen als Bildchen im Regal. Reicht es nicht für flüssige
Bilder, sinkt die Auflösung (`gueteTakt`); ohne WebGL (`?ohnegl`) malt eine
einfachere Fassung dasselbe Spiel mit Canvas 2D. Mit `prefers-reduced-motion`
rüttelt nichts.

**Klang.** Neun eigene Klänge und drei Kulissen (`toe-…`, `a-toe-…` in `klang.js`):
Die Scheibe surrt höher, je schneller sie dreht, und stolpert, wenn der Ton eiert;
die Hand gleitet nass; der Ofen faucht; jedes fertige Gefäss klingt angeschlagen
nach seinem Rauminhalt, bauchig tief, schlank hell, auf einer Fünftonleiter. Tags
sägen draussen die Zikaden, nachts zirpt eine Grille.

**Aufzeichnung.** Der Kern rechnet in Schritten von 11 ms und liest die Hand alle
drei Schritte, auf 1/200 Einheit gerundet. Genau diese Zahlen kommen als `a`
(Weite), `b` (Höhe) und `c` (am Ton, Seite, Ende) in die Aufzeichnung; beim
Zuschauen entsteht der Lauf daraus Schritt für Schritt neu. Rund 38 Zeichen je
Sekunde, das reicht für fünf Minuten.

**Die anderen** (Platz 1, Bestmarke, im Live-Modus alle, höchstens vier) stehen
links am Rand als kleine Krüge in ihrer Farbe: so hoch, wie ihre Hand gerade
zieht, und in Scherben, wenn ihr Lauf zu Ende ist. Wem zugeschaut wird, der steht
selbst an der Scheibe und bekommt keinen Krug (`maleRivalen`).

**Prüfung** (`check-spiele.mjs`, 4g111): Pilot in drei Welten im Spiel und in zwölf
am Kern, dieselbe Saat hoch und quer, dumme Strategien, feste Stellen für Neues,
Kurve, Güte, Finger, Maus und Tasten, Tafel, Klänge, Mitspieler, ohne WebGL, ein
Lauf von Hand aufgezeichnet und zweimal angesehen.

### Boxbude (Dezember 2026)

**Boxbude** (`boxbude.js`, `boxingBooth`, Fassung `b1`, Einheit «Punkte») –
Jahrmarkt um 1900, sieben Gegner, zwei Fäuste. Man steht selbst im Ring und
schaut aus den eigenen Augen: unten die eigenen roten Handschuhe, vor sich ein
Koloss, gemalt wie ein Plakat vom Lithografen (dicke Tuschränder, wenige
Farben, Schatten aus Kreidekorn, Gaslicht von unten). **Wischen weicht aus
(links, rechts, nach unten duckt), Tippen links oder rechts schlägt mit dieser
Faust;** Pfeile und A/D (auch F/J) ebenso, die Maus wie der Finger.

**Der Tipp, der ein Wischen wird.** Beim Aufsetzen weiss noch niemand, was es
gibt. Die Faust hebt sich darum im selben Bild; nach 45 ms Ruhe (`RUHIG`) oder
beim Loslassen schlägt sie zu, ab 11 Punkten Weg (`WISCH`) ist es ein Wischen.
Kommt es erst danach, bricht der Kern die Faust ab, die noch unterwegs ist, und
sie klebt auch nicht in der Deckung fest (Eingaben 6 bis 8). Vom Losschlagen
bis zum Einschlag sind es 88 ms (`SCHLAG`).

**Der Kampf.** Jeder Schlag hat drei Teile: die Eigenheit des Gegners, das
Zeichen und den Flug der Faust. Im Zeichen leuchtet genau die Faust auf, die
kommt: Farbe, Strahlenkranz, hochgezogene Schulter, wütende Brauen und ein Ruf,
der tief klingt, wenn sie von links kommt, hell von rechts und nach unten
wegsackt, wenn man ducken muss. Wer wegwischt, lässt ihn ins Leere laufen:
Er steht offen, Sterne kreisen, und jeder Schlag trifft. Eine Bewegung schützt
von 44 bis 517 ms nach der Eingabe (`AUS_AB`, `AUS_BIS`). Wer in die Deckung
schlägt, prallt ab, steht einen Moment still und macht ihn hastig (`HASTIG`):
Hämmern ist nach sieben Sekunden vorbei.

**Die Gegner,** jeder mit eigenem Zelt, eigener Stimme und eigener Schwäche,
die auch auf seinem Plakat steht:

- **Bäckermeister Bürli** – wischt sich vor jedem Schwinger die Hand an der
  Schürze ab, und zwar die, die kommt.
- **Matrose Hein** (rund 9 s) – schaukelt, lässt den Arm kreisen und schlägt
  immer zweimal, erst die eine, dann die andere Seite; später dreimal.
- **Turnlehrer Zack** (rund 19 s) – täuscht an. Erst wenn der Schnauz zuckt, gilt es.
- **Kraftmensch Herkules** (rund 29 s) – holt tief Luft, dann der Rundschlag: ducken.
  Ab dem dritten Angriff mischt er den Hammer von oben darunter. Lange offen.
- **Känguru Hopsa** (rund 38 s) – hüpft, hüpft, und beim dritten Mal kommen die Füsse:
  zur Seite, egal welche. Der Takt ist jedes Mal ein anderer.
- **Baron von Fein** (rund 50 s) – zieht den Hut, und seine Augen (das rechte hinter
  einem Monokel) gehen die drei blitzschnellen Schläge der Reihe nach durch.
- **Der Box-Automat** (rund 65 s) – Zahnräder, Dampf, zwei Druckmesser als Augen, deren
  Nadeln auf die Seite zeigen; vier, dann bis zu neun Schläge, jeder schneller
  als der vorige.

Die Zeiten gelten für jemanden, der jeden sauber schlägt. Danach kommen alle
sieben gemischt aus der Saat, nie zweimal derselbe, mit mehr Ausdauer und
schneller (`eile`).

**Kein Lebensbalken.** Beim ersten Treffer schwillt ein Auge zu (der Rand wird
dunkel und unscharf), beim zweiten das andere, und das Bild schwankt; der
dritte ist der K. o. Wer einen Gegner umhaut, sieht wieder eine Stufe klarer.
Dem Gegner sieht man es ebenso an: Hut oder Perücke fliegen, wenn er ein
gutes Drittel eingesteckt hat.

**Punkte.** Jeder Treffer einer; in den letzten 0,22 s des Fensters (`GOLD`, die
Sterne ziehen sich golden zusammen) zwei, dafür schliesst es sich. Jeder K. o.
zehn. Und einer, von dem im Spiel nichts steht: der **Kreuzkonter**. Wer mit
einem einzigen, sauberen Schlag genau dann trifft, wenn der andere losschlägt
(±55 ms, `KREUZ`; davor mindestens 1,6 s keinen Schlag, `SAUBER`), schickt ihn
durch die Zeltwand, und im Loch bleibt sein Umriss vor dem Nachthimmel.

**Die Kurve.** Vom ersten Zucken bis zum Einschlag vergehen beim Bäcker 1,7 s;
Zeichen und Flug zusammen dauern bei ihm mindestens 0,71 s, beim Baron
0,44 s, in der dritten Runde noch 0,23 s. Wer trödelt, bekommt es mit einem
Ungeduldigen zu tun: Jeder weitere Angriff desselben Gegners ist 3 % schneller.
Ausgespielt mit nachgebildeten Menschen (je 200 Kämpfe; sie sehen nur das Zeichen,
reagieren verzögert, streuen, verwechseln und lesen Neues langsamer), 10/50/90 %:
Neulinge 12/21/25 s und 4/20/21 Punkte, Geübte 53/75/85 s und 81/117/128,
Könner 77/116/143 s und 127/201/255 (längster Kampf 163 s). Der eingebaute
Pilot, der jeden Schlag auf 165 ms genau sieht, geht in der Mitte nach vier
Minuten k. o. Nichts tun endet nach 9 s mit null Punkten, Hämmern in jedem Takt
nach 7 s mit null, blindes Ausweichen spätestens nach 40 s mit null.

**Das Bild.** Jede Figur ist in Teile zerlegt (Rumpf, Kopf, Nase, Schnauz,
Brauen, Hut, Arme, Hände, fünf Münder), die beim Erscheinen aus Kurven gemalt
und mit einem Kreidekorn schattiert werden (`stein`); sie liegen auf einem
Bogen von 2048 Punkten. Der Bogen des nächsten Gegners entsteht nebenher in
Scheiben von rund drei Millisekunden (`schreiber`, `abspielen`, `voraus`).
Danach rechnet der Prozessor je Bild nur Ecken: 23 Federn stellen die Haltung
(`figurTakt`), jede Faust drückt eine Beule ins Netz, die nachschwabbelt
(`DELLEN`), dann die Kamera, die mit dem Kopf ausweicht. Der Hintergrund sind
drei «Steine» (Streifen, Schatten, Tusche), die erst im Shader mit den Farben
des Gegners gedruckt werden; bei jedem Treffer verrutscht der Passer. Ohne
WebGL 2 malt dieselbe Zeichnung in 2D (`?ohnegl` zum Ansehen), und geht der
Grafikkontext verloren, wechselt das Spiel nach 0,8 s dorthin. Bei
`prefers-reduced-motion` stossen Kamera und Passer nicht.

**Aufzeichnung.** Nur die Eingaben: `c` hält je Probe (33 ms) die drei Schritte
zur Basis 9, dazu 729 am Ende; beim Zuschauen entsteht der Kampf aus Saat und
Eingaben neu. Mitspieler sind als Schattenboxer an der Zeltwand zu sehen, jeder
boxt dort seinen eigenen Kampf.

**Klang.** Drehorgel mit eigenem Walzer, deren Kurbel mit jedem Gegner schneller
geht (`a-box-orgel`); eigen sind auch Backe, Bauch, Deckung, der Schlag im
eigenen Schädel mit klappernden Zähnen, die Rufe (`box-hepp`) und die
Eigenheiten der sieben (`box-eigen`) sowie der Gong. Geprüft in Block 4g103.

### Champagner (Dezember 2026)

`champagner.js`, Seite `/champagner`, Spiel `champagneTray`, Einheit «Punkte», Fassung `c1`.

**Regel.** Man trägt ein Silbertablett voller Champagnerschalen durch einen
Ballsaal der Zwanzigerjahre. Vorwärts geht es von selbst, immer schneller; der
Finger führt nach links und rechts (relativ, überall; die Maus führt dahin, wo
sie ist, ← → oder A und D schieben). Wer die Hand hebt, nimmt im Vorbeigehen
ein Glas. Schluss ist beim Zusammenstoss – oder wenn das letzte Glas gefallen ist.

**Punkte.** Das erste Glas einer Serie einen, das zweite zwei, bis fünf
(`SERIE_BIS`); über dem Gast steht, was er gibt. Fällt ein Glas herunter,
beginnt die Serie von vorn. Die Tafel rechnet vor: Gläser + Serien.

**Das Tablett** (`glaeser`): Jede Schale ist eine Scheibe mit Haftung,
Gleitreibung und Stössen, jede ein wenig anders (`SORTE`). Sie spürt `KOPPEL` der
seitlichen Beschleunigung. Ein Meter in 0,45 s kostet nichts, zwei Meter in
0,3 s werfen zwei von fünf Gläsern hinaus (in den ersten Sekunden verzeiht das
Tablett mehr). Am Rand kippt eine Schale über die Lippe
(`KIPP`), wenn sie zu schnell ankommt oder zu lange hinausgedrückt wird; fährt
man ihr nach, richtet sie sich wieder auf. Das Gewicht neigt das Tablett mit.

**Der Saal** (`reihe`, `gast`, `bar`): Alles hat eine Ankunftszeit; weil das
Tempo nur an der Zeit hängt, ist der Saal für alle derselbe. Jede Reihe sperrt,
wo man gerade geht, und lässt eine Gasse, die man von der letzten aus erreicht
(95 cm breit, später 42). An der Bar füllt sich das Tablett auf 6 bis 14 Gläser,
wenn man in die grüne Spur geht (`BAR_X`). Neues kommt allein und an fester
Stelle (`FEST`):

| Sekunde | Neu |
| --- | --- |
| 2,5 / 6 / 9 | erster Gast, erstes Tanzpaar, erste Bar |
| 14 | Walzerpaare, die quer tanzen (rote Punkte zeigen ihren Weg) |
| 19 / 21,6 | Spiegelsaal; Säulen |
| 25,5 | der Dackel rennt quer – er bellt vorher |
| 30,5 | drei Stufen: Die Gläser hüpfen und haften 0,13 s lang nicht |
| 33 | Pagen kommen entgegen |
| 35,5 | Eisbecher: hoch, schwer, kippen früher |
| 41 / 43 | Wintergarten; Charleston: schneller, der Boden stampft |
| 51,5 / 54 | eine Bar, dann die Drehbühne: Es zieht erst zur einen, dann zur anderen Seite |
| 60,5 | Konfettikanone: 1,6 s Trommelwirbel, dann ein Stoss von der Seite |
| 64 | das Schiff: Der ganze Saal schwankt, immer stärker |
| 68,5 | die kleine Pyramide: drei Schalen, eine obenauf |

**Der versteckte Kniff** (im Spiel nirgends erklärt): Wiegt man das Tablett
sanft im Takt (etwa 20 cm hin und her, anderthalbmal je Sekunde), stossen alle
Gläser in einem Augenblick aneinander (`akkord`, ab fünf Gläsern). Es klingt ein
reiner Akkord, der ganze Saal hebt das Glas, und die nächsten vier Gäste nehmen
eines, egal wie weit weg man vorbeigeht. Alle 9 s einmal möglich.

**Schwierigkeit.** Tempo 4,3 m/s, 6,8 nach 30 s, 11,8 nach 100 s, 23 nach vier
Minuten; der Abstand der Reihen sinkt von 1,75 auf 0,54 s. Gemessen mit
nachgebildeten Spielern (sie sehen 0,22–0,3 s verspätet, zielen und schätzen
ungenau), 10. / 50. / 90. Perzentil:

| Spieler | Sekunden | Punkte |
| --- | --- | --- |
| Neuling | 22 / 40 / 75 | 10 / 23 / 50 |
| geübt | 25 / 76 / 110 | 18 / 60 / 99 |
| Könner | 75 / 100 / 150 | 65 / 92 / 123 |

Nachgebildete Spieler sind erfahrungsgemäss geschickter als echte; darum ist der
Anfang so gelassen, wie er ist. Wer nichts tut, wild reisst, zittert oder pendelt,
endet im Median nach 6 s mit höchstens 3 Punkten, wer am Rand steht, nach 17
bis 22 s mit 3 bis 6.

**Fairness.** Zusammenstösse zählen 20 cm um die Körpermitte und mit einer
Ellipse, die schmaler ist als das Bild; Gäste greifen einen Meter weit. Rot
heisst überall: nicht hier durch. Gold und Grün: hierher. Wer zum ersten
bis dritten Mal spielt, bekommt beim ersten Tanzpaar, bei der ersten Bar und
bei allem Neuen ein Wort an Ort und Stelle.

**Das Bild.** WebGL 2 ohne Bibliothek. Alle Figuren sind gedrehte und gezogene
Körper wie Statuetten (`netzNeu`, `paarBauen` …), beleuchtet aus sechzehn
gemalten Kugeln (`KUGELN`: Gold, Silber, Lack, Seide …) – das kostet einen
Griff in ein Bild je Punkt und keine Lichtrechnung. Der Boden spiegelt, weil der Saal darunter noch
einmal auf dem Kopf steht. Für die Gläser wird der Saal jedes zweite Bild klein
ein zweites Mal gemalt (160 × 160): Sie brechen ihn, das Tablett spiegelt die
Leuchter. Der Champagner ist ein eigener Körper bis zum Pegel, der wie ein Pendel
schwappt (`schauTakt`). Regenbogen, Schatten, Funken und Ziffern liegen in einem
einzigen Rutsch (`fkSenden`). Kommen die Bilder zu langsam, sinkt die Auflösung
(`gueteTakt`); ohne WebGL (`?ohnegl`) malt `maleFlach` denselben Saal flach.

**Klang.** Jedes Glas hat seinen eigenen Ton aus einem C6/9-Akkord – wie sie auch
aneinanderstossen, es passt zur Kapelle (`a-cha-kapelle`: Bass, Banjo, Besen,
gestopfte Trompete), die mit dem Tempo anzieht.

**Aufzeichnung.** `a` wohin die Hand will (mm, alle 33 ms), `b` wo der Kellner
geht (cm), `c` 1 = hier war Schluss. Der Kern rechnet in festen Schritten von
11 ms, nur mit Grundrechenarten und Wurzeln; beim Zuschauen entsteht der Lauf neu.

**Prüfung.** Block `4g106`: Der Pilot trägt über eine Minute, dieselbe Saat gibt
hoch wie quer denselben Lauf, Nichtstun, Randstehen und Reissen bleiben kurz,
Neues steht an seiner Stelle und jede Reihe lässt eine Gasse, das Tablett hält
sanfte Hände aus und scharfe nicht; dazu Serie, Bar, der versteckte Kniff,
Finger, Maus und Tasten, die Tafel, `?ohnegl` und zweimal Zuschauen.

### Abbruch (Dezember 2026)

Bis zum 25. Dezember 2026 hiess es «Abbruchbirne» unter `/abbruchbirne`;
`netlify.toml` leitet die alte Adresse weiter. Bestenliste (`wreckingBall`),
Speicher- und Klangnamen sind dieselben geblieben.

**Die Idee.** Ein riesiger Kran fährt von selbst die Strasse entlang, an seiner
Laufkatze hängt eine tonnenschwere Kugel. Häuser mit rotem Kreuz müssen weg,
bevor der Kran sie erreicht: Fährt er in eine Mauer, ist Schluss. Golden
gerahmte Häuser darf die Kugel nie berühren. Gezählt werden Stockwerke, und wer
tief trifft, holt alles darüber auf einmal herunter.

**Die Steuerung.** Der Finger führt die Laufkatze (links, rechts) und das Seil
(hinauf, hinunter) – als Weg, wo immer er liegt; am Anschlag geht nichts
verloren, niemand muss nachgreifen. Die Maus zeigt direkt dorthin, wo die Kugel
hängen soll, die Tasten (Pfeile oder WASD) schieben. Den Schwung macht allein das
Pendel: Die Kugel ist ein Punkt am Seil, das nur zieht; wird es schlaff, fliegt
sie frei.

**Der versteckte Kniff** (steht nirgends im Spiel): Wer das Seil einzieht, wenn
die Kugel unten durchgeht, gewinnt Schwung – wie auf der Schaukel. Aus kleinen
Schwüngen wird so in einem Zug ein Schlag, der auch Beton bricht. Der zweite:
Der Kamin fällt in Schlagrichtung und nimmt das nächste Haus mit, der Gastank
reisst links und rechts eines mit – auch das zählt.

**Die Punkte.** Fallen m Stockwerke auf einmal, zählen sie 1 + 2 + … + m: +1,
+3, +6, +10, +15 am Ort. Ganz unten trifft man nur mit langem Seil, und dann ist
wenig Platz zum Ausholen. Die Tafel zeigt die Stockwerke und die Zugabe, darunter
woran es lag und wie lange es ging.

**Was dazukommt**, jedes zuerst allein und an fester Stelle (`FEST` im Kern;
die Sekunden gelten für einen geübten Lauf):

| ab | was | was es verlangt |
|---|---|---|
| 0 s | Riegelhaus | weich, zum Lernen |
| 6 s | Backsteinhaus | richtig ausholen |
| 9 s | Denkmal | golden, Fahne, winkende Leute: nicht berühren |
| 15 s | Glashaus | zerspringt ganz, gleich, wo man trifft |
| 27 s | Kamin, dann die Fabrik | kippt eine Sekunde lang wie ein Baum |
| 33 s | Gastank | zischt 0,85 s, dann knallt es |
| 42 s | Plattenbau | nur mit viel Tempo |
| 48 s | noch bewohnt | erst wenn der goldene Rahmen fällt (Pfiff) |
| 58 s | Föhn (ab 300 m) | 1,5 s Streifen und Blätter, dann 3,6 s Wind |

Was dazwischen steht, wechselt mit der Saat (Höhe, Breite, Abstand, Holz oder
Backstein); danach mischt sie ganze Strophen daraus (`strophe`). Der Kran wird stetig
schneller (`TEMPO`: 0,62 m/s am Anfang, 1,95 nach 230 m, 10 nach 900 m), und die
Lücken werden enger. Ist die Strasse vor ihm frei, fährt er schneller auf –
niemand wartet auf das nächste Haus, und wer gut ist, bekommt mehr zu tun.

**Nachgerechnet** mit nachgebildeten Menschen (`.bau/stufen.mjs`, nur der Kern:
sie sehen die Welt 220–300 ms zu spät, führen ungenau und denken verschieden
weit voraus), je 40 Läufe, Median und in Klammern die mittleren 80 %:

| | Sekunden | Punkte |
|---|---|---|
| Neuling | 39 (17–74) | 28 |
| geübt | 81 (67–108) | 171 |
| Könner | 91 (72–118) | 223 |

Nichts tun endet nach rund 16 Sekunden mit 0 Punkten, Stillhalten ebenso, und
stures Wippen kommt höchstens bis zum ersten Denkmal.

**Fairness.** Alles Verbotene ist golden und nichts sonst: Rahmen mit
wanderndem Glanz, dazu Fahne oder Tafel, und es winkt heftiger, je näher die
Kugel ist. Streifen (unter 2,2 m/s) gilt nicht, und das Denkmal ist im Kern an
jeder Seite 28 cm schmaler als im Bild. Hochkant blickt das Bild mit, wenn die
Laufkatze nach rechts ausholt, und steht gleich neben dem Bild etwas Goldenes,
glüht dort der Rand mit einer Fahne. Der Schatten der Kugel auf der Strasse
zeigt, wo sie ist.

**Das Bild.** Ein Plakat der Sechziger: Senf, Türkis, Lachs, Ziegel. Vier
Quartiere, vier Tageszeiten – Altstadt am Mittag, Fabrik im Nachmittag (118 m),
Hochhäuser im Abendrot (250 m), Nacht mit Scheinwerfern (400 m). Hochkant liegt
unter der Strasse das Erdreich mit Saurier, Untergrundbahn und Schatztruhe: Dort
ist Platz für den Daumen. Alles sind Rechtecke aus drei Blättern (2048 × 2048),
die beim Laden einmal mit Canvas 2D gemalt werden; WebGL zeichnet sie in rund
zehn Aufrufen je Bild. Hinter jedem Fassadenfeld liegt ein eingerichtetes Zimmer
(Tapeten, Lampen, Badewannen, Klaviere). Wo die Kugel trifft, löst sich die
Fassade in Scherben, sechzehn je Feld; bricht ein Stock, fallen die oberen einzeln
nach. Die Tageszeit ist eine Multiplikation im Schattierer (`u_mal`, `u_dazu`).
Ohne WebGL (`?ohnegl`) zeichnet derselbe Code mit Canvas 2D.

**Der Klang.** Selbst gebaut: Stein, Holz, Glas und Blech brechen verschieden,
der Einsturz grollt Stock für Stock tiefer, danach prasselt der Schutt, das Seil
ächzt mit dem Zug, die Kugel rauscht mit dem Tempo, der Diesel läuft mit. Fällt
ein Klavier, hört man es.

**Aufzeichnung.** Gerechnet wird in Schritten von 11 ms, nur mit Grundrechenarten
und Wurzeln. Alle 33 ms wird die Hand gelesen und gerundet (a: Laufkatze je 6 cm,
b: Seil je 8 cm); der Kern rechnet nur mit diesen Zahlen, darum entsteht beim
Zuschauen derselbe Lauf Schritt für Schritt neu. c ist der Weg des Krans in
Dezimetern, für die Geister.

**Geprüft** in `scripts/check-spiele.mjs`, Block 4g102: feste Stellen, Kurve,
Punkte je Schlag, Denkmal und bewohntes Haus, der Schwung beim Einziehen, dumme
Strategien, hoch wie quer derselbe Lauf, Finger, Maus und Tasten, Tafel, zweimal
Zuschauen.

### Fahnenschwinger (Dezember 2026)

**Fahnenschwinger** (`fahnenschwinger.js`, `flagThrow`, Fassung `f1`,
Einheit «Punkte») – ein Plakat der Schweizer Moderne, das lebt: wenige
ruhige Flächen (Himmel, Alpenkamm, Wiese), davor eine riesige Fahne aus
Seide, durch die das Licht scheint, und darunter klein der Schwinger in
Tracht. **Finger unten: die Hand hält den Stock und folgt dem Finger.
Loslassen im Schwung: die Fahne fliegt. Wieder aufsetzen: die Hand greift
dort zu, wo der Finger ist – gefangen ist sie nur am freien Griff** (hell,
rot geringelt, am Ende der Knauf aus Messing), nicht am Tuch. Mit der Maus
ebenso; mit den Tasten bewegen die Pfeile (oder WASD) die Hand, die
gehaltene Leertaste schwingt im Kreis, Loslassen wirft, Drücken greift zu.

**Die Regel.** Quer über den Platz hängt ein Band. Jeder Wurf muss darüber,
und mit jedem gelungenen steigt es (`hoehe(n)`: 3,95 m am Anfang, 6,3 m beim
9. Wurf, 10,3 m beim 24.). Bleibt die Fahne darunter, reisst es: eine
Verwarnung (die gelbe Karte oben rechts). Der Alphornbläser am Rand hält
seinen Ton nur so lange, wie der Ring um die Hand reicht (`ton(n)`: 7,5 s,
nach fünf Würfen 5,6, nach 15 noch 3,7, nach 50 noch 1,7) – wer bis dahin
nicht wirft, bekommt ebenfalls eine. Die zweite im selben Akt beendet die
Runde, ein neuer Akt löscht sie. Berührt die Fahne den Boden, ist sofort
Schluss – nur beim allerersten Wurf hebt er sie mit einer Verwarnung auf. **Punkte**, gutgeschrieben erst beim Fangen: 1 für den Wurf, 1 für
jede halbe Drehung in der Luft (die grosse Zahl am Himmel zählt mit), 2 für
den Knauf, das äusserste Ende des Griffs, 5 für einen gefangenen Zuwurf.
Hoch und mit viel Drall zu werfen bringt also ein Mehrfaches – und die
Fahne ist oben länger dem Wind ausgesetzt.

**Der Ablauf** ist fest (`PLAN`), gewürfelt sind nur Richtungen, Stärken und
Orte. Jedes Neue kommt zuerst allein und wird oben kurz angesagt:

- Würfe 1–3 ruhige Luft, **Wind** ab dem 4. (Rauch, Gras und Wimpel zeigen
  ihn), **Böen** ab dem 6.: Bögen laufen 1,2 s vorher übers Bild, am Rand
  blinken drei Winkel in ihre Richtung.
- **Zwei Bänder** ab dem 9.: Der Scheitel muss dazwischen liegen.
- **Die grosse Fahne** ab dem 11.: 1,22-mal so gross, träge.
- **Dohlen** ab dem 13.: Sie sitzen auf dem Band und fliegen auf, sobald man
  wirft; wen sie im Tuch treffen, dem geben sie einen Drall.
- **Zuwurf** ab dem 16.: Ein zweiter Schwinger ruft und wirft seine Fahne,
  während die eigene fliegt: fangen, zurückgeben, die eigene fangen.
- Danach mischt die Saat (`SPAETER`).

Alle fünf Würfe ein **neuer Akt**: Eine Farbwelle färbt die Fahne neu ein
(Kreuz, Sonne, Steinbock, Edelweiss, Bär, Stern – eigene, geflammte
Zeichen), und das Licht wechselt in anderthalb Sekunden: Morgen, Mittag,
Föhn, Abendglühen mit der Sonne im Rücken des Tuchs, Fackelnacht mit
Feuerwerk, Schnee.

**Das Verborgene.** Wer die Fahne am Stück zweimal ganz im Kreis führt
(`ROLL`), wickelt das Tuch um den Stock: Losgelassen fliegt sie wie ein
Speer, rund doppelt so hoch, entfaltet sich im Scheitel mit einem Knall und
wirbelt fast ungebremst herunter: mehr halbe Drehungen, aber viel schwerer zu
fangen.
Im Spiel steht davon nichts.

**Milde.** Ohne Schwung nach oben (`WURF0`) lässt er sie nicht los: Wer nur
antippt oder absetzt, verliert nichts. Die Hand zählt beim Wurf mit dem
besten der letzten neun Schritte (0,1 s); ein kurzer Tipper greift 33 ms
lang; die Hand bleibt nach dem Aufsetzen am Anfang 0,3 s offen, später 0,2 s
(`OFFEN`), und der Griff fängt in 0,82 m Umkreis, nach 18 Würfen in 0,56 m
(`R0`…`R2`) – je weiter der Blick zurückgeht, desto weiter greift sie.

**Der Kern** (`kernBauen`, `pilotBauen`) rechnet in festen Schritten von
11 ms nur mit Grundrechenarten und Wurzeln (eigener Sinus): Die Hand ist eine
Feder zum Finger, der Stock ein träger Stab mit Schwerpunkt ausserhalb der
Hand (`halten`), in der Luft ein freier Körper; das Tuch bremst, dreht und
treibt ihn über eine feste Formel (`fliegen`). Beim Greifen geht der Schwung
in die Drehung um die Hand über (`fangen`). Dieselbe Saat und derselbe Finger
geben auf jedem Gerät denselben Lauf.

**Aufgezeichnet** wird alle drei Schritte, wo der Finger ist (a, b in cm) und
in welchen der drei er aufliegt (c: 1, 2, 4; 64 am Ende). Zuschauen spielt
den Lauf daraus Schritt für Schritt nach; die Gegner stehen als blasse
Schwinger auf der Wiese.

**Die Seide** (`tuchTakt`) ist ein Gitter aus 15 × 19 Punkten in drei
Dimensionen (Verlet, 120-mal in der Sekunde): Luft drückt quer aufs Tuch,
Fäden halten die Abstände, kein Punkt kommt weiter vom Stock weg, als das Tuch
lang ist. Fürs Bild wird es doppelt so fein gerechnet und von einem eigenen
Programm beleuchtet: Licht von vorn, Licht durchs Gewebe (die Farbe wird
satter), Schatten in den Falten, ein Glanz quer zum Faden, die Sonne als
Scheibe dahinter, nachts die Fackeln von unten. Sie entscheidet nichts. Alles
Übrige sind Dreiecke in einem einzigen Puffer. Ohne WebGL (`?ohnegl` zum
Ansehen) malt dieselbe Welt in die 2D-Leinwand.

**Klang:** Die Seide rauscht und knattert nach dem Tempo des Tuchs
(`a-fah-seide`), das Alphorn hält einen Naturton, der mit dem Band steigt und
gegen Ende zittert (`a-fah-alphorn`), dazu eigene Geräusche für Schnalzen,
Griff, «Ahh», Treichel, Riss, Dohle, «Hopp!», Ruf und Boden.

**Abgestimmt** mit einem Piloten, der verspätet sieht, streut und Neues erst
liest (im Kern gerechnet, je 60 Läufe, mittlerer Lauf): erste Runde 20 s und
7 Punkte, geübt 31 s und 42, Könner 67 s und 128, ohne Fehler 116 s und 246.
Nichts tun, nur halten und hämmern enden nach 15 bis 19 s ohne Punkt.

### Hosenlupf (Dezember 2026)

**Hosenlupf** (`hosenlupf.js`, `swissWrestling`, Fassung `h1`, Einheit
«Punkte») – Schwingen: zwei Männer in Zwilchhosen, am Gurt verhakt, in einem
gewaltigen Rund voller Menschen (2D-Canvas). **Links halten drückt nach
links, rechts halten nach rechts, beide zugleich lupfen** (oder ein Wisch
nach oben; Tasten ← →, A D, ↑, W, Leertaste). Wer mit beiden Schultern im
Sägemehl liegt, hat den Gang verloren. Der eigene ist das Ende; nach dem des
andern kommt der Nächste, etwas schneller und fester. Keine Uhr: Wer nur
wartet, wird geworfen.

**Die Physik.** Jeder Schwinger ist Hüfte, Nacken und zwei Füsse
(`figur`, `muskeln`, `unterschritt`): Beine als Federn, der Rumpf richtet
sich auf, der Griff hält den Nacken des einen an der Hüfte des andern. Die
Füsse setzen nach, sobald der Schwerpunkt über den Stand hinausläuft – wer
gerade einen Fuss in der Luft hat, steht schlecht. Darauf kommt es an:

- **Wiegen.** Drücken, warten, bis er sich dagegenstemmt, dann umkehren: Er
  stolpert über den eigenen Gegendruck.
- **Lupfen.** `lupfWert` misst, wie schlecht er steht und ob er schon in die
  Richtung unterwegs ist. Unter `LUPF_MIN` geht der Lupf ins Leere, man
  steht auf einem Bein und wird leicht umgeworfen. Vergebene Lupfe kosten
  Atem (`atem`) – Hämmern scheitert darum am zweiten Gegner.
- **Dagegenhalten.** Den Angriff kündigt jeder an: Er senkt die Hüfte,
  schnaubt, scharrt mit dem Fuss, und Pfeile im Sägemehl zeigen wohin.
  Dagegenhalten fängt ihn ab; wer in den Angriff hineinlupft, nimmt seinen
  Schwung mit.

**Punkte.** Je Gang 10, dazu 1 bis 10 für den Wurf: bis 6,5 für die
Flughöhe, bis 4,4 für die Drehung (`gewonnen`). Beides steigt dort auf, wo
er landet.

**Die Gegner** kommen neun Gänge lang in fester Folge, danach mischt die Saat
(`FOLGE`, `SPAETER`). Name und Eigenart stehen beim Antreten kurz am Himmel.

- **Lehrling** – leicht und wacklig, wartet lange.
- **Metzger** (um 5 s) – schwer, schiebt nur.
- **Senn** (um 10 s) – zieht an sich.
- **Der Lange** (um 16 s) – hebelt von oben, kippt selber leicht.
- **Turner** (um 22 s) – kurze Schritte, springt einen an.
- **Zwillinge** (um 28 s) – zwei nacheinander, ohne Pause dazwischen.
- **Der Böse** (um 39 s) – mit Eichenkranz; täuscht an und greift dann von
  der andern Seite an, kontert jeden zu frühen Lupf.
- **Junger Muni** (um 46 s) – der Lebendpreis, doppelt so schwer; muss
  zweimal aufs Kreuz.

Die Zeiten gelten für den eingebauten Schwinger.

**Das Wetter** zieht von links über den Platz und wechselt alle zwei Gänge
(`wetterBei`): Morgen; Mittag; Föhn mit Böen, die beide schieben (die Fahnen
zeigen sie 1,15 s vorher, `BOE_A`); Gewitter mit nassem, rutschigem
Sägemehl; der Schlussgang im Abendrot.

**Die Kurve.** Bis zum zehnten Gang warten alle immer kürzer, danach werden
sie mit jedem Gang schneller, stärker und standfester (`gegnerBauen`).
Zwischen Ansage und Angriff bleiben immer mindestens 0,7 s. Nachgebildete
Menschen (je 60 bis 80 Welten; unteres Zehntel /
Mitte / oberes Zehntel): Neulinge 11 / 18 / 31 s, Geübte 11 / 29 / 58 s,
Könner 17 / 58 / 112 s; Könner, die in jeden Angriff hineinlupfen, 24 / 80 /
135 s. Nichts tun endet nach 7 s mit 0 Punkten, dauernd drücken nach
höchstens 14 s, Hämmern nach 7 s.

**Der Kniff** (im Spiel steht er nirgends): der Nachlupf. Wer unter dem
Fallenden stehen bleibt und nochmals lupft, wenn er auf Brusthöhe kommt,
wirft ihn ein zweites Mal hoch – je 5 Punkte mehr, bis fünfmal (`NACH_MAX`,
`NACH_P`).

**Das Bild** – im Geist von Ferdinand Hodler: kräftige Konturen, klare
Flächen, Bergketten in Bändern, Wolken als wiederholtes Ornament. Fünf
Schichten je Wetter (Himmel, Volk, Jubel, Boden, erste Reihe) sind
vorgemalt; das nächste Wetter malt `malTakt` in kleinen Stücken, während noch
geschwungen wird. Das Publikum liegt in 14 Streifen – eine La Ola hebt sie
nacheinander. Die Schwinger zeichnet jedes Bild neu: Edelweisshemd, Zwilch,
Schnauz, Gesichter mit Mühe, Schreck, Wut und Freude; das Sägemehl haftet am
Rücken, bis der Sieger es dem Verlierer abwischt. Neulinge (weniger als drei
Runden) bekommen kurze Hinweise über den Köpfen. `prefers-reduced-motion`:
kein Rütteln, kein Blitz, ein Drittel der Teilchen.

**Der Klang.** 14 Plätze, fünf davon eigens gebaut: Zwilch, Aufprall,
Schnauben, Keuchen, Jauchzer. Das Rund (`hosenlupf.publikum`) raunt, wenn
einer wankt, und braust auf, wenn einer fliegt.

**Aufzeichnung.** `a` und `b` sind die Hüften (cm, für die Geister), `c`
hält je Probe (33 ms, drei Schritte zu 11 ms) links und rechts, 64 heisst
Schluss. `zuschauenTakt` rechnet daraus denselben Lauf Schritt für Schritt
neu. Die Saat gibt zwei getrennte Folgen (`folge`): eine für die Gegner, eine
für den Kampf – ein Blick voraus (`kursText`) verschiebt darum nichts.

**Prüfung** (Block 4g105): vier Gänge des eingebauten Schwingers im Spiel,
hoch wie quer gleich; zwölf Welten am Kern; dumme Strategien scheitern früh;
feste Folge und Wetter; Ansage mindestens 0,7 s; Finger, Maus, Tasten, Wisch;
Tafel mit Rechnung; ein eigener Lauf, zweimal angeschaut.

### Primadonna (Dezember 2026)

**Primadonna** (`primadonna.js`, `primaDonna`, Fassung `p1`, Einheit «Punkte»)
– ein barockes Papiertheater (WebGL 2): Links steht die Sängerin, gross wie
die Bühne, und ihr Stufenrock fährt mit der Tonhöhe aus wie ein Fernrohr. Eine
Eingabe: **Halten heisst singen, die Höhe des Fingers ist die Tonhöhe,
loslassen heisst Luft holen.** Hochkant ist das Notenblatt im Orchestergraben
die Daumenfläche (gestreckt), auf der Bühne gilt der Finger eins zu eins; Maus
ebenso, Tasten ↑/↓ und Leertaste.

**Die Stimme** läuft als Band mit 19 m/s (`C`) über die Bühne – was sie eben
sang, ist weiter rechts noch unterwegs. Gläser kommen ihr auf ihrer Tonhöhe
entgegen; trifft das Band eines lange genug (`need`: 0,14 s am Anfang, 0,085 s
in der siebten Arie), zerspringt es. Der Atem reicht 3,1 s (`ATEM`) und ist
nach 0,75 s wieder voll (`HOLT`); ist er leer, kippt die Stimme, bis man
loslässt.

**Drei Seile** halten den Leuchter über ihr. Jeder Fehler zerreisst eines –
ein Glas kommt heil an, die Stimme trifft Rotes, ein Kohlkopf trifft sie. Eine
Arie ohne Fehler knüpft eines wieder an. Reisst das dritte, sitzt ihr der
Leuchter als Krone auf dem Kopf.

**Punkte:** ein Glas 1, ein grosses 2, ein ganzer Lauf im Bogen 3 dazu, eine
durchgelassene Rose 3, ein weggesungener Kohlkopf 1, eine Arie ohne Fehler 10.

**Die sieben Arien** (alle gemeinfrei, `ARIEN`) – die Gläser sind die Noten,
wer sie trifft, singt die Melodie. Jede hat ihr Bühnenbild, und jede bringt
etwas Neues an fester Stelle:

1. **Ode an die Freude** (3 bis 14 s) – Gläser, ein grosses zum Aushalten,
   ein erster Lauf.
2. **La donna è mobile** (ab 16 s) – Rotes: Brille, Monokel, Spiegel, Hund.
   Die erste Brille hängt immer zwischen dem 3. und 4. Glas auf 71,5.
3. **Habanera** (ab 30 s) – lange Läufe die Tonleiter hinunter.
4. **Barcarole** (ab 46 s) – alles wiegt sich in den Wellen (`wiegt`).
5. **O mio babbino caro** (ab 60 s) – Rosen, die man durchlässt.
6. **Wilhelm Tell** (ab 77 s) – Kohlköpfe aus dem Publikum und Glöckchen, die
   nur der Anfang eines neuen Tons sprengt (`SPITZE`): antippen.
7. **Königin der Nacht** (ab 93 s) – alles zusammen, am schnellsten.

Dann da capo: ein Drittel schneller (`DACAPO` 1,3), danach mit jedem Durchgang
noch einmal, mit mehr Rotem, Rosen und Kohl in jeder Arie.

**Die Kurve.** Die Gläser kommen mit 2,45 m/s in der ersten und 3,9 m/s in der
siebten Arie; die Trefffläche schrumpft von 1,65 auf 1,1 Halbtöne (`TOL0`,
`TOL1`). In der Simulation (80 Läufe je Stufe) kommt ein Neuling auf 21 bis
36 s, wer geübt ist auf 37 bis 65 s, ein Könner auf 72 bis 108 s (höchstens
135); der fehlerarme Pilot scheitert nach 140 bis 217 s. Schweigen, Halten,
Wischen und Hämmern enden nach 7 bis 9 s.

**Fair:** Alles hängt an Saat und Spielzeit (`LernappZufall`), nichts an der
Bildrate. Rotes ist mindestens 1,1 s zu sehen und klebt nie an einem Glas
(`geht`); das vorderste Ding schluckt die Stimme, dahinter ist man sicher.
Nach einem Fehler ist 0,9 s Schonzeit, in der ersten Arie 1,5 s (`SCHON0`).

**Das Bild.** Alles ist beim Laden gemaltes Papier in vier Atlanten, dazu
sieben Bühnenbilder aus mehreren Reihen, die im Hintergrund in Häppchen
entstehen (`malenTakt`). Das Glas bricht das Bühnenbild hinter sich
(`GLAS_FS`), die Stimme ist ein eigenes Leuchtband (`BAND_FS`). Vor dem Start
singt der Pilot stumm vor. Kommen die Bilder zu langsam, sinkt die Auflösung
(`gueteTakt`) – immer **vor** dem Zeichnen, sonst blitzt ein leeres Bild auf.
Ohne WebGL 2 malt dieselbe Funktion `blatt` auf eine 2D-Leinwand (`?ohnegl`).

**Klang.** Die Stimme und das Orchester sind selbst gemacht (eigene
Schleifen und Klänge, Vorsilbe `pri-`); jedes Glas klirrt auf seiner Tonhöhe.

**Aufzeichnung.** Alle 33 ms: `c` die Höhe des Fingers in Promille × 8, dazu 1
solange er singt und 4 am Ende; `a` die Tonhöhe der Stimme × 10 (0 = still);
`b` die Seile. Zuschauen rechnet den Lauf daraus Schritt für Schritt neu.

**Versteckt:** Wer den höchsten Ton 1,45 s lang hält (`HC_T`, einmal je Arie),
sprengt alles, was gerade auf der Bühne ist – Gläser zählen, Rosen bleiben.
Steht nirgends im Spiel.

**Prüfung:** Block 4g107 in `scripts/check-spiele.mjs` – der Pilot in zwölf
Welten, drei Bildraten, hoch und quer derselbe Lauf, die Gegenproben, Neues an
seiner Stelle, Finger, Maus und Tasten, die Tafel, dann ein Lauf ohne WebGL,
aufgezeichnet und zweimal angeschaut.

### Geisselchlöpfer (Dezember 2026)

Ein verschneiter Schwyzer Dorfplatz in der blauen Stunde vor dem
Dreikönigstag, Nebel so dicht, dass man die Häuser nur ahnt. Aus dem Nebel
kommen Wintergeister mit roten Holzmasken auf drei Laternen zu; in der Mitte
steht der Chlöpfer im weissen Hirthemd mit der Geissel. **Nur der Knall löst
Geister auf** – die Schnur allein tut ihnen nichts –, und jeder Knall reisst
den Nebel ringförmig auf, bis man dahinter Dorf, Kirchturm und die beiden
Mythen im Mondlicht sieht. Geht die letzte Laterne aus, ist die Nacht verloren.

**Steuerung.** Der Finger führt die Hand, nicht die Schnur: Er liegt irgendwo,
und die Hand folgt seiner Bewegung im Kreis um die Schulter (39 CSS-Pixel sind
eine Einheit, auf jedem Gerät gleich). Mit der Maus genügt Bewegen ohne
Drücken; mit Tasten drehen ← →, ↑ ↓ stellen die Weite, die Leertaste schlägt.
Ausholen, zuschlagen, zurückziehen: Die Bewegung läuft als Welle durch die
Geissel, und wo die Spitze umschlägt, knallt es. Länger gezogen knallt weiter
draussen; blosses Rühren gibt kaum je einen Knall.

**Die Geissel** ist gerechnet: ein Stecken und eine Kette aus 25 Gliedern, zur
Spitze immer leichter (Verlet, Teilschritte von 1,1 ms, `geisselTeil`). Drei
sanfte Hilfen machen sie verlässlich, ohne dass man sie sieht: Die Welle der
Hand wird unterwegs verstärkt, die Schnur in die Richtung des Zugs geführt und
zu scharfe Knicke geglättet. Von 48 geprüften Zügen (acht Richtungen, drei
Längen, zwei Tempi) knallen mindestens 42, höchstens fünf liegen mehr als 13°
daneben. Auch ein Zug ohne Ausholen oder ohne Zurückziehen knallt, nur zu
gemächlich (100 Pixel in mehr als einer Drittelsekunde) oder zu kurz darf er
nicht sein. Wer sofort wieder schlägt, knallt matter: Volle Wucht hat die
Geissel nach 0,46 s.

**Punkte.** 1 je Geist; mehrere mit einem Knall geben 1 + 2 + 3 …, die Zahlen
stehen am Ort. Warten, bis ein Rudel beisammen ist, lohnt sich also – und ist
gefährlich, denn ein Geist an der Laterne bläst sie in 0,64 s aus. Der Wilde
Mann gibt 2 + 3 + 5.

**Die Nacht** (`PLAN`) hat eine feste Reihenfolge, gewürfelt ist nur, woher was
kommt; Neues kommt einzeln und mit einer Zeile angesagt:

| ab | Neues | Was es verlangt |
| --- | --- | --- |
| 0 s | Nebelhuschen, ab 8 s zu zweit | ein Knall |
| 15 s | Holzmaske mit Hörnern | zwei Knalle: der erste zerbricht die Maske |
| 22 s | der Schnelle | kommt im Bogen; Pfiff und Licht am Rand 1,3 s vorher |
| 29 s | Kinder mit Räbeliechtli | kein Knall darf sie treffen, sonst geht vor Schreck eine Laterne aus |
| 37 s | der Wilde Mann | drei Glocken in der leuchtenden Reihenfolge, 15 s Zeit; dafür brennt eine Laterne wieder, sonst stampft er eine aus |
| 50 s | Westwind | drückt die Geissel ab: gegenhalten |
| 64 s | Nebelbank | verbirgt, was darin ist; nur ein Knall reisst sie auf |
| 72 s | Sternsinger | wie die Kinder, breiter |
| 99 s | der Hund | wie die Kinder, viel schneller |

Danach mischt sich alles, zwei und drei Störungen zugleich, und jeder sechste
Abschnitt bringt den Wilden Mann. Das Tempo der Geister steigt von 1,1 auf 2,6
nach einer, 3,6 nach zwei und 4,7 Einheiten je Sekunde nach drei Minuten, der
Abstand zwischen zweien fällt von 2,0 auf 0,84, 0,5 und 0,34 s.

Simuliert mit je 30 Läufen und nachgebildeten Händen (Reaktion, Streuung,
Verwechslungen; jeweils die Mitte): beim allerersten Mal 25 s und 10 Punkte,
Neulinge 63 s / 47, Geübte 78 s / 80, Könner 108 s / 134; der Pilot kommt auf
123 s / 214. Nichts tun oder Rühren ist nach 9–12 s vorbei und gibt 0 Punkte,
blind reihum schlagen nach rund 41 s mit 19 Punkten. Echte Hände sind
eher ungeschickter als die nachgebildeten.

**Der versteckte Kniff** (steht nirgends im Spiel): der **Doppelchlapf**. Wer
0,15 bis 0,47 s nach einem vollen Knall im Gegenschwung – also in die
Gegenrichtung – noch einmal knallt, dessen zweiter Knall ist riesig (Halbmesser
2,7 statt 1,2 Einheiten), zerbricht Masken auf einmal und räumt eine Nebelbank
weg. Danach braucht er 2,2 s, bis er wieder gelingt.

**Das Bild.** WebGL 2: Der Platz wird je Bildgrösse einmal gemalt, aber nicht
in Farben, sondern als Helligkeit, eigenes Licht und Nähe; der Shader färbt ihn
nach der Stunde ein (Blau, Nacht, Violett, Morgenrot) und lässt die Laternen
darauf leuchten. Darüber liegt der Nebel: Die Dichte rechnet ein grobes Gitter,
in das jeder Knall ein Loch mit Wulst reisst, das sich langsam schliesst; die
Struktur kommt aus einer Rauschtextur, die der Knall mitverzerrt. Mit jeder
ausgeblasenen Laterne wird er dichter und dunkler. Figuren, Funken und die
Geissel als goldener Pinselzug sind Vierecke aus einem Bogen. Fast alles ist
silberblau – nur Gold und das Rot der Masken nicht. Ohne WebGL
(`?ohne-webgl=1`) malt eine 2D-Leinwand dasselbe einfacher, bei Kontextverlust
wird neu aufgebaut, ein Regler senkt bei zähen Geräten die Bildpunkte. Der
Knall klingt je nach Tempo der Spitze anders, mit dem Echo von vier Hauswänden;
davor zischt die Schnur.

**Aufzeichnung** (Fassung `g1`): Die Geissel hängt am Finger und rechnet mit
ihm, der Platz rechnet in festen Schritten von 11 ms und erfährt von ihr nur
den Knall – gerundet auf genau die Zahl, die auch gespeichert wird (Ort auf
1/32 Einheit, Tempo in 16 Stufen, Schritt). Alle 33 ms stehen in a und b die
Hand, in c der Knall. Beim Zuschauen entsteht aus Saat und Knallen derselbe
Lauf Schritt für Schritt; die Schnur zeichnet die Hand nach, und ihre Spitze
wird dorthin geführt, wo es damals knallte.

**Prüfung** (Block 4g101): der Pilot in festen Welten, dieselbe Saat = derselbe
Lauf hoch, quer und ohne WebGL, die 48 Züge, jede Regel einzeln, Neues an
fester Stelle, Finger, Maus und Tasten, die Tafel mit der Rechnung und zweimal
Zuschauen.

### Burgbelagerung (Dezember 2026)

Eine Buchseite, die lebt: Hasen mit Spiessen, Ritter auf Schnecken und ein
Drache aus der Initiale ziehen gegen die eigene Burg. Drücken, schwingen,
loslassen – **wer die Mauer erreicht, bricht sie; danach entscheidet das Tor**
(`burgbelagerung.js`, Kennung `castleSiege`, Einheit «Punkte»).

**Steuerung.** Ein Finger irgendwo, die Maus oder eine Taste (Leertaste,
Enter, ↑, →). Drücken lässt das Gegengewicht fallen, der Arm schwingt;
Loslassen öffnet die Schlinge. Nach 0,22 s (`N0`) fliegt der Stein steil und
nah (4,9 Ellen), nach 0,57 s (`N1`) am weitesten (14,4), danach bis 0,9 s
(`N2`) immer flacher und härter: Er rollt und mäht. Vor 0,22 s plumpst er
herunter. Nachladen 0,5 s; wer schon drückt, schwingt, sobald der Stein
liegt. In den ersten drei Runden zeigen Punkte den Anfang der Bahn. Alle
laufen weiter, während der Stein fliegt (1,6–1,9 s): vorhalten.

**Punkte.** Der erste Angreifer eines Steins zählt 1, der zweite 2, der
dritte 3 … Ein gekippter Turm gibt 5 dazu, und wen er begräbt, zählt in
derselben Reihe weiter. Der Drache gibt 10 dazu, ein abgeschossener fremder
Stein zählt wie ein Angreifer. Unter der Zahl auf der Tafel steht die Rechnung.

**Die Seiten** (`NEU`, `seiteBauen`): Nach jeder Welle blättert das Pergament
um (0,95 s; der Arm schwingt weiter, der Stein fliegt weiter), und die Mauer
steht wieder. Was neu ist, steht fest, kommt zuerst allein und langsam und
wird einmal je Runde als Rubrik angekündigt:

| Seite | ab etwa | Neu | Regel |
| --- | --- | --- | --- |
| 1 Gold | 0 s | Hasen | einer, zwei, drei, vier |
| 2 Zinnober | 10 s | Schnecke, Leiter | nur von oben (flach prallt ab); rennt |
| 3 Nacht | 25 s | Turm, Schildkröte | oben treffen, er kippt nach hinten; nur flach unten durch |
| 4 Winter | 40 s | Schleuder, Storch | schiesst zurück, ihr Stein ist abfangbar; bringt eine Bombe – getroffen lässt er sie auf die Seinen fallen |
| 5 Lapis | 60 s | Rammbock | drei Treffer |
| 6 Hölle | 75 s | Drache | vier Treffer; er kriecht aus der Initiale |
| 7 … | | alles gemischt | der Drache auf jeder vierten Seite wieder |

Nach 14 und dann je 22 Treffern liegt etwas Besonderes in der Schlinge: eine
Kuh (walzt alles nieder), ein Fass Bienen, brennendes Pech.

**Der versteckte Kniff.** Wer über den Anschlag hinaus hält (über 1,0 s),
dessen Arm schwingt zurück; lässt er dort los, fliegt der Stein verkehrt
herum gegen die eigene Glocke. Der Schlag verwirrt das Heer zwei Sekunden lang –
einmal je Seite. Im Spiel steht davon nichts.

**Zweimal derselbe Wurf.** Wer zweimal fast im selben Augenblick loslässt (vier
Schritte, 44 ms), dessen zweiten Wurf kennen die Hasen: Über den flachen
hüpfen sie hinweg, vor dem steilen springen sie zur Seite. Nach 2,75 s
(`MERKT`) haben sie ihn vergessen. Kuh, Bienen und Pech treffen immer,
Schnecke, Turm und die anderen Grossen merken sich nichts. Beim ersten Mal je
Runde steht im Bild, warum. Vorher legte ein fester Takt einen Riegel, durch
den niemand kam (Loslassen nach 0,45 s: im besten Lauf 113 s und 658 Punkte);
jetzt muss man hinschauen.

**Die Kurve.** Tempo +5 % je Seite, ab der siebten +7 %, dazu dichtere
Gruppen. Nachgebildete Spieler (sehen Neues 0,25–0,5 s später, lassen auf
14–75 ms genau los, 100 Läufe je Stufe, in Klammern acht von zehn Läufen):

| | Zeit | Punkte |
| --- | --- | --- |
| Neuling | 19 s (13–45) | 15 |
| Nach zehn Runden | 61 s (28–89) | 358 |
| Geübt | 79 s (48–128) | 455 |
| Könner | 91 s (69–150) | 586 |
| Fast fehlerlos | 114 s (70–158), nie über 214 | 842 |

Nichts tun, Dauerhalten und schnelles Tippen enden nach 12–13 s mit 0 Punkten,
wildes Drücken nach 27 s mit 40. Blind im Gleichtakt, jede Haltezeit von 0,2
bis 1,3 s in Schritten von 0,05 s, je 30 Welten: höchstens 16 s und 6 Punkte;
mit zittriger Hand (30 ms) im schlimmsten Median 17 s und 12 Punkte, im besten
einzelnen Lauf 31 s und 87.

**Rechnen und Zuschauen.** Feste Schritte von 11 ms in Ellen, nur
Grundrechenarten und Wurzeln; der Schwung ist eine Tabelle (`WURF`). Jede Seite
hat ihren eigenen Würfel aus der Saat. Aufgezeichnet wird, in welchem Schritt
gedrückt und losgelassen wurde (`c`); daraus entsteht beim Zuschauen derselbe
Lauf neu.

**Das Bild.** Jede Seite wird einmal gemalt – Himmel aus Rauten, Schach oder
Damast, Hügel, Burg, Rahmen, Vers mit Initiale, Ranken, Randwesen –, in
kleinen Stücken, während die vorige noch gespielt wird (`seiteMalen`,
`malTakt`). Die Schrift ist eine eigene Textura aus Federzügen (`BUCH`,
`schreibe`). Die Figuren sind Gelenkpuppen aus gemalten Teilen (`BILD`), alle
auf einem Bogen von 2048 × 2048. Zusammengefügt wird mit WebGL (`malerGL`):
Blattgold ist eine einzige Farbe (`GOLD`), die sonst nirgends vorkommt; der
Shader erkennt sie und lässt sie im Kerzenlicht schimmern. Die Seitenwende ist ein
Netz, das sich um eine Walze rollt. Ohne WebGL – oder wenn es mitten im Spiel
verloren geht – malt `maler2D` mit denselben Aufrufen dasselbe Bild, das Gold
dann als Verlauf. Um den Rahmen wächst mit jedem Treffer eine Ranke. Die Gegner
(Platz 1, Bestmarke, Alle) stehen mit einer kleinen Schleuder in ihrer Farbe
auf Wolken im Himmel und werfen, wie sie damals geworfen haben.

**Prüfen.** `4g109` in `scripts/check-spiele.mjs`: der Pilot in festen Welten,
dieselbe Saat gleich (auch quer), die nachgebildeten Spieler und Gegenproben
(auch blind im Gleichtakt über alle Haltezeiten),
Neues an fester Stelle, die Regeln je Angreifer, Finger, Maus und Tasten, der
Wechsel auf 2D mitten im Spiel, die Tafel mit Rechnung und ein Lauf, zweimal
angeschaut.

### Kugellabyrinth (Dezember 2026)

`kugellabyrinth.js`, Seite `/kugellabyrinth`, Spiel `marbleMaze`, Einheit «Punkte», Fassung `k1`.

**Regel.** Finger irgendwo auflegen und ziehen: Das Brett kippt dorthin, die
schwere Stahlkugel rollt. Loslassen stellt es in die Waage. Mit der Maus geht es
gleich, mit Pfeiltasten oder WASD neigt sich das Brett weich. Hinter der Kugel
klappen die Bretter weg; ein Loch, ein Rand ohne Leiste oder ein klappendes Brett
beendet den Lauf. Einen Bewegungssensor braucht das Spiel nicht.

**Punkte.** Jeder Meter einer, ein Glöckchen 3, ein Stern 5 (er steht immer
neben einer Gefahr), jede Rettung vom Rand 2. Was es gab, steht am Ort; die Tafel
rechnet es vor und nennt Grund, Kasten und Sekunden.

**Der Finger.** Der Auflagepunkt ist die Waage; nach einem Fünftel der kleineren
Bildseite (58 bis 96 Punkte) ist das Brett ganz gekippt. Wer weiter zieht, nimmt
den Auflagepunkt mit: So wirkt eine Umkehr sofort, und man muss nie nachgreifen.
Voll gekippt beschleunigt die Kugel mit 9,2 m/s², Rollen bremst sie kaum (auf
Glas und Eis fast gar nicht). Zum Bremsen kippt man zurück – oder nimmt eine Leiste.

**Die Bretter** (`FEST`, `TOPF`): sechs Meter breit, fünf bis neun lang, endlos.
Alles Neue kommt an fester Stelle, zuerst leicht und ohne anderes daneben; nach
Brett 23 mischt die Saat, nie zweimal dasselbe hintereinander.

| Brett | Neu | beim Piloten nach |
| --- | --- | --- |
| 1 | Löcher | 2 s |
| 2 | Leisten im Zickzack, Löcher in den Ecken | 5 s |
| 3 | schmaler Steg ohne Leiste | 8 s |
| 5 | Klapptüren im Takt: glühen 1,15 s rot und ticken, dann gehen sie auf | 12 s |
| 6 | Federbolzen, der die Kugel über eine Lücke schnellt | 16 s |
| 7 | Drehscheibe, die sie mitnimmt | 18 s |
| 8 | Wippe: mit Schwung hinauf, über der Mitte kippt sie | 19 s |
| 10 | Magnet unter einem Loch | 24 s |
| 12 | Glasmurmeln als Gegenverkehr | 31 s |
| 14 | Treppe, Stufe um Stufe hinunter | 36 s |
| 15 | zwei Wege: kurz und heikel oder lang und sicher | 38 s |
| 16 | Glas, auf dem sie kaum bremst | 41 s |
| 18 | der Uhrzeiger, der über das Brett fegt | 48 s |

Je acht Bretter liegen in einem anderen Kasten: Nussbaum, Ebenholz mit
Perlmutt, Glas und Messing, Eis, Sternwarte – mit eigenem Licht und Rollklang.

**Schwierigkeit.** Die Kante, an der die Bretter klappen, läuft anfangs mit
1 m/s, 1,8 nach 22 s, 2,6 nach 65 s, 3,9 nach 130 s und 7,5 nach 210 s; weiter als
10 bis 17 m bleibt sie nie zurück. Dazu werden die Löcher mehr (3 bis 11 je
Brett), die Lücken enger (2,3 auf 1,2 m), die Stege schmaler, die Türen
schneller. Gemessen mit nachgebildeten Menschen (60 bis 100 Läufe; sie sehen 0,24
bis 0,3 s verspätet, schätzen Ort und Tempo daneben und zittern), 10. / 50. / 90. Perzentil:

| Spieler | Sekunden | Punkte |
| --- | --- | --- |
| Neuling | 12 / 20 / 44 | 25 / 43 / 99 |
| geübt | 31 / 71 / 88 | 105 / 237 / 297 |
| Könner | 89 / 99 / 113 | 359 / 404 / 473 |
| Pilot (ohne Verzug) | 69 / 85 / 98 | 267 / 341 / 418 |

Nichts tun endet nach 10 s mit 0 Punkten, nur vorwärts kippen nach 19 s mit
höchstens 16, wildes Rühren mit höchstens 32.

**Fairness.** Ein Brett zittert und knarrt 1,7 s, bevor es klappt, und trägt noch
0,4 s, wenn es schon kippt. Kein Loch reicht in den Weg, den die Messinglinie
zeigt, und jedes Brett ist befahrbar: 1200 Bretter aus 20 Saaten, einzeln geprüft. Am Rand eines Lochs fällt die
Kugel nicht gleich: Sie taumelt, die Zeit läuft auf 0,36, das Licht zieht sich auf
sie zusammen, und wer jetzt dagegenneigt, dem hilft der Ring (`HILFE`). Gerade
gehalten zieht der Rand sie hinein.

**Versteckter Kniff.** Mit vollem Schwung fliegt die Kugel über ein Loch: Ist sie
schnell genug, trifft sie drüben oberhalb der Kante auf, springt an und rollt
weiter. Mitten darüber braucht es 8 m/s bei den kleinen und 10 bei den grossen
Löchern (mehr als 13 schafft sie nie), seitlich versetzt genügen 4 bis 8. Im Spiel
steht davon nichts.

**Das Bild.** WebGL 2 ohne Bibliothek. Die Kugel spiegelt wirklich: Ihr Shader
(`FS_K`) verfolgt je Bildpunkt einen Strahl auf Brett, Löcher, Leisten und Kerzen.
Zehn Stoffe zu 512 × 512 (Maserung, Perlmutt, Messing, Eis …) malt die
Grafikkarte beim Laden selbst (`stoffeMalen`). Löcher sind echte Schächte, per
Schablone aus dem Brett gestanzt; darunter dreht das Uhrwerk. Jedes Brett ist ein
Netz, gebaut im Voraus. Die ganze Szene kippt mit der Hand mit, die Kamera steht
nah wie bei einer Makroaufnahme und zeigt anderthalb Bretter voraus. Beim ersten
Lauf klappen die Bretter eines nach dem andern aus der Tiefe herauf. Kommen die
Bilder zu langsam, sinkt die Auflösung (`gueteTakt`); mit `prefers-reduced-motion`
entfallen Kamerafahrten, Flackern und Erschütterung. Ohne WebGL 2 zeichnet `maleFlach` dieselben Bretter
flach (`?ohnegl` zum Ausprobieren).
Gezeichnet wird von vorn nach hinten: erst die deckenden Bretter, dann das Räderwerk
(Licht je Ecke, `VS_R`), dann der Grund, zuletzt Glas und Eis – so wird kaum etwas
zweimal schattiert.

**Klang.** Vier Schleifen (Holz, Glas, Metall, Uhrwerk) folgen Tempo und
Unterlage der Kugel; Leisten klacken nach Wucht, Glöckchen steigen eine Tonleiter
hinauf, Türen ticken dreimal, ein klappendes Brett kracht umso lauter, je näher
es ist, und nach dem Loch kommt der lange Fall.

**Aufzeichnung.** Gerechnet wird in Schritten von 11 ms, drei teilen sich eine
Neigung in 31 Stufen je Richtung – auch beim Spielen. `c` hält je Probe (33 ms)
beide Neigungen und ob hier Schluss war (`packe`), `a` und `b` den Ort in
Zentimetern. Der Sinus im Kern besteht aus Grundrechenarten; so entsteht der Lauf
beim Zuschauen aus Saat und `c` auf jedem Gerät bis aufs letzte Bit gleich.

**Prüfung.** Block 4g110 in `scripts/check-spiele.mjs`: Pilot auf festen Brettern,
gleiche Saat = gleicher Lauf, Neues an fester Stelle, kein Loch auf dem Weg, Kurve,
Rand (fallen, retten), Ansage von Türen und Brettern, vier Spielerstufen,
Gegenproben, Finger, Tasten und Maus, Tafel, Bild ohne WebGL, Aufzeichnung und
zweimal Zuschauen.

### Wanderfalke (Dezember 2026)

**Wanderfalke** (`wanderfalke.js`, `falconDive`, Fassung `w1`, Einheit
«Punkte») – der schnellste Sturz der Welt. Man schaut einem Wanderfalken über
den Rücken, unter ihm liegt ein Alpental. **Halten legt die Flügel an: Er
stürzt, bis gegen 395 km/h. Loslassen öffnet sie: Er fängt sich ab und
schiesst mit dem Schwung wieder hinauf.** Der Finger lenkt mit dem Weg, den er
macht, egal, wo er liegt; ebenso die Maus. Tasten: Leertaste, ↓ oder S
stürzt, ← → oder A und D lenken.

**Höhe wird zu Tempo, Tempo zu Höhe** (`flug`). Angelegt bremst ihn fast
nichts (`WT`), offen kostet jede Sekunde (`wc`, mit der Strecke mehr): Wer nur
gleitet, sinkt bis auf den Boden. Kraft gibt die Beute – je Schlag 7 m/s
(`KRAFT`), mit jedem Glied der Serie 5 mehr (`SCHWUNG`, bis neun Glieder); dazu
gleitet er in der Serie leichter (`TRAEGT`). Er schlägt nur im Sturz und ab 155 km/h
(`V_SCHLAG`); dann wird der Ring um den Vogel golden. Sonst weicht der Vogel
aus. Wer ungefähr hinter und über ihm stürzt, trifft: Der Falke hält selbst
darauf zu (`peilen`) – ausser ein Tor oder eine Felsnase liegt dazwischen. Gleich nach dem Schlag steht die Zeit fünf Schritte lang
fast still.

**Punkte.** Ein Schlag zählt nach Tempo 1 bis 5 (`STUFE`, fünf ab 375 km/h),
jeder weitere innert 6,5 s einen mehr (`SERIE`, höchstens zwölf dazu). Aus dem
Sturz knapp über See oder Wiese abfangen: +1 unter 14 Metern, +3 unter
sieben, dazu Schwung. Das zählt als zwei bis vier Glieder der Serie, und
**solange sie hält, gibt jeder Schlag das Doppelte** (`doppelt`; die Spuren der
Flügel werden breiter). Durch den Felsbogen +3, dem Adler entwischt +2.

**Was dazukommt,** jedes zuerst allein und an fester Stelle (`FEST`; die
Zeiten eines Laufs ohne Umwege):

- **Tauben,** geradeaus (von Anfang an).
- **Aufwind** (500 m, rund 9 s) – eine goldene Säule mit kreisenden Blättern,
  sie trägt hinauf.
- **Schnepfen** (770 m, 14 s) – sie schlagen Haken.
- **Felsbogen** (1090 m, 20 s) – hindurch oder darüber.
- **Seilbahn** (1390 m, 25 s) – Seile mit roten Kugeln, eine Gondel.
- **Enten** (1620 m, 29 s) – zu dritt tief über dem See.
- **Nebelmeer** (1900 m, 34 s) – das Tal bricht ab, vier Tauben führen hinab,
  darunter liegt das nächste.
- **Steinadler** (2200 m, 40 s) – er schreit, rot umrandet, und stösst 1,55 s
  später zu; wer stürzt oder ausweicht, entwischt. Sonst wirft er ihn aus der
  Bahn.
- **Heissluftballone** (2570 m, 47 s) – daran federt er ab.
- **Felsnase** (2790 m, 50 s), das zweite **Nebelmeer** (3900 m, 70 s).
- **Böe** (4200 m, 75 s, im Gewitter) – 1,35 s vorher sieht und hört man sie.

Danach mischt die Saat; Beute gibt es alle rund 110 m, dazwischen etwas aus
einem Sack mit elf Losen. Die Zeit läuft mit der Strecke schneller (`tempo`,
1,1 bis 1,5), das Tal wird schmal (`breite`, halb 94 bis 48 m) und hügelig.

**Der versteckte Kniff** (`kniff`; das Spiel sagt nichts davon): Wer einen
schnellen Sturz genau in einem Aufwind abfängt, schiesst über die Gipfel
hinaus und ist einen Augenblick schwerelos.

**Fair.** Ein Schatten in Falkenform läuft auf dem Boden dorthin voraus, wo
der Sturz ihn hinträgt. Um ihn wächst ein Ring, gelb, dann rot (`not` rechnet
den Sturz voraus): Vom ersten Gelb bis zu spät vergehen überall mindestens
1,3 s, Rot heisst, dass noch eine Viertelsekunde bleibt; der Wind steigt dazu im
Ton. Ganz
am Anfang (bis 330 m) fängt er sich einmal selbst ab. Das Tor ist etwas weiter
und der Fels etwas niedriger, als sie aussehen, die Trefferfläche der Beute
grösser als der Vogel. Alles hängt an Saat und Spielzeit (`LernappZufall`),
nie an der Bildrate. Neue (unter drei Runden) lesen ein paar Worte, wenn
etwas zum ersten Mal kommt.

**Wie weit man kommt** (`.bau/mensch.mjs`, je 200 Läufe nachgebildeter Hände
mit Verzögerung, Schätzfehlern und Übersehenem; Mitte, in Klammern das zehnte
und neunzigste Hundertstel): neu 27 s (16–49), 30 Punkte (7–136),
geübt 61 s (41–90), 66 Punkte (30–144), gut
63 s (40–96), 139 Punkte (67–266); der Pilot des
Spiels, der gut vier Sekunden vorausrechnet, 104 s (67–119), 547 Punkte. Wer
nichts tut, sinkt nach rund 28 s auf den Boden (0 bis 3 Punkte), wer immer hält,
liegt nach 7 s im See, Hämmern reicht 19 s weit. Wer lange nichts schlägt, wird müde:
Der Aufwind trägt ihn nach 16 s immer weniger (`satt`).

**Das Bild** (WebGL 2, ohne Bibliothek). Das Tal ist ein Höhenfeld (`land`),
mit dem auch der Kern rechnet; daraus entstehen Stücke von 120 m
(`stueckNeu`), jedes ein Netz aus grossen Flächen mit eingebackenem Schatten,
Bäumen, Dörfern, Kühen und Felsbögen – ein Zeichenaufruf je Stück, in kleinen
Schritten über viele Bilder gebaut (`talBauen`, 1,6 ms je Bild). Licht und
Dunst rechnet der Eckenshader, je Bildpunkt bleibt ein Rauschbild. Tag und
Jahr wandern mit (`LICHTER`, `JAHR`): Morgen und Mittag im Sommer, Herbst im
Abendlicht, Mondnacht mit Gewitter, Winter im Morgenrot. Das Nebelmeer ist
eine Schicht im Shader (`NEBEL_GL`), kein Bild. Der Falke besteht aus 108
Federn (`falkeStellen`): Schulter, Ellbogen und Handgelenk klappen ein, die
Schwingen schieben sich übereinander, der Stoss steuert, bei Tempo zittert er.
Er wird zuerst gezeichnet, was er verdeckt, malt niemand. Wird es zäh, sinkt
die Auflösung (`gueteTakt`). Fehlt WebGL (`?ohnegl` zum Probieren), malt
`maleFlach` dasselbe Tal als gestaffelte Silhouetten.

**Der Klang.** Der Wind (`a-wfk-wind`) geht vom Hauch bis zum Brüllen, eigene
Klänge haben Schlag, Ruf, Flügel, Adler, Kuhglocken, Gischt, Gras, Seil und
Aufwind (`wfk-…`).

**Aufgezeichnet** (`geist.js`) sind a, wie weit er ist, b, wie hoch, und c,
wohin die Hand lenkt (Viertelmeter mal 16), ob sie in jedem der drei Schritte
hielt (1, 2, 4) und 8 am Ende. Der Kern rechnet nur mit diesen Werten; beim
Zuschauen fliegt der Falke Schritt für Schritt neu. Prüfblock 4g108.

### Wunderkerzen (Dezember 2026)

Mit der einen Hand den Kopf tätscheln, mit der anderen den Bauch kreisen: Das
ist die Idee. Silvesternacht am See, die Turmuhr steht auf eine Minute vor
zwölf, in jeder Hand eine Wunderkerze. Links läuft ein Ring auf einem Kreis,
rechts einer auf einer Linie rauf und runter, und **beide Flammen müssen ihrem
Ring zugleich folgen**. Jede fertig gefahrene Figur steigt als Rakete auf und
zerplatzt am Himmel genau so, wie man sie gezeichnet hat – schief, wenn man
schief war. Eine ungenaue Flamme schrumpft; erlischt eine der beiden, ist die
Runde aus.

**Steuerung.** Je ein Finger führt die Kerze seiner Seite, relativ und eins zu
eins: Er liegt irgendwo, nichts wird verdeckt. Die Runde beginnt, sobald beide
liegen. Am Computer nimmt die Maus die Kerze, auf deren Seite man klickt, die
andere geht mit W A S D oder den Pfeilen; ohne Maus führen W A S D links und
die Pfeile rechts. Mit Tasten fährt die Kerze dem Licht nach, solange die
gedrückte Richtung ungefähr stimmt (bis 70° daneben), und findet sanft auf die
Linie zurück; jede andere Richtung führt davon weg.

**Genauigkeit.** Gemessen wird alle 66 ms je Hand der Abstand der Flamme zum
hell leuchtenden Stück der Linie um den Ring (`daneben`): 0,24 s hinter dem
Licht bis 0,17 s davor. Ein Finger, der etwas nachhinkt, aber auf der Linie
bleibt, verliert also nichts – das gleicht auch träge Bildschirme aus. Bis
0,13 Einheiten daneben ist es ganz genau, ab 0,54 zählt es nicht mehr (ein
Kreis hat den Halbmesser 1); nach einer Minute sind es 0,08 und 0,30.

**Punkte.** Auf jeder Figur liegen Perlen: Kupfer 1, Silber 2, Gold 3, je
nachdem, wie genau der Weg dorthin war. Sind alle golden, gibt es für die Figur
5 dazu (für die Linie 2). Wer Mitternacht erlebt, bekommt 20. Gut getroffene
Perlen läuten der Reihe nach die Melodie von «Nehmt Abschied, Brüder».

**Die Figuren wechseln** immer nur auf einer Seite, abwechselnd links und
rechts. Die nächste steht vorher gestrichelt da, mit Namen und 3, 2, 1 – am
Anfang 3 s, nach einer Minute 1,9 s lang –, und gewechselt wird erst, wenn die
laufende Runde fertig ist, also nie mitten im Strich. Die ersten zehn Wechsel
stehen fest (`PLAN`), danach wird gewürfelt:

| ungefähr ab | links | rechts |
| --- | --- | --- |
| 0 s | Kreis | Linie |
| 12 s | Viereck | |
| 15 s | | Dreieck |
| 23 s | Acht | |
| 29 s | | Linie im Takt: Das Licht springt von Perle zu Perle |
| 34 s | Stern | |
| 38 s | | Herz |
| 46 s | Viereck, das schaukelt | |
| 48 s | | Kreis im Dunkeln: Die Linie verlischt, nur der Ring bleibt |
| 55 s | Kreuz oder Tanne | |
| 58 s | | Acht, die wandert |

Später kommen Sanduhr, Zopf, Schnecke und «atmende» Figuren dazu. Das Licht
läuft mit 1,55 Einheiten je Sekunde los, nach einer, zwei und drei Minuten sind
es 2,85, 3,75 und 4,5.

Simuliert mit je 40 Läufen und nachgebildeten Händen (sie schauen hin und her,
zittern dort mehr, wo sie nicht hinschauen, ziehen einander mit; jeweils die
Mitte): Neulinge 30 s / 128 Punkte, Geübte 57 s / 360, Könner 107 s / 932. Mit
Tasten, die zu früh, zu spät oder falsch gedrückt werden: 23, 69 und 98 s.
Nichts tun oder nur eine Hand bewegen ist nach 3 bis 12 s vorbei. Echte Hände
sind eher ungeschickter als die nachgebildeten.

**Der versteckte Kniff** (steht nirgends im Spiel): **Kerze an Kerze**. Bringt
man beide Flammen in der Mitte zusammen (näher als 0,36 Einheiten), zünden sie
einander an: Beide brennen danach so stark wie ihr Mittel plus 42 %. Der Umweg
kostet Genauigkeit, rettet aber eine Kerze, die am Ausgehen ist. Danach wirkt
er 9 s lang nicht.

**Das Bild.** WebGL 2: Berge, Dorf und Kirche werden je Bildgrösse einmal
gemalt und nach der Stunde eingefärbt – tiefe Nacht, Purpur um Mitternacht,
Türkis im Pulverdampf, nach zweieinhalb Minuten das erste Morgenrot. Das
Feuerwerk wird zuerst klein in ein eigenes Bild gemalt; darin spiegelt sich der
See mit Wellen aus zwei Rauschlagen, und die Kerzen glitzern darauf. Himmel und
See sind zwei Übersetzungen desselben Shaders, damit jeder Bildpunkt nur
rechnet, was er braucht. Die Funken der Kerzen sind in jedem Bild neu gewürfelt
wie bei einer echten Wunderkerze, der glühende Draht zeigt, wie viel Flamme
noch da ist, und die Lichtspur verrät die Genauigkeit: in der Farbe der Seite,
wenn es stimmt, rot, wenn nicht. Ohne WebGL (`?ohne-webgl=1`) malt eine
2D-Leinwand dieselbe Nacht mit einer glatten Spiegelung; bei Kontextverlust
wird neu aufgebaut, ein Regler senkt bei zähen Geräten die Bildpunkte. Mit
`prefers-reduced-motion` ruht das Wackeln, und Blitze bleiben schwach.

**Die Gegner** (Platz 1, Bestmarke, im Turnier alle) stehen klein drüben am Ufer
und malen mit zwei winzigen Kerzen, was ihre Hände damals zur selben Zeit taten;
ist ihre Runde aus, erlöschen sie. In den Figuren selbst stört so niemand.

**Aufzeichnung** (Fassung `w1`): Der Kern rechnet in festen Schritten von
33 ms, abwechselnd eine Hand, mit eigenem Sinus aus Grundrechenarten, damit
jedes Gerät dieselben Zahlen erhält. Gespeichert wird nur, wie weit die Kerze
vom Licht weg ist (a und b, in 1/32 Einheit), und in c, wo Schluss war. Mit
genau diesen Zahlen rechnet auch das Spiel; beim Zuschauen entsteht daraus
derselbe Lauf Schritt für Schritt.

**Prüfung** (Block 4g113): der Pilot in festen Welten, dieselbe Saat = derselbe
Lauf hoch, quer und ohne WebGL, nichts tun und nur eine Hand, die Punkte je
Genauigkeit, die feste Folge der Wechsel, dass sich jede Figur lange genug
ankündigt und das Licht nie springt, zwei Finger, Maus mit Tasten, nur Tasten,
die Tafel mit der Rechnung und zweimal Zuschauen.

### Döner (Dezember 2026)

Ein Imbiss am Platz, und man steht allein hinter der Theke. Links dreht der
Spiess vor dem Grill, vorne liegen Brett, fünf Behälter, Brotgrill und Saucen,
am Fenster stehen bis zu vier Leute mit ihren Bons. Eingepackt wird **genau,
was auf dem Bon steht**. Geht einer ohne Döner, fällt der Rollladen.

**Die Handgriffe** – jede Arbeit hat ihre eigene Bewegung, und zwei Finger
dürfen zugleich arbeiten:

| Arbeit | Bewegung | gibt |
| --- | --- | --- |
| Fleisch | am Spiess von oben nach unten streichen | 1–2 Portionen, nur wo es braun ist |
| Salat | vier Schnitte, jeder an einer anderen Stelle | 4 |
| Tomate | drei schnelle Schnitte; zu langsam wird sie zerdrückt | 3 (Matsch: weniger) |
| Zwiebel | Schale links und rechts abziehen, dann hacken | 5 |
| Mais | einmal rund um den Dosendeckel fahren | 6 |
| Brot | Tipp auf den Grill, golden (2,6 s) wieder nehmen; ab 6,8 s raucht es, mit 9 s ist es schwarz | 1 |
| Sauce | Flasche halten | |
| Übergeben | den Döner zum Kunden wischen oder ihn antippen | Preis und Trinkgeld |

Ein Tipp auf den Behälter legt eine Portion ins Brot, einer auf die Rohware
legt sie aufs Brett; von dort darf derselbe Finger gleich weiterschneiden. Ist
zu viel drin, kommt der Döner ins Loch; fehlt etwas, legt man es nach. Am
Computer geht alles mit der Maus, dazu die Tasten 1–5 (Behälter), Q W E
(Saucen, halten), A S (Brote), Leertaste (übergeben), T (Tee) und X (weg).

**Vorarbeiten** ist der Kern: Ein Behälter fasst sechs Portionen, der Warmhalter
fürs Fleisch vier, und nach 30 s ist geschnittenes Fleisch trocken (dann
schnappt es der Hund). Nach je sechs bedienten Leuten gibt es ein Glas Tee,
höchstens zwei; hingestellt bringt es 10 s Geduld.

**Der Umsatz.** 5 Franken für den Döner, einer je Gemüse und Sauce, 3 für doppelt
Fleisch, dazu 0 bis 5 Franken Trinkgeld, je nachdem, wie viel Geduld noch da
war.

**Der Abend** hängt nur an der Saat und der Nummer des Kunden (`kunde`). Was neu
ist, steht fest (`K.NEU`) und wird vorher angesagt:

| Kunde | Tageszeit | neu |
| --- | --- | --- |
| 1–9 | Mittag | Tomaten (4), Zwiebeln (6), Mais (8) |
| 10–18 | Abend | Saucen (10), «ohne …» (12), der Reisecar (15): drei Leute wollen dasselbe |
| 19–28 | Nacht | die Kuh, die nie Fleisch nimmt (20), doppelt Fleisch (21), Stammgäste mit «Wie immer!» (24), das Match ist aus (25) |
| ab 29 | Schnee | der Kurier mit zwei Dönern (29), zwei Saucen (31) |

Abstand und Geduld sinken nach `ABSTAND` und `GEDULD`: am Anfang 8,8 s und
48 s, beim 40. Kunden 3,75 s und 12,6 s, ab dem 76. 1,2 s und 4 s – länger als
sechs Minuten hält niemand durch, so lange reicht die Aufzeichnung.

Simuliert mit je 40 Abenden und Händen, die Zeit brauchen und sich vergreifen
(`kern.pilot`, jeweils die Mitte): Neulinge 97 s / 47 Franken, Geübte 158 s /
179, Könner 290 s / 702, fast fehlerlos 314 s / 933 (längster Abend 329 s).
Nichts tun endet nach 50 s mit 0 Franken, blind «mit allem und Cocktail» nach
104 s mit 113. Wer nie vorarbeitet, verliert: Könner kommen dann auf 398 statt
702 Franken.

**Das Bild** (`bilder/doener/`, gut 90 WebP mit fester `?v=`-Nummer im Skript,
`STAND`). `ERST` lädt mit Balken vor dem Start, `DANN` im Hintergrund, während
man schon spielt. `planen` rechnet aus, wo was steht: hoch übereinander, quer
nebeneinander, beide Male auf einem gemalten Hintergrund, der oben fest und
unten gestreckt ist. Strasse, Bühne und Rollladen werden je Bildgrösse einmal
gemalt, alle Teile einmal auf ihre Grösse gerechnet (`stueck`). Der **Spiess**
ist ein abgewickelter Mantel, in Streifen um den Zylinder gelegt: Wo
geschnitten wurde, scheint das rohe Fleisch durch und bräunt beim Drehen nach;
er malt sich nur in jedem zweiten Schritt neu. Figuren haben fünf Felder in
einem Bild: freundlich, ungeduldig, verärgert, geht, glücklich.

**Klänge** sind Aufnahmen (`klang/doener-*.mp3`). Die Stimmen der Leute sind
zugleich die Warnung, dass jemand bald geht: höchstens eine aufs Mal, je Gast
und Stimmung einmal, die dringenden zuerst (`stimme`). Ohne Ton zeigen die
Gesichter dasselbe.

**Aufzeichnung** (Fassung `z1`): die Handgriffe als Züge, a der Schritt (60 je
Sekunde), c Nummer und Handgriff (`meldeZug`); im Multiplayer trägt b die drei
davor, falls einer unterwegs verloren geht. Ein Könner macht über tausend Handgriffe; ist der Lauf dann zu lang für
die Datenbank, stehen die Spalten als Text da (`geist.js`, `packeZuege`).

**Prüfung** (Block 4g115): dieselbe Saat = derselbe Umsatz, die Dauer je Güte,
nichts tun und blind spielen, dass alles Neue vorher angesagt ist und die Kuh
nie Fleisch bestellt, jeder Handgriff einzeln, ein Roboter mit Zeigerereignissen
auf vier Bildschirmen, die Tasten, die Tafel mit der Rechnung, ein Abend mit
1300 Handgriffen in der Aufzeichnung, zweimal Zuschauen und der Multiplayer mit verlorenen
Zügen.

### Ohne Bremsen (Dezember 2026)

Ein Käselaster rast den Berg hinunter, und die Bremsen sind weg. `/ohne-bremsen`,
id `noBrakes`, Bereich Geschwindigkeit, gezählt werden Punkte. Gelenkt wird nur
nach links und rechts: auf der einen oder anderen Hälfte des Bildes halten, am
Computer mit Maus oder Pfeiltasten. Alles andere geschieht von selbst, und rund
um die Strasse geht dabei fast alles kaputt. Zwölf Laibe liegen auf der Brücke;
sind sie weg, kippt der Laster. Das Spiel zeichnet mit WebGL 2 (ohne: ein Satz
statt der Fahrt).

* **Fünf Welten, eine Runde von gut zwei Minuten.** Der Tunnel zerspringt
  (`TUNNEL.bruch`), dahinter liegt die Vulkanstadt; mitten im Sprung über die
  Lava (`SPRUNG.wechsel`) kommt die Polarnacht; der Sprung zum Vollmond
  (`MOND.wechsel`) führt auf den Käsemond, der Sprung ins All (`ALL`) auf die
  Milchstrasse, der Sturz durch die Lufthülle (`HEIM`) ohne Halt in die
  nächste, schnellere Runde.
* **Übergang zum Mond.** Während der Laster fliegt, verdecken Wolken den
  Wechsel (`wolkenBand`), danach biegt der Shader das Gelände zur Kugel
  (`mondBogen`, `biege`): aus dem kleinen Mond wird beim Näherkommen Boden. Die
  Ladung fliegt mit dem Laster und ist von der Biegung ausgenommen.
* **Die grossen Szenen** stehen als Zahlen am Anfang: `LAWINE` (stürzt quer über
  die Strasse, man fährt hindurch), `SPRUENGE` (jeder Sprung mit Rampe, Lücke,
  Zeitlupe und Landepunkt; `abheben` rechnet die Schwerkraft so, dass der Laster
  genau dort aufsetzt), `HELI`, `STADEL`, `LOECHER` (die Strasse bricht halb
  weg), `STATION` (die Raumstation zerbricht, man fliegt hindurch). Was dabei
  geschieht, steht in `ereignisse`.
* **Regeln.** Holz und Schnee zerspringen ohne Schaden, ein Fels kostet zwei
  Käse, ein Fahrzeug vier (`ARTEN`). Käse lässt sich wieder einsammeln. Punkte
  laufen klein nebenher; ein Wort dazu gibt es nur bei den grossen Szenen.
* **Punkte.** 20 Meter geben einen Punkt, was kaputtgeht 2,5 (Zaun) bis 20
  (Bus), knapp vorbei 5 oder 8, eine grosse Szene 20 bis 30, eine ganze Runde
  50. Wer rasch hintereinander punktet, vervielfacht (bis ×9). Gezählt wird in
  Bruchteilen, gezeigt die ganze Zahl. Bis zum 26. Dezember 2026 gab alles das
  Zehnfache: 24’000 Punkte waren zu viel neben den anderen Spielen, deren
  Rekorde meist unter 3000 liegen. Die Rangfolge der Fahrten ist dieselbe
  geblieben (40 Fahrten vorher und nachher verglichen). Die Bestenliste von
  vorher zählt nach den alten Punkten; der Admin leert sie beim
  Veröffentlichen («Bestenliste leeren»). Die Fahrt selbst
  ist gleich geblieben, deshalb lassen sich Läufe der Fassung `o1` weiter
  anschauen (`ANSEHBAR`, `auch`), mit den Punkten von damals.
* **Eine Runde aus dem Speicher.** Nach einem Publish spielt ein Gerät seine
  erste Runde oft noch in der alten Fassung (der Service Worker liefert die
  Seite sofort und holt die neue im Hintergrund). Im Dezember 2026 kam so eine
  Fahrt mit 5280 alten Punkten (528 von heute) an die Spitze des Wochencups.
  Die Regeln der Datenbank nehmen seither nur an, was in der Zeit der Runde zu
  schaffen ist (`firestore.rules`, `glaubhaft`): 30 Punkte je Sekunde und ein
  halber mal die Sekunden im Quadrat, rund doppelt so viel wie der fehlerlose
  Pilot. Wer die Punkte des Spiels ändert, ändert auch diese Grenze.
* **Kanten.** `kante` sagt je Welt, Ort und Seite, was neben der Strasse ist:
  «fest» (prallt ab, kostet einen Käse), «mauer» (hält kurz, bricht dann) oder
  «frei». Wer darüber hinausfährt, stürzt ab, und die Fahrt ist vorbei. In
  Kurven zieht es den Laster nach aussen (`kurvenzug`), ohne Lenken endet die
  Fahrt deshalb nach rund 300 Metern.
* **Ende der Fahrt.** `ende` kippt den Laster oder lässt ihn stürzen, `platzt`
  sprengt ihn, `wrack` bringt ihn zum Stehen. Die Welt steht dann still; nur
  was schon in der Luft war, fällt noch herunter (`NACH`), und das Wrack brennt.
  Eine Weile fehlte die Explosion, weil auch die Raketen eine Funktion `platzt`
  hatten und die zweite die erste ersetzte (jetzt `raketePlatzt`).
* **Gefahren früh zeigen, Action daneben.** Nur ausweichen kann, wer die Gefahr
  sieht. Jeder Fels und jeder Wagen steht `WEITE` Meter vor dem Laster in seiner
  Spur, das sind 2,2 bis 3,2 Sekunden; Meteoriten schlagen rund 1,4 Sekunden
  vorher ein, ihr Ring liegt schon früher am Boden. Trümmer fliegen nach oben und
  zur Seite, vor dem Laster bleibt die Fahrbahn frei (`truemmer`, `bewegen`).
  Neue Effekte also neben oder über die Strasse setzen, nicht zwischen Laster
  und Hindernis.
* **Schaustücke ohne Einfluss aufs Fahren.** In jeder Welt geschehen neben und
  über der Strasse drei Dinge, die nur zum Staunen da sind: eine Fliegerstaffel,
  ein haushoher Schneeball, unter dem man durchfährt, und eine Kuh auf Ski; der
  Ausbruch des Vulkans, ein Fesselballon und eine Lavaschlange; Feuerwerk, ein
  Christbaum, der als Rakete abhebt, und ein Kuhschlitten vor dem Mond; eine
  Riesenmaus, eine startende Mondfähre und ein Ufo, das eine Kuh holt; eine
  Riesenkuh, die aus der Milchstrasse trinkt, zwei Planeten, die
  zusammenstossen, und ein Wal. Ihre Orte stehen als Meterzahlen im Abschnitt
  «6b Schaustücke», ihr Zustand in `SX`. Sie rechnen ihre Lage aus dem Abstand
  zum Laster, berühren ihn nie und stehen nie zwischen ihm und einem Hindernis.
* **Schönes Bild vor besserer Erkennung.** Gefahren werden nicht eingefärbt:
  Steine sehen aus wie Steine und schimmern nur ganz leicht in ihrer eigenen
  Farbe durch Feuer und Rauch (Dinge mit `!` im Namen, ohne `wagen`). Meteoriten
  glühen im Flug und kühlen am Boden zu Gestein ab. Wagen schimmern gar nicht,
  man erkennt sie an ihren Scheinwerfern (`LAMPEN`, `scheinwerfer`), die auch
  vor einer Explosion zu sehen sind. Leuchtstreifen auf der Fahrbahn und farbige
  Ränder um die Gefahren gab es je einen Tag lang; beides bleibt weg.
* **Schwierigkeit.** Die erste Welt soll man nach ein, zwei Versuchen schaffen,
  danach wird es enger, die zweite Runde soll selten sein. In `STRECKE` haben
  die ersten drei Welten deshalb zwei Sätze: `runde1` ist luftiger, `danach` ist
  eng und gilt ab der zweiten Runde. Eingestellt ist das mit nachgebauten
  Fahrern: `spiel.fahrer` legt sich über den Selbstfahrer. Ohne Fehler kommt er
  verlustfrei durch, es gibt also immer einen Weg. Ein Fahrer mit
  Reaktionszeit genügt als Mass aber nicht, weil er alle Hindernisse schon
  kennt: Er darf eines erst beachten, wenn es in seiner Spur steht und er es
  0,3 bis 1,2 Sekunden lang gesehen hat (Rauch und Trümmer davor verlängern
  das). So gemessen schafft ein ungeübter Fahrer die erste Welt fast immer, die
  zweite in rund 65 von 100 Fahrten, die dritte in rund 35 und die ganze Runde
  nie; ein mittlerer kommt in etwa 15 von 100 Fahrten in die zweite Runde. Nach
  jeder Änderung an `STRECKE` neu messen.
* **Wechselnde Hindernisse.** Welten, Kurven, grosse Szenen und die ersten 230
  Meter sind immer gleich. Dazwischen liegen zwölf Abschnitte, für die in
  `STRECKE` je vier Fassungen stehen (je Satz). `streckeWaehlen` wählt sie aus
  der Saat der Fahrt, in der zweiten Runde nie dieselbe wie in der ersten. Eine
  Reihe liest sich so: `312as.|` heisst bei Meter 312 links ein Auto, das aus der
  Mitte kommt, in der Mitte ein Stein, rechts frei. Eine neue Fassung gehört
  einzeln geprüft: Der fehlerfreie Selbstfahrer verliert auf ihr und auf den
  Übergängen zu den Nachbarn nichts, auch nicht im Tempo der zweiten Runde, und
  sie kostet einen guten Fahrer etwa gleich viel wie die anderen (rund ein Käse
  je Abschnitt). Der Wechsel über zwei Spuren braucht rund 50 Meter, nach einer
  kleinen Rampe folgt 35 Meter nichts, und kurz vor einer grossen Schanze fährt
  kein Gegenverkehr.
* **Alles hängt am Weg, nicht an der Uhr.** Gegenverkehr, Felsen und Meteore
  rechnen ihren Ort aus dem Abstand zum Laster (`wo`). Eine Stelle, die einmal
  fair ist, ist es bei jedem Tempo. `STRECKE` lässt immer eine Spur frei.
* **Was bersten soll, besteht aus Scherben.** Tunnel, Häuser, Kirchturm, Brücke
  und Stadel sind Netze aus einzelnen Platten; das Auseinanderfliegen rechnet
  die Grafikkarte (`SCHERBE`).
* **Schärfe.** Am Handy höchstens 1,15 Millionen gerechnete Bildpunkte, am
  Rechner bis 6,6 Millionen: `gueteMessen` misst, wie lange die Grafikkarte
  braucht, und sucht auf dem Startbild das grösste flüssige Mass. Auf grossen
  Bildschirmen (`bild.gross`) laden zudem die feinen Fassungen (`…-g.webp`).
* **Tiefbass sparsam.** Musik, Motor und Grollen laufen durch ein Filter, das
  den Tiefbass senkt; `bass` und die grossen Explosionen haben einen
  Mindestabstand. So bleibt der Bass den Einschlägen.
* **Fester Takt, eine Saat.** Gerechnet wird in Schritten von 16,5 Millisekunden
  (`eigenerTakt`), gezeichnet, so oft der Bildschirm mag, dazwischen geschätzt.
  Was die Fahrt entscheidet (Hindernisse, eingesammelte Käse, Stösse), kommt aus
  der Saat; was nur schmückt (Funken, Schnee, Trümmer), darf würfeln. Gleiche
  Saat und gleiche Lenkung geben dieselbe Fahrt, hoch wie quer und auf jedem
  Gerät. Im Turnier fährt darum jeder im selben Versuch dieselbe Strecke, im
  Multiplayer alle zugleich.
* **Aufzeichnung.** Hinterlegt werden Ort und Geschwindigkeit quer zur Strasse
  und in `c` die Lenkung zweier Schritte, der Ausgang der Fahrt und die Laibe auf
  der Brücke. Beim Zuschauen rechnet das Spiel die Fahrt daraus nach. Weicht sie
  einmal ab, holt `richten` den Laster zurück; die Punkte oben stammen immer aus
  der Aufzeichnung. Geister der anderen gibt es im Bild nicht: Der Laster füllt
  die Strasse, und jeder zweite davor verdeckt das nächste Hindernis.
* **Ton.** Er läuft über den Ausgang der App (`kids.js`): Ein Tipp auf den
  Ton-Knopf öffnet den gemeinsamen Regler mit Lautstärke und Stumm. Der eigene
  Regler der Testfahrt (`ohneBremsen.ton`) ist weg.
* **Die grossen Dateien liegen für sich.** Die gut hundert Bilder, Modelle und
  Klänge in `ohne-bremsen/` lädt nur, wer das Spiel öffnet oder ein Turnier
  damit vorbereitet, und sie überstehen jede neue Fassung (siehe
  [Ohne Netz](#ohne-netz), `gross: true` in `scripts/seiten-bauen.mjs`).
* **Grafiken, Modelle, Effektfilme, Geräusche und Musik** sind mit Higgsfield
  erzeugt und hier klein gerechnet (rund 28 MB, davon 9 MB nur für grosse
  Bildschirme). Wird eine Datei unter gleichem Namen ersetzt, die Nummer in
  `STAND` erhöhen, sonst liefert der Browser die alte.
* **Zum Prüfen:** `LernappOhneBremsen` hat `halte(saat)`, `autopilot(an, hand)`
  und `vor(sekunden)` wie die anderen Spiele. Mit `?pruefen` liegt dazu
  `window.OhneBremsen` offen, und nur dann gelten `?auto` (fährt selbst),
  `?q=0.6` (feste Auflösung), `?gross` (feine Fassungen) und `?saat=7`.

### Goliath (Dezember 2026)

Ein winziger Wächter schwebt auf einem Felsen vor einem Koloss, dessen Kopf am
oberen Bildrand anstösst. Der Koloss schleudert Kugeln, und du stösst sie mit
blosser Kraft zurück: **Halten lädt auf, Wischen schiesst.** Trifft die Kugel
einen seiner glühenden Kerne, reisst er auf oder zerspringt. Kommt eine Kugel
durch, ist Schluss.

**Der Handgriff.** Der Finger darf überall liegen. Ein Wisch schiesst in seine
Richtung: links auf die linke Schulter, rechts auf die rechte, hinauf in die
Mitte. Wer nur loslässt oder tippt, schickt die Kugel dorthin zurück, woher sie
kam. Ein rascher Wisch gilt sofort, auch wenn der Finger liegen bleibt; bleibt
er liegen, lädt er gleich wieder. Langsam ziehen heisst zielen, geschossen wird
dann beim Loslassen. In den ersten 26 Würfen zeigt ein Faden aus Licht, welchen
Kern der Wisch meint (`zielen`; die Toleranz `zielWinkel` schrumpft von 20° auf
14°). Zeigt er auf keinen heilen Kern, fliegt die Kugel in die Landschaft.

**Die Kraft** eines Stosses ist 1, dazu eins, wenn die Kugel im Augenblick des
Stosses den Lichtbogen vor dem Wächter berührt (`BOGEN`, `ENG`), und eins, wenn
die Ladung voll ist (`VOLL`, 1,1 s):

| Kraft | was geschieht | Punkte |
| --- | --- | --- |
| 1 | der Kern reisst auf | 10 |
| 2: genau oder voll | der Kern zerspringt | 20 |
| 3: genau und voll, «Perfekt» | sie durchschlägt Arm und Blende, reisst Tentakel ab und springt weiter auf den nächsten Kern (+10) | 30 |

Ab der zweiten Runde hält ein Kern eins mehr aus (`HART`). Wer ins Leere stösst,
muss sich erst fangen (`LEER`, gut eine halbe Sekunde).

**Der Wächter** hat Arme mit Gelenken (`HELD`, `heldTakt` und `heldMalen` in
`goliath.js`): Beim Halten sammelt er die Kraft an der Hüfte, beim Stoss reisst
er beide Arme in die Schussrichtung, nach einem Stoss ins Leere lässt er sie
hängen. `held.webp` ist ein Blatt mit Körper, Oberarmen und Unterarmen; der
Felsen darunter ist `fels.webp`.

**Die drei Kolosse** kommen der Reihe nach und dann härter wieder:

| Koloss | eigen | zweite Runde |
| --- | --- | --- |
| Titan (Wolkenmeer) | später zwei Kugeln zugleich; der Arm schiebt sich vor einen Kern | Nacht mit Polarlichtern |
| Leviathan (Gewitter auf See) | Tentakel schlagen die Kugel zurück, ein Ballwechsel, bis sie loslassen | rotes Meer mit Vulkan |
| Kristallkönigin (Salzsee) | die Kugel bricht sich an einem Prisma und kommt schräg | Sonnenfinsternis im Sternenmeer |

Ab der zweiten Runde schliessen Blenden die Kerne; offen sind sie nur beim
Ausholen und kurz danach. Ab der dritten kommen auch drei Kugeln zugleich.

**Der Strahl** ist der Höhepunkt jedes Kampfs: Sind die vier Kerne weg, brennt der letzte im
Kopf selbst los. Nur sein eigener Dauerstrahl zerstört ihn: Halten fängt ihn mit den Händen auf,
und die Kugel aus Licht wächst, bis sie voll ist. Dann muss sie weg, zurück ins Auge. Wer sofort
loslässt, trifft perfekt; wer zu früh loslässt, verwundet das Auge nur und muss noch einmal
halten; ein blosses Tippen verpufft. Fängt ihn niemand auf, stemmt sich der Lichtbogen dagegen und wird zurückgedrängt
(`strahlWehr`), bis der Strahl den Wächter erreicht. Wie streng er ist, steht in `STRAHL`:

| Koloss | voll nach | der Bogen hält | volle Kugel halten |
| --- | --- | --- | --- |
| der erste | 1,3 s | 3,5 s | 2,5 s, dann fliegt sie von selbst zurück (Kraft 1) |
| zweiter und dritter | 1,5 s | 1,7 s | 1,4 s, dann zerreisst sie ihn |
| ab dem vierten | 1,7 s | 0,9 s | 0,8 s, dann zerreisst sie ihn |

Halten statt wischen ist hier neu, und erraten kann man es nicht. Darum steht es da
(`ratTakt`: «Drücken und halten!», «Weiter halten …», «Jetzt loslassen!»), bis man den Strahl
zweimal voll zurückgeworfen hat. Wer an ihm scheitert, liest auf der Tafel, was gefehlt hat.

**Punkte.** 10, 20 oder 30 je Treffer nach seiner Kraft, 10 für jeden Kern dahinter,
50 für einen gestürzten Koloss (je Runde 50 mehr).

**Wie schwer** ein Wurf ist, hängt an seiner Nummer (`schwer` für `flug`,
`laden`, `breit`), nicht an der Uhr; beim Leviathan und der Königin zählt jeder
Wurf doppelt. Auch ein Fehlschuss bringt den nächsten Wurf und macht ihn
schneller. Beim zweiten Leviathan schlägt zuerst nur ein Tentakel zurück, und
gemächlicher (`hieb`): Sonst ist dort für die meisten Schluss, weil Rückschlag
und nächster Wurf zusammenfallen.

**Blindes Drücken trägt nicht.** Jeder Stoss ins Leere und jede Kugel, die keinen
Kern trifft, macht den Koloss wütender (`wut`): Ab der vierten Stufe lädt und fliegt
es Stufe um Stufe rascher (`zorn`), dann kommen zwei und drei versetzt. Ein Treffer
nimmt drei Viertel der Wut weg. Eine Anzeige gibt es nicht: Augen und Kerne glühen
heller, er beugt sich vor, raucht und grollt tiefer (`grimm`).

Gemessen mit dem eingebauten Spieler (je 32 Läufe; Mitte):

| | Dauer | Punkte |
| --- | --- | --- |
| nichts tun, nur aufladen | 6 s | 0 |
| blind tippen | 31 s | 80 |
| blind wischen | 23 s | 70 |
| Neuling | 39 s | 260 |
| geübt | 97 s | 890 |
| Könner | 170 s | 2100 |
| fast fehlerlos | 337 s | 5760 |

Der eingebaute Spieler weiss, dass er den Strahl halten muss. Ob ein Mensch das merkt, misst er nicht.

**Der Übergang.** Fällt ein Koloss, hüllt Staub das Bild ein, und darin steht schon der
Umriss des nächsten (`ahnen`): ein Grollen, ein Wetterleuchten hinter ihm, dann
die Augen. Er hebt sich, während der Himmel wechselt, und ist schon fast oben,
wenn der Staub sich legt; die Königin setzt sich aus ihren Scherben zusammen.

**Bilder.** `bilder/goliath/` enthält jeden Koloss heil und kaputt, pixelgleich,
dazu eine Karte (`-n`) mit Normalen in Rot und Grün und der Tiefe in Blau. Daraus baut WebGL 2 ein
Netz mit Gelenken (`KNOCHEN` in `goliath.js`, dieselbe Rechnung in `knochen`). Die
Tiefe fällt an Kanten sanft ab, höchstens 0,006 je Einheit der Vorlage: Ein Sprung würde das Netz
falten, sobald sich der Koloss vorbeugt, und das gibt Zacken. Der Koloss atmet, dreht den
Kopf nach dir, holt aus und taumelt. Bricht ein Kern, blendet der Schatten
die kaputte Fassung ein, und Scherben des heilen Bilds fliegen davon. Die Himmel
liegen als eigene Ebenen dahinter, hoch und quer getrennt; `-g` sind die Fassungen für grosse
Bildschirme. Die Wolken und das Wasser vor den Beinen sind dasselbe Himmelsbild
noch einmal. Lahmt ein Gerät, sinkt die Auflösung von selbst (`guete`).

**Aufgezeichnet** werden Züge, keine Fingerspur (`fassung: "z3"`): a ist Schritt × 4096
+ Nummer, c die Art (Finger auf, Stoss, Finger weg) × 2048 + die Richtung in ganzen Grad
(`packe`), b im Multiplayer der Zug davor. Der erste Zug nennt die Höhe des
Wächters, denn hoch und quer stehen die Kerne anders. Der Kern zwischen `KERN-ANFANG` und
`KERN-ENDE` kommt ohne Browser aus.

**Zum Prüfen:** `LernappGoliath` hat `halte(saat)`, `autopilot({ guete, saat })`
mit `neuling`, `geuebt`, `koenner` und `fehlerlos`, `springe(nr, "kampf")` zu
einem späteren Koloss und `takt(1 / 60)` für einen Schritt von Hand.

### Riss (Dezember 2026)

Eine Kurierin gleitet auf ihrem Brett von selbst nach rechts, und im Weg steht
eine Wand. **Drücken reisst vor ihr die Welt auf:** Hinter den gezackten,
glühenden Kanten liegt die nächste Welt, und dort steht nichts im Weg. Wer
anstösst oder stürzt, bringt das Bild zum Zerspringen.

Bis zum 31. Dezember 2026 schlitzte man die Welt mit einem Strich auf, die
andere hing im Spiegel und hatte eigene Hindernisse. Das war viel zu sehen und
wenig zu treffen. Jetzt ist immer nur **eine** Welt zu sehen, und es kommt auf
den Augenblick an. Punkte von früher sind nicht vergleichbar (Strecke statt
Hindernisse); der Admin leert die Liste beim Veröffentlichen («Bestenliste
leeren»), Läufe der Fassung `z2` werden nicht mehr abgespielt.

**Ein Knopf, zwei Fragen: wann und wie lange.** Gedrückt wird irgendwo im Bild,
mit Finger, Maus oder Leertaste.

- **Kurz** reisst ein kleines Loch, gerade gross genug für eine Wand (`VORN`).
- **Halten** reisst weiter auf, 2,3-mal so schnell, wie sie fährt (`WUCHS`),
  höchstens 1,15 s lang (`LANG`). Das braucht es für alles Breite.
- Am Ende des Risses ist sie wieder draussen, und er wächst hinter ihr zu, je
  länger er war, desto länger (`schliesst`). **Erst dann geht der nächste auf.**
  Wer vor dicht stehenden Dingen zu lange hält, kommt also zu spät. Zu früh
  gedrückt gilt noch 0,13 s (`MERKT`).
- Zu früh gedrückt ist er zu kurz, zu spät steht sie schon in der Wand.
- Im Riss reisst es sie mit, 1,45-mal so schnell (`SOG`).

**Das Tor:** Das letzte von sieben Hindernissen einer Welt (`AUFGABEN`) führt
hinaus. Wer es überbrückt, reisst sie ganz auf und fährt in der nächsten weiter,
alle zehn bis zwanzig Sekunden. Dahinter ist immer eine Pause, damit man die neue
Welt ansehen kann; was in ihr herumsteht, taucht erst dann auf.

**Sechs Welten** im Ring (`WELT`): Eisstadt, Riesendschungel, Meeresgrund,
Salzwüste mit Schiffswracks, Neonstadt, überwucherte Stadt am Morgen. Jede hat
ihre eigenen sieben Hindernisse und stellt die einen lieber hin als die anderen
(`VORLIEBE`, dreimal so oft), dazu ihr Wetter, ihr Geräusch und einen Riesen als
Schaustück.

**Die Strecke** besteht aus Figuren (`FIGUREN`). Die ersten neun Aufgaben stehen
fest (`ANFANG`): zwei Wände, ein Breites, ein Loch, ein Haufen – alles einzeln
und mit viel Platz –, dann erstmals zwei Wände nacheinander und zwei, die ein
einziger Riss nehmen muss. Danach mischt die Saat, und jede neue Figur kommt ab
ihrer Aufgabe (`REIHE`), beim ersten Mal für sich und mit mehr Abstand.

| Aufgabe | neu |
| --- | --- |
| 10–16 | Hängendes, langes Loch, breit dann kurz und umgekehrt, drei Wände |
| 18–25 | Pendelndes, Entgegenkommendes, Loch dann Wand, Haufen dann Wand |
| 28–41 | eng und dann gleich noch eine Wand, Wand dann Haufen, kurz–lang–kurz, vier Wände |

Wie weit Dichtes auseinandersteht, rechnet die Strecke aus (`dicht`): so weit,
wie der Riss mindestens reicht, so lange er zuwächst, und dazu eine Frist für die
Hand. Es ist also immer zu schaffen, auch wenn sie später schneller fährt. Diese
Frist (`FREI_KURZ`, `FREI_LANG`), die Pausen (`PAUSE`) und das Tempo (`TEMPO`,
3,9 bis 8,2 Einheiten je Sekunde) sind die Schwierigkeit; wie schnell sie
anzieht, steht in `STUFE`: neun Aufgaben lang gar nicht, dann stetig.

**Punkte:** eins für jedes Hindernis, dazu eins oder zwei, wenn der Riss knapp
sitzt (`KNAPP`: vor und hinter dem Hindernis zusammen höchstens 0,6 oder 0,27 s
zu weit).

Simuliert mit je 200 Läufen und Händen, die Zeit zum Lesen brauchen und
danebentreffen (`kern.pilot`, jeweils die Mitte):

| Hand | Sekunden | Punkte | Welten |
| --- | --- | --- | --- |
| zum ersten Mal | 20 | 13 | 1 |
| Neuling | 48 | 46 | 2 |
| geübt | 104 | 150 | 6 |
| Könner | 150 | 286 | 9 |
| fast fehlerlos | 232 | 626 | 17 |

Auch eine Hand, die immer trifft, ist nach fünfeinhalb Minuten am Ende. Nichts
tun oder in festem Takt drücken endet nach 2 bis 8 s mit höchstens 4 Punkten,
immer gleich lang halten nach höchstens 14 s mit 10. Möglichst lang zu halten
bringt keinen Vorteil.

**Das Bild** (`bilder/riss/`, WebP, `STAND` im Skript erhöhen, wenn eine Datei
unter gleichem Namen neu ist). Je Welt fünf Dateien: `-hinten`
und `-hintenb` (die Ferne, ein Rundbild in zwei Hälften: rechts an die zweite
schliesst wieder die erste an, ohne Naht und ohne Spiegelung; an jeder Seite
stehen 8 Punkte der Nachbarin), `-ebene` (freigestellte Dinge für die
Reihen zwischen der Ferne und dem Weg, schon in Dunst getaucht; das Teil `nah` darin
bleibt ungenutzt: am Bildrand sah es hinter den Knöpfen wie Flecken aus), `-dinge` (ein Bogen mit Hindernissen und
Schaustück; die Lage aller Teile steht in `BOGEN`; ein Pinguin liegt noch im Bild, kommt
im Spiel aber seit dem 30. Dezember 2026 nicht mehr vor) und `-boden` (die Struktur
des Spiegels). `-g` ist dasselbe feiner, für grosse Bildschirme. Im Speicher
bleiben nur drei Welten (`raeumen`), und während der Fahrt geht ein Bild nach
dem anderen auf die Grafikkarte (`dran`). Die Dateien aller Welten holt das Spiel
gleich nach dem Start und behält sie (`DATEI`). Kommt jemand ans Tor, bevor die
nächste Welt bereit ist, liegt hinter dem Riss noch einmal die eben verlassene
(`state.statt`): Leer ist er nie.

Wie viel der Strecke eine Ebene mitmacht, steht in `ZUG`: Ferne 0,14
(hochkant 0,17), Schaustück 0,34, zwei Reihen freigestellte Dinge 0,36 und
0,55. Das Schaustück bekommt freie Sicht: Die vordere Reihe blendet dort aus.
Hinter dem Riss steht nur die Ferne der nächsten Welt, nichts, was wie ein
Hindernis aussieht.

Jede der beiden Welten wird in eine Fläche gemalt, die zweite nur, solange etwas
aufgerissen ist; ein Shader (`FS_GANZ`) setzt sie zusammen: Spiegel, Riss, Kante,
Licht. Wird das Bild zäh, rechnet er gröber (`STUFEN`), nie wird das Spiel
langsamer. Der Riss ist im Bild höher, als er sein müsste: Gerechnet wird nur,
von wo bis wo er reicht. Hindernisse sind so breit gemalt, wie sie rechnen; lange
Löcher werden aus Rand und Mitte zusammengesetzt statt gedehnt. Ohne WebGL2 malt
die gewöhnliche Leinwand dieselbe Szene schlichter (`?ohnegl`).

Hoch wie quer sieht man 7,4 Einheiten voraus (`VORAUS`), also gleich viele
Sekunden. Gerechnet wird mit 120 Schritten je Sekunde: Bei 60 ginge ein
Sechzigstel verloren, und hier entscheiden Hundertstel.

**Vor dem Start** führt sich das Spiel vor, und ein kleines Schild zeigt, wann es
drückt und ob «kurz» oder «halten» (`.ris-druck`). **Solange gehalten wird, reisst
es hörbar:** ein Rauschen, das immer höher wird (`riss.reisst`). Am Schluss sagt
die Tafel, woran es lag: zu spät gedrückt, zu kurz, der letzte war noch nicht zu,
oder er reichte bis ins nächste Hindernis (`warum`).

**Aufzeichnung** (Fassung `z3`): Drücken und Loslassen als Züge, a der Schritt
(120 je Sekunde), b was, c die Nummer. Im Multiplayer trägt jeder Zug die zwei
vorigen mit, denn Drücken und Loslassen liegen oft keine Zehntelsekunde
auseinander; kommt einer zu spät, wird von vorn gerechnet. Bei weniger Bewegung
(`prefers-reduced-motion`) ruckelt und blitzt nichts.

### Schwarzes Loch (Dezember 2026)

Dein Finger ist die Schwerkraft: **Wo er hält, entsteht ein schwarzes Loch.** Das
ganze gemalte Bild biegt sich darum, das Schiff schwingt um den Rand, und
loslassen schleudert es weiter. Wer zu lange hält oder zu nahe kommt, fällt
hinein, wer neben die Bahn gerät, treibt ab.

**Weite Bögen, keine Stupser.** Das Bild reisst sofort auf, die Kraft kommt über
rund 0,3 s nach (`ANLAUF`): Ein Antippen lenkt fast nichts. Der Weg führt im
Slalom um grosse Brocken, ein Schwung je Tor. Die Bahn rundet sich von selbst
(`RUND`), damit ein langer Bogen nicht schwerer zu treffen ist als ein kurzer.

**Punkte gibt es für den Weg und für das Tempo**, sonst für nichts: 10 je
Bildhöhe Strecke, das sind 83 für die erste und 116 für jede weitere Gegend. Dazu
läuft in jeder Gegend ein Zähler von 600 herunter (`UHR`, `uhrTakt`); oben stehen
ihr Name und was noch da ist (`uhrZeigen`), und was am Wurmloch übrig ist, zählt
dazu. Gewöhnliches Tempo lässt rund 100 übrig, also etwa so viel wie der Weg,
schneller Flug 200 und mehr, Trödeln nichts (`LAHM`). Wer in einer Gegend
scheitert, bekommt für sie nur den Weg. Der Zähler läuft mit der Zeit des
Spiels: Nahe am Loch, wo sie langsamer läuft, zählt auch er langsamer. Zu
sammeln gibt es nichts; Ente, Stuhl und was sonst noch herumschwebte, sind weg.

**Schub** (`S.schub`) bekommt, wer etwas wagt: **knapp am Rand vorbei** (unter
0,11 Bildhöhen, `NAH_AB`, höchstens die Hälfte des Tempos dazu je Loch,
`NAH_MAX`) und **einmal ganz herum** (`UM_SCHUB`, dazu ein Stoss, `UM_STOSS`). Er
hält an und klingt langsam ab (`SCHUB_AB`): Eine Umdrehung macht das Schiff rund
doppelt so schnell, nach drei Sekunden ist es noch gut anderthalbmal so schnell
wie sonst; früher war davon nach zwei Sekunden fast nichts mehr übrig. Ein knapper
Vorbeiflug bringt rund 30 %, ein weiter Bogen nichts, blosses Antippen auch
nicht. **Voll wirkt der Schub nur nach vorn:** Wer schräg oder rückwärts
loslässt, hat wenig davon, und wer vorwärts zielt, den richtet er geradeaus
(`GERADE`, `MITTE`). Ohne das trieben schnelle Schiffe ständig seitlich ab, und
Tempo lohnte sich nicht. Im Wurmloch verfliegt er, jede Gegend beginnt ruhig.

Unter 0,21 Bildhöhen Abstand (`K.NAH`) läuft ausserdem die Zeit langsamer
(`ZEIT`, `ZEIT_R`), am Rand am stärksten. Wer weit herumschwingt, wird beim
Loslassen sichtbar schneller weggeschleudert (`WURF`, ab gut 120 Grad). Damit
niemand ewig kreist, wächst das Loch mit der Haltezeit (`WUCHS`), der Sog nimmt
zu, und der Zähler läuft.

**Wer ganz herum schwingt, glüht** (`S.wucht`, `S.glueht`) und bricht eine kurze
Zeit durch alles Leichte: Trümmer, Drohnen und die Wände, die sonst zu sind
(`durchbruch`). Der erste Treffer verbraucht die Glut; was
unmittelbar dahinter liegt, geht noch mit.

**Die Ketten aus Trümmern** quer durchs Bild kommen erst, wenn man das Schwingen
kann: in den ersten zwei Gegenden keine, in der dritten und vierten mit einer
breiten Lücke am Weg (`luecke`), ab der fünften geschlossen (`KETTE_ZU`). Früher
stand die erste geschlossene schon in der zweiten Gegend, und wer das Glühen
nicht kannte, kam dort nicht weiter. Vor der ersten geschlossenen ist Platz, und
der Ring zeigt «GANZ HERUM, BIS ES GLÜHT» (`wandRat`), bis man einmal durch ist
(`ketteGelernt`, bleibt auf dem Gerät gemerkt). Wer das Loch kurz davor auf einen
Stein der Kette setzt, reisst ebenfalls eine Lücke hinein.

**Der Anfang ist sanft:** Bis in die vierte Gegend wachsen die Brocken langsam in
den Weg (`spitzeVon`), und die Tore stehen weiter auseinander. Aus dem Wurmloch
kommt das Schiff mit einem Schubs auf den ersten Brocken zu; in den ersten
Gegenden ist er fast weg, denn genau dort scheiterte zuvor die Hälfte der
schwächsten simulierten Hände.

**Das Loch wirkt auf die Welt**, nicht nur aufs Schiff:

| Was | im Sog |
| --- | --- |
| Trümmer und kleine Steine | fallen hinein oder fliegen um die Ecke und zerschlagen anderes |
| grosse Felsen | zerreissen am Rand in vier Brocken |
| Wächterdrohnen | jagen das Schiff, fallen aber ins Loch oder prallen ab |
| Flammen und Strahlen | biegen sich zum Loch und enden darin, dahinter ist man sicher |
| Kometen | werden eingefangen |

Punkte bringt das keine, es macht den Weg frei.

**Die Reise.** Sechs Gegenden zu je rund einer halben Minute, dazwischen ein
Wurmloch: eine Kugel, in der die nächste Gegend schon steht, bevor man hindurch
ist. Jede bringt eine Sache: Sternennebel (Felsen), Zerbrochener Mond
(grosse Brocken bis zur Mitte und viel loses Geröll; ab dem zweiten Durchgang
geschlossene Ketten), Zwillingssonnen (Flammen, ihr Fuss glüht vorher auf), Friedhof der Schiffe (Wracks, dahinter Drohnen), Pulsar
(drehender Strahl), Supernova (die Druckwelle holt einen ein und trägt). Danach
beginnt es gespiegelt und in anderen Farben von vorn, gemischt und schneller.
Die Welt entsteht je Gegend aus der Saat (`gebiet`): ein Weg aus Toren, die
ausser den geschlossenen Ketten immer offen sind, darum herum die Hindernisse. Wie weit die
Brocken in den Weg ragen, sagt `spitzeVon`.

**Gerechnet in Bildhöhen**: s ist der Weg nach vorn, q quer dazu. Quer fliegt man
nach rechts, hoch nach oben – dieselbe Welt, gedreht, mit gleich viel Voraussicht
(höchstens 1,5 Bildhöhen). Der Kern kennt nur + − × ÷ und Wurzel; Sinus rechnet er
selbst (`sinus`), weil Browser ihn verschieden runden und ein Lauf beim Zuschauen
überall derselbe sein muss.

Simuliert mit Händen, die sich verspäten und danebengreifen (`kern.pilot`,
jeweils die Mitte von 24 Läufen; Bogen = wie weit ein Schwung herumführt):

| Güte | Runde | Punkte | davon Zeit | je Gegend | gehalten | Bogen | über 140° | Loch offen |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Neuling | 56 s | 471 | 198 | 102 | 0,63 s | 61° | 12 % | 28 % |
| geübt | 73 s | 614 | 305 | 111 | 0,65 s | 103° | 45 % | 36 % |
| Könner | 140 s | 1077 | 428 | 89 | 0,52 s | 75° | 34 % | 32 % |
| derselbe Könner auf Tempo (`flink`) | 110 s | 870 | 460 | 120 | 0,70 s | 205° | 62 % | 50 % |
| Könner, der nur antippt (höchstens 0,15 s) | 34 s | 266 | 121 | 121 | 0,15 s | 26° | 0 % | 41 % |

Dieselbe Hand auf Tempo holt je Gegend ein Drittel mehr, kommt aber weniger weit:
Tempo ist ein Wagnis und lohnt sich erst recht, wenn man den Schub im Griff hat. In die dritte Gegend kommen 18 von 24 Neulingen (vor dem
sanfteren Anfang waren es 7).

Eine Maschine ganz ohne Fehler hält gut vier Minuten durch und kommt auf rund
1500 Punkte. Nichts tun endet nach 3 s, ein blindes Muster nach 4 s. In
den ersten drei Runden zeigt ein Ring vier Schwünge lang, wo man halten und wann
man loslassen kann (`rat`, `loslassen`).

**Das Bild** (WebGL 2) entsteht in wenigen Zeichenbefehlen: ein Durchgang für den
Himmel (`F_GRUND`) mit Linse, Ring, Wurmloch und Druckwelle, darauf die Dinge als
feine Netze, die durch dieselbe Linse gehen, samt Spiegelbild auf der anderen
Seite des Lochs. Es gibt zwei Stärken: `LO` biegt den fernen Himmel kräftig, `LN`
die nahen Dinge genau so, dass der schwarze Rand im Bild der Rand ist, an dem man
hineinfällt. Das eigene Schiff zerläuft nicht, es schmiegt sich in die Rundung
(`SCHMIEGT`), und der Ring steht immer vor Fels und Sonne, damit man beide auch
in langen, engen Bahnen erkennt. Die Scheibe dreht sich innen schneller als aussen; zwei Lagen lösen
sich dabei ab, sonst wickelte sich das Muster auf. Wird es zäh, rechnet das Spiel
gröber (`gueteTakt`); verliert die Grafikkarte ihr Gedächtnis, wartet es.

**Die Dateien** (`bilder/schwarzes-loch/`, `STAND` im Skript): je Gegend ein
Gemälde und seine Tiefe (`-t`), für grosse Bildschirme feiner (`-g.webp`), dazu
ein Bogen mit allen Dingen (`bogen`) und ihrem Relief (`relief`), damit Licht aus
jeder Gegend richtig darauf fällt. Vor dem Start laden Bogen und Nebel (mit
Balken), der Rest nebenher. Bilder und Klänge sind mit Higgsfield gemacht.

**Klänge** `schwarzesloch.*`: Aufnahmen (`klang/schwarzesloch-*.mp3`), das Loch
selbst (auf, Sog, Sturz) und die Drohne sind gerechnet (`klang.js`).

**Aufzeichnung** (Fassung `z3`): Loch auf, Loch ziehen, Loch zu; a der Schritt, b
der Ort im Raster von 1/128 Bildhöhe, c Nummer und Art (`meldeZug`). Im
Multiplayer tragen a und b den Zug davor mit, falls einer verloren geht.

**Prüfung** (Block 4g118): dieselbe Saat = derselbe Lauf, die Dauer je Güte, die
ersten Schwünge mit später, ungenauer Hand, wie lange gehalten und wie weit
geschwungen wird (und dass blosses Antippen nicht trägt), was eng, weit und ewig
halten tut, wie viel Schub ein knapper Vorbeiflug und eine ganze Umdrehung geben und
wie lange er hält, der Zähler im gewöhnlichen, schnellen und trödelnden Flug und
seine Anzeige, die Wand mit und ohne Glut, ab wann Ketten kommen und wie breit ihre Lücke ist, der
Hinweis davor,
die Wirkung auf Trümmer, Flammen und Strahlen, vier Bildschirme mit demselben
Ergebnis, zwei Finger, Verlust der Grafikkarte, Tafel, weniger Bewegung,
Zuschauen und Mehrspieler. Zum Ausprobieren: `LernappSchwarzesLoch.springe(3)`
springt in die vierte Gegend.

### Drehtür (Dezember 2026)

Winternacht am Palasthotel, von oben gesehen: hier die warme Halle, dort der
blaue Schnee, dazwischen die Drehtür. **Links oder rechts halten dreht sie,
loslassen hält sie an.** Die Gäste bleiben nicht stehen. Trifft einer eine Lücke,
steht er im Abteil und fährt mit; läuft er in einen Flügel oder in ein besetztes
Abteil, ist die Runde aus. Jeder, der drüben aussteigt, gibt einen Punkt.

**Mehr Regeln gibt es nicht, nur mehr Leute.** Mit drei Flügeln steht der einen
Öffnung ein Flügel gegenüber, wenn die andere frei ist: Halle und Strasse wollen
immer Verschiedenes. Alles Weitere kommt aus Breite, Tempo und Länge
(`ARTEN`, in Zehntelgrad am Türrand und Türradien je Sekunde):

| Wer | halb so breit | Tempo | was sie besonders macht |
| --- | --- | --- | --- |
| Herr, Dame | 165, 170 | 0,58 | |
| Page | 150 | 1,08 | rennt, überholt die anderen |
| Reisegruppe | 155 | 0,58 | gelbe Pelerinen, dicht hintereinander |
| Grossmutter | 155 | 0,35 | ist lange unterwegs, wird überholt |
| Herr im Pelz | 270 | 0,5 | braucht fast die ganze Öffnung |
| Kofferwagen | 420 | 0,58 | passt nur, wenn das Abteil genau offen steht |
| mit Dackel | 165 | 0,54 | der Hund kommt 0,75 s danach, durch dieselbe Lücke |
| Braut | 200 | 0,46 | die Schleppe braucht 1,25 s |

**Die Tür antwortet sofort**: `DREH` ist immer gleich schnell (168° je Sekunde),
ohne Anlauf und ohne Nachlaufen. Grosszügig ist sie auch: Jeder Gast ist
schmaler, als er gemalt ist (`NACHSICHT`), und ein Flügel darf bei der Ankunft
noch fünf Schritte im Weg sein (`GNADE`).

**Zuerst läuft die Tür, dann kommen die Gäste.** `nachlegen` lässt eine
Tür im Voraus laufen (`vorlauf`) und setzt die Leute in ihre Lücken; darum ist
jede Runde zu schaffen. Aus kurzen Mustern (`MUSTER`: Paar, Zange von beiden
Seiten, Kehrtwende, Fächer, Gewühl …) nimmt sie die Fassung, an der eine blind
durchgedrehte Tür scheitert. Bis 40 s kommen Einzelne und Paare, dann Neues,
eines nach dem andern: Gedränge von beiden Seiten, Pelz (45 s), Reisegruppe
(50 s), Dackel (66 s), Koffer (80 s), Braut (90 s). Wie dicht und wie eilig,
steht in `KURVE`.

Simuliert mit Händen, die spät reagieren und danebengreifen (`kern.pilot`),
200 Läufe je Zeile, der Fehlerlose 48; in Klammern das unterste und das
oberste Zehntel:

| Güte | Gäste | Runde |
| --- | --- | --- |
| Neuling | 24 (5–49) | 42 s (12–65) |
| geübt | 51 (22–83) | 69 s (40–95) |
| Könner | 110 (73–167) | 112 s (87–142) |
| fast fehlerlos | 162 (103–230) | 142 s (107–176) |
| blind im Takt von 1 s hin und her | 5 (3–6) | 14 s |
| blind in Stössen von 120° | 6 (4–12) | 14 s |
| immer in dieselbe Richtung | 1 (1–14) | 5 s |
| nichts tun, zappeln, zufällig drücken | 0 (0–2) | 5 s |

**Gerechnet in Türradien.** Quer liegt die Strasse links, hoch unten – dieselbe
Welt, gedreht. Die Gäste kommen so spät ins Spiel, dass man sie auf jedem
Bildschirm gleich früh sieht (`SICHT`). Der Kern kennt nur + − × ÷ und Wurzel;
Winkel sind ganze Zehntelgrade. Gemischt wird von Hand (`mische`): Ein `sort` mit
einem Würfel vergleicht je Browser verschieden oft, und Chrome wechselt sogar
mitten im Spiel das Verfahren – damit kam ab 84 s nicht überall dieselbe Welt.

**Das Bild** (WebGL 2) lebt vom Licht. Eine kleine Karte (`FS_LICHT`, höchstens
540 Punkte breit) rechnet für jede Stelle, was von den Leuchtern der Halle an
Flügeln, Nabe und Gästen vorbeikommt: Dreht die Tür, wandern die Strahlen über
den Schnee, und wer hinausgeht, wirft einen langen Schatten. Boden, Leute und
Tür stehen alle in diesem Licht. Schultern, Köpfe und Hüte der Gäste sind
gemalt, Mäntel, Röcke und Ärmel rechnet ein eigenes Programm (`FS_STOFF`,
`TUCH`) aus einem Bogen Stoffe: Falten vom Kragen zum Saum, ein gewellter Saum,
der beim Gehen mitschwingt, helle Stoffe mit bläulichem statt grauem Schatten.
Hut und Schultern verschieben sich zur Kamera hin, darum sieht man sie am Rand
von der Seite. Die Tür selbst ist gerechnet, nicht gemalt. Wird es zäh, rechnet
das Spiel gröber (`gueteTakt`); verliert die Grafikkarte ihr Gedächtnis, wartet
es. Ohne WebGL gibt es ein schlichtes Bild (zum Ansehen: `?ohnegl`).

**Auseinanderhalten.** Mäntel und Hüte wiederholen sich nicht unter den letzten
vier Gästen (ausser Uniformen), ähnliche Farben (`TON`) nicht direkt nacheinander. Wer aussteigt,
geht rasch schräg aus der Bahn und wird etwas dunkler und kleiner. Hochkant sitzt
die Tür in der Mitte zwischen den Marken und dem unteren Rand, so sieht man auf
beiden Seiten gleich weit.

**Am Rand** (`szeneNeu`, `szenenTakt`, `kleide`), das meiste nicht in jeder
Runde, nie über einer Bahn:

- Der Portier grüsst, wer hinausgeht. Einmal rutscht ihm der Schnee vom Dach auf
  die Mütze.
- Ein Kind rollt einen Schneemann, je länger die Runde, desto höher. Am Schluss
  trägt er eine Melone.
- Auf der Nabe schläft manchmal die Hotelkatze und dreht sich mit.
- Unter die Gäste mischen sich ein Clown mit grossen Schuhen, ein Pinguin und ein
  Filmstar, dem ein Fotograf auflauert.
- Einer rennt mit der Serviette im Kragen hinaus. Ein Kellner wartet mit dem
  Tablett.
- Ab 84 s beginnt der Ball, die Spiegelkugel wirft Punkte über den Marmor. Um
  Mitternacht (119 s) schlägt die Glocke, draussen ist Feuerwerk.

**Das Ende** (`fallPlanen`, `fallBild`) ist nur Bild, der Kern steht da schon:
Die Tür ruckt, das Glas bebt, der Unglückliche setzt sich auf den Hosenboden,
und bis zu vier Nachrückende laufen auf ihn auf. Hüte, Schirme und Tabletts
fliegen. Der Rest hängt davon ab, wer beteiligt ist: Ein Kofferwagen platzt auf
(Hemden, Unterhosen, die Hutschachtel rollt davon), die Schleppe der Braut
reisst, der Dackel wickelt die Leine um den Nächsten, die Grossmutter haut zu,
die Katze springt von der Nabe. Nach knapp zwei Sekunden steht alles still.

**Die Dateien** (`bilder/drehtuer/`, `STAND` im Skript): der Boden (`grund`) und
ein Bogen mit allen Leuten und Dingen (`gaeste`), die Stoffe (`stoff`) und, erst
nach dem Start geladen, was es nur am Ende braucht (`ende`: Beine, Wäsche,
Katze). Alle ausser `stoff` gibt es für grosse Bildschirme feiner (`-g`). Ein
Handy lädt rund 840 KB, davon 130 KB erst nach dem Start. Bilder und Klänge sind
mit Higgsfield gemacht.

**Klänge** `drehtuer.*`: Aufnahmen (`klang/drehtuer-*.mp3`), Schritte, Glocke und
Rempler sind gerechnet (`klang.js`). Das Orchester spielt in der Halle: Man hört
es dumpf durch das Glas und klarer, je weiter die Lücke zur Strasse offen steht.
Dafür kennt `klang.js` neu `filter: [von, bis]` bei einer Aufnahme – `setze(0…1)`
verschiebt dann die Grenze eines Tiefpasses in Hertz statt der Lautstärke.

**Aufzeichnung** (Fassung `z1`): ein Zug je Griff; a der Schritt, b und c was und
der wievielte. Im Multiplayer tragen b und c den Zug davor mit, falls einer
verloren geht.

**Prüfung** (Block 4g119): dieselbe Saat = dieselbe Welt, auch im warmgelaufenen
Browser, und derselbe Lauf, die Lernkurve, sieben blinde Muster, der Weg des
Vorlaufs bringt jeden durch, jede Regel einzeln, die Tür dreht sofort und gleich
schnell, die Szenen stehen neben den Bahnen, nie zwei gleich Gekleidete
hintereinander, fünf Arten von Ende mit unberührtem Kern, gleiche Sicht oben und
unten, vier Bildschirme und die Tasten mit demselben Lauf, zwei Finger, Ziehen,
Verlust der Grafikkarte, das wandernde Licht, Tafel, weniger Bewegung, ohne
Netz, ohne WebGL, Zuschauen und Mehrspieler. Zum Ausprobieren:
`LernappDrehtuer.halte(5)` hält die Saat fest,
`LernappDrehtuer.autopilot({ guete: "koenner" })` spielt selbst.

### Schlafwandler (Dezember 2026)

Grossvater schlafwandelt über die Dächer und bleibt nie stehen. **Man lenkt nicht
ihn, sondern die Welt:** Links tippen, und der nächste Boden klappt ihm unter die
Füsse. Rechts tippen, und das nächste Hindernis ist weg. Beides nur für einen
Augenblick, dann klappt es zurück. Er merkt von allem nichts.

**Mit der Maus zählt die Taste, nicht der Ort** (`griff`): links der Boden, rechts das
Hindernis, egal wo der Zeiger steht, und auch, wenn die andere Taste noch unten ist.
Der Satz vor dem Start nennt am Rechner die Maustasten, und in der Vorführung leuchtet
sie an einer kleinen Maus auf (`mausZeichen`). Finger tippen auf ihre Bildhälfte,
Tasten sind die Pfeile oder A und D.

**Ein Tippen, eine Wirkung.** Getroffen wird immer das nächste Ding seiner Sorte,
das er noch nicht erreicht hat und das nicht schon offen steht (`naechstes`), bis
sechs Schritte voraus (`REICHT`). Es antwortet sofort, geht nach fester Strecke auf
und wieder zu. Zu spät ist zu spät, und wer zu früh tippt, dem klappt es vor der
Nase zu. Was zurückgeklappt ist, klemmt kurz (`FEDER`): Hämmern hilft nicht.

**Es zählt, was man sieht.** Offen sein muss ein Hindernis, wenn er darunter durchgeht.
Ist das nicht mehr zu schaffen, läuft er schon hinein, sobald er es berührt (`nah`,
`imWeg`), solange es im Bild noch im Weg hängt, und nicht erst mitten darunter, wenn
es längst über der Mütze schwebt. Welches Tippen reicht und wie viele Meter zählen,
ist beides Mal gleich. Ein Boden rastet erst am Schluss ein (`rastet`): Solange er
nicht trägt, sieht man die Lücke.

**Gerechnet in Schritten.** Ein Schritt ist ein Meter und ein Punkt. Alle Strecken
stehen in Schritten, darum bleibt das Gefühl für ein Ding gleich, auch wenn er
schneller geht: Der Kran braucht immer drei Schritte Vorlauf, der Kater fast keinen.
Jedes Ding hat vier Zahlen (`ARTEN`):

| | Boden (links) | Hindernis (rechts) | tippen |
| --- | --- | --- | --- |
| Dächer | Store, Laden | Blumentopf | 1 Schritt vorher |
| | Brett | Wäsche | 2 |
| | Kran | Wetterhahn | 3 |
| | Zugbrücke | | 4 |
| | | Kater | ½ (erst wenn er davorsteht, sonst ist er wieder da) |
| Abendgesellschaft | Tablett, Servierwagen | Torte, Leuchter | 1 · 2 |
| Nachttram | Blech, Leiter | Schild, Bügel | 1 · 3 / 1 · 2 |
| Kirchturm | Zahnrad, Uhrzeiger | Eule, Glocke | 1 · 2 / ½ · 2 |
| Traum | Schaf, Wolke, Mondsichel | Wecker, Stern | 1 · 2 · 3 / 1 · 2 |

Das Fenster ist 1 bis 1,7 Schritte breit (`luft`), dazu kommt etwas Nachsicht für
alle, die zu früh tippen (`mehr`). Am Anfang ist ein Schritt eine Dreiviertelsekunde,
nach 400 Metern gut eine Viertelsekunde (`tempo`).

**Der Weg** entsteht aus der Saat, und zwar vom Tippen her: Zuerst steht fest, wann
welche Hand etwas tut (`MOTIVE`: vier Schritte, je Schritt links, rechts, beide oder
nichts, zwei- bis dreimal hintereinander), dann wird das Ding dazu gewählt. Darum
liegt immer ein Rhythmus darin, und alles ist zu schaffen. Der Anfang ist fest: drei
Storen, dann Blumentöpfe, dann beides. Neues kommt einzeln und mit Ruhe davor.

**Die Reise.** Zwischen den Schaustücken liegen immer die Dächer: 54 m Dächer,
Abendgesellschaft auf den Tischen, Dächer, auf dem fahrenden Nachttram, Dächer, im
Kirchturm vor dem Zifferblatt, Dächer, und zuletzt sein Traum. Eine Runde ist 438 m
(`LANG`), danach beginnt es schneller von vorn.

Simuliert mit zwei Händen, die sich verspäten, zu früh kommen, Neues erst lernen und
unter Druck ungenauer werden (`kern.pilot`, je 300 Läufe; 10 / 50 / 90 von hundert):

| Güte | Runde | Meter |
| --- | --- | --- |
| Neuling | 9 / 23 / 44 s | 12 / 35 / 77 |
| geübt | 20 / 52 / 99 s | 29 / 94 / 223 |
| Könner | 48 / 134 / 246 s | 84 / 341 / 833 |
| fast fehlerlos | 118 / 320 / 454 s | 282 / 1250 / 2218 |

Blind kommt man nicht weit: nichts tun 5 m, beide Seiten hämmern oder abwechselnd
tippen 5 bis 15 m, bei jedem Auftauchen tippen 5 m, Zufall 5 m. Wer jedes Ding stur
einen Schritt vorher antippt, kommt 32 m weit – bis zum ersten Brett.

**Die Übergänge** (`grenze`): Ins Haus und in den Kirchturm führt ein Tor in einer
gemalten Mauer, mit offenem Flügel, Laterne und wehendem Vorhang; sie verdeckt die
Naht zwischen den Hintergründen. Zum Tram und in den Traum geht es unter freiem
Himmel: Dort wird der neue Hintergrund in ein eigenes Bild gemalt und über knapp vier
Schritte eingeblendet (`blende`), davor stehen Strassenlaterne und Feuerleiter oder
quellen Wolken. Auch das Licht auf ihm wechselt nur nach und nach (`lichtHier`).

**Gut zu sehen** ist, was man antippen muss, ohne Leuchten und Umrandung: Metall und
Fell sind hell gemalt, der Hintergrund ist auf Laufhöhe dunkler, weicher und ärmer an
Kontrast, und wer auf hinteren Dächern steht, steht höher als jedes Hindernis. Prüfen
lässt sich das am verkleinerten Bild: 390 × 844 auf halbe Breite.

**Das Ende** ist eine kleine Szene, und man sieht darin, woran es lag. Der Kern steht
im selben Schritt still, in dem ein Ding nicht mehr offen ist; gezeichnet geht es aber
weiter zu (`offenheit`): Die Store rollt ein, der Wagen rollt weg, der Topf kommt
zurück. So ist es, wenn man zu früh getippt hat. Zu spät (`zuSpaet`) kommt nichts
zurück: Das Hindernis bleibt auf halber Höhe, wo er hineingelaufen ist, und schwingt.
Ein Boden stockt, Kran und Mondsichel schwenken weg (`weicht`), und erst wenn er
schon fällt, klappt es zu (`NACH`). Kurz bevor etwas von selbst zugeht, zittert es (`bald`). Fehlt der Boden, geht
er zwei Schritte in der Luft weiter, wacht auf (`MERKT`), schaut hinunter und fällt
(`FAELLT`); ein Hindernis trifft ihn und wirft ihn zurück (`zurueckgestossen`). Wo er
landet, steht nichts plötzlich da (`schlussOrt`): Tablett, Schaf und Zahnrad fangen ihn
auf, im Salon sitzt er am Boden, sonst kommen Heuwagen, Kissenbrett oder Wolke von
rechts angefahren. Brunnen und Kissen auf der Gasse gibt es nur, wo man sie erst im
Fallen sieht. Auf der Tafel steht der Grund (`warum`), etwa «Servierwagen: zu früh
getippt». Wer gleich nach dem Stoss noch tippt, liest «zu spät» statt «nicht».

**Am Rand** geschieht selten etwas und nie davor: Das Liebespaar löscht das Licht,
ein Cellist übt, jemand badet mit Seifenblasen, die Katze spielt Schach, ein Dieb
grüsst, der Mond zwinkert, zwei andere Schlafwandelnde kommen entgegen, und bei Tisch
prostet man ihm zu. Die vier offenen Fenster (`OFFEN`) gehören zur Hauswand: Balkontür,
Erker und Fenster sind in das Rohbild derselben Fassade hineingemalt und liegen dort
auf den Punkt genau (`w1` bis `w4`), mit Licht und Dunst der Wand; nur das Zimmer darin
(`l1` bis `l4`) ist heller. `REIHUM` sorgt dafür, dass man in der ersten Runde alle vier
sieht. Wer hochkant spielt, sieht unten auf dem nassen Pflaster einen Herrn
mit Dackel, zwei Katzen und ab und zu den Bäcker auf dem Velo (`strassenleute`).

**Das Bild** (WebGL 2) ist ein einziger Stapel aus Dreiecken (`viereck`, `teil`,
`stueck`): Bilderbogen mit Unschärfe und Dunst je Ebene, dazu Glühen, Kreise und
Flächen. Grossvater ist eine Gliederpuppe (`puppe`). Sein Fuss setzt genau auf jedem
Meter auf und bleibt dort stehen, bis er ihn wieder hebt. Er wird zuerst für sich
gemalt und kommt dann als eine Figur ins Bild: So bekommt er eine Mondkante, und
derselbe Umriss liegt als schräger Schatten auf den Ziegeln. Mit
`prefers-reduced-motion` rüttelt nichts.

**Hoch und quer** sieht man gleich weit voraus (`SIEHT`, 7,5 Schritte), auf breiten
Bildschirmen mehr Hintergrund. Wird es zäh, rechnet das Spiel gröber (`gueteTakt`);
verliert die Grafikkarte ihr Gedächtnis, wartet es.

**Die Dateien** (`bilder/schlafwandler/`, `STAND` im Skript): Bilderbogen und
Hintergründe, je einmal gross und einmal klein (`-k`) für kleine Bildschirme. Vor dem
Start laden nur die Dächer und er, der Rest nebenher. Bilder und Aufnahmen sind mit
Higgsfield gemacht.

**Klänge** `schlafwandler.*`: Schnarchen, Store, Kran, Brücke, Kater, Schaf, Staunen
und Plumps sind Aufnahmen (`klang/schlafwandler-*.mp3`), Finken, Knarren, Seilzug und
Glocken gerechnet (`klang.js`). Kommt er wieder auf die Dächer, schlägt fern eine
Turmuhr. Eine Spieluhr spielt ganz leise das Wiegenlied von
Brahms, einen Schlag je Schritt (`LIED`): Geht er schneller, eilt auch das Lied.

**Aufzeichnung** (Fassung `z1`): jedes Tippen; a der Schritt der Rechnung, c Nummer
und Seite (`meldeZug`). Im Multiplayer tragen a und b die zwei Tipps davor mit, falls
einer verloren geht.

**Prüfung** (Block 4g120): Kern ohne Zufall und Sinus, jede Welt schaffbar (auch ein
Stück zu früh oder zu spät getippt), ruhiger Anfang, Dauer je Güte, neun blinde
Muster, jedes Ding mit seinem Fenster und auf den Rechenschritt genau an dessen
Rand, Bild und Grund am Ende (zu früh, knapp zu spät, zu spät, nicht getippt), Finger auf vier Bildschirmen und Tasten mit
demselben Lauf, beide Maustasten links und rechts im Bild und zugleich, Kopf und Voraussicht auf sechs Bildschirmen, alle Orte gemalt, auch
nach dem Verlust der Grafikkarte und ohne die Bilder der Schaustücke, Klänge, Ende
und Tafel, weniger Bewegung, Zuschauen und Mehrspieler. Zum Ausprobieren:
`LernappSchlafwandler.springe(170)` springt aufs Tram.

### Boxenstopp (Dezember 2026)

Ein Langstreckenrennen durch die Nacht, und man ist die ganze Boxencrew: Räder
wechseln, tanken, Scheibe putzen und raus damit. In zwei Boxen steht je ein
Wagen, genau von der Seite, kurz und mit riesigen Rädern. **Schickt man einen
los, dem noch etwas fehlt, oder wartet ein Fahrer zu lange, ist das Rennen
vorbei.** Es kommt keiner zurück, und jeder Wagen kommt mit voller Geduld an.
(Bis Ende Dezember 2026 kam zurück, wer unfertig losfuhr, mit 30 % weniger
Geduld – das wirkte, als kämen einige grundlos schon ungeduldig.)

**Drei Bewegungen**, und zwei Finger dürfen zugleich arbeiten:

| Bewegung | wo | was geschieht |
| --- | --- | --- |
| halten | Radmitte | der Schrauber rattert, nach 0,45 s «Klack»: Mutter ab oder wieder fest |
| halten | Tankstutzen | es läuft bis zum Messingring am Glas; deutlich darüber gibt es eine Pfütze |
| ziehen | Rad | das lose weg, ein neues vom Gestell auf die Nabe; wer dort hält, schraubt gleich |
| ziehen | Schnauze | die verbeulte weg, die neue vom Ständer |
| wischen | Scheibe oder Gesicht, Bremse, Pfütze | Dreck, Flammen und Benzin weg |
| tippen | Reifenstapel | der Reifen kommt in eine freie Heizdecke |
| tippen | Ampel | raus damit – fertig oder nicht |

Mit den Tasten: A S D die Räder der linken (hoch: oberen) Box, F tanken, G
putzen, löschen und Schnauze, H los; für die andere Q W E, R, T und Z. 1 2 3
legen einen Reifen in eine Decke.

**Vorausdenken** ist der Kern: Ein Reifen braucht in der Decke 5 s, es gibt vier
Decken und drei Sorten (Slicks, Regenreifen, Spikes). Der Funk sagt 12 bis 20 s
vorher, dass das Wetter umschlägt; der Himmel zieht vorher zu. Es zählt das
Wetter beim **Losfahren**. Der Funk nennt auch, wer als Nächstes kommt.

Eine Sekunde vor und nach dem Umschlag gelten beide Sorten (`K.WECHSEL`), sonst
entschiede dort die Reaktion über das Rennen.

**Was fehlt** (`mangel`; der gröbste Fehler zählt), beendet das Rennen auf der
Stelle (`losfahren`). Der Wagen kommt nicht weit: Alles geschieht gleich vor der
Box (`malePech`), darüber steht, woran es lag, und auf der Tafel noch einmal
(`FEHLER`, `warum`).

| Grund | was man sieht |
| --- | --- |
| `rad` | jedes lose Rad fällt ab; das erste überholt den Wagen und rollt auf die Strecke |
| `nabe` | er kippt auf die leere Nabe und schleift Funken |
| `platzt` | jeder alte Reifen knallt |
| `rutscht`, `kalt` | er dreht sich zweimal um sich selbst |
| `leer` | er ruckelt und steht; der Fahrer springt heraus und schiebt |
| `nase` | die Schnauze fällt ab, er pflügt den Asphalt |
| `blind` | erst rückwärts, dann vorwärts in die Zapfsäule |
| `feuer`, `lache` | er brennt lichterloh, der Fahrer rennt |
| `weg` | zu lange gewartet: Er steigt aus, tritt gegen den Reifen, der Wagen zerfällt |

Danach hält die Welt an, bis die Tafel kommt (`schlussDauer`). Weil jeder Fehler
zählt, muss man jeden sehen: Ein kalter Reifen ist auch am Wagen matt und blau,
und kalter Dunst sinkt von ihm herab; Matsch sitzt auf den Augen oder der
Scheibe, nie auf Leder oder Holz, und tropft; wer kein Benzin braucht, hat ein volles Glas neben sich. Die Seifenkiste
ist aus Holz, hat weder Tank noch Scheibe und braucht nur Räder (`sauber`).

**Die Punkte.** Je Rad 10, Tank 8, Scheibe 6, Schnauze 8, Feuer 6; dazu bis zum
Doppelten davon, je schneller er wieder draussen ist. Die Standzeit steht kurz
über der Box.

**Das Rennen** hängt nur an der Saat und der Nummer des Wagens (`wagen`):

| Wagen | Tageszeit | neu |
| --- | --- | --- |
| 1–5 | goldener Abend | erst ein Rad, dann tanken (3) und putzen (5); ein Wagen aufs Mal, ausser man trödelt |
| 6–9 | blaue Stunde | zwei Wagen zugleich (7), Regen angesagt (8) |
| 10–20 | Nacht mit Flutlicht | verbeulte Schnauze (11), trocken (12), brennende Bremse (13), Regen (15), Schnee (18) |
| ab 21 | Morgenrot | trocken (23), dann schlägt das Wetter alle sechs Wagen um (`spaeter`) |

Neues kommt immer einzeln, nie zwei Dinge beim selben Wagen (`NEU`, `LICHT`,
`WETTER`). Elf Fahrzeuge, bis Wagen 14 waren alle einmal da: drei
Rennwagen, Taxi mit Fahrgast, Glacewagen, Postauto mit drei Rädern, Seifenkiste
(7), Leichenwagen (9), Traktor, die Kuh aus dem Döner (11) und der Käselaster
aus Ohne Bremsen (13).

**Die Kurve**: sanft bis Wagen 6 – der Nächste kommt, wenn die Box leer ist,
spätestens nach `ERSTE` Sekunden –, dann rasch steiler. Abstand und Geduld sinken
nach `ABSTAND` und `GEDULD`; fährt einer los und steht höchstens noch einer da,
rückt der Nächste nach 1,5 s nach (`NACH`). Wer schnell ist, hat also immer zwei
Wagen. Die Geduld rechnet die eigene Arbeit nur zu vier Fünfteln (`EIGEN`) und ein
Stück für den Nachbarn dazu (`FREMD`), sonst liefe sie den Wagen mit wenig Arbeit
davon.

Simuliert mit je 200 Rennen und Händen, die Zeit brauchen (`kern.pilot`; Sekunden
bei 10, 50 und 90 %, sonst die Mitte):

| Hände | Dauer | Punkte | Wagen |
| --- | --- | --- | --- |
| Neulinge | 31 / 96 / 127 s | 76 | 4 |
| Geübte | 25 / 103 / 149 s | 187 | 9 |
| Könner | 39 / 168 / 274 s | 992 | 25 |
| fast fehlerlos | 121 / 258 / 328 s | 2049 | 45 |
| Könner mit nur einer Hand | 46 / 151 / 201 s | 457 | 15 |

Etwa die Hälfte der Rennen endet, weil jemand zu lange wartet, die andere, weil
etwas vergessen ging – der Pilot vergisst wie bisher ab und zu eine Mutter, die
Scheibe oder lässt den Tank zu früh los; darum die kurzen Rennen im untersten
Zehntel. Geübte scheitern an keinem Wagen gehäuft (höchstens 11 % am selben).
Könner haben ab Wagen 10 beim Losfahren im Mittel noch 55 % der Geduld übrig.
Nichts tun endet nach 49 s, nur auf die Ampel tippen nach 3 s, wer nie
festschraubt, scheitert nach 7 s – alles mit 0 Punkten. Wer immer Slicks nimmt,
bekommt 118, wer nie vorwärmt, 120. Die Geduld bei der Ankunft liegt bei den
ersten neun Wagen bei 18 s und mehr, um Wagen 20 bei 11 bis 20 s, um Wagen 50 bei
9 bis 13 s.

**Das Bild** (`bilder/boxenstopp/`, gut 80 WebP mit fester `?v=`-Nummer im
Skript, `STAND`). Alles ist ein Bild auf einem Viereck, mit WebGL2 in einem Zug
je Textur (`M`), sonst mit Canvas 2D (`?ohnegl`). `ERST` lädt mit Balken vor dem
Start, `DANN` im Hintergrund. `planen` rechnet aus, wo was steht: hoch die Boxen
übereinander, quer nebeneinander. Karosserie, Räder, Naben, Fahrer, Dreck und
Schnauze sind eigene Teile; wo sie sitzen, steht in `FIGUR` in Bruchteilen der
Wagenlänge. Die Fahrer haben mehrere Mienen – sie und die Stoppuhr zeigen, wie
lange jemand noch wartet. Auf der Gegengeraden fahren die Losgeschickten vorbei,
und alle paar Wagen geschieht dort etwas ohne Wirkung aufs Spiel (`SZENEN`).

**Klänge**: elf Aufnahmen (`klang/boxenstopp-*.mp3`) und einige gebaute. Der
Schrauber wird höher, je näher das Klack ist, der Zapfhahn, je voller der Tank –
beide laufen, solange der Finger hält (`kulissenTakt`).

**Aufzeichnung** (Fassung `z2`; `z1` war das Rennen, in dem Unfertige zurückkamen,
solche Läufe lassen sich nicht mehr anschauen): die Handgriffe als Züge, a der Schritt (60 je
Sekunde), c Nummer × 256 + Handgriff (`meldeZug`); im Multiplayer trägt b die
drei davor, falls einer unterwegs verloren geht. War der letzte Handgriff das
Ende, folgt ihm ein leerer Zug (`SCHLUSS`), der ihn mitträgt. Der längste
simulierte Lauf hat 1246 Handgriffe (351 s) und passt gut hinein.

**Prüfung** (Block 4g121): dieselbe Saat = derselbe Lauf, die Dauer je Güte,
dass Geübte an keinem Wagen gehäuft scheitern und Könner ab Wagen 10 gefordert
sind, dass Neues einzeln kommt, blinde Strategien, dass jedes Wetter vorher angesagt ist und die Reifen dazu
bereitliegen, jeder Handgriff einzeln, dass jeder Mangel das Rennen beendet und
niemand zurückkommt, ein Roboter mit Zeigerereignissen auf
vier Bildschirmen (überall derselbe Lauf), die Tasten, der Grund über dem
Wagen und auf der Tafel mit der Rechnung, ein sehr langer Lauf in der Aufzeichnung, Zuschauen (je zweimal, ein
Ende durch Warten, eines durch einen Fehler) und der Multiplayer mit verlorenen
Zügen, auch dem letzten.

### Tunnelflug 2 (Dezember 2026)

**Tunnelflug 2** (`tunnelflug-2.js`, `rocketFlight`) ist der Tunnelflug in 3D,
von hinten gesehen: Halten lässt die Rakete steigen, loslassen sinken, mit jedem
Finger, der Maus oder Leertaste, Enter, W und Pfeil hinauf. Gezählt werden Meter.
Was man berührt, beendet den Flug.

**Die Regeln** (`kern`, zwischen `KERN-ANFANG` und `KERN-ENDE`) rechnen in Metern,
120 Schritte je Sekunde, nur mit den Grundrechenarten: s nach vorn, h nach oben.
Sechs Welten zu 640 bis 1000 Metern folgen sich (`WELTEN`), danach beginnt es
bei anderem Licht von vorn, schneller und enger. Jede endet in einer Röhre, die
sich windet und immer enger wird; durch ihr Ende leuchtet schon die nächste.

Was im Weg ist, liegt meist quer (`ART`): ein Balken, über oder unter dem man
durchfliegt, zwei übereinander mit drei Wegen («drei»: oben, Mitte, unten), Mauern
vom Boden und Hängendes von oben, lange Platten und Lifte, die gleiten. Säulen von
unten und oben (Tor, Kolben, Schacht) kommen nur zwischendurch, nie zweimal
nacheinander; zuerst waren es fast nur solche, und das gefiel weniger. `frei` sagt
je Hindernis, wo man durchkommt. `setze` nimmt aus zwölf Vorschlägen den, der am
besten im Weg liegt: dort, wo man gerade herkommt, und auf Höhen, auf denen man
bisher ohne einen Griff durchkam. `wege` lässt nur zu, was von jedem Weg des
Hindernisses davor zu schaffen ist – keine Wahl führt in eine Sackgasse.
Bewegtes hängt nur am Ort der Rakete, nie an der Uhr. Das Neue kommt mit den
Welten: im Dschungel nur Stehendes, drei Wege ab 300, Platten und Kolben ab 1360,
Lift und Schacht ab 2180 Metern (`WELTEN`).

**Die Kurve**: Tempo (`tempo`), Lücke (`luecke`) und Pause (`pause`) ändern sich
stetig mit dem Weg, `mut` sagt, wie viel vom Können der Rakete eine Lücke
verlangt – nie alles. Am Anfang ist die Lücke halb so hoch wie das Tal und das
nächste Hindernis zwei Sekunden weg, bei 5000 Metern sind es 3,8 Meter und eine
Dreiviertelsekunde. Simuliert mit je 200 Flügen (`kern.pilot`; 10, 50 und 90 %):

| Hände | Meter | Dauer |
| --- | --- | --- |
| zum ersten Mal | 110 / 321 / 601 | 11 s |
| mittel | 172 / 518 / 1165 | 16 s |
| gut | 384 / 1203 / 2358 | 34 s |
| stark | 1033 / 3206 / 6794 | 77 s |

Nichts tun endet nach 71 Metern, immer halten nach 169. Fehlerlos kommen 59 von
60 Flügen über 12 000 Meter.

**Das Bild** ist WebGL2 ohne Bibliothek; fehlt es, steht das da (`?ohnegl`). Alles
steht in Streckenmetern (x, y, s) auf der Karte und wird erst beim Zeichnen
gebogen: Eine Tabelle (`BAHN`) sagt für alle 8 Meter, wo die Strecke liegt und
wohin sie zeigt. So rechnen die Regeln geradeaus, und man sieht Kurven. Gebaut
wird in Stücken zu 40 Metern, 400 weit voraus (`landTakt`), höchstens eines je
Bild. `LAND` hält fest, wie eine Welt aussieht (Licht, Dunst, Stoffe, Boden),
`GELAENDE` ihr Tal, `balkenTeil` und `TOR` ihre Hindernisse, `gaesteFuer`, wer am
Rand steht oder vorbeifliegt: nur, was in die Welt gehört – Dinosaurier, Papageien
und Tukane im Dschungel, Leuchtfalter in der Grotte, Mammuts im Eis, keine Badeente, keine Pinguine. Wasser, nasse Strasse und Eis spiegeln (ein zweiter Durchgang), die
Rakete wirft Licht und Schatten, dazu kommen Glühen, Bewegungsunschärfe und
Teilchen. **Was man sieht, ist, was zählt:** Die Kanten liegen genau dort, wo
die Regeln sie haben; `kanten` misst das für die Prüfung am gezeichneten Netz nach.
Nie liegen zwei Flächen in derselben Ebene übereinander: Sonst springt das Bild
bei jeder Bewegung zwischen beiden – so schien auf den Eisbalken das Eis in zwei
Rechtecken durch den Schnee, und wo sich Lianen in gleicher Tiefe trafen,
flackerte das Grün. Eine Fläche endet immer etwas früher, Lianen hängen versetzt;
die Prüfung sucht alle Hindernisse danach ab. Das Relief der Steine rechnet über
zwei Bildpunkte, über einen flimmerte es im Flug.
Im Ausgang der Röhre steht Dunst in der Farbe der nächsten Welt (`dunstMalen`): Er
ist zu, bis der Himmel dahinter gewechselt hat, und lichtet sich 100 bis 40 Meter
vor dem Ende. Ohne ihn war der Ausgang erst weiss und sprang dann auf Violett.
Wird das Bild zäh, wird es gröber gerechnet (`gueteTakt`, vier Stufen), nie das
Spiel langsamer. Verliert die Grafikkarte ihr Gedächtnis, wartet der Flug.

Je Welt gibt es drei Bilder (`bilder/tunnelflug-2/`): Himmel, Stoffe und
Ausgeschnittenes, auf grossen, scharfen Bildschirmen die Fassung `-g`. Vor dem
Start laden nur Dschungel und Gäste, die nächste Welt kommt unterwegs, was hinter
einem liegt, geht (`weltenTakt`). Vor dem Start führt sich das Spiel auf einer
eigenen Strecke selbst vor. Ist ein Bild neu, braucht `STAND` in `tunnelflug-2.js`
eine höhere Nummer, sonst schneidet das Spiel aus dem alten Bild im Zwischenspeicher
falsche Stücke; `pruefen.mjs` hält den Abdruck des Ordners fest und meldet es.

**Klänge** (`rakete.*`, elf Aufnahmen und zwei gebaute): Das Triebwerk folgt dem
Schub, jede Welt hat ihre Luft, in der Röhre klingt die Musik dumpf und davor
und danach offen (`kulissenTakt`). Ab der Neonstadt spielt eine zweite Musik.

**Aufzeichnung** (Fassung `z2`; `z1` war die Strecke aus Säulen): halten und
loslassen als Züge, a der Schritt (120 je Sekunde), b was, c die Nummer (`meldeZug`); im Multiplayer tragen b und c
den Zug davor mit, falls er unterwegs verloren geht.

**Prüfung** (Block 4g122): jede Strecke ist zu schaffen, die Kurve wird nie
leichter und Bewegtes kommt erst in seiner Welt, die Weite je Güte, höchstens knapp
jedes fünfte Hindernis mit Säulen und bei jedem zweiten eine Wahl, blinde Strategien,
die Kanten aller Hindernisse im Bild gegen die Regeln, der Dunst im Ausgang, Finger und
Tasten auf drei Bildschirmen (überall derselbe Flug), jede Welt und jede Röhre
gemalt und die Grafikkarte einmal weg, alle Klänge, der Stillstand nach dem Ende
und die Tafel, ohne WebGL 2, zweimal Zuschauen, ein sehr langer Flug in der
Aufzeichnung und der Multiplayer mit verlorenen Zügen.

### Rückstoss (Dezember 2026)

**Rückstoss** (`rueckstoss.js`, `recoil`): Eine Kanonierin schwebt über dem
Dorffest, und ihr Rohr ist ihr einziger Antrieb. Wer tippt, schiesst dorthin und
fliegt in die Gegenrichtung davon. Drei Schuss sind im Rohr, jeder Treffer füllt
es ganz auf. Der Schuss geht durch alles hindurch: ein Ballon gibt 1 Punkt, zwei auf
einer Linie 3, drei 6, vier 10. **Je mehr auf einer Linie, desto stärker wirft er
sie hinauf** (`stoss`, `K.HUB`): Ein Schuss ins Leere hebt sie um gut 3 Einheiten, ein
Ballon um 5, zwei um 10, drei um 14, vier und mehr um 20, das ist mehr als ein ganzes
Bild. Das gilt nur nach oben: quer und abwärts stösst jeder Schuss gleich, sonst wäre
eine Reihe über ihr das Ende. Und wer steigt, den bremst kein Schuss nach unten oder zur
Seite. Bis zum ersten Schuss schwebt sie; danach steigt das
Bild mit und sinkt nie wieder, und wer unten hinausfällt, ist fertig.

Im grossen Flug (`schub`, ab zwei Treffern) kommen die Ballone von oben ins Bild, sonst
von unten: So ist beim Scheitel wieder einer unter ihr, und dort hängt sie einen Augenblick
lang in der Luft: Zeit zum Zielen. Solange sie so hinaufschiesst (es raucht hinter
ihr), fegt sie Raben und Satelliten weg (2 Punkte, volles Rohr); Blitze bleiben tödlich.

Alle 56 Einheiten beginnt eine neue Gegend (5 Punkte): Dorffest, über den Wolken
(Wind), Rabenschlucht (Raben schauen erst am Rand herein, picken Ballone weg, geben
abgeschossen 2 Punkte), Gewitter (Wolken laden gut eine Sekunde lang sichtbar auf,
dann schlägt es senkrecht ein), Abendrot (auf Heissluftballonen kann man landen, das
Rohr ist voll, der Ballon sinkt weg) und Weltraum (sie fällt langsamer, Satelliten,
grosse Wetterballone zählen doppelt). Danach beginnt es von vorn, nachts und
schneller. Ist länger als 0,3 Sekunden kein Ballon unter ihr, steigt einer auf
(`leerSeit`): Wer noch einen Schuss hat, findet bald wieder ein Ziel.

Alles ist gezeichnet, es gibt keine Bilddateien. Was in Mengen vorkommt, wird
einmal in fester Grösse gemalt und dann auf ganze Bildpunkte gelegt (`lege`,
`inGroesse`), der Himmel je Gegend einmal ganz (`himmelMalen`, nur der jetzige und
der nächste bleiben). Vergrössert gelegt brauchte ein Bild gut dreimal so lang.

**Klänge** (`rueckstoss.*`, 21 Plätze): dreizehn erzeugte (`rks-*`), vier geteilte und
vier Kulissen, die mit der Gegend wechseln (`kulissenTakt`).

**Aufzeichnung** (Fassung `z2`; die Bestenlisten aus `z1` zählen nach den alten Regeln,
der Admin leert sie beim Veröffentlichen): jeder Schuss als Zug, a der Schritt (60 je Sekunde),
b die Richtung in 4096steln eines Kreises, c Nummer und Art. Ein Tipp mit leerem
Rohr steht nicht darin.

**Prüfung** (Block 4g123): die Lernkurve in vier Güten und sechs blinde Muster, jede Regel
einzeln am Kern (auch wie hoch 0 bis 5 Treffer tragen, dass eine Reihe über ihr sie
nicht stärker hinabwirft und dass sie im Bild bleibt), nie lange ohne Ballon in
Reichweite, kein Rabe aus dem Nichts, echte Finger, Maus und Leertaste auf vier
Bildschirmen, alle Gegenden gemalt, jedes Ende mit Grund und Rechnung auf der Tafel,
derselbe Lauf überall und beim Zuschauen.

### Lavaflucht (Dezember 2026)

Im Garten bricht der Vulkan aus, und der Maulwurf muss hinunter. **Die Lava
fliesst durch genau den Gang, den er gräbt: gerade hinunter schneller, als er
graben kann, um die Ecke nur noch langsam.** Wer stur nach unten gräbt, ist nach
elf Sekunden eingeholt; wer in Kehren gräbt, Wasser anzapft und trotzdem Gold
mitnimmt, kommt weit.

**Sie wird stetig schneller** (`lavaTempo`): eine Viertelminute lang kaum, nach
einer Minute gut doppelt, nach anderthalb fast fünfmal so schnell. Auch ausserhalb des
Bildes holt sie auf (`fernTakt`). Über zwei Minuten kommt niemand.

**Das Becken:** Geht der Gang hinab und mindestens sieben Zellen wieder hinauf,
staut sich die Lava im tiefen Teil und muss erst über die Kante steigen
(`beckenBauen`). Je zwei Zellen, die sie darin steigt, gibt es 5 Punkte
(`beckenFuellen`; im Bild zählt eine einzige Zahl mit), und ist es voll, erstarrt
sie an der Kante. Diese Kruste glüht von unten her durch und bricht am Anfang nach
rund fünfzehn Sekunden, nach einer Minute schon nach vier (`krusteHaelt`, `krustenTakt`). Mit Becken
hält derselbe Pilot anderthalbmal so lange durch wie ohne.

**Steuerung:** Er gräbt immer. Der Finger zieht ihn, egal wo er liegt: Es zählt
die Richtung vom Aufsetzen aus, und der Anker läuft nach. Loslassen heisst
weitergraben, ein blosser Tipp gräbt zum Tipp hin. Die Maus führt ohne Klick,
Pfeile und WASD gehen auch schräg.

**Punkte:** 1 je Meter Tiefe, 25 je Gold, 60 je Edelstein, 5 je zwei Zellen im
Becken.

**Acht Schichten**, jede mit einer neuen Sache: Garten, Lehm (Wasser: Lava wird
zu Stein, der langsam wieder schmilzt), Alte Mine (offene Stollen, durch die auch
die Lava schiesst, und die Lore voll Gold), Saurierfriedhof (Knochen im Weg),
Kristallhöhlen (Edelsteine in grossen Hohlräumen), Grubengas (gelbgrüne Schwaden:
hindurchgraben ist harmlos, aber sobald Lava sie berührt, explodieren sie und
reissen die Erde auf; offen steigt das Gas durch die Gänge der Lava entgegen),
Unterirdischer See, Tiefer Fels (Brocken,
die fallen, wenn man sie untergräbt; sie verstopfen den Gang oder treffen einen).
Danach kommen sie gemischt und härter. Nach unten führt immer ein Weg ohne Stein.
Was eine Schicht Neues bringt, steht unter ihrem Namen (`dazu`), und vor den ersten
Gastaschen stecken Warntafeln in der Erde.

**Der Kern** (`lavaflucht.js`, `lavaEscape`) ist ein Feld aus Zellen, 72 breit, im
Ring von 512 Zeilen: Erde, Luft, Fels, Lava, Wasser, Stein, Gas, Feuer. Die Lava
rechnet am Anfang 33 Takte in der Sekunde, am Schluss rund 300, fällt, läuft schräg und zur
Seite, drückt nach (auch über einen Buckel) und frisst sich mit der Zeit nach
unten durch die Erde (`lavaFrass`). Einzelne Tropfen kühlen ab; erst drei Zellen
Lava am Maulwurf sind das Ende. Aufgezeichnet wird die Richtung in 64 Stufen.

**Das Bild:** Die Erde liegt vorgemalt in zwei Ringen (vorn mit weichen Rändern,
hinten die Rückwand der Gänge), neu gemalt werden nur Kacheln, in denen sich
etwas geändert hat. Dazwischen fliessen Lava und Wasser, darüber liegt das Licht:
Die Glut leuchtet durch die Gänge voraus, bevor man die Lava sieht. Noch ohne
gemalte Bilder: Alle Dinge stehen in `dingeMalen` und lassen sich dort ersetzen.

**Aufzeichnung** in Fassung `h2`: Die erste Fassung hatte eine Lava, die kaum
schneller wurde und einen langen Aufstieg nie schaffte; eine Runde dauerte bis zu
sieben Minuten. Bestenlisten von damals zählen nach den alten Regeln – der Admin
leert sie beim Veröffentlichen («Bestenliste leeren»).

**Gemessen** (Pilot, je 15 Runden, Median): Neuling 57 s und 830 Punkte, geübt
80 s und 1270, Könner 102 s und 1770. Der längste von 52 Läufen des besten Piloten
dauerte 118 s. Blind hin und her gibt höchstens die Hälfte des Neulings.

### Loch in der Wand (Dezember 2026)

**Loch in der Wand** (`loch-in-der-wand.js`, `wallPose`) ist eine Fernsehshow: Eine
Wand rollt heran, darin ein Loch in Menschenform. Man tippt an, wo Hände und Füsse
hinmüssen. Stimmt die Haltung, schiesst die Wand sofort heran, und die nächste
kommt. Stimmt sie nicht, bis die Wand da ist, klebt der Kandidat daran, rutscht
ins Becken, und es ist aus. Was nicht passte, bleibt an der Wand kleben und steht
auch auf der Tafel.

**Der Handgriff:** Arme haben fünf Stellungen, Beine drei (`K.ARM`, `K.BEIN`). Der
nächste Ort, an den eine Hand oder ein Fuss dieser Seite kommt, sagt, welches Glied
gemeint ist (`naechstesGlied`); wer den Finger liegen lässt und zieht, behält es,
und jeder Finger hat sein eigenes (`greif`). Ein Tipp, während man durchs Loch
fliegt, gilt für die nächste Wand (`nachholen`). Am Computer geht es mit der Maus
oder mit Q/A und E/D für die Arme, Y und C für die Beine; zu zweit hat die rechte
Figur U/J, O/L, M und den Punkt. Links im Bild ist immer links, auch kopfüber.

**Ob es passt, sagt der Schatten:** Er liegt auf der Wand, wo die Glieder jetzt
sind. Was stimmt, liegt im Loch und verschwindet darin; was falsch steht, liegt
dunkel daneben. Farbige Rahmen braucht es dafür nicht. Den ersten zwei Wänden
hilft in den ersten drei Runden ein blasses Glied (`maleHilfe`).

**Punkte:** je Wand 5, je Runde 2 mehr, dazu bis zu 10, je früher es passt (`durch`).

**Runden** (`RUNDEN`, `neueRunde`): fünf Wände, dann fällt der Vorhang, dahinter
wechselt die Kulisse, und die nächste Regel wird angesagt.

| Runde | Regel | Kulisse |
|---|---|---|
| 1 Aufwärmen | keine | Abendshow |
| 2 Kippwände | kommen schief und drehen sich erst unterwegs gerade | Jahrmarkt |
| 3 Klappwände | klappen einmal um, dann gilt ein anderes Loch; wer vorher passt, ist durch | Western |
| 4 Kopfüber | der Kandidat hängt am Seil, das Loch auch | Zirkus |
| 5 Schwarzlicht | nur Umriss, Handschuhe, Schuhe und Helm leuchten | Disco |
| 6 Zu zweit | zwei Löcher, zwei Figuren, beide stellen | Alpen |
| 7 Finale | kippen und klappen durcheinander | Glitzer |
| ab 8 Zugabe | gewürfelt: kopfüber, Schwarzlicht, zu zweit oder pur, dazu kippen und klappen | je nachdem |

Wie lange eine Wand braucht, steht in `dauer(n)`: 6,2 Sekunden für die erste, 3,3
für die zehnte, 1,9 für die dreissigste, 1,3 für die sechzigste. Auch danach wird
es immer noch schneller. Die erste Wand mit einer neuen Regel lässt etwas mehr Zeit.
Die Wände hängen nur an der Saat, nicht daran, wie gespielt wird (`vorschau`).

| Pilot | Punkte (unteres Viertel, Mitte, oberes Viertel) | Zeit (Mitte) |
|---|---|---|
| Neuling | 129 / 154 / 180 | 39 s |
| geübt | 393 / 496 / 551 | 68 s |
| Könner | 959 / 1185 / 1390 | 98 s |
| fast fehlerlos | 3289 / 3789 / 4578 | 171 s |

Nichts tun und Hin-und-her bringen 0 Punkte, blind alle Stellungen durchzählen 14.

**Das Bild** ist Canvas 2D in echter Perspektive: `zuBild(x, y, d)` stellt ein Ding
in die Tiefe d (1 ist bei der Figur, `D0` dort, wo die Wände herkommen). Je Kulisse
wird einmal gemalt (`malKulisse`, `HINTEN`, `THEMEN`), auch die Platten der Wände
(`malTafel`) und der Vorhang; je Bild kommen Licht, Wand, Figuren und Wasser dazu.
Jedes Ding hat eine eigene Funktion (`maleFigur`, `maleKopf`, `maleModerator`,
`maleWand` …), an deren Stelle später Bilder treten können. Der Kandidat schaut
der Wand entgegen, man sieht ihn von hinten; vor dem Vorhang dreht er sich um.

**Klänge** (`lochwand.*`): elf selbst gebaute (Stoff, Riegel, Trommel, Samt, Tusch
und der Aufprall), dazu ein Platsch, ein Raunen, Applaus und das Murmeln der Ränge.
Die Trommel schlägt nur, solange die Haltung nicht stimmt, und immer dichter.

**Aufzeichnung** (Fassung `z1`): Züge, a der Schritt (60 je Sekunde), b Figur × 32 +
Glied × 8 + Stellung, c Nummer und Art (`meldeZug`).

**Prüfung** (Block 4g125): je Runde genau die angesagte Regel, nie zweimal dieselbe
Haltung, immer schneller; Punkte früh und spät, das Umklappen, der Name des Glieds;
im Browser jeder Ort von Hand und Fuss mit echten Zeigern, aufrecht, kopfüber und
zu zweit, Ziehen, zwei Finger, Tasten, der Tipp während des Durchflugs, und dass auf
vier Bildschirmen Loch, Schalter und Wasser Platz haben.

### Nicht blinzeln (Dezember 2026)

Nachts im Museum: Der Wächter steht mitten in einer Rotunde, und seine Lampe
folgt dem Finger. **Was in ihrem Licht steht, erstarrt und zerbröckelt. Was im
Dunkeln steht, kommt näher, und zwar umso schneller, je länger niemand
hinschaut.** Wer bei ihm ankommt, tippt ihm auf die Schulter, und die Runde ist
aus.

**Steuerung:** Die Lampe zeigt vom Wächter zum Finger, sofort, egal wie weit weg
er liegt; losgelassen bleibt sie stehen. Die Maus führt auch ohne Klick, A und D
oder ← und → drehen.

**Punkte:** am Rand einer, auf dem farbigen Teppichring zwei, zum Greifen nah
drei – und nah zerbröckelt eine Figur auch rascher. Ritter zählen doppelt. Auf der
Tafel steht, woher die Punkte kamen.

**Die Säle** wechseln alle 20 Sekunden mit dem Schlag der Uhr. Beim Schlag steht
alles still; was im alten Saal noch steht, bleibt dort (`SAELE`, `kommen`).

| Uhr | Saal | neu |
| --- | --- | --- |
| Mitternacht | Antikensaal | Marmorstatuen |
| 1 | Rüstkammer | Ritter: brauchen fast doppelt so viel Licht |
| 2 | Säulenhalle | hinter Säulen kommt kein Licht hin; einmal je Saal ein Blitz, in dem alles erstarrt |
| 3 | Dinosaal | ein Skelett schleicht im Kreis; Licht auf einem Knochen hält es an, ohne Schädel fällt es zusammen |
| 4 | Spiegelsaal | ein Spiegel wirft den Strahl auf die andere Seite; Spiegelbilder kommen zu zweit; die Lampe hat einen Wackelkontakt |
| 5 | Gemäldegalerie | drei steigen aus demselben Rahmen und gehen auseinander |
| 6 | Ägyptensaal | Mumien werden zu Sand und stehen einmal wieder auf, Katzen sind schnell |
| 7 | – | die Sonne geht auf: alles zerfällt, +10; danach beginnt die zweite Nacht, gemischt und schneller |

**Eine Regel für alles Licht** (`beleuchtet`): Kegel, Rückwurf im Spiegel, Blitz
und Morgen halten gleich an und machen gleich Risse. Risse kommen erst nach
`GLUT` (8 Schritte) am Stück: Wer die Lampe nur im Kreis wirbelt, hält niemanden
auf. Neue Figuren erscheinen nie im Licht, nur hinter Säulen, wo es ohnehin
nicht hinkommt.

**Bild:** Jeder Saal wird zweimal vorgemalt, bei Licht und bei Nacht
(`saalBild`); der Kegel zeigt einen Ausschnitt des hellen. Der Kreis bis zum
Messingrand ist auf jedem Bildschirm ganz zu sehen, auf dem Rand läuft die Stunde
herum. Jede Figur ist eine Zeichnung (`MALE`) in sieben Haltungen, aus der ein
Bild im Licht und ein Schattenriss werden (`sprite`): Dort können später gemalte
Bilder stehen. Die Haltung wechselt nur, während sie im Dunkeln vorrückt – im
Licht steht sie jedes Mal anders da als vorhin.

**Klänge** (`nichtblinzeln.*`, elf erzeugte und zwei Schleifen): Schritte,
Blech und Knochen hört man im Dunkeln, sobald etwas auf dem Teppich ist; das Herz
klopft mit der Nähe.

**Prüfung** (Block 4g126): alle Regeln einzeln am Kern, wer in welchem Saal
steht, blindes Kreisen und Zappeln, Finger, Maus und Tasten, der ganze Kreis auf
fünf Bildschirmen, ohne dass der Satz vor dem Start darüberliegt, und jede Figur
als Schluss.

### Ringkuh (Dezember 2026)

**Ringkuh** (`ringkuh.js`, `cowFight`) ist ein Walliser Kuhkampf von schräg oben.
Ein Wisch, und die eigene Kuh (rotes Halsband, Blesse, weisse Socken) stürmt in
diese Richtung los; wer über die Kante des Rings gerät, ist draussen. Nach jedem
Stoss ist sie gut eine Viertelsekunde gebunden, und wer ins Leere stösst, rutscht
weit: Der eigene Schwung ist die grösste Gefahr. Hinausgestossene Kühe landen im
Heuhaufen, im Brunnen oder im Matsch und trotten beleidigt davon.

**Kontern** ist das Können: Wer angreift, scharrt vorher mit dem Huf und senkt den
Kopf. Solange sie scharrt, steht sie von vorn wie ein Fels (von der Seite nicht).
Stösst man ihr im Sturm entgegen, fliegt sie viel weiter und zählt doppelt.

**Gegnerinnen** (`WESEN`, Punkte in Klammern): die Junge (1, leicht und flink), die
Eringerin (1), die Schwere (3, träge, aber auszukontern), die Schlaue (2, weicht dem
ersten Stoss seitlich aus), die Zwillinge (2, greifen gemeinsam an), die Sture (2,
steht am Rand und wartet) und in jedem fünften Kampf die Königin (5, drei Angriffe
nacheinander, dann ist sie müde und leicht). Punkte: Wert × 2 beim Konter × die
wievielte innert 1,4 Sekunden. Die ersten zehn Kämpfe sind immer gleich
aufgestellt, danach entscheidet die Saat (`aufstellung`), für alle gleich.

**Gegenden** wechseln alle fünf Kämpfe: Alpwiese, Regen (Schlamm, man rutscht
weiter), Arena, Moorhügel (Stücke der Kante reissen zwei Sekunden vorher ein und
brechen dann ab), Abend (drei Laternenpfähle: Wer hineinrennt, ist benommen),
Schnee (am glattesten), dann von vorn mit mehr Wucht. Dauert ein Kampf länger als
zehn Sekunden, wird der Ring enger; zum nächsten ist er wieder ganz. Darum lohnt es
sich nicht, nur in der Mitte zu stehen.

**Steuerung**: Ein Stoss löst schon nach 15 Bildpunkten Weg aus, nicht erst beim
Loslassen. Ein langer Wisch ist ein Stoss; eine neue Richtung oder eine kurze Ruhe
macht den nächsten scharf. Kommt er zu früh, gilt er gleich nach der Sperre
(`wunsch`). Am Computer zieht man mit der Maus oder nimmt Pfeile und WASD, zwei
zugleich gehen schräg: Innert fünf Schritten lenkt ein zweiter Zug den ersten noch
um. Die Richtung ist auf 1024 Teile gerundet und meint, was man auf dem Bildschirm
sieht (die schräge Sicht ist eingerechnet).

**Bild**: ohne Bilddateien. Eine Kuh ist eine kleine Puppe aus Ellipsoiden
(`maleKuh`), die je Bild gedreht, geneigt und auf die Fläche geworfen wird; darum
stimmt sie aus jeder Richtung, auch kopfüber im Heu. Gegend, Ring und Leute sind je
Gegend einmal vorgemalt (`welt`), die nächste einen Kampf früher (`vorausBauen`).
Die Leute werden Punkt für Punkt kopiert, nie skaliert: So kosten sie kaum Malzeit.

**Klänge** (`ringkuh.*`, 22 Plätze): 16 erzeugte (Stösse, Hufe, Muhen, Glocken je
Kuh), dazu Staunen, Jubel und Raunen aus vorhandenen Aufnahmen und Regen, Grillen
und Wind, je nach Gegend. Das Raunen folgt dem, was im Ring geschieht.

**Aufzeichnung** (`z1`): jeder Stoss mit Schritt und Richtung.

**Prüfung** (Block 4g127): Lernkurve und blinde Muster, dann jede Regel einzeln in
gestellten Lagen: Sperre und Rutschweg, Konter, eingestemmte Hufe, Reihe, Königin,
Schlaue, Zwillinge, Sture, Gewicht, bröckelnde Kante, Laternenpfahl, enger Ring,
Aufstellung. Im Browser auf vier Bildschirmen: der ganze Ring im Bild, ein langer
Wisch gleich ein Stoss, acht Richtungen, Tasten und alle sechs Gegenden.

### Kantönligeist (Dezember 2026)

**Kantönligeist** (`kantoenligeist.js`, `cantonClaim`): eine Papierkarte der
Schweiz, und du bist der Geist von Bern. **Der Finger zieht die Richtung, der
Geist läuft von selbst.** Im eigenen Land ist er sicher. Draussen zieht er ein
Band hinter sich her; kommt er damit heim, klappt alles Umschlossene rot um.
Kreuzt vorher jemand das Band, ist die Runde aus. Umgekehrt gilt es auch: Wer
ein fremdes Band durchfährt, ist den Rivalen los, und dessen Land wird frei.

**Keine Felder, keine Ecken.** Gerechnet wird mit freien Richtungen (64 Stufen,
Wendekreis 0,7 Einheiten, 1 Einheit = 10 km). Wem was gehört, steht in einem
feinen Raster von 1,25 km (`B` × `H`); gemalt werden daraus runde Umrisse
(`umriss`), damit man die Zellen nie sieht. Die 26 Kantone stehen als Umrisse im
Kern (`KANTONE`); wer die Karte ändert, prüft mit dem Block 4g128, ob die Orte
noch im richtigen Kanton liegen.

**Punkte:** 1 je Tausendstel der Schweiz, 20 je (fast) ganzen Kanton, 15 je
hinausgeworfenen Geist, 250 für drei Fünftel des Landes; danach beginnt die
Karte neu, mit wacheren Gegnern. Was du schon einmal hattest, zählt noch ein
Viertel – sonst lohnt es sich, dasselbe Land im Kreis zu holen und zu verlieren.

**Die anderen** (`ARTEN`: Bauer, Jäger, Nimmersatt, Flinker) schlafen am Anfang
und wachen gestaffelt auf. Ab 17 s kommt alle 19 s einer dazu, angekündigt durch
seinen pochenden Kanton und ein fernes Alphorn. Wer dich jagt, trägt ein rotes
Ausrufezeichen und zeigt sich am Bildrand, bevor er im Bild ist. Ein ganz kurzes
Band (`NACHSICHT`, rund 2 Einheiten) kann noch niemand kreuzen. Je länger es
wird, desto mehr Geister kommen; wer daheim hockt, wird nach einer Weile
eingekreist (`einkreisen`). Alle 15 s liegt etwas auf der Karte: Beim **Fondue**
bleiben die anderen kleben, der **Föhn** macht dich schneller.

Simuliert mit Händen, die spät sehen und zittern (`kern.pilot`), 60 Läufe je
Zeile, Median:

| Güte | Runde | Punkte |
| --- | --- | --- |
| Neuling | 41 s | 334 |
| geübt | 74 s | 553 |
| Könner | 99 s | 763 |
| fehlerlose Hand | 103 s | 776 (bestes Zehntel ab 1326) |

Nichts tun trägt 0 Punkte. Kleine Kreise, Vierecke und Pendeln halten rund
100 s, bringen aber höchstens gut die Hälfte des Neulings. Ein grosser Kreis,
blind immer weiter gefahren (Radius 45 km), kommt auf knapp neun Zehntel – das ist
allerdings schon eine Schlaufe um neues Land, also das Spiel selbst.

### Lasso (Dezember 2026)

**Lasso** (`lasso.js`, `lassoLoop`) ist ein Spiel mit einem einzigen
Handgriff: Mit dem Finger zieht man ein Seil um die Tiere auf der Weide.
Kreuzt es sich selbst, oder lässt man nahe am Anfang los, zieht sich die
Schlinge zu. **Punkte** gibt der Wert aller Tiere mal ihre Zahl: Schaf und
Kalb 1, Kuh 2, Pferd 3, das goldene Pferd 10. Ein Schaf allein ist 1 Punkt,
fünf auf einmal sind 25 – der Reiz ist immer das eine Tier dort drüben, das
man noch mitnehmen möchte.

Verloren wird nur gegen die **Stiere**. Schliesst sich die Schlinge um einen
einzigen, ist es sofort aus: Er reisst den Reiter aus dem Sattel und zieht
ihn am Seil aus dem Bild. Eine zweite Chance gibt es nicht, auch nicht beim
Loslassen – was sich nahe am Anfang schliesst (1,1 Einheiten, sonst 0,5 am
Seil), schliesst sich um alle. Wer weiter offen loslässt, lässt das Seil
fallen und fängt niemanden.

Es werden immer mehr, ohne Deckel (`stiereSoll`: der erste nach 9 s, vier
nach einer Minute, sieben nach anderthalb, elf nach zwei), und jeder
**sprintet** immer öfter los (`sprintPause`: alle 8 s nach 20 s, alle 3 s
nach zwei Minuten). Vorher scharrt er, senkt den Kopf und schaut schon
dorthin, wo es hingeht (`ansage`: 0,6 s, später 0,4 s); dann rennt er kurz
und gerade, irgendwohin, je später, desto eher mitten in die Schlinge, die
gerade entsteht (15 bis 65 %). Ab der 25. Sekunde schlägt er manchmal gleich
noch einen Haken. Das Seil hält dabei – ob man es noch schliesst, entscheidet
man selbst.

Eine Uhr gibt es nicht, und dunkel wird es nie. Damit niemand nur zuschaut
oder ewig auf den sicheren Fang wartet, nimmt der nächste Stier den Reiter
aufs Korn, wenn eine Weile nichts gefangen wurde (`geduld`: gut 8 s, nach
zwei Minuten 5): Er trabt vor ihn hin, scharrt, eine Trommel geht mit, und
dann rennt er ihn um. Jeder Fang davor vertreibt ihn.

Ein Tier zählt noch, wenn seine Mitte 0,3 Einheiten neben dem Seil liegt; ein
Stier, sobald seine Mitte drin ist. Das Seil ist 21 Einheiten lang – wird es
länger, rutscht sein Anfang nach. Wer langsam zieht, dem laufen die Tiere
davon: Nach einer Viertelminute erschrecken sie vor dem Finger, je später,
desto weiter weg, und immer geradeaus von ihm fort.

Dazu kommen, der Reihe nach: ein Staubwall, der alle 21 s die Gegend
wechselt, ein Hund, der ein paar Sekunden lang eine Herde eng beisammenhält
(25 s), das goldene Pferd (33 s) und die Stampede: Erst grollt und staubt es
am Rand, dann rennen gut zehn Tiere durchs Bild, ein Stier oder zwei
mittendrin (47 s). Die Gegenden: Prärie, Canyon (Felsen, um die alle
herumgehen), Furt (im Wasser ist alles langsam), Gewitter (Blitze jagen die
Herden auseinander), ein Lager am Morgen (in der Mitte das Feuer), dann von
vorn.

Der Kern steht zwischen `KERN-ANFANG` und `KERN-ENDE`: Er bekommt alle 33 ms
den Finger in Sechzehnteln einer Einheit, glättet daraus das Seil
(quadratische Bögen über die Halbpunkte) und prüft damit Kreuzung und
Inhalt – es ist dieselbe Linie, die man sieht. Alles im Bild ist von Hand
gemalt: Jede Haltung eines Tiers entsteht einmal (`MAL`, `figur`), mit Licht
von oben und Umriss, und wird dann nur aufgelegt; ihr Schattenriss ist
zugleich der Schatten. Die Gegenden malt `landMalen` in kleinen Stücken
voraus, damit der Wechsel nicht stockt.

Aufgezeichnet wird in Fassung `h2`; die Bestenlisten aus `h1`, als die Sonne noch die
Uhr war, zählen nach den alten Regeln, der Admin leert sie beim Veröffentlichen.

Gemessen mit nachgebildeten Spielern (80 Runden je Güte, im Median): Neuling
38 s und 504 Punkte, geübt 51 s und 1416, Könner 79 s und 2454, fehlerlos
185 s und 3988. Umgerannt wird fast nur, wer zögert (Neulinge in jeder
siebten Runde); alle anderen enden am Stier in der Schlinge, die besten meist
an einem Sprint. Ohne Eingabe ist es nach 15 s aus. Wer nur winzige, sichere
Schlingen zieht, hält zwar gut zweieinhalb Minuten durch, holt darin aber
weniger als ein Neuling in 38 s; blindes Kreisen oder Kritzeln bringt
höchstens die Hälfte davon.

### Planetensuppe (Dezember 2026)

**Planetensuppe** (`planetensuppe.js`, `planetSoup`) ist ein Teller voll
Weltraum mit der Sonne in der Mitte. Auf der Umlaufbahn wartet immer ein
Himmelskörper: Ziehen führt ihn rundherum (der Finger zeigt von der Sonne aus,
wo er steht), loslassen lässt ihn zur Sonne fallen. Zwei gleiche verschmelzen
zum nächstgrösseren: Asteroid, Mond, Mars, Venus, Erde, Neptun, Saturn,
Jupiter. Zwei Jupiter geben eine Supernova, die ringsum alles wegräumt. Wer mit
der Mitte gut zwei Sekunden über den Rand ragt, treibt davon, und die Runde ist
aus. Am Computer führt die Maus, ein Klick wirft; Pfeile drehen, die Leertaste
wirft.

- **Punkte:** 1, 3, 6, 10 … nach der Stufe, die entsteht. Trifft der Wurf gleich
  seinesgleichen, zählt es doppelt, und jede Verschmelzung, die daraus folgt,
  einmal mehr. Eis gibt 5, das Miniloch je Nachbar Stufe + 1, die Supernova 150.
- **Kurze Runden:** Am Anfang liegen schon sieben Körper um die Sonne. Wer
  zögert, dem fällt der Wartende von selbst; die Frist (ein Bogen um ihn herum)
  schrumpft von gut 4 auf gut 1 Sekunde. Ab der 45. Sekunde bläht sich die
  Sonne zum Roten Riesen auf, und mit der Zeit kommen grössere Brocken.
- **Abwechslung** alle 17 bis 10 Sekunden, angekündigt: Ein Löffel rührt um
  (Pfeile zeigen seinen Weg), ein Strudel dreht alles, die Sonne kocht über, oder
  es kommt ein Miniloch zum Werfen, das bis zu vier Nachbarn schluckt.
  Eisbrocken verschmelzen nie, sie zerspringen, wenn nebenan etwas verschmilzt.
  Solange gerührt wird, steht die Uhr für alle, die über den Rand ragen.
- **Der Haufen** rechnet als Kreise, die sich auseinanderschieben: je Schritt
  zweimal fallen, dann neunmal in fester Reihenfolge die Überlappungen lösen;
  die Geschwindigkeit ist der Weg, der übrig bleibt. So schaukelt sich nichts auf.
  Was eine Weile kaum vorankommt, liegt still, bis es jemand anstösst oder
  darunter etwas verschwindet (`wecke`). Die Reibung ist wichtig für den Reiz:
  Ohne sie fliesst alles gleichmässig auseinander, und es ist egal, wohin man
  wirft.
- **Aufzeichnung:** Züge WURF und FALL, p ist der Winkel (4096 Stufen). Auch der
  Fall nach Ablauf der Frist ist eine Handlung, damit sein Winkel mitkommt; der
  Kern lässt ihn nur dann selbst fallen, wenn niemand etwas meldet. Das Zielen
  steht nicht in der Aufzeichnung: Beim Zuschauen gleitet der Wartende zum
  nächsten bekannten Wurf.
- **Lernkurve** (Median des Piloten): Neuling 79 s und 350 Punkte, geübt 89 s und
  600, Könner 125 s und 1000. Blind werfen trägt höchstens 200 Punkte weit.
- **Bild:** Jeder Himmelskörper ist eine einmal gemalte Kugel (`OBERFLAECHE`),
  darüber liegt ein Schatten, der sich nach der Sonne dreht (`SCHATTEN`). Wer
  gemalte Bilder einsetzen will, tauscht die Einträge in `KUGEL`.

### Blätter im Strom: Raten kostet (Dezember 2026)

**Blätter im Strom** (`blaetter.js`, `leafFlow`) zählte bis Dezember 2026
nur die richtigen Wische; ein falscher kostete nichts, und die nächste Welle
kam sofort. Vor dem Wochencup (KW 51) zeigte eine Prüfung, dass sich das
ausnutzen liess: Jede Richtung ist in einem Viertel der Wellen die richtige,
also traf blindes Wischen in eine Richtung jede vierte Welle. Gemessen im
Spiel: blind 5-mal je Sekunde gewischt 53 Punkte, 8-mal 83, eine gedrückt
gehaltene Pfeiltaste (die Tastenwiederholung des Betriebssystems, 11- bis
30-mal je Sekunde) 127 bis 322 – ohne hinzuschauen. Der beste ehrliche Lauf
in der Hall of Fame stand bei 56.

Seitdem:

    richtiger Wisch      +1
    falscher Wisch       −2, nie unter null (auch nicht während der Runde)
    verpasste Welle      kein Abzug – sie hat schon 3,8 s gekostet
    gehaltene Taste      zählt einmal (event.repeat wischt nicht)

Mit −2 bringt blindes Raten im Schnitt −1,25 je Wisch; wer blind spammt,
bleibt bei null. Auch halbes Raten lohnt sich nicht mehr: Wer bei Grün die
Spitze liest und bei Orange unter den drei übrigen Richtungen rät, verliert
bei jedem orangen Wisch im Schnitt einen Punkt. Raten lohnt sich erst ab
zwei Dritteln Trefferchance. Eine Sperre nach einem Fehler gibt es
bewusst nicht – nach jedem Wisch kommt weiterhin sofort die nächste Welle.

Im Spiel blitzt «+1» grün oder «−2» rot auf, ein graues Kreuz bei einer
verpassten Welle; das Startbild nennt die Wertung («richtig +1 · falsch
−2»), die Tafel die Punkte und darunter «N richtig · N falsch», dazu
«N verpasst», falls es welche gab. Die Einheit in den Ranglisten heisst
«Punkte» statt «Blätter».

Die Aufzeichnung hat seitdem die Fassung `t2` (`ANSEHBAR_ZUEGE`): `p` ist
der Punktestand mit Abzug, nicht mehr die Zahl der richtigen Wische. Läufe
aus `t1` laufen nicht mehr als Gegner mit und lassen sich nicht mehr
anschauen; ihre Punkte bleiben in der Hall of Fame stehen. Prüfung: der
Block «Blätter im Strom» in `scripts/check-spiele.mjs` (Wertung Wisch für
Wisch, gehaltene Taste, Tafel, Anschauen mit denselben Punkten).

### Blätter im Strom: die Regel in Worten (Dezember 2026)

Das Startbild zeigte zwei Wasserstücke ohne ein Wort, dazu «Wisch dorthin, wo
die Blätter hinwollen.» – und beide Beispiele wollten nach rechts. Spieler
meldeten, die Regel sei nicht klar. Seitdem steht da:

    Die Farbe sagt dir, wohin du wischst:
    [oranges Blatt treibt nach rechts, Spitze oben]   Orange – wohin es schwimmt
    [grünes Blatt liegt still, Spitze links]          Grün – wohin die Spitze zeigt

Unten in jedem Wasserstück ein Pfeil: so wird dort gewischt (→ beim orangen,
← beim grünen). Das grüne Beispiel zeigt nach links, damit nicht beide
Antworten «rechts» sind. Hochkant steht die Regel unter dem Bild, quer auf dem
Handy daneben – sonst rutschte «Starten» aus dem Bild. Prüfung: Abschnitt 20i
in `scripts/pruefen.mjs` und das Startbild im Block «Blätter im Strom» in
`scripts/check-spiele.mjs`.

### Die Klänge

Bis Oktober 2026 klangen die Spiele wie die Kinder-App (`kids.js`,
`playJingle`). Jetzt hat jedes Spiel eigene Klänge, ausgewählt auf einer
Klangauswahl mit 442 Vorschlägen für 109 Plätze. Gespielt werden sie von
`klang.js` (`window.ArcadeKlang`):

    ArcadeKlang.ton("punkt")                 einheitlich für alle Spiele
    ArcadeKlang.ton("ball.kick", { laut })   der eigene Klang eines Spiels
    ArcadeKlang.kulisse("huegel.wind")       eine Schleife: setze(0…1), laut(0…1), stop()

**Für alle Spiele gleich** sind Punkt, Perfekt, Meilenstein, Fehler, die
Tafel nach der Runde, der eigene Rekord (ein eigener, festlicher Klang, wenn
der Bestwert fällt), Gegner überholt, der Countdown im Multiplayer, Knöpfe
und Fenster. Tafel/Rekord und Stille kommen aus der Bühne (`game-shell.js`),
Überholen aus `geist.js`, der Countdown aus `live-spiel.js`; den Rest ruft
das Spiel selbst.

**Weniger ist mehr.** Ein Klang kommt zu dem, was man tut (Block landet,
Liane gepackt), zu einem perfekten Zug – und dann nur zum ersten in Folge –
oder wenn etwas geschafft ist: die Scheibe, das Schiff, der Raum,
«On Fire», ein Ring. Nie nur, weil eine Zahl erreicht ist (alle 10 Blöcke,
alle 100 m) oder eine Runde beginnt. Eine «Serie», die mit jedem Perfekt
einen Ton höher stieg, und einen Ton zum Rundenstart gab es kurz; sie waren
zu viel.

**Je Spiel** gibt es eigene Klänge (Kick, Tor, Platsch, Schnitt, Echo-Ruf …)
und leise **Kulissen**, die mit dem Spiel gehen: der Motor mit dem Tempo, der
Wind mit der Schicht, der Brenner nur solange gedrückt, der Fahrtwind des
Turmspringers im Fall, der Herzschlag des Ninjas mit der Weltzeit, das Meer
des Freitauchers mit der Tiefe und sein Herz, sobald die Luft knapp wird.
Ein sauberes Eintauchen klingt nach einem leisen Plopp, ein Klatscher nach
Platsch. Der Schwarm hat seinen Fahrtwind, ein Flattern, wenn Vögel
am Fels hängen bleiben, ein kurzes Rauschen beim Ballen, eine Perle für
jedes perfekte Tor, ein Zwitschern für jeden Trupp, den Schrei des Falken
(im Browser erzeugt: `schrei`) und einen dumpfen Schlag, wenn die Mitte am
Fels zerschellt. Eine Kulisse startet mit der
Runde und endet mit ihr; die Tafel hält alle an (`stille()`).

**Woher:** 47 kurze Aufnahmen aus freien Sammlungen (Kenney, OpenGameArt –
alle CC0) liegen als MP3 unter `klang/` und werden je Spiel vorgeladen; der
Rest entsteht im Browser (Glocken, 8-Bit-Töne, Wind, Schnee, Motoren). Alles
ist auf dieselbe Lautheit gebracht (Einmal-Klänge −20 dB, Kulissen −27 dB,
gemessen) und läuft über einen leisen Hauptregler mit Begrenzer: Die Klänge
sollen begleiten, nicht übertönen. Der Ton-Schalter oben rechts (`kids.js`)
gilt auch hier – beide spielen über denselben AudioContext. `npm run pruefen`
hält fest, dass jedes Spiel alle seine Plätze benutzt und keinen alten
Kinder-App-Klang mehr.

### Das Aussehen: dunkel, überall

Alle Seiten – Startseite, Turnier, Spiele, Multiplayer, Adminbereich – stehen
auf demselben dunklen Grund. Die Farben stehen einmal oben in `styles.css`
(`:root`): `--ar-grund` (#0d0c11), die Flächen `--ar-flaeche` und
`--ar-flaeche-hoch`, das Glas über Bildern (`--ar-glas`, mit Unschärfe), die
Schrift `--ar-text` und `--ar-leise`, dazu Koralle, Gold und Grün für das,
was hervorsticht. Knöpfe über einem Spiel oder einem Bild sind aus dunklem
Glas, damit sie auf jedem Hintergrund lesbar bleiben.

**Das Logo** sind die zwei Winkel von alae.app als 8-Bit-Figur – dieselben
Blöcke wie im App-Icon – mit «arcade» daneben (`mini-games.js`, `marke`). Es
steht oben auf jeder Seite mit eigenem Kopf und führt zur Startseite.

**Ein geteilter Link** (WhatsApp, Signal, iMessage) zeigt eine Vorschau: den
Titel der Seite («Multiplayer · arcade»), einen kurzen Satz und das Logo
(`icons/vorschau.jpg`, 1200 × 630, Logo in der Mitte, damit es auch
quadratisch beschnitten ganz bleibt). Die Angaben stehen im Kopf jeder Seite
(`scripts/seiten-bauen.mjs`, `kopf`, `og:`); das Bild braucht eine volle
Adresse und zeigt deshalb immer auf `games.alae.app`. Der Satz bleibt kurz:
bei den Spielen ihr Text ohne den Namen davor, bis zum ersten
Gedankenstrich (`kurzText`). «Teilen» im Multiplayer schickt nur seinen
Namen mit – was es ist, sagt die Vorschau.

### Die Startseite: arcade

**Seit Dezember 2026 steht dort der Wochencup** (siehe «Der Wochencup»
weiter unten): oben «Wochencup» mit der Woche, wie lange noch und die
Wertung, darunter die Spiele der Woche. Die Hall of Fame ist der Pokal oben
rechts, alle Spiele sind unten klein «Alle … Spiele»: Ein Tipp darauf öffnet
das Regal (siehe unten) gleich über dem Wochencup, ohne die Seite zu wechseln
– wer es schliesst, ist wieder auf der Startseite. Läuft gerade keine
Woche (ausgesetzt, nicht angelegt), steht die Startseite mit allen Spielen
da, so wie unten beschrieben – und die gibt es auch sonst immer unter
`/?alle` (`mini-games.js`, `alleGewaehlt`; mit `?alle=regal` steht gleich
das Regal offen – dorthin führt «Alle … Spiele» in einem neuen Tab). Vorne
in ihrer Zeile steht dann der Wochencup, der Weg zurück. Wer aus einem Spiel kommt, das er unter «Alle Spiele» gewählt hat,
landet wieder dort (die Sitzung merkt es sich, `arcade.ansicht`).

Die Startseite mit allen Spielen: dunkel und ein Bildschirm ohne Scrollen –
fürs Handy gemacht, hoch wie quer (`mini-games.js`, `baueUebersicht`; die
Bühne selbst, `arcadeBuehne`, steht genauso auf der Turnierseite):

- **Das Bild:** das Spiel mitten in einer Runde, in einem Fenster in seiner
  eigenen Form – hochkant 9:16, quer 16:9 –, so gross, wie es geht, ohne
  Rand darin. Es steht das Bild (quer oder hoch), dessen Form dem Fenster
  näher ist, und es füllt es (`filmFuer`). Braucht quer die Leiste daneben
  Platz (Tablet), wird das Fenster schmaler und niedriger und bleibt 16:9 –
  sonst fiele links und rechts ein Stück Bild weg, samt der Zahl oben links. Ein Tipp aufs Bild startet das
  Spiel; ein Wisch nach links zeigt das nächste Spiel, nach rechts das vorige
  (am Computer auch die Pfeiltasten) – ohne das Spiel zu starten.
- **Die Leiste:** hochkant unter dem Bild, quer daneben – der Name des
  Spiels, der Knopf zur Rangliste mit dem Namen des Ersten und der runde
  Play-Knopf. Die Rangliste öffnet sich im Fenster: alle Plätze, mit Krone,
  Medaillen, «Du» und dem ▶ zum Anschauen.
- **Unten alle Spiele in einer Zeile,** nach Tier geordnet (Favoriten
  zuerst), als kleine Kacheln mit Bild und Namen; vorne die laufenden
  Turniere. Ein Tipp holt das Spiel nach oben – die Kachel fliegt hinauf.
  Links davor steht fest das **Regal** («Alle 57», siehe unten).
- **Von selbst:** Solange niemand wählt, kommt alle neun Sekunden der nächste
  Favorit (ein Strich unter der Kachel zeigt die Zeit). Wer aus einem Spiel
  zurückkommt, sieht dieses Spiel.
- **Oben rechts:** der Pokal (die Gesamtwertung über alle Spiele, im
  Fenster, siehe unten), wo es geht «Als App installieren», der Name (ein
  Tipp ändert ihn) und das Vollbild. Links das Logo: die Pixel-Winkel und
  «arcade».

**Das Regal** (seit November 2026, `mini-games.js`, `regalBlatt`; auf der
Bühne `arcadeBuehne` mit `regal: true` – nur auf der Startseite, ein Turnier
hat seine paar Spiele in der Zeile). Bei bald fünfzig Spielen findet man in einer einzigen Zeile nichts
mehr. Darum steht links vor der Zeile ein Knopf «Alle» mit der Zahl der
Spiele, darüber ein kleiner Griff: Ein Tipp auf den Knopf oder ein Wisch über
die Zeile nach oben zieht ein Blatt von unten hoch, fast so hoch wie der
Bildschirm (ein `<dialog>`: Escape, ein Tipp daneben, × oder am Griff nach
unten ziehen schliesst es). Darin:

- **Alle Spiele als Raster** – mit grossen Bildern, denn auf dem Bild soll man
  sehen, was man im Spiel tut, auch wenn man es nicht kennt. Auf dem Handy
  hochkant stehen deshalb zwei nebeneinander, nicht drei oder vier; breiter
  mehr, je mindestens 190 bis 210 px (`--ar-regal-min`). Unter jedem Bild der
  Name und der Allzeit-Rekord: Krone, wer ihn hält, die Zahl – oder «Rekord
  frei». Auf dem Bild oben rechts der eigene Platz («Du 2.», die ersten drei
  golden, silbern, bronzen), oben links «Neu». Das Spiel, das gerade auf der
  Bühne steht, hat einen Rahmen in seiner Farbe.
- **Filter mit einem Tipp**, jeder mit der Zahl seiner Spiele, alle zu sehen
  (auf dem Handy in zwei Zeilen):
  - *Alle* – in der Reihenfolge der Zeile.
  - *Neu* – seit höchstens zwei Wochen dabei (`NEU_TAGE`), das neueste
    zuerst. Wann ein Spiel dazukam, steht in `SEIT` in mini-games.js;
    `npm run pruefen` besteht darauf, dass jedes Spiel dort einen Tag hat.
  - *Nie gespielt* – wo noch keine Runde unter dem eigenen Namen in der
    Rangliste steht.
  - *Hier bin ich vorne* – wo man den Rekord hält (auch geteilt).
  - *Knapp dran* – wo man höchstens 15 % hinter dem Platz davor liegt
    (`KNAPP_ANTEIL`, mindestens aber einen Punkt), das knappste zuerst; unter
    dem Rekord steht, was fehlt: «Noch 4 Blöcke bis Platz 1».
  Welcher Filter gilt, merkt sich die Sitzung (`arcade.regal`): Wer aus einem
  Spiel zurückkommt, findet ihn wieder. Ohne Namen sagen die eigenen Filter,
  wozu es einen braucht.
- **Ein Tipp auf ein Spiel** schliesst das Regal, und sein Bild fliegt auf die
  Bühne – gestartet wird es dort, mit Play oder einem Tipp aufs grosse Bild.

**Über dem Wochencup** (`startRegal`, seit Dezember 2026) ist es dasselbe
Regal, geöffnet von «Alle … Spiele» ganz unten. Schliessen führt zurück auf
den Wochencup, nicht auf die Seite mit allen Spielen. Ein Spiel der Woche
fliegt auf die Bühne des Wochencups (dort zählt die Runde für die Woche),
jedes andere startet mit dem Tipp gleich – und wer daraus zurückkommt, landet
wieder auf dem Wochencup. Die Ranglisten liest es wie der Pokal, meist aus
dem Zwischenspeicher.

Die Zahlen kommen aus denselben Listen wie die Rangliste der Bühne: Das Regal
fragt nichts zusätzlich, es zeichnet sich neu, wenn sie kommen.

**Die Gesamtwertung** (`mini-games.js`, `gesamtwertung`, `gesamtTafel`). Der
Platz im Schnitt allein ist nicht fair: Platz 2 von zwei zählte wie Platz 2
von zwanzig, und wer ein einziges Spiel gespielt hat, stand vor jemandem mit
vierzehn. Die Zahl der Siege auch nicht: Wer mehr spielt, sammelt mehr.
Deshalb zählen **Duelle**: Jedes Spiel ist eine Reihe davon – wer in der
Rangliste hinter dir steht, hat gegen dich verloren, wer vor dir steht,
gewonnen, wer gleich viel hat, teilt es. Die **Wertung** ist der Anteil
gewonnener Duelle (0–100); ein grosses Feld zählt so mehr als ein kleines, und
wer allein in einem Spiel steht, hat dort keines. Dazu kommen sechs Duelle,
die als geteilt zählen (`AUSGLEICH`): Wer erst wenige hat, steht nahe der
Mitte, auch wenn er alle gewonnen hat. Mehr Spiele heben niemanden, der nicht
besser spielt – ein Anteil bleibt ein Anteil. Siege und Podest stehen als
Anteil an den eigenen Spielen da.

Gezählt werden genau die Spiele, die auf der Startseite stehen (was der
Adminbereich angehakt hat) – die Tiers kennt nur der Admin, sie spielen hier
keine Rolle. Im Fenster stehen das Podest wie im Turnier und die Tabelle:
Wertung, Spiele, Ø Platz, Siege, Podest, jede Spalte mit einem Tipp
sortierbar. Wonach sortiert ist, merkt sich das Gerät (`mini.gesamt`). «So
wird gerechnet» klappt die Erklärung auf.

**Ein Tipp auf einen Namen** (in der Tabelle oder auf dem Podest) zeigt im
selben Fenster seine Karte (`spielerKarte`): Platz und Wertung, wie viele
Spiele von allen, Platz im Schnitt, wie oft vorne und auf dem Podest; seine
besten Spiele (nach den gewonnenen Duellen, mit Ausgleich – Platz 2 von 6 vor
Platz 1 von 2); was er am meisten spielt, als Balken **ohne Zahl** (wie oft
jemand spielt, geht niemanden etwas an); alle seine Spiele nach dem Platz und
die, die er noch nie gespielt hat. Jedes Spiel darin führt zum Spiel.

**Die Bilder** sind echte Runden: `npm run bilder` (scripts/filme-aufnehmen.mjs
--standbild) lässt jedes Spiel von einem Autopiloten spielen
(`scripts/vorfuehrung/<seite>.mjs`, ohne Leiste, ohne Gegner, ohne Datenbank)
und macht im richtigen Moment ein Bild mit doppelter Pixeldichte – wann, sagt
die Vorführung (`bild`, `bildWenn`: im Turmbau nach fünf, sechs Blöcken, im
Brückenbauer, während der Balken über die Schlucht wächst):
`bilder/<seite>-quer.webp` (2560×1440), `-hoch.webp` (1080×1920) und
`-klein.webp` (480×270, für die Zeile). Wer ein Spiel sichtbar ändert, nimmt
sein Bild neu auf (`npm run bilder -- turmbau`) und zählt die Fassung hoch – sie
hängt an den Adressen der Bilder.

**Die Filme** (bis Oktober 2026 oben auf der Startseite) sind ausgeschaltet:
Mit `FILME = true` in mini-games.js laufen sie wieder, aus `filme/`.
`npm run filme` nimmt sie neu auf – mit ffmpeg zwei Schleifen je Spiel,
`filme/<seite>-quer.mp4` (1280×720) und `-hoch.mp4` (540×960). Der Service
Worker lässt Filme durch: Safari spielt ein Video nur mit Range-Anfragen, und
die beantwortet nur der Server.

### Die Turnierseite

Sie sieht aus wie die Startseite (`turnier.js`, `turnierSeite`, mit
`arcadeBuehne` aus mini-games.js): oben das Bild des gewählten Spiels,
darunter Rangliste und Play, unten nur die Spiele des Turniers. Ein Tipp aufs
Bild oder auf Play spielt im Turnier. Anders ist nur der Kopf – mit so wenig
Text wie möglich:

- **Links der Name des Turniers** und darunter eine Zeile, wie lange es
  läuft und was gilt: «läuft ohne Zeitlimite · seit Mo 12.10., 23:30 ·
  3 Versuche je Spiel». Davor, nur bei einem öffentlichen Turnier, das Logo
  als Weg zur Startseite (schmal nur die Figur). Eines nur mit Link bleibt
  ohne – ein Raum für sich –, ebenso jedes in seiner eigenen App.
- **Die Gesamtwertung** über alle Spiele, golden und gross – im Turnier zählt
  sie mehr als jede einzelne Liste: der Pokal und die ersten drei, daneben
  der eigene Platz, wer weiter hinten steht («Du 5.»). Schmal steht sie unter
  dem Namen, breit (und auf dem Handy quer) daneben. Ein Tipp öffnet sie im
  Fenster, mit bis zu vier Reitern oben (`turnier.js`, `gesamtZeigen`; sind
  es vier, heisst der erste kurz «Wertung», damit sie auf ein schmales Handy
  passen): «Gesamtwertung» zeigt die Beschreibung des Turniers, ein Podest – Platz 1
  in der Mitte und am höchsten, mit Krone, links der Zweite, rechts der
  Dritte – und darunter alle weiteren Ränge, je nur Name und Schnitt
  (`gesamtAnsicht`). Ein Tipp auf einen Rang klappt auf, woraus sich sein
  Schnitt zusammensetzt: der Platz in jedem Spiel, die Rechnung
  («Ø Platz 2,33: (2 + 3 + 2) ÷ 3») und wie gezählt wird. Ein Tipp auf ein
  Spiel darin (der Pfeil hinter dem Namen) wechselt zu «Spiele» und zeigt
  dessen Rangliste gleich unter den Reitern, kurz golden umrandet
  (`zeigeSpiel`). «Spiele» zeigt jedes Spiel mit seiner ganzen Rangliste,
  mit dem ▶ zum Anschauen, dazu die Multiplayer, die schon gezählt haben
  (`spieleAnsicht`). «Vergleich» (ab zwei Spielern) stellt zwei Spieler
  nebeneinander (`vergleichAnsicht`): oben je der Name zum Wählen, die
  Wertung und dazwischen, in wie vielen Spielen jeder vor dem anderen liegt
  («2 : 2»), darunter ein Satz («Leo liegt 95 Punkte vor Sam.»). Je Spiel
  stehen gross die Wochenpunkte (0–100; in einem Turnier nach Plätzen der
  Platz), klein darunter die Punkte im Spiel selbst («5540 Punkte», «84
  Blöcke»), dazu ein Balken je Seite (Anteil am Besten, links blau, rechts
  orange) – wer vorne liegt, in Gold; das Bonusspiel ist markiert.
  Vorgeschlagen ist man selbst gegen den, der direkt vor einem liegt (als
  Erster: gegen den Zweiten), ohne eigenen Namen der Erste gegen den
  Zweiten. Wählt man auf einer Seite, wer schon auf der anderen steht,
  tauschen die beiden. Die Wahl bleibt beim Wechsel der Woche stehen; wer
  in einer Woche fehlt, für den steht dort der Vorschlag. «Rekorde» zeigt
  die letzten fünf Rekorde, der neuste zuerst (`rekordeAnsicht`): wer in
  welchem Spiel allein auf Platz 1 gesprungen ist, mit wie viel und wann
  («Turmbau · vor 5 Min.»). Die Krone trägt, wessen Rekord noch steht; ein
  überbotener steht leiser da. Ein Tipp auf eine Zeile führt zu «Spiele»
  bei diesem Spiel. Geschrieben wird ein Rekord nach der Runde, sobald der
  Server sie hat und die frische Liste sagt, dass sie allein nach vorne
  führte – Gleichstand an der Spitze zählt nicht (`meldeRekord`,
  `miniTurniere/<id>/rekorde`, firestore.rules `istRekord`). Gelesen wird
  erst, wenn jemand den Reiter öffnet (fünf Dokumente), danach nur, wenn
  sich die Liste ändert. Eine Runde, die ohne Netz gespielt wurde und erst
  später hinausgeht, bringt keinen. Rekorde gibt es seit Dezember 2026 –
  frühere stehen nirgends. Verdeckt steht unter den Reitern nur, wie viele
  dabei sind – und es gibt sie nicht.
  Daneben, in den Einzelheiten je Zeile und unter «Spiele» oben in jeder
  Karte, steht ein kleiner **Play-Knopf** – rund und weiss, das Dreieck in
  der Farbe des Spiels, wie das grosse Play der Bühne und anders als der
  graue ▶ der Ranglisten. Er führt dorthin, wohin Play auf der Bühne führt
  (`wegFuer`: ins Spiel im Turnier); wo es dort ein Schloss gibt
  (Bonusspiel noch zu, alle Versuche gespielt, vorne liegen), fehlt er. In
  einer Woche davor startet ein Spiel, das die laufende Woche nicht hat,
  frei (`spielWeg`).
- **Wer gerade spielt**, steht neben der Gesamtwertung als ein Knopf
  **«● 3 live»** – er steht, solange jemand spielt, und ändert nur seine
  Zahl. Ein Tipp öffnet die Liste: je eine Karte «Joshua spielt Turmbau»,
  mit den Punkten, die er gerade hat, und «Zuschauen». Im Fenster der
  Gesamtwertung trägt sein Kreis einen grünen Punkt, und in der Liste des
  Spiels steht er markiert. Siehe «Wer gerade spielt» unter Turniere. Bis
  Oktober 2026 stand hier eine Leiste mit einer Karte je Spieler, dazu ein
  Satz unter dem Spiel, Namen auf den Kacheln und Punkte am Podest – bei
  sechs Spielern am selben Abend kam und ging dort dauernd etwas.
- **Läuft gerade ein Multiplayer** zum Turnier, steht daneben «Multiplayer
  läuft» mit dem Weg hinein – und kommt er neu dazu, geht einmal ein Fenster
  auf («Mitspielen» oder «Später»; je Multiplayer einmal, `sessionStorage`).
  In den Spielen des Turniers steht er als Band unten, ausser während einer
  Runde (`turnier.js`, `liveBand`).

Darf man ein Spiel gerade nicht spielen (alle Versuche gespielt, allein
vorne, noch nicht begonnen, angehalten, vorbei), steht an der Stelle von Play
ein Schloss und unten auf dem Bild, warum – das Bild führt dann nirgends hin.

### Gegner und Geister

Wer spielt, spielt nicht allein: Über der Spielfläche stehen die Schalter
«Platz 1» und «Bestmarke» (`geist.js`), in den Spielen mit Geist im Bild dazu
«Alle». Sie sagen vor der Runde, gegen wen es geht, lassen sich an- und
abschalten (zu Beginn ist alles aus – ein Tipp auf einen Schalter blendet
seinen Gegner ein; die Wahl gilt auf dem Gerät für alle Spiele, gemerkt unter
`mini.geister`) und zeigen während der Runde, wo man gegen den Gegner
steht – grün, solange man vor ihm liegt, mit einem Ton, wenn man seine Zahl
schlägt. «Alle» zeigt, auf welchem Platz man unter allen gerade liegt.

    Geist im Bild   Lianenschwung, Tunnelflug, Drift-Rennen,
                    Planetenhüpfer, Mondlandung, Schwerkraft-Läufer,
                    Hügelflieger, Windschichten, Slalom, Froschsprung,
                    Seiltänzer, Heisser Draht, Ball hochhalten,
                    Turmspringen, Fallschirm, Fledermaus,
                    Zeitlupen-Ninja, Freitaucher, Höhlenfahrt, Zwei
                    Rotoren.
                    Aufgezeichnet wird der Weg
                    (wo, wann, in welcher Lage), und der Gegner fliegt,
                    fährt oder läuft als Figur aus Licht mit – genau so wie
                    in seiner besten Runde. Ob seine Welt dieselbe war,
                    spielt keine Rolle: Er folgt seinem eigenen Weg.
                    Platz 1 in Gold, die Bestmarke hellblau, alle anderen
                    in Flieder. «Alle» ist jeder, der in der Hall of Fame
                    steht (bis zwanzig), im Turnier jeder, der dort
                    mitspielt. Wer noch keinen Lauf hinterlegt hat – eine
                    Zahl von früher –, läuft erst mit, wenn er sich
                    verbessert.
    mitlaufend      Blätter im Strom, Zwei Spuren: der Gegner läuft mit
                    seinem Stand von damals mit, Viertelsekunde für
                    Viertelsekunde – als Zahl, ohne Figur.
    Zielmarke       Turmbau, Brückenbauer, Drehscheibe, Fischteich,
                    Kacheln-Knobeln, Kranhafen: Spiele ohne Uhr. Der
                    Gegner ist eine Zahl; im Turmbau eine Linie in der Höhe
                    seines besten Turms. Im Tunnelflug, Drift-Rennen und
                    Schwerkraft-Läufer stehen Platz 1 und die Bestmarke
                    zusätzlich als Tor, Zielstreifen oder Linie bei ihren
                    Metern.

Im Schwerkraft-Läufer und im Seiltänzer laufen alle gleich schnell –
überholen kann dort niemand. Die Schalter zeigen deshalb nur, wie weit die
Gegner gekommen sind, ohne «überholt!» und ohne Platz unter allen
(`gleichschritt`).

### Die besten Läufe anschauen

In der Hall of Fame und auf der Turnierseite steht in jedem Spiel bei jedem
Spieler ein kleiner ▶ – sofern es von seinem besten Lauf eine Aufzeichnung
gibt (`mini-games.js`, `ansehbareLaeufe`); im Adminbereich ebenso, in jeder
Bestenliste und in der Auswertung eines Spielers (siehe dort, «Den besten
Lauf ansehen»). Gefragt wird nach denen, die
gerade in der Liste stehen: erst die ersten drei und der eigene Eintrag, mit
«Ganze Liste» die übrigen (`ansehenFuer`, je 25 Aufzeichnungen auf einmal).
Er öffnet das Spiel
mit `?zuschauen=<spieler>` (aus einem Turnier dazu `&aus=<turnier>`; das ist
kein Versuch im Turnier). Ein Turnier kann die Replays abschalten
(`ohneReplay`): Dann steht dort kein ▶, und das Spiel zeigt auch über die
Adresse nur «In diesem Turnier lassen sich die Läufe nicht anschauen» – wie
bei einer verdeckten Rangliste bis zum Schluss. Das Spiel spielt den Lauf ganz ab, in seiner eigenen
Welt: Die Aufzeichnung trägt die Saat, mit der die Welt gewürfelt war, und im
Planetenhüpfer auch, wo die Uhr der Planeten stand. Die Figur steht Bild für
Bild dort, wo sie damals war (`geist.js`, `zuschauer`). Wo das Spiel eine
Uhr hat (Lianenschwung, Hügelflieger, Blätter im Strom), läuft sie mit – so
weit wie die Runde des anderen, auch im Multiplayer, wo man erst mittendrin
zuschaut (`startClock(rest, fertig, gesamt)` in `game-shell.js`). Oben steht,
wessen Lauf das ist, und «Beenden» – jederzeit. Am Schluss eine Tafel mit «Nochmal»
und «Zurück». Im Hügelflieger zählen dabei oben links dieselben drei Punkte bis
On Fire wie im Spiel, mit «Perfekt! 2/3» und «Harte Landung – Serie weg»: Seit
Dezember 2026 trägt die Aufzeichnung die Serie mit (`huegel.js`, in `c`:
Feuer 1, gedrückt 2, dazu 4 und die Serie mal 8). Davor kannte sie nur das Feuer – in solchen
Läufen schätzt die Wiedergabe die Serie aus dem Winkel jeder Landung
(`serieSchaetzen`), und das Feuer setzt sie fest (an: 3, aus: 0). Welche Fassung der Aufzeichnung zu welchem Spiel gehört, steht
in `ANSEHBAR` (`mini-games.js`); `npm run pruefen` hält sie mit den Spielen
gleich. Läufe von vor dieser Fassung haben keine Saat – sie lassen sich erst
nach dem nächsten Rekord anschauen (der Lianenschwung braucht keine, seine
Strecke ist fest).

**Spulen und Tempo (Dezember 2026).** Unten im Bild steht beim Anschauen
eine Leiste: anhalten, ein Balken durch den ganzen Lauf mit der Zeit daneben
(«0:12 / 0:45»), und ½× 1× 2×. Sie liegt über der Tafel am Schluss, man kann
also auch von dort zurückspulen. Auf sehr schmalen Handys (unter 360 px)
fällt nur die Zeit weg.
Gebaut ist das an einer einzigen Stelle, der Uhr des Laufs (`geist.js`,
`zuschauer`). Alle Spiele fragen beim Anschauen nur sie (`zeit`, `jetzt`,
`stand`, `seit`), deshalb gilt es für alle 75 gleich. Die Uhr läuft im
gewählten Tempo, angehalten steht sie. Vorwärts springt nur die Uhr, und das
Spiel holt nach, was dazwischen lag, wie nach einer Zeit im Hintergrund: Die
Kreidebahn rechnet ihren Schlitten Schritt für Schritt nach, der Turmbau
setzt die übersprungenen Blöcke gleich hin. Zurück fängt das Spiel über
`nochmal` von vorn an, mit derselben Welt, und `los()` startet die Uhr
gleich am Ziel (`springe`). Beim Ziehen springt es vorwärts sofort, zurück
höchstens fünfmal in der Sekunde, denn jedes Zurück baut die Welt neu; die
letzte Stelle kommt immer an. «change» nimmt die Stelle der letzten Eingabe
und nicht den Balken, denn der zeigt gleich wieder die Uhr: Mit den
Pfeiltasten gibt es kein Ziehen, und der Lauf sprang sonst nach dem Zurück
gleich wieder vor. Die
Uhr oben (Lianenschwung, Hügelflieger, Blätter im Strom, Entenfamilie) geht
mit dem Lauf: `game-shell.js` fragt beim Anschauen `LernappGeist.laufUhr()`
statt der Wanduhr. Beim Spielen und beim Live-Mitschauen gibt es die Leiste
nicht. Prüfung: Abschnitt 20k in `scripts/pruefen.mjs`, in
`scripts/check-spiele.mjs` der Block 4g66b (die Kreidebahn halb und doppelt
so schnell, angehalten, vor- und zurückgespult, im doppelten Tempo bis zum
Schluss mit derselben Runde wie gespielt, von der Tafel aus zurück) und die
Uhr oben im Hügelflieger.

**Replay gleich nach der Runde (Dezember 2026).** Auf der Tafel am Schluss
stehen drei grosse Knöpfe: Noch einmal, der Pokal und ganz rechts Replay (ein
▶, `game-shell.js`, `showResult`). Replay merkt sich den Lauf der eben
beendeten Runde in diesem Tab (`sessionStorage` `mini.eben`, `geist.js`,
`ebenAnsehen`) und öffnet dieselbe Spielseite mit `?zuschauen=@eben`. Der
`zuschauer` spielt ihn dort ab wie einen aus der Hall of Fame, mit derselben
Welt aus der Saat und mit Spulen und Tempo, nur kommt der Lauf nicht aus der
Datenbank (`ladeEben`). So geht es auch ohne Namen, ohne Rekord und ohne Netz.
Oben steht «Dein Lauf · 293 Punkte», am Schluss «Das war dein Lauf: …» mit
«Nochmal» und «Zurück zum Spiel». Zurück geht es auf die Seite, von der man
kam, im Turnier also wieder ins Turnier. Den Knopf gibt es nur, wenn die
Runde einen Lauf mitbringt, das Spiel in `ANSEHBAR` oder `ANSEHBAR_ZUEGE`
steht und der Lauf dessen Fassung und eine Saat hat (`ebenAnsehbar`). Spiele
ohne Aufzeichnung, Live-Runden und Runden zum Ausprobieren zeigen weiter zwei
Knöpfe. Prüfung: Block 4g66d in `scripts/check-spiele.mjs` (Kreidebahn und
Turmbau: drei Knöpfe, Replay bis zur Tafel, zurück ins Spiel, ohne gemerkten
Lauf «Der Lauf von eben ist nicht mehr da»).

Die zwölf Spiele ohne Figur im Bild (Turmbau, Brückenbauer, Drehscheibe,
Fischteich, Kacheln-Knobeln, Wo hält der Zug?, Augenmass, Der Heizer,
Blätter im Strom, Kranhafen, Jongleur, Holzfäller)
zeichnen statt eines Weges ihre Züge auf (`geist.js`, `zuege`): dieselben,
die sie im Multiplayer melden, mit der Zeit seit dem Start, der Saat und dem
Ende der Runde. Beim Anschauen baut das Spiel sie nach – genau so, wie es im
Multiplayer dem zuschaut, der noch spielt (`zuschauer({ zuege: true })` gibt
dieselben Fragen: `jetzt`, `seit`, `letzte`, `naechste`). Der Heizer lässt
dabei die Stände der Kessel weg und rechnet sie selbst, sonst passte eine
lange Schicht nicht in die Datenbank; Blätter im Strom schreibt seine Wische
in den Lauf mit Uhr, den die Gegner lesen. Welche Fassung dazugehört, steht
in `ANSEHBAR_ZUEGE`. Gespeichert wird die Aufzeichnung wie jede beim nächsten
Rekord – Bestwerte von vorher lassen sich erst anschauen, wenn sie
geschlagen sind. Beim Anschauen gehört kein Tipp und keine Taste dem Spiel,
auch nicht, bevor der Lauf geladen ist.

**Zu jeder Bestmarke ihr Lauf, in jedem Modus.** Ob allein, im Turnier oder
im Multiplayer: Jede Runde geht über `melde` in die Hall of Fame, und beim
Rekord geht der Lauf gleich nach der Punktzahl hinauf – nicht erst nach der
Liste, die danach gelesen wird. Im Turnier und im Wochencup wartet die
Runde auf nichts (`melde` mit `hintergrund`): Sie geht über die wartenden
Runden hinaus (`sendeWartende`), und ist sie ein Rekord, geht ihr Lauf dort
gleich hinterher. (Bis Dezember 2026 überliess `sendeWartende` das dem
Nachreichen – und das läuft je Seite nur einmal, kurz nach dem Laden. Wer im
Wochencup mit «Noch einmal» weiterspielte, stand mit seinem Rekord ohne ▶ in
der Hall of Fame, bis irgendwann eine nächste Seite den Lauf nachreichte.)
Trotzdem kann die Seite schneller weg sein (im Turnier sofort zurück zur
Übersicht, im Multiplayer die nächste Runde, die App weggewischt): Dann ist
die Zahl oben und der Lauf nicht. Deshalb
steht er vorher auf dem Gerät (`mini.ausstehend`) und wird erst gestrichen,
wenn er angekommen ist. Was liegen bleibt, holt die nächste Seite nach,
sobald sie geladen ist (`nachreichen`) – dazu die besten Läufe, die
`geist.js` ohnehin auf dem Gerät behält (`mini.lauf`, auch die der anderen
Namen auf diesem Gerät). Ein Lauf gehört zu dem Eintrag mit demselben Namen
(oder derselben Kennung) und genau seiner Zahl; so findet er ihn auch, wenn
der Adminbereich den Eintrag unter eine andere Kennung zusammengeführt hat.
Fehlt dort der Lauf oder liegt nur ein schwächerer, geht er hinauf; ein
überholter Lauf wird nicht mehr gebraucht. Was nachgesehen ist, merkt sich
das Gerät (`mini.lauf.nachgesehen`) und fragt erst wieder, wenn der Lauf
besser geworden ist. Gefragt wird dafür nach dem Namen und nach der eigenen
Kennung, nie nach ganzen Listen. Das Zusammenführen im Adminbereich bricht
ab, wenn sich ein Lauf nicht lesen lässt, statt den Eintrag samt Lauf zu
löschen.

**Der Lauf im Turnier wartet wie die Runde (Dezember 2026).** Im Wochencup
stand bei der Kreidebahn 326, und das Replay daneben zeigte 223. Der Lauf
eines Turniers ging einmal hinaus, gleich nachdem das Ergebnis angekommen
war, und niemand wartete darauf (`speichereTurnierGeist`, ohne zweiten
Versuch). Wer danach sofort «Zurück» tippte, ein anderes Spiel öffnete oder
die App schloss, nahm ihn mit. Oben blieb der ältere Lauf liegen. Derselbe
Lauf war in der Hall of Fame angekommen, die nachreicht. Seither kommt der
Lauf in einen eigenen Postausgang (`turnier.js`, `mini.turnier.laeufe`), noch
bevor die Runde aus dem Postausgang der Runden verschwindet. Er bleibt dort,
bis er oben ist, auch über das Neuladen hinweg. Gesendet wird er mit den
Runden (`postSenden`, `laeufeHinaus`), und eine neue Fassung lädt erst neu,
wenn er draussen ist (`postUnterwegs`). Was am Netz scheitert, wartet. Was
das Turnier abweist (vorbei, oder oben steht schon ein besserer), braucht es
nicht mehr. Je Turnier, Spiel und Spieler wartet nur der beste. Kam das
Ergebnis an, aber die Antwort darauf nicht, meldet der Server beim zweiten
Senden die Zahl, die schon dasteht (`turnier/kein-versuch` mit `punkte`). Ist
es genau die dieser Runde, geht ihr Lauf trotzdem hinauf.

**Ein Replay zeigt nur den Lauf zur Zahl in der Liste.** Der ▶, das
Zuschauen über die Adresse und die Gegner im Turnier fragen nach dem Lauf
mit genau den Punkten, die in der Liste stehen (`cloud.js`, `turnierLauf`).
Passt der Lauf des Turniers nicht, gilt derselbe aus der Hall of Fame, wenn
er genau diese Punkte hat und während des Turniers hingelegt wurde
(`updatedAtMs` zwischen Start und Ende samt Nachspielzeit). Sonst gibt es
keinen ▶, und über die Adresse steht «Kein Lauf». Lieber kein Replay als
ein falsches. Zählen alle Versuche zusammen, ist die Zahl eine Summe; dann
gilt wie bisher der beste einzelne Lauf. In der Hall of Fame steht der ▶
ebenso nur bei einem Lauf mit der Zahl des Eintrags. Nur der Adminbereich
zeigt auch einen früheren Lauf, mit gestricheltem Kreis («vom Bestwert gibt
es keine Aufzeichnung»). Die Wochencups bis KW 51 hatten 128 Einträge mit
Punkten. Bei vier passte der Lauf nicht oder fehlte. Bei dreien lag der
richtige in der Hall of Fame, sie haben jetzt den passenden ▶. Beim vierten
fehlt er ganz; dort steht jetzt kein ▶ statt eines falschen. Prüfung: Abschnitt 20j in `scripts/pruefen.mjs`, die
Fälle «Das Replay im Turnier gehört zur Zahl in der Liste» in
`scripts/test-rules.mjs` und in `scripts/check-spiele.mjs` der Postausgang
(«Der Lauf einer Runde im Turnier geht nicht verloren») und die Replays im
Turnier (ein veralteter Lauf ohne ▶, einer aus der Hall of Fame mit).

Platz 1 ist der Erste der Hall of Fame, im Turnier der Erste des Turniers –
bei einer verdeckten Rangliste bleibt er verborgen, und ein Turnier kann die
Gegner ganz abschalten. Die Bestmarke ist der eigene Bestwert – der beste
unter dem eigenen Namen, auch wenn er auf einem anderen Gerät gespielt wurde.

Was der Server über diesen Bestwert sagt, gilt – auch nach unten. Jede
Spielseite fragt einmal nach dem Eintrag dieses Geräts (`cloud.js`,
`meinErgebnis`) und nach der Liste des Spiels, und setzt Bestwert, Bestmarke
und den Startstand des Spiels auf das Beste unter dem eigenen Namen
(`mini-games.js`, `gleicheAb`). Stammt es von einem anderen Gerät, läuft
dessen Lauf als Bestmarke mit. Hat der Admin den Eintrag gelöscht, steht
danach auch auf dem Gerät nichts mehr davon – sonst käme die alte Zahl nach
der nächsten Runde als «Bestwert» zurück. Ohne Namen und ohne Netz bleibt
alles, wie es ist.

Aufgezeichnet werden Stellungen, keine Tastendrücke – Stellungen überstehen
eine Nachbesserung an der Physik, Eingaben nicht. Dreissigmal je Sekunde
(wie beim Live-Zuschauen), genau auf den Takt gerechnet (zwischen zwei
Bildern, statt das nächste Bild zu nehmen), und gespeichert als Schritte von
Probe zu Probe, die Schritte als Text (`v: 4`, Base64-VLQ wie in den
Quellkarten der Browser, Wiederholungen als `~` und Anzahl): meist ein
Zeichen je Zahl. Zwei Minuten Flug brauchen so um 7 400 Zeichen – gut drei
Minuten passen in die Grenze von 12 000, ohne dass die Regeln sie anheben
müssen; erst ein längerer Lauf wird verdichtet (`v: 5`, `geist.js`, `packe`).

Verdichtet wird seit Dezember 2026 so, dass ein Lauf beim Anschauen derselbe
bleibt. Viele Spiele rechnen ihn dabei Schritt für Schritt neu – aus der
Eingabe, die mit aufgezeichnet ist (Kreidebahn: die Höhe der Kreide und ob
sie aufliegt). Bis dahin fehlte in einem langen Lauf jede zweite Probe, auch
die der Eingabe: Die Kreide hob beim Anschauen bis zu 33 ms zu früh ab, und
eine Kreidebahn von knapp drei Minuten stürzte nach einer halben Minute ins
Nasse, wo sie nie gestürzt war. Jetzt:

- Eine Liste aus einem Wert und ein paar Merkbits (Höhe × 8, dazu 1 für
  «liegt auf») steht geteilt da, wo das kürzer ist – die Merkbits ändern
  sich selten und kosten fast nichts (die Kreide: gut 40 % kürzer).
- Welche Listen Eingabe sind, steht in `mini-games.js` (`ANSEHBAR`,
  `eingabe`: Kreidebahn, Flohzirkus und Spiegelkabinett `c`, Leuchtturm
  `ac`). Sie bleiben im vollen Takt; dünner werden zuerst die Punkte und der
  Rest, bis auf eine Probe je halbe Sekunde (für die Geister reicht das, sie
  fahren auf der Kurve).
- Erst wenn auch das nicht reicht, wird die Eingabe dünner.

Eine Kreidebahn mit unruhiger Hand passt so gut vier Minuten lang genau in
die 12 000 Zeichen (vorher anderthalb). Was als `v: 4` Platz hat, steht
weiter Zeichen für Zeichen so da wie bisher. Schon gespeicherte, ausgedünnte
Läufe lassen sich nicht mehr retten – die fehlenden Proben sind weg.

Abgespielt
wird auf derselben weichen Kurve wie die Geister im Multiplayer (`geist.js`,
`kurve`) – so läuft der Lauf so flüssig wie damals. Ältere Aufzeichnungen
(viermal je Sekunde als Zahlen, `v: 1`; zehnmal als Liste von Schritten,
`v: 2`) laufen auf derselben Kurve; genauer wird es mit dem nächsten Rekord. Sie stehen in einer eigenen
Sammlung (`miniGeister`), nicht in `miniScores`: Die Startseite liest jedes
Punkte-Dokument und lüde sonst bei jedem Besuch Kilobytes mit, die dort
niemand ansieht. Geschrieben wird eine Aufzeichnung nur zusammen mit der
Punktzahl und nur bei einem Rekord (`mini-games.js`, `melde`), und jede trägt
ihre Fassung (`level`): Ändert sich, was darin steht, zählt sie hoch, und die
alten Geister verschwinden aus dem Bild. Im Turnier liegt der beste Lauf
jedes Spielers unter `miniTurniere/<id>/geister`; den eigenen besten Lauf
hält das Gerät selbst, auch ohne Namen und ohne Netz. Fehlt zu einem Gegner
die Aufzeichnung – eine Bestzahl von früher –, steht er als Zielmarke da.

## Turniere

Ein Turnier legt der Admin an (`/admin`, «Neues Turnier») – und stellt ein,
was es ausmacht:

    Spiele            welche dazugehören, eines bis alle dreiundvierzig
    Wann              Beginn und Dauer (30 Minuten bis ein Monat), ein
                      eigenes Ende – oder ohne Zeitlimite
    Versuche          je Spiel unbegrenzt, eine feste Zahl, getippt
                      (1 bis 100) – oder nur, wer nicht vorne liegt
    Was zählt         der beste Versuch oder alle zusammen
    Gesamtwertung     Platz im Schnitt (der Durchschnitt der Plätze aus den
                      gespielten Spielen, der kleinste gewinnt) oder Prozent
                      vom Besten (der Beste eines Spiels bekommt 100, die
                      anderen ihren Anteil; der höchste Schnitt gewinnt).
                      Dazu – in der Datenbank, noch nicht im Formular –
                      Wochenpunkte, die Wertung des Wochencups (siehe dort)
    Aufgaben          für alle gleich, gleiches Level wie der 1. Platzierte
                      oder jedes Mal neu gewürfelt
    Wer es sieht      alle in der App (auf der Startseite, bis zwölf Stunden
                      nach dem Ende) oder nur, wer den Link hat
    Verdeckt          die Rangliste erst am Schluss zeigen
    Gegner            Platz 1 und die eigene Bestmarke beim Spielen zeigen
                      (Vorgabe) oder nicht
    Replays           den besten Lauf jedes Spielers im Turnier anschauen
                      lassen (der ▶ in den Listen, Vorgabe) oder nicht –
                      dann auch nicht über eine von Hand getippte Adresse
    Aktiv             angehalten, bis es gebraucht wird – "Jetzt starten",
                      "Anhalten", "Jetzt beenden" gehen mit einem Klick

**Der Link.** Von selbst ist er ein Stück vom Namen und acht Zeichen Zufall:
`/turnier?t=herbstcup-k3m9x2p7` – bei einem Turnier «nur mit Link» ist der
Zufall der Schlüssel. Wer will, wählt beim Anlegen einen eigenen, kurzen:
«Eigener Link» und `hotdog` ergibt `games.alae.app/hotdog`. Er ist zugleich
die Kennung des Turniers, also 6 bis 48 Zeichen aus a–z, 0–9 und dem
Bindestrich (`firestore.rules`, `istTurnier`); was getippt wird, wird dazu
(«Hot Dög!» → `hot-doeg`). Das Formular sagt gleich, ob er frei ist. Nicht
gehen: ein Name, den schon ein Turnier hat (es würde überschrieben), und einer,
unter dem schon eine Seite liegt (`/turmbau`, `/live`, …) – dort käme Netlify
gar nicht erst zur Weiterleitung. Ändern lässt sich der Link danach nicht mehr:
Er ist verschickt, und die Einträge hängen an ihm. Und kurz heisst auch leicht
zu erraten – für ein Turnier «nur mit Link» ist der automatische sicherer.

Wie `/hotdog` zum Turnier findet: Unter dieser Adresse liegt keine Datei, also
liefert Netlify `404.html` aus (ohne eine Zeile in `netlify.toml`). Die sieht
nach: Sieht die Adresse aus wie die Kennung eines Turniers, geht es sofort
weiter auf `/turnier?t=hotdog`; gibt es das Turnier nicht, sagt das die
Turnierseite. Eine Seite, die es gibt, nur gross geschrieben (`/Turmbau`),
führt zu ihr, alles andere bleibt «nicht gefunden» (`scripts/seiten-bauen.mjs`,
`weiterSeite`). «Link kopieren» im Adminbereich gibt den kurzen Link weiter
(`turnier.js`, `volleAdresse`, `eigenerLink`: ein Link ohne den Zufall hinten
ist ein eigener); innerhalb der arcade führen alle Wege weiter direkt auf
`/turnier?t=…`, ohne den Umweg.

**Die Vorschau eines Turnierlinks.** Wer einen Link in WhatsApp, Signal oder
iMessage schickt, bekommt darunter ein Kärtchen: das Bild, einen Titel, einen
Satz, die Adresse. Das liest der Messenger aus dem HTML (`og:title`,
`og:description`), ohne ein Skript laufen zu lassen – und `turnier.html` ist
für alle Turniere dieselbe Datei. Den Namen setzt deshalb eine Netlify Edge
Function ein, beim Ausliefern (`netlify/edge-functions/turnier-vorschau.js`):

    Bild      das Logo (icons/vorschau.jpg), wie bisher
    Titel     der Name des Turniers                    «HotDog Party»
    Satz      die Beschreibung des Turniers (gekürzt) – hat es keine, steht
              hier nichts. Kein «Turnier · arcade»: Wer den Link bekommt,
              kennt die arcade meist gar nicht.
    Adresse   games.alae.app

Den Namen liest sie über die REST-Schnittstelle von Firestore, so wie ihn
jeder lesen darf, der den Link hat. Ein eigener Link (`/hotdog`) geht dort
schon auf dem Server weiter (302 auf `/turnier?t=hotdog`), so bekommt auch er
die Vorschau mit Namen. Klappt etwas nicht (kein Turnier, Firestore zu
langsam), kommt die Seite, wie sie ist, mit dem allgemeinen Satz
«Mitspielen mit einem Tipp – ohne Anmeldung.» WhatsApp merkt sich eine
Vorschau eine Weile – ein Link, der schon einmal verschickt wurde, zeigt
vielleicht noch eine Zeit lang die alte. Geprüft wird die Function ohne
Netlify in `scripts/pruefen.mjs`.

Gespielt wird es auf der Turnierseite (`/turnier?t=<id>`): Von dort führt
jedes Spiel mit `?turnier=<id>` in der Adresse ins Spiel, und das Spiel steht
sofort da – keine Tafel davor. Nur wer noch keinen Namen hat, wird einmal
danach gefragt. Wer gerade nicht spielen darf (alle Versuche gespielt,
allein vorne, noch nicht begonnen, angehalten, vorbei), landet ohne ein Wort
wieder auf der Turnierseite; dort steht beim Spiel, warum. Sonst läuft das
Spiel wie immer, nur dass sein Ergebnis ins Turnier geht (und in die ewige
Liste, eine Runde ist eine Runde).

Unter dem Ergebnis steht im Turnier nur die Rangliste des Spiels, darüber
«Neuer Rekord!», wenn die Runde auf Platz 1 führt. «Noch einmal» gibt es nur,
wenn es noch einmal geht; sonst bleibt der Pokal, der zum Turnier führt.

**Wer weniger spielt, hat keinen Nachteil.** Die Gesamtwertung zählt nur,
was jemand gespielt hat: den Durchschnitt seiner Plätze (oder seiner
Prozente) über die gespielten Spiele, Multiplayer mit ihrem Gewicht (×2 zählt
wie zwei Spiele; `turnier.js`, `gesamtwertung`). Bei gleichem Schnitt steht
vorne, wer mehr gespielt hat – den Platz teilen sie sich trotzdem. Bis
Oktober 2026 zählte ein ausgelassenes Spiel als Platz hinter dem Letzten;
wer später dazukam, lag damit fast sicher hinten. Die Kehrseite: Wer nur das
eine Spiel spielt, das er am besten kann, und dort gewinnt, steht mit
Ø 1 ganz vorne.

**Wer gerade spielt.** Jede Runde legt einen kleinen Zettel in die Realtime
Database (`geist.js`, «Live mitschauen: senden»; `cloud.js`, `amSpielen`):
im Turnier nach `turnierAmSpielen/<turnier>/<kennung>` – `name`, `spiel`,
`p` (die Punkte gerade), `lebt`, am Ende `fertig`. Beim Start sofort, mit
neuen Punkten höchstens alle zwei Sekunden, sonst alle zehn, solange die
Runde im Bild ist. Die Turnierseite hört die Zettel ihres Turniers als Strom
(`amSpielenHoeren`, EventSource): Wer beginnt, steht eine Sekunde später da,
ohne Neuladen – auch auf dem Handy; kommt die Seite aus dem Hintergrund
zurück und ist der Strom eingeschlafen, verbindet sie neu. Wer seit 25
Sekunden nichts gesagt hat, spielt nicht mehr (`mini-games.js`,
`zettelLeser`; gezählt wird, wann dieses Gerät eine Änderung sah, nicht die
Uhr des Spielers). Wer eine Runde beendet hat, bleibt noch eine Minute
«zwischen zwei Runden» dabei – sonst käme und ginge er mit jeder Runde. Wer
die Seite mitten in der Runde verlässt, nimmt seinen Zettel mit und ist
sofort weg. Sich selbst sieht niemand unter «live»: Der eigene Zettel zählt
nicht zu denen, die spielen – weder der dieses Geräts noch einer unter
demselben Namen von einem anderen (`mini-games.js`, `werIch`; so wie die
Rangliste «Du» erkennt). «Live» zeigt die anderen, auf der Startseite wie
auf der Turnierseite. Der Zettel geht beim Beginn, am Ende, alle 15 Sekunden und mit
neuen Punkten höchstens alle 5 Sekunden hinaus (`geist.js`). Die Ergebnisse kommen über einen eigenen Strom
(`cloud.js`, `turnierHoeren`, siehe «Ohne Netz»).
Solange die Rangliste verdeckt ist, stehen keine Punkte auf dem Zettel. Die
Zettel gibt es in jedem Turnier, auch wo sich nicht zuschauen lässt – dann
nur ohne «Zuschauen».

**Live zuschauen.** Wer gerade spielt, ist auf der Turnierseite ein Weg zum
Zuschauen: «Zuschauen» in der Liste hinter «live», im Reiter «Spiele» – und im Fenster der
Gesamtwertung steht bei jedem Rang «Live zuschauen» (oder, spielt er gerade
nicht, «Zuschauen»). Das öffnet sein Spiel im **Beobachtungsmodus**
(`/<spiel>?mitschauen=<kennung>&aus=<turnier>`, `geist.js`, `mitschauer`):
dieselbe Welt (die Saat seiner Runde), dieselbe Figur, dieselben Züge, gut
anderthalb Sekunden hinter ihm. Der Modus folgt dem Spieler, nicht dem Spiel,
und bleibt, bis jemand «Beenden» tippt: Beginnt er eine neue Runde, lädt die
Seite mit ihrer Welt neu – in einem anderen Spiel geht sie gleich dorthin.
Spielt er gerade nicht (Runde zu Ende gespielt, oder seit 15 Sekunden nichts
mehr gehört), steht nur «<Name> spielt gerade nicht», darunter, was er
zuletzt hatte.

Geschrieben wird das von der laufenden Runde selbst (`geist.js`, «Live
mitschauen: senden»), aus denselben Stellen, die auch den Lauf fürs Replay
aufzeichnen (`fuer` und `zuege`): der Ort der Figur dreissigmal
je Sekunde, in den Spielen ohne Figur jeder Zug – alle halbe Sekunde ein
Stück in die Realtime Database, **aber nur, wenn jemand zuschaut**: Bis
dahin bleiben die Proben auf dem Gerät; meldet sich der erste Zuschauer an
(`zuschauer/<spieler>`, siehe «Wer mir zuschaut»), geht die Runde von Anfang
an hinaus und danach im Takt (`mitschauenWecken`). Bis Oktober 2026 schickte
jedes spielende Gerät zweimal je Sekunde, ob jemand zusah oder nicht
(`turnierMitschauen/<turnier>/<kennung>`:
`name`, `runde` mit Spiel und Saat, `teile`, `ende`, `lebt`; über die
REST-Schnittstelle ohne SDK, `cloud.js`, `mitschauenSchreiben`). Wer
zuschaut, hört per Streaming mit (`mitschauenHoeren`, EventSource). Die
Realtime Database rechnet nach Datenmenge, nicht nach Anfragen: Ein
Zuschauer lädt um 5 MB je Stunde, frei sind 360 MB am Tag. Je Spieler und
Turnier steht nur die letzte Runde da; die nächste überschreibt sie.

Wie das Anschauen der besten Läufe gibt es das nur, wo das Turnier Replays
zulässt (`ohneReplay`), und nicht, solange die Rangliste verdeckt ist –
geschrieben wird dann gar nicht erst (`mitschauenErlaubt`). Und gar kein
Live gibt es, wo der Adminbereich «Live und Zuschauen» abgeschaltet hat
(`ohneLive`, `turnier.js` `liveErlaubt`): Dann gehen auch keine Zettel
hinaus, der Knopf «live» fehlt, und während einer Runde schickt das Gerät
nichts ausser dem Ergebnis – das Ruhigste für viele Geräte in einem
schwachen WLAN. Die Regeln
(`database.rules.json`) lassen nur genau diese Form zu, unter einer Kennung,
wie bei den Spielern eines Multiplayers.

**Zuschauen in der App.** Dasselbe gibt es ausserhalb der Turniere: Wer mit
Namen spielt, steht auf der Startseite – oben im Knopf «live» und in der
Liste dahinter («Alain spielt Turmbau», Punkte, «Zuschauen») und in der
Rangliste bei seinem Namen. Jeder dieser Wege öffnet den Beobachtungsmodus
ohne Turnier (`/<spiel>?mitschauen=<kennung>&wer=<name>`); er folgt dem
Spieler durch alle Spiele der App, bis «Beenden» zurück zur Startseite führt.
Die Runde schreibt dafür nach `mitschauen/<kennung>` (dieselbe Form wie im
Turnier) und legt ihren Zettel nach `amSpielen/<kennung>`. Ohne Namen geht
nichts hinaus, ebenso wenig im Multiplayer (der hat sein eigenes Zuschauen).

**Wer mir zuschaut.** Schaut jemand zu, steht beim Spieler unten links im
Bild, klein und mit grünem Punkt: «Alain schaut gerade zu» (mehrere: «Alain
und Zoe schauen gerade zu»; wer keinen Namen hat, ist «jemand»). Nur ein
Hinweis – nicht anklickbar, und wo ein Spiel unten Knöpfe hat (Slalom,
Fallschirm, Fledermaus), steht er darüber (`--gz-unten`). Der
Beobachtungsmodus meldet sich dafür beim Spieler an (`geist.js`,
`mitschauer`; `cloud.js`, `zuschauerMelden`, nach
`zuschauer/<spieler>/<kennung>`: `name`, `lebt`) – alle zehn Sekunden neu,
solange er im Bild ist, und beim Gehen ab. Wer noch keine Kennung hat,
bekommt eine für dieses Fenster. Die Spielseite hört das als Strom
(`zuschauerHinweis`, `zuschauerHoeren`); wer seit 25 Sekunden nichts gesagt
hat, schaut nicht mehr zu. Wie der Zettel nur mit Namen und nie im
Multiplayer.

«live» auf der Startseite zeigt dazu, wer in einem **öffentlichen**
Turnier spielt, das gerade läuft – «Joshua spielt Fischteich, im Turnier
Herbstcup» –: Sie hört auch die Zettel dieser Turniere (`turnier.js`,
`oeffentlichLaufend`; die Liste frisch alle fünf Minuten). Ein Turnier «nur
mit Link» kennt die Startseite gar nicht, es bleibt für sich. Umgekehrt
zeigt die Turnierseite nur, wer in diesem Turnier spielt, nie die App. Der
Knopf steht nur, wenn jemand spielt, und nimmt der Seite keinen Platz weg:
Das Bild bleibt gleich gross.

**Ein Versuch zählt, sobald er beginnt.** Sonst hätte ein Turnier mit drei
Versuchen beliebig viele: Wer eine schlechte Runde kommen sieht, lädt neu,
und die Runde hat es nie gegeben. Die Regeln der Datenbank setzen das durch
(`offen` in `firestore.rules`): erst der Beginn, dann genau ein Ergebnis.

**In den Listen steht nur, wer ein Ergebnis hat.** Wer in ein Spiel nur kurz
hineinschaut, die Runde nicht zu Ende spielt oder 0 Punkte macht, hat einen
Eintrag (der Versuch ist gezählt), aber kein Ergebnis: Er steht nicht in der
Rangliste des Spiels, nicht in der Gesamtwertung, nicht als Gegner, nicht im
Adminbereich und nicht im Widget (`mini-games.js`, `ohneErgebnis` in
`rangliste`; dieselbe Regel im Adminbereich und in
`netlify/functions/widget/widget.mjs`). Wer seine erste Runde gerade spielt,
steht beim Spiel mit «spielt gerade» und erst nach der Runde in der Liste.
Endet eine Runde mit 0, sagt es die Tafel in einem Satz (`turnier.js`,
`ergebnis`). Für die Hall of Fame gilt das nicht, dort bleibt eine 0 ein
Ergebnis. Bis Dezember 2026 stand ein begonnener Versuch eine halbe Stunde
lang mit 0 da und eine fertige 0 für immer: Im Wochencup reichte ein Blick
ins Spiel für Platz 2.

Wo hält der Zug?, das seine Runde früher schon beim Öffnen begann, beginnt
sie jetzt mit dem ersten Griff aufs Gleis (`losGehts`) – und der Fischteich
seit Dezember 2026 mit dem ersten Tipp in den Teich. Kacheln-Knobeln beginnt
weiter beim Öffnen, dort läuft die Runde ohne Zutun los.

**Nur mit Link heisst: nirgends aufgeführt.** Die Startseite fragt nur nach
öffentlichen Turnieren, und die Regeln lassen keine andere Frage zu. Der Name
eines Turniers ist deshalb lang und zufällig (`herbstcup-k3m9x2p7`), nicht
`herbst24`. Geheim ist es damit nicht – wer den Link weitergibt, gibt das
Turnier weiter.

**Verdeckt heisst: die Seite zeigt es nicht.** Wer will, liest die Zahlen
trotzdem aus der Datenbank; die Einträge sind lesbar wie die ewige Liste.
Das ist für die Spannung, nicht zur Geheimhaltung.

**Ohne Zeitlimite heisst: bis es angehalten wird.** Ein solches Turnier
läuft, bis der Admin es anhält, beendet oder löscht. Ein Ende hat es in der
Datenbank trotzdem – den 31. Dezember 9999 (`OHNE_ENDE` in `turnier.js`).
So rechnen die Regeln damit wie mit jedem anderen Turnier und mussten dafür
nichts lernen; auf den Seiten steht statt des Datums «ohne Zeitlimite».

**Nur wer nicht vorne liegt: Platz 1 wartet.** Jeder spielt jedes Spiel so
oft, wie er will – ausser das, in dem er allein auf Platz 1 steht. Dort
wartet er, bis ihn jemand einholt oder überholt. Wer überall vorne liegt, hat
keinen Versuch mehr, bis die anderen nachziehen. Bei Gleichstand an der
Spitze führt niemand (sonst liesse sich der Gleichstand nie mehr brechen),
und mit null Punkten auch nicht (sonst sperrte ein abgebrochener erster
Versuch aus). Gezählt wird wie bei «unbegrenzt» der beste Versuch.

Das prüft die Seite (`turnier.js`, `alleinVorne`), nicht die Datenbank: Wer
vorne liegt, steht erst in allen Einträgen eines Spiels, und eine Regel kann
keine Liste befragen. Die Regeln lassen das Feld (`spitzeWartet`) nur zusammen
mit unbegrenzten Versuchen zu. Wie «verdeckt» gilt es für das Spiel unter
Freunden, nicht gegen jemanden, der die Datenbank von Hand beschreibt. Mit
verdeckter Rangliste erfährt so nur der Führende, dass er vorne liegt.

**Aufgaben: woher die Läufe kommen.** Viele Spiele würfeln ihre Welt:
Pfeiler, Lianen, den Tunnel, die gesuchte Zahl. Im Turnier kommt dieser
Zufall aus `zufall.js`, mit einer Saat aus Turnier, Versuch und Spiel.

    für alle gleich      der erste Versuch ist für alle derselbe Lauf, der
                         zweite auch – aber ein anderer als der erste
    wie Platz 1          jeder Versuch ist der erste, für alle und immer
                         wieder (`aufgaben: "wieErster"`). Wer vorne liegt,
                         hat seine Punkte auf genau dem Lauf geholt, den alle
                         spielen – auch im zehnten Versuch. Der Geist von
                         Platz 1 fliegt dieselbe Strecke mit.
    neu gewürfelt        wie ausserhalb des Turniers

**Ein Turnier ist ein Raum für sich.** Von der Turnierseite und aus einem
Spiel im Turnier führt kein Weg hinaus: kein «Ohne Turnier spielen», kein
«Schon mal üben», kein Link zur Hall of Fame. Einzig ein öffentliches
Turnier trägt oben links das Logo, den Weg zur Startseite – es steht ja
ohnehin dort; eines nur mit Link nicht. Wer allein vorne liegt oder alle
Versuche gespielt hat, kommt nur noch zurück zum Turnier. Die Turnierseite
zeigt je Spiel nur den Namen, die Rangliste und Play (oder an seiner Stelle
das Schloss und «Du liegst vorne»); den Link zum Weitergeben hat der
Adminbereich.

**Ein Turnier auf dem Startbildschirm.** Wer im Turnier «Zum Startbildschirm»
wählt, bekommt das Turnier als eigene App: mit seinem Namen, und sie öffnet
direkt die Turnierseite. Dafür baut `turnier.js` (`alsApp`) im Browser ein
eigenes Manifest, sobald das Turnier gelesen ist – Chrome und Edge lesen es.
Safari auf dem iPhone nicht; dort setzt dieselbe Stelle den Namen
(`apple-mobile-web-app-title`), und gestartet wird die Seite, auf der man
beim Hinzufügen war.

**Die Turnier-App bleibt im Turnier.** Beginnt ein Fenster der installierten
App (`display-mode: standalone`) auf einer Turnierseite oder einem Spiel
des Turniers, gehört es zu diesem Turnier – gemerkt im Speicher des Fensters
(`sessionStorage`, `mini.heimTurnier`), nicht des Geräts: Die Hauptapp, als
eigene App installiert, bleibt die Hauptapp. In diesem Fenster führt jeder
Weg zurück ins Turnier: Die Startseite und ein Spiel ohne Turnier in der
Adresse leiten gleich auf die Turnierseite um, der Pokal unter dem Ergebnis
und der Knopf oben im Spiel heissen «Turnier», ebenso beim Anschauen eines
Laufs aus dem Turnier (`?aus=` – dort stand vorher «Hall of Fame», und genau
so landeten Kinder plötzlich in der Hauptapp), und am Ende eines Multiplayers
steht «Zum Turnier» statt «Zur Startseite». Erlaubt bleiben das Turnier, der
Multiplayer und der Adminbereich (`turnier.js`, `heim`).

**Das Gerät merkt sich seine Turniere.** Jedes Turnier, das geöffnet wird,
auch eines nur mit Link, steht danach auf der Startseite dieses Geräts,
zuvorderst (`mini.turniere`, höchstens zehn) – wie die öffentlichen bis zwölf
Stunden nach seinem Ende (`NACHLESE_MS`; bis Oktober 2026 waren es drei
Tage). So findet es auch, wer die App
schon installiert hat und den Link nur einmal angeklickt hat. Auf Android
teilen sich Browser und installierte App diesen Speicher; auf dem iPhone
kennt die App auf dem Startbildschirm nur, was in ihr selbst geöffnet wurde.

**Deine Turniere.** Wer auf der Startseite oben rechts auf seinen Namen
tippt, sieht unter «Du spielst als …» die Turniere, in denen auf diesem
Gerät gespielt wurde – die laufenden zuerst, dann die zuletzt beendeten,
je mit dem eigenen Platz in der Gesamtwertung (`turnier.js`,
`meineTurniere`; höchstens acht). Dabei ist ein Turnier, sobald hier ein
Versuch beginnt oder die Turnierseite den eigenen Namen in der Wertung
findet (`mini.turniere.dabei`). Gemerkt wird auf dem Gerät: Ein Konto gibt
es nicht, und über alle Turniere hinweg nach einem Namen zu fragen, liessen
die Regeln nicht zu. Auf der Turnierseite steht die Liste nicht – dort bleibt
das Turnier ein Raum für sich.

## Der Wochencup

Seit Dezember 2026: jede Woche ein Turnier mit ein paar Spielen, für alle,
von **Montag 0:00 bis Sonntag 23:59 nach Schweizer Zeit** – auch über
Sommer- und Winterzeit hinweg, auf jedem Gerät gleich, wo immer es steht.
Er steht auf der Startseite, und dort soll vor allem er gespielt werden.

**Eine Woche ist ein Turnier** (`miniTurniere/woche-2026-49`) – mit allem,
was ein Turnier kann: dieselben Aufgaben für alle, Ranglisten je Spiel,
Gegner, Replays, Live, Multiplayer. Die Kennung ist die Kalenderwoche nach
ISO 8601 (`turnier.js`, `wocheVon`, `wocheAus`): Die Startseite, `/woche`
und der Adminbereich finden die Woche über sie, ohne zu suchen. Darum ist
sie «nur mit Link» (`sichtbar: "link"`, dazu `woche: true`): Die Liste der
öffentlichen Turniere, die jede Startseite liest, wächst so nicht Woche für
Woche, und die Liste aller Turniere im Adminbereich fasst jetzt 500
(`cloud.js`, `MAX_ALLE_TURNIERE`). Was eine Woche ausmacht:

    Spiele            fünf (Vorgabe im Adminbereich, 1 bis 10), dazu
                      vielleicht ein Bonusspiel
    Versuche          unbegrenzt, der beste zählt
    Aufgaben          für alle gleich
    Wertung           Wochenpunkte (wertung: "punkte")

**Wochenpunkte** (`turnier.js`, `gesamtwertung`): In jedem Spiel bekommt
der Beste 100 Punkte, alle anderen ihren Anteil an seiner Zahl, auf ganze
Punkte gerundet – und das wird über **alle** Spiele der Woche
zusammengezählt; ein ausgelassenes zählt 0. Bei fünf Spielen also bis 500.
Anders als Platz im Schnitt und Prozent im Schnitt: Dort zählt nur, was
jemand gespielt hat, und wer nur das eine Spiel spielt, das er am besten
kann, steht mit Ø 1 vorne. Im Wochencup lohnt sich jedes Spiel. Ein Tipp auf
einen Rang zeigt die Rechnung: «363 Punkte: 100 + 91 + 72 + 0 + 100».

**Das Bonusspiel** (nur, wenn es im Adminbereich eingeschaltet ist): ein
Spiel mehr, das erst später aufgeht – von selbst am Freitag um 18 Uhr,
einstellbar je Woche (Tag und Uhrzeit, Schweizer Zeit). Es zählt wie jedes
Spiel der Woche (bis 100). Bis dahin steht auf seiner Kachel, ab wann
(«Fr 18:00»), auf der Bühne ein Schloss, und die Datenbank nimmt keinen
Versuch an (`firestore.rules`, `darfBeginnen`; im Turnier als
`bonus: { spiel, abMs }`).

Dass es das Bonusspiel ist, steht immer da (seit dem 25. Dezember 2026;
vorher verschwand «Bonus» von der Kachel, sobald man gespielt hatte, und es
war nicht klar, woher plötzlich ein sechstes Spiel kam):

- **auf seiner Kachel** ein goldenes Etikett links oben, «Bonusspiel» (auf
  schmalen «Bonus», auf dem Handy als Streifen am unteren Rand) – vor seinem
  Beginn, offen und gespielt; rechts daneben wie überall der Platz, «offen»
  oder ab wann. Quer steht die Kachel ein wenig ab von den anderen
  (`arcadeBuehne`, `etikett`; `turnier.js`, `etikettFuer`);
- **über seinem Namen** «Bonusspiel am Wochenende» – beginnt es an einem
  anderen Tag, «Bonusspiel ab Mi 18:00» (`bonusZeile`); auf dem Handy quer
  neben dem Namen, sonst fehlt der Wertung der Platz;
- **im Fortschritt** für sich: «5 von 5 · Bonus offen», dann «5 von 5 +
  Bonus», mit einem Stern neben den Punkten; in den Balken der Rangliste ist
  sein Abschnitt abgesetzt;
- **im Fenster der Wertung** «Bonus» bei seinem Namen, in den Einzelheiten,
  unter «Spiele» und im Vergleich (`.tn-bonus`).

Geht es auf, während die Startseite offen ist, merkt sie es innert 15
Sekunden: Das Schloss verschwindet, die Kachel sagt «offen».

**Die Startseite** (`turnier.js`, `turnierSeite` mit `start`, aufgerufen
von `mini-games.js`, `baueUebersicht` über `wochencupStart`; der Kopf ist
`wochenKopf`, die Bühne `arcadeBuehne` mit `oberteil`, `voll` und
`kachelMarke`):

- Oben das Logo und rechts wie immer der Pokal (die Hall of Fame: die
  Gesamtwertung über alle Spiele), der Name und das Vollbild.
- **Der Kopf des Wochencups** – hochkant über dem Bild, quer daneben: die
  Woche («KW 49 · 30.11.–6.12.»), gross «Wochencup», wie lange noch (am
  Sonntag in Koralle: «Finaltag · noch 5 Std.») und wie viele Spiele man
  schon hat, mit einem Punkt je Spiel. Darunter **der Sieger der Woche
  davor**, mit Krone, die ganze Woche lang («Leo gewann KW 48 · 300
  Punkte»; ist die Woche vorbei, merkt ihn sich das Gerät). Seine Krone steht
  auch bei seinem Namen in der Wertung.
- **Eine andere Woche** (seit Dezember 2026): Die Seite einer Woche, die
  vorbei ist (`/turnier?t=woche-2026-49` – über «Deine Turniere», den
  Adminbereich oder einen alten Link), oder einer geplanten zeigt an der
  Stelle des Siegers gut sichtbar **«Zur aktuellen Woche · KW 50 ›»** – zur
  Startseite (`heimLink`). Und im Fenster der Wertung steht die laufende
  Woche vorne in der Leiste der Wochen («KW 50 · aktuell →», ein Link dorthin),
  dahinter alle Wochen bis zur ersten. Vorher zeigte die Leiste dort nur die
  Woche der Seite und die davor: In KW 49, der ersten, gab es gar keine
  Leiste und keinen Weg zurück.
- **Die Wertung** golden wie im Turnier: Pokal, die ersten drei, der eigene
  Platz. Ein Tipp öffnet sie ganz. Quer, wo Platz ist, steht daneben die
  Rangliste der ersten fünf (und man selbst), mit einem Balken je Spiel:
  wie nah am Besten jemand dort ist.
- **Die Bühne**: zuerst das erste Spiel, das man noch nicht gespielt hat
  (wer aus einem Spiel zurückkommt: dieses). Play spielt im Wochencup. Keine
  Uhr, die von selbst weiterblättert.
- **Unten alle Spiele der Woche** in einer Reihe über die ganze Breite,
  ohne Blättern (hochkant quadratisch, quer flach). Auf jeder Kachel der
  eigene Platz («2.», die ersten drei in Medaillenfarben), «offen», wo man
  noch nicht gespielt hat, und beim Bonusspiel ab wann.
- **Ganz unten, klein**: die Turniere, in denen man mitspielt, und die
  öffentlichen (wie bisher, nur als Pillen mit Namen) – und rechts «Alle 61
  Spiele»: das Regal, gleich über dieser Seite (siehe «Das Regal»).

**`/woche`** ist dieselbe Seite ohne den Pokal, ohne die Turniere und ohne
«Alle Spiele» – zum Weitergeben. Die Edge Function leitet `/woche` schon auf
dem Server auf `/turnier?t=woche-…` weiter (dort holt sie die Vorschau mit
dem Namen und den Spielen der Woche – jede Woche bekommt dafür eine
Beschreibung); ohne Netlify tut es 404.html im Browser. Die drei Stellen,
die die Woche rechnen (turnier.js, 404.html, Edge Function), hält
`npm run pruefen` zusammen: Für jeden Tag von 2026 bis 2033 müssen sie
dasselbe sagen wie ISO 8601. Wer über /woche kommt, kehrt aus den Spielen
dorthin zurück; sonst führt der Weg aus einem Spiel der Woche auf die
Startseite (`heimLink`, die Sitzung merkt sich `arcade.wochenseite`).

**Nach jeder Runde** im Wochencup steht unter dem Ergebnis, wo man in der
Woche steht – «Wochencup Platz 3», mit «↑2», wenn es aufwärts ging: zuerst
aus dem, was das Gerät weiss, dann aus der frischen Liste.

**Die Startseite liest die Woche zuerst einmal** (`wochencupStart`: läuft
einer?) und hört ihr danach zu (`cloud.js`, `turnierHoeren`). Bis zum
1. Dezember 2026 hing sie dabei bei «Das Turnier wird geladen …»: Der Strom
übergeht die erste Antwort aus Firestores Speicher und wartet auf den Server
– und liegt das Turnier schon im Speicher und sagt der Server dasselbe,
ändert sich nur die Herkunft, was Firestore ohne `includeMetadataChanges`
gar nicht meldet. Jetzt hört der Strom auch darauf (und gibt nur echte
Änderungen weiter), und die Startseite merkt sich, was sie gelesen hat, und
zeigt es sofort. Nachgestellt mit dem echten SDK gegen den Emulator: ohne
die Einstellung kam nur «aus dem Speicher», mit ihr auch «vom Server».

**Am Montag um 0:00** lädt eine offene Startseite neu – und steht in der
neuen Woche. Die Turniere einer Woche (die Hinweise unten, «Deine
Turniere») zeigen nie eine Woche: Sie hat ihren eigenen Platz.

**Im Adminbereich** ist der Wochencup der erste Bereich (`admin.js`,
`baueWochencup`):

- **Vorgaben**: Spiele je Woche (1 bis 10, Standard 5; `config/miniGames`,
  Feld `wochencup.anzahl`, `cloud.js`, `wochencupVorgaben`).
- **Der Plan**: die laufende Woche und die nächsten acht – je die Spiele als
  Bildchen, ob sie läuft, geplant oder ausgesetzt ist, wer vorne liegt.
  «Spiele ändern» (nach Tier, wie im Turnierformular), «Neu würfeln»,
  «Reihenfolge», «Bonusspiel» (Spiel, Tag, Uhrzeit), «Aussetzen» (dann zeigt
  die Startseite in dieser Woche alle Spiele wie früher) und «Öffnen».
- **Jedes Spiel darf in den Wochencup**, auch eines, das im Bereich «Spiele»
  noch nicht angehakt ist (seit dem 25. Dezember 2026; vorher standen unter
  «Spiele ändern» und «Bonusspiel» nur die freigeschalteten). Dort steht dann
  «nicht freigeschaltet» dabei (`NICHT_FREI`). In seiner Woche spielen es alle;
  unter «Alle Spiele» und in der Hall of Fame fehlt es, bis es angehakt ist.
  Von selbst vorgeschlagen («Neu würfeln», neue Wochen) werden weiterhin nur
  freigeschaltete.
- **Die Reihenfolge** (seit Dezember 2026): «Reihenfolge» öffnet die Spiele
  der Woche als Liste mit Bildchen – am Griff ⠿ ziehen (Maus oder Finger)
  oder mit ↑ ↓ je einen Platz weiter (auch mit der Tastatur; der Fokus
  wandert mit). «Speichern» schreibt sie in `t.spiele`, und so stehen die
  Spiele auf der Startseite, auf /woche und in der Wertung. Das Bonusspiel
  kommt immer zuletzt (`wochenTurnier`). Die Reihenfolge geht, bis die Woche
  vorbei ist – auch wenn schon gespielt wurde: An den Einträgen ändert sie
  nichts. «Spiele ändern» lässt sie stehen; was neu dazukommt, steht
  dahinter.
- **Von selbst angelegt**: Fehlt die laufende Woche oder eine der nächsten
  drei, legt der Adminbereich sie beim Öffnen an, mit einem Vorschlag
  (`wochenVorschlag`): keines der Spiele aus den vier Wochen davor und
  danach, ein neues Spiel (SEIT in mini-games.js, zwei Wochen), dann die
  Favoriten aus TTop, Tier Neu Fertig und Tier 1 – und jeder Bereich zuerst einmal. Spiele in Tier Neu,
  EDIT oder DEL kommen dabei nie vor, auch nicht als neues Spiel. So gibt es keine
  Woche ohne Wochencup, solange hier alle paar Wochen jemand vorbeischaut.
- **Gesperrt ab der ersten Runde**: Hat jemand in einer Woche gespielt,
  bleiben ihre Spiele, wie sie sind – sonst hingen Einträge an Spielen, die
  nicht mehr dazugehören. Das Bonusspiel lässt sich trotzdem noch
  dazunehmen und verschieben, wegnehmen nur, solange es niemand gespielt
  hat.
- **Frühere Wochen**: die letzten acht mit ihrem Sieger.

Unter «Turniere» stehen die Wochen nicht; im Filter «Im Turnier» schon.

## Multiplayer

Alle zur selben Zeit im selben Level: `/live`. Angelegt wird er im
Adminbereich – «Neuer Multiplayer» neben «Neues Turnier» (`/live?neu`) –,
und wer ihn anlegt, leitet ihn und spielt auf demselben Gerät mit.

**Sichtbar.** Beim Anlegen (und in der Lobby noch umzustellen):

- **Nur mit Einladungslink** (Voreinstellung): Er steht nirgends in der
  App. Wer mitspielt, bekommt den Link (`/live?code=K7QMX2PA9Z`) – zehn
  Zeichen, nicht zu erraten. Einen Code zum Abtippen gibt es nicht mehr.
- **Für alle**: Auf der Startseite erscheint oben «Multiplayer» mit dem
  roten Punkt – solange er offen ist, für jeden, der gerade die App offen
  hat (die Startseite fragt alle 20 Sekunden nach, `liveOffen` in der
  Realtime Database, ohne SDK). Ein Tipp, und man ist in der Lobby. Sind
  mehrere offen, führt er nach `/live`, wo sie zur Wahl stehen. Gehört er zu
  einem Turnier, steht er auch auf der Turnierseite.

Ohne Nachzügler verschwindet der Knopf mit dem Start der ersten Runde,
sonst mit dem Podest. Was länger als einen halben Tag offen steht, hat
jemand zu schliessen vergessen – das zeigt die Startseite nicht mehr.

Die Multiplayer, die auf einem Gerät angelegt wurden, stehen im
Adminbereich unter «Neuer Multiplayer» – mit «Öffnen» und dem Link, solange
es sie gibt. Einer nur mit Link ginge sonst mit dem Tab verloren.

**Anlegen.** Ein Name, das Programm (Spiele in ihrer Reihenfolge, je 1–5
Runden und 0–2 Übungsrunden) und die Einstellungen. In der Wahl der Spiele
stehen sie in Gruppen nach Tier (TTop zuoberst, dann Neu und Tier 1, die Einteilung aus dem
Adminbereich) und in jeder Gruppe nach dem Alphabet:

| Einstellung | Auswahl |
|---|---|
| Sichtbar | nur mit Einladungslink oder für alle |
| Zeitlimit je Runde | ohne, 30 s, 1, 1½, 2, 3, 5 Minuten |
| Punkte je Runde | Platzpunkte 10 · 8 · 6 · 5 · 4 · 3 · 2 · 1 (dahinter je 1) oder Prozent vom Besten |
| Level | jede Runde ein neues oder alle Runden eines Spiels gleich – immer für alle dasselbe |
| Countdown | 3, 5 oder 10 Sekunden |
| Nach jeder Runde | die Leitung drückt «Weiter» oder automatisch nach 15 Sekunden |
| Finale doppelt | das letzte Spiel zählt doppelt |
| Zwischenstand | nach jeder Runde zeigen oder bis zum Schluss verdeckt |
| Nachzügler | dürfen ab der nächsten Runde mitspielen, oder nur bis zum Start |
| Die anderen live im Bild | in den zwölf Spielen mit Figur: die anderen als Geister, oder nicht |

Ein Programm lässt sich als Vorlage speichern (auf dem Gerät, das leitet);
das zuletzt benutzte steht beim nächsten Mal schon da.

**Die Lobby.** Der Link (kopieren, teilen), wie man hineinkommt, und wer da
ist (grüner Punkt, solange die Verbindung steht). Die Leitung spielt selbst
mit – auf demselben Gerät.

**Eine Runde.** «Start» schreibt, welche Runde mit welcher Saat ab wann
läuft – zur Serverzeit. Jedes Gerät, das dabei ist, öffnet das Spiel in
einem Rahmen über der Seite (`/turmbau?live=K7QMX2PA9Z&nr=0`, `live-spiel.js`).
Dort zählt eine Tafel herunter, Eingaben sind gesperrt, und gestartet wird
nicht auf einen Tipp, sondern zur Serverzeit – jedes Gerät rechnet sie in
seine eigene Uhr um. Im Browser-Test liegen vier Geräte dabei unter zehn
Millisekunden auseinander. Die Tafel einer Übung sagt nur «Übungsrunde»
(oder «Übungsrunde 1 von 2»). Oben stehen alle mit ihren Punkten und die
Zeit. Wer ausscheidet, schaut eine Sekunde später den anderen zu (siehe
Zuschauen); spielt niemand mehr, steht da, wie es bei den anderen steht.

Wer den Finger schon im Countdown aufs Bild legt, hält ihn beim «Los!» für
das Spiel: Die Sperre merkt sich jeden Finger (und jede Taste), der vor dem
Start herunterkommt und noch liegt, und reicht ihn beim Start als
`pointerdown` an derselben Stelle nach (`reicheGehaltenNach`). Vorher
verschluckte sie ihn – im Tunnelflug sank das Flugzeug ohne Schub, im
Slalom fuhr der Fahrer geradeaus in den Wald, obwohl gedrückt war. Ein Tipp,
der im Countdown schon wieder oben ist, kommt nicht nach. Das gilt nur in
den Spielen, in denen der Finger gehalten wird (Schub, Lenken, Festhalten) –
das Spiel sagt es beim Aufbau der Bühne (`live: { …, halten: true }`). Wo
ein Druck eine Tat ist (im Turmbau fällt der Block, im Schwerkraft-Läufer
kippt die Schwerkraft), löst ein Daumen, der im Countdown auf dem Bild
ruht, beim «Los!» nichts aus. Die
Runde endet, wenn alle fertig (oder weg) sind oder die Zeit um ist; die
Leitung kann sie auch von Hand beenden – mit dem Knopf «Leitung» über dem
Spiel, auch beim Zuschauen, oder mit «Runde jetzt beenden» auf ihrer Tafel.

**Weg** ist, wer die Verbindung verliert – oder wer schweigt. Solange das
Spiel im Bild ist und läuft, meldet es sich alle drei Sekunden, auch ohne
neue Punkte (`live-spiel.js`, Lebenszeichen; am Bild aufgehängt, nicht an
einer Uhr, denn Zeitgeber laufen in verdeckten Tabs weiter). Wer zwölf
Sekunden lang schweigt – Bildschirm aus, App im Hintergrund, ein vergessenes
zweites Fenster –, steht bei den anderen als «weg», und die Runde wartet
nicht auf ihn (`live.js`, `WEG_MS`). Ohne das hing eine Runde ohne Uhr
(Brückenbauer, Turmbau …) ewig: Die Verbindung eines gesperrten Handys
steht oft noch minutenlang, sein Spiel aber läuft nicht weiter, und alle
anderen sassen vor «spielt noch». Kommt er zurück, solange die Runde noch
läuft, spielt er weiter; gewertet wird, was er zuletzt gemeldet hat.

**Jedes Spiel** gibt der Bühne dafür mit (`game-shell.js`,
`mount({ live: { los, stopp, zuschauen } })`), wie die Runde ohne Tipp
beginnt, wie sie endet, wenn die Zeit des Abends um ist, und – wo man
ausscheidet – wie es einem anderen zuschaut. Eine Runde gibt es nur einmal –
kein «Noch einmal», kein Weg hinaus ausser über den Multiplayer.

**Die anderen im Bild.** In den achtzehn Spielen mit Figur (Lianenschwung,
Tunnelflug, Drift-Rennen, Planetenhüpfer, Mondlandung, Schwerkraft-Läufer,
Hügelflieger, Windschichten, Slalom, Froschsprung, Seiltänzer, Heisser Draht,
Ball hochhalten, Turmspringen, Fallschirm, Fledermaus, Zeitlupen-Ninja,
Freitaucher)
misst jedes Gerät dreissigmal je Sekunde, wo seine Figur ist, und schickt
das zehnmal je Sekunde hinaus (`lage`): die neueste Probe in `t`, `a`, `b`,
`c`, `p`, die zwei davor als kurzer Text in `v` («Abstand,a,b,c,p;…»). So
sehen die anderen jede Bewegung so fein wie im Replay, und die Datenbank
trägt etwa ein Drittel mehr als vorher, nicht das Dreifache – sie rechnet
nach Datenmenge, und jede Lage geht an jedes Gerät der Runde. Ein Gerät mit
einer älteren Fassung lässt `v` einfach liegen. Die anderen laufen als
Geister mit – wer vorne liegt in Gold –,
gebaut auf denselben Geistern wie in der Hall of Fame (`geist.js`): Statt
einer Aufzeichnung beantwortet der Live-Strom die Frage «wo ist er zur Zeit
t» (`live-spiel.js`, `liveLauf`).

Und zwar nicht für «jetzt»: Bis eine Lage da ist, vergeht eine Zehntelsekunde
oder zwei, und wer den anderen jetzt zeigen will, muss raten, wo er
inzwischen ist – und springt zurück, wenn die nächste Lage etwas anderes
sagt. So ruckelte es. Jedes Gerät zeigt jeden anderen deshalb gerade so weit
zurück, dass fast immer die Lage danach schon da ist, und dazwischen läuft
eine weiche Kurve (kubisch, durch jede Probe, ohne über sie
hinauszuschiessen). Wie weit zurück, misst es selbst, je Spieler: bei jeder
neuen Lage, wie alt die bis dahin neueste schon war – meist eine
Fünftelsekunde. Der Verzug ändert sich nur langsam (höchstens 8 % schneller
oder langsamer); kommt eine Lage doch zu spät, geht es kurz in der alten
Richtung weiter, und was die Lage dann noch korrigiert, verschwindet in
einer Zehntelsekunde statt in einem Sprung. In den Spielen, in denen `c` ein
Winkel ist (`ANSEHBAR`, `winkel`), dreht sich die Figur dabei mit, statt zu
springen. Der Browser-Test misst, wie stark sich das Tempo eines Geists von
Bild zu Bild ändert, und lässt höchstens 0,3 px/ms zu (gemessen: 0,06 bis 0,13).

**Zuschauen.** Wer ausgeschieden ist, sieht eine Sekunde später dem zu, der
vorne liegt und noch spielt: Die Kamera folgt seiner Figur, sein Name steht
auf einem Schild daran, die anderen fliegen als Geister mit. Oben lässt sich
jeder antippen, der noch spielt; ist der, dem man zuschaut, fertig, geht es
zum nächsten. Dasselbe Abspielen wie bei den besten Läufen
(`zuschauenStarten`, die dritte Andockstelle `live.zuschauen`) – um den
Verzug dessen zurück, dem man zuschaut, und noch eine Zehntelsekunde dazu,
damit die Kamera ruhig bleibt. Der Planetenhüpfer stellt dabei die Uhr seiner
Planeten nach der Zeit, die gerade im Bild ist.

In den Spielen ohne Figur (Turmbau, Brückenbauer, Drehscheibe,
Kacheln-Knobeln, Fischteich, Heizer, Zahlengleis, Jongleur, Holzfäller) gibt es nichts, dem eine
Kamera folgen könnte – dort baut das Spiel des Zuschauers nach, was der
andere tut. Jedes Gerät meldet dafür seine Züge (`live-spiel.js`, `zug`):
sofort, nicht im Takt, und immer mit dem ganzen Stand in `a`, `b`, `c` – wie
viele Blöcke und wo der oberste liegt, wann der Balken kippt und wie lang er
ist, wo ein Pfeil steckt, welche Kacheln und Fische gefunden sind, wie die
Kessel stehen, wo die Lok hält. Was zwischen zwei Zügen geschieht, rechnet
der Zuschauer selbst: Die Welt kommt aus derselben Saat, der Block fällt,
der Arbeiter geht, die Scheibe dreht sich, die Kessel leeren sich (als
Formel, also genau wie beim anderen). Wer erst später zuschaut oder oben
einen anderen antippt, sieht in einem Augenblick alles bis jetzt, ohne
Fallen und Gehen; dafür behält jedes Gerät alle Proben der Runde. Was im
Bild steht, prüft `scripts/check-zuschauen.mjs`: Am Schluss ist es Block
für Block, Pfeil für Pfeil dasselbe wie beim anderen. Auch die Fische
schwimmen seit Dezember 2026 bei jedem Zuschauer dieselben Bahnen (aus Saat
und Uhr, `fischteich.js`) – und welche gefangen sind, ist dasselbe. Das Zahlengleis kennt kein Ausscheiden, aber wer seine zehn Zahlen
schneller hat, schaut den anderen bei ihren zu. Bei «Blätter im Strom»
enden alle zugleich. Die Leitung beendet die Runde auch beim Zuschauen
über ihren Knopf «Leitung».

Wer in einer Runde nicht mitspielt (ein Nachzügler), kann von Anfang an
zuschauen («Zuschauen», oben «Schliessen»).

**Das Grossbild** (`/live?code=K7QMX2PA9Z&gross`, der Link steht in der
Lobby der Leitung) ist für Fernseher und Beamer: Es tritt nicht bei, zeigt
alles grösser – in der Lobby den Link zum Abschreiben – und schaut in jeder
Runde, der sich zuschauen lässt, von selbst dem zu, der vorne liegt.

**Die Auswertung.** Rundenpunkte, Zwischenstand, was als Nächstes kommt;
«Weiter», «Runde wiederholen» (sie beginnt bei null), «Multiplayer beenden». Gleich
viele Punkte heisst derselbe Platz. Gerechnet wird nichts in der Datenbank:
Jedes Gerät rechnet aus denselben Punkten dasselbe.

**Die Hall of Fame** bekommt jede zählende Runde wie eine gewöhnliche – mit
Namen, Rekord und Aufzeichnung. Übungsrunden nicht. Ein Versuch in einem
Turnier ist eine Live-Runde nie.

**Am Schluss** das Podest und der Endstand. «Multiplayer abschliessen»
löscht ihn aus der Datenbank; wer noch zuschaut, behält das Podest auf dem
Schirm.

**Mit einem Turnier.** Beim Anlegen lässt sich ein Turnier wählen (oder im
Adminbereich beim Turnier «Multiplayer» antippen – dann ist es schon
gewählt, und seine Spiele stehen im Programm) und wie der Multiplayer dort
zählt: wie ein Spiel, doppelt, dreifach oder gar nicht. Solange er offen
ist, steht auf der Turnierseite oben «Multiplayer läuft» mit dem Weg hinein,
beim ersten Mal auch in einem Fenster, und in den Spielen des Turniers als
Band unten (`turnierLive/<turnier>` in der Realtime Database, gelesen ohne
SDK) – auch wenn er nur mit Link offen ist: Wer im Turnier spielt, soll ihn
sehen. «Nur mit Link» nimmt ihn dann nur von der Startseite. «Ins Turnier
eintragen und abschliessen» schreibt den Endstand nach
`miniTurniere/<id>/live/<code>-<zeit>` (die ersten vier Zeichen des Codes);
in der Gesamtwertung ist er eine eigene Spalte, mal sein Gewicht – bei der
Platzziffer zählt der Platz im Multiplayer, bei «Prozent vom Besten» der
Anteil an seiner höchsten Punktzahl. Wer ihn verpasst hat, steht dort hinter
dem Letzten, wie bei einem ausgelassenen Spiel. Im Fenster der Gesamtwertung
steht jeder Multiplayer mit seinem Endstand.

**Nur im Multiplayer.** Ein Turnier mit dem Haken «Nur im Multiplayer
spielen» kennt keine Versuche: Die Spiele stehen da, aber gespielt wird nur
in seinen Multiplayern (die Regeln lassen keinen Versuch beginnen), und die
Gesamtwertung zählt nur sie.

## Die Spiele zu zweit

Spiele zum Spielen zu zweit – gegen den Computer oder live, jede auf ihrem
Gerät:

| Spiel | Seite | Skript |
|---|---|---|
| Viererreihe | `/viererreihe` | `viererreihe.js`, `viererreihe-ki.js` |
| Tic Tac Toe | `/tictactoe` | `tictactoe.js` |
| Schiffe versenken | `/schiffe` | `schiffe.js` |
| Käsekästchen | `/kaesekaestchen` | `kaesekaestchen.js` |
| Mühle | `/muehle` | `muehle.js` |
| Schach | `/schach` | `schach.js` |
| Paare finden | `/paare` | `paare.js` |
| Farbcode knacken | `/farbcode` | `farbcode.js` |
| Blitzpaar | `/blitzpaar` | `blitzpaar.js` |
| Schatzkarte & Kompass | `/schatzkarte` | `schatzkarte.js` |
| Malen und Raten | `/malen` | `malen.js` |
| Wackelturm zu zweit | `/wackelturm` | `wackelturm.js` |
| Zwillings-Labyrinth | `/zwillinge` | `zwillinge.js` |
| Bohnen säen | `/bohnen` | `bohnen.js` |
| Wolf und Schafe | `/wolf` | `wolf.js` |
| Rate-Tier | `/ratetier` | `ratetier.js` |
| Brückenschlag | `/brueckenschlag` | `brueckenschlag.js` |
| Steine kippen | `/kippen` | `kippen.js` |
| Rechenduell | `/rechnen` | `rechnen.js` |
| Leiterspiel | `/leiter` | `leiter.js` |
| Baumeister | `/baumeister` | `baumeister.js` |
| Echo-Duett | `/echo` | `echo.js` |
| Kanu zu zweit | `/kanu` | `echtzeit.js`, `kanu.js` |
| Weichensteller | `/weichensteller` | `echtzeit.js`, `weichensteller.js` |
| Raumschiff-Crew | `/raumschiff` | `echtzeit.js`, `raumschiff.js` |
| Gemüsegarten | `/garten` | `garten.js` |
| Einhorninsel | `/einhorninsel` | `echtzeit.js`, `einhorninsel*.js` |

Keine Spiele der Tabelle – sie haben keine Bestenliste, weil es keine eine
Zahl gibt, bei der grösser besser wäre, und sie laufen nicht auf der
gemeinsamen Bühne, sondern im Rahmen `zwei.js` (siehe unten). Was hier über
Viererreihe steht – wo es steht, das Duell, das Turnier –, gilt für jedes
Spiel zu zweit.

Viererreihe: gleiche Regeln wie das bekannte Brettspiel, eigener Name,
eigenes Aussehen: ein violettes Brett, Steine in Koralle und Gold.

**Wo es steht.** Im Adminbereich steht es unter den fünf Tiers in einem
eigenen Bereich «2 Spieler» – bei den Spielen und im Turnierformular, je mit
Haken und ▶ zum Ausprobieren (`admin.js`, `zweiZeile`; die Liste der Spiele
zu zweit: `mini-games.js`, `ZWEI_SPIELER`).

- **Im Turnier**: angehakt im Turnierformular (die Liste `zweiSpieler` in
  `miniTurniere`; ein Turnier von vorher trägt `viererreihe: true`, das gilt
  weiter), steht es im Turnier als grosse Karte (`mini-games.js`,
  `zweiKachel`). Hat das Turnier auch Spiele allein, steht oben ein Register
  mit zwei Reitern (`turnier.js`, `reiterZeichnen`): «👤 Allein» zeigt die
  Bühne mit den Spielen allein und ihren Listen, «👥 Zu zweit» nur die
  Spiele zu zweit – statt der Bühne als Raster grosser Karten, auf dem
  Tablet quer drei nebeneinander (gut 400 px breit statt 180 in der Zeile),
  hochkant zwei, auf dem Handy eine. Neben jedem Reiter steht, wie viele
  Spiele darunter sind. Welcher Reiter offen ist, merkt sich das Gerät je
  Turnier (`tn.reiter.<turnier>`); zuerst ist es «Allein». Auf dem Handy
  quer steht das Register in der Kopfzeile, nur mit Bild und Zahl. Hat das
  Turnier sonst kein Spiel – mit einem Spiel zu zweit darf es das –, stehen
  die Karten ohne Register statt der Bühne.
  Gedacht für ein Turnier nur mit Link, etwa für Geschwister, jede auf ihrem
  Tablet: Die Turnier-App lässt Viererreihe aus dem Turnier zu (`turnier.js`,
  `heim`), jede Adresse der Seite behält `?turnier=`, und der Weg zurück
  führt ins Turnier.
- **In der Hall of Fame**: angehakt bei den Spielen (`config/miniGames`,
  `zweiSpieler` – neben `spiele`, nicht darin: keine Bestenliste), steht es
  vorne in der Zeile der Startseite. Nicht angehakt steht es dort nicht. Wer
  die Adresse kennt, kann es trotzdem öffnen; dann gibt es Link und Code,
  aber keine Liste der Wartenden.

Aus dem Adminbereich ausprobiert (▶, `?von=admin`) behält jede Adresse der
Seite `von=admin`, damit der Weg zurück das Fenster schliesst.

Sieben Spalten, sechs Reihen. Wer dran ist, tippt auf eine Spalte, und der
Stein fällt hinter der Platte hinunter (eine Maske mit Löchern,
`styles.css`, `.vr-platte`). Wer zuerst vier gleiche in einer Reihe hat –
waagrecht, senkrecht oder schräg –, gewinnt: Die vier tragen einen Ring, die
anderen treten zurück, Konfetti und ein Ton. Der zuletzt gesetzte Stein trägt
einen Punkt, damit man sieht, wohin das Gegenüber gesetzt hat. Am Computer
geht es auch mit den Pfeiltasten und 1–7.

**Gegen den Computer** (`?gegen=leicht|einfach|mittel|schwer`), die Stufen
für Kinder gemacht (`viererreihe-ki.js`):

| Stufe | Was der Computer tut |
|---|---|
| Ganz leicht | setzt irgendwohin und nimmt einen fertigen Vierer fast nie – für eine Fünfjährige |
| Einfach | setzt meist irgendwohin (die Mitte etwas öfter), nimmt einen fertigen Vierer nur jedes zweite Mal, hält eine Drohung selten auf |
| Mittel | gewinnt fast immer, wenn es geht, hält meist dagegen, legt nie einen Stein, über dem du gleich gewinnst; sonst zwei Züge voraus oder irgendwohin |
| Schwer | Negamax mit Alpha-Beta und Gedächtnis, so tief es in gut einer halben Sekunde geht (meist zehn Züge und mehr) |

Geeicht an nachgemachten Kindern. Eines von sieben bis neun Jahren (sieht
den eigenen Vierer meist, eine Gefahr oft, denkt manchmal zwei Züge voraus)
gewinnt gegen «Einfach» acht bis neun von zehn Partien, gegen «Mittel» zwei
bis vier, gegen «Schwer» so gut wie keine. Eines von fünf Jahren (sieht den
eigenen Vierer jedes zweite Mal, eine Gefahr selten) gewinnt gegen «Ganz
leicht» acht von zehn, gegen «Einfach» nur jede zweite. Die erste Partie
beginnst du, danach wechselt es. Die Bilanz je Stufe steht auf dem Gerät
(`viererreihe.bilanz`). Ohne Netz geht das alles auch.

**Tic Tac Toe** (`tictactoe.js`): neun Felder in derselben violetten Platte,
Kreuz in Koralle für den, der eröffnet, Kreis in Gold – wie mit dem Stift
gezogen. Wer zuerst drei in einer Reihe hat, gewinnt; eine Linie geht durch
die drei. Ein Zug ist die Nummer des Feldes (0–8, zeilenweise), die Partie
also ein Text wie «40812». Am Computer geht es mit den Pfeiltasten und 1–9.

| Stufe | Was der Computer tut |
|---|---|
| Ganz leicht | setzt irgendwohin und lässt eine fertige Reihe fast immer liegen |
| Einfach | nimmt eine fertige Reihe meist, hält eine Drohung manchmal auf, sonst irgendwohin |
| Mittel | gewinnt und hält auf, wann immer es geht; sonst die Mitte, dann Ecken, ab und zu irgendwohin – mit einer Zwickmühle zu schlagen |
| Schwer | rechnet jede Partie zu Ende (Minimax) und verliert nie – ein Unentschieden ist schon ein Erfolg |

Geeicht an denselben nachgemachten Kindern: Eines von fünf Jahren gewinnt
gegen «Ganz leicht» sieben von zehn Partien, eines von sieben gegen
«Einfach» jede zweite; gegen «Mittel» gewinnen auch Neunjährige nur jede
siebte bis achte Partie, spielen aber oft unentschieden. Bilanz:
`tictactoe.bilanz`.

**Schiffe versenken** (`schiffe.js`): zwei Meere, 8 × 8 Felder, vier
Schiffe (vier, zweimal drei, zwei Felder lang), gerade und ohne sich zu
berühren, auch nicht über Eck. Zuerst versteckt jede ihre Flotte: Ein Tipp
wählt ein Schiff, ein Tipp ins Wasser fährt es dorthin, ein zweiter Tipp
aufs Schiff dreht es; «Neu verteilen» würfelt alles neu, «Fertig!» meldet
bereit (`Ba`, `Bb`). Dann wird geschossen: «Wasser» – der andere ist dran;
«Treffer» oder «Versenkt» – nochmal. Um ein versenktes Schiff herum ist
sicher Wasser; das ist blass markiert und lässt sich nicht beschiessen. Wo
gerade etwas geschieht, ist das Meer gross, das andere halb so gross
darunter (hochkant) oder daneben (quer).

Quer auf Tablet und Computer (ab 5 : 4 und mindestens 561 px hoch) steht
das Spiel in zwei Spalten: links die Meere nebeneinander – beim Verstecken
das eigene Meer und daneben der Hinweis, «Neu verteilen» und «Fertig!» –,
rechts die Namen, der Satz und «Neu anfangen» / «Stufe». Bis November 2026
stand auch dort alles untereinander in einer Spalte von 760 px: Auf einem
Tablet quer (1280 × 800) lag «Fertig!» unter dem Bildrand, beim Schiessen das
zweite Meer fast ganz.

Das Geheimnis bleibt auf dem Gerät: Die Flotte steht nur in dessen Speicher
(`schiffe.flotten`, je Raum, Partie und Platz), nicht in der Datenbank. Auf
einen Schuss (`S27`) antwortet das beschossene Gerät von selbst (`auto` im
Rahmen): `W`, `T` oder `V26,27,28` – das ganze versenkte Schiff, damit der
andere es sieht. Die Regeln (`darf`) lassen «versenkt» nur für ein gerades
Schiff aus lauter Treffern zu, und nur so oft, wie es Schiffe dieser Länge
gibt. Fehlt die Flotte auf dem Gerät (anderes Tablet, Speicher gelöscht),
legt es sich eine hin, die zu allen bisherigen Antworten passt, und spielt
mit der weiter. Wer alles versenkt hat, zeigt am Ende seine Flotte
(`Z0,1,2,3;…`): Der andere sieht, wo die Schiffe lagen. Gegen den Computer
liegt dessen Flotte in der Saat der Partie.

| Stufe | Was der Computer tut |
|---|---|
| Ganz leicht | schiesst irgendwohin, sucht nach einem Treffer nur selten daneben |
| Einfach | sucht nach einem Treffer oft rundherum, sonst irgendwohin |
| Mittel | sucht nach einem Treffer fast immer rundherum, folgt meist einer Reihe von Treffern, lässt das Wasser um versenkte Schiffe oft aus |
| Schwer | zählt, wo die übrigen Schiffe noch liegen können, und schiesst dorthin, wo es am wahrscheinlichsten ist – im Mittel braucht er 24 Schüsse für alle zwölf Schiffsfelder |

Geeicht an nachgemachten Kindern: Eines von fünf Jahren gewinnt gegen «Ganz
leicht» sieben von zehn Partien, eines von sieben gegen «Einfach» sechs von
zehn, gegen «Mittel» drei; eines von neun (folgt Reihen, kennt das Wasser um
versenkte Schiffe) gegen «Mittel» gut jede zweite, gegen «Schwer» jede
siebte. Bilanz: `schiffe.bilanz`.

**Käsekästchen** (`kaesekaestchen.js`): 5 × 5 weisse Punkte auf dunklem
Violett, also 4 × 4 Kästchen und 40 Striche. Abwechselnd zieht jede einen
Strich; wer die vierte Seite eines Kästchens zieht, bekommt es (es färbt
sich und trägt ihren Stein) und zieht nochmal. Sind alle Striche gezogen,
gewinnt, wer mehr Kästchen hat; acht zu acht ist unentschieden. Über dem
Feld steht, wie viele Kästchen jede hat. Ein Zug ist die Nummer des
Strichs (0–19 waagrecht, 20–39 senkrecht), durch Punkte getrennt.

| Stufe | Was der Computer tut |
|---|---|
| Ganz leicht | zieht irgendwo und lässt ein fertiges Kästchen meist liegen |
| Einfach | nimmt ein Kästchen meist, passt manchmal auf, keine dritte Seite hinzulegen |
| Mittel | nimmt fast jedes Kästchen, legt meist keine dritte Seite hin und gibt dann oft die kürzeste Kette her |
| Schwer | nimmt jedes Kästchen, legt keine dritte Seite hin, solange es geht – und rechnet das Ende ganz durch, sobald noch 15 Striche frei sind (wer wann eine Kette hergeben muss; dauert höchstens ein paar Hundertstel) |

Geeicht an nachgemachten Kindern: Eines von fünf Jahren gewinnt gegen «Ganz
leicht» fast neun von zehn Partien, eines von sieben gegen «Einfach» jede
zweite, gegen «Mittel» jede siebte (und spielt manchmal unentschieden);
eines von neun gegen «Mittel» vier von zehn, gegen «Schwer» kaum eine.
Bilanz: `kaesekaestchen.bilanz`.

**Mühle** (`muehle.js`): drei Quadrate mit 24 Punkten auf dunklem Violett,
je neun Steine. Zuerst setzt jede abwechselnd einen Stein auf einen freien
Punkt – was noch zu setzen ist, liegt als Reihe über und unter dem Brett,
die eigenen unten. Dann zieht jede einen Stein entlang einer Linie zum
freien Nachbarpunkt (antippen, dann das Ziel; Ringe zeigen, wohin es
geht); wer nur noch drei Steine hat, darf springen. Drei in einer Reihe
sind eine Mühle: Dann tippt man einen Stein des anderen an, er pocht rot,
und er kommt weg – nicht aus einer Mühle, ausser alle stehen in Mühlen.
Wer nur noch zwei Steine hat oder nicht mehr ziehen kann, hat verloren; 60
Züge ohne Nehmen sind unentschieden. Ein Zug: `12` (setzen), `3-11`
(ziehen), mit `x5` dahinter, wenn dabei Stein 5 genommen wird.

| Stufe | Was der Computer tut |
|---|---|
| Ganz leicht | setzt und zieht irgendwohin, schliesst eine Mühle nur selten |
| Einfach | schliesst eine Mühle oft, denkt manchmal einen Zug voraus |
| Mittel | denkt meist zwei Züge voraus (Mühlen, halbe Mühlen, Beweglichkeit), greift aber jeden vierten Zug daneben |
| Schwer | denkt so weit voraus, wie es in gut einer halben Sekunde geht (Alpha-Beta, meist vier bis sechs Züge) |

Geeicht an nachgemachten Kindern (Mischungen der Stufen): Eines von fünf
Jahren gewinnt gegen «Ganz leicht» sieben von zehn Partien, eines von
sieben gegen «Einfach» jede zweite, eines von neun gegen «Mittel» gut vier
von zehn. Bilanz: `muehle.bilanz`.

**Schach** (`schach.js`): mit allen Regeln – Rochade, en passant,
Umwandlung (eine kleine Wahl: Dame, Turm, Läufer, Springer), Schach, Matt,
Patt; unentschieden auch bei zu wenig Material, nach 50 Zügen ohne Schlagen
oder Bauernzug und bei dreimal derselben Stellung. Wer eine Partie beginnt,
spielt Weiss; die Farben der App bleiben (Koralle für a, Gold für b), und
die eigenen Figuren stehen immer unten. Die Figuren sind Schriftzeichen
(♚♛♜♝♞♟, immer die gefüllten, mit Textdarstellung erzwungen), gefärbt und
mit dunklem Rand. Tippt man eine eigene Figur an, zeigen Punkte, wohin sie
darf, Ringe, wo sie schlägt; der König im Schach glüht rot, der letzte Zug
ist hervorgehoben, am Rand stehen Ziffern und Buchstaben, darüber und
darunter die geschlagenen Figuren. Ein Zug wie im Schachcomputer: `e2e4`,
`e7e8q`. Einen Helfer zum Lernen gibt es noch nicht.

| Stufe | Was der Computer tut |
|---|---|
| Ganz leicht | zieht irgendwohin, schlägt manchmal |
| Einfach | schaut einen Zug weit, greift aber oft daneben |
| Mittel | schaut zwei Züge weit und rechnet Schlagabtausche zu Ende |
| Schwer | schaut so weit, wie es in knapp einer Sekunde geht (Alpha-Beta, Figurentabellen, Schlagabtausche) |

Der Zuggenerator rechnet die bekannten Perft-Zahlen genau nach (vom Start
bis Tiefe 4, «Kiwipete» und weitere Prüfstellungen). Bilanz:
`schach.bilanz`.

**Paare finden** (`paare.js`, die Art Memory): 24 Karten, zwölf Tierpaare
(Hund, Katze, Hase, Fuchs, Bär, Panda, Frosch, Affe, Löwe, Schwein, Kuh,
Huhn – als Emoji), hochkant 4 × 6, quer 6 × 4. Wer dran ist, deckt zwei
Karten auf (sie drehen sich um); ein Paar gehört ihr, trägt ihre Farbe,
und sie darf nochmal; sonst bleiben die beiden kurz offen (roter Rand,
einen Moment lang ist alles gesperrt) und die andere ist dran. Mehr Paare
gewinnt, sechs zu sechs ist unentschieden. Wie die Karten liegen, kommt aus
der Saat der Partie – beide Geräte mischen gleich. Ein Zug ist die Nummer
einer Karte.

| Stufe | Was der Computer tut |
|---|---|
| Ganz leicht | merkt sich eine aufgedeckte Karte nur selten |
| Einfach | merkt sich etwa jede zweite |
| Mittel | merkt sich die meisten, vergisst aber, was lange her ist |
| Schwer | vergisst nichts |

Geeicht an nachgemachten Kindern (die sich auch einiges merken): Eines von
fünf Jahren gewinnt gegen «Ganz leicht» fast neun von zehn Partien, eines
von sieben gegen «Einfach» gut sechs, eines von neun gegen «Mittel» gut
vier. Bilanz: `paare.bilanz`.

**Farbcode knacken** (`farbcode.js`, die Art Mastermind): Jede versteckt
einen Code aus vier Farben (von sechs: Rot, Orange, Gelb, Grün, Blau, Lila);
eine Farbe darf mehrmals vorkommen, auch viermal – 1296 mögliche Codes.
Eingeben: eine Farbe antippen (sie bleibt gewählt, leuchtet und die Plätze
warten auf sie), dann den Platz – in beliebiger Reihenfolge, z. B. zuerst
den dritten; dieselbe Farbe mehrmals heisst einfach mehrere Plätze antippen.
Nochmals auf die Farbe tippen legt sie weg; ohne Farbe leert ein Tipp den
Platz. Dann «Fertig!». Danach rät jede abwechselnd den Code der anderen;
auf jeden Versuch kommt die Antwort: grüne Punkte für richtige Farben am
richtigen Platz, gelbe für richtige Farben anderswo – jede Farbe höchstens
so oft, wie sie im Code steht (Code 1123, Versuch 3111: ein grüner, zwei
gelbe). Zwei
Tafeln nebeneinander: links das eigene Raten, rechts das Raten drüben auf
den eigenen Code. Wer zuerst knackt, gewinnt – aber erst nach der ganzen
Runde: Knackt die andere in derselben Runde auch, ist es unentschieden,
ebenso nach acht Versuchen ohne Treffer. Am Ende zeigt jede den Code, den
die andere nicht geknackt hat.

Der Code bleibt auf dem Gerät (`farbcode.codes`), wie die Flotte bei
Schiffe versenken: Das Gerät des Besitzers antwortet von selbst (`auto`);
fehlt der Code, nimmt es einen, der zu allen bisherigen Antworten passt.
Züge: `Ca`/`Cb` (versteckt), `R2516` (ein Versuch), `A21` (die Antwort: 2
am Platz, 1 anderswo), `Z2516` (am Ende gezeigt).

| Stufe | Was der Computer tut |
|---|---|
| Ganz leicht | rät oft drauflos, achtet manchmal auf die letzte Antwort |
| Einfach | achtet auf die letzte Antwort, manchmal auf alle |
| Mittel | rät meist nur Codes, die zu allen Antworten passen |
| Schwer | beginnt mit zwei Farben je doppelt (wie 1122), wählt dann den Versuch, der im schlimmsten Fall am meisten verrät (wie Knuth); knackt jeden Code in höchstens fünf, im Schnitt 4,5 Versuchen |

Viel Glück dabei: Geeicht an nachgemachten Kindern gewinnt eines von sieben
Jahren gegen «Ganz leicht» drei von vier Partien, gegen «Einfach» gut zwei
von fünf, eines von neun gegen «Mittel» jede dritte; dazu kommen manche
Unentschieden (bei den Kleinsten gegen «Ganz leicht» fast jede zweite
Partie, weil beide den Code in acht Versuchen oft nicht knacken). Bilanz:
`farbcode.bilanz`.

**Blitzpaar** (`blitzpaar.js`): das erste Spiel, in dem beide zugleich dran
sind (`dran: "beide"`). In jeder Runde liegen zwölf Bilder (Obst, Tiere,
Sachen – als Emoji), genau eines zweimal, hochkant 3 × 4, quer 4 × 3. Wer
zuerst auf eines der beiden tippt, holt den Punkt; seine Karte leuchtet in
seiner Farbe. Wer danebentippt, setzt den Rest der Runde aus (die Karte
wird grau, mit seinem Rand); tippen beide daneben, zählt die Runde nicht.
Eine entschiedene Runde bleibt gut eine Sekunde stehen, dann kommt die
nächste. Fünf Punkte gewinnen. Welche Bilder wo liegen, kommt aus der Saat
der Partie und der Nummer der Runde; wer zuerst war, entscheidet die
Datenbank (ein Tipp ist eine Transaktion, nur der erste passende zählt).
Ein Zug: `a3:7` – wer, in welcher Runde, auf welches Bild.

| Stufe | Der Computer braucht zum Finden … | … und tippt daneben |
|---|---|---|
| Ganz leicht | etwa 6 Sekunden (sehr verschieden) | jedes fünfte Mal |
| Einfach | knapp 4 Sekunden | jedes achte Mal |
| Mittel | knapp 3 Sekunden | selten |
| Schwer | gut 1½ Sekunden | fast nie |

Geeicht an nachgemachten Kindern (eines von fünf Jahren braucht etwa fünf
Sekunden, eines von neun gut zweieinhalb): Sie gewinnen gegen «ihre» Stufe
gut jede zweite Partie. Bilanz: `blitzpaar.bilanz`.

**Miteinander.** Ein Spiel kann sich mit `gemeinsam: true` anmelden: Dann
spielen die beiden nicht gegeneinander, sondern zusammen. Eine Partie endet
mit `g` (geschafft) oder `v` (verpasst) – in der Serie der Datenbank wie
jedes andere Ergebnis –, gefeiert wird bei beiden. In der Leiste stehen keine
Punkte gegeneinander (ein «1 : 1» ergäbe keinen Sinn), nur die beiden Namen
mit «&»; was gerade zusammen erreicht ist, zeigt das Spiel selbst. Die
Bilanz im Menü zählt «geschafft · nicht geschafft». Gegen den Computer ist er der Partner; die
Stufe macht dann die Aufgabe schwerer, nicht ihn – darum bekommt `lage`
gegen den Computer auch die Stufe mit (im Duell `null`).

**Vorlesen.** Für Kinder, die noch nicht (gut) lesen: Neben den Texten der
Spiele zu zweit steht ein kleiner Lautsprecher. Ein Tipp liest den Text mit
der Sprachausgabe des Geräts vor (eine deutsche Stimme, eine Schweizer, wenn
es eine gibt), ein zweiter hält an; solange er spricht, leuchtet der
Lautsprecher gelb. Von selbst liest nichts vor. Lautsprecher gibt es:

- im Menü bei der Beschreibung (Titel und Beschreibung), bei «Gegen den
  Computer» (alle Stufen mit ihrem Satz) und bei «Zu zweit, live» (wie ein
  Duell geht, mit Code);
- beim Duell: «Wer spielt mit?», der Code (Ziffer für Ziffer), «… fordert
  dich heraus», «Wie heisst du?», Fehlermeldungen;
- beim Satz über dem Brett – er liest den Satz und, wo das Spiel es sagt
  (`vorlesen(bild)`), den Stand dazu: die Punkte bei Käsekästchen, Paare
  finden und Blitzpaar, die Klötze beim Wackelturm, wer die Karte hat und
  die Schritte bei der Schatzkarte, die Schritte im Zwillings-Labyrinth, die
  Bohnen in den Töpfen bei Bohnen säen, bei
  Malen und Raten die Runde, was gefunden ist und – wer rät – die Antworten
  zur Wahl;
- im Spiel bei den Hinweisen: wie man die Schiffe versteckt, der Hinweis
  unter den Plätzen bei Farbcode knacken, nach einer Mühle, die Umwandlung
  beim Schach, das Wort beim Malen.

Vor dem Vorlesen fallen Bilder (Emoji), Anführungszeichen und
Gedankenstriche weg.

Android ist eigen: Auf einem Xiaomi-Tablet leuchtete der Lautsprecher nur
kurz auf und blieb stumm, auf einem Samsung-Tablet klappte alles. Darum
bricht `vorlesen.js` nur ab, was wirklich läuft, und wartet danach eine
Viertelsekunde (gleich nach `cancel()` verschlucken manche Geräte das
Nächste). Endet ein Vorlesen mit einem Fehler oder bevor es begonnen hat,
versucht es den nächsten Weg: zuerst die gewählte deutsche Stimme, dann nur
die Sprache Deutsch, zuletzt die Stimme, die das Gerät von sich aus nimmt.
Klappt keiner, steht beim Lautsprecher ein Hinweis – meist fehlt eine
deutsche Stimme: in den Einstellungen unter «Sprachausgabe»
(Text-in-Sprache) die Google-Sprachausgabe wählen und Deutsch laden. In der
Konsole sagt `LernappVorlesen.zustand()`, welche Stimmen das Gerät hat, welche
gewählt ist und welcher Fehler zuletzt kam. `vorlesen.js` ist der einzige Ort, der spricht
(`npm run pruefen` sieht nach); den Vorlese-Knopf der alten App gibt es
weiterhin nicht.

**Schatzkarte & Kompass** (`schatzkarte.js`, miteinander): eine Insel aus
Sand im blauen Meer. Eine hat die Karte – sie sieht den Schatz (rotes
Kreuz), Felsen und versteckte Gruben, und wo die andere steht – und zeigt
mit der Kompassrose den Weg (ein Pfeil oder «Graben»). Die andere sucht:
Sie sieht nur Sand, ihre Spuren und was sie schon entdeckt hat, und den
Hinweis gross über der Insel; der empfohlene Pfeil leuchtet. Ein Felsen
hält auf, eine Grube schickt zurück zum Start, Graben ohne Schatz kostet
einen Schritt. Wird der Schatz ausgegraben, bevor die Schritte ausgehen,
ist es geschafft. Wer eine Partie beginnt, hat die Karte; die Insel kommt
aus der Saat und hat immer einen sicheren Weg. Züge: `HN` (Hinweis nach
oben; N, O, S, W oder G), `SN` (Schritt), `SG` (graben).

| Stufe | Die Insel |
|---|---|
| Kleine Insel | 5 × 5, drei Felsen, zwei Gruben, acht Schritte Luft |
| Einfach | 6 × 6, fünf Felsen, drei Gruben, sieben Schritte Luft (so auch im Duell) |
| Mittel | 7 × 7, sieben Felsen, fünf Gruben, fünf Schritte Luft |
| Grosse Insel | 8 × 8, zehn Felsen, sieben Gruben, vier Schritte Luft |

Der Computer als Partner folgt jedem Hinweis genau und zeigt selbst den
kürzesten sicheren Weg. Wer als Sucherin jedem Hinweis folgt, findet den
Schatz immer; wer öfter danebenläuft, auf der grossen Insel selten.
Bilanz: `schatzkarte.bilanz`.

**Malen und Raten** (`malen.js`, miteinander): sechs Runden, die Rollen
wechseln jede Runde. Wer malt, sieht das Wort mit seinem Bild und malt es
mit dem Finger auf ein helles Blatt; «Alles löschen» fängt neu an. Es sind
91 Wörter, jedes mit einem eigenen, gut erkennbaren Bild: Tiere (Hund, Hase,
Frosch, Schmetterling, Marienkäfer, Pinguin, Igel …), Essen (Banane,
Erdbeere, Pizza, Torte, Lutscher …), Sachen (Schlüssel, Uhr, Schere,
Glühbirne, Krone, Geschenk …), Fahrzeuge (Zug, Flugzeug, Velo, Bus …),
Wetter und Natur (Wolke, Regenbogen, Blitz, Schneemann, Kaktus …) und mehr.
Damit nicht immer dieselben kommen, merkt sich das Gerät die Wörter der
letzten sechs Partien (`malen.zuletzt`, höchstens 36) und sucht für eine neue
Partie eine Saat, deren sechs Wörter keines davon sind (aus bis zu 500
zufälligen – etwa jede 23. passt; findet sich keine, die mit den
wenigsten). Wer rät, sieht die Striche,
während sie entstehen, und tippt auf eine der Antworten – Bild und Wort,
damit auch raten kann, wer noch nicht liest. Drei Versuche je Runde; falsche
Antworten werden blass und durchgestrichen. Werden vier der sechs Wörter
erraten, ist es geschafft. Wörter und Antworten kommen aus der Saat der
Partie.

Die Striche gehen nicht über die Züge, sondern über einen eigenen Ort:
`partie/<raum>/live/<partie>-<runde>`, Punkte von 0 bis 1000 als Text
(`x,y;x,y|x,y;…`), höchstens 40 000 Zeichen, erst wenn beide im Raum sind
(`database.rules.json`). Der Rahmen bietet ihn jedem Spiel an
(`LernappZwei.live(raum)`: `schreibe`, `hoere`). Wer malt, schreibt
höchstens alle 180 ms; wer rät, hört zu. Ein Zug ist nur das Raten:
`R2:3` – in Runde 2 die Antwort 3.

Oben steht, was ihr zusammen schon gefunden habt: die Bilder der erratenen
Wörter und «2 von 4 gefunden».

Gegen den Computer wechselt es ebenfalls jede Runde (wer beginnt, malt
zuerst; die nächste Partie beginnt der andere). Malt er, zeichnet er sein
Bild des Wortes aus Kreisen, Bögen und Linien Strich für Strich, und man
rät. Malt man selbst, sieht man das Wort und darunter «Fertig – rate!». Der
Computer rät, sobald genug auf dem Papier ist und drei Sekunden nichts
dazukommt, oder sofort auf «Fertig – rate!». Liegt er daneben, steht oben,
was er meinte («Der Computer meinte «Ball» – mal noch etwas dazu!»), und er
rät wieder, wenn etwas dazugemalt ist (oder nach acht Sekunden). Wie er
rät: Er legt die Zeichnung und seine Bilder der Wörter, die zur Wahl stehen,
auf ein Raster von 32 × 32 – Grösse und Lage egal – und nimmt das Wort,
dessen Striche im Mittel am nächsten bei denen der Zeichnung liegen (in
beide Richtungen gemessen). An nachgemachten Kinderzeichnungen (verschoben,
schief, wackelig, mit fehlenden Strichen) liegt er bei acht Antworten im
ersten Versuch drei von vier Mal richtig, in drei Versuchen über 9 von 10
Mal; was den Bildern gar nicht ähnelt, errät er natürlich seltener.

Das Blatt ist so gross, wie es der Bildschirm erlaubt. Hochkant so breit wie
die Seite (auf dem Tablet bis 760 px), die Antworten darunter über die ganze
Breite in Reihen zu höchstens vier. Quer auf Tablet und Computer (ab 561 px
hoch) steht links das Blatt, so hoch es geht, daneben Auftrag, Antworten und
Knöpfe, rechts Namen und Satz – auf einem Tablet 1280 × 800 gut 600 px statt
wie früher 320 (in der App mit Leiste unten gut 540).

| Stufe | Zur Wahl | Der Computer malt |
|---|---|---|
| Ganz leicht | 3 Antworten | das ganze Bild |
| Einfach | 4 Antworten | das ganze Bild |
| Mittel | 6 Antworten | etwa vier Fünftel |
| Schwer | 8 Antworten | gut die Hälfte |

Bilanz: `malen.bilanz`.

**Wackelturm zu zweit** (`wackelturm.js`, miteinander): ein Himmel, unten
eine Wiese als Platte. Abwechselnd lässt jede einen Klotz auf den Turm
fallen – er schwingt über der Spitze hin und her, ein Tipp in den Himmel
(oder auf «Fallen lassen!») lässt ihn fallen. Erreicht der Turm die Wolke
(die gestrichelte Linie), ist es geschafft; kippt er, ist es vorbei. Ob er
kippt, ist reine Rechnung: Jeder Klotz muss den darunter berühren, und für
jeden Klotz muss der Schwerpunkt von ihm und allem darüber über dem Klotz
darunter liegen (ganz unten über der Platte). Steht er knapp, neigt er sich
ein wenig. Die Breiten der Klötze kommen aus der Saat; ein Zug ist die
Stelle, an der der Klotz mit seiner Mitte landet: `D512` (die Welt ist 1000
breit).

| Stufe | Ziel | Klötze | Schwingen |
|---|---|---|---|
| Ganz leicht | 7 hoch | breit | langsam |
| Einfach | 9 hoch | | |
| Mittel | 11 hoch | schmaler | |
| Schwer | 14 hoch | schmal | schnell |

Im Duell 10 hoch. Der Computer als Partner zielt so, dass der Schwerpunkt
wieder zur Mitte rückt, und trifft ein bisschen daneben. Geeicht an
nachgemachten Kindern (die den Klotz mehr oder weniger genau über dem Turm
fallen lassen): Eines von fünf Jahren schafft mit ihm «Ganz leicht» etwa
acht von zehn Mal, eines von neun «Schwer» gut jedes zweite. Bilanz:
`wackelturm.bilanz`.

**Zwillings-Labyrinth** (`zwillinge.js`, miteinander, beide zugleich dran):
zwei Figuren – runde Zwillinge mit Augen, Koralle und Gold – in einem
Labyrinth. Jede steuert ihre eigene mit dem Steuerkreuz (oder den
Pfeiltasten) zu ihrer Fahne. Türen in drei Farben gehen nur auf, solange
jemand auf der Platte gleicher Farbe steht (oder in der Tür selbst – eine
Tür schliesst sich nicht über jemandem); in das Feld der anderen kommt man
nicht. Darum muss man sich gegenseitig die Türen aufhalten, oft im Wechsel.
Stehen beide auf ihrer Fahne, ist es geschafft; gehen die Schritte aus
(doppelt so viele wie der kürzeste gemeinsame Weg, und zehn dazu), nicht.
Ein Zug: `aN` – wer und wohin (N, O, S, W).

**Jedes Mal ein neues Labyrinth.** Jede Partie hat ihr eigenes Labyrinth,
erzeugt aus der Saat der Partie – im Duell sehen beide dasselbe. Ein Entwurf:
Räume und Gänge (Tiefensuche über ein Raster von Räumen), ein paar Wände mehr
auf (Schleifen, breitere Stellen), Türen nur in Engstellen, je Farbe eine
Platte, zwei Starts und zwei Fahnen. Genommen wird ein Entwurf nur, wenn

- keine allein zu ihrer Fahne kommt, solange die andere am Start steht,
- es lösbar ist (Breitensuche über beide Plätze) und der kürzeste
  gemeinsame Weg so lang ist, wie der Grad es will,
- man sich dabei oft genug eine Tür aufhalten muss;

sonst wird neu gewürfelt (meist ein paar Dutzend Mal, höchstens 4000, je
Labyrinth etwa 10–100 ms). Die acht Grade:

| Grad | Räume | Türen (Farben) | Weg zusammen | Türen aufhalten |
|---|---|---|---|---|
| 1 | 4 × 2 | 2 (2) | 10–22 | 2 |
| 2 | 4 × 3 | 2 (2) | 16–28 | 2 |
| 3 | 5 × 3 | 3 (2) | 20–34 | 2 |
| 4 | 5 × 3 | 3 (3) | 24–40 | 3 |
| 5 | 6 × 3 | 3 (3) | 28–46 | 3 |
| 6 | 6 × 4 | 4 (3) | 32–54 | 3 |
| 7 | 7 × 4 | 4 (3) | 36–60 | 4 |
| 8 | 7 × 4 | 5 (3) | 40–70 | 4 |

Oben im Spiel steht «Level» und der Grad. Die Stufe gibt den Anfang:
«Ganz leicht» Level 1, «Einfach» 2, «Mittel» 3, «Schwer» 4, im Duell 2. Mit
jedem zweiten «Nochmal» in Folge kommt ein Level dazu, höchstens vier
(`neuePartie(stufe, { nr })` legt das in die obersten vier Bits der Saat,
der Rest ist das Labyrinth). Dass zweimal dasselbe kommt, ist so gut wie
ausgeschlossen. Die vier gezeichneten Labyrinthe von früher bleiben als
Ersatz, falls einmal keines gelingt, und für die Prüfung der Regeln.

Der Computer als Zwilling sucht den kürzesten gemeinsamen Weg (Breitensuche
über beide Plätze, mit Feldern statt Texten: auch im grössten Labyrinth ein
paar Millisekunden) und macht nur einen Schritt, der ihn verkürzt – sonst
wartet er, bis man selbst geht; so verlässt er nie zu früh eine Platte.
Bilanz: `zwillinge.bilanz`.

**Bohnen säen** (`bohnen.js`, gegeneinander): ein Holzbrett mit zwei Reihen
zu sechs Mulden, in jeder vier Bohnen, und an den Enden je ein Topf. Die
eigene Reihe liegt unten und der eigene Topf rechts – auf dem Gerät des
Gegenübers ist das Brett gedreht. Wer dran ist, tippt auf eine eigene Mulde:
Alle Bohnen daraus wandern einzeln in die nächsten Mulden, gegen den
Uhrzeiger (nach rechts, in den eigenen Topf, oben weiter nach links); den
Topf des Gegenübers überspringt man. Landet die letzte Bohne im eigenen
Topf, darf man nochmal. Landet sie in einer eigenen leeren Mulde, und
gegenüber liegen Bohnen, raubt man beide Häufchen in den eigenen Topf. Ist
eine Reihe leer, ist die Partie aus, und was noch liegt, kommt in den Topf
dessen, dem die Mulde gehört. Wer mehr Bohnen im Topf hat, gewinnt; 24 zu 24
ist unentschieden.

Gesät wird sichtbar, Bohne für Bohne (bis 220 ms je Bohne, ein Zug höchstens
etwa zwei Sekunden), mit einem leisen Plopp (`zwei.js`, Ton «bohne»); der
Computer wartet, bis das Säen zu sehen war. Unter jeder Mulde steht, wie
viele Bohnen darin liegen – zum Zählen. Die Bohnen liegen in einer Spirale,
vier Sorten. Ein Zug ist die Nummer der Mulde, die man leert (0 bis 5 für a,
7 bis 12 für b; 6 und 13 sind die Töpfe).

| Stufe | Der Computer |
|---|---|
| Ganz leicht | nimmt irgendeine Mulde |
| Einfach | meist eine, deren letzte Bohne im Topf landet, sonst oft die, die am meisten bringt |
| Mittel | schaut einen Zug des Gegenübers voraus, ab und zu nicht |
| Schwer | rechnet acht Züge voraus (Minimax mit Alpha-Beta), schlägt «Mittel» fast immer |

Das Brett ist breit und niedrig: so breit wie die Seite, auf dem Tablet quer
bis 1000 px (Mulden gut 100 px). Bilanz: `bohnen.bilanz`.

**Wolf und Schafe** (`wolf.js`, gegeneinander, ungleiche Rollen): eine Wiese
mit 8 × 8 Feldern, gespielt wird nur auf den dunklen. Unten stehen vier
Schafe, oben der Wolf. Ein Schaf geht einen Schritt schräg nach vorn, nie
zurück; der Wolf geht einen Schritt schräg in jede Richtung. Niemand springt,
niemand wird geschlagen. Die Schafe gewinnen, wenn der Wolf nicht mehr ziehen
kann («eingesperrt»); der Wolf gewinnt, wenn er an allen Schafen vorbei ist
(kein Schaf mehr unter ihm – dann holt ihn keines mehr ein) oder die Schafe
nicht mehr ziehen können. Unentschieden gibt es nicht.

Die Rollen wechseln jede Partie: Wer beginnt, hat die Schafe und zieht
zuerst. Zu Beginn steht über dem Brett, wer welche Rolle hat («Du beginnst
mit den Schafen 🐑 – sperr den Wolf ein!», «Du bist der Wolf 🐺 – brich
durch!»). Wer den Wolf hat, sieht das Brett gedreht –
die eigene Figur unten. Die Figuren sind Bilder auf Plättchen mit dem Ring
ihrer Farbe (Koralle für a, Gold für b). Antippen, dann das Ziel (ein Punkt
zeigt, wohin es geht); kann nur eine Figur auf ein Feld, reicht das Ziel. Ein
Zug ist «von-nach» (Felder 0 bis 63, zeilenweise von oben links aus Sicht der
Schafe).

| Stufe | Der Computer |
|---|---|
| Ganz leicht | zieht irgendwohin; als Wolf trödelt er meist zurück nach oben |
| Einfach | schaut einen Zug weit, ab und zu irgendwohin |
| Mittel | schaut vier Züge weit |
| Schwer | schaut acht Züge weit, als Schafe zehn (Minimax mit Alpha-Beta und Gedächtnis) |

Bewertet wird, ob der Wolf an den stillstehenden Schafen vorbei käme und in
wie vielen Schritten – und sonst, wie viele Felder ihm bleiben. Die Schafe auf
«Schwer» sperren auch den Wolf auf «Schwer» ein (12 von 12); einfach
spielende Schafe gewinnen gegen den Wolf auf «Ganz leicht» gut die Hälfte.
Bilanz: `wolf.bilanz`.

**Rate-Tier** (`ratetier.js`, gegeneinander): Jede bekommt geheim eines von
16 Tieren – aus der Saat der Partie, die beiden verschieden; man sieht nur
das eigene («Dein Tier»). Wer dran ist, fragt etwas über das Tier der
anderen – acht Fragen mit Bild: Kann es fliegen? ✈️, Hat es vier Beine? 🐾,
Hat es Fell? 🧸, Lebt es im Wasser? 🌊, Ist es grösser als du? 📏, Hat es
Streifen?, Legt es Eier? 🥚, Frisst es andere Tiere? 🍖 – oder tippt ein
Tier an und rät («Ist es der Elefant? Raten!»; «Doch lieber fragen» geht
zurück). Die Antwort kommt sofort, steht am Knopf (Ja/Nein), und die Tiere,
die nicht mehr passen, werden blass und durchgestrichen. Falsch geraten
heisst nur: Dieses Tier war es nicht. Wer das Tier der anderen zuerst errät,
gewinnt.

Die 16 Tiere (Hund, Hase, Kuh, Tiger, Löwe, Zebra, Elefant, Frosch, Delfin,
Fisch, Pinguin, Eule, Papagei, Biene, Schlange, Krokodil) unterscheiden sich
in den acht Fragen alle, und die Antworten sind die, die ein Kind erwartet
(der Pinguin kann nicht fliegen). Neben dem eigenen Tier steht, was die
andere schon gefragt hat, und wie viele Tiere ihr noch bleiben. Der
Lautsprecher liest das eigene Tier und die noch möglichen vor. Ein Zug ist
«F3» (Frage 3) oder «T7» (Tier 7 geraten).

| Stufe | Der Computer |
|---|---|
| Ganz leicht | fragt irgendetwas, rät manchmal einfach so |
| Einfach | fragt meist etwas, das weiterhilft |
| Mittel | fragt, was die übrigen Tiere am besten halbiert |
| Schwer | ebenso – und rät bei zweien gleich |

Er wartet nach der eigenen Frage gut zwei Sekunden, damit man die Antwort
lesen kann. Eine Partie dauert meist acht bis neun Züge. Bilanz:
`ratetier.bilanz`.

**Brückenschlag** (`brueckenschlag.js`, gegeneinander): ein Feld aus 7 × 7
Sechsecken, schräg wie eine Raute. Abwechselnd setzt man einen Stein auf ein
freies Feld. Koralle (a) will links und rechts verbinden, Gold (b) oben und
unten – die Ränder haben die Farbe dessen, dem sie gehören. Wer zuerst eine
Kette aus eigenen Steinen von Rand zu Rand hat, gewinnt; die Kette leuchtet,
die übrigen Steine treten zurück. Ein Unentschieden gibt es nie: Ist das
Feld voll, hat immer genau einer eine Kette. Ein Zug ist die Nummer des
Felds (0 bis 48, zeilenweise von oben links).

| Stufe | Der Computer |
|---|---|
| Ganz leicht | setzt irgendwohin, gern in die Mitte |
| Einfach | setzt oft dorthin, wo es ihm am meisten nützt |
| Mittel | setzt, wo der Unterschied am grössten wird – wie viele Steine jedem noch fehlen (kürzester Weg: eigene Steine 0, freie 1, fremde Mauer); gewinnt sofort und hält einen sofortigen Sieg auf |
| Schwer | spielt die zehn besten Felder je 400 Mal in Gedanken zu Ende (zufällig aufgefüllt) und nimmt das, mit dem er am öftesten gewinnt |

Das Feld ist breiter als hoch: auf dem Tablet bis 820 px breit (Sechsecke gut
70 px), auf dem Handy quer neben Namen und Knöpfen. Bilanz:
`brueckenschlag.bilanz`.

**Steine kippen** (`kippen.js`, gegeneinander): ein Brett aus grünem Filz
mit 8 × 8 Feldern, in der Mitte zu Beginn vier Steine über Kreuz. Wer dran
ist, setzt einen Stein so, dass er in einer Linie (waagrecht, senkrecht,
schräg) Steine der anderen zwischen sich und einem eigenen Stein einklemmt –
die kippen in die eigene Farbe, einer nach dem anderen. Wo das geht, zeigt
ein Punkt. Wer nirgends setzen kann, setzt aus («… muss aussetzen – du bist
nochmal dran!»); können beide nicht mehr, ist es aus. Wer mehr Steine hat,
gewinnt; gleich viele ist unentschieden. Über dem Brett steht, wie viele
Steine jede hat. Ein Zug ist die Nummer des Felds (0 bis 63); Aussetzen
braucht keinen Zug.

| Stufe | Der Computer |
|---|---|
| Ganz leicht | setzt irgendwohin, wo es geht |
| Einfach | kippt meist möglichst viele Steine |
| Mittel | kennt den Wert der Felder (Ecken viel, Ränder etwas, neben einer leeren Ecke wenig) und wie viele Züge jede hat, schaut einen Zug voraus |
| Schwer | schaut vier Züge voraus (Alpha-Beta), in den letzten zehn Zügen bis zum Ende |

Bilanz: `kippen.bilanz`.

**Rechenduell** (`rechnen.js`, gegeneinander, beide zugleich): Beide rechnen
gleichzeitig, jede ihre eigenen Aufgaben – und jede auf ihrer eigenen Stufe:
«Bis 10», «Bis 20», «Bis 100», «Einmaleins» oder «Alles» (auch geteilt).
Die Stufe wählt jede unten auf ihrem Gerät und kann sie jederzeit wechseln;
das Gerät merkt sie sich (`rechnen.stufe`), und neben dem Namen der anderen
steht, auf welcher sie rechnet. So ist das Duell auch zwischen Geschwistern
verschiedenen Alters fair. Zu jeder Aufgabe stehen vier Antworten da (eine
richtig, drei nahe daneben). Richtig zieht das Seil oben einen Schritt zu
sich; falsch streicht die Antwort durch, sperrt kurz (gut eine Sekunde –
raten lohnt sich nicht), und man probiert nochmal. Wer das Seil fünf
Schritte zu sich gezogen hat, gewinnt. Auf jedem Gerät ist die eigene Seite
links.

Die Aufgaben kommen aus Saat, Platz, Nummer und Stufe – jedes Gerät rechnet
nach, ob eine Antwort stimmt. Ein Zug ist «a7:2:1» (wer, die wievielte
Aufgabe, Stufe, welche Antwort).

| Stufe | Der Computer rechnet |
|---|---|
| Ganz leicht | gut fünf Sekunden je Aufgabe, jede vierte falsch |
| Einfach | gut vier Sekunden, selten falsch |
| Mittel | gut drei Sekunden |
| Schwer | gut zwei Sekunden, fast nie falsch |

Der Rahmen fragt den Computer nach jedem Zug neu; damit eine schnelle
Antwort des Kindes seine Zeit nicht neu beginnen lässt, merkt er sich, wann
er mit seiner Aufgabe fertig ist. Bilanz: `rechnen.bilanz`.

**Leiterspiel** (`leiter.js`, gegeneinander): ein Spielbrett mit den Feldern
1 bis 50 in fünf Reihen, im Zickzack von unten links nach oben; darauf fünf
Leitern (Holz, das Startfeld grün) und fünf Rutschen (rosa, das Startfeld
rosa), alle kurz und fast senkrecht. Wer dran ist, würfelt mit zwei Würfeln
und nimmt einen davon – jeder Würfel sagt, wohin er führt («→ 23 ⬆️» über
eine Leiter, «→ 9 ⬇️» eine Rutsche hinunter), und das Zielfeld leuchtet. So
gibt es etwas zu überlegen, und es wird gezählt. Die Figur hüpft Feld für
Feld, klettert oder rutscht. Wer eine Sechs nimmt, darf nochmal; wer zuerst
auf Feld 50 ist (oder darüber hinaus käme), gewinnt.

Welches der drei Bretter liegt, kommt aus der Saat der Partie, die Würfel
aus Saat und Nummer des Wurfs – beide Geräte sehen dasselbe. Ein Zug ist «W»
(würfeln) oder «Z0» / «Z1» (diesen Würfel nehmen).

| Stufe | Der Computer wählt |
|---|---|
| Ganz leicht | irgendeinen Würfel |
| Einfach | meist den grösseren |
| Mittel | den, der am weitesten bringt (mit Leitern und Rutschen) – gewinnt gegen «Ganz leicht» gut acht von zehn Partien |
| Schwer | ebenso, und denkt an die Sechs und an den nächsten Wurf |

Eine Partie dauert meist 13 bis 22 Würfe. Bilanz: `leiter.bilanz`.

**Baumeister** (`baumeister.js`, miteinander, vier Runden): In jeder Runde
ist eine die Planerin, die andere die Baumeisterin – jede Runde wird
getauscht (wer beginnt, plant zuerst).

1. Merken: Die Planerin sieht den Bauplan – blaues Rasterpapier mit ein paar
   bunten Klötzen – und merkt ihn sich. «Gemerkt!» versteckt ihn.
2. Bauen: Die Baumeisterin tippt auf ein Feld ihrer Holzplatte und fragt so:
   «Was kommt hierhin?» Die Planerin antwortet aus dem Kopf (Rot, Gelb,
   Blau, Grün oder «nichts»), die Baumeisterin liest oder hört die Antwort
   («Lena sagt: Rot! Setz den Klotz.») und setzt den Klotz selbst. Feld für
   Feld, in jeder Reihenfolge, auch nochmal.
3. «Fertig!»: Plan und Bau stehen nebeneinander, mit ✓ und ✕ je Feld. Stimmt
   alles, ist die Runde geschafft.

Drei von vier Runden geschafft – die Partie ist geschafft. Oben stehen die
Runden (✓, ✕) und die eigene Rolle.

| Stufe (oder zu zweit: die Partie) | Plan |
|---|---|
| Ganz leicht | 3 × 3, drei Klötze, zwei Farben |
| Einfach (zu zweit Partie 1–2) | 3 × 3, vier Klötze, drei Farben |
| Mittel (Partie 3–4) | 3 × 3, sechs Klötze |
| Schwer (ab Partie 5) | 4 × 4, sieben Klötze, vier Farben |

Zu zweit steckt der Grad in der Saat (`neuePartie`), der Plan kommt aus Saat
und Runde. Der Computer ist ein verlässlicher Partner: Als Planerin merkt er
sich alles, als Baumeisterin fragt er Feld für Feld und setzt, was man ihm
sagt – die Stufe macht nur den Plan grösser. Ein Zug ist «M» (gemerkt), «Q5»
(Feld fragen), «A2» (Antwort), «B2» (Klotz setzen) oder «X» (fertig).
Bilanz: `baumeister.bilanz`.

**Echo-Duett** (`echo.js`, miteinander): vier grosse Klangfelder – rot ★,
gelb ●, grün ▲, blau ■ (auch ohne Farben zu unterscheiden), jedes mit seinem
Ton (C, E, G, hohes C). Wer beginnt, tippt den ersten Ton. Dann spielt die
andere die ganze Melodie nach und hängt einen neuen Ton an, und so weiter im
Wechsel. Wer dran ist, hört die Melodie zuerst einmal (die Felder leuchten
und klingen) und kann sie mit «Nochmal anhören» wiederholen; was die andere
tippt, leuchtet und klingt auch hier. Ein falscher Ton kostet ein Herz
(von dreien), und man beginnt die Melodie von vorn. Hat die Melodie ihre
Länge, ist es geschafft; sind die Herzen weg, nicht. Oben stehen die Länge
(mit einem Balken bis zum Ziel) und die Herzen.

| Stufe (oder zu zweit: die Partie) | Länge der Melodie |
|---|---|
| Ganz leicht | 5 Töne |
| Einfach | 7 Töne |
| Mittel | 9 Töne |
| Schwer | 12 Töne |
| zu zweit | 6 Töne, alle zwei Partien einer mehr, bis 12 |

Der Computer ist ein verlässlicher Partner: Er hört sich die Melodie an,
spielt sie fehlerfrei nach und hängt einen Ton an (nie dreimal denselben).
Die Töne macht das Spiel selbst (Web Audio über `kids.js`, wie die anderen
Töne). Ein Zug ist ein Ton: «T2». Bilanz: `echo.bilanz`.

**Echtzeit** (`echtzeit.js`): Die Spiele zu zweit gehen sonst Zug um Zug.
Ein Echtzeit-Spiel (Kanu zu zweit, Weichensteller, Raumschiff-Crew) braucht
eine Uhr – und muss trotzdem auf jedem Gerät dasselbe ergeben. Darum:

- «S» ist «Los!»: Ab da zählt die Uhr in Ticks zu 100 ms. Jedes Gerät
  stellt seine Uhr, wenn es «S» sieht (nach einem Neuladen so, dass sie
  hinter dem letzten Zug steht).
- Eine Aktion trägt ihren Tick: «a37:L» – wer, wann, was. Je Spielerin
  laufen die Ticks nur vorwärts.
- Das Spiel bringt eine Simulation mit, die aus den Aktionen (nach Tick
  geordnet) den Stand bei jedem Tick rechnet – bei denselben Aktionen immer
  denselben. Das Bild rechnet sie jeden Frame bis zur eigenen Uhr.
- Sieht ein Gerät, dass es aus ist, schickt es «E412» (aus bei Tick 412).
  Die Regeln lassen das nur zu, wenn die Simulation mit den bekannten
  Aktionen bis dorthin wirklich aus ist; gerechnet wird dann nur mit den
  Aktionen bis Tick 412. So kommen alle Geräte auf denselben Ausgang, auch
  wenn ein Schlag der anderen etwas später ankam.

**Kanu zu zweit** (`kanu.js`, miteinander, in Echtzeit): ein Kanu, zwei
Paddel – Koralle paddelt links, Gold rechts. Ein Schlag links schiebt das
Kanu nach rechts, einer rechts nach links, wie im echten Kanu; paddeln beide
fast gleichzeitig (innert 0,4 s), geht es geradeaus und schneller. Der Fluss
trägt das Kanu auch allein, nur langsam. Unterwegs liegen Felsen (einer
kostet ein Herz, von dreien) und Tore aus zwei Fähnchen (durch: ein Stern).
Kommt das Kanu mit mindestens einem Herz ins Ziel, ist es geschafft. Man
sieht einen Ausschnitt des Flusses, der vorbeizieht; oben Herzen, wie weit
es noch ist, Sterne; unten der grosse Knopf zum Paddeln (höchstens fünf
Schläge je Sekunde zählen).

| Stufe (oder zu zweit: die Partie) | Fluss |
|---|---|
| Ganz leicht (Partie 1–2) | kurz, acht Felsen |
| Einfach (Partie 3–4) | länger, zwölf Felsen |
| Mittel (Partie 5–6) | lang |
| Schwer (ab Partie 7) | Wildwasser – auch zwei gute Partner schaffen nicht jeden |

Der Computer paddelt rechts. Er schaut voraus (um den nächsten Felsen
herum, sonst durchs nächste Tor): Soll es nach links, paddelt er öfter; soll
es nach rechts, hält er still und ruft «Nach rechts! Paddel du!» – dann
leuchtet der Knopf. Ein Zug ist «S», «a37:L» / «b37:R» oder «E412». Bilanz:
`kanu.bilanz`.

**Weichensteller** (`weichensteller.js`, miteinander, in Echtzeit): Oben
kommen nacheinander Loks aus dem Tunnel, jede in einer Farbe mit einem
Zeichen (rot ●, gelb ▲, grün ■, blau ◆); unten stehen vier Bahnhöfe in
diesen Farben. Dazwischen drei Weichen – grosse runde Knöpfe mit einem Pfeil:
Die obere schickt eine Lok nach links (rot, gelb) oder rechts (grün, blau),
die beiden unteren in den einen oder anderen Bahnhof. Die gestellten Gleise
leuchten. Wer die Partie beginnt, stellt die obere Weiche, die andere die
beiden unteren (der Ring um den Knopf hat ihre Farbe) – jede Lok braucht
beide. Eine Weiche zählt, wie sie steht, wenn die Lok sie erreicht. Jede Lok
im richtigen Bahnhof bringt einen Stern, jede im falschen kostet ein Herz
(von dreien); sind alle Loks angekommen und ist noch ein Herz da, ist es
geschafft. Auf «Ganz leicht» und «Einfach» leuchtet die eigene Weiche, wenn
sie für die nächste Lok falsch steht.

| Stufe (oder zu zweit: die Partie) | Loks |
|---|---|
| Ganz leicht (Partie 1–2) | sechs, gemächlich, eine nach der anderen |
| Einfach (Partie 3–4) | acht |
| Mittel (Partie 5–6) | zehn, schneller |
| Schwer (ab Partie 7) | zwölf, dicht hintereinander |

Der Computer stellt seine Weichen, sobald eine Lok ein Stück auf sie
zugefahren ist; weil die Zukunft nur an den Zügen hängt, weiss er im Voraus,
wann. Gerechnet wird mit ganzen Zahlen (die Strecke in Zehnteln), damit
jedes Gerät genau dasselbe ergibt. Ein Zug ist «S», «a37:W0» (Weiche 0, die
obere, umstellen), «b52:W1» / «b52:W2» (die linke / rechte untere) oder
«E412». Bilanz: `weichensteller.bilanz`. (Eine frühere Lern-App hiess
«weichen» und ist weg – darum der längere Name.)

**Raumschiff-Crew** (`raumschiff.js`, miteinander, in Echtzeit): Ein Stück
All zieht von rechts nach links vorbei; das Raumschiff fliegt von selbst,
auf drei Bahnen. Zwei Aufgaben an Bord: Wer die Partie beginnt, steuert
(▲ ▼) – an den Asteroiden vorbei, die eine oder zwei Bahnen belegen, und
wenn es geht durch die Sterne. Die andere hat den Schild: Ein Meteorschauer
reicht über alle drei Bahnen (vorher blinkt rechts ein «!»), ausweichen geht
nicht – nur der Schild hilft. Er hält 1,4 s und lädt dann 2,6 s. Ein
Treffer kostet ein Herz (von dreien); erreicht das Schiff den Planeten mit
mindestens einem Herz, ist es geschafft. Jede sieht unten nur ihre eigenen
Knöpfe; auf «Ganz leicht» und «Einfach» leuchtet der richtige.

| Stufe (oder zu zweit: die Partie) | Flug |
|---|---|
| Ganz leicht (Partie 1–2) | kurz, Asteroiden je auf einer Bahn |
| Einfach (Partie 3–4) | länger, manchmal zwei Bahnen zu |
| Mittel (Partie 5–6) | lang, mehr Meteorschauer |
| Schwer (ab Partie 7) | durch den Asteroidengürtel |

Ohne Steuern und Schild träfe das Schiff auf jedem Flug mindestens dreimal
etwas. Der Computer übernimmt die andere Aufgabe und rechnet voraus, wann
er etwas tun muss. Ein Zug ist «S», «a37:U» / «a37:D» (eine Bahn hoch /
runter), «b52:S» (Schild an) oder «E412». Bilanz: `raumschiff.bilanz`.

**Gemüsegarten** (`garten.js`, miteinander, Zug um Zug – das ruhige der
Spiele zu zweit): neun Beete. Jeden Tag ist jede einmal dran, dann kommt die
Nacht. Ein Tipp auf ein Beet tut, was es braucht: leer → säen (der Samen
bekommt gleich etwas Wasser), eine Schnecke → wegtragen, reif → ernten,
sonst → giessen (die Kanne füllt das Beet ganz, das reicht zwei Nächte). Wer
dran ist, sieht in jedem Beet oben rechts, was ein Tipp tut (🌱 💧 ✂️ ✋).
In der Nacht wächst jede Pflanze, die Wasser hat, um eine Stufe (Samen →
Keimling → Pflanze → reif) und braucht dabei Wasser auf; ohne Wasser bleibt
sie stehen und wird blass, nach zwei Nächten ohne Wasser welkt sie. Oben
steht, ob es heute Nacht regnet (dann sind alle Beete nass). Ab «Einfach»
kommen Schnecken: Eine Schnecke frisst in der nächsten Nacht die Pflanze,
wenn niemand sie wegträgt. Ziel: genug Gemüse im Korb, bevor die Tage um
sind – dann ist es sofort geschafft.

| Stufe (oder zu zweit: die Partie) | Garten |
|---|---|
| Ganz leicht (Partie 1–2) | vier Gemüse in acht Tagen, keine Schnecken |
| Einfach (Partie 3–4) | vier Gemüse in neun Tagen, zwei Schnecken |
| Mittel (Partie 5–6) | fünf Gemüse in elf Tagen, drei Schnecken |
| Schwer (ab Partie 7) | sechs Gemüse in zwölf Tagen, vier Schnecken, wenig Regen |

Wetter und Schnecken kommen aus der Saat. Der Computer gärtnert gut:
Schnecken zuerst, dann was heute Nacht welken würde, ernten, durstige
giessen, säen, solange es noch reif wird. Zwei solche Gärtnerinnen füllen
den Korb (fast) immer; wer nie erntet, nie. Ein Zug ist «P4» (säen in Beet
4), «G4» (giessen), «E4» (ernten) oder «S4» (Schnecke weg) – immer das, was
das Beet gerade braucht. Bilanz: `garten.bilanz`.

**Einhorninsel** (`einhorninsel*.js`, miteinander – kein einzelnes Spiel,
sondern zwei Inseln mit fünfundzwanzig Orten für viele Abende): Der Murrkönig hat die
sechs Magiesteine der Insel stibitzt, und seine Murrlinge bringen alles
durcheinander. Zwei Einhörner laufen frei über die Insel und holen die Steine
zurück. Gedacht für Geschwister, von denen eines noch nicht liest: Alles wird
vorgelesen, zum Spielen muss niemand lesen, und verlieren kann man nicht. Wer
keine Herzen mehr hat, wird müde, und das andere Einhorn weckt es.

*Sechs Magien*, jedes Einhorn hat drei davon – die Kinder verteilen sie
selbst und können auf der Insel jederzeit tauschen:

| Magie | Was sie öffnet | Was sie sonst tut |
|---|---|---|
| Licht | baut eine Regenbogenbrücke | macht es im Dunkeln hell |
| Pflanzen | lässt Ranken zum Klettern wachsen | Wurzeln halten Murrlinge fest, ein Schmetterling schaut voraus |
| Eis | gefriert Wasser und Lava | hält kurz die Zeit an |
| Wasser | löscht Flammen | eine Luftblase schützt beide, auch beim Tauchen |
| Feuer | verbrennt Dornen, taut Eis, zündet Schalen an | Supertempo |
| Sturm | bläst Nebel weg, lädt Kristalle | ein Blitzfeld um das Einhorn |

| Ort | Was die beiden tun |
|---|---|
| 1 Zauberwald, 2 Heckenlabyrinth, 4 Frosttal, 6 Korallenriff, 8 Vulkan, 9 Sturmklippen, 11 Murrturm | Freie Welt, je drei Karten: laufen, wohin man will, sammeln, Wege freizaubern, Fohlen heimbringen, einen Baum beschützen, vor der Lawine davonlaufen, und am Schluss ein grosses Tier, das bestimmte Magien der Reihe nach braucht |
| 3 Die Klinik im Wald | Eine sieht das kranke Einhorn und den Kessel, die andere hat das Zauberbuch: Beschreib die Flecken, dann findet sie das Rezept |
| 5 Das Tal von Tag und Nacht | Dasselbe Tal, bei der einen Tag, bei der anderen Nacht: Samen und Sterne, ein Tor mit einer geheimen Reihenfolge, ein Pfad, auf dem jede andere Steine sieht |
| 7 Der Flug über die Wolken | In Echtzeit: Beide fliegen auf dieselbe Höhe, damit ein Dorf leuchtet; Wolkenmauern brauchen die richtige Magie, und im Nebel sieht jede nur, was für die andere wichtig ist |
| 10 Das Schattenschloss | Zwei Turmzimmer, durch die Wand hört man sich: Laternen und Hebel, ein Zauberspiegel, Zahlenräder, ein zerbrochenes Fenster, Farben mischen für Graumel |
| 12 Der Reitplatz | Springen in Echtzeit, jede auf ihrer Bahn; Zaubertore öffnet das Einhorn mit der richtigen Magie für beide |

Knobel-Orte enden mit einer Zauberfolge: Jede sieht nur, was die *andere*
zaubern muss. Wie sehr man einander braucht, ist verschieden – im
Zauberwald läuft jede, wohin sie mag, im Labyrinth hält eine das Tor auf,
bis die andere durch ist.

Jede Etappe gibt bis zu drei Sterne; Sterne öffnen neue Orte
(`WELTEN` in `einhorninsel-logik.js`, `ab` und `nach`). Eine geschaffte
Etappe geht auch *bei Mondlicht*: mehr Murrlinge, weniger Herzen, mehr
Hufeisen. Wer auf der Insel an einen Ort läuft, wählt dort die Etappe und
ruft die andere; erst wenn sie annimmt, geht es los.

*Die Geheime Insel* (seit Ende Dezember 2026). Auf der ersten Insel steht von
Anfang an ein graues Tor. Hat dort jede der 45 Etappen mindestens zwei von drei
Sternen – ohne Mondlicht –, leuchtet es (`sterneNoetig` in
`einhorninsel-logik.js`; bis Ende Dezember 2026 brauchte es alle 135 Sterne).
Nur in der dritten Etappe des Murrturms, beim Murrkönig, reicht einer: Sie war
den Kindern zu schwer und hielt sie auf. Der Regenbogen führt hinüber. Beide
halten den Finger drauf, dann wächst er. Fehlt noch etwas, zeigt die Tafel am
Tor, an welchem Ort; ein Tipp darauf, und das Einhorn läuft hin. Gezählt werden
dort höchstens so viele Sterne je Etappe, wie es braucht («88 / 89»), die Zahl
sagt also genau, was noch fehlt; was reicht, hat einen Haken. Die übrigen
Sterne kann man jederzeit nachholen. Drüben warten 150 weitere Sterne. Die
Königin der Nacht, die kleine Schwester des Murrkönigs, hat alle Sterne vom
Himmel geholt, weil sie sich im Dunkeln fürchtet:

| Ort | Was die beiden tun |
|---|---|
| Flüsterwald, Zuckerland, Riesengarten | Freie Welt: Feenringe, Geister, die nur kommen, wenn niemand hinschaut, Trampoline, klebriges Karamell, ein Riese, der manchmal blinzelt |
| Räuberwald | Waschbären springen aus dem Gebüsch, stibitzen Hufeisen und werfen Netze; das andere Einhorn befreit. Am Schluss der Räuberhauptmann |
| Murrlingsdorf | Welle um Welle: den Festtisch beschützen, mit Zauber und Blumenkanonen |
| Ritterburg | Schleichen: Wen ein Ritter sieht, der sitzt im Kerker, und das andere Einhorn holt es heraus |
| Sternenschloss | Von Wolke zu Wolke, vor der Schattenwolke davon, und zuletzt die Königin |
| Klanggrotte | Zusammen Lieder spielen, jede hat die Hälfte der Töne |
| Zauberbäckerei | Torten nachbauen: Jede sieht nur die halbe Bestellung |
| Spiegelpalast | Einen Lichtstrahl zur Blume lenken, jede dreht nur ihre Spiegel; im Nebel sieht jede nur die Hälfte |
| Lorenfahrt | Die eine springt, die andere duckt; im Dunkeln sieht jede nur, was für die andere kommt |
| Schatzsee | Die eine lenkt, die andere segelt: Flaschenpost, Schatzkarte, Küken in Seenot, Piraten |
| Drachenflug | Jede auf ihrem Drachen durch die eigenen Ringe, Wolkenmauern wegzaubern |

*Die siebte Magie*, der Regenbogen, gehört nach dem Räuberwald beiden, für
immer und auf beiden Inseln. Daneben wachsen in manchen Welten *Zauberblumen*,
die für kurze Zeit riesig oder unsichtbar machen oder das Warten zwischen zwei
Zaubern wegnehmen. Zum Anpassen kommen dazu: Tierchen, die nachlaufen, Hörner,
Stallwände, neue Mähnen, Felle, Muster, Sättel, Flügel und Stallsachen. Einiges davon gibt
es als Geschenk für einen ganz geschafften Ort (`GESCHENK` in
`einhorninsel-stall.js`).

Die Texte der zweiten Insel sind mit Absicht sehr kurz: Die Kinder klicken
sie weg und probieren lieber aus. Vor jeder Etappe steht darum höchstens ein Satz.

Gerufen wird mit Ortsnummern ab 13 (13 ist der Regenbogen selbst, `BRUECKE`);
`land` sagt, auf welcher Insel man ist. Der Fortschritt drüben geht in einem
eigenen Zug «O…» auf den Tisch, neben «V…» für die erste Insel: Ein alter
Spielstand gilt unverändert weiter.

*Hufeisen* sind das Geld der Insel. In der *Sattlerei* gibt es dafür Sättel,
Decken, Zaumzeug, Kopfschmuck, Flügel, Schweifbänder, Fellfarben, Muster,
Hufspuren und Sachen für den Stall; manches erst ab so und so vielen Sternen
oder nach einem bestimmten Ort (`GRUPPEN` in `einhorninsel-stall.js`). Im
*Stall* kann man das Einhorn putzen und füttern (beides gibt im nächsten
Abenteuer ein Herz mehr), anziehen und die Box schmücken. Und je mehr Orte
geschafft sind, desto mehr leuchtet das Einhorn selbst (`GLANZ`, fünf Stufen,
und drei weitere auf der Geheimen Insel).

*Der Spielstand* liegt auf jedem Gerät (`localStorage`,
`einhorninsel.stand2`; den alten `einhorninsel.stand` liest niemand mehr):
Name, Mähne, Magien, Sterne je Etappe, Hufeisen, was man hat und trägt. Beim
Anfang einer Partie legen beide Geräte Sterne und Aussehen von selbst auf den
Tisch (Zug «V…», `auto` in `zwei.js`), und je Etappe gilt der bessere Stand.
So geht es morgen weiter, auch wenn das eine Tablet neu ist. Hufeisen und
Waren gehören immer nur dem eigenen Einhorn.

*Vorlesen:* Zwei Tablets nebeneinander, die dasselbe sagen, wären ein
Durcheinander. Darum liest nur eines die Geschichte vor – das Gerät, das
eröffnet hat; das Buch in der Sprechblase schaltet es um. Was nur ein Kind
wissen soll («Du siehst die Laternen»), sagt immer sein eigenes Gerät. Der
Pfeil in der Sprechblase wiederholt den letzten Satz, ein Tipp auf den
Stern Funkel gibt einen Rat und zeigt in der freien Welt den Weg. Ist das
andere Kind weg, wird auch das angesagt, samt dem, was man jetzt tun kann.
Die Sätze stehen in
`einhorninsel-texte.js`, die Aufnahmen in `bilder/einhorninsel/`
(`s-<id>.mp3`, Google Chirp 3 HD: Sulafat erzählt, Leda ist Funkel,
Enceladus Graumel, der Murrkönig und die Räuber, Gacrux die Königin der
Nacht). Wer einen Satz ändert, lässt
`GOOGLE_TTS_API_KEY=… node scripts/einhorninsel-stimme.mjs` laufen; es nimmt
nur auf, was neu ist (`stimme.json` merkt sich, was in welcher Aufnahme
steckt), und `pruefen.mjs` meldet jeden Satz, dessen Aufnahme nicht stimmt.

*Steuern:* den Finger halten, dann läuft das Einhorn ihm nach; antippen, dann
läuft es selbst dorthin; oder der Kreis unten links, die Pfeiltasten, WASD.
Rechts sind die drei Magien (Tasten 1 bis 3), später auch die siebte; die
Glocke ruft die andere.

*Auf einem Gerät* (`/einhorninsel?gegen=zusammen`, im Menü «Auf einem
Gerät»): In der freien Welt sind beide Einhörner auf dem Bild, jede Hand
lenkt eines; an den Knobel-Orten wechseln die zwei Köpfe am Rand die Seite.
Aus dem Adminbereich (▶, `?von=admin`) sind dabei alle Orte und Etappen
offen.

*Fehlt die andere, sitzt niemand fest* (seit Ende Dezember 2026; vorher blieb
nach einer langen Liste von Zügen ein dunkler Stall stehen, bis auch das
zweite Tablet seinen Spielstand schickte – ohne einen einzigen Knopf):

- Ist das andere Gerät weg, zeigt eine Tafel, wer fehlt und wie es
  weitergeht (`wegZeigen` in `einhorninsel.js`): «Zur Insel» aus jedem Ort,
  «Allein weiter» mit beiden Einhörnern auf diesem Gerät. Der Raum bleibt
  offen, und was man allein schafft, zählt danach auch zu zweit.
- Die Tafel verdeckt nichts. Sie hat ihren eigenen Platz unter der
  Sprechblase (`wegPlatz`), quer auf dem Handy als Spalte links, und die
  Szene bekommt den Rest; auf der Insel und in der freien Welt rücken die
  Anzeigen und Knöpfe am Rand darunter. Vorher lag der Hinweis unten über
  dem Bild, zum Beispiel über dem Haken bei den Magien.
- Wo sonst beide fertig sein müssen – Spielstand, Name und Mähne, Magien –,
  geht es auch ohne sie (Zug «aK»): die Spielstände von selbst nach ein paar
  Sekunden, das Wählen mit «Schon weiter». Sie ist solange vertreten
  (`ersatz`). Kommt sie zurück, legt ihr Gerät den Spielstand nach, und was
  sie noch nicht gewählt hat, wählt sie dann.
- Dasselbe gilt, wenn die eigene Verbindung fehlt, und nach fünfzehn
  Sekunden auch, wenn die andere zwar da ist, aber nicht fertig wird.
- Der Weg zurück oben links führt aus einem Ort zuerst auf die Insel (mit
  einer Frage), aus einem offenen Haus vor die Tür und erst von der Insel ins
  Menü. Zweimal getippt, kommt man immer hinaus.

`pruefen.mjs` geht dafür von jeder Etappe und jeder Wahl aus allein bis auf
die Insel, `check-einhorninsel.mjs 8` macht es im Browser; Teil 9 misst an jeder
Stelle auf sieben Bildschirmgrössen, dass nichts unter der Tafel liegt, Teil
16 dasselbe auf der Geheimen Insel.

*Die freie Welt* ist eine Karte aus Zeichen (`einhorninsel-karten.js`, `-karten2.js`; was
sie heissen, steht oben in `einhorninsel-welt.js`). Was dort geschieht, steht nicht in der
Zugliste – das wären zu viele Züge –, sondern läuft unter `partie/<raum>/live`
in der Realtime Database (`LernappZwei.live`): Jedes Gerät lenkt sein eigenes
Einhorn und meldet, wo es ist und was es zaubert; das Gerät von a rechnet
die Murrlinge, und fällt es aus, übernimmt das andere. Tore, Gesammeltes und
Truhen sind Merker mit einer Nummer, der höhere gilt. In die Zugliste kommt
nur das Ende: «aE1-3-24» (Etappe 2 mit drei Sternen und 24 Hufeisen). Die
drei Fahrten (`einhorninsel-fahrt.js`) laufen über dieselbe Leitung.

Ein Zug beginnt mit dem Sitz (`a` oder `b`), dann kommt, was geschieht:
«aR4-0-1» (rufen: Frosttal, erste Etappe, bei Mondlicht), «bJ» (ja), «bZ4»
(Zutat 4 in den Kessel), «aT37_5» (im Flug, Tick 37, auf Höhe 5). Alles
Zufällige kommt aus der Saat, und der ganze Stand entsteht aus den Zügen –
ein neu geladenes Tablet ist gleich wieder am selben Ort. Wird die Liste zu
lang, beginnt auf der Insel von selbst eine frische Partie. Der Flug läuft
wie das Kanu in Ticks (`echtzeit.js`); nach jedem verpassten Dorf zählt es
ein wenig grosszügiger, darum kommt man immer an.

**Wer da ist, steht als da** (`zwei.js`, `melden` und `dochDa`). Reisst eine
Verbindung ab, trägt die Datenbank selbst «weg» ein (`onDisconnect`). Schläft
ein Tablet ein oder wird die App neu gestartet, merkt sie das aber manchmal
erst, wenn das Gerät schon wieder verbunden ist – dann stünde «weg» nach «da»
und bliebe stehen. Darum widerspricht jedes Gerät, das am Brett sitzt und
sich selbst als weg liest. Und es meldet sich je Leitung neu: Reisst sie
mitten im Melden ab, verwirft das SDK die Anfrage, ohne je zu antworten – wer
auf die Antwort wartete, meldete sich nie wieder. War die Seite länger als fünfzehn Sekunden zu,
verbindet sie sich frisch; und ein Zug, bei dem die Leitung gerade abreisst,
geht noch einmal hinaus.

**Zu zweit, live.** Jede auf dem eigenen Gerät. «Neues Spiel eröffnen» legt
einen Raum an – zehn Zeichen in der Adresse, nicht zu erraten – und dazu vier
Ziffern zum Abtippen. Im Turnier braucht es beides kaum: Wer eröffnet, steht
bei allen anderen im Turnier

- auf der Turnierseite oben als grosser, pulsierender Knopf «Mit Lena
  spielen» – ein Tipp, und man sitzt am Brett (`turnier.js`, `rufeZeichnen`),
- auf der Kachel als «Lena wartet!» – und, solange der Reiter «Allein»
  offen ist, leuchtet der Reiter «Zu zweit» («Zu zweit – Lena wartet»),
- und im Menü von Viererreihe zuoberst, wieder als grosser Knopf.

So findet auch ein Kind, das noch nicht liest, das Spiel der grossen
Schwester. Die Turnierseite fragt alle fünf Sekunden nach, ohne SDK
(`cloud.js`, `offeneDuelle`); das Menü hört der Liste zu.

**Ein Spiel je Person** (seit November 2026). Vorher standen auf der
Turnierseite bis zu drei Rufe «Mit Lena spielen» untereinander – meist
alte von derselben Person: Ein Kind eröffnet, geht zurück ins Turnier,
eröffnet wieder, und die Datenbank merkt erst nach einer Weile, dass die
erste Seite nicht mehr lebt. Jetzt:

- Jede Person hat höchstens ein Spiel offen, und von jeder steht nur eines
  da – oben auf der Turnierseite, im Menü (auch im Menü eines anderen
  Spiels: «Lena wartet bei Schach») und auf den Kacheln. Wer eröffnet,
  räumt seine älteren Meldungen weg; liegen von jemandem doch zwei da,
  zählt die zuletzt aufgefrischte (`mini-games.js`, `zweiOffen`).
- Wer wartet, frischt seine Meldung alle 15 Sekunden auf (`seit`); was 45
  Sekunden lang nicht aufgefrischt wurde, gilt nicht mehr. Ist das Bild
  nicht zu sehen (Tablet zu, andere App) oder geht die Seite, nimmt das
  Gerät die Meldung selbst weg – nicht erst, wenn die Datenbank merkt, dass
  die Verbindung weg ist (`onDisconnect` bleibt als Rückhalt). Wieder zu
  sehen, meldet es sich neu.
- Wer wartet und sieht, dass jemand anderes auch wartet (etwa weil beide im
  selben Augenblick eröffnet haben), hat es über dem eigenen Warten: «Mit
  Mia spielen – Mia wartet auch» (`zwei.js`, `lobbyRufe`). Ein Tipp, und
  das eigene Spiel ist zu.

**Weg und zurück.** Wer im Turnier eine laufende Partie verlässt – über
«Menü», den Weg zurück ins Turnier oder indem die Seite zugeht –, kann 30
Sekunden lang zurück: Oben auf der Turnierseite und im Menü steht in Gold
«Zurück zum Spiel mit Lena», mit einem Balken, der die 30 Sekunden abläuft
(`mini-games.js`, `zweiZurueck`; nur auf diesem Gerät, `zwei.zurueck`).
Danach verschwindet es – oder früher, sobald man selbst ein neues Spiel
eröffnet oder das Gegenüber in einem neuen wartet: Dann steht dieses da, und
wer noch im alten Spiel sitzt und allein ist, sieht es über dem Brett («Mia
hat ein neues Spiel eröffnet», `duellRufZeigen`). Die Liste «Weiterspielen» (drei Tage) gibt es nur noch
ausserhalb eines Turniers.

Ohne Namen fragt die Seite vor dem ersten Duell danach; das andere Gerät soll
lesen, wer da spielt. Ist der Raum voll, sind die vier Ziffern wieder frei,
und wer jetzt noch mit dem Link kommt, schaut zu. Wer eröffnet, beginnt;
nach jeder Partie («Nochmal», auf beiden Geräten) beginnt der andere. Oben
steht die Bilanz der beiden, über alle Partien im Raum. Wer weggeht, steht
beim anderen grau («gerade nicht verbunden»), und das Menü bietet das Duell
drei Tage lang unter «Weiterspielen» an (`<spiel>.duelle`) – im Turnier
nur 30 Sekunden lang, als «Zurück zum Spiel» (siehe oben).
Ist man dran, steht es im Titel des Tabs, und ein leiser Ton sagt es.

**Der Rahmen.** Alles ausser dem Brett ist für jedes Spiel zu zweit
dasselbe und steht in `zwei.js`: das Menü, der Computer als Gegner, das
Duell, der Warteraum, Code und Link, im Turnier «Mit Lena spielen», die
Bilanz, die Töne. Ein Spiel meldet sich mit `LernappZwei.starte({ … })` an
und bringt nur mit, was es ausmacht – sein Brett (`brett`), seine Regeln
(`lage`, `darf`) und seinen Computer (`computer`); was es sonst noch kann
(gleichzeitige Züge, Antworten aus einem Geheimnis, das nur auf dem eigenen
Gerät liegt, eine Saat je Partie), steht oben in `zwei.js`. Eine Seite je
Spiel baut `scripts/seiten-bauen.mjs` aus der Tabelle `ZWEI`; die Liste der
Spiele steht ausserdem in `mini-games.js` (`ZWEI_SPIELER`, mit dem Bild der
Kachel in `ZWEI_KUNST`) und in `firestore.rules` (`zweiSpielerSpiele`) –
`npm run pruefen` hält die drei zusammen. Viererreihe war das erste Spiel;
ihre Klassen (`vr-…`) und ihr Aussehen sind die aller Spiele zu zweit.

In der Realtime Database (`database.rules.json`), ohne Konto wie der
Multiplayer, für alle Spiele zu zweit am selben Ort:

    partie/<raum>
      info              spiel, erstellt                       einmal
      code              die vier Ziffern                      einmal
      a, b              kennung, name, online, seit – wer dort sitzt;
                        b ist besetzt, sobald jemand dazukommt
      stand             zuege (die Züge der Partie als Text: bei Viererreihe
                        «3342…»), beginnt (a/b), serie (a, b, u … je fertige
                        Partie), nr, saat (für Spiele, die würfeln)
    partieCode/<code>   raum, spiel, bis – höchstens drei Stunden, nur zu
                        einem Raum, den es gibt
    partieOffen/<turnier>/<raum>
                        name, kennung, spiel, seit – wer im Turnier wartet;
                        nur der, der den Raum eröffnet hat, solange er
                        allein ist; seit alle 15 Sekunden aufgefrischt

Bis November 2026 stand Viererreihe unter `duell/`, `duellCode/` und
`duellOffen/`; diese Pfade gibt es nicht mehr. Ein Duell von damals unter
«Weiterspielen» sagt beim Öffnen, dass es es nicht mehr gibt.

Gerechnet wird nichts in der Datenbank. Ein Zug ist eine Transaktion, die an
`zuege` etwas anhängt – nur wenn das Spiel ihn auf dem Stand erlaubt, den die
Datenbank gerade hat (`darf`). Die Regeln lassen am Stand nichts anderes zu
als mehr Züge oder eine neue Partie (leer, eine Partie mehr in der Serie,
eine neue Saat). Lesen darf, wer
den Raum (oder das Turnier) kennt; auflisten lässt sich nichts. Wie bei der
Bestenliste prüfen die Regeln, *was* geschrieben wird, nicht *wer*: Wer den
Link hat und die Kennung eines Spielers kennt, könnte für ihn ziehen. Für ein
Spiel unter Freunden genügt das. Räume räumt niemand weg; einer ist ein paar
hundert Byte gross.

Geprüft wird ohne Browser in `npm run pruefen` (Abschnitt 21: Seite, Turnier,
Regeln; jedes Spiel meldet sich mit allem an, was der Rahmen braucht, und
hat ein Bild für die Kachel; bei Viererreihe erkennt der Computer jede
Richtung, setzt nur in freie Spalten, nimmt auf «Schwer» jeden Sieg und hält
jede Drohung auf; bei Tic Tac Toe verliert «Schwer» keine der fast tausend
möglichen Partien; bei Schiffe versenken: eine kleine Partie Zug für Zug,
was erlaubt ist, und 24 ganze Partien Computer gegen Computer, in denen
das Gerät aus seiner Flotte antwortet; bei Käsekästchen: wer ein Kästchen
schliesst, zieht nochmal, ein Strich kann zwei schliessen, acht zu acht ist
unentschieden, und «Schwer» schlägt «Mittel» meistens; bei Mühle: Mühle
schliessen und nehmen, nicht aus einer Mühle, ganze Partien mit Ziehen und
Springen bis zum Ende; bei Schach: Perft, Schäfermatt, Patt in zehn
Zügen, Rochade, en passant, Umwandlung, Wiederholung, zu wenig Material,
und «Mittel» sieht ein Matt in einem Zug; bei Paare finden: dieselbe Saat
mischt gleich, ein Paar heisst nochmal, sechs zu sechs ist unentschieden;
bei Farbcode knacken: verstecken, raten, antworten (doppelte Farben richtig
gezählt), wer zuerst knackt, gleich viele Runden, die Codes am Ende,
«Schwer» knackt jeden Code in acht Versuchen; bei Blitzpaar: dieselbe Saat,
dieselbe Runde, der erste richtige Tipp zählt, daneben heisst aussetzen,
fünf Punkte gewinnen; bei Schatzkarte: Hinweis und Schritt im Wechsel,
Felsen, Gruben, Graben, die Schritte, und zwei, die sich verstehen, finden
den Schatz auf jeder Insel; bei Malen und Raten: die Runden aus der
Saat, wer malt (auch gegen den Computer im Wechsel), er erkennt seine
eigenen Bilder (verschoben, schief, unfertig), mindestens 80 Wörter, jedes
mit eigenem Namen und Bild, und eine neue Partie bringt keines der Wörter
der letzten fünf, drei Versuche, vier von sechs, und der Live-Ort in den
Regeln;
bei Wackelturm: wann ein Turm hält, Zielhöhe, umgekippt, und zwei Computer
schaffen auch den schwersten; beim Zwillings-Labyrinth: Türen, Platten,
jedes Labyrinth lösbar und keines allein, die Schritte, zwei Computer
kommen überall ans Ziel; je Grad zwölf erzeugte Labyrinthe, dieselbe Saat
dasselbe Labyrinth, jede Partie ein anderes, alle zwei Partien schwerer;
bei Bohnen säen: säen, den fremden Topf überspringen, nochmal, rauben, das
Ende mit dem Rest, immer 48 Bohnen, 24 zu 24 unentschieden, jede Stufe zieht
nur, was erlaubt ist, «Schwer» schlägt «Mittel» und rechnet schnell; bei
Wolf und Schafe: wer beginnt, hat die Schafe, wie Schafe und Wolf ziehen,
kein Feld doppelt, die Schafe auf «Schwer» sperren den Wolf ein, zufällige
Schafe lassen ihn durch, jede Stufe zieht in beiden Rollen nur, was erlaubt
ist; bei Rate-Tier: 16 verschiedene Tiere, jede Frage teilt, die geheimen
Tiere aus der Saat und verschieden, fragen, ausschliessen, falsch und richtig
raten, jede Stufe zieht nur, was erlaubt ist, «Schwer» schlägt «Ganz
leicht»; bei Brückenschlag: die Nachbarn der Sechsecke, Ketten für beide,
über Eck ist keine Kette, ein volles Feld hat immer genau einen Sieger, jede
Stufe setzt nur frei, «Schwer» schlägt «Mittel» und rechnet schnell; bei
Steine kippen: einklemmen in mehrere Richtungen, nur wo etwas kippt,
aussetzen, aus erst, wenn niemand mehr setzen kann, unentschieden, jede
Stufe setzt nur, was erlaubt ist, «Schwer» schlägt «Mittel»; beim
Rechenduell: jede Stufe rechnet richtig in ihrem Zahlenraum, vier
verschiedene Antworten, falsch sperrt nur die Antwort, richtig zieht, jede
auf ihrer Stufe, fünf Schritte gewinnen, der Computer beginnt seine Zeit
nicht neu, wenn die andere antwortet; beim Leiterspiel: drei Bretter mit je
fünf Leitern und Rutschen, Würfel aus der Saat, erst würfeln, dann wählen,
die Sechs, das Ziel, kluges Wählen gewinnt meistens; beim Baumeister: die
Pläne je Grad, merken – fragen – antworten – setzen – fertig, die Rollen im
Wechsel, drei von vier Runden, der Computer als verlässlicher Partner, zu
zweit mit der Zeit schwerer; beim Echo-Duett: die Melodie wächst im
Wechsel, falsch kostet ein Herz und beginnt von vorn, ohne Herzen nicht
geschafft, die Länge geschafft, der Computer als verlässlicher Partner, zu
zweit mit der Zeit länger; beim Kanu: Felsen und Tore im Fluss, «Los!» und
Schläge (a links, b rechts, Ticks nur vorwärts), gute Partner kommen ins
Ziel, wer die Felsen sucht, nicht, das Ende als Zug, dieselbe Rechnung auch
bei anderer Reihenfolge; beim Weichensteller: mehr Loks je Stufe, jede Farbe
kommt dran, wer welche Weiche stellt, eine Weiche zählt, wie sie steht, wenn
die Lok sie erreicht, gute Partnerinnen bringen jede Lok ans Ziel, das Ende
als Zug; bei der Raumschiff-Crew: der Flugplan, wer steuert und wer den
Schild hat, der Schild lädt, eine gute Crew kommt ohne Treffer an, das Ende
als Zug; beim Gemüsegarten: was ein Tipp tut, die Nacht (wachsen, welken),
Schnecken, gute und schlechte Gärtnerinnen; bei der Einhorninsel: das ganze
Abenteuer von einem Automaten durchgespielt (`einhorninsel-loesung.mjs`),
jede Karte der freien Welt von einem zweiten durchlaufen, mit verschiedenen
Verteilungen der Magien (`einhorninsel-automat.mjs`, läuft nebenher; `node
scripts/einhorninsel-automat.mjs 20` nimmt alle), jede Strecke der
Lorenfahrt und des Drachenflugs geht auf, jeder Schatzsee ist zu schaffen, der
Flug kommt auch ohne einen Tipp an, jeder Satz aufgenommen – die neueren
Spiele ab Bohnen säen mit festem Zufall (`FESTER_ZUFALL`), damit ihre
Partien Computer gegen Computer bei jedem Lauf gleich ausgehen),
die Regeln in `npm run test:rules` (auch: Malen erst zu zweit, nur Ziffern,
nicht zu viel), und im Browser in
`npm run pruefen:viererreihe` (Viererreihe, gründlich), `npm run
pruefen:einhorninsel` (die Einhorninsel zu zweit) und `npm run
pruefen:zwei` (jedes andere Spiel zu zweit: Computer, Duell, drei Grössen,
Startseite, Turnier – wer wartet, wartet bei genau diesem Spiel –, und ein
Code, auf der Seite eines anderen Spiels eingegeben, führt ans richtige
Brett). Ein neues Spiel bekommt dort in `SPIELWEISE` eine Zeile: wie man
einen Zug tippt und eine Zugfolge, in der der Eröffnende gewinnt.

## Die Spiele zu viert

An zwei Tablets, zwei Kinder an jedem – gemacht für den Fall, dass vier da
sind, aber nur zwei Tablets, und sonst immer eine zuschaut. Eine Regel gilt
für alle: **Es braucht alle vier, die ganze Zeit.** Jede hat etwas Eigenes in
der Hand, keine kann es für eine andere tun, und was man wissen muss, steht
oft auf dem anderen Tablet. Miteinander, nie gegeneinander: Es gibt keine
Punkte für Einzelne.

| Spiel | Seite | Skript |
|---|---|---|
| Vier Hufe | `/vierhufe` | `vierhufe-logik.js`, `vierhufe.js` |
| Zauberküche | `/zauberkueche` | `zauberkueche-logik.js`, `zauberkueche.js` |
| Einhornsalon | `/einhornsalon` | `einhornsalon-logik.js`, `einhornsalon.js` |
| Schwungtuch | `/schwungtuch` | `schwungtuch-logik.js`, `schwungtuch.js` |
| Schloss mit zwei Stockwerken | `/doppelschloss` | `doppelschloss-logik.js`, `doppelschloss.js` |

**Wo sie stehen.** Sie sind Spiele zu zweit für alles, was darum herum ist –
Seite, Code, Raum, Regeln (`zweiSpielerSpiele`), Startseite, Turnier –, mit
`vier: true` in `scripts/seiten-bauen.mjs` und `mini-games.js`. Im
Adminbereich stehen sie für sich («4 Spieler»), im Turnier unter dem Reiter,
der dann «Zu zweit & viert» heisst.

**Der Ablauf** (`vier.js`, ausführlich im Kopf der Datei). Ein Tablet
eröffnet, das andere tippt den Code. An jedem wählen zwei Kinder ihr Tier;
die linke Hälfte gehört der linken, die rechte der rechten, jede hat ihre
Farbe (pink, orange, türkis, violett). Auf leeren Plätzen spielt Robi – so
geht es auch zu dritt, zu zweit oder an einem einzigen Tablet
(`?gegen=zusammen`). Dann die Karte mit den Etappen (die nächste geht auf,
wenn die davor einen Stern hat), «Bereit» von allen vier, die Runde, das
Ergebnis mit bis zu drei Sternen. Jede stellt für sich «leicht» oder
«knifflig» ein. Nach jeder zweiten Runde tauschen zwei die Plätze: Nach sechs
Runden sass jede neben jeder. Alles wird gesprochen, zum Spielen muss niemand
lesen. Die Sterne merken sich beide Tablets (`vier.<seite>.sterne`).

**Die Leitung.** Der Ablauf sind Züge wie bei jedem Spiel zu zweit. In der
Runde rechnet Tablet a die Welt und schickt sie zwölfmal in der Sekunde
(`LernappZwei.live`, Stück `<runde>-1`); Tablet b schickt, was seine zwei tun
(`<runde>-2`), und zeigt die Welt 130 ms später, weich gemischt. Was ein Kind
selbst tut, sieht es sofort. Einzelne Taten tragen eine Nummer und gehen so
lange mit, bis a sie bestätigt – es geht keine verloren und keine zählt
doppelt. Fehlt das andere Tablet, steht die Welt still, und nach gut vier
Sekunden gibt es «Allein weiter» und «Zur Karte». Nach dem Neuladen geht die
Runde dort weiter, wo sie war.

**Ein neues Spiel** besteht aus `<seite>-logik.js` (Etappen, Welt, Schritt,
Ereignisse, Computer – ohne Bild und ohne echten Zufall), `<seite>.js` (Bild
und Finger) und `<seite>.css`; was der Rahmen davon braucht, steht im Kopf
von `vier.js`. Geprüft wird es ohne Browser (`scripts/vier-probe.mjs`): Vier
Robis schaffen jede Etappe, und sitzt eine nur da, gibt es höchstens einen
Stern. Im Browser: `npm run pruefen:vier` und `node
scripts/check-<seite>.mjs`. Die Sätze nimmt `scripts/vier-stimme.mjs` auf.

**Vier Hufe** (`vierhufe*.js`): Ein Pferd, vier Beine, und jedes Kind steuert
eines. Halten hebt den Huf und schwingt ihn nach vorn, Loslassen setzt ihn ab.
Der Körper kommt nur so weit, wie das hinterste Bein reicht: Wer nicht geht,
hält alle auf. Sind beide Vorder- oder beide Hinterhufe zu lang oben, plumpst
das Pferd auf den Po; alle vier zugleich sind ein Hüpfer. Zehn Etappen:
Wiese, Pfützen, Stangen, Zauberblumen (die eigenen sieht nur das andere
Tablet), Bach, Kürbisse, Nebelwald, Turm mit Rutsche, Nachtritt (jedes Tablet
leuchtet für das andere) und der Hufetanz, bei dem jede ihre Töne von «Bruder
Jakob» spielt. Drei Sterne gibt es vor der Schildkröte, zwei vor der
Schnecke; Blumen halten beide auf. Jedes Tablet rechnet seine eigenen Hufe
(`fuss`), darum setzt ein Huf auch bei träger Leitung dort ab, wo das Kind ihn
sieht.

**Zauberküche** (`zauberkueche*.js`): Zu viert wird ein Trank gebraut. Jede hat
auf ihrer Hälfte zwei bis vier Geräte mit eigener Geste: rühren, läuten,
pumpen, werfen, zapfen, mahlen, Kerzen anzünden. Über jeder Hälfte hängt ein
Auftrag als Bild, den meist eine andere ausführen muss, oft am anderen
Tablet. Da hilft nur rufen: «Wer hat die Glocke?» Vier Aufträge laufen
gleichzeitig; die Logik verteilt sie so, dass niemand länger als etwa zwei
Sekunden ohne Auftrag ist. Verpasstes gibt eine lustige Panne, nie einen
Abbruch. Zwischendurch müssen alle vier zugleich ran: Deckel zuhalten,
Kobolde kitzeln, Licht anzünden, gemeinsam rühren. Zehn Etappen, zehn
Tränke, jeder verwandelt die Tiere anders.

**Einhornsalon** (`einhornsalon*.js`): Vier schmutzige Einhörner, vier
Stationen: Waschen, Mähne, Hufe, Schmücken. An jeder steht ein Kind mit seiner
eigenen Handarbeit. Was sich das Einhorn wünscht (Shampoo, Farben, Schmuck und
wohin damit), zeigt nur die Karte am anderen Tablet: Jede hat zugleich etwas
zu tun und etwas hinüberzurufen. Wer früher fertig ist, poliert für
Extraglanz. Sind alle vier fertig, läutet die Glocke, und die Tiere traben
eine Station weiter, auch über den Bildrand aufs andere Tablet. Zehn Etappen:
Niesen, Ponybabys, Nacht, verkleideter Drache, Verkehrte Welt und zum Schluss
ein Einhorn, das über beide Tablets reicht. Jede endet mit einer Parade, in
der die Tiere so aussehen, wie die Kinder sie gemacht haben. Alle Farben
entstehen aus wenigen gemalten Blättern; ein gefärbtes Tier wird einmal gemalt
und aufgehoben (`tierBild`).

**Schwungtuch** (`schwungtuch*.js`): Vier Kinder halten ein grosses
Regenbogentuch, jede eine Ecke. Der Finger zieht die eigene Ecke hoch und
runter, und was auf dem Tuch liegt, kullert dorthin, wo es tief ist. Ziehen
alle vier zugleich hoch, wölbt sich das Tuch, und alles fliegt. Jedes Tablet
sieht das Tuch von seiner Seite, die eigenen zwei Ecken vorne (`dreh`,
`ecke`). Tablet a rechnet mit einer einfachen glatten Fläche (`hoehe`,
`neigung`); das schwingende Tuch ist ein Netz aus Federn, das jedes Tablet für
sich rechnet (`netzSchritt`). In einigen Etappen sieht das Ziel nur ein
Tablet, das andere zeigt ein Fragezeichen. Dauert es lange, hilft das Tuch
immer mehr (`hilfe`). Heruntergefallenes bringt der Pelikan zurück, verlieren
kann man nicht.

**Schloss mit zwei Stockwerken** (`doppelschloss*.js`): Tablet a zeigt das obere
Stockwerk im Mondlicht, Tablet b den Keller im Fackelschein, beide mit
demselben Grundriss. Jedes Kind zieht sein eigenes Tier mit dem Finger. Was
oben gedrückt oder gekurbelt wird, öffnet unten ein Tor, und umgekehrt. Was
drüben ist, sieht man wie durch Glas: Geister und Pupskissen sieht nur das
andere Stockwerk, also muss man reden. Zehn Etappen zu je zwei Sälen bringen
nach und nach Neues: Platten, Kurbeln, fliegende Schlüssel, Geister, Lampen,
den Lift, Kissen, den Drachen, die Badewanne und den Zaubersaal. Die Truhe
geht erst auf, wenn alle vier am Ziel stehen. Die Säle stehen als
Buchstabenbilder in `doppelschloss-logik.js`. Ein Löser geht jeden möglichen
Stand durch; `scripts/check-doppelschloss.mjs` beweist damit, dass es keine
Sackgasse gibt und jeder Kristall erreichbar ist. Denselben Löser fragt Robi,
und auch der Hinweis, wenn lange nichts geht. Wo ein Tier steht, sagt sein
eigenes Tablet; alles andere rechnet Tablet a.


## Die eigenen Spiele

Ein Spiel in der Tabelle `EIGENE` (`scripts/seiten-bauen.mjs`) steht für sich:
eine Seite, ihre Skripte, ihr Bilderordner. Es hat keine Bestenliste und
braucht kein Netz. Was es sich merkt, liegt im `localStorage` des Geräts.

**Wo es steht.** Nur dort, wo der Admin es anhakt. Im Adminbereich steht es
gleich unter den Tiers im Bereich «Eigene Spiele», vor «2 Spieler» – bei den
Spielen (Haken: Startseite) und im Turnierformular, je mit ▶ zum Ausprobieren.
Welche es gibt, sagt `EIGENE_SPIELE` in `mini-games.js`; gespeichert sind sie
im selben Feld wie die Spiele zu zweit (`zweiSpieler`), und die Regeln führen
sie in derselben Liste (`firestore.rules`, `zweiSpielerSpiele`).

- **Im Turnier** steht seine Kachel («selbst erfunden») vorne in der Zeile
  unter «Allein» (`turnier.js`, `eigeneImTurnier`). Hat das Turnier kein Spiel
  mit Bestenliste, steht es als grosse Karte vor denen zu zweit. Gezählt wird
  nichts. Der Weg hinaus (im Stall) führt ins Turnier zurück
  (`himmelszauber.js`, `hinaus`).
- **Nicht angehakt** führt kein Weg dorthin, und Suchmaschinen lassen die Seite
  aus (`noindex`). Wer die Adresse kennt, kann sie trotzdem öffnen – wie bei
  den Spielen zu zweit.

Ein neues eigenes Spiel braucht: eine Zeile in `EIGENE` und in
`EIGENE_SPIELE`, seine Kennung in `zweiSpielerSpiele`, ein Bild für die Kachel
(`ZWEI_KUNST`, `bilder/<spiel>/kachel.webp`) und eine Funktion `hinaus`.

### Himmelmagie (Dezember 2026)

`/himmelszauber`, von einem Kind erfunden – auch der Name. Er steht nur in
`EIGENE` und `EIGENE_SPIELE` (`titel`); die Kennung, die Adresse und die Dateien
heissen weiter `himmelszauber`, damit Turniere und Rekorde bleiben. Pegasus
(Flügel), Alihorn (Flügel und Horn) oder Einhorn (nur Horn, fliegt mit seinem
Zauberband), zwei von fünf Magien, dann ein Flug von der Seite: Sterne sammeln,
Wolken und Felsen ausweichen oder sie wegzaubern. Das Startbild fragt mit
einem oder zwei Einhörnern, ob man allein oder zu zweit fliegt.

* **Steuern.** Das Tier folgt der Bewegung des Fingers, nicht dem Finger
  selbst; so verdeckt ihn nichts. Die Magieknöpfe hören auf `pointerdown`,
  weil ein Browser aus dem Tipp eines zweiten Fingers keinen Klick macht.
* **Zaubern.** Ein Tipp auf eine Magie zeigt ihre drei Zauber als Bilder, die
  Zeit läuft solange fast nicht (`R.menue`). Goldig umrandet ist, was gegen das
  nächste Hindernis hilft (`hilft`). Danach lädt die Magie nach (`LADEN`).
* **Punkte.** Ein Stern 1, ein weggezaubertes Hindernis 1, eine Wand 5. Bei 100
  (`ZIEL`) ist die Stufe geschafft: hinauf in die nächste oder weiter auf den
  eigenen Rekord. `STUFEN` hält Tempo (`v`), Abstand (`luft`) und die Gewichte
  der Hindernisse (`was`) und wie viele davon auf und ab schweben (`pendel`);
  nach 100 zieht das Tempo weiter an. Wer weiterfliegt, kommt über den Knopf
  unter den Punkten trotzdem jederzeit hinauf.
* **Zu zweit** fliegen zwei Tiere miteinander, am selben Gerät. `starten`
  bekommt eine Liste `spieler`; was einem Tier gehört, steht in `R.P[nr]`, was
  beiden gehört, in `R`. Die linke Bildschirmhälfte steuert das eine, die
  rechte das andere (Tasten: WASD und Pfeile), jede Seite hat ihre Herzen und
  Magieknöpfe. Dazu haben beide immer die **Schutz-Magie** (`schuetzen`): Sie
  geht jederzeit auf und lädt nie; dafür prallen auch Sterne an ihr ab. Wer
  kein Herz mehr hat, schwebt in einer Blase, bis das andere Tier ihn berührt;
  vorbei ist es erst, wenn beide in der Blase sind. Weil zwei sammeln und
  einander helfen, liegt das Ziel bei 200 Punkten, und es ist mehr los
  (`PAAR`). Die Rekorde sind eigene (`rekorde2`), die offenen Stufen dieselben.
* **Knallwolken** (`KNALL`) glühen und zischen, wenn man in die Nähe kommt; der
  Kreis zeigt, wie weit der Knall reicht. Wegfliegen, wegzaubern oder ein
  Schild hilft; aus dem Knall fliegen Sterne.
* **Fair bleiben.** Alles kommt von vorn und ist rechtzeitig zu sehen. Von
  oben fällt nichts mehr herunter: Feuersteine gab es einmal, das Kind wollte
  sie nicht. Ein Schild hält 5 Sekunden und lädt 18: Mit zwei Schilden im
  Wechsel gäbe es sonst nichts mehr auszuweichen.
* **Der Stall.** Mähne, Schweif, Sattel, Zaumzeug je Tier. Reiterinnen, Ritter
  und die Ritterin kommen nach der ersten geschafften Stufe, der freie Himmel
  nach der dritten (`HIMMEL`, `himmelOffen`). Tier und Reiter bekommen einen
  Namen: einen aus der Liste (`NAMEN`, mit Satz) oder einen selbst
  geschriebenen. Alles bleibt auf dem Gerät. Der Zurück-Knopf im Flug führt
  hierher und sichert den Rekord.
* **Die Bilder** sind für dieses Spiel gemacht. Die Tiere liegen in Schichten
  da (Körper, Schweif, Mähne, Sattel, Zaum, Flügel); `himmelszauber-bild.js`
  färbt Haar und Leder um und biegt die Flügel in Streifen. Neue Bilder unter
  altem Namen: `STAND` erhöhen.
* **Die Stimme:** `scripts/himmelszauber-stimme.mjs` nimmt nur auf, was neu
  ist (`GOOGLE_TTS_API_KEY` in der Umgebung). Immer ganze Sätze: Einzelne
  Wörter wie «Eismagie!» nuschelt diese Stimme bis zur Unkenntlichkeit
  (`pruefen.mjs` verlangt mindestens drei Wörter). Solange sie redet, treten
  Musik und Klänge zurück; nach dem Tipp auf eine Magie kommt zuerst der
  Klang, dann der Satz. Sturm und Eis sind aufgenommene Klänge (`k-….mp3`),
  der Rest entsteht im Browser.

### Reitplatzferien (Dezember 2026)

`/reitplatzferien`, ebenfalls von einem Kind erfunden, für Kinder, die noch
nicht lesen: Alles wird vorgelesen, jeder Knopf ist ein Bild. Ein Aufklappbuch
aus Papier; allein mit einem Einhorn oder zu zweit an einem Gerät mit zweien.
Der Titel steht nur in `EIGENE` und `EIGENE_SPIELE`; im Spiel kommt er aus
`data-titel`. Land, Figuren und Namen sind eigene Erfindungen.

* **Steuern.** Wo der Finger aufsetzt, entsteht der Steuerknopf; ein Tipp auf
  den Boden schickt die Figur dorthin. Zu zweit gehört die linke Hälfte dem
  einen Kind, die rechte dem anderen. Der grosse Knopf zaubert auf das nächste
  Ziel (`W.besteZiel`), der Regenbogenknopf lässt auf- und absteigen, der
  Flügel springt und fliegt. Tasten: Pfeile und WASD.
* **Die Geschichte** (`REIHE` in `reitplatz-abenteuer.js`): springen → Teich
  (die Pferde werden Einhörner) → zaubern → Moosloch → Regen und Schlafen →
  Krone → Rennen (sechs Übungsrunden, dann das richtige) → Waffe → Grummoria →
  Fest → über die Berge → Meer (Kochen) → Insel (Feenpalast) → Magieräuber →
  Nacht → Pokal (öffnet den goldenen Ring) → Düsterland → zweites Fest → frei.
  Neue Kapitel kommen vor `frei`: Wer schon frei spielte, reitet dort weiter.
  Knöpfe kommen erst, wenn sie gebraucht werden (`stand.knopf`).
  Ein Kapitel braucht `start`, `tick` und `ziel`: Dorthin fliegen die
  Schmetterlinge (`W.wegweiser`).
* **Die weite Welt** (`reitplatz-weite.js`) liegt hinter einer Bergkette
  (x > 5300), über die man nur fliegend kommt: Bambus, Meer, Brücke, Insel,
  Dornenwald, acht Töggel. Magieräuber brauchen sechs Treffer mit Magie, fünf
  mit den Messerchen oder drei mit dem Schwert (`FEINDE` in
  `reitplatz-spiel.js`). Räuber und Kreuzchen nehmen die Magie weg
  (`A.magieWeg`); drei Einhörner bringen sie zurück (`A.hilfeKommt`). Runde
  Platten wecken Statuen, farbige Blitze rufen einen Lichtwegsauger.
* **Die Nacht** (`A.nacht`): Im Zimmer schläft man oder schleicht hinaus, an
  den Lehrerinnen vorbei in den Stall, sattelt, sammelt fünf Mondsterne und
  geht zurück ins Bett. Wer erwischt wird, fängt vor der
  Tür neu an; beim dritten Mal schlafen die Lehrerinnen ein.
* **Masken** aus dem Bastelhaus zieht man im Zimmer mit einem Tipp auf das
  Mädchen ab (`maskeUm`); sie hängen dann an der Kastentür, und ein Tipp darauf
  zieht sie wieder an. Zu zweit stehen beide Mädchen im Zimmer.
* **In die bösen Häuser kann man hinein:** Lichter suchen macht ein Haus hell
  (`stand.haus`, `stand.dhaus`). Im Düsterland öffnen fünf helle Häuser die
  Burg mit der Schattenkönigin (`stand.fertig.schatten`).
* **Nie steckenbleiben.** Verlieren gibt es nicht. Was andere Magie braucht,
  löst das Glöckchen; wer es nicht läutet, bekommt die Hilfe nach einer Weile
  von selbst. Jedes Ereignis (`E`) endet spätestens nach 100 Sekunden.
* **Frei spielen.** Der Feldstecher zeigt als Bilder, was man machen kann
  (`A.vorschlaege`); dazwischen kommen Ereignisse. Glitzer kauft Farben, Kleider
  und Sachen fürs Zimmer, die Krone bestimmt Wetter und Jahreszeit.
* **Die Bilder** sind Papierteile auf neun Bögen (`a-….webp`, Plan in
  `reitplatz-atlas.js`), von `reitplatz-figuren.js` an Gelenken bewegt. Haar,
  Mähne und Kleider färbt die Zeichenfläche beim Malen um (`B.ton`). Ist ein
  Gerät zu langsam, sinkt die Auflösung (`B.guete`). Neue Bilder oder Klänge
  unter altem Namen: `STAND` in `reitplatz-bild.js` erhöhen.
* **Die Stimme:** `scripts/reitplatz-stimme.mjs`, wie bei Himmelmagie; hier hat
  jede Figur ihre eigene. Der Spielstand liegt unter `reitplatzferien-v1`, die
  gemalten Bilder unter `reitplatzferien-blatt-…`.

## Ohne Netz

Gespielt wird auch ohne Netz – in der installierten App und im Browser, sobald
die Seite einmal mit Netz offen war: Dann liegen alle Seiten und Skripte im
Service Worker (`service-worker.js`), auch das Firebase-SDK. Bilder und Klänge
kommen dazu, sobald sie einmal geladen wurden.

**Eine Runde ohne Netz wartet auf dem Gerät** (`mini-games.js`, «Ohne Netz»):
`mini.wartet` hält Kennung, Name, Punkte, Dauer, die Uhrzeit, zu der sie zu
Ende war, und woher sie kam – auch wenn das Netz erst beim Eintragen wegbricht
(ein Fehler wie `unavailable`, nicht eine Absage der Regeln). Der Bestwert auf
dem Gerät gilt sofort, und unter dem Ergebnis steht «Ohne Netz gemerkt – die
Runde kommt in die Liste, sobald du wieder online bist.» Oben rechts auf der
Start- und der Turnierseite steht dann «Offline» (`offlineZeichen`).

**Zurück im Netz geht sie hinaus** (`sendeWartende`): wenn das Ereignis
«online» kommt, wenn die Seite wieder vorne ist und beim nächsten Laden – die
Startseite wartet darauf, bevor sie die Listen liest. Die Runden gehen
nacheinander über denselben Weg wie jede andere (`cloud.js`, `speichere`), mit
`offline: true`, ihrer eigenen Uhrzeit und ihrer Quelle: In `miniScores` zählen
sie wie gleich gespielt, die Uhr des Eintrags geht dabei nie zurück, und im
Rundenprotokoll stehen sie zu ihrer Zeit. Die Regeln lassen dafür bis zu 30
Tage zurück zu (`ohneNetzGespielt`); was älter ist, zählt in der Liste, nur
ohne Protokoll. Ist die Kennung inzwischen umgezogen (Umzüge), geht die Runde
dorthin. Was wartet, geht vor einer neuen Runde hinaus – die Reihenfolge
bleibt. Weist die Datenbank eine Runde ab (ein Spiel, das es nicht mehr gibt),
fällt sie weg, statt ewig zu warten.

**Die Listen ohne Netz** zeigen, was das Gerät zuletzt gesehen hat
(`mini.listen`, bei jedem Lesen nachgeführt), mit den eigenen wartenden Runden
darin (`mitWartenden`). Firestore antwortet ohne Netz aus seinem leeren
Zwischenspeicher; `cloud.js` (`ergebnisse`) zählt eine solche Antwort nicht
und wirft, wenn kein Spiel vom Server antwortet – sonst sähe die Liste aus wie
«noch niemand gespielt».

**Turniere ohne Netz.** Auch im Turnier wartet niemand auf die Datenbank
(`turnier.js`). Bis Oktober 2026 schon: Vor jeder Runde las die Spielseite
das Turnier frisch, meldete den Versuch per Transaktion an, und ohne Antwort
hiess es «Das Turnier ist gerade nicht zu haben» oder «zählt nicht fürs
Turnier» – an einem Abend mit sechs Geräten in einem Keller mit schwachem
WLAN konnte so kaum jemand spielen. Jetzt:

- **Das Turnier steht auf dem Gerät** (`mini.turnier.stand`, `gemerkterStand`):
  das Turnier, seine Einträge und seine Multiplayer. Turnierseite und
  Spielseite zeichnen sofort daraus; der Server frischt im Hintergrund auf.
  Nur wer das Turnier noch nie gesehen hat, braucht das Netz – die Seite
  versucht es dann von selbst weiter (3, 6, 12 … Sekunden).
- **Der Postausgang** (`mini.turnier.post`): Ein Versuch steht dort, bevor
  die Runde beginnt, ihr Ergebnis, sobald sie fertig ist. Hinaus geht es der
  Reihe nach, je Eintrag streng in der Reihenfolge der Runden (Beginn,
  Ergebnis, nächster Beginn) – sobald eine Runde beginnt oder endet, beim
  Laden jeder Seite, wenn das Netz zurückkommt, wenn die Seite wieder vorne
  ist und alle halbe Minute, solange etwas wartet. Mehrere Fenster teilen
  sich eine Sperre (`navigator.locks`). Unter dem Ergebnis steht sofort die
  Liste, wie das Gerät sie kennt – mit dieser Runde (`mitPost`); dauert es,
  dazu «Gespeichert – kommt ins Turnier, sobald die Verbindung steht». Oben
  rechts steht «Wird hochgeladen» (schmal: ein Pfeil). Neu laden hilft nicht
  gegen einen verbrauchten Versuch: Er steht schon im Postausgang.
- **Später heisst nicht zu spät:** Die Regeln nehmen einen Versuch, der laut
  seiner Uhr im Turnier gespielt wurde, bis zwei Stunden nach dem Schluss
  noch an (`firestore.rules`, `darfBeginnen`; `cloud.js` schickt die Zeit der
  Runde mit).
- **Die Turnierseite hört zu, statt zu fragen** (`cloud.js`, `turnierHoeren`,
  Firestores onSnapshot): Der ganze Stand kommt einmal, danach nur, was sich
  ändert. Bis Oktober 2026 las jedes Gerät das ganze Turnier neu, sobald
  irgendwer eine Runde beendete.
- **Die ewige Liste nebenher:** Eine Turnierrunde geht über `mini.wartet` im
  Hintergrund in die Hall of Fame, ohne danach die ganze Liste neu zu lesen;
  den eigenen Bestwert gleicht eine Spielseite im Turnier höchstens alle
  halbe Stunde ab (`gleicheAb`) – oder gleich, wenn der Adminbereich seither
  gelöscht hat (`listenStand`, seit dem 28. Dezember 2026; vorher stand eine
  gelöschte Bestmarke im Wochencup bis zu einer halben Stunde weiter da) –, und die Läufe der Gegner holt sie nur neu,
  wenn sich deren Zahl geändert hat (`geist.js`, `turnierGeistFuer`).
- **Offline vorbereiten:** Die Turnierseite fragt den Service Worker, ob
  alles da ist, um die Spiele des Turniers ohne Netz zu spielen (`STAND`),
  und lässt holen, was fehlt (`VORBEREITEN`). Wer den Link vor dem Abend
  einmal mit gutem Netz öffnet, hat danach alles auf dem Gerät. Zu sehen ist
  davon nichts – bis November 2026 stand oben ein Abzeichen («Offline 60 %»,
  «Offline bereit»), eine Auskunft für Entwickler, nicht für Spieler. Den
  Stand verrät `data-offline` am Dokument («bereit» oder der Anteil in
  Prozent) und einmal die Konsole. Der Service
  Worker holt dabei höchstens vier Dateien zugleich, zuerst den Rahmen, dann
  die Spiele des Turniers (`GLEICHZEITIG`, `SPIEL_DATEIEN`) – bis Oktober 2026
  holte er alle gut hundert auf einmal.
- **Grosse Dateien für sich** (`grosse-dateien`): Ein Spiel mit `gross: true`
  in `scripts/seiten-bauen.mjs` (bisher Ohne Bremsen, 28 MB) lädt seine Bilder
  und Klänge erst, wenn es gebraucht wird. Sie liegen in einem eigenen Speicher,
  der eine neue Fassung überlebt; ihre Adressen tragen eine Nummer (`?v=4`), und
  was unter keiner gültigen Adresse mehr steht, räumt der Service Worker weg.

Ein Multiplayer braucht das Netz: Er ist ein gemeinsamer Moment.

## Neue Fassungen

Wird auf Netlify eine neue Fassung veröffentlicht, kommt sie von selbst auf
jedes Gerät – auch mitten in einem Turnier, ohne dass jemand die App neu
laden muss (`pwa.js`).

**Gefragt wird jede Minute**, solange eine Seite zu sehen ist, dazu beim
Laden und beim Zurückkommen in die App: nach `service-worker.js`, dessen
Fassung (`FASSUNG`, `scripts/seiten-bauen.mjs`) sich mit jeder Änderung
ändert. Bleibt er gleich, antwortet Netlify mit «unverändert» – ein paar
hundert Byte, kein Lesevorgang in der Datenbank. Bis Dezember 2026 fragte nur
das Laden und das Zurückkommen: Wer Runde um Runde auf derselben Seite
spielte oder die Turnierseite offen liess, bekam eine Korrektur erst nach
einem Neuladen von Hand.

**Die neue Fassung lädt im Hintergrund** (der Service Worker holt alle
Dateien, vier zugleich) und übernimmt dann die Seite. Neu geladen wird erst,
wenn es nichts zerstört:

- **Sofort**, wo nichts läuft: auf der Start- und der Turnierseite, in einem
  Spiel vor der ersten Runde – ausser jemand tippt gerade in ein Feld, ein
  Fenster ist offen (die Gesamtwertung) oder eine Runde ist zur Datenbank
  unterwegs. Dann, sobald das vorbei ist.
- **Nie in einer Runde** – von «Start» bis zur Tafel (`game-shell.js`,
  `LernappBusy`), auch nicht, wenn die App kurz im Hintergrund ist: Wer eine
  Nachricht liest, kommt zu seiner Runde zurück. Ebenso wenig in einer
  Partie zu zweit (`zwei.js`) und während eines Live-Abends (`live.js`).
  Die Runde läuft in der alten Fassung zu Ende und zählt wie jede andere.
- **Nach der Runde** bleibt die Tafel stehen (Punkte, Platz, Namensfeld).
  Wer «Noch einmal» tippt, bekommt statt der nächsten Runde die Seite in der
  neuen Fassung und beginnt dort – im Turnier kostet das keinen Versuch, der
  zählt erst beim Start. Wer zur Hall of Fame oder zum Turnier geht, ist
  ohnehin in der neuen Fassung; wer die App weglegt, findet sie beim
  Zurückkommen.
- Nie, solange eine Meldung unterwegs ist (`mini-games.js`,
  `speichertGerade`; `turnier.js`, `postUnterwegs`).

Danach steht unten kurz «Neue Version geladen». Von der Veröffentlichung bis
zum Neuladen vergehen so höchstens gut eine Minute und der Download – bei
jemandem mitten in einer Runde bis zu deren Ende.

**Der Adminbereich ist nicht dabei.** Er lädt kein `pwa.js`, und der Service
Worker reicht seine Seite und `admin.js` am Zwischenspeicher vorbei
(`nurVomServer` in `scripts/service-worker-vorlage.js`): Sie kommen bei jedem
Besuch vom Server, also gleich in der neuen Fassung. Bis Dezember 2026 nahm
der Service Worker sie wie jede andere Seite – zuerst aus dem Speicher, die
neue im Hintergrund. Nach einem Publish zeigte der erste Besuch darum noch die
alte Fassung (das Archiv der Anti-Cheat-Berichte fehlte, bis man neu lud).

## Vollbild

Jedes Spiel füllt das Bild: Die Spielfläche reicht bis an den linken, rechten
und unteren Rand, oben bleibt ein ruhiger Streifen mit den Knöpfen, der Uhr und
den Gegnern (`styles.css`, Die Bühne). Die Landschaft aus der App baut die
Bühne nicht mehr auf. Die Spiele mit einer Leinwand haben eine breiteste
Welt (Turmbau, Brückenbauer, Drehscheibe, Lianenschwung, Tunnelflug); auf
einem sehr flachen Bild steht ihre Fläche in der Mitte, statt oben ein Stück
Welt zu verlieren.

**Auf dem Handy** (hochkant bis 760 px breit, quer bis 500 px hoch) ist das
Spiel das ganze Bild: Die Spielfläche beginnt ganz oben und reicht bis an
alle vier Ränder, auch bei den Spielen mit breitester Welt. Der Streifen oben
ist durchsichtig; darüber schweben nur die Knöpfe, der Zähler (auf einem
eigenen Schild), die Uhr und die Gegner-Schalter, alle deckend. Was ein Spiel
selbst oben zeigt – der Satz vor dem ersten Zug, die Meter, die Scheibe –,
rückt unter sie: in CSS um `--cm-oben`, auf der Leinwand um das, was
`game-shell.js` misst (`frei`). Drehscheibe, Schwerkraft-Läufer und Tunnelflug
haben ein festes Bild (Scheibe, Korridor, Band): Es steht ganz im freien Teil,
und unter den Knöpfen geht nur die Landschaft weiter. Die Spiele ohne
Leinwand behalten ihre Fläche unter der Leiste – Kacheln, Fische und Kessel
gehören nicht unter einen Knopf.

Die Leiste oben fängt selbst keine Tipps, nur ihre Knöpfe: Auf dem Handy quer
stehen die Gegner-Schalter in ihrer Zeile, und ein Finger darauf traf früher
die Leiste und startete das Spiel, statt den Gegner abzuschalten.

Oben rechts, neben dem Ton, holt ein Knopf das Spiel ins Vollbild des
Browsers – ohne Adressleiste, auch ohne die App zu installieren. Denselben
Knopf gibt es rechts im Balken der Startseite und der Turnierseite und im
Kopf des Adminbereichs. Ihn gibt es nur, wo der Browser das einer Seite
erlaubt (am Computer, auf Android; auf dem iPhone nicht), und nicht in der
installierten App, die ohnehin im Vollbild startet.

**Unten bleibt im Vollbild Luft** – auf der Startseite und in den Spielen zu
zweit (`--vr-unten` in jeder Rechnung, wie gross ein Brett sein darf). Manche Android-Tablets (gesehen bei
Xiaomi und Samsung, in der installierten Turnier-App) lassen im Vollbild die
Navigations- oder Taskleiste über dem Bild stehen, ohne es dem Browser zu
sagen: `safe-area-inset-bottom` bleibt 0, die Seite hält die ganze Höhe für
sichtbar. Auf der Startseite, die genau so hoch ist wie das Bild, lag die
Kachelreihe dann halb unter der Leiste – man sah die Bilder, aber nicht die
Namen der Spiele. Darum hält die Kachelreihe im Vollbild auf einem
Touch-Gerät (`display-mode: fullscreen` und `pointer: coarse`) unten
immer 64 px Abstand (`--ar-unten`), auf dem Handy quer 24 px; sonst nur den
sicheren Rand des Geräts.

Bei den Spielen zu zweit gilt dasselbe. Dazu stehen Schatzkarte,
Wackelturm und das Zwillings-Labyrinth auf einem flachen Tablet quer (561 bis
760 px hoch – im Browser mit Adressleiste oder in der App mit Leiste oft so)
wie auf dem Handy quer: links das Spielfeld, rechts Namen, Satz und Knöpfe;
untereinander blieb dort kaum Platz, oder es ragte unten hinaus. Das Feld des
Zwillings-Labyrinths richtet sich nach Breite und Höhe (`--zl-hoehe`), weil
die erzeugten Labyrinthe verschieden geformt sind. Malen und Raten steht so
auf jedem Tablet quer, damit das Blatt so gross wie möglich wird. `check-zwei.mjs` prüft bei
jedem Spiel auf drei Tablets (1280 × 800, 1180 × 650, 800 × 1280), mit 64 px
Leiste unten, dass beim ersten Zug alles im Bild steht.

Das Vollbild bleibt, bis man es selbst beendet – mit dem Knopf, mit Esc oder
der Zurück-Geste –, auch über das Ende der Runde und jeden Seitenwechsel
hinaus, wie in der installierten App (`vollbild.js`). Ein Browser verlässt
das Vollbild sonst bei jedem Seitenwechsel. Deshalb bleibt im Vollbild die
Seite stehen, auf der es begann, und ab dem nächsten Weg öffnen sich die
Seiten in einem Fenster, das sie ganz ausfüllt (der Rahmen). Die alte Seite
hält dabei an: keine Schleife, kein Ton. Die Adresse oben und der Name im Tab
wandern mit, der Zurück-Weg des Browsers führt Seite um Seite zurück. Wer das
Vollbild verlässt, bleibt im Rahmen und merkt davon nichts; ein Neuladen
räumt ihn weg.

**Nichts lässt sich markieren.** Ein Kind hält den Finger einen Moment zu
lange auf einem Wort – «Übungsrunde» –, und das Tablet markiert es und bietet
«Suchen» an: ein Tipp, und es steht in einem neuen Tab. Deshalb ist in der
ganzen App kein Text markierbar (`styles.css`, `user-select` auf `html`),
lange Tipps öffnen kein Menü, und Bilder lassen sich nicht wegziehen
(`mini-games.js` fängt `selectstart`, `contextmenu` und `dragstart` ab). Nur
Eingabefelder bleiben, wie sie sind – den eigenen Namen will man korrigieren
können.

## Firebase

Eigenes Projekt (`games-a0cd4`), eigene Datenbank, eigene Anmeldung – mit der
Kids-App teilt das hier nichts mehr. Wie das eingerichtet ist und was einmalig
von Hand gemacht werden muss (Dienstkonto, GitHub-Umgebung, Authorized
Domains), steht in [FIREBASE.md](FIREBASE.md).

`firestore.rules` im Repository ist die Wahrheit: Ein Merge nach `main`
veröffentlicht die Regeln. In der Console wird nichts von Hand geändert.

Was in der Datenbank steht, beschreibt der Kopf von `cloud.js`: `miniScores`
(je Spiel und Spieler die Summen), `miniRunden` (jede Runde einzeln, siehe
unten beim Adminbereich), `miniGeister`, `miniLaeufe` (jede Runde mit
Aufzeichnung, siehe **Anti-Cheat**), `config/miniGames`, `miniTurniere`,
`antiCheat/bericht` und `antiCheatBerichte` (das Archiv aller Berichte).
Abgefragt wird immer nur über ein einziges Feld – es braucht
keinen zusammengesetzten Index und damit keine Datei, die jemand von Hand
nach Firebase bringen muss.

### Was gelesen wird – und was nicht noch einmal

Firestore rechnet jedes Dokument ab, das es liefert (eine leere Abfrage als
eines, ein Strom beim Start alle Treffer und danach jedes geänderte), frei
sind 50 000 am Tag. Im November 2026 lag die arcade bei 65 000 bis 85 000: Die
Startseite las bei jedem Aufruf die ganze Hall of Fame (gut 500 Dokumente),
jede Runde las die Liste ihres Spiels zweimal ganz und die Läufe der Gegner
neu, jede Spielseite fragte nach allen Einträgen unter dem eigenen Namen, die
Turnierseite las bei jeder Rückkehr das ganze Turnier, und der Adminbereich
nach jeder Aktion alles. Seither gilt:

| Was | Gelesen wird | Ganz wird gelesen |
|---|---|---|
| Hall of Fame (Startseite, `cloud.js` `ergebnisse`) | nur, was seit dem Stand auf dem Gerät geschrieben wurde: eine Abfrage `updatedAt > Stand` über alle Spiele | beim ersten Mal, nach 24 Stunden, nach dem Stempel des Adminbereichs, ein Spiel, das das Gerät noch nicht hat |
| Liste auf der Spielseite | dasselbe, höchstens 40 Änderungen – sind es mehr, ihr Spiel ganz | ohne Stand auf dem Gerät (eine Spielseite allein legt keinen an) |
| nach einer Runde | nichts: die eigene Runde trägt die Seite aus der Antwort von `speichere` ein; neu gelesen wird erst, wenn die Liste älter als eine Minute ist | – |
| Läufe der Gegner (`geister`, `turnierGeist`) | je Kennung einmal, solange in der Liste dieselbe Zahl steht – je Seite, und gefundene Läufe auch über die Seite hinaus (IndexedDB `arcade-laeufe`, höchstens 300) | wenn sich die Zahl in der Liste ändert |
| eigene Kennung und Stamm-Kennung (`vonKennung`, `unterNamen`) | zwölf Stunden je Kennung und Name nichts | danach, bei neuem Namen oder neuer Kennung, nach dem Stempel |
| Umzug (`umzug`) | auf jeder Seite (ein Dokument) – nach einem Zusammenführen sofort richtig | – |
| `config/miniGames` | einmal je Seite | nach dem Schreiben im Adminbereich |
| öffentliche Turniere (Startseite) | alle fünf Minuten, nur solange die Seite zu sehen ist | – |
| Turnierseite (`turnierHoeren`) | ein Strom nur auf das, was seit dem Stand auf dem Gerät geschrieben wurde | beim ersten Mal, nach sechs Stunden, wenn das Turnier neuer ist als die gemerkte Liste |
| Spielseite im Turnier | erst das Turnier, dann nur das Geänderte (`turnierGeaendert`) | ohne ganze Liste auf dem Gerät, wenn das Turnier neuer ist |
| eine Runde im Wochencup (der Platz in der Woche) | das Turnier und das Geänderte der ganzen Woche – die Liste auf dem Gerät (`mini.turnier.stand`, die Startseite legt sie an) wird nachgeführt | wie die Spielseite im Turnier; danach wieder nur das Geänderte |
| Adminbereich | beim Aufbau und nach einer Aktion nur das Geänderte: die Einträge (`eintraegeSeit`, gemerkt in `mini.admin.eintraege`), die Turniere und die Wochen des Wochencups (`turnierGeaendert`, gemerkt in `mini.admin.turniere`); Gelöschtes fällt hier gleich weg; Einträge beendeter Turniere beim Aufklappen | der erste Aufbau auf einem Gerät, «Neu laden», nach 24 Stunden (laufende Turniere), nach dem Stempel eines anderen Geräts (die Einträge), wenn ein Turnier neuer ist als gemerkt |

Die Listen der Hall of Fame liegen in `localStorage` (`mini.wolke.listen`),
mit dem Stand des Servers, bis zu dem sie stimmen: der jüngsten Uhr
`updatedAt` darin. Gefragt wird nach `updatedAt > Stand − 2 Minuten` – was
in den zwei Minuten schon da war, kommt eben noch einmal. Damit jede Änderung
mitkommt, setzt jeder Schreibweg `updatedAt`: jede Runde (`speichere`), jedes
Umbenennen (`schreibeNamen`, `admin.js` `benenneUm`), jedes Zusammenführen.
Ein Dokument ohne `updatedAt` (älter, seither nie geschrieben) kommt beim
vollen Lesen mit; ändert es sich, bekommt es die Uhr.

Was so nicht ankommt, ist ein Löschen: Ein gelöschtes Dokument ändert sich
nicht mehr. Deshalb setzt der Adminbereich nach jedem Löschen und
Zusammenführen einen Stempel in `config/miniGames` (`listenStandMs`,
`cloud.js` `setzeListenStand`), und die nächste Startseite liest einmal alles.
Im Turnier hat dieselbe Aufgabe die Uhr des Turniers: `loescheTurnierEintraege`
setzt sie neu. Steht vorne danach jemand anders oder niemand mehr, sagt die
Spielseite es den Schaltern über der Bühne (`turnier.js`, `frischLaden` →
`mini-turnier-spitze` → `geist.js`): Platz 1 von der alten Liste auf dem
Gerät bleibt nicht bis zur nächsten Runde stehen. Und für alles, was trotzdem durchrutscht (ein anderes
Admin-Gerät, eine Umbenennung von einer Fassung vor November 2026), lesen
Startseite und Turnierseite nach 24 bzw. sechs Stunden ohnehin ganz.

Was die Seite gelesen hat, zählt `cloud.js` je Funktion mit:
`MiniCloud.lesevorgaenge()` in der Konsole. `npm run pruefen:lesen` fährt die
gewöhnlichen Wege gegen den Firestore-Emulator ab und zählt mit – im
November 2026 (Emulator, 479 Einträge in 55 Spielen):

| Ablauf | vorher | nachher |
|---|---|---|
| Startseite, erster Aufruf (ganz) | 484 | 482 |
| Startseite, zweiter Aufruf | 484 | 4 |
| Startseite nach einer fremden Runde | 484 | 5 |
| die erste Spielseite (Name und Kennung prüfen) | 152 | 146 |
| eine Runde (Ende und Neustart) | 64 + 7 | 1 + 1 |
| zurück zur Startseite | 485 | 5 |
| ein weiteres Spiel laden | 153 | 4 |
| Turnier: Spielseite laden | 15 | 13 |
| Turnier: eine Runde | 13 | 12 |
| zurück zur Turnierseite | 92 | 4 |
| Turnierseite, nachdem der Admin ein Spiel geleert hat (ganz) | 83 | 83 |
| Admin: aufbauen (ganz) | 569 | 567 |
| Admin: eine Aktion | 585 | 13 |
| Admin: einen Eintrag löschen | 1 490 | 31 |
| Startseite nach dem Löschen (ganz), danach | 485, 485 | 483, 6 |

Im Dezember 2026 stieg das Lesen wieder, auf 35 000 bis über 50 000 am Tag
– an einem Morgen 10 000 in gut einer Stunde. Zwei Wege waren neu dazu
gekommen, die die Messung noch nicht kannte: Jede Runde im Wochencup las
alle Einträge der Woche, um den Platz darin zu zeigen (bei hundert Einträgen
hundert Lesevorgänge je Runde – wer viel spielt, spielt hundert Runden), und
jeder Aufruf des Adminbereichs las alle Einträge, die laufende Woche zweimal
und jede vergangene Woche ganz. Seither (Emulator, 536 Einträge, eine Woche
mit 45 Einträgen):

| Ablauf | vorher | nachher |
|---|---|---|
| eine Runde im Wochencup | 51 | 5 bis 8 |
| Adminbereich, der nächste Aufbau auf demselben Gerät | 837 | 43 |
| Adminbereich, erster Aufbau auf einem Gerät (ganz) | 1 491 | 1 443 |

Die Realtime Database (wer spielt, Zuschauen, Multiplayer) zählt hier nicht
mit: Sie rechnet nicht nach Lesevorgängen ab, sondern nach übertragener
Datenmenge und gleichzeitigen Verbindungen – und im Kasten «Datenbank heute»
des Adminbereichs steht nur Firestore.

## Der Adminbereich

`/admin`. Drei Wege hinein – Google, E-Mail-Link, Passwort (eine Adresse
für beide: mit Passwort «Anmelden», ohne «Link per E-Mail»). Dahinter steht,
was in der Bestenliste steht: Zahlen, alle Spieler, jedes Spiel mit seinen
Einträgen, die Turniere. Und was kein Gast darf: löschen und Turniere
ausrichten.

In der App gibt es keinen Anmeldeknopf. Wer aber im Adminbereich angemeldet
ist und von dort zu den Spielen geht, findet rechts im Balken der Startseite
(und der Turnierseite) einen Knopf zurück. Die Spielseiten können die
Anmeldung nicht selbst lesen – sie laden firebase-auth gar nicht erst –,
deshalb merkt sich `admin.js` im localStorage (`mini.admin`), dass hier ein
Admin angemeldet ist, und nimmt es beim Abmelden wieder weg. Ein Schutz ist
das nicht und muss keiner sein: Wer das Merkzeichen von Hand setzt, bekommt
einen Knopf, der zur Anmeldung führt.

Dafür gibt es die Anmeldung überhaupt. Eine Liste, in die jeder ohne Konto
schreiben darf, ist irgendwann eine Liste mit einem Namen darin, den man dort
nicht haben will.

**Aufbau.** Fünf Bereiche, zuerst alle zugeklappt – nur Titel und Zahl; ein
Tipp auf den Kopf klappt auf:

    Aktivität  wer zuletzt gespielt hat, welche Runden und wie lange (siehe
               Die Aktivität); im Kopf statt einer Zahl, wer gerade was
               spielt oder wer zuletzt
    Wochencup  die Vorgaben, der Plan der nächsten Wochen, das Bonusspiel,
               die früheren Wochen (siehe Der Wochencup)
    Turniere   anlegen, ändern, anhalten, Multiplayer
    Spiele     ein Feld je Spiel: das Kästchen für die Startseite, das Tier,
               ▶; ein Tipp auf das übrige Feld öffnet das Fenster des Spiels
               mit seinen Zahlen und der Bestenliste
    Spieler    eine Zeile je Name; ein Tipp auf den Namen öffnet seine
               Auswertung, der Haken davor wählt ihn zum Zusammenführen

(Bis zum 18. November 2026 waren «Spiele» zwei Bereiche: «Welche Spiele
gespielt werden» mit den Haken und den Tiers, und «Spiele und Bestenlisten»
mit einer Zeile je Spiel, die ihre Bestenliste aufklappte. Bis zum
6. Dezember 2026 standen oben fünf Kacheln – Turniere, offene Spiele,
Spieler, Einträge, Runden –, die je einen Bereich aufklappten. Bis zum
10. Dezember 2026 stand die Aktivität immer offen da.)

**Die Aktivität** (`admin.js`, `baueAktivitaet`) zeigt die letzten 14 Tage,
gerechnet aus den einzelnen Runden (`miniRunden`). Der Filter oben oder ein
Tipp auf einen Balken gilt für alles darunter: Zahlen, Balken, Spieler,
Rekorde, Neue und Meistgespieltes. Nur der Kopf, «Jetzt live» und «Datenbank
heute» bleiben, wie sie sind:

    Kopf          wer gerade was spielt («Mia spielt Liftboy», bis drei
                  mit ihrem Spiel, darüber nur die Namen) oder wer zuletzt –
                  auch zugeklappt; aufgeklappt zuoberst, wie viele Spieler,
                  Einträge und Runden es insgesamt gibt
    Jetzt live    nur solange jemand spielt: je Spieler ein Feld mit Spiel,
                  Punkten und wo (Wochencup, Turnier oder App)
    Filter        woher die Runden kommen: alles, nur App, der Wochencup
                  (alle Wochen oder eine), andere Turniere (alle oder
                  eines), Multiplayer. Darunter Schalter für die Zeit, sie
                  wählen dieselben Balken wie ein Tipp: Heute, Gestern,
                  7 Tage, 14 Tage – oder Wochen, Monate. Eine einzelne
                  Woche und ein Turnier bis 14 Tage zeigen ihre eigenen
                  Tage, auch die, die noch kommen; ein längeres seine
                  letzten Tage, Wochen oder Monate. «Aufheben» zeigt wieder
                  alles
    Die Zahlen    Spieler, Runden, Spielzeit über das, was der Filter zeigt
                  – darunter die Köpfe derer, die gespielt haben (ein Tipp
                  öffnet die Auswertung)
    Spielzeit     ein Balken je Tag (die letzten 14, die Vorgabe), je Woche
    je Tag,       (12, mit der Kalenderwoche) oder je Monat (12; was vor den
    Woche, Monat  ersten Runden liegt, fällt weg, sechs bleiben), heute
                  rechts; beschriftet sind heute und der längste, alles
                  andere sagt der Hinweis über dem Balken. Ein Tipp auf
                  einen Balken zeigt überall nur ihn (noch einmal oder «Alle
                  Tage»: wieder alle). Mehrere: mit Ctrl oder ⌘ dazu und ab
                  (am Mac auch Ctrl+Klick), mit Shift von–bis; ohne Tasten
                  schaltet «Mehrere Tage» jeden Tipp aufs Dazuwählen
    Zuletzt       je Name ein Bereich – jeder Name nur einmal –, über die
    gespielt      gewählten Tage zusammengezählt (sonst alle), wer
                  gerade spielt zuerst, dann, wer zuletzt spielte. Darüber
                  die Tage und was sie zusammen ergeben. Je Name eine
                  Karte, zugeklappt nur ihr Kopf: wann (an einem Tag von–bis, sonst «zuletzt …
                  · an 3 Tagen»; wer gerade spielt: «seit»), das letzte
                  Spiel mit der Uhrzeit seiner letzten Runde (wer gerade
                  spielt: sein Spiel, «jetzt»), Runden und Spielzeit. Ein
                  Tipp auf den Kopf klappt auf: ein Streifchen der 14
                  Tage, die Spiele mit Anzahl, Bestem
                  und Rekord/Bestwert (ein Tipp öffnet das Spiel),
                  «Auswertung» – und «… Runden zeigen», ein zweites
                  Aufklappen: jede Runde für sich, über mehrere Tage nach
                  Tagen: Uhrzeit, Punkte, Dauer, woher (Turnier,
                  Multiplayer). Was offen ist, bleibt beim Neuzeichnen
                  offen. Acht Namen, «Weitere» holt die nächsten
    Datenbank     Lesen, Schreiben, Löschen von heute gegen das
    heute         Gratiskontingent von Firestore (ab 80 % gold, darüber rot)
                  und das Lesen der letzten 14 Tage – dieselben Zahlen wie in
                  der Firebase-Konsole, aus Cloud Monitoring über die Netlify
                  Function netlify/functions/nutzung.mjs (einzurichten:
                  FIREBASE.md, «Die Nutzung im Adminbereich»)
    Rekorde und   je Spiel und Name die Runde dieser Tage, die den heutigen
    Bestwerte     Bestwert erreichte (nicht die allererste dort); ein
                  Rekord ist einer, der heute vorne steht. Ist ein einzelnes
                  Turnier gewählt, zählt nur, was darin gespielt wurde. Ein
                  Schalter zeigt nur die Rekorde (Vorgabe) oder nur die
                  Bestwerte, je mit ihrer Zahl
    Neu dabei     wessen erster Eintrag in diese Tage fällt
    Meistgespielt die Spiele nach Runden

Zu welchem Turnier eine Runde gehört, steht nicht in ihr, nur, dass sie aus
einem kommt. `turnierZuordnung` sucht es heraus: das Turnier, das zu der Zeit
lief, das Spiel hatte und in dem der Spieler einen Eintrag hat. (Bis zum
31. Dezember 2026 gab es keinen Filter und keine Wochen und Monate; oben
standen zwei Kacheln, «Heute» und «Letzte 7 Tage».)

Gelesen wird sparsam. Nur das erste Mal auf einem Gerät alle Runden der 14
Tage (`cloud.js`, `rundenAb`). Danach merkt sich das Gerät, was es hat
(IndexedDB, `arcade-admin`; ohne sie localStorage, dort nur die 14 Tage), und
je Eintrag, wie viele Runden er damals zählte. Ältere Runden – für Wochen,
Monate und vergangene Turniere – liest es erst, wenn jemand sie sehen will,
nur die, die ihm fehlen, und nur einmal (`aktivAelter`). Was seither dazukam,
sind genau die Runden mit den Nummern danach – die werden einzeln gelesen
(`rundenNach`), sind es mehr als 40 mit einer Abfrage ab dem letzten Mal; so auch nach «Neu laden», denn eine Runde wird
nie geändert. Gelöschte, umgezogene oder neu angelegte Einträge fallen dabei
von selbst weg. Solange die Seite offen ist, kommt jede neue
Runde als Strom dazu (`rundenHoeren`, ein Lesevorgang je Runde); jede Minute
wird ohne zu lesen neu gezeichnet («vor 3 min»).

**Wer gerade spielt**, kommt nicht aus den Runden, sondern live aus
denselben Zetteln wie auf der Startseite und im Wochencup (`admin.js`,
`aktivLive`; siehe «Wer gerade spielt» unter Turniere): die der App, die der
laufenden Woche und die der Turniere, die gerade laufen. Wer eine Runde
beginnt, steht eine Sekunde später da; wer eine beendet, noch eine Minute
(«Pause», zwischen zwei Runden); wer mittendrin weggeht, höchstens noch 45
Sekunden. Anders als auf der Startseite steht auch der eigene Name da.
Firestore liest dafür nichts. Im Multiplayer und in Turnieren ohne Live gibt es keine Zettel –
wer dort spielt, steht erst mit seinen fertigen Runden da. (Bis zum
25. Dezember 2026 hiess «spielt gerade», die letzte fertige Runde sei weniger
als zehn Minuten her: Wer aufhörte, stand noch zehn Minuten da, und wer
anfing, erst nach seiner ersten Runde.)

**Spiele** (`admin.js`, `baueSpiele`). Die Felder stehen nach Tier gruppiert
– oder in einer Reihe nach Name, Spielern, Runden, Spielzeit oder dem
letzten Mal (`ORDNUNG`, die Auswahl neben dem Filter). Nur das Kästchen ist
der Haken: Ein Tipp daneben legt nichts um – auf der Startseite wäre es
sofort gespeichert. Unter dem Namen steht, wie viele spielen und wie oft
(«noch nie gespielt»), zuerst das, wonach geordnet ist. «Alle anhaken» und
«Alle abwählen» speichern in einem Mal; mit einem Filter gelten sie nur für
die gezeigten Spiele und sagen das. Was von Spielen übrig ist, die es nicht
mehr gibt, steht am Schluss («Kein Spiel mehr»), ohne Kästchen – aber mit
Fenster, damit es sich wegräumen lässt.

**Das Fenster eines Spiels** (`zeigeSpielFenster`), über dem Adminbereich wie
die Auswertung eines Spielers: oben das Tier, ob es auf der Startseite
steht, und «▶ Spielen»; dann Spieler, Runden, Spielzeit, der Rekord mit
seinem Namen und wann zuletzt gespielt wurde. Darunter die Bestenliste, ein
Eintrag je Gerät: Platz, Name (ein Tipp öffnet seine Auswertung), Punkte,
Runden, Spielzeit, Zuletzt – nach jeder Spalte zu sortieren –, und je
Eintrag «Namen ändern» und «Löschen». Ganz unten «Bestenliste leeren». Nach
jeder Änderung wird neu gelesen, und das Fenster steht wieder da.

**Dasselbe Spiel im Wochencup und in Turnieren** (seit dem 28. Dezember 2026,
`spielInTurnieren`): Unter der Bestenliste steht, in welchem laufenden
Wochencup oder Turnier das Spiel Einträge hat, wer dort vorne liegt und mit
wie viel – und «Hier leeren» (`loescheTurnierEintraege`: Einträge, Läufe und
Rekorde dieses Spiels, die anderen Spiele bleiben). «Bestenliste leeren»
fasst diese Listen nicht an, und seine Rückfrage sagt es. Vorher sagte das
Fenster davon nichts: Ohne Bremsen war geleert, «Noch hat niemand gespielt»
stand da, und im Wochencup lag der Rekord weiter vorne – leeren liess er sich
nirgends, denn die Wochen stehen nicht unter «Turniere». Mit einem Turnier im
Filter steht nur dieses da, auch wenn es vorbei ist.

Was aufgeklappt ist, wonach sortiert und geordnet und wie gefiltert wird,
merkt sich der Tab (`sessionStorage`, `mini.admin.ansicht`): Nach «Neu
laden» oder einem Löschen steht alles wieder so da. Die Tabellen der
Spieler, der Auswertung und der Bestenliste lassen sich nach jeder Spalte
sortieren (ein Tipp auf die Überschrift, ein zweiter dreht um). Ein Filter gilt für den ganzen Adminbereich: nach Tier, nach dem,
was auf der Startseite steht (oder nicht), oder nach einem Turnier – «Tier 1»
heisst dann bei den Spielern auch: Platz im Schnitt in Tier 1. Bei den
Spielern sucht ein Feld nach dem Namen, und ein Zeitraum zeigt nur, was darin
gespielt wurde (siehe **Zeitraum**).

**Ein Turnier im Filter** heisst: nur, was in diesem Turnier gespielt wurde
(`admin.js`, `imTurnierEintraege`). Bis zum 29. November 2026 hiess es nur
«die Spiele dieses Turniers» – gezählt wurde aus `miniScores`, und so stand
jeder da, der eines dieser Spiele je in der App gespielt hatte. Jetzt kommen
Spieler, Spiele und Auswertung aus den Einträgen des Turniers: bei den
Spielern nur, wer darin spielte, mit Spielen, Versuchen (Runden), Platz und
Bestwert dort – auch wer nur im Turnier spielte und in der App gar keinen
Eintrag hat. Die Spielzeit steht in den Einträgen eines Turniers nicht; sie
kommt aus dem Rundenprotokoll, aus den Runden im Zeitfenster des Turniers
(eine Bereichsabfrage, einmal je Stand), die `turnierZuordnung` diesem
Turnier gibt. Mit einem Zeitraum rechnet alles aus den Versuchen darin. Im
Spielverlauf einer Auswertung stehen dann nur die Runden dieses Turniers
(Versuche und Multiplayer). Die Multiplayer zählen in der Liste nicht mit –
sie haben keine Spiele, nur einen Endstand; den zeigt der Stand beim
Turnier. Gelöscht wird mit einem Turnier im Filter nichts: Die Einträge
eines Turniers tragen dieselben Kennungen wie die in der App, «Löschen»
träfe die in der App. Das Fenster eines Spiels zeigt deshalb nur die
Bestenliste im Turnier, ohne «Namen ändern», «Löschen» und «Bestenliste
leeren»; entfernt und geleert wird beim Turnier im Bereich «Turniere».

**Die Auswertung eines Spielers** (ein Fenster über dem Adminbereich): wo er
überall gespielt hat, je Spiel der Platz (von wie vielen), der Bestwert, die
Runden, das erste und das letzte Mal; dazu die Zahlen zusammen – Spiele,
Runden, Platz im Schnitt, erste Plätze, Podestplätze – und in welchen
Turnieren er auf welchem Platz steht. Oben stehen die Zahlen; «Je Spiel»,
«Turniere» und «Spielverlauf» darunter sind seit dem 29. November 2026
zugeklappt, nur Titel und Zahl, und klappen mit einem Tipp auf (`dashTeil`).
Geht das Fenster nach einer Änderung wieder auf (ein Löschen, «Namen
ändern»), bleibt offen, was offen war; neu geöffnet ist wieder alles zu.
Ebenso im Fenster eines Spielers im Turnier. Mit einem Zeitraum gilt das alles für
die Runden darin. Aufräumen geht dort auch: ein einzelnes
Ergebnis löschen, den Namen in allen Spielen und Turnieren
ändern (die Geräte übernehmen ihn beim nächsten Öffnen), von mehreren Geräten
zusammenführen – und «Löschen…» (`loeschWahl`). Ein Name ist dabei, was er überall ist:
gross oder klein geschrieben derselbe, auf allen Geräten zusammen.

**Einen Spieler löschen.** «Löschen…» in seiner Auswertung klappt darunter
auf, was es von ihm gibt, zum Abhaken – angehakt ist alles:

- **Hall of Fame:** je Spiel seine Einträge (alle Geräte), mit Bestwert,
  samt bestem Lauf und Runden.
- **Turniere und Wochencup:** je Turnier seine Einträge, mit Zahl und
  Zustand (läuft, beendet …), samt Läufen und Rekorden
  (`cloud.js`, `loescheTurnierEintraege`). Gefunden wird er dort über den
  Namen, wie bei «Entfernen» beim Turnier.

Der Knopf sagt, was geschieht: «Alles löschen (4 Einträge)» oder, sobald
etwas abgehakt ist, «Auswahl löschen (3 Einträge)». Davor fragt der
Adminbereich noch einmal nach und zählt auf, was weggeht und dass der Rest
stehen bleibt. Gelöscht werden kann erst, wenn die Turniere gelesen sind –
sonst hiesse «Alles» nicht alles. Ein Turnier, das sich nicht lesen lässt,
steht als Hinweis da; dort bleibt alles. Wer nur im Turnier spielte (mit
dem Turnier im Filter), bekommt nur die Turniere angeboten: Seine Kennung
ist dieselbe wie in der App, und dort hat er nichts. Der Endstand eines
Multiplayers bleibt, wie er ist – er ist ein Dokument für alle. Die Seiten
der Turniere lesen nach dem Löschen einmal alles (das Turnier bekommt eine
neue Uhr), die Startseiten ebenso (der Stempel in `config/miniGames`).

Bis Dezember 2026 hiess der Knopf «Alle … Einträge löschen» und löschte nur
die Hall of Fame. Ein gelöschter Bot stand danach noch im Wochencup und war
dort im Bereich «Turniere» einzeln zu entfernen.

**Der Spielverlauf.** In der Auswertung steht unter den Turnieren jede
einzelne Runde: Tag und Uhrzeit auf die Sekunde (wann sie zu Ende war; beim
Darüberfahren auch, wann sie begann), Spiel, Punkte, Dauer und woher –
«App», «Turnier · Herbstcup» oder «Multiplayer · Herbstcup», dazu «ohne
Netz», wenn sie später hochgeladen wurde. Nach Tagen gruppiert, je Tag mit
der Zahl der Runden und ihrer Dauer, die neuesten zuerst («Älteste zuerst»
dreht um), je 100 auf einmal («Weitere 100 zeigen», «Alle zeigen»). ★ steht
bei der besten Runde je Spiel. Filtern lässt sich nach Spiel und nach woher
(App, Turniere, Multiplayer oder ein einzelnes Turnier), jede Auswahl mit der
Zahl der Runden dazu; Tier, Spiele-Auswahl und Zeitraum oben gelten auch
hier. Am Handy steht «woher» unter dem Spiel. Gelesen werden dafür alle
Runden seiner Geräte (`cloud.js`, `rundenVonGeraeten`: eine Abfrage je Gerät
nach `spieler`, kein Index), einmal je Stand – nach «Neu laden» frisch. Was
vor dem Rundenprotokoll gespielt wurde, steht nur in den Summen; der Verlauf
sagt, wie viele Runden das sind.

**Woher eine Runde kam.** Das Protokoll kennt nur `quelle` – «turnier» oder
«live» –, nicht welches Turnier; die Regeln lassen dort kein weiteres Feld
zu. Der Adminbereich ordnet die Runde zu (`admin.js`, `turnierZuordnung`),
aus dem, was die Turniere selbst wissen: Eine Turnierrunde gehört zu dem
Turnier, das dieses Spiel hat, das lief, als sie endete (bis 15 Minuten
danach: ein Ergebnis darf bis zehn Minuten nach dem Ende kommen), und in dem
der Spieler in diesem Spiel einen Eintrag hat – unter derselben Kennung oder
demselben Namen. Eine Multiplayer-Runde gehört zu einem Multiplayer des
Turniers mit diesem Spiel, zwischen seinem Beginn (`erstelltMs`) und seinem
Endstand (`updatedAtMs`), in dessen Endstand der Spieler steht. Passen zwei
(zwei Turniere zur selben Zeit mit demselben Spiel, und er spielt in
beiden), gilt das, in dessen eigentliche Zeit sie fällt, dann das mit seiner
Kennung, dann das jüngere. Eine Runde aus der App gehört nie zu einem
Turnier, eine aus einem Multiplayer ohne Turnier auch nicht.

**Ein Spieler im Turnier.** Im Stand eines aufgeklappten Turniers ist jeder
Name ein Knopf (daneben «Auswertung»), ebenso jedes Turnier in der
Auswertung eines Spielers (`zeigeTurnierSpieler`). Er öffnet dasselbe
Fenster, aber nur mit dem, was in diesem Turnier geschah: Platz, Teile
gespielt, Schnitt, Runden und Spielzeit darin; je Spiel und Multiplayer der
Platz, der Bestwert (oder die Summe), die Versuche und die Runden; und der
Spielverlauf nur mit den Runden dieses Turniers – keine aus der App, keine
aus anderen Turnieren –, hier mit einer Auswahl je Tag. Die Spalte «Woher»
steht dort nur, wenn es Runden aus einem Multiplayer gibt. «Alle Spiele von
…» führt zu seiner ganzen Auswertung, App und alle Turniere.

**Die Bestenliste eines Spiels im Turnier.** Unter dem Stand eines
aufgeklappten Turniers steht jedes seiner Spiele mit der Zahl seiner
Einträge und «Bestenliste leeren»: Das löscht alle Einträge dieses Spiels
im Turnier samt ihren Läufen (`loescheTurnierEintraege`), die anderen
Spiele und die Multiplayer bleiben. Wer dort gespielt hat, hat danach
wieder alle Versuche. «Bestenliste leeren» im Fenster eines Spiels leert
nur die Hall of Fame – ein Turnier führt seine eigene Liste
(`miniTurniere/<id>/eintraege`); die lässt sich dort mit «Hier leeren»
leeren, auch im Wochencup. Gebraucht im November 2026, als Wo hält
der Zug? mitten im Turnier auf bis zu 1000 Punkte umstellte.

**Spielzeit.** Jede Runde misst ihre Dauer – vom Start (`game-shell.js`,
`setPhase("play")`) bis zum Ergebnis (`showResult`), in `mini-games.js`
(`rundeBeginnt`, `rundeEndet`) – und meldet sie mit der Runde. `cloud.js`
zählt sie zum Feld `spielMs` des Eintrags dazu, höchstens eine halbe Stunde
je Runde. Die Regeln prüfen dasselbe: Die Spielzeit wächst nur mit einer
Runde und je Runde um höchstens 30 Minuten; nur der Admin darf mehr auf
einmal schreiben – beim Zusammenführen, wo die Zeit aller Geräte
zusammenkommt. Der Adminbereich zeigt sie bei den Spielern, bei den Spielen,
in jeder Bestenliste und in der Auswertung eines Spielers. Erfasst wird sie
seit Fassung 2026-10-25-6; was davor gespielt wurde, zählt nicht mit (ältere
Einträge haben das Feld nicht, es gilt dann als 0).

**Das Rundenprotokoll.** `miniScores` kennt nur Summen – wann gespielt
wurde, steht dort nicht. Deshalb hält `cloud.js` (`speichere`) jede Runde,
die dort zählt, zusätzlich als eigenes Dokument fest, in derselben
Transaktion: `miniRunden/<spiel>_<spieler>_<nr>` mit Name, Punkten, Dauer
(`ms`, höchstens 30 Minuten), Uhrzeit (`zeitMs`) und – aus einem Turnier
oder einem Multiplayer – woher (`quelle`). `nr` ist der Zähler `versuche`
nach dieser Runde. Turnier- und Multiplayer-Runden laufen über denselben Weg
(`mini-games.js`, `melde`), sie stehen also genauso da. Die Regeln lassen
eine Runde nur zu, wenn der Eintrag daneben im selben Schreiben genau um sie
wächst (Zähler um eins, Spielzeit um ihre Dauer, derselbe Name, Bestwert
mindestens so hoch), mit einer Uhrzeit höchstens zehn Minuten neben der des
Servers; ändern lässt sie sich nie, lesen und löschen nur der Admin. Weist
die Datenbank das Protokoll ab (Regeln noch nicht veröffentlicht, eine Uhr,
die weit danebenliegt), geht die Runde allein noch einmal – sie zählt dann
wie früher, nur ohne Protokoll. Erfasst wird ab der Fassung, die das
mitbringt; was davor gespielt wurde, steht nur in den Summen.

**Zeitraum.** Bei den Spielern und in der Auswertung eines Spielers steht
unter dem Filter eine zweite Reihe: «Alle Zeit» (wie immer, die Summen aus
`miniScores`), «Heute», «Gestern», «Letzte 7 Tage» (heute und die sechs Tage
davor), «Ein Tag …» (ein Datum, 00:00 bis 23:59) und «Von – bis …» (zwei
Zeitpunkte mit Uhrzeit, beide eingeschlossen; eines darf leer bleiben). Mit
einem Zeitraum rechnet beides aus den Runden darin (`cloud.js`, `runden`,
eine Bereichsabfrage auf `zeitMs` – gelesen wird nur, was im Zeitraum
liegt): Es steht nur da, wer darin gespielt hat; Runden ist ihre Zahl,
Spielzeit ihre Dauer zusammen, Bestwert der beste Wert darin, Zuerst und
Zuletzt die erste und die letzte Runde darin. Der Platz ist der Rang unter
allen, die im Zeitraum dasselbe Spiel gespielt haben, nach ihrem Bestwert
dort – daraus auch Ø Platz, 1. Plätze und Podestplätze. Tier, Spiele und
«Name suchen» gelten weiter. Der Zeitraum gilt für die Liste und die
Auswertung zugleich und bleibt wie die anderen Filter über «Neu laden»
stehen: Wer aus der gefilterten Liste eine Auswertung öffnet, sieht
denselben und kann ihn dort ändern. Ein Streifen in Koralle sagt, welcher
gilt, mit «× Alle Zeit» daneben; zugeklappt steht es in der Zahl im Kopf.
Beginnt der Zeitraum vor der ersten festgehaltenen Runde, steht darunter,
seit wann es einzelne Runden gibt. Die Spiele und ihre Bestenlisten, die
Turniere und das Aufräumen bleiben bei allen Zeit, die Aktivität oben bei
ihren 14 Tagen – und gelöscht wird immer der ganze Eintrag, nie nur ein
Zeitraum.

Neben jedem Spiel – im Bereich «Spiele» wie im Formular eines Turniers –
steht ein kleines ▶. Es startet das Spiel in einem Fenster, das
das ganze Browserfenster füllt, über dem Adminbereich (ein halb ausgefülltes
Turnier darunter bleibt, wie es war), mit `?von=admin` in der Adresse. Ins
Vollbild geht es nicht von selbst: Dafür steht im Spiel oben rechts der
Knopf, und das Vollbild bleibt auch nach dem Spiel, bis man es beendet. Die
Runde zählt wie jede andere: Sie geht unter dem Namen dieses Geräts in die
Hall of Fame, der beste Versuch bleibt stehen. Der Weg oben links im Spiel
schliesst das Fenster wieder.

**Den besten Lauf ansehen.** In der Bestenliste im Fenster eines Spiels
steht neben der Zahl ein kleines rundes ▶, wo es von diesem Eintrag einen
Lauf gibt; oben neben «▶ Spielen» steht «▶ Rekord ansehen». Dasselbe ▶ steht
in der Auswertung eines Spielers bei «Je Spiel», neben dem Bestwert – dort
der beste Lauf über alle seine Geräte, zu allen Zeiten, auch wenn ein
Zeitraum gilt. Es öffnet den Lauf im selben Fenster wie ▶ Spielen
(`/<spiel>?zuschauen=<kennung>&von=admin`, `admin.js` `ansehenKnopf`):
«Beenden», «Zurück» am Schluss und der Weg oben links machen das Fenster
wieder zu (`mini-games.js` `schliesseAdminFenster`, `geist.js` `zuschauer`).
Zuschauen ist keine Runde, es zählt und speichert nichts. Gelesen wird nur
`miniGeister`, je Eintrag ein Dokument (`mini-games.js`,
`abspielbareLaeufe`) – und erst, wenn das Fenster aufgeht.

Aufgezeichnet ist **nur der beste Lauf** je Spiel und Gerät (siehe «Die
besten Läufe anschauen»), keine anderen Runden. Im Spielverlauf gibt es
deshalb kein ▶: Die Runden dort sind Zahlen mit Uhrzeit, ihr Lauf wurde nie
gespeichert. Fehlt das ▶ bei einem Eintrag, stammt sein Bestwert aus der
Zeit, bevor dieses Spiel aufzeichnete (oder aus einer älteren Fassung der
Aufzeichnung). Liegt nur ein früherer, schwächerer Lauf da – der Rekord kam
nie hinauf –, ist das ▶ gestrichelt und sagt, welche Zahl er hat. Damit
«Zuerst» und das ▶ in «Je Spiel» nebeneinander Platz haben, ist das Fenster
ab 1321 Pixel Breite 1060 statt 980 Pixel breit.

Ein Eintrag geht beim Löschen mit seinem Geist (`miniGeister`, gleicher
Name): Bliebe die Aufzeichnung stehen, könnte der Spieler sie nie ersetzen.
Und mit seinen Runden (`miniRunden`, `cloud.js` `loescheRunden`): Wer aus
der Liste genommen wurde, taucht auch in keinem Zeitraum mehr auf.

Hat jemand unter demselben Namen auf mehreren Geräten gespielt, steht bei
«Spieler» «auf 2 Geräten» und ein Knopf «Zusammenführen» (`admin.js`,
`fuehreZusammen`): Je Spiel bleibt ein Eintrag unter der Kennung, unter der
am meisten gespielt wurde – mit der besten Zahl und allen Runden zusammen;
der beste Lauf zieht mit um, die übrigen Einträge werden gelöscht. Die
Runden der anderen Geräte ziehen unter die Kennung, die bleibt (`cloud.js`,
`zieheRundenUm`), mit ihrer Uhrzeit und einer Nummer hinter den Runden, die
dort schon standen. Turniere bleiben, wie sie sind.
Bevor etwas gelöscht wird, steht für jede andere Kennung fest, wohin es
weitergeht (siehe **Umzüge** unter «Ohne Konto»): Ein Gerät, das noch unter
einer davon spielt, zieht beim nächsten Öffnen mit um.

**Zwei Namen, ein Spieler.** Sind «Efu» und «Efraim» derselbe Mensch, kreuzt
man bei «Spieler» beide an (der Haken vor dem Namen). Darüber erscheint eine
Leiste mit «Zusammenführen …»; sie öffnet ein Fenster: Welcher Name bleibt?
Je Name steht, was hinter ihm steckt (Spiele, Runden, zuletzt, Geräte),
vorgewählt ist der mit den meisten Runden, darunter in einem Satz, was danach
passiert. Nach einer Rückfrage führt `admin.js` (`fuehreNamenZusammen`) in drei
Schritten zusammen: zuerst die Umzüge für jede Kennung ausser der, unter der
am meisten gespielt wurde; dann ein Name überall – in allen Spielen, in den
Einträgen aller Turniere und im Endstand ihrer Multiplayer
(`benenneUmUeberall`); dann je Spiel ein Eintrag wie bei einem Namen auf
mehreren Geräten (`fuehreZusammen`). Danach steht nur noch der bleibende Name
da, mit der besten Zahl, allen Runden und der ganzen Spielzeit beider. Geht es
mit mehr als zwei Namen, geht es genauso. Nimmt die Datenbank keine Umzüge an
(Regeln noch nicht veröffentlicht), bleibt es beim zweiten Schritt: Die Namen
sind dann einer, die Einträge liegen noch je Gerät da («auf 2 Geräten») – das
Fenster sagt es, und «Zusammenführen» holt es später nach.
Und wurde ein Spiel so umgebaut, dass die alten Zahlen nichts mehr bedeuten,
leert «Bestenliste leeren» im Fenster des Spiels die ganze Liste auf einmal.

**Tiers.** Im Bereich «Spiele» stehen die Spiele in sieben
Gruppen – zuoberst **TTop** («Tier Top», das höchste), dann **TNeu** («Tier
Neu», neue Spiele im Test), **TFertig** («Tier Neu Fertig», neue Spiele,
die fertig getestet sind) und Tier 1 bis 5 – und dahinter in zwei Fächern:
**EDIT** (noch nicht fertig, muss bearbeitet werden) und **DEL** (wird
vielleicht gelöscht). Neben jedem Spiel steht eine Wahl TTop, TNeu, TFertig, T1 bis T5,
EDIT, DEL zum Umteilen. Wer ein Spiel umteilt,
speichert die Einteilung sofort (`config/miniGames`, Feld `tiers`,
`cloud.js` `setzeTiers`; TTop als 8, TNeu als 9, TFertig als 10, EDIT als 6,
DEL als 7 – die Regeln lassen 1 bis 10 zu). TTop ist 8 und nicht 0, weil eine 0 im Adminbereich
«kein Tier» oder «alle Tiers» heisst; geordnet wird darum nach der Liste
`TIERS` in `mini-games.js` (`[8, 9, 10, 1, 2, 3, 4, 5, 6, 7]`, `tierRang`), nie
nach der Zahl. TTop, TNeu, TFertig und Tier 1 sind die Favoriten: Auf der
Startseite blättert die Uhr durch sie, und der Wochencup schlägt TTop,
TFertig und Tier 1 zuerst vor. **Tier Neu** (seit dem 22. Dezember 2026) ist der Ort, an dem der Admin
neue Spiele testet, bevor er sie einteilt: Jedes neue Spiel beginnt dort
(`TIERS_VORGABE`: 9). Was er fertig getestet hat, kommt nach **Tier Neu
Fertig**, gleich dahinter. EDIT und DEL sind gewöhnliche Gruppen: im Filter, im Turnierformular
(mit Knopf), im Multiplayer und – wenn angehakt – auf der Startseite hinter
Tier 5. Nur der Wochencup schlägt sie – wie Tier Neu – nie von selbst vor (`wochenVorschlag`,
`TIERS_FERTIG`); von Hand lassen sie sich dort trotzdem wählen. Im Formular eines Turniers stehen die Spiele genauso
gruppiert, mit einem Knopf je Tier: Er nimmt das ganze Tier dazu – oder, wenn
es schon ganz gewählt ist, wieder weg. Solange nie eingeteilt wurde, gilt die
Vorgabe aus `mini-games.js` (`TIERS_VORGABE`): Tier 1 Turmbau, Brückenbauer,
Lianenschwung, Tunnelflug, Drift-Rennen, Hügelflieger und die danach
gebauten (Windschichten, Slalom, Froschsprung, Kranhafen, Seiltänzer, Heisser
Draht, Zwei Spuren, Ball hochhalten, Jongleur, Turmspringen, Fallschirm,
Holzfäller, Fledermaus, Zeitlupen-Ninja, Freitaucher), Tier 2 Blätter im Strom, Drehscheibe,
Planetenhüpfer und Der Heizer, Tier 3 der Rest; Tier 4 und 5 sind in der
Vorgabe leer (seit dem 12. November 2026) – dorthin teilt nur der Admin ein.
Ein leeres Tier zeigt «Noch kein Spiel in diesem Tier.» und bekommt im
Turnierformular keinen Knopf. Ein Spiel, das es nicht mehr
gibt (wie der Wellenreiter), fällt beim nächsten Speichern aus den Tiers
(`cloud.js`, `ohneAlteSpiele`): Die Regeln lassen dort nur Spiele zu, die es
gibt, und ohne das scheiterte jedes Speichern an seinem alten Eintrag.
Lehnt die Datenbank einen Haken ab, springt er zurück, und darüber steht,
warum.

**Auswahllisten.** Die aufgeklappte Liste einer Auswahl (Spiele-Filter,
Tier, Dauer eines Turniers, Multiplayer) zeichnet der Browser selbst – unter
Windows mit dem Grund der Auswahl, und war der fast durchsichtig, mit Weiss:
Die helle Schrift stand auf Weiss. `styles.css` gibt jeder Auswahl
`color-scheme: dark` und den Einträgen ihre Farben ausdrücklich: dunkler
Grund, helle Schrift, Gruppen («Im Turnier») in Gold, nicht wählbare
gedämpft.

**In einer Vorschau anmelden.** Firebase lässt «Mit Google anmelden» nur
auf freigegebenen Adressen zu und kennt dort keine Platzhalter – jede Deploy
Preview hat ihre eigene, und jeder einzelne Deploy auch. In einer Vorschau
(`deploy-preview-<n>--gamesrepo.netlify.app` oder ein einzelner Deploy,
`<kennung>--gamesrepo.netlify.app` – so zeigt Netlify den Stand von main, der
noch nicht veröffentlicht ist) öffnet «Mit Google anmelden» deshalb ein
Fenster auf `games.alae.app/admin?vorschau=…`:
Dort meldet Google an (in einer zweiten Firebase-Anwendung ohne Speicher,
`cloud.js` `vorschauApp`), und das Token geht per `postMessage` zurück an die
Vorschau, die sich damit bei Firebase anmeldet (`signInWithCredential` fragt
nicht nach der Domain). Wie im Entdecker – mit einer Prüfung mehr, weil dieses
Repository öffentlich ist: Das Token geht nur an eigene Vorschauen. Bei einer
Deploy Preview muss der Pull Request aus `vonallmenalain/games` selbst
stammen, nicht aus einem Fork (das sagt die GitHub-API). Bei einem einzelnen
Deploy fragt das Fenster die Netlify-API, woraus er gebaut ist: aus `main`
(Kontext «production») oder als Vorschau eines eigenen Pull Requests – sonst
gibt es kein Token. Beide Fragen gehen ohne Anmeldung. Das Fenster auf der
Live-Adresse ist Teil von `admin.js` – es geht erst, wenn diese Fassung dort
veröffentlicht ist.

Ein Turnier anlegen oder ändern geschieht für sich allein: Solange das
Formular offen ist, steht darunter nichts anderes. «Zurück zur Übersicht»,
«Abbrechen» oder der Zurück-Knopf des Browsers führen wieder zur ganzen Seite.
Gleich unter «Spiele» stehen «Alle abwählen», «Alle wählen», die Tiers,
«Nur die offenen» und «3 zufällige» – oben, nicht unter dem letzten Spiel.

**Die Reihenfolge der Spiele** (seit Dezember 2026): Unter den Tiers steht
«Reihenfolge» mit den ersten drei gewählten Spielen; aufgeklappt die ganze
Liste, wie beim Wochencup – am Griff ⠿ ziehen oder mit ↑ ↓ verschieben
(`admin.js`, `reihenListe`). Neu angehakte Spiele kommen ans Ende,
abgehakte fallen weg. Beim Ändern steht die gespeicherte Reihenfolge da,
ein Preset bringt seine mit. Gespeichert wird `t.spiele` genau so, und so
stehen die Spiele auf der Turnierseite und in der Wertung. Bei bis zu zehn
Spielen ist die Liste offen, bei mehr zu (sie wäre länger als das
Formular) – das folgt den Haken, bis man selbst auf- oder zuklappt.

**Presets.** Unten neben «Turnier anlegen» steht «Als Preset speichern»: Es
merkt sich alles, was im Formular eingestellt ist – Name, Beschreibung,
Spiele, Dauer, Versuche, Wertung, Aufgaben, wer es sieht, alle Haken –
unter einem eigenen Namen, ohne ein Turnier anzulegen. Beim nächsten neuen
Turnier steht es oben neben «Zurück zur Übersicht» in der Auswahl; ein Tipp
stellt alles wieder so ein, nur der Beginn ist jetzt (und der Link ist
wieder der automatische – den hat jedes Turnier für sich). «Preset löschen»
daneben nimmt es wieder weg. Gespeichert wird in der Datenbank
(`miniPresets`, `cloud.js`, `presets`/`speicherePreset`/`loeschePreset`): Am
Handy stehen dieselben Presets wie am Laptop, lesen und schreiben darf sie nur
der Admin. Bis November 2026 lagen sie im Browser (`localStorage`,
`mini.admin.presets`); was dort noch liegt, zieht beim nächsten Besuch des
Adminbereichs auf diesem Gerät von selbst in die Datenbank um
(`admin.js`, `zieheAltePresetsUm`) – ein Preset gleichen Namens, das dort
schon neuer ist, bleibt.

Alle Knöpfe im Adminbereich haben dieselbe Form, auch die, die eigentlich
Links sind («Zu den Spielen», «Neuer Multiplayer», «Öffnen», «Multiplayer»):
Sie tragen die Grundklasse `adm-knopf` (`admin.js`, `knopfLink`), nicht nur
eine Farbe davon.

Die Turniere stehen nach ihrem Stand gruppiert da: zuerst die laufenden, dann
geplante, angehaltene und beendete. Ein Tipp auf ein Turnier wählt es aus und
klappt auf, was sich damit tun lässt – öffnen, Link kopieren, umbenennen (der
Link bleibt derselbe), bearbeiten, starten, anhalten, fortsetzen, beenden,
löschen – und den ganzen Stand. Ein Tipp auf einen Namen darin zeigt, was er
in diesem Turnier gespielt hat, Runde für Runde (siehe **Ein Spieler im
Turnier**). Und ein einzelner Spieler lässt sich entfernen, mit allen seinen
Einträgen in diesem Turnier, ohne das Turnier selbst anzurühren.

Er gehört bewusst nicht zur installierten App: kein Manifest, kein Service
Worker, nicht im Zwischenspeicher. Wer hierherkommt, will die aktuellen Zahlen
sehen, nicht die von gestern.

### Das Android-Widget «Aktivität»

Ein Zusammenzug der Aktivität für den Startbildschirm des Telefons, nur für
den Admin: wer zuletzt gespielt hat (die letzten drei, mit Spiel, Punkten und
Uhrzeit, dazu die Runden von heute), wer gerade spielt, die Lesevorgänge von
heute gegen das Kontingent und die ersten drei im Wochencup. Es darf eine
ganze Seite füllen; ist es kleiner, fallen zuerst Live und dann der
Wochencup weg.

- Das Widget steckt in einer kleinen App, **«Games Admin»** (`android/`,
  Anleitung in [android/README.md](android/README.md)). Die APK liegt unter
  `downloads/games-admin.apk` und kommt mit auf die Site; der Service Worker
  lässt sie aus dem Zwischenspeicher.
- Die Zahlen holt es in einer Frage von **`/api/widget`**
  (`netlify/functions/widget/widget.mjs`): Firestore mit dem Token des Admins
  (dieselben Regeln wie hier), die Realtime Database für Live, Cloud
  Monitoring für die Lesevorgänge (dasselbe Dienstkonto wie `/api/nutzung`).
  Eine Frage kostet rund 60 Lesevorgänge; das Widget fragt einmal in der
  Stunde und auf ↻.
- Angemeldet wird im Adminbereich: Der Bereich **«Android-Widget»** hat den
  Download und **«Widget verbinden»**. Das gibt der App das Refresh-Token der
  Anmeldung (nicht das Passwort) über einen `intent://`-Link, den nur diese
  App bekommt.

## Anti-Cheat

Seit Dezember 2026 bleibt jede Runde mit Aufzeichnung liegen, nicht nur die
beste: in `miniLaeufe`, unter derselben ID wie ihre Runde in `miniRunden`
(`<spiel>_<kennung>_<nr>`). Angeschaut werden sie nirgends – sie sind für die
Analyse da, die Claude Code von Hand anstösst, etwa einmal die Woche. Die
Hall of Fame, die Gegner und «Die besten Läufe anschauen» lesen weiter nur
`miniGeister`, den besten Lauf je Spieler und Spiel (im Turnier je Turnier).

**Geschrieben** wird der Lauf nach der Runde, ohne dass jemand darauf wartet
(`mini-games.js`, `laufProtokollieren`; `cloud.js`, `speichereLauf`): ein
Schreibvorgang mehr je Runde, und die Regel liest die Runde einmal nach
(`get` auf `miniRunden`, ein Lesevorgang). Die Regel lässt nur einen Lauf zu,
der zu einer gespeicherten Runde gehört – Spiel, Kennung, Name, Nummer,
Punkte, Dauer und Uhrzeit wie dort –, und nur einmal: Ändern darf ihn
niemand, löschen nur der Admin. Ohne Netz gespielte Runden schicken ihren Lauf
mit, sobald die Runde nachgereicht ist, solange die Seite offen bleibt.

**Die Analyse** (`scripts/anti-cheat.mjs`) liest alle Läufe und die Hall of
Fame (je Dokument ein Lesevorgang), rechnet je Lauf ein paar Merkmale aus und
schreibt einen Entwurf: Zustände, die kürzer als ein Takt wechseln (ein
Finger, der schneller drückt, als ein Bild dauert), Züge in unter 35 ms,
Abstände, die sich auffällig wiederholen, im Zahlengleis Zahlen, die auf den
Millionstel genau getroffen sind (aus der Saat nachgerechnet wie
`zufall.js`), Sprünge weit über die eigenen übrigen Läufe. Den Entwurf liest
Claude, prüft nach, stuft ein (Bot, Verdacht, Hinweis – oder Nachgeprüft,
wenn jemand auf Nachfrage angesehen wurde und sauber ist) und schickt ihn ab:

```
node scripts/anti-cheat.mjs --cache anti-cheat-daten.json
node scripts/anti-cheat.mjs --senden anti-cheat-bericht.json [--loeschen analyse]
```

**Der Bericht nennt Namen und kommt nie ins Repository** – das ist
öffentlich. Dateien heissen `anti-cheat-*.json` und stehen in `.gitignore`.
Abgeschickt wird er als Eingabe des Workflows `anti-cheat.yml`
(`workflow_dispatch`, nur von `main`, mit dem Schlüssel aus der Umgebung
`produktion`), der ihn mit dem Admin-SDK nach `antiCheat/bericht` schreibt.
Die Eingabe liest `scripts/anti-cheat-schreiben.mjs` aus der Datei des
Ereignisses; ins Protokoll schreibt es nur Zahlen. Lesen und schreiben darf
den Bericht nur der Admin.

**Jeder Bericht bleibt** im Archiv `antiCheatBerichte/<zeitMs>`: Das Skript
legt den neuen Bericht im selben Zug dort ab (ohne die Löschungen, die gehören
zum neuesten), und den bisherigen gleich mit, falls er dort noch fehlt – so
kamen auch die Berichte von vor dem Archiv hinein. Das Archiv füllt nur das
Dienstkonto; lesen darf es nur der Admin, ändern und löschen niemand.

**Im Adminbereich** steht er unter «Anti-Cheat» (zugeklappt; gelesen wird er
erst beim Aufklappen, ein Lesevorgang): wann analysiert wurde, das Fazit, die
Befunde mit Belegen, was unauffällig war und was die Analyse nicht sehen
kann. Daneben, wie viele Läufe gespeichert sind. Eine Zahl, die immer stimmt,
gibt es nicht ohne zu lesen (eine Zählabfrage kostet einen Lesevorgang je
1000 Dokumente) – deshalb steht da die Zahl der Analyse, abzüglich dessen,
was seither gelöscht wurde (`geloescht` im Bericht), und dazu, was die
Datenbank insgesamt belegt: aus Cloud Monitoring
(`firestore.googleapis.com/storage/data_and_index_storage_bytes`, über
`/api/nutzung`, ohne Lesevorgang), gegen das freie GiB. Google misst den
Speicher nur in Abständen; die Zahl hinkt etwas hinterher.

**Frühere Berichte** stehen rechts unter «Alle Berichte». Gelesen werden sie
erst mit «Frühere Berichte zeigen» (je Bericht ein Lesevorgang, 20 auf
einmal, dann «Noch ältere»): je einer eine Zeile mit Datum und Fund, der
neueste markiert. Ein Klick stellt den gewählten links an die Stelle der
letzten Analyse, mit einer Leiste «nicht der neueste» und «Zum neuesten».
Der Kopf, die Zahl der Läufe und das Löschen gehören immer zum neuesten.

**Gelöscht** wird von Hand, nie von selbst: im Adminbereich unter
«Anti-Cheat» (bis zur Analyse, älter als 7, 14 oder 21 Tage, oder alle) oder
mit `--loeschen` beim Abschicken (`analyse`, `alle` oder eine Zahl von Tagen).
Jeder gelöschte Lauf kostet einen Lese- und einen Löschvorgang.

## Ohne Konto

Wer hier schreibt, sagt nur, wer er zu sein behauptet: eine Kennung, die sein
Gerät sich selbst gegeben hat (`mini_…`), und ein Name, den er selbst
eingetippt hat. Die Regeln prüfen deshalb nicht, **wer** schreibt, sondern
**was**: ein Dokument je Spiel und Spieler, ein Name von höchstens 24 Zeichen,
Punkte, die nie fallen, ein Zähler, der nur steigt. Das ist eine Bestenliste
unter Freunden, keine Urkunde.

Der Name gehört dem Gerät, nicht einem Konto (`localStorage`, `mini.name`).
Auf einem anderen Gerät trägt man ihn neu ein – in der Liste steht man
trotzdem einmal, gezählt wird der Name. **Derselbe Name ist derselbe
Spieler:** Seine Zeile zeigt das beste Ergebnis und alle Runden, seine
Bestmarke ist dieses beste Ergebnis, und jedes Gerät spielt unter der
Kennung, unter der sein Name am meisten gespielt hat (`mini-games.js`,
`stammKennung`, gefragt mit `cloud.js`, `unterNamen`) – so landen neue Runden
in denselben Einträgen statt in einem zweiten Satz je Gerät. Nur nicht
mitten im Turnier, im Multiplayer oder beim Zuschauen: Dort hängen Versuche
und Plätze an der Kennung, mit der die Seite begann.

**Namen ändern nimmt alles mit.** «Du spielst als … · Namen ändern» steht auf
der Startseite, auf der Turnierseite und unter dem Ergebnis (`mini-games.js`,
`namensZeile`). Wer dort einen neuen Namen eintippt, heisst ab sofort so – mit
allem, was er unter dem alten gespielt hat: Bestwerte, Runden, Spielzeit,
Plätze, in jedem Spiel und in den Turnieren, in denen das Gerät dabei war
(`namenAendern`, `cloud.js` `benenneUm`). Umbenannt wird auf dem Server, unter
der Kennung des Geräts **und** unter dem alten Namen – so kommen auch die
Einträge von einem zweiten Gerät desselben Namens mit. Nur der Name ändert
sich, keine Runde kommt dazu, und die Uhr (`updatedAtMs`, Reihenfolge bei
Gleichstand) bleibt stehen. Der neue Name gilt auf dem Gerät sofort; das
Umbenennen in den Listen ist ein Auftrag (`mini.umbenennen`), der wie eine
Runde ohne Netz wartet, bis er draussen ist (`sendeUmbenennen`) – bis dahin
holt der Abgleich den alten Namen nicht zurück (`uebernimmName`). Klappt es
nicht in ein paar Sekunden, sagt die Zeile: «Deine Punkte und Runden kommen
mit, sobald die Verbindung steht.» Bis Oktober 2026 ging ohne Netz gar
nichts. Steht der neue Name schon in einer Liste, fragt sie vorher: «Bist du
das? Dann zählt ihr ab jetzt als ein Spieler.» (Ohne Antwort aus dem Netz
fragt sie nach dem, was das Gerät zuletzt gesehen hat.)

Die anderen Geräte desselben Spielers ziehen von selbst nach: **Was der Server
über den Namen der eigenen Kennung sagt, gilt** (`uebernimmName`). Steht unter
der Kennung des Geräts kein Eintrag mehr mit seinem Namen, übernimmt es den,
unter dem zuletzt gespielt wurde – beim Öffnen eines Spiels (`gleicheAb`), auf
der Startseite und nach jeder Runde (`melde`). Dafür ändert eine Runde den
Namen eines Eintrags nie (`cloud.js`, `speichere`): Ein Gerät, das noch den
alten Namen kennt, schreibt ihn nicht Spiel für Spiel zurück. Dasselbe gilt,
wenn der Admin jemanden umbenennt.

**Jemand anderes auf diesem Gerät.** Unter dem Feld steht «Jemand anderes
spielt»: Das ist der Weg für Geschwister mit einem Handy. Wer dort einen Namen
eintippt, spielt als neuer Mitspieler – mit eigener Kennung, ohne Bestwerte und
ohne eigenen Lauf (`namenWechseln`); was der bisherige gespielt hat, bleibt
bei ihm. Wer zu einem Namen zurückwechselt, den das Gerät schon kennt (gross
oder klein geschrieben), ist wieder dieser Mitspieler: mit seiner Kennung,
seinen Bestwerten und seinem Lauf (`mini.wer`, höchstens zwölf). Die Namen,
die das Gerät kennt, stehen dort als Knöpfe. Im Turnier ist ein neuer
Mitspieler ein neuer Mitspieler, mit eigenen Versuchen; wer sich nur
umbenennt, behält seine.

**Umzüge.** Führt der Admin zwei Namen oder einen Namen von mehreren Geräten
zusammen, bleibt je Spiel ein Eintrag unter einer Kennung, die der anderen
verschwinden. Für jede verschwundene Kennung bleibt ein Zettel, wohin es
weitergeht (`miniUmzuege/<kennung>`: `nach`, `name`; `cloud.js` `umzug`,
`setzeUmzuege`). Das Gerät fragt beim Öffnen nach seiner eigenen Kennung
(`mini-games.js`, `folgeUmzug`) – ein Dokument, keine Abfrage – und spielt
danach unter der neuen Kennung und dem Namen dort weiter, auch über mehrere
Umzüge, aber nie im Kreis. Nicht mitten in einem Turnier, einem Multiplayer
oder beim Zuschauen: Dort hängen Versuche und Plätze an der Kennung, mit der
die Seite begann. Schreiben darf die Zettel nur der Admin (`firestore.rules`).

## Prüfen

    npm run pruefen           die Dateien: Tabelle, Seiten, Service Worker,
                              Manifest, Zeichen, Regeln, Adminbereich,
                              keine Reste der App
    npm run pruefen:browser   jedes Spiel einmal öffnen und eine Runde
                              anspielen. Braucht Playwright:
                              npm i && npx playwright install chromium
    npm run pruefen:live      einen Multiplayer durchspielen: Leitung und drei
                              Spieler in vier Browserfenstern, gegen den
                              Emulator der Realtime Database. Braucht Java
                              und Playwright, kein Netz.
    npm run pruefen:viererreihe  Viererreihe im Browser: eine Partie gegen
                              den Computer, ein Duell – Papa eröffnet, Lena
                              tritt mit dem Code bei, Zoe schaut mit dem Link
                              zu –, und im Turnier: Lena wartet, Mia findet
                              sie mit einem Tipp. Gegen den Emulator der
                              Realtime Database, wie pruefen:live.
    npm run pruefen:einhorninsel  die Einhorninsel im Browser: von Anfang an
                              zu zweit, die Knobel-Orte mit echten Klicks,
                              Flug und Reitplatz in Echtzeit, freie Welten
                              auf zwei Geräten, beide an einem Gerät,
                              Startseite und Turnier, der Regenbogen und
                              die Geheime Insel (Teile 10 bis 16), und was
                              geschieht, wenn die andere fehlt (oder nur
                              Teile: … -- 1 5). Wie pruefen:live.
    npm run pruefen:zwei      jedes andere Spiel zu zweit im Browser (oder nur
                              die genannten: npm run pruefen:zwei --
                              tictactoe): zwei Partien gegen den Computer,
                              ein Duell bis zum Sieg und zum Unentschieden,
                              drei Grössen, Startseite und Turnier. Wie
                              pruefen:live.
    npm run pruefen:vier      jedes Spiel zu viert auf zwei Tablets (oder nur
                              die genannten: … -- vierhufe; TEIL=1..4 nur
                              ein Teil): Plätze, Karte, Runde, Platztausch,
                              Neuladen, ein Tablet fehlt, acht Grössen,
                              Startseite und Turnier. Die Gesten jedes
                              Spiels: node scripts/check-<seite>.mjs. Wie
                              pruefen:live.
    npm run pruefen:zuschauen in jedem Spiel, in dem man ausscheidet, eine
                              Runde mit drei Robotern: Wer draussen ist,
                              schaut zu, und am Schluss muss im Bild genau
                              stehen, was der andere hatte. Wie pruefen:live.
    npm run pruefen:lesen     wie viel die arcade aus Firestore liest: Startseite,
                              Spielseite, Runden, Turnier und Adminbereich mit
                              echtem cloud.js gegen den Firestore-Emulator –
                              und dass sie nur liest, was sich geändert hat,
                              und trotzdem alles zeigt (eine fremde Runde, ein
                              Löschen im Adminbereich). Braucht Java und
                              Playwright, kein Netz.
    npm run test:rules        die Firestore-Regeln im Emulator durchspielen –
                              und cloud.js dagegen laufen lassen, so wie es
                              im Browser läuft. Dazu die Regeln der Realtime
                              Database (database.rules.json). Braucht Java,
                              kein Netz, keine Zugangsdaten.

`pruefen:browser` ist das, was zählt: `styles.css` und `train-art.js` sind aus
der App herausgeschnitten worden, und was dabei zu viel wegfiel, sieht man
keiner Datei an – nur einer Seite, die weiss bleibt.

## Was hier bewusst fehlt

Konten für Spieler, Kinder, Gruppen, Käufe, Fortschritt, der Zug, die Reise,
die Schranke vor der zweiten Runde – das alles ist Gripszug und bleibt dort.
Aus der App kommt nur, was ein Spiel zum Laufen braucht.

Besuche zählt hier niemand. Wer spielt, hinterlässt eine Zeile in
`miniScores`, sobald er seinen Namen einträgt, dazu je Runde eine in
`miniRunden` (wann und wie lange – lesen kann das nur der Admin), und wer in
einem Turnier spielt, eine in dessen Liste – und sonst nichts.
