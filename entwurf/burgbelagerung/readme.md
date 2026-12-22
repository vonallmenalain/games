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

**Zweimal derselbe Wurf.** Wer zweimal fast im selben Augenblick loslässt (vier
Schritte, 44 ms), dessen zweiten Wurf kennen die Hasen: Über den flachen
hüpfen sie hinweg, vor dem steilen springen sie zur Seite. Nach 2,75 s
(`MERKT`) haben sie ihn vergessen. Kuh, Bienen und Pech treffen immer,
Schnecke, Turm und die anderen Grossen merken sich nichts. Beim ersten Mal je
Runde steht im Bild, warum. Vorher legte ein fester Takt einen Riegel, durch
den niemand kam (Loslassen nach 0,45 s: im besten Lauf 113 s und 658 Punkte);
jetzt muss man hinschauen.

**Die Kurve.** Tempo +5 % je Seite, ab der siebten +7 %, dazu dichtere
Gruppen. Nachgebildete Spieler (sehen Neues 0,25–0,5 s später, lassen auf
14–75 ms genau los, 100 Läufe je Stufe, in Klammern acht von zehn Läufen):

| | Zeit | Punkte |
| --- | --- | --- |
| Neuling | 19 s (13–45) | 15 |
| Nach zehn Runden | 61 s (28–89) | 358 |
| Geübt | 79 s (48–128) | 455 |
| Könner | 91 s (69–150) | 586 |
| Fast fehlerlos | 114 s (70–158), nie über 214 | 842 |

Nichts tun, Dauerhalten und schnelles Tippen enden nach 12–13 s mit 0 Punkten,
wildes Drücken nach 27 s mit 40. Blind im Gleichtakt, jede Haltezeit von 0,2
bis 1,3 s in Schritten von 0,05 s, je 30 Welten: höchstens 16 s und 6 Punkte;
mit zittriger Hand (30 ms) im schlimmsten Median 17 s und 12 Punkte, im besten
einzelnen Lauf 31 s und 87.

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
dieselbe Saat gleich (auch quer), die nachgebildeten Spieler und Gegenproben
(auch blind im Gleichtakt über alle Haltezeiten),
Neues an fester Stelle, die Regeln je Angreifer, Finger, Maus und Tasten, der
Wechsel auf 2D mitten im Spiel, die Tafel mit Rechnung und ein Lauf, zweimal
angeschaut.
