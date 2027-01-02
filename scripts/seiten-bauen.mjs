#!/usr/bin/env node
/*
 * seiten-bauen.mjs – Baut die Seiten, das Manifest und den Service Worker.
 * ---------------------------------------------------------------------------
 * Zwölf Spielseiten sehen einander bis auf vier Stellen gleich: der Name des
 * Spiels, die Bühne, das Skript, das sie füllt, und welches Spiel in der
 * Bestenliste gemeint ist. Von Hand gepflegt liefen sie auseinander – eine
 * Seite bekäme ein neues Skript, die andere nicht, und niemand merkte es, bis
 * ein Spiel weiss bliebe.
 *
 * Deshalb steht unten eine Tabelle und hier ein Skript. Ein neues Spiel heisst:
 *
 *   1. <spiel>.js aus der App herüberkopieren (und, falls es dazugehört,
 *      seinen Abschnitt aus styles.css).
 *   2. Eine Zeile in SPIELE hier, eine in mini-games.js.
 *   3. npm run bauen
 *
 * Der Service Worker entsteht aus denselben Daten: Was eine Seite lädt, steht
 * in seiner Liste – sonst fehlte offline genau das Spiel, das man spielen
 * wollte.
 *
 *   node scripts/seiten-bauen.mjs            schreibt die Dateien
 *   node scripts/seiten-bauen.mjs --pruefen  sagt nur, ob sie stimmen
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const WURZEL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// Die Fassung steht in jeder Adresse (?v=) und im Namen des Zwischenspeichers.
// Ändert sie sich, holt der Browser alles neu – ohne sie bekäme jemand das
// neue Spiel mit dem alten Stylesheet.
export const FASSUNG = "2027-01-02-5";

// Die Farbe der Leiste des Browsers und des Startbilds der installierten App:
// der dunkle Grund aller Seiten (--bg in styles.css).
const DUNKEL = "#0d0c11";

// Wo die arcade wohnt. Die Vorschau eines geteilten Links (WhatsApp, Signal,
// iMessage) holt ihr Bild nur über eine volle Adresse.
const ADRESSE = "https://games.alae.app";

/*
 * Die Spiele.
 *
 *   seite    Datei und Adresse: games.alae.app/turmbau
 *   spiel    der Name in der Bestenliste (miniScores.game), derselbe wie in
 *            der App – wer dort gespielt hat, steht hier in derselben Liste
 *   page     was am body steht; daran erkennt das Skript seine Seite
 *   js       das Skript des Spiels
 *   kunst    zusätzliche Zeichnungen, die es braucht
 *   gross    der Ordner mit den grossen Dateien des Spiels (Bilder, Modelle,
 *            Klänge), für die der Service Worker einen eigenen Speicher führt
 *            (GROSSE_DATEIEN)
 *   buehne   id und Klassen des einen Elements, in das alles hineingebaut wird
 */
