// Schneemann im Sommer: Der eingebaute Pilot geht mit dem Schneemann von
// Schatten zu Schatten über den Dorfplatz – unter Schirmen durch, an der
// Promenade vorbei zum Markt und zum Glacestand, über ihm zieht bald der
// Zeppelin. Er tropft schon ein wenig, hinter ihm die nasse Spur.
export default {
  bereit: () => Boolean(window.LernappSchneemann?.state?.S && window.LernappSchneemann.view.cssW > 0),
  spiele: () => {
    const H = window.LernappSchneemann;
    const st = H.state;
    // Ein festes Dorf.
    H.halte(20261211);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot(true);
    H.losGehts();
    // Der Anfang (Linde, Wolken, Brunnen) ist ruhig. Vorgespult wird bis zu
    // den Klappschirmen – dort beginnt die Aufnahme; danach spielt der Pilot
    // im Takt des Bildes.
    for (let n = 0; n < 20000 && st.S.sn.y < 6 * H.K.L && !st.endet; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Er steht zwischen Schirmen oder Ständen im Schatten, ein wenig
  // geschmolzen: So sieht man, worum es geht. Findet sich das nicht bald,
  // genügt irgendein Moment.
  bildWenn: () => {
    const H = window.LernappSchneemann;
    const st = H.state;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__smrSeit = window.__smrSeit || performance.now();
    if ((performance.now() - window.__smrSeit) / 1000 > 12) return true;
    const S = st.S;
    const s = Math.floor(S.sn.y / H.K.L);
    return s >= 7 && s <= 10 && S.sn.schatten && S.sn.k < 0.97 && S.sn.k > 0.6;
  },
};
