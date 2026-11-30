// Glockenstuhl: Der Glöcknerjunge springt von Seil zu Seil, genau nach dem
// Weg, um den der Turm gebaut ist – und die Glocken spielen «Stille Nacht».
export default {
  bereit: () => Boolean(window.LernappGlockenstuhl?.state?.seile?.length && window.LernappGlockenstuhl.view.cssW > 0),
  spiele: () => {
    const K = window.LernappGlockenstuhl;
    const st = K.state;
    const tick = () => {
      requestAnimationFrame(tick);
      if (st.phase === "bereit") { K.tippen(performance.now()); return; }
      if (st.phase !== "spiel" || st.haltung !== "haengt") return;
      if (st.uhr >= K.seilBei(st.k).T - 0.004) K.tippen(performance.now());
    };
    requestAnimationFrame(tick);
  },
  vorlauf: 2500,
  dauer: 10000,
  bild: 4000,
  // Er hängt (fliegt nicht), ein wenig nach dem Greifen, und darüber wartet
  // schon das nächste Seil – die Regel auf einen Blick.
  bildWenn: () => {
    const K = window.LernappGlockenstuhl;
    const st = K.state;
    if (st.phase !== "spiel" || st.haltung !== "haengt") return false;
    const S = K.seilBei(st.k);
    return st.uhr > S.tin + 0.3 && st.uhr < S.T - 0.1;
  },
};
