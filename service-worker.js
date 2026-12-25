const APP_VERSION = "2026-12-25-2";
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
  "./abbruch.html",
  "./fahnenschwinger.html",
  "./hosenlupf.html",
  "./primadonna.html",
  "./geisselchloepfer.html",
  "./burgbelagerung.html",
  "./kugellabyrinth.html",
  "./wanderfalke.html",
  "./wunderkerzen.html",
  "./ohne-bremsen.html",
  "./doener.html",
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
  "./vollbild.js?v=2026-12-25-2",
  "./highscore.js?v=2026-12-25-2",
  "./cloud.js?v=2026-12-25-2",
  "./klang.js?v=2026-12-25-2",
  "./mini-games.js?v=2026-12-25-2",
  "./turnier.js?v=2026-12-25-2",
  "./pwa.js?v=2026-12-25-2",
  "./live.js?v=2026-12-25-2",
  "./kids.js?v=2026-12-25-2",
  "./vorlesen.js?v=2026-12-25-2",
  "./zwei.js?v=2026-12-25-2",
  "./viererreihe-ki.js?v=2026-12-25-2",
  "./viererreihe.js?v=2026-12-25-2",
  "./tictactoe.js?v=2026-12-25-2",
  "./schiffe.js?v=2026-12-25-2",
  "./kaesekaestchen.js?v=2026-12-25-2",
  "./muehle.js?v=2026-12-25-2",
  "./schach.js?v=2026-12-25-2",
  "./paare.js?v=2026-12-25-2",
  "./farbcode.js?v=2026-12-25-2",
  "./blitzpaar.js?v=2026-12-25-2",
  "./schatzkarte.js?v=2026-12-25-2",
  "./malen.js?v=2026-12-25-2",
  "./wackelturm.js?v=2026-12-25-2",
  "./zwillinge.js?v=2026-12-25-2",
  "./bohnen.js?v=2026-12-25-2",
  "./wolf.js?v=2026-12-25-2",
  "./ratetier.js?v=2026-12-25-2",
  "./brueckenschlag.js?v=2026-12-25-2",
  "./kippen.js?v=2026-12-25-2",
  "./rechnen.js?v=2026-12-25-2",
  "./leiter.js?v=2026-12-25-2",
  "./baumeister.js?v=2026-12-25-2",
  "./echo.js?v=2026-12-25-2",
  "./echtzeit.js?v=2026-12-25-2",
  "./kanu.js?v=2026-12-25-2",
  "./weichensteller.js?v=2026-12-25-2",
  "./raumschiff.js?v=2026-12-25-2",
  "./garten.js?v=2026-12-25-2",
  "./zufall.js?v=2026-12-25-2",
  "./train-art.js?v=2026-12-25-2",
  "./train-scenes.js?v=2026-12-25-2",
  "./game-cloud.js?v=2026-12-25-2",
  "./live-spiel.js?v=2026-12-25-2",
  "./game-shell.js?v=2026-12-25-2",
  "./geist.js?v=2026-12-25-2",
  "./kacheln.js?v=2026-12-25-2",
  "./fischteich.js?v=2026-12-25-2",
  "./blaetter.js?v=2026-12-25-2",
  "./turmbau.js?v=2026-12-25-2",
  "./bruecke.js?v=2026-12-25-2",
  "./drehscheibe.js?v=2026-12-25-2",
  "./liane.js?v=2026-12-25-2",
  "./tunnelflug.js?v=2026-12-25-2",
  "./drift.js?v=2026-12-25-2",
  "./planeten.js?v=2026-12-25-2",
  "./mondlandung.js?v=2026-12-25-2",
  "./schwerkraft.js?v=2026-12-25-2",
  "./huegel.js?v=2026-12-25-2",
  "./ballon.js?v=2026-12-25-2",
  "./slalom.js?v=2026-12-25-2",
  "./frosch.js?v=2026-12-25-2",
  "./kranhafen.js?v=2026-12-25-2",
  "./seiltaenzer.js?v=2026-12-25-2",
  "./draht.js?v=2026-12-25-2",
  "./spuren.js?v=2026-12-25-2",
  "./ball.js?v=2026-12-25-2",
  "./jongleur.js?v=2026-12-25-2",
  "./turmspringen.js?v=2026-12-25-2",
  "./fallschirm.js?v=2026-12-25-2",
  "./holzfaeller.js?v=2026-12-25-2",
  "./fledermaus.js?v=2026-12-25-2",
  "./ninja.js?v=2026-12-25-2",
  "./freitaucher.js?v=2026-12-25-2",
  "./schwarm.js?v=2026-12-25-2",
  "./welle.js?v=2026-12-25-2",
  "./steinhuepfer.js?v=2026-12-25-2",
  "./eiskanal.js?v=2026-12-25-2",
  "./felsflug.js?v=2026-12-25-2",
  "./zahlengleis.js?v=2026-12-25-2",
  "./heizer.js?v=2026-12-25-2",
  "./hammerwurf.js?v=2026-12-25-2",
  "./entenfamilie.js?v=2026-12-25-2",
  "./grubenlore.js?v=2026-12-25-2",
  "./rotoren.js?v=2026-12-25-2",
  "./augenmass.js?v=2026-12-25-2",
  "./feuerseil.js?v=2026-12-25-2",
  "./flaggen.js?v=2026-12-25-2",
  "./zeitgefuehl.js?v=2026-12-25-2",
  "./kletterwand.js?v=2026-12-25-2",
  "./freihand.js?v=2026-12-25-2",
  "./kopfkino.js?v=2026-12-25-2",
  "./eisstock.js?v=2026-12-25-2",
  "./gratwanderung.js?v=2026-12-25-2",
  "./kaminfeger.js?v=2026-12-25-2",
  "./dachlaeufer.js?v=2026-12-25-2",
  "./stampfwerk.js?v=2026-12-25-2",
  "./bienenflug.js?v=2026-12-25-2",
  "./marsrover.js?v=2026-12-25-2",
  "./spiegelsee.js?v=2026-12-25-2",
  "./seifenblase.js?v=2026-12-25-2",
  "./wasserlaeufer.js?v=2026-12-25-2",
  "./polwechsel.js?v=2026-12-25-2",
  "./liftboy.js?v=2026-12-25-2",
  "./glockenturm.js?v=2026-12-25-2",
  "./kugelfisch.js?v=2026-12-25-2",
  "./schneeball.js?v=2026-12-25-2",
  "./heckenlaeufer.js?v=2026-12-25-2",
  "./flipperturm.js?v=2026-12-25-2",
  "./stellwerk.js?v=2026-12-25-2",
  "./drehwelt.js?v=2026-12-25-2",
  "./haengebruecke.js?v=2026-12-25-2",
  "./zeitdreher.js?v=2026-12-25-2",
  "./duenneseis.js?v=2026-12-25-2",
  "./huetehund.js?v=2026-12-25-2",
  "./kreidebahn.js?v=2026-12-25-2",
  "./feuerwerker.js?v=2026-12-25-2",
  "./blitzfaenger.js?v=2026-12-25-2",
  "./lawinenpieps.js?v=2026-12-25-2",
  "./dominobahn.js?v=2026-12-25-2",
  "./schneemann.js?v=2026-12-25-2",
  "./sturmauge.js?v=2026-12-25-2",
  "./hackbrett.js?v=2026-12-25-2",
  "./abseilen.js?v=2026-12-25-2",
  "./flohzirkus.js?v=2026-12-25-2",
  "./toeffli.js?v=2026-12-25-2",
  "./leuchtturm.js?v=2026-12-25-2",
  "./doppelgaenger.js?v=2026-12-25-2",
  "./spiegelkabinett.js?v=2026-12-25-2",
  "./pickel.js?v=2026-12-25-2",
  "./gluehwurm.js?v=2026-12-25-2",
  "./tresor.js?v=2026-12-25-2",
  "./fluglotse.js?v=2026-12-25-2",
  "./eisbohrer.js?v=2026-12-25-2",
  "./zuendschnur.js?v=2026-12-25-2",
  "./eispalast.js?v=2026-12-25-2",
  "./schattentheater.js?v=2026-12-25-2",
  "./laternenanzuender.js?v=2026-12-25-2",
  "./klavierzuegler.js?v=2026-12-25-2",
  "./trychler.js?v=2026-12-25-2",
  "./apfelschuss.js?v=2026-12-25-2",
  "./musketier.js?v=2026-12-25-2",
  "./motte.js?v=2026-12-25-2",
  "./kaleidoskop.js?v=2026-12-25-2",
  "./zapping.js?v=2026-12-25-2",
  "./roesselsprung.js?v=2026-12-25-2",
  "./jahreszeiten.js?v=2026-12-25-2",
  "./fuchs.js?v=2026-12-25-2",
  "./drachenkampf.js?v=2026-12-25-2",
  "./toepferscheibe.js?v=2026-12-25-2",
  "./boxbude.js?v=2026-12-25-2",
  "./champagner.js?v=2026-12-25-2",
  "./abbruch.js?v=2026-12-25-2",
  "./fahnenschwinger.js?v=2026-12-25-2",
  "./hosenlupf.js?v=2026-12-25-2",
  "./primadonna.js?v=2026-12-25-2",
  "./geisselchloepfer.js?v=2026-12-25-2",
  "./burgbelagerung.js?v=2026-12-25-2",
  "./kugellabyrinth.js?v=2026-12-25-2",
  "./wanderfalke.js?v=2026-12-25-2",
  "./wunderkerzen.js?v=2026-12-25-2",
  "./ohne-bremsen.js?v=2026-12-25-2",
  "./doener.js?v=2026-12-25-2",
  "./styles.css?v=2026-12-25-2",
  "./app.webmanifest?v=2026-12-25-2",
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
    "./kacheln.js?v=2026-12-25-2"
  ],
  "fischteich": [
    "./fischteich.html",
    "./fischteich.js?v=2026-12-25-2"
  ],
  "blaetter": [
    "./blaetter.html",
    "./blaetter.js?v=2026-12-25-2"
  ],
  "turmbau": [
    "./turmbau.html",
    "./turmbau.js?v=2026-12-25-2"
  ],
  "bruecke": [
    "./bruecke.html",
    "./bruecke.js?v=2026-12-25-2"
  ],
  "drehscheibe": [
    "./drehscheibe.html",
    "./drehscheibe.js?v=2026-12-25-2"
  ],
  "liane": [
    "./liane.html",
    "./liane.js?v=2026-12-25-2"
  ],
  "tunnelflug": [
    "./tunnelflug.html",
    "./tunnelflug.js?v=2026-12-25-2"
  ],
  "drift": [
    "./drift.html",
    "./drift.js?v=2026-12-25-2"
  ],
  "planeten": [
    "./planeten.html",
    "./planeten.js?v=2026-12-25-2"
  ],
  "mondlandung": [
    "./mondlandung.html",
    "./mondlandung.js?v=2026-12-25-2"
  ],
  "schwerkraft": [
    "./schwerkraft.html",
    "./schwerkraft.js?v=2026-12-25-2"
  ],
  "huegel": [
    "./huegel.html",
    "./huegel.js?v=2026-12-25-2"
  ],
  "ballon": [
    "./ballon.html",
    "./ballon.js?v=2026-12-25-2"
  ],
  "slalom": [
    "./slalom.html",
    "./slalom.js?v=2026-12-25-2"
  ],
  "frosch": [
    "./frosch.html",
    "./frosch.js?v=2026-12-25-2"
  ],
  "kranhafen": [
    "./kranhafen.html",
    "./kranhafen.js?v=2026-12-25-2"
  ],
  "seiltaenzer": [
    "./seiltaenzer.html",
    "./seiltaenzer.js?v=2026-12-25-2"
  ],
  "draht": [
    "./draht.html",
    "./draht.js?v=2026-12-25-2"
  ],
  "spuren": [
    "./spuren.html",
    "./spuren.js?v=2026-12-25-2"
  ],
  "ball": [
    "./ball.html",
    "./ball.js?v=2026-12-25-2"
  ],
  "jongleur": [
    "./jongleur.html",
    "./jongleur.js?v=2026-12-25-2"
  ],
  "turmspringen": [
    "./turmspringen.html",
    "./turmspringen.js?v=2026-12-25-2"
  ],
  "fallschirm": [
    "./fallschirm.html",
    "./fallschirm.js?v=2026-12-25-2"
  ],
  "holzfaeller": [
    "./holzfaeller.html",
    "./holzfaeller.js?v=2026-12-25-2"
  ],
  "fledermaus": [
    "./fledermaus.html",
    "./fledermaus.js?v=2026-12-25-2"
  ],
  "ninja": [
    "./ninja.html",
    "./ninja.js?v=2026-12-25-2"
  ],
  "freitaucher": [
    "./freitaucher.html",
    "./freitaucher.js?v=2026-12-25-2"
  ],
  "schwarm": [
    "./schwarm.html",
    "./schwarm.js?v=2026-12-25-2"
  ],
  "welle": [
    "./welle.html",
    "./welle.js?v=2026-12-25-2"
  ],
  "steinhuepfer": [
    "./steinhuepfer.html",
    "./steinhuepfer.js?v=2026-12-25-2"
  ],
  "eiskanal": [
    "./eiskanal.html",
    "./eiskanal.js?v=2026-12-25-2"
  ],
  "felsflug": [
    "./felsflug.html",
    "./felsflug.js?v=2026-12-25-2"
  ],
  "zahlengleis": [
    "./zahlengleis.html",
    "./zahlengleis.js?v=2026-12-25-2"
  ],
  "heizer": [
    "./heizer.html",
    "./heizer.js?v=2026-12-25-2"
  ],
  "hammerwurf": [
    "./hammerwurf.html",
    "./hammerwurf.js?v=2026-12-25-2"
  ],
  "entenfamilie": [
    "./entenfamilie.html",
    "./entenfamilie.js?v=2026-12-25-2"
  ],
  "grubenlore": [
    "./grubenlore.html",
    "./grubenlore.js?v=2026-12-25-2"
  ],
  "rotoren": [
    "./rotoren.html",
    "./rotoren.js?v=2026-12-25-2"
  ],
  "augenmass": [
    "./augenmass.html",
    "./augenmass.js?v=2026-12-25-2"
  ],
  "feuerseil": [
    "./feuerseil.html",
    "./feuerseil.js?v=2026-12-25-2"
  ],
  "flaggen": [
    "./flaggen.html",
    "./flaggen.js?v=2026-12-25-2"
  ],
  "zeitgefuehl": [
    "./zeitgefuehl.html",
    "./zeitgefuehl.js?v=2026-12-25-2"
  ],
  "kletterwand": [
    "./kletterwand.html",
    "./kletterwand.js?v=2026-12-25-2"
  ],
  "freihand": [
    "./freihand.html",
    "./freihand.js?v=2026-12-25-2"
  ],
  "kopfkino": [
    "./kopfkino.html",
    "./kopfkino.js?v=2026-12-25-2"
  ],
  "eisstock": [
    "./eisstock.html",
    "./eisstock.js?v=2026-12-25-2"
  ],
  "gratwanderung": [
    "./gratwanderung.html",
    "./gratwanderung.js?v=2026-12-25-2"
  ],
  "kaminfeger": [
    "./kaminfeger.html",
    "./kaminfeger.js?v=2026-12-25-2"
  ],
  "dachlaeufer": [
    "./dachlaeufer.html",
    "./dachlaeufer.js?v=2026-12-25-2"
  ],
  "stampfwerk": [
    "./stampfwerk.html",
    "./stampfwerk.js?v=2026-12-25-2"
  ],
  "bienenflug": [
    "./bienenflug.html",
    "./bienenflug.js?v=2026-12-25-2"
  ],
  "marsrover": [
    "./marsrover.html",
    "./marsrover.js?v=2026-12-25-2"
  ],
  "spiegelsee": [
    "./spiegelsee.html",
    "./spiegelsee.js?v=2026-12-25-2"
  ],
  "seifenblase": [
    "./seifenblase.html",
    "./seifenblase.js?v=2026-12-25-2"
  ],
  "wasserlaeufer": [
    "./wasserlaeufer.html",
    "./wasserlaeufer.js?v=2026-12-25-2"
  ],
  "polwechsel": [
    "./polwechsel.html",
    "./polwechsel.js?v=2026-12-25-2"
  ],
  "liftboy": [
    "./liftboy.html",
    "./liftboy.js?v=2026-12-25-2"
  ],
  "glockenturm": [
    "./glockenturm.html",
    "./glockenturm.js?v=2026-12-25-2"
  ],
  "kugelfisch": [
    "./kugelfisch.html",
    "./kugelfisch.js?v=2026-12-25-2"
  ],
  "schneeball": [
    "./schneeball.html",
    "./schneeball.js?v=2026-12-25-2"
  ],
  "heckenlaeufer": [
    "./heckenlaeufer.html",
    "./heckenlaeufer.js?v=2026-12-25-2"
  ],
  "flipperturm": [
    "./flipperturm.html",
    "./flipperturm.js?v=2026-12-25-2"
  ],
  "stellwerk": [
    "./stellwerk.html",
    "./stellwerk.js?v=2026-12-25-2"
  ],
  "drehwelt": [
    "./drehwelt.html",
    "./drehwelt.js?v=2026-12-25-2"
  ],
  "haengebruecke": [
    "./haengebruecke.html",
    "./haengebruecke.js?v=2026-12-25-2"
  ],
  "zeitdreher": [
    "./zeitdreher.html",
    "./zeitdreher.js?v=2026-12-25-2"
  ],
  "duenneseis": [
    "./duenneseis.html",
    "./duenneseis.js?v=2026-12-25-2"
  ],
  "huetehund": [
    "./huetehund.html",
    "./huetehund.js?v=2026-12-25-2"
  ],
  "kreidebahn": [
    "./kreidebahn.html",
    "./kreidebahn.js?v=2026-12-25-2"
  ],
  "feuerwerker": [
    "./feuerwerker.html",
    "./feuerwerker.js?v=2026-12-25-2"
  ],
  "blitzfaenger": [
    "./blitzfaenger.html",
    "./blitzfaenger.js?v=2026-12-25-2"
  ],
  "lawinenpieps": [
    "./lawinenpieps.html",
    "./lawinenpieps.js?v=2026-12-25-2"
  ],
  "dominobahn": [
    "./dominobahn.html",
    "./dominobahn.js?v=2026-12-25-2"
  ],
  "schneemann": [
    "./schneemann.html",
    "./schneemann.js?v=2026-12-25-2"
  ],
  "sturmauge": [
    "./sturmauge.html",
    "./sturmauge.js?v=2026-12-25-2"
  ],
  "hackbrett": [
    "./hackbrett.html",
    "./hackbrett.js?v=2026-12-25-2"
  ],
  "abseilen": [
    "./abseilen.html",
    "./abseilen.js?v=2026-12-25-2"
  ],
  "flohzirkus": [
    "./flohzirkus.html",
    "./flohzirkus.js?v=2026-12-25-2"
  ],
  "toeffli": [
    "./toeffli.html",
    "./toeffli.js?v=2026-12-25-2"
  ],
  "leuchtturm": [
    "./leuchtturm.html",
    "./leuchtturm.js?v=2026-12-25-2"
  ],
  "doppelgaenger": [
    "./doppelgaenger.html",
    "./doppelgaenger.js?v=2026-12-25-2"
  ],
  "spiegelkabinett": [
    "./spiegelkabinett.html",
    "./spiegelkabinett.js?v=2026-12-25-2"
  ],
  "pickel": [
    "./pickel.html",
    "./pickel.js?v=2026-12-25-2"
  ],
  "gluehwurm": [
    "./gluehwurm.html",
    "./gluehwurm.js?v=2026-12-25-2"
  ],
  "tresor": [
    "./tresor.html",
    "./tresor.js?v=2026-12-25-2"
  ],
  "fluglotse": [
    "./fluglotse.html",
    "./fluglotse.js?v=2026-12-25-2"
  ],
  "eisbohrer": [
    "./eisbohrer.html",
    "./eisbohrer.js?v=2026-12-25-2"
  ],
  "zuendschnur": [
    "./zuendschnur.html",
    "./zuendschnur.js?v=2026-12-25-2"
  ],
  "eispalast": [
    "./eispalast.html",
    "./eispalast.js?v=2026-12-25-2"
  ],
  "schattentheater": [
    "./schattentheater.html",
    "./schattentheater.js?v=2026-12-25-2"
  ],
  "laternenanzuender": [
    "./laternenanzuender.html",
    "./laternenanzuender.js?v=2026-12-25-2"
  ],
  "klavierzuegler": [
    "./klavierzuegler.html",
    "./klavierzuegler.js?v=2026-12-25-2"
  ],
  "trychler": [
    "./trychler.html",
    "./trychler.js?v=2026-12-25-2"
  ],
  "apfelschuss": [
    "./apfelschuss.html",
    "./apfelschuss.js?v=2026-12-25-2"
  ],
  "musketier": [
    "./musketier.html",
    "./musketier.js?v=2026-12-25-2"
  ],
  "motte": [
    "./motte.html",
    "./motte.js?v=2026-12-25-2"
  ],
  "kaleidoskop": [
    "./kaleidoskop.html",
    "./kaleidoskop.js?v=2026-12-25-2"
  ],
  "zapping": [
    "./zapping.html",
    "./zapping.js?v=2026-12-25-2"
  ],
  "roesselsprung": [
    "./roesselsprung.html",
    "./roesselsprung.js?v=2026-12-25-2"
  ],
  "jahreszeiten": [
    "./jahreszeiten.html",
    "./jahreszeiten.js?v=2026-12-25-2"
  ],
  "fuchs": [
    "./fuchs.html",
    "./fuchs.js?v=2026-12-25-2"
  ],
  "drachenkampf": [
    "./drachenkampf.html",
    "./drachenkampf.js?v=2026-12-25-2"
  ],
  "toepferscheibe": [
    "./toepferscheibe.html",
    "./toepferscheibe.js?v=2026-12-25-2"
  ],
  "boxbude": [
    "./boxbude.html",
    "./boxbude.js?v=2026-12-25-2"
  ],
  "champagner": [
    "./champagner.html",
    "./champagner.js?v=2026-12-25-2"
  ],
  "abbruch": [
    "./abbruch.html",
    "./abbruch.js?v=2026-12-25-2"
  ],
  "fahnenschwinger": [
    "./fahnenschwinger.html",
    "./fahnenschwinger.js?v=2026-12-25-2"
  ],
  "hosenlupf": [
    "./hosenlupf.html",
    "./hosenlupf.js?v=2026-12-25-2"
  ],
  "primadonna": [
    "./primadonna.html",
    "./primadonna.js?v=2026-12-25-2"
  ],
  "geisselchloepfer": [
    "./geisselchloepfer.html",
    "./geisselchloepfer.js?v=2026-12-25-2"
  ],
  "burgbelagerung": [
    "./burgbelagerung.html",
    "./burgbelagerung.js?v=2026-12-25-2"
  ],
  "kugellabyrinth": [
    "./kugellabyrinth.html",
    "./kugellabyrinth.js?v=2026-12-25-2"
  ],
  "wanderfalke": [
    "./wanderfalke.html",
    "./wanderfalke.js?v=2026-12-25-2"
  ],
  "wunderkerzen": [
    "./wunderkerzen.html",
    "./wunderkerzen.js?v=2026-12-25-2"
  ],
  "ohne-bremsen": [
    "./ohne-bremsen.html",
    "./ohne-bremsen.js?v=2026-12-25-2"
  ],
  "doener": [
    "./doener.html",
    "./doener.js?v=2026-12-25-2"
  ]
};

