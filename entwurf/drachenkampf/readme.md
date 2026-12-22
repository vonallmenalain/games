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
