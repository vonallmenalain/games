// Abbruchbirne: Der eingebaute Pilot führt die Kugel durch die Altstadt –
// Riegelhaus, Backstein, Glashaus –, und wo sie trifft, sieht man in die
// Zimmer hinein. Das Bild zeigt den Augenblick, in dem ein hohes Haus unten
// getroffen ist und die oberen Stockwerke herunterkommen.
export default {
  bereit: () => Boolean(window.LernappAbbruchbirne?.state?.S && window.LernappAbbruchbirne.view.cssW > 0),
  spiele: () => {
    const L = window.LernappAbbruchbirne;
    const st = L.state;
    // Ein fester Fahrplan.
    L.halte(20261223);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    // Ohne die Hinweise für Neue: Das Bild zeigt den Abbruch.
    st.hinweiseAus = true;
    L.autopilot(true);
    L.losGehts();
    for (let n = 0; n < 6000 && st.S.ms < 3000 && !st.endet; n += 1) { L.takt(1 / 60); if (n % 6 === 0) L.zeichnen(); }
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 900,
  // Der Augenblick: Mindestens drei Stockwerke auf einmal, das Haus ganz im
  // Bild, ein Drittel Sekunde nach dem Schlag. Dann steht das Bild still, bis
  // es aufgenommen ist.
  bildWenn: () => {
    const L = window.LernappAbbruchbirne;
    const st = L.state;
    if (window.__abbSteht) return true;
    window.requestAnimationFrame = () => 0;
    for (let n = 0; n < 6000 && !st.endet; n += 1) {
      L.takt(1 / 120);
      if (n % 4 === 0) L.zeichnen();
      const e = st.S.ereignis.find((x) => x.art === "bruch" && x.wie === "kugel" && x.m >= 3 && x.H.art === "backstein" && x.k <= 1);
      if (e && e.H.x1 < L.cam.l + L.view.breit + 0.5 && st.S.f > 40) {
        for (let i = 0; i < 40; i += 1) { L.takt(1 / 120); if (i % 4 === 0) L.zeichnen(); }
        break;
      }
    }
    L.zeichnen();
    window.__abbSteht = true;
    return true;
  },
};
