/*
 * Einhorninsel – alles, was gesprochen wird, und die Seiten der Geschichte.
 *
 * Wer noch nicht liest, soll allein zurechtkommen: Jeder Satz hier hat eine
 * Aufnahme in bilder/einhorninsel/ (s-<id>.mp3). scripts/einhorninsel-stimme.mjs
 * nimmt sie mit der Google-Stimme auf; wer hier etwas ändert, lässt es danach
 * laufen. Ob Text und Aufnahme zusammenpassen, prüft scripts/pruefen.mjs
 * (bilder/einhorninsel/stimme.json).
 *
 * Wer spricht: ohne Angabe die Erzählerin, "f" Funkel, "g" Graumel.
 */
(() => {
  const TEXTE = {
    // --- Der Anfang ---
    prolog1: "Weit draussen im Meer liegt die Einhorninsel. Hier leuchten die Blumen, hier funkeln die Sterne, und jedes Einhorn hat seine eigene Magie.",
    prolog2: "Doch eines Nachts kam ein Schatten. Er heisst Graumel. Er nahm der Insel alle Farben, und am Morgen war alles grau.",
    prolog3: ["f", "Hallo! Ich bin Funkel! Wie gut, dass ihr da seid! Zwei Einhörner können die Farben zurückholen. Aber nur zusammen!"],
    prolog4: "Das Eis-Einhorn lässt Wasser gefrieren. Das Blumen-Einhorn lässt Rosen aufgehen. Kommt in den Stall und macht euch bereit!",

    // --- Der Stall ---
    stall1: "Das ist dein Einhorn! Wie soll es heissen?",
    stall2: "Welche Farbe hat die Mähne?",
    stall3: "Welche Magie hat dein Einhorn? Eis oder Blumen?",
    stallwarte: "Sehr schön! Jetzt warten wir noch auf das andere Einhorn.",
    name1: "Flocke", name2: "Mira", name3: "Goldi", name4: "Wölkchen", name5: "Perla", name6: "Nova", name7: "Lilli", name8: "Sternchen",
    magie0: "Eis-Magie!", magie1: "Blumen-Magie!",

    // --- Die Karte ---
    karte0: "Das ist unsere Insel. Alles ist grau. Tippt auf den Labyrinth-Wald, dort beginnt euer Abenteuer!",
    karte1: "Schaut, der Wald ist wieder bunt! Als Nächstes geht es zur Klinik im Wald.",
    karte2: "Die Klinik leuchtet wieder! Nun wartet das Tal von Tag und Nacht.",
    karte3: "Das Tal ist wieder bunt! Jetzt geht es hoch hinaus, über die Wolken.",
    karte4: "Der Himmel strahlt! Nur das Schattenschloss ist noch grau. Dort wohnt Graumel.",
    karte5: "Die ganze Insel ist wieder bunt! Wohin wollt ihr noch einmal?",
    kartezu: "Dorthin führt noch kein Weg. Zuerst kommt der Ort, der leuchtet.",
    titel1: "Das verirrte Fohlen", titel2: "Die Klinik im Wald", titel3: "Das Tal von Tag und Nacht", titel4: "Flug über die Wolken", titel5: "Das Schattenschloss",

    // --- Zwischendurch ---
    lob0: "Super gemacht!", lob1: "Toll, ihr zwei!", lob2: "Das war Teamarbeit!", lob3: "Wunderbar!", lob4: "Ihr seid ein tolles Team!",
    halten: "Haltet jetzt beide zusammen den Finger auf euer Horn!",
    thalten: ["f", "Drückt beide gleichzeitig auf euer Horn und lasst nicht los!"],
    weg: "Das andere Einhorn ist gerade nicht da. Wir warten ein bisschen.",
    tauschen: "Ihr tauscht die Plätze!",

    // --- Kapitel 1: Das verirrte Fohlen ---
    k1v1: "Das kleine Fohlen Pünktchen ist weg! Im grauen Nebel hat es den Weg nach Hause verloren. Nun steckt es irgendwo im Labyrinth-Wald.",
    k1v2: "Im Wald fliesst ein Fluss, und dichte Rosenhecken versperren den Weg. Allein kommt hier niemand durch.",
    k1v3: ["f", "Steht das Eis-Einhorn auf dem blauen Stein, gefriert der Fluss. Steht das Blumen-Einhorn auf dem rosa Stein, öffnen sich die Hecken. So helft ihr einander hinüber!"],
    k1s0: "Tippe dorthin, wo dein Einhorn hingehen soll. Kommt beide zum Lagerfeuer!",
    k1s1: "Oh, eine Schattenwolke! Sie verschwindet nur, wenn ihr beide ganz nah bei ihr steht.",
    k1s2: "Da ist Pünktchen! Geht zu ihm hin, dann läuft es euch nach. Bringt es zum Lagerfeuer.",
    k1s3: "Huch, Pünktchen ist schon wieder weggehüpft! Es versteckt sich hinter der Schattenwolke.",
    k1s4: "Vier kleine Gärten! Jedes Einhorn hat seinen eigenen Weg. Sprecht euch gut ab!",
    k1s5: "Da ist der Stall! Holt Pünktchen und bringt es nach Hause.",
    k1fohlen: "Pünktchen kommt mit!",
    k1wolke: "Die Wolke löst sich auf!",
    k1keinweg: "Da kommst du noch nicht hin.",
    t1eis: ["f", "Such den blauen Stein. Solange du darauf stehst, ist der Fluss gefroren, und das andere Einhorn kann hinüber."],
    t1blumen: ["f", "Such den rosa Stein. Solange du darauf stehst, sind die Rosenhecken offen, und das andere Einhorn kann durch."],
    t1wolke: ["f", "Stellt euch beide direkt neben die Schattenwolke, dann verschwindet sie."],
    t1fohlen: ["f", "Tippe auf das Fohlen, dann läuft es dir nach."],
    k1n1: "Pünktchen ist wieder zu Hause! Seine Mama wiehert vor Freude.",
    k1n2: "Und seht nur: Die Farben kehren in den Wald zurück! Pünktchen besucht euch ab jetzt in eurem Stall.",
    k1n3: ["g", "Die haben es aber schön, so zu zweit. Ich bin immer allein."],

    // --- Kapitel 2: Die Klinik im Wald ---
    k2v1: "In der Klinik im Wald ist viel los. Der graue Schatten hat die Einhörner gekitzelt, und nun haben sie seltsame Flecken auf dem Fell!",
    k2v2: "Eines von euch ist beim kranken Einhorn und rührt im Kessel. Das andere liest im Zauberbuch. Darin steht, welche Zutat gegen welche Flecken hilft.",
    k2v3: ["f", "Erzählt euch ganz genau, was ihr seht! Welche Form haben die Flecken? Und welche Farbe?"],
    k2eis: "Das Eis-Einhorn ist beim kranken Einhorn. Das Blumen-Einhorn liest im Zauberbuch.",
    k2blumen: "Das Blumen-Einhorn ist beim kranken Einhorn. Das Eis-Einhorn liest im Zauberbuch.",
    k2zwei: "Oh, dieses Einhorn hat zwei verschiedene Flecken!",
    k2drei: "Oje, gleich drei verschiedene Flecken! Das schafft ihr.",
    k2fx0: "Hihi! Jetzt ist die Mähne kunterbunt!",
    k2fx1: "Hoppla! Es hat Schluckauf und macht Seifenblasen!",
    k2fx2: "Ui, jetzt schwebt es!",
    k2fx3: "Oh, jetzt ist es ganz klein!",
    k2fx4: "Juhu, jetzt tanzt es!",
    k2falsch: "Das war noch nicht das Richtige. Schaut noch einmal genau.",
    k2fehlt: "Das hilft schon ein bisschen! Aber es fehlt noch eine Zutat.",
    k2gut: "Der Trank ist richtig!",
    k2gesund: "Gesund! Das Einhorn hüpft vor Freude!",
    t2arzt: ["f", "Schau die Flecken an. Sag dem anderen Einhorn, welche Form und welche Farbe sie haben. Dann tippst du auf die Zutat und rührst im Kessel."],
    t2buch: ["f", "Frag, welche Form die Flecken haben, und blättere zu dieser Seite. Dann such die Farbe und sag, welche Zutat daneben ist."],
    zutat0: "Rote Beeren", zutat1: "Blaue Glockenblume", zutat2: "Gelbe Sternfrucht", zutat3: "Kleeblatt", zutat4: "Roter Pilz", zutat5: "Karotte",
    zutat6: "Honig", zutat7: "Tannenzapfen", zutat8: "Rosa Muschel", zutat9: "Roter Apfel", zutat10: "Weisse Feder", zutat11: "Lila Kristall",
    form0: "Punkte", form1: "Sterne", form2: "Herzen", form3: "Streifen", form4: "Blitze", form5: "Ringe",
    farbe0: "rot", farbe1: "blau", farbe2: "grün", farbe3: "gelb",
    k2n1: "Alle Einhörner sind wieder gesund! Zum Dank flechten sie euch Kränze aus Blumen.",
    k2n2: "Und die Klinik im Wald leuchtet wieder in allen Farben.",
    k2n3: ["g", "Sie helfen einander. Ob mir auch einmal jemand hilft?"],

    // --- Kapitel 3: Das Tal von Tag und Nacht ---
    k3v1: "Das Tal von Tag und Nacht ist verzaubert. Für das eine Einhorn scheint die Sonne. Für das andere leuchten die Sterne.",
    k3v2: ["f", "Ihr steht am selben Ort, aber ihr seht nicht dasselbe! Nur zusammen findet ihr den Weg."],
    k3s0: "Das Eis-Einhorn ist im Tag. Das Blumen-Einhorn ist in der Nacht und sieht einen Stern über einem Platz leuchten. Genau dort muss der Tag einen Samen pflanzen.",
    k3s1: "Ihr tauscht! Jetzt ist das Blumen-Einhorn im Tag und das Eis-Einhorn in der Nacht. Passt gut auf: Manche Dinge gibt es hier zweimal!",
    k3s2: "Das Sternentor! Es geht nur mit der richtigen Reihenfolge auf. Ein Einhorn sieht sie, das andere tippt. Sagt einander, was ihr seht!",
    k3s3: "Der Traumpfad! Ihr lenkt zusammen ein einziges Einhorn. Der Tag geht nach links und rechts, die Nacht hinauf und hinunter. Aber Achtung: Ihr seht nicht dieselben Steine!",
    k3s4: "Ihr tauscht! Dieser Traumpfad ist länger. Holt beide Blumen, dann öffnet sich das Tor.",
    k3s5: "Geschafft! Haltet jetzt beide zusammen den Finger auf euer Horn. Dann treffen sich Sonne und Mond!",
    k3baum: "Ein Baum wächst! Jetzt kann die Nacht den Stern pflücken.",
    k3falsch: "Hihi, nur eine Karotte! Hier war es nicht.",
    k3reihe: "Huch, andere Reihenfolge! Noch einmal von vorne.",
    k3wechsel: "Richtig! Jetzt sieht das andere Einhorn die Reihenfolge.",
    k3stein: "Rums! Da liegt ein Stein.",
    k3blume: "Eine Traumblume!",
    k3zu: "Das Tor ist noch zu. Holt zuerst beide Blumen.",
    ding0: "Pilz", ding1: "Brunnen", ding2: "Vogelhaus", ding3: "Bank", ding4: "Sonnenblume", ding5: "Stein", ding6: "Tanne", ding7: "Busch",
    tier0: "Fuchs", tier1: "Hase", tier2: "Eule", tier3: "Bär", tier4: "Frosch", tier5: "Ente", tier6: "Dachs", tier7: "Schwein",
    stern0: "gelber Stern", stern1: "blauer Stern", stern2: "rosa Stern", stern3: "grüner Stern",
    t3samentag: ["f", "Frag, bei welchem Ding der Stern leuchtet. Dann tippe dort auf die Erde."],
    t3samennacht: ["f", "Über welchem Ding leuchtet der Stern? Beschreibe es ganz genau. Was steht daneben?"],
    t3stern: ["f", "Der Baum ist gewachsen! Tippe auf den Stern."],
    t3sehen: ["f", "Du siehst die Reihenfolge. Sag sie laut, von links nach rechts."],
    t3tippen: ["f", "Hör gut zu und tippe alles in der richtigen Reihenfolge an."],
    t3pfadtag: ["f", "Du gehst nach links und nach rechts. Sag, wo du Steine und Blumen siehst!"],
    t3pfadnacht: ["f", "Du gehst hinauf und hinunter. Sag, wo du Steine und Blumen siehst!"],
    k3n1: "Sonne und Mond stehen zusammen am Himmel, und das Tal ist wieder bunt. Zum Dank schenken sie euch Decken voller Sterne.",
    k3n2: ["g", "Sogar der Tag und die Nacht sind Freunde. Nur ich habe niemanden."],

    // --- Kapitel 4: Flug über die Wolken ---
    k4v1: "Hoch über der Insel schweben die Wolkendörfer. Ihre Lichter sind erloschen. Dort oben ist es dunkel und still.",
    k4v2: "In eurer goldenen Kutsche ist das Licht. Fliegt beide zusammen auf die Höhe eines Dorfes, dann gehen die Lichter an!",
    k4s0: "Halte den Finger dorthin, wo dein Einhorn fliegen soll. Hinauf und hinunter! Und sammelt die Ringe in eurer Farbe.",
    k4s1: "Achtung, jetzt kommen Gewitterwolken! Weicht ihnen aus.",
    k4s2: "Dichter Nebel! Jetzt siehst du nur die Wolken, die auf das andere Einhorn zufliegen. Warnt einander!",
    k4dorf: "Ein Dorf leuchtet!",
    k4dorf2: "Noch ein Dorf leuchtet!",
    k4verpasst: "Fast! Fliegt beide auf die Höhe des Dorfes. Das nächste kommt gleich.",
    k4blitz: "Huch! Das hat gekitzelt.",
    t4: ["f", "Halte den Finger dorthin, wo dein Einhorn fliegen soll. Kommt ein Dorf, fliegt ihr beide auf seine Höhe."],
    t4nebel: ["f", "Du siehst die Wolken, die auf das andere Einhorn zufliegen. Ruf: hinauf! Oder: hinunter!"],
    k4n1: "Alle Dörfer leuchten wieder! Und weil ihr so schön geflogen seid, wachsen euren Einhörnern Flügel.",
    k4n2: ["g", "Sie kommen hierher? Zu meinem Schloss? Zu mir?"],

    // --- Kapitel 5: Das Schattenschloss ---
    k5v1: "Das Schattenschloss! Hier wohnt Graumel, und hier hat er die letzten Farben versteckt.",
    k5v2: "Rums! Die Tür fällt zu. Ihr seid in zwei verschiedenen Turmzimmern gelandet.",
    k5v3: ["f", "Keine Angst! Ihr könnt euch durch die Wand hören. Erzählt einander alles, was ihr seht!"],
    k5s0: "In einem Zimmer brennen bunte Laternen. Im anderen Zimmer sind bunte Hebel. Zieht sie in derselben Reihenfolge!",
    k5s1: "Eine verschlossene Truhe! Der Zauberspiegel trägt Sachen von einem Zimmer ins andere. Welcher Schlüssel passt?",
    k5s2: "Vor einem Fenster leuchten Sterne. Zählt sie! Im anderen Zimmer stellt ihr damit die Zahlenräder ein.",
    k5s3: "Das bunte Fenster ist zerbrochen. Nur ein Zimmer sieht, wie es früher war. Setzt die Teile wieder richtig ein!",
    k5s4: "Ihr seid im Thronsaal! Da sitzt Graumel, ganz grau und ganz allein. Er wünscht sich Farben. Mischt sie für ihn: Jedes Einhorn gibt eine dazu.",
    k5s5: "Graumel lächelt! Haltet jetzt beide zusammen den Finger auf euer Horn. Schenkt ihm den ganzen Regenbogen!",
    k5tuer: "Klick! Die Tür ist offen.",
    k5hebel: "Huch, falsche Reihenfolge! Noch einmal von vorne.",
    k5passtnicht: "Dieser Schlüssel passt nicht.",
    k5katze: "In der Truhe schläft eine Katze! Sie hat Hunger. Schickt ihr, wovon sie träumt.",
    k5katzenein: "Das mag die Katze nicht.",
    k5schmatz: "Miau! Das schmeckt ihr.",
    k5zahlfalsch: "Die Räder klemmen. Zählt noch einmal nach!",
    k5fensterfalsch: "Klirr! Ein paar Teile passen dort nicht.",
    k5fensterganz: "Das Fenster ist wieder ganz!",
    k5orange: ["g", "Ich wünsche mir Orange."],
    k5violett: ["g", "Ich wünsche mir Violett."],
    k5gruen: ["g", "Ich wünsche mir Grün."],
    k5mischorange: "Rot und Gelb gibt Orange!",
    k5mischviolett: "Rot und Blau gibt Violett!",
    k5mischgruen: "Gelb und Blau gibt Grün!",
    k5mischfalsch: "Das gibt eine andere Farbe. Versucht es noch einmal!",
    t5sehen: ["f", "Du siehst die Laternen. Sag die Farben laut, von links nach rechts."],
    t5hebel: ["f", "Hör gut zu und zieh die Hebel in der richtigen Reihenfolge."],
    t5schloss: ["f", "Schau das Schloss an der Truhe an. Welche Form hat es? Sag es dem anderen Zimmer."],
    t5schluessel: ["f", "Frag, welche Form das Schloss hat. Tippe auf den passenden Schlüssel, dann fliegt er durch den Spiegel."],
    t5katze: ["f", "Wovon träumt die Katze? Sag es dem anderen Zimmer."],
    t5vorrat: ["f", "Frag, was die Katze möchte. Tippe darauf, dann fliegt es durch den Spiegel."],
    t5spiegel: ["f", "Da ist etwas im Spiegel! Tippe darauf."],
    t5zaehlen: ["f", "Wie viele gelbe Sterne siehst du? Wie viele blaue? Wie viele rosa? Sag die Zahlen."],
    t5raeder: ["f", "Frag nach den Sternen und stell jedes Rad auf die richtige Zahl. Dann drück auf die Tür."],
    t5fenster: ["f", "Beschreibe das Fenster. Was ist oben links? Was ist daneben? Welche Form, welche Farbe?"],
    t5teile: ["f", "Tippe zuerst auf ein Teil und dann auf den Platz im Fenster."],
    t5farben: ["f", "Welche zwei Farben braucht es? Sprecht ab, wer welche gibt."],
    k5n1: ["g", "Ich bin bunt! Ihr seid mir gar nicht böse? Ich war doch nur so allein."],
    k5n2: "Graumel gibt der Insel alle Farben zurück. Und allein ist er nie mehr, denn jetzt hat er zwei Freunde.",
    k5n3: "Ihr habt es geschafft, ihr beide zusammen! Zum Dank bekommt ihr Kronen und die Regenbogen-Mähne. Schaut im Stall nach!",
  };

  /*
   * Die Seiten der Geschichte. bild: der Hintergrund. wer: wer darauf steht –
   * [Figur, x, unten, breite, Pose/Wie, gespiegelt], alles in Prozent des
   * Bilds. "eis" und "blumen" sind die beiden Einhörner der Kinder.
   */
  const GESCHICHTEN = {
    prolog: [
      { text: "prolog1", bild: "karte" },
      { text: "prolog2", bild: "karte-grau", wer: [["graumel", 50, 22, 30]] },
      { text: "prolog3", bild: "b-stall", wer: [["funkel", 50, 38, 26]] },
      { text: "prolog4", bild: "b-stall", wer: [["eis", 30, 4, 38, "steh"], ["blumen", 70, 4, 38, "steh", true], ["funkel", 50, 56, 12]] },
    ],
    k1vor: [
      { text: "k1v1", bild: "b-lichtung", grau: true, wer: [["fohlen", 52, 10, 20]] },
      { text: "k1v2", bild: "b-lichtung", grau: true, wer: [["eis", 28, 4, 36, "steh"], ["blumen", 72, 4, 36, "steh", true]] },
      { text: "k1v3", bild: "b-lichtung", grau: true, wer: [["eis", 24, 4, 34, "zauber"], ["blumen", 76, 4, 34, "zauber", true], ["wald:5", 38, 6, 12], ["wald:6", 62, 6, 12], ["funkel", 50, 48, 14]] },
    ],
    k1nach: [
      { text: "k1n1", bild: "b-stall", wer: [["mama", 32, 4, 40, "steh"], ["fohlen", 60, 5, 24, "", true]] },
      { text: "k1n2", bild: "b-lichtung", wer: [["eis", 26, 4, 36, "jubel"], ["blumen", 74, 4, 36, "jubel", true], ["fohlen", 50, 5, 20]] },
      { text: "k1n3", bild: "b-lichtung", wer: [["graumel", 72, 22, 22]] },
    ],
    k2vor: [
      { text: "k2v1", bild: "b-klinik", grau: true, wer: [["mama", 28, 22, 34, "krank"], ["graumel", 74, 40, 18]] },
      { text: "k2v2", bild: "b-klinik", wer: [["mama", 26, 23, 32, "krank"], ["schloss:0", 52, 5, 17], ["buch", 80, 12, 30]] },
      { text: "k2v3", bild: "b-klinik", wer: [["eis", 26, 4, 36, "steh"], ["blumen", 74, 4, 36, "steh", true], ["funkel", 50, 48, 14]] },
    ],
    k2nach: [
      { text: "k2n1", bild: "b-klinik", wer: [["eis", 26, 4, 36, "steh"], ["blumen", 74, 4, 36, "steh", true], ["schmuck:0", 50, 52, 22]] },
      { text: "k2n2", bild: "b-klinik", wer: [["eis", 28, 4, 36, "jubel"], ["blumen", 72, 4, 36, "jubel", true]] },
      { text: "k2n3", bild: "b-lichtung", wer: [["graumel", 72, 24, 22]] },
    ],
    k3vor: [
      { text: "k3v1", bild: "tagnacht", wer: [["eis", 25, 6, 32, "steh"], ["blumen", 75, 6, 32, "steh", true]] },
      { text: "k3v2", bild: "tagnacht", wer: [["eis", 22, 6, 30, "steh"], ["blumen", 78, 6, 30, "steh", true], ["funkel", 50, 44, 14]] },
    ],
    k3nach: [
      { text: "k3n1", bild: "tagnacht", wer: [["eis", 26, 6, 34, "jubel"], ["blumen", 74, 6, 34, "jubel", true]] },
      { text: "k3n2", bild: "b-nacht", wer: [["graumel", 62, 26, 22]] },
    ],
    k4vor: [
      { text: "k4v1", bild: "b-himmel", grau: true, wer: [["luft:3", 26, 40, 26, "dunkel"], ["luft:3", 72, 28, 30, "dunkel"]] },
      { text: "k4v2", bild: "b-himmel", wer: [["luft:0", 24, 20, 32], ["eis", 58, 40, 28, "flug"], ["blumen", 72, 12, 28, "flug"]] },
    ],
    k4nach: [
      { text: "k4n1", bild: "b-himmel", wer: [["eis", 26, 26, 34, "flug"], ["blumen", 74, 26, 34, "flug", true], ["luft:4", 50, 4, 24]] },
      { text: "k4n2", bild: "b-turm0", wer: [["graumel", 50, 24, 26]] },
    ],
    k5vor: [
      { text: "k5v1", bild: "schloss" },
      { text: "k5v2", bild: "tuerme", wer: [["eis", 25, 5, 32, "steh"], ["blumen", 75, 5, 32, "steh", true]] },
      { text: "k5v3", bild: "tuerme", wer: [["eis", 23, 5, 30, "steh"], ["blumen", 77, 5, 30, "steh", true], ["funkel", 50, 44, 14]] },
    ],
    k5nach: [
      { text: "k5n1", bild: "b-saal", wer: [["graumelbunt", 50, 22, 34], ["eis", 18, 3, 32, "steh"], ["blumen", 82, 3, 32, "steh", true]] },
      { text: "k5n2", bild: "karte", wer: [["graumelbunt", 50, 26, 22], ["schmuck:4", 50, 44, 40]] },
      { text: "k5n3", bild: "titel" },
    ],
  };

  const satz = (id) => (Array.isArray(TEXTE[id]) ? TEXTE[id][1] : TEXTE[id] || "");
  const wer = (id) => (Array.isArray(TEXTE[id]) ? TEXTE[id][0] : "e");
  window.EinhornTexte = { TEXTE, GESCHICHTEN, satz, wer };
})();
