// Wanderfalke: der Abschnitt aus scripts/check-spiele.mjs. Er läuft nicht für sich,
// sondern nur dort, zwischen den anderen Abschnitten (er braucht browser, pruefe …).

  // --- 4g108. Wanderfalke: Halten stürzt, Loslassen fängt ab – Beute nur im Sturz und schnell genug ----
  // Ein Wanderfalke fliegt durch ein Alpental (WebGL, hier von der Software
  // gezeichnet). Halten legt die Flügel an, Loslassen öffnet sie; der Finger
  // lenkt mit dem Weg, den er macht. Beute gibt Kraft und Punkte nach Tempo,
  // sonst weicht sie aus. Der Pilot kommt in festen Tälern eine halbe Minute
  // weit; dieselbe Saat gibt denselben Lauf, hoch wie quer; nichts tun,
  // Dauerhalten und Hämmern bringen nichts. Neues kommt an fester Stelle und
  // zuerst allein. Dazu ein eigener Lauf, zweimal angeschaut.
  {
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.goto(`${BASIS}/wanderfalke`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappWanderfalke?.view?.cssW > 0 && window.LernappWanderfalke.state.S, null, { timeout: 15000 });
    const satz = await seite.evaluate(() => document.querySelector(".wfk-prompt")?.textContent || "");
    const befund = await seite.evaluate(() => {
      const H = window.LernappWanderfalke, { K, kern } = H, st = H.state;
      const rund = (v, n = 100) => Math.round(v * n) / n;
      const wuerfel = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
      // Der Pilot im Spiel selbst bis zur Spielzeit bis (ms); danach hält er
      // nur noch, bis es aus ist.
      const spiel = (saat, bis) => {
        H.halte(saat);
        document.querySelector(".cm-bar-left .cm-icon-again").click();
        H.autopilot({ zahl: wuerfel(7) });
        H.losGehts();
        let lebt = false;
        for (let n = 0; n < 1e5 && !st.endet; n += 1) {
          if (st.autopilot && st.S.ms >= bis) { lebt = true; H.autopilot(false); H.eingabe.halt = true; }
          H.takt(1 / 60);
        }
        H.loslassen();
        const S = st.S;
        return { lebt, punkte: st.punkte, voegel: S.schlaege, z: rund(S.z, 1000), y: rund(S.y, 1000), grund: S.grund, tick: S.tick };
      };
      const genau = [1, 2, 3].map((i) => spiel(i * 7919, 26000));
      const nochmal = spiel(7919, 26000);
      H.autopilot(false);

      // Am Kern: acht Täler ohne Bild; spieler(S) sagt [gehalten, wohin].
      const saaten = Array.from({ length: 8 }, (_, i) => (i + 1) * 104729);
      const lauf = (saat, spieler) => { const S = kern.neuerLauf(kern.neueWelt(saat)); while (!S.aus && S.ms < 200000) { const [h, u] = spieler(S); kern.schritt(S, h, u); } return { s: S.ms / 1000, p: S.punkte, grund: S.grund }; };
      const dumm = {
        nichts: () => [false, 0], halten: () => [true, 0], haemmern: (S) => [S.tick % 26 < 13, 0], tippen: (S) => [S.tick % 60 < 10, 0], lange: (S) => [S.tick % 180 < 70, 0], ecke: (S) => [S.tick % 200 < 80, 90],
      };
      const gegen = Object.fromEntries(Object.entries(dumm).map(([k, f]) => { const l = saaten.map((s) => lauf(s, f)); return [k, { zeit: rund(Math.max(...l.map((x) => x.s)), 1), punkte: Math.max(...l.map((x) => x.p)), aus: l.every((x) => x.grund) }]; }));

      // Neues an fester Stelle, zuerst allein.
      const stellen = saaten.map((s) => {
        const W = kern.neueWelt(s);
        kern.weltBis(W, 4800);
        const erstes = (l) => (l.length ? Math.min(...l.map((x) => x.z0 ?? x.z)) : 0);
        return [erstes(W.aufwind), erstes(W.beute.filter((b) => b.art === "s")), erstes(W.bogen), erstes(W.seile), erstes(W.adler), erstes(W.ballone), erstes(W.rippen), erstes(W.boeen)].join();
      });
      const kurve = { tempo: [0, 1500, 3000, 5000, 9000].map((z) => rund(kern.tempo(z))), sinkt: [0, 1500, 3000, 5000, 9000].map((z) => rund(kern.wc(z))), breit: [0, 1500, 3000, 5000].map((z) => rund(kern.breite(z), 1)) };

      // Ein Vogel im Weg: Nur im Sturz und schnell genug schlägt er ihn.
      const probe = (v, halt) => {
        const W = kern.neueWelt(5);
        for (const l of [W.beute, W.aufwind, W.bogen, W.seile, W.rippen]) l.length = 0;
        const S = kern.neuerLauf(W);
        S.z = 700; S.y = kern.grund(700) + 140; S.u = 0; S.v = v; S.g = halt ? -0.9 : -0.1; S.f = halt ? 0 : 1; S.halt = halt; S.gestuerzt = true; S.instinkt = false;
        W.beute.push({ id: 1, art: "t", z0: 700 + 9 * Math.cos(S.g), u0: 0, y0: S.y + 9 * Math.sin(S.g), t0: 0, mit: false, weg: 0, wegT: 0, v: 13, weit: 0, takt: 1, ph: 0, z: 705, u: 0, y: S.y, vu: 0 });
        const arten = [];
        for (let i = 0; i < 60; i += 1) { kern.schritt(S, halt, 0); arten.push(...S.ereignis.map((e) => e.art)); }
        return { p: S.punkte, schlag: arten.includes("schlag"), weg: arten.includes("ausgewichen"), v: S.v };
      };
      const schlag = { schnell: probe(80, true), langsam: probe(24, true), offen: probe(80, false) };
      const stufen = [46, 63, 80, 96, 113, 118].map((v) => kern.punkteFuer(v));

      // Vor dem Boden warnt der Schatten: vom ersten Gelb bis «zu spät» vergeht
      // Zeit, und wer kurz nach dem Rot öffnet, kommt noch hoch – auch weit
      // hinten, wo alles schneller läuft.
      const leer = (z, y, v) => {
        const W = kern.neueWelt(5); kern.weltBis(W, z + 1700); for (const l of [W.beute, W.aufwind, W.bogen, W.seile, W.rippen, W.ballone, W.adler, W.boeen]) l.length = 0;
        const S = kern.neuerLauf(W); S.z = z; S.y = kern.grund(z) + y; S.v = v; S.instinkt = false; S.gestuerzt = true; S.boden = kern.boden(W, 0, z);
        return S;
      };
      const warnung = [[150, 75], [150, 110], [2600, 95], [7000, 110]].map(([z, v]) => {
        const S = leer(z, 330, v);
        let gelb = 0, rot = 0;
        while (!S.aus && !rot) { kern.schritt(S, true, 0); const n = kern.not(S); if (!gelb && n > 0.1) gelb = S.ms; if (n >= 1) rot = S.ms; }
        for (let i = 0; i < 18; i += 1) kern.schritt(S, true, 0);
        for (let i = 0; i < 160 && !S.aus; i += 1) kern.schritt(S, false, 0);
        return { frist: rot - gelb, lebt: !S.aus };
      });

      // Tief abgefangen: mehr Glieder der Serie als ein Schlag, und solange sie
      // hält, zählt der nächste Schlag doppelt.
      const wagnis = (() => {
        const S = leer(700, 60, 70); S.g = -0.6; S.f = 0; S.halt = true;
        let n = 0;
        while (!S.aus && kern.not(S) < 1.1 && n < 300) { kern.schritt(S, true, 0); n += 1; }
        for (let i = 0; i < 120 && !S.aus && !S.doppelt; i += 1) kern.schritt(S, false, 0);
        const serie = S.serie, vorher = S.punkte, doppelt = S.doppelt;
        S.v = 80; S.g = -0.9; S.f = 0; S.halt = true; S.y += 90;
        S.W.beute.push({ id: 1, art: "t", z0: S.z + 6, u0: S.u, y0: S.y - 7, t0: S.t, mit: false, weg: 0, wegT: 0, v: 13, weit: 0, takt: 1, ph: 0, z: S.z + 6, u: S.u, y: S.y - 7, vu: 0 }); S.bAb = 0;
        for (let i = 0; i < 30 && S.punkte === vorher; i += 1) kern.schritt(S, true, S.u);
        return { doppelt, serie, schlag: S.punkte - vorher, einfach: kern.punkteFuer(80) + serie };
      })();
      return { genau, nochmal, gegen, stellen, kurve, schlag, stufen, warnung, wagnis, webgl: H.bild.ok };
    });
    pruefe(/halten/i.test(satz) && /loslassen/i.test(satz) && satz.length < 140, `Wanderfalke: Der Satz vor dem Start erklärt nicht, wie man fliegt: «${satz}»`);
    pruefe(befund.genau.every((r) => r.lebt && r.punkte >= 8 && r.voegel >= 3 && r.grund) && new Set(befund.genau.map((r) => JSON.stringify(r))).size === 3,
      `Wanderfalke: Der Pilot kommt nicht in jedem Tal eine halbe Minute weit, oder die Täler gleichen sich: ${JSON.stringify(befund.genau)}`);
    pruefe(JSON.stringify(befund.nochmal) === JSON.stringify(befund.genau[0]), `Wanderfalke: Dieselbe Saat gibt nicht denselben Lauf: ${JSON.stringify([befund.genau[0], befund.nochmal])}`);
    pruefe(Object.values(befund.gegen).every((g) => g.aus && g.punkte <= 9) && befund.gegen.halten.zeit < 8 && befund.gegen.haemmern.zeit < 40,
      `Wanderfalke: Nichts tun, Dauerhalten, Hämmern oder die Ecke reichen zu weit: ${JSON.stringify(befund.gegen)}`);
    pruefe(new Set(befund.stellen).size === 1 && befund.stellen[0] === "500,770,1090,1390,2200,2570,2790,4200", `Wanderfalke: Neues kommt nicht an fester Stelle: ${JSON.stringify(befund.stellen)}`);
    const steigt = (l) => l.every((v, i) => i === 0 || v >= l[i - 1]) && l.at(-1) > l[0];
    pruefe(steigt(befund.kurve.tempo) && steigt(befund.kurve.sinkt) && befund.kurve.breit.at(-1) < befund.kurve.breit[0] * 0.6, `Wanderfalke: Es wird mit der Strecke nicht schwerer: ${JSON.stringify(befund.kurve)}`);
    pruefe(befund.schlag.schnell.schlag && befund.schlag.schnell.p >= 3 && befund.schlag.langsam.weg && befund.schlag.langsam.p === 0 && befund.schlag.offen.weg && befund.schlag.offen.p === 0
      && befund.stufen.join() === "1,2,3,4,5,5", `Wanderfalke: Er schlägt nicht nur im Sturz und schnell genug, oder die Punkte stimmen nicht: ${JSON.stringify([befund.schlag, befund.stufen])}`);
    pruefe(befund.warnung.every((w) => w.frist >= 1000 && w.lebt), `Wanderfalke: Der Schatten warnt zu spät: ${JSON.stringify(befund.warnung)}`);
    pruefe(befund.wagnis.doppelt && befund.wagnis.serie >= 2 && befund.wagnis.schlag === 2 * befund.wagnis.einfach, `Wanderfalke: Tief abfangen zählt nicht für die Serie, oder der Schlag danach nicht doppelt: ${JSON.stringify(befund.wagnis)}`);

    // Quer dasselbe Tal, derselbe Lauf.
    await seite.setViewportSize({ width: 1100, height: 660 });
    await seite.waitForTimeout(200);
    const quer = await seite.evaluate(() => {
      const H = window.LernappWanderfalke, st = H.state;
      const wuerfel = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
      H.halte(7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot({ zahl: wuerfel(7) });
      H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) { if (st.autopilot && st.S.ms >= 26000) { H.autopilot(false); H.eingabe.halt = true; } H.takt(1 / 60); }
      H.loslassen(); H.autopilot(false);
      return { tick: st.S.tick, punkte: st.punkte, grund: st.S.grund, breit: H.view.cssW };
    });
    pruefe(quer.breit > 900 && ["tick", "punkte", "grund"].every((w) => quer[w] === befund.genau[0][w]), `Wanderfalke: Quer entsteht ein anderer Lauf als hoch: ${JSON.stringify([quer, befund.genau[0]])}`);
    await seite.setViewportSize({ width: 420, height: 760 });
    await seite.waitForTimeout(200);

    // Finger, Maus und Tasten: Der erste Druck startet und stürzt schon;
    // ziehen lenkt, loslassen öffnet.
    const eingaben = await seite.evaluate(() => {
      const H = window.LernappWanderfalke, st = H.state, host = document.querySelector("#wfk-stage");
      const zeig = (art, was, x, id) => (was === "pointerdown" ? host : window).dispatchEvent(new PointerEvent(was, { pointerId: id, pointerType: art, button: 0, clientX: x, clientY: 520, bubbles: true }));
      const taste = (was, key) => document.dispatchEvent(new KeyboardEvent(was, { key, bubbles: true, cancelable: true }));
      const probe = (an, lenk, ab) => {
        H.halte(7919);
        document.querySelector(".cm-bar-left .cm-icon-again").click();
        document.activeElement?.blur?.();
        const vor = st.phase;
        an();
        const los = st.phase;
        for (let i = 0; i < 20; i += 1) H.takt(1 / 60);
        const haelt = st.S.halt;
        lenk();
        for (let i = 0; i < 30; i += 1) H.takt(1 / 60);
        const rechts = st.S.u > 2.5;
        ab();
        for (let i = 0; i < 3; i += 1) H.takt(1 / 60);
        return [vor, los, haelt, rechts, st.S.halt].join();
      };
      const mit = (art, id) => probe(() => zeig(art, "pointerdown", 200, id), () => { zeig(art, "pointermove", 230, id); zeig(art, "pointermove", 270, id); }, () => zeig(art, "pointerup", 270, id));
      return {
        finger: mit("touch", 5), maus: mit("mouse", 1),
        tasten: probe(() => taste("keydown", " "), () => taste("keydown", "ArrowRight"), () => { taste("keyup", " "); taste("keyup", "ArrowRight"); }), rollt: window.scrollY,
      };
    });
    await seite.waitForFunction(() => getComputedStyle(document.querySelector(".wfk-prompt")).opacity === "0", null, { timeout: 5000 }).catch(() => {});
    const weg = await seite.evaluate(() => getComputedStyle(document.querySelector(".wfk-prompt")).opacity);
    pruefe(["finger", "maus", "tasten"].every((w) => eingaben[w] === "bereit,spiel,true,true,false") && eingaben.rollt === 0 && weg === "0", `Wanderfalke: Finger, Maus oder Tasten starten, stürzen, lenken oder öffnen nicht: ${JSON.stringify([eingaben, weg])}`);

    // Die Tafel: Vögel und was sonst dazukam, zusammen, Grund, Tempo, Sekunden.
    await seite.evaluate(() => {
      const H = window.LernappWanderfalke, st = H.state;
      H.halte(7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot(true); H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) { if (st.autopilot && st.S.schlaege >= 2 && st.S.z > 340) { H.autopilot(false); H.eingabe.halt = true; } H.takt(1 / 60); }
      H.loslassen();
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForTimeout(1600);
    const tafel = await seite.evaluate(() => {
      const st = window.LernappWanderfalke.state, S = st.S;
      return { zahl: document.querySelector(".cm-result-score")?.textContent, text: document.querySelector(".cm-result-detail")?.textContent || "", kasse: [...document.querySelectorAll(".cm-result-rechnung > span")].map((t) => t.textContent), phase: st.phase, punkte: st.punkte, voegel: S.schlaege, summe: S.pBeute + S.pTief + S.pBogen + S.pAdler };
    });
    pruefe(tafel.phase === "ende" && tafel.zahl === String(tafel.punkte) && tafel.summe === tafel.punkte && tafel.punkte > 0 && (!tafel.kasse.length || (tafel.kasse[0] === `${tafel.voegel} Vögel geschlagen` && tafel.kasse.at(-1) === String(tafel.punkte)))
      && /^[A-ZÄÖÜ][^·]+ · bis \d+ km\/h · \d+ Sekunden$/.test(tafel.text), `Wanderfalke: Nach dem Ende steht keine Tafel mit Vögeln, Summe, Grund, Tempo und Sekunden: ${JSON.stringify(tafel)}`);
    const ohneRegel = await klassenOhneRegel(seite);
    pruefe(ohneRegel.length === 0, `Wanderfalke: Klassen ohne Regel: ${ohneRegel.join(", ")}`);
    await kontext.close();
  }
  {
    // Ein eigener Lauf, angeschaut – zweimal: Aufgezeichnet sind nur die Saat
    // und die Hand; daraus fliegt der Falke Schritt für Schritt neu.
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.addInitScript(() => {
      if (sessionStorage.getItem("__wanderfalke")) return;
      sessionStorage.setItem("__wanderfalke", "1");
      localStorage.setItem("mini.name", "Falknerin");
    });
    await seite.goto(`${BASIS}/wanderfalke`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappWanderfalke?.view?.cssW > 0 && window.LernappWanderfalke.state.S, null, { timeout: 15000 });
    const spur = await seite.evaluate(() => {
      const H = window.LernappWanderfalke, st = H.state, l = [];
      H.autopilot(true);
      H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) {
        const S = st.S;
        if (st.autopilot && S.ms > 9000) { H.autopilot(false); H.eingabe.uz = -14.3; H.eingabe.halt = true; }
        H.takt(1 / 60);
        if (!st.endet) l.push([S.tick, S.punkte, S.z.toFixed(4), S.y.toFixed(4), S.u.toFixed(4)].join());
      }
      H.loslassen();
      return l;
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForFunction(() => [...(window.__miniGeister?.keys?.() || [])].some((k) => k.startsWith("falconDive_")), null, { timeout: 4000 }).catch(() => {});
    const gespielt = await seite.evaluate(() => {
      const st = window.LernappWanderfalke.state, kennung = localStorage.getItem("mini.id"), geist = window.__miniGeister?.get(`falconDive_${kennung}`) || null;
      let d = null;
      try { d = JSON.parse(geist?.bahn || "null"); } catch { d = null; }
      const lauf = window.LernappGeist.entpacke(geist?.bahn), c = lauf?.c ? lauf.c[lauf.c.length - 1] : 0;
      return { kennung, saat: d?.s ?? null, level: geist?.level || "", mitEingabe: Boolean(lauf?.a && lauf?.b && lauf?.c), aus: (((c % 16) + 16) % 16) >> 3, punkte: st.punkte, grund: st.grund, tick: st.S.tick, voegel: st.S.schlaege, kurs: window.LernappWanderfalke.kursText(1500) };
    });
    pruefe(gespielt.kennung && Number.isInteger(gespielt.saat) && gespielt.level === "w1" && gespielt.mitEingabe && gespielt.aus === 1 && gespielt.punkte > 0 && gespielt.grund,
      `Wanderfalke: Der Lauf wird nicht mit Saat, Hand und Ende hinterlegt: ${JSON.stringify({ ...gespielt, kurs: undefined })}`);
    await seite.goto(`${BASIS}/wanderfalke?zuschauen=${gespielt.kennung}`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappWanderfalke?.state?.phase === "zuschauen", null, { timeout: 15000 }).catch(() => {});
    const beobachten = (leeren) => seite.evaluate((leeren) => {
      window.__schau = { aus: 0, tafel: 0, weg: [], zu: false };
      if (leeren && window.ArcadeKlang) window.ArcadeKlang.protokoll.length = 0;
      const st = window.LernappWanderfalke.state;
      const f = () => {
        const S = st.S;
        if (st.phase === "zuschauen" && !st.endet && S.tick > 9) window.__schau.weg.push([S.tick, S.punkte, S.z.toFixed(4), S.y.toFixed(4), S.u.toFixed(4)].join());
        if (!window.__schau.aus && st.endet) window.__schau.aus = performance.now();
        const offen = Boolean(document.querySelector(".gz-tafel:not([hidden])"));
        if (!offen) window.__schau.zu = true;
        if (!window.__schau.tafel && window.__schau.zu && offen) window.__schau.tafel = performance.now();
        if (!window.__schau.tafel) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    }, leeren);
    const ansehen = () => seite.evaluate(() => {
      const st = window.LernappWanderfalke.state, toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return { phase: st.phase, punkte: st.punkte, grund: st.grund, endet: st.endet > 0, tafel: Boolean(document.querySelector(".gz-tafel:not([hidden]) .gz-nochmal")), tick: st.S.tick, voegel: st.S.schlaege, schlagTon: toene.filter((t) => t === "wanderfalke.schlag").length, kurs: window.LernappWanderfalke.kursText(1500), vorTafel: Math.round((window.__schau.tafel || performance.now()) - window.__schau.aus), weg: window.__schau.weg };
    });
    const damals = new Map(spur.map((p) => [p.split(",")[0], p]));
    const vergleich = (l) => { const beide = l.filter((q) => damals.has(q.split(",")[0])); return { proben: l.length, gleich: beide.length, anders: beide.filter((q) => q !== damals.get(q.split(",")[0])).length }; };
    await beobachten(false);
    // Beim Zuschauen lenkt der Finger nicht.
    await seite.mouse.click(100, 500);
    await seite.keyboard.press("ArrowRight");
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const erstes = await ansehen();
    await beobachten(true);
    await seite.click(".gz-nochmal").catch(() => {});
    await seite.waitForFunction(() => window.LernappWanderfalke.state.phase === "zuschauen" && !window.LernappWanderfalke.state.endet, null, { timeout: 4000 }).catch(() => {});
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const zweites = await ansehen();
    [["erste", erstes], ["zweite", zweites]].forEach(([wie, a]) => {
      const neben = vergleich(a.weg);
      pruefe(a.phase === "zuschauen" && a.tafel && a.endet && ["punkte", "grund", "tick", "voegel", "kurs"].every((w) => a[w] === gespielt[w]),
        `Wanderfalke: Beim ${wie}n Zuschauen geschieht nicht dasselbe wie gespielt: ${JSON.stringify({ gespielt: { ...gespielt, kurs: undefined }, angeschaut: { ...a, weg: undefined, kurs: undefined }, gleichesTal: a.kurs === gespielt.kurs })}`);
      pruefe(a.schlagTon === gespielt.voegel && a.vorTafel >= 450 && neben.gleich > 15 && neben.anders === 0,
        `Wanderfalke: Beim ${wie}n Zuschauen fehlt der Klang oder das Ende vor der Tafel, oder der Falke fliegt anders: ${JSON.stringify({ ...a, weg: undefined, kurs: undefined, neben })}`);
    });
    await kontext.close();
  }
