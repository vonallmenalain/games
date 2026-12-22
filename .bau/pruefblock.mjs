  // --- 4g95. Rösselsprung: Springen wie im Schach, hinten bricht das Brett weg ----
  // Ein Marmorpferd auf einem endlosen Schachbrett über den Wolken. Ein Tipp
  // auf ein leuchtendes Feld, und es springt wie der Springer im Schach. Wer
  // auf einem bedrohten Feld landet, wird geschlagen; wer auf einer ungedeckten
  // Figur landet, schlägt sie (Schachwert); mit dem König (20) zerfällt sein
  // Heer. Hinten bricht das Brett weg, immer schneller. Der Pilot kommt in
  // vier Welten über Reihe 150, dieselbe Saat gibt denselben Lauf, hoch wie
  // quer; der gebaute Weg ist überall ein Rösselsprung und nie bedroht; das
  // Neue steht an fester Stelle; wer nichts tut oder wild tippt, kommt nicht
  // weit.
  {
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.goto(`${BASIS}/roesselsprung`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappRoesselsprung?.view?.cssW > 0 && window.LernappRoesselsprung.state.S, null, { timeout: 15000 });
    const satz = await seite.evaluate(() => document.querySelector(".rsp-prompt")?.textContent || "");
    const befund = await seite.evaluate(() => {
      const H = window.LernappRoesselsprung;
      const { K, kern } = H;
      const st = H.state;
      const neu = () => { document.querySelector(".cm-bar-left .cm-icon-again").click(); };
      // Der Pilot im Spiel selbst, Bild für Bild; ab Reihe 150 steht er still,
      // bis das Brett unter ihm bricht.
      const spiel = (saat) => {
        H.halte(saat);
        neu();
        H.autopilot(true);
        H.losGehts();
        for (let n = 0; n < 2e5 && !st.endet; n += 1) {
          if (st.autopilot && st.S.hoch >= 150) H.autopilot(false);
          H.takt(1 / 60);
        }
        const S = st.S;
        return { hoch: S.hoch, punkte: st.punkte, beute: S.beute, koenige: S.geschlagen.k, spruenge: S.spruenge, grund: st.grund, tick: S.tick };
      };
      const genau = [1, 2, 3, 4].map((i) => spiel(i * 7919));
      const nochmal = spiel(7919);
      H.autopilot(false);

      const wuerfel = (saat) => kern.wuerfel(saat);
      const welt = (saat, bis = 0) => { const W = kern.neueWelt(wuerfel(saat)); while (W.ab[W.gebaut - 1].r1 < bis) kern.weltBis(W, W.ab[W.gebaut - 1].r1); return W; };
      const welten = Array.from({ length: 10 }, (_, i) => welt((i + 1) * 104729, 330));
      const plan = welten[0].ab.slice(0, 14).map((A) => A.art).join(" ");
      const gleicherPlan = welten.every((W) => W.ab.slice(0, 14).map((A) => `${A.art}${A.r0}`).join() === welten[0].ab.slice(0, 14).map((A) => `${A.art}${A.r0}`).join());
      const fehler = { schritt: 0, loch: 0, bedroht: 0, bauern: 0, laeufer: 0, turm: 0, frueh: 0, koenig: 0, zug: 0, saeule: 0 };
      welten.forEach((W) => {
        const S = kern.neuerLauf(W);
        for (let i = 1; i < W.weg.length && W.weg[i].r < 300; i += 1) {
          const a = W.weg[i - 1], b = W.weg[i];
          if (!kern.SPRUENGE.some(([c, r]) => a.c + c === b.c && a.r + r === b.r)) fehler.schritt += 1;
          if (kern.feldAt(W, b.c, b.r) !== kern.FELD) fehler.loch += 1;
          if (kern.bedroher(S, b.c, b.r)) fehler.bedroht += 1;
        }
        const arten = (s) => [...new Set(W.figuren.filter((f) => f.s === s).map((f) => f.art))].sort().join("");
        if (arten(0) !== "" || arten(1) !== "b") fehler.bauern += 1;
        if (!/^b?l$/.test(arten(2))) fehler.laeufer += 1;
        if (!/^b?t$/.test(arten(3))) fehler.turm += 1;
        if (W.figuren.some((f) => (f.art === "s" && f.s < 6) || (f.art === "d" && f.s < 8) || (f.art === "k" && f.s < 9))) fehler.frueh += 1;
        if (W.figuren.filter((f) => f.s === 9 && f.art === "k").length !== 1) fehler.koenig += 1;
        if (W.figuren.some((f) => f.zieht && f.s < 12)) fehler.zug += 1;
        for (let r = 0; r < W.ab[10].r0; r += 1) if (W.reihen.get(r).feld.includes(kern.SAEULE)) fehler.saeule += 1;
      });
      const mittel = (l) => l.reduce((a, b) => a + b, 0) / l.length;
      // Wie viele der Sprünge neben den Weg vorwärts bedroht sind: früh, später.
      const falle = (von, bis) => {
        let alle = 0, zu = 0;
        welten.forEach((W) => {
          const S = kern.neuerLauf(W);
          W.weg.filter((p) => p.r >= von && p.r < bis).forEach((p) => kern.SPRUENGE.slice(0, 4).forEach(([dc, dr]) => {
            const c = p.c + dc, r = p.r + dr;
            if (kern.feldAt(W, c, r) !== kern.FELD || W.reihen.get(r).weg[c]) return;
            alle += 1;
            if (!kern.sicher(S, c, r)) zu += 1;
          }));
        });
        return Math.round((zu / alle) * 100) / 100;
      };
      const kurve = { tempo: [0, 40, 86, 150, 300, 600].map((h) => Math.round(kern.tempo(h) * 100) / 100), falle: [falle(6, 38), falle(180, 300)], figuren: [mittel(welten.map((W) => W.figuren.filter((f) => f.r0 < 40).length)), mittel(welten.map((W) => W.figuren.filter((f) => f.r0 >= 200 && f.r0 < 240).length))] };

      // Die Regeln am Kern: ein leeres Brett, darauf einzelne Figuren.
      const leer = () => {
        const S = kern.neuerLauf(welt(7, 60));
        S.W.figuren.length = 0;
        for (const R of S.W.reihen.values()) { R.feld.fill(kern.FELD); R.fig.fill(null); }
        return S;
      };
      const setze = (S, art, c, r, mehr = {}) => { const f = { art, c, r, c0: c, r0: r, c1: c, r1: r, zieht: false, T: 0, off: 0, neu: false, weg: false, seit: -1e9, auf: -1, id: S.W.figuren.length, ...mehr }; S.W.figuren.push(f); S.W.reihen.get(r).fig[c] = f; return f; };
      const lauf = (S, ms) => { for (let i = 0; i < ms / K.TAKT_MS && !S.aus; i += 1) kern.schritt(S); return S; };
      // Von (3, 0) nach links vorn: (2, 2).
      const probe = (bau) => { const S = leer(); bau(S); kern.eingabe(S, 0); lauf(S, 250); return { aus: S.aus, grund: S.grund, wer: S.taeter?.art || "", punkte: S.punkte }; };
      const regeln = {
        frei: probe(() => {}),
        turm: probe((S) => setze(S, "t", 2, 7)),
        verstellt: probe((S) => { setze(S, "t", 2, 7); setze(S, "b", 2, 5); }),
        loch: probe((S) => { setze(S, "t", 2, 7); S.W.reihen.get(4).feld[2] = kern.LOCH; }),
        saeule: probe((S) => { setze(S, "t", 2, 7); S.W.reihen.get(4).feld[2] = kern.SAEULE; }),
        laeufer: probe((S) => setze(S, "l", 6, 6)),
        dame: probe((S) => setze(S, "d", 6, 2)),
        springer: probe((S) => setze(S, "s", 1, 4)),
        bauer: probe((S) => setze(S, "b", 3, 3)),
        bauerVorn: probe((S) => setze(S, "b", 2, 3)),
        schlaegt: probe((S) => setze(S, "d", 2, 2)),
        gedeckt: probe((S) => { setze(S, "d", 2, 2); setze(S, "b", 1, 3); }),
        matt: (() => { const S = leer(); setze(S, "k", 2, 2); setze(S, "t", 2, 7); setze(S, "d", 5, 12); const fern = setze(S, "b", 5, 20); kern.eingabe(S, 0); lauf(S, 250); return { aus: S.aus, punkte: S.punkte, uebrig: S.W.figuren.filter((f) => !f.weg).length, fern: !fern.weg }; })(),
        zieht: (() => { const S = leer(); const f = setze(S, "t", 6, 6, { zieht: true, c1: 3, r1: 6, T: 990, off: 0 }); lauf(S, 900); const vor = { aus: S.aus, c: f.c }; lauf(S, 200); const gleitet = { aus: S.aus, c: f.c }; lauf(S, 300); return { vor, gleitet, nach: { aus: S.aus, wer: S.taeter?.art || "" } }; })(),
        // Er merkt sich zwei Tipps voraus, nicht drei.
        schlange: (() => { const S = leer(); const an = [0, 1, 1, 0].map((k, i) => { const g = kern.eingabe(S, k); if (i === 0) lauf(S, 50); return g; }); lauf(S, 900); return { an, c: S.c, r: S.r }; })(),
      };
      // Dumme Spieler: nichts tun, wild tippen, immer nur vorwärts.
      const dumm = (saat, wahl) => {
        const S = kern.neuerLauf(welt(saat * 7919)), z = wuerfel(saat + 5);
        for (let i = 0; !S.aus && i < 2e4; i += 1) { if (i % 18 === 0) { const l = kern.sprungziele(S).filter((q) => wahl(q)); if (l.length) kern.eingabe(S, l[Math.floor(z() * l.length)].k); } kern.schritt(S); }
        return { punkte: S.punkte, ms: S.ms };
      };
      const mitte = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];
      const reihe = (wahl) => { const l = Array.from({ length: 21 }, (_, i) => dumm(i + 1, wahl)); return { punkte: mitte(l.map((r) => r.punkte)), s: Math.round(mitte(l.map((r) => r.ms)) / 100) / 10 }; };
      const dumme = { nichts: reihe(() => false), wild: reihe(() => true), vorwaerts: reihe((q) => q.k < 4) };
      H.halte(null);
      return { genau, nochmal, plan, gleicherPlan, fehler, kurve, regeln, dumme };
    });
    pruefe(/^(Tipp|Klick) auf ein leuchtendes Feld.*: Du springst wie der Springer im Schach\. Lande nie auf Rot – und schlag, was du kannst\.$/.test(satz),
      `Rösselsprung: Vor dem Start steht die Regel nicht: ${satz}`);
    pruefe(befund.genau.every((r) => r.hoch >= 150 && r.punkte === r.hoch + r.beute && r.beute >= 30 && r.koenige >= 1 && r.grund === "kante")
      && JSON.stringify(befund.nochmal) === JSON.stringify(befund.genau[0]),
      `Rösselsprung: Der Pilot kommt nicht in jeder Welt bis Reihe 150 (mit König), stürzt danach nicht mit dem Brett, oder dieselbe Saat gibt nicht denselben Lauf: ${JSON.stringify({ genau: befund.genau, nochmal: befund.nochmal })}`);
    pruefe(befund.gleicherPlan && befund.plan === "frei bauern laeufer turm wache tor springer luecken dame koenig saeulen tor wandel wache" && Object.values(befund.fehler).every((n) => n === 0),
      `Rösselsprung: Der Weg ist nicht überall ein unbedrohter Rösselsprung, oder das Neue steht nicht an seiner festen Stelle: ${JSON.stringify({ plan: befund.plan, gleich: befund.gleicherPlan, fehler: befund.fehler })}`);
    {
      const k = befund.kurve;
      pruefe(k.tempo.every((v, i) => i === 0 || v > k.tempo[i - 1]) && k.tempo[0] <= 1.25 && k.tempo[4] >= 2.5 && k.falle[1] >= k.falle[0] + 0.1 && k.figuren[1] > k.figuren[0] + 2,
        `Rösselsprung: Die Kante wird nicht schneller, oder das Brett nicht gefährlicher: ${JSON.stringify(k)}`);
      const { dumme } = befund;
      pruefe(dumme.nichts.punkte === 0 && dumme.nichts.s >= 4 && dumme.nichts.s <= 9 && dumme.wild.punkte <= 14 && dumme.vorwaerts.punkte <= 20,
        `Rösselsprung: Nichts tun oder wild tippen reicht zu weit: ${JSON.stringify(dumme)}`);
    }
    {
      const q = befund.regeln;
      const lebt = (r, punkte) => !r.aus && r.punkte === punkte;
      const tot = (r, grund, wer) => r.aus && r.grund === grund && r.wer === wer;
      pruefe(lebt(q.frei, 2) && tot(q.turm, "bedroht", "t") && lebt(q.verstellt, 2) && lebt(q.loch, 2) && lebt(q.saeule, 2) && tot(q.laeufer, "bedroht", "l") && tot(q.dame, "bedroht", "d")
        && tot(q.springer, "bedroht", "s") && tot(q.bauer, "bedroht", "b") && lebt(q.bauerVorn, 2) && lebt(q.schlaegt, 11) && tot(q.gedeckt, "gedeckt", "b")
        && !q.matt.aus && q.matt.punkte === 22 && q.matt.uebrig === 1 && q.matt.fern
        && !q.zieht.vor.aus && q.zieht.vor.c === 6 && !q.zieht.gleitet.aus && q.zieht.gleitet.c === 3 && q.zieht.nach.aus && q.zieht.nach.wer === "t"
        && JSON.stringify(q.schlange) === JSON.stringify({ an: [true, true, true, false], c: 4, r: 6 }),
        `Rösselsprung: Am Kern gelten nicht die Regeln des Schachs (Linien, Verstellen, Schlagen, Decken, Matt, Ziehen, Schlange): ${JSON.stringify(q)}`);
    }

    // Quer dieselbe Welt, derselbe Lauf – und es steht ein Bild da.
    await seite.setViewportSize({ width: 1280, height: 720 });
    await seite.waitForTimeout(200);
    const quer = await seite.evaluate(() => {
      const H = window.LernappRoesselsprung, st = H.state;
      H.halte(7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot(true);
      H.losGehts();
      for (let n = 0; n < 2e5 && !st.endet; n += 1) { if (st.autopilot && st.S.hoch >= 150) H.autopilot(false); H.takt(1 / 60); }
      const S = st.S;
      const r = { hoch: S.hoch, punkte: st.punkte, beute: S.beute, koenige: S.geschlagen.k, spruenge: S.spruenge, grund: st.grund, tick: S.tick };
      H.autopilot(false);
      H.halte(null);
      return { r, breit: H.view.cssW, hochkant: H.view.hoch, art: H.bildArt() };
    });
    pruefe(quer.breit > 1000 && !quer.hochkant && quer.art !== "" && JSON.stringify(quer.r) === JSON.stringify(befund.genau[0]),
      `Rösselsprung: Quer entsteht ein anderer Lauf als hoch: ${JSON.stringify({ quer, hoch: befund.genau[0] })}`);
    await seite.setViewportSize({ width: 420, height: 760 });
    await seite.waitForTimeout(200);

    // Der Finger: Ein Tipp aufs Feld startet und springt, ein zweiter wird
    // vorgemerkt, einer weit daneben tut nichts. Zwei Pfeile sind ein Sprung,
    // die Maus klickt. Beides auch im einfacheren Bild ohne WebGL.
    const steuern = async (zweid) => {
      await seite.evaluate((zweid) => { const H = window.LernappRoesselsprung; if (zweid) H.zweid(); H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); document.activeElement?.blur?.(); for (let i = 0; i < 40; i += 1) H.takt(1 / 60); }, zweid);
      return seite.evaluate(() => {
        const H = window.LernappRoesselsprung, st = H.state;
        const flaeche = document.querySelector(".rsp-canvas").getBoundingClientRect();
        const tipp = (c, r, art = "touch", dx = 0, dy = 0) => { const p = H.ort(c, r); document.querySelector(".rsp-canvas").dispatchEvent(new PointerEvent("pointerdown", { pointerId: 5, pointerType: art, button: 0, clientX: flaeche.left + p.x + dx, clientY: flaeche.top + p.y + dy, bubbles: true })); };
        const taste = (key) => document.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
        const weiter = (n) => { for (let i = 0; i < n; i += 1) H.takt(1 / 60); };
        const wo = () => [st.S.c, st.S.r];
        const vor = st.phase;
        // Etwas neben die Mitte getippt.
        tipp(4, 2, "touch", 9, -7);
        const los = st.phase;
        weiter(2);
        const fliegt = Boolean(st.S.zug);
        tipp(2, 3);
        weiter(1);
        const gemerkt = st.S.schlange.length;
        weiter(30);
        const nachZwei = wo();
        document.querySelector(".rsp-canvas").dispatchEvent(new PointerEvent("pointerdown", { pointerId: 5, pointerType: "touch", clientX: flaeche.left + flaeche.width / 2, clientY: flaeche.top + 90, bubbles: true }));
        weiter(20);
        const daneben = wo();
        taste("ArrowUp"); taste("ArrowRight");
        weiter(20);
        const pfeile = wo();
        const taste1 = st.taste;
        tipp(st.S.c - 2, st.S.r - 1, "mouse");
        weiter(20);
        const maus = wo();
        H.zeichnen();
        return { vor, los, fliegt, gemerkt, nachZwei, daneben, pfeile, taste1, maus, art: H.bildArt(), rollt: window.scrollY, aus: st.S.aus };
      });
    };
    const finger = await steuern(false);
    await seite.waitForFunction(() => Number(getComputedStyle(document.querySelector(".rsp-prompt")).opacity) < 0.05, null, { timeout: 6000 }).catch(() => {});
    const weg = await seite.evaluate(() => getComputedStyle(document.querySelector(".rsp-prompt")).opacity);
    const zweid = await steuern(true);
    const gut = (f) => f.vor === "bereit" && f.los === "spiel" && f.fliegt && f.gemerkt === 1 && String(f.nachZwei) === "2,3" && String(f.daneben) === "2,3" && String(f.pfeile) === "3,5" && f.taste1 === 0 && String(f.maus) === "1,4" && f.rollt === 0 && !f.aus;
    pruefe(gut(finger) && Number(weg) < 0.05 && gut(zweid) && zweid.art === "2d",
      `Rösselsprung: Finger, Maus oder Pfeile springen nicht dorthin, wohin sie zeigen (oder der Satz bleibt stehen, oder ohne WebGL geht es nicht): ${JSON.stringify({ finger, weg, zweid })}`);
    await kontext.close();
  }
  {
    // Ein eigener Lauf mit Tafel, angeschaut – zweimal: Aufgezeichnet werden
    // Saat und Tipps, und wer ihn anschaut, sieht dasselbe Brett, dieselben
    // Sprünge zur selben Zeit, dieselben geschlagenen Figuren (mit Klang) und
    // am Schluss den Sturz, dann die Tafel. «Nochmal» zeigt dasselbe noch einmal.
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.addInitScript(() => {
      if (sessionStorage.getItem("__roessel")) return;
      sessionStorage.setItem("__roessel", "1");
      localStorage.setItem("mini.name", "Rosswitha");
    });
    await seite.goto(`${BASIS}/roesselsprung`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappRoesselsprung?.view?.cssW > 0 && window.LernappRoesselsprung.state.S, null, { timeout: 15000 });
    // Der Pilot spielt, bis er etwas geschlagen hat und bei Reihe 36 ist.
    const spur = await seite.evaluate(() => {
      const H = window.LernappRoesselsprung, st = H.state;
      const weg = [];
      H.halte(7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      if (window.ArcadeKlang?.protokoll) window.ArcadeKlang.protokoll.length = 0;
      H.autopilot(true);
      H.losGehts();
      for (let n = 0; n < 2e5 && !st.endet; n += 1) {
        if (st.autopilot && st.S.hoch >= 36 && st.S.beute > 0) H.autopilot(false);
        // Ein Rechenschritt um den andern, damit jede Probe später ein Gegenstück hat.
        H.takt(H.K.TAKT_MS / 1000 + 1e-9);
        if (!st.endet) weg.push([st.S.tick, st.S.c, st.S.r, st.S.punkte, Math.round(st.S.kante * 1e6)]);
      }
      return weg;
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForTimeout(1300);
    const tafel = await seite.evaluate(() => ({
      zahl: document.querySelector(".cm-result-score")?.textContent, label: document.querySelector(".cm-result-label")?.textContent || "",
      text: document.querySelector(".cm-result-detail")?.textContent || "",
      kasse: [...document.querySelectorAll(".cm-result-rechnung > span")].map((t) => t.textContent),
    }));
    const ohneRegel = await klassenOhneRegel(seite);
    pruefe(ohneRegel.length === 0, `Rösselsprung: Klassen ohne Regel: ${ohneRegel.join(", ")}`);
    await seite.waitForFunction(() => [...(window.__miniGeister?.keys?.() || [])].some((k) => k.startsWith("knightRun_")), null, { timeout: 4000 }).catch(() => {});
    const gespielt = await seite.evaluate(() => {
      const st = window.LernappRoesselsprung.state;
      const kennung = localStorage.getItem("mini.id");
      const geist = window.__miniGeister?.get(`knightRun_${kennung}`) || null;
      let d = null;
      try { d = JSON.parse(geist?.bahn || "null"); } catch { d = null; }
      const lauf = window.LernappGeist.entpacke(geist?.bahn);
      const toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return {
        kennung, saat: d?.s ?? null, level: geist?.level || "", mitOrt: Boolean(lauf?.a && lauf?.b && lauf?.c), aus: lauf?.c ? lauf.c[lauf.c.length - 1] & 64 : -1,
        punkte: st.punkte, grund: st.grund, hoch: st.S.hoch, beute: st.S.beute, spruenge: st.S.spruenge, geschlagen: JSON.stringify(st.S.geschlagen),
        landeTon: toene.filter((t) => t === "roesselsprung.landung").length, sturzTon: toene.filter((t) => t === "roesselsprung.sturz").length,
        kurs: window.LernappRoesselsprung.kursText(20),
      };
    });
    {
      const k = tafel.kasse, wert = gespielt.beute;
      pruefe(tafel.zahl === String(gespielt.punkte) && /Punkte/.test(tafel.label) && gespielt.hoch + wert === gespielt.punkte && wert > 0
        && k.length === 6 && k[0] === `${gespielt.hoch} Reihen` && k[1] === String(gespielt.hoch) && /^\d+ Figur(en)? geschlagen$/.test(k[2]) && k[3] === `+ ${wert}`
        && k[4] === "zusammen" && k[5] === String(gespielt.punkte) && /^Das Brett brach unter dir weg · \d+ s$/.test(tafel.text),
        `Rösselsprung: Nach dem Ende steht keine Tafel mit Punkten, darunter Reihen + Figuren = zusammen, Grund und Sekunden: ${JSON.stringify({ tafel, hoch: gespielt.hoch, beute: wert })}`);
    }
    pruefe(gespielt.kennung && Number.isInteger(gespielt.saat) && gespielt.level === "r1" && gespielt.mitOrt && gespielt.aus === 64 && gespielt.grund === "kante" && gespielt.landeTon >= 1 && gespielt.sturzTon === 1,
      `Rösselsprung: Der Lauf wird nicht mit Saat, Ort und Ende hinterlegt (oder es klingt nicht): ${JSON.stringify({ ...gespielt, kurs: undefined })}`);
    await seite.goto(`${BASIS}/roesselsprung?zuschauen=${gespielt.kennung}`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappRoesselsprung?.state?.phase === "zuschauen", null, { timeout: 12000 }).catch(() => {});
    const kurs = await seite.evaluate(() => window.LernappRoesselsprung.kursText(20));
    pruefe(kurs === gespielt.kurs && kurs.length > 1500, `Rösselsprung: Beim Zuschauen entsteht ein anderes Brett:\n  gespielt ${gespielt.kurs.slice(0, 300)}\n  angeschaut ${kurs.slice(0, 300)}`);
    const beobachten = (leeren) => seite.evaluate((leeren) => {
      window.__schau = { aus: 0, tafel: 0, weg: [], zu: false };
      if (leeren && window.ArcadeKlang) window.ArcadeKlang.protokoll.length = 0;
      const st = window.LernappRoesselsprung.state;
      const f = () => {
        if (st.phase === "zuschauen" && !st.endet && st.S.tick > 5) window.__schau.weg.push([st.S.tick, st.S.c, st.S.r, st.S.punkte, Math.round(st.S.kante * 1e6)]);
        if (!window.__schau.aus && st.endet) window.__schau.aus = performance.now();
        const offen = Boolean(document.querySelector(".gz-tafel:not([hidden])"));
        if (!offen) window.__schau.zu = true;
        if (!window.__schau.tafel && window.__schau.zu && offen) window.__schau.tafel = performance.now();
        if (!window.__schau.tafel) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    }, leeren);
    const ansehen = () => seite.evaluate(() => {
      const st = window.LernappRoesselsprung.state;
      const toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return {
        phase: st.phase, punkte: st.punkte, grund: st.grund, endet: st.endet > 0, tafel: Boolean(document.querySelector(".gz-tafel:not([hidden]) .gz-nochmal")),
        hoch: st.S.hoch, spruenge: st.S.spruenge, geschlagen: JSON.stringify(st.S.geschlagen), landeTon: toene.filter((t) => t === "roesselsprung.landung").length, sturzTon: toene.filter((t) => t === "roesselsprung.sturz").length,
        vorTafel: Math.round((window.__schau.tafel || performance.now()) - window.__schau.aus), weg: window.__schau.weg,
      };
    });
    // Beim Zuschauen steht er zum selben Schritt auf demselben Feld.
    const damals = new Map(spur.map((p) => [p[0], p]));
    const vergleich = (weg) => {
      const gleich = weg.filter((q) => damals.has(q[0]));
      return { proben: weg.length, gleich: gleich.length, anders: gleich.filter((q) => String(q) !== String(damals.get(q[0]))).length };
    };
    // Etwas gröber gemalt: Hier rastert der Prozessor, und es sollen genug
    // Bilder werden.
    await seite.evaluate(() => { window.LernappRoesselsprung.guete(0.5); });
    await beobachten(false);
    // Beim Zuschauen lenkt der Finger nicht.
    await seite.mouse.click(200, 500);
    await seite.mouse.click(260, 470);
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const erstes = await ansehen();
    await beobachten(true);
    await seite.click(".gz-nochmal").catch(() => {});
    await seite.waitForFunction(() => window.LernappRoesselsprung.state.phase === "zuschauen" && !window.LernappRoesselsprung.state.endet, null, { timeout: 4000 }).catch(() => {});
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const zweites = await ansehen();
    [["erste", erstes], ["zweite", zweites]].forEach(([wie, a]) => {
      const neben = vergleich(a.weg);
      pruefe(a.phase === "zuschauen" && a.tafel && a.endet && a.punkte === gespielt.punkte && a.grund === gespielt.grund && a.hoch === gespielt.hoch
        && a.spruenge === gespielt.spruenge && a.geschlagen === gespielt.geschlagen,
        `Rösselsprung: Beim ${wie}n Zuschauen geschieht nicht dasselbe wie gespielt: ${JSON.stringify({ gespielt: { ...gespielt, kurs: undefined }, angeschaut: { ...a, weg: undefined } })}`);
      pruefe(a.landeTon >= 5 && a.sturzTon === 1 && a.vorTafel >= 350 && neben.gleich >= 12 && neben.gleich === neben.proben && neben.anders === 0,
        `Rösselsprung: Beim ${wie}n Zuschauen fehlen Klänge oder der Sturz vor der Tafel, oder er steht nicht dort, wo er stand: ${JSON.stringify({ ...a, weg: undefined, neben })}`);
    });
    await kontext.close();
  }