export const SPIELE = [
  {
    seite: "kacheln", spiel: "tileMemory", page: "tiles", js: "kacheln.js",
    titel: "Kacheln-Knobeln", buehne: { id: "kk-stage", klasse: "cm-stage kk-stage" },
    text: "Kacheln-Knobeln: Merk dir, welche Kacheln geleuchtet haben, und tippe sie nach.",
    baut: "das Raster",
  },
  {
    seite: "fischteich", spiel: "fishPond", page: "pond", js: "fischteich.js",
    titel: "Fischteich", buehne: { id: "ft-stage", klasse: "cm-stage ft-stage" },
    text: "Fischteich: Tippe jeden Fisch an, bevor er davonschwimmt – wer zuerst kam, geht zuerst.",
    baut: "der Teich mit den Fischen",
  },
  {
    seite: "blaetter", spiel: "leafFlow", page: "leaves", js: "blaetter.js",
    titel: "Blätter im Strom", buehne: { id: "bs-stage", klasse: "cm-stage bs-stage" },
    text: "Blätter im Strom: 45 Sekunden lang wischen – orange Blätter wohin sie schwimmen, grüne wohin sie zeigen; richtig +1, falsch −2.",
    baut: "das Wasser mit den Blättern",
  },
  {
    seite: "turmbau", spiel: "towerStack", page: "tower", js: "turmbau.js",
    titel: "Turmbau", buehne: { id: "tb-stage", klasse: "cm-stage tb-stage" },
    text: "Turmbau: ein Block schwingt über dem Turm – tippe im richtigen Moment und stapel so hoch wie du kannst.",
    baut: "die Baustelle",
  },
  {
    seite: "bruecke", spiel: "bridgeBuilder", page: "bridge", js: "bruecke.js",
    titel: "Brückenbauer", buehne: { id: "br-stage", klasse: "cm-stage br-stage" },
    text: "Brückenbauer: Halte gedrückt, bis der Balken über die Schlucht reicht – und triff die rote Mitte des Pfeilers.",
    baut: "die Schlucht mit den Pfeilern",
  },
  {
    seite: "drehscheibe", spiel: "dartWheel", page: "wheel", js: "drehscheibe.js",
    titel: "Drehscheibe", buehne: { id: "dr-stage", klasse: "cm-stage dr-stage" },
    text: "Drehscheibe: Wirf Pfeil um Pfeil in die drehende Holzscheibe – ohne einen anderen zu treffen.",
    baut: "die Scheibe mit den Pfeilen",
  },
  {
    seite: "liane", spiel: "vineSwing", page: "vine", js: "liane.js",
    titel: "Lianenschwung", buehne: { id: "li-stage", klasse: "cm-stage li-stage" },
    text: "Lianenschwung: Halten heisst festhalten, Loslassen heisst fliegen – schwing den Affen über den Fluss, so weit du kommst.",
    baut: "der Fluss mit den Lianen",
  },
  {
    seite: "tunnelflug", spiel: "tunnelFlight", page: "tunnel", js: "tunnelflug.js",
    titel: "Tunnelflug", buehne: { id: "tf-stage", klasse: "cm-stage tf-stage" },
    text: "Tunnelflug: Halten heisst steigen, Loslassen heisst sinken – flieg durch den Tunnel, ohne die Wände zu berühren. Er wird enger, du wirst schneller.",
    baut: "der Tunnel mit dem Flugzeug",
  },
  {
    seite: "drift", spiel: "driftRace", page: "drift", js: "drift.js",
    titel: "Drift-Rennen", buehne: { id: "dt-stage", klasse: "cm-stage dt-stage" },
    text: "Drift-Rennen: Halten heisst driften, Loslassen heisst geradeaus – jag das Auto die Passstrasse hinauf, ohne die Leitplanke zu berühren.",
    baut: "die Passstrasse mit dem Auto",
  },
  {
    seite: "planeten", spiel: "planetHop", page: "planets", js: "planeten.js",
    titel: "Planetenhüpfer", buehne: { id: "ph-stage", klasse: "cm-stage ph-stage" },
    text: "Planetenhüpfer: Der Astronaut läuft um den Planeten – tippe im richtigen Moment, und er springt zum nächsten. Mitten auf den Planeten gibt es Bonus, mehrere hintereinander immer mehr.",
    baut: "das All mit den Planeten",
  },
  {
    seite: "mondlandung", spiel: "moonLander", page: "moon", js: "mondlandung.js",
    titel: "Mondlandung", buehne: { id: "ml-stage", klasse: "cm-stage ml-stage" },
    text: "Mondlandung: Halten gibt Schub, der Finger lenkt – setz die Fähre sanft auf die nächste Plattform. Je weniger Treibstoff du brauchst, desto mehr Punkte.",
    baut: "der Mond mit den Plattformen",
  },
  {
    seite: "schwerkraft", spiel: "gravityRun", page: "gravity", js: "schwerkraft.js",
    titel: "Schwerkraft-Läufer", buehne: { id: "sl-stage", klasse: "cm-stage sl-stage" },
    text: "Schwerkraft-Läufer: Tippe, und die Schwerkraft kehrt sich um – renn an Boden und Decke vorbei an Lücken, Stacheln und Blöcken. Es wird immer schneller.",
    baut: "der Neon-Korridor mit dem Läufer",
  },
  {
    seite: "huegel", spiel: "hillGlide", page: "hills", js: "huegel.js",
    titel: "Hügelflieger", buehne: { id: "hf-stage", klasse: "cm-stage hf-stage" },
    text: "Hügelflieger: Halten macht den Vogel schwer, Loslassen leicht – rutsch die Hügel hinab und flieg über die Kuppen, bevor die Sonne untergeht.",
    baut: "die Hügel mit dem Vogel",
  },
  {
    seite: "ballon", spiel: "balloonRide", page: "balloon", js: "ballon.js",
    titel: "Windschichten", buehne: { id: "bl-stage", klasse: "cm-stage bl-stage" },
    text: "Windschichten: Halten heizt den Brenner, Loslassen kühlt – jede Höhe hat ihren eigenen Wind. Such die Schicht, die dich weiterträgt.",
    baut: "der Himmel mit den Winden",
  },
  {
    seite: "slalom", spiel: "skiSlalom", page: "slalom", js: "slalom.js",
    titel: "Slalom", buehne: { id: "sk-stage", klasse: "cm-stage sk-stage" },
    text: "Slalom: Links halten lenkt nach links, rechts halten nach rechts – fahr durch jedes Tor, knapp an der inneren Stange gibt es Bonus.",
    baut: "die Piste mit den Toren",
  },
  {
    seite: "frosch", spiel: "frogHop", page: "frog", js: "frosch.js",
    titel: "Froschsprung", buehne: { id: "fr-stage", klasse: "cm-stage fr-stage" },
    text: "Froschsprung: Halten lädt den Sprung, Loslassen springt – lande auf dem nächsten Seerosenblatt, am besten genau in der Mitte.",
    baut: "der Teich mit den Seerosen",
  },
  {
    seite: "kranhafen", spiel: "craneHarbor", page: "harbor", js: "kranhafen.js",
    titel: "Kranhafen", buehne: { id: "kh-stage", klasse: "cm-stage kh-stage" },
    text: "Kranhafen: Der Container pendelt am Kran – tippe im richtigen Moment und stapel ihn auf das fahrende Schiff. Jedes Schiff bringt einen Auftrag: Hochhaus, Treppe, Sortieren, Eilfracht, Gefahrgut.",
    baut: "der Hafen mit dem Kran",
  },
  {
    seite: "seiltaenzer", spiel: "ropeWalk", page: "rope", js: "seiltaenzer.js",
    titel: "Seiltänzer", buehne: { id: "st-stage", klasse: "cm-stage st-stage" },
    text: "Seiltänzer: Links halten lehnt nach links, rechts nach rechts – halt gegen Böen und Vögel, so weit du kommst.",
    baut: "das Seil über der Schlucht",
  },
  {
    seite: "draht", spiel: "wireLoop", page: "wire", js: "draht.js",
    titel: "Heisser Draht", buehne: { id: "hd-stage", klasse: "cm-stage hd-stage" },
    text: "Heisser Draht: Führ den Ring mit dem Finger am Draht entlang – berührt er ihn, ist die Runde vorbei.",
    baut: "der Draht mit dem Ring",
  },
  {
    seite: "spuren", spiel: "twinLanes", page: "lanes", js: "spuren.js",
    titel: "Zwei Spuren", buehne: { id: "zs-stage", klasse: "cm-stage zs-stage" },
    text: "Zwei Spuren: Links tippen lenkt den linken Schlitten, rechts den rechten – weich aus und sammle, mit beiden zugleich.",
    baut: "die zwei Bahnen",
  },
  {
    seite: "ball", spiel: "keepyUppy", page: "keepy", js: "ball.js",
    titel: "Ball hochhalten", buehne: { id: "bh-stage", klasse: "cm-stage bh-stage" },
    text: "Ball hochhalten: Tippe auf den Ball, bevor er fällt – wo du ihn triffst, dorthin fliegt er.",
    baut: "der Platz mit dem Ball",
  },
  {
    seite: "jongleur", spiel: "juggler", page: "juggle", js: "jongleur.js",
    titel: "Jongleur", buehne: { id: "jg-stage", klasse: "cm-stage jg-stage" },
    text: "Jongleur: Links wirft die linke Hand, rechts die rechte – halte alle Bälle in der Luft. Länger halten wirft höher. Alle zehn Fänge kommt einer dazu.",
    baut: "die Manege mit dem Jongleur",
  },
  {
    seite: "turmspringen", spiel: "highDive", page: "highdive", js: "turmspringen.js",
    titel: "Turmspringen", buehne: { id: "ts-stage", klasse: "cm-stage ts-stage" },
    text: "Turmspringen: Halten dreht, Loslassen streckt – acht Sprünge, und jeder muss senkrecht ins Wasser. Perfekt zählt doppelt.",
    baut: "der Sprungturm im Bergsee",
  },
  {
    seite: "fallschirm", spiel: "skyDive", page: "skydive", js: "fallschirm.js",
    titel: "Fallschirm", buehne: { id: "fs-stage", klasse: "cm-stage fs-stage" },
    text: "Fallschirm: ein Tipp zieht den Schirm, so spät wie möglich – ein Tipp fängt die Landung ab.",
    baut: "der Himmel mit dem Springer",
  },
  {
    seite: "holzfaeller", spiel: "lumberCut", page: "lumber", js: "holzfaeller.js",
    titel: "Holzfäller", buehne: { id: "hl-stage", klasse: "cm-stage hl-stage" },
    text: "Holzfäller: Wisch quer durch jeden fliegenden Stamm – genau am roten Strich. Äste und Nagelstämme nicht treffen!",
    baut: "der Holzplatz mit den Stämmen",
  },
  {
    seite: "fledermaus", spiel: "batEcho", page: "bat", js: "fledermaus.js",
    titel: "Fledermaus", buehne: { id: "fm-stage", klasse: "cm-stage fm-stage" },
    text: "Fledermaus: Die Höhle ist dunkel – tippe links, und dein Ruf lässt die Wände kurz aufleuchten. Rechts flatterst du.",
    baut: "die dunkle Höhle mit der Fledermaus",
  },
  {
    seite: "ninja", spiel: "timeNinja", page: "ninja", js: "ninja.js",
    titel: "Zeitlupen-Ninja", buehne: { id: "nj-stage", klasse: "cm-stage nj-stage" },
    text: "Zeitlupen-Ninja: Die Zeit läuft nur, wenn du läufst – zieh den Ninja an Pfeilen, Klingen und Fallen vorbei bis zum Tor.",
    baut: "der Dojo-Hof mit dem Ninja",
  },
  {
    seite: "freitaucher", spiel: "freeDive", page: "freedive", js: "freitaucher.js",
    titel: "Freitaucher", buehne: { id: "fd-stage", klasse: "cm-stage fd-stage" },
    text: "Freitaucher: Ein Atemzug, so tief du dich traust – halte, um zu schwimmen. Nur Perlen, die du nach oben bringst, zählen.",
    baut: "das Meer mit dem Taucher",
  },
  {
    seite: "schwarm", spiel: "flockFlight", page: "flock", js: "schwarm.js",
    titel: "Schwarm", buehne: { id: "sw-stage", klasse: "cm-stage sw-stage" },
    text: "Schwarm: Links lenkt nach links, rechts nach rechts, beide ballen den Schwarm – führ ihn genau durch die Mitte jeder Lücke. Perfekt bringt Vögel.",
    baut: "das Meer im Abendlicht mit dem Schwarm",
  },
  {
    seite: "welle", spiel: "waveRide", page: "wave", js: "welle.js",
    titel: "Die Welle", buehne: { id: "wl-stage", klasse: "cm-stage wl-stage" },
    text: "Die Welle: Links halten fährt die Wand hinauf, rechts hinunter – pump dir Schwung und surf tief in der Röhre, nur dort gibt es Punkte. Hinter dir jagt der Schaum.",
    baut: "die Welle im Abendlicht mit der Surferin",
  },
  {
    seite: "steinhuepfer", spiel: "stoneSkip", page: "skip", js: "steinhuepfer.js",
    titel: "Steinhüpfer", buehne: { id: "sh-stage", klasse: "cm-stage sh-stage" },
    text: "Steinhüpfer: Drücken, wenn der Stein aufsetzt, halten, so weit er springen soll – über Seerosen, Treibholz, Enten und Boote auf dem stillen Bergsee. Wie viele Meter schaffst du?",
    baut: "der Bergsee bei Tagesanbruch mit dem Stein",
  },
  {
    seite: "eiskanal", spiel: "iceRun", page: "icerun", js: "eiskanal.js",
    titel: "Eiskanal", buehne: { id: "ek-stage", klasse: "cm-stage ek-stage" },
    text: "Eiskanal: Links halten lenkt nach links, rechts nach rechts – eine Bobfahrt bei Nacht durch Steilkurven im Flutlicht. Die ruhige Linie bringt Tempo, jede Bande bremst.",
    baut: "die Eisbahn bei Nacht mit dem Bob",
  },
  {
    seite: "felsflug", spiel: "cliffFlight", page: "cliff", js: "felsflug.js",
    titel: "Felsflug", buehne: { id: "ff-stage", klasse: "cm-stage ff-stage" },
    text: "Felsflug: Im Wingsuit durch die Schlucht, links oder rechts halten – je näher am Fels, desto mehr Punkte. Der erste Kontakt beendet die Runde.",
    baut: "die Schlucht im Morgenlicht mit dem Flieger",
  },
  {
    seite: "zahlengleis", spiel: "numberLine", page: "numberline", js: "zahlengleis.js",
    titel: "Wo hält der Zug?", buehne: { id: "zg-stage", klasse: "cm-stage zg-stage" },
    text: "Wo hält der Zug? Schieb den Zug auf dem Gleis dorthin, wo die Zahl liegt.",
    baut: "das Gleis mit dem Zug",
  },
  {
    seite: "heizer", spiel: "boilerRoom", page: "boiler", js: "heizer.js",
    titel: "Der Heizer", buehne: { id: "hz-stage", klasse: "cm-stage hz-stage" },
    text: "Der Heizer: Jeder Kessel fällt – leg Kohle nach, aber nie im roten Feld.",
    baut: "die Reihe der Kessel",
  },
  {
    seite: "hammerwurf", spiel: "hammerThrow", page: "hammer", js: "hammerwurf.js",
    titel: "Hammerwurf", buehne: { id: "hw-stage", klasse: "cm-stage hw-stage" },
    text: "Hammerwurf: Er dreht sich immer schneller – tippe, und er lässt los. Triff den Sektor und wirf über die Linie, die mit jedem Wurf weiter wandert.",
    baut: "das Stadion mit dem Werfer",
  },
  {
    seite: "entenfamilie", spiel: "duckCrossing", page: "ducks", js: "entenfamilie.js",
    titel: "Entenfamilie", buehne: { id: "ef-stage", klasse: "cm-stage ef-stage" },
    text: "Entenfamilie: Halten heisst schwimmen, Loslassen warten – bring die Küken zwischen den Booten über den Fluss. Jedes Ufer bringt ein Küken mehr.",
    baut: "der Fluss mit den Booten",
  },
  {
    seite: "grubenlore", spiel: "mineCart", page: "minecart", js: "grubenlore.js",
    titel: "Höhlenfahrt", buehne: { id: "gl-stage", klasse: "cm-stage gl-stage" },
    text: "Höhlenfahrt: Halten heisst bremsen, Loslassen rollen – jag die Lore durchs Bergwerk: langsam unters Felsdach, mit Schwung über den Schacht. Hinter dir stürzt der Stollen ein.",
    baut: "das Bergwerk mit der Lore",
  },
  {
    seite: "rotoren", spiel: "twinRotor", page: "rotors", js: "rotoren.js",
    titel: "Zwei Rotoren", buehne: { id: "zr-stage", klasse: "cm-stage zr-stage" },
    text: "Zwei Rotoren: Links hält den linken Rotor, rechts den rechten – flieg die Drohne durch die Lichttore über den Dächern, am besten mitten hindurch. Jedes Tor lädt den Akku nach.",
    baut: "die Nacht über den Dächern mit der Drohne",
  },
  {
    seite: "augenmass", spiel: "eyeMeasure", page: "eye", js: "augenmass.js",
    titel: "Augenmass", buehne: { id: "am-stage", klasse: "cm-stage am-stage" },
    text: "Augenmass: Zehn Blätter, kein Lineal – wo trifft die Kugel nach der Bande die Wand, wo landet der Ball, wo ist der Mittelpunkt? Setz das Fadenkreuz so genau du kannst, danach wird auf den Zehntelmillimeter nachgemessen.",
    baut: "die Blaupause mit dem Fadenkreuz",
  },
  {
    seite: "feuerseil", spiel: "fireRope", page: "firerope", js: "feuerseil.js",
    titel: "Feuerseil", buehne: { id: "fe-stage", klasse: "cm-stage fe-stage" },
    text: "Feuerseil: Tippen heisst hüpfen, halten springt höher – bleib über dem brennenden Seil. Es dreht immer schneller, zögert, kehrt um und bekommt ein zweites.",
    baut: "der Dorfplatz bei Nacht mit dem Feuerseil",
  },
  {
    seite: "flaggen", spiel: "flagCommand", page: "flags", js: "flaggen.js",
    titel: "Flaggenkommando", buehne: { id: "fk-stage", klasse: "cm-stage fk-stage" },
    text: "Flaggenkommando: Zeig, was der Kapitän zeigt – links halten hebt den roten Wimpel, rechts die gelbe Fahne. Die Frist wird kürzer, er täuscht an und dreht sich um.",
    baut: "die Brücke des Schiffs mit dem Kapitän",
  },
  {
    seite: "zeitgefuehl", spiel: "timeSense", page: "timesense", js: "zeitgefuehl.js",
    titel: "Zeitgefühl", buehne: { id: "zf-stage", klasse: "cm-stage zf-stage" },
    text: "Zeitgefühl: Die Stoppuhr läuft an und verschwindet – tippe im richtigen Augenblick. Zehn Aufgaben, und jede Hundertstelsekunde daneben kostet einen Punkt.",
    baut: "die Werkbank mit der Stoppuhr",
  },
  {
    seite: "kletterwand", spiel: "speedClimb", page: "climb", js: "kletterwand.js",
    titel: "Kletterwand", buehne: { id: "kw-stage", klasse: "cm-stage kw-stage" },
    text: "Kletterwand: Tippe den nächsten Griff an, genau in die Mitte – je genauer, desto besser der Halt. Die Kraft läuft, die Griffe werden kleiner, bröckeln und gleiten davon.",
    baut: "der Kletterturm im Abendlicht mit der Kletterin",
  },
  {
    seite: "freihand", spiel: "freeHand", page: "sketch", js: "freihand.js",
    titel: "Freihand", buehne: { id: "fh-stage", klasse: "cm-stage fh-stage" },
    text: "Freihand: Zehn Blätter, ein Bleistift, kein Lineal und kein Zirkel – zieh den Kreis, das Lot, das Spiegelbild, das Fünfeck in einem Zug. Danach legt der Rotstift die ideale Form darüber und misst nach.",
    baut: "der Zeichentisch mit dem Blatt und dem Bleistift",
  },
  {
    seite: "kopfkino", spiel: "mindsEye", page: "mindseye", js: "kopfkino.js",
    titel: "Kopfkino", buehne: { id: "kn-stage", klasse: "cm-stage kn-stage" },
    text: "Kopfkino: Zehn Aufgaben fürs Vorstellungsvermögen – Würfelnetze falten, Körper drehen, einen Laser durch Spiegel schicken, ein Getriebe durchschauen. Elf Arten, und nach der Antwort läuft der Film wirklich.",
    baut: "die Leinwand mit dem Würfelnetz, das sich faltet",
  },
  {
    seite: "eisstock", spiel: "iceStock", page: "icestock", js: "eisstock.js",
    titel: "Eisstock", buehne: { id: "es-stage", klasse: "cm-stage es-stage" },
    text: "Eisstock: Zehn Bahnen, je ein Schub – spann den Stock wie eine Schleuder und lass ihn gleiten: durch Schnee, über die Bande, an Balken vorbei. Gemessen wird auf den Zentimeter, wie nah er an der Mitte liegen bleibt.",
    baut: "die Eisbahn mit dem Stock und den Ringen des Ziels",
  },
  {
    seite: "gratwanderung", spiel: "ridgeRun", page: "ridge", js: "gratwanderung.js",
    titel: "Gratwanderung", buehne: { id: "gw-stage", klasse: "cm-stage gw-stage" },
    text: "Gratwanderung: Ein Tipp wechselt die Richtung – der Steinbock rennt über den schmalen Grat hoch über dem Nebelmeer, und wer die Kehre verpasst, stürzt. Er wird immer schneller, der Grat schmaler, dazu Tannen und Nebel.",
    baut: "der Grat über dem Nebelmeer mit dem Steinbock",
  },
  {
    seite: "kaminfeger", spiel: "chimneySweep", page: "chimney", js: "kaminfeger.js",
    titel: "Kaminfeger", buehne: { id: "kf-stage", klasse: "cm-stage kf-stage" },
    text: "Kaminfeger: Ein Tipp, und er springt an die Wand gegenüber – immer im selben Bogen, ein Stockwerk höher. Er rutscht ab, von unten steigt der Rauch, und an den Wänden hängen Laternen, Schilder und Balkone: Wer auf einem landet, stürzt.",
    baut: "die nächtliche Gasse mit den zwei Häusern und dem Kaminfeger",
  },
  {
    seite: "dachlaeufer", spiel: "roofRun", page: "roofrun", js: "dachlaeufer.js",
    titel: "Dachläufer", buehne: { id: "dl-stage", klasse: "cm-stage dl-stage" },
    text: "Dachläufer: Halten springt, länger halten springt weiter – ein Bote rennt in der Abenddämmerung über die Dächer der Altstadt, immer schneller. Wer in eine Lücke fällt oder an eine Hauswand prallt, hat verloren.",
    baut: "die Dächer der Altstadt in der Abenddämmerung mit dem Boten",
  },
  {
    seite: "stampfwerk", spiel: "stampMill", page: "stampmill", js: "stampfwerk.js",
    titel: "Stampfwerk", buehne: { id: "sm-stage", klasse: "cm-stage sm-stage" },
    text: "Stampfwerk: Halten heisst laufen, loslassen heisst stehen – eine Maus muss unter den stampfenden Hämmern einer alten Schmiede durch. Wer zu lange wartet, den holt der Dampf ein; wen ein Hammer trifft, der hat verloren.",
    baut: "die Hammerschmiede mit den stampfenden Hämmern und der Maus",
  },
  {
    seite: "bienenflug", spiel: "beeFlight", page: "beeflight", js: "bienenflug.js",
    titel: "Bienenflug", buehne: { id: "bf-stage", klasse: "cm-stage bf-stage" },
    text: "Bienenflug: Ein Tipp, und die Biene kehrt um – sie kreist um eine grosse Blüte, sammelt Pollen auf ihrer Bahn und weicht den Wespen aus, die quer über die Wiese fliegen. Wer erwischt wird oder wem der Nektar ausgeht, ist raus.",
    baut: "die Sommerwiese mit der Blüte, der Biene und den Wespen",
  },
  {
    seite: "marsrover", spiel: "marsRover", page: "marsrover", js: "marsrover.js",
    titel: "Marsrover", buehne: { id: "mr-stage", klasse: "cm-stage mr-stage" },
    text: "Marsrover: Ein Tipp funkt «Springen» zum Mars – aber der Befehl braucht Zeit, und der Rover springt erst, wenn er ankommt. Wer über Krater und Felsen will, muss vorausdenken; unter einem Felsbogen springt besser niemand.",
    baut: "die Marsebene im Abendlicht mit dem Rover, den Kratern und den Felsbögen",
  },
  {
    seite: "spiegelsee", spiel: "mirrorLake", page: "spiegelsee", js: "spiegelsee.js",
    titel: "Spiegelsee", buehne: { id: "sg-stage", klasse: "cm-stage sg-stage" },
    text: "Spiegelsee: Ein Tipp, und beide springen zugleich – die Läuferin am Ufer hinauf, ihr Spiegelbild im Bergsee hinab. Doch der See zeigt nicht die Wirklichkeit: Unten stehen andere Hindernisse als oben, und jeder Sprung muss für beide Welten passen.",
    baut: "den Bergsee im Morgengrauen mit der Läuferin und ihrem Spiegelbild",
  },
  {
    seite: "seifenblase", spiel: "soapBubble", page: "seifenblase", js: "seifenblase.js",
    titel: "Seifenblase", buehne: { id: "sb-stage", klasse: "cm-stage sb-stage" },
    text: "Seifenblase: Ein Tipp bläst die Blase vom Finger weg – je näher, desto stärker. Eine Rennstrecke aus Lichtbändern windet sich in den Abendhimmel, hinauf, hinüber und wieder hinunter – wer schneller ist, holt mehr Punkte, doch wer den Rand berührt, dem zerplatzt sie.",
    baut: "die Rennstrecke im Abendhimmel mit der Seifenblase",
  },
  {
    seite: "wasserlaeufer", spiel: "pondSkater", page: "wasserlaeufer", js: "wasserlaeufer.js",
    titel: "Wasserläufer", buehne: { id: "wa-stage", klasse: "cm-stage wa-stage" },
    text: "Wasserläufer: Zurückziehen und loslassen wie eine Schleuder – Richtung und Stärke bestimmst du. Von Seerosenblatt zu Seerosenblatt den Bach hinauf, bevor das Blatt untergeht und bevor der Fisch schnappt – je weiter, desto mehr Punkte, dazu Boni für Volltreffer, knappe Fluchten und kleine Blätter.",
    baut: "den Teich am Nachmittag mit dem Wasserläufer und den Seerosenblättern",
  },
  {
    seite: "polwechsel", spiel: "poleSwitch", page: "polwechsel", js: "polwechsel.js",
    titel: "Polwechsel", buehne: { id: "pw-stage", klasse: "cm-stage pw-stage" },
    text: "Polwechsel: Ein Tipp polt die fallende Stahlkugel um – ungleich zieht an, gleich stösst ab. Wer die roten und blauen Magnete im Schacht voraus liest, fällt durch jede Lücke; wer falsch gepolt ist, zerschellt.",
    baut: "den Magnetschacht mit der Stahlkugel, vom alten Labor bis zum glühenden Kern",
  },
  {
    seite: "liftboy", spiel: "liftBoy", page: "liftboy", js: "liftboy.js",
    titel: "Liftboy", buehne: { id: "lb-stage", klasse: "cm-stage lb-stage" },
    text: "Liftboy: Ein Tipp, und er steigt in die Kabine nebenan – im Grandhotel laufen die Lifte wie ein Paternoster, ohne anzuhalten. Nur wenn drüben eine freie Kabine bündig ist, klappt der Schritt – genau bündig gibt einen Punkt extra; wer zu lange wartet, fährt in den Maschinenraum.",
    baut: "den Lichthof des Grandhotels mit den Paternoster-Liften und dem Liftboy",
  },
  {
    seite: "glockenturm", spiel: "bellTower", page: "glockenturm", js: "glockenturm.js",
    titel: "Glockenturm", buehne: { id: "gt-stage", klasse: "cm-stage gt-stage" },
    text: "Glockenturm: Ein Tipp, und der Glöcknerjunge lässt los und springt zum nächsten Seil – Heiligabend im Kirchturm, die Griffe heben und senken sich mit den schwingenden Glocken. Nur der Wollgriff hält; wer sauber klettert, läutet «Stille Nacht».",
    baut: "den Glockenstuhl im verschneiten Kirchturm mit dem Glöcknerjungen",
  },
  {
    seite: "kugelfisch", spiel: "pufferFish", page: "kugelfisch", js: "kugelfisch.js",
    titel: "Kugelfisch", buehne: { id: "kg-stage", klasse: "cm-stage kg-stage" },
    text: "Kugelfisch: Halten bläst ihn auf, Loslassen macht ihn schlank – ein Korallenriff bei Nacht. Aufgeblasen steigt er und schreckt Barrakuda und Muräne ab, schlank sinkt er und passt unter die Felsbögen.",
    baut: "das Korallenriff bei Nacht mit dem Kugelfisch",
  },
  {
    seite: "schneeball", spiel: "snowBall", page: "schneeball", js: "schneeball.js",
    titel: "Schneeball", buehne: { id: "sn-stage", klasse: "cm-stage sn-stage" },
    text: "Schneeball: Links und rechts lenken, Schnee sammeln – ein verschneiter Hang über dem Bergdorf. Schneehaufen machen den Ball grösser, Schanzen tragen ihn, hinter ihm folgt die Lawine.",
    baut: "den verschneiten Hang über dem Bergdorf mit dem Schneeball",
  },
  {
    seite: "heckenlaeufer", spiel: "hedgeRun", page: "heckenlaeufer", js: "heckenlaeufer.js",
    titel: "Heckenläufer", buehne: { id: "hk-stage", klasse: "cm-stage hk-stage" },
    text: "Heckenläufer: Wischen biegt ab, springt und rutscht – ein Heckenlabyrinth im Schlossgarten in der Abenddämmerung. Der Gärtnerjunge rennt von selbst und immer schneller: links und rechts um die Ecken, hoch über Hecke und Wasserbecken, runter unter dem Rosenbogen durch.",
    baut: "das Heckenlabyrinth im Schlossgarten mit dem Gärtnerjungen",
  },
  {
    seite: "flipperturm", spiel: "flipperTower", page: "flipperturm", js: "flipperturm.js",
    titel: "Flipperturm", buehne: { id: "fu-stage", klasse: "cm-stage fu-stage" },
    text: "Flipperturm: Links und rechts die Flipper, Halten fängt die Kugel – ein alter Flipperkasten aus Holz und Messing, hochkant und ohne Ende. Durch die leuchtende Klappe geht es in die nächste Etage, und von unten rückt der Boden nach.",
    baut: "den Flipperturm aus Holz und Messing mit Kugel, Flippern und Klappen",
  },
  {
    seite: "brio-bahn", spiel: "signalBox", page: "brio-bahn", js: "brio-bahn.js",
    titel: "Brio-Bahn", buehne: { id: "wk-stage", klasse: "cm-stage wk-stage" }, gross: "bilder/brio-bahn",
    text: "Brio-Bahn: Die Holzbahn auf der Wolldecke – Tippen dreht die Weichen. Aus dem Tunnel kommen farbige Züge, und jeder muss in das Haus seiner Farbe. Zuerst zwei Weichen und drei Farben, dann wächst die Bahn mitten in der Fahrt: neue Schienen, neue Weichen, neue Häuser – bis zum ersten falschen Zug.",
    baut: "die Holzbahn auf der Wolldecke mit Tunnel, Drehscheiben und den farbigen Häusern",
  },
  {
    seite: "drehwelt", spiel: "spinWorld", page: "drehwelt", js: "drehwelt.js",
    titel: "Drehwelt", buehne: { id: "dw-stage", klasse: "cm-stage dw-stage" },
    text: "Drehwelt: Tippen dreht die Kammer, die Murmel fällt immer nach unten – ein Schacht voller Steinkammern. Durch den leuchtenden Ausgang geht es in die nächste, vorbei an Stacheln: Wer schnell durch ist, holt bis zu 10 Punkte – zählt der Zähler auf 0, ist die Kammer voll Sand.",
    baut: "den Schacht mit den drehbaren Steinkammern und der Glasmurmel",
  },
  {
    seite: "haengebruecke", spiel: "ropeBridge", page: "haengebruecke", js: "haengebruecke.js",
    titel: "Hängebrücke", buehne: { id: "hb-stage", klasse: "cm-stage hb-stage" },
    text: "Hängebrücke: Links ein Schritt, rechts ein Sprung übers nächste Brett – eine morsche Seilbrücke durch die Schlucht im Morgengrauen. Löcher überspringen, morsche Bretter nur betreten, nie draufspringen – und hinter dir reisst die Brücke, immer schneller.",
    baut: "die Hängebrücke in der Schlucht mit der Wanderin",
  },
  {
    seite: "zeitdreher", spiel: "clockRewind", page: "zeitdreher", js: "zeitdreher.js",
    titel: "Zeitdreher", buehne: { id: "zd-stage", klasse: "cm-stage zd-stage" },
    text: "Zeitdreher: Halten dreht die Zeit zurück – im Innern einer riesigen Turmuhr läuft eine Aufziehfigur aus Messing von selbst über den Steg. Pendel, Gatter und Torräder laufen rückwärts, solange die Feder reicht; nur die Figur läuft weiter.",
    baut: "das Uhrwerk der Turmuhr mit der Aufziehfigur, Pendeln, Gattern und Torrädern",
  },
  {
    seite: "duenneseis", spiel: "thinIce", page: "duenneseis", js: "duenneseis.js",
    titel: "Dünnes Eis", buehne: { id: "di-stage", klasse: "cm-stage di-stage" },
    text: "Dünnes Eis: Halten lenkt, die Laternen geben Schwung – ein Bergsee in der Mondnacht, schwarzes Eis unter Sternen und Nordlicht. Hinter der Läuferin bricht das Eis, und die Kante wird immer schneller: um Wasserlöcher herum, über dünnes Eis, das bremst, von Laterne zu Laterne.",
    baut: "den Bergsee in der Mondnacht mit der Läuferin und den Laternen",
  },
  {
    seite: "huetehund", spiel: "sheepDog", page: "huetehund", js: "huetehund.js",
    titel: "Hütehund", buehne: { id: "hh-stage", klasse: "cm-stage hh-stage" },
    text: "Hütehund: Der Finger führt den Hund, die Schafe weichen ihm aus – eine Alp im Abendlicht. Treib die Herde schnell und dicht durch Gatter um Gatter, durch reissende Bäche, an Wölfen und am Adler vorbei. Jedes Schaf, das durchkommt, zählt; die Runde dauert, solange dir noch eines bleibt.",
    baut: "die Alp im Abendlicht mit Herde, Hund, Gattern, Felskante, Bach, Wölfen und Adler",
  },
  {
    seite: "kreidebahn", spiel: "chalkTrack", page: "kreidebahn", js: "kreidebahn.js",
    titel: "Kreidebahn", buehne: { id: "kb-stage", klasse: "cm-stage kb-stage" },
    text: "Kreidebahn: Der Schlitten fährt auf deiner Kreidelinie – eine Schiefertafel bei Nacht, Berge, Tannen und Sterne in Kreide. Die Kreide zeichnet vor dem Schlitten auf der Höhe deines Fingers: Steil heisst schnell, zwischen Felsen führen enge Tore hindurch, und wo die Tafel nass ist, hält keine Kreide. Dort hilft nur Schwung und eine selbst gezeichnete Schanze.",
    baut: "die Schiefertafel mit Bergen, Felsen, Kreide und Schlitten",
  },
  {
    seite: "feuerwerker", spiel: "fireworks", page: "feuerwerker", js: "feuerwerker.js",
    titel: "Feuerwerker", buehne: { id: "fw-stage", klasse: "cm-stage fw-stage" },
    text: "Feuerwerker: Jede Rakete im Takt in ihren Ring – eine Sommernacht am See, das Feuerwerk über der Altstadt spiegelt sich im Wasser. Rot steigt schnell, Gold mittel, Blau langsam: Wer im Puls des Abends abschiesst, hat sie mitten im Ring, wenn er zündet.",
    baut: "die Sommernacht am See mit Floss, Ringen und Feuerwerk",
  },
  {
    seite: "blitzfaenger", spiel: "lightningRod", page: "blitzfaenger", js: "blitzfaenger.js",
    titel: "Blitzfänger", buehne: { id: "bz-stage", klasse: "cm-stage bz-stage" },
    text: "Blitzfänger: Ein Tipp setzt den Blitzableiter, bevor es einschlägt – ein Bergdorf in der Gewitternacht. Der Leitblitz tastet sich in Stufen von der Wolke herab und verästelt sich; der hellste Ast schlägt ein. Wer früh setzt, holt mehr Punkte, wer danebenliegt, sieht ein Dach brennen. Später kommen Täuschäste, Wind, Doppelblitze und ein Wanderer mit Schirm.",
    baut: "das Bergdorf in der Gewitternacht mit Leitblitzen und Blitzableiter",
  },
  {
    seite: "lawinenpieps", spiel: "avalancheBeacon", page: "lawinenpieps", js: "lawinenpieps.js",
    titel: "Lawinenpieps", buehne: { id: "lp-stage", klasse: "cm-stage lp-stage" },
    text: "Lawinenpieps: Das Suchgerät piepst schneller, je näher du kommst – ein Lawinenkegel im klaren Winterlicht. Der Pfeil führt im Bogen der Feldlinie hin, unter drei Metern zählt nur noch die kleinste Zahl: dort sondieren, treffen, graben. Jeder Verschüttete hat eine Überlebensuhr, und später liegen zwei oder drei im Kegel.",
    baut: "den Lawinenkegel im Winterlicht mit Retter, Suchgerät, Sonde und Schaufel",
  },
  {
    seite: "dominobahn", spiel: "dominoRun", page: "dominobahn", js: "dominobahn.js",
    titel: "Dominobahn", buehne: { id: "db-stage", klasse: "cm-stage db-stage" },
    text: "Dominobahn: Hinter deinem Finger kippt die Kette – ein langer Holztisch am Abend, Tassen, Bücher und Teelichter im Lampenlicht. Du hältst eine Richtung, und der Ring legt die Steine von selbst vor die fallende Kette: zur Seite gezogen biegt sie im Bogen, zurückgezogen nimmt er Steine wieder auf – wer zögert, wird eingeholt. Um Tassen herum, über Läufer und Bücherstufen, und über die Lücke zwischen zwei Tischen hilft ein Rampenstein.",
    baut: "den Holztisch am Abend mit Tassen, Büchern, Teelichtern und der Dominokette",
  },
  {
    seite: "schneemann", spiel: "summerSnowman", page: "schneemann", js: "schneemann.js",
    titel: "Schneemann im Sommer", buehne: { id: "smr-stage", klasse: "cm-stage smr-stage" },
    text: "Schneemann im Sommer: Bleib im Schatten, die Sonne schmilzt ihn – ein Dorfplatz im Hochsommer, Pflaster, Brunnen, Café, Park und Badi. Der Finger führt den Schneemann von Schatten zu Schatten: unter Wolken, Sonnenschirmen und Bäumen, hinter Velos, Lieferwagen und dem Zeppelin her – bevor ihn die Mittagshitze einholt.",
    baut: "den Dorfplatz im Hochsommer mit Schatten, Schirmen, Brunnen und dem Schneemann",
  },
  {
    seite: "sturmauge", spiel: "stormEye", page: "sturmauge", js: "sturmauge.js",
    titel: "Auge des Sturms", buehne: { id: "stm-stage", klasse: "cm-stage stm-stage" },
    text: "Auge des Sturms: Kreise im Auge des Hurrikans durch die Lücken der Wolkenringe – eine Nacht auf dem Meer, Mondlicht, ringsum die Wolkenwand mit Blitzen und Regenbändern. Halte links oder rechts, und die Sturmschwalbe kreist mit oder gegen den Uhrzeigersinn. Die Ringe ziehen sich zur Mitte zusammen, immer schneller und enger: Tore, Zickzack, Wendeltreppen und Wirbel, die sich drehen.",
    baut: "das Auge des Hurrikans bei Nacht mit Wolkenwand, Blitzen und der Sturmschwalbe",
  },
  {
    seite: "hackbrett", spiel: "dulcimer", page: "hackbrett", js: "hackbrett.js",
    titel: "Hackbrett", buehne: { id: "hbr-stage", klasse: "cm-stage hbr-stage" },
    text: "Hackbrett: Schlag die leuchtende Saite an – ein altes Appenzeller Hackbrett in der Stube, unter der Lampe. Die Noten rutschen auf vier Saitenchören dem Steg entgegen; jeder Anschlag spielt die nächste Note eines Medleys von Grieg bis Mozart, immer schneller. Eine falsche Saite oder eine verpasste Note, und das Stück ist aus.",
    baut: "das Hackbrett in der Stube mit Saiten, Stegen, Rosetten und Schlegeln",
  },
  {
    seite: "abseilen", spiel: "ropeTeam", page: "abseilen", js: "abseilen.js",
    titel: "Abseilen", buehne: { id: "ssf-stage", klasse: "cm-stage ssf-stage" },
    text: "Abseilen: Vom Gipfelkreuz die Granitwand hinunter – im ersten Morgenlicht, tief unten das Wolkenmeer. Einer hängt am Haken, der andere kreist am Seil. Tipp, wenn er am leuchtenden Haken darunter ist: Er klinkt ein, und der andere schwingt weiter. Die Haken bröckeln, es wird bald schneller, die Greifweite kleiner, und Felsnasen, Rost und Umlenkhaken kommen dazu – dann Pendelhaken, die an ihrer Schlinge hin und her schwingen, und Doppelhaken, rot verbunden: zweimal schnell hintereinander tippen. Edelweiss gibt es für eine Extrarunde.",
    baut: "die Granitwand unter dem Gipfelkreuz mit Wolkenmeer und der Seilschaft",
  },
  {
    seite: "flohzirkus", spiel: "fleaCircus", page: "flohzirkus", js: "flohzirkus.js",
    titel: "Flohzirkus", buehne: { id: "flz-stage", klasse: "cm-stage flz-stage" },
    text: "Flohzirkus: Spann einen Faden, der Floh federt davon hoch – ein alter Flohzirkus unter der Lupe, nachts im Zelt, von der Manege bis unter die Kuppel. Ein Strich ist ein Seidenfaden: flach gespannt geht es gerade hinauf, schräg zur Seite, und jeder Faden hält nur einen Sprung. Das Bild steigt immer schneller – vorbei an Messern, Kerzen, Fackeln und Jonglierkeulen, mitten durch die Feuerreifen.",
    baut: "das Zirkuszelt bei Nacht mit Manege, Messern, Kerzen, Feuerreifen und dem Floh",
  },
  {
    seite: "toeffli", spiel: "mopedFlip", page: "toeffli", js: "toeffli.js",
    titel: "Töffli", buehne: { id: "tfl-stage", klasse: "cm-stage tfl-stage" },
    text: "Töffli: Halten gibt Gas, in der Luft dreht Halten einen Salto – eine Passstrasse im Alpenglühen, Arven, Heuschober und die Lichter im Tal. Das Töffli knattert über Holzrampen, Tobel und die grosse Heuschanze: rechtzeitig loslassen und auf beiden Rädern landen. Jeder Salto füllt den Tank, der sich sonst leert.",
    baut: "die Passstrasse im Alpenglühen mit Rampen, Tobeln, Heuschanze und dem Töffli",
  },
  {
    seite: "leuchtturm", spiel: "lighthouse", page: "leuchtturm", js: "leuchtturm.js",
    titel: "Leuchtturm", buehne: { id: "lht-stage", klasse: "cm-stage lht-stage" },
    text: "Leuchtturm: Dreh den Turm, die Flamme fällt durch die Luken – ein alter Leuchtturm in der Sturmnacht, vorn aufgeschnitten, Blitze über dem Meer. Die Flamme aus dem Leuchtfeuer, ein kleines Feuermonster, hüpft auf den Böden; liegt eine Luke unter ihr, fällt sie ein Stockwerk tiefer. Pfützen löschen sie, ohne neues Stockwerk geht ihr der Zug aus – und drei am Stück schlagen durch den nächsten Boden: Weissglühend kann ihr bis zur Landung keine Pfütze etwas anhaben.",
    baut: "den Leuchtturm in der Sturmnacht mit Böden, Pfützen, Säule, Leuchtfeuer und dem kleinen Feuermonster",
  },
  {
    seite: "doppelgaenger", spiel: "doppelganger", page: "doppelgaenger", js: "doppelgaenger.js",
    titel: "Doppelgänger", buehne: { id: "dpg-stage", klasse: "cm-stage dpg-stage" },
    text: "Doppelgänger: Hol den Schlüssel, geh durchs Tor – dann läuft die Zeit zurück. Nachts im Uhrturm, auf der Rückseite des grossen Zifferblatts: In jeder neuen Schleife geht jedes frühere Ich seinen Weg noch einmal, genau so, wie du ihn gegangen bist, alle zugleich. Begegnest du einem, ist es aus. Die Uhr wird knapper, die Wege werden weiter, und jede Schleife bringt ein Echo mehr.",
    baut: "das Zifferblatt im Uhrturm, die Türen und die Zeit",
  },
  {
    seite: "spiegelkabinett", spiel: "mirrorCabinet", page: "spiegelkabinett", js: "spiegelkabinett.js",
    titel: "Spiegelkabinett", buehne: { id: "spk-stage", klasse: "cm-stage spk-stage" },
    text: "Spiegelkabinett: Klapp die Spiegel, lenk das Licht durch die Kristalle – ein Spiegelkabinett auf dem nächtlichen Jahrmarkt, roter Samt und ein goldener Rahmen voller Glühbirnen. Ein Lichtstrahl läuft Feld für Feld über das Brett; ein Tipp klappt einen Spiegel um, und der Strahl biegt ab. Trifft er den Rahmen, ist es aus, und das Licht verblasst, bis der nächste Kristall es wieder hell macht.",
    baut: "das Spiegelkabinett mit Samtvorhängen, goldenem Rahmen, Spiegeln, Kristallen und dem Lichtstrahl",
  },
  {
    seite: "pickel", spiel: "iceAxe", page: "pickel", js: "pickel.js",
    titel: "Pickel", buehne: { id: "pkl-stage", klasse: "cm-stage pkl-stage" },
    text: "Pickel: Der Finger führt den Eispickel, hakt er, zieht er dich hoch – eine Eiswand im Mondlicht, tief unten das Dorf, darüber das Nordlicht. Ein Murmeltier mit Helm und Stirnlampe: Hau den Pickel ins Eis und zieh dich daran hinauf, Fels und Glatteis halten nicht. Erst griffige Stufen, dann Eisfälle, Dächer, Glatteisplatten und Spalten. Wie viele Meter schaffst du in 60 Sekunden?",
    baut: "die Eiswand im Mondlicht mit Eisfällen, Dächern, Glatteis und dem Murmeltier",
  },
  {
    seite: "gluehwurm", spiel: "glowWorm", page: "gluehwurm", js: "gluehwurm.js",
    titel: "Glühwurm", buehne: { id: "glw-stage", klasse: "cm-stage glw-stage" },
    text: "Glühwurm: Halte links oder rechts, sammle die Lichter, flieg nie in die eigene Leuchtspur – eine Sommernacht am Waldweiher, Seerosen, Schilf und Farn, der Mond spiegelt sich im Wasser. Der Glühwurm fliegt immer und zieht seine Spur hinter sich her; jedes Licht macht sie länger, jeder fünfte, ein Mondtropfen, brennt sie wieder kürzer. Erst ruhig und nah, dann immer schneller und weiter.",
    baut: "den Waldweiher bei Nacht mit Seerosen, Schilf, Mondspiegel und dem Glühwurm",
  },
  {
    seite: "tresor", spiel: "safeCrack", page: "tresor", js: "tresor.js",
    titel: "Tresor", buehne: { id: "trs-stage", klasse: "cm-stage trs-stage" },
    text: "Tresor: Tippe, wenn der Zeiger in der Kerbe steht, und knack das Schloss – nachts im Tresorraum einer Bank, eine schwere Stahltür mit Messingschloss im Licht der Taschenlampe, dahinter die Laserschranken. Der Zeiger läuft ums Schloss; ein Tipp in der leuchtenden Kerbe lässt ihn umkehren, daneben oder vorbei heult der Alarm. Jeder Tresor ist schneller, die Kerben schmaler. Wie viele knackst du?",
    baut: "den Tresorraum mit Stahltür, Zahlenschloss, Laserschranken und Gold",
  },
  {
    seite: "fluglotse", spiel: "airTraffic", page: "fluglotse", js: "fluglotse.js",
    titel: "Fluglotse", buehne: { id: "flg-stage", klasse: "cm-stage flg-stage" },
    text: "Fluglotse: Zieh jedem Flugzeug die Linie auf seinen Platz – ein Flugplatz im Alpental in der Dämmerung, mit Bergsee, Dorf und Pistenlichtern. Orange auf die Piste in Pfeilrichtung, Grün aufs H, Blau auf den See. Erst eins, dann immer mehr und immer schneller, später Jets. Kommen sich zwei zu nahe, ist die Runde vorbei. Wie viele bringst du herunter?",
    baut: "den Flugplatz im Alpental mit Piste, Helikopterplatz, Bergsee und den Flugzeugen",
  },
  {
    seite: "eisbohrer", spiel: "iceDrill", page: "eisbohrer", js: "eisbohrer.js",
    titel: "Eisbohrer", buehne: { id: "ebo-stage", klasse: "cm-stage ebo-stage" },
    text: "Eisbohrer: Halten bohrt in die nächste Schicht, loslassen zieht zurück – ein Gletscher in klarer Nacht, seitlich aufgeschnitten, oben Sterne und der Bohrturm im Schnee. Die Eisschichten ziehen seitlich vorbei und tragen Felsbrocken mit: Steckt die Spitze drin, wenn einer kommt, bricht der Bohrer. Mehrere Schichten am Stück zählen mehr, und von oben friert das Bohrloch nach.",
    baut: "den Gletscher mit Eisschichten, Felsbrocken, Wasseradern und dem Bohrturm unter dem Sternenhimmel",
  },
  {
    seite: "zuendschnur", spiel: "fuseSpark", page: "zuendschnur", js: "zuendschnur.js",
    titel: "Zündschnur", buehne: { id: "zds-stage", klasse: "cm-stage zds-stage" },
    text: "Zündschnur: Leg die Schnur, bevor der Funke dich einholt – ein alter Estrich in der Nacht vor dem 1. August, voller Kisten, Truhen und Koffer, und das einzige Licht ist der Funke, der sprühend die Schnur entlangfrisst. Mit dem Finger legst du das Ende um das Gerümpel, der Funke folgt immer schneller. Wo es durchs Dach tropft, geht es nur nach dem Tropfen durch; Feuerwerk am Weg zündest du mit; Kerzen flackern auf. Wie weit kommt der Funke?",
    baut: "den dunklen Estrich mit Gerümpel, Dachschrägen, Mondlicht und dem sprühenden Funken",
  },
  {
    seite: "eispalast", spiel: "icePalace", page: "eispalast", js: "eispalast.js",
    titel: "Eispalast", buehne: { id: "eip-stage", klasse: "cm-stage eip-stage" },
    text: "Eispalast: Wische, und das Hermelin rutscht übers Eis, bis es anstösst – ein Palast aus Gletschereis tief im Berg, nachts, blaues Licht in den Wänden, Raureif glitzert. Gang um Gang geht es nach oben, von unten steigt das Schmelzwasser. Schneehaufen bremsen, Eiszapfen und Löcher im dünnen Eis sind das Ende, Pfeilplatten lenken um. Wie hoch kommst du?",
    baut: "den Eispalast mit Gängen aus Gletschereis, Schneehaufen, Eiszapfen, dünnem Eis, Kristallen und dem Hermelin",
  },
  {
    seite: "schattentheater", spiel: "shadowPlay", page: "schattentheater", js: "schattentheater.js",
    titel: "Schattentheater", buehne: { id: "sth-stage", klasse: "cm-stage sth-stage" },
    text: "Schattentheater: Der Finger schiebt die Kerze, und der kleine Schattenmann geht auf den Schatten – ein Dachboden bei Nacht, ein altes Leintuch an der Wand, davor Kisten, Koffer, Bücher, ein Kaktus und eine Laterne, nur als Umrisse. Je näher ein Ding an der Kerze steht, desto grösser sein Schatten und desto weiter wandert er. Lücken schliessen, eine Stufe vor die hohe Wand schieben, den Kaktus auf den Sockel stellen – ins Licht fallen, anstossen oder in Stacheln treten heisst: vorbei.",
    baut: "den Dachboden mit Leintuch, Dachfenster und Mond, die Dinge auf dem Tisch, die Kerze und den Schattenmann",
  },
  {
    seite: "laternenanzuender", spiel: "lampLighter", page: "laternenanzuender", js: "laternenanzuender.js",
    titel: "Laternenanzünder", buehne: { id: "lta-stage", klasse: "cm-stage lta-stage" },
    text: "Laternenanzünder: Der Finger hebt und senkt die Stange, die Flamme zündet jede Laterne – Heiligabend in der Altstadt, Schnee fällt, der Weihnachtsmarkt leuchtet. Das Velo fährt von selbst und immer schneller durch die Gassen: Jede Laterne, die du anzündest, erhellt den Weg vor dir, wer eine verpasst, fährt ins Dunkel. Wirtshausschilder, Balkone, Wäscheleinen und Torbögen – stösst die Spitze an, bricht die Stange.",
    baut: "die Altstadt am Heiligabend mit Giebelhäusern, Laternen, Weihnachtsmarkt und dem Laternenanzünder auf dem Velo",
  },
  {
    seite: "klavierzuegler", spiel: "pianoHoist", page: "klavierzuegler", js: "klavierzuegler.js",
    titel: "Klavierzügler", buehne: { id: "klz-stage", klasse: "cm-stage klz-stage" },
    text: "Klavierzügler: Zwei Seile, ein Balken, ein Flügel auf Rollen – ein Puppenhaus in echtem 3D, hinter jedem Fenster wohnt jemand. Der Balken steigt von selbst und immer schneller: Links halten hebt das linke Ende, rechts halten das rechte, und der Flügel rollt klimpernd mit seiner ganzen Trägheit zur tiefen Seite. Offene Fenster sind Löcher in die falsche Wohnung, im goldenen winkt die Kundschaft und zahlt Trinkgeld – und schon hängt der nächste Flügel am Haken. Weiter oben kommen Rollläden, ein Wind, gegen den man ansteuern muss, und ein Seil, das nachgibt.",
    baut: "ein Puppenhaus mit erleuchteten Zimmern und davor zwei Zügelmänner, die einen Flügel auf einem Balken hinaufziehen",
  },
  {
    seite: "trychler", spiel: "bellRinger", page: "trychler", js: "trychler.js",
    titel: "Trychler", buehne: { id: "tyl-stage", klasse: "cm-stage tyl-stage" },
    text: "Trychler: Schwing die schwere Glocke und vertreib die Geister – Altjahrswoche im Haslital, ein lebender Holzschnitt aus Schnee, Fackeln und Nebel. Der Finger führt den Trychler, die Glocke schwingt am Lederriemen hinterher. Nur eine schnelle Glocke vertreibt; mehrere Geister im selben Schwung zählen +1, +2, +3. Berührt dich einer, ist die Runde vorbei. Wie lange hältst du bis Mitternacht durch?",
    baut: "den Dorfplatz im Haslital mit Holzhäusern, Fackeln, Geistern und dem Trychler mit seiner Glocke",
  },
  {
    seite: "apfelschuss", spiel: "appleShot", page: "apfelschuss", js: "apfelschuss.js",
    titel: "Apfelschuss", buehne: { id: "aps-stage", klasse: "cm-stage aps-stage" },
    text: "Zurückziehen, zielen, loslassen: Kein Apfel darf zu Boden fallen – ein Schweizer Reiseplakat wird lebendig, Tell kniet mit der Armbrust auf dem Marktplatz von Altdorf. Walter und Hedwig werfen die Äpfel, der Bolzen braucht einen Augenblick bis zum Ziel: vorhalten! Mehrere Äpfel auf einer Linie geben mit einem einzigen Bolzen viel mehr. Und immer wieder wird es still: Walter steht drüben mit dem Apfel auf dem Kopf, und du hast genau einen Schuss.",
    baut: "das lebende Reiseplakat von Altdorf mit Berg, Marktplatz, Volk, Tell mit der Armbrust und den fliegenden Äpfeln",
  },
  {
    seite: "musketier", spiel: "musketeer", page: "musketier", js: "musketier.js",
    titel: "Musketier", buehne: { id: "mus-stage", klasse: "cm-stage mus-stage" },
    text: "Musketier: Allein gegen die ganze Garde – auf zwei geschwungenen Treppen kommen die Gegner von links und rechts, und jeder Treffer spritzt Farbe aufs Papier. Links tippen sticht links, rechts tippen sticht rechts, aber nur, wer in Reichweite steht. Wer ins Leere sticht, steht kurz ohne Deckung da. Hauptleute, Mantelträger, Messerwerfer, Schildträger und Läufer mischen sich unter die Garde, und nach jedem Blatt wartet ein Duell.",
    baut: "musketier.js",
  },
  {
    seite: "motte", spiel: "mothFlame", page: "motte", js: "motte.js",
    titel: "Motte", buehne: { id: "mot-stage", klasse: "cm-stage mot-stage" },
    text: "Motte: Je näher am Feuer, desto mehr Punkte – desto dichter die Funken. 1. August auf der Alp, von oben: Ein Höhenfeuer beleuchtet Leute, Kühe und Tannen, und eine Motte will zum Licht. Der Finger schiebt sie frei, irgendwo auf dem Bild (oder Maus, Pfeiltasten). Vier Lichtkreise geben 1, 3, 6 und 10 Punkte je Sekunde; Kränze, Spiralen, Fächer, Ringmauern, Rosetten und platzende Scheite kommen immer in derselben Folge und lassen sich üben. Vor der Stichflamme hinaus – und danach mitten hinein, dann zählt alles doppelt.",
    baut: "Höhenfeuer, Motte, Funkenmuster und Punkte",
  },
  {
    seite: "kaleidoskop", spiel: "kaleidoscope", page: "kaleidoskop", js: "kaleidoskop.js",
    titel: "Kaleidoskop", buehne: { id: "kal-stage", klasse: "cm-stage kal-stage" },
    text: "Kaleidoskop: Eine Perle führen, und alle ihre Spiegelbilder ziehen mit – der Blick durchs Messingrohr auf leuchtendes Glas, das sich dreht und bei jeder Stufe in ein neues Muster fällt. Jede Perle holt Edelsteine, keine darf eine Scherbe berühren: Splitter, Zeiger, Pendel und Wellen ziehen quer durchs ganze Rund, und mit jeder Stufe werden es mehr Spiegel, erst zwei Perlen, am Schluss acht.",
    baut: "das Kaleidoskop aus Messing und Glas, die Perle mit ihren Spiegelbildern, die Edelsteine und die Scherben",
  },
  {
    seite: "zapping", spiel: "channelZap", page: "zapping", js: "zapping.js",
    titel: "Zapping", buehne: { id: "zap-stage", klasse: "cm-stage zap-stage" },
    text: "Grosis alter Fernseher schaltet von selbst um – mach auf jedem Kanal, was das Wort verlangt. Kaminfeger, Quizshow, Western, Rösti: Alle paar Sekunden wartet eine andere Aufgabe. Jeder Fehler brennt eine von drei Sicherungen durch, und nach jeder Sendepause läuft alles schneller.",
    baut: "zapping.js – der Kern, 21 Kanäle, die Stube",
  },
  {
    seite: "roesselsprung", spiel: "knightRun", page: "roesselsprung", js: "roesselsprung.js",
    titel: "Rösselsprung", buehne: { id: "rsp-stage", klasse: "cm-stage rsp-stage" },
    text: "Rösselsprung: Spring wie der Springer im Schach, das Brett stürzt ab – Ein Marmorpferd auf einem endlosen Schachbrett über den Wolken, vor dir Statuen aus Obsidian, hinter dir brechen die Platten weg. Tipp auf ein leuchtendes Feld, und du springst. Es gelten die Regeln des Schachs: Wer auf einem bedrohten Feld landet, wird geschlagen, wer auf einer ungedeckten Figur landet, schlägt sie. Jede Reihe zählt, jede Figur ihren Schachwert, der König zwanzig.",
    baut: "Endloses Schachbrett aus Marmor (Weg zuerst, dann Figuren), Bruchkante, Bild in WebGL 2",
  },
  {
    seite: "jahreszeiten", spiel: "seasonRun", page: "jahreszeiten", js: "jahreszeiten.js",
    titel: "Jahreszeiten", buehne: { id: "jhz-stage", klasse: "cm-stage jhz-stage" },
    text: "Jahreszeiten: Ein Tipp macht aus dem Sommer den Winter – eine Hirtin rennt mit ihrem Gitzi durch die Alpen, immer schneller. Tippen wechselt Sommer und Winter: Im Winter trägt der See, die Kühe sind im Stall und der Bär schläft; im Sommer sind Wächten und Eisvorhänge weg. Der wachsende Schnee wirft sie auf Felsstufen hinauf. Edelweiss und Eiskristalle bringen Punkte dazu.",
    baut: "Den Weg, die beiden Welten und die Welle dazwischen baut jahreszeiten.js in #jhz-stage.",
  },
  {
    seite: "fuchs", spiel: "foxHunt", page: "fuchs", js: "fuchs.js",
    titel: "Fuchs und Meute", buehne: { id: "fux-stage", klasse: "cm-stage fux-stage" },
    text: "Fuchs und Meute: Lock die Hunde in Bäume, Zäune und ineinander – eine Winternacht von oben, blaues Mondlicht auf dem Schnee, lange Schatten, und jede Spur bleibt liegen. Der Fuchs rennt immer; halte links oder rechts, und er dreht, beide zusammen, und er schlägt einen Haken. Die Hunde sind schneller, drehen aber weiter: Wer in einen Baum kracht, sitzt benommen im Schnee. Bald kommen Windhund, Sennenhund und Dogge dazu, mit ihnen Schneefall, Nebel und das Morgenrot.",
    baut: "die verschneite Landschaft von oben mit Hof, Wald, Bach und See, den Fuchs, die Meute und ihre Spuren im Schnee",
  },
  {
    seite: "drachenkampf", spiel: "kiteFight", page: "drachenkampf", js: "drachenkampf.js",
    titel: "Drachenkampf", buehne: { id: "dra-stage", klasse: "cm-stage dra-stage" },
    text: "Kapp die Schnüre der anderen und hüte deine eigene – Uttarayan, das Drachenfest über den Dächern: Halten zieht die Schnur straff, und dein Drachen schiesst der Nase nach; loslassen, und er dreht sich. Fliegt er durch eine fremde Schnur, ist sie gekappt. Rote Drachen zielen auf deine Schnur, dazu kommen Böen, Tauben, Laternenketten und der Meisterdrachen. Ist deine Schnur ab, ist die Runde aus.",
    baut: "Der Himmel über der Stadt entsteht in drachenkampf.js.",
  },
  {
    seite: "toepferscheibe", spiel: "potteryWheel", page: "toepferscheibe", js: "toepferscheibe.js",
    titel: "Töpferscheibe", buehne: { id: "toe-stage", klasse: "cm-stage toe-stage" },
    text: "Töpferscheibe: Ein Strich nach oben, und aus dem Klumpen wächst eine Vase – eine Werkstatt über dem Mittelmeer, nasser Ton im warmen Streiflicht. Folge mit dem Rand dem leuchtenden Umriss: Wer daneben zieht, bringt die Scheibe ins Eiern, wer zögert, dem trocknet der Ton von unten weg. Jedes fertige Gefäss fährt durchs Feuer, bekommt seine Glasur und kommt ins Regal; je genauer, desto mehr Punkte. Weicher Ton, Klumpen neben der Mitte, Zwillinge aus dem Gedächtnis und die Nacht machen es schwer.",
    baut: "die Werkstatt am Meer mit Bogenfenster und Regal, die Scheibe, den nassen Ton und die Glasuren",
  },
  {
    seite: "boxbude", spiel: "boxingBooth", page: "boxbude", js: "boxbude.js",
    titel: "Boxbude", buehne: { id: "box-stage", klasse: "cm-stage box-stage" },
    text: "Boxbude: Jahrmarkt um 1900, sieben Gegner, zwei Fäuste – du stehst im Ring und schaust aus den eigenen Augen. Holt der Gegner aus, wische weg von der leuchtenden Faust (nach unten: ducken); geht sein Schlag ins Leere, steht er offen, und du tippst links und rechts zu. Der Bäckermeister, der Matrose, der Turnlehrer, der Kraftmensch, das Känguru, der Baron und der Box-Automat verraten sich alle anders. Wer drauflosschlägt, trifft nur die Deckung; nach drei Treffern gehst du k. o.",
    baut: "boxbude.js",
  },
  {
    seite: "champagner", spiel: "champagneTray", page: "champagner", js: "champagner.js",
    titel: "Champagner", buehne: { id: "cha-stage", klasse: "cm-stage cha-stage" },
    text: "Champagner: Trag ein volles Silbertablett durch den Ballsaal – in den Zwanzigerjahren gleiten Tanzpaare in fliessenden Roben über spiegelndes Parkett, und auf dem Tablett rutschen, klirren und kippen die Schalen, wie es ihnen passt. Es geht von selbst vorwärts, immer schneller; der Finger führt nach links und rechts. Wer die Hand hebt, nimmt im Vorbeigehen ein Glas, und jedes Glas in Serie zählt mehr. Fällt eines herunter, beginnt die Serie von vorn – beim Zusammenstoss oder ohne ein einziges Glas ist Schluss.",
    baut: "champagner.js",
  },
  {
    seite: "abbruch", spiel: "wreckingBall", page: "abbruch", js: "abbruch.js",
    titel: "Abbruch", buehne: { id: "abb-stage", klasse: "cm-stage abb-stage" },
    text: "Abbruch: Hol Schwung und reiss ein, was dem Kran im Weg steht – ein riesiger Kran fährt von selbst die Strasse entlang, und an seinem Seil hängt eine tonnenschwere Kugel. Der Finger führt die Laufkatze hin und her und das Seil hinauf und hinunter, den Rest macht das Pendel. Häuser mit rotem Kreuz müssen weg, bevor der Kran da ist; golden gerahmte darf die Kugel nie berühren. Wer tief trifft, holt alles auf einmal herunter – samt Badewannen, Klavieren und Betten.",
    baut: "abbruch.js",
  },
  {
    seite: "fahnenschwinger", spiel: "flagThrow", page: "fahnenschwinger", js: "fahnenschwinger.js",
    titel: "Fahnenschwinger", buehne: { id: "fah-stage", klasse: "cm-stage fah-stage" },
    text: "Fahnenschwinger: Die Fahne hinaufwerfen und am Griff wieder fangen – eine riesige Fahne aus Seide, durch die das Licht scheint, und ein Band quer über die Wiese. Halten und schwingen, im Schwung hinauf loslassen, und wenn sie herunterkommt, am freien Griff zupacken. Jeder Wurf muss über das Band, und das Band steigt. Der Alphornbläser hält seinen Ton nur kurz, dazu kommen Böen, ein zweites Band, eine schwere Fahne, Dohlen und der Zuwurf eines zweiten Schwingers. Jede halbe Drehung zählt.",
    baut: "fahnenschwinger.js",
  },
  {
    seite: "hosenlupf", spiel: "swissWrestling", page: "hosenlupf", js: "hosenlupf.js",
    titel: "Hosenlupf", buehne: { id: "hos-stage", klasse: "cm-stage hos-stage" },
    text: "Hosenlupf: Zwei Schwinger, ein Griff, ein Wurf in den Abendhimmel – links halten drückt nach links, rechts halten nach rechts, beide zugleich lupfen. Gelupft wird, wenn der andere schlecht steht: Dann fliegt er in hohem Bogen auf den Rücken. Vom Lehrling über den Metzger und den Bösen mit dem Eichenkranz bis zum jungen Muni, der nicht umfallen will. Zehn Punkte je Gang, dazu bis zu zehn für den Wurf.",
    baut: "hosenlupf.js baut die Bühne in #hos-stage auf. Reihenfolge wie bei klavierzuegler.html.",
  },
  {
    seite: "primadonna", spiel: "primaDonna", page: "primadonna", js: "primadonna.js",
    titel: "Primadonna", buehne: { id: "pri-stage", klasse: "cm-stage pri-stage" },
    text: "Dein Finger ist die Stimme: halten, singen, Gläser zersingen – ein barockes Papiertheater mit Wolken an Schnüren, Zahnrädern und einer Primadonna, deren Rock sich mit der Tonhöhe ausfährt. Kristallgläser kommen ihr entgegen, jedes auf seinem Ton, und zusammen ergeben sie berühmte Arien von der Ode an die Freude bis zur Königin der Nacht. Loslassen heisst Luft holen; Rotes darf die Stimme nie treffen. Jeder Fehler zerreisst eines der drei Seile, an denen der Kronleuchter hängt.",
    baut: "das barocke Papiertheater mit der Primadonna, ihrer Stimme als leuchtendem Band, den Kristallgläsern und dem Kronleuchter",
  },
  {
    seite: "geisselchloepfer", spiel: "whipCrack", page: "geisselchloepfer", js: "geisselchloepfer.js",
    titel: "Geisselchlöpfer", buehne: { id: "gei-stage", klasse: "cm-stage gei-stage" },
    text: "Geisselchlöpfer: Nur der Knall vertreibt die Wintergeister – Ein verschneiter Dorfplatz in der blauen Stunde, dichter Nebel, drei Laternen und eine Geissel aus Licht. Ausholen, zuschlagen, zurückziehen: Wo die Spitze umschlägt, knallt es, der Nebel reisst auf und die Geister lösen sich. Mehrere mit einem Knall geben mehr Punkte. Holzmasken brauchen zwei Knalle, Kinder mit Räbeliechtli darf keiner treffen, der Westwind drückt die Schnur ab, und der Wilde Mann trägt drei Glocken. Geht die letzte Laterne aus, ist die Nacht verloren.",
    baut: "geisselchloepfer.js",
  },
  {
    seite: "burgbelagerung", spiel: "castleSiege", page: "burgbelagerung", js: "burgbelagerung.js",
    titel: "Burgbelagerung", buehne: { id: "bur-stage", klasse: "cm-stage bur-stage" },
    text: "Burgbelagerung: Eine mittelalterliche Buchseite wird lebendig – Hasen mit Spiessen, Ritter auf Schnecken und ein Drache aus der Initiale ziehen gegen deine Burg. Halte gedrückt, und der Arm der grossen Schleuder schwingt; lass los, und die Schlinge geht auf: früh steil und nah, spät flach und weit. Trifft ein Stein mehrere, zählt jeder mehr als der vorige. Türme kippst du auf das eigene Heer, Schnecken triffst du nur von oben, Schildkröten nur unten durch. Nach jeder Welle blättert die Seite um.",
    baut: "die gemalten Buchseiten mit Rautenhimmel, Ranken und Initialen, die Burg mit der grossen Schleuder und das Heer aus Hasen, Schnecken und Türmen",
  },
  {
    seite: "kugellabyrinth", spiel: "marbleMaze", page: "kugellabyrinth", js: "kugellabyrinth.js",
    titel: "Kugellabyrinth", buehne: { id: "kgl-stage", klasse: "cm-stage kgl-stage" },
    text: "Kugellabyrinth: Das Holzlabyrinth von früher, nur ohne Ende – eine schwere Stahlkugel, Nussbaum, Messing und tief darunter das Räderwerk einer riesigen Uhr. Der Finger kippt das Brett: Auflegen und ziehen, die Kugel rollt an und lässt sich nur mit Gegenneigen wieder fangen. Hinter ihr klappen die Bretter weg und stürzen in die Tiefe, vor ihr warten Löcher, Stege, Klapptüren, drehende Scheiben, Wippen, Magnete und Federbolzen. Jeder Meter zählt, Glöckchen und Sterne liegen dort, wo es heikel ist.",
    baut: "ein endloses Holzlabyrinth über einem Uhrwerk, darauf eine spiegelnde Stahlkugel zwischen Löchern und Leisten",
  },
  {
    seite: "wanderfalke", spiel: "falconDive", page: "wanderfalke", js: "wanderfalke.js",
    titel: "Wanderfalke", buehne: { id: "wfk-stage", klasse: "cm-stage wfk-stage" },
    text: "Flügel anlegen und stürzen, im letzten Augenblick abfangen – ein Wanderfalke fliegt durch ein Alpental, der See glänzt, unter ihm ziehen die Tauben. Halten lässt ihn fallen, bis gegen 390 km/h, loslassen öffnet die Flügel, und der Schwung trägt ihn wieder hinauf. Nur im Sturz und schnell genug schlägt er seine Beute; sie gibt ihm Kraft, und je schneller, desto mehr Punkte. Dazwischen Felsbögen, Seilbahnen, ein Steinadler, Heissluftballone, ein Nebelmeer mit dem nächsten Tal darunter und ein Gewitter in der Nacht.",
    baut: "das Alpental mit See, Dörfern und Bergen, den Wanderfalken Feder für Feder, die Vögel und was ihm im Weg steht",
  },
  {
    seite: "wunderkerzen", spiel: "sparklers", page: "wunderkerzen", js: "wunderkerzen.js",
    titel: "Wunderkerzen", buehne: { id: "wun-stage", klasse: "cm-stage wun-stage" },
    text: "Wunderkerzen: Zwei Hände, zwei Figuren, beide zugleich – Silvester am See, eine Minute vor Mitternacht, in jeder Hand eine Wunderkerze. Links ein Kreis, rechts eine Linie rauf und runter: Beide Flammen müssen ihrem Ring folgen, so genau wie möglich. Jede fertige Figur steigt als Rakete auf und zerplatzt am Himmel genau so, wie du sie gezeichnet hast. Neue Figuren kündigen sich an, dann schaukeln, wandern und verlöschen sie. Erlischt eine Kerze, ist die Runde aus.",
    baut: "wunderkerzen.js",
  },
  {
    seite: "ohne-bremsen", spiel: "noBrakes", page: "ohne-bremsen", js: "ohne-bremsen.js",
    titel: "Ohne Bremsen", buehne: { id: "ohb-stage", klasse: "cm-stage ohb-stage" }, gross: "ohne-bremsen",
    text: "Ein alter Käselaster, zwölf Laibe und keine Bremsen: Es geht nur noch bergab – links halten, rechts halten, alles andere passiert von selbst. Mitten durch eine Lawine, über weggebrochene Brücken und durch eine Stadt, in der gerade der Vulkan ausbricht, dann hinauf in die Polarnacht, auf den Käsemond und über die Milchstrasse. Was aus Holz ist, zersplittert; Autos und Felsen kosten Käse, und wer über die Kante gerät, stürzt ab. Wie weit kommst du, bevor der letzte Laib davonrollt?",
    baut: "die Strecke Meter für Meter, fünf Welten, den Laster und alles, was unterwegs in die Luft geht; Bilder, Modelle und Klänge liegen in ohne-bremsen/",
  },
  {
    seite: "doener", spiel: "kebabStand", page: "doener", js: "doener.js",
    titel: "Döner", buehne: { id: "dnr-stage", klasse: "cm-stage dnr-stage" }, gross: "bilder/doener",
    text: "Döner: Fleisch vom Spiess, Brot vom Grill, Sauce nach Bon – du stehst allein im Imbiss, und draussen wird die Schlange länger. Schneide mit einem Strich dünne Streifen von der Rolle, rüste Salat, Tomaten, Zwiebeln und Mais auf dem Brett, röste die Brote, ohne dass eines verbrennt, und packe genau das ein, was auf dem Bon steht. Zuerst kommt einer allein, dann ein Reisecar, die Fans nach dem Match und in der Nacht eine Kuh. Wer zu lange wartet, geht – und dann fällt der Rollladen.",
    baut: "der Imbiss am Platz mit Drehspiess, Grill und Rüstbrett, die Gäste am Fenster und ihre Bons",
  },
  {
    seite: "goliath", spiel: "goliath", page: "goliath", js: "goliath.js",
    titel: "Goliath", buehne: { id: "gol-stage", klasse: "cm-stage gol-stage" }, gross: "bilder/goliath",
    text: "Goliath: Ein Koloss, höher als die Berge, und davor nur du mit einem Enterhaken – drück auf einen Griff, und das Seil zieht dich hin. Brocken fallen dir entgegen, er schiesst, er schlägt nach dir, und wenn er sich schüttelt, hältst du dich besser fest. Ein Schlag ins Auge, und er bricht zusammen. Schnell hinaufzuklettern gibt Punkte, unterwegs alles zu zerstören auch. Und hinter ihm steht schon der nächste auf.",
    baut: "die Kolosse und ihre Welten, ihre Hände, Brocken und Geschosse und den kleinen Kletterer mit Seil und Umhang",
  },
  {
    seite: "riss", spiel: "worldRift", page: "riss", js: "riss.js",
    titel: "Riss", buehne: { id: "ris-stage", klasse: "cm-stage ris-stage" }, gross: "bilder/riss",
    text: "Riss: Drück, und vor der Kurierin reisst die Welt auf – dahinter liegt eine andere, und dort steht nichts im Weg. Kurz gedrückt gibt es ein kleines Loch, gehalten ein grosses. Doch der nächste Riss geht erst auf, wenn der letzte zugewachsen ist: Stehen die Hindernisse dicht, darfst du nicht zu lange halten. Sechs gemalte Welten, immer schneller, und es zählt jeder Augenblick.",
    baut: "die Welt, den Riss mit der nächsten dahinter und die Kurierin auf ihrem Schwebebrett",
  },
  {
    seite: "schwarzes-loch", spiel: "blackHole", page: "schwarzes-loch", js: "schwarzes-loch.js",
    titel: "Schwarzes Loch", buehne: { id: "swl-stage", klasse: "cm-stage swl-stage" }, gross: "bilder/schwarzes-loch",
    text: "Schwarzes Loch: Dein Finger ist die Schwerkraft – wo du ihn hältst, entsteht ein schwarzes Loch, das ganze Bild biegt sich darum, und dein Schiff schwingt um den Rand. Loslassen schleudert es weiter, durch Trümmer, Sonnen und sterbende Sterne. Wer zu nah kommt, fällt hinein.",
    baut: "den Weltraum mit seinen Nebeln und Sonnen, das schwarze Loch, das alles verbiegt, und das Schiff",
  },
  {
    seite: "drehtuer", spiel: "revolvingDoor", page: "drehtuer", js: "drehtuer.js",
    titel: "Drehtür", buehne: { id: "dtr-stage", klasse: "cm-stage dtr-stage" }, gross: "bilder/drehtuer",
    text: "Drehtür: Du drehst die Tür des Palasthotels, und keiner der Gäste bleibt stehen – von der Strasse und aus der Halle kommen sie in stetem Schritt auf dich zu. Halte links oder rechts und dreh so, dass jeder eine Lücke trifft: der Page, der rennt, der dicke Herr im Pelz, der Kofferberg, die Dame mit dem Dackel an der langen Leine. Wer im falschen Augenblick kommt, läuft ins Glas.",
    baut: "das Hotel von oben, die Drehtür, das Licht, das durch sie auf den Schnee fällt, und die Gäste",
  },
  {
    seite: "schlafwandler", spiel: "sleepWalker", page: "schlafwandler", js: "schlafwandler.js",
    titel: "Schlafwandler", buehne: { id: "slw-stage", klasse: "cm-stage slw-stage" }, gross: "bilder/schlafwandler",
    text: "Schlafwandler: Grossvater geht mit geschlossenen Augen über die Dächer – und du räumst ihm den Weg. Tippe links, und Store, Brett oder Kranbalken klappt ihm unter die Füsse, tippe rechts, und Blumentopf, Kater oder Wetterhahn ist weg, aber nur für einen Augenblick. Er geht durch eine Abendgesellschaft, übers Nachttram und durchs Uhrwerk im Kirchturm, und wer ihn lange genug schlafen lässt, geht mit ihm durch seinen Traum.",
    baut: "die Dächer der Altstadt im Mondlicht, Grossvater im Nachthemd und alles, was ihm unter die Füsse klappt oder aus dem Weg geht",
  },
  {
    seite: "boxenstopp", spiel: "pitStop", page: "boxenstopp", js: "boxenstopp.js",
    titel: "Boxenstopp", buehne: { id: "bxs-stage", klasse: "cm-stage bxs-stage" }, gross: "bilder/boxenstopp",
    text: "Boxenstopp: Du bist die ganze Boxencrew – Räder wechseln, tanken, Scheibe putzen und raus damit. Vergisst du etwas, rollt das Rad davon oder der Wagen brennt, und das Rennen ist vorbei. Der Rennwagen kommt zuerst, dann das Taxi, die Seifenkiste und der Leichenwagen, und der Funk meldet Regen in zwanzig Sekunden. Auch wer zu lange wartet, steigt aus.",
    baut: "die Boxengasse mit ihren Wagen, die Reifen in den Heizdecken, Schrauber und Zapfsäule und das Wetter darüber",
  },
  {
    seite: "tunnelflug-2", spiel: "rocketFlight", page: "tunnelflug-2", js: "tunnelflug-2.js",
    titel: "Tunnelflug 2", buehne: { id: "tf2-stage", klasse: "cm-stage tf2-stage" }, gross: "bilder/tunnelflug-2",
    text: "Tunnelflug 2: Du fliegst hinter deiner Rakete her, mitten hinein – halten, und sie steigt, loslassen, und sie sinkt. Durch Tempeltore über einem Dschungelfluss, zwischen Kristallen, Eis und Neonlicht, über Lava und durch eine Werft im All. Balken liegen quer, Kolben schliessen sich, und am Ende jeder Welt wartet eine Röhre, die kaum breiter ist als du.",
    baut: "die sechs Welten, die Rakete mit ihrem Feuerstrahl und die Strecke dazwischen, alles räumlich",
  },
  {
    seite: "rueckstoss", spiel: "recoil", page: "rueckstoss", js: "rueckstoss.js",
    titel: "Rückstoss", buehne: { id: "rks-stage", klasse: "cm-stage rks-stage" }, gross: "bilder/rueckstoss",
    text: "Rückstoss: Jeder Schuss wirft dich in die Gegenrichtung – mehr Antrieb hast du nicht. Tipp auf die Ballone, sie laden dein Rohr nach, und mehrere auf einer Linie zählen viel mehr und schleudern dich hoch hinauf. Vom Dorffest am Abend geht es hinauf durch Wolken, Felsen und Gewitter bis unter das Polarlicht und zu den Sternen.",
    baut: "den gemalten Himmel vom Abend bis in die Nacht, die Ballone, die Raben und die Kanonierin mit ihrem Rohr",
  },
  {
    seite: "lavaflucht", spiel: "lavaEscape", page: "lavaflucht", js: "lavaflucht.js",
    titel: "Lavaflucht", buehne: { id: "lvf-stage", klasse: "cm-stage lvf-stage" }, gross: "bilder/lavaflucht",
    text: "Lavaflucht: Du bist ein Maulwurf, und über dir ist der Vulkan ausgebrochen – die Lava fliesst durch genau die Gänge, die du gräbst. Grab nach unten, bieg um die Ecken, stau sie in Becken, lösch sie mit Wasser, und lass dich vom Gold nicht zu weit verlocken.",
    baut: "das Erdreich mit seinen Schichten, den Maulwurf und die Lava, die durch seine Gänge fliesst",
  },
  {
    seite: "loch-in-der-wand", spiel: "wallPose", page: "loch-in-der-wand", js: "loch-in-der-wand.js",
    titel: "Loch in der Wand", buehne: { id: "liw-stage", klasse: "cm-stage liw-stage" },
    text: "Loch in der Wand: Eine Wand fliegt auf dich zu, und durch das Loch passt nur eine Haltung – stell Arme und Beine richtig, bevor sie da ist. Wer früh fertig ist, bekommt mehr Punkte. Wer nicht passt, landet im Wasser.",
    baut: "das Fernsehstudio, die Wände mit ihren Löchern und den Kandidaten vor dem Wasserbecken",
  },
  {
    seite: "nicht-blinzeln", spiel: "dontBlink", page: "nicht-blinzeln", js: "nicht-blinzeln.js",
    titel: "Nicht blinzeln", buehne: { id: "nbl-stage", klasse: "cm-stage nbl-stage" },
    text: "Nicht blinzeln: Nachts im Museum bewegen sich die Statuen – aber nur, wo du nicht hinschaust. Im Licht deiner Lampe erstarren sie und zerbröckeln, im Dunkeln kommen sie näher, und zwar von allen Seiten.",
    baut: "das nächtliche Museum, den Lichtkegel der Lampe und die Statuen, die sich im Dunkeln bewegen",
  },
  {
    seite: "ringkuh", spiel: "cowFight", page: "ringkuh", js: "ringkuh.js",
    titel: "Ringkuh", buehne: { id: "rku-stage", klasse: "cm-stage rku-stage" },
    text: "Ringkuh: Kuhkampf im Wallis, und du bist die Kuh – du läufst frei durch den Ring, zielst und rammst mit gesenkten Hörnern. Stoss die anderen hinaus, bevor sie dich hinausstossen. Wer scharrt, greift gleich an. Alle fünf Kämpfe kommt die Königin.",
    baut: "die Arena in den Walliser Alpen, die Eringerkühe mit ihren Glocken und das Publikum rundherum",
  },
  {
    seite: "kantoenligeist", spiel: "cantonClaim", page: "kantoenligeist", js: "kantoenligeist.js",
    titel: "Kantönligeist", buehne: { id: "kge-stage", klasse: "cm-stage kge-stage" },
    text: "Kantönligeist: Du startest im Kanton Bern und willst die ganze Schweiz – zieh eine Schlaufe hinaus und zurück, und alles darin gehört dir. Solange du draussen bist, bist du verletzlich: Wer deine Linie kreuzt, wirft dich aus dem Rennen. Umgekehrt gilt das auch.",
    baut: "die Karte der Schweiz mit ihren Kantonen, die Grenzen, die sich verschieben, und die anderen Kantone auf Raubzug",
  },
  {
    seite: "lasso", spiel: "lassoLoop", page: "lasso", js: "lasso.js",
    titel: "Lasso", buehne: { id: "las-stage", klasse: "cm-stage las-stage" }, gross: "bilder/lasso",
    text: "Lasso: Zieh mit dem Finger eine Schlinge um die Herde – je mehr Tiere auf einmal drin sind, desto mehr zählt jedes. Alle steigen in den Viehzug, und der muss voll sein, bevor er abfährt; was danach noch dazukommt, zählt doppelt. Aber nie um einen Stier: Ist auch nur einer mit drin, ist sofort Schluss.",
    baut: "die Prärie, den Viehzug, die Herde, die Stiere und den Cowboy mit seinem Seil",
  },
  {
    seite: "planetensuppe", spiel: "planetSoup", page: "planetensuppe", js: "planetensuppe.js",
    titel: "Planetensuppe", buehne: { id: "pls-stage", klasse: "cm-stage pls-stage" },
    text: "Planetensuppe: Alles fällt zur Sonne hin – wirf Monde und Planeten hinein, und zwei gleiche verschmelzen zum nächstgrösseren. Vom Asteroiden bis zum Jupiter, und ab und zu rührt ein grosser Löffel um. Treibt einer über den Rand davon, ist die Runde aus.",
    baut: "den Weltraum, den Teller mit der Sonne darin und die Planeten, die sich um sie drängen",
  },
  {
    seite: "loch", spiel: "sinkhole", page: "loch", js: "loch.js",
    titel: "Loch", buehne: { id: "loc-stage", klasse: "cm-stage loc-stage" }, gross: "loch",
    text: "Ein Loch im Boden, das alles verschluckt, was schmaler ist als es selbst – erst Milchkannen, Schafe und Autos, dann Ställe und Kirchen, zuletzt die Wolkenkratzer der Stadt. Zieh es unter alles, was hineinpasst: Mit jedem Bissen brechen die Ränder weiter ab, und je knapper etwas hineinpasst, desto mehr Punkte gibt es. Wer rasch wächst, für den zählt alles bis zu fünfmal. Das geht nur so lange, wie die Erde bebt. Jeder Bissen verlängert das Beben, anfangs reichlich, später immer weniger: Am Schluss hält nur durch, wer sehr schnell wächst.",
    baut: "die Wiesen, Dörfer und Städte aus Zahlen, den Boden, der Scholle für Scholle abbricht, und alles, was hineinfällt; Bilder, Modelle, Klänge und three.js liegen in loch/",
  },
  {
    seite: "rundlauf", spiel: "tableRun", page: "rundlauf", js: "rundlauf.js",
    titel: "Rundlauf", buehne: { id: "rdl-stage", klasse: "cm-stage rdl-stage" },
    text: "Rundlauf: Sechs rennen um den Pingpongtisch, jeder schlägt einmal – kurz getippt fliegt der Ball flach und schnell, länger gehalten hoch und langsam. Flach wirft die anderen hinaus, hoch lässt dir Zeit zum Rennen. Je weniger übrig bleiben, desto schneller bist du wieder dran.",
    baut: "den Pausenplatz, den Pingpongtisch und die Kinder, die darum herum rennen",
  },
  {
    seite: "laserpunkt", spiel: "laserCat", page: "laserpunkt", js: "laserpunkt.js",
    titel: "Laserpunkt", buehne: { id: "lsp-stage", klasse: "cm-stage lsp-stage" },
    text: "Laserpunkt: Dein Finger ist der rote Punkt, und die Katze jagt ihn – lass los, und sie springt genau dorthin und fegt alles weg. Jeder Sprung kostet einen Laserpunkt. Hohe Schränke kippen, was fällt, reisst mit, und wer den besten Weg sieht, räumt ein ganzes Zimmer mit zwei oder drei Punkten leer.",
    baut: "die Wohnung bei Nacht, die Regale voller Vasen und die Katze, die dem Punkt nachjagt",
  },
  {
    seite: "kreisel", spiel: "roundabout", page: "kreisel", js: "kreisel.js",
    titel: "Kreisel", buehne: { id: "ksl-stage", klasse: "cm-stage ksl-stage" }, gross: "bilder/kreisel",
    text: "Kreisel: Ein Tipp, und das nächste Auto fährt in den Kreisel – je mehr gleichzeitig darin kreisen, desto mehr zählt jedes. Erst eine Einfahrt, dann vier, dazu Traktor, Lastwagen und Töffli, jedes mit seinem eigenen Tempo. Nach dem ersten Blechschaden ist Schluss.",
    baut: "den Kreisel mit seinen Einfahrten, das Dorf rundherum und alles, was hineinfahren will",
  },
  {
    seite: "schneeballschlacht", spiel: "snowFight", page: "schneeballschlacht", js: "schneeballschlacht.js",
    titel: "Schneeballschlacht", buehne: { id: "sbs-stage", klasse: "cm-stage sbs-stage" },
    text: "Schneeballschlacht: Finger drauf, und du duckst dich hinter die Mauer und formst Schneebälle – Finger weg, und du stehst auf und wirfst, wohin du tippst. Solange du stehst, zählt jeder Treffer mehr als der vorige. Der erste Treffer kostet dich die Mütze, der zweite die Schlacht.",
    baut: "die Schneemauer, fünf verschneite Plätze und alle, die dort hinter etwas hervorschauen",
  },
  {
    seite: "gruppenfoto", spiel: "groupPhoto", page: "gruppenfoto", js: "gruppenfoto.js",
    titel: "Gruppenfoto", buehne: { id: "gfo-stage", klasse: "cm-stage gfo-stage" }, gross: "bilder/gruppenfoto",
    text: "Gruppenfoto: Du fotografierst eine Hochzeit, und immer schaut einer weg – tipp ihn an und drück ab, solange alle in die Kamera sehen. Zuerst ist es nur das Brautpaar, bald die ganze Verwandtschaft samt Baby und Hund, und lachen alle, zählt das Foto dreifach. Hat einer die Augen zu, ist die Hochzeit gelaufen, und das Foto zeigt, wer es war.",
    baut: "die Kamera, das Brautpaar und die ganze Hochzeitsgesellschaft mit ihren Gesichtern",
  },
  {
    seite: "hochwasser", spiel: "floodDam", page: "hochwasser", js: "hochwasser.js",
    titel: "Hochwasser", buehne: { id: "hws-stage", klasse: "cm-stage hws-stage" },
    text: "Hochwasser: Erst Dämme bauen, dann kommt die Flut, und du schaust zu, ob sie halten – leite das Wasser an den Häusern vorbei und auf die Mühlräder, denn je schneller sie drehen, desto mehr Punkte gibt es. Zeit und Erde sind knapp, und jedes Tal ist anders. Steht das erste Haus unter Wasser, ist die Runde aus.",
    baut: "das Bergtal, das Dorf mit seinen Mühlen und das Wasser, das sich überall seinen Weg sucht",
  },
  {
    seite: "kofferraum", spiel: "carTrunk", page: "kofferraum", js: "kofferraum.js",
    titel: "Kofferraum", buehne: { id: "kfr-stage", klasse: "cm-stage kfr-stage" },
    text: "Kofferraum: Ferienbeginn, und alles muss ins Auto – zieh das Gepäck hinein, dreh es, bis es passt, und Deckel zu. Halb voll geht es schnell, randvoll gibt es viel mehr Punkte. Aber hinten stellen sich immer mehr Autos an, und die Schlange darf nicht bis aufs Gleis reichen.",
    baut: "den Parkplatz vor dem Bahnübergang, die Autos mit offenem Kofferraum und das ganze Gepäck",
  },
  {
    seite: "stosszeit", spiel: "liftRush", page: "stosszeit", js: "stosszeit.js",
    titel: "Stosszeit", buehne: { id: "stz-stage", klasse: "cm-stage stz-stage" }, gross: "bilder/stosszeit",
    text: "Stosszeit: Zieh den Lift durchs Hochhaus und bring alle dorthin, wo sie hinwollen – ihre Farbe ist die Farbe ihres Stockwerks. Steigen mehrere am selben Ort aus, zählt jeder mehr. Das Haus wächst, der Lift nicht, und ewig wartet niemand.",
    baut: "das gezeichnete Hochhaus mit seinen farbigen Stockwerken, den Lift und alle, die davor warten",
  },
];

