// Burgbelagerung: Der eingebaute Pilot verteidigt die Burg. Das Bild zeigt die
// Nachtseite: Der Belagerungsturm kippt nach hinten auf die eigenen Leute, der
// nächste Stein ist schon unterwegs.
export default {
  bereit: () => Boolean(window.LernappBurgbelagerung?.state?.S && window.LernappBurgbelagerung.view.cssW > 0),
  spiele: () => {
    const H = window.LernappBurgbelagerung;
    const st = H.state;
    // Eine feste Welt, in der der Pilot weit kommt.
    H.halte(3 * 7919);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot(true);
    // Ohne die Hinweise für Neue: Das Bild zeigt die Schlacht.
    st.neuling = false;
    H.losGehts();
    // Vorgespult bis kurz vor die Nachtseite; danach läuft alles im Takt des Bildes.
    for (let n = 0; n < 60000 && !st.endet; n += 1) {
      if (st.S.k >= 2 || (st.S.k === 1 && st.S.gruppe >= st.S.A.gruppen.length && st.S.feinde.length < 3)) break;
      H.takt(1 / 60);
      H.malTakt();
    }
  },
  vorlauf: 300,
  dauer: 12000,
  bild: 200,
  // Der Turm fällt: Das Spiel läuft von Hand bis zu diesem Augenblick und
  // bleibt stehen.
  bildWenn: () => {
    const H = window.LernappBurgbelagerung, st = H.state;
    window.requestAnimationFrame = () => 0;
    // Der zweite Turm der Nachtseite: Mit ihm kommen Schnecke, Hasen und Schildkröte.
    const gleich = () => st.S.k === 2 && st.S.feinde.length >= 9 && st.S.feinde.some((f) => f.art === "turm" && f.kipp > 0.7 && f.kipp < 1.1);
    for (let n = 0; n < 20000 && !st.endet && !gleich(); n += 1) { H.takt(1 / 120); H.malTakt(); }
    st.rubrik = null; st.wende = null;
    H.zeichnen();
    return true;
  },
};
