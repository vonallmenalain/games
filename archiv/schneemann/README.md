# Schneemann im Sommer

**Schneemann im Sommer** (`schneemann.js`, `summerSnowman`, Fassung `s1`,
Einheit «Meter») – ein Dorfplatz im Hochsommer, von oben und ein wenig schräg
gesehen (2D-Canvas, hochkant, endlos nach oben): Kopfsteinpflaster,
Café-Terrassen auf Sandsteinplatten, ein Park mit Linden und Kiesweg, die
Promenade, der Markt, ein Velostreifen, eine Strasse mit Fussgängerstreifen,
die Liegewiese der Badi. Daneben die Dächer des Dorfs (Ziegel, Schiefer,
flach mit Kies; Kamine, Dachfenster, Sonnenzellen, jedes Haus mit Schatten),
Gärten mit Bäumen, Planschbecken und Trampolin, bei der Badi der See oder das
Becken mit Bahnen. In den Kacheln der Startseite und in den Listen heisst es kurz
«Schneemann» – der ganze Titel wäre dort abgeschnitten. Mitten drin ein
Schneemann – drei Kugeln, Kohleknöpfe,
Karotte, Zylinder, roter Schal, Zweigarme. Eine Regel: **Bleib im Schatten –
die Sonne schmilzt ihn.**

**Der Schneemann** watschelt (Schritte, Wiegen, Blick in die Richtung, in
die er geht), 21 Einheiten je Sekunde (`V0`, 4 Einheiten sind ein Meter),
geschmolzen bis 9 schneller (`V_KLEIN`). Wie viel von ihm noch da ist (`k`,
1 bis 0), sieht man: Er wird kleiner (bis auf 46 %), in der Sonne glänzt er
nass, tropft, dampft auf Asphalt, am Grill und in der Hitze, und hinter ihm
bleibt eine nasse Spur; im Schatten glitzert Reif. Ein Band oben zeigt `k`.
Bei null bleibt eine Pfütze mit Karotte, Kohle, Zweigen und Hut. **Schmelzen
je Sekunde** (Anteil der ganzen Grösse): in der Sonne am Morgen 0,12
(`SONNE0`), bis zum Mittag (110 s Spielzeit, `MITTAG`) 0,26 (`SONNE_MAX`) –
ein ganzer Schneemann hält in der Sonne erst gut 8, am Mittag knapp 4
Sekunden; auf Asphalt mal 1,7 (`ASPHALT`); im Schatten kühlt er 0,07 nach
(`KUEHL`), im Nebel des Brunnens 0,3 (`NEBEL`, 2,75 m um ihn). Am Grill
(2,25 m, `GRILL_R`) 0,4 mehr (`GRILL`), im Strahl des Rasensprengers 0,6 mehr
(`SPRENGER`) – auch im Schatten. **Die Hilfen:** ein Eiswürfel gibt 0,25
(`EIS`), der Glacestand am Tresen 0,5 (`GLACE`), je einmal.

**Die Schatten** werfen Wolken (sie ziehen), Sonnenschirme, Klappschirme (sie
flattern, klappen zu, bleiben zu und gehen wieder auf), Bäume (sie wiegen
sich), Marktstände und der Glacestand, Leute mit Sonnenschirm (sie gehen
quer), Velos und Lieferwagen (sie fahren), der Zeppelin und der Ballon (sie
ziehen langsam, mit grossem Schatten). Die Sonne steht oben rechts: Schatten
fallen nach unten und ein wenig nach links, am Morgen lang (1,3 mal die Höhe,
`LANG0`), am Mittag kurz (0,45, `LANG_MITTAG`). Gerechnet wird mit den Formen
(Kreise, Ellipsen, Kästen), gemalt mit denselben – was man sieht, gilt.

**Die Mittagshitze** steigt von unten nach: Sie beginnt 5 m unter ihm (`H0`),
steigt 3,4 Einheiten je Sekunde (`VH0`), je Sekunde 0,045 schneller, höchstens
9,5 (`VH_A`, `VH_MAX`); wer weiter als 8,5 m voraus ist (`VOR0`), treibt sie
an (0,07 je Einheit darüber, `K_VOR`), und weiter als 23 m (`VOR_MAX`) geht
er ihr nicht voraus. In ihr schmilzt er 0,8 je Sekunde (`HITZE`), auch im
Schatten. Sie liegt als flimmerndes Orange am unteren Rand, 3 m über ihm
(`UNTEN`); wer weit vorne geht, dem folgt das Bild, so dass höchstens 46 %
der Höhe unter ihm liegen (`VORN`). Die Meter: wie weit er kam.