// Das Firebase-SDK. Kein firebase-auth auf den Spielseiten: Dort meldet sich
// niemand an, und ein SDK, das niemand braucht, lädt trotzdem jeder.
const SDK = [
  "https://www.gstatic.com/firebasejs/12.7.0/firebase-app-compat.js",
  "https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore-compat.js",
];
// Nur der Adminbereich meldet jemanden an – und die Live-Seite fragt nach,
// ob dort der Admin sitzt, der leiten darf.
const SDK_AUTH = "https://www.gstatic.com/firebasejs/12.7.0/firebase-auth-compat.js";
// Die Realtime Database brauchen nur die Live-Seite (live.js) und
// Viererreihe (das Duell zu zweit). Die Spiele einer Live-Runde reden mit ihr
// über den Rahmen, nicht selbst.
const SDK_DATABASE = "https://www.gstatic.com/firebasejs/12.7.0/firebase-database-compat.js";

// Was jede Seite lädt, in dieser Reihenfolge. train-art holt sich seine
// Werkzeuge beim Laden, nicht beim Aufruf – es muss vor dem stehen, was es
// benutzt.
//
// vollbild.js steht vorn: Die Knöpfe fürs Vollbild bauen alle anderen damit,
// und auf der äussersten Seite hält es das Vollbild über die Seitenwechsel.
//
// turnier.js steht bei allen: Die Startseite zeigt laufende Turniere, eine
// Spielseite kann in einem gespielt werden, die Turnierseite ist eines, und
// der Adminbereich rechnet mit denselben Wertungen. Es steht vor der Bühne
// (game-shell.js) und vor dem Spiel, denn beide fragen schon beim Aufbauen
// danach.
const GEMEINSAM = ["vollbild.js", "highscore.js", "cloud.js", "klang.js", "mini-games.js", "turnier.js"];
const SPIELSEITE = ["zufall.js", "kids.js", "train-art.js", "train-scenes.js"];
// geist.js steht hinter der Bühne und vor dem Spiel: Es hängt seine Schalter
// in die Bühne, und das Spiel meldet sich beim Aufbauen dort an.
// live-spiel.js steht vor der Bühne: Sie fragt beim Aufbauen, ob diese Seite
// eine Runde eines Multiplayers ist.
const NACH_DER_KUNST = ["game-cloud.js", "live-spiel.js", "game-shell.js", "geist.js"];

