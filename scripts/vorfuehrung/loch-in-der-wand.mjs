// Loch in der Wand: Der eingebaute Pilot spielt eine feste Runde bis kurz vor den Augenblick,
// den das Bild zeigt: Die Wand ist nah, das Loch ganz zu sehen, und ein Arm steht noch daneben.
export default {
  bereit: () => Boolean(window.LernappLochWand?.bereit?.()),
  spiele: () => {
    const G = window.LernappLochWand, st = G.state, saat = 7;
    G.halte(saat);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    G.autopilot({ guete: "geuebt", saat });
    if (st.autopilot) st.autopilot.fehler = 0;
    G.losGehts();
    st.neuling = false;
    // Vorgespult bis zur dritten Wand; danach läuft es im Takt des Bildes.
    st.stumm = true;
    for (let n = 0; n < 30000 && st.S.n < 3 && !st.endet; n += 1) G.takt(1 / 60);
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
    const G = window.LernappLochWand, st = G.state;
    if (window.__liwSteht) return true;
    // Auch das schon bestellte nächste Bild soll nicht mehr weiterrechnen.
    const id = window.requestAnimationFrame(() => {});
    for (let i = id - 6; i <= id; i += 1) window.cancelAnimationFrame(i);
    window.requestAnimationFrame = () => 0;
    // In der ersten Runde: alles gestellt bis auf das letzte Glied, die Wand über dem Helm.
    for (let n = 0; n < 9000 && !st.endet && !(st.S.n === 3 && st.S.wand.u > 0.001); n += 1) G.takt(1 / 60);
    const S = st.S, w = S.wand; st.autopilot = null;
    for (let i = 1; i < 4; i += 1) S.pose[i] = w.z[i];
    S.pose[0] = (w.z[0] + 1) % 5;
    for (let n = 0; n < 9000 && !S.aus && w.u < 0.47; n += 1) G.takt(1 / 60);
    G.zeichnen();
    window.__liwSteht = true;
    return true;
  },
};
