// Schlafwandler: Der eingebaute Pilot tippt einen festen Weg, vorgespult bis auf die
// Dächer nach der Abendgesellschaft. Das Bild quer: Er geht über eine Store, vor ihm
// schläft der Kater, dahinter droht die Grossmutter mit dem Pantoffel. Hochkant sieht
// man bis in die Gasse, wo das Nachttram fährt, und der Mond schmunzelt.
export default {
  bereit: () => Boolean(window.LernappSchlafwandler?.bereit?.() && window.LernappSchlafwandler.view.cssW > 0),
  spiele: async () => {
    const L = window.LernappSchlafwandler, st = L.state;
    await L.warte();
    L.halte(11);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    L.autopilot("vorfuehrung");
    L.losGehts();
    // Vorgespult ohne Ton und Bild, bis kurz vor den Augenblick
    st.stumm = true;
    for (let n = 0; n < 30000 && st.S.x < (L.view.quer ? 90 : 107) && !st.endet; n += 1) L.takt(1 / 60);
    st.stumm = false;
    st.punkte = -1;
    L.anfang(st.S);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 900,
  // Bis zum Augenblick wird Schritt für Schritt gerechnet, dann steht das Bild
  // still, bis es aufgenommen ist.
  bildWenn: () => {
    const L = window.LernappSchlafwandler, st = L.state;
    if (window.__slwSteht) return true;
    // Auch das schon bestellte nächste Bild soll nicht mehr weiterrechnen.
    const id = window.requestAnimationFrame(() => {});
    for (let i = id - 6; i <= id; i += 1) window.cancelAnimationFrame(i);
    window.requestAnimationFrame = () => 0;
    const ziel = L.view.quer ? 107.55 : 124.8;
    for (let n = 0; n < 9000 && !st.endet && st.S.x < ziel; n += 1) L.takt(1 / 60);
    L.zeichnen();
    window.__slwSteht = true;
    return true;
  },
};
