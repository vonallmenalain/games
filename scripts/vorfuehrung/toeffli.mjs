// Töffli: Der eingebaute Pilot knattert die Passstrasse hinunter, über
// Holzrampen und Tobel bis zur grossen Heuschanze. Das Bild zeigt ihn mitten
// im Salto hoch über dem Landehang, das Alpenglühen hinter ihm.
export default {
  bereit: () => Boolean(window.LernappToeffli?.state?.S && window.LernappToeffli.view.cssW > 0),
  spiele: () => {
    const H = window.LernappToeffli;
    const st = H.state;
    // Eine feste Strasse.
    H.halte(20261216);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot(true);
    // Ohne den Hinweis für Neue: Das Bild zeigt die Fahrt.
    st.neuling = false;
    H.losGehts();
    // Vorgespult wird bis kurz vor die erste Rampe für den Salto – dort
    // beginnt die Aufnahme; danach spielt der Pilot im Takt des Bildes.
    const ziel = st.S.W.ab[2].rampe?.x0 ?? 60;
    for (let n = 0; n < 20000 && st.S.x < ziel - 18 && !st.endet; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Er hängt kopfüber in der Luft, mitten im Salto. Findet sich das nicht
  // bald, genügt irgendein Sprung.
  bildWenn: () => {
    const H = window.LernappToeffli;
    const st = H.state;
    const S = st.S;
    if (st.phase !== "spiel" || st.endet || S.auf) return false;
    window.__tflSeit = window.__tflSeit || performance.now();
    if ((performance.now() - window.__tflSeit) / 1000 > 12) return true;
    const w = Math.atan2(Math.sin(S.w), Math.cos(S.w));
    return Math.abs(w) > 2.2 && S.luftT > 0.3;
  },
};
