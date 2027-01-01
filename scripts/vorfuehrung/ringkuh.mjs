// Ringkuh: Der eingebaute Pilot spielt eine feste Runde bis kurz vor den Augenblick,
// den das Bild zeigt: Mitten in der Arena, vier Gegnerinnen zugleich, die eigene Kuh kontert die Schwere,
// eine trottet schon beleidigt davon, und das Publikum reisst die Arme hoch.
// Ändert sich am Kern etwas, läuft die Runde anders: dann einen neuen Augenblick suchen.
export default {
  bereit: () => Boolean(window.LernappRingkuh?.bereit?.()),
  spiele: () => {
    const G = window.LernappRingkuh, st = G.state, saat = 230;
    G.halte(saat);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    G.autopilot({ guete: "perfekt", saat });
    G.losGehts();
    st.neuling = false;
    // Vorgespult bis kurz vor den Augenblick; danach läuft es im Takt des Bildes.
    st.stumm = true;
    for (let n = 0; n < 30000 && st.S.tick < 3630 - 240 && !st.endet; n += 1) G.takt(1 / 60);
    st.stumm = false;
    st.punkte = -1;
    G.anfang(st.S);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 900,
  // Bis zum Augenblick wird Schritt für Schritt gerechnet, dann steht das Bild
  // still, bis es aufgenommen ist.
  bildWenn: () => {
    const G = window.LernappRingkuh, st = G.state;
    if (window.__rkuSteht) return true;
    // Auch das schon bestellte nächste Bild soll nicht mehr weiterrechnen.
    const id = window.requestAnimationFrame(() => {});
    for (let i = id - 6; i <= id; i += 1) window.cancelAnimationFrame(i);
    window.requestAnimationFrame = () => 0;
    for (let n = 0; n < 9000 && !st.endet && st.S.tick < 3630; n += 1) G.takt(1 / 60);
    G.zeichnen();
    window.__rkuSteht = true;
    return true;
  },
};
