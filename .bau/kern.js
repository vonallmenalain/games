  // --- Kern: Anfang ---
  // Der Kern: Würfe, Bolzen, Der Schuss und Pilot – ohne Bild und ohne Ton.
  function kernBauen(Z = {}) {
    const K = {
      // Ein Schritt der Rechnung (ms). Gelesen wird die Hand in jedem Schritt;
      // aufgezeichnet alle EIN Schritte (33 ms) – mit dem Schritt dazwischen.
      TAKT_MS: 11, EIN: 3,
      // Die Armbrust: wo sie dreht (m), wie weit vorne der Bolzen liegt.
      AX: 0, AY: 1.9, LAUF: 1.25,
      // Der Bolzen: so schnell ohne und mit vollem Zug (m/s), so stark fällt
      // er (m/s²), so viel spürt er vom Wind, so dick ist er fürs Treffen (m).
      V0: 15, V1: 27, GB: 5, WB: 0.5, RB: 0.13,
      // Nachladen in Schritten (0,3 s).
      LADEN: 27,
      // Der Zug: Q Richtungen von W0 bis W1 Grad, STUFEN Stärken.
      Q: 2047, W0: -8, W1: 188, STUFEN: 15,
      // Das Feld: so weit links und rechts dürfen Äpfel fliegen, so hoch.
      XM: 4.55, YM: 11.4,
      // Die Äpfel: Fallen (m/s²) und Halbmesser (m), am Anfang und wenn es
      // schwer ist (q = 1), und was es danach noch wird.
      G0: 4.3, G1: 7.6, G2: 13, R0: 0.5, R1: 0.41, R2: 0.34,
      // Abstand zweier Gruppen (s), am Anfang, bei q = 1, danach.
      A0: 1.45, A1: 0.98, A2: 0.52,
      // Nach so vielen Abschnitten ist q = 1; q wächst weiter bis Q_MAX.
      Q_AB: 1, Q_BIS: 10, Q_MAX: 3,
      // So lange (ms) steht eine Linie mindestens offen, am Anfang und bei q = 1.
      F0: 360, F1: 200, F2: 90,
      // Punkte: der goldene Apfel dazu, Der Schuss (der n-te: SB0 + n · SB1).
      GOLD: 5, SB0: 10, SB1: 5,
      // Der Schuss: Walter kommt (Schritte), höchstens so lange zielen, danach.
      S_KOMMT: 118, S_ZIELEN: 820, S_JUBEL: 105,
      ...Z,
    };
    const DT = K.TAKT_MS / 1000;
    const wurzel = Math.sqrt;
    const klemm = (v, a, b) => (v < a ? a : v > b ? b : v);
    const lerp = (a, b, k) => a + (b - a) * k;
    const PI = Math.PI;

    // Sinus nur mit Grundrechenarten: auf jedem Gerät dieselbe Zahl.
    function sinus(x) {
      while (x > PI) x -= 2 * PI;
      while (x < -PI) x += 2 * PI;
      if (x > PI / 2) x = PI - x;
      if (x < -PI / 2) x = -PI - x;
      const y = x * x;
      return x * (1 - y / 6 * (1 - y / 20 * (1 - y / 42 * (1 - y / 72 * (1 - y / 110 * (1 - y / 156))))));
    }
    const cosinus = (x) => sinus(x + PI / 2);

    // Ein eigener Würfel je Abschnitt: Wie viele Zahlen der eine braucht,
    // ändert nichts am nächsten.
    function wuerfel(saat) {
      let a = saat >>> 0;
      return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    // Die Schwierigkeit eines Abschnitts: 0 … 1 … Q_MAX; drei(a, b, c) legt
    // eine Zahl darauf: a bei 0, b bei 1, c bei Q_MAX.
    const schwere = (k) => klemm((k - K.Q_AB) / (K.Q_BIS - K.Q_AB), 0, K.Q_MAX);
    const drei = (q, a, b, c) => (q <= 1 ? lerp(a, b, q) : lerp(b, c, (q - 1) / (K.Q_MAX - 1)));

    // Der feste Ablauf: fünf Abschnitte je Akt, der fünfte ist Der Schuss.
    const PLAN = [
      "einzeln", "paar", "werfer", "korb", "schuss",
      "gold", "stein", "fass", "misch", "schuss",
      "wind", "topf", "schild", "misch", "schuss",
      "fenster", "misch", "misch", "misch", "schuss",
    ];
    const typVon = (k) => (k < PLAN.length ? PLAN[k] : k % 5 === 4 ? "schuss" : "misch");
    const aktVon = (k) => Math.floor(k / 5);

    // Wo geworfen wird: Walter links, Hedwig rechts, der Korb auf der Wippe,
    // die Lauben, das Fass (fährt), der Knecht des Vogts.
    const ORT = {
      links: { x: -3.65, y: 2.5 }, rechts: { x: 3.65, y: 2.5 },
      korbL: { x: -2.6, y: 0.9 }, korbR: { x: 2.6, y: 0.9 },
      laubeL: { x: -4.4, y: 6.6 }, laubeR: { x: 4.4, y: 6.6 },
      knecht: { x: 4.5, y: 2.6 },
    };

    // -------------------------------------------------------------------------
    // Flugbahnen: alles rechnet sich aus der Zeit seit dem Abwurf (s)
    // -------------------------------------------------------------------------
    const dingX = (d, t) => d.x0 + d.vx * t + 0.5 * d.ax * t * t;
    const dingY = (d, t) => d.y0 + d.vy * t - 0.5 * d.g * t * t;
    // Nach so vielen Sekunden liegt es am Boden.
    const bodenZeit = (d) => (d.vy + wurzel(d.vy * d.vy + 2 * d.g * Math.max(0, d.y0 - d.r * 0.7))) / d.g;

    // Der Bolzen: Richtung w (rad), Stärke st (0 … STUFEN), Wind (m/s²).
    function bolzenNeu(w, st, wind) {
      const c = cosinus(w), s = sinus(w);
      const v = lerp(K.V0, K.V1, st / K.STUFEN);
      return { x0: K.AX + c * K.LAUF, y0: K.AY + s * K.LAUF, vx: c * v, vy: s * v, ax: wind * K.WB, g: K.GB };
    }
    const winkelAus = (q) => (K.W0 + (K.W1 - K.W0) * q / K.Q) * PI / 180;
    const qAus = (w) => klemm(Math.round((w * 180 / PI - K.W0) / (K.W1 - K.W0) * K.Q), 0, K.Q);

    // -------------------------------------------------------------------------
    // Die Würfe
    // -------------------------------------------------------------------------
    // Passt die Bahn ins Feld? (nicht zu hoch, nicht hinaus)
    function passt(d, hoch = K.YM) {
      if (!(d.vy > 0.2)) return false;
      const gipfel = d.y0 + d.vy * d.vy / (2 * d.g);
      if (gipfel > hoch) return false;
      const T = bodenZeit(d);
      const xe = dingX(d, T);
      if (xe < -K.XM || xe > K.XM) return false;
      if (d.ax) {
        const tu = -d.vx / d.ax;
        if (tu > 0 && tu < T) { const xu = dingX(d, tu); if (xu < -K.XM - 0.2 || xu > K.XM + 0.2) return false; }
      }
      return true;
    }

    // Ein Wurf von «von», der nach T Sekunden durch (px, py) geht.
    function wurfDurch(von, px, py, T, g, r, wind, art) {
      return {
        art, von: von.n, x0: von.x, y0: von.y, g, r, ax: wind,
        vx: (px - von.x) / T - 0.5 * wind * T, vy: (py - von.y) / T + 0.5 * g * T, t: 0,
      };
    }

    // Ein einzelner Wurf: Gipfel und Ort der Landung.
    function wurfFrei(von, rnd, q, wind, art, r, o = {}) {
      const g = (o.g ?? drei(q, K.G0, K.G1, K.G2)) * (0.94 + rnd() * 0.12);
      let best = null;
      for (let n = 0; n < 30; n += 1) {
        const h0 = o.h0 ?? drei(q, 8.6, 6.8, 6.4), h1 = o.h1 ?? drei(q, 10.2, 10.4, 10.6);
        const gipfel = Math.max(von.y + 0.5, h0 + rnd() * (h1 - h0));
        const vy = wurzel(2 * g * (gipfel - von.y));
        const T = (vy + wurzel(vy * vy + 2 * g * von.y)) / g;
        // Hinüber oder auf derselben Seite zurück – selten genau auf Tell.
        const xe = (rnd() * 2 - 1) * 4.2;
        const d = { art, von: von.n, x0: von.x, y0: von.y, g, r, ax: wind, vx: (xe - von.x) / T - 0.5 * wind * T, vy, t: 0 };
        if (passt(d)) { best = d; if (xe > 0.9 || xe < -0.9) return d; }
      }
      return best || { art, von: von.n, x0: von.x, y0: von.y, g, r, ax: 0, vx: -von.x / 4, vy: wurzel(2 * g * (9 - von.y)), t: 0 };
    }

    // Wie lange (ms) um t0 herum ein einziger Bolzen alle Äpfel der Gruppe
    // trifft: Zu jedem Zeitpunkt sagt jeder Apfel, zwischen welchen kleinen
    // Winkeln neben der Richtung (c, s) er zu treffen ist; bleibt von allen
    // zusammen mindestens «breit» übrig, steht die Linie offen.
    function offen(gruppe, c, s, wind, t0, breit) {
      const v = K.V1;
      const geht = (t) => {
        let lo = -1, hi = 1;
        for (const d of gruppe) {
          let tau = 0.2, px = 0, py = 0, laengs = 1;
          for (let i = 0; i < 3; i += 1) {
            const tt = t + tau - d.t;
            if (tt < 0) return false;
            px = dingX(d, tt) - K.AX - 0.5 * wind * K.WB * tau * tau;
            py = dingY(d, tt) - K.AY + 0.5 * K.GB * tau * tau;
            laengs = px * c + py * s;
            tau = Math.max(0.01, (laengs - K.LAUF) / v);
          }
          if (laengs < 1.7 || dingY(d, t + tau - d.t) < 0.6) return false;
          const m = (py * c - px * s) / laengs, b = (d.r + K.RB) / laengs;
          if (m - b > lo) lo = m - b;
          if (m + b < hi) hi = m + b;
        }
        return hi - lo >= breit;
      };
      if (!geht(t0)) return 0;
      let n = 1;
      for (let t = t0 + DT; n < 90 && geht(t); t += DT) n += 1;
      for (let t = t0 - DT; n < 90 && geht(t); t -= DT) n += 1;
      return n * K.TAKT_MS;
    }

    // Eine Gruppe von n Äpfeln, die für einen Augenblick auf einer Linie
    // liegen: Zuerst entsteht der Schuss – wann, wohin –, dann die Bahnen
    // durch die Punkte, an denen der Bolzen vorbeikommt. arten: was die
    // einzelnen sind; quellen: woher sie kommen. Gibt die Würfe (t ab 0)
    // und, wann und wohin geschossen werden muss.
    function linie(n, quellen, rnd, q, wind, arten = null, o = {}) {
      const g = o.g ?? drei(q, K.G0, K.G1, K.G2);
      const r = drei(q, K.R0, K.R1, K.R2);
      const soll = drei(q, K.F0, K.F1, K.F2);
      const breit = drei(q, 0.05, 0.03, 0.02);
      const weitW = drei(q, 32, 52, 62) * PI / 180;
      let best = null;
      for (let n1 = 0; n1 < 90; n1 += 1) {
        const w = PI / 2 + (rnd() * 2 - 1) * weitW;
        const c = cosinus(w), s = sinus(w);
        const B = bolzenNeu(w, K.STUFEN, wind);
        // Die Abstände der Äpfel entlang der Schusslinie.
        const quer = c < 0 ? -c : c;
        const ganz = klemm(Math.min((9.8 - K.AY) / s, (K.XM - 0.3) / Math.max(0.02, quer)), 3, 9);
        const erst = drei(q, 3.6, 3.0, 2.8) + rnd() * 1.2;
        const stueck = (ganz - erst) / Math.max(1, n - 1);
        if (stueck < 1.05 && n > 1) continue;
        const gruppe = [];
        let gut = true, frueh = 1e9, spaet = -1e9;
        for (let i = 0; i < n && gut; i += 1) {
          const l = erst + stueck * i + (i ? -rnd() * stueck * 0.3 : 0);
          const tau = (l - K.LAUF) / K.V1;
          const px = dingX(B, tau), py = dingY(B, tau);
          const von = o.gleich ? quellen[0] : quellen[Math.floor(rnd() * quellen.length)];
          const T = wurzel(2 / g) * drei(q, 2.2, 2.0, 1.7) * (0.7 + rnd() * 0.75);
          const art = arten?.[i] || "apfel";
          const d = wurfDurch(von, px, py, T, art === "gold" ? g * 1.08 : g, art === "gold" ? r * 0.92 : r, wind, art);
          d.t = tau - T;
          gut = passt(d) && bodenZeit(d) - T > drei(q, 0.95, 0.6, 0.45);
          // Zwei aus derselben Hand nie im selben Augenblick übereinander.
          if (gut && !o.gleich) gut = gruppe.every((e) => e.von !== d.von || e.t - d.t > 0.09 || d.t - e.t > 0.09);
          if (d.t < frueh) frueh = d.t;
          if (d.t > spaet) spaet = d.t;
          gruppe.push(d);
        }
        if (!gut || spaet - frueh > (o.streu ?? drei(q, 0.42, 0.5, 0.6))) continue;
        const f = offen(gruppe, c, s, wind, 0, breit);
        if (!best || f > best.f) best = { f, w, frueh, gruppe };
        if (f >= soll) break;
      }
      if (!best) return null;
      // Auf null schieben: Der erste Wurf ist bei 0.
      best.gruppe.forEach((d) => { d.t -= best.frueh; });
      return { wuerfe: best.gruppe, t: -best.frueh, w: best.w, f: best.f };
    }

    // Kommt ein Ding der Schusslinie einer Gruppe zu nahe, wenn sie offen ist?
    function imWeg(d, L, wind, luft) {
      const B = bolzenNeu(L.w, K.STUFEN, wind);
      for (let tau = 0; tau < 0.4; tau += 0.02) {
        for (let dt = -0.09; dt < 0.1; dt += 0.09) {
          const tt = L.t0 + L.t + tau + dt - d.t;
          if (tt < 0) continue;
          const dx = dingX(B, tau) - dingX(d, tt), dy = dingY(B, tau) - dingY(d, tt);
          if (dx * dx + dy * dy < luft * luft) return true;
        }
      }
      return false;
    }

    // -------------------------------------------------------------------------
    // Ein Abschnitt
    // -------------------------------------------------------------------------
    function abschnittBauen(W, k) {
      const rnd = wuerfel(W.saaten(k));
      const typ = typVon(k);
      const q = schwere(k);
      const A = { k, typ, akt: aktVon(k), q, wuerfe: [], linien: [], dauer: 0, wind: 0, fass: [], schild: null, korb: [], mit: [] };
      if (typ === "schuss") { schussBauen(A, rnd); return A; }

      // Was gilt: die Neuheit des Abschnitts – oder, im gemischten, zwei bis
      // vier bekannte Dinge auf einmal.
      let mit = [typ];
      if (typ === "misch") {
        const alle = ["korb", "gold", "stein", "fass", "wind", "topf", "schild", "fenster"].filter((t) => PLAN.indexOf(t) < k);
        const n = k < 10 ? 2 : k < 20 ? 3 : 4;
        mit = [];
        for (let i = 0; i < 40 && mit.length < n; i += 1) {
          const t = alle[Math.floor(rnd() * alle.length)];
          if (mit.includes(t) || (t === "korb" && mit.includes("fass")) || (t === "fass" && mit.includes("korb"))) continue;
          mit.push(t);
        }
      }
      // Im Föhn (vierter Akt) weht es immer.
      if (A.akt === 3 && !mit.includes("wind")) mit.push("wind");
      A.mit = mit;
      const hat = (t) => mit.includes(t);
      if (hat("wind")) A.wind = (rnd() < 0.5 ? -1 : 1) * drei(q, 0.7, 1.1, 1.9) * (0.75 + rnd() * 0.4);
      const wind = A.wind;
      const r = drei(q, K.R0, K.R1, K.R2);

      const O = (n) => ({ n, ...ORT[n] });
      const quellen = typ === "einzeln" || typ === "paar" ? [O("links")]
        : hat("fenster") ? [O("laubeL"), O("laubeR"), O("links"), O("rechts")]
          : [O("links"), O("rechts")];
      const schub = drei(q, K.A0, K.A1, K.A2);
      let t = typ === "einzeln" ? 0.35 : 0.45;

      const leg = (d, ab) => { d.t += ab; A.wuerfe.push(d); };
      const einer = (ab, art = "apfel", o = {}) => {
        const von = o.von || quellen[Math.floor(rnd() * quellen.length)];
        leg(wurfFrei(von, rnd, q, wind, art, art === "gold" ? r * 0.92 : r, o), ab);
      };
      const reihe = (n, ab, arten = null, o = {}) => {
        const L = linie(n, o.quellen || quellen, rnd, q, wind, arten, o);
        if (!L) { for (let i = 0; i < n; i += 1) einer(ab + i * 0.35, arten?.[i] || "apfel"); return null; }
        L.wuerfe.forEach((d) => leg(d, ab));
        const l = { t0: ab, t: L.t, w: L.w, n, f: L.f };
        A.linien.push(l);
        return l;
      };
      // Ein Stein oder ein Pechtopf: quer durch die Gegend der Linie, aber
      // nicht in ihr, solange sie offen steht.
      const stoerer = (art, ab, L) => {
        const rs = art === "stein" ? 0.5 : 0.44;
        const von = O("knecht");
        let best = null;
        for (let i = 0; i < 24; i += 1) {
          const d = wurfFrei(von, rnd, q, wind, art, rs, { h0: 6.2, h1: 9.6 });
          d.t = ab + rnd() * 0.5;
          if (!best) best = d;
          if (!L || !imWeg(d, L, wind, rs + (art === "topf" ? 0.75 : 0.45))) { best = d; break; }
        }
        A.wuerfe.push(best);
      };

      if (typ === "einzeln") {
        // Der Einstieg: einer nach dem andern, hoch und gemütlich.
        [0, 2.2, 4.0].forEach((s, i) => einer(t + s, "apfel", { h0: 9.0, h1: 10.2, g: K.G0 * (0.92 + 0.05 * i) }));
        A.dauer = 6000;
      } else if (typ === "paar") {
        reihe(2, t); reihe(2, t + 2.4); reihe(2, t + 4.4);
        A.dauer = 6400;
      } else if (typ === "werfer") {
        // Hedwig wirft mit: zuerst sie allein, dann beide.
        einer(t, "apfel", { von: O("rechts") });
        reihe(2, t + 1.3); reihe(2, t + 3.0); einer(t + 4.4); reihe(2, t + 5.1);
        A.dauer = 6700;
      } else {
        // Der Grundstrom: Gruppen im Takt, dazu was der Abschnitt mitbringt.
        const lang = drei(q, 5.8, 6.2, 6.8);
        if (hat("fass")) {
          // Das Fass rollt über den Platz und schleudert Äpfel hoch.
          const von = rnd() < 0.5 ? -1 : 1;
          const pro = Math.round(drei(q, 4, 5, 6));
          const v = drei(q, 2.4, 3.1, 3.8);
          const roll = (ab, sx) => {
            const F = { t: ab, x0: -sx * 6, v: sx * v, ende: 12 / v };
            A.fass.push(F);
            for (let i = 0; i < pro; i += 1) {
              const tt = (1.7 + (8.4 * (i + 0.5 * rnd())) / pro) / v;
              const x = F.x0 + F.v * tt;
              const g = drei(q, K.G0, K.G1, K.G2) * 1.05;
              const gipfel = drei(q, 7.4, 6.6, 6.4) + rnd() * 2.4;
              const vy = wurzel(2 * g * (gipfel - 1.3));
              const d = { art: "apfel", von: "fass", x0: x, y0: 1.3, g, r, ax: wind, vx: F.v * (0.12 + 0.2 * rnd()), vy, t: ab + tt };
              if (!passt(d)) d.vx = -x / 3.4;
              A.wuerfe.push(d);
            }
          };
          if (typ === "fass") { roll(t, von); roll(t + 3.7, -von); A.dauer = 7200; } else roll(t + 0.4, von);
        }
        if (hat("korb")) {
          // Die Wippe: ein ganzer Korb auf einmal – drei davon auf einer Linie.
          const salve = (ab, m) => {
            const seite = rnd() < 0.5 ? "korbL" : "korbR";
            const von = O(seite);
            A.korb.push({ t: ab, seite });
            const L = linie(3, [von], rnd, q, wind, null, { gleich: true, streu: 0.32 });
            if (L) { L.wuerfe.forEach((d) => leg(d, ab)); A.linien.push({ t0: ab, t: L.t, w: L.w, n: 3, f: L.f }); }
            for (let i = L ? 3 : 0; i < m; i += 1) einer(ab + rnd() * 0.18, "apfel", { von, h0: 6.5, h1: 10.2 });
          };
          if (typ === "korb") { salve(t + 0.6, 3); salve(t + 3.5, 4); A.dauer = 6600; } else salve(t + 0.5, q > 1 ? 5 : 4);
        }
        if (!A.dauer) {
          // Wie viele zusammen: anfangs Paare, später Dreier und Vierer.
          const voll = hat("fass") || hat("korb");
          const takt = schub * 2 * (voll ? 1.45 : 1);
          if (voll) t += takt * 0.8;
          for (let i = 0; t < lang; i += 1) {
            const w = rnd();
            const n = q < 0.35 ? 2 : w < drei(q, 0.7, 0.45, 0.2) ? 2 : w < drei(q, 1, 0.92, 0.7) ? 3 : 4;
            const gold = hat("gold") && (typ === "gold" ? i !== 1 : i % 2 === 0);
            const arten = Array(n).fill("apfel");
            if (gold) arten.push("gold");
            const L = reihe(arten.length, t, arten);
            if (hat("stein") && (typ === "stein" || i % 2 === 0)) stoerer("stein", t, L);
            if (hat("topf") && (typ === "topf" || i % 2 === 1 || i === 0)) stoerer("topf", t + 0.1, L);
            t += takt * (n === 2 ? 0.85 : n === 3 ? 1.1 : 1.4);
          }
          A.dauer = Math.round(t * 1000 + 250);
        }
        // Das Wirtshausschild hängt an einem Seil über dem Platz und pendelt.
        if (hat("schild")) A.schild = { x: (rnd() * 2 - 1) * 0.8, y: 5.8 + rnd() * 1.2, a: drei(q, 1.3, 1.9, 2.6), w: drei(q, 1.35, 1.6, 2.1), ph: rnd() * 6.28, hw: 0.85, hh: 0.55 };
      }
      A.wuerfe.sort((a, b) => a.t - b.t);
      return A;
    }

    // Der Schuss: Walter mit dem Apfel auf dem Kopf. Der erste ist nahe und
    // fast ruhig; dann weiter weg, kleiner, auf dem wippenden Fass. Wind weht
    // hier keiner: Er wirkt nur quer, und quer fliegt hier nichts – man würde
    // ihn sehen und vergebens ausgleichen.
    function schussBauen(A, rnd) {
      const n = A.akt;
      A.schuss = {
        n, bonus: K.SB0 + K.SB1 * n,
        x: Math.min(8.1, 6.5 + 0.45 * n), y: 3.1, r: Math.max(0.25, 0.36 - 0.03 * n),
        // Die Hand zittert: so weit (Grad), zwei Schwingungen (s) und ihre Lage.
        a: Math.min(4.4, 1.9 + 0.55 * n), p1: 3.1 - 0.12 * n + rnd() * 0.3, p2: 1.27 + rnd() * 0.2, ph1: rnd() * 6.28, ph2: rnd() * 6.28,
        // Ab dem dritten steht er auf einem Fass, das wippt.
        wipp: n >= 2 ? Math.min(0.55, 0.22 + 0.08 * (n - 2)) : 0, wp: 2.3 + rnd() * 0.5, wph: rnd() * 6.28,
      };
    }

    function neueWelt(zahl) {
      const s = [];
      return {
        ab: [],
        saaten(k) { while (s.length <= k) s.push(Math.floor(zahl() * 4294967296) >>> 0); return s[k]; },
      };
    }
    function abschnitt(W, k) {
      while (W.ab.length <= k) W.ab.push(abschnittBauen(W, W.ab.length));
      return W.ab[k];
    }

    // -------------------------------------------------------------------------
    // Der Lauf
    // -------------------------------------------------------------------------
    function neuerLauf(W) {
      return {
        W, tick: 0, ms: 0,
        k: 0, A: abschnitt(W, 0), abTick: 0, wurf: 0,       // der Abschnitt, wann er begann, der nächste Wurf
        dinge: [], bolzen: [], laden: 0, wartet: null,      // was fliegt; Schritte bis geladen; ein Schuss, der darauf wartet
        nr: 0, bnr: 0, wind: 0,
        schuss: null,                                       // Der Schuss: { phase, seit, … }
        punkte: 0, aepfel: 0, mehr: 0, gold: 0, schuesse: 0, schussPunkte: 0, abgeschossen: 0,
        aus: false, grund: "", ort: null, ereignis: [],
      };
    }

    const zeitSeit = (S, d) => (S.tick - d.tick) * DT + d.rest;
    // Wo das Wirtshausschild gerade hängt (oder null).
    function schildBei(S, tick = S.tick) {
      const A = S.A, s = A.schild;
      if (!s) return null;
      const t = (tick - S.abTick) * DT;
      // Es wird in einer Sekunde heruntergelassen und am Ende hinaufgezogen.
      const da = Math.min(klemm(t / 1.1, 0, 1), klemm((A.dauer / 1000 - t) / 0.6, 0, 1));
      return { x: s.x + s.a * sinus(s.w * t + s.ph), y: s.y + (1 - da * (2 - da)) * 8, hw: s.hw, hh: s.hh, neig: cosinus(s.w * t + s.ph) * s.a * 0.09 };
    }
    // Wohin die Hand zittert (rad), solange auf Walters Apfel gezielt wird.
    function zittern(S, tick = S.tick) {
      const X = S.schuss;
      if (!X || X.phase !== "zielen") return 0;
      const B = X.B, t = (tick - X.seit) * DT;
      const mehr = 1 + klemm((t - 4.5) / 4, 0, 1) * 0.9;
      return (0.68 * sinus(6.283185 * t / B.p1 + B.ph1) + 0.32 * sinus(6.283185 * t / B.p2 + B.ph2)) * B.a * mehr * klemm(t / 0.5, 0, 1) * PI / 180;
    }
    // Wo Walters Apfel gerade ist.
    function zielOrt(S, tick = S.tick) {
      const B = S.schuss.B, t = tick * DT;
      return { x: B.x, y: B.y + (B.wipp ? 0.95 + B.wipp * sinus(6.283185 * t / B.wp + B.wph) : 0.02 * sinus(t * 2.4)) };
    }

    function ausloesen(S, q, st) {
      const w = winkelAus(q) + zittern(S);
      const b = bolzenNeu(w, st, S.wind);
      b.nr = S.bnr; S.bnr += 1;
      b.tick = S.tick; b.n = 0; b.w = w; b.st = st;
      S.bolzen.push(b);
      S.laden = K.LADEN;
      S.wartet = null;
      S.abgeschossen += 1;
      S.ereignis.push({ art: "schuss", b, st });
    }

    function schluss(S, grund, x, y) {
      S.aus = true; S.grund = grund; S.ort = { x, y };
      S.ereignis.push({ art: "aus", grund, x, y });
    }

    // Kommt ein bewegter Punkt auf dem Weg von (ax, ay) nach (bx, by) näher
    // als R an (0, 0)? Wo auf dem Weg (0 … 1) – oder 2.
    function streift(ax, ay, bx, by, R) {
      const dx = bx - ax, dy = by - ay;
      const l = dx * dx + dy * dy;
      const u = l > 0 ? klemm(-(ax * dx + ay * dy) / l, 0, 1) : 0;
      const ex = ax + dx * u, ey = ay + dy * u;
      return ex * ex + ey * ey <= R * R ? u : 2;
    }

    // Ein Schritt. ein: { q, st, los } – wohin gezogen ist, wie stark, und ob
    // in diesem Schritt losgelassen wurde.
    function schritt(S, ein = null) {
      S.ereignis.length = 0;
      if (S.aus) return;
      const X = S.schuss;
      // Loslassen: Ist noch nicht geladen, geht der Schuss, sobald er kann.
      if (ein?.los) {
        if (!X || (X.phase === "zielen" && !X.weg)) {
          if (S.laden <= 0) ausloesen(S, ein.q, ein.st); else S.wartet = { q: ein.q, st: ein.st };
          if (X) X.weg = true;
        }
      } else if (S.wartet && S.laden <= 0) ausloesen(S, S.wartet.q, S.wartet.st);
      S.tick += 1;
      S.ms = S.tick * K.TAKT_MS;
      if (S.laden > 0) { S.laden -= 1; if (S.laden === 0) S.ereignis.push({ art: "geladen" }); }
      bolzenTakt(S);
      if (S.aus) return;
      if (S.schuss) schussTakt(S); else ablauf(S);
      if (S.aus) return;
      fallen(S);
    }

    // Die Würfe des Abschnitts, und wann der nächste beginnt.
    function ablauf(S) {
      const t = (S.tick - S.abTick) * K.TAKT_MS;
      while (S.wurf < S.A.wuerfe.length && S.A.wuerfe[S.wurf].t * 1000 <= t) {
        const w = S.A.wuerfe[S.wurf];
        const d = { ...w, nr: S.nr, tick: S.tick, rest: t / 1000 - w.t, k: S.k };
        S.nr += 1; S.wurf += 1;
        S.dinge.push(d);
        S.ereignis.push({ art: "wurf", d });
      }
      if (t < S.A.dauer) return;
      const N = abschnitt(S.W, S.k + 1);
      if (N.typ === "schuss") {
        // Zuerst muss der Himmel leer sein.
        if (S.dinge.length || S.bolzen.length) return;
        beginne(S, N);
        S.wartet = null;
        S.schuss = { phase: "kommt", seit: S.tick, B: N.schuss, weg: false };
        S.ereignis.push({ art: "stille", n: N.schuss.n });
        return;
      }
      beginne(S, N);
    }
    function beginne(S, N) {
      S.k = N.k; S.A = N; S.abTick = S.tick; S.wurf = 0; S.wind = N.wind;
      S.ereignis.push({ art: "abschnitt", A: N });
    }

    function schussTakt(S) {
      const X = S.schuss, t = S.tick - X.seit;
      if (X.phase === "kommt") {
        if (t >= K.S_KOMMT) { X.phase = "zielen"; X.seit = S.tick; S.ereignis.push({ art: "ziele" }); }
      } else if (X.phase === "zielen") {
        if (!X.weg && t >= K.S_ZIELEN) schluss(S, "zauder", X.B.x, X.B.y);
      } else if (t >= K.S_JUBEL) {
        S.schuss = null;
        beginne(S, abschnitt(S.W, S.k + 1));
      }
    }

    function bolzenTakt(S) {
      for (let i = 0; i < S.bolzen.length; i += 1) {
        const b = S.bolzen[i];
        const t0 = (S.tick - 1 - b.tick) * DT, t1 = t0 + DT;
        const ax = dingX(b, t0), ay = dingY(b, t0), bx = dingX(b, t1), by = dingY(b, t1);
        let weg = false;
        if (S.schuss) weg = schussTreffer(S, b, ax, ay, bx, by);
        else {
          // Der Reihe nach, was der Bolzen in diesem Schritt streift.
          for (let runde = 0; runde < 6 && !weg; runde += 1) {
            let best = null, bu = 2;
            for (const d of S.dinge) {
              if (d.weg) continue;
              const tt = zeitSeit(S, d);
              const R = d.r + (d.art === "topf" ? -0.04 : d.art === "stein" ? 0.02 : K.RB);
              const u = streift(ax - dingX(d, tt - DT), ay - dingY(d, tt - DT), bx - dingX(d, tt), by - dingY(d, tt), R);
              if (u < bu) { bu = u; best = d; }
            }
            const s = schildBei(S);
            if (s) {
              for (let j = 0; j <= 4; j += 1) {
                const u = j / 4, sx = ax + (bx - ax) * u - s.x, sy = ay + (by - ay) * u - s.y;
                if (sx > -s.hw && sx < s.hw && sy > -s.hh && sy < s.hh) { if (u < bu) { bu = u; best = s; } break; }
              }
            }
            if (!best) break;
            const x = ax + (bx - ax) * bu, y = ay + (by - ay) * bu;
            if (s && best === s) { S.ereignis.push({ art: "schild", b, x, y, dx: x - s.x, dy: y - s.y }); weg = true; break; }
            const d = best;
            if (d.art === "stein") { S.ereignis.push({ art: "stein", b, d, x, y }); weg = true; break; }
            const dx = dingX(d, zeitSeit(S, d)), dy = dingY(d, zeitSeit(S, d));
            d.weg = true;
            if (d.art === "topf") { S.ereignis.push({ art: "topf", b, d, x: dx, y: dy }); schluss(S, "topf", dx, dy); return; }
            b.n += 1;
            const plus = b.n + (d.art === "gold" ? K.GOLD : 0);
            S.punkte += plus;
            S.aepfel += 1;
            S.mehr += b.n - 1;
            if (d.art === "gold") S.gold += 1;
            S.ereignis.push({ art: "treffer", b, d, n: b.n, plus, x: dx, y: dy });
          }
        }
        if (S.aus) return;
        if (!weg && !S.schuss && (bx < -5.6 || bx > 5.6 || by > 13.5 || by < 0.05)) { weg = true; S.ereignis.push({ art: "vorbei", b, x: bx, y: by }); }
        if (weg) { S.bolzen.splice(i, 1); i -= 1; }
      }
      for (let i = S.dinge.length - 1; i >= 0; i -= 1) if (S.dinge[i].weg) S.dinge.splice(i, 1);
    }

    function schussTreffer(S, b, ax, ay, bx, by) {
      const X = S.schuss, B = X.B;
      const z = zielOrt(S);
      const u = streift(ax - z.x, ay - z.y, bx - z.x, by - z.y, B.r + K.RB);
      if (u <= 1) {
        S.punkte += B.bonus; S.schuesse += 1; S.schussPunkte += B.bonus;
        X.phase = "jubel"; X.seit = S.tick;
        S.ereignis.push({ art: "meister", b, x: z.x, y: z.y, plus: B.bonus });
        return true;
      }
      if (bx > z.x + 0.45 || by < 0.05 || by > 13 || bx < -5) {
        S.ereignis.push({ art: "brett", b, x: Math.min(bx, z.x + 0.45), y: by, z });
        schluss(S, by < z.y ? "tief" : "daneben", bx, by);
        return true;
      }
      return false;
    }

    // Was am Boden ankommt: ein Apfel beendet die Runde, alles andere nicht.
    function fallen(S) {
      for (let i = S.dinge.length - 1; i >= 0; i -= 1) {
        const d = S.dinge[i], t = zeitSeit(S, d);
        if (t < 0.3 || dingY(d, t) > d.r * 0.7) continue;
        S.dinge.splice(i, 1);
        S.ereignis.push({ art: "boden", d, x: dingX(d, t), y: 0 });
        if (d.art === "apfel") { schluss(S, "boden", dingX(d, t), 0); return; }
      }
    }

    return {
      K, DT, PLAN, ORT, sinus, cosinus, klemm, lerp, wuerfel, schwere, drei, typVon, aktVon,
      dingX, dingY, bodenZeit, bolzenNeu, winkelAus, qAus, neueWelt, abschnitt, neuerLauf, schritt,
      zeitSeit, schildBei, zittern, zielOrt, streift, offen,
    };
  }

  // ---------------------------------------------------------------------------
  // Der Pilot: für Vorführung und Prüfung – und, mit Fehlern, als Spieler
  // ---------------------------------------------------------------------------
  function pilotBauen(kern) {
    const { K, DT, dingX, dingY, bolzenNeu } = kern;
    // art: sicht (s, so spät sieht er Neues), pause (s zwischen zwei Schüssen),
    // winkel (Grad Streuung), zeit (s Streuung beim Loslassen), halt
    // (Vorhalten: 1 = richtig), haltS (Streuung davon), mut (s, so lange
    // wartet er höchstens auf eine Linie), neu (s, die er für Neues mehr braucht).
    function pilotNeu(art = {}) {
      const p = { sicht: 0, pause: 0.32, winkel: 0, zeit: 0, halt: 1, haltS: 0, mut: 1.2, neu: 0, saat: 1, ...art };
      return { ...p, rnd: kern.wuerfel(Math.imul(p.saat, 2654435761) >>> 0), bereit: 0, los: null, q: kern.qAus(Math.PI / 2), schussAb: null, schussTick: 0, schussFehl: 0, kennt: new Set() };
    }
    // geduld: Einen einzelnen Apfel, der noch steigt, lässt er steigen – vielleicht kommt noch einer dazu.
    const norm = (p) => { const u = Math.max(1e-9, p.rnd()), v = p.rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.283185 * v); };

    // Wohin zielen, um d zu treffen, wenn in t Sekunden losgelassen wird?
    function winkelZu(S, d, t, halt = 1) {
      const jetzt = kern.zeitSeit(S, d) + t;
      let tau = 0.2, px = 0, py = 0;
      for (let i = 0; i < 4; i += 1) {
        const tt = jetzt + tau * halt;
        px = dingX(d, tt) - K.AX - 0.5 * S.wind * K.WB * tau * tau;
        py = dingY(d, tt) - K.AY + 0.5 * K.GB * tau * tau;
        tau = Math.max(0.01, (Math.sqrt(px * px + py * py) - K.LAUF) / K.V1);
      }
      if (dingY(d, jetzt + tau) < 0.4) return null;
      const w = Math.atan2(py, px);
      return w < -Math.PI / 2 ? w + 2 * Math.PI : w;
    }
    // Was trifft ein Bolzen in Richtung w, in t Sekunden losgelassen?
    function trifft(S, w, t, sicht) {
      const B = bolzenNeu(w, K.STUFEN, S.wind);
      const L = [];
      let sperre = 9;
      for (const d of S.dinge) {
        const t0 = kern.zeitSeit(S, d);
        if (t0 < sicht) continue;
        let best = 1e9, bt = 0;
        const R = d.r + (d.art === "topf" ? 0.3 : K.RB);
        for (let tau = 0; tau < 0.5; tau += 0.022) {
          const dx = dingX(B, tau) - dingX(d, t0 + t + tau), dy = dingY(B, tau) - dingY(d, t0 + t + tau);
          const a = dx * dx + dy * dy;
          if (a < best) { best = a; bt = tau; }
        }
        // Feiner nachsehen, wo es am nächsten war.
        if (best < 4) for (let tau = bt - 0.02, bis = bt + 0.02; tau <= bis; tau += 0.004) {
          const dx = dingX(B, tau) - dingX(d, t0 + t + tau), dy = dingY(B, tau) - dingY(d, t0 + t + tau);
          const a = dx * dx + dy * dy;
          if (a < best) { best = a; bt = tau; }
        }
        if (best < R * R * 0.85 && dingY(d, t0 + t + bt) > 0.3) L.push({ d, tau: bt });
      }
      if (S.A.schild) {
        for (let tau = 0.05; tau < 0.5; tau += 0.022) {
          const s = kern.schildBei(S, S.tick + Math.round((t + tau) / DT));
          const x = dingX(B, tau) - s.x, y = dingY(B, tau) - s.y;
          if (x > -s.hw - 0.1 && x < s.hw + 0.1 && y > -s.hh - 0.1 && y < s.hh + 0.1) { sperre = tau; break; }
        }
      }
      L.sort((a, b) => a.tau - b.tau);
      let n = 0, wert = 0;
      for (const { d, tau } of L) {
        if (tau > sperre || d.art === "stein") break;
        if (d.art === "topf") return { n: 0, wert: -99 };
        n += 1;
        wert += n + (d.art === "gold" ? 4 : 0);
      }
      return { n, wert };
    }

    // In jedem Schritt: { q, st, los }.
    function hand(S, p) {
      const ein = { q: p.q, st: K.STUFEN, los: false, zieht: Boolean(p.los) };
      const X = S.schuss;
      const jetzt = S.tick * DT;
      if (X) {
        p.los = null;
        if (X.phase !== "zielen" || X.weg) { p.bereit = jetzt + 0.25; p.schussAb = null; p.schussTick = 0; return ein; }
        const t = (S.tick - X.seit) * DT;
        if (p.schussAb === null) { p.schussAb = 1.1 + p.rnd() * 0.9; p.schussFehl = norm(p) * p.winkel * 0.45; }
        // Er zielt ruhig, sieht die Hand zittern und lässt los, wenn es passt.
        const z = kern.zielOrt(S);
        const dx = z.x - K.AX, dy = z.y - K.AY;
        const tau = (dx - K.LAUF) / K.V1;
        const w = Math.atan2(dy + 0.5 * K.GB * tau * tau, dx - 0.5 * S.wind * K.WB * tau * tau) + p.schussFehl * Math.PI / 180;
        p.q = kern.qAus(w);
        ein.q = p.q; ein.zieht = true;
        if (t < p.schussAb) return ein;
        const spaet = p.sicht > 0 ? 6 : 0;
        if (!p.schussTick && Math.abs(kern.zittern(S, S.tick - spaet)) < 0.012 + 0.001 * p.winkel) p.schussTick = S.tick + (p.zeit ? Math.round(Math.abs(norm(p)) * p.zeit / DT) : 0);
        if (p.schussTick && S.tick >= p.schussTick) { ein.los = true; p.schussTick = 0; }
        return ein;
      }
      // Ein beschlossener Schuss: ziehen, zielen, loslassen.
      if (p.los) {
        p.q = p.los.q; ein.q = p.q;
        if (S.tick >= p.los.tick) { ein.los = true; p.los = null; p.bereit = jetzt + p.pause * (0.8 + 0.4 * p.rnd()); }
        return ein;
      }
      if (jetzt < p.bereit || S.tick % 3) return ein;
      // Neues braucht beim ersten Mal länger.
      if (p.neu) for (const d of S.dinge) {
        const was = d.art === "apfel" ? d.von : d.art;
        if (!p.kennt.has(was)) { p.kennt.add(was); p.bereit = jetzt + p.neu; return ein; }
      }
      const ziele = S.dinge.filter((d) => (d.art === "apfel" || d.art === "gold") && kern.zeitSeit(S, d) >= p.sicht);
      if (!ziele.length) return ein;
      const vorlauf = 0.05;
      let not = 9;
      for (const d of ziele) if (d.art === "apfel") not = Math.min(not, kern.bodenZeit(d) - kern.zeitSeit(S, d));
      // Der beste Schuss in t Sekunden – und ob das Warten lohnt.
      const plan = (t, neben) => {
        let b = null;
        for (const d of ziele) {
          const w = winkelZu(S, d, t);
          if (w === null) continue;
          for (let j = -1; j <= 1; j += 1) {
            if (j && !neben) continue;
            const r = trifft(S, w + j * 0.045, t, p.sicht);
            const rest = kern.bodenZeit(d) - kern.zeitSeit(S, d);
            const wert = r.wert + (d.art === "apfel" ? Math.max(0, 1.6 - rest) * 2 : -0.5) - (j ? 0.05 : 0);
            if (r.n && (!b || wert > b.wert)) b = { wert, w: w + j * 0.045, n: r.n, d };
          }
        }
        return b;
      };
      const B = plan(vorlauf, true);
      let spaeter = 0;
      if (p.mut > 0 && not > 1.15) for (let t = vorlauf + 0.12; t < Math.min(p.mut, not - 1); t += 0.12) { const b = plan(t, false); if (b && b.n > spaeter) spaeter = b.n; }
      if (!B || (spaeter > B.n && not > 1.15)) return ein;
      if (p.geduld && B.n === 1 && not > 1.3 && ziele.length < 4 && kern.zeitSeit(S, B.d) < kern.bodenZeit(B.d) * p.geduld) return ein;
      // Der Fehler: Winkel, Vorhalten, Zeitpunkt.
      let w = B.w + (p.winkel ? norm(p) * p.winkel * Math.PI / 180 : 0);
      if (p.halt !== 1 || p.haltS) {
        const h = p.halt + norm(p) * p.haltS;
        const w1 = winkelZu(S, B.d, vorlauf, 1), w2 = winkelZu(S, B.d, vorlauf, h);
        if (w1 !== null && w2 !== null) w += w2 - w1;
      }
      const verz = vorlauf + (p.zeit ? norm(p) * p.zeit : 0);
      p.los = { q: kern.qAus(w), tick: S.tick + Math.max(0, Math.round(verz / DT)) };
      ein.zieht = true;
      return ein;
    }
    return { pilotNeu, hand, trifft, winkelZu };
  }
  // --- Kern: Ende ---
