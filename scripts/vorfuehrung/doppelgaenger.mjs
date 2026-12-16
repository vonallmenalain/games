// Doppelgänger: Der eingebaute Pilot läuft auf dem Zifferblatt im Uhrturm
// Schleife um Schleife, zwischen seinen früheren Ichs hindurch. Das Bild
// zeigt ihn mitten in einer späten Schleife, rundherum die Echos mit ihren
// Nummern und Spuren.
export default {
  bereit: () => Boolean(window.LernappDoppelgaenger?.state?.S && window.LernappDoppelgaenger.view.cssW > 0),
  spiele: () => {
    const H = window.LernappDoppelgaenger;
    const st = H.state;
    // Eine feste Welt.
    H.halte(20261216);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot({ sicht: 18 });
    // Ohne die Hilfslinie für Neue: Das Bild zeigt das Spiel.
    st.neuling = false;
    H.losGehts();
    // Vorgespult bis in die sechste Schleife – dort beginnt die Aufnahme;
    // danach spielt der Pilot im Takt des Bildes.
    for (let n = 0; n < 40000 && !st.endet && (st.S.n < 6 || st.S.lage !== "lauf"); n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Viele Echos zugleich unterwegs, die Figur mitten auf dem Zifferblatt.
  bildWenn: () => {
    const H = window.LernappDoppelgaenger;
    const st = H.state;
    const S = st.S;
    if (st.phase !== "spiel" || st.endet || S.lage !== "lauf") return false;
    window.__dpgSeit = window.__dpgSeit || performance.now();
    if ((performance.now() - window.__dpgSeit) / 1000 > 12) return true;
    const unterwegs = S.echos.filter((E) => E.e > S.lt + 6).length;
    return S.n >= 7 && unterwegs >= 5 && S.lt >= 14 && Math.hypot(S.x, S.y) < 380;
  },
};
