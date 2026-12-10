// Flipperturm: Der eingebaute Pilot fängt die Kugel auf dem gehobenen
// Flipper, lässt sie los und schlägt im rechten Moment – Etage um Etage
// durch die leuchtende Klappe hinauf.
export default {
  bereit: () => Boolean(window.LernappFlipperturm?.state?.S && window.LernappFlipperturm.view.cssW > 0),
  spiele: () => {
    const F = window.LernappFlipperturm;
    const st = F.state;
    // Ein fester Turm.
    F.halte(20261210);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    F.autopilot(true);
    F.losGehts();
    // Die ersten Etagen sind leer. Vorgespult wird bis zu den Messingstiften
    // – dort beginnt die Aufnahme; danach spielt der Pilot im Takt des Bildes.
    for (let n = 0; n < 20000 && st.S.hoch < F.K.STIFTE_AB + 1 && !st.endet; n += 1) F.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Die Kugel fliegt vom Flipper hinauf zur leuchtenden Klappe: So sieht man,
  // worum es geht. Findet sich das nicht bald, genügt irgendein Moment.
  bildWenn: () => {
    const F = window.LernappFlipperturm;
    const st = F.state;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__fuSeit = window.__fuSeit || performance.now();
    if ((performance.now() - window.__fuSeit) / 1000 > 12) return true;
    const b = st.S.b;
    const hoch = b.y - st.S.etage * F.K.ETAGE;
    return b.vy > 150 && hoch > 52 && hoch < 80;
  },
};
