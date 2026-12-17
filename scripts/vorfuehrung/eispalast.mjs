// Eispalast: Der eingebaute Pilot wischt das Hermelin Gang um Gang durch den
// Gletscherpalast hinauf. Das Bild zeigt es mitten in einer Fahrt aufwärts,
// in der fünften Halle – dünnes Eis, Pfeilplatten, Zapfen und Kristalle
// ringsum, die Laternen im Eis.
export default {
  bereit: () => Boolean(window.LernappEispalast?.state?.S && window.LernappEispalast.view.cssW > 0),
  spiele: () => {
    const H = window.LernappEispalast;
    const st = H.state;
    // Ein fester Palast.
    H.halte(20261217);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot(true);
    st.neuling = false;
    H.losGehts();
    // Vorgespult bis in die fünfte Halle (die erste mit Pfeilplatten);
    // danach spielt der Pilot im Takt des Bildes.
    for (let n = 0; n < 40000 && st.S.halle < 5 && !st.endet; n += 1) H.takt(1 / 60);
    // Die Ansage der Halle ist vorbei.
    st.banner = null;
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Das Hermelin rutscht eben aufwärts, gut in der Mitte des Bildes. Findet
  // sich das nicht bald, genügt irgendeine Fahrt.
  bildWenn: () => {
    const H = window.LernappEispalast;
    const st = H.state;
    const S = st.S;
    if (st.phase !== "spiel" || st.endet || !S.bahn || st.banner) return false;
    window.__eipSeit = window.__eipSeit || performance.now();
    if ((performance.now() - window.__eipSeit) / 1000 > 12) return true;
    const b = S.bahn;
    return S.dir === 1 && b.i > 1 && b.i < b.pts.length - 2 && S.halle >= 5;
  },
};
