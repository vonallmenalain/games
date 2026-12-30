// Stellwerk: Der eingebaute Pilot stellt jede Weiche für den Zug, der als
// nächster darüber fährt – auf einem Netz, das schon fast ganz gewachsen ist.
export default {
  bereit: () => Boolean(window.LernappStellwerk?.state?.S && window.LernappStellwerk.view.cssW > 0),
  spiele: () => {
    const W = window.LernappStellwerk;
    const st = W.state;
    // Ein festes Netz mit festem Fahrplan.
    W.halte(20261230);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    W.autopilot(true);
    W.losGehts();
    // Vorgespult bis zur neunten Weiche – dort beginnt die Aufnahme; danach
    // spielt der Pilot im Takt des Bildes.
    for (let n = 0; n < 20000 && st.S.offen < 9 && !st.S.aus; n += 1) W.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 2600,
  // Viele Züge zugleich unterwegs, keiner halb in einem Bahnhof. Findet sich
  // das nicht bald, genügt irgendein Moment.
  bildWenn: () => {
    const W = window.LernappStellwerk;
    const st = W.state;
    if (st.phase !== "spiel" || st.S.aus) return false;
    window.__wkSeit = window.__wkSeit || performance.now();
    if ((performance.now() - window.__wkSeit) / 1000 > 10) return true;
    return st.S.fahrt.filter((z) => !z.angekommen && z.dann >= 0).length >= 6 && st.S.fahrt.every((z) => z.dann >= 0);
  },
};
