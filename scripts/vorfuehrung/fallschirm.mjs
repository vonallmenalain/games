// Fallschirm: Sprung 5 am frühen Nachmittag, Thermik über dem Ziel. Der
// Springer fällt, der Ring zieht sich um ihn zusammen, und er zieht in der
// goldenen Zone; unter dem Schirm fängt er im grünen Band ab. Die Welt ist
// fest (eine feste Saat), der Autopilot tippt in jedem Bild, sobald der
// Moment da ist – mitten in der goldenen Zone und mitten im Band.
export default {
  bereit: () => Boolean(window.LernappFallschirm?.state && window.LernappFallschirm.view.cssW > 0),
  spiele: () => {
    const F = window.LernappFallschirm;
    const st = F.state;
    const H = F.TAKT;
    // Wer tippt, wenn der Moment im nächsten Bild käme (vor: so weit voraus).
    const schritt = (vor) => {
      const sp = st.sp;
      const j = st.j;
      if (st.schritt === "frei" && st.ts > F.T_RUHE && j.z - j.vz * vor <= F.zugBand(sp).rot + (sp.perfekt / 2) * sp.vMin) F.wisch();
      if (st.schritt === "schirm" && j.z - j.vz * vor <= F.Z_ABFANG) F.wisch();
    };
    // Eine feste Welt: die Saat aus einem festen «Zufall».
    const zufall = Math.random;
    Math.random = () => 12 / 400;
    document.querySelector(".cm-bar-left .cm-icon-again").click();
    Math.random = zufall;
    F.losGehts();
    // Vorspulen bis zum fünften Sprung, dann im Bildtakt weiter.
    for (let n = 0; st.sprung < 5 && st.phase === "spiel" && n < 240 * 300; n += 1) {
      schritt(H);
      F.takt(H);
    }
    const tick = () => {
      if (st.phase !== "spiel") return;
      requestAnimationFrame(tick);
      schritt(1 / 120);
    };
    requestAnimationFrame(tick);
  },
  vorlauf: 1500,
  dauer: 9000,
  // Das Standbild: im freien Fall, wenn der Ring die goldene Zone erreicht –
  // dort bleibt die Welt stehen, bis das Bild gemacht ist.
  bild: 1500,
  bildWenn: () => {
    const F = window.LernappFallschirm;
    const st = F.state;
    const sp = st.sp;
    const jetzt = st.schritt === "frei" && sp && st.sprung >= 5 && (st.j.z - sp.hMin) / sp.vMin < sp.perfekt + 0.12;
    if (jetzt) F.anhalten(true);
    return jetzt;
  },
};
