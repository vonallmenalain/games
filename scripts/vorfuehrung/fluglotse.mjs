// Fluglotse: Der eingebaute Pilot zieht den Flugzeugen ihre Linien – auf die
// Piste von Süden her, aufs H, auf den See. Das Bild zeigt das Tal in der
// Dämmerung mit mehreren Flugzeugen in der Luft, eines mit frischer Linie.
export default {
  bereit: () => Boolean(window.LernappFluglotse?.state?.S && window.LernappFluglotse.view.cssW > 0),
  spiele: () => {
    const H = window.LernappFluglotse;
    const st = H.state;
    // Eine feste Welt.
    H.halte(20261216);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot(true);
    // Ohne die Hinweise für Neue: Das Bild zeigt den Verkehr.
    st.neuling = false;
    H.losGehts();
    // Vorgespult wird, bis fünf Flugzeuge gekommen sind – dort beginnt die
    // Aufnahme; danach spielt der Pilot im Takt des Bildes.
    for (let n = 0; n < 20000 && st.S.ms < 28000 && !st.endet; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Drei oder mehr in der Luft, und eines zieht gerade seine Linie. Findet
  // sich das nicht bald, genügt irgendein Moment.
  bildWenn: () => {
    const H = window.LernappFluglotse;
    const st = H.state;
    const S = st.S;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__flgSeit = window.__flgSeit || performance.now();
    if ((performance.now() - window.__flgSeit) / 1000 > 8) return true;
    return S.F.filter((F) => !F.land).length >= 3 && S.F.some((F) => !F.land && F.pfad.length - F.pi > 12);
  },
};
