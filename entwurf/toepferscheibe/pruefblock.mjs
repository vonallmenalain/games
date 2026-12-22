  // --- 4g111. Töpferscheibe: Ein Strich zieht die Wand hoch, dem Umriss nach ----
  // Eine Werkstatt über dem Mittelmeer: Auf der Scheibe liegt ein nasser
  // Klumpen, dahinter leuchtet der Umriss der Bestellung. Der Finger zieht den
  // Rand hinauf; wer daneben liegt, bringt den Ton ins Eiern, wer zögert, dem
  // trocknet er von unten weg. Je genauer, desto mehr Punkte; das zweite
  // missratene Gefäss, das zurückkommt, beendet die Runde. Neues kommt an
  // fester Stelle einzeln dazu. Dieselbe Saat gibt denselben Lauf – hoch wie
  // quer; nichts tun, Hochreissen und Hämmern scheitern nach wenigen Sekunden.
  {
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.goto(`${BASIS}/toepferscheibe`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappToepferscheibe?.view?.cssW > 0 && window.LernappToepferscheibe.state.S, null, { timeout: 12000 });
    const satz = await seite.evaluate(() => document.querySelector(".toe-prompt")?.textContent || "");
    const befund = await seite.evaluate(() => {
      const H = window.LernappToepferscheibe;
      const { K, kern, pilot } = H;
      const st = H.state;
      // Der Pilot im Spiel selbst, bis zur Spielzeit bis (ms); danach rührt
      // den Ton niemand mehr an.
      const spiel = (saat, bis) => {
        H.halte(saat);
        document.querySelector(".cm-bar-left .cm-icon-again").click();
        H.autopilot(true);
        H.losGehts();
        for (let n = 0; n < 1e5 && !st.endet; n += 1) {
          if (st.autopilot && st.S.ms >= bis) H.autopilot(false);
          H.takt(1 / 60);
        }
        const S = st.S;
        return { punkte: st.punkte, k: S.k, grund: st.grund, tick: S.tick, gold: S.fertige.filter((F) => F.gold).length, regal: st.regal.length };
      };
      const genau = [1, 2, 3].map((i) => spiel(i * 7919, 40000));
      const nochmal = spiel(7919, 40000);
      H.autopilot(false);

      // Am Kern: zwölf Welten, ohne Bild. spieler(S) sagt je Probe, was die
      // Hand tut: [am Ton, Seite, Weite, Höhe].
      const wuerfel = (saat) => { let a = saat >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
      const saaten = Array.from({ length: 12 }, (_, i) => (i + 1) * 104729);
      const lauf = (saat, spieler, bis = 240000) => {
        const S = kern.neuerLauf(kern.neueWelt(wuerfel(saat)));
        let z = [false, 1, 0, 0];
        while (!S.aus && S.ms < bis) { if (S.tick % K.EIN === 0) z = S.wechsel > 0 ? [false, 1, 0, 0] : spieler(S); kern.schritt(S, z[0], z[1], kern.runde(z[2]) / K.RASTER, kern.runde(z[3]) / K.RASTER); }
        return { ms: S.ms, punkte: S.punkte, k: S.k, wie: S.verlust?.wie || S.verlust || "" };
      };
      const mitte = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];
      const zusammen = (l) => ({ ms: Math.max(...l.map((x) => x.ms)), punkte: Math.max(...l.map((x) => x.punkte)) });
      const piloten = saaten.map((s) => { const P = pilot.pilotNeu({}); return lauf(s, (S) => pilot.ziel(S, P)); });
      const dumm = {
        nichts: zusammen(saaten.map((s) => lauf(s, () => [false, 1, 0, 0]))),
        halten: zusammen(saaten.map((s) => lauf(s, (S) => [true, 1, S.x, S.h]))),
        gerade: zusammen(saaten.map((s) => lauf(s, (S) => [true, 1, kern.sollBei(S.T, K.H0), S.h + 0.06]))),
        reissen: zusammen(saaten.map((s) => lauf(s, (S) => [true, 1, S.x, S.T.H + 0.1]))),
        haemmern: zusammen(saaten.map((s) => lauf(s, (S) => [S.tick % 18 < 9, S.tick % 36 < 18 ? 1 : -1, 0.8, S.h + 0.3]))),
      };

      // Neues an fester Stelle, zuerst allein.
      const NEU = { 5: "exz", 7: "katze", 8: "weich", 10: "kurz", 16: "lampe" };
      const fehler = { stelle: 0, zufrueh: 0, zwilling: 0, schmal: 0 };
      for (const s of saaten) {
        const W = kern.neueWelt(wuerfel(s));
        kern.weltBis(W, 60);
        for (let k = 1; k <= 16; k += 1) for (const t of Object.values(NEU)) if (Boolean(W.t[k][t]) !== (NEU[k] === t)) fehler[NEU[k] === t ? "stelle" : "zufrueh"] += 1;
        if (W.t[12].zwilling !== 1 || W.t[13].zwilling !== 2) fehler.stelle += 1;
        for (let k = 2; k <= 60; k += 1) {
          const T = W.t[k];
          if (T.zwilling === 2 && (T.R !== W.t[k - 1].R || T.kurz)) fehler.zwilling += 1;
          if (Math.min(...T.R) < 0.12 || Math.max(...T.R) > 1.5 || T.H < 0.9 || T.H > 3.65) fehler.schmal += 1;
        }
      }
      const an = [1, 4, 10, 20, 32];
      const kurve = { trocknet: an.map((k) => kern.trocknet(k)), nass: an.map((k) => kern.nass(k)), wert: an.map((k) => kern.wertVon(k)) };

      // Ein Zug und seine Güte: genau, etwas daneben, weit daneben; in einem
      // raschen Zug oder in zweien.
      const topf = (daneben, zuege = 1, eile = 1.6) => {
        const S = kern.neuerLauf(kern.neueWelt(wuerfel(104729)));
        const P = pilot.pilotNeu({ eile, vMin: 1.3 });
        let z = [false, 1, 0, 0];
        while (!S.aus && S.k === 1 && S.wechsel <= 0) { if (S.tick % K.EIN === 0) { z = [...pilot.ziel(S, P)]; z[2] += daneben; if (zuege > 1 && S.h > 0.75 && S.h < 0.9) z[0] = S.tick % 60 < 30; } kern.schritt(S, z[0], z[1], kern.runde(z[2]) / K.RASTER, kern.runde(z[3]) / K.RASTER); }
        const F = S.fertige[0];
        return F ? { p: F.p, gold: F.gold, zurueck: F.zurueck } : { p: 0, wie: S.aus };
      };
      const zuege = { genau: topf(0), etwas: topf(0.09), weit: topf(0.3) };
      return { genau, nochmal, piloten: { kuerzester: Math.min(...piloten.map((p) => p.ms)), mitte: mitte(piloten.map((p) => p.ms)), punkte: mitte(piloten.map((p) => p.punkte)), k: mitte(piloten.map((p) => p.k)) }, dumm, fehler, kurve, zuege };
    });
    pruefe(/Umriss/.test(satz) && /hoch/.test(satz) && /eiert/.test(satz) && satz.length < 150, `Töpferscheibe: Der Satz vor dem Start erklärt nicht, wie man zieht: «${satz}»`);
    pruefe(befund.genau.every((r) => r.tick * 11 >= 40000 && r.k >= 12 && r.regal >= 10 && r.punkte > 150 && r.grund !== "") && new Set(befund.genau.map((r) => r.punkte)).size >= 2,
      `Töpferscheibe: Der Pilot kommt nicht in jeder Welt über vierzig Sekunden mit einem Dutzend Gefässen: ${JSON.stringify(befund.genau)}`);
    pruefe(JSON.stringify(befund.nochmal) === JSON.stringify(befund.genau[0]), `Töpferscheibe: Dieselbe Saat gibt nicht denselben Lauf: ${JSON.stringify([befund.genau[0], befund.nochmal])}`);
    pruefe(befund.piloten.kuerzester >= 40000 && befund.piloten.mitte >= 65000 && befund.piloten.mitte < 200000 && befund.piloten.punkte >= 500,
      `Töpferscheibe: Der Pilot kommt in zwölf Welten nicht weit genug – oder es wird auch für ihn nie eng: ${JSON.stringify(befund.piloten)}`);
    pruefe(befund.dumm.nichts.ms < 7000 && befund.dumm.nichts.punkte === 0 && befund.dumm.halten.punkte === 0 && Object.values(befund.dumm).every((d) => d.ms < 16000 && d.punkte <= 45),
      `Töpferscheibe: Nichts tun, Halten, gerade hoch, Hochreissen oder Hämmern reicht zu weit: ${JSON.stringify(befund.dumm)}`);
    pruefe(Object.values(befund.fehler).every((n) => n === 0), `Töpferscheibe: Neues kommt nicht an fester Stelle zuerst allein, ein Zwilling hat eine andere Form, oder ein Gefäss passt nicht ins Bild: ${JSON.stringify(befund.fehler)}`);
    const steigend = (l) => l.every((v, i) => i === 0 || v > l[i - 1]);
    pruefe(steigend(befund.kurve.trocknet) && steigend(befund.kurve.wert) && steigend([...befund.kurve.nass].reverse()) && befund.kurve.trocknet[0] <= 0.45 && befund.kurve.trocknet[4] >= 2,
      `Töpferscheibe: Der Ton trocknet nicht zügig schneller: ${JSON.stringify(befund.kurve)}`);
    const zug = befund.zuege;
    pruefe(zug.genau.p > zug.etwas.p && zug.etwas.p > zug.weit.p && !zug.genau.zurueck, `Töpferscheibe: Wer genauer zieht, bekommt nicht mehr: ${JSON.stringify(zug)}`);

    // Quer dieselbe Welt, derselbe Lauf.
    await seite.setViewportSize({ width: 1180, height: 700 });
    await seite.waitForTimeout(250);
    const quer = await seite.evaluate(() => {
      const H = window.LernappToepferscheibe, st = H.state;
      H.halte(7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot(true);
      H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) { if (st.autopilot && st.S.ms >= 40000) H.autopilot(false); H.takt(1 / 60); }
      H.autopilot(false);
      return { punkte: st.punkte, tick: st.S.tick, grund: st.grund, quer: H.view.quer };
    });
    pruefe(quer.quer && quer.punkte === befund.genau[0].punkte && quer.tick === befund.genau[0].tick && quer.grund === befund.genau[0].grund, `Töpferscheibe: Quer entsteht ein anderer Lauf als hoch: ${JSON.stringify([quer, befund.genau[0]])}`);
    await seite.setViewportSize({ width: 420, height: 760 });
    await seite.waitForTimeout(250);

    // Finger, Maus und Tasten: Aufsetzen beginnt die Runde, erst die Bewegung
    // nach oben zieht; links und rechts der Achse gilt gespiegelt, abgesetzt
    // steht der Rand still.
    const eingaben = await seite.evaluate(() => {
      const H = window.LernappToepferscheibe, st = H.state, host = document.querySelector("#toe-stage");
      const neu = () => { H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); document.activeElement?.blur?.(); H.allesLos(); };
      const lauf = (n) => { for (let i = 0; i < n; i += 1) H.takt(1 / 60); };
      const zeig = (art, seite) => {
        neu();
        const vor = st.phase, x0 = 210 + seite * 120, y0 = 640, wo = (typ, ziel, x, y) => ziel.dispatchEvent(new PointerEvent(typ, { pointerId: 5, pointerType: art, button: 0, clientX: x, clientY: y, bubbles: true }));
        wo("pointerdown", host, x0, y0); lauf(6);
        const ruht = st.S.haelt, h0 = st.S.h;
        for (let i = 1; i <= 20; i += 1) { wo("pointermove", window, x0 + seite * i * 0.9, y0 - i * 2.4); H.takt(1 / 60); }
        lauf(6);
        const h1 = st.S.h, x1 = st.S.x, haelt = st.S.haelt, s = st.S.seite;
        wo("pointerup", window, x0, y0); lauf(10);
        return { vor, phase: st.phase, ruht, hoch: h1 - h0 > 0.2, weiter: x1 > H.kern.sollBei(st.S.T, H.K.H0) + 0.02, haelt, seite: s, still: Math.abs(st.S.h - h1) < 0.06 && !st.S.haelt };
      };
      const taste = (hoch, rechts) => {
        neu();
        const druck = (typ, key) => document.dispatchEvent(new KeyboardEvent(typ, { key, bubbles: true, cancelable: true }));
        druck("keydown", hoch); lauf(6); const h0 = st.S.h; druck("keydown", rechts); const x0 = st.S.x; lauf(20);
        const r = { phase: st.phase, hoch: st.S.h - h0 > 0.1, weiter: st.S.x > x0 + 0.05 };
        druck("keyup", hoch); druck("keyup", rechts); lauf(8);
        return { ...r, los: !st.S.haelt };
      };
      return { finger: zeig("touch", 1), links: zeig("touch", -1), maus: zeig("mouse", 1), pfeile: taste("ArrowUp", "ArrowRight"), wasd: taste("w", "d"), rollt: window.scrollY };
    });
    await seite.waitForTimeout(600);
    const weg = await seite.evaluate(() => getComputedStyle(document.querySelector(".toe-prompt")).opacity);
    pruefe([["finger", 1], ["links", -1], ["maus", 1]].every(([w, s]) => { const e = eingaben[w]; return e.vor === "bereit" && e.phase === "spiel" && !e.ruht && e.hoch && e.weiter && e.haelt && e.seite === s && e.still; })
      && [eingaben.pfeile, eingaben.wasd].every((e) => e.phase === "spiel" && e.hoch && e.weiter && e.los) && eingaben.rollt === 0 && weg === "0",
      `Töpferscheibe: Finger, Maus oder Tasten ziehen den Ton nicht: ${JSON.stringify([eingaben, weg])}`);

    // Nach sieben Gefässen rührt ihn niemand mehr an: Er trocknet, klatscht
    // zusammen, und die Tafel rechnet ab.
    await seite.evaluate(() => {
      const H = window.LernappToepferscheibe, st = H.state;
      if (window.ArcadeKlang) window.ArcadeKlang.protokoll.length = 0;
      H.halte(7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot(true);
      H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) { if (st.autopilot && st.S.k >= 8 && st.S.wechsel <= 0) H.autopilot(false); H.takt(1 / 60); }
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 12000 }).catch(() => {});
    await seite.waitForTimeout(1600);
    const tafel = await seite.evaluate(() => {
      const st = window.LernappToepferscheibe.state, S = st.S, gut = S.fertige.filter((F) => !F.zurueck);
      const bonus = gut.filter((F) => F.gold).reduce((a, F) => a + Math.round(F.T.wert / 2), 0);
      return {
        zahl: document.querySelector(".cm-result-score")?.textContent, label: document.querySelector(".cm-result-label")?.textContent || "", text: document.querySelector(".cm-result-detail")?.textContent || "",
        kasse: [...document.querySelectorAll(".cm-result-rechnung > span")].map((t) => t.textContent),
        phase: st.phase, punkte: st.punkte, summe: S.fertige.reduce((a, F) => a + F.p, 0), gefaesse: gut.length, bonus, toene: [...new Set((window.ArcadeKlang?.protokoll || []).map((p) => p.id))],
      };
    });
    pruefe(tafel.phase === "ende" && tafel.zahl === String(tafel.punkte) && tafel.summe === tafel.punkte && /Punkte/.test(tafel.label) && tafel.gefaesse >= 6
      && (tafel.bonus ? tafel.kasse[0] === `${tafel.gefaesse} Gefässe` && tafel.kasse[1] === String(tafel.punkte - tafel.bonus) && tafel.kasse[3] === `+ ${tafel.bonus}` && tafel.kasse.at(-1) === String(tafel.punkte) : true)
      && /^Der Ton war trocken und brach zusammen · \d+ Sekunden$/.test(tafel.text),
      `Töpferscheibe: Nach dem Ende steht keine Tafel mit Gefässen, Gold, Grund und Sekunden: ${JSON.stringify(tafel)}`);
    pruefe(["fassen", "klumpen", "ofen", "klang", "knistern", "klatsch", "katze"].every((t) => tafel.toene.includes(`toepferscheibe.${t}`)), `Töpferscheibe: Es klingt nicht alles, was geschieht: ${tafel.toene.join(", ")}`);
    const ohneRegel = await klassenOhneRegel(seite);
    pruefe(ohneRegel.length === 0, `Töpferscheibe: Klassen ohne Regel: ${ohneRegel.join(", ")}`);

    // Ohne WebGL spielt und zeichnet es ebenso (einfacher).
    await seite.goto(`${BASIS}/toepferscheibe?ohnegl`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappToepferscheibe?.view?.cssW > 0 && window.LernappToepferscheibe.state.S, null, { timeout: 12000 });
    const flach = await seite.evaluate(() => {
      const H = window.LernappToepferscheibe, st = H.state;
      H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); H.autopilot(true); H.losGehts();
      for (let n = 0; n < 60 * 12; n += 1) H.takt(1 / 60);
      // Zwei Mitspieler am Rand; wem zugeschaut wird, der bekommt keinen Krug.
      const mit = (name, c, mehr) => ({ art: "alle", name, farbe: "#f5b83d", a: 100, b: 300, c, da: 0, db: 0, blass: 1, ...mehr });
      window.LernappGeist.orte = () => [mit("Mia", 1), mit("Urs", 64), mit("Ziel", 1, { ziel: true })];
      H.zeichnen();
      const namen = [...document.querySelectorAll(".toe-name")].filter((e) => e.style.opacity !== "0").map((e) => e.textContent).join(" ");
      const c = document.querySelector(".toe-canvas"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, farben = new Set();
      for (let i = 0; i < d.length; i += 4 * 97) farben.add(`${d[i] >> 4}/${d[i + 1] >> 4}/${d[i + 2] >> 4}`);
      return { ok: H.bild.ok, farben: farben.size, k: st.S.k, punkte: st.punkte, namen };
    });
    pruefe(flach.namen === "Mia Urs", `Töpferscheibe: Die Mitspieler stehen nicht (oder mit dem, dem zugeschaut wird) am Rand: ${JSON.stringify(flach.namen)}`);
    pruefe(!flach.ok && flach.farben > 60 && flach.k >= 4 && flach.punkte > 0, `Töpferscheibe: Ohne WebGL gibt es kein Bild oder kein Spiel: ${JSON.stringify(flach)}`);
    await kontext.close();
  }
  {
    // Ein eigener Lauf, angeschaut – zweimal: Aufgezeichnet sind die Saat und
    // was die Hand je Probe tat; daraus entsteht derselbe Lauf Schritt für
    // Schritt neu, mit demselben Ende.
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.addInitScript(() => {
      if (sessionStorage.getItem("__toepfer")) return;
      sessionStorage.setItem("__toepfer", "1");
      localStorage.setItem("mini.name", "Scheibenmeister");
    });
    await seite.goto(`${BASIS}/toepferscheibe`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappToepferscheibe?.view?.cssW > 0 && window.LernappToepferscheibe.state.S, null, { timeout: 12000 });
    // Von Hand: Der Finger zieht zehn Sekunden lang ungefähr dem Umriss nach,
    // hebt ab, setzt neu an – dann lässt er los.
    const spur = await seite.evaluate(() => {
      const H = window.LernappToepferscheibe, st = H.state, { K, kern, view } = H, l = [];
      const r = document.querySelector(".toe-feld").getBoundingClientRect(), mx = r.left + view.mx, y0 = r.top + view.gy;
      let unten = false, y = 0, k = 0, ax = 0, ab = 0;
      H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) {
        const S = st.S, T = S.T, seite = S.k % 2 ? 1 : -1;
        if (S.ms < 10000) {
          if (k !== S.k || S.wechsel > 0) { if (unten) H.loslassen(3); unten = false; k = S.k; y = S.h; }
          if (S.wechsel <= 0 && !unten && n >= ab) { unten = true; y = S.h; ax = kern.sollBei(T, y); H.fassen(mx + seite * 130, y0, 3); }
          else if (unten) {
            y = Math.min(T.H + 0.05, y + 1.05 / 60);
            const dx = kern.sollBei(T, Math.min(T.H, y + 0.08)) - ax + 0.02 * Math.sin(n * 0.21);
            H.ziehen(mx + seite * (130 + dx * view.s), y0 - (y - K.H0) * view.s * view.cos - 6, 3);
            if (S.k === 2 && S.h > 0.9 && !ab) { H.loslassen(3); unten = false; ab = n + 20; }
          }
        } else if (unten) { H.loslassen(3); unten = false; }
        H.takt(1 / 60);
        if (!st.endet) l.push([S.tick, S.punkte, S.k, Math.round(S.h * 1e6), Math.round(S.eiern * 1e6)]);
      }
      return l;
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 12000 }).catch(() => {});
    await seite.waitForFunction(() => [...(window.__miniGeister?.keys?.() || [])].some((k) => k.startsWith("potteryWheel_")), null, { timeout: 5000 }).catch(() => {});
    const gespielt = await seite.evaluate(() => {
      const st = window.LernappToepferscheibe.state, kennung = localStorage.getItem("mini.id"), geist = window.__miniGeister?.get(`potteryWheel_${kennung}`) || null;
      let d = null;
      try { d = JSON.parse(geist?.bahn || "null"); } catch { d = null; }
      const lauf = window.LernappGeist.entpacke(geist?.bahn), toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return { kennung, saat: d?.s ?? null, level: geist?.level || "", mitOrt: Boolean(lauf?.a && lauf?.b && lauf?.c), aus: lauf?.c ? lauf.c[lauf.c.length - 1] & 64 : -1, punkte: st.punkte, grund: st.grund, k: st.S.k, tick: st.S.tick, klatsch: toene.filter((t) => t === "toepferscheibe.klatsch").length, kurs: window.LernappToepferscheibe.kursText(30) };
    });
    pruefe(gespielt.kennung && Number.isInteger(gespielt.saat) && gespielt.level === "t1" && gespielt.mitOrt && gespielt.aus === 64 && gespielt.k >= 3 && gespielt.punkte >= 8 && gespielt.grund !== "" && gespielt.klatsch === 1,
      `Töpferscheibe: Der Lauf wird nicht mit Saat, Hand und Ende hinterlegt: ${JSON.stringify({ ...gespielt, kurs: undefined })}`);
    await seite.goto(`${BASIS}/toepferscheibe?zuschauen=${gespielt.kennung}`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappToepferscheibe?.state?.phase === "zuschauen", null, { timeout: 12000 }).catch(() => {});
    const kurs = await seite.evaluate(() => window.LernappToepferscheibe.kursText(30));
    pruefe(kurs === gespielt.kurs && kurs.split("\n").length === 30, `Töpferscheibe: Beim Zuschauen kommen andere Bestellungen:\n  gespielt ${gespielt.kurs.slice(0, 200)}\n  angeschaut ${kurs.slice(0, 200)}`);
    const beobachten = () => seite.evaluate(() => {
      window.__schau = { aus: 0, tafel: 0, weg: [], zu: false };
      if (window.ArcadeKlang) window.ArcadeKlang.protokoll.length = 0;
      const st = window.LernappToepferscheibe.state;
      const f = () => {
        if (st.phase === "zuschauen" && !st.endet && st.S.tick > 9) window.__schau.weg.push([st.S.tick, st.S.punkte, st.S.k, Math.round(st.S.h * 1e6), Math.round(st.S.eiern * 1e6)]);
        if (!window.__schau.aus && st.endet) window.__schau.aus = performance.now();
        const offen = Boolean(document.querySelector(".gz-tafel:not([hidden])"));
        if (!offen) window.__schau.zu = true;
        if (!window.__schau.tafel && window.__schau.zu && offen) window.__schau.tafel = performance.now();
        if (!window.__schau.tafel) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });
    const ansehen = () => seite.evaluate(() => {
      const st = window.LernappToepferscheibe.state, toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return { phase: st.phase, punkte: st.punkte, grund: st.grund, k: st.S.k, tick: st.S.tick, endet: st.endet > 0, tafel: Boolean(document.querySelector(".gz-tafel:not([hidden]) .gz-nochmal")), klatsch: toene.filter((t) => t === "toepferscheibe.klatsch").length, vorTafel: Math.round((window.__schau.tafel || performance.now()) - window.__schau.aus), weg: window.__schau.weg };
    });
    const damals = new Map(spur.map((p) => [p[0], p]));
    const vergleich = (l) => { const beide = l.filter((q) => damals.has(q[0])); return { proben: l.length, gleich: beide.length, anders: beide.filter((q) => q.some((v, i) => v !== damals.get(q[0])[i])).length }; };
    await beobachten();
    // Beim Zuschauen zieht der Finger nicht.
    await seite.mouse.move(320, 600); await seite.mouse.down(); await seite.mouse.move(330, 420, { steps: 4 }); await seite.mouse.up();
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const erstes = await ansehen();
    await beobachten();
    await seite.click(".gz-nochmal").catch(() => {});
    await seite.waitForFunction(() => window.LernappToepferscheibe.state.phase === "zuschauen" && !window.LernappToepferscheibe.state.endet, null, { timeout: 4000 }).catch(() => {});
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const zweites = await ansehen();
    [["erste", erstes], ["zweite", zweites]].forEach(([wie, a]) => {
      const neben = vergleich(a.weg);
      pruefe(a.phase === "zuschauen" && a.tafel && a.endet && ["punkte", "grund", "k", "tick"].every((w) => a[w] === gespielt[w]),
        `Töpferscheibe: Beim ${wie}n Zuschauen geschieht nicht dasselbe wie gespielt: ${JSON.stringify({ gespielt: { ...gespielt, kurs: undefined }, angeschaut: { ...a, weg: undefined } })}`);
      pruefe(a.klatsch === 1 && a.vorTafel >= 800 && neben.gleich > 25 && neben.anders === 0,
        `Töpferscheibe: Beim ${wie}n Zuschauen fehlt der Klang oder das Ende vor der Tafel, oder der Rand steht anderswo: ${JSON.stringify({ ...a, weg: undefined, neben })}`);
    });
    await kontext.close();
  }
