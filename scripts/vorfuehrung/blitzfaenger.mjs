// Blitzfänger: Auf einer festen Welt spielt zuerst eine unsichere Hand –
// einmal schlägt es ein, und auf einem Dach brennt es. Dann setzt der
// eingebaute Pilot die Ableiter, früh genug für gute Punkte. Das Bild kommt im
// Moment eines Fangs: Der Hauptast fährt grell in den Ableiter, das Dorf ist
// erhellt, darüber steht, was er bringt.
export default {
  bereit: () => Boolean(window.LernappBlitzfaenger?.state?.S && window.LernappBlitzfaenger.view.cssW > 0),
  spiele: () => {
    const H = window.LernappBlitzfaenger;
    const st = H.state;
    // Eine feste Welt.
    H.halte(20261211);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot({ ab: 0.3, streu: 9, saat: 3 });
    H.losGehts();
    for (let n = 0; n < 60000 && st.S.leben > 2 && !st.endet; n += 1) H.takt(1 / 60);
    H.autopilot({ ab: 0.42 });
    // Vorgespult bis nach den ersten Täuschästen; danach spielt der Pilot im
    // Takt des Bildes.
    for (let n = 0; n < 60000 && st.S.gNr < 17 && !st.endet; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Gleich nach einem Fang, wenn das Dorf noch hell ist.
  bildWenn: () => {
    const st = window.LernappBlitzfaenger.state;
    return st.phase === "spiel" && st.S.gNr >= 17 && st.leiter.some((L) => L.fang && L.ein >= 0 && st.zeit - L.ein < 0.035);
  },
};
