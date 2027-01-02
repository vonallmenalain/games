# Flipperturm

**Flipperturm** (`flipperturm.js`, `flipperTower`, Fassung `t1`) – ein alter
mechanischer Flipperkasten aus Nussbaum und Messing, hochkant und ohne Ende
(2D-Canvas): Etage über Etage, jede mit zwei Flippern und einem Schild, dessen
Glühbirnen aufleuchten, sobald die Kugel sie erreicht. Eine Regel: **Links
hebt alle linken Flipper, rechts alle rechten** – tippen schlägt, halten hält
sie oben, beide zugleich geht auch (am Rechner A und D oder die Pfeiltasten).
Hinauf geht es durch die **Klappe**: ein leuchtendes Stück in einer der beiden
Rampen der nächsten Etage. Von unten lässt sie die Kugel durch, von oben trägt
sie. Jede erreichte Etage zählt einen Punkt. Vorbei ist es erst, wenn der
**Boden** die Kugel holt – eine genietete Eisenplatte mit Glut darunter, die
von unten nachrückt wie der Rauch beim Kaminfeger, immer schneller
(`BLENDE_V0`, `BLENDE_A`), und nie weiter als `BLENDE_FERN` unter der höchsten
Etage zurückbleibt.

**Zielen und Fangen.** Wohin ein Schlag geht, bestimmt allein der Platz der
Kugel auf dem Flipper (`ZIEL`, `zielU`): nah am Drehpunkt steil hinauf auf die
eigene Seite, von der Spitze hinüber auf die andere, dazwischen in die tote
Mitte. Der Flipper trägt die Kugel dazu starr mit, bis er oben ist (`ritt`),
und entlässt sie mit festem Tempo auf gerader Bahn zum Zielpunkt – gleiche
Lage, gleicher Schuss. Weil die Kugel über den Flipper rollt (gemächlich:
`ROLL`, `ROLL_MAX`, Filz), ist der Platz eine Frage des Augenblicks. Wer es
genau will, fängt sie zuerst: Auf dem gehobenen Flipper rollt sie in die Kehle
am Drehpunkt und bleibt liegen, solange er gehalten wird. Loslassen, sie
rollt zur Spitze, und im rechten Moment schlagen. Aus dem Fang steht das
Fenster für die breite Klappe der ersten Etagen gut 0,2 Sekunden offen, für
die schmalste noch 0,06.

**Fair.** Fällt die Kugel zwischen den Flippern durch, lenkt sie der Giebel
darunter zur Seite, und sie landet eine Etage tiefer wieder auf einer Rampe:
Das kostet Zeit, nicht die Runde. Die Etagen 0 bis 3 haben einen Steg zwischen
den Flippern – da fällt nichts durch, und die Kugel bleibt an der Spitze
liegen, von wo der Schlag die breite Klappe gegenüber trifft. Liegt die Kugel
einmal still, wo kein Flipper hinkommt, stösst der Turm sie sanft an
(`schubs`). Gerechnet wird in festen Schritten (`TAKT`, 480 je Sekunde), mit
dem Durchgang durch die Klappe als Kreuzung der Bahn – nichts tunnelt, und
dieselben Eingaben geben denselben Lauf.

**Die Kurve.** Etagen 1 bis 5: Klappen von der Wand bis 20, im Wechsel rechts
und links. Ab 6 werden sie schmaler (`breiteBei`: 19,5 → 12,5 in Etage 12 →
8,5) und sitzen, wo `LernappZufall` will; ab 4 fehlt der Steg. Ab `STIFTE_AB`
(8) hängen Messingstifte im Raum, meist dicht neben einer der beiden
Ideal-Bahnen und nie auf ihnen, ab `BOCK_AB` (11) ein Prellbock, ab
`SCHIEBER_AB` (14) ein Schieber, der vor der Klappe hin und her fährt. Der
Boden steigt mit 6 Einheiten je Sekunde und 0,4 je Sekunde mehr (eine Etage
ist 112 hoch): Wer nichts tut, hat zwölf Sekunden; nach einer Minute holt er
alle vier Sekunden eine Etage. Ausgespielt mit nachgebildeten Spielern (je 24
Läufe, Mitte): Wer fängt und mit 20 ms Streuung schlägt, kommt 60 Sekunden
und 19 Etagen weit, mit 35 ms 43 s und 14, mit 60 ms 39 s und 10, mit 100 ms
34 s und 6. Wer nie fängt und im Lauf schlägt: 30 ms 44 s und 15, 120 ms 36 s
und 9. Blindes Tippen: 28 s und 6. Die Modelle kennen den Zielplatz und
zögern nie – ein Mensch liegt darunter. Die Schrauben: `BLENDE_A`,
`BLENDE_FERN`, `SCHMAL`, `SCHMAL_ZUG`, `STEG_BIS`, `ROLL_MAX`.

Aufgezeichnet werden der Ort der Kugel und welche Flipper oben sind (und dass
der Boden sie geholt hat, `ortC`), nach der Spielzeit (`uhr`): Gegner rollen
als Kugeln aus Licht mit, und ein angeschauter Lauf baut mit seiner Saat
denselben Turm. Der eingebaute Pilot (`pilot`) spielt für die Vorführung und
die Prüfung. Zehn Klänge, alle aus vorhandenen. Prüfung 4g57: Der Pilot ist in
vier festen Türmen nach 45 Sekunden weit oben, zweimal gleich; die Etagen
führen ihr Vokabular der Reihe nach ein; der erste Schlag trifft; auf dem
gehobenen Flipper bleibt die Kugel liegen; ein Schlag geht genau dann durch
die Klappe, wenn dorthin gezielt war; wer durchfällt, landet eine Etage tiefer
und kommt wieder hinauf; blindes Tippen bringt sie nie durch eine Wand;
genaue Spieler kommen klar höher als ungenaue; Finger und Tasten tun, was sie
sollen; ein eigener Lauf wird hinterlegt und sieht angeschaut gleich aus.
