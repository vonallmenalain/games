// Riss: Der eingebaute Pilot schlitzt die Welt auf, fährt durch die andere und
// kippt mit einem Schnitt quer durchs Bild die ganze. Das Bild zeigt einen weit offenen Riss in der
// Eisstadt: dahinter liegt pixelgleich der warme Dschungel, darunter spiegelt
// der Boden beide.
export default {
  bereit: () => Boolean(window.LernappRiss?.bereit?.() && window.LernappRiss.state?.S && window.LernappRiss.L.W > 0),
  spiele: async () => {
    const G = window.LernappRiss;
    const st = G.state;
    // Eine feste Strecke, und die ersten vier Welten im Speicher.
    G.halte(11);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    await Promise.all([0, 1, 2, 3].map((n) => G.ladeWelt(n)));
    G.autopilot({ guete: "perfekt", saat: 11, kippt: 0.5 });
    G.losGehts();
    // Vorgespult bis kurz vor die erste Reihe: Der Film zeigt noch einen Riss,
    // dann kippt die Welt, und bald darauf noch einmal.
    for (let n = 0; n < 6000 && st.S.x < 34 && !st.endet; n += 1) G.takt(1 / 60);
    G.zeichnen();
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 900,
  // Der Augenblick: ein eben ganz offener Riss dicht vor der Kurierin, davor
  // eine Wand. Gesucht wird in einem frischen Lauf in kleinen Schritten, dann
  // steht das Bild still, bis es aufgenommen ist.
  bildWenn: () => {
    const G = window.LernappRiss;
    const st = G.state;
    if (window.__risSteht) return true;
    window.requestAnimationFrame = () => 0;
    G.halte(11);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    G.autopilot({ guete: "perfekt", saat: 11 });
    G.losGehts();
    for (let n = 0; n < 9000 && !st.endet; n += 1) {
      G.takt(1 / 120);
      const S = st.S;
      const r = S.riss;
      if (r && !S.welt && S.x > 9 && S.nrRiss >= 3 && r.L > 2 && S.tick - r.t0 >= 14 && Math.min(r.ax, r.bx) - S.x < 0.75) break;
    }
    // Ohne den Satz vom Anfang: Das Bild zeigt das Spiel.
    const satz = document.querySelector(".ris-prompt");
    if (satz) satz.style.visibility = "hidden";
    G.zeichnen();
    window.__risSteht = true;
    return true;
  },
};
