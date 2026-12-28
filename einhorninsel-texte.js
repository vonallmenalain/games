/*
 * Einhorninsel – alles, was gesprochen wird, und die Seiten der Geschichte.
 *
 * Wer noch nicht liest, soll allein zurechtkommen: Jeder Satz hier hat eine
 * Aufnahme in bilder/einhorninsel/ (s-<id>.mp3). scripts/einhorninsel-stimme.mjs
 * nimmt sie mit der Google-Stimme auf; wer hier etwas ändert, lässt es danach
 * laufen. Ob Text und Aufnahme zusammenpassen, prüft scripts/pruefen.mjs
 * (bilder/einhorninsel/stimme.json).
 *
 * Wer spricht: ohne Angabe die Erzählerin, "f" Funkel, "g" Graumel (und der
 * Murrkönig – er hat dieselbe tiefe Stimme).
 */
(() => {
  const TEXTE = {
    // --- Der Anfang ---
    prolog1: "Auf der Einhorninsel sind alle Farben wieder da. Graumel ist jetzt euer Freund und giesst jeden Morgen die Blumen.",
    prolog2: "Doch eines Nachts rumpelt es. Der Murrkönig kommt! Mit ihm kommen die Murrlinge: klein, zottig und furchtbar schlecht gelaunt.",
    prolog3: "Sie stibitzen die sechs Magiesteine der Insel: Licht, Pflanzen, Eis, Wasser, Feuer und Sturm. Nun ist überall ein grosses Durcheinander!",
    prolog4: ["f", "Hallo, ich bin Funkel! Wie gut, dass ihr da seid! Jedes Einhorn bekommt drei Magien. Zusammen könnt ihr alles, und nur zusammen holt ihr die Steine zurück."],

    // --- Namen, Mähne, Magien ---
    stall1: "Das ist dein Einhorn! Wie soll es heissen?",
    stall2: "Welche Farbe hat die Mähne?",
    stallwarte: "Sehr schön! Jetzt warten wir noch auf das andere Einhorn.",
    name1: "Flocke", name2: "Mira", name3: "Goldi", name4: "Wölkchen", name5: "Perla", name6: "Nova", name7: "Lilli", name8: "Sternchen", name9: "Luna", name10: "Zimt", name11: "Saphira", name12: "Donner",
    magiewahl: "Sechs Magien! Nimm dir drei davon. Die anderen drei bekommt das andere Einhorn. Sprecht euch ab!",
    tmagie: ["f", "Tippe auf einen Stein, dann gehört die Magie dir. Tippst du auf deinen eigenen Stein, legst du ihn zurück."],
    magie0: "Lichtmagie! Dein Hufschlag baut Brücken aus Regenbogen.",
    magie1: "Pflanzenmagie! Ranken helfen dir hinauf, und ein Schmetterling zeigt dir, wo etwas versteckt ist.",
    magie2: "Eismagie! Du lässt Wasser gefrieren und hältst die Zeit an.",
    magie3: "Wassermagie! Deine Luftblase schützt euch beide, und Flammen löschst du auch.",
    magie4: "Feuermagie! Du rennst blitzschnell und schmilzt jedes Eis.",
    magie5: "Sturmmagie! Dein Blitzfeld kitzelt die Murrlinge, und der Nebel fliegt davon.",
    zauber0: "Licht!", zauber1: "Pflanzen!", zauber2: "Eis!", zauber3: "Wasser!", zauber4: "Feuer!", zauber5: "Sturm!",

    // --- Auf der Insel ---
    insel0: "Willkommen auf der Insel! Halte den Finger dorthin, wo dein Einhorn hinlaufen soll. Du kannst überall hin!",
    tinsel: ["f", "Lauf der leuchtenden Spur nach! Und wenn du magst, tippe auf die Karte. Dort siehst du die ganze Insel."],
    zu1: "Auf zum Zauberwald! Dort sind Murrlinge aufgetaucht.",
    zu2: "Im Heckenlabyrinth ist das Fohlen Pünktchen verschwunden. Schaut dort nach!",
    zu3: "Die Klinik im Wald braucht eure Hilfe.",
    zu4: "Im Frosttal ist es bitterkalt. Dorthin geht es jetzt!",
    zu5: "Sonne und Mond haben sich verloren. Geht ins Tal von Tag und Nacht!",
    zu6: "Ab ins Meer! Beim Korallenbogen beginnt das Riff.",
    zu7: "Oben in den Wolken ist es dunkel geworden. Geht zum Wolkentor!",
    zu8: "Der Vulkan rumpelt! Schaut nach, was dort los ist.",
    zu9: "Auf den Sturmklippen heult der Wind. Dort wartet das nächste Abenteuer.",
    zu10: "Graumel ruft aus seinem Schloss. Er braucht euch!",
    zu11: "Alle Orte sind frei! Nun wartet der Murrturm. Dort wohnt der Murrkönig.",
    zufertig: "Die ganze Insel ist glücklich! Ihr könnt alles noch einmal spielen, auch bei Mondlicht. Dann ist es schwieriger.",
    ortzu: "Dieser Ort ist noch zu. Sammelt mehr Sterne!",
    turmzu: "Der Murrturm geht erst auf, wenn alle anderen Orte frei sind.",
    ortstall: "Euer Stall!", ortladen: "Die Sattlerei!", ortkarte: "Die Karte der Insel. Tippe auf einen Ort, dann läuft dein Einhorn hin.",
    titel1: "Der Zauberwald", titel2: "Das Heckenlabyrinth", titel3: "Die Klinik im Wald", titel4: "Das Frosttal", titel5: "Das Tal von Tag und Nacht", titel6: "Das Korallenriff",
    titel7: "Der Flug über die Wolken", titel8: "Der Vulkan", titel9: "Die Sturmklippen", titel10: "Das Schattenschloss", titel11: "Der Murrturm", titel12: "Der Reitplatz",
    rufkommt: "Das andere Einhorn ruft dich! Kommst du mit?",
    rufwartet: "Ich habe gerufen. Jetzt muss das andere Einhorn noch ja sagen.",
    rufnein: "Jetzt gerade nicht.",
    mond: "Bei Mondlicht! Mehr Murrlinge, weniger Herzen, und dafür mehr Hufeisen.",
    klingelt: "Das andere Einhorn klingelt! Lauf zu ihm.",
    heim: "Zurück auf die Insel?",
    allein: "Allein weiterspielen? Dann lenkst du beide Einhörner auf diesem Gerät.",
    weg: "Das andere Einhorn ist gerade nicht da. Tippe auf die zwei Einhörner, dann lenkst du beide.",
    wegort: "Das andere Einhorn ist gerade nicht da. Tippe auf das Haus, dann bist du zurück auf der Insel.",
    wegwieder: "Da ist das andere Einhorn wieder!",
    ohnewarten: "Das andere Einhorn ist noch nicht so weit. Wenn du nicht warten magst, tippe auf den Pfeil.",
    ohnenetz: "Gerade fehlt die Verbindung. Tippe auf die zwei Einhörner, dann lenkst du beide.",

    // --- Zwischendurch ---
    lob0: "Super gemacht!", lob1: "Toll, ihr zwei!", lob2: "Das war Teamarbeit!", lob3: "Wunderbar!", lob4: "Ihr seid ein tolles Team!",
    sterne1: "Geschafft! Ein Stern!", sterne2: "Sehr gut! Zwei Sterne!", sterne3: "Wunderbar! Drei Sterne!",
    neuort: "Und ein neuer Ort ist offen!",
    glanz1: "Schaut, eure Mähnen glitzern jetzt!", glanz2: "Eure Hörner leuchten jetzt golden!", glanz3: "Nun funkeln Sterne im Fell!", glanz4: "Ein Schein umgibt euch!", glanz5: "Ihr seid jetzt echte Regenbogen-Einhörner!",
    tauschen: "Ihr tauscht die Plätze!",
    folge: "Jetzt die Zauberfolge! Du siehst, was das andere Einhorn zaubern muss. Sag es ihm!",
    folgefalsch: "Puff! Falscher Zauber. Noch einmal von vorne.",
    tfolge: ["f", "Wo ein Fragezeichen steht, bist du dran. Frag das andere Einhorn, welche Magie es dort sieht."],

    // --- Funkel hilft in der freien Welt ---
    t_geh: ["f", "Lauf der leuchtenden Spur nach!"],
    t_licht: ["f", "Hier fehlt eine Brücke! Deine Lichtmagie baut eine aus Regenbogen."],
    t_pflanzen: ["f", "In der Felswand stecken Samen! Mit deiner Pflanzenmagie wachsen Ranken zum Klettern."],
    t_eis: ["f", "Da kommst du nicht hinüber. Deine Eismagie lässt es gefrieren!"],
    t_wasser: ["f", "Hier hilft deine Wassermagie! Sie löscht Flammen, und in der Luftblase könnt ihr tauchen."],
    t_feuer: ["f", "Dornen und Eis versperren den Weg. Deine Feuermagie räumt sie weg!"],
    t_sturm: ["f", "So dichter Nebel! Deine Sturmmagie bläst ihn fort."],
    t_schale: ["f", "Zünde die Feuerschale mit deiner Feuermagie an!"],
    t_kristall: ["f", "Der Sturmkristall ist leer. Lade ihn mit deiner Sturmmagie auf!"],
    t_dulicht: ["f", "Hier braucht es Lichtmagie. Die hat das andere Einhorn. Ruf es!"],
    t_dupflanzen: ["f", "Hier braucht es Pflanzenmagie. Die hat das andere Einhorn. Ruf es!"],
    t_dueis: ["f", "Hier braucht es Eismagie. Die hat das andere Einhorn. Ruf es!"],
    t_duwasser: ["f", "Hier braucht es Wassermagie. Die hat das andere Einhorn. Ruf es!"],
    t_dufeuer: ["f", "Hier braucht es Feuermagie. Die hat das andere Einhorn. Ruf es!"],
    t_dusturm: ["f", "Hier braucht es Sturmmagie. Die hat das andere Einhorn. Ruf es!"],
    t_runen: ["f", "Ein Kristalltor! Es will zwei Magien fast gleichzeitig. Stellt euch beide davor und zaubert: eins, zwei, drei!"],
    t_platte: ["f", "Stell dich auf die Bodenplatte, dann geht ein Tor auf."],
    t_halt: ["f", "Dieses Tor bleibt nur offen, solange jemand auf der Platte steht. Eines hält auf, das andere geht durch und hält es drüben auf!"],
    t_schluessel: ["f", "Das Tor hat ein Schloss. Irgendwo liegt der Schlüssel!"],
    t_kampf: ["f", "Zuerst müssen alle Murrlinge hier fröhlich werden. Zaubere, wenn sie nahe sind!"],
    t_gross: ["f", "Schau, welche Magie über ihm leuchtet! Genau die braucht er. Wechselt euch ab!"],
    t_warte: ["f", "Hier wartest du kurz, bis das andere Einhorn den Weg frei macht."],
    t_wecken: ["f", "Das andere Einhorn ist müde. Lauf zu ihm hin, dann wacht es auf!"],
    t_ziel: ["f", "Der Weg ist frei! Lauft beide zum leuchtenden Kreis."],
    t_fohlen: ["f", "Lauf zum Fohlen, dann folgt es dir. Bring es zum Licht und halte die Murrlinge fern!"],
    t_baum: ["f", "Beschützt den Wunschbaum! Die Murrlinge kommen von allen Seiten."],
    muede: "Oh, dein Einhorn ist müde. Das andere kann es wecken.",
    zieloffen: "Alles gefunden! Lauft jetzt beide zum leuchtenden Kreis.",
    welle: "Noch mehr Murrlinge! Passt auf den Baum auf.",
    geklaut: "He! Der freche Dieb hat Hufeisen stibitzt. Fangt ihn!",
    truhe: "Eine Schatztruhe!",

    // --- 1: Der Zauberwald ---
    w1v1: "Der Zauberwald ist voller Murrlinge! Sie schubsen und schmollen, und kein Vogel singt mehr.",
    w1v2: ["f", "Habt keine Angst! Ein Zauber genügt, dann werden sie wieder fröhlich. Und wo der Weg versperrt ist, hilft eine eurer Magien."],
    z_wald1: "Sammelt alle Laternen und lauft dann beide zum leuchtenden Kreis!",
    z_wald2: "Die kleinen Fohlen haben sich verlaufen. Bringt sie alle zum Licht!",
    z_wald3: "Der alte Wunschbaum! Die Murrlinge wollen seine Blüten. Beschützt ihn!",
    w1n1: "Hört ihr das? Die Vögel singen wieder! Und die Murrlinge kichern. Sie sind jetzt Flauschlinge.",
    w1n2: "Oben im Wunschbaum leuchtet es grün. Da ist der erste Stein: die Pflanzenmagie!",

    // --- 2: Das Heckenlabyrinth ---
    w2v1: "Das Fohlen Pünktchen wollte nur ein bisschen Verstecken spielen. Doch dann kamen die Murrlinge, und nun ist es irgendwo im Heckenlabyrinth.",
    w2v2: ["f", "In den Hecken gibt es Tore, die einander brauchen: Eines von euch hält auf, das andere geht durch. Passt gut aufeinander auf!"],
    z_lab1: "Findet alle Sternblumen im Heckengarten. Manche Wege sind versperrt!",
    z_lab2: "Da irgendwo sind Pünktchen und seine Freunde. Bringt alle vier Fohlen zum Licht!",
    z_lab3: "Es ist Nacht geworden. Bleibt nahe beieinander, sonst verliert ihr euch!",
    w2n1: "Pünktchen ist wieder zu Hause! Seine Mama wiehert vor Freude.",
    w2n2: "Ab jetzt besucht euch Pünktchen im Stall.",

    // --- 3: Die Klinik im Wald ---
    k2v1: "In der Klinik im Wald ist viel los. Die Murrlinge haben Juckpulver gestreut, und nun haben die Einhörner lauter seltsame Flecken!",
    k2v2: "Eines von euch ist beim kranken Einhorn und rührt im Kessel. Das andere liest im Zauberbuch. Darin steht, welche Zutat gegen welche Flecken hilft.",
    k2v3: ["f", "Erzählt euch ganz genau, was ihr seht! Welche Form haben die Flecken? Und welche Farbe?"],
    k2anfang: "Ein Einhorn sieht die Flecken, das andere hat das Zauberbuch.",
    k2arzt: "Du bist jetzt beim kranken Einhorn.",
    k2buch: "Du liest jetzt im Zauberbuch.",
    k2zwei: "Es sind zwei verschiedene Flecken!",
    k2drei: "Es sind drei verschiedene Flecken!",
    k2vier: "Oje, gleich vier verschiedene Flecken! Das schafft ihr.",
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
    k2n1: "Alle Einhörner sind wieder gesund! Zum Dank bekommt ihr einen Korb voller Hufeisen.",
    k2n2: ["g", "Ich habe auch geholfen. Ich habe die Betten gemacht!"],

    // --- 4: Das Frosttal ---
    w4v1: "Im Frosttal ist es so kalt, dass sogar die Murrlinge schlottern. Der ganze See ist spiegelglatt.",
    w4v2: ["f", "Auf dem Eis rutscht ihr! Und wenn es donnert, dann rennt. Dann kommt eine Lawine!"],
    z_frost1: "Sammelt alle Eissterne. Achtung, der See ist glatt!",
    z_frost2: "Die Lawine kommt! Lauft, so schnell ihr könnt, und macht einander den Weg frei!",
    z_frost3: "Da sitzt ein kleiner Yeti und zittert. Schaut, welche Magie er braucht!",
    w4n1: "Dem Yeti ist wieder warm. Vor lauter Freude baut er euch einen Schneemann.",
    w4n2: "Und in seiner Mütze steckt der blaue Stein: die Eismagie!",

    // --- 5: Das Tal von Tag und Nacht ---
    k3v1: "Sonne und Mond waren immer beste Freunde. Dann haben die Murrlinge sie getrennt. Nun ist es für das eine Einhorn Tag, und für das andere Nacht.",
    k3v2: ["f", "Ihr steht am selben Ort, aber ihr seht nicht dasselbe! Nur zusammen findet ihr den Weg."],
    k3s0: "Die Nacht sieht einen Stern über einem Platz leuchten. Genau dort muss der Tag einen Samen pflanzen. Aber manche Dinge gibt es zweimal!",
    k3s1: "Ihr tauscht Tag und Nacht! Dieser Garten ist noch grösser.",
    k3s4: "Ihr tauscht! Dieser Traumpfad ist länger. Holt alle drei Blumen, dann öffnet sich das Tor.",
    k3s5: "Fast geschafft! Gleich treffen sich Sonne und Mond.",
    k3zu: "Das Tor ist noch zu. Holt zuerst alle Blumen.",
    k3s2: "Das Sternentor! Es geht nur mit der richtigen Reihenfolge auf. Ein Einhorn sieht sie, das andere tippt. Sagt einander, was ihr seht!",
    k3s3: "Der Traumpfad! Lenkt zusammen ein Einhorn: Der Tag geht nach links und rechts, die Nacht hinauf und hinunter. Jede sieht andere Steine!",
    k3baum: "Ein Baum wächst! Jetzt kann die Nacht den Stern pflücken.",
    k3falsch: "Hihi, nur eine Karotte! Hier war es nicht.",
    k3reihe: "Huch, andere Reihenfolge! Noch einmal von vorne.",
    k3wechsel: "Richtig! Jetzt sieht das andere Einhorn die Reihenfolge.",
    k3stein: "Rums! Da liegt ein Stein.",
    k3blume: "Eine Traumblume!",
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
    k3n1: "Sonne und Mond stehen wieder zusammen am Himmel. Zum Dank schenken sie der Sattlerei Decken voller Sterne.",
    k3n2: ["g", "Beste Freunde sollte man nie trennen. Das weiss sogar ich."],

    // --- 6: Das Korallenriff ---
    w6v1: "Unter dem Korallenbogen geht es hinab ins Meer. Die Fische haben sich versteckt, denn die Murrlinge planschen überall herum.",
    w6v2: ["f", "Im tiefen Wasser braucht ihr eine Luftblase. Wer Wassermagie hat, nimmt das andere Einhorn mit. Bleibt nahe zusammen!"],
    z_meer1: "Sammelt alle Perlen im Riff. Und Vorsicht vor den Strudeln und Quallen!",
    z_meer2: "Hier unten ist es stockdunkel. Lichtmagie macht es heller!",
    z_meer3: "Der arme Krake hat sich in einem Netz verheddert. Helft ihm heraus!",
    w6n1: "Der Krake winkt mit allen acht Armen. So viele Freunde hatte er noch nie!",
    w6n2: "Aus der Tiefe holt er euch den nächsten Stein: die Wassermagie!",

    // --- 7: Der Flug über die Wolken ---
    k4v1: "Hoch über der Insel schweben die Wolkendörfer. Die Murrlinge haben dort alle Lichter ausgepustet.",
    k4v2: "In eurer goldenen Kutsche ist das Licht. Fliegt beide zusammen auf die Höhe eines Dorfes, dann gehen die Lichter an!",
    k4v3: ["f", "Und wenn eine Mauer aus Wolken kommt: Darauf steht ein Zeichen. Nur diese Magie macht den Weg frei!"],
    k4s0: "Halte den Finger dorthin, wo dein Einhorn fliegen soll. Und wenn eine Wolkenmauer kommt, zaubert die richtige Magie!",
    k4s1: "Jetzt fliegt ihr schneller, und es kommen mehr Gewitterwolken. Weicht ihnen aus!",
    k4s2: "Dichter Nebel! Jetzt siehst du nur, was für das andere Einhorn wichtig ist. Warnt einander!",
    k4mauer: "Bumm! Die Wolkenmauer war noch zu.",
    t4: ["f", "Halte den Finger dorthin, wo dein Einhorn fliegen soll. Kommt ein Dorf, fliegt ihr beide auf seine Höhe. Kommt eine Mauer, zaubert ihr."],
    t4nebel: ["f", "Du siehst die Wolken, die auf das andere Einhorn zufliegen, und welche Magie es braucht. Sag es ihm!"],
    k4dorf: "Ein Dorf leuchtet!",
    k4dorf2: "Noch ein Dorf leuchtet!",
    k4verpasst: "Fast! Fliegt beide auf die Höhe des Dorfes. Das nächste kommt gleich.",
    k4blitz: "Huch! Das hat gekitzelt.",
    k4n1: "Alle Dörfer leuchten wieder! Die Wolkenleute winken euch mit ihren Laternen zu.",
    k4n2: "Und in der Sattlerei gibt es ab jetzt noch schönere Flügel.",

    // --- 8: Der Vulkan ---
    w8v1: "Der Vulkan hat Schluckauf! Bei jedem Hicks spritzt Lava heraus. Aber halt, ein Vulkan hat doch keinen Schluckauf?",
    w8v2: ["f", "Passt auf die Lava auf! Eismagie macht sie hart. Und die Glutmurrlinge mögen kein Wasser."],
    z_feuer1: "Sammelt alle Feuerblumen, und lasst euch die Hufe nicht verbrennen!",
    z_feuer2: "Der Vulkan erwacht! Lauft vor der Lava davon!",
    z_feuer3: "Da ist ja der Schluckauf! Es ist Hicks, der kleine Drache. Helft ihm!",
    w8n1: "Der Schluckauf ist weg! Hicks macht vor Freude einen Purzelbaum in der Luft.",
    w8n2: "Und mit dem letzten Hicks spuckt er etwas Rotes aus: die Feuermagie!",

    // --- 9: Die Sturmklippen ---
    w9v1: "Auf den Sturmklippen weht ein furchtbarer Wind. Der grosse Sturmvogel ist ganz zerzaust und findet sein Nest nicht mehr.",
    w9v2: ["f", "Der Wind schubst euch herum! Hier müsst ihr manchmal getrennte Wege gehen und einander von Weitem helfen."],
    z_sturm1: "Sammelt alle Sturmfedern. Achtung, der Wind bläst euch von der Klippe!",
    z_sturm2: "Zwei Wege, ein Ziel! Jedes Einhorn geht seinen eigenen Weg und öffnet dem anderen die Tore.",
    z_sturm3: "Da ist der Sturmvogel! Zaubert, was er braucht, dann wird er wieder ruhig.",
    w9n1: "Der Sturmvogel sitzt wieder in seinem Nest, und darin schlüpfen drei Küken.",
    w9n2: "Zwischen den Federn blitzt es lila. Das ist die Sturmmagie!",

    // --- 10: Das Schattenschloss ---
    k5v1: ["g", "Kommt schnell! Die Murrlinge haben in meinem Schloss alles verriegelt. Ich finde nicht einmal mehr meine Zahnbürste!"],
    k5v2: "Rums! Die Tür fällt zu. Ihr seid in zwei verschiedenen Turmzimmern gelandet.",
    k5v3: ["f", "Keine Angst! Ihr könnt euch durch die Wand hören. Erzählt einander alles, was ihr seht!"],
    k5s1: "Eine verschlossene Truhe! Der Zauberspiegel trägt Sachen von einem Zimmer ins andere. Welcher Schlüssel passt?",
    k5s2: "Vor einem Fenster leuchten Sterne in vier Farben. Zählt sie! Im anderen Zimmer stellt ihr damit die Zahlenräder ein.",
    k5s4: "Oh nein, die Murrlinge haben Graumel wieder grau gemacht! Mischt ihm seine Farben: Jedes Einhorn gibt eine dazu.",
    k5s5: "Graumel wird schon bunter! Es fehlt nur noch ein grosser Zauber.",
    k5katze: "In der Truhe schläft eine Katze! Sie hat grossen Hunger. Schickt ihr, wovon sie träumt.",
    t5zaehlen: ["f", "Wie viele gelbe Sterne siehst du? Wie viele blaue? Rosa? Und grüne? Sag die Zahlen."],
    k5s0: "In einem Zimmer brennen bunte Laternen. Im anderen Zimmer sind bunte Hebel. Zieht sie in derselben Reihenfolge!",
    k5s3: "Das bunte Fenster ist zerbrochen. Nur ein Zimmer sieht, wie es früher war. Setzt die Teile wieder richtig ein!",
    k5tuer: "Klick! Die Tür ist offen.",
    k5hebel: "Huch, falsche Reihenfolge! Noch einmal von vorne.",
    k5passtnicht: "Dieser Schlüssel passt nicht.",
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
    t5raeder: ["f", "Frag nach den Sternen und stell jedes Rad auf die richtige Zahl. Dann drück auf die Tür."],
    t5fenster: ["f", "Beschreibe das Fenster. Was ist oben links? Was ist daneben? Welche Form, welche Farbe?"],
    t5teile: ["f", "Tippe zuerst auf ein Teil und dann auf den Platz im Fenster."],
    t5farben: ["f", "Welche zwei Farben braucht es? Sprecht ab, wer welche gibt."],
    k5n1: ["g", "Ich bin wieder bunt! Danke, ihr zwei. Und schaut, was ich hinter dem Thron gefunden habe."],
    k5n2: "Es ist der Schlüssel zum Murrturm! Und für eure Einhörner gibt es ab jetzt die Regenbogen-Mähne.",

    // --- 11: Der Murrturm ---
    w11v1: "Da steht er, der Murrturm. Oben brennt ein einziges Licht. Dort sitzt der Murrkönig auf dem letzten Stein.",
    w11v2: ["f", "Hier braucht ihr alles, was ihr könnt: alle sechs Magien. Und einander!"],
    z_turm1: "Im Turm ist es dunkel. Sammelt alle Kristalle und findet den Weg nach oben!",
    z_turm2: "Die Zwillingstreppe! Jedes Einhorn nimmt seine Seite. Helft einander Stufe für Stufe!",
    z_turm3: ["g", "Murr! Wer stört mich da? Niemand lädt mich je zum Spielen ein. Dann störe ich eben auch!"],
    w11n1: ["g", "Hihihi! Hört auf, das kitzelt! Hahaha! Ich habe ja schon hundert Jahre nicht mehr gelacht."],
    w11n2: "Der Murrkönig war gar nicht böse. Er war nur nie eingeladen. Also laden wir ihn ein, und alle seine Murrlinge dazu!",
    w11n3: "Alle sechs Magiesteine leuchten wieder. Ihr habt es geschafft, ihr zwei zusammen!",

    // --- 12: Der Reitplatz ---
    w12v1: "Willkommen auf dem Reitplatz! Hier springt ihr über Stangen und Gräben, jedes Einhorn auf seiner Bahn.",
    w12v2: ["f", "Tippe, dann springt dein Einhorn. Und wenn ein Zaubertor kommt, öffnet es das Einhorn mit der richtigen Magie, für euch beide!"],
    z_ritt0: "Tippe zum Springen!", z_ritt1: "Jetzt geht es schneller!", z_ritt2: "Der grosse Preis! Schafft ihr es ohne Fehler?",
    ritt3: "Die goldene Schleife!", ritt2: "Die silberne Schleife!", ritt1: "Die bronzene Schleife!",
    ritwarte: "Du bist im Ziel! Feuere das andere Einhorn an!",
    tritt: ["f", "Tippe kurz vor der Stange, dann springt dein Einhorn hinüber."],

    // --- Stall und Sattlerei ---
    stallbox: "Hier wohnt dein Einhorn. Du kannst es putzen, füttern, anziehen und den Stall schmücken.",
    putzen: "Reib mit dem Schwamm und der Bürste, bis dein Einhorn glänzt!",
    sauber: "Blitzblank! Dein Einhorn freut sich. Dafür hat es im nächsten Abenteuer ein Herz mehr.",
    schonsauber: "Dein Einhorn ist schon sauber.",
    futter: "Was mag dein Einhorn wohl fressen?",
    satt: "Mampf! Das war lecker. Dafür gibt es noch ein Herz mehr.",
    schonsatt: "Dein Einhorn ist satt. Nach dem nächsten Abenteuer hat es wieder Hunger.",
    anziehen: "Was soll dein Einhorn tragen?",
    schmuecken: "Schmücke deinen Stall! Zieh die Sachen dorthin, wo sie dir gefallen.",
    nichtsda: "Noch leer! In der Sattlerei findest du schöne Sachen.",
    laden: "Willkommen in der Sattlerei! Hier gibt es alles für dein Einhorn.",
    gekauft: "Eine schöne Wahl!",
    zuteuer: "Dafür brauchst du noch mehr Hufeisen.",
    nochzu: "Das gibt es erst später. Spielt weiter, dann geht das Schloss auf!",
    geschenk: "Ein Geschenk für euch: ein brauner Sattel! Schaut im Stall nach.",
    p_sattel: "Sättel", p_decke: "Decken", p_kopf: "Kopfschmuck", p_fluegel: "Flügel", p_band: "Bandagen", p_zaum: "Zaumzeug", p_fell: "Fellfarben", p_muster: "Fellmuster", p_schweif: "Schweifschmuck", p_spur: "Glitzerspuren", p_deko: "Für den Stall",
  };

  /*
   * Die Seiten der Geschichte. bild: der Hintergrund. wer: wer darauf steht –
   * [Figur, x, unten, breite, Pose/Wie, gespiegelt], alles in Prozent des
   * Bilds. "a" und "b" sind die beiden Einhörner der Kinder; "blatt:nr" ist
   * ein Ding aus einem Sammelbild.
   */
  const paar = (pose, x = 26, unten = 4, breit = 36) => [["a", x, unten, breit, pose], ["b", 100 - x, unten, breit, pose, true]];
  const GESCHICHTEN = {
    prolog: [
      { text: "prolog1", bild: "b-lichtung", wer: [["graumelbunt", 50, 20, 26], ["wald:7", 24, 6, 13], ["wald:7", 74, 5, 13]] },
      { text: "prolog2", bild: "b-wald", nacht: true, wer: [["koenig", 52, 8, 44], ["murrlinge:0", 18, 6, 18], ["murrlinge:3", 84, 6, 18], ["murrlinge:1", 32, 2, 14]] },
      { text: "prolog3", bild: "b-wald", nacht: true, wer: [["murrlinge:0", 18, 4, 20], ["murrlinge:9", 50, 4, 20], ["murrlinge:2", 82, 4, 20], ["magien:0", 12, 34, 12], ["magien:1", 27, 42, 12], ["magien:2", 42, 36, 12], ["magien:3", 57, 42, 12], ["magien:4", 72, 36, 12], ["magien:5", 87, 42, 12]] },
      { text: "prolog4", bild: "b-stall", wer: [...paar("steh", 26, 4, 38), ["funkel", 50, 40, 22]] },
    ],
    w1vor: [
      { text: "w1v1", bild: "b-wald", wer: [["murrlinge:0", 22, 6, 22], ["murrlinge:3", 50, 3, 22], ["murrlinge:0", 78, 7, 22]] },
      { text: "w1v2", bild: "b-wald", wer: [...paar("zauber", 24, 4, 34), ["murrlinge:0", 50, 5, 16], ["funkel", 50, 48, 14]] },
    ],
    w1nach: [
      { text: "w1n1", bild: "b-wald", wer: [["murrlinge:4", 22, 6, 20], ["murrlinge:7", 78, 6, 20], ["wunschbaum", 50, 6, 52]] },
      { text: "w1n2", bild: "b-wald", wer: [...paar("jubel", 24, 4, 34), ["magien:1", 50, 38, 26]] },
    ],
    w2vor: [
      { text: "w2v1", bild: "b-lichtung", wer: [["fohlen", 46, 8, 22], ["murrlinge:0", 80, 6, 18], ["murrlinge:3", 14, 6, 18]] },
      { text: "w2v2", bild: "b-lichtung", wer: [...paar("steh"), ["sachen:12", 50, 6, 18], ["funkel", 50, 48, 14]] },
    ],
    w2nach: [
      { text: "w2n1", bild: "b-stall", wer: [["mama", 32, 4, 40, "steh"], ["fohlen", 60, 5, 24, "", true]] },
      { text: "w2n2", bild: "b-box", wer: [...paar("jubel"), ["fohlen", 50, 5, 20]] },
    ],
    w3vor: [
      { text: "k2v1", bild: "b-klinik", wer: [["mama", 28, 22, 34, "krank"], ["murrlinge:0", 76, 6, 20]] },
      { text: "k2v2", bild: "b-klinik", wer: [["mama", 26, 23, 32, "krank"], ["schloss:0", 52, 5, 17], ["buch", 80, 12, 30]] },
      { text: "k2v3", bild: "b-klinik", wer: [...paar("steh"), ["funkel", 50, 48, 14]] },
    ],
    w3nach: [
      { text: "k2n1", bild: "b-klinik", wer: [...paar("jubel"), ["sachen:13", 50, 34, 20]] },
      { text: "k2n2", bild: "b-klinik", wer: [["graumelbunt", 62, 18, 28]] },
    ],
    w4vor: [
      { text: "w4v1", bild: "b-frost", wer: [["murrlinge:2", 24, 6, 20], ["murrlinge:2", 76, 5, 20], ["murrlinge:0", 50, 3, 18]] },
      { text: "w4v2", bild: "b-frost", wer: [...paar("trab1", 26, 4, 36), ["funkel", 50, 48, 14]] },
    ],
    w4nach: [
      { text: "w4n1", bild: "b-frost", wer: [["yetifroh", 34, 5, 40], ["land:3", 74, 5, 28]] },
      { text: "w4n2", bild: "b-frost", wer: [...paar("jubel", 22, 4, 34), ["yetifroh", 50, 4, 30], ["magien:2", 50, 50, 20]] },
    ],
    w5vor: [
      { text: "k3v1", bild: "tagnacht", wer: paar("steh", 25, 6, 32) },
      { text: "k3v2", bild: "tagnacht", wer: [...paar("steh", 22, 6, 30), ["funkel", 50, 44, 14]] },
    ],
    w5nach: [
      { text: "k3n1", bild: "tagnacht", wer: paar("jubel", 26, 6, 34) },
      { text: "k3n2", bild: "b-nacht", wer: [["graumelbunt", 62, 24, 24]] },
    ],
    w6vor: [
      { text: "w6v1", bild: "b-lagune", wer: [["murrlinge:10", 24, 14, 18], ["murrlinge:0", 74, 6, 20], ["land:5", 50, 3, 22]] },
      { text: "w6v2", bild: "b-lagune", wer: [...paar("steh"), ["magien:3", 50, 20, 18], ["funkel", 50, 48, 14]] },
    ],
    w6nach: [
      { text: "w6n1", bild: "b-lagune", wer: [["krakefroh", 50, 6, 46]] },
      { text: "w6n2", bild: "b-lagune", wer: [...paar("jubel", 22, 4, 34), ["krakefroh", 50, 4, 30], ["magien:3", 50, 48, 20]] },
    ],
    w7vor: [
      { text: "k4v1", bild: "b-himmel", wer: [["luft:3", 26, 40, 26, "dunkel"], ["luft:3", 72, 28, 30, "dunkel"], ["murrlinge:8", 50, 12, 18]] },
      { text: "k4v2", bild: "b-himmel", wer: [["luft:0", 24, 20, 32], ["a", 58, 40, 28, "flug"], ["b", 72, 12, 28, "flug"]] },
      { text: "k4v3", bild: "b-himmel", wer: [["luft:2", 72, 48, 24], ["luft:2", 70, 26, 24], ["luft:2", 73, 4, 24], ["magien:4", 71, 30, 14], ["a", 26, 30, 32, "flug"], ["funkel", 48, 50, 13]] },
    ],
    w7nach: [
      { text: "k4n1", bild: "b-himmel", wer: [...paar("flug", 26, 26, 34), ["luft:4", 50, 4, 24]] },
      { text: "k4n2", bild: "b-himmel", wer: [["kopf:8", 22, 30, 22], ["kopf:9", 41, 34, 22], ["kopf:10", 60, 30, 22], ["kopf:11", 79, 34, 22]] },
    ],
    w8vor: [
      { text: "w8v1", bild: "b-vulkan", wer: [["murrlinge:1", 22, 6, 20], ["murrlinge:1", 78, 6, 20], ["murrlinge:0", 50, 3, 18]] },
      { text: "w8v2", bild: "b-vulkan", wer: [...paar("steh"), ["murrlinge:1", 50, 5, 16], ["funkel", 50, 48, 14]] },
    ],
    w8nach: [
      { text: "w8n1", bild: "b-vulkan", wer: [["drachefroh", 50, 8, 46]] },
      { text: "w8n2", bild: "b-vulkan", wer: [...paar("jubel", 22, 4, 34), ["drachefroh", 50, 4, 30], ["magien:4", 50, 48, 20]] },
    ],
    w9vor: [
      { text: "w9v1", bild: "b-sturm", wer: [["vogel", 50, 16, 44]] },
      { text: "w9v2", bild: "b-sturm", wer: [...paar("steh"), ["murrlinge:8", 50, 14, 18], ["funkel", 50, 50, 13]] },
    ],
    w9nach: [
      { text: "w9n1", bild: "b-sturm", wer: [["vogelfroh", 40, 10, 42], ["klein:7", 78, 5, 26]] },
      { text: "w9n2", bild: "b-sturm", wer: [...paar("jubel", 22, 4, 34), ["vogelfroh", 50, 6, 30], ["magien:5", 50, 50, 20]] },
    ],
    w10vor: [
      { text: "k5v1", bild: "b-saal", wer: [["graumelbunt", 50, 18, 34]] },
      { text: "k5v2", bild: "tuerme", wer: paar("steh", 25, 5, 32) },
      { text: "k5v3", bild: "tuerme", wer: [...paar("steh", 23, 5, 30), ["funkel", 50, 44, 14]] },
    ],
    w10nach: [
      { text: "k5n1", bild: "b-saal", wer: [["graumelbunt", 50, 22, 34], ...paar("steh", 18, 3, 32)] },
      { text: "k5n2", bild: "b-saal", wer: [["schloss:3", 50, 24, 30], ...paar("jubel", 18, 3, 32)] },
    ],
    w11vor: [
      { text: "w11v1", bild: "b-turm1", nacht: true, wer: [["koenig", 50, 8, 42], ["magien:0", 50, 56, 14]] },
      { text: "w11v2", bild: "b-turm0", wer: [...paar("zauber"), ["funkel", 50, 46, 15]] },
    ],
    w11nach: [
      { text: "w11n1", bild: "b-thron", wer: [["koenigfroh", 50, 5, 50]] },
      { text: "w11n2", bild: "b-thron", wer: [["koenigfroh", 50, 6, 38], ["murrlinge:4", 14, 5, 17], ["murrlinge:5", 28, 3, 15], ["murrlinge:6", 72, 3, 15], ["murrlinge:7", 86, 5, 17]] },
      { text: "w11n3", bild: "b-lichtung", wer: [...paar("jubel", 22, 3, 36), ["koenigfroh", 50, 6, 26], ["magien:0", 14, 58, 12], ["magien:1", 28, 64, 12], ["magien:2", 43, 60, 12], ["magien:3", 57, 60, 12], ["magien:4", 72, 64, 12], ["magien:5", 86, 58, 12]] },
    ],
    w12vor: [
      { text: "w12v1", bild: "b-reitplatz", wer: [["a", 30, 5, 34, "sprung"], ["reiten:0", 34, 2, 18], ["b", 74, 4, 34, "steh", true]] },
      { text: "w12v2", bild: "b-reitplatz", wer: [["a", 30, 14, 36, "sprung"], ["reiten:1", 32, 3, 22], ["funkel", 72, 40, 18]] },
    ],
  };

  const satz = (id) => (Array.isArray(TEXTE[id]) ? TEXTE[id][1] : TEXTE[id] || "");
  const wer = (id) => (Array.isArray(TEXTE[id]) ? TEXTE[id][0] : "e");
  window.EinhornTexte = { TEXTE, GESCHICHTEN, satz, wer };
})();
