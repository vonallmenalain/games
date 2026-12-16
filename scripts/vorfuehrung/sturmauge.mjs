// Auge des Sturms: Der eingebaute Pilot kreist die Sturmschwalbe durch die
// Lücken der Wolkenringe – im Auge des Hurrikans, bei Nacht, mit Blitzen in
// der Wolkenwand.
export default {
  bereit: () => Boolean(window.LernappSturmauge?.state?.S && window.LernappSturmauge.view.cssW > 0),
  spiele: () => {
    const H = window.LernappSturmauge;
    const st = H.state;
    // Ein fester Sturm.
    H.halte(20261216);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot(true);
    H.losGehts();
    // Vorne kommen nur breite Tore. Vorgespult wird bis in die Muster
    // hinein – dort beginnt die Aufnahme; danach fliegt der Pilot im Takt
    // des Bildes.
    for (let n = 0; n < 20000 && st.S.uhr < 30 && !st.endet; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Ein Blitz zuckt draussen in der Wolkenwand, und die Schwalbe fliegt.
  // Findet sich das nicht bald, genügt irgendein Moment.
  bildWenn: () => {
    const H = window.LernappSturmauge;
    const st = H.state;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__stmSeit = window.__stmSeit || performance.now();
    if ((performance.now() - window.__stmSeit) / 1000 > 10) return true;
    return Boolean(st.blitz && st.zeit - st.blitz.t0 < 0.07 && st.blitz.r > H.K.SICHT && st.flug > 0.5);
  },
};
