// Kugellabyrinth: Der eingebaute Pilot lässt die Stahlkugel rollen – an den
// Löchern vorbei, über die Klapptüren, vom Federbolzen hinüber auf die
// Drehscheibe; hinter ihr klappen die Bretter in die Tiefe.
export default {
  bereit: () => Boolean(window.LernappKugellabyrinth?.state?.S && window.LernappKugellabyrinth.view.cssW > 0),
  spiele: () => {
    const H = window.LernappKugellabyrinth;
    const st = H.state;
    // Feste Bretter. Vorgespult wird bis kurz vor die Klapptüren, damit in
    // zehn Sekunden auch Federbolzen, Scheibe und Wippe vorkommen.
    H.halte(7919);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot(true);
    H.losGehts();
    for (let n = 0; n < 4000 && st.S.t < 10.4 && !st.endet; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Das Standbild: Die Kugel fliegt vom Bolzen über die Lücke, voraus dreht
  // sich die Scheibe. Findet sich das nicht bald, genügt irgendein Moment.
  bildWenn: () => {
    const H = window.LernappKugellabyrinth;
    const st = H.state;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__kglSeit = window.__kglSeit || performance.now();
    if ((performance.now() - window.__kglSeit) / 1000 > 16) return true;
    return Boolean(st.S.flug) && st.S.z > 0.75;
  },
};