const v = (datei) => `${datei}?v=${FASSUNG}`;

function skripte(liste) {
  return liste.map((s) => (s.startsWith("http")
    ? `    <script defer src="${s}"></script>`
    : `    <script defer src="${v(s)}"></script>`)).join("\n");
}

export function seitenSkripte(spiel) {
  return [...SDK, ...GEMEINSAM, ...SPIELSEITE, ...(spiel.kunst || []),
    ...NACH_DER_KUNST, spiel.js, "pwa.js"];
}

// Die Startseite (die arcade) zeigt aufgenommene Filme (filme/) und braucht
// dafür kein eigenes Skript.
export const hubSkripte = () => [...SDK, ...GEMEINSAM, "pwa.js"];
// Die Turnierseite: dasselbe wie die Startseite. Was sie zeigt, baut
// turnier.js aus der Adresse (?t=).
export const turnierSkripte = () => [...SDK, ...GEMEINSAM, "pwa.js"];
// Der Adminbereich: dasselbe Fundament, dazu die Anmeldung. Kein pwa.js – er
// gehört nicht in die installierte App, und ein Service Worker, der ihn
// zwischenspeichert, zeigte beim nächsten Mal alte Zahlen.
export const adminSkripte = () => [...SDK, SDK_AUTH, ...GEMEINSAM, "admin-spielrunde.js", "admin.js"];
// Die Live-Seite: das Fundament, die Anmeldung (wer leitet) und die Realtime
// Database. pwa.js gehört dazu – ein Multiplayer lässt sich auch aus der
// installierten App heraus spielen.
export const liveSkripte = () => [...SDK, SDK_AUTH, SDK_DATABASE, ...GEMEINSAM, "live.js", "pwa.js"];
// Die Spielrunde: der geschlossene Bereich einer Gruppe mit zwei eigenen
// Kartenspielen (spielrunde.js). Keine Anmeldung – wer leitet, weist sich mit
// seinem Link aus. Sie steht nicht im Zwischenspeicher des Service Workers:
// Hierher kommt nur, wer eingeladen ist, und ohne Netz gibt es sie nicht.
export const spielrundeSkripte = () => [...SDK, SDK_DATABASE, ...GEMEINSAM, "kids.js", "tiefstapler-logik.js", "zwoelferturm-logik.js",
  "spielrunde-werk.js", "spielrunde-tiefstapler.js", "spielrunde-zwoelferturm.js", "spielrunde-tisch.js", "spielrunde.js", "pwa.js"];
