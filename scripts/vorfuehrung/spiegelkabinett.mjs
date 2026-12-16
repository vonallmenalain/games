// Spiegelkabinett: Der eingebaute Pilot klappt die Spiegel, der Lichtstrahl
// biegt Feld für Feld durchs Brett und läuft durch die Kristalle. Das Bild
// zeigt ihn in dem Moment, in dem er einen Kristall aufleuchten lässt – mit
// ein paar Ecken hinter sich und den ersten festen Spiegeln auf dem Brett.
export default {
  bereit: () => Boolean(window.LernappSpiegelkabinett?.state?.S && window.LernappSpiegelkabinett.view.cssW > 0),
  spiele: () => {
    const H = window.LernappSpiegelkabinett;
    const st = H.state;
    // Ein festes Brett.
    H.halte(20261216);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    H.autopilot(true);
    // Ohne den Hinweis für Neue: Das Bild zeigt das Spiel.
    st.neuling = false;
    H.losGehts();
    // Vorgespult wird bis zum siebten Kristall (der erste feste Spiegel
    // steht dann, der Strahl ist schneller); danach spielt der Pilot im Takt
    // des Bildes.
    for (let n = 0; n < 60 * 120 && st.S.k < 7 && !st.endet; n += 1) H.takt(1 / 60);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Ein Kristall leuchtet gerade auf. Findet sich das nicht bald, genügt
  // irgendein Moment.
  bildWenn: () => {
    const H = window.LernappSpiegelkabinett;
    const st = H.state;
    if (st.phase !== "spiel" || st.endet) return false;
    window.__spkSeit = window.__spkSeit || performance.now();
    if ((performance.now() - window.__spkSeit) / 1000 > 12) return true;
    const seit = st.zeit - st.kristallSeit;
    return seit > 0.08 && seit < 0.2;
  },
};
