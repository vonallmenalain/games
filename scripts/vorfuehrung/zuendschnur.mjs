// Zündschnur: Der eingebaute Pilot legt die Schnur durch den dunklen
// Estrich, der Funke frisst sich hinterher. Das Bild zeigt den Funken, wie
// er eben ein Feuerwerk zündet: Funkenregen, warmes Licht auf Dielen und
// Kisten, lange Schatten, vorne die heile Schnur bis zum Ende.
export default {
  bereit: () => Boolean(window.LernappZuendschnur?.state?.S && window.LernappZuendschnur.view.cssW > 0),
  spiele: () => {
    const H = window.LernappZuendschnur;
    const st = H.state;
    // Ein fester Estrich.
    H.halte(20261217);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot(true);
    // Ohne den Hinweis für Neue: Das Bild zeigt das Spiel.
    st.neuling = false;
    H.losGehts();
    // Vorgespult bis kurz vor das erste Feuerwerk; danach spielt der Pilot
    // im Takt des Bildes.
    for (let n = 0; n < 40000 && st.S.maxY < 170 && !st.endet; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Das Feuerwerk brennt eben eine halbe Sekunde. Findet sich das nicht
  // bald, genügt irgendein Augenblick.
  bildWenn: () => {
    const st = window.LernappZuendschnur.state;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__zdsSeit = window.__zdsSeit || performance.now();
    if ((performance.now() - window.__zdsSeit) / 1000 > 12) return true;
    return [...st.feuerZeit.values()].some((t0) => st.zeit - t0 > 0.35 && st.zeit - t0 < 0.8);
  },
};
