/*
 * roesselsprung.js – Rösselsprung.
 * ---------------------------------------------------------------------------
 * Ein endloses Schachbrett aus Marmor über einem Wolkenmeer. Darauf ein
 * weisses Marmorpferd mit goldener Mähne; vor ihm stehen die Figuren des
 * Gegners, Statuen aus Obsidian mit glühenden Augen, und hinter ihm brechen
 * die Platten Reihe um Reihe weg und stürzen in die Wolken, immer schneller.
 *
 * Gesteuert wird mit einem Tipp: Auf welche Felder er springen kann (zwei vor
 * und eins zur Seite, wie im Schach), leuchtet türkis; das nächste Feld beim
 * Finger gilt. Der Sprung dauert K.SPRUNG Schritte, und die nächsten K.SCHLANGE
 * darf man schon tippen. Am Rechner klickt die Maus, oder zwei Pfeile
 * nacheinander: erst die Richtung mit den zwei Feldern, dann die Seite.
 *
 * Es gelten die Regeln des Schachs. Wer auf einem Feld landet oder steht, das
 * eine Figur bedroht, wird geschlagen: Sie gleitet heran, und die Runde ist
 * vorbei. Figuren, Säulen und fehlende Felder verstellen die Linien. Wer auf
 * einer Figur landet, schlägt sie – ausser, eine andere deckt sie. Fällt der
 * König (ihn darf man immer schlagen), zerfällt sein ganzes Heer.
 *
 * Punkte: jede neue Reihe einer, jede geschlagene Figur ihr Wert aus dem
 * Schach (Bauer 1, Springer und Läufer 3, Turm 5, Dame 9), der König K.KOENIG.
 *
 * Bis zum ersten Tor (Reihe K.SCHWACH_AB) glühen alle bedrohten Felder rot.
 * Danach zeigen sie sich nur noch beim Auftritt einer Figur stark, sonst
 * schwach, und wenn es blitzt; ab dem zweiten Tor (K.OHNE_AB) nur noch beim
 * Auftritt, und auch das immer kürzer: Da liest man selbst. Das Brett kommt in
 * Abschnitten, die ersten vierzehn an fester Stelle (kern.PLAN): Bauern,
 * Läufer, Turm, das Tor, Springer, fehlende Felder, Dame, König, Säulen, das
 * zweite Tor, ziehende Figuren – danach würfelt der Zufall, mit einem Tor und
 * einem König in festem Abstand.
 *
 * Gebaut wird aus dem Zufall (zufall.js – im Turnier für alle dasselbe Brett),
 * und immer schaffbar: Zuerst entsteht ein Weg aus Rösselsprüngen, dann kommen
 * die Figuren so, dass keine je ein Feld dieses Wegs bedroht, auch nicht durch
 * andere hindurch; sie bedrohen die Abkürzungen daneben. Von neun
 * Aufstellungen gilt die beste (kern, bewerten).
 *
 * Gerechnet wird in festen Schritten (TAKT_MS), nur mit Grundrechenarten:
 * dieselbe Saat und dieselben Tipps geben auf jedem Gerät denselben Lauf. Alle
 * drei Schritte (33 ms) liegt eine Probe in der Aufzeichnung (geist.js): a und
 * b, wo er ist (Spalte und Reihe mal 100), c der Tipp der drei Schritte davor
 * (1 + Sprung × 3 + Schritt, null ohne Tipp), dazu 64 nach dem Ende. Beim
 * Zuschauen springt er mit denselben Tipps Schritt für Schritt neu.
 *
 * Das Bild ist WebGL 2 ohne fremde Bibliothek: Die Figuren entstehen beim
 * Laden aus Drehkörpern und Schläuchen, der Marmor und die Wolken aus einem
 * einmal gerechneten Rauschen. Das ganze Brett ist ein einziger Aufruf; die
 * Platten kippen, fallen und steigen auf der Grafikkarte. Im Marmor spiegeln
 * sich die Figuren (Schablone), ihre Schatten liegen auf dem Brett. Fehlt
 * WebGL 2, malt ein einfacheres Bild dasselbe Brett in 2D (bildZweid).
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "roesselsprung") return;

  const host = document.querySelector("#rsp-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur das Brett. Staub, Funken und Riesen nehmen eigene Zahlen.
  const zufall = window.LernappZufall?.fuer?.("knightRun") || {
    fest: false, neu() {}, zahl: Math.random,
  };

