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
    for (let n = 0; n < 6000 && st.S.ms < 3000 && !st.endet; n += 1) { L.takt(1 / 60); }
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 900,
  // Der Augenblick: Ein Backsteinhaus, ganz im Bild, unten getroffen, und
  // mindestens drei Stockwerke kommen auf einmal – ein Viertel Sekunde nach dem
  // Schlag. Gesucht wird der Reihe nach in ein paar festen Welten; dann steht
  // das Bild still, bis es aufgenommen ist.
  bildWenn: () => {
    const L = window.LernappAbbruchbirne;
    const st = L.state;
    if (window.__abbSteht) return true;
    window.requestAnimationFrame = () => 0;
    const passt = (e) => e.art === "bruch" && e.wie === "kugel" && e.m >= 3 && e.k <= 1 && e.H.art === "backstein"
      && e.H.x0 > L.cam.l + 3 && e.H.x1 < L.cam.l + L.view.breit - 0.4;
    for (let saat = 1; saat <= 14 && !window.__abbSteht; saat += 1) {
      L.halte(saat * 7919);
      document.querySelector(".cm-bar-left .cm-icon-again")?.click();
      st.hinweiseAus = true;
      L.autopilot(true);
      L.losGehts();
      for (let n = 0; n < 2400 && !st.endet && !window.__abbSteht; n += 1) {
        L.takt(1 / 60);
        if (st.S.f > 12 && st.S.ereignis.some(passt)) window.__abbSteht = true;
      }
    }
    for (let i = 0; i < 30; i += 1) L.takt(1 / 120);
    L.zeichnen();
    window.__abbSteht = true;
    return true;
  },
};
