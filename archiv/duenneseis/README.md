# Dünnes Eis

**Dünnes Eis** (`duenneseis.js`, `thinIce`, Fassung `t1`) – ein zugefrorener
Bergsee in der Mondnacht, mit Nordlicht, verschneiten Tannen und Laternen auf
dem Eis, von hinten gesehen und in 3D (WebGL2 ohne Bibliothek: das Eis als
eine Fläche, die Löcher, dünne Stellen, Risse, Spiegelung und die Bruchkante
selbst rechnet, dazu Welt, Himmel und Funken als eigene Programme). Eine
Läuferin mit Mütze und Schal fährt von selbst von unten nach oben über den
See. Eine Regel: **Halten lenkt.** Ein Finger auf der linken Hälfte zieht sie
nach links, auf der rechten nach rechts; loslassen, und sie fährt wieder
geradeaus (am Rechner die Pfeiltasten oder A und D; von zwei Fingern gilt der
zuletzt gekommene). Hinter ihr bricht das Eis: Die **Bruchkante** kommt nach,
immer schneller (`VK0` 4,2 bis `VK1` 11 m/s). Allein gleitet sie langsamer,
als die Kante nachkommt (`gleitBei`, 1,25 bis 1,8 m/s darunter) – Schwung
geben nur die **Laternen**: Jede, an der sie vorbeistreift, bringt `SCHUB`
(2,4 m/s) und zählt einen Punkt. Vorbei ist es, wenn sie in ein Wasserloch
fährt oder die Kante sie einholt.

**Lesbar.** Löcher sind dunkles, offenes Wasser mit Eisschollen am Rand;
dünnes Eis ist dunkel und voller Risse und bremst (`BREMS`), beendet aber
nichts; der Uferschnee bremst noch mehr und schiebt sie zurück aufs Eis. Die
Kante ist eine gezackte Bruchlinie mit Schollen im offenen Wasser dahinter;
kommt sie nahe, weicht die Kamera zurück, unten dunkelt es ein, und das
Grollen wird lauter. Eine Kratzspur zeigt, wo sie gefahren ist.

**Fair.** Durch jeden See führt ein unsichtbarer, sicherer Weg (`pfad`), und
kein Loch kommt ihm näher als `abstandBei` (1,7 m, später 0,9); jedes
Lochfeld lässt auf dem Weg eine Durchfahrt (`lueckeBei`, 4 m, später 2,2).
Der Rand eines Lochs trägt noch (`GNADE`). Die Kante beginnt 15 m hinter ihr
und bleibt nie weiter als `GUMMI` zurück – wer vorne ist, hat Luft, aber nie
viel. Gerechnet wird in festen Schritten (`TAKT`, 120 je Sekunde).

**Die Kurve.** Die ersten 70 Meter gibt es nur Laternen, ab `Z_DUENN` dünnes Eis – das erste neben dem Weg –, ab `Z_LOCH`
(140 m) Löcher – das erste allein –, ab `Z_FELD` (240 m) Lochfelder quer über
den See mit einer Durchfahrt – vor dem ersten bleibt es still –, ab `Z_FALLE`
(360 m) manchmal eine zweite Durchfahrt mit einer Laterne darin, die weit vom
Weg weglockt, und dahinter ein Loch in ihrer Flucht. Mit `hartBei` (`HART`,
220 m) wird der See dichter: mehr und grössere Löcher, engere Durchfahrten,
weitere Schwünge des Wegs, mehr Laternen neben ihm (`NEBEN0` 0,3 bis
`NEBEN1` 0,55) und hie und da dünnes Eis auf dem Weg. Ausgespielt mit
nachgebildeten Spielern (je 24 Läufe, Mitte; der Fahrer sieht den See um eine
Reaktionszeit zu spät, und sein Ziel liegt um eine langsam wandernde
Streuung daneben): 250 ms und 0,25 m kommen 128 Sekunden weit (71 Laternen),
320 ms und 0,4 m 95 s (49), 400 ms und 0,55 m 81 s (37), 480 ms und 0,75 m
60 s (27), 550 ms und 0,95 m, dazu wenig gierig, 48 s (17). Wer nichts tut,
hat 26 Sekunden. Die Modelle kennen den Weg und zögern nie – ein Mensch liegt
darunter. Die Schrauben: `VK1`, `TK`, `DEF0`, `DEF1`, `SCHUB`, `HART`,
`FREI1`, `LUECKE1`, `ABSTAND1`.

Aufgezeichnet werden die Strecke, die Lage quer und wie sie fährt (steht,
fährt, auf dünnem Eis, wie gestürzt – `ortC`), nach der Spielzeit (`uhr`):
Gegner fahren als Figuren aus Licht mit, und ein angeschauter Lauf baut mit
seiner Saat denselben See. Der eingebaute Fahrer (`pilot`) spielt für die
Vorführung und die Prüfung; die Laterne in der zweiten Durchfahrt lässt er
liegen. Neun Klänge, alle aus vorhandenen. Prüfung 4g59: Der Fahrer kommt in
vier festen Seen zwei Minuten weit; eine Laterne gibt Schwung, dünnes Eis
bremst; die Elemente kommen der Reihe nach und zuerst allein; der Weg hält
Abstand zu jedem Loch und bleibt auf dem Eis; wer nichts tut, wird
eingeholt oder fährt ins Wasser, wer ins Loch lenkt, fällt hinein; ohne
Laternen holt die Kante auf; genaue Spieler kommen klar weiter als ungenaue;
Finger und Tasten lenken, wie sie sollen; ein eigener Lauf wird hinterlegt
und sieht angeschaut gleich aus.
