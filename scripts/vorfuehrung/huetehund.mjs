// Hütehund: Der eingebaute Pilot führt den Hund hinter der Herde her und
// treibt sie den Hang hinauf aufs Gatter zu – da kommt der Adler, kreist mit
// seinem Schatten über der Herde und nimmt das Schaf ganz aussen ins Auge.
// Der Ring um das Schaf zieht sich zusammen, der Adler schreit, und der Hund
// ist im letzten Augenblick zur Stelle; oben links zählt das Schild die Herde.
export default {
  bereit: () => Boolean(window.LernappHuetehund?.state?.S && window.LernappHuetehund.view.cssW > 0),
  spiele: () => {
    const H = window.LernappHuetehund;
    const st = H.state;
    // Eine feste Alp.
    H.halte(20261210);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot(true);
    H.losGehts();
    // Vorgespult wird bis hinter das vierte Gatter – dort kommt der Adler
    // zum ersten Mal, und dort beginnt die Aufnahme; danach spielt der Pilot
    // im Takt des Bildes.
    for (let n = 0; n < 20000 && st.S.gatter < 4 && !st.endet; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Der Adler hat sein Schaf im Auge, der Ring hat sich schon halb
  // zusammengezogen: So sieht man, worum es geht. Findet sich das nicht bald,
  // genügt irgendein Moment.
  bildWenn: () => {
    const H = window.LernappHuetehund;
    const st = H.state;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__hhSeit = window.__hhSeit || performance.now();
    if ((performance.now() - window.__hhSeit) / 1000 > 14) return true;
    const A = st.S.adler;
    if (!A || A.art !== "zielt" || !A.ziel) return false;
    const k = (st.S.ms - A.ab) / A.warn;
    return k > 0.55 && k < 0.7;
  },
};
