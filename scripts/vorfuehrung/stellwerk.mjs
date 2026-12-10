// Stellwerk: Der eingebaute Pilot stellt jede Weiche für den Zug, der als
// nächster darüber fährt – auch zwischen zwei Zügen, die dicht hintereinander
// kommen. Aus beiden Tunneln, in alle vier Bahnhöfe.
export default {
  bereit: () => Boolean(window.LernappStellwerk?.state?.S && window.LernappStellwerk.view.cssW > 0),
  spiele: () => {
    const W = window.LernappStellwerk;
    const st = W.state;
    // Ein fester Fahrplan.
    W.halte(20261210);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    W.autopilot(true);
    W.losGehts();
    // Vorgespult bis zum zweiten Tunnel – dort beginnt die Aufnahme; danach
    // spielt der Pilot im Takt des Bildes.
    for (let n = 0; n < 20000 && st.S.stufe < 3 && !st.S.aus; n += 1) W.takt(1 / 60);
    for (let n = 0; n < 240 && !st.S.aus; n += 1) W.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Viele Züge zugleich auf der Anlage, einer aus dem zweiten Tunnel: So sieht
  // man, worum es geht. Findet sich das nicht bald, genügt irgendein Moment.
  bildWenn: () => {
    const W = window.LernappStellwerk;
    const st = W.state;
    if (st.phase !== "spiel" || st.S.aus) return false;
    window.__wkSeit = window.__wkSeit || performance.now();
    if ((performance.now() - window.__wkSeit) / 1000 > 10) return true;
    const draussen = st.S.fahrt.filter((z) => z.draussen && !z.gezaehlt);
    return draussen.length >= 4 && draussen.some((z) => z.tunnel === 1);
  },
};
