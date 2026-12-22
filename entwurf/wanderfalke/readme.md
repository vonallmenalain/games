### Wanderfalke (Dezember 2026)

**Wanderfalke** (`wanderfalke.js`, `falconDive`, Fassung `w1`, Einheit
«Punkte») – der schnellste Sturz der Welt. Man schaut einem Wanderfalken über
den Rücken, unter ihm liegt ein Alpental. **Halten legt die Flügel an: Er
stürzt, bis gegen 395 km/h. Loslassen öffnet sie: Er fängt sich ab und
schiesst mit dem Schwung wieder hinauf.** Der Finger lenkt mit dem Weg, den er
macht, egal, wo er liegt; ebenso die Maus. Tasten: Leertaste, ↓ oder S
stürzt, ← → oder A und D lenken.

**Höhe wird zu Tempo, Tempo zu Höhe** (`flug`). Angelegt bremst ihn fast
nichts (`WT`), offen kostet jede Sekunde (`wc`, mit der Strecke mehr): Wer nur
gleitet, sinkt bis auf den Boden. Kraft gibt die Beute – je Schlag 7 m/s
(`KRAFT`), mit jedem Glied der Serie 5 mehr (`SCHWUNG`, bis neun Glieder); dazu
gleitet er in der Serie leichter (`TRAEGT`). Er schlägt nur im Sturz und ab 155 km/h
(`V_SCHLAG`); dann wird der Ring um den Vogel golden. Sonst weicht der Vogel
aus. Wer ungefähr hinter und über ihm stürzt, trifft: Der Falke hält selbst
darauf zu (`peilen`) – ausser ein Tor oder eine Felsnase liegt dazwischen. Gleich nach dem Schlag steht die Zeit fünf Schritte lang
fast still.

**Punkte.** Ein Schlag zählt nach Tempo 1 bis 5 (`STUFE`, fünf ab 375 km/h),
jeder weitere innert 6,5 s einen mehr (`SERIE`, höchstens zwölf dazu). Aus dem
Sturz knapp über See oder Wiese abfangen: +1 unter 14 Metern, +3 unter
sieben, dazu Schwung. Das zählt als zwei bis vier Glieder der Serie, und
**solange sie hält, gibt jeder Schlag das Doppelte** (`doppelt`; die Spuren der
Flügel werden breiter). Durch den Felsbogen +3, dem Adler entwischt +2.

**Was dazukommt,** jedes zuerst allein und an fester Stelle (`FEST`; die
Zeiten eines Laufs ohne Umwege):

- **Tauben,** geradeaus (von Anfang an).
- **Aufwind** (500 m, rund 9 s) – eine goldene Säule mit kreisenden Blättern,
  sie trägt hinauf.
- **Schnepfen** (770 m, 14 s) – sie schlagen Haken.
- **Felsbogen** (1090 m, 20 s) – hindurch oder darüber.
- **Seilbahn** (1390 m, 25 s) – Seile mit roten Kugeln, eine Gondel.
- **Enten** (1620 m, 29 s) – zu dritt tief über dem See.
- **Nebelmeer** (1900 m, 34 s) – das Tal bricht ab, vier Tauben führen hinab,
  darunter liegt das nächste.
- **Steinadler** (2200 m, 40 s) – er schreit, rot umrandet, und stösst 1,55 s
  später zu; wer stürzt oder ausweicht, entwischt. Sonst wirft er ihn aus der
  Bahn.
- **Heissluftballone** (2570 m, 47 s) – daran federt er ab.
- **Felsnase** (2790 m, 50 s), das zweite **Nebelmeer** (3900 m, 70 s).
- **Böe** (4200 m, 75 s, im Gewitter) – 1,35 s vorher sieht und hört man sie.

Danach mischt die Saat; Beute gibt es alle rund 110 m, dazwischen etwas aus
einem Sack mit elf Losen. Die Zeit läuft mit der Strecke schneller (`tempo`,
1,1 bis 1,5), das Tal wird schmal (`breite`, halb 94 bis 48 m) und hügelig.

