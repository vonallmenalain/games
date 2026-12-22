  // --- 4g92. Kaleidoskop: Eine Perle führen, die Spiegelbilder ziehen mit ----
  // Der Blick durchs Messingrohr: Man führt eine goldene Perle, und ihre
  // Spiegelbilder bewegen sich genau gespiegelt mit – erst zwei Perlen, dann
  // vier, sechs, acht. Jede holt Edelsteine, keine darf eine Scherbe
  // berühren. Nach ein paar Steinen fällt das Glas in ein neues Muster, und
  // etwas Neues kommt dazu: Zeiger, Pendel, Wellen, drehende Spiegel … Der
  // Pilot kommt in zehn Welten bis Stufe 20, dieselbe Saat gibt denselben
  // Lauf (hoch wie quer); wer nichts tut, ist nach spätestens dreizehn
  // Sekunden dran und hat keinen Punkt; geübte Hände kommen klar weiter als
  // ungeübte. Ohne WebGL steht gemaltes Glas da, und es spielt sich gleich.
  {
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.goto(`${BASIS}/kaleidoskop`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappKaleidoskop?.view?.cssW > 0 && window.LernappKaleidoskop.state.S, null, { timeout: 8000 });
    const satz = await seite.evaluate(() => document.querySelector(".kal-prompt")?.textContent || "");
    const befund = await seite.evaluate(() => {
      const H = window.LernappKaleidoskop;
      const { K, kern, pilot } = H;
      const st = H.state;
      const neu = () => { document.querySelector(".cm-bar-left .cm-icon-again").click(); };
      const steigt = (l) => l.every((v, i) => i === 0 || v >= l[i - 1]);
      // Der Pilot im Spiel selbst – Bild für Bild, wie am Gerät – bis Stufe 9;
      // dann ruht die Hand, bis eine Scherbe trifft oder das Licht ausgeht.
      const spiel = (saat) => {
        H.halte(saat);
        neu();
        H.autopilot(true);
        H.losGehts();
        for (let n = 0; n < 1e5 && !st.endet; n += 1) {
          if (st.autopilot && st.S.n >= 9 && st.S.lage === "lauf") H.autopilot(false);
          H.takt(1 / 60);
        }
        const S = st.S;
        return { n: S.n, i: S.i, steine: S.steine, punkte: st.punkte, steinPunkte: S.steinPunkte, geschafft: S.geschafft, grund: st.grund, wer: S.wer, x: S.x, y: S.y, tick: S.tick };
      };
      const genau = [1, 2, 3, 4].map((i) => spiel(i * 7919));
      const nochmal = spiel(7919);
      H.autopilot(false);

      const welt = (saat) => kern.neueWelt(kern.wuerfel(saat));
      const lauf = (saat, ziel, bisStufe = 1e9, bisMs = 4e5) => {
        const S = kern.neuerLauf(welt(saat));
        while (S.lage !== "aus" && S.n < bisStufe && S.ms < bisMs) kern.schritt(S, ziel(S));
        return S;
      };
      const saaten = (n) => Array.from({ length: n }, (_, i) => (i + 1) * 104729);
      const pilotWeit = saaten(10).map((saat) => { const P = pilot.pilotNeu({ saat }); const S = lauf(saat, (S) => pilot.ziel(S, P), 20); return { n: S.n, aus: S.grund }; });
      const nichts = saaten(16).map((saat) => { const S = lauf(saat, () => null); return { ms: S.ms, p: S.punkte, grund: S.grund }; });
      const wild = saaten(16).map((saat) => { const z = kern.wuerfel(saat + 1); const S = lauf(saat, () => ({ x: (z() * 2 - 1) * K.RP, y: (z() * 2 - 1) * K.RP })); return S.punkte; }).sort((a, b) => a - b);

      // Was wann neu kommt, steht fest.
      const W = welt(4711);
      const stufen = Array.from({ length: 16 }, (_, i) => kern.stufeNeu(W, i + 1));
      const takt = stufen.map((s) => `${2 * s.k}${s.dreh ? "d" : ""}${s.quellen.map((q) => (q.art === "zeiger" ? (q.innen ? "Z" : "R") : q.spiegel ? "X" : { splitter: "s", pendel: "p", welle: "w", kette: "k" }[q.art])).join("")}`).join(" ");
      const kurve = {
        tempo: [1, 5, 10, 20, 30, 40].map((n) => Math.round(kern.tempo(n) * 100) / 100),
        licht: [1, 6, 12].map((n) => kern.licht(n)), steine: stufen.map((s) => s.steine.length),
      };
      kurve.steigt = steigt(kurve.tempo);

      // Gespiegelt: Bei einem Spiegel (senkrecht) steht das Bild links, wo man
      // rechts steht; bei jeder Stufe sind alle Bilder gleich weit von der Mitte.
      const m = new Float64Array(32);
      const n1 = kern.abbildungen(1, Math.PI / 2, m);
      const bild = [m[4] * 100 + m[5] * 40, m[6] * 100 + m[7] * 40].map((v) => Math.round(v * 1000) / 1000);
      const weiten = [1, 2, 3, 4].map((k) => { const n = kern.abbildungen(k, 0.3, m); return Array.from({ length: n }, (_, j) => Math.round(Math.hypot(m[j * 4] * 90 + m[j * 4 + 1] * 50, m[j * 4 + 2] * 90 + m[j * 4 + 3] * 50) * 100)).every((v) => v === Math.round(Math.hypot(90, 50) * 100)) ? n : 0; });
      // Das Spiegelbild holt den Stein: Die eigene Perle steht auf der anderen Seite.
      const S1 = kern.neuerLauf(welt(7));
      const Q = S1.st.steine[0];
      S1.x = -Q.x; S1.y = Q.y;
      kern.schritt(S1, { x: -Q.x, y: Q.y });
      const stein = { steine: S1.steine, punkte: S1.punkte, wer: S1.ereignis.find((e) => e.art === "stein")?.wer };
      // Und das Spiegelbild wird getroffen: Die eigene Perle steht dort, wo
      // die Scherbe NICHT ist.
      const S2 = kern.neuerLauf(welt(7));
      const G = S2.st.G.find((g) => g.art === "splitter" && Math.abs(g.x0 + g.dx * g.v * ((g.t1 - g.t0) / 2)) > 60);
      const tm = (G.t0 + G.t1) / 2, gx = G.x0 + G.dx * G.v * (tm - G.t0), gy = G.y0 + G.dy * G.v * (tm - G.t0);
      Object.assign(S2, { t: tm * 1000 - 60, x: Math.round(-gx), y: Math.round(gy) });
      S2.st.steine.forEach((q) => { q.x = 0; q.y = -290; });
      for (let i = 0; i < 6 && S2.lage === "lauf"; i += 1) kern.schritt(S2, null);
      const treffer = { lage: S2.lage, grund: S2.grund, wer: S2.wer };
      // Die Verwandlung: gut eine Sekunde, in der nichts trifft.
      const S3 = kern.neuerLauf(welt(9));
      let klack = 0;
      for (let i = 0; i < 400 && S3.n < 2; i += 1) { const q = S3.st.steine[S3.i]; S3.x = q.x; S3.y = q.y; kern.schritt(S3, q); }
      while (S3.lage === "klack" && klack < 100) { kern.schritt(S3, null); klack += 1; }
      const verwandelt = { klack, n: S3.n, bilder: 2 * S3.st.k, punkte: S3.punkte, bonus: K.BONUS, lage: S3.lage, frueh: S3.st.G.filter((g) => g.t0 < 0.9).length };

      // Nachgebildete Hände: Sie sehen verspätet, brauchen eine Weile, bis
      // sie wissen, welches Bild den Stein holt, und haben nicht alle im Auge.
      const gruppe = (art, n) => {
        const l = Array.from({ length: n }, (_, i) => { const saat = (i + 1) * 7919; const P = pilot.pilotNeu({ ...art, saat: saat * 7 + 1 }); const S = lauf(saat, (S) => pilot.ziel(S, P)); return { t: S.ms / 1000, p: S.punkte, grund: S.grund }; });
        const mitte = (was) => l.map((r) => r[was]).sort((a, b) => a - b)[Math.floor(n / 2)];
        return { t: Math.round(mitte("t")), p: mitte("p"), max: Math.round(Math.max(...l.map((r) => r.t))), gruende: new Set(l.map((r) => r.grund)).size };
      };
      const koenner = gruppe({ v: 27, sicht: 30, takt: 3, luft: 13, verzug: 200, lesen: 280, denken: 170, streu: 4, blick: 7, dreher: 0.04 }, 12);
      const geuebt = gruppe({ v: 22, sicht: 24, takt: 5, luft: 12, verzug: 260, lesen: 600, denken: 400, streu: 8, blick: 4, dreher: 0.15 }, 30);
      const neuling = gruppe({ v: 17, sicht: 15, takt: 6, luft: 10, verzug: 300, lesen: 1100, denken: 800, streu: 11, blick: 2, dreher: 0.35 }, 30);
      H.halte(null);
      return { genau, nochmal, pilotWeit, nichts, wild, takt, kurve, n1, bild, weiten, stein, treffer, verwandelt, koenner, geuebt, neuling, glas: H.glas()?.art };
    });
    pruefe(satz === "Führ die goldene Perle mit Maus oder Pfeilen – ihre Spiegelbilder ziehen mit. Holt Edelsteine, berührt keine Scherbe!",
      `Kaleidoskop: Vor dem Start steht die Regel nicht da: ${satz}`);
    pruefe(befund.genau.every((r) => r.geschafft === r.n - 1 && r.n === 9 && r.steine === 44 + r.i && r.punkte === r.steinPunkte + 10 * r.geschafft && r.grund !== "")
      && JSON.stringify(befund.nochmal) === JSON.stringify(befund.genau[0]),
      `Kaleidoskop: Der Pilot kommt nicht in jeder Welt bis Stufe 9, die Punkte stimmen nicht, es endet danach nicht, oder dieselbe Welt gibt nicht denselben Lauf: ${JSON.stringify({ genau: befund.genau, nochmal: befund.nochmal })}`);
    pruefe(befund.pilotWeit.every((r) => r.n >= 20 && r.aus === ""),
      `Kaleidoskop: Der Pilot kommt nicht in jeder Welt bis Stufe 20 – ist eine unlösbar? ${JSON.stringify(befund.pilotWeit)}`);
    pruefe(befund.nichts.every((r) => r.ms <= 13100 && r.p === 0 && (r.grund === "splitter" || r.grund === "dunkel")) && befund.wild[8] <= 30 && befund.wild[15] <= 120,
      `Kaleidoskop: Wer nichts tut, überlebt dreizehn Sekunden oder holt Punkte; oder wildes Fuchteln lohnt sich: ${JSON.stringify({ nichts: befund.nichts, wild: befund.wild })}`);
    pruefe(befund.takt === "2s 4s 4Z 6s 4p 6w 4ds 8X 6k 4Rs 6ws 8Zs 4dps 6ks 8ds 4ZR",
      `Kaleidoskop: Die Stufen folgen nicht dem festen Takt (zwei Perlen und Splitter, vier, Zeiger, sechs, Pendel, Wellen, drehende Spiegel, acht mit Spiegelscherben, Ketten, Zeiger vom Rand, dann Paare): ${befund.takt}`);
    {
      const k = befund.kurve;
      pruefe(k.steigt && k.tempo[0] === 1 && k.tempo[2] < 1.2 && k.tempo[4] >= 1.8 && k.licht[0] === 13000 && k.licht[2] === 8000 && k.steine[0] === 3 && k.steine.every((n) => n >= 3 && n <= 9),
        `Kaleidoskop: Es wird nicht schneller, das Licht nicht knapper, oder eine Stufe hat zu viele Steine: ${JSON.stringify(k)}`);
    }
    {
      const { n1, bild, weiten, stein, treffer, verwandelt } = befund;
      pruefe(n1 === 2 && bild[0] === -100 && bild[1] === 40 && weiten.join() === "2,4,6,8" && stein.steine === 1 && stein.punkte === 10 && stein.wer === 1
        && treffer.lage === "aus" && treffer.grund === "splitter" && treffer.wer === 1
        && verwandelt.klack >= 30 && verwandelt.klack <= 34 && verwandelt.n === 2 && verwandelt.bilder === 4 && verwandelt.lage === "lauf" && verwandelt.frueh === 0,
        `Kaleidoskop: Die Bilder sind nicht gespiegelt, das Spiegelbild holt keinen Stein oder wird nicht getroffen, oder die Verwandlung dauert nicht eine Sekunde: ${JSON.stringify({ n1, bild, weiten, stein, treffer, verwandelt })}`);
    }
    {
      const { koenner, geuebt, neuling } = befund;
      pruefe(neuling.t >= 8 && neuling.t <= 24 && geuebt.t >= neuling.t * 1.5 && koenner.t >= geuebt.t * 1.4 && koenner.p > geuebt.p * 1.5 && geuebt.p > neuling.p * 1.8
        && koenner.max <= 240 && geuebt.gruende >= 4,
        `Kaleidoskop: Geübte Hände kommen nicht klar weiter als ungeübte, Neulinge sind nicht nach zehn bis zwanzig Sekunden dran, oder es endet immer am selben: ${JSON.stringify({ koenner, geuebt, neuling })}`);
    }

    // Quer dieselbe Welt, derselbe Lauf.
    await seite.setViewportSize({ width: 1280, height: 720 });
    await seite.waitForTimeout(150);
    const quer = await seite.evaluate(() => {
      const H = window.LernappKaleidoskop, st = H.state;
      H.halte(7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot(true);
      H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) {
        if (st.autopilot && st.S.n >= 9 && st.S.lage === "lauf") H.autopilot(false);
        H.takt(1 / 60);
      }
      const S = st.S;
      const r = { n: S.n, steine: S.steine, punkte: st.punkte, steinPunkte: S.steinPunkte, geschafft: S.geschafft, grund: st.grund, wer: S.wer, x: S.x, y: S.y, tick: S.tick };
      H.halte(null);
      return { r, breit: H.view.cssW, hoch: H.view.hoch };
    });
    pruefe(quer.breit > 1000 && !quer.hoch && JSON.stringify(quer.r) === JSON.stringify(befund.genau[0]),
      `Kaleidoskop: Quer entsteht ein anderer Lauf als hoch: ${JSON.stringify({ quer, hoch: befund.genau[0] })}`);
    await seite.setViewportSize({ width: 420, height: 760 });
    await seite.waitForTimeout(150);

    // Der Finger setzt irgendwo an und startet die Runde; was er zieht, zieht
    // die Perle mit (etwas weiter). Die Maus führt sie dorthin, wo der Zeiger
    // ist, die Pfeile schieben sie. Die Seite rollt nicht, der Satz geht weg.
    await seite.evaluate(() => { const H = window.LernappKaleidoskop; H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); });
    const finger = await seite.evaluate(() => {
      const H = window.LernappKaleidoskop, st = H.state;
      const host = document.querySelector("#kal-stage");
      const zeig = (art, x, y) => (art === "pointerdown" ? host : window).dispatchEvent(new PointerEvent(art, { pointerId: 5, pointerType: "touch", clientX: x, clientY: y, bubbles: true }));
      const vor = { phase: st.phase, x: st.S.x, y: st.S.y };
      zeig("pointerdown", 210, 600);
      const los = st.phase;
      zeig("pointermove", 180, 560);
      for (let i = 0; i < 12; i += 1) H.takt(1 / 60);
      const nach = { x: st.S.x, y: st.S.y, ox: st.ox, oy: st.oy };
      zeig("pointerup", 180, 560);
      zeig("pointermove", 100, 300);
      for (let i = 0; i < 6; i += 1) H.takt(1 / 60);
      return { vor, los, nach, soll: { x: vor.x - (30 * 1.2) / H.view.s, y: vor.y + (40 * 1.2) / H.view.s }, danach: { x: st.S.x, y: st.S.y }, rollt: window.scrollY };
    });
    await seite.waitForTimeout(700);
    const weg = await seite.evaluate(() => getComputedStyle(document.querySelector(".kal-prompt")).opacity);
    const maus = await seite.evaluate(() => {
      const H = window.LernappKaleidoskop, st = H.state;
      H.halte(7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      const host = document.querySelector("#kal-stage");
      const r = document.querySelector(".kal-canvas").getBoundingClientRect();
      const zeig = (art, x, y) => { const p = H.bildVon(x, y); host.dispatchEvent(new PointerEvent(art, { pointerId: 1, pointerType: "mouse", clientX: r.left + p.x, clientY: r.top + p.y, bubbles: true })); };
      zeig("pointerdown", 100, -100);
      zeig("pointermove", 60, -150);
      for (let i = 0; i < 12; i += 1) H.takt(1 / 60);
      return { phase: st.phase, x: st.S.x, y: st.S.y };
    });
    await seite.evaluate(() => { const H = window.LernappKaleidoskop; H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); document.activeElement?.blur?.(); });
    await seite.keyboard.down("ArrowLeft");
    const taste = await seite.evaluate(() => { const H = window.LernappKaleidoskop, st = H.state; const x = st.S.x, y = st.S.y; for (let i = 0; i < 18; i += 1) H.takt(1 / 60); return { phase: st.phase, dx: st.S.x - x, dy: st.S.y - y }; });
    await seite.keyboard.up("ArrowLeft");
    pruefe(finger.vor.phase === "bereit" && finger.los === "spiel" && Math.abs(finger.nach.x - finger.soll.x) <= 1 && Math.abs(finger.nach.y - finger.soll.y) <= 1
      && Math.abs(finger.nach.ox - finger.soll.x) < 1 && finger.danach.x === finger.nach.x && finger.danach.y === finger.nach.y && finger.rollt === 0 && weg === "0"
      && maus.phase === "spiel" && Math.abs(maus.x - 60) <= 1 && Math.abs(maus.y + 150) <= 1
      && taste.phase === "spiel" && taste.dx <= -30 && taste.dy === 0,
      `Kaleidoskop: Finger, Maus oder Pfeile starten die Runde nicht oder führen die Perle nicht wie beschrieben (oder der Satz bleibt stehen): ${JSON.stringify({ finger, weg, maus, taste })}`);

    // Der Pilot spielt bis Stufe 4, dann ruht die Hand; kurz darauf steht die
    // Tafel da, unter der Zahl die Rechnung: Edelsteine, Stufen × 10, zusammen.
    await seite.evaluate(() => {
      const H = window.LernappKaleidoskop, st = H.state;
      H.halte(7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot(true);
      H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) {
        if (st.autopilot && st.S.n >= 4) H.autopilot(false);
        H.takt(1 / 60);
      }
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForTimeout(1500);
    const tafel = await seite.evaluate(() => {
      const st = window.LernappKaleidoskop.state, S = st.S;
      return {
        zahl: document.querySelector(".cm-result-score")?.textContent, label: document.querySelector(".cm-result-label")?.textContent || "",
        text: document.querySelector(".cm-result-detail")?.textContent || "",
        kasse: [...document.querySelectorAll(".cm-result-rechnung > span")].map((t) => t.textContent),
        phase: st.phase, grund: st.grund, punkte: st.punkte, steine: S.steine, steinPunkte: S.steinPunkte, geschafft: S.geschafft,
      };
    });
    const k = tafel.kasse;
    pruefe(tafel.phase === "ende" && tafel.zahl === String(tafel.punkte) && /Punkte/.test(tafel.label) && tafel.geschafft === 3 && tafel.steine >= 12
      && k.length === 6 && k[0] === `${tafel.steine} Edelsteine` && k[1] === String(tafel.steinPunkte) && k[2] === "3 Stufen × 10" && k[3] === "+ 30"
      && k[4] === "zusammen" && k[5] === String(tafel.punkte) && tafel.steinPunkte + 30 === tafel.punkte
      && /^(Ein Splitter traf (deine Perle|eines deiner Spiegelbilder)|Das Licht hinter dem Glas ging aus) · Stufe 4 · \d+ s$/.test(tafel.text),
      `Kaleidoskop: Nach dem Ende steht keine Tafel mit Punkten, darunter Edelsteine + Stufen × 10 = zusammen, und was welche Perle traf: ${JSON.stringify(tafel)}`);
    const ohneRegel = await klassenOhneRegel(seite);
    pruefe(ohneRegel.length === 0, `Kaleidoskop: Klassen ohne Regel: ${ohneRegel.join(", ")}`);
    await kontext.close();
  }
  {
    // Ohne WebGL: Das Glas ist gemalt, gespielt wird genau gleich.
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.addInitScript(() => { window.__kalOhneGL = true; });
    await seite.goto(`${BASIS}/kaleidoskop`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappKaleidoskop?.view?.cssW > 0 && window.LernappKaleidoskop.state.S, null, { timeout: 8000 });
    const ohne = await seite.evaluate(() => {
      const H = window.LernappKaleidoskop, st = H.state;
      H.halte(7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot(true);
      H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet && st.S.n < 3; n += 1) H.takt(1 / 60);
      H.zeichnen();
      const c = document.querySelector(".kal-glas");
      const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      let bunt = 0;
      for (let i = 0; i < d.length; i += 4000) if (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 30) bunt += 1;
      return { art: H.glas().art, n: st.S.n, endet: st.endet, bunt: bunt / (d.length / 4000) };
    });
    pruefe(ohne.art === "gemalt" && ohne.n === 3 && !ohne.endet && ohne.bunt > 0.2, `Kaleidoskop: Ohne WebGL steht kein gemaltes Glas da, oder es spielt sich nicht: ${JSON.stringify(ohne)}`);
    await kontext.close();
  }
  {
    // Ein eigener Lauf, angeschaut – zweimal: Er wird mit der Saat seiner
    // Welt aufgezeichnet, und wer ihn anschaut, sieht dieselben Stufen, die
    // Perle zur selben Zeit am selben Ort, dieselben Steine (mit Klang) und
    // am Schluss, was welche Perle traf, dann die Tafel.
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.addInitScript(() => {
      if (sessionStorage.getItem("__kaleidoskop")) return;
      sessionStorage.setItem("__kaleidoskop", "1");
      localStorage.setItem("mini.name", "Glasschleifer");
    });
    await seite.goto(`${BASIS}/kaleidoskop`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappKaleidoskop?.view?.cssW > 0 && window.LernappKaleidoskop.state.S, null, { timeout: 8000 });
    // Der Pilot spielt gemächlich bis Stufe 4, dann ruht die Hand.
    const spur = await seite.evaluate(() => {
      const H = window.LernappKaleidoskop, st = H.state;
      const weg = [];
      H.autopilot({ v: 22 });
      H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) {
        if (st.autopilot && st.S.n >= 4) H.autopilot(false);
        H.takt(1 / 60);
        if (!st.endet) weg.push([st.S.ms, st.S.x, st.S.y, st.S.steine]);
      }
      return weg;
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForFunction(() => [...(window.__miniGeister?.keys?.() || [])].some((k) => k.startsWith("kaleidoscope_")), null, { timeout: 4000 }).catch(() => {});
    const gespielt = await seite.evaluate(() => {
      const H = window.LernappKaleidoskop, st = H.state;
      const kennung = localStorage.getItem("mini.id");
      const geist = window.__miniGeister?.get(`kaleidoscope_${kennung}`) || null;
      let d = null;
      try { d = JSON.parse(geist?.bahn || "null"); } catch { d = null; }
      const lauf = window.LernappGeist.entpacke(geist?.bahn);
      const toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return {
        kennung, saat: d?.s ?? null, level: geist?.level || "", mitOrt: Boolean(lauf?.a && lauf?.b && lauf?.c), aus: lauf?.c ? lauf.c[lauf.c.length - 1] & 1 : -1,
        punkte: st.punkte, grund: st.grund, wer: st.S.wer, n: st.S.n, steine: st.S.steine, steinTon: toene.filter((t) => t === "kaleidoskop.stein").length, kurs: H.kursText(12),
      };
    });
    pruefe(gespielt.kennung && Number.isInteger(gespielt.saat) && gespielt.level === "k1" && gespielt.mitOrt && gespielt.aus === 1
      && gespielt.n === 4 && gespielt.steine >= 12 && gespielt.grund !== "" && gespielt.steinTon >= 1,
      `Kaleidoskop: Der Lauf wird nicht mit Saat, Ort und Ende hinterlegt (oder es klingt nicht): ${JSON.stringify({ ...gespielt, kurs: undefined })}`);
    await seite.goto(`${BASIS}/kaleidoskop?zuschauen=${gespielt.kennung}`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappKaleidoskop?.state?.phase === "zuschauen", null, { timeout: 8000 }).catch(() => {});
    const kurs = await seite.evaluate(() => window.LernappKaleidoskop.kursText(12));
    pruefe(kurs === gespielt.kurs && kurs.length > 1500, `Kaleidoskop: Beim Zuschauen entsteht eine andere Welt:\n  gespielt ${gespielt.kurs.slice(0, 300)}\n  angeschaut ${kurs.slice(0, 300)}`);
    const beobachten = (leeren) => seite.evaluate((leeren) => {
      // Die Tafel zählt erst, wenn sie einmal weg war (beim zweiten Mal steht
      // die alte noch, bis «Nochmal» gedrückt ist).
      window.__schau = { aus: 0, tafel: 0, weg: [], zu: false };
      if (leeren && window.ArcadeKlang) window.ArcadeKlang.protokoll.length = 0;
      const st = window.LernappKaleidoskop.state;
      const f = () => {
        if (st.phase === "zuschauen" && !st.endet && st.S.ms > 60) window.__schau.weg.push([st.S.ms, st.S.x, st.S.y, st.S.steine]);
        if (!window.__schau.aus && st.endet) window.__schau.aus = performance.now();
        const offen = Boolean(document.querySelector(".gz-tafel:not([hidden])"));
        if (!offen) window.__schau.zu = true;
        if (!window.__schau.tafel && window.__schau.zu && offen) window.__schau.tafel = performance.now();
        if (!window.__schau.tafel) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    }, leeren);
    const ansehen = () => seite.evaluate(() => {
      const st = window.LernappKaleidoskop.state;
      const toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return {
        phase: st.phase, punkte: st.punkte, grund: st.grund, wer: st.S.wer, steine: st.S.steine, endet: st.endet > 0, tafel: Boolean(document.querySelector(".gz-tafel:not([hidden]) .gz-nochmal")),
        steinTon: toene.filter((t) => t === "kaleidoskop.stein").length,
        vorTafel: Math.round((window.__schau.tafel || performance.now()) - window.__schau.aus), weg: window.__schau.weg,
      };
    });
    // Zur selben Spielzeit steht die Perle genau dort, wo sie war.
    const damals = new Map(spur.map((p) => [p[0], p]));
    const vergleich = (weg) => {
      const gleich = weg.filter((q) => damals.has(q[0])).map((q) => { const p = damals.get(q[0]); return Math.max(Math.abs(q[1] - p[1]), Math.abs(q[2] - p[2]), Math.abs(q[3] - p[3]) * 100); });
      return { proben: weg.length, gleich: gleich.length, max: gleich.length ? Math.max(...gleich) : 999 };
    };
    await beobachten(true);
    // Beim Zuschauen führt der Finger nicht.
    await seite.mouse.move(200, 500);
    await seite.mouse.down();
    await seite.mouse.move(120, 380);
    await seite.waitForTimeout(300);
    const nachher = await seite.evaluate(() => ({ phase: window.LernappKaleidoskop.state.phase }));
    await seite.mouse.up();
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const erstes = await ansehen();
    // Und noch einmal von vorn.
    await beobachten(true);
    await seite.click(".gz-nochmal").catch(() => {});
    await seite.waitForFunction(() => window.LernappKaleidoskop.state.phase === "zuschauen" && !window.LernappKaleidoskop.state.endet, null, { timeout: 4000 }).catch(() => {});
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const zweites = await ansehen();
    [["erste", erstes], ["zweite", zweites]].forEach(([wie, a]) => {
      const neben = vergleich(a.weg);
      pruefe(a.phase === "zuschauen" && a.tafel && a.endet && a.punkte === gespielt.punkte && a.steine === gespielt.steine && a.grund === gespielt.grund && a.wer === gespielt.wer && nachher.phase === "zuschauen",
        `Kaleidoskop: Beim ${wie}n Zuschauen geschieht nicht dasselbe wie gespielt: ${JSON.stringify({ gespielt: { ...gespielt, kurs: undefined }, angeschaut: { ...a, weg: undefined }, nachher })}`);
      pruefe(a.steinTon >= gespielt.steine - 3 && a.vorTafel >= 800 && neben.gleich > 60 && neben.max === 0,
        `Kaleidoskop: Beim ${wie}n Zuschauen klingen die Steine nicht, der Schluss ist vor der Tafel nicht zu sehen, oder die Perle ist nicht dort, wo sie war: ${JSON.stringify({ gespielt: { steine: gespielt.steine }, ...a, weg: undefined, neben })}`);
    });
    await kontext.close();
  }