// Je Spielseite der Ordner mit ihren grossen Dateien: Bilder, Modelle und Klänge
// von «Ohne Bremsen», gut 16 MB, und die Bilder von «Döner», knapp 6 MB. Sie
// liegen in einem eigenen Zwischenspeicher, den eine neue Fassung der App nicht
// wegwirft – neu geholt werden sie erst, wenn ihre eigene Nummer (stand)
// steigt. In die Installation kommen sie nicht: Geholt werden sie beim Spielen,
// oder wenn ein Turnier das Spiel enthält.
const GROSSE_DATEIEN = {
  "ohne-bremsen": {
    "ordner": "/ohne-bremsen/",
    "stand": "?v=4",
    "dateien": [
      "./ohne-bremsen/fx-ausbruch.webp",
      "./ohne-bremsen/fx-feuer.webp",
      "./ohne-bremsen/fx-feuerwerk.webp",
      "./ohne-bremsen/fx-lawine.webp",
      "./ohne-bremsen/fx-planet.webp",
      "./ohne-bremsen/fx-rauch.webp",
      "./ohne-bremsen/fx-rest.webp",
      "./ohne-bremsen/fx-stern.webp",
      "./ohne-bremsen/fx-turm.webp",
      "./ohne-bremsen/himmel1.webp",
      "./ohne-bremsen/himmel2.webp",
      "./ohne-bremsen/himmel2r.webp",
      "./ohne-bremsen/himmel3.webp",
      "./ohne-bremsen/himmel4.webp",
      "./ohne-bremsen/himmel5.webp",
      "./ohne-bremsen/k-absturz.mp3",
      "./ohne-bremsen/k-ausbruch.mp3",
      "./ohne-bremsen/k-ball.mp3",
      "./ohne-bremsen/k-ballon.mp3",
      "./ohne-bremsen/k-blech.mp3",
      "./ohne-bremsen/k-bruch.mp3",
      "./ohne-bremsen/k-bruecke.mp3",
      "./ohne-bremsen/k-donner.mp3",
      "./ohne-bremsen/k-drache.mp3",
      "./ohne-bremsen/k-durch.mp3",
      "./ohne-bremsen/k-explosion.mp3",
      "./ohne-bremsen/k-explosion2.mp3",
      "./ohne-bremsen/k-feuerwerk.mp3",
      "./ohne-bremsen/k-glut.mp3",
      "./ohne-bremsen/k-heli.mp3",
      "./ohne-bremsen/k-holz.mp3",
      "./ohne-bremsen/k-horn.mp3",
      "./ohne-bremsen/k-jets.mp3",
      "./ohne-bremsen/k-kaese.mp3",
      "./ohne-bremsen/k-klippe.mp3",
      "./ohne-bremsen/k-kuh.mp3",
      "./ohne-bremsen/k-landung.mp3",
      "./ohne-bremsen/k-lawine.mp3",
      "./ohne-bremsen/k-maus.mp3",
      "./ohne-bremsen/k-meteor.mp3",
      "./ohne-bremsen/k-milch.mp3",
      "./ohne-bremsen/k-motor.mp3",
      "./ohne-bremsen/k-muh.mp3",
      "./ohne-bremsen/k-planet.mp3",
      "./ohne-bremsen/k-rakete.mp3",
      "./ohne-bremsen/k-reifen.mp3",
      "./ohne-bremsen/k-riesenmuh.mp3",
      "./ohne-bremsen/k-schlitten.mp3",
      "./ohne-bremsen/k-schnee.mp3",
      "./ohne-bremsen/k-spannung.mp3",
      "./ohne-bremsen/k-stadel.mp3",
      "./ohne-bremsen/k-start.mp3",
      "./ohne-bremsen/k-station.mp3",
      "./ohne-bremsen/k-stein.mp3",
      "./ohne-bremsen/k-steinfall.mp3",
      "./ohne-bremsen/k-strasse.mp3",
      "./ohne-bremsen/k-turm.mp3",
      "./ohne-bremsen/k-ufo.mp3",
      "./ohne-bremsen/k-vorbei.mp3",
      "./ohne-bremsen/k-vulkan.mp3",
      "./ohne-bremsen/k-wal.mp3",
      "./ohne-bremsen/k-wolken.mp3",
      "./ohne-bremsen/laster.webp",
      "./ohne-bremsen/modelle.bin",
      "./ohne-bremsen/musik1.mp3",
      "./ohne-bremsen/musik2.mp3",
      "./ohne-bremsen/musik3.mp3",
      "./ohne-bremsen/musik4.mp3",
      "./ohne-bremsen/t-asphalt.webp",
      "./ohne-bremsen/t-asteroid.webp",
      "./ohne-bremsen/t-auto.webp",
      "./ohne-bremsen/t-basalt.webp",
      "./ohne-bremsen/t-brocken.webp",
      "./ohne-bremsen/t-bus.webp",
      "./ohne-bremsen/t-dreirad.webp",
      "./ohne-bremsen/t-emmentaler.webp",
      "./ohne-bremsen/t-erde.webp",
      "./ohne-bremsen/t-faehre.webp",
      "./ohne-bremsen/t-fels.webp",
      "./ohne-bremsen/t-glutstein.webp",
      "./ohne-bremsen/t-haus1.webp",
      "./ohne-bremsen/t-haus2.webp",
      "./ohne-bremsen/t-haus3.webp",
      "./ohne-bremsen/t-haus4.webp",
      "./ohne-bremsen/t-heli.webp",
      "./ohne-bremsen/t-holz.webp",
      "./ohne-bremsen/t-kaese.webp",
      "./ohne-bremsen/t-kuh.webp",
      "./ohne-bremsen/t-lava.webp",
      "./ohne-bremsen/t-mauer.webp",
      "./ohne-bremsen/t-maus.webp",
      "./ohne-bremsen/t-milch.webp",
      "./ohne-bremsen/t-mond.webp",
      "./ohne-bremsen/t-pflaster.webp",
      "./ohne-bremsen/t-rinde.webp",
      "./ohne-bremsen/t-rover.webp",
      "./ohne-bremsen/t-satellit.webp",
      "./ohne-bremsen/t-schau1.webp",
      "./ohne-bremsen/t-schau2.webp",
      "./ohne-bremsen/t-schlange.webp",
      "./ohne-bremsen/t-schnee.webp",
      "./ohne-bremsen/t-stadel.webp",
      "./ohne-bremsen/t-stand.webp",
      "./ohne-bremsen/t-station.webp",
      "./ohne-bremsen/t-tanne.webp",
      "./ohne-bremsen/t-traktor.webp",
      "./ohne-bremsen/t-trinkkuh.webp",
      "./ohne-bremsen/t-tunnel.webp",
      "./ohne-bremsen/t-turm.webp",
      "./ohne-bremsen/t-vollmond.webp",
      "./ohne-bremsen/t-wal.webp",
      "./ohne-bremsen/t-ziegel.webp",
      "./ohne-bremsen/t-zug.webp"
    ]
  },
  "doener": {
    "ordner": "/bilder/doener/",
    "stand": "?v=1",
    "dateien": [
      "./bilder/doener/behaelter.webp",
      "./bilder/doener/brett.webp",
      "./bilder/doener/brot-gold.webp",
      "./bilder/doener/brot-hell.webp",
      "./bilder/doener/brot-schwarz.webp",
      "./bilder/doener/brotgrill.webp",
      "./bilder/doener/buehne-hoch.webp",
      "./bilder/doener/buehne-quer.webp",
      "./bilder/doener/car.webp",
      "./bilder/doener/car2.webp",
      "./bilder/doener/deckel.webp",
      "./bilder/doener/doener-fertig.webp",
      "./bilder/doener/dose0.webp",
      "./bilder/doener/dose1.webp",
      "./bilder/doener/flasche-cocktail.webp",
      "./bilder/doener/flasche-kraeuter.webp",
      "./bilder/doener/flasche-scharf.webp",
      "./bilder/doener/fleisch-braun.webp",
      "./bilder/doener/fleisch-roh.webp",
      "./bilder/doener/hand.webp",
      "./bilder/doener/hund.webp",
      "./bilder/doener/hundekopf.webp",
      "./bilder/doener/hutjagd.webp",
      "./bilder/doener/k-anzug.webp",
      "./bilder/doener/k-bau.webp",
      "./bilder/doener/k-beret.webp",
      "./bilder/doener/k-bergsteiger.webp",
      "./bilder/doener/k-dirigent.webp",
      "./bilder/doener/k-fan.webp",
      "./bilder/doener/k-fan2.webp",
      "./bilder/doener/k-jeans.webp",
      "./bilder/doener/k-kuh.webp",
      "./bilder/doener/k-kurier.webp",
      "./bilder/doener/k-lockenwickler.webp",
      "./bilder/doener/k-nacht.webp",
      "./bilder/doener/k-oma.webp",
      "./bilder/doener/k-pflege.webp",
      "./bilder/doener/k-punk.webp",
      "./bilder/doener/k-samichlaus.webp",
      "./bilder/doener/k-ski.webp",
      "./bilder/doener/k-taucher.webp",
      "./bilder/doener/k-tourist.webp",
      "./bilder/doener/k-tourist2.webp",
      "./bilder/doener/k-touristin.webp",
      "./bilder/doener/kuh-weide.webp",
      "./bilder/doener/messer-koch.webp",
      "./bilder/doener/messer-lang.webp",
      "./bilder/doener/p-fleisch-trocken.webp",
      "./bilder/doener/p-fleisch1.webp",
      "./bilder/doener/p-fleisch2.webp",
      "./bilder/doener/p-mais1.webp",
      "./bilder/doener/p-mais2.webp",
      "./bilder/doener/p-salat1.webp",
      "./bilder/doener/p-salat2.webp",
      "./bilder/doener/p-tomate1.webp",
      "./bilder/doener/p-tomate2.webp",
      "./bilder/doener/p-zwiebel1.webp",
      "./bilder/doener/p-zwiebel2.webp",
      "./bilder/doener/papier.webp",
      "./bilder/doener/putzwagen.webp",
      "./bilder/doener/rasantin.webp",
      "./bilder/doener/rollladen.webp",
      "./bilder/doener/s-fleisch1.webp",
      "./bilder/doener/s-fleisch2.webp",
      "./bilder/doener/s-fleisch3.webp",
      "./bilder/doener/s-fleisch4.webp",
      "./bilder/doener/s-fleisch5.webp",
      "./bilder/doener/s-mais.webp",
      "./bilder/doener/s-salat.webp",
      "./bilder/doener/s-schale.webp",
      "./bilder/doener/s-tomate.webp",
      "./bilder/doener/s-zwiebel.webp",
      "./bilder/doener/salat0.webp",
      "./bilder/doener/salat1.webp",
      "./bilder/doener/salat2.webp",
      "./bilder/doener/salat3.webp",
      "./bilder/doener/samichlaus-toeffli.webp",
      "./bilder/doener/schale.webp",
      "./bilder/doener/spiess-kappe.webp",
      "./bilder/doener/spiess-licht.webp",
      "./bilder/doener/strasse-abend.webp",
      "./bilder/doener/strasse-mittag.webp",
      "./bilder/doener/strasse-nacht.webp",
      "./bilder/doener/strasse-schnee.webp",
      "./bilder/doener/tasche-hinten.webp",
      "./bilder/doener/tasche-vorne.webp",
      "./bilder/doener/taube.webp",
      "./bilder/doener/tee.webp",
      "./bilder/doener/tomate-matsch.webp",
      "./bilder/doener/tomate0.webp",
      "./bilder/doener/tomate1.webp",
      "./bilder/doener/tomate2.webp",
      "./bilder/doener/tomate3.webp",
      "./bilder/doener/tram.webp",
      "./bilder/doener/trychler.webp",
      "./bilder/doener/zwiebel0.webp",
      "./bilder/doener/zwiebel1.webp",
      "./bilder/doener/zwiebel2.webp",
      "./bilder/doener/zwiebel3.webp",
      "./bilder/doener/zwiebel4.webp"
    ]
  }
};
const GROSS_NAME = "grosse-dateien";
const grossOrdner = (pfad) => Object.values(GROSSE_DATEIEN).find((g) => pfad.startsWith(g.ordner));
let grossVoll = false; // kein Platz mehr auf dem Gerät: nicht immer wieder holen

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

