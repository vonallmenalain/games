// Trychler: Der eingebaute Pilot führt den Trychler durch eine feste Nacht,
// die Glocke schwingt am Riemen hinterher. Das Bild zeigt den Kirchplatz um
// Mitternacht: eben drei Irrlichter im selben Schwung vertrieben, die
// Klangwelle fährt durch den Schnee, die Maske lauert, und die Schnabelgeiss
// zielt schon.
export default {
  bereit: () => Boolean(window.LernappTrychler?.state?.S && window.LernappTrychler.view.cssW > 0),
  spiele: () => {
    const H = window.LernappTrychler;
    const st = H.state;
    // Der Holzschnitt in voller Feinheit, auch wo der Rechner ihn sonst gröber malt.
    H.guete(1);
    // Eine feste Nacht.
    H.halte(64);
    H.neu();
    H.autopilot(true);
    H.losGehts();
    // Vorgespult bis kurz nach Mitternacht – dort beginnt die Aufnahme; danach
    // spielt der Pilot im Takt des Bildes.
    for (let n = 0; n < 40000 && !st.endet && st.S.ms < 93500; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 1500,
  // Nur fürs Bild: vor bis zum schönsten Augenblick – und dort anhalten.
  bildWenn: () => {
    const H = window.LernappTrychler;
    const st = H.state;
    window.requestAnimationFrame = () => 0;
    for (let n = 0; n < 6000 && !st.endet && st.S.ms < 102300; n += 1) H.takt(1 / 60);
    H.zeichnen();
    return true;
  },
};
