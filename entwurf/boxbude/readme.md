### Boxbude (Dezember 2026)

**Boxbude** (`boxbude.js`, `boxingBooth`, Fassung `b1`, Einheit «Punkte») –
Jahrmarkt um 1900, sieben Gegner, zwei Fäuste. Man steht selbst im Ring und
schaut aus den eigenen Augen: unten die eigenen roten Handschuhe, vor sich ein
Koloss, gemalt wie ein Plakat vom Lithografen (dicke Tuschränder, wenige
Farben, Schatten aus Kreidekorn, Gaslicht von unten). **Wischen weicht aus
(links, rechts, nach unten duckt), Tippen links oder rechts schlägt mit dieser
Faust;** Pfeile und A/D (auch F/J) ebenso, die Maus wie der Finger.

**Der Tipp, der ein Wischen wird.** Beim Aufsetzen weiss noch niemand, was es
gibt. Die Faust hebt sich darum im selben Bild; nach 45 ms Ruhe (`RUHIG`) oder
beim Loslassen schlägt sie zu, ab 11 Punkten Weg (`WISCH`) ist es ein Wischen.
Kommt es erst danach, bricht der Kern die Faust ab, die noch unterwegs ist, und
sie klebt auch nicht in der Deckung fest (Eingaben 6 bis 8). Vom Losschlagen
bis zum Einschlag sind es 88 ms (`SCHLAG`).

**Der Kampf.** Jeder Schlag hat drei Teile: die Eigenheit des Gegners, das
Zeichen und den Flug der Faust. Im Zeichen leuchtet genau die Faust auf, die
kommt: Farbe, Strahlenkranz, hochgezogene Schulter, wütende Brauen und ein Ruf,
der tief klingt, wenn sie von links kommt, hell von rechts und nach unten
wegsackt, wenn man ducken muss. Wer wegwischt, lässt ihn ins Leere laufen:
Er steht offen, Sterne kreisen, und jeder Schlag trifft. Eine Bewegung schützt
von 44 bis 517 ms nach der Eingabe (`AUS_AB`, `AUS_BIS`). Wer in die Deckung
schlägt, prallt ab, steht einen Moment still und macht ihn hastig (`HASTIG`):
Hämmern ist nach sieben Sekunden vorbei.

**Die Gegner,** jeder mit eigenem Zelt, eigener Stimme und eigener Schwäche,
die auch auf seinem Plakat steht:

- **Bäckermeister Bürli** – wischt sich vor jedem Schwinger die Hand an der
  Schürze ab, und zwar die, die kommt.
- **Matrose Hein** (rund 9 s) – schaukelt, lässt den Arm kreisen und schlägt
  immer zweimal, erst die eine, dann die andere Seite; später dreimal.
- **Turnlehrer Zack** (rund 19 s) – täuscht an. Erst wenn der Schnauz zuckt, gilt es.
- **Kraftmensch Herkules** (rund 29 s) – holt tief Luft, dann der Rundschlag: ducken.
  Ab dem dritten Angriff mischt er den Hammer von oben darunter. Lange offen.
- **Känguru Hopsa** (rund 38 s) – hüpft, hüpft, und beim dritten Mal kommen die Füsse:
  zur Seite, egal welche. Der Takt ist jedes Mal ein anderer.
- **Baron von Fein** (rund 50 s) – zieht den Hut, und seine Augen (das rechte hinter
  einem Monokel) gehen die drei blitzschnellen Schläge der Reihe nach durch.
- **Der Box-Automat** (rund 65 s) – Zahnräder, Dampf, zwei Druckmesser als Augen, deren
  Nadeln auf die Seite zeigen; vier, dann bis zu neun Schläge, jeder schneller
  als der vorige.

Die Zeiten gelten für jemanden, der jeden sauber schlägt. Danach kommen alle
sieben gemischt aus der Saat, nie zweimal derselbe, mit mehr Ausdauer und
schneller (`eile`).

