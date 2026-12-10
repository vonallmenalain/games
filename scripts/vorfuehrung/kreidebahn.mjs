// Kreidebahn: Der eingebaute Pilot zeichnet die Linie vor dem Schlitten her,
// zieht vor jedem Zacken eine kleine Schanze hinauf, hebt die Kreide ab und
// setzt sie hinter dem Fels wieder an – der Schlitten fliegt über die Lücke.
export default {
  bereit: () => Boolean(window.LernappKreidebahn?.state?.S && window.LernappKreidebahn.view.cssW > 0),
  spiele: () => {
    const H = window.LernappKreidebahn;
    const st = H.state;
    // Eine feste Tafel.
    H.halte(20261210);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot({ springen: true });
    H.losGehts();
    // Die ersten Meter sind frei: Vorgespult wird bis kurz vor den ersten
    // Zacken – dort beginnt die Aufnahme; danach spielt der Pilot im Takt
    // des Bildes.
    for (let n = 0; n < 20000 && st.S.sx < 52 && !st.endet; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Er fliegt mitten über einem Zacken, hinter dem Fels zeichnet die Kreide
  // schon wieder, und der vorausgerechnete Bogen steht im Bild. Findet sich das nicht bald,
  // genügt irgendein Sprung.
  bildWenn: () => {
    const H = window.LernappKreidebahn;
    const st = H.state;
    const S = st.S;
    if (st.phase !== "spiel" || st.endet || S.auf) return false;
    window.__kbSeit = window.__kbSeit || performance.now();
    if ((performance.now() - window.__kbSeit) / 1000 > 12) return true;
    // Über dem Zacken – noch vor der Mitte: Bis das Bild entsteht, fliegt er
    // ein Stück weiter.
    const f = S.W.felsen.find((z) => z.art === "unten" && S.sx > z.x0 + 0.1 * (z.x1 - z.x0) && S.sx < z.x0 + 0.4 * (z.x1 - z.x0));
    return Boolean(f) && Boolean(st.bogen);
  },
};