**Der versteckte Kniff** (`kniff`; das Spiel sagt nichts davon): Wer einen
schnellen Sturz genau in einem Aufwind abfängt, schiesst über die Gipfel
hinaus und ist einen Augenblick schwerelos.

**Fair.** Ein Schatten in Falkenform läuft auf dem Boden dorthin voraus, wo
der Sturz ihn hinträgt. Um ihn wächst ein Ring, gelb, dann rot (`not` rechnet
den Sturz voraus): Vom ersten Gelb bis zu spät vergehen überall mindestens
1,3 s, Rot heisst, dass noch eine Viertelsekunde bleibt; der Wind steigt dazu im
Ton. Ganz
am Anfang (bis 330 m) fängt er sich einmal selbst ab. Das Tor ist etwas weiter
und der Fels etwas niedriger, als sie aussehen, die Trefferfläche der Beute
grösser als der Vogel. Alles hängt an Saat und Spielzeit (`LernappZufall`),
nie an der Bildrate. Neue (unter drei Runden) lesen ein paar Worte, wenn
etwas zum ersten Mal kommt.

**Wie weit man kommt** (`.bau/mensch.mjs`, je 200 Läufe nachgebildeter Hände
mit Verzögerung, Schätzfehlern und Übersehenem; Mitte, in Klammern das zehnte
und neunzigste Hundertstel): neu 27 s (16–49), 30 Punkte (7–136),
geübt 61 s (41–90), 66 Punkte (30–144), gut
63 s (40–96), 139 Punkte (67–266); der Pilot des
Spiels, der gut vier Sekunden vorausrechnet, 104 s (67–119), 547 Punkte. Wer
nichts tut, sinkt nach rund 28 s auf den Boden (0 bis 3 Punkte), wer immer hält,
liegt nach 7 s im See, Hämmern reicht 19 s weit. Wer lange nichts schlägt, wird müde:
Der Aufwind trägt ihn nach 16 s immer weniger (`satt`).

**Das Bild** (WebGL 2, ohne Bibliothek). Das Tal ist ein Höhenfeld (`land`),
mit dem auch der Kern rechnet; daraus entstehen Stücke von 120 m
(`stueckNeu`), jedes ein Netz aus grossen Flächen mit eingebackenem Schatten,
Bäumen, Dörfern, Kühen und Felsbögen – ein Zeichenaufruf je Stück, in kleinen
Schritten über viele Bilder gebaut (`talBauen`, 1,6 ms je Bild). Licht und
Dunst rechnet der Eckenshader, je Bildpunkt bleibt ein Rauschbild. Tag und
Jahr wandern mit (`LICHTER`, `JAHR`): Morgen und Mittag im Sommer, Herbst im
Abendlicht, Mondnacht mit Gewitter, Winter im Morgenrot. Das Nebelmeer ist
eine Schicht im Shader (`NEBEL_GL`), kein Bild. Der Falke besteht aus 108
Federn (`falkeStellen`): Schulter, Ellbogen und Handgelenk klappen ein, die
Schwingen schieben sich übereinander, der Stoss steuert, bei Tempo zittert er.
Er wird zuerst gezeichnet, was er verdeckt, malt niemand. Wird es zäh, sinkt
die Auflösung (`gueteTakt`). Fehlt WebGL (`?ohnegl` zum Probieren), malt
`maleFlach` dasselbe Tal als gestaffelte Silhouetten.

**Der Klang.** Der Wind (`a-wfk-wind`) geht vom Hauch bis zum Brüllen, eigene
Klänge haben Schlag, Ruf, Flügel, Adler, Kuhglocken, Gischt, Gras, Seil und
Aufwind (`wfk-…`).

**Aufgezeichnet** (`geist.js`) sind a, wie weit er ist, b, wie hoch, und c,
wohin die Hand lenkt (Viertelmeter mal 16), ob sie in jedem der drei Schritte
hielt (1, 2, 4) und 8 am Ende. Der Kern rechnet nur mit diesen Werten; beim
Zuschauen fliegt der Falke Schritt für Schritt neu. Prüfblock 4g108.
