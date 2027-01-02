// Champagner: der Abschnitt aus scripts/check-spiele.mjs. Er läuft nicht für sich,
// sondern nur dort, zwischen den anderen Abschnitten (er braucht browser, pruefe …).

  // --- 4g106. Champagner: Ein Tablett voller Gläser durch den Ballsaal – nah vorbei, nie dagegen ----
  // Man trägt ein Silbertablett durch einen Ballsaal der Zwanzigerjahre. Auf
  // ihm rutschen, klirren und kippen die Schalen nach echter Physik: Sanft
  // geführt bleiben sie stehen, wer reisst, verliert sie über den Rand. Wer
  // die Hand hebt, nimmt im Vorbeigehen eines (die Serie zählt +1 bis +5, ein
  // gefallenes setzt sie zurück), an der Bar kommen neue. Neues kommt einzeln
  // an fester Stelle; jede Reihe lässt eine Gasse frei. Der Pilot trägt in
  // vier Sälen eine Minute lang; dieselbe Saat gibt denselben Lauf – hoch wie
  // quer; Nichtstun, Randstehen und wildes Reissen führen nirgends hin.
  {
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.goto(`${BASIS}/champagner`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappChampagner?.view?.cssW > 0 && window.LernappChampagner.state.S, null, { timeout: 15000 });
    const satz = await seite.evaluate(() => document.querySelector(".cha-prompt")?.textContent || "");
    const befund = await seite.evaluate(() => {
      const H = window.LernappChampagner;
      const { K, kern, pilot } = H;
      const st = H.state;
      const rund = (v, n = 100) => Math.round(v * n) / n;
      // Der Pilot im Spiel selbst – Bild für Bild, wie am Gerät – bis zur
      // Spielzeit bis (ms); dann rührt sich die Hand nicht mehr.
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
        return { punkte: st.punkte, serviert: S.serviert, verloren: S.verloren, bonus: S.bonus, grund: S.grund, tick: S.tick, x: rund(S.x, 1000) };
      };
      const genau = [1, 2].map((i) => spiel(i * 7919, 16000));
      const nochmal = spiel(7919, 16000);
      H.autopilot(false);

      // Am Kern, ohne Bild.
      const wuerfel = (saat) => { let a = saat >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
      const lauf = (saat, hand, bis = 200) => { const S = kern.neuerLauf(kern.neueWelt(wuerfel(saat))); let e = 0; while (!S.aus && S.t < bis) { if (S.tick % K.EIN === 0) e = kern.eingabe(hand(S)); kern.schritt(S, e); } return { t: rund(S.t, 10), punkte: S.punkte, grund: S.grund }; };
      const saaten = Array.from({ length: 12 }, (_, i) => (i + 1) * 104729);
      const mitte = (l, w) => l.map((x) => x[w]).sort((a, b) => a - b)[Math.floor(l.length / 2)];
      const piloten = saaten.slice(0, 4).map((s) => { const P = pilot.pilotNeu(); return lauf(s, (S) => pilot.ziel(S, P), 60); });
      const dumm = {};
      for (const [name, hand] of Object.entries({ nichts: () => 0, links: () => -2, rechts: () => 2, wild: (S) => (Math.floor(S.t / 0.35) % 2 ? 1.6 : -1.6), zittern: (S) => (S.t * 5 % 2 < 1 ? -2 : 2), pendeln: (S) => 1.6 * kern.welle(S.t * 0.4) })) {
        const l = saaten.map((s) => lauf(s, hand)); dumm[name] = { t: mitte(l, "t"), punkte: mitte(l, "punkte"), hoechstens: Math.max(...l.map((x) => x.punkte)) };
      }

      // Neues an fester Stelle, zuerst allein – und immer eine Gasse frei.
      const fehler = { zufrueh: 0, fehlt: 0, dicht: 0, abstand: 0 };
      const AB = { paar: 6, walzer: 13.9, saeule: 21, dackel: 25.4, stufen: 30.4, kellner: 32.9, charleston: 42.9, buehne: 53.9, kanone: 60.4 };
      let engste = 9;
      for (const s of saaten) {
        const W = kern.neueWelt(wuerfel(s)); kern.weltBis(W, 120);
        for (const [art, t] of Object.entries(AB)) { const erste = W.dinge.find((D) => D.art === art); if (!erste) fehler.fehlt += 1; else if (erste.T < t) fehler.zufrueh += 1; }
        const reihen = new Map(); for (const D of W.dinge) if (D.r) reihen.set(D.T, [...(reihen.get(D.T) || []), D]);
        const zeiten = [...reihen.keys()].sort((a, b) => a - b);
        zeiten.forEach((T, i) => { if (i) engste = Math.min(engste, T - zeiten[i - 1]); });
        for (const [T, l] of reihen) { let frei = 0, lauf2 = 0; for (let x = -K.BREIT; x <= K.BREIT; x += 0.02) { if (l.every((D) => Math.abs(kern.xVon(D, T) - x) > D.r + K.KOERPER)) lauf2 += 0.02; else lauf2 = 0; frei = Math.max(frei, lauf2); } if (frei < 0.4) fehler.dicht += 1; }
      }

      // Das Tablett: ein leerer Saal, die Hand geht s Meter in d Sekunden.
      const leer = () => { const W = kern.neueWelt(wuerfel(5)); W.dinge.length = 0; W.t = 1e6; return W; };
      const zug = (s, d) => { const S = kern.neuerLauf(leer()); let klirr = 0; S.tick = 3000; S.t = 33; while (S.t < 36.4 && !S.aus) { const u = S.t - 33; kern.schritt(S, kern.eingabe(-s / 2 * Math.min(1, u / 1.2) + s * Math.min(1, Math.max(0, (u - 1.9) / d)))); klirr += S.ereignis.filter((e) => e.art === "klirr").length; } return { verloren: S.verloren, klirr }; };
      const tablett = { sanft: zug(1, 0.45), scharf: zug(2, 0.3) };
      // Die Serie: +1, +2 … bis +5; ein gefallenes Glas setzt sie zurück.
      const S1 = kern.neuerLauf(leer()), plus = [];
      for (let i = 0; i < 6; i += 1) S1.nach.push({ art: 0, s: i % 2 ? 1 : -1 });
      while (S1.t < 1.5) kern.schritt(S1, 0);
      for (let i = 0; i < 7; i += 1) { S1.W.dinge.push({ nr: 100 + i, art: "gast", T: S1.t + 0.05, bis: 0, x: 0.7, s: 1, r: 0, zu: 0 }); for (let k = 0; k < 9; k += 1) { kern.schritt(S1, 0); for (const e of S1.ereignis) if (e.art === "serviert") plus.push(e.plus); } if (i === 5) { const G = S1.G[0]; G.k = 1; kern.schritt(S1, 0); } }
      const serie = { plus, verloren: S1.verloren, punkte: S1.punkte, summe: S1.serviert + S1.bonus };
      // Der Gast daneben, der Zusammenstoss, die Bar.
      const mit = (D, x, bis = 1) => { const S = kern.neuerLauf(leer()); S.W.dinge.push({ nr: 7, bis: 0, s: 1, r: 0, zu: 0, saat: 1, T: 0.8, ...D }); while (S.t < bis && !S.aus) kern.schritt(S, kern.eingabe(x)); return S; };
      const dinge = { nah: mit({ art: "gast", x: 0.9 }, 0).serviert, fern: mit({ art: "gast", x: 1.3 }, 0).serviert, stoss: mit({ art: "paar", x: 0.3, r: K.RAD.paar }, 0).grund, vorbei: mit({ art: "paar", x: 0.75, r: K.RAD.paar }, 0).grund, bar: mit({ art: "bar", x: 2.55, bis: 1.9, wie: "schalen" }, 1.3, 2.4).G.length, ohne: mit({ art: "bar", x: 2.55, bis: 1.9, wie: "schalen" }, 0, 2.4).G.length };
      // Sanft gewiegt stossen alle an: Der Saal hebt das Glas, der nächste
      // Gast nimmt es auch von weitem.
      const S2 = kern.neuerLauf(leer()); let prosit = 0; S2.tick = 3000; S2.t = 33;
      while (S2.t < 39 && !prosit) { kern.schritt(S2, kern.eingabe(0.2 * kern.welle(S2.t * 1.6))); prosit = S2.ereignis.filter((e) => e.art === "prosit").length; }
      S2.W.dinge.push({ nr: 9, art: "gast", T: S2.t + 0.1, bis: 0, x: 2.3, s: 1, r: 0, zu: 0 }); for (let k = 0; k < 15; k += 1) kern.schritt(S2, 0);
      const akkord = { prosit, weit: S2.serviert };
      return { genau, nochmal, piloten, dumm, fehler, engste: rund(engste), tempo: [0, 30, 60, 120, 200].map((t) => rund(kern.tempo(t))), tablett, serie, dinge, akkord, webgl: H.bild.ok };
    });
    pruefe(/Hand hebt/.test(satz) && /Glas/.test(satz) && /links und rechts/.test(satz) && satz.length < 170, `Champagner: Der Satz vor dem Start erklärt das Spiel nicht: «${satz}»`);
    pruefe(befund.genau.every((r) => r.tick * 11 >= 16000 && r.serviert >= 5 && r.punkte === r.serviert + r.bonus && r.grund) && JSON.stringify(befund.genau[0]) !== JSON.stringify(befund.genau[1]),
      `Champagner: Der Pilot trägt nicht in jedem Saal 16 Sekunden lang, oder die Säle gleichen sich: ${JSON.stringify(befund.genau)}`);
    pruefe(JSON.stringify(befund.nochmal) === JSON.stringify(befund.genau[0]), `Champagner: Dieselbe Saat gibt nicht denselben Lauf: ${JSON.stringify([befund.genau[0], befund.nochmal])}`);
    pruefe(befund.piloten.filter((p) => p.t >= 60).length >= 3 && befund.piloten.every((p) => p.punkte >= 25), `Champagner: Der Pilot kommt nicht über eine Minute: ${JSON.stringify(befund.piloten)}`);
    const d = befund.dumm;
    pruefe(d.nichts.t < 10 && d.wild.t < 8 && d.wild.punkte <= 3 && d.pendeln.t < 12 && Object.values(d).every((x) => x.punkte <= 6 && x.t < 30 && x.hoechstens <= 16),
      `Champagner: Nichtstun, Randstehen, Pendeln oder wildes Reissen reicht zu weit: ${JSON.stringify(d)}`);
    pruefe(Object.values(befund.fehler).every((n) => n === 0) && befund.engste >= 0.5, `Champagner: Neues kommt nicht an fester Stelle, oder eine Reihe lässt keine Gasse: ${JSON.stringify([befund.fehler, befund.engste])}`);
    pruefe(befund.tempo.every((v, i) => i === 0 || v > befund.tempo[i - 1]) && befund.tempo[4] > 3 * befund.tempo[0], `Champagner: Es wird nicht zügig schneller: ${befund.tempo}`);
    pruefe(befund.tablett.sanft.verloren === 0 && befund.tablett.scharf.verloren >= 1 && befund.tablett.scharf.klirr >= 1, `Champagner: Sanft geführt fallen Gläser, oder ein Ruck kostet keines: ${JSON.stringify(befund.tablett)}`);
    pruefe(befund.serie.plus.join() === "1,2,3,4,5,5,1" && befund.serie.verloren === 1 && befund.serie.punkte === 21 && befund.serie.summe === 21, `Champagner: Die Serie zählt nicht +1 bis +5 oder beginnt nach einem gefallenen Glas nicht von vorn: ${JSON.stringify(befund.serie)}`);
    pruefe(befund.dinge.nah === 1 && befund.dinge.fern === 0 && befund.dinge.stoss === "paar" && befund.dinge.vorbei === "" && befund.dinge.bar >= 7 && befund.dinge.ohne === 5, `Champagner: Gast, Tanzpaar oder Bar verhalten sich nicht wie beschrieben: ${JSON.stringify(befund.dinge)}`);
    pruefe(befund.akkord.prosit === 1 && befund.akkord.weit === 1, `Champagner: Stossen alle Gläser an, stösst der Saal nicht mit an: ${JSON.stringify(befund.akkord)}`);

    // Quer derselbe Saal, derselbe Lauf.
    await seite.setViewportSize({ width: 1180, height: 700 });
    await seite.waitForTimeout(200);
    const quer = await seite.evaluate(() => {
      const H = window.LernappChampagner, st = H.state;
      H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); H.autopilot(true); H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) { if (st.autopilot && st.S.ms >= 16000) H.autopilot(false); H.takt(1 / 60); }
      H.autopilot(false);
      return { tick: st.S.tick, punkte: st.punkte, grund: st.S.grund, breit: H.view.cssW, hoch: H.view.hoch };
    });
    pruefe(quer.breit > 1000 && !quer.hoch && quer.tick === befund.genau[0].tick && quer.punkte === befund.genau[0].punkte && quer.grund === befund.genau[0].grund, `Champagner: Quer entsteht ein anderer Lauf als hoch: ${JSON.stringify([quer, befund.genau[0]])}`);
    await seite.setViewportSize({ width: 420, height: 760 });
    await seite.waitForTimeout(200);

    // Finger (relativ, ohne Sprung), Maus und Tasten führen; was man nicht
    // berührt, bewegt sich nicht.
    const eingaben = await seite.evaluate(() => {
      const H = window.LernappChampagner, st = H.state, host = document.querySelector("#cha-stage");
      const neu = () => { H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); document.activeElement?.blur?.(); return st.phase; };
      const zeig = (typ, art, x) => (typ === "pointerdown" ? host : window).dispatchEvent(new PointerEvent(typ, { pointerId: art === "mouse" ? 1 : 5, pointerType: art, button: 0, clientX: x, clientY: 500, bubbles: true }));
      const takte = (n) => { for (let i = 0; i < n; i += 1) H.takt(1 / 60); };
      const aus = {};
      aus.vor = neu(); zeig("pointerdown", "touch", 330); aus.los = [st.phase, st.hand]; takte(6); zeig("pointermove", "touch", 380); takte(20); aus.rechts = st.S.x; zeig("pointerup", "touch", 380); zeig("pointermove", "touch", 100); takte(10); aus.bleibt = Math.abs(st.S.x - aus.rechts) < 0.15; zeig("pointerdown", "touch", 200); zeig("pointermove", "touch", 110); takte(24); aus.links = st.S.x;
      neu(); zeig("pointerdown", "mouse", 100); aus.mausSprung = st.hand; for (let x = 100; x >= 40; x -= 10) zeig("pointermove", "mouse", x); takte(24); aus.maus = st.S.x;
      neu(); document.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true, cancelable: true })); takte(24); document.dispatchEvent(new KeyboardEvent("keyup", { key: "ArrowRight", bubbles: true })); aus.taste = st.S.x; aus.rollt = window.scrollY;
      return aus;
    });
    pruefe(eingaben.vor === "bereit" && eingaben.los.join() === "spiel,0" && eingaben.rechts > 0.4 && eingaben.bleibt && eingaben.links < eingaben.rechts - 0.7 && eingaben.mausSprung === 0 && eingaben.maus < -0.4 && eingaben.taste > 0.4 && eingaben.rollt === 0,
      `Champagner: Finger, Maus oder Tasten führen das Tablett nicht: ${JSON.stringify(eingaben)}`);
    pruefe(await seite.waitForFunction(() => getComputedStyle(document.querySelector(".cha-prompt")).opacity === "0", null, { timeout: 5000 }).then(() => true).catch(() => false), "Champagner: Der Satz verschwindet beim Spielen nicht");

    // Die Tafel: Zahl, Rechnung, woran es endete und wie lange es ging.
    await seite.evaluate(() => {
      const H = window.LernappChampagner, st = H.state;
      H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); H.autopilot(true); H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) { if (st.autopilot && st.S.ms >= 9000) H.autopilot(false); H.takt(1 / 60); }
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForTimeout(1300);
    const tafel = await seite.evaluate(() => {
      const st = window.LernappChampagner.state;
      return { zahl: document.querySelector(".cm-result-score")?.textContent, label: document.querySelector(".cm-result-label")?.textContent || "", text: document.querySelector(".cm-result-detail")?.textContent || "", kasse: [...document.querySelectorAll(".cm-result-rechnung > span")].map((t) => t.textContent), phase: st.phase, punkte: st.punkte, serviert: st.S.serviert, bonus: st.S.bonus };
    });
    pruefe(tafel.phase === "ende" && tafel.zahl === String(tafel.punkte) && /Punkte/.test(tafel.label) && tafel.kasse[0] === `${tafel.serviert} Gläser serviert` && tafel.kasse[1] === String(tafel.serviert) && tafel.kasse.at(-1) === String(tafel.punkte) && tafel.serviert + tafel.bonus === tafel.punkte && /^(Das letzte|Mit einem|In eine|Über den) .+ · \d+ Sekunden$/.test(tafel.text),
      `Champagner: Nach dem Ende steht keine Tafel mit Gläsern, Serie, Grund und Sekunden: ${JSON.stringify(tafel)}`);
    const ohneRegel = await klassenOhneRegel(seite);
    pruefe(ohneRegel.length === 0, `Champagner: Klassen ohne Regel: ${ohneRegel.join(", ")}`);

    // Ohne WebGL: derselbe Saal, flach gemalt und spielbar.
    await seite.goto(`${BASIS}/champagner?ohnegl`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappChampagner?.view?.cssW > 0 && window.LernappChampagner.state.S, null, { timeout: 15000 });
    const flach = await seite.evaluate(() => {
      const H = window.LernappChampagner, st = H.state;
      H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); H.autopilot(true); H.losGehts(); for (let n = 0; n < 60 * 5; n += 1) H.takt(1 / 60); H.zeichnen(); H.autopilot(false);
      const c = document.querySelector(".cha-hud"), p = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, f = new Set(); for (let i = 0; i < p.length; i += 4 * 97) f.add((p[i] >> 4) * 256 + (p[i + 1] >> 4) * 16 + (p[i + 2] >> 4));
      return { ok: H.bild.ok, farben: f.size, punkte: st.punkte, laeuft: st.phase };
    });
    pruefe(!flach.ok && flach.farben > 30 && flach.punkte >= 1 && flach.laeuft === "spiel", `Champagner: Ohne WebGL fehlt das einfachere Bild: ${JSON.stringify(flach)}`);
    await kontext.close();
  }
  {
    // Ein eigener Lauf, angeschaut – zweimal: Aufgezeichnet sind nur die Saat
    // und die Hand; daraus entsteht derselbe Weg Schritt für Schritt neu, mit
    // denselben Gläsern, denselben Scherben und demselben Ende.
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.addInitScript(() => {
      if (sessionStorage.getItem("__champagner")) return;
      sessionStorage.setItem("__champagner", "1");
      localStorage.setItem("mini.name", "Oberkellnerin");
    });
    await seite.goto(`${BASIS}/champagner`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappChampagner?.view?.cssW > 0 && window.LernappChampagner.state.S, null, { timeout: 15000 });
    // 15 Sekunden der Pilot, dann eine ruckartige Hand, bis es scherbelt.
    const spur = await seite.evaluate(() => {
      const H = window.LernappChampagner, st = H.state, l = [];
      H.autopilot(true); H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) {
        if (st.S.ms > 15000) { if (st.autopilot) H.autopilot(false); st.hand = n % 40 < 20 ? -1.7 : 1.7; }
        H.takt(1 / 60);
        if (!st.endet) l.push([st.S.tick, st.S.punkte, st.S.G.length, Math.round(st.S.x * 1e6)]);
      }
      return l;
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForFunction(() => [...(window.__miniGeister?.keys?.() || [])].some((k) => k.startsWith("champagneTray_")), null, { timeout: 4000 }).catch(() => {});
    const gespielt = await seite.evaluate(() => {
      const st = window.LernappChampagner.state, kennung = localStorage.getItem("mini.id"), geist = window.__miniGeister?.get(`champagneTray_${kennung}`) || null;
      let d = null; try { d = JSON.parse(geist?.bahn || "null"); } catch { d = null; }
      const lauf = window.LernappGeist.entpacke(geist?.bahn), toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return { kennung, saat: d?.s ?? null, level: geist?.level || "", mitEingabe: Boolean(lauf?.a && lauf?.b && lauf?.c), punkte: st.punkte, grund: st.grund, verloren: st.S.verloren, tick: st.S.tick, endeTon: toene.filter((t) => t === "champagner.scherben" || t === "champagner.krach").length > 0, kurs: window.LernappChampagner.kursText(30) };
    });
    pruefe(gespielt.kennung && Number.isInteger(gespielt.saat) && gespielt.level === "c1" && gespielt.mitEingabe && gespielt.punkte >= 1 && gespielt.grund && gespielt.endeTon, `Champagner: Der Lauf wird nicht mit Saat und Hand hinterlegt (oder es klingt nicht): ${JSON.stringify({ ...gespielt, kurs: undefined })}`);
    await seite.goto(`${BASIS}/champagner?zuschauen=${gespielt.kennung}`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappChampagner?.state?.phase === "zuschauen", null, { timeout: 10000 }).catch(() => {});
    const kurs = await seite.evaluate(() => window.LernappChampagner.kursText(30));
    pruefe(kurs === gespielt.kurs && kurs.split("\n").length > 12, `Champagner: Beim Zuschauen ist es ein anderer Saal:\n  gespielt ${gespielt.kurs.slice(0, 200)}\n  angeschaut ${kurs.slice(0, 200)}`);
    const beobachten = () => seite.evaluate(() => {
      window.__schau = { aus: 0, tafel: 0, weg: [], zu: false };
      if (window.ArcadeKlang) window.ArcadeKlang.protokoll.length = 0;
      const st = window.LernappChampagner.state;
      const f = () => {
        if (st.phase === "zuschauen" && !st.endet && st.S.tick > 9) window.__schau.weg.push([st.S.tick, st.S.punkte, st.S.G.length, Math.round(st.S.x * 1e6)]);
        if (!window.__schau.aus && st.endet) window.__schau.aus = performance.now();
        const offen = Boolean(document.querySelector(".gz-tafel:not([hidden])"));
        if (!offen) window.__schau.zu = true;
        if (!window.__schau.tafel && window.__schau.zu && offen) window.__schau.tafel = performance.now();
        if (!window.__schau.tafel) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });
    const ansehen = () => seite.evaluate(() => {
      const st = window.LernappChampagner.state, toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return { phase: st.phase, punkte: st.punkte, grund: st.grund, verloren: st.S.verloren, tick: st.S.tick, tafel: Boolean(document.querySelector(".gz-tafel:not([hidden]) .gz-nochmal")), endeTon: toene.filter((t) => t === "champagner.scherben" || t === "champagner.krach").length > 0, vorTafel: Math.round((window.__schau.tafel || performance.now()) - window.__schau.aus), weg: window.__schau.weg };
    });
    const damals = new Map(spur.map((p) => [p[0], p]));
    await beobachten();
    // Beim Zuschauen führt der Finger nicht.
    await seite.mouse.click(100, 500);
    await seite.keyboard.press("ArrowRight");
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const erstes = await ansehen();
    await beobachten();
    await seite.click(".gz-nochmal").catch(() => {});
    await seite.waitForFunction(() => window.LernappChampagner.state.phase === "zuschauen" && !window.LernappChampagner.state.endet, null, { timeout: 4000 }).catch(() => {});
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const zweites = await ansehen();
    [["erste", erstes], ["zweite", zweites]].forEach(([wie, a]) => {
      const beide = a.weg.filter((q) => damals.has(q[0])), anders = beide.filter((q) => q.some((v, i) => v !== damals.get(q[0])[i])).length;
      pruefe(a.phase === "zuschauen" && a.tafel && a.endeTon && a.vorTafel >= 700 && ["punkte", "grund", "verloren", "tick"].every((w) => a[w] === gespielt[w]) && beide.length > 20 && anders === 0,
        `Champagner: Beim ${wie}n Zuschauen geschieht nicht dasselbe wie gespielt: ${JSON.stringify({ gespielt: { ...gespielt, kurs: undefined }, angeschaut: { ...a, weg: undefined }, proben: beide.length, anders })}`);
    });
    await kontext.close();
  }
