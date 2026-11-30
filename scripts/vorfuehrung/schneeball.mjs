// Schneeball: Der Ball rollt den Hang hinunter, und es wird neben ihn
// getippt, wohin der Weg es verlangt (der Autopilot des Spiels). Die ersten
// gut zwanzig Sekunden laufen im Stillen voraus – so ist schon Alpenglühen,
// der Ball gewachsen und der Hang dicht. Das Bild entsteht, wenn gerade ein
// Stoss zu sehen ist und vorn Tannen oder Felsen stehen.
export default {
  bereit: () => Boolean(window.LernappSchneeball?.state?.weg?.x?.length > 10 && window.LernappSchneeball.view.cssW > 0),
  spiele: () => {
    const K = window.LernappSchneeball;
    const st = K.state;
    K.losGehts();
    while (st.t < 24 && st.schritt === "roll") {
      const p = K.pilot({ abstand: 0.2 });
      if (p) K.tippeWelt(p.x, p.y);
      K.takt(1 / 60);
    }
    const tick = () => {
      requestAnimationFrame(tick);
      if (st.phase === "bereit") { K.losGehts(); return; }
      if (st.phase !== "spiel" || st.schritt !== "roll") return;
      const p = K.pilot({ abstand: 0.2 });
      if (p) K.tippeWelt(p.x, p.y, performance.now());
    };
    requestAnimationFrame(tick);
  },
  vorlauf: 2500,
  dauer: 10000,
  bild: 6500,
  // Ein Stoss im Bild und vorn ein paar Hindernisse. Findet sich das nicht
  // bald, genügt weniger.
  bildWenn: () => {
    const K = window.LernappSchneeball;
    const st = K.state;
    if (st.schritt === "zerfallen") return true;
    window.__snSeit = window.__snSeit || performance.now();
    const gewartet = (performance.now() - window.__snSeit) / 1000;
    if (gewartet > 9) return true;
    const stoss = st.stossBilder.some((s) => s.zeit > 0.05 && s.zeit < 0.2);
    if (!stoss) return false;
    const vorn = st.hind.filter((o) => o.y > st.ball.y + 80 && o.y < st.ball.y + 600 && o.art !== "bach").length;
    return vorn >= 3;
  },
};
