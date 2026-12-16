// Pickel: Der eingebaute Pilot klettert die Eiswand hinauf, über das erste
// Rastband und den Eisfall dahinter. Das Bild zeigt das Murmeltier, wie es
// sich am eingehakten Pickel über eine Kante zieht, das Nordlicht darüber.
export default {
  bereit: () => Boolean(window.LernappPickel?.state?.S && window.LernappPickel.view.cssW > 0),
  spiele: () => {
    const H = window.LernappPickel;
    const st = H.state;
    // Eine feste Wand.
    H.halte(20261216);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot(true);
    // Ohne den Hinweis für Neue: Das Bild zeigt das Klettern.
    st.neuling = false;
    H.losGehts();
    // Vorgespult wird bis knapp unter das erste Rastband – dort beginnt die
    // Aufnahme; danach spielt der Pilot im Takt des Bildes.
    for (let n = 0; n < 20000 && st.S.hoch < 8 && !st.endet; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Eingehakt, und das Tier zieht sich gerade hinauf. Findet sich das nicht
  // bald, genügt irgendein Moment im Aufstieg.
  bildWenn: () => {
    const H = window.LernappPickel;
    const st = H.state;
    const S = st.S;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__pklSeit = window.__pklSeit || performance.now();
    if ((performance.now() - window.__pklSeit) / 1000 > 8) return true;
    return Boolean(S.haken) && S.vy > 1.2 && S.haken.y > S.y - 0.2 && S.hoch > 10.5;
  },
};
