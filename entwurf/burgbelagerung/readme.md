### Burgbelagerung (Dezember 2026)

Eine Buchseite, die lebt: Hasen mit Spiessen, Ritter auf Schnecken und ein
Drache aus der Initiale ziehen gegen die eigene Burg. Drücken, schwingen,
loslassen – **wer die Mauer erreicht, bricht sie; danach entscheidet das Tor**
(`burgbelagerung.js`, Kennung `castleSiege`, Einheit «Punkte»).

**Steuerung.** Ein Finger irgendwo, die Maus oder eine Taste (Leertaste,
Enter, ↑, →). Drücken lässt das Gegengewicht fallen, der Arm schwingt;
Loslassen öffnet die Schlinge. Nach 0,22 s (`N0`) fliegt der Stein steil und
nah (4,9 Ellen), nach 0,57 s (`N1`) am weitesten (14,4), danach bis 0,9 s
(`N2`) immer flacher und härter: Er rollt und mäht. Vor 0,22 s plumpst er
herunter. Nachladen 0,5 s; wer schon drückt, schwingt, sobald der Stein
liegt. In den ersten drei Runden zeigen Punkte den Anfang der Bahn. Alle
laufen weiter, während der Stein fliegt (1,6–1,9 s): vorhalten.

**Punkte.** Der erste Angreifer eines Steins zählt 1, der zweite 2, der
dritte 3 … Ein gekippter Turm gibt 5 dazu, und wen er begräbt, zählt in
derselben Reihe weiter. Der Drache gibt 10 dazu, ein abgeschossener fremder
Stein zählt wie ein Angreifer. Unter der Zahl auf der Tafel steht die Rechnung.

**Die Seiten** (`NEU`, `seiteBauen`): Nach jeder Welle blättert das Pergament
um (0,95 s; der Arm schwingt weiter, der Stein fliegt weiter), und die Mauer
steht wieder. Was neu ist, steht fest, kommt zuerst allein und langsam und
wird einmal je Runde als Rubrik angekündigt:

| Seite | ab etwa | Neu | Regel |
| --- | --- | --- | --- |
| 1 Gold | 0 s | Hasen | einer, zwei, drei, vier |
| 2 Zinnober | 10 s | Schnecke, Leiter | nur von oben (flach prallt ab); rennt |
| 3 Nacht | 25 s | Turm, Schildkröte | oben treffen, er kippt nach hinten; nur flach unten durch |
| 4 Winter | 40 s | Schleuder, Storch | schiesst zurück, ihr Stein ist abfangbar; bringt eine Bombe – getroffen lässt er sie auf die Seinen fallen |
| 5 Lapis | 60 s | Rammbock | drei Treffer |
| 6 Hölle | 75 s | Drache | vier Treffer; er kriecht aus der Initiale |
| 7 … | | alles gemischt | der Drache auf jeder vierten Seite wieder |

Nach 14 und dann je 22 Treffern liegt etwas Besonderes in der Schlinge: eine
Kuh (walzt alles nieder), ein Fass Bienen, brennendes Pech.

**Der versteckte Kniff.** Wer über den Anschlag hinaus hält (über 1,0 s),
dessen Arm schwingt zurück; lässt er dort los, fliegt der Stein verkehrt
herum gegen die eigene Glocke. Der Schlag verwirrt das Heer zwei Sekunden lang –
einmal je Seite. Im Spiel steht davon nichts.

**Die Kurve.** Tempo +5 % je Seite, ab der siebten +6 %, dazu dichtere
Gruppen. Nachgebildete Spieler (sehen Neues 0,25–0,5 s später, lassen auf
14–75 ms genau los, 30 Läufe je Stufe, in Klammern acht von zehn Läufen):

| | Zeit | Punkte |
| --- | --- | --- |
| Neuling | 17 s (12–54) | 12 |
| Nach zehn Runden | 67 s (41–104) | 382 |
| Geübt | 78 s (38–122) | 473 |
| Könner | 104 s (64–178) | 831 |
| Fast fehlerlos | 129 s (81–178), nie über 222 | 938 |

Nichts tun, Dauerhalten und schnelles Tippen enden nach 11–12 s mit 0 Punkten,
wildes Drücken nach 26 s mit 47. Wer immer im selben Takt flach wirft, kommt
bis auf die dritte Seite (34–51 s).

**Rechnen und Zuschauen.** Feste Schritte von 11 ms in Ellen, nur
Grundrechenarten und Wurzeln; der Schwung ist eine Tabelle (`WURF`). Jede Seite
hat ihren eigenen Würfel aus der Saat. Aufgezeichnet wird, in welchem Schritt
gedrückt und losgelassen wurde (`c`); daraus entsteht beim Zuschauen derselbe
Lauf neu.

**Das Bild.** Jede Seite wird einmal gemalt – Himmel aus Rauten, Schach oder
Damast, Hügel, Burg, Rahmen, Vers mit Initiale, Ranken, Randwesen –, in
kleinen Stücken, während die vorige noch gespielt wird (`seiteMalen`,
`malTakt`). Die Schrift ist eine eigene Textura aus Federzügen (`BUCH`,
`schreibe`). Die Figuren sind Gelenkpuppen aus gemalten Teilen (`BILD`), alle
auf einem Bogen von 2048 × 2048. Zusammengefügt wird mit WebGL (`malerGL`):
Blattgold ist eine einzige Farbe (`GOLD`), die sonst nirgends vorkommt; der
Shader erkennt sie und lässt sie im Kerzenlicht schimmern. Die Seitenwende ist ein
Netz, das sich um eine Walze rollt. Ohne WebGL – oder wenn es mitten im Spiel
verloren geht – malt `maler2D` mit denselben Aufrufen dasselbe Bild, das Gold
dann als Verlauf. Um den Rahmen wächst mit jedem Treffer eine Ranke. Die Gegner
(Platz 1, Bestmarke, Alle) stehen mit einer kleinen Schleuder in ihrer Farbe
auf Wolken im Himmel und werfen, wie sie damals geworfen haben.

**Prüfen.** `4g109` in `scripts/check-spiele.mjs`: der Pilot in festen Welten,
dieselbe Saat gleich (auch quer), die nachgebildeten Spieler und Gegenproben,
Neues an fester Stelle, die Regeln je Angreifer, Finger, Maus und Tasten, der
Wechsel auf 2D mitten im Spiel, die Tafel mit Rechnung und ein Lauf, zweimal
angeschaut.
