// Nimmt die Sätze von «Reitplatzferien» auf (bilder/reitplatzferien/s-<id>.mp3).
// Nur was neu ist oder sich geändert hat – welcher Satz in welcher Aufnahme
// steckt, merkt sich bilder/reitplatzferien/stimme.json.
//
//   GOOGLE_TTS_API_KEY=… node scripts/reitplatz-stimme.mjs
//
// Der Schlüssel kommt nur aus der Umgebung und steht nie im Repository.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ORDNER = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "bilder", "reitplatzferien");
const LISTE = path.join(ORDNER, "stimme.json");

// Wer redet: die Erzählerin und die Figuren mit eigener Stimme.
const STIMMEN = {
  erzaehlt: ["Sulafat", 0.98], mira: ["Leda", 1], juna: ["Zephyr", 1.04], svea: ["Aoede", 0.98], amaya: ["Autonoe", 0.98], nela: ["Laomedeia", 1.02],
  primsel: ["Laomedeia", 1.08], troll: ["Algenib", 0.92], koenig: ["Charon", 0.96], koenigin: ["Gacrux", 0.96],
  zuegeli: ["Kore", 0.96], sommer: ["Callirrhoe", 1], schatten: ["Pulcherrima", 0.94], raeuber: ["Orus", 0.96],
  kloetzli: ["Puck", 1.06], zopfine: ["Erinome", 1], frosch: ["Zubenelgenubi", 0.98], winterin: ["Despina", 0.96], herbstin: ["Vindemiatrix", 1], tiger: ["Umbriel", 0.96], burger: ["Sadachbia", 1.05],
};
const VON = { regenbogen: ["mira", "Malvina", "Gina"], gewitter: ["juna", "Juna", "Donnerli"], eis: ["svea", "Svea", "Flöckli"], pflanzen: ["amaya", "Amaya", "Moosli"], wasser: ["nela", "Nela", "Tröpfli"] };
const je = (vorne, tu) => Object.fromEntries(Object.entries(VON).map(([id, v]) => [`${vorne}-${id}`, tu(id, ...v)]));

