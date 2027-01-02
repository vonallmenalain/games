// Trychler: der Abschnitt aus scripts/check-spiele.mjs. Er läuft nicht für sich,
// sondern nur dort, zwischen den anderen Abschnitten (er braucht browser, pruefe …).

  // --- 4g89. Trychler: Die Glocke schwingt hinterher, nur eine schnelle vertreibt ----
  // Altjahrswoche im Haslital: Der Finger führt den Trychler, die schwere
  // Glocke schwingt am Riemen hinterher. Nur eine schnelle Glocke vertreibt
  // Geister, der n-te im selben Schwung zählt n Punkte; wer immer in dieselbe
  // Richtung dreht, dem wickelt sich der Riemen um den Leib. Berührt ihn ein
  // Geist, ist die Runde vorbei. Jede Art kommt zuerst allein, an fester
  // Stelle. Der Pilot spielt in festen Nächten vierzig Sekunden, dieselbe
  // Nacht gibt denselben Lauf – hoch wie quer; stures Kreisen, Rütteln und
  // Stehen scheitern früh; gute Spieler kommen klar weiter als ungeübte.
  {
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.goto(`${BASIS}/trychler`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappTrychler?.view?.cssW > 0 && window.LernappTrychler.state.S, null, { timeout: 8000 });
    const satz = await seite.evaluate(() => document.querySelector(".tyl-prompt")?.textContent || "");
    const befund = await seite.evaluate(() => {
      const H = window.LernappTrychler;
      const { K, kern, pilot } = H;
      const st = H.state;
      const neu = () => { document.querySelector(".cm-bar-left .cm-icon-again").click(); };
      const rund = (v, n = 100) => Math.round(v * n) / n;
      // Der Pilot im Spiel selbst – Bild für Bild, wie am Gerät –, bis er
      // vierzig Sekunden gespielt hat; dann steht er still, bis ihn einer holt.
      const spiel = (saat, bis) => {
        H.halte(saat);
        neu();
        H.autopilot(bis > 0);
        H.losGehts();
        for (let n = 0; n < 3e4 && !st.endet; n += 1) {
          if (st.autopilot && st.S.ms >= bis) H.autopilot(false);
          H.takt(1 / 60);
        }
        const S = st.S;
        return { ms: S.tick * K.TAKT_MS, punkte: st.punkte, geister: S.vertrieben, bozen: S.bozen, bonus: S.bonus, best: S.best, grund: st.grund, x: rund(S.x), y: rund(S.y) };
      };
      const genau = [20, 18, 38, 16].map((s) => spiel(s, 40000));
      const nochmal = spiel(20, 40000);
      const nichts = [1, 2, 3].map((s) => spiel(s, 0));
      H.autopilot(false);

      const wuerfel = (saat) => { let a = saat >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
      // Der Plan über zwölf Nächte: Jede Art kommt zuerst allein, immer zur selben Zeit.
      const plaene = Array.from({ length: 12 }, (_, i) => { const P = kern.neuerPlan(wuerfel((i + 1) * 104729)); P.reicheBis(180000); return P.liste; });
      const ersteZeit = ["irr", "maske", "geiss", "hetz", "bozen"].map((a) => plaene[0].find((p) => p.art === a).t);
      const gleicheZeiten = plaene.every((L) => ["irr", "maske", "geiss", "hetz", "bozen"].every((a, i) => L.find((p) => p.art === a).t === ersteZeit[i]));
      const zuerstAllein = plaene.every((L) => ["maske", "geiss", "bozen"].every((a) => { const p = L.find((q) => q.art === a); return p.dazu === 1 && L.filter((q) => Math.abs(q.t - p.t) < 2500).length === 1; }));
      const dicht = [[0, 30000], [60000, 90000], [120000, 150000]].map(([a, b]) => rund(plaene.reduce((n, L) => n + L.filter((p) => p.t >= a && p.t < b).length, 0) / plaene.length, 10));
      const orte = [0, 20, 40, 70, 100].map((s) => kern.ortBei(s * 1000)).join("");
      const nebel = [40, 68, 90, 110].map((s) => rund(kern.nebel(s * 1000))).join();

      // Am Kern: eine leere Nacht, in die wir Geister stellen.
      const leer = () => kern.neuerLauf({ liste: [], reicheBis() {} });
      const geist = (S, art, x, y, leben = 1) => {
        const A = K.ARTEN[art];
        S.id += 1;
        const F = { id: S.id, art, x, y, vx: 0, vy: 0, nx: 0, ny: 0, r: A.r, w: 0.3, neu: 0, z: "da", t: 0, warte: 0, zx: 1, zy: 0, leben, wankt: 0, weg: false, dreh: 1 };
        S.F.push(F);
        return F;
      };
      const gehe = (S, weg, n) => { const ev = []; for (let i = 0; i < n && !S.aus; i += 1) { const [x, y] = weg(i); kern.schritt(S, kern.eingabe(x, y)); ev.push(...S.ereignis); } return ev; };
      // Eine ruhende Glocke vertreibt nicht: Der Geist geht durch sie hindurch und berührt ihn.
      const S1 = leer();
      gehe(S1, () => [50, 80], 40);
      const vorn = S1.bx >= S1.x ? 1 : -1;
      geist(S1, "irr", S1.x + 16 * vorn, S1.y);
      gehe(S1, () => [50, 80], 200);
      const ruhend = { aus: S1.aus, grund: S1.grund, vertrieben: S1.vertrieben };
      // Ein Ruck hin und zurück: schnell, und drei Geister im selben Schwung zählen 1, 2, 3.
      const S2 = leer();
      gehe(S2, () => [50, 80], 40);
      const hin = (i) => [50 - Math.min(i, 4) * 3 + Math.max(0, Math.min(i - 4, 5)) * 6, 80];
      let spitze = 0;
      const probe = leer();
      gehe(probe, () => [50, 80], 40);
      const bahn = [];
      for (let i = 0; i < 24; i += 1) { const [x, y] = hin(i); kern.schritt(probe, kern.eingabe(x, y)); const v = kern.tempo(probe); spitze = Math.max(spitze, v); bahn.push([probe.bx, probe.by, v, Math.hypot(probe.bx - probe.x, probe.by - probe.y)]); }
      const weit = bahn.filter((b) => b[2] > K.SCHNELL * 1.5 && b[3] > 8);
      const ort = weit[Math.floor(weit.length / 2)] || [70, 80];
      geist(S2, "irr", ort[0], ort[1] - 1); geist(S2, "irr", ort[0] + 0.5, ort[1] + 1); geist(S2, "irr", ort[0] - 0.5, ort[1]);
      S2.F.forEach((F) => { F.z = "kommt"; F.t = -1e6; });
      let scharf = false;
      const reihe = [];
      for (let i = 0; i < 24 && !S2.aus; i += 1) {
        const [x, y] = hin(i);
        if (!scharf && Math.hypot(S2.bx - ort[0], S2.by - ort[1]) < 26 && kern.tempo(S2) > K.SCHNELL) { scharf = true; S2.F.forEach((F) => { F.z = "da"; F.t = 0; F.vx = 0; F.vy = 0; }); }
        kern.schritt(S2, kern.eingabe(x, y));
        S2.ereignis.forEach((e) => { if (e.art === "weg") reihe.push(e.p); });
      }
      const schwung = { spitze: Math.round(spitze), reihe: reihe.join(), punkte: S2.punkte };
      // Stures Drehen wickelt den Riemen auf: Er steckt fest, dann ist er wieder frei.
      const S3 = leer();
      const kreisEv = gehe(S3, (i) => [50 + 6 * Math.cos(i * 0.36), 80 + 6 * Math.sin(i * 0.36)], 260).map((e) => e.art);
      const wickeln = { wirr: kreisEv.filter((a) => a === "wirr").length, frei: kreisEv.filter((a) => a === "frei").length, voll: rund(kern.laenge({ wickel: 0 })), kurz: rund(kern.laenge({ wickel: kern.VOLL_WICKEL })) };

      // Dumme Hände – und drei nachgebildete Spieler.
      const lauf = (saat, hand) => {
        const S = kern.neuerLauf(kern.neuerPlan(wuerfel(saat)));
        const P = typeof hand === "function" ? null : pilot.pilotNeu({ ...hand, saat: saat * 7 + 3 });
        while (!S.aus && S.ms < 300000) { const z = P ? pilot.ziel(S, P) : hand(S.ms / 1000); kern.schritt(S, P ? kern.eingabe(z.x, z.y) : kern.eingabe(z[0], z[1])); }
        return [S.ms / 1000, S.punkte];
      };
      const mitte = (L, j) => { const v = L.map((r) => r[j]).sort((a, b) => a - b); return Math.round(v[Math.floor(v.length / 2)]); };
      const gruppe = (hand, n) => { const L = Array.from({ length: n }, (_, i) => lauf(i + 1, hand)); return { s: mitte(L, 0), p: mitte(L, 1), max: Math.round(Math.max(...L.map((r) => r[0]))) }; };
      const dumm = {
        kreis5: gruppe((t) => [50 + 5 * Math.cos(t * 10), 80 + 5 * Math.sin(t * 10)], 12),
        kreis8: gruppe((t) => [50 + 8 * Math.cos(t * 8.2), 80 + 8 * Math.sin(t * 8.2)], 12),
        ruetteln: gruppe((t) => [50 + 10 * Math.sin(t * 12.6), 80], 12),
        rennen: gruppe((t) => [50 + 40 * Math.cos(t * 2.4), 80 + 65 * Math.sin(t * 2.4)], 12),
      };
      const stufen = { neuling: gruppe(pilot.STUFEN.neuling, 25), geuebt: gruppe(pilot.STUFEN.geuebt, 25), koenner: gruppe(pilot.STUFEN.koenner, 25), pilot: gruppe({}, 8) };
      H.halte(null);
      return { genau, nochmal, nichts, ersteZeit, gleicheZeiten, zuerstAllein, dicht, orte, nebel, ruhend, schwung, wickeln, dumm, stufen };
    });
    pruefe(satz === "Der Trychler läuft zur Maus (oder mit den Pfeiltasten), seine Glocke schwingt am Riemen hinterher. Nur eine schnelle Glocke vertreibt Geister – lass dich nicht berühren.",
      `Trychler: Vor dem Start steht die Regel nicht in zwei Sätzen: ${satz}`);
    pruefe(befund.genau.every((r) => r.ms >= 40000 && r.ms <= 75000 && r.geister >= 14 && r.best >= 2 && r.punkte === r.geister + 2 * r.bozen + r.bonus && /^(irr|hetz|maske|geiss|bozen)$/.test(r.grund))
      && JSON.stringify(befund.nochmal) === JSON.stringify(befund.genau[0]),
      `Trychler: Der Pilot spielt nicht in jeder festen Nacht vierzig Sekunden, die Punkte gehen nicht auf, oder dieselbe Nacht gibt nicht denselben Lauf: ${JSON.stringify({ genau: befund.genau, nochmal: befund.nochmal })}`);
    pruefe(befund.nichts.every((r) => r.punkte === 0 && r.ms < 12000 && r.grund === "irr"),
      `Trychler: Wer nichts tut, wird nicht vom ersten Irrlicht geholt: ${JSON.stringify(befund.nichts)}`);
    pruefe(befund.gleicheZeiten && befund.zuerstAllein && befund.ersteZeit.join() === "500,16000,28200,38600,47600" && befund.dicht[0] < befund.dicht[1] && befund.dicht[1] * 1.4 < befund.dicht[2]
      && befund.orte === "00123" && befund.nebel === "0,1,0,1",
      `Trychler: Die Arten kommen nicht zuerst allein an fester Stelle, die Nacht wird nicht dichter, oder Orte und Nebel stimmen nicht: ${JSON.stringify({ erste: befund.ersteZeit, gleich: befund.gleicheZeiten, allein: befund.zuerstAllein, dicht: befund.dicht, orte: befund.orte, nebel: befund.nebel })}`);
    pruefe(befund.ruhend.aus && befund.ruhend.grund === "irr" && befund.ruhend.vertrieben === 0
      && befund.schwung.spitze >= 130 && befund.schwung.reihe === "1,2,3" && befund.schwung.punkte === 6
      && befund.wickeln.wirr >= 1 && befund.wickeln.frei >= 1 && befund.wickeln.voll === 17 && befund.wickeln.kurz === 7,
      `Trychler: Die ruhende Glocke vertreibt, ein Ruck macht sie nicht schnell, drei im selben Schwung zählen nicht 1 + 2 + 3, oder der Riemen wickelt sich nicht auf: ${JSON.stringify({ ruhend: befund.ruhend, schwung: befund.schwung, wickeln: befund.wickeln })}`);
    {
      const { dumm, stufen: s } = befund;
      pruefe(Object.values(dumm).every((d) => d.s <= 22 && d.p <= 12) && s.neuling.s >= 9 && s.neuling.s <= 34 && s.geuebt.p >= s.neuling.p * 1.3 && s.koenner.p >= s.geuebt.p * 1.2 && s.koenner.s >= s.neuling.s * 1.5
        && s.pilot.s >= s.koenner.s * 1.3 && s.pilot.max <= 230,
        `Trychler: Stures Kreisen, Rütteln oder Rennen kommt zu weit, oder gute Spieler kommen nicht klar weiter als ungeübte: ${JSON.stringify({ dumm, stufen: s })}`);
    }

    // Hoch und quer dieselbe Nacht, derselbe Lauf.
    await seite.setViewportSize({ width: 1280, height: 720 });
    await seite.waitForTimeout(200);
    const quer = await seite.evaluate(() => {
      const H = window.LernappTrychler, st = H.state;
      H.halte(20);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot(true);
      H.losGehts();
      for (let n = 0; n < 3e4 && !st.endet; n += 1) { if (st.autopilot && st.S.ms >= 40000) H.autopilot(false); H.takt(1 / 60); }
      const S = st.S, r2 = (v) => Math.round(v * 100) / 100;
      const r = { ms: S.tick * H.K.TAKT_MS, punkte: st.punkte, geister: S.vertrieben, bozen: S.bozen, bonus: S.bonus, best: S.best, grund: st.grund, x: r2(S.x), y: r2(S.y) };
      return { r, quer: H.view.quer };
    });
    pruefe(quer.quer && JSON.stringify(quer.r) === JSON.stringify(befund.genau[0]),
      `Trychler: Quer entsteht ein anderer Lauf als hoch: ${JSON.stringify({ quer, hoch: befund.genau[0] })}`);
    // Im Querformat liegt die Welt gedreht: Pfeil nach rechts läuft im Bild nach rechts.
    await seite.evaluate(() => { document.querySelector(".cm-bar-left .cm-icon-again").click(); document.activeElement?.blur?.(); });
    await seite.keyboard.down("ArrowRight");
    const querTaste = await seite.evaluate(() => { const H = window.LernappTrychler, st = H.state; const a = H.bildVon(50, 96); for (let i = 0; i < 20; i += 1) H.takt(1 / 60); const b = H.bildVon(st.S.x, st.S.y); return { dx: Math.round(b.x - a.x), dy: Math.round(b.y - a.y) }; });
    await seite.keyboard.up("ArrowRight");
    await seite.setViewportSize({ width: 420, height: 760 });
    await seite.waitForTimeout(200);

    // Der Finger liegt irgendwo und führt den Trychler um seinen Weg, etwas
    // verstärkt; am Rand kehrt er sofort um. Die Pfeiltasten laufen, die Maus
    // zeigt den Ort. Die Seite rollt nicht, der Satz geht weg.
    const finger = await seite.evaluate(() => {
      const H = window.LernappTrychler, st = H.state;
      H.halte(20);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      const host = document.querySelector("#tyl-stage");
      const weiter = (n) => { for (let i = 0; i < n; i += 1) H.takt(1 / 60); };
      const zeig = (art, x, y) => (art === "pointerdown" ? host : window).dispatchEvent(new PointerEvent(art, { pointerId: 5, pointerType: "touch", clientX: x, clientY: y, bubbles: true }));
      const vor = st.phase;
      zeig("pointerdown", 60, 700);
      const los = st.phase, x0 = st.S.x, y0 = st.S.y;
      zeig("pointermove", 100, 700);
      weiter(20);
      const rechts = { x: st.S.x - x0, y: Math.abs(st.S.y - y0), jeE: 40 / H.view.s };
      zeig("pointermove", 100, 640);
      weiter(20);
      const hoch = y0 - st.S.y;
      zeig("pointermove", 2000, 640);
      weiter(60);
      const rand = st.S.x;
      zeig("pointermove", 1960, 640);
      weiter(20);
      const um = rand - st.S.x;
      zeig("pointerup", 1960, 640);
      const steht = st.zx;
      zeig("pointermove", 1700, 640);
      return { vor, los, rechts, hoch, rand, um, losgelassen: st.zx === steht, rollt: window.scrollY };
    });
    await seite.waitForFunction(() => getComputedStyle(document.querySelector(".tyl-prompt")).opacity === "0", null, { timeout: 5000 }).catch(() => {});
    const weg = await seite.evaluate(() => getComputedStyle(document.querySelector(".tyl-prompt")).opacity);
    await seite.evaluate(() => { const H = window.LernappTrychler; H.halte(20); document.querySelector(".cm-bar-left .cm-icon-again").click(); document.activeElement?.blur?.(); });
    await seite.keyboard.down("a");
    const taste = await seite.evaluate(() => { const H = window.LernappTrychler, st = H.state; for (let i = 0; i < 18; i += 1) H.takt(1 / 60); return { phase: st.phase, x: st.S.x }; });
    await seite.keyboard.up("a");
    const maus = await seite.evaluate(() => {
      const H = window.LernappTrychler, st = H.state;
      const r = document.querySelector(".tyl-canvas").getBoundingClientRect();
      const o = H.bildVon(70, 60);
      document.querySelector("#tyl-stage").dispatchEvent(new PointerEvent("pointermove", { pointerId: 1, pointerType: "mouse", clientX: r.left + o.x, clientY: r.top + o.y, bubbles: true }));
      for (let i = 0; i < 50; i += 1) H.takt(1 / 60);
      return { x: st.S.x, y: st.S.y, rollt: window.scrollY };
    });
    pruefe(finger.vor === "bereit" && finger.los === "spiel" && finger.rechts.x > finger.rechts.jeE * 1.3 && finger.rechts.x < finger.rechts.jeE * 2.2 && finger.rechts.y < 1 && finger.hoch > 10
      && finger.rand > 90 && finger.um > 8 && finger.losgelassen && finger.rollt === 0 && weg === "0"
      && taste.phase === "spiel" && taste.x < 40 && Math.abs(maus.x - 70) < 1.5 && Math.abs(maus.y - 60) < 1.5 && maus.rollt === 0
      && querTaste.dx > 100 && Math.abs(querTaste.dy) < 12,
      `Trychler: Finger, Pfeiltasten oder Maus starten die Runde nicht oder führen den Trychler nicht wie beschrieben (oder der Satz bleibt stehen): ${JSON.stringify({ finger, weg, taste, maus, querTaste })}`);

    // Der Pilot spielt, bis der erste Bozen weg ist, dann steht er still –
    // und kurz darauf steht die Tafel da, unter der Zahl die Rechnung.
    await seite.evaluate(() => {
      const H = window.LernappTrychler, st = H.state;
      H.halte(20);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      if (window.ArcadeKlang) window.ArcadeKlang.protokoll.length = 0;
      H.autopilot(true);
      H.losGehts();
      for (let n = 0; n < 3e4 && !st.endet; n += 1) { if (st.autopilot && st.S.bozen >= 1) H.autopilot(false); H.takt(1 / 60); }
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForTimeout(1600);
    const tafel = await seite.evaluate(() => {
      const st = window.LernappTrychler.state, S = st.S;
      const toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return {
        zahl: document.querySelector(".cm-result-score")?.textContent, label: document.querySelector(".cm-result-label")?.textContent || "",
        text: (document.querySelector(".cm-result-detail")?.textContent || "").replace(/\u00a0/g, " "),
        kasse: [...document.querySelectorAll(".cm-result-rechnung > span")].map((t) => t.textContent),
        phase: st.phase, punkte: st.punkte, klein: S.vertrieben - S.bozen, bozen: S.bozen, bonus: S.bonus,
        toene: ["schlag", "treffer", "weg", "ort", "zuckt", "schnabel", "aus"].map((n) => toene.filter((t) => t === `trychler.${n}`).length),
      };
    });
    const k = tafel.kasse;
    pruefe(tafel.phase === "ende" && tafel.zahl === String(tafel.punkte) && /Punkte/.test(tafel.label) && tafel.bozen === 1
      && k.length === 8 && k[0] === `${tafel.klein} Geister` && k[1] === String(tafel.klein) && k[2] === "1 Bozen × 3" && k[3] === "+ 3" && k[4] === "Mehrere im selben Schwung" && k[5] === `+ ${tafel.bonus}`
      && k[6] === "zusammen" && k[7] === String(tafel.punkte) && tafel.klein + 3 + tafel.bonus === tafel.punkte
      && /^(Ein|Eine|Der|Die) [A-ZÄÖÜ][a-zäöü]+ hat dich (berührt|erwischt) · \d+ s · bester Schwung \d+ Geister$/.test(tafel.text),
      `Trychler: Nach dem Ende steht keine Tafel mit Punkten, darunter Geister + Bozen × 3 + im selben Schwung = zusammen, wer ihn erwischt hat, und die Sekunden: ${JSON.stringify(tafel)}`);
    pruefe(tafel.toene.every((n) => n >= 1), `Trychler: Schlag, Treffer, Vertreiben, neuer Ort, Maske, Schnabelgeiss oder Schluss klingen nicht: ${JSON.stringify(tafel.toene)}`);
    const ohneRegel = await klassenOhneRegel(seite);
    pruefe(ohneRegel.length === 0, `Trychler: Klassen ohne Regel: ${ohneRegel.join(", ")}`);
    await kontext.close();
  }
  {
    // Ohne WebGL liegt derselbe Holzschnitt als gemaltes Bild da, und man
    // spielt genau dieselbe Runde.
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.addInitScript(() => {
      const alt = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (art, ...rest) { return /webgl/.test(art) ? null : alt.call(this, art, ...rest); };
    });
    await seite.goto(`${BASIS}/trychler`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappTrychler?.view?.cssW > 0 && window.LernappTrychler.state.S, null, { timeout: 8000 });
    const ohne = await seite.evaluate(() => {
      const H = window.LernappTrychler, st = H.state;
      H.halte(20);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot(true);
      H.losGehts();
      for (let n = 0; n < 3e4 && !st.endet; n += 1) { if (st.autopilot && st.S.ms >= 40000) H.autopilot(false); H.takt(1 / 60); if (n % 400 === 0) H.zeichnen(); }
      // Wie viele Farben hat das Bild? Ein leeres hätte eine.
      const c = document.querySelector(".tyl-canvas"), p = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, farben = new Set();
      for (let i = 0; i < p.length; i += 4 * 997) farben.add((p[i] >> 4) * 256 + (p[i + 1] >> 4) * 16 + (p[i + 2] >> 4));
      return { gl: H.licht.ok, ms: st.S.tick * H.K.TAKT_MS, punkte: st.punkte, farben: farben.size };
    });
    pruefe(!ohne.gl && ohne.farben >= 20 && ohne.ms >= 40000 && ohne.punkte >= 14, `Trychler: Ohne WebGL fehlt das Bild oder die Runde: ${JSON.stringify(ohne)}`);
    await kontext.close();
  }
  {
    // Ein eigener Lauf, angeschaut – zweimal: Er wird mit der Saat seiner
    // Nacht aufgezeichnet, und wer ihn anschaut, sieht den Trychler, seine
    // Glocke und jeden Geist zur selben Spielzeit genau dort, wo sie waren,
    // dieselben Treffer (mit Klang) und denselben Schluss – danach die Tafel.
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.addInitScript(() => {
      if (sessionStorage.getItem("__trychler")) return;
      sessionStorage.setItem("__trychler", "1");
      localStorage.setItem("mini.name", "Mira");
    });
    await seite.goto(`${BASIS}/trychler`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappTrychler?.view?.cssW > 0 && window.LernappTrychler.state.S, null, { timeout: 8000 });
    const spur = await seite.evaluate(() => {
      const H = window.LernappTrychler, st = H.state;
      const sum = (S) => { let n = 0, x = 0, y = 0; for (const F of S.F) { n += 1; x += F.id * F.x; y += F.id * F.y; } return [S.x, S.y, S.bx, S.by, S.wickel, n, x, y, S.punkte]; };
      H.halte(20);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.halte(null);
      H.autopilot(H.pilot.STUFEN.geuebt);
      H.losGehts();
      const weg = [];
      let tick = -1;
      for (let n = 0; n < 1e5 && !st.endet; n += 1) {
        if (st.autopilot && st.S.ms >= 22000) H.autopilot(false);
        H.takt(1 / 60);
        if (!st.endet && st.S.tick !== tick) { tick = st.S.tick; weg.push([tick, ...sum(st.S)]); }
      }
      return weg;
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForFunction(() => [...(window.__miniGeister?.keys?.() || [])].some((k) => k.startsWith("bellRinger_")), null, { timeout: 4000 }).catch(() => {});
    const gespielt = await seite.evaluate(() => {
      const st = window.LernappTrychler.state;
      const kennung = localStorage.getItem("mini.id");
      const geist = window.__miniGeister?.get(`bellRinger_${kennung}`) || null;
      let d = null;
      try { d = JSON.parse(geist?.bahn || "null"); } catch { d = null; }
      const lauf = window.LernappGeist.entpacke(geist?.bahn);
      return {
        kennung, saat: d?.s ?? null, level: geist?.level || "", laenge: geist?.bahn?.length || 0, mitOrt: Boolean(lauf?.a && lauf?.b && lauf?.c), aus: lauf?.c ? lauf.c[lauf.c.length - 1] : -1,
        punkte: st.punkte, geister: st.S.vertrieben, grund: st.grund, tick: st.S.tick, kurs: window.LernappTrychler.kursText(40),
      };
    });
    pruefe(gespielt.kennung && Number.isInteger(gespielt.saat) && gespielt.level === "t1" && gespielt.mitOrt && gespielt.aus === 1 && gespielt.laenge > 500 && gespielt.laenge < 11000
      && gespielt.geister >= 5 && gespielt.grund !== "",
      `Trychler: Der Lauf wird nicht mit Saat, Finger und Ende hinterlegt (oder die Aufzeichnung ist zu lang): ${JSON.stringify({ ...gespielt, kurs: undefined })}`);
    const damals = new Map(spur.map((p) => [p[0], p]));
    for (const mal of [1, 2]) {
      await seite.goto(`${BASIS}/trychler?zuschauen=${gespielt.kennung}`, { waitUntil: "load" });
      await seite.waitForFunction(() => window.LernappTrychler?.state?.phase === "zuschauen", null, { timeout: 8000 }).catch(() => {});
      const kurs = await seite.evaluate(() => window.LernappTrychler.kursText(40));
      // Doppelt so schnell angeschaut – gerechnet wird trotzdem Schritt für Schritt.
      await seite.evaluate(() => {
        const sum = (S) => { let n = 0, x = 0, y = 0; for (const F of S.F) { n += 1; x += F.id * F.x; y += F.id * F.y; } return [S.x, S.y, S.bx, S.by, S.wickel, n, x, y, S.punkte]; };
        window.LernappTrychler.zuschauer?.tempo?.(2);
        window.__schau = { ende: 0, tafel: 0, weg: [], ab: performance.now(), tick: -1 };
        const st = window.LernappTrychler.state;
        const f = () => {
          if (st.phase === "zuschauen" && !st.endet && st.S.tick > 3 && st.S.tick !== window.__schau.tick) { window.__schau.tick = st.S.tick; window.__schau.weg.push([st.S.tick, ...sum(st.S)]); }
          if (!window.__schau.ende && st.endet) window.__schau.ende = performance.now();
          if (!window.__schau.tafel && document.querySelector(".gz-tafel:not([hidden])")) window.__schau.tafel = performance.now();
          requestAnimationFrame(f);
        };
        requestAnimationFrame(f);
      });
      // Beim Zuschauen führt die Maus nicht.
      await seite.mouse.move(150, 300);
      await seite.mouse.down();
      await seite.mouse.move(300, 600, { steps: 6 });
      await seite.mouse.up();
      const nachher = await seite.evaluate(() => window.LernappTrychler.state.phase);
      await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
      const a = await seite.evaluate(() => {
        const st = window.LernappTrychler.state;
        const toene = (window.ArcadeKlang?.protokoll || []).filter((p) => p.ms >= window.__schau.ab).map((p) => p.id);
        return {
          phase: st.phase, punkte: st.punkte, geister: st.S.vertrieben, grund: st.grund, endet: st.endet > 0, tafel: Boolean(document.querySelector(".gz-tafel:not([hidden]) .gz-nochmal")),
          trefferTon: toene.filter((t) => t === "trychler.treffer").length, ausTon: toene.filter((t) => t === "trychler.aus").length,
          vorTafel: Math.round((window.__schau.tafel || performance.now()) - window.__schau.ende), weg: window.__schau.weg,
        };
      });
      pruefe(kurs === gespielt.kurs && kurs.length > 800, `Trychler (${mal}. Mal): Beim Zuschauen entsteht eine andere Nacht:\n  gespielt ${gespielt.kurs.slice(0, 300)}\n  angeschaut ${kurs.slice(0, 300)}`);
      const gleich = a.weg.filter((q) => damals.has(q[0])).map((q) => { const p = damals.get(q[0]); return Math.max(...q.slice(1).map((v, j) => Math.abs(v - p[j + 1]))); });
      const neben = { proben: a.weg.length, gleich: gleich.length, max: gleich.length ? Math.max(...gleich) : 99 };
      pruefe(a.phase === "zuschauen" && a.tafel && a.endet && a.punkte === gespielt.punkte && a.geister === gespielt.geister && a.grund === gespielt.grund && nachher === "zuschauen"
        && a.trefferTon >= 3 && a.ausTon === 1 && a.vorTafel >= 300 && neben.gleich > 120 && neben.max < 1e-9,
        `Trychler (${mal}. Mal): Beim Zuschauen geschieht nicht dasselbe wie gespielt (Ort, Glocke, Geister, Treffer mit Klang, Schluss vor der Tafel): ${JSON.stringify({ gespielt: { ...gespielt, kurs: undefined }, ...a, weg: undefined, neben, nachher })}`);
    }
    await kontext.close();
  }