// Ein Spiel zu zweit: das Fundament, die Realtime Database (für das Duell),
// kids.js (Ton-Knopf, Konfetti, kein Zoom), das Vorlesen (vorlesen.js: ein
// Lautsprecher neben den Texten), der gemeinsame Rahmen (zwei.js) und das
// Spiel selbst. Keine Anmeldung: Wer spielt, sagt nur seinen Namen.
// Ein Spiel zu viert (vier: true) bekommt dazu den Rahmen für vier Kinder an
// zwei Tablets (vier-kern.js, vier-werk.js, vier.js).
export const VIER = ["vier-kern.js", "vier-werk.js", "vier.js"];
export const zweiSkripte = (spiel) => [...SDK, SDK_DATABASE, ...GEMEINSAM, "kids.js", "vorlesen.js", "zwei.js", ...(spiel.vier ? VIER : []), ...spiel.js, "pwa.js"];
// Die eigenen Stylesheets eines Spiels, nach styles.css.
export const zweiStile = (spiel) => (spiel.vier ? ["vier.css", `${spiel.seite}.css`] : []);
// Ein eigenes Spiel (EIGENE): ohne Bestenliste und ohne Netz – nur der
// Vollbild-Knopf, kids.js (Ton, Konfetti, kein Zoom) und das Spiel selbst.
export const eigeneSkripte = (spiel) => ["vollbild.js", "kids.js", ...spiel.js, "pwa.js"];

