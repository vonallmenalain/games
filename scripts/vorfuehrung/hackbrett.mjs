// Hackbrett: Der eingebaute Pilot spielt in der Stube das Medley – die
// Schlegel springen von Saite zu Saite, lange Noten klingen im Tremolo, und
// mit der «Ode an die Freude» kommen die ersten Doppelgriffe.
export default {
  bereit: () => Boolean(window.LernappHackbrett?.state?.S && window.LernappHackbrett.view.cssW > 0),
  spiele: () => {
    const H = window.LernappHackbrett;
    const st = H.state;
    // Ein fester Lauf.
    H.halte(20261216);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot(true);
    H.losGehts();
    // Vorne ist es ruhig, Note für Note. Vorgespult wird bis kurz vor die
    // Ode – dort beginnt die Aufnahme, mit ihrem Titel und den ersten
    // Doppelgriffen; danach spielt der Pilot im Takt des Bildes.
    for (let n = 0; n < 20000 && st.S.offen < 45 && !st.endet; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Eine lange Note klingt eben, und weiter oben wartet ein Doppelgriff: So
  // sieht man beides, worum es neben den einfachen Noten geht. Findet sich
  // das nicht bald, genügt irgendein Moment.
  bildWenn: () => {
    const H = window.LernappHackbrett;
    const st = H.state;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__hbrSeit = window.__hbrSeit || performance.now();
    if ((performance.now() - window.__hbrSeit) / 1000 > 12) return true;
    const S = st.S;
    const doppel = S.W.noten.slice(S.offen, S.offen + 8).some((n) => n.zellen.length > 1 && n.r < S.s + H.K.SICHT - 0.6);
    return Boolean(S.halten) && S.halten.bonus === 0 && doppel;
  },
};
