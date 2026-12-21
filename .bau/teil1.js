/*
 * kaleidoskop.js – Kaleidoskop.
 * ---------------------------------------------------------------------------
 * Der Blick durch ein altes Messingrohr auf buntes, von hinten beleuchtetes
 * Glas. Darin leuchtet eine Perle – und mit ihr jedes ihrer Spiegelbilder,
 * genau gespiegelt an den Achsen des Kaleidoskops: erst eines, dann drei,
 * fünf, sieben. Jede Perle darf Edelsteine holen, keine darf eine Scherbe
 * berühren. Die Scherben aber kommen einzeln, quer durchs ganze Rund: Man
 * hat alle Sektoren zugleich im Blick und faltet sie im Kopf in den eigenen.
 *
 * Sind die Steine einer Stufe geholt, dreht sich das Rohr mit einem Klack:
 * Das Glas fällt in ein neues Muster, neue Farben, oft mehr Spiegel, und
 * eine neue Gefahr kommt dazu – immer zuerst allein (STUFEN im Kern).
 *
 * Punkte: Ein Stein zählt 10, wenn er sofort geholt wird, und fällt bis auf
 * 2 (der Ring um ihn), jede geschaffte Stufe 10 dazu. Wer lange keinen Stein
 * holt, dem geht das Licht hinter dem Glas aus.
 *
 * Steuerung: Der Finger liegt irgendwo (am besten unter dem Rund, er
 * verdeckt nichts) und zieht die Perle mit – relativ und ohne Verzögerung:
 * Im Bild steht sie immer schon dort, wo der Finger ist; der Kern liest sie
 * alle 33 ms genau so. Die Maus führt sie direkt, Pfeile und WASD gehen auch.
 *
 * Gerechnet wird in festen Schritten von 33 ms, im Takt der Aufzeichnung
 * (geist.js): a, b, wo die Perle ist (Einheiten), c geholte Steine mal 2,
 * dazu 1 nach dem Ende. Steine und Scherben kommen aus der Saat (zufall.js)
 * und der Zeit der Stufe. Beim Zuschauen rechnet der Kern aus beidem
 * denselben Lauf Schritt für Schritt noch einmal.
 *
 * Das Bild liegt in drei Leinwänden übereinander: hinten das Glas – ein
 * kleiner Shader (WebGL), der je Bildpunkt in den Sektor faltet und dort
 * vorgemaltes Glas liest; die Grafikkarte macht das auch auf dem Handy
 * nebenbei –, darüber der Messingring (einmal gemalt), zuvorderst Perlen,
 * Steine und Scherben (2D, nur kleine Bilder). Ohne WebGL steht hinten ein
 * gemaltes Muster, das sich als Ganzes dreht.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "kaleidoskop") return;

  const host = document.querySelector("#kal-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur die Welt – wo Steine liegen, wann welche Scherbe kommt.
  // Glitzer und das Muster im Glas nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("kaleidoscope") || {
    fest: false, neu() {}, zahl: Math.random,
  };

