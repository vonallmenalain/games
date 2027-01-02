// Rundlauf: der Abschnitt aus scripts/check-spiele.mjs. Er läuft nicht für sich,
// sondern nur dort, zwischen den anderen Abschnitten (er braucht browser, pruefe …).

  // --- 4g133. Rundlauf ----
  // Sechs rennen um den Tisch. An jedem Ende steht man an, und steht drüben niemand, kommt der eigene Ball zu einem
  // selbst. Drücken holt aus, Loslassen schlägt: kurz flach, lang hoch. Wer jemanden hinauswirft, schlägt auf: ein Tipp
  // wirft den Ball auf, der zweite schlägt ihn. Geprüft: Lernkurve und blinde Muster, die Regeln am Kern (Punkte, zu früh,
  // zu lang, Hechtsprung, zu zweit, allein, Kerze, Aufschlag), ob alle im selben Tempo spielen und wie lange man zu sechst
  // wartet, ob man sieht, dass man dran ist, echte Finger, Maus und Tasten, und ob auf kleinen Bildschirmen Tisch, Ball und die eigene Figur ganz im Bild sind – auch am Schluss.
  {
    const quelle = readFileSync(path.join(WURZEL, "rundlauf.js"), "utf8"), kern = new Function(`${quelle.slice(quelle.indexOf("// KERN-ANFANG"), quelle.indexOf("// KERN-ENDE"))}; return kern;`)(), { K, TU, HZ } = kern;
    // Schlagen, sobald der Ball da ist (davor: so viele Sekunden zu früh), mit fester Haltezeit
    const immer = (halten, davor = 0) => () => (S) => { const B = S.ball; if (!B && S.bereit && !S.holt) return [{ art: TU.HOLEN, p: 0 }]; if (S.holt) return B && B.an === 0 && B.t >= B.T - davor ? [{ art: TU.SCHLAG, p: 0 }] : []; return B && B.an === 0 && !B.kerze && S.sperre <= 0 && B.t >= B.T - davor - halten ? [{ art: TU.HOLEN, p: 0 }] : []; };
    const takt = (n, h) => () => (S) => (S.tick % n === 0 ? [{ art: TU.HOLEN, p: 0 }] : S.tick % n === h ? [{ art: TU.SCHLAG, p: 0 }] : []);
    await kernSpiel({
      pfad: "rundlauf", name: "Rundlauf", id: "tableRun", global: "LernappRundlauf", vor: "rdl", art: "z", fassung: "z2",
      // Sekunden (Median) von bis, je Güte des Piloten
      kurve: { neuling: [16, 42], geuebt: [35, 75], koenner: [65, 130], perfekt: [110, 260] },
      // Ohne Plan: wie weit das höchstens trägt (Punkte im Median, gemessen am Neuling)
      blind: { nichts: () => () => [], hämmern: takt(8, 3), halbeSekunde: takt(30, 5), dreiviertelSekunde: takt(45, 6), jedeSekunde: takt(60, 6), langeHalten: takt(70, 26) }, blindAnteil: 0.6,
    });

    // Ein Lauf mit eigener Hand; stopp(S, e) hält an (e: was eben geschah)
    const spiele = (nr, steuer, stopp = () => false, n = 20000) => { const S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(nr))), alles = []; for (let i = 0; i < n && !S.aus; i += 1) { for (const e of steuer(S) || []) kern.tu(S, e.art, e.p); if (!S.aus) kern.schritt(S); alles.push(...S.ereignis); const halt = S.ereignis.some((e) => stopp(S, e)); S.ereignis.length = 0; if (halt) break; } return { S, alles }; };
    const mein = (r) => r.alles.filter((e) => e.art === "klack" && e.id === 0), nach = (S, e) => e.art === "punkte";
    // Kurz ist flach und gibt mehr als hoch; genau getroffen zählt doppelt; der hohe Ball ist länger unterwegs.
    const flach = [1, 2, 3, 4].map((nr) => spiele(nr, immer(0.06)(), nach)), hoch = [1, 2, 3, 4].map((nr) => spiele(nr, immer(0.42)(), nach)), schief = [1, 2, 3, 4].map((nr) => spiele(nr, immer(0.06, 0.1)(), nach));
    pruefe(flach.every((r, i) => mein(r)[0]?.h < 0.05 && mein(hoch[i])[0]?.h > 0.75 && r.S.punkte >= 2 * hoch[i].S.punkte && hoch[i].S.ball.T > r.S.ball.T * 1.4),
      `Rundlauf: Kurz getippt fliegt nicht flach und schnell, oder hoch gibt gleich viele Punkte: ${JSON.stringify(flach.map((r, i) => [mein(r)[0]?.h, r.S.punkte, r.S.ball?.T, mein(hoch[i])[0]?.h, hoch[i].S.punkte, hoch[i].S.ball?.T]))}`);
    pruefe(flach.every((r, i) => mein(r)[0].sauber && !mein(schief[i])[0].sauber && r.S.punkte === 2 * schief[i].S.punkte), `Rundlauf: Genau getroffen zählt nicht doppelt: ${JSON.stringify(flach.map((r, i) => [r.S.punkte, schief[i].S.punkte]))}`);
    // Viel zu früh geht ins Leere und kostet noch nichts; zu lange ausgeholt ist es aus, und wer nichts tut, verschläft.
    const frueh = spiele(1, (() => { let n = 0; const gut = immer(0.06)(); return (S) => { n += 1; return n === 20 ? [{ art: TU.HOLEN, p: 0 }] : n === 24 ? [{ art: TU.SCHLAG, p: 0 }] : n > 24 ? gut(S) : []; }; })(), nach);
    const lang = spiele(1, (S) => (S.ball?.an === 0 && !S.holt ? [{ art: TU.HOLEN, p: 0 }] : [])), nichts = spiele(1, () => []);
    pruefe(frueh.alles.some((e) => e.art === "luft") && frueh.S.punkte > 0 && lang.S.grund === "lang" && nichts.S.grund === "nichts", `Rundlauf: Zu früh, zu lang oder gar nicht geschlagen hat nicht die richtige Folge: ${JSON.stringify([frueh.S.punkte, lang.S.grund, nichts.S.grund])}`);
    // Eingespielt wird ohne Folgen: Vor dem ersten eigenen Treffer kommt zweimal ein neuer Ball, danach nie mehr.
    const einmal = spiele(1, (S) => { const B = S.ball; return S.geschenkt < 1 || !B || B.an !== 0 ? [] : !S.holt && !S.meine && B.T - B.t < 0.1 ? [{ art: TU.HOLEN, p: 0 }] : S.holt ? [{ art: TU.SCHLAG, p: 0 }] : []; });
    pruefe(nichts.alles.filter((e) => e.art === "nochmal").length === kern.K.GESCHENKT && nichts.S.punkte === 0 && einmal.S.meine === 1 && einmal.alles.filter((e) => e.art === "nochmal").length === 1, `Rundlauf: Vor dem ersten Treffer kommt nicht zweimal ein neuer Ball, oder auch danach noch: ${JSON.stringify([nichts.S.geschenkt, einmal.S.meine, einmal.S.geschenkt, einmal.S.grund])}`);
    // Zu zweit kommt jeder zweite Ball von einem selbst, allein jeder; der Gewinn wächst um fünf, und eine Kerze bringt fünf Neue an einen andern Ort.
    const wege = { selbst: 0, falsch: 0, kerzen: 0, solo: [], orte: 0 };
    for (let nr = 1; nr <= 12; nr += 1) {
      const S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(nr * 7919 + 13))), P = kern.pilotNeu({ guete: "perfekt", saat: nr + 1 });
      while (!S.aus && S.tick < 9000) {
        for (const e of kern.pilot(S, P)) kern.tu(S, e.art, e.p); if (!S.aus) kern.schritt(S);
        for (const e of S.ereignis) {
          if (e.art === "klack" && S.ball && !S.ball.kerze && !S.ball.netz) { const erster = S.Q[S.ball.zu][0]; if (S.ball.an !== (S.Q[S.ball.zu].length ? erster : e.id)) wege.falsch += 1; if (e.id === 0 && S.ball.an === 0) wege.selbst += 1; }
          if (e.art === "punkte" && e.solo && !e.kerze) wege.solo.push(e.n / (5 * e.solo * (e.sauber ? 2 : 1)));
          if (e.art === "ort") { wege.kerzen += 1; if (S.L.length !== 6 || S.bank.length || S.ort !== e.ort) wege.falsch += 1; }
        }
        S.ereignis.length = 0;
      }
      wege.orte = Math.max(wege.orte, S.ort);
    }
    pruefe(wege.falsch === 0 && wege.selbst > 50 && wege.kerzen >= 12 && wege.orte >= 3 && wege.solo.length > 30 && wege.solo.every((x) => x === 1), `Rundlauf: Der Ball kommt nicht zum Nächsten in der Reihe, allein stimmen die Punkte nicht, oder die Kerze führt nicht weiter: ${JSON.stringify({ ...wege, solo: wege.solo.length, daneben: wege.solo.filter((x) => x !== 1).slice(0, 5) })}`);
    // Jemand fliegt auch ohne Zutun hinaus, und flache Bälle werfen mehr hinaus als hohe.
    const wuerfe = (halten) => { let n = 0, s = 0; for (let nr = 1; nr <= 30; nr += 1) { const r = spiele(nr * 31, immer(halten)(), (S) => S.allein); n += r.S.raus; s += r.S.schlaege; } return n / Math.max(1, s); };
    const je = [wuerfe(0.06), wuerfe(0.42)]; pruefe(je[0] > je[1] * 1.5, `Rundlauf: Flache Bälle werfen nicht mehr Leute hinaus als hohe: ${JSON.stringify(je)}`);

    // Alle spielen im selben Tempo: Ein Ball unter den andern fliegt so lange wie einer zu einem selbst, in jedem Abschnitt der
    // Runde. Der erste eigene Ball ist gut zwei Sekunden nach dem Start da, und zu sechst wartet man nicht ewig.
    const warten = [], erster = [], flug = [0, 1, 2].map(() => ({ bot: [], mir: [] }));
    for (let nr = 1; nr <= 60; nr += 1) {
      const S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(nr * 7919 + 13))), P = kern.pilotNeu({ guete: "geuebt", saat: nr + 1 }); let vor = null, ball = 0;
      while (!S.aus && S.tick < 9000) {
        for (const e of kern.pilot(S, P)) kern.tu(S, e.art, e.p); if (!S.aus) kern.schritt(S);
        for (const e of S.ereignis) if (e.art === "klack" && e.id === 0) { if (vor !== null && S.L.length === 6 && S.ort === 0) warten.push((S.tick - vor) / HZ); vor = S.tick; }
        const B = S.ball; if (B && B.nr !== ball) { ball = B.nr; if (B.an === 0 && !S.meine && !erster[nr]) erster[nr] = S.tick / HZ + B.T; if (B.von > 0 && B.an !== B.von && !B.netz && !B.wurf) flug[S.meine < 5 ? 0 : S.meine < 15 ? 1 : 2][B.an === 0 ? "mir" : "bot"].push(B.T); } S.ereignis.length = 0;
      }
    }
    const median = (l) => [...l].sort((a, b) => a - b)[l.length >> 1], tempo = flug.map((l) => [l.bot.length, l.mir.length, median(l.bot), median(l.mir)]), wartezeit = { n: warten.length, median: median(warten), erster: Math.max(...erster.filter(Boolean)) };
    pruefe(tempo.every(([n, m, bot, mir]) => n > 40 && m > 20 && mir / bot < 1.3 && mir / bot > 0.9) && tempo[0][2] > 0.6 && tempo[0][2] > tempo[2][2] * 1.1, `Rundlauf: Die andern spielen einander die Bälle in einem andern Tempo zu als einem selbst, am Anfang hektisch, oder es wird nicht schneller (Bälle, Bälle zu mir, Sekunden, Sekunden zu mir): ${JSON.stringify(tempo)}`);
    pruefe(wartezeit.n > 20 && wartezeit.median <= 4 && wartezeit.erster <= 2.4, `Rundlauf: Zu sechst wartet man zu lange, oder der erste Ball kommt zu spät: ${JSON.stringify(wartezeit)}`);

    // Der Aufschlag: Niemand wirft einen Ball herein. Wer jemanden hinauswirft, schlägt auf; die andern werfen von selbst auf,
    // man selbst mit einem Tipp, und der zweite schlägt. Zweimal daneben ist aus, und wer wartet, wirft irgendwann von selbst auf.
    const auf = { bot: 0, ich: 0, falsch: 0 };
    for (let nr = 1; nr <= 40; nr += 1) { let soll = null; const S = spiele(nr * 17, (() => { const P = kern.pilotNeu({ guete: "koenner", saat: nr }); return (L) => kern.pilot(L, P); })(), (L, e) => { if (e.art === "raus") { const B = e.ball, von = B.netz ? B.vorher : B.von; soll = L.L.some((p) => p.id === von) ? von : 0; } if (e.art === "wurf") { auf[e.id ? "bot" : "ich"] += 1; if (soll !== null && e.id !== soll) auf.falsch += 1; if (L.ball.an !== e.id || L.ball.zu !== e.seite) auf.falsch += 1; } if (e.art === "klack") soll = null; return false; }, 6000).S; if (!S) break; }
    pruefe(auf.bot > 40 && auf.ich > 40 && auf.falsch === 0, `Rundlauf: Nicht wer jemanden hinauswirft, schlägt auf: ${JSON.stringify(auf)}`);
    // Bis zum ersten eigenen Aufschlag spielen, dann mit eigener Hand weiter; gezählt ab dort.
    const bisAuf = (danach) => { const gut = immer(0.06)(); let da = 0; return spiele(3, (S) => { if (!da && S.bereit) da = S.tick; return da ? danach(S, S.tick - da) : gut(S); }, (S, e) => da && e.art === "punkte"); };
    const tipp = bisAuf((S, n) => (n === 20 ? [{ art: TU.HOLEN, p: 0 }] : n === 24 ? [{ art: TU.SCHLAG, p: 0 }] : n === 70 ? [{ art: TU.HOLEN, p: 0 }] : n === 74 ? [{ art: TU.SCHLAG, p: 0 }] : [])), davor = tipp.alles.findIndex((e) => e.art === "bereit"), ab = tipp.alles.slice(davor).map((e) => e.art);
    pruefe(davor > 0 && JSON.stringify(ab.slice(0, 5)) === '["bereit","wurf","holen","punkte","klack"]' && tipp.S.ball?.von === 0 && !tipp.S.ball.wurf, `Rundlauf: Zweimal tippen wirft den Ball nicht auf und schlägt ihn: ${JSON.stringify([davor, ab, tipp.S.grund])}`);
    const wartet = bisAuf(() => []), faellt = wartet.alles.slice(wartet.alles.findIndex((e) => e.art === "bereit")).map((e) => e.art);
    pruefe(wartet.S.grund === "aufschlag" && faellt.filter((a) => a === "wurf").length === K.WUERFE && faellt.filter((a) => a === "nochmal").length === K.WUERFE - 1, `Rundlauf: Wer beim Aufschlag nichts tut oder zweimal danebenschlägt, scheidet nicht aus: ${JSON.stringify([wartet.S.grund, faellt])}`);

    // Echte Finger, Maus und Tasten: Drücken holt sofort aus, Loslassen schlägt.
    const { kontext, seite } = await neueSeite({ width: 390, height: 664 }, { handy: true });
    await seite.goto(`${BASIS}/rundlauf`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappRundlauf?.bereit?.(), null, { timeout: 30000 });
    const start = await seite.evaluate(() => { const G = window.LernappRundlauf, D = G.state.demo, p = document.querySelector(".rdl-prompt").getBoundingClientRect(); return { demo: Boolean(D && D.S.ort > 0 && !D.S.aus), satz: [Math.round(p.top), Math.round(p.bottom)], hoehe: innerHeight, oben: Math.round(G.view.oben) }; });
    pruefe(start.demo && start.satz[0] > start.oben && start.satz[1] <= start.hoehe, `Rundlauf: Vor dem Start ist keine laufende Runde zu sehen, oder der Satz steht nicht ganz im Bild: ${JSON.stringify(start)}`);
    const eingaben = await seite.evaluate(() => {
      const G = window.LernappRundlauf, st = G.state, feld = document.querySelector(".rdl-canvas"), aus = {}; G.stopLoop();
      const zeige = (art, typ) => (typ === "pointerdown" ? feld : window).dispatchEvent(new PointerEvent(typ, { pointerId: 3, pointerType: art, button: 0, clientX: 190, clientY: 400, bubbles: true }));
      const taste = (typ) => document.dispatchEvent(new KeyboardEvent(typ, { key: " ", code: "Space", bubbles: true, cancelable: true }));
      const neu = () => { G.halte(4); document.querySelector(".cm-bar-left .cm-icon-again").click(); G.stopLoop(); document.activeElement?.blur?.(); };
      for (const art of ["touch", "mouse", "taste"]) {
        const ab = () => (art === "taste" ? taste("keydown") : zeige(art, "pointerdown")), auf = () => (art === "taste" ? taste("keyup") : zeige(art, "pointerup"));
        neu(); ab(); const los = st.phase, gleich = st.S.holt; auf(); const S = st.S; let n = 0; while (!S.aus && n < 900 && !(S.ball && S.ball.an === 0 && S.ball.t >= S.ball.T - 0.1)) { G.takt(1 / 60); n += 1; }
        ab(); const holt = S.holt; for (let i = 0; i < 6; i += 1) G.takt(1 / 60); const vorher = st.punkte; auf(); const nachher = S.holt; G.takt(1 / 60); aus[art] = [los, gleich, holt, nachher, vorher, S.punkte > 0, st.punkte === S.punkte];
      }
      // Wird der Finger weggenommen (Anruf, Wischen), wird nicht geschlagen.
      neu(); zeige("touch", "pointerdown"); zeige("touch", "pointercancel"); G.takt(1 / 60); aus.weg = [st.S.holt, st.S.versuch ?? 0];
      return aus;
    });
    pruefe(["touch", "mouse", "taste"].every((a) => JSON.stringify(eingaben[a]) === '["spiel",true,true,false,0,true,true]') && eingaben.weg[0] === false, `Rundlauf: Finger, Maus oder Leertaste holen nicht sofort aus oder schlagen nicht beim Loslassen: ${JSON.stringify(eingaben)}`);
    // Wer dran ist, sieht es: Das Schild über dem Kopf ist rot, sobald der Ball zu einem selbst fliegt oder man Aufschlag hat, und sonst nicht.
    const schild = await seite.evaluate(() => {
      const G = window.LernappRundlauf, st = G.state, c = document.querySelector(".rdl-canvas"), g = c.getContext("2d"), echt = g.fillText, aus = { da: 0, dran: [], sonst: [], saetze: new Set() }; let text = null;
      g.fillText = function (t, ...r) { if (/^(DU|Tippen)/.test(t)) text = { t, px: parseFloat(g.font.split(" ")[1]) }; return echt.call(this, t, ...r); };
      G.stopLoop(); G.halte(4); document.querySelector(".cm-bar-left .cm-icon-again").click(); G.stopLoop(); G.autopilot({ guete: "koenner", saat: 4 }); G.losGehts(); let seit = 0;
      for (let n = 0; n < 2400 && !st.endet; n += 1) {
        G.takt(1 / 60); const S = st.S, B = S.ball, dran = Boolean(B ? B.an === 0 && !B.netz && !B.kerze : S.bereit); seit = dran === aus.war ? seit + 1 : 0; aus.war = dran; if (S.allein || B?.kerze || seit !== 14) continue;
        text = null; G.zeichnen(); if (text) { aus[dran ? "dran" : "sonst"].push(Math.round(text.px)); aus.saetze.add(text.t); } else aus.da += 1;
      }
      g.fillText = echt; G.autopilot(false); return { ohne: aus.da, dran: aus.dran, sonst: aus.sonst, saetze: [...aus.saetze] };
    });
    pruefe(schild.ohne === 0 && schild.dran.length > 4 && schild.sonst.length > 4 && Math.min(...schild.dran) > Math.max(...schild.sonst) * 1.25 && schild.saetze.includes("Tippen: aufwerfen"), `Rundlauf: Man sieht nicht klar, wann man dran ist (Grösse des Schilds, wenn man dran ist und sonst): ${JSON.stringify(schild)}`);
    // Tisch, eigene Figur und Ball sind immer ganz zu sehen, auf jedem Bildschirm und überall auf dem Weg.
    const sicht = [];
    for (const [width, height] of [[390, 664], [320, 568], [844, 390], [1440, 900]]) {
      await seite.setViewportSize({ width, height }); await seite.waitForTimeout(80);
      sicht.push(await seite.evaluate(() => {
        const G = window.LernappRundlauf, K = G.K; G.messen(); const v = G.view, B = document.querySelector(".rdl-canvas").getBoundingClientRect(), r = { b: v.cssW, raus: 0, klein: 99, figur: 0, tisch: 0 };
        for (const x of [-K.BREIT, K.BREIT]) for (const y of [-K.LANG, K.LANG]) { const [px, py] = G.zuBild(x, y, K.TISCH); if (!(px >= 4 && px <= B.width - 4 && py >= v.oben && py <= B.height - 4)) r.tisch += 1; }
        for (const seite of [0, 1]) for (let w = 0; w <= 1; w += 0.05) { const o = G.wegOrt(seite, w), X = o.x, Y = o.y, [kx, ky] = G.zuBild(X, Y, 1.25), [, fy] = G.zuBild(X, Y, 0); r.klein = Math.min(r.klein, Math.round(fy - ky)); if (!(kx >= 8 && kx <= B.width - 8 && fy <= B.height && ky >= 0)) r.raus += 1; }
        for (const y of [-K.LANG - 0.2, K.LANG + 0.2]) { const [, py] = G.zuBild(0, y, 1.35); if (!(py >= v.oben * 0.6)) r.figur += 1; }
        return r;
      }));
    }
    pruefe(sicht.every((r) => r.raus === 0 && r.tisch === 0 && r.figur === 0 && r.klein >= 38), `Rundlauf: Auf einem Bildschirm sind Tisch, Ball oder die eigene Figur nicht ganz zu sehen oder zu klein: ${JSON.stringify(sicht)}`);
    // Woran es lag, sieht man an beiden Tischenden: Die eigene Figur (nur sie ist rot) verschwindet nicht hinter dem Tisch, und der Ball ist noch im Bild.
    const enden = [];
    for (const [width, height] of [[390, 664], [844, 390]]) {
      await seite.setViewportSize({ width, height }); await seite.waitForTimeout(80);
      enden.push(...await seite.evaluate(() => {
        const G = window.LernappRundlauf, st = G.state, TU = G.kern.TU, c = document.querySelector(".rdl-canvas"), aus = []; G.stopLoop(); G.messen();
        for (const [grund, ende, guete, saat] of [["spaet", 0, "neuling", 12], ["spaet", 1, "neuling", 3], ["lang", 0], ["lang", 1], ["luft", 0], ["luft", 1], ["nichts", 0], ["nichts", 1], ["netz", 0, "neuling", 4], ["netz", 1, "neuling", 8], ["aufschlag", 0, "neuling", 23]]) {
          G.halte(saat || 3 + ende); document.querySelector(".cm-bar-left .cm-icon-again").click(); G.stopLoop(); G.autopilot({ guete: guete || "koenner", saat: saat || 3 + ende }); G.losGehts(); let hand = false;
          for (let n = 0; n < 2e4 && !st.endet; n += 1) {
            const S = st.S, B = S.ball; if (!saat && !hand && S.tick > 300 && B?.an === 0 && !B.wurf && S.ich.seite === ende && B.t < 0.05 && !S.holt) { hand = true; G.autopilot(false); if (grund !== "nichts") G.handle(TU.HOLEN); if (grund === "luft") G.handle(TU.SCHLAG); }
            G.takt(1 / 60);
          }
          for (let n = 0; n < 72; n += 1) G.takt(1 / 60); G.zeichnen();
          const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, q = c.width / c.clientWidth; let rot = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 150 && d[i + 1] < 75 && d[i + 2] < 80) rot += 1;
          const T = G.bild.tot, [x, y] = T ? G.zuBild(T.x, T.y, T.z) : [-1, -1]; aus.push([grund, ende, st.S.grund, st.S.grund === "netz" ? 1 - st.S.ich.seite : st.S.ich.seite, Math.round(rot / q / q), x > 0 && y > 0 && x < c.clientWidth && y < c.clientHeight]);
        }
        G.autopilot(false); return aus;
      }));
    }
    pruefe(enden.length === 22 && enden.every(([grund, ende, war, wo, rot, ball]) => grund === war && ende === wo && rot >= 600 && ball), `Rundlauf: Am Schluss ist die eigene Figur oder der Ball nicht zu sehen (Grund, Tischende, war, wo, rote Bildpunkte, Ball im Bild): ${JSON.stringify(enden)}`);
    await kontext.close();
  }
  // Rundlauf: Ende.
