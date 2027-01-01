const APP_VERSION = "2027-01-01-11";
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
  "./brio-bahn.html",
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
  "./goliath.html",
  "./riss.html",
  "./schwarzes-loch.html",
  "./drehtuer.html",
  "./schlafwandler.html",
  "./boxenstopp.html",
  "./tunnelflug-2.html",
  "./rueckstoss.html",
  "./lavaflucht.html",
  "./loch-in-der-wand.html",
  "./nicht-blinzeln.html",
  "./ringkuh.html",
  "./kantoenligeist.html",
  "./lasso.html",
  "./planetensuppe.html",
  "./loch.html",
  "./rundlauf.html",
  "./laserpunkt.html",
  "./kreisel.html",
  "./schneeballschlacht.html",
  "./gruppenfoto.html",
  "./hochwasser.html",
  "./kofferraum.html",
  "./stosszeit.html",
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
  "./einhorninsel.html",
  "./vierhufe.html",
  "./zauberkueche.html",
  "./einhornsalon.html",
  "./schwungtuch.html",
  "./doppelschloss.html",
  "./himmelszauber.html",
  "./reitplatzferien.html",
  "./himmelzweit.html",
  "./vollbild.js?v=2027-01-01-11",
  "./highscore.js?v=2027-01-01-11",
  "./cloud.js?v=2027-01-01-11",
  "./klang.js?v=2027-01-01-11",
  "./mini-games.js?v=2027-01-01-11",
  "./turnier.js?v=2027-01-01-11",
  "./pwa.js?v=2027-01-01-11",
  "./live.js?v=2027-01-01-11",
  "./kids.js?v=2027-01-01-11",
  "./vorlesen.js?v=2027-01-01-11",
  "./zwei.js?v=2027-01-01-11",
  "./viererreihe-ki.js?v=2027-01-01-11",
  "./viererreihe.js?v=2027-01-01-11",
  "./tictactoe.js?v=2027-01-01-11",
  "./schiffe.js?v=2027-01-01-11",
  "./kaesekaestchen.js?v=2027-01-01-11",
  "./muehle.js?v=2027-01-01-11",
  "./schach.js?v=2027-01-01-11",
  "./paare.js?v=2027-01-01-11",
  "./farbcode.js?v=2027-01-01-11",
  "./blitzpaar.js?v=2027-01-01-11",
  "./schatzkarte.js?v=2027-01-01-11",
  "./malen.js?v=2027-01-01-11",
  "./wackelturm.js?v=2027-01-01-11",
  "./zwillinge.js?v=2027-01-01-11",
  "./bohnen.js?v=2027-01-01-11",
  "./wolf.js?v=2027-01-01-11",
  "./ratetier.js?v=2027-01-01-11",
  "./brueckenschlag.js?v=2027-01-01-11",
  "./kippen.js?v=2027-01-01-11",
  "./rechnen.js?v=2027-01-01-11",
  "./leiter.js?v=2027-01-01-11",
  "./baumeister.js?v=2027-01-01-11",
  "./echo.js?v=2027-01-01-11",
  "./echtzeit.js?v=2027-01-01-11",
  "./kanu.js?v=2027-01-01-11",
  "./weichensteller.js?v=2027-01-01-11",
  "./raumschiff.js?v=2027-01-01-11",
  "./garten.js?v=2027-01-01-11",
  "./einhorninsel-texte.js?v=2027-01-01-11",
  "./einhorninsel-geheim.js?v=2027-01-01-11",
  "./einhorninsel-logik.js?v=2027-01-01-11",
  "./einhorninsel-bild.js?v=2027-01-01-11",
  "./einhorninsel-karten.js?v=2027-01-01-11",
  "./einhorninsel-karten2.js?v=2027-01-01-11",
  "./einhorninsel-welt.js?v=2027-01-01-11",
  "./einhorninsel-buehne.js?v=2027-01-01-11",
  "./einhorninsel-szenen.js?v=2027-01-01-11",
  "./einhorninsel-szenen2.js?v=2027-01-01-11",
  "./einhorninsel-ritt.js?v=2027-01-01-11",
  "./einhorninsel-fahrt.js?v=2027-01-01-11",
  "./einhorninsel-stall.js?v=2027-01-01-11",
  "./einhorninsel.js?v=2027-01-01-11",
  "./vier-kern.js?v=2027-01-01-11",
  "./vier-werk.js?v=2027-01-01-11",
  "./vier.js?v=2027-01-01-11",
  "./vierhufe-logik.js?v=2027-01-01-11",
  "./vierhufe.js?v=2027-01-01-11",
  "./zauberkueche-logik.js?v=2027-01-01-11",
  "./zauberkueche.js?v=2027-01-01-11",
  "./einhornsalon-logik.js?v=2027-01-01-11",
  "./einhornsalon.js?v=2027-01-01-11",
  "./schwungtuch-logik.js?v=2027-01-01-11",
  "./schwungtuch.js?v=2027-01-01-11",
  "./doppelschloss-logik.js?v=2027-01-01-11",
  "./doppelschloss.js?v=2027-01-01-11",
  "./himmelszauber-bild.js?v=2027-01-01-11",
  "./himmelszauber-flug.js?v=2027-01-01-11",
  "./himmelszauber.js?v=2027-01-01-11",
  "./reitplatz-atlas.js?v=2027-01-01-11",
  "./reitplatz-bild.js?v=2027-01-01-11",
  "./reitplatz-figuren.js?v=2027-01-01-11",
  "./reitplatz-land.js?v=2027-01-01-11",
  "./reitplatz-klang.js?v=2027-01-01-11",
  "./reitplatz-spiel.js?v=2027-01-01-11",
  "./reitplatz-abenteuer.js?v=2027-01-01-11",
  "./reitplatz-weite.js?v=2027-01-01-11",
  "./reitplatz-alltag.js?v=2027-01-01-11",
  "./reitplatz-stuben.js?v=2027-01-01-11",
  "./reitplatz-haus.js?v=2027-01-01-11",
  "./reitplatzferien.js?v=2027-01-01-11",
  "./himmelzweit.js?v=2027-01-01-11",
  "./zufall.js?v=2027-01-01-11",
  "./train-art.js?v=2027-01-01-11",
  "./train-scenes.js?v=2027-01-01-11",
  "./game-cloud.js?v=2027-01-01-11",
  "./live-spiel.js?v=2027-01-01-11",
  "./game-shell.js?v=2027-01-01-11",
  "./geist.js?v=2027-01-01-11",
  "./kacheln.js?v=2027-01-01-11",
  "./fischteich.js?v=2027-01-01-11",
  "./blaetter.js?v=2027-01-01-11",
  "./turmbau.js?v=2027-01-01-11",
  "./bruecke.js?v=2027-01-01-11",
  "./drehscheibe.js?v=2027-01-01-11",
  "./liane.js?v=2027-01-01-11",
  "./tunnelflug.js?v=2027-01-01-11",
  "./drift.js?v=2027-01-01-11",
  "./planeten.js?v=2027-01-01-11",
  "./mondlandung.js?v=2027-01-01-11",
  "./schwerkraft.js?v=2027-01-01-11",
  "./huegel.js?v=2027-01-01-11",
  "./ballon.js?v=2027-01-01-11",
  "./slalom.js?v=2027-01-01-11",
  "./frosch.js?v=2027-01-01-11",
  "./kranhafen.js?v=2027-01-01-11",
  "./seiltaenzer.js?v=2027-01-01-11",
  "./draht.js?v=2027-01-01-11",
  "./spuren.js?v=2027-01-01-11",
  "./ball.js?v=2027-01-01-11",
  "./jongleur.js?v=2027-01-01-11",
  "./turmspringen.js?v=2027-01-01-11",
  "./fallschirm.js?v=2027-01-01-11",
  "./holzfaeller.js?v=2027-01-01-11",
  "./fledermaus.js?v=2027-01-01-11",
  "./ninja.js?v=2027-01-01-11",
  "./freitaucher.js?v=2027-01-01-11",
  "./schwarm.js?v=2027-01-01-11",
  "./welle.js?v=2027-01-01-11",
  "./steinhuepfer.js?v=2027-01-01-11",
  "./eiskanal.js?v=2027-01-01-11",
  "./felsflug.js?v=2027-01-01-11",
  "./zahlengleis.js?v=2027-01-01-11",
  "./heizer.js?v=2027-01-01-11",
  "./hammerwurf.js?v=2027-01-01-11",
  "./entenfamilie.js?v=2027-01-01-11",
  "./grubenlore.js?v=2027-01-01-11",
  "./rotoren.js?v=2027-01-01-11",
  "./augenmass.js?v=2027-01-01-11",
  "./feuerseil.js?v=2027-01-01-11",
  "./flaggen.js?v=2027-01-01-11",
  "./zeitgefuehl.js?v=2027-01-01-11",
  "./kletterwand.js?v=2027-01-01-11",
  "./freihand.js?v=2027-01-01-11",
  "./kopfkino.js?v=2027-01-01-11",
  "./eisstock.js?v=2027-01-01-11",
  "./gratwanderung.js?v=2027-01-01-11",
  "./kaminfeger.js?v=2027-01-01-11",
  "./dachlaeufer.js?v=2027-01-01-11",
  "./stampfwerk.js?v=2027-01-01-11",
  "./bienenflug.js?v=2027-01-01-11",
  "./marsrover.js?v=2027-01-01-11",
  "./spiegelsee.js?v=2027-01-01-11",
  "./seifenblase.js?v=2027-01-01-11",
  "./wasserlaeufer.js?v=2027-01-01-11",
  "./polwechsel.js?v=2027-01-01-11",
  "./liftboy.js?v=2027-01-01-11",
  "./glockenturm.js?v=2027-01-01-11",
  "./kugelfisch.js?v=2027-01-01-11",
  "./schneeball.js?v=2027-01-01-11",
  "./heckenlaeufer.js?v=2027-01-01-11",
  "./flipperturm.js?v=2027-01-01-11",
  "./brio-bahn.js?v=2027-01-01-11",
  "./drehwelt.js?v=2027-01-01-11",
  "./haengebruecke.js?v=2027-01-01-11",
  "./zeitdreher.js?v=2027-01-01-11",
  "./duenneseis.js?v=2027-01-01-11",
  "./huetehund.js?v=2027-01-01-11",
  "./kreidebahn.js?v=2027-01-01-11",
  "./feuerwerker.js?v=2027-01-01-11",
  "./blitzfaenger.js?v=2027-01-01-11",
  "./lawinenpieps.js?v=2027-01-01-11",
  "./dominobahn.js?v=2027-01-01-11",
  "./schneemann.js?v=2027-01-01-11",
  "./sturmauge.js?v=2027-01-01-11",
  "./hackbrett.js?v=2027-01-01-11",
  "./abseilen.js?v=2027-01-01-11",
  "./flohzirkus.js?v=2027-01-01-11",
  "./toeffli.js?v=2027-01-01-11",
  "./leuchtturm.js?v=2027-01-01-11",
  "./doppelgaenger.js?v=2027-01-01-11",
  "./spiegelkabinett.js?v=2027-01-01-11",
  "./pickel.js?v=2027-01-01-11",
  "./gluehwurm.js?v=2027-01-01-11",
  "./tresor.js?v=2027-01-01-11",
  "./fluglotse.js?v=2027-01-01-11",
  "./eisbohrer.js?v=2027-01-01-11",
  "./zuendschnur.js?v=2027-01-01-11",
  "./eispalast.js?v=2027-01-01-11",
  "./schattentheater.js?v=2027-01-01-11",
  "./laternenanzuender.js?v=2027-01-01-11",
  "./klavierzuegler.js?v=2027-01-01-11",
  "./trychler.js?v=2027-01-01-11",
  "./apfelschuss.js?v=2027-01-01-11",
  "./musketier.js?v=2027-01-01-11",
  "./motte.js?v=2027-01-01-11",
  "./kaleidoskop.js?v=2027-01-01-11",
  "./zapping.js?v=2027-01-01-11",
  "./roesselsprung.js?v=2027-01-01-11",
  "./jahreszeiten.js?v=2027-01-01-11",
  "./fuchs.js?v=2027-01-01-11",
  "./drachenkampf.js?v=2027-01-01-11",
  "./toepferscheibe.js?v=2027-01-01-11",
  "./boxbude.js?v=2027-01-01-11",
  "./champagner.js?v=2027-01-01-11",
  "./abbruch.js?v=2027-01-01-11",
  "./fahnenschwinger.js?v=2027-01-01-11",
  "./hosenlupf.js?v=2027-01-01-11",
  "./primadonna.js?v=2027-01-01-11",
  "./geisselchloepfer.js?v=2027-01-01-11",
  "./burgbelagerung.js?v=2027-01-01-11",
  "./kugellabyrinth.js?v=2027-01-01-11",
  "./wanderfalke.js?v=2027-01-01-11",
  "./wunderkerzen.js?v=2027-01-01-11",
  "./ohne-bremsen.js?v=2027-01-01-11",
  "./doener.js?v=2027-01-01-11",
  "./goliath.js?v=2027-01-01-11",
  "./riss.js?v=2027-01-01-11",
  "./schwarzes-loch.js?v=2027-01-01-11",
  "./drehtuer.js?v=2027-01-01-11",
  "./schlafwandler.js?v=2027-01-01-11",
  "./boxenstopp.js?v=2027-01-01-11",
  "./tunnelflug-2.js?v=2027-01-01-11",
  "./rueckstoss.js?v=2027-01-01-11",
  "./lavaflucht.js?v=2027-01-01-11",
  "./loch-in-der-wand.js?v=2027-01-01-11",
  "./nicht-blinzeln.js?v=2027-01-01-11",
  "./ringkuh.js?v=2027-01-01-11",
  "./kantoenligeist.js?v=2027-01-01-11",
  "./lasso.js?v=2027-01-01-11",
  "./planetensuppe.js?v=2027-01-01-11",
  "./loch.js?v=2027-01-01-11",
  "./rundlauf.js?v=2027-01-01-11",
  "./laserpunkt.js?v=2027-01-01-11",
  "./kreisel.js?v=2027-01-01-11",
  "./schneeballschlacht.js?v=2027-01-01-11",
  "./gruppenfoto.js?v=2027-01-01-11",
  "./hochwasser.js?v=2027-01-01-11",
  "./kofferraum.js?v=2027-01-01-11",
  "./stosszeit.js?v=2027-01-01-11",
  "./styles.css?v=2027-01-01-11",
  "./vier.css?v=2027-01-01-11",
  "./vierhufe.css?v=2027-01-01-11",
  "./zauberkueche.css?v=2027-01-01-11",
  "./einhornsalon.css?v=2027-01-01-11",
  "./schwungtuch.css?v=2027-01-01-11",
  "./doppelschloss.css?v=2027-01-01-11",
  "./app.webmanifest?v=2027-01-01-11",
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
    "./kacheln.js?v=2027-01-01-11"
  ],
  "fischteich": [
    "./fischteich.html",
    "./fischteich.js?v=2027-01-01-11"
  ],
  "blaetter": [
    "./blaetter.html",
    "./blaetter.js?v=2027-01-01-11"
  ],
  "turmbau": [
    "./turmbau.html",
    "./turmbau.js?v=2027-01-01-11"
  ],
  "bruecke": [
    "./bruecke.html",
    "./bruecke.js?v=2027-01-01-11"
  ],
  "drehscheibe": [
    "./drehscheibe.html",
    "./drehscheibe.js?v=2027-01-01-11"
  ],
  "liane": [
    "./liane.html",
    "./liane.js?v=2027-01-01-11"
  ],
  "tunnelflug": [
    "./tunnelflug.html",
    "./tunnelflug.js?v=2027-01-01-11"
  ],
  "drift": [
    "./drift.html",
    "./drift.js?v=2027-01-01-11"
  ],
  "planeten": [
    "./planeten.html",
    "./planeten.js?v=2027-01-01-11"
  ],
  "mondlandung": [
    "./mondlandung.html",
    "./mondlandung.js?v=2027-01-01-11"
  ],
  "schwerkraft": [
    "./schwerkraft.html",
    "./schwerkraft.js?v=2027-01-01-11"
  ],
  "huegel": [
    "./huegel.html",
    "./huegel.js?v=2027-01-01-11"
  ],
  "ballon": [
    "./ballon.html",
    "./ballon.js?v=2027-01-01-11"
  ],
  "slalom": [
    "./slalom.html",
    "./slalom.js?v=2027-01-01-11"
  ],
  "frosch": [
    "./frosch.html",
    "./frosch.js?v=2027-01-01-11"
  ],
  "kranhafen": [
    "./kranhafen.html",
    "./kranhafen.js?v=2027-01-01-11"
  ],
  "seiltaenzer": [
    "./seiltaenzer.html",
    "./seiltaenzer.js?v=2027-01-01-11"
  ],
  "draht": [
    "./draht.html",
    "./draht.js?v=2027-01-01-11"
  ],
  "spuren": [
    "./spuren.html",
    "./spuren.js?v=2027-01-01-11"
  ],
  "ball": [
    "./ball.html",
    "./ball.js?v=2027-01-01-11"
  ],
  "jongleur": [
    "./jongleur.html",
    "./jongleur.js?v=2027-01-01-11"
  ],
  "turmspringen": [
    "./turmspringen.html",
    "./turmspringen.js?v=2027-01-01-11"
  ],
  "fallschirm": [
    "./fallschirm.html",
    "./fallschirm.js?v=2027-01-01-11"
  ],
  "holzfaeller": [
    "./holzfaeller.html",
    "./holzfaeller.js?v=2027-01-01-11"
  ],
  "fledermaus": [
    "./fledermaus.html",
    "./fledermaus.js?v=2027-01-01-11"
  ],
  "ninja": [
    "./ninja.html",
    "./ninja.js?v=2027-01-01-11"
  ],
  "freitaucher": [
    "./freitaucher.html",
    "./freitaucher.js?v=2027-01-01-11"
  ],
  "schwarm": [
    "./schwarm.html",
    "./schwarm.js?v=2027-01-01-11"
  ],
  "welle": [
    "./welle.html",
    "./welle.js?v=2027-01-01-11"
  ],
  "steinhuepfer": [
    "./steinhuepfer.html",
    "./steinhuepfer.js?v=2027-01-01-11"
  ],
  "eiskanal": [
    "./eiskanal.html",
    "./eiskanal.js?v=2027-01-01-11"
  ],
  "felsflug": [
    "./felsflug.html",
    "./felsflug.js?v=2027-01-01-11"
  ],
  "zahlengleis": [
    "./zahlengleis.html",
    "./zahlengleis.js?v=2027-01-01-11"
  ],
  "heizer": [
    "./heizer.html",
    "./heizer.js?v=2027-01-01-11"
  ],
  "hammerwurf": [
    "./hammerwurf.html",
    "./hammerwurf.js?v=2027-01-01-11"
  ],
  "entenfamilie": [
    "./entenfamilie.html",
    "./entenfamilie.js?v=2027-01-01-11"
  ],
  "grubenlore": [
    "./grubenlore.html",
    "./grubenlore.js?v=2027-01-01-11"
  ],
  "rotoren": [
    "./rotoren.html",
    "./rotoren.js?v=2027-01-01-11"
  ],
  "augenmass": [
    "./augenmass.html",
    "./augenmass.js?v=2027-01-01-11"
  ],
  "feuerseil": [
    "./feuerseil.html",
    "./feuerseil.js?v=2027-01-01-11"
  ],
  "flaggen": [
    "./flaggen.html",
    "./flaggen.js?v=2027-01-01-11"
  ],
  "zeitgefuehl": [
    "./zeitgefuehl.html",
    "./zeitgefuehl.js?v=2027-01-01-11"
  ],
  "kletterwand": [
    "./kletterwand.html",
    "./kletterwand.js?v=2027-01-01-11"
  ],
  "freihand": [
    "./freihand.html",
    "./freihand.js?v=2027-01-01-11"
  ],
  "kopfkino": [
    "./kopfkino.html",
    "./kopfkino.js?v=2027-01-01-11"
  ],
  "eisstock": [
    "./eisstock.html",
    "./eisstock.js?v=2027-01-01-11"
  ],
  "gratwanderung": [
    "./gratwanderung.html",
    "./gratwanderung.js?v=2027-01-01-11"
  ],
  "kaminfeger": [
    "./kaminfeger.html",
    "./kaminfeger.js?v=2027-01-01-11"
  ],
  "dachlaeufer": [
    "./dachlaeufer.html",
    "./dachlaeufer.js?v=2027-01-01-11"
  ],
  "stampfwerk": [
    "./stampfwerk.html",
    "./stampfwerk.js?v=2027-01-01-11"
  ],
  "bienenflug": [
    "./bienenflug.html",
    "./bienenflug.js?v=2027-01-01-11"
  ],
  "marsrover": [
    "./marsrover.html",
    "./marsrover.js?v=2027-01-01-11"
  ],
  "spiegelsee": [
    "./spiegelsee.html",
    "./spiegelsee.js?v=2027-01-01-11"
  ],
  "seifenblase": [
    "./seifenblase.html",
    "./seifenblase.js?v=2027-01-01-11"
  ],
  "wasserlaeufer": [
    "./wasserlaeufer.html",
    "./wasserlaeufer.js?v=2027-01-01-11"
  ],
  "polwechsel": [
    "./polwechsel.html",
    "./polwechsel.js?v=2027-01-01-11"
  ],
  "liftboy": [
    "./liftboy.html",
    "./liftboy.js?v=2027-01-01-11"
  ],
  "glockenturm": [
    "./glockenturm.html",
    "./glockenturm.js?v=2027-01-01-11"
  ],
  "kugelfisch": [
    "./kugelfisch.html",
    "./kugelfisch.js?v=2027-01-01-11"
  ],
  "schneeball": [
    "./schneeball.html",
    "./schneeball.js?v=2027-01-01-11"
  ],
  "heckenlaeufer": [
    "./heckenlaeufer.html",
    "./heckenlaeufer.js?v=2027-01-01-11"
  ],
  "flipperturm": [
    "./flipperturm.html",
    "./flipperturm.js?v=2027-01-01-11"
  ],
  "brio-bahn": [
    "./brio-bahn.html",
    "./brio-bahn.js?v=2027-01-01-11"
  ],
  "drehwelt": [
    "./drehwelt.html",
    "./drehwelt.js?v=2027-01-01-11"
  ],
  "haengebruecke": [
    "./haengebruecke.html",
    "./haengebruecke.js?v=2027-01-01-11"
  ],
  "zeitdreher": [
    "./zeitdreher.html",
    "./zeitdreher.js?v=2027-01-01-11"
  ],
  "duenneseis": [
    "./duenneseis.html",
    "./duenneseis.js?v=2027-01-01-11"
  ],
  "huetehund": [
    "./huetehund.html",
    "./huetehund.js?v=2027-01-01-11"
  ],
  "kreidebahn": [
    "./kreidebahn.html",
    "./kreidebahn.js?v=2027-01-01-11"
  ],
  "feuerwerker": [
    "./feuerwerker.html",
    "./feuerwerker.js?v=2027-01-01-11"
  ],
  "blitzfaenger": [
    "./blitzfaenger.html",
    "./blitzfaenger.js?v=2027-01-01-11"
  ],
  "lawinenpieps": [
    "./lawinenpieps.html",
    "./lawinenpieps.js?v=2027-01-01-11"
  ],
  "dominobahn": [
    "./dominobahn.html",
    "./dominobahn.js?v=2027-01-01-11"
  ],
  "schneemann": [
    "./schneemann.html",
    "./schneemann.js?v=2027-01-01-11"
  ],
  "sturmauge": [
    "./sturmauge.html",
    "./sturmauge.js?v=2027-01-01-11"
  ],
  "hackbrett": [
    "./hackbrett.html",
    "./hackbrett.js?v=2027-01-01-11"
  ],
  "abseilen": [
    "./abseilen.html",
    "./abseilen.js?v=2027-01-01-11"
  ],
  "flohzirkus": [
    "./flohzirkus.html",
    "./flohzirkus.js?v=2027-01-01-11"
  ],
  "toeffli": [
    "./toeffli.html",
    "./toeffli.js?v=2027-01-01-11"
  ],
  "leuchtturm": [
    "./leuchtturm.html",
    "./leuchtturm.js?v=2027-01-01-11"
  ],
  "doppelgaenger": [
    "./doppelgaenger.html",
    "./doppelgaenger.js?v=2027-01-01-11"
  ],
  "spiegelkabinett": [
    "./spiegelkabinett.html",
    "./spiegelkabinett.js?v=2027-01-01-11"
  ],
  "pickel": [
    "./pickel.html",
    "./pickel.js?v=2027-01-01-11"
  ],
  "gluehwurm": [
    "./gluehwurm.html",
    "./gluehwurm.js?v=2027-01-01-11"
  ],
  "tresor": [
    "./tresor.html",
    "./tresor.js?v=2027-01-01-11"
  ],
  "fluglotse": [
    "./fluglotse.html",
    "./fluglotse.js?v=2027-01-01-11"
  ],
  "eisbohrer": [
    "./eisbohrer.html",
    "./eisbohrer.js?v=2027-01-01-11"
  ],
  "zuendschnur": [
    "./zuendschnur.html",
    "./zuendschnur.js?v=2027-01-01-11"
  ],
  "eispalast": [
    "./eispalast.html",
    "./eispalast.js?v=2027-01-01-11"
  ],
  "schattentheater": [
    "./schattentheater.html",
    "./schattentheater.js?v=2027-01-01-11"
  ],
  "laternenanzuender": [
    "./laternenanzuender.html",
    "./laternenanzuender.js?v=2027-01-01-11"
  ],
  "klavierzuegler": [
    "./klavierzuegler.html",
    "./klavierzuegler.js?v=2027-01-01-11"
  ],
  "trychler": [
    "./trychler.html",
    "./trychler.js?v=2027-01-01-11"
  ],
  "apfelschuss": [
    "./apfelschuss.html",
    "./apfelschuss.js?v=2027-01-01-11"
  ],
  "musketier": [
    "./musketier.html",
    "./musketier.js?v=2027-01-01-11"
  ],
  "motte": [
    "./motte.html",
    "./motte.js?v=2027-01-01-11"
  ],
  "kaleidoskop": [
    "./kaleidoskop.html",
    "./kaleidoskop.js?v=2027-01-01-11"
  ],
  "zapping": [
    "./zapping.html",
    "./zapping.js?v=2027-01-01-11"
  ],
  "roesselsprung": [
    "./roesselsprung.html",
    "./roesselsprung.js?v=2027-01-01-11"
  ],
  "jahreszeiten": [
    "./jahreszeiten.html",
    "./jahreszeiten.js?v=2027-01-01-11"
  ],
  "fuchs": [
    "./fuchs.html",
    "./fuchs.js?v=2027-01-01-11"
  ],
  "drachenkampf": [
    "./drachenkampf.html",
    "./drachenkampf.js?v=2027-01-01-11"
  ],
  "toepferscheibe": [
    "./toepferscheibe.html",
    "./toepferscheibe.js?v=2027-01-01-11"
  ],
  "boxbude": [
    "./boxbude.html",
    "./boxbude.js?v=2027-01-01-11"
  ],
  "champagner": [
    "./champagner.html",
    "./champagner.js?v=2027-01-01-11"
  ],
  "abbruch": [
    "./abbruch.html",
    "./abbruch.js?v=2027-01-01-11"
  ],
  "fahnenschwinger": [
    "./fahnenschwinger.html",
    "./fahnenschwinger.js?v=2027-01-01-11"
  ],
  "hosenlupf": [
    "./hosenlupf.html",
    "./hosenlupf.js?v=2027-01-01-11"
  ],
  "primadonna": [
    "./primadonna.html",
    "./primadonna.js?v=2027-01-01-11"
  ],
  "geisselchloepfer": [
    "./geisselchloepfer.html",
    "./geisselchloepfer.js?v=2027-01-01-11"
  ],
  "burgbelagerung": [
    "./burgbelagerung.html",
    "./burgbelagerung.js?v=2027-01-01-11"
  ],
  "kugellabyrinth": [
    "./kugellabyrinth.html",
    "./kugellabyrinth.js?v=2027-01-01-11"
  ],
  "wanderfalke": [
    "./wanderfalke.html",
    "./wanderfalke.js?v=2027-01-01-11"
  ],
  "wunderkerzen": [
    "./wunderkerzen.html",
    "./wunderkerzen.js?v=2027-01-01-11"
  ],
  "ohne-bremsen": [
    "./ohne-bremsen.html",
    "./ohne-bremsen.js?v=2027-01-01-11"
  ],
  "doener": [
    "./doener.html",
    "./doener.js?v=2027-01-01-11"
  ],
  "goliath": [
    "./goliath.html",
    "./goliath.js?v=2027-01-01-11"
  ],
  "riss": [
    "./riss.html",
    "./riss.js?v=2027-01-01-11"
  ],
  "schwarzes-loch": [
    "./schwarzes-loch.html",
    "./schwarzes-loch.js?v=2027-01-01-11"
  ],
  "drehtuer": [
    "./drehtuer.html",
    "./drehtuer.js?v=2027-01-01-11"
  ],
  "schlafwandler": [
    "./schlafwandler.html",
    "./schlafwandler.js?v=2027-01-01-11"
  ],
  "boxenstopp": [
    "./boxenstopp.html",
    "./boxenstopp.js?v=2027-01-01-11"
  ],
  "tunnelflug-2": [
    "./tunnelflug-2.html",
    "./tunnelflug-2.js?v=2027-01-01-11"
  ],
  "rueckstoss": [
    "./rueckstoss.html",
    "./rueckstoss.js?v=2027-01-01-11"
  ],
  "lavaflucht": [
    "./lavaflucht.html",
    "./lavaflucht.js?v=2027-01-01-11"
  ],
  "loch-in-der-wand": [
    "./loch-in-der-wand.html",
    "./loch-in-der-wand.js?v=2027-01-01-11"
  ],
  "nicht-blinzeln": [
    "./nicht-blinzeln.html",
    "./nicht-blinzeln.js?v=2027-01-01-11"
  ],
  "ringkuh": [
    "./ringkuh.html",
    "./ringkuh.js?v=2027-01-01-11"
  ],
  "kantoenligeist": [
    "./kantoenligeist.html",
    "./kantoenligeist.js?v=2027-01-01-11"
  ],
  "lasso": [
    "./lasso.html",
    "./lasso.js?v=2027-01-01-11"
  ],
  "planetensuppe": [
    "./planetensuppe.html",
    "./planetensuppe.js?v=2027-01-01-11"
  ],
  "loch": [
    "./loch.html",
    "./loch.js?v=2027-01-01-11"
  ],
  "rundlauf": [
    "./rundlauf.html",
    "./rundlauf.js?v=2027-01-01-11"
  ],
  "laserpunkt": [
    "./laserpunkt.html",
    "./laserpunkt.js?v=2027-01-01-11"
  ],
  "kreisel": [
    "./kreisel.html",
    "./kreisel.js?v=2027-01-01-11"
  ],
  "schneeballschlacht": [
    "./schneeballschlacht.html",
    "./schneeballschlacht.js?v=2027-01-01-11"
  ],
  "gruppenfoto": [
    "./gruppenfoto.html",
    "./gruppenfoto.js?v=2027-01-01-11"
  ],
  "hochwasser": [
    "./hochwasser.html",
    "./hochwasser.js?v=2027-01-01-11"
  ],
  "kofferraum": [
    "./kofferraum.html",
    "./kofferraum.js?v=2027-01-01-11"
  ],
  "stosszeit": [
    "./stosszeit.html",
    "./stosszeit.js?v=2027-01-01-11"
  ]
};