**Die Steuerung.** Am Handy wie ein Touchpad (wie im Hütehund): Der Finger
liegt irgendwo, Aufsetzen packt den Schneemann, wo er ist, und seine Bewegung
zieht ihn eins zu eins mit (`TOUCHPAD` 1) – an der Leine: höchstens 2,5
Einheiten vor ihm (`LEINE`); was der Finger weiter zieht, verfällt. Ruht der
Finger, geht er mit der Hitze mit; Loslassen heisst stehen bleiben. Am
Rechner geht er zur Maus (ohne Taste; der erste Klick startet), oder mit den
Pfeiltasten, solange eine gedrückt ist. Kein Neigen.

**Die Kurve.** Ein Abschnitt ist 50 Einheiten (12,5 m). Die ersten 15 führen
eins nach dem andern ein, immer an derselben Stelle: Am Anfang steht er im
Schatten der Dorflinde, dann Wolken, der Brunnen (25 m), Sonnenschirme, der
erste Eiswürfel, ein Park mit Bäumen, Klappschirme, Velostreifen, die
Promenade mit Leuten, der Markt mit dem Glacestand, der Zeppelin, die Strasse
mit Lieferwagen, der Grill, der Rasensprenger, Schleierwolken (sie lösen
sich auf und ziehen sich wieder zusammen). Danach würfelt `LernappZufall`
zwei Bausteine je Abschnitt, und von 50 bis 350 m (Abschnitt 4 bis 28) wird
es schwerer: Die Schatten werden um ein Drittel kleiner und ziehen 1,9-mal so
schnell, Schleierwolken, Klappschirme und Wagen kommen öfter, die Klappschirme
klappen schneller, Grill oder Sprenger stehen in 24 bis 64 % der Abschnitte
(nie zwei in einem). Ein Brunnen steht alle sieben Abschnitte, der
Glacestand alle neun, dazwischen ab und zu ein Eiswürfel. Wer nichts tut,
ist nach knapp 7 Sekunden in der Mittagshitze geschmolzen. Ausgespielt mit
nachgebildeten Spielern, die wollen, was der Pilot will, aber verspätet,
gestreut und mit einem Finger, der nicht springt (je 7 Dörfer):
150 ms Verzug, 2 Einheiten Streuung: Mitte 96 s, 199 m; 250 ms, 4 Einheiten:
70 s, 138 m; 350 ms, 7 Einheiten: 51 s, 106 m (am kürzesten 43 s). Fast
alle schmelzen in der Sonne, wenn ein Schatten zu früh weiterzieht. Der Pilot
geht gut zweieinhalb Minuten weit. Nachgebildete Spieler sind zu gut – sie
sehen voraus, wie die Schatten ziehen –, darum ist der Anfang grosszügig
(grosse, langsame Schatten, die Dorflinde, der Brunnen früh); erwartet sind
nach zwei, drei Runden 45 bis 80 Sekunden. Die Schrauben: `SONNE0`,
`SONNE_MAX`, `MITTAG`, `VH0`, `VH_A`, `VOR0`, `K_VOR`, und in
`abschnittBauen` die Steigerung (`g`, `gr`, `tp`) und die Gefahren.

