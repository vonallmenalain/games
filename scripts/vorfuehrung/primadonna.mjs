// Primadonna: Der eingebaute Pilot singt «La donna è mobile» im Garten des
// Papiertheaters. Das Bild zeigt sie weit oben, den Rock ausgefahren, das Band
// der Stimme quer über die Bühne, und ein grosses Glas kurz vor dem Bersten.
export default {
  bereit: () => Boolean(window.LernappPrimadonna?.state?.S && window.LernappPrimadonna.view.cssW > 0),
  spiele: () => {
    const H = window.LernappPrimadonna, st = H.state;
    // Ein fester Fahrplan.
    H.halte(20261224);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.fertigMalen();
    // Ohne die Hinweise für Neue: Das Bild zeigt das Singen.
    st.neuling = false;
    for (const a of ["tabu", "punkt", "kohl", "rose", "lang", "atem"]) st.gesehen[a] = 9;
    H.autopilot(true);
    H.losGehts();
    // Vorgespult bis kurz vor Schluss der ersten Arie: Der Film zeigt den
    // Umbau und die zweite.
    for (let n = 0; n < 3000 && st.S.t < 13.2 && !st.endet; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 900,
  // Der Augenblick: ein grosses Glas hoch oben, drei Viertel voll Klang,
  // dahinter das nächste. Dann steht das Bild still, bis es aufgenommen ist.
  bildWenn: () => {
    const H = window.LernappPrimadonna, st = H.state;
    if (window.__priSteht) return true;
    window.requestAnimationFrame = () => 0;
    for (let n = 0; n < 9000 && !st.endet; n += 1) {
      H.takt(1 / 120);
      const S = st.S, g = S.da.find((o) => o.lang && !o.weg && o.k && o.e > 0.72);
      if (S.arie === 1 && g && g.y >= 77 && S.an && g.x > 2.4) break;
    }
    H.zeichnen();
    window.__priSteht = true;
    return true;
  },
};
