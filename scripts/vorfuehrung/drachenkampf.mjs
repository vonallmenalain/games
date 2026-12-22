// Drachenkampf: Der eingebaute Pilot fliegt mitten durchs Fest – fremde Schnüre
// reissen, ein Roter zielt, die eigene Schnur glüht rot über der Stadt.
export default {
  bereit: () => Boolean(window.LernappDrachenkampf?.state?.S && window.LernappDrachenkampf.view.cssW > 0),
  spiele: () => {
    const H = window.LernappDrachenkampf;
    const st = H.state;
    // Ein fester Himmel, ohne die Hinweise für Neue.
    H.halte(4711);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot(true);
    H.losGehts();
    st.neuling = false;
    st.hinweis = null;
    // Vorgespult; danach spielt er im Takt des Bildes.
    for (let n = 0; n < 40000 && !st.endet && st.S.ms < 26000; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Volle Fahrt, eben etwas gekappt, der Drachen hoch über den Dächern.
  bildWenn: () => {
    const H = window.LernappDrachenkampf;
    const st = H.state;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__draSeit = window.__draSeit || performance.now();
    if ((performance.now() - window.__draSeit) / 1000 > 16) return true;
    return st.schnitte.length > 0 && st.S.straff && st.y > 560 && st.y < 1000 && Math.abs(st.x) < 330;
  },
};
