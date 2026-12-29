// Schwarzes Loch: Der eingebaute Pilot fliegt einen festen Lauf bis zu den
// Zwillingssonnen. Das Bild zeigt den Augenblick, in dem er lange hält: Der
// Himmel wickelt sich um das Loch, daneben schlägt eine Flamme.
export default {
  bereit: () => Boolean(window.LernappSchwarzesLoch?.alles?.() && window.LernappSchwarzesLoch.view.cssW > 0),
  spiele: () => {
    const H = window.LernappSchwarzesLoch, st = H.state, hoch = !H.view.quer;
    // Ein fester Lauf; im Hochformat ein anderer, weil dort anderes im Bild liegt.
    const saat = hoch ? 4 : 8;
    H.halte(saat);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot({ guete: "koenner", saat });
    H.losGehts();
    st.neuling = false;
    // Vorgespult bis kurz vor den Augenblick; danach läuft es im Takt des Bildes.
    st.stumm = true;
    for (let n = 0; n < 30000 && st.S.tick < (hoch ? 3995 : 4601) - 420 && !st.endet; n += 1) H.takt(1 / 60);
    st.stumm = false;
    st.punkte = -1;
    H.anfang(st.S);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 900,
  // Bis zum Augenblick wird Schritt für Schritt gerechnet, dann steht das Bild
  // still, bis es aufgenommen ist.
  bildWenn: () => {
    const H = window.LernappSchwarzesLoch, st = H.state;
    if (window.__swlSteht) return true;
    // Auch das schon bestellte nächste Bild soll nicht mehr weiterrechnen.
    const id = window.requestAnimationFrame(() => {});
    for (let i = id - 6; i <= id; i += 1) window.cancelAnimationFrame(i);
    window.requestAnimationFrame = () => 0;
    const ziel = H.view.quer ? 4601 : 3995;
    for (let n = 0; n < 9000 && !st.endet && st.S.tick < ziel; n += 1) H.takt(1 / 60);
    H.zeichnen();
    window.__swlSteht = true;
    return true;
  },
};
