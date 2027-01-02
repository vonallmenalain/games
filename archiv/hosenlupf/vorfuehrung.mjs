// Hosenlupf: Der eingebaute Schwinger steht im Schlussgang im Abendrot. Der
// Film zeigt zwei, drei Gänge mit Griff, Wurf und Fall ins Sägemehl; das Bild
// den jungen Muni kopfüber in der Luft, das ganze Rund auf den Beinen.
export default {
  bereit: () => Boolean(window.LernappHosenlupf?.state?.S && window.LernappHosenlupf.view.cssW > 0),
  spiele: () => {
    const H = window.LernappHosenlupf;
    const st = H.state;
    // Ein fester Fahrplan.
    H.halte(20261222);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    // Ohne die Hinweise für Neue: Das Bild zeigt das Schwingen.
    st.neuling = false;
    document.querySelector(".hos-haende")?.remove();
    H.autopilot(true);
    H.losGehts();
    // Vorgespult bis zum Bösen im Gewitter; danach schwingt er im Takt des Bildes.
    for (let n = 0; n < 9000 && st.S.gang < 7 && !st.endet; n += 1) { H.takt(1 / 60); if (n % 6 === 0) H.zeichnen(); }
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 900,
  // Der Augenblick: Der Muni fliegt, zuoberst im Bogen, mitten im Ring. Der
  // Lauf fängt dafür frisch an und wird ohne die Bilduhr gerechnet – so steht
  // auf jeder Maschine dasselbe Bild.
  bildWenn: () => {
    const H = window.LernappHosenlupf;
    const st = H.state;
    if (window.__hosSteht) return true;
    window.requestAnimationFrame = () => 0;
    H.halte(20261222);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    st.neuling = false;
    document.querySelector(".hos-haende")?.remove();
    H.autopilot(true);
    H.losGehts();
    for (let n = 0; n < 24000 && !st.endet; n += 1) {
      H.takt(1 / 120);
      if (n % 8 === 0) H.zeichnen();
      const E = st.S.er, I = st.S.ich;
      if (st.S.gang >= 8 && E.art.art === "muni" && E.flug && E.hv <= 0 && E.hy > 1.9 && Math.abs(I.hx + E.hx) < 2) break;
    }
    // Das Rund ist schon auf den Beinen.
    for (let i = 0; i < 4; i += 1) { st.jubel = 1; H.takt(1 / 240); }
    // Ein paar Bilder mehr: Bis der Blick ganz oben bei ihm ist.
    for (let i = 0; i < 60; i += 1) { st.jubel = 1; st.ich.blinzeln = 2; st.er.blinzeln = 2; H.zeichnen(); }
    window.__hosSteht = true;
    return true;
  },
};
