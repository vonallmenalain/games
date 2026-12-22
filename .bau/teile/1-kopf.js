/*
 * trychler.js – Trychler.
 * ---------------------------------------------------------------------------
 * Altjahrswoche im Haslital: Der Trychler zieht mit der schweren Glocke durch
 * die Nacht und vertreibt die Geister. Das Bild ist ein Holzschnitt, der lebt:
 * Der Schnee besteht aus gestochenen Linien, die im Licht dünner und im
 * Dunkeln dicker werden – und jeder Schlag der Glocke fährt als Welle durch
 * sie hindurch, reisst den Nebel auf und trägt den Zug an den nächsten Ort.
 *
 * Eine Regel: Der Finger führt den Trychler, die Glocke schwingt am Riemen
 * hinterher. Nur eine schnelle Glocke vertreibt Geister (K.SCHNELL – dann
 * glüht sie und schlägt an). Der n-te Geist im selben Schwung zählt n Punkte,
 * jeder nimmt ihr etwas Schwung (K.BREMSE). Berührt ein Geist den Trychler,
 * ist die Runde vorbei.
 *
 * Die Glocke: Arm und Riemen federn (K.ARM), der Riemen hält sie bei K.L0 und
 * lenkt ihren Schwung in den Bogen um (K.UMLENK), und jeder Ruck des Trychlers
 * gibt ihr einen Gegenschwung mit (K.WURF) – darum reisst ein kurzer Gegenruck
 * sie kräftig herum. Was zählt, ist ihr Tempo über den Boden UND gegen den
 * Trychler: Hinterherziehen reicht nicht. Wer immer in dieselbe Richtung
 * dreht, dem wickelt sich der Riemen um den Leib (K.FREI, K.JE_WICKEL): Er
 * wird kürzer, und ganz aufgewickelt steckt man K.WIRR_MS lang fest.
 *
 * Die Geister (K.ARTEN) kommen von den Rändern, jede Art zuerst allein:
 *   irr     Irrlichter, langsam, in Reihen und Ketten – laden zum Schwung ein
 *   maske   lauert ausser Reichweite, weicht der Glocke aus und stösst zu,
 *           sobald die Glocke auf der falschen Seite ist
 *   geiss   die Schnabelgeiss: bleibt stehen, zielt (Linie im Schnee), schiesst
 *           vor und ist dann ausser Atem
 *   hetz    ein Rudel Nachthunde von einer Seite
 *   bozen   gross, wirft die Glocke zurück: voller Schwung oder zwei Treffer,
 *           zählt dreifach
 * Dazu die Orte (K.ORTE: Dorfplatz, Waldrand, Schlucht, Kirchplatz um
 * Mitternacht) und Nebel (K.NEBEL), in dem man nur sieht, was nah am Licht ist.
 *
 * Gerechnet wird in festen Schritten von 33 ms auf einem Platz von 100 × 160
 * Einheiten, nur mit Grundrechenarten und Wurzeln. Der Plan der Geister kommt
 * aus der Saat (zufall.js – im Turnier für alle derselbe) und hängt an der
 * Spielzeit. Aufgezeichnet wird je Schritt, wohin der Finger den Trychler
 * führt (geist.js: a, b in Viertel-Einheiten, c = 1 am Schluss); wer einen Lauf
 * anschaut, sieht ihn Schritt für Schritt neu entstehen. Fürs Bild rechnet
 * kern.vorschau von jedem letzten Schritt bis zu diesem Bild weiter, mit dem
 * Finger, wie er jetzt steht: Jede Eingabe wirkt im selben Bild.
 *
 * Gezeichnet wird auf zwei Leinwänden: unten der Holzschnitt (WebGL, ein
 * einziges Programm, siehe SCHNITT_FS), darüber Figuren und Funken (2D). Ohne
 * WebGL – oder wo es zu zäh ist – liegt unten derselbe Holzschnitt als
 * vorgemaltes Bild. Im Querformat liegt die Welt gedreht im Bild, sie bleibt
 * dieselbe.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "trychler") return;

  const host = document.querySelector("#tyl-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall baut nur den Plan der Nacht: welche Geister wann von wo kommen.
  // Schnee, Funken und Bild nehmen Math.random oder feste Saaten.
  const zufall = window.LernappZufall?.fuer?.("bellRinger") || {
    fest: false, neu() {}, zahl: Math.random,
  };

