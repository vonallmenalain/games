// Fischteich: Der erste Tipp lässt den ersten Fisch schwimmen, dann kommt
// einer nach dem anderen vom Rand. Gefangen wird, wer zuerst kam – aber erst,
// wenn vier im Teich sind oder der älteste schon abdreht: So sind im Bild
// mehrere Fische, und einer taucht gerade weg. Getippt wird ins Wasser, wo
// der Fisch gerade ist, mit dem Tempo eines Menschen.
export default {
  bereit: () => Boolean(window.LernappFischteich?.state?.fische?.length),
  spiele: () => {
    const F = window.LernappFischteich;
    const st = F.state;
    const teich = document.querySelector(".ft-pond");
    const tippe = (x, y) => {
      const ort = { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 1, isPrimary: true };
      teich.dispatchEvent(new PointerEvent("pointerdown", ort));
      teich.dispatchEvent(new PointerEvent("pointerup", ort));
    };
    let warte = 0;
    const tick = (jetzt) => {
      requestAnimationFrame(tick);
      if (st.phase !== "play" && st.phase !== "intro") return;
      if (jetzt < warte) return;
      const t = F.zeit();
      const m = F.masse();
      const drin = st.fische
        .filter((f) => !f.gefangen && f.px !== undefined && t >= f.tVoll && t < f.tWeg - 0.05)
        .sort((a, b) => a.tWeg - b.tWeg);
      if (!drin.length || !m) return;
      if (st.phase === "play" && drin.length < 4 && t < drin[0].tAb) return;
      const lage = teich.getBoundingClientRect();
      tippe(lage.left + drin[0].px, lage.top + drin[0].py);
      warte = jetzt + 420 + Math.random() * 160;
    };
    requestAnimationFrame(tick);
  },
  vorlauf: 1200,
  dauer: 10000,
  // Das Bild: nach gut neun Sekunden, sobald drei Fische ganz im Teich sind
  // und ein vierter gerade wegtaucht.
  bild: 9200,
  bildWenn: () => {
    const F = window.LernappFischteich;
    const t = F.zeit();
    return F.state.fische.filter((f) => !f.gefangen && t >= f.tVoll && t < f.tWeg).length >= 3
      && Boolean(document.querySelector(".ft-fisch.is-gefangen"));
  },
};
