/*
 * highscore.js – Wer hat das beste Ergebnis?
 *
 * Eine Bestenliste ist keine Zahl, sondern eine Frage nach der richtigen Zahl.
 * Turmbau misst Blöcke, Weichen-Wirrwarr Sterne, Arukone gelöste Level und
 * gebrauchte Zeit. Wer alle drei über einen Kamm schert, bekommt eine Liste,
 * die nichts bedeutet.
 *
 * Diese Datei hält deshalb an einer Stelle fest, woran sich jedes Spiel misst,
 * und rechnet daraus zweierlei:
 *
 *   liste()       die Rangfolge mehrerer Konten – für die Gruppe auf dem
 *                 Startbild: der Zug eines anderen, ein Wagen, ein Spiel.
 *   auswertung()  dieselben Daten zusammengezählt – für den Adminbereich:
 *                 wie oft wurde ein Spiel gespielt, abgeschlossen, neu
 *                 gestartet, und was ist der Bestwert.
 *
 * Rechnet nur. Kein DOM, kein Netz, keine Anmeldung: die Daten kommen von
 * aussen herein, damit dieselbe Rechnung für die Gruppe und für den
 * Adminbereich gilt. Läuft auf jeder Seite, weil das Profilfenster mit dem
 * Adminbereich überall aufgeht.
 *
 * Ein Konto sieht so aus:
 *
 *   { id, name, eigen, gameState, levels }
 *
 *   gameState  die Kästen der Spiele mit eigenem Konto, so wie firebase.js sie
 *              liefert: { "lernapp.turmbau": { data: {...} } }. Ein Kasten ohne
 *              Hülle wird ebenso verstanden.
 *   levels     die Level-Dokumente aus users/<uid>/levelProgress.
 */
