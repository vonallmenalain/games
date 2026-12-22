### Töpferscheibe (Dezember 2026)

`toepferscheibe.js`, Seite `/toepferscheibe`, Spiel `potteryWheel`, Einheit
«Punkte», Fassung `t1`.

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
| 7 | die Katze: Sie lauert vorn am Tisch und springt, wenn der Rand die Pfote erreicht; der Stoss schwingt aus |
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
Kurven, lesen Neues erst) kommen in je 100 Welten so weit (10 / 50 / 90 %):

| | Sekunden | Punkte (Mitte) | Gefässe |
| --- | --- | --- | --- |
| erstes Mal | 22 / 31 / 40 | 37 | 6 |
| Neuling | 37 / 46 / 61 | 85 | 10 |
| geübt | 48 / 69 / 90 | 293 | 20 |
| Könner | 75 / 93 / 127 | 863 | 33 |
| Pilot | 85 / 131 / 161 | 2015 | 53 |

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

**Klang.** Zehn eigene Klänge und drei Kulissen (`toe-…`, `a-toe-…` in `klang.js`):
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
