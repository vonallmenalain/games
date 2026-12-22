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

**Die Kurve der Schwierigkeit.** Ausgespielt mit nachgebildeten Spielern
(neulinge 60, geübte 40, Könner 36 Läufe), die die Lage von vor 0,3 / 0,25 / 0,21 s sehen, die Hunde
etwas daneben, alle 0,26 / 0,19 / 0,14 s entscheiden und mit Streuung
drücken: Werte folgen. Wer nichts tut, wird nach
rund 17 Sekunden gefangen; dauernd halten endet nach sechs bis
sieben Sekunden, wildes Drücken in der Mitte nach sechs. Der Pilot, der ohne Bedenkzeit
plant, kommt auf zwei bis vier Minuten.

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
