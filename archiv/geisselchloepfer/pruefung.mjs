// Geisselchlöpfer: der Abschnitt aus scripts/check-spiele.mjs. Er läuft nicht für sich,
// sondern nur dort, zwischen den anderen Abschnitten (er braucht browser, pruefe …).

  // --- 4g101. Geisselchlöpfer: Nur der Knall löst Geister auf ----
  // Ein verschneiter Dorfplatz im Nebel, drei Laternen, eine gerechnete
  // Peitsche am Finger. Schlägt die Spitze um, knallt es genau dort; nur das
  // vertreibt die Geister (1 Punkt, mit einem Knall mehrere 1 + 2 + 3 …). Jeder
  // Zug gibt verlässlich einen Knall in seiner Richtung, Rühren kaum einen.
  // Holzmaske, der Schnelle, Kinder, der Wilde Mann, Westwind, Nebelbank,
  // Sternsinger und Hund kommen an fester Stelle dazu. Dieselbe Saat gibt
  // denselben Lauf – hoch wie quer, mit WebGL wie ohne; nichts tun ist nach
  // wenigen Sekunden vorbei.
  {
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.goto(`${BASIS}/geisselchloepfer`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappGeisselchloepfer?.view?.cssW > 0 && window.LernappGeisselchloepfer.state.S, null, { timeout: 8000 });
    const satz = await seite.evaluate(() => document.querySelector(".gei-prompt")?.textContent || "");
    const befund = await seite.evaluate(() => {
      const H = window.LernappGeisselchloepfer, { K, G, kern } = H, st = H.state;
      const rund = (v, n = 100) => Math.round(v * n) / n;
      // Der Pilot im Spiel selbst bis zur Spielzeit bis (ms); dann ruht die Hand.
      const spiel = (saat, bis) => {
        H.halte(saat);
        document.querySelector(".cm-bar-left .cm-icon-again").click();
        H.autopilot(true);
        H.losGehts();
        for (let n = 0; n < 1e5 && !st.endet; n += 1) { if (st.autopilot && st.S.ms >= bis) H.autopilot(false); H.takt(1 / 60); }
        const S = st.S;
        return { punkte: st.punkte, getroffen: S.getroffen, mehr: S.mehr, knalle: S.knalle, grund: S.grund, tick: S.tick };
      };
      const genau = [1, 2, 3].map((i) => spiel(i * 7919, 45000)), nochmal = spiel(7919, 45000);
      H.autopilot(false);

      // Am Kern: zwölf Welten, ohne Bild.
      const welt = (i) => kern.neueWelt(kern.wuerfel(i * 104729));
      const nichts = Array.from({ length: 12 }, (_, i) => { const S = kern.neuerLauf(welt(i + 1)); while (!S.aus && S.ms < 60000) kern.schritt(S); return { ms: S.ms, punkte: S.punkte }; });

      // Die Geissel: ausholen, zuschlagen, zurückziehen – 48 Züge, je Richtung
      // drei Längen und zwei Tempi. Und zehn Sekunden Rühren im Kreis.
      const weich = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * k));
      const zug = (w, vor, tempo) => {
        const P = kern.geisselNeu(), c = Math.cos(w), s = Math.sin(w), aT = 0.15 * tempo, vT = 0.12 * tempo, rT = 0.14 * tempo; let v = 0; const l = [];
        for (let t = 0; t < 0.9; t += 1 / 60) {
          const d = -45 * weich(t / aT) + vor * weich((t - aT) / vT) - vor * 0.4 * weich((t - aT - vT) / rT), x0 = P.hx, y0 = P.hy;
          kern.handZieht(P, c * (d - v) / G.EINH, s * (d - v) / G.EINH, 1 / 60); v = d;
          for (let k = 1; k <= 15; k += 1) { kern.geisselTeil(P, x0 + (P.hx - x0) * k / 15, y0 + (P.hy - y0) * k / 15, 0); if (P.knall) l.push(P.knall); }
        }
        if (!l.length) return { n: 0 };
        const dx = l[0].x - K.SX, dy = l[0].y - K.SY; let f = Math.atan2(dy, dx) - w; f -= 2 * Math.PI * Math.round(f / 2 / Math.PI);
        return { n: l.length, winkel: Math.abs(f) * 57.3, weit: Math.hypot(dx, dy) };
      };
      const zuege = { alle: 0, keiner: 0, einer: 0, schief: 0, weit: {} };
      for (const vor of [75, 100, 135]) { const wl = []; for (let i = 0; i < 8; i += 1) for (const tempo of [0.85, 1.2]) { const z = zug(0.12 + i * 0.41, vor, tempo); zuege.alle += 1; if (!z.n) zuege.keiner += 1; else { if (z.n === 1) zuege.einer += 1; if (z.winkel > 13) zuege.schief += 1; wl.push(z.weit); } } wl.sort((a, b) => a - b); zuege.weit[vor] = rund(wl[Math.floor(wl.length / 2)]); }
      let geruehrt = 0;
      { const P = kern.geisselNeu(); let lx = 45, ly = 0; for (let t = 0; t < 10; t += 1 / 60) { const x = 45 * Math.cos(9 * t), y = 45 * Math.sin(9 * t), x0 = P.hx, y0 = P.hy; kern.handZieht(P, (x - lx) / G.EINH, (y - ly) / G.EINH, 1 / 60); lx = x; ly = y; for (let k = 1; k <= 15; k += 1) { kern.geisselTeil(P, x0 + (P.hx - x0) * k / 15, y0 + (P.hy - y0) * k / 15, 0); if (P.knall) geruehrt += 1; } } }

      // Neues an fester Stelle: der erste jeder Art im eigenen Abschnitt.
      const NEU = { maske: "maske", schnell: "schnell", kinder: "kinder", wind: "wind", nebel: "nebel", stern: "stern", hund: "hund" }, falsch = [];
      let warn = 9e9;
      for (let i = 1; i <= 12; i += 1) {
        const W = welt(i), erst = {};
        for (let k = 0; k < 17; k += 1) {
          const A = kern.welle(W, k);
          for (const d of A.g) erst[d.art] ??= A.typ; for (const u of A.u) erst[u.art] ??= A.typ;
          if (A.wind) erst.wind ??= A.typ; if (A.bank) erst.nebel ??= A.typ;
          if (A.mann && ![5, 11].includes(k)) falsch.push(`Mann in ${k}`);
        }
        for (const [a, typ] of Object.entries(NEU)) if (erst[a] !== typ && !(a === "maske" && erst[a] === "maske")) falsch.push(`${i}: ${a} in ${erst[a]}`);
      }
      warn = K.WARN * K.TAKT_MS;
      const wann = {}; { const W = welt(1); for (let k = 0; k < 13; k += 1) { const A = kern.welle(W, k); wann[A.typ] ??= rund(A.t0, 10); } }
      const kurve = { v: [0, 0.5, 1, 2, 3].map((q) => rund(kern.kurve(K.V, q))), d: [0, 0.5, 1, 2, 3].map((q) => rund(kern.kurve(K.D, q))) };

      // Die Regeln einzeln: Geister werden hingestellt, dann knallt es.
      const leer = () => { const S = kern.neuerLauf(welt(5)); S.A = { ...S.A, g: [], u: [], dauer: 1e9 }; for (let i = 0; i < 40; i += 1) kern.schritt(S); return S; };
      const geist = (S, art, x, y, o = {}) => { const g = { nr: (S.nr += 1), art, z: 0, r: kern.RAD[art], v: 1, amp: 0, ph: 0, x, y, vorX: x, vorY: y, seit: S.tick - 60, warn: 0, leben: art === "maske" ? 2 : 1, blas: 0, u: 0, x0: x, y0: y, x1: x, y1: y, cx: x, cy: y, T: 1e6, t0: S.tick, bieg: 0, ...o }; S.g.push(g); return g; };
      const knall = (S, x, y, v = 95) => { kern.schritt(S, kern.ausZahl(kern.alsZahl({ x, y, v }, 1))); return S.punkte; };
      const regel = {};
      { const S = leer(); geist(S, "husch", 3, 6); regel.einer = knall(S, 3.4, 6.2); regel.wegg = S.g.length; }
      { const S = leer(); geist(S, "husch", 3, 6); geist(S, "husch", 3.8, 6.3); geist(S, "husch", 3.2, 6.9); regel.drei = knall(S, 3.3, 6.4); }
      { const S = leer(); geist(S, "husch", 3, 6); regel.daneben = knall(S, -3, 6); regel.bleibt = S.g.length; }
      { const S = leer(); const g = geist(S, "maske", 3, 6); regel.maske1 = knall(S, 3, 6); regel.entlarvt = g.art === "husch" && S.g.length === 1; for (let i = 0; i < 60; i += 1) kern.schritt(S); regel.maske2 = knall(S, g.x, g.y); regel.maskeWeg = S.g.length === 0; }
      { const S = leer(); S.u.push({ art: "kinder", s: 1, v: 1, x: -3, vorX: -3, t0: S.tick, flieht: 0 }); knall(S, -3, 1.4); regel.kinder = kern.brennen(S); }
      { const S = leer(); S.u.push({ art: "kinder", s: 1, v: 1, x: -3, vorX: -3, t0: S.tick, flieht: 0 }); knall(S, 3, 6.5); regel.kinderFern = kern.brennen(S); }
      { const S = leer(); const g = geist(S, "husch", -4.2, 4.1, { T: 0.01 }); for (let i = 0; i < K.BLASEN + 5; i += 1) kern.schritt(S); regel.ausgeblasen = [S.lat[0].an, kern.brennen(S), g.z !== 0]; }
      { const S = leer(); S.lat[1].an = false; S.mann = { n: 1, t0: S.tick - 400, i: 0, folge: [1, 0, 2], weit: 0.3, tempo: 0.8, weg: 0, traf: -999, bis: S.tick + 900 };
        const o = (i) => kern.mannOrt(S, S.mann, i, S.tick + 1), schlag = (i) => { const p = o(i); knall(S, p.x, p.y); const q = S.punkte; for (let j = 0; j < 50; j += 1) kern.schritt(S); return q; };
        regel.mann = [schlag(0), schlag(1), schlag(0), schlag(2), kern.brennen(S), S.maenner]; }
      { const S = leer(); knall(S, 5, 4); for (let i = 0; i < 28; i += 1) kern.schritt(S); geist(S, "husch", -5, 6.6); regel.ruhig = S.doppelte; knall(S, -5, 4.2); regel.zweiter = [S.doppelte, S.punkte]; }
      return { genau, nochmal, nichts: { zeit: Math.max(...nichts.map((x) => x.ms)), frueh: Math.min(...nichts.map((x) => x.ms)), punkte: Math.max(...nichts.map((x) => x.punkte)) }, zuege, geruehrt, falsch, warn, wann, kurve, regel, grafik: [H.grafik(), Boolean(document.createElement("canvas").getContext("webgl2"))] };
    });
    pruefe(/ausholen/.test(satz) && /Knall/.test(satz) && /Laternen/.test(satz) && satz.length < 150, `Geisselchlöpfer: Der Satz vor dem Start erklärt nicht, wie man schlägt: «${satz}»`);
    pruefe(befund.genau.every((r) => r.tick * 11 >= 45000 && r.getroffen >= 18 && r.punkte >= r.getroffen + r.mehr && r.grund !== "") && befund.genau.some((r) => r.mehr > 0) && new Set(befund.genau.map((r) => JSON.stringify(r))).size === 3,
      `Geisselchlöpfer: Der Pilot kommt nicht in jeder Welt über 45 Sekunden, oder die Welten gleichen sich: ${JSON.stringify(befund.genau)}`);
    pruefe(JSON.stringify(befund.nochmal) === JSON.stringify(befund.genau[0]), `Geisselchlöpfer: Dieselbe Saat gibt nicht denselben Lauf: ${JSON.stringify([befund.genau[0], befund.nochmal])}`);
    pruefe(befund.nichts.zeit < 16000 && befund.nichts.frueh > 6000 && befund.nichts.punkte === 0, `Geisselchlöpfer: Nichts tun reicht zu weit (oder ist sofort vorbei): ${JSON.stringify(befund.nichts)}`);
    const z = befund.zuege;
    pruefe(z.alle === 48 && z.keiner <= 6 && z.einer >= 36 && z.schief <= 5 && z.weit[75] < z.weit[100] && z.weit[100] < z.weit[135] && befund.geruehrt <= 6,
      `Geisselchlöpfer: Ein Zug gibt nicht verlässlich einen Knall in seiner Richtung (länger = weiter), oder Rühren knallt: ${JSON.stringify([z, befund.geruehrt])}`);
    pruefe(befund.grafik[0] === "webgl2" || !befund.grafik[1], `Geisselchlöpfer: Der Rechner kann WebGL 2, gemalt wird aber ohne: ${befund.grafik}`);
    const w = befund.wann;
    pruefe(befund.falsch.length === 0 && befund.warn >= 1100 && w.eins === 0 && w.paar < w.maske && w.maske < w.schnell && w.schnell < w.kinder && w.kinder < w.mann && w.mann < 42 && w.wind < w.nebel && w.nebel < w.stern && w.hund < 110,
      `Geisselchlöpfer: Neues kommt nicht an fester Stelle und zuerst allein, oder der Schnelle ohne Ankündigung: ${JSON.stringify([befund.falsch, befund.warn, w])}`);
    pruefe(befund.kurve.v.every((v, i, l) => !i || v > l[i - 1]) && befund.kurve.d.every((v, i, l) => !i || v < l[i - 1]) && befund.kurve.v[0] <= 1.2 && befund.kurve.d[0] >= 1.8, `Geisselchlöpfer: Die Nacht wird nicht zügig schneller und dichter: ${JSON.stringify(befund.kurve)}`);
    const r = befund.regel;
    pruefe(r.einer === 1 && r.wegg === 0 && r.drei === 6 && r.daneben === 0 && r.bleibt === 1 && r.maske1 === 1 && r.entlarvt && r.maske2 === 2 && r.maskeWeg, `Geisselchlöpfer: Ein Geist zählt nicht 1, drei mit einem Knall 1 + 2 + 3, die Holzmaske zwei Knalle: ${JSON.stringify(r)}`);
    pruefe(r.kinder === 2 && r.kinderFern === 3 && r.ausgeblasen.join() === "false,2,true" && r.mann.join() === "0,2,5,10,3,1" && r.ruhig === 0 && r.zweiter.join() === "1,1",
      `Geisselchlöpfer: Kinder, Ausblasen, die Glocken des Wilden Manns (2, 3, 5 in der Reihenfolge, dann brennt eine Laterne wieder) oder der zweite Knall stimmen nicht: ${JSON.stringify(r)}`);

    // Quer dieselbe Welt, derselbe Lauf.
    await seite.setViewportSize({ width: 1180, height: 700 });
    await seite.waitForTimeout(150);
    const quer = await seite.evaluate(() => {
      const H = window.LernappGeisselchloepfer, st = H.state;
      H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); H.autopilot(true); H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) { if (st.autopilot && st.S.ms >= 45000) H.autopilot(false); H.takt(1 / 60); }
      H.autopilot(false); H.zeichnen();
      return { tick: st.S.tick, punkte: st.punkte, breit: H.view.cssW, hoch: H.view.hoch };
    });
    pruefe(quer.breit > 1000 && !quer.hoch && quer.tick === befund.genau[0].tick && quer.punkte === befund.genau[0].punkte, `Geisselchlöpfer: Quer entsteht ein anderer Lauf als hoch: ${JSON.stringify([quer, befund.genau[0]])}`);
    await seite.setViewportSize({ width: 420, height: 760 });
    await seite.waitForTimeout(150);

    // Finger, Maus und Tasten: Das Aufsetzen startet, der erste Zug knallt.
    const eingaben = await seite.evaluate(() => {
      const H = window.LernappGeisselchloepfer, st = H.state, host = document.querySelector("#gei-stage"), weich = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : 0.5 - 0.5 * Math.cos(Math.PI * k));
      const neu = () => { H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); document.activeElement?.blur?.(); };
      const zeige = (art, typ, x, y) => (typ === "pointerdown" ? host : window).dispatchEvent(new PointerEvent(typ, { pointerId: art === "mouse" ? 1 : 7, pointerType: art, button: 0, clientX: x, clientY: y, bubbles: true }));
      const probe = (art, w) => {
        neu(); const vor = st.phase; zeige(art, "pointerdown", 200, 560); const los = st.phase;
        for (let i = 0; i < 20; i += 1) H.takt(1 / 60);
        const l = [];
        for (let t = 1 / 60; t < 0.8; t += 1 / 60) { const d = -45 * weich(t / 0.15) + 100 * weich((t - 0.15) / 0.12) - 40 * weich((t - 0.27) / 0.14); zeige(art, "pointermove", 200 + Math.cos(w) * d, 560 - Math.sin(w) * d); const n = st.S.knalle; H.takt(1 / 60); if (st.S.knalle > n) l.push(Math.round(Math.atan2(st.S.ky, st.S.kx) * 57.3)); }
        return { vor, los, l };
      };
      const taste = (key, typ = "keydown") => document.dispatchEvent(new KeyboardEvent(typ, { key, bubbles: true, cancelable: true }));
      const aus = { finger: probe("touch", 0.6), maus: probe("mouse", 2.4) };
      neu(); taste("ArrowRight"); const los = st.phase; for (let i = 0; i < 22; i += 1) H.takt(1 / 60); taste("ArrowRight", "keyup"); taste(" "); for (let i = 0; i < 40; i += 1) H.takt(1 / 60);
      aus.tasten = { los, l: st.S.knalle ? [Math.round(Math.atan2(st.S.ky, st.S.kx) * 57.3)] : [] };
      return { ...aus, rollt: window.scrollY };
    });
    const nahe = (l, soll) => l.length === 1 && Math.abs(l[0] - soll) <= 14;
    pruefe(eingaben.finger.vor === "bereit" && eingaben.finger.los === "spiel" && nahe(eingaben.finger.l, 34) && nahe(eingaben.maus.l, 138) && eingaben.tasten.los === "spiel" && eingaben.tasten.l.length === 1 && eingaben.tasten.l[0] < 60 && eingaben.rollt === 0,
      `Geisselchlöpfer: Finger, Maus oder Tasten starten nicht, oder der Zug knallt nicht in seiner Richtung: ${JSON.stringify(eingaben)}`);
    await seite.waitForFunction(() => getComputedStyle(document.querySelector(".gei-prompt")).opacity === "0", null, { timeout: 5000 }).catch(() => {});
    const weg = await seite.evaluate(() => getComputedStyle(document.querySelector(".gei-prompt")).opacity);
    pruefe(weg === "0", `Geisselchlöpfer: Der Satz vor dem Start bleibt stehen: ${weg}`);

    // Nach dem ersten Wilden Mann ruht die Hand: Die Tafel mit der Rechnung.
    await seite.evaluate(() => {
      const H = window.LernappGeisselchloepfer, st = H.state;
      H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); H.autopilot(true); H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) { if (st.autopilot && st.S.maenner >= 1) H.autopilot(false); H.takt(1 / 60); }
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForTimeout(1600);
    const tafel = await seite.evaluate(() => {
      const st = window.LernappGeisselchloepfer.state, S = st.S;
      return { zahl: document.querySelector(".cm-result-score")?.textContent, label: document.querySelector(".cm-result-label")?.textContent || "", text: document.querySelector(".cm-result-detail")?.textContent || "",
        kasse: [...document.querySelectorAll(".cm-result-rechnung > span")].map((t) => t.textContent), phase: st.phase, punkte: st.punkte, geister: S.getroffen, mehr: S.mehr, mann: S.mannPunkte };
    });
    const k = tafel.kasse;
    pruefe(tafel.phase === "ende" && tafel.zahl === String(tafel.punkte) && /Punkte/.test(tafel.label) && tafel.mann === 10 && tafel.mehr > 0 && k.length === 8
      && k[0] === `${tafel.geister} Geister` && k[1] === String(tafel.geister) && k[3] === `+ ${tafel.mehr}` && k[4] === "der Wilde Mann" && k[5] === "+ 10" && k[7] === String(tafel.punkte) && tafel.geister + tafel.mehr + 10 === tafel.punkte
      && /letzte Laterne .* · \d+ Knalle · \d+ s$/.test(tafel.text),
      `Geisselchlöpfer: Nach dem Ende steht keine Tafel mit Geistern, Mehrfachen, Wildem Mann = zusammen, Grund, Knallen und Sekunden: ${JSON.stringify(tafel)}`);
    const ohneRegel = await klassenOhneRegel(seite);
    pruefe(ohneRegel.length === 0, `Geisselchlöpfer: Klassen ohne Regel: ${ohneRegel.join(", ")}`);

    // Ohne WebGL malt die 2D-Leinwand denselben Platz, und es spielt sich gleich.
    await seite.goto(`${BASIS}/geisselchloepfer?ohne-webgl=1`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappGeisselchloepfer?.view?.cssW > 0 && window.LernappGeisselchloepfer.state.S, null, { timeout: 8000 });
    const flach = await seite.evaluate(() => {
      const H = window.LernappGeisselchloepfer, st = H.state;
      H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); H.autopilot(true); H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) { if (st.autopilot && st.S.ms >= 45000) H.autopilot(false); H.takt(1 / 60); if (n % 400 === 0) H.zeichnen(); }
      H.autopilot(false); H.zeichnen();
      const c = document.querySelector(".gei-canvas"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, f = new Set(); for (let i = 0; i < d.length; i += 4004) f.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4));
      return { grafik: H.grafik(), tick: st.S.tick, punkte: st.punkte, farben: f.size };
    });
    pruefe(flach.grafik === "2d" && flach.tick === befund.genau[0].tick && flach.punkte === befund.genau[0].punkte && flach.farben > 20, `Geisselchlöpfer: Ohne WebGL fehlt das Bild, oder es entsteht ein anderer Lauf: ${JSON.stringify([flach, befund.genau[0]])}`);
    await kontext.close();
  }
  {
    // Ein eigener Lauf, angeschaut – zweimal: Aufgezeichnet sind die Saat, die
    // Hand und jeder Knall; daraus entsteht dieselbe Nacht Schritt für Schritt
    // neu, mit denselben Punkten und demselben Ende.
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.addInitScript(() => { if (sessionStorage.getItem("__geissel")) return; sessionStorage.setItem("__geissel", "1"); localStorage.setItem("mini.name", "Chlöpferin"); });
    await seite.goto(`${BASIS}/geisselchloepfer`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappGeisselchloepfer?.view?.cssW > 0 && window.LernappGeisselchloepfer.state.S, null, { timeout: 8000 });
    const spur = await seite.evaluate(() => {
      const H = window.LernappGeisselchloepfer, st = H.state, l = [];
      H.autopilot(true); H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) { if (st.autopilot && st.S.ms >= 16000) H.autopilot(false); H.takt(1 / 60); if (!st.endet) l.push([st.S.tick, st.S.punkte, st.S.knalle, st.S.g.length]); }
      return l;
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForFunction(() => [...(window.__miniGeister?.keys?.() || [])].some((x) => x.startsWith("whipCrack_")), null, { timeout: 4000 }).catch(() => {});
    const gespielt = await seite.evaluate(() => {
      const st = window.LernappGeisselchloepfer.state, kennung = localStorage.getItem("mini.id"), geist = window.__miniGeister?.get(`whipCrack_${kennung}`) || null;
      let d = null; try { d = JSON.parse(geist?.bahn || "null"); } catch { d = null; }
      const lauf = window.LernappGeist.entpacke(geist?.bahn);
      return { kennung, saat: d?.s ?? null, level: geist?.level || "", mitEingabe: Boolean(lauf?.a && lauf?.b && lauf?.c), punkte: st.punkte, grund: st.S.grund, knalle: st.S.knalle, tick: st.S.tick, kurs: window.LernappGeisselchloepfer.kursText(20) };
    });
    pruefe(gespielt.kennung && Number.isInteger(gespielt.saat) && gespielt.level === "g1" && gespielt.mitEingabe && gespielt.knalle >= 6 && gespielt.punkte >= 6 && gespielt.grund !== "",
      `Geisselchlöpfer: Der Lauf wird nicht mit Saat, Hand und Knallen hinterlegt: ${JSON.stringify({ ...gespielt, kurs: undefined })}`);
    await seite.goto(`${BASIS}/geisselchloepfer?zuschauen=${gespielt.kennung}`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappGeisselchloepfer?.state?.phase === "zuschauen", null, { timeout: 8000 }).catch(() => {});
    const kurs = await seite.evaluate(() => window.LernappGeisselchloepfer.kursText(20));
    pruefe(kurs === gespielt.kurs, `Geisselchlöpfer: Beim Zuschauen kommen andere Geister:\n  gespielt ${gespielt.kurs.slice(0, 300)}\n  angeschaut ${kurs.slice(0, 300)}`);
    const beobachten = () => seite.evaluate(() => {
      window.__schau = { aus: 0, tafel: 0, weg: [], zu: false, fern: 0, knalle: 0 };
      const H = window.LernappGeisselchloepfer, st = H.state; let kn = st.S.knalle;
      const f = () => {
        if (st.phase === "zuschauen" && !st.endet && st.S.tick > 9) window.__schau.weg.push([st.S.tick, st.S.punkte, st.S.knalle, st.S.g.length]);
        if (!window.__schau.aus && st.endet) window.__schau.aus = performance.now();
        const offen = Boolean(document.querySelector(".gz-tafel:not([hidden])"));
        if (!offen) window.__schau.zu = true;
        if (!window.__schau.tafel && window.__schau.zu && offen) window.__schau.tafel = performance.now();
        if (!window.__schau.tafel) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });
    const ansehen = () => seite.evaluate(() => { const st = window.LernappGeisselchloepfer.state; return { phase: st.phase, punkte: st.punkte, endet: st.endet > 0, tafel: Boolean(document.querySelector(".gz-tafel:not([hidden]) .gz-nochmal")), knalle: st.S.knalle, tick: st.S.tick, vorTafel: Math.round((window.__schau.tafel || performance.now()) - window.__schau.aus), weg: window.__schau.weg }; });
    const damals = new Map(spur.map((p) => [p[0], p]));
    const vergleich = (l) => { const beide = l.filter((q) => damals.has(q[0])); return { proben: l.length, gleich: beide.length, anders: beide.filter((q) => q.some((v, i) => v !== damals.get(q[0])[i])).length }; };
    await beobachten();
    // Beim Zuschauen lenkt der Finger nicht.
    await seite.mouse.move(100, 500); await seite.mouse.move(300, 300); await seite.keyboard.press(" ");
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const erstes = await ansehen();
    await beobachten();
    await seite.click(".gz-nochmal").catch(() => {});
    await seite.waitForFunction(() => window.LernappGeisselchloepfer.state.phase === "zuschauen" && !window.LernappGeisselchloepfer.state.endet, null, { timeout: 4000 }).catch(() => {});
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const zweites = await ansehen();
    [["erste", erstes], ["zweite", zweites]].forEach(([wie, a]) => {
      const neben = vergleich(a.weg);
      pruefe(a.phase === "zuschauen" && a.tafel && a.endet && ["punkte", "knalle", "tick"].every((x) => a[x] === gespielt[x]), `Geisselchlöpfer: Beim ${wie}n Zuschauen geschieht nicht dasselbe wie gespielt: ${JSON.stringify({ gespielt: { ...gespielt, kurs: undefined }, angeschaut: { ...a, weg: undefined } })}`);
      pruefe(a.vorTafel >= 700 && neben.gleich > 40 && neben.anders === 0, `Geisselchlöpfer: Beim ${wie}n Zuschauen fehlt das Ende vor der Tafel, oder ein Knall fällt in einen anderen Schritt: ${JSON.stringify({ ...a, weg: undefined, neben })}`);
    });
    await kontext.close();
  }
