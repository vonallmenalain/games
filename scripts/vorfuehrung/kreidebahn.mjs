// Kreidebahn: Der eingebaute Pilot zeichnet die Linie vor dem Schlitten her.
// Vor der ersten nassen Stelle (bei 100 m) steht das Schild «nass · 4 m», er
// holt Schwung, zeichnet eine Schanze, und der Schlitten fliegt über den nass
// gewischten Streifen, wo keine Kreide hält – hinter ihm landet er auf seiner
// eigenen Linie.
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
    // Vorgespult wird, bis das Schild vor der ersten nassen Stelle steht –
    // dort beginnt die Aufnahme; danach spielt der Pilot im Takt des Bildes.
    for (let n = 0; n < 20000 && st.S.sx < 72 && !st.endet; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Er fliegt über der nassen Stelle, noch vor ihrer Mitte, und der
  // vorausgerechnete Bogen zeigt, wo er landet. Findet sich das nicht bald,
  // genügt irgendein Sprung.
  bildWenn: () => {
    const H = window.LernappKreidebahn;
    const st = H.state;
    const S = st.S;
    if (st.phase !== "spiel" || st.endet || S.auf) return false;
    window.__kbSeit = window.__kbSeit || performance.now();
    if ((performance.now() - window.__kbSeit) / 1000 > 12) return true;
    const w = H.kern.nassVor(80);
    return S.sx > w.x0 + 0.1 && S.sx < w.x0 + 0.45 * w.lang && Boolean(st.bogen);
  },
};
