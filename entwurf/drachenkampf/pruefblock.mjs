  // --- 4g104. Drachenkampf: Halten zieht straff, loslassen dreht – straffe Schnur schneidet ----
  // Uttarayan über den Dächern: Solange man hält, schiesst der eigene Drachen
  // der Nase nach; lässt man los, dreht er sich und sinkt. Fliegt er straff
  // durch eine fremde Schnur, ist sie ab; kommt ein Roter durch die eigene,
  // ist Schluss. Jäger, Böe, Tauben, Kreiser, Meisterdrachen und Milan kommen
  // einzeln an fester Stelle dazu. Dieselbe Saat und dieselbe Hand geben
  // denselben Lauf – hoch wie quer; nichts tun, immer ziehen und hämmern
  // scheitern früh.
  {
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.goto(`${BASIS}/drachenkampf`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappDrachenkampf?.view?.cssW > 0 && window.LernappDrachenkampf.state.S, null, { timeout: 8000 });
    const satz = await seite.evaluate(() => document.querySelector(".dra-prompt")?.textContent || "");
    const befund = await seite.evaluate(() => {
      const H = window.LernappDrachenkampf;
      const { K, kern, pilot } = H;
      const st = H.state;
      // Der Pilot im Spiel selbst – Bild für Bild, wie am Gerät – bis zur
      // Spielzeit bis (ms); dann zieht niemand mehr, und der Drachen sinkt.
      const spiel = (saat, bis) => {
        H.halte(saat);
        document.querySelector(".cm-bar-left .cm-icon-again").click();
        H.autopilot(true);
        H.losGehts();
        for (let n = 0; n < 1e5 && !st.endet; n += 1) { if (st.autopilot && st.S.ms >= bis) H.autopilot(false); H.takt(1 / 60); }
        const S = st.S;
        return { punkte: st.punkte, schnuere: S.schnuere, fang: S.fang, zuege: S.zuege, grund: S.grund, tick: S.tick, x: Math.round(S.x), y: Math.round(S.y) };
      };
      const genau = [1, 2, 3, 4].map((i) => spiel(i * 7919, 16000));
      const nochmal = spiel(7919, 16000);
      H.autopilot(false);

      // Am Kern: zehn Welten, ohne Bild.
      const saaten = Array.from({ length: 10 }, (_, i) => (i + 1) * 104729);
      const lauf = (saat, zieht, bis = 240000) => {
        const S = kern.neuerLauf(kern.neueWelt(saat));
        const buch = { summe: 0, locker: 0, n: 0 };
        while (!S.aus && S.ms < bis) {
          kern.schritt(S, zieht(S));
          for (const e of S.ereignis) if (e.art === "kapp") { buch.n += 1; buch.summe += e.wert; if ((!S.straff || S.zugT < K.SCHARF - 1e-6) && !S.ereignis.some((x) => x.art === "prall")) buch.locker += 1; }
        }
        return { ms: S.ms, punkte: S.punkte, grund: S.grund, fang: S.fang, meister: S.meister, buch };
      };
      const mitte = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];
      const alle = (tun, n = 10) => { const l = saaten.slice(0, n).map((s, i) => lauf(s, tun(i))); return { mitte: Math.round(mitte(l.map((x) => x.ms))), laengste: Math.max(...l.map((x) => x.ms)), punkte: mitte(l.map((x) => x.punkte)), meiste: Math.max(...l.map((x) => x.punkte)), l }; };
      const kurz = ({ mitte: m, laengste, punkte, meiste }) => ({ mitte: m, laengste, punkte, meiste });
      const kann = alle((i) => { const P = pilot.pilotNeu({ saat: 31 + i }); return (S) => pilot.druck(P, S); }, 8);
      const neuling = alle((i) => { const P = pilot.pilotNeu({ streu: 85, lese: 520, blind: 0.35, wahl: 2, eile: 0.42, rand: 35, kette: 0, saat: 31 + i }); return (S) => pilot.druck(P, S); });
      const dumm = { nichts: kurz(alle(() => () => false)), halten: kurz(alle(() => () => true)), haemmern: kurz(alle(() => (S) => S.tick % 18 < 9)), gleichmass: kurz(alle(() => (S) => S.tick % 90 < 45)) };

      // Neues kommt an fester Stelle und zuerst allein; vorher ist Ruhe.
      const fehler = { stelle: 0, allein: 0, leer: 0 };
      const NEU = [["jaeger", 13.5], ["boeen", 28.5], ["tauben", 34], ["saeger", 40.5], ["meister", 62], ["milane", 83]];
      for (const saat of saaten) {
        const W = kern.neueWelt(saat), da = {};
        const liste = [];
        for (let t = 0; t <= 100; t += 1) { kern.weltBis(W, t); for (const n of ["jaeger", "boeen", "tauben", "milane", "meister"]) for (const f of W[n]) if (!da[f.id || `${n}${f.t0}`]) { da[f.id || `${n}${f.t0}`] = 1; liste.push([f.art === "saeger" ? "saeger" : n, f.t0]); } }
        for (const [was, t0] of NEU) { const f = liste.filter((x) => x[0] === was).sort((a, b) => a[1] - b[1])[0]; if (!f || Math.abs(f[1] - t0) > 0.01) fehler.stelle += 1; else if (liste.some((x) => x !== f && Math.abs(x[1] - t0) < 4)) fehler.allein += 1; }
        if (liste.some((x) => x[1] < 13)) fehler.leer += 1;
      }
      const T = [13, 30, 60, 120, 200];
      const kurve = { warnung: T.map((t) => Math.round(kern.warnung(t) * 100) / 100), stoss: T.map((t) => Math.round(kern.stossTempo(t))) };

      // Die Kernregel: gezogen wird er schneller und fliegt der Nase nach,
      // losgelassen dreht er sich im Uhrzeigersinn und sinkt.
      const S = kern.neuerLauf(kern.neueWelt(7919));
      const y0 = S.y; for (let i = 0; i < 40; i += 1) kern.schritt(S, true);
      const hoch = { dy: Math.round(S.y - y0), dx: Math.round(Math.abs(S.x)), h: S.h };
      for (let i = 0; i < 80; i += 1) kern.schritt(S, false);
      const danach = { dreht: S.h < hoch.h - 1.5, sinkt: S.vy < 0 };
      const locker = [...kann.l, ...neuling.l].reduce((a, x) => a + x.buch.locker, 0), stimmt = kann.l.every((x) => x.buch.summe + x.fang * K.FANG + x.meister * K.MEISTER_PLUS === x.punkte);
      return { genau, nochmal, kann: kurz(kann), neuling: kurz(neuling), dumm, fehler, kurve, hoch, danach, locker, stimmt };
    });
    pruefe(/[Hh]alten/.test(satz) && /Loslassen/.test(satz) && /Rot/.test(satz) && satz.length < 160, `Drachenkampf: Der Satz vor dem Start erklärt nicht, wie man fliegt: «${satz}»`);
    pruefe(befund.genau.every((r) => r.tick * 11 >= 9000 && r.punkte >= 8 && r.schnuere >= 3 && r.grund !== "") && new Set(befund.genau.map((r) => JSON.stringify(r))).size === 4,
      `Drachenkampf: Der Pilot kappt nicht in jeder Welt ein paar Schnüre, oder die Welten gleichen sich: ${JSON.stringify(befund.genau)}`);
    pruefe(JSON.stringify(befund.nochmal) === JSON.stringify(befund.genau[0]), `Drachenkampf: Dieselbe Saat gibt nicht denselben Lauf: ${JSON.stringify([befund.genau[0], befund.nochmal])}`);
    pruefe(befund.kann.mitte > 45000 && befund.kann.laengste < 240000 && befund.kann.punkte > 100 && befund.neuling.mitte > 12000 && befund.neuling.mitte < 45000 && befund.neuling.punkte >= 8,
      `Drachenkampf: Der Pilot kommt nicht weit genug (oder nie an seine Grenze), oder ein Neuling fliegt zu kurz oder zu lang: ${JSON.stringify([befund.kann, befund.neuling])}`);
    const d = befund.dumm;
    pruefe(d.nichts.laengste < 16000 && d.nichts.meiste === 0 && d.halten.laengste < 12000 && d.halten.meiste <= 18 && d.haemmern.meiste <= 3 && d.gleichmass.mitte < 40000 && d.gleichmass.punkte * 3 < befund.kann.punkte,
      `Drachenkampf: Nichts tun, immer ziehen, hämmern oder blinder Gleichtakt reicht zu weit: ${JSON.stringify(d)}`);
    pruefe(Object.values(befund.fehler).every((n) => n === 0), `Drachenkampf: Neues kommt nicht an fester Stelle zuerst allein: ${JSON.stringify(befund.fehler)}`);
    pruefe(befund.kurve.warnung.every((v, i, l) => i === 0 || v < l[i - 1]) && befund.kurve.stoss.every((v, i, l) => i === 0 || v > l[i - 1]) && befund.kurve.warnung[4] >= 1.45 && befund.kurve.warnung[0] >= 2.4 && befund.kurve.stoss[4] > 1.7 * befund.kurve.stoss[0],
      `Drachenkampf: Die Jäger werden nicht zügig schneller, oder sie zielen kürzer als eine volle Drehung: ${JSON.stringify(befund.kurve)}`);
    pruefe(befund.hoch.dy > 130 && befund.hoch.dx < 12 && befund.danach.dreht && befund.danach.sinkt && befund.locker === 0 && befund.stimmt,
      `Drachenkampf: Ziehen schiesst nicht der Nase nach, Loslassen dreht und sinkt nicht, eine lockere Schnur schneidet, oder die Punkte stimmen nicht: ${JSON.stringify([befund.hoch, befund.danach, befund.locker, befund.stimmt])}`);

    // Quer dieselbe Welt, derselbe Lauf.
    await seite.setViewportSize({ width: 1180, height: 700 });
    await seite.waitForTimeout(150);
    const quer = await seite.evaluate(() => {
      const H = window.LernappDrachenkampf, st = H.state;
      H.halte(7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot(true); H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) { if (st.autopilot && st.S.ms >= 16000) H.autopilot(false); H.takt(1 / 60); }
      H.autopilot(false);
      return { tick: st.S.tick, punkte: st.punkte, grund: st.S.grund, breit: H.view.cssW };
    });
    pruefe(quer.breit > 1000 && ["tick", "punkte", "grund"].every((w) => quer[w] === befund.genau[0][w]), `Drachenkampf: Quer entsteht ein anderer Lauf als hoch: ${JSON.stringify([quer, befund.genau[0]])}`);
    await seite.setViewportSize({ width: 420, height: 760 });
    await seite.waitForTimeout(150);

    // Finger, Maus und Tasten: Der erste Druck startet und zieht gleich;
    // loslassen lässt die Schnur locker, wieder drücken zieht sie straff.
    const eingaben = await seite.evaluate(() => {
      const H = window.LernappDrachenkampf, st = H.state;
      const host = document.querySelector("#dra-stage");
      const probe = (an, ab) => {
        H.halte(7919);
        document.querySelector(".cm-bar-left .cm-icon-again").click();
        document.activeElement?.blur?.();
        const l = [st.phase];
        for (const tun of [an, ab, an, ab]) { tun(); for (let i = 0; i < 5; i += 1) H.takt(1 / 60); l.push(st.phase === "spiel" ? st.S.straff : st.phase); }
        return l.join();
      };
      const zeig = (art, id, was) => () => (was === "pointerdown" ? host : window).dispatchEvent(new PointerEvent(was, { pointerId: id, pointerType: art, button: 0, clientX: 200, clientY: 420, bubbles: true }));
      const taste = (key, was) => () => document.dispatchEvent(new KeyboardEvent(was, { key, bubbles: true, cancelable: true }));
      const alle = { finger: probe(zeig("touch", 5, "pointerdown"), zeig("touch", 5, "pointerup")), maus: probe(zeig("mouse", 1, "pointerdown"), zeig("mouse", 1, "pointerup")), leer: probe(taste(" ", "keydown"), taste(" ", "keyup")), pfeil: probe(taste("ArrowUp", "keydown"), taste("ArrowUp", "keyup")) };
      // Verlässt man das Fenster mit gedrücktem Finger, ist die Schnur locker.
      zeig("touch", 7, "pointerdown")(); for (let i = 0; i < 4; i += 1) H.takt(1 / 60);
      window.dispatchEvent(new Event("blur")); for (let i = 0; i < 4; i += 1) H.takt(1 / 60);
      return { alle, blur: st.S.straff, rollt: window.scrollY };
    });
    await seite.waitForTimeout(600);
    const weg = await seite.evaluate(() => getComputedStyle(document.querySelector(".dra-prompt")).opacity);
    pruefe(Object.values(eingaben.alle).every((e) => e === "bereit,true,false,true,false") && eingaben.blur === false && eingaben.rollt === 0 && weg === "0",
      `Drachenkampf: Finger, Maus oder Tasten starten nicht oder ziehen nicht, solange sie drücken: ${JSON.stringify([eingaben, weg])}`);

    // Die Tafel mit der Rechnung und einem Satz, woran es lag.
    await seite.evaluate(() => {
      const H = window.LernappDrachenkampf, st = H.state;
      H.halte(4711);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot(true); H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) { if (st.autopilot && st.S.ms >= 22000) H.autopilot(false); H.takt(1 / 60); }
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForTimeout(1600);
    const tafel = await seite.evaluate(() => ({
      zahl: document.querySelector(".cm-result-score")?.textContent, label: document.querySelector(".cm-result-label")?.textContent || "", text: document.querySelector(".cm-result-detail")?.textContent || "",
      kasse: [...document.querySelectorAll(".cm-result-rechnung > span")].map((t) => t.textContent), phase: window.LernappDrachenkampf.state.phase, punkte: window.LernappDrachenkampf.state.punkte, schnuere: window.LernappDrachenkampf.state.S.schnuere,
    }));
    const werte = tafel.kasse.filter((_, i) => i % 2 === 1).map((t) => Number(t.replace(/[^0-9]/g, "")));
    pruefe(tafel.phase === "ende" && tafel.zahl === String(tafel.punkte) && tafel.punkte > 5 && /Punkte/.test(tafel.label) && tafel.kasse.length >= 6 && /gekappt$/.test(tafel.kasse[0]) && werte[0] === tafel.schnuere
      && tafel.kasse.at(-2) === "zusammen" && werte.at(-1) === tafel.punkte && werte.slice(0, -1).reduce((x, y) => x + y, 0) === tafel.punkte && /^[A-ZÄÖÜ][a-zäöü]+ .{8,60} · \d+,\d s$/.test(tafel.text),
      `Drachenkampf: Nach dem Ende steht keine Tafel mit Schnüren, Zuschlägen, Summe, Grund und Sekunden: ${JSON.stringify(tafel)}`);
    const ohneRegel = await klassenOhneRegel(seite);
    pruefe(ohneRegel.length === 0, `Drachenkampf: Klassen ohne Regel: ${ohneRegel.join(", ")}`);

    // Ohne WebGL malt die gewöhnliche Leinwand: etwas zu sehen, kein Fehler.
    await seite.goto(`${BASIS}/drachenkampf?ohne-webgl=1`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappDrachenkampf?.view?.cssW > 0 && window.LernappDrachenkampf.state.S, null, { timeout: 8000 });
    const flach = await seite.evaluate(() => {
      const H = window.LernappDrachenkampf, st = H.state;
      H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); H.autopilot(true); H.losGehts();
      for (let n = 0; n < 240 && !st.endet; n += 1) H.takt(1 / 60);
      H.zeichnen();
      const c = document.querySelector(".dra-canvas"), p = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, farben = new Set();
      for (let i = 0; i < p.length; i += 4 * 97) farben.add((p[i] >> 4) * 256 + (p[i + 1] >> 4) * 16 + (p[i + 2] >> 4));
      return { webgl: H.mitWebgl, farben: farben.size, phase: st.phase };
    });
    pruefe(!flach.webgl && flach.farben > 60 && flach.phase === "spiel", `Drachenkampf: Ohne WebGL fehlt das Bild: ${JSON.stringify(flach)}`);
    await kontext.close();
  }
  {
    // Ein eigener Lauf, angeschaut – zweimal: Aufgezeichnet sind die Saat und
    // in welchen Schritten gezogen war; daraus entsteht derselbe Flug neu.
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.addInitScript(() => {
      if (sessionStorage.getItem("__drachenkampf")) return;
      sessionStorage.setItem("__drachenkampf", "1");
      localStorage.setItem("mini.name", "Drachenmeisterin");
    });
    await seite.goto(`${BASIS}/drachenkampf`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappDrachenkampf?.view?.cssW > 0 && window.LernappDrachenkampf.state.S, null, { timeout: 8000 });
    // Mit dem Finger (Zeigerereignisse), wie es der Pilot sagt: neun Sekunden
    // lang, dann nichts mehr – bis der Drachen auf den Dächern liegt.
    const spur = await seite.evaluate(() => {
      const H = window.LernappDrachenkampf, st = H.state, host = document.querySelector("#dra-stage"), l = [];
      const P = H.pilot.pilotNeu({ streu: 40, saat: 5 });
      let unten = false;
      const finger = (an) => { if (an === unten) return; unten = an; (an ? host : window).dispatchEvent(new PointerEvent(an ? "pointerdown" : "pointerup", { pointerId: 3, pointerType: "touch", button: 0, clientX: 200, clientY: 420, bubbles: true })); };
      if (window.ArcadeKlang) window.ArcadeKlang.protokoll.length = 0;
      finger(true);
      for (let n = 0; n < 1e5 && !st.endet; n += 1) { finger(st.S.ms < 9000 && H.pilot.druck(P, st.S)); H.takt(1 / 60); if (!st.endet) l.push([st.S.tick, st.S.punkte, st.S.x, st.S.y, st.S.zuege]); }
      return l;
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForFunction(() => [...(window.__miniGeister?.keys?.() || [])].some((k) => k.startsWith("kiteFight_")), null, { timeout: 4000 }).catch(() => {});
    const gespielt = await seite.evaluate(() => {
      const st = window.LernappDrachenkampf.state, kennung = localStorage.getItem("mini.id"), geist = window.__miniGeister?.get(`kiteFight_${kennung}`) || null;
      let d = null;
      try { d = JSON.parse(geist?.bahn || "null"); } catch { d = null; }
      const lauf = window.LernappGeist.entpacke(geist?.bahn), toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return {
        kennung, saat: d?.s ?? null, level: geist?.level || "", mitEingabe: Boolean(lauf?.a && lauf?.b && lauf?.c), punkte: st.punkte, grund: st.grund, zuege: st.S.zuege, tick: st.S.tick, x: st.S.x, y: st.S.y,
        schnitte: toene.filter((t) => t === "drachenkampf.schnitt").length, kurs: window.LernappDrachenkampf.kursText(30),
      };
    });
    pruefe(gespielt.kennung && Number.isInteger(gespielt.saat) && gespielt.level === "d1" && gespielt.mitEingabe && gespielt.zuege >= 5 && gespielt.punkte >= 3 && gespielt.grund !== "" && gespielt.schnitte >= 1,
      `Drachenkampf: Der Lauf wird nicht mit Saat und Zügen hinterlegt (oder es klingt nicht): ${JSON.stringify({ ...gespielt, kurs: undefined })}`);
    await seite.goto(`${BASIS}/drachenkampf?zuschauen=${gespielt.kennung}`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappDrachenkampf?.state?.phase === "zuschauen", null, { timeout: 8000 }).catch(() => {});
    const kurs = await seite.evaluate(() => window.LernappDrachenkampf.kursText(30));
    pruefe(kurs === gespielt.kurs && kurs.split("\n").length > 10, `Drachenkampf: Beim Zuschauen kommt ein anderer Himmel:\n  gespielt ${gespielt.kurs.slice(0, 300)}\n  angeschaut ${kurs.slice(0, 300)}`);
    const beobachten = () => seite.evaluate(() => {
      window.__schau = { aus: 0, tafel: 0, weg: [], zu: false };
      const st = window.LernappDrachenkampf.state;
      const f = () => {
        if (st.phase === "zuschauen" && !st.endet && st.S.tick > 9) window.__schau.weg.push([st.S.tick, st.S.punkte, st.S.x, st.S.y, st.S.zuege]);
        if (!window.__schau.aus && st.endet) window.__schau.aus = performance.now();
        const offen = Boolean(document.querySelector(".gz-tafel:not([hidden])"));
        if (!offen) window.__schau.zu = true;
        if (!window.__schau.tafel && window.__schau.zu && offen) window.__schau.tafel = performance.now();
        if (!window.__schau.tafel) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });
    const damals = new Map(spur.map((p) => [p[0], p]));
    const ansehen = async () => {
      const a = await seite.evaluate(() => { const st = window.LernappDrachenkampf.state; return { phase: st.phase, punkte: st.punkte, grund: st.grund, zuege: st.S.zuege, tick: st.S.tick, x: st.S.x, y: st.S.y, endet: st.endet > 0, tafel: Boolean(document.querySelector(".gz-tafel:not([hidden]) .gz-nochmal")), vorTafel: Math.round((window.__schau.tafel || performance.now()) - window.__schau.aus), weg: window.__schau.weg }; });
      const beide = a.weg.filter((q) => damals.has(q[0]));
      return { ...a, weg: undefined, gleich: beide.length, anders: beide.filter((q) => q.some((v, i) => v !== damals.get(q[0])[i])).length };
    };
    await beobachten();
    // Beim Zuschauen zieht der Finger nicht.
    await seite.mouse.click(200, 420);
    await seite.keyboard.press("Space");
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const erstes = await ansehen();
    await beobachten();
    await seite.click(".gz-nochmal").catch(() => {});
    await seite.waitForFunction(() => window.LernappDrachenkampf.state.phase === "zuschauen" && !window.LernappDrachenkampf.state.endet, null, { timeout: 4000 }).catch(() => {});
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const zweites = await ansehen();
    [["erste", erstes], ["zweite", zweites]].forEach(([wie, a]) => pruefe(a.phase === "zuschauen" && a.tafel && a.endet && ["punkte", "grund", "zuege", "tick", "x", "y"].every((w) => a[w] === gespielt[w]) && a.vorTafel >= 700 && a.gleich > 30 && a.anders === 0,
      `Drachenkampf: Beim ${wie}n Zuschauen geschieht nicht dasselbe wie gespielt: ${JSON.stringify({ gespielt: { ...gespielt, kurs: undefined }, angeschaut: a })}`));
    await kontext.close();
  }
