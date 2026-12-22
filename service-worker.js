const APP_VERSION = "2026-12-22-29";
const CACHE_PREFIX = "mini-games-";
const CACHE_NAME = `${CACHE_PREFIX}${APP_VERSION}`;
const FALLBACK_DOCUMENT = "./index.html";
const NETWORK_TIMEOUT_MS = 3500;

/*
 * Der Service Worker der Mini-Games.
 * ---------------------------------------------------------------------------
 * ERZEUGT von scripts/seiten-bauen.mjs aus scripts/service-worker-vorlage.js –
 * nicht von Hand ändern. Die Liste unten ist genau das, was die Seiten laden;
 * sie entsteht aus denselben Daten, damit sie nicht auseinanderlaufen kann.
 *
 * Er liegt im Wurzelverzeichnis und bedient damit die ganze Site.
 */
const FIREBASE_SDK = [
  "https://www.gstatic.com/firebasejs/12.7.0/firebase-app-compat.js",
  "https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore-compat.js"
];

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./kacheln.html",
  "./fischteich.html",
  "./blaetter.html",
  "./turmbau.html",
  "./bruecke.html",
  "./drehscheibe.html",
  "./liane.html",
  "./tunnelflug.html",
  "./drift.html",
  "./planeten.html",
  "./mondlandung.html",
  "./schwerkraft.html",
  "./huegel.html",
  "./ballon.html",
  "./slalom.html",
  "./frosch.html",
  "./kranhafen.html",
  "./seiltaenzer.html",
  "./draht.html",
  "./spuren.html",
  "./ball.html",
  "./jongleur.html",
  "./turmspringen.html",
  "./fallschirm.html",
  "./holzfaeller.html",
  "./fledermaus.html",
  "./ninja.html",
  "./freitaucher.html",
  "./schwarm.html",
  "./welle.html",
  "./steinhuepfer.html",
  "./eiskanal.html",
  "./felsflug.html",
  "./zahlengleis.html",
  "./heizer.html",
  "./hammerwurf.html",
  "./entenfamilie.html",
  "./grubenlore.html",
  "./rotoren.html",
  "./augenmass.html",
  "./feuerseil.html",
  "./flaggen.html",
  "./zeitgefuehl.html",
  "./kletterwand.html",
  "./freihand.html",
  "./kopfkino.html",
  "./eisstock.html",
  "./gratwanderung.html",
  "./kaminfeger.html",
  "./dachlaeufer.html",
  "./stampfwerk.html",
  "./bienenflug.html",
  "./marsrover.html",
  "./spiegelsee.html",
  "./seifenblase.html",
  "./wasserlaeufer.html",
  "./polwechsel.html",
  "./liftboy.html",
  "./glockenturm.html",
  "./kugelfisch.html",
  "./schneeball.html",
  "./heckenlaeufer.html",
  "./flipperturm.html",
  "./stellwerk.html",
  "./drehwelt.html",
  "./haengebruecke.html",
  "./zeitdreher.html",
  "./duenneseis.html",
  "./huetehund.html",
  "./kreidebahn.html",
  "./feuerwerker.html",
  "./blitzfaenger.html",
  "./lawinenpieps.html",
  "./dominobahn.html",
  "./schneemann.html",
  "./sturmauge.html",
  "./hackbrett.html",
  "./abseilen.html",
  "./flohzirkus.html",
  "./toeffli.html",
  "./leuchtturm.html",
  "./doppelgaenger.html",
  "./spiegelkabinett.html",
  "./pickel.html",
  "./gluehwurm.html",
  "./tresor.html",
  "./fluglotse.html",
  "./eisbohrer.html",
  "./zuendschnur.html",
  "./eispalast.html",
  "./schattentheater.html",
  "./laternenanzuender.html",
  "./klavierzuegler.html",
  "./trychler.html",
  "./apfelschuss.html",
  "./musketier.html",
  "./motte.html",
  "./kaleidoskop.html",
  "./zapping.html",
  "./roesselsprung.html",
  "./jahreszeiten.html",
  "./fuchs.html",
  "./drachenkampf.html",
  "./toepferscheibe.html",
  "./boxbude.html",
  "./champagner.html",
  "./abbruchbirne.html",
  "./fahnenschwinger.html",
  "./hosenlupf.html",
  "./primadonna.html",
  "./geisselchloepfer.html",
  "./burgbelagerung.html",
  "./turnier.html",
  "./live.html",
  "./viererreihe.html",
  "./tictactoe.html",
  "./schiffe.html",
  "./kaesekaestchen.html",
  "./muehle.html",
  "./schach.html",
  "./paare.html",
  "./farbcode.html",
  "./blitzpaar.html",
  "./schatzkarte.html",
  "./malen.html",
  "./wackelturm.html",
  "./zwillinge.html",
  "./bohnen.html",
  "./wolf.html",
  "./ratetier.html",
  "./brueckenschlag.html",
  "./kippen.html",
  "./rechnen.html",
  "./leiter.html",
  "./baumeister.html",
  "./echo.html",
  "./kanu.html",
  "./weichensteller.html",
  "./raumschiff.html",
  "./garten.html",
  "./vollbild.js?v=2026-12-22-29",
  "./highscore.js?v=2026-12-22-29",
  "./cloud.js?v=2026-12-22-29",
  "./klang.js?v=2026-12-22-29",
  "./mini-games.js?v=2026-12-22-29",
  "./turnier.js?v=2026-12-22-29",
  "./pwa.js?v=2026-12-22-29",
  "./live.js?v=2026-12-22-29",
  "./kids.js?v=2026-12-22-29",
  "./vorlesen.js?v=2026-12-22-29",
  "./zwei.js?v=2026-12-22-29",
  "./viererreihe-ki.js?v=2026-12-22-29",
  "./viererreihe.js?v=2026-12-22-29",
  "./tictactoe.js?v=2026-12-22-29",
  "./schiffe.js?v=2026-12-22-29",
  "./kaesekaestchen.js?v=2026-12-22-29",
  "./muehle.js?v=2026-12-22-29",
  "./schach.js?v=2026-12-22-29",
  "./paare.js?v=2026-12-22-29",
  "./farbcode.js?v=2026-12-22-29",
  "./blitzpaar.js?v=2026-12-22-29",
  "./schatzkarte.js?v=2026-12-22-29",
  "./malen.js?v=2026-12-22-29",
  "./wackelturm.js?v=2026-12-22-29",
  "./zwillinge.js?v=2026-12-22-29",
  "./bohnen.js?v=2026-12-22-29",
  "./wolf.js?v=2026-12-22-29",
  "./ratetier.js?v=2026-12-22-29",
  "./brueckenschlag.js?v=2026-12-22-29",
  "./kippen.js?v=2026-12-22-29",
  "./rechnen.js?v=2026-12-22-29",
  "./leiter.js?v=2026-12-22-29",
  "./baumeister.js?v=2026-12-22-29",
  "./echo.js?v=2026-12-22-29",
  "./echtzeit.js?v=2026-12-22-29",
  "./kanu.js?v=2026-12-22-29",
  "./weichensteller.js?v=2026-12-22-29",
  "./raumschiff.js?v=2026-12-22-29",
  "./garten.js?v=2026-12-22-29",
  "./zufall.js?v=2026-12-22-29",
  "./train-art.js?v=2026-12-22-29",
  "./train-scenes.js?v=2026-12-22-29",
  "./game-cloud.js?v=2026-12-22-29",
  "./live-spiel.js?v=2026-12-22-29",
  "./game-shell.js?v=2026-12-22-29",
  "./geist.js?v=2026-12-22-29",
  "./kacheln.js?v=2026-12-22-29",
  "./fischteich.js?v=2026-12-22-29",
  "./blaetter.js?v=2026-12-22-29",
  "./turmbau.js?v=2026-12-22-29",
  "./bruecke.js?v=2026-12-22-29",
  "./drehscheibe.js?v=2026-12-22-29",
  "./liane.js?v=2026-12-22-29",
  "./tunnelflug.js?v=2026-12-22-29",
  "./drift.js?v=2026-12-22-29",
  "./planeten.js?v=2026-12-22-29",
  "./mondlandung.js?v=2026-12-22-29",
  "./schwerkraft.js?v=2026-12-22-29",
  "./huegel.js?v=2026-12-22-29",
  "./ballon.js?v=2026-12-22-29",
  "./slalom.js?v=2026-12-22-29",
  "./frosch.js?v=2026-12-22-29",
  "./kranhafen.js?v=2026-12-22-29",
  "./seiltaenzer.js?v=2026-12-22-29",
  "./draht.js?v=2026-12-22-29",
  "./spuren.js?v=2026-12-22-29",
  "./ball.js?v=2026-12-22-29",
  "./jongleur.js?v=2026-12-22-29",
  "./turmspringen.js?v=2026-12-22-29",
  "./fallschirm.js?v=2026-12-22-29",
  "./holzfaeller.js?v=2026-12-22-29",
  "./fledermaus.js?v=2026-12-22-29",
  "./ninja.js?v=2026-12-22-29",
  "./freitaucher.js?v=2026-12-22-29",
  "./schwarm.js?v=2026-12-22-29",
  "./welle.js?v=2026-12-22-29",
  "./steinhuepfer.js?v=2026-12-22-29",
  "./eiskanal.js?v=2026-12-22-29",
  "./felsflug.js?v=2026-12-22-29",
  "./zahlengleis.js?v=2026-12-22-29",
  "./heizer.js?v=2026-12-22-29",
  "./hammerwurf.js?v=2026-12-22-29",
  "./entenfamilie.js?v=2026-12-22-29",
  "./grubenlore.js?v=2026-12-22-29",
  "./rotoren.js?v=2026-12-22-29",
  "./augenmass.js?v=2026-12-22-29",
  "./feuerseil.js?v=2026-12-22-29",
  "./flaggen.js?v=2026-12-22-29",
  "./zeitgefuehl.js?v=2026-12-22-29",
  "./kletterwand.js?v=2026-12-22-29",
  "./freihand.js?v=2026-12-22-29",
  "./kopfkino.js?v=2026-12-22-29",
  "./eisstock.js?v=2026-12-22-29",
  "./gratwanderung.js?v=2026-12-22-29",
  "./kaminfeger.js?v=2026-12-22-29",
  "./dachlaeufer.js?v=2026-12-22-29",
  "./stampfwerk.js?v=2026-12-22-29",
  "./bienenflug.js?v=2026-12-22-29",
  "./marsrover.js?v=2026-12-22-29",
  "./spiegelsee.js?v=2026-12-22-29",
  "./seifenblase.js?v=2026-12-22-29",
  "./wasserlaeufer.js?v=2026-12-22-29",
  "./polwechsel.js?v=2026-12-22-29",
  "./liftboy.js?v=2026-12-22-29",
  "./glockenturm.js?v=2026-12-22-29",
  "./kugelfisch.js?v=2026-12-22-29",
  "./schneeball.js?v=2026-12-22-29",
  "./heckenlaeufer.js?v=2026-12-22-29",
  "./flipperturm.js?v=2026-12-22-29",
  "./stellwerk.js?v=2026-12-22-29",
  "./drehwelt.js?v=2026-12-22-29",
  "./haengebruecke.js?v=2026-12-22-29",
  "./zeitdreher.js?v=2026-12-22-29",
  "./duenneseis.js?v=2026-12-22-29",
  "./huetehund.js?v=2026-12-22-29",
  "./kreidebahn.js?v=2026-12-22-29",
  "./feuerwerker.js?v=2026-12-22-29",
  "./blitzfaenger.js?v=2026-12-22-29",
  "./lawinenpieps.js?v=2026-12-22-29",
  "./dominobahn.js?v=2026-12-22-29",
  "./schneemann.js?v=2026-12-22-29",
  "./sturmauge.js?v=2026-12-22-29",
  "./hackbrett.js?v=2026-12-22-29",
  "./abseilen.js?v=2026-12-22-29",
  "./flohzirkus.js?v=2026-12-22-29",
  "./toeffli.js?v=2026-12-22-29",
  "./leuchtturm.js?v=2026-12-22-29",
  "./doppelgaenger.js?v=2026-12-22-29",
  "./spiegelkabinett.js?v=2026-12-22-29",
  "./pickel.js?v=2026-12-22-29",
  "./gluehwurm.js?v=2026-12-22-29",
  "./tresor.js?v=2026-12-22-29",
  "./fluglotse.js?v=2026-12-22-29",
  "./eisbohrer.js?v=2026-12-22-29",
  "./zuendschnur.js?v=2026-12-22-29",
  "./eispalast.js?v=2026-12-22-29",
  "./schattentheater.js?v=2026-12-22-29",
  "./laternenanzuender.js?v=2026-12-22-29",
  "./klavierzuegler.js?v=2026-12-22-29",
  "./trychler.js?v=2026-12-22-29",
  "./apfelschuss.js?v=2026-12-22-29",
  "./musketier.js?v=2026-12-22-29",
  "./motte.js?v=2026-12-22-29",
  "./kaleidoskop.js?v=2026-12-22-29",
  "./zapping.js?v=2026-12-22-29",
  "./roesselsprung.js?v=2026-12-22-29",
  "./jahreszeiten.js?v=2026-12-22-29",
  "./fuchs.js?v=2026-12-22-29",
  "./drachenkampf.js?v=2026-12-22-29",
  "./toepferscheibe.js?v=2026-12-22-29",
  "./boxbude.js?v=2026-12-22-29",
  "./champagner.js?v=2026-12-22-29",
  "./abbruchbirne.js?v=2026-12-22-29",
  "./fahnenschwinger.js?v=2026-12-22-29",
  "./hosenlupf.js?v=2026-12-22-29",
  "./primadonna.js?v=2026-12-22-29",
  "./geisselchloepfer.js?v=2026-12-22-29",
  "./burgbelagerung.js?v=2026-12-22-29",
  "./styles.css?v=2026-12-22-29",
  "./app.webmanifest?v=2026-12-22-29",
  "./icons/icon-32.png",
  "./icons/icon-180.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-192.png",
  "./icons/icon-maskable-512.png"
];

