  // --- 4g110. Kugellabyrinth: Der Finger kippt das Brett, die Stahlkugel rollt ----
  // Auflegen und ziehen neigt das Brett, loslassen stellt es in die Waage. Die
  // Kugel ist schwer, Leisten bremsen sie, Löcher und Ränder verzeihen dem, der
  // sofort dagegenneigt; hinter ihr klappen die Bretter weg. Geprüft am Kern
  // (Bretter, Kurve, Rand, nachgebildete Spieler) und im Spiel (Steuerung,
  // Tafel, flaches Bild, Aufzeichnung).
  {
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.goto(`${BASIS}/kugellabyrinth`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappKugellabyrinth?.view?.cssW > 0 && window.LernappKugellabyrinth.state.S, null, { timeout: 15000 });
    const satz = await seite.evaluate(() => { window.LernappKugellabyrinth.guete(0.3); return document.querySelector(".kgl-prompt")?.textContent || ""; });
    const befund = await seite.evaluate(() => {
      const H = window.LernappKugellabyrinth;
      const { K, kern, pilot } = H;
      const st = H.state;
      const neu = () => { document.querySelector(".cm-bar-left .cm-icon-again").click(); };
      const rund = (v, n = 100) => Math.round(v * n) / n;
      // Der Pilot im Spiel selbst, Bild für Bild, vierzig Sekunden lang; dann
      // lässt er los, und die Bretter holen die Kugel ein.
      const spiel = (saat, bis = 40) => {
        H.halte(saat); neu(); H.autopilot(bis > 0); H.losGehts();
        for (let n = 0; n < 12000 && !st.endet; n += 1) {
          if (st.autopilot && st.S.t >= bis) H.autopilot(false);
          H.takt(1 / 60);
        }
        const S = st.S;
        return { m: Math.floor(S.weit), k: S.k, glocken: S.glocken, sterne: S.sterne, punkte: st.punkte, grund: st.grund, t: rund(S.ms / 1000) };
      };
      const genau = [1, 2, 3].map((i) => spiel(i * 7919));
      const nochmal = spiel(7919);
      const nichts = spiel(7919, 0);
      H.autopilot(false); H.allesLos();

      // Die Bretter über 12 Saaten: Neues steht an fester Stelle und immer
      // zuerst für sich allein; danach nie zweimal dasselbe hintereinander.
      const fest = { folge: 0, neu: 0, doppelt: 0, fremd: 0, weg: 0 };
      const loecher = { frueh: 0, spaet: 0 };
      for (let i = 1; i <= 12; i += 1) {
        const W = kern.neueWelt(i * 104729); kern.weltBis(W, 70);
        const gesehen = new Set();
        for (let k = 0; k <= 64; k += 1) {
          const B = kern.brett(W, k);
          if (k < kern.FEST.length && B.art !== kern.FEST[k][0]) fest.folge += 1;
          if (k > 0 && k <= 18 && Boolean(B.neu) !== !gesehen.has(B.art)) fest.neu += 1;
          if (k >= kern.FEST.length && B.art === kern.brett(W, k - 1).art) fest.doppelt += 1;
          if (k > 0 && !kern.TOPF.includes(B.art)) fest.fremd += 1;
          gesehen.add(B.art);
          // Kein Loch liegt so auf dem Weg, dass die Kugel nicht daran vorbeikäme.
          for (const l of B.loch) if (kern.wegAbstand(B.weg, l.x, l.y) < l.r + 0.05) fest.weg += 1;
          if (B.art === "loecher") { if (k <= 4) loecher.frueh += B.loch.length / 24; else if (k > 30) { loecher.spaet += B.loch.length; loecher.n = (loecher.n || 0) + 1; } }
        }
      }
      const kurve = { tempo: [0, 10, 30, 60, 90, 130, 170, 210].map((t) => rund(kern.kantenTempo(t))), frueh: rund(loecher.frueh), spaet: rund(loecher.spaet / Math.max(1, loecher.n)) };

      // Am Kern: Neigung, Leiste, Waage.
      const aufBrett = (vor) => { const S = kern.neuerLauf(kern.neueWelt(7919)); kern.weltBis(S.W, 30); vor?.(S); kern.halt(S, S.x, S.y); return S; };
      const lauf = (S, nx, ny, sek) => { const bis = S.ms + sek * 1000; const ev = []; while (S.ms < bis && !S.aus) { kern.schritt(S, nx, ny); for (const e of S.ereignis) ev.push(e.art); } return { S, ev }; };
      const rechts = lauf(aufBrett(), K.STUFEN, 0, 0.4).S, ruhe = lauf(aufBrett(), 0, 0, 1).S;
      const anLeiste = lauf(aufBrett(), K.STUFEN, 0, 1.6);
      const S1 = lauf(aufBrett(), 0, K.STUFEN, 0.4).S, vFrei = S1.vy; lauf(S1, 0, 0, 0.3);
      const rollen = { rechts: rund(rechts.x), ruhe: rund(Math.abs(ruhe.x) + Math.abs(ruhe.y - 0.9)), klack: anLeiste.ev.includes("klack"), innen: anLeiste.S.x < 2.9 - K.R, traege: S1.vy > vFrei * 0.6 && S1.vy < vFrei };
      // Am Loch: mitten hinein ist es aus; streift sie den Rand, rettet sie, wer
      // sofort dagegenneigt, und wer nichts tut, fällt.
      const amLoch = (neben, v, gegen) => {
        const S = aufBrett((s) => { const l = kern.brett(s.W, 1).loch[0]; s.l = l; s.x = l.x + neben; s.y = l.y - 1.2; s.vy = v; s.kante = s.y - 12; s.k = 1; s.kWeg = 0; s.kNaechst = 0; });
        const ev = []; let seit = 0, lupe = 1;
        for (let i = 0; i < 400 && !S.aus; i += 1) {
          if (S.randAn) seit += 1; const g = gegen && S.randAn && seit > 18;
          kern.schritt(S, g ? Math.round(-S.H.nx * K.STUFEN) : 0, g ? Math.round(-S.H.ny * K.STUFEN) : 0);
          for (const e of S.ereignis) ev.push(e.art); lupe = Math.min(lupe, S.lupe);
          if (S.y > S.l.y + 1.3 || (!S.randAn && ev.includes("gerettet"))) break;
        }
        return { aus: S.aus ? S.grund : "", gerettet: ev.includes("gerettet"), lupe: rund(lupe) };
      };
      const rand = { mitten: amLoch(0, 1.2, true), ohne: amLoch(0.32, 1.2, false), gegen: amLoch(0.32, 1.2, true) };
      // Angesagt: Eine Klapptür wird rot, ein Brett zittert, bevor es klappt.
      const ansage = (() => {
        const W = kern.neueWelt(7919); kern.weltBis(W, 30);
        let tuer = 9; for (let k = 1; k < 28; k += 1) for (const q of kern.brett(W, k).klappe) { let seit = 0; for (let t = 0; t < 12; t += 0.02) { if (kern.klappeWarnt(q, t) > 0) seit += 0.02; else { if (seit > 0.1 && kern.klappeOffen(q, t + 0.05) > 0 && t > q.P) tuer = Math.min(tuer, seit); seit = 0; } } }
        const S = kern.neuerLauf(W), z = {}, vor = []; while (!S.aus && S.ms < 60000) { kern.schritt(S, 0, 0); for (const e of S.ereignis) { if (e.art === "zittert") z[e.k] = S.t; if (e.art === "klappt" && z[e.k] !== undefined) vor.push(S.t - z[e.k]); } }
        return { tuer: rund(tuer), brett: rund(Math.min(...vor)) };
      })();

      // Nachgebildete Spieler: Sie sehen spät, greifen daneben, rollen zaghaft.
      const einer = (saat, art) => { const S = kern.neuerLauf(kern.neueWelt(saat)), P = pilot.pilotNeu({ saat: saat + 5, ...art }); let n = { x: 0, y: 0 }; while (!S.aus && S.ms < 400000) { if (S.tick % 3 === 0) n = pilot.steuere(S, P); kern.schritt(S, n.x, n.y); } return S; };
      const mitteVon = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];
      const gruppe = (art, n = 15) => { const l = Array.from({ length: n }, (_, i) => einer((i + 1) * 7919, art)), t = l.map((S) => S.ms / 1000); return { t: Math.round(mitteVon(t)), p: mitteVon(l.map((S) => S.punkte)), tMax: Math.round(Math.max(...t)), k: mitteVon(l.map((S) => S.k)) }; };
      const stufen = {
        neuling: gruppe({ verzug: 20, griff: 2.6, tempo: 2.6, zittern: 0.3, hand: 0.3 }),
        geuebt: gruppe({ verzug: 12, griff: 3.2, tempo: 3.2, zittern: 0.2, hand: 0.2 }),
        koenner: gruppe({ verzug: 5, griff: 4.2, tempo: 4.4, zittern: 0.08, hand: 0.1 }),
        pilot: gruppe({}),
      };
      // Wer nichts tut, nur vorwärts kippt, wild rührt oder in die Ecke hält, kommt nicht weit.
      const dumm = (f) => mitteVon(Array.from({ length: 11 }, (_, i) => { const S = kern.neuerLauf(kern.neueWelt((i + 1) * 7919)); while (!S.aus && S.ms < 200000) { const [x, y] = f(S); kern.schritt(S, x, y); } return S.punkte; }));
      const gegen = { nichts: dumm(() => [0, 0]), voran: dumm(() => [0, 31]), sanft: dumm(() => [0, 10]), wild: dumm((S) => [Math.round(31 * kern.sinus(S.tick * 0.05)), 20]), ecke: dumm(() => [22, 22]), wackeln: dumm((S) => [Math.floor(S.tick / 18) % 2 ? 28 : -28, 12]) };
      H.halte(null);
      return { genau, nochmal, nichts, fest, kurve, rollen, rand, ansage, stufen, gegen };
    });
    pruefe(satz === "Maus drücken und ziehen (oder Pfeiltasten): Das Brett kippt, die Kugel rollt. Bleib in Bewegung – hinter dir klappen die Bretter weg!",
      `Kugellabyrinth: Vor dem Start steht die Regel nicht da: ${satz}`);
    pruefe(befund.genau.every((r) => r.k >= 10 && r.m >= 85 && r.glocken >= 8 && r.punkte >= 110 && r.grund !== "") && JSON.stringify(befund.nochmal) === JSON.stringify(befund.genau[0]),
      `Kugellabyrinth: Der Pilot kommt in vierzig Sekunden nicht weit genug, oder dieselbe Saat gibt nicht denselben Lauf: ${JSON.stringify({ genau: befund.genau, nochmal: befund.nochmal })}`);
    pruefe(befund.nichts.grund === "brett" && befund.nichts.punkte <= 2 && befund.nichts.t < 16, `Kugellabyrinth: Wer nichts tut, wird nicht von den Brettern eingeholt: ${JSON.stringify(befund.nichts)}`);
    pruefe(Object.values(befund.fest).every((n) => n === 0),
      `Kugellabyrinth: Neues kommt nicht an fester Stelle, dasselbe Brett kommt zweimal hintereinander, oder ein Loch liegt auf dem Weg: ${JSON.stringify(befund.fest)}`);
    {
      const { kurve: k, ansage: a, rollen: r, rand: q } = befund;
      pruefe(k.tempo.every((v, i) => i === 0 || v > k.tempo[i - 1]) && k.tempo[0] <= 1.1 && k.tempo[7] > 6 && k.spaet > k.frueh * 1.4, `Kugellabyrinth: Es wird nicht schneller oder nicht dichter: ${JSON.stringify(k)}`);
      pruefe(a.tuer >= 0.8 && a.brett >= 1.4, `Kugellabyrinth: Klapptür oder Brett klappen ohne rechtzeitige Ansage: ${JSON.stringify(a)}`);
      pruefe(r.rechts > 0.25 && r.ruhe === 0 && r.klack && r.innen && r.traege, `Kugellabyrinth: Die Kugel folgt nicht der Neigung, bleibt in der Waage nicht liegen, rollt durch die Leiste oder ist nicht träge: ${JSON.stringify(r)}`);
      pruefe(q.mitten.aus === "loch" && q.ohne.aus === "loch" && q.gegen.aus === "" && q.gegen.gerettet && q.gegen.lupe < 0.5,
        `Kugellabyrinth: Ein Loch schluckt nicht, oder wer am Rand dagegenneigt, wird nicht gerettet: ${JSON.stringify(q)}`);
    }
    {
      const { neuling, geuebt, koenner, pilot } = befund.stufen, g = befund.gegen;
      pruefe(neuling.t >= 10 && neuling.t <= 30 && geuebt.t > neuling.t && geuebt.p > neuling.p * 1.2 && koenner.t > geuebt.t * 1.6 && koenner.p > geuebt.p * 2.5 && pilot.p > koenner.p && pilot.tMax < 200,
        `Kugellabyrinth: Die nachgebildeten Spieler trennen sich nicht (Neuling, geübt, Könner, Pilot) oder spielen zu kurz oder zu lang: ${JSON.stringify(befund.stufen)}`);
      pruefe(g.nichts <= 2 && g.voran <= 30 && g.sanft <= 30 && g.wild <= 45 && g.ecke <= 35 && g.wackeln <= 40, `Kugellabyrinth: Wer nichts tut, wild rührt oder nur in eine Richtung kippt, kommt zu weit: ${JSON.stringify(g)}`);
    }

    // Finger: Auflegen startet, ziehen kippt, umkehren wirkt sofort, loslassen
    // stellt in die Waage. Dann Tasten (weich) und Maus.
    const finger = await seite.evaluate(() => {
      const H = window.LernappKugellabyrinth, st = H.state, host = document.querySelector("#kgl-stage");
      H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click();
      const r = document.querySelector(".kgl-feld").getBoundingClientRect(), mx = r.left + r.width / 2, my = r.top + r.height * 0.7;
      const zeig = (art, dx, dy) => (art === "pointerdown" ? host : window).dispatchEvent(new PointerEvent(art, { pointerId: 5, pointerType: "touch", clientX: mx + dx, clientY: my + dy, bubbles: true }));
      const weiter = (n) => { for (let i = 0; i < n; i += 1) H.takt(1 / 60); };
      const rund = (v) => Math.round(v * 100) / 100, neig = () => [rund(st.neig.x), rund(st.neig.y)];
      const vor = st.phase; zeig("pointerdown", 0, 0); const los = st.phase, auf = neig();
      zeig("pointermove", 90, 0); weiter(20); const rechts = neig(), x = rund(st.S.x);
      // Weit über den Ring hinaus gezogen: Die Umkehr wirkt trotzdem gleich.
      zeig("pointermove", 200, 0); zeig("pointermove", 90, 0); weiter(2); const um = neig();
      zeig("pointermove", 90, -140); weiter(4); const hoch = neig();
      zeig("pointerup", 90, -140); weiter(2);
      return { vor, los, auf, rechts, x, um, hoch, frei: neig(), rollt: window.scrollY };
    });
    await seite.waitForFunction(() => getComputedStyle(document.querySelector(".kgl-prompt")).opacity === "0", null, { timeout: 5000 }).catch(() => {});
    const weg = await seite.evaluate(() => getComputedStyle(document.querySelector(".kgl-prompt")).opacity);
    const nachTaste = async (taste) => {
      await seite.evaluate(() => { const H = window.LernappKugellabyrinth; H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); document.activeElement?.blur?.(); });
      await seite.keyboard.down(taste);
      const s = await seite.evaluate(() => { const H = window.LernappKugellabyrinth, n = H.state.neig; H.takt(1 / 60); const erst = Math.hypot(n.x, n.y); for (let i = 0; i < 24; i += 1) H.takt(1 / 60); return [H.state.phase, erst < 0.75 ? "weich" : "hart", Math.round(n.x), Math.round(n.y)].join(); });
      await seite.keyboard.up(taste);
      return s;
    };
    const tasten = { links: await nachTaste("ArrowLeft"), rechts: await nachTaste("d"), hoch: await nachTaste("ArrowUp"), runter: await nachTaste("s") };
    await seite.evaluate(() => { const H = window.LernappKugellabyrinth; H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); });
    const kasten = await seite.locator(".kgl-feld").boundingBox();
    await seite.mouse.move(kasten.x + kasten.width * 0.5, kasten.y + kasten.height * 0.6);
    await seite.mouse.down();
    await seite.mouse.move(kasten.x + kasten.width * 0.5 - 120, kasten.y + kasten.height * 0.6, { steps: 3 });
    const maus = await seite.evaluate(() => { const H = window.LernappKugellabyrinth; for (let i = 0; i < 4; i += 1) H.takt(1 / 60); return [H.state.phase, Math.round(H.state.neig.x), Math.round(H.state.neig.y)].join(); });
    await seite.mouse.up();
    pruefe(finger.vor === "bereit" && finger.los === "spiel" && finger.auf.join() === "0,0" && finger.rechts[0] > 0.9 && Math.abs(finger.rechts[1]) < 0.05 && finger.x > 0.15 && finger.um[0] < 0 && finger.hoch[1] > 0.7 && finger.frei.join() === "0,0" && finger.rollt === 0 && weg === "0"
      && tasten.links === "spiel,weich,-1,0" && tasten.rechts === "spiel,weich,1,0" && tasten.hoch === "spiel,weich,0,1" && tasten.runter === "spiel,weich,0,-1" && maus === "spiel,-1,0",
      `Kugellabyrinth: Finger, Tasten oder Maus kippen nicht wie gezogen (oder der Satz bleibt stehen): ${JSON.stringify({ finger, weg, tasten, maus })}`);

    // Zwölf Sekunden rollen, dann stehen bleiben: Die Tafel zählt Meter,
    // Glöckchen, Sterne und Rettungen zusammen.
    await seite.evaluate(() => {
      const H = window.LernappKugellabyrinth, st = H.state;
      H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot(true); H.losGehts();
      for (let n = 0; n < 6000 && !st.endet; n += 1) { if (st.autopilot && st.S.t >= 12) H.autopilot(false); H.takt(1 / 60); }
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForTimeout(1500);
    const tafel = await seite.evaluate(() => {
      const st = window.LernappKugellabyrinth.state, S = st.S;
      return { zahl: document.querySelector(".cm-result-score")?.textContent, label: document.querySelector(".cm-result-label")?.textContent || "", text: document.querySelector(".cm-result-detail")?.textContent || "", kasse: [...document.querySelectorAll(".cm-result-rechnung > span")].map((t) => t.textContent), phase: st.phase, punkte: st.punkte, m: Math.floor(S.weit), glocken: S.glocken };
    });
    const k = tafel.kasse, zahlen = k.filter((_, i) => i % 2 === 1).map((t) => Number(t.replace(/\D/g, "")));
    pruefe(tafel.phase === "ende" && tafel.zahl === String(tafel.punkte) && /Punkte/.test(tafel.label) && tafel.glocken >= 1 && k[0] === `${tafel.m} m weit` && k[k.length - 2] === "zusammen" && zahlen[zahlen.length - 1] === tafel.punkte
      && zahlen.slice(0, -1).reduce((a, b) => a + b, 0) === tafel.punkte && k.some((t) => /Glöckchen/.test(t)) && /^.+ · Nussbaum · \d+ Sekunden$/.test(tafel.text),
      `Kugellabyrinth: Nach dem Ende steht keine Tafel mit Punkten, Rechnung, Grund, Kasten und Sekunden: ${JSON.stringify(tafel)}`);
    const ohneRegel = await klassenOhneRegel(seite);
    pruefe(ohneRegel.length === 0, `Kugellabyrinth: Klassen ohne Regel: ${ohneRegel.join(", ")}`);

    // Ohne WebGL: Das flache Bild zeigt dieselben Bretter, und das Spiel läuft.
    await seite.goto(`${BASIS}/kugellabyrinth?ohnegl`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappKugellabyrinth?.view?.cssW > 0 && window.LernappKugellabyrinth.state.S, null, { timeout: 15000 });
    const flach = await seite.evaluate(() => {
      const H = window.LernappKugellabyrinth; H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); H.autopilot(true); H.losGehts();
      for (let n = 0; n < 700; n += 1) H.takt(1 / 60);
      H.zeichnen(1 / 60);
      const c = document.querySelector(".kgl-hud"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, farben = new Set();
      for (let i = 0; i < d.length; i += 4 * 997) farben.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4));
      return { ok: H.bild.ok, farben: farben.size, k: H.state.S.k, aus: H.state.S.aus };
    });
    pruefe(!flach.ok && flach.farben > 15 && flach.k >= 2 && !flach.aus, `Kugellabyrinth: Ohne WebGL gibt es kein Bild: ${JSON.stringify(flach)}`);
    await kontext.close();
  }
  {
    // Ein eigener Lauf, angeschaut – zweimal: dieselben Bretter, zur selben
    // Zeit am selben Ort, dieselben Glöckchen (mit Klang), am Schluss der
    // Sturz, dann die Tafel.
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.addInitScript(() => {
      if (sessionStorage.getItem("__kugeln")) return;
      sessionStorage.setItem("__kugeln", "1");
      localStorage.setItem("mini.name", "Uhrmacherin");
    });
    await seite.goto(`${BASIS}/kugellabyrinth`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappKugellabyrinth?.view?.cssW > 0 && window.LernappKugellabyrinth.state.S, null, { timeout: 15000 });
    const spur = await seite.evaluate(() => {
      const H = window.LernappKugellabyrinth, st = H.state, weg = [];
      H.guete(0.3); H.autopilot(true); H.losGehts();
      for (let n = 0; n < 6000 && !st.endet; n += 1) {
        // Nach acht Sekunden kippt der Finger nur noch voraus – das geht nicht lange gut.
        if (st.autopilot && st.S.t >= 8) { H.autopilot(false); H.aufsetzen(9, 200, 500); H.ziehen(9, 210, 380); }
        H.takt(1 / 60);
        if (!st.endet) weg.push([Math.round(st.S.ms), st.S.x, st.S.y, st.S.z]);
      }
      return weg;
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForFunction(() => [...(window.__miniGeister?.keys?.() || [])].some((k) => k.startsWith("marbleMaze_")), null, { timeout: 4000 }).catch(() => {});
    const gespielt = await seite.evaluate(() => {
      const st = window.LernappKugellabyrinth.state, kennung = localStorage.getItem("mini.id");
      const geist = window.__miniGeister?.get(`marbleMaze_${kennung}`) || null;
      let d = null;
      try { d = JSON.parse(geist?.bahn || "null"); } catch { d = null; }
      const lauf = window.LernappGeist.entpacke(geist?.bahn), probe = {}, toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      if (lauf?.c) window.LernappKugellabyrinth.kern.entpacke(lauf.c[lauf.c.length - 1], probe);
      return { kennung, saat: d?.s ?? null, level: geist?.level || "", mitOrt: Boolean(lauf?.a && lauf?.b && lauf?.c), aus: Boolean(probe.aus), punkte: st.punkte, grund: st.grund, glocken: st.S.glocken, glockenTon: toene.filter((t) => t === "kugellabyrinth.glocke").length, sturz: toene.filter((t) => t === "kugellabyrinth.plumps").length, kurs: window.LernappKugellabyrinth.kursText(24) };
    });
    pruefe(gespielt.kennung && Number.isInteger(gespielt.saat) && gespielt.level === "k1" && gespielt.mitOrt && gespielt.aus && gespielt.grund !== "" && gespielt.glocken >= 1 && gespielt.glockenTon === gespielt.glocken && gespielt.sturz === 1,
      `Kugellabyrinth: Der Lauf wird nicht mit Saat, Ort und Ende hinterlegt (oder es klingt nicht): ${JSON.stringify({ ...gespielt, kurs: undefined })}`);
    await seite.goto(`${BASIS}/kugellabyrinth?zuschauen=${gespielt.kennung}`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappKugellabyrinth?.state?.phase === "zuschauen", null, { timeout: 15000 }).catch(() => {});
    const kurs = await seite.evaluate(() => { window.LernappKugellabyrinth.guete(0.3); return window.LernappKugellabyrinth.kursText(24); });
    pruefe(kurs === gespielt.kurs && kurs.length > 200, `Kugellabyrinth: Beim Zuschauen entstehen andere Bretter:\n  gespielt ${gespielt.kurs.slice(0, 300)}\n  angeschaut ${kurs.slice(0, 300)}`);
    const beobachten = (leeren) => seite.evaluate((leeren) => {
      window.__schau = { aus: 0, tafel: 0, weg: [], zu: false };
      if (leeren && window.ArcadeKlang) window.ArcadeKlang.protokoll.length = 0;
      const st = window.LernappKugellabyrinth.state;
      const f = () => {
        if (st.phase === "zuschauen" && !st.endet && st.S.ms > 100) window.__schau.weg.push([Math.round(st.S.ms), st.S.x, st.S.y, st.S.z]);
        if (!window.__schau.aus && st.endet) window.__schau.aus = performance.now();
        const offen = Boolean(document.querySelector(".gz-tafel:not([hidden])"));
        if (!offen) window.__schau.zu = true;
        if (!window.__schau.tafel && window.__schau.zu && offen) window.__schau.tafel = performance.now();
        if (!window.__schau.tafel) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    }, leeren);
    const ansehen = () => seite.evaluate(() => {
      const st = window.LernappKugellabyrinth.state, toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return { phase: st.phase, punkte: st.punkte, grund: st.grund, endet: st.endet > 0, tafel: Boolean(document.querySelector(".gz-tafel:not([hidden]) .gz-nochmal")), glocken: st.S.glocken, glockenTon: toene.filter((t) => t === "kugellabyrinth.glocke").length, sturz: toene.filter((t) => t === "kugellabyrinth.plumps").length, vorTafel: Math.round((window.__schau.tafel || performance.now()) - window.__schau.aus), weg: window.__schau.weg };
    });
    const damals = new Map(spur.map((p) => [p[0], p]));
    const vergleich = (weg) => {
      const gleich = weg.filter((q) => damals.has(q[0])).map((q) => { const p = damals.get(q[0]); return Math.max(Math.abs(q[1] - p[1]), Math.abs(q[2] - p[2]), Math.abs(q[3] - p[3])); });
      return { proben: weg.length, gleich: gleich.length, max: gleich.length ? Math.max(...gleich) : 99 };
    };
    await beobachten(false);
    // Beim Zuschauen kippt der Finger nichts.
    await seite.mouse.move(80, 500);
    await seite.mouse.down();
    await seite.mouse.move(200, 500);
    await seite.waitForTimeout(300);
    const nachher = await seite.evaluate(() => ({ phase: window.LernappKugellabyrinth.state.phase }));
    await seite.mouse.up();
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const erstes = await ansehen();
    await beobachten(true);
    await seite.click(".gz-nochmal").catch(() => {});
    await seite.waitForFunction(() => window.LernappKugellabyrinth.state.phase === "zuschauen" && !window.LernappKugellabyrinth.state.endet, null, { timeout: 4000 }).catch(() => {});
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const zweites = await ansehen();
    [["erste", erstes], ["zweite", zweites]].forEach(([wie, a]) => {
      const neben = vergleich(a.weg);
      pruefe(a.phase === "zuschauen" && a.tafel && a.endet && a.punkte === gespielt.punkte && a.grund === gespielt.grund && a.glocken === gespielt.glocken && nachher.phase === "zuschauen",
        `Kugellabyrinth: Beim ${wie}n Zuschauen geschieht nicht dasselbe wie gespielt: ${JSON.stringify({ gespielt: { ...gespielt, kurs: undefined }, angeschaut: { ...a, weg: undefined }, nachher })}`);
      pruefe((wie === "erste" || a.glockenTon === gespielt.glocken) && a.sturz === 1 && a.vorTafel >= 500 && neben.gleich > 40 && neben.max < 1e-9,
        `Kugellabyrinth: Beim ${wie}n Zuschauen fehlt ein Klang, der Sturz vor der Tafel, oder die Kugel ist nicht dort, wo sie war: ${JSON.stringify({ ...a, weg: undefined, neben })}`);
    });
    await kontext.close();
  }
