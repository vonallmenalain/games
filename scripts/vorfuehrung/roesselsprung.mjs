// Rösselsprung: Der eingebaute Pilot springt über das Marmorbrett, schlägt,
// was ungedeckt am Weg steht, und hinter ihm stürzen die Platten in die
// Wolken. Die Aufnahme beginnt kurz vor dem ersten Tor.
export default {
  bereit: () => Boolean(window.LernappRoesselsprung?.state?.S && window.LernappRoesselsprung.view.cssW > 0),
  spiele: () => {
    const R = window.LernappRoesselsprung;
    const st = R.state;
    // Ein festes Brett, scharf, auch wenn der Rechner für die Aufnahme
    // langsam zeichnet.
    R.halte(20261222);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    R.guete(Math.min(2, window.devicePixelRatio || 1));
    R.autopilot({ denk: 380 });
    R.losGehts();
    for (let n = 0; n < 20000 && st.S.hoch < 22 && !st.endet; n += 1) R.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Er fliegt, vor ihm steht eine grosse Figur mit glühenden Linien, und
  // eben zerspringt etwas – sonst irgendein Sprung.
  bildWenn: () => {
    const R = window.LernappRoesselsprung;
    const st = R.state;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__rspSeit = window.__rspSeit || performance.now();
    const S = st.S, z = S.zug;
    const spaet = (performance.now() - window.__rspSeit) / 1000 > 12;
    if (!z) return spaet;
    const k = R.kern.flug(S);
    if (k < 0.3 || k > 0.75) return false;
    const gross = S.W.figuren.some((f) => !f.weg && "tdlk".includes(f.art) && f.r > S.r + 2 && f.r < S.r + 8);
    return gross && (spaet || st.truemmer.some((q) => !q.sturz && st.zeit - q.t0 > 0.05 && st.zeit - q.t0 < 0.4));
  },
};
