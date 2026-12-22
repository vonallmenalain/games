  // --- 4g93. Apfelschuss: Zurückziehen, zielen, loslassen – kein Apfel darf zu Boden fallen ----
  // Tell kniet auf dem Marktplatz, Walter und Hedwig werfen Äpfel hoch. Ein
  // Bolzen trifft auch mehrere: 1 + 2 + 3 … Punkte. Der Ablauf ist fest
  // (einzeln, Paar, Hedwig, Korb, Der Schuss, Gold, Stein, Fass …), jeder
  // fünfte Abschnitt ist Der Schuss auf Walters Apfel. Gesteuert wird wie mit
  // einer Schleuder. Der Pilot kommt in festen Welten weit; dieselbe Saat gibt
  // denselben Lauf – hoch wie quer; nachgebildete Spieler kommen umso weiter,
  // je genauer sie sind; nichts tun und wild schiessen scheitert sofort.
  {
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.goto(`${BASIS}/apfelschuss`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappApfelschuss?.view?.cssW > 0 && window.LernappApfelschuss.state.S, null, { timeout: 8000 });
    const satz = await seite.evaluate(() => document.querySelector(".aps-prompt")?.textContent || "");
    // Im Spiel selbst, Bild für Bild: Der Pilot schiesst bis zum Abschnitt
    // bis, dann rührt sich niemand mehr, und ein Apfel fällt.
    const spielen = () => {
      window.__apsSpiel = (saat, bis) => {
        const H = window.LernappApfelschuss, st = H.state;
        H.halte(saat);
        document.querySelector(".cm-bar-left .cm-icon-again").click();
        H.autopilot({ saat: 5 });
        H.losGehts();
        for (let n = 0; n < 2e5 && !st.endet; n += 1) {
          if (st.autopilot && st.S.k >= bis) H.autopilot(false);
          H.takt(1 / 60);
        }
        const S = st.S;
        return { k: S.k, punkte: st.punkte, aepfel: S.aepfel, mehr: S.mehr, gold: S.gold, schuesse: S.schuesse, schussPunkte: S.schussPunkte, bolzen: S.abgeschossen, grund: st.grund, ms: st.dauer };
      };
    };
    await seite.evaluate(spielen);
    const befund = await seite.evaluate(() => {
      const H = window.LernappApfelschuss;
      const { K, kern, pilot } = H;
      const spiel = window.__apsSpiel;
      const rund = (v, n = 100) => Math.round(v * n) / n;
      const mitte = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];
      const mittel = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
      const genau = [7919, 15838, 23757].map((s) => spiel(s, 6));
      const nochmal = spiel(7919, 6);
      H.autopilot(false);
      H.halte(null);

      const welt = (saat) => kern.neueWelt(kern.wuerfel(saat));
      const welten = Array.from({ length: 12 }, (_, i) => { const W = welt((i + 1) * 104729); kern.abschnitt(W, 31); return W; });
      const typen = welten[0].ab.slice(0, 25).map((A) => A.typ).join(" ");
      const gleicheTypen = welten.every((W) => W.ab.slice(0, 25).map((A) => A.typ).join(" ") === typen);
      // Neues nur an seiner Stelle: Vorher kommt nichts davon vor.
      const zuFrueh = [];
      const erst = { gold: 5, stein: 6, fass: 7, topf: 11, schild: 12, fenster: 15 };
      welten.forEach((W) => W.ab.slice(0, 20).forEach((A) => {
        if (A.k < 10 && A.wind) zuFrueh.push(`wind ${A.k}`);
        for (const d of A.wuerfe) {
          const was = d.art !== "apfel" ? d.art : d.von === "fass" ? "fass" : /^laube/.test(d.von) ? "fenster" : "";
          if (was && A.k < erst[was]) zuFrueh.push(`${was} ${A.k}`);
          if (A.k < 2 && d.von !== "links") zuFrueh.push(`${d.von} ${A.k}`);
        }
        if (A.schild && A.k < erst.schild) zuFrueh.push(`schild ${A.k}`);
        if (A.typ !== "misch" && erst[A.typ] === A.k && !A.mit.includes(A.typ)) zuFrueh.push(`ohne ${A.typ}`);
      }));
      // Die Kurve: Fallen, Grösse, Äpfel je Sekunde, wie lange eine Linie offen steht, das Zittern.
      const gegend = (f, von, bis) => rund(mittel(welten.flatMap((W) => W.ab.slice(von, bis).filter((A) => A.typ !== "schuss").flatMap(f))));
      const kurve = {
        fallen: [[0, 4], [10, 14], [25, 31]].map(([a, b]) => gegend((A) => A.wuerfe.filter((d) => d.art === "apfel").map((d) => d.g), a, b)),
        gross: [[0, 4], [10, 14], [25, 31]].map(([a, b]) => gegend((A) => A.wuerfe.filter((d) => d.art === "apfel").map((d) => d.r), a, b)),
        dichte: [[0, 4], [10, 14], [25, 31]].map(([a, b]) => gegend((A) => [A.wuerfe.filter((d) => d.art === "apfel").length / (A.dauer / 1000)], a, b)),
        offen: [[0, 4], [10, 14], [25, 31]].map(([a, b]) => Math.round(gegend((A) => A.linien.map((l) => l.f), a, b))),
        zittern: [4, 14, 24].map((k) => rund(welten[0].ab[k].schuss.a)), weit: [4, 14, 24].map((k) => rund(welten[0].ab[k].schuss.x)),
      };
      // Nachgebildete Spieler und dumme Strategien, am Kern.
      const lauf = (saat, art, max = 300) => {
        const S = kern.neuerLauf(welt(saat)), p = art.hand ? null : pilot.pilotNeu({ saat: saat * 31 + 7, ...art });
        while (!S.aus && S.ms < max * 1000) kern.schritt(S, art.hand ? art.hand(S) : pilot.hand(S, p));
        return { s: S.ms / 1000, p: S.punkte, k: S.k, grund: S.grund };
      };
      const gruppe = (art, n, max) => { const l = Array.from({ length: n }, (_, i) => lauf((i + 1) * 7919, art, max)); return { s: Math.round(mitte(l.map((r) => r.s))), p: mitte(l.map((r) => r.p)), k: mitte(l.map((r) => r.k)), sMin: rund(Math.min(...l.map((r) => r.s)), 10), sMax: Math.round(Math.max(...l.map((r) => r.s))), kMin: Math.min(...l.map((r) => r.k)), pMax: Math.max(...l.map((r) => r.p)), grund: [...new Set(l.map((r) => r.grund))].sort().join() }; };
      const spieler = {
        pilot: gruppe({ mut: 2.4, geduld: 0.45 }, 10, 160),
        koenner: gruppe({ sicht: 0.23, pause: 0.45, winkel: 1.9, zeit: 0.035, haltS: 0.13, mut: 1.8, geduld: 0.42, neu: 0.15 }, 21),
        geuebt: gruppe({ sicht: 0.28, pause: 0.62, winkel: 3.2, zeit: 0.05, halt: 0.9, haltS: 0.25, mut: 0.8, geduld: 0.3, neu: 0.35 }, 21),
        neuling: gruppe({ sicht: 0.34, pause: 0.9, winkel: 5.5, zeit: 0.065, halt: 0.5, haltS: 0.4, mut: 0, neu: 0.6 }, 21),
      };
      const z = kern.wuerfel(99);
      const dumm = {
        nichts: gruppe({ hand: () => null }, 12),
        oben: gruppe({ hand: (S) => ({ q: 1023, st: 15, los: S.tick % 28 === 0 }) }, 12),
        wild: gruppe({ hand: (S) => ({ q: Math.floor(200 + z() * 1650), st: 15, los: S.tick % 28 === 0 }) }, 12),
      };
      // Die Regeln, jede für sich: Dinge hängen fest in der Luft, ein Bolzen fliegt genau hinauf.
      const probe = (dinge, o = {}) => {
        const S = kern.neuerLauf(welt(5));
        S.A = { ...S.A, wuerfe: [], dauer: 1e9, schild: o.schild || null };
        S.tick = 200;       // das Schild hängt nach gut einer Sekunde
        dinge.forEach(([art, x, y], i) => S.dinge.push({ art, von: "links", x0: x, y0: y, vx: 0, vy: 0, ax: 0, g: 1e-9, r: 0.45, nr: i, tick: 200, rest: 5 }));
        const ev = [];
        for (let n = 0; n < 60 && !S.aus; n += 1) { kern.schritt(S, { q: kern.qAus(Math.PI / 2), st: 15, los: n === 0 || (o.doppelt && n === 5) }); S.ereignis.forEach((e) => ev.push(e.art)); }
        return { punkte: S.punkte, aepfel: S.aepfel, mehr: S.mehr, gold: S.gold, bolzen: S.abgeschossen, aus: S.aus, grund: S.grund, ev: ev.filter((e) => e !== "geladen").join(" ") };
      };
      const regeln = {
        einer: probe([["apfel", 0, 6]]),
        drei: probe([["apfel", 0, 5], ["apfel", 0, 7], ["apfel", 0, 9]]),
        gold: probe([["apfel", 0, 5], ["gold", 0, 8]]),
        stein: probe([["stein", 0, 5], ["apfel", 0, 7]]),
        topf: probe([["topf", 0, 6]]),
        schild: probe([["apfel", 0, 8]], { schild: { x: 0, y: 5.8, a: 0, w: 1, ph: 0, hw: 0.85, hh: 0.55 } }),
        doppelt: probe([], { doppelt: true }),
      };
      // Ein goldener darf fallen, ein Apfel nicht.
      const fall = (art) => { const S = kern.neuerLauf(welt(5)); S.A = { ...S.A, wuerfe: [], dauer: 1e9 }; S.dinge.push({ art, von: "links", x0: 2, y0: 3, vx: 0, vy: 0, ax: 0, g: 5, r: 0.45, nr: 0, tick: 0, rest: 0 }); for (let n = 0; n < 200 && !S.aus; n += 1) kern.schritt(S, null); return S.grund; };
      const faellt = { apfel: fall("apfel"), gold: fall("gold"), stein: fall("stein"), topf: fall("topf") };
      // Der Schuss: getroffen, zu tief, darüber, gezögert.
      const schuss = (dw) => {
        const S = kern.neuerLauf(welt(5));
        const A = kern.abschnitt(S.W, 4);
        Object.assign(S, { k: 3, dinge: [], wurf: 0 });
        S.A = { ...kern.abschnitt(S.W, 3), wuerfe: [], dauer: 0 };
        let los = false;
        for (let n = 0; n < 1400 && !S.aus && !S.schuesse; n += 1) {
          const X = S.schuss, ein = { q: 1023, st: 15, los: false };
          if (X?.phase === "zielen" && dw !== null && !los && S.tick - X.seit > 60) {
            const o = kern.zielOrt(S), dx = o.x - K.AX, dy = o.y - K.AY, tau = (dx - K.LAUF) / K.V1;
            ein.q = kern.qAus(Math.atan2(dy + 0.5 * K.GB * tau * tau, dx) - kern.zittern(S) + dw); ein.los = true; los = true;
          }
          kern.schritt(S, ein);
        }
        return `${S.grund || "getroffen"} ${S.punkte} ${A.schuss.bonus}`;
      };
      const meister = { mitte: schuss(0), tief: schuss(-0.16), hoch: schuss(0.16), zauder: schuss(null) };
      return { genau, nochmal, typen, gleicheTypen, zuFrueh: [...new Set(zuFrueh)], kurve, spieler, dumm, regeln, faellt, meister };
    });
    pruefe(satz === "Mit der Maus zurückziehen, zielen, loslassen (oder ← → und Leertaste). Kein Apfel darf zu Boden fallen!",
      `Apfelschuss: Vor dem Start steht die Regel nicht in zwei Sätzen: ${satz}`);
    pruefe(befund.genau.every((r) => r.k >= 6 && r.schuesse >= 1 && r.grund === "boden" && r.punkte === r.aepfel + r.mehr + 5 * r.gold + r.schussPunkte && r.punkte >= 35)
      && JSON.stringify(befund.nochmal) === JSON.stringify(befund.genau[0]),
      `Apfelschuss: Der Pilot kommt nicht in jeder Welt über den ersten Schuss hinaus, danach fällt kein Apfel, die Punkte stimmen nicht, oder dieselbe Saat gibt nicht denselben Lauf: ${JSON.stringify({ genau: befund.genau, nochmal: befund.nochmal })}`);
    pruefe(befund.gleicheTypen && befund.typen === "einzeln paar werfer korb schuss gold stein fass misch schuss wind topf schild misch schuss fenster misch misch misch schuss misch misch misch misch schuss" && befund.zuFrueh.length === 0,
      `Apfelschuss: Die Abschnitte folgen nicht dem festen Ablauf, oder Neues kommt zu früh: ${JSON.stringify({ typen: befund.typen, gleich: befund.gleicheTypen, zuFrueh: befund.zuFrueh })}`);
    {
      const k = befund.kurve;
      const faellt = (l) => l.every((v, i) => i === 0 || v < l[i - 1]);
      const steigt = (l) => l.every((v, i) => i === 0 || v > l[i - 1]);
      pruefe(steigt(k.fallen) && faellt(k.gross) && steigt(k.dichte) && faellt(k.offen) && k.offen[2] >= 60 && k.dichte[2] >= k.dichte[0] * 1.8 && steigt(k.zittern) && steigt(k.weit),
        `Apfelschuss: Die Äpfel fallen nicht schneller, werden nicht kleiner und dichter, oder Der Schuss wird nicht schwerer: ${JSON.stringify(k)}`);
    }
    {
      const { pilot, koenner, geuebt, neuling } = befund.spieler, { nichts, oben, wild } = befund.dumm;
      pruefe(pilot.k >= 15 && pilot.kMin >= 6 && koenner.s > geuebt.s * 1.3 && geuebt.s > neuling.s * 1.6 && koenner.p > geuebt.p && geuebt.p > neuling.p * 2
        && neuling.s >= 11 && neuling.s <= 32 && koenner.sMax <= 260 && geuebt.grund.split(",").length >= 2,
        `Apfelschuss: Genaue Spieler kommen nicht klar weiter als ungenaue, der Anfang ist zu hart, oder die Runden sind zu lang: ${JSON.stringify(befund.spieler)}`);
      pruefe(nichts.sMax <= 6 && nichts.pMax === 0 && nichts.grund === "boden" && oben.s <= 14 && wild.s <= 16 && oben.p <= 8 && wild.p <= 8,
        `Apfelschuss: Nichts tun oder blind schiessen bringt zu viel: ${JSON.stringify(befund.dumm)}`);
    }
    {
      const { regeln: r, faellt: f, meister: m } = befund;
      pruefe(r.einer.punkte === 1 && r.drei.punkte === 6 && r.drei.aepfel === 3 && r.drei.mehr === 3 && r.gold.punkte === 1 + 2 + 5 && r.gold.gold === 1
        && r.stein.punkte === 0 && r.stein.ev === "schuss stein" && !r.stein.aus && r.topf.aus && r.topf.grund === "topf" && r.schild.punkte === 0 && r.schild.ev === "schuss schild"
        && r.doppelt.bolzen === 2 && f.apfel === "boden" && f.gold === "" && f.stein === "" && f.topf === ""
        && m.mitte === "getroffen 10 10" && m.tief === "tief 0 10" && m.hoch === "daneben 0 10" && m.zauder === "zauder 0 10",
        `Apfelschuss: Treffer, Mehrfachtreffer, Gold, Stein, Pechtopf, Schild, Nachladen, Fallen oder Der Schuss wirken nicht wie beschrieben: ${JSON.stringify({ r, f, m })}`);
    }

    // Quer derselbe Lauf wie hoch.
    await seite.setViewportSize({ width: 1280, height: 720 });
    await seite.waitForTimeout(150);
    const quer = await seite.evaluate(() => { const H = window.LernappApfelschuss; const r = window.__apsSpiel(7919, 6); H.autopilot(false); H.halte(null); return { r, breit: H.view.cssW, hoch: H.view.hoch }; });
    pruefe(quer.breit > 1000 && !quer.hoch && JSON.stringify(quer.r) === JSON.stringify(befund.genau[0]),
      `Apfelschuss: Quer entsteht ein anderer Lauf als hoch: ${JSON.stringify({ quer, hoch: befund.genau[0] })}`);
    await seite.setViewportSize({ width: 420, height: 760 });
    await seite.waitForTimeout(150);

    // Der Zug: Aufsetzen startet, Zurückziehen zielt in die Gegenrichtung,
    // Loslassen schiesst; kaum gezogen oder abgebrochen schiesst nicht.
    const zug = await seite.evaluate(() => {
      const H = window.LernappApfelschuss, st = H.state, host = document.querySelector("#aps-stage");
      H.halte(7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      const weiter = (n) => { for (let i = 0; i < n; i += 1) H.takt(1 / 60); };
      const zeig = (art, x, y, typ = "touch") => (/up|cancel/.test(art) ? window : host).dispatchEvent(new PointerEvent(art, { pointerId: 5, pointerType: typ, clientX: x, clientY: y, bubbles: true }));
      const vor = st.phase;
      zeig("pointerdown", 200, 600);
      const los = st.phase;
      zeig("pointermove", 204, 604);
      zeig("pointerup", 204, 604);
      weiter(4);
      const kaum = st.S.abgeschossen;
      zeig("pointerdown", 200, 600);
      zeig("pointermove", 240, 690);
      weiter(4);
      const gespannt = { st: st.hand.st, w: Math.round(st.w * 180 / Math.PI) };
      zeig("pointerup", 240, 690);
      weiter(2);
      const b = st.S.bolzen[0], schuss = { n: st.S.abgeschossen, vx: b?.vx, vy: b?.vy, w: Math.round((b?.w || 0) * 180 / Math.PI) };
      weiter(20);
      zeig("pointerdown", 200, 600);
      zeig("pointermove", 200, 690);
      zeig("pointercancel", 200, 690);
      weiter(6);
      const abgebrochen = st.S.abgeschossen;
      // Mit der Maus genauso, halb gezogen: weniger Kraft.
      zeig("pointerdown", 100, 300, "mouse");
      zeig("pointermove", 70, 332, "mouse");
      zeig("pointerup", 70, 332, "mouse");
      weiter(2);
      const m = st.S.bolzen[st.S.bolzen.length - 1];
      return { vor, los, kaum, gespannt, schuss, abgebrochen, maus: { n: st.S.abgeschossen, w: Math.round((m?.w || 0) * 180 / Math.PI), st: m?.st }, rollt: window.scrollY };
    });
    await seite.waitForTimeout(500);
    const weg = await seite.evaluate(() => getComputedStyle(document.querySelector(".aps-prompt")).opacity);
    await seite.evaluate(() => { const H = window.LernappApfelschuss; H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); document.activeElement?.blur?.(); });
    const weiter = (n) => seite.evaluate((n) => { const H = window.LernappApfelschuss; for (let i = 0; i < n; i += 1) H.takt(1 / 60); return { phase: H.state.phase, w: Math.round(H.kern.winkelAus(H.state.hand.q) * 180 / Math.PI), st: H.state.hand.st, n: H.state.S.abgeschossen }; }, n);
    await seite.keyboard.down("ArrowRight");
    const rechts = await weiter(12);
    await seite.keyboard.up("ArrowRight");
    await seite.keyboard.down("ArrowLeft");
    const links = await weiter(40);
    await seite.keyboard.up("ArrowLeft");
    await seite.keyboard.down(" ");
    const spannt = await weiter(20);
    await seite.keyboard.up(" ");
    const geschossen = await weiter(2);
    pruefe(zug.vor === "bereit" && zug.los === "spiel" && zug.kaum === 0 && zug.gespannt.st === 15 && zug.gespannt.w === 114 && zug.schuss.n === 1 && zug.schuss.vx < 0 && zug.schuss.vy > 20 && zug.schuss.w === 114
      && zug.abgebrochen === 1 && zug.maus.n === 2 && zug.maus.w === 47 && zug.maus.st >= 7 && zug.maus.st <= 11 && zug.rollt === 0 && weg === "0",
      `Apfelschuss: Aufsetzen startet nicht, der Zug zielt nicht in die Gegenrichtung, kaum gezogen oder abgebrochen schiesst doch, oder der Satz bleibt stehen: ${JSON.stringify({ zug, weg })}`);
    pruefe(rechts.phase === "spiel" && rechts.w < 85 && links.w > rechts.w + 40 && spannt.st === 15 && spannt.n === 0 && geschossen.n === 1,
      `Apfelschuss: Die Pfeiltasten drehen nicht, oder die Leertaste spannt und schiesst nicht: ${JSON.stringify({ rechts, links, spannt, geschossen })}`);

    // Die Tafel: Zahl, Rechnung, Grund, Bolzen, Sekunden.
    await seite.evaluate(() => { window.__apsSpiel(7919, 6); });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForTimeout(1600);
    const tafel = await seite.evaluate(() => {
      const st = window.LernappApfelschuss.state, S = st.S;
      return {
        zahl: document.querySelector(".cm-result-score")?.textContent, label: document.querySelector(".cm-result-label")?.textContent || "", text: document.querySelector(".cm-result-detail")?.textContent || "",
        kasse: [...document.querySelectorAll(".cm-result-rechnung > span")].map((t) => t.textContent), phase: st.phase, punkte: st.punkte, aepfel: S.aepfel, mehr: S.mehr, gold: S.gold, schussPunkte: S.schussPunkte, bolzen: S.abgeschossen, s: Math.round(st.dauer / 1000),
      };
    });
    {
      const k = tafel.kasse, zahlen = k.filter((_, i) => i % 2).map((t) => Number(t.replace("+ ", "")));
      pruefe(tafel.phase === "ende" && tafel.zahl === String(tafel.punkte) && /Punkte/.test(tafel.label) && k[0] === `${tafel.aepfel} Äpfel` && k.includes("mehrere mit einem Bolzen") && k.includes("Der Schuss")
        && k[k.length - 2] === "zusammen" && zahlen.slice(0, -1).reduce((a, b) => a + b, 0) === tafel.punkte && zahlen[zahlen.length - 1] === tafel.punkte
        && tafel.text === `Ein Apfel ist gefallen · ${tafel.bolzen} Bolzen · ${tafel.s} s`,
        `Apfelschuss: Nach dem Ende steht keine Tafel mit Punkten, Rechnung, Grund, Bolzen und Sekunden: ${JSON.stringify(tafel)}`);
    }
    const ohneRegel = await klassenOhneRegel(seite);
    pruefe(ohneRegel.length === 0, `Apfelschuss: Klassen ohne Regel: ${ohneRegel.join(", ")}`);
    await kontext.close();
  }
  {
    // Ein eigener Lauf, angeschaut – zweimal: dieselbe Welt, jeder Schuss im
    // selben Schritt, dieselben Punkte zur selben Zeit, dieselben Klänge, und
    // am Schluss derselbe gefallene Apfel, dann die Tafel.
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.addInitScript(() => {
      if (sessionStorage.getItem("__aps")) return;
      sessionStorage.setItem("__aps", "1");
      localStorage.setItem("mini.name", "Armbrusterin");
    });
    await seite.goto(`${BASIS}/apfelschuss`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappApfelschuss?.view?.cssW > 0 && window.LernappApfelschuss.state.S, null, { timeout: 8000 });
    // Der Pilot schiesst bis in den dritten Abschnitt; dann fällt ein Apfel.
    const spur = await seite.evaluate(() => {
      const H = window.LernappApfelschuss, st = H.state, weg = [];
      if (window.ArcadeKlang) window.ArcadeKlang.protokoll.length = 0;
      H.autopilot({ saat: 5 });
      H.losGehts();
      for (let n = 0; n < 2e5 && !st.endet; n += 1) {
        if (st.autopilot && st.S.k >= 2 && st.S.ms > 14000) H.autopilot(false);
        H.takt(1 / 60);
        const S = st.S;
        if (!st.endet) weg.push([Math.round(S.ms), S.punkte, S.abgeschossen, S.dinge.length, S.bolzen.length ? S.bolzen[0].w : 0]);
      }
      return weg;
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForFunction(() => [...(window.__miniGeister?.keys?.() || [])].some((k) => k.startsWith("appleShot_")), null, { timeout: 4000 }).catch(() => {});
    const gespielt = await seite.evaluate(() => {
      const st = window.LernappApfelschuss.state;
      const kennung = localStorage.getItem("mini.id");
      const geist = window.__miniGeister?.get(`appleShot_${kennung}`) || null;
      let d = null;
      try { d = JSON.parse(geist?.bahn || "null"); } catch { d = null; }
      const lauf = window.LernappGeist.entpacke(geist?.bahn);
      const toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return {
        kennung, saat: d?.s ?? null, level: geist?.level || "", mitOrt: Boolean(lauf?.a && lauf?.b && lauf?.c), aus: lauf?.c ? lauf.c[lauf.c.length - 1] & 4 : -1,
        punkte: st.punkte, grund: st.grund, bolzen: st.S.abgeschossen, aepfel: st.S.aepfel, ms: st.dauer,
        sehne: toene.filter((t) => t === "apfelschuss.sehne").length, treffer: toene.filter((t) => t === "apfelschuss.treffer").length, boden: toene.filter((t) => t === "apfelschuss.boden").length,
        kurs: window.LernappApfelschuss.kursText(20),
      };
    });
    pruefe(gespielt.kennung && Number.isInteger(gespielt.saat) && gespielt.level === "a1" && gespielt.mitOrt && gespielt.aus === 4 && gespielt.bolzen >= 5 && gespielt.grund === "boden"
      && gespielt.sehne === gespielt.bolzen && gespielt.treffer === gespielt.aepfel && gespielt.boden === 1,
      `Apfelschuss: Der Lauf wird nicht mit Saat, Schüssen und Ende hinterlegt (oder es klingt nicht): ${JSON.stringify({ ...gespielt, kurs: undefined })}`);
    await seite.goto(`${BASIS}/apfelschuss?zuschauen=${gespielt.kennung}`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappApfelschuss?.state?.phase === "zuschauen", null, { timeout: 8000 }).catch(() => {});
    const kurs = await seite.evaluate(() => window.LernappApfelschuss.kursText(20));
    pruefe(kurs === gespielt.kurs && kurs.length > 2000, `Apfelschuss: Beim Zuschauen entsteht eine andere Welt:\n  gespielt ${gespielt.kurs.slice(0, 300)}\n  angeschaut ${kurs.slice(0, 300)}`);
    const beobachten = (leeren) => seite.evaluate((leeren) => {
      // Die Tafel zählt erst, wenn sie einmal weg war (beim zweiten Mal steht
      // die alte noch, bis «Nochmal» gedrückt ist).
      window.__schau = { aus: 0, tafel: 0, weg: [], zu: false };
      if (leeren && window.ArcadeKlang) window.ArcadeKlang.protokoll.length = 0;
      const st = window.LernappApfelschuss.state;
      const f = () => {
        const S = st.S;
        if (st.phase === "zuschauen" && !st.endet && S.ms > 100) window.__schau.weg.push([S.ms, S.punkte, S.abgeschossen, S.dinge.length, S.bolzen.length ? S.bolzen[0].w : 0]);
        if (!window.__schau.aus && st.endet) window.__schau.aus = performance.now();
        const offen = Boolean(document.querySelector(".gz-tafel:not([hidden])"));
        if (!offen) window.__schau.zu = true;
        if (!window.__schau.tafel && window.__schau.zu && offen) window.__schau.tafel = performance.now();
        if (!window.__schau.tafel) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    }, leeren);
    const ansehen = () => seite.evaluate(() => {
      const st = window.LernappApfelschuss.state;
      const toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return {
        phase: st.phase, punkte: st.punkte, grund: st.grund, endet: st.endet > 0, ms: st.dauer, tafel: Boolean(document.querySelector(".gz-tafel:not([hidden]) .gz-nochmal")),
        bolzen: st.S.abgeschossen, aepfel: st.S.aepfel, sehne: toene.filter((t) => t === "apfelschuss.sehne").length, treffer: toene.filter((t) => t === "apfelschuss.treffer").length, boden: toene.filter((t) => t === "apfelschuss.boden").length,
        vorTafel: Math.round((window.__schau.tafel || performance.now()) - window.__schau.aus), weg: window.__schau.weg,
      };
    });
    const damals = new Map(spur.map((p) => [p[0], JSON.stringify(p.slice(1))]));
    const vergleich = (weg) => {
      const gleich = weg.filter((q) => damals.has(q[0]));
      return { proben: weg.length, gleich: gleich.length, anders: gleich.filter((q) => JSON.stringify(q.slice(1)) !== damals.get(q[0])).length };
    };
    await beobachten(false);
    // Beim Zuschauen schiesst der Finger nicht.
    await seite.mouse.move(200, 400);
    await seite.mouse.down();
    await seite.mouse.move(200, 500);
    await seite.mouse.up();
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const erstes = await ansehen();
    await beobachten(true);
    await seite.click(".gz-nochmal").catch(() => {});
    await seite.waitForFunction(() => window.LernappApfelschuss.state.phase === "zuschauen" && !window.LernappApfelschuss.state.endet, null, { timeout: 4000 }).catch(() => {});
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const zweites = await ansehen();
    [["erste", erstes], ["zweite", zweites]].forEach(([wie, a]) => {
      const neben = vergleich(a.weg);
      pruefe(a.phase === "zuschauen" && a.tafel && a.endet && a.punkte === gespielt.punkte && a.grund === gespielt.grund && a.bolzen === gespielt.bolzen && a.aepfel === gespielt.aepfel && a.ms === gespielt.ms,
        `Apfelschuss: Beim ${wie}n Zuschauen geschieht nicht dasselbe wie gespielt: ${JSON.stringify({ gespielt: { ...gespielt, kurs: undefined }, angeschaut: { ...a, weg: undefined } })}`);
      pruefe(a.sehne === gespielt.bolzen && a.treffer === gespielt.aepfel && a.boden === 1 && a.vorTafel >= 700 && neben.gleich > 150 && neben.anders === 0,
        `Apfelschuss: Beim ${wie}n Zuschauen fehlen Klänge oder das Ende vor der Tafel, oder Äpfel und Bolzen sind nicht dort, wo sie waren: ${JSON.stringify({ ...a, weg: undefined, neben })}`);
    });
    await kontext.close();
  }
