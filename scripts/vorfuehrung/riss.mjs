// Riss: Der eingebaute Pilot drückt, vor der Kurierin reisst die Welt auf, und
// sie fährt durch die nächste an der Wand vorbei. Das Bild zeigt einen weit
// offenen Riss in der Eisstadt: Dahinter liegt der warme Dschungel, ohne ein
// einziges Hindernis, und gleich danach steht schon die nächste Wand.
export default {
  bereit: () => Boolean(window.LernappRiss?.bereit?.() && window.LernappRiss.state?.S && window.LernappRiss.L.W > 0),
  spiele: async () => {
    const G = window.LernappRiss;
    const st = G.state;
    // Eine feste Strecke, und die ersten vier Welten im Speicher.
    G.halte(11);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    await Promise.all([0, 1, 2, 3].map((n) => G.ladeWelt(n)));
    G.autopilot({ guete: "perfekt", saat: 11, hand: 0.01, irrt: 0 });
    G.losGehts();
    // Vorgespult bis kurz vor das erste Tor: Der Film zeigt noch zwei Risse,
    // dann ist die Kurierin in der nächsten Welt.
    for (let n = 0; n < 6000 && !(st.S.nr > 8 && st.S.dinge.some((h) => h.tor && !h.durch && h.x - st.S.x < 11)) && !st.endet; n += 1) G.takt(1 / 60);
    G.zeichnen();
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 900,
  // Der Augenblick: ein weit offener Riss, die Kurierin mitten darin, und im
  // Bild steht schon das nächste Hindernis. Gesucht wird in einem frischen Lauf
  // in kleinen Schritten, dann steht das Bild still, bis es aufgenommen ist.
  bildWenn: () => {
    const G = window.LernappRiss;
    const st = G.state;
    if (window.__risSteht) return true;
    window.requestAnimationFrame = () => 0;
    G.halte(11);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    G.autopilot({ guete: "perfekt", saat: 11, hand: 0.01, irrt: 0 });
    G.losGehts();
    for (let n = 0; n < 9000 && !st.endet; n += 1) {
      G.takt(1 / 120);
      const S = st.S;
      const r = S.riss;
      if (r && !S.welt && S.nrRiss >= 3 && r.zu < 0 && r.e - r.s > 2.9 && S.x - r.s > 1.3 && r.e - S.x > 0.9 && st.zeit - st.poseSeit > 0.1 && S.dinge.some((h) => !h.durch && h.x > r.e + 0.6 && h.x + h.w < S.x + 7.3)) break;
    }
    // Ohne den Satz vom Anfang: Das Bild zeigt das Spiel.
    for (const e of document.querySelectorAll(".ris-prompt, .ris-druck")) e.style.visibility = "hidden";
    G.zeichnen();
    window.__risSteht = true;
    return true;
  },
};
