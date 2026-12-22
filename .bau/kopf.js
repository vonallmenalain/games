/*
 * motte.js – Motte.
 * ---------------------------------------------------------------------------
 * 1. August, Nacht, hoch oben auf der Alp: Der Blick fällt von oben auf ein
 * Höhenfeuer. Es beleuchtet wirklich, was darum herum steht – Leute, Kühe,
 * Tannen, die Hütte –, ihre Schatten zittern sternförmig nach aussen, und
 * hinter der Kante liegt das Nebelmeer mit den Feuern der anderen Gipfel.
 * Darüber flattert eine Motte, gross und pelzig, und will zum Licht.
 *
 * Je näher am Feuer, desto mehr Punkte je Sekunde: vier Lichtkreise geben 1,
 * 3, 6 und 10. Desto dichter fliegen auch die Funken. Ein Funke, das Feuer,
 * eine Stichflamme, ein Tropfen Glut oder die Fledermaus, die draussen im
 * Dunkeln jagt, beenden die Runde. Nur der Leib der Motte zählt (der helle
 * Kern), die Flügel nicht.
 *
 * Die Funken kommen in Mustern: Kranz, Spirale, Fächer (rosa, auf die Motte
 * gezielt), Stichflamme, Ringmauer, Rosette, platzende Scheite, Fledermaus,
 * Gegenlauf, Wind, Glutregen. Die Folge ist immer dieselbe (PROGRAMM, danach
 * REIGEN – zwei zugleich und jede Runde stärker), die Saat dreht und spiegelt
 * sie nur: Man kann sie lernen. Jede Stichflamme kündigt sich an, frisst die
 * zwei inneren Kreise und lässt danach die Goldglut zurück: ein paar Sekunden
 * ohne neue Funken und mit doppelten Punkten – und das Feuer brennt danach in
 * einer neuen Farbe weiter.
 *
 * Gerechnet wird in ganzen Einheiten und festen Schritten von 33 ms, genau im
 * Takt der Aufzeichnung (geist.js): a, b, wo die Motte ist, c am Ende 4 und
 * der Grund mal 8. Jeder Funke folgt einer geschlossenen Bahn aus Saat und
 * Zeit; gezeichnet wird er zwischen den Schritten genau dort, wo er dann ist.
 * Wer einen Lauf anschaut, sieht ihn Schritt für Schritt neu entstehen.
 *
 * Gezeichnet wird mit WebGL 2 ohne Bibliothek: Die Alp wird beim Start einmal
 * in zwei Texturen gemalt, danach rechnet ein kurzer Shader je Bild nur noch
 * Licht, Schatten und Nebel; das Feuer ist ein zweiter, alles andere ein
 * einziger Stapel Vierecke aus einem gemalten Bogen. Ohne WebGL 2 zeichnet
 * dieselbe Szene, einfacher, auf eine gewöhnliche Leinwand.
 *
 * Steuerung: Der Finger liegt irgendwo und schiebt die Motte (sie steht nie
 * darunter), die Maus führt sie direkt, sonst Pfeiltasten oder WASD.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "motte") return;

  const host = document.querySelector("#mot-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur, wie die Muster gedreht und gespiegelt sind. Zierfunken,
  // Flackern und Rauch nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("mothFlame") || {
    fest: false, neu() {}, zahl: Math.random,
  };

