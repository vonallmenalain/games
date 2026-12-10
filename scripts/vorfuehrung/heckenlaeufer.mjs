// Heckenläufer: Der Gärtnerjunge rennt durch das Heckenlabyrinth und tut
// jedes Mal, was als Nächstes dran ist – mitten im Fenster: ab der Laterne abbiegen, über
// die niedrige Hecke springen, unter dem Rosenbogen durchrutschen.
export default {
  bereit: () => Boolean(window.LernappHeckenlaeufer?.welt?.st?.length && window.LernappHeckenlaeufer.view.cssW > 0),
  spiele: () => {
    const K = window.LernappHeckenlaeufer;
    const st = K.state;
    // Scharf bleiben, auch wenn der Rechner für die Aufnahme langsam zeichnet.
    K.guete(1);
    // Ein fester Garten.
    K.halte(20261210);
    document.querySelector(".cm-bar-left .cm-icon-again")?.click();
    const getan = new Set();
    const pilot = () => {
      if (st.phase === "bereit") { K.losGehts(); return; }
      if (st.phase !== "spiel" || st.schritt !== "lauf") return;
      for (const e of K.naechstes()) {
        const id = `${e.art}${e.s.toFixed(2)}`;
        if (getan.has(id)) continue;
        if (st.lf.s >= (e.art === "ecke" ? e.s - K.FENSTER * 0.55 : e.von + (e.bis - e.von) * 0.5)) { getan.add(id); K.wisch(e.wisch); }
      }
    };
    // Die ersten Gänge haben nur Ecken. Vorgespult wird bis kurz vor die
    // erste niedrige Hecke in einem Gang, der aufs Schloss zuläuft – dort
    // beginnt die Aufnahme.
    K.weltBis(40);
    const gang = K.welt.st.find((t) => t.d === 0 && t.hind.some((o) => o.art === "hecke" && o.u > 13));
    const ziel = gang ? gang.hind.find((o) => o.art === "hecke" && o.u > 13).s - 13 : 60;
    window.__hkZiel = ziel + 13;
    for (let n = 0; n < 20000 && st.lf.s < ziel && st.schritt !== "sturz"; n += 1) { pilot(); K.takt(1 / 60); }
    const tick = () => { requestAnimationFrame(tick); pilot(); };
    requestAnimationFrame(tick);
  },
  vorlauf: 300,
  dauer: 10000,
  bild: 300,
  // Er ist mitten im Sprung über der niedrigen Hecke, das Schloss voraus: So
  // sieht man, worum es geht, und wo man ist. Findet sich das nicht bald,
  // genügt irgendein Sprung. Dann bleibt die Zeit stehen – sonst ist er bis
  // zum Bild schon wieder gelandet.
  bildWenn: () => {
    const K = window.LernappHeckenlaeufer;
    const st = K.state;
    const lf = st.lf;
    if (st.phase !== "spiel" || st.schritt !== "lauf" || !lf.luft || st.hinweis) return false;
    window.__hkSeit = window.__hkSeit || performance.now();
    const schoen = (performance.now() - window.__hkSeit) / 1000 > 12 ? lf.y > 0.8 : Math.abs(lf.s - window.__hkZiel) < 1 && lf.y > 0.9;
    if (schoen) window.requestAnimationFrame = () => 0;
    return schoen;
  },
};
