// Liftboy: Er steigt von Lift zu Lift, genau nach dem Weg, um den das Hotel
// gebaut ist – wartet, wo besetzte Kabinen vorbeiziehen, und steigt sonst
// gleich weiter.
export default {
  bereit: () => Boolean(window.LernappLiftboy?.state?.lifte?.length && window.LernappLiftboy.view.cssW > 0),
  spiele: () => {
    const K = window.LernappLiftboy;
    const st = K.state;
    const tick = () => {
      requestAnimationFrame(tick);
      if (st.phase === "bereit") { K.tippen(performance.now()); return; }
      if (st.phase !== "spiel" || st.schritt !== "fahrt") return;
      if (st.uhr >= K.liftBei(st.k).T - 0.004) K.tippen(performance.now());
    };
    requestAnimationFrame(tick);
  },
  vorlauf: 2500,
  dauer: 10000,
  bild: 4000,
  // Er steht in seiner Kabine (nicht mitten im Schritt), und im Bild sind
  // mindestens zwei besetzte Kabinen verschiedener Art zu sehen – die Regel
  // auf einen Blick. Findet sich das nicht bald, genügt eine.
  bildWenn: () => {
    const K = window.LernappLiftboy;
    const st = K.state;
    if (st.schritt !== "fahrt" || st.phase !== "spiel") return false;
    if (st.uhr < K.liftBei(st.k).tin + 0.35) return false;
    window.__lbSeit = window.__lbSeit || performance.now();
    const gewartet = (performance.now() - window.__lbSeit) / 1000;
    const arten = new Set();
    const t = st.uhr;
    const unten = st.camY - K.view.h / 2 + 20;
    const oben = st.camY + K.view.h / 2 - 60;
    for (let k = Math.max(0, st.k - 1); k <= st.k + 2; k += 1) {
      const L = K.liftBei(k);
      for (let n = -8; n <= 8; n += 1) {
        const y = K.bodenBei(L, n, t);
        if (y < unten || y > oben || y < L.lo || y > L.hi) continue;
        const was = K.inhalt(L, n);
        if (was) arten.add(was);
      }
    }
    if (gewartet > 14) return true;
    return arten.size >= (gewartet > 6 ? 1 : 2);
  },
};
