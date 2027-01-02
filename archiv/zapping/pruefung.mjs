// Zapping: der Abschnitt aus scripts/check-spiele.mjs. Er läuft nicht für sich,
// sondern nur dort, zwischen den anderen Abschnitten (er braucht browser, pruefe …).

  // --- 4g97. Zapping: Grosis Fernseher schaltet um, jeder Kanal verlangt etwas anderes ----
  // Alle paar Sekunden ein anderer Kanal mit einer Aufgabe in einem Wort:
  // SPRING!, WINKE!, FINGER WEG! Geschafft gibt 10 Punkte und bis zu 5 für
  // Genauigkeit, Tempo oder Mut; daneben kostet eine von drei Sicherungen.
  // Alle sechs Kanäle kommt die Sendepause (schneller, schwerer), alle zwölf
  // ein Spielfilm (viele Punkte, eine neue Sicherung). Der eingebaute Pilot
  // schafft jeden Kanal auf jeder Stufe, wer nichts tut oder wild drückt,
  // fast keinen (ausser «Finger weg»); nachgebildete Menschen liegen
  // dazwischen, und wer genauer spielt, kommt weiter.
  {
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.goto(`${BASIS}/zapping`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappZapping?.view?.cssW > 0 && window.LernappZapping.state.S, null, { timeout: 8000 });
    const satz = await seite.evaluate(() => document.querySelector(".zap-prompt")?.textContent || "");
    // Vor dem Start zappt das Gerät für sich, ohne Punkte und ohne Lauf.
    await seite.waitForTimeout(500);
    const vorher = await seite.evaluate(() => { const st = window.LernappZapping.state; return { phase: st.phase, schau: (st.schau?.S.ms || 0) > 100, ms: st.S.ms, punkte: st.punkte }; });
    const befund = await seite.evaluate(() => {
      const H = window.LernappZapping;
      const { K, kern, pilot } = H;
      const { KANAL, IDS } = kern;
      // Das Programm über 12 Saaten.
      const fehler = { doppelt: 0, pause: 0, film: 0, tempo: 0, erster: 0 };
      for (let s = 1; s <= 12; s += 1) {
        const P = kern.programm(s * 104729), L = Array.from({ length: 60 }, (_, i) => kern.punkt(P, i));
        const kan = L.filter((p) => p.art === "kanal");
        if (new Set(kan.slice(0, IDS.length).map((p) => p.id)).size !== IDS.length || new Set(kan.slice(IDS.length, IDS.length * 2).map((p) => p.id)).size !== IDS.length) fehler.doppelt += 1;
        if (kan.some((p, i) => i > 0 && p.id === kan[i - 1].id)) fehler.doppelt += 1;
        L.forEach((p, i) => {
          if (p.art === "pause" && (p.k % 6 !== 0 || p.k === 0)) fehler.pause += 1;
          if (p.art === "film" && (p.k % 12 !== 0 || L[i - 1].art !== "pause")) fehler.film += 1;
          if (i > 0 && (p.T < L[i - 1].T || p.stufe < L[i - 1].stufe && p.art !== "kanal" || (p.art === "pause" && p.T <= L[i - 1].T))) fehler.tempo += 1;
        });
        if (L.filter((p) => p.art === "pause").length < 7 || L.filter((p) => p.art === "film").length < 3) fehler.pause += 1;
        if (KANAL[kan[0].id].leicht !== 2) fehler.erster += 1;
      }
      // Ein Kanal für sich: So spielt ihn der Pilot, ein Mensch, niemand …
      const TS = { 1: 1, 2: 1.32, 3: 1.65 };
      const einzeln = (id, st, seed, wer) => {
        const Z = { id, st, film: null, t: 0, f: TS[st] ** KANAL[id].hoch10, dauer: 3, uhr: true, aus: 0, bonus: 0, grund: "", ev: "" };
        KANAL[id].neu(Z, st, kern.wuerfel(seed * 7919 + 13), 0);
        const S = { phase: "kanal", nr: 0, Z, T: TS[st] }, E = { an: false, li: false, re: false, neu: false, liN: false, reN: false, dx: 0, dy: 0, probe: true };
        const v = { an: false, li: false, re: false, zx: 0, zy: 0 };
        let n = 0;
        while (!Z.aus && n < 3000) {
          const e = wer(S, n);
          E.dx = e.zx - v.zx; E.dy = e.zy - v.zy; E.neu = e.an && !v.an; E.liN = e.li && !v.li; E.reN = e.re && !v.re; E.an = e.an; E.li = e.li; E.re = e.re;
          Object.assign(v, { an: e.an, li: e.li, re: e.re, zx: e.zx, zy: e.zy });
          const dt = kern.DT * Z.f; Z.t += dt; Z.ev = "";
          KANAL[id].schritt(Z, dt, E);
          if (!Z.aus && Z.t >= Z.dauer) KANAL[id].ende?.(Z);
          n += 1;
        }
        return { ok: Z.aus > 0, bonus: Z.bonus, s: n * kern.DT, grund: Z.grund };
      };
      const sp = (art) => (seed) => { const P = pilot.pilotNeu({ ...art, saat: seed * 31 + 7 }); return (S) => pilot.ein(P, S); };
      const nichts = () => () => ({ an: false, li: false, re: false, zx: 0, zy: 0 });
      const hammer = (seed) => (S, n) => { const ph = Math.floor((n * 0.011 + seed * 0.0137) * 12), h = ph % 2 === 0, l = Math.floor(ph / 2) % 2 === 0; return { an: h, li: h && l, re: h && !l, zx: 0, zy: 0 }; };
      const GUT = { v: 0.25, s: 0.045, f: 1.7, lese: 0.95, irr: 0.05, kraft: 230, denk: 0.95, erfahren: true };
      const quote = (id, st, wer, n) => { let ok = 0, laenge = 0, bonus = 0, gruende = 0; for (let i = 1; i <= n; i += 1) { const r = einzeln(id, st, i, wer(i)); if (r.ok) { ok += 1; bonus = Math.max(bonus, r.bonus); } else if (r.grund) gruende += 1; laenge = Math.max(laenge, r.s); } return { ok: ok / n, laenge, bonus, gruende: gruende === n - ok }; };
      const pilotLuecken = [], zuLang = [], zuLeicht = [], ohneGrund = [], bonusFalsch = [];
      let mensch = 0, zahl = 0;
      const menschStufe = [0, 0, 0];
      for (const id of IDS) for (const st of [1, 2, 3]) {
        const p = quote(id, st, sp({}), 14);
        if (p.ok < 1) pilotLuecken.push(`${id} ${st}: ${Math.round(p.ok * 100)} %`);
        if (p.laenge > 4.2) zuLang.push(`${id} ${st}: ${p.laenge.toFixed(1)} s`);
        if (p.bonus < 0 || p.bonus > K.BONUS || !Number.isInteger(p.bonus)) bonusFalsch.push(id);
        const n = quote(id, st, nichts, 14), h = quote(id, st, hammer, 14);
        if (!n.gruende || !h.gruende) ohneGrund.push(id);
        if (id !== "knopf" && n.ok > 0.4) zuLeicht.push(`${id} ${st}: nichts ${Math.round(n.ok * 100)} %`);
        // Quizshow: Raten trifft zur Hälfte, mehr nicht.
        if (h.ok > (id === "quiz" ? 0.8 : 0.45)) zuLeicht.push(`${id} ${st}: hämmern ${Math.round(h.ok * 100)} %`);
        const m = quote(id, st, sp(GUT), 14).ok;
        menschStufe[st - 1] += m / IDS.length; mensch += m; zahl += 1;
      }
      // Ganze Läufe am Kern.
      const lauf = (saat, wer) => { const S = kern.neuerLauf(saat * 104729); let n = 0; while (!S.aus && S.ms < 400000) { const e = wer(S, n); e.probe = S.tick % 3 === 0; kern.schritt(S, e); n += 1; } return { t: S.ms / 1000, p: S.punkte, k: S.kanaele, f: S.filme, s: S.sicher, summe: S.kanaele * K.PUNKTE + S.bonus + S.filmPunkte, grund: S.grund }; };
      const mitte = (l) => l.slice().sort((a, b) => a - b)[Math.floor(l.length / 2)];
      const gruppe = (f, n = 25) => { const l = Array.from({ length: n }, (_, i) => lauf(i + 1, f(i + 1))); return { t: Math.round(mitte(l.map((r) => r.t))), tMin: Math.round(Math.min(...l.map((r) => r.t))), tMax: Math.round(Math.max(...l.map((r) => r.t))), p: mitte(l.map((r) => r.p)), k: mitte(l.map((r) => r.k)), stimmt: l.every((r) => r.p === r.summe && r.s === 0 && r.grund) }; };
      const NEU = { v: 0.3, s: 0.07, f: 2.6, lese: 1.25, irr: 0.1, kraft: 170, denk: 1.25 }, KOENNER = { v: 0.22, s: 0.03, f: 1.1, lese: 0.8, irr: 0.025, kraft: 290, denk: 0.8, erfahren: true };
      return {
        K: { SICHER: K.SICHER, PUNKTE: K.PUNKTE, BONUS: K.BONUS }, zahl: IDS.length, worte: IDS.map((id) => KANAL[id].wort), fehler,
        pilotLuecken, zuLang, zuLeicht, ohneGrund, bonusFalsch, mensch: Math.round((mensch / zahl) * 100), menschStufe: menschStufe.map((v) => Math.round(v * 100)),
        neu: gruppe(sp(NEU)), gut: gruppe(sp(GUT)), koenner: gruppe(sp(KOENNER)), pilot: gruppe(sp({}), 4),
        nichts: gruppe(nichts), hammer: gruppe(hammer), dauer: gruppe(() => () => ({ an: true, li: false, re: true, zx: 0, zy: 0 })),
      };
    });
    pruefe(/^Klick oder Leertaste startet\. .+ was das Wort verlangt/.test(satz) && satz.length <= 150 && vorher.phase === "bereit" && vorher.schau && vorher.ms === 0 && vorher.punkte === 0,
      `Zapping: Vor dem Start steht die Regel nicht in einem Satz, oder das Gerät zappt nicht für sich: ${JSON.stringify({ satz, vorher })}`);
    pruefe(befund.zahl >= 20 && befund.worte.every((w) => w.length <= 12 && w === w.toUpperCase()) && Object.values(befund.fehler).every((n) => n === 0),
      `Zapping: Weniger als 20 Kanäle, Wörter zu lang, oder das Programm stimmt nicht (kein Kanal doppelt, bis alle dran waren, Sendepause alle 6, Film alle 12 Kanäle, jede Pause schneller, der erste leicht): ${JSON.stringify({ zahl: befund.zahl, worte: befund.worte, fehler: befund.fehler })}`);
    pruefe(befund.pilotLuecken.length === 0 && befund.zuLang.length === 0 && befund.bonusFalsch.length === 0,
      `Zapping: Der Pilot schafft nicht jeden Kanal auf jeder Stufe, oder einer dauert zu lang: ${JSON.stringify({ luecken: befund.pilotLuecken, lang: befund.zuLang, bonus: befund.bonusFalsch })}`);
    pruefe(befund.zuLeicht.length === 0 && befund.ohneGrund.length === 0,
      `Zapping: Nichtstun oder wildes Drücken löst einen Kanal zu oft, oder es fehlt der Satz, woran es lag: ${JSON.stringify({ leicht: befund.zuLeicht, ohneGrund: befund.ohneGrund })}`);
    pruefe(befund.menschStufe[0] >= 88 && befund.menschStufe[1] < befund.menschStufe[0] + 1 && befund.menschStufe[2] < befund.menschStufe[1] && befund.menschStufe[2] >= 65,
      `Zapping: Ein geübter Mensch (250 ms) schafft die Kanäle nicht meistens, oder sie werden mit der Stufe nicht schwerer: ${JSON.stringify(befund.menschStufe)}`);
    {
      const { neu, gut, koenner, pilot, nichts, hammer, dauer } = befund;
      pruefe([neu, gut, koenner, pilot, nichts, hammer, dauer].every((g) => g.stimmt) && gut.p > neu.p * 1.15 && koenner.p > gut.p * 1.1 && pilot.p > koenner.p
        && neu.t >= 25 && neu.t <= 50 && gut.t >= 50 && gut.t <= 82 && koenner.tMax <= 220 && pilot.tMax <= 330 && [nichts, hammer, dauer].every((g) => g.tMax <= 30 && g.p <= 15),
        `Zapping: Genaue Spieler kommen nicht klar weiter, die Runden sind zu kurz oder zu lang, dumme Strategien lohnen sich, oder die Punkte gehen nicht auf: ${JSON.stringify({ neu, gut, koenner, pilot, nichts, hammer, dauer })}`);
    }

    // Im Spiel selbst, Bild für Bild: Der Pilot spielt 14 Kanäle (mit einem
    // Film), dann tut niemand mehr etwas, bis drei Sicherungen durch sind.
    // Dieselbe Saat gibt denselben Lauf, auch quer.
    const imSpiel = () => seite.evaluate(() => {
      const H = window.LernappZapping, st = H.state;
      H.halte(7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot(true);
      H.losGehts();
      for (let n = 0; n < 2e5 && !st.endet; n += 1) {
        if (st.autopilot && st.S.kanaele >= 14 && st.S.phase === "nach") H.autopilot(false);
        H.takt(1 / 60);
        if (n % 40 === 0) H.zeichnen();
      }
      const S = st.S;
      H.autopilot(false);
      const r = { punkte: st.punkte, kanaele: S.kanaele, bonus: S.bonus, filme: S.filme, film: S.filmPunkte, sicher: S.sicher, grund: st.grund, zuletzt: S.zuletzt, tick: S.tick };
      return { r, breit: H.view.cssW, hoch: H.view.hoch };
    });
    const hoch = await imSpiel();
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForTimeout(1600);
    const tafel = await seite.evaluate(() => {
      const st = window.LernappZapping.state;
      return {
        zahl: document.querySelector(".cm-result-score")?.textContent, label: document.querySelector(".cm-result-label")?.textContent || "", text: document.querySelector(".cm-result-detail")?.textContent || "",
        kasse: [...document.querySelectorAll(".cm-result-rechnung > span")].map((t) => t.textContent), phase: st.phase,
      };
    });
    const ohneRegel = await klassenOhneRegel(seite);
    pruefe(ohneRegel.length === 0, `Zapping: Klassen ohne Regel: ${ohneRegel.join(", ")}`);
    const nochmal = await imSpiel();
    await seite.setViewportSize({ width: 1280, height: 720 });
    await seite.waitForTimeout(150);
    const quer = await imSpiel();
    pruefe(hoch.hoch && !quer.hoch && quer.breit > 1000 && JSON.stringify(hoch.r) === JSON.stringify(nochmal.r) && JSON.stringify(hoch.r) === JSON.stringify(quer.r)
      && hoch.r.kanaele >= 14 && hoch.r.filme === 1 && hoch.r.sicher === 0 && hoch.r.grund,
      `Zapping: Dieselbe Saat gibt nicht denselben Lauf (nochmal, quer), oder der Pilot kommt nicht durch 14 Kanäle und einen Film: ${JSON.stringify({ hoch, nochmal: nochmal.r, quer })}`);
    {
      const k = tafel.kasse, r = hoch.r;
      pruefe(tafel.phase === "ende" && tafel.zahl === String(r.punkte) && /Punkte/.test(tafel.label) && k.length === 8
        && k[0] === `${r.kanaele} Kanäle × 10` && k[1] === String(r.kanaele * 10) && k[2] === "Genau, mutig, schnell" && k[3] === `+ ${r.bonus}` && k[4] === "1 Spielfilm" && k[5] === `+ ${r.film}`
        && k[6] === "zusammen" && k[7] === String(r.punkte) && r.kanaele * 10 + r.bonus + r.film === r.punkte && tafel.text.startsWith(`${r.zuletzt}: ${r.grund} · `) && /· \d+ s · Tempo \d+$/.test(tafel.text),
        `Zapping: Nach dem Ende steht keine Tafel mit Kanäle × 10, Bonus, Spielfilm = zusammen, Kanal, Grund, Sekunden und Tempo: ${JSON.stringify({ tafel, r })}`);
    }
    await seite.setViewportSize({ width: 420, height: 760 });
    await seite.waitForTimeout(150);

    // Finger, Maus und Tasten: Der erste Tipp schaltet ein; tippen, halten,
    // die Bildhälften, ziehen und wischen kommen im Kern an.
    const finger = await seite.evaluate(() => {
      const H = window.LernappZapping, st = H.state, host = document.querySelector("#zap-stage");
      H.halte(7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      document.activeElement?.blur?.();
      const zeig = (art, x, y, id = 5) => (art === "pointerdown" ? host : window).dispatchEvent(new PointerEvent(art, { pointerId: id, pointerType: "touch", clientX: x, clientY: y, bubbles: true }));
      const T = 11 / 1000, takt = (n) => { for (let i = 0; i < n; i += 1) H.takt(T); };
      const taste = (art, key) => document.dispatchEvent(new KeyboardEvent(art, { key, bubbles: true }));
      const vor = st.phase;
      zeig("pointerdown", 200, 400); zeig("pointerup", 200, 400);
      const los = st.phase;
      takt(4);
      // Links halten
      zeig("pointerdown", 60, 500); takt(1);
      const links = { an: H.eingabe.an, li: H.eingabe.li, re: H.eingabe.re };
      takt(5); const haelt = H.eingabe.an;
      zeig("pointerup", 60, 500); takt(2);
      const los2 = H.eingabe.an;
      // Ein Tipp, kürzer als ein Bild, zählt trotzdem.
      zeig("pointerdown", 360, 500); zeig("pointerup", 360, 500); takt(1);
      const kurz = { an: H.eingabe.an, li: H.eingabe.li, re: H.eingabe.re };
      takt(4);
      const x0 = H.eingabe.zx, y0 = H.eingabe.zy;
      zeig("pointerdown", 200, 500); zeig("pointermove", 280, 460); takt(4);
      const zug = { x: H.eingabe.zx - x0, y: H.eingabe.zy - y0 };
      zeig("pointerup", 280, 460); takt(3);
      taste("keydown", " "); takt(1); const leer = H.eingabe.an; taste("keyup", " "); takt(2); const leerAus = H.eingabe.an;
      taste("keydown", "ArrowRight"); takt(1); const pfeil = { li: H.eingabe.li, re: H.eingabe.re }; taste("keyup", "ArrowRight"); takt(2);
      return { vor, los, links, haelt, los2, kurz, zug, leer, leerAus, pfeil, rollt: window.scrollY };
    });
    await seite.waitForFunction(() => getComputedStyle(document.querySelector(".zap-prompt")).opacity === "0", null, { timeout: 5000 }).catch(() => {});
    const weg = await seite.evaluate(() => getComputedStyle(document.querySelector(".zap-prompt")).opacity);
    pruefe(finger.vor === "bereit" && finger.los === "spiel" && finger.links.an && finger.links.li && !finger.links.re && finger.haelt && !finger.los2 && finger.kurz.an && finger.kurz.re && !finger.kurz.li
      && finger.zug.x > 15 && finger.zug.x < 40 && finger.zug.y < -7 && finger.zug.y > -20 && finger.leer && !finger.leerAus && finger.pfeil.re && !finger.pfeil.li && finger.rollt === 0 && weg === "0",
      `Zapping: Tippen, Halten, Bildhälften, Ziehen oder Tasten kommen nicht an (oder der Satz bleibt stehen): ${JSON.stringify({ finger, weg })}`);

    // Jeder Kanal geht mit der Tastatur allein: Der Pilot sagt, was zu tun
    // ist, gedrückt werden Leertaste und Pfeile.
    const tasten = await seite.evaluate(() => {
      const H = window.LernappZapping, st = H.state, { kern } = H;
      const taste = (art, key) => document.dispatchEvent(new KeyboardEvent(art, { key, bubbles: true }));
      const offen = new Set(kern.IDS), geschafft = new Set();
      document.activeElement?.blur?.();
      for (let saat = 1; saat <= 80 && offen.size; saat += 1) {
        H.halte(saat * 7919);
        document.querySelector(".cm-bar-left .cm-icon-again").click();
        // Nur Programme, in denen bald ein Kanal kommt, der noch fehlt.
        if (!Array.from({ length: 9 }, (_, i) => kern.punkt(st.S.P, i)).some((p) => p.art === "kanal" && offen.has(p.id))) continue;
        document.activeElement?.blur?.();
        H.losGehts();
        const P = H.pilot.pilotNeu({}), unten = new Set();
        const soll = (key, an) => { if (an && !unten.has(key)) { unten.add(key); taste("keydown", key); } else if (!an && unten.has(key)) { unten.delete(key); taste("keyup", key); } };
        let zx = 0, zy = 0, x = 0, y = 0, nr = -1, ruhe = 0;
        for (let n = 0; n < 6000 && !st.endet && st.S.nr < 9; n += 1) {
          const S = st.S;
          if (S.phase === "kanal") {
            const A = H.pilot.ein(P, S), g = kern.KANAL[S.Z.id].geste;
            if (nr !== S.nr) { nr = S.nr; zx = A.zx; zy = A.zy; x = H.eingabe.zx; y = H.eingabe.zy; ruhe = 0; }
            if (g === "tipp" || g === "halten" || g === "warten") soll(" ", A.an);
            else if (g === "seiten") { soll("ArrowLeft", A.li); soll("ArrowRight", A.re); } else {
              const dx = (A.zx - zx) - (H.eingabe.zx - x), dy = (A.zy - zy) - (H.eingabe.zy - y);
              if (g === "waag") { soll("ArrowLeft", dx < -2.5); soll("ArrowRight", dx > 2.5); } else if (g === "senk") { soll("ArrowUp", dy < -1.4); soll("ArrowDown", dy > 1.4); } else if (g === "saege") { const k = Math.floor(n / 9) % 2; soll("ArrowLeft", k === 0); soll("ArrowRight", k === 1); } else {
                // Wischen: ein Druck auf den Pfeil, sobald der Pilot zieht.
                ruhe = Math.max(0, ruhe - 1);
                const wx = A.zx - zx, wy = A.zy - zy;
                if (!ruhe && Math.hypot(wx, wy) > 1.5) { const t = Math.abs(wx) > Math.abs(wy) ? (wx > 0 ? "ArrowRight" : "ArrowLeft") : wy > 0 ? "ArrowDown" : "ArrowUp"; taste("keydown", t); taste("keyup", t); ruhe = 60; }
                if (ruhe) { zx = A.zx; zy = A.zy; }
              }
            }
          } else for (const k of [...unten]) soll(k, false);
          H.takt(11 / 1000);
          if (S.phase === "nach" && S.Z.aus > 0 && !S.Z.film) { geschafft.add(S.Z.id); offen.delete(S.Z.id); }
        }
        for (const k of [...unten]) soll(k, false);
      }
      H.halte(null);
      return { offen: [...offen], geschafft: geschafft.size };
    });
    pruefe(tasten.offen.length === 0, `Zapping: Diese Kanäle gehen mit Leertaste und Pfeilen nicht: ${JSON.stringify(tasten)}`);
    await kontext.close();
  }
  {
    // Ein eigener Lauf, angeschaut – zweimal: dieselben Kanäle, dieselben
    // Punkte, dieselben durchgebrannten Sicherungen (mit Klang), am Schluss
    // geht das Gerät aus, dann kommt die Tafel.
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.addInitScript(() => {
      if (sessionStorage.getItem("__zapping")) return;
      sessionStorage.setItem("__zapping", "1");
      localStorage.setItem("mini.name", "Fernsehkater");
    });
    await seite.goto(`${BASIS}/zapping`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappZapping?.view?.cssW > 0 && window.LernappZapping.state.S, null, { timeout: 8000 });
    // Der Pilot spielt fünf Kanäle, dann drückt niemand mehr.
    const spur = await seite.evaluate(() => {
      const H = window.LernappZapping, st = H.state, weg = [];
      H.autopilot(true);
      H.losGehts();
      for (let n = 0; n < 2e5 && !st.endet; n += 1) {
        if (st.autopilot && st.S.kanaele >= 5 && st.S.phase === "nach") H.autopilot(false);
        H.takt(1 / 60);
        if (!st.endet) weg.push([Math.round(st.S.ms), st.S.nr, st.S.phase, st.S.Z ? st.S.Z.t : 0]);
      }
      return weg;
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForFunction(() => [...(window.__miniGeister?.keys?.() || [])].some((k) => k.startsWith("channelZap_")), null, { timeout: 4000 }).catch(() => {});
    const gespielt = await seite.evaluate(() => {
      const st = window.LernappZapping.state, kennung = localStorage.getItem("mini.id"), geist = window.__miniGeister?.get(`channelZap_${kennung}`) || null;
      let d = null;
      try { d = JSON.parse(geist?.bahn || "null"); } catch { d = null; }
      const lauf = window.LernappGeist.entpacke(geist?.bahn);
      const toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return {
        kennung, saat: d?.s ?? null, level: geist?.level || "", mitOrt: Boolean(lauf?.a && lauf?.b && lauf?.c), aus: lauf?.c ? lauf.c[lauf.c.length - 1] & 512 : -1,
        punkte: st.punkte, grund: st.grund, kanaele: st.S.kanaele, bonus: st.S.bonus, nr: st.S.nr,
        gutTon: toene.filter((t) => t === "zapping.gut").length, wegTon: toene.filter((t) => t === "zapping.weg").length, kurs: window.LernappZapping.kursText(30),
      };
    });
    pruefe(gespielt.kennung && Number.isInteger(gespielt.saat) && gespielt.level === "z1" && gespielt.mitOrt && gespielt.aus === 512
      && gespielt.kanaele >= 5 && gespielt.punkte === gespielt.kanaele * 10 + gespielt.bonus && gespielt.grund !== "" && gespielt.gutTon >= 1 && gespielt.wegTon >= 1,
      `Zapping: Der Lauf wird nicht mit Saat, Eingabe und Ende hinterlegt (oder es klingt nicht): ${JSON.stringify({ ...gespielt, kurs: undefined })}`);
    await seite.goto(`${BASIS}/zapping?zuschauen=${gespielt.kennung}`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappZapping?.state?.phase === "zuschauen", null, { timeout: 8000 }).catch(() => {});
    const kurs = await seite.evaluate(() => window.LernappZapping.kursText(30));
    pruefe(kurs === gespielt.kurs && kurs.length > 800, `Zapping: Beim Zuschauen läuft ein anderes Programm:\n  gespielt ${gespielt.kurs.slice(0, 300)}\n  angeschaut ${kurs.slice(0, 300)}`);
    const beobachten = (leeren) => seite.evaluate((leeren) => {
      window.__schau = { aus: 0, tafel: 0, weg: [], zu: false };
      if (leeren && window.ArcadeKlang) window.ArcadeKlang.protokoll.length = 0;
      const st = window.LernappZapping.state;
      const f = () => {
        if (st.phase === "zuschauen" && !st.endet && st.S.ms > 100) window.__schau.weg.push([Math.round(st.S.ms), st.S.nr, st.S.phase, st.S.Z ? st.S.Z.t : 0]);
        if (!window.__schau.aus && st.endet) window.__schau.aus = performance.now();
        const offen = Boolean(document.querySelector(".gz-tafel:not([hidden])"));
        if (!offen) window.__schau.zu = true;
        if (!window.__schau.tafel && window.__schau.zu && offen) window.__schau.tafel = performance.now();
        if (!window.__schau.tafel) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    }, leeren);
    const ansehen = () => seite.evaluate(() => {
      const st = window.LernappZapping.state, toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return {
        phase: st.phase, punkte: st.punkte, grund: st.grund, endet: st.endet > 0, tafel: Boolean(document.querySelector(".gz-tafel:not([hidden]) .gz-nochmal")), kanaele: st.S.kanaele, nr: st.S.nr,
        gutTon: toene.filter((t) => t === "zapping.gut").length, wegTon: toene.filter((t) => t === "zapping.weg").length,
        vorTafel: Math.round((window.__schau.tafel || performance.now()) - window.__schau.aus), weg: window.__schau.weg,
      };
    });
    // Zur selben Spielzeit derselbe Kanal, gleich weit.
    const damals = new Map(spur.map((p) => [p[0], p]));
    const vergleich = (weg) => { const l = weg.filter((q) => damals.has(q[0])); return { proben: weg.length, gleich: l.length, anders: l.filter((q) => { const p = damals.get(q[0]); return p[1] !== q[1] || p[2] !== q[2] || Math.abs(p[3] - q[3]) > 1e-9; }).length }; };
    await beobachten(false);
    // Beim Zuschauen lenkt der Finger nicht.
    await seite.mouse.move(200, 500);
    await seite.mouse.down();
    await seite.mouse.move(200, 300);
    await seite.waitForTimeout(300);
    await seite.mouse.up();
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const erstes = await ansehen();
    await beobachten(true);
    await seite.click(".gz-nochmal").catch(() => {});
    await seite.waitForFunction(() => window.LernappZapping.state.phase === "zuschauen" && !window.LernappZapping.state.endet, null, { timeout: 4000 }).catch(() => {});
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const zweites = await ansehen();
    [["erste", erstes], ["zweite", zweites]].forEach(([wie, a]) => {
      const neben = vergleich(a.weg);
      pruefe(a.phase === "zuschauen" && a.tafel && a.endet && a.punkte === gespielt.punkte && a.grund === gespielt.grund && a.kanaele === gespielt.kanaele && a.nr === gespielt.nr
        && a.gutTon === gespielt.kanaele && a.wegTon === 3 && a.vorTafel >= 400 && neben.gleich > 150 && neben.anders === 0,
        `Zapping: Beim ${wie}n Zuschauen geschieht nicht dasselbe wie gespielt (Kanäle, Punkte, Grund, Klänge, Gerät aus vor der Tafel): ${JSON.stringify({ gespielt: { ...gespielt, kurs: undefined }, angeschaut: { ...a, weg: undefined }, neben })}`);
    });
    await kontext.close();
  }