// Je Spielseite, was nur sie braucht: die Seite selbst und ihr Skript. Alles
// andere in CORE_ASSETS ist der Rahmen, den alle Seiten teilen.
const SPIEL_DATEIEN = {
  "kacheln": [
    "./kacheln.html",
    "./kacheln.js?v=2026-12-22-29"
  ],
  "fischteich": [
    "./fischteich.html",
    "./fischteich.js?v=2026-12-22-29"
  ],
  "blaetter": [
    "./blaetter.html",
    "./blaetter.js?v=2026-12-22-29"
  ],
  "turmbau": [
    "./turmbau.html",
    "./turmbau.js?v=2026-12-22-29"
  ],
  "bruecke": [
    "./bruecke.html",
    "./bruecke.js?v=2026-12-22-29"
  ],
  "drehscheibe": [
    "./drehscheibe.html",
    "./drehscheibe.js?v=2026-12-22-29"
  ],
  "liane": [
    "./liane.html",
    "./liane.js?v=2026-12-22-29"
  ],
  "tunnelflug": [
    "./tunnelflug.html",
    "./tunnelflug.js?v=2026-12-22-29"
  ],
  "drift": [
    "./drift.html",
    "./drift.js?v=2026-12-22-29"
  ],
  "planeten": [
    "./planeten.html",
    "./planeten.js?v=2026-12-22-29"
  ],
  "mondlandung": [
    "./mondlandung.html",
    "./mondlandung.js?v=2026-12-22-29"
  ],
  "schwerkraft": [
    "./schwerkraft.html",
    "./schwerkraft.js?v=2026-12-22-29"
  ],
  "huegel": [
    "./huegel.html",
    "./huegel.js?v=2026-12-22-29"
  ],
  "ballon": [
    "./ballon.html",
    "./ballon.js?v=2026-12-22-29"
  ],
  "slalom": [
    "./slalom.html",
    "./slalom.js?v=2026-12-22-29"
  ],
  "frosch": [
    "./frosch.html",
    "./frosch.js?v=2026-12-22-29"
  ],
  "kranhafen": [
    "./kranhafen.html",
    "./kranhafen.js?v=2026-12-22-29"
  ],
  "seiltaenzer": [
    "./seiltaenzer.html",
    "./seiltaenzer.js?v=2026-12-22-29"
  ],
  "draht": [
    "./draht.html",
    "./draht.js?v=2026-12-22-29"
  ],
  "spuren": [
    "./spuren.html",
    "./spuren.js?v=2026-12-22-29"
  ],
  "ball": [
    "./ball.html",
    "./ball.js?v=2026-12-22-29"
  ],
  "jongleur": [
    "./jongleur.html",
    "./jongleur.js?v=2026-12-22-29"
  ],
  "turmspringen": [
    "./turmspringen.html",
    "./turmspringen.js?v=2026-12-22-29"
  ],
  "fallschirm": [
    "./fallschirm.html",
    "./fallschirm.js?v=2026-12-22-29"
  ],
  "holzfaeller": [
    "./holzfaeller.html",
    "./holzfaeller.js?v=2026-12-22-29"
  ],
  "fledermaus": [
    "./fledermaus.html",
    "./fledermaus.js?v=2026-12-22-29"
  ],
  "ninja": [
    "./ninja.html",
    "./ninja.js?v=2026-12-22-29"
  ],
  "freitaucher": [
    "./freitaucher.html",
    "./freitaucher.js?v=2026-12-22-29"
  ],
  "schwarm": [
    "./schwarm.html",
    "./schwarm.js?v=2026-12-22-29"
  ],
  "welle": [
    "./welle.html",
    "./welle.js?v=2026-12-22-29"
  ],
  "steinhuepfer": [
    "./steinhuepfer.html",
    "./steinhuepfer.js?v=2026-12-22-29"
  ],
  "eiskanal": [
    "./eiskanal.html",
    "./eiskanal.js?v=2026-12-22-29"
  ],
  "felsflug": [
    "./felsflug.html",
    "./felsflug.js?v=2026-12-22-29"
  ],
  "zahlengleis": [
    "./zahlengleis.html",
    "./zahlengleis.js?v=2026-12-22-29"
  ],
  "heizer": [
    "./heizer.html",
    "./heizer.js?v=2026-12-22-29"
  ],
  "hammerwurf": [
    "./hammerwurf.html",
    "./hammerwurf.js?v=2026-12-22-29"
  ],
  "entenfamilie": [
    "./entenfamilie.html",
    "./entenfamilie.js?v=2026-12-22-29"
  ],
  "grubenlore": [
    "./grubenlore.html",
    "./grubenlore.js?v=2026-12-22-29"
  ],
  "rotoren": [
    "./rotoren.html",
    "./rotoren.js?v=2026-12-22-29"
  ],
  "augenmass": [
    "./augenmass.html",
    "./augenmass.js?v=2026-12-22-29"
  ],
  "feuerseil": [
    "./feuerseil.html",
    "./feuerseil.js?v=2026-12-22-29"
  ],
  "flaggen": [
    "./flaggen.html",
    "./flaggen.js?v=2026-12-22-29"
  ],
  "zeitgefuehl": [
    "./zeitgefuehl.html",
    "./zeitgefuehl.js?v=2026-12-22-29"
  ],
  "kletterwand": [
    "./kletterwand.html",
    "./kletterwand.js?v=2026-12-22-29"
  ],
  "freihand": [
    "./freihand.html",
    "./freihand.js?v=2026-12-22-29"
  ],
  "kopfkino": [
    "./kopfkino.html",
    "./kopfkino.js?v=2026-12-22-29"
  ],
  "eisstock": [
    "./eisstock.html",
    "./eisstock.js?v=2026-12-22-29"
  ],
  "gratwanderung": [
    "./gratwanderung.html",
    "./gratwanderung.js?v=2026-12-22-29"
  ],
  "kaminfeger": [
    "./kaminfeger.html",
    "./kaminfeger.js?v=2026-12-22-29"
  ],
  "dachlaeufer": [
    "./dachlaeufer.html",
    "./dachlaeufer.js?v=2026-12-22-29"
  ],
  "stampfwerk": [
    "./stampfwerk.html",
    "./stampfwerk.js?v=2026-12-22-29"
  ],
  "bienenflug": [
    "./bienenflug.html",
    "./bienenflug.js?v=2026-12-22-29"
  ],
  "marsrover": [
    "./marsrover.html",
    "./marsrover.js?v=2026-12-22-29"
  ],
  "spiegelsee": [
    "./spiegelsee.html",
    "./spiegelsee.js?v=2026-12-22-29"
  ],
  "seifenblase": [
    "./seifenblase.html",
    "./seifenblase.js?v=2026-12-22-29"
  ],
  "wasserlaeufer": [
    "./wasserlaeufer.html",
    "./wasserlaeufer.js?v=2026-12-22-29"
  ],
  "polwechsel": [
    "./polwechsel.html",
    "./polwechsel.js?v=2026-12-22-29"
  ],
  "liftboy": [
    "./liftboy.html",
    "./liftboy.js?v=2026-12-22-29"
  ],
  "glockenturm": [
    "./glockenturm.html",
    "./glockenturm.js?v=2026-12-22-29"
  ],
  "kugelfisch": [
    "./kugelfisch.html",
    "./kugelfisch.js?v=2026-12-22-29"
  ],
  "schneeball": [
    "./schneeball.html",
    "./schneeball.js?v=2026-12-22-29"
  ],
  "heckenlaeufer": [
    "./heckenlaeufer.html",
    "./heckenlaeufer.js?v=2026-12-22-29"
  ],
  "flipperturm": [
    "./flipperturm.html",
    "./flipperturm.js?v=2026-12-22-29"
  ],
  "stellwerk": [
    "./stellwerk.html",
    "./stellwerk.js?v=2026-12-22-29"
  ],
  "drehwelt": [
    "./drehwelt.html",
    "./drehwelt.js?v=2026-12-22-29"
  ],
  "haengebruecke": [
    "./haengebruecke.html",
    "./haengebruecke.js?v=2026-12-22-29"
  ],
  "zeitdreher": [
    "./zeitdreher.html",
    "./zeitdreher.js?v=2026-12-22-29"
  ],
  "duenneseis": [
    "./duenneseis.html",
    "./duenneseis.js?v=2026-12-22-29"
  ],
  "huetehund": [
    "./huetehund.html",
    "./huetehund.js?v=2026-12-22-29"
  ],
  "kreidebahn": [
    "./kreidebahn.html",
    "./kreidebahn.js?v=2026-12-22-29"
  ],
  "feuerwerker": [
    "./feuerwerker.html",
    "./feuerwerker.js?v=2026-12-22-29"
  ],
  "blitzfaenger": [
    "./blitzfaenger.html",
    "./blitzfaenger.js?v=2026-12-22-29"
  ],
  "lawinenpieps": [
    "./lawinenpieps.html",
    "./lawinenpieps.js?v=2026-12-22-29"
  ],
  "dominobahn": [
    "./dominobahn.html",
    "./dominobahn.js?v=2026-12-22-29"
  ],
  "schneemann": [
    "./schneemann.html",
    "./schneemann.js?v=2026-12-22-29"
  ],
  "sturmauge": [
    "./sturmauge.html",
    "./sturmauge.js?v=2026-12-22-29"
  ],
  "hackbrett": [
    "./hackbrett.html",
    "./hackbrett.js?v=2026-12-22-29"
  ],
  "abseilen": [
    "./abseilen.html",
    "./abseilen.js?v=2026-12-22-29"
  ],
  "flohzirkus": [
    "./flohzirkus.html",
    "./flohzirkus.js?v=2026-12-22-29"
  ],
  "toeffli": [
    "./toeffli.html",
    "./toeffli.js?v=2026-12-22-29"
  ],
  "leuchtturm": [
    "./leuchtturm.html",
    "./leuchtturm.js?v=2026-12-22-29"
  ],
  "doppelgaenger": [
    "./doppelgaenger.html",
    "./doppelgaenger.js?v=2026-12-22-29"
  ],
  "spiegelkabinett": [
    "./spiegelkabinett.html",
    "./spiegelkabinett.js?v=2026-12-22-29"
  ],
  "pickel": [
    "./pickel.html",
    "./pickel.js?v=2026-12-22-29"
  ],
  "gluehwurm": [
    "./gluehwurm.html",
    "./gluehwurm.js?v=2026-12-22-29"
  ],
  "tresor": [
    "./tresor.html",
    "./tresor.js?v=2026-12-22-29"
  ],
  "fluglotse": [
    "./fluglotse.html",
    "./fluglotse.js?v=2026-12-22-29"
  ],
  "eisbohrer": [
    "./eisbohrer.html",
    "./eisbohrer.js?v=2026-12-22-29"
  ],
  "zuendschnur": [
    "./zuendschnur.html",
    "./zuendschnur.js?v=2026-12-22-29"
  ],
  "eispalast": [
    "./eispalast.html",
    "./eispalast.js?v=2026-12-22-29"
  ],
  "schattentheater": [
    "./schattentheater.html",
    "./schattentheater.js?v=2026-12-22-29"
  ],
  "laternenanzuender": [
    "./laternenanzuender.html",
    "./laternenanzuender.js?v=2026-12-22-29"
  ],
  "klavierzuegler": [
    "./klavierzuegler.html",
    "./klavierzuegler.js?v=2026-12-22-29"
  ],
  "trychler": [
    "./trychler.html",
    "./trychler.js?v=2026-12-22-29"
  ],
  "apfelschuss": [
    "./apfelschuss.html",
    "./apfelschuss.js?v=2026-12-22-29"
  ],
  "musketier": [
    "./musketier.html",
    "./musketier.js?v=2026-12-22-29"
  ],
  "motte": [
    "./motte.html",
    "./motte.js?v=2026-12-22-29"
  ],
  "kaleidoskop": [
    "./kaleidoskop.html",
    "./kaleidoskop.js?v=2026-12-22-29"
  ],
  "zapping": [
    "./zapping.html",
    "./zapping.js?v=2026-12-22-29"
  ],
  "roesselsprung": [
    "./roesselsprung.html",
    "./roesselsprung.js?v=2026-12-22-29"
  ],
  "jahreszeiten": [
    "./jahreszeiten.html",
    "./jahreszeiten.js?v=2026-12-22-29"
  ],
  "fuchs": [
    "./fuchs.html",
    "./fuchs.js?v=2026-12-22-29"
  ],
  "drachenkampf": [
    "./drachenkampf.html",
    "./drachenkampf.js?v=2026-12-22-29"
  ],
  "toepferscheibe": [
    "./toepferscheibe.html",
    "./toepferscheibe.js?v=2026-12-22-29"
  ],
  "boxbude": [
    "./boxbude.html",
    "./boxbude.js?v=2026-12-22-29"
  ],
  "champagner": [
    "./champagner.html",
    "./champagner.js?v=2026-12-22-29"
  ],
  "abbruchbirne": [
    "./abbruchbirne.html",
    "./abbruchbirne.js?v=2026-12-22-29"
  ],
  "fahnenschwinger": [
    "./fahnenschwinger.html",
    "./fahnenschwinger.js?v=2026-12-22-29"
  ],
  "hosenlupf": [
    "./hosenlupf.html",
    "./hosenlupf.js?v=2026-12-22-29"
  ],
  "primadonna": [
    "./primadonna.html",
    "./primadonna.js?v=2026-12-22-29"
  ],
  "geisselchloepfer": [
    "./geisselchloepfer.html",
    "./geisselchloepfer.js?v=2026-12-22-29"
  ],
  "burgbelagerung": [
    "./burgbelagerung.html",
    "./burgbelagerung.js?v=2026-12-22-29"
  ]
};

