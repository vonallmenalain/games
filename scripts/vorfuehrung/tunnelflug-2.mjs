// Tunnelflug 2: Der eingebaute Pilot fliegt eine feste Strecke den Dschungelfluss
// entlang, bis das erste Tempeltor vor der Rakete steht und sie Schub gibt: links die Papageien,
// rechts die Wasserfälle, dahinter schon das nächste Tor.
export default {
  bereit: () => Boolean(window.LernappTunnelflug2?.bereit?.() && window.LernappTunnelflug2.L.W > 0),
  spiele: () => {
    const G = window.LernappTunnelflug2, saat = 3;
    G.state.festeGuete = true;
    G.halte(saat);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    G.autopilot({ guete: "perfekt", saat });
    G.losGehts();
  },
  vorlauf: 300,
  dauer: 12000,
  bild: 900,
  // Bis zum Augenblick wird Schritt für Schritt gerechnet, dann steht das Bild
  // still, bis es aufgenommen ist.
  bildWenn: () => {
    const G = window.LernappTunnelflug2, st = G.state;
    if (window.__tf2Steht) return true;
    G.stopLoop();
    for (let n = 0; n < 9000 && !st.endet && (st.S.s < 70 || G.RK.schub < 0.9); n += 1) G.takt(1 / 60);
    document.querySelector(".tf2-ort")?.remove();
    G.zeichnen();
    window.__tf2Steht = true;
    return true;
  },
};
