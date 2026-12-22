  // --- Kern: Anfang ---
  // Der Kern: das Rund, die Spiegelachsen, die Steine und alles, was durchs
  // Glas zieht – ohne Bild und ohne Ton. Gerechnet wird in festen Schritten
  // von 33 ms (genau im Takt der Aufzeichnung), die Perle steht auf ganzen
  // Einheiten (das Rund hat 300 im Halbmesser), der Zufall kommt aus einer
  // Saat: dieselbe Saat und dieselbe Hand geben überall denselben Lauf.
  // Die y-Achse zeigt nach oben, Winkel wachsen gegen den Uhrzeigersinn.
  function kernBauen(Z = {}) {
    const K = {
      TAKT_MS: 33,          // ein Schritt – zugleich eine Probe der Aufzeichnung
      UNTER: 4,             // so oft je Schritt wird nachgesehen, ob etwas trifft
      R: 300,               // Halbmesser des Runds (Einheiten)
      RP: 278,              // so weit vom Mittelpunkt steht eine Perle höchstens
      V: 52,                // so weit kommt die Perle je Schritt höchstens
      PERLE: 14,            // Halbmesser einer Perle im Bild
      TREFF: 8,             // … und was davon zählt, wenn eine Scherbe kommt
      GRIFF: 38,            // so nah muss eine Perle an den Edelstein
      START_X: 118, START_Y: -92,
      KLACK: 32,            // so viele Schritte dauert die Verwandlung (1,06 s)
      WARN: 0.95,           // so lange vorher meldet sich eine Scherbe am Rand (s)
      LICHT0: 13000, LICHT1: 8000, // so lange reicht das Licht ohne Stein (ms)
      WERT: 10, WERT_MIN: 2, // was ein Stein bringt: sofort geholt, spät geholt
      GLANZ0: 5600, GLANZ1: 3000, // so lange fällt sein Wert (ms)
      BONUS: 10,            // je Stufe
      ...Z,
    };
    const R = K.R;
    const PI = 3.141592653589793;
    const TAU = 6.283185307179586;
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

    // Sinus als Reihe – Math.sin rechnet nicht jeder Browser aufs letzte Bit gleich.
    function sinus(x) {
      let w = x - TAU * Math.round(x / TAU);
      if (w > PI / 2) w = PI - w;
      else if (w < -PI / 2) w = -PI - w;
      const w2 = w * w;
      let t = w, s = w;
      for (let i = 1; i < 9; i += 1) { t = (-t * w2) / ((2 * i) * (2 * i + 1)); s += t; }
      return s;
    }
    const cosinus = (x) => sinus(x + PI / 2);

    // Aus der Saat der Runde eigene Ströme: für jede Stufe und jede Sache
    // einer. So hängt nichts davon ab, wie schnell jemand spielt.
    function wuerfel(saat) {
      let a = saat >>> 0;
      return () => {
        a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    function mische(a, b, c) {
      let h = (a ^ Math.imul(b + 1, 0x9E3779B1) ^ Math.imul(c + 1, 0x85EBCA77)) >>> 0;
      h = Math.imul(h ^ (h >>> 16), 0x7FEB352D) >>> 0;
      h = Math.imul(h ^ (h >>> 15), 0x846CA68B) >>> 0;
      return (h ^ (h >>> 16)) >>> 0;
    }

    // -------------------------------------------------------------------------
    // Die Stufen: wie viele Achsen, was durchs Glas zieht. Die ersten zehn
    // sind fest – jede bringt eine Sache neu und lässt sie zuerst allein –,
    // danach kommen feste Paare in fester Folge, immer schneller.
    // -------------------------------------------------------------------------
    const STUFEN = [
      null,
      { k: 1, steine: 3, neu: "", quellen: [{ art: "splitter", ab: 1.8, takt: 2.4, v: 0.52 }] },
      { k: 2, steine: 4, neu: "vier", quellen: [{ art: "splitter", ab: 1.0, takt: 2.4, v: 0.54 }] },
      { k: 2, steine: 5, neu: "zeiger", quellen: [{ art: "zeiger", innen: true, w: 0.7 }] },
      { k: 3, steine: 5, neu: "sechs", quellen: [{ art: "splitter", ab: 0.8, takt: 3.7, v: 0.47 }] },
      { k: 2, steine: 6, neu: "pendel", quellen: [{ art: "pendel", zahl: 1, T: 3.4 }] },
      { k: 3, steine: 7, neu: "welle", quellen: [{ art: "welle", ab: 0.9, takt: 2.9, v: 0.42, frei: 0.56, gleich: true }] },
      { k: 2, steine: 7, neu: "dreh", dreh: 0.3, quellen: [{ art: "splitter", ab: 0.6, takt: 1.5, v: 0.62 }] },
      { k: 4, steine: 7, neu: "acht", quellen: [{ art: "splitter", ab: 0.7, takt: 3.8, v: 0.48, spiegel: true }] },
      { k: 3, steine: 7, neu: "kette", quellen: [{ art: "kette", ab: 0.7, takt: 3.4, v: 0.46 }] },
      { k: 2, steine: 7, neu: "aussen", quellen: [{ art: "zeiger", innen: false, w: 0.6 }, { art: "splitter", ab: 0.8, takt: 2.4, v: 0.6 }] },
    ];
    const FOLGE = [
      { k: 3, steine: 8, neu: "schief", quellen: [{ art: "welle", ab: 0.8, takt: 2.9, v: 0.44, frei: 0.52 }, { art: "splitter", ab: 1.8, takt: 3.0, v: 0.64 }] },
      { k: 4, steine: 8, quellen: [{ art: "zeiger", innen: true, w: 0.42 }, { art: "splitter", ab: 1.0, takt: 4.6, v: 0.52 }] },
      { k: 2, steine: 7, dreh: -0.36, quellen: [{ art: "pendel", zahl: 1, T: 3.2 }, { art: "splitter", ab: 0.8, takt: 2.0, v: 0.66 }] },
      { k: 3, steine: 8, quellen: [{ art: "kette", ab: 0.7, takt: 3.8, v: 0.5 }, { art: "splitter", ab: 1.4, takt: 2.8, v: 0.62 }] },
      { k: 4, steine: 9, dreh: 0.24, quellen: [{ art: "splitter", ab: 0.6, takt: 2.5, v: 0.6 }] },
      { k: 2, steine: 7, neu: "zwei", quellen: [{ art: "zeiger", innen: true, w: 0.54 }, { art: "zeiger", innen: false, w: 0.42 }] },
    ];

    // Wie viel schneller alles ist: ab der zehnten Stufe steiler.
    const tempo = (n) => (n <= 10 ? 1 + 0.018 * (n - 1) : 1.162 + 0.008 * (n - 10) + 0.0018 * (n - 10) * (n - 10));
    const licht = (n) => Math.round(K.LICHT0 + (K.LICHT1 - K.LICHT0) * clamp((n - 1) / 11, 0, 1));
    const glanz = (n) => Math.round(K.GLANZ0 + (K.GLANZ1 - K.GLANZ0) * clamp((n - 1) / 11, 0, 1));
    const plan = (n) => STUFEN[n] || FOLGE[(n - STUFEN.length) % FOLGE.length];

    // Der Winkel der ersten Achse zur Zeit t der Stufe (s).
    const achse = (st, t) => st.a0 + st.dreh * Math.max(0, t);

    // Die Abbildungen: j gerade eine Drehung um j/2 · 2π/k (0: man selbst),
    // j ungerade die Spiegelung an der Achse (j − 1)/2. Als Matrizen in
    // M (4 Zahlen je Bild). Gibt zurück, wie viele es sind.
    const M = new Float64Array(8 * 4);
    function abbildungen(k, a, m = M) {
      for (let i = 0; i < k; i += 1) {
        const w = (TAU * i) / k;
        const c = i === 0 ? 1 : cosinus(w), s = i === 0 ? 0 : sinus(w);
        m[i * 8] = c; m[i * 8 + 1] = -s; m[i * 8 + 2] = s; m[i * 8 + 3] = c;
        const v = 2 * (a + (PI * i) / k);
        const cv = cosinus(v), sv = sinus(v);
        m[i * 8 + 4] = cv; m[i * 8 + 5] = sv; m[i * 8 + 6] = sv; m[i * 8 + 7] = -cv;
      }
      return 2 * k;
    }

    // -------------------------------------------------------------------------
    // Gefahren. Zeit t in Sekunden seit dem Beginn der Stufe. Jede hat an
    // (ab hier gemeldet), t0 (ab hier gefährlich), t1 (vorbei).
    // -------------------------------------------------------------------------
    const RAUS = R * 1.17;      // hier beginnt und endet, was quer durchzieht

    function splitterNeu(z, t0, v, spiegel) {
      // Eine Sehne: Richtung und der Punkt, an dem sie der Mitte am nächsten ist.
      const w = z() * TAU;
      const quer = (z() * 2 - 1) * 0.62 * R;
      const dx = cosinus(w), dy = sinus(w);
      const halb = Math.sqrt(RAUS * RAUS - quer * quer);
      const V = v * R;
      return {
        art: "splitter", spiegel: Boolean(spiegel), an: t0 - K.WARN, t0, t1: t0 + (2 * halb) / V,
        x0: -dy * quer - dx * halb, y0: dx * quer - dy * halb, dx, dy, v: V, hl: 25, r: 5.5, dreh: z() * TAU, form: Math.floor(z() * 4),
      };
    }

    // Alle Zeiger einer Stufe drehen in dieselbe Richtung.
    function zeigerNeu(z, q, f, sinn) {
      return { art: "zeiger", innen: q.innen, an: -0.3, t0: 0.95, t1: 1e9, phi: z() * TAU, w: q.w * f * sinn, r0: q.innen ? 0 : 0.6 * R, r1: q.innen ? 0.5 * R : 1.02 * R, r: 6 };
    }

    function pendelNeu(z, q, f, i) {
      const phi = z() * TAU + i * 2.4;
      return { art: "pendel", an: -0.3, t0: 0.95, t1: 1e9, phi, px: cosinus(phi) * R * 1.03, py: sinus(phi) * R * 1.03, L: R * (1.02 + z() * 0.3), A: 0.86, T: q.T / f, r: 25, vz: z() < 0.5 ? -1 : 1 };
    }
    const pendelWinkel = (G, t) => G.vz * G.A * cosinus((TAU * Math.max(0, t - G.t0)) / G.T);

    // Eine Welle aus der Mitte: ein Ring mit Lücken. Es gibt eine Lücke, die
    // in jedem Sektor (gespiegelt) offen ist; ist der Ring «schief», hat
    // jeder Sektor daneben noch eigene Lücken, die nur für ein Bild taugen.
    function welleNeu(z, q, t0, f, st) {
      const k = st.k, s = PI / k;
      const breit = Math.min(0.82 * s, q.frei * (k === 4 ? 0.86 : 1));
      const mitte = breit / 2 + z() * (s - breit);
      const zu = [];
      const a = achse(st, t0);
      for (let m = 0; m < 2 * k; m += 1) {
        const teile = [[0, mitte - breit / 2], [mitte + breit / 2, s]];
        if (!q.gleich) {
          // Ein eigener Ausschnitt dieses Sektors.
          const e = z() * s, eb = s * (0.16 + 0.2 * z());
          for (let i = teile.length - 1; i >= 0; i -= 1) {
            const [u, v] = teile[i];
            const neu = [];
            if (e - eb > u) neu.push([u, Math.min(v, e - eb)]);
            if (e + eb < v) neu.push([Math.max(u, e + eb), v]);
            teile.splice(i, 1, ...neu);
          }
        }
        for (const [u, v] of teile) {
          if (v - u < 0.05) continue;
          zu.push(m % 2 === 0 ? [a + m * s + u, a + m * s + v] : [a + (m + 1) * s - v, a + (m + 1) * s - u]);
        }
      }
      // Was aneinanderstösst, wird ein Bogen.
      zu.sort((p, r) => p[0] - r[0]);
      const bogen = [];
      for (const b of zu) {
        const l = bogen[bogen.length - 1];
        if (l && b[0] - l[1] < 1e-6) l[1] = b[1]; else bogen.push([b[0], b[1]]);
      }
      if (bogen.length > 1 && bogen[0][0] + TAU - bogen[bogen.length - 1][1] < 1e-6) { bogen[0][0] = bogen[bogen.length - 1][0] - TAU; bogen.pop(); }
      const V = q.v * f * R;
      return { art: "welle", an: t0 - 1.15, t0, t1: t0 + (1.12 * R) / V, v: V, r: 7, bogen, a, k };
    }

    function ketteNeu(z, t0, v) {
      const w = z() * TAU;
      const quer = (z() * 2 - 1) * 0.42 * R;
      const dx = cosinus(w), dy = sinus(w);
      const halb = Math.sqrt(RAUS * RAUS - quer * quer);
      const V = v * R, N = 6, ab = 0.2 * R;
      return {
        art: "kette", an: t0 - K.WARN, t0, t1: t0 + (2 * halb + (N - 1) * ab) / V,
        x0: -dy * quer - dx * halb, y0: dx * quer - dy * halb, dx, dy, v: V, N, ab, amp: (0.14 + 0.1 * z()) * R, f: (TAU / (1.3 * R)), p: z() * TAU, r: 10,
      };
    }
    // Wo die Perle i einer Kette ist (s: Weg entlang der Sehne).
    function kettenPunkt(G, s, aus) {
      const q = G.amp * sinus(G.f * s + G.p);
      aus.x = G.x0 + G.dx * s - G.dy * q;
      aus.y = G.y0 + G.dy * s + G.dx * q;
      return aus;
    }

    const segAbst = (x, y, ax, ay, bx, by) => {
      const vx = bx - ax, vy = by - ay;
      const l2 = vx * vx + vy * vy;
      let t = l2 > 0 ? ((x - ax) * vx + (y - ay) * vy) / l2 : 0;
      if (t < 0) t = 0; else if (t > 1) t = 1;
      const ex = x - ax - vx * t, ey = y - ay - vy * t;
      return Math.sqrt(ex * ex + ey * ey);
    };
    const kp = { x: 0, y: 0 };

    // Wie weit der Punkt (x, y) zur Zeit t vom Rand der Gefahr G weg ist.
    function abstand(G, t, x, y) {
      if (t < G.t0 || t > G.t1) return 1e9;
      if (G.art === "splitter") {
        const s = (t - G.t0) * G.v;
        const cx = G.x0 + G.dx * s, cy = G.y0 + G.dy * s;
        const ax = x - cx, ay = y - cy;
        if (ax * ax + ay * ay > 90000) return 300;
        let l = ax * G.dx + ay * G.dy;
        if (l > G.hl) l = G.hl; else if (l < -G.hl) l = -G.hl;
        const ex = ax - G.dx * l, ey = ay - G.dy * l;
        return Math.sqrt(ex * ex + ey * ey) - G.r;
      }
      if (G.art === "zeiger") {
        const w = G.phi + G.w * (t - G.t0);
        const c = cosinus(w), s = sinus(w);
        return segAbst(x, y, c * G.r0, s * G.r0, c * G.r1, s * G.r1) - G.r;
      }
      if (G.art === "pendel") {
        const w = G.phi + PI + pendelWinkel(G, t);
        const ex = x - G.px - cosinus(w) * G.L, ey = y - G.py - sinus(w) * G.L;
        return Math.sqrt(ex * ex + ey * ey) - G.r;
      }
      if (G.art === "welle") {
        const rho = 14 + G.v * (t - G.t0);
        const d = Math.sqrt(x * x + y * y);
        const nah = Math.abs(d - rho);
        if (nah > 60) return nah - G.r;
        let w = Math.atan2(y, x);
        let best = 1e9;
        for (const [a, b] of G.bogen) {
          let u = w - a;
          u -= TAU * Math.floor(u / TAU);
          if (u <= b - a) return nah - G.r;
          // Neben dem Bogen: der Abstand zu seinen Enden.
          const e1 = u - (b - a), e2 = TAU - u;
          const e = Math.min(e1, e2);
          const q2 = d * d + rho * rho - 2 * d * rho * cosinus(e);
          if (q2 < best) best = q2;
        }
        return Math.sqrt(Math.max(0, best)) - G.r;
      }
      if (G.art === "kette") {
        let best = 1e9;
        const s0 = (t - G.t0) * G.v;
        for (let i = 0; i < G.N; i += 1) {
          const s = s0 - i * G.ab;
          if (s < 0) break;
          kettenPunkt(G, s, kp);
          const ex = x - kp.x, ey = y - kp.y;
          const q2 = ex * ex + ey * ey;
          if (q2 < best) best = q2;
        }
        return Math.sqrt(best) - G.r;
      }
      return 1e9;
    }

    // -------------------------------------------------------------------------
    // Eine Stufe bauen: Achsen, Steine, Gefahren (in Stücken zu STUECK s, erst
    // wenn sie gebraucht werden). Alles hängt nur an der Saat und der Stufe.
    // -------------------------------------------------------------------------
    const STUECK = 6;

    function stufeNeu(W, n) {
      const P = plan(n);
      const z = wuerfel(mische(W.saat, n, 1));
      const f = tempo(n);
      // Die Achse: in der ersten Stufe senkrecht (links und rechts tauschen).
      const a0 = n === 1 ? PI / 2 : n === 2 ? 0 : Math.round(z() * 24) * (PI / 24);
      const st = {
        n, k: P.k, neu: P.neu || "", a0, dreh: (P.dreh || 0) * (1 + (f - 1) * 0.5), f, licht: licht(n), glanz: glanz(n),
        steine: [], G: [], bis: 0, quellen: P.quellen, naechste: P.quellen.map((q) => (q.ab ?? 0)), zg: P.quellen.map((_, i) => wuerfel(mische(W.saat, n, 10 + i))),
        menge: null, weg: 0,
      };
      steineSetzen(W, st, P.steine, z);
      // Was die ganze Stufe bleibt: Zeiger und Pendel.
      st.quellen.forEach((q, i) => {
        if (q.art === "zeiger") st.G.push(zeigerNeu(st.zg[i], q, f, (mische(W.saat, n, 5) & 1) ? 1 : -1));
        if (q.art === "pendel") for (let j = 0; j < q.zahl; j += 1) st.G.push(pendelNeu(st.zg[i], q, f, j));
      });
      return st;
    }

    // Die Steine: einer nach dem andern, jeder ein Stück weg vom letzten – im
    // eigenen Sektor gerechnet –, und meistens so, dass ein anderes
    // Spiegelbild näher dran ist als das, das den letzten geholt hat.
    function steineSetzen(W, st, zahl, z) {
      const m = new Float64Array(32);
      const nb = abbildungen(st.k, st.a0, m);
      let vx = 0, vy = 0, vor = false;
      const P = plan(st.n);
      const innen = P.quellen.some((q) => q.art === "zeiger");
      for (let i = 0; i < zahl; i += 1) {
        let best = null, bestNote = -1e9;
        for (let v = 0; v < 40; v += 1) {
          // Bei Zeigern abwechselnd innen und aussen.
          const rr = innen ? (i % 2 === 0 ? 0.2 + 0.26 * z() : 0.62 + 0.24 * z()) : 0.24 + 0.62 * Math.sqrt(z());
          const w = z() * TAU;
          const x = Math.round(rr * R * cosinus(w)), y = Math.round(rr * R * sinus(w));
          // Der allererste auf der eigenen Seite, der zweite drüben.
          if (st.n === 1 && i === 0) { best = { x: 150, y: 95 }; break; }
          if (st.n === 1 && i === 1) { best = { x: -168, y: -60 }; break; }
          // Nicht auf einer Achse und nicht auf einem Bild von sich selbst.
          let eigen = 1e9;
          for (let j = 1; j < nb; j += 1) {
            const dx = m[j * 4] * x + m[j * 4 + 1] * y - x, dy = m[j * 4 + 2] * x + m[j * 4 + 3] * y - y;
            eigen = Math.min(eigen, Math.sqrt(dx * dx + dy * dy));
          }
          let note = eigen < 44 ? -200 : 0;
          if (vor) {
            const gerade = Math.sqrt((x - vx) * (x - vx) + (y - vy) * (y - vy));
            let nah = gerade;
            for (let j = 1; j < nb; j += 1) {
              const dx = m[j * 4] * vx + m[j * 4 + 1] * vy - x, dy = m[j * 4 + 2] * vx + m[j * 4 + 3] * vy - y;
              nah = Math.min(nah, Math.sqrt(dx * dx + dy * dy));
            }
            // Ein Weg, der sich lohnt, aber keiner quer durchs ganze Rund.
            const soll = (st.k === 1 ? 0.72 : st.k === 2 ? 0.58 : st.k === 3 ? 0.46 : 0.4) * R;
            note -= Math.abs(nah - soll) * 1.2;
            if (gerade < nah + 40) note -= i % 4 === 3 ? 0 : 90;
          } else note -= Math.abs(rr - 0.55) * 60;
          note += z() * 30;
          if (note > bestNote) { bestNote = note; best = { x, y }; }
        }
        st.steine.push(best);
        vx = best.x; vy = best.y; vor = true;
      }
    }

    // --- Lösbar? Ein Gitter im eigenen Sektor -------------------------------
    // Von allen Orten aus wird Zehntelsekunde um Zehntelsekunde
    // weitergegangen (gemächlich, rund ein Halbmesser je Sekunde), mit Luft
    // um jede Gefahr. Gibt es irgendwann keinen Ort mehr, an dem alle Bilder
    // sicher sind, fällt die Scherbe weg, die als letzte dazukam.
    const SCHRITT = 0.1;
    const LUFT = 13;
    function gitter(k) {
      const na = Math.max(5, Math.round(15 / k)), nr = 9;
      const c = [];
      for (let i = 0; i < nr; i += 1) for (let j = 0; j < na; j += 1) c.push({ r: (0.08 + i * 0.102) * R, u: ((j + 0.5) / na) * (PI / k), i, j });
      return { na, nr, c };
    }
    const GITTER = [null, 1, 2, 3, 4].map((k) => (k ? gitter(k) : null));
    const mm = new Float64Array(32);

    function zuTun(st, bis) {
      // Neue Gefahren dieses Stücks, der Reihe nach.
      const neu = [];
      st.quellen.forEach((q, i) => {
        if (q.takt === undefined) return;
        const z = st.zg[i];
        while (st.naechste[i] < bis) {
          const t0 = st.naechste[i];
          let G;
          if (q.art === "splitter") G = splitterNeu(z, t0, q.v * st.f * (0.92 + 0.16 * z()), q.spiegel);
          else if (q.art === "welle") G = welleNeu(z, q, t0, st.f, st);
          else G = ketteNeu(z, t0, q.v * st.f);
          neu.push(G);
          st.naechste[i] += (q.takt / st.f) * (0.88 + 0.24 * z());
        }
      });
      neu.sort((a, b) => a.t0 - b.t0);
      return neu;
    }

    function stueckBauen(st) {
      const von = st.bis, bis = von + STUECK;
      const g = GITTER[st.k];
      const n = g.c.length;
      const neu = zuTun(st, bis);
      const alt = st.G.filter((G) => G.t1 > von - 4);
      const steps = Math.round(STUECK / SCHRITT);
      for (;;) {
        let da = st.menge ? st.menge.slice() : new Uint8Array(n).fill(1);
        const liste = alt.concat(neu);
        let eng = -1;
        for (let s = 1; s <= steps && eng < 0; s += 1) {
          const t = von + s * SCHRITT;
          const aktiv = liste.filter((G) => t >= G.t0 && t <= G.t1);
          const a = achse(st, t);
          const nb = abbildungen(st.k, a, mm);
          const nach = new Uint8Array(n);
          let zahl = 0;
          for (let c = 0; c < n; c += 1) {
            const C = g.c[c];
            // Von einem Nachbarn aus erreichbar?
            let er = 0;
            for (let di = -1; di <= 1 && !er; di += 1) {
              const i2 = C.i + di;
              if (i2 < 0 || i2 >= g.nr) continue;
              for (let dj = -1; dj <= 1; dj += 1) {
                const j2 = C.j + dj;
                if (j2 < 0 || j2 >= g.na) continue;
                if (da[i2 * g.na + j2]) { er = 1; break; }
              }
            }
            if (!er) continue;
            if (aktiv.length) {
              const x = C.r * cosinus(a + C.u), y = C.r * sinus(a + C.u);
              for (let j = 0; j < nb && er; j += 1) {
                const X = mm[j * 4] * x + mm[j * 4 + 1] * y, Y = mm[j * 4 + 2] * x + mm[j * 4 + 3] * y;
                for (const G of aktiv) if (abstand(G, t, X, Y) < K.TREFF + LUFT) { er = 0; break; }
              }
            }
            if (er) { nach[c] = 1; zahl += 1; }
          }
          if (zahl < 2) { eng = t; break; }
          da = nach;
        }
        if (eng < 0) { st.menge = da; break; }
        // Die letzte Scherbe, die vor der Enge kam, fällt weg.
        let raus = -1;
        for (let i = 0; i < neu.length; i += 1) if (neu[i].t0 <= eng) raus = i;
        if (raus < 0) { st.menge = null; break; }
        neu.splice(raus, 1);
        st.weg += 1;
      }
      st.G = alt.concat(neu);
      st.bis = bis;
    }

    // -------------------------------------------------------------------------
    // Die Welt und ein Lauf
    // -------------------------------------------------------------------------
    function neueWelt(zahl) {
      return { saat: Math.floor(zahl() * 4294967296) >>> 0 };
    }

    function neuerLauf(W) {
      const st = stufeNeu(W, 1);
      stueckBauen(st);
      return {
        W, n: 1, st, naechste: null, alt: null, altT: 0, lage: "lauf",
        x: K.START_X, y: K.START_Y,
        t: 0,               // die Zeit der Stufe (ms) – während der Verwandlung negativ
        i: 0,               // der wievielte Stein der Stufe gerade leuchtet
        seit: 0,            // wie lange er schon da ist (ms)
        licht: st.licht,    // wie lange das Licht noch reicht (ms)
        punkte: 0, steine: 0, steinPunkte: 0, geschafft: 0,
        ms: 0, tick: 0, grund: "", wer: 0, G: null, wo: { x: 0, y: 0 },
        ereignis: [],
      };
    }

    const wert = (S) => Math.max(K.WERT_MIN, Math.ceil(K.WERT - (K.WERT - K.WERT_MIN) * (S.seit / S.st.glanz)));

    function imRund(x, y) {
      const d2 = x * x + y * y;
      if (d2 <= K.RP * K.RP) return { x: Math.round(x), y: Math.round(y) };
      const f = K.RP / Math.sqrt(d2);
      return { x: Math.round(x * f), y: Math.round(y * f) };
    }

    // Zum Ziel hin, höchstens weit.
    function zug(x, y, zx, zy, weit = K.V) {
      const d2 = zx * zx + zy * zy;
      if (d2 > K.RP * K.RP) { const f = K.RP / Math.sqrt(d2); zx *= f; zy *= f; }
      const dx = zx - x, dy = zy - y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d <= weit) return { x: zx, y: zy };
      return { x: x + (dx / d) * weit, y: y + (dy / d) * weit };
    }

    const grundVon = (G) => (G.art === "splitter" && G.spiegel ? "spiegel" : G.art === "zeiger" && !G.innen ? "aussen" : G.art);

    function ende(S, grund, G, wer, x, y) {
      S.lage = "aus";
      S.grund = grund;
      S.G = G;
      S.wer = wer;
      S.wo = { x, y };
      S.ereignis.push({ art: "aus", grund, wer, x, y });
    }

    function stein(S, j, x, y) {
      const Q = S.st.steine[S.i];
      const p = wert(S);
      S.punkte += p;
      S.steinPunkte += p;
      S.steine += 1;
      S.i += 1;
      S.seit = 0;
      S.licht = S.st.licht;
      S.ereignis.push({ art: "stein", x: Q.x, y: Q.y, punkte: p, wer: j, i: S.i, von: S.st.steine.length, bx: x, by: y });
      if (S.i < S.st.steine.length) return;
      S.geschafft += 1;
      S.punkte += K.BONUS;
      S.ereignis.push({ art: "klack", n: S.n + 1, punkte: K.BONUS });
      S.alt = S.st;
      S.altT = S.t;
      S.n += 1;
      S.st = S.naechste && S.naechste.n === S.n ? S.naechste : stufeNeu(S.W, S.n);
      S.naechste = null;
      S.i = 0;
      S.t = -K.KLACK * K.TAKT_MS;
      S.licht = S.st.licht;
      S.lage = "klack";
    }

    // Vorarbeiten in ruhigen Bildern: das nächste Stück dieser Stufe, dann
    // der Anfang der nächsten. Was dabei herauskommt, hängt nicht davon ab,
    // wann es gerechnet wird.
    function vorarbeiten(S) {
      if (S.lage === "aus") return false;
      if (S.st.bis * 1000 - S.t < 3500) { stueckBauen(S.st); return true; }
      if (!S.naechste) { S.naechste = stufeNeu(S.W, S.n + 1); return true; }
      if (!S.naechste.bis) { stueckBauen(S.naechste); return true; }
      return false;
    }

    // Ein Schritt (33 ms). ziel: wohin die Perle will. soll (nur beim
    // Zuschauen): wie viele Steine nach diesem Schritt geholt sind und ob
    // Schluss ist – beides steht in der Aufzeichnung.
    function schritt(S, ziel, soll = null) {
      S.ereignis.length = 0;
      if (S.lage === "aus") return S;
      S.tick += 1;
      S.ms += K.TAKT_MS;
      const x0 = S.x, y0 = S.y;
      if (ziel) {
        const p = zug(x0, y0, ziel.x, ziel.y);
        const q = imRund(p.x, p.y);
        S.x = q.x; S.y = q.y;
      }
      const von = S.t;
      S.t += K.TAKT_MS;
      if (S.lage === "klack") {
        while (S.st.bis * 1000 < S.t + 1500) stueckBauen(S.st);
        if (S.t >= 0) { S.lage = "lauf"; S.t = 0; S.seit = 0; S.ereignis.push({ art: "stufe", n: S.n }); }
        return S;
      }
      while (S.st.bis * 1000 < S.t + 1500) stueckBauen(S.st);
      S.seit += K.TAKT_MS;
      S.licht -= K.TAKT_MS;
      const st = S.st;
      for (let u = 1; u <= K.UNTER; u += 1) {
        const f = u / K.UNTER;
        const x = x0 + (S.x - x0) * f, y = y0 + (S.y - y0) * f;
        const t = (von + K.TAKT_MS * f) / 1000;
        const nb = abbildungen(st.k, achse(st, t));
        // Ein Stein? Jedes Bild darf ihn holen.
        if (!soll || soll.steine > S.steine) {
          const Q = st.steine[S.i];
          for (let j = 0; j < nb; j += 1) {
            const X = M[j * 4] * x + M[j * 4 + 1] * y, Y = M[j * 4 + 2] * x + M[j * 4 + 3] * y;
            if ((X - Q.x) * (X - Q.x) + (Y - Q.y) * (Y - Q.y) <= K.GRIFF * K.GRIFF) { stein(S, j, X, Y); break; }
          }
          if (S.lage !== "lauf") return S;
        }
        // Eine Scherbe? Kein Bild darf sie berühren.
        if (soll) continue;
        for (let g = 0; g < st.G.length; g += 1) {
          const G = st.G[g];
          if (t < G.t0 || t > G.t1) continue;
          for (let j = 0; j < nb; j += 1) {
            const X = M[j * 4] * x + M[j * 4 + 1] * y, Y = M[j * 4 + 2] * x + M[j * 4 + 3] * y;
            if (abstand(G, t, X, Y) < K.TREFF) { ende(S, grundVon(G), G, j, X, Y); return S; }
          }
        }
      }
      if (soll) {
        // Fehlt ein Stein (eine sehr lange, verdichtete Aufzeichnung), kommt er jetzt.
        if (soll.steine > S.steine) { const Q = st.steine[S.i]; stein(S, 0, Q.x, Q.y); return S; }
        if (soll.aus) {
          const w = naechste(S);
          if (S.licht <= 0 || !w.G || w.d > 30) ende(S, "dunkel", null, 0, S.x, S.y);
          else ende(S, grundVon(w.G), w.G, w.j, w.x, w.y);
        }
        return S;
      }
      if (S.licht <= 0) ende(S, "dunkel", null, 0, S.x, S.y);
      return S;
    }

    // Welche Gefahr welchem Bild gerade am nächsten ist.
    function naechste(S, x = S.x, y = S.y, tms = S.t) {
      const t = tms / 1000;
      const nb = abbildungen(S.st.k, achse(S.st, t));
      const w = { G: null, d: 1e9, j: 0, x, y };
      for (const G of S.st.G) {
        if (t < G.t0 || t > G.t1) continue;
        for (let j = 0; j < nb; j += 1) {
          const X = M[j * 4] * x + M[j * 4 + 1] * y, Y = M[j * 4 + 2] * x + M[j * 4 + 3] * y;
          const d = abstand(G, t, X, Y) - K.TREFF;
          if (d < w.d) { w.d = d; w.G = G; w.j = j; w.x = X; w.y = Y; }
        }
      }
      return w;
    }

    // Die Aufzeichnung: a, b, wo die Perle ist; c: geholte Steine mal 2, dazu
    // 1, wenn Schluss ist.
    const lageC = (S) => S.steine * 2 + (S.lage === "aus" ? 1 : 0);
    const nachspielen = (S, o) => schritt(S, { x: Math.round(o.a), y: Math.round(o.b) }, { steine: Math.round(o.c) >> 1, aus: (Math.round(o.c) & 1) === 1 });

    return {
      K, STUFEN, FOLGE, STUECK, sinus, cosinus, wuerfel, plan, tempo, licht, glanz, achse, abbildungen, abstand, naechste, pendelWinkel, kettenPunkt,
      neueWelt, stufeNeu, stueckBauen, neuerLauf, schritt, nachspielen, vorarbeiten, lageC, wert, zug, imRund,
    };
  }
  // --- Kern: Ende ---
