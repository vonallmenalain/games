// Apfelschuss: Der eingebaute Pilot schiesst auf dem Marktplatz von Altdorf
// die Äpfel vom Himmel. Das Bild zeigt den Augenblick, in dem ein Bolzen den
// dritten Apfel derselben Linie trifft: Schnitze, Strahlen, +1 +2 +3, der vierte
// hängt noch in der Luft, und das Volk wirft die Hüte.
export default {
  bereit: () => Boolean(window.LernappApfelschuss?.state?.S && window.LernappApfelschuss.view.cssW > 0),
  spiele: () => {
    const H = window.LernappApfelschuss;
    const st = H.state;
    // Eine feste Welt, der erste Nachmittag.
    H.halte(20261018);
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
  // Drei mit einem Bolzen, der letzte eben getroffen, und noch ein Apfel hoch in der Luft.
  // Findet sich das nicht bald, genügt irgendein Treffer.
  bildWenn: () => {
    const H = window.LernappApfelschuss;
    const st = H.state;
    if (st.phase !== "spiel" || st.endet || st.S.schuss) return false;
    window.__apsSeit = window.__apsSeit || performance.now();
    if ((performance.now() - window.__apsSeit) / 1000 > 16) return true;
    return st.lupe > 0 && st.lupe < 0.27 && st.jubel > 0.5 && st.S.dinge.some((d) => d.art === "apfel" && H.kern.dingY(d, H.kern.zeitSeit(st.S, d)) > 5);
  },
};
