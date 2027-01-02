/*
 * klang.js – die Klänge der arcade.
 * ---------------------------------------------------------------------------
 * Ausgewählt im Oktober 2026 auf einer Klangauswahl mit 442 Vorschlägen für
 * 109 Plätze: einheitliche Klänge für alle Spiele (Punkt, Perfekt,
 * Meilenstein, Fehler, Tafel, Rekord, Überholt, Countdown, Knopf, Fenster)
 * und je Spiel eigene. Ein Teil sind kurze Aufnahmen aus freien Sammlungen
 * (Kenney, OpenGameArt – alle CC0) unter klang/, der Rest entsteht hier im
 * Browser: Glocken, 8-Bit-Töne, Wind, Motoren, Schnee.
 *
 * Weniger ist mehr: Wieder weg sind die «Serie» (jedes Perfekt in Folge
 * einen Ton höher) und der Ton zum Rundenstart. Ein Klang kommt nur noch zu
 * einem perfekten Zug oder wenn etwas geschafft ist (Scheibe, Teich, Schiff,
 * Raum) – nie nur, weil eine Zahl erreicht ist (alle 10, alle 100 m).
 *
 * Ein Spiel ruft:
 *
 *   ArcadeKlang.ton("punkt")                 einheitlich für alle Spiele
 *   ArcadeKlang.ton("ball.kick")             der eigene Klang eines Spiels
 *   const wind = ArcadeKlang.kulisse("huegel.wind");   // oder ({ laut: 0 })
 *   wind.setze(0…1);  wind.laut(0…1);  wind.stop();
 *
 * ton() nimmt ausserdem { laut } (0…1.5, Vorgabe 1), { hoehe } (Faktor auf
 * die Tonhöhe einer Aufnahme), { verzoegerung } (Sekunden bis zum Klang) und
 * beim Countdown { stufe } (3, 2, 1, 0 = «Los!»). Aufnahmen streuen von selbst ein wenig in der
 * Tonhöhe, damit derselbe Schritt nicht wie ein Maschinengewehr klingt.
 *
 * Eine Kulisse ist eine Schleife: Wind, Motor, Publikum. setze() verstellt,
 * was sie ausmacht (Tempo, Drehzahl, Stärke – je nach Kulisse), laut() nur
 * die Lautstärke. Dieselbe Kulisse läuft nie zweimal: kulisse() gibt die
 * laufende zurück; laeuft(id) fragt, ohne zu starten. stille() hält alle an;
 * die Bühne (game-shell.js) ruft es, sobald die Tafel kommt.
 *
 * Lautstärke: Alles ist auf dieselbe Lautheit gebracht (Einmal-Klänge
 * -20 dB RMS, Kulissen -27 dB, gemessen) und läuft über einen leisen
 * Hauptregler und einen Begrenzer. Die Klänge sollen die Spiele begleiten,
 * nicht übertönen. Der Ton oben rechts (kids.js) gilt auch hier: stumm
 * schaltet alles ab, und die Lautstärke ist ein letzter Regler hinter dem
 * Begrenzer (ausgangFuer).
 */
(() => {
  "use strict";

  const HAUPT = 0.5;       // alles zusammen
  const KULISSE = 0.7;     // Kulissen unter den Einmal-Klängen
  const AUDIO_KEY = "lernapp.audioFeedback";
  const LAUT_KEY = "lernapp.lautstaerke";

  const kids = () => window.LernappKids || null;

  // ---------------------------------------------------------------------------
  // Die Plätze: was bei welchem Ereignis klingt
  // ---------------------------------------------------------------------------
  // s: im Browser erzeugt (SYNTH/SCHLEIFE unten), d: Datei unter klang/.
  // tempo: setze() einer Aufnahme verstellt die Abspielgeschwindigkeit
  // (Motoren); sonst nur ihre Lautstärke.
  // filter: setze() öffnet einen Tiefpass, von der ersten zur zweiten
  // Frequenz (Musik hinter einer Tür).
  const PLAETZE = {
    punkt: { s: "pop" },
    perfekt: { s: "harfe" },
    meilenstein: { s: "harfe-lang" },
    fehler: { s: "ab-sanft" },
    tafel: { s: "fanfare-klein" },
    rekord: { s: "fanfare" },
    ueberholt: { s: "ueberholt" },
    countdown: { s: "countdown" },
    knopf: { s: "klick" },
    fenster: { s: "woosh-kurz" },

    "turmbau.landen": { d: "turmbau-landen" },
    "turmbau.ab": { d: "turmbau-ab" },
    "turmbau.einsturz": { d: "turmbau-einsturz" },
    "bruecke.wachsen": { s: "ratsche", schleife: true },
    "bruecke.kippen": { s: "holzblock" },
    "bruecke.absturz": { s: "ab" },
    "drehscheibe.wurf": { s: "woosh-kurz" },
    "drehscheibe.einschlag": { s: "holzblock" },
    "drehscheibe.klirr": { d: "drehscheibe-klirr" },
    "drehscheibe.apfel": { s: "pop" },
    "liane.schwung": { d: "liane-schwung" },
    "liane.greifen": { d: "liane-greifen" },
    "liane.platsch": { d: "platsch" },
    "liane.ambient": { d: "voegel", schleife: true },
    "tunnelflug.antrieb": { d: "tunnelflug-antrieb", schleife: true, tempo: true },
    "tunnelflug.crash": { d: "tunnelflug-crash" },
    "drift.motor": { d: "drift-motor", schleife: true, tempo: true },
    "drift.drift": { s: "a-kies", schleife: true },
    "drift.crash": { d: "drift-crash" },
    "planeten.sprung": { d: "planeten-sprung" },
    "planeten.landung": { s: "whomp-weich" },
    "planeten.ambient": { s: "a-weltraum", schleife: true },
    "mondlandung.schub": { d: "mondlandung-schub", schleife: true, tempo: true },
    "mondlandung.landung": { s: "whomp-weich" },
    "mondlandung.tanken": { s: "tanken" },
    "mondlandung.explosion": { d: "mondlandung-explosion" },
    "schwerkraft.wechsel": { d: "schwerkraft-wechsel" },
    "schwerkraft.schritte": { s: "a-schritte", schleife: true },
    "schwerkraft.crash": { s: "ab" },
    "huegel.wind": { s: "a-wind", schleife: true },
    "huegel.landung": { s: "whomp-weich" },
    "huegel.abheben": { d: "huegel-abheben" },
    "ballon.brenner": { d: "ballon-brenner", schleife: true, tempo: true },
    "ballon.wind": { s: "a-wind", schleife: true },
    "ballon.gewitter": { d: "ballon-gewitter" },
    "slalom.carven": { s: "a-schnee", schleife: true },
    "slalom.tor": { s: "klack" },
    "slalom.sturz": { s: "schnee-sturz" },
    "frosch.laden": { s: "aufladen", schleife: true },
    "frosch.sprung": { d: "frosch-sprung" },
    "frosch.landung": { d: "frosch-landung" },
    "frosch.wasser": { d: "platsch" },
    "frosch.ambient": { s: "a-grillen", schleife: true },
    "kranhafen.los": { d: "kranhafen-los" },
    "kranhafen.aufsetzen": { d: "kranhafen-aufsetzen" },
    "kranhafen.wasser": { d: "platsch" },
    "kranhafen.ambient": { d: "kranhafen-ambient", schleife: true },
    "seiltaenzer.boee": { s: "boee" },
    "seiltaenzer.schritt": { d: "seiltaenzer-schritt" },
    "seiltaenzer.absturz": { s: "fall" },
    "seiltaenzer.flattern": { s: "flatter" },
    "seiltaenzer.stoss": { s: "whomp" },
    "draht.summen": { s: "a-summen", schleife: true },
    "draht.beruehrung": { d: "draht-beruehrung" },
    "spuren.kufen": { s: "a-eis", schleife: true },
    "spuren.wechsel": { d: "spuren-wechsel" },
    "spuren.crash": { d: "spuren-crash" },
    "ball.kick": { s: "kick" },
    "ball.netz": { d: "ball-netz" },
    "ball.taube": { s: "flatter" },
    "ball.rasen": { s: "whomp" },
    "ball.publikum": { d: "publikum", schleife: true },
    "blaetter.wisch": { d: "blaetter-wisch" },
    "blaetter.fluss": { d: "blaetter-fluss", schleife: true },
    "kacheln.leuchten": { s: "marimba" },
    "kacheln.tippen": { d: "kacheln-tippen" },
    "fischteich.fisch": { s: "blubb" },
    "fischteich.teich": { d: "fischteich-teich", schleife: true },
    "zahlengleis.fahrt": { s: "a-zug", schleife: true },
    "zahlengleis.pfeife": { d: "zahlengleis-pfeife" },
    "zahlengleis.halt": { d: "zahlengleis-halt" },
    "heizer.schaufel": { s: "kohle" },
    "heizer.dampf": { s: "zisch" },
    "heizer.platzt": { d: "heizer-platzt" },
    "heizer.kessel": { s: "a-kessel", schleife: true },
    "jongleur.wurf": { d: "jongleur-wurf" },
    "jongleur.fang": { d: "jongleur-fang" },
    "jongleur.trommel": { s: "trommelwirbel" },
    "jongleur.zirkus": { d: "publikum", schleife: true },
    "turmspringen.absprung": { s: "absprung" },
    "turmspringen.flug": { s: "a-fahrtwind", schleife: true },
    "turmspringen.eintauchen": { d: "platsch" },
    "turmspringen.rip": { s: "rip" },
    "turmspringen.publikum": { d: "turmspringen-publikum" },
    "fallschirm.freifall": { d: "fallschirm-freifall", schleife: true },
    "fallschirm.schirm": { s: "schirm" },
    "fallschirm.landung": { s: "whomp-weich" },
    "fallschirm.flugzeug": { s: "a-propeller", schleife: true },
    "holzfaeller.schnitt": { d: "holzfaeller-schnitt" },
    "holzfaeller.nagel": { d: "holzfaeller-nagel" },
    "holzfaeller.wald": { d: "voegel", schleife: true },
    "fledermaus.fluegel": { d: "fledermaus-fluegel" },
    "fledermaus.echo": { s: "sonar" },
    "fledermaus.hoehle": { d: "fledermaus-hoehle", schleife: true },
    "fledermaus.aufprall": { s: "whomp" },
    "ninja.zeit": { s: "a-herz", schleife: true },
    "ninja.pfeil": { d: "ninja-pfeil" },
    "ninja.treffer": { d: "ninja-treffer" },
    "ninja.rolle": { s: "pling" },
    "freitaucher.flosse": { s: "flosse" },
    "freitaucher.perle": { s: "perle" },
    "freitaucher.meer": { s: "a-unterwasser", schleife: true },
    "freitaucher.herz": { s: "a-herz", schleife: true },
    "freitaucher.atem": { s: "atem" },
    "freitaucher.qualle": { s: "stich" },
    "schwarm.wind": { s: "a-fahrtwind", schleife: true },
    "schwarm.trupp": { s: "zwitschern" },
    "schwarm.treffer": { s: "flatter" },
    "schwarm.ballen": { s: "woosh-kurz" },
    "schwarm.perfekt": { s: "perle" },
    "schwarm.falke": { s: "schrei" },
    "schwarm.fels": { s: "whomp" },
    "welle.brandung": { s: "a-fahrtwind", schleife: true },
    "welle.roehre": { s: "roehre" },
    "welle.sturz": { s: "brecher" },
    "steinhuepfer.wurf": { s: "woosh-kurz" },
    "steinhuepfer.hupf": { s: "plitsch" },
    "steinhuepfer.versinken": { s: "rip" },
    "steinhuepfer.see": { d: "voegel", schleife: true },
    "eiskanal.kufen": { s: "a-eis", schleife: true },
    "eiskanal.wind": { s: "a-fahrtwind", schleife: true },
    "eiskanal.bande": { s: "whomp" },
    "eiskanal.sturz": { s: "schnee-sturz" },
    "felsflug.wind": { s: "a-fahrtwind", schleife: true },
    "felsflug.fels": { s: "a-spur", schleife: true },
    "felsflug.haarscharf": { s: "woosh-kurz" },
    "felsflug.aufprall": { s: "whomp" },
    "felsflug.schirm": { s: "schirm" },
    "hammerwurf.sausen": { s: "a-wind", schleife: true },
    "hammerwurf.abwurf": { s: "woosh-kurz" },
    "hammerwurf.aufschlag": { s: "whomp" },
    "hammerwurf.netz": { s: "whomp-weich" },
    "hammerwurf.publikum": { d: "turmspringen-publikum" },
    "entenfamilie.ambient": { d: "voegel", schleife: true },
    "entenfamilie.piep": { s: "zwitschern" },
    "entenfamilie.platsch": { d: "platsch" },
    "grubenlore.rollen": { s: "a-zug", schleife: true },
    "grubenlore.bremse": { s: "a-bremse", schleife: true },
    "grubenlore.einsturz": { s: "a-grollen", schleife: true },
    "grubenlore.sprung": { s: "woosh-kurz" },
    "grubenlore.landung": { s: "whomp-weich" },
    "grubenlore.stampfer": { s: "whomp" },
    "grubenlore.crash": { s: "krach" },
    "grubenlore.signal": { s: "pling" },
    "rotoren.rotor": { s: "a-propeller", schleife: true },
    "rotoren.tor": { s: "pling" },
    "rotoren.akku": { s: "stich" },
    "rotoren.leer": { s: "ab" },
    "rotoren.crash": { s: "krach" },
    "augenmass.blatt": { s: "stift" },
    "augenmass.setzen": { s: "klick" },
    "augenmass.mass": { s: "klack" },
    "augenmass.tick": { s: "klick" },
    "augenmass.tunnel": { s: "woosh-kurz" },
    "feuerseil.feuer": { s: "a-kessel", schleife: true },
    "feuerseil.sprung": { s: "blubb" },
    "feuerseil.seil": { s: "woosh-kurz" },
    "feuerseil.treffer": { s: "zisch" },
    "feuerseil.zuenden": { s: "schirm" },
    "flaggen.pfiff": { s: "pfiff" },
    "flaggen.flagge": { s: "woosh-kurz" },
    "flaggen.kehrt": { s: "absprung" },
    "flaggen.platsch": { d: "platsch" },
    "flaggen.wind": { s: "a-wind", schleife: true },
    "zeitgefuehl.blatt": { s: "woosh-kurz" },
    "zeitgefuehl.tick": { s: "klick" },
    "zeitgefuehl.stopp": { s: "klack" },
    "zeitgefuehl.lampe": { s: "pling" },
    "kletterwand.wind": { s: "a-wind", schleife: true },
    "kletterwand.griff": { s: "klack" },
    "kletterwand.perfekt": { s: "pling" },
    "kletterwand.sprung": { s: "woosh-kurz" },
    "kletterwand.kraft": { s: "stich" },
    "kletterwand.bruch": { s: "krach" },
    "kletterwand.fall": { s: "ab" },
    "kletterwand.seil": { s: "whomp-weich" },
    "freihand.blatt": { s: "stift" },
    "freihand.stift": { s: "a-spur", schleife: true },
    "freihand.tick": { s: "klick" },
    "freihand.stempel": { s: "holzblock" },
    "freihand.gut": { s: "perle" },
    "freihand.genau": { s: "pling" },
    "freihand.daneben": { s: "ab-sanft" },
    "kopfkino.neu": { s: "klack" },
    "kopfkino.klick": { s: "klick" },
    "kopfkino.tick": { s: "klick" },
    "kopfkino.richtig": { s: "perle" },
    "kopfkino.voll": { s: "pling" },
    "kopfkino.falsch": { s: "ab-sanft" },
    "kopfkino.film": { s: "woosh-kurz" },
    "eisstock.gleiten": { s: "a-eis", schleife: true },
    "eisstock.los": { s: "woosh-kurz" },
    "eisstock.stoss": { s: "klack" },
    "eisstock.bande": { s: "holzblock" },
    "eisstock.neu": { s: "klack" },
    "eisstock.tick": { s: "klick" },
    "eisstock.gut": { s: "perle" },
    "eisstock.genau": { s: "pling" },
    "eisstock.daneben": { s: "ab-sanft" },
    "gratwanderung.wind": { s: "a-wind", schleife: true },
    "gratwanderung.hufe": { s: "a-schritte", schleife: true },
    "gratwanderung.kehre": { s: "klack" },
    "gratwanderung.perfekt": { s: "pling" },
    "gratwanderung.sturz": { s: "schnee-sturz" },
    "gratwanderung.fall": { s: "fall" },
    "kaminfeger.nacht": { s: "a-wind", schleife: true },
    "kaminfeger.rutschen": { s: "a-kies", schleife: true },
    "kaminfeger.sprung": { s: "woosh-kurz" },
    "kaminfeger.landung": { s: "whomp-weich" },
    "kaminfeger.sturz": { s: "krach" },
    "kaminfeger.fall": { s: "fall" },
    "dachlaeufer.abend": { s: "a-wind", schleife: true },
    "dachlaeufer.schritte": { s: "a-schritte", schleife: true },
    "dachlaeufer.sprung": { s: "woosh-kurz" },
    "dachlaeufer.landung": { s: "whomp-weich" },
    "dachlaeufer.prall": { s: "krach" },
    "dachlaeufer.fall": { s: "fall" },
    "stampfwerk.werk": { s: "a-kessel", schleife: true },
    "stampfwerk.dampf": { s: "a-wind", schleife: true },
    "stampfwerk.trippeln": { s: "a-schritte", schleife: true },
    "stampfwerk.schlag": { s: "whomp" },
    "stampfwerk.durch": { s: "klack" },
    "stampfwerk.treffer": { s: "krach" },
    "stampfwerk.zisch": { s: "zisch" },
    "bienenflug.wiese": { s: "a-grillen", schleife: true },
    "bienenflug.wespe": { s: "a-summen", schleife: true },
    "bienenflug.kehre": { s: "woosh-kurz" },
    "bienenflug.pollen": { s: "perle" },
    "bienenflug.stich": { s: "stich" },
    "bienenflug.matt": { s: "ab-sanft" },
    "marsrover.wind": { s: "a-wind", schleife: true },
    "marsrover.fahrt": { s: "a-kies", schleife: true },
    "marsrover.funk": { s: "sonar" },
    "marsrover.sprung": { s: "absprung" },
    "marsrover.landung": { s: "whomp-weich" },
    "marsrover.verpufft": { s: "ab-sanft" },
    "marsrover.stufe": { s: "tanken" },
    "marsrover.krach": { s: "krach" },
    "marsrover.fall": { s: "fall" },
    "marsrover.verloren": { s: "ab" },
    "spiegelsee.morgen": { d: "voegel", schleife: true },
    "spiegelsee.wind": { s: "a-wind", schleife: true },
    "spiegelsee.schritte": { s: "a-schritte", schleife: true },
    "spiegelsee.sprung": { s: "absprung" },
    "spiegelsee.landung": { s: "whomp-weich" },
    "spiegelsee.tauchen": { s: "plitsch" },
    "spiegelsee.erwachen": { s: "harfe-lang" },
    "spiegelsee.nebel": { s: "boee" },
    "spiegelsee.steg": { s: "klack" },
    "spiegelsee.stolpern": { s: "schnee-sturz" },
    "spiegelsee.ast": { s: "holzblock" },
    "spiegelsee.platsch": { d: "platsch" },
    "spiegelsee.glas": { d: "drehscheibe-klirr" },
    "spiegelsee.tor": { s: "perle" },
    "spiegelsee.kippen": { d: "schwerkraft-wechsel" },
    "spiegelsee.landschaft": { s: "harfe" },
    "spiegelsee.hecht": { s: "flosse" },
    "spiegelsee.voegel": { s: "flatter" },
    "seifenblase.abend": { s: "a-grillen", schleife: true },
    "seifenblase.wind": { s: "a-wind", schleife: true },
    "seifenblase.pusten": { s: "atem" },
    "seifenblase.platzen": { s: "pop" },
    "seifenblase.nachhall": { s: "perle" },
    "seifenblase.tropfen": { s: "plitsch" },
    "seifenblase.welt": { s: "harfe-lang" },
    "seifenblase.ansage": { s: "pling" },
    "seifenblase.aufwind": { s: "zisch" },
    "seifenblase.boee": { s: "boee" },
    "wasserlaeufer.teich": { d: "fischteich-teich", schleife: true },
    "wasserlaeufer.bach": { d: "blaetter-fluss", schleife: true },
    "wasserlaeufer.abend": { s: "a-grillen", schleife: true },
    "wasserlaeufer.ruder": { s: "plitsch" },
    "wasserlaeufer.landen": { s: "whomp-weich" },
    "wasserlaeufer.fisch": { s: "blubb" },
    "wasserlaeufer.schnapp": { d: "platsch" },
    "wasserlaeufer.sinken": { s: "rip" },
    "wasserlaeufer.fort": { s: "woosh-kurz" },
    "wasserlaeufer.hecht": { s: "flosse" },
    "wasserlaeufer.welt": { s: "harfe-lang" },
    "wasserlaeufer.ansage": { s: "pling" },
    "wasserlaeufer.bonus": { s: "pling" },
    "polwechsel.brummen": { s: "a-summen", schleife: true },
    "polwechsel.wind": { s: "a-fahrtwind", schleife: true },
    "polwechsel.umpolen": { s: "stich" },
    "polwechsel.anschlag": { s: "klack" },
    "polwechsel.funken": { s: "kohle" },
    "polwechsel.zone": { s: "harfe-lang" },
    "polwechsel.ansage": { s: "pling" },
    "polwechsel.stromaus": { s: "ab" },
    "polwechsel.stroman": { s: "tanken" },
    "polwechsel.takt": { s: "klick" },
    "polwechsel.sturz": { s: "krach" },
    "polwechsel.fall": { s: "fall" },
    "liftboy.halle": { s: "a-summen", schleife: true },
    "liftboy.schritt": { s: "klack" },
    "liftboy.buendig": { s: "pling" },
    "liftboy.stimmung": { s: "harfe-lang" },
    "liftboy.sturz": { s: "krach" },
    "liftboy.fall": { s: "fall" },
    "glockenturm.wind": { s: "a-wind", schleife: true },
    "glockenturm.glocke": { s: "glocke" },
    "glockenturm.sprung": { s: "woosh-kurz" },
    "glockenturm.taube": { s: "flatter" },
    "glockenturm.stimmung": { s: "harfe-lang" },
    "glockenturm.sturz": { s: "whomp" },
    "glockenturm.fall": { s: "fall" },
    "kugelfisch.meer": { s: "a-unterwasser", schleife: true },
    "kugelfisch.blasen": { s: "blubb" },
    "kugelfisch.luft": { s: "zisch" },
    "kugelfisch.schreck": { s: "stich" },
    "kugelfisch.flucht": { s: "flosse" },
    "kugelfisch.schnapp": { s: "krach" },
    "kugelfisch.stimmung": { s: "harfe-lang" },
    "kugelfisch.sturz": { s: "rip" },
    "schneeball.rollen": { s: "a-schnee", schleife: true },
    "schneeball.lawine": { s: "a-grollen", schleife: true },
    "schneeball.haufen": { s: "whomp-weich" },
    "schneeball.platt": { s: "krach" },
    "schneeball.sprung": { s: "absprung" },
    "schneeball.landung": { s: "whomp" },
    "schneeball.eis": { s: "a-eis", schleife: true },
    "schneeball.schmelz": { s: "zisch" },
    "schneeball.zerfall": { s: "schnee-sturz" },
    "schneeball.platsch": { s: "plitsch" },
    "schneeball.stimmung": { s: "harfe-lang" },
    "schneeball.ansage": { s: "pling" },
    "schneeball.steil": { s: "zisch" },
    "schneeball.bruecke": { s: "holzblock" },
    "heckenlaeufer.abend": { s: "a-grillen", schleife: true },
    "heckenlaeufer.schritte": { s: "a-schritte", schleife: true },
    "heckenlaeufer.kies": { s: "a-kies", schleife: true },
    "heckenlaeufer.sprung": { s: "absprung" },
    "heckenlaeufer.landung": { s: "whomp-weich" },
    "heckenlaeufer.rutschen": { s: "zisch" },
    "heckenlaeufer.ecke": { s: "woosh-kurz" },
    "heckenlaeufer.prall": { s: "krach" },
    "heckenlaeufer.stolpern": { s: "whomp" },
    "heckenlaeufer.platsch": { s: "plitsch" },
    "flipperturm.kessel": { s: "a-kessel", schleife: true },
    "flipperturm.flipper": { s: "klack" },
    "flipperturm.schlag": { s: "kick" },
    "flipperturm.durch": { s: "woosh-kurz" },
    "flipperturm.etage": { s: "glocke" },
    "flipperturm.holz": { s: "holzblock" },
    "flipperturm.stift": { s: "pling" },
    "flipperturm.bock": { s: "pop" },
    "flipperturm.hinab": { s: "ab-sanft" },
    "flipperturm.aus": { s: "zisch" },
    "briobahn.rollen": { d: "brio-rollen", schleife: true },
    "briobahn.weiche": { d: "brio-weiche" },
    "briobahn.ankunft": { d: "brio-ankunft" },
    "briobahn.sturz": { d: "brio-sturz" },
    "briobahn.legen": { d: "brio-legen" },
    "drehwelt.sand": { s: "a-kies", schleife: true },
    "drehwelt.dreh": { s: "whomp-weich" },
    "drehwelt.klack": { s: "klack" },
    "drehwelt.kammer": { s: "klack" },
    "drehwelt.durch": { s: "woosh-kurz" },
    "drehwelt.zu": { s: "holzblock" },
    "drehwelt.stachel": { s: "krach" },
    "drehwelt.begraben": { s: "schnee-sturz" },
    "drehwelt.tick": { s: "klick" },
    "haengebruecke.wind": { s: "a-wind", schleife: true },
    "haengebruecke.grollen": { s: "a-grollen", schleife: true },
    "haengebruecke.schritt": { s: "holzblock" },
    "haengebruecke.sprung": { s: "absprung" },
    "haengebruecke.landen": { s: "whomp-weich" },
    "haengebruecke.morsch": { s: "kohle" },
    "haengebruecke.bruch": { s: "krach" },
    "haengebruecke.reissen": { s: "rip" },
    "haengebruecke.fall": { s: "fall" },
    "zeitdreher.spulen": { s: "ratsche", schleife: true },
    "zeitdreher.tick": { s: "klick" },
    "zeitdreher.ruck": { s: "klack" },
    "zeitdreher.gatter": { s: "krach" },
    "zeitdreher.steg": { s: "kick" },
    "zeitdreher.pendel": { s: "woosh-kurz" },
    "zeitdreher.durch": { s: "pling" },
    "zeitdreher.leer": { s: "whomp-weich" },
    "zeitdreher.aus": { s: "whomp" },
    "zeitdreher.fall": { s: "fall" },
    "duenneseis.wind": { s: "a-wind", schleife: true },
    "duenneseis.kufen": { s: "a-eis", schleife: true },
    "duenneseis.bogen": { s: "a-schnee", schleife: true },
    "duenneseis.bruch": { s: "a-grollen", schleife: true },
    "duenneseis.laterne": { s: "perle" },
    "duenneseis.duenn": { s: "klack" },
    "duenneseis.einbruch": { d: "platsch" },
    "duenneseis.kante": { s: "brecher" },
    "duenneseis.ufer": { s: "whomp-weich" },
    "huetehund.alp": { s: "a-grillen", schleife: true },
    "huetehund.bach": { d: "blaetter-fluss", schleife: true },
    "huetehund.pfiff": { s: "pfiff" },
    "huetehund.wuff": { s: "wuff" },
    "huetehund.gatter": { s: "harfe" },
    "huetehund.holz": { s: "holzblock" },
    "huetehund.fall": { s: "fall" },
    "huetehund.platsch": { d: "platsch" },
    "huetehund.schatten": { s: "whomp-weich" },
    "huetehund.kies": { s: "klick" },
    "huetehund.dicht": { s: "perle" },
    "huetehund.wolf": { d: "blaetter-wisch" },
    "huetehund.verjagt": { s: "woosh-kurz" },
    "huetehund.riss": { s: "rip" },
    "huetehund.adler": { s: "schrei" },
    "huetehund.fluegel": { s: "flatter" },
    "kreidebahn.los": { s: "stift" },
    "kreidebahn.kratzen": { s: "a-kreide", schleife: true },
    "kreidebahn.fahrt": { s: "a-fahrtwind", schleife: true },
    "kreidebahn.sprung": { s: "woosh-kurz" },
    "kreidebahn.landung": { s: "whomp-weich" },
    "kreidebahn.broeckeln": { s: "kohle" },
    "kreidebahn.nass": { s: "plitsch" },
    "kreidebahn.sturz": { s: "schnee-sturz" },
    "kreidebahn.fels": { s: "krach" },
    "kreidebahn.fall": { s: "fall" },
    "feuerwerker.puls": { s: "pauke" },
    "feuerwerker.abschuss": { s: "abschuss" },
    "feuerwerker.knall": { s: "knall" },
    "feuerwerker.widerhall": { s: "widerhall" },
    "feuerwerker.knistern": { s: "knistern" },
    "feuerwerker.verpufft": { s: "verpuffen" },
    "feuerwerker.leer": { s: "klick" },
    "feuerwerker.aus": { s: "whomp" },
    "feuerwerker.publikum": { s: "a-publikum", schleife: true },
    "feuerwerker.nacht": { s: "a-grillen", schleife: true },
    // Blitzfänger: Regen und das Knistern der Leitblitze als Kulisse, der
    // Ableiter, der Fang, der Einschlag, der Donner (verzögert nach dem
    // Abstand) und das Feuer.
    "blitzfaenger.regen": { s: "a-regen", schleife: true },
    "blitzfaenger.knistern": { s: "a-knistern", schleife: true },
    "blitzfaenger.setzen": { s: "klack" },
    "blitzfaenger.fang": { s: "blitz-fang" },
    "blitzfaenger.einschlag": { s: "einschlag" },
    "blitzfaenger.donner": { s: "donner" },
    "blitzfaenger.brand": { s: "kohle" },
    "lawinenpieps.pieps": { s: "pieps" },
    "lawinenpieps.wind": { s: "a-wind", schleife: true },
    "lawinenpieps.schritt": { s: "knirschen" },
    "lawinenpieps.sonde": { s: "sonde" },
    "lawinenpieps.treffer": { s: "whomp-weich" },
    "lawinenpieps.schaufel": { s: "schaufel" },
    "lawinenpieps.fund": { s: "aufatmen" },
    "lawinenpieps.handy": { s: "klack" },
    "lawinenpieps.stoerung": { s: "a-kies", schleife: true },
    "lawinenpieps.aus": { s: "ab-sanft" },
    "lawinenpieps.lawine": { s: "boee" },
    "dominobahn.los": { s: "klack" },
    "dominobahn.klack": { s: "domino" },
    "dominobahn.legen": { s: "domino" },
    "dominobahn.zurueck": { s: "domino" },
    "dominobahn.rampe": { s: "holzblock" },
    "dominobahn.bonus": { s: "marimba" },
    "dominobahn.fehler": { s: "ab-sanft" },
    "dominobahn.stillstand": { s: "whomp-weich" },
    "dominobahn.abend": { s: "a-grillen", schleife: true },
    "schneemann.sommer": { s: "a-grillen", schleife: true },
    "schneemann.badi": { s: "a-badi", schleife: true },
    "schneemann.zischen": { s: "a-zischen", schleife: true },
    "schneemann.brunnen": { d: "blaetter-fluss", schleife: true },
    "schneemann.grill": { s: "a-brutzeln", schleife: true },
    "schneemann.sprenger": { s: "a-schnee", schleife: true },
    "schneemann.zeppelin": { s: "a-propeller", schleife: true },
    "schneemann.schritt": { s: "knirsch" },
    "schneemann.tropfen": { s: "plitsch" },
    "schneemann.kuehl": { s: "atem" },
    "schneemann.eis": { s: "eiswuerfel" },
    "schneemann.glace": { s: "blubb" },
    "schneemann.schirm": { s: "schirm" },
    "schneemann.velo": { s: "woosh-kurz" },
    "schneemann.wagen": { s: "boee" },
    "schneemann.schmelzen": { d: "platsch" },
    "sturmauge.sturm": { s: "a-wind", schleife: true },
    "sturmauge.regen": { s: "a-regen", schleife: true },
    "sturmauge.grollen": { s: "a-grollen", schleife: true },
    "sturmauge.donner": { s: "donner" },
    "sturmauge.ring": { s: "woosh-kurz" },
    "sturmauge.anstoss": { s: "flatter" },
    "sturmauge.wende": { s: "boee" },
    "sturmauge.absturz": { s: "brecher" },
    "sturmauge.schrei": { s: "schrei" },
    // Hackbrett: jede Saite mit ihrer eigenen Tonhöhe ({ note }: MIDI), der
    // falsche Griff, das Ende und das Feuer im Ofen der Stube.
    "hackbrett.ton": { s: "hackbrett" },
    "hackbrett.fehl": { s: "hackbrett-fehl" },
    "hackbrett.aus": { s: "whomp-weich" },
    "hackbrett.ofen": { s: "a-knistern", schleife: true },
    "seilschaft.wind": { s: "a-wind", schleife: true },
    "seilschaft.broeckeln": { s: "a-kies", schleife: true },
    "seilschaft.los": { s: "schnee-landung" },
    "seilschaft.greifen": { s: "klack" },
    "seilschaft.schwung": { s: "woosh-kurz" },
    "seilschaft.umlenk": { s: "pling" },
    "seilschaft.edelweiss": { s: "harfe" },
    "seilschaft.ausbruch": { s: "krach" },
    "seilschaft.fels": { s: "whomp" },
    "seilschaft.fehlgriff": { s: "knirschen" },
    "seilschaft.fall": { s: "fall" },
    "seilschaft.dohle": { s: "schrei" },
    "flohzirkus.zelt": { s: "a-publikum", schleife: true },
    "flohzirkus.knistern": { s: "a-knistern", schleife: true },
    "flohzirkus.los": { s: "trommelwirbel" },
    "flohzirkus.spannen": { s: "klick" },
    "flohzirkus.faden": { s: "pling" },
    "flohzirkus.podest": { s: "absprung" },
    "flohzirkus.wand": { s: "pop" },
    "flohzirkus.reifen": { s: "fanfare-klein" },
    "flohzirkus.feuer": { s: "verpuffen" },
    "flohzirkus.messer": { s: "stich" },
    "flohzirkus.keule": { s: "klack" },
    "flohzirkus.fall": { s: "fall" },
    // Töffli: der Zweitakter (schneller mit Gas) und die Grillen am Abend,
    // der Kickstart, Absprung, Landung, das Holz der Rampe, Salto und
    // Doppelsalto, das Nachtanken, der leere Tank, der Sturz und der Tobel.
    "toeffli.motor": { s: "a-propeller", schleife: true },
    "toeffli.abend": { s: "a-grillen", schleife: true },
    "toeffli.los": { s: "kick" },
    "toeffli.sprung": { s: "woosh-kurz" },
    "toeffli.landung": { s: "whomp-weich" },
    "toeffli.holz": { s: "klack" },
    "toeffli.salto": { s: "harfe" },
    "toeffli.doppel": { s: "fanfare-klein" },
    "toeffli.tanken": { s: "tanken" },
    "toeffli.leer": { s: "ab-sanft" },
    "toeffli.sturz": { s: "krach" },
    "toeffli.fall": { s: "fall" },
    // Leuchtturm: Sturm und Regen, der Hüpfer auf Holz und auf Eisen, der
    // Fall durch die Luke, der Durchschlag, das Zischen in der Pfütze, das
    // Verlöschen ohne Zug, der Donner und das Knistern, wenn der Zug ausgeht.
    "leuchtturm.sturm": { s: "a-wind", schleife: true },
    "leuchtturm.regen": { s: "a-regen", schleife: true },
    "leuchtturm.hupf": { s: "klack" },
    "leuchtturm.rost": { s: "klick" },
    "leuchtturm.durch": { s: "woosh-kurz" },
    "leuchtturm.schlag": { s: "brecher" },
    "leuchtturm.zisch": { s: "zisch" },
    "leuchtturm.aus": { s: "verpuffen" },
    "leuchtturm.donner": { s: "donner" },
    "leuchtturm.flackern": { s: "knistern" },
    "doppelgaenger.halle": { s: "a-wind", schleife: true },
    "doppelgaenger.rueck": { s: "aufladen", schleife: true },
    "doppelgaenger.los": { s: "woosh-kurz" },
    "doppelgaenger.ticken": { s: "klick" },
    "doppelgaenger.knapp": { s: "pieps" },
    "doppelgaenger.schluessel": { s: "pling" },
    "doppelgaenger.zu": { s: "klack" },
    "doppelgaenger.tor": { s: "harfe" },
    "doppelgaenger.begegnung": { s: "widerhall" },
    "doppelgaenger.glocke": { s: "glocke" },
    // Spiegelkabinett: draussen der Rummel, drinnen summt das Licht; ein
    // Spiegel klappt (oder klemmt), der Strahl prallt ab, ein Kristall
    // klingt (ein goldener mit Fanfare), ein fester Spiegel erscheint, der
    // Strahl beginnt, zerstiebt am Rahmen oder erlischt.
    "spiegelkabinett.rummel": { s: "a-publikum", schleife: true },
    "spiegelkabinett.summen": { s: "a-summen", schleife: true },
    "spiegelkabinett.los": { s: "woosh-kurz" },
    "spiegelkabinett.klapp": { s: "klick" },
    "spiegelkabinett.gesperrt": { s: "knirsch" },
    "spiegelkabinett.spiegel": { s: "pling" },
    "spiegelkabinett.kristall": { s: "glocke" },
    "spiegelkabinett.gold": { s: "fanfare-klein" },
    "spiegelkabinett.eisen": { s: "klack" },
    "spiegelkabinett.wand": { s: "krach" },
    "spiegelkabinett.aus": { s: "ab-sanft" },
    // Pickel: der Hieb ins Eis, das Abgleiten am Fels, das Rutschen auf
    // Glatteis, das Lösen, Landung und Sturz, das Rastband, die letzten
    // Sekunden, das Ende und der Nachtwind an der Wand; «hui», wenn es das Tier
    // hinaufspickt.
    "pickel.eis": { s: "stich" },
    "pickel.fels": { s: "klack" },
    "pickel.rutsch": { s: "rip" },
    "pickel.los": { s: "knirsch" },
    "pickel.wurf": { s: "hui" },
    "pickel.landung": { s: "schnee-landung" },
    "pickel.sturz": { s: "schnee-sturz" },
    "pickel.rast": { s: "harfe" },
    "pickel.tick": { s: "countdown" },
    "pickel.ende": { s: "glocke" },
    "pickel.wind": { s: "a-wind", schleife: true },
    // Glühwurm: das Losfliegen, jedes Licht (die Höhe steigt), der Mondtropfen,
    // das Erlöschen in der eigenen Spur, das Platschen am Schilf, die Grillen
    // der Sommernacht und das Summen der Flügel.
    "gluehwurm.start": { s: "woosh-kurz" },
    "gluehwurm.licht": { s: "perle" },
    "gluehwurm.mond": { s: "harfe-lang" },
    "gluehwurm.spur": { s: "verpuffen" },
    "gluehwurm.ufer": { s: "plitsch" },
    "gluehwurm.nacht": { s: "a-grillen", schleife: true },
    "gluehwurm.summen": { s: "a-summen", schleife: true },
    // Tresor: das Schloss rastet ein, der Alarm, die Riegel, die schwere Tür,
    // das Gold, der Start und das Summen im Tresorraum.
    "tresor.klick": { s: "tresor-klick" },
    "tresor.alarm": { s: "tresor-alarm" },
    "tresor.riegel": { s: "klack" },
    "tresor.tuer": { s: "whomp" },
    "tresor.offen": { s: "fanfare-klein" },
    "tresor.gold": { s: "pling" },
    "tresor.los": { s: "klick" },
    "tresor.raum": { s: "a-summen", schleife: true },
    // Fluglotse: die Ansage am Rand, das Fassen, die Linie auf dem Platz,
    // die Landung, die Warnung (zu nah), das Umkehren am Rand, der
    // Zusammenstoss und das Brummen der Motoren.
    "fluglotse.ansage": { s: "pieps" },
    "fluglotse.griff": { s: "klick" },
    "fluglotse.ziel": { s: "pling" },
    "fluglotse.landung": { s: "glocke" },
    "fluglotse.warnung": { s: "sonar" },
    "fluglotse.kehre": { s: "woosh-kurz" },
    "fluglotse.crash": { s: "einschlag" },
    "fluglotse.motor": { s: "a-propeller", schleife: true },
    // Eisbohrer: der Motor des Bohrturms (schneller, wenn er bohrt), Wind
    // über dem Schnee, das Knacken im Gletscher; jede Schicht knirscht, eine
    // Kette klingt, ein Brocken kracht, der Frost knistert und friert zu.
    "eisbohrer.motor": { d: "drift-motor", schleife: true, tempo: true },
    "eisbohrer.wind": { s: "a-wind", schleife: true },
    "eisbohrer.eis": { s: "a-eis", schleife: true },
    "eisbohrer.durch": { s: "knirsch" },
    "eisbohrer.kette": { s: "pling" },
    "eisbohrer.zurueck": { s: "woosh-kurz" },
    "eisbohrer.wasser": { s: "blubb" },
    "eisbohrer.bruch": { s: "krach" },
    "eisbohrer.knister": { s: "knistern" },
    "eisbohrer.frost": { s: "eiswuerfel" },
    "zuendschnur.zisch": { s: "a-zischen", schleife: true },
    "zuendschnur.regen": { s: "a-regen", schleife: true },
    "zuendschnur.los": { s: "zisch" },
    "zuendschnur.tropfen": { s: "plitsch" },
    "zuendschnur.nass": { s: "blubb" },
    "zuendschnur.zuenden": { s: "abschuss" },
    "zuendschnur.knistern": { s: "knistern" },
    "zuendschnur.knall": { s: "knall" },
    "zuendschnur.kerze": { s: "woosh-kurz" },
    "zuendschnur.aus": { s: "verpuffen" },
    "eispalast.rutsch": { s: "woosh-kurz" },
    "eispalast.stoss": { s: "eiswuerfel" },
    "eispalast.schnee": { s: "schnee-landung" },
    "eispalast.kristall": { s: "pling" },
    "eispalast.knacks": { s: "knistern" },
    "eispalast.bruch": { s: "krach" },
    "eispalast.pfeil": { s: "klick" },
    "eispalast.halle": { s: "fanfare-klein" },
    "eispalast.zapfen": { s: "stich" },
    "eispalast.platsch": { s: "brecher" },
    "eispalast.kulisse": { s: "a-eis", schleife: true },
    // Schattentheater: die Kerze knistert, durchs Dach zieht ein wenig Wind,
    // er geht hörbar; eine Stufe klopft leise, nach einem Fall setzt er auf,
    // jedes geschaffte Stück klingt eine Stufe höher, Neues wird mit der
    // Harfe angekündigt. Ins Licht verpufft er, an der Wand gibt es einen
    // dumpfen Schlag, Stacheln stechen, und die Laterne bimmelt.
    "schattentheater.start": { s: "woosh-kurz" },
    "schattentheater.kerze": { s: "a-knistern", schleife: true },
    "schattentheater.wind": { s: "a-wind", schleife: true },
    "schattentheater.schritte": { s: "a-schritte", schleife: true },
    "schattentheater.stufe": { s: "holzblock" },
    "schattentheater.landen": { s: "ab-sanft" },
    "schattentheater.strecke": { s: "marimba" },
    "schattentheater.neu": { s: "harfe" },
    "schattentheater.licht": { s: "verpuffen" },
    "schattentheater.stoss": { s: "whomp" },
    "schattentheater.stich": { s: "stich" },
    "schattentheater.kopf": { s: "glocke" },
    // Laternenanzünder: Schnee knirscht unter den Reifen, die Flamme an der
    // Spitze knistert, der Wind pfeift; eine Laterne geht an, eine bleibt
    // dunkel, der Christbaum leuchtet auf, die Stange bricht.
    "laternenanzuender.fahrt": { s: "a-schnee", schleife: true },
    "laternenanzuender.flamme": { s: "a-knistern", schleife: true },
    "laternenanzuender.wind": { s: "a-wind", schleife: true },
    "laternenanzuender.los": { s: "harfe" },
    "laternenanzuender.zuend": { s: "pling" },
    "laternenanzuender.dunkel": { s: "ab-sanft" },
    "laternenanzuender.stern": { s: "glocke" },
    "laternenanzuender.boee": { s: "boee" },
    "laternenanzuender.bruch": { s: "krach" },
    // Klavierzügler: Der Balken ist die Klaviatur – der Flügel klimpert
    // links tief und rechts hoch. Ist er abgeliefert, wird darauf gespielt.
    "klavierzuegler.klimpern": { s: "hackbrett" },
    "klavierzuegler.poltern": { s: "holzblock" },
    "klavierzuegler.glocke": { s: "glocke" },
    "klavierzuegler.boee": { s: "boee" },
    "klavierzuegler.knarren": { s: "knirschen" },
    "klavierzuegler.lieferung": { s: "klavier" },
    "klavierzuegler.aufsetzen": { s: "stift" },
    "klavierzuegler.fall": { s: "fall" },
    "klavierzuegler.krach": { s: "krach" },
    "klavierzuegler.donner": { s: "donner" },
    "klavierzuegler.wind": { s: "a-wind", schleife: true },
    "klavierzuegler.rollen": { s: "a-kies", schleife: true },
    // Trychler: die Treichel (tief, je Treffer im selben Schwung ein Ton höher
    // auf dem Hackbrett), die Geister am Rand, der Schnabel der Geiss, der Wind.
    "trychler.wind": { s: "a-wind", schleife: true },
    "trychler.schlag": { s: "glocke" },
    "trychler.treffer": { s: "hackbrett" },
    "trychler.weg": { s: "verpuffen" },
    "trychler.kommt": { s: "atem" },
    "trychler.zuckt": { s: "klack" },
    "trychler.schnabel": { s: "holzblock" },
    "trychler.stoss": { s: "woosh-kurz" },
    "trychler.prall": { s: "einschlag" },
    "trychler.bozen": { s: "donner" },
    "trychler.wirr": { s: "rip" },
    "trychler.schritt": { s: "knirschen" },
    "trychler.ort": { s: "glocke" },
    "trychler.aus": { s: "whomp" },
    // Apfelschuss: das Volk auf dem Markt, der Wind und der Herzschlag vor dem
    // Schuss als Kulisse; der Schuss zischt davon, der Apfel platzt wie an die
    // Wand geworfen, die Saite (steigt mit jedem weiteren Apfel desselben
    // Bolzens), Gold, Stein, Holz, Pechtopf, der gefallene Apfel, Korb, Fass,
    // Der Schuss.
    "apfelschuss.volk": { s: "a-publikum", schleife: true },
    "apfelschuss.wind": { s: "a-wind", schleife: true },
    "apfelschuss.herz": { s: "a-herz", schleife: true },
    "apfelschuss.schuss": { s: "swisch" },
    "apfelschuss.treffer": { s: "frucht" },
    "apfelschuss.saite": { s: "hackbrett" },
    "apfelschuss.gold": { s: "harfe" },
    "apfelschuss.stein": { s: "klack" },
    "apfelschuss.holz": { s: "holzblock" },
    "apfelschuss.topf": { s: "verpuffen" },
    "apfelschuss.boden": { s: "rip" },
    "apfelschuss.korb": { s: "absprung" },
    "apfelschuss.fass": { s: "domino" },
    "apfelschuss.aus": { s: "ab-sanft" },
    "apfelschuss.meister": { s: "fanfare-klein" },
    // Musketier: Stahl mit einer Tonleiter in der Serie, Schwünge, Stolpern,
    // Tinte; das Messer, wie es gezogen wird und wie es fliegt.
    "musketier.wind": { s: "a-wind", schleife: true },
    "musketier.stahl": { s: "tresor-klick" },
    "musketier.saite": { s: "glocke" },
    "musketier.hieb": { s: "woosh-kurz" },
    "musketier.fehl": { s: "whomp-weich" },
    "musketier.schild": { s: "klack" },
    "musketier.mantel": { s: "flatter" },
    "musketier.tinte": { s: "plitsch" },
    "musketier.duell": { s: "trommelwirbel" },
    "musketier.meister": { s: "fanfare-klein" },
    "musketier.getroffen": { s: "krach" },
    "musketier.schritt": { s: "holzblock" },
    "musketier.zieht": { s: "klinge" },
    "musketier.messer": { s: "swisch" },
    "musketier.blatt": { s: "boee" },
    // Motte: Das Feuer prasselt lauter und die Flügel summen höher, je näher sie
    // ist; jeder Lichtkreis hinein klingt eine Stufe höher.
    "motte.nacht": { s: "a-grillen", schleife: true },
    "motte.feuer": { s: "a-knistern", schleife: true },
    "motte.fluegel": { s: "a-summen", schleife: true },
    "motte.wind": { s: "a-wind", schleife: true },
    "motte.kreis": { s: "hackbrett" },
    "motte.funken": { s: "woosh-kurz" },
    "motte.zielt": { s: "pieps" },
    "motte.warnung": { s: "zisch" },
    "motte.stichflamme": { s: "brecher" },
    "motte.glut": { s: "harfe" },
    "motte.platzt": { s: "knall" },
    "motte.ruf": { s: "sonar" },
    "motte.fledermaus": { s: "flatter" },
    "motte.tod": { s: "verpuffen" },
    // Kaleidoskop: ein weiter, stiller Raum, Steine wie angeschlagene Saiten
    // (jede Stufe in ihrer Tonart), das Einrasten des Rohrs, das Muster als
    // Harfe, eine Scherbe, die sich meldet, Zeiger, Welle, Kette, das Pendel,
    // das knappe Licht und wie das Glas springt.
    "kaleidoskop.raum": { s: "a-weltraum", schleife: true },
    "kaleidoskop.stein": { s: "hackbrett" },
    "kaleidoskop.klack": { s: "tresor-klick" },
    "kaleidoskop.muster": { s: "harfe" },
    "kaleidoskop.dreh": { s: "woosh-kurz" },
    "kaleidoskop.scherbe": { s: "eiswuerfel" },
    "kaleidoskop.zeiger": { s: "klack" },
    "kaleidoskop.schwung": { s: "woosh-kurz" },
    "kaleidoskop.welle": { s: "pauke" },
    "kaleidoskop.kette": { s: "knistern" },
    "kaleidoskop.knapp": { s: "pieps" },
    "kaleidoskop.treffer": { s: "krach" },
    "kaleidoskop.schlag": { s: "whomp" },
    "kaleidoskop.dunkel": { s: "fall" },
    "zapping.klack": { s: "klack" },
    "zapping.schnee": { s: "zisch" },
    "zapping.gut": { s: "hackbrett" },
    "zapping.sieg": { s: "fanfare" },
    "zapping.weg": { s: "krach" },
    "zapping.fauch": { s: "verpuffen" },
    "zapping.tipp": { s: "domino" },
    "zapping.klatsch": { s: "knall" },
    "zapping.glocke": { s: "glocke" },
    "zapping.bass": { s: "pauke" },
    "zapping.takt": { s: "domino" },
    "zapping.melodie": { s: "hackbrett" },
    "zapping.film": { s: "trommelwirbel" },
    "zapping.pause": { s: "harfe" },
    "zapping.aus": { s: "ab" },
    "zapping.summen": { s: "a-summen", schleife: true },
    // Rösselsprung: Hufe auf Marmor, Statuen zerspringen, die Kante grollt
    "roesselsprung.los": { s: "harfe" },
    "roesselsprung.sprung": { s: "woosh-kurz" },
    "roesselsprung.landung": { s: "holzblock" },
    "roesselsprung.schlag": { s: "einschlag" },
    "roesselsprung.beute": { s: "perle" },
    "roesselsprung.matt": { s: "fanfare" },
    "roesselsprung.zug": { s: "whomp-weich" },
    "roesselsprung.auftritt": { s: "pauke" },
    "roesselsprung.bruch": { s: "verpuffen" },
    "roesselsprung.donner": { s: "donner" },
    "roesselsprung.tod": { s: "krach" },
    "roesselsprung.sturz": { s: "fall" },
    "roesselsprung.wind": { s: "a-wind", schleife: true },
    "roesselsprung.grollen": { s: "a-grollen", schleife: true },
    // Jahreszeiten: Grillen und Wind als Kulisse, die Wechsel als Marimba und
    // Eis.
    "jahreszeiten.sommerluft": { s: "a-grillen", schleife: true },
    "jahreszeiten.winterwind": { s: "a-wind", schleife: true },
    "jahreszeiten.schritte": { s: "a-schritte", schleife: true },
    "jahreszeiten.los": { s: "harfe" },
    "jahreszeiten.winter": { s: "eiswuerfel" },
    "jahreszeiten.sommer": { s: "marimba" },
    "jahreszeiten.wurf": { s: "absprung" },
    "jahreszeiten.landung": { s: "schnee-landung" },
    "jahreszeiten.kristall": { s: "perle" },
    "jahreszeiten.edelweiss": { s: "pling" },
    "jahreszeiten.front": { s: "boee" },
    "jahreszeiten.platsch": { s: "plitsch" },
    "jahreszeiten.absturz": { s: "fall" },
    "jahreszeiten.aufprall": { s: "whomp" },
    "jahreszeiten.glocke": { s: "glocke" },
    // Fuchs und Meute: der Lauf durch den Schnee und der Nachtwind als Kulissen,
    // dazu Haken, Gebell, Baum, Zaun, Eis und Huhn.
    "fuchs.lauf": { s: "a-schnee", schleife: true },
    "fuchs.nacht": { s: "a-wind", schleife: true },
    "fuchs.haken": { s: "schnee-sturz" },
    "fuchs.bellen": { s: "wuff" },
    "fuchs.baum": { s: "whomp-weich" },
    "fuchs.zaun": { s: "krach" },
    "fuchs.eis": { s: "knirsch" },
    "fuchs.wasser": { d: "platsch" },
    "fuchs.huhn": { s: "flatter" },
    "fuchs.treffer": { s: "marimba" },
    "fuchs.pfiff": { s: "pfiff" },
    "fuchs.sprint": { s: "woosh-kurz" },
    "fuchs.gefangen": { s: "schnee-landung" },
    "fuchs.ende": { s: "ab-sanft" },
    // Drachenkampf: Die straffe Schnur sirrt mit dem Tempo, locker knattert das
    // Papier, die Roten klingeln.
    "drachenkampf.fest": { s: "a-dra-fest", schleife: true },
    "drachenkampf.sirren": { s: "a-dra-sirren", schleife: true },
    "drachenkampf.flattern": { s: "a-dra-flattern", schleife: true },
    "drachenkampf.gloeckchen": { s: "a-dra-gloeckchen", schleife: true },
    "drachenkampf.wind": { s: "a-wind", schleife: true },
    "drachenkampf.zug": { s: "dra-zug" },
    "drachenkampf.schnitt": { s: "dra-schnitt" },
    "drachenkampf.tabla": { s: "dra-tabla" },
    "drachenkampf.jubel": { s: "dra-jubel" },
    "drachenkampf.stoss": { s: "dra-stoss" },
    "drachenkampf.zielt": { s: "dra-zielt" },
    "drachenkampf.riss": { s: "dra-riss" },
    "drachenkampf.tauben": { s: "dra-tauben" },
    "drachenkampf.feuerwerk": { s: "dra-feuerwerk" },
    // Töpferscheibe: die Scheibe surrt und stolpert, wenn der Ton eiert, die
    // nasse Hand gleitet, der Ofen faucht, und jedes Gefäss klingt angeschlagen
    // nach seiner Form.
    "toepferscheibe.scheibe": { s: "a-toe-scheibe", schleife: true },
    "toepferscheibe.gleiten": { s: "a-toe-gleiten", schleife: true },
    "toepferscheibe.zikaden": { s: "a-toe-zikaden", schleife: true },
    "toepferscheibe.fassen": { s: "toe-fassen" },
    "toepferscheibe.klumpen": { s: "toe-klumpen" },
    "toepferscheibe.ofen": { s: "toe-ofen" },
    "toepferscheibe.klang": { s: "toe-klang" },
    "toepferscheibe.singen": { s: "toe-singen" },
    "toepferscheibe.scherben": { s: "toe-scherben" },
    "toepferscheibe.knistern": { s: "toe-knistern" },
    "toepferscheibe.aechzen": { s: "toe-aechzen" },
    "toepferscheibe.klatsch": { s: "toe-klatsch" },
    // Boxbude: Drehorgel, Leder auf Backe, Bauch und Kinn, Luftzug, Gong, und
    // jeder Gegner mit seinem Laut.
    "boxbude.orgel": { s: "a-box-orgel", schleife: true },
    "boxbude.gong": { s: "box-gong" },
    "boxbude.luft": { s: "swisch" },
    "boxbude.hepp": { s: "box-hepp" },
    "boxbude.eigen": { s: "box-eigen" },
    "boxbude.backe": { s: "box-backe" },
    "boxbude.bauch": { s: "box-bauch" },
    "boxbude.deckung": { s: "box-deckung" },
    "boxbude.wumms": { s: "box-wumms" },
    "boxbude.jubel": { d: "turmspringen-publikum" },
    "boxbude.plakat": { s: "flatter" },
    // Champagner: jede Schale mit ihrem eigenen Ton, der Korken an der Bar, die
    // Kapelle, der Dackel, der Tusch und die gestopfte Posaune.
    "champagner.kapelle": { s: "a-cha-kapelle", schleife: true },
    "champagner.glas": { s: "cha-glas" },
    "champagner.scherben": { s: "cha-scherben" },
    "champagner.serviert": { s: "cha-serviert" },
    "champagner.nachschub": { s: "cha-nachschub" },
    "champagner.prosit": { s: "cha-prosit" },
    "champagner.krach": { s: "cha-krach" },
    "champagner.schluss": { s: "cha-schluss" },
    "champagner.tusch": { s: "cha-tusch" },
    "champagner.schlag": { s: "cha-stampf" },
    "champagner.horn": { s: "cha-horn" },
    "champagner.stufe": { s: "whomp" },
    "champagner.dackel": { s: "wuff" },
    "champagner.trommel": { s: "trommelwirbel" },
    "champagner.knall": { s: "knall" },
    // Abbruch: Stein, Holz und Glas brechen verschieden, der Einsturz
    // grollt, der Schutt prasselt, das Seil ächzt.
    "abbruchbirne.diesel": { s: "a-abb-diesel", schleife: true },
    "abbruchbirne.seil": { s: "a-abb-seil", schleife: true },
    "abbruchbirne.knarren": { s: "abb-knarren" },
    "abbruchbirne.stein": { s: "abb-stein" },
    "abbruchbirne.holz": { s: "abb-holz" },
    "abbruchbirne.glas": { s: "abb-glas" },
    "abbruchbirne.blech": { s: "abb-blech" },
    "abbruchbirne.einsturz": { s: "abb-einsturz" },
    "abbruchbirne.schutt": { s: "abb-schutt" },
    "abbruchbirne.klavier": { s: "abb-klavier" },
    "abbruchbirne.knall": { s: "donner" },
    "abbruchbirne.zischt": { s: "zisch" },
    "abbruchbirne.pfiff": { s: "pfiff" },
    "abbruchbirne.wind": { s: "boee" },
    // Fahnenschwinger: die Seide knattert nach ihrem Tempo, das Alphorn hält den
    // Ton, dazu Griff, Schnalzen, Treichel und das «Ahh» der Leute.
    "fahnenschwinger.seide": { s: "a-fah-seide", schleife: true },
    "fahnenschwinger.alphorn": { s: "a-fah-alphorn", schleife: true },
    "fahnenschwinger.wind": { s: "a-wind", schleife: true },
    "fahnenschwinger.schnalz": { s: "fah-schnalz" },
    "fahnenschwinger.griff": { s: "fah-griff" },
    "fahnenschwinger.dreh": { s: "woosh-kurz" },
    "fahnenschwinger.band": { s: "fah-treichel" },
    "fahnenschwinger.knauf": { s: "glocke" },
    "fahnenschwinger.ahh": { s: "fah-ahh" },
    "fahnenschwinger.riss": { s: "fah-riss" },
    "fahnenschwinger.dohle": { s: "fah-dohle" },
    "fahnenschwinger.ruf": { s: "fah-hopp" },
    "fahnenschwinger.akt": { s: "fah-ruf" },
    "fahnenschwinger.boden": { s: "fah-boden" },
    // Hosenlupf (hosenlupf.js): Zwilch und Keuchen im Griff, Schnauben als
    // Ansage, der dumpfe Fall ins Sägemehl, und das Rund, das raunt und jubelt.
    "hosenlupf.publikum": { d: "publikum", schleife: true },
    "hosenlupf.jubel": { d: "turmspringen-publikum" },
    "hosenlupf.raunen": { s: "atem" },
    "hosenlupf.stoff": { s: "hos-stoff" },
    "hosenlupf.keuchen": { s: "hos-keuchen" },
    "hosenlupf.schnauben": { s: "hos-schnauben" },
    "hosenlupf.scharren": { s: "knirschen" },
    "hosenlupf.stolpern": { s: "woosh-kurz" },
    "hosenlupf.aufprall": { s: "hos-aufprall" },
    "hosenlupf.wischen": { d: "blaetter-wisch" },
    "hosenlupf.treicheln": { s: "glocke" },
    "hosenlupf.jauchzer": { s: "hos-jauchzer" },
    "hosenlupf.boe": { s: "boee" },
    "hosenlupf.donner": { s: "donner" },
    // Primadonna: ihre Stimme und der Tenor in der Gondel als Kulissen (setze:
    // Tonhöhe); das Glas zerspringt auf seinem Ton, das Orchester zupft den
    // Akkord dazu, ein Seil des Leuchters reisst, der Leuchter fällt, Rotes
    // kommt, Luft holen, der Kiekser, Applaus, Kohlkopf, das hohe C, ein Wurf
    // aus dem Saal, ein Seil wird geknüpft.
    "primadonna.stimme": { s: "a-pri-stimme", schleife: true },
    "primadonna.tenor": { s: "a-pri-tenor", schleife: true },
    "primadonna.klirr": { s: "pri-klirr" },
    "primadonna.zupf": { s: "pri-zupf" },
    "primadonna.seil": { s: "pri-seil" },
    "primadonna.sturz": { s: "pri-sturz" },
    "primadonna.warnung": { s: "pri-warnung" },
    "primadonna.atem": { s: "pri-atem" },
    "primadonna.kiekser": { s: "pri-kiekser" },
    "primadonna.applaus": { s: "pri-applaus" },
    "primadonna.kohl": { s: "pri-kohl" },
    "primadonna.kaskade": { s: "pri-kaskade" },
    "primadonna.wurf": { s: "swisch" },
    "primadonna.knoten": { s: "klack" },
    // Geisselchlöpfer: der Knall mit dem Echo der Hauswände, das Zischen der
    // Schnur davor, Geister, die verwehen, die Treicheln des Wilden Manns –
    // alles selbst gebaut.
    "geisselchloepfer.nacht": { s: "a-gei-nacht", schleife: true },
    "geisselchloepfer.mann": { s: "a-gei-mann", schleife: true },
    "geisselchloepfer.knall": { s: "gei-knall" },
    "geisselchloepfer.doppel": { s: "gei-doppel" },
    "geisselchloepfer.zisch": { s: "gei-zisch" },
    "geisselchloepfer.geist": { s: "gei-geist" },
    "geisselchloepfer.maske": { s: "gei-maske" },
    "geisselchloepfer.schnell": { s: "gei-pfiff" },
    "geisselchloepfer.blasen": { s: "gei-blasen" },
    "geisselchloepfer.aus": { s: "gei-aus" },
    "geisselchloepfer.glocke": { s: "gei-treichel" },
    "geisselchloepfer.stampft": { s: "gei-stampf" },
    "geisselchloepfer.kinder": { s: "gei-kinder" },
    "geisselchloepfer.schreck": { s: "gei-schreck" },
    "geisselchloepfer.hund": { s: "wuff" },
    "geisselchloepfer.vertrieben": { s: "gei-vertrieben" },
    "geisselchloepfer.ende": { s: "gei-ende" },
    // Burgbelagerung: Das Holz ächzt, das Gegengewicht rumpelt, die Schlinge
    // pfeift; Stein klingt auf Erde, Holz und Schale verschieden, Hasen quieken,
    // und die Drehleier dreht eiliger, je näher das Heer kommt.
    "burgbelagerung.leier": { s: "a-bur-leier", schleife: true },
    "burgbelagerung.schwung": { s: "bur-schwung" },
    "burgbelagerung.schlinge": { s: "bur-schlinge" },
    "burgbelagerung.erde": { s: "bur-erde" },
    "burgbelagerung.holz": { s: "bur-holz" },
    "burgbelagerung.panzer": { s: "bur-panzer" },
    "burgbelagerung.hase": { s: "bur-hase" },
    "burgbelagerung.mauer": { s: "bur-mauer" },
    "burgbelagerung.glocke": { s: "bur-glocke" },
    "burgbelagerung.kuh": { s: "bur-kuh" },
    "burgbelagerung.blatt": { s: "bur-blatt" },
    "burgbelagerung.horn": { s: "bur-horn" },
    "burgbelagerung.gefahr": { s: "bur-gefahr" },
    "burgbelagerung.feuer": { s: "bur-feuer" },
    // Kugellabyrinth: Das Rollen selbst ist die Musik – Holz dumpf, Glas hell,
    // Metall singend; darunter tickt das Uhrwerk.
    "kugellabyrinth.holz": { s: "a-kgl-holz", schleife: true },
    "kugellabyrinth.glas": { s: "a-kgl-glas", schleife: true },
    "kugellabyrinth.metall": { s: "a-kgl-metall", schleife: true },
    "kugellabyrinth.uhrwerk": { s: "a-kgl-uhrwerk", schleife: true },
    "kugellabyrinth.klack": { s: "kgl-klack" },
    "kugellabyrinth.murmel": { s: "kgl-murmel" },
    "kugellabyrinth.fuge": { s: "holzblock" },
    "kugellabyrinth.glocke": { s: "kgl-glocke" },
    "kugellabyrinth.stern": { s: "harfe" },
    "kugellabyrinth.rand": { s: "kgl-rand" },
    "kugellabyrinth.rettung": { s: "kgl-rettung" },
    "kugellabyrinth.feder": { s: "kgl-feder" },
    "kugellabyrinth.knarren": { s: "knirschen" },
    "kugellabyrinth.krachen": { s: "kgl-krachen" },
    "kugellabyrinth.tick": { s: "klick" },
    "kugellabyrinth.plumps": { s: "kgl-plumps" },
    // Wanderfalke: der Fahrtwind vom Hauch bis zum Brüllen und das Gewitter als
    // Kulisse; Flügel anlegen und öffnen, der Schlag (steigt mit der Serie),
    // sein Ruf, der Steinadler, Beute, die ausweicht, Gischt, Gras, das Seil,
    // der Aufwind, die Böe, Kuhglocken von unten, Donner, Aufprall, Wasser.
    "wanderfalke.wind": { s: "a-wfk-wind", schleife: true },
    "wanderfalke.gewitter": { s: "a-regen", schleife: true },
    "wanderfalke.anlegen": { s: "woosh-kurz" },
    "wanderfalke.oeffnen": { s: "wfk-oeffnen" },
    "wanderfalke.schlag": { s: "wfk-schlag" },
    "wanderfalke.schrei": { s: "wfk-schrei" },
    "wanderfalke.adler": { s: "wfk-adler" },
    "wanderfalke.flattern": { s: "flatter" },
    "wanderfalke.wasser": { s: "wfk-gischt" },
    "wanderfalke.wiese": { s: "wfk-gras" },
    "wanderfalke.seil": { s: "wfk-seil" },
    "wanderfalke.auftrieb": { s: "wfk-auftrieb" },
    "wanderfalke.boee": { s: "boee" },
    "wanderfalke.glocken": { s: "wfk-glocken" },
    "wanderfalke.donner": { s: "donner" },
    "wanderfalke.aufprall": { s: "whomp" },
    "wanderfalke.platsch": { d: "platsch" },
    // Wunderkerzen: Jede Kerze prasselt so kräftig, wie ihre Flamme brennt; gut
    // getroffene Perlen läuten «Nehmt Abschied, Brüder» (18. Jahrhundert),
    // Raketen, Turmuhr, Geläut und Jubel um Mitternacht – alles selbst gebaut.
    "wunderkerzen.see": { s: "a-wun-see", schleife: true },
    "wunderkerzen.flamme": { s: "a-wun-kerze", schleife: true },
    "wunderkerzen.kerze": { s: "a-wun-kerze", schleife: true },
    "wunderkerzen.ton": { s: "wun-ton" },
    "wunderkerzen.daneben": { s: "wun-daneben" },
    "wunderkerzen.ansage": { s: "wun-ansage" },
    "wunderkerzen.tick": { s: "wun-tick" },
    "wunderkerzen.wechsel": { s: "wun-wechsel" },
    "wunderkerzen.rakete": { s: "wun-rakete" },
    "wunderkerzen.knall": { s: "wun-knall" },
    "wunderkerzen.fern": { s: "wun-fern" },
    "wunderkerzen.schwach": { s: "wun-schwach" },
    "wunderkerzen.anzuenden": { s: "wun-anzuenden" },
    "wunderkerzen.glocken": { s: "wun-glocken" },
    "wunderkerzen.jubel": { s: "wun-jubel" },
    "wunderkerzen.ende": { s: "wun-ende" },
    // Döner: Rolle und Grill brutzeln, draussen murmelt der Platz, die Sauce
    // läuft, solange man drückt, und wenn ein Brot raucht, zischt und knackt es.
    "doener.grill": { d: "doener-brutzeln", schleife: true },
    "doener.strasse": { d: "doener-strasse", schleife: true },
    "doener.sauce": { d: "doener-sauce", schleife: true },
    "doener.rauch": { s: "a-dnr-rauch", schleife: true },
    // Handgriffe
    "doener.saebel": { d: "doener-saebel" },
    "doener.salat": { d: "doener-salat1" },
    "doener.salatzwei": { d: "doener-salat2" },
    "doener.tomate": { d: "doener-tomate" },
    "doener.matsch": { d: "doener-matsch" },
    "doener.schaelen": { d: "doener-schaelen" },
    "doener.zwiebel": { d: "doener-zwiebel" },
    "doener.dose": { d: "doener-dose1" },
    "doener.dosezwei": { d: "doener-dose2" },
    "doener.dosedrei": { d: "doener-dose3" },
    "doener.dosendeckel": { d: "doener-dosendeckel" },
    "doener.mais": { d: "doener-mais" },
    "doener.brot": { d: "doener-brot" },
    "doener.fuellen": { d: "doener-fuellen" },
    "doener.papier": { d: "doener-papier" },
    "doener.muell": { d: "doener-muell" },
    "doener.tee": { d: "doener-tee" },
    "doener.kasse": { d: "doener-kasse" },
    "doener.aufsbrett": { s: "dnr-aufsbrett" },
    "doener.deckel": { s: "dnr-deckel" },
    "doener.nein": { s: "dnr-nein" },
    // Vor dem Fenster
    "doener.cartuer": { d: "doener-cartuer" },
    "doener.hund": { d: "doener-hund" },
    "doener.toeffli": { d: "doener-toeffli" },
    "doener.trychler": { d: "doener-trychler" },
    "doener.rollladen": { d: "doener-rollladen" },
    "doener.fans": { d: "doener-fans" },
    // Die Kundschaft: ungeduldig, verärgert, zufrieden – die Kuh kann nur eines
    "doener.ahem": { d: "doener-ahem" },
    "doener.seufz": { d: "doener-seufz" },
    "doener.knurr": { d: "doener-knurr" },
    "doener.empoert": { d: "doener-empoert" },
    "doener.hallo": { d: "doener-hallo" },
    "doener.mmh": { d: "doener-mmh1" },
    "doener.mmhfrau": { d: "doener-mmh2" },
    "doener.kuh": { d: "doener-kuh" },
    // === Goliath: Klangplätze – Anfang ===
    // Goliath: Haken, Hände, Geschosse und Zusammenbruch – eigens erzeugte Aufnahmen (Dezember 2026).
    // Die Trommeln laufen leise mit und rücken näher, je höher der Kletterer ist.
    "goliath.wind": { d: "goliath-wind", schleife: true },
    "goliath.meer": { d: "goliath-meer", schleife: true },
    "goliath.stille": { d: "goliath-stille", schleife: true },
    "goliath.trommel": { d: "goliath-trommel", schleife: true },
    "goliath.start": { d: "goliath-start" },
    "goliath.laden": { d: "goliath-laden" },
    "goliath.wurf": { d: "goliath-wurf" },
    "goliath.stoss": { d: "goliath-stoss" },
    "goliath.perfekt": { d: "goliath-perfekt" },
    "goliath.leer": { d: "goliath-leer" },
    "goliath.prall": { d: "goliath-prall" },
    "goliath.treffertitan": { d: "goliath-treffertitan" },
    "goliath.trefferlevi": { d: "goliath-trefferlevi" },
    "goliath.trefferkristall": { d: "goliath-trefferkristall" },
    "goliath.doppel": { d: "goliath-doppel" },
    "goliath.bruellen": { d: "goliath-bruellen" },
    "goliath.schlag": { d: "goliath-schlag" },
    "goliath.abriss": { d: "goliath-abriss" },
    "goliath.arm": { d: "goliath-arm" },
    "goliath.tentakel": { d: "goliath-tentakel" },
    "goliath.ausgebrannt": { d: "goliath-ausgebrannt" },
    "goliath.fern": { d: "goliath-fern" },
    "goliath.platsch": { d: "goliath-platsch" },
    "goliath.aufstehen": { d: "goliath-aufstehen" },
    "goliath.donner": { d: "goliath-donner" },
    "goliath.riss": { d: "goliath-riss" },
    "goliath.explosion": { d: "goliath-explosion" },
    "goliath.sterben": { d: "goliath-sterben" },
    "goliath.kreischen": { d: "goliath-kreischen" },
    "goliath.einsturz": { d: "goliath-einsturz" },
    "goliath.welle": { d: "goliath-platsch" },
    "goliath.zersplittern": { d: "goliath-zersplittern" },
    "goliath.ende": { d: "goliath-ende" },
    // === Goliath: Klangplätze – Ende ===
    // === Riss: Klangplätze – Anfang ===
    // Der Schnitt, die Haut der Welt, die sechs Schaustücke und die Luft jeder
    // Welt – die der anderen hört man nur, solange ein Riss offen ist.
    "riss.schnitt": { d: "riss-schnitt" },
    "riss.zu": { d: "riss-zu" },
    "riss.hinein": { d: "riss-hinein" },
    "riss.kippen": { d: "riss-kippen" },
    "riss.knapp": { d: "riss-knapp" },
    "riss.aufprall": { d: "riss-aufprall" },
    "riss.sturz": { d: "riss-sturz" },
    "riss.eis": { d: "riss-eis" },
    "riss.dschungel": { d: "riss-dschungel" },
    "riss.meer": { d: "riss-meer" },
    "riss.salz": { d: "riss-salz" },
    "riss.neon": { d: "riss-neon" },
    "riss.morgen": { d: "riss-morgen" },
    "riss.brett": { d: "riss-brett", schleife: true },
    "riss.reisst": { s: "a-reissen", schleife: true },
    "riss.lufteis": { d: "riss-lufteis", schleife: true },
    "riss.luftdschungel": { d: "riss-luftdschungel", schleife: true },
    "riss.luftmeer": { d: "riss-luftmeer", schleife: true },
    "riss.luftsalz": { d: "riss-luftsalz", schleife: true },
    "riss.luftneon": { d: "riss-luftneon", schleife: true },
    "riss.luftmorgen": { d: "riss-luftmorgen", schleife: true },
    // === Riss: Klangplätze – Ende ===
    // === Schwarzes Loch: Klangplätze – Anfang ===
    // Das Loch schluckt, der Raum singt: Aufgehen, Sog und Sturz sind selbst
    // gebaut (sie müssen auf den Finger genau kommen), der Rest sind Aufnahmen.
    "schwarzesloch.all": { d: "schwarzesloch-all", schleife: true },
    "schwarzesloch.sog": { s: "a-swl-sog", schleife: true },
    "schwarzesloch.auf": { s: "swl-auf" },
    "schwarzesloch.los": { d: "schwarzesloch-los" },
    "schwarzesloch.schluck": { d: "schwarzesloch-schluck" },
    "schwarzesloch.riss": { d: "schwarzesloch-riss" },
    "schwarzesloch.bumm": { d: "schwarzesloch-bumm" },
    "schwarzesloch.flamme": { d: "schwarzesloch-flamme" },
    "schwarzesloch.strahl": { d: "schwarzesloch-strahl" },
    "schwarzesloch.drohne": { s: "swl-drohne" },
    "schwarzesloch.welle": { d: "schwarzesloch-welle" },
    "schwarzesloch.ring": { d: "schwarzesloch-ring" },
    "schwarzesloch.sturz": { s: "swl-sturz" },
    "schwarzesloch.verloren": { d: "schwarzesloch-verloren" },
    "schwarzesloch.aufprall": { d: "schwarzesloch-aufprall" },
    "schwarzesloch.verglueht": { d: "schwarzesloch-verglueht" },
    // === Schwarzes Loch: Klangplätze – Ende ===
    // === Drehtür: Klangplätze – Anfang ===
    // Das Orchester spielt in der Halle. filter heisst: setze() öffnet einen
    // Tiefpass von dumpf (die Tür ist zu) bis hell (ein Abteil steht offen).
    // Schritte, Bürsten und Glocke entstehen hier, der Rest sind Aufnahmen.
    "drehtuer.musik": { d: "drehtuer-musik", schleife: true, filter: [420, 9000] },
    "drehtuer.halle": { d: "drehtuer-halle", schleife: true, filter: [700, 9000] },
    "drehtuer.strasse": { d: "drehtuer-strasse", schleife: true },
    "drehtuer.drehen": { d: "drehtuer-drehen", schleife: true },
    "drehtuer.schnee": { s: "dtr-schnee" },
    "drehtuer.marmor": { s: "dtr-marmor" },
    "drehtuer.gast": { s: "dtr-gast" },
    "drehtuer.glocke": { s: "dtr-glocke" },
    "drehtuer.rempler": { s: "dtr-rempler" },
    "drehtuer.koffer": { d: "drehtuer-koffer" },
    "drehtuer.dackel": { d: "drehtuer-dackel" },
    "drehtuer.schleppe": { d: "drehtuer-schleppe" },
    "drehtuer.blitz": { d: "drehtuer-blitz" },
    "drehtuer.mitternacht": { d: "drehtuer-mitternacht" },
    "drehtuer.glas": { d: "drehtuer-glas" },
    "drehtuer.kofferfall": { d: "drehtuer-kofferfall" },
    "drehtuer.ooh": { d: "drehtuer-ooh" },
    "drehtuer.plumps": { d: "drehtuer-plumps" },
    "drehtuer.katze": { d: "drehtuer-katze" },
    // === Drehtür: Klangplätze – Ende ===
    // === Schlafwandler: Klangplätze – Anfang ===
    // Finken auf Ziegeln, seliges Schnarchen und Dinge, die nach sich selbst
    // klingen. Die Spieluhr spielt je Schritt einen Schlag des Wiegenlieds von
    // Brahms: Geht er schneller, geht auch das Lied schneller.
    "schlafwandler.schritt": { s: "slw-schritt" },
    "schlafwandler.schnarchen": { d: "schlafwandler-schnarchen" },
    "schlafwandler.spieluhr": { s: "slw-spieluhr" },
    "schlafwandler.store": { d: "schlafwandler-store" },
    "schlafwandler.knarz": { s: "slw-knarz" },
    "schlafwandler.klapp": { d: "schlafwandler-klapp" },
    "schlafwandler.kran": { d: "schlafwandler-kran" },
    "schlafwandler.bruecke": { d: "schlafwandler-bruecke" },
    "schlafwandler.kater": { d: "schlafwandler-kater" },
    "schlafwandler.schaf": { d: "schlafwandler-schaf" },
    "schlafwandler.weg": { s: "slw-weg" },
    "schlafwandler.zug": { s: "slw-zug" },
    "schlafwandler.glocke": { s: "slw-glocke" },
    "schlafwandler.klopf": { s: "slw-klopf" },
    "schlafwandler.staunen": { d: "schlafwandler-staunen" },
    "schlafwandler.plumps": { d: "schlafwandler-plumps" },
    "schlafwandler.nacht": { s: "a-grillen", schleife: true },
    // === Schlafwandler: Klangplätze – Ende ===
    // === Boxenstopp: Klangplätze – Anfang ===
    // Schrauber und Tank laufen, solange der Finger hält, und werden dabei
    // höher; den Rest hört man, wenn etwas geschieht.
    "boxenstopp.schrauber": { d: "boxenstopp-schrauber", schleife: true, tempo: true },
    "boxenstopp.tank": { d: "boxenstopp-tank", schleife: true, tempo: true },
    "boxenstopp.klack": { d: "boxenstopp-klack" },
    "boxenstopp.gummi": { s: "bxs-gummi" },
    "boxenstopp.wisch": { s: "bxs-wisch" },
    "boxenstopp.los": { d: "boxenstopp-los" },
    "boxenstopp.motor": { d: "boxenstopp-motor" },
    "boxenstopp.traktor": { d: "boxenstopp-traktor" },
    "boxenstopp.glocke": { d: "boxenstopp-glocke" },
    "boxenstopp.funk": { d: "boxenstopp-funk" },
    "boxenstopp.rad": { d: "boxenstopp-rad" },
    "boxenstopp.scheppern": { d: "boxenstopp-scheppern" },
    "boxenstopp.platzt": { s: "bxs-platzt" },
    "boxenstopp.ende": { d: "boxenstopp-ende" },
    "boxenstopp.regen": { s: "a-regen", schleife: true },
    "boxenstopp.raenge": { s: "a-publikum", schleife: true },
    "rakete.musik": { d: "rakete-musik", schleife: true, filter: [380, 12000] },
    "rakete.nacht": { d: "rakete-nacht", schleife: true, filter: [380, 12000] },
    "rakete.antrieb": { d: "rakete-antrieb", schleife: true, tempo: true, filter: [500, 9000] },
    "rakete.roehre": { d: "rakete-roehre", schleife: true },
    "rakete.dschungel": { d: "rakete-dschungel", schleife: true },
    "rakete.grotte": { d: "rakete-grotte", schleife: true },
    "rakete.eis": { s: "a-wind", schleife: true },
    "rakete.stadt": { d: "rakete-stadt", schleife: true },
    "rakete.vulkan": { d: "rakete-vulkan", schleife: true },
    "rakete.orbit": { s: "a-weltraum", schleife: true },
    "rakete.zisch": { d: "rakete-zisch" },
    "rakete.welt": { d: "rakete-welt" },
    "rakete.crash": { d: "rakete-crash" },
    // === Boxenstopp: Klangplätze – Ende ===
    // === Rückstoss: Klangplätze – Anfang ===
    "rueckstoss.schuss": { s: "rks-schuss" },
    "rueckstoss.platz": { s: "rks-platz" },
    "rueckstoss.reihe": { s: "rks-reihe" },
    "rueckstoss.leer": { s: "rks-leer" },
    "rueckstoss.rabe": { s: "rks-rabe" },
    "rueckstoss.federn": { s: "rks-federn" },
    "rueckstoss.fluegel": { s: "flatter" },
    "rueckstoss.funk": { s: "rks-funk" },
    "rueckstoss.blech": { s: "rks-blech" },
    "rueckstoss.rand": { s: "rks-rand" },
    "rueckstoss.boee": { s: "boee" },
    "rueckstoss.laden": { s: "rks-laden" },
    "rueckstoss.blitz": { s: "donner" },
    "rueckstoss.landung": { s: "whomp-weich" },
    "rueckstoss.gegend": { s: "rks-gegend" },
    "rueckstoss.fall": { s: "rks-fall" },
    "rueckstoss.ende": { s: "rks-ende" },
    "rueckstoss.wind": { s: "a-wind", schleife: true },
    "rueckstoss.fest": { s: "a-publikum", schleife: true },
    "rueckstoss.regen": { s: "a-regen", schleife: true },
    "rueckstoss.all": { s: "a-weltraum", schleife: true },
    // === Rückstoss: Klangplätze – Ende ===
    // === Lavaflucht: Klangplätze – Anfang ===
    "lavaflucht.ende": { s: "lvf-ende" },
    "lavaflucht.grollen": { s: "a-grollen", schleife: true },
    "lavaflucht.graben": { s: "a-kies", schleife: true },
    "lavaflucht.ausbruch": { s: "lvf-ausbruch" },
    "lavaflucht.gold": { s: "lvf-gold" },
    "lavaflucht.edelstein": { s: "lvf-edelstein" },
    "lavaflucht.zisch": { s: "lvf-zisch" },
    "lavaflucht.schmilzt": { s: "lvf-schmilzt" },
    "lavaflucht.knall": { s: "lvf-knall" },
    "lavaflucht.wackelt": { s: "lvf-wackelt" },
    "lavaflucht.brocken": { s: "lvf-brocken" },
    "lavaflucht.schicht": { s: "lvf-schicht" },
    // === Lavaflucht: Klangplätze – Ende ===
    // === Loch in der Wand: Klangplätze – Anfang ===
    // Eine Fernsehshow: Stoff, Holz, Trommel, Wasser und ein Publikum. Je Handgriff
    // ein dumpfer Tupf (voller, wenn das Glied stimmt), das Einrasten ist tief.
    "lochwand.glied": { s: "liw-glied" },
    "lochwand.passt": { s: "liw-passt" },
    "lochwand.durch": { s: "liw-durch" },
    "lochwand.klapp": { s: "liw-klapp" },
    "lochwand.trommel": { s: "liw-trommel" },
    "lochwand.rollen": { s: "liw-rollen" },
    "lochwand.vorhang": { s: "liw-vorhang" },
    "lochwand.tusch": { s: "liw-tusch" },
    "lochwand.applaus": { s: "pri-applaus" },
    "lochwand.aufprall": { s: "liw-aufprall" },
    "lochwand.raunen": { d: "drehtuer-ooh" },
    "lochwand.rutsch": { s: "liw-rutsch" },
    "lochwand.platsch": { d: "platsch" },
    "lochwand.prusten": { s: "liw-prusten" },
    "lochwand.raenge": { s: "a-publikum", schleife: true },
    // === Loch in der Wand: Klangplätze – Ende ===
    // === Nicht blinzeln: Klangplätze – Anfang ===
    "nichtblinzeln.schritt": { s: "nbl-schritt" },
    "nichtblinzeln.blech": { s: "nbl-blech" },
    "nichtblinzeln.knochen": { s: "nbl-knochen" },
    "nichtblinzeln.sand": { s: "nbl-sand" },
    "nichtblinzeln.riss": { s: "nbl-riss" },
    "nichtblinzeln.brocken": { s: "nbl-brocken" },
    "nichtblinzeln.glocke": { s: "nbl-glocke" },
    "nichtblinzeln.donner": { s: "nbl-donner" },
    "nichtblinzeln.lampe": { s: "nbl-lampe" },
    "nichtblinzeln.morgen": { s: "nbl-morgen" },
    "nichtblinzeln.ende": { s: "nbl-ende" },
    "nichtblinzeln.herz": { s: "a-herz", schleife: true },
    "nichtblinzeln.nacht": { s: "a-wind", schleife: true },
    // === Nicht blinzeln: Klangplätze – Ende ===
    // === Ringkuh: Klangplätze – Anfang ===
    // Kuhkampf: dumpfe Stösse, Hufe, tiefes Muhen, Glocken je Kuh; ringsum das Publikum.
    "ringkuh.los": { s: "rku-los" },
    "ringkuh.stoss": { s: "rku-stoss" },
    "ringkuh.konter": { s: "rku-konter" },
    "ringkuh.scharr": { s: "rku-scharr" },
    "ringkuh.sturm": { s: "rku-sturm" },
    "ringkuh.muh": { s: "rku-muh" },
    "ringkuh.plumps": { s: "rku-plumps" },
    "ringkuh.platsch": { s: "rku-platsch" },
    "ringkuh.glocke": { s: "rku-glocke" },
    "ringkuh.treichel": { s: "rku-treichel" },
    "ringkuh.riss": { s: "rku-riss" },
    "ringkuh.bruch": { s: "rku-bruch" },
    "ringkuh.pfahl": { s: "rku-pfahl" },
    "ringkuh.schnauf": { s: "rku-schnauf" },
    "ringkuh.hopp": { s: "rku-hopp" },
    "ringkuh.ende": { s: "rku-ende" },
    "ringkuh.oh": { d: "schlafwandler-staunen" },
    "ringkuh.jubel": { d: "turmspringen-publikum" },
    "ringkuh.volk": { d: "publikum", schleife: true },
    "ringkuh.regen": { s: "a-regen", schleife: true },
    "ringkuh.wind": { s: "a-wind", schleife: true },
    "ringkuh.grillen": { s: "a-grillen", schleife: true },
    // === Ringkuh: Klangplätze – Ende ===
    // === Kantönligeist: Klangplätze – Anfang ===
    "kantoenligeist.hinaus": { s: "kge-hinaus" },
    "kantoenligeist.nimm": { s: "kge-nimm" },
    "kantoenligeist.kanton": { s: "kge-kanton" },
    "kantoenligeist.raus": { s: "kge-raus" },
    "kantoenligeist.wut": { s: "kge-wut" },
    "kantoenligeist.ruf": { s: "kge-ruf" },
    "kantoenligeist.fondue": { s: "kge-fondue" },
    "kantoenligeist.foehn": { s: "kge-foehn" },
    "kantoenligeist.stufe": { s: "kge-stufe" },
    "kantoenligeist.wind": { s: "a-wind", schleife: true },
    "kantoenligeist.ende": { s: "kge-ende" },
    "kantoenligeist.land": { s: "kge-land" },
    // === Kantönligeist: Klangplätze – Ende ===
    // === Lasso: Klangplätze – Anfang ===
    // Das Seil (Wurf, Surren, Zuziehen, Reissen), die Tiere, die Hufe der
    // Stampede, das Wetter jeder Gegend und das letzte Licht.
    "lasso.wurf": { s: "las-wurf" },
    "lasso.surren": { s: "a-fahrtwind", schleife: true },
    "lasso.fang": { s: "las-fang" },
    "lasso.knall": { s: "las-knall" },
    "lasso.leer": { s: "las-leer" },
    "lasso.riss": { s: "las-riss" },
    "lasso.muh": { s: "las-muh" },
    "lasso.schaf": { s: "las-schaf" },
    "lasso.wiehern": { s: "las-wiehern" },
    "lasso.huf": { s: "las-huf" },
    "lasso.stier": { s: "las-stier" },
    "lasso.scharren": { s: "las-scharren" },
    "lasso.hund": { s: "las-hund" },
    "lasso.gold": { s: "las-gold" },
    "lasso.grollen": { s: "las-grollen" },
    "lasso.staub": { s: "las-staub" },
    "lasso.blitz": { s: "las-blitz" },
    "lasso.takt": { s: "las-takt" },
    // Der Viehzug: die Pfeife, der Dampf beim Anfahren, die letzten Sekunden der Uhr.
    "lasso.pfeife": { s: "las-pfeife" },
    "lasso.dampf": { s: "las-dampf" },
    "lasso.uhr": { s: "las-uhr" },
    "lasso.dunkel": { s: "las-dunkel" },
    "lasso.ende": { s: "las-ende" },
    "lasso.wind": { s: "a-wind", schleife: true },
    "lasso.nacht": { s: "a-grillen", schleife: true },
    "lasso.regen": { s: "a-regen", schleife: true },
    // === Lasso: Klangplätze – Ende ===
    // === Planetensuppe: Klangplätze – Anfang ===
    "planetensuppe.wurf": { s: "pls-wurf" },
    "planetensuppe.plumps": { s: "pls-plumps" },
    "planetensuppe.schale": { s: "pls-schale" },
    "planetensuppe.nova": { s: "pls-nova" },
    "planetensuppe.eis": { s: "pls-eis" },
    "planetensuppe.loch": { s: "pls-loch" },
    "planetensuppe.schluck": { s: "pls-schluck" },
    "planetensuppe.loeffel": { s: "pls-loeffel" },
    "planetensuppe.klapper": { s: "pls-klapper" },
    "planetensuppe.strudel": { s: "pls-strudel" },
    "planetensuppe.kochen": { s: "pls-kochen" },
    "planetensuppe.ausbruch": { s: "pls-ausbruch" },
    "planetensuppe.ueber": { s: "pls-ueber" },
    "planetensuppe.ende": { s: "pls-ende" },
    "planetensuppe.brodeln": { s: "a-kessel", schleife: true },
    // === Planetensuppe: Klangplätze – Ende ===
    // === Rundlauf: Klangplätze – Anfang ===
    "rundlauf.klack": { s: "rdl-klack" },
    "rundlauf.satt": { s: "rdl-satt" },
    "rundlauf.tock": { s: "rdl-tock" },
    "rundlauf.nass": { s: "rdl-nass" },
    "rundlauf.boden": { s: "rdl-boden" },
    "rundlauf.schwung": { s: "rdl-schwung" },
    "rundlauf.holen": { s: "rdl-holen" },
    "rundlauf.wurf": { s: "rdl-wurf" },
    "rundlauf.netz": { s: "rdl-netz" },
    "rundlauf.kante": { s: "rdl-kante" },
    "rundlauf.hecht": { s: "rdl-hecht" },
    "rundlauf.stirn": { s: "rdl-stirn" },
    "rundlauf.raus": { s: "rdl-raus" },
    "rundlauf.allein": { s: "rdl-allein" },
    "rundlauf.kerze": { s: "rdl-kerze" },
    "rundlauf.ende": { s: "rdl-ende" },
    "rundlauf.hof": { s: "a-publikum", schleife: true },
    "rundlauf.bad": { s: "a-badi", schleife: true },
    "rundlauf.fest": { s: "a-dra-fest", schleife: true },
    "rundlauf.halle": { s: "a-publikum", schleife: true },
    "rundlauf.nacht": { s: "a-grillen", schleife: true },
    "rundlauf.garten": { s: "a-summen", schleife: true },
    // === Rundlauf: Klangplätze – Ende ===
    // === Laserpunkt: Klangplätze – Anfang ===
    "laserpunkt.porzellan": { s: "lsp-porzellan" },
    "laserpunkt.glas": { s: "lsp-glas" },
    "laserpunkt.ton": { s: "lsp-ton" },
    "laserpunkt.holz": { s: "lsp-holz" },
    "laserpunkt.blech": { s: "lsp-blech" },
    "laserpunkt.papier": { s: "lsp-papier" },
    "laserpunkt.gummi": { s: "lsp-gummi" },
    "laserpunkt.farbe": { s: "lsp-farbe" },
    "laserpunkt.leuchter": { s: "lsp-leuchter" },
    "laserpunkt.sprung": { s: "lsp-sprung" },
    "laserpunkt.landung": { s: "lsp-landung" },
    "laserpunkt.krallen": { s: "lsp-krallen" },
    "laserpunkt.miau": { s: "lsp-miau" },
    "laserpunkt.knarren": { s: "lsp-knarren" },
    "laserpunkt.schrank": { s: "lsp-schrank" },
    "laserpunkt.standuhr": { s: "lsp-standuhr" },
    "laserpunkt.wippe": { s: "lsp-wippe" },
    "laserpunkt.tuch": { s: "lsp-tuch" },
    "laserpunkt.kugel": { s: "lsp-kugel" },
    "laserpunkt.poltern": { s: "lsp-poltern" },
    "laserpunkt.klick": { s: "lsp-klick" },
    "laserpunkt.klirr": { s: "lsp-klirr" },
    "laserpunkt.zimmer": { s: "lsp-zimmer" },
    "laserpunkt.leer": { s: "lsp-leer" },
    "laserpunkt.nacht": { s: "a-grillen", schleife: true },
    // === Laserpunkt: Klangplätze – Ende ===
    // === Kreisel: Klangplätze – Anfang ===
    "kreisel.los": { s: "ksl-los" },
    "kreisel.toeffli": { s: "ksl-toeffli" },
    "kreisel.traktor": { s: "ksl-traktor" },
    "kreisel.laster": { s: "ksl-laster" },
    "kreisel.klingel": { s: "ksl-klingel" },
    "kreisel.glocken": { s: "ksl-glocken" },
    "kreisel.punkt": { s: "ksl-punkt" },
    "kreisel.voll": { s: "ksl-voll" },
    "kreisel.jubel": { s: "ksl-jubel" },
    "kreisel.bremse": { s: "ksl-bremse" },
    "kreisel.hupe": { s: "ksl-hupe" },
    "kreisel.sirene": { s: "ksl-sirene" },
    "kreisel.posthorn": { s: "ksl-posthorn" },
    "kreisel.hochzeit": { s: "ksl-hochzeit" },
    "kreisel.bau": { s: "ksl-bau" },
    "kreisel.stock": { s: "ksl-stock" },
    "kreisel.crash": { s: "ksl-crash" },
    "kreisel.blech": { s: "ksl-blech" },
    "kreisel.schimpfen": { s: "ksl-schimpfen" },
    "kreisel.gerettet": { s: "ksl-gerettet" },
    "kreisel.dorf": { d: "voegel", schleife: true },
    "kreisel.regen": { s: "a-regen", schleife: true },
    "kreisel.nacht": { s: "a-grillen", schleife: true },
    // === Kreisel: Klangplätze – Ende ===
    // === Schneeballschlacht: Klangplätze – Anfang ===
    "schneeballschlacht.wurf": { s: "sbs-wurf" },
    "schneeballschlacht.treffer": { s: "sbs-treffer" },
    "schneeballschlacht.serie": { s: "sbs-serie" },
    "schneeballschlacht.luft": { s: "sbs-luft" },
    "schneeballschlacht.daneben": { s: "sbs-daneben" },
    "schneeballschlacht.deckel": { s: "sbs-deckel" },
    "schneeballschlacht.leer": { s: "sbs-leer" },
    "schneeballschlacht.ducken": { s: "sbs-ducken" },
    "schneeballschlacht.form": { s: "sbs-form" },
    "schneeballschlacht.wand": { s: "sbs-wand" },
    "schneeballschlacht.stemmt": { s: "sbs-stemmt" },
    "schneeballschlacht.riese": { s: "sbs-riese" },
    "schneeballschlacht.krach": { s: "sbs-krach" },
    "schneeballschlacht.kommt": { s: "sbs-kommt" },
    "schneeballschlacht.muetze": { s: "sbs-muetze" },
    "schneeballschlacht.zurueck": { s: "sbs-zurueck" },
    "schneeballschlacht.schlitten": { s: "sbs-schlitten" },
    "schneeballschlacht.nachschub": { s: "sbs-nachschub" },
    "schneeballschlacht.ski": { s: "sbs-ski" },
    "schneeballschlacht.schritt": { s: "sbs-schritt" },
    "schneeballschlacht.schaben": { s: "sbs-schaben" },
    "schneeballschlacht.geraeumt": { s: "sbs-geraeumt" },
    "schneeballschlacht.seife": { s: "sbs-seife" },
    "schneeballschlacht.ende": { s: "sbs-ende" },
    "schneeballschlacht.jubel": { s: "sbs-jubel" },
    "schneeballschlacht.wind": { s: "a-wind", schleife: true },
    // === Schneeballschlacht: Klangplätze – Ende ===
    // === Gruppenfoto: Klangplätze – Anfang ===
    "gruppenfoto.he": { s: "gfo-he" },
    "gruppenfoto.wuff": { s: "gfo-wuff" },
    "gruppenfoto.klick": { s: "gfo-klick" },
    "gruppenfoto.punkte": { s: "gfo-punkte" },
    "gruppenfoto.lachen": { s: "gfo-lachen" },
    "gruppenfoto.ort": { s: "gfo-ort" },
    "gruppenfoto.weg": { s: "gfo-weg" },
    "gruppenfoto.hmpf": { s: "gfo-hmpf" },
    "gruppenfoto.baby": { s: "gfo-baby" },
    "gruppenfoto.tuba": { s: "gfo-tuba" },
    "gruppenfoto.vogel": { s: "gfo-vogel" },
    "gruppenfoto.flattern": { s: "flatter" },
    "gruppenfoto.schaf": { s: "gfo-schaf" },
    "gruppenfoto.kellner": { s: "gfo-kellner" },
    "gruppenfoto.glas": { s: "gfo-glas" },
    "gruppenfoto.rakete": { s: "gfo-rakete" },
    "gruppenfoto.knall": { s: "gfo-knall" },
    "gruppenfoto.haa": { s: "gfo-haa" },
    "gruppenfoto.hatschi": { s: "gfo-hatschi" },
    "gruppenfoto.grollen": { s: "gfo-grollen" },
    "gruppenfoto.schirme": { s: "gfo-schirme" },
    "gruppenfoto.ende": { s: "gfo-ende" },
    "gruppenfoto.leute": { s: "a-publikum", schleife: true },
    "gruppenfoto.regen": { s: "a-regen", schleife: true },
    // === Gruppenfoto: Klangplätze – Ende ===
    // === Hochwasser: Klangplätze – Anfang ===
    // Was Punkte bringt (Mühle, Säge, Kraftwerk, je Umdrehung), was Dämme
    // kostet, die Glocke am Haus – und der Bach, der hörbar anschwillt.
    "hochwasser.muehle": { s: "hws-muehle" },
    "hochwasser.saege": { s: "hws-saege" },
    "hochwasser.kraftwerk": { s: "hws-kraftwerk" },
    "hochwasser.gegend": { s: "hws-gegend" },
    "hochwasser.stamm": { s: "hws-stamm" },
    "hochwasser.ramme": { s: "hws-ramme" },
    "hochwasser.quelle": { s: "hws-quelle" },
    "hochwasser.leer": { s: "hws-leer" },
    "hochwasser.damm": { s: "hws-damm" },
    "hochwasser.uhr": { s: "hws-uhr" },
    "hochwasser.flut": { s: "hws-flut" },
    "hochwasser.alarm": { s: "hws-alarm" },
    "hochwasser.donner": { s: "hws-donner" },
    "hochwasser.ende": { s: "hws-ende" },
    "hochwasser.bach": { s: "a-hws-bach", schleife: true },
    "hochwasser.regen": { s: "a-regen", schleife: true },
    "hochwasser.erde": { s: "a-kies", schleife: true },
    "hochwasser.grollen": { s: "a-grollen", schleife: true },
    // === Hochwasser: Klangplätze – Ende ===
    // === Kofferraum: Klangplätze – Anfang ===
    "kofferraum.nimm": { s: "kfr-nimm" },
    "kofferraum.legen": { s: "kfr-legen" },
    "kofferraum.dreh": { s: "kfr-dreh" },
    "kofferraum.zurueck": { s: "kfr-zurueck" },
    "kofferraum.deckel": { s: "kfr-deckel" },
    "kofferraum.randvoll": { s: "kfr-randvoll" },
    "kofferraum.nein": { s: "kfr-nein" },
    "kofferraum.motor": { s: "kfr-motor" },
    "kofferraum.hinten": { s: "kfr-hinten" },
    "kofferraum.hupe": { s: "kfr-hupe" },
    "kofferraum.bahn": { s: "kfr-bahn" },
    "kofferraum.hund": { s: "kfr-hund" },
    "kofferraum.ferien": { s: "kfr-ferien" },
    "kofferraum.gleis": { s: "kfr-gleis" },
    "kofferraum.bremse": { s: "kfr-bremse" },
    "kofferraum.ende": { s: "kfr-ende" },
    "kofferraum.platz": { s: "a-wind", schleife: true },
    "kofferraum.nacht": { s: "a-grillen", schleife: true },
    // === Kofferraum: Klangplätze – Ende ===
    // === Stosszeit: Klangplätze – Anfang ===
    // Ein Hochhaus von innen: der Gong im Lift, Türen, Schritte und viele Leute.
    "stosszeit.auf": { s: "stz-auf" },
    "stosszeit.zu": { s: "stz-zu" },
    "stosszeit.rein": { s: "stz-rein" },
    "stosszeit.raus": { s: "stz-raus" },
    "stosszeit.bonus": { s: "stz-bonus" },
    "stosszeit.klopfen": { s: "stz-klopfen" },
    "stosszeit.kran": { s: "stz-kran" },
    "stosszeit.stock": { s: "stz-stock" },
    "stosszeit.velo": { s: "stz-velo" },
    "stosszeit.chefin": { s: "stz-chefin" },
    "stosszeit.kinder": { s: "stz-kinder" },
    "stosszeit.putz": { s: "stz-putz" },
    "stosszeit.pizza": { s: "stz-pizza" },
    "stosszeit.klavier": { s: "stz-klavier" },
    "stosszeit.rempler": { s: "stz-rempler" },
    "stosszeit.tuer": { s: "stz-tuer" },
    "stosszeit.stampfen": { s: "stz-stampfen" },
    "stosszeit.poltern": { s: "stz-poltern" },
    "stosszeit.ende": { s: "stz-ende" },
    "stosszeit.seil": { s: "a-summen", schleife: true },
    "stosszeit.leute": { s: "a-publikum", schleife: true },
    "stosszeit.nacht": { s: "a-grillen", schleife: true },
    // === Stosszeit: Klangplätze – Ende ===
  };

  // Welche Seite welche Plätze braucht: die Dateien eines Spiels werden
  // vorgeladen, sobald seine Seite Ruhe hat (body data-spiel).
  const BEREICH = {
    towerStack: "turmbau", bridgeBuilder: "bruecke", dartWheel: "drehscheibe", vineSwing: "liane",
    tunnelFlight: "tunnelflug", driftRace: "drift", planetHop: "planeten", moonLander: "mondlandung",
    gravityRun: "schwerkraft", hillGlide: "huegel", balloonRide: "ballon", skiSlalom: "slalom",
    frogHop: "frosch", craneHarbor: "kranhafen", ropeWalk: "seiltaenzer", wireLoop: "draht",
    twinLanes: "spuren", keepyUppy: "ball", leafFlow: "blaetter", tileMemory: "kacheln",
    fishPond: "fischteich", numberLine: "zahlengleis", boilerRoom: "heizer", juggler: "jongleur",
    highDive: "turmspringen", skyDive: "fallschirm", lumberCut: "holzfaeller", batEcho: "fledermaus",
    timeNinja: "ninja", freeDive: "freitaucher", flockFlight: "schwarm", waveRide: "welle", stoneSkip: "steinhuepfer",
    iceRun: "eiskanal", cliffFlight: "felsflug", hammerThrow: "hammerwurf", duckCrossing: "entenfamilie",
    mineCart: "grubenlore", twinRotor: "rotoren", eyeMeasure: "augenmass",
    fireRope: "feuerseil", flagCommand: "flaggen", timeSense: "zeitgefuehl", speedClimb: "kletterwand",
    freeHand: "freihand", mindsEye: "kopfkino", iceStock: "eisstock", ridgeRun: "gratwanderung",
    chimneySweep: "kaminfeger", roofRun: "dachlaeufer", stampMill: "stampfwerk",
    beeFlight: "bienenflug", marsRover: "marsrover", mirrorLake: "spiegelsee",
    soapBubble: "seifenblase", pondSkater: "wasserlaeufer", poleSwitch: "polwechsel",
    liftBoy: "liftboy", bellTower: "glockenturm", pufferFish: "kugelfisch", snowBall: "schneeball",
    hedgeRun: "heckenlaeufer", flipperTower: "flipperturm", signalBox: "briobahn", spinWorld: "drehwelt", ropeBridge: "haengebruecke", clockRewind: "zeitdreher", thinIce: "duenneseis", sheepDog: "huetehund", chalkTrack: "kreidebahn", fireworks: "feuerwerker",
    lightningRod: "blitzfaenger",
    avalancheBeacon: "lawinenpieps",
    dominoRun: "dominobahn",
    summerSnowman: "schneemann",
    stormEye: "sturmauge",
    dulcimer: "hackbrett",
    ropeTeam: "seilschaft",
    fleaCircus: "flohzirkus",
    mopedFlip: "toeffli",
    lighthouse: "leuchtturm",
    doppelganger: "doppelgaenger",
    mirrorCabinet: "spiegelkabinett",
    iceAxe: "pickel",
    glowWorm: "gluehwurm",
    safeCrack: "tresor",
    airTraffic: "fluglotse",
    iceDrill: "eisbohrer",
    fuseSpark: "zuendschnur",
    icePalace: "eispalast",
    shadowPlay: "schattentheater",
    lampLighter: "laternenanzuender",
    pianoHoist: "klavierzuegler",
    bellRinger: "trychler",
    appleShot: "apfelschuss",
    musketeer: "musketier",
    mothFlame: "motte",
    kaleidoscope: "kaleidoskop",
    channelZap: "zapping",
    knightRun: "roesselsprung",
    seasonRun: "jahreszeiten",
    foxHunt: "fuchs",
    kiteFight: "drachenkampf",
    potteryWheel: "toepferscheibe",
    boxingBooth: "boxbude",
    champagneTray: "champagner",
    wreckingBall: "abbruchbirne",
    flagThrow: "fahnenschwinger",
    swissWrestling: "hosenlupf",
    primaDonna: "primadonna",
    whipCrack: "geisselchloepfer",
    castleSiege: "burgbelagerung",
    marbleMaze: "kugellabyrinth",
    falconDive: "wanderfalke",
    sparklers: "wunderkerzen",
    kebabStand: "doener",
    goliath: "goliath",
    worldRift: "riss",
    blackHole: "schwarzesloch",
    revolvingDoor: "drehtuer",
    sleepWalker: "schlafwandler",
    pitStop: "boxenstopp",
    rocketFlight: "rakete",
    recoil: "rueckstoss",
    lavaEscape: "lavaflucht",
    wallPose: "lochwand",
    dontBlink: "nichtblinzeln",
    cowFight: "ringkuh",
    cantonClaim: "kantoenligeist",
    lassoLoop: "lasso",
    planetSoup: "planetensuppe",
    tableRun: "rundlauf",
    laserCat: "laserpunkt",
    roundabout: "kreisel",
    snowFight: "schneeballschlacht",
    groupPhoto: "gruppenfoto",
    floodDam: "hochwasser",
    carTrunk: "kofferraum",
    liftRush: "stosszeit",
  };

  // ---------------------------------------------------------------------------
  // Die Tonausgabe
  // ---------------------------------------------------------------------------
  // Dieselbe wie die von kids.js, wo es sie gibt: ein AudioContext für die
  // ganze Seite, und der Ton-Schalter schaltet beide. Auf der Startseite
  // (ohne kids.js) eine eigene, mit demselben Schalter im Speicher.
  let eigenerKontext = null;
  let ctx = null;
  let haupt = null;
  let effekte = null;
  let kulissen = null;
  let rauschPuffer = null;

  function tonErlaubt() {
    const k = kids();
    if (k?.audioEnabled) return k.audioEnabled();
    let wert = null;
    try { wert = localStorage.getItem(AUDIO_KEY); } catch { /* privat */ }
    return wert !== "0" && wert !== "false" && wert !== "off";
  }

  // Die Lautstärke (0 … 1) aus dem Regler oben rechts (kids.js). Auf einer
  // Seite ohne kids.js steht sie trotzdem im Speicher: Verstellt wird sie in
  // den Spielen, und sie gilt überall.
  function lautstaerke() {
    const k = kids();
    if (k?.lautstaerke) return k.lautstaerke();
    let roh = null;
    try { roh = localStorage.getItem(LAUT_KEY); } catch { /* privat */ }
    if (roh === null || roh === "") return 1;
    const wert = Number(roh);
    return Number.isFinite(wert) ? Math.max(0, Math.min(1, wert)) : 1;
  }

  // Wohin es am Schluss geht: durch den Regler von kids.js, wo der Kontext
  // derselbe ist – sonst durch einen eigenen, im Quadrat wie dort.
  let eigenerRegler = null;
  function ausgangFuer(c) {
    const dort = kids()?.ausgang?.();
    if (dort && dort.context === c) return dort;
    eigenerRegler = c.createGain();
    eigenerRegler.gain.value = lautstaerke() ** 2;
    eigenerRegler.connect(c.destination);
    return eigenerRegler;
  }
  // Im Multiplayer steckt das Spiel in einem Rahmen: Wird dort verstellt,
  // zieht die Seite drumherum nach.
  window.addEventListener("storage", (ereignis) => {
    if (ereignis.key !== LAUT_KEY || !eigenerRegler) return;
    try { eigenerRegler.gain.setTargetAtTime(lautstaerke() ** 2, eigenerRegler.context.currentTime, 0.03); } catch { /* egal */ }
  });

  function kontext() {
    if (!tonErlaubt()) return null;
    let c = kids()?.audioKontext?.() || null;
    if (!c) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { eigenerKontext = eigenerKontext || new AC(); } catch { return null; }
      c = eigenerKontext;
      if (c.state === "suspended") c.resume().catch(() => {});
    }
    if (c !== ctx) {
      ctx = c;
      // Hauptregler → Begrenzer → Lautsprecher. Der Begrenzer fängt ab, wenn
      // viel auf einmal klingt (vier Stämme in einem Wisch).
      haupt = ctx.createGain();
      haupt.gain.value = HAUPT;
      const begrenzer = ctx.createDynamicsCompressor();
      begrenzer.threshold.value = -10;
      begrenzer.knee.value = 6;
      begrenzer.ratio.value = 8;
      begrenzer.attack.value = 0.003;
      begrenzer.release.value = 0.2;
      haupt.connect(begrenzer).connect(ausgangFuer(ctx));
      effekte = ctx.createGain();
      effekte.connect(haupt);
      kulissen = ctx.createGain();
      kulissen.gain.value = KULISSE;
      kulissen.connect(haupt);
      rauschPuffer = null;
    }
    return ctx;
  }

  // Im Hintergrund schweigt die Seite: Kulissen laufen nicht weiter, wenn
  // jemand die App wechselt.
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend?.().catch(() => {});
    else if (tonErlaubt()) ctx.resume?.().catch(() => {});
  });
  // Der eigene Kontext (Startseite) wird beim ersten Tipp geweckt.
  ["pointerdown", "touchstart", "keydown"].forEach((typ) => {
    document.addEventListener(typ, () => { if (eigenerKontext?.state === "suspended" && tonErlaubt()) eigenerKontext.resume().catch(() => {}); },
      { capture: true, passive: true });
  });

  // ---------------------------------------------------------------------------
  // Bausteine der erzeugten Klänge
  // ---------------------------------------------------------------------------
  let bus = null; // wohin ein Klang gerade spielt (siehe spieleSynth)
  const note = (n) => 440 * Math.pow(2, (n - 69) / 12);

  function rauschen() {
    if (!rauschPuffer) {
      const n = ctx.sampleRate * 3;
      rauschPuffer = ctx.createBuffer(1, n, ctx.sampleRate);
      const d = rauschPuffer.getChannelData(0);
      for (let i = 0; i < n; i += 1) d[i] = Math.random() * 2 - 1;
    }
    return rauschPuffer;
  }

  function huelle(g, t, a, h, r, spitze) {
    // Schon vor dem Einsatz leise: Sonst rutscht der erste Abtastwert in voller
    // Lautstärke durch – ein feines Knacken.
    g.gain.value = 0.0001;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(spitze, t + a);
    if (h > 0) g.gain.setValueAtTime(spitze, t + a + h);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + h + r);
  }

  function filter(typ, f, q = 1) {
    const fl = ctx.createBiquadFilter();
    fl.type = typ;
    fl.frequency.value = f;
    fl.Q.value = q;
    return fl;
  }

  // Ein Ton: Oszillator mit Hülle, wahlweise gleitend, gefiltert, mit Vibrato.
  function ton(f, t, { typ = "sine", a = 0.004, h = 0, r = 0.2, laut = 0.25, f2 = null, gleit = 0.1, tief = null, vib = 0, ziel = bus } = {}) {
    const o = ctx.createOscillator();
    o.type = typ;
    o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + gleit);
    if (vib) {
      const l = ctx.createOscillator();
      const lg = ctx.createGain();
      l.frequency.value = vib;
      lg.gain.value = f * 0.02;
      l.connect(lg).connect(o.frequency);
      l.start(t);
      l.stop(t + a + h + r + 0.05);
    }
    const g = ctx.createGain();
    huelle(g, t, a, h, r, laut);
    let k = o;
    if (tief) { const fl = filter("lowpass", tief, 0.7); o.connect(fl); k = fl; }
    k.connect(g).connect(ziel);
    o.start(t);
    o.stop(t + a + h + r + 0.05);
  }

  // Rauschen durch einen Filter, dessen Frequenz gleiten kann.
  function rausch(t, { dauer = 0.3, typ = "bandpass", f = 1000, f2 = null, q = 1, a = 0.01, r = 0.2, laut = 0.25, ziel = bus } = {}) {
    const s = ctx.createBufferSource();
    s.buffer = rauschen();
    s.loop = true;
    const fl = filter(typ, f, q);
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dauer);
    const g = ctx.createGain();
    huelle(g, t, a, Math.max(0, dauer - a - r), r, laut);
    s.connect(fl).connect(g).connect(ziel);
    s.start(t, Math.random() * 2);
    s.stop(t + dauer + 0.1);
  }

  // Echo: ein Verzögerungsglied mit Rückkopplung (der Ruf der Fledermaus).
  function echo(zeit = 0.18, rueck = 0.45) {
    const d = ctx.createDelay(1);
    d.delayTime.value = zeit;
    const fb = ctx.createGain();
    fb.gain.value = rueck;
    const lp = filter("lowpass", 3000, 0.5);
    const ein = ctx.createGain();
    ein.connect(bus);
    ein.connect(d);
    d.connect(lp).connect(fb).connect(d);
    lp.connect(bus);
    return ein;
  }

  const holzblock = (t) => {
    ton(220, t, { f2: 110, gleit: 0.1, r: 0.14, laut: 0.4 });
    rausch(t, { dauer: 0.05, f: 800, q: 3, r: 0.04, laut: 0.25 });
  };
  const whompWeich = (t) => {
    ton(110, t, { f2: 60, gleit: 0.15, r: 0.2, laut: 0.4 });
    rausch(t, { dauer: 0.1, typ: "lowpass", f: 300, r: 0.08, laut: 0.15 });
  };
  // Die Einmal-Klänge. t ist der Zeitpunkt im AudioContext, o die Wahl aus
  // ton() (stufe).
  const SYNTH = {
    pop: (t) => { ton(280, t, { f2: 900, gleit: 0.05, r: 0.09, laut: 0.35 }); rausch(t, { dauer: 0.015, f: 3000, r: 0.01, laut: 0.05 }); },
    harfe: (t) => [72, 76, 79, 84].forEach((n, i) => ton(note(n + 12), t + i * 0.06, { typ: "triangle", r: 0.45, laut: 0.14 })),
    "harfe-lang": (t) => [72, 76, 79, 84, 88, 91, 96].forEach((n, i) => ton(note(n), t + i * 0.055, { typ: "triangle", r: 0.6, laut: 0.13 })),
    "ab-sanft": (t) => { ton(note(67), t, { typ: "triangle", r: 0.22, laut: 0.2 }); ton(note(60), t + 0.18, { typ: "triangle", r: 0.45, laut: 0.2 }); },
    "fanfare-klein": (t) => {
      [72, 76, 79].forEach((n, i) => ton(note(n), t + i * 0.1, { typ: "triangle", r: 0.15, laut: 0.16 }));
      [84, 88, 91].forEach((n) => ton(note(n), t + 0.32, { typ: "triangle", h: 0.15, r: 0.5, laut: 0.1 }));
    },
    fanfare: (t) => {
      const b = (n, s, d, l = 0.09) => ton(note(n), t + s, { typ: "sawtooth", a: 0.02, h: d, r: 0.12, laut: l, tief: 2200 });
      b(67, 0, 0.08); b(72, 0.12, 0.08); b(76, 0.24, 0.08); b(79, 0.36, 0.22);
      [72, 76, 79, 84].forEach((n) => b(n, 0.66, 0.45, 0.06));
    },
    ueberholt: (t) => {
      rausch(t, { dauer: 0.3, f: 400, f2: 3500, q: 1.2, a: 0.2, r: 0.08, laut: 0.12 });
      ton(note(91), t + 0.25, { typ: "triangle", r: 0.18, laut: 0.14 });
      ton(note(96), t + 0.33, { typ: "triangle", r: 0.4, laut: 0.14 });
    },
    // Im Spiel ein Ton je Sekunde: 3, 2, 1 tief, 0 («Los!») hoch.
    countdown: (t, o) => {
      if (Number(o?.stufe) > 0) ton(note(81), t, { r: 0.15, laut: 0.2 });
      else ton(note(93), t, { h: 0.2, r: 0.4, laut: 0.2 });
    },
    klick: (t) => { rausch(t, { dauer: 0.012, typ: "highpass", f: 3000, r: 0.008, laut: 0.12 }); ton(2000, t, { r: 0.02, laut: 0.05 }); },
    "woosh-kurz": (t) => rausch(t, { dauer: 0.2, f: 600, f2: 2600, q: 1.4, a: 0.08, r: 0.1, laut: 0.22 }),
    holzblock,
    ab: (t) => ton(420, t, { typ: "sawtooth", f2: 100, gleit: 0.55, a: 0.01, h: 0.3, r: 0.3, laut: 0.12, tief: 1200 }),
    "whomp-weich": whompWeich,
    whomp: (t) => { ton(150, t, { f2: 42, gleit: 0.25, r: 0.3, laut: 0.55 }); rausch(t, { dauer: 0.12, typ: "lowpass", f: 500, r: 0.1, laut: 0.25 }); },
    tanken: (t) => ton(300, t, { typ: "triangle", f2: 950, gleit: 0.8, a: 0.05, h: 0.7, r: 0.15, laut: 0.12, vib: 12 }),
    klack: (t) => {
      ton(1800, t, { r: 0.03, laut: 0.12 });
      ton(900, t, { r: 0.05, laut: 0.12 });
      rausch(t, { dauer: 0.02, typ: "highpass", f: 2000, r: 0.015, laut: 0.12 });
    },
    "schnee-sturz": (t) => { rausch(t, { dauer: 0.55, typ: "lowpass", f: 1400, f2: 300, a: 0.01, r: 0.45, laut: 0.35 }); whompWeich(t); },
    boee: (t) => rausch(t, { dauer: 1.7, f: 450, f2: 900, q: 0.8, a: 0.7, r: 0.9, laut: 0.25 }),
    fall: (t) => ton(1400, t, { f2: 260, gleit: 0.9, a: 0.02, h: 0.7, r: 0.2, laut: 0.09, vib: 7 }),
    kick: (t) => { ton(170, t, { f2: 55, gleit: 0.1, r: 0.13, laut: 0.55 }); rausch(t, { dauer: 0.025, f: 2200, q: 2, r: 0.02, laut: 0.2 }); },
    flatter: (t) => { for (let i = 0; i < 9; i += 1) rausch(t + i * 0.045, { dauer: 0.035, f: 1200, q: 1.5, r: 0.03, laut: 0.22 * (1 - i / 10) }); },
    marimba: (t) => { ton(note(84), t, { r: 0.45, laut: 0.22 }); ton(note(84) * 4, t, { r: 0.06, laut: 0.066 }); },
    blubb: (t) => { ton(300, t, { f2: 950, gleit: 0.05, r: 0.06, laut: 0.25 }); ton(420, t + 0.07, { f2: 1200, gleit: 0.04, r: 0.05, laut: 0.18 }); },
    kohle: (t) => {
      rausch(t, { dauer: 0.12, f: 600, q: 1, r: 0.1, laut: 0.25 });
      for (let i = 0; i < 6; i += 1) rausch(t + 0.03 + Math.random() * 0.2, { dauer: 0.02, f: 2500 + Math.random() * 2000, q: 4, r: 0.015, laut: 0.12 });
    },
    zisch: (t) => rausch(t, { dauer: 0.7, typ: "highpass", f: 3200, a: 0.03, r: 0.5, laut: 0.18 }),
    // Der Pfeil geht ab: Die Luft schwillt in 70 ms hell an und verklingt
    // tiefer, wie er davonfliegt. o.hoehe: wie schnell er ist.
    swisch: (t, o = {}) => {
      const h = o.hoehe || 1;
      rausch(t, { dauer: 0.12 / h, f: 1500 * h, f2: 5200 * h, q: 2.2, a: 0.07 / h, r: 0.05, laut: 0.34 });
      rausch(t + 0.07 / h, { dauer: 0.32 / h, f: 5200 * h, f2: 1400 * h, q: 1.5, a: 0.025, r: 0.28 / h, laut: 0.3 });
      rausch(t + 0.05 / h, { dauer: 0.2, typ: "highpass", f: 6500, a: 0.03, r: 0.15, laut: 0.05 });
    },
    absprung: (t) => { SYNTH["woosh-kurz"](t); ton(300, t, { typ: "triangle", f2: 650, gleit: 0.15, r: 0.1, laut: 0.12 }); },
    "schnee-landung": (t) => { rausch(t, { dauer: 0.4, typ: "lowpass", f: 2600, f2: 600, r: 0.3, laut: 0.3 }); whompWeich(t); },
    trommelwirbel: (t) => {
      for (let i = 0; i < 40; i += 1) rausch(t + i * 0.04, { dauer: 0.03, f: 2200, q: 0.8, r: 0.025, laut: 0.04 + 0.12 * (i / 40) });
      rausch(t + 1.62, { dauer: 1.0, typ: "highpass", f: 5000, a: 0.005, r: 0.9, laut: 0.12 });
      ton(80, t + 1.62, { f2: 50, gleit: 0.2, r: 0.3, laut: 0.4 });
    },
    schirm: (t) => {
      rausch(t, { dauer: 0.18, typ: "lowpass", f: 600, f2: 1600, a: 0.12, r: 0.05, laut: 0.25 });
      [0.2, 0.28, 0.35].forEach((s, i) => rausch(t + s, { dauer: 0.06, f: 700, q: 1, r: 0.05, laut: 0.3 - i * 0.08 }));
      ton(90, t + 0.2, { f2: 55, gleit: 0.15, r: 0.2, laut: 0.35 });
    },
    sonar: (t) => ton(2200, t, { r: 0.22, laut: 0.12, ziel: echo(0.16, 0.45) }),
    // Der Schrei eines Falken: zwei hohe, rauhe Rufe, die abfallen.
    schrei: (t) => [0, 0.19].forEach((d, i) => ton(2900 - i * 250, t + d, { typ: "sawtooth", f2: 2000 - i * 200, gleit: 0.24, a: 0.008, h: 0.1, r: 0.12, laut: 0.06, vib: 24, tief: 4200 })),
    pling: (t) => { ton(note(91), t, { r: 0.4, laut: 0.16 }); ton(note(98), t, { r: 0.18, laut: 0.05 }); },
    // Turmspringen: sauber eingetaucht – kein Platsch, nur ein tiefes Plopp.
    rip: (t) => { ton(190, t, { f2: 70, gleit: 0.18, r: 0.22, laut: 0.38 }); rausch(t, { dauer: 0.12, typ: "lowpass", f: 900, f2: 300, r: 0.1, laut: 0.12 }); },
    // Freitaucher: ein Flossenschlag unter Wasser, eine Perle, der erste
    // Atemzug oben, eine Qualle.
    flosse: (t) => rausch(t, { dauer: 0.32, typ: "lowpass", f: 420, f2: 160, q: 0.9, a: 0.05, r: 0.2, laut: 0.4 }),
    perle: (t) => [88, 95, 100].forEach((n, i) => ton(note(n), t + i * 0.045, { r: 0.35, laut: 0.12 })),
    atem: (t) => rausch(t, { dauer: 0.55, f: 1300, f2: 700, q: 0.7, a: 0.12, r: 0.3, laut: 0.35 }),
    stich: (t) => { ton(900, t, { typ: "square", f2: 300, gleit: 0.12, r: 0.12, laut: 0.08, tief: 2500 }); rausch(t, { dauer: 0.1, typ: "highpass", f: 2500, r: 0.08, laut: 0.12 }); },
    // Schwarm: Ein Trupp Stare stösst dazu – ein paar kurze, helle Rufe.
    zwitschern: (t) => [[3100, 4300, 0], [3700, 2900, 0.07], [3300, 4700, 0.13], [4100, 3400, 0.21]]
      .forEach(([f, f2, wann]) => ton(f, t + wann, { f2, gleit: 0.05, a: 0.006, r: 0.07, laut: 0.1 })),
    // Die Welle: Das Dach schliesst sich über dem Surfer – ein hohles
    // Rauschen, das dunkler wird. Und der Brecher, der ihn verschluckt.
    roehre: (t) => {
      rausch(t, { dauer: 0.7, f: 1100, f2: 320, q: 1.8, a: 0.12, r: 0.45, laut: 0.3 });
      ton(140, t + 0.05, { f2: 85, gleit: 0.4, a: 0.08, h: 0.15, r: 0.35, laut: 0.12 });
    },
    brecher: (t) => {
      rausch(t, { dauer: 1.3, typ: "lowpass", f: 2400, f2: 260, a: 0.03, r: 1.1, laut: 0.4 });
      rausch(t + 0.04, { dauer: 0.5, f: 700, f2: 300, q: 0.8, a: 0.02, r: 0.4, laut: 0.25 });
      ton(95, t, { f2: 42, gleit: 0.35, r: 0.5, laut: 0.5 });
    },
    // Steinhüpfer: Der Stein setzt auf und hüpft weiter – ein kurzes, helles
    // Plitsch. hoehe (0.8 … 1.5) verschiebt den Ton: Mit wenig Schwung klingt
    // es höher und schneller.
    plitsch: (t, o) => {
      const k = Math.max(0.5, Math.min(2, Number(o?.hoehe) || 1));
      ton(520 * k, t, { f2: 1250 * k, gleit: 0.035, r: 0.07, laut: 0.22 });
      ton(1900 * k, t + 0.012, { f2: 2700 * k, gleit: 0.03, r: 0.04, laut: 0.07 });
    },
    // Die Lore zerschellt: ein dumpfer Schlag, Geröll und klirrendes Eisen.
    krach: (t) => {
      ton(140, t, { f2: 38, gleit: 0.3, r: 0.4, laut: 0.6 });
      rausch(t, { dauer: 0.5, typ: "lowpass", f: 2200, f2: 300, a: 0.005, r: 0.4, laut: 0.4 });
      [520, 790, 1180].forEach((f, n) => ton(f, t + 0.02 * n, { typ: "square", f2: f * 0.7, gleit: 0.3, r: 0.25, laut: 0.05, tief: 2600 }));
    },
    // Die Trillerpfeife des Kapitäns: kurz, hoch, mit dem Triller der Kugel.
    pfiff: (t) => {
      ton(2550, t, { f2: 2750, gleit: 0.03, a: 0.006, h: 0.07, r: 0.06, laut: 0.14, vib: 38 });
      ton(5100, t, { f2: 5500, gleit: 0.03, a: 0.006, h: 0.06, r: 0.05, laut: 0.03, vib: 38 });
      rausch(t, { dauer: 0.12, typ: "bandpass", f: 2700, q: 6, a: 0.005, r: 0.08, laut: 0.06 });
    },
    // Glockenturm: eine Kirchenglocke. o.note ist ihr Ton (MIDI). Darunter
    // brummt der Unterton, darüber liegen die kleine Terz, die Quint und die
    // Oktave – das macht sie zur Glocke. Grosse (tiefe) Glocken klingen länger.
    glocke: (t, o) => {
      const n = Number.isFinite(Number(o?.note)) ? Number(o.note) : 67;
      const f = note(n);
      const lang = 1.8 + Math.max(0, 76 - n) * 0.05;
      [[0.5, 0.13, 1.4], [1, 0.22, 1], [1.2, 0.11, 0.7], [1.5, 0.06, 0.55], [2, 0.13, 0.6], [2.5, 0.05, 0.35], [3, 0.04, 0.25]]
        .forEach(([k, l, r]) => ton(f * k, t, { a: 0.003, r: lang * r, laut: l }));
      rausch(t, { dauer: 0.03, f: Math.min(9000, f * 4), q: 3, r: 0.02, laut: 0.05 });
    },
    // Hütehund: ein kurzes, gedämpftes «Wuff» – die Stimme gleitet erst hoch
    // und dann tiefer, durch einen Tiefpass, darunter etwas Atem.
    wuff: (t) => {
      ton(290, t, { typ: "sawtooth", f2: 440, gleit: 0.035, a: 0.006, h: 0.025, r: 0.02, laut: 0.16, tief: 1600 });
      ton(440, t + 0.035, { typ: "sawtooth", f2: 220, gleit: 0.11, a: 0.008, h: 0.03, r: 0.09, laut: 0.16, tief: 1300 });
      ton(145, t, { typ: "triangle", f2: 110, gleit: 0.14, a: 0.006, h: 0.06, r: 0.08, laut: 0.1 });
      rausch(t, { dauer: 0.11, f: 1100, f2: 650, q: 1.3, a: 0.005, r: 0.07, laut: 0.1 });
    },
    // Der Stift auf dem Papier: drei kurze Striche, jeder etwas länger.
    stift: (t) => [0, 0.09, 0.2].forEach((d, i) => rausch(t + d, { dauer: 0.07 + i * 0.03, f: 3400 - i * 500, f2: 4600, q: 0.8, a: 0.012, r: 0.05, laut: 0.16 })),
    // Feuerwerker: der Puls des Abends – eine weiche, tiefe Pauke, kaum mehr
    // als ein Druck. hoehe stimmt den ersten Schlag im Takt etwas tiefer.
    pauke: (t, o) => {
      const h = Math.max(0.7, Math.min(1.4, Number(o?.hoehe) || 1));
      ton(96 * h, t, { f2: 58 * h, gleit: 0.12, a: 0.004, r: 0.24, laut: 0.5 });
      ton(150 * h, t, { typ: "triangle", f2: 96 * h, gleit: 0.06, r: 0.07, laut: 0.07 });
      rausch(t, { dauer: 0.035, typ: "lowpass", f: 650, r: 0.03, laut: 0.12 });
    },
    // Ein Mörser schiesst: ein dumpfer Stoss, dann das Zischen der Rakete,
    // das steigt und sich entfernt.
    abschuss: (t, o) => {
      const h = Math.max(0.7, Math.min(1.4, Number(o?.hoehe) || 1));
      ton(125 * h, t, { f2: 46, gleit: 0.09, r: 0.12, laut: 0.5 });
      rausch(t, { dauer: 0.05, typ: "lowpass", f: 1300, r: 0.045, laut: 0.28 });
      rausch(t + 0.02, { dauer: 0.5, f: 850 * h, f2: 2400 * h, q: 1.5, a: 0.05, r: 0.32, laut: 0.11 });
    },
    // Ein Bouquet zerplatzt: ein runder, tiefer Schlag ohne Schärfe, dahinter
    // Luft, die nachrollt. hoehe ist die Grösse (über 1 grösser: tiefer, länger).
    knall: (t, o) => {
      const g = Math.max(0.6, Math.min(1.5, Number(o?.hoehe) || 1));
      ton(88 / g, t, { f2: 31, gleit: 0.32 * g, a: 0.003, r: 0.5 * g, laut: 0.6 });
      rausch(t, { dauer: 0.75 * g, typ: "lowpass", f: 2000 / g, f2: 170, a: 0.003, r: 0.62 * g, laut: 0.42 });
      rausch(t, { dauer: 0.025, f: 2600, q: 0.8, r: 0.02, laut: 0.1 });
    },
    // Der Widerhall von den Bergen: derselbe Knall, weit weg – dumpf, weich
    // einsetzend, zweimal.
    widerhall: (t) => {
      rausch(t, { dauer: 0.8, typ: "lowpass", f: 520, f2: 150, a: 0.07, r: 0.62, laut: 0.32 });
      ton(56, t, { f2: 36, gleit: 0.4, a: 0.05, r: 0.55, laut: 0.22 });
      rausch(t + 0.38, { dauer: 0.7, typ: "lowpass", f: 380, f2: 130, a: 0.08, r: 0.55, laut: 0.14 });
    },
    // Glitzernde Sterne knistern: viele kleine, trockene Knackser, dichter
    // am Anfang.
    knistern: (t) => {
      for (let i = 0; i < 26; i += 1) {
        const wann = Math.pow(Math.random(), 1.4) * 0.95;
        rausch(t + wann, { dauer: 0.008 + Math.random() * 0.01, f: 2200 + Math.random() * 2600, q: 1.6, a: 0.001, r: 0.007, laut: 0.07 + Math.random() * 0.16 });
      }
    },
    // Eine Fehlzündung: ein müdes «Pfff» und ein dumpfer Plopp.
    verpuffen: (t) => {
      rausch(t, { dauer: 0.36, f: 1100, f2: 300, q: 0.9, a: 0.01, r: 0.26, laut: 0.3 });
      ton(160, t, { f2: 68, gleit: 0.2, r: 0.2, laut: 0.28 });
    },
    // Blitzfänger: Der Ableiter fängt den Blitz – ein sattes, elektrisches
    // Zischen: ein tiefer Schlag, ein Brummen, das verklingt, und ein
    // Zischen, das dunkler wird (oben bei 4 kHz beginnend, nie schrill).
    "blitz-fang": (t) => {
      ton(120, t, { f2: 45, gleit: 0.25, r: 0.3, laut: 0.45 });
      ton(98, t, { typ: "sawtooth", f2: 70, gleit: 0.5, a: 0.005, h: 0.08, r: 0.45, laut: 0.07, tief: 900, vib: 30 });
      rausch(t, { dauer: 0.55, f: 4000, f2: 1100, q: 0.7, a: 0.004, r: 0.45, laut: 0.22 });
      rausch(t, { dauer: 0.04, typ: "lowpass", f: 4500, r: 0.03, laut: 0.25 });
    },
    // Der Einschlag: ein Knall (breit, oben gedämpft) und ein tiefer Schlag.
    einschlag: (t) => {
      rausch(t, { dauer: 0.09, typ: "lowpass", f: 4500, f2: 1200, a: 0.002, r: 0.08, laut: 0.5 });
      rausch(t + 0.01, { dauer: 0.5, typ: "lowpass", f: 1500, f2: 200, a: 0.005, r: 0.45, laut: 0.35 });
      ton(85, t, { f2: 32, gleit: 0.4, r: 0.5, laut: 0.6 });
    },
    // Der Donner rollt nach: tiefes Rauschen, darin Schläge, die leiser werden.
    donner: (t) => {
      rausch(t, { dauer: 2.6, typ: "lowpass", f: 420, f2: 90, a: 0.08, r: 2.0, laut: 0.45 });
      for (let i = 0; i < 6; i += 1) {
        const s = 0.1 + i * 0.3 + Math.random() * 0.2;
        rausch(t + s, { dauer: 0.5, typ: "lowpass", f: 300 + Math.random() * 200, f2: 120, a: 0.06, r: 0.4, laut: 0.35 * (1 - i / 7) });
      }
      ton(55, t, { f2: 38, gleit: 1.5, a: 0.1, h: 0.3, r: 1.4, laut: 0.25 });
    },
    // Lawinenpieps: das Suchgerät – ein runder, kurzer Ton (weich angesetzt,
    // damit er auch zehnmal je Sekunde nicht sticht), darunter leise die
    // Oktave. hoehe (0.9 … 1.4) hebt ihn in der Nähe.
    pieps: (t, o) => {
      const h = Math.max(0.7, Math.min(1.6, Number(o?.hoehe) || 1));
      ton(1480 * h, t, { a: 0.006, h: 0.03, r: 0.05, laut: 0.2 });
      ton(740 * h, t, { typ: "triangle", a: 0.006, h: 0.025, r: 0.06, laut: 0.08 });
    },
    // Ein Schritt im Schnee: ein kurzes, körniges Knirschen. hoehe färbt es
    // (auf dem harten Kegel dumpfer).
    knirschen: (t, o) => {
      const h = Math.max(0.6, Math.min(1.6, Number(o?.hoehe) || 1));
      rausch(t, { dauer: 0.09, f: 1500 * h, f2: 900 * h, q: 0.8, a: 0.008, r: 0.06, laut: 0.3 });
      for (let i = 0; i < 3; i += 1) rausch(t + 0.01 + Math.random() * 0.05, { dauer: 0.015, f: 2800 * h, q: 3, r: 0.012, laut: 0.1 });
    },
    // Die Sonde fährt in den Schnee: ein gedämpftes Zischen, das dunkler
    // wird, vorn ein feines Klicken des Metalls.
    sonde: (t) => {
      ton(2600, t, { a: 0.002, r: 0.03, laut: 0.04 });
      rausch(t, { dauer: 0.26, typ: "lowpass", f: 2600, f2: 600, q: 0.9, a: 0.02, r: 0.12, laut: 0.3 });
    },
    // Eine Schaufel Schnee: das Blatt sticht ein, dann fliegt der Schnee.
    schaufel: (t) => {
      ton(150, t, { f2: 90, gleit: 0.06, r: 0.07, laut: 0.18 });
      rausch(t, { dauer: 0.06, typ: "lowpass", f: 1800, r: 0.04, laut: 0.25 });
      rausch(t + 0.07, { dauer: 0.2, f: 1100, f2: 500, q: 0.7, a: 0.03, r: 0.12, laut: 0.18 });
    },
    // Er ist draussen: ein warmer, aufatmender Klang – ein weicher Dur-Akkord,
    // der langsam einsetzt, und ein Hauch Luft. Keine Glocke.
    aufatmen: (t) => {
      [55, 59, 62, 67].forEach((n, i) => ton(note(n), t + i * 0.035, { typ: "triangle", a: 0.08, h: 0.15, r: 0.7, laut: 0.1 - i * 0.01, tief: 1800 }));
      ton(note(43), t, { a: 0.1, h: 0.1, r: 0.6, laut: 0.12 });
      rausch(t, { dauer: 0.5, f: 900, f2: 500, q: 0.6, a: 0.15, r: 0.3, laut: 0.06 });
    },
    // Dominobahn: ein Stein auf den nächsten – ein kurzes, trockenes Klacken
    // aus Holz, hell oben, ein wenig Körper darunter. hoehe stimmt es: Die
    // schnelle Kette klackt etwas heller, das Legen leiser und höher.
    domino: (t, o) => {
      const h = Number(o?.hoehe) || 1;
      rausch(t, { dauer: 0.016, f: 3200 * h, q: 2.5, a: 0.0008, r: 0.013, laut: 0.5 });
      ton(1650 * h, t, { a: 0.0008, r: 0.022, laut: 0.06 });
      ton(520 * h, t, { typ: "triangle", f2: 430 * h, gleit: 0.03, a: 0.001, r: 0.045, laut: 0.11 });
    },
    // Der Schneemann watschelt: ein weiches Knirschen, wie Schnee unter dem
    // Fuss – dumpf, mit ein paar Körnern. hoehe wechselt von Fuss zu Fuss.
    knirsch: (t, o) => {
      const h = Math.max(0.6, Math.min(1.6, Number(o?.hoehe) || 1));
      rausch(t, { dauer: 0.07, typ: "lowpass", f: 900 * h, f2: 400 * h, q: 0.8, a: 0.006, r: 0.05, laut: 0.3 });
      for (let i = 0; i < 3; i += 1) rausch(t + 0.008 + Math.random() * 0.04, { dauer: 0.015, f: 1800 * h + Math.random() * 900, q: 2.5, r: 0.012, laut: 0.07 });
    },
    // Hui! Einer wird hinaufgespickt: die Luft zischt, und er jauchzt, bis er
    // oben ist. hoehe (0,8 … 1,2): je mehr Wucht, desto höher und länger.
    hui: (t, o) => {
      const h = Math.max(0.6, Math.min(1.4, Number(o?.hoehe) || 1)), lang = 0.55 * h * h;
      ton(110, t, { f2: 55, gleit: 0.12, a: 0.002, r: 0.16, laut: 0.4 });
      rausch(t, { dauer: 0.25 + lang, f: 700, f2: 3400 * h, q: 0.9, a: 0.05, r: 0.15 + lang * 0.7, laut: 0.4 });
      ton(430, t + 0.04, { f2: 1350 * h, gleit: lang, a: 0.03, h: lang * 0.75, r: 0.22, laut: 0.2, vib: 13 });
      ton(860, t + 0.04, { f2: 2700 * h, gleit: lang, a: 0.03, h: lang * 0.7, r: 0.16, laut: 0.045, vib: 13 });
    },
    // Eine Klinge wird gezogen: Stahl schleift hell nach oben und singt nach.
    klinge: (t, o) => {
      const h = Number(o?.hoehe) || 1;
      rausch(t, { dauer: 0.16, f: 2600 * h, f2: 7200 * h, q: 2.2, a: 0.02, r: 0.07, laut: 0.4 });
      [[2350, 0.1], [3730, 0.08], [5480, 0.05]].forEach(([f, laut]) => ton(f * h, t + 0.06, { f2: f * 1.03 * h, gleit: 0.08, a: 0.03, r: 0.3, laut }));
    },
    // Eine Frucht platzt, als wäre sie an die Wand geworfen: der dumpfe
    // Einschlag, die Schale kracht in fünf Knackern, das Fleisch klatscht nass
    // auseinander (ein Rauschen, das dunkler wird, und ein «Kwatsch» dahinter),
    // dann tropfen die Spritzer. Jedes Mal ein wenig anders.
    frucht: (t, o) => {
      const h = Math.max(0.5, Math.min(1.8, Number(o?.hoehe) || 1)) * (0.93 + Math.random() * 0.14);
      ton(210 * h, t, { f2: 75 * h, gleit: 0.05, a: 0.001, r: 0.08, laut: 0.36 });
      rausch(t, { dauer: 0.035, typ: "lowpass", f: 1400 * h, a: 0.0008, r: 0.03, laut: 0.26 });
      [0, 0.009, 0.017, 0.028, 0.041].forEach((s, i) => rausch(t + s + Math.random() * 0.004, { dauer: 0.012, f: (2200 + Math.random() * 2600) * h, q: 1.6, a: 0.0006, r: 0.01, laut: 0.5 - i * 0.06 }));
      rausch(t + 0.012, { dauer: 0.24, f: 2100 * h, f2: 560 * h, q: 1, a: 0.008, r: 0.17, laut: 0.55 });
      rausch(t + 0.04, { dauer: 0.15, f: 480 * h, f2: 1300 * h, q: 4, a: 0.025, r: 0.08, laut: 0.75 });
      for (let i = 0; i < 7; i += 1) {
        const s = t + 0.075 + i * 0.036 + Math.random() * 0.03;
        rausch(s, { dauer: 0.02, f: (1700 + Math.random() * 2600) * h, q: 3, a: 0.001, r: 0.016, laut: 0.42 * (1 - i / 9) });
        if (i % 2) ton((650 + Math.random() * 800) * h, s, { f2: (1200 + Math.random() * 900) * h, gleit: 0.025, a: 0.002, r: 0.03, laut: 0.08 });
      }
    },
    // Ein Eiswürfel: ein kurzes, kühles Knacken und ein Hauch Frische –
    // kein Klirren.
    eiswuerfel: (t) => {
      rausch(t, { dauer: 0.09, f: 2600, q: 1.2, a: 0.004, r: 0.07, laut: 0.22 });
      for (let i = 0; i < 5; i += 1) rausch(t + 0.02 + i * 0.03 + Math.random() * 0.02, { dauer: 0.02, f: 3200 + Math.random() * 1800, q: 3, r: 0.015, laut: 0.1 });
      rausch(t + 0.05, { dauer: 0.45, typ: "highpass", f: 4200, a: 0.05, r: 0.35, laut: 0.07 });
      rausch(t + 0.03, { dauer: 0.5, f: 1300, f2: 800, q: 0.7, a: 0.1, r: 0.3, laut: 0.12 });
    },
    // Hackbrett: eine angeschlagene Saite in der Tonhöhe o.note (MIDI) –
    // dazu das kurze Klopfen des Schlegels auf dem Chor.
    hackbrett: (t, o) => {
      const m = Math.round(Number(o?.note)) || 69;
      saiteSpielen(m, t, 1, 1);
      rausch(t, { dauer: 0.012, f: 2600 + (m - 60) * 40, q: 0.8, a: 0.0006, r: 0.01, laut: 0.06 });
    },
    // Ein paar Takte auf dem Klavier (Klavierzügler, abgeliefert): o.noten
    // nennt je Anschlag [Beginn in s, wie lange die Taste liegt, laut, Töne …].
    // Lässt man die Taste los, dämpft der Filz die Saite – so bleibt auch ein
    // schneller Lauf klar. Auf den Saiten des Hackbretts, wie das Klimpern
    // beim Rollen.
    klavier: (t, o) => {
      const noten = o?.noten || [[0, 0.1, 0.8, 62], [0.1, 0.1, 0.8, 66], [0.2, 0.1, 0.8, 69], [0.3, 0.5, 0.9, 50, 66, 74]];
      noten.forEach(([wann, liegt, laut, ...toene]) => toene.forEach((m, i) => {
        // Ein Akkord ist nie ganz gleichzeitig: 7 ms von Finger zu Finger.
        const s = t + wann + i * 0.007;
        const von = saiteNahe(m);
        saiteSpielen(von, s, laut, Math.pow(2, (m - von) / 12), s + liegt);
        rausch(s, { dauer: 0.012, f: 1500 + (m - 60) * 30, q: 0.8, a: 0.0006, r: 0.012, laut: 0.05 * laut });
      }));
    },
    // Die falsche Saite: zwei Töne einen Halbton auseinander, hart
    // angeschlagen, darunter ein schnarrender Bass und das Holz.
    "hackbrett-fehl": (t, o) => {
      const m = Math.round(Number(o?.note)) || 62;
      saiteSpielen(m, t, 0.8, 1);
      saiteSpielen(m + 1, t + 0.014, 0.7, 1.004);
      ton(note(m - 24), t, { typ: "sawtooth", f2: note(m - 25), gleit: 0.3, r: 0.32, laut: 0.1, tief: 900 });
      rausch(t, { dauer: 0.06, f: 650, q: 2, a: 0.001, r: 0.05, laut: 0.3 });
    },
    // Tresor: Das Schloss rastet ein – ein trockenes Metallklicken, darunter
    // das kurze Klingen der Feder und ein dumpfer Schlag im Stahl. hoehe
    // steigt Kerbe um Kerbe.
    "tresor-klick": (t, o) => {
      const h = Math.max(0.6, Math.min(2, Number(o?.hoehe) || 1));
      rausch(t, { dauer: 0.01, typ: "highpass", f: 4200, a: 0.0005, r: 0.008, laut: 0.32 });
      rausch(t + 0.004, { dauer: 0.025, f: 2400 * h, q: 6, a: 0.0006, r: 0.02, laut: 0.22 });
      ton(1320 * h, t, { typ: "triangle", a: 0.0008, r: 0.09, laut: 0.07 });
      ton(2650 * h, t, { a: 0.0005, r: 0.05, laut: 0.03 });
      ton(190, t, { f2: 90, gleit: 0.04, a: 0.001, r: 0.05, laut: 0.16 });
    },
    // Tresor: der Alarm – eine Sirene heult zweimal auf und ab, darunter ein
    // harter Schlag und eine schrille Klingel.
    "tresor-alarm": (t) => {
      for (let i = 0; i < 2; i += 1) {
        const s = t + i * 0.5;
        ton(620, s, { typ: "sawtooth", f2: 980, gleit: 0.24, a: 0.01, h: 0.2, r: 0.12, laut: 0.11, tief: 2400 });
        ton(980, s + 0.25, { typ: "sawtooth", f2: 620, gleit: 0.24, a: 0.01, h: 0.12, r: 0.12, laut: 0.1, tief: 2400 });
      }
      ton(1900, t, { typ: "square", a: 0.002, h: 0.35, r: 0.05, laut: 0.025, vib: 28, tief: 4000 });
      rausch(t, { dauer: 0.08, typ: "lowpass", f: 600, r: 0.06, laut: 0.22 });
    },
    // Drachenkampf: Die Schnur wird straff – ein heller Zupfer, der nach oben schnappt, und ein kurzer Luftzug.
    "dra-zug": (t) => {
      ton(410, t, { typ: "sawtooth", f2: 860, gleit: 0.07, a: 0.003, r: 0.13, laut: 0.16, tief: 3400 });
      ton(1230, t, { typ: "triangle", f2: 1900, gleit: 0.06, r: 0.08, laut: 0.07 });
      rausch(t, { dauer: 0.17, f: 1300, f2: 4200, q: 1.1, a: 0.03, r: 0.11, laut: 0.2 });
    },
    // Drachenkampf: Glasstaub auf der Schnur – «zapp»: ein scharfer Schnitt, die Schnur peitscht singend weg.
    "dra-schnitt": (t) => {
      rausch(t, { dauer: 0.035, typ: "highpass", f: 5200, a: 0.001, r: 0.03, laut: 0.55 });
      ton(3300, t, { typ: "sawtooth", f2: 760, gleit: 0.11, a: 0.001, r: 0.12, laut: 0.17, tief: 6500 });
      ton(2350, t + 0.012, { f2: 1250, gleit: 0.2, r: 0.24, laut: 0.11, vib: 38 });
      rausch(t + 0.02, { dauer: 0.16, f: 5200, f2: 1700, q: 2.2, a: 0.004, r: 0.13, laut: 0.16 });
    },
    // Drachenkampf: ein Schlag auf die Tabla – das helle Fell klingt nach, das tiefe gleitet.
    "dra-tabla": (t) => {
      rausch(t, { dauer: 0.018, f: 2400, q: 1.2, a: 0.001, r: 0.015, laut: 0.3 });
      ton(392, t, { f2: 384, gleit: 0.2, a: 0.001, r: 0.42, laut: 0.34 });
      ton(784, t, { a: 0.001, r: 0.26, laut: 0.14 });
      ton(1180, t, { a: 0.001, r: 0.14, laut: 0.07 });
      ton(98, t, { f2: 142, gleit: 0.16, a: 0.002, r: 0.26, laut: 0.3 });
    },
    // Drachenkampf: Jubel von den Dächern – ein Dutzend Stimmen, die zusammen hochziehen.
    "dra-jubel": (t) => {
      const lp = filter("bandpass", 1050, 0.7), lp2 = filter("bandpass", 2300, 1.1), g2 = ctx.createGain();
      g2.gain.value = 0.5; lp.connect(bus); lp2.connect(g2).connect(bus);
      for (let i = 0; i < 12; i += 1) {
        const f = 190 * Math.pow(2, (i % 6) / 5) * (0.95 + Math.random() * 0.1), s = Math.random() * 0.13;
        for (const ziel of [lp, lp2]) ton(f, t + s, { typ: "sawtooth", f2: f * (1.35 + Math.random() * 0.2), gleit: 0.3, a: 0.09, h: 0.16 + Math.random() * 0.2, r: 0.38, laut: 0.075, vib: 5 + Math.random() * 3, ziel });
      }
      rausch(t, { dauer: 0.8, f: 1500, q: 0.7, a: 0.14, r: 0.5, laut: 0.1 });
    },
    // Drachenkampf: Der Jäger stösst zu – ein Sturzflug, der heranreisst, mit klirrenden Glöckchen.
    "dra-stoss": (t) => {
      rausch(t, { dauer: 0.6, f: 3600, f2: 520, q: 1.5, a: 0.05, r: 0.42, laut: 0.42 });
      ton(980, t, { typ: "sawtooth", f2: 210, gleit: 0.5, a: 0.02, h: 0.12, r: 0.4, laut: 0.1, tief: 2600 });
      for (let i = 0; i < 7; i += 1) ton(3100 + (i % 3) * 430, t + i * 0.055, { typ: "triangle", a: 0.001, r: 0.07, laut: 0.06 });
    },
    // Drachenkampf: Er zielt – die Fussglöckchen rasseln auf, darunter zwei Schläge der grossen Trommel.
    "dra-zielt": (t) => {
      for (let i = 0; i < 16; i += 1) { const f = 2600 + 700 * ((i * 5) % 4) + Math.random() * 90; ton(f, t + i * 0.042, { typ: "triangle", a: 0.001, r: 0.1, laut: 0.055 + 0.045 * (i / 16) }); ton(f * 1.51, t + i * 0.042, { a: 0.001, r: 0.05, laut: 0.03 }); }
      for (const [s, l] of [[0, 0.42], [0.21, 0.34]]) { ton(150, t + s, { f2: 74, gleit: 0.12, a: 0.002, r: 0.24, laut: l }); rausch(t + s, { dauer: 0.03, f: 900, q: 1.2, a: 0.001, r: 0.025, laut: l * 0.4 }); }
    },
    // Drachenkampf: Papier zerreisst an der Dachkante – knatternde Fasern, dann der dumpfe Aufschlag des Stabs.
    "dra-riss": (t) => {
      for (let i = 0; i < 15; i += 1) rausch(t + i * 0.021 + Math.random() * 0.008, { dauer: 0.02, typ: "bandpass", f: 1500 + i * 230 + Math.random() * 900, q: 1.3, a: 0.001, r: 0.016, laut: 0.5 * (0.5 + 0.5 * Math.random()) });
      rausch(t, { dauer: 0.36, f: 2200, f2: 5200, q: 0.8, a: 0.02, r: 0.12, laut: 0.16 });
      ton(210, t + 0.02, { f2: 90, gleit: 0.1, a: 0.002, r: 0.16, laut: 0.3 });
    },
    // Drachenkampf: Tauben fliegen auf – klatschende Flügel, erst dicht, dann weiter weg, und ein Gurren.
    "dra-tauben": (t) => {
      for (let i = 0; i < 14; i += 1) { const l = 0.55 * (1 - i / 19) * (0.7 + 0.3 * Math.random()); rausch(t + i * 0.068 + Math.random() * 0.014, { dauer: 0.045, f: 1050 + Math.random() * 700, q: 0.9, a: 0.004, r: 0.034, laut: l }); }
      ton(410, t + 0.1, { f2: 520, gleit: 0.16, a: 0.03, h: 0.08, r: 0.14, laut: 0.1, vib: 24 });
      ton(470, t + 0.42, { f2: 380, gleit: 0.22, a: 0.03, h: 0.12, r: 0.18, laut: 0.09, vib: 24 });
    },
    // Drachenkampf: Feuerwerk über der Stadt – zwei dumpfe Schläge und das Prasseln danach.
    "dra-feuerwerk": (t) => {
      for (const [s, l] of [[0, 1], [0.24, 0.7]]) { ton(120, t + s, { f2: 42, gleit: 0.2, a: 0.002, r: 0.42, laut: 0.45 * l }); rausch(t + s, { dauer: 0.3, typ: "lowpass", f: 1500, f2: 300, a: 0.002, r: 0.26, laut: 0.35 * l }); }
      for (let i = 0; i < 24; i += 1) rausch(t + 0.18 + Math.random() * 0.75, { dauer: 0.014, typ: "highpass", f: 3000 + Math.random() * 3500, a: 0.001, r: 0.011, laut: 0.22 * Math.random() });
    },
    // Töpferscheibe – die Hände fassen den nassen Klumpen: ein kurzer, satter
    // Schmatz, unten weich, darüber zwei kleine Blasen im Schlicker.
    "toe-fassen": (t, o = {}) => {
      const h = o.hoehe || 1;
      rausch(t, { dauer: 0.09, typ: "lowpass", f: 1500 * h, f2: 420 * h, q: 1.6, a: 0.012, r: 0.06, laut: 0.34 });
      ton(330 * h, t + 0.012, { f2: 620 * h, gleit: 0.045, a: 0.006, r: 0.045, laut: 0.13 });
      ton(250 * h, t + 0.06, { f2: 540 * h, gleit: 0.04, a: 0.005, r: 0.04, laut: 0.09 });
    },
    // Ein frischer Klumpen landet auf der Scheibe: dumpf und schwer, mit
    // einem nassen Rand.
    "toe-klumpen": (t, o = {}) => {
      const h = o.hoehe || 1;
      ton(128 * h, t, { f2: 58 * h, gleit: 0.09, a: 0.003, r: 0.16, laut: 0.55 });
      rausch(t, { dauer: 0.07, typ: "lowpass", f: 1700, f2: 500, q: 1.1, a: 0.003, r: 0.06, laut: 0.4 });
      rausch(t + 0.035, { dauer: 0.1, f: 950 * h, f2: 500, q: 2.2, a: 0.02, r: 0.07, laut: 0.16 });
    },
    // Alles sackt zusammen: ein breiter, nasser Klatsch, dann rutschen Fetzen
    // nach und tropfen von der Scheibe.
    "toe-klatsch": (t) => {
      rausch(t, { dauer: 0.24, f: 340, f2: 760, q: 1.4, a: 0.16, r: 0.06, laut: 0.16 });
      const n = t + 0.2;
      ton(112, n, { f2: 40, gleit: 0.16, a: 0.003, r: 0.3, laut: 0.62 });
      rausch(n, { dauer: 0.16, typ: "lowpass", f: 3200, f2: 380, q: 0.9, a: 0.002, r: 0.16, laut: 0.62 });
      for (let i = 0; i < 9; i += 1) {
        const s = n + 0.12 + i * 0.055 + Math.random() * 0.05;
        rausch(s, { dauer: 0.045, typ: "lowpass", f: 1500 - i * 90, f2: 420, q: 2, a: 0.006, r: 0.04, laut: 0.26 * (1 - i / 11) });
        if (i % 3 === 0) ton(300 + Math.random() * 160, s + 0.02, { f2: 620, gleit: 0.035, a: 0.004, r: 0.03, laut: 0.07 });
      }
    },
    // Der Ofen: Die Flammen fauchen von unten herauf – ein Atemzug aus tiefem
    // Rauschen, der hell wird, darin das Knistern.
    "toe-ofen": (t, o = {}) => {
      const h = o.hoehe || 1;
      rausch(t, { dauer: 0.55, typ: "lowpass", f: 260 * h, f2: 1500 * h, q: 1.1, a: 0.12, r: 0.4, laut: 0.5 });
      rausch(t + 0.05, { dauer: 0.4, f: 700 * h, f2: 2300 * h, q: 0.8, a: 0.16, r: 0.26, laut: 0.16 });
      ton(62 * h, t, { f2: 96 * h, gleit: 0.3, a: 0.09, h: 0.1, r: 0.3, laut: 0.2 });
      for (let i = 0; i < 6; i += 1) rausch(t + 0.1 + Math.random() * 0.45, { dauer: 0.01, f: 2400 + Math.random() * 2400, q: 3, a: 0.001, r: 0.012, laut: 0.12 });
    },
    // Mit dem Knöchel ans fertige Gefäss: gebrannter Ton klingt wie eine
    // kleine, trockene Glocke – Hohlraum unten, zwei schiefe Obertöne, die
    // rasch weg sind. o.note: nach seiner Form (toepferscheibe.js, noteVon).
    "toe-klang": (t, o = {}) => {
      const f = note(Number(o.note) || 74);
      ton(f, t, { a: 0.002, r: 0.95, laut: 0.24 });
      ton(f * 1.004, t, { a: 0.002, r: 0.7, laut: 0.1 });
      ton(f * 2.42, t, { a: 0.001, r: 0.36, laut: 0.1 });
      ton(f * 4.13, t, { a: 0.001, r: 0.14, laut: 0.06 });
      ton(f * 0.5, t, { typ: "triangle", a: 0.003, r: 0.16, laut: 0.12 });
      rausch(t, { dauer: 0.012, f: 2600, q: 1.6, a: 0.001, r: 0.012, laut: 0.22 });
    },
    // Der Ton singt: wie ein nasser Finger auf dem Glasrand – schwillt an,
    // schwebt und bleibt lange stehen, darüber die Quinte und die Oktave.
    "toe-singen": (t, o = {}) => {
      const f = note((Number(o.note) || 74) + 12);
      [[1, 0.2, 0], [1.0035, 0.14, 0.03], [1.5, 0.1, 0.16], [2, 0.09, 0.3], [3, 0.04, 0.42]].forEach(([k, l, s]) => ton(f * k, t + s, { a: 0.2, h: 0.35, r: 1.3, laut: l, vib: 5.2 }));
      rausch(t, { dauer: 0.5, f: f * 2, q: 14, a: 0.18, r: 0.3, laut: 0.2 });
    },
    // Das Gefäss zerbricht im Hof: ein Schlag, dann springen die Scherben
    // über die Fliesen, jede mit ihrem eigenen kurzen Klang.
    "toe-scherben": (t) => {
      rausch(t, { dauer: 0.05, typ: "highpass", f: 1500, a: 0.001, r: 0.07, laut: 0.5 });
      ton(210, t, { f2: 120, gleit: 0.05, a: 0.002, r: 0.08, laut: 0.3 });
      for (let i = 0; i < 15; i += 1) {
        const s = t + 0.012 + Math.pow(Math.random(), 1.5) * 0.55, f = 1500 + Math.random() * 3300, l = 0.17 * (1 - (s - t) / 0.75);
        ton(f, s, { a: 0.001, r: 0.05 + Math.random() * 0.07, laut: l });
        ton(f * 1.62, s, { a: 0.001, r: 0.03, laut: l * 0.5 });
        rausch(s, { dauer: 0.006, f: 4200, q: 1.4, a: 0.001, r: 0.012, laut: l });
      }
    },
    // Der Ton trocknet: ein feines, sprödes Reissen – wenige kurze Körner,
    // hell und ohne jeden Nachklang.
    "toe-knistern": (t) => {
      for (let i = 0; i < 5; i += 1) rausch(t + Math.random() * 0.17, { dauer: 0.006, f: 1700 + Math.random() * 2600, q: 3.5, a: 0.0008, r: 0.008 + Math.random() * 0.012, laut: 0.3 + Math.random() * 0.3 });
    },
    // Der Ton eiert: Die Achse ächzt bei jeder Umdrehung – ein tiefes,
    // hölzernes Stöhnen, das sich hinauf- und wieder hinunterzieht.
    "toe-aechzen": (t, o = {}) => {
      const h = o.hoehe || 1;
      ton(132 * h, t, { typ: "sawtooth", f2: 196 * h, gleit: 0.1, a: 0.03, h: 0.03, r: 0.12, laut: 0.2, tief: 900, vib: 31 });
      rausch(t, { dauer: 0.15, f: 520 * h, f2: 880 * h, q: 6, a: 0.04, r: 0.08, laut: 0.3 });
    },
    // Leder auf Backe: ein heller, kurzer Klatsch, darunter gibt die Backe
    // nach. o.fest ist der Kinnhaken: tiefer im Körper, und die Sterne klingeln.
    "box-backe": (t, o) => {
      const h = Number(o?.hoehe) || 1, fest = Boolean(o?.fest);
      rausch(t, { dauer: 0.05, f: 2900 * h, q: 0.8, a: 0.001, r: 0.045, laut: 0.4 });
      rausch(t, { dauer: 0.13, f: 1250 * h, f2: 480 * h, q: 1.1, a: 0.001, r: 0.12, laut: 0.75 });
      ton(330 * h, t, { f2: 150 * h, gleit: 0.07, r: 0.16, laut: 0.42 });
      if (fest) { ton(150, t, { f2: 52, gleit: 0.16, r: 0.26, laut: 0.6 }); [1568, 2093, 2637].forEach((f, i) => ton(f, t + 0.07 + i * 0.05, { r: 0.32, laut: 0.055 })); }
    },
    // In den Bauch: dumpf, satt, und die Wampe schwingt einen Moment nach.
    "box-bauch": (t, o) => {
      const h = Number(o?.hoehe) || 1;
      ton(165 * h, t, { f2: 62 * h, gleit: 0.1, r: 0.24, laut: 0.6 });
      rausch(t, { dauer: 0.08, typ: "lowpass", f: 620 * h, a: 0.002, r: 0.07, laut: 0.45 });
      ton(92 * h, t + 0.09, { f2: 70 * h, gleit: 0.12, r: 0.16, laut: 0.2, vib: 13 });
    },
    // Leder auf Leder: kurz, trocken, ohne Nachklang – hier ist zu.
    "box-deckung": (t, o) => {
      const h = Number(o?.hoehe) || 1;
      rausch(t, { dauer: 0.045, f: 420 * h, q: 1.6, a: 0.001, r: 0.038, laut: 0.7 });
      ton(240 * h, t, { typ: "triangle", f2: 170 * h, gleit: 0.03, r: 0.055, laut: 0.4 });
    },
    // Er trifft dich: ein tiefer Schlag im Schädel, die Zähne klappern, das
    // Ohr pfeift.
    "box-wumms": (t, o) => {
      const h = Number(o?.hoehe) || 1;
      ton(118 * h, t, { f2: 38 * h, gleit: 0.2, r: 0.4, laut: 0.75 });
      rausch(t, { dauer: 0.12, typ: "lowpass", f: 1500, f2: 260, a: 0.001, r: 0.1, laut: 0.55 });
      for (let i = 0; i < 9; i += 1) rausch(t + 0.17 + i * 0.043, { dauer: 0.014, f: 2500 + (i % 2) * 700, q: 5, a: 0.001, r: 0.012, laut: 0.34 - i * 0.026 });
      ton(2960, t + 0.05, { a: 0.05, r: 0.75, laut: 0.03 });
    },
    // Der Ruf, bevor er schlägt: bei jedem eine andere Stimme (o.wer). hoehe
    // sagt die Seite – tief von links, hell von rechts –, und beim Rundschlag
    // (o.typ 0) sackt der Ton nach unten weg: runter mit dir.
    "box-hepp": (t, o) => {
      const h = Number(o?.hoehe) || 1, wer = o?.wer || "b", unten = o?.typ === 0;
      const ruf = (f, a, b, lang, stark = 1, hin = 1.12) => {
        for (const [x, l] of [[a, 1], [b, 0.55]]) {
          const fl = filter("bandpass", x * (0.8 + 0.2 * h), 5), g = verst(l); fl.connect(g).connect(bus);
          ton(f, t, { typ: "sawtooth", f2: f * (unten ? 0.5 : hin), gleit: lang, a: 0.012, h: lang * 0.45, r: lang * 0.55, laut: 0.8 * stark, ziel: fl });
        }
        rausch(t, { dauer: 0.05, f: b, q: 1, a: 0.004, r: 0.04, laut: 0.12 });
      };
      if (wer === "m") ruf(128 * h, 760, 1180, 0.24, 1, 1.3);
      else if (wer === "k") ruf(84 * h, 420, 820, 0.32, 1.25, 0.86);
      else if (wer === "f") ruf(205 * h, 520, 1900, 0.17, 1, 0.9);
      else if (wer === "h") { ton(430 * h, t, { typ: "triangle", f2: 860 * h, gleit: 0.12, a: 0.006, r: 0.18, laut: 0.4, vib: 21 }); ton(860 * h, t, { f2: 1500 * h, gleit: 0.12, r: 0.12, laut: 0.12 }); }
      else if (wer === "t") { for (let i = 0; i < 6; i += 1) ton((2050 + (i % 2) * 190) * (0.72 + 0.28 * h), t + i * 0.032, { a: 0.004, r: 0.036, laut: 0.24 }); rausch(t, { dauer: 0.2, f: 2300 * h, q: 6, r: 0.06, laut: 0.12 }); }
      else if (wer === "a") { for (const v of [1, 1.26]) ton(520 * v * h, t, { typ: "square", f2: 520 * v * h * (unten ? 0.5 : 1.03), gleit: 0.16, a: 0.008, h: 0.07, r: 0.1, laut: 0.12, tief: 2400 }); rausch(t, { dauer: 0.16, typ: "highpass", f: 3000, r: 0.1, laut: 0.13 }); }
      else ruf(152 * h, 480, 900, 0.22);
    },
    // Womit sich jeder verrät, lange bevor er schlägt: Hand an der Schürze,
    // Windmühle, Räuspern des Turnlehrers, tiefes Luftholen, Hüpfer, das
    // Monokel, das Zahnrad.
    "box-eigen": (t, o) => {
      const h = Number(o?.hoehe) || 1, wer = o?.wer || "b";
      if (wer === "m") { for (const d of [0, 0.22]) rausch(t + d, { dauer: 0.2, f: 420 * h, f2: 1100 * h, q: 1.6, a: 0.09, r: 0.1, laut: 0.4 }); }
      else if (wer === "t") { ton(300 * h, t, { typ: "triangle", f2: 420 * h, gleit: 0.05, r: 0.07, laut: 0.24 }); rausch(t, { dauer: 0.05, f: 900, q: 2, r: 0.04, laut: 0.16 }); }
      else if (wer === "k") rausch(t, { dauer: 0.52, f: 380, f2: 1500, q: 1.4, a: 0.4, r: 0.08, laut: 0.55 });
      else if (wer === "h") { ton(120 * h, t, { f2: 250 * h, gleit: 0.14, r: 0.18, laut: 0.42, vib: 26 }); rausch(t, { dauer: 0.05, typ: "lowpass", f: 380, r: 0.04, laut: 0.3 }); }
      else if (wer === "f") { ton(1760 * h, t, { r: 0.3, laut: 0.16 }); ton(2793 * h, t, { r: 0.2, laut: 0.07 }); }
      else if (wer === "a") { for (let i = 0; i < 2; i += 1) { rausch(t + i * 0.06, { dauer: 0.025, f: 1900 * h, q: 4, a: 0.001, r: 0.02, laut: 0.4 }); ton(640 * h * (1 + i * 0.12), t + i * 0.06, { typ: "square", r: 0.06, laut: 0.08, tief: 2600 }); } }
      else for (let i = 0; i < 4; i += 1) rausch(t + i * 0.13, { dauer: 0.11, f: (i % 2 ? 1500 : 1100) * h, q: 1.1, a: 0.03, r: 0.06, laut: 0.3 });
    },
    // Der Gong am Ring: ein Schlag auf dickes Messing, der lange nachsummt.
    "box-gong": (t) => {
      rausch(t, { dauer: 0.03, f: 2400, q: 1, a: 0.001, r: 0.026, laut: 0.2 });
      [[587, 0.3, 1.3], [883, 0.16, 0.9], [1409, 0.12, 0.7], [2210, 0.07, 0.4], [591, 0.18, 1.2]].forEach(([f, l, r]) => ton(f, t, { a: 0.002, r, laut: l }));
    },
    // Champagner: Eine Schale klingt an – jede hat ihren Ton (o.note), dazu
    // die schrägen Obertöne von Glas; lauter angestossen auch heller.
    "cha-glas": (t, o) => {
      const f = note(o?.note || 88), h = Math.min(1, o?.laut ?? 0.5);
      ton(f, t, { a: 0.001, r: 0.75, laut: 0.24 }); ton(f * 1.004, t, { a: 0.001, r: 0.5, laut: 0.1 });
      ton(f * 2.76, t, { a: 0.001, r: 0.2, laut: 0.07 + 0.06 * h }); ton(f * 5.4, t, { a: 0.001, r: 0.07, laut: 0.05 * h });
      rausch(t, { dauer: 0.012, typ: "highpass", f: 5200, a: 0.001, r: 0.009, laut: 0.07 * h });
    },
    // Champagner: Eine Schale zerspringt am Boden – der Knacks und das Klirren danach.
    "cha-scherben": (t) => {
      rausch(t, { dauer: 0.05, typ: "highpass", f: 2600, a: 0.001, r: 0.045, laut: 0.5 }); rausch(t + 0.02, { dauer: 0.22, typ: "highpass", f: 5200, a: 0.004, r: 0.2, laut: 0.16 });
      for (let i = 0; i < 9; i += 1) { const z = t + 0.015 + Math.random() ** 1.5 * 0.34, f = 2300 + Math.random() * 3900; ton(f, z, { a: 0.001, r: 0.06 + Math.random() * 0.14, laut: 0.12 * (1 - (z - t)) }); ton(f * 1.52, z, { a: 0.001, r: 0.05, laut: 0.04 }); }
    },
    // Champagner: Ein Gast nimmt sein Glas – ein Fingerschnipp und zwei Töne hinauf (o.note).
    "cha-serviert": (t, o) => {
      const n = o?.note || 72;
      rausch(t, { dauer: 0.02, f: 2400, q: 2, a: 0.001, r: 0.016, laut: 0.24 });
      [[0, 0], [4, 0.055], [7, 0.11]].forEach(([d, z]) => { const f = note(n + 12 + d); ton(f, t + z, { a: 0.002, r: 0.42, laut: 0.15 }); ton(f * 3.01, t + z, { a: 0.002, r: 0.12, laut: 0.035 }); });
    },
    // Champagner: An der Bar – der Korken knallt, es schäumt und perlt ein.
    "cha-nachschub": (t) => {
      ton(330, t, { f2: 1250, gleit: 0.035, a: 0.001, r: 0.06, laut: 0.5 }); rausch(t, { dauer: 0.03, f: 1500, q: 1.2, a: 0.001, r: 0.026, laut: 0.4 });
      rausch(t + 0.05, { dauer: 0.75, typ: "highpass", f: 4200, a: 0.05, r: 0.6, laut: 0.11 });
      for (let i = 0; i < 12; i += 1) { const z = t + 0.12 + i * 0.045 + Math.random() * 0.03; ton(620 + i * 62 + Math.random() * 90, z, { f2: 980 + i * 74, gleit: 0.03, a: 0.002, r: 0.04, laut: 0.06 }); }
    },
    // Champagner: Der ganze Saal stösst an – ein Akkord aus zwölf Gläsern, darüber ein Glitzern.
    "cha-prosit": (t) => {
      [72, 79, 84, 88, 91, 93, 96, 98, 100, 103, 108].forEach((n, i) => { const z = t + i * 0.014, f = note(n); ton(f, z, { a: 0.001, r: 1.5 - i * 0.07, laut: 0.12 }); ton(f * 2.76, z, { a: 0.001, r: 0.3, laut: 0.022 }); });
      rausch(t, { dauer: 0.02, typ: "highpass", f: 5000, a: 0.001, r: 0.016, laut: 0.16 });
      [96, 100, 103, 108, 112].forEach((n, i) => ton(note(n), t + 0.3 + i * 0.06, { a: 0.002, r: 0.5, laut: 0.05 }));
    },
    // Champagner: Das Tablett scheppert zu Boden – Blech, das kreiselnd ausschlägt.
    "cha-krach": (t) => {
      ton(95, t, { f2: 48, gleit: 0.16, a: 0.002, r: 0.24, laut: 0.5 }); rausch(t, { dauer: 0.09, f: 1900, q: 0.7, a: 0.001, r: 0.08, laut: 0.4 });
      const schlag = (z, l) => { for (const f of [523, 811, 1187, 1733, 2511]) ton(f * (0.99 + Math.random() * 0.02), z, { a: 0.001, r: 0.09 + 0.3 * l, laut: 0.07 * l }); rausch(z, { dauer: 0.03, f: 3200, a: 0.001, r: 0.026, laut: 0.12 * l }); };
      let z = t + 0.04, d = 0.15; for (let i = 0; i < 9; i += 1) { schlag(z, 1 - i * 0.09); z += d; d *= 0.8; }
    },
    // Champagner: Schluss – die gestopfte Posaune: wah, wah, waaah.
    "cha-schluss": (t) => {
      [[62, 0, 0.13], [61, 0.23, 0.13], [60, 0.46, 0.55]].forEach(([n, z, h], i) => { const f = note(n - 5); ton(f, t + z, { typ: "sawtooth", a: 0.03, h, r: 0.13, laut: 0.24, tief: 620, vib: i === 2 ? 5.5 : 0, f2: i === 2 ? f * 0.94 : null, gleit: 0.6 }); ton(f * 2, t + z + 0.02, { typ: "square", a: 0.05, h: h * 0.6, r: 0.1, laut: 0.045, tief: 1100 }); });
    },
    // Champagner: Der Tusch der Kapelle – ein neuer Saal, ein neuer Tanz.
    "cha-tusch": (t) => {
      const b = (n, z, h, l) => { ton(note(n), t + z, { typ: "sawtooth", a: 0.012, h, r: 0.1, laut: l, tief: 2600 }); ton(note(n) * 1.005, t + z, { typ: "sawtooth", a: 0.02, h, r: 0.1, laut: l * 0.6, tief: 1800 }); };
      [67, 72, 76].forEach((n) => b(n, 0, 0.05, 0.075)); [69, 72, 77].forEach((n) => b(n, 0.13, 0.03, 0.075)); [72, 76, 79, 84].forEach((n) => b(n, 0.27, 0.24, 0.075));
      rausch(t + 0.27, { dauer: 0.7, typ: "highpass", f: 6500, a: 0.002, r: 0.65, laut: 0.12 });
    },
    // Champagner: Der Charleston stampft – Absatz auf Parkett und kleine Trommel.
    "cha-stampf": (t) => {
      ton(135, t, { f2: 52, gleit: 0.07, a: 0.001, r: 0.12, laut: 0.55 }); rausch(t, { dauer: 0.1, f: 2100, q: 0.6, a: 0.001, r: 0.09, laut: 0.26 }); rausch(t + 0.004, { dauer: 0.02, typ: "highpass", f: 3600, a: 0.001, r: 0.016, laut: 0.18 });
    },
    // Champagner: Das Schiffshorn, tief über dem Wasser.
    "cha-horn": (t) => {
      [[87, 0.2], [130.8, 0.15], [174.6, 0.07]].forEach(([f, l]) => { ton(f, t, { typ: "sawtooth", a: 0.09, h: 0.75, r: 0.55, laut: l, tief: 520 }); ton(f * 1.006, t + 0.02, { typ: "sawtooth", a: 0.12, h: 0.7, r: 0.5, laut: l * 0.7, tief: 380 }); });
      rausch(t, { dauer: 1.2, typ: "lowpass", f: 420, a: 0.1, r: 0.5, laut: 0.1 });
    },
    // Die Abbruchkugel in Mauerwerk: ein kurzer, harter Schlag, darunter ein
    // tiefer Stoss, den man im Bauch spürt, und gleich danach brechen Ziegel.
    // hoehe: tief ist Beton, hoch eine dünne Mauer.
    "abb-stein": (t, o) => {
      const h = Math.max(0.45, Math.min(1.8, Number(o?.hoehe) || 1));
      rausch(t, { dauer: 0.05, typ: "highpass", f: 1800 * h, a: 0.001, r: 0.04, laut: 0.5 });
      ton(118 * h, t, { f2: 34 * h, gleit: 0.16, a: 0.002, h: 0.03, r: 0.34, laut: 0.85 });
      rausch(t, { dauer: 0.34, typ: "lowpass", f: 1500 * h, f2: 240 * h, a: 0.002, r: 0.28, laut: 0.75 });
      for (let i = 0; i < 6; i += 1) { const u = t + 0.045 + i * 0.04 + Math.random() * 0.03; rausch(u, { dauer: 0.05, f: (500 + Math.random() * 1100) * h, q: 3.5, a: 0.001, r: 0.045, laut: 0.42 * (1 - i * 0.12) }); }
    },
    // Die Kugel in ein Riegelhaus: Balken knacken und splittern, hohl und trocken.
    "abb-holz": (t, o) => {
      const h = Math.max(0.5, Math.min(1.9, Number(o?.hoehe) || 1));
      ton(150 * h, t, { f2: 62 * h, gleit: 0.1, a: 0.002, h: 0.01, r: 0.2, laut: 0.6 });
      [310, 470, 730].forEach((f, n) => ton(f * h, t + n * 0.007, { typ: "triangle", f2: f * h * 0.82, gleit: 0.08, a: 0.001, r: 0.09, laut: 0.24 }));
      rausch(t, { dauer: 0.14, f: 900 * h, q: 1.2, a: 0.001, r: 0.12, laut: 0.5 });
      for (let i = 0; i < 7; i += 1) { const u = t + 0.03 + Math.random() * 0.24; rausch(u, { dauer: 0.028, f: (1300 + Math.random() * 1900) * h, q: 5, a: 0.001, r: 0.024, laut: 0.55 }); ton((380 + Math.random() * 420) * h, u, { typ: "triangle", a: 0.001, r: 0.035, laut: 0.16 }); }
    },
    // Eine ganze Glasfront springt: der helle Knall, dann ein Schauer von
    // Scherben, der auf die Strasse prasselt und ausklingelt.
    "abb-glas": (t, o) => {
      const h = Math.max(0.6, Math.min(1.5, Number(o?.hoehe) || 1));
      rausch(t, { dauer: 0.22, typ: "highpass", f: 3000 * h, a: 0.001, r: 0.2, laut: 0.55 });
      ton(170, t, { f2: 60, gleit: 0.1, r: 0.16, laut: 0.3 });
      for (let i = 0; i < 26; i += 1) {
        const k = i / 26, u = t + 0.02 + k * k * 1.05 + Math.random() * 0.05, f = (2100 + Math.random() * 4200) * h;
        ton(f, u, { a: 0.001, r: 0.05 + Math.random() * 0.14, laut: 0.17 * (1 - 0.7 * k) });
        if (i % 3 === 0) rausch(u, { dauer: 0.03, typ: "highpass", f: 4200, a: 0.001, r: 0.028, laut: 0.26 * (1 - 0.7 * k) });
      }
    },
    // Ein Stockwerk schlägt auf dem andern auf: ein tiefes, breites Grollen mit
    // zwei Stössen, das langsam wegrollt.
    "abb-einsturz": (t, o) => {
      const h = Math.max(0.5, Math.min(1.7, Number(o?.hoehe) || 1));
      ton(74 * h, t, { f2: 27 * h, gleit: 0.4, a: 0.004, h: 0.16, r: 1.1, laut: 0.9 });
      ton(58 * h, t + 0.14, { f2: 26 * h, gleit: 0.4, a: 0.006, h: 0.14, r: 1.0, laut: 0.6 });
      rausch(t, { dauer: 1.7, typ: "lowpass", f: 900 * h, f2: 120 * h, a: 0.006, r: 1.25, laut: 0.8 });
      rausch(t + 0.05, { dauer: 1.1, f: 460 * h, f2: 200 * h, q: 0.8, a: 0.03, r: 0.8, laut: 0.45 });
    },
    // Danach prasselt der Schutt: viele Brocken, erst dicht, dann immer
    // spärlicher, kleine hell, grosse dumpf.
    "abb-schutt": (t, o) => {
      const h = Math.max(0.6, Math.min(1.6, Number(o?.hoehe) || 1));
      rausch(t, { dauer: 1.1, f: 1500 * h, f2: 600 * h, q: 0.6, a: 0.05, r: 0.95, laut: 0.14 });
      for (let i = 0; i < 30; i += 1) { const k = i / 30, gross = Math.random() < 0.3; rausch(t + k ** 1.7 * 1.35 + Math.random() * 0.05, { dauer: 0.05, f: (gross ? 340 + Math.random() * 260 : 1100 + Math.random() * 2300) * h, q: gross ? 2.4 : 4, a: 0.001, r: gross ? 0.05 : 0.026, laut: (gross ? 0.6 : 0.42) * (1 - 0.65 * k) }); }
    },
    // Stahlseil unter Zug: Es ächzt in kleinen Rucken, die rasch
    // aufeinanderfolgen. hoehe: kurzes Seil ächzt höher.
    "abb-knarren": (t, o) => {
      const h = Math.max(0.4, Math.min(1.8, Number(o?.hoehe) || 1));
      for (let i = 0; i < 9; i += 1) { const u = t + i * 0.034 + Math.random() * 0.012, f = (240 + 26 * i + Math.random() * 40) * h; ton(f, u, { typ: "sawtooth", f2: f * 1.12, gleit: 0.03, a: 0.003, r: 0.032, laut: 0.2, tief: 1500 * h }); ton(f * 2.42, u, { typ: "triangle", a: 0.002, r: 0.03, laut: 0.1 }); }
    },
    // Ein Klavier fällt vier Stockwerke tief: Der Kasten kracht, und alle
    // Saiten klingen auf einmal, verstimmt, lange nach.
    "abb-klavier": (t) => {
      rausch(t, { dauer: 0.16, typ: "lowpass", f: 1400, f2: 300, a: 0.001, r: 0.14, laut: 0.7 });
      ton(96, t, { f2: 46, gleit: 0.12, r: 0.2, laut: 0.6 });
      [82, 117, 156, 208, 262, 331, 415, 494, 622, 784, 932, 1175].forEach((f, n) => { const g = f * (0.985 + Math.random() * 0.03); ton(g, t + 0.008 * n * Math.random(), { typ: "triangle", a: 0.002, h: 0.12, r: 2.3 - n * 0.09, laut: 0.1 }); ton(g * 2.01, t, { a: 0.001, r: 0.4, laut: 0.035 }); });
    },
    // Stahl auf Stahl: die Kugel am Kran, der Kran an der Mauer. Schief
    // gestimmte Obertöne, die durcheinander ausklingen.
    "abb-blech": (t, o) => {
      const h = Math.max(0.4, Math.min(1.8, Number(o?.hoehe) || 1));
      rausch(t, { dauer: 0.06, typ: "highpass", f: 2000, a: 0.001, r: 0.05, laut: 0.4 });
      [196, 311, 463, 689, 1021, 1487].forEach((f, n) => ton(f * h, t, { typ: n < 2 ? "triangle" : "sine", a: 0.001, h: 0.02, r: 0.95 - n * 0.12, laut: 0.24 - n * 0.03 }));
      ton(90 * h, t, { f2: 40 * h, gleit: 0.1, r: 0.16, laut: 0.5 });
    },
    // Fahnenschwinger: Die Seide schnalzt beim Wurf – ein kurzer, trockener
    // Knall der Luft im Tuch, dann flattert der Saum nach. hoehe: rascher
    // geworfen klingt es heller.
    "fah-schnalz": (t, o) => {
      const h = Math.max(0.5, Math.min(1.7, Number(o?.hoehe) || 1));
      rausch(t, { dauer: 0.05, f: 900 * h, f2: 3400 * h, q: 0.9, a: 0.002, r: 0.03, laut: 0.5 });
      ton(170 * h, t, { f2: 80 * h, gleit: 0.06, r: 0.07, laut: 0.28 });
      for (let i = 0; i < 3; i += 1) rausch(t + 0.055 + i * 0.042, { dauer: 0.035, f: (1500 - i * 220) * h, q: 1.1, a: 0.003, r: 0.022, laut: 0.26 - i * 0.06 });
    },
    // Die Hand schliesst sich um den Stock: satt, hölzern, ein wenig Haut.
    "fah-griff": (t, o) => {
      const h = Math.max(0.6, Math.min(1.6, Number(o?.hoehe) || 1));
      rausch(t, { dauer: 0.022, typ: "lowpass", f: 1500 * h, q: 0.6, a: 0.001, r: 0.015, laut: 0.4 });
      ton(196 * h, t, { f2: 128 * h, gleit: 0.05, r: 0.1, laut: 0.5 });
      ton(530 * h, t, { typ: "triangle", f2: 470 * h, gleit: 0.03, r: 0.045, laut: 0.2 });
    },
    // «Ahh»: Die Leute am Rand staunen – neun Stimmen auf dem offenen A (drei
    // Formanten), hinauf und wieder herunter. hoehe hebt sie.
    "fah-ahh": (t, o) => {
      const h = Math.max(0.7, Math.min(1.4, Number(o?.hoehe) || 1));
      const sum = ctx.createGain(); sum.gain.value = 1;
      for (const [f, q, l] of [[760, 5, 1], [1220, 7, 0.6], [2650, 8, 0.22]]) { const b = filter("bandpass", f * (0.96 + h * 0.04), q), g = ctx.createGain(); g.gain.value = l; sum.connect(b).connect(g).connect(bus); }
      for (let i = 0; i < 9; i += 1) {
        const f = (i % 3 ? 205 : 122) * h * (0.86 + 0.035 * i), s = t + Math.random() * 0.09, q = ctx.createOscillator(), g = ctx.createGain();
        q.type = "sawtooth";
        q.frequency.setValueAtTime(f * 0.92, s); q.frequency.linearRampToValueAtTime(f * 1.14, s + 0.22); q.frequency.linearRampToValueAtTime(f * 0.84, s + 0.85);
        huelle(g, s, 0.11, 0.24, 0.5, 0.13);
        q.connect(g).connect(sum); q.start(s); q.stop(s + 0.95);
      }
      rausch(t, { dauer: 0.7, f: 1200, q: 1.5, a: 0.14, r: 0.45, laut: 0.05 });
    },
    // Das Band reisst: Faden um Faden, rasch hintereinander und heller werdend.
    "fah-riss": (t, o) => {
      const h = Math.max(0.5, Math.min(1.5, Number(o?.hoehe) || 1));
      for (let i = 0; i < 13; i += 1) rausch(t + i * 0.019 + Math.random() * 0.006, { dauer: 0.018, typ: "highpass", f: (900 + i * 170) * h, q: 0.8, a: 0.001, r: 0.014, laut: 0.22 + 0.2 * Math.random() });
      ton(150 * h, t + 0.25, { f2: 74 * h, gleit: 0.1, r: 0.16, laut: 0.3 });
    },
    // Eine Dohle ruft: «kjak», kurz und hell, von oben herab; meist zweimal.
    "fah-dohle": (t, o) => {
      const h = Math.max(0.7, Math.min(1.5, Number(o?.hoehe) || 1)), b = filter("bandpass", 2300 * h, 2.2);
      b.connect(bus);
      [0, 0.17].forEach((s, i) => {
        ton(1500 * h, t + s, { typ: "sawtooth", f2: 860 * h, gleit: 0.08, a: 0.006, r: 0.09, laut: 0.4 - i * 0.12, ziel: b });
        rausch(t + s, { dauer: 0.05, f: 2600 * h, q: 1.4, a: 0.004, r: 0.03, laut: 0.12 });
      });
    },
    // Eine kleine Treichel am Rand: das kurze, herbe Klingen von Blech.
    // hoehe stimmt sie (mit jedem Wurf eine Stufe).
    "fah-treichel": (t, o) => {
      const h = Math.max(0.5, Math.min(2.4, Number(o?.hoehe) || 1));
      [[1, 0.3, 0.5], [1.52, 0.24, 0.34], [2.31, 0.15, 0.2], [3.47, 0.08, 0.12]].forEach(([m, l, r]) => ton(523 * h * m, t, { typ: "triangle", a: 0.001, r, laut: l }));
      rausch(t, { dauer: 0.014, f: 3200, q: 1, a: 0.0006, r: 0.01, laut: 0.2 });
    },
    // «Hopp!» – der zweite Schwinger ruft, bevor er wirft.
    "fah-hopp": (t) => {
      const b = filter("bandpass", 560, 3), c = filter("bandpass", 950, 4); b.connect(bus); c.connect(bus);
      for (const z of [b, c]) { ton(196, t, { typ: "sawtooth", f2: 262, gleit: 0.09, a: 0.02, h: 0.07, r: 0.05, laut: 0.5, ziel: z }); }
      rausch(t, { dauer: 0.04, f: 1500, q: 0.8, a: 0.008, r: 0.025, laut: 0.14 });
      rausch(t + 0.16, { dauer: 0.02, typ: "lowpass", f: 900, a: 0.001, r: 0.015, laut: 0.3 });
    },
    // Die Seide liegt im Gras: ein weicher, breiter Schlag, dann sinkt das Tuch.
    "fah-boden": (t, o) => {
      const h = Math.max(0.6, Math.min(1.6, Number(o?.hoehe) || 1));
      ton(104 * h, t, { f2: 48 * h, gleit: 0.12, r: 0.24, laut: 0.55 });
      rausch(t, { dauer: 0.09, typ: "lowpass", f: 700 * h, a: 0.002, r: 0.07, laut: 0.4 });
      rausch(t + 0.05, { dauer: 0.55, f: 1900 * h, f2: 700 * h, q: 0.7, a: 0.05, r: 0.42, laut: 0.14 });
    },
    // Das Alphorn ruft zum neuen Akt: drei Naturtöne hinauf, der letzte liegt.
    "fah-ruf": (t) => {
      [[3, 0, 0.16], [4, 0.17, 0.16], [5, 0.34, 0.6]].forEach(([n, s, l]) => {
        const f = 58.27 * n;
        ton(f, t + s, { typ: "sawtooth", a: 0.035, h: l, r: 0.2, laut: 0.3, tief: 620 + n * 60 });
        ton(f, t + s, { a: 0.03, h: l, r: 0.24, laut: 0.24 });
      });
    },
    // Hosenlupf: Zwilch spannt sich im Griff – zwei, drei raue Risse kurz
    // nacheinander, darunter ein Knarzen. o.hoehe: wer zupackt.
    "hos-stoff": (t, o) => {
      const h = o.hoehe || 1;
      for (let i = 0; i < 9; i += 1) rausch(t + i * 0.017 + Math.random() * 0.008, { dauer: 0.03, f: (900 + i * 95 + Math.random() * 260) * h, q: 1.1, a: 0.002, r: 0.024, laut: 0.16 + 0.12 * Math.random() });
      rausch(t, { dauer: 0.2, f: 420 * h, f2: 760 * h, q: 1.6, a: 0.03, r: 0.12, laut: 0.16 });
      ton(74 * h, t, { typ: "sawtooth", f2: 108 * h, gleit: 0.17, a: 0.02, r: 0.16, laut: 0.07, tief: 620 });
    },
    // Hosenlupf: Ein schwerer Mann fällt ins Sägemehl – dumpf und weich, dann
    // rieseln die Späne.
    "hos-aufprall": (t) => {
      ton(104, t, { f2: 40, gleit: 0.13, r: 0.3, laut: 0.62 });
      ton(61, t + 0.012, { f2: 34, gleit: 0.2, r: 0.26, laut: 0.34 });
      rausch(t, { dauer: 0.24, typ: "lowpass", f: 900, f2: 150, q: 0.6, a: 0.003, r: 0.19, laut: 0.62 });
      rausch(t + 0.045, { dauer: 0.5, f: 2300, f2: 1100, q: 0.5, a: 0.03, r: 0.42, laut: 0.17 });
      for (let i = 0; i < 9; i += 1) rausch(t + 0.12 + Math.random() * 0.42, { dauer: 0.018, f: 1500 + Math.random() * 1500, q: 1.4, a: 0.001, r: 0.015, laut: 0.08 });
    },
    // Hosenlupf: Er schnaubt durch die Nase, zweimal, bevor er angreift.
    // o.hoehe: tief beim Muni, höher beim Lehrling.
    "hos-schnauben": (t, o) => {
      const h = o.hoehe || 1;
      for (const [d, l, k] of [[0, 0.17, 0.8], [0.25, 0.27, 1]]) {
        rausch(t + d, { dauer: l, f: 620 * h, f2: 330 * h, q: 1.3, a: 0.02, r: l * 0.6, laut: 0.8 * k });
        rausch(t + d, { dauer: l * 0.8, f: 1900 * h, f2: 1200 * h, q: 0.8, a: 0.015, r: l * 0.5, laut: 0.07 * k });
        for (let i = 0; i < 5; i += 1) rausch(t + d + 0.02 + i * l * 0.16, { dauer: 0.022, typ: "lowpass", f: 260 * h, a: 0.003, r: 0.016, laut: 0.3 * k });
      }
    },
    // Hosenlupf: das Keuchen beim Lupf – Stimme und Atem in einem Stoss.
    "hos-keuchen": (t, o) => {
      const h = (o.hoehe || 1) * (0.96 + Math.random() * 0.08), v = ctx.createGain(), a = filter("bandpass", 620 * h, 2.2), b = filter("bandpass", 1080 * h, 3);
      v.connect(a).connect(bus); v.connect(b).connect(bus);
      ton(128 * h, t, { typ: "sawtooth", f2: 92 * h, gleit: 0.24, a: 0.018, h: 0.06, r: 0.19, laut: 0.55, vib: 27, ziel: v });
      rausch(t, { dauer: 0.28, f: 1250 * h, f2: 760 * h, q: 0.9, a: 0.02, r: 0.2, laut: 0.17 });
    },
    // Hosenlupf: ein Jauchzer aus dem Rund – Bruststimme, Kehlkopfschlag
    // hinauf, oben ein kurzes Halten, dann fällt er ab.
    "hos-jauchzer": (t, o) => {
      const h = o.hoehe || 1, v = ctx.createGain(), a = filter("bandpass", 980, 1.1), b = filter("bandpass", 1750, 1.5), lp = filter("lowpass", 3400, 0.5), e = echo(0.23, 0.26);
      v.connect(a).connect(lp); v.connect(b).connect(lp); lp.connect(e);
      for (const [d, f, f2, l, k] of [[0, 392, 440, 0.13, 0.6], [0.15, 784, 740, 0.12, 0.8], [0.29, 494, 523, 0.1, 0.6], [0.41, 988, 1047, 0.3, 1], [0.74, 1047, 620, 0.26, 0.7]]) {
        ton(f * h, t + d, { typ: "triangle", f2: f2 * h, gleit: l * 0.9, a: 0.012, h: l * 0.55, r: l * 0.5, laut: 0.42 * k, vib: 6.2, ziel: v });
        ton(f * h, t + d, { typ: "sawtooth", f2: f2 * h, gleit: l * 0.9, a: 0.012, h: l * 0.5, r: l * 0.45, laut: 0.07 * k, ziel: v });
      }
    },
    // Primadonna: Ein Glas zerspringt – auf seinem Ton (o.note). Zuerst der
    // Knacks, dann die Eigentöne eines Kelchs (1 : 2,3 : 4,2 : 6,6), und
    // hinterher rieseln ein paar Splitter. o.gross: tiefer Bauch, mehr Scherben.
    "pri-klirr": (t, o) => {
      const f = note((Number(o?.note) || 76) + 12), gross = Boolean(o?.gross);
      rausch(t, { dauer: 0.05, typ: "highpass", f: 3800, a: 0.0008, r: 0.045, laut: 0.3 });
      rausch(t + 0.012, { dauer: gross ? 0.32 : 0.18, typ: "bandpass", f: 7200, q: 0.7, a: 0.002, r: gross ? 0.3 : 0.16, laut: 0.16 });
      [[1, 0.2, 0.62], [2.32, 0.1, 0.4], [4.25, 0.06, 0.24], [6.63, 0.035, 0.14]].forEach(([m, l, r]) => { if (f * m < 14000) ton(f * m, t, { a: 0.001, r: r * (gross ? 1.5 : 1), laut: l }); });
      if (gross) ton(f / 2, t, { a: 0.001, r: 0.5, laut: 0.1 });
      const n = gross ? 9 : 5;
      for (let i = 0; i < n; i += 1) ton(2600 + Math.random() * 5200, t + 0.05 + Math.random() * (gross ? 0.42 : 0.24), { a: 0.0006, r: 0.03 + Math.random() * 0.06, laut: 0.028 + Math.random() * 0.03 });
    },
    // Primadonna: Das Orchester zupft mit – Kontrabass, dann der Akkord
    // darüber (o.bass, o.noten: Halbtöne). Kurz und rund, wie Pizzicato.
    "pri-zupf": (t, o) => {
      const b = Number(o?.bass) || 48, l = o?.noten || [60, 64, 67];
      ton(note(b), t, { typ: "triangle", a: 0.003, r: 0.34, laut: 0.34 });
      ton(note(b), t, { typ: "sawtooth", a: 0.002, r: 0.12, laut: 0.1, tief: 520 });
      l.forEach((n, i) => { const s = t + 0.012 + i * 0.011; ton(note(n), s, { typ: "sawtooth", a: 0.002, r: 0.17, laut: 0.055, tief: 1500 }); ton(note(n), s, { typ: "triangle", a: 0.002, r: 0.24, laut: 0.085 }); });
      rausch(t, { dauer: 0.02, f: 900, q: 1.5, a: 0.001, r: 0.016, laut: 0.07 });
    },
    // Primadonna: Ein Seil des Leuchters reisst – ein trockener Knall, die
    // Fasern schnurren davon, die Balken ächzen, alle Kristalle erschrecken.
    "pri-seil": (t) => {
      rausch(t, { dauer: 0.045, typ: "bandpass", f: 1500, q: 0.8, a: 0.0008, r: 0.04, laut: 0.5 });
      ton(210, t, { typ: "triangle", f2: 58, gleit: 0.12, a: 0.001, r: 0.22, laut: 0.45 });
      ton(760, t + 0.03, { typ: "sawtooth", f2: 130, gleit: 0.2, a: 0.004, r: 0.2, laut: 0.08, tief: 1700 });
      ton(96, t + 0.16, { typ: "sawtooth", f2: 74, gleit: 0.3, a: 0.04, h: 0.1, r: 0.24, laut: 0.12, tief: 420, vib: 17 });
      for (let i = 0; i < 12; i += 1) ton(2100 + Math.random() * 3900, t + 0.05 + Math.random() * 0.4, { a: 0.0008, r: 0.09 + Math.random() * 0.12, laut: 0.035 });
    },
    // Primadonna: Der Leuchter kommt. Der Aufschlag, ein Berg von Glas, und
    // das Orchester setzt den Schlussakkord (d-Moll, tief).
    "pri-sturz": (t) => {
      ton(120, t, { f2: 34, gleit: 0.25, a: 0.001, r: 0.55, laut: 0.6 });
      rausch(t, { dauer: 0.16, typ: "lowpass", f: 900, a: 0.001, r: 0.14, laut: 0.45 });
      rausch(t + 0.01, { dauer: 0.75, typ: "highpass", f: 3000, a: 0.002, r: 0.7, laut: 0.26 });
      for (let i = 0; i < 22; i += 1) ton(1500 + Math.random() * 5600, t + Math.random() * 0.8, { a: 0.0008, r: 0.08 + Math.random() * 0.2, laut: 0.045 });
      [38, 45, 50, 53, 57, 62].forEach((n) => ton(note(n), t + 0.34, { typ: "sawtooth", a: 0.015, h: 0.34, r: 0.75, laut: 0.075, tief: 1900 }));
    },
    // Primadonna: Vorsicht, Verbotenes – zwei schnelle, blecherne Schläge auf
    // einem kleinen Triangel, leicht schief.
    "pri-warnung": (t) => { for (const s of [0, 0.11]) { ton(1480, t + s, { typ: "square", a: 0.001, r: 0.07, laut: 0.05, tief: 5200 }); ton(2093, t + s, { a: 0.001, r: 0.16, laut: 0.12 }); ton(3110, t + s, { a: 0.001, r: 0.1, laut: 0.06 }); } },
    // Primadonna: Sie holt Luft – ein rasches, hörbares Schnappen.
    "pri-atem": (t) => { rausch(t, { dauer: 0.26, f: 1100, f2: 2700, q: 1.1, a: 0.14, r: 0.09, laut: 0.2 }); rausch(t, { dauer: 0.24, typ: "highpass", f: 4800, a: 0.12, r: 0.1, laut: 0.05 }); },
    // Primadonna: Die Stimme kippt – der Kiekser, erst hinauf, dann weg.
    "pri-kiekser": (t, o) => { const f = note(Number(o?.note) || 74); ton(f, t, { typ: "sawtooth", f2: f * 1.72, gleit: 0.05, a: 0.004, h: 0.05, r: 0.05, laut: 0.13, tief: 3000 }); ton(f * 0.8, t + 0.12, { typ: "sawtooth", f2: f * 0.42, gleit: 0.18, a: 0.01, h: 0.04, r: 0.14, laut: 0.12, tief: 1500, vib: 23 }); },
    // Primadonna: Der Saal klatscht – viele Hände, erst durcheinander, dann
    // dünner, und zwei rufen «Bravo» (nur die Vokale).
    "pri-applaus": (t) => {
      for (let i = 0; i < 46; i += 1) { const u = Math.random(); rausch(t + 0.05 + u * u * 1.5 + Math.random() * 0.12, { dauer: 0.035, f: 900 + Math.random() * 1500, q: 1.4, a: 0.0015, r: 0.03, laut: 0.1 + 0.16 * (1 - u) }); }
      [[170, 0.22], [214, 0.46]].forEach(([f, s]) => { ton(f, t + s, { typ: "sawtooth", f2: f * 1.22, gleit: 0.12, a: 0.03, h: 0.12, r: 0.05, laut: 0.07, tief: 900 }); ton(f * 1.2, t + s + 0.22, { typ: "sawtooth", f2: f * 0.86, gleit: 0.2, a: 0.02, h: 0.12, r: 0.12, laut: 0.06, tief: 620 }); });
    },
    // Primadonna: Ein Kohlkopf platzt – nasser Knacks, die Blätter flattern.
    "pri-kohl": (t) => { rausch(t, { dauer: 0.07, typ: "lowpass", f: 1300, a: 0.001, r: 0.06, laut: 0.45 }); ton(240, t, { f2: 90, gleit: 0.07, a: 0.001, r: 0.09, laut: 0.35 }); for (let i = 0; i < 5; i += 1) rausch(t + 0.04 + i * 0.035, { dauer: 0.03, f: 2200 - i * 180, q: 2, a: 0.002, r: 0.025, laut: 0.12 }); },
    // Primadonna: Das hohe C hat den ganzen Saal erwischt – alles Glas auf
    // einmal, eine Kaskade von oben nach unten, darunter ein tiefer Atemzug.
    "pri-kaskade": (t) => {
      rausch(t, { dauer: 0.9, typ: "highpass", f: 5200, f2: 2400, a: 0.004, r: 0.8, laut: 0.24 });
      ton(65, t, { a: 0.01, h: 0.1, r: 0.8, laut: 0.4 });
      for (let i = 0; i < 26; i += 1) { const f = note(108 - i * 1.1 + Math.random() * 3); ton(f, t + i * 0.022, { a: 0.0008, r: 0.35, laut: 0.06 }); ton(f * 2.32, t + i * 0.022, { a: 0.0008, r: 0.12, laut: 0.022 }); }
    },
    // Geisselchlöpfer: der Knall. Die Spitze ist schneller als der Schall – ein
    // Schlag von einer Tausendstelsekunde, trocken und scharf, darunter ein
    // kurzer Stoss Luft; dann kommt er von den Hauswänden zurück, jedes Mal
    // anders weit. hoehe: wie schnell die Spitze war (heller, härter).
    "gei-knall": (t, o) => {
      const h = Math.max(0.6, Math.min(1.5, Number(o?.hoehe) || 1));
      rausch(t, { dauer: 0.006, typ: "highpass", f: 1500 * h, a: 0.0003, r: 0.005, laut: 1.5 });
      rausch(t, { dauer: 0.03, f: 2900 * h, q: 0.6, a: 0.0004, r: 0.028, laut: 1.1 });
      ton(1700 * h, t, { typ: "triangle", f2: 260, gleit: 0.012, a: 0.0004, r: 0.02, laut: 0.7 });
      ton(190, t, { f2: 62, gleit: 0.05, a: 0.0006, r: 0.09, laut: 0.4 });
      const w = 0.075 + Math.random() * 0.035;
      [[1, 0.85, 2300], [1.9 + Math.random() * 0.3, 0.6, 1700], [3.1 + Math.random() * 0.5, 0.42, 1200], [4.7 + Math.random() * 0.9, 0.26, 850]].forEach(([m, l, f], i) => {
        rausch(t + w * m, { dauer: 0.03 + 0.03 * i, f: f * h, q: 0.8, a: 0.001 + 0.003 * i, r: 0.028 + 0.028 * i, laut: l });
        rausch(t + w * m + 0.013 + Math.random() * 0.01, { dauer: 0.03 + 0.03 * i, f: f * 0.8, q: 0.7, a: 0.002, r: 0.028 + 0.028 * i, laut: l * 0.5 });
      });
      rausch(t + 0.03, { dauer: 0.8, typ: "lowpass", f: 1300, f2: 420, a: 0.02, r: 0.7, laut: 0.11 });
    },
    // Geisselchlöpfer: der grosse Knall danach – er rollt über das ganze Tal
    // und kommt von den Felsen zurück.
    "gei-doppel": (t) => {
      rausch(t, { dauer: 0.09, f: 1500, q: 0.5, a: 0.0005, r: 0.085, laut: 0.9 });
      ton(120, t, { f2: 34, gleit: 0.22, a: 0.001, r: 0.5, laut: 0.8 });
      rausch(t, { dauer: 0.5, typ: "lowpass", f: 900, f2: 160, a: 0.002, r: 0.45, laut: 0.55 });
      [0.24, 0.43, 0.7, 1.02].forEach((z, i) => { rausch(t + z, { dauer: 0.3, typ: "lowpass", f: 1500 - 300 * i, f2: 260, a: 0.006, r: 0.27, laut: 0.3 - 0.06 * i }); ton(85 - 9 * i, t + z, { f2: 38, gleit: 0.16, a: 0.004, r: 0.24, laut: 0.24 - 0.05 * i }); });
    },
    // Geisselchlöpfer: Die Schnur zischt durch die Luft, bevor es knallt –
    // steigt, wird schmal und reisst ab. hoehe: wie schnell die Hand zieht.
    "gei-zisch": (t, o) => {
      const h = Math.max(0.6, Math.min(1.6, Number(o?.hoehe) || 1));
      rausch(t, { dauer: 0.17, f: 620 * h, f2: 4300 * h, q: 1.7, a: 0.05, r: 0.05, laut: 0.55 });
      rausch(t + 0.02, { dauer: 0.13, typ: "highpass", f: 3000 * h, a: 0.06, r: 0.03, laut: 0.08 });
      rausch(t, { dauer: 0.16, f: 240 * h, f2: 760 * h, q: 1.2, a: 0.04, r: 0.08, laut: 0.3 });
    },
    // Geisselchlöpfer: Ein Geist löst sich auf – ein Seufzer, der in die Höhe
    // verweht, mit zwei hohlen Tönen darin. hoehe steigt mit jedem Geist.
    "gei-geist": (t, o) => {
      const h = Math.max(0.6, Math.min(2, Number(o?.hoehe) || 1));
      ton(392 * h, t, { f2: 784 * h, gleit: 0.3, a: 0.02, h: 0.05, r: 0.3, laut: 0.2, vib: 8 });
      ton(588 * h, t + 0.02, { f2: 1170 * h, gleit: 0.32, a: 0.03, h: 0.03, r: 0.28, laut: 0.09, vib: 6.5 });
      rausch(t, { dauer: 0.42, f: 900 * h, f2: 3600 * h, q: 2.2, a: 0.03, r: 0.34, laut: 0.24 });
    },
    // Geisselchlöpfer: Die Holzmaske birst – ein Riss im trockenen Holz, dann
    // fallen die Späne.
    "gei-maske": (t, o) => {
      const h = Number(o?.hoehe) || 1;
      rausch(t, { dauer: 0.03, f: 1700 * h, q: 0.9, a: 0.0005, r: 0.028, laut: 0.8 });
      ton(310 * h, t, { typ: "triangle", f2: 150 * h, gleit: 0.05, a: 0.001, r: 0.12, laut: 0.55 }); ton(505 * h, t + 0.004, { f2: 270 * h, gleit: 0.04, a: 0.001, r: 0.07, laut: 0.25 });
      for (let i = 0; i < 7; i += 1) { const z = t + 0.05 + Math.random() * 0.3, f = 500 + Math.random() * 900; ton(f * h, z, { typ: "triangle", f2: f * 0.7, gleit: 0.02, a: 0.001, r: 0.03 + Math.random() * 0.03, laut: 0.16 }); rausch(z, { dauer: 0.012, f: 2400, q: 1.5, a: 0.0005, r: 0.01, laut: 0.12 }); }
    },
    // Geisselchlöpfer: Der Schnelle kündigt sich an – ein Pfeifen aus dem
    // Nebel, das näher kommt und kippt, kurz bevor er losfährt.
    "gei-pfiff": (t, o) => {
      const h = Number(o?.hoehe) || 1;
      ton(880 * h, t, { f2: 1480 * h, gleit: 1.0, a: 0.12, h: 0.78, r: 0.16, laut: 0.16, vib: 11 });
      ton(1330 * h, t + 0.1, { f2: 2230 * h, gleit: 0.95, a: 0.2, h: 0.6, r: 0.14, laut: 0.06, vib: 13 });
      rausch(t, { dauer: 1.15, f: 1200 * h, f2: 2600 * h, q: 7, a: 0.3, r: 0.2, laut: 0.3 });
    },
    // Geisselchlöpfer: Einer ist da und bläst – zweimal, das zweite Mal fester.
    "gei-blasen": (t) => {
      rausch(t, { dauer: 0.3, f: 520, f2: 900, q: 1.1, a: 0.07, r: 0.17, laut: 0.4 });
      rausch(t + 0.34, { dauer: 0.42, f: 560, f2: 1350, q: 1.0, a: 0.1, r: 0.2, laut: 0.6 });
      rausch(t + 0.36, { dauer: 0.36, typ: "highpass", f: 3200, a: 0.12, r: 0.18, laut: 0.06 });
    },
    // Geisselchlöpfer: Eine Laterne geht aus – die Flamme flattert, erstickt,
    // und ein tiefer Ton sackt weg.
    "gei-aus": (t) => {
      for (let i = 0; i < 4; i += 1) rausch(t + i * 0.045, { dauer: 0.05, typ: "lowpass", f: 900 - 150 * i, a: 0.004, r: 0.04, laut: 0.5 - 0.09 * i });
      rausch(t + 0.17, { dauer: 0.7, typ: "highpass", f: 4200, a: 0.01, r: 0.62, laut: 0.05 });
      ton(233, t + 0.06, { f2: 110, gleit: 0.5, a: 0.01, h: 0.1, r: 0.6, laut: 0.35 }); ton(277, t + 0.06, { f2: 130, gleit: 0.5, a: 0.01, h: 0.1, r: 0.5, laut: 0.16 });
      ton(70, t + 0.05, { f2: 40, gleit: 0.3, a: 0.004, r: 0.45, laut: 0.45 });
    },
    // Geisselchlöpfer: Eine der drei Treicheln des Wilden Manns – gehämmertes
    // Blech, schräg und breit. hoehe: welche.
    "gei-treichel": (t, o) => {
      const h = Number(o?.hoehe) || 1;
      rausch(t, { dauer: 0.02, f: 1900 * h, q: 0.8, a: 0.0005, r: 0.018, laut: 0.4 });
      [[196, 0.3, 1.3], [287, 0.2, 1.0], [431, 0.22, 0.8], [622, 0.13, 0.55], [877, 0.1, 0.4], [1290, 0.06, 0.25]].forEach(([f, l, r]) => { ton(f * h, t, { a: 0.001, r, laut: l }); ton(f * h * 1.011, t, { a: 0.001, r: r * 0.7, laut: l * 0.5 }); });
      ton(196 * h, t + 0.27, { a: 0.001, r: 0.8, laut: 0.1 }); ton(431 * h, t + 0.27, { a: 0.001, r: 0.4, laut: 0.08 });
    },
    // Geisselchlöpfer: Der Wilde Mann stampft auf – der gefrorene Boden bebt,
    // alle Schellen klirren.
    "gei-stampf": (t, o) => {
      const h = Number(o?.hoehe) || 1;
      ton(88 * h, t, { f2: 30, gleit: 0.18, a: 0.002, r: 0.42, laut: 0.9 }); rausch(t, { dauer: 0.26, typ: "lowpass", f: 420, f2: 120, a: 0.002, r: 0.24, laut: 0.7 });
      for (let i = 0; i < 6; i += 1) { const z = t + 0.03 + Math.random() * 0.22, f = (320 + Math.random() * 700) * h; ton(f, z, { a: 0.001, r: 0.18, laut: 0.07 }); ton(f * 1.47, z, { a: 0.001, r: 0.1, laut: 0.04 }); }
    },
    // Geisselchlöpfer: Kinder mit Räbeliechtli – ein Glöcklein und eine kleine
    // Melodie, wie gesummt.
    "gei-kinder": (t, o) => {
      const h = Number(o?.hoehe) || 1;
      [[76, 0], [74, 0.19], [72, 0.38], [74, 0.57], [76, 0.76], [79, 0.95]].forEach(([n, z]) => { const f = note(n) * h; ton(f, t + z, { typ: "triangle", a: 0.025, h: 0.07, r: 0.13, laut: 0.18, vib: 5 }); ton(f * 2, t + z, { a: 0.002, r: 0.3, laut: 0.06 }); });
    },
    // Geisselchlöpfer: Sie erschrecken – ein Aufschrei, und die Lichter fallen.
    "gei-schreck": (t) => {
      [[1050, 0], [1240, 0.03], [890, 0.05]].forEach(([f, z]) => ton(f, t + z, { typ: "sawtooth", f2: f * 0.55, gleit: 0.4, a: 0.015, h: 0.08, r: 0.28, laut: 0.12, tief: 2600, vib: 9 }));
      rausch(t + 0.02, { dauer: 0.2, f: 2100, q: 1.2, a: 0.01, r: 0.17, laut: 0.22 });
    },
    // Geisselchlöpfer: Der Wilde Mann ist vertrieben – der Nebel fährt auf und
    // eine Laterne findet ihr Licht wieder.
    "gei-vertrieben": (t) => {
      rausch(t, { dauer: 1.1, typ: "lowpass", f: 500, f2: 3800, a: 0.04, r: 0.8, laut: 0.4 }); ton(98, t, { f2: 49, gleit: 0.5, a: 0.004, r: 0.7, laut: 0.45 });
      [[62, 0.1], [69, 0.2], [74, 0.3], [78, 0.4]].forEach(([n, z]) => { ton(note(n), t + z, { a: 0.01, h: 0.1, r: 0.9, laut: 0.13 }); ton(note(n) * 2.01, t + z, { a: 0.004, r: 0.4, laut: 0.05 }); });
    },
    // Geisselchlöpfer: Die letzte Laterne ist aus – alle Masken lachen leise
    // im Dunkeln.
    "gei-ende": (t) => {
      ton(65, t, { f2: 41, gleit: 0.9, a: 0.02, h: 0.4, r: 0.8, laut: 0.45 }); rausch(t, { dauer: 1.3, typ: "lowpass", f: 700, f2: 180, a: 0.1, r: 0.9, laut: 0.25 });
      [0, 0.13, 0.26, 0.41, 0.58].forEach((z, i) => { for (const f of [262, 311, 370]) ton(f * (1 - 0.045 * i), t + 0.12 + z, { typ: "sawtooth", f2: f * (0.82 - 0.045 * i), gleit: 0.08, a: 0.008, r: 0.1, laut: 0.085, tief: 900 }); });
    },
    // Der Wurfarm: Das Holz ächzt (Stoss um Stoss, immer schneller), das
    // Gegengewicht rumpelt. o.hoehe tiefer: Ein ganzer Turm neigt sich.
    "bur-schwung": (t, o = {}) => {
      const h = o.hoehe || 1;
      let s = 0;
      for (let i = 0; i < 13; i += 1) { rausch(t + s, { dauer: 0.03, f: (420 + i * 38) * h, q: 7, a: 0.002, r: 0.026, laut: 1.5 * (0.5 + i / 20) }); s += (0.062 - i * 0.003) / h; }
      ton(150 * h, t, { typ: "sawtooth", f2: 235 * h, gleit: 0.4 / h, a: 0.03, h: 0.2 / h, r: 0.2, laut: 0.07, tief: 900 });
      rausch(t + 0.04, { dauer: 0.5 / h, typ: "lowpass", f: 170, f2: 90, a: 0.1, r: 0.25, laut: 0.75 });
    },
    // Die Schlinge pfeift: erst hell anschwellend, dann der Stein, der davonzieht.
    "bur-schlinge": (t, o = {}) => {
      const h = o.hoehe || 1;
      rausch(t, { dauer: 0.09, f: 900 * h, f2: 3600 * h, q: 3, a: 0.05, r: 0.035, laut: 0.5 });
      rausch(t + 0.05, { dauer: 0.42, f: 3000 * h, f2: 700 * h, q: 2.4, a: 0.02, r: 0.38, laut: 0.4 });
      ton(1500 * h, t + 0.05, { f2: 640 * h, gleit: 0.4, a: 0.03, r: 0.34, laut: 0.035 });
      ton(210, t + 0.02, { typ: "triangle", f2: 95, gleit: 0.08, r: 0.1, laut: 0.3 });
    },
    // Der Stein in der Erde: ein dumpfer Schlag, dann rieselt es.
    "bur-erde": (t, o = {}) => {
      const h = o.hoehe || 1;
      ton(125 * h, t, { f2: 42 * h, gleit: 0.13, r: 0.22, laut: 0.7 });
      rausch(t, { dauer: 0.12, typ: "lowpass", f: 900 * h, f2: 250, a: 0.002, r: 0.1, laut: 0.5 });
      for (let i = 0; i < 6; i += 1) rausch(t + 0.07 + Math.random() * 0.22, { dauer: 0.02, f: 1400 + Math.random() * 1600, q: 3, r: 0.016, laut: 0.09 });
    },
    // Stein auf Holz: es kracht und splittert.
    "bur-holz": (t, o = {}) => {
      const h = o.hoehe || 1;
      ton(260 * h, t, { typ: "triangle", f2: 130 * h, gleit: 0.07, r: 0.13, laut: 0.55 });
      ton(540 * h, t, { f2: 380 * h, gleit: 0.05, r: 0.06, laut: 0.22 });
      rausch(t, { dauer: 0.05, f: 1100 * h, q: 1.6, a: 0.001, r: 0.045, laut: 0.6 });
      for (let i = 0; i < 5; i += 1) rausch(t + 0.03 + i * 0.022 + Math.random() * 0.02, { dauer: 0.018, f: (900 + Math.random() * 1500) * h, q: 6, a: 0.001, r: 0.015, laut: 0.4 - i * 0.05 });
    },
    // Auf der Schale, auf dem Schild: hart und hohl, der Stein springt weg.
    "bur-panzer": (t, o = {}) => {
      const h = o.hoehe || 1;
      for (const [f, r, l] of [[610, 0.16, 0.34], [1010, 0.12, 0.22], [1640, 0.09, 0.15], [2710, 0.05, 0.08]]) ton(f * h, t, { r, laut: l });
      rausch(t, { dauer: 0.025, f: 2400 * h, q: 1.4, a: 0.001, r: 0.022, laut: 0.45 });
      ton(840 * h, t + 0.075, { r: 0.07, laut: 0.1 });
    },
    // Ein getroffener Hase: Er quiekt und fliegt davon.
    "bur-hase": (t, o = {}) => {
      const h = o.hoehe || 1;
      ton(980 * h, t, { typ: "triangle", f2: 2050 * h, gleit: 0.055, a: 0.006, h: 0.03, r: 0.06, laut: 0.3 });
      ton(2050 * h, t + 0.07, { typ: "triangle", f2: 880 * h, gleit: 0.24, a: 0.01, h: 0.05, r: 0.2, laut: 0.24, vib: 26 });
      ton(1960 * h, t, { f2: 4100 * h, gleit: 0.055, a: 0.006, h: 0.03, r: 0.05, laut: 0.06 });
    },
    // Mauerwerk stürzt: Quader um Quader, darunter ein langes Grollen.
    "bur-mauer": (t, o = {}) => {
      const h = o.hoehe || 1;
      rausch(t, { dauer: 1.1, typ: "lowpass", f: 420 * h, f2: 110, a: 0.02, r: 0.85, laut: 0.9 });
      ton(78 * h, t, { f2: 34, gleit: 0.6, a: 0.01, r: 0.75, laut: 0.6 });
      for (let i = 0; i < 13; i += 1) { const s = t + 0.02 + (i / 13) ** 1.3 * 0.85 + Math.random() * 0.05, l = 1 - i / 17, f = (160 + Math.random() * 240) * h; ton(f, s, { typ: "triangle", f2: f * 0.55, gleit: 0.05, r: 0.08, laut: 0.4 * l }); rausch(s, { dauer: 0.04, f: f * 5, q: 1.5, a: 0.001, r: 0.035, laut: 0.4 * l }); }
    },
    // Die eigene Glocke: tief, unrein, lange.
    "bur-glocke": (t) => {
      for (const [k, r, l] of [[0.5, 2.6, 0.2], [1, 2.2, 0.26], [1.19, 1.8, 0.17], [1.51, 1.3, 0.12], [2.02, 1.1, 0.14], [2.74, 0.7, 0.08], [3.76, 0.4, 0.05], [5.1, 0.2, 0.04]]) { ton(330 * k, t, { a: 0.003, r, laut: l }); ton(331.6 * k, t, { a: 0.003, r: r * 0.9, laut: l * 0.5 }); }
      rausch(t, { dauer: 0.03, f: 1800, q: 1.2, a: 0.001, r: 0.028, laut: 0.35 });
    },
    // Die Kuh muht: zwei Formanten, die sich öffnen und schliessen.
    "bur-kuh": (t, o = {}) => {
      const h = o.hoehe || 1, a = ctx.createGain(), f1 = filter("bandpass", 320, 3), f2 = filter("bandpass", 760, 4);
      a.connect(f1).connect(bus); a.connect(f2).connect(bus);
      f1.frequency.setValueAtTime(260, t); f1.frequency.linearRampToValueAtTime(560, t + 0.3); f1.frequency.linearRampToValueAtTime(300, t + 0.85);
      f2.frequency.setValueAtTime(620, t); f2.frequency.linearRampToValueAtTime(1080, t + 0.3); f2.frequency.linearRampToValueAtTime(700, t + 0.85);
      ton(118 * h, t, { typ: "sawtooth", f2: 168 * h, gleit: 0.25, a: 0.07, h: 0.18, r: 0.12, laut: 0.7, ziel: a });
      ton(168 * h, t + 0.25, { typ: "sawtooth", f2: 104 * h, gleit: 0.6, a: 0.06, h: 0.32, r: 0.28, laut: 0.7, vib: 6, ziel: a });
    },
    // Die Seite wendet sich: Pergament ist steif – es knackt, rauscht und legt sich.
    "bur-blatt": (t, o = {}) => {
      const h = o.hoehe || 1;
      rausch(t, { dauer: 0.75, f: 900 * h, f2: 3400 * h, q: 0.8, a: 0.35, r: 0.36, laut: 0.4 });
      for (let i = 0; i < 16; i += 1) rausch(t + 0.03 + i * 0.042 + Math.random() * 0.02, { dauer: 0.022, f: (1500 + Math.random() * 2600) * h, q: 2.2, a: 0.001, r: 0.018, laut: 0.12 + 0.2 * Math.random() });
      rausch(t + 0.78, { dauer: 0.12, typ: "lowpass", f: 1300, f2: 300, a: 0.004, r: 0.1, laut: 0.55 });
    },
    // Das Kuhhorn: Es ruft an, was neu ist.
    "bur-horn": (t, o = {}) => {
      const h = o.hoehe || 1;
      for (const [f, s, d, l] of [[note(55), 0, 0.12, 0.8], [note(62), 0.17, 0.42, 1]]) {
        ton(f * h * 0.97, t + s, { typ: "sawtooth", f2: f * h, gleit: 0.06, a: 0.035, h: d, r: 0.16, laut: 0.3 * l, tief: 950 });
        ton(f * h * 1.004, t + s, { typ: "square", a: 0.05, h: d, r: 0.14, laut: 0.08 * l, tief: 700, vib: 5 });
        rausch(t + s, { dauer: d + 0.15, f: 1300, q: 1, a: 0.03, r: 0.1, laut: 0.05 });
      }
    },
    // Gefahr: Drüben wird gespannt – die Ratsche rattert, der Ton zieht hoch.
    "bur-gefahr": (t, o = {}) => {
      const h = o.hoehe || 1;
      for (let i = 0; i < 15; i += 1) rausch(t + i * (0.075 - i * 0.0016), { dauer: 0.022, f: (1100 + i * 60) * h, q: 5, a: 0.001, r: 0.019, laut: 1.0 + i * 0.05 });
      ton(190 * h, t, { typ: "sawtooth", f2: 420 * h, gleit: 0.95, a: 0.25, h: 0.55, r: 0.2, laut: 0.11, tief: 1400, vib: 11 });
    },
    // Feuer: Es faucht auf und knistert nach.
    "bur-feuer": (t, o = {}) => {
      const h = o.hoehe || 1;
      rausch(t, { dauer: 0.7, f: 260 * h, f2: 950 * h, q: 0.7, a: 0.07, r: 0.5, laut: 0.7 });
      ton(90 * h, t, { f2: 48, gleit: 0.2, r: 0.3, laut: 0.45 });
      for (let i = 0; i < 9; i += 1) rausch(t + 0.1 + Math.random() * 0.6, { dauer: 0.014, f: 2200 + Math.random() * 2600, q: 5, a: 0.001, r: 0.011, laut: 0.28 });
    },
    // Kugellabyrinth: Stahl schlägt an eine Holzleiste – ein harter, heller
    // Kontakt, die Leiste antwortet hohl, und die Kugel selbst singt kurz nach.
    "kgl-klack": (t) => {
      rausch(t, { dauer: 0.008, typ: "highpass", f: 3800, r: 0.012, laut: 0.34 });
      ton(1240, t, { a: 0.001, r: 0.045, laut: 0.34, f2: 1120, gleit: 0.03 });
      ton(705, t, { typ: "triangle", a: 0.001, r: 0.075, laut: 0.4, f2: 640, gleit: 0.05 });
      ton(238, t, { a: 0.002, r: 0.09, laut: 0.34, f2: 190, gleit: 0.06 });
      ton(4720, t, { a: 0.001, r: 0.13, laut: 0.045 });
      ton(6310, t, { a: 0.001, r: 0.09, laut: 0.028 });
    },
    // Glas gegen Stahl: hell, zweimal kurz hintereinander, mit langem Klirren.
    "kgl-murmel": (t) => {
      const e = echo(0.11, 0.2);
      [0, 0.034].forEach((d, i) => {
        const l = i ? 0.5 : 1;
        rausch(t + d, { dauer: 0.004, typ: "highpass", f: 6000, r: 0.008, laut: 0.24 * l });
        [[2310, 0.24, 0.16], [3680, 0.17, 0.11], [5930, 0.1, 0.07], [8100, 0.05, 0.04]].forEach(([f, v, r]) => ton(f * (i ? 1.04 : 1), t + d, { a: 0.001, r, laut: v * l, ziel: i ? e : undefined }));
      });
      ton(420, t, { a: 0.002, r: 0.05, laut: 0.16 });
    },
    // Die Kugel fällt ins Loch: Sie stösst am Rand an, ein hohler Plumps, dann
    // fällt sie lange durchs Räderwerk – das Pfeifen sinkt und wird leiser –,
    // und tief unten trifft sie auf Messing, dreimal, immer ferner.
    "kgl-plumps": (t) => {
      const e = echo(0.23, 0.5);
      rausch(t, { dauer: 0.01, typ: "highpass", f: 3000, r: 0.02, laut: 0.22 });
      ton(610, t, { typ: "triangle", a: 0.001, r: 0.05, laut: 0.26 });
      ton(205, t + 0.05, { a: 0.004, r: 0.28, laut: 0.62, f2: 62, gleit: 0.2 });
      rausch(t + 0.05, { dauer: 0.05, typ: "lowpass", f: 420, r: 0.12, laut: 0.4 });
      ton(980, t + 0.14, { a: 0.12, h: 0.1, r: 0.42, laut: 0.05, f2: 260, gleit: 0.6, ziel: e });
      rausch(t + 0.14, { dauer: 0.5, typ: "bandpass", f: 1500, f2: 380, q: 1.6, a: 0.15, r: 0.2, laut: 0.1, ziel: e });
      [[0.72, 1], [0.95, 0.5], [1.1, 0.28]].forEach(([d, l]) => {
        [[523, 0.2, 0.7], [1397, 0.12, 0.45], [2217, 0.07, 0.3]].forEach(([f, v, r]) => ton(f, t + d, { a: 0.001, r, laut: v * l, ziel: e }));
        rausch(t + d, { dauer: 0.006, typ: "highpass", f: 2600, r: 0.015, laut: 0.16 * l, ziel: e });
      });
    },
    // Ein ganzes Brett reisst aus dem Scharnier: Knall, splitterndes Holz,
    // dann das dumpfe Poltern, mit dem es in die Tiefe geht.
    "kgl-krachen": (t) => {
      const e = echo(0.2, 0.42);
      rausch(t, { dauer: 0.02, typ: "bandpass", f: 1900, q: 0.7, r: 0.06, laut: 0.6 });
      ton(148, t, { typ: "triangle", a: 0.002, r: 0.22, laut: 0.55, f2: 62, gleit: 0.15 });
      for (let i = 0; i < 9; i += 1) { const d = 0.03 + Math.random() * 0.3; rausch(t + d, { dauer: 0.006, typ: "bandpass", f: 900 + Math.random() * 2400, q: 3, r: 0.02 + Math.random() * 0.03, laut: 0.36 * (1 - d * 1.8) }); }
      [[0.42, 1], [0.66, 0.6], [0.84, 0.35]].forEach(([d, l]) => { ton(118, t + d, { typ: "triangle", a: 0.003, r: 0.16, laut: 0.3 * l, f2: 70, gleit: 0.1, ziel: e }); rausch(t + d, { dauer: 0.02, typ: "lowpass", f: 620, r: 0.09, laut: 0.24 * l, ziel: e }); });
    },
    // Am Lochrand: Stahl taumelt auf dem Messingring, die Schläge kommen immer
    // dichter – wie eine Münze, die sich auf dem Tisch ausdreht.
    "kgl-rand": (t) => {
      let d = 0, a = 0.085;
      for (let i = 0; i < 11; i += 1) {
        const l = 0.55 + 0.45 * (i / 10);
        [[1730, 0.16, 0.09], [2920, 0.11, 0.07], [4410, 0.05, 0.05]].forEach(([f, v, r]) => ton(f * (1 + i * 0.012), t + d, { a: 0.001, r, laut: v * l }));
        rausch(t + d, { dauer: 0.003, typ: "highpass", f: 5200, r: 0.006, laut: 0.08 * l });
        d += a; a = Math.max(0.03, a * 0.88);
      }
    },
    // Gerettet: Sie fasst wieder Holz – ein satter Aufsetzer, und der Ring, an
    // dem sie hing, klingt befreit als Quinte nach oben aus.
    "kgl-rettung": (t) => {
      const e = echo(0.16, 0.36);
      ton(210, t, { a: 0.002, r: 0.12, laut: 0.4, f2: 150, gleit: 0.08 });
      rausch(t, { dauer: 0.01, typ: "bandpass", f: 1500, q: 1, r: 0.03, laut: 0.2 });
      [[587, 0, 0.9], [880, 0.075, 1.2], [1174.7, 0.15, 1.5]].forEach(([f, d, r]) => { ton(f, t + d, { a: 0.003, r, laut: 0.2, ziel: e }); ton(f * 2.76, t + d, { a: 0.001, r: r * 0.3, laut: 0.06, ziel: e }); });
    },
    // Der Federbolzen: ein Riegel springt auf, die Spiralfeder schnarrt aus.
    "kgl-feder": (t) => {
      rausch(t, { dauer: 0.008, typ: "highpass", f: 2600, r: 0.02, laut: 0.4 });
      ton(96, t, { a: 0.002, r: 0.12, laut: 0.55, f2: 170, gleit: 0.07 });
      ton(232, t + 0.01, { typ: "sawtooth", a: 0.003, r: 0.42, laut: 0.2, f2: 318, gleit: 0.3, vib: 27, tief: 1900 });
      ton(466, t + 0.01, { a: 0.003, r: 0.34, laut: 0.14, f2: 640, gleit: 0.3, vib: 27 });
      rausch(t + 0.02, { dauer: 0.12, typ: "bandpass", f: 700, f2: 2600, q: 1.2, a: 0.03, r: 0.12, laut: 0.16 });
    },
    // Ein Messingglöckchen, von der Kugel angestossen: der Klöppel, dann ein
    // klarer Ton (o.note) mit den schiefen Obertönen eines kleinen Glöckchens.
    "kgl-glocke": (t, o) => {
      const e = echo(0.19, 0.3), f = note(Number.isFinite(Number(o?.note)) ? Number(o.note) : 84);
      rausch(t, { dauer: 0.003, typ: "highpass", f: 5000, r: 0.006, laut: 0.14 });
      [[1, 0.24, 0.9], [2.74, 0.12, 0.42], [5.18, 0.05, 0.2], [0.5, 0.05, 0.5]].forEach(([k, v, r]) => ton(f * k, t, { a: 0.001, r, laut: v, ziel: e }));
      ton(f * 1.004, t + 0.13, { a: 0.001, r: 0.6, laut: 0.09, ziel: e });
    },
    // Wanderfalke: Er schlägt im Sturz – ein dumpfer Stoss mit der geballten
    // Kralle, darüber ein kurzer Klatsch, dann stiebt die Federwolke.
    // hoehe steigt mit der Serie.
    "wfk-schlag": (t, o) => {
      const h = Math.max(0.6, Math.min(1.6, Number(o?.hoehe) || 1));
      ton(168 * h, t, { f2: 52 * h, gleit: 0.09, a: 0.002, r: 0.17, laut: 0.6 });
      ton(330 * h, t, { typ: "triangle", f2: 150 * h, gleit: 0.05, a: 0.002, r: 0.06, laut: 0.2 });
      rausch(t, { dauer: 0.05, f: 1500 * h, q: 0.9, a: 0.002, r: 0.045, laut: 0.42 });
      rausch(t + 0.03, { dauer: 0.42, f: 3800, f2: 1500, q: 0.7, a: 0.02, r: 0.36, laut: 0.13 });
      for (let i = 0; i < 4; i += 1) rausch(t + 0.09 + i * 0.055, { dauer: 0.04, f: 1900 - i * 190, q: 1.2, a: 0.008, r: 0.028, laut: 0.09 - i * 0.015 });
    },
    // Der Ruf des Wanderfalken: ein rauhes, schnelles «kek-kek-kek-kek».
    "wfk-schrei": (t, o) => {
      const h = Math.max(0.7, Math.min(1.5, Number(o?.hoehe) || 1));
      for (let i = 0; i < 6; i += 1) {
        const s = t + i * 0.112 + (i % 2) * 0.006, l = 0.16 * (i === 0 ? 0.6 : 1 - i * 0.09);
        ton((1650 + 60 * i) * h, s, { typ: "sawtooth", f2: 1230 * h, gleit: 0.07, a: 0.007, h: 0.028, r: 0.035, laut: l, tief: 4300, vib: 60 });
        rausch(s, { dauer: 0.065, f: 2700 * h, q: 2.4, a: 0.006, r: 0.04, laut: l * 0.7 });
      }
    },
    // Er öffnet die Flügel: Der Wind fasst hinein, ein tiefes «Wupp», und die
    // Schwingen flattern kurz. hoehe unter 1: schneller, schwerer.
    "wfk-oeffnen": (t, o) => {
      const h = Math.max(0.6, Math.min(1.4, Number(o?.hoehe) || 1));
      ton(98 * h, t, { f2: 58 * h, gleit: 0.14, a: 0.012, r: 0.2, laut: 0.34 });
      rausch(t, { dauer: 0.34, typ: "lowpass", f: 1500 * h, f2: 330 * h, a: 0.02, r: 0.28, laut: 0.4 });
      for (let i = 0; i < 5; i += 1) rausch(t + 0.05 + i * 0.038, { dauer: 0.032, f: 900 * h + i * 70, q: 1.1, a: 0.006, r: 0.022, laut: 0.16 - i * 0.025 });
    },
    // Der Steinadler von oben: ein heller, gezogener Schrei, zweimal, der
    // zweite tiefer – unverwechselbar anders als der Falke.
    "wfk-adler": (t) => [[0, 2500, 0.42, 0.3], [0.5, 2250, 0.36, 0.24]].forEach(([d, f, l, v]) => {
      ton(f * 0.8, t + d, { typ: "sawtooth", f2: f, gleit: 0.07, a: 0.02, h: 0.05, r: 0.06, laut: v * 0.5, tief: 5200 });
      ton(f, t + d + 0.07, { typ: "sawtooth", f2: f * 0.62, gleit: l, a: 0.02, h: l * 0.45, r: l * 0.5, laut: v * 0.55, tief: 4600, vib: 17 });
      rausch(t + d + 0.05, { dauer: l, f: f * 1.3, f2: f * 0.9, q: 3, a: 0.03, r: l * 0.5, laut: v * 0.45 });
    }),
    // Kuhglocken tief unten auf der Alp: zwei, drei Schläge, blechern und
    // weit weg. hoehe: jede Kuh hat ihre Glocke.
    "wfk-glocken": (t, o) => {
      const h = Math.max(0.6, Math.min(1.6, Number(o?.hoehe) || 1)), n = 2 + Math.floor(Math.random() * 2);
      for (let i = 0; i < n; i += 1) {
        const s = t + i * (0.24 + Math.random() * 0.13), f = 610 * h * (i % 2 ? 1 : 1.012), l = i ? 0.6 + Math.random() * 0.3 : 1;
        [[1, 0.13, 0.5], [1.49, 0.1, 0.36], [2.13, 0.06, 0.24], [2.94, 0.045, 0.16], [4.2, 0.02, 0.08]].forEach(([k, a, r]) => ton(f * k, s, { a: 0.003, r, laut: a * l }));
        rausch(s, { dauer: 0.022, f: 2600 * h, q: 2, a: 0.002, r: 0.018, laut: 0.08 * l });
      }
    },
    // Knapp über dem See: Das Wasser reisst auf und sprüht.
    "wfk-gischt": (t) => {
      rausch(t, { dauer: 0.5, f: 2300, f2: 5200, q: 0.6, a: 0.03, r: 0.4, laut: 0.34 });
      rausch(t, { dauer: 0.22, typ: "lowpass", f: 800, f2: 300, a: 0.01, r: 0.18, laut: 0.22 });
      for (let i = 0; i < 7; i += 1) { const s = t + 0.1 + Math.random() * 0.42; ton(900 + Math.random() * 1500, s, { f2: 1900 + Math.random() * 1400, gleit: 0.03, a: 0.002, r: 0.035, laut: 0.05 }); }
    },
    // Knapp über der Wiese: Die Halme legen sich.
    "wfk-gras": (t) => {
      rausch(t, { dauer: 0.42, f: 3200, f2: 1900, q: 0.8, a: 0.05, r: 0.32, laut: 0.26 });
      for (let i = 0; i < 8; i += 1) rausch(t + i * 0.036 + Math.random() * 0.012, { dauer: 0.022, f: 4200 + Math.random() * 2400, q: 1.6, a: 0.003, r: 0.016, laut: 0.14 });
    },
    // Dicht am Seil der Luftseilbahn vorbei: Es singt, tief und stählern.
    "wfk-seil": (t, o) => {
      const h = Number(o?.hoehe) || 1;
      [[74, 0.2, 0.9], [148.7, 0.13, 0.7], [223.5, 0.07, 0.5], [371, 0.04, 0.35]].forEach(([f, l, r]) => ton(f * h, t, { typ: "sawtooth", a: 0.006, r, laut: l, tief: 900, vib: 7 }));
      rausch(t, { dauer: 0.24, f: 2600 * h, f2: 900 * h, q: 1.6, a: 0.05, r: 0.17, laut: 0.2 });
    },
    // Der Aufwind greift unter die Flügel: warme Luft, die steigt.
    "wfk-auftrieb": (t, o) => {
      const h = Math.max(0.7, Math.min(1.5, Number(o?.hoehe) || 1));
      rausch(t, { dauer: 1.1, f: 260 * h, f2: 1150 * h, q: 1.3, a: 0.3, r: 0.6, laut: 0.4 });
      rausch(t + 0.1, { dauer: 1, f: 620 * h, f2: 2300 * h, q: 2.2, a: 0.35, r: 0.5, laut: 0.12 });
      for (let i = 0; i < 6; i += 1) rausch(t + 0.15 + i * 0.12, { dauer: 0.03, f: 3400 + 260 * i, q: 1.5, a: 0.004, r: 0.02, laut: 0.045 });
    },
    // Wunderkerzen: Eine Perle auf der Linie klingt – ein gläsernes Glöckchen
    // in der Tonhöhe o.note (MIDI). o.hell 1 bis 3: je genauer man fuhr, desto
    // mehr Obertöne schwingen mit und desto länger klingt es nach.
    "wun-ton": (t, o) => {
      const f = note(Number(o?.note) || 72), n = Math.max(1, Math.min(3, Number(o?.hell) || 2));
      ton(f, t, { a: 0.003, r: 0.34 + 0.16 * n, laut: 0.24 });
      ton(f * 2, t, { a: 0.002, r: 0.22 + 0.1 * n, laut: 0.05 * n });
      if (n > 1) { ton(f * 3.01, t, { a: 0.0015, r: 0.16 + 0.05 * n, laut: 0.045 }); ton(f * 4.16, t, { a: 0.001, r: 0.1, laut: 0.03 }); }
      if (n > 2) { ton(f * 5.43, t, { a: 0.001, r: 0.12, laut: 0.024 }); ton(f * 1.003, t, { a: 0.02, r: 0.7, laut: 0.07 }); }
      rausch(t, { dauer: 0.012, typ: "highpass", f: 5000, a: 0.0006, r: 0.01, laut: 0.03 * n });
    },
    // Wunderkerzen: daneben – die Flamme stottert und spuckt.
    "wun-daneben": (t) => { for (let i = 0; i < 4; i += 1) rausch(t + i * 0.035 + Math.random() * 0.02, { dauer: 0.03, f: 900 + Math.random() * 900, q: 1.1, a: 0.001, r: 0.026, laut: 0.3 - 0.05 * i }); ton(150, t, { f2: 90, gleit: 0.08, r: 0.09, laut: 0.16 }); },
    // Wunderkerzen: Gleich wechselt eine Figur – zweimal ein Glas, aufsteigend.
    "wun-ansage": (t, o) => { const h = Number(o?.hoehe) || 1; [[784, 0], [1175, 0.13]].forEach(([f, s]) => { ton(f * h, t + s, { a: 0.003, r: 0.42, laut: 0.2 }); ton(f * h * 2.76, t + s, { a: 0.001, r: 0.14, laut: 0.05 }); }); },
    // Wunderkerzen: 3, 2, 1 – das Uhrwerk der Turmuhr: Zahn, Anker, Holz.
    "wun-tick": (t, o) => { const h = Number(o?.hoehe) || 1; rausch(t, { dauer: 0.012, f: 3400 * h, q: 2.5, a: 0.0006, r: 0.01, laut: 0.4 }); ton(1180 * h, t, { typ: "triangle", a: 0.0008, r: 0.055, laut: 0.22 }); ton(420 * h, t, { a: 0.001, r: 0.08, laut: 0.26 }); },
    // Wunderkerzen: Die Figur verwandelt sich – ein Hauch zieht hinauf, Glut rieselt.
    "wun-wechsel": (t, o) => { const h = Number(o?.hoehe) || 1; rausch(t, { dauer: 0.34, f: 700 * h, f2: 4200 * h, q: 1.1, a: 0.1, r: 0.16, laut: 0.3 }); for (let i = 0; i < 9; i += 1) ton((1800 + Math.random() * 2600) * h, t + 0.12 + Math.random() * 0.26, { a: 0.001, r: 0.06 + Math.random() * 0.06, laut: 0.035 }); },
    // Wunderkerzen: Eine Rakete steigt – der Zündstoss, dann pfeift sie hinauf.
    "wun-rakete": (t, o) => {
      const h = Number(o?.hoehe) || 1;
      rausch(t, { dauer: 0.12, f: 1500, f2: 3800, q: 0.7, a: 0.004, r: 0.1, laut: 0.34 });
      ton(760 * h, t + 0.03, { f2: 2300 * h, gleit: 0.44, a: 0.03, h: 0.26, r: 0.16, laut: 0.13, vib: 21 });
      ton(1530 * h, t + 0.03, { f2: 4550 * h, gleit: 0.44, a: 0.03, h: 0.2, r: 0.16, laut: 0.03 });
      rausch(t + 0.05, { dauer: 0.42, typ: "highpass", f: 3600, a: 0.05, r: 0.2, laut: 0.08 });
    },
    // Wunderkerzen: Sie zerplatzt – der dumpfe Schlag in der Brust, das Echo
    // vom Berg, dann knistert der Goldregen herunter (o.gold: lange und dicht).
    "wun-knall": (t, o) => {
      const h = Number(o?.hoehe) || 1, gold = Boolean(o?.gold);
      ton(128 * h, t, { f2: 38, gleit: 0.2, a: 0.001, r: 0.4, laut: 0.62 });
      rausch(t, { dauer: 0.2, typ: "lowpass", f: 1500 * h, f2: 260, a: 0.001, r: 0.18, laut: 0.55 });
      rausch(t, { dauer: 0.03, f: 2600, q: 0.6, a: 0.0006, r: 0.026, laut: 0.3 });
      rausch(t + 0.3, { dauer: 0.5, typ: "lowpass", f: 380, a: 0.05, r: 0.42, laut: 0.14 });
      const n = gold ? 34 : 15, lang = gold ? 1.25 : 0.62;
      for (let i = 0; i < n; i += 1) { const s = t + 0.12 + lang * Math.random() ** 1.2; rausch(s, { dauer: 0.014, typ: "bandpass", f: 3200 + Math.random() * 4200, q: 1.3, a: 0.0006, r: 0.012, laut: 0.2 * (1 - (s - t) / (lang + 0.6)) }); }
      if (gold) [1047, 1319, 1568, 2093].forEach((f, i) => ton(f, t + 0.06 + i * 0.05, { a: 0.003, r: 0.6, laut: 0.045 }));
    },
    // Wunderkerzen: Feuerwerk über dem Dorf drüben – nur der Bauch des Schlags kommt an.
    "wun-fern": (t, o) => { const h = Number(o?.hoehe) || 1; ton(82 * h, t, { f2: 36, gleit: 0.22, a: 0.006, r: 0.34, laut: 0.4 }); rausch(t, { dauer: 0.4, typ: "lowpass", f: 420 * h, f2: 160, a: 0.01, r: 0.34, laut: 0.34 }); for (let i = 0; i < 5; i += 1) rausch(t + 0.18 + Math.random() * 0.4, { dauer: 0.016, f: 1500 + Math.random() * 900, q: 1, a: 0.001, r: 0.013, laut: 0.06 }); },
    // Wunderkerzen: Die Flamme fällt zusammen – ein absinkendes Zischen, sie spuckt.
    "wun-schwach": (t) => { rausch(t, { dauer: 0.5, f: 5200, f2: 900, q: 0.8, a: 0.01, r: 0.36, laut: 0.4 }); for (let i = 0; i < 5; i += 1) rausch(t + 0.1 + i * 0.075, { dauer: 0.02, f: 1700, q: 1.4, a: 0.001, r: 0.017, laut: 0.26 }); ton(330, t, { typ: "triangle", f2: 208, gleit: 0.4, a: 0.01, r: 0.42, laut: 0.1 }); },
    // Wunderkerzen: Sie fängt Feuer – das Zündholz reisst an, dann sprüht es los.
    "wun-anzuenden": (t, o) => {
      const h = Number(o?.hoehe) || 1;
      rausch(t, { dauer: 0.1, f: 2300 * h, q: 0.7, a: 0.004, r: 0.08, laut: 0.4 });
      rausch(t + 0.05, { dauer: 0.75, typ: "highpass", f: 3000 * h, f2: 6200 * h, a: 0.09, r: 0.5, laut: 0.24 });
      for (let i = 0; i < 20; i += 1) rausch(t + 0.08 + Math.random() * 0.6, { dauer: 0.01, f: 4200 + Math.random() * 4200, q: 1.6, a: 0.0006, r: 0.009, laut: 0.2 });
    },
    // Wunderkerzen: Mitternacht. Das ganze Geläut der Dorfkirche, drei Glocken
    // durcheinander, jede mit den Teiltönen einer Bronzeglocke.
    "wun-glocken": (t) => {
      [[262, 0, 1.02], [330, 0.34, 0.81], [392, 0.62, 0.68]].forEach(([f, ab, alle], g) => {
        for (let i = 0; i < 7 - g * 0; i += 1) {
          const s = t + ab + i * alle, l = (i ? 0.85 : 1) * (1 - i * 0.07);
          [[0.5, 0.09, 1.5], [1, 0.13, 1.3], [1.19, 0.08, 1.0], [1.5, 0.05, 0.8], [2, 0.09, 0.9], [2.51, 0.035, 0.5], [3.01, 0.03, 0.36], [4.1, 0.018, 0.2]].forEach(([k, a, r]) => ton(f * k, s, { a: 0.004, r, laut: a * l }));
          rausch(s, { dauer: 0.02, f: 2100, q: 1.4, a: 0.001, r: 0.016, laut: 0.06 * l });
        }
      });
    },
    // Wunderkerzen: Der Jubel vom Ufer – viele Stimmen, die zugleich hochgehen.
    "wun-jubel": (t) => {
      rausch(t, { dauer: 1.9, f: 720, f2: 980, q: 1.1, a: 0.35, r: 1.1, laut: 0.24 });
      rausch(t, { dauer: 1.7, f: 1500, f2: 1900, q: 1.6, a: 0.3, r: 1.0, laut: 0.12 });
      for (let i = 0; i < 13; i += 1) { const f = 190 + Math.random() * 270, s = t + Math.random() * 0.4; ton(f, s, { typ: "sawtooth", f2: f * (1.25 + Math.random() * 0.4), gleit: 0.35, a: 0.08, h: 0.3 + Math.random() * 0.4, r: 0.5, laut: 0.03, tief: 1100 + Math.random() * 700, vib: 5 + Math.random() * 3 }); }
    },
    // Wunderkerzen: Eine Kerze ist erloschen – sie zischt aus, der Draht knackt
    // beim Abkühlen, und zwei tiefe Töne sinken.
    "wun-ende": (t) => {
      rausch(t, { dauer: 0.95, f: 6200, f2: 700, q: 0.7, a: 0.006, r: 0.75, laut: 0.4 });
      for (let i = 0; i < 6; i += 1) rausch(t + 0.25 + Math.random() * 0.7, { dauer: 0.008, f: 2700 + Math.random() * 1500, q: 3, a: 0.0006, r: 0.007, laut: 0.24 });
      ton(note(57), t + 0.05, { typ: "triangle", a: 0.02, h: 0.12, r: 0.4, laut: 0.16 }); ton(note(50), t + 0.34, { typ: "triangle", a: 0.02, h: 0.2, r: 0.7, laut: 0.2 }); ton(note(38), t + 0.34, { a: 0.02, h: 0.2, r: 0.7, laut: 0.16 });
    },
    // Döner: Gemüse kommt aufs Holzbrett – ein kurzer, trockener Schlag.
    "dnr-aufsbrett": (t, o) => { const h = Number(o?.hoehe) || 1; ton(210 * h, t, { f2: 128 * h, gleit: 0.05, a: 0.001, r: 0.09, laut: 0.5 }); ton(545 * h, t, { typ: "triangle", a: 0.001, r: 0.035, laut: 0.16 }); rausch(t, { dauer: 0.03, f: 1250 * h, q: 0.8, a: 0.0006, r: 0.026, laut: 0.4 }); },
    // Döner: Der Blechdeckel geht vom Behälter – er schabt am Rand und klingt nach.
    "dnr-deckel": (t, o) => { const h = Number(o?.hoehe) || 1; rausch(t, { dauer: 0.12, f: 2600 * h, f2: 5200 * h, q: 1.2, a: 0.02, r: 0.08, laut: 0.24 }); [[1240, 0.11, 0.34], [2015, 0.08, 0.26], [3350, 0.05, 0.18], [4710, 0.03, 0.12]].forEach(([f, l, r]) => ton(f * h, t + 0.1, { a: 0.001, r, laut: l })); rausch(t + 0.1, { dauer: 0.02, f: 3800, q: 0.7, a: 0.0006, r: 0.016, laut: 0.3 }); },
    // Döner: Geht jetzt nicht – zweimal mit dem Knöchel aufs Holz.
    "dnr-nein": (t, o) => { const h = Number(o?.hoehe) || 1; [0, 0.09].forEach((s, i) => { ton((190 - 26 * i) * h, t + s, { f2: 120 * h, gleit: 0.04, a: 0.001, r: 0.07, laut: 0.5 }); rausch(t + s, { dauer: 0.02, f: 820 * h, q: 1, a: 0.0006, r: 0.017, laut: 0.4 }); }); },
    // === Goliath: erzeugte Klänge – Anfang ===
    // === Goliath: erzeugte Klänge – Ende ===
    // === Riss: erzeugte Klänge – Anfang ===
    // === Riss: erzeugte Klänge – Ende ===
    // === Schwarzes Loch: erzeugte Klänge – Anfang ===
    // Schwarzes Loch: Es geht auf – ein tiefer Schlag, und die Luft wird hineingezogen.
    "swl-auf": (t, o) => {
      const h = Number(o?.hoehe) || 1;
      ton(170 * h, t, { f2: 38, gleit: 0.2, a: 0.003, r: 0.36, laut: 0.5 });
      ton(460 * h, t, { typ: "triangle", f2: 84, gleit: 0.26, a: 0.006, r: 0.26, laut: 0.16, tief: 1400 });
      rausch(t, { dauer: 0.24, f: 420, f2: 2700, q: 0.9, a: 0.17, r: 0.05, laut: 0.3 });
    },
    // Eine Wächterdrohne wacht auf: zweimal kurz, trocken, und der Motor zieht an.
    "swl-drohne": (t, o) => {
      const h = Number(o?.hoehe) || 1;
      for (const d of [0, 0.11]) { ton(930 * h, t + d, { typ: "square", f2: 1240 * h, gleit: 0.05, a: 0.002, h: 0.035, r: 0.025, laut: 0.13, tief: 3200 }); ton(1860 * h, t + d, { a: 0.002, h: 0.03, r: 0.03, laut: 0.06 }); }
      ton(110 * h, t + 0.22, { typ: "sawtooth", f2: 260 * h, gleit: 0.3, a: 0.03, h: 0.12, r: 0.18, laut: 0.12, tief: 900 });
    },
    // Der Sturz: Das Schiff wird zum Faden, die Tonhöhe fällt ins Bodenlose;
    // nach gut einer Sekunde schnappt das Loch zu (schwarzes-loch.js, schluss).
    "swl-sturz": (t) => {
      ton(410, t, { f2: 36, gleit: 1.22, a: 0.02, h: 1.0, r: 0.22, laut: 0.3, vib: 9 });
      ton(618, t, { typ: "triangle", f2: 48, gleit: 1.22, a: 0.03, h: 0.95, r: 0.24, laut: 0.12, vib: 6, tief: 2400 });
      rausch(t, { dauer: 1.26, f: 2400, f2: 130, q: 1.3, a: 0.06, r: 0.2, laut: 0.34 });
      for (let i = 0; i < 6; i += 1) { const s = t + 0.08 + i * 0.16 + Math.random() * 0.05, f = 760 / (1 + i * 0.42); ton(f, s, { typ: "sawtooth", f2: f * 0.7, gleit: 0.12, a: 0.004, r: 0.13, laut: 0.06, tief: 1900 }); }
      ton(92, t + 1.26, { f2: 24, gleit: 0.3, a: 0.002, r: 0.62, laut: 0.62 });
      rausch(t + 1.26, { dauer: 0.34, typ: "lowpass", f: 900, f2: 90, a: 0.002, r: 0.3, laut: 0.4 });
    },
    // --- Drehtür ---
    // Ein Schritt im Schnee: dumpf, mit ein paar Körnern darin
    "dtr-schnee": (t, o) => {
      const h = Math.max(0.6, Math.min(1.6, Number(o?.hoehe) || 1));
      rausch(t, { dauer: 0.085, typ: "lowpass", f: 1500 * h, f2: 600 * h, q: 0.7, a: 0.012, r: 0.055, laut: 0.3 });
      for (let i = 0; i < 3; i += 1) rausch(t + 0.012 + Math.random() * 0.045, { dauer: 0.014, f: 2300 * h + Math.random() * 900, q: 2.2, r: 0.011, laut: 0.09 });
    },
    // Ein Absatz auf Marmor: ein trockenes Klacken, das in der Halle kurz nachhallt
    "dtr-marmor": (t, o) => {
      const h = Math.max(0.6, Math.min(1.6, Number(o?.hoehe) || 1));
      rausch(t, { dauer: 0.012, f: 2700 * h, q: 1.6, a: 0.0008, r: 0.01, laut: 0.4 });
      ton(980 * h, t, { a: 0.0008, r: 0.028, laut: 0.12 });
      ton(430 * h, t, { typ: "triangle", f2: 360 * h, gleit: 0.03, a: 0.001, r: 0.04, laut: 0.1 });
      rausch(t + 0.035, { dauer: 0.13, f: 1500 * h, q: 0.8, a: 0.01, r: 0.1, laut: 0.025 });
    },
    // Einer tritt aus der Tür: Die Bürsten am Rahmen lassen ihn los, und ein
    // Hauch Luft geht mit.
    "dtr-gast": (t, o) => {
      const h = Math.max(0.6, Math.min(1.6, Number(o?.hoehe) || 1));
      rausch(t, { dauer: 0.16, f: 700 * h, f2: 2100 * h, q: 0.8, a: 0.05, r: 0.08, laut: 0.24 });
      rausch(t + 0.1, { dauer: 0.05, typ: "highpass", f: 3600, q: 0.6, a: 0.004, r: 0.035, laut: 0.07 });
      ton(300 * h, t + 0.09, { f2: 240 * h, gleit: 0.05, a: 0.006, r: 0.06, laut: 0.1 });
    },
    // Die Tischglocke am Empfang
    "dtr-glocke": (t, o) => {
      const h = Math.max(0.8, Math.min(1.25, Number(o?.hoehe) || 1));
      [[1, 0.16, 0.9], [2.76, 0.07, 0.5], [5.4, 0.035, 0.22], [8.9, 0.015, 0.1]].forEach(([m, laut, r]) => ton(1420 * h * m, t, { a: 0.001, r, laut }));
      rausch(t, { dauer: 0.008, f: 5200, q: 2, a: 0.0005, r: 0.006, laut: 0.12 });
    },
    // Zwei Pelzmäntel stossen zusammen: ein weicher Plumps und «uff»
    "dtr-rempler": (t, o) => {
      const h = Math.max(0.6, Math.min(1.6, Number(o?.hoehe) || 1));
      rausch(t, { dauer: 0.11, typ: "lowpass", f: 900 * h, f2: 300 * h, q: 0.8, a: 0.004, r: 0.08, laut: 0.4 });
      ton(210 * h, t, { f2: 135 * h, gleit: 0.08, a: 0.002, r: 0.09, laut: 0.24 });
      rausch(t + 0.05, { dauer: 0.16, f: 620 * h, f2: 420 * h, q: 3.2, a: 0.03, r: 0.1, laut: 0.3 });
    },
    // === Schwarzes Loch: erzeugte Klänge – Ende ===
    // === Schlafwandler: erzeugte Klänge – Anfang ===
    // Ein Finken setzt auf: weich, mit einem kurzen Schlurfen davor.
    "slw-schritt": (t, o) => { const h = (Number(o?.hoehe) || 1) * (0.94 + Math.random() * 0.12); rausch(t, { dauer: 0.05, f: 2500 * h, f2: 1300 * h, q: 0.8, a: 0.015, r: 0.03, laut: 0.12 }); ton(165 * h, t + 0.03, { f2: 82 * h, gleit: 0.05, a: 0.002, r: 0.07, laut: 0.4 }); rausch(t + 0.03, { dauer: 0.06, typ: "lowpass", f: 950 * h, f2: 320, a: 0.001, r: 0.055, laut: 0.4 }); },
    // Eine Zunge der Spieluhr, o.note ist der Ton (MIDI).
    "slw-spieluhr": (t, o) => { const f = note(Number(o?.note) || 72); ton(f, t, { a: 0.002, r: 0.95, laut: 0.2 }); ton(f * 2.004, t, { a: 0.001, r: 0.42, laut: 0.07 }); ton(f * 5.4, t, { typ: "triangle", a: 0.0006, r: 0.045, laut: 0.045 }); },
    // Holz oder Blech knarrt in den Angeln, immer schneller.
    "slw-knarz": (t, o) => { const h = Number(o?.hoehe) || 1; let s = t; for (let i = 0; i < 10; i += 1) { ton((172 + i * 17) * h, s, { typ: "sawtooth", a: 0.001, r: 0.016, laut: 0.24, tief: 1500 * h }); rausch(s, { dauer: 0.014, f: (880 + i * 70) * h, q: 2.4, a: 0.0008, r: 0.012, laut: 0.3 }); s += 0.024 - i * 0.0012; } },
    // Weggezogen: ein Schaben über den First, dann ist die Stelle frei.
    "slw-weg": (t, o) => { const h = Number(o?.hoehe) || 1; rausch(t, { dauer: 0.12, f: 620 * h, f2: 2300 * h, q: 1.2, a: 0.012, r: 0.05, laut: 0.4 }); ton(410 * h, t + 0.07, { f2: 820 * h, gleit: 0.07, a: 0.002, r: 0.09, laut: 0.26 }); [2180, 3410].forEach((f, i) => ton(f * h, t + 0.01, { a: 0.0006, r: 0.07 - i * 0.02, laut: 0.05 })); },
    // Ein Seil läuft durch die Rolle und zieht etwas hoch.
    "slw-zug": (t, o) => { const h = Number(o?.hoehe) || 1; rausch(t, { dauer: 0.24, f: 700 * h, f2: 2700 * h, q: 1.6, a: 0.02, r: 0.09, laut: 0.34 }); for (let i = 0; i < 7; i += 1) rausch(t + i * 0.028, { dauer: 0.01, f: (1500 + i * 160) * h, q: 3, a: 0.0006, r: 0.009, laut: 0.34 }); ton(980 * h, t + 0.04, { f2: 1620 * h, gleit: 0.17, a: 0.02, h: 0.1, r: 0.06, laut: 0.04 }); },
    // Eine Glocke mit ihren Teiltönen; hoch ist sie der Wecker oder das Tram.
    "slw-glocke": (t, o) => { const f = 392 * (Number(o?.hoehe) || 1); [[0.5, 0.07, 1.3], [1, 0.16, 1.1], [1.19, 0.09, 0.85], [1.5, 0.05, 0.6], [2, 0.1, 0.7], [2.66, 0.05, 0.35], [4.07, 0.03, 0.18]].forEach(([k, a, r]) => ton(f * k, t, { a: 0.002, r: r / Math.max(1, Math.sqrt(f / 500)), laut: a })); rausch(t, { dauer: 0.02, f: 2600, q: 1, a: 0.0006, r: 0.016, laut: 0.12 }); },
    // Ein Knöchel auf Holz: Hier war nichts zu tun.
    "slw-klopf": (t, o) => { const h = Number(o?.hoehe) || 1; ton(250 * h, t, { f2: 165 * h, gleit: 0.03, a: 0.001, r: 0.055, laut: 0.42 }); rausch(t, { dauer: 0.02, f: 1050 * h, q: 1.1, a: 0.0006, r: 0.018, laut: 0.3 }); },
    // === Schlafwandler: erzeugte Klänge – Ende ===
    // === Boxenstopp: erzeugte Klänge – Anfang ===
    // Boxenstopp: Ein Rad geht auf oder ab – dumpfer, federnder Gummi mit
    // einem kurzen Quietschen vorweg. hoehe: tiefer sitzt er auf.
    "bxs-gummi": (t, o) => {
      const h = (Number(o?.hoehe) || 1) * (0.96 + 0.08 * Math.random());
      ton(210 * h, t, { f2: 92 * h, gleit: 0.07, a: 0.002, r: 0.13, laut: 0.5 });
      ton(330 * h, t + 0.045, { typ: "triangle", f2: 190 * h, gleit: 0.05, a: 0.003, r: 0.07, laut: 0.16 });
      rausch(t, { dauer: 0.05, f: 760 * h, q: 1.4, a: 0.001, r: 0.045, laut: 0.4 });
      ton(980 * h, t, { typ: "sawtooth", f2: 1320 * h, gleit: 0.03, a: 0.004, r: 0.03, laut: 0.05, tief: 2600 });
    },
    // Der Schwamm über Glas, Lack oder Nase: nass und kurz. zisch: der
    // Feuerlöscher, breit und lang.
    "bxs-wisch": (t, o) => {
      const h = (Number(o?.hoehe) || 1) * (0.94 + 0.12 * Math.random());
      if (o?.zisch) { rausch(t, { dauer: 0.42, typ: "highpass", f: 2200, f2: 3400, q: 0.5, a: 0.008, r: 0.3, laut: 0.16 }); rausch(t, { dauer: 0.3, f: 620, q: 0.8, a: 0.01, r: 0.2, laut: 0.14 }); return; }
      rausch(t, { dauer: 0.15, f: 1150 * h, f2: 2500 * h, q: 1.3, a: 0.02, r: 0.09, laut: 0.5 });
      ton(720 * h, t + 0.015, { f2: 1080 * h, gleit: 0.08, a: 0.012, r: 0.06, laut: 0.07 });
    },
    // Ein Reifen platzt: ein trockener Knall, dann zischt die Luft weg.
    "bxs-platzt": (t, o) => {
      const h = Number(o?.hoehe) || 1;
      rausch(t, { dauer: 0.07, typ: "lowpass", f: 5200 * h, f2: 700, q: 0.6, a: 0.0006, r: 0.06, laut: 0.95 });
      ton(260 * h, t, { f2: 62, gleit: 0.06, a: 0.0008, r: 0.13, laut: 0.6 });
      rausch(t + 0.05, { dauer: 0.7, f: 3800 * h, f2: 900, q: 1.6, a: 0.02, r: 0.5, laut: 0.24 });
    },
    // === Boxenstopp: erzeugte Klänge – Ende ===
    // === Rückstoss: erzeugte Klänge – Anfang ===
    // Der Schuss: ein kurzer Bauchschlag, die Luft hinterher. Er kommt zweimal je Sekunde.
    "rks-schuss": (t, o) => { const h = (Number(o?.hoehe) || 1) * (0.97 + Math.random() * 0.06); ton(168 * h, t, { f2: 46 * h, gleit: 0.09, a: 0.001, r: 0.15, laut: 0.62 }); rausch(t, { dauer: 0.03, typ: "lowpass", f: 2600 * h, f2: 900, a: 0.0006, r: 0.026, laut: 0.5 }); rausch(t + 0.015, { dauer: 0.17, typ: "lowpass", f: 760 * h, f2: 170, q: 0.7, a: 0.004, r: 0.13, laut: 0.4 }); },
    // Ballone platzen, o.n nacheinander: trocken, mit einem Stück Gummi darin.
    "rks-platz": (t, o) => { const h = Number(o?.hoehe) || 1, n = Math.min(5, Math.max(1, Number(o?.n) || 1)); for (let i = 0; i < n; i += 1) { const s = t + i * 0.042, k = h * (1 - i * 0.05), l = 1 / Math.sqrt(1 + i * 0.6); rausch(s, { dauer: 0.035, f: 1500 * k, f2: 700 * k, q: 0.7, a: 0.0006, r: 0.03, laut: 0.62 * l }); ton(390 * k, s, { f2: 150 * k, gleit: 0.045, a: 0.0008, r: 0.06, laut: 0.4 * l }); } },
    // Mehrere auf einmal: zwei Hörner, mit jedem Ballon ein Schritt höher.
    "rks-reihe": (t, o) => { const m = 48 + [0, 0, 2, 5, 7, 9, 12, 14][Math.min(7, Math.max(1, Number(o?.n) || 2))]; [[0, 0], [7, 0.075], [12, 0.15]].slice(0, (Number(o?.n) || 2) > 2 ? 3 : 2).forEach(([d, s]) => { ton(note(m + d), t + s, { typ: "sawtooth", a: 0.012, h: 0.05, r: 0.17, laut: 0.17, tief: 900 }); ton(note(m + d), t + s, { typ: "triangle", a: 0.008, h: 0.05, r: 0.2, laut: 0.24 }); }); },
    // Nichts mehr drin: Der Hahn schlägt auf Blech.
    "rks-leer": (t) => { ton(330, t, { typ: "square", f2: 210, gleit: 0.02, a: 0.0006, r: 0.03, laut: 0.16, tief: 1300 }); rausch(t, { dauer: 0.016, f: 1700, q: 2, a: 0.0006, r: 0.013, laut: 0.4 }); ton(240, t + 0.06, { typ: "square", f2: 170, gleit: 0.02, a: 0.0006, r: 0.035, laut: 0.12, tief: 1000 }); rausch(t + 0.06, { dauer: 0.014, f: 1200, q: 2, a: 0.0006, r: 0.012, laut: 0.28 }); },
    // Ein Rabe ruft, zweimal und heiser.
    "rks-rabe": (t, o) => { const h = Number(o?.hoehe) || 1; [0, 0.2].forEach((s, i) => { ton((345 - i * 20) * h, t + s, { typ: "sawtooth", f2: 238 * h, gleit: 0.13, a: 0.012, h: 0.05, r: 0.075, laut: 0.3, tief: 1500 * h, vib: 38 }); rausch(t + s, { dauer: 0.15, f: 980 * h, f2: 700 * h, q: 1.8, a: 0.015, r: 0.07, laut: 0.3 }); }); },
    // Getroffen: Federn stieben, ein dumpfer Schlag.
    "rks-federn": (t) => { ton(190, t, { f2: 80, gleit: 0.07, a: 0.001, r: 0.1, laut: 0.45 }); for (let i = 0; i < 6; i += 1) rausch(t + 0.02 + i * 0.038, { dauer: 0.032, f: 1150 - i * 90, q: 1.1, a: 0.004, r: 0.026, laut: 0.34 * (1 - i / 8) }); },
    // Ein Satellit funkt: zwei tiefe Töne wie aus einem alten Radio.
    "rks-funk": (t, o) => { const h = Number(o?.hoehe) || 1; [[293, 0], [392, 0.09], [293, 0.18]].forEach(([f, s]) => ton(f * h, t + s, { typ: "square", a: 0.004, h: 0.045, r: 0.03, laut: 0.13, tief: 900 })); rausch(t, { dauer: 0.26, f: 1500, q: 0.6, a: 0.01, r: 0.05, laut: 0.05 }); },
    // Blech zerknautscht.
    "rks-blech": (t) => { [[212, 0.2], [317, 0.16], [498, 0.1], [731, 0.06]].forEach(([f, l], i) => ton(f, t + i * 0.004, { typ: "triangle", f2: f * 0.86, gleit: 0.16, a: 0.0008, r: 0.26 - i * 0.04, laut: l })); rausch(t, { dauer: 0.12, f: 1300, f2: 520, q: 0.8, a: 0.0008, r: 0.1, laut: 0.42 }); },
    // In die Wolkenwand: weich zurückgeworfen.
    "rks-rand": (t, o) => { const h = Number(o?.hoehe) || 1; rausch(t, { dauer: 0.16, typ: "lowpass", f: 620 * h, f2: 210, a: 0.006, r: 0.12, laut: 0.5 }); ton(150 * h, t, { f2: 96 * h, gleit: 0.08, a: 0.003, r: 0.1, laut: 0.3 }); },
    // Eine Wolke lädt sich auf, 1,1 Sekunden lang bis zum Blitz.
    "rks-laden": (t) => { ton(62, t, { typ: "sawtooth", f2: 148, gleit: 1.08, a: 0.5, h: 0.5, r: 0.08, laut: 0.24, tief: 620, vib: 17 }); for (let i = 0; i < 11; i += 1) rausch(t + 1.08 * Math.sqrt(i / 11), { dauer: 0.018, f: 1500 + 500 * Math.random(), q: 1.5, a: 0.0006, r: 0.015, laut: 0.12 + i * 0.025 }); },
    // Eine neue Gegend: drei Hornstösse.
    "rks-gegend": (t) => [[55, 0, 0.07], [60, 0.13, 0.07], [64, 0.26, 0.26]].forEach(([m, s, h]) => { ton(note(m), t + s, { typ: "sawtooth", a: 0.02, h, r: 0.2, laut: 0.15, tief: 1000 }); ton(note(m - 12), t + s, { typ: "triangle", a: 0.02, h, r: 0.24, laut: 0.24 }); }),
    // Sie fällt aus dem Bild: ein Pfeifen, das in die Tiefe geht.
    "rks-fall": (t) => { ton(560, t, { f2: 150, gleit: 0.32, a: 0.01, h: 0.2, r: 0.12, laut: 0.3 }); rausch(t, { dauer: 0.34, f: 700, f2: 260, q: 0.8, a: 0.05, r: 0.1, laut: 0.2 }); },
    // Aufgeschlagen: Es rumst, und Blech scheppert nach.
    "rks-ende": (t, o) => { const h = Number(o?.hoehe) || 1; ton(118 * h, t, { f2: 38 * h, gleit: 0.14, a: 0.001, r: 0.3, laut: 0.62 }); rausch(t, { dauer: 0.24, typ: "lowpass", f: 1100 * h, f2: 160, a: 0.001, r: 0.2, laut: 0.5 }); [0.17, 0.3, 0.39].forEach((s, i) => { ton((410 - i * 40) * h, t + s, { typ: "triangle", f2: 300 * h, gleit: 0.05, a: 0.0008, r: 0.08, laut: 0.16 / (1 + i * 0.5) }); rausch(t + s, { dauer: 0.03, f: 1250 * h, q: 1.4, a: 0.0006, r: 0.026, laut: 0.24 / (1 + i * 0.6) }); }); },
    // === Rückstoss: erzeugte Klänge – Ende ===
    // === Lavaflucht: erzeugte Klänge – Anfang ===
    // Die Lava schwappt über den Helm: ein dicker Blubb, dann zischt die Lampe aus.
    "lvf-ende": (t, o) => {
      const h = Number(o?.hoehe) || 1; ton(150 * h, t, { f2: 48 * h, gleit: 0.24, a: 0.004, r: 0.34, laut: 0.62 }); rausch(t, { dauer: 0.5, typ: "lowpass", f: 1100 * h, f2: 150, a: 0.004, r: 0.36, laut: 0.5 });
      [0.3, 0.46, 0.66].forEach((s, i) => ton((120 - i * 14) * h, t + s, { f2: (210 - i * 20) * h, gleit: 0.07, a: 0.006, r: 0.08, laut: 0.3 - i * 0.06 })); rausch(t + 0.95, { dauer: 0.42, typ: "highpass", f: 2600, f2: 1500, q: 0.5, a: 0.01, r: 0.34, laut: 0.12 });
    },
    // Der Vulkan bricht aus: ein tiefer Schlag, danach rollt es nach.
    "lvf-ausbruch": (t) => { ton(74, t, { f2: 30, gleit: 0.5, a: 0.003, r: 0.9, laut: 0.8 }); rausch(t, { dauer: 1.5, typ: "lowpass", f: 900, f2: 90, a: 0.006, r: 1.1, laut: 0.7 }); [0.32, 0.58, 0.9].forEach((s, i) => { ton(58 - i * 6, t + s, { f2: 28, gleit: 0.2, a: 0.004, r: 0.3, laut: 0.4 - i * 0.08 }); rausch(t + s, { dauer: 0.3, typ: "lowpass", f: 480 - i * 90, f2: 100, a: 0.004, r: 0.22, laut: 0.3 }); }); },
    // Ein Klumpen Gold fällt in die Tasche: schwer und warm. hoehe steigt, wenn es Schlag auf Schlag geht.
    "lvf-gold": (t, o) => { const h = Number(o?.hoehe) || 1; ton(196 * h, t, { f2: 165 * h, gleit: 0.05, a: 0.001, r: 0.11, laut: 0.42 }); [[523, 0.17, 0.26], [784, 0.12, 0.22], [1318, 0.05, 0.12]].forEach(([f, l, r]) => ton(f * h, t + 0.035, { a: 0.0015, r, laut: l })); rausch(t, { dauer: 0.03, f: 1300 * h, q: 0.9, a: 0.0006, r: 0.026, laut: 0.24 }); },
    // Ein Edelstein: derselbe Griff, dazu klingt er nach.
    "lvf-edelstein": (t, o) => { const h = Number(o?.hoehe) || 1; ton(220 * h, t, { f2: 176 * h, gleit: 0.05, a: 0.001, r: 0.1, laut: 0.36 }); [[659, 0, 0.15, 0.5], [988, 0.06, 0.13, 0.55], [1319, 0.12, 0.09, 0.6]].forEach(([f, s, l, r]) => { ton(f * h, t + s, { a: 0.002, r, laut: l }); ton(f * 2.01 * h, t + s, { a: 0.001, r: r * 0.4, laut: l * 0.25 }); }); },
    // Wasser trifft Lava
    "lvf-zisch": (t, o) => { const h = Number(o?.hoehe) || 1; rausch(t, { dauer: 0.62, typ: "highpass", f: 1500 * h, f2: 3000 * h, q: 0.4, a: 0.012, r: 0.5, laut: 0.24 }); rausch(t, { dauer: 0.4, f: 520 * h, f2: 260 * h, q: 0.8, a: 0.008, r: 0.3, laut: 0.32 }); for (let i = 0; i < 4; i += 1) ton((150 + Math.random() * 70) * h, t + 0.05 + i * 0.08, { f2: 240 * h, gleit: 0.03, a: 0.002, r: 0.04, laut: 0.14 }); },
    // Gold, das in der Lava vergeht
    "lvf-schmilzt": (t, o) => { const h = Number(o?.hoehe) || 1; ton(330 * h, t, { f2: 120 * h, gleit: 0.3, a: 0.01, r: 0.2, laut: 0.24 }); rausch(t, { dauer: 0.25, f: 700 * h, f2: 300 * h, q: 1, a: 0.01, r: 0.2, laut: 0.2 }); },
    // Gas geht hoch
    "lvf-knall": (t) => { rausch(t, { dauer: 0.12, typ: "lowpass", f: 4200, f2: 500, q: 0.5, a: 0.0006, r: 0.11, laut: 0.9 }); ton(120, t, { f2: 34, gleit: 0.16, a: 0.001, r: 0.4, laut: 0.85 }); rausch(t + 0.06, { dauer: 0.8, typ: "lowpass", f: 700, f2: 120, a: 0.01, r: 0.65, laut: 0.45 }); },
    // Ein Brocken verliert den Halt: Steinchen rieseln.
    "lvf-wackelt": (t, o) => { const h = Number(o?.hoehe) || 1; for (let i = 0; i < 7; i += 1) { const s = i * 0.055 + Math.random() * 0.02; rausch(t + s, { dauer: 0.03, f: (620 + Math.random() * 500) * h, q: 1.6, a: 0.0008, r: 0.026, laut: 0.4 }); ton((150 + Math.random() * 50) * h, t + s, { a: 0.001, r: 0.03, laut: 0.2 }); } },
    // … und schlägt auf.
    "lvf-brocken": (t, o) => { const h = Number(o?.hoehe) || 1; ton(105 * h, t, { f2: 42 * h, gleit: 0.1, a: 0.001, r: 0.24, laut: 0.8 }); rausch(t, { dauer: 0.16, typ: "lowpass", f: 1500 * h, f2: 240, a: 0.0008, r: 0.14, laut: 0.55 }); [0.09, 0.15, 0.23].forEach((s) => rausch(t + s, { dauer: 0.03, f: (700 + Math.random() * 500) * h, q: 1.4, a: 0.001, r: 0.028, laut: 0.22 })); },
    // Eine neue Schicht: zwei tiefe, weiche Töne
    "lvf-schicht": (t) => { [[98, 0], [147, 0.13]].forEach(([f, s]) => { ton(f, t + s, { a: 0.02, h: 0.05, r: 0.55, laut: 0.34 }); ton(f * 2, t + s, { typ: "triangle", a: 0.02, r: 0.3, laut: 0.08, tief: 700 }); }); },
    // === Lavaflucht: erzeugte Klänge – Ende ===
    // === Loch in der Wand: erzeugte Klänge – Anfang ===
    // Ein Ärmel schlägt an: Stoff und ein dumpfer Tupf. hoehe: Arme höher als Beine.
    "liw-glied": (t, o) => { const h = (Number(o?.hoehe) || 1) * (0.97 + Math.random() * 0.06); ton(176 * h, t, { f2: 104 * h, gleit: 0.05, a: 0.002, r: 0.075, laut: 0.5 }); rausch(t, { dauer: 0.05, f: 900 * h, f2: 420 * h, q: 0.8, a: 0.003, r: 0.04, laut: 0.3 }); },
    // Es passt: Ein Riegel fällt, und die Wand nimmt Anlauf.
    "liw-passt": (t, o) => { const h = Number(o?.hoehe) || 1; ton(118 * h, t, { f2: 62 * h, gleit: 0.09, a: 0.002, r: 0.2, laut: 0.62 }); ton(294 * h, t + 0.004, { typ: "triangle", f2: 262 * h, gleit: 0.05, a: 0.002, r: 0.1, laut: 0.2 }); rausch(t, { dauer: 0.03, f: 1300 * h, q: 1.4, a: 0.001, r: 0.026, laut: 0.4 }); rausch(t + 0.05, { dauer: 0.26, typ: "lowpass", f: 240, f2: 900, q: 0.7, a: 0.14, r: 0.08, laut: 0.24 }); },
    // Durch: Die Wand saust links und rechts vorbei.
    "liw-durch": (t) => { rausch(t, { dauer: 0.3, f: 1250, f2: 240, q: 0.8, a: 0.018, r: 0.22, laut: 0.55 }); ton(150, t, { f2: 58, gleit: 0.2, a: 0.01, r: 0.18, laut: 0.3 }); },
    // Die Wand klappt um: Scharnier, Schwung, Anschlag.
    "liw-klapp": (t) => { for (let i = 0; i < 4; i += 1) ton(190 + i * 26, t + i * 0.022, { typ: "sawtooth", a: 0.001, r: 0.018, laut: 0.16, tief: 1100 }); rausch(t + 0.04, { dauer: 0.22, f: 320, f2: 980, q: 0.8, a: 0.1, r: 0.08, laut: 0.4 }); ton(132, t + 0.27, { f2: 70, gleit: 0.07, a: 0.002, r: 0.14, laut: 0.6 }); rausch(t + 0.27, { dauer: 0.04, f: 780, q: 1, a: 0.001, r: 0.035, laut: 0.5 }); },
    // Ein Schlag auf die tiefe Trommel
    "liw-trommel": (t, o) => { const h = Number(o?.hoehe) || 1; ton(104 * h, t, { f2: 60 * h, gleit: 0.08, a: 0.002, r: 0.17, laut: 0.7 }); rausch(t, { dauer: 0.03, typ: "lowpass", f: 620, a: 0.001, r: 0.028, laut: 0.3 }); },
    // Der Wagen rollt an.
    "liw-rollen": (t) => { rausch(t, { dauer: 0.5, typ: "lowpass", f: 190, f2: 330, q: 0.8, a: 0.12, r: 0.26, laut: 0.6 }); for (let i = 0; i < 5; i += 1) ton(92 + i * 5, t + 0.05 + i * (0.09 - i * 0.008), { f2: 58, gleit: 0.03, a: 0.002, r: 0.04, laut: 0.24 }); },
    // Schwerer Samt läuft über die Stange.
    "liw-vorhang": (t) => { rausch(t + 0.08, { dauer: 0.42, f: 520, f2: 1500, q: 0.6, a: 0.12, r: 0.18, laut: 0.4 }); for (let i = 0; i < 9; i += 1) rausch(t + 0.1 + i * 0.03, { dauer: 0.012, f: 1500 + i * 60, q: 2.2, a: 0.0008, r: 0.01, laut: 0.12 }); ton(96, t + 0.44, { f2: 60, gleit: 0.06, a: 0.003, r: 0.12, laut: 0.4 }); },
    // Ein kurzer Tusch der Studiokapelle: Posaunen und Pauke
    "liw-tusch": (t) => { [[0, [98, 147, 196], 0.12], [0.17, [98, 147, 196], 0.1], [0.34, [131, 165, 196, 262], 0.42]].forEach(([s, l, lang]) => { l.forEach((f) => ton(f, t + s, { typ: "sawtooth", a: 0.018, h: lang * 0.55, r: lang * 0.5, laut: 0.1, tief: 900, vib: lang > 0.3 ? 5 : 0 })); ton(l[0] / 2 * 1.02, t + s, { f2: l[0] / 2, gleit: 0.06, a: 0.002, r: 0.2, laut: 0.34 }); }); },
    // Platt an der Wand: Körper, Brett und ein Knacks
    "liw-aufprall": (t) => { ton(126, t, { f2: 40, gleit: 0.14, a: 0.0015, r: 0.34, laut: 0.9 }); rausch(t, { dauer: 0.16, typ: "lowpass", f: 1500, f2: 260, q: 0.7, a: 0.001, r: 0.13, laut: 0.7 }); [310, 236, 402].forEach((f, i) => ton(f, t + 0.006 + i * 0.02, { typ: "triangle", f2: f * 0.8, gleit: 0.05, a: 0.001, r: 0.07, laut: 0.2 })); rausch(t + 0.11, { dauer: 0.05, f: 900, q: 1.6, a: 0.001, r: 0.045, laut: 0.24 }); },
    // Er rutscht am Brett hinunter: Gummi auf Lack, immer tiefer.
    "liw-rutsch": (t) => { ton(330, t, { typ: "sawtooth", f2: 150, gleit: 0.42, a: 0.03, h: 0.28, r: 0.12, laut: 0.12, tief: 1000, vib: 21 }); rausch(t, { dauer: 0.44, f: 640, f2: 330, q: 1.8, a: 0.04, r: 0.12, laut: 0.28 }); },
    // Er taucht auf und prustet.
    "liw-prusten": (t) => { for (let i = 0; i < 7; i += 1) rausch(t + i * 0.034, { dauer: 0.03, f: 700 + Math.random() * 500, q: 1.1, a: 0.004, r: 0.022, laut: 0.4 - i * 0.03 }); ton(150, t, { typ: "sawtooth", f2: 118, gleit: 0.2, a: 0.02, h: 0.12, r: 0.1, laut: 0.1, tief: 620, vib: 24 }); },
    // === Loch in der Wand: erzeugte Klänge – Ende ===
    // === Nicht blinzeln: erzeugte Klänge – Anfang ===
    // Nicht blinzeln: Ein Steinfuss schabt im Dunkeln über den Boden und setzt auf.
    "nbl-schritt": (t, o) => { const h = (Number(o?.hoehe) || 1) * (0.93 + Math.random() * 0.14); rausch(t, { dauer: 0.13, f: 420 * h, f2: 230 * h, q: 1.6, a: 0.03, r: 0.05, laut: 0.5 }); ton(88 * h, t + 0.1, { f2: 52 * h, gleit: 0.06, a: 0.002, r: 0.1, laut: 0.5 }); rausch(t + 0.1, { dauer: 0.04, typ: "lowpass", f: 700 * h, r: 0.035, laut: 0.3 }); },
    // Eine Rüstung: Blech auf Blech, dumpf, mit einem kurzen Nachscheppern.
    "nbl-blech": (t, o) => { const h = (Number(o?.hoehe) || 1) * (0.95 + Math.random() * 0.1); [0, 0.07, 0.12].forEach((v, i) => { [310, 467, 725].forEach((f, k) => ton(f * h * (1 + i * 0.06), t + v, { typ: "triangle", a: 0.001, r: 0.11 - k * 0.025, laut: (0.16 - k * 0.04) * (1 - i * 0.28) })); rausch(t + v, { dauer: 0.05, f: 1150 * h, q: 1.4, a: 0.001, r: 0.045, laut: 0.24 * (1 - i * 0.3) }); }); ton(96 * h, t, { f2: 58, gleit: 0.06, r: 0.12, laut: 0.35 }); },
    // Knochen klappern aneinander, hohl und trocken.
    "nbl-knochen": (t, o) => { const h = (Number(o?.hoehe) || 1) * (0.95 + Math.random() * 0.1); let s = t; for (let i = 0; i < 6; i += 1) { ton((290 + ((i * 97) % 170)) * h, s, { f2: 190 * h, gleit: 0.02, a: 0.001, r: 0.045, laut: 0.36 - i * 0.03 }); rausch(s, { dauer: 0.018, f: 900 * h, q: 3, a: 0.0008, r: 0.015, laut: 0.26 }); s += 0.034 + ((i * 7) % 5) * 0.006; } },
    // Sand rieselt zusammen oder wieder auf.
    "nbl-sand": (t, o) => { const h = Number(o?.hoehe) || 1; rausch(t, { dauer: 0.5, f: 1500 * h, f2: 620 * h, q: 0.7, a: 0.03, r: 0.32, laut: 0.4 }); rausch(t + 0.02, { dauer: 0.22, typ: "lowpass", f: 420 * h, r: 0.16, laut: 0.35 }); },
    // Ein Riss springt durch den Stein.
    "nbl-riss": (t) => { const h = 0.85 + Math.random() * 0.4; rausch(t, { dauer: 0.03, f: 1300 * h, q: 2.2, a: 0.0008, r: 0.026, laut: 0.5 }); ton(230 * h, t, { f2: 120 * h, gleit: 0.02, a: 0.001, r: 0.035, laut: 0.3 }); },
    // Sie zerfällt: ein dumpfer Schlag, dann poltern die Brocken.
    "nbl-brocken": (t, o) => { const h = (Number(o?.hoehe) || 1) * (0.94 + Math.random() * 0.12); ton(120 * h, t, { f2: 44, gleit: 0.14, a: 0.001, r: 0.2, laut: 0.6 }); rausch(t, { dauer: 0.3, typ: "lowpass", f: 1500 * h, f2: 260, a: 0.002, r: 0.22, laut: 0.55 }); [0.07, 0.13, 0.2, 0.29].forEach((v, i) => { ton((190 - i * 22) * h, t + v, { f2: 80, gleit: 0.03, a: 0.001, r: 0.05, laut: 0.24 - i * 0.04 }); rausch(t + v, { dauer: 0.03, f: 700 * h, q: 1.6, a: 0.001, r: 0.025, laut: 0.2 - i * 0.03 }); }); },
    // Die Standuhr schlägt die Stunde, tief und lang.
    "nbl-glocke": (t) => { [[0.5, 0.16, 1.7], [1, 0.26, 1.5], [1.19, 0.14, 1.1], [1.5, 0.07, 0.8], [2, 0.1, 0.8], [2.74, 0.04, 0.35]].forEach(([k, a, r]) => ton(147 * k, t, { a: 0.003, r, laut: a })); rausch(t, { dauer: 0.03, f: 900, q: 1, a: 0.001, r: 0.025, laut: 0.2 }); },
    // Donner: ein Schlag und ein langes Rollen.
    "nbl-donner": (t, o) => { const h = Number(o?.hoehe) || 1; rausch(t, { dauer: 0.16, typ: "lowpass", f: 2600 * h, f2: 500, a: 0.002, r: 0.13, laut: 0.55 }); rausch(t + 0.04, { dauer: 1.5, typ: "lowpass", f: 320 * h, f2: 90, q: 0.8, a: 0.05, r: 1.1, laut: 0.8 }); ton(62 * h, t + 0.02, { f2: 34, gleit: 0.7, a: 0.02, h: 0.2, r: 0.8, laut: 0.45 }); },
    // Der Wackelkontakt: ein paar Mal Brummen, dann ein Klick.
    "nbl-lampe": (t, o) => { const h = Number(o?.hoehe) || 1; [0, 0.14, 0.22, 0.4].forEach((v, i) => ton(100 * h, t + v, { typ: "sawtooth", a: 0.004, h: 0.03 + i * 0.01, r: 0.03, laut: 0.22, tief: 900 })); rausch(t, { dauer: 0.02, f: 1600 * h, q: 2, a: 0.001, r: 0.016, laut: 0.4 }); rausch(t + 0.4, { dauer: 0.02, f: 1200 * h, q: 2, a: 0.001, r: 0.016, laut: 0.4 }); },
    // Der Morgen: ein warmer, tiefer Akkord, der aufgeht.
    "nbl-morgen": (t) => { [43, 50, 55, 59, 62].forEach((n, i) => ton(note(n), t + i * 0.16, { typ: "triangle", a: 0.25, h: 0.5, r: 1.3, laut: 0.17, tief: 1100 })); },
    // Schluss: ein Tippen auf der Schulter, der Schreck, und die Lampe fällt hin.
    "nbl-ende": (t) => { ton(170, t, { f2: 90, gleit: 0.04, a: 0.001, r: 0.08, laut: 0.5 }); ton(240, t + 0.1, { typ: "sawtooth", f2: 410, gleit: 0.09, a: 0.01, h: 0.06, r: 0.12, laut: 0.13, tief: 1000 }); [0.92, 1.06, 1.15].forEach((v, i) => { ton(300 - i * 40, t + v, { typ: "triangle", f2: 150, gleit: 0.03, a: 0.001, r: 0.07, laut: 0.4 - i * 0.12 }); rausch(t + v, { dauer: 0.035, f: 900, q: 1.5, a: 0.001, r: 0.03, laut: 0.34 - i * 0.1 }); }); rausch(t + 1.18, { dauer: 0.02, f: 1500, q: 2, a: 0.001, r: 0.016, laut: 0.3 }); },
    // === Nicht blinzeln: erzeugte Klänge – Ende ===
    // === Ringkuh: erzeugte Klänge – Anfang ===
    // Ringkuh: Sie stürmt los – zwei schwere Hufe und Erde, die wegfliegt.
    "rku-los": (t, o) => { const h = Number(o?.hoehe) || 1; [0, 0.075].forEach((d, i) => ton((104 - i * 14) * h, t + d, { f2: 46, gleit: 0.06, a: 0.002, r: 0.1, laut: 0.55 - i * 0.12 })); rausch(t, { dauer: 0.19, typ: "lowpass", f: 760 * h, f2: 240, a: 0.004, r: 0.15, laut: 0.42 }); },
    // Ringkuh: Körper gegen Körper, dumpf, und die Hörner klacken aneinander.
    "rku-stoss": (t, o) => {
      const h = Number(o?.hoehe) || 1;
      ton(126 * h, t, { f2: 40, gleit: 0.1, a: 0.001, r: 0.22, laut: 0.9 }); rausch(t, { dauer: 0.16, typ: "lowpass", f: 820 * h, f2: 180, a: 0.001, r: 0.13, laut: 0.6 });
      ton(540 * h, t, { typ: "triangle", f2: 430 * h, gleit: 0.02, a: 0.001, r: 0.035, laut: 0.24 }); rausch(t + 0.004, { dauer: 0.014, f: 1250 * h, q: 2.2, a: 0.001, r: 0.02, laut: 0.4 });
    },
    // Ringkuh: Der Konter – Horn auf Horn im vollen Lauf, der Boden bebt nach.
    "rku-konter": (t) => {
      const e = echo(0.13, 0.22);
      ton(150, t, { f2: 32, gleit: 0.17, a: 0.001, r: 0.42, laut: 1 }); ton(66, t + 0.03, { f2: 34, gleit: 0.3, a: 0.01, r: 0.5, laut: 0.55 }); rausch(t, { dauer: 0.34, typ: "lowpass", f: 1500, f2: 140, a: 0.001, r: 0.3, laut: 0.75 });
      [0, 0.035].forEach((d, i) => { ton((470 - i * 90), t + d, { typ: "triangle", f2: 330 - i * 60, gleit: 0.03, a: 0.001, r: 0.07, laut: 0.4 - i * 0.12, ziel: e }); rausch(t + d, { dauer: 0.016, f: 980 - i * 200, q: 1.8, a: 0.001, r: 0.03, laut: 0.6 - i * 0.2, ziel: e }); });
    },
    // Ringkuh: Ein Huf scharrt, dreimal, immer entschlossener.
    "rku-scharr": (t, o) => { const h = Number(o?.hoehe) || 1; [0, 0.2, 0.38].forEach((d, i) => { rausch(t + d, { dauer: 0.14, f: (430 + i * 60) * h, f2: (820 + i * 90) * h, q: 0.9, a: 0.03, r: 0.09, laut: 0.4 + i * 0.12 }); ton(74 * h, t + d, { f2: 52, gleit: 0.05, a: 0.004, r: 0.07, laut: 0.3 }); }); },
    // Ringkuh: Sie schnaubt und stürmt – Luft durch die Nüstern, dann Hufe.
    "rku-sturm": (t, o) => { const h = Number(o?.hoehe) || 1; rausch(t, { dauer: 0.17, f: 620 * h, f2: 330 * h, q: 1.1, a: 0.012, r: 0.13, laut: 0.7 }); [0.05, 0.12, 0.18, 0.235].forEach((d, i) => { ton((92 + i * 6) * h, t + d, { f2: 44, gleit: 0.05, a: 0.002, r: 0.075, laut: 0.4 + i * 0.05 }); rausch(t + d, { dauer: 0.05, typ: "lowpass", f: 520, r: 0.04, laut: 0.22 }); }); },
    // Ringkuh: ein empörtes Muhen; hoehe: je Kuh eine andere Stimme.
    "rku-muh": (t, o) => {
      const h = (Number(o?.hoehe) || 1) * (0.96 + Math.random() * 0.08), a = ctx.createGain(), f1 = filter("bandpass", 260, 2.6), f2 = filter("bandpass", 640, 3.4); a.connect(f1).connect(bus); a.connect(f2).connect(bus);
      f1.frequency.setValueAtTime(230, t); f1.frequency.linearRampToValueAtTime(480, t + 0.2); f1.frequency.linearRampToValueAtTime(270, t + 0.6); f2.frequency.setValueAtTime(560, t); f2.frequency.linearRampToValueAtTime(930, t + 0.2); f2.frequency.linearRampToValueAtTime(600, t + 0.6);
      ton(98 * h, t, { typ: "sawtooth", f2: 142 * h, gleit: 0.18, a: 0.05, h: 0.1, r: 0.12, laut: 0.8, ziel: a }); ton(142 * h, t + 0.17, { typ: "sawtooth", f2: 84 * h, gleit: 0.42, a: 0.05, h: 0.2, r: 0.24, laut: 0.8, vib: 6, ziel: a });
    },
    // Ringkuh: in den Heuhaufen – ein weicher Plumps, das Stroh raschelt.
    "rku-plumps": (t, o) => { const h = Number(o?.hoehe) || 1; ton(96 * h, t, { f2: 38, gleit: 0.12, a: 0.003, r: 0.24, laut: 0.8 }); rausch(t, { dauer: 0.24, typ: "lowpass", f: 620, f2: 170, a: 0.003, r: 0.2, laut: 0.45 }); for (let i = 0; i < 6; i += 1) rausch(t + 0.02 + i * 0.045 + Math.random() * 0.03, { dauer: 0.05, f: 1700 + Math.random() * 900, q: 0.8, a: 0.01, r: 0.035, laut: 0.13 }); },
    // Ringkuh: in den Matsch oder in den Brunnen.
    "rku-platsch": (t, o) => { const h = Number(o?.hoehe) || 1; ton(130 * h, t, { f2: 46, gleit: 0.12, a: 0.002, r: 0.2, laut: 0.7 }); rausch(t, { dauer: 0.36, f: 1150 * h, f2: 330, q: 0.6, a: 0.004, r: 0.3, laut: 0.8 }); [0.14, 0.21, 0.31].forEach((d, i) => ton((300 + i * 70) * h, t + d, { f2: (430 + i * 90) * h, gleit: 0.05, a: 0.004, r: 0.05, laut: 0.12 })); },
    // Ringkuh: eine Kuhglocke, geschmiedet, zweimal angeschlagen; hoehe: wie gross sie ist.
    "rku-glocke": (t, o) => { const h = Number(o?.hoehe) || 1; [[0, 1], [0.19, 0.55]].forEach(([d, l]) => { rausch(t + d, { dauer: 0.012, f: 1300 * h, q: 0.9, a: 0.0005, r: 0.014, laut: 0.25 * l }); [[262, 0.26, 0.42], [391, 0.22, 0.34], [548, 0.16, 0.26], [811, 0.08, 0.16]].forEach(([f, v, r]) => { ton(f * h, t + d, { a: 0.001, r, laut: v * l }); ton(f * h * 1.013, t + d, { a: 0.001, r: r * 0.7, laut: v * l * 0.45 }); }); }); },
    // Ringkuh: die Treichel der Königin, gross und langsam.
    "rku-treichel": (t) => { [[0, 1], [0.42, 0.8], [0.84, 0.5]].forEach(([d, l]) => { rausch(t + d, { dauer: 0.02, f: 760, q: 0.8, a: 0.0005, r: 0.02, laut: 0.4 * l }); ton(74, t + d, { f2: 52, gleit: 0.1, a: 0.002, r: 0.2, laut: 0.35 * l }); [[139, 0.34, 0.9], [207, 0.24, 0.7], [309, 0.2, 0.5], [447, 0.12, 0.34], [662, 0.06, 0.2]].forEach(([f, v, r]) => { ton(f, t + d, { a: 0.001, r, laut: v * l }); ton(f * 1.011, t + d, { a: 0.001, r: r * 0.7, laut: v * l * 0.5 }); }); }); },
    // Ringkuh: Der Boden reisst – Knacken in der Erde, darunter ein Grollen.
    "rku-riss": (t) => { ton(62, t, { typ: "triangle", f2: 44, gleit: 0.4, a: 0.05, h: 0.12, r: 0.3, laut: 0.4 }); for (let i = 0; i < 8; i += 1) rausch(t + i * 0.055 + Math.random() * 0.03, { dauer: 0.016, f: 520 + Math.random() * 800, q: 2.4, a: 0.001, r: 0.022, laut: 0.5 * (0.6 + Math.random() * 0.5) }); },
    // Ringkuh: Ein Stück Kante rutscht ab und klatscht unten auf.
    "rku-bruch": (t) => { rausch(t, { dauer: 0.62, typ: "lowpass", f: 900, f2: 160, a: 0.03, r: 0.45, laut: 0.75 }); ton(84, t, { f2: 34, gleit: 0.3, a: 0.004, r: 0.45, laut: 0.7 }); [0.2, 0.31, 0.45].forEach((d, i) => ton(110 - i * 16, t + d, { f2: 48, gleit: 0.06, a: 0.002, r: 0.1, laut: 0.4 - i * 0.08 })); },
    // Ringkuh: Kopf gegen Laternenpfahl – hohles Holz, die Laterne scheppert.
    "rku-pfahl": (t) => { ton(196, t, { typ: "triangle", f2: 138, gleit: 0.05, a: 0.001, r: 0.16, laut: 0.7 }); ton(92, t, { f2: 52, gleit: 0.08, a: 0.002, r: 0.16, laut: 0.55 }); rausch(t, { dauer: 0.03, f: 760, q: 1.4, a: 0.001, r: 0.04, laut: 0.5 }); [0.05, 0.11, 0.18].forEach((d, i) => { ton(690 - i * 40, t + d, { a: 0.001, r: 0.06, laut: 0.07 }); rausch(t + d, { dauer: 0.012, f: 1500, q: 3, r: 0.015, laut: 0.13 }); }); },
    // Ringkuh: Die Königin ist ausser Atem.
    "rku-schnauf": (t) => { [0, 0.42, 0.84].forEach((d, i) => { rausch(t + d, { dauer: 0.24, f: 480, f2: 300, q: 0.9, a: 0.06, r: 0.15, laut: 0.55 - i * 0.1 }); rausch(t + d + 0.22, { dauer: 0.16, f: 330, f2: 560, q: 1.2, a: 0.06, r: 0.08, laut: 0.26 - i * 0.05 }); }); },
    // Ringkuh: ein Satz zur Seite.
    "rku-hopp": (t) => { rausch(t, { dauer: 0.13, f: 420, f2: 860, q: 0.8, a: 0.02, r: 0.09, laut: 0.36 }); [0.24, 0.29].forEach((d) => ton(98, t + d, { f2: 48, gleit: 0.05, a: 0.002, r: 0.08, laut: 0.42 })); },
    // Ringkuh: Meine Kuh ist draussen – ein langes, gekränktes Muhen, das absinkt.
    "rku-ende": (t) => {
      const a = ctx.createGain(), f1 = filter("bandpass", 240, 2.4), f2 = filter("bandpass", 600, 3); a.connect(f1).connect(bus); a.connect(f2).connect(bus);
      f1.frequency.setValueAtTime(420, t); f1.frequency.linearRampToValueAtTime(210, t + 1.1); f2.frequency.setValueAtTime(820, t); f2.frequency.linearRampToValueAtTime(470, t + 1.1);
      ton(132, t, { typ: "sawtooth", f2: 92, gleit: 0.5, a: 0.06, h: 0.34, r: 0.2, laut: 0.8, vib: 5, ziel: a }); ton(94, t + 0.42, { typ: "sawtooth", f2: 58, gleit: 0.7, a: 0.08, h: 0.3, r: 0.42, laut: 0.8, vib: 4, ziel: a });
    },
    // === Ringkuh: erzeugte Klänge – Ende ===
    // === Kantönligeist: erzeugte Klänge – Anfang ===
    // Über die Grenze: Das Band spult sich mit einem weichen Zupf ab.
    "kge-hinaus": (t, o) => { const h = (Number(o?.hoehe) || 1) * (0.96 + Math.random() * 0.08); ton(196 * h, t, { typ: "triangle", f2: 220 * h, gleit: 0.05, a: 0.002, r: 0.1, laut: 0.22 }); rausch(t, { dauer: 0.12, f: 480 * h, f2: 1150 * h, q: 1.1, a: 0.02, r: 0.07, laut: 0.16 }); },
    // Land geholt: ein satter Stempel, dann klappt Papier um
    "kge-nimm": (t, o) => {
      const h = Math.max(0.6, Math.min(1.5, Number(o?.hoehe) || 1));
      ton(150 * h, t, { f2: 58 * h, gleit: 0.07, a: 0.002, r: 0.16, laut: 0.55 }); rausch(t, { dauer: 0.07, typ: "lowpass", f: 900 * h, f2: 260, a: 0.001, r: 0.06, laut: 0.4 });
      for (let i = 0; i < 4; i += 1) rausch(t + 0.05 + i * 0.03 + Math.random() * 0.012, { dauer: 0.04, f: (1500 - i * 190) * h, q: 1.3, a: 0.006, r: 0.03, laut: 0.12 - i * 0.02 });
    },
    // Ein ganzer Kanton: zwei tiefe Marschtöne, die Trommel und ein Fahnentuch
    "kge-kanton": (t) => {
      [[196, 0], [262, 0.17]].forEach(([f, d]) => { ton(f, t + d, { typ: "sawtooth", tief: 900, a: 0.018, h: 0.07, r: 0.2, laut: 0.2 }); ton(f / 2, t + d, { typ: "triangle", a: 0.012, h: 0.07, r: 0.2, laut: 0.22 }); rausch(t + d, { dauer: 0.06, typ: "lowpass", f: 700, f2: 240, a: 0.001, r: 0.05, laut: 0.3 }); });
      for (let i = 0; i < 3; i += 1) rausch(t + 0.3 + i * 0.075, { dauer: 0.07, f: 520 + i * 60, q: 0.9, a: 0.02, r: 0.045, laut: 0.12 });
    },
    // Ein Geist ist draussen: Das Band reisst, und ihm geht die Luft aus.
    "kge-raus": (t, o) => {
      const h = (Number(o?.hoehe) || 1) * (0.95 + Math.random() * 0.1); for (let i = 0; i < 4; i += 1) rausch(t + i * 0.022, { dauer: 0.026, f: (900 + i * 260) * h, q: 1.4, a: 0.001, r: 0.02, laut: 0.3 });
      ton(250 * h, t + 0.09, { typ: "triangle", f2: 88 * h, gleit: 0.3, a: 0.01, h: 0.1, r: 0.2, laut: 0.26, vib: 9 }); rausch(t + 0.09, { dauer: 0.36, typ: "lowpass", f: 1100 * h, f2: 260, a: 0.02, r: 0.22, laut: 0.24 });
    },
    // Einer nimmt dich aufs Korn: ein kurzes, tiefes Horn
    "kge-wut": (t, o) => { const h = Number(o?.hoehe) || 1; [[110, 0, 0.07], [131, 0.12, 0.13]].forEach(([f, d, lang]) => { ton(f * h, t + d, { typ: "sawtooth", tief: 620, a: 0.012, h: lang, r: 0.08, laut: 0.3 }); ton(f * 1.5 * h, t + d, { typ: "triangle", a: 0.012, h: lang, r: 0.08, laut: 0.1 }); }); },
    // Ein neuer Kanton rückt aus: das Alphorn von weitem, zwei Töne
    "kge-ruf": (t) => { [[175, 0, 0.16], [233, 0.24, 0.3]].forEach(([f, d, lang]) => { ton(f, t + d, { typ: "triangle", a: 0.05, h: lang, r: 0.22, laut: 0.24, vib: 2 }); ton(f * 2, t + d, { a: 0.07, h: lang, r: 0.18, laut: 0.05 }); }); },
    // Fondue: Es blubbert, und die Fäden ziehen.
    "kge-fondue": (t) => { [[130, 0], [160, 0.09], [120, 0.17], [185, 0.27], [145, 0.36]].forEach(([f, d]) => ton(f, t + d, { f2: f * 2.1, gleit: 0.06, a: 0.006, r: 0.06, laut: 0.4 })); rausch(t + 0.1, { dauer: 0.42, typ: "lowpass", f: 420, f2: 210, a: 0.08, r: 0.24, laut: 0.2 }); },
    // Föhn: ein warmer Stoss Wind
    "kge-foehn": (t) => { rausch(t, { dauer: 0.75, f: 260, f2: 900, q: 0.9, a: 0.2, r: 0.4, laut: 0.4 }); rausch(t + 0.12, { dauer: 0.6, typ: "lowpass", f: 320, f2: 700, a: 0.16, r: 0.36, laut: 0.24 }); ton(131, t, { typ: "triangle", f2: 196, gleit: 0.5, a: 0.12, h: 0.2, r: 0.35, laut: 0.12 }); },
    // Die ganze Schweiz: Trommel und vier Töne hinauf, alles tief gehalten
    "kge-stufe": (t) => { [[131, 0, 0.1], [165, 0.18, 0.1], [196, 0.36, 0.1], [262, 0.54, 0.42]].forEach(([f, d, lang]) => { ton(f, t + d, { typ: "sawtooth", tief: 950, a: 0.016, h: lang, r: 0.2, laut: 0.2 }); ton(f * 1.5, t + d, { typ: "triangle", a: 0.016, h: lang, r: 0.2, laut: 0.1 }); ton(f / 2, t + d, { typ: "triangle", a: 0.012, h: lang, r: 0.2, laut: 0.2 }); rausch(t + d, { dauer: 0.07, typ: "lowpass", f: 620, f2: 200, a: 0.001, r: 0.06, laut: 0.34 }); }); },
    // Aus: Das eigene Band reisst, und das Horn sackt ab.
    "kge-ende": (t) => { for (let i = 0; i < 6; i += 1) rausch(t + i * 0.026, { dauer: 0.03, f: 700 + i * 210, q: 1.3, a: 0.001, r: 0.024, laut: 0.34 }); ton(196, t + 0.2, { typ: "sawtooth", tief: 700, f2: 175, gleit: 0.1, a: 0.015, h: 0.1, r: 0.1, laut: 0.24 }); ton(165, t + 0.44, { typ: "sawtooth", tief: 600, f2: 78, gleit: 0.5, a: 0.015, h: 0.24, r: 0.34, laut: 0.28 }); ton(82, t + 0.44, { typ: "triangle", f2: 45, gleit: 0.5, a: 0.015, h: 0.2, r: 0.3, laut: 0.24 }); },
    // Kein Land mehr: Der Koffer schnappt zu, zwei müde Töne
    "kge-land": (t) => { rausch(t, { dauer: 0.05, typ: "lowpass", f: 1300, f2: 400, a: 0.001, r: 0.04, laut: 0.45 }); ton(120, t, { f2: 60, gleit: 0.06, a: 0.002, r: 0.12, laut: 0.4 }); rausch(t + 0.13, { dauer: 0.03, f: 1400, q: 2, a: 0.001, r: 0.025, laut: 0.24 }); [[175, 0.34, 0.16], [131, 0.62, 0.3]].forEach(([f, d, lang]) => ton(f, t + d, { typ: "triangle", f2: f * 0.94, gleit: lang + 0.1, a: 0.03, h: lang, r: 0.24, laut: 0.3 })); },
    // === Kantönligeist: erzeugte Klänge – Ende ===
    // === Lasso: erzeugte Klänge – Anfang ===
    // Das Seil fliegt: ein Hauch, der anschwillt und weg ist.
    "las-wurf": (t, o) => { const h = Number(o?.hoehe) || 1; rausch(t, { dauer: 0.16, f: 420 * h, f2: 980 * h, q: 1.1, a: 0.05, r: 0.1, laut: 0.3 }); },
    // Zugezogen: Der Hanf läuft durch die Öse, dann ein dumpfer Ruck.
    "las-fang": (t, o) => { const h = Number(o?.hoehe) || 1; rausch(t, { dauer: 0.12, f: 1300 * h, f2: 420 * h, q: 1.4, a: 0.008, r: 0.07, laut: 0.35 }); ton(142 * h, t + 0.09, { f2: 58 * h, gleit: 0.12, r: 0.2, laut: 0.55 }); rausch(t + 0.09, { dauer: 0.07, typ: "lowpass", f: 620, f2: 180, r: 0.07, laut: 0.4 }); },
    // Ein grosser Fang: Peitschenknall, gedämpft, mit Nachhall im Tal.
    "las-knall": (t) => { rausch(t + 0.06, { dauer: 0.035, f: 1700, f2: 520, q: 0.7, a: 0.001, r: 0.05, laut: 0.6 }); ton(210, t + 0.06, { f2: 62, gleit: 0.06, a: 0.001, r: 0.14, laut: 0.4 }); rausch(t + 0.2, { dauer: 0.05, typ: "lowpass", f: 700, f2: 260, a: 0.01, r: 0.16, laut: 0.16 }); },
    "las-leer": (t, o) => { const h = Number(o?.hoehe) || 1; rausch(t, { dauer: 0.13, typ: "lowpass", f: 760 * h, f2: 240, a: 0.01, r: 0.1, laut: 0.3 }); ton(96 * h, t + 0.03, { f2: 66, gleit: 0.08, r: 0.09, laut: 0.18 }); },
    // Das Seil reisst: trocken, und das Ende schwirrt nach.
    "las-riss": (t) => { rausch(t, { dauer: 0.06, f: 950, f2: 280, q: 0.8, a: 0.001, r: 0.08, laut: 0.6 }); ton(104, t, { typ: "triangle", f2: 78, gleit: 0.3, a: 0.002, r: 0.42, vib: 15, laut: 0.34, tief: 700 }); },
    "las-muh": (t, o) => { const h = Number(o?.hoehe) || 1; ton(122 * h, t, { typ: "sawtooth", f2: 94 * h, gleit: 0.6, a: 0.09, h: 0.26, r: 0.28, tief: 480, vib: 5, laut: 0.4 }); ton(244 * h, t + 0.03, { typ: "triangle", f2: 188 * h, gleit: 0.6, a: 0.1, h: 0.2, r: 0.24, tief: 620, laut: 0.12 }); },
    // Ein Schaf: kurze Stösse, die meckern.
    "las-schaf": (t, o) => { const h = Number(o?.hoehe) || 1; for (let i = 0; i < 7; i += 1) ton((212 - i * 5) * h, t + i * 0.056, { typ: "sawtooth", a: 0.008, h: 0.016, r: 0.045, tief: 1050, laut: 0.24 - i * 0.02 }); },
    // Ein Pferd schnaubt durch die Nüstern.
    "las-wiehern": (t, o) => { const h = Number(o?.hoehe) || 1; for (let i = 0; i < 9; i += 1) rausch(t + i * 0.034, { dauer: 0.016, typ: "lowpass", f: (820 - i * 45) * h, a: 0.004, r: 0.02, laut: 0.42 - i * 0.03 }); ton(150 * h, t, { f2: 104 * h, gleit: 0.28, a: 0.02, r: 0.26, laut: 0.12, tief: 500 }); },
    "las-huf": (t, o) => { const h = Number(o?.hoehe) || 1; ton(84 * h, t, { f2: 48 * h, gleit: 0.05, a: 0.002, r: 0.08, laut: 0.5 }); rausch(t, { dauer: 0.02, typ: "lowpass", f: 420 * h, f2: 160, a: 0.001, r: 0.045, laut: 0.4 }); },
    // Der Stier: zwei Stimmen, die sich reiben, und viel Luft.
    "las-stier": (t, o) => { const h = Number(o?.hoehe) || 1; ton(82 * h, t, { typ: "sawtooth", f2: 58 * h, gleit: 0.7, a: 0.05, h: 0.34, r: 0.32, tief: 420, laut: 0.42 }); ton(87 * h, t, { typ: "sawtooth", f2: 60 * h, gleit: 0.7, a: 0.05, h: 0.3, r: 0.3, tief: 380, laut: 0.32 }); rausch(t, { dauer: 0.5, typ: "lowpass", f: 520 * h, f2: 220, a: 0.05, r: 0.26, laut: 0.26 }); },
    // Er scharrt zweimal im Sand und schnaubt.
    "las-scharren": (t) => { for (const d of [0, 0.27]) rausch(t + d, { dauer: 0.15, f: 760, f2: 330, q: 0.7, a: 0.015, r: 0.08, laut: 0.42 }); rausch(t + 0.52, { dauer: 0.2, typ: "lowpass", f: 560, f2: 260, a: 0.02, r: 0.12, laut: 0.45 }); },
    "las-hund": (t) => { for (const d of [0, 0.21]) { ton(196, t + d, { typ: "sawtooth", f2: 112, gleit: 0.08, a: 0.006, h: 0.02, r: 0.08, tief: 820, laut: 0.34 }); rausch(t + d, { dauer: 0.05, typ: "lowpass", f: 900, f2: 380, r: 0.05, laut: 0.2 }); } },
    // Das goldene Pferd: eine Gitarre, drei tiefe Saiten.
    "las-gold": (t) => { [110, 165, 220].forEach((f, i) => ton(f, t + i * 0.05, { typ: "triangle", a: 0.003, r: 0.9, tief: 900, laut: 0.24 })); },
    // Die Stampede kommt: ein Grollen, in dem man Hufe hört.
    "las-grollen": (t) => { rausch(t, { dauer: 1.9, typ: "lowpass", f: 110, f2: 230, a: 0.9, r: 0.7, laut: 0.8 }); for (let i = 0; i < 24; i += 1) ton(66 + (i % 5) * 5, t + 0.25 + i * 0.072 + (i % 3) * 0.013, { f2: 44, gleit: 0.05, a: 0.003, r: 0.07, laut: 0.08 + i * 0.011 }); },
    "las-staub": (t) => { rausch(t, { dauer: 1.35, f: 280, f2: 640, q: 0.5, a: 0.6, r: 0.6, laut: 0.42 }); },
    "las-blitz": (t) => { rausch(t, { dauer: 0.09, f: 1100, f2: 300, q: 0.5, a: 0.001, r: 0.1, laut: 0.6 }); rausch(t + 0.05, { dauer: 0.8, typ: "lowpass", f: 420, f2: 80, a: 0.03, r: 1.0, laut: 0.8 }); ton(64, t + 0.04, { f2: 34, gleit: 0.5, a: 0.01, r: 0.8, laut: 0.5 }); },
    // Ein Stier hat es auf den Reiter abgesehen: eine Trommel, weit weg.
    "las-takt": (t) => { ton(104, t, { typ: "triangle", f2: 62, gleit: 0.09, a: 0.003, r: 0.2, tief: 600, laut: 0.6 }); rausch(t, { dauer: 0.03, typ: "lowpass", f: 420, r: 0.06, laut: 0.4 }); },
    // Die Dampfpfeife des Viehzugs: drei tiefe Rohre, die zusammen anschwellen, kurz und lang.
    "las-pfeife": (t, o) => { const h = Number(o?.hoehe) || 1; for (const [d, lang] of [[0, 0.16], [0.34, 0.62]]) { [185, 220, 277].forEach((f, i) => ton(f * h * 0.96, t + d, { typ: "triangle", f2: f * h, gleit: 0.1, a: 0.05, h: lang, r: 0.16, tief: 900, vib: 4, laut: 0.24 - i * 0.03 })); rausch(t + d, { dauer: lang + 0.1, f: 700 * h, f2: 560 * h, q: 0.8, a: 0.04, r: 0.12, laut: 0.12 }); } },
    // Er fährt an: schwere Stösse aus dem Schlot, die immer dichter kommen.
    "las-dampf": (t) => { let d = 0.1; for (let i = 0; i < 9; i += 1) { rausch(t + d, { dauer: 0.09, typ: "lowpass", f: 760, f2: 260, a: 0.008, r: 0.12, laut: 0.55 - i * 0.045 }); ton(74, t + d, { f2: 46, gleit: 0.07, a: 0.004, r: 0.1, laut: 0.34 - i * 0.028 }); d += 0.3 - i * 0.022; } },
    // Die Uhr am Bahnhof: ein tiefer Holzschlag je Sekunde.
    "las-uhr": (t, o) => { const h = Number(o?.hoehe) || 1; ton(196 * h, t, { typ: "triangle", f2: 128 * h, gleit: 0.05, a: 0.002, r: 0.11, tief: 900, laut: 0.55 }); rausch(t, { dauer: 0.016, typ: "lowpass", f: 900, r: 0.03, laut: 0.4 }); },
    // Umgerannt: Hufe kommen, der Stoss, und nach einer Weile der Aufschlag im Gras.
    "las-dunkel": (t) => { for (let i = 0; i < 5; i += 1) ton(82, t + i * 0.082, { f2: 46, gleit: 0.05, a: 0.003, r: 0.07, laut: 0.16 + i * 0.06 }); ton(128, t + 0.42, { f2: 44, gleit: 0.12, a: 0.002, r: 0.26, laut: 0.7 }); rausch(t + 0.42, { dauer: 0.09, typ: "lowpass", f: 760, f2: 180, a: 0.001, r: 0.14, laut: 0.55 }); ton(92, t + 1.22, { f2: 40, gleit: 0.1, a: 0.003, r: 0.2, laut: 0.5 }); rausch(t + 1.22, { dauer: 0.16, typ: "lowpass", f: 520, f2: 200, a: 0.004, r: 0.2, laut: 0.32 }); },
    // Aus dem Sattel gerissen: ein Ruck, der Aufschlag, und er schleift durch den Sand davon.
    "las-ende": (t) => { ton(160, t + 0.42, { f2: 62, gleit: 0.1, r: 0.16, laut: 0.45 }); ton(104, t + 0.86, { f2: 42, gleit: 0.12, a: 0.003, r: 0.26, laut: 0.7 }); rausch(t + 0.86, { dauer: 0.08, typ: "lowpass", f: 640, f2: 200, r: 0.12, laut: 0.5 }); rausch(t + 0.98, { dauer: 0.8, f: 520, f2: 300, q: 0.6, a: 0.06, r: 0.5, laut: 0.28 }); },
    // === Lasso: erzeugte Klänge – Ende ===
    // === Planetensuppe: erzeugte Klänge – Anfang ===
    // Losgelassen: ein weicher Zug nach innen, tiefer bei grossen Körpern.
    "pls-wurf": (t, o) => { const h = Number(o?.hoehe) || 1; rausch(t, { dauer: 0.24, f: 520 * h, f2: 210 * h, q: 1.1, a: 0.02, r: 0.16, laut: 0.4 }); ton(240 * h, t, { f2: 120 * h, gleit: 0.2, a: 0.012, r: 0.2, laut: 0.16 }); },
    // Er setzt in der Suppe auf: ein dumpfer Plumps mit einer Blase hinterher.
    "pls-plumps": (t, o) => { const h = (Number(o?.hoehe) || 1) * (0.95 + Math.random() * 0.1); ton(150 * h, t, { f2: 74 * h, gleit: 0.08, a: 0.002, r: 0.15, laut: 0.55 }); rausch(t, { dauer: 0.07, typ: "lowpass", f: 760 * h, f2: 240, a: 0.001, r: 0.06, laut: 0.34 }); ton(210 * h, t + 0.09, { f2: 390 * h, gleit: 0.06, a: 0.006, r: 0.05, laut: 0.12 }); },
    // Zwei gleiche verschmelzen: eine Klangschale, je grösser, desto tiefer. In
    // der Kette schwingt eine zweite Schale mit, eine Quinte darüber.
    "pls-schale": (t, o) => {
      const f = 220 * (Number(o?.hoehe) || 1), k = Math.min(5, Number(o?.kette) || 1), lang = 0.75 * Math.sqrt(300 / f);
      [[1, 0.34, 1], [1.006, 0.16, 1.1], [2.71, 0.1, 0.55], [4.95, 0.035, 0.25]].forEach(([m, laut, r]) => ton(f * m, t, { a: 0.004, r: lang * r, laut }));
      for (let i = 1; i < k; i += 1) ton(f * [1, 1.5, 2, 2.25, 3][i], t + 0.05 * i, { a: 0.004, r: lang * 0.7, laut: 0.13 });
      rausch(t, { dauer: 0.03, typ: "lowpass", f: 900, a: 0.001, r: 0.028, laut: 0.24 }); ton(f * 0.5, t, { f2: f * 0.42, gleit: 0.12, a: 0.002, r: 0.16, laut: 0.24 });
    },
    // Zwei Jupiter: Erst zieht sich alles zusammen, dann der grosse Knall.
    "pls-nova": (t) => {
      rausch(t, { dauer: 0.2, f: 240, f2: 1500, q: 1, a: 0.16, r: 0.03, laut: 0.3 }); ton(96, t + 0.18, { f2: 26, gleit: 0.8, a: 0.002, r: 1.3, laut: 0.7 });
      rausch(t + 0.18, { dauer: 1.5, typ: "lowpass", f: 2600, f2: 110, a: 0.002, r: 1.3, laut: 0.6 }); [110, 165, 220, 277].forEach((f, i) => ton(f, t + 0.24 + i * 0.03, { a: 0.02, r: 1.7, laut: 0.1 }));
    },
    // Eis zerspringt: trocken, mit ein paar Splittern
    "pls-eis": (t) => { rausch(t, { dauer: 0.06, f: 1700, q: 0.8, a: 0.0006, r: 0.055, laut: 0.6 }); for (let i = 0; i < 7; i += 1) { const s = t + 0.02 + i * 0.024 + Math.random() * 0.02; ton(820 + Math.random() * 900, s, { typ: "triangle", a: 0.0006, r: 0.05, laut: 0.11 }); } ton(170, t, { f2: 90, gleit: 0.05, a: 0.001, r: 0.08, laut: 0.35 }); },
    // Das Miniloch geht auf: ein Sog, der tiefer wird
    "pls-loch": (t) => { ton(132, t, { f2: 38, gleit: 0.85, a: 0.05, h: 0.35, r: 0.55, laut: 0.5, vib: 6 }); rausch(t, { dauer: 0.95, f: 900, f2: 150, q: 1.6, a: 0.12, r: 0.4, laut: 0.4 }); },
    // … und schluckt
    "pls-schluck": (t, o) => { const h = Number(o?.hoehe) || 1; ton(330 * h, t, { f2: 82 * h, gleit: 0.17, a: 0.006, r: 0.12, laut: 0.4 }); rausch(t, { dauer: 0.16, f: 1100 * h, f2: 260 * h, q: 2.2, a: 0.02, r: 0.08, laut: 0.3 }); ton(120 * h, t + 0.17, { f2: 70 * h, gleit: 0.05, a: 0.002, r: 0.1, laut: 0.4 }); },
    // Der Löffel kommt: Metall streicht über den Tellerrand.
    "pls-loeffel": (t) => { rausch(t, { dauer: 1.5, f: 700, f2: 1300, q: 3.2, a: 0.7, r: 0.5, laut: 0.34 }); [523, 784].forEach((f, i) => ton(f, t + 0.1, { f2: f * 1.04, gleit: 1.2, a: 0.6, h: 0.3, r: 0.6, laut: 0.05 - i * 0.015, vib: 5 })); },
    // … und stösst an
    "pls-klapper": (t) => { [[392, 0.2, 0.34], [1010, 0.1, 0.16], [1880, 0.04, 0.07]].forEach(([f, laut, r]) => ton(f, t, { a: 0.001, r, laut })); rausch(t, { dauer: 0.03, f: 1500, q: 1, a: 0.0006, r: 0.028, laut: 0.35 }); ton(120, t, { f2: 70, gleit: 0.07, a: 0.002, r: 0.13, laut: 0.4 }); },
    // Der Strudel zieht an und lässt wieder nach.
    "pls-strudel": (t) => { rausch(t, { dauer: 5.6, f: 260, f2: 460, q: 1.5, a: 1.7, r: 1.8, laut: 0.4 }); rausch(t + 0.3, { dauer: 4.8, typ: "lowpass", f: 170, f2: 300, a: 1.4, r: 1.6, laut: 0.36 }); },
    // Die Sonne kocht hoch: Blasen, immer dichter
    "pls-kochen": (t) => { let s = t; for (let i = 0; i < 15; i += 1) { const f = 120 + i * 9 + Math.random() * 40; ton(f, s, { f2: f * 1.8, gleit: 0.05, a: 0.004, r: 0.05, laut: 0.12 + i * 0.016 }); s += 0.19 - i * 0.0095; } rausch(t, { dauer: 1.8, typ: "lowpass", f: 160, f2: 620, a: 1.5, r: 0.2, laut: 0.34 }); },
    // … und schwappt über
    "pls-ausbruch": (t) => { ton(104, t, { f2: 34, gleit: 0.4, a: 0.003, r: 0.55, laut: 0.65 }); rausch(t, { dauer: 0.7, typ: "lowpass", f: 1900, f2: 170, a: 0.004, r: 0.6, laut: 0.55 }); },
    // Einer ragt über den Rand: ein tiefes Beben
    "pls-ueber": (t) => { for (let i = 0; i < 5; i += 1) ton(82 + i * 4, t + i * 0.085, { typ: "triangle", f2: 66 + i * 4, gleit: 0.06, a: 0.004, r: 0.07, laut: 0.3 + i * 0.03 }); },
    // Er treibt davon: Es reisst, dann zieht er hinaus, und weit weg klingt eine Schale.
    "pls-ende": (t) => { ton(74, t, { f2: 58, gleit: 0.4, a: 0.01, h: 0.25, r: 0.2, laut: 0.42, vib: 14 }); rausch(t + 0.42, { dauer: 1.1, f: 380, f2: 1500, q: 1.1, a: 0.05, r: 0.9, laut: 0.4 }); ton(262, t + 0.44, { f2: 96, gleit: 1, a: 0.01, h: 0.2, r: 0.9, laut: 0.24 }); [98, 147, 266].forEach((f, i) => ton(f, t + 1.15, { a: 0.02, r: 1.4 - i * 0.3, laut: 0.2 - i * 0.055 })); },
    // === Planetensuppe: erzeugte Klänge – Ende ===
    // === Rundlauf: erzeugte Klänge – Anfang ===
    // Ball auf Holz: ein kurzer hohler Schlag. Wer hoch schlägt, trifft tiefer.
    "rdl-klack": (t, o) => { const h = Number(o?.hoehe) || 1; ton(640 * h, t, { typ: "triangle", f2: 400 * h, gleit: 0.03, a: 0.001, r: 0.055, laut: 0.5 }); ton(310 * h, t, { f2: 190 * h, gleit: 0.05, a: 0.001, r: 0.08, laut: 0.5 }); rausch(t, { dauer: 0.03, f: 1500 * h, q: 1.2, a: 0.001, r: 0.025, laut: 0.35 }); },
    // Der eigene Treffer bekommt Bauch.
    "rdl-satt": (t, o) => { const h = Number(o?.hoehe) || 1; ton(165 * h, t, { f2: 82 * h, gleit: 0.07, a: 0.001, r: 0.12, laut: 0.6 }); rausch(t, { dauer: 0.05, typ: "lowpass", f: 1300, f2: 400, a: 0.001, r: 0.04, laut: 0.4 }); },
    // Ball auf dem Tisch: heller und leichter als der Schläger.
    "rdl-tock": (t, o) => { const h = Number(o?.hoehe) || 1; ton(860 * h, t, { typ: "triangle", f2: 620 * h, gleit: 0.02, a: 0.001, r: 0.035, laut: 0.34 }); ton(430 * h, t, { f2: 300 * h, gleit: 0.03, a: 0.001, r: 0.05, laut: 0.34 }); },
    "rdl-nass": (t) => { rausch(t, { dauer: 0.14, f: 900, f2: 2100, q: 0.9, a: 0.004, r: 0.11, laut: 0.5 }); ton(240, t, { f2: 420, gleit: 0.06, r: 0.08, laut: 0.2 }); },
    "rdl-boden": (t, o) => { const h = Number(o?.hoehe) || 1; ton(390 * h, t, { f2: 250 * h, gleit: 0.03, a: 0.001, r: 0.06, laut: 0.4 }); rausch(t, { dauer: 0.025, typ: "lowpass", f: 1400, a: 0.001, r: 0.02, laut: 0.25 }); },
    "rdl-schwung": (t, o) => { const h = Number(o?.hoehe) || 1; rausch(t, { dauer: 0.2, f: 420 * h, f2: 1250 * h, q: 1.1, a: 0.05, r: 0.13, laut: 0.55 }); },
    // Ausholen: Stoff raschelt, kaum hörbar.
    "rdl-holen": (t) => { rausch(t, { dauer: 0.09, f: 700, f2: 380, q: 0.9, a: 0.02, r: 0.06, laut: 0.35 }); },
    "rdl-wurf": (t) => { rausch(t, { dauer: 0.13, f: 380, f2: 800, q: 1, a: 0.03, r: 0.09, laut: 0.3 }); ton(300, t + 0.02, { typ: "triangle", f2: 210, gleit: 0.05, r: 0.07, laut: 0.2 }); },
    // Ins Netz: ein Schlaff auf Schnur, und das Netz zittert nach.
    "rdl-netz": (t) => { rausch(t, { dauer: 0.16, typ: "lowpass", f: 1500, f2: 350, a: 0.002, r: 0.14, laut: 0.55 }); ton(128, t, { f2: 92, gleit: 0.12, a: 0.002, r: 0.26, laut: 0.42, vib: 24 }); },
    "rdl-kante": (t) => { ton(520, t, { typ: "triangle", f2: 470, gleit: 0.05, a: 0.001, r: 0.1, laut: 0.3, vib: 30 }); rausch(t, { dauer: 0.05, f: 1700, q: 1.4, a: 0.001, r: 0.04, laut: 0.25 }); },
    // Hechtsprung: Luft, Aufschlag, und ein langes Rutschen.
    "rdl-hecht": (t) => { rausch(t, { dauer: 0.26, f: 380, f2: 950, q: 1, a: 0.08, r: 0.1, laut: 0.35 }); ton(112, t + 0.32, { f2: 54, gleit: 0.1, a: 0.002, r: 0.2, laut: 0.6 }); rausch(t + 0.32, { dauer: 0.5, typ: "lowpass", f: 1700, f2: 320, a: 0.01, r: 0.42, laut: 0.45 }); },
    "rdl-stirn": (t) => { ton(290, t, { typ: "triangle", f2: 170, gleit: 0.05, a: 0.001, r: 0.13, laut: 0.55 }); ton(118, t, { f2: 76, gleit: 0.08, a: 0.001, r: 0.14, laut: 0.45 }); },
    // Jemand ist draussen: Zwei Schritte abwärts auf Holz, dazu die andern.
    "rdl-raus": (t, o) => { const h = Number(o?.hoehe) || 1; [[330, 0], [247, 0.11]].forEach(([f, d]) => { ton(f * h, t + d, { typ: "triangle", f2: f * h * 0.97, a: 0.002, r: 0.16, laut: 0.36, tief: 1500 }); ton(f * h / 2, t + d, { a: 0.002, r: 0.2, laut: 0.26 }); }); rausch(t + 0.05, { dauer: 0.5, f: 620, f2: 820, q: 0.9, a: 0.12, r: 0.32, laut: 0.2 }); },
    // Allein am Tisch: drei Stufen hinauf, und alle klatschen.
    "rdl-allein": (t) => { [196, 247, 330].forEach((f, i) => { ton(f, t + i * 0.1, { typ: "triangle", a: 0.003, h: 0.03, r: 0.26, laut: 0.34, tief: 1500 }); ton(f / 2, t + i * 0.1, { a: 0.003, r: 0.24, laut: 0.24 }); }); for (let i = 0; i < 22; i += 1) rausch(t + 0.25 + i * 0.045 + Math.random() * 0.03, { dauer: 0.03, f: 900 + Math.random() * 700, q: 1.3, a: 0.001, r: 0.025, laut: 0.28 * (1 - i / 30) }); },
    // Kerze: Der Ball steigt und steigt, oben ist es still, dann kommt er.
    "rdl-kerze": (t) => { ton(170, t, { f2: 520, gleit: 0.75, a: 0.02, h: 0.3, r: 0.5, laut: 0.24 }); rausch(t, { dauer: 1, f: 380, f2: 1500, q: 0.9, a: 0.05, r: 0.8, laut: 0.4 }); rausch(t + 1.3, { dauer: 0.7, f: 1400, f2: 420, q: 0.9, a: 0.3, r: 0.25, laut: 0.3 }); ton(480, t + 1.3, { f2: 190, gleit: 0.65, a: 0.2, h: 0.15, r: 0.3, laut: 0.18 }); },
    // Aus: drei Töne hinunter, der letzte setzt sich hin.
    "rdl-ende": (t, o) => { const h = Number(o?.hoehe) || 1; [[294, 0], [262, 0.15], [175, 0.32]].forEach(([f, d], i) => { ton(f * h, t + d, { typ: "triangle", f2: f * h * (i === 2 ? 0.84 : 0.98), gleit: i === 2 ? 0.32 : 0.1, a: 0.004, h: i === 2 ? 0.12 : 0.02, r: i === 2 ? 0.34 : 0.14, laut: 0.38, tief: 1200 }); ton(f * h / 2, t + d, { a: 0.004, r: 0.24, laut: 0.26 }); }); },
    // === Rundlauf: erzeugte Klänge – Ende ===
    // === Laserpunkt: erzeugte Klänge – Anfang ===
    "lsp-porzellan": (t, o) => { const h = (Number(o?.hoehe) || 1) * (0.95 + Math.random() * 0.1); ton(190 * h, t, { f2: 88, gleit: 0.05, a: 0.001, r: 0.09, laut: 0.5 }); rausch(t, { dauer: 0.07, f: 2300 * h, f2: 1100, q: 0.7, a: 0.0008, r: 0.06, laut: 0.55 }); [620, 985, 1490, 2170].forEach((f, i) => ton(f * h, t + 0.004, { a: 0.0008, r: 0.13 - i * 0.022, laut: 0.16 - i * 0.03 })); let s = t + 0.05; for (let i = 0; i < 7; i += 1) { const f = (980 + Math.random() * 1500) * h; ton(f, s, { a: 0.0008, r: 0.045, laut: 0.11 * (1 - i * 0.1) }); rausch(s, { dauer: 0.016, f: f * 1.2, q: 1.6, a: 0.0006, r: 0.014, laut: 0.2 * (1 - i * 0.1) }); s += 0.022 + Math.random() * 0.045; } },
    "lsp-glas": (t, o) => { const h = (Number(o?.hoehe) || 1) * (0.95 + Math.random() * 0.1); ton(230 * h, t, { f2: 110, gleit: 0.04, a: 0.001, r: 0.07, laut: 0.4 }); rausch(t, { dauer: 0.06, f: 3000 * h, f2: 1700, q: 0.8, a: 0.0008, r: 0.05, laut: 0.45 }); [840, 1330, 2090, 2870].forEach((f, i) => ton(f * h, t + 0.003, { a: 0.0008, r: 0.2 - i * 0.035, laut: 0.14 - i * 0.03 })); let s = t + 0.04; for (let i = 0; i < 9; i += 1) { const f = (1350 + Math.random() * 1700) * h; ton(f, s, { a: 0.0008, r: 0.07, laut: 0.09 * (1 - i * 0.08) }); s += 0.016 + Math.random() * 0.04; } },
    "lsp-ton": (t, o) => { const h = (Number(o?.hoehe) || 1) * (0.94 + Math.random() * 0.12); ton(150 * h, t, { f2: 68, gleit: 0.07, a: 0.001, r: 0.14, laut: 0.6 }); rausch(t, { dauer: 0.11, typ: "lowpass", f: 1500 * h, f2: 420, a: 0.001, r: 0.1, laut: 0.6 }); [310, 475, 720].forEach((f, i) => ton(f * h, t + 0.003, { typ: "triangle", a: 0.0008, r: 0.07 - i * 0.015, laut: 0.24 - i * 0.05 })); let s = t + 0.06; for (let i = 0; i < 5; i += 1) { ton((430 + Math.random() * 520) * h, s, { typ: "triangle", a: 0.0008, r: 0.035, laut: 0.18 * (1 - i * 0.14) }); rausch(s, { dauer: 0.022, f: 1100 * h, q: 1, a: 0.0006, r: 0.02, laut: 0.2 }); s += 0.03 + Math.random() * 0.05; } },
    "lsp-holz": (t, o) => { const h = (Number(o?.hoehe) || 1) * (0.95 + Math.random() * 0.1); [[0, 1, 1], [0.13, 1.16, 0.55], [0.21, 0.94, 0.3]].forEach(([d, k, l]) => { ton(178 * h * k, t + d, { f2: 120 * h * k, gleit: 0.04, a: 0.001, r: 0.09, laut: 0.55 * l }); ton(412 * h * k, t + d, { typ: "triangle", a: 0.0008, r: 0.045, laut: 0.28 * l }); rausch(t + d, { dauer: 0.03, f: 900 * h * k, q: 1, a: 0.0006, r: 0.026, laut: 0.42 * l }); }); },
    "lsp-blech": (t, o) => { const h = (Number(o?.hoehe) || 1) * (0.95 + Math.random() * 0.1); [[0, 1], [0.17, 0.55], [0.28, 0.32], [0.35, 0.18]].forEach(([d, l], n) => { [262, 431, 688, 1040, 1530].forEach((f, i) => ton(f * h * (1 + n * 0.03), t + d, { a: 0.0008, r: 0.34 * (0.5 + l * 0.5) - i * 0.045, laut: (0.24 - i * 0.04) * l })); ton(140 * h, t + d, { f2: 90, gleit: 0.03, a: 0.001, r: 0.06, laut: 0.35 * l }); rausch(t + d, { dauer: 0.03, f: 1900 * h, q: 0.8, a: 0.0006, r: 0.026, laut: 0.35 * l }); }); },
    "lsp-papier": (t, o) => { const h = (Number(o?.hoehe) || 1) * (0.94 + Math.random() * 0.12); [0, 0.075, 0.16].forEach((d, i) => { ton((118 - i * 9) * h, t + d, { f2: 58, gleit: 0.06, a: 0.0015, r: 0.1, laut: 0.55 - i * 0.14 }); rausch(t + d, { dauer: 0.06, typ: "lowpass", f: 1300 * h, f2: 420, a: 0.001, r: 0.055, laut: 0.45 - i * 0.1 }); }); rausch(t + 0.16, { dauer: 0.16, f: 1500, f2: 850, q: 0.9, a: 0.02, r: 0.12, laut: 0.14 }); },
    "lsp-gummi": (t, o) => { const h = Number(o?.hoehe) || 1; ton(150 * h, t, { f2: 92, gleit: 0.05, a: 0.001, r: 0.07, laut: 0.34 }); [[0.01, 1, 1], [0.2, 1.12, 0.6], [0.34, 1.2, 0.3]].forEach(([d, k, l]) => { ton(430 * h * k, t + d, { typ: "triangle", f2: 690 * h * k, gleit: 0.045, a: 0.006, h: 0.03, r: 0.05, laut: 0.34 * l }); ton(436 * h * k, t + d, { typ: "sawtooth", f2: 700 * h * k, gleit: 0.045, a: 0.006, h: 0.02, r: 0.05, laut: 0.16 * l, tief: 1500 }); }); },
    "lsp-farbe": (t, o) => { const h = Number(o?.hoehe) || 1; ton(210 * h, t, { f2: 72, gleit: 0.09, a: 0.002, r: 0.12, laut: 0.55 }); rausch(t, { dauer: 0.2, typ: "lowpass", f: 1700, f2: 260, a: 0.002, r: 0.17, laut: 0.55 }); [0.07, 0.12, 0.19].forEach((d, i) => ton((260 + i * 90) * h, t + d, { f2: (470 + i * 120) * h, gleit: 0.03, a: 0.002, r: 0.035, laut: 0.2 })); },
    "lsp-leuchter": (t, o) => { const h = (Number(o?.hoehe) || 1) * 0.94; ton(96, t, { f2: 44, gleit: 0.14, a: 0.001, r: 0.3, laut: 0.7 }); rausch(t, { dauer: 0.22, f: 1700, f2: 700, q: 0.5, a: 0.001, r: 0.2, laut: 0.6 }); [208, 331, 497, 742].forEach((f, i) => ton(f * h, t, { a: 0.001, r: 0.7 - i * 0.12, laut: 0.18 - i * 0.03 })); let s = t + 0.02; for (let i = 0; i < 20; i += 1) { const f = (900 + Math.random() * 2000) * h; ton(f, s, { a: 0.0008, r: 0.09, laut: 0.1 * (1 - i * 0.035) }); if (i % 3 === 0) rausch(s, { dauer: 0.02, f, q: 1.4, a: 0.0006, r: 0.018, laut: 0.2 }); s += 0.012 + Math.random() * 0.05; } },
    "lsp-sprung": (t, o) => { const h = Number(o?.hoehe) || 1; rausch(t, { dauer: 0.05, typ: "lowpass", f: 900, f2: 380, a: 0.001, r: 0.045, laut: 0.35 }); ton(120 * h, t, { f2: 190 * h, gleit: 0.05, a: 0.002, r: 0.06, laut: 0.3 }); rausch(t, { dauer: 0.2, f: 420 * h, f2: 1500 * h, q: 1.1, a: 0.03, r: 0.13, laut: 0.42 }); },
    "lsp-landung": (t) => { const h = 0.94 + Math.random() * 0.12; [[0, 1], [0.045, 0.7]].forEach(([d, l]) => { ton(132 * h, t + d, { f2: 74, gleit: 0.045, a: 0.0015, r: 0.07, laut: 0.5 * l }); rausch(t + d, { dauer: 0.045, typ: "lowpass", f: 760 * h, f2: 300, a: 0.001, r: 0.04, laut: 0.36 * l }); }); },
    "lsp-krallen": (t) => { const h = 0.93 + Math.random() * 0.14; ton(150 * h, t, { f2: 92, gleit: 0.04, a: 0.001, r: 0.05, laut: 0.34 }); for (let i = 0; i < 9; i += 1) rausch(t + i * 0.011, { dauer: 0.012, f: (1900 - i * 90) * h, q: 1.5, a: 0.0006, r: 0.011, laut: 0.4 * (1 - i * 0.08) }); },
    "lsp-miau": (t) => { const k = 0.95 + Math.random() * 0.1; [[1, "sawtooth", 0.3, 1500], [2, "triangle", 0.16, 2400], [3.01, "sine", 0.05, null]].forEach(([m, typ, laut, tief]) => { ton(430 * k * m, t, { typ, f2: 745 * k * m, gleit: 0.1, a: 0.02, h: 0.07, r: 0.06, laut, tief }); ton(745 * k * m, t + 0.11, { typ, f2: 390 * k * m, gleit: 0.3, a: 0.025, h: 0.1, r: 0.22, laut: laut * 0.9, tief: tief && tief * 0.8 }); }); rausch(t, { dauer: 0.16, f: 1700, f2: 900, q: 1, a: 0.01, r: 0.12, laut: 0.12 }); },
    // Ein Möbel neigt sich: Holz ächzt, immer schneller, je weiter es kippt
    "lsp-knarren": (t, o) => { const h = (Number(o?.hoehe) || 1) * (0.95 + Math.random() * 0.1); let s = t; for (let i = 0; i < 13; i += 1) { ton((196 + i * 11) * h, s, { typ: "sawtooth", f2: (168 + i * 9) * h, gleit: 0.02, a: 0.002, r: 0.026, laut: 0.3 * Math.min(1, 0.45 + i * 0.08), tief: 1050 }); rausch(s, { dauer: 0.02, f: (640 + i * 38) * h, q: 2.4, a: 0.001, r: 0.018, laut: 0.34 }); s += 0.052 - i * 0.0026; } ton(84, t + 0.3, { f2: 58, gleit: 0.16, a: 0.06, r: 0.16, laut: 0.2 }); },
    // Ein ganzer Schrank schlägt auf: dumpfer Schlag, splitternde Bretter, der Boden bebt nach
    "lsp-schrank": (t, o) => { const h = (Number(o?.hoehe) || 1) * (0.94 + Math.random() * 0.12); ton(88 * h, t, { f2: 36, gleit: 0.16, a: 0.001, r: 0.42, laut: 0.85 }); ton(176 * h, t, { typ: "triangle", f2: 74, gleit: 0.09, a: 0.001, r: 0.16, laut: 0.5 }); rausch(t, { dauer: 0.3, typ: "lowpass", f: 1500 * h, f2: 240, a: 0.001, r: 0.28, laut: 0.8 }); [[0.03, 1.3, 0.6], [0.075, 0.9, 0.5], [0.13, 1.5, 0.36], [0.22, 1.1, 0.24], [0.33, 0.8, 0.16]].forEach(([d, k, l]) => { ton(330 * h * k, t + d, { typ: "triangle", f2: 240 * h * k, gleit: 0.03, a: 0.0008, r: 0.05, laut: 0.4 * l }); rausch(t + d, { dauer: 0.034, f: 1050 * h * k, q: 0.9, a: 0.0008, r: 0.03, laut: 0.6 * l }); }); },
    // Die Standuhr: ein hölzerner Schlag, und das Werk schlägt noch einmal Stunde
    "lsp-standuhr": (t) => { ton(104, t, { f2: 46, gleit: 0.11, a: 0.001, r: 0.24, laut: 0.7 }); rausch(t, { dauer: 0.16, typ: "lowpass", f: 1700, f2: 380, a: 0.001, r: 0.15, laut: 0.6 }); [[0.02, 1, 1], [0.19, 0.985, 0.5]].forEach(([d, k, l]) => [[196, 0.34, 1], [392.6, 0.2, 0.75], [589, 0.13, 0.5], [931, 0.07, 0.34], [1278, 0.04, 0.24]].forEach(([f, a, r]) => ton(f * k, t + d, { a: 0.0015, r: 1.1 * r, laut: a * l }))); for (let i = 0; i < 5; i += 1) rausch(t + 0.07 + i * 0.05, { dauer: 0.018, f: 1500 + i * 160, q: 1.5, a: 0.0006, r: 0.016, laut: 0.24 * (1 - i * 0.15) }); },
    // Das Wippbrett schlägt um: kurzes Quietschen am Bolzen, dann schlägt das Brett an
    "lsp-wippe": (t) => { const h = 0.95 + Math.random() * 0.1; ton(392 * h, t, { typ: "triangle", f2: 268 * h, gleit: 0.12, a: 0.012, h: 0.04, r: 0.07, laut: 0.24 }); ton(786 * h, t, { f2: 540 * h, gleit: 0.12, a: 0.012, h: 0.03, r: 0.05, laut: 0.07 }); ton(165 * h, t + 0.15, { f2: 92, gleit: 0.05, a: 0.001, r: 0.11, laut: 0.55 }); ton(372 * h, t + 0.15, { typ: "triangle", a: 0.0008, r: 0.05, laut: 0.24 }); rausch(t + 0.15, { dauer: 0.04, f: 820 * h, q: 0.9, a: 0.0008, r: 0.035, laut: 0.42 }); },
    "lsp-tuch": (t) => { rausch(t, { dauer: 0.34, f: 560, f2: 2100, q: 0.9, a: 0.03, r: 0.14, laut: 0.55 }); rausch(t + 0.2, { dauer: 0.16, typ: "lowpass", f: 900, f2: 300, a: 0.01, r: 0.13, laut: 0.45 }); ton(96, t + 0.24, { f2: 62, gleit: 0.08, a: 0.004, r: 0.1, laut: 0.26 }); },
    "lsp-kugel": (t) => { for (let i = 0; i < 13; i += 1) { ton(150 + (i % 3) * 14, t + i * 0.036, { f2: 108, gleit: 0.02, a: 0.002, r: 0.034, laut: 0.3 * Math.min(1, 0.4 + i * 0.1) }); rausch(t + i * 0.036, { dauer: 0.03, f: 420 + (i % 2) * 90, q: 1.4, a: 0.003, r: 0.024, laut: 0.24 }); } },
    // Die Kugel schlägt auf: schwer, ein Nachhüpfer
    "lsp-poltern": (t) => { const h = 0.95 + Math.random() * 0.1; [[0, 1], [0.12, 0.42]].forEach(([d, l]) => { ton(128 * h, t + d, { f2: 62, gleit: 0.06, a: 0.001, r: 0.13, laut: 0.65 * l }); ton(286 * h, t + d, { typ: "triangle", f2: 210, gleit: 0.03, a: 0.0008, r: 0.05, laut: 0.26 * l }); rausch(t + d, { dauer: 0.05, typ: "lowpass", f: 980 * h, f2: 320, a: 0.001, r: 0.045, laut: 0.45 * l }); }); },
    // Ein neuer Laserpunkt: der Druckknopf des Laserzeigers
    "lsp-klick": (t, o) => { const h = Number(o?.hoehe) || 1; [[0, 1], [0.05, 0.55]].forEach(([d, l]) => { rausch(t + d, { dauer: 0.014, f: 1750 * h, q: 1.5, a: 0.0006, r: 0.012, laut: 0.5 * l }); ton(470 * h, t + d, { typ: "triangle", f2: 330 * h, gleit: 0.01, a: 0.0006, r: 0.03, laut: 0.34 * l }); }); },
    "lsp-klirr": (t, o) => { const h = (Number(o?.hoehe) || 1) * (0.96 + Math.random() * 0.08); [[0, 1], [0.034, 0.6], [0.06, 0.35]].forEach(([d, l]) => { ton(1020 * h, t + d, { a: 0.0008, r: 0.045, laut: 0.2 * l }); ton(1630 * h, t + d, { a: 0.0008, r: 0.03, laut: 0.1 * l }); ton(330 * h, t + d, { typ: "triangle", a: 0.0008, r: 0.025, laut: 0.14 * l }); }); },
    "lsp-zimmer": (t) => { rausch(t, { dauer: 0.5, f: 380, f2: 900, q: 0.9, a: 0.16, r: 0.3, laut: 0.3 }); [0.08, 0.2, 0.32, 0.43, 0.54].forEach((d, i) => { ton(118 + i * 9, t + d, { f2: 72, gleit: 0.04, a: 0.0015, r: 0.06, laut: 0.4 }); rausch(t + d, { dauer: 0.035, typ: "lowpass", f: 700, f2: 320, a: 0.001, r: 0.03, laut: 0.24 }); }); [[0.56, 196], [0.68, 294]].forEach(([d, f]) => { ton(f, t + d, { a: 0.003, r: 0.42, laut: 0.16 }); ton(f * 2.01, t + d, { a: 0.002, r: 0.2, laut: 0.06 }); }); },
    // Der Laserzeiger ist leer: zwei hohle Klicks, und die Katze fragt nach
    "lsp-leer": (t) => { [0, 0.2].forEach((d) => { rausch(t + d, { dauer: 0.016, f: 1500, q: 1.4, a: 0.0006, r: 0.014, laut: 0.5 }); ton(310, t + d, { typ: "triangle", f2: 190, gleit: 0.015, a: 0.0008, r: 0.035, laut: 0.4 }); }); [[1, "sawtooth", 0.26, 1400], [2, "triangle", 0.13, 2200]].forEach(([m, typ, laut, tief]) => { ton(360 * m, t + 0.55, { typ, f2: 560 * m, gleit: 0.2, a: 0.03, h: 0.12, r: 0.08, laut, tief }); ton(560 * m, t + 0.76, { typ, f2: 470 * m, gleit: 0.14, a: 0.02, h: 0.06, r: 0.14, laut: laut * 0.7, tief: tief * 0.8 }); }); },
    // === Laserpunkt: erzeugte Klänge – Ende ===
    // === Kreisel: erzeugte Klänge – Anfang ===
    // Anfahren: ein kleiner Motor, der hochdreht (hoehe: je Fahrzeug)
    "ksl-los": (t, o) => { const h = Number(o?.hoehe) || 1; ton(62 * h, t, { typ: "sawtooth", f2: 138 * h, gleit: 0.24, a: 0.008, h: 0.12, r: 0.16, laut: 0.4, tief: 620 }); ton(124 * h, t, { typ: "square", f2: 270 * h, gleit: 0.24, a: 0.01, h: 0.08, r: 0.15, laut: 0.1, tief: 900 }); rausch(t, { dauer: 0.16, typ: "lowpass", f: 700, r: 0.12, laut: 0.16 }); },
    // Das Töffli knattert davon
    "ksl-toeffli": (t) => { let s = 0; for (let i = 0; i < 11; i += 1) { ton(150 + 9 * i, t + s, { typ: "square", a: 0.002, r: 0.024, laut: 0.3, tief: 1300 }); rausch(t + s, { dauer: 0.02, f: 900 + 40 * i, q: 1.2, a: 0.002, r: 0.015, laut: 0.16 }); s += 0.046 - i * 0.0022; } },
    "ksl-traktor": (t) => { let s = 0; for (let i = 0; i < 7; i += 1) { ton(78 + 3 * i, t + s, { f2: 52, gleit: 0.05, a: 0.003, r: 0.06, laut: 0.5 }); rausch(t + s, { dauer: 0.045, typ: "lowpass", f: 520, a: 0.003, r: 0.035, laut: 0.28 }); s += 0.096 - i * 0.005; } },
    // Lastwagen und Postauto: Die Bremse löst sich, dann zieht der Diesel an
    "ksl-laster": (t, o) => { const h = Number(o?.hoehe) || 1; rausch(t, { dauer: 0.16, typ: "highpass", f: 2200, a: 0.005, r: 0.13, laut: 0.07 }); ton(44 * h, t + 0.04, { typ: "sawtooth", f2: 84 * h, gleit: 0.5, a: 0.03, h: 0.28, r: 0.25, laut: 0.42, tief: 480 }); ton(88 * h, t + 0.04, { typ: "square", f2: 168 * h, gleit: 0.5, a: 0.03, h: 0.25, r: 0.25, laut: 0.12, tief: 560, vib: 19 }); },
    "ksl-klingel": (t) => { for (const s of [0, 0.13]) { ton(880, t + s, { typ: "triangle", r: 0.24, laut: 0.13 }); ton(1318, t + s, { r: 0.16, laut: 0.06 }); } },
    "ksl-glocken": (t) => { [[0, 410], [0.16, 322], [0.27, 520], [0.45, 366], [0.6, 455]].forEach(([s, f], i) => { ton(f, t + s, { typ: "triangle", a: 0.002, r: 0.28, laut: 0.2 - i * 0.02 }); ton(f * 1.52, t + s, { typ: "square", a: 0.002, r: 0.1, laut: 0.05, tief: 1900 }); rausch(t + s, { dauer: 0.02, f: 1100, q: 2, r: 0.015, laut: 0.07 }); }); },
    // Einer mehr im Kreisel: satt wie Holz, mit jedem ein Stück höher
    "ksl-punkt": (t, o) => { const h = Number(o?.hoehe) || 1; ton(196 * h, t, { typ: "triangle", a: 0.003, r: 0.17, laut: 0.42 }); ton(392 * h, t, { a: 0.003, r: 0.1, laut: 0.14 }); ton(98 * h, t, { a: 0.004, r: 0.09, laut: 0.22 }); rausch(t, { dauer: 0.025, f: 700, q: 1.5, a: 0.002, r: 0.02, laut: 0.12 }); },
    // Voll: Die Kirche läutet
    "ksl-voll": (t) => { const glocke = (f, s, l) => { [[0.5, 1.5, 0.2], [1, 1.3, 0.3], [1.19, 0.9, 0.16], [1.5, 0.7, 0.12], [2, 0.6, 0.1]].forEach(([k, r, a]) => ton(f * k, t + s, { a: 0.004, r, laut: a * l })); rausch(t + s, { dauer: 0.03, f: 1000, q: 1.5, r: 0.02, laut: 0.12 * l }); }; glocke(262, 0, 1); glocke(330, 0.3, 0.9); glocke(262, 0.62, 0.8); },
    // Alle auf dem Platz freuen sich, und wer im Kreisel fährt, hupt
    "ksl-jubel": (t) => { rausch(t, { dauer: 1.1, f: 620, f2: 1050, q: 0.7, a: 0.16, r: 0.7, laut: 0.34 }); for (let i = 0; i < 6; i += 1) ton(210 + 37 * i, t + 0.05 + i * 0.03, { typ: "sawtooth", f2: 300 + 44 * i, gleit: 0.35, a: 0.1, h: 0.25, r: 0.4, laut: 0.035, tief: 1200 }); [[0.3, 311], [0.47, 311], [0.64, 370]].forEach(([s, f]) => { ton(f, t + s, { typ: "sawtooth", a: 0.008, h: 0.07, r: 0.05, laut: 0.07, tief: 1300 }); ton(f * 1.26, t + s, { typ: "sawtooth", a: 0.008, h: 0.07, r: 0.05, laut: 0.06, tief: 1300 }); }); },
    "ksl-bremse": (t, o) => { const h = Number(o?.hoehe) || 1; ton(690 * h, t, { typ: "sawtooth", f2: 560 * h, gleit: 0.2, a: 0.02, h: 0.08, r: 0.1, laut: 0.1, tief: 1500, vib: 31 }); rausch(t, { dauer: 0.24, f: 1150 * h, f2: 820 * h, q: 5, a: 0.015, r: 0.1, laut: 0.34 }); },
    "ksl-hupe": (t, o) => { const h = Number(o?.hoehe) || 1; for (const f of [330, 415]) ton(f * h, t, { typ: "sawtooth", a: 0.01, h: 0.13, r: 0.06, laut: 0.17, tief: 1300 }); },
    "ksl-sirene": (t) => { [[0, 392], [0.34, 523], [0.68, 392], [1.02, 523]].forEach(([s, f]) => { ton(f, t + s, { typ: "sawtooth", a: 0.02, h: 0.25, r: 0.06, laut: 0.14, tief: 1250 }); ton(f / 2, t + s, { typ: "square", a: 0.02, h: 0.25, r: 0.06, laut: 0.06, tief: 800 }); }); },
    "ksl-posthorn": (t) => { [[0, 262, 0.14], [0.17, 349, 0.14], [0.34, 262, 0.1], [0.46, 440, 0.36]].forEach(([s, f, d]) => { ton(f, t + s, { typ: "sawtooth", a: 0.018, h: d, r: 0.07, laut: 0.15, tief: 1150 }); ton(f * 1.5, t + s, { typ: "triangle", a: 0.02, h: d, r: 0.06, laut: 0.07 }); }); },
    "ksl-hochzeit": (t) => { [0, 0.22, 0.44, 0.56, 0.68].forEach((s, i) => { ton(i % 2 ? 370 : 311, t + s, { typ: "sawtooth", a: 0.008, h: 0.06, r: 0.05, laut: 0.13, tief: 1300 }); ton((i % 2 ? 370 : 311) * 1.26, t + s, { typ: "sawtooth", a: 0.008, h: 0.06, r: 0.05, laut: 0.1, tief: 1300 }); }); for (let i = 0; i < 7; i += 1) { const s = t + 0.1 + i * 0.12; ton(480 + 130 * (i % 3), s, { typ: "triangle", a: 0.002, r: 0.06, laut: 0.07 }); rausch(s, { dauer: 0.02, f: 1700, q: 2, r: 0.015, laut: 0.06 }); } },
    // Die Abschrankung wird weggetragen
    "ksl-bau": (t, o) => { const h = Number(o?.hoehe) || 1; for (const [s, l] of [[0, 1], [0.13, 0.6]]) { ton(260 * h, t + s, { f2: 150 * h, gleit: 0.05, a: 0.002, r: 0.1, laut: 0.4 * l }); ton(590 * h, t + s, { typ: "triangle", a: 0.002, r: 0.09, laut: 0.1 * l }); rausch(t + s, { dauer: 0.04, f: 900, q: 1.5, r: 0.03, laut: 0.24 * l }); } rausch(t + 0.24, { dauer: 0.3, f: 420, q: 1, a: 0.06, r: 0.16, laut: 0.16 }); },
    // Der Stock auf der Motorhaube
    "ksl-stock": (t, o) => { const h = Number(o?.hoehe) || 1; ton(210 * h, t, { f2: 130 * h, gleit: 0.06, a: 0.002, r: 0.12, laut: 0.5 }); ton(446 * h, t, { typ: "triangle", a: 0.002, r: 0.1, laut: 0.14 }); rausch(t, { dauer: 0.025, f: 1000, q: 1.4, a: 0.002, r: 0.02, laut: 0.3 }); },
    // Blechschaden
    "ksl-crash": (t) => { ton(140, t, { f2: 38, gleit: 0.24, r: 0.35, laut: 0.7 }); rausch(t, { dauer: 0.34, typ: "lowpass", f: 2600, f2: 420, a: 0.002, r: 0.28, laut: 0.55 }); [233, 347, 518, 741].forEach((f, i) => ton(f, t + 0.004 * i, { typ: "square", f2: f * 0.86, gleit: 0.16, a: 0.002, r: 0.22 - i * 0.03, laut: 0.1, tief: 2000 })); for (let i = 0; i < 7; i += 1) ton(900 + 260 * (i % 4), t + 0.12 + i * 0.045, { typ: "triangle", a: 0.002, r: 0.05, laut: 0.035 }); },
    // Die Stossstange scheppert davon
    "ksl-blech": (t, o) => { const h = Number(o?.hoehe) || 1; [286, 431, 702].forEach((f, i) => ton(f * h, t, { typ: "triangle", a: 0.002, r: 0.2 - i * 0.05, laut: 0.24 - i * 0.05 })); rausch(t, { dauer: 0.05, f: 1300 * h, q: 1.6, a: 0.002, r: 0.04, laut: 0.28 }); },
    // Zwei schimpfen durcheinander, ohne Worte
    "ksl-schimpfen": (t) => { const red = (s0, basis, mund, n) => { let s = s0; for (let i = 0; i < n; i += 1) { const d = 0.05 + 0.05 * ((i * 7) % 3), f = basis * (1 + 0.22 * (((i * 5) % 4) - 1.5) / 1.5); ton(f, t + s, { typ: "sawtooth", f2: f * (i % 2 ? 0.86 : 1.12), gleit: d, a: 0.012, h: d, r: 0.04, laut: 0.2, tief: mund * (0.8 + 0.5 * ((i * 3) % 3) / 2) }); s += d + 0.075; } }; red(0, 128, 720, 8); red(0.28, 196, 980, 8); },
    "ksl-gerettet": (t) => { [[0, 262], [0.1, 330], [0.2, 392], [0.32, 523]].forEach(([s, f]) => { ton(f, t + s, { typ: "triangle", a: 0.005, r: 0.3, laut: 0.24 }); ton(f / 2, t + s, { a: 0.005, r: 0.2, laut: 0.12 }); }); },
    // === Kreisel: erzeugte Klänge – Ende ===
    // === Schneeballschlacht: erzeugte Klänge – Anfang ===
    // Der eigene Wurf: ein kurzer Zug durch die Luft, weit hinaus etwas tiefer
    "sbs-wurf": (t, o) => { const h = Number(o?.hoehe) || 1; rausch(t, { dauer: 0.17, f: 420 * h, f2: 980 * h, q: 1.2, a: 0.03, r: 0.1, laut: 0.4 }); ton(170 * h, t, { f2: 110 * h, gleit: 0.1, a: 0.006, r: 0.09, laut: 0.16 }); },
    // Ein Treffer: Der Ball zerplatzt, dumpf und pulvrig.
    "sbs-treffer": (t, o) => { const h = (Number(o?.hoehe) || 1) * (0.96 + Math.random() * 0.08); ton(185 * h, t, { f2: 72 * h, gleit: 0.07, a: 0.001, r: 0.13, laut: 0.6 }); rausch(t, { dauer: 0.06, typ: "lowpass", f: 2300 * h, f2: 700, a: 0.0008, r: 0.05, laut: 0.6 }); rausch(t + 0.03, { dauer: 0.24, f: 1250 * h, f2: 620, q: 0.7, a: 0.01, r: 0.2, laut: 0.18 }); },
    // … und mit jedem weiteren im Stehen klingt ein Holzstab eine Stufe höher.
    "sbs-serie": (t, o) => { const f = 196 * (Number(o?.hoehe) || 1); ton(f, t + 0.02, { a: 0.002, r: 0.34, laut: 0.4 }); ton(f * 3.93, t + 0.02, { a: 0.001, r: 0.06, laut: 0.07 }); ton(f * 0.5, t + 0.02, { a: 0.003, r: 0.2, laut: 0.16 }); },
    // Zwei Bälle treffen sich in der Luft.
    "sbs-luft": (t, o) => { const h = Number(o?.hoehe) || 1; rausch(t, { dauer: 0.1, f: 900 * h, f2: 480 * h, q: 0.8, a: 0.001, r: 0.09, laut: 0.6 }); ton(260 * h, t, { f2: 120 * h, gleit: 0.06, a: 0.001, r: 0.1, laut: 0.4 }); },
    // Daneben: Er sinkt in den Schnee.
    "sbs-daneben": (t) => { rausch(t, { dauer: 0.13, typ: "lowpass", f: 620, f2: 240, a: 0.004, r: 0.11, laut: 0.5 }); },
    // Der Pfannendeckel hält: Blech, kurz abgedämpft
    "sbs-deckel": (t) => { [[311, 0.34, 0.26], [497, 0.2, 0.2], [846, 0.13, 0.12], [1190, 0.06, 0.06]].forEach(([f, laut, r]) => ton(f, t, { a: 0.0008, r, laut })); rausch(t, { dauer: 0.05, typ: "lowpass", f: 1500, a: 0.0008, r: 0.045, laut: 0.4 }); },
    // Nichts mehr da: Der Handschuh wischt über den leeren Kamm.
    "sbs-leer": (t) => { rausch(t, { dauer: 0.15, f: 420, f2: 300, q: 1.4, a: 0.03, r: 0.1, laut: 0.4 }); rausch(t + 0.15, { dauer: 0.12, f: 340, f2: 240, q: 1.4, a: 0.02, r: 0.08, laut: 0.3 }); },
    // Hinunter hinter die Mauer: Jacke und Schnee
    "sbs-ducken": (t) => { rausch(t, { dauer: 0.16, typ: "lowpass", f: 900, f2: 260, a: 0.01, r: 0.13, laut: 0.4 }); ton(105, t + 0.06, { f2: 64, gleit: 0.06, a: 0.003, r: 0.09, laut: 0.34 }); },
    // Ein Ball ist fertig: zweimal drücken, dann liegt er auf dem Kamm. Je voller, desto höher.
    "sbs-form": (t, o) => { const h = Number(o?.hoehe) || 1; for (const [s, l] of [[0, 0.3], [0.06, 0.4]]) { rausch(t + s, { dauer: 0.045, f: 760 * h, f2: 420 * h, q: 2.4, a: 0.006, r: 0.035, laut: l }); } ton(200 * h, t + 0.12, { f2: 140 * h, gleit: 0.05, a: 0.002, r: 0.08, laut: 0.45 }); },
    // Er klatscht draussen an die Mauer.
    "sbs-wand": (t) => { const h = 0.9 + Math.random() * 0.2; ton(112 * h, t, { f2: 48 * h, gleit: 0.1, a: 0.001, r: 0.17, laut: 0.7 }); rausch(t, { dauer: 0.13, typ: "lowpass", f: 900 * h, f2: 260, a: 0.001, r: 0.11, laut: 0.5 }); },
    // Der Riesenball: Der Grosse stemmt ihn hoch …
    "sbs-stemmt": (t) => { rausch(t, { dauer: 1.3, typ: "lowpass", f: 190, f2: 420, a: 0.9, r: 0.3, laut: 0.5 }); for (let i = 0; i < 7; i += 1) rausch(t + 0.12 * i + 0.05, { dauer: 0.06, f: 330 + 30 * i, q: 2.2, a: 0.01, r: 0.04, laut: 0.16 + 0.02 * i }); },
    // … er kommt geflogen …
    "sbs-riese": (t) => { rausch(t, { dauer: 1.1, typ: "lowpass", f: 130, f2: 520, a: 0.85, r: 0.2, laut: 0.7 }); ton(58, t, { f2: 84, gleit: 1, a: 0.7, r: 0.3, laut: 0.3 }); },
    // … und begräbt den Kamm unter sich.
    "sbs-krach": (t) => { ton(82, t, { f2: 30, gleit: 0.35, a: 0.001, r: 0.5, laut: 0.75 }); rausch(t, { dauer: 0.5, typ: "lowpass", f: 1400, f2: 160, a: 0.001, r: 0.42, laut: 0.6 }); for (let i = 0; i < 5; i += 1) ton(130 - 9 * i, t + 0.22 + 0.075 * i, { f2: 70, gleit: 0.05, a: 0.002, r: 0.07, laut: 0.2 }); },
    // Einer hat geworfen: ein Zug, der näher kommt
    "sbs-kommt": (t, o) => { const h = Number(o?.hoehe) || 1; rausch(t, { dauer: 0.62, f: 260 * h, f2: 720 * h, q: 1.7, a: 0.5, r: 0.1, laut: 0.4 }); },
    // Mitten ins Gesicht, und die Mütze segelt davon.
    "sbs-muetze": (t) => { ton(150, t, { f2: 52, gleit: 0.12, a: 0.001, r: 0.22, laut: 0.7 }); rausch(t, { dauer: 0.16, typ: "lowpass", f: 1900, f2: 420, a: 0.0008, r: 0.14, laut: 0.65 }); ton(247, t + 0.13, { f2: 392, gleit: 0.16, a: 0.03, r: 0.14, laut: 0.16 }); ton(392, t + 0.3, { f2: 147, gleit: 0.42, a: 0.02, h: 0.1, r: 0.34, laut: 0.16, vib: 9 }); },
    // Sie ist wieder da: zwei warme Stäbe und Wolle auf dem Kopf
    "sbs-zurueck": (t) => { [[196, 0], [294, 0.1], [392, 0.2]].forEach(([f, s]) => { ton(f, t + s, { a: 0.003, r: 0.4, laut: 0.28 }); ton(f * 3.93, t + s, { a: 0.001, r: 0.05, laut: 0.04 }); }); rausch(t + 0.42, { dauer: 0.1, typ: "lowpass", f: 600, f2: 260, a: 0.006, r: 0.08, laut: 0.4 }); },
    // Ein Schlitten fährt vorbei: Kufen und eine alte Kuhglocke
    "sbs-schlitten": (t) => { rausch(t, { dauer: 1.5, f: 480, f2: 360, q: 1.1, a: 0.4, r: 0.7, laut: 0.3 }); for (let i = 0; i < 5; i += 1) { const s = t + 0.1 + i * 0.25; [[349, 0.17, 0.2], [556, 0.1, 0.13], [912, 0.03, 0.06]].forEach(([f, laut, r]) => ton(f * (i % 2 ? 0.94 : 1), s, { a: 0.001, r, laut })); } },
    // Seine Ladung landet auf dem eigenen Kamm: sechs Bälle hintereinander.
    "sbs-nachschub": (t) => { for (let i = 0; i < 6; i += 1) { ton(150 + 16 * i, t + 0.12 + i * 0.065, { f2: 100 + 11 * i, gleit: 0.05, a: 0.002, r: 0.08, laut: 0.4 }); rausch(t + 0.12 + i * 0.065, { dauer: 0.04, typ: "lowpass", f: 900, a: 0.002, r: 0.035, laut: 0.26 }); } },
    // Ski auf hartem Schnee
    "sbs-ski": (t) => { rausch(t, { dauer: 0.9, f: 620, f2: 900, q: 0.8, a: 0.25, r: 0.45, laut: 0.34 }); rausch(t + 0.5, { dauer: 0.3, f: 1000, f2: 520, q: 0.9, a: 0.04, r: 0.2, laut: 0.34 }); },
    // Geduckt hört man sie kommen: ein Schritt im Schnee
    "sbs-schritt": (t, o) => { const h = Number(o?.hoehe) || 1; rausch(t, { dauer: 0.08, f: 430 * h, f2: 300 * h, q: 1.8, a: 0.008, r: 0.06, laut: 0.5 }); rausch(t + 0.04, { dauer: 0.06, f: 800 * h, q: 2.6, a: 0.006, r: 0.045, laut: 0.18 }); },
    // Einer ist an der Mauer und kratzt schon den Schnee zusammen.
    "sbs-schaben": (t) => { for (const [s, f] of [[0, 360], [0.2, 420], [0.4, 480]]) rausch(t + s, { dauer: 0.16, f, f2: f * 1.7, q: 1.5, a: 0.06, r: 0.08, laut: 0.42 }); },
    // Der Platz gehört einem: ein tiefer Dreiklang auf Holz
    "sbs-geraeumt": (t) => { [[147, 0], [196, 0.09], [247, 0.18], [294, 0.27]].forEach(([f, s], i) => { ton(f, t + s, { a: 0.003, r: i === 3 ? 0.8 : 0.45, laut: 0.28 }); ton(f * 2, t + s, { a: 0.002, r: 0.22, laut: 0.07 }); ton(f * 3.93, t + s, { a: 0.001, r: 0.05, laut: 0.04 }); }); },
    // Dann rutscht das Dach leer.
    // Eingeseift: rundherum Schnee ins Gesicht
    "sbs-seife": (t) => { for (let i = 0; i < 8; i += 1) { const auf = i % 2 === 0; rausch(t + 0.1 + i * 0.13, { dauer: 0.15, f: auf ? 380 : 760, f2: auf ? 760 : 400, q: 1.2, a: 0.05, r: 0.07, laut: 0.44 - i * 0.02 }); } ton(118, t + 1.25, { f2: 62, gleit: 0.1, a: 0.002, r: 0.18, laut: 0.5 }); },
    // Der letzte Ball: satt mitten ins Bild, dann rutscht es hinunter
    "sbs-ende": (t) => { ton(96, t + 0.14, { f2: 34, gleit: 0.3, a: 0.001, r: 0.5, laut: 0.8 }); rausch(t + 0.14, { dauer: 0.32, typ: "lowpass", f: 1700, f2: 260, a: 0.001, r: 0.28, laut: 0.65 }); rausch(t + 0.5, { dauer: 1.1, typ: "lowpass", f: 520, f2: 200, a: 0.3, r: 0.7, laut: 0.4 }); ton(84, t + 1.5, { f2: 46, gleit: 0.1, a: 0.002, r: 0.16, laut: 0.4 }); },
    // … und dahinter klatschen sie in die Fäustlinge.
    "sbs-jubel": (t) => { for (let i = 0; i < 20; i += 1) { const s = t + 0.55 + i * 0.062 + Math.random() * 0.03, h = 0.8 + Math.random() * 0.5; rausch(s, { dauer: 0.06, f: 470 * h, f2: 300 * h, q: 1.1, a: 0.002, r: 0.05, laut: 0.2 + 0.14 * Math.random() }); ton(150 * h, s, { f2: 95 * h, gleit: 0.03, a: 0.001, r: 0.04, laut: 0.14 }); } },
    // === Schneeballschlacht: erzeugte Klänge – Ende ===
    // === Gruppenfoto: erzeugte Klänge – Anfang ===
    // «Hm?» – jemand schaut auf. hoehe: Kinder hoch, Männer tief.
    "gfo-he": (t, o) => { const h = (Number(o?.hoehe) || 1) * (0.97 + Math.random() * 0.06); ton(148 * h, t, { typ: "sawtooth", f2: 212 * h, gleit: 0.075, a: 0.008, h: 0.035, r: 0.07, laut: 0.3, tief: 820 * Math.sqrt(h) }); ton(296 * h, t, { f2: 424 * h, gleit: 0.075, a: 0.008, h: 0.03, r: 0.06, laut: 0.14 }); rausch(t, { dauer: 0.05, f: 900 * h, q: 1.2, a: 0.004, r: 0.04, laut: 0.1 }); },
    // Der Hund: ein Laut, kurz und trocken.
    "gfo-wuff": (t, o) => { const h = Number(o?.hoehe) || 1; ton(210 * h, t, { typ: "sawtooth", f2: 105 * h, gleit: 0.07, a: 0.004, h: 0.02, r: 0.07, laut: 0.4, tief: 900 * h }); rausch(t, { dauer: 0.08, f: 620 * h, f2: 320 * h, q: 1.1, a: 0.003, r: 0.06, laut: 0.45 }); },
    // Der Verschluss: Der Spiegel schlägt hoch, der Vorhang läuft durch, dann zieht der Hebel den Film weiter.
    "gfo-klick": (t) => { ton(168, t, { f2: 62, gleit: 0.045, a: 0.0008, r: 0.08, laut: 0.62 }); rausch(t, { dauer: 0.035, typ: "lowpass", f: 3200, f2: 700, a: 0.0006, r: 0.03, laut: 0.7 }); rausch(t + 0.062, { dauer: 0.03, f: 1900, f2: 900, q: 0.9, a: 0.0006, r: 0.026, laut: 0.5 }); ton(120, t + 0.064, { f2: 70, gleit: 0.03, a: 0.001, r: 0.05, laut: 0.34 }); for (let i = 0; i < 7; i += 1) rausch(t + 0.24 + i * 0.034, { dauer: 0.012, f: 1150 + i * 70, q: 2.2, a: 0.0006, r: 0.01, laut: 0.17 }); },
    // Ein Foto im Kasten; lachen alle, klingt es weiter hinauf.
    "gfo-punkte": (t, o) => { const n = Math.min(4, Math.max(1, Number(o?.n) || 2)); [55, 59, 62, 67].slice(0, n).forEach((m, i) => { ton(note(m), t + 0.1 + i * 0.07, { a: 0.003, r: 0.3, laut: 0.3 }); ton(note(m + 12), t + 0.1 + i * 0.07, { a: 0.002, r: 0.1, laut: 0.1 }); }); },
    // Alle lachen: mehrere Stimmen, o.n davon, jede ein wenig anders.
    "gfo-lachen": (t, o) => { const n = Math.min(6, Math.max(2, Number(o?.n) || 3)); for (let k = 0; k < n; k += 1) { const f = [132, 208, 158, 246, 118, 292][k] * (0.96 + Math.random() * 0.08), s = Math.random() * 0.06; for (let i = 0; i < 4; i += 1) { ton(f * (1.16 - i * 0.06), t + s + i * (0.118 + k * 0.006), { typ: "sawtooth", f2: f * (1.0 - i * 0.05), gleit: 0.06, a: 0.008, h: 0.012, r: 0.05, laut: 0.16 / Math.sqrt(n), tief: 880 }); rausch(t + s + i * (0.118 + k * 0.006), { dauer: 0.05, f: 950 + f, q: 1, a: 0.005, r: 0.04, laut: 0.14 / Math.sqrt(n) }); } } },
    // Die Gesellschaft zieht weiter: zwei Glockenschläge, tief und weich.
    "gfo-ort": (t) => { [[196, 0.16], [147, 0.42]].forEach(([f, s]) => { ton(f, t + s, { a: 0.003, r: 0.9, laut: 0.3 }); ton(f * 2.01, t + s, { a: 0.002, r: 0.5, laut: 0.12 }); ton(f * 2.99, t + s, { a: 0.002, r: 0.24, laut: 0.06 }); }); },
    // Jemand hat genug: die Luft geht hinaus.
    "gfo-weg": (t, o) => { const h = Number(o?.hoehe) || 1; rausch(t, { dauer: 0.13, f: 560 * h, f2: 330 * h, q: 0.9, a: 0.02, r: 0.09, laut: 0.34 }); ton(190 * h, t, { f2: 142 * h, gleit: 0.1, a: 0.012, r: 0.08, laut: 0.16 }); },
    // «Hmpf!» – angetippt, obwohl er schon schaute: Der Ton fällt, statt zu steigen, und die Luft geht durch die Nase.
    "gfo-hmpf": (t, o) => { const h = Number(o?.hoehe) || 1; ton(186 * h, t, { typ: "sawtooth", f2: 104 * h, gleit: 0.13, a: 0.008, h: 0.06, r: 0.09, laut: 0.32, tief: 640 * Math.sqrt(h) }); ton(372 * h, t, { f2: 208 * h, gleit: 0.13, a: 0.008, h: 0.05, r: 0.08, laut: 0.14 }); rausch(t + 0.1, { dauer: 0.13, f: 720 * h, f2: 380 * h, q: 0.9, a: 0.012, r: 0.09, laut: 0.3 }); },
    "gfo-baby": (t, o) => { const h = Number(o?.hoehe) || 1; [0, 0.26].forEach((s, i) => { ton((395 - i * 25) * h, t + s, { typ: "sawtooth", f2: (330 - i * 20) * h, gleit: 0.18, a: 0.02, h: 0.1, r: 0.09, laut: 0.24, tief: 1250, vib: 9 }); rausch(t + s, { dauer: 0.16, f: 1000, q: 1.2, a: 0.02, r: 0.08, laut: 0.1 }); }); },
    // Einer bläst wieder in sein Instrument.
    "gfo-tuba": (t, o) => { const h = Number(o?.hoehe) || 1; ton(87 * h, t, { typ: "sawtooth", a: 0.03, h: 0.09, r: 0.1, laut: 0.34, tief: 520 * h }); ton(87 * h, t, { a: 0.02, h: 0.09, r: 0.12, laut: 0.36 }); },
    "gfo-vogel": (t) => { [0, 0.19, 0.36].forEach((s, i) => { ton(520 - i * 30, t + s, { typ: "sawtooth", f2: 360 - i * 20, gleit: 0.11, a: 0.012, h: 0.03, r: 0.07, laut: 0.22, tief: 1500 }); rausch(t + s, { dauer: 0.12, f: 1100, f2: 760, q: 1.6, a: 0.012, r: 0.07, laut: 0.16 }); }); },
    "gfo-schaf": (t, o) => { const h = Number(o?.hoehe) || 1; ton(262 * h, t, { typ: "sawtooth", f2: 218 * h, gleit: 0.4, a: 0.03, h: 0.3, r: 0.14, laut: 0.34, tief: 1100 * h, vib: 8 }); ton(524 * h, t, { f2: 436 * h, gleit: 0.4, a: 0.03, h: 0.26, r: 0.12, laut: 0.1, vib: 8 }); rausch(t, { dauer: 0.42, f: 900 * h, q: 1.6, a: 0.04, r: 0.14, laut: 0.12 }); },
    // Gläser auf dem Tablett
    "gfo-kellner": (t) => { [[930, 0], [1180, 0.09], [840, 0.2], [1060, 0.33]].forEach(([f, s]) => { ton(f, t + s, { a: 0.001, r: 0.16, laut: 0.16 }); ton(f * 1.51, t + s, { a: 0.001, r: 0.07, laut: 0.05 }); }); },
    "gfo-glas": (t) => { for (let i = 0; i < 6; i += 1) { const f = 780 + Math.random() * 520, s = i * 0.045; ton(f, t + s, { a: 0.001, r: 0.1, laut: 0.18 }); } rausch(t, { dauer: 0.2, typ: "lowpass", f: 700, f2: 300, a: 0.01, r: 0.14, laut: 0.3 }); },
    // Eine Rakete steigt, 1,3 Sekunden lang …
    "gfo-rakete": (t) => { ton(240, t, { f2: 690, gleit: 1.2, a: 0.08, h: 1.0, r: 0.16, laut: 0.16 }); rausch(t, { dauer: 1.25, f: 700, f2: 1500, q: 0.8, a: 0.05, r: 0.2, laut: 0.24 }); },
    // … und knallt.
    "gfo-knall": (t) => { ton(120, t, { f2: 40, gleit: 0.12, a: 0.001, r: 0.34, laut: 0.7 }); rausch(t, { dauer: 0.4, typ: "lowpass", f: 2200, f2: 240, a: 0.001, r: 0.34, laut: 0.6 }); for (let i = 0; i < 12; i += 1) rausch(t + 0.16 + Math.random() * 0.55, { dauer: 0.02, f: 1300 + Math.random() * 900, q: 1.5, a: 0.0006, r: 0.016, laut: 0.16 }); },
    // «Haa … haa …»: Gleich niest er.
    "gfo-haa": (t) => { [0, 0.42].forEach((s, i) => { ton(168 + i * 34, t + s, { typ: "sawtooth", f2: 214 + i * 50, gleit: 0.26, a: 0.05, h: 0.16, r: 0.07, laut: 0.24, tief: 900 }); rausch(t + s, { dauer: 0.28, f: 820 + i * 240, q: 1, a: 0.06, r: 0.08, laut: 0.24 }); }); },
    "gfo-hatschi": (t) => { rausch(t, { dauer: 0.15, f: 2300, f2: 1300, q: 0.7, a: 0.002, r: 0.12, laut: 0.75 }); ton(300, t, { typ: "sawtooth", f2: 130, gleit: 0.11, a: 0.003, h: 0.03, r: 0.1, laut: 0.4, tief: 1100 }); ton(96, t, { f2: 50, gleit: 0.08, a: 0.002, r: 0.12, laut: 0.4 }); },
    "gfo-grollen": (t) => { rausch(t, { dauer: 1.4, typ: "lowpass", f: 210, f2: 80, a: 0.2, r: 1.0, laut: 0.7 }); [0.1, 0.46, 0.8].forEach((s, i) => ton(56 - i * 6, t + s, { f2: 36, gleit: 0.3, a: 0.06, r: 0.4, laut: 0.3 })); },
    // Der Regen bricht los, und die Schirme gehen auf.
    "gfo-schirme": (t) => { rausch(t, { dauer: 1.6, f: 1500, f2: 1100, q: 0.4, a: 0.1, r: 0.6, laut: 0.3 }); for (let i = 0; i < 6; i += 1) { const s = 0.14 + i * 0.075; ton(190 + Math.random() * 60, t + s, { f2: 90, gleit: 0.05, a: 0.001, r: 0.08, laut: 0.4 }); rausch(t + s, { dauer: 0.06, typ: "lowpass", f: 1500, f2: 400, a: 0.001, r: 0.05, laut: 0.42 }); } },
    // Einer hat nicht geschaut: Die Tuba sagt, was alle denken.
    "gfo-ende": (t, o) => { const h = Number(o?.hoehe) || 1; [[116.5, 0.62, 0.16], [110, 0.84, 0.16], [87.3, 1.06, 0.5]].forEach(([f, s, d], i) => { ton(f * h, t + s, { typ: "sawtooth", f2: i === 2 ? f * 0.94 * h : null, gleit: 0.5, a: 0.025, h: d * 0.7, r: 0.12 + d * 0.3, laut: 0.34, tief: 560, vib: i === 2 ? 5 : 0 }); ton(f * h, t + s, { a: 0.02, h: d * 0.7, r: 0.14 + d * 0.3, laut: 0.36 }); }); rausch(t + 0.1, { dauer: 0.07, typ: "lowpass", f: 1400, f2: 420, a: 0.001, r: 0.06, laut: 0.4 }); },
    // === Gruppenfoto: erzeugte Klänge – Ende ===
    // === Hochwasser: erzeugte Klänge – Anfang ===
    // Das Mühlrad: eine Schaufel klatscht ins Wasser, im Haus klappert der Rüttelschuh.
    "hws-muehle": (t, o) => { const h = Number(o?.hoehe) || 1; ton(168 * h, t, { typ: "triangle", f2: 104 * h, gleit: 0.05, a: 0.002, r: 0.11, tief: 900, laut: 0.5 }); rausch(t, { dauer: 0.07, typ: "lowpass", f: 760, f2: 300, a: 0.004, r: 0.08, laut: 0.28 }); ton(212 * h, t + 0.085, { typ: "triangle", f2: 150 * h, gleit: 0.04, a: 0.002, r: 0.07, tief: 1000, laut: 0.26 }); },
    // Das Sägeblatt zieht einmal hin und einmal her durch das Holz.
    "hws-saege": (t, o) => { const h = Number(o?.hoehe) || 1; rausch(t, { dauer: 0.13, f: 620 * h, f2: 1180 * h, q: 1.1, a: 0.02, r: 0.05, laut: 0.4 }); rausch(t + 0.15, { dauer: 0.12, f: 1050 * h, f2: 540 * h, q: 1.1, a: 0.02, r: 0.06, laut: 0.3 }); ton(118 * h, t, { typ: "sawtooth", f2: 138 * h, gleit: 0.12, a: 0.015, h: 0.1, r: 0.12, tief: 520, laut: 0.2 }); },
    // Der Generator nimmt Schwung auf: ein sattes Brummen in der Quinte.
    "hws-kraftwerk": (t, o) => { const h = Number(o?.hoehe) || 1; ton(98 * h, t, { typ: "sawtooth", f2: 104 * h, gleit: 0.2, a: 0.03, h: 0.1, r: 0.22, tief: 460, laut: 0.34 }); ton(147 * h, t + 0.02, { typ: "triangle", f2: 156 * h, gleit: 0.2, a: 0.03, h: 0.08, r: 0.24, tief: 800, laut: 0.3 }); rausch(t, { dauer: 0.03, typ: "lowpass", f: 900, f2: 300, r: 0.05, laut: 0.3 }); },
    // Ein Stück talabwärts: drei Rufe wie von einem Alphorn, weit weg.
    "hws-gegend": (t) => [[46, 0, 0.16], [53, 0.24, 0.14], [58, 0.46, 0.5]].forEach(([m, s, h]) => { ton(note(m), t + s, { typ: "sawtooth", a: 0.045, h, r: 0.26, laut: 0.13, tief: 640, vib: 4 }); ton(note(m), t + s, { typ: "triangle", a: 0.05, h, r: 0.3, laut: 0.28 }); }),
    // Baumstämme kommen: Holz schlägt an Holz, hohl und nass.
    "hws-stamm": (t) => { [[0, 128], [0.13, 104], [0.31, 142]].forEach(([s, f], i) => { ton(f, t + s, { typ: "triangle", f2: f * 0.7, gleit: 0.05, a: 0.002, r: 0.13, tief: 700, laut: 0.5 - i * 0.1 }); rausch(t + s, { dauer: 0.03, typ: "lowpass", f: 620, f2: 240, r: 0.05, laut: 0.3 }); }); },
    // Der Stamm rammt den Damm: ein Schlag, dann bricht die Erde weg.
    "hws-ramme": (t) => { ton(138, t, { f2: 42, gleit: 0.12, a: 0.001, r: 0.26, laut: 0.65 }); rausch(t, { dauer: 0.1, typ: "lowpass", f: 900, f2: 200, a: 0.001, r: 0.14, laut: 0.55 }); for (let i = 0; i < 6; i += 1) rausch(t + 0.1 + i * 0.055, { dauer: 0.03, typ: "lowpass", f: 760 - i * 70, f2: 240, a: 0.002, r: 0.04, laut: 0.34 - i * 0.045 }); },
    // Der Hang bricht auf: ein Schluck aus der Tiefe, dann schiesst es.
    "hws-quelle": (t) => { ton(84, t, { f2: 196, gleit: 0.14, a: 0.01, h: 0.06, r: 0.1, laut: 0.55 }); ton(110, t + 0.16, { f2: 240, gleit: 0.1, a: 0.006, h: 0.03, r: 0.08, laut: 0.35 }); rausch(t + 0.1, { dauer: 0.75, typ: "lowpass", f: 320, f2: 980, a: 0.08, r: 0.45, laut: 0.5 }); },
    // Keine Erde mehr: Die Schaufel kratzt über den Stein.
    "hws-leer": (t) => { rausch(t, { dauer: 0.1, f: 680, f2: 420, q: 1.6, a: 0.01, r: 0.05, laut: 0.5 }); ton(150, t + 0.02, { typ: "triangle", f2: 118, gleit: 0.06, r: 0.07, tief: 700, laut: 0.25 }); },
    // Eine Ladung Erde schlägt auf, dumpf und schwer; festgestampft klingt sie tiefer (hoehe).
    "hws-damm": (t, o) => { const h = Number(o?.hoehe) || 1; ton(112 * h, t, { f2: 46 * h, gleit: 0.07, a: 0.001, r: 0.13, laut: 0.7 }); rausch(t, { dauer: 0.05, typ: "lowpass", f: 620 * h, f2: 180, a: 0.001, r: 0.09, laut: 0.55 }); rausch(t + 0.07, { dauer: 0.1, typ: "lowpass", f: 420, f2: 220, a: 0.02, r: 0.08, laut: 0.22 }); },
    // Die letzten Sekunden vor der Flut: ein Holzschlegel auf den Pfahl, kurz und tief.
    "hws-uhr": (t, o) => { const h = Number(o?.hoehe) || 1; ton(146 * h, t, { typ: "triangle", f2: 108 * h, gleit: 0.03, a: 0.001, r: 0.08, tief: 640, laut: 0.6 }); rausch(t, { dauer: 0.02, typ: "lowpass", f: 520, f2: 240, a: 0.001, r: 0.03, laut: 0.3 }); },
    // Die Flut kommt: Der Berg grollt, dann schiebt sich die Wand aus Wasser und Geröll heran.
    "hws-flut": (t) => { ton(52, t, { f2: 74, gleit: 0.9, a: 0.25, h: 0.5, r: 0.7, laut: 0.45 }); rausch(t, { dauer: 1.7, typ: "lowpass", f: 130, f2: 620, a: 0.5, r: 0.9, laut: 0.8 }); [0.34, 0.55, 0.7, 0.92, 1.08].forEach((s, i) => { ton(92 - i * 5, t + s, { f2: 48, gleit: 0.06, a: 0.002, r: 0.1, laut: 0.34 }); rausch(t + s, { dauer: 0.03, typ: "lowpass", f: 480, f2: 200, r: 0.05, laut: 0.28 }); }); },
    // Wasser im Haus: Jemand läutet die Glocke neben der Tür, zweimal.
    "hws-alarm": (t) => { for (const [s, l] of [[0, 1], [0.34, 0.8]]) [[196, 0.3], [392, 0.16], [541, 0.1], [760, 0.045]].forEach(([f, q], i) => ton(f, t + s, { typ: i ? "sine" : "triangle", a: 0.002, r: 0.62 - i * 0.1, laut: q * l })); },
    "hws-donner": (t, o) => { const h = Number(o?.hoehe) || 1; rausch(t, { dauer: 0.1, f: 620 * h, f2: 220, q: 0.5, a: 0.002, r: 0.12, laut: 0.35 }); rausch(t + 0.06, { dauer: 2.1, typ: "lowpass", f: 260 * h, f2: 70, a: 0.06, r: 1.5, laut: 0.8 }); rausch(t + 0.55, { dauer: 0.9, typ: "lowpass", f: 190 * h, f2: 80, a: 0.2, r: 0.6, laut: 0.5 }); },
    // Das Haus läuft voll: ein Schwall, es gluckert durch alle Zimmer, und die Badeente meldet sich.
    "hws-ende": (t) => { rausch(t, { dauer: 0.9, typ: "lowpass", f: 1000, f2: 240, a: 0.02, r: 0.6, laut: 0.6 }); ton(112, t, { f2: 44, gleit: 0.18, a: 0.002, r: 0.28, laut: 0.55 }); [0.34, 0.52, 0.66, 0.86, 0.98].forEach((s, i) => ton(118 + (i % 3) * 34, t + s, { f2: 210 + (i % 3) * 40, gleit: 0.07, a: 0.006, h: 0.02, r: 0.06, laut: 0.4 - i * 0.04 })); ton(392, t + 1.34, { typ: "sawtooth", f2: 262, gleit: 0.12, a: 0.008, h: 0.05, r: 0.06, tief: 1100, laut: 0.24 }); ton(360, t + 1.56, { typ: "sawtooth", f2: 236, gleit: 0.13, a: 0.008, h: 0.05, r: 0.07, tief: 1000, laut: 0.2 }); },
    // === Hochwasser: erzeugte Klänge – Ende ===
    // === Kofferraum: erzeugte Klänge – Anfang ===
    // Vom Boden genommen: ein Griff, der kurz knarzt
    "kfr-nimm": (t, o) => { const h = Number(o?.hoehe) || 1; rausch(t, { dauer: 0.05, f: 620 * h, f2: 980 * h, q: 1.4, a: 0.004, r: 0.04, laut: 0.4 }); ton(150 * h, t, { f2: 205 * h, gleit: 0.05, a: 0.003, r: 0.07, laut: 0.3 }); },
    // Auf den Teppich gelegt: unten immer derselbe dumpfe Boden, darüber das Material
    "kfr-legen": (t, o) => {
      const h = Number(o?.hoehe) || 1, v = 0.98 + Math.random() * 0.04, m = o?.stoff; ton(112 * h * v, t, { f2: 58 * h, gleit: 0.07, a: 0.001, r: 0.15, laut: 0.62 }); rausch(t, { dauer: 0.07, typ: "lowpass", f: 480, a: 0.001, r: 0.065, laut: 0.5 });
      if (m === "leder") { rausch(t, { dauer: 0.05, f: 780 * h, q: 1.2, a: 0.001, r: 0.045, laut: 0.42 }); ton(290 * h, t + 0.004, { typ: "triangle", f2: 210 * h, gleit: 0.03, a: 0.001, r: 0.045, laut: 0.16 }); }
      else if (m === "holz") { [310, 496].forEach((f, i) => ton(f * h * v, t, { typ: "triangle", a: 0.001, r: 0.07 - i * 0.025, laut: 0.3 - i * 0.12 })); }
      else if (m === "saiten") { [165, 247, 330].forEach((f, i) => ton(f, t + 0.01 + i * 0.012, { typ: "triangle", a: 0.002, r: 0.55, laut: 0.11, tief: 900 })); }
      else if (m === "plastik") { ton(235 * h * v, t, { typ: "triangle", f2: 185 * h, gleit: 0.03, a: 0.001, r: 0.06, laut: 0.3 }); rausch(t, { dauer: 0.03, f: 1250, q: 1.6, a: 0.0006, r: 0.028, laut: 0.3 }); }
      else if (m === "metall") { [[430, 0.16, 0.16], [705, 0.08, 0.1]].forEach(([f, laut, r]) => ton(f * v, t, { a: 0.001, r, laut })); rausch(t, { dauer: 0.03, f: 1500, q: 1, a: 0.0006, r: 0.028, laut: 0.3 }); }
      else if (m === "gummi") { ton(175 * h * v, t + 0.004, { f2: 285 * h, gleit: 0.06, a: 0.003, r: 0.09, laut: 0.34 }); rausch(t, { dauer: 0.07, f: 420, q: 3, a: 0.002, r: 0.06, laut: 0.3 }); }
      else if (m === "frucht") { ton(205 * v, t, { f2: 128, gleit: 0.05, a: 0.001, r: 0.1, laut: 0.42 }); }
      else rausch(t, { dauer: 0.11, f: 460 * h, f2: 250, q: 0.8, a: 0.004, r: 0.1, laut: 0.55 });
    },
    // Gedreht: einmal über den Stoff gewischt, und es sitzt
    "kfr-dreh": (t, o) => { const h = Number(o?.hoehe) || 1; rausch(t, { dauer: 0.075, f: 420 * h, f2: 900 * h, q: 1.6, a: 0.02, r: 0.05, laut: 0.42 }); ton(225 * h, t + 0.05, { typ: "triangle", f2: 170 * h, gleit: 0.03, a: 0.001, r: 0.05, laut: 0.3 }); },
    // Passt nicht: Es rutscht an seinen Platz zurück.
    "kfr-zurueck": (t) => { rausch(t, { dauer: 0.16, f: 560, f2: 240, q: 1.1, a: 0.02, r: 0.12, laut: 0.42 }); ton(150, t + 0.11, { f2: 88, gleit: 0.06, a: 0.002, r: 0.1, laut: 0.4 }); },
    // Der Deckel: Luft, Blech, Schloss
    "kfr-deckel": (t, o) => { const h = Number(o?.hoehe) || 1; ton(94 * h, t, { f2: 40 * h, gleit: 0.12, a: 0.001, r: 0.26, laut: 0.85 }); rausch(t, { dauer: 0.14, typ: "lowpass", f: 1100, f2: 180, a: 0.001, r: 0.13, laut: 0.75 }); ton(208 * h, t, { typ: "triangle", f2: 168 * h, gleit: 0.06, a: 0.001, r: 0.1, laut: 0.24 }); rausch(t + 0.045, { dauer: 0.025, f: 1350, q: 1.5, a: 0.0006, r: 0.022, laut: 0.4 }); ton(330 * h, t + 0.045, { a: 0.0006, r: 0.03, laut: 0.16 }); },
    // Randvoll: derselbe Knall, und das Auto hupt zweimal kurz zum Abschied, je Stufe ein wenig höher.
    "kfr-randvoll": (t, o) => {
      const h = Number(o?.hoehe) || 1, k = Math.min(8, Math.max(0, (Number(o?.stufe) || 2) - 2)), f = 174 * Math.pow(2, [0, 2, 4, 5, 7, 9, 11, 12, 14][k] / 12); ton(90 * h, t, { f2: 38 * h, gleit: 0.13, a: 0.001, r: 0.3, laut: 0.9 }); rausch(t, { dauer: 0.15, typ: "lowpass", f: 1200, f2: 180, a: 0.001, r: 0.14, laut: 0.75 }); rausch(t + 0.045, { dauer: 0.025, f: 1350, q: 1.5, a: 0.0006, r: 0.022, laut: 0.35 });
      [[0.17, 0.05], [0.3, 0.13]].forEach(([d, l]) => [1, 1.26, 1.5].forEach((v, i) => ton(f * v, t + d, { typ: "sawtooth", a: 0.008, h: l, r: 0.05, laut: 0.15 - i * 0.03, tief: 1250 })));
    },
    // Noch nicht halb voll, oder die Serie ist weg: Der Deckel federt zurück.
    "kfr-nein": (t, o) => { const h = Number(o?.hoehe) || 1; [0, 0.085].forEach((d, i) => { ton((126 - i * 18) * h, t + d, { typ: "triangle", f2: (92 - i * 14) * h, gleit: 0.05, a: 0.002, r: 0.08, laut: 0.5 - i * 0.1 }); }); rausch(t, { dauer: 0.05, typ: "lowpass", f: 500, a: 0.001, r: 0.045, laut: 0.35 }); },
    // Abfahrt: Gas, und er zieht davon.
    "kfr-motor": (t, o) => { const h = Number(o?.hoehe) || 1; ton(58 * h, t + 0.08, { typ: "sawtooth", f2: 118 * h, gleit: 0.5, a: 0.05, h: 0.2, r: 0.42, laut: 0.34, tief: 420, vib: 22 }); rausch(t + 0.08, { dauer: 0.7, f: 300, f2: 620, q: 0.8, a: 0.08, r: 0.4, laut: 0.24 }); },
    // Hinten schliesst einer auf: ausrollen und ein kurzes Bremsen
    "kfr-hinten": (t, o) => { const h = Number(o?.hoehe) || 1; ton(104 * h, t, { typ: "sawtooth", f2: 56 * h, gleit: 0.4, a: 0.06, h: 0.12, r: 0.28, laut: 0.24, tief: 330, vib: 18 }); rausch(t + 0.3, { dauer: 0.13, f: 820 * h, f2: 640 * h, q: 5, a: 0.03, r: 0.08, laut: 0.2 }); },
    // Ungeduld: eine müde Zweiklanghupe
    "kfr-hupe": (t, o) => { const h = Number(o?.hoehe) || 1, l = 0.1 + Math.random() * 0.12; [233, 294].forEach((f) => ton(f * h, t, { typ: "sawtooth", a: 0.012, h: l, r: 0.06, laut: 0.2, tief: 950 })); },
    // Der Zug fährt durch: Räder über die Schienenstösse
    "kfr-bahn": (t) => { rausch(t, { dauer: 1.9, typ: "lowpass", f: 260, f2: 420, a: 0.5, r: 0.9, laut: 0.5 }); for (let i = 0; i < 7; i += 1) for (const d of [0, 0.075]) { const s = t + 0.15 + i * 0.22 + d, k = 1 - Math.abs(i - 3) / 5; ton(128, s, { f2: 82, gleit: 0.03, a: 0.001, r: 0.05, laut: 0.34 * k }); rausch(s, { dauer: 0.03, f: 760, q: 1.4, a: 0.001, r: 0.026, laut: 0.28 * k }); } },
    // Wuff – ein kleiner Hund mit grosser Meinung
    "kfr-hund": (t, o) => { const h = (Number(o?.hoehe) || 1) * (0.97 + Math.random() * 0.06); [0, 0.19].forEach((d, i) => { ton(330 * h, t + d, { typ: "sawtooth", f2: 165 * h, gleit: 0.09, a: 0.006, h: 0.02, r: 0.07, laut: 0.4 - i * 0.08, tief: 1100 }); rausch(t + d, { dauer: 0.09, f: 700 * h, f2: 420 * h, q: 1.8, a: 0.005, r: 0.07, laut: 0.4 }); }); },
    // Neue Ferien: drei Griffe auf der Gitarre, die hinten im Auto liegt
    "kfr-ferien": (t) => { [131, 196, 262, 330, 392].forEach((f, i) => ton(f, t + 0.3 + i * 0.04, { typ: "triangle", a: 0.002, r: 0.95, laut: 0.19 - i * 0.02, tief: 1300 })); [175, 262, 349, 440].forEach((f, i) => ton(f, t + 0.72 + i * 0.03, { typ: "triangle", a: 0.002, r: 1.1, laut: 0.17 - i * 0.02, tief: 1300 })); },
    // Einer steht auf dem Gleis: Die Schranke läutet.
    "kfr-gleis": (t) => { for (let i = 0; i < 6; i += 1) [392, 587].forEach((f, k) => ton(f * (i % 2 ? 0.89 : 1), t + i * 0.2, { a: 0.002, r: 0.24, laut: 0.26 - k * 0.12 })); rausch(t, { dauer: 0.3, f: 420, f2: 260, q: 2, a: 0.02, r: 0.2, laut: 0.24 }); },
    // Der Zug bremst, bis er steht.
    "kfr-bremse": (t) => { rausch(t, { dauer: 1.3, f: 1150, f2: 720, q: 6, a: 0.12, r: 0.3, laut: 0.5 }); ton(610, t + 0.05, { typ: "sawtooth", f2: 420, gleit: 1.2, a: 0.1, h: 0.75, r: 0.4, laut: 0.1, tief: 1200, vib: 31 }); rausch(t, { dauer: 1.35, typ: "lowpass", f: 420, f2: 120, a: 0.05, r: 0.4, laut: 0.6 }); ton(92, t, { f2: 44, gleit: 1.2, a: 0.04, h: 0.8, r: 0.4, laut: 0.4 }); },
    // Knapp davor: Er setzt auf, lässt Luft ab, und die Hupen gehen nach und nach aus.
    "kfr-ende": (t) => { ton(98, t, { f2: 42, gleit: 0.16, a: 0.002, r: 0.36, laut: 0.7 }); rausch(t, { dauer: 0.09, typ: "lowpass", f: 700, a: 0.001, r: 0.085, laut: 0.5 }); rausch(t + 0.16, { dauer: 0.8, f: 1700, f2: 800, q: 0.7, a: 0.04, r: 0.6, laut: 0.24 }); [[0.2, 0.4, 196], [0.44, 0.3, 233]].forEach(([d, l, f]) => [1, 1.26].forEach((v) => ton(f * v, t + d, { typ: "sawtooth", f2: f * v * 0.72, gleit: 0.7, a: 0.02, h: l, r: 0.22, laut: 0.12, tief: 850 }))); },
    // === Kofferraum: erzeugte Klänge – Ende ===
    // === Stosszeit: erzeugte Klänge – Anfang ===
    // Die Türen gleiten auf, darunter ein weicher, tiefer Gong.
    "stz-auf": (t) => { rausch(t, { dauer: 0.15, f: 420, f2: 760, q: 0.9, a: 0.03, r: 0.1, laut: 0.28 }); ton(196, t + 0.02, { typ: "sine", a: 0.006, r: 0.55, laut: 0.24 }); ton(294, t + 0.02, { typ: "sine", a: 0.006, r: 0.3, laut: 0.08 }); },
    "stz-zu": (t) => { rausch(t, { dauer: 0.06, f: 620, f2: 260, q: 0.8, a: 0.004, r: 0.05, laut: 0.3 }); ton(92, t + 0.03, { f2: 58, gleit: 0.05, a: 0.002, r: 0.09, laut: 0.4 }); },
    // Ein Schritt über die Schwelle: Sohle und ein wenig Blech.
    "stz-rein": (t, o) => { const h = Number(o?.hoehe) || 1; ton(118 * h, t, { f2: 70 * h, gleit: 0.04, a: 0.002, r: 0.07, laut: 0.42 }); rausch(t, { dauer: 0.02, typ: "lowpass", f: 900 * h, f2: 320, a: 0.001, r: 0.035, laut: 0.3 }); },
    // Einer ist da: ein Holzstab, warm und kurz. Mit jedem, der folgt, eine Stufe höher.
    "stz-raus": (t, o) => { const h = Number(o?.hoehe) || 1; ton(174.6 * h, t, { typ: "sine", a: 0.002, r: 0.34, laut: 0.5 }); ton(349.2 * h, t, { typ: "triangle", a: 0.001, r: 0.1, laut: 0.14 }); ton(698 * h, t, { typ: "sine", a: 0.001, r: 0.04, laut: 0.06 }); rausch(t, { dauer: 0.012, typ: "lowpass", f: 1400, a: 0.001, r: 0.02, laut: 0.22 }); },
    // Trinkgeld: zwei Münzen auf Holz, tief.
    "stz-bonus": (t) => { [[0, 220], [0.09, 330], [0.18, 440]].forEach(([d, f]) => { ton(f, t + d, { typ: "triangle", a: 0.002, r: 0.28, tief: 1300, laut: 0.26 }); rausch(t + d, { dauer: 0.014, f: 1500, q: 2, a: 0.001, r: 0.02, laut: 0.16 }); }); },
    // Jemand klopft auf den Liftknopf.
    "stz-klopfen": (t, o) => { const h = Number(o?.hoehe) || 1; for (const d of [0, 0.13]) { ton(168 * h, t + d, { typ: "triangle", f2: 104 * h, gleit: 0.04, a: 0.001, r: 0.06, tief: 900, laut: 0.5 }); rausch(t + d, { dauer: 0.015, typ: "lowpass", f: 1100 * h, a: 0.001, r: 0.03, laut: 0.4 }); } },
    // Der Kran: eine Winde, die anzieht.
    "stz-kran": (t) => { ton(58, t, { typ: "sawtooth", f2: 84, gleit: 1.1, a: 0.16, h: 0.9, r: 0.5, tief: 340, vib: 7, laut: 0.34 }); for (let i = 0; i < 12; i += 1) rausch(t + 0.15 + i * 0.11, { dauer: 0.018, f: 520, q: 2.4, a: 0.001, r: 0.03, laut: 0.22 }); },
    // Der Stock sitzt: ein schwerer Schlag, und es rieselt.
    "stz-stock": (t) => { ton(86, t, { f2: 38, gleit: 0.16, a: 0.002, r: 0.36, laut: 0.75 }); rausch(t, { dauer: 0.1, typ: "lowpass", f: 620, f2: 150, a: 0.001, r: 0.16, laut: 0.6 }); rausch(t + 0.12, { dauer: 0.45, f: 900, f2: 520, q: 0.5, a: 0.03, r: 0.34, laut: 0.12 }); },
    // Der Freilauf eines Velos
    "stz-velo": (t) => { for (let i = 0; i < 11; i += 1) rausch(t + i * (0.03 + i * 0.0028), { dauer: 0.006, f: 1150, q: 3, a: 0.001, r: 0.012, laut: 0.42 - i * 0.022 }); },
    // Absätze auf Stein: Die Chefin kommt.
    "stz-chefin": (t) => { for (let i = 0; i < 4; i += 1) { ton(232 - (i % 2) * 24, t + i * 0.16, { typ: "triangle", f2: 128, gleit: 0.03, a: 0.001, r: 0.06, tief: 1500, laut: 0.4 }); rausch(t + i * 0.16, { dauer: 0.01, f: 1500, q: 1.4, a: 0.001, r: 0.02, laut: 0.32 }); } },
    // Viele kleine Schuhe
    "stz-kinder": (t) => { for (let i = 0; i < 13; i += 1) { const d = i * 0.062 + (i % 3) * 0.014; ton(138 + (i * 29) % 62, t + d, { f2: 88, gleit: 0.03, a: 0.002, r: 0.05, laut: 0.24 }); rausch(t + d, { dauer: 0.012, typ: "lowpass", f: 1000, a: 0.001, r: 0.025, laut: 0.24 }); } },
    "stz-putz": (t) => { rausch(t, { dauer: 0.5, typ: "lowpass", f: 360, f2: 260, a: 0.06, r: 0.2, laut: 0.5 }); for (const d of [0.1, 0.27, 0.43]) ton(150, t + d, { typ: "triangle", f2: 190, gleit: 0.08, a: 0.02, r: 0.08, tief: 700, laut: 0.16 }); rausch(t + 0.52, { dauer: 0.04, f: 540, q: 1.6, a: 0.002, r: 0.08, laut: 0.3 }); },
    // Ein Töffli hält vor dem Haus.
    "stz-pizza": (t) => { ton(104, t, { typ: "sawtooth", f2: 62, gleit: 0.45, a: 0.03, h: 0.26, r: 0.14, tief: 620, vib: 24, laut: 0.34 }); rausch(t + 0.44, { dauer: 0.04, typ: "lowpass", f: 480, a: 0.002, r: 0.08, laut: 0.4 }); },
    // Ein Klavier auf Rollen: Die tiefen Saiten brummen mit.
    "stz-klavier": (t) => { rausch(t, { dauer: 0.7, typ: "lowpass", f: 240, f2: 180, a: 0.08, r: 0.3, laut: 0.5 }); [[65.4, 0.02], [98, 0.05], [155.6, 0.3], [185, 0.33]].forEach(([f, d]) => { ton(f, t + d, { typ: "triangle", a: 0.004, r: 0.8, tief: 620, laut: 0.24 }); }); },
    "stz-rempler": (t, o) => { const h = Number(o?.hoehe) || 1; rausch(t, { dauer: 0.05, typ: "lowpass", f: 520 * h, f2: 200, a: 0.002, r: 0.07, laut: 0.45 }); ton(196 * h, t + 0.02, { typ: "triangle", f2: 128 * h, gleit: 0.14, a: 0.012, r: 0.15, tief: 760, laut: 0.34 }); },
    "stz-tuer": (t) => { ton(98, t, { f2: 46, gleit: 0.08, a: 0.001, r: 0.2, laut: 0.7 }); rausch(t, { dauer: 0.05, typ: "lowpass", f: 900, f2: 220, a: 0.001, r: 0.12, laut: 0.6 }); rausch(t + 0.07, { dauer: 0.03, f: 760, q: 2, a: 0.001, r: 0.06, laut: 0.2 }); },
    "stz-stampfen": (t, o) => { const h = Number(o?.hoehe) || 1; ton(104 * h, t, { f2: 52 * h, gleit: 0.05, a: 0.001, r: 0.11, laut: 0.55 }); rausch(t, { dauer: 0.025, typ: "lowpass", f: 620 * h, a: 0.001, r: 0.05, laut: 0.4 }); },
    // Was Räder oder Saiten hat, poltert Stufe um Stufe hinunter.
    "stz-poltern": (t, o) => { const h = Number(o?.hoehe) || 1; ton(82 * h, t, { f2: 44, gleit: 0.06, a: 0.001, r: 0.14, laut: 0.6 }); rausch(t, { dauer: 0.04, f: 480 * h, q: 0.8, a: 0.001, r: 0.07, laut: 0.45 }); ton(147 * h, t + 0.02, { typ: "triangle", a: 0.003, r: 0.24, tief: 760, laut: 0.14 }); ton(208 * h, t + 0.03, { typ: "triangle", a: 0.003, r: 0.2, tief: 760, laut: 0.1 }); },
    // Jetzt reicht es: ein Schnauben und ein Knurren, das sich überschlägt.
    "stz-ende": (t) => { rausch(t, { dauer: 0.16, typ: "lowpass", f: 700, f2: 300, a: 0.01, r: 0.1, laut: 0.45 }); ton(132, t + 0.12, { typ: "sawtooth", f2: 205, gleit: 0.14, a: 0.02, h: 0.1, r: 0.06, tief: 720, vib: 26, laut: 0.4 }); ton(205, t + 0.34, { typ: "sawtooth", f2: 108, gleit: 0.3, a: 0.015, h: 0.14, r: 0.18, tief: 680, vib: 22, laut: 0.42 }); },
    // === Stosszeit: erzeugte Klänge – Ende ===
  };

  // Eine Hackbrett-Saite (Karplus-Strong): drei Saiten je Chor, ein wenig
  // gegeneinander verstimmt – das gibt die Schwebung, die ein Hackbrett
  // schimmern lässt. Angeregt wie vom Schlegel: ein kurzer, runder Stoss
  // mit etwas Rauschen, an einem Siebtel der Saite (Kammfilter). Jede
  // Tonhöhe wird einmal gerechnet und dann nur noch abgespielt.
  const saitenKlang = new Map();
  function saiteRechnen(midi) {
    const sr = ctx.sampleRate;
    const key = `${midi}:${sr}`;
    let b = saitenKlang.get(key);
    if (b) return b;
    const f0 = note(midi);
    const dauer = Math.max(1.3, Math.min(2.4, 2.4 - (midi - 57) * 0.04));
    const n = Math.floor(sr * dauer);
    b = ctx.createBuffer(1, n, sr);
    const d = b.getChannelData(0);
    const S = 0.18;           // wie stark die Saite die Höhen dämpft (0.5: stark)
    const T60 = dauer * 0.85;  // so lange, bis sie 60 dB leiser ist
    const y = new Float32Array(n);
    [[-1.7, 0.95], [0, 1], [2.1, 0.9]].forEach(([cent, w]) => {
      const f = f0 * Math.pow(2, cent / 1200);
      const N = sr / f;
      const D = N - S;
      const rho = Math.pow(10, -3 / (f * T60));
      const len = Math.ceil(N) + 2;
      const exc = new Float32Array(len);
      const breit = Math.max(2, Math.round(N * 0.1));
      for (let i = 0; i < breit; i += 1) exc[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / breit);
      let lp = 0;
      for (let i = 0; i < len; i += 1) { lp += 0.5 * ((Math.random() * 2 - 1) - lp); exc[i] += lp * 0.25; }
      const pos = Math.max(1, Math.round(N / 7));
      for (let i = len - 1; i >= pos; i -= 1) exc[i] -= exc[i - pos];
      y.fill(0);
      for (let i = 0; i < n; i += 1) {
        let v = i < len ? exc[i] : 0;
        const p = i - D;
        if (p >= 1) {
          const j = Math.floor(p);
          const fr = p - j;
          const a = y[j] + (y[j + 1] - y[j]) * fr;
          const c = y[j - 1] + (y[j] - y[j - 1]) * fr;
          v += rho * ((1 - S) * a + S * c);
        }
        y[i] = v;
        d[i] += v * w;
      }
    });
    // Ohne Gleichanteil, auf eine feste Spitze, am Ende ausgeblendet.
    let x1 = 0;
    let y1 = 0;
    let spitze = 0;
    for (let i = 0; i < n; i += 1) {
      const x = d[i];
      y1 = x - x1 + 0.995 * y1;
      x1 = x;
      d[i] = y1;
      spitze = Math.max(spitze, Math.abs(y1));
    }
    const k = 0.9 / (spitze || 1);
    const aus = Math.floor(sr * 0.08);
    for (let i = 0; i < n; i += 1) d[i] *= k * (i > n - aus ? (n - i) / aus : 1);
    saitenKlang.set(key, b);
    return b;
  }
  // Die Saite für einen Ton: die eigene, oder eine schon gerechnete einen
  // Halbton daneben (dann etwas schneller oder langsamer abgespielt) – eine
  // neue zu rechnen dauert auf einem langsamen Handy ein bis zwei Bilder.
  function saiteNahe(midi) {
    return [midi, midi + 1, midi - 1].find((m) => saitenKlang.has(`${m}:${ctx.sampleRate}`)) ?? midi;
  }
  // bis: wann der Dämpfer fällt; ohne klingt die Saite aus.
  function saiteSpielen(midi, t, laut, rate, bis = 0) {
    const s = ctx.createBufferSource();
    s.buffer = saiteRechnen(midi);
    s.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.value = laut;
    s.connect(g).connect(bus);
    s.start(t);
    if (!bis) return;
    g.gain.setValueAtTime(laut, bis);
    g.gain.setTargetAtTime(0.0001, bis, 0.05);
    s.stop(bis + 0.5);
  }

  // Korrektur in dB je Klang, gemessen: Einmal-Klänge auf -20 dB aktives RMS,
  // Schleifen bei k = 0.5 auf -27 dB (wie die Aufnahmen in klang/).
  const PEGEL = {
    pop: 0.4, harfe: 6.1, "harfe-lang": 5.2, "ab-sanft": 6.1, "fanfare-klein": 3.7, fanfare: 6.6,
    ueberholt: 11.0, countdown: 0.3, klick: 10.2, "woosh-kurz": 14.0, holzblock: -0.5, ab: 5.7, "whomp-weich": -0.6,
    whomp: -3.9, tanken: 3.7, klack: 7.6, "schnee-sturz": 1.0, boee: 13.7, fall: 4.3, kick: -2.8, flatter: 20.8,
    marimba: 3.4, blubb: 5.9, kohle: 17.4, zisch: 2.1, absprung: 11.9, "schnee-landung": 0.2, trommelwirbel: 0.4,
    schirm: 2.3, sonar: 10.1, pling: 6.3, rip: -0.5, flosse: 4.0, perle: 5.0, atem: 9.0, stich: 8.0,
    zwitschern: 9.3, roehre: 3.4, brecher: -2.6, plitsch: 2.9, krach: -3.0, swisch: 7.8, stift: 12.0, pfiff: 8.0,
    glocke: 1.5, wuff: -2.0, domino: 7.2,
    pauke: -3.4, abschuss: -4.0, knall: -4.6, widerhall: 3.0, knistern: 13.9, verpuffen: 2.9,
    "blitz-fang": -1.0, einschlag: -4.8, donner: -1.2,
    pieps: -1.5, knirschen: 7.0, sonde: 5.0, schaufel: 8.5, aufatmen: 1.5,
    knirsch: 12.6, eiswuerfel: 10.6,
    hackbrett: 3.4, "hackbrett-fehl": 1.0, klavier: -1.5, frucht: 0.8, klinge: 3.9, hui: -3.1,
    "dra-zug": 8.1, "dra-schnitt": -0.9, "dra-tabla": -3, "dra-jubel": 3.8, "dra-stoss": 3.3, "dra-zielt": 1.3, "dra-riss": 3.5, "dra-tauben": 5.4, "dra-feuerwerk": -1.2,
    "toe-fassen": 6.8, "toe-klumpen": -5, "toe-klatsch": -5.8, "toe-ofen": -0.9, "toe-klang": -1.7, "toe-singen": -2.5, "toe-scherben": 2.7, "toe-knistern": 12, "toe-aechzen": 3.2,
    "box-backe": -4.1, "box-bauch": -4.3, "box-deckung": -1.4, "box-wumms": -7.5, "box-hepp": -0.6, "box-eigen": 9.5, "box-gong": -3.4,
    "cha-glas": 0.3, "cha-scherben": 2.6, "cha-serviert": 3.9, "cha-nachschub": 4.2, "cha-prosit": -0.3, "cha-krach": 1.4, "cha-schluss": -1.3, "cha-tusch": 2.1, "cha-stampf": -4.9, "cha-horn": -1.5,
    "abb-stein": -10.5, "abb-holz": -5, "abb-glas": -1.5, "abb-einsturz": -12, "abb-schutt": 9, "abb-knarren": 4, "abb-klavier": -3.8, "abb-blech": -5,
    "fah-schnalz": 0.6, "fah-griff": -5, "fah-ahh": 8.6, "fah-riss": 1.5, "fah-dohle": 8.1, "fah-treichel": -0.3, "fah-hopp": 0.6, "fah-boden": -1.8, "fah-ruf": -9.4,
    "hos-stoff": 11.1, "hos-aufprall": -4.6, "hos-schnauben": 5.1, "hos-keuchen": 1.5, "hos-jauchzer": -8.1,
    "pri-klirr": 1.4, "pri-zupf": -0.7, "pri-seil": 2.4, "pri-sturz": -2.2, "pri-warnung": 6.7, "pri-atem": 10.6, "pri-kiekser": 5.9, "pri-applaus": 10.4, "pri-kohl": -1.6, "pri-kaskade": -4.6,
    "gei-knall": -4.5, "gei-doppel": -6.6, "gei-zisch": 2, "gei-geist": -0.3, "gei-maske": -0.1, "gei-pfiff": -1, "gei-blasen": 3.7, "gei-aus": -6.8, "gei-treichel": -4.4, "gei-stampf": -8.7, "gei-kinder": 1.5, "gei-schreck": 2.8, "gei-vertrieben": -2.1, "gei-ende": -8.5,
    "bur-schwung": 7.3, "bur-schlinge": 4.9, "bur-erde": -6.9, "bur-holz": -3.3, "bur-panzer": -1.6, "bur-hase": -1.8, "bur-mauer": -4.7, "bur-glocke": -5.6, "bur-kuh": -1.5, "bur-blatt": 6.1, "bur-horn": -2.7, "bur-gefahr": 5, "bur-feuer": -0.2,
    "kgl-klack": -4.8, "kgl-murmel": 1.1, "kgl-plumps": 0, "kgl-krachen": 0.4, "kgl-rand": 6.3, "kgl-rettung": -2.8, "kgl-feder": -3.4, "kgl-glocke": 0,
    "wfk-schlag": -2.8, "wfk-schrei": 6.5, "wfk-oeffnen": -0.9, "wfk-adler": 3.7, "wfk-glocken": 6, "wfk-gischt": 4.6, "wfk-gras": 7.2, "wfk-seil": 5.7, "wfk-auftrieb": 11.4,
    "wun-ton": 1.5, "wun-daneben": 8.3, "wun-ansage": 3.6, "wun-tick": 0.9, "wun-wechsel": 9.9, "wun-rakete": 0.8, "wun-knall": -6.3, "wun-fern": -2.4, "wun-schwach": 0.9, "wun-anzuenden": 0.3, "wun-glocken": 2.4, "wun-jubel": 6.5, "wun-ende": -1.8,
    "dnr-aufsbrett": -3.3, "dnr-deckel": 6.5, "dnr-nein": -2.6,
    // Goliath: Pegel – Anfang
    // Goliath: Pegel – Ende
    // Riss: Pegel – Anfang
    // Riss: Pegel – Ende
    // Schwarzes Loch: Pegel – Anfang
    "swl-auf": 2.6, "swl-drohne": 1.5, "swl-sturz": -5,
    // Schwarzes Loch: Pegel – Ende
    // Drehtür: Pegel – Anfang
    "dtr-schnee": 10.7, "dtr-marmor": 11.3, "dtr-gast": 9.2, "dtr-glocke": 5.3, "dtr-rempler": 6,
    // Drehtür: Pegel – Ende
    // Schlafwandler: Pegel – Anfang
    "slw-schritt": 6, "slw-spieluhr": 5, "slw-knarz": 6.5, "slw-weg": 5, "slw-zug": 5.2, "slw-glocke": 4.2, "slw-klopf": 9,
    // Schlafwandler: Pegel – Ende
    // Boxenstopp: Pegel – Anfang
    "bxs-gummi": 5, "bxs-wisch": 5.8, "bxs-platzt": 6.5,
    // Boxenstopp: Pegel – Ende
    // Rückstoss: Pegel – Anfang
    "rks-schuss": 3.5, "rks-platz": 6.5, "rks-reihe": -4.5, "rks-leer": 7, "rks-rabe": -3, "rks-federn": 9, "rks-funk": -4,
    "rks-blech": 9, "rks-rand": 6, "rks-laden": -4, "rks-gegend": -3.5, "rks-fall": -7, "rks-ende": 3,
    // Rückstoss: Pegel – Ende
    // Lavaflucht: Pegel – Anfang
    "lvf-ende": -2.6, "lvf-ausbruch": -4.8, "lvf-gold": 0.1, "lvf-edelstein": 2.4, "lvf-zisch": -2.5, "lvf-schmilzt": 0.4, "lvf-knall": -5.5, "lvf-wackelt": 4.5, "lvf-brocken": -6.2, "lvf-schicht": -4.8,
    // Lavaflucht: Pegel – Ende
    // Loch in der Wand: Pegel – Anfang
    "liw-glied": 5, "liw-passt": 1, "liw-durch": 4, "liw-klapp": 2, "liw-trommel": 1, "liw-rollen": 3, "liw-vorhang": 6, "liw-tusch": 2, "liw-aufprall": -4, "liw-rutsch": 5, "liw-prusten": 5,
    // Loch in der Wand: Pegel – Ende
    // Nicht blinzeln: Pegel – Anfang
    "nbl-schritt": 0.8, "nbl-blech": 0.5, "nbl-knochen": 2.2, "nbl-sand": 3.8, "nbl-riss": 2.2, "nbl-brocken": -3.6, "nbl-glocke": -1.2, "nbl-donner": -7.4, "nbl-lampe": 0.4, "nbl-morgen": -3.3, "nbl-ende": 1.6,
    // Nicht blinzeln: Pegel – Ende
    // Ringkuh: Pegel – Anfang
    "rku-los": -5, "rku-stoss": -4, "rku-konter": -3, "rku-scharr": 3, "rku-sturm": 0.5, "rku-muh": -3, "rku-plumps": -4, "rku-platsch": -3.5, "rku-glocke": -5, "rku-treichel": -4.5, "rku-riss": -5, "rku-bruch": -4, "rku-pfahl": -1.5, "rku-schnauf": 8, "rku-hopp": 0, "rku-ende": -2,
    // Ringkuh: Pegel – Ende
    // Kantönligeist: Pegel – Anfang
    "kge-hinaus": 6, "kge-nimm": -0.5, "kge-kanton": -1.1, "kge-raus": 0.5, "kge-wut": -3, "kge-ruf": -5, "kge-fondue": 2.4, "kge-foehn": 3, "kge-stufe": -2.9, "kge-ende": -2.3, "kge-land": -3.3,
    // Kantönligeist: Pegel – Ende
    // Lasso: Pegel – Anfang
    "las-wurf": 9, "las-fang": -1, "las-knall": 5, "las-leer": 6, "las-riss": 7, "las-muh": -5, "las-schaf": 2,
    "las-wiehern": 8, "las-huf": 8, "las-stier": -5, "las-scharren": 8, "las-hund": 1, "las-gold": -1, "las-grollen": 5,
    "las-staub": 3, "las-takt": 4, "las-pfeife": -5, "las-dampf": 2, "las-uhr": 1, "las-dunkel": -4, "las-ende": -4,
    // Lasso: Pegel – Ende
    // Planetensuppe: Pegel – Anfang
    "pls-wurf": 2,
    "pls-plumps": 1,
    "pls-schale": -2.5,
    "pls-nova": -2.5,
    "pls-eis": 8,
    "pls-loch": -8.5,
    "pls-schluck": -1,
    "pls-loeffel": 1,
    "pls-klapper": 6,
    "pls-strudel": -1,
    "pls-kochen": 1,
    "pls-ausbruch": 0,
    "pls-ueber": -2,
    "pls-ende": -4,
    // Planetensuppe: Pegel – Ende
    // Rundlauf: Pegel – Anfang
    "rdl-klack": -3.7,
    "rdl-satt": -3.3,
    "rdl-tock": 0,
    "rdl-nass": 2,
    "rdl-boden": 0,
    "rdl-schwung": 6,
    "rdl-holen": 3,
    "rdl-wurf": 3,
    "rdl-netz": -2.2,
    "rdl-kante": 2,
    "rdl-hecht": 0,
    "rdl-stirn": -4,
    "rdl-raus": 0,
    "rdl-allein": -3.3,
    "rdl-kerze": -1.9,
    "rdl-ende": -4.8,
    // Rundlauf: Pegel – Ende
    // Laserpunkt: Pegel – Anfang
    "lsp-porzellan": 2.3, "lsp-glas": 2.8, "lsp-ton": -0.6, "lsp-holz": 1.7, "lsp-blech": 1.7, "lsp-papier": 0.9,
    "lsp-gummi": -1.2, "lsp-farbe": 0.5, "lsp-leuchter": -3.1, "lsp-sprung": 2.9, "lsp-landung": -2, "lsp-krallen": 2.9,
    "lsp-miau": -1.9, "lsp-knarren": 3.2, "lsp-schrank": -5.1, "lsp-standuhr": -2.5, "lsp-wippe": -2.6, "lsp-tuch": 2.4,
    "lsp-kugel": 5.6, "lsp-poltern": -3.1, "lsp-klick": 4.1, "lsp-klirr": -1.8, "lsp-zimmer": 4, "lsp-leer": -1.8,
    // Laserpunkt: Pegel – Ende
    // Kreisel: Pegel – Anfang
    "ksl-los": -7, "ksl-toeffli": 0.5, "ksl-traktor": -2, "ksl-laster": -9, "ksl-klingel": 4, "ksl-glocken": 3.5, "ksl-punkt": 8.5, "ksl-voll": -1, "ksl-jubel": 2.5, "ksl-bremse": 4.5, "ksl-hupe": -2, "ksl-sirene": -2, "ksl-posthorn": 0, "ksl-hochzeit": 1.5, "ksl-bau": 4, "ksl-stock": 8, "ksl-crash": 6, "ksl-blech": 8, "ksl-schimpfen": -3, "ksl-gerettet": 3.5,
    // Kreisel: Pegel – Ende
    // Schneeballschlacht: Pegel – Anfang
    "sbs-wurf": 4,
    "sbs-treffer": 0.5,
    "sbs-serie": -5,
    "sbs-luft": 1.5,
    "sbs-daneben": 4,
    "sbs-deckel": -0.5,
    "sbs-leer": 12,
    "sbs-ducken": -0.5,
    "sbs-form": -1.5,
    "sbs-wand": -5,
    "sbs-stemmt": 8.5,
    "sbs-riese": -2,
    "sbs-krach": -1,
    "sbs-kommt": 9.5,
    "sbs-muetze": 1,
    "sbs-zurueck": 1.5,
    "sbs-schlitten": 3.5,
    "sbs-nachschub": 0.5,
    "sbs-ski": 5,
    "sbs-schritt": 11,
    "sbs-schaben": 11,
    "sbs-geraeumt": 0.5,
    "sbs-seife": 5,
    "sbs-ende": -2.5,
    "sbs-jubel": 8,
    // Schneeballschlacht: Pegel – Ende
    // Gruppenfoto: Pegel – Anfang
    "gfo-he": -2.8, "gfo-wuff": -2.6, "gfo-klick": -1.4, "gfo-punkte": -1, "gfo-lachen": 6.8, "gfo-ort": -1, "gfo-weg": 3.6, "gfo-hmpf": -5.5, "gfo-baby": -1, "gfo-tuba": -10.4, "gfo-vogel": 1.2, "gfo-schaf": -4.4, "gfo-kellner": 4.6,
    "gfo-glas": 5, "gfo-rakete": -3, "gfo-knall": -6.4, "gfo-haa": -0.4, "gfo-hatschi": -5.2, "gfo-grollen": 0.4, "gfo-schirme": 1.2, "gfo-ende": -9.4,
    // Gruppenfoto: Pegel – Ende
    // Hochwasser: Pegel – Anfang
    "hws-muehle": 3.5, "hws-saege": 3, "hws-kraftwerk": -4.5, "hws-gegend": -4.5, "hws-stamm": 2, "hws-ramme": -2, "hws-quelle": -4, "hws-leer": 4, "hws-damm": -1, "hws-uhr": 3, "hws-flut": -4.5, "hws-alarm": 2, "hws-donner": 7, "hws-ende": 0,
    // Hochwasser: Pegel – Ende
    // Kofferraum: Pegel – Anfang
    "kfr-nimm": 0, "kfr-legen": -3, "kfr-dreh": 6, "kfr-zurueck": 2, "kfr-deckel": -4.5, "kfr-randvoll": -2.5,
    "kfr-nein": 1, "kfr-motor": -7, "kfr-hinten": -4, "kfr-hupe": -7, "kfr-bahn": 0, "kfr-hund": -3,
    "kfr-ferien": 0, "kfr-gleis": 0, "kfr-bremse": -10, "kfr-ende": -2,
    // Kofferraum: Pegel – Ende
    // Stosszeit: Pegel – Anfang
    // Was dauernd vorkommt (Türen, Schritte), liegt tiefer als der Rest.
    "stz-auf": -2, "stz-zu": -6, "stz-rein": -4, "stz-raus": -1.5, "stz-bonus": 2, "stz-klopfen": -2, "stz-kran": -7, "stz-stock": -3, "stz-velo": 17, "stz-chefin": 0,
    "stz-kinder": 3, "stz-putz": 4, "stz-pizza": -7, "stz-klavier": 0, "stz-rempler": 3, "stz-tuer": -4, "stz-stampfen": -2, "stz-poltern": -1, "stz-ende": -2.5,
    // Stosszeit: Pegel – Ende
    "tresor-klick": 8.0, "tresor-alarm": -1.5,
  };
  const PEGEL_SCHLEIFE = {
    "a-eis": 0.5, "a-fahrtwind": -1.2, "a-grillen": 18.1, "a-herz": -7.1, "a-kessel": 5.7, "a-kies": 5.3,
    "a-propeller": 3.9, "a-schnee": 3.6, "a-schritte": 10.2, "a-spur": 6.6, "a-summen": 9.9, "a-weltraum": 0.6,
    "a-wind": 1.8, "a-zug": 2.0, aufladen: -0.6, ratsche: 13.5, "a-unterwasser": 6.0,
    "a-bremse": 4.0, "a-grollen": -2.0, "a-kreide": 5.2, "a-publikum": 17.0,
    "a-regen": 2.5, "a-knistern": 8.6,
    "a-zischen": 4.4, "a-brutzeln": 7.5, "a-badi": 14.6,
    "a-dra-sirren": -5.8, "a-dra-flattern": 8.8, "a-dra-gloeckchen": 4.8, "a-dra-fest": 1.7,
    "a-toe-scheibe": -6, "a-toe-gleiten": 3.5, "a-toe-zikaden": 5.2,
    "a-box-orgel": -5.2,
    "a-cha-kapelle": -4,
    "a-abb-diesel": -17, "a-abb-seil": -3.5,
    "a-fah-seide": 3.4, "a-fah-alphorn": -18.1,
    "a-pri-stimme": -3.5, "a-pri-tenor": 1.6,
    "a-gei-nacht": 0.9, "a-gei-mann": -1.5,
    "a-bur-leier": -5.9,
    "a-kgl-holz": -5.9, "a-kgl-glas": -6.2, "a-kgl-metall": -6.2, "a-kgl-uhrwerk": 2.4,
    "a-wfk-wind": -3,
    "a-wun-see": 2.3, "a-wun-kerze": -1.7,
    "a-dnr-rauch": 2.8,
    // Goliath: Pegel der Schleifen – Anfang
    // Goliath: Pegel der Schleifen – Ende
    // Riss: Pegel der Schleifen – Anfang
    "a-reissen": 1,
    // Riss: Pegel der Schleifen – Ende
    // Schwarzes Loch: Pegel der Schleifen – Anfang
    "a-swl-sog": -6,
    // Schwarzes Loch: Pegel der Schleifen – Ende
    // Hochwasser: Pegel der Schleifen – Anfang
    "a-hws-bach": 0,
    // Hochwasser: Pegel der Schleifen – Ende
  };
  const db = (x) => Math.pow(10, (x || 0) / 20);

  // ---------------------------------------------------------------------------
  // Erzeugte Schleifen
  // ---------------------------------------------------------------------------
  function rauschQuelle() {
    const s = ctx.createBufferSource();
    s.buffer = rauschen();
    s.loop = true;
    s.start(ctx.currentTime, Math.random() * 2);
    return s;
  }
  function osz(typ, f) { const o = ctx.createOscillator(); o.type = typ; o.frequency.value = f; o.start(); return o; }
  function verst(v) { const g = ctx.createGain(); g.gain.value = v; return g; }
  const glatt = (param, wert, zeit = 0.15) => param.setTargetAtTime(wert, ctx.currentTime, zeit);

  // aus: der Ausgang der Schleife, merke(): Knoten, die beim Stoppen enden,
  // takt(): ein Zeitgeber für Ereignisse (Schritte, Grillen). Die Zeitgeber
  // laufen nur, solange die Seite sichtbar ist – im Hintergrund schweigt der
  // Kontext ohnehin.
  function schleifeBauen(bau) {
    const knoten = [];
    const aus = ctx.createGain();
    aus.connect(bus);
    let zeitgeber = null;
    const api = bau({
      aus,
      merke: (...k) => { knoten.push(...k); return k[0]; },
      takt: (fn, ms) => { zeitgeber = window.setInterval(() => { if (!document.hidden) fn(); }, ms); },
    });
    return {
      setze: (k) => api.setze?.(k),
      aufraeumen() {
        if (zeitgeber) window.clearInterval(zeitgeber);
        knoten.forEach((n) => { try { n.stop?.(); n.disconnect(); } catch { /* schon weg */ } });
        aus.disconnect();
      },
    };
  }

  const SCHLEIFE = {
    "a-wind": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle());
      const fl = filter("bandpass", 600, 0.6);
      const g = verst(0.1);
      s.connect(fl).connect(g).connect(aus);
      let k = 0.5;
      takt(() => { const boe = 0.7 + Math.random() * 0.6; glatt(g.gain, (0.05 + 0.3 * k) * boe, 0.6); glatt(fl.frequency, (350 + 900 * k) * boe, 0.8); }, 700);
      return { setze: (w) => { k = w; glatt(g.gain, 0.05 + 0.3 * k); glatt(fl.frequency, 350 + 900 * k); } };
    }),
    "a-fahrtwind": () => schleifeBauen(({ aus, merke }) => {
      const s = merke(rauschQuelle());
      const hp = filter("highpass", 200, 0.5);
      const lp = filter("lowpass", 2000, 0.5);
      const g = verst(0.15);
      s.connect(hp).connect(lp).connect(g).connect(aus);
      return { setze: (k) => { glatt(lp.frequency, 700 + 4500 * k); glatt(g.gain, 0.03 + 0.32 * k); } };
    }),
    "a-schritte": () => schleifeBauen(({ aus, takt }) => {
      let k = 0.5;
      let n = 0;
      let warte = 0;
      takt(() => {
        warte -= 25;
        if (warte > 0) return;
        warte = 1000 / (2.5 + 5 * k);
        rausch(ctx.currentTime + 0.01, { dauer: 0.05, typ: "lowpass", f: n % 2 ? 900 : 700, r: 0.04, laut: 0.25, ziel: aus });
        n += 1;
      }, 25);
      return { setze: (w) => { k = w; } };
    }),
    // Etwas reisst auf, solange man hält: Rauschen, das immer höher wird (Riss)
    "a-reissen": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle());
      const fl = filter("bandpass", 420, 0.9);
      const g = verst(0.3);
      s.connect(fl).connect(g).connect(aus);
      let k = 0;
      takt(() => { glatt(g.gain, 0.22 + 0.14 * Math.random(), 0.015); glatt(fl.frequency, (420 + 1080 * k) * (0.9 + 0.2 * Math.random()), 0.03); }, 45);
      return { setze: (w) => { k = w; glatt(fl.frequency, 420 + 1080 * k, 0.03); } };
    }),
    "a-kies": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle());
      const bp = filter("bandpass", 1500, 0.9);
      const g = verst(0.1);
      s.connect(bp).connect(g).connect(aus);
      let k = 0.5;
      takt(() => glatt(g.gain, (0.04 + 0.2 * k) * (0.4 + Math.random()), 0.01), 35);
      return { setze: (w) => { k = w; } };
    }),
    // Kreide auf der Schiefertafel: ein trockenes, körniges Schaben – leise
    // und ohne Quietschen (oben bei 4 kHz abgeschnitten), aus vielen kleinen
    // Körnern; je schneller gezogen (k), desto heller.
    "a-kreide": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle());
      const bp = filter("bandpass", 2000, 0.8);
      const lp = filter("lowpass", 4000, 0.6);
      const g = verst(0.08);
      s.connect(bp).connect(lp).connect(g).connect(aus);
      let k = 0.5;
      takt(() => glatt(g.gain, (0.03 + 0.16 * k) * (0.55 + Math.random() * 0.9), 0.006), 18);
      return { setze: (w) => { k = w; glatt(bp.frequency, 1300 + 1400 * w); } };
    }),
    "a-schnee": () => schleifeBauen(({ aus, merke }) => {
      const s = merke(rauschQuelle());
      const bp = filter("bandpass", 2000, 1.1);
      const g = verst(0.1);
      s.connect(bp).connect(g).connect(aus);
      const lfo = merke(osz("sine", 0.8));
      const lg = verst(0.05);
      lfo.connect(lg).connect(g.gain);
      return { setze: (k) => { glatt(bp.frequency, 1100 + 2000 * k); glatt(g.gain, 0.05 + 0.2 * k); glatt(lg.gain, 0.02 + 0.08 * k); } };
    }),
    "a-spur": () => schleifeBauen(({ aus, merke }) => {
      const s = merke(rauschQuelle());
      const bp = filter("bandpass", 1200, 2);
      const g = verst(0.1);
      s.connect(bp).connect(g).connect(aus);
      const hp = filter("highpass", 5000, 0.7);
      const hg = verst(0.02);
      s.connect(hp).connect(hg).connect(aus);
      return { setze: (k) => { glatt(bp.frequency, 800 + 1600 * k); glatt(g.gain, 0.04 + 0.2 * k); glatt(hg.gain, 0.005 + 0.04 * k); } };
    }),
    "a-summen": () => schleifeBauen(({ aus, merke }) => {
      const o1 = merke(osz("sawtooth", 100));
      const o2 = merke(osz("sawtooth", 150.5));
      const bp = filter("bandpass", 450, 2);
      const g = verst(0.05);
      o1.connect(bp); o2.connect(bp);
      bp.connect(g).connect(aus);
      const trem = merke(osz("sine", 6));
      const tg = verst(0.02);
      trem.connect(tg).connect(g.gain);
      return { setze: (k) => { glatt(g.gain, 0.015 + 0.12 * k); glatt(bp.frequency, 350 + 900 * k); } };
    }),
    "a-eis": () => schleifeBauen(({ aus, merke }) => {
      const s = merke(rauschQuelle());
      const hp = filter("highpass", 2600, 0.7);
      const g = verst(0.06);
      s.connect(hp).connect(g).connect(aus);
      const bp = filter("bandpass", 3400, 15);
      const bg = verst(0.12);
      s.connect(bp).connect(bg).connect(aus);
      return { setze: (k) => { glatt(g.gain, 0.02 + 0.1 * k); glatt(bg.gain, 0.04 + 0.2 * k); } };
    }),
    "a-grillen": () => schleifeBauen(({ aus, takt }) => {
      let k = 0.5;
      takt(() => {
        if (Math.random() > 0.5 + k * 0.4) return;
        const t = ctx.currentTime + 0.01;
        for (let i = 0; i < 4; i += 1) ton(4300 + Math.random() * 300, t + i * 0.035, { r: 0.025, laut: 0.025, ziel: aus });
      }, 260);
      return { setze: (w) => { k = w; } };
    }),
    "a-weltraum": () => schleifeBauen(({ aus, merke }) => {
      const g = verst(0.03);
      g.connect(aus);
      [110, 165, 220.5, 330.2].forEach((f, i) => {
        const o = merke(osz(i % 2 ? "triangle" : "sine", f));
        const og = verst(0.5);
        const l = merke(osz("sine", 0.07 + i * 0.03));
        const lg = verst(0.4);
        l.connect(lg).connect(og.gain);
        o.connect(og).connect(g);
      });
      return { setze: (k) => glatt(g.gain, 0.01 + 0.06 * k) };
    }),
    "a-kessel": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle());
      const lp = filter("lowpass", 220, 0.7);
      const g = verst(0.3);
      s.connect(lp).connect(g).connect(aus);
      let k = 0.5;
      takt(() => {
        if (Math.random() < 0.3 + 0.5 * k) ton(200 + Math.random() * 300, ctx.currentTime + 0.01, { f2: 500 + Math.random() * 400, gleit: 0.04, r: 0.05, laut: 0.06, ziel: aus });
      }, 110);
      return { setze: (w) => { k = w; } };
    }),
    "a-zug": () => schleifeBauen(({ aus, merke, takt }) => {
      const o = merke(osz("sine", 48));
      const og = verst(0.05);
      o.connect(og).connect(aus);
      let k = 0.5;
      let n = 0;
      let warte = 0;
      takt(() => {
        warte -= 25;
        if (warte > 0) return;
        warte = 1000 / (2 + 6 * k);
        rausch(ctx.currentTime + 0.01, { dauer: 0.08, f: n % 2 ? 450 : 650, q: 1, r: 0.07, laut: n % 4 === 0 ? 0.22 : 0.12, ziel: aus });
        n += 1;
      }, 25);
      return { setze: (w) => { k = w; } };
    }),
    "a-propeller": () => schleifeBauen(({ aus, merke }) => {
      const o = merke(osz("sawtooth", 90));
      const lp = filter("lowpass", 700, 0.8);
      const g = verst(0.05);
      const am = merke(osz("sine", 18));
      const ag = verst(0.04);
      am.connect(ag).connect(g.gain);
      o.connect(lp).connect(g).connect(aus);
      return { setze: (k) => { glatt(o.frequency, 70 + 50 * k); glatt(am.frequency, 12 + 14 * k); glatt(lp.frequency, 400 + 900 * k); } };
    }),
    // k = wie schnell die Zeit läuft: 0 Stillstand (langsamer Herzschlag), 1 normal.
    "a-herz": () => schleifeBauen(({ aus, takt }) => {
      let k = 0.3;
      let warte = 0;
      takt(() => {
        warte -= 50;
        if (warte > 0) return;
        warte = 1000 / (0.8 + 1.6 * k);
        const t = ctx.currentTime + 0.01;
        ton(65, t, { f2: 40, gleit: 0.1, r: 0.16, laut: 0.4, ziel: aus });
        ton(58, t + 0.2, { f2: 38, gleit: 0.1, r: 0.16, laut: 0.28, ziel: aus });
      }, 50);
      return { setze: (w) => { k = w; } };
    }),
    // Unter Wasser: tiefes Rauschen, ab und zu eine Blase. k = wie tief.
    "a-unterwasser": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle());
      const lp = filter("lowpass", 220, 0.6);
      const g = verst(0.25);
      s.connect(lp).connect(g).connect(aus);
      let k = 0.5;
      takt(() => {
        if (Math.random() > 0.25 + 0.3 * k) return;
        ton(500 + Math.random() * 700, ctx.currentTime + 0.01, { f2: 900 + Math.random() * 900, gleit: 0.05, r: 0.05, laut: 0.03, ziel: aus });
      }, 300);
      return { setze: (w) => { k = w; glatt(lp.frequency, 300 - 160 * w); glatt(g.gain, 0.2 + 0.15 * w); } };
    }),
    // Der Balken wächst: eine Ratsche, die mit k höher klingt.
    ratsche: () => schleifeBauen(({ aus, takt }) => {
      let k = 0.5;
      let f = 600;
      takt(() => { f = f > 1400 ? 600 : f * 1.03; ton(f + 400 * k, ctx.currentTime + 0.01, { typ: "square", r: 0.015, laut: 0.04, tief: 3000, ziel: aus }); }, 70);
      return { setze: (w) => { k = w; } };
    }),
    // Die Bremse der Lore: Eisen auf Eisen – ein Kreischen, das mit dem
    // Tempo k höher und lauter wird.
    "a-bremse": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle());
      const bp = filter("bandpass", 2600, 9);
      const g = verst(0.2);
      s.connect(bp).connect(g).connect(aus);
      const hp = filter("highpass", 4200, 0.7);
      const hg = verst(0.05);
      s.connect(hp).connect(hg).connect(aus);
      let k = 0.5;
      takt(() => glatt(bp.frequency, (1900 + 1700 * k) * (0.94 + Math.random() * 0.12), 0.03), 60);
      return { setze: (w) => { k = w; glatt(g.gain, 0.1 + 0.2 * k); glatt(hg.gain, 0.02 + 0.06 * k); } };
    }),
    // Der Einsturz hinter der Lore: ein tiefes Grollen, dazu fallende
    // Brocken – mit k näher.
    "a-grollen": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle());
      const lp = filter("lowpass", 120, 0.8);
      const g = verst(0.5);
      s.connect(lp).connect(g).connect(aus);
      let k = 0.3;
      takt(() => {
        glatt(g.gain, (0.25 + 0.6 * k) * (0.7 + Math.random() * 0.6), 0.12);
        if (Math.random() < 0.15 + 0.5 * k) ton(70 + Math.random() * 60, ctx.currentTime + 0.01, { f2: 36, gleit: 0.18, r: 0.22, laut: 0.12 + 0.25 * k, ziel: aus });
      }, 180);
      return { setze: (w) => { k = w; glatt(lp.frequency, 90 + 180 * w); } };
    }),
    // Die Leute am Quai: ein leises Murmeln, und Applaus, der mit k dichter
    // und lauter wird (k = 0: nur Murmeln, k = 1: alle klatschen).
    "a-publikum": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle());
      const bp = filter("bandpass", 480, 0.9);
      const lp = filter("lowpass", 1400, 0.6);
      const g = verst(0.05);
      s.connect(bp).connect(lp).connect(g).connect(aus);
      let k = 0.5;
      takt(() => {
        glatt(g.gain, (0.03 + 0.04 * k) * (0.7 + Math.random() * 0.6), 0.25);
        const n = Math.random() < k * k * 1.6 ? 1 + Math.floor(Math.random() * 2 * k) : 0;
        for (let i = 0; i < n; i += 1) {
          rausch(ctx.currentTime + 0.01 + Math.random() * 0.03, { dauer: 0.014, f: 1100 + Math.random() * 1300, q: 1.2, a: 0.001, r: 0.012, laut: 0.04 + Math.random() * 0.06, ziel: aus });
        }
      }, 40);
      return { setze: (w) => { k = w; } };
    }),
    // Der Schneemann schmilzt: ein leises, feines Zischen, ab und zu ein
    // Knistern – je stärker er schmilzt (k), desto mehr und tiefer.
    "a-zischen": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle());
      const hp = filter("highpass", 3500, 0.7);
      const lp = filter("lowpass", 8000, 0.5);
      const g = verst(0.04);
      s.connect(hp).connect(lp).connect(g).connect(aus);
      let k = 0.5;
      takt(() => {
        glatt(g.gain, (0.02 + 0.07 * k) * (0.6 + Math.random() * 0.8), 0.03);
        if (Math.random() < 0.15 + 0.35 * k) rausch(ctx.currentTime + 0.01, { dauer: 0.012, f: 4000 + Math.random() * 3000, q: 4, r: 0.01, laut: 0.04 + 0.05 * k, ziel: aus });
      }, 60);
      return { setze: (w) => { k = w; glatt(hp.frequency, 4200 - 1400 * w); } };
    }),
    // Der Grill: Fett brutzelt, Glut knackt.
    "a-brutzeln": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle());
      const bp = filter("bandpass", 2400, 0.6);
      const g = verst(0.05);
      s.connect(bp).connect(g).connect(aus);
      let k = 0.5;
      takt(() => {
        glatt(g.gain, (0.03 + 0.06 * k) * (0.5 + Math.random()), 0.05);
        if (Math.random() < 0.5) rausch(ctx.currentTime + 0.01, { dauer: 0.01, f: 2500 + Math.random() * 4000, q: 3, r: 0.01, laut: 0.06 + Math.random() * 0.08, ziel: aus });
        if (Math.random() < 0.06) rausch(ctx.currentTime + 0.01, { dauer: 0.03, typ: "lowpass", f: 900, r: 0.025, laut: 0.12, ziel: aus });
      }, 45);
      return { setze: (w) => { k = w; } };
    }),
    // Die Badi von fern: Stimmen, die an- und abschwellen, ab und zu ein
    // Platschen und ein ferner Ruf – gedämpft, nie schrill.
    "a-badi": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle());
      const bp = filter("bandpass", 700, 1.4);
      const bp2 = filter("bandpass", 1400, 2);
      const g = verst(0.05);
      const g2 = verst(0.02);
      s.connect(bp).connect(g).connect(aus);
      s.connect(bp2).connect(g2).connect(aus);
      let k = 0.5;
      takt(() => {
        glatt(g.gain, (0.03 + 0.05 * k) * (0.6 + Math.random() * 0.8), 0.25);
        glatt(bp.frequency, 550 + Math.random() * 350, 0.3);
        glatt(g2.gain, (0.01 + 0.02 * k) * Math.random(), 0.2);
        if (Math.random() < 0.08) rausch(ctx.currentTime + 0.01, { dauer: 0.25, typ: "lowpass", f: 1800, f2: 500, a: 0.01, r: 0.2, laut: 0.06 + 0.06 * k, ziel: aus });
        if (Math.random() < 0.05) {
          const f = 600 + Math.random() * 500;
          ton(f, ctx.currentTime + 0.01, { typ: "triangle", f2: f * 1.25, gleit: 0.12, a: 0.02, h: 0.05, r: 0.12, laut: 0.012, tief: 1500, ziel: aus });
        }
      }, 220);
      return { setze: (w) => { k = w; } };
    }),
    // Der Frosch lädt: ein Ton, der mit der Ladung k steigt.
    aufladen: () => schleifeBauen(({ aus, merke }) => {
      const o = merke(osz("triangle", 200));
      const g = verst(0.08);
      const trem = merke(osz("sine", 8));
      const tg = verst(0.03);
      trem.connect(tg).connect(g.gain);
      o.connect(g).connect(aus);
      return { setze: (k) => { glatt(o.frequency, 200 + 620 * k, 0.04); glatt(trem.frequency, 6 + 18 * k); } };
    }),
    // Blitzfänger: Regen auf Dächern und Wiese – ein leises, breites
    // Rauschen, dazu einzelne Tropfen; k: wie dicht.
    "a-regen": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle());
      const bp = filter("bandpass", 1600, 0.4);
      const lp = filter("lowpass", 5000, 0.5);
      const g = verst(0.12);
      s.connect(bp).connect(lp).connect(g).connect(aus);
      let k = 0.5;
      takt(() => {
        if (Math.random() < 0.3 + 0.5 * k) {
          rausch(ctx.currentTime + 0.01 + Math.random() * 0.05, { dauer: 0.02, f: 2200 + Math.random() * 2200, q: 3, r: 0.015, laut: 0.03 + 0.05 * Math.random(), ziel: aus });
        }
      }, 40);
      return { setze: (w) => { k = w; glatt(g.gain, 0.05 + 0.15 * w, 0.6); glatt(bp.frequency, 1200 + 800 * w, 0.6); } };
    }),
    // Blitzfänger: das Knistern der Leitblitze – kurze, trockene Funken,
    // je dichter, je mehr laufen (k); oben gedämpft.
    "a-knistern": () => schleifeBauen(({ aus, takt }) => {
      let k = 0;
      takt(() => {
        const n = Math.random() < k ? (Math.random() < k * 0.6 ? 2 : 1) : 0;
        for (let i = 0; i < n; i += 1) {
          rausch(ctx.currentTime + 0.005 + Math.random() * 0.02, { dauer: 0.012 + Math.random() * 0.02, f: 1600 + Math.random() * 2400, q: 1.2, a: 0.001, r: 0.01, laut: 0.08 + 0.1 * Math.random(), ziel: aus });
        }
      }, 22);
      return { setze: (w) => { k = w; } };
    }),
    // Drachenkampf: Die straffe Schnur singt im Wind; je schneller der Drachen, desto höher und schärfer.
    "a-dra-sirren": () => schleifeBauen(({ aus, merke, takt }) => {
      const a = merke(ctx.createOscillator()), b = merke(ctx.createOscillator()), n = merke(rauschQuelle());
      a.type = "sawtooth"; b.type = "triangle";
      const bp = filter("bandpass", 900, 3.2), nb = filter("bandpass", 1800, 5), g = verst(0.0001), ng = verst(0.05);
      a.connect(bp); b.connect(bp); bp.connect(g).connect(aus); n.connect(nb).connect(ng).connect(aus);
      a.start(); b.start();
      let k = 0;
      const stell = (z) => { const f = 250 + 760 * k; glatt(a.frequency, f * z, 0.03); glatt(b.frequency, f * 2.01 * z, 0.03); glatt(bp.frequency, f * 2.4, 0.04); glatt(nb.frequency, f * 4.2, 0.04); glatt(g.gain, 0.10 + 0.20 * k, 0.04); glatt(ng.gain, 0.10 + 0.34 * k, 0.04); };
      stell(1);
      takt(() => stell(0.985 + Math.random() * 0.03), 60);
      return { setze: (w) => { k = w; stell(1); } };
    }),
    // Drachenkampf: An lockerer Schnur knattert das Papier.
    "a-dra-flattern": () => schleifeBauen(({ aus, takt }) => {
      let k = 0.5, warte = 0;
      takt(() => {
        warte -= 25;
        if (warte > 0) return;
        warte = (92 - 40 * k) * (0.75 + Math.random() * 0.5);
        const l = 0.24 + 0.22 * k;
        rausch(ctx.currentTime + 0.01, { dauer: 0.045, f: 780 + 900 * k + Math.random() * 500, q: 1.1, a: 0.003, r: 0.036, laut: l * (0.6 + 0.4 * Math.random()), ziel: aus });
        if (Math.random() < 0.4) rausch(ctx.currentTime + 0.03, { dauer: 0.012, typ: "highpass", f: 3600, a: 0.001, r: 0.01, laut: l * 0.3, ziel: aus });
      }, 25);
      return { setze: (w) => { k = w; } };
    }),
    // Drachenkampf: die Glöckchen der Roten – je näher der Stoss, desto wilder.
    "a-dra-gloeckchen": () => schleifeBauen(({ aus, takt }) => {
      let k = 0, warte = 0, n = 0;
      takt(() => {
        warte -= 25;
        if (warte > 0 || k <= 0.01) return;
        warte = 150 - 100 * k; n += 1;
        const f = [2790, 3520, 3130, 4190][n % 4] * (0.98 + Math.random() * 0.04), t = ctx.currentTime + 0.01;
        ton(f, t, { typ: "triangle", a: 0.001, r: 0.13, laut: 0.10 + 0.08 * k, ziel: aus });
        ton(f * 1.49, t, { a: 0.001, r: 0.06, laut: 0.05, ziel: aus });
      }, 25);
      return { setze: (w) => { k = w; } };
    }),
    // Drachenkampf: das Fest auf den Dächern – fernes Stimmengewirr und eine Tabla, die mitspielt, wenn es gut läuft.
    "a-dra-fest": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle()), bp = filter("bandpass", 620, 0.8), g = verst(0.05);
      s.connect(bp).connect(g).connect(aus);
      let k = 0.3, n = 0, warte = 0;
      const MUSTER = [3, 0, 1, 2, 1, 0, 3, 1, 3, 0, 1, 2, 0, 1, 1, 2];
      takt(() => {
        warte -= 25;
        if (warte > 0) return;
        warte += 150;
        const was = MUSTER[n % 16], t = ctx.currentTime + 0.02, l = 0.10 + 0.24 * k; n += 1;
        if (n % 5 === 0) { glatt(g.gain, (0.05 + 0.10 * k) * (0.7 + Math.random() * 0.6), 0.5); glatt(bp.frequency, 480 + Math.random() * 420, 0.6); }
        if (was & 1) { ton(was === 3 ? 330 : 415, t, { a: 0.002, r: 0.22, laut: l * 0.55, ziel: aus }); rausch(t, { dauer: 0.012, f: 2100, q: 1.4, a: 0.001, r: 0.01, laut: l * 0.5, ziel: aus }); }
        if (was & 2) ton(88, t, { f2: 118, gleit: 0.12, a: 0.003, r: 0.24, laut: l * 0.95, ziel: aus });
      }, 25);
      return { setze: (w) => { k = w; } };
    }),
    // Töpferscheibe – die Scheibe: ein tiefes, rundes Schnurren von Holz und
    // Lager, das mit jeder Umdrehung leise wippt; schneller (k) = höher.
    "a-toe-scheibe": () => schleifeBauen(({ aus, merke }) => {
      const s = merke(rauschQuelle());
      const bp = filter("bandpass", 170, 1.6);
      const g = verst(0.3);
      s.connect(bp).connect(g).connect(aus);
      const o1 = merke(osz("triangle", 58)), o2 = merke(osz("triangle", 87.4));
      const og = verst(0.1), lp = filter("lowpass", 320, 0.7);
      o1.connect(lp); o2.connect(lp); lp.connect(og).connect(aus);
      const lfo = merke(osz("sine", 1.6)), lg = verst(0.12), lg2 = verst(0.03);
      lfo.connect(lg).connect(g.gain); lfo.connect(lg2).connect(og.gain);
      return { setze: (k) => { glatt(o1.frequency, 48 + 46 * k, 0.12); glatt(o2.frequency, 72.4 + 69 * k, 0.12); glatt(bp.frequency, 140 + 210 * k, 0.12); glatt(lfo.frequency, 1.2 + 2.2 * k, 0.2); } };
    }),
    // Die Hand am nassen Ton: ein Gleiten aus Wasser und Schlicker – weich und
    // breit, mit kleinen Blasen darin; je schneller es hinaufgeht (k), desto
    // heller und voller.
    "a-toe-gleiten": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle());
      const bp = filter("bandpass", 620, 0.9), lp = filter("lowpass", 2400, 0.6);
      const g = verst(0.12);
      s.connect(bp).connect(lp).connect(g).connect(aus);
      const nass = filter("bandpass", 1300, 7), ng = verst(0.1);
      s.connect(nass).connect(ng).connect(aus);
      let k = 0.5;
      takt(() => {
        glatt(g.gain, (0.05 + 0.3 * k) * (0.8 + Math.random() * 0.4), 0.04);
        glatt(nass.frequency, 700 + 1500 * k + Math.random() * 700, 0.03);
        glatt(ng.gain, (0.04 + 0.26 * k) * Math.random(), 0.02);
        if (Math.random() < 0.05 + 0.2 * k) ton(260 + Math.random() * 300, ctx.currentTime + 0.01, { f2: 640 + Math.random() * 380, gleit: 0.03, a: 0.004, r: 0.028, laut: 0.05, ziel: aus });
      }, 55);
      return { setze: (w) => { k = w; glatt(bp.frequency, 430 + 900 * w, 0.05); } };
    }),
    // Draussen: am Tag die Zikaden – ein flirrendes, hohes Sägen, das an- und
    // abschwillt; gegen Abend (k → 1) verstummen sie, eine Grille zirpt, und
    // unten hört man das Meer.
    "a-toe-zikaden": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle());
      const z1 = filter("bandpass", 5200, 9), z2 = filter("bandpass", 6700, 12), zg = verst(0.06), am = verst(0.5);
      s.connect(z1).connect(am); s.connect(z2).connect(am); am.connect(zg).connect(aus);
      const sg = merke(osz("sawtooth", 38)), sgg = verst(0.5);
      sg.connect(sgg).connect(am.gain);
      const mf = filter("lowpass", 420, 0.6), mg = verst(0.05);
      s.connect(mf).connect(mg).connect(aus);
      let k = 0, welle = 0, n = 0;
      takt(() => {
        n += 1; welle += 0.06;
        const tag = Math.max(0, 1 - k * 1.7);
        glatt(zg.gain, 0.5 * tag * (0.35 + 0.65 * Math.max(0, Math.sin(welle * 0.8)) * (0.8 + Math.random() * 0.2)), 0.12);
        glatt(mg.gain, 0.1 + 0.16 * Math.pow(0.5 + 0.5 * Math.sin(welle * 0.55), 2), 0.3);
        if (k > 0.5 && n % 9 === 0) for (let i = 0; i < 3; i += 1) ton(4300, ctx.currentTime + 0.02 + i * 0.045, { a: 0.008, r: 0.022, laut: 0.07 * (k - 0.35), ziel: aus });
      }, 110);
      return { setze: (w) => { k = w; } };
    }),
    // Die Drehorgel vor der Bude: ein Walzer mit Hum-ta-ta, Pfeifen mit etwas
    // Luft darin, die Kurbel eiert leicht. setze(k) dreht schneller.
    "a-box-orgel": () => schleifeBauen(({ aus, takt }) => {
      let k = 0, i = 0, wann = ctx.currentTime + 0.05;
      const weich = filter("lowpass", 2600, 0.6); weich.connect(aus);
      // Achtel je Takt (6), 0 = Pause. Bass und Akkord dazu.
      const LIED = [76, 0, 79, 0, 84, 0, 83, 84, 83, 81, 79, 0, 77, 0, 81, 0, 86, 0, 84, 86, 84, 83, 81, 0, 79, 81, 79, 77, 76, 0, 74, 76, 77, 79, 81, 83, 84, 0, 79, 0, 76, 0, 74, 0, 72, 0, 0, 0,
        76, 77, 76, 75, 76, 0, 79, 0, 72, 0, 76, 0, 74, 75, 74, 73, 74, 0, 77, 0, 71, 0, 74, 0, 72, 74, 76, 77, 79, 81, 83, 84, 86, 88, 86, 84, 83, 0, 81, 83, 79, 0, 84, 0, 84, 0, 0, 0];
      const BASS = [48, 43, 53, 50, 43, 43, 48, 48, 48, 48, 43, 43, 48, 53, 43, 48];
      const TERZ = [[64, 67], [65, 71], [69, 72], [65, 69], [65, 71], [65, 71], [64, 67], [64, 67], [64, 67], [64, 67], [65, 71], [65, 71], [64, 67], [69, 72], [65, 71], [64, 67]];
      const pfeife = (n, t, lang, laut) => { const f = note(n) * (1 + 0.004 * Math.sin(t * 2.3)); ton(f, t, { typ: "square", a: 0.012, h: Math.max(0, lang - 0.05), r: 0.05, laut: laut * 0.5, ziel: weich }); ton(f * 2, t, { a: 0.012, h: Math.max(0, lang - 0.05), r: 0.05, laut: laut * 0.6, vib: 6, ziel: weich }); };
      takt(() => {
        const jetzt = ctx.currentTime;
        if (wann < jetzt) wann = jetzt + 0.02;
        while (wann < jetzt + 0.2) {
          const achtel = 0.185 - 0.075 * k, s = i % LIED.length, m = Math.floor(s / 6) % 16, z = s % 6;
          if (LIED[s]) pfeife(LIED[s], wann, achtel * (LIED[(s + 1) % LIED.length] ? 0.8 : 1.5), 0.13);
          if (z === 0) ton(note(BASS[m]), wann, { typ: "triangle", a: 0.01, h: achtel * 0.8, r: 0.08, laut: 0.22, ziel: aus });
          else if (z === 2 || z === 4) for (const n of TERZ[m]) pfeife(n, wann, achtel * 0.6, 0.045);
          wann += achtel; i += 1;
        }
      }, 45);
      return { setze: (w) => { k = w; } };
    }),
    // Champagner: die Kapelle – Kontrabass, Banjo, Besen und eine gestopfte
    // Trompete über acht Takte; k zieht das Tempo an. Darunter perlt der Sekt.
    "a-cha-kapelle": () => schleifeBauen(({ aus, merke, takt }) => {
      const perlen = merke(rauschQuelle()), hp = filter("highpass", 7200, 0.6), pg = verst(0.012);
      perlen.connect(hp).connect(pg).connect(aus);
      // Je Takt: Grundton des Basses, Akkord des Banjos.
      const T = [[36, [64, 67, 69, 72]], [33, [61, 64, 67, 69]], [38, [66, 69, 72, 74]], [31, [65, 67, 71, 74]], [36, [64, 67, 69, 72]], [33, [61, 64, 67, 69]], [38, [65, 66, 69, 72]], [31, [65, 67, 71, 77]]];
      // Die Melodien der Trompete: [Achtel, Ton].
      const M = [
        [[0, 79], [2, 76], [3, 79], [6, 81], [8, 76], [11, 73], [14, 76], [16, 78], [18, 74], [19, 78], [22, 81], [24, 79], [27, 77], [30, 74], [32, 76], [35, 79], [38, 84], [40, 81], [43, 79], [46, 76], [48, 74], [50, 78], [52, 77], [54, 74], [56, 71], [59, 74], [62, 72]],
        [[3, 84], [4, 83], [6, 81], [7, 79], [11, 81], [14, 79], [19, 78], [20, 79], [22, 81], [23, 84], [27, 83], [30, 79], [35, 76], [36, 79], [38, 81], [39, 84], [43, 85], [46, 81], [48, 78], [51, 81], [54, 77], [56, 79], [58, 77], [59, 74], [62, 72]],
      ];
      let k = 0.3, i = 0, n = ctx.currentTime + 0.12;
      takt(() => {
        const jetzt = ctx.currentTime;
        if (n < jetzt - 0.3) n = jetzt + 0.05;
        while (n < jetzt + 0.16) {
          const achtel = 60 / (172 + 78 * k) / 2, z = Math.max(jetzt, i % 2 ? n + achtel * 0.3 : n), j = i % 64, [b, A] = T[j >> 3], s = j % 8;
          // Der Bass geht auf eins und drei, dazwischen die Quinte.
          if (s % 4 === 0) { const f = note(b + (s === 4 ? 7 : 0) + 12); ton(f, z, { typ: "triangle", a: 0.006, h: 0.05, r: 0.24, laut: 0.34, tief: 620, ziel: aus }); ton(f / 2, z, { a: 0.006, r: 0.2, laut: 0.16, ziel: aus }); }
          // Das Banjo schlägt nach.
          if (s % 4 === 2) A.forEach((q, m) => ton(note(q), z + m * 0.006, { typ: "triangle", a: 0.002, r: 0.11, laut: 0.085, ziel: aus }));
          if (s === 7 && j % 16 > 8) A.forEach((q) => ton(note(q), z, { typ: "triangle", a: 0.002, r: 0.06, laut: 0.05, ziel: aus }));
          rausch(z, { dauer: s % 4 === 2 ? 0.09 : 0.04, typ: "highpass", f: 6200, a: 0.002, r: s % 4 === 2 ? 0.08 : 0.03, laut: s % 4 === 2 ? 0.07 : 0.03, ziel: aus });
          for (const [w, q] of M[(i >> 6) % 2]) if (w === j) { const f = note(q); ton(f, z, { typ: "sawtooth", a: 0.014, h: achtel * 0.7, r: 0.09, laut: 0.055 + 0.03 * k, tief: 1900 + 900 * k, vib: 5.6, ziel: aus }); ton(f, z, { typ: "square", a: 0.02, h: achtel * 0.5, r: 0.08, laut: 0.018, tief: 2600, ziel: aus }); }
          n += achtel; i += 1;
        }
      }, 45);
      return { setze: (w) => { k = Math.max(0, Math.min(1, w)); glatt(pg.gain, 0.01 + 0.012 * k); } };
    }),
    // Der Diesel eines Raupenkrans: tiefe Zündungen, dicht an dicht, darüber
    // das Rasseln der Ketten. setze(0 … 1): wie schnell er fährt.
    "a-abb-diesel": () => schleifeBauen(({ aus, merke }) => {
      const o = merke(osz("sawtooth", 38)), p = merke(osz("square", 19)), tief = merke(filter("lowpass", 210, 1.4)), g = merke(verst(0.5)), g2 = merke(verst(0.22));
      o.connect(g).connect(tief); p.connect(g2).connect(tief); tief.connect(aus);
      const l = merke(osz("square", 9.5)), lg = merke(verst(0.12)); l.connect(lg).connect(g.gain);
      const r = merke(rauschQuelle()), f = merke(filter("bandpass", 1300, 1.6)), rg = merke(verst(0.02)), kette = merke(osz("square", 11)), kg = merke(verst(0.018));
      r.connect(f).connect(rg).connect(aus); kette.connect(kg).connect(rg.gain);
      return { setze(k) { glatt(o.frequency, 36 + 30 * k); glatt(p.frequency, 18 + 15 * k); glatt(l.frequency, 9 + 7.5 * k); glatt(tief.frequency, 190 + 260 * k); glatt(kette.frequency, 6 + 14 * k); glatt(rg.gain, 0.01 + 0.05 * k); glatt(kg.gain, 0.008 + 0.045 * k); } };
    }),
    // Zehn Tonnen Stahl gehen durch die Luft: ein tiefes Rauschen, das mit dem
    // Tempo steigt. setze(0 … 1): wie schnell die Kugel ist.
    "a-abb-seil": () => schleifeBauen(({ aus, merke }) => {
      const r = merke(rauschQuelle()), f = merke(filter("bandpass", 170, 1.5)), g = merke(verst(0)), t = merke(filter("lowpass", 900, 0.7));
      r.connect(f).connect(t).connect(g).connect(aus);
      return { setze(k) { glatt(f.frequency, 120 + 620 * k * k, 0.05); glatt(g.gain, k < 0.02 ? 0 : 0.25 + 1.5 * k, 0.05); } };
    }),
    // Fahnenschwinger: die Seide. Langsam bewegt rauscht sie nur; je schneller
    // das Tuch fährt (setze), desto rascher und härter knattert der Saum.
    "a-fah-seide": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle()), bp = filter("bandpass", 900, 0.7), g = verst(0.05);
      s.connect(bp).connect(g).connect(aus);
      let k = 0, warte = 0;
      takt(() => {
        warte -= 20;
        if (warte > 0 || k < 0.12) return;
        warte = 150 - 112 * k;
        rausch(ctx.currentTime + 0.005 + Math.random() * 0.012, { dauer: 0.03 + 0.02 * (1 - k), f: 700 + 1700 * k + Math.random() * 500, q: 0.8, a: 0.002, r: 0.022, laut: 0.06 + 0.4 * k * k, ziel: aus });
      }, 20);
      return { setze: (w) => { k = w; glatt(bp.frequency, 480 + 1900 * w, 0.05); glatt(g.gain, 0.03 + 0.2 * w, 0.05); } };
    }),
    // Das Alphorn hält einen Ton: Sägezahn durch einen weichen Tiefpass, der
    // Atem darin. setze wählt den Naturton (0 … 1 = der 4. bis 11. über B).
    "a-fah-alphorn": () => schleifeBauen(({ aus, merke }) => {
      const T = [4, 5, 6, 7, 8, 9, 10, 11], f0 = 46.25, tief = filter("lowpass", 700, 1.1), g = verst(0.34), g2 = verst(0.3);
      const a = merke(ctx.createOscillator()), b = merke(ctx.createOscillator()), v = merke(ctx.createOscillator()), vg = verst(1.6), s = merke(rauschQuelle()), bp = filter("bandpass", 900, 0.8), n = verst(0.02);
      a.type = "sawtooth"; b.type = "sine"; v.frequency.value = 4.6;
      v.connect(vg); vg.connect(a.detune); vg.connect(b.detune); vg.gain.value = 7;
      a.connect(tief).connect(g).connect(aus); b.connect(g2).connect(aus); s.connect(bp).connect(n).connect(aus);
      a.frequency.value = b.frequency.value = f0 * T[0]; a.start(); b.start(); v.start();
      return { setze: (w) => { const f = f0 * T[Math.min(7, Math.floor(Math.max(0, w) * 8))]; glatt(a.frequency, f, 0.03); glatt(b.frequency, f, 0.03); glatt(tief.frequency, 380 + f * 1.5, 0.05); } };
    }),
    // Primadonna: ihre Stimme. Eine Sägezahn-Quelle mit weichem Obertonabfall,
    // zweifach und leicht verstimmt, durch die vier Formanten eines offenen
    // «a» – der erste und der zweite wandern mit hohen Tönen nach oben, wie es
    // Sopranistinnen tun; dazu das Sängerformant-Band um 3 kHz, ein Hauch Luft
    // und ein kleiner Saal. setze(k): k = 0 Mund zu, sonst die Tonhöhe
    // (h bis cis''', 26 Halbtöne). Jeder Einsatz kommt weich von unten; wer den
    // Ton hält, bekommt nach einer Viertelsekunde sein Vibrato.
    "a-pri-stimme": () => schleifeBauen(({ aus, merke }) => {
      const N = 26, re = new Float32Array(N), im = new Float32Array(N);
      for (let n = 1; n < N; n += 1) im[n] = 1 / Math.pow(n, 1.15);
      const form = ctx.createPeriodicWave(re, im);
      const quelle = verst(0.5), stimme = verst(0), zittern = verst(0);
      const o1 = merke(osz("sine", 440)), o2 = merke(osz("sine", 440));
      o1.setPeriodicWave(form); o2.setPeriodicWave(form);
      o1.detune.value = -5; o2.detune.value = 6;
      o1.connect(quelle); o2.connect(quelle);
      const vib = merke(osz("sine", 5.7)), vh = verst(3);
      vib.connect(vh); vh.connect(o1.detune); vh.connect(o2.detune);
      vib.connect(zittern).connect(stimme.gain);
      const f = [[900, 4, 1.25], [1300, 5, 0.75], [2950, 8, 0.75], [3900, 9, 0.35]].map(([hz, q, laut]) => {
        const b = filter("bandpass", hz, q); quelle.connect(b); b.connect(verst(laut)).connect(stimme); return b;
      });
      const grund = filter("lowpass", 900, 0.6); quelle.connect(grund); grund.connect(verst(0.34)).connect(stimme);
      const luft = merke(rauschQuelle()), lf = filter("bandpass", 3600, 0.8);
      luft.connect(lf); lf.connect(verst(0.035)).connect(stimme);
      // Der Saal: zwei Verzögerungen, gedämpft, ineinander verschränkt.
      const nass = verst(0.3); stimme.connect(aus); stimme.connect(nass);
      const d1 = ctx.createDelay(0.5), d2 = ctx.createDelay(0.5), l1 = filter("lowpass", 3000, 0.4), l2 = filter("lowpass", 2400, 0.4), r1 = verst(0.52), r2 = verst(0.46);
      d1.delayTime.value = 0.087; d2.delayTime.value = 0.131;
      nass.connect(d1); d1.connect(l1).connect(r1).connect(d2); d2.connect(l2).connect(r2).connect(d1);
      l1.connect(aus); l2.connect(aus);
      let an = false, vorher = 0;
      // Hohe Töne tragen von selbst: nach oben hin nimmt sie sich zurück.
      const pegel = (k) => 0.42 * (1 - 0.6 * Math.max(0, (k - 0.3) / 0.7));
      return { setze: (k) => {
        const t = ctx.currentTime;
        if (k < 0.02) { if (an) { an = false; stimme.gain.cancelScheduledValues(t); glatt(stimme.gain, 0, 0.03); glatt(zittern.gain, 0, 0.02); } return; }
        const hz = note(59 + ((k - 0.03) / 0.97) * 26);
        if (!an) {
          an = true;
          for (const o of [o1, o2]) { o.frequency.cancelScheduledValues(t); o.frequency.setValueAtTime(hz * 0.955, t); o.frequency.setTargetAtTime(hz, t, 0.025); }
          stimme.gain.cancelScheduledValues(t); glatt(stimme.gain, pegel(k), 0.016);
          vh.gain.cancelScheduledValues(t); vh.gain.setValueAtTime(4, t); vh.gain.setTargetAtTime(44, t + 0.22, 0.2);
          zittern.gain.cancelScheduledValues(t); zittern.gain.setValueAtTime(0, t); zittern.gain.setTargetAtTime(0.05, t + 0.22, 0.2);
        } else {
          for (const o of [o1, o2]) glatt(o.frequency, hz, 0.018);
          glatt(stimme.gain, pegel(k), 0.03);
          // Beim Gleiten schweigt das Vibrato, danach blüht es wieder auf.
          if (Math.abs(k - vorher) > 0.03) { vh.gain.cancelScheduledValues(t); vh.gain.setTargetAtTime(8, t, 0.03); vh.gain.setTargetAtTime(44, t + 0.2, 0.2); }
        }
        vorher = k;
        glatt(f[0].frequency, Math.max(860, hz * 1.04), 0.03); glatt(f[1].frequency, Math.max(1250, hz * 2.03), 0.03);
        glatt(grund.frequency, Math.max(700, hz * 1.5), 0.03);
      } };
    }),
    // Primadonna: der Tenor in der Gondel – tiefer, dunkler, breiter: dieselbe
    // Bauart mit den Formanten eines Männer-«o». setze(k): k = 0 still, sonst
    // die Tonhöhe (G bis g', 24 Halbtöne); er schwillt gemächlich an und ab.
    "a-pri-tenor": () => schleifeBauen(({ aus, merke }) => {
      const quelle = verst(0.4), stimme = verst(0);
      const o1 = merke(osz("sawtooth", 196)), o2 = merke(osz("sawtooth", 196));
      o1.detune.value = -7; o2.detune.value = 7; o1.connect(quelle); o2.connect(quelle);
      const vib = merke(osz("sine", 5.1)), vh = verst(38); vib.connect(vh); vh.connect(o1.detune); vh.connect(o2.detune);
      [[480, 5, 1.1], [860, 6, 0.8], [2600, 9, 0.5], [2950, 10, 0.4]].forEach(([hz, q, laut]) => { const b = filter("bandpass", hz, q); quelle.connect(b); b.connect(verst(laut)).connect(stimme); });
      stimme.connect(aus);
      const d = ctx.createDelay(0.5), l = filter("lowpass", 1900, 0.4), r = verst(0.45); d.delayTime.value = 0.113;
      stimme.connect(d); d.connect(l).connect(r).connect(d); l.connect(verst(0.45)).connect(aus);
      return { setze: (k) => {
        if (k < 0.02) { glatt(stimme.gain, 0, 0.12); return; }
        const hz = note(43 + ((k - 0.03) / 0.97) * 24);
        glatt(o1.frequency, hz, 0.05); glatt(o2.frequency, hz, 0.05); glatt(stimme.gain, 0.4, 0.09);
      } };
    }),
    // Geisselchlöpfer: die Winternacht auf dem Dorfplatz – weicher Nebelwind,
    // weit weg einzelne Glocken; k: wie stark der Westwind bläst, er heult.
    "a-gei-nacht": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle()), lp = filter("lowpass", 420, 0.5), g = verst(0.2), bp = filter("bandpass", 620, 7), gb = verst(0.02);
      s.connect(lp).connect(g).connect(aus); s.connect(bp).connect(gb).connect(aus);
      let k = 0.3, warte = 2200;
      takt(() => {
        const boe = 0.75 + Math.random() * 0.5;
        glatt(g.gain, (0.16 + 0.3 * k) * boe, 0.7); glatt(lp.frequency, (300 + 700 * k) * boe, 0.8);
        glatt(gb.gain, (0.05 + 0.75 * k) * boe, 0.5); glatt(bp.frequency, (420 + 420 * k) * (0.8 + Math.random() * 0.45), 0.7);
        warte -= 600;
        if (warte <= 0) { warte = 3600 + Math.random() * 5200; const f = [262, 330, 392][Math.floor(Math.random() * 3)]; ton(f, ctx.currentTime + 0.02, { a: 0.004, r: 1.6, laut: 0.028, ziel: aus }); ton(f * 2.4, ctx.currentTime + 0.02, { a: 0.004, r: 0.7, laut: 0.01, ziel: aus }); }
      }, 600);
      return { setze: (w) => { k = w; glatt(gb.gain, 0.05 + 0.75 * k); glatt(g.gain, 0.16 + 0.3 * k); } };
    }),
    // Geisselchlöpfer: Der Wilde Mann steht auf dem Platz – er schnauft, und
    // seine Treicheln schlagen im Schritt; k: wie wenig Zeit noch bleibt.
    "a-gei-mann": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle()), bp = filter("bandpass", 300, 1.4), g = verst(0.02);
      s.connect(bp).connect(g).connect(aus);
      let k = 0.3, n = ctx.currentTime + 0.1, i = 0;
      takt(() => {
        const jetzt = ctx.currentTime;
        if (n < jetzt - 0.3) n = jetzt + 0.03;
        while (n < jetzt + 0.14) {
          const h = [1, 0.84, 1.19, 0.84][i % 4];
          for (const [f, l, r] of [[196, 0.16, 0.5], [287, 0.1, 0.4], [431, 0.1, 0.3], [877, 0.04, 0.14]]) ton(f * h, n, { a: 0.002, r, laut: l, ziel: aus });
          rausch(n, { dauer: 0.02, f: 1700, q: 1, a: 0.001, r: 0.016, laut: 0.07, ziel: aus });
          if (i % 2 === 0) ton(74, n, { f2: 40, gleit: 0.09, a: 0.003, r: 0.2, laut: 0.36, ziel: aus });
          if (i % 4 === 0) { g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0.34, n, 0.16); g.gain.setTargetAtTime(0.03, n + 0.45, 0.2); }
          n += 0.56 - 0.3 * k; i += 1;
        }
      }, 50);
      return { setze: (w) => { k = Math.max(0, Math.min(1, w)); } };
    }),
    // Die Drehleier: zwei Bordune, darüber eine Weise im Sechsachtel (dorisch);
    // die Schnarre schlägt den Takt. setze: Es wird eiliger, lauter, schärfer.
    "a-bur-leier": () => schleifeBauen(({ aus, merke, takt }) => {
      const dach = filter("lowpass", 1900, 0.6), bauch = filter("peaking", 640, 1.1);
      bauch.gain.value = 7;
      dach.connect(bauch).connect(aus);
      // Die Bordune: G und D, jede Saite doppelt und nie ganz rein.
      const bord = verst(0.05);
      bord.connect(dach);
      for (const f of [note(43), note(43) * 1.003, note(50), note(50) * 0.998]) { const o = merke(osz("sawtooth", f)); o.connect(bord); }
      // Das Rad läuft nicht ganz rund.
      const rad = merke(osz("sine", 2.3)), radG = verst(0.007);
      rad.connect(radG).connect(bord.gain);
      // Die Melodiesaite.
      const sang = verst(0.0001), a = merke(osz("sawtooth", note(67))), b = merke(osz("sawtooth", note(67) * 1.004));
      a.connect(sang); b.connect(sang); sang.connect(dach);
      // Die Schnarre: ein Steg, der auf dem Holz rasselt.
      const schn = verst(0.0001), sf = filter("bandpass", 2300, 1.2), s = merke(osz("sawtooth", note(43)));
      s.connect(sf).connect(schn).connect(aus);
      const W = [74, 2, 72, 1, 70, 2, 69, 1, 67, 2, 69, 1, 70, 3, 72, 2, 70, 1, 69, 2, 67, 1, 65, 2, 67, 1, 69, 3, 74, 2, 76, 1, 77, 2, 76, 1, 74, 2, 72, 1, 70, 3, 69, 1, 70, 1, 72, 1, 69, 2, 65, 1, 67, 3, 62, 3];
      let k = 0.5, i = 0, n = 0, t = ctx.currentTime + 0.12;
      takt(() => {
        if (t < ctx.currentTime) t = ctx.currentTime + 0.05;
        while (t < ctx.currentTime + 0.25) {
          const f = note(W[i]), achtel = 0.205 - 0.085 * k, d = W[i + 1] * achtel;
          // Der Ton rutscht kurz an; bei langen Tönen ein Praller.
          a.frequency.setTargetAtTime(f, t, 0.006); b.frequency.setTargetAtTime(f * 1.004, t, 0.006);
          if (W[i + 1] === 3) { a.frequency.setTargetAtTime(f * 1.122, t + achtel, 0.004); a.frequency.setTargetAtTime(f, t + achtel * 1.35, 0.004); }
          sang.gain.setTargetAtTime(0.045 + 0.035 * k, t, 0.008); sang.gain.setTargetAtTime(0.03 + 0.02 * k, t + d * 0.6, 0.05);
          for (let q = 0; q < W[i + 1]; q += 1) { const l = (n + q) % 3 === 0 ? 1 : k > 0.45 ? 0.5 : 0; if (l) { schn.gain.setTargetAtTime((0.05 + 0.13 * k) * l, t + q * achtel, 0.006); schn.gain.setTargetAtTime(0.0001, t + q * achtel + 0.045, 0.02); } }
          n = (n + W[i + 1]) % 3; i = (i + 2) % W.length; t += d;
        }
      }, 60);
      return { setze: (w) => { k = w; glatt(dach.frequency, 1500 + 1700 * w, 0.4); } };
    }),
    // Kugellabyrinth: Eine schwere Stahlkugel rollt auf Holz. Unten grollt das
    // Brett als Resonanzkörper, darüber laufen die Poren der Maserung vorbei –
    // je schneller sie rollt, desto höher und dichter.
    "a-kgl-holz": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle()), s2 = merke(rauschQuelle());
      const lp = filter("lowpass", 260, 1.1), kasten = filter("peaking", 142, 3.2), bp = filter("bandpass", 900, 1.1);
      kasten.gain.value = 11;
      const g = verst(0.5), g2 = verst(0.06), welle = verst(0.8);
      const o = merke(osz("sine", 6)), tiefe = verst(0.22);
      s.connect(lp).connect(kasten).connect(g).connect(welle); s2.connect(bp).connect(g2).connect(welle); welle.connect(aus);
      // Eine Kugel ist nie ganz rund: Das Grollen schwillt mit jeder Umdrehung.
      o.connect(tiefe).connect(welle.gain);
      let k = 0;
      takt(() => { if (k > 0.05 && Math.random() < 0.2 + k * 0.5) rausch(ctx.currentTime + 0.01, { dauer: 0.004, typ: "bandpass", f: 500 + 900 * k + Math.random() * 500, q: 2.4, r: 0.014, laut: 0.05 + 0.1 * k, ziel: aus }); }, 62);
      return { setze: (w) => { k = w; glatt(lp.frequency, 190 + 620 * w, 0.05); glatt(bp.frequency, 620 + 1700 * w, 0.05); glatt(g.gain, 0.5 + 0.5 * w, 0.05); glatt(g2.gain, 0.03 + 0.17 * w, 0.05); glatt(o.frequency, 2 + 15 * w, 0.08); } };
    }),
    // Auf Glas und Eis: kaum Reibung, dafür ein heller, gläserner Ton, der mit
    // dem Tempo steigt, und ein feines Zischeln darüber.
    "a-kgl-glas": () => schleifeBauen(({ aus, merke }) => {
      const s = merke(rauschQuelle()), s2 = merke(rauschQuelle());
      const a = filter("bandpass", 1500, 16), b = filter("bandpass", 2350, 20), hp = filter("highpass", 4200, 0.7), lp = filter("lowpass", 240, 0.8);
      const ga = verst(1.6), gb = verst(1.1), gh = verst(0.03), gl = verst(0.35), welle = verst(0.85), o = merke(osz("sine", 5)), tiefe = verst(0.18);
      s.connect(a).connect(ga).connect(welle); s.connect(b).connect(gb).connect(welle); s2.connect(hp).connect(gh).connect(welle); s2.connect(lp).connect(gl).connect(welle); welle.connect(aus);
      o.connect(tiefe).connect(welle.gain);
      return { setze: (w) => { glatt(a.frequency, 1050 + 1250 * w, 0.06); glatt(b.frequency, 1690 + 2050 * w, 0.06); glatt(gh.gain, 0.015 + 0.06 * w, 0.05); glatt(gl.gain, 0.25 + 0.3 * w, 0.05); glatt(o.frequency, 2 + 14 * w, 0.08); } };
    }),
    // Stahl auf Messing: Der Teller singt. Drei Teiltöne einer Klangschale,
    // vom Rollen angeregt, darunter ein metallisches Rauschen.
    "a-kgl-metall": () => schleifeBauen(({ aus, merke }) => {
      const s = merke(rauschQuelle());
      const w1 = [[392, 40, 2.6], [1083, 46, 2.1], [2110, 50, 1.4]].map(([f, q, v]) => { const fl = filter("bandpass", f, q), g = verst(v); s.connect(fl).connect(g).connect(aus); return [fl, f]; });
      const bp = filter("bandpass", 700, 0.8), g = verst(0.16);
      s.connect(bp).connect(g).connect(aus);
      return { setze: (w) => { w1.forEach(([fl, f]) => glatt(fl.frequency, f * (0.94 + 0.2 * w), 0.08)); glatt(bp.frequency, 480 + 1300 * w, 0.05); glatt(g.gain, 0.08 + 0.2 * w, 0.05); } };
    }),
    // Das grosse Uhrwerk unter den Brettern: tick, tack, dazwischen das leise
    // Surren der Räder. Kommen die klappenden Bretter näher, geht es schneller.
    "a-kgl-uhrwerk": () => schleifeBauen(({ aus, merke, takt }) => {
      const o = merke(osz("triangle", 58)), g = verst(0.05), s = merke(rauschQuelle()), bp = filter("bandpass", 240, 1.4), g2 = verst(0.09);
      o.connect(g).connect(aus); s.connect(bp).connect(g2).connect(aus);
      let k = 0, warte = 0, n = 0;
      takt(() => {
        warte -= 30; if (warte > 0) return;
        warte += 560 - 330 * k; n += 1;
        const t = ctx.currentTime + 0.01, f = n % 2 ? 1 : 0.76;
        rausch(t, { dauer: 0.004, typ: "bandpass", f: 2900 * f, q: 2, r: 0.014, laut: 0.4, ziel: aus });
        ton(1310 * f, t, { a: 0.001, r: 0.04, laut: 0.11, ziel: aus }); ton(262 * f, t, { a: 0.002, r: 0.07, laut: 0.13, ziel: aus });
      }, 30);
      return { setze: (w) => { k = w; glatt(g2.gain, 0.07 + 0.12 * w, 0.4); glatt(bp.frequency, 220 + 160 * w, 0.4); } };
    }),
    // Der Fahrtwind des Falken, vom Hauch (k = 0) zum Brüllen (k = 1): unten
    // ein breites Rauschen, das sich öffnet, darüber das Pfeifen an den
    // Schwingen, das mit dem Tempo steigt, und ein Zittern, wenn es brüllt.
    "a-wfk-wind": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle()), s2 = merke(rauschQuelle());
      const lp = filter("lowpass", 500, 0.4), hp = filter("highpass", 60, 0.5), pf = filter("bandpass", 700, 5), g = verst(0.1), p = verst(0.02), z = verst(1);
      s.connect(hp).connect(lp).connect(g).connect(z).connect(aus);
      s2.connect(pf).connect(p).connect(z);
      let k = 0.3;
      takt(() => { glatt(z.gain, 1 + (Math.random() - 0.5) * (0.12 + 0.5 * k * k), 0.03); }, 55);
      return { setze: (w) => { k = w; glatt(lp.frequency, 260 + 1300 * w + 4200 * w * w * w, 0.07); glatt(g.gain, 0.05 + 0.5 * w * w + 0.12 * w, 0.07); glatt(pf.frequency, 520 + 1900 * w, 0.07); glatt(p.gain, 0.015 + 0.22 * w * w, 0.07); } };
    }),
    // Wunderkerzen: Silvesternacht am See – der Wind über dem Wasser, vom Ufer
    // her das Gemurmel der Leute; k: wie viele es sind und wie laut.
    "a-wun-see": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle()), lp = filter("lowpass", 380, 0.5), g = verst(0.2), b1 = filter("bandpass", 430, 1.3), b2 = filter("bandpass", 980, 1.8), m1 = verst(0.05), m2 = verst(0.03);
      s.connect(lp).connect(g).connect(aus); s.connect(b1).connect(m1).connect(aus); s.connect(b2).connect(m2).connect(aus);
      let k = 0.3, warte = 900;
      takt(() => {
        // Stimmen: zwei Formanten, die unruhig auf und ab gehen
        glatt(g.gain, 0.16 + 0.08 * Math.random(), 0.6);
        glatt(m1.gain, (0.05 + 0.5 * k) * (0.45 + 0.9 * Math.random()), 0.07); glatt(b1.frequency, 360 + 210 * Math.random(), 0.09);
        glatt(m2.gain, (0.02 + 0.3 * k) * (0.3 + 1.1 * Math.random()), 0.06); glatt(b2.frequency, 820 + 620 * Math.random(), 0.08);
        warte -= 130;
        if (warte <= 0) { warte = 1100 + Math.random() * 1900; rausch(ctx.currentTime + 0.02, { dauer: 0.7, typ: "lowpass", f: 620, f2: 260, a: 0.2, r: 0.4, laut: 0.16, ziel: aus }); }
      }, 130);
      return { setze: (w) => { k = Math.max(0, Math.min(1, w)); } };
    }),
    // Wunderkerzen: Eine Kerze sprüht – helles Zischen und dichtes, feines
    // Prasseln; k: wie kräftig die Flamme ist. Klein spuckt sie nur noch, tiefer.
    "a-wun-kerze": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle()), hp = filter("highpass", 4200, 0.6), g = verst(0.05); s.connect(hp).connect(g).connect(aus);
      let k = 0.6;
      takt(() => {
        const jetzt = ctx.currentTime, n = Math.random() < 0.25 + 0.75 * k ? 1 + Math.floor(Math.random() * (0.6 + 2.6 * k)) : 0;
        glatt(g.gain, (0.015 + 0.15 * k) * (0.7 + 0.6 * Math.random()), 0.03);
        for (let i = 0; i < n; i += 1) rausch(jetzt + 0.004 + Math.random() * 0.04, { dauer: 0.008 + Math.random() * 0.012, f: (1500 + 4600 * k) * (0.7 + 0.8 * Math.random()), q: 1.5, a: 0.0006, r: 0.008, laut: (0.12 + 0.16 * Math.random()) * (0.6 + 0.4 * k), ziel: aus });
      }, 45);
      return { setze: (w) => { k = Math.max(0, Math.min(1, w)); glatt(hp.frequency, 2600 + 2400 * k, 0.1); } };
    }),
    // Döner: Ein Brot brennt an – es zischt und knackt, je länger, desto mehr.
    "a-dnr-rauch": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle()), bp = filter("bandpass", 3400, 0.7), g = verst(0.05); s.connect(bp).connect(g).connect(aus);
      let k = 0.5;
      takt(() => {
        glatt(g.gain, (0.05 + 0.2 * k) * (0.6 + 0.8 * Math.random()), 0.04);
        if (Math.random() < 0.2 + 0.6 * k) rausch(ctx.currentTime + 0.004 + Math.random() * 0.05, { dauer: 0.012, f: 1500 + 2600 * Math.random(), q: 1.8, a: 0.0006, r: 0.011, laut: 0.24 + 0.3 * Math.random(), ziel: aus });
      }, 60);
      return { setze: (w) => { k = Math.max(0, Math.min(1, w)); glatt(bp.frequency, 4200 - 1500 * k, 0.1); } };
    }),
    // === Goliath: Schleifen – Anfang ===
    // === Goliath: Schleifen – Ende ===
    // === Riss: Schleifen – Anfang ===
    // === Riss: Schleifen – Ende ===
    // === Schwarzes Loch: Schleifen – Anfang ===
    // Schwarzes Loch: Der Sog am Rand – ein kreisender Wirbel; k: wie nah das
    // Schiff ist. Näher heisst höher, heller und schneller im Kreis.
    "a-swl-sog": () => schleifeBauen(({ aus, merke }) => {
      const s = merke(rauschQuelle()), bp = filter("bandpass", 260, 1.5), g = verst(0.3); s.connect(bp).connect(g).connect(aus);
      const dreh = merke(osz("sine", 1.6)), tiefe = verst(0.17), wisch = verst(90); dreh.connect(tiefe).connect(g.gain); dreh.connect(wisch).connect(bp.frequency);
      const o = merke(osz("sine", 55)), og = verst(0.12); o.connect(og).connect(aus); const p = merke(osz("triangle", 110)), pl = filter("lowpass", 700, 0.7), pg = verst(0.03); p.connect(pl).connect(pg).connect(aus);
      return { setze: (k) => { const x = Math.max(0, Math.min(1, k)); glatt(bp.frequency, 240 + 1150 * x * x, 0.06); glatt(wisch.gain, 80 + 380 * x, 0.06); glatt(dreh.frequency, 1.6 + 8.5 * x, 0.1); glatt(o.frequency, 52 + 34 * x, 0.08); glatt(p.frequency, 104 + 150 * x, 0.08); glatt(pg.gain, 0.03 + 0.09 * x, 0.08); } };
    }),
    // === Schwarzes Loch: Schleifen – Ende ===
    // === Hochwasser: Schleifen – Anfang ===
    // Der Bach: unten rollt es, in der Mitte gurgelt es, und dann und wann
    // verschluckt sich das Wasser an einem Stein. k: wie viel er führt.
    "a-hws-bach": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle()), s2 = merke(rauschQuelle());
      const lp = filter("lowpass", 360, 0.5), bp = filter("bandpass", 760, 0.9), g = verst(0.3), g2 = verst(0.16);
      s.connect(lp).connect(g).connect(aus); s2.connect(bp).connect(g2).connect(aus);
      const w = merke(osz("sine", 0.7)), wg = verst(190), w2 = merke(osz("sine", 2.3)), wg2 = verst(0.05);
      w.connect(wg).connect(bp.frequency); w2.connect(wg2).connect(g2.gain);
      let k = 0.5;
      takt(() => { if (Math.random() < 0.3) { const f = 150 + Math.random() * 190; ton(f, ctx.currentTime + 0.01, { f2: f * 1.5, gleit: 0.06, a: 0.008, r: 0.05, laut: 0.03 + 0.04 * Math.random() * (1.3 - k), ziel: aus }); } }, 130);
      return { setze: (q) => { k = q; glatt(lp.frequency, 220 + 420 * q, 0.5); glatt(g.gain, 0.16 + 0.34 * q, 0.5); glatt(g2.gain, 0.12 + 0.1 * q, 0.5); } };
    }),
    // === Hochwasser: Schleifen – Ende ===
  };

  // ---------------------------------------------------------------------------
  // Aufnahmen
  // ---------------------------------------------------------------------------
  const puffer = new Map();   // datei → AudioBuffer
  const laden = new Map();    // datei → Promise
  const FASSUNG = (document.currentScript?.src.match(/[?&]v=([^&]+)/) || [])[1] || "";

  function ladeDatei(datei) {
    if (puffer.has(datei)) return Promise.resolve(puffer.get(datei));
    if (laden.has(datei)) return laden.get(datei);
    const c = ctx || kontext();
    if (!c) return Promise.resolve(null);
    const p = fetch(`klang/${datei}.mp3${FASSUNG ? `?v=${FASSUNG}` : ""}`)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(String(r.status)))))
      .then((roh) => new Promise((ok, nein) => c.decodeAudioData(roh, ok, nein)))
      .then((b) => { puffer.set(datei, b); return b; })
      .catch(() => { laden.delete(datei); return null; });
    laden.set(datei, p);
    return p;
  }

  function vorladen(bereich) {
    if (!bereich || !kontext()) return;
    const dateien = new Set();
    for (const [id, p] of Object.entries(PLAETZE)) if (p.d && id.startsWith(`${bereich}.`)) dateien.add(p.d);
    dateien.forEach((d) => { ladeDatei(d); });
  }

  // ---------------------------------------------------------------------------
  // ton() und kulisse()
  // ---------------------------------------------------------------------------
  // Für die Prüfung: was zuletzt geklungen hat.
  const protokoll = [];
  function merkeIn(id, art) {
    protokoll.push({ id, art, ms: Math.round(performance.now()) });
    if (protokoll.length > 300) protokoll.splice(0, protokoll.length - 300);
  }

  function spieleSynth(name, t, o, ziel) {
    const g = ctx.createGain();
    g.gain.value = db(PEGEL[name]) * (o.laut ?? 1);
    g.connect(ziel);
    const alt = bus;
    bus = g;
    try { SYNTH[name](t, o); } finally { bus = alt; }
    window.setTimeout(() => { try { g.disconnect(); } catch { /* weg */ } }, 8000);
  }

  function spielePuffer(b, t, o, ziel) {
    const s = ctx.createBufferSource();
    s.buffer = b;
    const streuung = o.streuung ?? 0.06;
    s.playbackRate.value = (o.hoehe || 1) * (1 + (Math.random() - 0.5) * streuung);
    const g = ctx.createGain();
    g.gain.value = o.laut ?? 1;
    s.connect(g).connect(ziel);
    s.start(t);
  }

  // Heisst nicht ton(): So heisst oben der Baustein der erzeugten Klänge,
  // und zwei Funktionen gleichen Namens überschreiben sich still.
  function spieleTon(id, o = {}) {
    const platz = PLAETZE[id];
    merkeIn(id, "ton");
    if (!platz || platz.schleife) return;
    const c = kontext();
    if (!c) return;
    try {
      const warte = Math.max(0, Number(o.verzoegerung) || 0);
      const t = c.currentTime + 0.005 + warte;
      if (platz.s) { spieleSynth(platz.s, t, o, effekte); return; }
      const b = puffer.get(platz.d);
      if (b) spielePuffer(b, t, o, effekte);
      // Noch nicht geladen (die erste Runde gleich nach dem Öffnen): laden
      // und nur dann nachholen, wenn es kaum zu spät ist – zur verlangten Zeit.
      else {
        const seit = performance.now();
        ladeDatei(platz.d).then((x) => {
          const vorbei = (performance.now() - seit) / 1000;
          if (x && vorbei < warte + 0.15) spielePuffer(x, c.currentTime + 0.005 + Math.max(0, warte - vorbei), o, effekte);
        });
      }
    } catch { /* ein Klang darf nie ein Spiel anhalten */ }
  }

  const laufend = new Map(); // id → Kulisse

  // Eine Kulisse, die nichts tut – ohne Ton, ohne Web Audio.
  const STUMM = { setze() {}, laut() {}, stop() {}, laeuft: false };

  function kulisse(id, { laut: startLaut = 1 } = {}) {
    const platz = PLAETZE[id];
    if (!platz || !platz.schleife) return STUMM;
    if (laufend.has(id)) return laufend.get(id);
    const c = kontext();
    if (!c) return STUMM;
    merkeIn(id, "kulisse");
    let k = 0.5;
    // Was stumm beginnt (Brenner, Schub, Reifen), startet mit laut: 0.
    let lautheit = Math.max(0, Math.min(1.5, Number(startLaut) || 0));
    let quelle = null;    // Aufnahme: AudioBufferSourceNode
    let bau = null;       // erzeugt: { setze, aufraeumen }
    let gestoppt = false;
    const pegel = platz.s ? db(PEGEL_SCHLEIFE[platz.s]) : 1;
    const huelle = c.createGain();
    huelle.gain.value = 0.0001;
    huelle.connect(kulissen);
    const tuer = platz.d && platz.filter ? filter("lowpass", platz.filter[0], 0.5) : null;
    if (tuer) tuer.connect(huelle);
    const ziel = () => pegel * lautheit * (platz.d && !tuer ? (platz.tempo ? 0.75 + 0.5 * k : 0.6 + 0.8 * k) : 1);
    const blende = () => huelle.gain.setTargetAtTime(Math.max(0.0001, ziel()), c.currentTime, 0.08);

    function anwenden() {
      if (bau) bau.setze(k);
      if (tuer) tuer.frequency.setTargetAtTime(platz.filter[0] * Math.pow(platz.filter[1] / platz.filter[0], k), c.currentTime, 0.07);
      if (quelle && platz.tempo) quelle.playbackRate.setTargetAtTime(0.8 + 0.5 * k, c.currentTime, 0.1);
      blende();
    }

    if (platz.s) {
      const alt = bus;
      bus = huelle;
      try { bau = SCHLEIFE[platz.s](); } finally { bus = alt; }
      anwenden();
    } else {
      ladeDatei(platz.d).then((b) => {
        if (!b || gestoppt) return;
        quelle = c.createBufferSource();
        quelle.buffer = b;
        quelle.loop = true;
        quelle.connect(tuer || huelle);
        quelle.start(c.currentTime, Math.random() * b.duration);
        anwenden();
      });
    }

    const k_ = {
      laeuft: true,
      setze(wert) {
        const neu = Math.max(0, Math.min(1, Number(wert) || 0));
        if (Math.abs(neu - k) < 0.005) return;
        k = neu;
        anwenden();
      },
      laut(wert) {
        const neu = Math.max(0, Math.min(1.5, Number(wert) || 0));
        if (Math.abs(neu - lautheit) < 0.005) return;
        lautheit = neu;
        blende();
      },
      stop() {
        if (gestoppt) return;
        gestoppt = true;
        k_.laeuft = false;
        laufend.delete(id);
        huelle.gain.setTargetAtTime(0.0001, c.currentTime, 0.08);
        window.setTimeout(() => {
          try { quelle?.stop(); } catch { /* schon aus */ }
          bau?.aufraeumen();
          try { huelle.disconnect(); } catch { /* weg */ }
        }, 500);
      },
    };
    laufend.set(id, k_);
    return k_;
  }

  // Ob eine Kulisse läuft – ohne sie zu starten.
  const laeuft = (id) => laufend.has(id);

  // Alle Kulissen aus – die Tafel kommt, die Runde ist vorbei.
  function stille() {
    [...laufend.values()].forEach((x) => x.stop());
  }

  // ---------------------------------------------------------------------------
  // Knöpfe ausserhalb des Spiels
  // ---------------------------------------------------------------------------
  // Ein leiser Klick auf jedem Knopf der Oberfläche: Leiste, Tafel, Fenster,
  // Startseite. Nicht im Spielfeld (dort klingt das Spiel selbst) und nicht im
  // Adminbereich.
  document.addEventListener("click", (e) => {
    const knopf = e.target?.closest?.("button, [role='button']");
    if (!knopf || knopf.disabled) return;
    if (document.body?.dataset?.seite === "admin" || location.pathname.includes("admin")) return;
    if (knopf.closest(".cm-play") && !knopf.closest(".cm-overlay")) return;
    if (knopf.closest(".ar-fenster-zu")) return; // das Fenster klingt selbst
    spieleTon("knopf");
  }, { capture: true, passive: true });

  // Vorladen, sobald die Seite Ruhe hat – die Aufnahmen des Spiels und der
  // Weg zum Lautsprecher samt Rauschen. Sonst baut der erste Klang einer
  // Runde all das mitten in einem Bild auf (im Replay ein spürbarer Ruck).
  const spaeter = window.requestIdleCallback || ((fn) => window.setTimeout(fn, 400));
  spaeter(() => {
    const b = BEREICH[document.body?.dataset?.spiel || ""];
    if (!b) return;
    vorladen(b);
    if (ctx) rauschen();
  });

  // Die Saiten des Hackbretts werden erst gerechnet: stimmen(midi) tut es
  // schon vor dem ersten Anschlag, damit der Ton beim Tippen nicht wartet.
  function stimmen(midi) {
    if (!kontext()) return;
    try { saiteRechnen(Math.round(Number(midi)) || 69); } catch { /* ein Klang darf nie ein Spiel anhalten */ }
  }

  window.ArcadeKlang = { ton: spieleTon, kulisse, laeuft, stille, vorladen, stimmen, PLAETZE, protokoll };
})();
