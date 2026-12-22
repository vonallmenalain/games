### Kugellabyrinth (Dezember 2026)

`kugellabyrinth.js`, Seite `/kugellabyrinth`, Spiel `marbleMaze`, Einheit «Punkte», Fassung `k1`.

**Regel.** Finger irgendwo auflegen und ziehen: Das Brett kippt dorthin, die
schwere Stahlkugel rollt. Loslassen stellt es in die Waage. Mit der Maus geht es
gleich, mit Pfeiltasten oder WASD neigt sich das Brett weich. Hinter der Kugel
klappen die Bretter weg; ein Loch, ein Rand ohne Leiste oder ein klappendes Brett
beendet den Lauf. Einen Bewegungssensor braucht das Spiel nicht.

**Punkte.** Jeder Meter einer, ein Glöckchen 3, ein Stern 5 (er steht immer
neben einer Gefahr), jede Rettung vom Rand 2. Was es gab, steht am Ort; die Tafel
rechnet es vor und nennt Grund, Kasten und Sekunden.

**Der Finger.** Der Auflagepunkt ist die Waage; nach einem Fünftel der kleineren
Bildseite (58 bis 96 Punkte) ist das Brett ganz gekippt. Wer weiter zieht, nimmt
den Auflagepunkt mit: So wirkt eine Umkehr sofort, und man muss nie nachgreifen.
Voll gekippt beschleunigt die Kugel mit 9,2 m/s², Rollen bremst sie kaum (auf
Glas und Eis fast gar nicht). Zum Bremsen kippt man zurück – oder nimmt eine Leiste.

**Die Bretter** (`FEST`, `TOPF`): sechs Meter breit, fünf bis neun lang, endlos.
Alles Neue kommt an fester Stelle, zuerst leicht und ohne anderes daneben; nach
Brett 23 mischt die Saat, nie zweimal dasselbe hintereinander.

| Brett | Neu | beim Piloten nach |
| --- | --- | --- |
| 1 | Löcher | 2 s |
| 2 | Leisten im Zickzack, Löcher in den Ecken | 5 s |
| 3 | schmaler Steg ohne Leiste | 8 s |
| 5 | Klapptüren im Takt: glühen 1,15 s rot und ticken, dann gehen sie auf | 12 s |
| 6 | Federbolzen, der die Kugel über eine Lücke schnellt | 16 s |
| 7 | Drehscheibe, die sie mitnimmt | 18 s |
| 8 | Wippe: mit Schwung hinauf, über der Mitte kippt sie | 19 s |
| 10 | Magnet unter einem Loch | 24 s |
| 12 | Glasmurmeln als Gegenverkehr | 31 s |
| 14 | Treppe, Stufe um Stufe hinunter | 36 s |
| 15 | zwei Wege: kurz und heikel oder lang und sicher | 38 s |
| 16 | Glas, auf dem sie kaum bremst | 41 s |
| 18 | der Uhrzeiger, der über das Brett fegt | 48 s |

Je acht Bretter liegen in einem anderen Kasten: Nussbaum, Ebenholz mit
Perlmutt, Glas und Messing, Eis, Sternwarte – mit eigenem Licht und Rollklang.

**Schwierigkeit.** Die Kante, an der die Bretter klappen, läuft anfangs mit
1 m/s, 1,8 nach 22 s, 2,6 nach 65 s, 3,9 nach 130 s und 7,5 nach 210 s; weiter als
10 bis 17 m bleibt sie nie zurück. Dazu werden die Löcher mehr (3 bis 11 je
Brett), die Lücken enger (2,3 auf 1,2 m), die Stege schmaler, die Türen
schneller. Gemessen mit nachgebildeten Menschen (60 bis 100 Läufe; sie sehen 0,24
bis 0,3 s verspätet, schätzen Ort und Tempo daneben und zittern), 10. / 50. / 90. Perzentil:

| Spieler | Sekunden | Punkte |
| --- | --- | --- |
| Neuling | 12 / 20 / 44 | 25 / 43 / 99 |
| geübt | 31 / 71 / 88 | 105 / 237 / 297 |
| Könner | 89 / 99 / 113 | 359 / 404 / 473 |
| Pilot (ohne Verzug) | 69 / 85 / 98 | 267 / 341 / 418 |

