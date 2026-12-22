// Jahreszeiten: Der eingebaute Pilot rennt mit der Hirtin durch die Alpen.
// Das Bild zeigt den Moment, für den das Spiel da ist: Sie wechselt vor den
// Kühen auf Winter, und die Welle hat erst die halbe Welt verwandelt – um
// sie herum Mondnacht und Schnee, draussen noch der Sommertag mit der Herde.
export default {
  bereit: () => Boolean(window.LernappJahreszeiten?.state?.S && window.LernappJahreszeiten.view.cssW > 0),
  spiele: () => {
    const H = window.LernappJahreszeiten;
    const st = H.state;
    // Ein fester Weg.
    H.halte(20261222);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot(true);
    // Ohne die Hinweise für Neue: Das Bild zeigt das Rennen.
    st.neuling = false;
    st.runden = 99;
    H.losGehts();
    // Vorgespult bis kurz vor die ersten Kühe; danach rennt sie im Takt des
    // Bildes.
    H.kern.weltBis(st.S.W, 200);
    const herde = st.S.W.z.find((z) => z.art === "kuehe");
    for (let n = 0; n < 60000 && !st.endet && st.S.x < herde.x0 - 13; n += 1) { H.takt(1 / 60); H.vorratTakt(); }
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 60,
  // Die Welle in den Winter ist unterwegs und hat die Kühe noch nicht
  // erreicht: Dann steht das Bild still. Findet sich das nicht bald, genügt
  // irgendein Augenblick.
  bildWenn: () => {
    const H = window.LernappJahreszeiten;
    const st = H.state;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__jhzSeit = window.__jhzSeit || performance.now();
    if ((performance.now() - window.__jhzSeit) / 1000 > 12) return true;
    const herde = st.S.W.z.find((z) => z.art === "kuehe");
    if (!st.welle || !st.welle.nach || st.S.x > herde.x1 || herde.x0 - st.S.x > 5) return false;
    st.zeit = st.welle.t0 + 0.09;
    st.halt = 5;
    H.zeichnen();
    return true;
  },
};
