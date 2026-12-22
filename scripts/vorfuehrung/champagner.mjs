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
  // Das Standbild: im Spiegelsaal, das Tablett voll, ein Paar und ein Gast nah
  // im Bild. Der Saal steht fest, also wird bis dorthin vorgespult.
  bildWenn: () => {
    const H = window.LernappChampagner;
    const st = H.state;
    const passt = () => {
      const S = st.S;
      if (S.t < 22 || S.G.length < 6) return false;
      const nah = (arten, von, bis) => S.W.dinge.some((D) => arten.includes(D.art) && D.T - S.t > von && D.T - S.t < bis && Math.abs(H.kern.xVon(D, S.t) - S.x) < 1.6);
      return nah(["paar", "walzer"], 0.55, 1.0) && nah(["gast"], 0.4, 1.7);
    };
    for (let n = 0; n < 1500 && !st.endet && !passt(); n += 1) H.takt(1 / 60);
    H.zeichnen();
    // Und dort bleibt er stehen, bis das Bild gemacht ist.
    window.requestAnimationFrame = () => 0;
    return true;
  },
};