// So viele Dateien auf einmal. Bis Oktober 2026 holte der Service Worker
// alle gleichzeitig – gut hundert Anfragen, rund 5 MB. Kamen sechs Geräte
// zugleich in ein schwaches WLAN, stand dort alles andere still.
const GLEICHZEITIG = 4;

async function addOpaque(cache, url) {
  const response = await fetch(url, { mode: "no-cors" });
  await cache.put(url, response);
}

// Die Reihenfolge: zuerst der Rahmen (Startseite, Turnierseite, die
// gemeinsamen Skripte, Firebase), dann die genannten Spiele (die eines
// Turniers), dann der Rest.
function reihenfolge(zuerst = []) {
  const spielDateien = new Set(Object.values(SPIEL_DATEIEN).flat());
  const vorne = zuerst.flatMap((seite) => SPIEL_DATEIEN[seite] || []);
  return [
    ...CORE_ASSETS.filter((datei) => !spielDateien.has(datei)),
    ...FIREBASE_SDK,
    ...vorne,
    ...CORE_ASSETS.filter((datei) => spielDateien.has(datei) && !vorne.includes(datei)),
  ];
}

// Was eine Seite braucht, um ohne Netz zu laufen: der Rahmen und die
// genannten Spiele.
function noetig(seiten) {
  const spielDateien = new Set(Object.values(SPIEL_DATEIEN).flat());
  return [
    ...CORE_ASSETS.filter((datei) => !spielDateien.has(datei)),
    ...FIREBASE_SDK,
    ...seiten.flatMap((seite) => SPIEL_DATEIEN[seite] || []),
  ];
}

