  // --- 4g102. Abbruchbirne: Schwung holen, die Häuser mit rotem Kreuz einreissen, Golden nie berühren ----
  // Ein Kran fährt von selbst; die Hand führt Laufkatze und Seil, den Rest
  // macht das Pendel. m Stockwerke auf einmal zählen 1 + 2 + … + m. Der Pilot
  // kommt in festen Welten weit; dieselbe Saat gibt denselben Lauf – hoch wie
  // quer; nichts tun, stillhalten und stures Wippen enden vor der ersten oder
  // zweiten Mauer oder am ersten Denkmal.
  {
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.goto(`${BASIS}/abbruchbirne`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappAbbruchbirne?.view?.cssW > 0 && window.LernappAbbruchbirne.state.S, null, { timeout: 8000 });
    const satz = await seite.evaluate(() => document.querySelector(".abb-prompt")?.textContent || "");
    const befund = await seite.evaluate(() => {
      const H = window.LernappAbbruchbirne;
      const { K, kern } = H;
      const st = H.state;
      const rund = (v, n = 100) => Math.round(v * n) / n;
      // Der Pilot im Spiel selbst, bis zur Spielzeit bis (ms); dann rührt sich
      // niemand mehr.
      const spiel = (saat, bis) => {
        H.halte(saat);
        document.querySelector(".cm-bar-left .cm-icon-again").click();
        H.autopilot(true);
        H.losGehts();
        for (let n = 0; n < 1e5 && !st.endet; n += 1) { if (st.autopilot && st.S.ms >= bis) H.autopilot(false); H.takt(1 / 60); }
        const S = st.S;
        return { punkte: st.punkte, stock: S.stock, haeuser: S.haeuser, meist: S.meist, grund: S.grund, tick: S.tick, f: rund(S.f) };
      };
      const genau = [1, 2, 3].map((i) => spiel(i * 7919, 26000));
      const nochmal = spiel(7919, 26000);
      H.autopilot(false);

      // Am Kern: Welten ohne Bild. Eine kleine Saatfolge wie im Spiel.
      const zufall = (s) => () => { s = (s + 0x6d2b79f5) | 0; let a = Math.imul(s ^ (s >>> 15), 1 | s); a = (a + Math.imul(a ^ (a >>> 7), 61 | a)) ^ a; return ((a ^ (a >>> 14)) >>> 0) / 4294967296; };
      const welt = (i) => kern.neuerLauf(kern.neueWelt(zufall((i + 1) * 104729)));
      // hand(S) sagt alle drei Schritte, wohin Laufkatze und Seil sollen (Meter).
      const lauf = (i, hand, bis = 90000) => {
        const S = welt(i); let zx = kern.ZX_AB, zl = kern.ZL_AB;
        while (!S.aus && S.ms < bis) { if (S.tick % 3 === 0) { const [x, l] = hand(S); zx = kern.zuX(x); zl = kern.zuL(l); } kern.schritt(S, zx, zl); }
        return { ms: S.ms, punkte: S.punkte, grund: S.grund };
      };
      const acht = (hand) => { const l = Array.from({ length: 8 }, (_, i) => lauf(i, hand)); return { zeit: Math.max(...l.map((x) => x.ms)), punkte: Math.max(...l.map((x) => x.punkte)) }; };
      const nichts = acht(() => [5, 12]);
      const halten = [[13.4, 17.2], [13.4, 3.2], [1.9, 17.2], [9, 15]].map((p) => acht(() => p));
      const wippen = [0.35, 0.5, 0.8, 1.2].map((T) => acht((S) => [Math.floor(S.ms / 1000 / T) % 2 ? 11 : 4, 14]));

      // Neues an fester Stelle, in jeder Welt; davor kam die Art nie.
      const NEU = { denkmal: 3, glas: 5, kamin: 10, tank: 13, platte: 17 };
      const fehler = { stelle: 0, zufrueh: 0, anfang: 0, geraeumt: 0, wind: 0, enden: 0 };
      for (let i = 0; i < 8; i += 1) {
        const W = welt(i).W; kern.weltBis(W, 700);
        for (const [art, n] of Object.entries(NEU)) { if (W.h[n].art !== art || !W.h[n].neu) fehler.stelle += 1; if (W.h.findIndex((h) => h.art === art) !== n) fehler.zufrueh += 1; }
        if (W.h[0].art !== "riegel" || W.h[1].art !== "riegel" || W.h[0].x0 < 9) fehler.anfang += 1;
        if (W.h.findIndex((h) => h.raeumt) !== 19) fehler.geraeumt += 1;
        if (!(W.wind[0]?.x >= 280)) fehler.wind += 1;
        // Nie überlappen zwei Bauten.
        for (let j = 1; j < W.h.length; j += 1) if (W.h[j].x0 < W.h[j - 1].x1 + 1.5) fehler.enden += 1;
      }
      const kurve = [0, 60, 150, 300, 500, 900].map((f) => rund(kern.tempo(f)));

      // Ein Schlag von Hand gestellt: Die Kugel trifft einen Stock mit Wucht.
      const schlag = (n, hoehe, v) => {
        const S = welt(0); kern.weltBis(S.W, 700);
        const h = S.W.h[n];
        // Alles davor ist schon weg, und der Kran steht passend davor.
        for (let j = 0; j < n; j += 1) { S.W.h[j].k = 0; S.W.h[j].tot = true; }
        S.f = h.x0 - 9; S.kx = 7; S.l = K.HJ - hoehe; S.x = h.x0 - K.R - 0.05; S.y = hoehe; S.vx = v; S.vy = 0;
        const l = Math.sqrt((S.x - S.f - S.kx) ** 2 + (S.y - K.HJ) ** 2); S.l = l;
        const p0 = S.punkte;
        for (let j = 0; j < 12 && !S.aus; j += 1) kern.schritt(S, kern.zuX(7), kern.zuL(l));
        return { p: S.punkte - p0, k: h.k, aus: S.grund };
      };
      const schlaege = { oben: schlag(2, 7.5, 24), mitte: schlag(2, 4.5, 24), unten: schlag(2, 1.5, 24), sacht: schlag(2, 4.5, 6), denkmal: schlag(3, 3, 12), glas: schlag(5, 7.5, 20), platte: schlag(17, 4.5, 14), geraeumt: schlag(19, 4.5, 12) };
      // Der Schwung: Seil einziehen, wenn die Kugel unten durchgeht.
      const schwung = (ein) => {
        const S = welt(0); for (const h of S.W.h) h.tot = true;
        S.x = S.f + 7 - 5; S.kx = 7; S.l = 16; S.y = K.HJ - Math.sqrt(16 * 16 - 25);
        let max = 0;
        for (let n = 0; n < 500; n += 1) { const unten = Math.abs(S.x - S.f - S.kx) < 1.6; kern.schritt(S, kern.zuX(7), kern.zuL(ein && S.ms > 200 && (unten || S.l < 15.4) ? 8 : 16)); for (const h of S.h) h.tot = true; max = Math.max(max, Math.abs(S.vx - S.vf)); }
        return rund(max);
      };
      return { genau, nochmal, nichts, halten, wippen, fehler, kurve, schlaege, schwung: [schwung(false), schwung(true)] };
    });
    pruefe(/rotem Kreuz/.test(satz) && /[Gg]old/.test(satz) && satz.length < 170, `Abbruchbirne: Der Satz vor dem Start erklärt nicht, worum es geht: «${satz}»`);
    pruefe(befund.genau.every((r) => r.tick * 11 >= 26000 && r.haeuser >= 5 && r.meist >= 2 && r.punkte > r.stock && r.grund !== "") && new Set(befund.genau.map((r) => JSON.stringify(r))).size === 3,
      `Abbruchbirne: Der Pilot kommt nicht in jeder Welt durch die ersten 26 Sekunden, oder die Welten gleichen sich: ${JSON.stringify(befund.genau)}`);
    pruefe(JSON.stringify(befund.nochmal) === JSON.stringify(befund.genau[0]), `Abbruchbirne: Dieselbe Saat gibt nicht denselben Lauf: ${JSON.stringify([befund.genau[0], befund.nochmal])}`);
    pruefe(befund.nichts.zeit < 22000 && befund.nichts.punkte === 0 && befund.halten.every((h) => h.zeit < 26000 && h.punkte <= 12) && befund.wippen.every((h) => h.zeit < 40000 && h.punkte <= 25),
      `Abbruchbirne: Nichts tun, Stillhalten oder stures Wippen reicht zu weit: ${JSON.stringify([befund.nichts, befund.halten, befund.wippen])}`);
    pruefe(Object.values(befund.fehler).every((n) => n === 0), `Abbruchbirne: Neues kommt nicht an fester Stelle, zu früh, oder Bauten stehen ineinander: ${JSON.stringify(befund.fehler)}`);
    pruefe(befund.kurve.every((v, i) => i === 0 || v > befund.kurve[i - 1]) && befund.kurve[0] < 0.8 && befund.kurve[5] > 7, `Abbruchbirne: Der Kran wird nicht stetig schneller: ${befund.kurve.join(" ")}`);
    const g = befund.schlaege;
    pruefe(g.oben.p === 1 && g.oben.k === 2 && g.mitte.p === 3 && g.mitte.k === 1 && g.unten.p === 6 && g.unten.k === 0 && g.sacht.p === 0 && g.sacht.k === 3
      && g.denkmal.aus === "denkmal" && g.glas.k === 0 && g.platte.k === 4 && g.geraeumt.aus === "bewohnt",
      `Abbruchbirne: Ein Schlag oben, in der Mitte und unten zählt nicht 1, 3 und 6, oder Denkmal, Glas, Plattenbau und das bewohnte Haus verhalten sich nicht wie beschrieben: ${JSON.stringify(g)}`);
    pruefe(befund.schwung[1] > befund.schwung[0] * 1.2, `Abbruchbirne: Wer das Seil unten einzieht, gewinnt keinen Schwung: ${befund.schwung.join(" → ")} m/s`);

    // Quer dieselbe Welt, derselbe Lauf.
    await seite.setViewportSize({ width: 1180, height: 700 });
    await seite.waitForTimeout(150);
    const quer = await seite.evaluate(() => {
      const H = window.LernappAbbruchbirne, st = H.state;
      H.halte(7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot(true);
      H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) { if (st.autopilot && st.S.ms >= 26000) H.autopilot(false); H.takt(1 / 60); }
      H.autopilot(false);
      return { tick: st.S.tick, punkte: st.punkte, grund: st.S.grund, breit: H.view.cssW, quer: H.view.quer };
    });
    pruefe(quer.breit > 1000 && quer.quer && quer.tick === befund.genau[0].tick && quer.punkte === befund.genau[0].punkte && quer.grund === befund.genau[0].grund,
      `Abbruchbirne: Quer entsteht ein anderer Lauf als hoch: ${JSON.stringify([quer, befund.genau[0]])}`);
    await seite.setViewportSize({ width: 420, height: 760 });
    await seite.waitForTimeout(150);

    // Finger, Maus und Tasten: Der Finger zählt als Weg, wo immer er liegt; die
    // Maus zeigt direkt; die Tasten schieben. Am Anschlag geht nichts verloren.
    const eingaben = await seite.evaluate(() => {
      const H = window.LernappAbbruchbirne, st = H.state, h = H.hand;
      const host = document.querySelector("#abb-stage");
      const neu = () => { H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); document.activeElement?.blur?.(); return st.phase; };
      const zeig = (art, wo, typ, x, y, id = 7) => wo.dispatchEvent(new PointerEvent(typ, { pointerId: id, pointerType: art, button: 0, buttons: 1, clientX: x, clientY: y, bubbles: true }));
      const vor = [neu()];
      const x0 = h.x, l0 = h.l;
      zeig("touch", host, "pointerdown", 200, 560);
      const los = [st.phase, h.x - x0, h.l - l0];
      zeig("touch", window, "pointermove", 250, 600);
      const finger = [h.x - x0, h.l - l0];
      zeig("touch", window, "pointermove", 1400, 600);
      const anschlag = h.x;
      zeig("touch", window, "pointermove", 1360, 600);
      const zurueck = anschlag - h.x;
      zeig("touch", window, "pointermove", 1300, 300, 9);
      const fremd = anschlag - h.x === zurueck;
      zeig("touch", window, "pointerup", 1360, 600);
      zeig("touch", window, "pointermove", 1200, 300);
      const los2 = anschlag - h.x === zurueck;
      vor.push(neu());
      zeig("mouse", host, "pointerdown", 260, 420, 1);
      const r = document.querySelector(".abb-feld").getBoundingClientRect();
      const maus = [Math.abs(H.cam.l + (260 - r.left) / H.cam.s - st.S.f - h.x) < 0.8, st.phase];
      vor.push(neu());
      const taste = (typ, key) => document.dispatchEvent(new KeyboardEvent(typ, { key, bubbles: true, cancelable: true }));
      const tasten = [];
      for (const [k, was, d] of [["ArrowRight", "x", 1], ["ArrowLeft", "x", -1], ["ArrowDown", "l", 1], ["ArrowUp", "l", -1], ["d", "x", 1], ["a", "x", -1], ["s", "l", 1], ["w", "l", -1]]) {
        const v = h[was]; taste("keydown", k); for (let i = 0; i < 9; i += 1) H.takt(1 / 60); taste("keyup", k);
        const n = h[was]; for (let i = 0; i < 5; i += 1) H.takt(1 / 60);
        tasten.push((n - v) * d > 0.5 && h[was] === n);
      }
      return { vor, los, finger, zurueck, fremd, los2, maus, tasten, rollt: window.scrollY };
    });
    await seite.waitForTimeout(600);
    const weg = await seite.evaluate(() => getComputedStyle(document.querySelector(".abb-prompt")).opacity);
    pruefe(eingaben.vor.every((p) => p === "bereit") && eingaben.los.join() === "spiel,0,0" && eingaben.finger.every((m) => m > 1.4) && eingaben.zurueck > 1.2 && eingaben.fremd && eingaben.los2
      && eingaben.maus[0] && eingaben.maus[1] === "spiel" && eingaben.tasten.every(Boolean) && eingaben.rollt === 0 && Number(weg) < 0.05,
      `Abbruchbirne: Finger, Maus oder Tasten führen Laufkatze und Seil nicht: ${JSON.stringify([eingaben, weg])}`);

    // Nach zwanzig Sekunden rührt er sich nicht mehr: die Tafel mit der Rechnung.
    await seite.evaluate(() => {
      const H = window.LernappAbbruchbirne, st = H.state;
      H.halte(7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot(true);
      H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) { if (st.autopilot && st.S.ms >= 15000) H.autopilot(false); H.takt(1 / 60); }
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForTimeout(1600);
    const tafel = await seite.evaluate(() => {
      const st = window.LernappAbbruchbirne.state, S = st.S;
      return {
        zahl: document.querySelector(".cm-result-score")?.textContent, label: document.querySelector(".cm-result-label")?.textContent || "", text: document.querySelector(".cm-result-detail")?.textContent || "",
        kasse: [...document.querySelectorAll(".cm-result-rechnung > span")].map((t) => t.textContent), phase: st.phase, punkte: st.punkte, stock: S.stock, extra: S.extra, meist: S.meist,
      };
    });
    const k = tafel.kasse;
    pruefe(tafel.phase === "ende" && tafel.zahl === String(tafel.punkte) && /Punkte/.test(tafel.label) && k.length === 6 && k[0] === `${tafel.stock} Stockwerke` && k[1] === String(tafel.stock)
      && k[2] === `bis zu ${tafel.meist} auf einmal` && k[3] === `+ ${tafel.extra}` && k[4] === "zusammen" && k[5] === String(tafel.punkte) && tafel.stock + tafel.extra === tafel.punkte
      && /^(Der Kran fuhr i|Die Kugel traf das D|Der Kamin fiel auf |Im Haus wohnten|Der Gastank riss)[^·]* · \d+ Sekunden$/.test(tafel.text),
      `Abbruchbirne: Nach dem Ende steht keine Tafel mit Stockwerken, Zugabe = zusammen, Grund und Sekunden: ${JSON.stringify(tafel)}`);
    const ohneRegel = await klassenOhneRegel(seite);
    pruefe(ohneRegel.length === 0, `Abbruchbirne: Klassen ohne Regel: ${ohneRegel.join(", ")}`);
    await kontext.close();
  }
  {
    // Ein eigener Lauf, angeschaut – zweimal: Aufgezeichnet sind die Saat und
    // die Hand alle 33 ms; daraus entsteht derselbe Lauf Schritt für Schritt
    // neu – derselbe Schwung, dieselben Einstürze, dasselbe Ende.
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.addInitScript(() => {
      if (sessionStorage.getItem("__abbruchbirne")) return;
      sessionStorage.setItem("__abbruchbirne", "1");
      localStorage.setItem("mini.name", "Kranführerin");
    });
    await seite.goto(`${BASIS}/abbruchbirne`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappAbbruchbirne?.view?.cssW > 0 && window.LernappAbbruchbirne.state.S, null, { timeout: 8000 });
    // Von Hand: Ein zittriger Pilot führt die Hand (nicht die Welt) zwölf
    // Sekunden lang, danach hält sie still.
    const spur = await seite.evaluate(() => {
      const H = window.LernappAbbruchbirne, st = H.state, K = H.K, P = H.pilot.pilotNeu({ zitter: 0.3, saat: 5 });
      const l = [];
      H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) {
        const S = st.S;
        if (S.ms < 12000) { H.pilot.ziel(S, P); if (Number.isFinite(P.zx)) { H.hand.x = K.KX0 + P.zx * K.QX + 0.021; H.hand.l = K.L0 + P.zl * K.QL + 0.03; } }
        H.takt(1 / 60);
        if (!st.endet) l.push([S.tick, S.punkte, Math.round(S.x * 1e6), Math.round(S.y * 1e6)]);
      }
      return l;
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForFunction(() => [...(window.__miniGeister?.keys?.() || [])].some((k) => k.startsWith("wreckingBall_")), null, { timeout: 4000 }).catch(() => {});
    const gespielt = await seite.evaluate(() => {
      const st = window.LernappAbbruchbirne.state;
      const kennung = localStorage.getItem("mini.id");
      const geist = window.__miniGeister?.get(`wreckingBall_${kennung}`) || null;
      let d = null;
      try { d = JSON.parse(geist?.bahn || "null"); } catch { d = null; }
      const lauf = window.LernappGeist.entpacke(geist?.bahn);
      const toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return {
        kennung, saat: d?.s ?? null, level: geist?.level || "", mitEingabe: Boolean(lauf?.a && lauf?.b), punkte: st.punkte, grund: st.grund, tick: st.S.tick, stock: st.S.stock,
        einsturz: toene.includes("abbruchbirne.einsturz"), bruch: toene.some((t) => /abbruchbirne\.(holz|stein|glas)/.test(t)), kurs: window.LernappAbbruchbirne.kursText(30),
      };
    });
    pruefe(gespielt.kennung && Number.isInteger(gespielt.saat) && gespielt.level === "a1" && gespielt.mitEingabe && gespielt.punkte >= 3 && gespielt.grund !== "" && gespielt.einsturz && gespielt.bruch,
      `Abbruchbirne: Der Lauf wird nicht mit Saat und Hand hinterlegt (oder es klingt nicht): ${JSON.stringify({ ...gespielt, kurs: undefined })}`);
    await seite.goto(`${BASIS}/abbruchbirne?zuschauen=${gespielt.kennung}`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappAbbruchbirne?.state?.phase === "zuschauen", null, { timeout: 8000 }).catch(() => {});
    const kurs = await seite.evaluate(() => window.LernappAbbruchbirne.kursText(30));
    pruefe(kurs === gespielt.kurs && kurs.split(" ").length === 30, `Abbruchbirne: Beim Zuschauen steht eine andere Strasse:\n  gespielt ${gespielt.kurs.slice(0, 300)}\n  angeschaut ${kurs.slice(0, 300)}`);
    const beobachten = (leeren) => seite.evaluate((leeren) => {
      window.__schau = { aus: 0, tafel: 0, weg: [], zu: false };
      if (leeren && window.ArcadeKlang) window.ArcadeKlang.protokoll.length = 0;
      const st = window.LernappAbbruchbirne.state;
      const f = () => {
        if (st.phase === "zuschauen" && !st.endet && st.S.tick > 9) window.__schau.weg.push([st.S.tick, st.S.punkte, Math.round(st.S.x * 1e6), Math.round(st.S.y * 1e6)]);
        if (!window.__schau.aus && st.endet) window.__schau.aus = performance.now();
        const offen = Boolean(document.querySelector(".gz-tafel:not([hidden])"));
        if (!offen) window.__schau.zu = true;
        if (!window.__schau.tafel && window.__schau.zu && offen) window.__schau.tafel = performance.now();
        if (!window.__schau.tafel) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    }, leeren);
    const ansehen = () => seite.evaluate(() => {
      const st = window.LernappAbbruchbirne.state;
      const toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return {
        phase: st.phase, punkte: st.punkte, grund: st.grund, endet: st.endet > 0, tafel: Boolean(document.querySelector(".gz-tafel:not([hidden]) .gz-nochmal")), tick: st.S.tick, stock: st.S.stock,
        toene: toene.includes("abbruchbirne.einsturz"), vorTafel: Math.round((window.__schau.tafel || performance.now()) - window.__schau.aus), weg: window.__schau.weg,
      };
    });
    const damals = new Map(spur.map((p) => [p[0], p]));
    const vergleich = (l) => { const beide = l.filter((q) => damals.has(q[0])); return { proben: l.length, gleich: beide.length, anders: beide.filter((q) => q.some((v, i) => v !== damals.get(q[0])[i])).length }; };
    await beobachten(false);
    // Beim Zuschauen führt der Finger nicht.
    await seite.mouse.move(100, 500); await seite.mouse.down(); await seite.mouse.move(300, 300); await seite.mouse.up();
    await seite.keyboard.press("ArrowRight");
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const erstes = await ansehen();
    await beobachten(true);
    await seite.click(".gz-nochmal").catch(() => {});
    await seite.waitForFunction(() => window.LernappAbbruchbirne.state.phase === "zuschauen" && !window.LernappAbbruchbirne.state.endet, null, { timeout: 4000 }).catch(() => {});
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const zweites = await ansehen();
    [["erste", erstes], ["zweite", zweites]].forEach(([wie, a]) => {
      const neben = vergleich(a.weg);
      pruefe(a.phase === "zuschauen" && a.tafel && a.endet && ["punkte", "grund", "tick", "stock"].every((w) => a[w] === gespielt[w]),
        `Abbruchbirne: Beim ${wie}n Zuschauen geschieht nicht dasselbe wie gespielt: ${JSON.stringify({ gespielt: { ...gespielt, kurs: undefined }, angeschaut: { ...a, weg: undefined } })}`);
      pruefe(a.toene && a.vorTafel >= 800 && neben.gleich > 40 && neben.anders === 0,
        `Abbruchbirne: Beim ${wie}n Zuschauen fehlt der Klang oder das Ende vor der Tafel, oder die Kugel ist woanders: ${JSON.stringify({ ...a, weg: undefined, neben })}`);
    });
    await kontext.close();
  }
