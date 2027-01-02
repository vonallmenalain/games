// Fischteich: der Abschnitt aus scripts/check-spiele.mjs. Er läuft nicht für sich,
// sondern nur dort, zwischen den anderen Abschnitten (er braucht browser, pruefe …).

  // --- 4g64. Fischteich: wer zuerst kam, geht zuerst – jeden antippen, bevor er davonschwimmt ----
  // Die Fische kommen einer nach dem anderen vom Rand und gehen in derselben
  // Reihenfolge wieder. Wer einen antippt, hat ihn: Er taucht weg. Entwischt
  // einer, ist die Runde vorbei. Ruhig am Anfang – ein Fisch, der zweite und
  // dritte gut eine Sekunde danach, langsam und ohne Haken –, dann stetig
  // dichter, schneller und unruhiger. Getippt wird mit dem Finger: Er trifft
  // auch dort, wo der Fisch eben noch war. Der Strom ist eine reine Rechnung
  // aus der Saat: dieselbe Saat, dieselben Fische auf denselben Bahnen, im
  // Turnier für alle und beim Anschauen eines Laufs.
  {
    const { kontext, seite } = await neueSeite({ width: 390, height: 844 }, { handy: true });
    await seite.goto(`${BASIS}/fischteich`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappFischteich?.state?.fische?.length, null, { timeout: 8000 });
    // Der Strom über zwölf Saaten.
    const strom = await seite.evaluate(() => {
      const F = window.LernappFischteich;
      const text = (s) => s.bis(90).filter((f) => f.tIn <= 90).map((f) => `${f.look.id}@${f.tIn.toFixed(3)}/${f.tWeg.toFixed(3)}/${F.ort(f, f.tVoll + 0.3).x.toFixed(4)}`).join(" ");
      const FENSTER = [[0, 8], [20, 40], [40, 60], [60, 80], [80, 100]];
      const fenster = FENSTER.map(() => ({ kommen: 0, tempo: 0, proben: 0, haken: 0, fische: 0 }));
      const raus = {
        gleich: text(F.neuerStrom(4711)) === text(F.neuerStrom(4711)),
        anders: text(F.neuerStrom(4711)) !== text(F.neuerStrom(4712)),
        start: [], zweiter: [], dritter: [], steigtAb: [], fifo: 0, ordnung: 0, aussen: 0, farbeDoppelt: 0, ruhigHaken: 0, ruhigTempo: 0,
      };
      for (let saat = 1; saat <= 12; saat += 1) {
        const s = F.neuerStrom(saat * 7919);
        const alle = s.bis(100).filter((f) => f.tIn < 100);
        raus.start.push(s.imTeich(0).length);
        raus.zweiter.push(Math.round(alle[1].tIn * 100) / 100);
        raus.dritter.push(Math.round((alle[2].tIn - alle[1].tIn) * 100) / 100);
        // Der erste Fisch, der unruhiger oder schneller schwimmt als der erste.
        raus.steigtAb.push(alle.findIndex((f) => F.kurve("unruhe", f.tIn) > 0 || F.kurve("tempo", f.tIn) > F.kurve("tempo", 0)) + 1);
        alle.forEach((f, i) => {
          if (!(f.tIn <= f.tVoll && f.tVoll < f.tAb && f.tAb < f.tWeg && f.tWeg < f.tAus)) raus.ordnung += 1;
          // Wer zuerst kam, geht zuerst – mindestens ABGANG_ABSTAND nach dem vor ihm.
          if (i > 0 && (f.tWeg < alle[i - 1].tWeg + F.ABGANG_ABSTAND - 1e-9 || f.tAb <= alle[i - 1].tAb)) raus.fifo += 1;
          // Solange er nicht kommt oder geht, ist er ganz im Teich.
          let summe = 0;
          let n = 0;
          for (let t = f.tVoll; t < f.tAb; t += 0.05) {
            const o = F.ort(f, t);
            if (o.x < 0.03 || o.x > 0.97 || o.y < 0.03 || o.y > 0.97) { raus.aussen += 1; break; }
            const v = Math.hypot(o.vx, o.vy * 0.8);
            if (t >= f.tVoll + 0.5) { summe += v; n += 1; }
            // Die ersten fünf, solange es ruhig ist: langsam, ohne Haken.
            if (i < 5 && t < 8 && t >= f.tVoll + 0.5) raus.ruhigTempo = Math.max(raus.ruhigTempo, v);
          }
          if (i < 5 && f.weg.some((p) => p.haken && p.t < 8)) raus.ruhigHaken += 1;
          const k = FENSTER.findIndex(([a, b]) => f.tIn >= a && f.tIn < b);
          if (k >= 0) {
            fenster[k].kommen += 1;
            fenster[k].tempo += summe;
            fenster[k].proben += n;
            fenster[k].fische += 1;
            fenster[k].haken += f.weg.filter((p) => p.haken).length;
          }
        });
        for (let t = 0; t < 60; t += 0.25) {
          const farben = s.imTeich(t).map((f) => f.look.farbIndex);
          if (new Set(farben).size !== farben.length) { raus.farbeDoppelt += 1; break; }
        }
      }
      raus.kommen = fenster.map((w, k) => Math.round((w.kommen / 12 / (FENSTER[k][1] - FENSTER[k][0])) * 100) / 100);
      raus.tempo = fenster.map((w) => Math.round((w.tempo / Math.max(1, w.proben)) * 1000) / 1000);
      raus.haken = fenster.map((w) => Math.round((w.haken / Math.max(1, w.fische)) * 100) / 100);
      // Die Kurve: bis zur Steigerung flach, danach stetig – monoton, und in
      // keiner halben Sekunde mehr als 2 % ihrer Spanne.
      raus.kurve = Object.fromEntries(Object.keys(F.KURVE).map((name) => {
        const spanne = F.kurve(name, 140) - F.kurve(name, 0);
        let mono = spanne !== 0;
        let sprung = 0;
        for (let t = 0.5; t <= 140; t += 0.5) {
          const d = F.kurve(name, t) - F.kurve(name, t - 0.5);
          if (d * spanne < 0) mono = false;
          sprung = Math.max(sprung, Math.abs(d / spanne));
        }
        const ruhigBis = [...Array(30).keys()].find((t) => F.kurve(name, t + 0.5) !== F.kurve(name, 0));
        return [name, { mono, sprung: Math.round(sprung * 1000) / 1000, ruhigBis }];
      }));
      return raus;
    });
    pruefe(strom.gleich && strom.anders && strom.start.every((n) => n === 1) && strom.ordnung === 0 && strom.aussen === 0
      && strom.zweiter.every((t) => t >= 1 && t <= 1.5) && strom.dritter.every((t) => t >= 1 && t <= 1.5),
      `Fischteich: Der Strom ist keine reine Rechnung aus der Saat, beginnt nicht mit einem Fisch (der zweite und dritte zügig danach), oder einer schwimmt hinaus, bevor er geht: ${JSON.stringify({ ...strom, kurve: undefined })}`);
    pruefe(strom.fifo === 0, `Fischteich: Wer zuerst kam, geht nicht zuerst (oder zu dicht nach dem vor ihm): ${strom.fifo} Mal.`);
    pruefe(strom.ruhigHaken === 0 && strom.ruhigTempo > 0 && strom.ruhigTempo <= 0.16 && strom.steigtAb.every((n) => n >= 5 && n <= 10)
      && Object.values(strom.kurve).every((k) => k.mono && k.sprung <= 0.02 && k.ruhigBis >= 5 && k.ruhigBis <= 10),
      `Fischteich: Der Anfang ist nicht ruhig, oder die Steigerung beginnt nicht zwischen Fisch 5 und 10 und steigt nicht stetig: ${JSON.stringify({ ruhigHaken: strom.ruhigHaken, ruhigTempo: strom.ruhigTempo, steigtAb: strom.steigtAb, kurve: strom.kurve })}`);
    pruefe(strom.kommen.every((x, i, a) => i === 0 || x > a[i - 1]) && strom.kommen[4] >= strom.kommen[0] * 1.6
      && strom.tempo.every((x, i, a) => i === 0 || x > a[i - 1]) && strom.tempo[4] >= strom.tempo[0] * 3
      && strom.haken.every((x, i, a) => i === 0 || x > a[i - 1]) && strom.haken[0] < 0.2 && strom.haken[4] >= 2 && strom.farbeDoppelt === 0,
      `Fischteich: Die Fische kommen nicht stetig dichter, schwimmen nicht schneller und unruhiger, oder eine Farbe ist zweimal im Teich: ${JSON.stringify({ kommen: strom.kommen, tempo: strom.tempo, haken: strom.haken, farbeDoppelt: strom.farbeDoppelt })}`);

    // Getroffen ist grosszügig: mindestens 48 × 48 Pixel, gut das 1,3-fache
    // der Figur, und auch dort, wo ein flinker Fisch vor 0,11 s war. Liegen
    // zwei Figuren unter dem Finger, gewinnt der, der zuerst geht; sonst der,
    // auf dem der Finger liegt.
    const flaeche = await seite.evaluate(() => {
      const F = window.LernappFischteich;
      const m = { width: 390, height: 716, size: 74 };
      const fisch = (nr, x, tWeg) => ({ nr, tIn: 0, tWeg, blick: 1, weg: [{ t: 0, x: x / m.width, y: 0.5, vx: 0.2, vy: 0 }] });
      const a = fisch(5, 195, 9);
      const wert = (f, dx, dy) => F.trefferWert(f, 195 + dx, 0.5 * m.height + dy, 0, m).wert;
      const raus = {
        quer: wert(a, 0, 24) < 1 && wert(a, 0, -24) < 1 && wert(a, 0, 34) >= 1,
        laengs: wert(a, 0.52 * m.size, 0) < 1 && wert(a, -0.52 * m.size, 0) < 1 && wert(a, 0.62 * m.size, 0) >= 1,
        kern: F.waehleTreffer([fisch(6, 205, 10), a], 205, 358, 0, m)?.nr,
        naeher: F.waehleTreffer([fisch(6, 205, 10), a], 225, 358, 0, m)?.nr,
        weit: F.waehleTreffer([a], 195 + 0.7 * m.size, 358, 0, m),
      };
      // Ein flinker Fisch aus der Steigerung, mitten im Spurt: Wo er vor
      // 0,11 s war – gut eine halbe Länge zurück –, zählt; wo er vor 0,35 s
      // war, nicht mehr.
      const s = F.neuerStrom(4711);
      const px = (f, t) => { const o = F.ort(f, t); return [o.x * m.width, o.y * m.height]; };
      const strecke = (f, t, dt) => { const [x0, y0] = px(f, t); const [x1, y1] = px(f, t - dt); return Math.hypot(x1 - x0, y1 - y0); };
      let flink = null;
      s.bis(80).some((f) => {
        for (let t = Math.max(f.tVoll + 0.4, 50); t < f.tAb && !flink; t += 0.05) {
          if (strecke(f, t, 0.11) >= 30 && strecke(f, t, 0.35) >= 90) flink = { f, t };
        }
        return Boolean(flink);
      });
      if (flink) {
        const [x1, y1] = px(flink.f, flink.t - 0.11);
        const [x3, y3] = px(flink.f, flink.t - 0.35);
        raus.flink = {
          weg11: Math.round(strecke(flink.f, flink.t, 0.11)), weg35: Math.round(strecke(flink.f, flink.t, 0.35)),
          vor11: F.trefferWert(flink.f, x1, y1, flink.t, m).wert < 1, vor35: F.trefferWert(flink.f, x3, y3, flink.t, m).wert < 1,
        };
      }
      return raus;
    });
    pruefe(flaeche.quer && flaeche.laengs && flaeche.kern === 5 && flaeche.naeher === 6 && flaeche.weit === null
      && flaeche.flink?.weg11 >= 30 && flaeche.flink.vor11 && !flaeche.flink.vor35,
      `Fischteich: Die Trefferfläche ist zu klein oder zu gross, zählt nicht, wo der Fisch eben war, oder wählt unter zweien falsch: ${JSON.stringify(flaeche)}`);

    // Vor dem ersten Tipp: ein Fisch steht still, der Satz steht da, und die
    // Uhr läuft nicht.
    const lage = () => seite.evaluate(() => {
      const st = window.LernappFischteich.state;
      return {
        phase: st.phase, buehne: document.getElementById("ft-stage").dataset.phase, zahl: st.fische.length,
        orte: st.fische.map((f) => `${Math.round(f.px)},${Math.round(f.py)}`).join(" "),
        satz: getComputedStyle(document.querySelector(".ft-prompt")).opacity,
      };
    });
    const vorher = await lage();
    await seite.waitForTimeout(700);
    const still = await lage();
    pruefe(vorher.phase === "intro" && vorher.buehne === "intro" && vorher.zahl === 1 && still.orte === vorher.orte && still.phase === "intro" && vorher.satz === "1",
      `Fischteich: Vor dem ersten Tipp steht nicht genau ein Fisch still da, oder der Satz fehlt: ${JSON.stringify({ vorher, still })}`);
    // Wo ein Fisch vor dt Sekunden war, auf dem Bildschirm – dorthin tippt der
    // Finger (er sah ihn dort).
    const woWar = (nr, dt) => seite.evaluate(([nr, dt]) => {
      const F = window.LernappFischteich;
      const f = F.state.strom.fische[nr];
      const m = F.masse();
      const r = document.querySelector(".ft-pond").getBoundingClientRect();
      const o = F.ort(f, Math.max(f.tIn, F.zeit() - dt));
      return { x: r.left + o.x * m.width, y: r.top + o.y * m.height };
    }, [nr, dt]);
    const stand = () => seite.evaluate(() => {
      const st = window.LernappFischteich.state;
      return {
        phase: st.phase, punkte: st.punkte, t: Math.round(window.LernappFischteich.zeit() * 100) / 100,
        gefangen: st.strom.fische.filter((f) => f.gefangen).map((f) => f.nr).join(","),
        imBild: st.fische.map((f) => f.nr).join(","), knoten: document.querySelectorAll(".ft-fisch").length,
        daneben: document.querySelectorAll(".ft-platsch.is-daneben").length, zoegern: document.querySelectorAll(".ft-platsch.is-zoegern").length,
      };
    });
    const bisZeit = (t) => seite.waitForFunction((t) => window.LernappFischteich.zeit() >= t, t, { timeout: 15000 }).catch(() => {});
    // Der erste Tipp – mit dem Finger auf den Fisch: Er startet die Runde und
    // fängt ihn, und der Fisch taucht weg.
    let ziel = await woWar(0, 0);
    await seite.touchscreen.tap(ziel.x, ziel.y);
    const los = await stand();
    await seite.waitForTimeout(450);
    const weg0 = await stand();
    pruefe(los.phase === "play" && los.punkte === 1 && los.gefangen === "0" && !weg0.imBild.split(",").includes("0") && weg0.knoten === weg0.imBild.split(",").filter(Boolean).length,
      `Fischteich: Der erste Tipp auf den Fisch startet die Runde nicht, fängt ihn nicht, oder er taucht nicht weg: ${JSON.stringify({ los, weg0 })}`);
    // Der zweite und der dritte – kurz nacheinander, jeder mit dem Finger
    // dort, wo er vor 0,09 s war: Beide zählen, kein Tipp wird geschluckt.
    await bisZeit(4.2);
    const zwei = await woWar(1, 0.09);
    const drei = await woWar(2, 0.09);
    await seite.touchscreen.tap(zwei.x, zwei.y);
    await seite.touchscreen.tap(drei.x, drei.y);
    const zweiDrei = await stand();
    pruefe(zweiDrei.phase === "play" && zweiDrei.punkte === 3 && zweiDrei.gefangen === "0,1,2",
      `Fischteich: Zwei Tipps kurz nacheinander auf zwei Fische fangen nicht beide: ${JSON.stringify(zweiDrei)}`);
    // Derselbe Fisch, zweimal an derselben Stelle: Er ist schon weg – der
    // zweite Tipp geht ins Wasser und beendet nichts.
    await bisZeit(5.4);
    ziel = await woWar(3, 0.09);
    await seite.touchscreen.tap(ziel.x, ziel.y);
    await seite.touchscreen.tap(ziel.x, ziel.y);
    const doppelt = await stand();
    pruefe(doppelt.phase === "play" && doppelt.punkte === 4 && doppelt.gefangen === "0,1,2,3" && doppelt.daneben >= 1,
      `Fischteich: Ein zweiter Tipp auf einen gefangenen Fisch beendet die Runde oder zählt doppelt: ${JSON.stringify(doppelt)}`);
    // Ein Tipp ins Wasser kostet ein kurzes Zögern: Ein Tipp gleich danach
    // fängt nichts (ein kleiner Punkt zeigt, dass er ankam), einer nach dem
    // Zögern schon.
    await bisZeit(6.6);
    const wasser = await seite.evaluate(() => {
      const F = window.LernappFischteich;
      const r = document.querySelector(".ft-pond").getBoundingClientRect();
      const t = F.zeit();
      const frei = [[0.5, 0.15], [0.5, 0.85], [0.2, 0.5], [0.8, 0.5], [0.2, 0.2], [0.8, 0.8]].find(([x, y]) => F.state.fische.every((f) => {
        const o = F.ort(f, t);
        return Math.hypot((o.x - x) * r.width, (o.y - y) * r.height) > 150;
      })) || [0.5, 0.15];
      return { x: r.left + frei[0] * r.width, y: r.top + frei[1] * r.height };
    });
    await seite.touchscreen.tap(wasser.x, wasser.y);
    ziel = await woWar(4, 0.05);
    await seite.touchscreen.tap(ziel.x, ziel.y);
    const gezoegert = await stand();
    await seite.waitForTimeout(650);
    ziel = await woWar(4, 0.09);
    await seite.touchscreen.tap(ziel.x, ziel.y);
    const danach = await stand();
    pruefe(gezoegert.phase === "play" && gezoegert.punkte === 4 && gezoegert.zoegern >= 1 && danach.punkte === 5 && danach.gefangen === "0,1,2,3,4",
      `Fischteich: Nach einem Tipp ins Wasser fängt der nächste gleich wieder, oder nach dem Zögern nicht: ${JSON.stringify({ gezoegert, danach })}`);

    // Wer nichts mehr tut: Der älteste, den man nicht hat, entwischt – in dem
    // Moment, in dem er den Rand erreicht.
    const erwartet = await seite.evaluate(() => {
      const f = window.LernappFischteich.state.strom.fische.find((x) => !x.gefangen);
      return { nr: f.nr, tWeg: f.tWeg, name: f.look.name };
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 15000 }).catch(() => {});
    const entwischt = await seite.evaluate(() => {
      const st = window.LernappFischteich.state;
      const f = st.strom.fische[st.ende?.nr];
      return {
        ende: st.ende, t: st.t, zahl: document.querySelector(".cm-result-score")?.textContent, label: document.querySelector(".cm-result-label")?.textContent || "",
        text: document.querySelector(".cm-result-detail")?.textContent || "", ring: Boolean(f?.node?.classList.contains("is-entwischt")),
      };
    });
    pruefe(entwischt.ende?.art === "entwischt" && entwischt.ende?.nr === erwartet.nr && Math.abs(entwischt.t - erwartet.tWeg) < 1e-6
      && entwischt.zahl === "5" && /Fische/.test(entwischt.label) && entwischt.ring && entwischt.text.toLowerCase() === `${erwartet.name} ist dir entwischt.`.toLowerCase(),
      `Fischteich: Der älteste, den man nicht hat, entwischt nicht am Rand – oder die Tafel nennt ihn nicht: ${JSON.stringify({ erwartet, entwischt })}`);
    pruefe((await klassenOhneRegel(seite)).length === 0, `Fischteich: Klassen ohne Regel: ${(await klassenOhneRegel(seite)).join(", ")}`);

    // Wer die Seite verlässt, ist draussen: Im Hintergrund liefe die Uhr weiter.
    await seite.click(".cm-actions .cm-icon-again");
    await seite.waitForFunction(() => window.LernappFischteich.state.phase === "intro", null, { timeout: 4000 }).catch(() => {});
    await seite.evaluate(() => {
      const F = window.LernappFischteich;
      F.tap(F.state.fische[0]);
      Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
      document.dispatchEvent(new Event("visibilitychange"));
      delete document.hidden;
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 4000 }).catch(() => {});
    const weg = await seite.evaluate(() => ({ ende: window.LernappFischteich.state.ende, text: document.querySelector(".cm-result-detail")?.textContent || "" }));
    pruefe(weg.ende?.art === "weg" && /^Weggeschaut/.test(weg.text), `Fischteich: Wer die Seite verlässt, spielt weiter: ${JSON.stringify(weg)}`);
    await kontext.close();
  }
  {
    // Im Turnier schwimmt für beide derselbe Strom – im ersten Versuch und im
    // zweiten, der ein anderer ist als der erste.
    const welten = [];
    for (const name of ["Anna", "Ben"]) {
      const { kontext, seite } = await mitTurnieren(`/fischteich?turnier=${GESCHICK}`);
      await turnierLos(seite, name);
      await seite.waitForTimeout(250);
      const eins = await seite.evaluate(() => window.LernappFischteich.weltText(60));
      await seite.evaluate(() => {
        const F = window.LernappFischteich;
        F.tap(F.state.fische[0]);
        Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
        document.dispatchEvent(new Event("visibilitychange"));
        delete document.hidden;
      });
      await seite.waitForSelector(".cm-actions .cm-icon-again", { timeout: 6000 }).catch(() => {});
      await seite.click(".cm-actions .cm-icon-again");
      await seite.waitForFunction(() => window.LernappFischteich.state.phase === "intro", null, { timeout: 4000 }).catch(() => {});
      const zwei = await seite.evaluate(() => ({ welt: window.LernappFischteich.weltText(60), runde: window.LernappZufall?.turnier?.()?.runde, fest: window.LernappZufall.istFest() }));
      welten.push({ eins, ...zwei });
      await kontext.close();
    }
    const [a, b] = welten;
    pruefe(a.fest && b.fest && a.eins.length > 100 && a.eins === b.eins && a.welt === b.welt && a.eins !== a.welt && a.runde === "2" && b.runde === "2",
      `Fischteich: Im Turnier schwimmt nicht für beide derselbe Strom (oder der zweite Versuch ist derselbe wie der erste): ${JSON.stringify({ runde: [a.runde, b.runde], eins: a.eins === b.eins, zwei: a.welt === b.welt, anders: a.eins !== a.welt })}`);
  }
  {
    // Ein eigener Lauf, angeschaut: Er wird mit Saat und Fängen hinterlegt;
    // wer ihn anschaut, sieht denselben Strom, dieselben Fänge und denselben
    // Fisch, der entwischt ist.
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.addInitScript(() => {
      if (sessionStorage.getItem("__fischteich")) return;
      sessionStorage.setItem("__fischteich", "1");
      localStorage.setItem("mini.name", "Vreni");
    });
    await seite.goto(`${BASIS}/fischteich`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappFischteich?.state?.fische?.length, null, { timeout: 8000 });
    // Ein Spieler in der Seite: fängt, wer drin ist – zuerst den, der als
    // nächster geht –, und hört nach acht Fängen auf: Der nächste entwischt.
    await seite.evaluate(() => {
      const F = window.LernappFischteich;
      const st = F.state;
      let warte = 0;
      F.tap(st.fische[0]);
      const f = (jetzt) => {
        if (st.phase !== "play") return;
        requestAnimationFrame(f);
        if (jetzt < warte || st.punkte >= 8) return;
        const t = F.zeit();
        const frei = st.fische.filter((x) => !x.gefangen && x.tIn + 0.3 <= t && t < x.tWeg - 0.05).sort((p, q) => p.tWeg - q.tWeg)[0];
        if (frei) { F.tap(frei); warte = jetzt + 250; }
      };
      requestAnimationFrame(f);
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 30000 }).catch(() => {});
    await seite.waitForFunction(() => [...(window.__miniGeister?.keys?.() || [])].some((k) => k.startsWith("fishPond_")), null, { timeout: 4000 }).catch(() => {});
    const runde = () => {
      const st = window.LernappFischteich.state;
      return { punkte: st.punkte, gefangen: st.strom.fische.filter((f) => f.gefangen).map((f) => f.nr).join(","), ende: `${st.ende?.art}#${st.ende?.nr}` };
    };
    const gespielt = await seite.evaluate((quelle) => {
      const kennung = localStorage.getItem("mini.id");
      const geist = window.__miniGeister?.get(`fishPond_${kennung}`) || null;
      let d = null;
      try { d = JSON.parse(geist?.bahn || "null"); } catch { d = null; }
      return { kennung, level: geist?.level, saat: d?.s ?? null, zuege: d?.z?.t?.length || 0, punkte: geist?.punkte || 0, welt: window.LernappFischteich.weltText(30), runde: new Function(`return (${quelle})()`)() };
    }, runde.toString());
    pruefe(gespielt.kennung && gespielt.level === "z3" && Number.isInteger(gespielt.saat) && gespielt.zuege >= 8
      && gespielt.punkte === 8 && gespielt.runde.punkte === 8 && gespielt.runde.ende === "entwischt#8",
      `Fischteich: Die Runde wird nicht mit Fängen und Saat hinterlegt: ${JSON.stringify(gespielt)}`);
    await seite.goto(`${BASIS}/fischteich?zuschauen=${gespielt.kennung}`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappFischteich?.state?.phase === "zuschauen", null, { timeout: 8000 }).catch(() => {});
    const anfang = await seite.evaluate(() => ({
      phase: window.LernappFischteich.state.phase,
      leiste: document.querySelector(".gz-leiste")?.textContent || "",
      gegner: document.querySelectorAll(".gs-chip").length,
      welt: window.LernappFischteich.weltText(30),
    }));
    pruefe(anfang.phase === "zuschauen" && /Vreni · 8/.test(anfang.leiste) && anfang.gegner === 0 && anfang.welt === gespielt.welt,
      `Fischteich: Das Anschauen beginnt nicht mit demselben Strom, oder es stehen Gegner-Schalter da: ${JSON.stringify({ ...anfang, welt: anfang.welt === gespielt.welt })}`);
    // Ein Tipp gehört beim Anschauen nicht dem Spiel.
    await seite.mouse.click(210, 420);
    pruefe(await seite.evaluate(() => window.LernappFischteich.state.phase) === "zuschauen", "Fischteich: Ein Tipp beim Anschauen greift ins Spiel ein.");
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 40000 }).catch(() => {});
    const angeschaut = await seite.evaluate((quelle) => new Function(`return (${quelle})()`)(), runde.toString());
    pruefe(JSON.stringify(angeschaut) === JSON.stringify(gespielt.runde),
      `Fischteich: Beim Anschauen läuft eine andere Runde ab:\n  gespielt ${JSON.stringify(gespielt.runde)}\n  angeschaut ${JSON.stringify(angeschaut)}`);
    await seite.click(".gz-nochmal");
    await seite.waitForTimeout(300);
    const nochmal = await seite.evaluate(() => ({ phase: window.LernappFischteich.state.phase, punkte: window.LernappFischteich.state.punkte }));
    pruefe(nochmal.phase === "zuschauen" && nochmal.punkte < 8, `Fischteich: «Nochmal» spielt die Runde nicht von vorn ab: ${JSON.stringify(nochmal)}`);
    await kontext.close();
  }
