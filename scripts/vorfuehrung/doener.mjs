// Döner: Der eingebaute Pilot führt den Imbiss durch eine Winternacht. Das
// Bild zeigt den Augenblick mit vollem Fenster: Tourist, Kurier, Taucher und Punk
// warten gut gelaunt, die Cocktailsauce läuft aufs volle Brot, auf dem Brett liegt
// eine halb geschälte Zwiebel. Wer die Miene wechselt, ist kurz doppelt zu sehen
// (Überblendung) – am gewählten Schritt wechselt niemand.
export default {
  bereit: () => Boolean(window.LernappDoener?.alles?.() && window.LernappDoener.view.cssW > 0),
  spiele: () => {
    const H = window.LernappDoener, st = H.state;
    // Ein fester Abend.
    H.halte(116);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    st.neuling = false;
    H.autopilot({ guete: "koenner", saat: 116 });
    H.losGehts();
    // Vorgespult bis kurz vor den Augenblick; danach läuft es im Takt des Bildes. So kurz, dass
    // auf der Strasse noch nichts vorbeifährt.
    st.stumm = true;
    for (let n = 0; n < 30000 && st.S.tick < 16660 && !st.endet; n += 1) H.takt(1 / 60);
    st.stumm = false;
    H.abgleichen();
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 400,
  // Bis zum Augenblick wird Schritt für Schritt gerechnet, dann steht das Bild
  // still, bis es aufgenommen ist.
  bildWenn: () => {
    const H = window.LernappDoener, st = H.state;
    if (window.__dnrSteht) return true;
    // Auch das schon bestellte nächste Bild soll nicht mehr weiterrechnen.
    const id = window.requestAnimationFrame(() => {});
    for (let i = id - 6; i <= id; i += 1) window.cancelAnimationFrame(i);
    window.requestAnimationFrame = () => 0;
    for (let n = 0; n < 9000 && !st.endet && st.S.tick < 16750; n += 1) { H.takt(1 / 60); if (n % 10 === 0) H.zeichnen(); }
    st.ansage = null;
    H.zeichnen();
    window.__dnrSteht = true;
    return true;
  },
};
