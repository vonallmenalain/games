// Windschichten: der Abschnitt aus scripts/check-spiele.mjs. Er läuft nicht für sich,
// sondern nur dort, zwischen den anderen Abschnitten (er braucht browser, pruefe …).

  // --- 4g13. Windschichten: immer ein Weg nach Osten, und ohne Brenner endet die Fahrt -
  // Ein Autopilot fährt mehrere gewürfelte Welten bis 2000 m: Er folgt dem
  // sicheren Weg (zielBei, die Höhe des Messpunkts in der guten Schicht) ein
  // Stück voraus und heizt, wenn die Hülle kühler ist, als es dafür nötig
  // wäre (Wärme → Auftrieb → Steigen, alles mit Verzug). Dabei fällt er nie
  // aus dem guten Wind (langsam), bleibt allem fern (knapp) und der
  // Gewitterfront weit voraus. Wo nicht, verlangt die Welt mehr, als der
  // Ballon kann. Und wer gar nichts drückt, sinkt auf die Wiese – das ist das
  // Ende, mit Ergebnis.
  {
    const { kontext, seite } = await neueSeite({ width: 1000, height: 640 });
    await seite.goto(`${BASIS}/ballon`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappBallon?.state, null, { timeout: 8000 });
    const fahrten = await seite.evaluate(() => {
      const B = window.LernappBallon;
      const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
      const raus = [];
      for (let lauf = 0; lauf < 4; lauf += 1) {
        document.querySelector(".cm-bar-left .cm-icon-again").click();
        const st = B.state;
        B.druecken();
        B.loslassen();
        let knapp = Infinity;
        let front = Infinity;
        let langsam = 0;
        for (let n = 0; st.schritt === "fahrt" && st.meter < 2000 && n < 400000; n += 1) {
          const f = st.f;
          const v = Math.max(40, f.vx);
          let ziel = 0;
          for (const t of [0.3, 0.6, 0.9, 1.2]) ziel += (B.zielBei(f.x + v * t) - B.MESS) / 4;
          const vyZiel = clamp((ziel - f.y) * 1.8, -0.8 * B.VT, 0.8 * B.VT);
          const kraft = B.DAEMPF * vyZiel + (vyZiel - f.vy) * 4;
          if (st.hitze < 0.5 + kraft / (2 * B.AUF)) B.druecken(); else B.loslassen();
          B.takt(1 / 120);
          front = Math.min(front, f.x - st.front.x);
          if (n % 60 === 0) {
            knapp = Math.min(knapp, B.pruefen().knapp);
            if (B.windBei(f.x, f.y + B.MESS) < B.schichtBei(f.x).vGut * 0.9) langsam += 1;
          }
        }
        B.loslassen();
        raus.push({ meter: st.meter, schritt: st.schritt, grund: st.grund, knapp: Math.round(knapp), front: Math.round(front), langsam });
      }
      return raus;
    });
    pruefe(fahrten.every((f) => f.meter >= 2000 && f.schritt === "fahrt" && f.knapp >= 3 && f.front > 300 && f.langsam === 0),
      `Windschichten: Der Autopilot kommt nicht durch jede Welt – ${JSON.stringify(fahrten)}`);
    await seite.evaluate(() => document.querySelector(".cm-bar-left .cm-icon-again").click());
    await seite.evaluate(() => { window.LernappBallon.druecken(); window.LernappBallon.loslassen(); });
    await seite.waitForSelector(".cm-result-score", { timeout: 15000 }).catch(() => {});
    const ende = await seite.evaluate(() => ({
      zahl: document.querySelector(".cm-result-score")?.textContent,
      schritt: window.LernappBallon.state.schritt,
      grund: window.LernappBallon.state.grund,
    }));
    pruefe(ende.schritt === "crash" && ["boden", "berg"].includes(ende.grund) && ende.zahl !== undefined,
      `Windschichten: Ohne Brenner endet die Fahrt nicht am Boden: ${JSON.stringify(ende)}`);
    await kontext.close();
  }
