// Boxbude: der Abschnitt aus scripts/check-spiele.mjs. Er läuft nicht für sich,
// sondern nur dort, zwischen den anderen Abschnitten (er braucht browser, pruefe …).

  // --- 4g103. Boxbude: Wegwischen von der Faust, die leuchtet – dann steht er offen ----
  // Jahrmarkt um 1900, aus den eigenen Augen: Sieben Gegner kündigen jeden
  // Schlag an. Wer zur richtigen Seite ausweicht (oder duckt), findet sie
  // offen und schlägt zu – ein Treffer ein Punkt, im letzten Moment zwei,
  // ein K. o. zehn. Wer in die Deckung hämmert, ist nach Sekunden k. o. Der
  // Pilot schlägt in zwölf Welten alle sieben; dieselbe Saat gibt denselben
  // Kampf – hoch wie quer, mit und ohne WebGL.
  {
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.goto(`${BASIS}/boxbude`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappBoxbude?.view?.cssW > 0 && window.LernappBoxbude.state.S, null, { timeout: 15000 });
    const satz = await seite.evaluate(() => document.querySelector(".box-prompt")?.textContent || "");
    const befund = await seite.evaluate(() => {
      const H = window.LernappBoxbude, { K, kern, state: st } = H;
      const rund = (v, n = 100) => Math.round(v * n) / n;
      // Der Pilot im Spiel selbst – Bild für Bild, wie am Gerät – bis zur
      // Spielzeit bis (ms); dann rührt sich niemand mehr.
      const spiel = (saat, bis) => {
        H.halte(saat);
        document.querySelector(".cm-bar-left .cm-icon-again").click();
        H.autopilot(true);
        H.losGehts();
        for (let n = 0; n < 1e5 && !st.endet; n += 1) { if (st.autopilot && st.S.ms >= bis) H.autopilot(false); H.takt(1 / 60); }
        H.autopilot(false);
        const S = st.S;
        return { punkte: st.punkte, treffer: S.treffer, gold: S.gold, kos: S.kos, nr: S.nr, schaden: S.schaden, grund: S.grund, tick: S.tick };
      };
      const genau = [1, 2, 3].map((i) => spiel(i * 7919, 45000));
      const nochmal = spiel(7919, 45000);

      // Am Kern: zwölf Welten, ohne Bild. spieler(S) sagt vor jedem Schritt,
      // was er drückt.
      const saaten = Array.from({ length: 12 }, (_, i) => (i + 1) * 104729);
      const lauf = (saat, spieler, bis = 150000) => {
        const S = kern.neuerLauf(saat);
        while (!S.over && S.ms < bis) { const c = spieler(S); if (c) kern.eingabe(S, c); kern.schritt(S); }
        return S;
      };
      const pilot = saaten.map((s) => lauf(s, (S) => kern.pilot(S), 100000));
      const alle = (f) => { const l = saaten.map((s) => lauf(s, f)); return { ms: Math.max(...l.map((S) => S.ms)), punkte: Math.max(...l.map((S) => S.punkte)) }; };
      const dumm = { nichts: alle(() => 0), rechts: alle((S) => (S.tick % 45 ? 0 : 4)), haemmer: [99, 154, 198, 253, 400].map((ms) => { const T = Math.round(ms / K.TAKT_MS); return alle((S) => (S.tick % T ? 0 : 1 + (Math.round(S.tick / T) % 2))); }), einzeln: alle((S) => (S.tick % 100 ? 0 : 2)) };
      const mitte = (l) => l.map((S) => S.ms).sort((a, b) => a - b)[Math.floor(l.length / 2)];
      const grenze = mitte(saaten.map((s) => lauf(s, (S) => kern.pilot(S), 420000)));

      // Die Reihe: erst alle sieben nacheinander, dann gemischt, nie zweimal
      // derselbe; jeder Schlag angekündigt, die Zeichen werden kürzer.
      const reihe = saaten.map((s) => Array.from({ length: 21 }, (_, nr) => kern.gegnerBauen(s, nr).art).join(""));
      const zeichen = (nr) => { let klein = 9; for (const s of saaten) { const G = kern.gegnerBauen(s, nr); for (let i = 0; i < 4; i += 1) for (const b of kern.angriffBauen(s, G, i).schlaege) if (!b.finte) klein = Math.min(klein, (b.z + b.f) * K.TAKT_MS / 1000); } return rund(klein); };
      const vorwarnung = [0, 1, 2, 3, 4, 5, 6, 10, 14, 20].map(zeichen);
      const erste = kern.angriffBauen(saaten[0], kern.gegnerBauen(saaten[0], 0), 0).schlaege[0];
      // Jeder hat seine Eigenheit.
      const arten = (nr, i) => saaten.map((s) => kern.angriffBauen(s, kern.gegnerBauen(s, nr), i).schlaege);
      const eigen = {
        b: arten(0, 0).every((l) => l.length === 1 && l[0].typ !== 0 && l[0].eigen > 30),
        m: arten(1, 0).every((l) => l.length === 2 && l[0].typ === -l[1].typ),
        t: arten(2, 0).every((l) => l.length === 2 && l[0].finte && !l[1].finte),
        k: arten(3, 0).every((l) => l.length === 1 && l[0].typ === 0),
        h: arten(4, 0).every((l) => l.length === 1 && l[0].typ === 2),
        f: arten(5, 0).every((l) => l.length === 3),
        a: arten(6, 0).every((l) => l.length >= 4 && l.at(-1).z < l[0].z),
      };

      // Ein Schlag, sechs Antworten: Nur die richtige geht vorbei.
      const stelle = (typ, code, vor = 15) => {
        const S = kern.neuerLauf(7919);
        while (S.phase !== "zeichen") kern.schritt(S);
        S.B = { ...S.B, typ };
        while (S.phase !== "flug") kern.schritt(S);
        while (S.bis - S.tick > vor && S.phase === "flug") kern.schritt(S);
        if (code) kern.eingabe(S, code);
        while (S.phase === "flug" || S.phase === "zeichen") kern.schritt(S);
        return S.phase === "offen" ? 1 : 0;
      };
      const antwort = [-1, 1, 0, 2].map((t) => [0, 3, 4, 5].map((c) => stelle(t, c)).join(""));
      // Offen: ein Treffer 1, in den letzten Schritten 2; davor nur Deckung.
      const offen = () => { const S = kern.neuerLauf(7919); while (S.phase !== "offen") { const c = kern.pilot(S); if (c) kern.eingabe(S, c); kern.schritt(S); } while (S.aus && S.tick - S.aus.t0 < K.KETTE) kern.schritt(S); return S; };
      const A = offen(); kern.eingabe(A, 1); const t0 = A.tick; while (!A.treffer && A.tick < t0 + 30) kern.schritt(A);
      const B = offen(); while (B.bis - B.tick > 14) kern.schritt(B); kern.eingabe(B, 2); while (!B.treffer && B.phase === "offen") kern.schritt(B);
      const C = kern.neuerLauf(7919); while (C.phase !== "pause") kern.schritt(C); kern.eingabe(C, 1); for (let i = 0; i < 12; i += 1) kern.schritt(C);
      const schlag = { faust: (A.tick - t0) * K.TAKT_MS, normal: A.punkte, gold: B.punkte, zu: [C.punkte, C.deckung, C.hastig] };
      // Aus einem Tipp wird ein Wischen: Die Faust kommt nicht an.
      const D = kern.neuerLauf(7919); while (D.phase !== "pause") kern.schritt(D); kern.eingabe(D, 1); for (let i = 0; i < 5; i += 1) kern.schritt(D); kern.eingabe(D, 7); for (let i = 0; i < 12; i += 1) kern.schritt(D);
      schlag.zurueck = [D.deckung, D.aus?.r ?? 9];
      return { genau, nochmal, pilot: { kos: Math.min(...pilot.map((S) => S.kos)), schaden: Math.max(...pilot.map((S) => S.schaden)), lebt: pilot.every((S) => !S.over), punkte: Math.min(...pilot.map((S) => S.punkte)) }, grenze, dumm, reihe, vorwarnung, erste: rund((erste.eigen + erste.z + erste.f) * K.TAKT_MS / 1000), eigen, antwort, schlag };
    });
    pruefe(/leuchtet/i.test(satz) && /wische/.test(satz) && /tippe/.test(satz) && satz.length < 120, `Boxbude: Der Satz vor dem Start erklärt nicht, wie man boxt: «${satz}»`);
    pruefe(befund.genau.every((r) => r.tick * 11 >= 45000 && r.kos >= 2 && r.punkte === r.treffer + r.gold + r.kos * 10 && r.schaden === 3 && /^[bmtkhfa]$/.test(r.grund))
      && new Set(befund.genau.map((r) => JSON.stringify(r))).size === 3,
      `Boxbude: Der Pilot kommt nicht in jeder Welt über 45 Sekunden mit zwei K. o., oder die Welten gleichen sich: ${JSON.stringify(befund.genau)}`);
    pruefe(JSON.stringify(befund.nochmal) === JSON.stringify(befund.genau[0]), `Boxbude: Dieselbe Saat gibt nicht denselben Kampf: ${JSON.stringify([befund.genau[0], befund.nochmal])}`);
    pruefe(befund.pilot.lebt && befund.pilot.kos >= 6 && befund.pilot.punkte >= 130 && befund.grenze > 120000 && befund.grenze < 330000,
      `Boxbude: Der Pilot schlägt in zwölf Welten nicht in 100 Sekunden sechs Gegner, oder er kommt nie an seine Grenze: ${JSON.stringify([befund.pilot, befund.grenze])}`);
    pruefe(befund.dumm.nichts.ms < 13000 && befund.dumm.nichts.punkte === 0 && befund.dumm.rechts.ms < 40000 && befund.dumm.rechts.punkte === 0 && befund.dumm.einzeln.punkte === 0
      && befund.dumm.haemmer.every((h) => h.ms < 12000 && h.punkte === 0),
      `Boxbude: Nichts tun, immer nach rechts oder Hämmern reicht zu weit: ${JSON.stringify(befund.dumm)}`);
    pruefe(befund.reihe.every((r) => r.startsWith("bmtkhfa") && !/(.)\1/.test(r) && [7, 14].every((k) => new Set(r.slice(k, k + 7)).size === 7)) && new Set(befund.reihe).size === 12 && Object.values(befund.eigen).every(Boolean),
      `Boxbude: Die sieben kommen nicht erst der Reihe nach und dann gemischt, oder einem fehlt seine Eigenheit: ${JSON.stringify([befund.reihe, befund.eigen])}`);
    pruefe(befund.erste >= 1.4 && befund.vorwarnung[0] >= 0.7 && befund.vorwarnung[9] <= 0.42 && befund.vorwarnung[9] >= 0.2 && befund.vorwarnung[7] < befund.vorwarnung[0],
      `Boxbude: Der erste Schlag kommt ohne genug Vorwarnung, oder die Zeichen werden nicht kürzer: ${JSON.stringify([befund.erste, befund.vorwarnung])}`);
    // Antworten der Reihe nach: nichts, links, rechts, ducken.
    pruefe(befund.antwort.join(" ") === "0010 0100 0001 0110", `Boxbude: Ausweichen und Ducken gehen nicht genau an den richtigen Schlägen vorbei: ${JSON.stringify(befund.antwort)}`);
    const h = befund.schlag;
    pruefe(h.faust <= 100 && h.normal === 1 && h.gold === 2 && h.zu.join() === "0,1,true" && h.zurueck.join() === "0,1",
      `Boxbude: Ein Treffer zählt nicht 1, im letzten Moment 2, in die Deckung 0 – oder ein Tipp, der ein Wischen wird, schlägt trotzdem: ${JSON.stringify(h)}`);

    // Quer dieselbe Welt, derselbe Kampf.
    await seite.setViewportSize({ width: 1180, height: 700 });
    await seite.waitForTimeout(300);
    const quer = await seite.evaluate(() => {
      const H = window.LernappBoxbude, st = H.state;
      H.halte(7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot(true);
      H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) { if (st.autopilot && st.S.ms >= 45000) H.autopilot(false); H.takt(1 / 60); }
      H.autopilot(false);
      return { tick: st.S.tick, punkte: st.punkte, grund: st.S.grund, breit: H.view.cssW, hoch: H.view.hoch };
    });
    pruefe(quer.breit > 1000 && !quer.hoch && quer.tick === befund.genau[0].tick && quer.punkte === befund.genau[0].punkte && quer.grund === befund.genau[0].grund,
      `Boxbude: Quer entsteht ein anderer Kampf als hoch: ${JSON.stringify([quer, befund.genau[0]])}`);
    await seite.setViewportSize({ width: 420, height: 760 });
    await seite.waitForTimeout(300);

    // Finger, Maus und Tasten: Der erste Druck startet nur. Danach schlägt ein
    // Tipp mit der Faust seiner Seite, ein Wischen weicht aus, nach unten
    // duckt es – und eine gehaltene Taste zählt einmal.
    const eingaben = await seite.evaluate(() => {
      const H = window.LernappBoxbude, st = H.state, host = document.querySelector("#box-stage");
      const zeig = (art, x, y, id, wo = host) => wo.dispatchEvent(new PointerEvent(art, { pointerId: id, pointerType: id === 1 ? "mouse" : "touch", button: art === "pointermove" ? -1 : 0, clientX: x, clientY: y, bubbles: true }));
      const taste = (key, repeat = false) => document.dispatchEvent(new KeyboardEvent("keydown", { key, repeat, bubbles: true, cancelable: true }));
      const neu = (los) => {
        H.halte(7919);
        document.querySelector(".cm-bar-left .cm-icon-again").click();
        document.activeElement?.blur?.();
        los();
        const r = [st.phase, st.S.faust, st.S.schlange.length].join();
        for (let n = 0; n < 400 && st.S.phase !== "pause"; n += 1) H.takt(1 / 90);
        return r;
      };
      // Was der Kern nach einer Geste als Nächstes tut: s-1, s1 Schlag; w-1, w1, w0 weichen.
      const nach = (tun, bilder = 6) => {
        st.S.faust = null; st.S.aus = null; st.S.starr = 0; st.S.prall = 0; st.S.letzte.t0 = -999; st.S.schlange.length = 0; st.S.warte = null;
        tun();
        let r = "";
        for (let i = 0; i < bilder; i += 1) { H.takt(1 / 90); if (st.S.aus) r = `w${st.S.aus.r}`; else if (st.S.faust) r = `s${st.S.faust.seite}`; }
        for (const id of [1, 5]) zeig("pointerup", 200, 400, id, window);
        return r;
      };
      const wisch = (id, dx, dy) => () => { zeig("pointerdown", 210, 420, id); zeig("pointermove", 210 + dx, 420 + dy, id, window); };
      const l = {};
      for (const [name, id] of [["finger", 5], ["maus", 1]]) {
        const start = neu(() => zeig("pointerdown", 210, 420, id));
        zeig("pointerup", 210, 420, id, window);
        l[name] = [start, nach(() => { zeig("pointerdown", 90, 500, id); zeig("pointerup", 90, 500, id, window); }), nach(() => zeig("pointerdown", 330, 500, id), 9), nach(wisch(id, -24, 5)), nach(wisch(id, 24, -5)), nach(wisch(id, 4, 26))].join(" ");
      }
      const t0 = neu(() => taste("ArrowDown"));
      l.tasten = [t0, ...["a", "d", "ArrowLeft", "ArrowRight", "ArrowDown", "f", "j"].map((k) => nach(() => taste(k)))].join(" ");
      l.gehalten = nach(() => { taste("a", true); taste("ArrowLeft", true); });
      l.rollt = window.scrollY;
      return l;
    });
    // Der Satz blendet aus (auf einer trägen Maschine mit Verspätung).
    const weg = await seite.waitForFunction(() => getComputedStyle(document.querySelector(".box-prompt")).opacity === "0", null, { timeout: 8000 }).then(() => "0").catch(() => "sichtbar");
    pruefe(eingaben.finger === "spiel,,0 s-1 s1 w-1 w1 w0" && eingaben.maus === eingaben.finger && eingaben.tasten === "spiel,,0 s-1 s1 w-1 w1 w0 s-1 s1" && eingaben.gehalten === "" && eingaben.rollt === 0 && weg === "0",
      `Boxbude: Finger, Maus oder Tasten starten nicht, schlagen oder weichen nicht wie gewischt: ${JSON.stringify([eingaben, weg])}`);

    // Nach zwei K. o. rührt er sich nicht mehr: Die Tafel mit der Rechnung.
    await seite.evaluate(() => {
      const H = window.LernappBoxbude, st = H.state;
      H.halte(7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot(true);
      H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) { if (st.autopilot && st.S.kos >= 2) H.autopilot(false); H.takt(1 / 60); }
      H.autopilot(false);
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 15000 }).catch(() => {});
    await seite.waitForTimeout(1600);
    const tafel = await seite.evaluate(() => {
      const st = window.LernappBoxbude.state, S = st.S;
      return { zahl: document.querySelector(".cm-result-score")?.textContent, label: document.querySelector(".cm-result-label")?.textContent || "", text: document.querySelector(".cm-result-detail")?.textContent || "",
        kasse: [...document.querySelectorAll(".cm-result-rechnung > span")].map((t) => t.textContent), phase: st.phase, punkte: st.punkte, treffer: S.treffer, gold: S.gold };
    });
    const kasse = tafel.kasse;
    pruefe(tafel.phase === "ende" && tafel.zahl === String(tafel.punkte) && /Punkte/.test(tafel.label) && kasse.length === 8
      && kasse[0] === `${tafel.treffer} Treffer` && kasse[1] === String(tafel.treffer) && kasse[2] === `${tafel.gold} im letzten Moment` && kasse[3] === `+ ${tafel.gold}`
      && kasse[4] === "2 K. o. × 10" && kasse[5] === "+ 20" && kasse[7] === String(tafel.punkte) && tafel.treffer + tafel.gold + 20 === tafel.punkte
      && /^K\. o\. gegen (den|das) [A-ZÄÖÜ][a-zäöüA-Z-]+ · \d+ Sekunden$/.test(tafel.text),
      `Boxbude: Nach dem Ende steht keine Tafel mit Treffern, letztem Moment, K. o. × 10 = zusammen, Grund und Sekunden: ${JSON.stringify(tafel)}`);
    const ohneRegel = await klassenOhneRegel(seite);
    pruefe(ohneRegel.length === 0, `Boxbude: Klassen ohne Regel: ${ohneRegel.join(", ")}`);
    await kontext.close();
  }
  {
    // Ohne WebGL malt der Prozessor: dieselbe leuchtende Faust, derselbe Kampf.
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.goto(`${BASIS}/boxbude?ohnegl`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappBoxbude?.view?.cssW > 0 && window.LernappBoxbude.state.S, null, { timeout: 15000 });
    const flach = await seite.evaluate(() => {
      const H = window.LernappBoxbude, st = H.state;
      window.requestAnimationFrame = () => 0;
      H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); H.losGehts();
      const bunt = () => { H.zeichnen(); const c = document.querySelector(".box-canvas"), d = c.getContext("2d").getImageData(0, 0, c.width, Math.round(c.height * 0.6)).data; let n = 0; for (let k = 0; k < d.length; k += 4) if (d[k] > 150 && d[k + 1] < 105 && d[k + 2] < 50) n += 1; return n / (d.length / 4); };
      while (st.S.phase !== "pause") H.takt(1 / 60);
      H.takt(0.2); const vorher = bunt();
      while (st.S.phase !== "zeichen") H.takt(1 / 60);
      for (let i = 0; i < 12; i += 1) H.takt(1 / 60);
      return { gl: Boolean(H.gfx.ok), vorher, leuchtet: bunt() };
    });
    pruefe(!flach.gl && flach.leuchtet > flach.vorher + 0.012, `Boxbude: Ohne WebGL fehlt das Bild, oder die Faust leuchtet nicht auf: ${JSON.stringify(flach)}`);
    await kontext.close();
  }
  {
    // Ein eigener Kampf, angeschaut – zweimal: Aufgezeichnet sind nur die Saat
    // und die Eingaben, drei Schritte je Probe; daraus entsteht derselbe Kampf
    // Schritt für Schritt neu, mit denselben Treffern, demselben Klang und
    // demselben Ende.
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.addInitScript(() => {
      if (sessionStorage.getItem("__boxbude")) return;
      sessionStorage.setItem("__boxbude", "1");
      localStorage.setItem("mini.name", "Preisboxerin");
    });
    await seite.goto(`${BASIS}/boxbude`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappBoxbude?.view?.cssW > 0 && window.LernappBoxbude.state.S, null, { timeout: 15000 });
    // Zehn Sekunden gut geboxt, dazwischen zweimal in die Deckung und einmal
    // aus dem Tipp heraus gewischt, dann nichts mehr.
    const spur = await seite.evaluate(() => {
      const H = window.LernappBoxbude, st = H.state, l = [];
      H.losGehts();
      let leer = 0, um = 0;
      for (let n = 0; n < 1e5 && !st.endet; n += 1) {
        const S = st.S;
        if (S.ms < 10000) {
          const c = H.kern.pilot(S, { vor: 14 + (n % 4) * 3 });
          if (c) H.kern.eingabe(S, c);
          else if (leer < 2 && S.treffer >= 2 + leer * 2 && S.phase === "pause" && !S.faust) { leer += 1; H.kern.eingabe(S, 1); um = 4; } else if (um && (um -= 1) === 1 && leer === 2) H.kern.eingabe(S, 6);
        }
        H.takt(1 / 60);
        if (!st.endet) l.push([S.tick, S.punkte, S.treffer, S.schaden, S.phase]);
      }
      return l;
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 15000 }).catch(() => {});
    await seite.waitForFunction(() => [...(window.__miniGeister?.keys?.() || [])].some((k) => k.startsWith("boxingBooth_")), null, { timeout: 6000 }).catch(() => {});
    const gespielt = await seite.evaluate(() => {
      const st = window.LernappBoxbude.state, S = st.S, kennung = localStorage.getItem("mini.id");
      const geist = window.__miniGeister?.get(`boxingBooth_${kennung}`) || null;
      let d = null;
      try { d = JSON.parse(geist?.bahn || "null"); } catch { d = null; }
      const lauf = window.LernappGeist.entpacke(geist?.bahn), toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return { kennung, saat: d?.s ?? null, level: geist?.level || "", mitEingabe: Boolean(lauf?.a && lauf?.b && lauf?.c), aus: lauf?.c ? Math.floor(lauf.c[lauf.c.length - 1] / 729) : -1,
        punkte: st.punkte, grund: st.grund, treffer: S.treffer, deckung: S.deckung, tick: S.tick,
        wumms: toene.filter((t) => t === "boxbude.wumms").length, leder: toene.filter((t) => t === "boxbude.deckung").length, kurs: window.LernappBoxbude.kursText(30) };
    });
    pruefe(gespielt.kennung && Number.isInteger(gespielt.saat) && gespielt.level === "b1" && gespielt.mitEingabe && gespielt.aus === 1
      && gespielt.treffer >= 4 && gespielt.deckung >= 1 && gespielt.grund !== "" && gespielt.wumms === 3 && gespielt.leder === gespielt.deckung,
      `Boxbude: Der Kampf wird nicht mit Saat, Eingaben und Ende hinterlegt (oder es klingt nicht): ${JSON.stringify({ ...gespielt, kurs: undefined })}`);
    await seite.goto(`${BASIS}/boxbude?zuschauen=${gespielt.kennung}`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappBoxbude?.state?.phase === "zuschauen", null, { timeout: 15000 }).catch(() => {});
    const kurs = await seite.evaluate(() => window.LernappBoxbude.kursText(30));
    pruefe(kurs === gespielt.kurs && kurs.split(" ").length === 30, `Boxbude: Beim Zuschauen kommen andere Schläge:\n  gespielt ${gespielt.kurs.slice(0, 300)}\n  angeschaut ${kurs.slice(0, 300)}`);
    const beobachten = (leeren) => seite.evaluate((leeren) => {
      window.__schau = { aus: 0, tafel: 0, weg: [], zu: false };
      if (leeren && window.ArcadeKlang) window.ArcadeKlang.protokoll.length = 0;
      const st = window.LernappBoxbude.state;
      const f = () => {
        if (st.phase === "zuschauen" && !st.endet && st.S.tick > 9) window.__schau.weg.push([st.S.tick, st.S.punkte, st.S.treffer, st.S.schaden, st.S.phase]);
        if (!window.__schau.aus && st.endet) window.__schau.aus = performance.now();
        const offen = Boolean(document.querySelector(".gz-tafel:not([hidden])"));
        if (!offen) window.__schau.zu = true;
        if (!window.__schau.tafel && window.__schau.zu && offen) window.__schau.tafel = performance.now();
        if (!window.__schau.tafel) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    }, leeren);
    const ansehen = () => seite.evaluate(() => {
      const st = window.LernappBoxbude.state, toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return { phase: st.phase, punkte: st.punkte, grund: st.grund, endet: st.endet > 0, tafel: Boolean(document.querySelector(".gz-tafel:not([hidden]) .gz-nochmal")), treffer: st.S.treffer, deckung: st.S.deckung, tick: st.S.tick,
        wumms: toene.filter((t) => t === "boxbude.wumms").length, vorTafel: Math.round((window.__schau.tafel || performance.now()) - window.__schau.aus), weg: window.__schau.weg };
    });
    const damals = new Map(spur.map((p) => [p[0], p]));
    const vergleich = (l) => { const beide = l.filter((q) => damals.has(q[0])); return { proben: l.length, gleich: beide.length, anders: beide.filter((q) => q.some((v, i) => v !== damals.get(q[0])[i])).length }; };
    await beobachten(false);
    // Beim Zuschauen boxt der Finger nicht mit.
    await seite.mouse.click(100, 500);
    await seite.keyboard.press("ArrowRight");
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 120000 }).catch(() => {});
    const erstes = await ansehen();
    await beobachten(true);
    await seite.click(".gz-nochmal").catch(() => {});
    await seite.waitForFunction(() => window.LernappBoxbude.state.phase === "zuschauen" && !window.LernappBoxbude.state.endet, null, { timeout: 6000 }).catch(() => {});
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 120000 }).catch(() => {});
    const zweites = await ansehen();
    [["erste", erstes], ["zweite", zweites]].forEach(([wie, a]) => {
      const neben = vergleich(a.weg);
      pruefe(a.phase === "zuschauen" && a.tafel && a.endet && ["punkte", "grund", "treffer", "deckung", "tick"].every((w) => a[w] === gespielt[w]),
        `Boxbude: Beim ${wie}n Zuschauen geschieht nicht dasselbe wie gespielt: ${JSON.stringify({ gespielt: { ...gespielt, kurs: undefined }, angeschaut: { ...a, weg: undefined } })}`);
      pruefe(a.wumms === 3 && a.vorTafel >= 700 && neben.gleich > 20 && neben.anders === 0,
        `Boxbude: Beim ${wie}n Zuschauen fehlt der Klang oder das Ende vor der Tafel, oder ein Schlag fällt in einen anderen Schritt: ${JSON.stringify({ ...a, weg: undefined, neben })}`);
    });
    await kontext.close();
  }