Nichts tun endet nach 10 s mit 0 Punkten, nur vorwärts kippen nach 19 s mit
höchstens 16, wildes Rühren mit höchstens 32.

**Fairness.** Ein Brett zittert und knarrt 1,7 s, bevor es klappt, und trägt noch
0,4 s, wenn es schon kippt. Kein Loch reicht in den Weg, den die Messinglinie
zeigt, und jedes Brett ist befahrbar: 1200 Bretter aus 20 Saaten, einzeln geprüft. Am Rand eines Lochs fällt die
Kugel nicht gleich: Sie taumelt, die Zeit läuft auf 0,36, das Licht zieht sich auf
sie zusammen, und wer jetzt dagegenneigt, dem hilft der Ring (`HILFE`). Gerade
gehalten zieht der Rand sie hinein.

**Versteckter Kniff.** Mit vollem Schwung fliegt die Kugel über ein Loch: Ist sie
schnell genug, trifft sie drüben oberhalb der Kante auf, springt an und rollt
weiter. Mitten darüber braucht es 8 m/s bei den kleinen und 10 bei den grossen
Löchern (mehr als 13 schafft sie nie), seitlich versetzt genügen 4 bis 8. Im Spiel
steht davon nichts.

**Das Bild.** WebGL 2 ohne Bibliothek. Die Kugel spiegelt wirklich: Ihr Shader
(`FS_K`) verfolgt je Bildpunkt einen Strahl auf Brett, Löcher, Leisten und Kerzen.
Zehn Stoffe zu 512 × 512 (Maserung, Perlmutt, Messing, Eis …) malt die
Grafikkarte beim Laden selbst (`stoffeMalen`). Löcher sind echte Schächte, per
Schablone aus dem Brett gestanzt; darunter dreht das Uhrwerk. Jedes Brett ist ein
Netz, gebaut im Voraus. Die ganze Szene kippt mit der Hand mit, die Kamera steht
nah wie bei einer Makroaufnahme und zeigt anderthalb Bretter voraus. Beim ersten
Lauf klappen die Bretter eines nach dem andern aus der Tiefe herauf. Kommen die
Bilder zu langsam, sinkt die Auflösung (`gueteTakt`); mit `prefers-reduced-motion`
entfallen Kamerafahrten, Flackern und Erschütterung. Ohne WebGL 2 zeichnet `maleFlach` dieselben Bretter
flach (`?ohnegl` zum Ausprobieren).
Gezeichnet wird von vorn nach hinten: erst die deckenden Bretter, dann das Räderwerk
(Licht je Ecke, `VS_R`), dann der Grund, zuletzt Glas und Eis – so wird kaum etwas
zweimal schattiert.

**Klang.** Vier Schleifen (Holz, Glas, Metall, Uhrwerk) folgen Tempo und
Unterlage der Kugel; Leisten klacken nach Wucht, Glöckchen steigen eine Tonleiter
hinauf, Türen ticken dreimal, ein klappendes Brett kracht umso lauter, je näher
es ist, und nach dem Loch kommt der lange Fall.

**Aufzeichnung.** Gerechnet wird in Schritten von 11 ms, drei teilen sich eine
Neigung in 31 Stufen je Richtung – auch beim Spielen. `c` hält je Probe (33 ms)
beide Neigungen und ob hier Schluss war (`packe`), `a` und `b` den Ort in
Zentimetern. Der Sinus im Kern besteht aus Grundrechenarten; so entsteht der Lauf
beim Zuschauen aus Saat und `c` auf jedem Gerät bis aufs letzte Bit gleich.

**Prüfung.** Block 4g110 in `scripts/check-spiele.mjs`: Pilot auf festen Brettern,
gleiche Saat = gleicher Lauf, Neues an fester Stelle, kein Loch auf dem Weg, Kurve,
Rand (fallen, retten), Ansage von Türen und Brettern, vier Spielerstufen,
Gegenproben, Finger, Tasten und Maus, Tafel, Bild ohne WebGL, Aufzeichnung und
zweimal Zuschauen.
