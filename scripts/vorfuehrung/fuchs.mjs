// Fuchs und Meute: Der eingebaute Pilot führt den Fuchs durch eine feste
// Nacht. Das Bild zeigt den Fuchs, wie er vom gefrorenen Bach ans Ufer rennt,
// der Windhund dicht hinter ihm, die andern von allen Seiten.
export default {
  bereit: () => Boolean(window.LernappFuchs?.state?.S && window.LernappFuchs.view.cssW > 0),
  spiele: () => {
    const L = window.LernappFuchs;
    const st = L.state;
    // Eine feste Nacht und darin ein fester Augenblick (ms Spielzeit).
    const [saat, wann] = window.__fuxMoment || [15, 90200];
    window.__fuxWann = wann;
    L.halte(saat);
    L.neu();
    // Ohne die Hinweise für Neue: Das Bild zeigt das Rennen.
    st.neuling = false;
    L.autopilot(true);
    L.losGehts();
    // Vorgespult bis kurz davor, ohne zu malen (die Spuren im Schnee merkt
    // sich das Spiel); danach läuft der Pilot im Takt des Bildes.
    for (let n = 0; n < 60000 && !st.endet && st.S.ms < wann - 350; n += 1) L.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 100,
  // Genau in dem Augenblick bleibt das Bild stehen.
  bildWenn: () => {
    const L = window.LernappFuchs;
    const st = L.state;
    if (st.S.ms < window.__fuxWann && !st.endet) return false;
    st.halt = 60;
    // Etwas näher heran: Im kleinen Bild soll man Fuchs und Hunde erkennen.
    L.cam.zoom = 1.3;
    return true;
  },
};
