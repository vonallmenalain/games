// Laternenanzünder: Der eingebaute Pilot fährt mit dem Velo durch die
// Altstadt und zündet Laterne um Laterne an, unter Schildern, Leinen und
// Girlanden durch. Das Bild zeigt ihn auf dem ersten Weihnachtsmarkt: unter
// dem Himmel aus Lichterketten, hinter ihm brennende Laternen, vor ihm die
// nächsten und am Ende der Christbaum mit dem Stern.
export default {
  bereit: () => Boolean(window.LernappLaternenanzuender?.state?.S && window.LernappLaternenanzuender.view.cssW > 0),
  spiele: () => {
    const H = window.LernappLaternenanzuender;
    const st = H.state;
    // Eine feste Gasse.
    H.halte(20261217);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot(true);
    // Ohne den Hinweis für Neue: Das Bild zeigt das Fahren.
    st.neuling = false;
    H.losGehts();
    // Vorgespult bis kurz vor den ersten Weihnachtsmarkt; danach fährt der
    // Pilot im Takt des Bildes.
    const markt = () => st.S.W.ab.find((a) => a.typ === "markt");
    for (let n = 0; n < 60000 && !st.endet; n += 1) {
      const A = markt();
      if (A && st.S.x > A.markt.c0 - 9) break;
      H.takt(1 / 60);
    }
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Er fährt unter den Lichterketten, und es brennen schon ein paar
  // Marktlaternen. Findet sich das nicht bald, genügt irgendein Augenblick.
  bildWenn: () => {
    const H = window.LernappLaternenanzuender;
    const st = H.state;
    const S = st.S;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__ltaSeit = window.__ltaSeit || performance.now();
    if ((performance.now() - window.__ltaSeit) / 1000 > 12) return true;
    const A = S.W.ab.find((a) => a.typ === "markt");
    return Boolean(A) && S.x > A.markt.c0 + 3 && S.x < A.markt.c0 + 9;
  },
};
