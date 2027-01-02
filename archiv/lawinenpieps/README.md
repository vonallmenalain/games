# Lawinenpieps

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
