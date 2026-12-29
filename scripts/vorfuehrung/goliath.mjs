// Goliath: Der eingebaute Wächter steht zum zweiten Mal vor dem Titanen, in
// der Nacht mit den Polarlichtern. Das Bild zeigt den Augenblick, in dem eine
// Schulter zerspringt und er schon die nächste Kugel mit beiden Händen
// zurückstösst.
export default {
  // Ohne Grafikkarte dauert jedes Bild lange: Bis alles geladen ist, wird keines gemalt.
  bereit: () => {
    const G = window.LernappGoliath;
    if (!G?.bereit?.() || !(G.view.cssW > 0)) return false;
    G.halt();
    return true;
  },
  stil: ".gol-name, .gol-zahl { display: none !important; }",
  spiele: async () => {
    const G = window.LernappGoliath, st = G.state;
    for (let n = 0; n < 400 && !G.alles(); n += 1) await new Promise((r) => setTimeout(r, 25));
    // Ein fester Kampf; hoch und quer stehen die Kerne anders, darum je ein eigener Schritt.
    const [saat, bis] = G.view.hoch ? [23, 4574] : [50, 4077];
    G.halte(saat);
    G.autopilot({ guete: "fehlerlos", saat: 9 });
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    G.halt();
    G.losGehts();
    // Vorgespult bis kurz vor den Augenblick; danach läuft es im Takt des Bildes.
    for (let n = 0; n < 20000 && st.S.tick < bis - 330 && !st.endet; n += 1) {
      G.takt(1 / 60);
      if (n % 240 === 0) await new Promise((r) => setTimeout(r, 4)); // die Bilder der Nacht laden nach
    }
    window.__golBis = bis;
    G.weiter();
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 1200,
  guete: 82,
  // Bis zum Augenblick wird Schritt für Schritt gerechnet, dann steht das Bild still.
  bildWenn: () => {
    const G = window.LernappGoliath, st = G.state;
    if (window.__golSteht) return true;
    G.halt();
    for (let n = 0; n < 2000 && !st.endet && st.S.tick < window.__golBis; n += 1) G.takt(1 / 60);
    if (!G.alles() || !G.TX.has(G.view.hoch ? "himmel-titan2-hoch" : "himmel-titan2-quer")) return false; // die Nacht lädt noch
    G.scharf(2);
    G.zeichnen(0);
    G.fertigMalen();
    window.__golSteht = true;
    return true;
  },
};
