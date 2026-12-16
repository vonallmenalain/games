// Flohzirkus: Der eingebaute Pilot spannt die Fäden unter dem Floh – flach,
// wo es gerade hinaufgeht, schräg, wo er an einem Messer oder einer Kerze
// vorbei muss. Unter den Lichterketten des Zelts springt er mitten durch den
// Feuerreifen, «+30» steigt auf, und weiter oben wandert schon der nächste.
export default {
  bereit: () => Boolean(window.LernappFlohzirkus?.state?.S && window.LernappFlohzirkus.view.cssW > 0),
  spiele: () => {
    const H = window.LernappFlohzirkus;
    const st = H.state;
    // Ein festes Zelt.
    H.halte(20261220);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot(true);
    H.losGehts();
    // Manege und erste Messer sind ruhig. Vorgespult wird bis unter die
    // Lichterketten, kurz vor den dritten Feuerreifen – dort beginnt die
    // Aufnahme; danach spielt der Pilot im Takt des Bildes.
    for (let n = 0; n < 20000 && st.S.fy < 385 && !st.endet; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Er ist eben durch den Feuerreifen gesprungen: Reifen, Floh und «+30» im
  // Bild. Findet sich das nicht bald, genügt irgendein Moment.
  bildWenn: () => {
    const H = window.LernappFlohzirkus;
    const st = H.state;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__flzSeit = window.__flzSeit || performance.now();
    if ((performance.now() - window.__flzSeit) / 1000 > 12) return true;
    const s = st.schilder[st.schilder.length - 1];
    return Boolean(s) && st.S.reifen >= 3 && s.leben < s.max - 0.25 && s.leben > s.max - 0.6;
  },
};
