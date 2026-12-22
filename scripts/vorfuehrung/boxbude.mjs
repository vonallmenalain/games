// Boxbude: Der eingebaute Pilot boxt gegen den Bäckermeister und den
// Matrosen – weicht aus und kontert, solange einer offen steht. Das Bild
// zeigt den Treffer auf die Backe: Der Matrose verzieht das Gesicht, die
// Sterne spritzen, die eigene rote Faust steckt noch drin.
export default {
  bereit: () => Boolean(window.LernappBoxbude?.state?.S && window.LernappBoxbude.view.cssW > 0),
  spiele: () => {
    const H = window.LernappBoxbude;
    const st = H.state;
    // Ein fester Fahrplan.
    H.halte(20261224);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    // Ohne die Hinweise für Neue: Das Bild zeigt den Kampf.
    st.neuling = false;
    H.autopilot({ vor: 16 });
    H.losGehts();
    // Vorgespult, bis der Bäcker schon einiges eingesteckt hat; danach boxt
    // der Pilot im Takt des Bildes – K. o., Plakat, Matrose.
    for (let n = 0; n < 6000 && st.S.treffer < 6 && !st.endet; n += 1) { H.takt(1 / 60); if (n % 4 === 0) H.voraus(4); }
  },
  vorlauf: 300,
  dauer: 11000,
  bild: 900,
  // Der Augenblick: der zweite Treffer im Gesicht des Matrosen, die Faust
  // steckt drin. Bis dahin wird in kleinen Schritten gerechnet, dann steht
  // das Bild still, bis es aufgenommen ist.
  bildWenn: () => {
    const H = window.LernappBoxbude;
    const st = H.state;
    if (window.__boxSteht) return true;
    window.requestAnimationFrame = () => 0;
    let n0 = -1;
    for (let n = 0; n < 9000 && !st.endet; n += 1) {
      const vor = st.S.treffer;
      H.takt(1 / 120);
      if (st.S.G.art !== "m") continue;
      if (n0 < 0) n0 = vor;
      if (st.S.treffer > vor && st.S.treffer - n0 >= 2 && !H.eig.some((h) => h.bauch && st.zeit - h.t0 < 0.05)) {
        for (let i = 0; i < 9; i += 1) H.takt(1 / 120);
        break;
      }
    }
    H.zeichnen();
    window.__boxSteht = true;
    return true;
  },
};