/*
 * Der Kopf jeder Seite. Dazu die Vorschau, wenn jemand den Link teilt: Titel,
 * ein kurzer Satz (kurz – so wenig Text wie möglich) und das Logo als Bild
 * (icons/vorschau.jpg, 1200 × 630, entsteht mit npm run icons). Die Spielrunde
 * hat ein eigenes Bild (vorschau, gleich gross).
 */
const kopf = ({ titel, text, kurz = text, viewport, manifest = true, farbe = DUNKEL, vorschau = "icons/vorschau.jpg" }) => `    <meta charset="UTF-8" />
    <meta name="viewport" content="${viewport}" />
    <meta name="application-name" content="arcade" />
    <meta name="description" content="${text}" />
    <meta name="mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="arcade" />
    <meta name="theme-color" content="${farbe}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="arcade" />
    <meta property="og:title" content="${titel}" />
    <meta property="og:description" content="${kurz}" />
    <meta property="og:image" content="${ADRESSE}/${vorschau}" />
    <meta property="og:image:type" content="image/jpeg" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="arcade" />
    <meta name="twitter:card" content="summary_large_image" />
    <title>${titel}</title>
    <link rel="stylesheet" href="${v("styles.css")}" />
${manifest ? `    <link rel="manifest" href="${v("app.webmanifest")}" />\n` : ""}    <link rel="icon" type="image/png" sizes="32x32" href="icons/icon-32.png" />
    <link rel="apple-touch-icon" sizes="180x180" href="icons/icon-180.png" />`;

const SPIELVIEWPORT = "width=device-width, initial-scale=1.0, maximum-scale=1.0, minimum-scale=1.0, user-scalable=no, viewport-fit=cover";

// Für die Vorschau eines geteilten Spiels: der Text ohne den Namen davor (der
// steht schon im Titel) und nur bis zum ersten Gedankenstrich.
export function kurzText(spiel) {
  const ohneName = spiel.text.startsWith(spiel.titel)
    ? spiel.text.slice(spiel.titel.length).replace(/^[:?]?\s*/, "")
    : spiel.text;
  const satz = ohneName.split(" – ")[0].trim().replace(/[.,;:]$/, "");
  const gross = satz.charAt(0).toLocaleUpperCase("de") + satz.slice(1);
  return /[.!?]$/.test(gross) ? gross : `${gross}.`;
}

export function spielSeite(spiel) {
  return `<!doctype html>
<!--
  Erzeugt von scripts/seiten-bauen.mjs – nicht von Hand ändern.
  Geändert wird die Tabelle dort, dann "npm run bauen".
-->
<html lang="de">
  <head>
${kopf({ titel: `${spiel.titel} · arcade`, text: spiel.text, kurz: kurzText(spiel), viewport: SPIELVIEWPORT })}
  </head>
  <body data-page="${spiel.page}" data-spiel="${spiel.spiel}">
    <!-- Die Bühne baut ${spiel.js}: die Landschaft, darauf ${spiel.baut}.
         Bewusst leer im HTML – hier steht kein Wort ausser dem Namen des
         Spiels, und den setzt die Bühne. -->
    <div id="${spiel.buehne.id}" class="${spiel.buehne.klasse}" aria-label="${spiel.titel}"></div>

${skripte(seitenSkripte(spiel))}
  </body>
</html>
`;
}

export function hubSeite() {
  return `<!doctype html>
<!--
  Erzeugt von scripts/seiten-bauen.mjs – nicht von Hand ändern.

  Die Startseite und zugleich der Startpunkt der installierten App: Wer die
  Spiele auf den Startbildschirm legt, landet hier. Was darauf steht, baut
  mini-games.js – die arcade: oben ein Spiel als Film mit seiner
  Bestenliste, darunter alle Spiele in Reihen. Dunkel schon hier, damit beim
  Laden nichts hell aufblitzt.
-->
<html lang="de">
  <head>
${kopf({
    titel: "arcade",
    text: "arcade: eine Runde spielen, Namen eintragen, oben stehen. Ohne Konto, ohne Anmeldung – die Bestenliste sehen alle.",
    kurz: "Eine Runde spielen, Namen eintragen, oben stehen.",
    viewport: "width=device-width, initial-scale=1.0, viewport-fit=cover",
    farbe: DUNKEL,
  })}
  </head>
  <body data-page="hub" class="ar">
    <main class="mini-seite ar-seite" data-uebersicht>
      <p class="mini-hinweis ar-leer">arcade wird geladen...</p>
    </main>

${skripte(hubSkripte())}
  </body>
</html>
`;
}

export function turnierSeite() {
  return `<!doctype html>
<!--
  Erzeugt von scripts/seiten-bauen.mjs – nicht von Hand ändern.

  Die Turnierseite: /turnier?t=<id>. Welches Turnier gemeint ist, steht in der
  Adresse; was darauf steht, baut turnier.js – wie die Startseite (die
  arcade), oben aber Name und Stand des Turniers und die Gesamtwertung, unten
  nur seine Spiele. Dunkel schon hier, damit beim Laden nichts hell
  aufblitzt. Kein Weg hinaus zu den anderen Spielen: Ein Turnier ist ein Raum
  für sich. Sie gehört zur
  installierten App: Wer im Turnier spielt, kommt von jedem Spiel hierher
  zurück, auch ohne Netz – und wer sie auf den Startbildschirm legt, legt das
  Turnier dorthin, mit seinem Namen (turnier.js, alsApp).

  Nicht für Suchmaschinen: Ein Turnier "nur mit Link" soll auch dort nicht
  auftauchen.

  Die Vorschau eines geteilten Links (Titel, Satz) gilt hier für jedes
  Turnier. Den Namen des einen setzt beim Ausliefern
  netlify/edge-functions/turnier-vorschau.js ein; was hier steht, sieht nur,
  wer ein Turnier teilt, das es nicht (mehr) gibt.
-->
<html lang="de">
  <head>
${kopf({
    titel: "Turnier · arcade",
    text: "Ein Turnier in der arcade: mitspielen mit einem Tipp auf den Link – ohne Konto, ohne Anmeldung.",
    kurz: "Mitspielen mit einem Tipp – ohne Anmeldung.",
    viewport: "width=device-width, initial-scale=1.0, viewport-fit=cover",
    farbe: DUNKEL,
  })}
    <meta name="robots" content="noindex, nofollow" />
  </head>
  <body data-page="turnier" class="ar">
    <main class="mini-seite ar-seite ist-turnier" data-turnier>
      <p class="mini-hinweis ar-leer">Das Turnier wird geladen...</p>
    </main>

${skripte(turnierSkripte())}
  </body>
</html>
`;
}

