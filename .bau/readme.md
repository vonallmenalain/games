### Apfelschuss (Dezember 2026)

Ein altes Schweizer Reiseplakat, das lebt: Tell kniet mit der Armbrust auf dem
Marktplatz von Altdorf, Walter und Hedwig werfen Äpfel hoch. Zurückziehen,
zielen, loslassen – **fällt ein Apfel zu Boden, ist die Runde vorbei**
(`apfelschuss.js`, Kennung `appleShot`, Einheit «Punkte»).

**Steuerung.** Wie eine Schleuder, auf jedem Gerät gleich: irgendwo aufsetzen,
zurückziehen, loslassen. Der Zug gibt Richtung und Kraft (nichts bis 9
CSS-Pixel, voll nach 66; wer weiter zieht, zielt feiner). Tasten: ← → drehen
(0,7 rad/s, gehalten nach 0,45 s 3,4), die Leertaste spannt in 0,26 s,
loslassen schiesst. Der Bolzen fliegt sichtbar (27 m/s, halb gezogen
langsamer) und fällt ein wenig: vorhalten. Nachladen 0,3 s; wer vorher
loslässt, schiesst, sobald der Bolzen liegt. Eine gepunktete Linie zeigt den
Anfang der Bahn – 6 m weit im ersten Abschnitt, später noch 2,6.

**Punkte.** Der erste Apfel eines Bolzens zählt 1, der zweite 2, der dritte 3:
Zwei auf einer Linie geben 3, drei 6, vier 10. Solche Linien sind kein
Zufall: `linie()` legt zuerst den Schuss fest (wann, wohin) und dann die
Würfe durch die Punkte, an denen der Bolzen vorbeikommt; `offen()` misst, wie
lange sie steht (im Mittel anfangs 0,9 s, spät 0,5 s, nie unter 0,1 s). Der
goldene Apfel gibt 5 dazu und darf fallen. Der Schuss gibt 10, 15, 20 …
Unter der Zahl auf der Tafel steht die Rechnung.

**Der Ablauf** ist fest (`PLAN`), gewürfelt ist, was darin fliegt; je Abschnitt
6–8 s, alles Neue zuerst allein und mit einer kurzen Ansage:

| Akt | Plakat | Abschnitte |
| --- | --- | --- |
| 1 | Altdorf, Gold | einzelne Äpfel, Paare, Hedwig wirft mit, ein ganzer Korb von der Wippe, **Der Schuss** |
| 2 | Abend | der goldene Apfel, Steine (der Bolzen prallt ab), das rollende Fass, gemischt, **Der Schuss** |
| 3 | Nacht | Wind, Pechtöpfe (nicht treffen!), das pendelnde Wirtshausschild, gemischt, **Der Schuss** |
| 4 | Föhn | Würfe aus den Lauben, dreimal gemischt (immer mit Wind), **Der Schuss** |
| 5 … | Schnee, Nordlicht, Morgen, dann von vorn ab Abend | viermal gemischt (drei, dann vier Dinge auf einmal), **Der Schuss** |

**Der Schuss.** Es wird still, das Plakat hat nur noch zwei Farben, Walter
steht mit dem Apfel auf dem Kopf vor der Linde. Ein Bolzen, neun Sekunden,
und die Hand zittert (zwei Schwingungen, 1,9° beim ersten, höchstens 4,4°;
nach 4,5 s mehr). Er steht jedes Mal weiter weg (6,5 bis 8,1 m), der Apfel wird
kleiner, ab dem dritten wippt er auf einem Fass. Daneben beendet die Runde; kommt
der Bolzen zu tief, springt Walter zur Seite, und er steckt im Stamm –
verletzt wird niemand.

