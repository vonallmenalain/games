// Dünnes Eis: Der eingebaute Fahrer folgt dem sicheren Weg über den
// nächtlichen See, holt die Laternen daneben, wenn nichts dazwischen liegt,
// und fädelt durch die Lochfelder – die Bruchkante immer hinter sich.
export default {
  bereit: () => Boolean(window.LernappDuennesEis?.welt?.lat?.length && window.LernappDuennesEis.view.cssW > 0),
  spiele: () => {
    const K = window.LernappDuennesEis;
    const st = K.state;
    // Scharf bleiben, auch wenn der Rechner für die Aufnahme langsam zeichnet.
    K.guete(1);
    // Ein fester See.
    K.halte(20261210);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    K.autopilot({});
    K.losGehts();
    // Vorgespult wird bis kurz vor das erste Lochfeld – dort beginnt die
    // Aufnahme; danach fährt der Fahrer im Takt des Bildes.
    K.weltBis(K.Z_FELD + 40);
    const wand = K.welt.fl.find((f) => f.wand)?.wand ?? K.Z_FELD;
    window.__diWand = wand;
    for (let n = 0; n < 40000 && st.lf.z < wand - 34 && st.schritt === "lauf"; n += 1) K.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Das Lochfeld liegt gut zehn Meter voraus, eine Laterne dazwischen oder
  // daneben: So sieht man, worum es geht. Findet sich das nicht bald,
  // genügt irgendein Moment.
  bildWenn: () => {
    const K = window.LernappDuennesEis;
    const st = K.state;
    if (st.phase !== "spiel" || st.schritt !== "lauf" || st.hinweis) return false;
    window.__diSeit = window.__diSeit || performance.now();
    if ((performance.now() - window.__diSeit) / 1000 > 12) return true;
    const vor = K.welt.fl.find((f) => f.wand && f.wand > st.lf.z + 9 && f.wand < st.lf.z + 15);
    const laterne = K.welt.lat.some((l) => !l.geholt && l.z > st.lf.z + 2 && l.z < st.lf.z + 12);
    return Boolean(vor) && laterne;
  },
};
