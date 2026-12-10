// Drehwelt: Der eingebaute Pilot dreht die steinerne Kammer, bis die Murmel
// durch den leuchtenden Ausgang fällt – vorbei an Stacheln, während von
// hinten der Sand rieselt.
export default {
  bereit: () => Boolean(window.LernappDrehwelt?.state?.S && window.LernappDrehwelt.view.cssW > 0),
  spiele: () => {
    const D = window.LernappDrehwelt;
    const st = D.state;
    // Ein fester Lauf.
    D.halte(20261210);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    D.autopilot(true, 0.5);
    D.losGehts();
    // Die ersten Kammern sind ohne Stacheln. Vorgespult wird bis in die
    // sechste – dort beginnt die Aufnahme; danach spielt der Pilot im Takt
    // des Bildes.
    for (let n = 0; n < 20000 && !(st.S.nr >= 6 && st.S.phase === "ruhe") && !st.endet; n += 1) D.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Die Kammer mitten in der Drehung, die Murmel noch an ihrem Platz: So
  // sieht man, worum es geht. Findet sich das nicht bald, genügt irgendein
  // Moment.
  bildWenn: () => {
    const D = window.LernappDrehwelt;
    const st = D.state;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__dwSeit = window.__dwSeit || performance.now();
    if ((performance.now() - window.__dwSeit) / 1000 > 12) return true;
    const S = st.S;
    return S.phase === "dreh" && S.t > 0.4 && S.t < 0.6 && S.k.fallen > 0 && st.sand > 0.15;
  },
};
