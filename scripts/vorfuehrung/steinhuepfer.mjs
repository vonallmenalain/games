// Steinhüpfer: Die Sonne steht über dem Grat, der Stein steigt, solange der
// Finger liegt – vor ihm auf dem Wasser der goldene Ring, wo er landen wird,
// jenseits der Seerosen, Enten oder des Boots; unter ihm sein Spiegelbild.
export default {
  bereit: () => Boolean(window.LernappSteinhuepfer?.state?.welt && window.LernappSteinhuepfer.view.cssW > 0),
  spiele: () => {
    const S = window.LernappSteinhuepfer;
    const st = S.state;
    // Scharf bleiben, auch wenn der Rechner für die Aufnahme langsam zeichnet.
    S.guete(1);
    // Immer derselbe See: die Runde noch einmal beginnen, mit fester Saat.
    // (Der erste Neustart weckt den Ton – klang.js füllt dabei sein Rauschen
    // aus Math.random; erst der zweite würfelt, was hier festgelegt ist.)
    const neustart = () => document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    neustart();
    const echt = Math.random;
    let saat = 11;
    Math.random = () => { saat = (saat * 1664525 + 1013904223) >>> 0; return saat / 4294967296; };
    neustart();
    Math.random = echt;
    // Der Pilot: drückt genau beim Aufsetzen und hält, bis der Stein mitten
    // auf freiem Wasser landen wird (die Mitte der längsten sicheren Spanne).
    let bogen = null;
    let gedrueckt = false;
    const pilot = () => {
      const b = st.bogen;
      if (b && st.schritt === "flug" && b !== bogen) {
        bogen = b;
        gedrueckt = false;
        if (b.h === null) {
          const s = S.sichererHalt(b.z0, b.y0);
          S.halte(false, b.t0 + (s ? s.h : 0.2));
        }
      }
      if (b && st.schritt === "flug" && b.h !== null && !gedrueckt) {
        const l = S.landung();
        if (l) { gedrueckt = true; S.halte(true, l.t); }
      }
    };
    window.__steinPilot = pilot;
    S.halte(true);
    // Vorspulen bis kurz vor den Sonnenaufgang – gerechnet, nicht gezeichnet.
    for (let n = 0; n < 200000 && (st.phase === "spiel" || st.phase === "bereit") && st.z < 150; n += 1) {
      pilot();
      S.takt(1 / 120);
    }
    const tick = () => {
      if (st.phase !== "spiel") return;
      requestAnimationFrame(tick);
      pilot();
    };
    requestAnimationFrame(tick);
  },
  vorlauf: 600,
  dauer: 9000,
  // Das Standbild: Die Zeit bleibt stehen, und das Spiel rechnet genau bis zum
  // schönen Moment – nach Sonnenaufgang ein langer Hüpfer über etwas Hohes
  // (ein Boot, Felsen, Enten), der Finger liegt noch, der Ring leuchtet.
  bild: 300,
  bildWenn: () => {
    const S = window.LernappSteinhuepfer;
    const st = S.state;
    if (st.phase !== "spiel") return true;
    window.requestAnimationFrame = () => 0;
    const pilot = window.__steinPilot;
    const schoen = () => {
      const b = st.bogen;
      if (!b || b.h !== null || st.schritt !== "flug" || st.z < 215) return false;
      const s = S.sichererHalt(b.z0, b.y0);
      if (!s || s.h < 0.3) return false;
      const ziel = S.landeBei(b.z0, b.y0, s.h);
      return st.welt.dinge.some((d) => d.z0 > b.z0 + 1 && d.z1 < ziel && d.art !== "seerosen" && d.art !== "holz");
    };
    for (let n = 0; n < 100000 && st.phase === "spiel" && st.schritt !== "sinkt" && st.schritt !== "ufer"; n += 1) {
      if (schoen()) break;
      pilot();
      S.takt(1 / 240);
    }
    // Ein Stück in den Hüpfer hinein: Er steigt, der Ring liegt jenseits.
    const b = st.bogen;
    const s = b ? S.sichererHalt(b.z0, b.y0) : null;
    for (let n = 0; n < 2000 && b && st.bogen === b && b.h === null && st.zeit - b.t0 < (s ? s.h : 0.3) * 0.8; n += 1) S.takt(1 / 240);
    // Ohne Schrift mitten im Bild.
    st.schriften.length = 0;
    st.karte = null;
    S.zeichnen();
    return true;
  },
};
