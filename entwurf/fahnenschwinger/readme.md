### Fahnenschwinger (Dezember 2026)

**Fahnenschwinger** (`fahnenschwinger.js`, `flagThrow`, Fassung `f1`,
Einheit «Punkte») – ein Plakat der Schweizer Moderne, das lebt: wenige
ruhige Flächen (Himmel, Alpenkamm, Wiese), davor eine riesige Fahne aus
Seide, durch die das Licht scheint, und darunter klein der Schwinger in
Tracht. **Finger unten: die Hand hält den Stock und folgt dem Finger.
Loslassen im Schwung: die Fahne fliegt. Wieder aufsetzen: die Hand greift
dort zu, wo der Finger ist – gefangen ist sie nur am freien Griff** (hell,
rot geringelt, am Ende der Knauf aus Messing), nicht am Tuch. Mit der Maus
ebenso; mit den Tasten bewegen die Pfeile (oder WASD) die Hand, die
gehaltene Leertaste schwingt im Kreis, Loslassen wirft, Drücken greift zu.

**Die Regel.** Quer über den Platz hängt ein Band. Jeder Wurf muss darüber,
und mit jedem gelungenen steigt es (`hoehe(n)`: 3,95 m am Anfang, 6,3 m beim
9. Wurf, 10,3 m beim 24.). Bleibt die Fahne darunter, reisst es: eine
Verwarnung (die gelbe Karte oben rechts). Der Alphornbläser am Rand hält
seinen Ton nur so lange, wie der Ring um die Hand reicht (`ton(n)`: 7,5 s,
nach fünf Würfen 5,6, nach 15 noch 3,7, nach 50 noch 1,7) – wer bis dahin
nicht wirft, bekommt ebenfalls eine. Die zweite im selben Akt beendet die
Runde, ein neuer Akt löscht sie. Berührt die Fahne den Boden, ist sofort
Schluss – nur beim allerersten Wurf hebt er sie mit einer Verwarnung auf. **Punkte**, gutgeschrieben erst beim Fangen: 1 für den Wurf, 1 für
jede halbe Drehung in der Luft (die grosse Zahl am Himmel zählt mit), 2 für
den Knauf, das äusserste Ende des Griffs, 5 für einen gefangenen Zuwurf.
Hoch und mit viel Drall zu werfen bringt also ein Mehrfaches – und die
Fahne ist oben länger dem Wind ausgesetzt.

**Der Ablauf** ist fest (`PLAN`), gewürfelt sind nur Richtungen, Stärken und
Orte. Jedes Neue kommt zuerst allein und wird oben kurz angesagt:

- Würfe 1–3 ruhige Luft, **Wind** ab dem 4. (Rauch, Gras und Wimpel zeigen
  ihn), **Böen** ab dem 6.: Bögen laufen 1,2 s vorher übers Bild, am Rand
  blinken drei Winkel in ihre Richtung.
- **Zwei Bänder** ab dem 9.: Der Scheitel muss dazwischen liegen.
- **Die grosse Fahne** ab dem 11.: 1,22-mal so gross, träge.
- **Dohlen** ab dem 13.: Sie sitzen auf dem Band und fliegen auf, sobald man
  wirft; wen sie im Tuch treffen, dem geben sie einen Drall.
- **Zuwurf** ab dem 16.: Ein zweiter Schwinger ruft und wirft seine Fahne,
  während die eigene fliegt: fangen, zurückgeben, die eigene fangen.
- Danach mischt die Saat (`SPAETER`).

Alle fünf Würfe ein **neuer Akt**: Eine Farbwelle färbt die Fahne neu ein
(Kreuz, Sonne, Steinbock, Edelweiss, Bär, Stern – eigene, geflammte
Zeichen), und das Licht wechselt in anderthalb Sekunden: Morgen, Mittag,
Föhn, Abendglühen mit der Sonne im Rücken des Tuchs, Fackelnacht mit
Feuerwerk, Schnee.

**Das Verborgene.** Wer die Fahne am Stück zweimal ganz im Kreis führt
(`ROLL`), wickelt das Tuch um den Stock: Losgelassen fliegt sie wie ein
Speer, rund doppelt so hoch, entfaltet sich im Scheitel mit einem Knall und
wirbelt fast ungebremst herunter: mehr halbe Drehungen, aber viel schwerer zu
fangen.
Im Spiel steht davon nichts.

**Milde.** Ohne Schwung nach oben (`WURF0`) lässt er sie nicht los: Wer nur
antippt oder absetzt, verliert nichts. Die Hand zählt beim Wurf mit dem
besten der letzten neun Schritte (0,1 s); ein kurzer Tipper greift 33 ms
lang; die Hand bleibt nach dem Aufsetzen am Anfang 0,3 s offen, später 0,2 s
(`OFFEN`), und der Griff fängt in 0,82 m Umkreis, nach 18 Würfen in 0,56 m
(`R0`…`R2`) – je weiter der Blick zurückgeht, desto weiter greift sie.

**Der Kern** (`kernBauen`, `pilotBauen`) rechnet in festen Schritten von
11 ms nur mit Grundrechenarten und Wurzeln (eigener Sinus): Die Hand ist eine
Feder zum Finger, der Stock ein träger Stab mit Schwerpunkt ausserhalb der
Hand (`halten`), in der Luft ein freier Körper; das Tuch bremst, dreht und
treibt ihn über eine feste Formel (`fliegen`). Beim Greifen geht der Schwung
in die Drehung um die Hand über (`fangen`). Dieselbe Saat und derselbe Finger
geben auf jedem Gerät denselben Lauf.

**Aufgezeichnet** wird alle drei Schritte, wo der Finger ist (a, b in cm) und
in welchen der drei er aufliegt (c: 1, 2, 4; 64 am Ende). Zuschauen spielt
den Lauf daraus Schritt für Schritt nach; die Gegner stehen als blasse
Schwinger auf der Wiese.

**Die Seide** (`tuchTakt`) ist ein Gitter aus 15 × 19 Punkten in drei
Dimensionen (Verlet, 120-mal in der Sekunde): Luft drückt quer aufs Tuch,
Fäden halten die Abstände, kein Punkt kommt weiter vom Stock weg, als das Tuch
lang ist. Fürs Bild wird es doppelt so fein gerechnet und von einem eigenen
Programm beleuchtet: Licht von vorn, Licht durchs Gewebe (die Farbe wird
satter), Schatten in den Falten, ein Glanz quer zum Faden, die Sonne als
Scheibe dahinter, nachts die Fackeln von unten. Sie entscheidet nichts. Alles
Übrige sind Dreiecke in einem einzigen Puffer. Ohne WebGL (`?ohnegl` zum
Ansehen) malt dieselbe Welt in die 2D-Leinwand.

**Klang:** Die Seide rauscht und knattert nach dem Tempo des Tuchs
(`a-fah-seide`), das Alphorn hält einen Naturton, der mit dem Band steigt und
gegen Ende zittert (`a-fah-alphorn`), dazu eigene Geräusche für Schnalzen,
Griff, «Ahh», Treichel, Riss, Dohle, «Hopp!», Ruf und Boden.

**Abgestimmt** mit einem Piloten, der verspätet sieht, streut und Neues erst
liest (im Kern gerechnet, je 60 Läufe, mittlerer Lauf): erste Runde 20 s und
7 Punkte, geübt 31 s und 42, Könner 67 s und 128, ohne Fehler 116 s und 246.
Nichts tun, nur halten und hämmern enden nach 15 bis 19 s ohne Punkt.
