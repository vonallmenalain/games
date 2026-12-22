// Geisselchlöpfer: Der eingebaute Pilot steht auf dem Dorfplatz und schwingt
// die Geissel – Knall um Knall reisst der Nebel auf, dann steht der Wilde Mann
// da. Das Bild zeigt den Augenblick, in dem er die leuchtende Glocke trifft:
// der goldene Pinselzug quer übers Bild, die Druckwelle, dahinter Dorf und
// Mythen.
export default {
  bereit: () => Boolean(window.LernappGeisselchloepfer?.state?.S && window.LernappGeisselchloepfer.view.cssW > 0),
  spiele: () => {
    const H = window.LernappGeisselchloepfer, st = H.state;
    // Ein fester Fahrplan.
    H.halte(20260106);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    // Ohne die Hinweise für Neue: Das Bild zeigt das Chlöpfen.
    st.neuling = false;
    for (const a of ["paar", "maske", "schnell", "kinder", "mann", "wind", "nebel", "stern", "hund", "wie"]) st.angesagt.add(a);
    H.autopilot(true);
    H.losGehts();
    // Vorgespult bis kurz vor den Wilden Mann; danach schlägt der Pilot im Takt des Bildes.
    for (let n = 0; n < 6000 && st.S.ms < 34500 && !st.endet; n += 1) { H.takt(1 / 60); if (n % 30 === 0) H.zeichnen(); }
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 900,
  // Der Augenblick: eine Glocke, eben getroffen. Bis dahin wird in kleinen
  // Schritten gerechnet, dann steht das Bild still, bis es aufgenommen ist.
  bildWenn: () => {
    const H = window.LernappGeisselchloepfer, st = H.state;
    if (window.__geiSteht) return true;
    // Auch das schon bestellte nächste Bild soll nicht mehr weiterrechnen.
    const id = window.requestAnimationFrame(() => {});
    for (let i = id - 6; i <= id; i += 1) window.cancelAnimationFrame(i);
    window.requestAnimationFrame = () => 0;
    for (let n = 0; n < 6000 && !st.endet; n += 1) {
      const vor = st.S.mannPunkte;
      H.takt(1 / 120);
      // … und zwar eine der beiden seitlichen, dann steht die Geissel schräg im Bild.
      const M = st.S.mann;
      if (st.S.mannPunkte > vor && M?.i >= 1 && M.folge[M.i - 1] !== 2) { for (let i = 0; i < 5; i += 1) H.takt(1 / 120); break; }
    }
    H.zeichnen();
    window.__geiSteht = true;
    return true;
  },
};
