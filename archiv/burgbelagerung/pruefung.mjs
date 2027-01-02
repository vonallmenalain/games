// Burgbelagerung: der Abschnitt aus scripts/check-spiele.mjs. Er läuft nicht für sich,
// sondern nur dort, zwischen den anderen Abschnitten (er braucht browser, pruefe …).

  // --- 4g109. Burgbelagerung: Drücken schwingt den Arm, Loslassen wirft – früh steil, spät flach ----
  // Eine Buchseite, die lebt: Hasen, Schnecken und Türme ziehen gegen die
  // Burg. Wer die Mauer erreicht, bricht sie; danach entscheidet das Tor. Der
  // Pilot kommt in festen Welten weit, dieselbe Saat gibt denselben Lauf –
  // hoch wie quer; nichts tun, Dauerhalten, Hämmern und blindes Werfen im
  // Gleichtakt scheitern früh und fast ohne Punkte (über den zweiten gleichen
  // Wurf hüpfen die Hasen hinweg). Jeder Angreifer kommt an fester Stelle dazu,
  // und seine Regel gilt: Schnecke nur von oben, Schildkröte nur unten durch, der Turm kippt
  // oben und begräbt, wer folgt. Ohne WebGL malt dasselbe Spiel in 2D weiter.
  {
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.goto(`${BASIS}/burgbelagerung`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappBurgbelagerung?.view?.cssW > 0 && window.LernappBurgbelagerung.state.S, null, { timeout: 12000 });
    const satz = await seite.evaluate(() => document.querySelector(".bur-prompt")?.textContent || "");
    const befund = await seite.evaluate(() => {
      const H = window.LernappBurgbelagerung;
      const { K, kern, pilot } = H;
      const st = H.state;
      // Das Bild läuft nur, wenn wir es wollen: Hier zählt, was gerechnet wird.
      window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0;
      const spiel = (saat, bis) => {
        H.halte(saat);
        document.querySelector(".cm-bar-left .cm-icon-again").click();
        H.autopilot(true);
        H.losGehts();
        for (let n = 0; n < 1e5 && !st.endet; n += 1) {
          if (st.autopilot && st.S.ms >= bis) { H.autopilot(false); st.folge.length = 0; if (st.S.haelt) st.folge.push(2); }
          H.takt(1 / 60);
        }
        const S = st.S;
        return { punkte: st.punkte, treffer: S.treffer, wuerfe: S.wuerfe, tuerme: S.tuerme, seite: S.k, grund: S.grund, tick: S.tick };
      };
      const genau = [2, 3, 6, 14].map((i) => spiel(i * 7919, 60000));
      const nochmal = spiel(2 * 7919, 60000);
      H.autopilot(false);

      // Am Kern, ohne Bild.
      const lauf = (saat, spieler, bis = 200000) => {
        const S = kern.neuerLauf(kern.neueWelt(saat));
        while (!S.aus && S.ms < bis) kern.schritt(S, spieler(S));
        return { ms: S.ms, punkte: S.punkte };
      };
      const mitte = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];
      const saaten = Array.from({ length: 12 }, (_, i) => 1000 + i * 7919);
      const mensch = (o) => { const l = saaten.map((s, i) => { const p = pilot.pilotNeu({ saat: i + 1, ...o }); return lauf(s, (S) => pilot.hand(S, p)); }); return { zeit: Math.round(mitte(l.map((x) => x.ms)) / 1000), punkte: mitte(l.map((x) => x.punkte)), laengste: Math.round(Math.max(...l.map((x) => x.ms)) / 1000) }; };
      const stufen = { neuling: mensch({ hand: 0.075, gefuehl: 0.13, lernt: 16, sicht: 0.5, pause: 0.5, neu: 1.1, flach: 0.25, weiss: 0 }), geuebt: mensch({ hand: 0.04, gefuehl: 0.03, lernt: 8, sicht: 0.35, pause: 0.2, neu: 0.25 }) };
      const alle = (spieler) => { const l = saaten.slice(0, 8).map((s) => lauf(s, spieler())); return { zeit: Math.round(Math.max(...l.map((x) => x.ms)) / 1000), punkte: Math.max(...l.map((x) => x.punkte)) }; };
      const takt = (n) => () => (S) => (S.haelt ? (S.arm === "schwung" && S.n + 1 >= n ? 2 : 0) : S.arm === "bereit" ? 1 : 0);
      const dumm = { nichts: alle(() => () => 0), halten: alle(() => (S) => (S.haelt ? 0 : 1)), tippen: alle(takt(8)) };

      // Blind im Gleichtakt: immer dieselbe Haltezeit, 0,2 bis 1,3 s, so
      // schnell es geht, mit Pausen oder mit zittriger Hand (30 ms), je dreissig
      // Welten – das Schlimmste zählt.
      const welten = Array.from({ length: 30 }, (_, i) => 1000 + i * 7919);
      const gleich = (halt, pause, zittern) => {
        const warte = Math.round(pause / kern.DT);
        const l = welten.map((s) => { const w = kern.wuerfel(s); let lag = 0, seit = 0, n = 0;
          const neu = () => { n = Math.max(1, Math.round((halt + zittern * Math.sqrt(-2 * Math.log(Math.max(1e-9, w()))) * Math.cos(6.2832 * w())) / kern.DT)); };
          neu();
          return lauf(s, (S) => {
          if (S.haelt) { if (S.arm === "schwung" || S.arm === "rueck") lag += 1; if (lag < n) return 0; lag = seit = 0; neu(); return 2; }
          seit += 1;
          return seit > warte && (S.arm === "bereit" || (S.arm === "laden" && S.n >= K.LADEN - K.LADEN_F)) ? 1 : 0;
        }); });
        return { zeit: mitte(l.map((x) => x.ms)) / 1000, punkte: mitte(l.map((x) => x.punkte)), zeitMax: Math.max(...l.map((x) => x.ms)) / 1000, punkteMax: Math.max(...l.map((x) => x.punkte)) };
      };
      const schlimmstes = (pausen, zittern) => {
        const r = { zeit: 0, punkte: 0, zeitMax: 0, punkteMax: 0 };
        for (let i = 4; i <= 26; i += 1) for (const pause of pausen) { const b = gleich(i * 0.05, pause, zittern); for (const w of Object.keys(r)) r[w] = Math.max(r[w], Math.round(b[w])); }
        return r;
      };
      const blind = schlimmstes([0, 0.5, 1.2], 0), zittrig = schlimmstes([0, 0.5], 0.03);
      // Warum: Den zweiten gleichen Wurf kennen die Hasen und hüpfen darüber
      // hinweg; ein anderer trifft sie, und nach gut drei Sekunden auch der gleiche.
      const zweiter = (n, spaeter) => {
        const S = kern.neuerLauf(kern.neueWelt(1)); S.gruppe = 1e9; S.feinde.length = 0;
        const hase = (id, x) => ({ id, art: "hase", x, y: 0, b: 0.36, h: 1.45, hp: 1, n: 1, v: 0, ph: 0, steht: 0, kipp: 0, kv: 0, faellt: 0, alt: 9, fern: 0, luft: 0, lade: 0, weg: false, wurf: null, tat: 0, stockt: 0, hopp: -99, weich: 0 });
        // Einer steht weit draussen, damit die Seite nicht umblättert.
        S.feinde.push(hase(899, 60));
        let huepft = 0;
        const wurf = (m) => { for (let i = 0; i < 400 && S.arm !== "bereit"; i += 1) kern.schritt(S, 0); kern.schritt(S, 1); while (S.arm !== "schwung" || S.n + 1 < m) kern.schritt(S, 0); kern.schritt(S, 2); return S.steine.at(-1); };
        const a = wurf(40).bekannt; for (let i = 0; i < spaeter; i += 1) kern.schritt(S, 0);
        const b = wurf(n), P = kern.WURF[n];
        for (let i = 0; i < 260; i += 1) {
          // Sobald der erste Stein liegt, steht einer genau da, wo der zweite einschlägt.
          if (S.feinde.length < 2 && !huepft && !S.treffer && S.steine.every((t) => t === b)) S.feinde.push(hase(900, P.x + P.vx * P.flug * kern.DT));
          kern.schritt(S, 0); huepft += S.ereignis.filter((e) => e.art === "hopp").length;
        }
        return [a, b.bekannt, S.treffer, huepft > 0].join();
      };
      const kennen = { gleich: zweiter(41, 0), anders: zweiter(46, 0), spaeter: zweiter(40, 330) };

      // Neues an fester Stelle: in jeder Welt auf derselben Seite, einzeln.
      const NEU = { hase: 0, schnecke: 1, leiter: 1, turm: 2, kroete: 2, schleuder: 3, storch: 3, ramme: 4, drache: 5 };
      let falsch = 0;
      for (const s of saaten) { const W = kern.neueWelt(s), erst = {}; for (let k = 0; k < 6; k += 1) for (const g of kern.seite(W, k).gruppen) if (!(g.art in erst)) { erst[g.art] = k; if (g.art !== "hase" && g.n !== 1) falsch += 1; } for (const [a, k] of Object.entries(NEU)) if (erst[a] !== k) falsch += 1; }
      const tempo = [0, 2, 5, 9, 14].map((k) => Math.round(kern.seite(kern.neueWelt(5), k).tempo * 100) / 100);

      // Der Wurf: je später losgelassen, desto weiter und flacher.
      const weite = (n) => { const P = kern.WURF[n]; let { x, y, vx, vy } = P, t = 0; while (y > K.R && t < 900) { vy -= K.G * kern.DT; x += vx * kern.DT; y += vy * kern.DT; t += 1; } return { x: Math.round(x * 10) / 10, steil: Math.round(-vy / vx * 100) / 100 }; };
      const bahn = [20, 30, 40, 50].map(weite), flach = [66, 72].map(weite);
      // Eine leere Welt, ein Angreifer, ein Stein, von Hand gesetzt.
      const probe = (art, o, dazu = []) => {
        const S = kern.neuerLauf(kern.neueWelt(1)); S.gruppe = 1e9; S.feinde.length = 0;
        const A = kern.ART[art], neu = (a, x, id) => ({ id, art: a, x, y: kern.ART[a].luft || 0, b: kern.ART[a].b, h: kern.ART[a].h, hp: kern.ART[a].hp, n: kern.ART[a].n, v: 0, ph: 0, steht: 0, kipp: 0, kv: 0, faellt: 0, alt: 9, fern: 0, luft: kern.ART[a].luft || 0, lade: 0, weg: false, wurf: null, tat: 0, stockt: 0, hopp: -99, weich: 0 });
        S.feinde.push(neu(art, 9, 900)); dazu.forEach(([a, x], i) => S.feinde.push(neu(a, x, 901 + i)));
        S.steine.push({ nr: 0, art: "stein", r: K.R, w: { n: 0 }, wie: "flach", alt: 0, boden: 0, dreh: 0, tabu: -1, tabuBis: 0, n: 0, ...o });
        let prallt = 0;
        for (let i = 0; i < 420 && !S.aus; i += 1) { kern.schritt(S, 0); prallt += S.ereignis.filter((e) => e.art === "prallt").length; if (S.k) break; }
        return { punkte: S.punkte, treffer: S.treffer, prallt, tuerme: S.tuerme, h: A.h };
      };
      const oben = { x: 8.2, y: 6, vx: 1.5, vy: -8 }, unten = { x: 5.5, y: 0.5, vx: 15, vy: 0 };
      const regel = {
        schneckeOben: probe("schnecke", oben), schneckeFlach: probe("schnecke", unten), kroeteOben: probe("kroete", oben), kroeteFlach: probe("kroete", unten),
        reihe: probe("hase", unten, [["hase", 10], ["hase", 11]]), turmOben: probe("turm", { x: 5.5, y: 5.2, vx: 17, vy: 1 }, [["hase", 11.4], ["hase", 12.6]]), turmUnten: probe("turm", unten, [["hase", 11.4]]),
      };
      return { genau, nochmal, stufen, dumm, falsch, tempo, bahn, flach, regel, blind, zittrig, kennen, maler: H.maler() };
    });
    pruefe(/[Gg]edrückt halten/.test(satz) && /Loslassen/.test(satz) && satz.length < 140, `Burgbelagerung: Der Satz vor dem Start erklärt nicht, wie man wirft: «${satz}»`);
    pruefe(befund.genau.every((r) => r.tick * 11 >= 60000 && r.seite >= 2 && r.tuerme >= 1 && r.punkte > r.treffer && r.treffer >= 50 && r.grund !== "")
      && new Set(befund.genau.map((r) => JSON.stringify(r))).size === 4,
      `Burgbelagerung: Der Pilot kommt nicht in jeder Welt über eine Minute, oder die Welten gleichen sich: ${JSON.stringify(befund.genau)}`);
    pruefe(JSON.stringify(befund.nochmal) === JSON.stringify(befund.genau[0]), `Burgbelagerung: Dieselbe Saat gibt nicht denselben Lauf: ${JSON.stringify([befund.genau[0], befund.nochmal])}`);
    const { neuling, geuebt } = befund.stufen;
    pruefe(neuling.zeit >= 9 && neuling.zeit <= 45 && geuebt.zeit >= 45 && geuebt.zeit <= 150 && geuebt.punkte > neuling.punkte * 3 && geuebt.laengste < 260,
      `Burgbelagerung: Die Kurve stimmt nicht mehr (nachgebildete Spieler, Sekunden und Punkte): ${JSON.stringify(befund.stufen)}`);
    pruefe(Object.values(befund.dumm).every((d) => d.zeit <= 18 && d.punkte <= 3), `Burgbelagerung: Nichts tun, Dauerhalten oder Tippen reicht zu weit: ${JSON.stringify(befund.dumm)}`);
    const { blind, zittrig } = befund;
    pruefe(blind.zeit <= 22 && blind.punkte <= 30 && blind.zeitMax <= 30 && blind.punkteMax <= 60 && zittrig.zeit <= 23 && zittrig.punkte <= 30 && zittrig.zeitMax < geuebt.zeit && zittrig.punkteMax < geuebt.punkte,
      `Burgbelagerung: Blindes Werfen im Gleichtakt trägt zu weit (Median und bester Lauf über alle Haltezeiten): ${JSON.stringify({ blind, zittrig, geuebt })}`);
    pruefe(befund.kennen.gleich === "false,true,0,true" && befund.kennen.anders === "false,false,1,false" && befund.kennen.spaeter === "false,false,1,false",
      `Burgbelagerung: Über den zweiten gleichen Wurf hüpfen die Hasen nicht, oder auch über andere: ${JSON.stringify(befund.kennen)}`);
    pruefe(befund.falsch === 0 && befund.tempo.every((v, i, l) => !i || v > l[i - 1]), `Burgbelagerung: Neue Angreifer kommen nicht an fester Stelle, oder das Tempo steigt nicht: ${JSON.stringify([befund.falsch, befund.tempo])}`);
    pruefe(befund.bahn.every((b, i, l) => (!i || (b.x > l[i - 1].x + 1.5 && b.steil < l[i - 1].steil)) && b.steil > 1.15) && befund.flach.every((b) => b.steil < 1),
      `Burgbelagerung: Später loslassen wirft nicht weiter und flacher: ${JSON.stringify([befund.bahn, befund.flach])}`);
    const R = befund.regel;
    pruefe(R.schneckeOben.treffer === 1 && R.schneckeFlach.treffer === 0 && R.schneckeFlach.prallt >= 1 && R.kroeteOben.treffer === 0 && R.kroeteOben.prallt >= 1 && R.kroeteFlach.treffer === 4 && R.kroeteFlach.punkte === 10
      && R.reihe.punkte === 6 && R.turmOben.tuerme === 1 && R.turmOben.treffer === 3 && R.turmOben.punkte === 11 && R.turmUnten.tuerme === 0,
      `Burgbelagerung: Schnecke, Schildkröte, Reihe oder Turm verhalten sich nicht wie beschrieben: ${JSON.stringify(R)}`);

    // Quer dieselbe Welt, derselbe Lauf.
    await seite.setViewportSize({ width: 1180, height: 700 });
    await seite.waitForTimeout(150);
    const quer = await seite.evaluate(() => {
      const H = window.LernappBurgbelagerung, st = H.state;
      H.halte(2 * 7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot(true);
      H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) { if (st.autopilot && st.S.ms >= 60000) { H.autopilot(false); st.folge.length = 0; if (st.S.haelt) st.folge.push(2); } H.takt(1 / 60); }
      H.autopilot(false);
      return { tick: st.S.tick, punkte: st.punkte, grund: st.S.grund, breit: H.view.cssW, hoch: H.view.hoch };
    });
    pruefe(quer.breit > 1000 && !quer.hoch && quer.tick === befund.genau[0].tick && quer.punkte === befund.genau[0].punkte && quer.grund === befund.genau[0].grund,
      `Burgbelagerung: Quer entsteht ein anderer Lauf als hoch: ${JSON.stringify([quer, befund.genau[0]])}`);
    await seite.setViewportSize({ width: 420, height: 760 });
    await seite.waitForTimeout(150);

    // Finger, Maus und Tasten: Drücken startet und schwingt schon, Loslassen
    // wirft; eine gehaltene Taste zählt einmal.
    const eingaben = await seite.evaluate(() => {
      const H = window.LernappBurgbelagerung, st = H.state, host = document.querySelector("#bur-stage");
      const probe = (an, ab) => {
        H.halte(7919);
        document.querySelector(".cm-bar-left .cm-icon-again").click();
        document.activeElement?.blur?.();
        const vor = st.phase;
        an(); an(true);
        const los = st.phase;
        for (let i = 0; i < 24; i += 1) H.takt(1 / 60);
        const arm = st.S.arm;
        ab();
        for (let i = 0; i < 4; i += 1) H.takt(1 / 60);
        return [vor, los, arm, st.S.wuerfe, st.S.steine[0]?.wie, st.S.arm].join();
      };
      const zeig = (art, id) => [(noch) => noch || host.dispatchEvent(new PointerEvent("pointerdown", { pointerId: id, pointerType: art, button: 0, clientX: 200, clientY: 500, bubbles: true })), () => window.dispatchEvent(new PointerEvent("pointerup", { pointerId: id, pointerType: art, clientX: 200, clientY: 500, bubbles: true }))];
      const taste = (k) => [(noch) => document.dispatchEvent(new KeyboardEvent("keydown", { key: k, repeat: Boolean(noch), bubbles: true, cancelable: true })), () => document.dispatchEvent(new KeyboardEvent("keyup", { key: k, bubbles: true }))];
      return { finger: probe(...zeig("touch", 5)), maus: probe(...zeig("mouse", 1)), leer: probe(...taste(" ")), pfeil: probe(...taste("ArrowUp")), rollt: window.scrollY };
    });
    pruefe(["finger", "maus", "leer", "pfeil"].every((e) => eingaben[e] === "bereit,spiel,schwung,1,hoch,laden") && eingaben.rollt === 0,
      `Burgbelagerung: Finger, Maus oder Tasten schwingen und werfen nicht: ${JSON.stringify(eingaben)}`);

    // Geht das WebGL verloren, malt 2D dasselbe weiter – mitten in der Runde.
    const ersatz = await seite.evaluate(() => {
      const H = window.LernappBurgbelagerung, st = H.state;
      H.halte(2 * 7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot(true); H.losGehts();
      for (let i = 0; i < 300; i += 1) H.takt(1 / 60);
      const tick = st.S.tick;
      H.ohneGL();
      for (let i = 0; i < 60 * 14; i += 1) { H.takt(1 / 60); H.malTakt(); }
      H.zeichnen();
      const c = document.querySelector(".bur-canvas"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, farben = new Set();
      for (let i = 0; i < d.length; i += 4 * 97) farben.add((d[i] >> 5) * 64 + (d[i + 1] >> 5) * 8 + (d[i + 2] >> 5));
      return { maler: H.maler(), weiter: st.S.tick > tick, farben: farben.size, seite: st.seite, k: st.S.k };
    });
    pruefe(ersatz.maler === "2d" && ersatz.weiter && ersatz.farben > 40 && ersatz.seite === ersatz.k, `Burgbelagerung: Ohne WebGL geht es nicht in 2D weiter: ${JSON.stringify(ersatz)}`);

    // Nach dem ersten Turm rührt sich niemand mehr: Die Tafel mit der Rechnung.
    await seite.evaluate(() => {
      const H = window.LernappBurgbelagerung, st = H.state;
      window.requestAnimationFrame = window.__raf;
      H.halte(2 * 7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot(true);
      H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) { if (st.autopilot && st.S.tuerme >= 1) { H.autopilot(false); st.folge.length = 0; if (st.S.haelt) st.folge.push(2); } H.takt(1 / 60); }
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 12000 }).catch(() => {});
    await seite.waitForTimeout(1900);
    const tafel = await seite.evaluate(() => {
      const st = window.LernappBurgbelagerung.state, S = st.S;
      return {
        zahl: document.querySelector(".cm-result-score")?.textContent, label: document.querySelector(".cm-result-label")?.textContent || "", text: document.querySelector(".cm-result-detail")?.textContent || "",
        kasse: [...document.querySelectorAll(".cm-result-rechnung > span")].map((t) => t.textContent), phase: st.phase, punkte: st.punkte, treffer: S.treffer, mehr: S.mehr, tuerme: S.tuerme,
        prompt: getComputedStyle(document.querySelector(".bur-prompt")).opacity,
      };
    });
    const kasse = tafel.kasse.join("|");
    pruefe(tafel.phase === "ende" && tafel.zahl === String(tafel.punkte) && /Punkte/.test(tafel.label) && tafel.prompt === "0"
      && kasse === [`${tafel.treffer} Angreifer`, tafel.treffer, "mehrere mit einem Stein", `+ ${tafel.mehr}`, tafel.tuerme === 1 ? "1 Turm gekippt × 5" : `${tafel.tuerme} Türme gekippt × 5`, `+ ${tafel.tuerme * 5}`, "zusammen", tafel.punkte].join("|")
      && tafel.treffer + tafel.mehr + tafel.tuerme * 5 === tafel.punkte && / · \d+ Würfe · \d+ s$/.test(tafel.text),
      `Burgbelagerung: Nach dem Ende steht keine Tafel mit Rechnung, Grund, Würfen und Sekunden: ${JSON.stringify(tafel)}`);
    const ohneRegel = await klassenOhneRegel(seite);
    pruefe(ohneRegel.length === 0, `Burgbelagerung: Klassen ohne Regel: ${ohneRegel.join(", ")}`);
    await kontext.close();
  }
  {
    // Ein eigener Lauf, angeschaut – zweimal: Aufgezeichnet sind nur die Saat
    // und die Griffe; daraus entsteht dieselbe Belagerung Schritt für Schritt
    // neu, mit demselben Klang und demselben Ende.
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.addInitScript(() => {
      if (sessionStorage.getItem("__burg")) return;
      sessionStorage.setItem("__burg", "1");
      localStorage.setItem("mini.name", "Schleudermeisterin");
    });
    await seite.goto(`${BASIS}/burgbelagerung`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappBurgbelagerung?.view?.cssW > 0 && window.LernappBurgbelagerung.state.S, null, { timeout: 12000 });
    // Neun Sekunden wirft eine ungenaue Hand, dann niemand mehr.
    const spur = await seite.evaluate(() => {
      const H = window.LernappBurgbelagerung, st = H.state, l = [];
      window.__raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0;
      H.autopilot({ hand: 0.03, pause: 0.15, saat: 5 });
      H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) {
        if (st.autopilot && st.S.ms > 9000) { H.autopilot(false); st.folge.length = 0; if (st.S.haelt) st.folge.push(2); }
        H.takt(1 / 60);
        const S = st.S;
        if (!st.endet) l.push([S.tick, S.punkte, S.wuerfe, S.feinde.length, Math.round((S.steine[0]?.x || 0) * 1000)]);
      }
      window.requestAnimationFrame = window.__raf;
      return l;
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 12000 }).catch(() => {});
    await seite.waitForFunction(() => [...(window.__miniGeister?.keys?.() || [])].some((k) => k.startsWith("castleSiege_")), null, { timeout: 4000 }).catch(() => {});
    const gespielt = await seite.evaluate(() => {
      const st = window.LernappBurgbelagerung.state, kennung = localStorage.getItem("mini.id"), geist = window.__miniGeister?.get(`castleSiege_${kennung}`) || null;
      let d = null;
      try { d = JSON.parse(geist?.bahn || "null"); } catch { d = null; }
      const lauf = window.LernappGeist.entpacke(geist?.bahn), toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return { kennung, saat: d?.s ?? null, level: geist?.level || "", mitEingabe: Boolean(lauf?.c), punkte: st.punkte, grund: st.grund, wuerfe: st.S.wuerfe, tick: st.S.tick, wurfTon: toene.filter((t) => t === "burgbelagerung.schlinge").length, kurs: window.LernappBurgbelagerung.kursText(12) };
    });
    pruefe(gespielt.kennung && Number.isInteger(gespielt.saat) && gespielt.level === "b1" && gespielt.mitEingabe && gespielt.wuerfe >= 5 && gespielt.punkte >= 2 && gespielt.grund !== "" && gespielt.wurfTon >= 4,
      `Burgbelagerung: Der Lauf wird nicht mit Saat, Griffen und Ende hinterlegt (oder es klingt nicht): ${JSON.stringify({ ...gespielt, kurs: undefined })}`);
    await seite.goto(`${BASIS}/burgbelagerung?zuschauen=${gespielt.kennung}`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappBurgbelagerung?.state?.phase === "zuschauen", null, { timeout: 12000 }).catch(() => {});
    const kurs = await seite.evaluate(() => window.LernappBurgbelagerung.kursText(12));
    pruefe(kurs === gespielt.kurs && kurs.split("\n").length === 13, `Burgbelagerung: Beim Zuschauen kommt ein anderes Heer:\n  gespielt ${gespielt.kurs.slice(0, 300)}\n  angeschaut ${kurs.slice(0, 300)}`);
    const beobachten = () => seite.evaluate(() => {
      window.__schau = { aus: 0, tafel: 0, weg: [], zu: false };
      if (window.ArcadeKlang) window.ArcadeKlang.protokoll.length = 0;
      const st = window.LernappBurgbelagerung.state;
      const f = () => {
        const S = st.S;
        if (st.phase === "zuschauen" && !st.endet && S.tick > 9) window.__schau.weg.push([S.tick, S.punkte, S.wuerfe, S.feinde.length, Math.round((S.steine[0]?.x || 0) * 1000)]);
        if (!window.__schau.aus && st.endet) window.__schau.aus = performance.now();
        const offen = Boolean(document.querySelector(".gz-tafel:not([hidden])"));
        if (!offen) window.__schau.zu = true;
        if (!window.__schau.tafel && window.__schau.zu && offen) window.__schau.tafel = performance.now();
        if (!window.__schau.tafel) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });
    const ansehen = () => seite.evaluate(() => {
      const st = window.LernappBurgbelagerung.state;
      return { phase: st.phase, punkte: st.punkte, grund: st.grund, endet: st.endet > 0, tafel: Boolean(document.querySelector(".gz-tafel:not([hidden]) .gz-nochmal")), wuerfe: st.S.wuerfe, tick: st.S.tick,
        toene: (window.ArcadeKlang?.protokoll || []).length, vorTafel: Math.round((window.__schau.tafel || performance.now()) - window.__schau.aus), weg: window.__schau.weg };
    });
    const damals = new Map(spur.map((p) => [p[0], p]));
    const vergleich = (l) => { const beide = l.filter((q) => damals.has(q[0])); return { proben: l.length, gleich: beide.length, anders: beide.filter((q) => q.some((v, i) => v !== damals.get(q[0])[i])).length }; };
    await beobachten();
    // Beim Zuschauen wirft der Finger nicht.
    await seite.mouse.click(100, 500);
    await seite.keyboard.press(" ");
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const erstes = await ansehen();
    await beobachten();
    await seite.click(".gz-nochmal").catch(() => {});
    await seite.waitForFunction(() => window.LernappBurgbelagerung.state.phase === "zuschauen" && !window.LernappBurgbelagerung.state.endet, null, { timeout: 4000 }).catch(() => {});
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const zweites = await ansehen();
    [["erste", erstes], ["zweite", zweites]].forEach(([wie, a]) => {
      const neben = vergleich(a.weg);
      pruefe(a.phase === "zuschauen" && a.tafel && a.endet && ["punkte", "grund", "wuerfe", "tick"].every((w) => a[w] === gespielt[w]) && a.toene >= 6 && a.vorTafel >= 700 && neben.gleich > 20 && neben.anders === 0,
        `Burgbelagerung: Beim ${wie}n Zuschauen geschieht nicht dasselbe wie gespielt: ${JSON.stringify({ gespielt: { ...gespielt, kurs: undefined }, angeschaut: { ...a, weg: undefined }, neben })}`);
    });
    await kontext.close();
  }
