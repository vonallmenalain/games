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
