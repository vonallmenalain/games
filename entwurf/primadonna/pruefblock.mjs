  // --- 4g107. Primadonna: Der Finger ist die Stimme – jedes Glas auf seinem Ton, nie etwas Rotes ----
  // Ein barockes Papiertheater: Halten heisst singen, die Höhe des Fingers ist
  // die Tonhöhe, Loslassen heisst Luft holen. Kristallgläser kommen ihr auf
  // den Tönen von sieben Arien entgegen; Rotes darf die Stimme nicht treffen,
  // Rosen lässt man durch, Kohlköpfe singt man weg, Glöckchen tippt man an.
  // Jeder Fehler zerreisst eines der drei Seile des Leuchters, eine Arie ohne
  // Fehler knüpft eines an. Der Pilot singt in zwölf Welten die ersten Arien
  // durch; dieselbe Saat gibt denselben Lauf, bei jeder Bildrate, hoch wie
  // quer; schweigen, halten und wischen scheitern in den ersten Sekunden.
  {
    const { kontext, seite } = await neueSeite({ width: 420, height: 800 });
    await seite.goto(`${BASIS}/primadonna`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappPrimadonna?.view?.cssW > 0 && window.LernappPrimadonna.state.S, null, { timeout: 15000 });
    const satz = await seite.evaluate(() => document.querySelector(".pri-prompt")?.textContent || "");
    pruefe(/halte/i.test(satz) && /Luft holen/.test(satz) && /Rotes/.test(satz), `Primadonna: Der Satz vor dem Start erklärt Halten, Luftholen und Rotes nicht: «${satz}»`);
    const befund = await seite.evaluate(() => {
      const H = window.LernappPrimadonna, { K, kern, pilot } = H, st = H.state;
      const rndVon = (s) => { let a = s >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
      // Der Pilot im Spiel selbst – Bild für Bild – bis zur Spielzeit bis (s);
      // dann schweigt sie.
      const spiel = (saat, bis, dt) => {
        H.halte(saat);
        document.querySelector(".cm-bar-left .cm-icon-again").click();
        H.autopilot(true); H.losGehts();
        for (let n = 0; n < 1e5 && !st.endet; n += 1) { if (st.autopilot && st.S.t >= bis) H.autopilot(false); H.takt(dt); }
        const S = st.S; return [S.tick, S.punkte, S.glaeser, S.laeufe, S.arien, S.seile, S.verlust?.wie].join();
      };
      const kurs = [1, 2].map((s) => { H.halte(s * 7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); return H.kursText(9); });
      H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); const kurs2 = H.kursText(9);
      const genau = [1 / 60, 1 / 120, 1 / 37].map((dt) => spiel(7919, 40, dt));
      H.autopilot(false);

      // Am Kern, ohne Bild: Was der Finger sagt, zählt alle drei Schritte.
      const lauf = (saat, spieler, bis = 300) => {
        const S = kern.neuerLauf(kern.neueWelt(rndVon(saat))); let z = null;
        while (!S.aus && S.t < bis) { if (S.tick % K.EIN === 0) z = spieler(S); kern.schritt(S, z.y, z.d); }
        return S;
      };
      const mitPilot = () => { const P = pilot.pilotNeu(); return (S) => pilot.ziel(S, P); };
      const welten = Array.from({ length: 12 }, (_, i) => (i + 1) * 104729);
      const weit = welten.map((s) => { const S = lauf(s, mitPilot(), 110); return { t: S.t, punkte: S.punkte, arie: S.arie, rosen: S.rosen, kohl: S.kohl }; });
      const lang = welten.slice(0, 6).map((s) => lauf(s, mitPilot(), 480).t);
      const dumm = {};
      for (const [name, f] of Object.entries({
        nichts: () => ({ y: 72, d: 0 }), halten: () => ({ y: 72, d: 1 }), oben: (S) => ({ y: 85, d: S.t % 2.9 < 2.1 ? 1 : 0 }),
        wischen: (S) => ({ y: 72 + 12 * Math.sin(S.t * 5), d: S.t % 2.9 < 2.1 ? 1 : 0 }), schnell: (S) => ({ y: 72 + 8 * Math.sin(S.t * 12), d: S.t % 2.9 < 2.1 ? 1 : 0 }),
        haemmern: (S) => ({ y: 71, d: Math.floor(S.t * 8) % 2 }),
      })) { const l = welten.map((s) => lauf(s, f)); dumm[name] = [Math.max(...l.map((S) => Math.round(S.t))), Math.max(...l.map((S) => S.punkte))]; }

      // Die Kurve und was wann dazukommt; Rotes ist immer zu umgehen und
      // steht mindestens 1,1 s im Bild, bevor es bei ihr wäre.
      const W = kern.neueWelt(rndVon(4711)); kern.weltBis(W, 15);
      const erste = (f) => { for (const a of W.arien) if (a.dinge.some(f)) return a.n; return -1; };
      const neu = { lang: erste((o) => o.lang), tabu: erste((o) => o.art === "tabu"), lauf: erste((o) => o.lauf), wiegt: W.arien.findIndex((a) => a.wiegt), rose: erste((o) => o.art === "rose"), punkt: erste((o) => o.punkt), kohl: erste((o) => o.art === "kohl") };
      let eng = 0, spaet = 9, fest = 0;
      for (const s of welten) {
        const V = kern.neueWelt(rndVon(s)); kern.weltBis(V, 8);
        const b = V.arien[1].dinge.filter((o) => o.art === "tabu").sort((p, q) => p.T - q.T)[0]; if (b.form === 0 && b.st === 71.5) fest += 1;
        for (const a of V.arien) for (const o of a.dinge) { if (o.art === "tabu") { spaet = Math.min(spaet, K.WEITE / o.v); for (const g of a.dinge) if (g.art === "glas" && Math.abs(g.st - o.st) < g.tol * 0.4 + o.tol && Math.abs(g.T - o.T) * o.v < 0.6) eng += 1; } }
      }
      const kurve = W.arien.map((a) => a.v);
      const tol = W.arien.map((a) => a.dinge.find((o) => o.art === "glas" && !o.lang).tol);

      // Zwei Fehler, dann eine Arie ohne Fehler: Ein Seil ist wieder da. Und
      // das gehaltene hohe C lässt alles zerspringen, was auf der Bühne ist.
      const S1 = kern.neuerLauf(kern.neueWelt(rndVon(99))), P1 = pilot.pilotNeu(); let geknuepft = 0, vorher = 0;
      while (!S1.aus && S1.t < 60) { const z = pilot.ziel(S1, P1), stumm = S1.arie === 0 && S1.t < 3.4; kern.schritt(S1, z.y, stumm ? 0 : z.d); if (S1.t < 5) vorher = S1.seile; for (const e of S1.ereignis) if (e.art === "geknuepft") geknuepft = S1.seile; }
      const S2 = kern.neuerLauf(kern.neueWelt(rndVon(5))); let hoch = null;
      while (!S2.aus && S2.t < 9 && !hoch) { const da = S2.da.filter((o) => o.art === "glas").length; kern.schritt(S2, 84, 1); if (S2.hohe) hoch = { vorher: da, nachher: S2.da.length, punkte: S2.punkte }; }
      // Der Atem: Wer nie absetzt, kippt; Loslassen füllt ihn wieder.
      const S3 = kern.neuerLauf(kern.neueWelt(rndVon(5))); let kippt = 0; while (S3.t < 4 && !kippt) { kern.schritt(S3, 60, 1); if (S3.heiser) kippt = S3.t; } for (let i = 0; i < 80; i += 1) kern.schritt(S3, 60, 0);
      return { kurs, kurs2, genau, weit, lang, dumm, neu, eng, spaet, fest, kurve, tol, vorher, geknuepft, hoch, kippt, atem: S3.atem, bildlos: H.bildlos() };
    });
    pruefe(befund.kurs[0] === befund.kurs2 && befund.kurs[0] !== befund.kurs[1] && befund.kurs[0].split("\n").length === 9, "Primadonna: Dieselbe Saat gibt nicht dieselben Arien (oder verschiedene Saaten dieselben)");
    pruefe(new Set(befund.genau).size === 1 && !befund.genau[0].startsWith("0,"), `Primadonna: Der Lauf hängt an der Bildrate (60, 120, 37 Bilder je Sekunde): ${JSON.stringify(befund.genau)}`);
    pruefe(befund.weit.filter((w) => w.t >= 109).length >= 11 && befund.weit.every((w) => w.arie >= 4 && w.punkte > 150) && befund.weit.some((w) => w.rosen >= 2) && befund.weit.some((w) => w.kohl >= 3),
      `Primadonna: Der Pilot singt die sieben Arien nicht durch: ${JSON.stringify(befund.weit)}`);
    pruefe(befund.lang.every((t) => t < 420), `Primadonna: Selbst der Pilot kommt nie an ein Ende: ${JSON.stringify(befund.lang)}`);
    pruefe(Object.values(befund.dumm).every(([t, p]) => t <= 16 && p <= 10), `Primadonna: Schweigen, Halten, Wischen oder Hämmern bringt zu viel (Sekunden, Punkte): ${JSON.stringify(befund.dumm)}`);
    pruefe(JSON.stringify(befund.neu) === JSON.stringify({ lang: 0, tabu: 1, lauf: 0, wiegt: 3, rose: 4, punkt: 5, kohl: 5 }) && befund.fest === 12, `Primadonna: Neues kommt nicht an seiner Stelle: ${JSON.stringify([befund.neu, befund.fest])}`);
    pruefe(befund.eng === 0 && befund.spaet >= 1.1, `Primadonna: Rotes klebt an einem Glas (${befund.eng}) oder kommt zu plötzlich (${befund.spaet} s)`);
    pruefe(befund.kurve[1] > befund.kurve[0] && befund.kurve[6] > befund.kurve[0] * 1.5 && befund.kurve[7] > befund.kurve[0] * 1.2 && befund.kurve[14] > befund.kurve[7] && befund.tol[6] < befund.tol[0] * 0.8,
      `Primadonna: Die Kurve steigt nicht: ${JSON.stringify([befund.kurve, befund.tol])}`);
    pruefe(befund.vorher === 2 && befund.geknuepft === 3, `Primadonna: Ein Fehler zerreisst kein Seil, oder die Arie ohne Fehler knüpft keines an: ${JSON.stringify([befund.vorher, befund.geknuepft])}`);
    pruefe(befund.hoch && befund.hoch.vorher >= 2 && befund.hoch.nachher === 0 && befund.hoch.punkte >= befund.hoch.vorher, `Primadonna: Das gehaltene hohe C räumt die Bühne nicht: ${JSON.stringify(befund.hoch)}`);
    pruefe(befund.kippt > 2.5 && befund.kippt < 3.5 && befund.atem === 1, `Primadonna: Der Atem geht nicht aus oder kommt nicht wieder: ${JSON.stringify([befund.kippt, befund.atem])}`);

    // Finger im Graben und auf der Bühne, Maus und Tasten: Die Stimme steht
    // auf der Höhe, die er zeigt; Loslassen schweigt; ein ganz kurzer Tipp
    // zwischen zwei Proben ist trotzdem ein Ton.
    const eingaben = await seite.evaluate(() => {
      const H = window.LernappPrimadonna, st = H.state, host = document.querySelector("#pri-stage");
      const neu = () => { H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); document.activeElement?.blur?.(); };
      const r = document.querySelector(".pri-canvas").getBoundingClientRect();
      const zeig = (typ, art, y, wo = host) => wo.dispatchEvent(new PointerEvent(typ, { pointerId: 5, pointerType: art, button: 0, clientX: r.left + 200, clientY: r.top + y, bubbles: true }));
      const lauf = (n) => { for (let i = 0; i < n; i += 1) H.takt(1 / 60); };
      const probe = (art, y1, y2) => { neu(); const vor = st.phase; zeig("pointerdown", art, y1); lauf(24); const a = [st.phase, st.S.an, Math.round(st.S.y * 10) / 10]; zeig("pointermove", art, y2); lauf(24); const b = [st.S.an, Math.round(st.S.y * 10) / 10]; zeig("pointerup", art, y2, window); lauf(8); return { vor, a, b, still: st.S.an }; };
      const aus = { graben: probe("touch", H.daumenVon(70), H.daumenVon(80)), buehne: probe("touch", H.yVon(70), H.yVon(80)), maus: probe("mouse", H.yVon(70), H.yVon(80)) };
      neu(); const taste = (t, key) => document.dispatchEvent(new KeyboardEvent(t, { key, bubbles: true, cancelable: true }));
      taste("keydown", " "); lauf(20); const y0 = st.S.y, an = st.S.an; taste("keydown", "ArrowUp"); lauf(20); taste("keyup", "ArrowUp"); const y1 = st.S.y; taste("keydown", "s"); lauf(30); taste("keyup", "s"); const y2 = st.S.y; taste("keyup", " "); lauf(6);
      aus.tasten = { an, hoch: y1 - y0 > 3, runter: y1 - y2 > 3, still: st.S.an };
      neu(); zeig("pointerdown", "touch", H.yVon(75)); zeig("pointerup", "touch", H.yVon(75), window); let kurz = 0; for (let i = 0; i < 12; i += 1) { H.takt(1 / 60); if (st.S.an) kurz += 1; }
      zeig("pointerdown", "touch", H.yVon(78)); zeig("pointerup", "touch", H.yVon(78), window); let zwei = 0; for (let i = 0; i < 12; i += 1) { H.takt(1 / 60); if (st.S.an) zwei += 1; }
      return { ...aus, kurz, zwei, rollt: window.scrollY };
    });
    await seite.waitForTimeout(600);
    const weg = await seite.evaluate(() => getComputedStyle(document.querySelector(".pri-prompt")).opacity);
    pruefe(["graben", "buehne", "maus"].every((w) => { const e = eingaben[w]; return e.vor === "bereit" && e.a[0] === "spiel" && e.a[1] && Math.abs(e.a[2] - 70) < 0.3 && e.b[0] && Math.abs(e.b[1] - 80) < 0.3 && !e.still; })
      && eingaben.tasten.an && eingaben.tasten.hoch && eingaben.tasten.runter && !eingaben.tasten.still && eingaben.kurz >= 1 && eingaben.zwei >= 1 && eingaben.rollt === 0 && weg === "0",
    `Primadonna: Finger, Maus oder Tasten führen die Stimme nicht: ${JSON.stringify([eingaben, weg])}`);

    // Quer dieselbe Welt, derselbe Lauf.
    await seite.setViewportSize({ width: 1180, height: 700 });
    await seite.waitForTimeout(500);
    const quer = await seite.evaluate(() => {
      const H = window.LernappPrimadonna, st = H.state;
      H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); H.autopilot(true); H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) { if (st.autopilot && st.S.t >= 40) H.autopilot(false); H.takt(1 / 60); }
      H.autopilot(false); const S = st.S;
      return { lauf: [S.tick, S.punkte, S.glaeser, S.laeufe, S.arien, S.seile, S.verlust?.wie].join(), hoch: H.view.hoch, breit: H.view.cssW };
    });
    pruefe(quer.breit > 1000 && !quer.hoch && quer.lauf === befund.genau[0], `Primadonna: Quer entsteht ein anderer Lauf als hoch: ${JSON.stringify([quer, befund.genau[0]])}`);

    // Der Leuchter ist gefallen: die Tafel mit der Rechnung.
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForTimeout(1500);
    const tafel = await seite.evaluate(() => {
      const st = window.LernappPrimadonna.state, S = st.S;
      return { phase: st.phase, punkte: st.punkte, zahl: document.querySelector(".cm-result-score")?.textContent, label: document.querySelector(".cm-result-label")?.textContent || "", text: document.querySelector(".cm-result-detail")?.textContent || "", kasse: [...document.querySelectorAll(".cm-result-rechnung > span")].map((t) => t.textContent), kurz: S.glaeser - S.lange, lange: S.lange, laeufe: S.laeufe, arien: S.arien };
    });
    const teile = tafel.kasse.filter((_, i) => i % 2 === 1).slice(0, -1).map((t) => Number(t.replace(/\D/g, "")));
    pruefe(tafel.phase === "ende" && tafel.zahl === String(tafel.punkte) && /Punkte/.test(tafel.label) && tafel.kasse[0] === `${tafel.kurz} Gläser` && tafel.kasse[2] === `${tafel.lange} grosse Gläser × 2` && tafel.kasse.some((t) => /^\d+ Arien? ohne Fehler × 10$/.test(t))
      && tafel.kasse.at(-1) === String(tafel.punkte) && teile.reduce((a, b) => a + b, 0) === tafel.punkte && /^Ein Glas kam heil bei ihr an · «[A-ZÄÖÜa-zè ]+» · \d+ Sekunden$/.test(tafel.text),
    `Primadonna: Nach dem Ende steht keine Tafel mit Rechnung, Grund, Arie und Sekunden: ${JSON.stringify(tafel)}`);
    const ohneRegel = await klassenOhneRegel(seite);
    pruefe(ohneRegel.length === 0, `Primadonna: Klassen ohne Regel: ${ohneRegel.join(", ")}`);
    await kontext.close();
  }
  {
    // Ein eigener Lauf, angeschaut – zweimal: Aufgezeichnet sind die Saat und
    // die Höhe des Fingers alle 33 ms; daraus entsteht dieselbe Arie Schritt
    // für Schritt neu. Gespielt wird ohne WebGL – die einfache Fassung des
    // Bildes muss genauso gehen.
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.addInitScript(() => {
      if (sessionStorage.getItem("__primadonna")) return;
      sessionStorage.setItem("__primadonna", "1");
      localStorage.setItem("mini.name", "Diva");
    });
    await seite.goto(`${BASIS}/primadonna?ohnegl`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappPrimadonna?.view?.cssW > 0 && window.LernappPrimadonna.state.S, null, { timeout: 15000 });
    // Von Hand (mit dem Zeiger): sechzehn Sekunden, wie der Pilot zeigt, mit
    // zittriger Hand – dann schweigt sie.
    const spur = await seite.evaluate(() => {
      const H = window.LernappPrimadonna, st = H.state, host = document.querySelector("#pri-stage"), l = [], P = H.pilot.pilotNeu();
      const r = document.querySelector(".pri-canvas").getBoundingClientRect(); let unten = false;
      const zeig = (typ, y, wo = host) => wo.dispatchEvent(new PointerEvent(typ, { pointerId: 7, pointerType: "touch", button: 0, clientX: r.left + 200, clientY: r.top + y, bubbles: true }));
      H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) {
        const z = st.S.t < 16 ? H.pilot.ziel(st.S, P) : { y: 72, d: 0 }, y = H.yVon(z.y + 0.5 * Math.sin(n * 0.7));
        if (z.d && !unten) { zeig("pointerdown", y); unten = true; } else if (!z.d && unten) { zeig("pointerup", y, window); unten = false; } else if (unten) zeig("pointermove", y);
        H.takt(1 / 60);
        if (!st.endet) l.push([st.S.tick, st.S.punkte, st.S.seile, Math.round(st.S.y * 1e6), st.S.an ? 1 : 0]);
      }
      return l;
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForFunction(() => [...(window.__miniGeister?.keys?.() || [])].some((k) => k.startsWith("primaDonna_")), null, { timeout: 4000 }).catch(() => {});
    const gespielt = await seite.evaluate(() => {
      const st = window.LernappPrimadonna.state, kennung = localStorage.getItem("mini.id"), geist = window.__miniGeister?.get(`primaDonna_${kennung}`) || null;
      let d = null; try { d = JSON.parse(geist?.bahn || "null"); } catch { d = null; }
      const lauf = window.LernappGeist.entpacke(geist?.bahn), toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return { kennung, saat: d?.s ?? null, level: geist?.level || "", aus: lauf?.c ? (lauf.c[lauf.c.length - 1] & 4) === 4 : false, bildlos: window.LernappPrimadonna.bildlos(), punkte: st.punkte, grund: st.grund, glaeser: st.S.glaeser, tick: st.S.tick, klirrt: toene.filter((t) => t === "primadonna.klirr").length, reisst: toene.filter((t) => t === "primadonna.seil").length, sturz: toene.filter((t) => t === "primadonna.sturz").length, kurs: window.LernappPrimadonna.kursText(3) };
    });
    pruefe(gespielt.bildlos && gespielt.kennung && Number.isInteger(gespielt.saat) && gespielt.level === "p1" && gespielt.aus && gespielt.glaeser >= 12 && gespielt.grund === "vorbei" && gespielt.klirrt === gespielt.glaeser && gespielt.reisst === 3 && gespielt.sturz === 1,
      `Primadonna: Der Lauf (ohne WebGL) wird nicht mit Saat, Stimme und Ende hinterlegt (oder es klingt nicht): ${JSON.stringify({ ...gespielt, kurs: undefined })}`);
    await seite.goto(`${BASIS}/primadonna?zuschauen=${gespielt.kennung}`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappPrimadonna?.state?.phase === "zuschauen", null, { timeout: 15000 }).catch(() => {});
    const kurs = await seite.evaluate(() => window.LernappPrimadonna.kursText(3));
    pruefe(kurs === gespielt.kurs, "Primadonna: Beim Zuschauen kommen andere Arien");
    const beobachten = (leeren) => seite.evaluate((leeren) => {
      window.__schau = { aus: 0, tafel: 0, weg: [], zu: false };
      if (leeren && window.ArcadeKlang) window.ArcadeKlang.protokoll.length = 0;
      const st = window.LernappPrimadonna.state;
      const f = () => {
        if (st.phase === "zuschauen" && !st.endet && st.S.tick > 9) window.__schau.weg.push([st.S.tick, st.S.punkte, st.S.seile, Math.round(st.S.y * 1e6), st.S.an ? 1 : 0]);
        if (!window.__schau.aus && st.endet) window.__schau.aus = performance.now();
        const offen = Boolean(document.querySelector(".gz-tafel:not([hidden])"));
        if (!offen) window.__schau.zu = true;
        if (!window.__schau.tafel && window.__schau.zu && offen) window.__schau.tafel = performance.now();
        if (!window.__schau.tafel) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    }, leeren);
    const ansehen = () => seite.evaluate(() => {
      const st = window.LernappPrimadonna.state, toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return { phase: st.phase, punkte: st.punkte, grund: st.grund, glaeser: st.S.glaeser, tick: st.S.tick, endet: st.endet > 0, tafel: Boolean(document.querySelector(".gz-tafel:not([hidden]) .gz-nochmal")), sturz: toene.filter((t) => t === "primadonna.sturz").length, vorTafel: Math.round((window.__schau.tafel || performance.now()) - window.__schau.aus), weg: window.__schau.weg };
    });
    const damals = new Map(spur.map((p) => [p[0], p]));
    const vergleich = (l) => { const beide = l.filter((q) => damals.has(q[0])); return { proben: l.length, gleich: beide.length, anders: beide.filter((q) => q.some((v, i) => v !== damals.get(q[0])[i])).length }; };
    await beobachten(false);
    // Beim Zuschauen singt der Finger nicht mit.
    await seite.mouse.click(100, 300);
    await seite.keyboard.press("ArrowUp");
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const erstes = await ansehen();
    await beobachten(true);
    await seite.click(".gz-nochmal").catch(() => {});
    await seite.waitForFunction(() => window.LernappPrimadonna.state.phase === "zuschauen" && !window.LernappPrimadonna.state.endet, null, { timeout: 4000 }).catch(() => {});
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const zweites = await ansehen();
    [["erste", erstes], ["zweite", zweites]].forEach(([wie, a]) => {
      const neben = vergleich(a.weg);
      pruefe(a.phase === "zuschauen" && a.tafel && a.endet && ["punkte", "grund", "glaeser", "tick"].every((w) => a[w] === gespielt[w]) && a.sturz === 1 && a.vorTafel >= 800 && neben.gleich > 30 && neben.anders === 0,
        `Primadonna: Beim ${wie}n Zuschauen geschieht nicht dasselbe wie gespielt: ${JSON.stringify({ gespielt: { ...gespielt, kurs: undefined }, angeschaut: { ...a, weg: undefined }, neben })}`);
    });
    await kontext.close();
  }
