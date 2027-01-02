// Hosenlupf: der Abschnitt aus scripts/check-spiele.mjs. Er läuft nicht für sich,
// sondern nur dort, zwischen den anderen Abschnitten (er braucht browser, pruefe …).

  // --- 4g105. Hosenlupf: Zwei Schwinger im Griff – drücken, wiegen, lupfen ----
  // Zwei Körper mit echter Physik, am Gurt verhakt. Links halten drückt nach
  // links, rechts nach rechts, beide zugleich lupfen. Wer mit dem Rücken ins
  // Sägemehl fällt, hat den Gang verloren; je Gang zehn Punkte, dazu ein bis
  // zehn für den Wurf. Die ersten neun Gegner kommen in fester Folge, jeder
  // kündigt seinen Angriff an. Der eingebaute Schwinger kommt in zwölf Welten
  // weit, dieselbe Saat gibt denselben Lauf – hoch wie quer; nichts tun,
  // dauernd drücken und Hämmern scheitern früh.
  {
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.goto(`${BASIS}/hosenlupf`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappHosenlupf?.view?.cssW > 0 && window.LernappHosenlupf.state.S, null, { timeout: 8000 });
    const satz = await seite.evaluate(() => document.querySelector(".hos-prompt")?.textContent || "");
    const befund = await seite.evaluate(() => {
      const H = window.LernappHosenlupf, { K, kern } = H, st = H.state;
      // Der eingebaute Schwinger im Spiel selbst, Bild für Bild wie am Gerät,
      // bis zum Gang bis; dann rührt sich niemand mehr.
      const spiel = (saat, bis) => {
        H.halte(saat);
        document.querySelector(".cm-bar-left .cm-icon-again").click();
        H.autopilot(true);
        H.losGehts();
        for (let n = 0; n < 1e5 && st.phase === "spiel" && !st.endet; n += 1) { if (st.autopilot && st.S.gang >= bis) H.autopilot(false); H.takt(1 / 60); }
        H.autopilot(false);
        const S = st.S;
        return { punkte: st.punkte, siege: S.siege, wuerfe: S.wuerfe, gang: S.gang, grund: S.grund, tick: S.tick };
      };
      const genau = [1, 2, 3].map((i) => spiel(i * 7919, 4));
      const nochmal = spiel(7919, 4);

      // Am Kern: viele Welten, ohne Bild.
      const wuerfel = (n) => { let a = n | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
      const zeiten = {};             // wie lange vor dem Angriff er ihn ansagt
      const lauf = (saat, wer, bis = 90000) => {
        const S = kern.neuerLauf(kern.neueWelt(wuerfel(saat)));
        let an = -1;
        const wuerfe = [];
        while (!S.aus && S.ms < bis) {
          const [l, r] = wer(S);
          S.ereignis.length = 0;
          kern.schritt(S, l, r);
          for (const e of S.ereignis) {
            if (e.art === "ansage") an = S.ms;
            if (e.art === "angriff" && an >= 0) { const a = S.er.art.art; zeiten[a] = Math.min(zeiten[a] ?? 1e9, S.ms - an); an = -1; }
            if (e.art === "kommt" || e.art === "gang") an = -1;
            if (e.art === "sieg") wuerfe.push(e.w);
          }
        }
        return { ms: S.ms, punkte: S.punkte, siege: S.siege, summe: S.wuerfe, aus: S.aus, wuerfe };
      };
      const saaten = Array.from({ length: 12 }, (_, i) => (i + 1) * 104729);
      const pilot = saaten.map((s) => lauf(s, (S) => kern.lotse(S)));
      const DUMM = {
        nichts: () => [false, false], links: () => [true, false], rechts: () => [false, true], beide: () => [true, true],
        hammer: (S) => { const k = S.tick % 14 < 7; return [k, k]; }, wechsel: (S) => { const k = Math.floor(S.tick / 40) % 2 === 0; return [k, !k]; },
      };
      const dumm = {};
      for (const [n, wer] of Object.entries(DUMM)) { const l = saaten.map((s) => lauf(s, wer)); dumm[n] = { zeit: Math.round(Math.max(...l.map((x) => x.ms))), punkte: Math.max(...l.map((x) => x.punkte)) }; }

      // Die Gegner: neun in fester Folge, danach mischt die Saat; das Wetter dazu.
      const folge = saaten.map((s) => { const W = kern.neueWelt(wuerfel(s)); return Array.from({ length: 30 }, (_, i) => kern.gangBei(W, i).art); });
      const wetter = [0, 2, 4, 6, 8].map((i) => kern.wetterBei(i));
      const alleWuerfe = pilot.flatMap((p) => p.wuerfe);
      return { genau, nochmal, note: K.NOTE, dumm, zeiten, wetter,
        pilot: { kuerzeste: Math.min(...pilot.map((p) => p.ms)), siege: pilot.map((p) => p.siege).sort((a, b) => a - b), rechnung: pilot.every((p) => p.punkte === p.siege * K.NOTE + p.summe) },
        wuerfe: { min: Math.min(...alleWuerfe), max: Math.max(...alleWuerfe), verschieden: new Set(alleWuerfe).size },
        anfang: [...new Set(folge.map((f) => f.slice(0, 9).join(" ")))], danach: new Set(folge.map((f) => f.slice(9).join(" "))).size };
    });
    pruefe(/links oder rechts|← oder →/i.test(satz) && /lupf/i.test(satz) && satz.length < 140, `Hosenlupf: Der Satz vor dem Start erklärt nicht, wie man drückt und lupft: «${satz}»`);
    pruefe(befund.genau.every((r) => r.siege >= 4 && r.siege <= 5 && r.gang === r.siege && r.grund !== "" && r.punkte === r.siege * 10 + r.wuerfe) && new Set(befund.genau.map((r) => r.tick)).size === 3,
      `Hosenlupf: Der eingebaute Schwinger gewinnt nicht vier Gänge (je 10 und der Wurf), verliert danach nicht, sobald er stillsteht, oder die Welten gleichen sich: ${JSON.stringify(befund.genau)}`);
    pruefe(JSON.stringify(befund.nochmal) === JSON.stringify(befund.genau[0]), `Hosenlupf: Dieselbe Saat gibt nicht denselben Lauf: ${JSON.stringify([befund.genau[0], befund.nochmal])}`);
    pruefe(befund.pilot.kuerzeste >= 15000 && befund.pilot.siege[6] >= 10 && befund.pilot.rechnung,
      `Hosenlupf: Der eingebaute Schwinger kommt in zwölf Welten nicht weit, oder die Punkte sind nicht Gänge × 10 + Würfe: ${JSON.stringify(befund.pilot)}`);
    pruefe(befund.wuerfe.min >= 1 && befund.wuerfe.max >= 7 && befund.wuerfe.verschieden >= 5, `Hosenlupf: Höhe und Drehung des Wurfs zählen kaum verschieden: ${JSON.stringify(befund.wuerfe)}`);
    pruefe(["nichts", "beide"].every((n) => befund.dumm[n].zeit < 9000 && befund.dumm[n].punkte === 0) && Object.values(befund.dumm).every((d) => d.zeit < 25000 && d.punkte <= 45),
      `Hosenlupf: Nichts tun, dauernd drücken, Hämmern oder Hin und Her reicht zu weit: ${JSON.stringify(befund.dumm)}`);
    pruefe(befund.anfang.length === 1 && befund.anfang[0] === "lehrling metzger senn langer turner zwilling zwilling boeser muni" && befund.danach === 12 && befund.wetter.join(" ") === "morgen mittag foehn gewitter abend",
      `Hosenlupf: Die ersten neun Gegner kommen nicht in fester Folge, danach mischt die Saat nicht, oder das Wetter wechselt nicht: ${JSON.stringify([befund.anfang, befund.danach, befund.wetter])}`);
    pruefe(Object.keys(befund.zeiten).length >= 7 && Object.values(befund.zeiten).every((t) => t >= 690), `Hosenlupf: Ein Angriff kommt weniger als 0,7 s nach seiner Ansage: ${JSON.stringify(befund.zeiten)}`);

    // Quer dieselbe Welt, derselbe Lauf.
    await seite.setViewportSize({ width: 1180, height: 700 });
    await seite.waitForTimeout(150);
    const quer = await seite.evaluate(() => {
      const H = window.LernappHosenlupf, st = H.state;
      H.halte(7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot(true);
      H.losGehts();
      for (let n = 0; n < 1e5 && st.phase === "spiel" && !st.endet; n += 1) { if (st.autopilot && st.S.gang >= 4) H.autopilot(false); H.takt(1 / 60); }
      H.autopilot(false);
      return { tick: st.S.tick, punkte: st.punkte, grund: st.S.grund, breit: H.view.cssW, hoch: H.view.hoch };
    });
    pruefe(quer.breit > 1000 && !quer.hoch && ["tick", "punkte", "grund"].every((w) => quer[w] === befund.genau[0][w]), `Hosenlupf: Quer entsteht ein anderer Lauf als hoch: ${JSON.stringify([quer, befund.genau[0]])}`);
    await seite.setViewportSize({ width: 420, height: 760 });
    await seite.waitForTimeout(150);

    // Finger, Maus und Tasten: Der erste Druck startet und zählt schon. Jede
    // Seite drückt zu sich, beide zugleich (oder ein Wisch hinauf) lupfen.
    const eingaben = await seite.evaluate(() => {
      const H = window.LernappHosenlupf, st = H.state, host = document.querySelector("#hos-stage");
      const probe = (an, aus) => {
        H.halte(7919);
        document.querySelector(".cm-bar-left .cm-icon-again").click();
        document.activeElement?.blur?.();
        const vor = st.phase, l = [];
        an("links");
        const los = st.phase;
        for (let i = 0; i < 90; i += 1) H.takt(1 / 60);
        l.push(st.S.ich.dir);
        aus("links"); an("rechts");
        for (let i = 0; i < 6; i += 1) H.takt(1 / 60);
        l.push(st.S.ich.dir);
        aus("rechts");
        for (let i = 0; i < 6; i += 1) H.takt(1 / 60);
        l.push(st.S.ich.dir);
        return { vor, los, l: l.map(Math.sign).join() };
      };
      const lupft = (tun) => {
        H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); document.activeElement?.blur?.(); H.losGehts();
        for (let i = 0; i < 80; i += 1) H.takt(1 / 60);
        const vor = st.S.ich.lupf > 0 || st.S.ich.pause > 0;
        tun();
        for (let i = 0; i < 4; i += 1) H.takt(1 / 60);
        const nach = st.S.ich.lupf > 0 || st.S.ich.pause > 0;
        H.allesLos();
        return !vor && nach;
      };
      const zeig = (name, art, id, x, y = 560) => host.dispatchEvent(new PointerEvent(name, { pointerId: id, pointerType: art, button: 0, clientX: x, clientY: y, bubbles: true }));
      const ort = { links: 90, rechts: 330 };
      const mit = (art) => probe((s) => zeig("pointerdown", art, s === "links" ? 5 : 6, ort[s]), (s) => zeig("pointerup", art, s === "links" ? 5 : 6, ort[s]));
      const taste = (name, key) => document.dispatchEvent(new KeyboardEvent(name, { key, bubbles: true, cancelable: true }));
      const tasten = (l, r) => probe((s) => taste("keydown", s === "links" ? l : r), (s) => taste("keyup", s === "links" ? l : r));
      return {
        alle: { finger: mit("touch"), maus: mit("mouse"), pfeile: tasten("ArrowLeft", "ArrowRight"), ad: tasten("a", "d") },
        lupf: {
          zweiFinger: lupft(() => { zeig("pointerdown", "touch", 5, 90); zeig("pointerdown", "touch", 6, 330); }),
          wisch: lupft(() => { zeig("pointerdown", "touch", 7, 330, 600); for (const y of [585, 565, 540]) zeig("pointermove", "touch", 7, 330, y); }),
          hinauf: lupft(() => taste("keydown", "ArrowUp")), leer: lupft(() => taste("keydown", " ")), beide: lupft(() => { taste("keydown", "ArrowLeft"); taste("keydown", "ArrowRight"); }), nichts: lupft(() => {}),
        },
        rollt: window.scrollY,
      };
    });
    await seite.waitForFunction(() => getComputedStyle(document.querySelector(".hos-prompt")).opacity === "0", null, { timeout: 5000 }).catch(() => {});
    const weg = await seite.evaluate(() => getComputedStyle(document.querySelector(".hos-prompt")).opacity);
    pruefe(Object.values(eingaben.alle).every((e) => e.vor === "bereit" && e.los === "spiel" && e.l === "-1,1,0") && ["zweiFinger", "wisch", "hinauf", "leer", "beide"].every((w) => eingaben.lupf[w]) && !eingaben.lupf.nichts && eingaben.rollt === 0 && weg === "0",
      `Hosenlupf: Finger, Maus oder Tasten starten, drücken oder lupfen nicht: ${JSON.stringify([eingaben, weg])}`);

    // Nach zwei gewonnenen Gängen rührt er sich nicht mehr: die Tafel mit der Rechnung.
    await seite.evaluate(() => {
      const H = window.LernappHosenlupf, st = H.state;
      H.halte(7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot(true);
      H.losGehts();
      for (let n = 0; n < 1e5 && st.phase === "spiel" && !st.endet; n += 1) { if (st.autopilot && st.S.gang >= 2) H.autopilot(false); H.takt(1 / 60); }
      H.autopilot(false);
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForTimeout(1600);
    const tafel = await seite.evaluate(() => {
      const st = window.LernappHosenlupf.state;
      return {
        zahl: document.querySelector(".cm-result-score")?.textContent, label: document.querySelector(".cm-result-label")?.textContent || "",
        text: document.querySelector(".cm-result-detail")?.textContent || "",
        kasse: [...document.querySelectorAll(".cm-result-rechnung > span")].map((t) => t.textContent),
        phase: st.phase, punkte: st.punkte, wuerfe: st.S.wuerfe,
      };
    });
    const k = tafel.kasse;
    pruefe(tafel.phase === "ende" && tafel.zahl === String(tafel.punkte) && /Punkte/.test(tafel.label) && tafel.punkte === 20 + tafel.wuerfe && k.length === 6
      && k[0] === "2 Gänge gewonnen" && k[1] === "20" && /^Würfe/.test(k[2]) && k[3] === `+ ${tafel.wuerfe}` && k[4] === "zusammen" && k[5] === String(tafel.punkte)
      && /^Der Senn hat dich auf den Rücken gelegt · \d+ Sekunden$/.test(tafel.text),
      `Hosenlupf: Nach dem Ende steht keine Tafel mit Gängen, Würfen, zusammen, Grund und Sekunden: ${JSON.stringify(tafel)}`);
    const ohneRegel = await klassenOhneRegel(seite);
    pruefe(ohneRegel.length === 0, `Hosenlupf: Klassen ohne Regel: ${ohneRegel.join(", ")}`);
    await kontext.close();
  }
  {
    // Ein eigener Lauf, angeschaut – zweimal: Aufgezeichnet sind die Saat und
    // je Schritt, welche Seiten gehalten waren; daraus rechnet der Kern
    // denselben Kampf neu, mit denselben Würfen, demselben Klang und Ende.
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.addInitScript(() => {
      if (sessionStorage.getItem("__hosenlupf")) return;
      sessionStorage.setItem("__hosenlupf", "1");
      localStorage.setItem("mini.name", "Schwingerkönigin");
    });
    await seite.goto(`${BASIS}/hosenlupf`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappHosenlupf?.view?.cssW > 0 && window.LernappHosenlupf.state.S, null, { timeout: 8000 });
    // Mit den Knöpfen gespielt: zwei Gänge gut, danach nichts mehr. Die Uhr geht mit dem
    // Spiel mit: Im Zeitraffer schluckte die Klangsperre (90 ms) sonst den zweiten Aufprall.
    const spur = await seite.evaluate(() => {
      const H = window.LernappHosenlupf, st = H.state, l = [], uhr = performance.now.bind(performance); let dazu = 0;
      performance.now = () => uhr() + dazu;
      H.losGehts();
      for (let n = 0; n < 1e5 && st.phase === "spiel" && !st.endet; n += 1) {
        dazu += 1000 / 60;
        const S = st.S, [li, re] = S.gang < 2 ? H.kern.lotse(S) : [false, false];
        for (const [s, an] of [["links", li], ["rechts", re]]) if (an) H.druecken(s); else H.loslassen(s);
        H.takt(1 / 60);
        if (!st.endet) l.push([S.tick, S.punkte, S.gang, Math.round(S.ich.hx * 1000), Math.round(S.er.hy * 1000)]);
      }
      return l;
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForFunction(() => [...(window.__miniGeister?.keys?.() || [])].some((k) => k.startsWith("swissWrestling_")), null, { timeout: 4000 }).catch(() => {});
    const gespielt = await seite.evaluate(() => {
      const st = window.LernappHosenlupf.state;
      const kennung = localStorage.getItem("mini.id");
      const geist = window.__miniGeister?.get(`swissWrestling_${kennung}`) || null;
      let d = null;
      try { d = JSON.parse(geist?.bahn || "null"); } catch { d = null; }
      const lauf = window.LernappGeist.entpacke(geist?.bahn);
      const toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return {
        kennung, saat: d?.s ?? null, level: geist?.level || "", mitEingabe: Boolean(lauf?.a && lauf?.b && lauf?.c), aus: lauf?.c ? Boolean(lauf.c[lauf.c.length - 1] & 64) : false,
        punkte: st.punkte, grund: st.grund, siege: st.S.siege, tick: st.S.tick,
        fallTon: toene.filter((t) => t === "hosenlupf.aufprall").length, jubelTon: toene.filter((t) => t === "hosenlupf.jubel").length, kurs: window.LernappHosenlupf.kursText(24),
      };
    });
    pruefe(gespielt.kennung && Number.isInteger(gespielt.saat) && gespielt.level === "h1" && gespielt.mitEingabe && gespielt.aus
      && gespielt.siege >= 1 && gespielt.punkte > 10 && gespielt.grund !== "" && gespielt.fallTon >= 2 && gespielt.jubelTon >= 1,
      `Hosenlupf: Der Lauf wird nicht mit Saat, Zügen und Ende hinterlegt (oder es klingt nicht): ${JSON.stringify({ ...gespielt, kurs: undefined })}`);
    await seite.goto(`${BASIS}/hosenlupf?zuschauen=${gespielt.kennung}`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappHosenlupf?.state?.phase === "zuschauen", null, { timeout: 8000 }).catch(() => {});
    const kurs = await seite.evaluate(() => window.LernappHosenlupf.kursText(24));
    pruefe(kurs === gespielt.kurs && kurs.split("\n").length === 24, `Hosenlupf: Beim Zuschauen kommen andere Gegner:\n  gespielt ${gespielt.kurs.slice(0, 300)}\n  angeschaut ${kurs.slice(0, 300)}`);
    const beobachten = (leeren) => seite.evaluate((leeren) => {
      window.__schau = { aus: 0, tafel: 0, weg: [], zu: false };
      if (leeren && window.ArcadeKlang) window.ArcadeKlang.protokoll.length = 0;
      const st = window.LernappHosenlupf.state;
      const f = () => {
        const S = st.S;
        if (st.phase === "zuschauen" && !st.endet && S.tick > 9) window.__schau.weg.push([S.tick, S.punkte, S.gang, Math.round(S.ich.hx * 1000), Math.round(S.er.hy * 1000)]);
        if (!window.__schau.aus && st.endet) window.__schau.aus = performance.now();
        const offen = Boolean(document.querySelector(".gz-tafel:not([hidden])"));
        if (!offen) window.__schau.zu = true;
        if (!window.__schau.tafel && window.__schau.zu && offen) window.__schau.tafel = performance.now();
        if (!window.__schau.tafel) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    }, leeren);
    const ansehen = () => seite.evaluate(() => {
      const st = window.LernappHosenlupf.state;
      const toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return {
        phase: st.phase, punkte: st.punkte, grund: st.grund, endet: st.endet > 0, tafel: Boolean(document.querySelector(".gz-tafel:not([hidden]) .gz-nochmal")),
        siege: st.S.siege, tick: st.S.tick, fallTon: toene.filter((t) => t === "hosenlupf.aufprall").length,
        vorTafel: Math.round((window.__schau.tafel || performance.now()) - window.__schau.aus), weg: window.__schau.weg,
      };
    });
    const damals = new Map(spur.map((p) => [p[0], p]));
    const vergleich = (l) => {
      const beide = l.filter((q) => damals.has(q[0]));
      return { proben: l.length, gleich: beide.length, anders: beide.filter((q) => q.some((v, i) => v !== damals.get(q[0])[i])).length };
    };
    await beobachten(false);
    // Beim Zuschauen drückt der Finger nicht.
    await seite.mouse.click(100, 500);
    await seite.keyboard.press("ArrowRight");
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const erstes = await ansehen();
    await beobachten(true);
    await seite.click(".gz-nochmal").catch(() => {});
    await seite.waitForFunction(() => window.LernappHosenlupf.state.phase === "zuschauen" && !window.LernappHosenlupf.state.endet, null, { timeout: 4000 }).catch(() => {});
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const zweites = await ansehen();
    [["erste", erstes], ["zweite", zweites]].forEach(([wie, a]) => {
      const neben = vergleich(a.weg);
      pruefe(a.phase === "zuschauen" && a.tafel && a.endet && ["punkte", "grund", "siege", "tick"].every((w) => a[w] === gespielt[w]),
        `Hosenlupf: Beim ${wie}n Zuschauen geschieht nicht dasselbe wie gespielt: ${JSON.stringify({ gespielt: { ...gespielt, kurs: undefined }, angeschaut: { ...a, weg: undefined } })}`);
      pruefe(a.fallTon >= 1 && a.vorTafel >= 700 && neben.gleich > 60 && neben.anders === 0,
        `Hosenlupf: Beim ${wie}n Zuschauen fehlt der Klang oder das Ende vor der Tafel, oder ein Schwinger steht anderswo: ${JSON.stringify({ ...a, weg: undefined, neben })}`);
    });
    await kontext.close();
  }
