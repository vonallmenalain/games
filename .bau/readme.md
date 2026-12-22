### Klavierzügler (Dezember 2026)

`klavierzuegler.js`, Seite `/klavierzuegler`, Spiel `pianoHoist`, Einheit «Punkte», Fassung `k1`.

**Regel.** Ein Balken hängt an zwei Seilen vor einem Haus, darauf steht ein
Konzertflügel auf Rollen. Der Balken steigt von selbst, immer schneller. Links
halten (linke Bildhälfte, ← oder A) hebt das linke Ende, rechts halten (→, L
oder D) das rechte, beide zusammen: Es geht rascher hinauf. Eine Neigung
bleibt, bis man gegenhält, und das Stück rollt mit seiner Trägheit zur tiefen
Seite. Über das Ende hinaus fällt es; vor einem offenen (dunklen) Fenster fällt
es hinein. Das Vorbild der Mechanik ist der Automat «Ice Cold Beer».

**Punkte.** Jeder Meter einer, dazu die Trinkgelder: In jedem fünften Stockwerk
winkt im goldenen Fenster die Kundschaft. Eine Lieferung bringt 10 + bis zu 20
für das Tempo (1,25 weniger je Sekunde seit der letzten) + 2 je Lieferung davor
(höchstens 10 davon). Was es gerade gäbe, steht über dem Fenster. Dann steht
der Balken 1,25 s still, und am Haken kommt das nächste Stück.

**Die Stücke** (`STUECKE`) rollen verschieden: der Flügel gutmütig, das
Weinfass williger, die Badewanne mit Wasser, das gegen die Fahrt schwappt und
nachschiebt, die Standuhr, die über 17 % Neigung zu kippen beginnt, der
Käselaib fast ohne Reibung. Die Folge ist fest, danach gemischt – sie hängt
nur davon ab, wie oft geliefert wurde, nie von der Saat des Hauses.

**Die Welt** (`stockBauen`): Stockwerke zu 3,6 m mit zwei, drei oder vier
Fenstern. Der Bau sucht zuerst den Weg: Aus allen Mustern offener Fenster
kommen nur die in Frage, deren Lücke breit genug ist (1,25 m, später 0,56 m)
und in der Zeit bis dorthin erreichbar (`reich`). Bevorzugt wird, was zum
Rollen zwingt, und wo lange nichts offen stand – sitzen bleiben lohnt nirgends.
Alles Neue kommt allein und an fester Stelle:

| Stockwerk | Neu | bei einem guten Lauf nach |
| --- | --- | --- |
| 2 | ein offenes Fenster in der Mitte | 4 s |
| 5 | das goldene Fenster | 12 s |
| 8 | Rollläden, die im Takt auf- und zugehen (sie klappern vorher) | 19 s |
| 11 | Terrasse, zweites Haus; drei Tauben setzen sich auf ein Ende | 28 s |
| 16 | eine Böe schiebt das Stück (1,4 s vorher Laub und Wind) | 41 s |
| 21 | drittes Haus; ein Seil knarrt 1,2 s und gibt dann 85 cm nach | 53 s |
| 31, 41, 51 | viertes bis sechstes Haus | 76, 95, 113 s |

**Schwierigkeit.** Tempo 0,95 m/s unten, 1,45 bei 60 m, 2,8 bei 200 m, 4,8 bei
300 m, danach weiter bis 14. Gemessen mit nachgebildeten Spielern (je 40 Läufe,
sie sehen 0,22–0,3 s verspätet, schätzen daneben und schauen verschieden weit
voraus), 10. / 50. / 90. Perzentil:

| Spieler | Sekunden | Punkte |
| --- | --- | --- |
| Neuling | 5 / 18 / 27 | 8 / 34 / 48 |
| geübt | 16 / 44 / 106 | 41 / 79 / 397 |
| Könner | 78 / 137 / 171 | 278 / 781 / 1413 |
| Pilot (ohne Verzug) | 173 / 192 / 221 | 793 / 1180 / 1951 |

Nichts tun endet nach 8 s im 2. Stock (8 Punkte), eine Seite halten nach 2 s,
beide halten nach 3 s, wildes Drücken nach 4 s (höchstens 19 Punkte). Wer das
Stück an irgendeiner Stelle festhalten könnte, käme auf höchstens 87.

**Fairness.** Vor einem Fenster zählt die Mitte des Stücks; sie muss 10 cm
innerhalb des Rahmens stehen, damit es fällt, beim goldenen darf sie 6 cm
ausserhalb sein. Das Auge der Kamera steht immer auf der Höhe des Balkens und
folgt dem Stück seitwärts: Dort liegen Stück und Fenster im Bild genau
hintereinander, und verschieben kann sich nur, was weiter oben oder tiefer im
Zimmer ist. Gegenhalten über die Waagrechte rastet 70 ms ein, und die
Wasserwaage in der Mitte leuchtet. Ein Tipp, der zwischen zwei Schritten
beginnt und endet, zählt trotzdem.

**Das Bild.** WebGL 2 ohne Bibliothek: Alles ist ein und dieselbe Sorte Ecken
(28 Byte: Ort, Normale, Farbe, Muster, dazu wie sehr es leuchtet, glänzt, weht
oder wiegt). Jedes Stockwerk ist ein Netz mit echten Zimmern (2,3 m tief) und
wird mit zwei Aufrufen gezeichnet; gebaut wird es im Voraus, je Bild ein
Fenster (`stockSchritte`), damit nichts ruckelt. 24 Muster zu 512 × 512 – Stein,
Tapeten, 16 Papierleute, Schilder, Funken – malt `musterMalen` beim Laden auf
eine 2D-Leinwand. Ein Licht wandert mit den Laternen am Balken durch die
Zimmer, der Schatten von Balken und Stück fällt über die Fassade (flachgedrückt,
mit Schablone). Sechs Häuser haben je eigene Wände, Himmel und Wetter; dazwischen
wird über neun Meter gemischt. Kommen die Bilder zu langsam, sinkt die Auflösung
(`gueteTakt`). Ohne WebGL 2 zeichnet `maleFlach` dieselbe Welt flach
(`?ohnegl` zum Ausprobieren).

**Klang.** Der Balken ist die Klaviatur: Beim Rollen klimpert der Flügel an
jeder Fuge, links tief, rechts hoch (pentatonisch); das Fass poltert, die Wanne
schwappt, die Uhr schlägt. Beim Absturz klingen alle Saiten auf einmal.

**Aufzeichnung.** Gerechnet wird in Schritten von 11 ms, gezogen auf den Schritt
genau. Eine Probe (33 ms) fasst drei Schritte: `c` hält für jeden links (1) und
rechts (2) als Bits, dazu 64, wenn hier Schluss war; `a` und `b` sind der Ort des
Stücks in Zentimetern. Beim Zuschauen entsteht der Lauf aus Saat und `c` neu.

**Prüfung.** Block 4g88 in `scripts/check-spiele.mjs`: Pilot in festen Häusern,
gleiche Saat = gleicher Lauf, Neues an fester Stelle, immer ein Weg, Kurve,
Seile und Rollen, jedes Ereignis, vier Spielerstufen, Gegenproben, Finger,
Tasten und Maus, Tafel, Bild ohne WebGL, Aufzeichnung und zweimal Zuschauen.