// Je Spielseite der Ordner mit ihren grossen Dateien: Bilder, Modelle und Klänge
// von «Ohne Bremsen», gut 16 MB, und die Bilder von «Döner», knapp 6 MB. Sie
// liegen in einem eigenen Zwischenspeicher, den eine neue Fassung der App nicht
// wegwirft – neu geholt werden sie erst, wenn ihre eigene Nummer (stand)
// steigt. In die Installation kommen sie nicht: Geholt werden sie beim Spielen,
// oder wenn ein Turnier das Spiel enthält.
const GROSSE_DATEIEN = {
  "brio-bahn": {
    "ordner": "/bilder/brio-bahn/",
    "stand": "?v=3",
    "dateien": [
      "./bilder/brio-bahn/falten.webp",
      "./bilder/brio-bahn/gerade-s.webp",
      "./bilder/brio-bahn/gerade-w.webp",
      "./bilder/brio-bahn/haeuser.webp",
      "./bilder/brio-bahn/hausschatten.webp",
      "./bilder/brio-bahn/kurven.webp",
      "./bilder/brio-bahn/scheiben.webp",
      "./bilder/brio-bahn/scheibenschatten.webp",
      "./bilder/brio-bahn/tunnel.webp",
      "./bilder/brio-bahn/tunnelschatten.webp",
      "./bilder/brio-bahn/wolle.webp",
      "./bilder/brio-bahn/zug-form.webp",
      "./bilder/brio-bahn/zug.webp",
      "./bilder/brio-bahn/zugschatten.webp"
    ]
  },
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
      "./bilder/doener/trychler.webp",
      "./bilder/doener/zwiebel0.webp",
      "./bilder/doener/zwiebel1.webp",
      "./bilder/doener/zwiebel2.webp",
      "./bilder/doener/zwiebel3.webp",
      "./bilder/doener/zwiebel4.webp"
    ]
  },
  "goliath": {
    "ordner": "/bilder/goliath/",
    "stand": "?v=1",
    "dateien": [
      "./bilder/goliath/fahne.webp",
      "./bilder/goliath/fels.webp",
      "./bilder/goliath/fx-feuer.webp",
      "./bilder/goliath/fx-staub.webp",
      "./bilder/goliath/fx-stoss.webp",
      "./bilder/goliath/glieder.webp",
      "./bilder/goliath/griffe.webp",
      "./bilder/goliath/hand-koenigin-l.webp",
      "./bilder/goliath/hand-koenigin-r.webp",
      "./bilder/goliath/hand-titan-l.webp",
      "./bilder/goliath/hand-titan-r.webp",
      "./bilder/goliath/himmel-koenigin-hoch.webp",
      "./bilder/goliath/himmel-koenigin-quer.webp",
      "./bilder/goliath/himmel-koenigin2-hoch.webp",
      "./bilder/goliath/himmel-koenigin2-quer.webp",
      "./bilder/goliath/himmel-leviathan-hoch.webp",
      "./bilder/goliath/himmel-leviathan-quer.webp",
      "./bilder/goliath/himmel-leviathan2-hoch.webp",
      "./bilder/goliath/himmel-leviathan2-quer.webp",
      "./bilder/goliath/himmel-titan-hoch.webp",
      "./bilder/goliath/himmel-titan-quer.webp",
      "./bilder/goliath/himmel-titan2-hoch.webp",
      "./bilder/goliath/himmel-titan2-quer.webp",
      "./bilder/goliath/koenigin-k.webp",
      "./bilder/goliath/koenigin-n.webp",
      "./bilder/goliath/koenigin.webp",
      "./bilder/goliath/leviathan-k.webp",
      "./bilder/goliath/leviathan-n.webp",
      "./bilder/goliath/leviathan.webp",
      "./bilder/goliath/seil.webp",
      "./bilder/goliath/teile.webp",
      "./bilder/goliath/tentakel.webp",
      "./bilder/goliath/titan-k.webp",
      "./bilder/goliath/titan-n.webp",
      "./bilder/goliath/titan.webp"
    ]
  },
  "riss": {
    "ordner": "/bilder/riss/",
    "stand": "?v=1",
    "dateien": [
      "./bilder/riss/dschungel-boden.webp",
      "./bilder/riss/dschungel-dinge.webp",
      "./bilder/riss/dschungel-ebene.webp",
      "./bilder/riss/dschungel-hinten.webp",
      "./bilder/riss/dschungel-hintenb.webp",
      "./bilder/riss/eis-boden.webp",
      "./bilder/riss/eis-dinge.webp",
      "./bilder/riss/eis-ebene.webp",
      "./bilder/riss/eis-hinten.webp",
      "./bilder/riss/eis-hintenb.webp",
      "./bilder/riss/kurier.webp",
      "./bilder/riss/meer-boden.webp",
      "./bilder/riss/meer-dinge.webp",
      "./bilder/riss/meer-ebene.webp",
      "./bilder/riss/meer-hinten.webp",
      "./bilder/riss/meer-hintenb.webp",
      "./bilder/riss/morgen-boden.webp",
      "./bilder/riss/morgen-dinge.webp",
      "./bilder/riss/morgen-ebene.webp",
      "./bilder/riss/morgen-hinten.webp",
      "./bilder/riss/morgen-hintenb.webp",
      "./bilder/riss/neon-boden.webp",
      "./bilder/riss/neon-dinge.webp",
      "./bilder/riss/neon-ebene.webp",
      "./bilder/riss/neon-hinten.webp",
      "./bilder/riss/neon-hintenb.webp",
      "./bilder/riss/salz-boden.webp",
      "./bilder/riss/salz-dinge.webp",
      "./bilder/riss/salz-ebene.webp",
      "./bilder/riss/salz-hinten.webp",
      "./bilder/riss/salz-hintenb.webp"
    ]
  },
  "schwarzes-loch": {
    "ordner": "/bilder/schwarzes-loch/",
    "stand": "?v=1",
    "dateien": [
      "./bilder/schwarzes-loch/bogen.webp",
      "./bilder/schwarzes-loch/friedhof-t.webp",
      "./bilder/schwarzes-loch/friedhof.webp",
      "./bilder/schwarzes-loch/mond-t.webp",
      "./bilder/schwarzes-loch/mond.webp",
      "./bilder/schwarzes-loch/nebel-t.webp",
      "./bilder/schwarzes-loch/nebel.webp",
      "./bilder/schwarzes-loch/nova-t.webp",
      "./bilder/schwarzes-loch/nova.webp",
      "./bilder/schwarzes-loch/pulsar-t.webp",
      "./bilder/schwarzes-loch/pulsar.webp",
      "./bilder/schwarzes-loch/relief.webp",
      "./bilder/schwarzes-loch/sonnen-t.webp",
      "./bilder/schwarzes-loch/sonnen.webp"
    ]
  },
  "drehtuer": {
    "ordner": "/bilder/drehtuer/",
    "stand": "?v=1",
    "dateien": [
      "./bilder/drehtuer/ende.webp",
      "./bilder/drehtuer/gaeste.webp",
      "./bilder/drehtuer/grund.webp",
      "./bilder/drehtuer/stoff.webp"
    ]
  },
  "schlafwandler": {
    "ordner": "/bilder/schlafwandler/",
    "stand": "?v=3",
    "dateien": [
      "./bilder/schlafwandler/dach-k.webp",
      "./bilder/schlafwandler/dach.webp",
      "./bilder/schlafwandler/estrich-k.webp",
      "./bilder/schlafwandler/estrich.webp",
      "./bilder/schlafwandler/fahrt-k.webp",
      "./bilder/schlafwandler/fahrt.webp",
      "./bilder/schlafwandler/ferne-k.webp",
      "./bilder/schlafwandler/ferne.webp",
      "./bilder/schlafwandler/gasse-k.webp",
      "./bilder/schlafwandler/gasse.webp",
      "./bilder/schlafwandler/haeuser1-k.webp",
      "./bilder/schlafwandler/haeuser1.webp",
      "./bilder/schlafwandler/haeuser2-k.webp",
      "./bilder/schlafwandler/haeuser2.webp",
      "./bilder/schlafwandler/himmel-k.webp",
      "./bilder/schlafwandler/himmel.webp",
      "./bilder/schlafwandler/keller-k.webp",
      "./bilder/schlafwandler/keller.webp",
      "./bilder/schlafwandler/mitte-k.webp",
      "./bilder/schlafwandler/mitte.webp",
      "./bilder/schlafwandler/mond-k.webp",
      "./bilder/schlafwandler/mond.webp",
      "./bilder/schlafwandler/neon-k.webp",
      "./bilder/schlafwandler/neon.webp",
      "./bilder/schlafwandler/pflaster-k.webp",
      "./bilder/schlafwandler/pflaster.webp",
      "./bilder/schlafwandler/puppe-k.webp",
      "./bilder/schlafwandler/puppe.webp",
      "./bilder/schlafwandler/salon-k.webp",
      "./bilder/schlafwandler/salon.webp",
      "./bilder/schlafwandler/tafel-k.webp",
      "./bilder/schlafwandler/tafel.webp",
      "./bilder/schlafwandler/tore-k.webp",
      "./bilder/schlafwandler/tore.webp",
      "./bilder/schlafwandler/traum-k.webp",
      "./bilder/schlafwandler/traum.webp",
      "./bilder/schlafwandler/turm-k.webp",
      "./bilder/schlafwandler/turm.webp",
      "./bilder/schlafwandler/uhrwerk-k.webp",
      "./bilder/schlafwandler/uhrwerk.webp",
      "./bilder/schlafwandler/wolken-k.webp",
      "./bilder/schlafwandler/wolken.webp"
    ]
  },
  "boxenstopp": {
    "ordner": "/bilder/boxenstopp/",
    "stand": "?v=2",
    "dateien": [
      "./bilder/boxenstopp/ampel.webp",
      "./bilder/boxenstopp/bank.webp",
      "./bilder/boxenstopp/boden.webp",
      "./bilder/boxenstopp/decke.webp",
      "./bilder/boxenstopp/deckelzu.webp",
      "./bilder/boxenstopp/dreck-0.webp",
      "./bilder/boxenstopp/dreck-1.webp",
      "./bilder/boxenstopp/dreck-2.webp",
      "./bilder/boxenstopp/dreck-3.webp",
      "./bilder/boxenstopp/eismann.webp",
      "./bilder/boxenstopp/f-gelb.webp",
      "./bilder/boxenstopp/f-glace.webp",
      "./bilder/boxenstopp/f-kaese.webp",
      "./bilder/boxenstopp/f-kuh.webp",
      "./bilder/boxenstopp/f-leichen.webp",
      "./bilder/boxenstopp/f-post.webp",
      "./bilder/boxenstopp/f-rot.webp",
      "./bilder/boxenstopp/f-seifenkiste.webp",
      "./bilder/boxenstopp/f-taxi.webp",
      "./bilder/boxenstopp/f-traktor.webp",
      "./bilder/boxenstopp/f-tuerkis.webp",
      "./bilder/boxenstopp/fern-0.webp",
      "./bilder/boxenstopp/fern-1.webp",
      "./bilder/boxenstopp/fern-2.webp",
      "./bilder/boxenstopp/fern-3.webp",
      "./bilder/boxenstopp/flamme.webp",
      "./bilder/boxenstopp/g-gelb.webp",
      "./bilder/boxenstopp/g-glace.webp",
      "./bilder/boxenstopp/g-kaese.webp",
      "./bilder/boxenstopp/g-kuh.webp",
      "./bilder/boxenstopp/g-leichen.webp",
      "./bilder/boxenstopp/g-post.webp",
      "./bilder/boxenstopp/g-rot.webp",
      "./bilder/boxenstopp/g-seifenkiste.webp",
      "./bilder/boxenstopp/g-taxi.webp",
      "./bilder/boxenstopp/g-traktor.webp",
      "./bilder/boxenstopp/g-tuerkis.webp",
      "./bilder/boxenstopp/gestell.webp",
      "./bilder/boxenstopp/gummi.webp",
      "./bilder/boxenstopp/hand.webp",
      "./bilder/boxenstopp/hochzeit.webp",
      "./bilder/boxenstopp/huhn.webp",
      "./bilder/boxenstopp/loescher.webp",
      "./bilder/boxenstopp/mutter.webp",
      "./bilder/boxenstopp/nabe.webp",
      "./bilder/boxenstopp/nase-gelb.webp",
      "./bilder/boxenstopp/nase-kuh.webp",
      "./bilder/boxenstopp/nase-rot.webp",
      "./bilder/boxenstopp/nase-tuerkis.webp",
      "./bilder/boxenstopp/nasekaputt-gelb.webp",
      "./bilder/boxenstopp/nasekaputt-kuh.webp",
      "./bilder/boxenstopp/nasekaputt-rot.webp",
      "./bilder/boxenstopp/nasekaputt-tuerkis.webp",
      "./bilder/boxenstopp/pfuetze.webp",
      "./bilder/boxenstopp/posten.webp",
      "./bilder/boxenstopp/postenliegt.webp",
      "./bilder/boxenstopp/postenschlaf.webp",
      "./bilder/boxenstopp/r-alt.webp",
      "./bilder/boxenstopp/r-platt.webp",
      "./bilder/boxenstopp/r-regen.webp",
      "./bilder/boxenstopp/r-slick.webp",
      "./bilder/boxenstopp/r-spikes.webp",
      "./bilder/boxenstopp/reporterdreh.webp",
      "./bilder/boxenstopp/reporterin.webp",
      "./bilder/boxenstopp/saeule.webp",
      "./bilder/boxenstopp/schrauber.webp",
      "./bilder/boxenstopp/schwamm.webp",
      "./bilder/boxenstopp/stutzen.webp",
      "./bilder/boxenstopp/uhr.webp",
      "./bilder/boxenstopp/w-gelb.webp",
      "./bilder/boxenstopp/w-glace.webp",
      "./bilder/boxenstopp/w-kaese.webp",
      "./bilder/boxenstopp/w-kuh.webp",
      "./bilder/boxenstopp/w-leichen.webp",
      "./bilder/boxenstopp/w-post.webp",
      "./bilder/boxenstopp/w-rot.webp",
      "./bilder/boxenstopp/w-seifenkiste.webp",
      "./bilder/boxenstopp/w-taxi.webp",
      "./bilder/boxenstopp/w-traktor.webp",
      "./bilder/boxenstopp/w-tuerkis.webp",
      "./bilder/boxenstopp/zapf.webp"
    ]
  },
  "tunnelflug-2": {
    "ordner": "/bilder/tunnelflug-2/",
    "stand": "?v=2",
    "dateien": [
      "./bilder/tunnelflug-2/dschungel-bilder.webp",
      "./bilder/tunnelflug-2/dschungel-himmel.webp",
      "./bilder/tunnelflug-2/dschungel-stoff.webp",
      "./bilder/tunnelflug-2/eis-bilder.webp",
      "./bilder/tunnelflug-2/eis-himmel.webp",
      "./bilder/tunnelflug-2/eis-stoff.webp",
      "./bilder/tunnelflug-2/gaeste-bilder.webp",
      "./bilder/tunnelflug-2/kristall-bilder.webp",
      "./bilder/tunnelflug-2/kristall-himmel.webp",
      "./bilder/tunnelflug-2/kristall-stoff.webp",
      "./bilder/tunnelflug-2/neon-bilder.webp",
      "./bilder/tunnelflug-2/neon-himmel.webp",
      "./bilder/tunnelflug-2/neon-stoff.webp",
      "./bilder/tunnelflug-2/orbit-bilder.webp",
      "./bilder/tunnelflug-2/orbit-himmel.webp",
      "./bilder/tunnelflug-2/orbit-stoff.webp",
      "./bilder/tunnelflug-2/vulkan-bilder.webp",
      "./bilder/tunnelflug-2/vulkan-himmel.webp",
      "./bilder/tunnelflug-2/vulkan-stoff.webp"
    ]
  },
  "rueckstoss": {
    "ordner": "/bilder/rueckstoss/",
    "stand": "?v=1",
    "dateien": [
      "./bilder/rueckstoss/blitz.webp",
      "./bilder/rueckstoss/dinge.webp",
      "./bilder/rueckstoss/himmel-0.webp",
      "./bilder/rueckstoss/himmel-1.webp",
      "./bilder/rueckstoss/himmel-2.webp",
      "./bilder/rueckstoss/himmel-3.webp",
      "./bilder/rueckstoss/himmel-4.webp",
      "./bilder/rueckstoss/himmel-5.webp",
      "./bilder/rueckstoss/himmel-6.webp",
      "./bilder/rueckstoss/rauch.webp",
      "./bilder/rueckstoss/wolken.webp"
    ]
  },
  "lavaflucht": {
    "ordner": "/bilder/lavaflucht/",
    "stand": "?v=1",
    "dateien": [
      "./bilder/lavaflucht/dinge.webp",
      "./bilder/lavaflucht/erde0.webp",
      "./bilder/lavaflucht/erde1.webp",
      "./bilder/lavaflucht/erde2.webp",
      "./bilder/lavaflucht/erde3.webp",
      "./bilder/lavaflucht/erde4.webp",
      "./bilder/lavaflucht/erde5.webp",
      "./bilder/lavaflucht/erde6.webp",
      "./bilder/lavaflucht/erde7.webp",
      "./bilder/lavaflucht/fels.webp",
      "./bilder/lavaflucht/himmel.webp",
      "./bilder/lavaflucht/knochen.webp",
      "./bilder/lavaflucht/kristall.webp",
      "./bilder/lavaflucht/lava.webp",
      "./bilder/lavaflucht/maul.webp",
      "./bilder/lavaflucht/vulkan.webp"
    ]
  },
  "lasso": {
    "ordner": "/bilder/lasso/",
    "stand": "?v=1",
    "dateien": [
      "./bilder/lasso/land-canyon-h.webp",
      "./bilder/lasso/land-canyon-q.webp",
      "./bilder/lasso/land-furt-h.webp",
      "./bilder/lasso/land-furt-q.webp",
      "./bilder/lasso/land-gewitter-h.webp",
      "./bilder/lasso/land-gewitter-q.webp",
      "./bilder/lasso/land-lager-h.webp",
      "./bilder/lasso/land-lager-q.webp",
      "./bilder/lasso/land-praerie-h.webp",
      "./bilder/lasso/land-praerie-q.webp",
      "./bilder/lasso/reiter.webp",
      "./bilder/lasso/teile.webp",
      "./bilder/lasso/tiere.webp"
    ]
  },
  "loch": {
    "ordner": "/loch/",
    "stand": "?v=1",
    "dateien": [
      "./loch/alm.webp",
      "./loch/asphalt.webp",
      "./loch/auto.webp",
      "./loch/baeume.webp",
      "./loch/buesche.webp",
      "./loch/burg.webp",
      "./loch/chalet.webp",
      "./loch/chalet2.webp",
      "./loch/dach.webp",
      "./loch/erde.webp",
      "./loch/f-beton.webp",
      "./loch/f-glas.webp",
      "./loch/f-stein.webp",
      "./loch/f-wohn.webp",
      "./loch/fels.webp",
      "./loch/gipfel.webp",
      "./loch/heuballen.webp",
      "./loch/hof.webp",
      "./loch/k-blech.mp3",
      "./loch/k-donner.mp3",
      "./loch/k-geroell.mp3",
      "./loch/k-grollen.mp3",
      "./loch/k-haus1.mp3",
      "./loch/k-haus2.mp3",
      "./loch/k-stein.mp3",
      "./loch/kanne.webp",
      "./loch/kirche.webp",
      "./loch/kuh.webp",
      "./loch/modelle.bin",
      "./loch/panorama.webp",
      "./loch/postauto.webp",
      "./loch/schaf.webp",
      "./loch/stadel.webp",
      "./loch/stadion.webp",
      "./loch/staub.webp",
      "./loch/tanne.webp",
      "./loch/three.js",
      "./loch/traktor.webp",
      "./loch/wand.webp",
      "./loch/wanderer.webp",
      "./loch/wiese.webp"
    ]
  },
  "kreisel": {
    "ordner": "/bilder/kreisel/",
    "stand": "?v=1",
    "dateien": [
      "./bilder/kreisel/autos-l.webp",
      "./bilder/kreisel/autos.webp",
      "./bilder/kreisel/dorf-hoch-abend.webp",
      "./bilder/kreisel/dorf-hoch-morgen.webp",
      "./bilder/kreisel/dorf-hoch-nacht.webp",
      "./bilder/kreisel/dorf-hoch-regen.webp",
      "./bilder/kreisel/dorf-hoch-schnee.webp",
      "./bilder/kreisel/dorf-quer-abend.webp",
      "./bilder/kreisel/dorf-quer-morgen.webp",
      "./bilder/kreisel/dorf-quer-nacht.webp",
      "./bilder/kreisel/dorf-quer-regen.webp",
      "./bilder/kreisel/dorf-quer-schnee.webp",
      "./bilder/kreisel/fest-l.webp",
      "./bilder/kreisel/fest.webp",
      "./bilder/kreisel/klein.webp",
      "./bilder/kreisel/lang.webp",
      "./bilder/kreisel/rudel.webp",
      "./bilder/kreisel/schatten.webp",
      "./bilder/kreisel/schwer-l.webp",
      "./bilder/kreisel/schwer.webp"
    ]
  },
  "stosszeit": {
    "ordner": "/bilder/stosszeit/",
    "stand": "?v=1",
    "dateien": [
      "./bilder/stosszeit/fenster.webp",
      "./bilder/stosszeit/haus.webp",
      "./bilder/stosszeit/kleid.webp",
      "./bilder/stosszeit/leute.webp",
      "./bilder/stosszeit/stadt-nacht.webp",
      "./bilder/stosszeit/stadt-tag.webp",
      "./bilder/stosszeit/teile.webp"
    ]
  },
  "einhorninsel": {
    "ordner": "/bilder/einhorninsel/",
    "stand": "?v=2",
    "dateien": [
      "./bilder/einhorninsel/b-backstube.webp",
      "./bilder/einhorninsel/b-box.webp",
      "./bilder/einhorninsel/b-box2.webp",
      "./bilder/einhorninsel/b-box3.webp",
      "./bilder/einhorninsel/b-box4.webp",
      "./bilder/einhorninsel/b-box5.webp",
      "./bilder/einhorninsel/b-bruecke.webp",
      "./bilder/einhorninsel/b-bucht.webp",
      "./bilder/einhorninsel/b-burg.webp",
      "./bilder/einhorninsel/b-dorf.webp",
      "./bilder/einhorninsel/b-finale.webp",
      "./bilder/einhorninsel/b-fluester.webp",
      "./bilder/einhorninsel/b-frost.webp",
      "./bilder/einhorninsel/b-garten.webp",
      "./bilder/einhorninsel/b-geheim.webp",
      "./bilder/einhorninsel/b-grotte.webp",
      "./bilder/einhorninsel/b-himmel.webp",
      "./bilder/einhorninsel/b-kerker.webp",
      "./bilder/einhorninsel/b-klinik.webp",
      "./bilder/einhorninsel/b-koenigin.webp",
      "./bilder/einhorninsel/b-lagune.webp",
      "./bilder/einhorninsel/b-lichtung.webp",
      "./bilder/einhorninsel/b-mine.webp",
      "./bilder/einhorninsel/b-nacht.webp",
      "./bilder/einhorninsel/b-nachtflug.webp",
      "./bilder/einhorninsel/b-palast.webp",
      "./bilder/einhorninsel/b-raeuber.webp",
      "./bilder/einhorninsel/b-reitplatz.webp",
      "./bilder/einhorninsel/b-saal.webp",
      "./bilder/einhorninsel/b-stall.webp",
      "./bilder/einhorninsel/b-sternsaal.webp",
      "./bilder/einhorninsel/b-sturm.webp",
      "./bilder/einhorninsel/b-tag.webp",
      "./bilder/einhorninsel/b-thron.webp",
      "./bilder/einhorninsel/b-turm0.webp",
      "./bilder/einhorninsel/b-turm1.webp",
      "./bilder/einhorninsel/b-vulkan.webp",
      "./bilder/einhorninsel/b-wald.webp",
      "./bilder/einhorninsel/b-zucker.webp",
      "./bilder/einhorninsel/buch.webp",
      "./bilder/einhorninsel/deko.webp",
      "./bilder/einhorninsel/deko2.webp",
      "./bilder/einhorninsel/dinge.webp",
      "./bilder/einhorninsel/drache.webp",
      "./bilder/einhorninsel/drachefroh.webp",
      "./bilder/einhorninsel/drachenritt.webp",
      "./bilder/einhorninsel/fluegel2.webp",
      "./bilder/einhorninsel/flug.webp",
      "./bilder/einhorninsel/fohlen.webp",
      "./bilder/einhorninsel/funkel.webp",
      "./bilder/einhorninsel/graumel.webp",
      "./bilder/einhorninsel/graumelbunt.webp",
      "./bilder/einhorninsel/gross.webp",
      "./bilder/einhorninsel/haeuser.webp",
      "./bilder/einhorninsel/haeuser2.webp",
      "./bilder/einhorninsel/jubel.webp",
      "./bilder/einhorninsel/kachel.webp",
      "./bilder/einhorninsel/klein.webp",
      "./bilder/einhorninsel/koenig.webp",
      "./bilder/einhorninsel/koenigfroh.webp",
      "./bilder/einhorninsel/kopf.webp",
      "./bilder/einhorninsel/kopf2.webp",
      "./bilder/einhorninsel/krake.webp",
      "./bilder/einhorninsel/krakefroh.webp",
      "./bilder/einhorninsel/krank.webp",
      "./bilder/einhorninsel/land.webp",
      "./bilder/einhorninsel/land2.webp",
      "./bilder/einhorninsel/luft.webp",
      "./bilder/einhorninsel/m-fest.mp3",
      "./bilder/einhorninsel/m-flug.mp3",
      "./bilder/einhorninsel/m-geheim.mp3",
      "./bilder/einhorninsel/m-insel.mp3",
      "./bilder/einhorninsel/m-leise.mp3",
      "./bilder/einhorninsel/m-mutig.mp3",
      "./bilder/einhorninsel/m-ritt.mp3",
      "./bilder/einhorninsel/m-sterne.mp3",
      "./bilder/einhorninsel/m-welt.mp3",
      "./bilder/einhorninsel/m-zucker.mp3",
      "./bilder/einhorninsel/magie7.webp",
      "./bilder/einhorninsel/magien.webp",
      "./bilder/einhorninsel/mine.webp",
      "./bilder/einhorninsel/murr2.webp",
      "./bilder/einhorninsel/murrlinge.webp",
      "./bilder/einhorninsel/raeuber.webp",
      "./bilder/einhorninsel/raeuber2.webp",
      "./bilder/einhorninsel/reiten.webp",
      "./bilder/einhorninsel/riese.webp",
      "./bilder/einhorninsel/s-allein.mp3",
      "./bilder/einhorninsel/s-anziehen.mp3",
      "./bilder/einhorninsel/s-begleiterda.mp3",
      "./bilder/einhorninsel/s-blume0.mp3",
      "./bilder/einhorninsel/s-blume1.mp3",
      "./bilder/einhorninsel/s-blume2.mp3",
      "./bilder/einhorninsel/s-bruecke0.mp3",
      "./bilder/einhorninsel/s-brueckeauf.mp3",
      "./bilder/einhorninsel/s-brueckeda.mp3",
      "./bilder/einhorninsel/s-brueckeheim.mp3",
      "./bilder/einhorninsel/s-brueckezu.mp3",
      "./bilder/einhorninsel/s-ding0.mp3",
      "./bilder/einhorninsel/s-ding1.mp3",
      "./bilder/einhorninsel/s-ding2.mp3",
      "./bilder/einhorninsel/s-ding3.mp3",
      "./bilder/einhorninsel/s-ding4.mp3",
      "./bilder/einhorninsel/s-ding5.mp3",
      "./bilder/einhorninsel/s-ding6.mp3",
      "./bilder/einhorninsel/s-ding7.mp3",
      "./bilder/einhorninsel/s-doppelbogen.mp3",
      "./bilder/einhorninsel/s-farbe0.mp3",
      "./bilder/einhorninsel/s-farbe1.mp3",
      "./bilder/einhorninsel/s-farbe2.mp3",
      "./bilder/einhorninsel/s-farbe3.mp3",
      "./bilder/einhorninsel/s-feenring.mp3",
      "./bilder/einhorninsel/s-folge.mp3",
      "./bilder/einhorninsel/s-folgefalsch.mp3",
      "./bilder/einhorninsel/s-form0.mp3",
      "./bilder/einhorninsel/s-form1.mp3",
      "./bilder/einhorninsel/s-form2.mp3",
      "./bilder/einhorninsel/s-form3.mp3",
      "./bilder/einhorninsel/s-form4.mp3",
      "./bilder/einhorninsel/s-form5.mp3",
      "./bilder/einhorninsel/s-futter.mp3",
      "./bilder/einhorninsel/s-gekauft.mp3",
      "./bilder/einhorninsel/s-geklaut.mp3",
      "./bilder/einhorninsel/s-gepustet.mp3",
      "./bilder/einhorninsel/s-geschenk.mp3",
      "./bilder/einhorninsel/s-glanz1.mp3",
      "./bilder/einhorninsel/s-glanz2.mp3",
      "./bilder/einhorninsel/s-glanz3.mp3",
      "./bilder/einhorninsel/s-glanz4.mp3",
      "./bilder/einhorninsel/s-glanz5.mp3",
      "./bilder/einhorninsel/s-glanz6.mp3",
      "./bilder/einhorninsel/s-glanz7.mp3",
      "./bilder/einhorninsel/s-glanz8.mp3",
      "./bilder/einhorninsel/s-heim.mp3",
      "./bilder/einhorninsel/s-insel0.mp3",
      "./bilder/einhorninsel/s-k2anfang.mp3",
      "./bilder/einhorninsel/s-k2arzt.mp3",
      "./bilder/einhorninsel/s-k2buch.mp3",
      "./bilder/einhorninsel/s-k2drei.mp3",
      "./bilder/einhorninsel/s-k2falsch.mp3",
      "./bilder/einhorninsel/s-k2fehlt.mp3",
      "./bilder/einhorninsel/s-k2fx0.mp3",
      "./bilder/einhorninsel/s-k2fx1.mp3",
      "./bilder/einhorninsel/s-k2fx2.mp3",
      "./bilder/einhorninsel/s-k2fx3.mp3",
      "./bilder/einhorninsel/s-k2fx4.mp3",
      "./bilder/einhorninsel/s-k2gesund.mp3",
      "./bilder/einhorninsel/s-k2gut.mp3",
      "./bilder/einhorninsel/s-k2n1.mp3",
      "./bilder/einhorninsel/s-k2n2.mp3",
      "./bilder/einhorninsel/s-k2v1.mp3",
      "./bilder/einhorninsel/s-k2v2.mp3",
      "./bilder/einhorninsel/s-k2v3.mp3",
      "./bilder/einhorninsel/s-k2vier.mp3",
      "./bilder/einhorninsel/s-k2zwei.mp3",
      "./bilder/einhorninsel/s-k3baum.mp3",
      "./bilder/einhorninsel/s-k3blume.mp3",
      "./bilder/einhorninsel/s-k3falsch.mp3",
      "./bilder/einhorninsel/s-k3n1.mp3",
      "./bilder/einhorninsel/s-k3n2.mp3",
      "./bilder/einhorninsel/s-k3reihe.mp3",
      "./bilder/einhorninsel/s-k3s0.mp3",
      "./bilder/einhorninsel/s-k3s1.mp3",
      "./bilder/einhorninsel/s-k3s2.mp3",
      "./bilder/einhorninsel/s-k3s3.mp3",
      "./bilder/einhorninsel/s-k3s4.mp3",
      "./bilder/einhorninsel/s-k3s5.mp3",
      "./bilder/einhorninsel/s-k3stein.mp3",
      "./bilder/einhorninsel/s-k3v1.mp3",
      "./bilder/einhorninsel/s-k3v2.mp3",
      "./bilder/einhorninsel/s-k3wechsel.mp3",
      "./bilder/einhorninsel/s-k3zu.mp3",
      "./bilder/einhorninsel/s-k4blitz.mp3",
      "./bilder/einhorninsel/s-k4dorf.mp3",
      "./bilder/einhorninsel/s-k4dorf2.mp3",
      "./bilder/einhorninsel/s-k4mauer.mp3",
      "./bilder/einhorninsel/s-k4n1.mp3",
      "./bilder/einhorninsel/s-k4n2.mp3",
      "./bilder/einhorninsel/s-k4s0.mp3",
      "./bilder/einhorninsel/s-k4s1.mp3",
      "./bilder/einhorninsel/s-k4s2.mp3",
      "./bilder/einhorninsel/s-k4v1.mp3",
      "./bilder/einhorninsel/s-k4v2.mp3",
      "./bilder/einhorninsel/s-k4v3.mp3",
      "./bilder/einhorninsel/s-k4verpasst.mp3",
      "./bilder/einhorninsel/s-k5fensterfalsch.mp3",
      "./bilder/einhorninsel/s-k5fensterganz.mp3",
      "./bilder/einhorninsel/s-k5gruen.mp3",
      "./bilder/einhorninsel/s-k5hebel.mp3",
      "./bilder/einhorninsel/s-k5katze.mp3",
      "./bilder/einhorninsel/s-k5katzenein.mp3",
      "./bilder/einhorninsel/s-k5mischfalsch.mp3",
      "./bilder/einhorninsel/s-k5mischgruen.mp3",
      "./bilder/einhorninsel/s-k5mischorange.mp3",
      "./bilder/einhorninsel/s-k5mischviolett.mp3",
      "./bilder/einhorninsel/s-k5n1.mp3",
      "./bilder/einhorninsel/s-k5n2.mp3",
      "./bilder/einhorninsel/s-k5orange.mp3",
      "./bilder/einhorninsel/s-k5passtnicht.mp3",
      "./bilder/einhorninsel/s-k5s0.mp3",
      "./bilder/einhorninsel/s-k5s1.mp3",
      "./bilder/einhorninsel/s-k5s2.mp3",
      "./bilder/einhorninsel/s-k5s3.mp3",
      "./bilder/einhorninsel/s-k5s4.mp3",
      "./bilder/einhorninsel/s-k5s5.mp3",
      "./bilder/einhorninsel/s-k5schmatz.mp3",
      "./bilder/einhorninsel/s-k5tuer.mp3",
      "./bilder/einhorninsel/s-k5v1.mp3",
      "./bilder/einhorninsel/s-k5v2.mp3",
      "./bilder/einhorninsel/s-k5v3.mp3",
      "./bilder/einhorninsel/s-k5violett.mp3",
      "./bilder/einhorninsel/s-k5zahlfalsch.mp3",
      "./bilder/einhorninsel/s-klingelt.mp3",
      "./bilder/einhorninsel/s-laden.mp3",
      "./bilder/einhorninsel/s-lob0.mp3",
      "./bilder/einhorninsel/s-lob1.mp3",
      "./bilder/einhorninsel/s-lob2.mp3",
      "./bilder/einhorninsel/s-lob3.mp3",
      "./bilder/einhorninsel/s-lob4.mp3",
      "./bilder/einhorninsel/s-magie0.mp3",
      "./bilder/einhorninsel/s-magie1.mp3",
      "./bilder/einhorninsel/s-magie2.mp3",
      "./bilder/einhorninsel/s-magie3.mp3",
      "./bilder/einhorninsel/s-magie4.mp3",
      "./bilder/einhorninsel/s-magie5.mp3",
      "./bilder/einhorninsel/s-magie6.mp3",
      "./bilder/einhorninsel/s-magiewahl.mp3",
      "./bilder/einhorninsel/s-mond.mp3",
      "./bilder/einhorninsel/s-muede.mp3",
      "./bilder/einhorninsel/s-name1.mp3",
      "./bilder/einhorninsel/s-name10.mp3",
      "./bilder/einhorninsel/s-name11.mp3",
      "./bilder/einhorninsel/s-name12.mp3",
      "./bilder/einhorninsel/s-name2.mp3",
      "./bilder/einhorninsel/s-name3.mp3",
      "./bilder/einhorninsel/s-name4.mp3",
      "./bilder/einhorninsel/s-name5.mp3",
      "./bilder/einhorninsel/s-name6.mp3",
      "./bilder/einhorninsel/s-name7.mp3",
      "./bilder/einhorninsel/s-name8.mp3",
      "./bilder/einhorninsel/s-name9.mp3",
      "./bilder/einhorninsel/s-netzich.mp3",
      "./bilder/einhorninsel/s-neuort.mp3",
      "./bilder/einhorninsel/s-nichtsda.mp3",
      "./bilder/einhorninsel/s-nochmehr.mp3",
      "./bilder/einhorninsel/s-nochzu.mp3",
      "./bilder/einhorninsel/s-ohnenetz.mp3",
      "./bilder/einhorninsel/s-ohnewarten.mp3",
      "./bilder/einhorninsel/s-ortkarte.mp3",
      "./bilder/einhorninsel/s-ortladen.mp3",
      "./bilder/einhorninsel/s-ortstall.mp3",
      "./bilder/einhorninsel/s-ortzu.mp3",
      "./bilder/einhorninsel/s-p_band.mp3",
      "./bilder/einhorninsel/s-p_begleiter.mp3",
      "./bilder/einhorninsel/s-p_decke.mp3",
      "./bilder/einhorninsel/s-p_deko.mp3",
      "./bilder/einhorninsel/s-p_fell.mp3",
      "./bilder/einhorninsel/s-p_fluegel.mp3",
      "./bilder/einhorninsel/s-p_horn.mp3",
      "./bilder/einhorninsel/s-p_kopf.mp3",
      "./bilder/einhorninsel/s-p_muster.mp3",
      "./bilder/einhorninsel/s-p_sattel.mp3",
      "./bilder/einhorninsel/s-p_schweif.mp3",
      "./bilder/einhorninsel/s-p_spur.mp3",
      "./bilder/einhorninsel/s-p_wand.mp3",
      "./bilder/einhorninsel/s-p_zaum.mp3",
      "./bilder/einhorninsel/s-prolog1.mp3",
      "./bilder/einhorninsel/s-prolog2.mp3",
      "./bilder/einhorninsel/s-prolog3.mp3",
      "./bilder/einhorninsel/s-prolog4.mp3",
      "./bilder/einhorninsel/s-putzen.mp3",
      "./bilder/einhorninsel/s-riese.mp3",
      "./bilder/einhorninsel/s-ritt1.mp3",
      "./bilder/einhorninsel/s-ritt2.mp3",
      "./bilder/einhorninsel/s-ritt3.mp3",
      "./bilder/einhorninsel/s-ritwarte.mp3",
      "./bilder/einhorninsel/s-rufkommt.mp3",
      "./bilder/einhorninsel/s-rufnein.mp3",
      "./bilder/einhorninsel/s-rufwartet.mp3",
      "./bilder/einhorninsel/s-satt.mp3",
      "./bilder/einhorninsel/s-sauber.mp3",
      "./bilder/einhorninsel/s-schmuecken.mp3",
      "./bilder/einhorninsel/s-schonsatt.mp3",
      "./bilder/einhorninsel/s-schonsauber.mp3",
      "./bilder/einhorninsel/s-stall1.mp3",
      "./bilder/einhorninsel/s-stall2.mp3",
      "./bilder/einhorninsel/s-stallbox.mp3",
      "./bilder/einhorninsel/s-stallwarte.mp3",
      "./bilder/einhorninsel/s-stern0.mp3",
      "./bilder/einhorninsel/s-stern1.mp3",
      "./bilder/einhorninsel/s-stern2.mp3",
      "./bilder/einhorninsel/s-stern3.mp3",
      "./bilder/einhorninsel/s-sterne1.mp3",
      "./bilder/einhorninsel/s-sterne2.mp3",
      "./bilder/einhorninsel/s-sterne3.mp3",
      "./bilder/einhorninsel/s-sternzu.mp3",
      "./bilder/einhorninsel/s-t2arzt.mp3",
      "./bilder/einhorninsel/s-t2buch.mp3",
      "./bilder/einhorninsel/s-t3pfadnacht.mp3",
      "./bilder/einhorninsel/s-t3pfadtag.mp3",
      "./bilder/einhorninsel/s-t3samennacht.mp3",
      "./bilder/einhorninsel/s-t3samentag.mp3",
      "./bilder/einhorninsel/s-t3sehen.mp3",
      "./bilder/einhorninsel/s-t3stern.mp3",
      "./bilder/einhorninsel/s-t3tippen.mp3",
      "./bilder/einhorninsel/s-t4.mp3",
      "./bilder/einhorninsel/s-t4nebel.mp3",
      "./bilder/einhorninsel/s-t5farben.mp3",
      "./bilder/einhorninsel/s-t5fenster.mp3",
      "./bilder/einhorninsel/s-t5hebel.mp3",
      "./bilder/einhorninsel/s-t5katze.mp3",
      "./bilder/einhorninsel/s-t5raeder.mp3",
      "./bilder/einhorninsel/s-t5schloss.mp3",
      "./bilder/einhorninsel/s-t5schluessel.mp3",
      "./bilder/einhorninsel/s-t5sehen.mp3",
      "./bilder/einhorninsel/s-t5spiegel.mp3",
      "./bilder/einhorninsel/s-t5teile.mp3",
      "./bilder/einhorninsel/s-t5vorrat.mp3",
      "./bilder/einhorninsel/s-t5zaehlen.mp3",
      "./bilder/einhorninsel/s-t_baecker.mp3",
      "./bilder/einhorninsel/s-t_baecker2.mp3",
      "./bilder/einhorninsel/s-t_baecker3.mp3",
      "./bilder/einhorninsel/s-t_baum.mp3",
      "./bilder/einhorninsel/s-t_beide.mp3",
      "./bilder/einhorninsel/s-t_deko.mp3",
      "./bilder/einhorninsel/s-t_dueis.mp3",
      "./bilder/einhorninsel/s-t_dufeuer.mp3",
      "./bilder/einhorninsel/s-t_dulicht.mp3",
      "./bilder/einhorninsel/s-t_dupflanzen.mp3",
      "./bilder/einhorninsel/s-t_duregenbogen.mp3",
      "./bilder/einhorninsel/s-t_dusturm.mp3",
      "./bilder/einhorninsel/s-t_duwasser.mp3",
      "./bilder/einhorninsel/s-t_eis.mp3",
      "./bilder/einhorninsel/s-t_feuer.mp3",
      "./bilder/einhorninsel/s-t_fohlen.mp3",
      "./bilder/einhorninsel/s-t_froh.mp3",
      "./bilder/einhorninsel/s-t_gefangen.mp3",
      "./bilder/einhorninsel/s-t_geh.mp3",
      "./bilder/einhorninsel/s-t_gross.mp3",
      "./bilder/einhorninsel/s-t_grotte.mp3",
      "./bilder/einhorninsel/s-t_grotte2.mp3",
      "./bilder/einhorninsel/s-t_kerker.mp3",
      "./bilder/einhorninsel/s-t_kristall.mp3",
      "./bilder/einhorninsel/s-t_licht.mp3",
      "./bilder/einhorninsel/s-t_netz.mp3",
      "./bilder/einhorninsel/s-t_ofen.mp3",
      "./bilder/einhorninsel/s-t_palast.mp3",
      "./bilder/einhorninsel/s-t_palast2.mp3",
      "./bilder/einhorninsel/s-t_pflanzen.mp3",
      "./bilder/einhorninsel/s-t_platte.mp3",
      "./bilder/einhorninsel/s-t_regenbogen.mp3",
      "./bilder/einhorninsel/s-t_riesig.mp3",
      "./bilder/einhorninsel/s-t_ring.mp3",
      "./bilder/einhorninsel/s-t_schale.mp3",
      "./bilder/einhorninsel/s-t_schluessel.mp3",
      "./bilder/einhorninsel/s-t_sprung.mp3",
      "./bilder/einhorninsel/s-t_sturm.mp3",
      "./bilder/einhorninsel/s-t_tor.mp3",
      "./bilder/einhorninsel/s-t_torte.mp3",
      "./bilder/einhorninsel/s-t_warte.mp3",
      "./bilder/einhorninsel/s-t_wasser.mp3",
      "./bilder/einhorninsel/s-t_wecken.mp3",
      "./bilder/einhorninsel/s-t_ziel.mp3",
      "./bilder/einhorninsel/s-tauschen.mp3",
      "./bilder/einhorninsel/s-tf_bucht.mp3",
      "./bilder/einhorninsel/s-tf_drachen.mp3",
      "./bilder/einhorninsel/s-tf_mine.mp3",
      "./bilder/einhorninsel/s-tfolge.mp3",
      "./bilder/einhorninsel/s-tier0.mp3",
      "./bilder/einhorninsel/s-tier1.mp3",
      "./bilder/einhorninsel/s-tier2.mp3",
      "./bilder/einhorninsel/s-tier3.mp3",
      "./bilder/einhorninsel/s-tier4.mp3",
      "./bilder/einhorninsel/s-tier5.mp3",
      "./bilder/einhorninsel/s-tier6.mp3",
      "./bilder/einhorninsel/s-tier7.mp3",
      "./bilder/einhorninsel/s-tinsel.mp3",
      "./bilder/einhorninsel/s-titel1.mp3",
      "./bilder/einhorninsel/s-titel10.mp3",
      "./bilder/einhorninsel/s-titel11.mp3",
      "./bilder/einhorninsel/s-titel12.mp3",
      "./bilder/einhorninsel/s-titel13.mp3",
      "./bilder/einhorninsel/s-titel14.mp3",
      "./bilder/einhorninsel/s-titel15.mp3",
      "./bilder/einhorninsel/s-titel16.mp3",
      "./bilder/einhorninsel/s-titel17.mp3",
      "./bilder/einhorninsel/s-titel18.mp3",
      "./bilder/einhorninsel/s-titel19.mp3",
      "./bilder/einhorninsel/s-titel2.mp3",
      "./bilder/einhorninsel/s-titel20.mp3",
      "./bilder/einhorninsel/s-titel21.mp3",
      "./bilder/einhorninsel/s-titel22.mp3",
      "./bilder/einhorninsel/s-titel23.mp3",
      "./bilder/einhorninsel/s-titel24.mp3",
      "./bilder/einhorninsel/s-titel25.mp3",
      "./bilder/einhorninsel/s-titel26.mp3",
      "./bilder/einhorninsel/s-titel3.mp3",
      "./bilder/einhorninsel/s-titel4.mp3",
      "./bilder/einhorninsel/s-titel5.mp3",
      "./bilder/einhorninsel/s-titel6.mp3",
      "./bilder/einhorninsel/s-titel7.mp3",
      "./bilder/einhorninsel/s-titel8.mp3",
      "./bilder/einhorninsel/s-titel9.mp3",
      "./bilder/einhorninsel/s-tmagie.mp3",
      "./bilder/einhorninsel/s-tritt.mp3",
      "./bilder/einhorninsel/s-truhe.mp3",
      "./bilder/einhorninsel/s-turmzu.mp3",
      "./bilder/einhorninsel/s-ueberfall.mp3",
      "./bilder/einhorninsel/s-w11n1.mp3",
      "./bilder/einhorninsel/s-w11n2.mp3",
      "./bilder/einhorninsel/s-w11n3.mp3",
      "./bilder/einhorninsel/s-w11v1.mp3",
      "./bilder/einhorninsel/s-w11v2.mp3",
      "./bilder/einhorninsel/s-w12v1.mp3",
      "./bilder/einhorninsel/s-w12v2.mp3",
      "./bilder/einhorninsel/s-w13n1.mp3",
      "./bilder/einhorninsel/s-w13n2.mp3",
      "./bilder/einhorninsel/s-w13n3.mp3",
      "./bilder/einhorninsel/s-w14n1.mp3",
      "./bilder/einhorninsel/s-w14v1.mp3",
      "./bilder/einhorninsel/s-w15n1.mp3",
      "./bilder/einhorninsel/s-w15n2.mp3",
      "./bilder/einhorninsel/s-w15v1.mp3",
      "./bilder/einhorninsel/s-w16n1.mp3",
      "./bilder/einhorninsel/s-w16v1.mp3",
      "./bilder/einhorninsel/s-w17n1.mp3",
      "./bilder/einhorninsel/s-w17v1.mp3",
      "./bilder/einhorninsel/s-w18n1.mp3",
      "./bilder/einhorninsel/s-w18v1.mp3",
      "./bilder/einhorninsel/s-w19n1.mp3",
      "./bilder/einhorninsel/s-w19v1.mp3",
      "./bilder/einhorninsel/s-w1n1.mp3",
      "./bilder/einhorninsel/s-w1n2.mp3",
      "./bilder/einhorninsel/s-w1v1.mp3",
      "./bilder/einhorninsel/s-w1v2.mp3",
      "./bilder/einhorninsel/s-w20n1.mp3",
      "./bilder/einhorninsel/s-w20v1.mp3",
      "./bilder/einhorninsel/s-w21n1.mp3",
      "./bilder/einhorninsel/s-w21v1.mp3",
      "./bilder/einhorninsel/s-w22n1.mp3",
      "./bilder/einhorninsel/s-w22v1.mp3",
      "./bilder/einhorninsel/s-w23n1.mp3",
      "./bilder/einhorninsel/s-w23v1.mp3",
      "./bilder/einhorninsel/s-w24n1.mp3",
      "./bilder/einhorninsel/s-w24v1.mp3",
      "./bilder/einhorninsel/s-w25n1.mp3",
      "./bilder/einhorninsel/s-w25v1.mp3",
      "./bilder/einhorninsel/s-w26n1.mp3",
      "./bilder/einhorninsel/s-w26n2.mp3",
      "./bilder/einhorninsel/s-w26n3.mp3",
      "./bilder/einhorninsel/s-w26n4.mp3",
      "./bilder/einhorninsel/s-w26v1.mp3",
      "./bilder/einhorninsel/s-w2n1.mp3",
      "./bilder/einhorninsel/s-w2n2.mp3",
      "./bilder/einhorninsel/s-w2v1.mp3",
      "./bilder/einhorninsel/s-w2v2.mp3",
      "./bilder/einhorninsel/s-w4n1.mp3",
      "./bilder/einhorninsel/s-w4n2.mp3",
      "./bilder/einhorninsel/s-w4v1.mp3",
      "./bilder/einhorninsel/s-w4v2.mp3",
      "./bilder/einhorninsel/s-w6n1.mp3",
      "./bilder/einhorninsel/s-w6n2.mp3",
      "./bilder/einhorninsel/s-w6v1.mp3",
      "./bilder/einhorninsel/s-w6v2.mp3",
      "./bilder/einhorninsel/s-w8n1.mp3",
      "./bilder/einhorninsel/s-w8n2.mp3",
      "./bilder/einhorninsel/s-w8v1.mp3",
      "./bilder/einhorninsel/s-w8v2.mp3",
      "./bilder/einhorninsel/s-w9n1.mp3",
      "./bilder/einhorninsel/s-w9n2.mp3",
      "./bilder/einhorninsel/s-w9v1.mp3",
      "./bilder/einhorninsel/s-w9v2.mp3",
      "./bilder/einhorninsel/s-weg.mp3",
      "./bilder/einhorninsel/s-wegort.mp3",
      "./bilder/einhorninsel/s-wegwieder.mp3",
      "./bilder/einhorninsel/s-z_baecker0.mp3",
      "./bilder/einhorninsel/s-z_baecker1.mp3",
      "./bilder/einhorninsel/s-z_baecker2.mp3",
      "./bilder/einhorninsel/s-z_baecker3.mp3",
      "./bilder/einhorninsel/s-z_baecker4.mp3",
      "./bilder/einhorninsel/s-z_bucht0.mp3",
      "./bilder/einhorninsel/s-z_bucht1.mp3",
      "./bilder/einhorninsel/s-z_bucht2.mp3",
      "./bilder/einhorninsel/s-z_bucht3.mp3",
      "./bilder/einhorninsel/s-z_burg1.mp3",
      "./bilder/einhorninsel/s-z_burg2.mp3",
      "./bilder/einhorninsel/s-z_burg3.mp3",
      "./bilder/einhorninsel/s-z_burg4.mp3",
      "./bilder/einhorninsel/s-z_dorf1.mp3",
      "./bilder/einhorninsel/s-z_dorf2.mp3",
      "./bilder/einhorninsel/s-z_dorf3.mp3",
      "./bilder/einhorninsel/s-z_drachen0.mp3",
      "./bilder/einhorninsel/s-z_drachen1.mp3",
      "./bilder/einhorninsel/s-z_drachen2.mp3",
      "./bilder/einhorninsel/s-z_feuer1.mp3",
      "./bilder/einhorninsel/s-z_feuer2.mp3",
      "./bilder/einhorninsel/s-z_feuer3.mp3",
      "./bilder/einhorninsel/s-z_fluester1.mp3",
      "./bilder/einhorninsel/s-z_fluester2.mp3",
      "./bilder/einhorninsel/s-z_fluester3.mp3",
      "./bilder/einhorninsel/s-z_frost1.mp3",
      "./bilder/einhorninsel/s-z_frost2.mp3",
      "./bilder/einhorninsel/s-z_frost3.mp3",
      "./bilder/einhorninsel/s-z_garten1.mp3",
      "./bilder/einhorninsel/s-z_garten2.mp3",
      "./bilder/einhorninsel/s-z_garten3.mp3",
      "./bilder/einhorninsel/s-z_grotte0.mp3",
      "./bilder/einhorninsel/s-z_grotte1.mp3",
      "./bilder/einhorninsel/s-z_grotte2.mp3",
      "./bilder/einhorninsel/s-z_grotte3.mp3",
      "./bilder/einhorninsel/s-z_grotte4.mp3",
      "./bilder/einhorninsel/s-z_lab1.mp3",
      "./bilder/einhorninsel/s-z_lab2.mp3",
      "./bilder/einhorninsel/s-z_lab3.mp3",
      "./bilder/einhorninsel/s-z_meer1.mp3",
      "./bilder/einhorninsel/s-z_meer2.mp3",
      "./bilder/einhorninsel/s-z_meer3.mp3",
      "./bilder/einhorninsel/s-z_mine0.mp3",
      "./bilder/einhorninsel/s-z_mine1.mp3",
      "./bilder/einhorninsel/s-z_mine2.mp3",
      "./bilder/einhorninsel/s-z_palast0.mp3",
      "./bilder/einhorninsel/s-z_palast1.mp3",
      "./bilder/einhorninsel/s-z_palast2.mp3",
      "./bilder/einhorninsel/s-z_palast3.mp3",
      "./bilder/einhorninsel/s-z_palast4.mp3",
      "./bilder/einhorninsel/s-z_palast5.mp3",
      "./bilder/einhorninsel/s-z_raeuber1.mp3",
      "./bilder/einhorninsel/s-z_raeuber2.mp3",
      "./bilder/einhorninsel/s-z_raeuber3.mp3",
      "./bilder/einhorninsel/s-z_raeuber4.mp3",
      "./bilder/einhorninsel/s-z_ritt0.mp3",
      "./bilder/einhorninsel/s-z_ritt1.mp3",
      "./bilder/einhorninsel/s-z_ritt2.mp3",
      "./bilder/einhorninsel/s-z_stern1.mp3",
      "./bilder/einhorninsel/s-z_stern2.mp3",
      "./bilder/einhorninsel/s-z_stern3.mp3",
      "./bilder/einhorninsel/s-z_stern4.mp3",
      "./bilder/einhorninsel/s-z_sturm1.mp3",
      "./bilder/einhorninsel/s-z_sturm2.mp3",
      "./bilder/einhorninsel/s-z_sturm3.mp3",
      "./bilder/einhorninsel/s-z_turm1.mp3",
      "./bilder/einhorninsel/s-z_turm2.mp3",
      "./bilder/einhorninsel/s-z_turm3.mp3",
      "./bilder/einhorninsel/s-z_wald1.mp3",
      "./bilder/einhorninsel/s-z_wald2.mp3",
      "./bilder/einhorninsel/s-z_wald3.mp3",
      "./bilder/einhorninsel/s-z_zucker1.mp3",
      "./bilder/einhorninsel/s-z_zucker2.mp3",
      "./bilder/einhorninsel/s-z_zucker3.mp3",
      "./bilder/einhorninsel/s-zauber0.mp3",
      "./bilder/einhorninsel/s-zauber1.mp3",
      "./bilder/einhorninsel/s-zauber2.mp3",
      "./bilder/einhorninsel/s-zauber3.mp3",
      "./bilder/einhorninsel/s-zauber4.mp3",
      "./bilder/einhorninsel/s-zauber5.mp3",
      "./bilder/einhorninsel/s-zauber6.mp3",
      "./bilder/einhorninsel/s-zieloffen.mp3",
      "./bilder/einhorninsel/s-zu1.mp3",
      "./bilder/einhorninsel/s-zu10.mp3",
      "./bilder/einhorninsel/s-zu11.mp3",
      "./bilder/einhorninsel/s-zu13.mp3",
      "./bilder/einhorninsel/s-zu14.mp3",
      "./bilder/einhorninsel/s-zu15.mp3",
      "./bilder/einhorninsel/s-zu16.mp3",
      "./bilder/einhorninsel/s-zu17.mp3",
      "./bilder/einhorninsel/s-zu18.mp3",
      "./bilder/einhorninsel/s-zu19.mp3",
      "./bilder/einhorninsel/s-zu2.mp3",
      "./bilder/einhorninsel/s-zu20.mp3",
      "./bilder/einhorninsel/s-zu21.mp3",
      "./bilder/einhorninsel/s-zu22.mp3",
      "./bilder/einhorninsel/s-zu23.mp3",
      "./bilder/einhorninsel/s-zu24.mp3",
      "./bilder/einhorninsel/s-zu25.mp3",
      "./bilder/einhorninsel/s-zu26.mp3",
      "./bilder/einhorninsel/s-zu3.mp3",
      "./bilder/einhorninsel/s-zu4.mp3",
      "./bilder/einhorninsel/s-zu5.mp3",
      "./bilder/einhorninsel/s-zu6.mp3",
      "./bilder/einhorninsel/s-zu7.mp3",
      "./bilder/einhorninsel/s-zu8.mp3",
      "./bilder/einhorninsel/s-zu9.mp3",
      "./bilder/einhorninsel/s-zufertig.mp3",
      "./bilder/einhorninsel/s-zufertig2.mp3",
      "./bilder/einhorninsel/s-zusterne.mp3",
      "./bilder/einhorninsel/s-zutat0.mp3",
      "./bilder/einhorninsel/s-zutat1.mp3",
      "./bilder/einhorninsel/s-zutat10.mp3",
      "./bilder/einhorninsel/s-zutat11.mp3",
      "./bilder/einhorninsel/s-zutat2.mp3",
      "./bilder/einhorninsel/s-zutat3.mp3",
      "./bilder/einhorninsel/s-zutat4.mp3",
      "./bilder/einhorninsel/s-zutat5.mp3",
      "./bilder/einhorninsel/s-zutat6.mp3",
      "./bilder/einhorninsel/s-zutat7.mp3",
      "./bilder/einhorninsel/s-zutat8.mp3",
      "./bilder/einhorninsel/s-zutat9.mp3",
      "./bilder/einhorninsel/s-zuteuer.mp3",
      "./bilder/einhorninsel/sachen.webp",
      "./bilder/einhorninsel/sachen2.webp",
      "./bilder/einhorninsel/saettel.webp",
      "./bilder/einhorninsel/saettel2.webp",
      "./bilder/einhorninsel/schloss.webp",
      "./bilder/einhorninsel/schmuck.webp",
      "./bilder/einhorninsel/see.webp",
      "./bilder/einhorninsel/sprung.webp",
      "./bilder/einhorninsel/steh.webp",
      "./bilder/einhorninsel/sternbild.webp",
      "./bilder/einhorninsel/t-abgrund.webp",
      "./bilder/einhorninsel/t-burg.webp",
      "./bilder/einhorninsel/t-dorf.webp",
      "./bilder/einhorninsel/t-eis.webp",
      "./bilder/einhorninsel/t-garten.webp",
      "./bilder/einhorninsel/t-klippe.webp",
      "./bilder/einhorninsel/t-kristall.webp",
      "./bilder/einhorninsel/t-lava.webp",
      "./bilder/einhorninsel/t-lavafels.webp",
      "./bilder/einhorninsel/t-meer.webp",
      "./bilder/einhorninsel/t-moos.webp",
      "./bilder/einhorninsel/t-nacht.webp",
      "./bilder/einhorninsel/t-reitsand.webp",
      "./bilder/einhorninsel/t-sand.webp",
      "./bilder/einhorninsel/t-schnee.webp",
      "./bilder/einhorninsel/t-schoko.webp",
      "./bilder/einhorninsel/t-stein.webp",
      "./bilder/einhorninsel/t-waldboden.webp",
      "./bilder/einhorninsel/t-wasser.webp",
      "./bilder/einhorninsel/t-weg.webp",
      "./bilder/einhorninsel/t-wiese.webp",
      "./bilder/einhorninsel/t-zucker.webp",
      "./bilder/einhorninsel/tal.webp",
      "./bilder/einhorninsel/tierchen.webp",
      "./bilder/einhorninsel/tiere.webp",
      "./bilder/einhorninsel/titel.webp",
      "./bilder/einhorninsel/torte.webp",
      "./bilder/einhorninsel/trab1.webp",
      "./bilder/einhorninsel/trab2.webp",
      "./bilder/einhorninsel/vogel.webp",
      "./bilder/einhorninsel/vogelfroh.webp",
      "./bilder/einhorninsel/wald.webp",
      "./bilder/einhorninsel/wunschbaum.webp",
      "./bilder/einhorninsel/yeti.webp",
      "./bilder/einhorninsel/yetifroh.webp",
      "./bilder/einhorninsel/zauber.webp",
      "./bilder/einhorninsel/zutaten.webp"
    ]
  },
  "vierhufe": {
    "ordner": "/bilder/vierhufe/",
    "stand": "?v=2",
    "dateien": [
      "./bilder/vierhufe/dinge.webp",
      "./bilder/vierhufe/kachel.webp",
      "./bilder/vierhufe/karte.webp",
      "./bilder/vierhufe/pferd.webp",
      "./bilder/vierhufe/s-e-bach.mp3",
      "./bilder/vierhufe/s-e-kugeln.mp3",
      "./bilder/vierhufe/s-e-nacht.mp3",
      "./bilder/vierhufe/s-e-nebel.mp3",
      "./bilder/vierhufe/s-e-pfuetzen.mp3",
      "./bilder/vierhufe/s-e-stangen.mp3",
      "./bilder/vierhufe/s-e-tanz.mp3",
      "./bilder/vierhufe/s-e-turm.mp3",
      "./bilder/vierhufe/s-e-wiese.mp3",
      "./bilder/vierhufe/s-e-zauber.mp3",
      "./bilder/vierhufe/tag.webp",
      "./bilder/vierhufe/wald.webp",
      "./bilder/vierhufe/zirkus.webp"
    ]
  },
  "zauberkueche": {
    "ordner": "/bilder/zauberkueche/",
    "stand": "?v=1",
    "dateien": [
      "./bilder/zauberkueche/kachel.webp",
      "./bilder/zauberkueche/karte.webp",
      "./bilder/zauberkueche/kessel.webp",
      "./bilder/zauberkueche/kueche.webp",
      "./bilder/zauberkueche/s-deckel.mp3",
      "./bilder/zauberkueche/s-e1.mp3",
      "./bilder/zauberkueche/s-e10.mp3",
      "./bilder/zauberkueche/s-e2.mp3",
      "./bilder/zauberkueche/s-e3.mp3",
      "./bilder/zauberkueche/s-e4.mp3",
      "./bilder/zauberkueche/s-e5.mp3",
      "./bilder/zauberkueche/s-e6.mp3",
      "./bilder/zauberkueche/s-e7.mp3",
      "./bilder/zauberkueche/s-e8.mp3",
      "./bilder/zauberkueche/s-e9.mp3",
      "./bilder/zauberkueche/s-kobold.mp3",
      "./bilder/zauberkueche/s-licht.mp3",
      "./bilder/zauberkueche/s-ruehren.mp3",
      "./bilder/zauberkueche/s-wirbel.mp3",
      "./bilder/zauberkueche/s-z1.mp3",
      "./bilder/zauberkueche/s-z10.mp3",
      "./bilder/zauberkueche/s-z2.mp3",
      "./bilder/zauberkueche/s-z3.mp3",
      "./bilder/zauberkueche/s-z4.mp3",
      "./bilder/zauberkueche/s-z5.mp3",
      "./bilder/zauberkueche/s-z6.mp3",
      "./bilder/zauberkueche/s-z7.mp3",
      "./bilder/zauberkueche/s-z8.mp3",
      "./bilder/zauberkueche/s-z9.mp3",
      "./bilder/zauberkueche/teile.webp"
    ]
  },
  "einhornsalon": {
    "ordner": "/bilder/einhornsalon/",
    "stand": "?v=1",
    "dateien": [
      "./bilder/einhornsalon/dinge.webp",
      "./bilder/einhornsalon/drache.webp",
      "./bilder/einhornsalon/einhorn.webp",
      "./bilder/einhornsalon/fohlen.webp",
      "./bilder/einhornsalon/kachel.webp",
      "./bilder/einhornsalon/karte.webp",
      "./bilder/einhornsalon/laufsteg.webp",
      "./bilder/einhornsalon/raum-a.webp",
      "./bilder/einhornsalon/raum-b.webp",
      "./bilder/einhornsalon/s-drache.mp3",
      "./bilder/einhornsalon/s-e1.mp3",
      "./bilder/einhornsalon/s-e10.mp3",
      "./bilder/einhornsalon/s-e2.mp3",
      "./bilder/einhornsalon/s-e3.mp3",
      "./bilder/einhornsalon/s-e4.mp3",
      "./bilder/einhornsalon/s-e5.mp3",
      "./bilder/einhornsalon/s-e6.mp3",
      "./bilder/einhornsalon/s-e7.mp3",
      "./bilder/einhornsalon/s-e8.mp3",
      "./bilder/einhornsalon/s-e9.mp3",
      "./bilder/einhornsalon/s-geist.mp3",
      "./bilder/einhornsalon/s-hauruck.mp3",
      "./bilder/einhornsalon/s-kerze.mp3",
      "./bilder/einhornsalon/s-nase.mp3",
      "./bilder/einhornsalon/s-parade.mp3",
      "./bilder/einhornsalon/s-umdrehen.mp3",
      "./bilder/einhornsalon/s-zebra.mp3",
      "./bilder/einhornsalon/zebra.webp"
    ]
  },
  "schwungtuch": {
    "ordner": "/bilder/schwungtuch/",
    "stand": "?v=1",
    "dateien": [
      "./bilder/schwungtuch/figuren-1.webp",
      "./bilder/schwungtuch/figuren-2.webp",
      "./bilder/schwungtuch/kachel.webp",
      "./bilder/schwungtuch/karte.webp",
      "./bilder/schwungtuch/nacht.webp",
      "./bilder/schwungtuch/s-alle-hoch.mp3",
      "./bilder/schwungtuch/s-drache-da.mp3",
      "./bilder/schwungtuch/s-e-bienen.mp3",
      "./bilder/schwungtuch/s-e-blumen.mp3",
      "./bilder/schwungtuch/s-e-busch.mp3",
      "./bilder/schwungtuch/s-e-drache.mp3",
      "./bilder/schwungtuch/s-e-eier.mp3",
      "./bilder/schwungtuch/s-e-kueken.mp3",
      "./bilder/schwungtuch/s-e-kuh.mp3",
      "./bilder/schwungtuch/s-e-mamas.mp3",
      "./bilder/schwungtuch/s-e-nacht.mp3",
      "./bilder/schwungtuch/s-e-sterne.mp3",
      "./bilder/schwungtuch/s-festhalten.mp3",
      "./bilder/schwungtuch/s-kuh-da.mp3",
      "./bilder/schwungtuch/s-kuh-weg.mp3",
      "./bilder/schwungtuch/s-zelt.mp3",
      "./bilder/schwungtuch/wiese.webp",
      "./bilder/schwungtuch/zelt.webp"
    ]
  },
  "doppelschloss": {
    "ordner": "/bilder/doppelschloss/",
    "stand": "?v=1",
    "dateien": [
      "./bilder/doppelschloss/kachel.webp",
      "./bilder/doppelschloss/karte.webp",
      "./bilder/doppelschloss/muster.webp",
      "./bilder/doppelschloss/s-drache.mp3",
      "./bilder/doppelschloss/s-e1.mp3",
      "./bilder/doppelschloss/s-e10.mp3",
      "./bilder/doppelschloss/s-e2.mp3",
      "./bilder/doppelschloss/s-e3.mp3",
      "./bilder/doppelschloss/s-e4.mp3",
      "./bilder/doppelschloss/s-e5.mp3",
      "./bilder/doppelschloss/s-e6.mp3",
      "./bilder/doppelschloss/s-e7.mp3",
      "./bilder/doppelschloss/s-e8.mp3",
      "./bilder/doppelschloss/s-e9.mp3",
      "./bilder/doppelschloss/s-schatz.mp3",
      "./bilder/doppelschloss/s-wasser.mp3",
      "./bilder/doppelschloss/s-ziel.mp3",
      "./bilder/doppelschloss/teile.webp"
    ]
  },
  "himmelszauber": {
    "ordner": "/bilder/himmelszauber/",
    "stand": "?v=5",
    "dateien": [
      "./bilder/himmelszauber/eis.webp",
      "./bilder/himmelszauber/fels.webp",
      "./bilder/himmelszauber/fluegel-alihorn.webp",
      "./bilder/himmelszauber/fluegel-pegasus.webp",
      "./bilder/himmelszauber/flug-koerper.webp",
      "./bilder/himmelszauber/flug-maehne.webp",
      "./bilder/himmelszauber/flug-sattel.webp",
      "./bilder/himmelszauber/flug-schweif.webp",
      "./bilder/himmelszauber/flug-zaum.webp",
      "./bilder/himmelszauber/herz.webp",
      "./bilder/himmelszauber/himmel-1.webp",
      "./bilder/himmelszauber/himmel-2.webp",
      "./bilder/himmelszauber/himmel-3.webp",
      "./bilder/himmelszauber/himmel-4.webp",
      "./bilder/himmelszauber/himmel-5.webp",
      "./bilder/himmelszauber/himmel-6.webp",
      "./bilder/himmelszauber/himmel-7.webp",
      "./bilder/himmelszauber/himmel-8.webp",
      "./bilder/himmelszauber/himmel-klein-1.webp",
      "./bilder/himmelszauber/himmel-klein-2.webp",
      "./bilder/himmelszauber/himmel-klein-3.webp",
      "./bilder/himmelszauber/himmel-klein-4.webp",
      "./bilder/himmelszauber/himmel-klein-5.webp",
      "./bilder/himmelszauber/himmel-klein-6.webp",
      "./bilder/himmelszauber/himmel-klein-7.webp",
      "./bilder/himmelszauber/himmel-klein-8.webp",
      "./bilder/himmelszauber/horn.webp",
      "./bilder/himmelszauber/k-eis.mp3",
      "./bilder/himmelszauber/k-sturm-1.mp3",
      "./bilder/himmelszauber/k-sturm-2.mp3",
      "./bilder/himmelszauber/kachel.webp",
      "./bilder/himmelszauber/knallwolke.webp",
      "./bilder/himmelszauber/kristall.webp",
      "./bilder/himmelszauber/magie-eis.webp",
      "./bilder/himmelszauber/magie-feuer.webp",
      "./bilder/himmelszauber/magie-regenbogen.webp",
      "./bilder/himmelszauber/magie-schutz.webp",
      "./bilder/himmelszauber/magie-sturm.webp",
      "./bilder/himmelszauber/magie-wasser.webp",
      "./bilder/himmelszauber/musik-flug.mp3",
      "./bilder/himmelszauber/musik-stall.mp3",
      "./bilder/himmelszauber/reiter-1.webp",
      "./bilder/himmelszauber/reiterin-1.webp",
      "./bilder/himmelszauber/reiterin-2.webp",
      "./bilder/himmelszauber/reiterin-3.webp",
      "./bilder/himmelszauber/reiterin-4.webp",
      "./bilder/himmelszauber/ritter-1.webp",
      "./bilder/himmelszauber/ritter-2.webp",
      "./bilder/himmelszauber/ritter-3.webp",
      "./bilder/himmelszauber/s-abgeprallt.mp3",
      "./bilder/himmelszauber/s-alihorn.mp3",
      "./bilder/himmelszauber/s-alle.mp3",
      "./bilder/himmelszauber/s-alle2.mp3",
      "./bilder/himmelszauber/s-blase-ich.mp3",
      "./bilder/himmelszauber/s-blase.mp3",
      "./bilder/himmelszauber/s-einhorn.mp3",
      "./bilder/himmelszauber/s-ende.mp3",
      "./bilder/himmelszauber/s-ende2.mp3",
      "./bilder/himmelszauber/s-fels.mp3",
      "./bilder/himmelszauber/s-h-0.mp3",
      "./bilder/himmelszauber/s-h-1.mp3",
      "./bilder/himmelszauber/s-h-2.mp3",
      "./bilder/himmelszauber/s-h-3.mp3",
      "./bilder/himmelszauber/s-h-4.mp3",
      "./bilder/himmelszauber/s-h-5.mp3",
      "./bilder/himmelszauber/s-h-6.mp3",
      "./bilder/himmelszauber/s-h-7.mp3",
      "./bilder/himmelszauber/s-h-8.mp3",
      "./bilder/himmelszauber/s-himmel-neu.mp3",
      "./bilder/himmelszauber/s-hundert.mp3",
      "./bilder/himmelszauber/s-hundert2.mp3",
      "./bilder/himmelszauber/s-knall.mp3",
      "./bilder/himmelszauber/s-los.mp3",
      "./bilder/himmelszauber/s-m-eis.mp3",
      "./bilder/himmelszauber/s-m-feuer.mp3",
      "./bilder/himmelszauber/s-m-regenbogen.mp3",
      "./bilder/himmelszauber/s-m-schutz.mp3",
      "./bilder/himmelszauber/s-m-sturm.mp3",
      "./bilder/himmelszauber/s-m-wasser.mp3",
      "./bilder/himmelszauber/s-magie.mp3",
      "./bilder/himmelszauber/s-n-amira.mp3",
      "./bilder/himmelszauber/s-n-arthur.mp3",
      "./bilder/himmelszauber/s-n-aurora.mp3",
      "./bilder/himmelszauber/s-n-ben.mp3",
      "./bilder/himmelszauber/s-n-blitz.mp3",
      "./bilder/himmelszauber/s-n-emil.mp3",
      "./bilder/himmelszauber/s-n-emma.mp3",
      "./bilder/himmelszauber/s-n-finn.mp3",
      "./bilder/himmelszauber/s-n-goldi.mp3",
      "./bilder/himmelszauber/s-n-johanna.mp3",
      "./bilder/himmelszauber/s-n-kilian.mp3",
      "./bilder/himmelszauber/s-n-lancelot.mp3",
      "./bilder/himmelszauber/s-n-lena.mp3",
      "./bilder/himmelszauber/s-n-leo.mp3",
      "./bilder/himmelszauber/s-n-lilly.mp3",
      "./bilder/himmelszauber/s-n-luna.mp3",
      "./bilder/himmelszauber/s-n-max.mp3",
      "./bilder/himmelszauber/s-n-mia.mp3",
      "./bilder/himmelszauber/s-n-mondlicht.mp3",
      "./bilder/himmelszauber/s-n-noah.mp3",
      "./bilder/himmelszauber/s-n-nora.mp3",
      "./bilder/himmelszauber/s-n-robin.mp3",
      "./bilder/himmelszauber/s-n-ronja.mp3",
      "./bilder/himmelszauber/s-n-rubina.mp3",
      "./bilder/himmelszauber/s-n-saphir.mp3",
      "./bilder/himmelszauber/s-n-siegfried.mp3",
      "./bilder/himmelszauber/s-n-sofia.mp3",
      "./bilder/himmelszauber/s-n-stella.mp3",
      "./bilder/himmelszauber/s-n-sternchen.mp3",
      "./bilder/himmelszauber/s-n-sturmwind.mp3",
      "./bilder/himmelszauber/s-n-valentina.mp3",
      "./bilder/himmelszauber/s-n-woelkchen.mp3",
      "./bilder/himmelszauber/s-n-zoe.mp3",
      "./bilder/himmelszauber/s-name-schoen.mp3",
      "./bilder/himmelszauber/s-pegasus.mp3",
      "./bilder/himmelszauber/s-reiterinnen.mp3",
      "./bilder/himmelszauber/s-rekord.mp3",
      "./bilder/himmelszauber/s-rekord2.mp3",
      "./bilder/himmelszauber/s-schuetze.mp3",
      "./bilder/himmelszauber/s-schutz2.mp3",
      "./bilder/himmelszauber/s-stall.mp3",
      "./bilder/himmelszauber/s-start.mp3",
      "./bilder/himmelszauber/s-steuern.mp3",
      "./bilder/himmelszauber/s-wand.mp3",
      "./bilder/himmelszauber/s-warten.mp3",
      "./bilder/himmelszauber/s-wer.mp3",
      "./bilder/himmelszauber/s-wo-tablet.mp3",
      "./bilder/himmelszauber/s-z-eis-1.mp3",
      "./bilder/himmelszauber/s-z-eis-2.mp3",
      "./bilder/himmelszauber/s-z-eis-3.mp3",
      "./bilder/himmelszauber/s-z-feuer-1.mp3",
      "./bilder/himmelszauber/s-z-feuer-2.mp3",
      "./bilder/himmelszauber/s-z-feuer-3.mp3",
      "./bilder/himmelszauber/s-z-regenbogen-1.mp3",
      "./bilder/himmelszauber/s-z-regenbogen-2.mp3",
      "./bilder/himmelszauber/s-z-regenbogen-3.mp3",
      "./bilder/himmelszauber/s-z-sturm-1.mp3",
      "./bilder/himmelszauber/s-z-sturm-2.mp3",
      "./bilder/himmelszauber/s-z-sturm-3.mp3",
      "./bilder/himmelszauber/s-z-wasser-1.mp3",
      "./bilder/himmelszauber/s-z-wasser-2.mp3",
      "./bilder/himmelszauber/s-z-wasser-3.mp3",
      "./bilder/himmelszauber/s-zauber.mp3",
      "./bilder/himmelszauber/s-zu-himmel.mp3",
      "./bilder/himmelszauber/s-zu-reiterin.mp3",
      "./bilder/himmelszauber/s-zu-stufe.mp3",
      "./bilder/himmelszauber/schuetze.webp",
      "./bilder/himmelszauber/stall.webp",
      "./bilder/himmelszauber/steh-koerper.webp",
      "./bilder/himmelszauber/steh-maehne.webp",
      "./bilder/himmelszauber/steh-sattel.webp",
      "./bilder/himmelszauber/steh-schweif.webp",
      "./bilder/himmelszauber/steh-zaum.webp",
      "./bilder/himmelszauber/stein-1.webp",
      "./bilder/himmelszauber/stein-2.webp",
      "./bilder/himmelszauber/stein-3.webp",
      "./bilder/himmelszauber/stern.webp",
      "./bilder/himmelszauber/welle.webp",
      "./bilder/himmelszauber/wolke-1.webp",
      "./bilder/himmelszauber/wolke-2.webp",
      "./bilder/himmelszauber/wolkenbank.webp",
      "./bilder/himmelszauber/zauber-eis-1.webp",
      "./bilder/himmelszauber/zauber-eis-2.webp",
      "./bilder/himmelszauber/zauber-eis-3.webp",
      "./bilder/himmelszauber/zauber-feuer-1.webp",
      "./bilder/himmelszauber/zauber-feuer-2.webp",
      "./bilder/himmelszauber/zauber-feuer-3.webp",
      "./bilder/himmelszauber/zauber-regenbogen-1.webp",
      "./bilder/himmelszauber/zauber-regenbogen-2.webp",
      "./bilder/himmelszauber/zauber-regenbogen-3.webp",
      "./bilder/himmelszauber/zauber-sturm-1.webp",
      "./bilder/himmelszauber/zauber-sturm-2.webp",
      "./bilder/himmelszauber/zauber-sturm-3.webp",
      "./bilder/himmelszauber/zauber-wasser-1.webp",
      "./bilder/himmelszauber/zauber-wasser-2.webp",
      "./bilder/himmelszauber/zauber-wasser-3.webp"
    ]
  },
  "reitplatzferien": {
    "ordner": "/bilder/reitplatzferien/",
    "stand": "?v=2",
    "dateien": [
      "./bilder/reitplatzferien/a-alltag.webp",
      "./bilder/reitplatzferien/a-boese.webp",
      "./bilder/reitplatzferien/a-fern.webp",
      "./bilder/reitplatzferien/a-haus.webp",
      "./bilder/reitplatzferien/a-kinder.webp",
      "./bilder/reitplatzferien/a-leute.webp",
      "./bilder/reitplatzferien/a-natur.webp",
      "./bilder/reitplatzferien/a-puppe.webp",
      "./bilder/reitplatzferien/a-sachen.webp",
      "./bilder/reitplatzferien/a-schatz.webp",
      "./bilder/reitplatzferien/a-zeichen.webp",
      "./bilder/reitplatzferien/ausmalen-1.webp",
      "./bilder/reitplatzferien/ausmalen-2.webp",
      "./bilder/reitplatzferien/ausmalen-3.webp",
      "./bilder/reitplatzferien/k-wieher.mp3",
      "./bilder/reitplatzferien/kachel.webp",
      "./bilder/reitplatzferien/musik-fest.mp3",
      "./bilder/reitplatzferien/musik-finster.mp3",
      "./bilder/reitplatzferien/musik-hof.mp3",
      "./bilder/reitplatzferien/musik-rennen.mp3",
      "./bilder/reitplatzferien/musik-wunder.mp3",
      "./bilder/reitplatzferien/s-ab-heim.mp3",
      "./bilder/reitplatzferien/s-ab-mit.mp3",
      "./bilder/reitplatzferien/s-abend-1.mp3",
      "./bilder/reitplatzferien/s-abend-2.mp3",
      "./bilder/reitplatzferien/s-aus-eis.mp3",
      "./bilder/reitplatzferien/s-aus-gewitter.mp3",
      "./bilder/reitplatzferien/s-aus-pflanzen.mp3",
      "./bilder/reitplatzferien/s-aus-regenbogen.mp3",
      "./bilder/reitplatzferien/s-aus-wasser.mp3",
      "./bilder/reitplatzferien/s-back-1.mp3",
      "./bilder/reitplatzferien/s-back-2.mp3",
      "./bilder/reitplatzferien/s-baeckerei.webp",
      "./bilder/reitplatzferien/s-ball-2.mp3",
      "./bilder/reitplatzferien/s-ball-3.mp3",
      "./bilder/reitplatzferien/s-ball-4.mp3",
      "./bilder/reitplatzferien/s-ball-eis.mp3",
      "./bilder/reitplatzferien/s-ball-gewitter.mp3",
      "./bilder/reitplatzferien/s-ball-pflanzen.mp3",
      "./bilder/reitplatzferien/s-ball-regenbogen.mp3",
      "./bilder/reitplatzferien/s-ball-wasser.mp3",
      "./bilder/reitplatzferien/s-bank-1.mp3",
      "./bilder/reitplatzferien/s-bank-2.mp3",
      "./bilder/reitplatzferien/s-bank-3.mp3",
      "./bilder/reitplatzferien/s-bank-4.mp3",
      "./bilder/reitplatzferien/s-bank-5.mp3",
      "./bilder/reitplatzferien/s-bank.webp",
      "./bilder/reitplatzferien/s-bastel-1.mp3",
      "./bilder/reitplatzferien/s-bastel-2.mp3",
      "./bilder/reitplatzferien/s-bastel-4.mp3",
      "./bilder/reitplatzferien/s-basteln.webp",
      "./bilder/reitplatzferien/s-berge-1.mp3",
      "./bilder/reitplatzferien/s-berge-2.mp3",
      "./bilder/reitplatzferien/s-berge-3.mp3",
      "./bilder/reitplatzferien/s-berge-4.mp3",
      "./bilder/reitplatzferien/s-bett-1.mp3",
      "./bilder/reitplatzferien/s-bett-2.mp3",
      "./bilder/reitplatzferien/s-bett-3.mp3",
      "./bilder/reitplatzferien/s-blitze-1.mp3",
      "./bilder/reitplatzferien/s-blitze-2.mp3",
      "./bilder/reitplatzferien/s-blitze-3.mp3",
      "./bilder/reitplatzferien/s-blitze-4.mp3",
      "./bilder/reitplatzferien/s-blitze-5.mp3",
      "./bilder/reitplatzferien/s-box-carla.mp3",
      "./bilder/reitplatzferien/s-box-eis.mp3",
      "./bilder/reitplatzferien/s-box-elio.mp3",
      "./bilder/reitplatzferien/s-box-gewitter.mp3",
      "./bilder/reitplatzferien/s-box-liesli.mp3",
      "./bilder/reitplatzferien/s-box-pflanzen.mp3",
      "./bilder/reitplatzferien/s-box-regenbogen.mp3",
      "./bilder/reitplatzferien/s-box-schneewittli.mp3",
      "./bilder/reitplatzferien/s-box-wasser.mp3",
      "./bilder/reitplatzferien/s-box.webp",
      "./bilder/reitplatzferien/s-da-eis.mp3",
      "./bilder/reitplatzferien/s-da-gewitter.mp3",
      "./bilder/reitplatzferien/s-da-pflanzen.mp3",
      "./bilder/reitplatzferien/s-da-regenbogen.mp3",
      "./bilder/reitplatzferien/s-da-wasser.mp3",
      "./bilder/reitplatzferien/s-dhaus-1.mp3",
      "./bilder/reitplatzferien/s-dhaus-2.mp3",
      "./bilder/reitplatzferien/s-dhaus-3.mp3",
      "./bilder/reitplatzferien/s-dhaus.webp",
      "./bilder/reitplatzferien/s-dorn-1.mp3",
      "./bilder/reitplatzferien/s-drei-faehrte.mp3",
      "./bilder/reitplatzferien/s-drei-nebel.mp3",
      "./bilder/reitplatzferien/s-drei-punkte.mp3",
      "./bilder/reitplatzferien/s-drei-schleier.mp3",
      "./bilder/reitplatzferien/s-duester-0.mp3",
      "./bilder/reitplatzferien/s-duester-1.mp3",
      "./bilder/reitplatzferien/s-duester-2.mp3",
      "./bilder/reitplatzferien/s-duester-3.mp3",
      "./bilder/reitplatzferien/s-duester-4.mp3",
      "./bilder/reitplatzferien/s-duester-5.mp3",
      "./bilder/reitplatzferien/s-duester-6.mp3",
      "./bilder/reitplatzferien/s-duester-frei.mp3",
      "./bilder/reitplatzferien/s-duester-gut.mp3",
      "./bilder/reitplatzferien/s-duester-h1.mp3",
      "./bilder/reitplatzferien/s-edel-1.mp3",
      "./bilder/reitplatzferien/s-edel-2.mp3",
      "./bilder/reitplatzferien/s-eis-1.mp3",
      "./bilder/reitplatzferien/s-eis-2.mp3",
      "./bilder/reitplatzferien/s-eis-gut.mp3",
      "./bilder/reitplatzferien/s-faehrte-1.mp3",
      "./bilder/reitplatzferien/s-fee-1.mp3",
      "./bilder/reitplatzferien/s-feen-1.mp3",
      "./bilder/reitplatzferien/s-feen-2.mp3",
      "./bilder/reitplatzferien/s-feen.webp",
      "./bilder/reitplatzferien/s-fessel-1.mp3",
      "./bilder/reitplatzferien/s-fessel-2.mp3",
      "./bilder/reitplatzferien/s-fessel-3.mp3",
      "./bilder/reitplatzferien/s-fest-0.mp3",
      "./bilder/reitplatzferien/s-fest-1.mp3",
      "./bilder/reitplatzferien/s-fest-2.mp3",
      "./bilder/reitplatzferien/s-fest-3.mp3",
      "./bilder/reitplatzferien/s-fest2-0.mp3",
      "./bilder/reitplatzferien/s-fest2-1.mp3",
      "./bilder/reitplatzferien/s-film-1.mp3",
      "./bilder/reitplatzferien/s-flug-1.mp3",
      "./bilder/reitplatzferien/s-frei-1.mp3",
      "./bilder/reitplatzferien/s-futter-0.mp3",
      "./bilder/reitplatzferien/s-futter-1.mp3",
      "./bilder/reitplatzferien/s-futter-2.mp3",
      "./bilder/reitplatzferien/s-futter-leer.mp3",
      "./bilder/reitplatzferien/s-gang-1.mp3",
      "./bilder/reitplatzferien/s-glitzer-friss.mp3",
      "./bilder/reitplatzferien/s-glitzer-futter.mp3",
      "./bilder/reitplatzferien/s-glitzer-krippe.mp3",
      "./bilder/reitplatzferien/s-glocke-1.mp3",
      "./bilder/reitplatzferien/s-gommeli-0.mp3",
      "./bilder/reitplatzferien/s-gommeli-1.mp3",
      "./bilder/reitplatzferien/s-gommeli-2.mp3",
      "./bilder/reitplatzferien/s-graben-0.mp3",
      "./bilder/reitplatzferien/s-graben-1.mp3",
      "./bilder/reitplatzferien/s-graben-2.mp3",
      "./bilder/reitplatzferien/s-graben-3.mp3",
      "./bilder/reitplatzferien/s-graben-eis.mp3",
      "./bilder/reitplatzferien/s-graben-gewitter.mp3",
      "./bilder/reitplatzferien/s-graben-pflanzen.mp3",
      "./bilder/reitplatzferien/s-graben-regenbogen.mp3",
      "./bilder/reitplatzferien/s-graben-wasser.mp3",
      "./bilder/reitplatzferien/s-grau-1.mp3",
      "./bilder/reitplatzferien/s-grau-2.mp3",
      "./bilder/reitplatzferien/s-grau-gut.mp3",
      "./bilder/reitplatzferien/s-grumm-1.mp3",
      "./bilder/reitplatzferien/s-grumm-2.mp3",
      "./bilder/reitplatzferien/s-grumm-3.mp3",
      "./bilder/reitplatzferien/s-grumm-4.mp3",
      "./bilder/reitplatzferien/s-grumm-5.mp3",
      "./bilder/reitplatzferien/s-grumm-frei.mp3",
      "./bilder/reitplatzferien/s-horde-1.mp3",
      "./bilder/reitplatzferien/s-horde-2.mp3",
      "./bilder/reitplatzferien/s-hufeisen-1.mp3",
      "./bilder/reitplatzferien/s-hufeisen-2.mp3",
      "./bilder/reitplatzferien/s-insel-1.mp3",
      "./bilder/reitplatzferien/s-insel-2.mp3",
      "./bilder/reitplatzferien/s-insel-3.mp3",
      "./bilder/reitplatzferien/s-insel-4.mp3",
      "./bilder/reitplatzferien/s-jahr-fruehling.mp3",
      "./bilder/reitplatzferien/s-jahr-herbst.mp3",
      "./bilder/reitplatzferien/s-jahr-sommer.mp3",
      "./bilder/reitplatzferien/s-jahr-winter.mp3",
      "./bilder/reitplatzferien/s-kamera-1.mp3",
      "./bilder/reitplatzferien/s-kamera-2.mp3",
      "./bilder/reitplatzferien/s-kamera-3.mp3",
      "./bilder/reitplatzferien/s-kamera-4.mp3",
      "./bilder/reitplatzferien/s-kamera.webp",
      "./bilder/reitplatzferien/s-kasten-1.mp3",
      "./bilder/reitplatzferien/s-kette-0.mp3",
      "./bilder/reitplatzferien/s-kette-1.mp3",
      "./bilder/reitplatzferien/s-kette-2.mp3",
      "./bilder/reitplatzferien/s-koch-1.mp3",
      "./bilder/reitplatzferien/s-koch-2.mp3",
      "./bilder/reitplatzferien/s-koch-3.mp3",
      "./bilder/reitplatzferien/s-koch-glace.mp3",
      "./bilder/reitplatzferien/s-koch-lecker.mp3",
      "./bilder/reitplatzferien/s-koch-pilz.mp3",
      "./bilder/reitplatzferien/s-koch-rueebli.mp3",
      "./bilder/reitplatzferien/s-koch-socke.mp3",
      "./bilder/reitplatzferien/s-koch-suess.mp3",
      "./bilder/reitplatzferien/s-kochen.webp",
      "./bilder/reitplatzferien/s-koenig-1.mp3",
      "./bilder/reitplatzferien/s-koenig-2.mp3",
      "./bilder/reitplatzferien/s-koenig-3.mp3",
      "./bilder/reitplatzferien/s-koenig-4.mp3",
      "./bilder/reitplatzferien/s-kreuz-1.mp3",
      "./bilder/reitplatzferien/s-krippe-stall.mp3",
      "./bilder/reitplatzferien/s-krone-1.mp3",
      "./bilder/reitplatzferien/s-krone-2.mp3",
      "./bilder/reitplatzferien/s-lehr-1a.mp3",
      "./bilder/reitplatzferien/s-lehr-1b.mp3",
      "./bilder/reitplatzferien/s-lehr-1c.mp3",
      "./bilder/reitplatzferien/s-lehr-1d.mp3",
      "./bilder/reitplatzferien/s-lehr-2a.mp3",
      "./bilder/reitplatzferien/s-lehr-2b.mp3",
      "./bilder/reitplatzferien/s-lehr-2c.mp3",
      "./bilder/reitplatzferien/s-lehr-2d.mp3",
      "./bilder/reitplatzferien/s-loch-1.mp3",
      "./bilder/reitplatzferien/s-loch-2.mp3",
      "./bilder/reitplatzferien/s-loch-3.mp3",
      "./bilder/reitplatzferien/s-magie-eis.mp3",
      "./bilder/reitplatzferien/s-magie-gewitter.mp3",
      "./bilder/reitplatzferien/s-magie-pflanzen.mp3",
      "./bilder/reitplatzferien/s-magie-regenbogen.mp3",
      "./bilder/reitplatzferien/s-magie-wasser.mp3",
      "./bilder/reitplatzferien/s-malen-1.mp3",
      "./bilder/reitplatzferien/s-malen-2.mp3",
      "./bilder/reitplatzferien/s-maske-1.mp3",
      "./bilder/reitplatzferien/s-maske-2.mp3",
      "./bilder/reitplatzferien/s-meer-1.mp3",
      "./bilder/reitplatzferien/s-meer-2.mp3",
      "./bilder/reitplatzferien/s-moosloch-1.mp3",
      "./bilder/reitplatzferien/s-nacht-0.mp3",
      "./bilder/reitplatzferien/s-nacht-1.mp3",
      "./bilder/reitplatzferien/s-nacht-2.mp3",
      "./bilder/reitplatzferien/s-nacht-3.mp3",
      "./bilder/reitplatzferien/s-nacht-4.mp3",
      "./bilder/reitplatzferien/s-nacht-5.mp3",
      "./bilder/reitplatzferien/s-nacht-da.mp3",
      "./bilder/reitplatzferien/s-nacht-frei2.mp3",
      "./bilder/reitplatzferien/s-nacht-graut.mp3",
      "./bilder/reitplatzferien/s-nacht-mehr.mp3",
      "./bilder/reitplatzferien/s-nacht-tag.mp3",
      "./bilder/reitplatzferien/s-palast-1.mp3",
      "./bilder/reitplatzferien/s-palast-2.mp3",
      "./bilder/reitplatzferien/s-palast-3.mp3",
      "./bilder/reitplatzferien/s-palast.webp",
      "./bilder/reitplatzferien/s-pfiff-1.mp3",
      "./bilder/reitplatzferien/s-platte-1.mp3",
      "./bilder/reitplatzferien/s-platte-2.mp3",
      "./bilder/reitplatzferien/s-pokal-1.mp3",
      "./bilder/reitplatzferien/s-pokal-2.mp3",
      "./bilder/reitplatzferien/s-preis-20.mp3",
      "./bilder/reitplatzferien/s-preis-35.mp3",
      "./bilder/reitplatzferien/s-preis-50.mp3",
      "./bilder/reitplatzferien/s-preis-auf.mp3",
      "./bilder/reitplatzferien/s-raeuber-1.mp3",
      "./bilder/reitplatzferien/s-raeuber-2.mp3",
      "./bilder/reitplatzferien/s-raeuber-3.mp3",
      "./bilder/reitplatzferien/s-raeuber-4.mp3",
      "./bilder/reitplatzferien/s-raeuber-5.mp3",
      "./bilder/reitplatzferien/s-regen-1.mp3",
      "./bilder/reitplatzferien/s-rennen-0.mp3",
      "./bilder/reitplatzferien/s-rennen-1.mp3",
      "./bilder/reitplatzferien/s-rennen-2.mp3",
      "./bilder/reitplatzferien/s-rennen-geuebt.mp3",
      "./bilder/reitplatzferien/s-rennen-halten.mp3",
      "./bilder/reitplatzferien/s-rennen-letzte.mp3",
      "./bilder/reitplatzferien/s-rennen-mitte.mp3",
      "./bilder/reitplatzferien/s-rennen-platz.mp3",
      "./bilder/reitplatzferien/s-rennen-sieg.mp3",
      "./bilder/reitplatzferien/s-rennen-sieg2.mp3",
      "./bilder/reitplatzferien/s-ring-0.mp3",
      "./bilder/reitplatzferien/s-sattel-1.mp3",
      "./bilder/reitplatzferien/s-sattel-2.mp3",
      "./bilder/reitplatzferien/s-sattel-3.mp3",
      "./bilder/reitplatzferien/s-sauger-1.mp3",
      "./bilder/reitplatzferien/s-sauger-2.mp3",
      "./bilder/reitplatzferien/s-schick-eis.mp3",
      "./bilder/reitplatzferien/s-schick-gewitter.mp3",
      "./bilder/reitplatzferien/s-schick-pflanzen.mp3",
      "./bilder/reitplatzferien/s-schick-regenbogen.mp3",
      "./bilder/reitplatzferien/s-schick-wasser.mp3",
      "./bilder/reitplatzferien/s-schlaf-1.mp3",
      "./bilder/reitplatzferien/s-schlaf-2.mp3",
      "./bilder/reitplatzferien/s-schlaf-3.mp3",
      "./bilder/reitplatzferien/s-schlaf-4.mp3",
      "./bilder/reitplatzferien/s-schlaf-5.mp3",
      "./bilder/reitplatzferien/s-schlaf-6.mp3",
      "./bilder/reitplatzferien/s-schlaf-7.mp3",
      "./bilder/reitplatzferien/s-schleich-1.mp3",
      "./bilder/reitplatzferien/s-schleich-2.mp3",
      "./bilder/reitplatzferien/s-schleich-3a.mp3",
      "./bilder/reitplatzferien/s-schleich-3b.mp3",
      "./bilder/reitplatzferien/s-schleich-4.mp3",
      "./bilder/reitplatzferien/s-selbst-1.mp3",
      "./bilder/reitplatzferien/s-selbst-2.mp3",
      "./bilder/reitplatzferien/s-spirale-1.mp3",
      "./bilder/reitplatzferien/s-stall-1.mp3",
      "./bilder/reitplatzferien/s-stall-strick.mp3",
      "./bilder/reitplatzferien/s-start-1.mp3",
      "./bilder/reitplatzferien/s-start-2.mp3",
      "./bilder/reitplatzferien/s-start-3.mp3",
      "./bilder/reitplatzferien/s-start-4.mp3",
      "./bilder/reitplatzferien/s-stecher-1.mp3",
      "./bilder/reitplatzferien/s-steig-1.mp3",
      "./bilder/reitplatzferien/s-stern-1.mp3",
      "./bilder/reitplatzferien/s-stern-2.mp3",
      "./bilder/reitplatzferien/s-stern.webp",
      "./bilder/reitplatzferien/s-streuner-1.mp3",
      "./bilder/reitplatzferien/s-strick-1.mp3",
      "./bilder/reitplatzferien/s-strick-stall.mp3",
      "./bilder/reitplatzferien/s-teich-1.mp3",
      "./bilder/reitplatzferien/s-teich-2.mp3",
      "./bilder/reitplatzferien/s-teich-3.mp3",
      "./bilder/reitplatzferien/s-teich-4.mp3",
      "./bilder/reitplatzferien/s-tel-eis.mp3",
      "./bilder/reitplatzferien/s-tel-gewitter.mp3",
      "./bilder/reitplatzferien/s-tel-pflanzen.mp3",
      "./bilder/reitplatzferien/s-tel-regenbogen.mp3",
      "./bilder/reitplatzferien/s-tel-wasser.mp3",
      "./bilder/reitplatzferien/s-thron-1.mp3",
      "./bilder/reitplatzferien/s-thron-2.mp3",
      "./bilder/reitplatzferien/s-thron-3.mp3",
      "./bilder/reitplatzferien/s-thron-4.mp3",
      "./bilder/reitplatzferien/s-thron-5.mp3",
      "./bilder/reitplatzferien/s-thron.webp",
      "./bilder/reitplatzferien/s-toeg-alle.mp3",
      "./bilder/reitplatzferien/s-toeg-burgerli.mp3",
      "./bilder/reitplatzferien/s-toeg-froschprinz.mp3",
      "./bilder/reitplatzferien/s-toeg-herbstin.mp3",
      "./bilder/reitplatzferien/s-toeg-kloetzli-1.mp3",
      "./bilder/reitplatzferien/s-toeg-kloetzli-2.mp3",
      "./bilder/reitplatzferien/s-toeg-tiger.mp3",
      "./bilder/reitplatzferien/s-toeg-winterin.mp3",
      "./bilder/reitplatzferien/s-toeg-zopfine.mp3",
      "./bilder/reitplatzferien/s-troll-1.mp3",
      "./bilder/reitplatzferien/s-troll-2.mp3",
      "./bilder/reitplatzferien/s-waffe-1.mp3",
      "./bilder/reitplatzferien/s-waffe-2.mp3",
      "./bilder/reitplatzferien/s-waffe-3.mp3",
      "./bilder/reitplatzferien/s-waffe-messer.mp3",
      "./bilder/reitplatzferien/s-waffe-schwert.mp3",
      "./bilder/reitplatzferien/s-wahl-1.mp3",
      "./bilder/reitplatzferien/s-wahl-neu.mp3",
      "./bilder/reitplatzferien/s-wahl-wieder.mp3",
      "./bilder/reitplatzferien/s-weg-1.mp3",
      "./bilder/reitplatzferien/s-weg-2.mp3",
      "./bilder/reitplatzferien/s-wer-1.mp3",
      "./bilder/reitplatzferien/s-wer-2.mp3",
      "./bilder/reitplatzferien/s-wetter-regen.mp3",
      "./bilder/reitplatzferien/s-wetter-sonne.mp3",
      "./bilder/reitplatzferien/s-wetter-sonne2.mp3",
      "./bilder/reitplatzferien/s-wild-1.mp3",
      "./bilder/reitplatzferien/s-wild-2.mp3",
      "./bilder/reitplatzferien/s-will-0.mp3",
      "./bilder/reitplatzferien/s-will-baeckerei.mp3",
      "./bilder/reitplatzferien/s-will-bank.mp3",
      "./bilder/reitplatzferien/s-will-basteln.mp3",
      "./bilder/reitplatzferien/s-will-dornen.mp3",
      "./bilder/reitplatzferien/s-will-duester.mp3",
      "./bilder/reitplatzferien/s-will-feen.mp3",
      "./bilder/reitplatzferien/s-will-fest.mp3",
      "./bilder/reitplatzferien/s-will-futter.mp3",
      "./bilder/reitplatzferien/s-will-grummoria.mp3",
      "./bilder/reitplatzferien/s-will-hufeisen.mp3",
      "./bilder/reitplatzferien/s-will-kamera.mp3",
      "./bilder/reitplatzferien/s-will-kochen.mp3",
      "./bilder/reitplatzferien/s-will-landschaft.mp3",
      "./bilder/reitplatzferien/s-will-malen.mp3",
      "./bilder/reitplatzferien/s-will-meer.mp3",
      "./bilder/reitplatzferien/s-will-nacht.mp3",
      "./bilder/reitplatzferien/s-will-palast.mp3",
      "./bilder/reitplatzferien/s-will-rennen.mp3",
      "./bilder/reitplatzferien/s-will-springen.mp3",
      "./bilder/reitplatzferien/s-will-stall.mp3",
      "./bilder/reitplatzferien/s-will-stern.mp3",
      "./bilder/reitplatzferien/s-will-teich.mp3",
      "./bilder/reitplatzferien/s-will-toeggel.mp3",
      "./bilder/reitplatzferien/s-will-tunnel.mp3",
      "./bilder/reitplatzferien/s-will-waffe.mp3",
      "./bilder/reitplatzferien/s-will-weiter.mp3",
      "./bilder/reitplatzferien/s-will-wild.mp3",
      "./bilder/reitplatzferien/s-will-wild2.mp3",
      "./bilder/reitplatzferien/s-will-zimmer.mp3",
      "./bilder/reitplatzferien/s-will-zurueck.mp3",
      "./bilder/reitplatzferien/s-wolken-1.mp3",
      "./bilder/reitplatzferien/s-wolken-gut.mp3",
      "./bilder/reitplatzferien/s-zauber-1.mp3",
      "./bilder/reitplatzferien/s-zauber-2.mp3",
      "./bilder/reitplatzferien/s-zimmer-1.mp3",
      "./bilder/reitplatzferien/s-zimmer-frei.mp3",
      "./bilder/reitplatzferien/s-zimmer-stall.mp3",
      "./bilder/reitplatzferien/s-zimmer.webp",
      "./bilder/reitplatzferien/s-zu-wenig.mp3",
      "./bilder/reitplatzferien/s-zwei-1.mp3"
    ]
  },
  "vier": {
    "ordner": "/bilder/vier/",
    "stand": "?v=1",
    "dateien": [
      "./bilder/vier/s-bereit.mp3",
      "./bilder/vier/s-fehlt.mp3",
      "./bilder/vier/s-gut-0.mp3",
      "./bilder/vier/s-gut-1.mp3",
      "./bilder/vier/s-gut-2.mp3",
      "./bilder/vier/s-gut-3.mp3",
      "./bilder/vier/s-karte.mp3",
      "./bilder/vier/s-platz-warten.mp3",
      "./bilder/vier/s-platz.mp3",
      "./bilder/vier/s-tausch.mp3",
      "./bilder/vier/tiere.webp",
      "./bilder/vier/tuch.webp"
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
