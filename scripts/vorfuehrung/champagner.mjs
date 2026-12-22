// Champagner: Der eingebaute Pilot trägt das Tablett durch den Spiegelsaal –
// zwischen Tanzpaaren hindurch, an erhobenen Händen vorbei; die Gläser
// rutschen und klirren, eines nach dem anderen geht weg, der Dackel quert.
export default {
  bereit: () => Boolean(window.LernappChampagner?.state?.S && window.LernappChampagner.view.cssW > 0),
  spiele: () => {
    const H = window.LernappChampagner;
    const st = H.state;
    // Ein fester Saal, ohne die Wörter für Neue.
    H.halte(20261222);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    st.neuling = false;
    H.autopilot(true);
    H.losGehts();
    // Vorgespult wird bis kurz vor den Spiegelsaal; danach spielt der Pilot
    // im Takt des Bildes.
    for (let n = 0; n < 20000 && st.S.t < 16.2 && !st.endet; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Das Standbild: im Spiegelsaal, das Tablett voll, ein Paar und ein Gast
  // nah im Bild. Findet sich das nicht bald, genügt irgendein Moment.
  bildWenn: () => {
    const H = window.LernappChampagner;
    const st = H.state, S = st.S;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__chaSeit = window.__chaSeit || performance.now();
    if ((performance.now() - window.__chaSeit) / 1000 > 16) return true;
    if (S.t < 22 || S.G.length < 5) return false;
    const nah = (a, von, bis) => S.W.dinge.some((D) => a.includes(D.art) && D.T - S.t > von && D.T - S.t < bis);
    return nah(["paar", "walzer"], 0.75, 1.2) && nah(["gast"], 0.35, 1.7);
  },
};
