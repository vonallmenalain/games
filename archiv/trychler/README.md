# Trychler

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
dem Satz ein Trychler am Waldrand durch die Nacht; der erste Tipp fegt seine
Geister weg, und eine Klangwelle öffnet den Dorfplatz. Im Querformat liegt die Welt gedreht im Bild, der Lauf ist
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
