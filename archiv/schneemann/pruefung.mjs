// Schneemann im Sommer: der Abschnitt aus scripts/check-spiele.mjs. Er läuft nicht für sich,
// sondern nur dort, zwischen den anderen Abschnitten (er braucht browser, pruefe …).

  // --- 4g69. Schneemann im Sommer: Bleib im Schatten – die Sonne schmilzt ihn ----
  // Der eingebaute Pilot geht von Schatten zu Schatten: In vier festen
  // Dörfern ist er nach einer Minute nicht geschmolzen und weit gekommen,
  // und dasselbe Dorf gibt denselben Lauf. Der Platz führt Brunnen, Schirme,
  // Klappschirme, Velos, Leute, den Glacestand, den Zeppelin, die Strasse,
  // den Grill, den Rasensprenger und Schleierwolken der Reihe nach ein (am
  // Anfang steht er im Schatten der Dorflinde); danach werden die Schatten
  // kleiner und schneller, Grill und Sprenger häufiger – nie zwei in einem
  // Abschnitt –, ein Brunnen alle sieben Abschnitte, der Glacestand alle
  // neun. Die Sonne wird bis zum Mittag stärker, die Schatten kürzer, und
  // die Mittagshitze steigt immer schneller nach. Im Schatten kühlt er nach,
  // im Nebel des Brunnens mehr; in der Sonne schmilzt er, auf Asphalt mehr,
  // am Grill, im Strahl des Sprengers und in der Mittagshitze noch mehr –
  // dort auch im Schatten. Ein Eiswürfel und die Glace geben je einmal
  // etwas zurück. Wer nichts tut, ist nach wenigen Sekunden geschmolzen.
  // Nachgebildete Spieler mit wenig Verzug kommen klar weiter als mit viel –
  // und auch die ungenauen nicht nur ein paar Sekunden.
  {
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.goto(`${BASIS}/schneemann`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappSchneemann?.view?.cssW > 0 && window.LernappSchneemann.state.S, null, { timeout: 8000 });
    const befund = await seite.evaluate(() => {
      const H = window.LernappSchneemann;
      const { K, kern, pilot } = H;
      const { L } = K;
      const st = H.state;
      const neu = () => { document.querySelector(".cm-bar-left .cm-icon-again").click(); };
      const wuerfel = (saat) => { let a = saat >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; };
      const normal = (z) => Math.sqrt(-2 * Math.log(Math.max(1e-9, z()))) * Math.cos(2 * Math.PI * z());
      const rund = (v, n = 10) => (v === null ? null : Math.round(v * n) / n);
      const mittel = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
      // Der Pilot im Spiel selbst – Bild für Bild, wie am Gerät.
      const spiel = (saat, maxT) => {
        H.halte(saat);
        neu();
        H.autopilot(true);
        H.losGehts();
        for (let n = 0; n < 1e5 && !st.endet && st.S.ms < maxT * 1000; n += 1) H.takt(1 / 60);
        const S = st.S;
        return { t: rund(S.ms / 1000), m: st.punkte, k: rund(S.sn.k, 1000), aus: S.aus, eis: S.eis, glace: S.glace, x: rund(S.sn.x, 1000), y: rund(S.sn.y, 1000) };
      };
      const genau = [1, 2, 3, 4].map((i) => spiel(i * 7919, 60));
      const nochmal = spiel(7919, 60);
      H.autopilot(false);
      // Wer nichts tut.
      H.halte(7919);
      neu();
      H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) H.takt(1 / 60);
      const nichts = { t: rund(st.S.ms / 1000), m: st.punkte, grund: st.grund };

      // Das Dorf: was ab wo vorkommt, und wie es später wird.
      const arten = ["brunnen", "schirm", "klapp", "velo", "leute", "glace", "zeppelin", "wagen", "grill", "sprenger", "schleier"];
      const artVon = (o) => (o.klapp ? "klapp" : o.schleier ? "schleier" : o.art);
      const gefahr = (a) => a.dinge.filter((o) => o.art === "grill" || o.art === "sprenger").length;
      const welten = Array.from({ length: 20 }, (_, i) => {
        const Wt = kern.neueWelt(wuerfel((i + 1) * 104729));
        kern.weltBis(Wt, 64);
        return Wt.ab;
      });
      const bau = welten.slice(0, 6).map((ab) => ({
        themen: ab.slice(0, 15).map((a) => a.thema).join(" "),
        erst: arten.map((name) => ab.findIndex((a) => a.dinge.some((o) => artVon(o) === name))).join(" "),
        linde: ab[0].dinge.filter((o) => o.art === "baum").length,
        brunnen: ab.slice(15).every((a) => a.dinge.some((o) => o.art === "brunnen") === (a.s % 7 === 0)),
        glace: ab.slice(15).every((a) => a.dinge.some((o) => o.art === "glace") === (a.s % 9 === 4 && a.s % 7 !== 0)),
        zwei: ab.every((a) => gefahr(a) <= 1),
        g: ab.map((a) => rund(a.g, 100)).filter((g, i) => i === 0 || i === 4 || i === 16 || i === 28 || i === 40).join(" "),
      }));
      // Früh (Abschnitt 15 bis 24) und spät (ab 40), über 20 Dörfer.
      const teil = (von, bis) => {
        const ab = welten.flatMap((w) => w.slice(von, bis));
        const wolken = ab.flatMap((a) => a.dinge.filter((o) => o.art === "wolke"));
        const dach = ab.flatMap((a) => a.dinge.filter((o) => o.art === "schirm" && !o.klapp));
        return {
          wolkeR: rund(mittel(wolken.map((o) => o.R)), 100), wolkeV: rund(mittel(wolken.map((o) => Math.abs(o.vx))), 100),
          schirmR: rund(mittel(dach.map((o) => o.r)), 100), gefahr: rund(mittel(ab.map(gefahr)), 100),
        };
      };
      const frueh = teil(15, 25), spaet = teil(40, 65);
      const sonne = {
        morgen: kern.sonneBei(0), mittag: kern.sonneBei(K.MITTAG), spaet: kern.sonneBei(3 * K.MITTAG),
        lang: [0, K.MITTAG / 2, K.MITTAG].map((t) => rund(kern.licht(t).lang, 100)),
      };

      // Am Kern: der Schneemann allein, die Abschnitte leer geräumt, die
      // Hitze 30 hinter ihm – dann steht er eine Sekunde (91 Schritte); d
      // ist, wie viel er je Sekunde gewann (oder verlor).
      const frisch = () => {
        const S = kern.neuerLauf(kern.neueWelt(wuerfel(31)));
        kern.weltBis(S.W, 6);
        for (const a of S.W.ab) { a.dinge = []; a.boden = []; }
        return S;
      };
      const ding = (S, o) => { o.id = 9000 + S.W.ab[1].dinge.length; o.yu = o.y - 30; o.yo = o.y + 30; S.W.ab[1].dinge.push(o); return o; };
      const stehe = (S, { k = 0.5, ms = 0, hitze = -30, n = 91 } = {}) => {
        S.ms = ms;
        S.sn.x = 32; S.sn.y = 60; S.sn.k = k;
        S.H = 60 + hitze;
        const k0 = S.sn.k, ev = [];
        for (let i = 0; i < n && !S.aus; i += 1) { kern.schritt(S, 32, 60); for (const e of S.ereignis) ev.push(e.art); }
        return { d: rund((S.sn.k - k0) / (n * K.TAKT_MS / 1000), 1000), art: S.sn.art, aus: S.aus, grund: S.grund, ev: [...new Set(ev)].join() };
      };
      const li0 = kern.licht(0);
      const schirm = (S) => ding(S, { art: "schirm", x: 32 - li0.ox * 5, y: 60 - li0.oy * 5, r: 6, h: 5, farbe: 0, klapp: null });
      const lage = {};
      const regeln = {
        sonne: stehe(frisch()),
        mittag: stehe(frisch(), { ms: K.MITTAG * 1000 }),
        schatten: (() => { const S = frisch(); schirm(S); return stehe(S); })(),
        voll: (() => { const S = frisch(); schirm(S); return stehe(S, { k: 1 }); })(),
        asphalt: (() => { const S = frisch(); S.W.ab[1].boden.push({ art: "asphalt", y0: 50, y1: 70 }); return stehe(S); })(),
        nebel: (() => { const S = frisch(); ding(S, { art: "brunnen", x: 36, y: 64, rb: 5, rn: 11 }); return stehe(S); })(),
        grill: (() => { const S = frisch(); ding(S, { art: "grill", x: 37, y: 60 }); return stehe(S, { k: 1 }); })(),
        grillAus: (() => { const S = frisch(); schirm(S); ding(S, { art: "grill", x: 37, y: 60 }); return stehe(S, { k: 0.05 }); })(),
        sprenger: (() => { const S = frisch(); ding(S, { art: "sprenger", x: 32, y: 52, len: 16, cosHalb: 0.94, w0: Math.PI / 2, amp: 0, T: 4, ph: 0 }); return stehe(S, { k: 1 }); })(),
        hitze: (() => { const S = frisch(); schirm(S); return stehe(S, { k: 1, hitze: 3 }); })(),
        hitzeAus: stehe(frisch(), { k: 0.03, hitze: 3 }),
        sonneAus: stehe(frisch(), { k: 0.01 }),
        // Der Schatten fällt am Morgen weit nach unten, am Mittag kurz: weit
        // unten Schatten erst am Morgen, gleich über dem Schirm erst am Mittag.
        lang: (() => {
          const S = frisch();
          const o = schirm(S);
          const bei = (dx, dy, t) => { kern.lageBei(S.W, o.x + dx, o.y + dy, t, lage); return lage.schatten; };
          return [bei(li0.ox * 10, li0.oy * 10, 0), bei(0, 4, 0), bei(li0.ox * 10, li0.oy * 10, K.MITTAG), bei(0, 4, K.MITTAG)];
        })(),
      };
      // Die Hilfen: je einmal.
      const hilfe = (art) => {
        const S = frisch();
        if (art === "eis") ding(S, { art: "eis", x: 32, y: 60, hilfe: true });
        else ding(S, { art: "glace", x: 32, y: 66.5, b: 7, d: 4.5, h: 5, hilfe: true });
        S.sn.k = 0.3;
        const a = stehe(S, { k: 0.3, n: 3 });
        const k1 = S.sn.k;
        // Weg und wieder hin: nichts mehr.
        S.sn.y = 90;
        for (let i = 0; i < 30; i += 1) kern.schritt(S, 32, 90);
        const k2 = S.sn.k;
        const b = stehe(S, { k: k2, n: 3 });
        return { k1: rund(k1, 1000), ev: a.ev, nochmal: b.ev, eis: S.eis, glace: S.glace };
      };
      const hilfen = { eis: hilfe("eis"), glace: hilfe("glace") };
      // Am Anfang steht er im Schatten der Dorflinde.
      const linde = [1, 2, 3, 4, 5, 6].map((i) => { const S = kern.neuerLauf(kern.neueWelt(wuerfel(i * 104729))); kern.schritt(S, 30, 0); return S.sn.schatten; });
      // Die Mittagshitze: immer schneller, höchstens VH_MAX – und schneller,
      // wer weit vorne geht.
      const hitze = (() => {
        const S = frisch();
        const v = [];
        for (let i = 0; i < 200 / kern.DT; i += 1) {
          kern.schritt(S, 32, S.H + 20);
          if (S.tick === 91 || S.tick === Math.round(60 / kern.DT) || S.tick === Math.round(150 / kern.DT)) v.push(rund(S.vH, 100));
          S.sn.k = 1;
        }
        const V = frisch();
        V.sn.y = V.H + 80;
        kern.schritt(V, 32, V.H + 80);
        return { v, vor: rund(V.vH, 100) };
      })();

      // Nachgebildete Spieler: Sie wollen, was der Pilot will, aber um eine
      // feste Zeit verspätet, gestreut und mit einem Finger, der nicht
      // springt, sondern mit begrenztem Tempo hinzieht.
      const spieler = (saat, verz, streu, zug) => {
        const S = kern.neuerLauf(kern.neueWelt(wuerfel(saat)));
        const rz = wuerfel(saat * 31 + 7);
        const p = pilot.pilotNeu();
        const schlange = [];
        let ziel = { x: S.sn.x, y: S.sn.y }, fx = S.sn.x, fy = S.sn.y;
        while (!S.aus && S.ms < 300000) {
          let tx, ty;
          if (S.tick % K.EIN === 0) {
            const z = pilot.ziel(S, p);
            // Der Mensch sieht die Lage verspätet: das Ziel von damals, gemessen an der Hitze damals.
            schlange.push({ t: S.ms + verz, x: z.x + normal(rz) * streu, dy: z.y - S.H + normal(rz) * streu });
            while (schlange.length && schlange[0].t <= S.ms) { const q = schlange.shift(); ziel = { x: q.x, y: S.H + q.dy }; }
            const dx = ziel.x - fx, dy = ziel.y - fy, d = Math.hypot(dx, dy), m = zug * 0.033;
            if (d > m) { fx += (dx / d) * m; fy += (dy / d) * m; } else { fx = ziel.x; fy = ziel.y; }
            tx = Math.round(fx * 2) / 2; ty = Math.round(fy * 2) / 2;
          }
          kern.schritt(S, tx, ty);
        }
        return { t: rund(S.ms / 1000), m: S.punkte, grund: S.grund || "zeit" };
      };
      const mitte = (liste, was) => { const l = liste.map((r) => r[was]).sort((x, y) => x - y); return l[Math.floor(l.length / 2)]; };
      const fein = [1, 2, 3, 4, 5, 6, 7].map((i) => spieler(i * 104729, 150, 2, 120));
      const mittelS = [1, 2, 3, 4, 5].map((i) => spieler(i * 104729, 250, 4, 90));
      const grob = [1, 2, 3, 4, 5, 6, 7].map((i) => spieler(i * 104729, 350, 7, 70));
      H.halte(null);
      return {
        genau, nochmal, nichts, bau, frueh, spaet, sonne, regeln, hilfen, linde, hitze,
        fein: { m: mitte(fein, "m"), t: mitte(fein, "t") },
        mittel: { m: mitte(mittelS, "m"), t: mitte(mittelS, "t") },
        grob: { m: mitte(grob, "m"), t: mitte(grob, "t"), tMin: Math.min(...grob.map((r) => r.t)) },
        wie: [...fein, ...mittelS, ...grob].map((r) => r.grund).join(),
        K: { SONNE0: K.SONNE0, SONNE_MAX: K.SONNE_MAX, KUEHL: K.KUEHL, NEBEL: K.NEBEL, ASPHALT: K.ASPHALT, GRILL: K.GRILL, SPRENGER: K.SPRENGER, HITZE: K.HITZE, EIS: K.EIS, GLACE: K.GLACE, VH0: K.VH0, VH_MAX: K.VH_MAX, M: K.M, L },
      };
    });
    const bK = befund.K;
    const nah = (a, b, d = 0.012) => Math.abs(a - b) <= d;
    pruefe(befund.genau.every((r) => r.t >= 60 && !r.aus && r.m >= 80 && r.k > 0.2) && JSON.stringify(befund.nochmal) === JSON.stringify(befund.genau[0]),
      `Schneemann: Der Pilot kommt nicht in jedem Dorf eine Minute weit, oder dasselbe Dorf gibt nicht denselben Lauf: ${JSON.stringify({ genau: befund.genau, nochmal: befund.nochmal })}`);
    pruefe(befund.nichts.grund === "hitze" && befund.nichts.t >= 4 && befund.nichts.t <= 10 && befund.nichts.m <= 1,
      `Schneemann: Wer nichts tut, schmilzt nicht nach wenigen Sekunden in der Mittagshitze: ${JSON.stringify(befund.nichts)}`);
    pruefe(befund.bau.every((b) => b.themen === "platz platz brunnen cafe cafe park cafe velo promenade markt platz strasse park badi platz" && b.erst === "2 3 6 7 8 9 10 11 12 13 14"
      && b.linde === 1 && b.brunnen && b.glace && b.zwei && b.g === "0 0 0.5 1 1") && befund.linde.every(Boolean),
      `Schneemann: Das Dorf führt nicht eins nach dem andern ein, die Dorflinde fehlt am Anfang, Brunnen und Glacestand kommen nicht im festen Abstand, oder es gibt zwei Gefahren in einem Abschnitt: ${JSON.stringify({ bau: befund.bau, linde: befund.linde })}`);
    pruefe(befund.spaet.wolkeR < befund.frueh.wolkeR - 0.5 && befund.spaet.schirmR < befund.frueh.schirmR - 0.2 && befund.spaet.wolkeV > befund.frueh.wolkeV + 0.3 && befund.spaet.gefahr > befund.frueh.gefahr + 0.03,
      `Schneemann: Später werden die Schatten nicht kleiner und schneller, oder Grill und Sprenger nicht häufiger: ${JSON.stringify({ frueh: befund.frueh, spaet: befund.spaet })}`);
    pruefe(befund.sonne.morgen === bK.SONNE0 && befund.sonne.mittag === bK.SONNE_MAX && befund.sonne.spaet === bK.SONNE_MAX && bK.SONNE_MAX > bK.SONNE0
      && befund.sonne.lang[0] > befund.sonne.lang[1] && befund.sonne.lang[1] > befund.sonne.lang[2]
      && befund.hitze.v.length === 3 && nah(befund.hitze.v[0], bK.VH0, 0.1) && befund.hitze.v[1] > befund.hitze.v[0] + 1 && befund.hitze.v[2] >= befund.hitze.v[1] && befund.hitze.v[2] <= bK.VH_MAX + 0.01
      && befund.hitze.vor > bK.VH0 + 1,
      `Schneemann: Die Sonne wird nicht stärker und die Schatten nicht kürzer, oder die Mittagshitze steigt nicht immer schneller (und schneller für den, der weit vorne geht): ${JSON.stringify({ sonne: befund.sonne, hitze: befund.hitze })}`);
    {
      const r = befund.regeln;
      pruefe(nah(r.sonne.d, -bK.SONNE0) && r.sonne.art === "sonne" && nah(r.mittag.d, -bK.SONNE_MAX) && nah(r.schatten.d, bK.KUEHL) && r.voll.d === 0
        && nah(r.asphalt.d, -bK.SONNE0 * bK.ASPHALT) && r.asphalt.art === "asphalt" && nah(r.nebel.d, bK.NEBEL)
        && nah(r.grill.d, -bK.SONNE0 - bK.GRILL) && r.grill.art === "grill" && r.grillAus.aus && r.grillAus.grund === "grill" && /aus/.test(r.grillAus.ev)
        && nah(r.sprenger.d, -bK.SONNE0 - bK.SPRENGER) && r.sprenger.art === "sprenger"
        && nah(r.hitze.d, -bK.HITZE) && r.hitze.art === "hitze" && r.hitzeAus.grund === "hitze" && r.sonneAus.grund === "sonne"
        && r.lang.join() === "true,false,false,true",
        `Schneemann: Sonne, Schatten, Nebel, Asphalt, Grill, Sprenger oder Mittagshitze wirken nicht wie beschrieben: ${JSON.stringify(r)}`);
      const h = befund.hilfen;
      pruefe(nah(h.eis.k1, 0.3 + bK.EIS, 0.02) && /eis/.test(h.eis.ev) && !/eis/.test(h.eis.nochmal) && h.eis.eis === 1
        && nah(h.glace.k1, 0.3 + bK.GLACE, 0.02) && /glace/.test(h.glace.ev) && !/glace/.test(h.glace.nochmal) && h.glace.glace === 1,
        `Schneemann: Eiswürfel und Glace geben nicht je einmal etwas zurück: ${JSON.stringify(h)}`);
    }
    pruefe(befund.fein.m >= befund.grob.m * 1.4 && befund.fein.t >= befund.grob.t + 20 && befund.mittel.t >= 45 && befund.mittel.t <= 110 && befund.grob.tMin >= 25 && befund.fein.t <= 200,
      `Schneemann: Genaue Spieler kommen nicht klar weiter als ungenaue, die Runden sind nicht kurz, oder die ungenauen scheitern schon in den ersten Sekunden: ${JSON.stringify({ fein: befund.fein, mittel: befund.mittel, grob: befund.grob, wie: befund.wie })}`);

    // Mit Maus, Finger und Pfeiltasten: Die Maus führt ihn, wo sie ist; der
    // erste Druck startet die Runde. Ein Finger wie ein Touchpad: Aufsetzen
    // packt den Schneemann, wo er ist, und verschiebt nichts; seine Bewegung
    // zieht ihn eins zu eins mit (TOUCHPAD 1) – aber an der Leine: höchstens
    // LEINE vor ihm, was weiter gezogen ist, verfällt. Ruht der Finger, geht
    // er mit der Mittagshitze mit. Losgelassen bleibt er stehen, und neu
    // aufgesetzt – anderswo – springt er nicht. Die Pfeiltasten führen ihn,
    // solange eine gedrückt ist.
    await seite.evaluate(() => { const H = window.LernappSchneemann; H.autopilot(false); H.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); });
    const bild = await seite.evaluate(() => {
      const H = window.LernappSchneemann;
      const r = document.querySelector(".smr-canvas").getBoundingClientRect();
      const p = H.bildVon(42, 14), q = H.bildVon(30, -6);
      return { x0: r.left, y0: r.top, p: [p.x + r.left, p.y + r.top], q: [q.x + r.left, q.y + r.top] };
    });
    const lage = () => seite.evaluate(([mx, my]) => {
      const H = window.LernappSchneemann, S = H.state.S;
      const r = document.querySelector(".smr-canvas").getBoundingClientRect();
      const soll = H.weltVon(mx - r.left, my - r.top);
      const z = (v) => Math.round(v * 10) / 10;
      return { phase: H.state.phase, tx: H.state.ziel.a / 2, ty: H.state.ziel.b / 2, sollX: z(soll.x), sollY: z(soll.y), x: z(S.sn.x), y: z(S.sn.y), c: H.state.ziel.c };
    }, bild.p);
    await seite.mouse.move(bild.p[0], bild.p[1]);
    await seite.waitForTimeout(200);
    const bereit = await lage();
    await seite.mouse.down();
    await seite.waitForTimeout(1200);
    const maus = await lage();
    await seite.mouse.up();
    await seite.mouse.move(bild.x0 - 10, bild.y0 - 10);
    const finger = await seite.evaluate(([x, y]) => {
      const H = window.LernappSchneemann;
      const host = document.querySelector("#smr-stage");
      const st = H.state, S = st.S;
      const z = (v) => Math.round(v * 100) / 100;
      // h: wie hoch das Ziel über dem Bezug des Fingers steht (der Hitze).
      const ziel = () => ({ a: st.ziel.a, b: st.ziel.b, c: st.ziel.c, x: z(S.sn.x), y: z(S.sn.y), h: z(st.ziel.b / 2 - (S.H - H.UNTEN)), d: z(Math.hypot(st.ziel.a / 2 - S.sn.x, st.ziel.b / 2 - S.sn.y)) });
      const tippe = (art, id, px, py) => (art === "pointerup" ? window : host).dispatchEvent(new PointerEvent(art, { pointerId: id, pointerType: "touch", clientX: px, clientY: py, bubbles: true }));
      const weiter = (n = 6) => { for (let i = 0; i < n; i += 1) H.takt(1 / 60); };
      weiter(30);
      const vor = ziel();
      // Aufsetzen, weit weg vom Schneemann: Das Ziel bleibt, wo er ist.
      tippe("pointerdown", 7, x, y);
      weiter(3);
      const auf = ziel();
      // 5 Pixel nach rechts, 8 hinauf.
      tippe("pointermove", 7, x + 5, y - 8);
      weiter(3);
      const klein = ziel();
      weiter(12);
      // Weit hinauf in einem Zug: Er geht nur an der Leine mit.
      tippe("pointermove", 7, x + 5, y - 108);
      weiter(3);
      const weit = ziel();
      weiter(12);
      // Ein Stück zurück: Das Ziel geht gleich mit zurück – das Weite verfiel.
      tippe("pointermove", 7, x + 5, y - 100);
      weiter(3);
      const zurueck = ziel();
      // Der Finger ruht eine Sekunde: Er geht mit der Hitze mit.
      weiter(60);
      const ruht = ziel();
      tippe("pointerup", 7, x + 5, y - 100);
      weiter(40);
      const weg = ziel();
      weiter(20);
      const steht = ziel();
      // Neu aufsetzen, ganz woanders: kein Sprung; dann 8 Pixel nach links.
      tippe("pointerdown", 8, x - 120, y + 60);
      weiter(3);
      const wieder = ziel();
      tippe("pointermove", 8, x - 128, y + 60);
      weiter(3);
      const links = ziel();
      tippe("pointerup", 8, x - 128, y + 60);
      weiter(3);
      return { vor, auf, klein, weit, zurueck, ruht, weg, steht, wieder, links, k: H.TOUCHPAD / H.view.s, touchpad: H.TOUCHPAD, leine: H.LEINE, rollt: window.scrollY };
    }, bild.q);
    // Die Pfeiltaste hinauf: Er geht; losgelassen bleibt er stehen.
    const tasteVor = await seite.evaluate(() => { const S = window.LernappSchneemann.state.S; return { y: S.sn.y, x: S.sn.x }; });
    await seite.keyboard.down("ArrowUp");
    await seite.evaluate(() => { const H = window.LernappSchneemann; for (let i = 0; i < 24; i += 1) H.takt(1 / 60); });
    await seite.keyboard.up("ArrowUp");
    const taste = await seite.evaluate(([y0, x0]) => {
      const H = window.LernappSchneemann, S = H.state.S;
      const hoch = S.sn.y - y0, quer = Math.abs(S.sn.x - x0);
      for (let i = 0; i < 12; i += 1) H.takt(1 / 60);
      const y1 = S.sn.y;
      for (let i = 0; i < 12; i += 1) H.takt(1 / 60);
      return { hoch: Math.round(hoch * 100) / 100, quer: Math.round(quer * 100) / 100, danach: Math.round((S.sn.y - y1) * 100) / 100, c: H.state.ziel.c };
    }, [tasteVor.y, tasteVor.x]);
    const fz = finger;
    // Quer (a) und hoch über der Hitze (h) – eins zu eins mit dem Finger.
    const um = (p, q, dx, dh) => Math.abs((q.a - p.a) / 2 - dx) <= 0.6 && Math.abs(q.h - p.h - dh) <= 0.7;
    const amIhm = (p) => p.d <= 0.8;
    pruefe(bereit.phase === "bereit" && maus.phase === "spiel" && Math.abs(maus.tx - maus.sollX) < 0.8 && Math.abs(maus.ty - maus.sollY) < 0.8 && Math.hypot(maus.x - maus.tx, maus.y - maus.ty) < 2.5 && maus.x > 37 && maus.c === 1
      && fz.touchpad === 1 && fz.k > 0.1
      && fz.auf.c === 1 && amIhm(fz.auf)
      && um(fz.auf, fz.klein, 5 * fz.k, 8 * fz.k)
      && fz.weit.d <= fz.leine + 0.4 && fz.weit.h - fz.klein.h < 100 * fz.k - 5
      && um(fz.weit, fz.zurueck, 0, -8 * fz.k) && fz.zurueck.d <= fz.leine + 0.4
      && Math.abs(fz.ruht.h - fz.zurueck.h) <= 0.7 && fz.ruht.b / 2 - fz.zurueck.b / 2 > 2 && fz.ruht.d <= fz.leine + 0.4
      && fz.weg.c === 0 && fz.weg.a === fz.ruht.a && fz.weg.b === fz.ruht.b && amIhm(fz.steht) && Math.abs(fz.steht.y - fz.weg.y) <= 0.3
      && fz.wieder.c === 1 && amIhm(fz.wieder) && um(fz.wieder, fz.links, -8 * fz.k, 0) && fz.rollt === 0
      && taste.hoch >= 5 && taste.quer <= 0.5 && Math.abs(taste.danach) <= 0.3,
      `Schneemann: Die Maus führt ihn nicht dorthin, wo sie ist, der Finger nicht eins zu eins an der Leine wie ein Touchpad, oder die Pfeiltasten führen ihn nicht: ${JSON.stringify({ bereit, maus, finger, taste })}`);

    // Nun tut er nichts mehr: Er schmilzt, und kurz darauf steht die Tafel da.
    await seite.evaluate(() => { const H = window.LernappSchneemann; for (let n = 0; n < 1e5 && !H.state.endet; n += 1) H.takt(1 / 60); });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForTimeout(1200);
    const ende = await seite.evaluate(() => ({ zahl: document.querySelector(".cm-result-score")?.textContent, label: document.querySelector(".cm-result-label")?.textContent || "", text: document.querySelector(".cm-result-detail")?.textContent || "", phase: window.LernappSchneemann.state.phase, grund: window.LernappSchneemann.state.grund, punkte: window.LernappSchneemann.state.punkte }));
    pruefe(ende.phase === "ende" && /^(sonne|hitze|asphalt|grill|sprenger)$/.test(ende.grund) && ende.zahl === String(ende.punkte) && /Meter/.test(ende.label)
      && /^(In der Sonne geschmolzen|Die Mittagshitze hat ihn eingeholt|Auf dem heissen Asphalt geschmolzen|Am Grill geschmolzen|Vom Rasensprenger zerflossen) · \d+ Sekunden( · \d+ Eiswürfel)?( · \d+ Glace)?$/.test(ende.text),
      `Schneemann: Nach dem Ende steht keine Tafel mit Metern, Grund und Sekunden da: ${JSON.stringify(ende)}`);
    const ohneRegel = await klassenOhneRegel(seite);
    pruefe(ohneRegel.length === 0, `Schneemann: Klassen ohne Regel: ${ohneRegel.join(", ")}`);
    await kontext.close();
  }
  {
    // Ein eigener Lauf, angeschaut: Er wird mit der Saat seines Dorfs
    // aufgezeichnet, und wer ihn anschaut, sieht dasselbe Dorf, den
    // Schneemann dort, wo er war, gleich gross, dieselben Eiswürfel – und am
    // Schluss die Pfütze, dann die Tafel.
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.addInitScript(() => {
      if (sessionStorage.getItem("__schneemann")) return;
      sessionStorage.setItem("__schneemann", "1");
      localStorage.setItem("mini.name", "Reto");
    });
    await seite.goto(`${BASIS}/schneemann`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappSchneemann?.view?.cssW > 0 && window.LernappSchneemann.state.S, null, { timeout: 8000 });
    // Der Pilot geht bis 35 Meter, dann tut er nichts mehr. Die Aufzeichnung
    // läuft nach der Spielzeit – das geht auch im Zeitraffer.
    const spur = await seite.evaluate(() => {
      const H = window.LernappSchneemann;
      const st = H.state;
      const weg = [];
      H.autopilot(true);
      H.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) {
        if (st.S.punkte >= 35 && st.autopilot) H.autopilot(false);
        H.takt(1 / 60);
        weg.push([Math.round(st.S.ms), st.S.sn.x, st.S.sn.y, st.S.sn.k]);
      }
      return weg;
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForFunction(() => [...(window.__miniGeister?.keys?.() || [])].some((k) => k.startsWith("summerSnowman_")), null, { timeout: 4000 }).catch(() => {});
    const gespielt = await seite.evaluate(() => {
      const st = window.LernappSchneemann.state;
      const kennung = localStorage.getItem("mini.id");
      const geist = window.__miniGeister?.get(`summerSnowman_${kennung}`) || null;
      let d = null;
      try { d = JSON.parse(geist?.bahn || "null"); } catch { d = null; }
      const lauf = window.LernappGeist.entpacke(geist?.bahn);
      const toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return {
        kennung, saat: d?.s ?? null, level: geist?.level || "", mitOrt: Boolean(lauf?.a && lauf?.c), aus: lauf?.c ? lauf.c[lauf.c.length - 1] : -1,
        punkte: st.punkte, grund: st.grund, eis: st.S.eis, glace: st.S.glace, eisTon: toene.filter((t) => t === "schneemann.eis").length,
        schmelzTon: toene.filter((t) => t === "schneemann.schmelzen").length, kurs: window.LernappSchneemann.kursText(12),
      };
    });
    pruefe(gespielt.kennung && Number.isInteger(gespielt.saat) && gespielt.level === "s1" && gespielt.mitOrt && (gespielt.aus & 4) === 4 && gespielt.punkte >= 35 && /^(sonne|hitze)$/.test(gespielt.grund) && gespielt.schmelzTon === 1,
      `Schneemann: Der Lauf wird nicht mit Saat, Weg und Ende hinterlegt: ${JSON.stringify({ ...gespielt, kurs: undefined })}`);
    await seite.goto(`${BASIS}/schneemann?zuschauen=${gespielt.kennung}`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappSchneemann?.state?.phase === "zuschauen", null, { timeout: 8000 }).catch(() => {});
    const kurs = await seite.evaluate(() => window.LernappSchneemann.kursText(12));
    pruefe(kurs === gespielt.kurs && kurs.length > 100, `Schneemann: Beim Zuschauen entsteht ein anderes Dorf:\n  gespielt ${gespielt.kurs.slice(0, 300)}\n  angeschaut ${kurs.slice(0, 300)}`);
    await seite.evaluate(() => {
      window.__schau = { sturz: 0, tafel: 0, weg: [] };
      const st = window.LernappSchneemann.state;
      const f = () => {
        if (st.phase === "zuschauen" && !st.endet && st.S.ms > 100) window.__schau.weg.push([st.S.ms, st.S.sn.x, st.S.sn.y, st.S.sn.k]);
        if (!window.__schau.sturz && st.endet) window.__schau.sturz = performance.now();
        if (!window.__schau.tafel && document.querySelector(".gz-tafel:not([hidden])")) window.__schau.tafel = performance.now();
        requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });
    // Beim Zuschauen führt die Maus keinen Schneemann.
    await seite.mouse.move(60, 300);
    await seite.mouse.down();
    await seite.mouse.move(300, 500);
    const nachher = await seite.evaluate(() => ({ phase: window.LernappSchneemann.state.phase }));
    await seite.mouse.up();
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const angeschaut = await seite.evaluate(() => {
      const st = window.LernappSchneemann.state;
      const toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return {
        phase: st.phase, punkte: st.punkte, grund: st.grund, endet: st.endet > 0, tafel: Boolean(document.querySelector(".gz-tafel:not([hidden]) .gz-nochmal")),
        eis: st.S.eis, glace: st.S.glace, eisTon: toene.filter((t) => t === "schneemann.eis").length, schmelzTon: toene.filter((t) => t === "schneemann.schmelzen").length,
        vorTafel: Math.round((window.__schau.tafel || performance.now()) - window.__schau.sturz), weg: window.__schau.weg,
      };
    });
    // Der Schneemann beim Zuschauen – zur selben Spielzeit genau dort und
    // genau so gross, wie er damals war (beide Seiten rechnen in Schritten
    // von 11 ms).
    const damals = new Map(spur.map((p) => [p[0], p]));
    const gleich = angeschaut.weg.filter((q) => damals.has(q[0])).map((q) => { const p = damals.get(q[0]); return Math.max(...[1, 2, 3].map((j) => Math.abs(q[j] - p[j]))); });
    const neben = { proben: angeschaut.weg.length, gleich: gleich.length, max: gleich.length ? Math.max(...gleich) : 99 };
    pruefe(angeschaut.phase === "zuschauen" && angeschaut.tafel && angeschaut.punkte === gespielt.punkte && angeschaut.endet && angeschaut.grund === gespielt.grund && nachher.phase === "zuschauen",
      `Schneemann: Beim Zuschauen geschieht nicht dasselbe wie gespielt: ${JSON.stringify({ gespielt: { ...gespielt, kurs: undefined }, angeschaut: { ...angeschaut, weg: undefined }, nachher })}`);
    pruefe(angeschaut.eis === gespielt.eis && angeschaut.glace === gespielt.glace && angeschaut.eisTon === gespielt.eisTon && angeschaut.eisTon === angeschaut.eis && angeschaut.schmelzTon === 1
      && angeschaut.vorTafel >= 800 && neben.gleich > 200 && neben.max < 1e-6,
      `Schneemann: Beim Zuschauen fehlen Eiswürfel, ihr Klang oder die Pfütze vor der Tafel, oder der Schneemann geht nicht dort, wo er ging: ${JSON.stringify({ gespielt: { eis: gespielt.eis, eisTon: gespielt.eisTon }, ...angeschaut, weg: undefined, neben })}`);
    await kontext.close();
  }
