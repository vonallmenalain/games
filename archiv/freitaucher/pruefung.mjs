// Freitaucher: der Abschnitt aus scripts/check-spiele.mjs. Er läuft nicht für sich,
// sondern nur dort, zwischen den anderen Abschnitten (er braucht browser, pruefe …).

  // --- 4g24. Freitaucher: schaffbar, und wer zu lange unten bleibt, ist draussen ----
  // Oben trägt das Wasser, in NEUTRAL Metern schwebt der Taucher, tiefer
  // sinkt er. Ein Autopilot taucht mehrere gewürfelte Runden: Er nimmt die
  // Muschel, die am meisten bringt für den Weg, und kehrt um, wenn das Netz
  // zwei trägt oder die Luft knapp wird. Er kommt durch alle fünf
  // Tauchgänge ohne Blackout und bringt fast jedes Mal Perlen herauf – die
  // Plätze verlangen nichts Unmögliches. Wer nach dem Start nichts tut,
  // treibt an der Oberfläche, und Platz um Platz wird ausgelassen: die Runde
  // endet von selbst, mit null. Wer nur hinunter schwimmt, hat einen
  // Blackout – das Netz ist weg. Die Pfeiltasten schwimmen in ihre Richtung.
  // Und ein Lauf, angeschaut, an denselben Plätzen mit derselben Zahl.
  {
    const { kontext, seite } = await neueSeite({ width: 844, height: 390 });
    await seite.goto(`${BASIS}/freitaucher`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappFreitaucher?.state?.taucher && window.LernappFreitaucher.view.cssW > 0, null, { timeout: 8000 });
    const auf = await seite.evaluate(() => {
      const F = window.LernappFreitaucher;
      return { oben: F.auftrieb(0), schwebe: F.auftrieb(F.NEUTRAL), tief: F.auftrieb(30), werte: [5, 15, 25, 30, 40].map(F.wertBei).join(",") };
    });
    pruefe(auf.oben > 0.5 && Math.abs(auf.schwebe) < 1e-9 && auf.tief < -1 && auf.werte === "1,2,3,5,8",
      `Freitaucher: Auftrieb oder Wert der Perlen stimmen nicht: ${JSON.stringify(auf)}`);
    const PILOT = `(F, st) => {
      const t = st.taucher;
      const p = st.platz;
      if (st.schritt !== "oben" && st.schritt !== "tauchen") { F.lass(); return; }
      const d = -t.y;
      const h = F.haende(t);
      // Das Ziel: die Muschel, die am meisten bringt für den Weg dorthin –
      // und nur, wenn die Luft für hin und zurück reicht.
      const kosten = (m) => 0.05 + Math.hypot(m.x - t.x, m.y - t.y) * 0.018 + m.tiefe * 0.017;
      const offen = p.muscheln.filter((m) => !m.leer && kosten(m) < t.luft - 0.12);
      offen.sort((a, b) => b.wert / kosten(b) - a.wert / kosten(a));
      const ziel = offen[0];
      const hinauf = !ziel || st.netz.length >= 2 || (st.schritt === "tauchen" && t.luft < st.bedarf + 0.15);
      // Liegt ein Fels im Weg, erst über ihn hinweg.
      const umweg = (zx, zy) => {
        for (const f of p.felsen) {
          const ax = zx - t.x;
          const ay = zy - t.y;
          const l2 = ax * ax + ay * ay || 1;
          const u = ((f.x - t.x) * ax + (f.y - t.y) * ay) / l2;
          if (u < 0 || u > 1) continue;
          if (Math.hypot(t.x + ax * u - f.x, t.y + ay * u - f.y) < f.r + 0.9) return { x: f.x + (t.x < f.x ? -1 : 1) * (f.r + 0.8), y: f.y + f.r + 1.4 };
        }
        return { x: zx, y: zy };
      };
      if (hinauf) {
        if (d < 0.4) { F.lass(); return; }
        const w = umweg(t.x, 0.5);
        F.schwimme(w.x - t.x, w.y - t.y);
        return;
      }
      const w = umweg(ziel.x, ziel.y + 0.25);
      const dx = w.x - h.x;
      const dy = w.y - h.y;
      // Unter der Schwebetiefe sinkt er von selbst: gleiten, solange es
      // ohnehin hinuntergeht.
      if (d > F.NEUTRAL + 2 && dy < -3 && Math.abs(dx) < 3 && t.vy < -1.2) { F.lass(); return; }
      F.schwimme(dx, dy);
    }`;
    const runden = await seite.evaluate((quelle) => {
      const pilot = new Function(`return (${quelle})`)();
      const F = window.LernappFreitaucher;
      const st = F.state;
      const raus = [];
      for (let lauf = 0; lauf < 5; lauf += 1) {
        document.querySelector(".cm-bar-left .cm-icon-again").click();
        F.schwimme(0, -1);
        for (let n = 0; st.phase !== "ende" && n < 200000; n += 1) {
          pilot(F, st);
          F.takt(1 / 120);
        }
        F.lass();
        raus.push({ phase: st.phase, aus: st.aus, punkte: st.punkte, ergebnisse: st.ergebnisse });
      }
      return raus;
    }, PILOT);
    // Die Riffe sind gewürfelt: In 22 von 3000 Runden verhedderte sich der
    // Autopilot an einem Felsen (Januar 2027). Darum zählen vier von fünf.
    pruefe(runden.every((r) => r.phase === "ende") && runden.filter((r) => r.aus === "fertig" && r.ergebnisse.length === 5 && r.punkte >= 6 && r.ergebnisse.filter((x) => x > 0).length >= 4).length >= 4,
      `Freitaucher: Der Autopilot kommt nicht ohne Blackout mit Perlen durch fünf Tauchgänge – ${JSON.stringify(runden)}`);

    // Wer nichts tut: Ein Druck zum Start, dann treibt er oben – jeder Platz
    // wird ausgelassen, und die Runde endet von selbst.
    const nichts = await seite.evaluate(() => {
      const F = window.LernappFreitaucher;
      const st = F.state;
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      F.schwimme(0, -1);
      F.takt(1 / 120);
      F.lass();
      for (let n = 0; st.phase !== "ende" && n < 40000; n += 1) F.takt(1 / 120);
      return { phase: st.phase, punkte: st.punkte, ergebnisse: st.ergebnisse.join(","), zahl: document.querySelector(".cm-result-score")?.textContent };
    });
    pruefe(nichts.phase === "ende" && nichts.punkte === 0 && nichts.ergebnisse === "0,0,0,0,0" && nichts.zahl !== undefined,
      `Freitaucher: Wer nichts tut, kommt nicht von selbst ans Ende: ${JSON.stringify(nichts)}`);

    // Nur hinunter: Blackout, das Netz ist weg.
    const unten = await seite.evaluate(() => {
      const F = window.LernappFreitaucher;
      const st = F.state;
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      F.schwimme(0.6, -1);
      let tiefe = 0;
      for (let n = 0; st.phase !== "ende" && n < 40000; n += 1) { F.takt(1 / 120); tiefe = Math.max(tiefe, -st.taucher.y); }
      F.lass();
      return { phase: st.phase, aus: st.aus, punkte: st.punkte, nr: st.nr, tiefe: Math.round(tiefe) };
    });
    // Unter Wasser war er: Der Grund liegt nie höher als 2,5 m (am Ufer, mit
    // Wellen im Grund, bleibt er dort an einer Kuppe hängen – in rund 3 %
    // der Welten bei knapp 4 m).
    pruefe(unten.phase === "ende" && unten.aus === "blackout" && unten.punkte === 0 && unten.nr === 0 && unten.tiefe >= 2,
      `Freitaucher: Wer unten bleibt, hat keinen Blackout: ${JSON.stringify(unten)}`);

    // Die Pfeiltasten: Pfeil hinunter schwimmt hinunter, Pfeil links dazu
    // schräg; Loslassen gleitet.
    await seite.evaluate(() => document.querySelector(".cm-bar-left .cm-icon-again").click());
    const lage = () => seite.evaluate(() => ({ halten: window.LernappFreitaucher.state.halten, r: window.LernappFreitaucher.state.richtung && [Math.round(window.LernappFreitaucher.state.richtung.x * 100), Math.round(window.LernappFreitaucher.state.richtung.y * 100)] }));
    const schritte = [];
    await seite.keyboard.down("ArrowDown");
    schritte.push(await lage());
    await seite.keyboard.down("ArrowLeft");
    schritte.push(await lage());
    await seite.keyboard.up("ArrowDown");
    await seite.keyboard.up("ArrowLeft");
    schritte.push(await lage());
    const soll = [{ halten: true, r: [0, -100] }, { halten: true, r: [-71, -71] }, { halten: false, r: null }];
    pruefe(JSON.stringify(schritte) === JSON.stringify(soll), `Freitaucher: Die Pfeiltasten schwimmen nicht in ihre Richtung: ${JSON.stringify(schritte)}`);
    await kontext.close();
  }
  {
    // Ein Lauf in echter Zeit – zwei Tauchgänge mit Perlen, dann einer bis
    // zum Blackout –, aufgezeichnet und angeschaut: dieselben Plätze, am
    // Schluss dieselbe Zahl.
    const { kontext, seite } = await neueSeite({ width: 844, height: 390 });
    await seite.addInitScript(() => {
      if (sessionStorage.getItem("__taucher")) return;
      sessionStorage.setItem("__taucher", "1");
      localStorage.setItem("mini.name", "Zora");
    });
    await seite.goto(`${BASIS}/freitaucher`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappFreitaucher?.state?.taucher && window.LernappFreitaucher.view.cssW > 0, null, { timeout: 8000 });
    const PILOT = `(F, st) => {
      const t = st.taucher;
      const p = st.platz;
      if (st.schritt !== "oben" && st.schritt !== "tauchen") { F.lass(); return; }
      const d = -t.y;
      const h = F.haende(t);
      // Das Ziel: die Muschel, die am meisten bringt für den Weg dorthin –
      // und nur, wenn die Luft für hin und zurück reicht.
      const kosten = (m) => 0.05 + Math.hypot(m.x - t.x, m.y - t.y) * 0.018 + m.tiefe * 0.017;
      const offen = p.muscheln.filter((m) => !m.leer && kosten(m) < t.luft - 0.12);
      offen.sort((a, b) => b.wert / kosten(b) - a.wert / kosten(a));
      const ziel = offen[0];
      const hinauf = !ziel || st.netz.length >= 2 || (st.schritt === "tauchen" && t.luft < st.bedarf + 0.15);
      // Liegt ein Fels im Weg, erst über ihn hinweg.
      const umweg = (zx, zy) => {
        for (const f of p.felsen) {
          const ax = zx - t.x;
          const ay = zy - t.y;
          const l2 = ax * ax + ay * ay || 1;
          const u = ((f.x - t.x) * ax + (f.y - t.y) * ay) / l2;
          if (u < 0 || u > 1) continue;
          if (Math.hypot(t.x + ax * u - f.x, t.y + ay * u - f.y) < f.r + 0.9) return { x: f.x + (t.x < f.x ? -1 : 1) * (f.r + 0.8), y: f.y + f.r + 1.4 };
        }
        return { x: zx, y: zy };
      };
      if (hinauf) {
        if (d < 0.4) { F.lass(); return; }
        const w = umweg(t.x, 0.5);
        F.schwimme(w.x - t.x, w.y - t.y);
        return;
      }
      const w = umweg(ziel.x, ziel.y + 0.25);
      const dx = w.x - h.x;
      const dy = w.y - h.y;
      // Unter der Schwebetiefe sinkt er von selbst: gleiten, solange es
      // ohnehin hinuntergeht.
      if (d > F.NEUTRAL + 2 && dy < -3 && Math.abs(dx) < 3 && t.vy < -1.2) { F.lass(); return; }
      F.schwimme(dx, dy);
    }`;
    const welt = await seite.evaluate(() => window.LernappFreitaucher.weltText());
    await seite.evaluate((quelle) => new Promise((fertig) => {
      const pilot = new Function(`return (${quelle})`)();
      const F = window.LernappFreitaucher;
      const st = F.state;
      F.schwimme(0, -1);
      const lauf = () => {
        if (st.phase !== "spiel") { fertig(); return; }
        if (st.nr < 2) pilot(F, st); else F.schwimme(0.6, -1);
        requestAnimationFrame(lauf);
      };
      requestAnimationFrame(lauf);
    }), PILOT);
    await seite.waitForSelector(".cm-result-score", { timeout: 120000 }).catch(() => {});
    await seite.waitForFunction(() => [...(window.__miniGeister?.keys?.() || [])].some((k) => k.startsWith("freeDive_")), null, { timeout: 4000 }).catch(() => {});
    const gespielt = await seite.evaluate(() => {
      const kennung = localStorage.getItem("mini.id");
      const geist = window.__miniGeister?.get(`freeDive_${kennung}`) || null;
      let d = null;
      try { d = JSON.parse(geist?.bahn || "null"); } catch { d = null; }
      const st = window.LernappFreitaucher.state;
      return { kennung, saat: d?.s ?? null, mitOrt: Boolean(window.LernappGeist.entpacke(geist?.bahn)?.c), punkte: geist?.punkte || 0, gezaehlt: st.punkte, aus: st.aus, nr: st.nr };
    });
    pruefe(gespielt.kennung && Number.isInteger(gespielt.saat) && gespielt.mitOrt && gespielt.punkte > 0 && gespielt.punkte === gespielt.gezaehlt && gespielt.aus === "blackout" && gespielt.nr === 2,
      `Freitaucher: Der Lauf wird nicht mit Saat, Ort und Richtung hinterlegt: ${JSON.stringify(gespielt)}`);
    await seite.goto(`${BASIS}/freitaucher?zuschauen=${gespielt.kennung}`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappFreitaucher?.state?.phase === "zuschauen", null, { timeout: 8000 }).catch(() => {});
    const zu = await seite.evaluate(() => ({ phase: window.LernappFreitaucher.state.phase, welt: window.LernappFreitaucher.weltText() }));
    pruefe(zu.phase === "zuschauen" && zu.welt === welt,
      `Freitaucher: Beim Zuschauen entstehen andere Plätze:\n  gespielt ${welt}\n  angeschaut ${JSON.stringify(zu)}`);
    // Gleich nach der Schwelle (UNTEN_AB, 1,5 m) pendelt er noch um sie –
    // gewartet wird, bis er wirklich darunter ist.
    await seite.waitForFunction(() => window.LernappFreitaucher.state.schritt === "tauchen" && -window.LernappFreitaucher.state.taucher.y > 1.5, null, { timeout: 15000 }).catch(() => {});
    const unterwegs = await seite.evaluate(() => ({ schritt: window.LernappFreitaucher.state.schritt, tiefe: -window.LernappFreitaucher.state.taucher.y }));
    pruefe(unterwegs.schritt === "tauchen" && unterwegs.tiefe > 1.5, `Freitaucher: Beim Zuschauen taucht er nicht ab: ${JSON.stringify(unterwegs)}`);
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 120000 }).catch(() => {});
    const schluss = await seite.evaluate(() => ({ punkte: window.LernappFreitaucher.state.punkte, nr: window.LernappFreitaucher.state.nr, tafel: Boolean(document.querySelector(".gz-tafel:not([hidden]) .gz-nochmal")) }));
    pruefe(schluss.tafel && schluss.punkte === gespielt.punkte && schluss.nr === 2,
      `Freitaucher: Am Ende des angeschauten Laufs steht nicht dieselbe Zahl (oder keine Tafel): ${JSON.stringify({ ...schluss, gespielt: gespielt.punkte })}`);
    await kontext.close();
  }
