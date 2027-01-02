/*
 * mini-games.js – Die Spiele allein, für alle, ohne Konto.
 * ---------------------------------------------------------------------------
 * Ein einzelnes Spiel, ein Link, eine Bestenliste, auf der alle stehen:
 *
 *     https://games.alae.app/turmbau
 *
 * Gedacht ist das zum Weitergeben. Man schickt den Link einem Freund, einem
 * Grosi, einer Klasse, und wer ihn öffnet, spielt sofort: kein Konto, keine
 * Anmeldung, keine Schranke. Nur das Spiel und die Frage, wer die höchste
 * Zahl schafft.
 *
 * Die Spiele stammen aus Gripszug (kids.alae.app) – dort sind sie ein Teil
 * von etwas Grösserem: Ein Kind spielt, sein Wagen wächst, die Reise geht
 * weiter. Hier ist das Gegenteil davon. Welche Spiele es überhaupt
 * gibt, sagt die Tabelle SPIELE weiter unten. Und welche davon offen sind,
 * sagt der Adminbereich: Er schreibt die Liste nach config/miniGames, und die
 * Startseite zeigt genau die. Steht dort nichts, gelten alle.
 *
 * Drei Dinge macht diese Datei:
 *
 *   1. Auf einer Spielseite baut sie den Weg zurück oben links und den Block
 *      unter dem Ergebnis: Namensfeld, eigener Platz, Bestenliste.
 *   2. Die Startseite, die arcade: ein Spiel als Film, darunter alle in
 *      einer Zeile, dazu die Rangliste jedes Spiels und die Auswertung über
 *      alle Namen – wer den besten Durchschnittsrang hat, wer wie oft
 *      gespielt hat, wer wie viele Spiele oben steht.
 *   3. Den Hintergrund: Jede Spielseite bekommt eine andere Landschaft, der
 *      Reihe nach.
 *
 * Der Name gehört dem Gerät, nicht einem Konto: Er steht im localStorage und
 * wird beim nächsten Spiel wieder vorgeschlagen. Dazu eine Kennung (mini_…),
 * die das Gerät sich selbst gibt – sie sorgt dafür, dass ein Spieler je Spiel
 * eine Zeile hat und nicht zehn. Gespeichert wird beides in miniScores
 * (cloud.js), lesbar für alle.
 */
(() => {
  "use strict";

  // ---------------------------------------------------------------------------
  // Welche Spiele Mini-Games sein können
  // ---------------------------------------------------------------------------
  // Ein Mini-Game braucht genau eine Zahl, die grösser besser ist – sonst
  // gäbe es nichts zu vergleichen, und "eine Bestenliste" wäre ein
  // Versprechen ohne Inhalt. Das sind die Spiele mit Punkten (highscore.js,
  // art: "punkte") und gemeinsamer Bühne (game-shell.js): eine Runde, ein
  // Ergebnis, fertig.
  //
  // Spiele mit Sternen je Level (Memory, Weichen-Wirrwarr, Fässer) und Rätsel
  // aus einem Levelkatalog (Arukone, Kakuro) passen nicht hierher: Bei ihnen
  // hätten am Ende alle drei Sterne, und die Liste sagte nichts mehr.
  //
  //   id      der Name in der Bestenliste (miniScores.game). Er ist derselbe
  //           wie in der App – wer dort ein Mini-Game gespielt hat, steht
  //           hier in derselben Liste.
  //   seite   die Datei und zugleich das letzte Stück der Adresse, die man
  //           weitergibt: games.alae.app/turmbau.
  //   page    was am body steht. Daran erkennt das Spiel seine eigene Seite
  //           (turmbau.js: dataset.page !== "tower" → nichts tun).
  //
  // scripts/seiten-bauen.mjs baut aus dieser Tabelle die Seiten, das Manifest
  // und den Service Worker; scripts/pruefen.mjs hält beides zusammen.
  const SPIELE = [
    { id: "tileMemory", seite: "kacheln", page: "tiles" },
    { id: "fishPond", seite: "fischteich", page: "pond" },
    { id: "leafFlow", seite: "blaetter", page: "leaves" },
    { id: "towerStack", seite: "turmbau", page: "tower" },
    { id: "bridgeBuilder", seite: "bruecke", page: "bridge" },
    { id: "dartWheel", seite: "drehscheibe", page: "wheel" },
    { id: "vineSwing", seite: "liane", page: "vine" },
    { id: "tunnelFlight", seite: "tunnelflug", page: "tunnel" },
    { id: "driftRace", seite: "drift", page: "drift" },
    { id: "planetHop", seite: "planeten", page: "planets" },
    { id: "moonLander", seite: "mondlandung", page: "moon" },
    { id: "gravityRun", seite: "schwerkraft", page: "gravity" },
    { id: "hillGlide", seite: "huegel", page: "hills" },
    { id: "balloonRide", seite: "ballon", page: "balloon" },
    { id: "skiSlalom", seite: "slalom", page: "slalom" },
    { id: "frogHop", seite: "frosch", page: "frog" },
    { id: "craneHarbor", seite: "kranhafen", page: "harbor" },
    { id: "ropeWalk", seite: "seiltaenzer", page: "rope" },
    { id: "wireLoop", seite: "draht", page: "wire" },
    { id: "twinLanes", seite: "spuren", page: "lanes" },
    { id: "keepyUppy", seite: "ball", page: "keepy" },
    { id: "juggler", seite: "jongleur", page: "juggle" },
    { id: "highDive", seite: "turmspringen", page: "highdive" },
    { id: "skyDive", seite: "fallschirm", page: "skydive" },
    { id: "lumberCut", seite: "holzfaeller", page: "lumber" },
    { id: "batEcho", seite: "fledermaus", page: "bat" },
    { id: "timeNinja", seite: "ninja", page: "ninja" },
    { id: "freeDive", seite: "freitaucher", page: "freedive" },
    { id: "flockFlight", seite: "schwarm", page: "flock" },
    { id: "waveRide", seite: "welle", page: "wave" },
    { id: "stoneSkip", seite: "steinhuepfer", page: "skip" },
    { id: "iceRun", seite: "eiskanal", page: "icerun" },
    { id: "cliffFlight", seite: "felsflug", page: "cliff" },
    { id: "numberLine", seite: "zahlengleis", page: "numberline" },
    { id: "boilerRoom", seite: "heizer", page: "boiler" },
    { id: "hammerThrow", seite: "hammerwurf", page: "hammer" },
    { id: "duckCrossing", seite: "entenfamilie", page: "ducks" },
    { id: "mineCart", seite: "grubenlore", page: "minecart" },
    { id: "twinRotor", seite: "rotoren", page: "rotors" },
    { id: "eyeMeasure", seite: "augenmass", page: "eye" },
    { id: "fireRope", seite: "feuerseil", page: "firerope" },
    { id: "flagCommand", seite: "flaggen", page: "flags" },
    { id: "timeSense", seite: "zeitgefuehl", page: "timesense" },
    { id: "speedClimb", seite: "kletterwand", page: "climb" },
    { id: "freeHand", seite: "freihand", page: "sketch" },
    { id: "mindsEye", seite: "kopfkino", page: "mindseye" },
    { id: "iceStock", seite: "eisstock", page: "icestock" },
    { id: "ridgeRun", seite: "gratwanderung", page: "ridge" },
    { id: "chimneySweep", seite: "kaminfeger", page: "chimney" },
    { id: "roofRun", seite: "dachlaeufer", page: "roofrun" },
    { id: "stampMill", seite: "stampfwerk", page: "stampmill" },
    { id: "beeFlight", seite: "bienenflug", page: "beeflight" },
    { id: "marsRover", seite: "marsrover", page: "marsrover" },
    { id: "mirrorLake", seite: "spiegelsee", page: "spiegelsee" },
    { id: "soapBubble", seite: "seifenblase", page: "seifenblase" },
    { id: "pondSkater", seite: "wasserlaeufer", page: "wasserlaeufer" },
    { id: "poleSwitch", seite: "polwechsel", page: "polwechsel" },
    { id: "liftBoy", seite: "liftboy", page: "liftboy" },
    { id: "bellTower", seite: "glockenturm", page: "glockenturm" },
    { id: "pufferFish", seite: "kugelfisch", page: "kugelfisch" },
    { id: "snowBall", seite: "schneeball", page: "schneeball" },
    { id: "hedgeRun", seite: "heckenlaeufer", page: "heckenlaeufer" },
    { id: "flipperTower", seite: "flipperturm", page: "flipperturm" },
    { id: "signalBox", seite: "brio-bahn", page: "brio-bahn" },
    { id: "spinWorld", seite: "drehwelt", page: "drehwelt" },
    { id: "ropeBridge", seite: "haengebruecke", page: "haengebruecke" },
    { id: "clockRewind", seite: "zeitdreher", page: "zeitdreher" },
    { id: "thinIce", seite: "duenneseis", page: "duenneseis" },
    { id: "sheepDog", seite: "huetehund", page: "huetehund" },
    { id: "chalkTrack", seite: "kreidebahn", page: "kreidebahn" },
    { id: "fireworks", seite: "feuerwerker", page: "feuerwerker" },
    { id: "lightningRod", seite: "blitzfaenger", page: "blitzfaenger" },
    { id: "avalancheBeacon", seite: "lawinenpieps", page: "lawinenpieps" },
    { id: "dominoRun", seite: "dominobahn", page: "dominobahn" },
    { id: "summerSnowman", seite: "schneemann", page: "schneemann" },
    { id: "stormEye", seite: "sturmauge", page: "sturmauge" },
    { id: "dulcimer", seite: "hackbrett", page: "hackbrett" },
    { id: "ropeTeam", seite: "abseilen", page: "abseilen" },
    { id: "fleaCircus", seite: "flohzirkus", page: "flohzirkus" },
    { id: "mopedFlip", seite: "toeffli", page: "toeffli" },
    { id: "lighthouse", seite: "leuchtturm", page: "leuchtturm" },
    { id: "doppelganger", seite: "doppelgaenger", page: "doppelgaenger" },
    { id: "mirrorCabinet", seite: "spiegelkabinett", page: "spiegelkabinett" },
    { id: "iceAxe", seite: "pickel", page: "pickel" },
    { id: "glowWorm", seite: "gluehwurm", page: "gluehwurm" },
    { id: "safeCrack", seite: "tresor", page: "tresor" },
    { id: "airTraffic", seite: "fluglotse", page: "fluglotse" },
    { id: "iceDrill", seite: "eisbohrer", page: "eisbohrer" },
    { id: "fuseSpark", seite: "zuendschnur", page: "zuendschnur" },
    { id: "icePalace", seite: "eispalast", page: "eispalast" },
    { id: "shadowPlay", seite: "schattentheater", page: "schattentheater" },
    { id: "lampLighter", seite: "laternenanzuender", page: "laternenanzuender" },
    { id: "pianoHoist", seite: "klavierzuegler", page: "klavierzuegler" },
    { id: "bellRinger", seite: "trychler", page: "trychler" },
    { id: "appleShot", seite: "apfelschuss", page: "apfelschuss" },
    { id: "musketeer", seite: "musketier", page: "musketier" },
    { id: "mothFlame", seite: "motte", page: "motte" },
    { id: "kaleidoscope", seite: "kaleidoskop", page: "kaleidoskop" },
    { id: "channelZap", seite: "zapping", page: "zapping" },
    { id: "knightRun", seite: "roesselsprung", page: "roesselsprung" },
    { id: "seasonRun", seite: "jahreszeiten", page: "jahreszeiten" },
    { id: "foxHunt", seite: "fuchs", page: "fuchs" },
    { id: "kiteFight", seite: "drachenkampf", page: "drachenkampf" },
    { id: "potteryWheel", seite: "toepferscheibe", page: "toepferscheibe" },
    { id: "boxingBooth", seite: "boxbude", page: "boxbude" },
    { id: "champagneTray", seite: "champagner", page: "champagner" },
    { id: "wreckingBall", seite: "abbruch", page: "abbruch" },
    { id: "flagThrow", seite: "fahnenschwinger", page: "fahnenschwinger" },
    { id: "swissWrestling", seite: "hosenlupf", page: "hosenlupf" },
    { id: "primaDonna", seite: "primadonna", page: "primadonna" },
    { id: "whipCrack", seite: "geisselchloepfer", page: "geisselchloepfer" },
    { id: "castleSiege", seite: "burgbelagerung", page: "burgbelagerung" },
    { id: "marbleMaze", seite: "kugellabyrinth", page: "kugellabyrinth" },
    { id: "falconDive", seite: "wanderfalke", page: "wanderfalke" },
    { id: "sparklers", seite: "wunderkerzen", page: "wunderkerzen" },
    { id: "noBrakes", seite: "ohne-bremsen", page: "ohne-bremsen" },
    { id: "kebabStand", seite: "doener", page: "doener" },
    { id: "goliath", seite: "goliath", page: "goliath" },
    { id: "worldRift", seite: "riss", page: "riss" },
    { id: "blackHole", seite: "schwarzes-loch", page: "schwarzes-loch" },
    { id: "revolvingDoor", seite: "drehtuer", page: "drehtuer" },
    { id: "sleepWalker", seite: "schlafwandler", page: "schlafwandler" },
    { id: "pitStop", seite: "boxenstopp", page: "boxenstopp" },
    { id: "rocketFlight", seite: "tunnelflug-2", page: "tunnelflug-2" },
    { id: "recoil", seite: "rueckstoss", page: "rueckstoss" },
    { id: "lavaEscape", seite: "lavaflucht", page: "lavaflucht" },
    { id: "wallPose", seite: "loch-in-der-wand", page: "loch-in-der-wand" },
    { id: "dontBlink", seite: "nicht-blinzeln", page: "nicht-blinzeln" },
    { id: "cowFight", seite: "ringkuh", page: "ringkuh" },
    { id: "cantonClaim", seite: "kantoenligeist", page: "kantoenligeist" },
    { id: "lassoLoop", seite: "lasso", page: "lasso" },
    { id: "planetSoup", seite: "planetensuppe", page: "planetensuppe" },
    { id: "sinkhole", seite: "loch", page: "loch" },
    { id: "tableRun", seite: "rundlauf", page: "rundlauf" },
    { id: "laserCat", seite: "laserpunkt", page: "laserpunkt" },
    { id: "roundabout", seite: "kreisel", page: "kreisel" },
    { id: "snowFight", seite: "schneeballschlacht", page: "schneeballschlacht" },
    { id: "groupPhoto", seite: "gruppenfoto", page: "gruppenfoto" },
    { id: "floodDam", seite: "hochwasser", page: "hochwasser" },
    { id: "carTrunk", seite: "kofferraum", page: "kofferraum" },
    { id: "liftRush", seite: "stosszeit", page: "stosszeit" },
  ];

  // Seit wann es jedes Spiel hier gibt – für «Neu» im Regal der Startseite
  // (arcadeBuehne, regal). Ein neues Spiel bekommt hier seinen Tag, sonst ist
  // es nie neu; scripts/pruefen.mjs besteht darauf. Die Tage stammen aus der
  // Geschichte des Repositorys: der Merge, mit dem die Datei des Spiels
  // (zuletzt) dazukam.
  const SEIT = {
    tileMemory: "2026-09-20", fishPond: "2026-09-20", leafFlow: "2026-09-20", towerStack: "2026-09-20",
    numberLine: "2026-09-20", boilerRoom: "2026-09-21",
    bridgeBuilder: "2026-10-12", dartWheel: "2026-10-12", vineSwing: "2026-10-12", tunnelFlight: "2026-10-12",
    driftRace: "2026-10-13", planetHop: "2026-10-13", moonLander: "2026-10-13", gravityRun: "2026-10-13", hillGlide: "2026-10-13",
    balloonRide: "2026-10-24", skiSlalom: "2026-10-24", frogHop: "2026-10-24", craneHarbor: "2026-10-24", ropeWalk: "2026-10-24",
    wireLoop: "2026-10-25", twinLanes: "2026-10-25", keepyUppy: "2026-10-25",
    juggler: "2026-10-26", skyDive: "2026-10-26", lumberCut: "2026-10-26", batEcho: "2026-10-26", timeNinja: "2026-10-26",
    highDive: "2026-10-28", freeDive: "2026-10-28",
    flockFlight: "2026-11-10", waveRide: "2026-11-10", stoneSkip: "2026-11-10", iceRun: "2026-11-10", cliffFlight: "2026-11-10",
    hammerThrow: "2026-11-12", duckCrossing: "2026-11-12",
    mineCart: "2026-11-18", twinRotor: "2026-11-18", eyeMeasure: "2026-11-18", fireRope: "2026-11-18", flagCommand: "2026-11-18",
    timeSense: "2026-11-18",
    speedClimb: "2026-11-19", freeHand: "2026-11-19", mindsEye: "2026-11-19", iceStock: "2026-11-19",
    ridgeRun: "2026-11-26", chimneySweep: "2026-11-26", roofRun: "2026-11-26", stampMill: "2026-11-26",
    beeFlight: "2026-11-26", marsRover: "2026-11-26", mirrorLake: "2026-11-26",
    soapBubble: "2026-11-26", pondSkater: "2026-11-26", poleSwitch: "2026-11-26",
    liftBoy: "2026-11-30", bellTower: "2026-11-30", pufferFish: "2026-11-30", snowBall: "2026-11-30",
    hedgeRun: "2026-12-10", flipperTower: "2026-12-10", signalBox: "2026-12-10", spinWorld: "2026-12-10", ropeBridge: "2026-12-10", clockRewind: "2026-12-10", thinIce: "2026-12-10", sheepDog: "2026-12-10", chalkTrack: "2026-12-10", fireworks: "2026-12-11",
    lightningRod: "2026-12-11",
    avalancheBeacon: "2026-12-11",
    dominoRun: "2026-12-11",
    summerSnowman: "2026-12-11",
    stormEye: "2026-12-16",
    dulcimer: "2026-12-16",
    ropeTeam: "2026-12-16",
    fleaCircus: "2026-12-16",
    mopedFlip: "2026-12-16",
    lighthouse: "2026-12-16",
    doppelganger: "2026-12-16",
    mirrorCabinet: "2026-12-16",
    iceAxe: "2026-12-16",
    glowWorm: "2026-12-16",
    safeCrack: "2026-12-16",
    airTraffic: "2026-12-16",
    iceDrill: "2026-12-16",
    fuseSpark: "2026-12-17",
    icePalace: "2026-12-17",
    shadowPlay: "2026-12-17",
    lampLighter: "2026-12-17",
    pianoHoist: "2026-12-22",
    bellRinger: "2026-12-22",
    appleShot: "2026-12-22",
    musketeer: "2026-12-22",
    mothFlame: "2026-12-22",
    kaleidoscope: "2026-12-22",
    channelZap: "2026-12-22",
    knightRun: "2026-12-22",
    seasonRun: "2026-12-22",
    foxHunt: "2026-12-22",
    kiteFight: "2026-12-22",
    potteryWheel: "2026-12-22",
    boxingBooth: "2026-12-22",
    champagneTray: "2026-12-22",
    wreckingBall: "2026-12-22",
    flagThrow: "2026-12-22",
    swissWrestling: "2026-12-22",
    primaDonna: "2026-12-22",
    whipCrack: "2026-12-22",
    castleSiege: "2026-12-22",
    marbleMaze: "2026-12-22",
    falconDive: "2026-12-22",
    sparklers: "2026-12-23",
    noBrakes: "2026-12-24",
    kebabStand: "2026-12-24",
    goliath: "2026-12-29",
    worldRift: "2026-12-29",
    blackHole: "2026-12-29",
    revolvingDoor: "2026-12-30",
    sleepWalker: "2026-12-30",
    pitStop: "2026-12-30",
    rocketFlight: "2026-12-30",
    recoil: "2026-12-31",
    lavaEscape: "2026-12-31",
    wallPose: "2026-12-31",
    dontBlink: "2026-12-31",
    cowFight: "2026-12-31",
    cantonClaim: "2026-12-31",
    lassoLoop: "2026-12-31",
    planetSoup: "2026-12-31",
    sinkhole: "2026-12-31",
    tableRun: "2027-01-01",
    laserCat: "2027-01-01",
    roundabout: "2027-01-01",
    snowFight: "2027-01-01",
    groupPhoto: "2027-01-01",
    floodDam: "2027-01-01",
    carTrunk: "2027-01-01",
    liftRush: "2027-01-01",
  };

  // Die Tiers: wie der Admin die Spiele einteilt – im Adminbereich und beim
  // Anlegen eines Turniers stehen sie danach gruppiert (admin.js). Was hier
  // steht, ist die Vorgabe; der Admin teilt im Adminbereich selbst ein, und
  // das steht dann in config/miniGames (cloud.js, tiers). Ein Spiel, das in
  // keiner der beiden Listen steht, ist Tier 3. Neue Spiele
  // beginnen mit 9: ohne Tier, Stand «Neu» (STAND_DER_ZAHL).
  const TIERS_VORGABE = {
    towerStack: 1, bridgeBuilder: 1, vineSwing: 1, tunnelFlight: 1, driftRace: 1, hillGlide: 1,
    leafFlow: 2, dartWheel: 2, planetHop: 2, boilerRoom: 2,
    // Gebaut nach dem Muster von Tier 1.
    balloonRide: 1, skiSlalom: 1, frogHop: 1, craneHarbor: 1, ropeWalk: 1,
    // Die drei mit eigener Eingabe: Ziehen, zwei Finger, Tippen auf den Ball.
    wireLoop: 1, twinLanes: 1, keepyUppy: 1,
    // Die mit neuen Mechaniken: zwei Hände, Turm, Fallschirm, Schnitt, Echo,
    // Zeitlupe und ein Atemzug.
    juggler: 1, highDive: 1, skyDive: 1, lumberCut: 1, batEcho: 1, timeNinja: 1, freeDive: 1,
    // Das erste in 3D: ein Schwarm, zwei Richtungen.
    flockFlight: 1,
    // Die Welle: ein Finger, eine Wand aus Wasser.
    waveRide: 1,
    // Ein Stein, ein Tipp: genau im Moment des Aufsetzens.
    stoneSkip: 1,
    // Eine Bobfahrt bei Nacht, aus dem Schlitten gesehen.
    iceRun: 1,
    // Im Wingsuit durch die Schlucht: nah am Fels zählt.
    cliffFlight: 1,
    // Gebaut nach dem Muster von Tier 1: ein Tipp, eine Regel.
    hammerThrow: 1, duckCrossing: 1,
    // Die Lore im Bergwerk: eine Bremse, sonst nichts.
    mineCart: 1,
    // Die Drohne bei Nacht: zwei Daumen, zwei Rotoren.
    twinRotor: 1,
    // Zehn Blätter, kein Lineal: schätzen auf den halben Millimeter.
    eyeMeasure: 1,
    // Das brennende Seil: tippen heisst hüpfen, halten springt höher.
    fireRope: 1,
    // Zwei Daumen, zwei Flaggen: zeigen, was der Kapitän zeigt.
    flagCommand: 1,
    // Zehn Aufgaben, keine Uhr: schätzen auf die Hundertstelsekunde.
    timeSense: 1,
    // Speedklettern: jeden Griff antippen, genau in die Mitte.
    speedClimb: 1,
    // Freihand zeichnen: zehn Formen in einem Zug, am Ideal gemessen.
    freeHand: 1,
    // Vorstellungsvermögen: falten, Netze, Würfel – der Film läuft im Kopf.
    mindsEye: 1,
    // Eisstock: ein Schub je Bahn, auf den Zentimeter gemessen.
    iceStock: 1,
    // Gratwanderung: ein Tipp wechselt die Richtung, die Kehre ist der Moment.
    ridgeRun: 1,
    // Kaminfeger: ein Tipp springt an die Wand gegenüber, der Moment entscheidet, wo er landet.
    chimneySweep: 1,
    // Dachläufer: halten springt, länger halten springt weiter – dosieren in voller Fahrt.
    roofRun: 1,
    // Stampfwerk: halten heisst laufen, loslassen stehen – unter den Hämmern durch, wenn sie hochgehen.
    stampMill: 1,
    // Bienenflug: ein Tipp kehrt die Biene um – Pollen holen, den Wespen ausweichen.
    beeFlight: 1,
    // Marsrover: ein Tipp funkt «Springen», der Befehl kommt verzögert an – vorausdenken.
    marsRover: 1,
    // Spiegelsee: ein Tipp lässt Läuferin und Spiegelbild springen – zwei Welten zugleich lesen.
    mirrorLake: 1,
    // Seifenblase: ein Tipp bläst die Blase vom Finger weg – der Ort des Tipps steuert.
    soapBubble: 1,
    // Wasserläufer: zurückziehen und loslassen wie eine Schleuder – Richtung und Stärke steuern, die Blätter sinken schnell.
    pondSkater: 1,
    // Polwechsel: ein Tipp polt die fallende Kugel um – die Farben der Magnete voraus lesen.
    poleSwitch: 1,
    // Liftboy: ein Tipp steigt in die Kabine nebenan – nur, wenn drüben eine freie bündig ist.
    liftBoy: 1,
    // Glockenturm: ein Tipp lässt los – zum nächsten Seil, dessen Griff mit der Glocke steigt und fällt.
    bellTower: 1,
    // Kugelfisch: halten bläst ihn auf (er steigt, schreckt Räuber ab), loslassen macht ihn schlank (er sinkt).
    pufferFish: 1,
    // Schneeball: links und rechts lenken, Schneehaufen machen ihn grösser – Schanzen, Eis, Sonne und Torbögen.
    snowBall: 1,
    // Heckenläufer: wischen biegt ab, springt und rutscht – von hinten gesehen durchs Heckenlabyrinth.
    hedgeRun: 1,
    // Flipperturm: links und rechts die Flipper, Halten fängt – durch die Klappe in die nächste Etage, der Boden rückt nach.
    flipperTower: 1,
    // Brio-Bahn: ein Tipp auf eine Weiche stellt sie um – jeder Zug in den Bahnhof seiner Farbe, und das Netz wächst.
    signalBox: 1,
    // Drehwelt: links und rechts drehen die Kammer, die Murmel fällt immer nach unten – Stacheln, und der Zähler gibt bis zu 10 Punkte je Kammer, bevor der Sand sie füllt.
    spinWorld: 1,
    // Hängebrücke: links ein Schritt, rechts ein Sprung übers nächste Brett – Löcher, morsche Bretter, und hinten reisst sie.
    ropeBridge: 1,
    // Zeitdreher: Halten dreht im Uhrwerk die Zeit zurück, die Aufziehfigur läuft weiter – Pendel, Gatter, Steg und Torrad.
    clockRewind: 1,
    // Dünnes Eis: links und rechts halten lenkt, Laternen geben Schwung – hinter der Läuferin bricht das Eis.
    thinIce: 1,
    // Hütehund: der Finger führt den Hund, die Schafe weichen aus – möglichst viele Schafe durch Gatter um Gatter, vorbei an Kante, Bach, Wölfen und Adler; Schluss ist, wenn keines mehr da ist.
    sheepDog: 1,
    // Kreidebahn: die Fingerhöhe zeichnet die Linie vor dem Schlitten – loslassen springt, über Felsen Rampe oder Sprung, über nasse Stellen nur mit Schwung und Schanze.
    chalkTrack: 1,
    // Feuerwerker: jede Rakete im Takt in ihren Ring – Rot schnell, Gold mittel, Blau langsam, später drei Rohre, Doppelringe und Halbschläge.
    fireworks: 1,
    // Blitzfänger: ein Tipp setzt den Blitzableiter, bevor der Leitblitz einschlägt – früh gesetzt zählt mehr; Täuschäste, Wind, Doppelblitze, Wanderer.
    lightningRod: 1,
    // Lawinenpieps: das Suchgerät führt im Bogen der Feldlinie zum Verschütteten – unter 3 m die kleinste Zahl suchen, sondieren, graben, gegen die Überlebensuhr.
    avalancheBeacon: 1,
    // Dominobahn: hinter dem Finger kippt die Kette – zu schnell gezogen stehen die Steine zu weit auseinander, zu langsam holt sie dich ein.
    dominoRun: 1,
    // Schneemann im Sommer: der Finger führt den Schneemann von Schatten zu Schatten – die Sonne schmilzt ihn, von unten kommt die Mittagshitze.
    summerSnowman: 1,
    // Auge des Sturms: links und rechts halten kreist die Sturmschwalbe im Auge – durch die Lücken der Wolkenringe, die sich zur Mitte zusammenziehen.
    stormEye: 1,
    // Hackbrett: die leuchtende Saite anschlagen, bevor sie über den Steg rutscht – falsche Saite oder verpasst ist aus; lange Noten halten, Doppelgriffe, ein Medley, das schneller wird.
    dulcimer: 1,
    // Abseilen: vom Gipfel hinunter, einer am Haken, der andere kreist am Seil – ein Tipp, wenn er am nächsten Haken ist, und die Rollen wechseln; schneller, kleinere Greifweite, Felsnasen, Rost, Umlenk-, Pendel- und Doppelhaken.
    ropeTeam: 1,
    // Flohzirkus: ein Strich spannt einen Faden unter dem Floh – flach gerade hinauf, schräg zur Seite, jeder Faden hält einen Sprung; durch Feuerreifen gibt es Punkte.
    fleaCircus: 1,
    // Töffli: Halten gibt Gas, in der Luft dreht Halten einen Salto – rechtzeitig loslassen und auf den Rädern landen; jeder Salto füllt den Tank.
    mopedFlip: 1,
    // Leuchtturm: Ziehen dreht den Turm, die Flamme hüpft – liegt beim Aufsetzen eine Luke unter ihr, fällt sie ein Stockwerk tiefer; Pfützen löschen sie, ohne neues Stockwerk geht ihr der Zug aus.
    lighthouse: 1,
    // Doppelgänger: Schlüssel holen, durchs Tor – dann läuft die Zeit zurück, und jedes frühere Ich geht seinen Weg noch einmal; wer einem begegnet, ist draussen.
    doppelganger: 1,
    // Spiegelkabinett: Ein Tipp klappt einen Spiegel um, der Lichtstrahl biegt ab – durch die Kristalle lenken, nie an den Rahmen; das Licht verblasst, jeder Kristall macht es wieder hell.
    mirrorCabinet: 1,
    // Pickel: der Finger führt nur den Eispickel – hakt er im Eis, zieht der Finger das Murmeltier daran hoch; 60 Sekunden, so hoch wie möglich.
    iceAxe: 1,
    // Glühwurm: links oder rechts halten fliegt einen Bogen über den nächtlichen Weiher – Lichter sammeln, die Leuchtspur wird länger, nie in die eigene Spur, nie ins Schilf.
    glowWorm: 1,
    // Tresor: Ein Zeiger läuft ums Zahlenschloss – tippen, wenn er in der leuchtenden Kerbe steht, dann kehrt er um; daneben oder vorbei löst den Alarm aus.
    safeCrack: 1,
    // Fluglotse: Linien vom Flugzeug auf seinen Platz ziehen – Piste, H, See; zwei zu nah, und die Runde ist vorbei.
    airTraffic: 1,
    // Eisbohrer: Halten bohrt in die nächste Schicht, loslassen zieht zurück – steckt die Spitze drin, wenn ein Felsbrocken kommt, bricht der Bohrer; von oben friert das Loch nach.
    iceDrill: 1,
    // Zündschnur: Die Schnur mit dem Finger durch den dunklen Estrich legen, der Funke frisst sich immer schneller hinterher – Tropfen, Feuerwerk und Kerzen unterwegs.
    fuseSpark: 1,
    // Eispalast: Wischen, und das Hermelin rutscht bis zur Wand – Gang um Gang nach oben durch den Eispalast, bevor das Schmelzwasser es einholt.
    icePalace: 1,
    // Schattentheater: der Finger schiebt die Kerze – die Schatten der Dinge wandern übers Tuch, und der kleine Mann geht auf ihnen; Lücken schliessen, Stufen hinschieben, Kaktus auf den Sockel, Laterne über die Mulde.
    shadowPlay: 1,
    // Laternenanzünder: Der Finger hebt und senkt die Stange – jede Laterne, die die Flamme an der Spitze berührt,
    // brennt und erhellt die Gasse; wer an ein Schild, einen Balkon oder eine Leine stösst, bricht die Stange.
    lampLighter: 1,
    // Ab hier ohne Tier, Stand «Neu» (9): So beginnt jedes neue Spiel, bis der Admin es getestet und eingestuft hat.
    // Klavierzügler: neu; der Besitzer hat es am 22. Dezember 2026 in Auftrag gegeben.
    pianoHoist: 9,
    // Trychler: neu im Dezember 2026.
    bellRinger: 9,
    // Apfelschuss: neu im Dezember 2026.
    appleShot: 9,
    // Musketier: Fechten mit zwei Eingaben (links, rechts) auf einem Plakat aus Papier und Tusche; Reichweite und
    // Takt lesen, je Blatt ein Ort und ein Duell.
    musketeer: 9,
    // Motte: freies Ausweichen vor Funkenmustern, nah am Feuer gibt es mehr – neu im Dezember 2026
    mothFlame: 9,
    // Kaleidoskop: Der Finger führt eine Glasperle, ihre Spiegelbilder ziehen genau gespiegelt mit – alle dürfen
    // Edelsteine holen, keines darf eine Scherbe berühren; mit jeder Stufe fällt das Glas in ein neues Muster
    // (kaleidoskop.js, Dezember 2026).
    kaleidoscope: 9,
    // Zapping: neu im Dezember 2026.
    channelZap: 9,
    // Rösselsprung: Rösselschritte auf brechendem Marmor (Dezember 2026)
    knightRun: 9,
    // Jahreszeiten: neu; ein Tipp wechselt Sommer und Winter, lesen und im richtigen Moment wechseln.
    seasonRun: 9,
    // Fuchs und Meute: Winternacht von oben – der Fuchs rennt immer, links und rechts drehen ihn, beide zusammen
    // schlagen einen Haken; die schnelleren Hunde krachen in Bäume, Zäune und ineinander
    foxHunt: 9,
    // Drachenkampf: eine Taste, viel Können – zuerst im Test.
    kiteFight: 9,
    // Töpferscheibe: neu; der Besitzer hat es am 22. Dezember 2026 in Auftrag gegeben. Ein Strich zieht die Wand
    // hoch; wer den Umriss verfehlt, bringt den Ton ins Eiern.
    potteryWheel: 9,
    // Boxbude: Ausweichen und kontern aus den eigenen Augen, sieben Gegner mit eigener Schwäche, gemalt wie ein
    // Plakat um 1900 (Wischen und Tippen, Pfeile und A/D).
    boxingBooth: 9,
    // Champagner: Ein Silbertablett voller Champagnerschalen durch den Ballsaal der Zwanzigerjahre: ausweichen,
    // servieren, nichts verschütten; echte Glasphysik, 3D in Art déco.
    champagneTray: 9,
    // Abbruch: Eine Abbruchkugel am Kran: Schwung holen und Häuser einreissen; echtes Pendel, frei geführt,
    // Plakatfarben der Sechziger, vom Sommertag bis in die Nacht.
    wreckingBall: 9,
    // Fahnenschwinger: Eine Fahne schwingen, werfen und am Griff fangen; ein starrer Stock mit Trägheit und Drall,
    // die Seide als Gitter in WebGL, das Band steigt mit jedem Wurf.
    flagThrow: 9,
    // Hosenlupf: zwei Körper mit echter Physik, am Gurt verhakt – links und rechts halten drückt, beides zugleich
    // lupft; Punkte je Gang und Wurf (Hosenlupf)
    swissWrestling: 9,
    // Primadonna: Neu (Dezember 2026), noch nicht eingestuft
    primaDonna: 9,
    // Geisselchlöpfer: Mit dem Finger eine gerechnete Peitsche schwingen; nur wo die Spitze umschlägt, knallt es und
    // lösen sich Geister auf. Drei Laternen hüten, Nebel in WebGL.
    whipCrack: 9,
    // Burgbelagerung: neu; der Besitzer hat es am 22. Dezember 2026 in Auftrag gegeben. Ein Griff: drücken lässt den
    // Arm schwingen, loslassen wirft; wer die Mauer erreicht, bricht sie, danach entscheidet das Tor.
    castleSiege: 9,
    // Kugellabyrinth: neu; der Besitzer hat es am 22. Dezember 2026 in Auftrag gegeben und beurteilt es dort.
    marbleMaze: 9,
    // Wanderfalke: Neu (Dezember 2026), noch nicht eingestuft
    falconDive: 9,
    // Wunderkerzen: Zwei Finger fahren zugleich zwei verschiedene Figuren nach (wie Kopf tätscheln und Bauch
    // kreisen); Genauigkeit gibt Punkte und hält die Flammen am Leben, die gezeichneten Figuren zerplatzen als
    // Feuerwerk über dem See (WebGL).
    sparklers: 9,
    // Ohne Bremsen: Ein Käselaster rast ohne Bremsen bergab, gelenkt wird nur links und rechts; alles geht in die
    // Luft, und die Welt wechselt während der Fahrt (WebGL, eigene Bilder und Klänge in ohne-bremsen/).
    noBrakes: 9,
    // Döner: Imbiss unter Zeitdruck – Fleisch schneiden, Gemüse rüsten, Brote rösten und genau nach Bon
    // einpacken, für bis zu vier Leute zugleich. Fertig ist, wer jemanden hungrig gehen lässt.
    kebabStand: 9,
    // Goliath: Mit dem Enterhaken an einem Koloss hinauf bis zum Auge; ein Druck auf einen Griff zieht hin, Brocken,
    // Geschosse und seine Hände kommen dazwischen, und Punkte bringt es, schnell zu klettern oder jeden Kern zu zerstören (Bilder in bilder/goliath/).
    goliath: 9,
    // Riss: Drücken reisst vor der Kurierin die Welt auf, kurz ein kleines Loch, gehalten ein grosses; durch die
    // andere Welt dahinter fährt sie an der Wand vorbei (WebGL, Bilder in bilder/riss/).
    worldRift: 9,
    // Schwarzes Loch: Wo der Finger hält, entsteht ein schwarzes Loch; das Schiff schwingt darum herum und
    // wird weitergeschleudert, das Bild biegt sich mit (WebGL, Bilder in bilder/schwarzes-loch/).
    blackHole: 9,
    // Drehtür: Links oder rechts halten dreht die Tür des Palasthotels; jeder Gast, der von der Strasse oder
    // aus der Halle kommt, muss eine freie Lücke treffen (WebGL, Bilder in bilder/drehtuer/).
    revolvingDoor: 9,
    // Schlafwandler: Grossvater geht schlafend über die Dächer; links tippen klappt ihm den nächsten Boden unter die
    // Füsse, rechts räumt das nächste Hindernis weg, beides nur kurz (WebGL, Bilder in bilder/schlafwandler/).
    sleepWalker: 9,
    // Boxenstopp: Die ganze Boxencrew sein – Räder wechseln, tanken, putzen, für zwei Wagen zugleich; Reifen
    // wärmen, bevor das Wetter umschlägt. Fertig ist, wer einen unfertig losschickt oder zu lange warten lässt (Bilder in bilder/boxenstopp/).
    pitStop: 9,
    // Tunnelflug 2: Der Tunnelflug in 3D, von hinten gesehen – halten steigt, loslassen sinkt; sechs Welten,
    // dazwischen Röhren, die immer enger werden (WebGL, Bilder in bilder/tunnelflug-2/).
    rocketFlight: 9,
    // Rückstoss: Der Schuss ist der einzige Antrieb – wer tippt, schiesst dorthin und fliegt davon weg.
    // Treffer laden nach, Ballone auf einer Linie zählen viel mehr; vom Dorffest bis in den Weltraum.
    recoil: 9,
    // Lavaflucht: Ein Maulwurf gräbt sich in die Tiefe, und die Lava fliesst durch genau seinen Gang nach –
    // steil schnell, um Ecken langsam; Wasser macht sie zu Stein (Zellfeld, acht Schichten).
    lavaEscape: 9,
    // Loch in der Wand: Eine Wand mit einem Loch in Menschenform rollt heran; antippen, wo Hände und Füsse hinmüssen.
    // Sieben Runden mit je einer neuen Regel (kippen, klappen, kopfüber, Schwarzlicht, zu zweit), dann Zugaben.
    wallPose: 9,
    // Nicht blinzeln: Nachts im Museum folgt die Lampe dem Finger; im Licht erstarren und zerbröckeln die Figuren, im
    // Dunkeln kommen sie näher. Alle zwanzig Sekunden ein neuer Saal, um sieben geht die Sonne auf.
    dontBlink: 9,
    // Ringkuh: Kuhkampf von schräg oben – ziehen (oder zeigen) lenkt stufenlos, loslassen (oder klicken) stösst; wer über
    // die Kante gerät, ist draussen, wer einer Angreiferin entgegenstösst, kontert. Jeder fünfte Kampf gehört der Königin.
    cowFight: 9,
    // Kantönligeist: Der Geist von Bern zieht ein Band über die Schweizer Karte; was es umschliesst, gehört ihm, wer
    // es vorher kreuzt, wirft ihn hinaus – freie Fahrt in alle Richtungen statt Felder.
    cantonClaim: 9,
    // Lasso: Mit dem Finger eine Schlinge um die Herde ziehen – je mehr Tiere auf einmal, desto mehr zählt
    // jedes –, nie um einen Stier, und es werden immer mehr; fünf Gegenden (Canvas 2D, alles von Hand gemalt).
    lassoLoop: 9,
    // Planetensuppe: ein Teller, eine Sonne, zwei gleiche verschmelzen – seit 31.12.2026 dabei
    planetSoup: 9,
    // Loch: Ein Loch im Boden, das mit jedem Bissen wächst, von der Milchkanne bis zum Wolkenkratzer, so
    // lange die Erde bebt; jeder Bissen verlängert das Beben (three.js, eigene Bilder, Modelle und Klänge in loch/).
    sinkhole: 9,
    // Rundlauf: je Schlag 1 (hoch) bis 4 (flach), mal die Hitze des Ballwechsels, genau getroffen doppelt; je Hinauswurf 10,
    // an jedem Ort 5 mehr; allein am Tisch 5, 10, 15 … Nur wenige kommen über 3000.
    tableRun: 9,
    // Laserpunkt: Der Finger führt den roten Punkt, beim Loslassen springt die Katze hin und fegt alles weg, was auf der
    // Linie steht. Jeder Sprung kostet einen Laserpunkt; Schränke kippen, und was fällt, reisst mit: 1 + 2 + 3 … je Sprung.
    laserCat: 9,
    // Kreisel: ein Tipp, ein Auto; je voller der Kreisverkehr, desto mehr zählt jedes – seit 1.1.2027 dabei
    roundabout: 9,
    // Schneeballschlacht: im Stehen werfen, hinter der Mauer ducken und formen – seit 1.1.2027 dabei
    snowFight: 9,
    // Gruppenfoto: Hochzeitsbilder – antippen, wer nicht schaut, und abdrücken, solange alle in die Kamera sehen; lachen
    // alle, zählt es dreifach. Baby und Hund halten am kürzesten still, und der Regen kommt (alles gezeichnet, keine Bilder).
    groupPhoto: 9,
    // Hochwasser: zuerst Dämme bauen (20 Sekunden, begrenzte Erde), dann kommt die Flut, und man schaut zu: Wasser auf die
    // Mühlräder gibt Punkte, in den Häusern ist es das Ende. Es fliesst wirklich (Canvas 2D, alles von Hand gemalt).
    floodDam: 9,
    // Kofferraum: Gepäck in den Kofferraum ziehen, antippen dreht es; randvoll zählt das Vielfache, und die Schlange
    // der Autos darf nicht bis aufs Gleis reichen (Canvas 2D, alles von Hand gemalt).
    carTrunk: 9,
    // Stosszeit: Mit dem Finger den Lift durchs Hochhaus ziehen – die Farbe der Leute ist ihr Stock; steigen mehrere
    // zusammen aus, zählt jeder mehr; das Haus wächst von vier auf acht Stöcke (Canvas 2D, alles von Hand gemalt).
    liftRush: 9,
  };
  // Vor Tier 1 das höchste: Tier Top, gespeichert als 8.
  //
  // Bis Ende 2026 beantwortete ein Tier drei Fragen auf einmal: wie gut ein
  // Spiel ist (Top, 1 bis 5), was daran noch zu tun ist (Neu, Neu Testen,
  // Neu Fertig, Neu EDIT, Neu DEL, EDIT, DEL) und ob es schon im Wochencup
  // war (Weekly Challenge). Ein Spiel steht aber nur in einem Fach: Kam es in
  // den Wochencup, verlor es seine Einstufung – der Admin schob es ständig
  // hin und her. Seit Januar 2027 sind es drei Angaben:
  //
  //   Tier       wie gut es ist: Top, 1 bis 5 oder noch keines (0)
  //   Stand      was noch zu tun ist (STAENDE)
  //   Wochencup  steht in den Wochen selbst (admin.js, cupVon)
  //
  // Gespeichert wird weiter eine Zahl je Spiel (config/miniGames, tiers) –
  // dieselben wie vorher, nur anders gelesen: So verstehen sie auch Geräte
  // mit der alten Fassung, und nichts musste umziehen.
  //
  //   8, 1 bis 5   das Tier. Der Stand dazu steht im Feld stand; fehlt er
  //                dort, ist das Spiel fertig.
  //   9            ohne Tier, neu (Vorgabe für jedes neue Spiel)
  //   11           ohne Tier, zu testen
  //   10, 14       ohne Tier, fertig (14: früher Weekly Challenge)
  //   12, 6        ohne Tier, zu überarbeiten (6: früher EDIT)
  //   13, 7        ohne Tier, vielleicht löschen (7: früher DEL)
  //
  // TIERS ist die Reihenfolge der Spiele auf der Startseite: Top, dann was
  // noch kein Tier hat, Tier 1 bis 5, und hinten, was zu überarbeiten oder zu
  // löschen ist.
  const TIERS = [8, 14, 9, 11, 10, 1, 2, 3, 4, 5, 12, 6, 13, 7];
  // Die Favoriten: Top, Tier 1 und was fertig, neu oder im Test ist und noch
  // kein Tier hat.
  const TIERS_FAVORITEN = [8, 14, 9, 11, 10, 1];

  // Die Tiers, die der Admin vergibt, das beste zuerst; 0 heisst «ohne Tier».
  const TIER_STUFEN = [8, 1, 2, 3, 4, 5, 0];
  // Der Stand, in der Reihenfolge, in der ein Spiel ihn durchläuft.
  const STAENDE = ["neu", "testen", "arbeit", "fertig", "weg"];
  const STAND_NAMEN = { neu: "Neu", testen: "Testen", arbeit: "Überarbeiten", fertig: "Fertig", weg: "Löschen?" };
  // Was eine gespeicherte Zahl ohne Tier über den Stand sagt – und welche
  // geschrieben wird.
  const STAND_DER_ZAHL = { 9: "neu", 11: "testen", 10: "fertig", 14: "fertig", 12: "arbeit", 6: "arbeit", 13: "weg", 7: "weg" };
  const ZAHL_DES_STANDS = { neu: 9, testen: 11, fertig: 10, arbeit: 12, weg: 13 };

  // Wie ein Tier heisst: lang («Tier 3», «Tier Top», «Ohne Tier») und kurz
  // («T3», «Top», «–»).
  const tierName = (stufe) => ({ 8: "Tier Top", 0: "Ohne Tier" })[stufe] || `Tier ${stufe}`;
  const tierKurz = (stufe) => ({ 8: "Top", 0: "–" })[stufe] || `T${stufe}`;
  // Wo ein Tier in der Reihenfolge steht (Top 0, Tier 1 1, …, ohne zuletzt).
  const tierRang = (stufe) => (TIER_STUFEN.includes(Number(stufe)) ? TIER_STUFEN.indexOf(Number(stufe)) : TIER_STUFEN.length);
  // Die gespeicherte Zahl zu Tier und Stand.
  const tierZahl = (stufe, stand) => (TIER_STUFEN.includes(stufe) && stufe) || ZAHL_DES_STANDS[stand] || ZAHL_DES_STANDS.fertig;
  // Das Tier eines Spiels, wie der Admin es sieht: 8, 1 bis 5 oder 0.
  function tierStufe(spiel, einteilung = null) {
    const zahl = tierVon(spiel, einteilung);
    return TIER_STUFEN.includes(zahl) ? zahl : 0;
  }
  // Was an einem Spiel noch zu tun ist. staende: das Feld stand.
  function standVon(spiel, einteilung = null, staende = null) {
    const ausZahl = STAND_DER_ZAHL[tierVon(spiel, einteilung)];
    if (ausZahl) return ausZahl;
    return STAENDE.includes(staende?.[spiel]) ? staende[spiel] : "fertig";
  }

  // Die gespeicherte Zahl eines Spiels: aus der Einteilung des Admins, sonst
  // aus der Vorgabe.
  function tierVon(spiel, einteilung = null) {
    const tier = Number(einteilung?.[spiel] ?? TIERS_VORGABE[spiel] ?? 3);
    return TIERS.includes(tier) ? tier : 3;
  }

  // Die Spiele, deren beste Läufe sich anschauen lassen (geist.js,
  // zuschauer): die Fassung ihrer Aufzeichnung – dieselbe, die das Spiel bei
  // LernappGeist.fuer angibt – und ob ihre Welt immer dieselbe ist. Sonst
  // braucht der Lauf seine Saat, um seine Welt wieder aufzubauen.
  // winkel: c in der Lage ist ein Winkel (mal 100) – im Multiplayer gleitet
  // er bei den anderen mit, statt zehnmal je Sekunde zu springen
  // (live-spiel.js). In den übrigen ist c ein Zustand (Ast, Schub).
  // eingabe: aus welchen Listen (a, b, c) das Spiel seinen Lauf beim
  // Zuschauen Schritt für Schritt neu rechnet. Wird eine lange Aufzeichnung
  // für die Datenbank verdichtet, bleiben sie am längsten im vollen Takt
  // (geist.js, packe) – fehlte dort jede zweite Probe, führe der Lauf beim
  // Anschauen anders als damals.
  // auch: frühere Fassungen, deren Läufe sich noch anschauen lassen – nur,
  // wenn die Runde selbst gleich geblieben ist (passtFassung).
  const ANSEHBAR = {
    vineSwing: { fassung: "s1", fest: true },
    tunnelFlight: { fassung: "t1", winkel: true },
    driftRace: { fassung: "t1", winkel: true },
    planetHop: { fassung: "p3", winkel: true },
    moonLander: { fassung: "p5", winkel: true },
    gravityRun: { fassung: "t1", winkel: true },
    hillGlide: { fassung: "t1" },
    balloonRide: { fassung: "t2" },
    skiSlalom: { fassung: "t1", winkel: true },
    frogHop: { fassung: "t1", winkel: true },
    ropeWalk: { fassung: "t4", winkel: true },
    wireLoop: { fassung: "t1" },
    keepyUppy: { fassung: "t1" },
    highDive: { fassung: "t2", winkel: true },
    skyDive: { fassung: "t2" },
    batEcho: { fassung: "t1", winkel: true },
    timeNinja: { fassung: "t1" },
    freeDive: { fassung: "t1", winkel: true },
    flockFlight: { fassung: "t2" },
    // Hier ist c kein Winkel, sondern der Abstand zum Schaum (mal 100) – er
    // soll genauso mitgleiten.
    waveRide: { fassung: "t2", winkel: true },
    // Fassung t3: Seit Dezember 2026 baut dieselbe Saat einen etwas anderen
    // See (steinhuepfer.js, knickBogen).
    stoneSkip: { fassung: "t3" },
    iceRun: { fassung: "t1" },
    cliffFlight: { fassung: "t2", winkel: true },
    duckCrossing: { fassung: "t1" },
    // Hier ist a der Weg auf dem Gleis und b die Höhe darüber (beides in
    // Dezimetern): Die Lore fährt auf dem Gleis, das im Bild ist.
    mineCart: { fassung: "t1", winkel: true },
    twinRotor: { fassung: "t2", winkel: true },
    // Der Steinbock: a quer, b voraus, c die Richtung.
    ridgeRun: { fassung: "t3" },
    // Der Kaminfeger: a quer (in Zehnteln), b die Höhe, c Haltung und Wand, ab Dezember 2026 darüber
    // der Sturz (mal 8) – kaminfeger.js, ortC. Läufe aus der ersten Dezemberwoche 2026 zählen darüber
    // noch, wie oft es «Haarscharf!» hiess (mal 32); das Zuschauen überliest es.
    chimneySweep: { fassung: "t1" },
    // Der Dachläufer: a voraus, b die Höhe, c die Haltung, ab Dezember 2026 darüber der Sturz (mal 4)
    // – dachlaeufer.js, ortC. Läufe aus der ersten Dezemberwoche 2026 zählen darüber noch, wie oft es
    // «Kante!» oder «Knapp!» hiess (mal 16); das Zuschauen überliest es.
    roofRun: { fassung: "t2" },
    // Die Maus: a die Strecke (in Dritteln), b die Spielzeit (in 250steln), c ob sie läuft, ab Dezember
    // 2026 darüber der Treffer (mal 2, Platz in TREFFER_ART + 1).
    stampMill: { fassung: "t2" },
    // Die Biene: a der Winkel auf der Bahn (in Zweihundertsteln), b die Spielzeit (in Hundertsteln), c die
    // Richtung, ab Dezember 2026 darüber der Sturz (mal 2) – bienenflug.js, ortC. Läufe aus der ersten
    // Dezemberwoche 2026 zählen darüber noch «Haarscharf!» (mal 8); das Zuschauen überliest es.
    beeFlight: { fassung: "t1" },
    // Der Rover: a der Weg, b die Höhe (in Zehnteln), c ob er fliegt (das unterste Bit) und wie viele Befehle
    // gefunkt sind, ab Dezember 2026 darüber, wie viele verpufft sind – marsrover.js, ortC.
    marsRover: { fassung: "t1" },
    // Die Läuferin: a der Weg, b die Höhe über dem Weg am Ufer (in Zehnteln), c ob sie springt (Bit 0), ob die Welt
    // gekippt ist (Bit 1), darüber die Zahl der Sprünge.
    mirrorLake: { fassung: "t3" },
    // Die Blase: a ihr Ort quer, b ihre Höhe (beide in der Welt, in Vierteln und Halben), c die
    // Luftstösse (wie viele, mal 1024) und woher der letzte kam (Richtung mal 32, Abstand), am
    // Schluss negativ, woran sie zerplatzt ist. Fassung t3: Seit der Rennstrecke fliegt sie eine
    // Bahn entlang statt eine Gasse hinauf – ältere Läufe passen nicht mehr.
    soapBubble: { fassung: "t3" },
    // Der Wasserläufer: a quer, b bachauf (beides in Vierteln), c die Ruderschläge (mal 10000),
    // die Spannung beim Zielen (0 bis 9, mal 1000) und die Blickrichtung (in Hundertsteln), am
    // Schluss negativ, woran es endete. Als Winkel: Im Multiplayer dreht er sich zwischen zwei
    // Proben zum Ziel – ändern sich Schläge oder Spannung, springt c um mehr als eine
    // Vierteldrehung, das bleibt ein Sprung. Fassung t2: Seit der Schleuder (Reihen, Richtung
    // und Stärke) passen die Läufe mit der Drehung nicht mehr.
    pondSkater: { fassung: "t3", winkel: true },
    // Die Kugel: a quer (in Zehnteln), b die Tiefe, c die Polung (das unterste Bit, 1 rot) und
    // darüber, wie oft umgepolt wurde. Fassung t3: Seit dem noch gemütlicheren Anfang ist es ein
    // anderer Schacht – ältere Läufe passen nicht mehr.
    poleSwitch: { fassung: "t3" },
    // Der Liftboy: a quer, b die Höhe (beide in Zehnteln), c ob er gerade umsteigt (das unterste
    // Bit), woran er gestürzt ist (mal 2, Platz in STURZ_ART + 1) und wie oft es «Bündig!» hiess
    // (mal 16) – liftboy.js, ortC. Die Ketten stehen beim Zuschauen zur Zeit der Aufzeichnung.
    // Fassung t2: Seit «Bündig» einen Punkt extra gibt, zählen die Punkte anders.
    liftBoy: { fassung: "t2" },
    // Der Glöckner: a quer, b die Höhe der Hände (beide in Zehnteln), c ob er gerade fliegt (das
    // unterste Bit) und woran er gestürzt ist (mal 2, Platz in STURZ_ART + 1) – glockenturm.js, ortC.
    // Läufe bis Anfang Dezember 2026 zählen darüber noch, wie oft er perfekt gegriffen hat (mal 16);
    // das Zuschauen überliest es. Die Glocken schwingen beim Zuschauen zur Zeit der Aufzeichnung.
    // Fassung t2: Seit dem Gleichtakt im Einstieg (30. November 2026) ist es ein anderer Turm.
    bellTower: { fassung: "t2" },
    // Der Kugelfisch: a die Strecke (Einheiten), b die Höhe (Zehntel), c wie aufgeblasen (die
    // untersten vier Bits, 0 bis 15) und woran er gestürzt ist (mal 16, Platz in STURZ_ART + 1) –
    // kugelfisch.js, ortC. Läufe bis Anfang Dezember 2026 zählen darüber noch «Stachelschreck» (mal 128)
    // und «Haarscharf» (mal 32768); das Zuschauen überliest es.
    // Die Zeit beim Zuschauen folgt der Strecke: Räuber beissen, wo sie damals bissen.
    // Fassung t2: Seit dem leichteren Einstieg (30. November 2026) ist es ein anderes Riff.
    // Fassung t3: Seit Dezember 2026 steht jeder Riffblock (kugelfisch.js, blockHoehe).
    pufferFish: { fassung: "t3" },
    // Der Schneeball: a sein Ort quer (in Halben), b wie weit den Hang hinunter (cm), c die Stösse
    // (wie viele, mal 1024) und woher der letzte kam (Richtung mal 32, Abstand vom Rand in 9 cm),
    // am Schluss negativ, woran er zerfallen ist – schneeball.js, ARTEN.
    snowBall: { fassung: "t2" },
    // Der Heckenläufer: a die Strecke den Weg entlang (cm), b die Höhe der Füsse (cm), c die Haltung
    // (0 steht, 1 läuft, 2 in der Luft, 3 rutscht), mal 4 der Sturz (Platz in STURZ_ART + 1), dazu
    // 32, wenn er an der Ecke geradeaus weiterläuft, und 64, wenn er falsch abgebogen ist –
    // heckenlaeufer.js, ortC. Wo er im Garten ist, folgt aus der Strecke.
    // Fassung t2: Seit dem schnelleren, engeren Garten (10. Dezember 2026) gibt dieselbe Saat
    // einen anderen Garten – ältere Läufe passen nicht mehr.
    hedgeRun: { fassung: "t2" },
    // Der Flipperturm: a und b der Ort der Kugel im Turm (Zehntel; der Turm ist 100 breit, eine Etage 112 hoch),
    // c welche Flipper oben sind (1 die linken, 2 die rechten) und 4, sobald der Boden die Kugel geholt hat. Der
    // Turm folgt aus der Saat, Schieber und Boden aus der Spielzeit – flipperturm.js, zuschauenTakt.
    flipperTower: { fassung: "t1" },
    // Die Drehwelt: a und b der Ort der Murmel in der Kammer (Zehntel einer Zelle, in der Kammer gemessen), c die
    // Vierteldrehungen mal 4 und dazu 1, wenn ein Stachel sie zerschlagen hat, oder 2, wenn der Sand sie
    // verschüttet hat, darüber die geschafften Kammern (mal 1024). Die Kammern folgen aus der Saat, Zähler
    // und Sand aus der Spielzeit – drehwelt.js, zuschauenTakt. Fassung t2: Seit Dezember 2026 gibt jede
    // Kammer bis zu 10 Punkte (der Zähler), statt einen – ältere Läufe zählen anders.
    spinWorld: { fassung: "t2" },
    // Die Hängebrücke: a wo die Wanderin ist (Hundertstel eines Bretts), b wo der Riss ist (ebenso), c 1 im
    // Sprung, 2 auf einem morschen Brett, 4 der Sturz, 8 wechselt mit jedem Zug. Die Brücke folgt aus der
    // Saat – haengebruecke.js, zuschauenTakt.
    ropeBridge: { fassung: "t1" },
    // Der Zeitdreher: a wo die Figur ist (Einheiten, zehn je Meter), b die Zeit des Werks (ms) und c, ob gespult
    // wird (1), ob der Finger liegt (2) und ab 4, woran der Lauf endete. Wo die Figur ist, folgt aus der Spielzeit,
    // das Werk aus der Saat und b – zeitdreher.js, zuschauenTakt.
    clockRewind: { fassung: "t2" },
    // Dünnes Eis: a die Strecke voraus (cm), b quer (cm), c 0 steht, 1 fährt, 2 auf dünnem Eis, mal 4
    // der Sturz (Platz in STURZ_ART + 1). Die Bruchkante rechnet das Spiel aus Zeit und Vorsprung nach –
    // duenneseis.js, zuschauenTakt.
    thinIce: { fassung: "t1" },
    // Der Hütehund: a und b, wohin der Hund will (halbe Einheiten; die Alp ist 100 breit, ein Abschnitt 115
    // hoch), c 1 solange der Finger liegt und 4, sobald das letzte Schaf verloren ist. Gelesen wird alle drei
    // Schritte; die Herde läuft beim Zuschauen aus der Saat Schritt für Schritt neu – huetehund.js, zuschauenTakt.
    // Fassung t2: Seit Dezember 2026 zählen Tempo und dichte Herde statt der Gatter, und auf der Alp gibt es
    // schwarze Schafe, ein Lamm, Strömung und den Wolf – ältere Läufe passen nicht mehr. Fassung t3: Seit
    // Dezember 2026 folgt der Hund dem Ziel ohne Anlauf (bis zum nächsten Lesen ist er dort) – ältere Läufe
    // liefen mit dem trägen Hund und gingen anders aus. Fassung t4: Seit Dezember 2026 endet die Runde erst,
    // wenn kein Schaf mehr in der Herde ist, es gibt mehrere Wölfe mit Balken, den Adler und breitere Bäche –
    // ältere Läufe passen nicht mehr. Alle drei Listen sind Eingabe: Die Runden sind länger, und dünner
    // aufgezeichnet liefe die Herde beim Zuschauen anders.
    sheepDog: { fassung: "t4", eingabe: "abc" },
    // Die Kreidebahn: a, b, wo der Schlitten ist (Dezimeter; b über dem Tafelboden), c die Höhe der Kreide
    // (Promille) mal 8, dazu 1 solange sie aufliegt und 4, sobald er gestürzt ist. Gelesen wird alle drei
    // Schritte; der Schlitten fährt beim Zuschauen aus der Saat Schritt für Schritt neu – kreidebahn.js,
    // zuschauenTakt. Fassung k2: Seit Dezember 2026 geht die Kreide nie aus (keine Stummel mehr), die Welt
    // hat mehr Engpässe und alle hundert Meter eine nasse Stelle – ältere Läufe passen nicht mehr.
    chalkTrack: { fassung: "k2", eingabe: "c" },
    // Der Feuerwerker: a die gezündeten Ringe, b die Fehlzündungen bisher, c die Abschüsse mal 8 und 4 am
    // Ende. Die Abschüsse: je Rohr eine Ziffer zur Basis 9 (links ×1, Mitte ×9, rechts ×81) – 0 keiner, 1 bis 8
    // in welchem der acht Schritte dieser 33 ms. Sie stehen in c, weil geist.js c nie mittelt (a und b schon).
    // Die Show läuft beim Zuschauen aus der Saat mit denselben Abschüssen Schritt für Schritt neu –
    // feuerwerker.js, zuschauenTakt.
    fireworks: { fassung: "f1" },
    // Der Blitzfänger: a, wo der zuletzt gesetzte Ableiter steht (Promille der Dorfbreite), b wie viele Ableiter
    // gesetzt sind, c 4, sobald das letzte Leben weg ist. Gelesen wird alle drei Schritte; die Blitze kommen beim
    // Zuschauen aus der Saat Schritt für Schritt neu, jeder neue Ableiter an seinem Ort – blitzfaenger.js,
    // zuschauenTakt.
    lightningRod: { fassung: "b1" },
    // Der Lawinenpieps: a und b, wo der Retter steht (2 cm; x quer zum Hang, y hangab), c 1 solange der
    // Knopf gehalten wird (graben), 2 sobald die Uhr abgelaufen ist, und ab 4 wie oft der Knopf gedrückt
    // wurde (mal 4, die letzten sechs Bits – so geht beim Ausdünnen einer langen Aufzeichnung kein Stich
    // verloren). Gelesen wird jeden Schritt; Gerät, Sonde, Graben und Uhr rechnet der Kern beim Zuschauen
    // aus der Saat neu – lawinenpieps.js, zuschauenTakt.
    avalancheBeacon: { fassung: "l1" },
    // Die Dominobahn: a, b, wohin der Stift soll (Zehntel einer Steinlänge; a quer, b längs des Tischs),
    // c 1 solange der Finger liegt und 4, sobald die Kette steht. Gelesen wird alle drei Schritte; die
    // Kette entsteht beim Zuschauen aus der Saat Schritt für Schritt neu – dominobahn.js, zuschauenTakt.
    // Fassung d2: Seit Dezember 2026 hält man eine Richtung, der Stift läuft von selbst, und ein Stein,
    // der nicht hielte, wird nie gelegt (der Stift bleibt stehen) – ältere Läufe gingen anders aus.
    dominoRun: { fassung: "d2", eingabe: "ab" },
    // Der Schneemann im Sommer: a, b, wohin er will (halbe Einheiten des Wegs, 4 Einheiten sind ein Meter),
    // c 1 solange ein Finger liegt (oder die Maus im Bild ist, eine Pfeiltaste gedrückt), dazu 4, sobald er
    // geschmolzen ist. Gelesen wird alle drei Schritte; er geht beim Zuschauen aus der Saat Schritt für
    // Schritt neu – schneemann.js, zuschauenTakt.
    summerSnowman: { fassung: "s1" },
    // Das Auge des Sturms: a, wo die Schwalbe auf ihrer Bahn ist (Tausendstelradiant, frei weitergezählt –
    // nie über den ganzen Kreis gesprungen), c 1 solange links gehalten wird, 2 rechts, 4 sobald ein Ring sie
    // erfasst hat, 8 solange sie seitlich an einer Wand anliegt. Die Ringe kommen beim Zuschauen aus der Saat
    // neu – sturmauge.js, zuschauenTakt.
    stormEye: { fassung: "e1" },
    // Das Hackbrett: a die Zeile der untersten offenen Note, b das Stück des Medleys, c die Anschläge mal 8 und
    // 4 am Ende. Die Anschläge: je Chor eine Ziffer zur Basis 9 (×1, ×9, ×81, ×729) – 0 keiner, 1 bis 8 in welchem
    // der acht Schritte dieser 33 ms –, dazu ×6561 der Schritt, in dem die lange Note losgelassen wurde. Das
    // Stück läuft beim Zuschauen aus der Saat mit denselben Anschlägen Schritt für Schritt neu – hackbrett.js,
    // zuschauenTakt.
    dulcimer: { fassung: "h1" },
    // Abseilen: a der Winkel des Schwingenden ohne Sprung (Tausendstel, eine halbe Drehung je Anker
    // abgezogen), b die Höhe des Ankers (cm, unter dem Gipfel negativ), c die Lage (1 unterwegs, 2 gestürzt),
    // der Grund (4 ×), der Anker (16 ×) und wo er quer steht (65536 ×). Die Wand kommt beim Zuschauen aus der
    // Saat – abseilen.js, zuschauenTakt. Fassung t3: mit Pendel- und Doppelhaken und der steileren Kurve
    // (t2 ging schon hinunter, aber ohne sie; bis t1 hinauf, «Seilschaft»).
    ropeTeam: { fassung: "t3" },
    // Der Flohzirkus: a, b, wo der Floh ist (halbe cm), c der Finger: 0 frei, sonst 2 · (qx + 256 · qy)
    // und 1, solange er liegt (qx, qy: Fünftelzentimeter, qy vom unteren Bildrand aus), 2, sobald die
    // Runde vorbei ist. Gelesen wird alle drei Schritte; der Floh springt beim Zuschauen aus der Saat
    // Schritt für Schritt neu – flohzirkus.js, zuschauenTakt.
    fleaCircus: { fassung: "f1", eingabe: "c" },
    // Das Töffli: a, b, wo es ist (Dezimeter), c 1 solange der Finger liegt und 4 nach dem Ende, dazu die
    // Neigung in 64steln einer Drehung mal 8 (fürs Bild der Gegner). Gelesen wird alle drei Schritte; die
    // Fahrt entsteht beim Zuschauen aus der Saat Schritt für Schritt neu – toeffli.js, zuschauenTakt.
    mopedFlip: { fassung: "t1" },
    // Der Leuchtturm: a, wohin die Hand den Turm stellte (Teile, 2048 je Umdrehung), b, wo die Flamme ist
    // (Hundertstel Stockwerke), c das Ende (1 Pfütze, 2 kein Zug). Gelesen wird alle drei Schritte; die
    // Flamme fällt beim Zuschauen aus der Saat Schritt für Schritt neu – leuchtturm.js, zuschauenTakt.
    lighthouse: { fassung: "l2", eingabe: "ac" },
    // Doppelgänger: a, b wo die Figur ist (Einheiten zu 2 cm), c die Schleife mal 8, dazu 1 mit Schlüssel,
    // 2 während die Zeit zurückläuft, 4 am Schluss. Türen und Schlüssel kommen beim Zuschauen aus der Saat,
    // die Echos aus der Aufzeichnung selbst – doppelgaenger.js, zuschauenTakt.
    doppelganger: { fassung: "d1" },
    // Das Spiegelkabinett: a, b, wo der Strahl ist (Zehntel eines Feldes), c im untersten Bit 1 nach
    // dem Ende, darüber das zuletzt umgeklappte Feld + 1 (mal 2) und darüber, wie viele Spiegel
    // umgeklappt sind (mal 128). Gelesen wird alle drei Schritte; der Lauf entsteht beim Zuschauen
    // aus der Saat und denselben Tipps Schritt für Schritt neu – spiegelkabinett.js, zuschauenTakt.
    mirrorCabinet: { fassung: "s1", eingabe: "c" },
    // Das Murmeltier: a, b, wo es ist (Dezimeter), c der Finger als Zahl ((x + 64) + 128 · (y + 64), x, y in
    // Vierzigstelmetern vom Tier aus), nach dem Ende mit 16384. Gelesen wird alle drei Schritte; der Aufstieg
    // entsteht beim Zuschauen aus der Saat Schritt für Schritt neu – pickel.js, zuschauenTakt.
    iceAxe: { fassung: "p3" },
    // Der Glühwurm: a, b, wo er ist (Zweitausendstel des Weiher-Radius), c 1 links, 2 rechts, 4 erloschen,
    // dazu 8 je geholtes Licht. Die Lichter kommen beim Zuschauen aus der Saat, die Spur entsteht aus den
    // Orten neu – gluehwurm.js, zuschauenTakt.
    glowWorm: { fassung: "g1" },
    // Das Zahlenschloss: a, wie oft gezählt getippt wurde, b, im wievielten Schritt zuletzt (+1),
    // c das Ende (1 daneben, 2 vorbei). Zwischen zwei gezählten Tipps liegen mehr als acht Schritte
    // (eine Probe); der Lauf entsteht beim Zuschauen aus der Saat und denselben Tipps Schritt für
    // Schritt neu – tresor.js, zuschauenTakt.
    safeCrack: { fassung: "r2" },
    // Der Fluglotse: a, b, wo der Finger ist ((x + 10) · 2 und (y + 10) · 2, in halben Einheiten der Welt),
    // c 1 solange er drückt, 2 nach dem Ende. Gelesen wird jeden Schritt; die Flüge entstehen beim Zuschauen
    // aus der Saat und demselben Finger Schritt für Schritt neu – fluglotse.js, zuschauenTakt.
    airTraffic: { fassung: "f1" },
    // Der Eisbohrer: a gehalten (0/1), b wo die Spitze ist (cm), c das Ende (1 Felsbrocken, 2 Frost).
    // Gelesen wird alle drei Schritte; der Bohrer läuft beim Zuschauen aus der Saat und demselben
    // Halten Schritt für Schritt neu – eisbohrer.js, zuschauenTakt.
    iceDrill: { fassung: "e1" },
    // Die Zündschnur: a, b, wohin der Finger das Ende zieht (mm), c das Ende (1 eingeholt, 2 nass).
    // Gelesen wird alle drei Schritte; Schnur und Funke entstehen beim Zuschauen aus der Saat und
    // derselben Hand Schritt für Schritt neu – zuendschnur.js, zuschauenTakt.
    fuseSpark: { fassung: "z1", eingabe: "ab" },
    // Der Eispalast: a wie viele Züge, b in welchem Schritt der letzte (+1), c seine Richtung (1 auf, 2 rechts,
    // 3 ab, 4 links) + 10 × das Ende (1 Wasser, 2 Zapfen, 3 Loch, 4 eingebrochen). Gelesen wird jeden
    // Schritt; der Palast entsteht beim Zuschauen aus der Saat, das Hermelin rutscht Schritt für Schritt
    // neu – eispalast.js, zuschauenTakt.
    icePalace: { fassung: "e1", eingabe: "abc" },
    // Das Schattentheater: a die Kerze, b seine Höhe (je in Hundertsteln einer Einheit), c 1 solange er
    // fällt, 2 am Ende, dazu 4 mal der Grund (1 Licht, 2 Wand, 3 Stacheln, 4 Kopf). Wo er geht, folgt aus
    // der Zeit, die Dinge aus der Saat; Kerze und Mann stehen beim Zuschauen dort, wo sie waren –
    // schattentheater.js, zuschauenTakt.
    shadowPlay: { fassung: "s1", eingabe: "a" },
    // Der Laternenanzünder: a, wo das Velo ist (Dezimeter), b die Höhe der Spitze (Zentimeter), c die
    // Höhe, auf die der Finger sie hält (Promille), mal 8, dazu 1 solange er liegt und 4 nach dem Ende.
    // Gelesen wird alle drei Schritte; Velo und Stange laufen beim Zuschauen aus der Saat und demselben
    // Finger Schritt für Schritt neu – laternenanzuender.js, zuschauenTakt.
    lampLighter: { fassung: "a1", eingabe: "c" },
    // Klavierzügler: Aus der Saat entsteht dasselbe Haus, und c hält für jeden Schritt, welche Seite
    // gezogen wurde – der Lauf entsteht daraus Schritt für Schritt neu.
    pianoHoist: { fassung: "k2", eingabe: "c" },
    // Trychler: a, b ist je Schritt, wohin der Finger den Trychler führt (Viertel-Einheiten), c = 1 am
    // Schluss; die Geister kommen aus der Saat, der Kern rechnet denselben Lauf neu – trychler.js,
    // zuschauenTakt.
    bellRinger: { fassung: "t1", eingabe: "abc" },
    // Apfelschuss: a wohin die Armbrust zeigt (Grad), b wie weit gespannt (0 … 15), c der Schuss in diesen
    // 33 ms (Stärke, Richtung, Schritt), 4 am Ende
    appleShot: { fassung: "a1", eingabe: "c" },
    // Musketier: a wie viele Tipps, b im wievielten Schritt der letzte (+1), c seine Seite (1 links, 2
    // rechts, +10 am Ende); aus Saat und Tipps entsteht der Lauf neu.
    musketeer: { fassung: "m2", eingabe: "abc" },
    // Wo die Motte war (a, b in ganzen Einheiten) und am Ende woran es lag (c); beim Zuschauen entstehen
    // Feuer, Funken und Fledermaus aus der Saat Schritt für Schritt neu – motte.js, zuschauenTakt.
    mothFlame: { fassung: "m1", eingabe: "ab" },
    // Das Kaleidoskop: a, b, wo die Perle ist (300 Einheiten sind der Halbmesser), c geholte Steine mal 2,
    // dazu 1 nach dem Ende. Gelesen wird jeden Schritt; Spiegelbilder, Steine und Scherben entstehen beim
    // Zuschauen aus der Saat und derselben Hand Schritt für Schritt neu – kaleidoskop.js, zuschauenTakt.
    kaleidoscope: { fassung: "k1", eingabe: "abc" },
    // gezogen (a, b) und gedrückt (c), der Kern rechnet neu
    channelZap: { fassung: "z1", eingabe: "abc" },
    // die Tipps (c), daraus springt er Schritt für Schritt neu
    knightRun: { fassung: "r1", eingabe: "c" },
    // Jahreszeiten: c trägt die Tipps (Bits 4, 8, 16) – daraus und aus der Saat läuft sie beim Zuschauen
    // neu.
    seasonRun: { fassung: "j1", eingabe: "c" },
    // Fuchs und Meute: a und b, wo der Fuchs ist (Dezimeter); c, was in den drei Schritten vor der Probe
    // gedrückt war (0 bis 4 je Schritt, zur Basis 5), dazu 128, wenn hier Schluss war. Beim Zuschauen
    // rechnet das Spiel den Lauf aus Saat und Eingaben Schritt für Schritt neu.
    foxHunt: { fassung: "f1", eingabe: "c" },
    // Drachenkampf: a, b, wo der Drachen ist; c, in welchen der drei Schritte vor der Probe die Schnur
    // gezogen war (1, 2, 4), dazu 8, wenn hier Schluss war. Aus Saat und Zügen entsteht der Lauf beim
    // Zuschauen neu.
    kiteFight: { fassung: "d1", eingabe: "c" },
    // Töpferscheibe: Aus der Saat entstehen dieselben Bestellungen; a und b halten für jede Probe, wohin
    // die Hand den Rand zog, c, ob sie am Ton war und wie es endete. Fassung t2: ohne die Katze.
    potteryWheel: { fassung: "t2", eingabe: "abc" },
    // Boxbude: c hält je Probe die Eingaben der drei Schritte (1, 2 Schlag, 3, 4 weichen, 5 ducken, 6 bis
    // 8 dasselbe aus einem Tipp heraus; je Schritt eine Stelle zur Basis 9, +729 am Ende); aus Saat und
    // Eingaben entsteht der Kampf neu. a zählt nur mit, b ist der wievielte Gegner.
    boxingBooth: { fassung: "b1", eingabe: "c" },
    // Champagner: a wohin die Hand will (mm), b wo der Kellner geht (cm), c 1 = hier war Schluss; aus Saat
    // und Hand entsteht der Lauf neu.
    champagneTray: { fassung: "c1", eingabe: "a" },
    // Abbruch: a wohin die Hand die Laufkatze führt (je 6 cm), b das Seil (je 8 cm), c wie weit der
    // Kran ist (Dezimeter); aus Saat und Hand entsteht der Lauf neu.
    wreckingBall: { fassung: "a1", eingabe: "ab" },
    // Fahnenschwinger: a und b, wo der Finger ist (cm), c, ob er in jedem der drei Schritte aufliegt (1,
    // 2, 4; 64 am Ende); aus Saat und Finger entsteht der Lauf neu.
    flagThrow: { fassung: "f1", eingabe: "abc" },
    // Hosenlupf: Die Aufzeichnung hält je Schritt links und rechts, der Kern rechnet daraus denselben Lauf
    // (hosenlupf.js, zuschauenTakt).
    swissWrestling: { fassung: "h1", eingabe: "c" },
    // Primadonna: a die Tonhöhe ihrer Stimme (Zehntel-Halbtöne, 0: sie schweigt), b die Seile des
    // Leuchters, c die Höhe des Fingers (Promille) mal 8, dazu 1, solange sie singt, und 4 am Ende
    primaDonna: { fassung: "p1", eingabe: "c" },
    // Geisselchlöpfer: a und b, wo die Hand ist (1/60 Einheit), c der Knall in diesen drei Schritten (Ort,
    // Tempo, Schritt; + 4 am Ende); aus Saat und Knallen entsteht der Lauf neu, die Schnur wird aus der
    // Hand nachgezeichnet.
    whipCrack: { fassung: "g1", eingabe: "c" },
    // Burgbelagerung: Aus der Saat entsteht dasselbe Heer; c hält für je drei Schritte, in welchem
    // gedrückt und losgelassen wurde, und das Ende.
    castleSiege: { fassung: "b1", eingabe: "c" },
    // Kugellabyrinth: Aus der Saat entstehen dieselben Bretter, und c hält alle 33 ms die Neigung – die
    // Kugel rollt daraus Schritt für Schritt neu.
    marbleMaze: { fassung: "k1", eingabe: "c" },
    // Wanderfalke: a wie weit im Tal, b wie hoch, c wohin er lenkt (Viertelmeter mal 16), 1/2/4 je Schritt
    // gehalten, 8 am Ende
    falconDive: { fassung: "w1", eingabe: "c" },
    // Wunderkerzen: a und b, wie weit die Kerze vom Licht weg ist (1/32 Einheit), abwechselnd rechts und
    // links; c = 1, wo Schluss war. Aus Saat und Abweichung entsteht der Lauf neu.
    sparklers: { fassung: "w1", eingabe: "ab" },
    // Ohne Bremsen: a wie weit (Dezimeter, über alle Runden), b wo auf der Strasse (Zentimeter), c wohin in
    // den beiden Schritten gelenkt wurde (0 bis 8), dazu 9 × wie die Fahrt endete und 36 × die Laibe
    // Ohne Bremsen: o1 zählte zehnmal so viele Punkte, die Fahrt ist dieselbe.
    noBrakes: { fassung: "o2", auch: ["o1"], eingabe: "c" },
    // Loch: a und b der Ort (Dezimeter vom Start), c die Hand (0 bis 128: steht oder eine von 128 Richtungen),
    // dazu 129 × das Beben ist vorbei und 258 × die Breite – loch.js, spurSetzen. Aus Saat und Hand entsteht der Lauf neu.
    sinkhole: { fassung: "l2", auch: ["l1"], eingabe: "c" },
    // Lavaflucht: a, b und c halten je zwei Schritte (33 ms), was die Hand tut (c mal 2, dazu 1 am Ende) –
    // lavaflucht.js, meldeHand. Aus Saat und Hand entsteht der Lauf neu.
    lavaEscape: { fassung: "h2", eingabe: "abc" },
    // Nicht blinzeln: a, b und c halten je zwei Schritte (33 ms), was die Hand tut (c mal 2, dazu 1 am Ende) –
    // nicht-blinzeln.js, meldeHand. Aus Saat und Hand entsteht der Lauf neu.
    dontBlink: { fassung: "h1", eingabe: "abc" },
    // Kantönligeist: a, b und c halten je zwei Schritte (33 ms), was die Hand tut (c mal 2, dazu 1 am Ende) –
    // kantoenligeist.js, meldeHand. Aus Saat und Hand entsteht der Lauf neu.
    cantonClaim: { fassung: "h1", eingabe: "abc" },
    // Ringkuh: a, b und c halten je zwei Schritte (33 ms), was die Hand tut (a wohin, b wie schnell, c der Stoss mal 2,
    // dazu 1 am Ende) – ringkuh.js, meldeHand. Aus Saat und Hand entsteht der Lauf neu. Bei z1 gab es nur Stösse.
    cowFight: { fassung: "h1", eingabe: "abc" },
    // Lasso: a, b und c halten je zwei Schritte (33 ms), was die Hand tut (c mal 2, dazu 1 am Ende) –
    // lasso.js, meldeHand. Aus Saat und Hand entsteht der Lauf neu.
    lassoLoop: { fassung: "h3", eingabe: "abc" },
    // Laserpunkt: a, b und c halten je zwei Schritte (33 ms), was die Hand tut (c mal 2, dazu 1 am Ende) –
    // laserpunkt.js, meldeHand. Aus Saat und Hand entsteht der Lauf neu.
    laserCat: { fassung: "h2", eingabe: "abc" },
    // Hochwasser: a, b und c halten je zwei Schritte (33 ms), was die Hand tut (c mal 2, dazu 1 am Ende) –
    // hochwasser.js, meldeHand. Aus Saat und Hand entsteht der Lauf neu. Bis h2 schüttete man, während die Flut schon lief.
    floodDam: { fassung: "h3", eingabe: "abc" },
    // Stosszeit: a, b und c halten je zwei Schritte (33 ms), was die Hand tut (c mal 2, dazu 1 am Ende) –
    // stosszeit.js, meldeHand. Aus Saat und Hand entsteht der Lauf neu.
    liftRush: { fassung: "h2", eingabe: "abc" },
  };

  // Und die Spiele ohne Figur im Bild: Ihre besten Läufe lassen sich Zug um
  // Zug anschauen (geist.js, zuege) – das Spiel baut nach, was damals
  // geschah, wie beim Zuschauen im Multiplayer. Blätter im Strom schreibt
  // seine Züge in den Lauf mit Uhr, den die Gegner lesen – seit Dezember 2026
  // in Fassung t2 (Punkte mit Abzug: +1 richtig, −2 falsch).
  const ANSEHBAR_ZUEGE = {
    leafFlow: { fassung: "t2" },
    towerStack: { fassung: "z1" },
    bridgeBuilder: { fassung: "z1" },
    dartWheel: { fassung: "z1" },
    tileMemory: { fassung: "z1" },
    // Fassung z3: Seit Dezember 2026 ein Strom, in dem zuerst geht, wer zuerst kam; Gefangene tauchen weg,
    // und wer einen entwischen lässt, ist raus. Die Züge sind die Fänge – b die lückenlos gefangenen ab dem
    // ersten, a die danach als Bits, c was (0 Fang, 1 weg, 2 Fisch b entwischt); die Fische schwimmen beim
    // Zuschauen aus der Saat auf denselben Bahnen (fischteich.js, meldeZug).
    fishPond: { fassung: "z3" },
    numberLine: { fassung: "z2" },
    eyeMeasure: { fassung: "z3" },
    boilerRoom: { fassung: "z1" },
    craneHarbor: { fassung: "z2" },
    twinLanes: { fassung: "t1" },
    juggler: { fassung: "z1" },
    lumberCut: { fassung: "z1" },
    hammerThrow: { fassung: "z1" },
    fireRope: { fassung: "z1" },
    flagCommand: { fassung: "z1" },
    timeSense: { fassung: "z2" },
    speedClimb: { fassung: "z1" },
    freeHand: { fassung: "z1" },
    mindsEye: { fassung: "z3" },
    iceStock: { fassung: "z3" },
    // Die Züge sind die Tipps auf die Weichen, a der Schritt (120 je Sekunde) – brio-bahn.js, meldeZug.
    signalBox: { fassung: "z6" },
    // Döner: Die Züge sind die Handgriffe, a der Schritt (60 je Sekunde), c Nummer und Handgriff –
    // doener.js, meldeZug. Aus Saat und Handgriffen entsteht derselbe Abend neu.
    kebabStand: { fassung: "z1" },
    // Goliath: Die Züge sind Drücken und Loslassen, a der Schritt (120 je Sekunde), b was, c die Nummer –
    // goliath.js, meldeZug. Bis z3 stiess man Kugeln zurück, seit z4 klettert man,
    // seit z5 sagt jeder Zug, an welchen Griff es geht, seit z6 zählen Tempo und Kerne anders.
    goliath: { fassung: "z6" },
    // Riss: Die Züge sind Drücken und Loslassen, a der Schritt (120 je Sekunde), b was, c die Nummer –
    // riss.js, meldeZug. z2 waren Striche mit dem Finger.
    worldRift: { fassung: "z3" },
    // Schwarzes Loch: Die Züge sind Loch auf, ziehen und zu, a der Schritt (60 je Sekunde), b der Ort,
    // c Nummer und Art – schwarzes-loch.js, meldeZug. Daraus entsteht derselbe Flug neu.
    blackHole: { fassung: "z3" },
    // Drehtür: Die Züge sind links, rechts und steht, a der Schritt (60 je Sekunde), b was, c die Nummer –
    // drehtuer.js, meldeZug. Aus Saat und Griffen entsteht derselbe Lauf neu.
    revolvingDoor: { fassung: "z1" },
    // Schlafwandler: Die Züge sind die Tipps links und rechts, a der Schritt (60 je Sekunde), c Nummer und
    // Hand – schlafwandler.js, meldeZug. Daraus entsteht derselbe Gang neu.
    sleepWalker: { fassung: "z1" },
    // Boxenstopp: Die Züge sind die Handgriffe, a der Schritt (60 je Sekunde), c Nummer und Handgriff –
    // boxenstopp.js, meldeZug. Aus Saat und Handgriffen entsteht dieselbe Boxengasse neu. Bei z1 kam zurück,
    // wer unfertig losfuhr; seit z2 ist das Rennen dann vorbei.
    pitStop: { fassung: "z2" },
    // Tunnelflug 2: Die Züge sind halten und loslassen, a der Schritt (120 je Sekunde), b was, c die Nummer –
    // tunnelflug-2.js, meldeZug. Aus Saat und Griffen entsteht derselbe Flug neu. Bei z1 standen fast nur
    // Säulen im Weg; seit z2 liegen Balken quer, und die Strecke ist eine andere.
    rocketFlight: { fassung: "z2" },
    // Rückstoss: Die Züge sind die Handlungen, a der Schritt (60 je Sekunde), b was dazugehört, c Nummer und Art –
    // rueckstoss.js, meldeZug. Aus Saat und Zügen entsteht derselbe Lauf neu.
    recoil: { fassung: "z3" },
    // Loch in der Wand: Die Züge sind die Handlungen, a der Schritt (60 je Sekunde), b was dazugehört, c Nummer und Art –
    // loch-in-der-wand.js, meldeZug. Aus Saat und Zügen entsteht derselbe Lauf neu.
    wallPose: { fassung: "z1" },
    // Planetensuppe: Die Züge sind die Handlungen, a der Schritt (60 je Sekunde), b was dazugehört, c Nummer und Art –
    // planetensuppe.js, meldeZug. Aus Saat und Zügen entsteht derselbe Lauf neu.
    planetSoup: { fassung: "z1" },
    // Rundlauf: Die Züge sind die Handlungen, a der Schritt (60 je Sekunde), b was dazugehört, c Nummer und Art –
    // rundlauf.js, meldeZug. Aus Saat und Zügen entsteht derselbe Lauf neu. Seit z2 fliegt der Ball für alle gleich
    // schnell, und wer jemanden hinauswirft, schlägt selbst auf.
    tableRun: { fassung: "z2" },
    // Kreisel: Die Züge sind die Handlungen, a der Schritt (60 je Sekunde), b was dazugehört, c Nummer und Art –
    // kreisel.js, meldeZug. Aus Saat und Zügen entsteht derselbe Lauf neu.
    roundabout: { fassung: "z1" },
    // Schneeballschlacht: Die Züge sind die Handlungen, a der Schritt (60 je Sekunde), b was dazugehört, c Nummer und Art –
    // schneeballschlacht.js, meldeZug. Aus Saat und Zügen entsteht derselbe Lauf neu.
    snowFight: { fassung: "z2" },
    // Gruppenfoto: Die Züge sind die Handlungen, a der Schritt (60 je Sekunde), b was dazugehört, c Nummer und Art –
    // gruppenfoto.js, meldeZug. Aus Saat und Zügen entsteht derselbe Lauf neu.
    groupPhoto: { fassung: "z2" },
    // Kofferraum: Die Züge sind die Handlungen, a der Schritt (60 je Sekunde), b was dazugehört, c Nummer und Art –
    // kofferraum.js, meldeZug. Aus Saat und Zügen entsteht derselbe Lauf neu.
    carTrunk: { fassung: "z1" },
  };

  // Wie sich der Lauf eines Spiels anschauen lässt – oder null.
  function ansehArt(spiel) {
    if (ANSEHBAR[spiel]) return ANSEHBAR[spiel];
    return ANSEHBAR_ZUEGE[spiel] ? { ...ANSEHBAR_ZUEGE[spiel], zuege: true } : null;
  }

  // Ob sich ein Lauf dieser Fassung im heutigen Spiel anschauen lässt: aus der
  // heutigen – oder aus einer früheren, die sich nur in den Punkten
  // unterscheidet (auch). Nach einem Publish spielt ein Gerät seine erste Runde
  // oft noch in der alten Fassung (service-worker.js liefert die Seite aus dem
  // Speicher): So stand im Dezember 2026 im Wochencup ein Rekord von Ohne
  // Bremsen, den niemand anschauen konnte.
  // fassungsFrage ist, wonach cloud.js gefragt wird – "" heisst: nach allen.
  const passtFassung = (spiel, level) => {
    const art = ansehArt(spiel);
    return Boolean(art) && (level === art.fassung || Boolean(art.auch?.includes(level)));
  };
  const fassungsFrage = (spiel) => {
    const art = ansehArt(spiel);
    return art && !art.auch ? art.fassung : "";
  };

  // Wem sich im Multiplayer zuschauen lässt, wenn man selbst ausgeschieden
  // oder schon fertig ist: den Spielen oben, aus der Lage ihrer Figur, und denen, die ihre Züge
  // melden (zug, live-spiel.js) – dort baut das Spiel des Zuschauers nach, was
  // der andere tut, Block für Block, Wurf für Wurf.
  const ZUSCHAUBAR = {
    ...Object.fromEntries(Object.keys(ANSEHBAR).map((id) => [id, { zug: false }])),
    towerStack: { zug: true },
    bridgeBuilder: { zug: true },
    dartWheel: { zug: true },
    tileMemory: { zug: true },
    fishPond: { zug: true },
    boilerRoom: { zug: true },
    numberLine: { zug: true },
    eyeMeasure: { zug: true },
    craneHarbor: { zug: true },
    twinLanes: { zug: true },
    juggler: { zug: true },
    lumberCut: { zug: true },
    hammerThrow: { zug: true },
    fireRope: { zug: true },
    flagCommand: { zug: true },
    timeSense: { zug: true },
    speedClimb: { zug: true },
    freeHand: { zug: true },
    mindsEye: { zug: true },
    iceStock: { zug: true },
    signalBox: { zug: true },
    kebabStand: { zug: true },
    goliath: { zug: true },
    worldRift: { zug: true },
    blackHole: { zug: true },
    revolvingDoor: { zug: true },
    sleepWalker: { zug: true },
    pitStop: { zug: true },
    rocketFlight: { zug: true },
    recoil: { zug: true },
    wallPose: { zug: true },
    planetSoup: { zug: true },
    tableRun: { zug: true },
    roundabout: { zug: true },
    snowFight: { zug: true },
    groupPhoto: { zug: true },
    carTrunk: { zug: true },
  };

  const NACH_ID = new Map(SPIELE.map((s) => [s.id, s]));

  // Die Spiele zu zweit (zwei.js, je ein Skript): ohne Bestenliste, auf einer
  // eigenen Seite. Der Admin hakt sie für die Hall of Fame (config/miniGames,
  // zweiSpieler) und für ein Turnier (miniTurniere, zweiSpieler) eigens an –
  // im Bereich «2 Spieler» unter den Tiers.
  const ZWEI_SPIELER = [
    { id: "viererreihe", seite: "viererreihe", titel: "Viererreihe" },
    { id: "tictactoe", seite: "tictactoe", titel: "Tic Tac Toe" },
    { id: "schiffe", seite: "schiffe", titel: "Schiffe versenken" },
    { id: "kaesekaestchen", seite: "kaesekaestchen", titel: "Käsekästchen" },
    { id: "muehle", seite: "muehle", titel: "Mühle" },
    { id: "schach", seite: "schach", titel: "Schach" },
    { id: "paare", seite: "paare", titel: "Paare finden" },
    { id: "farbcode", seite: "farbcode", titel: "Farbcode knacken" },
    { id: "blitzpaar", seite: "blitzpaar", titel: "Blitzpaar" },
    { id: "schatzkarte", seite: "schatzkarte", titel: "Schatzkarte & Kompass" },
    { id: "malen", seite: "malen", titel: "Malen und Raten" },
    { id: "wackelturm", seite: "wackelturm", titel: "Wackelturm zu zweit" },
    { id: "zwillinge", seite: "zwillinge", titel: "Zwillings-Labyrinth" },
    { id: "bohnen", seite: "bohnen", titel: "Bohnen säen" },
    { id: "wolf", seite: "wolf", titel: "Wolf und Schafe" },
    { id: "ratetier", seite: "ratetier", titel: "Rate-Tier" },
    { id: "brueckenschlag", seite: "brueckenschlag", titel: "Brückenschlag" },
    { id: "kippen", seite: "kippen", titel: "Steine kippen" },
    { id: "rechnen", seite: "rechnen", titel: "Rechenduell" },
    { id: "leiter", seite: "leiter", titel: "Leiterspiel" },
    { id: "baumeister", seite: "baumeister", titel: "Baumeister" },
    { id: "echo", seite: "echo", titel: "Echo-Duett" },
    { id: "kanu", seite: "kanu", titel: "Kanu zu zweit" },
    { id: "weichensteller", seite: "weichensteller", titel: "Weichensteller" },
    { id: "raumschiff", seite: "raumschiff", titel: "Raumschiff-Crew" },
    { id: "garten", seite: "garten", titel: "Gemüsegarten" },
    { id: "einhorninsel", seite: "einhorninsel", titel: "Einhorninsel", zusammen: true },
    // Zu viert an zwei Tablets, zwei Kinder an jedem (vier.js).
    { id: "vierhufe", seite: "vierhufe", titel: "Vier Hufe", zusammen: true, vier: true },
    { id: "zauberkueche", seite: "zauberkueche", titel: "Zauberküche", zusammen: true, vier: true },
    { id: "einhornsalon", seite: "einhornsalon", titel: "Einhornsalon", zusammen: true, vier: true },
    { id: "schwungtuch", seite: "schwungtuch", titel: "Schwungtuch", zusammen: true, vier: true },
    { id: "doppelschloss", seite: "doppelschloss", titel: "Schloss mit zwei Stockwerken", zusammen: true, vier: true },
  ];
  // Die eigenen Spiele (EIGENE in scripts/seiten-bauen.mjs): allein gespielt,
  // auch ohne Bestenliste. Für den Admin ein eigener Bereich unter den Tiers;
  // gespeichert sind sie im selben Feld wie die Spiele zu zweit (zweiSpieler).
  // zwei: die Seite, auf der man dasselbe Spiel zu zweit spielt, an zwei
  // Tablets (EIGENE_ZWEI). Es steht dann auch bei den Spielen zu zweit.
  const EIGENE_SPIELE = [
    { id: "himmelszauber", seite: "himmelszauber", titel: "Himmelmagie (Lielle)", zwei: "himmelzweit" },
    { id: "reitplatzferien", seite: "reitplatzferien", titel: "Reitplatzferien (Elin)" },
  ];
  // Alles ohne Bestenliste: was in zweiSpieler stehen darf.
  const OHNE_LISTE = new Map([...ZWEI_SPIELER, ...EIGENE_SPIELE].map((s) => [s.id, s]));
  const istEigen = (id) => EIGENE_SPIELE.some((s) => s.id === id);
  // Alles, was man zu zweit spielen kann – mit der Seite dafür.
  const ZWEI_NACH_ID = new Map([...ZWEI_SPIELER, ...EIGENE_SPIELE.filter((s) => s.zwei).map((s) => ({ ...s, seite: s.zwei, zusammen: true }))].map((s) => [s.id, s]));
  const zweiSpiel = (id) => ZWEI_NACH_ID.get(id) || null;

  const NAME_KEY = "mini.name";
  const ID_KEY = "mini.id";
  // Der eigene Bestwert je Spiel – dasselbe, was in der Liste steht, nur auf
  // dem Gerät. Wozu doppelt? Weil das Spiel selbst ihn braucht, und zwar
  // sofort: Turmbau sagt "Neuer Rekord!", wenn die Runde besser war als die
  // bisher beste. game-cloud.js legt hier nichts ab – ohne diesen Eintrag
  // wäre also jede erste Runde ein Rekord, und ein Rekord, den es umsonst
  // gibt, ist keiner.
  const BEST_KEY = "mini.best";
  // Die zuletzt gelesene Auswahl. Siehe offeneSpiele().
  const OFFEN_KEY = "mini.offen";
  // Ob auf diesem Gerät der Admin angemeldet ist. Siehe adminKnopf().
  const ADMIN_KEY = "mini.admin";
  const NAME_MAX = 24;

  const cloud = () => window.MiniCloud || null;
  const hs = () => window.LernappHighscore || null;

  // ---------------------------------------------------------------------------
  // Wo sind wir?
  // ---------------------------------------------------------------------------
  const koerper = () => document.body || null;

  // Welches Spiel diese Seite spielt. Es steht am body – nicht aus der
  // Adresse geraten: Die Adresse ist das, was jemand weitergibt, und sie darf
  // sich ändern, ohne dass die Seite rät.
  function spielId() {
    const id = koerper()?.dataset?.spiel || "";
    return NACH_ID.has(id) ? id : "";
  }

  // Adressen ab der Wurzel: Die Seiten liegen alle nebeneinander
  // (/turmbau, /signal), die Übersicht ist die Startseite. Ab der Wurzel
  // heisst jede Adresse überall dasselbe – auch aus dem Fenster heraus, das
  // über einem Spiel liegt.
  const spielLink = (id) => `/${NACH_ID.get(id)?.seite || OHNE_LISTE.get(id)?.seite || ""}`;
  const uebersichtLink = () => "/";

  // Aus dem Adminbereich gestartet (/turmbau?von=admin, admin.js,
  // zeigeSpiel): Das Spiel läuft wie immer, und die Runde zählt wie jede
  // andere. Nur der Weg zurück führt in den Adminbereich.
  function ausAdmin() {
    try { return new URLSearchParams(window.location.search).get("von") === "admin"; }
    catch { return false; }
  }

  // ---------------------------------------------------------------------------
  // Name und Kennung – beides auf dem Gerät
  // ---------------------------------------------------------------------------
  // Der Name ist das, was in der Liste steht; die Kennung sorgt dafür, dass
  // derselbe Spieler je Spiel eine Zeile hat. Ohne localStorage (privates
  // Fenster) gilt beides nur für diese Sitzung – dann steht der Name eben
  // beim nächsten Spiel wieder leer da. Das ist besser, als gar nicht
  // mitspielen zu können.
  let kennungMerker = "";

  function sauberName(wert) {
    return String(wert || "").replace(/\s+/g, " ").trim().slice(0, NAME_MAX);
  }

  let merkName = "";

  function name() {
    try {
      const gemerkt = localStorage.getItem(NAME_KEY);
      if (gemerkt !== null) return sauberName(gemerkt);
    } catch { /* privates Fenster */ }
    return sauberName(merkName);
  }

  function setzeName(wert) {
    const sauber = sauberName(wert);
    merkName = sauber;
    try { localStorage.setItem(NAME_KEY, sauber); } catch { /* privater Modus */ }
    return sauber;
  }

  function neueKennung() {
    const zufall = new Uint8Array(12);
    if (window.crypto?.getRandomValues) window.crypto.getRandomValues(zufall);
    else for (let i = 0; i < zufall.length; i += 1) zufall[i] = Math.floor(Math.random() * 256);
    const zeichen = "abcdefghijklmnopqrstuvwxyz0123456789";
    let text = "";
    zufall.forEach((n) => { text += zeichen[n % zeichen.length]; });
    return `mini_${text}`;
  }

  const gueltigeKennung = (wert) => /^mini_[A-Za-z0-9_-]{8,48}$/.test(String(wert || ""));

  // Nur nachsehen, nicht anlegen: Wer bloss die Übersicht ansieht, braucht
  // keine Kennung – und bekommt auch keine.
  function kennungFallsDa() {
    try { return localStorage.getItem(ID_KEY) || ""; } catch { return kennungMerker; }
  }

  function kennung() {
    try {
      const gemerkt = localStorage.getItem(ID_KEY);
      if (gueltigeKennung(gemerkt)) return gemerkt;
      const frisch = neueKennung();
      localStorage.setItem(ID_KEY, frisch);
      return frisch;
    } catch {
      if (!gueltigeKennung(kennungMerker)) kennungMerker = neueKennung();
      return kennungMerker;
    }
  }

  function setzeKennung(id) {
    if (!gueltigeKennung(id)) return;
    kennungMerker = id;
    try { localStorage.setItem(ID_KEY, id); } catch { /* privates Fenster */ }
  }

  // Wer bin ich? Die Kennung dieses Geräts, und sonst der Name, der hier
  // eingetragen wurde – wer denselben Namen auf dem Handy und am Tablet
  // nimmt, soll sich auf beiden wiederfinden. Gibt eine Funktion, die zu
  // Kennung und Name sagt, ob das dieses Gerät (dieser Spieler) ist.
  function werIch() {
    const meineKennung = kennungFallsDa();
    const meinName = name().toLocaleLowerCase("de");
    return (wessen, wer) => Boolean((meineKennung && wessen === meineKennung)
      || (meinName && sauberName(wer).toLocaleLowerCase("de") === meinName));
  }

  // ---------------------------------------------------------------------------
  // Namen ändern
  // ---------------------------------------------------------------------------
  /*
   * Zwei Dinge, die gleich aussehen und es nicht sind:
   *
   *   Namen ändern       Ich heisse jetzt anders. Alles, was unter dem alten
   *                      Namen steht, kommt mit – Bestwerte, Runden, Plätze,
   *                      in jedem Spiel und in den Turnieren, in denen das
   *                      Gerät dabei war (namenAendern, cloud.js benenneUm).
   *                      Die Kennung bleibt, die Bestwerte und der Lauf auf
   *                      dem Gerät auch.
   *   Jemand anderes     Ein anderer Mensch spielt jetzt auf diesem Gerät
   *                      (namenWechseln): mit eigener Kennung, ohne Bestwerte
   *                      und ohne eigenen Lauf. Denn in den Listen gibt es je
   *                      Spiel und Kennung ein Dokument; mit der alten
   *                      Kennung landeten seine Runden in fremden Einträgen.
   *
   * Wer zu einem Namen zurückwechselt, den das Gerät schon kennt, ist wieder
   * dieser Mitspieler – mit seiner Kennung, seinen Bestwerten, seinem Lauf.
   * So teilen sich Geschwister ein Handy, ohne einander in die Quere zu
   * kommen. Gross- und Kleinschreibung zählt dabei nicht.
   *
   * Auf den anderen Geräten desselben Spielers kommt der neue Name von selbst
   * an: Was der Server über den Namen der eigenen Kennung sagt, gilt
   * (uebernimmName), und eine Runde ändert den Namen eines Eintrags nie
   * (cloud.js, speichere).
   */
  const WER_KEY = "mini.wer";
  const LAUF_KEY = "mini.lauf";        // der eigene beste Lauf je Spiel (geist.js)
  const WER_MAX = 12;
  const nameSchluessel = (wert) => sauberName(wert).toLocaleLowerCase("de");

  function liesJson(schluessel, ersatz) {
    try {
      const roh = JSON.parse(localStorage.getItem(schluessel) || "null");
      return roh && typeof roh === "object" ? roh : ersatz;
    } catch { return ersatz; }
  }

  function schreibe(schluessel, wert) {
    try {
      if (wert === null) localStorage.removeItem(schluessel);
      else localStorage.setItem(schluessel, typeof wert === "string" ? wert : JSON.stringify(wert));
    } catch { /* privater Modus */ }
  }

  function bekannteNamen() {
    const liste = liesJson(WER_KEY, []);
    return Array.isArray(liste) ? liste.filter((e) => e && sauberName(e.name) && gueltigeKennung(e.id)) : [];
  }

  // Ein Name, unter dem auf diesem Gerät schon jemand anderes spielt.
  const spieltHierSchon = (wert) => bekannteNamen().some((e) => nameSchluessel(e.name) === nameSchluessel(wert));

  // Wer sonst noch wissen muss, dass der Name ein anderer ist: der Name oben
  // rechts (nameChip), jede Zeile «Du spielst als …» (namensZeile).
  function nameGeaendert() {
    stammGeprueft.clear();
    abgleiche.clear();
    zwischenspeicher = null;
    try { window.dispatchEvent(new CustomEvent("mini-name", { detail: { name: name() } })); } catch { /* alt */ }
  }

  // Gibt den Namen zurück, unter dem ab jetzt gespielt wird, und wie es dazu
  // kam: "gleich" (derselbe Mitspieler, nur anders geschrieben), "erster"
  // (bisher ohne Namen), "zurueck" (ein Name, den das Gerät schon kennt) oder
  // "neu".
  function namenWechseln(wert) {
    const neu = sauberName(wert);
    if (!neu) return { name: name(), wie: "leer" };
    const alt = name();
    const altId = kennungFallsDa();
    if (!alt) {
      setzeName(neu);
      nameGeaendert();
      return { name: neu, wie: "erster" };
    }
    if (nameSchluessel(alt) === nameSchluessel(neu)) {
      setzeName(neu);
      return { name: neu, wie: "gleich" };
    }
    // Den bisherigen Mitspieler merken, mit allem, was ihm gehört.
    let liste = bekannteNamen().filter((e) => e.id !== altId && nameSchluessel(e.name) !== nameSchluessel(alt));
    if (gueltigeKennung(altId)) {
      liste.unshift({ name: alt, id: altId, best: bestwerte(), lauf: liesJson(LAUF_KEY, {}) });
    }
    const da = liste.find((e) => nameSchluessel(e.name) === nameSchluessel(neu));
    liste = liste.filter((e) => e !== da).slice(0, WER_MAX);
    schreibe(WER_KEY, liste);
    if (da) {
      schreibe(ID_KEY, da.id);
      schreibe(BEST_KEY, da.best || {});
      schreibe(LAUF_KEY, da.lauf || {});
    } else {
      schreibe(ID_KEY, neueKennung());
      schreibe(BEST_KEY, {});
      schreibe(LAUF_KEY, null);
    }
    kennungMerker = "";
    setzeName(neu);
    // Die neue Kennung kann selbst umgezogen sein (folgeUmzug).
    umzugGeprueft = null;
    nameGeaendert();
    return { name: neu, wie: da ? "zurueck" : "neu" };
  }

  /*
   * Ich heisse jetzt anders – und nehme alles mit. Der neue Name gilt auf dem
   * Gerät sofort; das Umbenennen in den Listen ist ein Auftrag, der auf dem
   * Gerät wartet, bis er draussen ist (Umbenennen, das wartet). Bis Oktober
   * 2026 ging es andersherum – erst der Server, dann das Gerät –, und in
   * einem Keller mit schwachem WLAN hiess das: Der Name liess sich gar nicht
   * ändern. Solange der Auftrag wartet, holt der Abgleich den alten Namen
   * nicht zurück (uebernimmName).
   *
   * Ist der neue Name einer, unter dem auf diesem Gerät schon jemand anderes
   * spielt, ist das dieser Mitspieler (namenWechseln) – kein neuer Name für
   * mich. Und steht der neue Name schon in einer Liste, zählt ab jetzt beides
   * als ein Spieler: Derselbe Name ist derselbe Spieler (stammKennung). Ob
   * man das will, fragt die Zeile vorher (namensZeile, gibtEsSchon).
   */
  async function namenAendern(wert) {
    const neu = sauberName(wert);
    const alt = name();
    if (!neu) return { name: alt, wie: "leer" };
    if (!alt) return namenWechseln(neu);
    if (neu === alt) return { name: neu, wie: "gleich" };
    if (nameSchluessel(neu) !== nameSchluessel(alt) && spieltHierSchon(neu)) return namenWechseln(neu);
    const ich = kennungFallsDa();
    const auftrag = gueltigeKennung(ich)
      ? { id: `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`, spieler: ich, alt, name: neu, ms: Date.now() }
      : null;
    if (auftrag) merkeUmbenennen(auftrag);
    setzeName(neu);
    nameGeaendert();
    if (!auftrag) return { name: neu, wie: "umbenannt" };
    // Einen Augenblick warten, ob es gleich klappt – nur für den Satz, der
    // es sagt. Der Name gilt so oder so.
    const draussen = await mitFrist(sendeUmbenennen(), UMBENENNEN_WARTEN_MS)
      .then(() => !umbenennenWartet().some((a) => a.id === auftrag.id), () => false);
    return { name: neu, wie: draussen ? "umbenannt" : "umbenannt-spaeter" };
  }

  // ---------------------------------------------------------------------------
  // Umbenennen, das wartet
  // ---------------------------------------------------------------------------
  /*
   * Je Namenswechsel ein Auftrag: Kennung, alter und neuer Name. Er geht
   * hinaus wie eine Runde ohne Netz (sendeWartende) – sobald das Netz da ist,
   * beim Laden jeder Seite, wenn sie wieder vorne ist –, der Reihe nach. Ein
   * Auftrag lässt sich beliebig oft wiederholen: Was schon den neuen Namen
   * trägt, fasst cloud.js nicht mehr an (umzubenennen). Bricht die Seite
   * mitten darin ab, macht die nächste ihn eben noch einmal.
   */
  const UMBENENNEN_KEY = "mini.umbenennen";
  const UMBENENNEN_WARTEN_MS = 4000;

  function umbenennenWartet() {
    const liste = liesJson(UMBENENNEN_KEY, []);
    return Array.isArray(liste) ? liste.filter((a) => a && a.id && gueltigeKennung(a.spieler) && sauberName(a.name)) : [];
  }

  function merkeUmbenennen(auftrag) {
    schreibe(UMBENENNEN_KEY, [...umbenennenWartet(), auftrag].slice(-20));
    meldeWartende();
  }

  function streicheUmbenennen(id) {
    const rest = umbenennenWartet().filter((a) => a.id !== id);
    schreibe(UMBENENNEN_KEY, rest.length ? rest : null);
    meldeWartende();
  }

  let benenntGerade = null;
  function sendeUmbenennen() {
    if (benenntGerade) return benenntGerade;
    if (!imNetz() || !cloud()?.benenneUm || !umbenennenWartet().length) return Promise.resolve(0);
    benenntGerade = (async () => {
      let draussen = 0;
      for (const auftrag of umbenennenWartet()) {
        try {
          await cloud().benenneUm({
            spieler: auftrag.spieler,
            alt: auftrag.alt || "",
            name: auftrag.name,
            turniere: window.LernappTurnier?.turnierIds?.() || [],
          });
          streicheUmbenennen(auftrag.id);
          draussen += 1;
        } catch (fehler) {
          // Wieder weg: Die übrigen warten weiter, in ihrer Reihenfolge.
          if (istNetzfehler(fehler)) break;
          console.warn("Ein neuer Name kam nicht in die Listen", fehler);
          streicheUmbenennen(auftrag.id);
        }
      }
      if (draussen) {
        zwischenspeicher = null;
        abgleiche.clear();
        eigenerNameGeprueft = null;
        try { window.dispatchEvent(new CustomEvent("mini-hochgeladen", { detail: { anzahl: draussen } })); } catch { /* alt */ }
      }
      return draussen;
    })().finally(() => { benenntGerade = null; });
    return benenntGerade;
  }

  // Steht der Name schon in einer Liste, unter einer anderen Kennung als
  // dieser? Gefragt wird nach genau dieser Schreibweise (cloud.js,
  // unterNamen) – eine Abfrage, nicht die ganzen Listen. Antwortet das Netz
  // nicht gleich, gilt, was das Gerät zuletzt gesehen hat (gemerkteListen).
  async function gibtEsSchon(wert) {
    const ich = kennungFallsDa();
    const wie = sauberName(wert);
    const lokal = () => (gemerkteListen(alleSpiele()) || []).some((e) => e.spieler !== ich && sauberName(e.name) === wie);
    if (!imNetz() || !cloud()?.unterNamen) return lokal();
    try {
      const da = await mitFrist(cloud().unterNamen(wie), UMBENENNEN_WARTEN_MS);
      return (da || []).some((e) => e.spieler !== ich);
    } catch {
      return lokal();
    }
  }

  /*
   * Die Zeile "Du spielst als …" mit dem Knopf "Namen ändern". Ein Tipp
   * darauf macht aus ihr ein Feld: Der neue Name nimmt alles mit
   * (namenAendern). Darunter der Weg für jemand anderen auf diesem Gerät
   * (namenWechseln), mit den Namen, die es schon kennt.
   *
   * beiWechsel bekommt, was dabei herauskam – die Turnierseite zeichnet sich
   * damit neu, denn wer vorne liegt, hängt an der Kennung.
   */
  function namensZeile({ beiWechsel = null, klasse = "" } = {}) {
    const wirt = el("div", `mini-wer ${klasse}`.trim());
    // Solange ein Feld offen ist, schreibt ein Name von aussen (folgeUmzug,
    // uebernimmName) nicht darüber.
    let offen = false;

    function zeige(meldung = "") {
      offen = false;
      wirt.innerHTML = "";
      const zeile = el("p", "mini-name-steht");
      const wer = name();
      if (wer) {
        zeile.append(document.createTextNode("Du spielst als "), el("strong", "", wer));
      } else {
        zeile.append(document.createTextNode("Du spielst noch ohne Namen"));
      }
      zeile.append(knopf(wer ? "Namen ändern" : "Namen festlegen", "mini-knopf-klein", frage));
      wirt.append(zeile);
      if (meldung) wirt.append(el("p", "mini-wer-hinweis", meldung));
    }

    function feldMit(platzhalter, wort) {
      const form = el("form", "mini-namensfeld");
      const feld = el("input");
      feld.type = "text";
      feld.maxLength = NAME_MAX;
      feld.placeholder = platzhalter;
      feld.autocomplete = "nickname";
      feld.setAttribute("aria-label", platzhalter);
      const ok = el("button", "mini-knopf mini-knopf-voll", wort);
      ok.type = "submit";
      form.append(feld, ok);
      return { form, feld, ok };
    }

    function fertig(wechsel) {
      const satz = {
        zurueck: `Willkommen zurück, ${wechsel.name}!`,
        umbenannt: `Du heisst jetzt ${wechsel.name} – deine Punkte und Runden sind mitgekommen.`,
        "umbenannt-spaeter": `Du heisst jetzt ${wechsel.name}. Deine Punkte und Runden kommen mit, sobald die Verbindung steht.`,
        neu: `Ab der nächsten Runde spielst du als ${wechsel.name}.`,
        erster: `Ab der nächsten Runde spielst du als ${wechsel.name}.`,
      }[wechsel.wie] || "";
      zeige(satz);
      beiWechsel?.(wechsel);
    }

    // Umbenennen, und solange es dauert, nichts anderes. Geht es nicht,
    // bleibt der alte Name – und es steht da, warum.
    async function benenne(neu, hinweis, gesperrt = []) {
      gesperrt.forEach((k) => { k.disabled = true; });
      hinweis.classList.remove("ist-fehler");
      hinweis.textContent = "Einen Moment …";
      try {
        fertig(await namenAendern(neu));
      } catch (fehler) {
        console.warn("Der Name liess sich nicht ändern", fehler);
        gesperrt.forEach((k) => { k.disabled = false; });
        hinweis.classList.add("ist-fehler");
        hinweis.textContent = `Das ging gerade nicht – vielleicht fehlt die Verbindung. Du heisst weiter ${name()}.`;
      }
    }

    function frage() {
      offen = true;
      wirt.innerHTML = "";
      const vorher = name();
      const { form, feld, ok } = feldMit(vorher ? "Neuer Name" : "Dein Name", "Übernehmen");
      const hinweis = el("p", "mini-wer-hinweis", vorher
        ? "Deine Punkte, Runden und Plätze nimmst du mit – in allen Spielen."
        : "Unter diesem Namen stehst du in den Listen.");
      form.addEventListener("submit", async (ereignis) => {
        ereignis.preventDefault();
        const neu = sauberName(feld.value);
        if (!neu) { feld.focus(); return; }
        if (!vorher || neu === vorher || spieltHierSchon(neu)) {
          await benenne(neu, hinweis, [feld, ok]);
          return;
        }
        if (nameSchluessel(neu) !== nameSchluessel(vorher)) {
          [feld, ok].forEach((k) => { k.disabled = true; });
          const schon = await gibtEsSchon(neu).catch(() => false);
          [feld, ok].forEach((k) => { k.disabled = false; });
          if (schon) { bestaetige(neu); return; }
        }
        await benenne(neu, hinweis, [feld, ok]);
      });
      const knoepfe = el("div", "mini-wer-knoepfe");
      knoepfe.append(knopf("Abbrechen", "mini-knopf-klein mini-knopf-still", () => zeige()));
      if (vorher) knoepfe.append(knopf("Jemand anderes spielt", "mini-knopf-klein mini-knopf-still", wechsle));
      wirt.append(form, hinweis, knoepfe);
      feld.focus();
    }

    // Der neue Name steht schon in einer Liste: Bin ich das?
    function bestaetige(neu) {
      offen = true;
      wirt.innerHTML = "";
      const hinweis = el("p", "mini-wer-hinweis", `«${neu}» steht schon in der Bestenliste. Bist du das? Dann zählt ihr ab jetzt als ein Spieler.`);
      const knoepfe = el("div", "mini-wer-knoepfe");
      const ja = knopf("Ja, das bin ich", "mini-knopf mini-knopf-voll", () => benenne(neu, hinweis, [ja, nein]));
      const nein = knopf("Anderer Name", "mini-knopf-klein mini-knopf-still", frage);
      knoepfe.append(ja, nein);
      wirt.append(hinweis, knoepfe);
      ja.focus();
    }

    // Jemand anderes spielt auf diesem Gerät: ein neuer Mitspieler oder einer,
    // den das Gerät schon kennt.
    function wechsle() {
      offen = true;
      wirt.innerHTML = "";
      const { form, feld } = feldMit("Wer spielt?", "Los");
      form.addEventListener("submit", (ereignis) => {
        ereignis.preventDefault();
        const wechsel = namenWechseln(feld.value);
        if (wechsel.wie === "leer") { feld.focus(); return; }
        fertig(wechsel);
      });
      wirt.append(el("p", "mini-wer-hinweis", `Für jemand anderen auf diesem Gerät. Wer neu ist, fängt ohne Punkte an – was ${name()} gespielt hat, bleibt bei ${name()}.`));
      const andere = bekannteNamen();
      if (andere.length) {
        const reihe = el("div", "mini-wer-andere");
        andere.forEach((e) => reihe.append(knopf(e.name, "mini-knopf-klein", () => fertig(namenWechseln(e.name)))));
        wirt.append(reihe);
      }
      const knoepfe = el("div", "mini-wer-knoepfe");
      knoepfe.append(knopf("Abbrechen", "mini-knopf-klein mini-knopf-still", () => zeige()));
      wirt.append(form, knoepfe);
      feld.focus();
    }

    // Kommt der Name von aussen (ein anderes Gerät, der Adminbereich), steht
    // er gleich hier. Eine Zeile, die schon wieder weg ist, hört auf.
    let warDa = false;
    const auffrischen = () => {
      if (wirt.isConnected) warDa = true;
      else if (warDa) { window.removeEventListener("mini-name", auffrischen); return; }
      if (!offen) zeige();
    };
    window.addEventListener("mini-name", auffrischen);

    zeige();
    return wirt;
  }

  /*
   * Was der Server über den Namen der eigenen Kennung sagt, gilt.
   *
   * Hat sich der Spieler auf einem anderen Gerät umbenannt (namenAendern)
   * oder der Admin ihn (admin.js), stehen seine Einträge unter dem neuen
   * Namen – dieses Gerät kennt noch den alten. Steht unter der eigenen
   * Kennung kein Eintrag mehr mit dem Namen des Geräts, gilt der, unter dem
   * zuletzt gespielt wurde. Gelesen wird dafür nichts eigens: Gefragt wird in
   * dem, was die Seite ohnehin gelesen hat (gleicheAb, die Startseite, melde).
   * Gibt true zurück, wenn sich der Name geändert hat.
   */
  function uebernimmName(eintraege) {
    const ich = kennungFallsDa();
    const wie = name();
    if (!gueltigeKennung(ich) || !wie) return false;
    // Wartet ein neuer Name noch darauf, in die Listen zu kommen, steht dort
    // natürlich noch der alte – und der gilt dann nicht.
    if (umbenennenWartet().some((a) => a.spieler === ich)) return false;
    const meine = (eintraege || []).filter((e) => e?.spieler === ich && sauberName(e.name));
    if (!meine.length || meine.some((e) => nameSchluessel(e.name) === nameSchluessel(wie))) return false;
    const zuletzt = meine.reduce((a, b) => ((Number(b.updatedAtMs) || 0) > (Number(a.updatedAtMs) || 0) ? b : a));
    setzeName(zuletzt.name);
    nameGeaendert();
    return true;
  }

  /*
   * Ist die eigene Kennung umgezogen? Der Adminbereich führt Namen und Geräte
   * zusammen (admin.js, fuehreNamenZusammen, fuehreZusammen): Je Spiel bleibt
   * ein Eintrag unter einer Kennung, die anderen verschwinden – und für jede
   * bleibt ein Zettel, wohin es weitergeht (cloud.js, umzug). Das Gerät folgt
   * ihm einmal je Seite, über ein Dokument, nicht über eine Abfrage – auch
   * über mehrere Umzüge, aber nie im Kreis. Danach spielt es unter der neuen
   * Kennung und dem Namen dort weiter.
   *
   * Nicht mitten in einem Turnier, einem Multiplayer oder beim Zuschauen
   * (inTurnierOderLive): Dort hängen Versuche und Plätze an der Kennung, mit
   * der die Seite begann. Gefolgt wird beim nächsten gewöhnlichen Spiel oder
   * auf der Startseite.
   */
  let umzugGeprueft = null;
  function folgeUmzug() {
    if (umzugGeprueft) return umzugGeprueft;
    const start = kennungFallsDa();
    if (!gueltigeKennung(start) || !cloud()?.umzug || inTurnierOderLive() || !imNetz()) return Promise.resolve(null);
    umzugGeprueft = (async () => {
      const gesehen = new Set([start]);
      let ich = start;
      let wie = "";
      for (let schritt = 0; schritt < 5; schritt += 1) {
        const weiter = await cloud().umzug(ich);
        if (!weiter || gesehen.has(weiter.nach)) break;
        gesehen.add(weiter.nach);
        ich = weiter.nach;
        wie = weiter.name;
      }
      if (ich === start || kennungFallsDa() !== start) return null;
      setzeKennung(ich);
      if (wie) setzeName(wie);
      nameGeaendert();
      return { kennung: ich, name: name() };
    })().catch((fehler) => {
      // Regeln ohne miniUmzuege, kein Netz: Dann eben beim nächsten Mal.
      console.warn("Der Umzug liess sich nicht nachsehen", fehler);
      return null;
    });
    return umzugGeprueft;
  }

  // ---------------------------------------------------------------------------
  // Ohne Netz
  // ---------------------------------------------------------------------------
  /*
   * Gespielt wird auch ohne Netz – im Zug, im Flugzeug, im Keller. Die Seiten
   * liegen im Service Worker (service-worker.js), nur die Bestenliste ist
   * draussen. Eine Runde, die nicht hinauskommt, wartet deshalb auf dem
   * Gerät (WARTET_KEY): mit ihrer Kennung, ihrem Namen, ihren Punkten, ihrer
   * Dauer, der Uhrzeit, zu der sie zu Ende war, und woher sie kam. Der
   * Bestwert auf dem Gerät gilt sofort – das Spiel sagt «Neuer Rekord!» auch
   * im Keller.
   *
   * Sobald das Gerät wieder online ist (das Ereignis «online», die Seite
   * kommt zurück in den Vordergrund, die nächste Seite lädt), gehen die
   * wartenden Runden nacheinander hinaus (sendeWartende) – über denselben Weg
   * wie jede Runde (cloud.js, speichere), mit ihrer eigenen Uhrzeit. Sie
   * zählen dann in den Listen und im Protokoll wie gleich gespielt. Ist die
   * Kennung inzwischen umgezogen (folgeUmzug), gehen sie dorthin.
   *
   * Die Listen zeigen ohne Netz, was das Gerät zuletzt gesehen hat
   * (LISTEN_KEY), mit den eigenen wartenden Runden darin (mitWartenden).
   *
   * Turniere und Multiplayer brauchen das Netz: Ein Versuch zählt dort ab
   * seinem Beginn, und das muss die Datenbank wissen, bevor gespielt wird.
   */
  const WARTET_KEY = "mini.wartet";
  const WARTET_MAX = 300;
  const LISTEN_KEY = "mini.listen";
  const imNetz = () => typeof navigator === "undefined" || navigator.onLine !== false;

  // Höchstens so lange auf das Netz warten, dann gilt, was auf dem Gerät
  // ist. Was dahinter läuft, läuft weiter – nur wartet niemand mehr darauf.
  function mitFrist(versprechen, ms) {
    let uhr = null;
    const frist = new Promise((_, nein) => {
      uhr = window.setTimeout(() => nein(Object.assign(new Error("Das Netz antwortet gerade nicht."), { code: "deadline-exceeded" })), ms);
    });
    return Promise.race([Promise.resolve(versprechen), frist]).finally(() => window.clearTimeout(uhr));
  }

  // Eine Runde, die nur kurz wartet, weil sie im Hintergrund hinausgeht
  // (melde im Turnier), heisst im Protokoll nur dann «ohne Netz», wenn sie
  // länger als so lange gewartet hat.
  const SPAETER_MS = 2 * 60 * 1000;

  // Ein Fehler, der an der Verbindung liegt – nicht an den Regeln. Nur dann
  // wartet die Runde; was die Datenbank abweist, käme auch später nicht an.
  function istNetzfehler(fehler) {
    if (!imNetz()) return true;
    const code = String(fehler?.code || "");
    if (["unavailable", "deadline-exceeded", "cancelled"].includes(code)) return true;
    return /offline|network|failed to fetch|netzwerk|verbindung/i.test(String(fehler?.message || fehler || ""));
  }

  function wartende() {
    const liste = liesJson(WARTET_KEY, []);
    return Array.isArray(liste)
      ? liste.filter((r) => r && r.id && NACH_ID.has(r.spiel) && gueltigeKennung(r.spieler) && sauberName(r.name) && Number.isFinite(Number(r.punkte)))
      : [];
  }

  function meldeWartende() {
    try { window.dispatchEvent(new CustomEvent("mini-wartet", { detail: { anzahl: wartende().length } })); } catch { /* alt */ }
  }

  function merkeWartend(runde) {
    schreibe(WARTET_KEY, [...wartende(), runde].slice(-WARTET_MAX));
    meldeWartende();
  }

  function streicheWartend(id) {
    const rest = wartende().filter((r) => r.id !== id);
    schreibe(WARTET_KEY, rest.length ? rest : null);
    meldeWartende();
  }

  // Die Läufe der wartenden Runden, für die Anti-Cheat-Analyse
  // (laufProtokollieren): nur im Speicher dieser Seite, nach der ID der
  // Runde. Ein Lauf ist bis 12 KB gross – dreihundert davon passten nicht in
  // den localStorage. Ist die Seite weg, bevor die Runde hinausging, fehlt
  // eben ihr Lauf; die Runde selbst wartet weiter.
  const wartendeLaeufe = new Map();

  // Die Runde wartet; der Bestwert auf dem Gerät gilt gleich. sofort: Sie
  // wartet nicht auf das Netz, sondern geht gleich im Hintergrund hinaus
  // (melde, hintergrund).
  function ohneNetzMerken({ spiel, ich, wie, zahl, ms, sofort = false, lauf = null }) {
    const vorher = bestwert(spiel);
    const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
    if (lauf) wartendeLaeufe.set(id, lauf);
    merkeWartend({
      id,
      spiel,
      spieler: ich,
      name: wie,
      punkte: zahl,
      ms,
      zeitMs: Date.now(),
      quelle: (() => { try { return window.LernappLiveSpiel?.aktiv?.() ? "live" : new URLSearchParams(window.location.search).has("turnier") ? "turnier" : ""; } catch { return ""; } })(),
      ...(sofort ? { sofort: true } : {}),
    });
    zwischenspeicher = null;
    if (zahl > vorher) setzeBestwert(spiel, zahl, ich);
    return { offline: !sofort, gemerkt: true, rekord: zahl > vorher, punkte: Math.max(vorher, zahl), versuche: null, name: wie };
  }

  // Wohin eine Kennung inzwischen gezogen ist (cloud.js, umzug) – einmal je
  // Seite gefragt, nicht bei jeder Runde.
  const umzugZiele = new Map();

  let sendetGerade = null;
  function sendeWartende() {
    if (sendetGerade) return sendetGerade;
    if (!imNetz() || !cloud()?.speichere || !wartende().length) return Promise.resolve(0);
    sendetGerade = (async () => {
      const ziele = umzugZiele;
      // Wohin eine Kennung inzwischen gezogen ist (cloud.js, umzug).
      const zielVon = async (wer) => {
        if (!ziele.has(wer)) {
          let ziel = wer;
          const gesehen = new Set([wer]);
          for (let schritt = 0; schritt < 5 && cloud()?.umzug; schritt += 1) {
            const weiter = await cloud().umzug(ziel).catch(() => null);
            if (!weiter || gesehen.has(weiter.nach)) break;
            gesehen.add(weiter.nach);
            ziel = weiter.nach;
          }
          ziele.set(wer, ziel);
        }
        return ziele.get(wer);
      };
      let oben = 0;
      const laeufe = [];
      for (const runde of wartende()) {
        try {
          // Heisst das Gerät inzwischen anders (namenAendern), gilt der neue
          // Name – eine wartende Runde soll keinen neuen Eintrag unter dem
          // alten anlegen.
          const ich = kennungFallsDa();
          const wie = runde.spieler === ich && name() ? name() : runde.name;
          const ziel = await zielVon(runde.spieler);
          const ergebnis = await cloud().speichere({
            game: runde.spiel,
            spieler: ziel,
            name: wie,
            punkte: runde.punkte,
            ms: runde.ms,
            zeitMs: runde.zeitMs,
            offline: !runde.sofort || Date.now() - (Number(runde.zeitMs) || 0) > SPAETER_MS,
            quelle: runde.quelle || "",
          });
          streicheWartend(runde.id);
          oben += 1;
          laufProtokollieren(ergebnis?.runde, wartendeLaeufe.get(runde.id));
          wartendeLaeufe.delete(runde.id);
          // Eine neue Bestmarke: ihr Lauf gleich hinterher, wie in melde.
          // Bis Dezember 2026 tat das nur nachreichen – und das läuft je
          // Seite einmal, kurz nach dem Laden. Eine Runde im Turnier oder
          // im Wochencup (melde mit hintergrund) kommt aber immer hier
          // hinaus, meist nach jenem einen Mal: Ihr Lauf wartete auf dem
          // Gerät, bis irgendwann eine nächste Seite ihn nachreichte – wer
          // mit «Noch einmal» weiterspielte, stand mit seinem Rekord ohne
          // ▶ in der Hall of Fame.
          const lauf = ergebnis?.rekord ? laufZurRunde(runde) : null;
          if (lauf) laeufe.push(laufHinauf(lauf, ziel, ergebnis.name || wie));
        } catch (fehler) {
          // Wieder weg: Die übrigen warten weiter, in ihrer Reihenfolge.
          if (istNetzfehler(fehler)) break;
          // Abgewiesen – ein Spiel, das es nicht mehr gibt, eine Runde von
          // vor zu langer Zeit. Sie käme nie an.
          console.warn("Eine Runde ohne Netz kam nicht in die Liste", fehler);
          streicheWartend(runde.id);
          wartendeLaeufe.delete(runde.id);
        }
      }
      // Ein Lauf darf scheitern, ohne die Runden mitzunehmen (laufHinauf
      // fängt alles ab) – er wartet dann weiter auf dem Gerät.
      await Promise.all(laeufe);
      if (oben) {
        zwischenspeicher = null;
        abgleiche.clear();
        nachreichen();
        try { window.dispatchEvent(new CustomEvent("mini-hochgeladen", { detail: { anzahl: oben } })); } catch { /* alt */ }
      }
      return oben;
    })().finally(() => { sendetGerade = null; });
    return sendetGerade;
  }

  // Was das Gerät zuletzt von den Listen gesehen hat – je Spiel, das gefragt
  // wurde, die Einträge von damals.
  function merkeListen(spiele, daten) {
    const welche = new Set(spiele);
    const alt = liesJson(LISTEN_KEY, null);
    const behalten = Array.isArray(alt?.eintraege) ? alt.eintraege.filter((e) => !welche.has(e.game)) : [];
    schreibe(LISTEN_KEY, { ms: Date.now(), eintraege: [...behalten, ...daten] });
  }

  function gemerkteListen(spiele) {
    const alt = liesJson(LISTEN_KEY, null);
    if (!Array.isArray(alt?.eintraege)) return null;
    const welche = new Set(spiele);
    return alt.eintraege.filter((e) => e && welche.has(e.game));
  }

  // Die eigenen Runden, die noch warten, in einer Liste: So steht ohne Netz
  // schon da, was gespielt wurde – mit der besten Zahl und allen Runden.
  function mitWartenden(daten, spiele) {
    const runden = wartende().filter((r) => spiele.includes(r.spiel));
    if (!runden.length) return daten;
    const liste = daten.map((e) => ({ ...e }));
    const nachId = new Map(liste.map((e) => [e.id, e]));
    runden.forEach((r) => {
      const id = `${r.spiel}_${r.spieler}`;
      const da = nachId.get(id);
      if (da) {
        da.punkte = Math.max(Number(da.punkte) || 0, r.punkte);
        da.versuche = (Number(da.versuche) || 0) + 1;
        da.updatedAtMs = Math.max(Number(da.updatedAtMs) || 0, r.zeitMs);
        return;
      }
      const neu = { id, game: r.spiel, spieler: r.spieler, name: r.name, punkte: r.punkte, versuche: 1, erstesMs: r.zeitMs, spielMs: r.ms, updatedAtMs: r.zeitMs };
      liste.push(neu);
      nachId.set(id, neu);
    });
    return liste;
  }

  // Das Zeichen oben rechts: «Offline», solange das Netz fehlt, und danach,
  // solange Runden hinausgehen.
  function offlineZeichen(signal) {
    const zeichen = el("span", "ar-offline");
    zeichen.setAttribute("role", "status");
    const zeige = () => {
      const runden = wartende().length + (Number(window.LernappTurnier?.wartend?.()) || 0);
      const anzahl = runden + umbenennenWartet().length;
      const weg = !imNetz();
      zeichen.hidden = !weg && !anzahl;
      zeichen.classList.toggle("ist-weg", weg);
      zeichen.textContent = weg ? "Offline" : "Wird hochgeladen";
      const satz = runden
        ? `${runden === 1 ? "Eine Runde wartet" : `${runden} Runden warten`} darauf, in die Liste zu kommen.`
        : "Dein neuer Name wartet darauf, in die Listen zu kommen.";
      zeichen.title = weg
        ? `Ohne Netz – du kannst trotzdem spielen.${anzahl ? ` ${satz}` : ""} Sobald du wieder online bist, kommt alles hinein.`
        : satz;
    };
    ["online", "offline", "mini-wartet", "mini-hochgeladen"].forEach((typ) => window.addEventListener(typ, zeige, { signal }));
    zeige();
    return zeichen;
  }

  // ---------------------------------------------------------------------------
  // Ein Name, ein Spieler
  // ---------------------------------------------------------------------------
  /*
   * Wer denselben Namen auf dem Handy und am Tablet einträgt, ist ein
   * Spieler: In jeder Liste steht er einmal (verdichte), mit seinem besten
   * Ergebnis – und genau das ist auch seine Bestmarke (gleicheAb).
   *
   * Damit seine Runden auch in denselben Einträgen landen und nicht in
   * zweien, die nur die Anzeige zusammenhält, spielt jedes Gerät unter der
   * Kennung, die zu seinem Namen gehört: der, unter der am meisten gespielt
   * wurde. Bei Gleichstand die kleinere, damit jedes Gerät dieselbe wählt.
   * Die Wahl bleibt stehen: Gespielt wird ab dann nur noch unter ihr, ihre
   * Runden wachsen, die der anderen nicht mehr. Was unter den anderen schon
   * steht, führt der Adminbereich zusammen (admin.js, fuehreZusammen) – bis
   * dahin hält es die Anzeige zusammen.
   *
   * Nicht mitten in einem Turnier, einem Multiplayer oder beim Zuschauen:
   * Dort hängen Versuche und Plätze an der Kennung, mit der die Seite
   * begann. Gewechselt wird beim nächsten gewöhnlichen Spiel.
   */
  function stammVon(eintraege) {
    const runden = new Map();
    (eintraege || []).forEach((e) => {
      if (!gueltigeKennung(e?.spieler)) return;
      runden.set(e.spieler, (runden.get(e.spieler) || 0) + Math.max(1, Math.round(Number(e.versuche) || 1)));
    });
    let stamm = "";
    runden.forEach((anzahl, id) => {
      const bisher = runden.get(stamm) || 0;
      if (!stamm || anzahl > bisher || (anzahl === bisher && id < stamm)) stamm = id;
    });
    return stamm;
  }

  // Aus der Adresse und nicht aus turnier.js oder live-spiel.js: Die laden
  // erst nach dieser Datei, gefragt wird aber schon beim Aufbauen.
  function inTurnierOderLive() {
    try {
      const p = new URLSearchParams(window.location.search);
      return p.has("turnier") || p.has("live") || p.has("zuschauen") || p.has("mitschauen");
    } catch { return true; }
  }

  const stammGeprueft = new Map();   // Name → Promise

  /*
   * Wie die eigene Kennung heisst und unter welcher Kennung der Name spielt
   * (eigenenNamenPruefen, stammZumNamen), gilt zwölf Stunden: Bis November
   * 2026 fragte jede Spielseite beides neu – zwei Abfragen über alle Spiele,
   * zusammen oft hundert Dokumente und mehr, nur um zu hören, was sich fast
   * nie ändert. Gemerkt wird je Kennung und Name; ein neuer Name oder eine
   * neue Kennung fragt sofort.
   *
   * Was sich trotzdem ändern kann, kommt auf anderem Weg: ein Umzug
   * (folgeUmzug) wird auf jeder Seite nachgesehen – ein Dokument, und genau
   * er führt nach einem Zusammenführen im Adminbereich auf die neue Kennung,
   * auf der dann ohnehin neu gefragt wird. Ein Name, der anderswo geändert
   * wurde, steht im eigenen Eintrag (gleicheAb, meinErgebnis), in der Antwort
   * auf jede Runde (melde) und in den Listen der Startseite (uebernimmName).
   * Und hat der Adminbereich Einträge gelöscht oder zusammengeführt (der
   * Stempel in config/miniGames, cloud.js listenStand), gilt das Gemerkte
   * nicht mehr.
   */
  const GEPRUEFT_KEY = "mini.wer.geprueft";
  const GEPRUEFT_MS = 12 * 60 * 60 * 1000;
  function frischGeprueft() {
    const g = liesJson(GEPRUEFT_KEY, null);
    const alter = Date.now() - (Number(g?.ms) || 0);
    const stempel = Number(cloud()?.listenStand?.()) || 0;
    return Boolean(g && g.kennung === kennungFallsDa() && g.name === nameSchluessel(name())
      && alter >= 0 && alter < GEPRUEFT_MS && !(stempel > (Number(g.ms) || 0)));
  }
  function merkeGeprueft() {
    const ich = kennungFallsDa();
    if (!gueltigeKennung(ich) || !name()) return;
    // Nur, wenn beides wirklich eine Antwort bekam – ein Fehler ist keine.
    if (!eigenerNameGeprueft || !stammGeprueft.has(nameSchluessel(name()))) return;
    schreibe(GEPRUEFT_KEY, { kennung: ich, name: nameSchluessel(name()), ms: Date.now() });
  }

  function stammKennung(spiel = spielId()) {
    if (!name() || !cloud()?.unterNamen || inTurnierOderLive() || !imNetz()) return Promise.resolve(null);
    // Zuerst, ob die eigene Kennung umgezogen ist, und wie sie heute heisst:
    // Danach kann der Name ein anderer sein. Erst dann wird nach dem Namen
    // gesucht – mit dem alten fände das Gerät sonst Einträge, die es nicht
    // mehr sind, und spielte unter einer fremden Kennung weiter.
    return folgeUmzug().then(() => {
      if (frischGeprueft()) return null;
      return eigenenNamenPruefen().then(() => stammZumNamen(spiel)).then((stamm) => {
        merkeGeprueft();
        return stamm;
      });
    });
  }

  // Wie heisst die eigene Kennung heute? Einmal je Seite und Kennung gefragt
  // (cloud.js, vonKennung) – auch für Spiele, die das Gerät hier noch nie
  // gespielt hat (uebernimmName).
  let eigenerNameGeprueft = null;
  let eigenerNameFuer = "";
  function eigenenNamenPruefen() {
    const ich = kennungFallsDa();
    if (!gueltigeKennung(ich) || !name() || !cloud()?.vonKennung) return Promise.resolve(false);
    if (eigenerNameGeprueft && eigenerNameFuer === ich) return eigenerNameGeprueft;
    eigenerNameFuer = ich;
    eigenerNameGeprueft = Promise.resolve(cloud().vonKennung(ich))
      .then((liste) => uebernimmName(liste))
      .catch(() => {
        eigenerNameGeprueft = null;
        return false;
      });
    return eigenerNameGeprueft;
  }

  function stammZumNamen(spiel) {
    const wie = name();
    if (!wie) return Promise.resolve(null);
    const schluessel = nameSchluessel(wie);
    if (!stammGeprueft.has(schluessel)) {
      // Gefragt wird nach dem Namen, so wie er geschrieben ist – Firestore
      // vergleicht genau, und dieselbe Frage gibt in jedem Spiel dieselbe
      // Antwort. Steht er so nirgends, aber anders geschrieben in der Liste
      // dieses Spiels ("ELIN" für "Elin"), gilt die.
      stammGeprueft.set(schluessel, cloud().unterNamen(wie).then(async (genau) => {
        if (genau.length || !spiel) return genau;
        return (await alleErgebnisse([spiel]).catch(() => [])).filter((e) => nameSchluessel(e.name) === schluessel);
      }).then((eintraege) => {
        const stamm = stammVon(eintraege);
        // Inzwischen ein anderer Name: Dann gilt die Antwort nicht mehr.
        if (!stamm || nameSchluessel(name()) !== schluessel) return null;
        if (stamm !== kennungFallsDa()) setzeKennung(stamm);
        return stamm;
      }).catch(() => {
        stammGeprueft.delete(schluessel);
        return null;
      }));
    }
    return stammGeprueft.get(schluessel);
  }

  // Das Beste unter einem Namen in einer Liste, von allen Kennungen ausser
  // der genannten: { punkte, spieler } oder null.
  function bestesUnterNamen(eintraege, wie, ausser = "") {
    const schluessel = nameSchluessel(wie);
    let bestes = null;
    (eintraege || []).forEach((e) => {
      if (!e || e.spieler === ausser || nameSchluessel(e.name) !== schluessel) return;
      const punkte = Math.max(0, Math.round(Number(e.punkte) || 0));
      if (!bestes || punkte > bestes.punkte) bestes = { punkte, spieler: e.spieler };
    });
    return bestes;
  }

  function bestwerte() {
    try {
      const roh = JSON.parse(localStorage.getItem(BEST_KEY) || "{}");
      return roh && typeof roh === "object" ? roh : {};
    } catch { return {}; }
  }

  // Der eigene Bestwert in einem Spiel, so wie dieses Gerät ihn kennt –
  // geist.js stellt ihn als Bestmarke neben die Runde.
  function bestwert(spiel) {
    return Math.max(0, Math.round(Number(bestwerte()[spiel]) || 0));
  }

  /*
   * Was der Server über den eigenen Bestwert sagt, gilt – auch nach unten.
   *
   * Das Gerät merkt sich den Bestwert (mini.best), die Bestmarke daneben
   * (geist.js, mini.lauf) und gibt ihn jedem Spiel als Startstand mit. Löscht
   * der Admin einen Eintrag, stünde die alte Zahl sonst nach der nächsten
   * Runde wieder als "Bestwert" und als Bestmarke da – auf ewig, denn höher
   * als 10 000 Meter kommt nach einem Umbau niemand mehr. Deshalb fragt jede
   * Spielseite einmal nach dem einen Eintrag dieses Geräts (cloud.js,
   * meinErgebnis) und setzt den Bestwert auf das, was dort steht – oder auf
   * nichts, wenn dort nichts steht.
   *
   * Und nach dem, was unter demselben Namen von einem anderen Gerät dasteht:
   * Derselbe Name ist derselbe Spieler (stammKennung). Steht dort mehr, ist
   * das die Bestmarke – mit der Kennung, an der ihr Lauf hängt (geist.js).
   *
   * Ohne Namen gibt es keinen Eintrag, und ohne Netz keine Antwort: Dann
   * bleibt alles, wie es ist. Wer es wissen muss (geist.js, game-cloud.js),
   * bekommt den abgeglichenen Wert mit einem Ereignis "mini-bestwert".
   */
  const abgeglichen = new Map();   // spiel → { punkte, ms, spieler }
  const abgleiche = new Map();

  function setzeBestwert(spiel, punkte, spieler = "") {
    const zahl = Math.max(0, Math.round(Number(punkte) || 0));
    if (!spiel) return;
    const alle = bestwerte();
    if (zahl) alle[spiel] = zahl;
    else delete alle[spiel];
    try { localStorage.setItem(BEST_KEY, JSON.stringify(alle)); } catch { /* privater Modus */ }
    abgeglichen.set(spiel, { punkte: zahl, ms: Date.now(), spieler: zahl ? String(spieler || "") : "" });
    try { window.dispatchEvent(new CustomEvent("mini-bestwert", { detail: { spiel, punkte: zahl } })); } catch { /* alt */ }
  }

  // Im Turnier und im Multiplayer zeigt die Seite die ewige Liste gar nicht –
  // der Abgleich ist dort nur für den eigenen Bestwert da. Dafür liest er die
  // ganze Liste des Spiels; einmal in einer halben Stunde genügt.
  const ABGLEICH_KEY = "mini.abgleich";
  const ABGLEICH_TURNIER_MS = 30 * 60 * 1000;
  // Ausser der Adminbereich hat seither gelöscht (cloud.js, listenStand): Dann
  // ist der gemerkte Bestwert vielleicht keiner mehr. Bis Dezember 2026 stand
  // eine gelöschte Bestmarke im Wochencup bis zu einer halben Stunde weiter da.
  function kuerzlichAbgeglichen(spiel) {
    const wann = Number(liesJson(ABGLEICH_KEY, {})?.[spiel]) || 0;
    const stempel = Number(cloud()?.listenStand?.()) || 0;
    return Date.now() - wann < ABGLEICH_TURNIER_MS && !(stempel > wann);
  }
  function merkeAbgleich(spiel) {
    const alle = liesJson(ABGLEICH_KEY, {});
    schreibe(ABGLEICH_KEY, { ...alle, [spiel]: Date.now() });
  }

  function gleicheAb(spiel = spielId()) {
    if (!spiel || !name() || !cloud()?.meinErgebnis) return Promise.resolve(null);
    if (!abgleiche.has(spiel) && inTurnierOderLive() && kuerzlichAbgeglichen(spiel)) return Promise.resolve(bestwert(spiel) || null);
    if (!abgleiche.has(spiel)) {
      abgleiche.set(spiel, stammKennung(spiel)
        .then(async () => {
          const ich = kennungFallsDa();
          if (!gueltigeKennung(ich)) return null;
          const [meiner, liste] = await Promise.all([
            cloud().meinErgebnis(spiel, ich),
            alleErgebnisse([spiel]).catch(() => []),
          ]);
          // Heisst der eigene Eintrag inzwischen anders (ein anderes Gerät,
          // der Adminbereich), gilt sein Name – auch für die Bestmarke.
          uebernimmName([meiner, ...liste].filter(Boolean));
          const eigen = meiner ? meiner.punkte : 0;
          const fremd = bestesUnterNamen(liste, name(), ich);
          if (fremd && fremd.punkte > eigen) setzeBestwert(spiel, fremd.punkte, fremd.spieler);
          else setzeBestwert(spiel, eigen, ich);
          merkeAbgleich(spiel);
          return abgeglichen.get(spiel).punkte;
        })
        .catch(() => {
          abgleiche.delete(spiel);
          return null;
        }));
    }
    return abgleiche.get(spiel);
  }

  // Der abgeglichene Bestwert, wenn es auf dieser Seite schon einen gibt:
  // { punkte, ms, spieler } – wann der Server das gesagt hat, und unter
  // welcher Kennung die Zahl steht. Sonst null.
  const bestwertAbgeglichen = (spiel) => abgeglichen.get(spiel) || null;

  // Der Startstand für game-cloud.js: Was das Spiel für seinen eigenen
  // Vergleich braucht, und nichts weiter. Kein Spiel ohne Punktzahl und kein
  // Spiel, das hier gar nicht läuft, bekommt etwas.
  function startStand(leer) {
    const spiel = spielId();
    if (!spiel || !leer || !Array.isArray(leer.scores)) return null;
    const best = Math.max(0, Math.round(Number(bestwerte()[spiel]) || 0));
    return best ? { ...leer, runs: 0, scores: [best] } : null;
  }

  // ---------------------------------------------------------------------------
  // Die Spiele, die gerade offen sind
  // ---------------------------------------------------------------------------
  // Alle, die es gibt – die Reihenfolge ist die von SPIELE, damit die Liste
  // überall gleich aussieht.
  const alleSpiele = () => SPIELE.map((spiel) => spiel.id);

  // Und die, die offen sind: was der Adminbereich angehakt hat
  // (config/miniGames). Steht dort nichts, gelten alle – eine frische
  // Datenbank zeigt alles, statt nichts. Gefiltert wird gegen SPIELE, damit
  // ein Name, zu dem es keine Seite (mehr) gibt, keine Karte bekommt.
  let offenGemerkt = null;

  // Was zuletzt wirklich dastand, bleibt auf dem Gerät. Denn "nicht gelesen"
  // ist nicht dasselbe wie "nichts eingetragen": Die installierte App startet
  // auch ohne Netz, und Firestore hält hier nichts vor – nur die Dateien
  // liegen im Speicher des Service Workers. Ohne dieses Gedächtnis stünden
  // beim ersten Start ohne Netz wieder alle Spiele da, auch die
  // abgewählten. Im Zweifel gilt lieber die Wahl von gestern als gar keine.
  function gemerkteAuswahl() {
    try {
      const roh = JSON.parse(localStorage.getItem(OFFEN_KEY) || "null");
      return Array.isArray(roh) ? roh : null;
    } catch { return null; }
  }

  function merkeAuswahl(liste) {
    try { localStorage.setItem(OFFEN_KEY, JSON.stringify(liste)); } catch { /* privater Modus */ }
  }

  // Erst beim zweiten Mal richtig: Wer noch nie online war, hat nichts
  // gemerkt – dann gelten alle, wie bei einer frischen Datenbank.
  function ausGemerktem() {
    const gemerkt = gemerkteAuswahl();
    return gemerkt ? alleSpiele().filter((id) => gemerkt.includes(id)) : alleSpiele();
  }

  async function offeneSpiele() {
    if (offenGemerkt) return offenGemerkt;
    const wolke = cloud();
    // Kein Firestore auf der Seite: nichts merken, sonst überschriebe ein
    // Ladefehler die richtige Liste mit "alle".
    if (!wolke?.offeneSpiele) { offenGemerkt = ausGemerktem(); return offenGemerkt; }
    try {
      const gewaehlt = await wolke.offeneSpiele();
      // null heisst hier: gelesen, aber nichts eingetragen. Das ist eine
      // Antwort, kein Fehler – cloud.js wirft, wenn es nicht lesen konnte.
      offenGemerkt = gewaehlt === null || gewaehlt === undefined
        ? alleSpiele()
        : alleSpiele().filter((id) => gewaehlt.includes(id));
      merkeAuswahl(offenGemerkt);
    } catch (fehler) {
      console.warn("Die Liste der Spiele war nicht zu lesen", fehler);
      offenGemerkt = ausGemerktem();
    }
    return offenGemerkt;
  }

  // Welche Spiele zu zweit (und welche eigenen) auf der Startseite stehen
  // (config/miniGames, zweiSpieler). Ohne Netz gilt, was das Gerät zuletzt gesehen hat; nie
  // gesehen heisst: keines.
  const ZWEI_KEY = "arcade.zweiSpieler";
  async function zweiSpielerOffen() {
    let liste = null;
    try { liste = await mitFrist(cloud()?.offeneZweiSpieler?.() || Promise.resolve(null), 4000); } catch { liste = null; }
    if (Array.isArray(liste)) {
      const bekannt = liste.filter((id) => OHNE_LISTE.has(id));
      schreibe(ZWEI_KEY, JSON.stringify(bekannt));
      return bekannt;
    }
    const gemerkt = liesJson(ZWEI_KEY, []);
    return Array.isArray(gemerkt) ? gemerkt.filter((id) => OHNE_LISTE.has(id)) : [];
  }

  function titel(id) {
    return OHNE_LISTE.get(id)?.titel || hs()?.titel?.(id) || id;
  }

  function einheit(id) {
    return hs()?.spiel?.(id)?.einheit || "Punkte";
  }

  // ---------------------------------------------------------------------------
  // Die Ergebnisse
  // ---------------------------------------------------------------------------
  // Gefragt wird je Spiel: cloud.js stellt eine Abfrage je Spiel (ohne
  // Sortierung, die bräuchte einen zusammengesetzten Index) und legt die
  // Antworten zusammen. Sortiert wird hier.
  //
  // Was gelesen ist, gilt eine Minute: Wer eine Runde nach der anderen
  // spielt, braucht die Liste nicht bei jeder Runde neu – die eigene Runde
  // trägt die Seite selbst ein (trageEin), mit dem, was der Server dazu
  // gesagt hat. Was andere inzwischen gespielt haben, kommt spätestens nach
  // der Minute oder auf der nächsten Seite.
  let zwischenspeicher = null;
  let zwischenspeicherMs = 0;
  let zwischenspeicherFuer = "";
  const FRISCH_MS = 60000;

  async function alleErgebnisse(spiele, { neu = false } = {}) {
    const schluessel = spiele.join(",");
    // Der Zwischenspeicher gilt nur für dieselbe Frage: Kommt ein Spiel dazu,
    // wäre eine Antwort von vorhin eine falsche.
    if (!neu && zwischenspeicher && zwischenspeicherFuer === schluessel
      && Date.now() - zwischenspeicherMs < FRISCH_MS) return zwischenspeicher;
    // Ohne Netz, oder wenn der Server nicht antwortet: was das Gerät zuletzt
    // gesehen hat (Ohne Netz, gemerkteListen). Hat es noch nie etwas
    // gesehen, gilt der Fehler – ausser ohne Netz, dann stehen wenigstens die
    // eigenen Runden da.
    let daten;
    if (!imNetz()) {
      daten = gemerkteListen(spiele) || [];
    } else {
      try {
        daten = await (cloud()?.ergebnisse?.(spiele) || Promise.resolve([]));
        if (Array.isArray(daten)) merkeListen(spiele, daten);
      } catch (fehler) {
        daten = gemerkteListen(spiele);
        if (!daten) throw fehler;
      }
    }
    zwischenspeicher = mitWartenden(Array.isArray(daten) ? daten : [], spiele);
    zwischenspeicherMs = Date.now();
    zwischenspeicherFuer = schluessel;
    return zwischenspeicher;
  }

  // Die eigene Runde in den Zwischenspeicher – so, wie der Server sie eben
  // eingetragen hat (cloud.js, speichere: Bestwert, Versuche, Name). Die Liste
  // nach der Runde ist damit richtig, ohne sie noch einmal zu lesen; bis
  // November 2026 las jede Runde sie zweimal ganz.
  function trageEin(spiel, ich, ergebnis, ms = 0) {
    if (!zwischenspeicher || !zwischenspeicherFuer.split(",").includes(spiel) || !ergebnis) return;
    const id = `${spiel}_${ich}`;
    const jetzt = Date.now();
    const da = zwischenspeicher.find((e) => e.id === id);
    if (da) {
      Object.assign(da, {
        punkte: Math.max(Number(da.punkte) || 0, Number(ergebnis.punkte) || 0),
        versuche: Number(ergebnis.versuche) || (Number(da.versuche) || 0) + 1,
        name: ergebnis.name || da.name,
        spielMs: (Number(da.spielMs) || 0) + (Number(ms) || 0),
        updatedAtMs: jetzt,
      });
      return;
    }
    zwischenspeicher.push({
      id, game: spiel, spieler: ich, name: ergebnis.name || name(), punkte: Number(ergebnis.punkte) || 0,
      versuche: Number(ergebnis.versuche) || 1, erstesMs: jetzt, spielMs: Number(ms) || 0, updatedAtMs: jetzt,
    });
  }

  // Ein Ergebnis je Person und Spiel – genauso, wie die Bestenliste der Gruppe
  // in der App eine Zeile je Kind zeigt. Wer denselben Namen auf zwei Geräten
  // einträgt, steht trotzdem einmal da: Es zählt sein bestes Ergebnis, und
  // seine Runden zählen zusammen.
  //
  // Die Kennung der Zeile ist die des besten Ergebnisses: An ihr hängt der
  // Lauf, der zu dieser Zahl gehört (geister, ansehbareLaeufe, geist.js).
  function verdichte(eintraege) {
    const nachName = new Map();
    // Wer bin ich in dieser Liste? (werIch)
    const ich = werIch();
    eintraege.forEach((roh) => {
      const schluessel = sauberName(roh.name).toLocaleLowerCase("de");
      if (!schluessel) return;
      const eintrag = {
        ...roh,
        eigen: ich(roh.spieler, roh.name),
      };
      const bisher = nachName.get(schluessel);
      if (!bisher) {
        nachName.set(schluessel, { ...eintrag, name: sauberName(eintrag.name) });
        return;
      }
      if ((Number(eintrag.punkte) || 0) > (Number(bisher.punkte) || 0)) {
        bisher.punkte = Number(eintrag.punkte) || 0;
        bisher.updatedAtMs = Number(eintrag.updatedAtMs) || 0;
        bisher.name = sauberName(eintrag.name);
        bisher.spieler = eintrag.spieler;
        bisher.id = eintrag.id;
      }
      bisher.versuche = (Number(bisher.versuche) || 0) + (Number(eintrag.versuche) || 0);
      // Die eigene Zeile bleibt die eigene, auch wenn das bessere Ergebnis von
      // einem anderen Gerät desselben Namens kommt.
      bisher.eigen = bisher.eigen || eintrag.eigen;
    });
    return [...nachName.values()];
  }

  // Im Turnier und im Wochencup steht in den Listen nur, wer eine Runde fertig
  // gespielt und dabei Punkte gemacht hat. Ein Versuch zählt dort aber, sobald
  // die Runde beginnt (turnier.js, rundeBeginnt – cloud.js, turnierVersuch legt
  // den Eintrag dann mit 0 Punkten an): Sonst liesse sich dieselbe Aufgabe
  // beliebig oft neu beginnen, bis sie passt. Wer nur kurz hineinschaut, die
  // Runde nicht zu Ende spielt oder 0 Punkte macht, hat darum einen Eintrag,
  // aber kein Ergebnis – und steht in keiner Liste, auch nicht, solange er
  // seine erste Runde spielt («spielt gerade» kommt von anderswo: turnier.js,
  // spielen). Der Versuch selbst bleibt gezählt (meinTurnierEintrag liest den
  // Eintrag direkt).
  //
  // Bis Dezember 2026 stand so ein Eintrag eine halbe Stunde lang mit 0 da, und
  // eine 0 als Ergebnis für immer.
  //
  // Einen Eintrag aus einem Turnier erkennt man an offen (true oder false); die
  // der Hall of Fame haben das Feld nicht.
  const ohneErgebnis = (e) => typeof e?.offen === "boolean" && !((Number(e.punkte) || 0) > 0);

  // Die Rangfolge eines Spiels. Gleiche Punktzahl heisst gleicher Platz – und
  // der nächste überspringt so viele Plätze, wie sich geteilt haben. Wer
  // früher dort war, steht bei Gleichstand oben: Die Zahl war zuerst da.
  function rangliste(eintraege) {
    const liste = verdichte(eintraege.filter((e) => !ohneErgebnis(e))).sort((a, b) =>
      (Number(b.punkte) || 0) - (Number(a.punkte) || 0)
      || (Number(a.updatedAtMs) || 0) - (Number(b.updatedAtMs) || 0)
      || a.name.localeCompare(b.name, "de"));

    let platz = 0;
    let vorher = null;
    liste.forEach((eintrag, index) => {
      if (!vorher || (Number(eintrag.punkte) || 0) !== (Number(vorher.punkte) || 0)) platz = index + 1;
      eintrag.platz = platz;
      vorher = eintrag;
    });
    return liste;
  }

  // Für ein einzelnes Spiel wird auch nur nach diesem gefragt. Auf einer
  // Spielseite interessiert keine andere Liste – und die Seite muss nicht
  // erst wissen, welche Spiele offen sind, um ihre eigene zu zeigen.
  async function listeFuer(spiel, optionen = {}) {
    const alle = await alleErgebnisse([spiel], optionen);
    return rangliste(alle);
  }

  // Wie lange eine Runde gedauert hat: vom Start (game-shell.js, setPhase
  // "play") bis zum Ergebnis (showResult). Gemeldet wird die Dauer mit der
  // Runde und dort zur Spielzeit des Eintrags gezählt (cloud.js, speichere) –
  // auch wenn der Name erst nach der Runde eingetippt wird, zählt nur die
  // Runde selbst.
  let rundeSeit = 0;
  let rundeMs = 0;
  function rundeBeginnt() {
    rundeSeit = Date.now();
    rundeMs = 0;
  }
  function rundeEndet() {
    if (rundeSeit) rundeMs = Date.now() - rundeSeit;
    rundeSeit = 0;
  }

  // Eine Runde ist zu Ende. Geschrieben wird immer beides: die Punktzahl, wenn
  // sie besser ist als die bisherige, und ein Versuch mehr. Ohne Namen wird
  // noch nichts geschrieben – dann steht erst das Feld da, und der Eintrag
  // entsteht, wenn jemand ihn haben will.
  //
  // hintergrund: Die Runde wartet auf nichts – sie kommt in die Reihe der
  // wartenden Runden und geht von dort hinaus (sendeWartende). So im Turnier:
  // Dort steht die ewige Liste gar nicht da, und das Spiel soll nicht auf
  // eine Datenbank warten, die im Keller gerade nicht antwortet. Ohne die
  // ganze Liste danach noch einmal zu lesen.
  //
  // Solange eine Meldung unterwegs ist, lädt pwa.js keine neue Fassung
  // (speichertGerade): Eine Runde, die nicht im Hintergrund geht, steht vor
  // der Antwort nirgends auf dem Gerät.
  let meldungenUnterwegs = 0;
  async function melde(...args) {
    meldungenUnterwegs += 1;
    try { return await meldeJetzt(...args); } finally { meldungenUnterwegs -= 1; }
  }
  async function meldeJetzt(spiel, punkte, geist = null, { hintergrund = false } = {}) {
    const wie = name();
    if (!wie) return null;
    // Erst die Kennung, die zu diesem Namen gehört: Wer ihn eben zum ersten
    // Mal eingetippt hat, hat vielleicht auf einem anderen Gerät schon
    // gespielt – dann gehört die Runde zu dessen Einträgen. Ohne Netz gilt
    // die, die das Gerät hat.
    await stammKennung(spiel);
    const zahl = Math.max(0, Math.round(Number(punkte) || 0));
    const ich = kennung();
    // Der Lauf steht auf dem Gerät, bevor etwas ans Netz geht: Ist die Seite
    // weg, bevor er oben ist, holt ihn die nächste nach (nachreichen).
    const lauf = geist?.bahn && zahl > 0 && geist.bahn.length <= (cloud()?.BAHN_MAX || 12000)
      ? { spiel, spieler: ich, name: wie, punkte: zahl, level: String(geist.level || ""), bahn: geist.bahn }
      : null;
    if (lauf) merkeAusstehend(lauf);
    // Die Dauer gilt einmal: Eine zweite Meldung derselben Runde zählt keine
    // Zeit mehr dazu.
    const ms = rundeMs;
    rundeMs = 0;
    if (hintergrund) {
      const gemerkt = ohneNetzMerken({ spiel, ich, wie, zahl, ms, sofort: true, lauf });
      sendeWartende();
      return gemerkt;
    }
    // Ohne Netz wartet die Runde auf dem Gerät (Ohne Netz) – auch wenn das
    // Netz erst beim Eintragen wegbricht. Was zuerst wartet, geht zuerst:
    // Warten noch Runden von vorher, gehen erst sie hinaus.
    if (imNetz() && wartende().length) await sendeWartende();
    if (!imNetz() || wartende().length) return ohneNetzMerken({ spiel, ich, wie, zahl, ms, lauf });
    let ergebnis;
    try {
      ergebnis = await cloud()?.speichere?.({ game: spiel, spieler: ich, name: wie, punkte: zahl, ms });
    } catch (fehler) {
      if (!istNetzfehler(fehler)) throw fehler;
      return ohneNetzMerken({ spiel, ich, wie, zahl, ms, lauf });
    }
    if (!ergebnis) {
      zwischenspeicher = null;
      return null;
    }
    trageEin(spiel, ich, ergebnis, ms);
    laufProtokollieren(ergebnis.runde, lauf);
    // Der Eintrag behält seinen Namen (cloud.js, speichere). Heisst er anders
    // als das Gerät, hat sich der Spieler anderswo umbenannt: Dann gilt der.
    if (ergebnis.name) uebernimmName([{ spieler: ich, name: ergebnis.name, updatedAtMs: Date.now() }]);

    // Und, wenn das Spiel eine Aufzeichnung mitgibt: der Lauf selbst. Nur
    // beim Rekord – sonst ersetzte ein schwächerer Lauf den Geist, den die
    // anderen neben sich laufen sehen. Und nur nach der Punktzahl: Ein Geist
    // ohne Zeile in der Bestenliste gehörte zu niemandem. Aber gleich danach,
    // nicht erst nach der Liste unten – jede Anfrage dazwischen ist ein
    // Augenblick, in dem die Seite schon zu sein kann (im Turnier zurück zur
    // Übersicht, im Multiplayer die nächste Runde).
    //
    // Er darf scheitern, ohne die Runde mitzunehmen. Die Zahl ist das
    // Versprechen, die Aufzeichnung die Zugabe.
    const hoch = ergebnis.rekord && lauf ? laufHinauf(lauf) : Promise.resolve(false);
    // Steht für diese Kennung schon mehr da, braucht es den Lauf nie.
    if (lauf && !ergebnis.rekord && ergebnis.punkte > zahl) streicheAusstehend(lauf);
    // Der Bestwert kommt vom Server zurück, nicht aus der eben gespielten
    // Runde: Er weiss, was vorher schon dastand – und was nicht mehr. Dazu,
    // was unter demselben Namen von einem anderen Gerät dasteht: Ein Rekord
    // ist nur, was auch das schlägt. Die Liste dafür ist die, die die Seite
    // schon hat, mit dieser Runde darin (trageEin) – neu gelesen nur, wenn
    // sie älter als eine Minute ist.
    const fremd = bestesUnterNamen(await alleErgebnisse([spiel]).catch(() => []), name() || wie, ich);
    if (fremd && fremd.punkte > ergebnis.punkte) setzeBestwert(spiel, fremd.punkte, fremd.spieler);
    else setzeBestwert(spiel, ergebnis.punkte, ich);
    await hoch;
    return { ...ergebnis, rekord: ergebnis.rekord && !(fremd && fremd.punkte >= zahl) };
  }

  // ---------------------------------------------------------------------------
  // Läufe nachreichen
  // ---------------------------------------------------------------------------
  /*
   * Zu jeder Bestmarke gehört ihr Lauf – sonst fehlt in der Hall of Fame der
   * ▶. melde lädt ihn gleich nach der Punktzahl hoch, und trotzdem kann die
   * Seite schneller weg sein: Im Turnier geht es nach der Runde sofort
   * zurück zur Übersicht, im Multiplayer kommt die nächste Runde, auf dem
   * Handy wird die App weggewischt. Die Punktzahl ist dann oben, der Lauf
   * nicht.
   *
   * Deshalb steht er vorher auf dem Gerät (AUSSTEHEND_KEY) und wird erst
   * gestrichen, wenn er angekommen ist. Was liegen bleibt, holt die nächste
   * Seite nach (nachreichen). Dazu die besten Läufe, die geist.js ohnehin auf
   * dem Gerät behält (LAUF_KEY – auch die der anderen Namen auf diesem
   * Gerät): So bekommen auch Bestmarken ihren Lauf, die vor dieser Regel
   * ohne ihn geblieben sind.
   *
   * Zu welchem Eintrag ein Lauf gehört, sagt seine Zahl: derselbe Name (oder
   * dieselbe Kennung) und genau diese Punkte. So findet er seinen Eintrag
   * auch, wenn der Adminbereich ihn unter eine andere Kennung zusammengeführt
   * hat. Ein Lauf, den ein besserer überholt hat, wird nicht mehr gebraucht.
   */
  const AUSSTEHEND_KEY = "mini.ausstehend";
  const NACHREICHEN_MS = 2500;
  const AUSSTEHEND_MAX = 24;
  // Welche Läufe aus LAUF_KEY schon nachgesehen sind: "spiel|name" → Punkte.
  const NACHGESEHEN_KEY = "mini.lauf.nachgesehen";
  const laufSchluessel = (lauf) => `${lauf.spiel}|${nameSchluessel(lauf.name)}`;

  function ausstehende() {
    const liste = liesJson(AUSSTEHEND_KEY, []);
    return Array.isArray(liste)
      ? liste.filter((l) => l && typeof l.spiel === "string" && typeof l.bahn === "string" && l.bahn && l.punkte > 0 && sauberName(l.name))
      : [];
  }

  // Je Spiel und Name der beste – ein schwächerer Lauf verdrängt keinen
  // besseren, der noch nicht oben ist.
  function merkeAusstehend(lauf) {
    const alle = ausstehende();
    const da = alle.find((l) => laufSchluessel(l) === laufSchluessel(lauf));
    if (da && da.punkte >= lauf.punkte) return;
    schreibe(AUSSTEHEND_KEY, [lauf, ...alle.filter((l) => l !== da)].slice(0, AUSSTEHEND_MAX));
  }

  // Der wartende Lauf zu einer Runde, die eben in die Liste kam (sendeWartende):
  // dasselbe Spiel, dieselbe Zahl, dasselbe Gerät oder derselbe Name.
  function laufZurRunde(runde) {
    return ausstehende().find((l) => l.spiel === runde.spiel && l.punkte === runde.punkte
      && (l.spieler === runde.spieler || nameSchluessel(l.name) === nameSchluessel(runde.name))) || null;
  }

  function streicheAusstehend(lauf) {
    const alle = ausstehende();
    const rest = alle.filter((l) => !(laufSchluessel(l) === laufSchluessel(lauf) && l.punkte <= lauf.punkte));
    if (rest.length !== alle.length) schreibe(AUSSTEHEND_KEY, rest.length ? rest : null);
  }

  /*
   * Jeder Lauf, nicht nur der beste: für die Anti-Cheat-Analyse
   * (scripts/anti-cheat.mjs), in miniLaeufe neben der Runde, zu der er
   * gehört (cloud.js, speichereLauf). runde ist die Runde, wie speichere sie
   * ins Protokoll schrieb – ohne sie (kein Protokoll, ein älteres cloud.js)
   * geht nichts hinaus. Niemand wartet darauf, und ein Fehler bleibt in der
   * Konsole: Die Runde zählt so oder so.
   */
  function laufProtokollieren(runde, lauf) {
    if (!runde || !lauf?.bahn || !cloud()?.speichereLauf) return;
    Promise.resolve()
      .then(() => cloud().speichereLauf(runde, lauf))
      .catch((fehler) => console.warn("Der Lauf für die Analyse ist nicht angekommen", fehler));
  }

  async function laufHinauf(lauf, spieler = lauf.spieler, wie = lauf.name) {
    try {
      const oben = await cloud()?.speichereGeist?.({
        game: lauf.spiel, spieler, name: wie, punkte: lauf.punkte, level: lauf.level, bahn: lauf.bahn,
      });
      if (oben) streicheAusstehend(lauf);
      return Boolean(oben);
    } catch (fehler) {
      console.warn("Die Aufzeichnung ist nicht angekommen", fehler);
      return false;
    }
  }

  // Was es nachzusehen gibt: die ausstehenden Läufe und die besten auf dem
  // Gerät, je Spiel und Name nur der beste.
  function nachzusehen() {
    const gesehen = liesJson(NACHGESEHEN_KEY, {});
    const liste = ausstehende();
    const vomGeraet = (wie, id, laeufe) => Object.entries(laeufe || {}).forEach(([spiel, l]) => {
      const punkte = Math.round(Number(l?.punkte) || 0);
      if (!sauberName(wie) || !(punkte > 0) || typeof l?.bahn !== "string" || !l.bahn) return;
      const lauf = { spiel, spieler: id || "", name: wie, punkte, level: String(l.level || "t1"), bahn: l.bahn, vomGeraet: true };
      if (gesehen[laufSchluessel(lauf)] === punkte) return;
      liste.push(lauf);
    });
    vomGeraet(name(), kennungFallsDa(), liesJson(LAUF_KEY, {}));
    bekannteNamen().forEach((e) => vomGeraet(e.name, e.id, e.lauf));
    const bester = new Map();
    liste.forEach((l) => {
      const da = bester.get(laufSchluessel(l));
      if (!da || l.punkte > da.punkte) bester.set(laufSchluessel(l), l);
    });
    return [...bester.values()];
  }

  // Erledigt: gestrichen, und ein Lauf vom Gerät als nachgesehen vermerkt –
  // er wird erst wieder gefragt, wenn er besser geworden ist.
  function erledigt(lauf) {
    streicheAusstehend(lauf);
    if (!lauf.vomGeraet) return;
    const gesehen = liesJson(NACHGESEHEN_KEY, {});
    gesehen[laufSchluessel(lauf)] = lauf.punkte;
    schreibe(NACHGESEHEN_KEY, gesehen);
  }

  let nachgereicht = null;
  function nachreichen() {
    if (!nachgereicht) nachgereicht = reicheNach().catch((fehler) => console.warn("Läufe nachreichen ging nicht", fehler));
    return nachgereicht;
  }

  // Gefragt wird nach dem Namen (eine Abfrage, alle Spiele) und nach dem
  // Eintrag der Kennung – nicht nach ganzen Listen.
  //
  // Bis November 2026 fragte das nach jeder neuen Bestmarke auf der nächsten
  // Seite nach allen Einträgen unter dem Namen, in allen Spielen (unterNamen)
  // – oft hundert Dokumente für eine Frage nach einem. Jetzt zuerst der
  // Eintrag der Kennung (ein Dokument), und nur, wenn der Lauf nicht zu ihm
  // gehört, die Liste dieses einen Spiels, so wie die Seite sie ohnehin hat
  // (listeDesSpiels).
  async function reicheNach() {
    const c = cloud();
    if (!c?.speichereGeist || !c?.geister || !c?.meinErgebnis) return 0;
    let hinauf = 0;
    for (const lauf of nachzusehen()) {
      const art = ansehArt(lauf.spiel);
      // Aus einer älteren Fassung des Spiels liesse er sich nicht abspielen.
      if (!art || !passtFassung(lauf.spiel, lauf.level) || !abspielbar(lauf.bahn, art) || lauf.bahn.length > (c.BAHN_MAX || 12000)) {
        erledigt(lauf);
        continue;
      }
      const mitKennung = gueltigeKennung(lauf.spieler) ? await Promise.resolve(c.meinErgebnis(lauf.spiel, lauf.spieler)).catch(() => undefined) : null;
      if (mitKennung === undefined) continue;
      let seine = mitKennung && mitKennung.punkte === lauf.punkte ? [mitKennung] : null;
      if (!seine) {
        const liste = await listeDesSpiels(lauf.spiel);
        if (!Array.isArray(liste)) continue;
        seine = [...liste.filter((e) => nameSchluessel(e.name) === nameSchluessel(lauf.name)), ...(mitKennung ? [mitKennung] : [])];
      }
      seine = seine.filter((e) => e?.game === lauf.spiel);
      const eintrag = seine.find((e) => e.spieler === lauf.spieler && e.punkte === lauf.punkte)
        || seine.find((e) => e.punkte === lauf.punkte);
      if (!eintrag) {
        // Überholt (unter diesem Namen steht schon mehr) – oder ein Lauf vom
        // Gerät, der nie in eine Liste kam: Beide braucht es nicht mehr.
        if (lauf.vomGeraet || seine.some((e) => e.punkte > lauf.punkte)) erledigt(lauf);
        continue;
      }
      const [oben] = await Promise.resolve(c.geister(lauf.spiel, [eintrag.spieler])).catch(() => []);
      const fehlt = !oben?.bahn || oben.punkte < lauf.punkte
        || (oben.punkte === lauf.punkte && (!passtFassung(lauf.spiel, oben.level) || !abspielbar(oben.bahn, art)));
      if (!fehlt) {
        erledigt(lauf);
        continue;
      }
      if (await laufHinauf(lauf, eintrag.spieler, eintrag.name)) {
        erledigt(lauf);
        hinauf += 1;
      }
    }
    return hinauf;
  }

  // Die Liste eines Spiels: aus dem, was die Seite schon hat (die Startseite
  // alle Spiele), sonst gefragt – oder null, wenn sie nicht zu haben ist.
  function listeDesSpiels(spiel) {
    if (zwischenspeicher && zwischenspeicherFuer.split(",").includes(spiel) && Date.now() - zwischenspeicherMs < FRISCH_MS) {
      return Promise.resolve(zwischenspeicher.filter((e) => e.game === spiel));
    }
    return alleErgebnisse([spiel]).catch(() => null);
  }

  // Ob sich eine Aufzeichnung abspielen lässt: mit Weg (oder Zügen) und, wo
  // die Welt jedes Mal neu gewürfelt wird, mit ihrer Saat (geist.js,
  // ansehbar – das hier geladen ist, steht auf der Startseite nicht).
  function abspielbar(bahn, art) {
    let d = null;
    try { d = JSON.parse(bahn); } catch { return false; }
    if (!art.fest && !Number.isInteger(d?.s)) return false;
    // Der Ort als Liste (bis v 2) oder als Text (v 4, geist.js alsText).
    return art.zuege ? (Array.isArray(d?.z?.t) || typeof d?.z?.t === "string") && d.z.t.length > 0 : Array.isArray(d?.a) || (typeof d?.a === "string" && d.a.length > 0);
  }

  /*
   * Die Läufe aus der Hall of Fame, die sich abspielen lassen – zu den
   * genannten Kennungen, je Kennung höchstens einer (der beste, den es von
   * ihr gibt): { spieler, name, punkte, level, bahn }. Wer keinen hat, fehlt.
   * Der Adminbereich braucht dazu die Punkte des Laufs (admin.js,
   * ansehenKnopf); die Listen hier nur, ob es ihn gibt (ansehbareLaeufe).
   */
  // punkte: je Kennung die Zahl aus der Liste – dann liest cloud.js einen
  // Lauf nur einmal (geister).
  async function abspielbareLaeufe(spiel, kennungen, { punkte = null } = {}) {
    const art = ansehArt(spiel);
    const wer = [...new Set((kennungen || []).filter(Boolean))];
    if (!art || !wer.length || !cloud()?.geister) return [];
    // cloud.js liest höchstens 25 auf einmal.
    const pakete = [];
    for (let i = 0; i < wer.length; i += 25) pakete.push(wer.slice(i, i + 25));
    const gefunden = await Promise.all(pakete.map((paket) => Promise.resolve(cloud().geister(spiel, paket, fassungsFrage(spiel), { punkte })).catch(() => [])));
    return gefunden.flat().filter((g) => g && passtFassung(spiel, g.level) && abspielbar(g.bahn, art));
  }

  /*
   * Welche Einträge einer Liste einen Lauf hinterlegt haben, den man
   * anschauen kann – aus der Hall of Fame oder, mit aus, aus einem Turnier.
   * Gefragt wird nach denen, die übergeben werden (die Listen fragen nach
   * denen, die gerade dastehen). Gibt die Adressen zurück: Kennung des
   * Spielers → Weg zum Zuschauen.
   */
  //
  // Ein ▶ nur, wo der Lauf genau die Punkte hat, die in der Liste stehen –
  // sonst zeigte das Replay eine andere Zahl als die Liste daneben (im
  // Turnier: cloud.js, turnierLauf). turnier ist das Turnier zu aus.
  async function ansehbareLaeufe(spiel, liste, { aus = "", turnier = null } = {}) {
    const art = ansehArt(spiel);
    const raus = new Map();
    if (!art || !cloud()) return raus;
    const wer = [...new Set((liste || []).filter((e) => e.spieler && e.punkte > 0).map((e) => e.spieler))];
    if (!wer.length) return raus;
    const punkte = Object.fromEntries((liste || []).filter((e) => e.spieler).map((e) => [e.spieler, Number(e.punkte) || 0]));
    let gefunden = [];
    try {
      if (aus) {
        const t = { ...(turnier || {}), id: aus };
        gefunden = (await Promise.all(wer.map((spieler) => Promise.resolve(cloud().turnierLauf
          ? cloud().turnierLauf(t, spiel, spieler, { punkte: punkte[spieler], level: fassungsFrage(spiel) })
          : null).catch(() => null))))
          .filter((g) => g && passtFassung(spiel, g.level));
      } else {
        gefunden = (await abspielbareLaeufe(spiel, wer, { punkte })).filter((g) => g.punkte === punkte[g.spieler]);
      }
    } catch { return raus; }
    gefunden.forEach((g) => {
      if (!abspielbar(g.bahn, art)) return;
      raus.set(g.spieler, `${spielLink(spiel)}?zuschauen=${encodeURIComponent(g.spieler)}${aus ? `&aus=${encodeURIComponent(aus)}` : ""}`);
    });
    return raus;
  }

  /*
   * Der ▶ neben jedem, dessen besten Lauf es gibt – für eine Liste, die
   * aufklappt. Gefragt wird nach denen, die gerade dastehen (gezeigt): erst
   * die ersten drei, mit «Ganze Liste» die übrigen, jeder nur einmal. Was
   * ankommt, zeichnet die Liste neu (neu).
   *
   *   const ansehen = ansehenFuer(spiel, gezeigt, neu, { aus });
   *   listeBauen(liste, spiel, { ansehen });   ansehen(eintrag) → Adresse
   *   ansehen.frage();                         nach dem Zeichnen
   */
  function ansehenFuer(spiel, gezeigt, neu, { aus = "", turnier = null } = {}) {
    const laeufe = new Map();
    const gefragt = new Set();
    const ansehen = (eintrag) => laeufe.get(eintrag.spieler) || null;
    ansehen.frage = () => {
      if (!ansehArt(spiel)) return;
      const offen = (gezeigt() || []).filter((e) => e.spieler && !gefragt.has(e.spieler));
      if (!offen.length) return;
      offen.forEach((e) => gefragt.add(e.spieler));
      ansehbareLaeufe(spiel, offen, { aus, turnier }).then((gefunden) => {
        if (!gefunden.size) return;
        gefunden.forEach((weg, spieler) => laeufe.set(spieler, weg));
        neu();
      });
    };
    return ansehen;
  }

  /*
   * Die Geister der Besten eines Spiels.
   *
   * Gefragt wird nach ein paar mehr, als gebraucht werden: Wer ganz oben
   * steht, hat vielleicht noch keine Aufzeichnung – aus einer Runde von
   * früher, oder weil er von einem Gerät kam, das unter demselben Namen ein
   * zweites ist (verdichte fasst nach Namen zusammen, die Aufzeichnung hängt
   * am Gerät). Dann rückt der nächste nach, statt dass ein Platz leer bleibt.
   */
  async function geister(spiel, { anzahl = 3, level = "" } = {}) {
    if (!spiel || !cloud()?.geister) return [];
    const liste = await listeFuer(spiel).catch(() => []);
    const oben = liste.slice(0, anzahl + 3).filter((eintrag) => eintrag.spieler);
    if (!oben.length) return [];
    const gefunden = await cloud().geister(spiel, oben.map((e) => e.spieler), level, { punkte: Object.fromEntries(oben.map((e) => [e.spieler, Number(e.punkte) || 0])) });
    const nachSpieler = new Map(gefunden.map((g) => [g.spieler, g]));
    const raus = [];
    for (const eintrag of oben) {
      const geist = nachSpieler.get(eintrag.spieler);
      if (!geist) continue;
      raus.push({ ...geist, platz: eintrag.platz, eigen: Boolean(eintrag.eigen) });
      if (raus.length >= anzahl) break;
    }
    return raus;
  }

  // ---------------------------------------------------------------------------
  // Bausteine
  // ---------------------------------------------------------------------------
  function el(tag, klasse, text) {
    const knoten = document.createElement(tag);
    if (klasse) knoten.className = klasse;
    if (text !== undefined) knoten.textContent = text;
    return knoten;
  }

  function knopf(text, klasse, beiKlick) {
    const node = el("button", `mini-knopf ${klasse || ""}`.trim(), text);
    node.type = "button";
    node.addEventListener("click", beiKlick);
    return node;
  }

  function verweis(text, ziel, klasse) {
    const node = el("a", `mini-knopf ${klasse || ""}`.trim(), text);
    node.href = ziel;
    return node;
  }

  function zahlWort(anzahl, eins, viele) {
    return `${anzahl} ${anzahl === 1 ? eins : viele}`;
  }

  // Die Rangliste als Liste: Platz, Name, Zahl. Der eigene Eintrag ist
  // hervorgehoben – ohne das sucht man seinen Namen.
  //
  // Und er steht immer da, auch wenn er weit hinten liegt: Eine Liste, die
  // nur die ersten fünf zeigt, lässt genau den ohne Antwort, der am meisten
  // wissen will, wo er steht – den Sechsten. Zwischen den Ersten und ihm
  // steht dann eine Zeile mit drei Punkten, damit niemand die Plätze
  // dazwischen für ausgelassen hält.
  //
  // ansehen(eintrag): wohin der ▶ neben einem Eintrag führt – oder null, wenn
  // es von seinem Lauf keine Aufzeichnung gibt (ansehbareLaeufe).
  //
  // Wer dasteht: die ersten max (oder alle) und der eigene Eintrag.
  function gezeigteEintraege(eintraege, max = 0) {
    const gezeigt = max ? eintraege.slice(0, max) : eintraege;
    const eigen = eintraege.find((eintrag) => eintrag.eigen);
    return eigen && !gezeigt.includes(eigen) ? [...gezeigt, eigen] : gezeigt;
  }

  function listeBauen(eintraege, spiel, { max = 0, ansehen = null } = {}) {
    const wrap = el("ol", "mini-liste");
    const gezeigt = gezeigteEintraege(eintraege, max);
    const nachgestellt = gezeigt.length > (max ? Math.min(max, eintraege.length) : eintraege.length);
    if (!gezeigt.length) {
      const leer = el("li", "mini-liste-leer", "Noch niemand. Sei der Erste.");
      wrap.append(leer);
      return wrap;
    }
    const ziele = new Map();
    if (ansehen) {
      gezeigt.forEach((eintrag) => {
        const ziel = ansehen(eintrag);
        if (ziel) ziele.set(eintrag, ziel);
      });
      if (ziele.size) wrap.classList.add("mit-ansehen");
    }
    gezeigt.forEach((eintrag, stelle) => {
      if (nachgestellt && stelle === gezeigt.length - 1 && gezeigt.length > 1) {
        const luecke = el("li", "mini-luecke", "···");
        luecke.setAttribute("aria-hidden", "true");
        wrap.append(luecke);
      }
      const zeile = el("li", `mini-zeile${eintrag.eigen ? " ist-ich" : ""}${eintrag.platz === 1 ? " ist-erster" : ""}`);
      zeile.append(el("span", "mini-platz", `${eintrag.platz}.`));
      zeile.append(el("span", "mini-name", eintrag.name));
      const wert = el("span", "mini-wert", String(eintrag.punkte));
      wert.append(el("small", "mini-einheit", ` ${einheit(spiel)}`));
      zeile.append(wert);
      if (ziele.size) {
        const ziel = ziele.get(eintrag);
        if (ziel) {
          const play = el("a", "mini-ansehen", "▶");
          play.href = ziel;
          play.title = `Den Lauf von ${eintrag.name} anschauen`;
          play.setAttribute("aria-label", play.title);
          zeile.append(play);
        } else {
          zeile.append(el("span", "mini-ansehen-leer"));
        }
      }
      wrap.append(zeile);
    });
    return wrap;
  }

  // ---------------------------------------------------------------------------
  // Der Weg in den Adminbereich
  // ---------------------------------------------------------------------------
  // Einen Anmeldeknopf gibt es hier nicht: Wer spielt, soll nicht über eine
  // Tür stolpern, die nicht für ihn ist. Wer aber im Adminbereich angemeldet
  // ist und von dort zu den Spielen kommt, soll wieder zurückfinden, ohne
  // /admin von Hand zu tippen.
  //
  // Woher die Seite das weiss: admin.js merkt es sich im localStorage, sobald
  // Firebase einen Admin meldet, und nimmt es beim Abmelden wieder weg. Die
  // Anmeldung selbst lesen können die Spielseiten nicht – sie laden
  // firebase-auth gar nicht erst, und dabei bleibt es.
  //
  // Ein Schutz ist das nicht, und es muss keiner sein: Wer den Eintrag von
  // Hand setzt, bekommt einen Knopf, der zur Anmeldung führt. Was dahinter
  // liegt, schützen die Regeln der Datenbank.
  function adminAngemeldet() {
    try { return localStorage.getItem(ADMIN_KEY) === "ja"; } catch { return false; }
  }

  function adminKnopf() {
    if (!adminAngemeldet()) return null;
    const weg = verweis("Adminbereich", "/admin", "mini-knopf-hell mini-knopf-admin");
    weg.title = "Zum Adminbereich – du bist dort angemeldet";
    return weg;
  }

  // ---------------------------------------------------------------------------
  // Oben links
  // ---------------------------------------------------------------------------
  // In der App stehen dort vier Knöpfe: Haus, Zurück, Neustart, Lautsprecher.
  // Hier ist einer genug. Wer über einen Link hereinkommt, will spielen – und
  // wenn er genug hat, wissen, wer sonst noch gespielt hat. Das ist die Hall
  // of Fame, und dorthin führt derselbe Weg, der auch zurückführt: Der Pfeil
  // sagt, dass es hier hinausgeht, der Name sagt, wohin.
  //
  // Was hier einmal stand und wieder weg ist: ein Knopf "Zur App" (diese Site
  // verweist nicht mehr auf die Kids-App) und ein Fenster, in dem man ein
  // anderes Spiel wählen konnte (zwei Wege zur selben Liste sind einer zu
  // viel – die Karten auf der Startseite können dasselbe).
  // Der Pfeil sagt, dass es hier hinausgeht, das Wort sagt wohin. Auf einem
  // Handy hochkant bleibt für das Wort kein Platz: Rechts stehen der
  // Vollbild-Knopf und der Ton-Schalter, und davor müssen noch der Neustart
  // und der Zähler stehen. Dort steht deshalb nur der Pfeil – das
  // Wort liegt in einem eigenen span, damit das Stylesheet es ausblenden
  // kann (.mini-knopf-wort). Der Knopf behält seinen Namen für alle, die ihn
  // nicht sehen: title und aria-label bleiben.
  //
  // Wohin er führt, sagt ziel(): meist in die Hall of Fame, in einem Turnier
  // zurück zum Turnier (turnier.js). Wer über die Turnierseite gekommen ist,
  // will dorthin zurück und nicht in die ewige Liste.
  //
  // Aus dem Adminbereich geht es dorthin zurück.
  function ziel() {
    if (ausAdmin()) return { link: "/admin", wort: "Admin", titel: "Zurück in den Adminbereich" };
    return window.LernappTurnier?.ziel?.()
      || { link: uebersichtLink(), wort: "Hall of Fame", titel: "Zurück zur Hall of Fame" };
  }

  // Läuft das Spiel im Fenster über dem Adminbereich (admin.js, zeigeSpiel),
  // schliesst der Weg zurück dieses Fenster – statt den Adminbereich ein
  // zweites Mal hineinzuladen. Der Rahmen des Vollbilds (vollbild.js) ist
  // kein solches Fenster: Dort geht der Weg wie sonst.
  //
  // Wahr, wenn das Fenster zugeht. Sonst (nicht aus dem Adminbereich, oder
  // nicht in seinem Fenster) geht der Weg wie sonst – auch beim Anschauen
  // eines Laufs («Beenden», «Zurück», geist.js zuschauer).
  function imAdminFenster() {
    return ausAdmin() && window.parent !== window && !window.LernappVollbild?.imRahmen?.();
  }
  function schliesseAdminFenster() {
    if (!imAdminFenster()) return false;
    try {
      window.parent.postMessage({ miniAdmin: "zu" }, window.location.origin);
      return true;
    } catch { return false; }
  }
  if (imAdminFenster()) {
    document.addEventListener("click", (ereignis) => {
      const weg = ereignis.target?.closest?.("a[href]");
      if (!weg || weg.getAttribute("href") !== ziel().link) return;
      ereignis.preventDefault();
      schliesseAdminFenster();
    }, true);
  }

  function leiste() {
    const wohin = ziel();
    const halle = el("a", "mini-knopf mini-knopf-still mini-knopf-zurueck");
    halle.href = wohin.link;
    halle.title = wohin.titel;
    halle.setAttribute("aria-label", wohin.titel);
    halle.append(pfeil(), el("span", "mini-knopf-wort", wohin.wort));
    return [halle];
  }

  // Der Pfeil im Knopf. Als SVG und nicht als Zeichen: Ein "←" sitzt je nach
  // Schrift anders auf der Zeile.
  function pfeil() {
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", "mini-pfeil");
    const weg = document.createElementNS(NS, "path");
    weg.setAttribute("d", "M15 5 8 12l7 7");
    weg.setAttribute("fill", "none");
    weg.setAttribute("stroke", "currentColor");
    weg.setAttribute("stroke-width", "2.8");
    weg.setAttribute("stroke-linecap", "round");
    weg.setAttribute("stroke-linejoin", "round");
    svg.append(weg);
    return svg;
  }

  // ---------------------------------------------------------------------------
  // Der Block unter dem Ergebnis
  // ---------------------------------------------------------------------------
  // Drei Zustände, und sie folgen dem, was gerade passiert ist:
  //
  //   noch kein Name   ein Feld und ein Knopf. Erst wer seinen Namen einträgt,
  //                    steht in der Liste – vorher ist nichts geschrieben.
  //   Name steht       die Runde wird gleich gemeldet, danach steht der eigene
  //                    Platz da und darunter die Liste.
  //   Rekord           dasselbe, nur mit einem Wort dazu: Das ist der Moment,
  //                    für den der Link verschickt wurde.
  // rekord: Die Tafel sagt schon «Neuer Rekord!» (game-shell.js) – dann
  // nicht noch einmal mit anderen Worten.
  function ergebnis({ punkte, geist = null, rekord = false }) {
    // Im Turnier gilt dessen Block: was eingetragen wurde, die Liste des
    // Turniers, die übrigen Versuche. In die ewige Liste geht die Runde von
    // dort aus trotzdem (turnier.js, ergebnis).
    const turnier = window.LernappTurnier;
    if (turnier?.aufSpielseite?.()) return turnier.ergebnis({ punkte, geist, rekord });

    const spiel = spielId();
    const block = el("div", "mini-ergebnis");
    // Ohne Spiel und ohne Zahl gibt es nichts einzutragen. Beides kann nur
    // passieren, wenn jemand ein Spiel freigibt, das gar keine Punktzahl hat –
    // dann steht hier lieber nichts als ein Feld, das ins Leere schreibt.
    if (!spiel || !Number.isFinite(Number(punkte))) return block;

    const meldung = el("p", "mini-meldung");
    const listenWirt = el("div", "mini-listen-wirt");
    block.append(meldung, listenWirt);

    // Die Liste von eben, mit der eigenen Runde darin (melde, trageEin) –
    // gelesen wird sie nur, wenn sie älter als eine Minute ist.
    function zeigeListe(hervor) {
      listeFuer(spiel).then((liste) => {
        const eigen = liste.find((eintrag) => eintrag.eigen);
        listenWirt.innerHTML = "";
        listenWirt.append(listeBauen(liste, spiel, { max: 5 }));
        if (hervor && eigen) {
          meldung.textContent = eigen.platz === 1
            ? `${eigen.name}, du stehst auf Platz 1!`
            : `${eigen.name}: Platz ${eigen.platz} von ${liste.length}.`;
        }
      }).catch(() => {
        listenWirt.textContent = "Die Rangliste ist gerade nicht zu haben.";
      });
    }

    // Diese Runde wird genau einmal gemeldet – unter dem Namen, der jetzt
    // gilt. Wer danach den Namen ändert, ändert ihn für die nächste Runde.
    function melden() {
      meldung.textContent = "Wird eingetragen...";
      melde(spiel, punkte, geist)
        .then((stand) => {
          if (stand?.offline) {
            meldung.textContent = stand.rekord && !rekord
              ? "Neue Bestzahl! Ohne Netz gemerkt – sie kommt in die Liste, sobald du wieder online bist."
              : "Ohne Netz gemerkt – die Runde kommt in die Liste, sobald du wieder online bist.";
            zeigeListe(false);
            return;
          }
          if (stand?.rekord && !rekord) meldung.textContent = "Neue Bestzahl – eingetragen!";
          else meldung.textContent = "Eingetragen.";
          zeigeListe(true);
        })
        .catch(() => {
          meldung.textContent = "Das Eintragen hat nicht geklappt. Die Runde zählt trotzdem.";
          zeigeListe(false);
        });
    }

    function frageNamen(text) {
      const form = el("form", "mini-namensfeld");
      const feld = el("input");
      feld.type = "text";
      feld.maxLength = NAME_MAX;
      feld.placeholder = "Dein Name";
      feld.setAttribute("aria-label", "Dein Name für die Bestenliste");
      feld.autocomplete = "nickname";
      const ab = el("button", "mini-knopf mini-knopf-voll", "Eintragen");
      ab.type = "submit";
      form.append(feld, ab);
      form.addEventListener("submit", (ereignis) => {
        ereignis.preventDefault();
        const gewaehlt = setzeName(feld.value);
        if (!gewaehlt) { feld.focus(); return; }
        form.replaceWith(namensZeile());
        melden();
      });
      meldung.textContent = text;
      block.insertBefore(form, listenWirt);
      zeigeListe(false);
    }

    if (name()) {
      block.insertBefore(namensZeile(), listenWirt);
      melden();
    } else {
      frageNamen("Trag deinen Namen ein, dann stehst du in der Liste.");
    }

    return block;
  }

  // ---------------------------------------------------------------------------
  // Auf den Startbildschirm
  // ---------------------------------------------------------------------------
  // Die Mini-Games sind eine App: eigenes Manifest, eigener Service Worker,
  // eigenes Zeichen. Ohne einen Hinweis findet das nur, wer das Browsermenü
  // kennt – und auf dem Handy ist die Adresszeile sonst der einzige Weg
  // hierher, den man jedes Mal neu tippt.
  //
  // Der Hinweis steht nur auf der Startseite, nie über einem laufenden Spiel,
  // und nur einmal: Wer ihn wegtippt, sieht ihn nicht wieder.
  const INSTALL_KEY = "mini.install";
  const pwa = () => window.LernappInstall || null;

  function installErledigt() {
    try { return Boolean(localStorage.getItem(INSTALL_KEY)); } catch { return false; }
  }

  function merkeInstall(wert) {
    try { localStorage.setItem(INSTALL_KEY, wert); } catch { /* privater Modus */ }
  }

  const IOS_SCHRITTE = [
    "Unten auf das Teilen-Zeichen tippen (das Quadrat mit dem Pfeil nach oben).",
    "In der Liste «Zum Home-Bildschirm» wählen.",
    "Oben rechts «Hinzufügen» tippen – fertig.",
  ];

  function installBlock() {
    const hilfe = pwa();
    if (!hilfe || hilfe.isStandalone?.() || installErledigt()) return null;
    const art = hilfe.platform?.() || "keine";
    if (art === "keine") return null;

    const karte = el("section", "mini-install");
    const text = el("div", "mini-install-text");
    text.append(el("strong", "", "Als App installieren"));
    // Wo der Browser den Knopf selbst anbietet, steht kein Satz dazu: Der
    // Knopf daneben sagt schon alles. Erklärt wird nur, wo es NICHT mit einem
    // Tipp geht – auf dem iPhone.
    const sage = (satz) => {
      let zeile = text.querySelector("p");
      if (!zeile) { zeile = el("p"); text.append(zeile); }
      zeile.textContent = satz;
    };
    karte.append(text);

    const aktionen = el("div", "mini-install-aktionen");
    if (art === "prompt") {
      const los = knopf("Installieren", "mini-knopf-voll", () => {
        hilfe.prompt?.().then((ausgang) => {
          if (ausgang === "angenommen") { merkeInstall("installiert"); karte.remove(); }
          else if (ausgang === "unmoeglich") sage("Das hat der Browser nicht zugelassen. Im Browsermenü steht der Punkt «App installieren».");
        });
      });
      aktionen.append(los);
    } else if (art === "ios-safari") {
      sage("Auf dem iPhone in drei Schritten:");
      const schritte = el("ol", "mini-install-schritte");
      IOS_SCHRITTE.forEach((zeile) => schritte.append(el("li", "", zeile)));
      karte.append(schritte);
    } else if (art === "ios-anderer-browser") {
      sage("Auf dem iPhone geht das nur in Safari. Öffne diese Seite dort, dann steht der Weg hier.");
    } else if (art === "ios-inapp") {
      sage("Du bist im eingebauten Browser einer anderen App. Öffne diese Seite in Safari, dann geht es.");
    }

    const weg = knopf("Nicht jetzt", "mini-knopf-still", () => { merkeInstall("weggetippt"); karte.remove(); });
    aktionen.append(weg);
    karte.append(aktionen);
    return karte;
  }

  // ---------------------------------------------------------------------------
  // Die Gesamtwertung (auf der Startseite hinter dem Pokal oben rechts)
  // ---------------------------------------------------------------------------
  // Wer ist der beste Spieler über alle Spiele hinweg? "Der beste" ist dabei
  // der Durchschnittsrang: Wer in drei Spielen Zweiter
  // ist, steht über dem, der in einem Erster und in zweien Letzter ist. Die
  // Summe der Punkte wäre sinnlos – 40 Blöcke in Turmbau und 40 Fische im
  // Fischteich sind nicht dasselbe.
  function auswertung(alle, offen) {
    const spieler = new Map();
    offen.forEach((spiel) => {
      const liste = rangliste(alle.filter((eintrag) => eintrag.game === spiel));
      liste.forEach((eintrag) => {
        const schluessel = eintrag.name.toLocaleLowerCase("de");
        if (!spieler.has(schluessel)) spieler.set(schluessel, { name: eintrag.name, spiele: 0, plaetze: [], siege: 0, bester: null });
        const person = spieler.get(schluessel);
        person.spiele += 1;
        person.plaetze.push(eintrag.platz);
        if (eintrag.platz === 1) person.siege += 1;
        if (person.bester === null || eintrag.platz < person.bester) person.bester = eintrag.platz;
      });
    });

    return [...spieler.values()].map((person) => ({
      ...person,
      schnitt: person.plaetze.reduce((summe, p) => summe + p, 0) / (person.plaetze.length || 1),
    })).sort((a, b) =>
      a.schnitt - b.schnitt || b.spiele - a.spiele || a.name.localeCompare(b.name, "de"));
  }

  // ---------------------------------------------------------------------------
  // Die Bestenliste in den Fenstern der arcade
  // ---------------------------------------------------------------------------
  // Der Rekord mit Krone, die nächsten zwei mit Silber und Bronze, und hinter
  // jeder Zeile ein Balken, wie weit sie vom Rekord weg ist – eine Zahl allein
  // sagt nicht, ob 57 nah an 99 ist. Dazu die Zeichen der arcade (mitIcon).
  const ICON = {
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.2 5.3v13.4a1 1 0 0 0 1.52.85l10.7-6.7a1 1 0 0 0 0-1.7L9.72 4.45a1 1 0 0 0-1.52.85z"/></svg>',
    krone: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.2 8.4l4.6 3.9L12 5.2l4.2 7.1 4.6-3.9-1.9 10.1H5.1z"/></svg>',
    leute: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8.2" r="3.3"/><path d="M2.8 19.4c.4-3.4 3-5.6 6.2-5.6s5.8 2.2 6.2 5.6z"/><circle cx="17" cy="9" r="2.6"/><path d="M15.9 13.9c2.7-.3 4.9 1.5 5.3 4.4h-4.5c-.1-1.7-.4-3.1-.8-4.4z"/></svg>',
    schloss: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10.5V8a5 5 0 0 1 10 0v2.5h.6A1.9 1.9 0 0 1 19.5 12.4v6.7A1.9 1.9 0 0 1 17.6 21H6.4a1.9 1.9 0 0 1-1.9-1.9v-6.7A1.9 1.9 0 0 1 6.4 10.5zm2.4 0h5.2V8a2.6 2.6 0 0 0-5.2 0z"/></svg>',
    pfeil: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.7 9.3a1 1 0 0 1 1.4 0L12 13.2l3.9-3.9a1 1 0 1 1 1.4 1.4l-4.6 4.6a1 1 0 0 1-1.4 0l-4.6-4.6a1 1 0 0 1 0-1.4z"/></svg>',
    pokal: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10v4a5 5 0 0 1-10 0z"/><path d="M7 6H4.5v1.5A3.5 3.5 0 0 0 8 11M17 6h2.5v1.5A3.5 3.5 0 0 1 16 11M12 13v4m-3.5 3h7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    zu: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    app: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4.5v10m-4.5-4.5 4.5 4.5 4.5-4.5M5.5 19.5h13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    // Das Regal: vier Bilder im Raster.
    regal: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="4.5" width="7.6" height="6.2" rx="1.6"/><rect x="12.9" y="4.5" width="7.6" height="6.2" rx="1.6"/><rect x="3.5" y="13.3" width="7.6" height="6.2" rx="1.6"/><rect x="12.9" y="13.3" width="7.6" height="6.2" rx="1.6"/></svg>',
  };

  function mitIcon(tag, klasse, icon, text) {
    const knoten = el(tag, klasse);
    const bild = el("span", "gk-icon");
    bild.innerHTML = ICON[icon];
    knoten.append(bild);
    if (text !== undefined) knoten.append(el("span", "", text));
    return knoten;
  }

  // Die Bestenliste der Kachel. Wie listeBauen – wer dasteht, die Punkte
  // zwischen den Ersten und dem eigenen Eintrag, der ▶ –, nur anders
  // gezeichnet. listeBauen bleibt, wie es ist: Es steht auch auf der Tafel
  // nach einer Runde, und dort ist für Medaillen kein Platz.
  // spielt: die Namen (klein geschrieben), die dieses Spiel gerade spielen
  // (Set) – oder eine Map Name → Weg zum Zuschauen. Sie tragen den grünen
  // Punkt; wo es einen Weg gibt, ist «spielt gerade» einer.
  function bestenliste(eintraege, spiel, { max = 0, ansehen = null, spielt = null } = {}) {
    const wrap = el("ol", "gk-liste");
    const gezeigt = gezeigteEintraege(eintraege, max);
    if (!gezeigt.length) {
      const leer = el("li", "gk-leer");
      const krone = mitIcon("span", "gk-leer-krone", "krone");
      const text = el("span", "gk-leer-text");
      text.append(el("strong", "", "Der Rekord ist noch frei."), el("span", "", "Wer zuerst spielt, steht hier."));
      leer.append(krone, text);
      wrap.append(leer);
      return wrap;
    }
    const nachgestellt = gezeigt.length > (max ? Math.min(max, eintraege.length) : eintraege.length);
    const rekord = Math.max(1, Number(eintraege[0]?.punkte) || 0);
    const ziele = new Map();
    if (ansehen) gezeigt.forEach((eintrag) => { const ziel = ansehen(eintrag); if (ziel) ziele.set(eintrag, ziel); });
    if (ziele.size) wrap.classList.add("mit-ansehen");
    gezeigt.forEach((eintrag, stelle) => {
      if (nachgestellt && stelle === gezeigt.length - 1 && gezeigt.length > 1) {
        const luecke = el("li", "gk-luecke", "···");
        luecke.setAttribute("aria-hidden", "true");
        wrap.append(luecke);
      }
      const punkte = Number(eintrag.punkte) || 0;
      // Gold, Silber, Bronze. Der ▶ steht trotzdem bei allen (ansehen).
      const medaille = [1, 2, 3].includes(eintrag.platz) ? ` ist-platz-${eintrag.platz}` : "";
      const schluessel = String(eintrag.name).toLocaleLowerCase("de");
      const amSpielen = Boolean(spielt?.has?.(schluessel));
      const zeile = el("li", `gk-zeile${medaille}${eintrag.eigen ? " ist-ich" : ""}${amSpielen ? " ist-am-spielen" : ""}`);
      zeile.style.setProperty("--gk-anteil", `${Math.round(Math.max(0.06, Math.min(1, punkte / rekord)) * 100)}%`);
      const marke = eintrag.platz === 1 ? mitIcon("span", "gk-marke", "krone") : el("span", "gk-marke", String(eintrag.platz));
      marke.setAttribute("aria-label", `Platz ${eintrag.platz}`);
      zeile.append(marke);
      const name = el("span", "gk-name");
      name.append(el("span", "gk-name-text", eintrag.name));
      if (eintrag.eigen) name.append(el("small", "gk-du", "Du"));
      if (amSpielen) {
        const zuschauen = spielt.get?.(schluessel) || "";
        const live = el(zuschauen ? "a" : "small", "gk-spielt");
        if (zuschauen) {
          live.href = zuschauen;
          live.title = `${eintrag.name} zuschauen`;
        }
        live.append(el("span", "ar-live-punkt"), el("span", "", "spielt gerade"));
        name.append(live);
      }
      zeile.append(name);
      const wert = el("span", "gk-wert", String(punkte));
      wert.append(el("small", "gk-einheit", einheit(spiel)));
      zeile.append(wert);
      if (ziele.size) {
        const ziel = ziele.get(eintrag);
        if (ziel) {
          const play = mitIcon("a", "gk-ansehen", "play");
          play.href = ziel;
          play.title = `Den Lauf von ${eintrag.name} anschauen`;
          play.setAttribute("aria-label", play.title);
          zeile.append(play);
        } else {
          zeile.append(el("span", "gk-ansehen-leer"));
        }
      }
      wrap.append(zeile);
    });
    return wrap;
  }

  // ---------------------------------------------------------------------------
  // Die Gesamtwertung: fair, zum Filtern, mit einer Karte je Spieler
  // ---------------------------------------------------------------------------
  /*
   * Wer ist über alle Spiele vorne? Zwei Fallen, und die alte Tabelle trat in
   * beide:
   *
   *   Der Platz im Schnitt nur über die gespielten Spiele: Wer ein einziges
   *   Spiel als Zweiter gespielt hat, stand vor jemandem, der in vierzehn
   *   Spielen im Schnitt etwas schlechter ist – und Platz 2 von zwei zählte
   *   wie Platz 2 von zwanzig.
   *   Die Zahl der Siege: Wer mehr Spiele spielt, sammelt mehr, ohne darin
   *   besser zu sein.
   *
   * Deshalb zählen hier Duelle. Jedes Spiel ist eine Reihe davon: Wer in der
   * Rangliste hinter dir steht, hat sein Duell gegen dich verloren, wer vor
   * dir steht, hat es gewonnen, wer gleich viel hat, teilt es. Die Wertung ist
   * der Anteil gewonnener Duelle, von 0 bis 100. Ein grosses Feld zählt so
   * mehr als ein kleines, und wer allein in einem Spiel steht, hat dort kein
   * Duell – weder gewonnen noch verloren.
   *
   * Dazu ein Ausgleich: AUSGLEICH Duelle, die als geteilt zählen. Wer erst
   * wenige Duelle hat, steht damit nahe der Mitte, auch wenn er alle gewonnen
   * hat; mit jedem Spiel zählt mehr, wie er wirklich spielt. Mehr Spiele
   * heben niemanden, der nicht besser ist – der Anteil bleibt ein Anteil.
   *
   * Siege und Podestplätze stehen als Anteil an den eigenen Spielen da, nicht
   * als Zahl, aus demselben Grund. Die Stärke je Spiel (für die Karte eines
   * Spielers) ist der Anteil gewonnener Duelle in diesem Spiel.
   */
  const AUSGLEICH = 6;
  const MITTE = 50;

  function gesamtwertung(alle, spiele) {
    const personen = new Map();
    spiele.forEach((spiel) => {
      const liste = rangliste(alle.filter((e) => e.game === spiel));
      liste.forEach((e) => {
        const schluessel = nameSchluessel(e.name);
        if (!personen.has(schluessel)) personen.set(schluessel, { schluessel, name: e.name, eigen: false, je: [] });
        const p = personen.get(schluessel);
        p.eigen = p.eigen || Boolean(e.eigen);
        const vorne = liste.filter((x) => x.platz < e.platz).length;
        const gleich = liste.filter((x) => x !== e && x.platz === e.platz).length;
        const hinten = liste.length - 1 - vorne - gleich;
        const duelle = liste.length - 1;
        p.je.push({
          spiel,
          platz: e.platz,
          von: liste.length,
          punkte: Number(e.punkte) || 0,
          versuche: Number(e.versuche) || 0,
          gewonnen: hinten + gleich / 2,
          duelle,
          staerke: duelle ? ((hinten + gleich / 2) / duelle) * 100 : MITTE,
        });
      });
    });
    const raus = [...personen.values()].map((p) => {
      const n = p.je.length;
      const gewonnen = p.je.reduce((s, j) => s + j.gewonnen, 0);
      const duelle = p.je.reduce((s, j) => s + j.duelle, 0);
      return {
        ...p,
        spiele: n,
        duelle,
        schnitt: p.je.reduce((s, j) => s + j.platz, 0) / (n || 1),
        anteil: duelle ? (gewonnen / duelle) * 100 : MITTE,
        wert: Math.round(((gewonnen + AUSGLEICH / 2) / (duelle + AUSGLEICH)) * 1000) / 10,
        siege: p.je.filter((j) => j.platz === 1).length,
        podest: p.je.filter((j) => j.platz < 4).length,
      };
    });
    raus.sort((a, b) => b.wert - a.wert || b.duelle - a.duelle || a.name.localeCompare(b.name, "de"));
    let platz = 0;
    raus.forEach((p, i) => {
      if (i === 0 || p.wert !== raus[i - 1].wert) platz = i + 1;
      p.platz = platz;
    });
    return raus;
  }

  // Ein Kreis mit zwei Buchstaben, in einer Farbe, die zum Namen gehört –
  // wie in der Gesamtwertung eines Turniers (turnier.js, avatar).
  function kreisVon(name, klasse = "") {
    const kreis = el("span", `tn-avatar ${klasse}`.trim(), kuerzel(name));
    let summe = 0;
    for (const zeichen of nameSchluessel(name)) summe = (summe * 31 + zeichen.codePointAt(0)) % 360;
    kreis.style.setProperty("--tn-farbton", String(summe));
    kreis.setAttribute("aria-hidden", "true");
    return kreis;
  }

  const wertText = (wert) => String(Math.round(wert));
  const anteilText = (teil, von) => (von ? `${Math.round((teil / von) * 100)} %` : "–");

  /*
   * Die Rangliste eines Spiels im Fenster, für sich: alle, die es je gespielt
   * haben (bestenliste), mit dem ▶ bei jedem, dessen besten Lauf es gibt.
   * Aus dem Regal (ein Tipp auf den Namen oder den Rekord) und aus dem Pokal
   * (Reiter «Spiele») – es geht über jenem Fenster auf und wieder zu, ohne
   * dass jenes zugeht.
   *
   *   stand()   { liste, geladen, ladefehler }: wie es gerade ist
   *   zeichne   zurück: wenn sich der Stand ändert, neu zeichnen
   */
  function ranglisteFenster(spiel, stand) {
    const wirtListe = el("div", "ar-rangliste");
    let ansehen = null;
    const zeichne = () => {
      const { liste = [], geladen = true, ladefehler = false } = stand() || {};
      wirtListe.replaceChildren();
      if (ladefehler) { wirtListe.append(el("p", "mini-hinweis", "Die Rangliste ist gerade nicht zu haben. Probier es später noch einmal.")); return; }
      if (!geladen) { wirtListe.append(el("p", "mini-hinweis", "Wird geladen...")); return; }
      ansehen ||= ansehenFuer(spiel, () => stand()?.liste || [], zeichne);
      wirtListe.append(bestenliste(liste, spiel, { ansehen }));
      ansehen.frage();
    };
    zeichne();
    const dlg = fenster(titel(spiel), wirtListe, { ueber: "Rangliste", klasse: "ist-rangliste" });
    return { dlg, zeichne };
  }

  /*
   * Der zweite Reiter im Pokal: alle Spiele untereinander, je mit Bild, Name,
   * wie viele es gespielt haben, dem eigenen Platz und den ersten drei. Ein
   * Tipp öffnet die ganze Rangliste des Spiels (ranglisteFenster).
   */
  function spieleTafel(alle, reihenfolge) {
    const teil = el("div", "mini-spiele");
    const jeSpiel = new Map();
    alle.forEach((e) => jeSpiel.set(e.game, [...(jeSpiel.get(e.game) || []), e]));
    reihenfolge.forEach((spiel) => {
      const liste = rangliste(jeSpiel.get(spiel) || []);
      const zeile = el("button", "mini-spiel");
      zeile.type = "button";
      zeile.dataset.spiel = spiel;
      zeile.setAttribute("aria-haspopup", "dialog");
      const bild = el("img", "mini-spiel-bild");
      bild.alt = "";
      bild.loading = "lazy";
      bild.decoding = "async";
      bild.src = bildPfad(spiel, "klein");
      bild.addEventListener("error", () => bild.classList.add("ist-leer"), { once: true });
      const texte = el("span", "mini-spiel-texte");
      const kopf = el("span", "mini-spiel-kopf");
      kopf.append(el("strong", "mini-spiel-titel", titel(spiel)));
      const ich = liste.find((e) => e.eigen);
      if (ich) kopf.append(el("span", `mini-spiel-ich${[1, 2, 3].includes(ich.platz) ? ` ist-platz-${ich.platz}` : ""}`, `Du ${ich.platz}.`));
      // Die ersten drei, je mit Platz, Name und Zahl – und wie viele es sind.
      const vorne = el("span", "mini-spiel-vorne");
      const oben = liste.slice(0, 3);
      if (!oben.length) vorne.append(el("span", "mini-spiel-frei", "Rekord frei"));
      oben.forEach((e) => {
        const wer = el("span", `mini-spiel-wer ist-platz-${Math.min(e.platz, 3)}`);
        wer.append(e.platz === 1 ? mitIcon("span", "mini-spiel-marke", "krone") : el("span", "mini-spiel-marke", String(e.platz)),
          el("span", "mini-spiel-name", e.name), el("span", "mini-spiel-wert", String(Number(e.punkte) || 0)));
        vorne.append(wer);
      });
      if (liste.length > 3) vorne.append(el("span", "mini-spiel-zahl", `+${liste.length - 3}`));
      texte.append(kopf, vorne);
      zeile.append(bild, texte, mitIcon("span", "mini-spiel-mehr", "pfeil"));
      const satz = [titel(spiel)];
      if (oben[0]) satz.push(`Rekord: ${oben[0].name} mit ${mitEinheit(Number(oben[0].punkte) || 0, spiel)}`);
      else satz.push("Rekord frei");
      if (ich) satz.push(`du bist auf Platz ${ich.platz}`);
      if (liste.length) satz.push(`${liste.length} in der Rangliste`);
      zeile.setAttribute("aria-label", `${satz.join(" – ")}. Ganze Rangliste`);
      zeile.addEventListener("click", () => ranglisteFenster(spiel, () => ({ liste })));
      teil.append(zeile);
    });
    return teil;
  }

  // Was die Gesamtwertung sich merkt, solange man auf diesem Gerät ist:
  // wonach sortiert wird. Nur eine Bequemlichkeit – fehlt der Speicher, gilt
  // die Vorgabe.
  const GESAMT_KEY = "mini.gesamt";
  // Die Spalten der Tabelle, in ihrer Reihenfolge – jede lässt sich sortieren.
  const SORTIERUNG = {
    wert: { wort: "Wertung", wert: (p) => p.wert, ab: true, zelle: (p) => wertText(p.wert) },
    spiele: { wort: "Spiele", wert: (p) => p.spiele, ab: true, zelle: (p) => String(p.spiele) },
    schnitt: { wort: "Ø Platz", wert: (p) => p.schnitt, ab: false, zelle: (p) => p.schnitt.toFixed(1).replace(".", ",") },
    siege: { wort: "Siege", wert: (p) => (p.spiele ? p.siege / p.spiele : 0), ab: true, zelle: (p) => anteilText(p.siege, p.spiele) },
    podest: { wort: "Podest", wert: (p) => (p.spiele ? p.podest / p.spiele : 0), ab: true, zelle: (p) => anteilText(p.podest, p.spiele) },
  };

  function gesamtEinstellung() {
    const roh = liesJson(GESAMT_KEY, {});
    return { sortiert: SORTIERUNG[roh.sortiert] ? roh.sortiert : "wert" };
  }

  /*
   * Das Fenster hinter dem Pokal: das Podest und die Tabelle, über genau die
   * Spiele, die auf der Startseite stehen (offen – was der Adminbereich
   * angehakt hat). Ein Tipp auf einen Spaltenkopf sortiert, ein Tipp auf
   * einen Namen öffnet seine Karte (spielerKarte) – im selben Fenster, mit
   * dem Weg zurück. Neu gerechnet wird dabei, gelesen nichts.
   */
  function gesamtTafel(alle, offen) {
    const wirt = el("div", "mini-gesamt");
    const stand = gesamtEinstellung();
    let karteVon = "";

    const merke = () => schreibe(GESAMT_KEY, { sortiert: stand.sortiert });

    function zeichne() {
      wirt.replaceChildren();
      const leute = gesamtwertung(alle, offen);
      if (karteVon) {
        const person = leute.find((p) => p.schluessel === karteVon);
        if (person) { wirt.append(spielerKarte(person, leute, offen, () => { karteVon = ""; zeichne(); })); return; }
        karteVon = "";
      }

      if (!leute.length) {
        wirt.append(el("p", "mini-hinweis", "Noch hat niemand gespielt. Der erste Name, der hier steht, könnte deiner sein."));
        return;
      }

      // Das Podest: die ersten drei nach der Wertung – wie im Turnier.
      const podest = el("ol", "tn-sieger mini-gesamt-podest");
      leute.slice(0, 3).forEach((p, i) => {
        const stufe = Math.min(p.platz, 3);
        const li = el("li", `tn-person tn-stufe ist-platz-${stufe} ist-stelle-${i + 1}${p.eigen ? " ist-ich" : ""}`);
        li.setAttribute("role", "button");
        li.tabIndex = 0;
        li.title = `${p.name}: Karte öffnen`;
        const oeffne = () => { karteVon = p.schluessel; zeichne(); };
        li.addEventListener("click", oeffne);
        li.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); oeffne(); } });
        const wer = el("div", "tn-stufe-wer");
        if (stufe === 1) wer.append(mitIcon("span", "tn-krone", "krone"));
        wer.append(kreisVon(p.name, "tn-avatar-gross"), el("strong", "tn-person-name", p.name));
        const wert = el("span", "tn-person-wert");
        wert.append(el("strong", "", wertText(p.wert)), el("small", "", "Wertung"));
        if (p.eigen) wert.append(el("span", "tn-du", "Du"));
        wer.append(wert);
        const sockel = el("div", "tn-sockel");
        sockel.append(el("span", "tn-sockel-platz", String(p.platz)));
        li.append(wer, sockel);
        podest.append(li);
      });
      wirt.append(podest);

      // Die Tabelle: nach jeder Spalte sortierbar.
      const sortierung = SORTIERUNG[stand.sortiert];
      const gezeigt = leute.slice().sort((a, b) => {
        const x = sortierung.wert(a);
        const y = sortierung.wert(b);
        return (sortierung.ab ? y - x : x - y) || a.platz - b.platz;
      });
      const tabelle = el("table", "mini-tabelle mini-gesamt-tabelle");
      const kopfZeile = el("tr");
      kopfZeile.append(el("th", "", "Spieler"));
      Object.entries(SORTIERUNG).forEach(([key, s]) => {
        const th = el("th", "zahl");
        const b = el("button", "mini-gesamt-sortier", s.wort);
        b.type = "button";
        b.addEventListener("click", () => { stand.sortiert = key; merke(); zeichne(); });
        if (key === stand.sortiert) th.setAttribute("aria-sort", s.ab ? "descending" : "ascending");
        th.append(b);
        kopfZeile.append(th);
      });
      const kopf = el("thead");
      kopf.append(kopfZeile);
      const koerperTeil = el("tbody");
      gezeigt.forEach((p) => {
        const zeile = el("tr", `${p.platz === 1 ? "ist-erster" : ""}${p.eigen ? " ist-ich" : ""}`.trim());
        const namensZelle = el("td", "mini-tabelle-name");
        const b = el("button", "mini-gesamt-person");
        b.type = "button";
        b.title = `${p.name}: Karte öffnen`;
        b.append(el("span", "mini-rangzahl", String(p.platz)), el("span", "", p.name));
        b.addEventListener("click", () => { karteVon = p.schluessel; zeichne(); });
        namensZelle.append(b);
        zeile.append(namensZelle);
        Object.entries(SORTIERUNG).forEach(([key, spalte]) => {
          const zelle = el("td", key === "wert" ? "zahl mini-gesamt-wert" : "zahl");
          // Hinter der Wertung ein Balken: wie weit bis 100.
          if (key === "wert") zelle.style.setProperty("--wert", String(Math.max(0, Math.min(100, p.wert)) / 100));
          zelle.append(el("span", "", spalte.zelle(p)));
          zeile.append(zelle);
        });
        koerperTeil.append(zeile);
      });
      tabelle.append(kopf, koerperTeil);
      const rollt = el("div", "mini-gesamt-rollt");
      rollt.append(tabelle);
      wirt.append(rollt);

      const wie = el("details", "mini-gesamt-wie");
      wie.append(el("summary", "", "So wird gerechnet"), el("p", "", "Jedes Spiel ist eine Reihe von Duellen: Wer hinter dir steht, hat gegen dich verloren, wer vor dir steht, hat gewonnen. "
        + "Die Wertung ist dein Anteil gewonnener Duelle, von 0 bis 100 – Platz 2 von 20 zählt also mehr als Platz 2 von 3. "
        + `Dazu kommen ${AUSGLEICH} Duelle, die als unentschieden zählen: Wer erst wenige hat, steht so nahe der Mitte, auch wenn er alle gewonnen hat. `
        + "Mehr Spiele heben niemanden, der nicht besser spielt. Siege und Podest stehen als Anteil an den eigenen Spielen da."));
      wirt.append(wie);
    }

    zeichne();
    return wirt;
  }

  /*
   * Die Karte eines Spielers: wo er steht, seine stärksten Spiele, was er am
   * meisten spielt (ohne zu sagen, wie oft – das geht niemanden etwas an),
   * alle Spiele mit ihrem Platz und die, die er noch nie gespielt hat.
   */
  function spielerKarte(p, alleLeute, spiele, zurueck) {
    const karte = el("div", "mini-profil");
    const kopf = el("header", "mini-profil-kopf");
    kopf.append(knopf("Zur Gesamtwertung", "mini-knopf-klein mini-knopf-still mini-profil-zurueck", zurueck));
    const wer = el("div", "mini-profil-wer");
    wer.append(kreisVon(p.name, "tn-avatar-gross"));
    const texte = el("div", "mini-profil-texte");
    texte.append(el("h3", "mini-profil-name", p.name), el("p", "mini-profil-platz", `Platz ${p.platz} von ${alleLeute.length} · Wertung ${wertText(p.wert)}`));
    if (p.eigen) texte.append(el("span", "tn-du", "Du"));
    wer.append(texte);
    kopf.append(wer);
    karte.append(kopf);

    const kacheln = el("div", "mini-profil-kacheln");
    const kachel = (wert, wort) => {
      const k = el("div", "mini-profil-kachel");
      k.append(el("strong", "", wert), el("span", "", wort));
      return k;
    };
    kacheln.append(
      kachel(`${p.spiele} von ${spiele.length}`, "Spiele gespielt"),
      kachel(p.schnitt.toFixed(1).replace(".", ","), "Platz im Schnitt"),
      kachel(String(p.siege), p.siege === 1 ? "Spiel vorne" : "Spiele vorne"),
      kachel(String(p.podest), "auf dem Podest"),
    );
    karte.append(kacheln);

    const teil = (ueberschrift) => {
      const box = el("div", "mini-profil-teil");
      box.append(el("h4", "mini-profil-titel", ueberschrift));
      return box;
    };
    const spielZeile = (j, rechts) => {
      const li = el("li", "mini-profil-zeile");
      const link = el("a", "mini-profil-spiel");
      link.href = spielLink(j.spiel);
      const bild = el("img", "mini-profil-bild");
      bild.alt = "";
      bild.loading = "lazy";
      bild.decoding = "async";
      bild.src = bildPfad(j.spiel, "klein");
      bild.addEventListener("error", () => bild.classList.add("ist-leer"), { once: true });
      link.append(bild, el("span", "mini-profil-spielname", titel(j.spiel)));
      li.append(link, rechts);
      return li;
    };
    const platzMarke = (j) => el("span", `mini-profil-rang${j.platz < 4 ? ` ist-platz-${j.platz}` : ""}`, `${j.platz}. von ${j.von}`);

    // Die stärksten: wo er am weitesten vorne steht.
    // Mit einem gewonnenen und einem verlorenen Duell dazu: Platz 2 von 6 ist
    // ein besseres Spiel als Platz 1 von 2.
    const sicher = (j) => (j.gewonnen + 1) / (j.duelle + 2);
    const staerkste = p.je.slice().sort((a, b) => sicher(b) - sicher(a) || a.platz - b.platz).slice(0, 3);
    const best = teil(staerkste.length === 1 ? "Sein bestes Spiel" : "Seine besten Spiele");
    const bestListe = el("ol", "mini-profil-liste");
    staerkste.forEach((j) => bestListe.append(spielZeile(j, platzMarke(j))));
    best.append(bestListe);
    karte.append(best);

    // Am meisten gespielt: als Balken, ohne Zahl.
    const oft = p.je.slice().sort((a, b) => b.versuche - a.versuche).slice(0, 5);
    const meiste = Math.max(1, ...oft.map((j) => j.versuche));
    const lieblinge = teil("Am meisten gespielt");
    const oftListe = el("ol", "mini-profil-liste");
    oft.forEach((j) => {
      const balken = el("span", "mini-profil-oft");
      balken.style.setProperty("--wie-oft", `${Math.max(8, Math.round((j.versuche / meiste) * 100))}%`);
      balken.setAttribute("aria-hidden", "true");
      oftListe.append(spielZeile(j, balken));
    });
    lieblinge.append(oftListe);
    karte.append(lieblinge);

    // Alle seine Spiele, nach dem Platz.
    const alleTeil = teil("Alle seine Spiele");
    const alleListe = el("ol", "mini-profil-liste");
    p.je.slice().sort((a, b) => a.platz - b.platz || b.staerke - a.staerke).forEach((j) => alleListe.append(spielZeile(j, platzMarke(j))));
    alleTeil.append(alleListe);
    karte.append(alleTeil);

    const nie = spiele.filter((s) => !p.je.some((j) => j.spiel === s));
    if (nie.length) {
      const nochNie = teil("Noch nie gespielt");
      const reihe = el("div", "mini-profil-nie");
      nie.forEach((s) => {
        const weg = el("a", "mini-profil-chip", titel(s));
        weg.href = spielLink(s);
        reihe.append(weg);
      });
      nochNie.append(reihe);
      karte.append(nochNie);
    }
    return karte;
  }


  /*
   * Der Knopf «Multiplayer» oben auf der Startseite (live.js): Er steht nur
   * da, solange ein Multiplayer für alle offen ist – einer nur mit Link
   * erscheint hier nie. Bei einem führt er direkt hinein, bei mehreren zur
   * Auswahl. Gefragt wird beim Laden und alle 20 Sekunden, solange die Seite
   * zu sehen ist: Wer gerade hier ist, sieht ihn auch, wenn er erst später
   * aufgeht.
   */
  function multiplayerKnopf(kopf, vor) {
    let knopf = null;
    let zuletzt = "";
    const schau = async () => {
      let offene = [];
      try { offene = (await cloud()?.offeneMultiplayer?.()) || []; } catch { offene = []; }
      const ziel = offene.length === 1 ? `/live?code=${encodeURIComponent(offene[0].code)}` : offene.length ? "/live" : "";
      if (ziel === zuletzt) return;
      zuletzt = ziel;
      knopf?.remove();
      knopf = null;
      if (!ziel) return;
      knopf = verweis("Multiplayer", ziel, "mini-knopf-hell mini-knopf-live");
      knopf.title = offene.length === 1 ? `Multiplayer «${offene[0].name}»: jetzt mitspielen` : "Multiplayer: jetzt mitspielen";
      if (vor && vor.parentNode === kopf) kopf.insertBefore(knopf, vor);
      else kopf.append(knopf);
    };
    schau();
    const takt = window.setInterval(() => {
      if (!kopf.isConnected) { window.clearInterval(takt); return; }
      if (document.visibilityState === "visible") schau();
    }, 20000);
  }

  // ---------------------------------------------------------------------------
  // Die Startseite: die arcade
  // ---------------------------------------------------------------------------
  /*
   * Ein Bildschirm, ohne Scrollen – fürs Handy gemacht, hoch wie quer.
   * Oben steht das Spiel als Bild, mitten in einer Runde, in einem Fenster in
   * seiner eigenen Form (hochkant 9:16, quer 16:9), so gross, wie es geht. Ein
   * Tipp aufs Bild startet das Spiel. Darunter (quer: daneben) eine schmale
   * Leiste: der Name des Spiels, die Rangliste als Knopf mit dem Namen des
   * Ersten – ein Tipp öffnet sie – und der Play-Knopf. Ganz unten alle Spiele
   * in einer Zeile. Ein Tipp auf eines holt es nach oben, ein Wisch das
   * nächste oder das vorige (am Computer auch die Pfeiltasten).
   *
   * Die Bilder liegen in bilder/ (scripts/filme-aufnehmen.mjs --standbild),
   * von jedem Spiel eines quer, eines hoch und ein kleines für die Zeile. Es
   * steht das, dessen Form dem Fenster näher ist, und es füllt es ganz.
   * Bis Oktober 2026 liefen hier Filme (filme/); mit FILME = true laufen sie
   * wieder.
   *
   * Solange niemand selbst wählt, kommt alle paar Sekunden der nächste
   * Favorit.
   *
   * Links vor der Zeile das Regal («Alle»): ein Tipp darauf, oder ein Wisch
   * über die Zeile nach oben, zieht alle Spiele als Raster hoch – grosse
   * Bilder, der Rekord darunter, der eigene Platz darauf, und oben Filter
   * mit einem Tipp: Neu, Nie gespielt, Hier bin ich vorne, Knapp dran. Ein
   * Tipp auf ein Bild holt das Spiel auf die Bühne. Nur auf der Startseite;
   * ein Turnier hat seine paar Spiele in der Zeile.
   *
   * Oben rechts: die Gesamtwertung über alle Spiele (der Pokal), der Name,
   * das Vollbild – und, wo es geht, «Als App installieren».
   */
  const WECHSEL_MS = 9000;
  const ZULETZT_KEY = "arcade.zuletzt";
  // Das Regal: welcher Filter gilt (bis die Sitzung endet – wer aus einem
  // Spiel zurückkommt, findet ihn wieder), wie lange ein Spiel «neu» ist und
  // was «knapp dran» heisst: höchstens so viel hinter dem Platz davor (ein
  // Anteil von dessen Punkten – mindestens aber ein Punkt).
  const REGAL_KEY = "arcade.regal";
  const NEU_TAGE = 14;
  const KNAPP_ANTEIL = 0.15;
  const REGAL_FILTER = [
    { id: "alle", wort: "Alle" },
    { id: "neu", wort: "Neu", wie: "Seit höchstens zwei Wochen dabei – das neueste zuerst." },
    { id: "nie", wort: "Nie gespielt", wie: "Hier steht noch keine Runde von dir in der Rangliste." },
    { id: "vorne", wort: "Hier bin ich vorne", wie: "Hier hältst du den Rekord." },
    { id: "knapp", wort: "Knapp dran", wie: "Höchstens 15 % hinter dem Platz vor dir – das nächste zuerst." },
  ];
  // Eine Zahl mit ihrer Einheit – «1 Block», «3 Blöcke». highscore.js kennt
  // nur die Mehrzahl.
  const EINZAHL = { Blätter: "Blatt", Blöcke: "Block", Fische: "Fisch", Fänge: "Fang", Kacheln: "Kachel", Kontakte: "Kontakt", Perlen: "Perle", Punkte: "Punkt", Sterne: "Stern" };
  function mitEinheit(wert, spiel) {
    const viele = einheit(spiel);
    return `${wert} ${wert === 1 ? EINZAHL[viele] || viele : viele}`;
  }
  // Oben ein Bild (false) oder ein laufender Film (true).
  const FILME = false;
  // Breite durch Höhe der beiden Formate.
  const FILMFORMATE = { quer: 1280 / 720, hoch: 540 / 960 };

  // Die Fassung dieser Datei (mini-games.js?v=…): Sie hängt auch an Bildern
  // und Filmen – wer sie neu aufnimmt, zählt die Fassung hoch.
  const FASSUNG_HIER = (() => {
    try { return new URL(document.currentScript?.src || "", window.location.href).searchParams.get("v") || ""; } catch { return ""; }
  })();

  const ruhigHier = () => Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches);

  function filmPfad(spiel, art, format = "quer") {
    const seite = NACH_ID.get(spiel)?.seite || spiel;
    return `/filme/${seite}-${format}.${art}${FASSUNG_HIER ? `?v=${FASSUNG_HIER}` : ""}`;
  }

  // Das Bild eines Spiels: art "quer", "hoch" oder "klein" (für die Zeile).
  function bildPfad(spiel, art) {
    const seite = NACH_ID.get(spiel)?.seite || spiel;
    return `/bilder/${seite}-${art}.webp${FASSUNG_HIER ? `?v=${FASSUNG_HIER}` : ""}`;
  }

  // Welches Format in eine Fläche gehört: das, dessen Form ihr näher ist – es
  // füllt sie, und es fällt am wenigsten davon weg.
  function filmFuer(breit, hoch) {
    if (!breit || !hoch) return "quer";
    const weg = (form) => Math.abs(Math.log((breit / hoch) / form));
    return weg(FILMFORMATE.hoch) < weg(FILMFORMATE.quer) ? "hoch" : "quer";
  }

  // Das Zeichen der arcade: die zwei Winkel von alae.app als 8-Bit-Figur, wie
  // im App-Icon (icons/icon.svg) – nur die Blöcke, ohne Grund und Sterne.
  const MARKE = '<svg viewBox="81 142 350 200" shape-rendering="crispEdges" aria-hidden="true">'
    + '<path fill="#ffffff" d="M156 142h25v25h-25z"/>'
    + '<path fill="#d3d0df" d="M181 142h25v25h-25zM181 167h25v25h-25zM181 192h50v25h-50zM181 217h50v25h-50z"/>'
    + '<path fill="#FE7971" d="M306 142h25v25h-25zM306 167h25v25h-25zM281 192h50v25h-50zM281 217h50v25h-50zM256 242h50v25h-50zM256 267h50v25h-50zM231 292h50v25h-50zM231 317h50v25h-50z"/>'
    + '<path fill="#e9645c" d="M331 142h25v25h-25zM331 167h25v25h-25zM331 192h50v25h-50zM331 217h50v25h-50zM356 242h50v25h-50zM356 267h50v25h-50zM381 292h50v25h-50zM381 317h50v25h-50z"/>'
    + '<path fill="#ECEDF2" d="M156 167h25v25h-25zM131 192h50v25h-50zM131 217h50v25h-50zM106 242h50v25h-50zM106 267h50v25h-50zM81 292h50v25h-50zM81 317h50v25h-50z"/>'
    + '</svg>';

  // Das Logo als Link zur Startseite: das Zeichen und «arcade». Steht oben auf
  // jeder Seite, die einen eigenen Kopf hat (Startseite, Turnier, Multiplayer,
  // Adminbereich).
  function marke(klasse = "") {
    const knoten = el("a", `ar-marke ${klasse}`.trim());
    knoten.href = "/";
    knoten.setAttribute("aria-label", "arcade – zur Startseite");
    const zeichen = el("span", "ar-marke-zeichen");
    zeichen.innerHTML = MARKE;
    knoten.append(zeichen, el("span", "ar-marke-wort", "arcade"));
    return knoten;
  }

  // Der Film einer Ebene der Bühne: ein Video mit Standbild. Ohne Ton, in der
  // Schleife, im Browser eingebettet (playsinline – sonst öffnet das iPhone
  // ihn bildschirmfüllend).
  function filmKnoten(klasse) {
    const film = el("video", klasse);
    film.muted = true;
    film.defaultMuted = true;
    film.loop = true;
    film.playsInline = true;
    film.preload = "auto";
    film.setAttribute("muted", "");
    film.setAttribute("playsinline", "");
    film.setAttribute("aria-hidden", "true");
    film.disablePictureInPicture = true;
    return film;
  }

  // Eine Ebene oben, wenn dort Bilder stehen.
  function bildKnoten(klasse) {
    const bild = el("img", klasse);
    bild.alt = "";
    bild.decoding = "async";
    bild.draggable = false;
    bild.setAttribute("aria-hidden", "true");
    return bild;
  }

  function spiele(film) {
    if (!FILME || ruhigHier()) return;
    const versuch = film.play?.();
    if (versuch?.catch) versuch.catch(() => { /* ohne Erlaubnis bleibt das Standbild */ });
  }

  // Zwei Buchstaben für den Kreis neben dem Namen.
  function kuerzel(wer) {
    const teile = String(wer || "").trim().split(/\s+/).filter(Boolean);
    if (!teile.length) return "?";
    return (teile.length > 1 ? teile[0][0] + teile[1][0] : teile[0].slice(0, 2)).toLocaleUpperCase("de");
  }

  // Wer gerade spielt, in einem Satz (im Turnier): «Joshua spielt gerade»,
  // «Joshua und Mia spielen gerade», «Joshua, Mia und 2 weitere spielen
  // gerade».
  function spielenSatz(namen) {
    const liste = [...new Set(namen)];
    if (!liste.length) return "";
    return `${namenListe(liste)} ${liste.length === 1 ? "spielt" : "spielen"} gerade`;
  }
  // «Joshua», «Joshua und Mia», «Joshua, Mia und Leo», «Joshua, Mia und 2
  // weitere».
  function namenListe(namen) {
    const liste = [...new Set(namen)];
    if (liste.length > 3) return `${liste.slice(0, 2).join(", ")} und ${liste.length - 2} weitere`;
    return liste.length > 1 ? `${liste.slice(0, -1).join(", ")} und ${liste[liste.length - 1]}` : liste[0] || "";
  }

  // Ein runder Knopf mit einem Zeichen, oben rechts und in den Fenstern.
  function rundKnopf(klasse, icon, wort) {
    const knoten = mitIcon("button", `ar-rund ${klasse}`, icon);
    knoten.type = "button";
    knoten.title = wort;
    knoten.setAttribute("aria-label", wort);
    return knoten;
  }

  // Ein Fenster über der Seite: die Rangliste eines Spiels, die
  // Gesamtwertung, die Installation. <dialog> hält den Fokus darin und
  // schliesst mit Escape; ein Tipp daneben schliesst es auch.
  function fenster(ueberschrift, inhalt, { ueber = "", klasse = "" } = {}) {
    const dlg = el("dialog", `ar-fenster ${klasse}`.trim());
    dlg.setAttribute("aria-label", ueber ? `${ueber}: ${ueberschrift}` : ueberschrift);
    const kopf = el("div", "ar-fenster-kopf");
    const texte = el("div", "ar-fenster-texte");
    if (ueber) texte.append(el("p", "ar-fenster-ueber", ueber));
    texte.append(el("h2", "ar-fenster-titel", ueberschrift));
    const zu = rundKnopf("ar-fenster-zu", "zu", "Schliessen");
    zu.addEventListener("click", () => dlg.close());
    kopf.append(texte, zu);
    const koerper = el("div", "ar-fenster-inhalt");
    koerper.append(inhalt);
    dlg.append(kopf, koerper);
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
    dlg.addEventListener("close", () => { window.ArcadeKlang?.ton?.("fenster", { laut: 0.7 }); dlg.remove(); });
    window.ArcadeKlang?.ton?.("fenster");
    document.body.append(dlg);
    if (dlg.showModal) dlg.showModal();
    else {
      // Ohne <dialog>: offen hinlegen, Escape schliesst.
      dlg.setAttribute("open", "");
      dlg.close = () => { dlg.remove(); dlg.dispatchEvent(new Event("close")); };
      document.addEventListener("keydown", (e) => { if (e.key === "Escape" && dlg.isConnected) dlg.close(); });
    }
    return dlg;
  }

  // Der Kopf der arcade: links die Marke (oder, im Turnier, sein Name),
  // rechts der Weg in den Adminbereich, der Pokal, der Name und das Vollbild.
  // beiNamen: was nach einem neuen Namen geschieht.
  function arcadeKopf({ signal, links = null, mitPokal = true, beiNamen = null, mitTurnieren = false } = {}) {
    const kopf = el("header", "ar-kopf");
    if (links) kopf.append(links);
    else {
      // Die Überschrift der Seite, für alle, die sie nicht sehen.
      kopf.append(marke(), el("h1", "ar-unsichtbar", "arcade"));
    }
    const rechts = el("div", "ar-kopf-rechts");
    rechts.append(offlineZeichen(signal));
    const zumAdmin = adminKnopf();
    if (zumAdmin) rechts.append(zumAdmin);
    let pokal = null;
    if (mitPokal) {
      pokal = rundKnopf("ar-pokal", "pokal", "Gesamtwertung über alle Spiele");
      pokal.setAttribute("aria-haspopup", "dialog");
      rechts.append(pokal);
    }
    rechts.append(nameChip(signal, beiNamen, { turniere: mitTurnieren }));
    const voll = window.LernappVollbild?.knopf?.("mini-vollbild ar-rund");
    if (voll) rechts.append(voll);
    kopf.append(rechts);
    return { kopf, rechts, pokal };
  }

  // ---------------------------------------------------------------------------
  // Das Regal: alle Spiele auf einen Blick
  // ---------------------------------------------------------------------------
  /*
   * Ein Blatt, das von unten hochkommt – ein <dialog>: Er hält den Fokus,
   * Escape schliesst ihn, ein Tipp daneben auch, und wer oben am Griff nach
   * unten zieht, schiebt ihn weg. Darin oben «Alle Spiele» und die Filter,
   * darunter die Spiele als Raster: das Bild so gross, dass man sieht, was
   * man darin tut, der Name, wer den Rekord hält – und, wo man selbst in der
   * Liste steht, der eigene Platz auf dem Bild. Ein Tipp auf ein Spiel
   * schliesst das Regal, und sein Bild fliegt auf die Bühne.
   *
   * Gebaut wird es beim ersten Öffnen und bleibt dann stehen. Die Zahlen
   * kommen aus denselben Listen wie die Rangliste (daten) – kommen sie
   * neu, zeichnet es sich neu.
   *
   * Es gehört zur Bühne mit allen Spielen (arcadeBuehne, regal) und steht
   * auch über dem Wochencup (startRegal) – dort, ohne die Seite zu
   * wechseln: Wer es schliesst, ist wieder auf der Startseite.
   *
   *   reihenfolge   die Spiele, in ihrer Reihenfolge
   *   aktuell()     welches gerade auf der Bühne steht (markiert)
   *   beiAuf()      es geht auf
   *   weg(spiel)    ein Link: Ein Tipp auf das Spiel führt gleich dorthin,
   *                 und das Regal bleibt offen, bis die Seite wechselt –
   *                 oder "", dann:
   *   beiWahl(spiel, { von, ab })  das Regal ist schon zu; das Bild soll
   *                 von dort (ab), wo es eben stand (von), auf die Bühne
   *                 fliegen
   *
   * Die Listen: daten({ listen, geladen, ladefehler }).
   */
  function regalBlatt({ signal, reihenfolge, aktuell = () => "", beiAuf = null, weg = () => "", beiWahl = () => {} }) {
    let listen = new Map();
    let geladen = false;
    let ladefehler = false;
    let regalFenster = null;
    let regalFilter = "alle";
    try { regalFilter = sessionStorage.getItem(REGAL_KEY) || "alle"; } catch { regalFilter = "alle"; }
    if (!REGAL_FILTER.some((f) => f.id === regalFilter)) regalFilter = "alle";
    const regalKacheln = new Map();
    const regalChips = new Map();
    let regalInhalt = null;
    let regalRaster = null;
    let regalWie = null;
    let regalLeer = null;
    let regalSchliesst = false;

    const zahl = (wert) => Number(wert) || 0;
    function istNeu(spiel, jetzt = Date.now()) {
      const seit = SEIT[spiel] ? new Date(`${SEIT[spiel]}T00:00:00`).getTime() : NaN;
      return Number.isFinite(seit) && jetzt - seit < NEU_TAGE * 24 * 60 * 60 * 1000;
    }

    // Wo ich in einem Spiel stehe: mein Eintrag, wer vorne liegt, wer direkt
    // vor mir steht (der Nächste mit mehr Punkten – wer gleich viel hat,
    // teilt meinen Platz) und wie viel bis dorthin fehlt.
    function regalStand(spiel) {
      const liste = listen.get(spiel) || [];
      const ich = liste.find((e) => e.eigen) || null;
      let vor = null;
      if (ich && ich.platz > 1) {
        for (let i = liste.indexOf(ich) - 1; i >= 0; i -= 1) {
          if (zahl(liste[i].punkte) > zahl(ich.punkte)) { vor = liste[i]; break; }
        }
      }
      const fehlt = vor ? zahl(vor.punkte) - zahl(ich.punkte) : 0;
      return {
        oben: liste[0] || null,
        ich,
        vor,
        fehlt,
        knapp: Boolean(vor) && fehlt <= Math.max(1, zahl(vor.punkte) * KNAPP_ANTEIL),
      };
    }

    // Die Spiele eines Filters, in der Reihenfolge, in der sie dastehen. Die
    // Filter, die nach den eigenen Plätzen fragen, brauchen die Listen: null,
    // solange sie nicht da sind.
    function regalAuswahl(filter) {
      const vorher = (a, b) => reihenfolge.indexOf(a) - reihenfolge.indexOf(b);
      if (filter === "neu") {
        const jetzt = Date.now();
        return reihenfolge.filter((s) => istNeu(s, jetzt))
          .sort((a, b) => String(SEIT[b]).localeCompare(String(SEIT[a])) || vorher(a, b));
      }
      if (filter === "alle") return reihenfolge;
      if (!geladen) return null;
      const stand = new Map(reihenfolge.map((s) => [s, regalStand(s)]));
      if (filter === "nie") return reihenfolge.filter((s) => !stand.get(s).ich);
      if (filter === "vorne") return reihenfolge.filter((s) => stand.get(s).ich?.platz === 1);
      if (filter === "knapp") {
        const anteil = (s) => stand.get(s).fehlt / Math.max(1, zahl(stand.get(s).vor.punkte));
        return reihenfolge.filter((s) => stand.get(s).knapp).sort((a, b) => anteil(a) - anteil(b) || vorher(a, b));
      }
      return reihenfolge;
    }

    // Was dasteht, wenn ein Filter nichts findet.
    function regalLeerSatz(filter) {
      const mitName = Boolean(name());
      if (filter === "neu") return "Gerade ist kein Spiel neu.";
      if (filter === "nie") return "Du hast schon jedes Spiel gespielt. Stark!";
      if (filter === "vorne") {
        return mitName ? "Noch nirgends vorne. Such dir ein Spiel aus und hol dir den Rekord."
          : "Spiel eine Runde mit deinem Namen – dann steht hier, wo du vorne bist.";
      }
      if (filter === "knapp") {
        return mitName ? "Gerade bist du nirgends knapp hinter jemandem."
          : "Spiel eine Runde mit deinem Namen – dann steht hier, wo du knapp dran bist.";
      }
      return "";
    }

    // Eine Kachel im Regal: oben das Bild – darauf «Neu» und der eigene
    // Platz –, darunter der Name und wer den Rekord hält. Zwei Knöpfe: Das
    // Bild führt ins Spiel (oder auf die Bühne), Name und Rekord öffnen die
    // Rangliste – über dem Regal, das offen bleibt.
    function regalKachel(spiel) {
      const k = el("div", "ar-regal-kachel");
      k.dataset.spiel = spiel;
      const rahmen = el("button", "ar-regal-bild");
      rahmen.type = "button";
      const bild = el("img", "ar-regal-foto");
      bild.alt = "";
      bild.loading = "lazy";
      bild.decoding = "async";
      bild.draggable = false;
      bild.src = bildPfad(spiel, "klein");
      bild.addEventListener("error", () => k.classList.add("ohne-bild"), { once: true });
      const neu = el("span", "ar-regal-neu", "Neu");
      const platz = el("span", "ar-regal-platz");
      rahmen.append(bild, neu, platz);
      const text = el("button", "ar-regal-text");
      text.type = "button";
      text.setAttribute("aria-haspopup", "dialog");
      const rekord = el("span", "ar-regal-rekord");
      const ziel = el("span", "ar-regal-ziel");
      text.append(el("span", "ar-regal-name", titel(spiel)), rekord, ziel);
      k.append(rahmen, text);
      // Wo das Bild stand, bevor das Regal zugeht – von dort fliegt es.
      rahmen.addEventListener("click", () => {
        const link = weg(spiel);
        if (link) { window.location.href = link; return; }
        const ab = bild.getBoundingClientRect();
        regalZu({ sofort: true });
        beiWahl(spiel, { von: bild, ab });
      });
      text.addEventListener("click", () => regalRangliste(spiel));
      return { k, rahmen, text, neu, platz, rekord, ziel };
    }

    // Die Rangliste eines Spiels, über dem Regal: dieselbe Liste wie auf der
    // Kachel. Kommen die Listen neu, zeichnet sie sich mit.
    const offeneListen = new Set();
    function regalRangliste(spiel) {
      const { dlg, zeichne } = ranglisteFenster(spiel, () => ({ liste: listen.get(spiel) || [], geladen, ladefehler }));
      offeneListen.add(zeichne);
      dlg.addEventListener("close", () => offeneListen.delete(zeichne));
    }

    function regalKachelZeigen(t, spiel, { oben, ich, vor, fehlt }) {
      const jetzt = aktuell();
      t.k.classList.toggle("ist-aktiv", spiel === jetzt);
      t.rahmen.setAttribute("aria-current", spiel === jetzt ? "true" : "false");
      const neu = istNeu(spiel);
      t.neu.hidden = !neu;
      // Der Rekord: die Krone, wer ihn hält, und die Zahl.
      t.rekord.innerHTML = "";
      t.rekord.hidden = ladefehler;
      t.rekord.classList.toggle("ist-frei", geladen && !oben);
      t.rekord.append(mitIcon("span", "ar-regal-krone", "krone"));
      if (!geladen) t.rekord.append(el("span", "ar-regal-wer", "…"));
      else if (!oben) t.rekord.append(el("span", "ar-regal-wer", "Rekord frei"));
      else t.rekord.append(el("span", "ar-regal-wer", oben.name), el("span", "ar-regal-wert", String(oben.punkte)));
      // Der eigene Platz, oben rechts auf dem Bild – die ersten drei golden,
      // silbern, bronzen.
      t.platz.hidden = !ich;
      t.platz.textContent = ich ? `Du ${ich.platz}.` : "";
      t.platz.classList.remove("ist-platz-1", "ist-platz-2", "ist-platz-3");
      if (ich && [1, 2, 3].includes(ich.platz)) t.platz.classList.add(`ist-platz-${ich.platz}`);
      // Nur unter «Knapp dran»: wie viel bis zum Platz davor fehlt.
      const ziel = regalFilter === "knapp" && vor ? `Noch ${mitEinheit(fehlt, spiel)} bis Platz ${vor.platz}` : "";
      t.ziel.textContent = ziel;
      t.ziel.hidden = !ziel;
      const teile = [titel(spiel)];
      if (neu) teile.push("neu");
      if (geladen && oben) teile.push(`Rekord: ${oben.name} mit ${mitEinheit(zahl(oben.punkte), spiel)}`);
      else if (geladen) teile.push("Rekord frei");
      if (ich) teile.push(`du bist auf Platz ${ich.platz}`);
      if (ziel) teile.push(ziel);
      t.rahmen.setAttribute("aria-label", teile.join(" – "));
      t.text.setAttribute("aria-label", `Rangliste: ${titel(spiel)}${geladen && oben ? ` – Rekord: ${oben.name} mit ${mitEinheit(zahl(oben.punkte), spiel)}` : ""}`);
    }

    // Das Regal neu zeichnen: die Filter mit ihrer Zahl, die Spiele, die
    // dazugehören, in ihrer Reihenfolge. oben: wieder an den Anfang; neu: die
    // Kacheln treten auf (nach einem Wechsel des Filters).
    function regalZeichnen({ oben = false, neu = false } = {}) {
      if (!regalFenster || signal.aborted) return;
      REGAL_FILTER.forEach((f) => {
        const { chip, anzahl } = regalChips.get(f.id);
        const an = f.id === regalFilter;
        chip.classList.toggle("ist-an", an);
        chip.setAttribute("aria-pressed", String(an));
        const liste = regalAuswahl(f.id);
        anzahl.textContent = liste ? String(liste.length) : "";
        anzahl.hidden = !liste;
      });
      const filter = REGAL_FILTER.find((f) => f.id === regalFilter);
      regalWie.textContent = filter?.wie || "";
      regalWie.hidden = !filter?.wie;

      const gezeigt = regalAuswahl(regalFilter) || [];
      const da = new Set(gezeigt);
      // Nur umstellen, wenn sich die Reihenfolge ändert: Eine Kachel, die
      // verschoben wird, verliert den Fokus.
      const steht = [...regalRaster.children].map((k) => k.dataset.spiel).filter((s) => da.has(s));
      if (steht.join() !== gezeigt.join()) gezeigt.forEach((s) => regalRaster.append(regalKacheln.get(s).k));
      gezeigt.forEach((s, i) => regalKacheln.get(s).k.style.setProperty("--ar-i", String(i)));
      regalKacheln.forEach((t, s) => {
        t.k.hidden = !da.has(s);
        regalKachelZeigen(t, s, regalStand(s));
      });

      let leer = "";
      if (!regalAuswahl(regalFilter)) {
        leer = ladefehler ? "Die Ranglisten sind gerade nicht zu haben. Probier es später noch einmal." : "Wird geladen...";
      } else if (!gezeigt.length) {
        leer = regalLeerSatz(regalFilter);
      }
      regalLeer.textContent = leer;
      regalLeer.hidden = !leer;
      if (neu && !ruhigHier()) {
        regalRaster.classList.remove("ist-neu");
        void regalRaster.offsetWidth;
        regalRaster.classList.add("ist-neu");
      }
      if (oben) regalInhalt.scrollTop = 0;
    }

    function regalFiltern(filter) {
      regalFilter = filter;
      try { sessionStorage.setItem(REGAL_KEY, filter); } catch { /* privates Fenster */ }
      regalZeichnen({ oben: true, neu: true });
    }

    function regalBauen() {
      if (regalFenster) return regalFenster;
      const dlg = el("dialog", "ar-regal");
      dlg.setAttribute("aria-label", "Alle Spiele");
      const blatt = el("div", "ar-regal-blatt");
      const kopf = el("div", "ar-regal-kopf");
      // Oben der Griff, der Titel und Schliessen – hier lässt sich das Blatt
      // nach unten wegziehen.
      const oben = el("div", "ar-regal-oben");
      const griff = el("span", "ar-regal-griff");
      griff.setAttribute("aria-hidden", "true");
      const ueberschrift = el("h2", "ar-regal-titel", "Alle Spiele ");
      ueberschrift.append(el("span", "ar-regal-zahl", String(reihenfolge.length)));
      const zu = rundKnopf("ar-regal-zu", "zu", "Schliessen");
      zu.addEventListener("click", () => regalZu());
      oben.append(griff, ueberschrift, zu);
      // Die Filter: je ein Tipp, und daneben, wie viele Spiele es sind.
      const filter = el("div", "ar-regal-filter");
      filter.setAttribute("role", "group");
      filter.setAttribute("aria-label", "Filter");
      REGAL_FILTER.forEach((f) => {
        const chip = el("button", "ar-regal-chip");
        chip.type = "button";
        chip.dataset.filter = f.id;
        const anzahl = el("span", "ar-regal-chip-zahl");
        chip.append(el("span", "ar-regal-chip-wort", f.wort), anzahl);
        chip.addEventListener("click", () => regalFiltern(f.id));
        regalChips.set(f.id, { chip, anzahl });
        filter.append(chip);
      });
      regalWie = el("p", "ar-regal-wie");
      kopf.append(oben, filter, regalWie);
      regalInhalt = el("div", "ar-regal-inhalt");
      regalLeer = el("p", "ar-regal-leer");
      regalRaster = el("div", "ar-regal-raster");
      reihenfolge.forEach((spiel) => {
        const t = regalKachel(spiel);
        regalKacheln.set(spiel, t);
        regalRaster.append(t.k);
      });
      regalInhalt.append(regalLeer, regalRaster);
      blatt.append(kopf, regalInhalt);
      dlg.append(blatt);

      // Ein Tipp daneben (auf den Schleier) und Escape schliessen – mit dem
      // Blatt, das hinuntergleitet.
      dlg.addEventListener("click", (e) => { if (e.target === dlg) regalZu(); });
      dlg.addEventListener("cancel", (e) => { e.preventDefault(); regalZu(); });
      dlg.addEventListener("close", () => {
        regalSchliesst = false;
        dlg.getAnimations?.().forEach((a) => a.cancel());
        dlg.style.transform = "";
        window.ArcadeKlang?.ton?.("fenster", { laut: 0.7 });
      });
      // Am Griff nach unten ziehen: Das Blatt folgt dem Finger; weit genug
      // oder schnell genug, und es geht zu – sonst gleitet es zurück.
      let zug = null;
      oben.addEventListener("pointerdown", (e) => {
        if ((e.pointerType === "mouse" && e.button !== 0) || e.target.closest?.("button")) return;
        zug = { y: e.clientY, id: e.pointerId, zeit: performance.now() };
        try { oben.setPointerCapture(e.pointerId); } catch { /* egal */ }
      });
      oben.addEventListener("pointermove", (e) => {
        if (!zug || e.pointerId !== zug.id) return;
        const dy = Math.max(0, e.clientY - zug.y);
        dlg.style.transform = dy ? `translateY(${dy}px)` : "";
      });
      const loslassen = (e, abgebrochen) => {
        if (!zug || e.pointerId !== zug.id) return;
        const dy = Math.max(0, e.clientY - zug.y);
        const tempo = dy / Math.max(1, performance.now() - zug.zeit);
        zug = null;
        if (!abgebrochen && (dy > 90 || (dy > 24 && tempo > 0.6))) { regalZu(); return; }
        if (dy && dlg.animate && !ruhigHier()) {
          dlg.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 200, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
        }
        dlg.style.transform = "";
      };
      oben.addEventListener("pointerup", (e) => loslassen(e, false));
      oben.addEventListener("pointercancel", (e) => loslassen(e, true));

      if (!dlg.showModal) {
        // Ohne <dialog>: offen hinlegen, Escape schliesst.
        dlg.showModal = () => dlg.setAttribute("open", "");
        dlg.close = () => { dlg.removeAttribute("open"); dlg.dispatchEvent(new Event("close")); };
        document.addEventListener("keydown", (e) => { if (e.key === "Escape" && dlg.hasAttribute("open")) regalZu(); }, { signal });
      }
      document.body.append(dlg);
      regalFenster = dlg;
      return dlg;
    }

    function regalAuf() {
      if (signal.aborted) return;
      beiAuf?.();
      const dlg = regalBauen();
      if (dlg.open || dlg.hasAttribute("open")) return;
      regalSchliesst = false;
      dlg.style.transform = "";
      regalZeichnen({ oben: true });
      dlg.showModal();
      window.ArcadeKlang?.ton?.("fenster");
    }

    // Zu: das Blatt gleitet hinunter – oder, wenn ein Spiel gewählt ist,
    // sofort, damit sein Bild über der Seite fliegen kann.
    function regalZu({ sofort = false } = {}) {
      const dlg = regalFenster;
      if (!dlg || !(dlg.open || dlg.hasAttribute("open"))) return;
      if (sofort || ruhigHier() || !dlg.animate) { dlg.close(); return; }
      if (regalSchliesst) return;
      regalSchliesst = true;
      const von = dlg.style.transform || "translateY(0)";
      const zu = () => { if (dlg.open || dlg.hasAttribute("open")) dlg.close(); };
      dlg.animate([{ transform: von }, { transform: "translateY(100%)" }], { duration: 240, easing: "cubic-bezier(0.4, 0, 1, 1)", fill: "forwards" })
        .finished.then(zu, zu);
    }

    signal.addEventListener("abort", () => regalFenster?.remove(), { once: true });
    return {
      auf: regalAuf,
      zu: regalZu,
      daten({ listen: neu = null, geladen: da = false, ladefehler: fehler = false } = {}) {
        if (signal.aborted) return;
        ladefehler = Boolean(fehler);
        geladen = Boolean(da) && !ladefehler;
        if (neu) listen = neu;
        regalZeichnen();
        offeneListen.forEach((zeichne) => zeichne());
      },
    };
  }

  /*
   * Die Bühne der arcade, auf der Startseite wie im Turnier: oben das Bild des
   * gewählten Spiels, darunter (quer: daneben) die Leiste mit Name, Rangliste
   * und Play, ganz unten die Spiele in einer Zeile.
   *
   *   reihenfolge   die Spiele der Zeile
   *   favoriten     durch diese blättert die Uhr (sonst durch alle)
   *   start         das Spiel, das zuerst oben steht
   *   ruhig         die Uhr blättert nicht von selbst – wer aus einem Spiel
   *                 kommt, will dort weitermachen
   *   vorne         was vorne in der Zeile steht (die Turniere der Startseite)
   *   weg(spiel)    { link }: wohin Play und ein Tipp aufs Bild führen – oder
   *                 { sperre }: warum es gerade nicht geht (Turnier)
   *   aus           die Turnier-Kennung für den ▶ in der Rangliste
   *   turnier       das Turnier dazu (ansehbareLaeufe)
   *   ansehbar      ob es den ▶ überhaupt gibt
   *   liveWirt      wo der Knopf «● 3 live» hinkommt (oben im Kopf) – wer
   *                 gerade spielt (spielen); ohne ihn gibt es keinen
   *   liveVorne     ob er dort vorne steht (sonst hinten)
   *   kachelMarke   die Marke rechts oben auf einer Kachel (markenZeigen)
   *   etikett       das Etikett links oben auf einer Kachel und über dem
   *                 Namen (etikettenZeigen) – das Bonusspiel im Wochencup
   *   regal         links vor der Zeile das Regal mit allen Spielen und den
   *                 Filtern (nur die Startseite)
   *
   * Die Ergebnisse reicht die Seite nach, sobald sie da sind – und jedes Mal,
   * wenn sie sich ändern: daten({ listen, fehler, verdeckt }). neu() zeichnet
   * Leiste und Rangliste, wenn sich nur weg() geändert hat.
   */
  function arcadeBuehne(wirt, {
    signal,
    reihenfolge,
    favoriten = [],
    start = reihenfolge[0],
    ruhig = false,
    vorne = null,
    weg = (spiel) => ({ link: spielLink(spiel) }),
    aus = "",
    turnier = null,
    ansehbar = true,
    liveWirt = null,
    liveVorne = true,
    regal = false,
    oberteil = null,
    kachelMarke = null,
    etikett = null,
    voll = false,
  }) {
    // --- Oben das Bild, darunter die Leiste ----------------------------------
    const buehne = el("section", "ar-buehne");
    buehne.setAttribute("aria-label", "Gewähltes Spiel");
    // Das Fenster oben ist ein Weg ins Spiel: ein Tipp darauf startet es.
    const filme = el("a", "ar-filme");
    const ebenen = FILME ? [filmKnoten("ar-film"), filmKnoten("ar-film")] : [bildKnoten("ar-film"), bildKnoten("ar-film")];
    filme.append(...ebenen);
    const leiste = el("div", "ar-leiste");
    const titelZeile = el("h2", "ar-titel");
    const titelWirt = el("div", "ar-titel-wirt");
    // Über dem Namen, wo ein Spiel ein Etikett trägt (etikett): was es ist –
    // «Bonusspiel am Wochenende».
    const titelUeber = el("p", "ar-titel-ueber");
    titelUeber.hidden = true;
    titelWirt.append(titelUeber, titelZeile);
    const aktionen = el("div", "ar-aktionen");
    const rang = el("button", "ar-rang");
    rang.type = "button";
    rang.setAttribute("aria-haspopup", "dialog");
    const play = mitIcon("a", "ar-play", "play");
    // Wo es gerade nicht geht (im Turnier): an der Stelle von Play ein
    // Schloss, und unten auf dem Bild, warum.
    const zu = mitIcon("span", "ar-zu", "schloss");
    zu.setAttribute("role", "img");
    const grund = mitIcon("span", "ar-grund", "schloss", "");
    grund.hidden = true;
    filme.append(grund);
    aktionen.append(rang, play);
    leiste.append(titelWirt, aktionen);
    // Darüber, wo die Seite es will (der Wochencup, turnier.js): ihr Kopf –
    // hochkant über dem Bild, quer neben ihm über der Leiste.
    if (oberteil) {
      buehne.classList.add("mit-oberteil");
      buehne.append(oberteil);
    }
    buehne.append(filme, leiste);
    wirt.append(buehne);
    // Oben im Kopf: wer gerade spielt, als ein Knopf (liveZeigen). Er steht
    // nur, solange jemand spielt, und ändert dann nur seine Zahl.
    const liveKnopf = el("button", "ar-live-knopf");
    liveKnopf.type = "button";
    liveKnopf.hidden = true;
    liveKnopf.setAttribute("aria-haspopup", "dialog");
    const liveZahl = el("span", "ar-live-zahl");
    liveKnopf.append(el("span", "ar-live-punkt"), liveZahl, el("span", "ar-live-wort", "live"));
    if (liveWirt && liveVorne) liveWirt.prepend(liveKnopf);
    else if (liveWirt) liveWirt.append(liveKnopf);
    signal?.addEventListener("abort", () => liveKnopf.remove(), { once: true });

    // --- Unten: die Spiele in einer Zeile --------------------------------------
    const kacheln = new Map();
    const auswahl = el("nav", "ar-auswahl");
    auswahl.setAttribute("aria-label", "Spiele");
    const spur = el("div", "ar-spur");
    if (vorne) spur.append(vorne);
    reihenfolge.forEach((spiel, i) => {
      const k = kachelBauen(spiel);
      k.style.setProperty("--ar-i", String(i));
      kacheln.set(spiel, k);
      spur.append(k);
    });
    const zurueck = mitIcon("button", "ar-blaettern ist-zurueck", "pfeil");
    const vor = mitIcon("button", "ar-blaettern ist-vor", "pfeil");
    zurueck.type = "button";
    vor.type = "button";
    zurueck.setAttribute("aria-label", "Spiele zurückblättern");
    vor.setAttribute("aria-label", "Spiele weiterblättern");
    const blaettern = (richtung) => spur.scrollBy({ left: richtung * spur.clientWidth * 0.8, behavior: ruhigHier() ? "auto" : "smooth" });
    zurueck.addEventListener("click", () => blaettern(-1));
    vor.addEventListener("click", () => blaettern(1));
    const knoepfe = () => {
      zurueck.disabled = spur.scrollLeft < 8;
      vor.disabled = spur.scrollLeft + spur.clientWidth > spur.scrollWidth - 8;
    };
    spur.addEventListener("scroll", knoepfe, { passive: true });
    // Das Regal: links vor der Zeile ein Knopf «Alle», darüber ein Griff –
    // ein Tipp auf den Knopf oder ein Wisch über die Zeile nach oben zieht es
    // hoch (regalAuf, weiter unten).
    let regalKnopf = null;
    if (regal) {
      regalKnopf = mitIcon("button", "ar-regal-knopf", "regal");
      regalKnopf.type = "button";
      regalKnopf.setAttribute("aria-haspopup", "dialog");
      regalKnopf.setAttribute("aria-label", `Alle ${reihenfolge.length} Spiele zeigen`);
      regalKnopf.title = "Alle Spiele – auch mit einem Wisch nach oben";
      regalKnopf.append(el("span", "ar-regal-knopf-wort", "Alle"), el("span", "ar-regal-knopf-zahl", String(reihenfolge.length)));
      const griff = el("span", "ar-griff");
      griff.setAttribute("aria-hidden", "true");
      auswahl.classList.add("mit-regal");
      auswahl.append(griff, regalKnopf);
    }
    // Wenige Spiele (der Wochencup): alle in einer Reihe über die ganze
    // Breite, ohne Blättern.
    if (voll) {
      auswahl.classList.add("ist-voll");
      auswahl.style.setProperty("--ar-n", String(Math.max(1, reihenfolge.length)));
    }
    auswahl.append(spur, zurueck, vor);
    wirt.append(auswahl);
    window.requestAnimationFrame(knoepfe);

    // --- Die Ergebnisse --------------------------------------------------------
    let listen = new Map();
    let geladen = false;
    let ladefehler = false;
    let verdeckt = false;
    const ansehen = new Map();
    // Was gerade in einem Fenster steht und neu gezeichnet wird, sobald die
    // Ergebnisse da sind.
    const offeneFenster = new Set();

    function kachelBauen(spiel) {
      const k = el("button", "ar-kachel");
      k.type = "button";
      k.dataset.spiel = spiel;
      const bild = el("img", "ar-kachel-bild");
      bild.alt = "";
      bild.loading = "lazy";
      bild.decoding = "async";
      bild.src = FILME ? filmPfad(spiel, "webp") : bildPfad(spiel, "klein");
      bild.addEventListener("error", () => k.classList.add("ohne-bild"), { once: true });
      const name = el("span", "ar-kachel-titel", titel(spiel));
      const zeit = el("span", "ar-zeit");
      k.append(bild, name, zeit);
      // Eine Marke oben rechts, wenn die Seite eine will (kachelMarke): der
      // eigene Platz, «offen», ab wann.
      if (kachelMarke) {
        const marke = el("span", "ar-kachel-marke");
        marke.hidden = true;
        k.append(marke);
      }
      if (etikett) {
        const schild = el("span", "ar-kachel-etikett");
        schild.hidden = true;
        k.append(schild);
      }
      k.setAttribute("aria-label", titel(spiel));
      k.addEventListener("click", () => waehle(spiel, { von: k, selbst: true }));
      // Am Computer: der Film läuft schon in der Kachel, solange die Maus
      // darauf liegt.
      let vorschau = null;
      k.addEventListener("pointerenter", (ereignis) => {
        if (!FILME || ereignis.pointerType !== "mouse" || ruhigHier()) return;
        vorschau = filmKnoten("ar-kachel-film");
        vorschau.src = filmPfad(spiel, "mp4");
        vorschau.addEventListener("playing", () => k.classList.add("spielt"), { once: true });
        k.insertBefore(vorschau, name);
        spiele(vorschau);
      });
      k.addEventListener("pointerleave", () => {
        k.classList.remove("spielt");
        vorschau?.remove();
        vorschau = null;
      });
      return k;
    }

    // Wer gerade spielt, je Spiel (im Turnier turnier.js amSpielen, sonst
    // spielendeHoeren): oben im Kopf ein Knopf «● 3 live», und ein Tipp
    // darauf zeigt sie alle (liveListeZeigen) – mit Spiel, Punkten und dem Weg
    // zum Zuschauen. In der Rangliste steht der grüne Punkt bei seinem Namen.
    // Je Spiel eine Liste von { name, link, punkte, pause }.
    //
    // Bis Oktober 2026 stand hier mehr: eine Leiste mit einer Karte je
    // Spieler zwischen Kopf und Bild, ein Satz unter dem Namen des Spiels und
    // ein Name auf jeder Kachel – und alles kam und ging, sobald jemand eine
    // Runde begann oder beendete. Bei sechs Spielern am selben Abend war das
    // Unruhe ohne Ende. Jetzt ändert sich auf der Seite selbst nur eine Zahl.
    let spielend = new Map();
    const spieltIn = (spiel) => new Map((spielend.get(spiel) || []).filter((s) => !s.fremd).map((s) => [String(s.name).toLocaleLowerCase("de"), s.link || ""]));

    function spielenZeigen() {
      liveZeigen();
    }

    function alleSpielenden() {
      const alle = [];
      spielend.forEach((liste, spiel) => liste.forEach((s) => alle.push({ ...s, spiel })));
      // Wer spielt, vor dem, der gerade Pause macht; sonst nach Namen.
      alle.sort((a, b) => Number(Boolean(a.pause)) - Number(Boolean(b.pause))
        || a.name.localeCompare(b.name, "de") || a.spiel.localeCompare(b.spiel));
      return alle;
    }

    function liveZeigen() {
      const alle = alleSpielenden();
      const namen = [...new Set(alle.map((s) => s.name))];
      liveKnopf.hidden = !alle.length;
      liveZahl.textContent = String(namen.length);
      const satz = alle.length ? `${spielenSatz(namen)} – antippen, um zuzuschauen` : "";
      liveKnopf.title = satz;
      liveKnopf.setAttribute("aria-label", satz || "Gerade spielt niemand");
      liveListeNeu?.();
    }

    // Die Liste dazu, im Fenster: je Spieler eine Karte. Die Karten bleiben
    // stehen, nur ihre Zahlen ändern sich – höchstens einmal je Sekunde.
    //
    // Stehen bleiben heisst: im Dokument bleiben. Bis November 2026 hängte
    // jede neue Zahl alle Karten noch einmal hinten an (append verschiebt
    // auch eine Karte, die schon dort steht) – und eine verschobene Karte
    // spielt ihren Auftritt von vorn. Bei jedem Punkt blinkte die ganze
    // Liste. Jetzt rückt eine Karte nur, wenn sich die Reihenfolge wirklich
    // ändert, und nur eine neue Karte tritt auf (ist-neu).
    let liveListeNeu = null;
    function liveListeZeigen() {
      const inhalt = el("div", "ar-live-liste");
      const karten = new Map();
      const leer = el("p", "mini-hinweis", "Gerade spielt niemand.");
      let zuletzt = 0;
      let spaeter = null;
      const zeichne = () => {
        zuletzt = performance.now();
        const alle = alleSpielenden();
        leer.hidden = alle.length > 0;
        if (inhalt.firstChild !== leer) inhalt.prepend(leer);
        const da = new Set();
        let davor = leer;
        alle.forEach((s) => {
          const schluessel = `${s.name}|${s.spiel}|${s.turnier || ""}`;
          da.add(schluessel);
          let k = karten.get(schluessel);
          if (!k) {
            k = liveKarte(s);
            karten.set(schluessel, k);
          }
          const wert = Number.isFinite(s.punkte) ? `${s.punkte} ${einheit(s.spiel)}` : "";
          if (k.wert.textContent !== wert) k.wert.textContent = wert;
          k.wert.hidden = !wert;
          k.pause.hidden = !s.pause;
          k.karte.classList.toggle("ist-pause", Boolean(s.pause));
          k.zuschauen.hidden = !s.link;
          if (s.link && k.zuschauen.getAttribute("href") !== s.link) k.zuschauen.href = s.link;
          if (davor.nextSibling !== k.karte) davor.after(k.karte);
          davor = k.karte;
        });
        karten.forEach((k, schluessel) => {
          if (da.has(schluessel)) return;
          k.karte.remove();
          karten.delete(schluessel);
        });
      };
      const neu = () => {
        window.clearTimeout(spaeter);
        const warten = 1000 - (performance.now() - zuletzt);
        if (warten <= 0) zeichne();
        else spaeter = window.setTimeout(zeichne, warten);
      };
      zeichne();
      liveListeNeu = neu;
      const dlg = fenster("Live", inhalt, { ueber: "Wer gerade spielt", klasse: "ist-live" });
      dlg.addEventListener("close", () => {
        window.clearTimeout(spaeter);
        if (liveListeNeu === neu) liveListeNeu = null;
      });
    }
    liveKnopf.addEventListener("click", liveListeZeigen);

    function liveKarte(s) {
      const karte = el("div", "ar-live-karte ist-neu");
      karte.addEventListener("animationend", (ereignis) => {
        if (ereignis.target === karte && ereignis.animationName === "ar-live-rein") karte.classList.remove("ist-neu");
      });
      karte.append(el("span", "ar-live-kreis", kuerzel(s.name)));
      const text = el("span", "ar-live-text");
      const zeile = el("span", "ar-live-zeile");
      zeile.append(el("strong", "", s.name), " spielt ");
      // Das Spiel: ein Tipp schliesst das Fenster und holt es nach oben, wo
      // es eine Kachel hat.
      if (kacheln.has(s.spiel)) {
        const wahl = el("button", "ar-live-spiel", titel(s.spiel));
        wahl.type = "button";
        wahl.addEventListener("click", () => {
          wahl.closest("dialog")?.close?.();
          waehle(s.spiel, { selbst: true });
        });
        zeile.append(wahl);
      } else {
        zeile.append(el("strong", "", titel(s.spiel)));
      }
      const neben = el("span", "ar-live-neben");
      if (s.turnier) neben.append(el("span", "ar-live-wo", `im Turnier ${s.turnier}`));
      const wert = el("span", "ar-live-wert");
      const pause = el("span", "ar-live-pause", "zwischen zwei Runden");
      pause.hidden = true;
      neben.append(wert, pause);
      text.append(zeile, neben);
      const zuschauen = mitIcon("a", "ar-live-zuschauen", "play", "Zuschauen");
      zuschauen.title = `${s.name} zuschauen`;
      karte.append(text, zuschauen);
      return { karte, wert, pause, zuschauen };
    }

    // Der Knopf zur Rangliste: die Krone und wer vorne liegt.
    function rangKnopf() {
      rang.innerHTML = "";
      const oben = verdeckt ? null : (listen.get(aktuell) || [])[0];
      rang.append(mitIcon("span", "ar-rang-krone", verdeckt ? "schloss" : "krone"));
      const text = el("span", "ar-rang-text");
      if (ladefehler) text.append(el("strong", "", "Rangliste"));
      else if (!geladen) text.append(el("strong", "", "…"));
      else if (verdeckt) text.append(el("strong", "", "verdeckt"));
      else if (!oben) text.append(el("strong", "", "Rekord frei"));
      else text.append(el("strong", "", oben.name), el("span", "", String(oben.punkte)));
      rang.append(text);
      rang.classList.toggle("ist-frei", geladen && !ladefehler && !oben);
      rang.title = oben ? `Rangliste – vorne: ${oben.name} mit ${oben.punkte} ${einheit(aktuell)}` : "Rangliste";
      rang.setAttribute("aria-label", rang.title);
    }

    // Play – oder an seiner Stelle das Schloss, und auf dem Bild, warum es
    // gerade nicht geht. Das Bild ist nur dann ein Weg ins Spiel, wenn Play
    // einer ist.
    function wegZeigen() {
      const { link = "", sperre = "" } = weg(aktuell) || {};
      grund.hidden = Boolean(link);
      if (link) {
        play.href = link;
        play.title = `${titel(aktuell)} spielen`;
        play.setAttribute("aria-label", play.title);
        filme.href = link;
        filme.setAttribute("aria-label", play.title);
        if (!play.isConnected) zu.replaceWith(play);
      } else {
        grund.lastChild.textContent = sperre;
        zu.title = sperre;
        zu.setAttribute("aria-label", sperre);
        filme.removeAttribute("href");
        filme.setAttribute("aria-label", titel(aktuell));
        if (!zu.isConnected) play.replaceWith(zu);
      }
    }

    // Die Rangliste eines Spiels, im Fenster: alle, mit dem ▶ bei jedem,
    // dessen Lauf es gibt.
    function ranglisteZeigen(spiel) {
      const wirtListe = el("div", "ar-rangliste");
      const zeichne = () => {
        wirtListe.innerHTML = "";
        if (ladefehler) { wirtListe.append(el("p", "mini-hinweis", "Die Rangliste ist gerade nicht zu haben. Probier es später noch einmal.")); return; }
        if (!geladen) { wirtListe.append(el("p", "mini-hinweis", "Wird geladen...")); return; }
        if (verdeckt) { wirtListe.append(el("p", "mini-hinweis tn-verdeckt", "Die Rangliste bleibt bis zum Schluss verdeckt.")); return; }
        const liste = listen.get(spiel) || [];
        if (ansehbar && !ansehen.has(spiel)) ansehen.set(spiel, ansehenFuer(spiel, () => listen.get(spiel) || [], () => offeneFenster.forEach((z) => z()), { aus, turnier }));
        const fuer = ansehen.get(spiel) || null;
        wirtListe.append(bestenliste(liste, spiel, { ansehen: fuer, spielt: spieltIn(spiel) }));
        fuer?.frage();
      };
      zeichne();
      offeneFenster.add(zeichne);
      const dlg = fenster(titel(spiel), wirtListe, { ueber: "Rangliste", klasse: "ist-rangliste" });
      dlg.addEventListener("close", () => offeneFenster.delete(zeichne));
    }
    rang.addEventListener("click", () => ranglisteZeigen(aktuell));

    // --- Ein Spiel nach oben ---------------------------------------------------
    let aktuell = "";
    let ebene = 0;
    let format = "";
    let selbstGewaehlt = ruhig;

    function waehle(spiel, { von = null, ab = null, selbst = false, sofort = false, richtung = 0 } = {}) {
      if (selbst) {
        selbstGewaehlt = true;
        uhr.stopp();
      }
      if (spiel === aktuell && !sofort) return;
      const vorher = aktuell;
      aktuell = spiel;
      kacheln.forEach((k, s) => {
        k.classList.toggle("ist-aktiv", s === spiel);
        k.setAttribute("aria-current", s === spiel ? "true" : "false");
      });

      zeigeOben(spiel, richtung);

      titelZeile.textContent = titel(spiel);
      titelUeberZeigen();
      wegZeigen();
      rangKnopf();
      spielenZeigen();
      if (vorher) {
        leiste.classList.remove("ist-neu");
        void leiste.offsetWidth;
        leiste.classList.add("ist-neu");
      }

      zeigeKachel(kacheln.get(spiel), Boolean(vorher));
      if (selbst && von) flug(von, ab);
      if (!selbstGewaehlt) uhr.weiter();
    }

    // Das neue Bild kommt auf die freie Ebene und blendet über das alte,
    // sobald es geladen ist – nach einem Wisch gleitet es von der Seite herein.
    // Wer schneller weiterwischt, als ein Bild lädt, sieht nur das letzte.
    let ladung = 0;
    function zeigeOben(spiel, richtung) {
      const nr = ++ladung;
      const neu = ebenen[1 - ebene];
      if (FILME) {
        neu.poster = filmPfad(spiel, "webp", format);
        neu.src = filmPfad(spiel, "mp4", format);
        neu.currentTime = 0;
        spiele(neu);
      } else {
        neu.src = bildPfad(spiel, format);
      }
      const bereit = !FILME && neu.decode ? neu.decode().catch(() => {}) : Promise.resolve();
      bereit.then(() => {
        if (nr !== ladung || signal.aborted) return;
        const alt = ebenen[ebene];
        ebene = 1 - ebene;
        if (richtung && !ruhigHier() && neu.animate) {
          filme.classList.add("ist-wisch");
          const weite = 18 * richtung;
          const art = { duration: 420, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" };
          neu.animate([{ transform: `translateX(${weite}%)`, opacity: 0 }, { transform: "none", opacity: 1 }], art);
          alt.animate([{ transform: "none", opacity: 1 }, { transform: `translateX(${-weite}%)`, opacity: 0 }], art)
            .finished.then(() => filme.classList.remove("ist-wisch"), () => filme.classList.remove("ist-wisch"));
        }
        neu.classList.add("ist-an");
        alt.classList.remove("ist-an");
        if (FILME) window.setTimeout(() => { if (!alt.classList.contains("ist-an")) alt.pause(); }, 700);
        vorladen(spiel);
      });
    }

    // Alle Bilder im Format des Fensters schon laden und entpacken, eines
    // nach dem anderen, wenn der Browser Zeit hat – zuerst die links und
    // rechts vom gezeigten. Dann ist jeder Wechsel nur noch ein Überblenden:
    // Kein Bild muss erst kommen, keines erst entpackt werden, auch beim
    // ersten Mal nicht. (Sie sind klein: um 20 KB je Bild.) Die Map hält sie
    // fest, damit der Browser sie nicht wieder wegwirft.
    const vorgeladen = new Map();
    let ladeReihe = [];
    let laedt = false;
    function vorladen(spiel) {
      if (FILME) return;
      const i = reihenfolge.indexOf(spiel);
      const n = reihenfolge.length;
      const nachAbstand = reihenfolge.map((_, k) => reihenfolge[(i + (k % 2 ? (k + 1) / 2 : -k / 2) + n * n) % n]);
      ladeReihe = nachAbstand.map((s) => bildPfad(s, format)).filter((pfad) => !vorgeladen.has(pfad));
      if (!laedt) ladeWeiter();
    }
    function ladeWeiter() {
      // Ohne Netz nichts holen: Es käme nur ein Fehler. Weiter geht es mit
      // dem nächsten Wechsel oben, sobald das Netz zurück ist.
      const pfad = navigator.onLine === false ? "" : ladeReihe.shift();
      if (!pfad || signal.aborted) { laedt = false; return; }
      laedt = true;
      if (vorgeladen.has(pfad)) { ladeWeiter(); return; }
      const bild = new Image();
      bild.decoding = "async";
      bild.src = pfad;
      vorgeladen.set(pfad, bild);
      const weiter = () => (window.requestIdleCallback ? window.requestIdleCallback(ladeWeiter, { timeout: 300 }) : window.setTimeout(ladeWeiter, 30));
      (bild.decode ? bild.decode() : Promise.resolve()).then(weiter, weiter);
    }

    // Das nächste oder das vorige Spiel – nach einem Wisch oder einer
    // Pfeiltaste. Am Ende geht es vorne weiter.
    function blaettere(richtung) {
      const i = reihenfolge.indexOf(aktuell);
      const n = reihenfolge.length;
      waehle(reihenfolge[(i + richtung + n) % n], { selbst: true, richtung });
    }

    // Die Kachel des Spiels oben ist in der Zeile zu sehen.
    function zeigeKachel(k, sanft) {
      if (!k) return;
      const links = k.offsetLeft;
      const rechtsRand = links + k.offsetWidth;
      if (links >= spur.scrollLeft && rechtsRand <= spur.scrollLeft + spur.clientWidth) return;
      spur.scrollTo({ left: Math.max(0, links - (spur.clientWidth - k.offsetWidth) / 2), behavior: sanft && !ruhigHier() ? "smooth" : "auto" });
    }

    // Die Kachel fliegt nach oben: ihr Bild, vom Platz in der Zeile (oder im
    // Regal) bis über die ganze Fläche des Bildes. ab: wo es losfliegt, wenn
    // es dort schon nicht mehr steht – das Regal ist zu, bevor es fliegt.
    function flug(von, ab = null) {
      if (ruhigHier() || !von.animate) return;
      const bild = von.matches?.("img") ? von : von.querySelector("img");
      const a = ab || von.getBoundingClientRect();
      const b = filme.getBoundingClientRect();
      if (!a.width || !a.height) return;
      if (!bild || !b.width || !b.height) return;
      const klon = bild.cloneNode();
      klon.className = "ar-flug";
      klon.removeAttribute("loading");
      Object.assign(klon.style, { left: `${b.left}px`, top: `${b.top}px`, width: `${b.width}px`, height: `${b.height}px` });
      document.body.append(klon);
      const sx = a.width / b.width;
      const sy = a.height / b.height;
      klon.animate([
        { transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${sx}, ${sy})`, opacity: 1, borderRadius: "10px" },
        { transform: "translate(0, 0) scale(1, 1)", opacity: 1, borderRadius: "18px", offset: 0.7 },
        { transform: "translate(0, 0) scale(1, 1)", opacity: 0, borderRadius: "18px" },
      ], { duration: 640, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" }).finished.then(() => klon.remove(), () => klon.remove());
    }

    // Welches Format in die Fläche gehört (filmFuer). Ändert es sich – das
    // Handy gedreht, das Fenster schmaler –, kommt das andere Bild.
    function passeFilm() {
      const r = filme.getBoundingClientRect();
      const wahl = filmFuer(r.width, r.height);
      if (wahl === format) return;
      format = wahl;
      filme.dataset.format = format;
      if (aktuell) waehle(aktuell, { sofort: true });
    }

    // Die Uhr: Solange niemand selbst wählt, kommt alle paar Sekunden der
    // nächste Favorit – nur wenn die Seite vorne ist und keine Maus auf der
    // Bühne oder der Zeile liegt.
    const uhr = (() => {
      let zeitgeber = null;
      let drauf = false;
      const darf = () => !signal.aborted && !selbstGewaehlt && !drauf && document.visibilityState === "visible" && !ruhigHier();
      const naechster = () => {
        const liste = favoriten.length > 1 ? favoriten : reihenfolge;
        const i = liste.indexOf(aktuell);
        return liste[(i + 1) % liste.length];
      };
      const zeige = () => kacheln.get(aktuell)?.classList.toggle("ist-uhr", darf());
      return {
        weiter() {
          window.clearTimeout(zeitgeber);
          kacheln.forEach((k) => k.classList.remove("ist-uhr"));
          const k = kacheln.get(aktuell);
          if (k) { void k.offsetWidth; }
          zeige();
          if (!darf()) return;
          zeitgeber = window.setTimeout(() => { if (darf()) waehle(naechster()); }, WECHSEL_MS);
        },
        stopp() {
          window.clearTimeout(zeitgeber);
          kacheln.forEach((k) => k.classList.remove("ist-uhr"));
        },
        maus(wert) { drauf = wert; if (darf()) this.weiter(); else this.stopp(); },
      };
    })();
    [buehne, auswahl].forEach((teil) => {
      teil.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") uhr.maus(true); });
      teil.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") uhr.maus(false); });
      // Wer mit dem Finger auf die Bühne oder in die Zeile kommt, sucht
      // selbst – dann bleibt das Spiel stehen.
      teil.addEventListener("pointerdown", (e) => {
        if (e.pointerType === "mouse") return;
        selbstGewaehlt = true;
        uhr.stopp();
      });
    });

    // Ein Wisch über die Bühne: nach links das nächste Spiel, nach rechts das
    // vorige – auf dem Bild wie daneben; wer auf einem Knopf anfängt, tippt.
    // Das Bild selbst ist ein Link: Nach einem Wisch darf es nicht auch noch
    // das Spiel starten.
    let wisch = null;
    let gewischtBis = 0;
    buehne.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const knopf = e.target.closest?.("a, button");
      if (knopf && knopf !== filme) return;
      wisch = { x: e.clientX, y: e.clientY, id: e.pointerId };
    });
    buehne.addEventListener("pointerup", (e) => {
      if (!wisch || e.pointerId !== wisch.id) return;
      const dx = e.clientX - wisch.x;
      const dy = e.clientY - wisch.y;
      wisch = null;
      if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
      gewischtBis = performance.now() + 400;
      blaettere(dx < 0 ? 1 : -1);
    });
    // Wer Play oder das Bild antippt, kommt danach hierher zurück – auf
    // dieses Spiel.
    const merken = () => { try { sessionStorage.setItem(ZULETZT_KEY, aktuell); } catch { /* egal */ } };
    filme.addEventListener("click", (e) => {
      if (performance.now() < gewischtBis) { e.preventDefault(); return; }
      merken();
    });
    play.addEventListener("click", merken);
    buehne.addEventListener("pointercancel", () => { wisch = null; });

    // --- Das Regal: alle Spiele auf einen Blick (regalBlatt) --------------------
    const regalTeil = regalKnopf ? regalBlatt({
      signal,
      reihenfolge,
      aktuell: () => aktuell,
      // Wer ins Regal schaut, sucht selbst – die Uhr steht still.
      beiAuf: () => { selbstGewaehlt = true; uhr.stopp(); },
      // Sein Bild fliegt auf die Bühne.
      beiWahl: (spiel, { von, ab }) => waehle(spiel, { von, ab, selbst: true }),
    }) : null;
    const regalAuf = () => regalTeil?.auf();

    if (regalKnopf) {
      regalKnopf.addEventListener("click", regalAuf);
      // Ein Wisch über die Zeile nach oben zieht das Regal hoch. Danach kein
      // Tipp auf die Kachel, auf der er begann. Losgelassen wird oft schon
      // über der Bühne – darum hört das Dokument zu, nicht die Zeile.
      let hoch = null;
      let hochBis = 0;
      auswahl.addEventListener("pointerdown", (e) => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        hoch = { x: e.clientX, y: e.clientY, id: e.pointerId };
      });
      document.addEventListener("pointerup", (e) => {
        if (!hoch || e.pointerId !== hoch.id) return;
        const dx = e.clientX - hoch.x;
        const dy = e.clientY - hoch.y;
        hoch = null;
        if (dy > -40 || Math.abs(dy) < Math.abs(dx) * 1.3) return;
        hochBis = performance.now() + 400;
        regalAuf();
      }, { signal });
      document.addEventListener("pointercancel", () => { hoch = null; }, { signal });
      auswahl.addEventListener("click", (e) => {
        if (performance.now() >= hochBis) return;
        e.preventDefault();
        e.stopPropagation();
      }, true);
    }
    // Am Computer: die Pfeiltasten – solange kein Fenster offen ist und
    // niemand in ein Feld schreibt.
    document.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      if (e.altKey || e.ctrlKey || e.metaKey || document.querySelector("dialog[open]")) return;
      if (e.target?.closest?.("input, textarea, [contenteditable='true']")) return;
      e.preventDefault();
      blaettere(e.key === "ArrowRight" ? 1 : -1);
    }, { signal });

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") { spiele(ebenen[ebene]); uhr.weiter(); } else { if (FILME) ebenen.forEach((v) => v.pause()); uhr.stopp(); }
    }, { signal });

    // Abgebaut: Uhr aus, und die Filme (falls es welche gibt) laden nicht
    // weiter.
    const groesse = "ResizeObserver" in window ? new ResizeObserver(() => passeFilm()) : null;
    if (groesse) groesse.observe(filme);
    else window.addEventListener("resize", passeFilm, { signal });
    signal.addEventListener("abort", () => {
      uhr.stopp();
      groesse?.disconnect();
      if (FILME) ebenen.forEach((v) => { v.pause(); v.removeAttribute("src"); v.load(); });
    });

    // Die Marken der Kacheln (kachelMarke): je Spiel ein Wort und eine Art
    // – oder keine.
    function markenZeigen() {
      if (!kachelMarke) return;
      kacheln.forEach((k, spiel) => {
        const marke = k.querySelector(".ar-kachel-marke");
        if (!marke) return;
        const m = kachelMarke(spiel, { liste: listen.get(spiel) || [], geladen, verdeckt }) || null;
        marke.hidden = !m;
        marke.textContent = m?.text || "";
        marke.className = `ar-kachel-marke${m?.art ? ` ist-${m.art}` : ""}`;
        if (m?.titel) marke.title = m.titel;
      });
    }

    // Die Etiketten (etikett): was ein Spiel ausser der Reihe ist – das
    // Bonusspiel des Wochencups. Auf der Kachel links oben, immer (die Marke
    // rechts wechselt: ab wann, offen, der Platz), und über dem Namen.
    // { wort, mehr, zeile }: «Bonus», auf breiten Kacheln «Bonusspiel», über
    // dem Namen «Bonusspiel am Wochenende».
    function etikettenZeigen() {
      if (!etikett) return;
      kacheln.forEach((k, spiel) => {
        const schild = k.querySelector(".ar-kachel-etikett");
        const s = etikett(spiel) || null;
        schild.hidden = !s;
        schild.replaceChildren(...(s ? [s.wort, el("span", "ar-kachel-etikett-mehr", s.mehr || "")] : []));
        k.classList.toggle("mit-etikett", Boolean(s));
        k.setAttribute("aria-label", s ? `${titel(spiel)} – ${s.wort}${s.mehr || ""}` : titel(spiel));
      });
      titelUeberZeigen();
    }
    function titelUeberZeigen() {
      const s = etikett?.(aktuell) || null;
      titelUeber.hidden = !s;
      // Zwei Teile: Auf dem Handy bricht die Zeile nur dazwischen um.
      titelUeber.replaceChildren(...(s ? [el("span", "", `${s.wort}${s.mehr || ""}`), ...(s.zeile ? [" ", el("span", "", s.zeile)] : [])] : []));
    }

    passeFilm();
    etikettenZeigen();
    waehle(reihenfolge.includes(start) ? start : reihenfolge[0], { sofort: true });

    return {
      daten({ listen: neu = null, fehler = false, verdeckt: zu = false } = {}) {
        if (signal.aborted) return;
        ladefehler = Boolean(fehler);
        geladen = !ladefehler;
        verdeckt = Boolean(zu);
        if (neu) listen = neu;
        rangKnopf();
        offeneFenster.forEach((z) => z());
        regalTeil?.daten({ listen, geladen, ladefehler });
        markenZeigen();
        etikettenZeigen();
      },
      neu() {
        if (signal.aborted) return;
        wegZeigen();
        rangKnopf();
        markenZeigen();
        etikettenZeigen();
      },
      // Ob ein Spiel in der Zeile steht.
      hat(spiel) { return !signal.aborted && reihenfolge.includes(spiel); },
      // Ein Spiel auf die Bühne holen, ohne dass jemand getippt hat (der
      // Wochencup: das erste, das man noch nicht gespielt hat) – oder aus
      // dem Regal über dem Wochencup (startRegal): Dann fliegt sein Bild von
      // dort (von, ab) herauf, und die Bühne kommt zuerst ins Bild – das
      // Regal geht unten auf der Seite auf.
      zeige(spiel, { von = null, ab = null } = {}) {
        if (signal.aborted || !reihenfolge.includes(spiel)) return;
        if (von) {
          const r = filme.getBoundingClientRect();
          if (r.top < 0 || r.bottom > window.innerHeight) filme.scrollIntoView({ block: "center" });
          waehle(spiel, { von, ab, selbst: true });
          return;
        }
        waehle(spiel);
      },
      // Das Regal öffnen (die Startseite mit ?alle=regal).
      regal() { regalAuf(); },
      // Wer gerade spielt: Map Spiel → [{ name, link, punkte, pause }]. Die
      // offenen Ranglisten zeichnen sich nur neu, wenn sich ändert, WER
      // spielt – nicht bei jedem Punkt.
      spielen(neu) {
        if (signal.aborted) return;
        const wer = (karte) => JSON.stringify([...karte].map(([spiel, liste]) => [spiel, liste.map((s) => [s.name, s.link || ""])]));
        const vorher = JSON.stringify([...spielend]);
        const vorherWer = wer(spielend);
        spielend = neu instanceof Map ? neu : new Map();
        if (JSON.stringify([...spielend]) === vorher) return;
        spielenZeigen();
        if (wer(spielend) !== vorherWer) offeneFenster.forEach((z) => z());
      },
      aktuell: () => aktuell,
    };
  }

  // Welches Spiel zuerst oben steht: das gewünschte, das, aus dem man gerade
  // kommt, oder das zuletzt gewählte – sonst das erste. Wer aus einem Spiel
  // kommt, will dort weitermachen; dann blättert die Uhr nicht von selbst.
  function arcadeStart(reihenfolge, gewuenscht = "") {
    let zuletzt = "";
    try { zuletzt = sessionStorage.getItem(ZULETZT_KEY) || ""; } catch { zuletzt = ""; }
    let herkunft = "";
    try {
      const weg = new URL(document.referrer).pathname.replace(/^\//, "").replace(/\.html$/, "");
      herkunft = SPIELE.find((s) => s.seite === weg)?.id || "";
    } catch { herkunft = ""; }
    const start = [gewuenscht, herkunft, zuletzt].find((s) => s && reihenfolge.includes(s)) || reihenfolge[0];
    return { start, ruhig: Boolean(gewuenscht || herkunft || zuletzt) };
  }

  /*
   * Wer gerade spielt – aus den Zetteln einer Liste (geist.js legt sie hin,
   * cloud.js, amSpielen): der App oder eines Turniers. zettelLeser gibt eine
   * Funktion, die bei jedem neuen Stand der Liste sagt, wer spielt
   * ({ kennung, name, spiel, punkte, pause, lebt }) und wie viele seit dem letzten Mal
   * fertig wurden (die Turnierseite liest dann ihre Liste neu).
   *
   * Ob einer noch spielt, sagt die Uhr seines Geräts (lebt), und die geht
   * nicht überall gleich. Darum zählt, wann dieses Gerät die Änderung
   * gesehen hat – nur beim ersten Blick gilt seine Uhr. Wer seit SPIELT_MS
   * nichts gesagt hat (alle 15 Sekunden, solange die Runde läuft, mit
   * neuen Punkten öfter – geist.js, AM_SPIELEN_MS), spielt nicht mehr.
   *
   * Wer eine Runde eben beendet hat, bleibt noch NACHLAUF_MS dabei, mit
   * pause: true – zwischen zwei Runden liegen ein Ergebnis und ein Tipp auf
   * «Noch einmal». Bis Oktober 2026 fiel er sofort heraus und kam mit der
   * nächsten Runde wieder: Bei sechs Spielern am selben Abend kam und ging
   * oben dauernd etwas. Wer die Seite mitten in der Runde verlässt, nimmt
   * seinen Zettel mit (geist.js) und ist gleich weg.
   *
   * Der eigene Zettel zählt nie zu denen, die spielen (werIch: die Kennung
   * dieses Geräts oder der Name, der hier eingetragen ist): «Live» zeigt die
   * anderen. Sonst stünde man nach jeder Runde eine Minute lang selbst da,
   * «zwischen zwei Runden» – mit einem Knopf, sich selbst zuzuschauen. Ob
   * seine Runde fertig wurde, wird trotzdem gemeldet (fertig). Nur der
   * Adminbereich will alle sehen, auch sich selbst (mitMir).
   */
  const SPIELT_MS = 45000;
  const NACHLAUF_MS = 60000;
  function zettelLeser({ mitMir = false } = {}) {
    const gesehen = new Map();
    return (knoten, jetzt = Date.now()) => {
      const ich = mitMir ? () => false : werIch();
      const spielen = [];
      let fertig = 0;
      const da = new Set();
      Object.entries(knoten || {}).forEach(([kennung, z]) => {
        if (!z || typeof z !== "object") return;
        da.add(kennung);
        const lebt = Number(z.lebt) || 0;
        const alt = gesehen.get(kennung);
        if (!alt || alt.lebt !== lebt) gesehen.set(kennung, { lebt, seit: alt ? jetzt : Math.min(jetzt, lebt), fertig: Boolean(z.fertig) });
        if (alt && !alt.fertig && z.fertig) fertig += 1;
        const spiel = String(z.spiel || "");
        const wer = sauberName(z.name);
        const her = jetzt - gesehen.get(kennung).seit;
        if (!wer || !NACH_ID.has(spiel) || her > (z.fertig ? NACHLAUF_MS : SPIELT_MS)) return;
        if (ich(kennung, wer)) return;
        spielen.push({ kennung, name: wer, spiel, lebt, pause: Boolean(z.fertig), punkte: Number.isFinite(Number(z.p)) && z.p !== null && z.p !== undefined ? Math.max(0, Math.round(Number(z.p))) : null });
      });
      // Ein Zettel, der verschwindet, gehört zu einer Runde, die mitten drin
      // verlassen wurde: Auch die ist zu Ende.
      [...gesehen.keys()].forEach((k) => {
        if (da.has(k)) return;
        if (!gesehen.get(k).fertig) fertig += 1;
        gesehen.delete(k);
      });
      spielen.sort((a, b) => a.name.localeCompare(b.name, "de") || a.spiel.localeCompare(b.spiel));
      return { spielen, fertig };
    };
  }

  /*
   * Wer gerade spielt, für die Startseite: in der App (amSpielen) – und in
   * den öffentlichen Turnieren, die gerade laufen (turnier.js,
   * oeffentlichLaufend), je mit dem Namen des Turniers. Eines nur mit Link
   * bleibt ein Raum für sich: Die Startseite kennt es gar nicht. Gemeldet
   * wird je Spiel eine Liste { name, link, punkte, turnier, fremd }; link
   * führt in den Beobachtungsmodus (geist.js, mitschauer) – im Turnier nur,
   * wo es Zuschauen erlaubt. fremd: aus einem Turnier, nicht aus der Hall
   * of Fame (die Rangliste der Startseite markiert ihn nicht).
   */
  function spielendeHoeren({ signal, spiele, beiWechsel }) {
    const c = cloud();
    if (!c?.amSpielenHoeren || signal.aborted) return;
    const quellen = new Map();
    const rechne = () => {
      if (signal.aborted) return;
      const jetzt = Date.now();
      const karte = new Map();
      quellen.forEach((q) => {
        const T = window.LernappTurnier;
        q.lesen(q.knoten, jetzt).spielen.forEach(({ kennung, name: wer, spiel, punkte, pause }) => {
          const t = q.t;
          if (!t && !spiele.includes(spiel)) return;
          let link = "";
          if (!t) link = `${spielLink(spiel)}?mitschauen=${encodeURIComponent(kennung)}&wer=${encodeURIComponent(wer)}`;
          else if (T?.mitschauenErlaubt?.(t)) link = T.mitschauLink(t, kennung, wer, spiel);
          karte.set(spiel, [...(karte.get(spiel) || []), { name: wer, link, punkte, pause, turnier: t ? t.name : "", fremd: Boolean(t) }]);
        });
      });
      karte.forEach((liste) => liste.sort((a, b) => a.name.localeCompare(b.name, "de") || a.turnier.localeCompare(b.turnier, "de")));
      beiWechsel(karte);
    };
    const hoeren = (schluessel, t = null) => {
      const q = { lesen: zettelLeser(), knoten: null, t, aus: null };
      q.aus = c.amSpielenHoeren((neu) => { q.knoten = neu; rechne(); }, t ? t.id : "");
      quellen.set(schluessel, q);
    };
    hoeren("");
    // Die öffentlichen Turniere: beim Laden und alle fünf Minuten – ein
    // neues kommt dazu, ein beendetes fällt weg. Nur, solange die Seite zu
    // sehen ist: Eine Startseite, die im Hintergrund offen bleibt (ein Tab,
    // ein Tablet in der Schublade), fragte sonst Tag und Nacht. Kommt sie
    // nach mehr als fünf Minuten wieder nach vorne, fragt sie gleich.
    let turniereMs = 0;
    const turniere = async () => {
      turniereMs = Date.now();
      let liste = [];
      try { liste = await Promise.resolve(window.LernappTurnier?.oeffentlichLaufend?.() || []); } catch { liste = []; }
      if (signal.aborted) return;
      // Ein Turnier ohne Live (ohneLive) schickt keine Zettel – ihm muss
      // niemand zuhören.
      const mitLive = liste.filter((t) => window.LernappTurnier?.liveErlaubt?.(t) !== false).slice(0, 6);
      const ids = new Set(mitLive.map((t) => `t:${t.id}`));
      quellen.forEach((q, k) => { if (k && !ids.has(k)) { q.aus?.(); quellen.delete(k); } });
      mitLive.forEach((t) => {
        const k = `t:${t.id}`;
        if (quellen.has(k)) quellen.get(k).t = t;
        else hoeren(k, t);
      });
      rechne();
    };
    // turnier.js steht hinter dieser Datei: erst, wenn die Seite geladen ist.
    if (document.readyState === "complete") turniere();
    else window.addEventListener("load", turniere, { once: true, signal });
    const TURNIERE_MS = 5 * 60 * 1000;
    const uhrTurniere = window.setInterval(() => { if (document.visibilityState === "visible") turniere(); }, TURNIERE_MS);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && turniereMs && Date.now() - turniereMs >= TURNIERE_MS) turniere();
    }, { signal });
    const uhr = window.setInterval(rechne, 5000);
    signal.addEventListener("abort", () => {
      quellen.forEach((q) => q.aus?.());
      window.clearInterval(uhr);
      window.clearInterval(uhrTurniere);
    }, { once: true });
  }

  // Baut sich die Seite neu (nach einem neuen Namen), räumt die alte zuerst
  // ab: ihre Uhr, ihre Bilder und was sie an window und document hörte.
  let abbauUebersicht = null;

  /*
   * Welche Startseite: der Wochencup (turnier.js, wochencupStart) – oder
   * alle Spiele, so wie die Startseite bis Dezember 2026 war. Alle Spiele
   * gibt es unter /?alle (mit ?alle=regal steht gleich das Regal offen),
   * und immer dann, wenn gerade kein Wochencup läuft. Unten auf dem
   * Wochencup öffnet «Alle … Spiele» das Regal gleich über ihm (startRegal)
   * – nur in einem neuen Tab führt der Link hierher. Wer aus einem Spiel zurückkommt, das er unter
   * «Alle Spiele» gewählt hat, landet wieder dort (die Sitzung merkt sich,
   * wo er war).
   */
  const ANSICHT_KEY = "arcade.ansicht";
  function alleGewaehlt() {
    try {
      const p = new URLSearchParams(window.location.search);
      if (p.has("alle")) return p.get("alle") || "ja";
    } catch { /* dann nicht */ }
    let zuletzt = "";
    try { zuletzt = sessionStorage.getItem(ANSICHT_KEY) || ""; } catch { zuletzt = ""; }
    if (zuletzt !== "alle") return "";
    try {
      const vorher = new URL(document.referrer);
      const weg = vorher.pathname.replace(/^\//, "").replace(/\.html$/, "");
      if (vorher.origin === window.location.origin && SPIELE.some((x) => x.seite === weg) && !vorher.searchParams.has("turnier")) return "ja";
    } catch { /* kein Spiel davor */ }
    return "";
  }
  const merkeAnsicht = (wert) => { try { sessionStorage.setItem(ANSICHT_KEY, wert); } catch { /* egal */ } };
  // turnier.js, sobald es gelaufen ist (spätestens, wenn das Dokument
  // fertig gelesen ist: Es steht mit defer im Kopf).
  function turnierBereit() {
    if (window.LernappTurnier) return Promise.resolve(window.LernappTurnier);
    return new Promise((fertig) => {
      const los = () => fertig(window.LernappTurnier || null);
      if (document.readyState === "complete") { los(); return; }
      document.addEventListener("DOMContentLoaded", los, { once: true });
      window.addEventListener("load", los, { once: true });
    });
  }

  // Was oben rechts nur die Startseite hat – auf beiden Arten: der
  // Multiplayer, wenn einer offen ist, der Pokal (die Gesamtwertung über alle
  // Spiele, die Hall of Fame) und «Als App installieren».
  function startKopf({ rechts, pokal, signal }) {
    multiplayerKnopf(rechts, pokal);
    pokal?.addEventListener("click", ruhmesFenster);
    // pwa.js steht hinter dieser Datei und ist womöglich noch nicht
    // gelaufen – dann wird gewartet, bis die Seite geladen ist.
    const appKnopf = () => {
      if (signal?.aborted) return;
      const karte = installBlock();
      if (!karte) return;
      const knopfApp = rundKnopf("ar-app", "app", "Als App installieren");
      knopfApp.setAttribute("aria-haspopup", "dialog");
      knopfApp.addEventListener("click", () => {
        const dlg = fenster("Als App installieren", karte, { klasse: "ist-app" });
        // Installiert oder weggetippt: Die Karte nimmt sich selbst weg, und
        // mit ihr gehen Fenster und Knopf.
        const wache = new MutationObserver(() => {
          if (karte.isConnected) return;
          wache.disconnect();
          dlg.close();
          knopfApp.remove();
        });
        wache.observe(dlg, { childList: true, subtree: true });
        dlg.addEventListener("close", () => wache.disconnect());
      });
      rechts.insertBefore(knopfApp, pokal || null);
    };
    if (pwa() || document.readyState === "complete") appKnopf();
    else window.addEventListener("load", appKnopf, { once: true, ...(signal ? { signal } : {}) });
  }

  // Die Gesamtwertung über alle Spiele, im Fenster (der Pokal). Die
  // Ergebnisse kommen, wenn sie da sind – auf der Startseite mit allen
  // Spielen meist aus dem Zwischenspeicher (alleErgebnisse).
  //
  // Zwei Reiter: «Gesamtwertung» (gesamtTafel) und «Spiele» – jedes Spiel
  // mit seinen ersten drei, ein Tipp zeigt die ganze Rangliste (spieleTafel).
  // Welcher offen war, merkt sich die Sitzung.
  const RUHM_REITER_KEY = "arcade.ruhm.reiter";
  function ruhmesFenster() {
    const wirt = el("div", "ar-gesamt");
    wirt.append(el("p", "mini-hinweis", "Wird geladen..."));
    const dlg = fenster("Gesamtwertung", wirt, { ueber: "Alle Spiele", klasse: "ist-gesamt" });
    let reiter = "gesamt";
    try { if (sessionStorage.getItem(RUHM_REITER_KEY) === "spiele") reiter = "spiele"; } catch { /* privates Fenster */ }
    // Beide Teile bleiben über einen Wechsel hinweg stehen – mit der
    // Sortierung, der offenen Karte und wie weit gescrollt war.
    const teile = new Map();
    const hoehe = new Map();
    let daten = null;
    const rollt = () => wirt.closest(".ar-fenster-inhalt");
    const zeichne = () => {
      const wort = reiter === "spiele" ? "Ranglisten" : "Gesamtwertung";
      dlg.querySelector(".ar-fenster-titel").textContent = wort;
      dlg.setAttribute("aria-label", `Alle Spiele: ${wort}`);
      const leiste = el("div", "tn-reiter");
      leiste.setAttribute("role", "tablist");
      [["gesamt", "Gesamtwertung"], ["spiele", "Spiele"]].forEach(([art, name]) => {
        const knopf = el("button", `tn-reiter-knopf${reiter === art ? " ist-an" : ""}`, name);
        knopf.type = "button";
        knopf.dataset.reiter = art;
        knopf.setAttribute("role", "tab");
        knopf.setAttribute("aria-selected", reiter === art ? "true" : "false");
        knopf.addEventListener("click", () => {
          if (reiter === art) return;
          hoehe.set(reiter, rollt()?.scrollTop || 0);
          reiter = art;
          try { sessionStorage.setItem(RUHM_REITER_KEY, art); } catch { /* egal */ }
          zeichne();
          wirt.querySelector(`.tn-reiter-knopf[data-reiter="${art}"]`)?.focus({ preventScroll: true });
          rollt()?.scrollTo({ top: hoehe.get(art) || 0 });
        });
        leiste.append(knopf);
      });
      if (!teile.has(reiter)) teile.set(reiter, reiter === "spiele" ? spieleTafel(daten.alle, daten.reihenfolge) : gesamtTafel(daten.alle, daten.offen));
      wirt.replaceChildren(leiste, teile.get(reiter));
    };
    offeneSpiele().then(async (offen) => {
      const [alle, { reihenfolge }] = await Promise.all([alleErgebnisse(offen), spieleReihe(offen)]);
      if (!wirt.isConnected) return;
      daten = { alle, offen, reihenfolge: reihenfolge.length ? reihenfolge : offen };
      zeichne();
    }).catch(() => {
      if (wirt.isConnected) wirt.replaceChildren(el("p", "mini-hinweis", "Die Ergebnisse sind gerade nicht zu haben."));
    });
  }

  // Die Spiele in der Reihenfolge der Startseite (TIERS): zuerst Top, dann
  // was noch kein Tier hat, dann Tier 1 bis 5.
  async function spieleReihe(offen) {
    let einteilung = null;
    try { einteilung = await cloud()?.tiers?.(); } catch { einteilung = null; }
    const reihenfolge = TIERS.flatMap((tier) => offen.filter((s) => tierVon(s, einteilung) === tier));
    return { reihenfolge, favoriten: reihenfolge.filter((s) => TIERS_FAVORITEN.includes(tierVon(s, einteilung))) };
  }

  /*
   * «Alle … Spiele» unten auf dem Wochencup: das Regal (regalBlatt) gleich
   * über der Startseite – kein Wechsel auf die Seite mit allen Spielen. Wer
   * es schliesst, ist wieder auf dem Wochencup.
   *
   * Ein Spiel des Wochencups kommt auf dessen Bühne (buehne: hat, zeige) –
   * dort zählt die Runde für die Woche. Jedes andere startet gleich.
   *
   * Gebaut wird es beim ersten Öffnen. Die Ranglisten liest es wie der
   * Pokal (ruhmesFenster) – meist aus dem Zwischenspeicher. Wahr, wenn es
   * offen ist; sonst (es gibt keine Spiele, die Liste kam nicht) führt die
   * Seite zur Seite mit allen Spielen.
   */
  function startRegal(signal) {
    let bereit = null;
    let buehne = null;
    const hat = (spiel) => Boolean(buehne?.hat?.(spiel));
    return async ({ buehne: neu = null } = {}) => {
      if (neu) buehne = neu;
      if (!bereit) {
        bereit = (async () => {
          const offen = await offeneSpiele();
          const { reihenfolge } = await spieleReihe(offen);
          if (signal.aborted || !reihenfolge.length) return null;
          const teil = regalBlatt({
            signal,
            reihenfolge,
            weg: (spiel) => (hat(spiel) ? "" : spielLink(spiel)),
            beiWahl: (spiel, wie) => buehne?.zeige?.(spiel, wie),
          });
          return { teil, offen };
        })().catch(() => null);
      }
      const da = await bereit;
      if (!da) { bereit = null; return false; }
      if (signal.aborted) return false;
      da.teil.auf();
      alleErgebnisse(da.offen).then((ergebnisse) => {
        da.teil.daten({ listen: new Map(da.offen.map((s) => [s, rangliste(ergebnisse.filter((e) => e.game === s))])), geladen: true });
      }, () => da.teil.daten({ ladefehler: true }));
      return true;
    };
  }

  async function baueUebersicht(wirt, { spiel: gewuenscht = "", alle = alleGewaehlt() } = {}) {
    abbauUebersicht?.abort();
    const ende = new AbortController();
    abbauUebersicht = ende;
    const { signal } = ende;
    wirt.innerHTML = "";
    wirt.classList.add("ar-seite");
    document.body.classList.add("ar");

    // --- Der Wochencup, wenn einer läuft -----------------------------------------
    // turnier.js steht hinter dieser Datei: Diese Seite baut sich schon, wenn
    // sie geladen ist, jene ist dann vielleicht noch nicht gelaufen. Gewartet
    // wird auch für alle Spiele – vorne in ihrer Zeile steht der Wochencup.
    const T = await turnierBereit();
    if (signal.aborted) return;
    if (!alle && !gewuenscht && T?.wochencupStart) {
      let anzahl = 0;
      try { anzahl = (await offeneSpiele()).length; } catch { anzahl = 0; }
      if (signal.aborted) return;
      const da = await T.wochencupStart(wirt, {
        alle: anzahl ? `Alle ${anzahl} Spiele` : "Alle Spiele",
        kopf: startKopf,
        regal: startRegal(signal),
      });
      if (da) { merkeAnsicht("woche"); return; }
      if (signal.aborted) return;
    }
    if (alle) merkeAnsicht("alle");
    T?.aufDerStartseite?.();

    // --- Oben: die Marke, und rechts Pokal, Name und Vollbild ----------------
    // Ein neuer Name ändert, welche Zeilen «Du» sind: neu aufbauen, auf
    // demselben Spiel.
    const { kopf, rechts, pokal } = arcadeKopf({
      signal,
      mitTurnieren: true,
      beiNamen: () => {
        const jetzt = wirt.querySelector(".ar-kachel.ist-aktiv")?.dataset.spiel || "";
        window.setTimeout(() => baueUebersicht(wirt, { spiel: jetzt }), 1400);
      },
    });
    wirt.append(kopf);
    // Oben rechts: der Multiplayer, der Pokal, «Als App installieren».
    startKopf({ rechts, pokal, signal });

    // Daneben, ob die eigene Kennung umgezogen ist (folgeUmzug): Dann
    // spielt das Gerät ab jetzt unter einer anderen, und die Listen unten
    // sollen das schon wissen.
    // Die Spiele zu zweit fragt sie gleich mit – nicht erst, wenn die Bühne
    // gebaut wird.
    const zweiVersprechen = zweiSpielerOffen();
    const [offen] = await Promise.all([offeneSpiele(), folgeUmzug().then(() => sendeWartende())]);
    if (signal.aborted) return;
    if (!offen.length) {
      pokal.remove();
      wirt.append(el("p", "mini-hinweis ar-leer", "Gerade ist kein Spiel freigegeben. Schau später wieder vorbei."));
      return;
    }

    // Die Reihenfolge: nach Tier, wie der Admin sie eingeteilt hat –
    // Favoriten zuerst.
    const { reihenfolge, favoriten } = await spieleReihe(offen);
    if (signal.aborted) return;

    // Laufende Turniere stehen vorne in der Zeile (turnier.js füllt den Platz),
    // davor die Spiele zu zweit, die der Admin für die Hall of Fame angehakt
    // hat (zweiSpielerOffen) – ohne Bestenliste.
    const turniere = el("div", "tn-hinweise ar-turniere");
    turniere.dataset.turnierHinweis = "";
    const vorne = el("div", "ar-vorne");
    (await zweiVersprechen).forEach((id) => { const k = zweiKachel(id); if (k) vorne.append(k); });
    if (signal.aborted) return;
    vorne.append(turniere);
    const buehne = arcadeBuehne(wirt, { signal, reihenfolge, favoriten, vorne, liveWirt: rechts, regal: true, ...arcadeStart(reihenfolge, gewuenscht) });
    // Vorne in der Zeile auch der Wochencup, wenn einer läuft – der Weg
    // zurück zu ihm.
    window.LernappTurnier?.hinweis?.(turniere, { mitWoche: true });
    // Vom Wochencup aus «Alle Spiele»: das Regal gleich offen. Einmal – wer
    // es schliesst und neu lädt, sieht die Bühne.
    if (alle === "regal") {
      buehne.regal();
      try { window.history.replaceState(window.history.state, "", "/?alle"); } catch { /* dann eben */ }
    }
    // Wer gerade spielt: auf den Kacheln, unter dem Namen des Spiels und in
    // seiner Rangliste – ein Tipp darauf, und man schaut zu.
    spielendeHoeren({ signal, spiele: reihenfolge, beiWechsel: (karte) => buehne.spielen(karte) });

    // Jetzt die Ergebnisse – die Bilder stehen schon. (Der Pokal liest sie
    // selbst, ruhmesFenster – aus dem Zwischenspeicher, den dies füllt.)
    let ergebnisse = null;
    try {
      ergebnisse = await alleErgebnisse(offen, { neu: true });
    } catch {
      if (signal.aborted) return;
      buehne.daten({ fehler: true });
      return;
    }
    if (signal.aborted) return;
    // Wer sich auf einem anderen Gerät umbenannt hat, heisst hier ab jetzt
    // auch so – bevor die Listen sagen, welche Zeile «Du» ist.
    uebernimmName(ergebnisse);
    buehne.daten({ listen: new Map(offen.map((spiel) => [spiel, rangliste(ergebnisse.filter((e) => e.game === spiel))])) });
  }

  /*
   * Ein Spiel zu zweit (ZWEI_SPIELER) als Kachel: in einem Turnier
   * (turnier.js), wenn der Admin es dazugenommen hat, als grosse Karte
   * (gross) – unter dem Reiter «Zu zweit» oder, hat das Turnier sonst kein
   * Spiel, statt der Bühne. Auf der
   * Startseite steht es nur, wenn der Admin es für die Hall of Fame angehakt
   * hat (zweiSpielerOffen). Keine Bestenliste, keine Bühne, kein Bild aus
   * einer Runde: Das Spiel läuft auf seiner eigenen Seite (zwei.js).
   *
   * kachel.wartende(namen) sagt darauf, wer im Turnier gerade auf jemanden
   * wartet: «Lena wartet!» – damit auch ein Kind, das noch nicht liest, den
   * Weg zum Duell der grossen Schwester findet.
   *
   * Die eigenen Spiele (EIGENE_SPIELE) haben dieselbe Kachel, mit dem
   * Schildchen «selbst erfunden».
   *
   * Das Bild ist gezeichnet, nicht aufgenommen (ZWEI_KUNST). Ein neues Spiel
   * bringt hier sein Bild mit; ohne steht nur der Grund in Violett da.
   */
  function vierKachelbild(ordner) {
    const b = el("span", "ar-v4-bild");
    b.style.backgroundImage = `url("bilder/${ordner}/kachel.webp?v=1")`;
    return b;
  }
  const ZWEI_KUNST = {
    viererreihe(bild) {
      bild.classList.add("ist-brett");
      ["", "b", "ab", "bab", "abba", "a", "b"].forEach((spalte, c) => {
        [...spalte].forEach((sitz, r) => {
          const stein = el("span", `ar-vr-stein ist-${sitz}`);
          stein.style.setProperty("--c", String(c));
          stein.style.setProperty("--r", String(r));
          bild.append(stein);
        });
      });
    },
    tictactoe(bild) {
      const gitter = el("span", "ar-ttt-gitter");
      ["a", "b", "", "", "a", "b", "", "", "a"].forEach((sitz) => gitter.append(el("span", `ar-ttt-feld${sitz ? ` ist-${sitz}` : ""}`)));
      bild.append(gitter);
    },
    schiffe(bild) {
      const meer = el("span", "ar-sv-meer");
      meer.append(el("span", "ar-sv-schiff"), el("span", "ar-sv-treffer ist-1"), el("span", "ar-sv-treffer ist-2"),
        el("span", "ar-sv-wasser ist-1"), el("span", "ar-sv-wasser ist-2"), el("span", "ar-sv-wasser ist-3"));
      bild.append(meer);
    },
    kaesekaestchen(bild) {
      const feld = el("span", "ar-kk-feld");
      feld.append(el("span", "ar-kk-box ist-a"), el("span", "ar-kk-box ist-b"),
        el("span", "ar-kk-strich ist-1"), el("span", "ar-kk-strich ist-2"), el("span", "ar-kk-strich ist-3"));
      bild.append(feld);
    },
    muehle(bild) {
      const brett = el("span", "ar-mh-brett");
      brett.append(el("span", "ar-mh-quadrat"));
      [[12, 12, "a"], [50, 12, "a"], [88, 12, "a"], [25, 50, "b"], [75, 75, "b"], [62, 38, "b"]].forEach(([x, y, sitz]) => {
        const stein = el("span", `ar-mh-stein ist-${sitz}`);
        stein.style.left = `${x}%`;
        stein.style.top = `${y}%`;
        brett.append(stein);
      });
      bild.append(brett);
    },
    schach(bild) {
      const brett = el("span", "ar-sc-brett");
      brett.append(el("span", "ar-sc-figur ist-a", "\u265A\uFE0E"), el("span", "ar-sc-figur ist-b", "\u265B\uFE0E"));
      bild.append(brett);
    },
    paare(bild) {
      const feld = el("span", "ar-pa-feld");
      ["", "\u{1F436}", "", "", "", "", "\u{1F436}", ""].forEach((tier) => feld.append(el("span", `ar-pa-karte${tier ? " ist-offen" : ""}`, tier)));
      bild.append(feld);
    },
    farbcode(bild) {
      const feld = el("span", "ar-fc-feld");
      [["1453", 1, 2], ["5143", 4, 0]].forEach(([code, platz, da]) => {
        const zeile = el("span", "ar-fc-zeile");
        [...code].forEach((f) => zeile.append(el("span", `ar-fc-stift ist-f${f}`)));
        for (let i = 0; i < 4; i += 1) zeile.append(el("span", `ar-fc-punkt${i < platz ? " ist-platz" : i < platz + da ? " ist-da" : ""}`));
        feld.append(zeile);
      });
      bild.append(feld);
    },
    blitzpaar(bild) {
      const feld = el("span", "ar-bp-feld");
      ["\u{1F34E}", "\u{1F680}", "\u{1F422}", "\u2B50", "\u{1F33B}", "\u{1F41F}", "\u{1F680}", "\u{1F388}"].forEach((b, i) => feld.append(el("span", `ar-bp-bild${i === 1 || i === 6 ? " ist-paar" : ""}`, b)));
      bild.append(feld);
    },
    schatzkarte(bild) {
      const insel = el("span", "ar-sk-insel");
      [[1.2, 4.4], [1.8, 3.8], [2.4, 3.3], [3.0, 2.8], [3.6, 2.5]].forEach(([x, y]) => {
        const p = el("span", "ar-sk-punkt");
        p.style.left = `calc(var(--z) * ${x})`;
        p.style.top = `calc(var(--z) * ${y})`;
        insel.append(p);
      });
      insel.append(el("span", "ar-sk-kreuz", "\u2715"));
      bild.append(insel);
    },
    malen(bild) {
      const papier = el("span", "ar-mr-papier");
      papier.append(el("span", "ar-mr-sonne"));
      for (let i = 0; i < 8; i += 1) {
        const s = el("span", "ar-mr-strahl");
        s.style.transform = `rotate(${i * 45}deg) translateY(calc(var(--z) * 1.55))`;
        papier.append(s);
      }
      papier.append(el("span", "ar-mr-stift", "\u270F\uFE0F"));
      bild.append(papier);
    },
    wackelturm(bild) {
      const himmel = el("span", "ar-wt-himmel");
      [[30, 40, "a"], [34, 32, "b"], [28, 36, "a"], [36, 26, "b"], [31, 30, "a"]].forEach(([links, breite, sitz], i) => {
        const k = el("span", `ar-wt-klotz ist-${sitz}`);
        k.style.left = `${links}%`;
        k.style.width = `${breite}%`;
        k.style.bottom = `${4 + i * 15}%`;
        himmel.append(k);
      });
      bild.append(himmel);
    },
    zwillinge(bild) {
      const feld = el("span", "ar-zl-feld");
      ["#######", "#a.#..#", "#..!.b#", "#######"].join("").split("").forEach((ch) => feld.append(el("span", `ar-zl-zelle${{ "#": " ist-wand", "!": " ist-tuer", a: " ist-a", b: " ist-b" }[ch] || ""}`)));
      bild.append(feld);
    },
    bohnen(bild) {
      const brett = el("span", "ar-bs-brett");
      brett.append(el("span", "ar-bs-topf ist-links"), el("span", "ar-bs-topf ist-rechts"));
      [3, 1, 4, 2, 0, 3, 2, 4, 1, 3, 2, 1].forEach((n, i) => {
        const m = el("span", "ar-bs-mulde");
        m.style.setProperty("--c", String(i % 6));
        m.style.setProperty("--r", String(Math.floor(i / 6)));
        for (let j = 0; j < n; j += 1) {
          const b = el("span", `ar-bs-bohne ist-f${(i + j) % 4}`);
          b.style.setProperty("--w", `${(j * 2.4).toFixed(2)}rad`);
          b.style.setProperty("--d", String(j ? 0.3 : 0));
          m.append(b);
        }
        brett.append(m);
      });
      bild.append(brett);
    },
    wolf(bild) {
      const wiese = el("span", "ar-ws-wiese");
      ["", "w", "", "", "", "", "", "s", "", "", "", "", "s", "", "s", ""].forEach((was, i) => {
        const f = el("span", `ar-ws-feld${(Math.floor(i / 4) + i) % 2 ? " ist-dunkel" : ""}`, was === "w" ? "\u{1F43A}" : was === "s" ? "\u{1F411}" : "");
        wiese.append(f);
      });
      bild.append(wiese);
    },
    ratetier(bild) {
      const tisch = el("span", "ar-rt-tisch");
      ["\u{1F436}", "\u{1F981}", "\u{1F427}", "\u{1F418}", "\u{1F99C}", "\u{1F438}", "\u{1F42F}", "\u{1F41D}"].forEach((t, i) => {
        tisch.append(el("span", `ar-rt-karte${[2, 4, 7].includes(i) ? " ist-weg" : ""}`, t));
      });
      tisch.append(el("span", "ar-rt-frage", "?"));
      bild.append(tisch);
    },
    brueckenschlag(bild) {
      const feld = el("span", "ar-bk-feld");
      const muster = ["", "b", "", "", "", "a", "a", "b", "a", "", "b", "", "", "b", "", "a"];
      muster.forEach((sitz, f) => {
        const z = el("span", `ar-bk-zelle${sitz ? ` ist-${sitz}` : ""}`);
        z.style.setProperty("--x", String((f % 4) + Math.floor(f / 4) / 2));
        z.style.setProperty("--y", String(Math.floor(f / 4) * 0.866));
        feld.append(z);
      });
      bild.append(feld);
    },
    kippen(bild) {
      const brett = el("span", "ar-kp-brett");
      ["", "", "", "", "", "a", "b", "", "", "b", "a", "a", "", "", "b", ""].forEach((sitz) => {
        const f = el("span", "ar-kp-feld");
        if (sitz) f.append(el("span", `ar-kp-stein ist-${sitz}`));
        brett.append(f);
      });
      bild.append(brett);
    },
    rechnen(bild) {
      const feld = el("span", "ar-rd-feld");
      feld.append(el("span", "ar-rd-seil"), el("span", "ar-rd-knoten"), el("span", "ar-rd-kind ist-a", "\u{1F9D2}"), el("span", "ar-rd-kind ist-b", "\u{1F467}"), el("span", "ar-rd-aufgabe", "7 × 8"));
      bild.append(feld);
    },
    leiter(bild) {
      const feld = el("span", "ar-lt-feld");
      for (let i = 0; i < 15; i += 1) feld.append(el("span", `ar-lt-zelle${(i + Math.floor(i / 5)) % 2 ? " ist-dunkel" : ""}`));
      feld.append(el("span", "ar-lt-leiter"), el("span", "ar-lt-rutsche"), el("span", "ar-lt-figur"));
      bild.append(feld, el("span", "ar-lt-wuerfel", "\u2684"));
    },
    baumeister(bild) {
      const plan = el("span", "ar-bm-plan");
      const bau = el("span", "ar-bm-bau");
      [1, 0, 3, 0, 2, 0, 4, 0, 1].forEach((f, i) => {
        plan.append(el("span", `ar-bm-feld ist-f${f}`));
        bau.append(el("span", `ar-bm-feld ist-f${i < 5 ? f : 0}`));
      });
      bild.append(plan, bau, el("span", "ar-bm-blase", "?"));
    },
    echo(bild) {
      const feld = el("span", "ar-ec-feld");
      [["ist-rot", "\u2605"], ["ist-gelb", "\u25CF"], ["ist-gruen", "\u25B2"], ["ist-blau", "\u25A0"]].forEach(([k, z], i) => feld.append(el("span", `ar-ec-taste ${k}${i === 1 ? " ist-an" : ""}`, z)));
      bild.append(feld, el("span", "ar-ec-note", "\u266B"));
    },
    kanu(bild) {
      const fluss = el("span", "ar-ka-fluss");
      fluss.append(el("span", "ar-ka-fels ist-1"), el("span", "ar-ka-fels ist-2"), el("span", "ar-ka-fahne ist-1"), el("span", "ar-ka-fahne ist-2"));
      const boot = el("span", "ar-ka-boot");
      boot.append(el("span", "ar-ka-sitz ist-a"), el("span", "ar-ka-sitz ist-b"));
      fluss.append(boot);
      bild.append(fluss);
    },
    weichensteller(bild) {
      const wiese = el("span", "ar-ws-wiese");
      wiese.append(el("span", "ar-ws-gleis ist-oben"), el("span", "ar-ws-gleis ist-links"), el("span", "ar-ws-gleis ist-rechts"),
        el("span", "ar-ws-bahnhof ist-0"), el("span", "ar-ws-bahnhof ist-1"), el("span", "ar-ws-weiche"), el("span", "ar-ws-lok"));
      bild.append(wiese);
    },
    raumschiff(bild) {
      const all = el("span", "ar-rs-all");
      const schiff = el("span", "ar-rs-schiff");
      schiff.append(el("span", "ar-rs-fenster ist-a"), el("span", "ar-rs-fenster ist-b"));
      all.append(el("span", "ar-rs-stein ist-1"), el("span", "ar-rs-stein ist-2"), el("span", "ar-rs-stern", "\u2605"), schiff);
      bild.append(all);
    },
    einhorninsel(bild) {
      const insel = el("span", "ar-ei-insel");
      insel.style.backgroundImage = 'url("bilder/einhorninsel/kachel.webp?v=1")';
      bild.append(insel);
    },
    himmelszauber(bild) {
      const himmel = el("span", "ar-hz-himmel");
      himmel.style.backgroundImage = 'url("bilder/himmelszauber/kachel.webp?v=2")';
      bild.append(himmel);
    },
    reitplatzferien(bild) {
      const platz = el("span", "ar-rp-platz");
      platz.style.backgroundImage = 'url("bilder/reitplatzferien/kachel.webp?v=1")';
      bild.append(platz);
    },
    vierhufe(bild) {
      bild.append(vierKachelbild("vierhufe"));
    },
    zauberkueche(bild) {
      bild.append(vierKachelbild("zauberkueche"));
    },
    einhornsalon(bild) {
      bild.append(vierKachelbild("einhornsalon"));
    },
    schwungtuch(bild) {
      bild.append(vierKachelbild("schwungtuch"));
    },
    doppelschloss(bild) {
      bild.append(vierKachelbild("doppelschloss"));
    },
    garten(bild) {
      const garten = el("span", "ar-gg-garten");
      ["\u{1F955}", "\u{1F331}", "\u{1F345}", "\u{1F33F}"].forEach((z) => garten.append(el("span", "ar-gg-beet", z)));
      bild.append(garten);
    },
  };

  // zuZweit: bei einem eigenen Spiel die Kachel für zwei Tablets.
  // daneben: Die steht gleich daneben – dann heisst diese hier «allein».
  function zweiKachel(id, turnierId = "", { gross = false, zuZweit = false, daneben = false } = {}) {
    const spiel = zuZweit ? zweiSpiel(id) : OHNE_LISTE.get(id);
    if (!spiel) return null;
    const eigen = istEigen(id) && !zuZweit;
    // Eine eigene Klasse, keine ar-kachel: Die Zeile zählt ihre Spiele an
    // ar-kachel (und scripts/check-spiele.mjs auch).
    const k = el("a", `ar-vr-kachel zw-kachel-${id}${gross ? " ist-gross" : ""}`);
    k.dataset.zwei = id;
    k.href = turnierId ? `/${spiel.seite}?turnier=${encodeURIComponent(turnierId)}` : `/${spiel.seite}`;
    k.title = `${spiel.titel} – ${eigen ? "ein selbst erfundenes Spiel" : spiel.vier ? "zu viert an zwei Tablets" : spiel.zwei ? "zu zweit an zwei Tablets" : spiel.zusammen ? "ein Abenteuer zu zweit" : spiel.stufen === false ? "zu zweit" : "gegen den Computer oder live zu zweit"}`;
    k.setAttribute("aria-label", k.title);
    const bild = el("span", "ar-vr-bild");
    bild.setAttribute("aria-hidden", "true");
    ZWEI_KUNST[id]?.(bild);
    const zuWieviert = spiel.vier ? "zu viert" : "zu zweit";
    const marke = el("span", "ar-vr-neu", eigen ? (daneben ? "allein" : "selbst erfunden") : zuWieviert);
    k.append(bild, el("span", "ar-vr-titel", spiel.titel), marke);
    if (gross) k.append(el("span", "mini-knopf mini-knopf-voll ar-vr-los", "Spielen"));
    k.wartende = (namen = []) => {
      const liste = [...new Set(namen.filter(Boolean))];
      if (eigen) return;
      k.classList.toggle("ist-wartet", liste.length > 0);
      marke.textContent = !liste.length ? zuWieviert
        : liste.length === 1 ? `${liste[0]} wartet!`
          : `${liste.slice(0, -1).join(", ")} und ${liste[liste.length - 1]} warten!`;
      k.setAttribute("aria-label", liste.length ? `${spiel.titel} – ${marke.textContent}` : k.title);
    };
    return k;
  }
  const viererreiheKachel = (turnierId = "", optionen = {}) => zweiKachel("viererreihe", turnierId, optionen);

  // Im Turnier hat bei den Spielen zu zweit jede Person höchstens ein Spiel
  // offen, und von jeder steht nur eines da – auf der Turnierseite wie im
  // Menü (turnier.js, zwei.js). Wer eröffnet, räumt seine älteren Meldungen
  // weg. Wer wartet, frischt seine Meldung alle 15 Sekunden auf
  // (partieOffen, seit); was 45 Sekunden lang nicht aufgefrischt wurde, gilt
  // nicht mehr: Ein Tablet, das schläft, oder eine Seite, die der Browser
  // eingefroren hat, lädt niemanden mehr ein. Liegen von jemandem doch zwei
  // da, zählt die zuletzt aufgefrischte. ich: die eigene Kennung – die
  // eigenen Meldungen fallen weg.
  const ZWEI_FRISCH_MS = 45 * 1000;
  function zweiOffen(liste, { jetzt = Date.now(), ich = "" } = {}) {
    const je = new Map();
    for (const d of Array.isArray(liste) ? liste : []) {
      if (!d || !/^[A-Z2-9]{10}$/.test(String(d.raum || "")) || !d.name || !ZWEI_NACH_ID.has(d.spiel)) continue;
      if (!(Number(d.seit) > jetzt - ZWEI_FRISCH_MS) || (ich && d.kennung === ich)) continue;
      const wer = d.kennung || d.raum;
      const alt = je.get(wer);
      if (!alt || Number(d.seit) > Number(alt.seit)) je.set(wer, d);
    }
    return [...je.values()].sort((x, y) => String(x.name).localeCompare(String(y.name), "de") || (x.raum < y.raum ? -1 : 1));
  }

  // Wer im Turnier eine laufende Partie zu zweit verlässt, kann 30 Sekunden
  // lang zurück – oder bis das Gegenüber ein neues Spiel eröffnet (dann steht
  // dieses da) oder man selbst eines eröffnet. zwei.js merkt es sich beim
  // Gehen, die Turnierseite und das Menü zeigen es als grossen Knopf «Zurück
  // zum Spiel». Nur auf diesem Gerät, immer nur eines. offen: wer gerade
  // wartet (zweiOffen) – wartet das Gegenüber in einem neuen Spiel, gibt es
  // kein «Zurück» mehr.
  const ZWEI_ZURUECK_MS = 30 * 1000;
  const ZWEI_ZURUECK_KEY = "zwei.zurueck";
  function zweiZurueck(turnierId, { offen = [] } = {}) {
    let z = null;
    try { z = JSON.parse(localStorage.getItem(ZWEI_ZURUECK_KEY) || "null"); } catch { return null; }
    if (!z || !turnierId || z.turnier !== turnierId || !/^[A-Z2-9]{10}$/.test(String(z.raum || "")) || !ZWEI_NACH_ID.has(z.spiel)) return null;
    const alter = Date.now() - Number(z.ms);
    if (!(alter > -5000 && alter < ZWEI_ZURUECK_MS)) return null;
    const gegner = String(z.gegner || "").slice(0, NAME_MAX);
    const gegnerKennung = String(z.gegnerKennung || "");
    if ((offen || []).some((d) => d.raum !== z.raum && ((gegnerKennung && d.kennung === gegnerKennung) || (gegner && d.name === gegner)))) return null;
    return { raum: z.raum, spiel: z.spiel, gegner, seit: Number(z.ms), bis: Number(z.ms) + ZWEI_ZURUECK_MS };
  }
  function zweiZurueckMerken(eintrag = null) {
    try {
      if (eintrag) localStorage.setItem(ZWEI_ZURUECK_KEY, JSON.stringify({ ...eintrag, ms: Date.now() }));
      else localStorage.removeItem(ZWEI_ZURUECK_KEY);
    } catch { /* privates Fenster: dann ohne */ }
  }


  // Der Name oben rechts: ein Kreis mit zwei Buchstaben und der Name. Ein
  // Tipp öffnet darunter das Feld, ihn zu ändern (namensZeile); was danach
  // geschieht, sagt die Seite (beiWechsel).
  // turniere: darunter die Turniere, in denen auf diesem Gerät gespielt
  // wurde (turnier.js, meineTurniere) – nur auf der Startseite. Auf einer
  // Turnierseite bleibt das Turnier ein Raum für sich.
  function nameChip(signal, beiWechsel = null, { turniere = false } = {}) {
    const wirt = el("div", "ar-name");
    const knopfName = el("button", "ar-name-knopf");
    knopfName.type = "button";
    knopfName.setAttribute("aria-haspopup", "dialog");
    knopfName.setAttribute("aria-expanded", "false");
    const kreis = el("span", "ar-name-kreis");
    const text = el("span", "ar-name-text");
    const beschriften = () => {
      const wer = name();
      kreis.textContent = wer ? kuerzel(wer) : "?";
      text.textContent = wer || "Name";
      knopfName.title = wer ? `Du spielst als ${wer} – Namen ändern` : "Namen festlegen";
      knopfName.setAttribute("aria-label", knopfName.title);
    };
    beschriften();
    // Ein Name von aussen (folgeUmzug, uebernimmName) steht gleich hier.
    window.addEventListener("mini-name", beschriften, { signal });
    knopfName.append(kreis, text);
    const feld = el("div", "ar-name-feld");
    feld.hidden = true;
    feld.setAttribute("role", "dialog");
    feld.setAttribute("aria-label", "Dein Name");
    const zu = () => {
      feld.hidden = true;
      knopfName.setAttribute("aria-expanded", "false");
    };
    const auf = () => {
      feld.innerHTML = "";
      feld.append(namensZeile({
        klasse: "ar-wer",
        beiWechsel: () => {
          beschriften();
          beiWechsel?.();
        },
      }));
      const meine = turniere ? window.LernappTurnier?.meineTurniere?.() : null;
      if (meine) feld.append(meine);
      feld.hidden = false;
      knopfName.setAttribute("aria-expanded", "true");
    };
    knopfName.addEventListener("click", () => (feld.hidden ? auf() : zu()));
    document.addEventListener("pointerdown", (e) => { if (!feld.hidden && !wirt.contains(e.target)) zu(); }, { signal });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !feld.hidden) { zu(); knopfName.focus(); } }, { signal });
    wirt.append(knopfName, feld);
    return wirt;
  }

  // ---------------------------------------------------------------------------
  // Nichts markieren, kein Menü beim langen Drücken
  // ---------------------------------------------------------------------------
  /*
   * styles.css nimmt dem Text das Markieren (user-select). Das genügt nicht
   * überall: Manche Browser markieren beim langen Drücken trotzdem ein Wort
   * und bieten «Suchen» an, und auf Links und Bildern kommt ein Menü mit
   * «In neuem Tab öffnen». Beides führt ein Kind mit einem Tipp aus der App
   * hinaus. Hier wird beides abgesagt – ausser in Eingabefeldern, dort soll
   * man seinen Namen markieren und korrigieren können. Gilt auf jeder Seite
   * (mini-games.js steht überall).
   */
  const darfMarkieren = (ziel) => {
    const knoten = ziel?.nodeType === 3 ? ziel.parentElement : ziel;
    return Boolean(knoten?.closest?.("input, textarea, [contenteditable='true']"));
  };
  // Was ausdrücklich zum Ziehen da ist, lässt sich ziehen: die Karten der
  // Tafel im Adminbereich (admin.js, baueSpiele).
  const darfZiehen = (ereignis) => ereignis.type === "dragstart" && Boolean(ereignis.target?.closest?.("[draggable='true']"));
  ["selectstart", "contextmenu", "dragstart"].forEach((typ) => {
    document.addEventListener(typ, (ereignis) => {
      if (!darfMarkieren(ereignis.target) && !darfZiehen(ereignis)) ereignis.preventDefault();
    }, { capture: true });
  });

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  // Welche Spiele es gibt, steht in dieser Datei – die Übersicht muss auf
  // nichts warten und kann sofort bauen. Auf die Ergebnisse wartet sie
  // natürlich schon, und solange steht dort, dass geladen wird.
  function starteUebersicht() {
    const wirt = document.querySelector("[data-uebersicht]");
    if (wirt) baueUebersicht(wirt);
  }

  window.LernappMini = {
    SPIELE,
    SEIT,
    ZWEI_SPIELER,
    EIGENE_SPIELE,
    zweiSpiel,
    NAME_MAX,
    spielId,
    spielLink,
    uebersichtLink,
    ausAdmin,
    schliesseAdminFenster,
    ziel,
    alleSpiele,
    offeneSpiele,
    name,
    setzeName,
    kennung,
    kennungFallsDa,
    stammVon,
    titel,
    einheit,
    listeFuer,
    TIERS, TIERS_VORGABE, TIERS_FAVORITEN, tierVon,
    TIER_STUFEN, STAENDE, STAND_NAMEN, tierStufe, standVon, tierZahl, tierName, tierKurz, tierRang,
    listeBauen, gezeigteEintraege, abspielbareLaeufe, ansehbareLaeufe, ansehenFuer, ansehArt, passtFassung, fassungsFrage, ANSEHBAR, ANSEHBAR_ZUEGE, ZUSCHAUBAR,
    geister,
    rangliste,
    marke,
    melde,
    speichertGerade: () => meldungenUnterwegs > 0,
    nachreichen,
    rundeBeginnt,
    rundeEndet,
    namenWechseln,
    namenAendern,
    wartende,
    sendeWartende,
    umbenennenWartet,
    sendeUmbenennen,
    imNetz,
    istNetzfehler,
    mitFrist,
    namensZeile,
    folgeUmzug,
    startStand,
    bestwert,
    gleicheAb,
    bestwertAbgeglichen,
    auswertung,
    adminKnopf,
    leiste,
    ergebnis,
    arcadeKopf, arcadeBuehne, arcadeStart, zweiKachel, viererreiheKachel, zweiOffen, zweiZurueck, zweiZurueckMerken, fenster, mitIcon, kuerzel, spielenSatz, namenListe, bildPfad, bestenliste, zettelLeser,
  };

  // Die Startseite baut sich selbst; auf einer Spielseite holt game-shell.js
  // ab, was es braucht, wenn es so weit ist. Den eigenen Bestwert gleicht sie
  // gleich zu Beginn mit dem Server ab.
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", starteUebersicht);
  else starteUebersicht();
  if (spielId()) gleicheAb();

  // Läufe, die noch nicht oben sind, wenn die Seite ruhig ist – nicht im
  // Multiplayer: Dessen Spiele laufen in einem Rahmen, der mit der Runde
  // geht, und dort zählt jede Anfrage.
  const nachDemLaden = () => window.setTimeout(() => {
    try { if (new URLSearchParams(window.location.search).has("live")) return; } catch { return; }
    nachreichen();
  }, NACHREICHEN_MS);
  if (document.readyState === "complete") nachDemLaden();
  else window.addEventListener("load", nachDemLaden, { once: true });

  // Runden ohne Netz: hinaus, sobald es wieder geht (Ohne Netz) – nach dem
  // Laden, wenn das Netz zurückkommt und wenn die Seite wieder vorne ist.
  // Nicht im Multiplayer, aus demselben Grund wie eben.
  const hinaus = () => {
    try { if (new URLSearchParams(window.location.search).has("live")) return; } catch { return; }
    if (document.visibilityState === "hidden") return;
    sendeUmbenennen().finally(() => sendeWartende());
  };
  window.addEventListener("online", hinaus);
  document.addEventListener("visibilitychange", hinaus);
  if (document.readyState === "complete") window.setTimeout(hinaus, 800);
  else window.addEventListener("load", () => window.setTimeout(hinaus, 800), { once: true });
})();
