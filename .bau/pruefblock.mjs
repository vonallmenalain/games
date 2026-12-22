  // --- 4g91. Musketier: Links tippen sticht links, rechts rechts – nur wer in Reichweite steht ----
  // Ein Fechter auf einem Plakat aus Papier und Tusche: Auf zwei Treppen
  // kommen die Gegner von links und rechts. Ein Tipp sticht auf seine Seite;
  // er trifft nur, wer in Reichweite steht (ein Punkt, an der Spitze zwei).
  // Wer ins Leere sticht, steht offen; wer einen zu lange stehen lässt, wird
  // getroffen. Hauptmann, Mantelträger, Messerwerfer, Schildträger und Läufer
  // kommen einzeln an fester Stelle dazu, nach jedem Bogen ein Duell und ein
  // neues Blatt. Der Pilot ficht in zwölf Welten zwei Minuten ohne Fehlstich;
  // dieselbe Saat gibt denselben Lauf – hoch wie quer; nichts tun und
  // Hämmern scheitern in den ersten Sekunden.
  {
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.goto(`${BASIS}/musketier`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappMusketier?.view?.cssW > 0 && window.LernappMusketier.state.S, null, { timeout: 8000 });
    const satz = await seite.evaluate(() => document.querySelector(".mus-prompt")?.textContent || "");
    const befund = await seite.evaluate(() => {
      const H = window.LernappMusketier;
      const { K, kern } = H;
      const st = H.state;
      const rund = (v, n = 100) => Math.round(v * n) / n;
      // Der Pilot im Spiel selbst – Bild für Bild, wie am Gerät – bis zur
      // Spielzeit bis (ms); dann rührt sich niemand mehr.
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
        return { punkte: st.punkte, gegner: S.gegner, spitzen: S.spitzen, duelle: S.duelle, streiche: S.streiche, bogen: S.bogen, fehl: S.fehl, tipps: S.tipps, grund: S.grund, tick: S.tick };
      };
      const genau = [1, 2, 3, 4].map((i) => spiel(i * 7919, 62000));
      const nochmal = spiel(7919, 62000);
      H.autopilot(false);

      // Am Kern: zwölf Welten, ohne Bild.
      const welten = Array.from({ length: 12 }, (_, i) => { const W = kern.neueWelt((i + 1) * 104729); kern.weltBis(W, 200); return W; });
      // spieler(S) sagt vor jedem Schritt, wohin er tippt (−1, 0, 1).
      const lauf = (W, spieler, bis = 120000) => {
        const S = kern.neuerLauf(kern.neueWelt(W.saat));
        while (!S.aus && S.ms < bis) { const d = spieler(S); if (d) kern.tippen(S, d); kern.schritt(S); }
        return { ms: S.ms, punkte: S.punkte, fehl: S.fehl, duelle: S.duelle, aus: S.aus };
      };
      const pilot = welten.map((W) => lauf(W, (S) => kern.pilot(S)));
      const mitte = (l) => l.sort((a, b) => a - b)[Math.floor(l.length / 2)];
      const langsam = mitte(welten.map((W) => lauf(W, (S) => kern.pilot(S, 230), 400000).ms));
      const nichts = welten.map((W) => lauf(W, () => 0));
      let seiteH = 1;
      const haemmern = (ms) => { const T = Math.round(ms / K.TAKT_MS); return welten.map((W) => lauf(W, (S) => (S.tick % T ? 0 : (seiteH = -seiteH)))); };
      const haemmer = [66, 99, 154, 198, 253].map((ms) => { const l = haemmern(ms); return { ms, zeit: Math.max(...l.map((x) => x.ms)), punkte: Math.max(...l.map((x) => x.punkte)) }; });
      const einseitig = welten.map((W) => lauf(W, (S) => (S.tick % 18 ? 0 : 1)));

      // Neues an fester Stelle, zuerst allein; im Duell steigt der Takt.
      const NEU = [[0, 6, "h"], [0, 14, "m"], [1, 3, "w"], [1, 12, "s"], [2, 3, "l"]];
      const fehler = { stelle: 0, zufrueh: 0, zugleich: 0, duell: 0, leererAnfang: 0 };
      let engste = 9;
      welten.forEach((W) => {
        const von = (nr) => W.liste.filter((f) => f.nr === nr);
        for (const [nr, i, art] of NEU) {
          const f = von(nr)[i];
          if (f?.art !== art || !f.neu) fehler.stelle += 1;
          if (W.liste.some((x) => x.art === art && x.id < f.id)) fehler.zufrueh += 1;
        }
        if (von(0).slice(0, 6).some((f) => f.art !== "g") || von(0)[0].T < 2) fehler.leererAnfang += 1;
        const T = W.liste.map((f) => f.T).sort((a, b) => a - b);
        T.forEach((t, i) => { if (i) engste = Math.min(engste, t - T[i - 1]); });
        if (engste < K.SPERRE / 1000) fehler.zugleich += 1;
        W.bogen.slice(0, 4).forEach((B) => {
          const s = B.duell.streiche;
          if (s.length !== K.STREICHE[B.nr] || B.duell.t0 <= von(B.nr).at(-1).T || s[1].T - s[0].T <= s[s.length - 2].T - s[s.length - 3].T) fehler.duell += 1;
        });
      });
      const kurve = { takt: [0, 30, 60, 120, 200].map((t) => rund(kern.beat(t))), frist: [0, 30, 60, 120].map((t) => rund(kern.frist(kern.beat(t)))) };

      // Ein Stich: in Reichweite, an der Spitze, zu früh, ins Leere.
      const W0 = welten[0];
      const bis = (S, t) => { while (S.ms / 1000 < t && !S.aus) kern.schritt(S); return S; };
      const neu = () => kern.neuerLauf(kern.neueWelt(W0.saat));
      const g0 = W0.liste[0];
      const stich = (dt, seite = g0.seite) => { const S = bis(neu(), g0.T + dt); kern.tippen(S, seite); bis(S, S.ms / 1000 + 0.12); return { p: S.punkte, fehl: S.fehl, offen: Math.round(S.offen - S.ms) > 0, gegner: S.gegner }; };
      const stiche = { spitze: stich(0.02), spaeter: stich(0.6), voraus: stich(-0.05), zufrueh: stich(-0.3), falsch: stich(0.1, -g0.seite) };
      // Wer offen dasteht, sticht nicht; der zweite Fehlstich kostet mehr.
      const S1 = bis(neu(), g0.T - 1.2);
      kern.tippen(S1, 1); kern.schritt(S1);
      const offen1 = S1.offen - S1.ms;
      const taub = kern.tippen(S1, 1);
      while (S1.ms < S1.offen) kern.schritt(S1);
      kern.tippen(S1, 1); kern.schritt(S1);
      const stolpern = { offen1, taub, offen2: S1.offen - S1.ms, tipps: S1.tipps };
      // Die Arten: Der Pilot ficht bis zum ersten seiner Art, dann einzeln.
      const art = (nr, i, tun) => {
        const f = W0.liste.find((x) => x.nr === nr && x.i === i);
        const S = neu();
        while (!S.aus && !S.da.some((x) => x.id === f.id && S.ms / 1000 >= f.T0 - 0.05)) { const d = kern.pilot(S); if (d) kern.tippen(S, d); kern.schritt(S); }
        return tun(S, S.da.find((x) => x.id === f.id));
      };
      const stechen = (S, seite) => { kern.tippen(S, seite); bis(S, S.ms / 1000 + 0.12); };
      const arten = {
        hauptmann: art(0, 6, (S, f) => { bis(S, f.T + 0.05); const d = f.seite; stechen(S, d); const nach1 = f.weg; stechen(S, d); return { nach1, nach2: f.weg, fehl: S.fehl }; }),
        mantel: art(0, 14, (S, f) => { bis(S, f.T + 0.05); const d = f.seite; stechen(S, d); const drueben = f.seite === -d && !f.weg; bis(S, f.landet + 0.03); stechen(S, -d); return { drueben, weg: f.weg, fehl: S.fehl }; }),
        messer: art(1, 3, (S, f) => { bis(S, f.T + 0.03); const s = kern.ort(f, S.ms / 1000); stechen(S, f.seite); return { nah: s < K.R + 0.05, weg: f.weg, fehl: S.fehl }; }),
        schildZu: art(1, 12, (S, f) => { bis(S, f.T0 + 0.2); kern.tippen(S, f.seite); kern.schritt(S); return { wie: S.ereignis.find((e) => e.art === "fehl")?.wie || "", weg: f.weg, fehl: S.fehl }; }),
        schildAuf: art(1, 12, (S, f) => { bis(S, f.T + 0.05); stechen(S, f.seite); return { weg: f.weg, fehl: S.fehl }; }),
        laeufer: art(2, 3, (S, f) => ({ schneller: rund(f.v / kern.tempo(f.b), 10) })),
      };
      return { genau, nochmal, pilot: { kuerzeste: Math.min(...pilot.map((p) => p.ms)), fehl: pilot.reduce((a, p) => a + p.fehl, 0), punkte: Math.min(...pilot.map((p) => p.punkte)), duelle: Math.min(...pilot.map((p) => p.duelle)) }, langsam,
        nichts: { zeit: Math.max(...nichts.map((x) => x.ms)), punkte: Math.max(...nichts.map((x) => x.punkte)) }, haemmer, einseitig: Math.max(...einseitig.map((x) => x.ms)),
        fehler, engste: rund(engste, 1000), kurve, stiche, stolpern, arten };
    });
    pruefe(/links oder rechts/.test(satz) && /Reichweite/.test(satz) && satz.length < 140, `Musketier: Der Satz vor dem Start erklärt nicht, wie man sticht: «${satz}»`);
    pruefe(befund.genau.every((r) => r.tick * 11 >= 62000 && r.fehl === 0 && r.duelle >= 2 && r.bogen >= 2 && r.gegner >= 40 && r.punkte > r.gegner + r.duelle * 5 && r.grund !== "")
      && new Set(befund.genau.map((r) => JSON.stringify(r))).size === 4,
      `Musketier: Der Pilot kommt nicht in jeder Welt über eine Minute mit zwei Duellen, oder die Welten gleichen sich: ${JSON.stringify(befund.genau)}`);
    pruefe(JSON.stringify(befund.nochmal) === JSON.stringify(befund.genau[0]), `Musketier: Dieselbe Saat gibt nicht denselben Lauf: ${JSON.stringify([befund.genau[0], befund.nochmal])}`);
    pruefe(befund.pilot.kuerzeste >= 120000 && befund.pilot.fehl === 0 && befund.pilot.duelle >= 4 && befund.langsam < 240000 && befund.langsam > 40000,
      `Musketier: Der Pilot schafft nicht in zwölf Welten zwei Minuten ohne Fehlstich, oder ein langsamer (230 ms) kommt nie an seine Grenze: ${JSON.stringify([befund.pilot, befund.langsam])}`);
    pruefe(befund.nichts.zeit < 5500 && befund.nichts.punkte === 0 && befund.einseitig < 12000 && befund.haemmer.every((h) => h.zeit < 16000 && h.punkte <= 12),
      `Musketier: Nichts tun, nur eine Seite oder Hämmern reicht zu weit: ${JSON.stringify({ nichts: befund.nichts, einseitig: befund.einseitig, haemmer: befund.haemmer })}`);
    pruefe(Object.values(befund.fehler).every((n) => n === 0) && befund.engste >= 0.16,
      `Musketier: Neue Gegner kommen nicht an fester Stelle zuerst allein, zwei sind zugleich fällig, oder die Duelle stimmen nicht: ${JSON.stringify([befund.fehler, befund.engste])}`);
    const fallend = (l) => l.every((v, i) => i === 0 || v < l[i - 1]);
    pruefe(fallend(befund.kurve.takt) && fallend(befund.kurve.frist) && befund.kurve.takt[0] >= 0.95 && befund.kurve.takt[2] <= 0.55 && befund.kurve.takt[4] <= 0.3 && befund.kurve.frist[0] >= 1.1 && befund.kurve.frist[3] <= 0.6,
      `Musketier: Takt und Frist werden nicht zügig knapper: ${JSON.stringify(befund.kurve)}`);
    const b = befund.stiche;
    pruefe(b.spitze.p === 2 && b.spaeter.p === 1 && b.voraus.p === 2 && b.voraus.fehl === 0 && [b.zufrueh, b.falsch].every((x) => x.p === 0 && x.fehl === 1 && x.offen)
      && befund.stolpern.offen1 === 360 && befund.stolpern.offen2 === 620 && befund.stolpern.taub === false && befund.stolpern.tipps === 2,
      `Musketier: Ein Stich zählt nicht 1, an der Spitze 2 – oder ein Stich ins Leere lässt ihn nicht offen stehen (beim zweiten Mal länger): ${JSON.stringify([b, befund.stolpern])}`);
    const a = befund.arten;
    pruefe(!a.hauptmann.nach1 && a.hauptmann.nach2 && a.mantel.drueben && a.mantel.weg && a.messer.nah && a.messer.weg && a.schildZu.wie === "schild" && !a.schildZu.weg && a.schildAuf.weg
      && a.laeufer.schneller >= 1.6 && [a.hauptmann, a.mantel, a.messer, a.schildAuf].every((x) => x.fehl === 0),
      `Musketier: Hauptmann (zwei Stiche), Mantelträger (andere Seite), Messer, Schild oder Läufer verhalten sich nicht wie beschrieben: ${JSON.stringify(a)}`);

    // Quer dieselbe Welt, derselbe Lauf.
    await seite.setViewportSize({ width: 1180, height: 700 });
    await seite.waitForTimeout(150);
    const quer = await seite.evaluate(() => {
      const H = window.LernappMusketier, st = H.state;
      H.halte(7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot(true);
      H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) { if (st.autopilot && st.S.ms >= 62000) H.autopilot(false); H.takt(1 / 60); }
      H.autopilot(false);
      return { tick: st.S.tick, punkte: st.punkte, grund: st.S.grund, breit: H.view.cssW, hoch: H.view.hoch };
    });
    pruefe(quer.breit > 1000 && !quer.hoch && quer.tick === befund.genau[0].tick && quer.punkte === befund.genau[0].punkte && quer.grund === befund.genau[0].grund,
      `Musketier: Quer entsteht ein anderer Lauf als hoch: ${JSON.stringify([quer, befund.genau[0]])}`);
    await seite.setViewportSize({ width: 420, height: 760 });
    await seite.waitForTimeout(150);

    // Finger, Maus und Tasten: Der erste Tipp startet nur, danach sticht jeder
    // auf seine Seite; eine gehaltene Taste zählt einmal.
    const eingaben = await seite.evaluate(() => {
      const H = window.LernappMusketier, st = H.state;
      const host = document.querySelector("#mus-stage");
      const probe = (tun) => {
        H.halte(7919);
        document.querySelector(".cm-bar-left .cm-icon-again").click();
        document.activeElement?.blur?.();
        const vor = st.phase;
        tun(1);
        const los = [st.phase, st.S.tipps, st.S.schlange.length];
        for (let i = 0; i < 12; i += 1) H.takt(1 / 60);
        const aus = [];
        for (const d of [-1, 1]) {
          st.S.offen = 0; st.S.frei = 0;
          tun(d);
          for (let i = 0; i < 3; i += 1) H.takt(1 / 60);
          aus.push(st.S.letzteSeite);
        }
        return { vor, los, aus, tipps: st.S.tipps };
      };
      const zeig = (art, id) => (d) => host.dispatchEvent(new PointerEvent("pointerdown", { pointerId: id, pointerType: art, button: 0, clientX: d < 0 ? 90 : 330, clientY: 500, bubbles: true }));
      const taste = (l, r) => (d) => document.dispatchEvent(new KeyboardEvent("keydown", { key: d < 0 ? l : r, bubbles: true, cancelable: true }));
      const alle = { finger: probe(zeig("touch", 5)), maus: probe(zeig("mouse", 1)), pfeile: probe(taste("ArrowLeft", "ArrowRight")), ad: probe(taste("a", "d")) };
      const vorher = st.S.tipps;
      st.S.offen = 0; st.S.frei = 0;
      for (let i = 0; i < 5; i += 1) { document.dispatchEvent(new KeyboardEvent("keydown", { key: "a", repeat: true, bubbles: true })); H.takt(1 / 60); }
      return { alle, gehalten: st.S.tipps - vorher, rollt: window.scrollY };
    });
    await seite.waitForTimeout(600);
    const weg = await seite.evaluate(() => getComputedStyle(document.querySelector(".mus-prompt")).opacity);
    pruefe(Object.values(eingaben.alle).every((e) => e.vor === "bereit" && e.los.join() === "spiel,0,0" && e.aus.join() === "-1,1" && e.tipps === 2) && eingaben.gehalten === 0 && eingaben.rollt === 0 && weg === "0",
      `Musketier: Finger, Maus oder Tasten starten nicht oder stechen nicht auf ihre Seite: ${JSON.stringify([eingaben, weg])}`);

    // Nach dem ersten Duell rührt er sich nicht mehr: Die Tafel mit der
    // Rechnung – Stiche, Spitzen, Duelle × 5.
    await seite.evaluate(() => {
      const H = window.LernappMusketier, st = H.state;
      H.halte(7919);
      document.querySelector(".cm-bar-left .cm-icon-again").click();
      H.autopilot(true);
      H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) { if (st.autopilot && st.S.duelle >= 1 && st.S.bogen >= 1) H.autopilot(false); H.takt(1 / 60); }
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForTimeout(1600);
    const tafel = await seite.evaluate(() => {
      const st = window.LernappMusketier.state, S = st.S;
      return {
        zahl: document.querySelector(".cm-result-score")?.textContent, label: document.querySelector(".cm-result-label")?.textContent || "",
        text: document.querySelector(".cm-result-detail")?.textContent || "",
        kasse: [...document.querySelectorAll(".cm-result-rechnung > span")].map((t) => t.textContent),
        phase: st.phase, punkte: st.punkte, spitzen: S.spitzen, stiche: S.punkte - S.spitzen - S.meister,
      };
    });
    const k = tafel.kasse;
    pruefe(tafel.phase === "ende" && tafel.zahl === String(tafel.punkte) && /Punkte/.test(tafel.label) && k.length === 8
      && k[0] === `${tafel.stiche} Stiche` && k[1] === String(tafel.stiche) && k[2] === `${tafel.spitzen} mit der Spitze` && k[3] === `+ ${tafel.spitzen}`
      && k[4] === "1 Duell × 5" && k[5] === "+ 5" && k[6] === "zusammen" && k[7] === String(tafel.punkte) && tafel.stiche + tafel.spitzen + 5 === tafel.punkte
      && /^Vom [A-ZÄÖÜ][a-zäöü]+ getroffen · Der Ballsaal · \d+ Sekunden$/.test(tafel.text),
      `Musketier: Nach dem Ende steht keine Tafel mit Stichen, Spitzen, Duellen × 5 = zusammen, Grund, Ort und Sekunden: ${JSON.stringify(tafel)}`);
    const ohneRegel = await klassenOhneRegel(seite);
    pruefe(ohneRegel.length === 0, `Musketier: Klassen ohne Regel: ${ohneRegel.join(", ")}`);
    await kontext.close();
  }
  {
    // Ein eigener Lauf, angeschaut – zweimal: Aufgezeichnet sind nur die Saat
    // und die Tipps; daraus entsteht derselbe Kampf Schritt für Schritt neu –
    // mit denselben Fehlstichen, demselben Klang und demselben Ende. «Nochmal»
    // zeigt genau dasselbe noch einmal.
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.addInitScript(() => {
      if (sessionStorage.getItem("__musketier")) return;
      sessionStorage.setItem("__musketier", "1");
      localStorage.setItem("mini.name", "Fechtmeisterin");
    });
    await seite.goto(`${BASIS}/musketier`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappMusketier?.view?.cssW > 0 && window.LernappMusketier.state.S, null, { timeout: 8000 });
    // Von Hand (über tippe): zwölf Sekunden gut, dazwischen zwei Stiche ins
    // Leere, dann nichts mehr.
    const spur = await seite.evaluate(() => {
      const H = window.LernappMusketier, st = H.state;
      const l = [];
      H.losGehts();
      let leer = 0;
      for (let n = 0; n < 1e5 && !st.endet; n += 1) {
        const S = st.S, t = S.ms / 1000;
        if (S.ms < 12000) {
          const d = H.kern.pilot(S, 90 + (n % 5) * 30);
          if (d) H.tippe(d);
          else if (leer < 2 && S.gegner >= 2 + leer * 2 && S.ms > S.offen + 200 && !S.da.some((f) => !f.weg && f.T - t < 0.42 && f.T - t > -2)) { leer += 1; H.tippe(1); }
        }
        H.takt(1 / 60);
        if (!st.endet) l.push([S.tick, S.punkte, S.tipps, S.fehl]);
      }
      return l;
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForFunction(() => [...(window.__miniGeister?.keys?.() || [])].some((k) => k.startsWith("musketeer_")), null, { timeout: 4000 }).catch(() => {});
    const gespielt = await seite.evaluate(() => {
      const st = window.LernappMusketier.state;
      const kennung = localStorage.getItem("mini.id");
      const geist = window.__miniGeister?.get(`musketeer_${kennung}`) || null;
      let d = null;
      try { d = JSON.parse(geist?.bahn || "null"); } catch { d = null; }
      const lauf = window.LernappGeist.entpacke(geist?.bahn);
      const toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return {
        kennung, saat: d?.s ?? null, level: geist?.level || "", mitEingabe: Boolean(lauf?.a && lauf?.b && lauf?.c), aus: lauf?.c ? Math.floor(lauf.c[lauf.c.length - 1] / 10) : -1,
        punkte: st.punkte, grund: st.grund, tipps: st.S.tipps, fehl: st.S.fehl, tick: st.S.tick,
        fehlTon: toene.filter((t) => t === "musketier.fehl").length, todTon: toene.filter((t) => t === "musketier.getroffen").length, kurs: window.LernappMusketier.kursText(30),
      };
    });
    pruefe(gespielt.kennung && Number.isInteger(gespielt.saat) && gespielt.level === "m1" && gespielt.mitEingabe && gespielt.aus === 1
      && gespielt.tipps >= 8 && gespielt.fehl >= 1 && gespielt.punkte >= 6 && gespielt.grund !== "" && gespielt.fehlTon === gespielt.fehl && gespielt.todTon === 1,
      `Musketier: Der Lauf wird nicht mit Saat, Tipps und Ende hinterlegt (oder es klingt nicht): ${JSON.stringify({ ...gespielt, kurs: undefined })}`);
    await seite.goto(`${BASIS}/musketier?zuschauen=${gespielt.kennung}`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappMusketier?.state?.phase === "zuschauen", null, { timeout: 8000 }).catch(() => {});
    const kurs = await seite.evaluate(() => window.LernappMusketier.kursText(30));
    pruefe(kurs === gespielt.kurs && kurs.split(" ").length === 30, `Musketier: Beim Zuschauen kommen andere Gegner:\n  gespielt ${gespielt.kurs.slice(0, 300)}\n  angeschaut ${kurs.slice(0, 300)}`);
    const beobachten = (leeren) => seite.evaluate((leeren) => {
      window.__schau = { aus: 0, tafel: 0, weg: [], zu: false };
      if (leeren && window.ArcadeKlang) window.ArcadeKlang.protokoll.length = 0;
      const st = window.LernappMusketier.state;
      const f = () => {
        if (st.phase === "zuschauen" && !st.endet && st.S.tick > 9) window.__schau.weg.push([st.S.tick, st.S.punkte, st.S.tipps, st.S.fehl]);
        if (!window.__schau.aus && st.endet) window.__schau.aus = performance.now();
        const offen = Boolean(document.querySelector(".gz-tafel:not([hidden])"));
        if (!offen) window.__schau.zu = true;
        if (!window.__schau.tafel && window.__schau.zu && offen) window.__schau.tafel = performance.now();
        if (!window.__schau.tafel) requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    }, leeren);
    const ansehen = () => seite.evaluate(() => {
      const st = window.LernappMusketier.state;
      const toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return {
        phase: st.phase, punkte: st.punkte, grund: st.grund, endet: st.endet > 0, tafel: Boolean(document.querySelector(".gz-tafel:not([hidden]) .gz-nochmal")),
        tipps: st.S.tipps, fehl: st.S.fehl, tick: st.S.tick, fehlTon: toene.filter((t) => t === "musketier.fehl").length, todTon: toene.filter((t) => t === "musketier.getroffen").length,
        vorTafel: Math.round((window.__schau.tafel || performance.now()) - window.__schau.aus), weg: window.__schau.weg,
      };
    });
    const damals = new Map(spur.map((p) => [p[0], p]));
    const vergleich = (l) => {
      const beide = l.filter((q) => damals.has(q[0]));
      return { proben: l.length, gleich: beide.length, anders: beide.filter((q) => q.some((v, i) => v !== damals.get(q[0])[i])).length };
    };
    await beobachten(false);
    // Beim Zuschauen sticht der Finger nicht.
    await seite.mouse.click(100, 500);
    await seite.keyboard.press("ArrowRight");
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const erstes = await ansehen();
    await beobachten(true);
    await seite.click(".gz-nochmal").catch(() => {});
    await seite.waitForFunction(() => window.LernappMusketier.state.phase === "zuschauen" && !window.LernappMusketier.state.endet, null, { timeout: 4000 }).catch(() => {});
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const zweites = await ansehen();
    [["erste", erstes], ["zweite", zweites]].forEach(([wie, a]) => {
      const neben = vergleich(a.weg);
      pruefe(a.phase === "zuschauen" && a.tafel && a.endet && ["punkte", "grund", "tipps", "fehl", "tick"].every((w) => a[w] === gespielt[w]),
        `Musketier: Beim ${wie}n Zuschauen geschieht nicht dasselbe wie gespielt: ${JSON.stringify({ gespielt: { ...gespielt, kurs: undefined }, angeschaut: { ...a, weg: undefined } })}`);
      pruefe(a.fehlTon === gespielt.fehl && a.todTon === 1 && a.vorTafel >= 800 && neben.gleich > 60 && neben.anders === 0,
        `Musketier: Beim ${wie}n Zuschauen fehlt der Klang oder das Ende vor der Tafel, oder ein Stich fällt in einen anderen Schritt: ${JSON.stringify({ ...a, weg: undefined, neben })}`);
    });
    await kontext.close();
  }
