/*
 * jahreszeiten.js – Jahreszeiten.
 * ---------------------------------------------------------------------------
 * Eine Alpenlandschaft, zweimal: ein Sommertag wie auf einem alten Schweizer
 * Reiseplakat – Sonnenstrahlen, Blumen, Kühe – und dieselbe Gegend in einer
 * Winternacht mit Mond, Nordlicht und tiefem Schnee. Darunter ein Schnitt
 * durch den Boden: Erdschichten, Bauten, Wurzeln, Kristalle. Eine Hirtin mit
 * ihrem Gitzi im Räf rennt von selbst nach rechts, immer schneller.
 *
 * Ein Tipp wechselt Sommer und Winter – sonst gibt es keine Eingabe. Fürs
 * Spiel gilt der Wechsel sofort; im Bild läuft er in WELLE Sekunden als
 * kreisrunde Welle von der Hirtin aus über die Welt.
 *
 * Alles hat zwei Gesichter:
 *   Winter hilft   Seen und Bäche tragen als Eis, über Spalten liegt eine
 *                  Schneebrücke, die Kühe sind im Stall, die Heutriste ist
 *                  verfüttert, der Bär schläft.
 *   Sommer hilft   Wächten und Eisvorhänge sind geschmolzen, die Galerie ist
 *                  nicht voller Schnee, die Skischule ist zu Hause.
 * Und der Schnee trägt: Im Winter liegt der Boden einen Meter höher. Wächst
 * er unter ihr, hebt er sie und wirft sie ein Stück (K.WURF) – so kommt sie
 * auf Felsstufen; zwischen den Stangen einer Wächte an der Felswand hebt er
 * sie drei Meter hoch (der Schneelift); ein Doppeltipp auf dem Eis hüpft über
 * einen Buckel. Wer auf Sommer wechselt, fällt.
 *
 * Punkte: die Meter, dazu K.LOHN je Edelweiss (nur im Sommer offen, am
 * Boden) und je Eiskristall (nur im Winter, im Hüpfer).
 *
 * Der Weg entsteht aus dem Zufall (zufall.js – im Turnier für alle derselbe),
 * und immer schaffbar: Zuerst steht, wann man tippt (W.taps), dann kommen die
 * Dinge darum herum. Jedes neue Ding wird mit dem Kern selbst nachgelaufen,
 * auch mit allen Tipps früher und später (haelt) – so viel Luft hat jeder
 * Tipp mindestens (K.LUFT, mit der Zeit weniger). Was neu ist, kommt einzeln
 * und an fester Stelle (FOLGE).
 *
 * Gerechnet wird in festen Schritten (TAKT_MS), nur mit Grundrechenarten und
 * Wurzeln: dieselbe Saat und dieselben Tipps geben auf jedem Gerät denselben
 * Lauf. Ein Tipp gilt in dem Schritt, in dem er geschah. Aufgezeichnet wird
 * alle EIN Schritte (geist.js): a, wo sie ist (Dezimeter), b ihre Höhe über
 * dem Boden (Zentimeter), c 1 im Winter, 2 nach dem Ende, dazu 4, 8, 16 für
 * die Schritte seit der letzten Probe, in denen getippt wurde. Beim Zuschauen
 * läuft sie aus der Saat und denselben Tipps Schritt für Schritt neu.
 *
 * Das Bild ist vorgemalt (Himmel, Berge, Hügel, Weg – je für Sommer und
 * Winter) und wird Punkt auf Punkt aufgelegt; in der Welle liegen beide
 * Welten übereinander, die neue im Kreis.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "jahreszeiten") return;

  const host = document.querySelector("#jhz-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur der Weg. Blumen, Wolken und Funken nehmen eigene Zahlen.
  const zufall = window.LernappZufall?.fuer?.("seasonRun") || {
    fest: false, neu() {}, zahl: Math.random,
  };

