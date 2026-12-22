// Drachenkampf: Der eingebaute Pilot fliegt mitten durchs Fest. Das Bild zeigt
// den Abend: Der Meisterdrachen zielt, ringsum reissen Schnüre.
export default {
  bereit: () => Boolean(window.LernappDrachenkampf?.state?.S && window.LernappDrachenkampf.view.cssW > 0),
  spiele: () => {
    const H = window.LernappDrachenkampf;
    const st = H.state;
    // Ein fester Himmel, ohne die Hinweise für Neue.
    H.halte(32);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot(true);
    H.losGehts();
    st.neuling = false;
    st.hinweis = null;
    // Vorgespult; danach spielt er im Takt des Bildes.
    for (let n = 0; n < 40000 && !st.endet && st.S.ms < 62500; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Der Meister gross im Bild, eben etwas gekappt, der eigene Drachen frei davor.
  bildWenn: () => {
    const H = window.LernappDrachenkampf;
    const st = H.state;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__draSeit = window.__draSeit || performance.now();
    if ((performance.now() - window.__draSeit) / 1000 > 16) return true;
    const m = st.S.fremde.find((e) => e.art === "meister");
    return Boolean(m) && m.zust === "zielt" && Math.abs(m.x) < 330 && Math.hypot(m.x - st.x, m.y - st.y) > 330
      && st.schnitte.length > 0 && st.S.straff && st.y > 520 && st.y < 1050 && Math.abs(st.x) < 340;
  },
};
