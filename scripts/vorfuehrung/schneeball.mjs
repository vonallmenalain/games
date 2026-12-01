// Schneeball: Der Ball rollt den Hang hinunter, und gelenkt wird, wohin der
// Weg es verlangt (der genaue Autopilot des Spiels, wie ein Finger auf der
// linken oder rechten Hälfte). Die ersten gut zwanzig Sekunden laufen im
// Stillen voraus – so ist schon Alpenglühen, der Ball gewachsen und der
// Hang dicht. Das Bild entsteht, wenn vorn ein Schneehaufen liegt und
// Tannen oder Felsen stehen – oder wenn er gerade von einer Schanze fliegt.
export default {
  bereit: () => Boolean(window.LernappSchneeball?.state?.weg?.x?.length > 10 && window.LernappSchneeball.view.cssW > 0),
  spiele: () => {
    const K = window.LernappSchneeball;
    const st = K.state;
    K.losGehts();
    while (st.t < 24 && st.schritt === "roll") {
      K.lenke(K.pilot({ genau: true }));
      K.takt(1 / 60);
    }
    const tick = () => {
      requestAnimationFrame(tick);
      if (st.phase === "bereit") { K.losGehts(); return; }
      if (st.phase !== "spiel" || st.schritt !== "roll") return;
      K.lenke(K.pilot({ genau: true }), performance.now());
    };
    requestAnimationFrame(tick);
  },
  vorlauf: 2500,
  dauer: 10000,
  bild: 6500,
  // Ein Haufen voraus und ein paar Hindernisse, oder ein Sprung. Findet sich
  // das nicht bald, genügt weniger.
  bildWenn: () => {
    const K = window.LernappSchneeball;
    const st = K.state;
    if (st.schritt === "zerfallen") return true;
    window.__snSeit = window.__snSeit || performance.now();
    const gewartet = (performance.now() - window.__snSeit) / 1000;
    if (gewartet > 9) return true;
    const b = st.ball;
    if (b.luft && b.luft.t > b.luft.dauer * 0.35 && b.luft.t < b.luft.dauer * 0.6) return true;
    const haufen = st.schneehaufen.some((h) => !h.weg && h.y > b.y + 120 && h.y < b.y + 450);
    const vorn = st.hind.filter((o) => o.y > b.y + 80 && o.y < b.y + 600 && o.art !== "bach").length;
    return haufen && vorn >= 2;
  },
};
