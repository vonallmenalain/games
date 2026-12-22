// Apfelschuss: Der eingebaute Pilot schiesst auf dem Marktplatz von Altdorf
// die Äpfel vom Himmel. Das Bild zeigt einen Bolzen, der zwei getroffen hat und
// gleich beim dritten ist: Schnitze, Strahlen, +1 +2, und das Volk wirft die Hüte.
export default {
  bereit: () => Boolean(window.LernappApfelschuss?.state?.S && window.LernappApfelschuss.view.cssW > 0),
  spiele: () => {
    const H = window.LernappApfelschuss;
    const st = H.state;
    // Eine feste Welt, der erste Nachmittag.
    H.halte(20261222);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot({ saat: 3, mut: 2.4, geduld: 0.45 });
    // Ohne die Hinweise für Neue: Das Bild zeigt das Schiessen.
    st.neuling = false;
    H.losGehts();
    // Vorgespult bis kurz vor den ersten Korb; danach läuft alles im Takt des Bildes.
    for (let n = 0; n < 60000 && !st.endet; n += 1) {
      if (st.S.k >= 3) break;
      H.takt(1 / 60);
      H.malTakt();
    }
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 200,
  // Zwei sind getroffen, der Bolzen ist gleich beim dritten. Der Augenblick
  // dauert drei Hundertstel: Das Spiel läuft von Hand bis dahin und bleibt stehen.
  bildWenn: () => {
    const H = window.LernappApfelschuss;
    const { state: st, kern } = H;
    window.requestAnimationFrame = () => 0;
    const gleich = () => st.S.bolzen.some((b) => {
      if (b.n !== 2) return false;
      const t = (st.S.tick - b.tick) * kern.K.TAKT_MS / 1000, x = kern.dingX(b, t), y = kern.dingY(b, t);
      return st.S.dinge.some((d) => d.art === "apfel" && Math.abs(Math.hypot(kern.dingX(d, kern.zeitSeit(st.S, d)) - x, kern.dingY(d, kern.zeitSeit(st.S, d)) - y) - 1.1) < 0.2);
    });
    for (let n = 0; n < 4000 && !st.endet && !gleich(); n += 1) { H.takt(1 / 240); H.malTakt(); }
    H.zeichnen();
    return true;
  },
};