export function liveSeite() {
  return `<!doctype html>
<!--
  Erzeugt von scripts/seiten-bauen.mjs – nicht von Hand ändern.

  Der Multiplayer: /live (die, die gerade für alle offen sind; als Admin
  /live?neu, um einen anzulegen), /live?code=K7QMX2PA9Z (Lobby, Runden,
  Podest). Was darauf steht, baut live.js; die Spiele laufen in einem Rahmen
  darüber (live-spiel.js).

  Nicht für Suchmaschinen: Ein Multiplayer ist eine Verabredung, kein Ort.
-->
<html lang="de">
  <head>
${kopf({
    titel: "Multiplayer · arcade",
    text: "Multiplayer in der arcade: alle spielen zur selben Zeit dasselbe Level. Ohne Konto, mit einem Link.",
    kurz: "Alle spielen gleichzeitig dasselbe Level.",
    viewport: "width=device-width, initial-scale=1.0, viewport-fit=cover",
  })}
    <meta name="robots" content="noindex, nofollow" />
  </head>
  <body data-page="live">
    <main class="mini-seite lv-seite" data-live>
      <p class="mini-hinweis">Der Multiplayer wird geladen...</p>
    </main>

${skripte(liveSkripte())}
  </body>
</html>
`;
}

export function spielrundeSeite() {
  return `<!doctype html>
<!--
  Erzeugt von scripts/seiten-bauen.mjs – nicht von Hand ändern.

  Die Spielrunde: /spielrunde?b=K7QMX2PA9Z, der geschlossene Bereich einer
  Gruppe. Was darauf steht, baut spielrunde.js; die Tische spielrunde-tisch.js.

  Nicht für Suchmaschinen und nirgends verlinkt: Hierher führt nur der Link.
-->
<html lang="de">
  <head>
${kopf({
    titel: "Spielrunde",
    text: "Kartenspiele online, nur mit Einladungslink. Ohne Konto.",
    kurz: "Kartenspiele online, nur mit Einladungslink.",
    viewport: SPIELVIEWPORT,
    farbe: "#17100c",
    vorschau: "bilder/spielrunde/vorschau.jpg",
  })}
    <link rel="stylesheet" href="${v("spielrunde.css")}" />
    <meta name="robots" content="noindex, nofollow" />
  </head>
  <body data-page="spielrunde">
    <main class="sr" data-spielrunde></main>

${skripte(spielrundeSkripte())}
  </body>
</html>
`;
}

/*
 * Die Spiele zu zweit (mini-games.js, ZWEI_SPIELER): gegen den Computer oder
 * live auf zwei Geräten. Keine Spiele der Tabelle SPIELE – sie haben keine
 * Bestenliste, sondern eine kleine Bilanz, und sie laufen nicht auf der
 * gemeinsamen Bühne, sondern im Rahmen zwei.js. Die Adresse sagt, wo man ist
 * (?gegen=mittel, ?raum=K7QMX2PA9Z).
 *
 *   seite   Datei und Adresse, zugleich das, was am body steht
 *   js      die Skripte des Spiels, nach zwei.js
 *   gross   der Ordner mit grossen Bildern und Klängen (grosseDateien)
 *   vier    true: ein Spiel zu viert, zwei Kinder an jedem Tablet (vier.js)
 */
export const ZWEI = [
  {
    seite: "viererreihe", titel: "Viererreihe", js: ["viererreihe-ki.js", "viererreihe.js"],
    text: "Viererreihe: Lass die Steine fallen – wer zuerst vier in einer Reihe hat, gewinnt. Gegen den Computer oder live zu zweit.",
    kurz: "Vier in einer Reihe – gegen den Computer oder live zu zweit.",
  },
  {
    seite: "tictactoe", titel: "Tic Tac Toe", js: ["tictactoe.js"],
    text: "Tic Tac Toe: Kreuz oder Kreis, abwechselnd ein Feld – wer zuerst drei in einer Reihe hat, gewinnt. Gegen den Computer oder live zu zweit.",
    kurz: "Drei in einer Reihe – gegen den Computer oder live zu zweit.",
  },
  {
    seite: "schiffe", titel: "Schiffe versenken", js: ["schiffe.js"],
    text: "Schiffe versenken: Versteck deine Flotte und such die des anderen – Treffer heisst nochmal. Gegen den Computer oder live zu zweit, jede auf ihrem Gerät.",
    kurz: "Flotte verstecken, Meer absuchen – gegen den Computer oder live zu zweit.",
  },
  {
    seite: "kaesekaestchen", titel: "Käsekästchen", js: ["kaesekaestchen.js"],
    text: "Käsekästchen: Striche zwischen den Punkten ziehen – wer ein Kästchen schliesst, bekommt es und zieht nochmal. Gegen den Computer oder live zu zweit.",
    kurz: "Striche ziehen, Kästchen schliessen – gegen den Computer oder live zu zweit.",
  },
  {
    seite: "muehle", titel: "Mühle", js: ["muehle.js"],
    text: "Mühle: Steine setzen, ziehen, springen – drei in einer Reihe sind eine Mühle und kosten den anderen einen Stein. Gegen den Computer oder live zu zweit.",
    kurz: "Steine setzen, Mühlen bauen – gegen den Computer oder live zu zweit.",
  },
  {
    seite: "schach", titel: "Schach", js: ["schach.js"],
    text: "Schach mit allen Regeln: Rochade, en passant, Umwandlung, Matt und Patt. Tippe eine Figur an – Punkte zeigen, wohin sie darf. Gegen den Computer oder live zu zweit.",
    kurz: "Schach mit allen Regeln – gegen den Computer oder live zu zweit.",
  },
  {
    seite: "paare", titel: "Paare finden", js: ["paare.js"],
    text: "Paare finden: Karten aufdecken, gleiche Tiere behalten – wer mehr Paare findet, gewinnt. Gegen den Computer oder live zu zweit.",
    kurz: "Karten aufdecken, Paare finden – gegen den Computer oder live zu zweit.",
  },
  {
    seite: "farbcode", titel: "Farbcode knacken", js: ["farbcode.js"],
    text: "Farbcode knacken: Versteck einen Code aus vier Farben und knack den des anderen – grün heisst richtiger Platz, gelb richtige Farbe. Gegen den Computer oder live zu zweit.",
    kurz: "Codes verstecken und knacken – gegen den Computer oder live zu zweit.",
  },
  {
    seite: "blitzpaar", titel: "Blitzpaar", js: ["blitzpaar.js"],
    text: "Blitzpaar: Zwölf Bilder, eines doppelt – wer es zuerst antippt, holt den Punkt. Beide spielen gleichzeitig, gegen den Computer oder live zu zweit.",
    kurz: "Das doppelte Bild finden, schneller als der andere.",
  },
  {
    seite: "schatzkarte", titel: "Schatzkarte & Kompass", js: ["schatzkarte.js"],
    text: "Schatzkarte & Kompass: Zusammen den Schatz finden – eine hat die Karte und zeigt den Weg, die andere sucht. Mit dem Computer als Partner oder live zu zweit.",
    kurz: "Zusammen den Schatz finden – eine hat die Karte, die andere sucht.",
  },
  {
    seite: "malen", titel: "Malen und Raten", js: ["malen.js"],
    text: "Malen und Raten: Eine malt mit dem Finger, die andere rät – zusammen sechs Runden. Mit dem Computer als Maler oder live zu zweit.",
    kurz: "Eine malt, die andere rät – zusammen.",
  },
  {
    seite: "wackelturm", titel: "Wackelturm zu zweit", js: ["wackelturm.js"],
    text: "Wackelturm zu zweit: Abwechselnd einen Klotz fallen lassen – zusammen so hoch, bis die Wolke erreicht ist, ohne dass der Turm kippt. Mit dem Computer als Partner oder live zu zweit.",
    kurz: "Zusammen einen Turm bauen, der nicht kippt.",
  },
  {
    seite: "zwillinge", titel: "Zwillings-Labyrinth", js: ["zwillinge.js"],
    text: "Zwillings-Labyrinth: Zwei Figuren, ein Labyrinth – Türen gehen nur auf, wenn die andere auf der Platte steht. Zusammen zum Ziel, mit dem Computer als Zwilling oder live zu zweit.",
    kurz: "Zusammen durchs Labyrinth – haltet euch die Türen auf.",
  },
  {
    seite: "bohnen", titel: "Bohnen säen", js: ["bohnen.js"],
    text: "Bohnen säen: Alle Bohnen aus einer Mulde nehmen und einzeln weiterlegen – landet die letzte im eigenen Topf, darfst du nochmal. Gegen den Computer oder live zu zweit.",
    kurz: "Bohnen verteilen, nochmal ziehen, mehr im Topf haben.",
  },
  {
    seite: "wolf", titel: "Wolf und Schafe", js: ["wolf.js"],
    text: "Wolf und Schafe: Vier Schafe wollen den Wolf einsperren, der Wolf will an ihnen vorbei – jede Partie wechseln die Rollen. Gegen den Computer oder live zu zweit.",
    kurz: "Vier Schafe gegen einen Wolf – sperr ihn ein oder brich durch.",
  },
  {
    seite: "ratetier", titel: "Rate-Tier", js: ["ratetier.js"],
    text: "Rate-Tier: Jede hat ein geheimes Tier – fragt abwechselnd «Kann es fliegen?» oder «Hat es Fell?» und ratet. Wer zuerst das Tier der anderen errät, gewinnt. Gegen den Computer oder live zu zweit.",
    kurz: "Fragen, ausschliessen, raten – welches Tier ist es?",
  },
  {
    seite: "brueckenschlag", titel: "Brückenschlag", js: ["brueckenschlag.js"],
    text: "Brückenschlag: Abwechselnd Steine auf ein Feld aus Sechsecken setzen – wer zuerst seine zwei Ränder verbindet, gewinnt. Unentschieden gibt es nie. Gegen den Computer oder live zu zweit.",
    kurz: "Verbinde deine zwei Ränder – quer übers Sechseck-Feld.",
  },
  {
    seite: "kippen", titel: "Steine kippen", js: ["kippen.js"],
    text: "Steine kippen: Steine der anderen zwischen zwei eigenen einklemmen – dann kippen sie in deine Farbe. Wer am Ende mehr Steine hat, gewinnt. Gegen den Computer oder live zu zweit.",
    kurz: "Einklemmen und umdrehen – wer hat am Ende mehr?",
  },
  {
    seite: "rechnen", titel: "Rechenduell", js: ["rechnen.js"],
    text: "Rechenduell: Beide rechnen gleichzeitig, jede auf ihrer Stufe – von «bis 10» bis zum Einmaleins. Jede richtige Antwort zieht das Seil zu dir. Gegen den Computer oder live zu zweit.",
    kurz: "Schneller rechnen, Seil ziehen – jede auf ihrer Stufe.",
  },
  {
    seite: "leiter", titel: "Leiterspiel", js: ["leiter.js"],
    text: "Leiterspiel: Mit zwei Würfeln würfeln und einen nehmen – Leitern führen hinauf, Rutschen hinunter. Wer zuerst auf Feld 50 ist, gewinnt. Gegen den Computer oder live zu zweit.",
    kurz: "Würfeln, wählen, klettern – und hoffentlich nicht rutschen.",
  },
  {
    seite: "baumeister", titel: "Baumeister", js: ["baumeister.js"],
    text: "Baumeister: Zusammen! Eine merkt sich den Bauplan, die andere fragt Feld für Feld und baut nach. Jede Runde wird getauscht. Mit dem Computer als Partner oder live zu zweit.",
    kurz: "Merken, fragen, bauen – zusammen.",
  },
  {
    seite: "echo", titel: "Echo-Duett", js: ["echo.js"],
    text: "Echo-Duett: Zusammen! Spielt abwechselnd die Melodie nach und hängt einen neuen Ton an – wie lang wird sie? Mit dem Computer als Partner oder live zu zweit.",
    kurz: "Melodie nachspielen, Ton anhängen – zusammen.",
  },
  {
    seite: "kanu", titel: "Kanu zu zweit", js: ["echtzeit.js", "kanu.js"],
    text: "Kanu zu zweit: Zusammen! Jede hat ein Paddel – paddelt im Takt um die Felsen und durch die Tore bis ins Ziel. Mit dem Computer als Partner oder live zu zweit.",
    kurz: "Zusammen paddeln, um die Felsen, ins Ziel.",
  },
  {
    seite: "weichensteller", titel: "Weichensteller", js: ["echtzeit.js", "weichensteller.js"],
    text: "Weichensteller: Zusammen! Die Loks kommen aus dem Tunnel – stellt die Weichen, damit jede in den Bahnhof ihrer Farbe fährt. Mit dem Computer als Partner oder live zu zweit.",
    kurz: "Weichen stellen, jede Lok in ihren Bahnhof – zusammen.",
  },
  {
    seite: "raumschiff", titel: "Raumschiff-Crew", js: ["echtzeit.js", "raumschiff.js"],
    text: "Raumschiff-Crew: Zusammen! Eine steuert das Raumschiff an den Asteroiden vorbei, die andere schaltet den Schild ein, wenn Meteore kommen – bis zum Planeten. Mit dem Computer als Partner oder live zu zweit.",
    kurz: "Steuern und Schild – zusammen zum Planeten.",
  },
  {
    seite: "garten", titel: "Gemüsegarten", js: ["garten.js"],
    text: "Gemüsegarten: Zusammen! Abwechselnd säen, giessen, ernten und Schnecken wegtragen – in der Nacht wächst, was Wasser hat. Füllt den Korb, bevor die Tage um sind. Mit dem Computer als Partner oder live zu zweit.",
    kurz: "Säen, giessen, ernten – zusammen.",
  },
  {
    seite: "einhorninsel", titel: "Einhorninsel", gross: "bilder/einhorninsel",
    js: ["echtzeit.js", "einhorninsel-texte.js", "einhorninsel-geheim.js", "einhorninsel-logik.js", "einhorninsel-bild.js", "einhorninsel-karten.js", "einhorninsel-karten2.js", "einhorninsel-welt.js", "einhorninsel-buehne.js", "einhorninsel-szenen.js", "einhorninsel-szenen2.js", "einhorninsel-ritt.js", "einhorninsel-fahrt.js", "einhorninsel-stall.js", "einhorninsel.js"],
    text: "Einhorninsel: Ein grosses Abenteuer zu zweit. Lauft frei über die Insel, zähmt freche Murrlinge und holt die sechs Magiesteine zurück – jedes Einhorn kann drei Magien, nur zusammen schafft ihr es. Und wer in jedem Spiel zwei von drei Sternen holt, reitet über den Regenbogen auf die Geheime Insel. Mit Stall, Sattlerei und Reitplatz. Alles wird vorgelesen. Live auf zwei Geräten oder zusammen auf einem.",
    kurz: "Offene Insel, sechs Magien, ein eigener Stall – zu zweit.",
  },
  {
    seite: "vierhufe", titel: "Vier Hufe", vier: true, gross: "bilder/vierhufe", js: ["vierhufe-logik.js", "vierhufe.js"],
    text: "Vier Hufe: Ein Pferd, vier Beine, vier Kinder: Jede steuert einen Huf. Zusammen geht es durch Pfützen, über Stangen und die Treppe hinauf. Zu viert an zwei Tablets.",
    kurz: "Ein Pferd, vier Beine, vier Kinder.",
  },
  {
    seite: "zauberkueche", titel: "Zauberküche", vier: true, gross: "bilder/zauberkueche", js: ["zauberkueche-logik.js", "zauberkueche.js"],
    text: "Zauberküche: Vier Aufträge, vier Tische: Was auf deinem Zettel steht, kann nur eine andere tun. Ruft einander zu, bis der Trank fertig ist. Zu viert an zwei Tablets.",
    kurz: "Ruft einander zu, bis der Trank fertig ist.",
  },
  {
    seite: "einhornsalon", titel: "Einhornsalon", vier: true, gross: "bilder/einhornsalon", js: ["einhornsalon-logik.js", "einhornsalon.js"],
    text: "Einhornsalon: Vier schmutzige Einhörner, vier Stationen: waschen, flechten, beschlagen, schmücken. Den Wunsch des Einhorns sieht nur das andere Tablet. Zu viert an zwei Tablets.",
    kurz: "Vier Einhörner, vier Stationen, eine Parade.",
  },
  {
    seite: "schwungtuch", titel: "Schwungtuch", vier: true, gross: "bilder/schwungtuch", js: ["schwungtuch-logik.js", "schwungtuch.js"],
    text: "Schwungtuch: Jede hält eine Ecke des grossen Tuchs. Lasst die Küken in ihre Nester rollen und werft sie zusammen zu den Sternen. Zu viert an zwei Tablets.",
    kurz: "Vier Ecken, ein Tuch, viele Küken.",
  },
  {
    seite: "doppelschloss", titel: "Schloss mit zwei Stockwerken", vier: true, gross: "bilder/doppelschloss", js: ["doppelschloss-logik.js", "doppelschloss.js"],
    text: "Schloss mit zwei Stockwerken: Zwei sind oben, zwei sind unten: Eure Platten öffnen die Türen der anderen. Das Tor geht erst auf, wenn alle vier dort sind. Zu viert an zwei Tablets.",
    kurz: "Zwei oben, zwei unten, ein Tor für alle vier.",
  },
];