// Immer ganze Sätze ab drei Wörtern: Ein einzelnes Wort nuschelt diese Stimme.
// Ein Satz ist Text (die Erzählerin) oder [Figur, Text].
export const SAETZE = {
  // Anfang
  "wahl-1": "Möchtest du alleine reiten oder zu zweit? Tipp auf die Einhörner!",
  "wer-1": "Wer möchtest du sein?",
  "wer-2": "Und wer reitet mit dir?",
  "wahl-wieder": "Schön, dass du wieder da bist! Reiten wir weiter?",
  "wahl-neu": "Halte den Knopf gedrückt, wenn du ganz von vorne beginnen willst.",
  "zwei-1": "Ihr reitet zusammen: Ein Kind spielt links, das andere rechts.",
  "da-regenbogen": ["mira", "Ich bin Malvina, und mein Pferd heisst Gina. Ich liebe Regenbogen!"],
  "da-gewitter": ["juna", "Ich bin Juna, und mein Pferd heisst Donnerli. Ich liebe Gewitter!"],
  "da-eis": ["svea", "Ich bin Svea, und mein Pferd heisst Flöckli. Ich liebe Schnee und Eis!"],
  "da-pflanzen": ["amaya", "Ich bin Amaya, und mein Pferd heisst Moosli. Ich liebe Blumen!"],
  "da-wasser": ["nela", "Ich bin Nela, und mein Pferd heisst Tröpfli. Ich liebe Wasser!"],
  // Reitplatz
  "start-1": "Willkommen in den Reitplatzferien!",
  "start-2": "Zieh mit dem Finger, dann reitest du los. Reite über die Stangen!",
  "start-3": "Siehst du den neuen Knopf? Damit springst du selber. Das gibt mehr Glitzer!",
  "start-4": "Super, das war selber gesprungen!",
  // Leuchtteich
  "teich-1": "Oh, schau! Im Glimmerwald leuchtet etwas.",
  "teich-2": "Folge den Schmetterlingen bis zum Leuchtteich!",
  "teich-3": "Das Wasser glitzert wie Sternenglanz. Und dein Pferd hat Durst!",
  "teich-4": "Ein Horn und zwei Flügel! Dein Pferd ist jetzt ein Einhorn!",
  "magie-regenbogen": "Und du hast die Regenbogenmagie!",
  "magie-gewitter": "Und du hast die Gewittermagie!",
  "magie-eis": "Und du hast die Eismagie!",
  "magie-pflanzen": "Und du hast die Pflanzenmagie!",
  "magie-wasser": "Und du hast die Wassermagie!",
  "zauber-1": "Tipp auf den Zauberknopf und wecke die drei Leuchtkristalle!",
  "zauber-2": "Alle drei Kristalle sind wach! Der Glimmerwald feiert mit dir.",
  "flug-1": "Und jetzt kannst du fliegen! Halte den Flügelknopf gedrückt.",
  // Moosloch
  "loch-1": "Komm, wir reiten zurück zum Hof.",
  "loch-2": "Hoppla, ein Moosloch!",
  "loch-3": "Nur Magie hilft dir hinaus. Tipp auf den Zauberknopf!",
  "moosloch-1": "Plumps, ein Moosloch! Zaubere dich hinaus.",
  "aus-regenbogen": "Über die Regenbogenbrücke geht es hinaus!",
  "aus-gewitter": "Der Wirbelsturm trägt dich hinaus!",
  "aus-eis": "Über die Eisbrücke geht es hinaus!",
  "aus-pflanzen": "An der Ranke kommst du hinaus!",
  "aus-wasser": "Die grosse Welle hebt dich hinaus!",
  // Regen und Schlafen
  "schlaf-1": "Es regnet! Schnell zurück in den Stall!",
  "schlaf-2": "Im Stall ist es warm und trocken.",
  "schlaf-3": "Hol Glitzer aus deiner Kiste und verstreue ihn im ganzen Stall!",
  "schlaf-4": "Wie schön das funkelt! Dein Einhorn schläft, und du gehst in dein Zimmer.",
  "schlaf-5": "Das ist dein eigenes Zimmer. Tipp auf dein Bett!",
  "schlaf-6": "Gute Nacht! Träum etwas Schönes.",
  "schlaf-7": "Guten Morgen! Ein neuer Tag beginnt, und neue Hufeisen sind versteckt.",
  "regen-1": "Es regnet! Im Stall ist es trocken. Oder du holst mit der Krone die Sonne.",
  // Krone und Edelsteine
  "krone-1": "Du bekommst die Krone der Anführerinnen!",
  "krone-2": "Tipp auf die Krone, dann bestimmst du das Wetter und die Jahreszeit.",
  "edel-1": "Oh nein, die Ritter hauen auf die Edelsteine! Verzaubere sie alle!",
  "edel-2": "Gerettet! Die Edelsteine funkeln wieder.",
  "stecher-1": "Mit dem Feldstecher siehst du, was du alles machen kannst. Und mit dem Glöckchen rufst du andere Einhörner.",
  "wetter-sonne": "Die Sonne scheint! Alle Tiere laufen heim, nur die Einhörner bleiben.",
  "wetter-sonne2": "Jetzt scheint die Sonne!",
  "wetter-regen": "Jetzt regnet es!",
  "jahr-fruehling": "Jetzt ist es Frühling!",
  "jahr-sommer": "Jetzt ist es Sommer!",
  "jahr-herbst": "Jetzt ist es Herbst!",
  "jahr-winter": "Jetzt ist es Winter!",
  // Rennen
  "rennen-0": "Heute ist das grosse Einhornrennen! Reite zur Rennbahn.",
  "rennen-1": "Zuerst üben wir sechs Runden.",
  "rennen-2": "Jetzt gilt es! Zwei Runden um den Rösslipokal.",
  "rennen-halten": "Zieh mit dem Finger und lass ihn liegen, dann reitest du weiter.",
  "rennen-mitte": "Du hast schon drei Runden geschafft!",
  "rennen-letzte": "Das ist die letzte Runde! Hopp, hopp!",
  "rennen-geuebt": "Sechs Runden geübt! Jetzt kommt das richtige Rennen.",
  "rennen-sieg": "Gewonnen! Der Rösslipokal gehört dir!",
  "rennen-sieg2": "Du hast schon wieder gewonnen!",
  "rennen-platz": "Das war ein tolles Rennen! Deine Schleife hängt jetzt in deinem Zimmer.",
  // Waffen aus dem Pokal
  "waffe-1": "Der Pokal hat eine geheime Kraft. Bring ihn zu den Edelsteinen!",
  "waffe-2": "Aus seiner Energie wachsen ein Schwert und ein Messer. Was nimmst du?",
  "waffe-schwert": "Das Leuchtschwert schneidet in den Boden. Dann fallen die Bösen hinein!",
  "waffe-messer": "Das Flugmesser fliegt ganz weit. Es kann sogar Bäume fällen!",
  "waffe-3": "Damit kämpfst du zu Fuss. Mit dem Regenbogenknopf steigst du auf und ab.",
  // Grummoria
  "gang-1": "Hinter dem dunklen Gang liegt das böse Land Grummoria. Bist du bereit?",
  "grumm-1": ["primsel", "Hallo, ich bin Primsel, deine Hilfselfe! In Grummoria ist alles verwunschen."],
  "grumm-2": ["primsel", "Zaubere auf die finsteren Häuser, dann werden sie wieder hell!"],
  "grumm-3": ["primsel", "Das erste Haus ist frei! Vielen Dank!"],
  "grumm-4": ["primsel", "Alle sechs Häuser sind frei! Jetzt geht es zur Burg."],
  "grumm-5": ["primsel", "Schön, dass du wieder da bist! Komm, wir machen weiter."],
  "grumm-frei": ["primsel", "Willkommen zurück! Grummoria ist jetzt wunderschön."],
  "troll-1": ["troll", "Halt! Ich bin der Troll Äschli. Hier kommt niemand durch!"],
  "troll-2": ["troll", "Au! Na gut, na gut. Du darfst vorbei."],
  "koenig-1": ["koenig", "Ha! Ich bin König Finsterbart!"],
  "koenig-2": ["koenigin", "Und ich bin Königin Rabina. Eure Magie gehört jetzt uns!"],
  "koenig-3": ["koenig", "Nein! Das ist viel zu viel Glitzer! Nichts wie weg!"],
  "koenig-4": ["primsel", "Geschafft! Grummoria ist frei, und die wilden Einhörner sind es auch!"],
  "fessel-1": "Dunkelfesseln! Deine Magie ist weg. Ruf die anderen mit dem Glöckchen!",
  "fessel-2": "Du kannst gerade nicht zaubern. Tipp auf das Glöckchen!",
  "fessel-3": "Die anderen Einhörner haben die Dunkelfesseln gelöst! Jetzt bist du dran!",
  // Feste
  "fest-0": "Heute ist Sonnwendfest! Alle warten beim Festbaum auf dich.",
  "fest-1": "Die Trolle machen das Fest kaputt! Schnell, hilf!",
  "fest-2": "Die Trolle sind weg. Jetzt wird wieder getanzt!",
  "fest-3": "Das Fest beginnt! Alle tanzen um den Baum.",
  "frei-1": "Jetzt gehört dir die ganze Welt! Auf der Insel warten noch drei Tunnel.",
  // Unterwegs
  "hufeisen-1": "Siehst du den goldenen Strahl? Da liegt ein Einhornhufeisen!",
  "hufeisen-2": "Ein Einhornhufeisen! Das gibt zehn Glitzer.",
  "fee-1": "Schau, die Flirrfee ist jetzt zwei Meter gross!",
  "wild-1": "Psst, das ist ein wildes Einhorn. Bleib ganz still stehen.",
  "wild-2": "Das wilde Einhorn mag dich! Es kommt ein Stück mit.",
  "glocke-1": "Deine Freundinnen kommen angaloppiert!",
  "spirale-1": "Tipp auf die Spirale, dann hebst du das auf.",
  "faehrte-1": "Regenbogenspuren! Sie führen dich zu einem Hufeisen.",
  "graben-0": "Was leuchtet denn da so bunt?",
  "graben-1": "Hui, ein tiefer Graben!",
  "graben-2": "Diese Magie steckt selber im Graben. Nimm eine andere!",
  "graben-3": "Das war schwierig, und du hast es geschafft!",
  "graben-regenbogen": "Da drin steckt Regenbogenmagie. Welche andere Magie hilft dir?",
  "graben-gewitter": "Da drin steckt Gewittermagie. Welche andere Magie hilft dir?",
  "graben-eis": "Da drin steckt Eismagie. Welche andere Magie hilft dir?",
  "graben-pflanzen": "Da drin steckt Pflanzenmagie. Welche andere Magie hilft dir?",
  "graben-wasser": "Da drin steckt Wassermagie. Welche andere Magie hilft dir?",
  ...je("ball", (id, wer, kind, tier) => `Hilfe! Ein Magiebälleli hat ${kind} und ${tier} gefangen!`),
  "ball-2": "Im Magiebälleli kannst du nicht zaubern. Tipp auf das Glöckchen!",
  "ball-3": "Es braucht drei verschiedene Magien. Läute das Glöckchen!",
  "ball-4": "Das Magiebälleli ist geplatzt! Danke schön!",
  "selbst-1": "Oh, jetzt sitzt du selber im Magiebälleli! Läute das Glöckchen!",
  "selbst-2": "Plopp! Die anderen haben dich befreit.",
  "gommeli-0": "Achtung, die Gommeli kommen! Die kleben.",
  "gommeli-1": "Ein Gommeli klebt an dir! Zaubere es weg.",
  "gommeli-2": "Alle Gommeli sind weg!",
  "kette-0": "Ein Nachtflatterer! Er will deine Glitzerstaubkette.",
  "kette-1": "Er hat die Kette! Zaubere, damit er sie fallen lässt.",
  "kette-2": "Du hast deine Glitzerstaubkette wieder!",
  "sauger-1": "Ein schwarzes Loch! Daraus schlüpft ein Lichtwegsauger.",
  "sauger-2": "Das Licht ist wieder da!",
  // Die drei Tunnel
  "wolken-1": "Willkommen im Wolkenland! Hüpf auf die Wolken und hol die goldenen Sterne.",
  "wolken-gut": "Du hast alle Sterne vom Himmel geholt!",
  "eis-1": "Brrr, die Eishöhle! Fünf Tiere sind eingefroren. Zaubere sie frei!",
  "eis-2": "Das erste Tier ist wieder frei!",
  "eis-gut": "Alle Tiere sind aufgetaut. Das hast du gut gemacht!",
  "grau-1": "Hier ist alles grau. Zaubere die Farben zurück!",
  "grau-2": "Der Hase war aus Stein, und jetzt hüpft er wieder!",
  "grau-gut": "Alles ist wieder bunt! Das warst du!",
  "preis-20": "Dieser Tunnel kostet zwanzig Glitzer. Sammle noch ein bisschen!",
  "preis-35": "Dieser Tunnel kostet fünfunddreissig Glitzer. Sammle noch ein bisschen!",
  "preis-50": "Dieser Tunnel kostet fünfzig Glitzer. Sammle noch ein bisschen!",
  "preis-auf": "Der Tunnel ist jetzt offen!",
  "zu-wenig": "Dafür brauchst du noch mehr Glitzer.",
  // Feldstecher
  "will-0": "Was möchtest du machen?",
  "will-zurueck": "Wir reiten zurück zum Hof.",
  "will-weiter": "Hier geht die Geschichte weiter.",
  "will-springen": "Wir springen über die Stangen.",
  "will-rennen": "Wir reiten zum Einhornrennen!",
  "will-hufeisen": "Wir suchen ein Einhornhufeisen.",
  "will-wild": "Wir besuchen die wilden Einhörner.",
  "will-teich": "Wir reiten zum Leuchtteich.",
  "will-tunnel": "Wir reiten zur Insel mit den Tunneln.",
  "will-grummoria": "Wir reiten nach Grummoria.",
  "will-waffe": "Wir holen eine Waffe aus dem Pokal.",
  "will-zimmer": "Wir gehen in dein Zimmer.",
  "will-stall": "Wir gehen in den Stall.",
  "will-kamera": "Wir schauen in die Kamerastube.",
  "will-malen": "Wir malen ein Einhornbild aus.",
  "will-baeckerei": "Wir backen Guetzli für uns Kinder.",
  "will-stern": "Wir gehen zu den Sternen.",
  "will-feen": "Wir besuchen die Flirrfeen.",
  "will-fest": "Wir feiern ein Fest!",
  // ---- Die weite Welt ----
  "weg-1": "Oh nein, deine Magie ist weg! Läute das Glöckchen!",
  "weg-2": "Drei Einhornmagien haben dir geholfen. Deine Magie ist wieder da!",
  "kreuz-1": "Achtung, ein Einhornkreuzchen! Seine Strahlen nehmen dir die Magie. Läute das Glöckchen!",
  "platte-1": "Da rumpelt etwas! Aus der runden Platte kommt eine Statue.",
  "platte-2": "Ein Lichtwegsauger! Zaubere, dann wird es wieder hell.",
  "dorn-1": "Hier im Dornenwald wohnen die Bösen. Pass auf die Kreuzchen auf!",
  "blitze-1": "Farbige Blitze! Reite weg, wenn ein Kreis am Boden leuchtet.",
  "blitze-2": "Getroffen! Der Lichtwegsauger nimmt alles Licht weg.",
  "blitze-5": "Zaubere, dann hast du ein bisschen Licht. Und dann schnell ins Haus!",
  "blitze-3": "Geschafft! Das Licht ist wieder da.",
  "blitze-4": "Die farbigen Blitze sind vorbei.",
  "horde-1": "Achtung, eine ganze Horde Orks und Kobolde kommt!",
  "horde-2": "Super! Die Orks und Kobolde sind jetzt alle nett.",
  // Berge, Meer, Insel
  "berge-1": "Hinter den hohen Bergen liegt eine riesige Welt!",
  "berge-2": "Flieg mit den Flügeln über die Berge! Halte den Flügelknopf gedrückt.",
  "berge-3": "Juhui, du bist über die Berge geflogen!",
  "berge-4": "Hier gibt es Bambus, ein grosses Meer und viele neue Töggel.",
  "steig-1": "Steig zuerst auf dein Einhorn.",
  "meer-1": "Riechst du das? Im Bambushaus am Meer wird gekocht. Komm!",
  "meer-2": "Das ist das grosse Meer! Mit den Flügeln kommst du hinüber.",
  "insel-1": "Mitten im Meer liegt die Insel der Flirrfeen.",
  "insel-2": "Reite über die lange Brücke!",
  "insel-3": "Hier hört die Brücke auf. Jetzt musst du fliegen!",
  "insel-4": "Das ist der Palast der Flirrfeen. Geh ruhig hinein!",
  // Magieräuber
  "raeuber-1": "Im Dornenwald sind Magieräuber. Sie wollen den Einhörnern die Magie wegnehmen!",
  "raeuber-2": ["raeuber", "Haha! Gebt uns sofort eure Magie!"],
  "raeuber-3": "Zaubere sechs Mal auf sie. Mit dem Messer reichen fünf Mal, mit dem Schwert drei Mal.",
  "raeuber-4": "Besiegt! Die Magieräuber sind jetzt lieb.",
  "raeuber-5": "Achtung, ein Magieräuber schleicht herum!",
  // Lehrerinnen und Nacht
  "lehr-1a": ["zuegeli", "Guten Tag! Die Stiefel müssen aber noch geputzt werden!"],
  "lehr-1b": ["zuegeli", "Rücken gerade und Zügel kurz! Sehr schön."],
  "lehr-1c": ["zuegeli", "Nicht vergessen: Das Einhorn braucht jeden Tag ein Rüebli!"],
  "lehr-1d": ["zuegeli", "Heute Abend gehen alle pünktlich ins Bett!"],
  "lehr-2a": ["sommer", "Hallo! Du reitest ja schon richtig gut!"],
  "lehr-2b": ["sommer", "Psst! In der Nacht funkeln draussen fünf Mondsterne."],
  "lehr-2c": ["sommer", "Hinter den Bergen kann man im Meer Delfine sehen!"],
  "lehr-2d": ["sommer", "Heute ist ein schöner Tag zum Ausreiten!"],
  "nacht-1": ["zuegeli", "Es ist spät! Jetzt aber ab ins Bett!"],
  "nacht-0": "Heute bleiben alle noch ein bisschen wach.",
  "nacht-2": "Geh ins Haus, in dein Zimmer.",
  "nacht-3": "Du reitest durch die Nacht! Such die fünf Mondsterne.",
  "nacht-4": "Oh, das ist Liesli, das Mondeinhorn! Es galoppiert mit dir.",
  "nacht-5": "Alle fünf Mondsterne! Jetzt schleich zurück ins Bett.",
  "nacht-frei": "Jetzt ist es Nacht. Mit der Krone machst du wieder Tag.",
  "nacht-tag": "Die Sonne geht auf. Guten Morgen!",
  "schleich-1": "Psst! Schleich ganz leise zum Stall.",
  "schleich-2": "Pass auf, dass dich die Lehrerinnen mit der Laterne nicht sehen!",
  "schleich-3a": ["zuegeli", "Halt! Wer ist denn da noch wach? Ab ins Bett!"],
  "schleich-3b": ["sommer", "Ich habe dich gesehen! Husch, zurück ins Haus!"],
  "schleich-4": "Jetzt sind die Lehrerinnen selber eingeschlafen! Lauf zum Stall.",
  "bett-1": "Willst du schlafen oder leise hinausschleichen?",
  "bett-2": "Es ist Abend. Tipp auf dein Himmelbett!",
  "bett-3": "Du bist zurück im Zimmer. Tipp auf dein Himmelbett!",
  // Töggel
  "toeg-kloetzli-1": ["kloetzli", "Hallo! Ich bin Klotzi. Bei mir ist alles eckig!"],
  "toeg-kloetzli-2": ["kloetzli", "Ich bin Kanti! Ich baue einen Turm aus lauter Würfeln."],
  "toeg-zopfine": ["zopfine", "Ich bin Zopfine! Meine Haare sind länger als ein Turm."],
  "toeg-froschprinz": ["frosch", "Quak! Ich bin Prinz Quakomir. Küssen musst du mich nicht!"],
  "toeg-winterin": ["winterin", "Ich bin Flockina. Wo ich tanze, da schneit es!"],
  "toeg-herbstin": ["herbstin", "Ich bin Laubina! Ich lasse die bunten Blätter tanzen."],
  "toeg-tiger": ["tiger", "Ich bin das Tigerli. Ich mag Kuscheln und Spaghetti!"],
  "toeg-burgerli": ["burger", "Ich bin Burgerli, und ich renne schneller als die Pommes!"],
  "toeg-alle": "Du hast alle acht Töggel gefunden!",
  // Rüebli
  "futter-0": "Trag das Futter zur Krippe beim Stall.",
  "futter-1": "Super! Die Krippe wird voll, und dein Einhorn wird schneller.",
  "futter-2": "Knack, ein Rüebli! Jetzt ist dein Einhorn besonders schnell.",
  "futter-leer": "Die Krippe ist leer. Draussen im Beet gibt es Rüebli und Äpfel!",
  // Goldener Ring und Düsterland
  "ring-0": "Der goldene Ring schläft noch. Er wartet auf den Rösslipokal.",
  "pokal-1": "Der Rösslipokal leuchtet! Bring ihn zum goldenen Ring.",
  "pokal-2": "Der Rösslipokal schaltet eine neue Welt frei!",
  "duester-0": "Reite durch den goldenen Ring!",
  "duester-1": "Das ist das Düsterland. Hier wohnen ganz viele Böse!",
  "duester-2": "Mach die fünf Häuser wieder hell. Zaubere darauf, oder geh hinein!",
  "duester-3": "Hier gibt es viele Kreuzchen und Platten. Pass gut auf!",
  "duester-4": "Alle fünf Häuser sind hell! Jetzt darfst du in die Burg.",
  "duester-5": "Das Düsterland ist noch nicht fertig. Wir machen weiter!",
  "duester-6": "Die Wachen kommen! Hinter ihnen ist die Burg.",
  "duester-h1": "Das erste Haus ist wieder hell und schön!",
  "duester-gut": "Du hast es geschafft! Das ganze Düsterland ist jetzt nett und bunt.",
  "duester-frei": "Willkommen zurück! Hier sind jetzt alle nett.",
  "fest2-0": "Alle Töggel kommen zum Fest! Reite zum Festbaum.",
  "fest2-1": "Das ist das grösste Fest von allen! Alle tanzen mit dir.",
  // Der grosse Stall
  "box-regenbogen": "Hier wohnt Gina, das Regenbogen-Einhorn.",
  "box-gewitter": "Hier wohnt Donnerli, das Gewitter-Einhorn.",
  "box-eis": "Hier wohnt Flöckli, das Eis-Einhorn.",
  "box-pflanzen": "Hier wohnt Moosli, das Pflanzen-Einhorn.",
  "box-wasser": "Hier wohnt Tröpfli, das Wasser-Einhorn.",
  "box-liesli": "Und hier schläft Liesli, das Mondeinhorn.",
  "sattel-1": "Tipp auf den Sattel und auf das Zaumzeug.",
  "sattel-2": "Jetzt fehlt noch das Zaumzeug.",
  "sattel-3": "Fertig gesattelt! Jetzt kann es losgehen.",
  // Bastelhaus
  "bastel-1": "Hier kannst du Masken basteln!",
  "bastel-2": "Such eine Maske aus und mal sie an. Mit dem Stern kommt Glitzer darauf.",
  "bastel-4": "Juhui, deine Maske ist fertig! Zu Hause kannst du sie wieder abziehen.",
  // Bambushaus
  "koch-1": "Tu in den Topf, was du willst!",
  "koch-2": "Das reicht schon für eine Suppe. Tipp auf den Topf!",
  "koch-3": "Rühren, rühren, blubber, blubber!",
  "koch-lecker": "Mmh, das ist die beste Suppe der Welt!",
  "koch-suess": "Mmh, so süss! Das ist ja ein Dessert.",
  "koch-socke": "Hihi, da ist eine Socke in der Suppe! Das kitzelt.",
  "koch-pilz": "Oh, das war ein Zauberpilz! Ihr werdet riesengross.",
  "koch-glace": "Brrr, Suppe mit Glace! Da friert man ja.",
  "koch-rueebli": "Rüeblisuppe! Jetzt seid ihr schnell wie der Blitz.",
  // Einhornbank
  "bank-1": "Willkommen in der Einhornbank! Tipp auf die Kugel, dann legst du Sterne hinein.",
  "bank-2": "Hier sind deine Sterne sicher. Mit der Glocke holst du sie zurück.",
  "bank-3": "Bitte schön, hier sind deine Sterne.",
  "bank-4": "Schau, über Nacht sind neue Sterne dazugekommen!",
  "bank-5": "Im Tresor lag eine Überraschung für dich!",
  // Flirrfeen-Palast
  "palast-1": "Hier wohnen die Flirrfeen. Sie können dein Schicksal ändern!",
  "palast-2": "Tipp auf eine Fee, dann schenkt sie dir ihre Magie.",
  "palast-3": "Und jetzt tanzen alle Flirrfeen!",
  "schick-regenbogen": "Dein Schicksal hat sich geändert! Du hast jetzt Regenbogenmagie.",
  "schick-gewitter": "Dein Schicksal hat sich geändert! Du hast jetzt Gewittermagie.",
  "schick-eis": "Dein Schicksal hat sich geändert! Du hast jetzt Eismagie.",
  "schick-pflanzen": "Dein Schicksal hat sich geändert! Du hast jetzt Pflanzenmagie.",
  "schick-wasser": "Dein Schicksal hat sich geändert! Du hast jetzt Wassermagie.",
  // Böse Häuser und Thronsaal
  "dhaus-1": "Uh, ist das finster hier! Such die drei Lichtgläser.",
  "dhaus-2": "Buh! Da hat sich jemand versteckt.",
  "dhaus-3": "Alle drei Lichtgläser! Jetzt wird das Haus wieder hell.",
  "thron-1": ["schatten", "Ich bin die Schattenkönigin! Und deine Magie gehört jetzt mir!"],
  "thron-2": "Sie hat deine Magie genommen! Läute das Glöckchen.",
  "thron-3": "Drei Einhörner sind da! Tipp auf eines nach dem anderen.",
  "thron-4": ["schatten", "Oh, das ist ja ganz warm und schön! Ich will nie mehr böse sein. Danke!"],
  "thron-5": ["schatten", "Schön, dass du mich besuchst! Tanzt du mit mir?"],
  // Neues im Feldstecher
  "will-nacht": "Wir reiten in die Nacht hinaus.",
  "will-basteln": "Wir basteln eine Maske!",
  "will-bank": "Wir gehen zur Einhornbank.",
  "will-futter": "Wir holen Rüebli und Äpfel.",
  "will-landschaft": "Wir fliegen über die Berge!",
  "will-kochen": "Wir kochen im Bambushaus.",
  "will-meer": "Wir gehen ans grosse Meer!",
  "will-palast": "Wir besuchen den Palast der Flirrfeen.",
  "will-toeggel": "Wir suchen die acht Töggel.",
  "will-dornen": "Wir trauen uns in den Dornenwald!",
  "will-wild2": "Wir besuchen die wilden Einhörner hinter den Bergen.",
  "will-duester": "Wir reiten durch den goldenen Ring.",
  // Stuben
  "zimmer-1": "Das ist dein Zimmer mit dem Einhorn-Himmelbett. Richte es ein, wie du willst!",
  "maske-1": "Tipp auf dein Gesicht, dann ziehst du die Maske ab.",
  "maske-2": "Deine Maske hängt jetzt am Kasten. Tipp darauf, wenn du sie wieder willst!",
  "kasten-1": "Hier gibt es Kleider, Frisuren und Haarfarben.",
  "stall-1": "Das ist der grosse Stall. Jedes Einhorn hat seine eigene Box!",
  "kamera-1": "Da sind Böse auf den Kameras! Tipp auf das Bild.",
  "kamera-2": "Auf den Kameras ist alles ruhig.",
  "kamera-3": "Schnell hin! Dort brauchen sie Hilfe.",
  "kamera-4": "Hier ist alles in Ordnung.",
  "back-1": "Tipp auf die Guetzli, dann darfst du sie essen!",
  "back-2": "Mmh, war das fein! Und für die Einhörner gibt es Rüebli im Stall.",
  "stern-1": "Tipp auf die Sterne, einen nach dem anderen.",
  "stern-2": "Du hast ein Sternbild gefunden! Das gibt fünf Glitzer.",
  "feen-1": "Psst, die Flirrfeen schlafen. Tipp sie an, dann singen sie!",
  "feen-2": "Alle sind wach! Tipp jetzt auf das Glitzerwasser.",
  "film-1": "Das sind Einhornfilme! Tipp, dann kommt der nächste.",
  "malen-1": "Such dir eine Farbe aus und tipp ins Bild!",
  "malen-2": "Dein Bild hängt jetzt in deinem Zimmer.",
  "tel-regenbogen": ["mira", "Hallo, hier ist Malvina! Ich komme gleich zu dir."],
  "tel-gewitter": ["juna", "Hier ist Juna! Warte, ich bin blitzschnell da!"],
  "tel-eis": ["svea", "Hallo, hier ist Svea! Ich komme zu dir."],
  "tel-pflanzen": ["amaya", "Hier ist Amaya! Ich bringe dir eine Blume mit."],
  "tel-wasser": ["nela", "Hallo, hier ist Nela! Ich bin schon unterwegs."],
};

