// Wunderkerzen: Der eingebaute Pilot führt beide Kerzen über Mitternacht
// ins neue Jahr. Das Bild zeigt, worum es geht: zwei Figuren, zwei Hände, und am
// Himmel zerplatzen der Stern und das Herz, die sie eben gezeichnet haben.
export default {
  bereit: () => Boolean(window.LernappWunderkerzen?.state?.S && window.LernappWunderkerzen.view.cssW > 0),
  spiele: () => {
    const H = window.LernappWunderkerzen, st = H.state;
    // Ein fester Fahrplan.
    H.halte(1193);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    // Ohne die Hinweise für Neue: Das Bild zeigt das Spiel.
    st.neuling = false;
    for (const a of ["wechsel", "takt", "schaukel", "wander", "dunkel", "atem"]) st.angesagt.add(a);
    H.autopilot({ saat: 2, fehler: 0.04 });
    H.losGehts();
    // Vorgespult bis kurz vor den Augenblick; danach läuft es im Takt des Bildes.
    for (let n = 0; n < 9000 && st.S.ms < 70500 && !st.endet; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 900,
  // Der Augenblick: Stern und Herz stehen zugleich am Himmel.
  // Bis dahin wird in kleinen Schritten gerechnet, dann steht das Bild still,
  // bis es aufgenommen ist.
  bildWenn: () => {
    const H = window.LernappWunderkerzen, st = H.state;
    if (window.__wunSteht) return true;
    // Auch das schon bestellte nächste Bild soll nicht mehr weiterrechnen.
    const id = window.requestAnimationFrame(() => {});
    for (let i = id - 6; i <= id; i += 1) window.cancelAnimationFrame(i);
    window.requestAnimationFrame = () => 0;
    for (let n = 0; n < 9000 && !st.endet && st.S.ms < 75480; n += 1) H.takt(1 / 120);
    H.zeichnen();
    window.__wunSteht = true;
    return true;
  },
};
