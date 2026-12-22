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
  // Das Standbild: Die Kugel hängt im Rand eines Lochs, der Ring glüht, voraus
  // die Klapptüren – der Moment, in dem man die Luft anhält. Gestellt wird er
  // auf dem Brett vor den Türen; danach läuft die Zeit zäh weiter.
  bildWenn: () => {
    const H = window.LernappKugellabyrinth;
    const st = H.state, S = st.S;
    if (st.phase !== "spiel" || st.endet) return true;
    if (!window.__kglGestellt) {
      window.__kglGestellt = true;
      const B = H.kern.brett(S.W, 4), l = B.loch.reduce((a, b) => (b.y > a.y ? b : a));
      H.autopilot(false);
      st.neuling = false; st.schilder.length = 0;
      S.x = l.x + (l.x < 0 ? 0.24 : -0.24); S.y = l.y - 0.95; S.z = l.h; S.vx = 0; S.vy = 1.9; S.vz = 0; S.k = 4; S.frei = false; S.flug = false;
      for (let n = 0; n < 90 && !(S.amRand > 0.13 && H.cam.nah > 0.75) && !st.endet; n += 1) { H.takt(1 / 60); H.zeichnen(1 / 60); }
    }
    return true;
  },
};
