# Rundlauf

**Rundlauf** (`rundlauf.js`, `tableRun`) ist der Pingpong-Rundlauf vom Pausenplatz:
Sechs rennen um den Tisch, jeder schlägt einmal und rennt ans andere Ende. Die
eigene Figur ist die rote, sonst trägt niemand Rot.

- **Steuerung:** Drücken holt aus, Loslassen schlägt (Finger, Maus, Leertaste;
  wo man drückt, ist gleich). Kurz getippt fliegt der Ball flach und schnell,
  länger gehalten hoch. Gerannt wird von selbst, immer gleich schnell. Zu früh
  geschlagen geht ins Leere und darf wiederholt werden; wer noch unterwegs ist
  und rechtzeitig loslässt, trifft im Hechtsprung.
- **Aufschlag:** Wer jemanden hinauswirft, schlägt den nächsten Ball auf; niemand
  wirft von aussen ein. Einmal tippen wirft den Ball auf (`aufwerfen`), das zweite
  Tippen schlägt ihn. Daneben gehauen darf man noch einmal, beim zweiten Mal ist
  Schluss (`WUERFE`, Grund «aufschlag»). Wer 8 Sekunden nichts tut, wirft von selbst
  auf (`WARTET`). Ins Netz geht ein Aufschlag nie.
- **Einspielen:** Solange man noch keinen Ball getroffen hat, kostet ein verpasster
  nichts: Zweimal schlägt drüben gleich der Nächste neu auf (`GESCHENKT`).
- **An der Reihe:** Über der eigenen Figur hängt ein Schild «DU». Klein und blass
  heisst warten, weiss heisst gleich, gross und rot heisst dran. Solange der Ball zu
  einem selbst fliegt, ist zudem die eigene Tischhälfte hell und seine Spur rot
  (`dranStufe`, `maleSchild`, `maleHaelfte`). Beim ersten eigenen Aufschlag steht
  dort einmal «Tippen: aufwerfen» und «Tippen: schlagen».
- **Die eine Regel, aus der alles folgt:** An jedem Ende steht man an. Steht
  drüben niemand mehr, kommt der eigene Ball zu einem selbst. Zu zweit ist das
  jeder zweite Schlag, allein jeder – dann reicht ein flacher Ball nicht mehr zum
  Hinüberrennen. Von sechs Kindern bis zum Spiel gegen sich selbst braucht es
  darum keine weitere Regel.
- **Tempo:** Der Ball fliegt für alle gleich schnell, ob die andern unter sich
  spielen oder zu einem selbst (`flugZeit`), am Anfang rund 0,75 Sekunden je Schlag,
  mit jedem eigenen Treffer etwas schneller. Bis Januar 2027 spielten die andern
  unter sich viermal so schnell wie zu einem selbst; das wirkte wie eine Zeitlupe,
  sobald man dran war. Der erste eigene Ball ist nach knapp zwei Sekunden da, zu
  sechst ist man im Mittel alle drei bis vier Sekunden wieder dran.
- **Punkte:** je Schlag 1 (ganz hoch) bis 4 (flach), mal die Hitze des
  Ballwechsels, genau getroffen doppelt; je Hinauswurf 10, an jedem Ort 5 mehr;
  allein 5, 10, 15 … Die Tafel zeigt die drei Teile einzeln.
- **Kerze:** Wer allein ganz lange ausholt, schlägt den Ball in die Wolken. Er
  kommt an einem andern Ort herunter, bei den nächsten fünf: Pausenplatz, Badi
  (Pfützen bremsen den Ball), Dorffest (Wind, man sieht ihn an den Lampions),
  Turnhalle, Pausenplatz bei Flutlicht (das Licht fällt manchmal aus),
  Altersheim. Danach von vorn, schneller. Allein weiterzuspielen gibt mehr Punkte, wird aber
  mit jedem Ball schneller.
- **Die andern** schlagen verschieden: normal, als Schmetterer (flach und hart),
  mit Anschnitt (zu einem selbst bleibt der Ball nach dem Aufsprung fast liegen)
  oder gemächlich hoch.
  Wer hoch schlagen will, geht sichtbar tief in die Knie.
- **Der Kern** rechnet 60 Schritte in der Sekunde und hält nie an. Das kurze
  Kleben des Balls am Schläger beim Treffer gibt es nur im Bild (`ballLage`),
  sonst liefe beim Zuschauen etwas anderes als beim Spielen.
- **Das Bild** ist von Hand gezeichnet: eine eigene Lochkamera (`pw`, `pk`),
  hochkant der Länge nach, quer von der Seite; Figuren aus Gelenken mit Haltungen
  (`haltungSpiel`, `haltungEnde`, `haltungAb`). Hochkant verdeckt der Tisch am
  fernen Ende, was am Boden liegt: Dort hechtet und taumelt man nach hinten
  hinaus (`hechten`, `taumeln`), damit man sieht, woran es lag. Die Orte sind vorgemalt
  (`bildVon`), bewegt wird nur, was sich bewegt.
- **Startbilder:** `node scripts/filme-aufnehmen.mjs --standbild rundlauf`.
