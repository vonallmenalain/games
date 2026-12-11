// Feuerwerker: Der eingebaute Pilot schiesst über dem See jede Rakete im
// Takt in ihren Ring – drei Rohre, Ringe mit brennender Zündschnur, und über
// der Altstadt geht ein Bouquet nach dem anderen auf.
export default {
  bereit: () => Boolean(window.LernappFeuerwerker?.state?.S && window.LernappFeuerwerker.view.cssW > 0),
  spiele: () => {
    const H = window.LernappFeuerwerker;
    const st = H.state;
    // Eine feste Show.
    H.halte(20261211);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot(true);
    H.losGehts();
    // Vorne schiesst nur ein Rohr. Vorgespult wird, bis alle drei schiessen
    // – dort beginnt die Aufnahme; danach läuft der Pilot im Takt des Bildes.
    for (let n = 0; n < 20000 && st.S.gezeigt < 24 && !st.endet; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Ein Bouquet ist eben aufgegangen, und daneben warten zwei Ringe mit
  // brennender Zündschnur: So sieht man beides, worum es geht. Findet sich
  // das nicht bald, genügt irgendein Moment.
  bildWenn: () => {
    const H = window.LernappFeuerwerker;
    const st = H.state;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__fwSeit = window.__fwSeit || performance.now();
    if ((performance.now() - window.__fwSeit) / 1000 > 12) return true;
    const S = st.S;
    const offen = S.W.ringe.filter((r, i) => S.da[i] && !r.schuesse.every((s) => s.erledigt)).length;
    return offen >= 2 && st.bouquets.some((b) => !b.zier && st.zeit - b.t0 > 0.22 && st.zeit - b.t0 < 0.4 && b.gross >= 1);
  },
};
