// Kugelfisch: Der Fisch schwimmt durch das nächtliche Riff, genau nach dem
// Weg, um den es gebaut ist – er bläst sich auf, wo der Weg aufbläst, und
// lässt die Luft raus, wo der Weg loslässt.
export default {
  bereit: () => Boolean(window.LernappKugelfisch?.plan?.halten?.length && window.LernappKugelfisch.view.cssW > 0),
  spiele: () => {
    const K = window.LernappKugelfisch;
    const st = K.state;
    let i = 0;
    const tick = () => {
      requestAnimationFrame(tick);
      const jetzt = performance.now();
      if (st.phase === "bereit") { K.druecken(jetzt); K.loslassen(jetzt); return; }
      if (st.phase !== "spiel" || st.schritt === "sturz") return;
      const h = K.plan.halten[i];
      if (!h) return;
      if (!st.gedrueckt && st.uhr >= h.a - 0.004) K.druecken(jetzt);
      else if (st.gedrueckt && st.uhr >= h.b - 0.004) { K.loslassen(jetzt); i += 1; }
    };
    requestAnimationFrame(tick);
  },
  vorlauf: 2500,
  dauer: 10000,
  bild: 4000,
  // Ein Räuber setzt an, der Ring schliesst sich, und der Fisch ist schon
  // halb aufgeblasen – die Regel auf einen Blick. Findet sich das nicht
  // bald, genügt ein aufgeblasener Fisch über einem Riffblock.
  bildWenn: () => {
    const K = window.LernappKugelfisch;
    const st = K.state;
    if (st.phase !== "spiel" || st.schritt === "sturz") return false;
    window.__kgSeit = window.__kgSeit || performance.now();
    const gewartet = (performance.now() - window.__kgSeit) / 1000;
    const r = K.plan.raeuber[st.raeuberNr];
    if (r && r.art === "barrakuda" && r.t - st.uhr > 0.12 && r.t - st.uhr < 0.3 && st.fisch.p > 0.3) return true;
    return gewartet > 12 && st.fisch.p > 0.8;
  },
};
