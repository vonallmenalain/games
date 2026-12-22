### Rösselsprung (Dezember 2026)

`roesselsprung.js`, Seite `/roesselsprung`, Kennung `knightRun`, Fassung `r1`.
Ein endloses Schachbrett aus Marmor über einem Wolkenmeer, darauf ein weisses
Marmorpferd mit goldener Mähne. Vor ihm stehen Statuen aus Obsidian mit
glühenden Augen, hinter ihm brechen die Platten Reihe um Reihe weg.

**Die Regel.** Ein Tipp auf ein leuchtendes Feld, und es springt wie der
Springer im Schach (`K.SPRUNG` Schritte, 165 ms); zwei weitere Tipps merkt es
sich. Das nächste erreichbare Feld beim Finger gilt, bis 1,6 Felder daneben.
Tasten: zwei Pfeile, erst die Richtung mit den zwei Feldern, dann die Seite.
Wer auf einem Feld landet oder steht, das eine Figur bedroht, wird geschlagen.
Figuren, Säulen und Löcher verstellen die Linien. Wer auf einer ungedeckten
Figur landet, schlägt sie. Den König darf man immer schlagen, auch gedeckt; mit
ihm zerfallen alle Figuren bis `K.MATT_WEIT` Reihen vor ihm.

**Die Punkte.** Jede neue Reihe einer, dazu der Schachwert jeder geschlagenen
Figur (Bauer 1, Springer und Läufer 3, Turm 5, Dame 9), der König `K.KOENIG`.

**Die Welt.** Das Brett kommt in Abschnitten, die ersten vierzehn an fester
Stelle (`kern.PLAN`): frei, Bauern (ab Reihe 6), Läufer (14), Turm (22), alles
zusammen (30), das erste Tor (38, eine Engstelle von drei Spalten), feindliche
Springer (44), fehlende Felder (52), Dame (60), König (68), Säulen (78), das
zweite Tor (86), eine ziehende Figur (92). Danach würfelt der Zufall aus
sieben Arten, mit einem Tor in jedem sechsten Abschnitt und einem König drei
danach. Mit jedem Tor wechselt die Stimmung: goldene Stunde, Gewitter,
Nordlicht, Feuermorgen, heller Tag, Finsternis.

**Immer schaffbar.** Zuerst entsteht der Weg, Rösselsprung um Rösselsprung
(`wegBauen`), dann die Figuren: Keine bedroht je ein Feld des Wegs, auch nicht
durch andere Figuren hindurch, ziehende an beiden Enden ihrer Bahn nicht. So
bleibt er frei, wen man auch schlägt. Von neun Aufstellungen gilt die beste
(`bewerten`): genug bedrohte Abkürzungen, etwas zu schlagen, keine Sackgassen.

**Die Hilfe** (`kern.hilfe`). Bis zum ersten Tor glühen alle bedrohten Felder
rot. Danach nur noch schwach, stark beim Auftritt einer Figur und wenn es
blitzt (alle 4,2 s); ab dem zweiten Tor nur noch beim Auftritt, 1,5 bis 0,6 s
lang. Angesagt wird es («Ab hier ohne Hilfe»). Was zum ersten Mal vorkommt,
bleibt in seinem Abschnitt getönt, ziehende Figuren immer: Winkel am Boden
füllen sich bis zum Zug, und in den letzten 0,7 s glüht auf, was sie dann
bedrohen.

**Die Kurve.** Die Kante läuft mit `kern.tempo`: 1,15 Reihen je Sekunde am
Anfang, 1,7 bei Reihe 40, 2,1 bei 86, 2,4 bei 150, 2,9 bei 300, höchstens 4;
weiter als fünf Reihen bleibt sie nie zurück. Nachgebildete Menschen (sie
sehen, was getönt ist, übersehen sonst Linien, überlegen je Sprung 1,15 / 0,72
/ 0,43 s, die Geübten mit Luft länger) kommen im Mittel auf 31 / 50 / 53 s und
52 / 151 / 293 Punkte, die besten zehn Prozent auf 56 / 71 / 89 s und 120 / 245
/ 592, einer von hundert Könnern auf 114 s. Könner spielen also kaum länger als
Geübte, aber doppelt so weit. Nichts tun: null Punkte. Wild tippen: rund sieben.

**Das Bild** ist WebGL 2 ohne Bibliothek. Die Netze entstehen beim Laden:
Figuren aus Drehkörpern (`drehkoerper`), das Pferd aus Schläuchen mit dreizehn
Knochen (`pferdNetz`, `HALTUNG`). Marmor und Wolken sind zwei Texturen, einmal
aus Rauschen gebacken. Das Brett ist ein Aufruf mit 238 Platten; Kippen,
Fallen, Aufsteigen und Beben rechnet die Grafikkarte aus einer Zeile je Reihe.
Was je Feld gilt (bedroht, Ziel, Figur, da), steht in einer kleinen Textur.
Reihenfolge: Oberseiten in die Schablone, gespiegelte Figuren, das Brett halb
durchsichtig darüber, Schatten (jeder Bildpunkt einmal), Figuren, Himmel und
Wolken, die Riesen im Nebel, Licht und Wetter. Weit vorne wölbt sich das Brett
über einen Kamm (`view.q`), darum sieht man den Himmel, obwohl die Kamera steil
hinabschaut. `P()` rechnet dieselbe Kamera in JavaScript, für Finger und Texte.
Mehr als 3,2 Millionen Bildpunkte malt es nie. Stockt das Bild, fällt zuerst
die Spiegelung weg, dann senkt die Bühne die Auflösung, und ohne Grafikkarte
das Spiel noch zweimal selbst (`gueteTakt`). Ohne WebGL 2 (oder wenn die Grafikkarte nach einem Verlust nicht
wiederkommt) malt `bildZweid` dasselbe Brett in 2D; die Figuren rastert es
einmal aus denselben Netzen.

**Die Aufzeichnung.** Alle 33 ms eine Probe: a und b, wo er ist, c der Tipp der
drei Schritte davor (`1 + Sprung × 3 + Schritt`), dazu 64 nach dem Ende.
Höchstens ein Tipp je Probe; weitere warten einen Schritt. Beim Zuschauen
springt er mit denselben Tipps Schritt für Schritt neu.

**Geprüft** wird in Block 4g95: der Pilot über Reihe 150 in vier Welten,
dieselbe Saat derselbe Lauf, hoch wie quer, der Weg in zehn Welten, alle
Schachregeln am leeren Brett, Finger, Maus und Pfeile (auch ohne WebGL), die
Tafel mit Rechnung, zweimal Zuschauen.
