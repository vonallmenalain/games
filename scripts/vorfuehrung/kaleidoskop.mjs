// Kaleidoskop: Der eingebaute Pilot führt die goldene Perle, ihre
// Spiegelbilder ziehen mit – erst vier Perlen, während sich die Spiegel
// drehen, dann fällt das Glas in ein neues Muster, und es sind acht. Das
// Bild zeigt die acht Perlen zwischen den Spiegelscherben.
export default {
  bereit: () => Boolean(window.LernappKaleidoskop?.state?.S && window.LernappKaleidoskop.view.cssW > 0),
  spiele: function spiele() {
    window.__kalNeu = spiele;
    const H = window.LernappKaleidoskop;
    const st = H.state;
    // Eine feste Welt.
    H.halte(20261224);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot({ v: 19, takt: 3, luft: 17, denken: 170, lesen: 260 });
    // Ohne die Hinweise für Neue: Das Bild zeigt das Spiel.
    st.neuling = false;
    H.losGehts();
    // Vorgespult bis in die siebte Stufe (drehende Spiegel) – dort beginnt die Aufnahme; danach
    // spielt der Pilot im Takt des Bildes.
    for (let n = 0; n < 40000 && !st.endet && (st.S.n < 7 || st.S.lage !== "lauf"); n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 11000,
  bild: 300,
  // Acht Perlen, Spiegelscherben mittendrin. Dann steht die Zeit fast still,
  // und das Glas wird einmal in voller Schärfe gemalt.
  bildWenn: () => {
    const H = window.LernappKaleidoskop;
    const st = H.state;
    const S = st.S;
    if (window.__kalSteht) return performance.now() - window.__kalSteht > 600;
    const t = st.ot / 1000;
    const weit = Math.hypot(st.ox, st.oy);
    // Ist die Stufe schon vorbei (langsamer Rechner), beginnt die Vorführung neu.
    if (S.n > 8 || st.phase === "ende") { window.__kalNeu?.(); return false; }
    const da = S.st.G.some((G) => G.spiegel && t > G.t0 + 0.6 && t < G.t1 - 0.9);
    if (st.phase !== "spiel" || st.endet || S.lage !== "lauf" || S.n !== 8 || !da || weit < 80 || weit > 235) return false;
    window.__kalSteht = performance.now();
    st.halt = 60;
    const G = H.glas();
    G.innen = 0.38; G.aussen = 0.7; G.weich = 0.6;
    if (G.stufe) { G.stufe.fest = 2; G.messen(); }
    return false;
  },
};
