# Zapping

**Zapping** (`zapping.js`, `channelZap`, Fassung `z1`, Einheit «Punkte») –
Grosis alter Röhrenfernseher schaltet von selbst um (2D-Canvas in
Schichten). Er steht in einer Stube aus den Siebzigern: Ogee-Tapete, Teak,
Häkeldeckli, Gummibaum, hinter dem Vorhang wird es Nacht; auf dem Gerät
sitzt der Kater und schaut mit. Alle paar Sekunden kommt ein anderer Kanal
mit einem eigenen Bild und einer Aufgabe in einem Wort. Eine Regel: **Mach,
was das Wort verlangt. Geht es daneben, brennt eine von drei Sicherungen
durch.** Sind alle drei durch, fällt das Bild zu einem Punkt zusammen, und
die Runde ist fertig.

**Die Punkte.** Ein geschaffter Kanal gibt zehn Punkte (`PUNKTE`) und bis zu
fünf dazu (`BONUS`) – je nach Kanal für Genauigkeit, Tempo oder Mut; im Bild
steht «+13», darunter «10 + 3 GENAU». Im Spielfilm zählt jeder Sprung und
jedes Tor fünf (`FILM_STUECK`), der ganze Film zwanzig (`FILM_GANZ`) und
eine neue Sicherung. Die Tafel rechnet vor: Kanäle × 10, Bonus, Spielfilme.

**Die Kanäle.** Einundzwanzig, je 2 bis 4 Sekunden, jeder in drei Stufen:

| Kanal | Wort | Geste | Bild |
| --- | --- | --- | --- |
| Kaminfeger | SPRING! | tippen | Bilderbuch bei Nacht |
| Turmbau | ABSETZEN! | tippen | Pixelgrafik |
| Tresor | KNACK IHN! | tippen | Film noir |
| Drehscheibe | WIRF! | tippen | Fernsehshow der Siebziger |
| Tagesschau | KLATSCH! | tippen, wenn die Fliege sitzt | Nachrichtenstudio |
| Western | WARTE … | tippen, wenn die Glocke schlägt | Stummfilm in Sepia |
| Dachläufer | DRÜBER! | halten | Neonstadt |
| Brückenbauer | BAU! | halten | Papierbastelei |
| Liftboy | BÜNDIG! | halten | Hotel im Querschnitt |
| Skispringen | ABSPRUNG! | halten, loslassen | Steindruckplakat |
| Slalom | SLALOM! | links, rechts | Direktübertragung |
| Penalty | HECHTE! | links, rechts | Flutlicht |
| Quizshow | RECHNE! | links, rechts | Studio der Achtziger |
| Seiltänzer | BALANCE! | links, rechts | Zirkusplakat |
| Holzfäller | SÄGEN! | hin und her ziehen | Holzschnitt |
| Fallschirm | ZIEH! | nach unten ziehen | Luftbild |
| Kochsendung | WENDEN! | nach oben wischen | Rösti in der Pfanne |
| Wetterbericht | WISCH! | in eine Richtung wischen | Wetterkarte der Schweiz |
| Heisser Draht | FOLGE! | auf und ab führen | Oszilloskop |
| Blitzfänger | DRUNTER! | hin und her führen | Tuschezeichnung |
| Roter Knopf | FINGER WEG! | nichts tun | Hochglanz-Werbespot |

Jeder Kanal ist ein Eintrag in `KANAL` (Titel, Wort, Geste, `neu`,
`schritt`, `ende`, `pilot`) und ein Eintrag in `BILD` (`hg` malt den Grund
einmal, `mal` das Bewegte je Bild) – ein neuer Kanal braucht nur diese zwei.

**Das Programm.** `LernappZufall` würfelt aus der Saat die Reihenfolge: Kein
Kanal kommt wieder, bis alle einmal dran waren, der erste ist einer der
leichtesten, in den ersten sechs kommt keiner der heiklen, und möglichst nie
folgt zweimal dieselbe Geste. Alle sechs Kanäle (`BLOCK`) kommt die
**Sendepause** mit Testbild: Danach läuft alles 0,65-mal schneller (`T_PLUS`,
ab dem vierten Block noch 0,23), die Musik auch, einen Halbton höher, und draussen
wird es später – Abendgold, Abendrot, blaue Stunde, Mondnacht, Schnee,
Nordlicht. Die ersten vier Kanäle sind freundlich, ab dem fünften gilt die
zweite Stufe, ab dem neunten die dritte (`STUFE2`, `STUFE3`: mehr Hürden,
kleinere Ziele, Finten). Alle zwölf Kanäle (`FILM`)
kommt nach der Sendepause ein **Spielfilm**: «Der Kaminfeger» (sechs
Sprünge), «Die Verfolgung» (fünf Dächer), «Die Lawine» (sieben Tore). Zwischen
zwei Kanälen liegen gut eine Sekunde (erst 0,46 s, bis das Ergebnis gelesen
ist, dann 0,72 s, `NACH`, `VOR`, später kürzer); das nächste Wort und das
Zeichen der Geste stehen schon im Schnee. Beim ersten Kanal sind es 1,05 s.

