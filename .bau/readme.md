### Jahreszeiten (Dezember 2026)

**Jahreszeiten** (`jahreszeiten.js`, `seasonRun`, Fassung `j1`, Einheit
«Punkte») – die Alpen, zweimal: ein Sommertag wie auf einem alten Reiseplakat
und dieselbe Gegend in einer Winternacht mit Mond und Nordlicht
(2D-Canvas), darunter ein Schnitt durch den Boden mit Murmeltierbauten,
Ammoniten, Stollen und Drusen. Eine Hirtin mit ihrem Gitzi im Räf rennt von
selbst nach rechts, immer schneller. Eine Eingabe: **Ein Tipp wechselt
Sommer und Winter.** Fürs Spiel gilt er sofort; im Bild läuft die neue
Jahreszeit in 0,3 s als Welle von der Hirtin aus über die Welt (`WELLE`), im
Winter mit kantigem, im Sommer mit rundem Rand. Vor dem ersten Tipp
verwandelt sich die Welt schon von selbst; der erste Tipp startet und
wechselt noch nichts.

**Zwei Gesichter.** Im Winter tragen See und Bach (Eis), über der Spalte
liegt eine Schneebrücke, die Kühe sind im Stall, die Heutriste ist
verfüttert, der Bär schläft. Im Sommer sind Wächten und Eisvorhänge weg, die
Galerie ist nicht voller Schnee, die Skischule ist zu Hause. Was in der
anderen Jahreszeit dort steht, zeigt immer etwas Festes: Schneestangen,
Weidezaun, gelbe Tafeln, das Tor der Skischule, die Stange der Triste.
**Der Schnee trägt:** Im Winter liegt der Boden einen Meter höher
(`SCHNEE`). Wächst er unter ihr, hebt er sie in 75 ms (`HEB`) und wirft sie
ein Stück (`WURF` 7,9 m/s) – so kommt sie auf Felsstufen. Zwischen den
Stangen vor einer Felswand hebt sie die ganze Wächte drei Meter hoch (der
Lift). Ein Doppeltipp auf dem Eis hüpft über einen Buckel. Wer auf Sommer
wechselt, fällt – unter das Dach der Galerie muss man rechtzeitig wechseln.
Die Wetterfront (Föhn oder Bise) wechselt von selbst: Danach stimmt der
gewohnte Rhythmus nicht mehr.

**Punkte:** die Meter, dazu 10 (`LOHN`) je Edelweiss (nur im Sommer, am
Boden) und je Eiskristall (nur im Winter, im Hüpfer); in der anderen
Jahreszeit sieht man sie als blassen Umriss.

**Der Weg** entsteht aus der Saat (`LernappZufall`), hochkant und quer
derselbe, und ist immer schaffbar: Zuerst steht, wann man tippt, dann kommen
die Dinge darum herum. Jedes neue Ding läuft der Kern selbst nach, auch mit
allen Tipps früher und später (`haelt`) – so viel Luft hat jeder Tipp
mindestens (`LUFT`: am Anfang 0,34 s, nach 18 s 0,15, nach einer Minute
0,08, nach 200 s 0,03). Ihr Tempo steigt mit dem Weg von 6,4 m/s auf 9,7 bei
190 m, 14 bei 760 m und 19,5 bei 2300 m (`TEMPO`). Zwischen zwei Tipps liegen
im Mittel zuerst 1,9 s, um 400 m 0,8 s, nach einem Kilometer unter 0,7 s.
Neues kommt überall in derselben Reihenfolge und einzeln (`FOLGE`): See
(3 s), Wächte (6), Kühe (8), Felsstufe (11), Galerie (17), Spalte (21),
Skischule (24), Heutriste (27), Bär (34), Bach mit Buckeln (36), Eisvorhang
(42), Lift (44), Wetterfront (49); dazwischen Rhythmusstrecken, wo die Tipps
im Takt liegen. Dann mischt der Zufall alles. In den ersten Runden steht
kurz oben, was neu ist («Winter: Das Eis trägt»), und über den ersten fünf
Tipps hängt ein Zeichen mit der nächsten Jahreszeit.