const grosse = (seiten) => (grossVoll ? [] : seiten.flatMap((seite) => (GROSSE_DATEIEN[seite] ? GROSSE_DATEIEN[seite].dateien.map((datei) => datei + GROSSE_DATEIEN[seite].stand) : [])));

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
      } catch (fehler) { // später noch einmal
        if (fehler?.name === "QuotaExceededError") { grossVoll = true; return; }
      }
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
  const viele = grosse(seiten);
  if (viele.length) {
    const daneben = await caches.open(GROSS_NAME);
    for (const datei of viele) if (await daneben.match(datei)) da += 1;
  }
  return { da, gesamt: liste.length + viele.length };
}

// Die Turnierseite fragt (turnier.js, offlineBereit): «Ist alles da, was es
// für diese Spiele braucht?» – und lässt holen, was fehlt.
let fuellt = null;
async function vorbereiten(seiten) {
  const cache = await caches.open(CACHE_NAME);
  if (!fuellt) fuellt = fuelle(cache, reihenfolge(seiten)).then(async () => { const viele = grosse(seiten); if (viele.length) await fuelle(await caches.open(GROSS_NAME), viele); }).finally(() => { fuellt = null; });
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
      .then(grosseAufraeumen)
      .then(() => self.clients.claim()),
  );
});

// Von den grossen Dateien bleibt nur, was noch gilt.
async function grosseAufraeumen() {
  if (!(await caches.has(GROSS_NAME))) return;
  const cache = await caches.open(GROSS_NAME);
  for (const request of await cache.keys()) {
    const wo = new URL(request.url);
    if (grossOrdner(wo.pathname)?.stand !== wo.search) await cache.delete(request);
  }
}

// Eine grosse Datei: aus dem Speicher, sonst vom Server – ohne die Uhr der
// übrigen Dateien (NETWORK_TIMEOUT_MS), denn ein Himmel darf im Mobilnetz auch
// zehn Sekunden brauchen.
async function grosseDatei(event) {
  const cache = await caches.open(GROSS_NAME);
  const cached = await cache.match(event.request);
  if (cached) return cached;
  const response = await fetch(event.request);
  if (response.status === 200) event.waitUntil(cache.put(event.request, response.clone()).catch(() => {}));
  return response;
}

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

  if (requestUrl.searchParams.has("v") && grossOrdner(requestUrl.pathname)) {
    event.respondWith(grosseDatei(event));
    return;
  }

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
