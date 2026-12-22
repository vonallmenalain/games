### Hosenlupf (Dezember 2026)

**Hosenlupf** (`hosenlupf.js`, `swissWrestling`, Fassung `h1`, Einheit
«Punkte») – Schwingen: zwei Männer in Zwilchhosen, am Gurt verhakt, in einem
gewaltigen Rund voller Menschen (2D-Canvas). **Links halten drückt nach
links, rechts halten nach rechts, beide zugleich lupfen** (oder ein Wisch
nach oben; Tasten ← →, A D, ↑, W, Leertaste). Wer mit beiden Schultern im
Sägemehl liegt, hat den Gang verloren. Der eigene ist das Ende; nach dem des
andern kommt der Nächste, etwas schneller und fester. Keine Uhr: Wer nur
wartet, wird geworfen.

**Die Physik.** Jeder Schwinger ist Hüfte, Nacken und zwei Füsse
(`figur`, `muskeln`, `unterschritt`): Beine als Federn, der Rumpf richtet
sich auf, der Griff hält den Nacken des einen an der Hüfte des andern. Die
Füsse setzen nach, sobald der Schwerpunkt über den Stand hinausläuft – wer
gerade einen Fuss in der Luft hat, steht schlecht. Darauf kommt es an:

- **Wiegen.** Drücken, warten, bis er sich dagegenstemmt, dann umkehren: Er
  stolpert über den eigenen Gegendruck.
- **Lupfen.** `lupfWert` misst, wie schlecht er steht und ob er schon in die
  Richtung unterwegs ist. Unter `LUPF_MIN` geht der Lupf ins Leere, man
  steht auf einem Bein und wird leicht umgeworfen. Vergebene Lupfe kosten
  Atem (`atem`) – Hämmern scheitert darum am zweiten Gegner.
- **Dagegenhalten.** Den Angriff kündigt jeder an: Er senkt die Hüfte,
  schnaubt, scharrt mit dem Fuss, und Pfeile im Sägemehl zeigen wohin.
  Dagegenhalten fängt ihn ab; wer in den Angriff hineinlupft, nimmt seinen
  Schwung mit.

**Punkte.** Je Gang 10, dazu 1 bis 10 für den Wurf: bis 6,5 für die
Flughöhe, bis 4,4 für die Drehung (`gewonnen`). Beides steigt dort auf, wo
er landet.

**Die Gegner** kommen neun Gänge lang in fester Folge, danach mischt die Saat
(`FOLGE`, `SPAETER`). Name und Eigenart stehen beim Antreten kurz am Himmel.

- **Lehrling** – leicht und wacklig, wartet lange.
- **Metzger** (um 5 s) – schwer, schiebt nur.
- **Senn** (um 10 s) – zieht an sich.
- **Der Lange** (um 16 s) – hebelt von oben, kippt selber leicht.
- **Turner** (um 22 s) – kurze Schritte, springt einen an.
- **Zwillinge** (um 28 s) – zwei nacheinander, ohne Pause dazwischen.
- **Der Böse** (um 39 s) – mit Eichenkranz; täuscht an und greift dann von
  der andern Seite an, kontert jeden zu frühen Lupf.
- **Junger Muni** (um 46 s) – der Lebendpreis, doppelt so schwer; muss
  zweimal aufs Kreuz.

Die Zeiten gelten für den eingebauten Schwinger.

**Das Wetter** zieht von links über den Platz und wechselt alle zwei Gänge
(`wetterBei`): Morgen; Mittag; Föhn mit Böen, die beide schieben (die Fahnen
zeigen sie 1,15 s vorher, `BOE_A`); Gewitter mit nassem, rutschigem
Sägemehl; der Schlussgang im Abendrot.

**Die Kurve.** Bis zum zehnten Gang warten alle immer kürzer, danach werden
sie mit jedem Gang schneller, stärker und standfester (`gegnerBauen`).
Zwischen Ansage und Angriff bleiben immer mindestens 0,7 s. Nachgebildete
Menschen (je 60 bis 80 Welten; unteres Zehntel /
Mitte / oberes Zehntel): Neulinge 11 / 18 / 31 s, Geübte 11 / 29 / 58 s,
Könner 17 / 58 / 112 s; Könner, die in jeden Angriff hineinlupfen, 24 / 80 /
135 s. Nichts tun endet nach 7 s mit 0 Punkten, dauernd drücken nach
höchstens 14 s, Hämmern nach 7 s.

**Der Kniff** (im Spiel steht er nirgends): der Nachlupf. Wer unter dem
Fallenden stehen bleibt und nochmals lupft, wenn er auf Brusthöhe kommt,
wirft ihn ein zweites Mal hoch – je 5 Punkte mehr, bis fünfmal (`NACH_MAX`,
`NACH_P`).

**Das Bild** – im Geist von Ferdinand Hodler: kräftige Konturen, klare
Flächen, Bergketten in Bändern, Wolken als wiederholtes Ornament. Fünf
Schichten je Wetter (Himmel, Volk, Jubel, Boden, erste Reihe) sind
vorgemalt; das nächste Wetter malt `malTakt` in kleinen Stücken, während noch
geschwungen wird. Das Publikum liegt in 14 Streifen – eine La Ola hebt sie
nacheinander. Die Schwinger zeichnet jedes Bild neu: Edelweisshemd, Zwilch,
Schnauz, Gesichter mit Mühe, Schreck, Wut und Freude; das Sägemehl haftet am
Rücken, bis der Sieger es dem Verlierer abwischt. Neulinge (weniger als drei
Runden) bekommen kurze Hinweise über den Köpfen. `prefers-reduced-motion`:
kein Rütteln, kein Blitz, ein Drittel der Teilchen.

**Der Klang.** 14 Plätze, fünf davon eigens gebaut: Zwilch, Aufprall,
Schnauben, Keuchen, Jauchzer. Das Rund (`hosenlupf.publikum`) raunt, wenn
einer wankt, und braust auf, wenn einer fliegt.

**Aufzeichnung.** `a` und `b` sind die Hüften (cm, für die Geister), `c`
hält je Probe (33 ms, drei Schritte zu 11 ms) links und rechts, 64 heisst
Schluss. `zuschauenTakt` rechnet daraus denselben Lauf Schritt für Schritt
neu. Die Saat gibt zwei getrennte Folgen (`folge`): eine für die Gegner, eine
für den Kampf – ein Blick voraus (`kursText`) verschiebt darum nichts.

**Prüfung** (Block 4g105): vier Gänge des eingebauten Schwingers im Spiel,
hoch wie quer gleich; zwölf Welten am Kern; dumme Strategien scheitern früh;
feste Folge und Wetter; Ansage mindestens 0,7 s; Finger, Maus, Tasten, Wisch;
Tafel mit Rechnung; ein eigener Lauf, zweimal angeschaut.
