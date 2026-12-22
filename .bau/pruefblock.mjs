  // --- 4g90. Motte: Je näher am Höhenfeuer, desto mehr Punkte und desto dichter die Funken ----
  // Von oben: ein Feuer auf der Alp, vier Lichtkreise (10, 6, 3, 1 Punkte je
  // Sekunde), und die Motte, die der Finger frei verschiebt. Ein Funke, das
  // Feuer, die Stichflamme, ein Tropfen Glut oder die Fledermaus beenden die
  // Runde. Die Muster kommen in jeder Nacht in derselben Folge und zur selben
  // Zeit, die Saat dreht und spiegelt sie nur. Der Pilot kommt in festen
  // Nächten über 40 s, dieselbe Nacht gibt denselben Lauf – hoch wie quer.
  // Stillhalten, am Rand sitzen und stur kreisen scheitern früh und bringen
  // fast nichts; nachgebildete Spieler kommen umso weiter, je besser sie sind.
  {
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.goto(`${BASIS}/motte`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappMotte?.view?.cssW > 0 && window.LernappMotte.state.S, null, { timeout: 12000 });
    const satz = await seite.evaluate(() => document.querySelector(".mot-prompt")?.textContent || "");
    const befund = await seite.evaluate(() => {
      const H = window.LernappMotte;
      const { K, kern, pilot } = H;
      const st = H.state;
      const neu = () => { document.querySelector(".cm-bar-left .cm-icon-again").click(); };
      const rund = (v, n = 10) => Math.round(v * n) / n;
      // Der Pilot im Spiel selbst – Bild für Bild, wie am Gerät –, nach 40 s
      // fliegt die Hand geradewegs ins Feuer.
      const spiel = (saat) => {
        H.halte(saat);
        neu();
        H.autopilot({ lese: 40, mut: 200 });
        H.losGehts();
        for (let n = 0; n < 2e4 && !st.endet; n += 1) {
          if (st.autopilot && st.S.ms >= 40000) H.autopilot(false);
          if (!st.autopilot) { st.zx = 0; st.zy = 0; }
          H.takt(1 / 60);
        }
        const S = st.S;
        return { t: rund(S.ms / 1000), p: S.punkte, gezeigt: st.punkte, grund: S.grund, gold: rund(S.goldSum / 1000), ringe: S.ringMs.join(), x: S.x, y: S.y };
      };
      const genau = [1, 2, 3].map((i) => spiel(i * 7919));
      const nochmal = spiel(7919);
      H.autopilot(false);

      const welt = (saat) => kern.neueWelt(pilot.wuerfel(saat));
      const fliege = (S, ziel, bis = 60000) => { while (!S.aus && S.ms < bis) kern.schritt(S, ziel(S)); return S; };
      // Die Folge: in jeder Nacht dieselben Muster zur selben Zeit, anders gedreht.
      const welten = Array.from({ length: 10 }, (_, i) => { const W = welt((i + 1) * 104729); kern.weltBis(W, 130000); return W; });
      const folge = (W) => W.szenen.slice(0, 18).map((s) => `${s.name}@${Math.round(s.t0 / 100) / 10}`).join(" ");
      const dreh = new Set(welten.map((W) => rund(W.szenen[0].dreh, 100)));
      // Wie viele Funken je Zeitfenster von 10 s.
      const dichte = [[0, 10], [20, 30], [60, 70], [110, 120]].map(([a, b]) => welten[0].funken.filter((f) => f.t0 >= a * 1000 && f.t0 < b * 1000).length);
      const erste = Math.min(...welten.map((W) => W.funken[0].t0));

      // Dumme Strategien: still, am Rand, in der Ecke, stur im Kreis.
      const dumm = (ziel) => { const l = Array.from({ length: 10 }, (_, i) => fliege(kern.neuerLauf(welt((i + 1) * 7919)), ziel, 60000)); return { t: rund(Math.max(...l.map((S) => S.ms)) / 1000), p: Math.max(...l.map((S) => S.punkte)), fleder: l.filter((S) => S.grund === "fledermaus").length }; };
      const kreis = (r, T) => (S) => ({ x: Math.cos(S.ms / T) * r, y: Math.sin(S.ms / T) * r });
      const still = dumm(() => null);
      const rand = dumm(() => ({ x: 0, y: 520 }));
      const ecke = dumm(() => ({ x: 340, y: 340 }));
      const kreise = [kreis(450, 1500), kreis(230, 900), kreis(120, 700)].map(dumm);

      // Am Kern: Lichtkreise, Feuer, Stichflamme, Goldglut.
      const satzVon = (r) => { const S = kern.neuerLauf(welt(1)); while (S.ms < 900) kern.schritt(S, { x: 0, y: r }); const vor = S.sum; for (let i = 0; i < 10; i += 1) kern.schritt(S, { x: 0, y: r }); return Math.round((S.sum - vor) / (10 * K.TAKT_MS)); };
      const saetze = [120, 220, 330, 450, 520].map(satzVon);
      const feuer = fliege(kern.neuerLauf(welt(1)), () => ({ x: 0, y: 0 }), 5000);
      const P = pilot.pilotNeu({ lese: 40, mut: 200 });
      const S1 = kern.neuerLauf(welt(7919));
      const F = S1.W.flammen;
      while (!S1.aus && !(F[0] && S1.ms >= F[0].t0)) kern.schritt(S1, pilot.ziel(S1, P));
      const lebt = !S1.aus;
      const f0 = F[0];
      fliege(S1, (S) => { const r = Math.hypot(S.x, S.y); return { x: S.x / r * 200, y: S.y / r * 200 }; }, f0.tG);
      const S2 = kern.neuerLauf(welt(7919));
      const P2 = pilot.pilotNeu({ lese: 40, mut: 200 });
      while (!S2.aus && S2.ms < f0.tE + 400) kern.schritt(S2, pilot.ziel(S2, P2));
      const vorGold = S2.sum, msGold = S2.ms;
      while (!S2.aus && S2.ms < f0.tE + 2000) { const r = Math.hypot(S2.x, S2.y); kern.schritt(S2, { x: S2.x / r * 120, y: S2.y / r * 120 }); }
      const flamme = { lebt, grund: S1.grund, wann: S1.ms >= f0.tF && S1.ms <= f0.tE + 200, warn: Math.round(f0.tF - f0.t0), goldSatz: rund((S2.sum - vorGold) / (S2.ms - msGold)), goldLebt: !S2.aus };

      // Nachgebildete Spieler: Sie lesen Neues verspätet, zittern und sehen
      // nur einen Teil der Funken.
      const stufe = (art, n) => {
        const l = Array.from({ length: n }, (_, i) => { const S = kern.neuerLauf(welt((i + 1) * 7919)); const Q = pilot.pilotNeu({ saat: i * 31 + 5, ...art }); return fliege(S, (S) => pilot.ziel(S, Q), 200000); });
        const mitte = (f) => l.map(f).sort((a, b) => a - b)[Math.floor(n / 2)];
        return { t: rund(mitte((S) => S.ms) / 1000), p: mitte((S) => S.punkte), tMin: rund(Math.min(...l.map((S) => S.ms)) / 1000), lebt: l.filter((S) => !S.aus).length };
      };
      const neuling = stufe({ lese: 480, streu: 9, sicht: 9, weit: 6, tempo: 380, mut: 310, takt: 7, gier: 0.1, fehler: 1.2, rand: 0 }, 8);
      const geuebt = stufe({ lese: 360, streu: 7, sicht: 16, weit: 8, tempo: 480, mut: 270, takt: 5, gier: 0.5, fehler: 0.7, rand: 2 }, 8);
      const gut = stufe({ lese: 230, streu: 3.5, sicht: 45, weit: 14, tempo: 640, mut: 210, takt: 4, gier: 1, fehler: 0.2, rand: 5 }, 6);
      H.halte(null);
      return { genau, nochmal, folge: folge(welten[0]), gleich: new Set(welten.map(folge)).size, dreh: dreh.size, dichte, erste, still, rand, ecke, kreise, saetze, feuer: { grund: feuer.grund, ms: feuer.ms }, flamme, neuling, geuebt, gut };
    });
    pruefe(satz === "Klick startet, die Motte folgt der Maus (oder Pfeiltasten). Je näher am Feuer, desto mehr Punkte – weich den Funken aus!",
      `Motte: Vor dem Start steht die Regel nicht da: ${satz}`);
    pruefe(befund.genau.every((r) => r.t >= 40 && r.t < 43 && r.p >= 120 && r.p === r.gezeigt && /^(feuer|flamme|funke)$/.test(r.grund) && r.gold > 0)
      && JSON.stringify(befund.nochmal) === JSON.stringify(befund.genau[0]),
      `Motte: Der Pilot kommt nicht in jeder Nacht über 40 s, ins Feuer fliegen endet nicht, oder dieselbe Nacht gibt nicht denselben Lauf: ${JSON.stringify({ genau: befund.genau, nochmal: befund.nochmal })}`);
    pruefe(befund.gleich === 1 && befund.dreh >= 6
      && befund.folge.replace(/@[\d.]+/g, "") === "kranz spirale faecher stichflamme mauer rosette scheit flug kranz stichflamme gegenlauf wind kranz regen spirale mauer faecher stichflamme"
      && befund.erste >= 1200 && befund.dichte.every((n, i) => i === 0 || n > befund.dichte[i - 1]),
      `Motte: Die Muster kommen nicht in jeder Nacht in derselben Folge zur selben Zeit (nur gedreht), oder sie werden nicht dichter: ${JSON.stringify({ folge: befund.folge, gleich: befund.gleich, dreh: befund.dreh, dichte: befund.dichte, erste: befund.erste })}`);
    pruefe(befund.still.t <= 25 && befund.still.p <= 75 && befund.rand.t <= 20 && befund.rand.p === 0 && befund.rand.fleder >= 6 && befund.ecke.t <= 20 && befund.ecke.p <= 20
      && befund.kreise.every((r) => r.t <= 25 && r.p <= 110),
      `Motte: Stillhalten, am Rand sitzen oder stures Kreisen lohnt sich: ${JSON.stringify({ still: befund.still, rand: befund.rand, ecke: befund.ecke, kreise: befund.kreise })}`);
    pruefe(befund.saetze.join() === "10,6,3,1,0" && befund.feuer.grund === "feuer" && befund.feuer.ms < 1000
      && befund.flamme.lebt && befund.flamme.grund === "flamme" && befund.flamme.wann && befund.flamme.warn >= 1500 && befund.flamme.goldLebt && befund.flamme.goldSatz >= 17,
      `Motte: Lichtkreise, Feuer, Stichflamme oder Goldglut wirken am Kern nicht wie beschrieben: ${JSON.stringify({ saetze: befund.saetze, feuer: befund.feuer, flamme: befund.flamme })}`);
    pruefe(befund.neuling.tMin >= 6 && befund.neuling.t < befund.geuebt.t && befund.geuebt.t < befund.gut.t && befund.geuebt.t >= 22 && befund.gut.t >= 55 && befund.gut.lebt === 0
      && befund.neuling.p * 2 < befund.geuebt.p && befund.geuebt.p < befund.gut.p,
      `Motte: Bessere Spieler kommen nicht klar weiter, oder der Anfang ist zu hart: ${JSON.stringify({ neuling: befund.neuling, geuebt: befund.geuebt, gut: befund.gut })}`);

    // Hoch und quer dieselbe Nacht, derselbe Lauf.
    await seite.setViewportSize({ width: 1280, height: 720 });
    await seite.waitForTimeout(150);
    const quer = await seite.evaluate(() => {
      const H = window.LernappMotte, st = H.state;
      H.halte(7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot({ lese: 40, mut: 200 });
      H.losGehts();
      for (let n = 0; n < 2e4 && !st.endet; n += 1) {
        if (st.autopilot && st.S.ms >= 40000) H.autopilot(false);
        if (!st.autopilot) { st.zx = 0; st.zy = 0; }
        H.takt(1 / 60);
      }
      const S = st.S;
      H.halte(null);
      return { r: { t: Math.round(S.ms / 100) / 10, p: S.punkte, ringe: S.ringMs.join(), x: S.x, y: S.y }, breit: H.view.cssW, hochkant: H.view.hochkant };
    });
    {
      const { t, p, ringe, x, y } = befund.genau[0];
      pruefe(quer.breit > 1000 && !quer.hochkant && JSON.stringify(quer.r) === JSON.stringify({ t, p, ringe, x, y }),
        `Motte: Quer entsteht ein anderer Lauf als hoch: ${JSON.stringify({ quer, hoch: befund.genau[0] })}`);
    }
    await seite.setViewportSize({ width: 420, height: 760 });
    await seite.waitForTimeout(150);

    // Der Finger setzt irgendwo an und startet die Runde; was er sich bewegt,
    // bewegt sich die Motte – im selben Bild, ein Fünftel weiter. Neu ansetzen
    // verschiebt nichts. Die Maus führt sie direkt, die Pfeiltasten auch.
    const frisch = () => seite.evaluate(() => { const H = window.LernappMotte; H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); document.activeElement?.blur?.(); });
    await frisch();
    const finger = await seite.evaluate(() => {
      const H = window.LernappMotte, st = H.state, host = document.querySelector("#mot-stage");
      const zeig = (art, x, y) => (art === "pointerdown" ? host : window).dispatchEvent(new PointerEvent(art, { pointerId: 5, pointerType: "touch", clientX: x, clientY: y, bubbles: true }));
      const vor = st.phase;
      zeig("pointerdown", 200, 650);
      const los = st.phase, y0 = st.my, x0 = st.mx;
      zeig("pointermove", 230, 640);
      H.takt(1 / 60);
      const gleich = { x: st.mx - x0, y: st.my - y0, soll: 1.2 / H.view.s };
      zeig("pointerup", 230, 640);
      zeig("pointerdown", 100, 700);
      const x1 = st.mx, y1 = st.my;
      for (let i = 0; i < 6; i += 1) H.takt(1 / 60);
      const neu = Math.hypot(st.mx - x1, st.my - y1);
      zeig("pointermove", 40, 700);
      for (let i = 0; i < 6; i += 1) H.takt(1 / 60);
      const links = st.mx - x1;
      const kern = Math.hypot(st.S.x - st.mx, st.S.y - st.my);
      zeig("pointerup", 40, 700);
      return { vor, los, gleich, neu, links, kern, aus: st.S.aus, rollt: window.scrollY };
    });
    await seite.waitForTimeout(700);
    const weg = await seite.evaluate(() => getComputedStyle(document.querySelector(".mot-prompt")).opacity);
    await frisch();
    await seite.keyboard.down("ArrowLeft");
    const taste = await seite.evaluate(() => { const H = window.LernappMotte, st = H.state; const x = st.mx; for (let i = 0; i < 24; i += 1) H.takt(1 / 60); return { phase: st.phase, weg: st.mx - x }; });
    await seite.keyboard.up("ArrowLeft");
    await frisch();
    const maus = await seite.evaluate(() => {
      const H = window.LernappMotte, st = H.state, host = document.querySelector("#mot-stage");
      const r = document.querySelector(".mot-canvas").getBoundingClientRect();
      const zeig = (art, x, y) => host.dispatchEvent(new PointerEvent(art, { pointerId: 1, pointerType: "mouse", clientX: r.left + x, clientY: r.top + y, bubbles: true }));
      zeig("pointerdown", 80, 500);
      H.takt(1 / 60);
      const sprung = Math.hypot(st.mx, st.my - H.K.START_Y);
      for (let i = 0; i <= 30; i += 1) { zeig("pointermove", 80 + i * 6, 500 + i * 2); H.takt(1 / 60); }
      H.zeichnen();
      const b = H.bildVon(st.mx, st.my);
      return { phase: st.phase, sprung, neben: Math.hypot(b.x - 260, b.y - 560), rollt: window.scrollY };
    });
    pruefe(finger.vor === "bereit" && finger.los === "spiel" && Math.abs(finger.gleich.x - 30 * finger.gleich.soll) < 1 && Math.abs(finger.gleich.y + 10 * finger.gleich.soll) < 1
      && finger.neu < 1 && finger.links < -100 && finger.kern < 60 && !finger.aus && finger.rollt === 0 && weg === "0"
      && taste.phase === "spiel" && taste.weg < -120 && maus.phase === "spiel" && maus.sprung < 40 && maus.neben < 6 && maus.rollt === 0,
      `Motte: Finger, Maus oder Pfeiltasten führen die Motte nicht wie beschrieben (oder der Satz bleibt stehen): ${JSON.stringify({ finger, weg, taste, maus })}`);

    // Nach der ersten Goldglut ins Feuer: Kurz darauf steht die Tafel da,
    // unter der Zahl die Sekunden je Lichtkreis – die Zeilen ergeben sie genau.
    await seite.evaluate(() => {
      const H = window.LernappMotte, st = H.state;
      H.halte(7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot({ lese: 40, mut: 200 });
      H.losGehts();
      for (let n = 0; n < 2e4 && !st.endet; n += 1) {
        if (st.autopilot && st.S.ms >= 24000) H.autopilot(false);
        if (!st.autopilot) { st.zx = 0; st.zy = 0; }
        H.takt(1 / 60);
      }
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForTimeout(1600);
    const tafel = await seite.evaluate(() => {
      const st = window.LernappMotte.state;
      return {
        zahl: document.querySelector(".cm-result-score")?.textContent, label: document.querySelector(".cm-result-label")?.textContent || "",
        text: document.querySelector(".cm-result-detail")?.textContent || "",
        kasse: [...document.querySelectorAll(".cm-result-rechnung > span")].map((t) => t.textContent), phase: st.phase, punkte: st.punkte,
      };
    });
    {
      const k = tafel.kasse;
      const zeilen = k.slice(0, -2).filter((_, i) => i % 2 === 0), zahlen = k.slice(0, -2).filter((_, i) => i % 2 === 1).map((t) => Number(t.replace(/\D/g, "")));
      pruefe(tafel.phase === "ende" && tafel.zahl === String(tafel.punkte) && /Punkte/.test(tafel.label) && zeilen.length >= 3
        && zeilen.every((z) => /^(\d+,\d s im (innersten|zweiten|dritten|äussersten) Kreis × (10|6|3|1)|Goldglut \(doppelt\))$/.test(z)) && zeilen.includes("Goldglut (doppelt)")
        && zahlen.reduce((a, b) => a + b, 0) === tafel.punkte && k[k.length - 1] === String(tafel.punkte)
        && /^[A-ZÄÖÜ][^·]+ · \d+,\d s$/.test(tafel.text),
        `Motte: Nach dem Ende steht keine Tafel mit Punkten, darunter die Zeit je Lichtkreis und die Goldglut (zusammen genau die Zahl), Grund und Sekunden: ${JSON.stringify(tafel)}`);
    }
    const ohneRegel = await klassenOhneRegel(seite);
    pruefe(ohneRegel.length === 0, `Motte: Klassen ohne Regel: ${ohneRegel.join(", ")}`);

    // Ohne WebGL 2 zeichnet das Spiel dieselbe Szene auf eine gewöhnliche
    // Leinwand: Feuer in der Mitte, Nacht am Rand, und es lässt sich spielen.
    await seite.goto(`${BASIS}/motte?ohne-webgl=1`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappMotte?.view?.cssW > 0 && window.LernappMotte.state.S, null, { timeout: 12000 });
    const flach = await seite.evaluate(() => {
      const H = window.LernappMotte, st = H.state;
      H.losGehts();
      for (let i = 0; i < 120; i += 1) H.takt(1 / 60);
      H.zeichnen();
      const c = document.querySelector(".mot-canvas"), g = c.getContext("2d"), m = c.width / H.view.cssW;
      const hell = (p) => { const d = g.getImageData(Math.round(p.x * m) - 3, Math.round(p.y * m) - 3, 7, 7).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; return Math.round(s / 147); };
      return { webgl: H.mitWebgl, mitte: hell(H.bildVon(0, 0)), rand: hell({ x: 12, y: H.view.cssH - 12 }), ms: st.S.ms };
    });
    pruefe(!flach.webgl && flach.mitte > 150 && flach.rand < 90 && flach.ms > 1800, `Motte: Ohne WebGL zeichnet oder läuft das Spiel nicht: ${JSON.stringify(flach)}`);
    await kontext.close();
  }
  {
    // Ein eigener Lauf, angeschaut – zweimal: Er wird mit seiner Saat
    // aufgezeichnet, und wer ihn anschaut, sieht dieselben Muster, die Motte
    // zur selben Zeit genau am selben Ort, dieselben Klänge und am Schluss,
    // woran es endete – dann die Tafel. «Nochmal» zeigt genau dasselbe.
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.addInitScript(() => {
      if (sessionStorage.getItem("__motte")) return;
      sessionStorage.setItem("__motte", "1");
      localStorage.setItem("mini.name", "Nachtfalterin");
    });
    await seite.goto(`${BASIS}/motte`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappMotte?.view?.cssW > 0 && window.LernappMotte.state.S, null, { timeout: 12000 });
    const spur = await seite.evaluate(() => {
      const H = window.LernappMotte, st = H.state, weg = [];
      H.autopilot({ lese: 40, mut: 200 });
      H.losGehts();
      for (let n = 0; n < 2e4 && !st.endet; n += 1) {
        if (st.autopilot && st.S.ms >= 11000) H.autopilot(false);
        if (!st.autopilot) { st.zx = 0; st.zy = 0; }
        H.takt(1 / 60);
        if (!st.endet) weg.push([st.S.ms, st.S.x, st.S.y, st.S.n]);
      }
      return weg;
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForFunction(() => [...(window.__miniGeister?.keys?.() || [])].some((k) => k.startsWith("mothFlame_")), null, { timeout: 4000 }).catch(() => {});
    const gespielt = await seite.evaluate(() => {
      const st = window.LernappMotte.state;
      const kennung = localStorage.getItem("mini.id");
      const geist = window.__miniGeister?.get(`mothFlame_${kennung}`) || null;
      let d = null;
      try { d = JSON.parse(geist?.bahn || "null"); } catch { d = null; }
      const lauf = window.LernappGeist.entpacke(geist?.bahn);
      const toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return {
        kennung, saat: d?.s ?? null, level: geist?.level || "", mitOrt: Boolean(lauf?.a && lauf?.b && lauf?.c), aus: lauf?.c ? lauf.c[lauf.c.length - 1] & 4 : -1,
        punkte: st.punkte, grund: st.grund, todTon: toene.filter((t) => t === "motte.tod").length, funkenTon: toene.filter((t) => t === "motte.funken").length, kurs: window.LernappMotte.kursText(20),
      };
    });
    pruefe(gespielt.kennung && Number.isInteger(gespielt.saat) && gespielt.level === "m1" && gespielt.mitOrt && gespielt.aus === 4 && gespielt.punkte >= 20 && gespielt.grund !== "" && gespielt.todTon === 1,
      `Motte: Der Lauf wird nicht mit Saat, Ort und Ende hinterlegt (oder es klingt nicht): ${JSON.stringify({ ...gespielt, kurs: undefined })}`);
    await seite.goto(`${BASIS}/motte?zuschauen=${gespielt.kennung}`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappMotte?.state?.phase === "zuschauen", null, { timeout: 12000 }).catch(() => {});
    const kurs = await seite.evaluate(() => window.LernappMotte.kursText(20));
    pruefe(kurs === gespielt.kurs && kurs.length > 300, `Motte: Beim Zuschauen entsteht eine andere Nacht:\n  gespielt ${gespielt.kurs.slice(0, 300)}\n  angeschaut ${kurs.slice(0, 300)}`);
    const beobachten = (leeren) => seite.evaluate((leeren) => {
      window.__schau = { aus: 0, tafel: 0, weg: [], zu: false };
      if (leeren && window.ArcadeKlang) window.ArcadeKlang.protokoll.length = 0;
      const st = window.LernappMotte.state;
      const f = () => {
        if (st.phase === "zuschauen" && !st.endet && st.S.ms > 100) window.__schau.weg.push([st.S.ms, st.S.x, st.S.y, st.S.n]);
        if (!window.__schau.aus && st.endet) window.__schau.aus = performance.now();
        const offen = Boolean(document.querySelector(".gz-tafel:not([hidden])"));
        if (!offen) window.__schau.zu = true;
        if (!window.__schau.tafel && window.__schau.zu && offen) window.__schau.tafel = performance.now();
        if (!window.__schau.tafel) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    }, leeren);
    const ansehen = () => seite.evaluate(() => {
      const st = window.LernappMotte.state;
      const toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return {
        phase: st.phase, punkte: st.punkte, grund: st.grund, endet: st.endet > 0, tafel: Boolean(document.querySelector(".gz-tafel:not([hidden]) .gz-nochmal")),
        todTon: toene.filter((t) => t === "motte.tod").length, funkenTon: toene.filter((t) => t === "motte.funken").length,
        vorTafel: Math.round((window.__schau.tafel || performance.now()) - window.__schau.aus), weg: window.__schau.weg,
      };
    });
    const damals = new Map(spur.map((p) => [p[0], p]));
    const vergleich = (weg) => {
      const gleich = weg.filter((q) => damals.has(q[0])).map((q) => { const p = damals.get(q[0]); return Math.max(...[1, 2, 3].map((j) => Math.abs(q[j] - p[j]))); });
      return { proben: weg.length, gleich: gleich.length, max: gleich.length ? Math.max(...gleich) : 99 };
    };
    await beobachten(false);
    // Beim Zuschauen lenkt die Hand nicht.
    await seite.mouse.move(200, 500);
    await seite.mouse.down();
    await seite.mouse.move(120, 300);
    await seite.waitForTimeout(300);
    const nachher = await seite.evaluate(() => ({ phase: window.LernappMotte.state.phase }));
    await seite.mouse.up();
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 60000 }).catch(() => {});
    const erstes = await ansehen();
    await beobachten(true);
    await seite.click(".gz-nochmal").catch(() => {});
    await seite.waitForFunction(() => window.LernappMotte.state.phase === "zuschauen" && !window.LernappMotte.state.endet, null, { timeout: 4000 }).catch(() => {});
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 60000 }).catch(() => {});
    const zweites = await ansehen();
    [["erste", erstes], ["zweite", zweites]].forEach(([wie, a]) => {
      const neben = vergleich(a.weg);
      pruefe(a.phase === "zuschauen" && a.tafel && a.endet && a.punkte === gespielt.punkte && a.grund === gespielt.grund && nachher.phase === "zuschauen",
        `Motte: Beim ${wie}n Zuschauen geschieht nicht dasselbe wie gespielt: ${JSON.stringify({ gespielt: { ...gespielt, kurs: undefined }, angeschaut: { ...a, weg: undefined }, nachher })}`);
      pruefe(a.todTon === 1 && a.funkenTon >= 2 && a.vorTafel >= 600 && neben.gleich > 40 && neben.max === 0,
        `Motte: Beim ${wie}n Zuschauen fehlen Klänge oder das Ende vor der Tafel, oder die Motte ist nicht dort, wo sie war: ${JSON.stringify({ ...a, weg: undefined, neben })}`);
    });
    await kontext.close();
  }
