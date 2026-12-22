### Musketier (Dezember 2026)

**Musketier** (`musketier.js`, `musketeer`, Fassung `m1`, Einheit «Punkte»)
– ein Fechter allein gegen die ganze Garde, gemalt wie ein Plakat
(2D-Canvas): farbiges Papier, eine riesige Scheibe mit Rasterpunkten,
schwarze Tusche, dazu je Gegnerart eine einzige Signalfarbe. Auf zwei
geschwungenen Treppen kommen die Gegner von links und rechts herab, und
jeder Treffer spritzt ihre Farbe aufs Blatt, wo sie bleibt: Der Kampf malt
das Bild. Zwei Eingaben: **Links tippen (linke Bildhälfte, A, ←) sticht nach
links, rechts tippen nach rechts – aber nur, wer in Reichweite steht.**

**Der Stich.** Die Reichweite (`R` 2 m) ist auf den Boden gemalt, ihre
Spitze (`TIP` 0,32 m) leuchtet; wer in Reichweite steht, ist hell umrandet,
und der Streifen unter ihm leuchtet auf. Ein Stich trifft den vordersten auf
dieser Seite und zählt einen Punkt, ganz an der Spitze zwei – wer schnell und
genau sticht, holt fast das Doppelte. Er darf dem Gegner 80 ms vorauseilen
(`PUFFER`), im Duell 150 ms. Wer ins Leere sticht, stolpert und steht offen:
0,36 s, beim zweiten Mal innert 3,2 s schon 0,62, dann 0,95 und 1,3 s
(`STOLPER`, `KETTE`) – Hämmern scheitert darum in den ersten Sekunden. Wer
einen zu lange stehen lässt (`frist`: 1,3 s am Anfang, 0,55 s nach zwei
Minuten), wird getroffen: Ende. Der Gegner holt sichtbar aus, und in der
letzten Zeit blinkt sein Rand rot.

**Die Gegner,** jeder an Silhouette und Farbe zu erkennen, jeder zuerst
allein, langsamer und an fester Stelle (`NEU`):

- **Gardist** (blau) – ein Stich.
- **Hauptmann** (gold, gross, Federbusch; ab dem 7. Gegner, rund 9 s) – zwei
  Stiche; nach dem ersten fliegt der Federbusch.
- **Mantelträger** (violett; ab dem 15., rund 18 s) – springt nach dem ersten
  Stich mit einem Überschlag auf die andere Seite.
- **Messerwerfer** (grün; auf dem zweiten Blatt, rund 36 s) – bleibt auf der
  Treppe stehen und wirft; das Messer im richtigen Augenblick
  zurückschlagen, dann trifft es ihn selbst.
- **Schildträger** (türkis; rund 45 s) – erst offen, wenn er ausholt; vorher
  prallt der Stich ab und zählt als Fehlstich.
- **Läufer** (pink; auf dem dritten Blatt, rund 63 s) – doppelt so schnell wie
  die andern.

Die ersten zwei Male stellt ein Pinselhieb am oberen Rand jede Art mit
wenigen Worten vor (auf dem Gerät gemerkt).

**Das Duell.** Nach 22 bis 30 Gegnern (`JE_BOGEN`) springt ein Meister vom
Tor herab. In zwei Bahnen fallen Degen auf zwei Ringe; erreicht einer seinen
Ring, wird auf dieser Seite pariert. 6, 8, 10 … 14 Streiche in steigendem
Takt (`STREICHE`), jeder ein Punkt, der letzte Stich fünf dazu (`MEISTER`).
Danach ein Atemzug und ein neues Blatt: Schlosshof, Ballsaal, Dächer im
Gewitter, Wehrgang, Nebelsee, das rote Blatt – und wieder von vorn.

**Die Kurve.** Zwischen zwei Gegnern liegen am Anfang 1,02 s, nach 30 s
0,70, nach einer Minute 0,51, nach zwei 0,34, gegen 0,25 s hin (`B0`, `B1`,
`B_TAU`); im selben Mass laufen sie schneller. Dazu kommen Zwillinge im
halben Takt und mehr besondere Gegner (12 % auf dem ersten, 60 % ab dem
sechsten Blatt). **Fair:** Alles hängt an Saat und Spielzeit
(`LernappZufall`), nie an der Bildrate; nie werden zwei zugleich fällig,
zwischen zweien liegen mindestens 0,16 s (`LUECKE`); man sieht die nächsten vier bis
sechs Gegner auf beiden Treppen.

Ausgespielt mit nachgebildeten Menschen (je 60 Läufe; sie sehen nur, was im
Bild ist, reagieren verzögert, streuen und lesen Neues beim ersten Mal
langsamer): Neulinge in der Mitte 14 s und 15 Punkte, nach zehn Runden 40 s
und 59, geübt 69 s und 131, Könner 94 s und 216, die besten 141 s und 376
(längster Lauf 262 s). Nichts tun endet nach 3,9 s mit null Punkten, Hämmern
nach 4 bis 10 s mit höchstens neun.

**Das Bild.** Jedes Blatt wird einmal gemalt (Papier, Scheibe, Bauten,
Treppen, Bühne) und danach nur aufgelegt; das nächste entsteht nebenher in
kleinen Schritten, und der Wechsel ist ein Pinselhieb über den ganzen
Schirm. Kleckse trocknen nach 0,13 s in die Bühne ein. Die Figuren sind
Gerippe aus Winkeln (`figur`, `H`), ihre Haltungen werden gemischt; der
Umhang ist eine Kette von neun Punkten, die nachschwingt. Beim Stich, der ein
Duell beendet, und beim Tod schlägt das Blatt für einen Augenblick um
(Tusche als Grund, eine Farbe) – nicht bei `prefers-reduced-motion`.

**Aufgezeichnet** werden nur die Tipps: `a` wie viele, `b` im wievielten
Schritt der letzte zum Stich wurde (+1), `c` seine Seite (1 links, 2 rechts,
dazu 10 am Ende). Beim Zuschauen entsteht der Kampf aus der Saat und
denselben Tipps Schritt für Schritt (11 ms) neu. Gegner mit
derselben Saat (Turnier) fechten klein und in ihrer Farbe vor der Bühne mit:
Ihr Lauf entsteht nebenher auf dieselbe Art. Die Tafel zeigt «Deine Punkte»,
darunter Stiche, Spitzen und Duelle × 5, wer ihn traf, auf welchem Blatt und
nach wie vielen Sekunden.

Prüfblock `4g91`: Pilot in zwölf Welten zwei Minuten ohne Fehlstich, dieselbe
Saat (hoch und quer) derselbe Lauf, dumme Strategien scheitern, jede Art an
ihrer Stelle und nach ihrer Regel, die Kurve, Finger, Maus und Tasten, die
Tafel, zweimal Zuschauen Schritt für Schritt gleich.
