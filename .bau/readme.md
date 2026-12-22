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
