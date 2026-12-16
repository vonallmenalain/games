// Leuchtturm: Der eingebaute Pilot dreht den Turm, das kleine Feuermonster
// fällt Luke um Luke durch die Sturmnacht hinunter. Das Bild zeigt es mitten
// im Hüpfer auf einem Boden, die Augen offen und froh – um es herum die
// Wendeltreppe, die Luken und Pfützen.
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
  // Es springt eben ab (froh: kein neues Stockwerk gerade, keine Pfütze
  // darunter, genug Zug, die Augen offen). Findet sich das nicht bald, genügt
  // irgendein Augenblick.
  bildWenn: () => {
    const H = window.LernappLeuchtturm;
    const st = H.state;
    const S = st.S;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__lhtSeit = window.__lhtSeit || performance.now();
    if ((performance.now() - window.__lhtSeit) / 1000 > 12) return true;
    const unter = H.kern.unter(H.kern.boden(S, S.f), S.alpha, S.ms / 1000);
    return S.vy < -0.7 && S.vy > -1.9 && S.kette === 0 && !S.glut && st.auf < 0.2 && st.blinzeln === 0
      && unter !== "nass" && H.zugAnteil(S) > 0.35;
  },
};
