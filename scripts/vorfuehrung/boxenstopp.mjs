// Boxenstopp: Der eingebaute Pilot führt die Box durch die ganze Nacht, ohne
// etwas zu vergessen (sonst wäre das Rennen vorbei). Das Bild zeigt den
// Augenblick im Morgenrot mit zwei Wagen: Am Traktor fliegt eben das geplatzte
// Rad weg, daneben wartet der Rennwagen.
// Das Bild in bilder/ ist noch aus der ersten Fassung (dort tobt der Bauer, und
// daneben tankt die Kuh): Es zeigt nichts, was es nicht mehr gibt.
export default {
  bereit: () => Boolean(window.LernappBoxenstopp?.alles?.() && window.LernappBoxenstopp.view.cssW > 0),
  spiele: () => {
    const H = window.LernappBoxenstopp, st = H.state;
    // Ein festes Rennen.
    H.halte(10);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot({ guete: "koenner", saat: 10, fehler: 0, tank: 0 });
    H.losGehts();
    st.neuling = false;
    // Vorgespult bis kurz vor den Augenblick; danach läuft es im Takt des Bildes.
    st.stumm = true;
    for (let n = 0; n < 30000 && st.S.tick < 9114 && !st.endet; n += 1) H.takt(1 / 60);
    st.stumm = false;
    H.abgleichen();
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 400,
  // Bis zum Augenblick wird Schritt für Schritt gerechnet, dann steht das Bild
  // still, bis es aufgenommen ist.
  bildWenn: () => {
    const H = window.LernappBoxenstopp, st = H.state;
    if (window.__bxsSteht) return true;
    // Auch das schon bestellte nächste Bild soll nicht mehr weiterrechnen.
    const id = window.requestAnimationFrame(() => {});
    for (let i = id - 6; i <= id; i += 1) window.cancelAnimationFrame(i);
    window.requestAnimationFrame = () => 0;
    for (let n = 0; n < 9000 && !st.endet && st.S.tick < 9298; n += 1) { H.takt(1 / 60); if (n % 10 === 0) H.zeichnen(); }
    st.ansage = null;
    H.zeichnen();
    window.__bxsSteht = true;
    return true;
  },
};
