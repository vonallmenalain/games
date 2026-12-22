  // --- 4g88. Klavierzügler: Zwei Seile, ein Balken, ein Flügel auf Rollen ----
  // Der Balken steigt von selbst; links halten hebt das linke Ende, rechts
  // halten das rechte, das Stück rollt mit Trägheit zur tiefen Seite. Über
  // das Ende hinaus oder in ein offenes Fenster: aus. Im goldenen Fenster
  // wird geliefert. Geprüft am Kern (Haus, Kurve, Rollen, Ereignisse,
  // nachgebildete Spieler) und im Spiel (Steuerung, Tafel, Aufzeichnung).
  {
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.goto(`${BASIS}/klavierzuegler`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappKlavierzuegler?.view?.cssW > 0 && window.LernappKlavierzuegler.state.S, null, { timeout: 15000 });
    const satz = await seite.evaluate(() => document.querySelector(".klz-prompt")?.textContent || "");
    const befund = await seite.evaluate(() => {
      const H = window.LernappKlavierzuegler;
      const { K, kern, pilot } = H;
      const st = H.state;
      const neu = () => { document.querySelector(".cm-bar-left .cm-icon-again").click(); };
      const rund = (v, n = 100) => Math.round(v * n) / n;
      const wuerfel = (saat) => { let a = saat >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
      const welt = (saat) => kern.neueWelt(wuerfel(saat));
      // Der Pilot im Spiel selbst, Bild für Bild, bis ins 12. Stockwerk; dann
      // zieht nur noch die rechte Seite.
      const spiel = (saat, sek = 1 / 60) => {
        H.halte(saat); neu(); H.autopilot(true); H.losGehts();
        for (let n = 0; n < 40000 && !st.endet; n += 1) {
          if (st.autopilot && st.S.kE >= 12) { H.autopilot(false); H.druecken("rechts"); }
          H.takt(sek);
        }
        const S = st.S;
        return { hoch: rund(S.hoch), lief: S.lieferungen, tg: S.trinkgeld, punkte: st.punkte, grund: st.grund, k: S.kE };
      };
      const genau = [1, 2, 3].map((i) => spiel(i * 7919));
      const nochmal = spiel(7919);
      H.autopilot(false); H.allesLos();

      // Das Haus über 12 Saaten: was in den ersten Stockwerken steht.
      const welten = Array.from({ length: 12 }, (_, i) => { const W = welt((i + 1) * 104729); kern.weltBis(W, 70); return W; });
      const arten = (W, k) => W.st[k].fenster.map((F) => F.art).filter((a) => a !== "zu").sort().join();
      const fest = { offen2: 0, gold5: 0, laden8: 0, vorher: 0, terrassen: 0, taube11: 0, boee16: 0, ruck21: 0, frueh: 0, weg: 0 };
      const oft = { fruehOffen: 0, spaetOffen: 0 };
      for (const W of welten) {
        if (arten(W, 1) !== "") fest.vorher += 1;
        if (arten(W, 2) !== "offen") fest.offen2 += 1;
        if (arten(W, 5) !== "gold") fest.gold5 += 1;
        if (arten(W, 8) !== "laden") fest.laden8 += 1;
        for (let k = 1; k < 8; k += 1) if (/laden/.test(arten(W, k))) fest.frueh += 1;
        for (let k = 1; k < 11; k += 1) if (W.st[k].ereignis) fest.frueh += 1;
        for (const k of [11, 21, 31, 41, 51]) if (W.st[k].art !== "terrasse" || W.st[k].fenster.length) fest.terrassen += 1;
        if (W.st[11].ereignis !== "taube") fest.taube11 += 1;
        if (W.st[16].ereignis !== "boee") fest.boee16 += 1;
        if (W.st[21].ereignis !== "ruck") fest.ruck21 += 1;
        for (let k = 2; k <= 70; k += 1) {
          const xs = W.st[k].fenster.filter((F) => F.art === "offen" || F.art === "laden").map((F) => F.x);
          // Immer gibt es eine Lücke, durch die ein Stück passt.
          if (!kern.luecken(xs).some(([a, b]) => b - a > 0.45)) fest.weg += 1;
          if (k <= 12) oft.fruehOffen += xs.length; else if (k > 50) oft.spaetOffen += xs.length;
        }
      }
      const kurve = { tempo: [0, 20, 60, 130, 200, 300].map((h) => rund(kern.tempo(h + K.Y0))), offen: [rund(oft.fruehOffen / 11 / 12), rund(oft.spaetOffen / 20 / 12)] };

      // Am Kern: die Seile, das Rollen, das Halten der Neigung.
      const lauf = (l, r, ms, vor = null) => { const S = kern.neuerLauf(welt(104729)); if (vor) vor(S); while (S.ms < ms && !S.aus) kern.schritt(S, l, r); return S; };
      const ruhe = lauf(false, false, 1000), links = lauf(true, false, 400), rechts = lauf(false, true, 400), beide = lauf(true, true, 1000);
      const S1 = lauf(true, false, 150); const n1 = kern.neigung(S1); for (let i = 0; i < 20; i += 1) kern.schritt(S1, false, false);
      const v1 = S1.v; for (let i = 0; i < 20; i += 1) kern.schritt(S1, false, false);
      const seile = { ruheX: ruhe.x, ruheN: kern.neigung(ruhe), ruheY: rund(kern.mitte(ruhe)), beideY: rund(kern.mitte(beide)), linksN: rund(kern.neigung(links)), linksV: rund(links.v), rechtsN: rund(kern.neigung(rechts)), rechtsV: rund(rechts.v), bleibt: Math.abs(kern.neigung(S1) - n1) < 0.05 && Math.abs(kern.neigung(S1)) > 0.05, rolltWeiter: S1.v > v1 && v1 > 0 };
      // Über das Ende, ins offene Fenster, ins goldene, die Uhr kippt.
      const rand = lauf(true, false, 5000);
      const W2 = welt(104729), F2 = W2.st[2].fenster.find((F) => F.art === "offen"), F5 = kern.weltBis(W2, 8) || W2.st[5].fenster.find((F) => F.art === "gold");
      const vorFenster = (F, x, stueck = "fluegel") => { const S = kern.neuerLauf(welt(104729)); S.yl = F.y0 - 0.2; S.yr = F.y0 - 0.2; S.x = x; S.kE = F.k; S.stueck = stueck; const ev = []; for (let i = 0; i < 260 && !S.aus; i += 1) { kern.schritt(S, false, false); for (const e of S.ereignis) ev.push(e.art); } return { aus: S.aus, wie: S.verlust?.wie || "", lief: S.lieferungen, tg: S.trinkgeld, stueck: S.stueck, ev: ev.filter((e) => e !== "stock").join() }; };
      const offen = vorFenster(F2, F2.x + 0.3), vorbei = vorFenster(F2, F2.x + K.FB + 0.1), gold = vorFenster(F5, F5.x + 0.5);
      const uhr = kern.neuerLauf(welt(104729)); uhr.stueck = "uhr"; uhr.x = -2; for (let i = 0; i < 400 && !uhr.aus; i += 1) kern.schritt(uhr, true, false);
      // Jedes Stück rollt auf seine Art: wie weit nach demselben kurzen Zug.
      const rollt = {}; for (const s of kern.FOLGE) { const S = kern.neuerLauf(welt(104729)); S.stueck = s; for (let i = 0; i < 130; i += 1) kern.schritt(S, i < 14, i >= 50 && i < 64); rollt[s] = rund(S.x); }
      // Was rüttelt: Tauben ziehen ihr Ende hinunter, die Böe schiebt, das Seil gibt nach.
      const ereignis = (e, s, ms) => { const S = kern.neuerLauf(welt(104729)); S.yl = 60; S.yr = 60; S.kE = kern.stockBei(60); S[e] = { t: 0, s, da: false }; S.x = -s; const n = []; while (S.ms < ms && !S.aus) { kern.schritt(S, false, false); n.push(kern.neigung(S)); } return { an: rund(Math.max(...n.slice(0, 85).map(Math.abs))), n: rund(kern.neigung(S)), v: rund(S.v) }; };
      const taube = ereignis("taube", 1, 2300), ruck = ereignis("ruck", -1, 1500), boee = (() => { const S = kern.neuerLauf(welt(104729)); S.yl = 5.2; S.yr = 5.2; S.kE = 9; S.boee = { t: 0, s: 1, da: false }; S.x = -2.9; let vor = 0; while (S.ms < 3000) { kern.schritt(S, false, false); if (S.ms < 1300) vor = Math.max(vor, Math.abs(S.v)); } return { vor, x: rund(S.x), ev: S.boee === null || S.boee.da }; })();

      // Nachgebildete Spieler: Sie sehen spät, greifen daneben, schauen nicht weit.
      const spieler = (saat, art) => { const S = kern.neuerLauf(welt(saat)), P = pilot.pilotNeu({ saat, ...art }); while (!S.aus && S.ms < 400000) { const z = pilot.ziel(S, P); kern.schritt(S, z[0], z[1]); } return S; };
      const mitteVon = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];
      const gruppe = (art, n = 21) => { const l = Array.from({ length: n }, (_, i) => spieler((i + 1) * 7919, art)); const t = l.map((S) => S.ms / 1000); return { t: Math.round(mitteVon(t)), p: mitteVon(l.map((S) => S.punkte)), tMax: Math.round(Math.max(...t)), wie: [...new Set(l.map((S) => S.verlust?.wie))].sort().join() }; };
      const stufen = {
        neuling: gruppe({ verzug: 0.3, vor: 0.3, takt: 0.2, k1: 1.0, k2: 0.11, vMax: 1.3, nMax: 0.22, tot: 0.06, streuX: 0.35, streuV: 0.4, streuT: 0.09, streuN: 0.015, weit: 2, neu: 1.0 }),
        geuebt: gruppe({ verzug: 0.25, vor: 0.7, takt: 0.14, k1: 1.4, k2: 0.15, vMax: 2.0, nMax: 0.28, tot: 0.04, streuX: 0.2, streuV: 0.22, streuT: 0.055, streuN: 0.012, weit: 3, neu: 0.6, eile: 0.15 }),
        koenner: gruppe({ verzug: 0.22, vor: 0.92, takt: 0.09, k1: 2.0, k2: 0.17, vMax: 3.0, nMax: 0.34, tot: 0.028, streuX: 0.09, streuV: 0.1, streuT: 0.03, streuN: 0.01, weit: 3, neu: 0.3, eile: 0.4 }),
        pilot: gruppe({}, 9),
      };
      // Wer nichts tut, nur eine Seite oder beide hält, wild drückt oder in
      // einer Ecke sitzen bleibt, kommt nicht weit.
      const dumm = (f) => { const l = Array.from({ length: 12 }, (_, i) => { const S = kern.neuerLauf(welt((i + 1) * 7919)), r = wuerfel(i + 99), m = { n: 0 }; while (!S.aus && S.ms < 200000) { const [a, b] = f(S, r, m); kern.schritt(S, a, b); } return S.punkte; }); return Math.max(...l); };
      const gegen = {
        nichts: dumm(() => [false, false]), links: dumm(() => [true, false]), beide: dumm(() => [true, true]),
        wild: dumm((S, r, m) => { if (m.n <= S.tick) { m.n = S.tick + 5 + r() * 30; m.l = r() < 0.5; m.r = r() < 0.5; } return [m.l, m.r]; }),
        ecke: Math.max(...[-3, -2.4, -1.7, 1.2, 1.7, 2.4, 3].map((x) => dumm((S) => { S.x = x; S.v = 0; S.goldK = kern.stockBei(kern.mitte(S)); return [false, false]; }))),
      };
      H.halte(null);
      return { genau, nochmal, fest, kurve, seile, rand: { wie: rand.verlust?.wie, ms: rand.ms }, offen, vorbei, gold, uhr: uhr.verlust?.wie, rollt, taube, ruck, boee, stufen, gegen, bild: H.bild.ok };
    });
    pruefe(satz === "Halte ← oder → (oder die Maus): Dieses Ende steigt, das Stück rollt zum anderen. Offene Fenster meiden, im goldenen abliefern!",
      `Klavierzügler: Vor dem Start steht die Regel nicht da: ${satz}`);
    pruefe(befund.genau.every((r) => r.k >= 12 && r.lief >= 1 && r.punkte >= 40 && r.grund !== "") && JSON.stringify(befund.nochmal) === JSON.stringify(befund.genau[0]),
      `Klavierzügler: Der Pilot kommt nicht in jedem Haus ins 12. Stockwerk (mit einer Lieferung), oder dasselbe Haus gibt nicht denselben Lauf: ${JSON.stringify({ genau: befund.genau, nochmal: befund.nochmal })}`);
    pruefe(Object.values(befund.fest).every((n) => n === 0),
      `Klavierzügler: Neues kommt nicht einzeln und an fester Stelle (offen im 2., gold im 5., Rollladen im 8., Tauben im 11., Böe im 16., Seil im 21. Stock, Terrassen), oder ein Stockwerk hat keinen Weg: ${JSON.stringify(befund.fest)}`);
    {
      const k = befund.kurve, steigt = (l) => l.every((v, i) => i === 0 || v > l[i - 1]);
      pruefe(steigt(k.tempo) && k.tempo[0] < 1.1 && k.tempo[5] > 3.5 && k.offen[1] > k.offen[0] * 1.3, `Klavierzügler: Es wird nicht schneller oder nicht dichter: ${JSON.stringify(k)}`);
    }
    {
      const { seile: s, rand, offen, vorbei, gold, uhr, rollt, taube, ruck, boee } = befund;
      pruefe(s.ruheX === 0 && s.ruheN === 0 && s.ruheY > 1.9 && s.beideY > s.ruheY + 1 && s.linksN < -0.08 && s.linksV > 0.05 && s.rechtsN > 0.08 && s.rechtsV < -0.05 && s.bleibt && s.rolltWeiter && rand.wie === "rechts" && rand.ms < 4000,
        `Klavierzügler: Die Seile heben nicht ihr Ende, die Neigung bleibt nicht, oder das Stück rollt nicht zur tiefen Seite und hinunter: ${JSON.stringify({ s, rand })}`);
      pruefe(offen.aus && offen.wie === "offen" && !vorbei.aus && gold.lief === 1 && gold.tg >= 10 && gold.stueck === "fass" && /lieferung.*aufgesetzt/.test(gold.ev) && !gold.aus && uhr === "uhr",
        `Klavierzügler: Offenes Fenster, goldenes Fenster oder die kippende Standuhr wirken nicht wie beschrieben: ${JSON.stringify({ offen, vorbei, gold, uhr })}`);
      pruefe(rollt.kaese > rollt.fluegel * 1.15 && new Set(Object.values(rollt)).size >= 4 && taube.an < 0.01 && taube.n < -0.05 && Math.abs(ruck.n) > 0.08 && boee.vor === 0 && boee.x > -2.7,
        `Klavierzügler: Die Stücke rollen alle gleich, oder Tauben, Seil und Böe wirken nicht (oder ohne Ansage): ${JSON.stringify({ rollt, taube, ruck, boee })}`);
    }
    {
      const { neuling, geuebt, koenner, pilot } = befund.stufen, g = befund.gegen;
      pruefe(neuling.t >= 7 && neuling.t <= 26 && geuebt.t > neuling.t && geuebt.p > neuling.p * 1.3 && koenner.t >= geuebt.t * 1.6 && koenner.p > geuebt.p * 2.5 && koenner.tMax <= 260 && pilot.p > koenner.p && pilot.tMax < 400,
        `Klavierzügler: Die nachgebildeten Spieler trennen sich nicht (Neuling, geübt, Könner, Pilot) oder spielen zu kurz oder zu lang: ${JSON.stringify(befund.stufen)}`);
      pruefe(g.nichts <= 15 && g.links <= 10 && g.beide <= 20 && g.wild <= 40 && g.ecke <= 110, `Klavierzügler: Wer nichts tut, wild drückt oder in der Ecke sitzt, kommt zu weit: ${JSON.stringify(g)}`);
    }

    // Finger: links, rechts, beide zugleich; dann Tasten und Maus. Der erste
    // Druck startet und zählt schon; die Seite rollt nicht.
    const finger = await seite.evaluate(() => {
      const H = window.LernappKlavierzuegler, st = H.state, host = document.querySelector("#klz-stage");
      H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click();
      const r = document.querySelector(".klz-feld").getBoundingClientRect();
      const zeig = (art, id, q) => (art === "pointerdown" ? host : window).dispatchEvent(new PointerEvent(art, { pointerId: id, pointerType: "touch", clientX: r.left + r.width * q, clientY: r.top + r.height * 0.8, bubbles: true }));
      const weiter = (n) => { for (let i = 0; i < n; i += 1) H.takt(1 / 60); };
      const vor = st.phase;
      zeig("pointerdown", 5, 0.2); const los = st.phase; weiter(12); const links = [st.S.l, st.S.r, H.kern.neigung(st.S)];
      zeig("pointerdown", 6, 0.8); weiter(2); const beide = [st.S.l, st.S.r];
      zeig("pointerup", 5, 0.2); weiter(12); const rechts = [st.S.l, st.S.r]; zeig("pointerup", 6, 0.8); weiter(2);
      // Ein ganz kurzer Tipp zwischen zwei Bildern zählt trotzdem.
      const yl = st.S.vl; zeig("pointerdown", 7, 0.1); zeig("pointerup", 7, 0.1); H.takt(0.0115); const tipp = st.S.l || st.S.vl > yl;
      return { vor, los, links, beide, rechts, frei: [haelt(st.S)], tipp, rollt: window.scrollY };
      function haelt(S) { return S.r; }
    });
    await seite.waitForFunction(() => getComputedStyle(document.querySelector(".klz-prompt")).opacity === "0", null, { timeout: 5000 }).catch(() => {});
    const weg = await seite.evaluate(() => getComputedStyle(document.querySelector(".klz-prompt")).opacity);
    const nachTaste = async (taste, n = 6) => { await seite.keyboard.down(taste); const s = await seite.evaluate((n) => { const H = window.LernappKlavierzuegler; for (let i = 0; i < n; i += 1) H.takt(1 / 60); return [H.state.phase, H.state.S.l, H.state.S.r]; }, n); await seite.keyboard.up(taste); return s.join(); };
    await seite.evaluate(() => { const H = window.LernappKlavierzuegler; H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); document.activeElement?.blur?.(); });
    const tasten = { links: await nachTaste("ArrowLeft"), rechts: await nachTaste("ArrowRight"), a: await nachTaste("a"), l: await nachTaste("l"), beide: await nachTaste("ArrowUp") };
    await seite.evaluate(() => { const H = window.LernappKlavierzuegler; H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); });
    const kasten = await seite.locator(".klz-feld").boundingBox();
    await seite.mouse.move(kasten.x + kasten.width * 0.8, kasten.y + kasten.height * 0.6);
    await seite.mouse.down();
    const maus = await seite.evaluate(() => { const H = window.LernappKlavierzuegler; for (let i = 0; i < 6; i += 1) H.takt(1 / 60); return [H.state.phase, H.state.S.l, H.state.S.r].join(); });
    await seite.mouse.up();
    pruefe(finger.vor === "bereit" && finger.los === "spiel" && finger.links[0] && !finger.links[1] && finger.links[2] < -0.02 && finger.beide.every(Boolean) && !finger.rechts[0] && finger.rechts[1] && !finger.frei[0] && finger.tipp && finger.rollt === 0 && weg === "0"
      && tasten.links === "spiel,true,false" && tasten.rechts === "spiel,false,true" && tasten.a === "spiel,true,false" && tasten.l === "spiel,false,true" && tasten.beide === "spiel,true,true" && maus === "spiel,false,true",
      `Klavierzügler: Finger, Tasten oder Maus ziehen nicht ihre Seite (oder der Satz bleibt stehen): ${JSON.stringify({ finger, weg, tasten, maus })}`);

    // Eine Lieferung, dann über den Rand: Die Tafel zeigt Meter + Trinkgeld.
    await seite.evaluate(() => {
      const H = window.LernappKlavierzuegler, st = H.state;
      H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot(true); H.losGehts();
      for (let n = 0; n < 40000 && !st.endet; n += 1) { if (st.autopilot && st.S.lieferungen >= 1 && !st.S.lieferung) { H.autopilot(false); H.druecken("links"); } H.takt(1 / 60); }
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForTimeout(1500);
    const tafel = await seite.evaluate(() => {
      const st = window.LernappKlavierzuegler.state, S = st.S;
      return { zahl: document.querySelector(".cm-result-score")?.textContent, label: document.querySelector(".cm-result-label")?.textContent || "", text: document.querySelector(".cm-result-detail")?.textContent || "", kasse: [...document.querySelectorAll(".cm-result-rechnung > span")].map((t) => t.textContent), phase: st.phase, punkte: st.punkte, tg: S.trinkgeld, lief: S.lieferungen };
    });
    const k = tafel.kasse;
    pruefe(tafel.phase === "ende" && tafel.zahl === String(tafel.punkte) && /Punkte/.test(tafel.label) && tafel.lief === 1 && k.length === 6 && k[0] === `${tafel.punkte - tafel.tg} m hoch` && k[1] === String(tafel.punkte - tafel.tg)
      && /^1 Lieferung/.test(k[2]) && k[3] === `+ ${tafel.tg}` && k[4] === "zusammen" && k[5] === String(tafel.punkte) && /^Das Weinfass .+ · \d+ Sekunden$/.test(tafel.text),
      `Klavierzügler: Nach dem Ende steht keine Tafel mit Punkten, Metern + Trinkgeld, Grund und Sekunden: ${JSON.stringify(tafel)}`);
    const ohneRegel = await klassenOhneRegel(seite);
    pruefe(ohneRegel.length === 0, `Klavierzügler: Klassen ohne Regel: ${ohneRegel.join(", ")}`);

    // Ohne WebGL: Das flache Bild zeigt dieselbe Welt, und das Spiel läuft.
    await seite.goto(`${BASIS}/klavierzuegler?ohnegl`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappKlavierzuegler?.view?.cssW > 0 && window.LernappKlavierzuegler.state.S, null, { timeout: 15000 });
    const flach = await seite.evaluate(() => {
      const H = window.LernappKlavierzuegler; H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); H.autopilot(true); H.losGehts();
      for (let n = 0; n < 700; n += 1) H.takt(1 / 60);
      H.zeichnen();
      const c = document.querySelector(".klz-hud"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, farben = new Set();
      for (let i = 0; i < d.length; i += 4 * 997) farben.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4));
      return { ok: H.bild.ok, farben: farben.size, k: H.state.S.kE, aus: H.state.S.aus };
    });
    pruefe(!flach.ok && flach.farben > 20 && flach.k >= 3 && !flach.aus, `Klavierzügler: Ohne WebGL gibt es kein Bild: ${JSON.stringify(flach)}`);
    await kontext.close();
  }
  {
    // Ein eigener Lauf, angeschaut – zweimal: dasselbe Haus, zur selben Zeit
    // am selben Ort, dieselbe Neigung, dieselbe Lieferung (mit Klang), am
    // Schluss der Absturz, dann die Tafel.
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.addInitScript(() => {
      if (sessionStorage.getItem("__zuegeln")) return;
      sessionStorage.setItem("__zuegeln", "1");
      localStorage.setItem("mini.name", "Zügelfrau");
    });
    await seite.goto(`${BASIS}/klavierzuegler`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappKlavierzuegler?.view?.cssW > 0 && window.LernappKlavierzuegler.state.S, null, { timeout: 15000 });
    const spur = await seite.evaluate(() => {
      const H = window.LernappKlavierzuegler, st = H.state, weg = [];
      H.autopilot(true); H.losGehts();
      for (let n = 0; n < 40000 && !st.endet; n += 1) {
        if (st.autopilot && st.S.lieferungen >= 1 && !st.S.lieferung) { H.autopilot(false); H.druecken("rechts"); }
        H.takt(1 / 60);
        if (!st.endet) weg.push([Math.round(st.S.ms), st.S.x, st.S.yl, st.S.yr]);
      }
      return weg;
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForFunction(() => [...(window.__miniGeister?.keys?.() || [])].some((k) => k.startsWith("pianoHoist_")), null, { timeout: 4000 }).catch(() => {});
    const gespielt = await seite.evaluate(() => {
      const st = window.LernappKlavierzuegler.state, kennung = localStorage.getItem("mini.id");
      const geist = window.__miniGeister?.get(`pianoHoist_${kennung}`) || null;
      let d = null;
      try { d = JSON.parse(geist?.bahn || "null"); } catch { d = null; }
      const lauf = window.LernappGeist.entpacke(geist?.bahn), toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return { kennung, saat: d?.s ?? null, level: geist?.level || "", mitOrt: Boolean(lauf?.a && lauf?.b && lauf?.c), aus: lauf?.c ? lauf.c[lauf.c.length - 1] & 64 : -1, punkte: st.punkte, grund: st.grund, lief: st.S.lieferungen, liefTon: toene.filter((t) => t === "klavierzuegler.lieferung").length, krach: toene.filter((t) => t === "klavierzuegler.krach").length, kurs: window.LernappKlavierzuegler.kursText(30) };
    });
    pruefe(gespielt.kennung && Number.isInteger(gespielt.saat) && gespielt.level === "k1" && gespielt.mitOrt && gespielt.aus === 64 && gespielt.lief === 1 && gespielt.grund !== "" && gespielt.liefTon === 1 && gespielt.krach === 1,
      `Klavierzügler: Der Lauf wird nicht mit Saat, Ort und Ende hinterlegt (oder es klingt nicht): ${JSON.stringify({ ...gespielt, kurs: undefined })}`);
    await seite.goto(`${BASIS}/klavierzuegler?zuschauen=${gespielt.kennung}`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappKlavierzuegler?.state?.phase === "zuschauen", null, { timeout: 15000 }).catch(() => {});
    const kurs = await seite.evaluate(() => { window.LernappKlavierzuegler.guete(0.3); return window.LernappKlavierzuegler.kursText(30); });
    pruefe(kurs === gespielt.kurs && kurs.length > 200, `Klavierzügler: Beim Zuschauen entsteht ein anderes Haus:\n  gespielt ${gespielt.kurs.slice(0, 300)}\n  angeschaut ${kurs.slice(0, 300)}`);
    const beobachten = (leeren) => seite.evaluate((leeren) => {
      window.__schau = { aus: 0, tafel: 0, weg: [], zu: false };
      if (leeren && window.ArcadeKlang) window.ArcadeKlang.protokoll.length = 0;
      const st = window.LernappKlavierzuegler.state;
      const f = () => {
        if (st.phase === "zuschauen" && !st.endet && st.S.ms > 100) window.__schau.weg.push([st.S.ms, st.S.x, st.S.yl, st.S.yr]);
        if (!window.__schau.aus && st.endet) window.__schau.aus = performance.now();
        const offen = Boolean(document.querySelector(".gz-tafel:not([hidden])"));
        if (!offen) window.__schau.zu = true;
        if (!window.__schau.tafel && window.__schau.zu && offen) window.__schau.tafel = performance.now();
        if (!window.__schau.tafel) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    }, leeren);
    const ansehen = () => seite.evaluate(() => {
      const st = window.LernappKlavierzuegler.state, toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return { phase: st.phase, punkte: st.punkte, grund: st.grund, endet: st.endet > 0, tafel: Boolean(document.querySelector(".gz-tafel:not([hidden]) .gz-nochmal")), lief: st.S.lieferungen, liefTon: toene.filter((t) => t === "klavierzuegler.lieferung").length, krach: toene.filter((t) => t === "klavierzuegler.krach").length, vorTafel: Math.round((window.__schau.tafel || performance.now()) - window.__schau.aus), weg: window.__schau.weg };
    });
    const damals = new Map(spur.map((p) => [p[0], p]));
    const vergleich = (weg) => {
      const gleich = weg.filter((q) => damals.has(q[0])).map((q) => { const p = damals.get(q[0]); return Math.max(Math.abs(q[1] - p[1]), Math.abs(q[2] - p[2]), Math.abs(q[3] - p[3])); });
      return { proben: weg.length, gleich: gleich.length, max: gleich.length ? Math.max(...gleich) : 99 };
    };
    await beobachten(false);
    // Beim Zuschauen lenkt der Finger nicht.
    await seite.mouse.move(80, 500);
    await seite.mouse.down();
    await seite.waitForTimeout(300);
    const nachher = await seite.evaluate(() => ({ phase: window.LernappKlavierzuegler.state.phase }));
    await seite.mouse.up();
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const erstes = await ansehen();
    await beobachten(true);
    await seite.click(".gz-nochmal").catch(() => {});
    await seite.waitForFunction(() => window.LernappKlavierzuegler.state.phase === "zuschauen" && !window.LernappKlavierzuegler.state.endet, null, { timeout: 4000 }).catch(() => {});
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const zweites = await ansehen();
    [["erste", erstes], ["zweite", zweites]].forEach(([wie, a]) => {
      const neben = vergleich(a.weg);
      pruefe(a.phase === "zuschauen" && a.tafel && a.endet && a.punkte === gespielt.punkte && a.grund === gespielt.grund && a.lief === 1 && nachher.phase === "zuschauen",
        `Klavierzügler: Beim ${wie}n Zuschauen geschieht nicht dasselbe wie gespielt: ${JSON.stringify({ gespielt: { ...gespielt, kurs: undefined }, angeschaut: { ...a, weg: undefined }, nachher })}`);
      pruefe(a.liefTon === 1 && a.krach === 1 && a.vorTafel >= 700 && neben.gleich > 60 && neben.max < 1e-9,
        `Klavierzügler: Beim ${wie}n Zuschauen fehlt der Klang der Lieferung, der Absturz vor der Tafel, oder das Stück ist nicht dort, wo es war: ${JSON.stringify({ ...a, weg: undefined, neben })}`);
    });
    await kontext.close();
  }
