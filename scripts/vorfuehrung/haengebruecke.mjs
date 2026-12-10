// Hängebrücke: Der eingebaute Pilot läuft über die morsche Brücke in den
// Morgennebel – Schritt um Schritt, über Löcher hinweg, und hinter ihm
// reisst sie.
export default {
  bereit: () => Boolean(window.LernappHaengebruecke?.state?.S && window.LernappHaengebruecke.view.cssW > 0),
  spiele: () => {
    const H = window.LernappHaengebruecke;
    const st = H.state;
    // Eine feste Brücke.
    H.halte(20261210);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot(true);
    H.losGehts();
    // Vorne liegen nur Löcher. Vorgespult wird, bis auch morsche Bretter
    // kommen – dort beginnt die Aufnahme; danach läuft der Pilot im Takt
    // des Bildes.
    for (let n = 0; n < 20000 && st.S.hoch < 60 && !st.endet; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Sie springt über ein Loch, und vorne liegt ein morsches Brett: So sieht
  // man beides, worum es geht. Findet sich das nicht bald, genügt irgendein
  // Moment.
  bildWenn: () => {
    const H = window.LernappHaengebruecke;
    const st = H.state;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__hbSeit = window.__hbSeit || performance.now();
    if ((performance.now() - window.__hbSeit) / 1000 > 12) return true;
    const S = st.S;
    const z = S.zug;
    if (!z || z.art !== 2 || H.kern.brett(S.B, z.von + 1) !== H.kern.LOCH) return false;
    const k = (S.uhr - z.t0) / z.dauer;
    if (k < 0.4 || k > 0.6) return false;
    for (let i = z.nach + 1; i <= z.nach + 4; i += 1) if (H.kern.brett(S.B, i) === H.kern.MORSCH) return true;
    return false;
  },
};