(() => {
  "use strict";

  // ---------------------------------------------------------------------------
  // Woran sich ein Spiel misst
  // ---------------------------------------------------------------------------
  // Drei Messarten reichen für alle Spiele:
  //
  //   punkte   Runden mit einer Punktzahl. Bestwert ist die beste Runde.
  //            Level gibt es nicht – eine Runde ist eine Runde.
  //   sterne   Level, die mit null bis drei Sternen bewertet werden. Bestwert
  //            sind die Sterne zusammen, je Level zählen seine eigenen.
  //   katalog  Level aus dem Levelkatalog. Die liegen Level für Level in der
  //            Cloud, mit Versuchen, Zeit, Zügen und Neustarts – die einzigen
  //            Spiele, bei denen sich "wie oft neu gestartet" beantworten lässt.
  //
  // Der Titel steht hier ein zweites Mal, obwohl train-progress.js ihn auch
  // führt. Das ist kein Versehen: train-progress.js läuft nur auf dem
  // Startbild, der Adminbereich geht auf jeder Seite auf. Damit die beiden
  // Listen nicht auseinanderlaufen, hält sie scripts/validate-bestenliste.mjs
  // zusammen.
  const SPIELE = [
    // Gedächtnis
    { id: "memory", titel: "Memory", bereich: "gedaechtnis", art: "sterne", key: "lernapp.memory", levelWort: (id) => `${id} Karten` },
    { id: "tileMemory", titel: "Kacheln-Knobeln", bereich: "gedaechtnis", art: "punkte", key: "lernapp.kacheln", einheit: "Kacheln" },
    { id: "planetHop", titel: "Planetenhüpfer", bereich: "gedaechtnis", art: "punkte", key: "lernapp.planeten", einheit: "Punkte" },

    // Konzentration
    { id: "trackRouter", titel: "Weichen-Wirrwarr", bereich: "konzentration", art: "sterne", key: "lernapp.trackrouter" },
    { id: "fishPond", titel: "Fischteich", bereich: "konzentration", art: "punkte", key: "lernapp.fischteich", einheit: "Fische" },
    { id: "gridlock", titel: "Freie Fahrt", bereich: "konzentration", art: "sterne", key: "lernapp.freiefahrt" },
    { id: "boilerRoom", titel: "Der Heizer", bereich: "konzentration", art: "punkte", key: "lernapp.heizer", einheit: "Punkte" },
    { id: "dartWheel", titel: "Drehscheibe", bereich: "konzentration", art: "punkte", key: "lernapp.drehscheibe", einheit: "Punkte" },
    { id: "tunnelFlight", titel: "Tunnelflug", bereich: "konzentration", art: "punkte", key: "lernapp.tunnelflug", einheit: "Meter" },
    { id: "rocketFlight", titel: "Tunnelflug 2", bereich: "konzentration", art: "punkte", key: "lernapp.tunnelflug2", einheit: "Meter" },

    // Geschwindigkeit
    { id: "tiersprung", titel: "Tier-Sprung", bereich: "geschwindigkeit", art: "sterne", key: "lernapp.tiersprung.progress" },
    { id: "leafFlow", titel: "Blätter im Strom", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.blaetter", einheit: "Punkte" },
    { id: "towerStack", titel: "Turmbau", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.turmbau", einheit: "Blöcke" },
    { id: "vineSwing", titel: "Lianenschwung", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.liane", einheit: "Meter" },
    { id: "driftRace", titel: "Drift-Rennen", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.drift", einheit: "Meter" },
    { id: "hillGlide", titel: "Hügelflieger", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.huegel", einheit: "Meter" },
    { id: "balloonRide", titel: "Windschichten", bereich: "problemloesen", art: "punkte", key: "lernapp.wind", einheit: "Meter" },
    { id: "skiSlalom", titel: "Slalom", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.slalom", einheit: "Punkte" },
    { id: "frogHop", titel: "Froschsprung", bereich: "konzentration", art: "punkte", key: "lernapp.frosch", einheit: "Punkte" },
    { id: "craneHarbor", titel: "Kranhafen", bereich: "problemloesen", art: "punkte", key: "lernapp.kranhafen", einheit: "Punkte" },
    { id: "ropeWalk", titel: "Seiltänzer", bereich: "konzentration", art: "punkte", key: "lernapp.seiltaenzer", einheit: "Meter" },
    { id: "wireLoop", titel: "Heisser Draht", bereich: "konzentration", art: "punkte", key: "lernapp.draht", einheit: "Meter" },
    { id: "twinLanes", titel: "Zwei Spuren", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.spuren", einheit: "Punkte" },
    { id: "keepyUppy", titel: "Ball hochhalten", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.ball", einheit: "Kontakte" },
    { id: "juggler", titel: "Jongleur", bereich: "konzentration", art: "punkte", key: "lernapp.jongleur", einheit: "Fänge" },
    { id: "highDive", titel: "Turmspringen", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.turmspringen", einheit: "Punkte" },
    { id: "skyDive", titel: "Fallschirm", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.fallschirm", einheit: "Punkte" },
    { id: "lumberCut", titel: "Holzfäller", bereich: "konzentration", art: "punkte", key: "lernapp.holzfaeller", einheit: "Punkte" },
    { id: "batEcho", titel: "Fledermaus", bereich: "gedaechtnis", art: "punkte", key: "lernapp.fledermaus", einheit: "Meter" },
    { id: "timeNinja", titel: "Zeitlupen-Ninja", bereich: "problemloesen", art: "punkte", key: "lernapp.ninja", einheit: "Punkte" },
    { id: "freeDive", titel: "Freitaucher", bereich: "konzentration", art: "punkte", key: "lernapp.freitaucher", einheit: "Perlen" },
    { id: "flockFlight", titel: "Schwarm", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.schwarm", einheit: "Punkte" },
    { id: "waveRide", titel: "Die Welle", bereich: "konzentration", art: "punkte", key: "lernapp.welle", einheit: "Punkte" },
    { id: "stoneSkip", titel: "Steinhüpfer", bereich: "konzentration", art: "punkte", key: "lernapp.steinhuepfer", einheit: "Meter" },
    { id: "iceRun", titel: "Eiskanal", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.eiskanal", einheit: "Punkte" },
    { id: "cliffFlight", titel: "Felsflug", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.felsflug", einheit: "Punkte" },
    { id: "hammerThrow", titel: "Hammerwurf", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.hammerwurf", einheit: "Meter" },
    { id: "duckCrossing", titel: "Entenfamilie", bereich: "konzentration", art: "punkte", key: "lernapp.entenfamilie", einheit: "Punkte" },
    { id: "mineCart", titel: "Höhlenfahrt", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.grubenlore", einheit: "Meter" },
    { id: "twinRotor", titel: "Zwei Rotoren", bereich: "konzentration", art: "punkte", key: "lernapp.rotoren", einheit: "Punkte" },
    { id: "eyeMeasure", titel: "Augenmass", bereich: "konzentration", art: "punkte", key: "lernapp.augenmass", einheit: "Punkte" },
    { id: "flagCommand", titel: "Flaggenkommando", bereich: "konzentration", art: "punkte", key: "lernapp.flaggen", einheit: "Punkte" },
    { id: "timeSense", titel: "Zeitgefühl", bereich: "konzentration", art: "punkte", key: "lernapp.zeitgefuehl", einheit: "Punkte" },
    { id: "freeHand", titel: "Freihand", bereich: "konzentration", art: "punkte", key: "lernapp.freihand", einheit: "Punkte" },
    { id: "mindsEye", titel: "Kopfkino", bereich: "konzentration", art: "punkte", key: "lernapp.kopfkino", einheit: "Punkte" },
    { id: "iceStock", titel: "Eisstock", bereich: "konzentration", art: "punkte", key: "lernapp.icestock", einheit: "Punkte" },
    { id: "fireRope", titel: "Feuerseil", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.feuerseil", einheit: "Punkte" },
    { id: "ridgeRun", titel: "Gratwanderung", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.gratwanderung", einheit: "Punkte" },
    { id: "chimneySweep", titel: "Kaminfeger", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.kaminfeger", einheit: "Meter" },
    { id: "roofRun", titel: "Dachläufer", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.dachlaeufer", einheit: "Meter" },
    { id: "stampMill", titel: "Stampfwerk", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.stampfwerk", einheit: "Hämmer" },
    { id: "beeFlight", titel: "Bienenflug", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.bienenflug", einheit: "Pollen" },
    { id: "marsRover", titel: "Marsrover", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.marsrover", einheit: "Meter" },
    { id: "mirrorLake", titel: "Spiegelsee", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.spiegelsee", einheit: "Meter" },
    { id: "soapBubble", titel: "Seifenblase", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.seifenblase", einheit: "Punkte" },
    { id: "pondSkater", titel: "Wasserläufer", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.wasserlaeufer", einheit: "Punkte" },
    { id: "poleSwitch", titel: "Polwechsel", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.polwechsel", einheit: "Meter" },
    { id: "liftBoy", titel: "Liftboy", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.liftboy", einheit: "Punkte" },
    { id: "bellTower", titel: "Glockenturm", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.glockenturm", einheit: "Glocken" },
    { id: "pufferFish", titel: "Kugelfisch", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.kugelfisch", einheit: "Meter" },
    { id: "snowBall", titel: "Schneeball", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.schneeball", einheit: "Punkte" },
    { id: "hedgeRun", titel: "Heckenläufer", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.heckenlaeufer", einheit: "Meter" },
    { id: "flipperTower", titel: "Flipperturm", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.flipperturm", einheit: "Etagen" },
    { id: "signalBox", titel: "Brio-Bahn", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.stellwerk", einheit: "Züge" },
    { id: "ropeBridge", titel: "Hängebrücke", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.haengebruecke", einheit: "Bretter" },
    { id: "clockRewind", titel: "Zeitdreher", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.zeitdreher", einheit: "Meter" },
    { id: "thinIce", titel: "Dünnes Eis", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.duenneseis", einheit: "Laternen" },
    { id: "sheepDog", titel: "Hütehund", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.huetehund", einheit: "Punkte" },
    { id: "chalkTrack", titel: "Kreidebahn", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.kreidebahn", einheit: "Punkte" },
    { id: "fireworks", titel: "Feuerwerker", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.feuerwerker", einheit: "Punkte" },
    { id: "lightningRod", titel: "Blitzfänger", bereich: "konzentration", art: "punkte", key: "lernapp.blitzfaenger", einheit: "Punkte" },
    { id: "dominoRun", titel: "Dominobahn", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.dominobahn", einheit: "Punkte" },
    { id: "summerSnowman", titel: "Schneemann", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.schneemann", einheit: "Meter" },
    { id: "stormEye", titel: "Auge des Sturms", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.sturmauge", einheit: "Ringe" },
    { id: "dulcimer", titel: "Hackbrett", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.hackbrett", einheit: "Noten" },
    { id: "ropeTeam", titel: "Abseilen", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.seilschaft", einheit: "Punkte" },
    { id: "fleaCircus", titel: "Flohzirkus", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.flohzirkus", einheit: "Punkte" },
    { id: "mopedFlip", titel: "Töffli", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.toeffli", einheit: "Punkte" },
    { id: "lighthouse", titel: "Leuchtturm", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.leuchtturm", einheit: "Punkte" },
    { id: "doppelganger", titel: "Doppelgänger", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.doppelgaenger", einheit: "Punkte" },
    { id: "iceAxe", titel: "Pickel", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.pickel", einheit: "Meter" },
    { id: "glowWorm", titel: "Glühwurm", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.gluehwurm", einheit: "Lichter" },
    { id: "safeCrack", titel: "Tresor", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.tresor", einheit: "Punkte" },
    { id: "airTraffic", titel: "Fluglotse", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.fluglotse", einheit: "Landungen" },
    { id: "iceDrill", titel: "Eisbohrer", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.eisbohrer", einheit: "Punkte" },
    { id: "fuseSpark", titel: "Zündschnur", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.zuendschnur", einheit: "Punkte" },
    { id: "icePalace", titel: "Eispalast", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.eispalast", einheit: "Punkte" },
    { id: "shadowPlay", titel: "Schattentheater", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.schattentheater", einheit: "Meter" },
    { id: "lampLighter", titel: "Laternenanzünder", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.laternenanzuender", einheit: "Punkte" },
    { id: "pianoHoist", titel: "Klavierzügler", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.klavierzuegler", einheit: "Punkte" },
    { id: "bellRinger", titel: "Trychler", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.trychler", einheit: "Punkte" },
    { id: "appleShot", titel: "Apfelschuss", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.apfelschuss", einheit: "Punkte" },
    { id: "musketeer", titel: "Musketier", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.musketier", einheit: "Punkte" },
    { id: "mothFlame", titel: "Motte", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.motte", einheit: "Punkte" },
    { id: "kaleidoscope", titel: "Kaleidoskop", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.kaleidoskop", einheit: "Punkte" },
    { id: "channelZap", titel: "Zapping", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.zapping", einheit: "Punkte" },
    { id: "knightRun", titel: "Rösselsprung", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.roesselsprung", einheit: "Punkte" },
    { id: "seasonRun", titel: "Jahreszeiten", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.jahreszeiten", einheit: "Punkte" },
    { id: "foxHunt", titel: "Fuchs und Meute", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.fuchs", einheit: "Punkte" },
    { id: "kiteFight", titel: "Drachenkampf", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.drachenkampf", einheit: "Punkte" },
    { id: "potteryWheel", titel: "Töpferscheibe", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.toepferscheibe", einheit: "Punkte" },
    { id: "boxingBooth", titel: "Boxbude", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.boxbude", einheit: "Punkte" },
    { id: "champagneTray", titel: "Champagner", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.champagner", einheit: "Punkte" },
    { id: "wreckingBall", titel: "Abbruch", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.abbruchbirne", einheit: "Punkte" },
    { id: "flagThrow", titel: "Fahnenschwinger", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.fahnenschwinger", einheit: "Punkte" },
    { id: "swissWrestling", titel: "Hosenlupf", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.hosenlupf", einheit: "Punkte" },
    { id: "primaDonna", titel: "Primadonna", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.primadonna", einheit: "Punkte" },
    { id: "whipCrack", titel: "Geisselchlöpfer", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.geisselchloepfer", einheit: "Punkte" },
    { id: "castleSiege", titel: "Burgbelagerung", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.burgbelagerung", einheit: "Punkte" },
    { id: "marbleMaze", titel: "Kugellabyrinth", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.kugellabyrinth", einheit: "Punkte" },
    { id: "falconDive", titel: "Wanderfalke", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.wanderfalke", einheit: "Punkte" },
    { id: "sparklers", titel: "Wunderkerzen", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.wunderkerzen", einheit: "Punkte" },
    { id: "noBrakes", titel: "Ohne Bremsen", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.ohneBremsen", einheit: "Punkte" },
    { id: "kebabStand", titel: "Döner", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.doener", einheit: "Franken" },
    { id: "goliath", titel: "Goliath", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.goliath", einheit: "Punkte" },
    { id: "worldRift", titel: "Riss", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.riss", einheit: "Punkte" },
    { id: "blackHole", titel: "Schwarzes Loch", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.schwarzesLoch", einheit: "Punkte" },
    { id: "revolvingDoor", titel: "Drehtür", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.drehtuer", einheit: "Gäste" },
    { id: "sleepWalker", titel: "Schlafwandler", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.schlafwandler", einheit: "Meter" },
    { id: "pitStop", titel: "Boxenstopp", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.boxenstopp", einheit: "Punkte" },
    { id: "recoil", titel: "Rückstoss", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.rueckstoss", einheit: "Punkte" },
    { id: "lavaEscape", titel: "Lavaflucht", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.lavaflucht", einheit: "Punkte" },
    { id: "wallPose", titel: "Loch in der Wand", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.lochInDerWand", einheit: "Punkte" },
    { id: "dontBlink", titel: "Nicht blinzeln", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.nichtBlinzeln", einheit: "Punkte" },
    { id: "cowFight", titel: "Ringkuh", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.ringkuh", einheit: "Punkte" },
    { id: "cantonClaim", titel: "Kantönligeist", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.kantoenligeist", einheit: "Punkte" },
    { id: "lassoLoop", titel: "Lasso", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.lasso", einheit: "Punkte" },
    { id: "planetSoup", titel: "Planetensuppe", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.planetensuppe", einheit: "Punkte" },
    { id: "sinkhole", titel: "Loch", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.loch", einheit: "Punkte" },
    { id: "tableRun", titel: "Rundlauf", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.rundlauf", einheit: "Punkte" },
    { id: "laserCat", titel: "Laserpunkt", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.laserpunkt", einheit: "Punkte" },
    { id: "roundabout", titel: "Kreisel", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.kreisel", einheit: "Punkte" },
    { id: "snowFight", titel: "Schneeballschlacht", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.schneeballschlacht", einheit: "Punkte" },
    { id: "groupPhoto", titel: "Gruppenfoto", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.gruppenfoto", einheit: "Punkte" },
    { id: "floodDam", titel: "Hochwasser", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.hochwasser", einheit: "Punkte" },
    { id: "carTrunk", titel: "Kofferraum", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.kofferraum", einheit: "Punkte" },
    { id: "liftRush", titel: "Stosszeit", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.stosszeit", einheit: "Punkte" },
    { id: "cupidArrow", titel: "Amor", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.amor", einheit: "Punkte" },
    { id: "rescueLane", titel: "Rettungsgasse", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.rettungsgasse", einheit: "Punkte" },
    { id: "mosquitoNight", titel: "Mücke", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.muecke", einheit: "Punkte" },
    { id: "chairLift", titel: "Sessellift", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.sessellift", einheit: "Punkte" },
    { id: "seagullDive", titel: "Möwe", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.moewe", einheit: "Punkte" },
    { id: "tokyoPush", titel: "Pendler in Tokio", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.pendler", einheit: "Punkte" },
    { id: "xrayBags", titel: "Gepäckkontrolle", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.gepaeckkontrolle", einheit: "Punkte" },
    { id: "speedClimb", titel: "Kletterwand", bereich: "geschwindigkeit", art: "punkte", key: "lernapp.kletterwand", einheit: "Meter" },

    // Problemlösen
    { id: "bridgeBuilder", titel: "Brückenbauer", bereich: "problemloesen", art: "punkte", key: "lernapp.bruecke", einheit: "Punkte" },
    { id: "moonLander", titel: "Mondlandung", bereich: "problemloesen", art: "punkte", key: "lernapp.mondlandung", einheit: "Punkte" },
    // Raumdetektiv legt keine Punktzahl ab, sondern die Sterne der Runde: die
    // Bewertung steht fest, wenn die Aufgaben durch sind. Gemessen wird deshalb
    // die beste Runde, nicht das einzelne Level.
    { id: "spatialPuzzle", titel: "Raumdetektiv", bereich: "problemloesen", art: "punkte", key: "lernapp.raumdetektiv", einheit: "Sterne" },
    { id: "arukone", titel: "Arukone", bereich: "problemloesen", art: "katalog" },
    { id: "bimaru", titel: "Battleships", bereich: "problemloesen", art: "katalog" },
    { id: "shikaku", titel: "Tiergehege", bereich: "problemloesen", art: "katalog" },
    { id: "craneStack", titel: "Fässer stapeln", bereich: "problemloesen", art: "sterne", key: "lernapp.faesser" },
    { id: "spinWorld", titel: "Drehwelt", bereich: "problemloesen", art: "punkte", key: "lernapp.drehwelt", einheit: "Punkte" },
    { id: "avalancheBeacon", titel: "Lawinenpieps", bereich: "problemloesen", art: "punkte", key: "lernapp.lawinenpieps", einheit: "Punkte" },
    { id: "mirrorCabinet", titel: "Spiegelkabinett", bereich: "problemloesen", art: "punkte", key: "lernapp.spiegelkabinett", einheit: "Punkte" },

    // Zahl und Buchstabe
    { id: "letterPuzzle", titel: "Buchstabenjagd", bereich: "zahlbuchstabe", art: "katalog" },
    { id: "readingPuzzle", titel: "Wortdetektiv", bereich: "zahlbuchstabe", art: "katalog" },
    { id: "kakuro", titel: "Kakuro", bereich: "zahlbuchstabe", art: "katalog" },
    { id: "hidoku", titel: "Hidoku", bereich: "zahlbuchstabe", art: "katalog" },
    { id: "numberLine", titel: "Wo hält der Zug?", bereich: "zahlbuchstabe", art: "punkte", key: "lernapp.zahlengleis", einheit: "Punkte" },
    { id: "gravityRun", titel: "Schwerkraft-Läufer", bereich: "zahlbuchstabe", art: "punkte", key: "lernapp.schwerkraft", einheit: "Meter" },
  ];

  // Die fünf Bereiche des Zugs, nur mit Namen: der Adminbereich stellt seine
  // Auswertung danach zusammen, und "Gedächtnis" liest sich besser als
  // "gedaechtnis". Farbe, Symbol und Wagenbauart bleiben in train-progress.js –
  // hier wird nichts gezeichnet.
  const BEREICHE = {
    gedaechtnis: "Gedächtnis",
    konzentration: "Konzentration",
    geschwindigkeit: "Geschwindigkeit",
    problemloesen: "Problemlösen",
    zahlbuchstabe: "Zahl und Buchstabe",
  };

  // Spiele, die es einmal gab oder die nur im Levelkatalog auftauchen. Ihr
  // Fortschritt kann in alten Konten stehen, und der Adminbereich soll ihn
  // benennen können, statt "sudoku" hinzuschreiben.
  const ALTE_TITEL = {
    sudoku: "Sudoku",
    mathPuzzle: "Zahlenzauber",
    sequencePuzzle: "Zahlenfolge",
    shapeSequencePuzzle: "Figurenfolge",
    oddOneOut: "Was passt nicht?",
    whatFits: "Was passt?",
    countPuzzle: "Zählzauber",
  };

  const SCHWIERIGKEIT = ["easy", "medium", "hard", "extreme"];
  const SCHWIERIGKEIT_WORT = { easy: "Leicht", medium: "Mittel", hard: "Schwer", extreme: "Extrem" };

  const NACH_ID = new Map(SPIELE.map((spiel) => [spiel.id, spiel]));

  function spiel(id) { return NACH_ID.get(id) || null; }

  function titel(id) {
    return NACH_ID.get(id)?.titel || ALTE_TITEL[id] || id || "Rätsel";
  }

  // ---------------------------------------------------------------------------
  // Kleine Helfer
  // ---------------------------------------------------------------------------
  function zahl(value) {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
  }

  function sterneZahl(value) {
    return Math.max(0, Math.min(3, Math.round(zahl(value))));
  }

  // Der Kasten eines Spiels mit eigenem Konto. firebase.js liefert ihn mit
  // Hülle ({ data, updatedAt }), game-cloud.js ohne – beides wird verstanden,
  // damit kein Aufrufer vorher auspacken muss.
  function kasten(konto, key) {
    const eintrag = konto?.gameState?.[key];
    if (!eintrag || typeof eintrag !== "object") return null;
    if (eintrag.data && typeof eintrag.data === "object") return eintrag.data;
    return eintrag;
  }

  function levelDocs(konto, spielId) {
    const alle = Array.isArray(konto?.levels) ? konto.levels : [];
    return alle.filter((eintrag) => eintrag && eintrag.game === spielId);
  }

  function levelId(eintrag) {
    return String(eintrag?.levelId || eintrag?.id || eintrag?.levelName || "");
  }

  function zeitWort(sekunden) {
    const wert = Math.max(0, Math.round(zahl(sekunden)));
    if (!wert) return "";
    const minuten = Math.floor(wert / 60);
    if (minuten >= 60) return `${Math.floor(minuten / 60)} h ${minuten % 60} min`;
    if (minuten) return `${minuten} min ${wert % 60} s`;
    return `${wert} s`;
  }

  function mehrzahl(anzahl, eins, viele) {
    return `${anzahl} ${anzahl === 1 ? eins : viele}`;
  }

  // ---------------------------------------------------------------------------
  // Was ein Konto bei einem Spiel geschafft hat
  // ---------------------------------------------------------------------------
  // Alle drei Messarten geben dieselbe Form zurück, damit die Rangfolge darüber
  // nichts von der Messart wissen muss:
  //
  //   wert     die Zahl, nach der sortiert wird (grösser ist besser)
  //   zweit    entscheidet bei Gleichstand (grösser ist besser)
  //   text     was in der Liste steht
  //   zusatz   die Zeile darunter, oder ""
  //   leer     true, wenn hier noch nichts gespielt wurde
  function ergebnis(spielId, konto, levelWahl = null) {
    const s = spiel(spielId);
    if (!s) return leeresErgebnis();
    if (s.art === "punkte") return punkteErgebnis(s, konto);
    if (s.art === "sterne") return sterneErgebnis(s, konto, levelWahl);
    return katalogErgebnis(s, konto, levelWahl);
  }

  function leeresErgebnis(text = "noch nicht gespielt") {
    return { wert: 0, zweit: 0, text, zusatz: "", leer: true };
  }

  function punkteErgebnis(s, konto) {
    const daten = kasten(konto, s.key) || {};
    const punkte = (Array.isArray(daten.scores) ? daten.scores : [])
      .map(zahl)
      .filter((n) => Number.isFinite(n))
      .sort((a, b) => b - a);
    const runden = Math.max(0, Math.round(zahl(daten.runs)));
    if (!punkte.length && !runden) return leeresErgebnis();

    const best = punkte.length ? punkte[0] : 0;
    return {
      wert: best,
      zweit: runden,
      text: `${best} ${s.einheit || "Punkte"}`,
      zusatz: runden ? mehrzahl(runden, "Runde", "Runden") : "",
      leer: !punkte.length,
    };
  }

  function sterneErgebnis(s, konto, levelWahl) {
    const best = kasten(konto, s.key)?.best;
    const eintraege = best && typeof best === "object" ? best : {};

    if (levelWahl != null) {
      const sterne = sterneZahl(eintraege[levelWahl]?.stars);
      if (!sterne) return leeresErgebnis("noch nicht geschafft");
      return { wert: sterne, zweit: 0, text: mehrzahl(sterne, "Stern", "Sterne"), zusatz: "", leer: false };
    }

    const geschafft = Object.keys(eintraege).filter((id) => sterneZahl(eintraege[id]?.stars) > 0);
    if (!geschafft.length) return leeresErgebnis();
    const sterne = geschafft.reduce((summe, id) => summe + sterneZahl(eintraege[id]?.stars), 0);
    return {
      wert: sterne,
      zweit: geschafft.length,
      text: mehrzahl(sterne, "Stern", "Sterne"),
      zusatz: `${mehrzahl(geschafft.length, "Level", "Level")} geschafft`,
      leer: false,
    };
  }

  function katalogErgebnis(s, konto, levelWahl) {
    const docs = levelDocs(konto, s.id);

    if (levelWahl != null) {
      const eintrag = docs.find((doc) => levelId(doc) === String(levelWahl));
      if (!eintrag) return leeresErgebnis();
      const zeit = zahl(eintrag.timeSeconds || eintrag.elapsedSeconds);
      if (!eintrag.solved) {
        const versuche = Math.round(zahl(eintrag.attempts));
        return {
          wert: 0,
          zweit: 0,
          text: "noch offen",
          zusatz: versuche ? mehrzahl(versuche, "Versuch", "Versuche") : "",
          leer: !versuche,
        };
      }
      // Gelöst zählt mehr als schnell: wer ein Level geschafft hat, steht über
      // jedem, der es nicht geschafft hat. Unter den Gelösten entscheidet die
      // Zeit – und weil kleiner besser ist, wird sie negativ verglichen.
      return {
        wert: 1,
        zweit: zeit ? -zeit : 0,
        text: zeit ? zeitWort(zeit) : "gelöst",
        zusatz: `${mehrzahl(Math.round(zahl(eintrag.moves)), "Zug", "Züge")} · ${mehrzahl(Math.round(zahl(eintrag.resets)), "Neustart", "Neustarts")}`,
        leer: false,
      };
    }

    const geloest = docs.filter((doc) => doc.solved);
    const zeit = docs.reduce((summe, doc) => summe + zahl(doc.timeSeconds || doc.elapsedSeconds), 0);
    if (!geloest.length && !docs.length) return leeresErgebnis();
    return {
      wert: geloest.length,
      // Bei gleich vielen gelösten Leveln steht vorn, wer weniger Zeit
      // gebraucht hat.
      zweit: zeit ? -zeit : 0,
      text: `${mehrzahl(geloest.length, "Level", "Level")} gelöst`,
      zusatz: zeit ? zeitWort(zeit) : "",
      leer: !geloest.length,
    };
  }

  // ---------------------------------------------------------------------------
  // Die Level eines Spiels
  // ---------------------------------------------------------------------------
  // Zusammengetragen aus den Konten, nicht aus einer Liste hier: welche Level
  // es gibt, weiss das Spiel, und was gespielt wurde, wissen die Konten. Ein
  // Level, das noch niemand angefasst hat, fehlt also – und das ist richtig,
  // eine Bestenliste ohne einen einzigen Eintrag ist keine.
  function level(spielId, konten = []) {
    const s = spiel(spielId);
    if (!s || s.art === "punkte") return [];

    if (s.art === "sterne") {
      const ids = new Set();
      konten.forEach((konto) => {
        const best = kasten(konto, s.key)?.best;
        if (best && typeof best === "object") Object.keys(best).forEach((id) => ids.add(id));
      });
      return [...ids]
        .sort((a, b) => (Number(a) - Number(b)) || String(a).localeCompare(String(b), "de"))
        .map((id) => ({ id, label: s.levelWort ? s.levelWort(id) : `Level ${id}` }));
    }

    const gesehen = new Map();
    konten.forEach((konto) => {
      levelDocs(konto, s.id).forEach((doc) => {
        const id = levelId(doc);
        if (!id || gesehen.has(id)) return;
        gesehen.set(id, {
          id,
          label: doc.levelName || doc.title || id,
          schwierigkeit: doc.difficulty || "easy",
        });
      });
    });

    return [...gesehen.values()].sort((a, b) => {
      const rang = SCHWIERIGKEIT.indexOf(a.schwierigkeit) - SCHWIERIGKEIT.indexOf(b.schwierigkeit);
      return rang || a.label.localeCompare(b.label, "de");
    }).map((eintrag) => ({
      id: eintrag.id,
      label: eintrag.label,
      note: SCHWIERIGKEIT_WORT[eintrag.schwierigkeit] || "",
    }));
  }

  // ---------------------------------------------------------------------------
  // Die Bestenliste
  // ---------------------------------------------------------------------------
  // Ohne levelWahl das ganze Spiel, mit levelWahl ein einzelnes Level. Wer noch
  // nichts gespielt hat, steht am Ende – und bleibt in der Liste: ein Kind, das
  // seinen Namen nicht findet, glaubt, es sei nicht dabei.
  //
  // Der Platz wird geteilt, wenn zwei dasselbe geschafft haben. Zwei Kinder mit
  // 40 Punkten sind beide Zweiter, und der nächste ist Vierter.
  function liste(spielId, konten = [], levelWahl = null) {
    const eintraege = konten.map((konto) => ({
      konto,
      name: konto?.name || "Kind",
      eigen: Boolean(konto?.eigen),
      ...ergebnis(spielId, konto, levelWahl),
    }));

    eintraege.sort((a, b) => {
      if (a.leer !== b.leer) return a.leer ? 1 : -1;
      return (b.wert - a.wert) || (b.zweit - a.zweit) || a.name.localeCompare(b.name, "de");
    });

    let platz = 0;
    let vorher = null;
    eintraege.forEach((eintrag, index) => {
      const gleich = vorher && !eintrag.leer && !vorher.leer
        && eintrag.wert === vorher.wert && eintrag.zweit === vorher.zweit;
      if (!gleich) platz = index + 1;
      eintrag.platz = eintrag.leer ? null : platz;
      vorher = eintrag;
    });

    return eintraege;
  }

  // ---------------------------------------------------------------------------
  // Die Auswertung für den Adminbereich
  // ---------------------------------------------------------------------------
  // Dieselben Konten, nur zusammengezählt statt sortiert.
  //
  //   gespielt        angefangene Runden oder Level
  //   abgeschlossen   geschaffte Runden oder Level
  //   neugestartet    Neustarts mitten im Level
  //   spieler         wie viele Konten das Spiel überhaupt angefasst haben
  //   bestwert        der beste Wert und wer ihn hält
  //
  // Nicht jede Zahl gibt es bei jedem Spiel: Neustarts zählt nur, wer seinen
  // Fortschritt Level für Level in der Cloud ablegt – die Spiele mit eigenem
  // Konto führen nur ihren eigenen Kasten. Wo eine Zahl fehlt, steht null und
  // nicht 0: "nicht gezählt" ist etwas anderes als "keinmal".
  function auswertung(spielId, konten = []) {
    const s = spiel(spielId);
    const rang = liste(spielId, konten);
    const beste = rang.find((eintrag) => !eintrag.leer) || null;
    const spieler = rang.filter((eintrag) => !eintrag.leer).length;
    const grund = {
      id: spielId,
      titel: titel(spielId),
      art: s?.art || "katalog",
      spieler,
      bestwert: beste ? beste.text : "",
      bestwertVon: beste ? beste.name : "",
      zeit: null,
      gespielt: 0,
      abgeschlossen: 0,
      neugestartet: null,
    };

    if (!s) return grund;

    if (s.art === "punkte") {
      const runden = konten.reduce((summe, konto) => summe + Math.max(0, Math.round(zahl(kasten(konto, s.key)?.runs))), 0);
      // Eine Runde, die läuft, wird nicht gezählt – gezählt wird sie erst, wenn
      // sie vorbei ist. Angefangen und abgeschlossen ist hier also dasselbe.
      return { ...grund, gespielt: runden, abgeschlossen: runden };
    }

    if (s.art === "sterne") {
      const geschafft = konten.reduce((summe, konto) => {
        const best = kasten(konto, s.key)?.best;
        if (!best || typeof best !== "object") return summe;
        return summe + Object.keys(best).filter((id) => sterneZahl(best[id]?.stars) > 0).length;
      }, 0);
      return { ...grund, gespielt: geschafft, abgeschlossen: geschafft };
    }

    let versuche = 0;
    let geloest = 0;
    let resets = 0;
    let zeit = 0;
    konten.forEach((konto) => {
      levelDocs(konto, s.id).forEach((doc) => {
        versuche += Math.max(0, Math.round(zahl(doc.attempts)));
        resets += Math.max(0, Math.round(zahl(doc.resets)));
        zeit += zahl(doc.timeSeconds || doc.elapsedSeconds);
        if (doc.solved) geloest += 1;
      });
    });

    return { ...grund, gespielt: versuche, abgeschlossen: geloest, neugestartet: resets, zeit };
  }

  // Alle Spiele auf einmal, für die Übersicht im Adminbereich. Sortiert nach
  // Bereichen wie im Zug, damit die Reihenfolge dieselbe ist wie auf dem
  // Startbild.
  function alleAuswertungen(konten = []) {
    return SPIELE.map((s) => ({ ...auswertung(s.id, konten), bereich: s.bereich }));
  }

  window.LernappHighscore = {
    SPIELE,
    BEREICHE,
    SCHWIERIGKEIT_WORT,
    spiel,
    titel,
    level,
    liste,
    ergebnis,
    auswertung,
    alleAuswertungen,
    zeitWort,
  };
})();
