// Töpferscheibe: Der eingebaute Pilot zieht Gefäss um Gefäss von der Scheibe,
// jedes fährt durchs Feuer, bekommt seine Glasur und landet im Regal. Das Bild
// zeigt den Augenblick, in dem der nasse Ton halb am leuchtenden Umriss
// hinaufgewachsen ist – das Regal schon voll, die Sonne tief.
export default {
  bereit: () => Boolean(window.LernappToepferscheibe?.state?.S && window.LernappToepferscheibe.view.cssW > 0),
  spiele: () => {
    const H = window.LernappToepferscheibe, st = H.state;
    // Ein fester Fahrplan.
    H.halte(7);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    // Ohne die Hinweise für Neue.
    st.neuling = false;
    H.autopilot({ warten: 0.2, eile: 1.2 });
    H.losGehts();
    for (const t of ["exz", "katze", "weich", "kurz", "lampe"]) st.gezeigt.add(t);
    for (let n = 0; n < 9000 && st.S.k < 8 && !st.endet; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 900,
  // Der Augenblick: Gefäss 14 in der goldenen Stunde, der Ton zu zwei Dritteln
  // oben. Bis dahin wird vorgespult, dann steht das Bild still, bis es
  // aufgenommen ist.
  bildWenn: () => {
    const H = window.LernappToepferscheibe, st = H.state;
    if (window.__toeSteht) return true;
    window.requestAnimationFrame = () => 0;
    for (let n = 0; n < 20000 && !st.endet && !(st.S.k === 14 && st.S.wechsel <= 0 && st.S.h > st.S.T.H * 0.68); n += 1) H.takt(1 / 120);
    // Das Regal rückt sich in jedem Bild zurecht.
    for (let i = 0; i < 24; i += 1) H.zeichnen();
    document.querySelector(".toe-hinweis")?.classList.remove("toe-da");
    window.__toeSteht = true;
    return true;
  },
};
