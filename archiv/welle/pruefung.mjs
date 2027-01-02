// Die Welle: der Abschnitt aus scripts/check-spiele.mjs. Er läuft nicht für sich,
// sondern nur dort, zwischen den anderen Abschnitten (er braucht browser, pruefe …).

  // --- 4g26. Die Welle: schaffbar, und wer nichts tut, wird verschluckt ----------------
  // Das zweite Spiel mit WebGL: Die Welt steht da, ohne dass sich der Browser
  // beschwert – mit der Surferin, deren Netz in jedem Bild neu entsteht. Die
  // Abschnitte der Welle kommen aus dem Zufall – schnelle, langsame,
  // Doppelschläge, keiner in den ersten Sekunden –, und über jedem schnellen
  // läuft die Gischt voraus. Nachgerechnet bleibt dem, der gut pumpt, immer
  // Luft zum Schaum (ideallinie); ein Autopilot, der immer pumpt, kommt in
  // mehreren gewürfelten Runden bis an den Strand, und einer, der mit der
  // Höhe an der Wand seine Tiefe in der Röhre einstellt (und pumpt, wenn der
  // Schaum anzieht), holt dort ein Vielfaches der Punkte. Pumpen gibt
  // Schwung: Wer rauf und runter fährt, wird schneller als auf der Linie.
  // Wer nichts tut, sinkt ins Flache und wird verschluckt; wer immer hinauf
  // lenkt, fliegt über die Lippe. Punkte gibt es nur in der Röhre, tiefer
  // mehr, mit der Serie mehr. Tasten und Finger lenken: links (und Pfeil
  // nach oben, Leertaste) hinauf, rechts hinunter. Und ein Lauf, angeschaut,
  // auf derselben Welle mit derselben Zahl.
  {
    const { kontext, seite } = await neueSeite({ width: 844, height: 390 });
    const vorher = fehlerAufSeite.length;
    await seite.goto(`${BASIS}/welle`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappWelle?.state?.welt && window.LernappWelle.view.cssW > 0, null, { timeout: 8000 });
    await seite.waitForTimeout(300);
    const bild = await seite.evaluate(() => {
      const W = window.LernappWelle;
      const leinwand = document.querySelector(".wl-canvas");
      return { ok: W.bild.ok, programme: Object.keys(W.bild.prog).length, breit: leinwand?.width || 0, reihen: W.REIHEN, phase: W.state.phase, ohne: Boolean(document.querySelector(".wl-ohne")) };
    });
    pruefe(bild.ok && bild.programme === 6 && bild.breit > 300 && bild.reihen > 50 && bild.phase === "bereit" && !bild.ohne,
      `Die Welle: Die Welt (WebGL 2) steht nicht da: ${JSON.stringify(bild)}`);

    // Die Surferin: ein Netz aus glatten Flächen, jedes Bild neu – immer
    // gleich viele Ecken, alle Richtungen der Länge eins, nichts ausserhalb
    // von Brett und Körper.
    const figur = await seite.evaluate(() => {
      const W = window.LernappWelle;
      const raus = { ecken: 0, schlecht: 0, aussen: 0, gleich: true };
      for (const [duck, druck, wand] of [[0.2, 0, 0], [1, 0.6, 1], [0.6, -0.5, 0.4]]) {
        const p = W.haltungNeu();
        Object.assign(p, { duck, druck, wand, roll: 0.3, lehn: 0.2 });
        const netz = W.figurJetzt(p);
        if (raus.ecken && raus.ecken !== netz.length / 6) raus.gleich = false;
        raus.ecken = netz.length / 6;
        for (let i = 0; i < netz.length; i += 6) {
          const l = Math.hypot(netz[i + 3], netz[i + 4], netz[i + 5]);
          if (!(Math.abs(l - 1) < 1e-3)) raus.schlecht += 1;
          if (!(Math.abs(netz[i]) < 1.2 && netz[i + 1] > -0.2 && netz[i + 1] < 1.9 && Math.abs(netz[i + 2]) < 1.1)) raus.aussen += 1;
        }
      }
      return raus;
    });
    pruefe(figur.ecken > 1500 && figur.ecken < 5000 && figur.gleich && figur.schlecht === 0 && figur.aussen === 0,
      `Die Welle: Das Netz der Surferin stimmt nicht: ${JSON.stringify(figur)}`);

    // Die Abschnitte, in sechs gewürfelten Runden – und die schnellste Linie
    // nachgerechnet.
    const welt = await seite.evaluate(() => {
      const W = window.LernappWelle;
      const st = W.state;
      const befunde = [];
      let abschnitte = 0;
      let engste = Infinity;
      const arten = new Set();
      for (let lauf = 0; lauf < 6; lauf += 1) {
        document.querySelector(".cm-bar-left .cm-icon-again").click();
        const ab = st.welt.ab;
        abschnitte += ab.length;
        ab.forEach((a, i) => {
          arten.add(a.art);
          if (a.t0 < 6) befunde.push(`Ein Abschnitt beginnt schon nach ${a.t0.toFixed(1)} s`);
          if (i && a.t0 < ab[i - 1].t1) befunde.push(`Zwei Abschnitte überlappen bei ${a.t0.toFixed(1)} s`);
          if ((a.art === "langsam") !== (a.f < 1) || a.f < 0.7 || a.f > 1.75) befunde.push(`${a.art} bei ${a.t0.toFixed(1)} s: Faktor ${a.f.toFixed(2)}`);
          if (!(a.z1 > a.z0)) befunde.push(`Abschnitt bei ${a.t0.toFixed(1)} s hat keinen Ort längs der Welle`);
          // Die Gischt: über einem schnellen Abschnitt, und schon ein Stück davor.
          const mitten = W.gischtBei(st.z0 + (a.z0 + a.z1) / 2);
          const davor = W.gischtBei(st.z0 + a.z0 - 4);
          if (a.f > 1 && !(mitten > 0.4 && davor > 0.1)) befunde.push(`Keine Gischt über dem schnellen Abschnitt bei ${a.t0.toFixed(1)} s (${mitten.toFixed(2)}, davor ${davor.toFixed(2)})`);
          if (a.f < 1 && mitten > 0 && !ab.some((b) => b.f > 1 && b.z0 - 10 < (a.z0 + a.z1) / 2 && b.z1 + 2 > (a.z0 + a.z1) / 2)) befunde.push(`Gischt über dem langsamen Abschnitt bei ${a.t0.toFixed(1)} s`);
        });
        // Der Schaum läuft immer voran, in den ersten Sekunden gemächlich.
        for (let t = 0.5; t < W.DAUER; t += 0.5) {
          if (!(W.schaumBei(t) > W.schaumBei(t - 0.5))) befunde.push(`Der Schaum steht bei ${t} s`);
        }
        if (!(W.faktorBei(1) < 0.9 && W.faktorBei(7) >= 0.99)) befunde.push(`Die ersten Sekunden sind nicht sanft: ${W.faktorBei(1).toFixed(2)}`);
        // Wer immer die schnellste Linie fährt, behält Luft.
        const eng = W.ideallinie(st.welt);
        engste = Math.min(engste, eng.d);
        if (!(eng.d >= W.RESERVE - 0.01)) befunde.push(`Auf der schnellsten Linie bleiben nur ${eng.d.toFixed(1)} m (bei ${eng.t.toFixed(1)} s)`);
      }
      return { befunde: befunde.slice(0, 6), abschnitte, engste, arten: [...arten].sort().join(",") };
    });
    pruefe(welt.befunde.length === 0 && welt.abschnitte > 60 && welt.arten === "doppel,langsam,schnell",
      `Die Welle: Die gewürfelten Abschnitte stimmen nicht – ${JSON.stringify(welt)}`);

    // Zwei Autopiloten. Beide lenken hinauf, hinunter oder geradeaus, so
    // grob wie ein Mensch: der eine pumpt immer rauf und runter (er fährt
    // dem Schaum davon, kaum Punkte), der andere stellt mit der Höhe an der
    // Wand ein, wie tief er in der Röhre steckt – hoch ist langsam –, und
    // pumpt, wenn der Schaum anzieht oder zu nahe kommt.
    const PILOT = `(W, st, soll, merk) => {
      const d = st.zp - st.zs;
      const t = st.spielzeit;
      const pumpe = () => {
        if (merk.auf && st.h > 0.72) merk.auf = false;
        if (!merk.auf && st.h < 0.4) merk.auf = true;
        return merk.auf ? 1 : -1;
      };
      if (!soll) { W.lenke(pumpe()); return; }
      const naht = Math.max(W.faktorBei(t + 0.6), W.faktorBei(t + 1.4), W.faktorBei(t + 2.2));
      if (d < soll - 1.6 || (naht > 1.12 && d < soll + 4)) merk.pumpt = true;
      else if (d > soll) merk.pumpt = false;
      if (merk.pumpt) { W.lenke(pumpe()); return; }
      const ziel = Math.max(0.4, Math.min(0.8, 0.62 + 0.05 * (d - soll)));
      W.lenke(st.h < ziel - 0.05 ? 1 : st.h > ziel + 0.05 ? -1 : 0);
    }`;
    const fahre = (soll, laeufe) => seite.evaluate(([quelle, soll, laeufe]) => {
      const pilot = new Function(`return (${quelle})`)();
      const W = window.LernappWelle;
      const st = W.state;
      const raus = [];
      for (let lauf = 0; lauf < laeufe; lauf += 1) {
        document.querySelector(".cm-bar-left .cm-icon-again").click();
        W.losGehts();
        const merk = { auf: true, pumpt: false };
        let schnellste = 0;
        for (let n = 0; st.phase !== "ende" && n < 30000; n += 1) {
          if (st.schritt === "fahrt") {
            pilot(W, st, soll, merk);
            schnellste = Math.max(schnellste, st.v / W.tempoBei(st.spielzeit));
          }
          W.takt(1 / 120);
        }
        W.lenke(0);
        raus.push({
          phase: st.phase, schluss: st.schluss, t: Math.round(st.spielzeit), punkte: st.punkte, roehre: Math.round(st.roehrenzeit),
          schwung: st.schwungZahl, schnellste: +schnellste.toFixed(2), zahl: document.querySelector(".cm-result-score") !== null,
        });
      }
      return raus;
    }, [PILOT, soll, laeufe]);
    const strand = await fahre(0, 4);
    pruefe(strand.every((r) => r.phase === "ende" && r.schluss === "strand" && r.punkte >= 25 && r.punkte < 120 && r.zahl && r.schwung >= 5 && r.schnellste > 1.3),
      `Die Welle: Wer immer pumpt, kommt nicht schneller als die Welle bis an den Strand – ${JSON.stringify(strand)}`);
    const roehre = await fahre(4.5, 4);
    pruefe(roehre.every((r) => r.phase === "ende" && r.roehre >= 15 && r.punkte >= 35 && r.zahl)
      && Math.min(...roehre.map((r) => r.punkte)) > Math.max(...strand.map((r) => r.punkte)),
    `Die Welle: In der Röhre holt der Autopilot nicht deutlich mehr Punkte als draussen – ${JSON.stringify({ roehre, strand })}`);

    // Pumpen gibt Schwung: Auf derselben Höhe ist, wer rauf und runter
    // fährt, nach ein paar Sekunden schneller als wer geradeaus fährt – und
    // ein Sprung von oben hinunter gibt mehr Tempo, als der Weg hinauf
    // gekostet hat.
    const schwung = await seite.evaluate(() => {
      const W = window.LernappWelle;
      const st = W.state;
      const versuch = (lenk) => {
        document.querySelector(".cm-bar-left .cm-icon-again").click();
        W.losGehts();
        st.spielzeit = 30;
        st.zs = st.z0 + W.schaumBei(30);
        st.h = 0.5;
        st.v = W.tempoBei(30);
        let summe = 0;
        let auf = true;
        for (let n = 0; n < 120 * 8; n += 1) {
          st.zp = st.zs + 6;
          if (lenk === "pumpen") {
            if (auf && st.h > 0.7) auf = false;
            if (!auf && st.h < 0.4) auf = true;
            W.lenke(auf ? 1 : -1);
          } else W.lenke(st.h < 0.46 ? 1 : st.h > 0.54 ? -1 : 0);
          W.takt(1 / 120);
          if (n > 120 * 3) summe += st.v;
        }
        W.lenke(0);
        return +(summe / (120 * 5) / W.tempoBei(st.spielzeit)).toFixed(3);
      };
      return { linie: versuch("linie"), pumpen: versuch("pumpen") };
    });
    pruefe(schwung.pumpen > schwung.linie * 1.12,
      `Die Welle: Pumpen gibt keinen Schwung: ${JSON.stringify(schwung)}`);

    // Wer nichts tut, sinkt langsam ins Flache und wird verschluckt; wer
    // immer hinauf lenkt, fliegt über die Lippe.
    const faul = await seite.evaluate(() => {
      const W = window.LernappWelle;
      const st = W.state;
      const eine = (halten) => {
        document.querySelector(".cm-bar-left .cm-icon-again").click();
        W.losGehts();
        W.halte(halten);
        let tief = 1;
        for (let n = 0; st.phase !== "ende" && n < 30000; n += 1) {
          W.takt(1 / 120);
          if (st.schritt === "fahrt") tief = Math.min(tief, st.h);
        }
        W.halte(false);
        return { phase: st.phase, schluss: st.schluss, t: +st.spielzeit.toFixed(1), punkte: st.punkte, tief, text: document.querySelector(".cm-result-detail")?.textContent || "" };
      };
      return { nichts: eine(false), immer: eine(true) };
    });
    pruefe(faul.nichts.phase === "ende" && faul.nichts.schluss === "schaum" && faul.nichts.tief === 0 && faul.nichts.t > 8 && faul.nichts.t < 25 && faul.nichts.punkte < 25,
      `Die Welle: Wer nichts tut, wird nicht nach einer Weile verschluckt: ${JSON.stringify(faul.nichts)}`);
    pruefe(faul.immer.phase === "ende" && faul.immer.schluss === "lippe" && faul.immer.t > 1.8 && faul.immer.t < 9 && faul.immer.punkte === 0,
      `Die Welle: Wer immer hält, fliegt nicht über die Lippe: ${JSON.stringify(faul.immer)}`);

    // Die Punkte: draussen keine, in der Röhre je tiefer, desto mehr – und
    // die Serie vervielfacht bis ×4. Gefahren: zwei Sekunden vor der Röhre,
    // dann zwei Sekunden tief darin.
    const punkte = await seite.evaluate(() => {
      const W = window.LernappWelle;
      const st = W.state;
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      W.losGehts();
      const halteAb = (d, sekunden) => {
        for (let n = 0; n < sekunden * 120; n += 1) {
          st.zp = st.zs + d;
          st.h = 0.5;
          st.psi = 0;
          W.takt(1 / 120);
        }
        return st.roh;
      };
      const draussen = halteAb(W.ROEHRE + 3, 2);
      const rand = halteAb(W.ROEHRE - 1, 2) - draussen;
      const tief = halteAb(2, 2) - rand - draussen;
      return {
        draussen, rand, tief, serie: st.serie, phase: st.phase,
        tabelle: [W.punkteBei(W.ROEHRE + 1), W.punkteBei(W.ROEHRE - 1), W.punkteBei(4), W.punkteBei(1)],
        mal: [W.malBei(0), W.malBei(W.SERIE_VOLL / 2), W.malBei(W.SERIE_VOLL), W.malBei(W.SERIE_VOLL * 3)],
      };
    });
    pruefe(punkte.phase === "spiel" && punkte.draussen === 0 && punkte.rand > 0 && punkte.tief > 6 * punkte.rand && punkte.serie > 3.9
      && punkte.tabelle[0] === 0 && punkte.tabelle[1] > 0 && punkte.tabelle[2] > 3 * punkte.tabelle[1] && punkte.tabelle[3] > 2 * punkte.tabelle[2]
      && punkte.mal[0] === 1 && punkte.mal[1] > 2 && punkte.mal[2] === 4 && punkte.mal[3] === 4,
    `Die Welle: Punkte gibt es nicht nur in der Röhre, tiefer mehr, mit der Serie bis ×4: ${JSON.stringify(punkte)}`);

    // Die Tasten: Der erste Druck startet die Runde und lenkt; loslassen
    // fährt geradeaus. Leertaste, Pfeil nach oben und nach links: hinauf –
    // Pfeil nach unten und nach rechts: hinunter.
    await seite.evaluate(() => document.querySelector(".cm-bar-left .cm-icon-again").click());
    const lage = () => seite.evaluate(() => `${window.LernappWelle.state.phase} ${window.LernappWelle.state.lenk}`);
    const schritte = [await lage()];
    for (const taste of ["Space", "ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"]) {
      await seite.keyboard.down(taste);
      schritte.push(await lage());
      await seite.keyboard.up(taste);
      schritte.push(await lage());
    }
    const soll = ["bereit 0", "spiel 1", "spiel 0", "spiel 1", "spiel 0", "spiel 1", "spiel 0", "spiel -1", "spiel 0", "spiel -1", "spiel 0"];
    pruefe(JSON.stringify(schritte) === JSON.stringify(soll), `Die Welle: Die Tasten lenken nicht: ${JSON.stringify(schritte)}`);
    // Und der Finger: links hinauf, rechts hinunter – gleitet er über die
    // Mitte, nimmt er die Richtung mit.
    await seite.evaluate(() => document.querySelector(".cm-bar-left .cm-icon-again").click());
    const finger = [];
    await seite.mouse.move(200, 250);
    await seite.mouse.down();
    finger.push(await lage());
    await seite.mouse.up();
    finger.push(await lage());
    await seite.mouse.move(650, 250);
    await seite.mouse.down();
    finger.push(await lage());
    await seite.mouse.move(200, 250);
    finger.push(await lage());
    await seite.mouse.up();
    finger.push(await lage());
    pruefe(JSON.stringify(finger) === JSON.stringify(["spiel 1", "spiel 0", "spiel -1", "spiel 1", "spiel 0"]),
      `Die Welle: Der Finger lenkt nicht: ${JSON.stringify(finger)}`);
    pruefe(fehlerAufSeite.length === vorher, `Die Welle: Der Browser hat sich beschwert – ${fehlerAufSeite.slice(vorher).join(" / ")}`);
    await kontext.close();
  }
  {
    // Ein Lauf in echter Zeit – hoch an der Wand in die Röhre zurückfallen
    // lassen, dort ein paar Sekunden fahren, dann zu hoch hinaus –,
    // aufgezeichnet und angeschaut: dieselbe Welle, am Schluss dieselbe Zahl.
    const { kontext, seite } = await neueSeite({ width: 844, height: 390 });
    await seite.addInitScript(() => {
      if (sessionStorage.getItem("__welle")) return;
      sessionStorage.setItem("__welle", "1");
      localStorage.setItem("mini.name", "Zora");
    });
    await seite.goto(`${BASIS}/welle`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappWelle?.state?.welt && window.LernappWelle.view.cssW > 0, null, { timeout: 8000 });
    const welt = await seite.evaluate(() => window.LernappWelle.weltText());
    await seite.evaluate(() => new Promise((fertig) => {
      const W = window.LernappWelle;
      const st = W.state;
      W.losGehts();
      const lauf = () => {
        if (st.phase !== "spiel") { W.halte(false); fertig(); return; }
        const d = st.zp - st.zs;
        // Erst hoch an die Wand (langsam: der Schaum kommt näher), in der
        // Röhre den Abstand halten – und nach ein paar Sekunden darin immer
        // hinauf, bis es ihn über die Lippe trägt.
        const ziel = d > 7 ? 0.8 : Math.max(0.4, Math.min(0.8, 0.62 + 0.05 * (d - 4.5)));
        W.lenke(st.roehrenzeit > 3 || st.h < ziel - 0.04 ? 1 : st.h > ziel + 0.04 ? -1 : 0);
        requestAnimationFrame(lauf);
      };
      requestAnimationFrame(lauf);
    }));
    await seite.waitForSelector(".cm-result-score", { timeout: 90000 }).catch(() => {});
    await seite.waitForFunction(() => [...(window.__miniGeister?.keys?.() || [])].some((k) => k.startsWith("waveRide_")), null, { timeout: 4000 }).catch(() => {});
    const gespielt = await seite.evaluate(() => {
      const kennung = localStorage.getItem("mini.id");
      const geist = window.__miniGeister?.get(`waveRide_${kennung}`) || null;
      let d = null;
      try { d = JSON.parse(geist?.bahn || "null"); } catch { d = null; }
      const st = window.LernappWelle.state;
      return { kennung, saat: d?.s ?? null, mitOrt: Boolean(window.LernappGeist.entpacke(geist?.bahn)?.c), punkte: geist?.punkte || 0, gezaehlt: st.punkte, roehre: +st.roehrenzeit.toFixed(1), schluss: st.schluss };
    });
    pruefe(gespielt.kennung && Number.isInteger(gespielt.saat) && gespielt.mitOrt && gespielt.punkte >= 3 && gespielt.punkte === gespielt.gezaehlt && gespielt.roehre >= 3 && gespielt.schluss !== "strand",
      `Die Welle: Der Lauf wird nicht mit Saat, Höhe und Abstand hinterlegt: ${JSON.stringify(gespielt)}`);
    await seite.goto(`${BASIS}/welle?zuschauen=${gespielt.kennung}`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappWelle?.state?.phase === "zuschauen", null, { timeout: 8000 }).catch(() => {});
    const zu = await seite.evaluate(() => ({ phase: window.LernappWelle.state.phase, welt: window.LernappWelle.weltText() }));
    pruefe(zu.phase === "zuschauen" && zu.welt === welt,
      `Die Welle: Beim Zuschauen entsteht eine andere Welle:\n  gespielt ${welt}\n  angeschaut ${JSON.stringify(zu)}`);
    await seite.waitForFunction(() => window.LernappWelle.state.spielzeit > 1.5, null, { timeout: 20000 }).catch(() => {});
    const unterwegs = await seite.evaluate(() => {
      const st = window.LernappWelle.state;
      return { strecke: Math.round(st.zp - st.z0), d: +(st.zp - st.zs).toFixed(1), h: +st.h.toFixed(2), halten: st.halten, phase: st.phase };
    });
    pruefe(unterwegs.phase === "zuschauen" && unterwegs.strecke > 20 && unterwegs.d > 0 && unterwegs.d < 30 && unterwegs.h > 0 && unterwegs.halten === false,
      `Die Welle: Beim Zuschauen fährt der Surfer nicht mit: ${JSON.stringify(unterwegs)}`);
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const schluss = await seite.evaluate(() => ({ punkte: window.LernappWelle.state.punkte, schritt: window.LernappWelle.state.schritt, tafel: Boolean(document.querySelector(".gz-tafel:not([hidden]) .gz-nochmal")), ergebnis: Boolean(document.querySelector(".cm-result-score")) }));
    pruefe(schluss.tafel && schluss.punkte === gespielt.punkte && schluss.schritt === "aus" && !schluss.ergebnis,
      `Die Welle: Am Ende des angeschauten Laufs steht nicht dieselbe Zahl (oder keine Tafel): ${JSON.stringify({ ...schluss, gespielt: gespielt.punkte })}`);
    await kontext.close();
  }
