// Goliath: Der eingebaute Pilot steht zum zweiten Mal vor dem Titan, in der
// Nacht mit den Polarlichtern, und klettert. Das Bild zeigt den letzten Zug:
// Der Haken sitzt im Auge, und das Seil reisst den Kletterer hinauf.
export default {
  // Ohne Grafikkarte dauert jedes Bild lange: Bis alles geladen ist, wird keines gemalt.
  bereit: () => {
    const G = window.LernappGoliath;
    if (!G?.bereit?.() || !(G.view.cssW > 0)) return false;
    G.halt();
    return true;
  },
  stil: ".gol-name, .gol-zahl, .gol-rat, .gol-hin, .gol-prompt, .gol-weg, .gol-tempo { display: none !important; }",
  spiele: async () => {
    const G = window.LernappGoliath, st = G.state;
    for (let n = 0; n < 400 && !G.alles(); n += 1) await new Promise((r) => setTimeout(r, 25));
    G.halte(11);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    G.halt();
    G.losGehts();
    G.springe(3);
    G.autopilot({ guete: "fehlerlos", saat: 4, schwung: 0 });
    // Vorgespult bis mitten in den Aufstieg; danach läuft es im Takt des Bildes.
    for (let n = 0; n < 9000 && !(st.S.phase === "klettern" && st.S.y < -1500) && !st.endet; n += 1) {
      G.takt(1 / 60);
      if (n % 60 === 0) await new Promise((r) => setTimeout(r, 20)); // die Bilder der Nacht laden nach
    }
    G.weiter();
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 1200,
  guete: 82,
  // Bis zum Augenblick wird Schritt für Schritt gerechnet, dann steht das Bild still.
  bildWenn: () => {
    const G = window.LernappGoliath, st = G.state, S = st.S;
    if (window.__golSteht) return true;
    G.halt();
    for (let n = 0; n < 3000 && !st.endet && !(S.phase === "klettern" && S.zust === "seil" && S.ziel?.kern === 4 && S.zugZeit > 14); n += 1) G.takt(1 / 120);
    if (!G.alles() || !G.TX.has(G.view.hoch ? "himmel-titan2-hoch" : "himmel-titan2-quer")) return false; // die Nacht lädt noch
    G.scharf(2);
    G.zeichnen();
    G.fertigMalen();
    window.__golSteht = true;
    return true;
  },
};
