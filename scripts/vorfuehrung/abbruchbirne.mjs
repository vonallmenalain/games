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
  // Der Augenblick: Ein vierstöckiges Backsteinhaus ist unten getroffen, und
  // alles kommt auf einmal herunter – eine Viertelsekunde nach dem Schlag. Die
  // erste Welt hat ihn nach elf Sekunden; die andere ist zur Sicherheit da.
  // Dann steht das Bild still, bis es aufgenommen ist.
  bildWenn: () => {
    const L = window.LernappAbbruchbirne;
    const st = L.state;
    if (window.__abbSteht) return true;
    window.requestAnimationFrame = () => 0;
    const passt = (e) => e.art === "bruch" && e.wie === "kugel" && e.m >= 3 && e.H.art === "backstein" && st.S.ms > 9000;
    for (const saat of [71271, 23757]) {
      L.halte(saat);
      document.querySelector(".cm-bar-left .cm-icon-again")?.click();
      st.hinweiseAus = true;
      L.autopilot(true);
      L.losGehts();
      // Je Aufruf höchstens ein Schritt des Kerns, sonst entginge das Ereignis.
      for (let n = 0; n < 1400 && !st.endet && !window.__abbSteht; n += 1) {
        L.takt(0.01);
        // Der Blick wandert nur beim Zeichnen mit.
        if (st.S.ms > 9500 && n % 10 === 0) L.zeichnen();
        if (st.S.ereignis.some(passt)) window.__abbSteht = true;
      }
      if (window.__abbSteht) break;
    }
    for (let i = 0; i < 30; i += 1) { L.takt(1 / 120); if (i % 6 === 0) L.zeichnen(); }
    L.zeichnen();
    window.__abbSteht = true;
    return true;
  },
};