**Kein Lebensbalken.** Beim ersten Treffer schwillt ein Auge zu (der Rand wird
dunkel und unscharf), beim zweiten das andere, und das Bild schwankt; der
dritte ist der K. o. Wer einen Gegner umhaut, sieht wieder eine Stufe klarer.
Dem Gegner sieht man es ebenso an: Hut oder Perücke fliegen, wenn er ein
gutes Drittel eingesteckt hat.

**Punkte.** Jeder Treffer einer; in den letzten 0,22 s des Fensters (`GOLD`, die
Sterne ziehen sich golden zusammen) zwei, dafür schliesst es sich. Jeder K. o.
zehn. Und einer, von dem im Spiel nichts steht: der **Kreuzkonter**. Wer mit
einem einzigen, sauberen Schlag genau dann trifft, wenn der andere losschlägt
(±55 ms, `KREUZ`; davor mindestens 1,6 s keinen Schlag, `SAUBER`), schickt ihn
durch die Zeltwand, und im Loch bleibt sein Umriss vor dem Nachthimmel.

**Die Kurve.** Vom ersten Zucken bis zum Einschlag vergehen beim Bäcker 1,7 s;
Zeichen und Flug zusammen dauern bei ihm mindestens 0,71 s, beim Baron
0,44 s, in der dritten Runde noch 0,23 s. Wer trödelt, bekommt es mit einem
Ungeduldigen zu tun: Jeder weitere Angriff desselben Gegners ist 3 % schneller.
Ausgespielt mit nachgebildeten Menschen (je 200 Kämpfe; sie sehen nur das Zeichen,
reagieren verzögert, streuen, verwechseln und lesen Neues langsamer), 10/50/90 %:
Neulinge 12/21/25 s und 4/20/21 Punkte, Geübte 53/75/85 s und 81/117/128,
Könner 77/116/143 s und 127/201/255 (längster Kampf 163 s). Der eingebaute
Pilot, der jeden Schlag auf 165 ms genau sieht, geht in der Mitte nach vier
Minuten k. o. Nichts tun endet nach 9 s mit null Punkten, Hämmern in jedem Takt
nach 7 s mit null, blindes Ausweichen spätestens nach 40 s mit null.

**Das Bild.** Jede Figur ist in Teile zerlegt (Rumpf, Kopf, Nase, Schnauz,
Brauen, Hut, Arme, Hände, fünf Münder), die beim Erscheinen aus Kurven gemalt
und mit einem Kreidekorn schattiert werden (`stein`); sie liegen auf einem
Bogen von 2048 Punkten. Der Bogen des nächsten Gegners entsteht nebenher in
Scheiben von höchstens drei Millisekunden (`schreiber`, `abspielen`, `voraus`).
Danach rechnet der Prozessor je Bild nur Ecken: 23 Federn stellen die Haltung
(`figurTakt`), jede Faust drückt eine Beule ins Netz, die nachschwabbelt
(`DELLEN`), dann die Kamera, die mit dem Kopf ausweicht. Der Hintergrund sind
drei «Steine» (Streifen, Schatten, Tusche), die erst im Shader mit den Farben
des Gegners gedruckt werden; bei jedem Treffer verrutscht der Passer. Ohne
WebGL 2 malt dieselbe Zeichnung in 2D (`?ohnegl` zum Ansehen), und geht der
Grafikkontext verloren, wechselt das Spiel nach 0,8 s dorthin. Bei
`prefers-reduced-motion` stossen Kamera und Passer nicht.

**Aufzeichnung.** Nur die Eingaben: `c` hält je Probe (33 ms) die drei Schritte
zur Basis 9, dazu 729 am Ende; beim Zuschauen entsteht der Kampf aus Saat und
Eingaben neu. Mitspieler sind als Schattenboxer an der Zeltwand zu sehen, jeder
boxt dort seinen eigenen Kampf.

**Klang.** Drehorgel mit eigenem Walzer, deren Kurbel mit jedem Gegner schneller
geht (`a-box-orgel`); eigen sind auch Backe, Bauch, Deckung, der Schlag im
eigenen Schädel mit klappernden Zähnen, die Rufe (`box-hepp`) und die
Eigenheiten der sieben (`box-eigen`) sowie der Gong. Geprüft in Block 4g103.
