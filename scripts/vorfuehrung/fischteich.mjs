// Fischteich: Der erste Tipp lässt die Fische schwimmen, dann kommen laufend
// neue vom Rand. Gefangen wird Fisch um Fisch, jeder genau einmal und bevor
// er geht – zuerst der, der als nächster abdreht. Mit dem Tempo eines
// Menschen (gut zwei Tipps je Sekunde), getippt wird ins Wasser, wo der Fisch
// gerade ist. Doppelt getippt wird nie.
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
      // Wer schon ganz zu sehen ist und noch nicht gefangen – zuerst der,
      // der als nächster den Rand erreicht.
      const frei = st.fische
        .filter((f) => !f.gefangen && f.px !== undefined && (f.tIn === 0 || t >= f.tIn + 0.3) && t < f.tWeg - 0.05)
        .sort((a, b) => a.tWeg - b.tWeg);
      if (!frei.length) return;
      const lage = teich.getBoundingClientRect();
      tippe(lage.left + frei[0].px, lage.top + frei[0].py);
      warte = jetzt + 380 + Math.random() * 140;
    };
    requestAnimationFrame(tick);
  },
  vorlauf: 1200,
  dauer: 10000,
  // Das Bild: nach gut acht Sekunden, sobald mindestens sieben Fische ganz im
  // Teich sind. (Das Häkchen blitzt zu kurz, um auf ein Bild zu warten.)
  bild: 8200,
  bildWenn: () => {
    const F = window.LernappFischteich;
    const t = F.zeit();
    return F.state.fische.filter((f) => t >= f.tVoll && t < f.tWeg).length >= 7;
  },
};
