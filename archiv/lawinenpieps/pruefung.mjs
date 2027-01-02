// Lawinenpieps: der Abschnitt aus scripts/check-spiele.mjs. Er läuft nicht für sich,
// sondern nur dort, zwischen den anderen Abschnitten (er braucht browser, pruefe …).

  // --- 4g70. Lawinenpieps: suchen, sondieren, graben – gegen die Überlebensuhr ----
  // Das Suchgerät zeigt Distanz und Pfeil zum Verschütteten. Der Pfeil folgt
  // der Feldlinie seines Senders (ein Dipol): Wer ihm folgt, kommt hin, bei
  // schräger Achse im Bogen. Weiter als 40 m zeigt es nichts; direkt über
  // ihm zeigt es die Tiefe, und nirgends weniger. Die Sonde trifft bis 0,6 m
  // daneben, sonst bleibt ein Loch; gegraben wird, solange der Knopf
  // gehalten wird, je tiefer, desto länger. Wer einen ausgräbt, bekommt die
  // Sekunden seiner Uhr als Punkte; läuft sie ab, ist die Runde vorbei.
  // Jede Lawine bringt ihr Neues allein: von unten (2), ohne Signal am Start
  // (3), tief (4), im Bogen (5), zwei Verschüttete (6), Schollen, die bremsen
  // (7), das Handy eines Helfers, das stört (8) – wer zu ihm geht, dem
  // schaltet er es aus –, drei (10). Die Uhr lässt anfangs gut viermal so
  // viel Zeit, wie ein sauberer Lauf braucht, später gut das Anderthalbfache.
  // Dieselbe Saat gibt dieselben Lawinen. Der Pilot kommt in jeder Welt über
  // Lawine 10 hinaus; wer nichts tut, ist nach der ersten Uhr draussen;
  // genaue nachgebildete Spieler holen klar mehr als ungenaue, und auch die
  // ungenauen kommen über die ersten drei Lawinen.
  {
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.goto(`${BASIS}/lawinenpieps`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappLawinenpieps?.view?.cssW > 0 && window.LernappLawinenpieps.state.S, null, { timeout: 8000 });
    const befund = await seite.evaluate(() => {
      const H = window.LernappLawinenpieps;
      const { K, kern, pilot } = H;
      const RS = kern.RS;
      const st = H.state;
      const neu = () => { document.querySelector(".cm-bar-left .cm-icon-again").click(); };
      const wuerfel = (saat) => { let a = saat >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; };
      const normal = (z) => Math.sqrt(-2 * Math.log(Math.max(1e-9, z()))) * Math.cos(2 * Math.PI * z());
      const rund = (v, n = 10) => Math.round(v * n) / n;
      const mittel = (a) => a.reduce((s, v) => s + v, 0) / a.length;

      // Der Pilot im Spiel selbst – Bild für Bild, wie am Gerät.
      const spiel = (saat, maxT) => {
        H.halte(saat);
        neu();
        H.autopilot(true);
        H.losGehts();
        for (let n = 0; n < 2e5 && !st.endet && st.S.ms < maxT * 1000; n += 1) H.takt(1 / 60);
        const S = st.S;
        return { n: S.n, punkte: st.punkte, gerettet: S.gerettetZahl, stiche: S.stiche, t: rund(S.ms / 1000), kurs: H.kursText(4) };
      };
      const genau = [1, 2, 3, 4].map((i) => spiel(i * 7919, 240));
      const nochmal = spiel(7919, 240);
      H.autopilot(false);

      // Wer nichts tut.
      H.halte(7919);
      neu();
      H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) H.takt(1 / 60);
      const nichts = { t: rund(st.S.ms / 1000, 100), n: st.S.n, grund: st.grund, punkte: st.punkte, uhr1: kern.lawineBis(st.S.W, 1).uhr / 1000 };

      // Nachgebildete Spieler am Kern: der Pilot mit Verzug, unruhiger Hand
      // (sie liegt um streu Meter daneben, und das wandert) und einem Finger,
      // der nur so schnell ist (m/s).
      const mensch = (saat, verz, streu, finger) => {
        const S = kern.neuerLauf(kern.neueWelt(wuerfel(saat)));
        const P = pilot.pilotNeu();
        const rz = wuerfel(saat * 31 + 7);
        const schlange = [];
        let soll = { x: S.a / RS, y: S.b / RS }, fx = soll.x, fy = soll.y, druecke = 0, halten = false, ox = 0, oy = 0;
        while (!S.aus && S.ms < 600000) {
          const z = pilot.ziel(S, P);
          ox = ox * 0.946 + normal(rz) * streu * 0.324; oy = oy * 0.946 + normal(rz) * streu * 0.324;
          schlange.push({ t: S.ms + verz, x: z.x + ox, y: z.y + oy, druck: z.druck, halten: z.halten });
          while (schlange.length && schlange[0].t <= S.ms) { const q = schlange.shift(); soll = q; if (q.druck) druecke += 1; halten = q.halten; }
          const m = (finger * K.TAKT_MS) / 1000;
          const dx = soll.x - fx, dy = soll.y - fy, d = Math.hypot(dx, dy);
          if (d > m) { fx += (dx / d) * m; fy += (dy / d) * m; } else { fx = soll.x; fy = soll.y; }
          if (kern.fest(S)) { fx = S.a / RS; fy = S.b / RS; }
          const p = kern.gehen(S, fx, fy);
          kern.schritt(S, p.a, p.b, (halten ? 1 : 0) | ((druecke & 63) << 2));
        }
        return { n: S.n, punkte: S.punkte, gerettet: S.gerettetZahl };
      };
      const saaten = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => i * 104729);
      const fein = saaten.map((s) => mensch(s, 150, 0.15, 7));
      const grob = saaten.map((s) => mensch(s, 350, 0.5, 4));

      // Die Lawinen aus der Saat: was wann kommt, wie weit, wie tief, wie
      // schief, und wie viel Zeit die Uhr lässt. Und das Gerät daran: Wer dem
      // Pfeil in Schritten von 25 cm folgt, kommt bis auf 3 m hin (weg: wie
      // viel weiter als gerade), und um den Verschütteten herum zeigt es nie
      // weniger als die Tiefe.
      const weltText = (W, n) => {
        const zeilen = [];
        for (let i = 1; i <= n; i += 1) {
          const L = kern.lawineBis(W, i);
          zeilen.push(`${L.lang}x${L.breit} ${rund(L.start.x)}/${rund(L.start.y)} ${L.uhr} ${L.opfer.map((o) => `${rund(o.x)}/${rund(o.y)}/${o.h}`).join(",")} s${L.schollen.length} ${L.helfer ? "H" : "-"}`);
        }
        return zeilen.join("|");
      };
      const bau = [1, 2, 3, 4, 5, 6].map((i) => {
        const W = kern.neueWelt(wuerfel(i * 7907));
        const zeilen = [];
        for (let n = 1; n <= 16; n += 1) {
          const L = kern.lawineBis(W, n);
          const o = L.opfer[0];
          const s0 = kern.signalVon(o, L.start.x, L.start.y);
          const gx = o.x - L.start.x, gy = o.y - L.start.y, gl = Math.hypot(gx, gy);
          const winkel = Math.round((Math.acos(Math.max(-1, Math.min(1, (s0.ax * gx + s0.ay * gy) / gl))) * 180) / Math.PI);
          let x = L.start.x, y = L.start.y, weg = 0, hin = false;
          for (let k = 0; k < 2000 && !hin; k += 1) {
            const s = kern.signalVon(o, x, y);
            if (s.rho < K.FEIN) hin = true;
            else { x += s.ax * 0.25; y += s.ay * 0.25; weg += 0.25; }
          }
          let min = 99;
          for (let dx = -3; dx <= 3; dx += 0.1) for (let dy = -3; dy <= 3; dy += 0.1) min = Math.min(min, kern.signalVon(o, o.x + dx, o.y + dy).D);
          zeilen.push({
            n, opfer: L.opfer.length, neu: L.p.neu, h: Math.max(...L.opfer.map((q) => q.h)), bogen: rund(o.bogen, 100),
            D0: rund(Math.min(...L.opfer.map((q) => kern.signalVon(q, L.start.x, L.start.y).D))), schollen: L.schollen.length, helfer: Boolean(L.helfer),
            f: rund(L.uhr / 1000 / L.ideal, 100), luft: rund(L.uhr / 1000 - L.ideal), winkel, weg: hin ? rund(weg / (gl - K.FEIN), 100) : 99,
            ueber: rund(kern.signalVon(o, o.x, o.y).D - o.h, 1e6), unter: rund(min - o.h, 1e6),
          });
        }
        return {
          gleich: weltText(W, 12) === weltText(kern.neueWelt(wuerfel(i * 7907)), 12),
          anders: weltText(W, 12) !== weltText(kern.neueWelt(wuerfel(i * 7907 + 1)), 12),
          zeilen,
        };
      });

      // Am Kern: Der Pilot spielt bis Lawine 8; beim Start jeder Lawine
      // steht, was das Gerät zeigt. Dann: das Handy des Helfers stört bis
      // 9 m, und ganz nah bei ihm schaltet er es aus.
      const S = kern.neuerLauf(kern.neueWelt(wuerfel(7919)));
      const P = pilot.pilotNeu();
      const anfang = {};
      let druecke = 0;
      for (let k = 0; k < 2e5 && !S.aus && !(S.n === 8 && S.phase === "suche"); k += 1) {
        const z = pilot.ziel(S, P);
        if (z.druck) druecke += 1;
        const p = kern.gehen(S, z.x, z.y);
        kern.schritt(S, p.a, p.b, (z.halten ? 1 : 0) | ((druecke & 63) << 2));
        if (S.phase === "intro" && !(S.n in anfang)) anfang[S.n] = { da: S.geraet.da, D: rund(S.geraet.D), anzeige: S.geraet.anzeige };
      }
      const L8 = S.L;
      const stelle = (x, y, c = druecke << 2) => kern.schritt(S, Math.round(x * RS), Math.round(y * RS), c);
      const stoerung = { n: S.n, helfer: Boolean(L8.helfer) };
      if (L8.helfer) {
        const h = L8.helfer;
        stelle(h.x + 14, h.y);
        stoerung.fern = rund(S.geraet.stoer, 100);
        const zahlen = new Set();
        for (let k = 0; k < 40; k += 1) { stelle(h.x + 3, h.y); zahlen.add(S.geraet.anzeige); }
        stoerung.nah = rund(S.geraet.stoer, 100);
        stoerung.zahlen = zahlen.size;
        stelle(h.x + 1.2, h.y);
        stoerung.aus = S.stoerAus;
        stoerung.ereignis = S.ereignis.map((e) => e.art).join();
        stelle(h.x + 3, h.y);
        stoerung.danach = S.geraet.stoer;
      }

      // Am Kern: Sonde und Schaufel. Daneben gestochen (0,8 m) bleibt ein
      // Loch; 0,4 m daneben trifft sie. Gegraben wird nur mit gehaltenem
      // Knopf, so lange, wie seine Tiefe verlangt; dann gibt es die Sekunden
      // der Uhr als Punkte.
      const A = kern.neuerLauf(kern.neueWelt(wuerfel(31)));
      while (A.phase === "intro") kern.schritt(A, A.a, A.b, 0);
      const o = A.L.opfer[0];
      const geh = (x, y, c) => kern.schritt(A, Math.round(x * RS), Math.round(y * RS), c);
      geh(o.x + 0.8, o.y, 0);
      geh(o.x + 0.8, o.y, 1 << 2);
      const stich1 = A.stiche;
      for (let k = 0; k < 20; k += 1) geh(o.x + 0.8, o.y, 1 << 2);
      const daneben = { stiche: A.stiche, loecher: A.loecher.length, fund: Boolean(A.fund), stich1 };
      geh(o.x + 0.4, o.y, 2 << 2);
      for (let k = 0; k < 20; k += 1) geh(o.x + 0.4, o.y, 2 << 2);
      const ohneHalten = { fund: Boolean(A.fund), ms: A.fund ? A.fund.ms : -1, loecher: A.loecher.length };
      let gegraben = 0, gerettet = null;
      for (let k = 0; k < 400 && !gerettet; k += 1) {
        geh(o.x + 0.4, o.y, (2 << 2) | 1);
        gegraben += K.TAKT_MS;
        const e = A.ereignis.find((q) => q.art === "gerettet");
        if (e) gerettet = { punkte: e.punkte, rest: e.rest };
      }
      const grube = { noetig: kern.grabMs(o.h), gegraben, h: o.h, gerettet, punkte: A.punkte, phase: A.phase, tiefer: kern.grabMs(1.8) > kern.grabMs(o.h) + 1000 };
      // Wie schnell es geht: im Pulver, auf dem Kegel, über eine Scholle.
      const L7 = kern.lawineBis(kern.neueWelt(wuerfel(7907)), 7);
      const sch = L7.schollen[0];
      let kegel = null;
      for (let y = 2; y < L7.lang && kegel === null; y += 1.5) {
        const [l, r] = kern.rand(L7, y);
        const v = kern.tempoBei(L7, (l + r) / 2, y);
        if (v > K.V_SCHOLLE && v < 1) kegel = v;
      }
      const tempo = sch ? { scholle: kern.tempoBei(L7, sch.x, sch.y), kegel, pulver: kern.tempoBei(L7, L7.box.x0 + 1, L7.box.y1 - 1) } : null;

      return { genau, nochmal, nichts, fein, grob, bau, anfang, stoerung, daneben, ohneHalten, grube, tempo };
    });
    const b = befund;
    const zeile = (n) => b.bau.map((w) => w.zeilen[n - 1]);
    pruefe(b.bau.every((w) => w.gleich && w.anders),
      `Lawinenpieps: Dieselbe Saat gibt nicht dieselben Lawinen, oder eine andere Saat dieselben.`);
    // Das Neue kommt allein, in fester Folge.
    const allein = (n, opfer, schollen, helfer) => zeile(n).every((l) => l.opfer === opfer && (l.schollen > 0) === schollen && l.helfer === helfer);
    pruefe(allein(1, 1, false, false) && allein(2, 1, false, false) && allein(3, 1, false, false) && allein(4, 1, false, false) && allein(5, 1, false, false)
      && allein(6, 2, false, false) && allein(7, 1, true, false) && allein(8, 1, false, true) && allein(10, 3, false, false)
      && zeile(1).every((l) => l.h === 0.8 && l.D0 <= 16 && l.winkel <= 15) && zeile(3).every((l) => l.D0 > 40 && l.h === 1) && zeile(4).every((l) => l.h === 1.8)
      && zeile(5).every((l) => l.bogen >= 0.78 && l.winkel >= 45 && l.weg >= 1.15) && zeile(2).every((l) => l.h === 1 && l.D0 <= 26),
      `Lawinenpieps: Die Lawinen bringen ihr Neues nicht allein und in fester Folge: ${JSON.stringify(b.bau.map((w) => w.zeilen.slice(0, 10).map((l) => `${l.n}:${l.opfer}${l.schollen ? "S" : ""}${l.helfer ? "H" : ""} h${l.h} b${l.bogen} D${l.D0} w${l.winkel}`).join(" ")))}`);
    // Das Gerät: Dem Pfeil nach kommt man immer hin (bei starkem Bogen auf
    // einem Umweg), und es zeigt über ihm die Tiefe, nirgends weniger.
    const alle = b.bau.flatMap((w) => w.zeilen);
    pruefe(alle.every((l) => l.weg <= 1.6 && l.ueber === 0 && l.unter >= 0),
      `Lawinenpieps: Dem Pfeil nach kommt man nicht hin, oder das Gerät zeigt über ihm nicht die Tiefe (oder anderswo weniger): ${JSON.stringify(alle.filter((l) => !(l.weg <= 1.6 && l.ueber === 0 && l.unter >= 0)))}`);
    // Die Uhr: anfangs viel Luft, dann stetig knapper – nie unter dem
    // Anderthalbfachen der sauberen Zeit, abzüglich einer Spur.
    const fMin = (von, bis) => Math.min(...b.bau.flatMap((w) => w.zeilen.filter((l) => l.n >= von && l.n <= bis).map((l) => l.f)));
    const fMax = (von, bis) => Math.max(...b.bau.flatMap((w) => w.zeilen.filter((l) => l.n >= von && l.n <= bis).map((l) => l.f)));
    pruefe(fMin(1, 2) >= 3.6 && fMin(3, 5) >= 2.6 && fMin(6, 8) >= 2.1 && fMax(6, 8) <= 2.6 && fMax(10, 10) <= 1.75 && fMax(11, 16) <= 1.6 && fMin(11, 16) >= 1.32 && alle.every((l) => l.luft >= 3),
      `Lawinenpieps: Die Überlebensuhr wird nicht stetig knapper (anfangs gut viermal, später gut anderthalbmal die saubere Zeit): ${JSON.stringify(b.bau.map((w) => w.zeilen.map((l) => `${l.n}:${l.f}`).join(" ")))}`);
    pruefe(b.anfang[1]?.da && b.anfang[1].D <= 16 && b.anfang[3] && b.anfang[3].da === false && b.anfang[3].anzeige === null && b.anfang[4]?.da,
      `Lawinenpieps: Das Gerät zeigt nicht, was es soll – nah gleich ein Signal, weiter als 40 m keines: ${JSON.stringify(b.anfang)}`);
    pruefe(b.stoerung.n === 8 && b.stoerung.helfer && b.stoerung.fern === 0 && b.stoerung.nah >= 0.5 && b.stoerung.zahlen >= 4 && b.stoerung.aus && /handy/.test(b.stoerung.ereignis) && b.stoerung.danach === 0,
      `Lawinenpieps: Das Handy des Helfers stört nicht nur in seiner Nähe, oder er schaltet es nicht aus, wenn man zu ihm geht: ${JSON.stringify(b.stoerung)}`);
    pruefe(b.daneben.stich1 === 1 && b.daneben.stiche === 1 && b.daneben.loecher === 1 && !b.daneben.fund && b.ohneHalten.fund && b.ohneHalten.ms === 0 && b.ohneHalten.loecher === 1
      && b.grube.gerettet && Math.abs(b.grube.gegraben - b.grube.noetig) <= 40 && b.grube.tiefer && b.grube.gerettet.punkte === Math.ceil(b.grube.gerettet.rest / 1000) && b.grube.punkte === b.grube.gerettet.punkte && b.grube.phase === "geschafft",
      `Lawinenpieps: Sonde und Schaufel tun nicht, was sie sollen (daneben ein Loch, getroffen graben nur mit gehaltenem Knopf, Punkte = Sekunden der Uhr): ${JSON.stringify({ daneben: b.daneben, ohneHalten: b.ohneHalten, grube: b.grube })}`);
    pruefe(b.tempo && b.tempo.scholle < b.tempo.kegel && b.tempo.kegel < b.tempo.pulver && b.tempo.scholle <= 0.5,
      `Lawinenpieps: Über eine Scholle geht es nicht langsamer als auf dem Kegel, und dort nicht langsamer als im Pulver: ${JSON.stringify(b.tempo)}`);
    pruefe(b.genau.every((r) => r.n >= 10 && r.punkte >= 260 && r.stiche <= r.gerettet + 3) && b.nochmal.n === b.genau[0].n && b.nochmal.punkte === b.genau[0].punkte && b.nochmal.t === b.genau[0].t && b.nochmal.kurs === b.genau[0].kurs,
      `Lawinenpieps: Der Pilot kommt nicht in jeder Welt über Lawine 10 hinaus, oder dieselbe Welt gibt nicht denselben Lauf: ${JSON.stringify({ genau: b.genau.map((r) => ({ ...r, kurs: undefined })), nochmal: { ...b.nochmal, kurs: undefined } })}`);
    pruefe(b.nichts.grund === "zeit" && b.nichts.n === 1 && b.nichts.punkte === 0 && Math.abs(b.nichts.t - (b.nichts.uhr1 + 1.188)) <= 0.1,
      `Lawinenpieps: Wer nichts tut, ist nicht nach der ersten Uhr draussen: ${JSON.stringify(b.nichts)}`);
    const mittelP = (a) => a.reduce((s, r) => s + r.punkte, 0) / a.length;
    pruefe(mittelP(b.fein) >= mittelP(b.grob) + 15 && Math.min(...b.fein.map((r) => r.n)) >= 6 && Math.min(...b.grob.map((r) => r.n)) >= 4
      && b.fein.reduce((s, r) => s + r.n, 0) >= b.grob.reduce((s, r) => s + r.n, 0),
      `Lawinenpieps: Genaue Spieler holen nicht klar mehr als ungenaue, oder die ungenauen scheitern schon an den ersten Lawinen: ${JSON.stringify({ fein: b.fein, grob: b.grob })}`);

    // Mit Maus, Tasten, Finger und Knopf. Die Maus: Wo sie im Bild ist, geht
    // er hin und bleibt stehen (die Kamera folgt ihm erst, wenn er aus der
    // Mitte geht); ein Klick sticht die Sonde. Die Pfeiltasten gehen, die
    // Leertaste sticht.
    await seite.evaluate(() => { const H = window.LernappLawinenpieps; H.autopilot(false); H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); });
    const flaeche = await seite.evaluate(() => { const r = document.querySelector(".lp-canvas").getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
    await seite.mouse.move(flaeche.x + flaeche.w * 0.4, flaeche.y + flaeche.h * 0.6);
    const bereit = await seite.evaluate(() => window.LernappLawinenpieps.state.phase);
    await seite.mouse.down();
    await seite.mouse.up();
    await seite.waitForFunction(() => window.LernappLawinenpieps.state.S.phase === "suche", null, { timeout: 5000 }).catch(() => {});
    const start = await seite.evaluate(() => {
      const H = window.LernappLawinenpieps, S = H.state.S, RS = H.kern.RS;
      const x = S.a / RS, y = S.b / RS;
      const p = H.bildVon(x + 2, y + 1.5);
      const r = document.querySelector(".lp-canvas").getBoundingClientRect();
      return { phase: H.state.phase, x, y, px: r.left + p.x, py: r.top + p.y };
    });
    await seite.mouse.move(start.px, start.py, { steps: 4 });
    await seite.waitForTimeout(1100);
    const lageMaus = () => seite.evaluate(([mx, my]) => {
      const H = window.LernappLawinenpieps, S = H.state.S, RS = H.kern.RS;
      const r = document.querySelector(".lp-canvas").getBoundingClientRect();
      const soll = H.weltVon(mx - r.left, my - r.top);
      const z = (v) => Math.round(v * 100) / 100;
      return { x: z(S.a / RS), y: z(S.b / RS), sollX: z(soll.x), sollY: z(soll.y), stiche: S.stiche, loecher: S.loecher.length, halten: H.state.halten };
    }, [start.px, start.py]);
    const maus = await lageMaus();
    await seite.waitForTimeout(300);
    const mausSteht = await lageMaus();
    await seite.mouse.down();
    await seite.waitForTimeout(80);
    const klick = await lageMaus();
    await seite.mouse.up();
    await seite.waitForTimeout(700);
    const loch = await lageMaus();
    // Die Maus ruht über ihm – so zieht sie ihn nirgends hin.
    const hier = await seite.evaluate(([x, y]) => { const H = window.LernappLawinenpieps, p = H.bildVon(x, y), r = document.querySelector(".lp-canvas").getBoundingClientRect(); return [r.left + p.x, r.top + p.y]; }, [loch.x, loch.y]);
    await seite.mouse.move(hier[0], hier[1]);
    await seite.waitForTimeout(150);
    await seite.keyboard.down("ArrowRight");
    await seite.waitForTimeout(400);
    await seite.keyboard.up("ArrowRight");
    await seite.waitForTimeout(150);
    const rechts = await lageMaus();
    await seite.waitForTimeout(250);
    const rechtsSteht = await lageMaus();
    await seite.keyboard.down("Space");
    await seite.waitForTimeout(80);
    const leer = await lageMaus();
    await seite.keyboard.up("Space");
    await seite.waitForTimeout(700);
    const leerWeg = await lageMaus();
    const um = (a, b, e) => Math.abs(a - b) <= e;
    pruefe(bereit === "bereit" && start.phase === "spiel" && um(maus.x, start.x + 2, 0.15) && um(maus.y, start.y + 1.5, 0.15) && um(maus.x, maus.sollX, 0.05) && um(maus.y, maus.sollY, 0.05)
      && mausSteht.x === maus.x && mausSteht.y === maus.y && klick.stiche === 1 && klick.halten && loch.loecher === 1 && !loch.halten && loch.x === maus.x,
      `Lawinenpieps: Die Maus führt ihn nicht dorthin, wo sie ist (und er bleibt dort), oder ein Klick sticht nicht: ${JSON.stringify({ bereit, start, maus, mausSteht, klick, loch })}`);
    pruefe(rechts.x >= loch.x + 1 && um(rechts.y, loch.y, 0.05) && rechtsSteht.x === rechts.x && leer.stiche === 2 && leerWeg.loecher === 2 && !leerWeg.halten,
      `Lawinenpieps: Die Pfeiltasten gehen nicht, oder die Leertaste sticht nicht: ${JSON.stringify({ loch, rechts, rechtsSteht, leer, leerWeg })}`);

    // Der Finger wie ein Touchpad: Aufsetzen packt ihn, wo er steht, und
    // verschiebt nichts; die Bewegung zieht ihn eins zu eins mit (TOUCHPAD
    // 1, in Metern des Bildes). Was der Finger schneller zieht, als er im
    // Schnee rennen kann, verfällt jenseits von 1,2 m; losgelassen bleibt er
    // stehen. Der Knopf: drücken sticht, halten gräbt – losgelassen ruht
    // die Schaufel –, und ausgegraben gibt es die Sekunden der Uhr.
    const finger = await seite.evaluate(() => {
      const H = window.LernappLawinenpieps, st = H.state, RS = H.kern.RS;
      const host = document.querySelector("#lp-stage");
      const knopf = document.querySelector(".lp-knopf");
      const r = document.querySelector(".lp-canvas").getBoundingClientRect();
      const z = (v) => Math.round(v * 100) / 100;
      const lage = () => ({ x: z(st.S.a / RS), y: z(st.S.b / RS), tx: z(st.ziel.a / RS), ty: z(st.ziel.b / RS), c: st.ziel.c, kz: st.kam.z });
      const tippe = (ziel, art, id, px, py) => (art === "pointerup" ? window : ziel).dispatchEvent(new PointerEvent(art, { pointerId: id, pointerType: "touch", clientX: px, clientY: py, bubbles: true, cancelable: true }));
      const weiter = (n = 6) => { for (let i = 0; i < n; i += 1) H.takt(1 / 60); };
      weiter();
      const vor = lage();
      const x0 = r.left + r.width * 0.3, y0 = r.top + r.height * 0.75;
      tippe(host, "pointerdown", 7, x0, y0);
      weiter();
      const auf = lage();
      // 30 Pixel nach rechts und 40 hinunter, in zehn ruhigen Zügen.
      for (let i = 1; i <= 10; i += 1) { tippe(host, "pointermove", 7, x0 + 3 * i, y0 + 4 * i); weiter(4); }
      weiter(30);
      const gezogen = lage();
      // Rasch: 300 Pixel nach rechts in drei Bildern – weit mehr, als er
      // rennen kann. Der Finger ruht dann; er kommt nur gut 1,2 m weit.
      for (let i = 1; i <= 3; i += 1) { tippe(host, "pointermove", 7, x0 + 30 + 100 * i, y0 + 40); weiter(1); }
      weiter(40);
      const rasch = lage();
      tippe(host, "pointerup", 7, x0 + 330, y0 + 40);
      weiter(40);
      const weg = lage();
      // Er steht auf dem Verschütteten; der Knopf sticht und gräbt.
      const o = st.S.L.opfer[0];
      st.S.a = Math.round(o.x * RS); st.S.b = Math.round(o.y * RS);
      st.ziel = { ...st.ziel, a: st.S.a, b: st.S.b };
      weiter(4);
      const uhrVor = st.S.uhr;
      tippe(knopf, "pointerdown", 9, 0, 0);
      weiter(45);
      const sticht = { fund: Boolean(st.S.fund), text: knopf.textContent, graben: knopf.classList.contains("ist-graben"), an: knopf.classList.contains("ist-an"), ms: st.S.fund ? st.S.fund.ms : -1 };
      knopf.dispatchEvent(new PointerEvent("pointerup", { pointerId: 9, pointerType: "touch", bubbles: true }));
      weiter(2);
      const msLos = st.S.fund ? st.S.fund.ms : -1;
      weiter(30);
      const ruht = { ms: st.S.fund ? st.S.fund.ms : -1, msLos, c: st.ziel.c & 1 };
      tippe(knopf, "pointerdown", 9, 0, 0);
      let gerettet = null;
      for (let i = 0; i < 400 && !gerettet; i += 1) {
        H.takt(1 / 60);
        if (st.S.gerettetZahl >= 1) gerettet = { punkte: st.punkte, zahl: st.S.gerettetZahl, phase: st.S.phase };
      }
      knopf.dispatchEvent(new PointerEvent("pointerup", { pointerId: 9, pointerType: "touch", bubbles: true }));
      weiter(2);
      return { vor, auf, gezogen, rasch, weg, sticht, ruht, gerettet, uhrVor, stiche: st.S.stiche, knopfLos: knopf.classList.contains("ist-an"), touchpad: H.TOUCHPAD, vorsprung: H.VORSPRUNG, rollt: window.scrollY };
    });
    const f = finger;
    const proPx = f.touchpad / f.auf.kz;
    pruefe(f.touchpad === 1 && f.auf.x === f.vor.x && f.auf.y === f.vor.y && f.auf.tx === f.vor.x
      && um(f.gezogen.x - f.auf.x, 30 * proPx, 0.06) && um(f.gezogen.y - f.auf.y, 40 * proPx, 0.06)
      && f.rasch.x - f.gezogen.x >= f.vorsprung - 0.1 && f.rasch.x - f.gezogen.x <= f.vorsprung + 0.5
      && f.weg.x === f.rasch.x && f.weg.y === f.rasch.y && f.weg.x === f.weg.tx && f.weg.y === f.weg.ty && f.rollt === 0,
      `Lawinenpieps: Der Finger führt ihn nicht eins zu eins wie ein Touchpad, oder was zu rasch gezogen ist, verfällt nicht: ${JSON.stringify(f)}`);
    pruefe(f.sticht.fund && f.sticht.graben && f.sticht.an && /graben/.test(f.sticht.text) && f.sticht.ms > 0 && f.ruht.ms === f.ruht.msLos && f.ruht.c === 0
      && f.gerettet && f.gerettet.zahl === 1 && f.gerettet.punkte > 0 && f.gerettet.punkte <= Math.ceil(f.uhrVor / 1000) && f.gerettet.phase === "geschafft" && !f.knopfLos && f.stiche === 3,
      `Lawinenpieps: Der Knopf sticht nicht, gräbt nicht nur gehalten, oder ausgegraben gibt es nicht die Sekunden der Uhr: ${JSON.stringify(f)}`);
    const knopfRahmen = await seite.evaluate(() => { const k = document.querySelector(".lp-knopf").getBoundingClientRect(); return { l: k.left, r: k.right, t: k.top, b: k.bottom, w: k.width, vw: innerWidth, vh: innerHeight }; });
    pruefe(knopfRahmen.w >= 72 && knopfRahmen.r <= knopfRahmen.vw && knopfRahmen.b <= knopfRahmen.vh && knopfRahmen.l >= knopfRahmen.vw / 2 && knopfRahmen.t >= knopfRahmen.vh / 2,
      `Lawinenpieps: Der Knopf steht nicht gross genug unten rechts: ${JSON.stringify(knopfRahmen)}`);

    // Nun tut keiner mehr etwas: Die Uhr der nächsten Lawine läuft ab, und
    // kurz darauf steht die Tafel da.
    await seite.evaluate(() => { const H = window.LernappLawinenpieps; for (let n = 0; n < 1e5 && !H.state.endet; n += 1) H.takt(1 / 60); });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForTimeout(300);
    const ende = await seite.evaluate(() => ({ zahl: document.querySelector(".cm-result-score")?.textContent, label: document.querySelector(".cm-result-label")?.textContent || "", text: document.querySelector(".cm-result-detail")?.textContent || "", phase: window.LernappLawinenpieps.state.phase, grund: window.LernappLawinenpieps.state.grund, punkte: window.LernappLawinenpieps.state.punkte }));
    pruefe(ende.phase === "ende" && ende.grund === "zeit" && ende.zahl === String(ende.punkte) && ende.punkte > 0 && /Punkte/.test(ende.label) && /^Die Überlebenszeit ist abgelaufen · Lawine \d+ · \d+ ausgegraben · \d+ Sekunden$/.test(ende.text),
      `Lawinenpieps: Nach dem Ende steht keine Tafel mit Punkten, Lawine, Ausgegrabenen und Sekunden da: ${JSON.stringify(ende)}`);
    const ohneRegel = await klassenOhneRegel(seite);
    pruefe(ohneRegel.length === 0, `Lawinenpieps: Klassen ohne Regel: ${ohneRegel.join(", ")}`);
    await kontext.close();
  }
  {
    // Ein eigener Lauf, angeschaut: Er wird mit der Saat seiner Lawinen
    // aufgezeichnet (Fassung l1), und wer ihn anschaut, sieht dieselben
    // Lawinen, den Retter zur selben Spielzeit am selben Ort, denselben
    // Ausgegrabenen und am Schluss die abgelaufene Uhr – dann die Tafel.
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.addInitScript(() => {
      if (sessionStorage.getItem("__lawinenpieps")) return;
      sessionStorage.setItem("__lawinenpieps", "1");
      localStorage.setItem("mini.name", "Reto");
    });
    await seite.goto(`${BASIS}/lawinenpieps`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappLawinenpieps?.view?.cssW > 0 && window.LernappLawinenpieps.state.S, null, { timeout: 8000 });
    // Der Pilot gräbt den ersten aus, dann tut er nichts mehr.
    const spur = await seite.evaluate(() => {
      const H = window.LernappLawinenpieps;
      const st = H.state, RS = H.kern.RS;
      const weg = [];
      H.autopilot(true);
      H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) {
        if (st.S.gerettetZahl >= 1 && st.autopilot) H.autopilot(false);
        H.takt(1 / 60);
        weg.push([Math.round(st.S.ms), st.S.a / RS, st.S.b / RS, st.S.n]);
      }
      return weg;
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForFunction(() => [...(window.__miniGeister?.keys?.() || [])].some((k) => k.startsWith("avalancheBeacon_")), null, { timeout: 4000 }).catch(() => {});
    const gespielt = await seite.evaluate(() => {
      const st = window.LernappLawinenpieps.state;
      const kennung = localStorage.getItem("mini.id");
      const geist = window.__miniGeister?.get(`avalancheBeacon_${kennung}`) || null;
      let d = null;
      try { d = JSON.parse(geist?.bahn || "null"); } catch { d = null; }
      const lauf = window.LernappGeist.entpacke(geist?.bahn);
      return { kennung, saat: d?.s ?? null, level: geist?.level || "", mitOrt: Boolean(lauf?.a && lauf?.c), aus: lauf?.c ? lauf.c[lauf.c.length - 1] : -1, punkte: st.punkte, gerettet: st.S.gerettetZahl, n: st.S.n, stiche: st.S.stiche, grund: st.grund, kurs: window.LernappLawinenpieps.kursText(12) };
    });
    pruefe(gespielt.kennung && Number.isInteger(gespielt.saat) && gespielt.level === "l1" && gespielt.mitOrt && (gespielt.aus & 2) === 2 && gespielt.gerettet === 1 && gespielt.n === 2 && gespielt.punkte >= 10 && gespielt.grund === "zeit",
      `Lawinenpieps: Der Lauf wird nicht mit Saat, Weg und Ende hinterlegt: ${JSON.stringify({ ...gespielt, kurs: undefined })}`);
    await seite.goto(`${BASIS}/lawinenpieps?zuschauen=${gespielt.kennung}`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappLawinenpieps?.state?.phase === "zuschauen", null, { timeout: 8000 }).catch(() => {});
    const kurs = await seite.evaluate(() => window.LernappLawinenpieps.kursText(12));
    pruefe(kurs === gespielt.kurs && kurs.length > 100, `Lawinenpieps: Beim Zuschauen entstehen andere Lawinen:\n  gespielt ${gespielt.kurs.slice(0, 300)}\n  angeschaut ${kurs.slice(0, 300)}`);
    await seite.evaluate(() => {
      window.__schau = { ende: 0, tafel: 0, weg: [] };
      const H = window.LernappLawinenpieps, st = H.state, RS = H.kern.RS;
      const f = () => {
        if (st.phase === "zuschauen" && !st.endet && st.S.ms > 100) window.__schau.weg.push([st.S.ms, st.S.a / RS, st.S.b / RS, st.S.n]);
        if (!window.__schau.ende && st.endet) window.__schau.ende = performance.now();
        if (!window.__schau.tafel && document.querySelector(".gz-tafel:not([hidden])")) window.__schau.tafel = performance.now();
        requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });
    // Beim Zuschauen führt die Maus keinen Retter, und ein Klick sticht nicht.
    await seite.mouse.move(80, 500);
    await seite.mouse.down();
    await seite.mouse.move(300, 400);
    await seite.mouse.up();
    const nachher = await seite.evaluate(() => ({ phase: window.LernappLawinenpieps.state.phase, halten: window.LernappLawinenpieps.state.halten }));
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const angeschaut = await seite.evaluate(() => {
      const st = window.LernappLawinenpieps.state;
      return {
        phase: st.phase, punkte: st.punkte, grund: st.grund, endet: st.endet > 0, tafel: Boolean(document.querySelector(".gz-tafel:not([hidden]) .gz-nochmal")),
        gerettet: st.S.gerettetZahl, n: st.S.n, stiche: st.S.stiche,
        vorTafel: Math.round((window.__schau.tafel || performance.now()) - window.__schau.ende), weg: window.__schau.weg,
      };
    });
    // Der Retter beim Zuschauen – zur selben Spielzeit genau dort, wo er
    // damals stand (beide Seiten rechnen in Schritten von 33 ms).
    const damals = new Map(spur.map((p) => [p[0], p]));
    const gleich = angeschaut.weg.filter((q) => damals.has(q[0])).map((q) => { const p = damals.get(q[0]); return Math.max(...[1, 2, 3].map((j) => Math.abs(q[j] - p[j]))); });
    const neben = { proben: angeschaut.weg.length, gleich: gleich.length, max: gleich.length ? Math.max(...gleich) : 99 };
    pruefe(angeschaut.phase === "zuschauen" && angeschaut.tafel && angeschaut.punkte === gespielt.punkte && angeschaut.endet && angeschaut.grund === "zeit" && nachher.phase === "zuschauen" && !nachher.halten,
      `Lawinenpieps: Beim Zuschauen geschieht nicht dasselbe wie gespielt: ${JSON.stringify({ gespielt: { ...gespielt, kurs: undefined }, angeschaut: { ...angeschaut, weg: undefined }, nachher })}`);
    pruefe(angeschaut.gerettet === gespielt.gerettet && angeschaut.n === gespielt.n && angeschaut.stiche === gespielt.stiche && angeschaut.vorTafel >= 800 && neben.gleich > 200 && neben.max < 1e-9,
      `Lawinenpieps: Beim Zuschauen fehlt der Ausgegrabene oder das Ende vor der Tafel, oder der Retter steht nicht dort, wo er stand: ${JSON.stringify({ ...angeschaut, weg: undefined, neben })}`);
    await kontext.close();
  }