**Fairness.** Der Pilot schafft jeden Kanal auf jeder Stufe. Ein geübter
nachgebildeter Mensch (250 ms Verzug, 45 ms Streuung) schafft 99 % auf der
ersten, 97 % auf der zweiten, 88 % auf der dritten Stufe. Ein Wisch zählt bei
jedem Tempo gleich, und die Fenster von Fallschirm und Rösti werden nie kürzer
als 0,2 und 0,16 s. In den ersten drei Läufen steht zwölf Kanäle lang ein
Hinweis im Bild. Wer nichts tut,
schafft fast nur den roten Knopf; wer sechsmal in der Sekunde drückt, rät in der
Quizshow richtig und verliert sonst. Wer beim Umschalten noch vom letzten
Kanal her drückt, muss erst loslassen. Nach jedem Fehler steht im Bild, was
es war («zu spät gezogen», «falsch gerechnet»).

Ausgespielt mit nachgebildeten Spielern (je 300 Läufe, Mitte): neu
37 s, 103 Punkte, 8 Kanäle; geübt 68 s, 286 Punkte, 18 Kanäle; Könner 87 s, 395 Punkte, 24 Kanäle (bester 166 s, 827); Pilot 246 s, 1605 Punkte, 90 Kanäle. Nichts tun: 14 s und null Punkte,
dauernd halten und hämmern gleich viel.

**Die Steuerung.** Tippen, halten und ziehen geht überall auf dem Schirm,
gezogen wird immer relativ; links und rechts ist die Hälfte, auf der man
drückt. Ein Tipp, der kürzer ist als ein Rechenschritt, zählt trotzdem; ein
zweiter Finger gilt als neuer Druck. Mit der Maus gleich (ziehen auch ohne
Taste). Mit den Tasten: Leertaste tippt und hält, die Pfeile sind links,
rechts, wischen und führen – jeder Kanal geht damit.

**Das Bild.** Die Stube (`stubeMalen`), das Glas mit Wölbung, Zeilen und
Spiegelung (`glasMalen`), der Himmel im Fenster und der Lichtschein des
Fernsehers an der Wand sind eigene Leinwände, einmal gemalt; je Bild wird
nur die Röhre neu gemalt (höchstens 960 × 864 Bildpunkte), der Kater jedes
zweite Bild, das Bedienfeld nur bei einer Änderung. Den Grund des nächsten
Kanals malt `grundHolen` im Schneegestöber, seine Figuren liegen als Bilder
im `lager`, das der übernächste Kanal wieder räumt. Der Kater döst, spitzt beim
Umschalten die Ohren, freut sich und macht bei jeder Sicherung einen Buckel.
Vor dem Start zappt das Gerät für sich durch die Kanäle, ab dem fünfzehnten
und bei Nacht vor dem Fenster. Wer reduzierte
Bewegung wünscht, sieht kein Wackeln und kein Reissen. In der Live-Runde
leuchtet am unteren Bildrand je Person ein Lämpchen, solange ihr Gerät läuft.

Gerechnet wird in festen Schritten von 11 ms (`kern`, ohne DOM); gezogen
wird alle drei Schritte abgetastet (`EIN`). Aufgezeichnet wird, wie weit
gezogen war (`a`, `b`, Achtel einer Einheit), und je Schritt gedrückt, links,
rechts (`c`, Bit 512: Gerät aus). Beim **Zuschauen** rechnet derselbe Kern
aus Saat und Eingabe den Lauf neu, mit allen Klängen. Block 4g97 prüft das
Programm, jeden Kanal (Pilot, Mensch, nichts, hämmern, nur Tasten), ganze
Läufe, hoch gleich quer, Finger und Tasten, die Tafel und zweimal zuschauen.
