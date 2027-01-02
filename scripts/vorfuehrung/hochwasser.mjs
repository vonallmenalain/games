// Hochwasser: Der eingebaute Pilot spielt eine feste Runde bis kurz vor den Augenblick,
// den das Bild zeigt. Die Flut ist da, die Wälle aus Sandsäcken halten sie von den
// Häusern fern, und beide Räder drehen in vollem Tempo.
export default {
  adresse: "?gl", // das neue Bild auch ohne Grafikkarte
  bereit: () => Boolean(window.LernappHochwasser?.bereit?.()),
  spiele: () => {
    const G = window.LernappHochwasser, st = G.state, saat = 14, tal = 1;
    window.__hwsDa = () => st.S.k === tal && st.S.phase === G.K.FLUT && st.S.t >= 5.5;
    G.bild().fest = true; // in voller Schärfe, auch wenn es langsam geht
    G.halte(saat);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    G.autopilot({ guete: "perfekt", saat: saat });
    G.losGehts();
    st.neuling = false;
    // Vorgespult bis kurz vor den Augenblick; danach läuft es im Takt des Bildes.
    st.stumm = true;
    for (let n = 0; n < 30000 && !(st.S.k === tal && st.S.wege.length > 2) && !st.endet; n += 1) G.takt(1 / 60);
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
    const G = window.LernappHochwasser, st = G.state;
    if (window.__hwsSteht) return true;
    // Auch das schon bestellte nächste Bild soll nicht mehr weiterrechnen.
    const id = window.requestAnimationFrame(() => {});
    for (let i = id - 6; i <= id; i += 1) window.cancelAnimationFrame(i);
    window.requestAnimationFrame = () => 0;
    for (let n = 0; n < 9000 && !st.endet && !window.__hwsDa(); n += 1) { G.takt(1 / 60); if (st.S.phase === G.K.FLUT && n % 15 === 0) G.zeichnen(); } // der Schaum entsteht beim Malen
    G.zeichnen();
    window.__hwsSteht = true;
    return true;
  },
};
