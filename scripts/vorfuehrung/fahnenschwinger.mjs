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
      const S = st.S, T = H.tuch.p, i = (T.length / 3 - 8) * 3;
      if (S.n < 1 || S.haelt || !S.flug?.ueber || S.F.roll > 0 || S.F.y < S.W.h || Math.abs(S.F.x) > 1 || S.flug.halbe < 1) return false;
      let oben = 1e9;
      for (let k = 0; k < T.length; k += 3) oben = Math.min(oben, H.bildVon(T[k], T[k + 1]).y);
      if (oben < H.view.cssH * 0.04 || H.blick.s < H.blick.s0 * 0.8) return false;
      // Wie breit das Tuch gegen den Betrachter liegt: Saum quer zum Stock.
      const quer = Math.abs((T[i] - S.F.x) * -Math.sin(S.F.w) + (T[i + 1] - S.F.y) * Math.cos(S.F.w));
      return quer > 1.8 && Math.abs(Math.sin(S.F.w)) > 0.3 && Math.abs(T[i + 2]) < 0.8;
    };
    for (let s = 1; s < 30; s += 1) {
      H.halte(s);
      document.querySelector(".cm-bar-left .cm-icon-again")?.click();
      st.neuling = false;
      H.autopilot({ art: "ruck", mut: 1.1, saat: s });
      H.losGehts();
      let da = false;
      for (let n = 0; n < 3000 && !st.endet && st.S.n < 5 && !da; n += 1) { H.takt(1 / 120); da = passt(); }
      if (da) break;
    }
    H.zeichnen();
    window.__fahSteht = true;
    return true;
  },
};
