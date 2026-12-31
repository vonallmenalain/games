// Rückstoss: Der eingebaute Pilot spielt eine feste Runde bis kurz vor den Augenblick,
// den das Bild zeigt: Über dem Dorffest hat sie eben drei Ballone auf einer Linie getroffen und
// schiesst hoch hinauf, unter ihr steht der Ring aus Rauch, oben leuchtet schon das nächste Paar.
export default {
  bereit: () => Boolean(window.LernappRueckstoss?.bereit?.()),
  spiele: () => {
    const G = window.LernappRueckstoss, st = G.state, saat = 129;
    G.halte(saat);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    G.autopilot({ guete: "perfekt", saat });
    G.losGehts();
    st.neuling = false;
    // Vorgespult bis kurz vor den Augenblick; danach läuft es im Takt des Bildes.
    st.stumm = true;
    for (let n = 0; n < 30000 && st.S.tick < 123 - 110 && !st.endet; n += 1) G.takt(1 / 60);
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
    const G = window.LernappRueckstoss, st = G.state;
    if (window.__rksSteht) return true;
    // Auch das schon bestellte nächste Bild soll nicht mehr weiterrechnen.
    const id = window.requestAnimationFrame(() => {});
    for (let i = id - 6; i <= id; i += 1) window.cancelAnimationFrame(i);
    window.requestAnimationFrame = () => 0;
    // Das letzte Stück wird mitgezeichnet: Die Feuerstrahlen verblassen im Takt der Bilder.
    for (let n = 0; n < 9000 && !st.endet && st.S.tick < 123; n += 1) { G.takt(1 / 60); if (st.S.tick > 85) G.zeichnen(); }
    G.zeichnen();
    window.__rksSteht = true;
    return true;
  },
};
