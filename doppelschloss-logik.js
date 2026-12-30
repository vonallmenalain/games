/*
 * doppelschloss-logik.js – Schloss mit zwei Stockwerken: das Spiel ohne Bild.
 * Läuft im Browser und in Node (scripts/pruefen.mjs): kein document, kein
 * Zufall ausser dem aus der Saat. Was hier stehen muss: vier.js.
 */
(() => {
  "use strict";
  const K = window.LernappVierKern;

  const etappen = [
    { name: "Eins", symbol: "\u{1F388}", ziel: 4 },
    { name: "Zwei", symbol: "\u{1F381}", ziel: 6 },
    { name: "Drei", symbol: "\u2B50", ziel: 8 },
  ];
  const saetze = {};

  function plan({ etappe, saat, leute }) {
    return { etappe, saat, leute, ziel: leute.map((p) => etappen[etappe].ziel + (p.stufe ? 2 : 0)) };
  }
  const neu = (p) => ({ z: p.saat, zahl: [0, 0, 0, 0], zieh: [0, 0, 0, 0], voll: 0 });
  function ereignis(p, w, platz, art) {
    if (art === "tipp" && w.zahl[platz] < p.ziel[platz]) { w.zahl[platz] += 1; K.effekt(w, "puff", platz); }
  }
  function schritt(p, w, ein, dt) {
    for (let i = 0; i < 4; i += 1) w.zieh[i] = ein[i] ? 1 : 0;
    const fertig = w.zahl.every((x, i) => x >= p.ziel[i]);
    w.voll = fertig && w.zieh.every(Boolean) ? w.voll + dt : 0;
    if (w.voll > 0.8 && !w.ende) w.ende = { sterne: w.t < 30000 ? 3 : w.t < 60000 ? 2 : 1, punkte: Math.round(w.t / 1000), warte: 900 };
  }
  function computer(p, w, platz, merk, dt) {
    merk.uhr = (merk.uhr || 0) + dt;
    if (w.zahl[platz] < p.ziel[platz]) {
      if (merk.uhr < 0.5) return { s: 0 };
      merk.uhr = 0;
      return { s: 0, e: [["tipp"]] };
    }
    return { s: 1 };
  }

  window.LernappVierLogik = { id: "doppelschloss", titel: "Schloss mit zwei Stockwerken", seite: "doppelschloss", etappen, saetze, plan, neu, schritt, ereignis, computer };
})();
