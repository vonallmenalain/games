// Wanderfalke: Der eingebaute Pilot fliegt im Abendlicht durch das zweite Tal.
// Das Bild zeigt den Augenblick vor dem Schlag: die Flügel angelegt, der Wind
// reisst an den Rändern, der goldene Ring um die Beute.
export default {
  bereit: () => Boolean(window.LernappWanderfalke?.state?.S && window.LernappWanderfalke.view.cssW > 0),
  spiele: () => {
    const H = window.LernappWanderfalke, st = H.state;
    H.halte(20261222);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    st.neuling = false;
    // Scharf bleiben, auch wenn der Rechner für die Aufnahme langsam zeichnet.
    H.guete(1);
    let x = 7;
    H.autopilot({ zahl: () => (x = (x * 16807) % 2147483647) / 2147483647 });
    H.losGehts();
    for (let n = 0; n < 9000 && st.S.z < 2150 && !st.endet; n += 1) H.takt(1 / 60);
    H.talBauen(4000);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 700,
  bildWenn: () => {
    const { state: st, K } = window.LernappWanderfalke, S = st.S, b = S.ziel;
    if (st.phase !== "spiel" || st.endet) return true;
    return Boolean(b && S.halt && S.v > K.V_SCHLAG + 12 && b.z - S.z > 14 && b.z - S.z < 34 && Math.abs(b.u - S.u) < 9);
  },
};