Gerechnet wird in festen Schritten von 11 ms, nur mit Grundrechenarten,
Wurzeln und einem Sinus als Polynom; der Finger zählt alle drei Schritte
(33 ms). Aufgezeichnet wird, wohin er will (`a`, `b` in halben Einheiten),
ob Finger, Maus oder Taste führen (`c` 1) und dass er geschmolzen ist (plus
4), nach der Spielzeit: Gegner gehen als blasse Schneemänner mit Namen und
Abstand in Metern mit, und ein angeschauter Lauf baut mit seiner Saat
dasselbe Dorf und geht genau gleich – mit denselben Eiswürfeln und Klängen,
und erst nach der Pfütze kommt die Tafel. Der eingebaute Pilot (`pilot`)
schaut alle 100 ms Ziele in Reichweite an (was ihn der Weg dorthin kostet,
ob er dort im Schatten bleibt, wie nah die Hitze ist) – für die Vorführung
und die Prüfung. Die Tafel zeigt «Deine Meter», darunter den Grund («In der
Sonne geschmolzen», «Die Mittagshitze hat ihn eingeholt», «Auf dem heissen
Asphalt geschmolzen», «Am Grill geschmolzen», «Vom Rasensprenger
zerflossen»), die Sekunden und die Eiswürfel und Glaces.

**Das Bild.** Der Boden ist je Abschnitt eine vorgemalte Kachel über die
ganze Breite (Pflaster, Platten, Rasen, Kies, Dächer, Gärten, Becken, Strasse
mit Randsteinen, Velostreifen, Brunnenbecken, Kreidemeter am Rand alle
25 m); Schirme, Kronen, Stände, Velos, Wagen, Zeppelin und der Schneemann
(Kugeln für Sonne und Schatten) sind vorgemalte Bilder und werden 1:1
aufgelegt. Die Schatten aller Dinge kommen je Bild in eine eigene Ebene (in
fünf Stufen weich gerandet) und werden multipliziert aufgelegt, kühl
getönt. Das Licht der Sonne (warm von oben rechts, heller zum Mittag) liegt
als CSS-Ebene darüber, nicht im Canvas. Ein Dach, das den Schneemann
verdecken würde, kommt halb durchsichtig hinter ihn. Beim ersten Öffnen
gleitet der Blick vom Platz zu ihm herab, und er winkt. Mit
`prefers-reduced-motion` gleitet nichts, es gibt weniger Tropfen und Funken,
und Wellen und Flattern ruhen. Sechzehn Klänge, leise und sommerlich, ohne
Glocken: Grillen (die Kulisse), die Badi von fern, das Plätschern am
Brunnen, das Brutzeln am Grill, das Rauschen des Sprengers, der Propeller
des Zeppelins, ein leises Zischen, solange er schmilzt (heller, je schneller),
knirschende Schritte, Tropfen, ein kühler Hauch, wenn er aus der Sonne in den
Schatten kommt, das Knacken eines Eiswürfels, ein Blubb an der Glace, der
Klappschirm, Velo und Lieferwagen im Vorbeifahren, und ein Platsch am Ende.
Neu erzeugt: `knirsch`, `eiswuerfel` und die Schleifen `a-zischen`,
`a-brutzeln`, `a-badi`.

Prüfung 4g69: Der Pilot ist in vier festen Dörfern nach einer Minute nicht
geschmolzen und mindestens 80 m weit, zweimal gleich; wer nichts tut,
schmilzt nach 4 bis 10 s in der Mittagshitze; das Dorf führt in sechs
Dörfern alles der Reihe nach ein, die Dorflinde steht am Anfang (und er in
ihrem Schatten), Brunnen und Glacestand kommen im festen Abstand, nie zwei
Gefahren in einem Abschnitt, und die Steigerung läuft von Abschnitt 4 bis
28; über 20 Dörfer sind die Schatten später kleiner und schneller, Grill und
Sprenger häufiger; die Sonne wird stärker und die Schatten kürzer, die
Mittagshitze steigt immer schneller und schneller für den, der weit vorne
geht; Sonne, Schatten, Nebel, Asphalt, Grill, Sprenger und Mittagshitze
wirken genau wie beschrieben (und geben den richtigen Grund), Eiswürfel und
Glace je einmal; genaue Spieler kommen klar weiter als ungenaue, die
mittleren in 45 bis 110 s, und auch die ungenauen nicht nur ein paar
Sekunden; die Maus führt ihn dorthin, wo sie ist, der Finger eins zu eins an
der Leine, die Pfeiltasten, solange gedrückt; die Tafel zeigt Meter, Grund
und Sekunden; ein eigener Lauf wird hinterlegt (Fassung s1) und läuft
angeschaut genau gleich, mit denselben Eiswürfeln und ihrem Klang.
