### Champagner (Dezember 2026)

`champagner.js`, Seite `/champagner`, Spiel `champagneTray`, Einheit «Punkte», Fassung `c1`.

**Regel.** Man trägt ein Silbertablett voller Champagnerschalen durch einen
Ballsaal der Zwanzigerjahre. Vorwärts geht es von selbst, immer schneller; der
Finger führt nach links und rechts (relativ, überall; die Maus führt dahin, wo
sie ist, ← → oder A und D schieben). Wer die Hand hebt, nimmt im Vorbeigehen
ein Glas. Schluss ist beim Zusammenstoss – oder wenn das letzte Glas gefallen ist.

**Punkte.** Das erste Glas einer Serie einen, das zweite zwei, bis fünf
(`SERIE_BIS`); über dem Gast steht, was er gibt. Fällt ein Glas herunter,
beginnt die Serie von vorn. Die Tafel rechnet vor: Gläser + Serien.

**Das Tablett** (`glaeser`): Jede Schale ist eine Scheibe mit Haftung,
Gleitreibung und Stössen, jede ein wenig anders (`SORTE`). Sie spürt `KOPPEL` der
seitlichen Beschleunigung. Ein Meter in 0,45 s kostet nichts, zwei Meter in
0,3 s werfen zwei von fünf Gläsern hinaus (in den ersten Sekunden verzeiht das
Tablett mehr). Am Rand kippt eine Schale über die Lippe
(`KIPP`), wenn sie zu schnell ankommt oder zu lange hinausgedrückt wird; fährt
man ihr nach, richtet sie sich wieder auf. Das Gewicht neigt das Tablett mit.

**Der Saal** (`reihe`, `gast`, `bar`): Alles hat eine Ankunftszeit; weil das
Tempo nur an der Zeit hängt, ist der Saal für alle derselbe. Jede Reihe sperrt,
wo man gerade geht, und lässt eine Gasse, die man von der letzten aus erreicht
(95 cm breit, später 42). An der Bar füllt sich das Tablett auf 6 bis 14 Gläser,
wenn man in die grüne Spur geht (`BAR_X`). Neues kommt allein und an fester
Stelle (`FEST`):

| Sekunde | Neu |
| --- | --- |
| 2,5 / 6 / 9 | erster Gast, erstes Tanzpaar, erste Bar |
| 14 | Walzerpaare, die quer tanzen (rote Punkte zeigen ihren Weg) |
| 19 / 21,6 | Spiegelsaal; Säulen |
| 25,5 | der Dackel rennt quer – er bellt vorher |
| 30,5 | drei Stufen: Die Gläser hüpfen und haften 0,13 s lang nicht |
| 33 | Pagen kommen entgegen |
| 35,5 | Eisbecher: hoch, schwer, kippen früher |
| 41 / 43 | Wintergarten; Charleston: schneller, der Boden stampft |
| 51,5 / 54 | eine Bar, dann die Drehbühne: Es zieht erst zur einen, dann zur anderen Seite |
| 60,5 | Konfettikanone: 1,6 s Trommelwirbel, dann ein Stoss von der Seite |
| 64 | das Schiff: Der ganze Saal schwankt, immer stärker |
| 68,5 | die kleine Pyramide: drei Schalen, eine obenauf |

**Der versteckte Kniff** (im Spiel nirgends erklärt): Wiegt man das Tablett
sanft im Takt (etwa 20 cm hin und her, anderthalbmal je Sekunde), stossen alle
Gläser in einem Augenblick aneinander (`akkord`, ab fünf Gläsern). Es klingt ein
reiner Akkord, der ganze Saal hebt das Glas, und die nächsten vier Gäste nehmen
eines, egal wie weit weg man vorbeigeht. Alle 9 s einmal möglich.

**Schwierigkeit.** Tempo 4,3 m/s, 6,8 nach 30 s, 11,8 nach 100 s, 23 nach vier
Minuten; der Abstand der Reihen sinkt von 1,75 auf 0,54 s. Gemessen mit
nachgebildeten Spielern (sie sehen 0,22–0,3 s verspätet, zielen und schätzen
ungenau), 10. / 50. / 90. Perzentil:

| Spieler | Sekunden | Punkte |
| --- | --- | --- |
| Neuling | 22 / 40 / 75 | 10 / 23 / 50 |
| geübt | 25 / 76 / 110 | 18 / 60 / 99 |
| Könner | 75 / 100 / 150 | 65 / 92 / 123 |

Nachgebildete Spieler sind erfahrungsgemäss geschickter als echte; darum ist der
Anfang so gelassen, wie er ist. Wer nichts tut, wild reisst, zittert oder pendelt,
endet im Median nach 6 s mit höchstens 3 Punkten, wer am Rand steht, nach 17
bis 22 s mit 3 bis 6.

**Fairness.** Zusammenstösse zählen 20 cm um die Körpermitte und mit einer
Ellipse, die schmaler ist als das Bild; Gäste greifen einen Meter weit. Rot
heisst überall: nicht hier durch. Gold und Grün: hierher. Wer zum ersten
bis dritten Mal spielt, bekommt beim ersten Tanzpaar, bei der ersten Bar und
bei allem Neuen ein Wort an Ort und Stelle.

**Das Bild.** WebGL 2 ohne Bibliothek. Alle Figuren sind gedrehte und gezogene
Körper wie Statuetten (`netzNeu`, `paarBauen` …), beleuchtet aus sechzehn
gemalten Kugeln (`KUGELN`: Gold, Silber, Lack, Seide …) – das kostet einen
Griff in ein Bild je Punkt und keine Lichtrechnung. Der Boden spiegelt, weil der Saal darunter noch
einmal auf dem Kopf steht. Für die Gläser wird der Saal jedes zweite Bild klein
ein zweites Mal gemalt (160 × 160): Sie brechen ihn, das Tablett spiegelt die
Leuchter. Der Champagner ist ein eigener Körper bis zum Pegel, der wie ein Pendel
schwappt (`schauTakt`). Regenbogen, Schatten, Funken und Ziffern liegen in einem
einzigen Rutsch (`fkSenden`). Kommen die Bilder zu langsam, sinkt die Auflösung
(`gueteTakt`); ohne WebGL (`?ohnegl`) malt `maleFlach` denselben Saal flach.

**Klang.** Jedes Glas hat seinen eigenen Ton aus einem C6/9-Akkord – wie sie auch
aneinanderstossen, es passt zur Kapelle (`a-cha-kapelle`: Bass, Banjo, Besen,
gestopfte Trompete), die mit dem Tempo anzieht.

**Aufzeichnung.** `a` wohin die Hand will (mm, alle 33 ms), `b` wo der Kellner
geht (cm), `c` 1 = hier war Schluss. Der Kern rechnet in festen Schritten von
11 ms, nur mit Grundrechenarten und Wurzeln; beim Zuschauen entsteht der Lauf neu.

**Prüfung.** Block `4g106`: Der Pilot trägt über eine Minute, dieselbe Saat gibt
hoch wie quer denselben Lauf, Nichtstun, Randstehen und Reissen bleiben kurz,
Neues steht an seiner Stelle und jede Reihe lässt eine Gasse, das Tablett hält
sanfte Hände aus und scharfe nicht; dazu Serie, Bar, der versteckte Kniff,
Finger, Maus und Tasten, die Tafel, `?ohnegl` und zweimal Zuschauen.
