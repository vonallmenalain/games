  // --- 4g94. Jahreszeiten: Ein Tipp macht aus dem Sommer den Winter ----
  // Eine Hirtin rennt von selbst durch die Alpen, immer schneller; jeder Tipp
  // wechselt Sommer und Winter. Im Winter trägt der See und die Kühe sind im
  // Stall, im Sommer sind Wächten und Eisvorhänge weg; der wachsende Schnee
  // hebt sie auf Felsstufen. Punkte: Meter, dazu 10 je Edelweiss (Sommer) und
  // Eiskristall (Winter). Neues kommt einzeln und in fester Reihenfolge; die
  // Tipps folgen immer schneller und lassen immer weniger Luft. Der Pilot
  // kommt auf zwölf Wegen 100 Sekunden weit; derselbe Weg gibt denselben Lauf
  // – hoch wie quer; wer nichts tut oder nur hämmert, scheitert gleich; genaue
  // nachgebildete Spieler kommen klar weiter als ungenaue.
  {
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.goto(`${BASIS}/jahreszeiten`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappJahreszeiten?.view?.cssW > 0 && window.LernappJahreszeiten.state.S, null, { timeout: 8000 });
    const satz = await seite.evaluate(() => document.querySelector(".jhz-prompt")?.textContent || "");
    const befund = await seite.evaluate(() => {
      const H = window.LernappJahreszeiten;
      const { K, kern, pilot } = H;
      const st = H.state;
      const rund = (v, n = 10) => Math.round(v * n) / n;
      const mittel = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
      // Der Pilot im Spiel selbst – Bild für Bild, wie am Gerät – bis 400 m;
      // dann tippt niemand mehr, und sie rennt in das nächste Ding.
      const spiel = (saat) => {
        H.halte(saat);
        document.querySelector(".cm-bar-left .cm-icon-again").click();
        H.autopilot(true);
        H.losGehts();
        for (let n = 0; n < 2e5 && !st.endet; n += 1) {
          if (st.autopilot && st.S.x >= 400) H.autopilot(false);
          H.takt(1 / 60);
        }
        const S = st.S;
        return { x: rund(S.x, 100), meter: S.meter, blumen: S.blumen, kristalle: S.kristalle, wechsel: S.wechsel, punkte: st.punkte, grund: st.grund, tick: S.tick };
      };
      const laeufe = [1, 2, 3, 4].map((i) => spiel(i * 7919));
      const nochmal = spiel(7919);
      H.autopilot(false);

      const welt = (saat) => kern.neueWelt(saat);
      // Ein Lauf am Kern: tippt(S) sagt je Schritt, ob getippt wird.
      const renne = (S, tippt, bis) => { const ev = []; while (!S.aus && !bis(S)) { kern.schritt(S, tippt(S)); for (const e of S.ereignis) ev.push(e.art === "sturz" ? `sturz ${e.wie}` : e.art); } return ev; };
      // Zwölf Wege: Der Pilot kommt überall 100 Sekunden weit.
      const pilotWeit = Array.from({ length: 12 }, (_, i) => {
        const S = kern.neuerLauf(welt((i + 1) * 104729));
        const P = pilot.pilotNeu();
        renne(S, (S) => pilot.tippt(S, P), (S) => S.ms >= 100000);
        return { x: Math.round(S.x), aus: S.aus, wie: S.verlust?.wie || "", lohn: S.blumen + S.kristalle, W: S.W };
      });
      const welten = pilotWeit.map((r) => r.W);
      pilotWeit.forEach((r) => { delete r.W; });
      // Was neu ist, kommt überall in derselben Reihenfolge – und einzeln.
      const folge = welten.map((W) => W.z.filter((z) => z.neu).map((z) => z.art).join(" "));
      const neuBei = welten.map((W) => W.z.filter((z) => z.neu).map((z) => z.x0));
      const verschieden = new Set(welten.map((W) => W.z.slice(0, 40).map((z) => Math.round(z.x0 * 100)).join())).size;
      const abstandNeu = Math.min(...neuBei.map((l) => Math.min(...l.slice(1).map((x, i) => x - l[i]))));
      // Die Kurve: Sekunden zwischen zwei Tipps, Luft je Tipp, Tempo.
      const pause = (von, bis) => rund(mittel(welten.flatMap((W) => W.taps.slice(1).map((t, i) => (t.x >= von && t.x < bis ? (t.x - W.taps[i].x) / kern.tempo(t.x) : null)).filter((d) => d !== null))), 100);
      const kurve = {
        pause: [[0, 90], [250, 500], [900, 1400]].map(([a, b]) => pause(a, b)),
        tempo: [0, 190, 760, 2300].map((x) => rund(kern.tempo(x), 100)),
        luft: [0, 18, 60, 140].map((s) => kern.stufen(K.LUFT, s)),
      };

      // Am Kern: Der Schnee wirft sie, im Sommer fällt sie; der See trägt nur
      // im Winter; Edelweiss gibt es nur im Sommer, Kristalle nur im Winter.
      const S1 = kern.neuerLauf(welt(5));
      const ev1 = renne(S1, (S) => S.tick === 0, (S) => S.tick >= 14);
      const oben = S1.y;
      const wurf = { ev: ev1.includes("wurf") && ev1.includes("wechsel"), oben: rund(oben, 100), jahr: S1.jahr };
      const ev1b = renne(S1, (S) => S.tick === 14, (S) => S.tick >= 90 || S.fest);
      wurf.unten = rund(S1.y - kern.boden(S1.W, S1.x), 100);
      wurf.landet = ev1b.includes("landung");
      const amSee = (jahr) => {
        const S = kern.neuerLauf(welt(5));
        kern.weltBis(S.W, 100);
        const see = S.W.z.find((z) => z.art === "see");
        Object.assign(S, { x: see.x0 - 1, jahr, P: jahr, y: kern.boden(S.W, see.x0 - 1) + (jahr ? K.SCHNEE : 0) });
        renne(S, () => false, (S) => S.x > see.x1);
        return { aus: S.aus, wie: S.verlust?.wie || "", hoehe: rund(S.y - see.b, 100) };
      };
      const see = [amSee(0), amSee(1)];
      const holt = (art, jahr) => {
        const S = kern.neuerLauf(welt(5));
        kern.weltBis(S.W, 300);
        const i = S.W.ding.findIndex((d) => d.art === art && !kern.dingBei(S.W, d.x - 1) && !kern.dingBei(S.W, d.x + 1));
        const d = S.W.ding[i];
        const b = kern.boden(S.W, d.x);
        Object.assign(S, { x: d.x - 0.6, jahr, P: jahr, fest: false, y: Math.max(b + (jahr ? K.SCHNEE : 0), art ? d.y - 0.8 : 0) });
        S.y = Math.max(S.y, b + (jahr ? K.SCHNEE : 0));
        for (let n = 0; n < 6; n += 1) kern.schritt(S, false);
        return { da: i >= 0, was: art ? S.kristalle : S.blumen, punkte: S.punkte - S.meter };
      };
      const lohn = { blumeSommer: holt(0, 0), blumeWinter: holt(0, 1), kristallWinter: holt(1, 1), kristallSommer: holt(1, 0) };

      // Nichts tun, hämmern, im Takt tippen: scheitert früh.
      const dumm = (f) => rund(Math.max(...Array.from({ length: 10 }, (_, i) => { const S = kern.neuerLauf(welt((i + 1) * 7919)); renne(S, f(), (S) => S.ms > 120000); return S.ms / 1000; })));
      const takter = (s) => () => { const k = Math.round(s * 1000 / K.TAKT_MS); return (S) => S.tick % k === k - 1; };
      const gegen = { nichts: dumm(() => () => false), haemmern: dumm(takter(0.06)), schnell: dumm(takter(0.13)), mittel: dumm(takter(0.3)), langsam: dumm(takter(0.66)) };

      // Nachgebildete Spieler: Sie sehen den Weg verspätet, tippen ungenau
      // und verwechseln manchmal etwas.
      const mitteVon = (l) => l.slice().sort((x, y) => x - y)[Math.floor(l.length / 2)];
      const gruppe = (art, neu) => {
        const l = Array.from({ length: 21 }, (_, i) => {
          const S = kern.neuerLauf(welt((i + 1) * 7919));
          const P = pilot.pilotNeu({ ...art, saat: i * 31 + 5, kannte: new Set(neu ? [] : Object.keys(kern.ARTEN)) });
          renne(S, (S) => pilot.tippt(S, P), (S) => S.ms > 300000);
          return { t: S.ms / 1000, p: S.punkte, wie: S.verlust?.wie || "" };
        });
        return { t: Math.round(mitteVon(l.map((r) => r.t))), min: Math.round(Math.min(...l.map((r) => r.t))), max: Math.round(Math.max(...l.map((r) => r.t))), p: mitteVon(l.map((r) => r.p)), wie: new Set(l.map((r) => r.wie)).size };
      };
      const neuling = gruppe({ streu: 0.09, lesen: 0.5, spaet: 0.75, patzer: 0.05 }, true);
      const geuebt = gruppe({ streu: 0.055, lesen: 0.32, spaet: 0.35, patzer: 0.012 });
      const koenner = gruppe({ streu: 0.034, lesen: 0.24, spaet: 0.1, patzer: 0.002 });
      H.halte(null);
      return { laeufe, nochmal, pilotWeit, folge, verschieden, abstandNeu: rund(abstandNeu), kurve, wurf, see, lohn, gegen, neuling, geuebt, koenner };
    });
    pruefe(satz === "Tippen wechselt zwischen Sommer und Winter. Nimm die Jahreszeit, in der der Weg frei ist!",
      `Jahreszeiten: Vor dem Start steht die Regel nicht in zwei kurzen Sätzen: ${satz}`);
    pruefe(befund.laeufe.every((r) => r.x >= 400 && r.wechsel >= 30 && r.blumen + r.kristalle >= 10 && r.punkte === r.meter + 10 * (r.blumen + r.kristalle)
      && /^(see|bach|buckel|spalte|kuehe|fuder|baer|ski|vorhang|galerie|waechte|lift|fels)$/.test(r.grund))
      && JSON.stringify(befund.nochmal) === JSON.stringify(befund.laeufe[0]),
      `Jahreszeiten: Der Pilot kommt nicht auf jedem Weg bis 400 m, danach scheitert sie nicht an einem Ding, die Punkte sind nicht Meter + 10 je Lohn, oder derselbe Weg gibt nicht denselben Lauf: ${JSON.stringify({ laeufe: befund.laeufe, nochmal: befund.nochmal })}`);
    pruefe(befund.pilotWeit.every((r) => !r.aus && r.x >= 900 && r.lohn >= 40),
      `Jahreszeiten: Der Pilot kommt nicht auf jedem Weg 100 Sekunden weit – ist ein Weg unlösbar? ${JSON.stringify(befund.pilotWeit)}`);
    pruefe(befund.folge.every((f) => f === "see waechte kuehe stufe galerie spalte ski fuder baer bach vorhang lift front") && befund.abstandNeu >= 8 && befund.verschieden === 12,
      `Jahreszeiten: Neues kommt nicht überall in derselben Reihenfolge und einzeln, oder zwei Wege sind gleich: ${JSON.stringify({ folge: befund.folge, abstand: befund.abstandNeu, verschieden: befund.verschieden })}`);
    {
      const k = befund.kurve;
      const faellt = (l) => l.every((v, i) => i === 0 || v < l[i - 1]);
      const steigt = (l) => l.every((v, i) => i === 0 || v > l[i - 1]);
      pruefe(faellt(k.pause) && k.pause[0] >= 1 && k.pause[2] <= 0.8 && steigt(k.tempo) && k.tempo[0] <= 6.6 && k.tempo[2] >= 13 && faellt(k.luft) && k.luft[0] >= 0.3 && k.luft[3] <= 0.05,
        `Jahreszeiten: Die Tipps folgen nicht immer schneller und mit immer weniger Luft: ${JSON.stringify(k)}`);
    }
    {
      const { wurf, see, lohn, gegen } = befund;
      pruefe(wurf.ev && wurf.jahr === 1 && wurf.oben > 1.3 && wurf.landet && wurf.unten < 0.1
        && see[0].aus && see[0].wie === "see" && !see[1].aus && see[1].hoehe > 0.7,
        `Jahreszeiten: Der wachsende Schnee wirft sie nicht, im Sommer fällt sie nicht zurück, oder der See trägt nicht nur im Winter: ${JSON.stringify({ wurf, see })}`);
      pruefe(lohn.blumeSommer.was === 1 && lohn.blumeSommer.punkte === 10 && lohn.blumeWinter.da && lohn.blumeWinter.was === 0 && lohn.kristallWinter.was === 1 && lohn.kristallWinter.punkte === 10 && lohn.kristallSommer.da && lohn.kristallSommer.was === 0,
        `Jahreszeiten: Edelweiss gibt es nicht nur im Sommer oder Kristalle nicht nur im Winter: ${JSON.stringify(lohn)}`);
      pruefe(gegen.nichts <= 6 && Object.values(gegen).every((t) => t <= 25),
        `Jahreszeiten: Nichts tun oder im Takt hämmern scheitert nicht früh (Sekunden): ${JSON.stringify(gegen)}`);
    }
    {
      const { neuling, geuebt, koenner } = befund;
      pruefe(neuling.t >= 10 && neuling.t <= 40 && geuebt.t >= neuling.t * 1.5 && koenner.t >= geuebt.t * 1.3 && neuling.min >= 5 && koenner.max <= 240
        && geuebt.p > neuling.p * 1.5 && koenner.p > geuebt.p * 1.3 && neuling.wie >= 3 && geuebt.wie >= 4 && koenner.wie >= 4,
        `Jahreszeiten: Genaue Spieler kommen nicht klar weiter als ungenaue, der Anfang ist zu schwer, die Runden sind zu lang, oder es scheitert immer am selben: ${JSON.stringify({ neuling, geuebt, koenner })}`);
    }

    // Hoch und quer derselbe Weg, derselbe Lauf.
    await seite.setViewportSize({ width: 1280, height: 720 });
    await seite.waitForTimeout(150);
    const quer = await seite.evaluate(() => {
      const H = window.LernappJahreszeiten, st = H.state;
      H.halte(7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot(true);
      H.losGehts();
      for (let n = 0; n < 2e5 && !st.endet; n += 1) { if (st.autopilot && st.S.x >= 400) H.autopilot(false); H.takt(1 / 60); }
      const S = st.S;
      const r = { x: Math.round(S.x * 100) / 100, meter: S.meter, blumen: S.blumen, kristalle: S.kristalle, wechsel: S.wechsel, punkte: st.punkte, grund: st.grund, tick: S.tick };
      H.halte(null);
      return { r, breit: H.view.cssW, hoch: H.view.hoch };
    });
    pruefe(quer.breit > 1000 && !quer.hoch && JSON.stringify(quer.r) === JSON.stringify(befund.laeufe[0]),
      `Jahreszeiten: Quer entsteht ein anderer Lauf als hoch: ${JSON.stringify({ quer, hoch: befund.laeufe[0] })}`);
    await seite.setViewportSize({ width: 420, height: 760 });
    await seite.waitForTimeout(150);

    // Vor dem Start verwandelt sich die Welt von selbst; der erste Tipp
    // startet und wechselt noch nichts, jeder weitere wechselt einmal –
    // Finger, Maustaste, Leertaste. Die Seite rollt nicht, der Satz geht weg.
    const steuerung = await seite.evaluate(() => {
      const H = window.LernappJahreszeiten, st = H.state;
      const host = document.querySelector("#jhz-stage");
      const zeig = (art, extra = {}) => host.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 5, pointerType: art, clientX: 200, clientY: 500, bubbles: true, ...extra }));
      H.halte(7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      let demo = 0;
      for (let i = 0; i < 90; i += 1) { H.takt(1 / 60); if (st.S.jahr) demo += 1; }
      const vor = { phase: st.phase, demo };
      zeig("touch");
      const los = { phase: st.phase, jahr: st.S.jahr, y: st.S.y, wechsel: st.S.wechsel };
      const weiter = (n) => { for (let i = 0; i < n; i += 1) H.takt(1 / 60); };
      weiter(9);
      zeig("touch");
      weiter(9);
      const finger = { jahr: st.S.jahr, wechsel: st.S.wechsel, y: st.S.y };
      zeig("mouse", { button: 2 });
      weiter(9);
      const rechts = st.S.wechsel;
      zeig("mouse", { button: 0 });
      weiter(9);
      const maus = { jahr: st.S.jahr, wechsel: st.S.wechsel };
      return { vor, los, finger, rechts, maus, aus: st.S.aus, rollt: window.scrollY };
    });
    await seite.evaluate(() => { const H = window.LernappJahreszeiten; H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); document.activeElement?.blur?.(); });
    await seite.keyboard.press("Space");
    const tasteLos = await seite.evaluate(() => ({ phase: window.LernappJahreszeiten.state.phase, wechsel: window.LernappJahreszeiten.state.S.wechsel }));
    await seite.waitForTimeout(150);
    await seite.keyboard.press("Space");
    await seite.waitForTimeout(500);
    const taste = await seite.evaluate(() => ({ wechsel: window.LernappJahreszeiten.state.S.wechsel, rollt: window.scrollY, satz: getComputedStyle(document.querySelector(".jhz-prompt")).opacity }));
    pruefe(steuerung.vor.phase === "bereit" && steuerung.vor.demo > 10 && steuerung.los.phase === "spiel" && steuerung.los.jahr === 0 && steuerung.los.y === 0 && steuerung.los.wechsel === 0
      && steuerung.finger.jahr === 1 && steuerung.finger.wechsel === 1 && steuerung.finger.y > 0.8 && steuerung.rechts === 1 && steuerung.maus.jahr === 0 && steuerung.maus.wechsel === 2 && !steuerung.aus && steuerung.rollt === 0
      && tasteLos.phase === "spiel" && tasteLos.wechsel === 0 && taste.wechsel === 1 && taste.rollt === 0 && Number(taste.satz) < 0.2,
      `Jahreszeiten: Finger, Maus oder Leertaste starten nicht oder wechseln nicht genau einmal (oder der Satz bleibt stehen): ${JSON.stringify({ steuerung, tasteLos, taste })}`);

    // Der Pilot rennt, bis Edelweiss und Kristalle dabei sind; dann tippt
    // niemand mehr, sie stürzt, und kurz darauf steht die Tafel da – unter
    // der Zahl die Rechnung: Meter, Edelweiss × 10, Eiskristalle × 10.
    await seite.evaluate(() => {
      const H = window.LernappJahreszeiten, st = H.state;
      H.halte(7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot(true);
      H.losGehts();
      for (let n = 0; n < 2e5 && !st.endet; n += 1) { if (st.autopilot && st.S.blumen >= 2 && st.S.kristalle >= 2) H.autopilot(false); H.takt(1 / 60); }
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForTimeout(1600);
    const tafel = await seite.evaluate(() => {
      const st = window.LernappJahreszeiten.state, S = st.S;
      return {
        zahl: document.querySelector(".cm-result-score")?.textContent, label: document.querySelector(".cm-result-label")?.textContent || "",
        text: document.querySelector(".cm-result-detail")?.textContent || "",
        kasse: [...document.querySelectorAll(".cm-result-rechnung > span")].map((t) => t.textContent),
        phase: st.phase, punkte: st.punkte, meter: S.meter, blumen: S.blumen, kristalle: S.kristalle,
      };
    });
    const k = tafel.kasse;
    pruefe(tafel.phase === "ende" && tafel.zahl === String(tafel.punkte) && /Punkte/.test(tafel.label) && tafel.blumen >= 2 && tafel.kristalle >= 2
      && k.length === 8 && k[0] === `${tafel.meter} Meter` && k[1] === String(tafel.meter) && k[2] === `${tafel.blumen} Edelweiss × 10` && k[3] === `+ ${tafel.blumen * 10}`
      && k[4] === `${tafel.kristalle} Eiskristalle × 10` && k[5] === `+ ${tafel.kristalle * 10}` && k[6] === "zusammen" && k[7] === String(tafel.punkte)
      && /^[A-ZÄÖÜ][^·]+ · \d+ Sekunden · \d+ Wechsel$/.test(tafel.text),
      `Jahreszeiten: Nach dem Ende steht keine Tafel mit Punkten, darunter Meter + Edelweiss × 10 + Kristalle × 10 = zusammen, Grund, Sekunden und Wechsel: ${JSON.stringify(tafel)}`);
    const ohneRegel = await klassenOhneRegel(seite);
    pruefe(ohneRegel.length === 0, `Jahreszeiten: Klassen ohne Regel: ${ohneRegel.join(", ")}`);
    await kontext.close();
  }
  {
    // Ein eigener Lauf, angeschaut – zweimal: Aus der Saat und denselben Tipps
    // rennt sie Schritt für Schritt neu, zur selben Zeit am selben Ort, mit
    // denselben Klängen; am Schluss sieht man das Ende, dann die Tafel.
    // «Nochmal» zeigt genau dasselbe noch einmal.
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.addInitScript(() => {
      if (sessionStorage.getItem("__jahreszeiten")) return;
      sessionStorage.setItem("__jahreszeiten", "1");
      localStorage.setItem("mini.name", "Hirtin");
    });
    await seite.goto(`${BASIS}/jahreszeiten`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappJahreszeiten?.view?.cssW > 0 && window.LernappJahreszeiten.state.S, null, { timeout: 8000 });
    // Der Pilot rennt 90 m, danach tippt niemand mehr.
    const spur = await seite.evaluate(() => {
      const H = window.LernappJahreszeiten, st = H.state;
      const weg = [];
      H.autopilot(true);
      H.losGehts();
      for (let n = 0; n < 2e5 && !st.endet; n += 1) {
        if (st.autopilot && st.S.x >= 90) H.autopilot(false);
        H.takt(1 / 60);
        if (!st.endet) weg.push([st.S.tick, st.S.x, st.S.y, st.S.jahr]);
      }
      return weg;
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForFunction(() => [...(window.__miniGeister?.keys?.() || [])].some((k) => k.startsWith("seasonRun_")), null, { timeout: 4000 }).catch(() => {});
    const gespielt = await seite.evaluate(() => {
      const st = window.LernappJahreszeiten.state;
      const kennung = localStorage.getItem("mini.id");
      const geist = window.__miniGeister?.get(`seasonRun_${kennung}`) || null;
      let d = null;
      try { d = JSON.parse(geist?.bahn || "null"); } catch { d = null; }
      const lauf = window.LernappGeist.entpacke(geist?.bahn);
      const toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return {
        kennung, saat: d?.s ?? null, level: geist?.level || "", mitOrt: Boolean(lauf?.a && lauf?.b && lauf?.c), aus: lauf?.c ? lauf.c[lauf.c.length - 1] & 2 : -1,
        punkte: st.punkte, grund: st.grund, meter: st.S.meter, wechsel: st.S.wechsel, tick: st.S.tick,
        ton: toene.filter((t) => t === "jahreszeiten.winter").length, kurs: window.LernappJahreszeiten.kursText(30),
      };
    });
    pruefe(gespielt.kennung && Number.isInteger(gespielt.saat) && gespielt.level === "j1" && gespielt.mitOrt && gespielt.aus === 2
      && gespielt.wechsel >= 5 && gespielt.punkte >= 90 && gespielt.grund !== "" && gespielt.ton >= 1,
      `Jahreszeiten: Der Lauf wird nicht mit Saat, Ort und Ende hinterlegt (oder es klingt nicht): ${JSON.stringify({ ...gespielt, kurs: undefined })}`);
    await seite.goto(`${BASIS}/jahreszeiten?zuschauen=${gespielt.kennung}`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappJahreszeiten?.state?.phase === "zuschauen", null, { timeout: 8000 }).catch(() => {});
    const kurs = await seite.evaluate(() => window.LernappJahreszeiten.kursText(30));
    pruefe(kurs === gespielt.kurs && kurs.length > 500, `Jahreszeiten: Beim Zuschauen entsteht ein anderer Weg:\n  gespielt ${gespielt.kurs.slice(0, 300)}\n  angeschaut ${kurs.slice(0, 300)}`);
    const beobachten = (leeren) => seite.evaluate((leeren) => {
      // Die Tafel zählt erst, wenn sie einmal weg war (beim zweiten Mal steht
      // die alte noch, bis «Nochmal» gedrückt ist).
      window.__schau = { aus: 0, tafel: 0, weg: [], zu: false };
      if (leeren && window.ArcadeKlang) window.ArcadeKlang.protokoll.length = 0;
      const st = window.LernappJahreszeiten.state;
      const f = () => {
        if (st.phase === "zuschauen" && !st.endet && st.S.tick > 8) window.__schau.weg.push([st.S.tick, st.S.x, st.S.y, st.S.jahr]);
        if (!window.__schau.aus && st.endet) window.__schau.aus = performance.now();
        const offen = Boolean(document.querySelector(".gz-tafel:not([hidden])"));
        if (!offen) window.__schau.zu = true;
        if (!window.__schau.tafel && window.__schau.zu && offen) window.__schau.tafel = performance.now();
        if (!window.__schau.tafel) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    }, leeren);
    const ansehen = () => seite.evaluate(() => {
      const st = window.LernappJahreszeiten.state;
      const toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return {
        phase: st.phase, punkte: st.punkte, grund: st.grund, endet: st.endet > 0, tafel: Boolean(document.querySelector(".gz-tafel:not([hidden]) .gz-nochmal")),
        meter: st.S.meter, wechsel: st.S.wechsel, tick: st.S.tick, ton: toene.filter((t) => t === "jahreszeiten.winter").length,
        vorTafel: Math.round((window.__schau.tafel || performance.now()) - window.__schau.aus), weg: window.__schau.weg,
      };
    });
    const damals = new Map(spur.map((p) => [p[0], p]));
    const vergleich = (weg) => {
      const gleich = weg.filter((q) => damals.has(q[0])).map((q) => { const p = damals.get(q[0]); return Math.max(Math.abs(q[1] - p[1]), Math.abs(q[2] - p[2]), Math.abs(q[3] - p[3])); });
      return { proben: weg.length, gleich: gleich.length, max: gleich.length ? Math.max(...gleich) : 99 };
    };
    await beobachten(false);
    // Beim Zuschauen wechselt der Finger nichts.
    await seite.mouse.click(200, 500);
    await seite.waitForTimeout(300);
    await seite.mouse.click(200, 300);
    const nachher = await seite.evaluate(() => ({ phase: window.LernappJahreszeiten.state.phase }));
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const erstes = await ansehen();
    // Und noch einmal von vorn.
    await beobachten(true);
    await seite.click(".gz-nochmal").catch(() => {});
    await seite.waitForFunction(() => window.LernappJahreszeiten.state.phase === "zuschauen" && !window.LernappJahreszeiten.state.endet, null, { timeout: 4000 }).catch(() => {});
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const zweites = await ansehen();
    [["erste", erstes], ["zweite", zweites]].forEach(([wie, a]) => {
      const neben = vergleich(a.weg);
      pruefe(a.phase === "zuschauen" && a.tafel && a.endet && a.punkte === gespielt.punkte && a.grund === gespielt.grund && a.meter === gespielt.meter && a.wechsel === gespielt.wechsel && a.tick === gespielt.tick && nachher.phase === "zuschauen",
        `Jahreszeiten: Beim ${wie}n Zuschauen geschieht nicht dasselbe wie gespielt: ${JSON.stringify({ gespielt: { ...gespielt, kurs: undefined }, angeschaut: { ...a, weg: undefined }, nachher })}`);
      pruefe(a.ton >= 1 && a.vorTafel >= 700 && neben.gleich > 60 && neben.max < 1e-9,
        `Jahreszeiten: Beim ${wie}n Zuschauen fehlen der Klang oder das Ende vor der Tafel, oder die Hirtin ist nicht dort, wo sie war: ${JSON.stringify({ ton: a.ton, vorTafel: a.vorTafel, neben })}`);
    });
    await kontext.close();
  }