export function zweiSeite(spiel) {
  return `<!doctype html>
<!--
  Erzeugt von scripts/seiten-bauen.mjs – nicht von Hand ändern.

  ${spiel.titel}: /${spiel.seite} (das Menü), ${spiel.eigen ? "" : `/${spiel.seite}?gegen=mittel (gegen den
  Computer), `}/${spiel.seite}?raum=K7QMX2PA9Z (${spiel.eigen ? "zu zweit,\n  an zwei Tablets" : "ein Duell zu zweit"}). Den Rahmen baut
  zwei.js, das Spiel ${spiel.js.join(", ")}.
-->
<html lang="de">
  <head>
${kopf({ titel: `${spiel.titel} · arcade`, text: spiel.text, kurz: spiel.kurz, viewport: SPIELVIEWPORT })}${spiel.eigen ? '\n    <meta name="robots" content="noindex, nofollow" />' : ""}${zweiStile(spiel).map((d) => `\n    <link rel="stylesheet" href="${v(d)}" />`).join("")}
  </head>
  <body data-page="${spiel.seite}">
    <main class="vr-seite" data-zwei${spiel.eigen ? ` data-titel="${spiel.titel}"` : ""}>
      <p class="mini-hinweis">${spiel.titel} wird geladen...</p>
    </main>

${skripte(zweiSkripte(spiel))}
  </body>
</html>
`;
}

/*
 * Die eigenen Spiele: Sie stehen für sich, ohne Bestenliste und ohne Netz.
 * Zu sehen sind sie nur, wo der Admin sie anhakt (admin.js, «Eigene Spiele»;
 * mini-games.js, EIGENE_SPIELE) – in einem Turnier oder auf der Startseite.
 * Suchmaschinen lassen die Seite aus. Was sie sich merken, bleibt auf dem
 * Gerät.
 */
export const EIGENE = [
  {
    seite: "himmelszauber", titel: "Himmelmagie (Lielle)", gross: "bilder/himmelszauber",
    js: ["himmelszauber-bild.js", "himmelszauber-flug.js", "himmelszauber.js"],
    // Zu zweit fliegt man an zwei Tablets: eine eigene Seite im Rahmen der
    // Spiele zu zweit (zwei.js). Sie braucht dieselben Dateien – und das Netz.
    zwei: {
      seite: "himmelzweit", js: ["himmelszauber-bild.js", "himmelszauber-flug.js", "himmelszauber.js", "himmelzweit.js"],
      text: "Himmelmagie zu zweit: Jedes Kind fliegt an seinem eigenen Tablet, und beide sind im selben Himmel. Sammelt zusammen Sterne, zaubert Wolken und Steine aus dem Weg und befreit einander aus der Blase.",
      kurz: "Zu zweit fliegen, an zwei Tablets.",
    },
    text: "Himmelmagie: Flieg allein oder zu zweit als Pegasus, Alihorn oder Einhorn durch den Himmel, sammle Sterne und zaubere mit zwei Magien Wolken und Steine aus dem Weg. Bei 100 Punkten geht es in die nächste Stufe, und im Stall machst du dein Tier schön und gibst ihm einen Namen.",
    kurz: "Fliegen, zaubern, Sterne sammeln.",
  },
  {
    seite: "reitplatzferien", titel: "Reitplatzferien (Elin)", klasse: "rpf", gross: "bilder/reitplatzferien",
    js: ["reitplatz-atlas.js", "reitplatz-bild.js", "reitplatz-figuren.js", "reitplatz-land.js", "reitplatz-klang.js", "reitplatz-spiel.js", "reitplatz-abenteuer.js", "reitplatz-weite.js", "reitplatz-alltag.js", "reitplatz-stuben.js", "reitplatz-haus.js", "reitplatz-bauernhof.js", "reitplatz-tore.js", "reitplatz-ferne.js", "reitplatz-schule.js", "reitplatz-show.js", "reitplatzferien.js"],
    text: "Reitplatzferien: Reite allein oder zu zweit durch ein Aufklappbuch, spring über Stangen, sammle Glitzer und mach aus deinem Pferd ein Einhorn. Mit fünf Magien rettest du Edelsteine, Feste und zwei böse Länder, fliegst über die Berge bis ans Meer und schleichst nachts zu den Einhörnern in den Stall.",
    kurz: "Reiten, zaubern, Glitzer sammeln.",
  },
];

// Die Seiten zu zweit der eigenen Spiele: Titel und Bilder hat das Spiel, zu
// dem sie gehören; seine Kennung bleibt dieselbe (mini-games.js, EIGENE_SPIELE).
export const EIGENE_ZWEI = EIGENE.filter((e) => e.zwei).map((e) => ({ ...e.zwei, titel: e.titel, eigen: true }));

export function eigeneSeite(spiel) {
  return `<!doctype html>
<!--
  Erzeugt von scripts/seiten-bauen.mjs – nicht von Hand ändern.

  ${spiel.titel}: /${spiel.seite}. Ein eigenes Spiel (EIGENE), ohne Bestenliste
  und ohne Netz. Das Spiel steckt in ${spiel.js.join(", ")}.
-->
<html lang="de">
  <head>
${kopf({ titel: `${spiel.titel} · arcade`, text: spiel.text, kurz: spiel.kurz, viewport: SPIELVIEWPORT })}
    <meta name="robots" content="noindex, nofollow" />
  </head>
  <body data-page="${spiel.seite}">
    <main class="${spiel.klasse || "hmz"}" data-${spiel.seite} data-titel="${spiel.titel}"></main>

${skripte(eigeneSkripte(spiel))}
  </body>
</html>
`;
}

export function adminSeite() {
  return `<!doctype html>
<!--
  Erzeugt von scripts/seiten-bauen.mjs – nicht von Hand ändern.

  Der Adminbereich. Er steht bewusst neben der App und nicht in ihr: kein
  pwa.js, nicht im Zwischenspeicher des Service Workers, nicht im Manifest.
  Wer hierherkommt, will die aktuellen Zahlen sehen, nicht die von gestern.
-->
<html lang="de">
  <head>
${kopf({
    titel: "Adminbereich · arcade",
    text: "Die Bestenlisten der arcade ansehen und aufräumen.",
    viewport: "width=device-width, initial-scale=1.0, viewport-fit=cover",
    manifest: false,
  })}
    <meta name="robots" content="noindex, nofollow" />
  </head>
  <body data-page="admin">
    <main class="adm-seite" data-admin>
      <p class="adm-hinweis">Wird geladen...</p>
    </main>

${skripte(adminSkripte())}
  </body>
</html>
`;
}

/*
 * Die Seite für alles, was es nicht gibt – und der Weg zum eigenen Link eines
 * Turniers.
 *
 * Netlify liefert sie aus, wenn unter einer Adresse keine Datei liegt
 * (404.html im veröffentlichten Ordner, ohne eine Zeile in netlify.toml).
 * Genau dort landet der eigene Link, den der Adminbereich vergibt
 * (admin.js, «Eigener Link»): games.alae.app/hotdog. Sieht die Adresse aus
 * wie die Kennung eines Turniers (6 bis 48 Zeichen aus a–z, 0–9 und dem
 * Bindestrich, wie firestore.rules sie verlangt), geht es sofort weiter auf
 * /turnier?t=hotdog. Gibt es das Turnier nicht, sagt das die Turnierseite.
 *
 * Eine Seite, die es gibt, nur anders geschrieben (/Turmbau), führt zu
 * ihr. Alles andere sieht diese Seite: nicht gefunden, und der Weg zu den
 * Spielen.
 *
 * Kein Skript von aussen und nicht im Zwischenspeicher des Service Workers:
 * Sie soll schnell weiterleiten und sonst nichts. Ihre Vorschau ist die eines
 * Turniers – geteilt wird diese Seite fast nur als eigener Link.
 */
export function weiterSeite() {
  const seiten = ["turnier", "live", "spielrunde", "admin", ...ZWEI.map((z) => z.seite), ...[...EIGENE, ...EIGENE_ZWEI].map((e) => e.seite), ...SPIELE.map((s) => s.seite)];
  return `<!doctype html>
<!--
  Erzeugt von scripts/seiten-bauen.mjs – nicht von Hand ändern.

  Nicht gefunden – oder der eigene Link eines Turniers: /hotdog führt
  weiter auf /turnier?t=hotdog (siehe weiterSeite dort), /woche zum
  Wochencup der laufenden Woche.
-->
<html lang="de">
  <head>
    <!-- Sie antwortet unter jeder Adresse, auch /gibt/es/nicht: Ohne base
         suchte sie ihr Stylesheet unter /gibt/es/styles.css. -->
    <base href="/" />
${kopf({
    titel: "arcade",
    text: "Ein Turnier in der arcade: mitspielen mit einem Tipp auf den Link – ohne Konto, ohne Anmeldung.",
    kurz: "Mitspielen mit einem Tipp – ohne Anmeldung.",
    viewport: "width=device-width, initial-scale=1.0, viewport-fit=cover",
    manifest: false,
  })}
    <meta name="robots" content="noindex, nofollow" />
    <script>
      (function () {
        var seiten = ${JSON.stringify(seiten)};
        var weg = "";
        try { weg = decodeURIComponent(window.location.pathname); } catch (e) { weg = window.location.pathname; }
        weg = weg.replace(/^[/]+|[/]+$/g, "").toLowerCase();
        // /woche: der Wochencup der laufenden Woche, nach Schweizer Zeit – wie
        // in turnier.js (wocheVon) und in der Edge Function (wochenKennung).
        function wocheJetzt(ms) {
          var teile = {};
          new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Zurich", year: "numeric", month: "numeric", day: "numeric", weekday: "short" })
            .formatToParts(new Date(ms)).forEach(function (x) { teile[x.type] = x.value; });
          var tag = 864e5;
          var wt = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(teile.weekday);
          var montag = Date.UTC(Number(teile.year), Number(teile.month) - 1, Number(teile.day)) - ((wt + 6) % 7) * tag;
          var donnerstag = new Date(montag + 3 * tag);
          var jahr = donnerstag.getUTCFullYear();
          var kw = 1 + Math.floor((donnerstag.getTime() - Date.UTC(jahr, 0, 1)) / (7 * tag));
          return "woche-" + jahr + "-" + (kw < 10 ? "0" : "") + kw;
        }
        var ziel = "";
        if (weg === "index") ziel = "/";
        else if (weg === "woche") ziel = "/turnier?t=" + wocheJetzt(Date.now());
        else if (seiten.indexOf(weg) >= 0) ziel = "/" + weg + window.location.search;
        else if (/^[a-z0-9-]{6,48}$/.test(weg)) ziel = "/turnier?t=" + weg;
        if (!ziel) return;
        document.documentElement.className = "ar-weiter-geht";
        window.location.replace(ziel);
      })();
    </script>
  </head>
  <body data-page="nichtda" class="ar">
    <main class="ar-weiter">
      <h1 class="ar-weiter-titel">Hier ist nichts.</h1>
      <p class="ar-weiter-text">Diese Seite gibt es nicht – vielleicht ist der Link nicht ganz vollständig.</p>
      <a class="mini-knopf mini-knopf-voll" href="/">Zu den Spielen</a>
    </main>
  </body>
</html>
`;
}

export function manifest() {
  return JSON.stringify({
    id: "/",
    name: "arcade",
    short_name: "arcade",
    description: "Eine Runde spielen, Namen eintragen, oben stehen. Ohne Konto, ohne Anmeldung – die Bestenliste sehen alle.",
    lang: "de",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "fullscreen",
    display_override: ["fullscreen", "standalone", "minimal-ui"],
    orientation: "any",
    background_color: DUNKEL,
    theme_color: DUNKEL,
    categories: ["games"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  }, null, 2) + "\n";
}

// Alles, was eine Seite lädt – jede Datei einmal, in der Reihenfolge, in der
// sie zum ersten Mal vorkommt.
export function dateien() {
  const alle = ["./", "./index.html", ...SPIELE.map((s) => `./${s.seite}.html`), "./turnier.html", "./live.html", ...ZWEI.map((z) => `./${z.seite}.html`), ...[...EIGENE, ...EIGENE_ZWEI].map((e) => `./${e.seite}.html`)];
  const skripteAlle = [...hubSkripte(), ...turnierSkripte(), ...liveSkripte(), ...ZWEI.flatMap(zweiSkripte), ...EIGENE.flatMap(eigeneSkripte), ...EIGENE_ZWEI.flatMap(zweiSkripte)];
  for (const s of SPIELE) for (const datei of seitenSkripte(s)) skripteAlle.push(datei);
  for (const datei of skripteAlle) {
    if (datei.startsWith("http")) continue;
    const mit = `./${v(datei)}`;
    if (!alle.includes(mit)) alle.push(mit);
  }
  alle.push(`./${v("styles.css")}`, ...new Set(ZWEI.flatMap(zweiStile).map((d) => `./${v(d)}`)), `./${v("app.webmanifest")}`);
  for (const name of ["icon-32", "icon-180", "icon-192", "icon-512", "icon-maskable-192", "icon-maskable-512"]) {
    alle.push(`./icons/${name}.png`);
  }
  return alle;
}

// Je Spielseite, was nur sie braucht – für die Reihenfolge, in der der
// Service Worker füllt, und fürs Vorbereiten der Turnierspiele (turnier.js,
// offlineVorbereiten).
export function spielDateien() {
  const raus = {};
  for (const s of SPIELE) raus[s.seite] = [`./${s.seite}.html`, ...[s.js, ...(s.kunst || [])].map((d) => `./${v(d)}`)];
  return raus;
}

// Die Ordner mit grossen Dateien (gross in der Tabelle): was das Spiel
// lädt, mit der Nummer aus seinem Skript (STAND). Die Bilder für grosse
// Bildschirme (-g) fehlen in der Liste – ohne Netz nimmt das Spiel die
// kleineren.
export function grosseDateien() {
  const raus = {};
  // bilder/vier gehört allen Spielen zu viert (vier-werk.js).
  const gemeinsam = { seite: "vier", js: "vier-werk.js", gross: "bilder/vier" };
  for (const { seite, js, gross } of [...SPIELE, ...ZWEI, ...EIGENE, gemeinsam].filter((s) => s.gross)) {
    const stand = [js].flat().map((datei) => /STAND = "(\?v=\d+)"/.exec(readFileSync(path.join(WURZEL, datei), "utf8"))?.[1]).find(Boolean);
    if (!stand) throw new Error(`${js}: STAND = "?v=…" fehlt`);
    const dateien = readdirSync(path.join(WURZEL, gross)).filter((d) => /\.(webp|mp3|bin|js)$/.test(d) && !/-g\.webp$/.test(d)).sort();
    raus[seite] = { ordner: `/${gross}/`, stand, dateien: dateien.map((d) => `./${gross}/${d}`) };
  }
  return raus;
}

export function serviceWorker() {
  const vorlage = readFileSync(path.join(WURZEL, "scripts", "service-worker-vorlage.js"), "utf8");
  return vorlage
    .replace("__FASSUNG__", FASSUNG)
    .replace("__SDK__", JSON.stringify(SDK, null, 2))
    .replace("__DATEIEN__", JSON.stringify(dateien(), null, 2))
    .replace("__SPIELE__", JSON.stringify(spielDateien(), null, 2))
    .replace("__GROSSE__", JSON.stringify(grosseDateien(), null, 2));
}

// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Die Spiele für das Widget des Admins (netlify/functions/widget/widget.mjs)
// ---------------------------------------------------------------------------
// Die Function nennt die Spiele beim Namen, mit ihrer Einheit («326 Punkte»,
// «22 Blöcke»). Laden kann sie weder diese Tabelle noch highscore.js (eine
// Datei für den Browser) – darum steht beides hier als kleines Modul neben
// ihr: der Titel aus SPIELE, die Einheit aus highscore.js.
export function widgetSpiele() {
  const highscore = readFileSync(path.join(WURZEL, "highscore.js"), "utf8");
  const einheiten = new Map();
  for (const zeile of highscore.split("\n")) {
    const id = /^\s*\{ id: "([^"]+)", titel: "/.exec(zeile)?.[1];
    const einheit = /einheit: "([^"]+)"/.exec(zeile)?.[1];
    if (id && einheit) einheiten.set(id, einheit);
  }
  const zeilen = SPIELE.map((s) => `  ${JSON.stringify(s.spiel)}: [${JSON.stringify(s.titel)}, ${JSON.stringify(einheiten.get(s.spiel) || "Punkte")}],`);
  return `// Erzeugt von scripts/seiten-bauen.mjs – nicht von Hand ändern.
// Je Spiel der Titel und die Einheit seiner Punkte, für /api/widget.
export const SPIELE = {
${zeilen.join("\n")}
};
`;
}

export function alleDateien() {
  const raus = new Map();
  raus.set("index.html", hubSeite());
  for (const spiel of SPIELE) raus.set(`${spiel.seite}.html`, spielSeite(spiel));
  raus.set("turnier.html", turnierSeite());
  raus.set("live.html", liveSeite());
  raus.set("spielrunde.html", spielrundeSeite());
  for (const z of ZWEI) raus.set(`${z.seite}.html`, zweiSeite(z));
  for (const e of EIGENE) raus.set(`${e.seite}.html`, eigeneSeite(e));
  for (const e of EIGENE_ZWEI) raus.set(`${e.seite}.html`, zweiSeite(e));
  raus.set("admin.html", adminSeite());
  raus.set("404.html", weiterSeite());
  raus.set("app.webmanifest", manifest());
  raus.set("service-worker.js", serviceWorker());
  raus.set("netlify/functions/widget/spiele.mjs", widgetSpiele());
  return raus;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const nurPruefen = process.argv.includes("--pruefen");
  const raus = alleDateien();
  let anders = 0;
  for (const [name, inhalt] of raus) {
    const ziel = path.join(WURZEL, name);
    let alt = null;
    try { alt = readFileSync(ziel, "utf8"); } catch { /* gibt es noch nicht */ }
    if (alt === inhalt) continue;
    anders += 1;
    if (nurPruefen) console.error(`✗ ${name} ist nicht das, was das Skript baut.`);
    else { writeFileSync(ziel, inhalt); console.log(`· ${name}`); }
  }
  if (nurPruefen) {
    if (anders) {
      console.error(`\n${anders} Datei(en) weichen ab. "npm run bauen" bringt sie in Ordnung.`);
      process.exit(1);
    }
    console.log(`Alle ${raus.size} erzeugten Dateien stimmen (Fassung ${FASSUNG}).`);
  } else {
    console.log(anders ? `\n${anders} von ${raus.size} Dateien neu geschrieben.` : "Nichts zu tun – alles war schon aktuell.");
  }
}
