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
