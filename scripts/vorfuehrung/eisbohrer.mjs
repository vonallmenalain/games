// Eisbohrer: Der eingebaute Pilot bohrt Schicht um Schicht durch den
// Gletscher, mehrere am Stück, wenn die Brocken weit genug weg sind. Das
// Bild zeigt den Bohrer mitten in einem Zug, über ihm das verrohrte Loch,
// unter ihm die nächsten Schichten mit ihren Felsbrocken.
export default {
  bereit: () => Boolean(window.LernappEisbohrer?.state?.S && window.LernappEisbohrer.view.cssW > 0),
  spiele: () => {
    const H = window.LernappEisbohrer;
    const st = H.state;
    // Ein fester Gletscher.
    H.halte(20261216);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot(true);
    // Ohne den Hinweis für Neue: Das Bild zeigt das Bohren.
    st.neuling = false;
    H.losGehts();
    // Vorgespult bis unter die erste Wasserader; danach spielt der Pilot im
    // Takt des Bildes.
    for (let n = 0; n < 40000 && st.S.fertig < 11 && !st.endet; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Er bohrt eben die zweite (oder weitere) Schicht eines Zugs. Findet sich
  // das nicht bald, genügt irgendein Augenblick.
  bildWenn: () => {
    const H = window.LernappEisbohrer;
    const st = H.state;
    const S = st.S;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__eboSeit = window.__eboSeit || performance.now();
    if ((performance.now() - window.__eboSeit) / 1000 > 12) return true;
    const s = H.kern.schicht(S, S.i);
    return S.kette >= 1 && S.halt && S.rast <= 0 && S.y - s.top > s.h * 0.4;
  },
};
