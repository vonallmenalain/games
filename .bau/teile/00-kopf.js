/*
 * fuchs.js – Fuchs und Meute.
 * ---------------------------------------------------------------------------
 * Eine Winternacht von oben: blaues Mondlicht auf dem Schnee, lange Schatten,
 * ein Hof mit warmen Fenstern. Der Fuchs kommt vom Hühnerhaus, und der
 * Hofhund ist wach. Jede Pfote, jedes Rutschen bleibt im Schnee liegen.
 *
 * Der Fuchs rennt immer. Links halten (linke Bildhälfte, A, Pfeil links)
 * dreht ihn nach links, rechts nach rechts; beide zusammen – oder die
 * Leertaste – schlagen einen Haken: Er bremst fast auf der Stelle, reisst
 * herum zu der Seite, die zuerst gehalten war, und braucht einen Moment, bis
 * er wieder rennt. Die Hunde sind schneller, drehen aber weiter. Erwischt ihn
 * einer, rennt er voll in einen Baum oder in ein Loch im Eis, ist es aus.
 *
 * Seine Waffe ist die Kurve: Ein Hund, der ihm dicht auf den Fersen ist,
 * sieht nur noch den Fuchs. Er kracht in Bäume, Zäune, Hecken, bricht im
 * dünnen Eis ein oder rennt in einen andern – und sitzt dann benommen im
 * Schnee: +5, rasch nacheinander +10, +20, +30. Dazu gibt es einen Punkt je
 * Sekunde und drei je Huhn.
 *
 * Die Meute wächst: die Bracke auf der Spur, der Windhund, der sich duckt und
 * geradeaus schiesst, der Sennenhund, der den Weg abschneidet, die Dogge, die
 * Zäune und andere Hunde niederwalzt, der Dackel, der so eng dreht wie der
 * Fuchs. Nach der Mondnacht kommen Schneefall, Nebel und das Morgenrot.
 *
 * Das Land wächst ohne Ende aus der Saat (zufall.js), in Ringen um den Hof;
 * auch wer wann dazukommt, hängt nur an ihr. Der Kern rechnet in festen
 * Schritten von 11 ms und nur mit + − × ÷ und Wurzel: Dieselbe Saat und
 * dieselben Eingaben geben überall denselben Lauf. Aufgezeichnet werden (für
 * geist.js) der Ort des Fuchses und die Eingaben; wer zuschaut (?zuschauen=),
 * sieht den Lauf aus Saat und Eingaben neu gerechnet, samt Meute und Spuren.
 *
 * Das Bild malt WebGL 2: den Schnee als Fläche mit Höhenkarte (die Spuren),
 * die Schatten als eigene Karte, alle Figuren aus einem selbst gemalten
 * Bilderbogen in einem Zug. Wo es fehlt oder verloren geht, malt eine
 * gewöhnliche Leinwand dieselben Figuren auf einfacheren Schnee.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "fuchs") return;

  const host = document.querySelector("#fux-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur das Land und wer wann dazukommt (eine einzige Zahl, die
  // Saat). Schnee, Funken und Fell nehmen eigene Zahlen.
  const zufall = window.LernappZufall?.fuer?.("foxHunt") || {
    fest: false, neu() {}, zahl: Math.random,
  };

