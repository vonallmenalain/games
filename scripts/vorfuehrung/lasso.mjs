// Lasso: Der eingebaute Pilot spielt eine feste Runde bis kurz vor den Augenblick,
// den das Bild zeigt: der Canyon, die Schlinge fast zu um lauter Pferde, Schafe und
// eine Kuh – und gleich daneben zwei Stiere, der eine rennt schon los.
export default {
  bereit: () => Boolean(window.LernappLasso?.bereit?.()),
  spiele: () => {
    const G = window.LernappLasso, st = G.state, saat = 1030;
    G.halte(saat);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    G.autopilot({ guete: "geuebt", saat });
    G.losGehts();
    st.neuling = false;
    // Vorgespult bis kurz vor den Augenblick; danach läuft es im Takt des Bildes.
    st.stumm = true;
    for (let n = 0; n < 30000 && st.S.tick < 2444 - 240 && !st.endet; n += 1) G.takt(1 / 60);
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
    const G = window.LernappLasso, st = G.state;
    if (window.__lasSteht) return true;
    // Auch das schon bestellte nächste Bild soll nicht mehr weiterrechnen.
    const id = window.requestAnimationFrame(() => {});
    for (let i = id - 6; i <= id; i += 1) window.cancelAnimationFrame(i);
    window.requestAnimationFrame = () => 0;
    for (let n = 0; n < 9000 && !st.endet && st.S.tick < 2444; n += 1) G.takt(1 / 60);
    G.zeichnen();
    window.__lasSteht = true;
    return true;
  },
};
