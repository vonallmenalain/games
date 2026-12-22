// Motte: Der eingebaute Pilot fliegt nah am Höhenfeuer durch die Muster. Das
// Bild zeigt die Motte dicht am violetten oder grünen Feuer, rundherum ein
// volles Funkenmuster.
export default {
  bereit: () => Boolean(window.LernappMotte?.state?.S && window.LernappMotte.view.cssW > 0),
  spiele: () => {
    const H = window.LernappMotte;
    const st = H.state;
    // Eine feste Nacht, ohne die Hinweise für Neue.
    H.halte(7919);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.view.fest = true;
    H.autopilot({ lese: 40, mut: 110 });
    H.losGehts();
    st.neuling = false;
    st.hinweis = null;
    // Vorgespult bis kurz vor die Rosette; danach spielt er im Takt des Bildes.
    for (let n = 0; n < 40000 && !st.endet && st.S.ms < 28500; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Viele Funken zugleich, die Motte nah am Feuer.
  bildWenn: () => {
    const H = window.LernappMotte;
    const st = H.state;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__motSeit = window.__motSeit || performance.now();
    if ((performance.now() - window.__motSeit) / 1000 > 14) return true;
    const S = st.S, r = Math.hypot(S.x, S.y);
    return S.ms > 30500 && S.n >= 42 && r > 125 && r < 250 && Math.cos(st.schlag * 3.6) > 0.5;
  },
};
