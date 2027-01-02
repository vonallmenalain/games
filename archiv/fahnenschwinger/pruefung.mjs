// Fahnenschwinger: der Abschnitt aus scripts/check-spiele.mjs. Er läuft nicht für sich,
// sondern nur dort, zwischen den anderen Abschnitten (er braucht browser, pruefe …).

  // --- 4g112. Fahnenschwinger: Halten und schwingen, loslassen im Schwung, am Griff wieder fangen ----
  // Eine Fahne aus Seide, ein Band quer über den Platz, das mit jedem Wurf
  // steigt. Gefangen ist sie nur am freien Griff, nicht am Tuch; darunter
  // bleiben oder länger schwingen, als der Alphornbläser den Ton hält, gibt
  // eine Verwarnung, die zweite im selben Akt beendet die Runde, der Boden
  // sofort. Punkte: 1 je Wurf, 1 je halbe Drehung, 2 für den Knauf, 5 für den
  // Zuwurf. Der Pilot kommt in zwölf Welten weit; dieselbe Saat gibt denselben
  // Lauf – hoch wie quer; nichts tun, halten und hämmern bringen keinen Punkt.
  {
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.goto(`${BASIS}/fahnenschwinger`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappFahnenschwinger?.view?.cssW > 0 && window.LernappFahnenschwinger.state.S, null, { timeout: 8000 });
    const satz = await seite.evaluate(() => document.querySelector(".fah-prompt")?.textContent || "");
    const befund = await seite.evaluate(() => {
      const H = window.LernappFahnenschwinger, { K, kern, pilot } = H, st = H.state;
      const rund = (v, n = 100) => Math.round(v * n) / n;
      // Der Pilot im Spiel selbst, Bild für Bild, bis zur Spielzeit bis (ms).
      const spiel = (saat, bis) => {
        H.halte(saat);
        document.querySelector(".cm-bar-left .cm-icon-again").click();
        H.autopilot(true);
        H.losGehts();
        for (let n = 0; n < 1e5 && !st.endet && st.S.ms < bis; n += 1) H.takt(1 / 60);
        const S = st.S;
        return { punkte: st.punkte, n: S.n, drehungen: S.drehungen, gelb: S.gelb, wuerfe: S.wuerfe, hoch: rund(S.hoechste), tick: S.tick, x: rund(S.F.x, 1000), w: rund(S.F.w, 1000) };
      };
      const genau = [1, 2, 3].map((i) => spiel(i * 7919, 24000));
      const nochmal = spiel(7919, 24000);
      H.autopilot(false);

      // Am Kern: zwölf Welten, ohne Bild.
      const mitte = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];
      const lauf = (saat, f, bis = 240000) => { const S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(saat * 104729))), E = { x: 0, y: 190, an: false }; while (!S.aus && S.ms < bis) kern.schritt(S, f(S, E) || E); return S; };
      const laeufe = (f) => Array.from({ length: 12 }, (_, i) => { const S = lauf(i + 1, f(i)); return { ms: S.ms, punkte: S.punkte, n: S.n, grund: S.grund }; });
      const mitPilot = (o) => laeufe((i) => { const P = pilot.pilotNeu({ ...o, saat: i + 1 }); return (S) => pilot.hand(S, P); });
      const genauer = mitPilot({}), geuebt = mitPilot({ sicht: 0.25, zeit: 0.036, ort: 0.21, blick: 0.09, runden: 1, takt: 1.75, liest: 0.4, kraft: 0.07, gast: 0.6 }), neuling = mitPilot({ sicht: 0.32, zeit: 0.085, ort: 0.4, blick: 0.22, art: "ruck", mut: 2, pause: 0.9, liest: 0.9, kraft: 0.2, gast: 0.2 });
      const kurz = (l) => ({ zeit: mitte(l.map((x) => x.ms)), punkte: mitte(l.map((x) => x.punkte)), n: mitte(l.map((x) => x.n)), min: Math.min(...l.map((x) => x.n)) });
      const stur = [
        ["nichts", () => {}], ["halten", (S, E) => { E.an = true; }], ["ecke", (S, E) => { E.an = true; E.x = -420; E.y = 70; }],
        ...[66, 121, 198, 500].map((ms) => { const n = Math.round(ms / K.TAKT_MS); return [`haemmern${ms}`, (S, E) => { E.an = S.tick % n < n / 2; }]; }),
      ].map(([wie, f]) => { const l = laeufe(() => f); return { wie, ms: Math.max(...l.map((x) => x.ms)), punkte: Math.max(...l.map((x) => x.punkte)) }; });

      // Der Ablauf: Neues einzeln an fester Stelle, das Band steigt, der Ton
      // wird kürzer, die erste Böe kommt so spät, dass man sie kommen sieht.
      const NEU = { wind: 3, boee: 5, fenster: 8, gross: 10, dohlen: 12, zuwurf: 15 };
      const f = { stelle: 0, band: 0, ton: 0, boee: 0, fenster: 0 };
      for (let i = 1; i <= 12; i += 1) {
        const welt = kern.neueWelt(kern.wuerfel(i * 104729)), W = Array.from({ length: 41 }, (_, n) => kern.wurf(welt, n));
        for (const [a, n] of Object.entries(NEU)) if (W.findIndex((w) => w.art.split(" ").includes(a)) !== n) f.stelle += 1;
        W.forEach((w, n) => {
          if (n && w.h <= W[n - 1].h) f.band += 1;
          if (n && w.ton > W[n - 1].ton) f.ton += 1;
          if (w.boeen.length && w.boeen[0].t < 1.2) f.boee += 1;
          if (w.oben && (w.oben - w.h < 1.2 || w.oben - w.h > 4)) f.fenster += 1;
        });
      }

      // Einzelne Griffe: eine Fahne in der Luft, die Hand greift an einer Stelle.
      const griff = (l, quer = 0, n = 0) => {
        const S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(3))), E = { x: 0, y: 190, an: true };
        for (let i = 0; i < 3; i += 1) kern.schritt(S, E);
        S.haelt = ""; S.an = false; S.n = n; S.tonAn = false;
        Object.assign(S.F, { x: 0, y: 3, vx: 0, vy: -1, w: 0, om: 0 });
        S.flug = { t: 1, dreh: 9, halbe: 2, max: 6, ueber: true, zuHoch: false, tief: false, sinkt: true, H: 4, oben: 0, speer: false, v: 9, x0: 0 };
        const x = (-K.S + l) * 100, y = 300 + quer * 100;
        const raus = [];
        for (let i = 0; i < 3; i += 1) { kern.schritt(S, { x: Math.round(x), y: Math.round(y), an: true }); raus.push(...S.ereignis.map((e) => e.art)); }
        return { fang: raus.includes("fang"), tuch: raus.includes("tuch"), punkte: S.punkte, n: S.n };
      };
      const griffe = { griff: griff(0.6), knauf: griff(0.02), tuch: griff(2.0, -0.05), daneben: griff(0.5, -2) };
      // Der allererste Wurf darf zu Boden fallen (eine Verwarnung), der zweite nicht.
      const fall = (n) => {
        const S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(3)));
        for (let i = 0; i < 3; i += 1) kern.schritt(S, { x: 0, y: 190, an: true });
        S.haelt = ""; S.an = false; S.tonAn = false; S.n = n; S.wuerfe = n + 1;
        Object.assign(S.F, { x: 0, y: 1.6, vx: 0, vy: -3, w: 0, om: 0 });
        S.flug = { t: 1, dreh: 0, halbe: 0, max: 6, ueber: true, zuHoch: false, tief: false, sinkt: true, H: 4, oben: 0, speer: false, v: 9, x0: 0 };
        for (let i = 0; i < 90 && !S.aus && !S.haelt; i += 1) kern.schritt(S, { x: 0, y: 190, an: false });
        return { aus: S.aus, haelt: S.haelt, gelb: S.gelb, grund: S.grund };
      };
      const boden = { erster: fall(0), zweiter: fall(1) };
      // Ohne Schwung behält er sie; zu tief gibt erst eine Verwarnung, dann ist Schluss.
      const S1 = kern.neuerLauf(kern.neueWelt(kern.wuerfel(3)));
      for (let i = 0; i < 60; i += 1) kern.schritt(S1, { x: 0, y: 190, an: i < 30 });
      const S2 = kern.neuerLauf(kern.neueWelt(kern.wuerfel(3)));
      for (let i = 0; i < 1400 && !S2.gelb; i += 1) kern.schritt(S2, { x: 0, y: 190, an: true });
      const eine = { gelb: S2.gelb, aus: S2.aus };
      for (let i = 0; i < 1400 && !S2.aus; i += 1) kern.schritt(S2, { x: 0, y: 190, an: true });
      return { boden, genau, nochmal, pilot: kurz(genauer), geuebt: kurz(geuebt), neuling: kurz(neuling), stur, f, griffe, weich: { haelt: S1.haelt, wuerfe: S1.wuerfe }, eine, zwei: { gelb: S2.gelb, grund: S2.grund } };
    });
    pruefe(/loslassen/.test(satz) && /Band/.test(satz) && /Griff/.test(satz) && satz.length < 140, `Fahnenschwinger: Der Satz vor dem Start erklärt nicht, wie man schwingt und fängt: «${satz}»`);
    pruefe(befund.genau.every((r) => r.n >= 3 && r.punkte >= r.n + r.drehungen && r.hoch > 5) && new Set(befund.genau.map((r) => JSON.stringify(r))).size === 3,
      `Fahnenschwinger: Der Pilot wirft in 24 s nicht dreimal über das Band, oder die Welten gleichen sich: ${JSON.stringify(befund.genau)}`);
    pruefe(JSON.stringify(befund.nochmal) === JSON.stringify(befund.genau[0]), `Fahnenschwinger: Dieselbe Saat gibt nicht denselben Lauf: ${JSON.stringify([befund.genau[0], befund.nochmal])}`);
    pruefe(befund.pilot.zeit > 70000 && befund.pilot.n >= 17 && befund.pilot.min >= 8 && befund.geuebt.zeit > 15000 && befund.geuebt.zeit < 90000 && befund.geuebt.punkte > befund.neuling.punkte && befund.pilot.punkte > befund.geuebt.punkte && befund.neuling.zeit < 45000,
      `Fahnenschwinger: Der Pilot kommt nicht weit genug, oder Geübte und Neulinge liegen nicht dazwischen: ${JSON.stringify([befund.pilot, befund.geuebt, befund.neuling])}`);
    pruefe(befund.stur.every((x) => x.ms < 20000 && x.punkte === 0), `Fahnenschwinger: Nichts tun, nur halten oder hämmern bringt Punkte oder dauert zu lange: ${JSON.stringify(befund.stur)}`);
    pruefe(Object.values(befund.f).every((n) => n === 0), `Fahnenschwinger: Neues kommt nicht an fester Stelle, das Band steigt nicht, der Ton wird nicht kürzer, oder eine Böe kommt ohne Ansage: ${JSON.stringify(befund.f)}`);
    pruefe(!befund.boden.erster.aus && befund.boden.erster.haelt === "eigen" && befund.boden.erster.gelb === 1 && befund.boden.zweiter.aus && befund.boden.zweiter.grund === "boden",
      `Fahnenschwinger: Der erste Wurf am Boden beendet die Runde, oder der zweite nicht: ${JSON.stringify(befund.boden)}`);
    const gr = befund.griffe;
    pruefe(gr.griff.fang && gr.griff.punkte === 3 && gr.griff.n === 1 && gr.knauf.fang && gr.knauf.punkte === 5 && !gr.tuch.fang && gr.tuch.tuch && gr.tuch.punkte === 0 && !gr.daneben.fang && !gr.daneben.tuch,
      `Fahnenschwinger: Am Griff gefangen zählt nicht 1 + halbe Drehungen, am Knauf nicht 2 mehr, oder das Tuch lässt sich fangen: ${JSON.stringify(gr)}`);
    pruefe(befund.weich.haelt === "eigen" && befund.weich.wuerfe === 0 && befund.eine.gelb === 1 && !befund.eine.aus && befund.zwei.gelb === 2 && befund.zwei.grund === "ton",
      `Fahnenschwinger: Ohne Schwung losgelassen fliegt sie trotzdem, oder die zweite Verwarnung beendet die Runde nicht: ${JSON.stringify([befund.weich, befund.eine, befund.zwei])}`);

    // Quer dieselbe Welt, derselbe Lauf.
    await seite.setViewportSize({ width: 1180, height: 700 });
    await seite.waitForTimeout(150);
    const quer = await seite.evaluate(() => {
      const H = window.LernappFahnenschwinger, st = H.state;
      H.halte(7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot(true);
      H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet && st.S.ms < 24000; n += 1) H.takt(1 / 60);
      H.autopilot(false);
      return { tick: st.S.tick, punkte: st.punkte, n: st.S.n, breit: H.view.cssW, hoch: H.view.hoch };
    });
    pruefe(quer.breit > 1000 && !quer.hoch && ["tick", "punkte", "n"].every((k) => quer[k] === befund.genau[0][k]), `Fahnenschwinger: Quer entsteht ein anderer Lauf als hoch: ${JSON.stringify([quer, befund.genau[0]])}`);
    await seite.setViewportSize({ width: 420, height: 760 });
    await seite.waitForTimeout(150);

    // Finger, Maus und Tasten: Aufsetzen startet und hält, der Ruck hinauf mit
    // Loslassen wirft; mit der Leertaste kreist er und wirft beim Loslassen.
    const eingaben = await seite.evaluate(() => {
      const H = window.LernappFahnenschwinger, st = H.state, host = document.querySelector("#fah-stage");
      const neu = () => { H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); document.activeElement?.blur?.(); return st.phase; };
      const bilder = (n) => { for (let i = 0; i < n; i += 1) H.takt(1 / 60); };
      const zeig = (pointerType, pointerId) => {
        const vor = neu(), ev = (art, x, y) => host.dispatchEvent(new PointerEvent(art, { pointerId, pointerType, button: 0, clientX: x, clientY: y, bubbles: true }));
        ev("pointerdown", 210, 560); bilder(30);
        const los = [st.phase, st.S.haelt, st.S.wuerfe];
        const y0 = st.S.hy;
        ev("pointermove", 210, 610); bilder(20);
        const tiefer = st.S.hy < y0 - 0.2;
        for (let i = 1; i <= 7; i += 1) { ev("pointermove", 210, 610 - i * 32); bilder(1); }
        ev("pointerup", 210, 386); bilder(6);
        return { vor, los, tiefer, wuerfe: st.S.wuerfe, haelt: st.S.haelt, steigt: st.S.F.vy > 3 };
      };
      const taste = (art, key) => document.dispatchEvent(new KeyboardEvent(art, { key, bubbles: true, cancelable: true }));
      const mitTasten = () => {
        const vor = neu();
        taste("keydown", "ArrowRight"); bilder(24); taste("keyup", "ArrowRight");
        const los = [st.phase, st.S.haelt, st.S.wuerfe], rechts = st.S.hx > 0.4;
        taste("keydown", " "); bilder(70);
        let geworfen = 0;
        for (let k = 0; k < 14 && !geworfen; k += 1) { bilder(4); taste("keyup", " "); bilder(3); geworfen = st.S.wuerfe; if (!geworfen) { taste("keydown", " "); bilder(5); } }
        return { vor, los, tiefer: rechts, wuerfe: geworfen, haelt: st.S.haelt, steigt: st.S.F.vy > 2 };
      };
      return { finger: zeig("touch", 5), maus: zeig("mouse", 1), tasten: mitTasten(), rollt: window.scrollY };
    });
    await seite.waitForFunction(() => getComputedStyle(document.querySelector(".fah-prompt")).opacity === "0", null, { timeout: 5000 }).catch(() => {});
    const weg = await seite.evaluate(() => getComputedStyle(document.querySelector(".fah-prompt")).opacity);
    pruefe([eingaben.finger, eingaben.maus, eingaben.tasten].every((e) => e.vor === "bereit" && e.los.join() === "spiel,eigen,0" && e.tiefer && e.wuerfe === 1 && e.haelt === "" && e.steigt) && eingaben.rollt === 0 && weg === "0",
      `Fahnenschwinger: Finger, Maus oder Tasten starten nicht, bewegen die Hand nicht oder werfen nicht: ${JSON.stringify([eingaben, weg])}`);

    // Nach einigen Würfen rührt er sich nicht mehr: Die Tafel mit der Rechnung.
    await seite.evaluate(() => {
      const H = window.LernappFahnenschwinger, st = H.state;
      H.halte(7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot({ knauf: 1 });
      H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) { if (st.autopilot && st.S.n >= 4) H.autopilot(false); H.takt(1 / 60); }
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForTimeout(1600);
    const tafel = await seite.evaluate(() => {
      const st = window.LernappFahnenschwinger.state, S = st.S;
      return {
        zahl: document.querySelector(".cm-result-score")?.textContent, label: document.querySelector(".cm-result-label")?.textContent || "", text: document.querySelector(".cm-result-detail")?.textContent || "",
        kasse: [...document.querySelectorAll(".cm-result-rechnung > span")].map((t) => t.textContent), phase: st.phase, punkte: st.punkte, n: S.n, drehungen: S.drehungen, knauf: S.knauf,
      };
    });
    const k = tafel.kasse;
    pruefe(tafel.phase === "ende" && tafel.zahl === String(tafel.punkte) && /Punkte/.test(tafel.label) && k[0] === `${tafel.n} Würfe` && k[1] === String(tafel.n) && /^\d+ halbe Drehung(en)?$/.test(k[2] || "") && k[3] === `+ ${tafel.drehungen}`
      && k.at(-2) === "zusammen" && k.at(-1) === String(tafel.punkte) && tafel.n + tafel.drehungen + tafel.knauf * 2 === tafel.punkte && / · \d+,\d m hoch · \d+ s$/.test(tafel.text),
      `Fahnenschwinger: Nach dem Ende steht keine Tafel mit Würfen, halben Drehungen, Knauf × 2 = zusammen, Grund, Höhe und Sekunden: ${JSON.stringify(tafel)}`);
    const ohneRegel = await klassenOhneRegel(seite);
    pruefe(ohneRegel.length === 0, `Fahnenschwinger: Klassen ohne Regel: ${ohneRegel.join(", ")}`);

    // Ohne WebGL zeichnet dieselbe Welt in die einfache Leinwand.
    await seite.goto(`${BASIS}/fahnenschwinger?ohnegl`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappFahnenschwinger?.view?.cssW > 0, null, { timeout: 8000 });
    const flach = await seite.evaluate(() => {
      const H = window.LernappFahnenschwinger;
      H.halte(7919); H.autopilot(true); H.losGehts();
      for (let i = 0; i < 300; i += 1) { H.takt(1 / 60); if (i % 60 === 0) H.zeichnen(); }
      const c = document.querySelector(".fah-canvas:not([hidden])"), g = c.getContext("2d"), farben = new Set();
      for (let i = 0; i < 400; i += 1) { const d = g.getImageData(Math.floor(((i * 37) % 97) / 97 * c.width), Math.floor(((i * 53) % 101) / 101 * c.height), 1, 1).data; farben.add(d.slice(0, 3).join()); }
      return { ok: H.bild.ok, farben: farben.size, n: H.state.S.n };
    });
    pruefe(!flach.ok && flach.farben > 25, `Fahnenschwinger: Ohne WebGL erscheint kein Bild: ${JSON.stringify(flach)}`);
    await kontext.close();
  }
  {
    // Ein eigener Lauf, angeschaut: Aufgezeichnet sind nur die Saat und der
    // Weg des Fingers; daraus entsteht derselbe Lauf Schritt für Schritt neu –
    // mit denselben Würfen, demselben Klang und demselben Ende.
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.addInitScript(() => {
      if (sessionStorage.getItem("__fahnen")) return;
      sessionStorage.setItem("__fahnen", "1");
      localStorage.setItem("mini.name", "Fahnenmeisterin");
    });
    await seite.goto(`${BASIS}/fahnenschwinger`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappFahnenschwinger?.view?.cssW > 0 && window.LernappFahnenschwinger.state.S, null, { timeout: 8000 });
    // Drei Würfe des Piloten, dann hält er sie nur noch, bis der Ton zweimal aus ist.
    const spur = await seite.evaluate(() => {
      const H = window.LernappFahnenschwinger, st = H.state, l = [];
      H.autopilot({ saat: 5 });
      H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) {
        const S = st.S;
        if (st.autopilot && S.n >= 3) H.autopilot(false);
        H.takt(1 / 60);
        if (!st.endet) l.push([S.tick, S.punkte, S.wuerfe, Math.round(S.F.x * 1e4), Math.round(S.F.y * 1e4)]);
      }
      return l;
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForFunction(() => [...(window.__miniGeister?.keys?.() || [])].some((x) => x.startsWith("flagThrow_")), null, { timeout: 4000 }).catch(() => {});
    const gespielt = await seite.evaluate(() => {
      const H = window.LernappFahnenschwinger, st = H.state, kennung = localStorage.getItem("mini.id"), geist = window.__miniGeister?.get(`flagThrow_${kennung}`) || null;
      let d = null;
      try { d = JSON.parse(geist?.bahn || "null"); } catch { d = null; }
      const lauf = window.LernappGeist.entpacke(geist?.bahn), toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return {
        kennung, saat: d?.s ?? null, level: geist?.level || "", mitEingabe: Boolean(lauf?.a && lauf?.b && lauf?.c), aus: lauf?.c ? Math.floor(lauf.c[lauf.c.length - 1] / H.K.ENDE) : -1,
        punkte: st.punkte, grund: st.grund, wuerfe: st.S.wuerfe, tick: st.S.tick, griff: toene.filter((t) => t === "fahnenschwinger.griff").length, kurs: H.kursText(20),
      };
    });
    pruefe(gespielt.kennung && Number.isInteger(gespielt.saat) && gespielt.level === "f1" && gespielt.mitEingabe && gespielt.aus === 1 && gespielt.wuerfe >= 3 && gespielt.punkte >= 6 && gespielt.grund !== "" && gespielt.griff >= 3,
      `Fahnenschwinger: Der Lauf wird nicht mit Saat, Finger und Ende hinterlegt (oder es klingt nicht): ${JSON.stringify({ ...gespielt, kurs: undefined })}`);
    await seite.goto(`${BASIS}/fahnenschwinger?zuschauen=${gespielt.kennung}`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappFahnenschwinger?.state?.phase === "zuschauen", null, { timeout: 8000 }).catch(() => {});
    const kurs = await seite.evaluate(() => window.LernappFahnenschwinger.kursText(20));
    pruefe(kurs === gespielt.kurs && kurs.split("\n").length === 21, `Fahnenschwinger: Beim Zuschauen kommt eine andere Welt:\n  gespielt ${gespielt.kurs.slice(0, 300)}\n  angeschaut ${kurs.slice(0, 300)}`);
    await seite.evaluate(() => {
      window.__schau = { aus: 0, tafel: 0, weg: [] };
      const st = window.LernappFahnenschwinger.state;
      const f = () => {
        if (st.phase === "zuschauen" && !st.endet && st.S.tick > 9) window.__schau.weg.push([st.S.tick, st.S.punkte, st.S.wuerfe, Math.round(st.S.F.x * 1e4), Math.round(st.S.F.y * 1e4)]);
        if (!window.__schau.aus && st.endet) window.__schau.aus = performance.now();
        if (!window.__schau.tafel && document.querySelector(".gz-tafel:not([hidden])")) window.__schau.tafel = performance.now();
        if (!window.__schau.tafel) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });
    // Beim Zuschauen wirft der Finger nicht.
    await seite.mouse.click(200, 560);
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const angeschaut = await seite.evaluate(() => {
      const st = window.LernappFahnenschwinger.state;
      return { phase: st.phase, punkte: st.punkte, grund: st.grund, endet: st.endet > 0, wuerfe: st.S.wuerfe, tick: st.S.tick, tafel: Boolean(document.querySelector(".gz-tafel:not([hidden]) .gz-nochmal")), vorTafel: Math.round((window.__schau.tafel || performance.now()) - window.__schau.aus), weg: window.__schau.weg };
    });
    const damals = new Map(spur.map((p) => [p[0], p]));
    const beide = angeschaut.weg.filter((q) => damals.has(q[0])), anders = beide.filter((q) => q.some((v, i) => v !== damals.get(q[0])[i])).length;
    pruefe(angeschaut.phase === "zuschauen" && angeschaut.tafel && angeschaut.endet && ["punkte", "grund", "wuerfe", "tick"].every((w) => angeschaut[w] === gespielt[w]) && beide.length > 60 && anders === 0 && angeschaut.vorTafel >= 700,
      `Fahnenschwinger: Beim Zuschauen geschieht nicht dasselbe wie gespielt: ${JSON.stringify({ gespielt: { ...gespielt, kurs: undefined }, angeschaut: { ...angeschaut, weg: undefined }, beide: beide.length, anders })}`);
    await kontext.close();
  }