Ausgespielt mit nachgebildeten Spielern (je 60 Wege; sie erkennen ein Ding
verspätet, tippen ungenau und verwechseln manchmal etwas): Neulinge Mitte
24 s (11 bis 37), rund 380 Punkte; geübte 68 s (29 bis 105), 1360 Punkte;
Könner 131 s (69 bis 158), 3000 Punkte. Wer nichts tut, fällt nach 3,5 s in
den See; wer im Takt hämmert, kommt höchstens 17 s weit. Der Pilot kommt auf
zwölf Wegen 200 s weit.

**Die Steuerung.** Finger irgendwo, linke Maustaste, Leertaste, Enter oder
Pfeile. Ein Tipp gilt in dem Rechenschritt, in dem er geschah, nicht erst im
nächsten Bild. Bewusst etwas nachsichtig: Dinge, die beim Wechseln gerade in
ihr entstehen, zählen erst nach 66 ms (`GNADE`), eine Kante bis 0,45 m nimmt
sie als Tritt, und der See trägt noch, solange die Füsse höchstens 0,38 m
eingetaucht sind.

Gerechnet wird in festen Schritten von 11 ms. Aufgezeichnet wird alle drei
Schritte (33 ms), wo sie ist (`a`, Dezimeter), wie hoch über dem Boden (`b`,
Zentimeter) und in `c` 1 im Winter, 2 nach dem Ende, 4, 8 und 16 für die
Schritte, in denen getippt wurde: Gegner rennen als blasse Hirtinnen mit
Namen mit, und ein angeschauter Lauf baut mit seiner Saat denselben Weg und
rennt ihn aus denselben Tipps Schritt für Schritt neu, mit denselben
Klängen; nach dem Sturz sieht man eine Sekunde lang das Ende, dann kommt die
Tafel. Sie zeigt «Deine Punkte», darunter die Rechnung (Meter, Edelweiss
× 10, Eiskristalle × 10, zusammen), woran es endete («In die Kühe gelaufen»,
«Im Sommer in den See gefallen», …), die Sekunden und die Wechsel.

**Das Bild** ist je Jahreszeit vorgemalt und wird Punkt auf Punkt aufgelegt:
Himmel mit Alpen, ferne Hügel mit Dorf, See oder Viadukt samt roter Bahn,
nahe Wiesen (beide mit Parallaxe), der Weg in Kacheln zu 5 m, und Kühe, Bär,
Kinder, Wächten einzeln. Je Bild wird höchstens eine Kachel auf Vorrat
gemalt (`vorratTakt`) und gleich gerastert, damit ein Wechsel nie etwas malen
muss. Nur in der Welle liegen beide Welten übereinander, die neue im Kreis;
was dort steht, wächst aus dem Boden, sobald die Welle es erreicht. Fünf
Stimmungen je Jahreszeit wandern mit dem Weg (Mittag, goldener Nachmittag,
Abendrot, Sommernacht, Morgen – Mondnacht, Nordlicht, violette Nacht,
Eisnacht, Wintermorgen); der Himmel wechselt die Stufe nur unter einer
Welle. Frisch gezeichnet werden die Hirtin (Knie, Arme, Zopf oder Schal als
kleine Kette), der Wasserfall, Funken und Flocken. Mit «weniger Bewegung»
rüttelt nichts, und es fliegt nur ein Drittel der Teilchen.

**Klang:** fünfzehn Plätze (`jahreszeiten.*`) – im Sommer Grillen, im Winter
Wind, darunter ihre Schritte; jeder Wechsel ist ein Ton einer kleinen
Melodie, im Winter Eis, im Sommer Marimba. **Prüfung:** Block 4g94 in
`check-spiele.mjs` (Pilot, Reihenfolge, Kurve, Schnee, See, Lohn, Hämmern,
Spielstufen, Steuerung, Tafel, zweimal Zuschauen).
