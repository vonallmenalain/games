// Seilschaft: Der eingebaute Pilot klettert die Granitwand hinauf – einer
// hängt am Haken, der andere kreist am Seil und klinkt am nächsten ein; an
// jedem Edelweiss-Anker dreht er eine Extrarunde.
export default {
  bereit: () => Boolean(window.LernappSeilschaft?.state?.S && window.LernappSeilschaft.view.cssW > 0),
  spiele: () => {
    const H = window.LernappSeilschaft;
    const st = H.state;
    // Eine feste Wand.
    H.halte(20261216);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot(true);
    H.losGehts();
    // Die ersten Haken sind nur Haken. Vorgespult wird bis dorthin, wo
    // Felsnasen und Edelweiss kommen – dort beginnt die Aufnahme; danach
    // klettert der Pilot im Takt des Bildes.
    for (let n = 0; n < 20000 && st.S.k < 9 && !st.endet; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Der Schwingende fliegt seitlich hoch über dem Anker auf den leuchtenden
  // Haken zu, und im Bild liegt eine Felsnase oder ein Edelweiss. Findet
  // sich das nicht bald, genügt irgendein Moment im Flug.
  bildWenn: () => {
    const H = window.LernappSeilschaft;
    const st = H.state;
    if (st.phase !== "spiel" || st.endet || !st.S.laeuft) return false;
    window.__ssfSeit = window.__ssfSeit || performance.now();
    const gewartet = (performance.now() - window.__ssfSeit) / 1000;
    const S = st.S;
    const A = S.R.H[S.k];
    const bis = A.d * H.kern.wrap(A.beta - S.theta) - A.W;
    const flug = Math.sin(S.theta) > 0.1 && Math.abs(Math.cos(S.theta)) > 0.45 && bis > 0.2 && bis < 0.9;
    if (!flug) return false;
    if (gewartet > 12) return true;
    const blume = A.edel && !S.genommen.has(S.k);
    const fels = [S.k, S.k + 1, S.k + 2].some((i) => S.R.H[i]?.fels);
    return blume || fels;
  },
};
