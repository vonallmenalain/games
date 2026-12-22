// Fahnenschwinger: Der eingebaute Pilot schwingt, wirft und fängt die Fahne.
// Das Bild zeigt sie hoch über dem Band, das Tuch weit offen, darunter der
// Schwinger mit ausgestreckter Hand.
export default {
  bereit: () => Boolean(window.LernappFahnenschwinger?.state?.S && window.LernappFahnenschwinger.view.cssW > 0),
  spiele: () => {
    const H = window.LernappFahnenschwinger;
    const st = H.state;
    H.halte(20261227);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    // Ohne die Hinweise für Neue.
    st.neuling = false;
    H.autopilot({ mut: 0.7, runden: 1 });
    H.losGehts();
  },
  vorlauf: 300,
  dauer: 12000,
  bild: 900,
  // Der Augenblick: Die Fahne steht über dem Band, das Tuch liegt breit im
  // Bild. Bis dahin wird in kleinen Schritten gerechnet, dann steht das Bild
  // still, bis es aufgenommen ist.
  bildWenn: () => {
    const H = window.LernappFahnenschwinger;
    const st = H.state;
    if (window.__fahSteht) return true;
    window.requestAnimationFrame = () => 0;
    for (let n = 0; n < 9000 && !st.endet; n += 1) {
      H.takt(1 / 120);
      const S = st.S, T = H.tuch.p, i = (T.length / 3 - 8) * 3;
      if (S.n < 1 || S.haelt || !S.flug?.ueber || S.F.y < S.W.h - 0.2 || Math.abs(S.F.x) > 0.9 || S.flug.halbe < 1) continue;
      // Ganz im Bild, mit etwas Luft darüber, und so nah wie möglich.
      let oben = 1e9;
      for (let k = 0; k < T.length; k += 3) oben = Math.min(oben, H.bildVon(T[k], T[k + 1]).y);
      if (oben < H.view.cssH * 0.035 || H.blick.s < H.blick.s0 * 0.86) continue;
      // Wie breit das Tuch gegen den Betrachter liegt: Saum quer zum Stock.
      const quer = Math.abs((T[i] - S.F.x) * -Math.sin(S.F.w) + (T[i + 1] - S.F.y) * Math.cos(S.F.w));
      if (quer > 1.75 && Math.sin(S.F.w) > -0.2 && Math.abs(T[i + 2]) < 0.7) break;
    }
    H.zeichnen();
    window.__fahSteht = true;
    return true;
  },
};