// Jede Datei einzeln: Ein Aussetzer am Mobilnetz darf nicht die ganze
// Installation umwerfen – sonst entstünde gar kein Cache. Was fehlt, holt
// die nächste Seite nach (VORBEREITEN).
async function fuelle(cache, liste) {
  const offen = [...liste];
  const arbeiter = Array.from({ length: GLEICHZEITIG }, async () => {
    while (offen.length) {
      const datei = offen.shift();
      try {
        if (await cache.match(datei)) continue;
        if (FIREBASE_SDK.includes(datei)) await addOpaque(cache, datei);
        else await cache.add(datei);
      } catch { /* später noch einmal */ }
    }
  });
  await Promise.all(arbeiter);
}

async function precache() {
  const cache = await caches.open(CACHE_NAME);
  await fuelle(cache, reihenfolge());
}

// Wie viel von dem, was die Seiten brauchen, schon da ist.
async function stand(seiten) {
  const cache = await caches.open(CACHE_NAME);
  const liste = noetig(seiten);
  let da = 0;
  for (const datei of liste) if (await cache.match(datei)) da += 1;
  return { da, gesamt: liste.length };
}

// Die Turnierseite fragt (turnier.js, offlineBereit): «Ist alles da, was es
// für diese Spiele braucht?» – und lässt holen, was fehlt.
let fuellt = null;
async function vorbereiten(seiten) {
  const cache = await caches.open(CACHE_NAME);
  if (!fuellt) fuellt = fuelle(cache, reihenfolge(seiten)).finally(() => { fuellt = null; });
  await fuellt;
  return stand(seiten);
}

