// Flipperturm: der Abschnitt aus scripts/check-spiele.mjs. Er läuft nicht für sich,
// sondern nur dort, zwischen den anderen Abschnitten (er braucht browser, pruefe …).

  // --- 4g57. Flipperturm: zielen, fangen – und nur der Boden beendet die Runde ----
  // Der eingebaute Pilot fängt, lässt los und schlägt: In vier festen Türmen
  // ist er nach 45 Sekunden weit oben, und derselbe Turm gibt denselben Lauf.
  // Die Etagen führen ihr Vokabular einzeln ein: erst der Steg und breite
  // Klappen im Wechsel, dann schmalere, dann Stifte, Prellbock und Schieber.
  // Wer nichts tut, hat gut zehn Sekunden; der erste Schlag aus der Ruhe
  // trifft. Auf dem gehobenen Flipper bleibt die Kugel liegen, und wo sie
  // beim Schlag liegt, bestimmt, wohin sie fliegt: durch die Klappe, wenn
  // dorthin gezielt war, sonst nicht. Wer durchfällt, landet eine Etage
  // tiefer und kommt wieder hinauf. Blindes Tippen bringt die Kugel nie
  // durch eine Wand und lässt sie nie liegen. Nachgebildete Spieler, die im
  // Lauf schlagen (ohne zu fangen), kommen mit 30 ms Streuung klar weiter als
  // mit 120 ms.
  {
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.goto(`${BASIS}/flipperturm`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappFlipperturm?.view?.cssW > 0 && window.LernappFlipperturm.state.S, null, { timeout: 8000 });
    const befund = await seite.evaluate(() => {
      const F = window.LernappFlipperturm;
      const { K, kern } = F;
      const st = F.state;
      const neu = () => { document.querySelector(".cm-bar-left .cm-icon-again").click(); };
      const wuerfel = (saat) => { let a = saat >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; };
      const normal = (z) => Math.sqrt(-2 * Math.log(Math.max(1e-9, z()))) * Math.cos(2 * Math.PI * z());
      const rund = (v, n = 10) => (v === null ? null : Math.round(v * n) / n);
      // Der Pilot im Spiel selbst – Bild für Bild, wie am Gerät.
      const pilot = (saat, maxT) => {
        F.halte(saat);
        neu();
        F.autopilot(true);
        F.losGehts();
        for (let n = 0; n < 1e5 && !st.endet && st.S.uhr < maxT; n += 1) F.takt(1 / 60);
        return { t: rund(st.S.uhr), hoch: st.S.hoch, punkte: st.punkte, aus: st.S.aus, schlaege: st.schlaege, x: rund(st.S.b.x, 1000), y: rund(st.S.b.y, 1000) };
      };
      const genau = [1, 2, 3, 4].map((i) => pilot(i * 7919, 45));
      const nochmal = pilot(7919, 45);
      F.autopilot(false);
      // Wer nichts tut.
      F.halte(7919);
      neu();
      F.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) F.takt(1 / 60);
      const nichts = { t: rund(st.S.uhr), hoch: st.S.hoch, grund: st.grund };

      // Der Turm: was ab wo vorkommt.
      const breite = (e) => e.klappe.b - e.klappe.a;
      const bau = [1, 2, 3, 4, 5, 6].map((i) => {
        const T = kern.neuerTurm(wuerfel(i * 104729));
        kern.turmBis(T, 40);
        const et = T.et.slice(0, 41);
        const erste = (was) => (et.find((e) => was(e)) || { i: -1 }).i;
        return {
          steg: et.filter((e) => e.steg).map((e) => e.i).join(""),
          anfang: et.slice(1, K.SCHMAL_AB + 1).map((e) => `${e.klappe.seite < 0 ? "L" : "R"}${rund(e.klappe.a)}-${rund(e.klappe.b)}`).join(" "),
          stift: erste((e) => e.stifte.length), bock: erste((e) => e.bock), schieber: erste((e) => e.schieber),
          drin: et.slice(1).every((e) => e.klappe.a >= K.RAMPE_AX - 0.01 && e.klappe.b <= K.RAMPE_BX - 1 && Math.abs(breite(e) - kern.breiteBei(e.i)) < 0.01),
        };
      });
      const breiten = [1, 5, 6, 8, 12, 20, 40, 100].map((i) => rund(kern.breiteBei(i), 100));

      // Am Kern: ein Lauf ohne Boden.
      const frisch = (saat) => kern.neuerLauf(kern.neuerTurm(wuerfel(saat)));
      const lauf = (S, sek, f) => { for (let i = 0; i < sek * 480; i += 1) { kern.schritt(S); S.blende = -1e9; if (f && f(i) === false) break; } };
      const tempo = (S) => Math.hypot(S.b.vx, S.b.vy);
      // Am Start liegt die Kugel am Steg auf dem linken Flipper; ein Schlag, und sie ist oben.
      const S0 = frisch(1);
      lauf(S0, 1.5);
      const start = { x: rund(S0.b.x), v: rund(tempo(S0)), am: S0.b.amFlipper, k: rund(F.platzAuf(S0, 0, 0), 100) };
      S0.fl[0].an = true;
      let hinauf = null;
      lauf(S0, 2, (i) => { if (S0.etage === 1) { hinauf = i / 480; return false; } return true; });
      S0.fl[0].an = false;
      lauf(S0, 2);
      const oben = { nach: rund(hinauf, 100), etage: S0.etage, v: rund(tempo(S0)), am: S0.b.amFlipper };
      // Fangen (ohne Steg): Die Kugel kommt die Rampe herab, der Flipper ist
      // oben – sie bleibt in der Kehle liegen, solange er gehalten wird.
      const G = frisch(1);
      G.T.et[0].steg = false;
      G.fl[0].an = true;
      G.fl[0].th = K.UP;
      G.b.x = 12; G.b.y = 60; G.b.vx = -40; G.b.vy = 0;
      let ruhe = null;
      lauf(G, 4, (i) => { if (ruhe === null && tempo(G) < 2 && G.b.amFlipper === 0) ruhe = i / 480; });
      const ort = { x: G.b.x, y: G.b.y };
      let schubs = 0, weg = 0;
      lauf(G, 3, () => { for (const e of G.ereignis) if (e.art === "schubs") schubs += 1; if (Math.hypot(G.b.x - ort.x, G.b.y - ort.y) > 0.5) weg += 1; });
      const gefangen = { nach: rund(ruhe, 100), k: rund(F.platzAuf(G, 0, 0), 100), v: rund(tempo(G)), am: G.b.amFlipper, schubs, weg };
      // Loslassen und nach tau schlagen: Wo kreuzt die Kugel die Rampen der
      // nächsten Etage, und kommt sie durch deren Klappe (a bis b, auf der
      // Seite seite)?
      const schuss = (tau, seite, a, b) => {
        const Z = F.kopie(G);
        Z.T = { ...Z.T, et: Z.T.et.map((e) => (e.i === 1 ? { ...e, klappe: { ...e.klappe, seite, a, b } } : e)) };
        Z.fl[0].an = false;
        lauf(Z, tau);
        Z.fl[0].an = true;
        let k = null, kreuz = null, vorX = Z.b.x, vorY = Z.b.y, flug = 0;
        lauf(Z, 1, () => {
          for (const e of Z.ereignis) if (e.art === "auf" && k === null) k = e.k;
          const u = Math.min(Z.b.x, K.W - Z.b.x), uv = Math.min(vorX, K.W - vorX);
          if (kreuz === null && k !== null && Z.b.y >= K.ETAGE + kern.zielY(u) && vorY < K.ETAGE + kern.zielY(uv)) kreuz = Z.b.x;
          vorX = Z.b.x; vorY = Z.b.y;
          flug += 1;
          return Z.etage === 0 && flug < 300;
        });
        const soll = k === null ? null : kern.zielU(k);
        const u = soll === null ? null : (seite < 0 ? soll : K.W - soll);
        return { tau, k: rund(k, 100), soll: rund(soll), x: rund(kreuz), durch: Z.etage === 1, gezielt: u !== null && u >= Math.max(a + K.KLAPPE_RAND, K.R) && u <= b - K.KLAPPE_RAND };
      };
      const TAUS = [0.3, 0.38, 0.44, 0.5, 0.56, 0.62, 0.7, 0.76, 0.82];
      const gegenueber = TAUS.map((tau) => schuss(tau, 1, K.RAMPE_AX, 20));
      const eigene = TAUS.map((tau) => schuss(tau, -1, K.RAMPE_AX, 20));
      // Wie lange das Fenster offen ist (in Hundertstelsekunden): für die
      // breite Klappe der ersten Etagen und für die schmalste.
      const fenster = (seite, a, b) => { let n = 0; for (let t = 20; t <= 95; t += 1) if (schuss(t / 100, seite, a, b).durch) n += 1; return n; };
      const offen = { breit: [fenster(1, K.RAMPE_AX, 20), fenster(-1, K.RAMPE_AX, 20)], schmal: [fenster(1, 8, 8 + K.SCHMAL), fenster(-1, 8, 8 + K.SCHMAL)] };

      // Durchfallen (ohne Steg, ab Etage 4): eine Etage tiefer, nicht aus –
      // und von dort wieder hinauf.
      const D = frisch(2);
      kern.turmBis(D.T, 9);
      D.etage = 6; D.hoch = 6;
      D.b.x = 47; D.b.y = 6 * K.ETAGE + 40; D.b.vx = -6; D.b.vy = 0;
      D.blende = 6 * K.ETAGE - K.BLENDE_FERN;
      const wege = [];
      let gelandet = null;
      for (let i = 0; i < 6 * 480 && !D.aus && gelandet === null; i += 1) {
        // Er hebt den Flipper der Seite, auf der sie herabkommt, und hält.
        if (D.etage === 5) D.fl[D.b.x < K.W / 2 ? 0 : 1].an = true;
        kern.schritt(D);
        for (const e of D.ereignis) if (["hinab", "hinauf", "neu", "aus"].includes(e.art)) wege.push(`${e.art}${e.etage ?? ""}`);
        if (D.etage === 5 && D.b.amFlipper >= 0 && tempo(D) < 2) gelandet = rund(i / 480, 100);
      }
      const j = D.b.amFlipper;
      const zurueck = j >= 0 && F.kaeme(D, j, F.zielPlatz(D, 5, j));
      const durch = { etage: D.etage, hoch: D.hoch, aus: D.aus, wege, gelandet, zurueck };

      // Blind tippen, eine Minute lang: nie durch eine Wand, nie liegen geblieben.
      const blind = [1, 2, 3].map((i) => {
        const S = frisch(i * 31);
        const z = wuerfel(i * 977);
        const bis = [0, 0];
        let geschubst = 0, raus = 0;
        lauf(S, 60, () => {
          for (let f = 0; f < 2; f += 1) if (S.uhr >= bis[f]) { S.fl[f].an = !S.fl[f].an; bis[f] = S.uhr + (S.fl[f].an ? 0.08 + z() * 0.25 : 0.1 + z() * 0.7); }
          for (const e of S.ereignis) if (e.art === "schubs") geschubst += 1;
          if (!(S.b.x >= K.R - 0.01 && S.b.x <= K.W - K.R + 0.01 && S.b.y > 0 && Number.isFinite(S.b.y))) raus += 1;
        });
        return { hoch: S.hoch, geschubst, raus };
      });

      // Nachgebildete Spieler: Sie schlagen im Lauf, ohne zu fangen – der
      // Schlag kommt um eine gestreute Zeit daneben. Liegt die Kugel still
      // am Steg, schlagen sie nach kurzem Zögern.
      const spieler = (saat, streu) => {
        const z = wuerfel(saat * 31 + 7);
        const S = frisch(saat);
        const wann = (f, e, k) => {
          const Z = F.kopie(S);
          for (let i = 0; i < 480 * 1.6; i += 1) {
            kern.schritt(Z);
            if (Z.b.amFlipper === f && Z.fl[f].th <= K.REST + 1e-6 && F.platzAuf(Z, f, e) >= k) return i / 480;
            if (Z.etage !== e) return null;
          }
          return null;
        };
        let plan = null, still = 0, frei = 0;
        const halte = [0, 0];
        while (!S.aus && S.uhr < 200) {
          const b = S.b, e = S.etage, f = b.x < K.W / 2 ? 0 : 1;
          if (plan) {
            if (S.uhr >= plan.t) { S.fl[plan.f].an = true; halte[plan.f] = S.uhr + 0.14; plan = null; frei = S.uhr + 0.3; }
          } else {
            for (let i = 0; i < 2; i += 1) if (S.fl[i].an && S.uhr >= halte[i]) S.fl[i].an = false;
            const am = b.amFlipper === f, liegt = tempo(S) < 3;
            still = liegt && am ? still + K.TAKT : 0;
            if (S.uhr >= frei && !b.ritt && !S.fl[f].an && am && S.fl[f].th <= K.REST + 1e-6) {
              if (still > 0.3) plan = { f, t: S.uhr + 0.01 };
              else if (!liegt) { const t = wann(f, e, F.zielPlatz(S, e, f)); plan = { f, t: S.uhr + Math.max(0, (t ?? 0) + normal(z) * streu) }; }
            }
          }
          kern.schritt(S);
        }
        return { t: rund(S.uhr), hoch: S.hoch };
      };
      const mitte = (liste, was) => { const l = liste.map((r) => r[was]).sort((a, b) => a - b); return l[Math.floor(l.length / 2)]; };
      const fein = [1, 2, 3, 4, 5, 6, 7].map((i) => spieler(i * 104729, 0.03));
      const grob = [1, 2, 3, 4, 5, 6, 7].map((i) => spieler(i * 104729, 0.12));
      F.halte(null);
      return {
        genau, nochmal, nichts, bau, breiten, start, oben, gefangen, gegenueber, eigene, offen, durch, blind,
        fein: { hoch: mitte(fein, "hoch"), t: mitte(fein, "t") }, grob: { hoch: mitte(grob, "hoch"), t: mitte(grob, "t"), tMin: Math.min(...grob.map((r) => r.t)), hochMin: Math.min(...grob.map((r) => r.hoch)) },
        ab: [K.SCHMAL_AB, K.STIFTE_AB, K.BOCK_AB, K.SCHIEBER_AB], boden: [K.BLENDE_V0, K.BLENDE_A, K.BLENDE_FERN, K.ETAGE],
      };
    });
    pruefe(befund.genau.every((r) => r.t >= 45 && !r.aus && r.hoch >= 12 && r.punkte === r.hoch && r.schlaege >= r.hoch)
      && JSON.stringify(befund.nochmal) === JSON.stringify(befund.genau[0]),
      `Flipperturm: Der Pilot kommt nicht in jedem Turm weit hinauf, oder derselbe Turm gibt nicht denselben Lauf: ${JSON.stringify({ genau: befund.genau, nochmal: befund.nochmal })}`);
    pruefe(befund.nichts.grund === "boden" && befund.nichts.hoch === 0 && befund.nichts.t >= 10 && befund.nichts.t <= 20,
      `Flipperturm: Wer nichts tut, wird nicht nach gut zehn Sekunden vom Boden geholt: ${JSON.stringify(befund.nichts)}`);
    pruefe(befund.bau.every((b) => b.steg === "0123" && b.anfang === "R-1-20 L-1-20 R-1-20 L-1-20 R-1-20" && b.drin
      && b.stift >= befund.ab[1] && b.stift < befund.ab[2] && b.bock >= befund.ab[2] && b.bock < befund.ab[3] + 6 && b.schieber >= befund.ab[3] && b.schieber <= 25)
      && befund.breiten.every((b, i) => i === 0 || b <= befund.breiten[i - 1]) && befund.breiten[0] === 21 && befund.breiten[2] < 21 && befund.breiten[7] >= 8.5 && befund.breiten[7] < 9,
      `Flipperturm: Die Etagen führen Steg, breite Klappen, Stifte, Prellbock und Schieber nicht der Reihe nach ein, oder die Klappen werden nicht stetig schmaler: ${JSON.stringify({ bau: befund.bau, breiten: befund.breiten, ab: befund.ab })}`);
    pruefe(befund.start.am === 0 && befund.start.v < 1 && befund.start.k > 0.9 && befund.oben.nach !== null && befund.oben.nach < 1 && befund.oben.etage === 1 && befund.oben.am === 1 && befund.oben.v < 1,
      `Flipperturm: Am Start liegt die Kugel nicht am Steg, oder der erste Schlag bringt sie nicht in die nächste Etage: ${JSON.stringify({ start: befund.start, oben: befund.oben })}`);
    pruefe(befund.gefangen.nach !== null && befund.gefangen.nach < 2.5 && befund.gefangen.am === 0 && befund.gefangen.k < 0.3 && befund.gefangen.v < 1 && befund.gefangen.schubs === 0 && befund.gefangen.weg === 0,
      `Flipperturm: Auf dem gehobenen Flipper bleibt die Kugel nicht liegen: ${JSON.stringify(befund.gefangen)}`);
    {
      const alle = [...befund.gegenueber, ...befund.eigene];
      const steigt = (l) => l.every((s, i) => i === 0 || s.k >= l[i - 1].k - 0.01);
      pruefe(alle.every((s) => s.k !== null && s.durch === s.gezielt && (!s.durch || Math.abs(s.x - s.soll) <= 1.5)) && steigt(befund.gegenueber)
        && befund.gegenueber.filter((s) => s.durch).length >= 3 && befund.eigene.filter((s) => s.durch).length >= 2 && befund.gegenueber[0].k < 0.3 && befund.gegenueber[8].k > 0.9,
        `Flipperturm: Wo die Kugel beim Schlag liegt, bestimmt nicht, wohin sie fliegt (durch die Klappe genau dann, wenn dorthin gezielt war): ${JSON.stringify({ gegenueber: befund.gegenueber, eigene: befund.eigene })}`);
    }
    pruefe(befund.offen.breit.every((n) => n >= 12) && befund.offen.schmal.every((n) => n >= 4) && befund.offen.schmal.every((n, i) => n <= befund.offen.breit[i] * 0.6),
      `Flipperturm: Das Fenster für den Schlag ist anfangs nicht grosszügig (0,12 s), später nicht deutlich enger oder ganz zu: ${JSON.stringify(befund.offen)}`);
    pruefe(befund.durch.wege.join() === "hinab5" && befund.durch.etage === 5 && befund.durch.hoch === 6 && !befund.durch.aus && befund.durch.gelandet !== null && befund.durch.zurueck,
      `Flipperturm: Wer durchfällt, landet nicht eine Etage tiefer auf einem Flipper (oder kommt von dort nicht mehr hinauf): ${JSON.stringify(befund.durch)}`);
    pruefe(befund.blind.every((b) => b.raus === 0 && b.geschubst <= 2 && b.hoch >= 3),
      `Flipperturm: Beim blinden Tippen geht die Kugel durch eine Wand, bleibt liegen oder kommt gar nicht voran: ${JSON.stringify(befund.blind)}`);
    pruefe(befund.fein.hoch >= 12 && befund.grob.hoch <= befund.fein.hoch * 0.8 && befund.grob.tMin >= 12 && befund.grob.hochMin >= 4,
      `Flipperturm: Genaue Spieler kommen nicht klar höher als ungenaue (oder die ungenauen scheitern schon in den ersten Sekunden): ${JSON.stringify({ fein: befund.fein, grob: befund.grob })}`);
    pruefe(befund.boden[0] > 0 && befund.boden[1] > 0 && befund.boden[2] > befund.boden[3] && befund.boden[2] < 2 * befund.boden[3] - 30,
      `Flipperturm: Der Boden rückt nicht immer schneller nach, oder er bleibt so weit zurück, dass ein Rückfall nichts kostet (oder so nah, dass er die Runde kostet): ${JSON.stringify(befund.boden)}`);

    // Mit Finger und Tasten: Rechts hebt die rechten Flipper, links die
    // linken, beide zugleich geht auch, und wer hält, hält sie oben. Der
    // erste Druck startet die Runde, der erste Schlag links bringt die Kugel
    // in die erste Etage – und die Seite bleibt, wo sie ist.
    await seite.evaluate(() => { const F = window.LernappFlipperturm; F.autopilot(false); F.halte(7919); document.querySelector(".cm-bar-left .cm-icon-again").click(); });
    const lage = () => seite.evaluate(() => {
      const F = window.LernappFlipperturm;
      return { phase: F.state.phase, haelt: F.haelt().map(Number).join(""), oben: F.state.S.fl.map((f) => Number(f.th >= F.K.UP - 0.01)).join(""), knopf: [".fu-knopf-links", ".fu-knopf-rechts"].map((k) => Number(document.querySelector(k)?.classList.contains("ist-an") || false)).join(""), punkte: F.state.punkte };
    });
    const bereit = await lage();
    await seite.keyboard.down("ArrowRight");
    await seite.waitForTimeout(300);
    const rechts = await lage();
    await seite.keyboard.up("ArrowRight");
    await seite.waitForTimeout(300);
    const los = await lage();
    await seite.keyboard.down("d");
    await seite.mouse.move(320, 520);
    await seite.mouse.down();
    await seite.keyboard.up("d");
    await seite.waitForTimeout(200);
    const finger = await lage();
    await seite.mouse.up();
    await seite.mouse.move(100, 520);
    await seite.mouse.down();
    await seite.waitForFunction(() => window.LernappFlipperturm.state.punkte === 1, null, { timeout: 4000 }).catch(() => {});
    await seite.keyboard.down("ArrowRight");
    await seite.waitForTimeout(250);
    const beide = await lage();
    await seite.keyboard.up("ArrowRight");
    await seite.mouse.up();
    await seite.keyboard.down("a");
    await seite.waitForTimeout(250);
    const taste = await lage();
    await seite.keyboard.up("a");
    await seite.waitForTimeout(250);
    const ruhig = { ...(await lage()), rollt: await seite.evaluate(() => window.scrollY), zaehler: await seite.evaluate(() => document.querySelector(".cm-count")?.textContent || "") };
    pruefe(bereit.phase === "bereit" && rechts.phase === "spiel" && rechts.haelt === "01" && rechts.oben === "01" && rechts.knopf === "01" && rechts.punkte === 0
      && los.haelt === "00" && los.oben === "00" && finger.haelt === "01" && finger.oben === "01"
      && beide.haelt === "11" && beide.oben === "11" && beide.punkte === 1 && taste.haelt === "10" && taste.oben === "10" && taste.knopf === "10"
      && ruhig.haelt === "00" && ruhig.oben === "00" && ruhig.punkte === 1 && ruhig.rollt === 0 && /1/.test(ruhig.zaehler),
      `Flipperturm: Finger oder Tasten tun nicht, was sie sollen: ${JSON.stringify({ bereit, rechts, los, finger, beide, taste, ruhig })}`);

    // Nun tut er nichts mehr: Der Boden holt die Kugel, und kurz darauf
    // steht die Tafel da.
    await seite.evaluate(() => { const F = window.LernappFlipperturm; for (let n = 0; n < 1e5 && !F.state.endet; n += 1) F.takt(1 / 60); });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForTimeout(300);
    const ende = await seite.evaluate(() => ({ zahl: document.querySelector(".cm-result-score")?.textContent, label: document.querySelector(".cm-result-label")?.textContent || "", text: document.querySelector(".cm-result-detail")?.textContent || "", phase: window.LernappFlipperturm.state.phase, grund: window.LernappFlipperturm.state.grund }));
    pruefe(ende.phase === "ende" && ende.grund === "boden" && ende.zahl === "1" && /Etagen/.test(ende.label) && /^Der Boden hat die Kugel geholt · \d+ Sekunden$/.test(ende.text),
      `Flipperturm: Nach dem Ende steht keine Tafel mit Etagen und Grund da: ${JSON.stringify(ende)}`);
    const ohneRegel = await klassenOhneRegel(seite);
    pruefe(ohneRegel.length === 0, `Flipperturm: Klassen ohne Regel: ${ohneRegel.join(", ")}`);
    await kontext.close();
  }
  {
    // Ein eigener Lauf, angeschaut: Er wird mit der Saat seines Turms
    // aufgezeichnet, und wer ihn anschaut, sieht denselben Turm, die Kugel
    // dort, wo sie war, dieselben Etagen aufleuchten und am Schluss den
    // Boden, der sie holt – dann die Tafel.
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.addInitScript(() => {
      if (sessionStorage.getItem("__flipperturm")) return;
      sessionStorage.setItem("__flipperturm", "1");
      localStorage.setItem("mini.name", "Reto");
    });
    await seite.goto(`${BASIS}/flipperturm`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappFlipperturm?.view?.cssW > 0 && window.LernappFlipperturm.state.S, null, { timeout: 8000 });
    // Der Pilot spielt bis in die vierte Etage, dann tut er nichts mehr. Die
    // Aufzeichnung läuft nach der Spielzeit – das geht auch im Zeitraffer.
    const spur = await seite.evaluate(() => {
      const F = window.LernappFlipperturm;
      const st = F.state;
      const weg = [];
      F.autopilot(true);
      F.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) {
        if (st.S.hoch >= 4 && st.autopilot) F.autopilot(false);
        F.takt(1 / 60);
        weg.push([Math.round(st.S.uhr * 1000), Math.round(st.S.b.x * 10) / 10, Math.round(st.S.b.y * 10) / 10]);
      }
      return weg;
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForFunction(() => [...(window.__miniGeister?.keys?.() || [])].some((k) => k.startsWith("flipperTower_")), null, { timeout: 4000 }).catch(() => {});
    const gespielt = await seite.evaluate(() => {
      const st = window.LernappFlipperturm.state;
      const kennung = localStorage.getItem("mini.id");
      const geist = window.__miniGeister?.get(`flipperTower_${kennung}`) || null;
      let d = null;
      try { d = JSON.parse(geist?.bahn || "null"); } catch { d = null; }
      const lauf = window.LernappGeist.entpacke(geist?.bahn);
      return { kennung, saat: d?.s ?? null, level: geist?.level || "", mitOrt: Boolean(lauf?.a && lauf?.c), aus: lauf?.c ? lauf.c[lauf.c.length - 1] : -1, punkte: st.punkte, schlaege: st.schlaege, kurs: window.LernappFlipperturm.kursText(12) };
    });
    pruefe(gespielt.kennung && Number.isInteger(gespielt.saat) && gespielt.level === "t1" && gespielt.mitOrt && gespielt.aus === 4 && gespielt.punkte >= 4 && gespielt.punkte <= 5 && gespielt.schlaege >= 4,
      `Flipperturm: Der Lauf wird nicht mit Saat, Weg und Ende hinterlegt: ${JSON.stringify({ ...gespielt, kurs: undefined })}`);
    await seite.goto(`${BASIS}/flipperturm?zuschauen=${gespielt.kennung}`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappFlipperturm?.state?.phase === "zuschauen", null, { timeout: 8000 }).catch(() => {});
    const kurs = await seite.evaluate(() => window.LernappFlipperturm.kursText(12));
    pruefe(kurs === gespielt.kurs && kurs.length > 100, `Flipperturm: Beim Zuschauen entsteht ein anderer Turm:\n  gespielt ${gespielt.kurs.slice(0, 300)}\n  angeschaut ${kurs.slice(0, 300)}`);
    await seite.evaluate(() => {
      window.__schau = { sturz: 0, tafel: 0, weg: [] };
      const st = window.LernappFlipperturm.state;
      const f = () => {
        if (st.phase === "zuschauen" && !st.endet && st.S.uhr > 0.1) window.__schau.weg.push([Math.round(st.S.uhr * 1000), st.S.b.x, st.S.b.y]);
        if (!window.__schau.sturz && st.endet) window.__schau.sturz = performance.now();
        if (!window.__schau.tafel && document.querySelector(".gz-tafel:not([hidden])")) window.__schau.tafel = performance.now();
        requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });
    // Beim Zuschauen schlägt niemand.
    await seite.keyboard.down("ArrowLeft");
    const haelt = await seite.evaluate(() => window.LernappFlipperturm.haelt().map(Number).join(""));
    await seite.keyboard.up("ArrowLeft");
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 60000 }).catch(() => {});
    const angeschaut = await seite.evaluate(() => {
      const st = window.LernappFlipperturm.state;
      const toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return {
        phase: st.phase, punkte: st.punkte, grund: st.grund, endet: st.endet > 0, tafel: Boolean(document.querySelector(".gz-tafel:not([hidden]) .gz-nochmal")),
        etagenTon: toene.filter((t) => t === "flipperturm.etage").length, schlagTon: toene.filter((t) => t === "flipperturm.schlag").length, ausTon: toene.filter((t) => t === "flipperturm.aus").length,
        vorTafel: Math.round((window.__schau.tafel || performance.now()) - window.__schau.sturz), weg: window.__schau.weg,
      };
    });
    // Wie weit die Kugel beim Zuschauen neben dem Weg von damals liegt.
    const bei = (t) => {
      let lo = 0, hi = spur.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (spur[m][0] <= t) lo = m; else hi = m; }
      const a = spur[lo], b = spur[hi], k = Math.max(0, Math.min(1, (t - a[0]) / Math.max(1, b[0] - a[0])));
      return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
    };
    const daneben = angeschaut.weg.map(([t, x, y]) => { const p = bei(t); return Math.hypot(x - p[0], y - p[1]); }).sort((a, b) => a - b);
    const neben = { proben: daneben.length, mitte: Math.round((daneben[Math.floor(daneben.length * 0.5)] ?? 99) * 10) / 10, fast: Math.round((daneben[Math.floor(daneben.length * 0.95)] ?? 99) * 10) / 10 };
    pruefe(angeschaut.phase === "zuschauen" && angeschaut.tafel && angeschaut.punkte === gespielt.punkte && angeschaut.endet && angeschaut.grund === "boden" && haelt === "00",
      `Flipperturm: Beim Zuschauen geschieht nicht dasselbe wie gespielt: ${JSON.stringify({ gespielt: { ...gespielt, kurs: undefined }, angeschaut: { ...angeschaut, weg: undefined }, haelt })}`);
    pruefe(angeschaut.etagenTon === gespielt.punkte && angeschaut.schlagTon >= gespielt.punkte - 1 && angeschaut.ausTon === 1 && angeschaut.vorTafel >= 800 && neben.proben > 200 && neben.mitte <= 1.5 && neben.fast <= 8,
      `Flipperturm: Beim Zuschauen fehlen Etagen, Schläge oder der Boden vor der Tafel, oder die Kugel liegt nicht dort, wo sie war: ${JSON.stringify({ ...angeschaut, weg: undefined, neben })}`);
    await kontext.close();
  }
