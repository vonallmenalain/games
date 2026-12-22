### Primadonna (Dezember 2026)

**Primadonna** (`primadonna.js`, `primaDonna`, Fassung `p1`, Einheit «Punkte»)
– ein barockes Papiertheater (WebGL 2): Links steht die Sängerin, gross wie
die Bühne, und ihr Stufenrock fährt mit der Tonhöhe aus wie ein Fernrohr. Eine
Eingabe: **Halten heisst singen, die Höhe des Fingers ist die Tonhöhe,
loslassen heisst Luft holen.** Hochkant ist das Notenblatt im Orchestergraben
die Daumenfläche (gestreckt), auf der Bühne gilt der Finger eins zu eins; Maus
ebenso, Tasten ↑/↓ und Leertaste.

**Die Stimme** läuft als Band mit 19 m/s (`C`) über die Bühne – was sie eben
sang, ist weiter rechts noch unterwegs. Gläser kommen ihr auf ihrer Tonhöhe
entgegen; trifft das Band eines lange genug (`need`: 0,14 s am Anfang, 0,085 s
in der siebten Arie), zerspringt es. Der Atem reicht 3,1 s (`ATEM`) und ist
nach 0,75 s wieder voll (`HOLT`); ist er leer, kippt die Stimme, bis man
loslässt.

**Drei Seile** halten den Leuchter über ihr. Jeder Fehler zerreisst eines –
ein Glas kommt heil an, die Stimme trifft Rotes, ein Kohlkopf trifft sie. Eine
Arie ohne Fehler knüpft eines wieder an. Reisst das dritte, sitzt ihr der
Leuchter als Krone auf dem Kopf.

**Punkte:** ein Glas 1, ein grosses 2, ein ganzer Lauf im Bogen 3 dazu, eine
durchgelassene Rose 3, ein weggesungener Kohlkopf 1, eine Arie ohne Fehler 10.

**Die sieben Arien** (alle gemeinfrei, `ARIEN`) – die Gläser sind die Noten,
wer sie trifft, singt die Melodie. Jede hat ihr Bühnenbild, und jede bringt
etwas Neues an fester Stelle:

1. **Ode an die Freude** (3 bis 14 s) – Gläser, ein grosses zum Aushalten,
   ein erster Lauf.
2. **La donna è mobile** (ab 16 s) – Rotes: Brille, Monokel, Spiegel, Hund.
   Die erste Brille hängt immer zwischen dem 3. und 4. Glas auf 71,5.
3. **Habanera** (ab 30 s) – lange Läufe die Tonleiter hinunter.
4. **Barcarole** (ab 46 s) – alles wiegt sich in den Wellen (`wiegt`).
5. **O mio babbino caro** (ab 60 s) – Rosen, die man durchlässt.
6. **Wilhelm Tell** (ab 77 s) – Kohlköpfe aus dem Publikum und Glöckchen, die
   nur der Anfang eines neuen Tons sprengt (`SPITZE`): antippen.
7. **Königin der Nacht** (ab 93 s) – alles zusammen, am schnellsten.

Dann da capo: ein Drittel schneller (`DACAPO` 1,3), danach mit jedem Durchgang
noch einmal, mit mehr Rotem, Rosen und Kohl in jeder Arie.

**Die Kurve.** Die Gläser kommen mit 2,45 m/s in der ersten und 3,9 m/s in der
siebten Arie; die Trefffläche schrumpft von 1,65 auf 1,1 Halbtöne (`TOL0`,
`TOL1`). In der Simulation (80 Läufe je Stufe) kommt ein Neuling auf 21 bis
36 s, wer geübt ist auf 37 bis 65 s, ein Könner auf 72 bis 108 s (höchstens
135); der fehlerarme Pilot scheitert nach 140 bis 217 s. Schweigen, Halten,
Wischen und Hämmern enden nach 7 bis 9 s.

**Fair:** Alles hängt an Saat und Spielzeit (`LernappZufall`), nichts an der
Bildrate. Rotes ist mindestens 1,1 s zu sehen und klebt nie an einem Glas
(`geht`); das vorderste Ding schluckt die Stimme, dahinter ist man sicher.
Nach einem Fehler ist 0,9 s Schonzeit, in der ersten Arie 1,5 s (`SCHON0`).

**Das Bild.** Alles ist beim Laden gemaltes Papier in vier Atlanten, dazu
sieben Bühnenbilder aus mehreren Reihen, die im Hintergrund in Häppchen
entstehen (`malenTakt`). Das Glas bricht das Bühnenbild hinter sich
(`GLAS_FS`), die Stimme ist ein eigenes Leuchtband (`BAND_FS`). Vor dem Start
singt der Pilot stumm vor. Kommen die Bilder zu langsam, sinkt die Auflösung
(`gueteTakt`) – immer **vor** dem Zeichnen, sonst blitzt ein leeres Bild auf.
Ohne WebGL 2 malt dieselbe Funktion `blatt` auf eine 2D-Leinwand (`?ohnegl`).

**Klang.** Die Stimme und das Orchester sind selbst gemacht (eigene
Schleifen und Klänge, Vorsilbe `pri-`); jedes Glas klirrt auf seiner Tonhöhe.

**Aufzeichnung.** Alle 33 ms: `c` die Höhe des Fingers in Promille × 8, dazu 1
solange er singt und 4 am Ende; `a` die Tonhöhe der Stimme × 10 (0 = still);
`b` die Seile. Zuschauen rechnet den Lauf daraus Schritt für Schritt neu.

**Versteckt:** Wer den höchsten Ton 1,45 s lang hält (`HC_T`, einmal je Arie),
sprengt alles, was gerade auf der Bühne ist – Gläser zählen, Rosen bleiben.
Steht nirgends im Spiel.

**Prüfung:** Block 4g107 in `scripts/check-spiele.mjs` – der Pilot in zwölf
Welten, drei Bildraten, hoch und quer derselbe Lauf, die Gegenproben, Neues an
seiner Stelle, Finger, Maus und Tasten, die Tafel, dann ein Lauf ohne WebGL,
aufgezeichnet und zweimal angeschaut.
