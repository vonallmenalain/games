// Zeitdreher: Der eingebaute Pilot folgt dem Weg, um den die Strecke gebaut
// ist – er hält, und das ganze Uhrwerk läuft zurück, bis das Fallgitter
// wieder oben hängt oder das Tor des Torrads unten steht; die Figur läuft
// hindurch.
export default {
  bereit: () => Boolean(window.LernappZeitdreher?.state?.S && window.LernappZeitdreher.view.cssW > 0),
  spiele: () => {
    const F = window.LernappZeitdreher;
    const st = F.state;
    // Eine feste Strecke.
    F.halte(20261210);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    F.autopilot(true);
    F.losGehts();
    // Vorgespult wird bis kurz vor das erste Gatter – dort beginnt die
    // Aufnahme, und gleich danach kommen das Torrad und der Steg; danach
    // spielt der Pilot im Takt des Bildes.
    const vorDemGatter = () => {
      const h = st.S.T.hind.find((x) => x.art === "gatter");
      return h && F.kern.zeitBei(h.x) - st.S.t < 1.2;
    };
    for (let n = 0; n < 20000 && !vorDemGatter() && !st.endet; n += 1) F.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Gespult wird, und vor der Figur dreht sich ein Torrad zurück: So sieht
  // man, worum es geht. Findet sich das nicht bald, genügt irgendein Moment.
  bildWenn: () => {
    const F = window.LernappZeitdreher;
    const st = F.state;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__zdSeit = window.__zdSeit || performance.now();
    if ((performance.now() - window.__zdSeit) / 1000 > 12) return true;
    const S = st.S;
    if (!S.spult || st.spultBild < 0.8) return false;
    return S.T.hind.some((h) => h.art === "rad" && h.x > S.x + 20 && h.x < S.x + 90);
  },
};