self.addEventListener("install", (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
        .map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

function fetchWithTimeout(request) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("Netz zu langsam")), NETWORK_TIMEOUT_MS);
    fetch(request).then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

async function fetchAndStore(cache, request) {
  const response = await fetchWithTimeout(request);
  if (response && (response.ok || response.type === "opaque")) {
    cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}

async function cacheFirst(event) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(event.request);
  if (cached) return cached;
  return fetchAndStore(cache, event.request);
}

async function staleWhileRevalidate(event) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(event.request);
  if (!cached) return fetchAndStore(cache, event.request);
  event.waitUntil(fetchAndStore(cache, event.request).catch(() => {}));
  return cached;
}

// Die Adresse, die man weitergibt, ist /turmbau – im Zwischenspeicher liegt
// die Datei aber unter ihrem eigenen Namen, turmbau.html. Netlify löst das
// beim Ausliefern auf; der Zwischenspeicher vergleicht stur Adressen und
// findet nichts.
//
// Ohne diese Umrechnung liefe offline jeder Weg in ein Spiel auf die
// Startseite zurück – gerade dann, wenn die installierte App am nötigsten
// ist: im Zug, im Flugzeug, im Keller.
function mitEndung(adresse) {
  const wo = new URL(adresse);
  if (wo.pathname.endsWith("/")) return null;
  if (/\.[A-Za-z0-9]+$/.test(wo.pathname)) return null;
  wo.pathname += ".html";
  return wo.href;
}

