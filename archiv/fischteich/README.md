# Fischteich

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
