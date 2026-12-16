// Tresor: Der eingebaute Pilot knackt Tresor um Tresor. Das Bild zeigt den
// Zeiger kurz vor einer leuchtenden Doppelkerbe auf dem Messingschloss, die
// zweite Kerbe schon zu sehen, im Licht der Taschenlampe.
export default {
  bereit: () => Boolean(window.LernappTresor?.state?.S && window.LernappTresor.view.cssW > 0),
  spiele: () => {
    const H = window.LernappTresor;
    const st = H.state;
    // Ein festes Schloss.
    H.halte(20261216);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot(true);
    // Ohne den Ring für Neue: Das Bild zeigt das Spiel.
    st.neuling = false;
    H.losGehts();
    // Vorgespult bis in den sechsten Tresor (den ersten mit Doppelkerbe);
    // danach spielt der Pilot im Takt des Bildes.
    for (let n = 0; n < 40000 && st.S.n < 6 && !st.endet; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Der Zeiger läuft eben auf die erste Kerbe einer Doppelkerbe zu. Findet
  // sich das nicht bald, genügt irgendein Augenblick mit Zeiger und Kerbe.
  bildWenn: () => {
    const H = window.LernappTresor;
    const st = H.state;
    const S = st.S;
    if (st.phase !== "spiel" || st.endet || !S.kerbe || S.offen > 0) return false;
    window.__trsSeit = window.__trsSeit || performance.now();
    const lage = H.kern.lage(S);
    if ((performance.now() - window.__trsSeit) / 1000 > 12) return lage > -0.08 && lage < -0.02;
    return S.kerbe.art === "doppel1" && lage > -0.07 && lage < -0.03;
  },
};
