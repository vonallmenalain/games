// Kranhafen: der Abschnitt aus scripts/check-spiele.mjs. Er läuft nicht für sich,
// sondern nur dort, zwischen den anderen Abschnitten (er braucht browser, pruefe …).

  // --- 4g15. Kranhafen: jeder Auftrag schaffbar, und ein Fehlwurf beendet die Runde --
  // Jedes Schiff bringt einen Auftrag, schon das erste: Jeder der fünf
  // kommt einmal (Hochhaus, Treppe, Sortieren, Eilfracht, Gefahrgut), dann
  // ein Schiff zum Durchatmen, das nur gestapelt werden will, wieder alle.
  // Ist das erste Schiff eine Eilfracht, läuft ihre Uhr erst ab dem ersten
  // Tipp. Ein Autopilot spielt
  // mehrere gewürfelte Häfen über vierzehn Schiffe: Er lässt los, wenn der
  // Container perfekt auf einem Platz landen würde, auf den er gehört
  // (vorhersage). Findet er acht Sekunden lang keinen Augenblick dafür,
  // verlangt der Hafen mehr, als ein Kind kann. Er erfüllt jeden Auftrag
  // makellos – die Eilfracht in ihrer Zeit – und bekommt jedes Mal den
  // Bonus. Ein ungenauer, der nach einer Sekunde nimmt, was nicht knapp ist,
  // erfüllt ebenso jeden Auftrag, nur nicht jeden makellos – auch beim
  // Sortieren, wo die Zellführungen die Stapel gerade halten. Wer beim Sortieren
  // einen Container auf die falsche Farbe stellt, verpatzt den Auftrag
  // (kein Bonus), spielt aber weiter; eine Eilfracht, die man verstreichen
  // lässt, legt halbvoll ab. Perfekt zählt doppelt bis vierfach. Und wer
  // danebenwirft, sieht den Container ins Wasser gehen – das Ende, mit
  // Ergebnis.
  {
    const { kontext, seite } = await neueSeite({ width: 1000, height: 640 });
    await seite.goto(`${BASIS}/kranhafen`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappKranhafen?.state, null, { timeout: 8000 });
    const spielen = (modus, laeufe) => seite.evaluate(({ modus, laeufe }) => {
      const K = window.LernappKranhafen;
      const raus = [];
      for (let lauf = 0; lauf < laeufe; lauf += 1) {
        document.querySelector(".cm-bar-left .cm-icon-again").click();
        const st = K.state;
        const auftraege = [];
        let sch = null;
        let punkteVorher = 0;
        let warten = 0;
        let laengste = 0;
        let falsch = false;
        for (let n = 0; n < 2000000 && st.phase !== "ende" && st.schiffNr < 14; n += 1) {
          if (st.schiff !== sch) {
            if (sch) auftraege.push({ art: sch.plan.art, kisten: sch.kisten, platz: sch.plan.platz, verpatzt: sch.verpatzt, makellos: sch.makellos, bonus: st.punkte - punkteVorher });
            sch = st.schiff;
          }
          const art = st.schiff.plan.art;
          const v = K.vorhersage();
          if (modus === "lassen" && art === "eilfracht") {
            // Vor dem ersten Tipp läuft die Uhr der Eilfracht noch nicht:
            // Kommt sie als erstes Schiff, startet ein Tipp die Runde, solange
            // sich der erste Container noch absenkt – fallen lässt er ihn nicht.
            if (st.phase === "bereit" && st.kiste && st.uhr - st.kiste.spawn < K.EINZUG) K.druecken();
            K.takt(1 / 120);
            continue;
          }
          if (v) {
            warten += 1 / 120;
            let gut = v.passt && !v.daneben && (v.perfekt || (modus !== "genau" && warten > 1 && !v.knapp));
            // Beim Sortieren gibt es immer einen falschen Platz.
            const mehr = art === "sortieren";
            if (modus === "falsch" && mehr && !falsch) gut = !v.daneben && !v.passt && !v.knapp;
            if (gut) {
              if (modus === "falsch" && mehr && !falsch) falsch = true;
              laengste = Math.max(laengste, warten);
              warten = 0;
              punkteVorher = st.punkte;
              K.druecken();
            }
          }
          if (warten > 8) break;
          K.takt(1 / 120);
        }
        raus.push({ phase: st.phase, schiffe: st.schiffNr, kisten: st.kisten, punkte: st.punkte, laengste: Math.round(Math.max(laengste, warten) * 10) / 10, auftraege });
      }
      return raus;
    }, { modus, laeufe });
    // Der Bonus kommt mit dem letzten Container eines Schiffs: Was dieser
    // Tipp brachte, ist sein Wert (1 bis 4) und der Bonus (5 oder 10).
    const bonusVon = (a) => (a.bonus >= 5 ? a.bonus : 0);
    const genau = await spielen("genau", 4);
    const folgeOk = genau.every((l) => {
      const arten = l.auftraege.map((a) => a.art);
      const runde = (von) => new Set(arten.slice(von, von + 5)).size === 5 && !arten.slice(von, von + 5).includes("stapeln");
      return runde(0) && arten[5] === "stapeln" && runde(6);
    });
    pruefe(folgeOk, `Kranhafen: Die Aufträge kommen nicht von Anfang an jeder einmal, dann ein Schiff zum Stapeln – ${JSON.stringify(genau.map((l) => l.auftraege.map((a) => a.art)))}`);
    // Die Eilfracht als erstes Schiff: Vor dem ersten Tipp steht ihre Uhr.
    const ersteEil = await seite.evaluate(() => {
      const K = window.LernappKranhafen;
      const st = K.state;
      for (let n = 0; n < 200 && st.schiff.plan.art !== "eilfracht"; n += 1) document.querySelector(".cm-bar-left .cm-icon-again").click();
      if (st.schiff.plan.art !== "eilfracht") return null;
      for (let n = 0; n < 120 * 30; n += 1) K.takt(1 / 120);
      const vorher = { phase: st.phase, rest: st.schiff.frist - st.uhr };
      K.druecken();
      return { vorher, nachher: Math.round((st.schiff.frist - st.uhr) * 100) / 100, zeit: st.schiff.plan.zeit, phase: st.phase };
    });
    pruefe(ersteEil && ersteEil.vorher.phase === "bereit" && ersteEil.phase === "spiel" && Math.abs(ersteEil.nachher - ersteEil.zeit) < 0.05,
      `Kranhafen: Die Uhr einer Eilfracht als erstes Schiff läuft schon vor dem ersten Tipp: ${JSON.stringify(ersteEil)}`);
    pruefe(genau.every((l) => l.phase === "spiel" && l.schiffe >= 14 && l.laengste <= 8),
      `Kranhafen: Der Autopilot kommt nicht auf jedem Hafen durch vierzehn Schiffe – ${JSON.stringify(genau.map((l) => ({ ...l, auftraege: undefined })))}`);
    const auftragGenau = genau.flatMap((l) => l.auftraege.filter((a) => a.art !== "stapeln"));
    pruefe(auftragGenau.length >= 40 && auftragGenau.every((a) => !a.verpatzt && a.makellos && a.kisten === a.platz && a.bonus >= 10),
      `Kranhafen: Ein genauer Autopilot erfüllt nicht jeden Auftrag makellos, mit Bonus: ${JSON.stringify(auftragGenau.filter((a) => a.verpatzt || !a.makellos || a.bonus < 10).slice(0, 4))}`);
    pruefe(genau.every((l) => l.punkte >= l.kisten * 3), `Kranhafen: Perfekt zählt nicht mehrfach: ${JSON.stringify(genau.map((l) => [l.kisten, l.punkte]))}`);
    const ungenau = await spielen("ungenau", 3);
    const auftragUngenau = ungenau.flatMap((l) => l.auftraege.filter((a) => a.art !== "stapeln"));
    pruefe(ungenau.every((l) => l.phase === "spiel" && l.schiffe >= 14) && auftragUngenau.every((a) => !a.verpatzt && a.kisten === a.platz)
      && auftragUngenau.some((a) => !a.makellos),
      `Kranhafen: Ein ungenauer Autopilot erfüllt nicht jeden Auftrag (oder alle makellos): ${JSON.stringify(ungenau.map((l) => ({ ...l, auftraege: l.auftraege.map((a) => `${a.art}${a.verpatzt ? "✗" : a.makellos ? "★" : "✓"}`).join(" ") })))}`);
    const falsch = await spielen("falsch", 2);
    pruefe(falsch.every((l) => l.phase === "spiel" && l.schiffe >= 14 && l.auftraege.filter((a) => a.verpatzt).length === 1
      && l.auftraege.filter((a) => a.verpatzt).every((a) => a.art === "sortieren" && bonusVon(a) === 0 && a.kisten === a.platz)),
      `Kranhafen: Ein falsch gestellter Container verpatzt nicht genau den einen Auftrag, oder die Runde endet: ${JSON.stringify(falsch.map((l) => l.auftraege.map((a) => `${a.art}${a.verpatzt ? "✗" : "✓"}${a.bonus}`).join(" ")))}`);
    const lassen = await spielen("lassen", 2);
    pruefe(lassen.every((l) => l.phase === "spiel" && l.schiffe >= 14 && l.auftraege.filter((a) => a.art === "eilfracht").every((a) => a.verpatzt && a.kisten === 0)),
      `Kranhafen: Eine Eilfracht, die man verstreichen lässt, legt nicht leer ab: ${JSON.stringify(lassen.map((l) => l.auftraege.filter((a) => a.art === "eilfracht")))}`);
    // Nichts darf hängen bleiben. Ein Container, der neben einem Stapel
    // tiefer fällt als dessen Unterkante – auch wenn ihn Wind gegen den
    // Stapel drückt –, ist daneben: Bis November 2026 prallte er dort noch
    // an den Containern darüber ab und fiel unsichtbar ewig weiter, und es
    // kam kein neuer. Fehlt der Container doch einmal, hängt sofort ein
    // neuer da (der Wächter); fällt einer zu lange, ist er daneben.
    const wache = await seite.evaluate(() => {
      const K = window.LernappKranhafen;
      const st = K.state;
      const raus = {};
      const bisZweiStehen = () => {
        document.querySelector(".cm-bar-left .cm-icon-again").click();
        for (let n = 0; n < 200000 && !(st.stapel.length >= 2 && st.kiste && !st.kiste.fallend && st.uhr - st.kiste.spawn > 0.5); n += 1) {
          const v = K.vorhersage();
          if (v && v.passt && v.perfekt) K.druecken();
          K.takt(1 / 120);
        }
      };
      for (const seite of [-1, 1]) {
        bisZweiStehen();
        const ob = st.stapel[st.stapel.length - 1];
        const x = K.schiffX(st.schiff, st.uhr) + ob.off + seite * 47;
        st.kiste.fallend = true;
        st.kiste.f = { x, y: K.spalteY(ob.spalte) - 3 * 20 - 10, vx: 0, vy: -100, aw: -seite * 1e5, uhr: st.uhr, los: st.uhr, neig: 0, wartet: false };
        for (let n = 0; n < 120 && st.phase !== "ende"; n += 1) K.takt(1 / 120);
        raus[`unter${seite}`] = st.phase;
      }
      bisZweiStehen();
      st.kiste = null;
      K.takt(1 / 120);
      raus.fehlt = Boolean(st.kiste) && !st.kiste.fallend && st.phase === "spiel";
      if (!st.kiste) return raus;
      st.kiste.spawn = st.uhr - 1;
      st.kiste.fallend = true;
      st.kiste.f = { x: 0, y: 1e7, vx: 0, vy: 0, aw: 0, uhr: st.uhr, los: st.uhr, neig: 0, wartet: false };
      for (let n = 0; n < 120 * 7 && st.phase !== "ende"; n += 1) K.takt(1 / 120);
      raus.ewig = st.phase;
      return raus;
    });
    pruefe(wache.unter1 === "ende" && wache["unter-1"] === "ende" && wache.fehlt && wache.ewig === "ende",
      `Kranhafen: Ein Container kann ewig fallen oder fehlen: ${JSON.stringify(wache)}`);
    await seite.evaluate(() => document.querySelector(".cm-bar-left .cm-icon-again").click());
    const ende = await seite.evaluate(() => {
      const K = window.LernappKranhafen;
      const st = K.state;
      for (let n = 0; n < 20000 && st.phase !== "ende"; n += 1) {
        const v = K.vorhersage();
        if (v && v.daneben) K.druecken();
        K.takt(1 / 120);
      }
      return st.phase;
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    const zahl = await seite.evaluate(() => document.querySelector(".cm-result-score")?.textContent);
    pruefe(ende === "ende" && zahl === "0", `Kranhafen: Ein Fehlwurf beendet die Runde nicht mit Ergebnis: ${ende} / ${zahl}`);
    await kontext.close();
  }
