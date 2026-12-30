// Drehtür: Der eingebaute Pilot dreht einen festen Abend lang, bis alles
// zusammenkommt, kurz nach Mitternacht: Der Kofferwagen steckt in der Tür, der
// Dackel zieht an der Leine, und hinter ihm wartet die Braut.
export default {
  bereit: () => Boolean(window.LernappDrehtuer?.bereit?.() && window.LernappDrehtuer.L.W > 0),
  spiele: () => {
    const G = window.LernappDrehtuer, st = G.state, saat = 16;
    G.halte(saat);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    G.autopilot({ guete: "perfekt", saat });
    G.losGehts();
    // Vorgespult bis kurz vor den Augenblick; danach läuft es im Takt des Bildes.
    st.stumm = true;
    for (let n = 0; n < 30000 && st.S.tick < 7224 - 420 && !st.endet; n += 1) G.takt(1 / 60);
    st.stumm = false;
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 900,
  // Bis zum Augenblick wird Schritt für Schritt gerechnet, dann steht das Bild
  // still, bis es aufgenommen ist.
  bildWenn: () => {
    const G = window.LernappDrehtuer, st = G.state;
    if (window.__dtrSteht) return true;
    // Auch das schon bestellte nächste Bild soll nicht mehr weiterrechnen.
    const id = window.requestAnimationFrame(() => {});
    for (let i = id - 6; i <= id; i += 1) window.cancelAnimationFrame(i);
    window.requestAnimationFrame = () => 0;
    for (let n = 0; n < 9000 && !st.endet && st.S.tick < 7224; n += 1) G.takt(1 / 60);
    G.zeichnen();
    window.__dtrSteht = true;
    return true;
  },
};
