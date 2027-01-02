// Dünnes Eis: der Abschnitt aus scripts/check-spiele.mjs. Er läuft nicht für sich,
// sondern nur dort, zwischen den anderen Abschnitten (er braucht browser, pruefe …).

  // --- 4g59. Dünnes Eis: halten lenkt, die Laternen geben Schwung – und immer zu schaffen ----
  // Ein genauer Autopilot fährt in vier festen Seen zwei Minuten weit und
  // holt dabei Laterne um Laterne; jede gibt Schwung, dünnes Eis bremst. Die
  // Elemente kommen einzeln: erst dünnes Eis, dann ein Loch – das erste
  // allein –, dann das erste Lochfeld quer über den See, still davor, und
  // erst weiter hinten die zweite Durchfahrt mit der Laterne darin. Der Weg
  // hält immer Abstand zu jedem Loch und bleibt auf dem Eis. Wer nichts tut,
  // wird nach einer Weile vom Eis eingeholt oder fährt ins Wasser; wer ins
  // Loch lenkt, fällt hinein. Ohne Laternen gleitet sie langsamer, als die
  // Kante nachkommt. Nachgebildete Spieler mit wenig Verzug und Streuung
  // kommen klar weiter als solche mit viel – und auch die scheitern nicht in
  // den ersten Sekunden.
  {
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.goto(`${BASIS}/duenneseis`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappDuennesEis?.view?.cssW > 0 && window.LernappDuennesEis.welt.lat.length > 3, null, { timeout: 8000 });
    const befund = await seite.evaluate(() => {
      const K = window.LernappDuennesEis;
      const st = K.state;
      const neu = () => { document.querySelector(".cm-bar-left .cm-icon-again").click(); };
      const lauf = (saat, an, maxT, unterwegs = null) => {
        K.halte(saat);
        neu();
        K.autopilot(an);
        K.losGehts();
        while (st.phase === "spiel" && st.schritt === "lauf" && st.uhr < maxT) {
          if (unterwegs) unterwegs();
          K.takt(1 / 60);
        }
        const r = { t: Math.round(st.uhr * 10) / 10, z: Math.floor(st.lf.z), punkte: st.punkte, warum: st.sturz?.warum || "" };
        K.autopilot(null);
        return r;
      };
      // Der genaue Pilot – und nebenher, was eine Laterne und was dünnes Eis
      // aus dem Tempo machen.
      const schub = [];
      const duenn = [];
      let vor = null;
      let strecke = null;
      const genau = [1, 2, 3, 4].map((i) => lauf(i * 7919 + 13, { verzug: 0, streu: 0, saat: i * 31 + 7 }, 120, i > 1 ? null : () => {
        const lf = st.lf;
        if (vor) {
          if (st.punkte > vor.p) schub.push(lf.v - vor.v);
          if (lf.duenn && !vor.duenn) strecke = { v0: lf.v, t0: st.uhr };
          if (!lf.duenn && vor.duenn && strecke) {
            if (st.uhr - strecke.t0 >= 0.3) duenn.push(Math.round((vor.v / strecke.v0) * 100) / 100);
            strecke = null;
          }
        }
        vor = { p: st.punkte, v: lf.v, duenn: lf.duenn };
      }));
      schub.sort((a, b) => a - b);
      // Die Seen: welches Element wann zuerst kommt, ob allein, und wie weit
      // der Weg von jedem Loch bleibt.
      const erste = [];
      const allein = [];
      const abstand = [];
      let seitlich = 0;
      for (let i = 1; i <= 4; i += 1) {
        K.halte(i * 7919 + 13);
        neu();
        K.weltBis(1600);
        const fl = K.welt.fl;
        const d = fl.find((f) => f.art === "duenn");
        const l = fl.find((f) => f.art === "loch" && f.wand === undefined);
        const w = fl.find((f) => f.wand !== undefined);
        const fa = K.welt.lat.find((x) => x.falle);
        erste.push({ duenn: Math.round(d?.z ?? 0), loch: Math.round(l?.z ?? 0), wand: Math.round(w?.wand ?? 0), falle: Math.round(fa?.z ?? 0) });
        const luecke = (z, r, liste) => Math.round(Math.min(...liste.map((g) => Math.abs(g.z - z) - g.rz - r)) * 10) / 10;
        allein.push({
          duenn: luecke(d.z, d.rz, fl.filter((g) => g.art === "loch")),
          loch: luecke(l.z, l.rz, fl.filter((g) => g.art === "loch" && g !== l)),
          wand: luecke(w.wand, 1.2, fl.filter((g) => g.wand !== w.wand)),
        });
        let min = Infinity;
        for (const f of fl) {
          if (f.art !== "loch") continue;
          for (let z = f.z - f.rz - 1; z <= f.z + f.rz + 1; z += 0.2) {
            const e = Math.hypot((K.pfadX(z) - f.x) / f.rx, (z - f.z) / f.rz);
            min = Math.min(min, (e - 1) * Math.min(f.rx, f.rz));
          }
        }
        abstand.push(Math.round(min * 100) / 100);
        for (let z = 0; z < 1600; z += 1) seitlich = Math.max(seitlich, Math.abs(K.pfadX(z)));
      }
      const nichts = [1, 2].map((i) => lauf(i * 7919 + 13, null, 80));
      // Wer ins erste Loch lenkt, fällt hinein.
      K.halte(7919 + 13);
      neu();
      K.weltBis(K.Z_LOCH + 80);
      const ziel = K.welt.fl.find((f) => f.art === "loch");
      K.autopilot({ verzug: 0, streu: 0 });
      K.losGehts();
      while (st.schritt === "lauf" && st.lf.z < ziel.z - 14 && st.uhr < 60) K.takt(1 / 60);
      K.autopilot(null);
      while (st.phase === "spiel" && st.schritt === "lauf" && st.uhr < 60) {
        const f = Math.atan2(ziel.x - st.lf.x, Math.max(1, ziel.z - st.lf.z)) - st.lf.phi - st.lf.w * 0.12;
        K.lenke(f > 0.05 ? 1 : f < -0.05 ? -1 : 0);
        K.takt(1 / 60);
      }
      K.lenke(0);
      const hinein = { warum: st.sturz?.warum || "", t: Math.round(st.uhr * 10) / 10, e: Math.round(Math.hypot((st.lf.x - ziel.x) / ziel.rx, (st.lf.z - ziel.z) / ziel.rz) * 100) / 100 };
      // Nachgebildete Spieler: Sie sehen den See um verzug Sekunden zu spät
      // und zielen um streu Meter daneben.
      const median = (liste) => { const l = liste.map((r) => r.t).sort((a, b) => a - b); return l[Math.floor(l.length / 2)]; };
      const fein = [1, 2, 3, 4, 5].map((i) => lauf(i * 104729 + 5, { verzug: 0.25, streu: 0.25, saat: i * 17 + 3 }, 200));
      const grob = [1, 2, 3, 4, 5].map((i) => lauf(i * 104729 + 5, { verzug: 0.48, streu: 0.75, saat: i * 17 + 3 }, 200));
      K.halte(null);
      return {
        genau, schub: Math.round(schub[Math.floor(schub.length / 2)] * 100) / 100, laternen: schub.length, duenn, erste, allein, abstand, seitlich: Math.round(seitlich * 100) / 100,
        nichts, hinein, fein: median(fein), grob: median(grob), grobMin: Math.min(...grob.map((r) => r.t)),
        tempo: [0, 15, 60, 200].map((t) => [Math.round(K.kantenTempo(t) * 10) / 10, Math.round(K.gleitBei(t) * 10) / 10]),
        z: [K.Z_DUENN, K.Z_LOCH, K.Z_FELD, K.Z_FALLE], B: K.B, SCHUB: K.SCHUB,
      };
    });
    pruefe(befund.genau.every((r) => r.t >= 120 && r.warum === "" && r.punkte >= 55),
      `Dünnes Eis: Der Autopilot kommt nicht durch jeden See (oder holt kaum Laternen): ${JSON.stringify(befund.genau)}`);
    pruefe(befund.laternen >= 40 && befund.schub >= befund.SCHUB * 0.8 && befund.duenn.length >= 1 && befund.duenn.every((q) => q <= 0.9),
      `Dünnes Eis: Eine Laterne gibt keinen Schwung, oder dünnes Eis bremst nicht: ${JSON.stringify({ laternen: befund.laternen, schub: befund.schub, duenn: befund.duenn })}`);
    const [zD, zL, zF, zA] = befund.z;
    pruefe(befund.erste.every((e) => e.duenn >= zD && e.duenn < zL && e.loch >= zL && e.loch < zF && e.wand >= zF && e.wand < zA && e.falle >= zA)
      && befund.allein.every((a) => a.duenn >= 20 && a.loch >= 8 && a.wand >= 3),
      `Dünnes Eis: Dünnes Eis, Loch, Lochfeld und zweite Durchfahrt kommen nicht der Reihe nach und zuerst allein: ${JSON.stringify({ erste: befund.erste, allein: befund.allein, z: befund.z })}`);
    pruefe(befund.abstand.every((a) => a >= 0.85) && befund.seitlich <= befund.B - 1,
      `Dünnes Eis: Der Weg kommt einem Loch zu nahe oder verlässt das Eis: ${JSON.stringify({ abstand: befund.abstand, seitlich: befund.seitlich })}`);
    pruefe(befund.nichts.every((r) => (r.warum === "kante" || r.warum === "loch") && r.t > 12) && befund.hinein.warum === "loch" && befund.hinein.e < 1.05,
      `Dünnes Eis: Wer nichts tut oder ins Loch lenkt, endet nicht, wie er soll: ${JSON.stringify({ nichts: befund.nichts, hinein: befund.hinein })}`);
    pruefe(befund.tempo.every(([kante, gleit], i) => gleit < kante && (i === 0 || kante > befund.tempo[i - 1][0])),
      `Dünnes Eis: Ohne Laternen gleitet sie nicht langsamer, als die Kante nachkommt, oder die Kante wird nicht schneller: ${JSON.stringify(befund.tempo)}`);
    pruefe(befund.fein >= 60 && befund.grob <= befund.fein * 0.8 && befund.grobMin >= 12,
      `Dünnes Eis: Genaue Spieler kommen nicht klar weiter als ungenaue (oder die ungenauen scheitern schon in den ersten Sekunden): ${JSON.stringify({ fein: befund.fein, grob: befund.grob, grobMin: befund.grobMin })}`);

    // Gehalten wird mit dem Finger auf einer Hälfte, am Rechner mit den
    // Pfeiltasten (oder A und D): Der erste Druck startet, Loslassen fährt
    // geradeaus, von zweien gilt der zuletzt gekommene – und die Seite
    // bleibt, wo sie ist.
    await seite.evaluate(() => { window.LernappDuennesEis.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); });
    const rahmen = await seite.evaluate(() => { const r = document.querySelector(".di-feld").getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; });
    const lenkt = () => seite.evaluate(() => ({ phase: window.LernappDuennesEis.state.phase, lenk: window.LernappDuennesEis.state.lf.lenk }));
    const bereit = await lenkt();
    await seite.mouse.move(rahmen.l + rahmen.w * 0.25, rahmen.t + rahmen.h * 0.6);
    await seite.mouse.down();
    const links = await lenkt();
    await seite.mouse.up();
    const los = await lenkt();
    await seite.mouse.move(rahmen.l + rahmen.w * 0.75, rahmen.t + rahmen.h * 0.6);
    await seite.mouse.down();
    const rechts = await lenkt();
    await seite.mouse.up();
    await seite.keyboard.down("ArrowLeft");
    const tasteL = await lenkt();
    await seite.keyboard.down("d");
    const beide = await lenkt();
    await seite.keyboard.up("d");
    const wieder = await lenkt();
    await seite.keyboard.up("ArrowLeft");
    const ruhig = { ...(await lenkt()), rollt: await seite.evaluate(() => window.scrollY) };
    pruefe(bereit.phase === "bereit" && links.phase === "spiel" && links.lenk === -1 && los.lenk === 0 && rechts.lenk === 1
      && tasteL.lenk === -1 && beide.lenk === 1 && wieder.lenk === -1 && ruhig.lenk === 0 && ruhig.phase === "spiel" && ruhig.rollt === 0,
      `Dünnes Eis: Finger oder Tasten lenken nicht, wie sie sollen: ${JSON.stringify({ bereit, links, los, rechts, tasteL, beide, wieder, ruhig })}`);

    // Nun tut sie nichts mehr: Das Eis holt sie ein (oder sie fährt ins
    // Wasser), und kurz darauf steht die Tafel da.
    await seite.evaluate(() => { const K = window.LernappDuennesEis; for (let n = 0; n < 1e5 && K.state.schritt === "lauf"; n += 1) K.takt(1 / 60); });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    const ende = await seite.evaluate(() => ({ zahl: document.querySelector(".cm-result-score")?.textContent, label: document.querySelector(".cm-result-label")?.textContent || "", text: document.querySelector(".cm-result-detail")?.textContent || "", phase: window.LernappDuennesEis.state.phase, warum: window.LernappDuennesEis.state.sturz?.warum || "" }));
    pruefe(ende.phase === "ende" && ende.zahl !== undefined && /Laternen/.test(ende.label) && /^(Ins Wasser gefahren|Vom Eis eingeholt) · \d+ m$/.test(ende.text),
      `Dünnes Eis: Nach dem Sturz steht keine Tafel mit Laternen und Grund da: ${JSON.stringify(ende)}`);
    const ohneRegel = await klassenOhneRegel(seite);
    pruefe(ohneRegel.length === 0, `Dünnes Eis: Klassen ohne Regel: ${ohneRegel.join(", ")}`);
    await kontext.close();
  }
  {
    // Ein eigener Lauf, angeschaut: Er wird mit der Saat seines Sees
    // aufgezeichnet, und wer ihn anschaut, sieht denselben See, die
    // Läuferin dort, wo sie war (nie im Wasser), dieselben Laternen
    // aufleuchten und am Schluss denselben Sturz – dann die Tafel.
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.addInitScript(() => {
      if (sessionStorage.getItem("__duenneseis")) return;
      sessionStorage.setItem("__duenneseis", "1");
      localStorage.setItem("mini.name", "Reto");
    });
    await seite.goto(`${BASIS}/duenneseis`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappDuennesEis?.view?.cssW > 0, null, { timeout: 8000 });
    // Der Pilot holt acht Laternen, dann tut er nichts mehr. Die Aufzeichnung
    // läuft nach der Spielzeit – das geht auch im Zeitraffer.
    const spur = await seite.evaluate(() => {
      const K = window.LernappDuennesEis;
      const st = K.state;
      const weg = [];
      K.autopilot({ verzug: 0, streu: 0 });
      K.losGehts();
      let an = true;
      for (let n = 0; n < 1e5 && st.schritt === "lauf"; n += 1) {
        if (an && st.punkte >= 8) { K.autopilot(null); an = false; }
        K.takt(1 / 60);
        weg.push([Math.round(st.uhr * 1000), st.lf.x, st.lf.z]);
      }
      return weg;
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForFunction(() => [...(window.__miniGeister?.keys?.() || [])].some((k) => k.startsWith("thinIce_")), null, { timeout: 4000 }).catch(() => {});
    const gespielt = await seite.evaluate(() => {
      const st = window.LernappDuennesEis.state;
      const kennung = localStorage.getItem("mini.id");
      const geist = window.__miniGeister?.get(`thinIce_${kennung}`) || null;
      let d = null;
      try { d = JSON.parse(geist?.bahn || "null"); } catch { d = null; }
      const lauf = window.LernappGeist.entpacke(geist?.bahn);
      return { kennung, saat: d?.s ?? null, level: geist?.level || "", mitOrt: Boolean(lauf?.a && lauf?.b && lauf?.c), punkte: st.punkte, warum: st.sturz?.warum || "", kurs: window.LernappDuennesEis.kursText(400) };
    });
    pruefe(gespielt.kennung && Number.isInteger(gespielt.saat) && gespielt.level === "t1" && gespielt.mitOrt && gespielt.punkte >= 8 && /^(loch|kante)$/.test(gespielt.warum),
      `Dünnes Eis: Der Lauf wird nicht mit Saat, Weg und Sturz hinterlegt: ${JSON.stringify({ ...gespielt, kurs: undefined })}`);
    await seite.goto(`${BASIS}/duenneseis?zuschauen=${gespielt.kennung}`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappDuennesEis?.state?.phase === "zuschauen", null, { timeout: 8000 }).catch(() => {});
    const kurs = await seite.evaluate(() => window.LernappDuennesEis.kursText(400));
    pruefe(kurs === gespielt.kurs && kurs.length > 300, `Dünnes Eis: Beim Zuschauen entsteht ein anderer See:\n  gespielt ${gespielt.kurs.slice(0, 300)}\n  angeschaut ${kurs.slice(0, 300)}`);
    await seite.evaluate(() => {
      window.__schau = { sturz: 0, tafel: 0, weg: [], nass: 0 };
      const K = window.LernappDuennesEis;
      const st = K.state;
      const f = () => {
        if (st.phase === "zuschauen" && st.schritt === "lauf" && st.uhr > 0.1) {
          window.__schau.weg.push([Math.round(st.uhr * 1000), st.lf.x, st.lf.z]);
          if (K.welt.fl.some((l) => l.art === "loch" && Math.abs(l.z - st.lf.z) < 4 && K.imFleck(l, st.lf.x, st.lf.z, K.GNADE + 0.05))) window.__schau.nass += 1;
        }
        if (!window.__schau.sturz && st.schritt === "sturz") window.__schau.sturz = performance.now();
        if (!window.__schau.tafel && document.querySelector(".gz-tafel:not([hidden])")) window.__schau.tafel = performance.now();
        requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });
    // Beim Zuschauen lenkt niemand.
    await seite.keyboard.down("ArrowLeft");
    const lenk = await seite.evaluate(() => window.LernappDuennesEis.state.lf.lenk);
    await seite.keyboard.up("ArrowLeft");
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const angeschaut = await seite.evaluate(() => {
      const st = window.LernappDuennesEis.state;
      const toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return {
        phase: st.phase, schritt: st.schritt, punkte: st.punkte, warum: st.sturz?.warum || "", tafel: Boolean(document.querySelector(".gz-tafel:not([hidden]) .gz-nochmal")),
        laterneTon: toene.filter((t) => t === "duenneseis.laterne").length, sturzTon: toene.filter((t) => t === "duenneseis.einbruch" || t === "duenneseis.kante").length,
        vorTafel: Math.round((window.__schau.tafel || performance.now()) - window.__schau.sturz), weg: window.__schau.weg, nass: window.__schau.nass,
      };
    });
    // Wie weit die Läuferin beim Zuschauen neben dem Weg von damals fährt.
    const bei = (t) => {
      let lo = 0, hi = spur.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (spur[m][0] <= t) lo = m; else hi = m; }
      const a = spur[lo], b = spur[hi], k = Math.max(0, Math.min(1, (t - a[0]) / Math.max(1, b[0] - a[0])));
      return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    };
    const daneben = angeschaut.weg.map(([t, x, z]) => { const p = bei(t); return Math.hypot(x - p[0], z - p[1]); }).sort((a, b) => a - b);
    const neben = { proben: daneben.length, mitte: Math.round((daneben[Math.floor(daneben.length * 0.5)] ?? 99) * 100) / 100, fast: Math.round((daneben[Math.floor(daneben.length * 0.95)] ?? 99) * 100) / 100 };
    pruefe(angeschaut.phase === "zuschauen" && angeschaut.tafel && angeschaut.punkte === gespielt.punkte && angeschaut.schritt === "sturz" && angeschaut.warum === gespielt.warum && lenk === 0,
      `Dünnes Eis: Beim Zuschauen geschieht nicht dasselbe wie gespielt: ${JSON.stringify({ gespielt: { ...gespielt, kurs: undefined }, angeschaut: { ...angeschaut, weg: undefined }, lenk })}`);
    pruefe(angeschaut.laterneTon >= gespielt.punkte - 1 && angeschaut.laterneTon <= gespielt.punkte && angeschaut.sturzTon === 1 && angeschaut.vorTafel >= 800
      && neben.proben > 200 && neben.mitte <= 0.3 && neben.fast <= 1 && angeschaut.nass === 0,
      `Dünnes Eis: Beim Zuschauen fehlen Laternen oder der Sturz vor der Tafel, oder die Läuferin fährt nicht dort, wo sie war: ${JSON.stringify({ ...angeschaut, weg: undefined, neben })}`);
    await kontext.close();
  }
