// Schattentheater: Der eingebaute Pilot schiebt die Kerze, und der kleine
// Schattenmann geht über die Schatten auf dem Leintuch. Das Bild zeigt ihn
// kurz vor einer Lücke, deren Brücke gerade herangleitet – die Kerze unten
// auf dem Tisch, die Dinge davor als dunkle Umrisse.
export default {
  bereit: () => Boolean(window.LernappSchattentheater?.state?.S && window.LernappSchattentheater.view.cssW > 0),
  spiele: () => {
    const H = window.LernappSchattentheater;
    const st = H.state;
    // Ein fester Dachboden.
    H.halte(20261217);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot(true);
    // Ohne den Hinweis für Neue: Das Bild zeigt das Gehen.
    st.neuling = false;
    H.losGehts();
    // Vorgespult wird bis zum sechsten Stück – dort beginnt die Aufnahme;
    // danach geht der Pilot im Takt des Bildes.
    for (let n = 0; n < 20000 && st.stueck < 6 && !st.endet; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Die nächste Lücke liegt kurz vor ihm. Findet sich das nicht bald,
  // genügt irgendein Moment im Gehen.
  bildWenn: () => {
    const H = window.LernappSchattentheater;
    const st = H.state;
    const S = st.S;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__sthSeit = window.__sthSeit || performance.now();
    if ((performance.now() - window.__sthSeit) / 1000 > 8) return true;
    const naechstes = S.W.stuecke[st.stueck];
    if (!naechstes || naechstes.art === "frei") return false;
    const vor = naechstes.a - S.x;
    return vor > 0.8 && vor < 2.2;
  },
};
