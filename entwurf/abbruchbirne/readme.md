### Abbruchbirne (Dezember 2026)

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