async function ausDemSpeicher(cache, request) {
  const direkt = await cache.match(request, { ignoreSearch: true });
  if (direkt) return direkt;
  const andersHerum = mitEndung(request.url);
  return andersHerum ? cache.match(andersHerum, { ignoreSearch: true }) : undefined;
}

async function documentFirstFromCache(event) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await ausDemSpeicher(cache, event.request);
  if (cached) {
    event.waitUntil(fetchAndStore(cache, event.request).catch(() => {}));
    return cached;
  }
  try {
    return await fetchAndStore(cache, event.request);
  } catch (error) {
    const fallback = await cache.match(FALLBACK_DOCUMENT);
    if (fallback) return fallback;
    throw error;
  }
}

// Der Adminbereich gehört nicht zur App (seiten-bauen.mjs, adminSeite): Seine
// Seite und sein Skript gehen am Zwischenspeicher vorbei, direkt zum Server.
// Bis Dezember 2026 nahm der Service Worker sie wie jede andere Seite in die
// Hand – und zeigte nach einem Publish beim ersten Besuch noch die alte
// Fassung (das Archiv der Anti-Cheat-Berichte fehlte, bis man neu lud).
// Dasselbe für die Downloads (die App mit dem Widget, downloads/): Nach
// einem Update käme sonst noch die alte Datei.
function nurVomServer(wo) {
  return /^\/admin(?:\.html|\.js)?\/?$/.test(wo.pathname) || wo.pathname.startsWith("/downloads/");
}

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
  const antwort = event.ports && event.ports[0];
  const seiten = Array.isArray(event.data?.seiten) ? event.data.seiten.map(String) : [];
  if (event.data?.type === "STAND" && antwort) {
    event.waitUntil(stand(seiten).then((s) => antwort.postMessage(s), () => antwort.postMessage(null)));
  }
  if (event.data?.type === "VORBEREITEN" && antwort) {
    event.waitUntil(vorbereiten(seiten).then((s) => antwort.postMessage(s), () => antwort.postMessage(null)));
  }
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const requestUrl = new URL(event.request.url);

  if (requestUrl.origin !== self.location.origin) {
    if (FIREBASE_SDK.includes(requestUrl.href)) event.respondWith(cacheFirst(event));
    return;
  }

  if (nurVomServer(requestUrl)) return;

  if (event.request.mode === "navigate" || event.request.destination === "document") {
    event.respondWith(documentFirstFromCache(event));
    return;
  }

  // Die Fassung steht im Namen: Ändert sie sich, ändert sich der Schlüssel.
  if (requestUrl.searchParams.has("v")) {
    event.respondWith(cacheFirst(event));
    return;
  }

  if (event.request.destination === "image" || event.request.destination === "font") {
    event.respondWith(cacheFirst(event));
    return;
  }

  if (["script", "style", "manifest"].includes(event.request.destination)) {
    event.respondWith(staleWhileRevalidate(event));
  }
});
