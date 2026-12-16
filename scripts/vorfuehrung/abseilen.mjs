// Abseilen: Der eingebaute Pilot seilt sich vom Gipfel die Granitwand
// hinunter – einer hängt am Haken, der andere kreist am Seil und klinkt am
// nächsten darunter ein; an jedem Edelweiss-Anker dreht er eine Extrarunde.
export default {
  bereit: () => Boolean(window.LernappAbseilen?.state?.S && window.LernappAbseilen.view.cssW > 0),
  spiele: () => {
    const H = window.LernappAbseilen;
    // Eine feste Wand.
    H.halte(20261216);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot(true);
    // Aufgenommen wird vom Gipfel an: Das Kreuz steht oben im Bild, und
    // der Pilot seilt sich im Takt des Bildes ab.
    H.losGehts();
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Am ersten Haken unter dem Gipfelkreuz: Der Schwingende fliegt seitlich
  // unter dem Anker hinaus auf den leuchtenden Haken zu. Findet sich das
  // nicht bald, genügt irgendein Moment im Flug.
  bildWenn: () => {
    const H = window.LernappAbseilen;
    const st = H.state;
    if (st.phase !== "spiel" || st.endet || !st.S.laeuft) return false;
    window.__ssfSeit = window.__ssfSeit || performance.now();
    const gewartet = (performance.now() - window.__ssfSeit) / 1000;
    const S = st.S;
    const A = S.R.H[S.k];
    const bis = A.d * H.kern.wrap(A.beta - S.theta) - A.W;
    const flug = Math.sin(S.theta) < -0.1 && Math.abs(Math.cos(S.theta)) > 0.45 && bis > 0.2 && bis < 0.9;
    if (!flug) return false;
    return S.k === 0 || gewartet > 12;
  },
};
