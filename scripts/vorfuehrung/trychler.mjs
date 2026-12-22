// Trychler: Der eingebaute Pilot führt den Trychler durch eine feste Nacht
// (hinter ihm schwingt die Glocke). Das Bild zeigt den Kirchplatz um
// Mitternacht, eben als die Glocke mehrere Geister im selben Schwung
// vertreibt: die Klangwelle fährt durch Schnee und Häuser.
export default {
  bereit: () => Boolean(window.LernappTrychler?.state?.S && window.LernappTrychler.view.cssW > 0),
  spiele: () => {
    const H = window.LernappTrychler;
    const st = H.state;
    // Der Holzschnitt in voller Feinheit, auch wo der Rechner ihn sonst gröber malt.
    H.guete(1);
    // Eine feste Nacht.
    H.halte(20);
    H.neu();
    H.autopilot(true);
    H.losGehts();
    // Vorgespult bis kurz nach Mitternacht – dort beginnt die Aufnahme; danach
    // spielt der Pilot im Takt des Bildes.
    for (let n = 0; n < 40000 && !st.endet && st.S.ms < 91500; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 1500,
  // Drei Geister im selben Schwung – und genau dann bleibt das Bild stehen.
  bildWenn: () => {
    const H = window.LernappTrychler;
    const st = H.state;
    if (st.endet) return false;
    window.requestAnimationFrame = () => 0;
    for (let n = 0; n < 6000 && !st.endet; n += 1) {
      H.takt(1 / 60);
      if (st.S.ms > 93000 && st.S.ereignis.some((e) => e.art === "weg" && e.n >= 3) && Math.abs(st.S.x - 50) < 26 && Math.abs(st.S.y - 80) < 40) break;
    }
    // Ein Bruchteil später: Die Welle ist unterwegs, die Zahlen stehen da.
    for (let n = 0; n < 7; n += 1) H.takt(1 / 60);
    H.zeichnen();
    return true;
  },
};
