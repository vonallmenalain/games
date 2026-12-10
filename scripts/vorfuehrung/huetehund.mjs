// Hütehund: Der eingebaute Pilot führt den Hund hinter der Herde her und
// treibt sie den Hang hinauf durchs Gatter – vorbei am Felsen, die Kante
// schon im Blick, oben zählt die Uhr die Tempopunkte herunter, und hinter
// dem dritten Gatter wartet das erste schwarze Schaf.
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
    // Die ersten Weiden sind leer und die Herde klein. Vorgespult wird bis
    // hinter das dritte Gatter – dort beginnt die Aufnahme; danach spielt der
    // Pilot im Takt des Bildes.
    for (let n = 0; n < 20000 && st.S.gatter < 3 && !st.endet; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Die Herde drängt aufs nächste Gatter zu, der Hund dahinter: So sieht man,
  // worum es geht. Findet sich das nicht bald, genügt irgendein Moment.
  bildWenn: () => {
    const H = window.LernappHuetehund;
    const st = H.state;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__hhSeit = window.__hhSeit || performance.now();
    if ((performance.now() - window.__hhSeit) / 1000 > 12) return true;
    const S = st.S;
    const gt = S.W.ab[S.gatter]?.gatter;
    if (!gt || S.gatter < 3) return false;
    // Die Herde: alle Schafe unter dem nächsten Gatter (weiter oben warten
    // schon die nächsten).
    let y = 0, n = 0;
    for (const a of S.schafe) if (a.y < gt.y) { y += a.y; n += 1; }
    if (!n) return false;
    y /= n;
    return gt.y - y > 3 && gt.y - y < 11;
  },
};
