// Zapping: Der eingebaute Pilot sitzt vor Grosis Fernseher und macht auf
// jedem Kanal, was das Wort verlangt. Das Bild zeigt den Kaminfeger mitten im
// Sprung von Wand zu Wand, oben auf dem Gerät sitzt der Kater.
export default {
  bereit: () => Boolean(window.LernappZapping?.state?.S && window.LernappZapping.view.cssW > 0),
  spiele: () => {
    const H = window.LernappZapping;
    const st = H.state;
    // Ein festes Programm: eines, in dem der Kaminfeger früh kommt.
    let saat = 1;
    const wo = (s) => { const P = H.kern.programm(s); for (let i = 0; i < 20; i += 1) if (H.kern.punkt(P, i).id === "kamin") return i; return 99; };
    for (let s = 1; s < 400; s += 1) {
      H.halte(s);
      document.querySelector(".cm-bar-left .cm-icon-again")?.click();
      const i = wo(st.S.P.saat);
      if (i >= 2 && i <= 4) { saat = s; break; }
    }
    H.halte(saat);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot(true);
    // Ohne den Hinweis für Neue: Das Bild zeigt das Spielen.
    st.neuling = false;
    H.losGehts();
    for (let n = 0; n < 60000 && !st.endet; n += 1) {
      if (st.S.pkt.id === "kamin" && st.S.phase === "vor" && st.S.pt > 0.3) break;
      H.takt(1 / 60);
    }
  },
  vorlauf: 100,
  dauer: 10000,
  bild: 200,
  // Der Kaminfeger ist in der Luft. Findet sich das nicht bald, genügt
  // irgendein Augenblick.
  bildWenn: () => {
    const H = window.LernappZapping;
    const st = H.state;
    const S = st.S;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__zapSeit = window.__zapSeit || performance.now();
    if ((performance.now() - window.__zapSeit) / 1000 > 12) return true;
    return S.pkt.id === "kamin" && S.phase === "kanal" && S.pt > 0.9 && S.Z.luft > 0.25 && S.Z.luft < 0.8 && !S.Z.aus;
  },
};