**Die Kurve** (`schwere(k)`, 0 im zweiten Abschnitt, 1 im elften, höchstens 3):
Fallen 4,3 → 7,6 → 13 m/s², Halbmesser der Äpfel 50 → 41 → 34 cm, Äpfel je
Sekunde 0,5 → 1,2 → 2,1. Nachgebildete Spieler (sehen Neues 0,23–0,34 s
später, zielen auf 1,9–5,5° genau, 60 Läufe je Stufe, in der
Mitte der Reihe, in Klammern acht von zehn Läufen):

| | Zeit | Punkte | Äpfel je Bolzen |
| --- | --- | --- | --- |
| Neuling | 19 s (13–24) | 15 | 0,9 |
| Geübt | 60 s (34–91) | 107 | 1,3 |
| Könner | 112 s (75–145) | 217 | 1,4 |
| Pilot, der alles sieht | 192 s, nie über 320 | 507 | 1,6 |

Nichts tun endet nach 4 s mit 0 Punkten, blind schiessen nach 7–10 s mit 1–4.

**Fairness.** Ein Stein oder ein Pechtopf fliegt nie durch eine Linie, solange
sie offen steht (`imWeg`). Jeder Wurf ist zu sehen, bevor er kommt: Die Hand
holt 0,4 s aus, der Mehlsack fällt auf die Wippe, das Schild kommt in einer
Sekunde herunter. Fällt ein Apfel tief, zieht sich sein Schatten zusammen,
ein Ring blinkt am Boden, und das Volk raunt. Vor Dem Schuss wartet das Spiel,
bis der Himmel leer ist.

**Das Bild.** Flache Farben wie in einer Lithografie, sieben Plakate mit je
eigener Palette (`PLAKATE`), Rot gehört den Äpfeln. Wechselt die Stimmung,
läuft das neue Plakat als Kreis aus dem getroffenen Apfel; ist die Runde aus,
verliert das Blatt seine Farben vom gefallenen Apfel aus. Ab drei Äpfeln mit
einem Bolzen hält die Zeit kurz den Atem an (nur fürs Auge: Gerechnet wird in
denselben Schritten). Vor dem Start führt sich das Spiel selbst vor.

**Flüssig.** Jedes Plakat wird einmal gemalt, in rund 50 kleinen Stücken über
viele Bilder verteilt (`malTakt`, höchstens 3 ms je Bild, und immer schon
bevor es gebraucht wird), danach nur noch hingelegt. Äpfel, Steine und Töpfe
sind fertige Bilder, Teilchen kommen aus einem festen Vorrat (120), im
Kreiswechsel wird in Streifen kopiert statt maskiert. Die Auflösung regelt
`bildpunkte` (höchstens 3,4 Millionen Bildpunkte).

**Aufzeichnung.** Der Kern rechnet in Schritten von 11 ms, jede Bahn ist eine
Formel in der Zeit seit dem Abwurf. Aufgezeichnet wird alle 33 ms: a, wohin
die Armbrust zeigt (Grad), b, wie weit sie gespannt ist (0–15), c der Schuss
in diesen drei Schritten (Stärke, Richtung auf 0,1°, Schritt 1–3), 4 nach dem
Ende. Beim Zuschauen fällt jeder Schuss im selben Schritt wie damals. Die
Gegner stehen als blasse kleine Schützen hinten auf dem Platz und zielen, wie
sie gezielt haben.

**Geprüft** (`scripts/check-spiele.mjs`, 4g93): Ablauf und Neues an fester
Stelle in zwölf Welten, die Kurve, der Pilot, drei Stufen nachgebildeter
Spieler, nichts tun und blind schiessen, jede Regel einzeln, Der Schuss
(getroffen, zu tief, darüber, gezögert), hoch wie quer derselbe Lauf, Finger,
Maus und Tasten, die Tafel mit Rechnung, die Aufzeichnung und zweimal
Zuschauen. Abstimmen lässt sich der Kern allein: Er steht zwischen
`// --- Kern: Anfang ---` und `// --- Kern: Ende ---` und braucht keinen Browser.
