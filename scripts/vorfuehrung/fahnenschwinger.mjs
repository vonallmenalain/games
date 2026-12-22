// Fahnenschwinger: Der eingebaute Pilot schwingt, wirft und fängt die Fahne.
// Das Bild zeigt sie gross über dem Band, das Tuch weit offen, darunter der
// Schwinger mit ausgestreckter Hand.
export default {
  bereit: () => Boolean(window.LernappFahnenschwinger?.state?.S && window.LernappFahnenschwinger.view.cssW > 0),
  spiele: () => {
    const H = window.LernappFahnenschwinger;
    const st = H.state;
    const wie = { runden: 1, takt: 2.2, saat: 3 };
    // Eine Welt, in der er zwanzig Sekunden lang sauber schwingt (ausgerechnet, nicht gespielt).
    for (let s = 20261227; s < 20261267; s += 1) {
      H.halte(s);
      document.querySelector(".cm-bar-left .cm-icon-again")?.click();
      const S = H.kern.neuerLauf({ saat: st.S.welt.saat, W: [] }), P = H.pilot.pilotNeu(wie);
      let gut = true;
      while (gut && S.ms < 20000) { H.kern.schritt(S, H.pilot.hand(S, P)); gut = !S.aus && !S.gelb && S.F.roll < 0.01; }
      if (gut) break;
    }
    // Ohne die Hinweise für Neue.
    st.neuling = false;
    H.autopilot(wie);
    H.losGehts();
  },
  vorlauf: 300,
  dauer: 12000,
  bild: 900,
  // Der Augenblick: Die Fahne steht über dem Band, ganz im Bild und so nah wie
  // möglich, das Tuch liegt breit da. Bis dahin wird in kleinen Schritten
  // gerechnet, dann steht das Bild still, bis es aufgenommen ist.
  bildWenn: () => {
    const H = window.LernappFahnenschwinger;
    const st = H.state;
    if (window.__fahSteht) return true;
    window.requestAnimationFrame = () => 0;
    const passt = () => {
      const S = st.S, T = H.tuch.p;
      if (S.n < 1 || S.haelt || S.gelb || !S.flug?.ueber || S.flug.max > 7.2 || S.F.roll > 0 || S.F.y < S.W.h + 0.3 || S.F.vy > 4 || Math.abs(S.F.x) > 1.3 || S.flug.halbe < 1 || Math.sin(S.F.w) < 0.1) return false;
      let oben = 1e9, links = 1e9, rechts = -1e9;
      for (let k = 0; k < T.length; k += 3) {
        const b = H.bildVon(T[k], T[k + 1]);
        oben = Math.min(oben, b.y);
        links = Math.min(links, b.x);
        rechts = Math.max(rechts, b.x);
      }
      if (oben < H.view.cssH * 0.02 || links < H.view.cssW * 0.03 || rechts > H.view.cssW * 0.97) return false;
      // Wie gross das Tuch zum Betrachter hin liegt: die Fläche seiner vier Ecken (m²).
      const E = [0, 14, 284, 270].map((i) => [T[i * 3], T[i * 3 + 1]]);
      let A = 0;
      E.forEach((e, i) => { const n = E[(i + 1) % 4]; A += e[0] * n[1] - n[0] * e[1]; });
      return Math.abs(A) / 2 > 3.7;
    };
    for (let s = 1; s < 160; s += 1) {
      H.halte(s);
      document.querySelector(".cm-bar-left .cm-icon-again")?.click();
      st.neuling = false;
      H.autopilot({ runden: 1, takt: 2.2, saat: s });
      H.losGehts();
      let da = false;
      for (let n = 0; n < 1500 && !st.endet && st.S.n < 5 && !st.S.gelb && !da; n += 1) { H.takt(1 / 60); da = passt(); }
      if (da) break;
    }
    H.zeichnen();
    window.__fahSteht = true;
    return true;
  },
};
