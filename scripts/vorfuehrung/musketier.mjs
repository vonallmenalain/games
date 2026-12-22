// Musketier: Der eingebaute Pilot ficht im Schlosshof gegen die Garde – links,
// rechts, Hauptmann, Mantelträger –, und jeder Treffer spritzt Farbe aufs
// Blatt. Das Bild zeigt einen Stich mit der Spitze vor der grossen Sonne, die
// Farbkleckse der letzten Gegner und die nächsten auf den Treppen.
export default {
  bereit: () => Boolean(window.LernappMusketier?.state?.S && window.LernappMusketier.view.cssW > 0),
  spiele: () => {
    const H = window.LernappMusketier;
    const st = H.state;
    // Ein fester Fahrplan.
    H.halte(20261223);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    // Ohne die Hinweise für Neue: Das Bild zeigt das Fechten.
    st.neuling = false;
    for (const a of ["h", "m", "w", "s", "l", "d"]) st.gezeigt.add(a);
    H.autopilot({ spaet: 35 });
    H.losGehts();
    // Vorgespult, bis ein Dutzend Gegner erledigt ist; danach ficht der Pilot
    // im Takt des Bildes.
    for (let n = 0; n < 6000 && st.S.gegner < 12 && !st.endet; n += 1) { H.takt(1 / 60); if (n % 6 === 0) H.zeichnen(); }
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 900,
  // Der Augenblick: ein Treffer an der Spitze, eben gelandet, mindestens vier
  // weitere Gegner im Bild. Bis dahin wird in kleinen Schritten gerechnet,
  // dann steht das Bild still, bis es aufgenommen ist.
  bildWenn: () => {
    const H = window.LernappMusketier;
    const st = H.state;
    if (window.__musSteht) return true;
    window.requestAnimationFrame = () => 0;
    for (let n = 0; n < 4000 && !st.endet; n += 1) {
      const vor = st.S.spitzen;
      H.takt(1 / 120);
      if (n % 8 === 0) H.zeichnen();
      const t = st.S.ms / 1000;
      const da = st.S.da.filter((f) => !f.weg && t > f.ab + 0.4 && f.nr === st.S.bogen);
      const f = st.flieger[st.flieger.length - 1];
      if (st.S.spitzen > vor && st.S.gegner >= 17 && f && (f.art === "g" || f.art === "h") && !f.los && da.length >= 4 && new Set(da.map((x) => x.seite)).size === 2) {
        for (let i = 0; i < 17; i += 1) H.takt(1 / 120);
        break;
      }
    }
    H.zeichnen();
    window.__musSteht = true;
    return true;
  },
};
