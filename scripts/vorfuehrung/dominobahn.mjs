// Dominobahn: Der eingebaute Pilot hält eine Richtung wie ein Spieler (der
// Ring mit Pfeil läuft von selbst) und legt die Steine vor der fallenden
// Kette her, um Tassen und Bücher herum. Vor der ersten Lücke zwischen zwei Tischen
// wird der letzte Stein zum Rampenstein; die Kette kippt hinüber und läuft
// auf dem nächsten Tisch weiter.
export default {
  bereit: () => Boolean(window.LernappDominobahn?.state?.S && window.LernappDominobahn.view.cssW > 0),
  spiele: () => {
    const D = window.LernappDominobahn;
    const st = D.state;
    // Eine feste Welt.
    D.halte(20261211);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    D.autopilot(true);
    D.losGehts();
    // Vorgespult wird, bis der Stift kurz vor der ersten Lücke ist – dort
    // beginnt die Aufnahme; danach spielt der Pilot im Takt des Bildes.
    const W = st.S.W;
    D.kern.weltBis(W, 200);
    const b = W.baender.find((g) => g.art === "luecke");
    for (let n = 0; n < 20000 && st.S.py < b.e0 - 14 && !st.endet; n += 1) D.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Die Front ist eben über die Lücke gekippt: Rampenstein, Lücke und die
  // Kette auf beiden Tischen im Bild. Findet sich das nicht bald, genügt
  // irgendein Moment.
  bildWenn: () => {
    const D = window.LernappDominobahn;
    const st = D.state;
    const S = st.S;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__dbSeit = window.__dbSeit || performance.now();
    if ((performance.now() - window.__dbSeit) / 1000 > 12) return true;
    const b = S.W.baender.find((g) => g.art === "luecke");
    return D.kern.frontOrt(S).y > b.e1 + 1.5;
  },
};
