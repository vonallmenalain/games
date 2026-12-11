// Lawinenpieps: Der eingebaute Pilot sucht auf der sechsten Lawine die
// beiden Verschütteten. Er folgt dem Pfeil seines Suchgeräts im Bogen der
// Feldlinie über den Kegel, die Zahl wird kleiner, das Piepsen schneller –
// oben laufen Gerät und Überlebensuhr, unten rechts wartet der Knopf.
export default {
  bereit: () => Boolean(window.LernappLawinenpieps?.state?.S && window.LernappLawinenpieps.view.cssW > 0),
  spiele: () => {
    const H = window.LernappLawinenpieps;
    const st = H.state;
    // Ein fester Hang.
    H.halte(20261211);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot(true);
    H.losGehts();
    // Vorgespult wird bis zur sechsten Lawine (zwei Verschüttete), kurz
    // nach dem Start – dort beginnt die Aufnahme; danach spielt der Pilot
    // im Takt des Bildes.
    for (let n = 0; n < 60000 && !(st.S.n >= 6 && st.S.phase === "suche" && st.S.ms > 0) && !st.endet; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Er geht dem Pfeil nach, schon nah, aber noch nicht in der Feinsuche:
  // Pfeil, Zahl und Kegel sind zugleich zu sehen, das Bild schon näher. Findet sich das nicht
  // bald, genügt irgendein Moment.
  bildWenn: () => {
    const H = window.LernappLawinenpieps;
    const st = H.state;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__lpSeit = window.__lpSeit || performance.now();
    if ((performance.now() - window.__lpSeit) / 1000 > 12) return true;
    // Das Schild der Lawine ist weg, und die Kamera geht schon näher heran.
    if (document.querySelector(".lp-banner.ist-da")) { window.__lpWeg = 0; return false; }
    window.__lpWeg = window.__lpWeg || performance.now();
    if (performance.now() - window.__lpWeg < 600) return false;
    const g = st.S.geraet;
    return st.S.phase === "suche" && !st.S.fund && !st.S.sonde && g.da && g.D > 3.3 && g.D < 4.6;
  },
};
