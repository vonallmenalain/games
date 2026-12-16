// Glühwurm: Der eingebaute Pilot fliegt über den nächtlichen Weiher und
// sammelt Lichter. Das Bild zeigt den Glühwurm mit seiner langen Leuchtspur,
// wie er gerade auf das nächste Licht zufliegt, der Mond im Wasser.
export default {
  bereit: () => Boolean(window.LernappGluehwurm?.state?.S && window.LernappGluehwurm.view.cssW > 0),
  spiele: () => {
    const H = window.LernappGluehwurm;
    const st = H.state;
    // Eine feste Nacht.
    H.halte(20261216);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot(true);
    // Ohne den Hinweis für Neue: Das Bild zeigt das Fliegen.
    st.neuling = false;
    H.losGehts();
    // Vorgespult wird bis zum zehnten Licht – dort beginnt die Aufnahme;
    // danach fliegt der Pilot im Takt des Bildes.
    for (let n = 0; n < 20000 && st.S.n < 10 && !st.endet; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Die Spur ist lang, und das nächste Licht ist nah. Findet sich das nicht
  // bald, genügt irgendein Moment im Flug.
  bildWenn: () => {
    const H = window.LernappGluehwurm;
    const st = H.state;
    const S = st.S;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__glwSeit = window.__glwSeit || performance.now();
    if ((performance.now() - window.__glwSeit) / 1000 > 8) return true;
    const L = H.kern.lichtBei(S.W, S.n);
    const d = Math.hypot(L.x - S.x, L.y - S.y);
    return S.n >= 11 && d < 0.3 && d > 0.12 && Math.hypot(S.x, S.y) < 0.75;
  },
};
