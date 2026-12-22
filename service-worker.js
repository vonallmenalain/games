const APP_VERSION = "2026-12-22-24";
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
  "./vollbild.js?v=2026-12-22-24",
  "./highscore.js?v=2026-12-22-24",
  "./cloud.js?v=2026-12-22-24",
  "./klang.js?v=2026-12-22-24",
  "./mini-games.js?v=2026-12-22-24",
  "./turnier.js?v=2026-12-22-24",
  "./pwa.js?v=2026-12-22-24",
  "./live.js?v=2026-12-22-24",
  "./kids.js?v=2026-12-22-24",
  "./vorlesen.js?v=2026-12-22-24",
  "./zwei.js?v=2026-12-22-24",
  "./viererreihe-ki.js?v=2026-12-22-24",
  "./viererreihe.js?v=2026-12-22-24",
  "./tictactoe.js?v=2026-12-22-24",
  "./schiffe.js?v=2026-12-22-24",
  "./kaesekaestchen.js?v=2026-12-22-24",
  "./muehle.js?v=2026-12-22-24",
  "./schach.js?v=2026-12-22-24",
  "./paare.js?v=2026-12-22-24",
  "./farbcode.js?v=2026-12-22-24",
  "./blitzpaar.js?v=2026-12-22-24",
  "./schatzkarte.js?v=2026-12-22-24",
  "./malen.js?v=2026-12-22-24",
  "./wackelturm.js?v=2026-12-22-24",
  "./zwillinge.js?v=2026-12-22-24",
  "./bohnen.js?v=2026-12-22-24",
  "./wolf.js?v=2026-12-22-24",
  "./ratetier.js?v=2026-12-22-24",
  "./brueckenschlag.js?v=2026-12-22-24",
  "./kippen.js?v=2026-12-22-24",
  "./rechnen.js?v=2026-12-22-24",
  "./leiter.js?v=2026-12-22-24",
  "./baumeister.js?v=2026-12-22-24",
  "./echo.js?v=2026-12-22-24",
  "./echtzeit.js?v=2026-12-22-24",
  "./kanu.js?v=2026-12-22-24",
  "./weichensteller.js?v=2026-12-22-24",
  "./raumschiff.js?v=2026-12-22-24",
  "./garten.js?v=2026-12-22-24",
  "./zufall.js?v=2026-12-22-24",
  "./train-art.js?v=2026-12-22-24",
  "./train-scenes.js?v=2026-12-22-24",
  "./game-cloud.js?v=2026-12-22-24",
  "./live-spiel.js?v=2026-12-22-24",
  "./game-shell.js?v=2026-12-22-24",
  "./geist.js?v=2026-12-22-24",
  "./kacheln.js?v=2026-12-22-24",
  "./fischteich.js?v=2026-12-22-24",
  "./blaetter.js?v=2026-12-22-24",
  "./turmbau.js?v=2026-12-22-24",
  "./bruecke.js?v=2026-12-22-24",
  "./drehscheibe.js?v=2026-12-22-24",
  "./liane.js?v=2026-12-22-24",
  "./tunnelflug.js?v=2026-12-22-24",
  "./drift.js?v=2026-12-22-24",
  "./planeten.js?v=2026-12-22-24",
  "./mondlandung.js?v=2026-12-22-24",
  "./schwerkraft.js?v=2026-12-22-24",
  "./huegel.js?v=2026-12-22-24",
  "./ballon.js?v=2026-12-22-24",
  "./slalom.js?v=2026-12-22-24",
  "./frosch.js?v=2026-12-22-24",
  "./kranhafen.js?v=2026-12-22-24",
  "./seiltaenzer.js?v=2026-12-22-24",
  "./draht.js?v=2026-12-22-24",
  "./spuren.js?v=2026-12-22-24",
  "./ball.js?v=2026-12-22-24",
  "./jongleur.js?v=2026-12-22-24",
  "./turmspringen.js?v=2026-12-22-24",
  "./fallschirm.js?v=2026-12-22-24",
  "./holzfaeller.js?v=2026-12-22-24",
  "./fledermaus.js?v=2026-12-22-24",
  "./ninja.js?v=2026-12-22-24",
  "./freitaucher.js?v=2026-12-22-24",
  "./schwarm.js?v=2026-12-22-24",
  "./welle.js?v=2026-12-22-24",
  "./steinhuepfer.js?v=2026-12-22-24",
  "./eiskanal.js?v=2026-12-22-24",
  "./felsflug.js?v=2026-12-22-24",
  "./zahlengleis.js?v=2026-12-22-24",
  "./heizer.js?v=2026-12-22-24",
  "./hammerwurf.js?v=2026-12-22-24",
  "./entenfamilie.js?v=2026-12-22-24",
  "./grubenlore.js?v=2026-12-22-24",
  "./rotoren.js?v=2026-12-22-24",
  "./augenmass.js?v=2026-12-22-24",
  "./feuerseil.js?v=2026-12-22-24",
  "./flaggen.js?v=2026-12-22-24",
  "./zeitgefuehl.js?v=2026-12-22-24",
  "./kletterwand.js?v=2026-12-22-24",
  "./freihand.js?v=2026-12-22-24",
  "./kopfkino.js?v=2026-12-22-24",
  "./eisstock.js?v=2026-12-22-24",
  "./gratwanderung.js?v=2026-12-22-24",
  "./kaminfeger.js?v=2026-12-22-24",
  "./dachlaeufer.js?v=2026-12-22-24",
  "./stampfwerk.js?v=2026-12-22-24",
  "./bienenflug.js?v=2026-12-22-24",
  "./marsrover.js?v=2026-12-22-24",
  "./spiegelsee.js?v=2026-12-22-24",
  "./seifenblase.js?v=2026-12-22-24",
  "./wasserlaeufer.js?v=2026-12-22-24",
  "./polwechsel.js?v=2026-12-22-24",
  "./liftboy.js?v=2026-12-22-24",
  "./glockenturm.js?v=2026-12-22-24",
  "./kugelfisch.js?v=2026-12-22-24",
  "./schneeball.js?v=2026-12-22-24",
  "./heckenlaeufer.js?v=2026-12-22-24",
  "./flipperturm.js?v=2026-12-22-24",
  "./stellwerk.js?v=2026-12-22-24",
  "./drehwelt.js?v=2026-12-22-24",
  "./haengebruecke.js?v=2026-12-22-24",
  "./zeitdreher.js?v=2026-12-22-24",
  "./duenneseis.js?v=2026-12-22-24",
  "./huetehund.js?v=2026-12-22-24",
  "./kreidebahn.js?v=2026-12-22-24",
  "./feuerwerker.js?v=2026-12-22-24",
  "./blitzfaenger.js?v=2026-12-22-24",
  "./lawinenpieps.js?v=2026-12-22-24",
  "./dominobahn.js?v=2026-12-22-24",
  "./schneemann.js?v=2026-12-22-24",
  "./sturmauge.js?v=2026-12-22-24",
  "./hackbrett.js?v=2026-12-22-24",
  "./abseilen.js?v=2026-12-22-24",
  "./flohzirkus.js?v=2026-12-22-24",
  "./toeffli.js?v=2026-12-22-24",
  "./leuchtturm.js?v=2026-12-22-24",
  "./doppelgaenger.js?v=2026-12-22-24",
  "./spiegelkabinett.js?v=2026-12-22-24",
  "./pickel.js?v=2026-12-22-24",
  "./gluehwurm.js?v=2026-12-22-24",
  "./tresor.js?v=2026-12-22-24",
  "./fluglotse.js?v=2026-12-22-24",
  "./eisbohrer.js?v=2026-12-22-24",
  "./zuendschnur.js?v=2026-12-22-24",
  "./eispalast.js?v=2026-12-22-24",
  "./schattentheater.js?v=2026-12-22-24",
  "./laternenanzuender.js?v=2026-12-22-24",
  "./klavierzuegler.js?v=2026-12-22-24",
  "./trychler.js?v=2026-12-22-24",
  "./apfelschuss.js?v=2026-12-22-24",
  "./musketier.js?v=2026-12-22-24",
  "./motte.js?v=2026-12-22-24",
  "./kaleidoskop.js?v=2026-12-22-24",
  "./zapping.js?v=2026-12-22-24",
  "./roesselsprung.js?v=2026-12-22-24",
  "./jahreszeiten.js?v=2026-12-22-24",
  "./fuchs.js?v=2026-12-22-24",
  "./drachenkampf.js?v=2026-12-22-24",
  "./toepferscheibe.js?v=2026-12-22-24",
  "./boxbude.js?v=2026-12-22-24",
  "./champagner.js?v=2026-12-22-24",
  "./abbruchbirne.js?v=2026-12-22-24",
  "./styles.css?v=2026-12-22-24",
  "./app.webmanifest?v=2026-12-22-24",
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
    "./kacheln.js?v=2026-12-22-24"
  ],
  "fischteich": [
    "./fischteich.html",
    "./fischteich.js?v=2026-12-22-24"
  ],
  "blaetter": [
    "./blaetter.html",
    "./blaetter.js?v=2026-12-22-24"
  ],
  "turmbau": [
    "./turmbau.html",
    "./turmbau.js?v=2026-12-22-24"
  ],
  "bruecke": [
    "./bruecke.html",
    "./bruecke.js?v=2026-12-22-24"
  ],
  "drehscheibe": [
    "./drehscheibe.html",
    "./drehscheibe.js?v=2026-12-22-24"
  ],
  "liane": [
    "./liane.html",
    "./liane.js?v=2026-12-22-24"
  ],
  "tunnelflug": [
    "./tunnelflug.html",
    "./tunnelflug.js?v=2026-12-22-24"
  ],
  "drift": [
    "./drift.html",
    "./drift.js?v=2026-12-22-24"
  ],
  "planeten": [
    "./planeten.html",
    "./planeten.js?v=2026-12-22-24"
  ],
  "mondlandung": [
    "./mondlandung.html",
    "./mondlandung.js?v=2026-12-22-24"
  ],
  "schwerkraft": [
    "./schwerkraft.html",
    "./schwerkraft.js?v=2026-12-22-24"
  ],
  "huegel": [
    "./huegel.html",
    "./huegel.js?v=2026-12-22-24"
  ],
  "ballon": [
    "./ballon.html",
    "./ballon.js?v=2026-12-22-24"
  ],
  "slalom": [
    "./slalom.html",
    "./slalom.js?v=2026-12-22-24"
  ],
  "frosch": [
    "./frosch.html",
    "./frosch.js?v=2026-12-22-24"
  ],
  "kranhafen": [
    "./kranhafen.html",
    "./kranhafen.js?v=2026-12-22-24"
  ],
  "seiltaenzer": [
    "./seiltaenzer.html",
    "./seiltaenzer.js?v=2026-12-22-24"
  ],
  "draht": [
    "./draht.html",
    "./draht.js?v=2026-12-22-24"
  ],
  "spuren": [
    "./spuren.html",
    "./spuren.js?v=2026-12-22-24"
  ],
  "ball": [
    "./ball.html",
    "./ball.js?v=2026-12-22-24"
  ],
  "jongleur": [
    "./jongleur.html",
    "./jongleur.js?v=2026-12-22-24"
  ],
  "turmspringen": [
    "./turmspringen.html",
    "./turmspringen.js?v=2026-12-22-24"
  ],
  "fallschirm": [
    "./fallschirm.html",
    "./fallschirm.js?v=2026-12-22-24"
  ],
  "holzfaeller": [
    "./holzfaeller.html",
    "./holzfaeller.js?v=2026-12-22-24"
  ],
  "fledermaus": [
    "./fledermaus.html",
    "./fledermaus.js?v=2026-12-22-24"
  ],
  "ninja": [
    "./ninja.html",
    "./ninja.js?v=2026-12-22-24"
  ],
  "freitaucher": [
    "./freitaucher.html",
    "./freitaucher.js?v=2026-12-22-24"
  ],
  "schwarm": [
    "./schwarm.html",
    "./schwarm.js?v=2026-12-22-24"
  ],
  "welle": [
    "./welle.html",
    "./welle.js?v=2026-12-22-24"
  ],
  "steinhuepfer": [
    "./steinhuepfer.html",
    "./steinhuepfer.js?v=2026-12-22-24"
  ],
  "eiskanal": [
    "./eiskanal.html",
    "./eiskanal.js?v=2026-12-22-24"
  ],
  "felsflug": [
    "./felsflug.html",
    "./felsflug.js?v=2026-12-22-24"
  ],
  "zahlengleis": [
    "./zahlengleis.html",
    "./zahlengleis.js?v=2026-12-22-24"
  ],
  "heizer": [
    "./heizer.html",
    "./heizer.js?v=2026-12-22-24"
  ],
  "hammerwurf": [
    "./hammerwurf.html",
    "./hammerwurf.js?v=2026-12-22-24"
  ],
  "entenfamilie": [
    "./entenfamilie.html",
    "./entenfamilie.js?v=2026-12-22-24"
  ],
  "grubenlore": [
    "./grubenlore.html",
    "./grubenlore.js?v=2026-12-22-24"
  ],
  "rotoren": [
    "./rotoren.html",
    "./rotoren.js?v=2026-12-22-24"
  ],
  "augenmass": [
    "./augenmass.html",
    "./augenmass.js?v=2026-12-22-24"
  ],
  "feuerseil": [
    "./feuerseil.html",
    "./feuerseil.js?v=2026-12-22-24"
  ],
  "flaggen": [
    "./flaggen.html",
    "./flaggen.js?v=2026-12-22-24"
  ],
  "zeitgefuehl": [
    "./zeitgefuehl.html",
    "./zeitgefuehl.js?v=2026-12-22-24"
  ],
  "kletterwand": [
    "./kletterwand.html",
    "./kletterwand.js?v=2026-12-22-24"
  ],
  "freihand": [
    "./freihand.html",
    "./freihand.js?v=2026-12-22-24"
  ],
  "kopfkino": [
    "./kopfkino.html",
    "./kopfkino.js?v=2026-12-22-24"
  ],
  "eisstock": [
    "./eisstock.html",
    "./eisstock.js?v=2026-12-22-24"
  ],
  "gratwanderung": [
    "./gratwanderung.html",
    "./gratwanderung.js?v=2026-12-22-24"
  ],
  "kaminfeger": [
    "./kaminfeger.html",
    "./kaminfeger.js?v=2026-12-22-24"
  ],
  "dachlaeufer": [
    "./dachlaeufer.html",
    "./dachlaeufer.js?v=2026-12-22-24"
  ],
  "stampfwerk": [
    "./stampfwerk.html",
    "./stampfwerk.js?v=2026-12-22-24"
  ],
  "bienenflug": [
    "./bienenflug.html",
    "./bienenflug.js?v=2026-12-22-24"
  ],
  "marsrover": [
    "./marsrover.html",
    "./marsrover.js?v=2026-12-22-24"
  ],
  "spiegelsee": [
    "./spiegelsee.html",
    "./spiegelsee.js?v=2026-12-22-24"
  ],
  "seifenblase": [
    "./seifenblase.html",
    "./seifenblase.js?v=2026-12-22-24"
  ],
  "wasserlaeufer": [
    "./wasserlaeufer.html",
    "./wasserlaeufer.js?v=2026-12-22-24"
  ],
  "polwechsel": [
    "./polwechsel.html",
    "./polwechsel.js?v=2026-12-22-24"
  ],
  "liftboy": [
    "./liftboy.html",
    "./liftboy.js?v=2026-12-22-24"
  ],
  "glockenturm": [
    "./glockenturm.html",
    "./glockenturm.js?v=2026-12-22-24"
  ],
  "kugelfisch": [
    "./kugelfisch.html",
    "./kugelfisch.js?v=2026-12-22-24"
  ],
  "schneeball": [
    "./schneeball.html",
    "./schneeball.js?v=2026-12-22-24"
  ],
  "heckenlaeufer": [
    "./heckenlaeufer.html",
    "./heckenlaeufer.js?v=2026-12-22-24"
  ],
  "flipperturm": [
    "./flipperturm.html",
    "./flipperturm.js?v=2026-12-22-24"
  ],
  "stellwerk": [
    "./stellwerk.html",
    "./stellwerk.js?v=2026-12-22-24"
  ],
  "drehwelt": [
    "./drehwelt.html",
    "./drehwelt.js?v=2026-12-22-24"
  ],
  "haengebruecke": [
    "./haengebruecke.html",
    "./haengebruecke.js?v=2026-12-22-24"
  ],
  "zeitdreher": [
    "./zeitdreher.html",
    "./zeitdreher.js?v=2026-12-22-24"
  ],
  "duenneseis": [
    "./duenneseis.html",
    "./duenneseis.js?v=2026-12-22-24"
  ],
  "huetehund": [
    "./huetehund.html",
    "./huetehund.js?v=2026-12-22-24"
  ],
  "kreidebahn": [
    "./kreidebahn.html",
    "./kreidebahn.js?v=2026-12-22-24"
  ],
  "feuerwerker": [
    "./feuerwerker.html",
    "./feuerwerker.js?v=2026-12-22-24"
  ],
  "blitzfaenger": [
    "./blitzfaenger.html",
    "./blitzfaenger.js?v=2026-12-22-24"
  ],
  "lawinenpieps": [
    "./lawinenpieps.html",
    "./lawinenpieps.js?v=2026-12-22-24"
  ],
  "dominobahn": [
    "./dominobahn.html",
    "./dominobahn.js?v=2026-12-22-24"
  ],
  "schneemann": [
    "./schneemann.html",
    "./schneemann.js?v=2026-12-22-24"
  ],
  "sturmauge": [
    "./sturmauge.html",
    "./sturmauge.js?v=2026-12-22-24"
  ],
  "hackbrett": [
    "./hackbrett.html",
    "./hackbrett.js?v=2026-12-22-24"
  ],
  "abseilen": [
    "./abseilen.html",
    "./abseilen.js?v=2026-12-22-24"
  ],
  "flohzirkus": [
    "./flohzirkus.html",
    "./flohzirkus.js?v=2026-12-22-24"
  ],
  "toeffli": [
    "./toeffli.html",
    "./toeffli.js?v=2026-12-22-24"
  ],
  "leuchtturm": [
    "./leuchtturm.html",
    "./leuchtturm.js?v=2026-12-22-24"
  ],
  "doppelgaenger": [
    "./doppelgaenger.html",
    "./doppelgaenger.js?v=2026-12-22-24"
  ],
  "spiegelkabinett": [
    "./spiegelkabinett.html",
    "./spiegelkabinett.js?v=2026-12-22-24"
  ],
  "pickel": [
    "./pickel.html",
    "./pickel.js?v=2026-12-22-24"
  ],
  "gluehwurm": [
    "./gluehwurm.html",
    "./gluehwurm.js?v=2026-12-22-24"
  ],
  "tresor": [
    "./tresor.html",
    "./tresor.js?v=2026-12-22-24"
  ],
  "fluglotse": [
    "./fluglotse.html",
    "./fluglotse.js?v=2026-12-22-24"
  ],
  "eisbohrer": [
    "./eisbohrer.html",
    "./eisbohrer.js?v=2026-12-22-24"
  ],
  "zuendschnur": [
    "./zuendschnur.html",
    "./zuendschnur.js?v=2026-12-22-24"
  ],
  "eispalast": [
    "./eispalast.html",
    "./eispalast.js?v=2026-12-22-24"
  ],
  "schattentheater": [
    "./schattentheater.html",
    "./schattentheater.js?v=2026-12-22-24"
  ],
  "laternenanzuender": [
    "./laternenanzuender.html",
    "./laternenanzuender.js?v=2026-12-22-24"
  ],
  "klavierzuegler": [
    "./klavierzuegler.html",
    "./klavierzuegler.js?v=2026-12-22-24"
  ],
  "trychler": [
    "./trychler.html",
    "./trychler.js?v=2026-12-22-24"
  ],
  "apfelschuss": [
    "./apfelschuss.html",
    "./apfelschuss.js?v=2026-12-22-24"
  ],
  "musketier": [
    "./musketier.html",
    "./musketier.js?v=2026-12-22-24"
  ],
  "motte": [
    "./motte.html",
    "./motte.js?v=2026-12-22-24"
  ],
  "kaleidoskop": [
    "./kaleidoskop.html",
    "./kaleidoskop.js?v=2026-12-22-24"
  ],
  "zapping": [
    "./zapping.html",
    "./zapping.js?v=2026-12-22-24"
  ],
  "roesselsprung": [
    "./roesselsprung.html",
    "./roesselsprung.js?v=2026-12-22-24"
  ],
  "jahreszeiten": [
    "./jahreszeiten.html",
    "./jahreszeiten.js?v=2026-12-22-24"
  ],
  "fuchs": [
    "./fuchs.html",
    "./fuchs.js?v=2026-12-22-24"
  ],
  "drachenkampf": [
    "./drachenkampf.html",
    "./drachenkampf.js?v=2026-12-22-24"
  ],
  "toepferscheibe": [
    "./toepferscheibe.html",
    "./toepferscheibe.js?v=2026-12-22-24"
  ],
  "boxbude": [
    "./boxbude.html",
    "./boxbude.js?v=2026-12-22-24"
  ],
  "champagner": [
    "./champagner.html",
    "./champagner.js?v=2026-12-22-24"
  ],
  "abbruchbirne": [
    "./abbruchbirne.html",
    "./abbruchbirne.js?v=2026-12-22-24"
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
