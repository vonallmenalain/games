  // --- 4g96. Fuchs und Meute: enge Kurven im Schnee – die Hunde krachen in Bäume, Zäune und ineinander ----
  // Der eingebaute Pilot führt den Fuchs in vier festen Nächten weit durch
  // das Land und schüttelt dabei viele Hunde ab, und dieselbe Saat gibt
  // denselben Lauf. Wer nichts tut, immer kreist, den Haken hält, wedelt oder
  // wild drückt, kommt nicht weit. Wer wann dazukommt, steht fest: jede Art
  // zuerst allein, nach einer Minute in Rudeln, immer rascher. Am Kern: Halten dreht
  // eng, der Haken bremst und reisst herum, eine Bracke dreht weiter; ein
  // blinder Hund kracht in Baum, Zaun und dünnes Eis, zwei purzeln
  // ineinander, ein Hund mit Abstand springt über den Zaun, die Dogge walzt
  // ihn nieder, der Fuchs schlüpft durch; nur ein harter Stoss wirft ihn um.
  // Nachgebildete Könner kommen klar weiter als Neulinge.
  {
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.goto(`${BASIS}/fuchs`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappFuchs?.view?.cssW > 0 && window.LernappFuchs.state.S, null, { timeout: 8000 });
    const regel = await seite.evaluate(() => ({ text: document.querySelector(".fux-prompt")?.textContent || "", phase: document.querySelector("#fux-stage")?.dataset.phase || "" }));
    pruefe(/^Halte (links oder rechts|← oder →): Der Fuchs dreht/.test(regel.text) && /Haken/.test(regel.text) && /Bäume, Zäune und ineinander/.test(regel.text) && regel.phase === "intro",
      `Fuchs und Meute: Vor dem Start steht die Regel nicht da: ${JSON.stringify(regel)}`);
    const befund = await seite.evaluate(() => {
      const L = window.LernappFuchs;
      const { K, kern } = L;
      const rund = (v, n = 10) => Math.round(v * n) / n;
      const wuerfel = (saat) => { let a = saat >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; };
      const normal = (z) => Math.sqrt(-2 * Math.log(Math.max(1e-9, z()))) * Math.cos(2 * Math.PI * z());
      const mitte = (l) => [...l].sort((a, b) => a - b)[Math.floor(l.length / 2)];
      // Der Pilot am Kern, höchstens 45 Sekunden weit.
      const pilot = (saat, bis = 45) => {
        const S = kern.neuerLauf(kern.neueWelt(saat));
        let plan = null, ab = 0;
        while (!S.aus && S.ms < bis * 1000) {
          const t = S.ms / 1000;
          if (!plan || t >= ab + 0.099) { plan = kern.pilot(S); ab = t; }
          kern.schritt(S, t - ab < plan[1] ? plan[0] : plan[2]);
        }
        return { t: rund(S.ms / 1000), punkte: S.punkte, ko: S.ko, summe: S.zeitP + S.hundP + S.huhnP, x: S.f.x, y: S.f.y };
      };
      const saaten = [1, 3, 7, 12];
      const genau = saaten.map((s) => pilot(s));
      const nochmal = pilot(saaten[0]);
      // Gegenproben: ohne Verstand gelenkt.
      const dumm = (f, n) => Array.from({ length: n }, (_, i) => {
        const S = kern.neuerLauf(kern.neueWelt(i * 7919 + 1));
        const z = wuerfel(i * 31 + 5), m = { n: 0, e: 0 };
        while (!S.aus && S.ms < 120000) kern.schritt(S, f(S.ms / 1000, z, m));
        return { t: rund(S.ms / 1000), p: S.punkte };
      });
      const kurz = (l) => ({ t: mitte(l.map((r) => r.t)), tMax: Math.max(...l.map((r) => r.t)), p: mitte(l.map((r) => r.p)), pMax: Math.max(...l.map((r) => r.p)) });
      const gegen = {
        nichts: kurz(dumm(() => 0, 21)),
        links: kurz(dumm(() => 1, 5)),
        rechts: kurz(dumm(() => 2, 5)),
        haken: kurz(dumm(() => 3, 5)),
        wedeln: kurz(dumm((t) => (Math.floor(t * 2.5) % 2 ? 1 : 2), 21)),
        wild: kurz(dumm((t, z, m) => { if (t >= m.n) { m.e = Math.floor(z() * 5); m.n = t + 0.1 + z() * 0.4; } return m.e; }, 21)),
      };
      // Die Gäste: die ersten neun fest, danach Rudel, immer grösser und dichter.
      const gaeste = [3, 77].map((s) => {
        const W = kern.neueWelt(s);
        return Array.from({ length: 80 }, (_, i) => kern.gastBei(W, i));
      });
      const folge = gaeste[0].slice(0, 9).map((q) => `${q.t}:${kern.ARTEN[q.art].name}`).join(" ");
      const gleich = JSON.stringify(gaeste[0].slice(0, 9)) === JSON.stringify(gaeste[1].slice(0, 9)) && JSON.stringify(gaeste[0]) !== JSON.stringify(gaeste[1]);
      const rudel = gaeste[0].slice(9, 75).reduce((l, q) => { if (q.platz === 0) l.push({ t: rund(q.t), n: 1 }); else l[l.length - 1].n += 1; return l; }, []).slice(0, 16);
      const wachsen = { erst: rudel[0], dann: rudel[4], spaet: rudel[15], ab: rund(rudel[1].t - rudel[0].t), eng: rund(rudel[15].t - rudel[14].t) };

      // Ein leeres Feld: Alle Kacheln sind leer, nur was wir hinstellen, steht da.
      const feld = (dinge = {}) => {
        const W = kern.neueWelt(1);
        for (let cx = -14; cx <= 14; cx += 1) for (let cy = -14; cy <= 14; cy += 1) {
          const T = kern.kachel(W, cx, cy);
          for (const k of ["b", "s", "q", "d", "h"]) T[k] = dinge[k] || [];
          T.eis = false;
        }
        const S = kern.neuerLauf(W);
        S.hunde.length = 0; S.gast = 1e6; S.ms = 20000; S.f.tempo = 1; S.f.vy = -8;
        W.gaeste = null;
        return S;
      };
      const hund = (art, x, y, v = 8.6, h = -Math.PI / 2) => ({ id: 900 + Math.round(x * 10), art, x, y, h, vx: Math.cos(h) * v, vy: Math.sin(h) * v, v, w: 0, z: 0, t: 0, pause: 9, seite: 1, sicht: 9, dist: 20, hoch: 0, wo: "", zaeh: 0 });
      const lauf = (S, sek, e = 0) => {
        const art = [];
        const bis = S.ms + sek * 1000;
        while (!S.aus && S.ms < bis) { kern.schritt(S, typeof e === "function" ? e(S) : e); S.ereignis.forEach((q) => art.push(q.art)); }
        return art;
      };
      const mech = {};
      {
        // Halten: So lange braucht er für eine Vierteldrehung, so eng wird sie.
        const S = feld(); const h0 = S.f.h; let t = 0;
        while (Math.abs(S.f.h - h0) < Math.PI / 2 && t < 200) { kern.schritt(S, 1); t += 1; }
        mech.viertel = rund((t * K.TAKT_MS) / 1000, 100);
        // Der erste Schritt lenkt schon.
        const S1 = feld(); kern.schritt(S1, 2); mech.sofort = S1.f.h > -Math.PI / 2;
        // Der Haken: bremst, reisst herum, dann zieht er wieder an.
        const H = feld(); const g0 = H.f.h; let vMin = 99, dreh = 0;
        for (let i = 0; i < 27; i += 1) { kern.schritt(H, 4); vMin = Math.min(vMin, Math.hypot(H.f.vx, H.f.vy)); }
        dreh = Math.atan2(Math.sin(H.f.h - g0), Math.cos(H.f.h - g0));
        lauf(H, 0.7);
        mech.haken = { vMin: rund(vMin), grad: Math.round((dreh * 180) / Math.PI), nachher: rund(Math.hypot(H.f.vx, H.f.vy)), n: H.haken };
        // Die Hunde: schneller, aber weitere Bögen.
        const f = kern.fuchsTempo(20);
        mech.bogen = { fuchs: rund((f * 0.96) / K.W, 100), bracke: rund((f * kern.ARTEN[0].v) / kern.ARTEN[0].w, 100), dogge: rund((f * kern.ARTEN[3].v) / kern.ARTEN[3].w, 100) };
      }
      const baum = { id: 5001, x: 0, y: -6, r: 0.55, art: "tanne" };
      {
        // Der Fuchs voll in den Baum: aus. Gestreift: er schrammt vorbei.
        const S = feld({ b: [baum] }); lauf(S, 2); mech.baum = S.grund;
        const T = feld({ b: [{ ...baum, x: 0.6 }] }); const a = lauf(T, 2); mech.streif = [T.aus, a.includes("streif")].join();
        // Der Hund dicht dahinter: Er sieht nur den Fuchs und kracht hinein.
        const D = feld({ b: [baum] }); D.f.x = 0.95; D.f.y = -5.4; D.hunde.push(hund(0, -0.1, -3.4)); lauf(D, 1.2);
        mech.hundBaum = [D.ko, D.hunde[0].wo, D.hundP].join();
      }
      {
        const zaun = { id: 6001, ax: -6, ay: -5, bx: 6, by: -5, art: "zaun" };
        // Der Fuchs schlüpft durch, der blinde Hund kracht hinein.
        const S = feld({ s: [zaun] }); S.f.y = -2; S.hunde.push(hund(0, 0.4, 0.6)); lauf(S, 1.1);
        mech.zaunBlind = [S.aus, S.ko, S.hunde[0].wo].join();
        // Mit Abstand sieht er ihn und springt; die Dogge walzt ihn nieder.
        const T = feld({ s: [zaun] }); T.f.y = -14; T.hunde.push(hund(0, 0.4, 0.6)); const a = lauf(T, 1);
        mech.zaunSprung = [T.ko, a.includes("sprung")].join();
        const U = feld({ s: [zaun] }); U.f.y = -3; U.hunde.push(hund(3, 0.4, 0.8)); const b = lauf(U, 0.9);
        mech.zaunDogge = [U.ko, b.includes("bruch")].join();
      }
      {
        // Dünnes Eis trägt nur den Fuchs.
        const S = feld({ d: [{ id: 7001, x: 0, y: -5, r: 1.9 }] }); S.f.y = -2.4; const D = hund(0, 0.3, 0.4); S.hunde.push(D); lauf(S, 1.2);
        mech.eis = [S.aus, S.ko, D.wo].join();
        // Zwei Hunde rennen quer ineinander: beide purzeln, der zweite zählt doppelt.
        const T = feld(); T.f.y = -30; T.hunde.push(hund(0, -2, 0, 8, 0), hund(0, 2, 0, 8, Math.PI)); kern.schritt(T, 0); lauf(T, 0.5);
        mech.prall = [T.ko, T.hundP, T.beste].join();
        // Ein Hund an der Ferse: erwischt.
        const U = feld(); U.f.tempo = 0.1; U.f.vy = 0; U.hunde.push(hund(0, 0, 2.6)); lauf(U, 1.5); mech.gefangen = U.grund;
        // Ein Huhn.
        const V = feld({ h: [{ id: 8001, x: 0.5, y: -4 }] }); V.ms = 20000; lauf(V, 0.8); mech.huhn = [V.huehner, V.huhnP].join();
      }

      // Nachgebildete Spieler: Sie sehen die Lage von vor lag Sekunden, die
      // Hunde etwas daneben, entscheiden alle iv Sekunden, und der Druck
      // kommt mit Streuung; der Neuling greift auch daneben.
      const spieler = (saat, st) => {
        const S = kern.neuerLauf(kern.neueWelt(saat));
        const z = wuerfel(saat * 7 + 3);
        let naechst = 0.4, plan = [0, 9, 0], ab = 0;
        const warte = [];
        while (!S.aus && S.ms < 100000) {
          const t = S.ms / 1000;
          if (t >= naechst) {
            naechst = t + st.iv * (0.8 + 0.4 * z());
            const G = kern.kopie(S);
            for (const D of G.hunde) { D.x += normal(z) * st.blick; D.y += normal(z) * st.blick; D.h += normal(z) * st.dreh; }
            for (let k = 0; k < Math.round(st.lag / 0.033) && !G.aus; k += 1) {
              const tt = t + k * 0.033; let pl = plan, a0 = ab;
              for (const w of warte) if (w[0] <= tt) { pl = w[1]; a0 = w[0]; }
              kern.schritt(G, tt - a0 < pl[1] ? pl[0] : pl[2], 0.033);
            }
            let wahl = null, best = -1e9;
            const nah = S.hunde.some((D) => D.z < 10 && D.dist < 6);
            if (z() < st.patzer * (nah ? 1.3 : 0.15)) wahl = kern.ZUEGE[Math.floor(z() * 9)];
            else for (const zug of kern.ZUEGE) {
              if (zug[0] >= 3 && (S.f.pause > 0.05 || z() > st.haken)) continue;
              const p = kern.wert(G, zug, { dt: 0.033, weit: st.weit, tiefe: st.tiefe, gier: st.gier, luft: st.luft }) + normal(z) * 2 * st.blick;
              if (p > best) { best = p; wahl = zug; }
            }
            warte.push([t + Math.max(0.05, st.lag + normal(z) * st.streu), wahl || kern.ZUEGE[0]]);
          }
          while (warte.length && warte[0][0] <= t) { plan = warte.shift()[1]; ab = t; }
          kern.schritt(S, t - ab < plan[1] ? plan[0] : plan[2]);
        }
        return { t: rund(S.ms / 1000), p: S.punkte };
      };
      const neuling = Array.from({ length: 15 }, (_, i) => spieler(i * 104729 + 17, { lag: 0.3, iv: 0.26, streu: 0.07, weit: 0.6, tiefe: 0.3, gier: 0.1, blick: 0.9, dreh: 0.25, patzer: 0.08, haken: 0.25, luft: 0.25 }));
      const koenner = Array.from({ length: 9 }, (_, i) => spieler(i * 104729 + 17, { lag: 0.21, iv: 0.14, streu: 0.03, weit: 0.7, tiefe: 0.8, gier: 0.5, blick: 0.25, dreh: 0.07, patzer: 0.01, haken: 1, luft: 0.4 }));
      return { genau, nochmal, gegen, folge, gleich, wachsen, mech, neuling: kurz(neuling), koenner: kurz(koenner) };
    });
    pruefe(befund.genau.every((r) => r.t >= 35 && r.ko >= 5 && r.punkte >= 80 && r.punkte === r.summe) && JSON.stringify(befund.nochmal) === JSON.stringify(befund.genau[0]),
      `Fuchs und Meute: Der Pilot kommt nicht in jeder Nacht weit, oder dieselbe Saat gibt nicht denselben Lauf: ${JSON.stringify({ genau: befund.genau, nochmal: befund.nochmal })}`);
    {
      const { nichts, links, rechts, haken, wedeln, wild } = befund.gegen;
      pruefe(nichts.t >= 9 && nichts.t <= 25 && nichts.pMax <= 110 && [links, rechts, haken].every((r) => r.t >= 3 && r.tMax <= 11 && r.pMax <= 15)
        && wedeln.t <= 14 && wedeln.pMax <= 60 && wild.t <= 14 && wild.p <= 25 && wild.pMax <= 120,
        `Fuchs und Meute: Ohne Lenken, kreisend, hakenschlagend oder wild gedrückt kommt man zu weit: ${JSON.stringify(befund.gegen)}`);
    }
    pruefe(befund.folge === "9:Bracke 17:Windhund 25:Sennenhund 32:Bracke 32.5:Bracke 40:Dogge 47:Windhund 47.6:Bracke 55:Dackel" && befund.gleich
      && befund.wachsen.erst.t === 62 && befund.wachsen.erst.n === 2 && befund.wachsen.dann.n === 3 && befund.wachsen.spaet.n === 5 && befund.wachsen.eng < befund.wachsen.ab - 2,
      `Fuchs und Meute: Die Hunde kommen nicht zu ihren festen Zeiten dazu: ${JSON.stringify({ folge: befund.folge, gleich: befund.gleich, wachsen: befund.wachsen })}`);
    {
      const m = befund.mech;
      pruefe(m.sofort && m.viertel >= 0.35 && m.viertel <= 0.6 && m.haken.vMin < 3 && m.haken.grad >= 110 && m.haken.nachher > 5 && m.haken.n === 1
        && m.bogen.bracke > m.bogen.fuchs * 1.5 && m.bogen.dogge > m.bogen.bracke * 1.2,
        `Fuchs und Meute: Lenken oder Haken wirken nicht wie vorgesehen: ${JSON.stringify(m)}`);
      pruefe(m.baum === "baum" && m.streif === "false,true" && m.hundBaum === "1,baum,5" && m.zaunBlind === "false,1,zaun" && m.zaunSprung === "0,true" && m.zaunDogge === "0,true"
        && m.eis === "false,1,wasser" && m.prall === "2,15,2" && m.gefangen === "hund" && m.huhn === "1,3",
        `Fuchs und Meute: Baum, Zaun, Eis, Zusammenstoss oder Huhn wirken nicht wie vorgesehen: ${JSON.stringify(m)}`);
    }
    pruefe(befund.koenner.t >= befund.neuling.t * 1.5 && befund.koenner.p >= befund.neuling.p * 1.8 && befund.neuling.t >= 10,
      `Fuchs und Meute: Könner kommen nicht klar weiter als Neulinge: ${JSON.stringify({ neuling: befund.neuling, koenner: befund.koenner })}`);

    // Mit Tasten, Finger und Maus: Die erste Taste startet und lenkt schon;
    // links dreht nach links, rechts nach rechts, beide zusammen schlagen den
    // Haken zur zuerst gehaltenen Seite, die Leertaste zur letzten.
    await seite.evaluate(() => { const L = window.LernappFuchs; L.autopilot(false); L.halte(7919); L.neu(); });
    const lage = () => seite.evaluate(() => {
      const { state } = window.LernappFuchs;
      return { phase: state.phase, h: Math.round((state.S.f.h + Math.PI / 2) * 100) / 100, e: state.e, haken: state.S.haken, dir: state.S.f.hakDir, knopf: [".fux-knopf-links", ".fux-knopf-rechts"].map((k) => Number(document.querySelector(k)?.classList.contains("ist-an") || false)).join("") };
    });
    const bereit = await lage();
    await seite.keyboard.down("ArrowLeft");
    await seite.waitForTimeout(120);
    const links = await lage();
    await seite.keyboard.up("ArrowLeft");
    const los = await lage();
    await seite.keyboard.down("d");
    await seite.waitForTimeout(260);
    const rechts = await lage();
    await seite.keyboard.up("d");
    await seite.keyboard.down(" ");
    await seite.waitForTimeout(120);
    const leer = await lage();
    await seite.keyboard.up(" ");
    pruefe(bereit.phase === "bereit" && links.phase === "spiel" && links.e === 1 && links.knopf === "10" && links.h < -0.05 && los.e === 0 && los.knopf === "00"
      && rechts.e === 2 && rechts.knopf === "01" && rechts.h > links.h + 0.2 && leer.e === 4 && leer.haken === 1 && leer.dir === 1,
      `Fuchs und Meute: Die Tasten tun nicht, was sie sollen: ${JSON.stringify({ bereit, links, los, rechts, leer })}`);
    // Zwei Finger, jeder für sich – und die Maus, rechte Taste als Haken.
    await seite.evaluate(() => { const L = window.LernappFuchs; L.halte(7919); L.neu(); });
    const finger = await seite.evaluate(async () => {
      const { state } = window.LernappFuchs;
      const feld = document.querySelector(".fux-feld"), r = feld.getBoundingClientRect();
      const tipp = (art, id, seiteX) => feld.dispatchEvent(new PointerEvent(art, { pointerId: id, pointerType: "touch", isPrimary: id === 11, clientX: r.left + r.width * seiteX, clientY: r.top + r.height * 0.7, bubbles: true, cancelable: true }));
      const raus = [];
      tipp("pointerdown", 11, 0.8); raus.push(state.e);
      await new Promise((ok) => setTimeout(ok, 60));
      tipp("pointerdown", 12, 0.2); raus.push(state.e);
      await new Promise((ok) => setTimeout(ok, 80)); raus.push(`h${state.S.haken}`);
      tipp("pointerup", 11, 0.8); raus.push(state.e);
      tipp("pointerup", 12, 0.2); raus.push(state.e);
      tipp("pointerdown", 13, 0.2); tipp("pointerdown", 14, 0.8); raus.push(state.e);
      tipp("pointerup", 13, 0.2); raus.push(state.e);
      tipp("pointercancel", 14, 0.8); raus.push(state.e);
      const stil = getComputedStyle(document.querySelector("#fux-stage"));
      raus.push(stil.touchAction, stil.userSelect || stil.webkitUserSelect);
      return { folge: raus.join(" "), phase: state.phase };
    });
    await seite.evaluate(() => { const L = window.LernappFuchs; L.halte(7919); L.neu(); });
    await seite.mouse.move(90, 560);
    await seite.mouse.down();
    await seite.waitForTimeout(60);
    const maus = [(await lage()).e];
    await seite.mouse.down({ button: "right" });
    maus.push((await lage()).e);
    await seite.mouse.up({ button: "right" });
    await seite.mouse.up();
    maus.push((await lage()).e, await seite.evaluate(() => window.scrollY));
    pruefe(finger.folge === "2 4 h1 1 0 3 2 0 none none" && finger.phase === "spiel" && maus.join(" ") === "1 3 0 0",
      `Fuchs und Meute: Finger oder Maus tun nicht, was sie sollen: ${JSON.stringify({ finger, maus })}`);

    // Der Pilot spielt 20 Sekunden, dann lenkt niemand mehr: Einer erwischt
    // den Fuchs, oder er rennt in einen Baum – kurz darauf die Tafel.
    const ende0 = await seite.evaluate(() => {
      const L = window.LernappFuchs, st = L.state;
      L.halte(23); L.neu(); L.autopilot(true); L.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) { if (st.autopilot && st.S.ms >= 20000) L.autopilot(false); L.takt(1 / 60); }
      const S = st.S;
      return { t0: performance.now(), punkte: st.punkte, zeit: S.zeitP, hund: S.hundP, huhn: S.huhnP, ko: S.ko, grund: st.grund };
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    const bisTafel = await seite.evaluate((t0) => performance.now() - t0, ende0.t0);
    await seite.waitForTimeout(1300);
    const ende = await seite.evaluate(() => ({ zahl: document.querySelector(".cm-result-score")?.textContent, label: document.querySelector(".cm-result-label")?.textContent || "", text: document.querySelector(".cm-result-detail")?.textContent || "", rechnung: document.querySelector(".cm-overlay, .cm-result")?.textContent || "", phase: window.LernappFuchs.state.phase }));
    pruefe(ende.phase === "ende" && ende0.punkte === ende0.zeit + ende0.hund + ende0.huhn && ende0.ko >= 1 && ende.zahl === String(ende0.punkte) && /Punkte/.test(ende.label) && bisTafel <= 2600
      && /abgeschüttelt/.test(ende.rechnung)
      && /^(In einen (Baum|Felsen) gerannt|In eine Wand gerannt|In ein Loch im Eis gefallen|(Die Bracke|Der Windhund|Der Sennenhund|Die Dogge|Der Dackel) hat dich erwischt)( · beste Kette: \d+ Hunde)? · \d+ Sekunden$/.test(ende.text),
      `Fuchs und Meute: Am Schluss steht keine Tafel mit Rechnung und Grund da: ${JSON.stringify({ ende0, ende: { ...ende, rechnung: ende.rechnung.slice(0, 200) }, bisTafel: Math.round(bisTafel) })}`);
    const ohneRegel = await klassenOhneRegel(seite);
    pruefe(ohneRegel.length === 0, `Fuchs und Meute: Klassen ohne Regel: ${ohneRegel.join(", ")}`);
    // Auch ohne WebGL gibt es ein Bild: heller Schnee, ein roter Fuchs in der Mitte.
    await seite.goto(`${BASIS}/fuchs?ohnegl`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappFuchs?.view?.cssW > 0 && window.LernappFuchs.state.S, null, { timeout: 8000 });
    await seite.waitForTimeout(500);
    const einfach = await seite.evaluate(() => {
      const L = window.LernappFuchs;
      L.takt(0.016); L.zeichnen();
      const c = document.querySelector(".fux-canvas"), g = c.getContext("2d");
      const p = L.bildVon(L.state.S.f.x, L.state.S.f.y), d = L.view.dpr, r = Math.round(L.view.mc * d * 0.9);
      const alle = g?.getImageData(0, 0, c.width, c.height).data || [];
      const da = g?.getImageData(Math.round(p.x * d) - r, Math.round(p.y * d) - r, 2 * r, 2 * r).data || [];
      let blau = 0, rot = 0;
      for (let i = 0; i < alle.length; i += 400) if (alle[i + 2] > 120 && alle[i + 2] > alle[i] + 15) blau += 1;
      for (let i = 0; i < da.length; i += 4) if (da[i] > 170 && da[i] > da[i + 2] + 80) rot += 1;
      return { bild: L.bild().einfach, blau: Math.round((blau / (alle.length / 400)) * 100), rot: Math.round((rot / (da.length / 4)) * 1000) / 10 };
    });
    pruefe(einfach.bild === true && einfach.blau >= 40 && einfach.rot >= 1.5, `Fuchs und Meute: Ohne WebGL fehlt das einfache Bild: ${JSON.stringify(einfach)}`);
    await kontext.close();
  }
  {
    // Ein eigener Lauf, angeschaut: Er wird mit Saat und Eingaben hinterlegt,
    // und wer ihn anschaut, sieht dasselbe Land und genau denselben Lauf,
    // hört die Meute und sieht am Schluss das Ende – dann die Tafel. Auch
    // beim zweiten Mal.
    const { kontext, seite } = await neueSeite({ width: 420, height: 760 });
    await seite.addInitScript(() => {
      if (sessionStorage.getItem("__fuchs")) return;
      sessionStorage.setItem("__fuchs", "1");
      localStorage.setItem("mini.name", "Testfuchs");
    });
    await seite.goto(`${BASIS}/fuchs`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappFuchs?.view?.cssW > 0 && window.LernappFuchs.state.S, null, { timeout: 8000 });
    // Der Pilot spielt 16 Sekunden, dann lenkt niemand mehr. Die Aufzeichnung
    // läuft nach der Spielzeit; das geht auch im Zeitraffer, mit
    // unregelmässigen Bildern.
    const gespielt0 = await seite.evaluate(() => {
      const L = window.LernappFuchs, st = L.state, weg = {};
      L.halte(5); L.neu(); L.autopilot(true); L.losGehts();
      for (let n = 0; n < 1e5 && !st.endet; n += 1) {
        if (st.autopilot && st.S.ms >= 16000) L.autopilot(false);
        L.takt([1 / 60, 1 / 120, 1 / 40, 1 / 75][n % 4]);
        if (!st.S.aus) weg[st.S.tick] = [st.S.f.x, st.S.f.y, st.S.hunde.length, st.S.hunde[0]?.x ?? 0];
      }
      return { weg, x: st.S.f.x, y: st.S.f.y, ko: st.S.ko };
    });
    await seite.waitForSelector(".cm-result-score", { timeout: 8000 }).catch(() => {});
    await seite.waitForFunction(() => [...(window.__miniGeister?.keys?.() || [])].some((k) => k.startsWith("foxHunt_")), null, { timeout: 4000 }).catch(() => {});
    const gespielt = await seite.evaluate(() => {
      const st = window.LernappFuchs.state;
      const kennung = localStorage.getItem("mini.id");
      const geist = window.__miniGeister?.get(`foxHunt_${kennung}`) || null;
      let d = null;
      try { d = JSON.parse(geist?.bahn || "null"); } catch { d = null; }
      const lauf = window.LernappGeist.entpacke(geist?.bahn);
      return { kennung, saat: d?.s ?? null, level: geist?.level || "", mitOrt: Boolean(lauf?.a && lauf?.b && lauf?.c), aus: lauf?.c ? lauf.c[lauf.c.length - 1] : -1, gross: (geist?.bahn || "").length, punkte: st.punkte, grund: st.grund, kurs: window.LernappFuchs.kursText() };
    });
    pruefe(gespielt.kennung && Number.isInteger(gespielt.saat) && gespielt.level === "f1" && gespielt.mitOrt && gespielt.aus >= 128 && gespielt.punkte >= 12 && gespielt0.ko >= 1,
      `Fuchs und Meute: Der Lauf wird nicht mit Saat, Weg, Eingaben und Ende hinterlegt: ${JSON.stringify({ ...gespielt, kurs: undefined, ko: gespielt0.ko })}`);
    await seite.goto(`${BASIS}/fuchs?zuschauen=${gespielt.kennung}`, { waitUntil: "load" });
    await seite.waitForFunction(() => window.LernappFuchs?.state?.phase === "zuschauen", null, { timeout: 8000 }).catch(() => {});
    const kurs = await seite.evaluate(() => window.LernappFuchs.kursText());
    pruefe(kurs === gespielt.kurs, `Fuchs und Meute: Beim Zuschauen ist das Land ein anderes:\n  gespielt ${gespielt.kurs.slice(0, 400)}\n  angeschaut ${kurs.slice(0, 400)}`);
    await seite.evaluate(() => {
      window.__schau = { aus: 0, tafel: 0, weg: {} };
      const st = window.LernappFuchs.state;
      const f = () => {
        if (st.phase === "zuschauen" && !st.S.aus && st.S.tick > 8) window.__schau.weg[st.S.tick] = [st.S.f.x, st.S.f.y, st.S.hunde.length, st.S.hunde[0]?.x ?? 0];
        if (!window.__schau.aus && st.endet) window.__schau.aus = performance.now();
        if (!window.__schau.tafel && document.querySelector(".gz-tafel:not([hidden])")) window.__schau.tafel = performance.now();
        requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });
    // Beim Zuschauen lenkt niemand mit.
    await seite.keyboard.down("ArrowLeft");
    await seite.waitForTimeout(120);
    const mitgelenkt = await seite.evaluate(() => document.querySelector(".fux-knopf-links")?.classList.contains("ist-an") || false);
    await seite.keyboard.up("ArrowLeft");
    const daneben = (weg) => {
      let proben = 0, falsch = 0;
      for (const [k, v] of Object.entries(weg)) { const w = gespielt0.weg[k]; if (!w) continue; proben += 1; if (w.some((q, i) => q !== v[i])) falsch += 1; }
      return { proben, falsch };
    };
    await seite.waitForSelector(".gz-tafel:not([hidden]) .gz-nochmal", { timeout: 90000 }).catch(() => {});
    const schau = () => seite.evaluate(() => {
      const st = window.LernappFuchs.state;
      const toene = (window.ArcadeKlang?.protokoll || []).map((p) => p.id);
      return {
        phase: st.phase, punkte: st.punkte, grund: st.grund, endet: st.endet > 0, x: st.S.f.x, y: st.S.f.y, tafel: Boolean(document.querySelector(".gz-tafel:not([hidden]) .gz-nochmal")),
        bellen: toene.filter((t) => t === "fuchs.bellen").length, treffer: toene.filter((t) => t === "fuchs.treffer").length, ende: toene.filter((t) => t === "fuchs.ende").length,
        vorTafel: Math.round((window.__schau.tafel || performance.now()) - window.__schau.aus), weg: window.__schau.weg,
      };
    });
    const erst = await schau();
    const neben = daneben(erst.weg);
    pruefe(erst.phase === "zuschauen" && erst.tafel && erst.endet && erst.punkte === gespielt.punkte && erst.grund === gespielt.grund && erst.x === gespielt0.x && erst.y === gespielt0.y && !mitgelenkt
      && neben.proben > 150 && neben.falsch === 0,
      `Fuchs und Meute: Beim Zuschauen geschieht nicht genau dasselbe wie gespielt: ${JSON.stringify({ gespielt: { ...gespielt, kurs: undefined, x: gespielt0.x, y: gespielt0.y }, erst: { ...erst, weg: undefined }, neben, mitgelenkt })}`);
    pruefe(erst.bellen >= 3 && erst.treffer === gespielt0.ko && erst.ende === 1 && erst.vorTafel >= 700,
      `Fuchs und Meute: Beim Zuschauen fehlen Töne, oder die Tafel deckt das Ende zu: ${JSON.stringify({ ...erst, weg: undefined, ko: gespielt0.ko })}`);
    await seite.click(".gz-tafel:not([hidden]) .gz-nochmal").catch(() => {});
    await seite.waitForFunction(() => { const st = window.LernappFuchs.state; return st.phase === "zuschauen" && !st.endet && st.S.ms > 300; }, null, { timeout: 8000 }).catch(() => {});
    await seite.evaluate(() => { window.__schau.aus = 0; window.__schau.tafel = 0; window.__schau.weg = {}; });
    await seite.waitForFunction(() => window.__schau.tafel > 0, null, { timeout: 90000 }).catch(() => {});
    const wieder = await schau();
    const wiederNeben = daneben(wieder.weg);
    pruefe(wieder.punkte === gespielt.punkte && wieder.grund === gespielt.grund && wieder.x === gespielt0.x && wieder.y === gespielt0.y && wiederNeben.proben > 150 && wiederNeben.falsch === 0,
      `Fuchs und Meute: Noch einmal angeschaut, läuft er anders: ${JSON.stringify({ wieder: { ...wieder, weg: undefined }, wiederNeben })}`);
    await kontext.close();
  }
