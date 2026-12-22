// Klavierzügler: Der eingebaute Pilot zieht den Flügel hinauf – links, rechts,
// an den offenen Fenstern vorbei. Im goldenen Fenster winkt die Kundschaft:
// Er rollt davor, der Flügel schwebt hinein, Konfetti, der nächste kommt am
// Haken herunter.
export default {
  bereit: () => Boolean(window.LernappKlavierzuegler?.state?.S && window.LernappKlavierzuegler.view.cssW > 0),
  spiele: () => {
    const H = window.LernappKlavierzuegler;
    const st = H.state;
    // Ein festes Haus.
    H.halte(20261222);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot(true);
    H.losGehts();
    // Strasse und erste Stockwerke sind ruhig. Vorgespult wird bis kurz vor
    // das goldene Fenster im fünften Stock – dort beginnt die Aufnahme;
    // danach spielt der Pilot im Takt des Bildes.
    for (let n = 0; n < 20000 && H.kern.mitte(st.S) < H.kern.boden(4) + 1.2 && !st.endet; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Die Lieferung: Der eine Flügel ist eben durchs goldene Fenster, der
  // nächste hängt am Haken. Findet sich das nicht bald, genügt irgendein Moment.
  bildWenn: () => {
    const H = window.LernappKlavierzuegler;
    const st = H.state;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__klzSeit = window.__klzSeit || performance.now();
    if ((performance.now() - window.__klzSeit) / 1000 > 14) return true;
    return Boolean(st.S.lieferung) && st.S.liefert < 0.98 && st.S.liefert > 0.5;
  },
};