const satz = (id) => { const s = SAETZE[id]; const [wer, text] = Array.isArray(s) ? s : ["erzaehlt", s]; const [name, tempo] = STIMMEN[wer]; return { text, name: `de-DE-Chirp3-HD-${name}`, tempo }; };
export const kennung = (id) => { const s = satz(id); return createHash("sha1").update(`${s.name}|${s.tempo}|${s.text}`).digest("hex").slice(0, 12); };

async function aufnehmen({ text, name, tempo }) {
  for (let versuch = 0; versuch < 8; versuch += 1) {
    const antwort = await fetch("https://texttospeech.googleapis.com/v1/text:synthesize", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Goog-Api-Key": process.env.GOOGLE_TTS_API_KEY },
      body: JSON.stringify({ input: { text }, voice: { languageCode: "de-DE", name }, audioConfig: { audioEncoding: "MP3", sampleRateHertz: 24000, speakingRate: tempo } }),
    });
    if (antwort.ok) return Buffer.from((await antwort.json()).audioContent, "base64");
    if (![429, 500, 503].includes(antwort.status)) throw new Error(`Google antwortet ${antwort.status}: ${(await antwort.text()).slice(0, 200)}`);
    await new Promise((ok) => { setTimeout(ok, 5000 * (versuch + 1)); });
  }
  throw new Error("Google ist gerade ausgelastet – später nochmals.");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!process.env.GOOGLE_TTS_API_KEY) { console.error("GOOGLE_TTS_API_KEY fehlt."); process.exit(1); }
  const alt = existsSync(LISTE) ? JSON.parse(readFileSync(LISTE, "utf8")) : {};
  const ids = Object.keys(SAETZE);
  const neu = Object.fromEntries(ids.filter((id) => alt[id] === kennung(id) && existsSync(path.join(ORDNER, `s-${id}.mp3`))).map((id) => [id, alt[id]]));
  const offen = ids.filter((id) => !neu[id]);
  const merken = () => writeFileSync(LISTE, `${JSON.stringify(Object.fromEntries(ids.filter((id) => neu[id]).map((id) => [id, neu[id]])), null, 1)}\n`);
  let zeichen = 0;
  // Sechs auf einmal: Google rechnet nebeneinander.
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (offen.length) { const id = offen.shift(); const s = satz(id); writeFileSync(path.join(ORDNER, `s-${id}.mp3`), await aufnehmen(s)); zeichen += s.text.length; neu[id] = kennung(id); merken(); }
  }));
  merken();
  for (const datei of readdirSync(ORDNER)) { const id = /^s-(.+)\.mp3$/.exec(datei)?.[1]; if (id && !SAETZE[id]) rmSync(path.join(ORDNER, datei)); }
  console.log(`${ids.length} Sätze, ${zeichen} Zeichen neu aufgenommen.`);
}
