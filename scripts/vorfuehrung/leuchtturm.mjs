// Leuchtturm: Der eingebaute Pilot dreht den Turm, die Flamme fällt Luke um
// Luke durch die Sturmnacht hinunter. Das Bild zeigt sie mitten im Fall durch
// einen Schacht aus Eisengittern, über ihr die Wendeltreppe, unter ihr der
// nächste Boden mit Pfützen.
export default {
  bereit: () => Boolean(window.LernappLeuchtturm?.state?.S && window.LernappLeuchtturm.view.cssW > 0),
  spiele: () => {
    const H = window.LernappLeuchtturm;
    const st = H.state;
    // Ein fester Turm.
    H.halte(20261216);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot(true);
    // Ohne den Hinweis für Neue: Das Bild zeigt den Fall.
    st.neuling = false;
    H.losGehts();
    // Vorgespult bis kurz vor den ersten Schacht mit Pfützen daneben; danach
    // spielt der Pilot im Takt des Bildes.
    for (let n = 0; n < 40000 && st.S.stock < 14 && !st.endet; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Sie fällt eben durch eine Luke. Findet sich das nicht bald, genügt
  // irgendein Augenblick.
  bildWenn: () => {
    const H = window.LernappLeuchtturm;
    const st = H.state;
    const S = st.S;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__lhtSeit = window.__lhtSeit || performance.now();
    if ((performance.now() - window.__lhtSeit) / 1000 > 12) return true;
    return S.vy > 2 && S.y - S.f > -0.45 && S.y - S.f < -0.2;
  },
};
