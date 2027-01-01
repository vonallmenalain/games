// Gruppenfoto: Der eingebaute Pilot spielt eine feste Runde bis kurz vor den Augenblick,
// den das Bild zeigt: Der Garten ist voll, die meisten lachen schon, aber das Baby weint,
// Luca schneidet eine Grimasse, und Onkel Paul muss gleich niesen.
export default {
  bereit: () => Boolean(window.LernappGruppenfoto?.bereit?.()),
  spiele: () => {
    const G = window.LernappGruppenfoto, st = G.state, saat = 48;
    G.halte(saat);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    G.autopilot({ guete: "perfekt", saat });
    G.losGehts();
    st.neuling = false;
    // Vorgespult bis kurz vor den Augenblick; danach läuft es im Takt des Bildes.
    st.stumm = true;
    for (let n = 0; n < 30000 && st.S.tick < 2828 - 240 && !st.endet; n += 1) G.takt(1 / 60);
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
    const G = window.LernappGruppenfoto, st = G.state;
    if (window.__gfoSteht) return true;
    // Auch das schon bestellte nächste Bild soll nicht mehr weiterrechnen.
    const id = window.requestAnimationFrame(() => {});
    for (let i = id - 6; i <= id; i += 1) window.cancelAnimationFrame(i);
    window.requestAnimationFrame = () => 0;
    for (let n = 0; n < 9000 && !st.endet && st.S.tick < 2828; n += 1) {
      G.takt(1 / 60);
      if (n % 6 === 0) G.zeichnen(); // Die Abzüge auf dem Stapel zeigen, was zuletzt gemalt war.
    }
    G.zeichnen();
    window.__gfoSteht = true;
    return true;
  },
};
