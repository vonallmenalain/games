// Stosszeit: Der eingebaute Pilot spielt eine feste Runde bis kurz vor den Augenblick,
// den das Bild zeigt: Feierabend, das Haus hat acht Stöcke, in den Zimmern geht
// das Licht an. Im Büro steigen sechs zusammen aus, und überall warten die Nächsten.
export default {
  bereit: () => Boolean(window.LernappStosszeit?.bereit?.()),
  spiele: () => {
    const G = window.LernappStosszeit, st = G.state, saat = 84;
    G.halte(saat);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    G.autopilot({ guete: "perfekt", saat });
    G.losGehts();
    st.neuling = false;
    // Vorgespult bis kurz vor den Augenblick; danach läuft es im Takt des Bildes.
    st.stumm = true;
    for (let n = 0; n < 30000 && st.S.tick < 3547 - 240 && !st.endet; n += 1) G.takt(1 / 60);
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
    const G = window.LernappStosszeit, st = G.state;
    if (window.__stzSteht) return true;
    // Auch das schon bestellte nächste Bild soll nicht mehr weiterrechnen.
    const id = window.requestAnimationFrame(() => {});
    for (let i = id - 6; i <= id; i += 1) window.cancelAnimationFrame(i);
    window.requestAnimationFrame = () => 0;
    for (let n = 0; n < 9000 && !st.endet && st.S.tick < 3547; n += 1) G.takt(1 / 60);
    // Die Lichter gehen Stock um Stock an, je Bild einer.
    for (let n = 0; n < 24; n += 1) G.zeichnen();
    window.__stzSteht = true;
    return true;
  },
};
