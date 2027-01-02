// Pendler in Tokio: Der eingebaute Pilot spielt eine feste Runde bis kurz vor den Augenblick,
// den das Bild zeigt: Feierabend, der Zug steht offen, und die weissen Handschuhe schieben mitten
// im Gedränge aus Mänteln, Rollkoffern und gelben Schulmützen alles auf die Tür zu.
export default {
  bereit: () => Boolean(window.LernappPendler?.bereit?.()),
  spiele: () => {
    const G = window.LernappPendler, st = G.state, saat = 3;
    G.halte(saat);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    G.autopilot({ guete: "perfekt", saat });
    G.losGehts();
    st.neuling = false;
    // Vorgespult bis kurz vor den Augenblick; danach läuft es im Takt des Bildes.
    st.stumm = true;
    for (let n = 0; n < 30000 && st.S.tick < 5360 - 240 && !st.endet; n += 1) G.takt(1 / 60);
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
    const G = window.LernappPendler, st = G.state;
    if (window.__pndSteht) return true;
    // Auch das schon bestellte nächste Bild soll nicht mehr weiterrechnen.
    const id = window.requestAnimationFrame(() => {});
    for (let i = id - 6; i <= id; i += 1) window.cancelAnimationFrame(i);
    window.requestAnimationFrame = () => 0;
    for (let n = 0; n < 9000 && !st.endet && st.S.tick < 5350; n += 1) G.takt(1 / 60);
    // Nur die Zahlen dieses einen Stosses sollen zu sehen sein, nicht die vom vorigen.
    G.anfang(st.S);
    for (let n = 0; n < 9000 && !st.endet && st.S.tick < 5367; n += 1) G.takt(1 / 60);
    G.zeichnen();
    window.__pndSteht = true;
    return true;
  },
};
