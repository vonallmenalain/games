/*
 * kaleidoskop.js – Kaleidoskop.
 * ---------------------------------------------------------------------------
 * Der Blick durch ein altes Messingrohr auf buntes, von hinten beleuchtetes
 * Glas. Darin leuchtet eine Perle – und mit ihr jedes ihrer Spiegelbilder,
 * genau gespiegelt an den Achsen des Kaleidoskops: erst eines, dann drei,
 * fünf, sieben. Jede Perle darf Edelsteine holen, keine darf eine Scherbe
 * berühren. Die Scherben aber kommen einzeln, quer durchs ganze Rund: Man
 * hat alle Sektoren zugleich im Blick und faltet sie im Kopf in den eigenen.
 *
 * Sind die Steine einer Stufe geholt, dreht sich das Rohr mit einem Klack:
 * Das Glas fällt in ein neues Muster, neue Farben, oft mehr Spiegel, und
 * eine neue Gefahr kommt dazu – immer zuerst allein (STUFEN im Kern).
 *
 * Punkte: Ein Stein zählt 10, wenn er sofort geholt wird, und fällt bis auf
 * 2 (der Ring um ihn), jede geschaffte Stufe 10 dazu. Wer lange keinen Stein
 * holt, dem geht das Licht hinter dem Glas aus.
 *
 * Steuerung: Der Finger liegt irgendwo (am besten unter dem Rund, er
 * verdeckt nichts) und zieht die Perle mit – relativ und ohne Verzögerung:
 * Im Bild steht sie immer schon dort, wo der Finger ist; der Kern liest sie
 * alle 33 ms genau so. Die Maus führt sie direkt, Pfeile und WASD gehen auch.
 *
 * Gerechnet wird in festen Schritten von 33 ms, im Takt der Aufzeichnung
 * (geist.js): a, b, wo die Perle ist (Einheiten), c geholte Steine mal 2,
 * dazu 1 nach dem Ende. Steine und Scherben kommen aus der Saat (zufall.js)
 * und der Zeit der Stufe. Beim Zuschauen rechnet der Kern aus beidem
 * denselben Lauf Schritt für Schritt noch einmal.
 *
 * Das Bild liegt in drei Leinwänden übereinander: hinten das Glas – ein
 * kleiner Shader (WebGL), der je Bildpunkt in den Sektor faltet und dort
 * vorgemaltes Glas liest; die Grafikkarte macht das auch auf dem Handy
 * nebenbei –, darüber der Messingring (einmal gemalt), zuvorderst Perlen,
 * Steine und Scherben (2D, nur kleine Bilder). Ohne WebGL steht hinten ein
 * gemaltes Muster, das sich als Ganzes dreht.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "kaleidoskop") return;

  const host = document.querySelector("#kal-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur die Welt – wo Steine liegen, wann welche Scherbe kommt.
  // Glitzer und das Muster im Glas nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("kaleidoscope") || {
    fest: false, neu() {}, zahl: Math.random,
  };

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

  // --- Pilot: Anfang ---
  // Der eingebaute Pilot: Er kennt nur, was schon gemeldet ist, probiert
  // alle paar Schritte viele Wege durch und nimmt den, auf dem kein Bild
  // etwas berührt und ein Bild dem Stein am nächsten kommt. Mit Verzug,
  // Streuung und wenigen Bildern im Blick spielt er wie ein Mensch – für die
  // Prüfung und die Vorführung.
  function pilotBauen(kern) {
    const K = kern.K;
    const N = 20;
    const RX = [], RY = [];
    for (let i = 0; i < N; i += 1) { RX.push(Math.cos((i * 2 * Math.PI) / N)); RY.push(Math.sin((i * 2 * Math.PI) / N)); }
    const m = new Float64Array(32);

    function pilotNeu(o = {}) {
      const z = kern.wuerfel(o.saat ?? 7);
      return {
        v: o.v ?? 30,             // Einheiten je Schritt (30: gut 3 Halbmesser je Sekunde)
        sicht: o.sicht ?? 26,     // so viele Schritte voraus
        takt: o.takt ?? 2,        // so oft wird neu entschieden
        luft: o.luft ?? 16,       // so viel Abstand will er
        verzug: o.verzug ?? 0,    // so viele ms alt ist, was er von der Welt weiss
        lesen: o.lesen ?? 0,      // so lange braucht er am Anfang einer Stufe
        denken: o.denken ?? 0,    // und bei jedem Stein, bis er weiss, welches Bild ihn holt
        streu: o.streu ?? 0,      // zittert (Einheiten)
        blick: o.blick ?? 8,      // so viele Bilder behält er zugleich im Auge
        nah: o.nah ?? 70,         // so nah (Einheiten) übersieht er nichts mehr
        dreher: o.dreher ?? 0,    // so oft bewegt er sich zuerst verkehrt herum
        z, seit: 99, dx: 0, dy: 0, zx: 0, zy: 0, nx: 0, ny: 0, uebersehen: new Map(), falsch: 0, stein: -1, wahl: 0,
      };
    }

    // Übersieht er diese Gefahr bei diesem Bild? Je mehr Bilder über das
    // hinaus, was er im Auge behält, desto eher; nach einer Weile schaut er
    // wieder hin, und was ganz nah ist, sieht er immer.
    function sieht(P, S, G, j, nb) {
      if (nb <= P.blick) return true;
      const key = `${G.t0}|${G.art}|${j}`;
      let e = P.uebersehen.get(key);
      if (!e || S.ms > e.bis) {
        const X = m[j * 4] * S.x + m[j * 4 + 1] * S.y, Y = m[j * 4 + 2] * S.x + m[j * 4 + 3] * S.y;
        const nah = kern.abstand(G, (S.t - P.verzug) / 1000, X, Y) < P.nah;
        e = { da: nah || P.z() < P.blick / nb, bis: S.ms + 250 + P.z() * 250 };
        P.uebersehen.set(key, e);
        if (P.uebersehen.size > 400) P.uebersehen.clear();
      }
      return e.da;
    }

    function ziel(S, P) {
      P.seit += 1;
      if (P.seit >= P.takt || !P.gewaehlt) { P.seit = 0; entscheiden(S, P); }
      let x = P.zx, y = P.zy;
      if (P.streu) {
        P.nx += (P.z() * 2 - 1) * P.streu * 0.6 - P.nx * 0.18;
        P.ny += (P.z() * 2 - 1) * P.streu * 0.6 - P.ny * 0.18;
      }
      // Höchstens v weit je Schritt, sanft hin.
      const dx = x + P.nx - S.x, dy = y + P.ny - S.y;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d <= P.v) return { x: S.x + dx, y: S.y + dy };
      return { x: S.x + (dx / d) * P.v, y: S.y + (dy / d) * P.v };
    }

    function entscheiden(S, P) {
      P.gewaehlt = true;
      const st = S.st;
      const t0 = S.t / 1000;
      const V = P.v;
      if (S.lage !== "lauf") { P.zx = S.x; P.zy = S.y; return; }
      const nb = kern.abbildungen(st.k, kern.achse(st, t0), m);
      // Wohin: das Bild, das dem Stein am nächsten ist – in eigenen Schritten.
      const Q = st.steine[S.i];
      const key = S.n * 100 + S.i;
      if (P.stein !== key) {
        P.stein = key;
        P.steinAb = S.ms + P.verzug + (S.i === 0 ? P.lesen : P.denken) * (0.7 + 0.6 * P.z());
        P.falsch = P.z() < P.dreher && nb > 1 ? S.ms + P.verzug + 260 : 0;
        P.wahl = P.blick >= nb ? nb : Math.max(1, P.blick);
      }
      let gx = S.x, gy = S.y, best = 1e9;
      if (S.ms >= P.steinAb) {
        for (let j = 0; j < P.wahl; j += 1) {
          // Die Umkehrung einer Drehspiegelung ist ihre Transponierte.
          const X = m[j * 4] * Q.x + m[j * 4 + 2] * Q.y, Y = m[j * 4 + 1] * Q.x + m[j * 4 + 3] * Q.y;
          const d = (X - S.x) * (X - S.x) + (Y - S.y) * (Y - S.y);
          if (d < best) { best = d; gx = X; gy = Y; }
        }
        if (P.falsch > S.ms) { gx = 2 * S.x - gx; gy = 2 * S.y - gy; }
      }
      const wissen = t0 - P.verzug / 1000;
      const G = [];
      for (const g of st.G) if (g.t1 > t0 && g.an <= wissen && g.t0 < t0 + P.sicht * 0.033) G.push(g);
      let bestNote = -1e18;
      const probe = (dx, dy, weit, zielGerade) => {
        let x = S.x, y = S.y, frei = 1e9, an = 0;
        const nah = Math.max(2, Math.floor(P.sicht / 2.4));
        for (let s = 1; s <= P.sicht; s += 1) {
          if (zielGerade || s > weit) {
            const ex = gx - x, ey = gy - y, e = Math.sqrt(ex * ex + ey * ey);
            if (dx === null || !zielGerade) { /* wartet dort, wo er ist */ if (zielGerade) { if (e > V) { x += (ex / e) * V; y += (ey / e) * V; } else { x = gx; y = gy; } } } else if (e > V) { x += (ex / e) * V; y += (ey / e) * V; } else { x = gx; y = gy; }
          } else { x += dx * V; y += dy * V; }
          const r2 = x * x + y * y;
          if (r2 > K.RP * K.RP) { const f = K.RP / Math.sqrt(r2); x *= f; y *= f; }
          if (!an && (x - gx) * (x - gx) + (y - gy) * (y - gy) < K.GRIFF * K.GRIFF * 0.7) an = s;
          if (s > 3 && s % 2 && s > nah) continue;
          const t = t0 + s * 0.033;
          const n2 = st.dreh ? kern.abbildungen(st.k, kern.achse(st, t), m) : nb;
          for (const g of G) {
            for (let j = 0; j < n2; j += 1) {
              if (!sieht(P, S, g, j, n2)) continue;
              const X = m[j * 4] * x + m[j * 4 + 1] * y, Y = m[j * 4 + 2] * x + m[j * 4 + 3] * y;
              const d = kern.abstand(g, t, X, Y) - K.TREFF - P.luft * Math.min(1, 0.4 + s / 10);
              if (d < 0) { const n = 400 - s * 10 - d * 4; frei = Math.min(frei, -n); }
            }
          }
          if (an && s >= an + 3) break;
        }
        if (st.dreh) kern.abbildungen(st.k, kern.achse(st, t0), m);
        const rest = Math.sqrt((x - gx) * (x - gx) + (y - gy) * (y - gy));
        return (frei < 0 ? frei * 100 : 0) - (an ? an * 4 - 400 : rest) - (Math.sqrt(x * x + y * y) > 0.8 * K.R ? 12 : 0);
      };
      const nimm = (note, zx, zy) => { if (note > bestNote) { bestNote = note; P.zx = zx; P.zy = zy; } };
      nimm(probe(0, 0, 0, true) + 3, gx, gy);
      nimm(probe(0, 0, P.sicht, false) + 1, S.x, S.y);
      for (const weit of [3, 7, 12]) for (let i = 0; i < N; i += 1) nimm(probe(RX[i], RY[i], weit, weit < 12), S.x + RX[i] * V * Math.max(P.takt, 2), S.y + RY[i] * V * Math.max(P.takt, 2));
    }

    return { pilotNeu, ziel };
  }
  // --- Pilot: Ende ---

  const kern = kernBauen();
  const K = kern.K;
  const pilot = pilotBauen(kern);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const sanft = (u) => { const v = clamp(u, 0, 1); return v * v * (3 - 2 * v); };
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const ENDE_MS = 1250;           // so lange sieht man das Glas springen, bevor die Tafel kommt
  const FINGER = 1.2;             // so viel weiter als der Finger geht die Perle
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.kaleidoskop", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  // Die Gläser: je Stufe fünf Farben (dunkel, drei kräftige, hell), wie gross
  // die Scherben im Muster sind (gross), wie viel Zierat darüberliegt (zier)
  // und die Farbe der Spiegelbilder (bild).
  // f: fünf Farben, von tief bis blass; gross: wie fein das Glas ist; zier:
  // wie viel darin liegt; bild: die Farbe der Spiegelbilder; still: wie viel
  // Licht im Spiel dahinter bleibt (warmes Glas weniger, die Scherben sind rot).
  const GLAS = [
    { name: "Tiefsee", f: ["#032d55", "#0085ad", "#1fd6c2", "#3750dd", "#c6fff5"], gross: 0.6, zier: 0.9, bild: "#b8fff4" },
    { name: "Kirchenfenster", f: ["#10248a", "#d0142c", "#ffb703", "#1f6bff", "#fff3cf"], gross: 0.62, zier: 0.75, bild: "#bcd6ff", still: 0.85 },
    { name: "Rosen", f: ["#5a0b46", "#ea2077", "#ff86b2", "#8f35e0", "#ffe6f2"], gross: 0.66, zier: 1, bild: "#ffd0e6", still: 0.75 },
    { name: "Eis", f: ["#0d2f74", "#3fb0f0", "#b4e8ff", "#7a6cf0", "#ffffff"], gross: 0.8, zier: 0.35, bild: "#d8f1ff" },
    { name: "Jade", f: ["#0b4030", "#1d9e64", "#b8e05a", "#0c7c93", "#fbffd8"], gross: 0.76, zier: 0.9, bild: "#dcffc4" },
    { name: "Abendrot", f: ["#241a68", "#7a4bf0", "#ff6d9e", "#ffb35a", "#fff5e2"], gross: 0.64, zier: 0.7, bild: "#e3d2ff" },
    { name: "Pfau", f: ["#03464a", "#0fb59a", "#1e74ff", "#f0be3c", "#d9fff2"], gross: 0.72, zier: 1, bild: "#b6fff0" },
    { name: "Nordlicht", f: ["#0a2c50", "#15cf98", "#8df293", "#7d52ff", "#eafff6"], gross: 0.54, zier: 0.8, bild: "#c8ffdf" },
    { name: "Glut", f: ["#3d0a12", "#d8420a", "#ffa72e", "#7a1a5e", "#fff2bd"], gross: 0.7, zier: 0.55, bild: "#ffe0a8", still: 0.62 },
    { name: "Gold", f: ["#191426", "#c8920e", "#56508e", "#ffd766", "#ffffff"], gross: 0.6, zier: 1, bild: "#fff0bd", still: 0.75 },
    { name: "Herbst", f: ["#4a1c06", "#d9660c", "#ffc03a", "#6d2a4e", "#ffe9b8"], gross: 0.56, zier: 0.6, bild: "#ffd9ae", still: 0.7 },
    { name: "Regenbogen", f: ["#5b21d6", "#ff2d55", "#ffd60a", "#0fb8ff", "#eaffea"], gross: 0.58, zier: 0.85, bild: "#e6f0ff" },
  ];
  const glasVon = (n) => GLAS[(n - 1) % GLAS.length];

  // Was die neue Stufe bringt – steht bei der Verwandlung in der Mitte.
  const NEUES = {
    vier: "Vier Perlen", zeiger: "Der Zeiger dreht sich", sechs: "Sechs Perlen", pendel: "Das Pendel schwingt",
    welle: "Wellen – durch die Lücken", dreh: "Die Spiegel drehen sich", acht: "Acht Perlen, Spiegelscherben",
    kette: "Scherbenketten", aussen: "Ein Zeiger vom Rand", schief: "Schiefe Wellen – eine Lücke passt allen", zwei: "Zwei Zeiger",
  };

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null,                // der Lauf des Kerns
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der die Runde endete
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    k: 1,                   // beim Zuschauen: wie weit zwischen zwei Schritten
    vor: { x: 0, y: 0, t: 0, n: 1 }, // der Schritt zuvor
    ox: 0, oy: 0,           // wo die Perle im Bild ist (Einheiten)
    ot: 0,                  // die Zeit der Stufe im Bild (ms)
    zx: 0, zy: 0,           // wohin die Hand sie will
    teile: [],              // Glitzer und Glassplitter
    wellen: [],             // Ringe
    zettel: [],             // «+8»
    ruck: 0,                // Rütteln (0 … 1)
    halt: 0,                // kurzes Einfrieren (s)
    neuling: true,
    beruehrung: false,
    autopilot: null,
    autopilotArt: {},
    knappTon: 0,
    schwung: 0,             // letzter Durchgang des Pendels (Klang)
  };

  let shell = null;
  let feld = null;
  let canvas = null;
  let g = null;
  let rahmen = null;        // die Leinwand mit dem Messingring
  let glas = null;          // das Glas (WebGL oder gemalt)
  let frame = null;
  let last = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;
  let klRaum = null;

  // Finger und Maus. Der Finger zieht relativ: Wo er aufsetzt, bleibt die
  // Perle, wo sie ist; am Rand bleibt sie stehen und kommt beim Umkehren
  // sofort zurück.
  const zeiger = { id: null, x: 0, y: 0, maus: false };
  const tasten = new Set();
  const tv = { x: 0, y: 0 };      // Schwung der Pfeiltasten (Einheiten je s)

  function clearStep() {
    if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; }
  }

  function stopLoop() {
    if (frame) { window.cancelAnimationFrame(frame); frame = null; }
  }

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map();
  function ton(id, o = {}, pause = 60) {
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }

  function kulisseAn() {
    kulisseAus();
    klRaum = klang()?.kulisse?.("kaleidoskop.raum", { laut: 0.34 }) || null;
    klRaum?.setze?.(0.35);
  }

  function kulisseAus() {
    klRaum?.stop();
    klRaum = null;
  }

  // Die Steine klingen eine Tonleiter hinauf, jede Stufe in ihrer Tonart.
  const LEITER = [0, 2, 4, 7, 9, 12, 14, 16];
  const GRUND = [69, 67, 72, 74, 65, 69, 71, 67, 72, 64, 69, 74];
  const note = (n, i) => GRUND[(n - 1) % GRUND.length] + LEITER[Math.min(LEITER.length - 1, i)];

  // ---------------------------------------------------------------------------
  // Glitzer, Splitter, Ringe, Zettel – in Einheiten des Runds. Die Liste ist
  // gedeckelt, tote Teile werden wiederverwendet.
  // ---------------------------------------------------------------------------
  const TEILE_MAX = 170;
  function teil(x, y, vx, vy, leben, r, farbe, art = 0) {
    let p = null;
    const T = state.teile;
    if (T.length < TEILE_MAX) { p = {}; T.push(p); } else {
      for (let i = 0; i < T.length; i += 1) if (T[i].t >= T[i].leben) { p = T[i]; break; }
      if (!p) p = T[(Math.random() * T.length) | 0];
    }
    p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.t = 0; p.leben = leben; p.r = r; p.farbe = farbe; p.art = art;
    p.w = Math.random() * TAU; p.vw = (Math.random() - 0.5) * 9;
  }
  function funken(x, y, n, farben, kraft = 1, art = 0) {
    for (let i = 0; i < n; i += 1) {
      const w = Math.random() * TAU, v = (50 + Math.random() * 230) * kraft;
      teil(x, y, Math.cos(w) * v, Math.sin(w) * v, 0.35 + Math.random() * 0.5, art ? 5 + Math.random() * 11 : 2 + Math.random() * 4, farben[i % farben.length], art);
    }
  }
  function ring(x, y, farbe, r1 = 90, dauer = 0.5, breit = 4) {
    if (state.wellen.length > 12) state.wellen.shift();
    state.wellen.push({ x, y, farbe, r1, dauer, breit, t: 0 });
  }
  function teileTakt(dt) {
    const T = state.teile;
    const zieh = 1 - Math.min(1, dt * 2.4);
    for (let i = 0; i < T.length; i += 1) {
      const p = T[i];
      if (p.t >= p.leben) continue;
      p.t += dt;
      p.vx *= zieh; p.vy *= zieh;
      if (p.art) p.vy -= 520 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.w += p.vw * dt;
    }
    const L = state.wellen;
    for (let i = L.length - 1; i >= 0; i -= 1) { L[i].t += dt; if (L[i].t >= L[i].dauer) L.splice(i, 1); }
    const Z = state.zettel;
    for (let i = Z.length - 1; i >= 0; i -= 1) { Z[i].t += dt; if (Z[i].t > 1.1) Z.splice(i, 1); }
    state.ruck = Math.max(0, state.ruck - dt * 2.6);
  }

  // ---------------------------------------------------------------------------
  // Was der Kern meldet – im Spiel und beim Zuschauen dasselbe
  // ---------------------------------------------------------------------------
  const STEIN = ["#5dffd0", "#d6fff2", "#ffffff", "#25d9a6"];
  const ROT = ["#ff3d55", "#ff8a96", "#ffffff", "#c40f2e"];

  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "stein") {
        ton("kaleidoskop.stein", { laut: 0.62, note: note(S.ereignis.length > 1 ? S.n - 1 : S.n, e.i - 1) }, 0);
        funken(e.x, e.y, 12, STEIN);
        ring(e.x, e.y, "120, 255, 214", 84, 0.45, 4);
        state.zettel.push({ x: e.x, y: e.y, t: 0, text: `+${e.punkte}` });
        glas?.puls(e.x, e.y);
        kids()?.vibrate?.(8);
      } else if (e.art === "klack") {
        klack(S);
      } else if (e.art === "stufe") {
        gemeldet.clear();
      } else if (e.art === "aus") schluss(e, state.phase === "zuschauen");
    }
  }

  // Die Verwandlung: Was da war, zerspringt zu Glitzer, das Rohr dreht sich.
  function klack(S) {
    ton("kaleidoskop.klack", { laut: 0.75 }, 0);
    ton("kaleidoskop.muster", { laut: 0.5, verzoegerung: 0.12 }, 0);
    ton("kaleidoskop.dreh", { laut: 0.5 }, 0);
    kids()?.vibrate?.([12, 40, 18]);
    const alt = S.alt;
    const t = S.altT / 1000;
    for (const G of alt.G) {
      if (t < G.t0 || t > G.t1) continue;
      gefahrOrte(G, t, (x, y) => funken(x, y, 5, ROT, 0.9, 1));
    }
    if (!ruhig()) state.ruck = 0.35;
    glas?.klack(S.alt, S.st);
  }

  // Die Runde ist aus: Eine Scherbe hat eine Perle getroffen – das Glas
  // springt, von jeder Perle aus, genau gespiegelt. Oder das Licht ging aus.
  function schluss(e, nurBild = false) {
    if (state.endet) return;
    state.endet = state.zeit || 1e-3;
    state.grund = e.grund;
    if (e.grund === "dunkel") {
      ton("kaleidoskop.dunkel", { laut: 0.6 }, 0);
    } else {
      ton("kaleidoskop.treffer", { laut: 0.95 }, 0);
      ton("kaleidoskop.schlag", { laut: 0.55 }, 0);
      risseBauen(e);
      if (!ruhig()) state.ruck = 1;
      state.halt = 0.07;
    }
    glas?.bruch(e);
    kids()?.vibrate?.([30, 40, 70]);
    if (nurBild) return;
    zeiger.id = null;
    tasten.clear();
    clearStep();
    stepTimer = window.setTimeout(finish, ENDE_MS);
  }

  // Klänge, die an der Zeit hängen: eine Scherbe meldet sich, das Pendel
  // geht durch, das Licht wird knapp.
  const gemeldet = new Set();
  function klangTakt() {
    const S = state.S;
    if (!S || state.endet || S.lage !== "lauf" || (state.phase !== "spiel" && state.phase !== "zuschauen")) return;
    const t = state.ot / 1000;
    for (const G of S.st.G) {
      if (G.takt === undefined && t >= G.an && t < G.t1 && !gemeldet.has(G)) {
        gemeldet.add(G);
        if (t - G.an < 0.3) {
          if (G.art === "splitter") ton("kaleidoskop.scherbe", { laut: 0.32, hoehe: 0.9 + Math.random() * 0.3 }, 90);
          else if (G.art === "welle") ton("kaleidoskop.welle", { laut: 0.5 }, 0);
          else if (G.art === "kette") ton("kaleidoskop.kette", { laut: 0.32 }, 0);
          else ton("kaleidoskop.zeiger", { laut: 0.4 }, 0);
        }
      }
      if (G.art === "pendel" && t > G.t0) {
        const h = Math.floor((2 * (t - G.t0)) / G.T + 0.5);
        if (h !== state.schwung) { state.schwung = h; ton("kaleidoskop.schwung", { laut: 0.3 }, 200); }
      }
    }
    if (S.licht < 3000) {
      const s = Math.ceil(S.licht / 750);
      if (s !== state.knappTon) { state.knappTon = s; ton("kaleidoskop.knapp", { laut: 0.3, hoehe: 1.3 - s * 0.08 }, 0); }
    } else state.knappTon = 0;
  }

  // ---------------------------------------------------------------------------
  // Wohin die Hand die Perle will
  // ---------------------------------------------------------------------------
  function handTakt(dt) {
    let x = 0, y = 0;
    for (const t of tasten) { if (t === "l") x -= 1; else if (t === "r") x += 1; else if (t === "o") y += 1; else y -= 1; }
    const l = Math.hypot(x, y) || 1;
    const f = Math.min(1, dt * 16);
    tv.x += ((x / l) * 560 - tv.x) * f;
    tv.y += ((y / l) * 560 - tv.y) * f;
    if (tasten.size || Math.abs(tv.x) + Math.abs(tv.y) > 12) zielSetzen(state.zx + tv.x * dt, state.zy + tv.y * dt);
  }

  function zielSetzen(x, y) {
    const d = Math.hypot(x, y);
    const f = d > K.RP ? K.RP / d : 1;
    state.zx = x * f; state.zy = y * f;
  }

  const hand = { x: 0, y: 0 };
  function zielLesen() {
    if (state.autopilot) {
      const z = pilot.ziel(state.S, state.autopilot);
      state.zx = z.x; state.zy = z.y;
    }
    hand.x = state.zx; hand.y = state.zy;
    return hand;
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function merkeVor(S) {
    const V = state.vor;
    V.x = S.x; V.y = S.y; V.t = S.t; V.n = S.n;
  }

  function nachSchritt(S) {
    ereignisse(S);
    if (S.punkte !== state.punkte) {
      state.punkte = S.punkte;
      shell.setCount(state.punkte);
    }
  }

  function spielTakt(dt) {
    const S = state.S;
    handTakt(dt);
    state.rest = Math.min(state.rest + dt * 1000, 400);
    while (state.rest >= K.TAKT_MS && S.lage !== "aus") {
      state.rest -= K.TAKT_MS;
      merkeVor(S);
      kern.schritt(S, zielLesen());
      gegner?.takt(S.punkte, { a: S.x, b: S.y, c: kern.lageC(S) });
      nachSchritt(S);
    }
    if (S.lage === "aus") { state.rest = 0; state.ox = S.x; state.oy = S.y; state.ot = S.t; return; }
    // Im Bild steht die Perle schon dort, wo der nächste Schritt sie liest.
    if (state.autopilot) {
      const f = state.rest / K.TAKT_MS;
      state.ox = state.vor.x + (S.x - state.vor.x) * f; state.oy = state.vor.y + (S.y - state.vor.y) * f;
      state.ot = S.t - (1 - f) * K.TAKT_MS;
      if (S.lage === "lauf" && state.ot < 0) state.ot = 0;
    } else {
      const p = kern.zug(S.x, S.y, state.zx, state.zy, (K.V * Math.max(4, state.rest)) / K.TAKT_MS);
      state.ox = p.x; state.oy = p.y;
      state.ot = S.t + state.rest;
      if (S.lage === "klack" && state.ot > 0) state.ot = 0;
    }
    // In ruhigen Bildern vorarbeiten: das nächste Stück der Stufe.
    if (dt < 0.03) kern.vorarbeiten(S);
  }

  function takt(dt) {
    if (state.halt > 0) { state.halt -= dt; dt *= 0.05; }
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Ist die Runde aus, hält die Aufzeichnung den letzten Ort fest: So sieht
    // man das Ende beim Zuschauen so lange wie damals, bevor die Tafel kommt.
    else if (state.phase === "spiel") {
      const S = state.S;
      S.ms += dt * 1000;
      gegner?.takt(state.punkte, { a: S.x, b: S.y, c: kern.lageC(S) });
    } else if (state.phase === "bereit") {
      // Vor dem Start wiegt sich die Perle ein wenig: Man sieht, dass das
      // Spiegelbild gespiegelt mitgeht.
      const w = ruhig() ? 0 : Math.min(1, state.zeit * 1.5) * 13;
      state.ox = state.S.x + w * Math.sin(state.zeit * 2.1); state.oy = state.S.y + w * 0.7 * Math.sin(state.zeit * 3.3);
    }
    teileTakt(dt);
    spurTakt(dt);
    glas?.takt(dt);
    klangTakt();
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const echt = (now - last) / 1000;
    const dt = clamp(echt, 0, 0.05);
    last = now;
    messen();
    takt(dt);
    zeichnen();
    glas?.guete(echt);
  }

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  // cx, cy: die Mitte des Runds (CSS-Pixel); s: CSS-Pixel je Einheit, m:
  // Bildpunkte je Einheit. Hoch und quer zeigen dasselbe Rund, nur grösser
  // oder kleiner; ringsum geht das Glas bis an den Rand des Bildes weiter.
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, pw: 0, ph: 0, s: 0.5, m: 0.5, cx: 0, cy: 0, hoch: true };
  const X = (x) => (view.cx + x * view.s) * view.dpr;
  const Y = (y) => (view.cy - y * view.s) * view.dpr;
  const weltVon = (px, py) => ({ x: (px - view.cx) / view.s, y: -(py - view.cy) / view.s });
  const RING_AUSSEN = 1.085;     // so weit reicht der Messingring (Halbmesser)

  function buildPlatz() {
    const platz = shell.el("div", "kal-platz");
    feld = shell.el("div", "kal-feld");
    const leinwand = (klasse) => {
      const c = document.createElement("canvas");
      c.className = klasse;
      c.setAttribute("aria-hidden", "true");
      return c;
    };
    // Das Glas bleibt über alle Runden dieselbe Leinwand (ein WebGL-Kontext
    // je Seite, nicht einer je Runde).
    if (glas?.zuLangsam) { glas.weg?.(); glas = glasGemalt(leinwand("kal-glas")); }
    if (!glas) glas = glasMitShader(leinwand("kal-glas")) || glasGemalt(leinwand("kal-glas"));
    rahmen = leinwand("kal-rahmen");
    canvas = leinwand("kal-canvas");
    feld.append(glas.canvas, rahmen, canvas);
    g = canvas.getContext("2d");
    platz.append(feld);
    return platz;
  }

  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth);
    const cssH = Math.max(80, feld.clientHeight);
    const dpr = shellApi.bildpunkte(cssW, cssH, 2);
    const frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return;
    view.cssW = cssW;
    view.cssH = cssH;
    view.dpr = dpr;
    view.frei = frei;
    view.pw = Math.round(cssW * dpr);
    view.ph = Math.round(cssH * dpr);
    const hoehe = cssH - frei;
    view.hoch = hoehe > cssW;
    const halb = Math.min(cssW / 2 - 3, hoehe / 2 - 6);
    view.s = Math.max(20, halb) / (K.R * RING_AUSSEN);
    view.m = view.s * dpr;
    view.cx = cssW / 2;
    // Hochkant liegt das Rund etwas über der Mitte: Darunter ist Platz für
    // den Finger.
    view.cy = frei + hoehe / 2 - (view.hoch ? Math.min(hoehe / 2 - halb - 6, (hoehe - 2 * halb) * 0.16) : 0);
    for (const c of [canvas, rahmen]) {
      if (c.width !== view.pw) c.width = view.pw;
      if (c.height !== view.ph) c.height = view.ph;
    }
    bilder.clear();
    rahmenMalen();
    vormalen();
    glas?.messen();
    promptSetzen();
  }

  // ---------------------------------------------------------------------------
  // Das Glas. Zwei Bilder werden einmal gemalt: Scherben (ein Mosaik aus
  // geschliffenem Glas) und Zierat (Glasperlen, Blätter, Drahtranken). Darin
  // stehen keine Farben, sondern Anteile: rot, grün, blau heisst, wie viel
  // von drei Farben der Stufe an dieser Stelle leuchtet. So trägt dasselbe
  // Bild jede Palette und bleibt auch verkleinert und verwischt richtig. Der
  // vierte Wert: bei den Scherben, welche es ist (für das Zerbrechen), beim
  // Zierat, ob dort etwas liegt. Beide sind nahtlos kachelbar.
  // ---------------------------------------------------------------------------
  const KACHEL = 1024;

  function malflaeche(gr) {
    const c = document.createElement("canvas");
    c.width = gr; c.height = gr;
    return c.getContext("2d", { willReadFrequently: true });
  }
  const g8 = (v) => Math.max(0, Math.min(255, Math.round(v)));
  // Ein Anteil-Tripel mal Helligkeit als Farbe.
  const anteil = (w, h, a = 1) => `rgba(${g8(w[0] * h)}, ${g8(w[1] * h)}, ${g8(w[2] * h)}, ${a})`;
  // Farbe und viertes Feld zusammen: Bildpunkte, wie WebGL sie will.
  function vereint(k, k4, gr) {
    const a = k.getImageData(0, 0, gr, gr), b = k4.getImageData(0, 0, gr, gr).data;
    for (let i = 0; i < b.length; i += 4) a.data[i + 3] = b[i];
    return a;
  }

  function scherbenMalen(gr = KACHEL) {
    const k = malflaeche(gr), k4 = malflaeche(gr);
    const z = kern.wuerfel(20261222);
    k.fillStyle = "#000";
    k.fillRect(0, 0, gr, gr);
    const N = 7, z0 = gr / N;
    const P = [];
    for (let j = 0; j < N; j += 1) for (let i = 0; i < N; i += 1) P.push({ x: (i + 0.1 + 0.8 * z()) * z0, y: (j + 0.1 + 0.8 * z()) * z0, i, j });
    const FARBEN = [[1, 0, 0], [0.9, 0.1, 0], [1, 0, 0.12], [0, 1, 0], [0.12, 0.9, 0], [0, 1, 0.1], [0, 0, 1], [0.35, 0, 0.75], [0.55, 0.55, 0.1]];
    // Voronoi: jede Zelle durch Abschneiden an den Mittelsenkrechten ihrer Nachbarn.
    const zellen = [];
    for (const p of P) {
      let poly = [[p.x - 2 * z0, p.y - 2 * z0], [p.x + 2 * z0, p.y - 2 * z0], [p.x + 2 * z0, p.y + 2 * z0], [p.x - 2 * z0, p.y + 2 * z0]];
      for (let dj = -2; dj <= 2; dj += 1) for (let di = -2; di <= 2; di += 1) {
        if (!di && !dj) continue;
        const ii = p.i + di, jj = p.j + dj;
        const q = P[((jj + N) % N) * N + ((ii + N) % N)];
        const qx = q.x + (ii < 0 ? -gr : ii >= N ? gr : 0), qy = q.y + (jj < 0 ? -gr : jj >= N ? gr : 0);
        const mx = (p.x + qx) / 2, my = (p.y + qy) / 2, nx = qx - p.x, ny = qy - p.y;
        const neu = [];
        for (let a = 0; a < poly.length; a += 1) {
          const A = poly[a], B = poly[(a + 1) % poly.length];
          const da = (A[0] - mx) * nx + (A[1] - my) * ny, db = (B[0] - mx) * nx + (B[1] - my) * ny;
          if (da <= 0) neu.push(A);
          if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const f = da / (da - db); neu.push([A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f]); }
        }
        poly = neu;
        if (!poly.length) break;
      }
      zellen.push({ p, poly, nr: 20 + Math.floor(z() * 230), farbe: FARBEN[Math.floor(z() * FARBEN.length)], hell: 80 + 130 * z(), w: z() * TAU, schliff: z(), fx: 0.36 * (z() - 0.5) * z0, fy: 0.36 * (z() - 0.5) * z0, saat: Math.floor(z() * 1e9) });
    }
    const weg = (kk, poly, ox, oy) => { kk.beginPath(); poly.forEach(([x, y], i) => (i ? kk.lineTo(x + ox, y + oy) : kk.moveTo(x + ox, y + oy))); kk.closePath(); };
    const ueberall = (Z, tu) => {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const [x, y] of Z.poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      for (const oy of [-gr, 0, gr]) for (const ox of [-gr, 0, gr]) if (x1 + ox > -12 && x0 + ox < gr + 12 && y1 + oy > -12 && y0 + oy < gr + 12) tu(ox, oy);
    };
    for (const Z of zellen) ueberall(Z, (ox, oy) => {
      weg(k4, Z.poly, ox, oy);
      k4.fillStyle = `rgb(${Z.nr}, ${Z.nr}, ${Z.nr})`;
      k4.fill();
      const cx = Z.p.x + Z.fx + ox, cy = Z.p.y + Z.fy + oy;
      const dx = Math.cos(Z.w) * z0 * 0.75, dy = Math.sin(Z.w) * z0 * 0.75;
      const lg = k.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
      lg.addColorStop(0, anteil(Z.farbe, Z.hell * 1.5));
      lg.addColorStop(1, anteil(Z.farbe, Z.hell * 0.3));
      k.save();
      weg(k, Z.poly, ox, oy);
      k.fillStyle = lg;
      k.fill();
      k.clip();
      const n = Z.poly.length;
      if (Z.schliff > 0.4) {
        // Geschliffen: Facetten von der Mitte zu den Kanten, jede anders hell.
        const t = Z.schliff > 0.72 ? 0 : 0.5;
        for (let a = 0; a < n; a += 1) {
          const A = Z.poly[a], B = Z.poly[(a + 1) % n];
          const w = Math.atan2((A[1] + B[1]) / 2 - Z.p.y, (A[0] + B[0]) / 2 - Z.p.x);
          k.beginPath();
          k.moveTo(A[0] + ox, A[1] + oy);
          k.lineTo(B[0] + ox, B[1] + oy);
          k.lineTo(cx + (B[0] + ox - cx) * t, cy + (B[1] + oy - cy) * t);
          k.lineTo(cx + (A[0] + ox - cx) * t, cy + (A[1] + oy - cy) * t);
          k.closePath();
          k.fillStyle = anteil(Z.farbe, Z.hell * (0.8 + 0.72 * Math.cos(w - Z.w)));
          k.fill();
        }
      } else {
        // Gegossen: Schlieren und ein paar Bläschen.
        const r = kern.wuerfel(Z.saat);
        for (let a = 0; a < 7; a += 1) {
          const x = Z.p.x + ox + (r() - 0.5) * z0 * 1.2, y = Z.p.y + oy + (r() - 0.5) * z0 * 1.2, rr = z0 * (0.14 + 0.4 * r());
          const rg = k.createRadialGradient(x, y, 0, x, y, rr);
          const h = Z.hell * (0.3 + 1.5 * r());
          rg.addColorStop(0, anteil(Z.farbe, h, 0.8)); rg.addColorStop(0.8, anteil(Z.farbe, h, 0.3)); rg.addColorStop(1, anteil(Z.farbe, h, 0));
          k.fillStyle = rg;
          k.fillRect(x - rr, y - rr, 2 * rr, 2 * rr);
        }
      }
      // Die Kante: angeschliffen, auf der Lichtseite hell, gegenüber dunkel.
      k.globalCompositeOperation = "lighter";
      for (let a = 0; a < n; a += 1) {
        const A = Z.poly[a], B = Z.poly[(a + 1) % n];
        const nx = (A[1] + B[1]) / 2 - Z.p.y, mx = (A[0] + B[0]) / 2 - Z.p.x;
        const l = Math.cos(Math.atan2(nx, mx) + 2.3);
        if (l <= 0) continue;
        k.beginPath(); k.moveTo(A[0] + ox, A[1] + oy); k.lineTo(B[0] + ox, B[1] + oy);
        k.lineWidth = gr * 0.021; k.strokeStyle = anteil([Z.farbe[0] * 0.7 + 0.12, Z.farbe[1] * 0.7 + 0.12, Z.farbe[2] * 0.7 + 0.2], 190 * l); k.stroke();
      }
      k.restore();
    });
    // Die Fugen.
    k.lineJoin = "round";
    for (const Z of zellen) ueberall(Z, (ox, oy) => {
      weg(k, Z.poly, ox, oy);
      k.strokeStyle = "rgba(0, 0, 0, 0.55)"; k.lineWidth = gr * 0.0095; k.stroke();
      k.strokeStyle = "#000"; k.lineWidth = gr * 0.0048; k.stroke();
    });
    return vereint(k, k4, gr);
  }

  function zieratMalen(gr = KACHEL) {
    const k = malflaeche(gr), k4 = malflaeche(gr);
    const z = kern.wuerfel(7719);
    for (const kk of [k, k4]) { kk.fillStyle = "#000"; kk.fillRect(0, 0, gr, gr); }
    const FARBEN = [[1, 0, 0], [1, 0, 0], [0, 0, 1], [0, 0, 1], [0.1, 1, 0]];
    const orte = [];
    for (let v = 0; v < 1500 && orte.length < 40; v += 1) {
      const r = gr * (orte.length < 9 ? 0.062 + 0.02 * z() : 0.012 + 0.032 * z());
      const x = z() * gr, y = z() * gr;
      let frei = true;
      for (const o of orte) {
        let dx = Math.abs(o.x - x), dy = Math.abs(o.y - y);
        dx = Math.min(dx, gr - dx); dy = Math.min(dy, gr - dy);
        if (dx * dx + dy * dy < (o.r + r) * (o.r + r) * 1.15) { frei = false; break; }
      }
      if (frei) orte.push({ x, y, r, art: orte.length < 9 ? orte.length % 3 : 3 + Math.floor(z() * 3), farbe: FARBEN[Math.floor(z() * FARBEN.length)], w: z() * TAU, n: 6 + Math.floor(z() * 5) });
    }
    const voll = (o, tu) => {
      for (const oy of [-gr, 0, gr]) for (const ox of [-gr, 0, gr]) {
        const x = o.x + ox, y = o.y + oy, rr = o.r * 2.4;
        if (x < -rr || x > gr + rr || y < -rr || y > gr + rr) continue;
        for (const kk of [k, k4]) { kk.save(); kk.translate(x, y); kk.rotate(o.w); }
        tu();
        for (const kk of [k, k4]) kk.restore();
      }
    };
    const decken = (weg, a = 1) => { k4.fillStyle = `rgba(255, 255, 255, ${a})`; weg(k4); k4.fill(); };
    // Drahtranken: eine Schnecke mit Perlchen, blass und fein. Gespiegelt
    // wird daraus Spitze.
    for (let i = 0; i < 22; i += 1) {
      const o = { x: z() * gr, y: z() * gr, r: gr * (0.05 + 0.055 * z()), w: z() * TAU };
      const s = z() < 0.5 ? 1 : -1, blau = z() < 0.35;
      voll(o, () => {
        const weg = (kk) => {
          kk.beginPath();
          for (let t = 0; t <= 60; t += 1) { const u = t / 60, w = s * u * 9.5, r = o.r * (1.9 - 1.75 * Math.pow(u, 0.55)); kk.lineTo(Math.cos(w) * r, Math.sin(w) * r); }
        };
        k.lineCap = "round"; k4.lineCap = "round";
        weg(k); k.lineWidth = gr * 0.0062; k.strokeStyle = blau ? "rgb(210, 0, 60)" : "rgb(20, 225, 40)"; k.stroke();
        weg(k4); k4.lineWidth = gr * 0.0062; k4.strokeStyle = "#fff"; k4.stroke();
        for (let t = 0; t < 5; t += 1) {
          const u = 0.02 + t * 0.09, w = s * u * 9.5, r = o.r * (1.9 - 1.75 * Math.pow(u, 0.55)) + gr * 0.009, x = Math.cos(w) * r, y = Math.sin(w) * r, q = gr * (0.0085 - t * 0.0009);
          for (const kk of [k, k4]) { kk.beginPath(); kk.arc(x, y, q, 0, TAU); }
          k.fillStyle = "rgb(60, 255, 60)"; k.fill(); k4.fillStyle = "#fff"; k4.fill();
        }
      });
    }
    for (const o of orte) voll(o, () => {
      const r = o.r, F = o.farbe;
      if (o.art === 0) {
        // Eine Butzenscheibe: dickes Glas, in Ringen gegossen.
        decken((kk) => { kk.beginPath(); kk.arc(0, 0, r, 0, TAU); });
        const rg = k.createRadialGradient(-r * 0.12, -r * 0.1, 0, 0, 0, r);
        for (const [t, h] of [[0, 250], [0.16, 120], [0.24, 190], [0.42, 70], [0.5, 150], [0.68, 55], [0.77, 135], [0.9, 60], [0.96, 235], [1, 60]]) rg.addColorStop(t, anteil(F, h));
        k.fillStyle = rg; k.beginPath(); k.arc(0, 0, r, 0, TAU); k.fill();
      } else if (o.art === 1) {
        // Eine Blüte aus geschliffenen Blättern.
        for (let i = 0; i < o.n; i += 1) {
          for (const kk of [k, k4]) { kk.save(); kk.rotate((i / o.n) * TAU); }
          const b = r * 1.9 / o.n;
          for (const s of [1, -1]) {
            const weg = (kk) => { kk.beginPath(); kk.moveTo(r * 0.14, 0); kk.quadraticCurveTo(r * 0.62, s * b * 1.5, r * 1.08, 0); kk.closePath(); };
            const lg = k.createLinearGradient(r * 0.1, 0, r * 1.08, 0);
            lg.addColorStop(0, anteil(F, s > 0 ? 60 : 30)); lg.addColorStop(1, anteil(F, s > 0 ? 255 : 130));
            weg(k); k.fillStyle = lg; k.fill(); decken(weg);
          }
          for (const kk of [k, k4]) kk.restore();
        }
        for (const kk of [k, k4]) { kk.beginPath(); kk.arc(0, 0, r * 0.17, 0, TAU); }
        k.fillStyle = "rgb(30, 255, 30)"; k.fill(); k4.fillStyle = "#fff"; k4.fill();
      } else if (o.art === 2) {
        // Ein Brillant.
        const n = 8, E = (rr, i) => [Math.cos((i / n) * TAU) * rr, Math.sin((i / n) * TAU) * rr];
        decken((kk) => { kk.beginPath(); for (let i = 0; i < n; i += 1) kk.lineTo(...E(r, i)); kk.closePath(); });
        for (let i = 0; i < n; i += 1) {
          const l = 0.5 + 0.5 * Math.cos((i / n) * TAU * 1 + 1);
          for (const [A, B, C, h] of [[E(r, i), E(r, i + 1), E(r * 0.55, i + 0.5), 40 + 200 * l], [E(r, i), E(r * 0.55, i + 0.5), E(r * 0.55, i - 0.5), 60 + 190 * (1 - l)], [E(r * 0.55, i - 0.5), E(r * 0.55, i + 0.5), [0, 0], 110 + 120 * ((i % 2) + l) / 2]]) {
            k.beginPath(); k.moveTo(...A); k.lineTo(...B); k.lineTo(...C); k.closePath(); k.fillStyle = anteil(F, h); k.fill(); k.strokeStyle = anteil(F, h); k.lineWidth = 0.7; k.stroke();
          }
        }
        k.strokeStyle = "rgba(40, 200, 40, 0.8)"; k.lineWidth = gr * 0.0025; k.beginPath(); for (let i = 0; i < n; i += 1) k.lineTo(...E(r, i)); k.closePath(); k.stroke();
      } else if (o.art === 3) {
        // Eine Glasperle.
        decken((kk) => { kk.beginPath(); kk.arc(0, 0, r, 0, TAU); });
        const rg = k.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.05, 0, 0, r);
        rg.addColorStop(0, "rgb(150, 255, 150)"); rg.addColorStop(0.2, anteil(F, 235)); rg.addColorStop(0.72, anteil(F, 70)); rg.addColorStop(0.93, anteil(F, 230)); rg.addColorStop(1, anteil(F, 90));
        k.fillStyle = rg; k.beginPath(); k.arc(0, 0, r, 0, TAU); k.fill();
      } else if (o.art === 4) {
        // Ein Blatt aus zwei Bögen.
        for (const s of [1, -1]) {
          const weg = (kk) => { kk.beginPath(); kk.moveTo(-r * 1.5, 0); kk.quadraticCurveTo(0, s * r * 1.05, r * 1.5, 0); kk.closePath(); };
          const lg = k.createLinearGradient(-r * 1.5, 0, r * 1.5, 0);
          lg.addColorStop(0, anteil(F, s > 0 ? 255 : 120)); lg.addColorStop(1, anteil(F, s > 0 ? 90 : 30));
          weg(k); k.fillStyle = lg; k.fill(); decken(weg);
        }
      } else {
        // Ein gedrehter Glasstab.
        const l = r * 1.7, b = r * 0.26;
        decken((kk) => { kk.beginPath(); kk.rect(-l, -b, 2 * l, 2 * b); });
        k.save(); k.beginPath(); k.rect(-l, -b, 2 * l, 2 * b); k.clip();
        for (let i = -1; i < 13; i += 1) {
          const x = -l + (i * 2 * l) / 12;
          k.beginPath(); k.moveTo(x, -b); k.lineTo(x + l / 6, -b); k.lineTo(x + l / 6 - b, b); k.lineTo(x - b, b); k.closePath();
          k.fillStyle = i % 2 ? anteil(F, 235) : "rgb(20, 150, 20)"; k.fill();
        }
        const lg = k.createLinearGradient(0, -b, 0, b);
        lg.addColorStop(0, "rgba(0, 0, 0, 0.6)"); lg.addColorStop(0.35, "rgba(0, 0, 0, 0)"); lg.addColorStop(1, "rgba(0, 0, 0, 0.75)");
        k.fillStyle = lg; k.fillRect(-l, -b, 2 * l, 2 * b);
        k.restore();
      }
    });
    return vereint(k, k4, gr);
  }

  // Eine Farbe als drei Zahlen 0 … 1.
  const zahlen = (hex) => [parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255];

  // Wie weit die Verwandlung ist (0 … 1; 1: vorbei). Hängt an der Zeit der
  // Stufe, also sieht sie beim Zuschauen genau gleich aus.
  function wandel() {
    const S = state.S;
    if (!S || !S.alt || state.ot >= 0) return 1;
    return clamp(1 + state.ot / (K.KLACK * K.TAKT_MS), 0, 1);
  }

  const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uT1, uT2;
uniform vec2 uMitte;
uniform float uRad;
uniform vec4 uAlt, uNeu;      // Sektor des Musters (Winkel), Winkel der ersten Achse, Grösse der Scherben, Zierat
uniform vec3 uA[5];
uniform vec3 uN[5];
uniform vec4 uDreh;           // Winkel des Glases, des Zierats; ihr Versatz
uniform vec4 uLicht;          // im Rund, aussen, Schärfe, Rot
uniform vec4 uFront;          // wo die Verwandlung gerade ist, wie hell; Bruch: wie weit
uniform vec4 uPerle;          // die Perle im Sektor der Spiegel, wie stark sie leuchtet, halber Winkel dieses Sektors
uniform vec4 uPuls;           // ein Stein: Ort im Sektor, Halbmesser, Stärke
const vec2 N30 = vec2(-0.5, 0.8660254);
vec2 sechseck(vec2 q) { q = abs(q); q -= 2.0 * max(0.0, dot(q, N30)) * N30; q.y = abs(q.y); return q; }
vec2 viereck(vec2 q) { q = abs(q); return q.y > q.x ? q.yx : q; }
void main() {
  vec2 p = (gl_FragCoord.xy - uMitte) / uRad;
  float r = length(p);
  float alt = step(uFront.x, r);
  vec4 A = mix(uNeu, uAlt, alt);
  float wp = atan(p.y, p.x) - A.y;
  float s = A.x;
  float w = mod(wp, 2.0 * s);
  w = s - abs(w - s);
  vec2 q = r * vec2(cos(w), sin(w));
  float rund = smoothstep(1.03, 1.0, r);
  // Ausserhalb des Rings stehen Spiegel im Dreieck: Das Muster wiederholt
  // sich in alle Richtungen, wie im Rohr eines echten Kaleidoskops.
  if (r > 1.0) {
    q = r * vec2(cos(wp), sin(wp));
    if (s > 0.5 && s < 0.6) {
      for (int i = 0; i < 4; i++) { q = sechseck(q); q.x = 0.66 - abs(q.x - 0.66); }
      q = sechseck(q);
    } else {
      for (int i = 0; i < 4; i++) { q = viereck(q); q.x = 0.72 - abs(q.x - 0.72); }
      q = viereck(q);
    }
    q *= 1.12;
  }
  float c1 = cos(uDreh.x), s1 = sin(uDreh.x), c2 = cos(uDreh.y), s2 = sin(uDreh.y);
  vec2 u1 = vec2(c1 * q.x - s1 * q.y, s1 * q.x + c1 * q.y) * A.z + uDreh.z + alt * 0.37;
  vec2 u2 = vec2(c2 * q.x - s2 * q.y, s2 * q.x + c2 * q.y) * A.z + uDreh.w - alt * 0.21;
  vec2 u3 = vec2(c2 * q.x + s2 * q.y, c2 * q.y - s2 * q.x) * A.z * 0.55 + uDreh.wz;
  float weich = rund * uLicht.z;
  vec4 a = texture2D(uT1, u1, weich);
  vec3 g = texture2D(uT1, u1, 5.0).rgb;
  vec4 b = texture2D(uT2, u2, weich);
  vec3 l = texture2D(uT1, u3, 3.0).rgb;
  vec3 f0 = mix(uN[0], uA[0], alt), f1 = mix(uN[1], uA[1], alt), f2 = mix(uN[2], uA[2], alt), f3 = mix(uN[3], uA[3], alt), f4 = mix(uN[4], uA[4], alt);
  // Das Licht dahinter wandert.
  float schein = dot(l, vec3(1.35));
  schein = 0.12 + 1.9 * schein * schein;
  // Tief in den Farben, hell in den Kanten: Glas, durch das Licht fällt.
  a.rgb *= 0.25 + 2.1 * a.rgb;
  b.rgb *= 0.3 + 1.5 * b.rgb;
  float glanz = max(a.r, max(a.g, a.b));
  vec3 c = (a.r * f1 + a.g * f3 + a.b * f2) * 1.45 * schein + glanz * glanz * glanz * 0.05 * schein * f4;
  vec3 d = (b.r * f2 + b.g * f4 + b.b * f1) * (0.35 + 0.95 * schein);
  c = mix(c, d, b.a * A.w);
  c += (g.r * f1 + g.g * f3 + g.b * f2) * 0.13 * schein + f0 * 0.018;
  float innen = uLicht.x * (0.42 + 0.75 * r * r);
  float aussen = uLicht.y * 1.9 * exp(-0.95 * (r - 0.8));
  float hell = mix(aussen, innen, rund);
  // Die Perlen leuchten durchs Glas – im Sektor der echten Spiegel gerechnet.
  float t = uPerle.w;
  w = mod(wp, 2.0 * t);
  w = t - abs(w - t);
  q = r * vec2(cos(w), sin(w));
  vec2 e = q - uPerle.xy;
  float ee = dot(e, e);
  hell += uPerle.z * exp(-ee * 42.0) * rund;
  float dd = length(q - uPuls.xy) - uPuls.z;
  hell += uPuls.w * exp(-dd * dd * 170.0);
  // Bricht das Glas, fällt Scherbe um Scherbe heraus, von der Perle aus.
  float los = a.a * 0.5 + clamp(sqrt(ee) * 0.45, 0.0, 0.5);
  float weg = smoothstep(los, los + 0.03, uFront.z) * step(0.001, uFront.z);
  hell += (1.0 - weg) * smoothstep(los - 0.1, los, uFront.z) * 1.2 * step(0.001, uFront.z);
  hell *= 1.0 - 0.97 * weg;
  c *= hell;
  // Die Front der Verwandlung: ein Reif aus Licht.
  float fr = (r - uFront.x) * 7.0;
  c += (0.3 * vec3(1.0, 0.86, 0.6) + 2.2 * c) * uFront.y * exp(-fr * fr);
  c.r += uLicht.w * 0.2 * exp(-ee * 9.0);
  // Licht rechnet geradeaus, das Auge nicht: Schultern, dann Wurzel.
  // Schultern auf der hellsten Farbe: So bleibt tiefes Rot tiefes Rot.
  float m = max(c.r, max(c.g, c.b)) + 0.0001;
  c *= mix((1.0 - exp(-1.5 * m)) / m, 1.0 / (0.7 + 0.8 * m), 0.35);
  c += 0.06 * max(0.0, m - 1.2);
  gl_FragColor = vec4(sqrt(c), 1.0);
}`;

  const wbild = { x: 0, y: 0 };
  // Ein Ort im Sektor (Einheit: Halbmesser) – so, wie der Shader faltet.
  function falte(x, y, k, a) {
    const r = Math.hypot(x, y) / K.R;
    const s = Math.PI / k;
    let w = Math.atan2(y, x) - a;
    w -= 2 * s * Math.floor(w / (2 * s));
    w = s - Math.abs(w - s);
    wbild.x = r * Math.cos(w); wbild.y = r * Math.sin(w);
    return wbild;
  }

  function glasMitShader(cv) {
    if (window.__kalOhneGL) return null;
    let gl = null;
    try {
      const o = { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false };
      gl = cv.getContext("webgl", o) || cv.getContext("experimental-webgl", o);
    } catch { gl = null; }
    if (!gl) return null;
    const u = {};
    let prog = null;
    function bauen() {
      const sh = (art, text) => {
        const x = gl.createShader(art);
        gl.shaderSource(x, text);
        gl.compileShader(x);
        if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(x) || "Shader");
        return x;
      };
      prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, "attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }"));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(prog) || "Programm");
      gl.useProgram(prog);
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const l = gl.getAttribLocation(prog, "p");
      gl.enableVertexAttribArray(l);
      gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
      for (const n of ["uT1", "uT2", "uMitte", "uRad", "uAlt", "uNeu", "uA", "uN", "uDreh", "uLicht", "uFront", "uPerle", "uPuls"]) u[n] = gl.getUniformLocation(prog, n);
      [scherbenMalen(), zieratMalen()].forEach((bildchen, i) => {
        const t = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bildchen);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      });
      gl.uniform1i(u.uT1, 0);
      gl.uniform1i(u.uT2, 1);
    }
    try { bauen(); } catch (err) { console.warn("Kaleidoskop: ohne Shader –", err.message); return null; }
    const G = glasZustand();
    const farbA = new Float32Array(15), farbN = new Float32Array(15);
    // Die Auflösung regelt sich selbst: Wird das Bild zäh, wird zuerst das
    // Glas gröber (es ist ohnehin weich), dann malt es nur jedes zweite oder
    // dritte Bild; reicht auch das nicht (keine Grafikkarte), kommt mit der
    // nächsten Runde das gemalte Glas (glasGemalt).
    const guete = { f: 1, mittel: 1 / 60, zaeh: 0, jedes: 1, n: 0, fest: 0 };
    let verloren = false;
    cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); verloren = true; });
    cv.addEventListener("webglcontextrestored", () => { if (api.zuLangsam) return; try { bauen(); verloren = false; api.messen(); } catch { /* bleibt dunkel */ } });
    const api = Object.assign(G, {
      canvas: cv, art: "webgl", stufe: guete, zuLangsam: false,
      weg() { verloren = true; gl.getExtension("WEBGL_lose_context")?.loseContext(); },
      messen() {
        const ziel = guete.fest || Math.max(0.5, Math.min(shellApi.geraetDpr?.() || 1, view.cssW * view.cssH > 700000 ? 1.15 : 1.6) * guete.f);
        const w = Math.max(2, Math.round(view.cssW * ziel)), h = Math.max(2, Math.round(view.cssH * ziel));
        if (cv.width !== w) cv.width = w;
        if (cv.height !== h) cv.height = h;
      },
      guete(sek) {
        if (!(sek > 0) || sek > 0.2 || document.hidden || guete.fest) return;
        guete.mittel += (sek - guete.mittel) * 0.08;
        guete.zaeh = guete.mittel > 0.0215 ? guete.zaeh + sek : 0;
        if (guete.zaeh < 0.6) return;
        guete.zaeh = 0; guete.mittel = 1 / 60;
        if (guete.f > 0.36) { guete.f *= 0.72; api.messen(); } else if (guete.jedes < 3) guete.jedes += 1; else api.zuLangsam = true;
      },
      zeichnen() {
        if (verloren || !state.S) return;
        guete.n += 1;
        if (guete.jedes > 1 && guete.n % guete.jedes && G.u >= 1) return;
        const z = cv.width / view.cssW;
        const S = state.S;
        const st = S.st, al = S.alt || st;
        gl.viewport(0, 0, cv.width, cv.height);
        gl.uniform2f(u.uMitte, (view.cx + G.rx) * z, (view.cssH - view.cy + G.ry) * z);
        gl.uniform1f(u.uRad, K.R * view.s * z);
        const gn = glasVon(st.n), ga = glasVon(al.n);
        const an = kern.achse(st, state.ot / 1000), aa = kern.achse(al, S.altT / 1000);
        gl.uniform4f(u.uNeu, musterSektor(st), an, gn.gross, gn.zier);
        gl.uniform4f(u.uAlt, musterSektor(al), aa, ga.gross, ga.zier);
        gn.f.forEach((h, i) => farbN.set(lichtVon(h), i * 3));
        ga.f.forEach((h, i) => farbA.set(lichtVon(h), i * 3));
        gl.uniform3fv(u.uN, farbN);
        gl.uniform3fv(u.uA, farbA);
        gl.uniform4f(u.uDreh, G.w1, G.w2, G.o1, G.o2);
        gl.uniform4f(u.uLicht, G.innen, G.aussen, G.weich, G.rot);
        gl.uniform4f(u.uFront, G.front, G.frontHell, G.bruchU, 0);
        const p = falte(state.ox, state.oy, st.k, an);
        gl.uniform4f(u.uPerle, p.x, p.y, G.schein, Math.PI / st.k);
        const q = falte(G.px, G.py, st.k, an);
        gl.uniform4f(u.uPuls, q.x, q.y, G.pr, G.ps);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      },
    });
    return api;
  }

  const zahlenMerk = new Map();
  function zahlenVon(hex) { let z = zahlenMerk.get(hex); if (!z) { z = zahlen(hex); zahlenMerk.set(hex, z); } return z; }

  // Dieselbe Farbe als Licht (für den Shader).
  const lichtMerk = new Map();
  function lichtVon(hex) { let z = lichtMerk.get(hex); if (!z) { z = zahlen(hex).map((v) => Math.pow(v, 2.1)); lichtMerk.set(hex, z); } return z; }

  // Wie oft sich das Muster im Rund spiegelt: mindestens so oft wie die
  // Perlen, und immer in denselben Achsen – bei einem oder zwei Spiegeln
  // aber öfter, sonst wäre es kein Kaleidoskop.
  const musterSektor = (st) => Math.PI / (st.k === 4 ? 8 : st.k === 3 ? 6 : st.n % 2 ? 6 : 8);

  // Was sich am Glas bewegt – für beide Arten gleich.
  function glasZustand() {
    const G = {
      u: 1, w1: 1.1, w2: 0.4, o1: 0.31, o2: 0.62, innen: 0.9, aussen: 1, weich: 0, front: 99, frontHell: 0, rot: 0, schein: 0.5,
      px: 0, py: 0, pr: 0, ps: 0, bruchU: 0, rx: 0, ry: 0, basis: 0, dreh: 0,
      setze() { G.u = 1; G.front = 99; G.frontHell = 0; G.bruchU = 0; G.rot = 0; G.ps = 0; G.basis += G.dreh; G.dreh = 0; },
      puls(x, y) { G.px = x; G.py = y; G.pr = 0; G.ps = 1.5; },
      klack() { G.basis += G.dreh; G.dreh = 0; },
      bruch(e) { G.bruchAb = state.zeit; G.bruchArt = e.grund; },
      takt(dt) {
        const S = state.S;
        const u = wandel();
        if (u >= 1 && G.u < 1) { G.basis += G.dreh; G.dreh = 0; }
        G.u = u;
        G.basis += dt * 0.045;
        // Das Rohr dreht sich mit Schwung und rastet ein (ein wenig zu weit
        // und zurück).
        if (u < 1) { const v = clamp(u / 0.72, 0, 1), c1 = 1.5, h = v - 1; G.dreh = (ruhig() ? 0.5 : 2.3) * (1 + (c1 + 1) * h * h * h + c1 * h * h); }
        G.w1 = G.basis + G.dreh;
        G.w2 = -G.basis * 0.7 - G.dreh * 0.8 + 0.4;
        G.o1 = 0.31 + 0.12 * Math.sin(state.zeit * 0.05 + G.basis * 0.3);
        G.o2 = 0.62 + 0.14 * Math.cos(state.zeit * 0.043 + G.basis * 0.4);
        G.front = u < 1 ? 3.1 * Math.pow(clamp((u - 0.08) / 0.62, 0, 1), 1.5) : 99;
        G.frontHell = u < 1 ? clamp(u * 12, 0, 1) * clamp((1 - u) * 5, 0, 1) : 0;
        // Wie hell das Glas im Rund ist: vor dem Start und bei der
        // Verwandlung voll, im Spiel gedämpft; geht das Licht aus, dunkler.
        const L = S ? clamp(S.licht / S.st.licht, 0, 1) : 1;
        let ziel = 0.18 * (glasVon(S?.st.n || 1).still || 1) * (0.3 + 0.7 * sanft(L * 2.4));
        if (state.phase === "bereit") ziel = 0.95;
        if (u < 1) ziel = 0.24 + 0.8 * sanft(u * 9) * sanft((1 - u) * 3);
        if (state.endet) ziel = state.grund === "dunkel" ? 0 : 0.42;
        G.innen += (ziel - G.innen) * Math.min(1, dt * (u < 1 ? 20 : 9));
        // Im Spiel steht das Glas im Rund leicht unscharf: Scharf ist nur, was zählt.
        const wz = state.phase === "bereit" || u < 1 ? 0 : 2.5;
        G.weich += (wz - G.weich) * Math.min(1, dt * 7);
        const az = state.endet && state.grund === "dunkel" ? 0.05 : state.phase === "bereit" || u < 1 ? 1 : 0.28 * (0.3 + 0.7 * sanft(L * 2.4));
        G.aussen += (az - G.aussen) * Math.min(1, dt * 4);
        const sz = state.phase === "ende" || state.endet ? 0 : 0.27;
        G.schein += (sz - G.schein) * Math.min(1, dt * 6);
        G.pr += dt * 1.5;
        G.ps = Math.max(0, G.ps - dt * 2.4);
        if (state.endet && state.grund !== "dunkel") {
          G.bruchU = clamp((state.zeit - state.endet - 0.1) / 0.95, 0, 1.1);
          G.rot = Math.max(0, 1 - (state.zeit - state.endet) * 1.4);
        }
        const a = state.ruck * state.ruck * 7;
        G.rx = a ? (Math.random() - 0.5) * a : 0; G.ry = a ? (Math.random() - 0.5) * a : 0;
      },
    };
    return G;
  }

  // Ohne WebGL: Das Muster wird je Stufe einmal gemalt (ein Sektor, dann
  // gespiegelt) und als Ganzes gedreht und überblendet – das macht der
  // Browser, nicht die Leinwand.
  function glasGemalt(cv) {
    const G = glasZustand();
    const k = cv.getContext("2d");
    let gemalt = "";
    let kachel = null;
    let anteile = null;
    function kachelMalen(farben) {
      const gr = 512;
      anteile ||= { a: scherbenMalen(gr), e: zieratMalen(gr).data };
      const s0 = anteile.a.data, e = anteile.e, aus = k.createImageData(gr, gr), D = aus.data;
      const F = farben.f.map((h) => zahlen(h).map((v) => Math.pow(v, 2.1)));
      for (let i = 0; i < D.length; i += 4) {
        const m = (e[i + 3] / 255) * farben.zier;
        const q = (w, u, x) => { const y = w / 255; return y * (u + x * y); };
        const a0 = q(s0[i], 0.25, 2.1), a1 = q(s0[i + 1], 0.25, 2.1), a2 = q(s0[i + 2], 0.25, 2.1), b0 = q(e[i], 0.3, 1.5), b1 = q(e[i + 1], 0.3, 1.5), b2 = q(e[i + 2], 0.3, 1.5);
        for (let j = 0; j < 3; j += 1) {
          const c = (a0 * F[1][j] + a1 * F[3][j] + a2 * F[2][j]) * 1.7, z = b0 * F[2][j] + b1 * F[4][j] + b2 * F[1][j];
          const v = c * (1 - m) + z * m + F[0][j] * 0.018;
          D[i + j] = Math.min(255, Math.sqrt(1 - Math.exp(-1.5 * v)) * 255);
        }
        D[i + 3] = 255;
      }
      const c2 = document.createElement("canvas");
      c2.width = gr; c2.height = gr;
      c2.getContext("2d").putImageData(aus, 0, 0);
      return c2;
    }
    // Bei der Verwandlung steht zuerst noch das alte Muster, dann das neue.
    const dran = () => (G.u < 0.3 && state.S.alt ? state.S.alt : state.S.st);
    function malen() {
      const st = dran();
      const key = `${st.n}:${view.cssW}x${view.cssH}`;
      if (key === gemalt) return;
      gemalt = key;
      const farben = glasVon(st.n);
      kachel = kachelMalen(farben);
      const rad = 1.03 * Math.hypot(Math.max(view.cx, view.cssW - view.cx), Math.max(view.cy, view.cssH - view.cy));
      const d = Math.min(900, Math.round(rad * 2));
      cv.width = d; cv.height = d;
      cv.style.width = `${rad * 2}px`; cv.style.height = `${rad * 2}px`;
      cv.style.left = `${view.cx - rad}px`; cv.style.top = `${view.cy - rad}px`;
      const s = musterSektor(st), kv = Math.round(Math.PI / s);
      const muster = k.createPattern(kachel, "repeat");
      for (let i = 0; i < 2 * kv; i += 1) {
        k.save();
        k.translate(d / 2, d / 2);
        k.rotate(-(i % 2 ? i + 1 : i) * s);
        if (i % 2) k.scale(1, -1);
        k.beginPath(); k.moveTo(0, 0); k.arc(0, 0, d, -s - 0.004, 0.004); k.closePath();
        k.clip();
        k.rotate(1.1);
        const m = (0.76 * K.R * view.s * (d / (2 * rad))) / (256 * farben.gross) * 0.5;
        k.scale(m, m);
        k.translate(-160, -160);
        k.fillStyle = muster;
        k.fillRect(-2600, -2600, 5200, 5200);
        k.restore();
      }
      // Im Rund gedämpft.
      const rg = k.createRadialGradient(d / 2, d / 2, 0, d / 2, d / 2, d / 2);
      const e = (K.R * view.s) / rad;
      rg.addColorStop(0, "rgba(4, 4, 14, 0.82)"); rg.addColorStop(e * 0.8, "rgba(4, 4, 14, 0.66)"); rg.addColorStop(e, "rgba(4, 4, 14, 0.5)");
      rg.addColorStop(e * 1.02, "rgba(4, 4, 14, 0.05)"); rg.addColorStop(1, "rgba(4, 4, 14, 0.7)");
      k.fillStyle = rg;
      k.fillRect(0, 0, d, d);
    }
    return Object.assign(G, {
      canvas: cv, art: "gemalt",
      messen() { gemalt = ""; },
      guete() {},
      zeichnen() {
        if (!state.S) return;
        malen();
        const st = dran(), u = G.u;
        const w = kern.achse(st, (st === state.S.st ? state.ot : state.S.altT) / 1000);
        const da = u < 0.3 ? 1 - sanft(u / 0.3) : sanft((u - 0.3) / 0.4);
        cv.style.transform = `rotate(${(-w - (u < 0.3 ? -1 : 1) * (1 - da) * 1.1).toFixed(4)}rad) scale(${(1 + 0.3 * (1 - da)).toFixed(3)})`;
        cv.style.opacity = (state.endet ? clamp(1 - G.bruchU, 0.04, 1) : clamp(0.45 + G.innen * 0.9, 0.2, 1) * (0.12 + 0.88 * da)).toFixed(3);
      },
    });
  }

  // ---------------------------------------------------------------------------
  // Vorgemaltes: Perlen, Steine, Scherben – einmal gemalt, dann nur noch
  // aufgelegt. Und der Messingring auf seiner eigenen Leinwand.
  // ---------------------------------------------------------------------------
  const bilder = new Map();
  function bild(key, w, h, malen) {
    let b = bilder.get(key);
    if (b) return b;
    b = document.createElement("canvas");
    b.width = Math.max(1, Math.ceil(w));
    b.height = Math.max(1, Math.ceil(h));
    malen(b.getContext("2d"), b.width, b.height);
    bilder.set(key, b);
    return b;
  }

  // Der Ring: altes Messing, von oben links beleuchtet, mit Rändel und
  // Teilstrichen; innen der Schatten auf dem Glas, aussen ein weicher Saum.
  function rahmenMalen() {
    const k = rahmen.getContext("2d");
    k.clearRect(0, 0, view.pw, view.ph);
    const m = view.m, R = K.R * m, cx = view.cx * view.dpr, cy = view.cy * view.dpr;
    k.save();
    k.translate(cx, cy);
    // Schatten nach innen: Das Glas liegt tiefer als der Ring.
    let rg = k.createRadialGradient(0, 0, R * 0.8, 0, 0, R * 1.01);
    rg.addColorStop(0, "rgba(3, 3, 12, 0)"); rg.addColorStop(0.7, "rgba(3, 3, 12, 0.22)"); rg.addColorStop(1, "rgba(3, 3, 12, 0.72)");
    k.fillStyle = rg; k.beginPath(); k.arc(0, 0, R * 1.01, 0, TAU); k.fill();
    // Schatten nach aussen.
    rg = k.createRadialGradient(0, 0, R * 1.06, 0, 0, R * 1.24);
    rg.addColorStop(0, "rgba(3, 2, 10, 0.78)"); rg.addColorStop(1, "rgba(3, 2, 10, 0)");
    k.fillStyle = rg; k.beginPath(); k.arc(0, 0, R * 1.24, 0, TAU); k.arc(0, 0, R * 1.05, 0, TAU, true); k.fill();
    // Der Ring in Stücken, jedes nach seiner Richtung zum Licht getönt.
    const profil = [[1.004, 1.022, 0.55, 1], [1.022, 1.034, 1.35, -1], [1.034, 1.066, 0.95, 1], [1.066, 1.076, 1.5, 1], [1.076, RING_AUSSEN, 0.6, -1]];
    const n = 240;
    for (const [r0, r1, h, dir] of profil) {
      for (let i = 0; i < n; i += 1) {
        const a = (i / n) * TAU;
        const l = Math.cos(a + 2.3) * dir;
        const glanz = Math.pow(Math.max(0, Math.cos(2 * (a + 2.35))), 6) * 0.55 + Math.pow(Math.max(0, l), 3) * 0.8;
        const v = h * (0.42 + 0.3 * l + glanz);
        k.beginPath();
        k.arc(0, 0, ((r0 + r1) / 2) * R, a - 0.002, a + TAU / n + 0.004);
        k.lineWidth = (r1 - r0) * R + 0.7;
        k.strokeStyle = `rgb(${Math.min(255, Math.round(222 * v))}, ${Math.min(255, Math.round(164 * v))}, ${Math.min(255, Math.round(82 * v))})`;
        k.stroke();
      }
    }
    // Rändel auf dem mittleren Band, Teilstriche alle 15°.
    for (let i = 0; i < 180; i += 1) {
      const a = (i / 180) * TAU, c = Math.cos(a), s = Math.sin(a);
      const gross = i % 15 === 0;
      k.beginPath(); k.moveTo(c * R * (gross ? 1.035 : 1.043), s * R * (gross ? 1.035 : 1.043)); k.lineTo(c * R * (gross ? 1.065 : 1.057), s * R * (gross ? 1.065 : 1.057));
      k.strokeStyle = gross ? "rgba(48, 24, 6, 0.85)" : "rgba(60, 32, 8, 0.4)";
      k.lineWidth = Math.max(1, (gross ? 2.6 : 1.4) * m);
      k.stroke();
    }
    k.lineWidth = Math.max(1, 1.2 * m);
    k.strokeStyle = "rgba(255, 236, 190, 0.35)";
    k.beginPath(); k.arc(0, 0, R * 1.005, 0, TAU); k.stroke();
    k.strokeStyle = "rgba(20, 8, 0, 0.7)";
    k.beginPath(); k.arc(0, 0, R * RING_AUSSEN, 0, TAU); k.stroke();
    k.restore();
  }

  const hex2 = (h, a) => { const [r, gg, b] = zahlenVon(h); return `rgba(${Math.round(r * 255)}, ${Math.round(gg * 255)}, ${Math.round(b * 255)}, ${a})`; };

  // Eine Perle: dunkler Saum, damit sie auf jedem Glas steht, Schein,
  // Kugel mit hellem Kern, Glanzlicht (das sich mitspiegelt).
  function perleBild(farbe, ich) {
    const m = view.m, r = K.PERLE * m * (ich ? 1.06 : 0.94), w = r * 6.2;
    return bild(`perle:${farbe}:${ich}`, w, w, (k, W) => {
      k.translate(W / 2, W / 2);
      let rg = k.createRadialGradient(0, 0, r * 0.8, 0, 0, r * 3);
      rg.addColorStop(0, hex2(farbe, ich ? 0.75 : 0.5)); rg.addColorStop(0.35, hex2(farbe, ich ? 0.26 : 0.15)); rg.addColorStop(1, hex2(farbe, 0));
      k.fillStyle = rg; k.beginPath(); k.arc(0, 0, r * 3, 0, TAU); k.fill();
      k.fillStyle = "rgba(6, 4, 18, 0.82)"; k.beginPath(); k.arc(0, 0, r * 1.2, 0, TAU); k.fill();
      rg = k.createRadialGradient(-r * 0.22, -r * 0.26, r * 0.1, 0, 0, r);
      if (ich) { rg.addColorStop(0, "#ffffff"); rg.addColorStop(0.42, "#fff4cf"); rg.addColorStop(0.78, "#ffc648"); rg.addColorStop(1, "#d98a14"); } else { rg.addColorStop(0, "#ffffff"); rg.addColorStop(0.4, "#ffffff"); rg.addColorStop(0.72, farbe); rg.addColorStop(1, hex2(farbe, 0.72)); }
      k.fillStyle = rg; k.beginPath(); k.arc(0, 0, r, 0, TAU); k.fill();
      k.strokeStyle = "rgba(255, 255, 255, 0.85)"; k.lineWidth = Math.max(1, r * 0.1);
      k.beginPath(); k.arc(0, 0, r * 0.92, 0.35, 1.6); k.stroke();
      k.fillStyle = "rgba(255, 255, 255, 0.98)"; k.beginPath(); k.ellipse(-r * 0.32, -r * 0.4, r * 0.3, r * 0.19, -0.7, 0, TAU); k.fill();
    });
  }

  // Der Edelstein: ein Brillant von oben, smaragdgrün.
  function steinBild(klein = false) {
    const m = view.m, r = (klein ? 8 : 19) * m, w = r * 5;
    return bild(`stein:${klein}`, w, w, (k, W) => {
      k.translate(W / 2, W / 2);
      if (!klein) {
        const rg = k.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 2.45);
        rg.addColorStop(0, "rgba(70, 255, 200, 0.6)"); rg.addColorStop(0.45, "rgba(40, 230, 180, 0.2)"); rg.addColorStop(1, "rgba(40, 230, 180, 0)");
        k.fillStyle = rg; k.fillRect(-W / 2, -W / 2, W, W);
      }
      const n = 8;
      const P = (rr, i, o = 0) => [Math.cos(((i + o) / n) * TAU + TAU / 16) * rr, Math.sin(((i + o) / n) * TAU + TAU / 16) * rr];
      k.beginPath(); for (let i = 0; i < n; i += 1) k.lineTo(...P(r * 1.2, i)); k.closePath(); k.fillStyle = "rgba(2, 18, 20, 0.85)"; k.fill();
      const ton2 = (v) => `rgb(${Math.round(30 + 200 * v * v)}, ${Math.round(120 + 135 * v)}, ${Math.round(100 + 135 * v)})`;
      for (let i = 0; i < n; i += 1) {
        const l = 0.5 + 0.5 * Math.cos((i / n) * TAU + 2.2);
        const a = P(r, i), b = P(r, i + 1), c = P(r * 0.6, i, 0.5), d = P(r * 0.6, i - 1, 0.5);
        k.beginPath(); k.moveTo(...a); k.lineTo(...b); k.lineTo(...c); k.closePath(); k.fillStyle = ton2(0.15 + 0.7 * l); k.fill();
        k.beginPath(); k.moveTo(...a); k.lineTo(...c); k.lineTo(...d); k.closePath(); k.fillStyle = ton2(0.35 + 0.65 * (1 - l)); k.fill();
      }
      k.beginPath(); for (let i = 0; i < n; i += 1) k.lineTo(...P(r * 0.6, i, 0.5)); k.closePath();
      const lg = k.createLinearGradient(-r * 0.6, -r * 0.6, r * 0.6, r * 0.6);
      lg.addColorStop(0, "#ffffff"); lg.addColorStop(0.45, "#a9ffe6"); lg.addColorStop(1, "#22cfa0");
      k.fillStyle = lg; k.fill();
      k.lineWidth = Math.max(0.8, r * 0.07); k.strokeStyle = "rgba(235, 255, 249, 0.9)";
      k.beginPath(); for (let i = 0; i < n; i += 1) k.lineTo(...P(r, i)); k.closePath(); k.stroke();
    });
  }

  // Rubinrot, weiss in den Kanten: Alles, was so aussieht, ist gefährlich.
  const RUBIN = { hell: "#ffd2d7", mitte: "#ff2e4a", dunkel: "#8d0720", schein: "255, 40, 70" };
  const SILBER = { hell: "#ffe3fa", mitte: "#ff3fc4", dunkel: "#7d0a68", schein: "255, 60, 200" };

  function splitterBild(form, spiegel) {
    const m = view.m, F = spiegel ? SILBER : RUBIN;
    const l = 40 * m, b = 13 * m;
    return bild(`splitter:${form}:${spiegel}`, l * 2 + 40 * m, b * 2 + 40 * m, (k, W, H) => {
      k.translate(W / 2, H / 2);
      const formen = [
        [[1, 0.05], [0.35, -0.72], [-0.5, -0.95], [-1, -0.2], [-0.72, 0.7], [0.2, 0.8]],
        [[1, -0.05], [0.1, -0.95], [-0.82, -0.55], [-1, 0.3], [-0.2, 0.92], [0.5, 0.55]],
        [[1, 0], [0.45, -0.6], [-0.25, -1], [-1, -0.45], [-0.8, 0.35], [-0.35, 0.95], [0.4, 0.62]],
        [[1, 0.1], [0.2, -0.7], [-0.7, -0.9], [-0.95, 0.1], [-0.55, 0.9], [0.3, 0.85]],
      ][form % 4].map(([x, y]) => [x * l, y * b]);
      const weg = () => { k.beginPath(); formen.forEach(([x, y], i) => (i ? k.lineTo(x, y) : k.moveTo(x, y))); k.closePath(); };
      k.save();
      k.shadowColor = `rgba(${F.schein}, 0.95)`; k.shadowBlur = 15 * m;
      weg(); k.fillStyle = F.mitte; k.fill();
      k.restore();
      weg(); k.lineJoin = "round"; k.lineWidth = 5 * m; k.strokeStyle = "rgba(18, 0, 8, 0.9)"; k.stroke();
      const mx = -0.08 * l, my = 0.06 * b;
      formen.forEach(([x, y], i) => {
        const [x2, y2] = formen[(i + 1) % formen.length];
        const w = Math.atan2((y + y2) / 2 - my, ((x + x2) / 2 - mx) * 0.4);
        const h = 0.5 + 0.5 * Math.cos(w + 2.1);
        k.beginPath(); k.moveTo(mx, my); k.lineTo(x, y); k.lineTo(x2, y2); k.closePath();
        k.fillStyle = h > 0.72 ? F.hell : h > 0.34 ? F.mitte : F.dunkel; k.fill();
        k.lineWidth = Math.max(0.7, 0.9 * m); k.strokeStyle = "rgba(255, 235, 238, 0.65)"; k.stroke();
      });
      weg(); k.lineWidth = Math.max(1, 1.8 * m); k.strokeStyle = "#fff4f5"; k.stroke();
    });
  }

  function lanzeBild(innen) {
    const m = view.m, l = (innen ? 0.5 : 0.42) * K.R * m, b = 9.5 * m, F = RUBIN, rand = 22 * m;
    return bild(`lanze:${innen}`, l + rand * 2, b * 2 + rand * 2, (k, W, H) => {
      k.translate(rand, H / 2);
      // Innen steckt sie in der Nabe und zeigt nach aussen; vom Rand her umgekehrt.
      if (!innen) { k.translate(l, 0); k.scale(-1, 1); }
      const P = [[0, 0.62], [l * 0.86, 1], [l + 5 * m, 0], [l * 0.86, -1], [0, -0.62]];
      const weg = () => { k.beginPath(); P.forEach(([x, y], i) => (i ? k.lineTo(x, y * b) : k.moveTo(x, y * b))); k.closePath(); };
      k.save(); k.shadowColor = `rgba(${F.schein}, 0.9)`; k.shadowBlur = 16 * m; weg(); k.fillStyle = F.mitte; k.fill(); k.restore();
      weg(); k.lineJoin = "round"; k.lineWidth = 5 * m; k.strokeStyle = "rgba(18, 0, 8, 0.9)"; k.stroke();
      const lg = k.createLinearGradient(0, -b, 0, b);
      lg.addColorStop(0, F.hell); lg.addColorStop(0.3, F.mitte); lg.addColorStop(0.5, "#ff6d80"); lg.addColorStop(0.52, F.dunkel); lg.addColorStop(1, "#c1122e");
      weg(); k.fillStyle = lg; k.fill();
      for (let i = 1; i < 7; i += 1) { const x = (i / 7) * l; k.beginPath(); k.moveTo(x, -b * 0.9); k.lineTo(x + 7 * m, 0); k.lineTo(x, b * 0.9); k.lineWidth = Math.max(0.7, m); k.strokeStyle = "rgba(255, 220, 226, 0.4)"; k.stroke(); }
      weg(); k.lineWidth = Math.max(1, 1.8 * m); k.strokeStyle = "#fff0f2"; k.stroke();
    });
  }

  // Der Nachzug eines Zeigers: woher er kommt, also wohin er dreht.
  function faecherBild(innen) {
    const m = view.m, r0 = (innen ? 0.04 : 0.6) * K.R * m, r1 = (innen ? 0.5 : 1) * K.R * m, w = 0.62;
    return bild(`faecher:${innen}`, r1 + 4, r1 * Math.sin(w) + 4, (k, W, H) => {
      const n = 14;
      for (let i = 0; i < n; i += 1) {
        k.beginPath(); k.arc(0, 0, r1, (i / n) * w, ((i + 1) / n) * w + 0.004); k.arc(0, 0, r0, ((i + 1) / n) * w + 0.004, (i / n) * w, true); k.closePath();
        k.fillStyle = `rgba(255, 50, 80, ${(0.34 * Math.pow(1 - i / n, 1.6)).toFixed(3)})`; k.fill();
      }
    });
  }

  function kugelBild(r0, key) {
    const m = view.m, r = r0 * m, w = r * 3.4;
    return bild(`kugel:${key}`, w, w, (k, W) => {
      k.translate(W / 2, W / 2);
      const F = RUBIN;
      const hg = k.createRadialGradient(0, 0, r * 0.7, 0, 0, r * 1.7);
      hg.addColorStop(0, `rgba(${F.schein}, 0.75)`); hg.addColorStop(1, `rgba(${F.schein}, 0)`);
      k.fillStyle = hg; k.beginPath(); k.arc(0, 0, r * 1.7, 0, TAU); k.fill();
      k.fillStyle = "rgba(18, 0, 8, 0.9)"; k.beginPath(); k.arc(0, 0, r * 1.1, 0, TAU); k.fill();
      const n = 9;
      for (let i = 0; i < n; i += 1) {
        const a = (i / n) * TAU, b = ((i + 1) / n) * TAU, h = 0.5 + 0.5 * Math.cos(a + 2.3);
        k.beginPath(); k.moveTo(Math.cos(a) * r, Math.sin(a) * r); k.lineTo(Math.cos(b) * r, Math.sin(b) * r); k.lineTo(Math.cos((a + b) / 2) * r * 0.5, Math.sin((a + b) / 2) * r * 0.5); k.closePath();
        k.fillStyle = h > 0.7 ? F.hell : h > 0.3 ? F.mitte : F.dunkel; k.fill();
        k.beginPath(); k.moveTo(Math.cos(a) * r, Math.sin(a) * r); k.lineTo(Math.cos((a + b) / 2) * r * 0.5, Math.sin((a + b) / 2) * r * 0.5); k.lineTo(Math.cos(a - Math.PI / n) * r * 0.5, Math.sin(a - Math.PI / n) * r * 0.5); k.closePath();
        k.fillStyle = h > 0.6 ? "#ff7587" : h > 0.25 ? "#d3142f" : "#a50c28"; k.fill();
      }
      const lg = k.createLinearGradient(-r * 0.5, -r * 0.5, r * 0.5, r * 0.5);
      lg.addColorStop(0, "#ffffff"); lg.addColorStop(0.5, "#ff8494"); lg.addColorStop(1, "#d3142f");
      k.fillStyle = lg; k.beginPath(); for (let i = 0; i < n; i += 1) k.lineTo(Math.cos(((i + 0.5) / n) * TAU) * r * 0.52, Math.sin(((i + 0.5) / n) * TAU) * r * 0.52); k.closePath(); k.fill();
      k.lineWidth = Math.max(1, r * 0.07); k.strokeStyle = "#fff0f2"; k.beginPath(); k.arc(0, 0, r, 0, TAU); k.stroke();
    });
  }

  function nabeBild() {
    const m = view.m, r = 15 * m;
    return bild("nabe", r * 3, r * 3, (k, W) => {
      k.translate(W / 2, W / 2);
      k.fillStyle = "rgba(10, 4, 6, 0.9)"; k.beginPath(); k.arc(0, 0, r * 1.25, 0, TAU); k.fill();
      const lg = k.createLinearGradient(-r, -r, r, r);
      lg.addColorStop(0, "#ffe7b0"); lg.addColorStop(0.5, "#c58a35"); lg.addColorStop(1, "#5b3510");
      k.fillStyle = lg; k.beginPath(); k.arc(0, 0, r * 1.05, 0, TAU); k.fill();
      k.fillStyle = "#3a1a08"; k.beginPath(); k.arc(0, 0, r * 0.66, 0, TAU); k.fill();
      const rg = k.createRadialGradient(-r * 0.2, -r * 0.2, 0, 0, 0, r * 0.58);
      rg.addColorStop(0, "#fff"); rg.addColorStop(0.4, "#ff6d80"); rg.addColorStop(1, "#a50c28");
      k.fillStyle = rg; k.beginPath(); k.arc(0, 0, r * 0.56, 0, TAU); k.fill();
    });
  }

  // Die Marke am Rand: Hier kommt gleich etwas herein.
  function markeBild(spiegel) {
    const m = view.m, r = 17 * m, F = spiegel ? SILBER : RUBIN;
    return bild(`marke:${spiegel}`, r * 3.4, r * 3.4, (k, W) => {
      k.translate(W / 2, W / 2);
      const rg = k.createRadialGradient(0, 0, 0, 0, 0, r * 1.7);
      rg.addColorStop(0, `rgba(${F.schein}, 0.95)`); rg.addColorStop(0.4, `rgba(${F.schein}, 0.35)`); rg.addColorStop(1, `rgba(${F.schein}, 0)`);
      k.fillStyle = rg; k.fillRect(-W / 2, -W / 2, W, W);
      k.beginPath(); k.moveTo(r * 0.8, 0); k.lineTo(-r * 0.5, r * 0.62); k.lineTo(-r * 0.15, 0); k.lineTo(-r * 0.5, -r * 0.62); k.closePath();
      k.fillStyle = "#fff"; k.fill(); k.lineWidth = 2.4 * m; k.strokeStyle = F.mitte; k.stroke();
    });
  }

  function sternBild() {
    const m = view.m, r = 20 * m;
    return bild("stern", r * 2, r * 2, (k, W) => {
      k.translate(W / 2, W / 2);
      const rg = k.createRadialGradient(0, 0, 0, 0, 0, r);
      rg.addColorStop(0, "rgba(255, 255, 255, 0.95)"); rg.addColorStop(0.12, "rgba(255, 255, 255, 0.45)"); rg.addColorStop(0.4, "rgba(255, 255, 255, 0.08)"); rg.addColorStop(1, "rgba(255, 255, 255, 0)");
      k.fillStyle = rg;
      for (const w of [0, Math.PI / 2]) { k.save(); k.rotate(w); k.beginPath(); k.moveTo(-r, 0); k.quadraticCurveTo(0, -r * 0.09, r, 0); k.quadraticCurveTo(0, r * 0.09, -r, 0); k.fill(); k.restore(); }
      k.beginPath(); k.arc(0, 0, r * 0.4, 0, TAU); k.fill();
    });
  }

  // Alles auf Vorrat: Nichts wird erst gemalt, wenn es im Spiel erscheint.
  function vormalen() {
    perleBild("#ffc648", true);
    for (const G of GLAS) perleBild(G.bild, false);
    steinBild(); steinBild(true); sternBild(); nabeBild();
    for (let i = 0; i < 4; i += 1) { splitterBild(i, false); splitterBild(i, true); }
    for (const i of [true, false]) { lanzeBild(i); faecherBild(i); markeBild(i); }
    kugelBild(29, "pendel"); kugelBild(13, "kette");
  }

  // Ein vorgemaltes Bild, gedreht (w im Bild, im Uhrzeigersinn).
  function sprite(b, x, y, w = 0, alpha = 1, mass = 1) {
    if (alpha <= 0.01) return;
    const c = Math.cos(w) * mass, s = Math.sin(w) * mass;
    g.globalAlpha = alpha > 1 ? 1 : alpha;
    g.setTransform(c, s, -s, c, x + shX, y + shY);
    g.drawImage(b, -b.width / 2, -b.height / 2);
  }
  let shX = 0, shY = 0;
  const grund = () => { g.setTransform(1, 0, 0, 1, shX, shY); };

  // ---------------------------------------------------------------------------
  // Was sich bewegt
  // ---------------------------------------------------------------------------
  // Die Abbildungen im Bild, und wo jedes Spiegelbild gerade ist.
  const M = new Float64Array(32);
  const MA = new Float64Array(32);
  const orte = Array.from({ length: 8 }, () => ({ x: 0, y: 0, a: 1 }));
  let nb = 2;

  // Die Spur der Perle: die letzten Orte (Ringspeicher).
  const SPUR = 12;
  const spX = new Float64Array(SPUR), spY = new Float64Array(SPUR);
  let spN = 0, spT = 0;
  function spurLeeren() { spX.fill(state.ox); spY.fill(state.oy); }
  function spurTakt(dt) {
    spT += dt;
    if (spT < 0.016) return;
    spT = Math.min(0.016, spT - 0.016);
    spN = (spN + 1) % SPUR;
    spX[spN] = state.ox; spY[spN] = state.oy;
  }

  function orteStellen() {
    const S = state.S, st = S.st;
    nb = kern.abbildungen(st.k, kern.achse(st, state.ot / 1000), M);
    const u = wandel();
    const x = state.ox, y = state.oy;
    for (let j = 0; j < nb; j += 1) {
      const o = orte[j];
      o.x = M[j * 4] * x + M[j * 4 + 1] * y; o.y = M[j * 4 + 2] * x + M[j * 4 + 3] * y; o.a = 1;
    }
    if (u >= 1) return;
    // Bei der Verwandlung gleiten die alten Bilder an ihre neuen Plätze.
    const na = kern.abbildungen(S.alt.k, kern.achse(S.alt, S.altT / 1000), MA);
    const f = sanft((u - 0.1) / 0.5);
    for (let j = 1; j < nb; j += 1) {
      const o = orte[j], i = j < na ? j : j % na;
      const ax = MA[i * 4] * x + MA[i * 4 + 1] * y, ay = MA[i * 4 + 2] * x + MA[i * 4 + 3] * y;
      const ra = Math.hypot(ax, ay) || 1;
      // Auf dem Bogen um die Mitte, nicht quer hindurch.
      let d = Math.atan2(o.y, o.x) - Math.atan2(ay, ax);
      d -= TAU * Math.round(d / TAU);
      const w = Math.atan2(ay, ax) + d * f;
      o.x = Math.cos(w) * ra; o.y = Math.sin(w) * ra;
      if (j >= na) o.a = clamp(f * 3, 0, 1);
    }
  }

  // Jeder Ort einer Gefahr, an dem es splittern kann.
  const kp = { x: 0, y: 0 };
  function gefahrOrte(G, t, tu) {
    if (G.art === "splitter") { const s = (t - G.t0) * G.v; tu(G.x0 + G.dx * s, G.y0 + G.dy * s); } else if (G.art === "zeiger") {
      const w = G.phi + G.w * (t - G.t0);
      for (let i = 0; i < 4; i += 1) { const r = G.r0 + ((G.r1 - G.r0) * (i + 0.5)) / 4; tu(Math.cos(w) * r, Math.sin(w) * r); }
    } else if (G.art === "pendel") {
      const w = G.phi + Math.PI + kern.pendelWinkel(G, t);
      for (let i = 0; i < 3; i += 1) tu(G.px + Math.cos(w) * G.L, G.py + Math.sin(w) * G.L);
    } else if (G.art === "welle") {
      const r = 14 + G.v * (t - G.t0);
      for (const [a, b] of G.bogen) tu(Math.cos((a + b) / 2) * r, Math.sin((a + b) / 2) * r);
    } else if (G.art === "kette") {
      const s0 = (t - G.t0) * G.v;
      for (let i = 0; i < G.N; i += 1) { const s = s0 - i * G.ab; if (s < 0) break; kern.kettenPunkt(G, s, kp); tu(kp.x, kp.y); }
    }
  }

  function zeichneAchsen() {
    const st = state.S.st;
    const a = kern.achse(st, state.ot / 1000);
    const u = wandel();
    const R = K.R * view.m, cx = view.cx * view.dpr, cy = view.cy * view.dpr;
    g.beginPath();
    for (let i = 0; i < st.k; i += 1) {
      const w = a + (Math.PI * i) / st.k, c = Math.cos(w) * R, s = -Math.sin(w) * R;
      g.moveTo(cx - c, cy - s); g.lineTo(cx + c, cy + s);
    }
    const f = u < 1 ? clamp((u - 0.4) * 2.5, 0, 1) : 1;
    g.lineWidth = Math.max(1, 3.2 * view.m); g.strokeStyle = `rgba(4, 4, 16, ${(0.4 * f).toFixed(3)})`; g.stroke();
    g.lineWidth = Math.max(1, 1.1 * view.m); g.strokeStyle = `rgba(255, 246, 224, ${((st.dreh ? 0.62 : 0.46) * f).toFixed(3)})`; g.stroke();
  }

  // Das Band: ein feiner Faden von Perle zu Perle, reihum. So sieht man die
  // Perlen als eine Figur, die sich öffnet und schliesst.
  function zeichneBand() {
    const st = state.S.st, u = wandel();
    if (u < 0.75) return;
    const a = kern.achse(st, state.ot / 1000);
    const r = Math.hypot(state.ox, state.oy);
    const s = Math.PI / st.k;
    const q = falte(state.ox, state.oy, st.k, a);
    const uu = Math.atan2(q.y, q.x);
    g.beginPath();
    for (let i = 0; i < 2 * st.k; i += 1) {
      const w = a + i * s + (i % 2 ? s - uu : uu);
      const x = X(Math.cos(w) * r), y = Y(Math.sin(w) * r);
      if (i) g.lineTo(x, y); else g.moveTo(x, y);
    }
    g.closePath();
    g.lineWidth = Math.max(1, 1.4 * view.m);
    g.strokeStyle = `rgba(255, 244, 214, ${((state.endet ? 0.08 : 0.26) * sanft((u - 0.75) * 4)).toFixed(3)})`;
    g.stroke();
  }

  function zeichneStein() {
    const S = state.S, m = view.m;
    if (state.endet && state.zeit - state.endet > 0.3) return;
    if (S.i >= S.st.steine.length) return;
    const Q = S.st.steine[S.i];
    const da = state.ot < 0 ? sanft(1 + state.ot / 300) : 1;
    // Wo der übernächste liegt, glimmt schon ein Funke.
    const N = S.st.steine[S.i + 1];
    if (N && (S.n > 1 || !state.neuling) && state.ot > 0) sprite(steinBild(true), X(N.x), Y(N.y), 0, 0.34 + 0.12 * Math.sin(state.zeit * 3));
    if (da <= 0) return;
    const x = X(Q.x), y = Y(Q.y);
    const alt = clamp((S.seit + (state.phase === "bereit" ? 0 : state.rest)) / 260, 0, 1);
    const neu = S.lage === "lauf" && state.phase !== "bereit" ? 0.5 + 0.5 * sanft(alt) + 0.24 * Math.sin(alt * Math.PI) : 0.5 + 0.5 * da;
    sprite(steinBild(), x, y, 0, da, neu * (1 + 0.035 * Math.sin(state.zeit * 5)));
    const gl = (state.zeit * 0.7) % 1;
    if (gl < 0.4) sprite(sternBild(), x - 6 * m, y - 7 * m, gl, Math.sin((gl / 0.4) * Math.PI) * da, 0.9);
    grund();
    // Der Ring: was er noch wert ist.
    const rest = clamp(1 - S.seit / S.st.glanz, 0, 1);
    g.globalAlpha = da;
    g.lineCap = "round";
    g.beginPath(); g.arc(x, y, 31 * m, 0, TAU); g.lineWidth = 4.4 * m; g.strokeStyle = "rgba(4, 12, 20, 0.5)"; g.stroke();
    if (rest > 0.01) {
      g.beginPath(); g.arc(x, y, 31 * m, -Math.PI / 2, -Math.PI / 2 + TAU * rest);
      g.lineWidth = 2.8 * m; g.strokeStyle = "#8dffe0"; g.stroke();
    }
    g.globalAlpha = 1;
  }

  // Wie sichtbar etwas ist, das über den Rand hereinkommt.
  const amRand = (x, y) => clamp((1.1 - Math.hypot(x, y) / K.R) * 7, 0, 1);

  function zeichneGefahren() {
    const S = state.S, st = S.st, m = view.m;
    // Was am Anfang einer Stufe kommt, meldet sich schon, während das Glas
    // sich beruhigt.
    if (state.ot < -500) return;
    const t = state.ot / 1000;
    const cx = view.cx * view.dpr, cy = view.cy * view.dpr;
    for (const G of st.G) {
      if (t < G.an || t > G.t1) continue;
      // Nach dem Ende bleibt nur stehen, was getroffen hat.
      if (state.endet && state.zeit - state.endet > 0.12 && G !== S.G) continue;
      const warn = t < G.t0 ? clamp((t - G.an) / (G.t0 - G.an), 0, 1) : 1;
      const spiegel = G.spiegel;
      const mal = spiegel ? nb : 1;
      if (G.art === "splitter") {
        const s = Math.max(0, t - G.t0) * G.v, lang = (G.t1 - G.t0) * G.v;
        for (let j = 0; j < mal; j += 1) {
          const a = M[j * 4], b = M[j * 4 + 1], c = M[j * 4 + 2], d = M[j * 4 + 3];
          const dx = a * G.dx + b * G.dy, dy = c * G.dx + d * G.dy, x0 = a * G.x0 + b * G.y0, y0 = c * G.x0 + d * G.y0;
          // Die Bahn: fein, damit man lesen kann, wo sie durchgeht.
          const ein = Math.max(s, lang * 0.5 - 0.5 * Math.sqrt(Math.max(0, lang * lang - 4 * (x0 * x0 + y0 * y0 - K.R * K.R))));
          const weit = Math.min(lang - (ein > s ? ein : lang * 0.07), ein + (t < G.t0 ? warn * lang : lang));
          grund();
          if (weit > ein) {
            g.beginPath(); g.moveTo(X(x0 + dx * ein), Y(y0 + dy * ein)); g.lineTo(X(x0 + dx * weit), Y(y0 + dy * weit));
            g.lineWidth = Math.max(1, 2 * m); g.strokeStyle = spiegel ? `rgba(255, 130, 225, ${(0.3 * warn).toFixed(3)})` : `rgba(255, 110, 130, ${(0.4 * warn).toFixed(3)})`; g.stroke();
          }
          if (t < G.t0 + 0.12) {
            const e = Math.min(ein, lang * 0.12);
            sprite(markeBild(Boolean(spiegel)), X(x0 + dx * e), Y(y0 + dy * e), -Math.atan2(dy, dx), clamp((t - G.an) * 6, 0, 1) * clamp((G.t0 + 0.12 - t) * 8, 0, 1), 0.85 + 0.2 * Math.sin(t * 16));
          }
          if (t >= G.t0) {
            const x = x0 + dx * s, y = y0 + dy * s;
            sprite(splitterBild(G.form, Boolean(spiegel)), X(x), Y(y), -Math.atan2(dy, dx) + 0.06 * Math.sin(t * 5 + G.dreh), amRand(x, y));
          }
        }
      } else if (G.art === "zeiger") {
        const w = -(G.phi + G.w * (t - G.t0));
        const auf = sanft(warn);
        const f = faecherBild(G.innen);
        g.globalAlpha = 0.35 + 0.65 * auf;
        g.setTransform(Math.cos(w), Math.sin(w), -Math.sin(w), Math.cos(w), cx + shX, cy + shY);
        if (G.w < 0) g.scale(1, -1);
        g.drawImage(f, 0, 0);
        const b = lanzeBild(G.innen);
        g.setTransform(Math.cos(w), Math.sin(w), -Math.sin(w), Math.cos(w), cx + shX, cy + shY);
        g.globalAlpha = warn < 1 ? 0.25 + 0.4 * Math.abs(Math.sin(warn * 9)) : 1;
        const rand = 22 * m;
        if (G.innen) { g.scale(0.3 + 0.7 * auf, 1); g.drawImage(b, -rand, -b.height / 2); } else { const L = 0.42 * K.R * m; g.translate((1 - auf) * L * 0.8, 0); g.drawImage(b, G.r0 * m - rand, -b.height / 2); }
        if (G.innen) sprite(nabeBild(), cx, cy, w, 1);
      } else if (G.art === "pendel") {
        const w = G.phi + Math.PI + kern.pendelWinkel(G, t);
        const x = G.px + Math.cos(w) * G.L, y = G.py + Math.sin(w) * G.L;
        grund();
        g.globalAlpha = 1;
        // Der Bogen, auf dem es schwingt.
        g.beginPath(); g.arc(X(G.px), Y(G.py), G.L * m, -(G.phi + Math.PI) - G.A, -(G.phi + Math.PI) + G.A);
        g.lineWidth = Math.max(1, 2 * m); g.strokeStyle = `rgba(255, 110, 130, ${(0.32 * warn).toFixed(3)})`; g.stroke();
        g.beginPath(); g.moveTo(X(G.px), Y(G.py)); g.lineTo(X(x), Y(y));
        g.lineWidth = 3.4 * m; g.strokeStyle = "rgba(24, 12, 4, 0.75)"; g.stroke();
        g.lineWidth = 1.6 * m; g.strokeStyle = "#e9bd6c"; g.stroke();
        sprite(nabeBild(), X(G.px), Y(G.py), 0, 1, 0.75);
        sprite(kugelBild(29, "pendel"), X(x), Y(y), -w, warn < 1 ? 0.3 + 0.4 * Math.abs(Math.sin(warn * 9)) : 1);
      } else if (G.art === "welle") zeichneWelle(G, t, warn, cx, cy);
      else if (G.art === "kette") {
        grund();
        const lang = (G.t1 - G.t0) * G.v;
        g.beginPath();
        for (let i = 0; i <= 26; i += 1) {
          const s = (i / 26) * (2 * Math.sqrt(G.x0 * G.x0 + G.y0 * G.y0)) * (t < G.t0 ? warn : 1);
          kern.kettenPunkt(G, s, kp);
          if (Math.hypot(kp.x, kp.y) > K.R) { if (i > 13) break; continue; }
          if (i) g.lineTo(X(kp.x), Y(kp.y)); else g.moveTo(X(kp.x), Y(kp.y));
        }
        g.lineWidth = Math.max(1, 2 * m); g.strokeStyle = `rgba(255, 110, 130, ${(0.36 * warn).toFixed(3)})`; g.stroke();
        if (t < G.t0 + 0.12) { kern.kettenPunkt(G, lang * 0.1, kp); const f = Math.min(1, (K.R * 1.0) / (Math.hypot(kp.x, kp.y) || 1)); sprite(markeBild(false), X(kp.x * f), Y(kp.y * f), -Math.atan2(G.dy, G.dx), clamp((t - G.an) * 6, 0, 1), 0.85 + 0.2 * Math.sin(t * 16)); }
        const s0 = (t - G.t0) * G.v;
        for (let i = 0; i < G.N; i += 1) {
          const s = s0 - i * G.ab;
          if (s < 0) break;
          kern.kettenPunkt(G, s, kp);
          sprite(kugelBild(13, "kette"), X(kp.x), Y(kp.y), t * 2 + i, amRand(kp.x, kp.y));
        }
      }
    }
    g.globalAlpha = 1;
    grund();
  }

  function zeichneWelle(G, t, warn, cx, cy) {
    const m = view.m;
    grund();
    g.lineCap = "round";
    if (t < G.t0) {
      // Vorboten: Der Ring glüht in der Mitte auf, und feine Strahlen
      // zeigen, wo er offen ist.
      g.beginPath();
      for (const [a, b] of G.bogen) {
        for (const w of [a, b]) { g.moveTo(cx + Math.cos(w) * 26 * m, cy - Math.sin(w) * 26 * m); g.lineTo(cx + Math.cos(w) * K.R * 0.97 * m * warn, cy - Math.sin(w) * K.R * 0.97 * m * warn); }
      }
      g.lineWidth = Math.max(1, 1.6 * m); g.strokeStyle = `rgba(255, 120, 140, ${(0.38 * warn).toFixed(3)})`; g.stroke();
    }
    const r = (14 + G.v * Math.max(0, t - G.t0)) * m * (t < G.t0 ? 0.5 + 0.5 * warn : 1);
    const al = t < G.t0 ? 0.3 + 0.5 * Math.abs(Math.sin(warn * 8)) : clamp((1.09 - r / (K.R * m)) * 9, 0, 1);
    if (al <= 0) return;
    g.globalAlpha = al;
    // Die Enden rund – um ihre Rundung kürzer, damit das Bild nicht über das
    // hinausgeht, was zählt.
    const halb = Math.min(0.3, (G.r * m) / Math.max(r, 1));
    for (const [breit, farbe] of [[21, "rgba(18, 0, 8, 0.75)"], [15, "#ff2e4a"], [5, "#ffd9de"]]) {
      g.beginPath();
      for (const [a, b] of G.bogen) {
        const a2 = a + halb, b2 = Math.max(a2 + 0.001, b - halb);
        g.moveTo(cx + Math.cos(a2) * r, cy - Math.sin(a2) * r);
        g.arc(cx, cy, r, -a2, -b2, true);
      }
      g.lineWidth = breit * m; g.strokeStyle = farbe; g.stroke();
    }
    g.globalAlpha = 1;
  }

  function zeichnePerlen() {
    const S = state.S, m = view.m;
    const farbe = glasVon(S.st.n).bild;
    const tot = state.endet ? clamp((state.zeit - state.endet) * 2.2, 0, 1) : 0;
    const dunkel = state.endet && state.grund === "dunkel";
    // Die Spuren: für jedes Bild dieselbe, gespiegelt.
    if (wandel() >= 1 && !state.endet && state.phase !== "bereit") {
      grund();
      g.lineCap = "round"; g.lineJoin = "round";
      for (let teilS = 0; teilS < 3; teilS += 1) {
        for (let ich = 0; ich < 2; ich += 1) {
          g.beginPath();
          for (let j = ich ? 0 : 1; j < (ich ? 1 : nb); j += 1) {
            for (let i = teilS * 3; i <= teilS * 3 + 3; i += 1) {
              const q = (spN - i + SPUR * 2) % SPUR;
              const px = i ? spX[q] : state.ox, py = i ? spY[q] : state.oy;
              const x = X(M[j * 4] * px + M[j * 4 + 1] * py), y = Y(M[j * 4 + 2] * px + M[j * 4 + 3] * py);
              if (i === teilS * 3) g.moveTo(x, y); else g.lineTo(x, y);
            }
          }
          g.lineWidth = (17 - teilS * 5) * m;
          g.strokeStyle = ich ? `rgba(255, 206, 96, ${0.4 - teilS * 0.12})` : hex2(farbe, 0.26 - teilS * 0.08);
          g.stroke();
        }
      }
    }
    for (let j = nb - 1; j >= 0; j -= 1) {
      const o = orte[j];
      const b = j === 0 ? perleBild("#ffc648", true) : perleBild(farbe, false);
      const getroffen = state.endet && !dunkel && j === S.wer;
      let al = o.a * (dunkel ? 1 - tot * 0.85 : 1);
      if (state.endet && !dunkel) al *= getroffen ? 1 : 1 - tot * 0.8;
      if (al <= 0) continue;
      g.globalAlpha = al;
      // Mit der Spiegelung selbst aufgelegt: Auch das Glanzlicht ist gespiegelt.
      const a1 = M[j * 4], b1 = M[j * 4 + 1], c1 = M[j * 4 + 2], d1 = M[j * 4 + 3];
      const puls = getroffen ? 1 + 0.5 * tot : 1 + 0.03 * Math.sin(state.zeit * 4);
      g.setTransform(a1 * puls, -c1 * puls, -b1 * puls, d1 * puls, X(o.x) + shX, Y(o.y) + shY);
      g.drawImage(b, -b.width / 2, -b.height / 2);
    }
    g.globalAlpha = 1;
    grund();
  }

  // Die Risse: von der getroffenen Perle aus, in jedem Sektor gespiegelt.
  let risse = null;
  function risseBauen() {
    const S = state.S;
    risse = [];
    for (let i = 0; i < 9; i += 1) {
      let w = ((i + Math.random() * 0.7) / 9) * TAU, x = S.x, y = S.y;
      const P = [[x, y]];
      let ast = null;
      for (let s = 0; s < 9; s += 1) {
        const l = 20 + Math.random() * 46;
        w += (Math.random() - 0.5) * 0.9;
        x += Math.cos(w) * l; y += Math.sin(w) * l;
        const r = Math.hypot(x, y);
        if (r > K.R) { P.push([(x / r) * K.R, (y / r) * K.R]); break; }
        P.push([x, y]);
        if (!ast && s > 1 && Math.random() < 0.5) ast = [[x, y], [x + Math.cos(w + 0.9) * 50, y + Math.sin(w + 0.9) * 50], [x + Math.cos(w + 0.7) * 95, y + Math.sin(w + 0.7) * 95]].filter(([a, b]) => Math.hypot(a, b) < K.R);
      }
      risse.push(P);
      if (ast && ast.length > 1) risse.push(ast);
    }
    // Und Glas, das herausfällt.
    const F = glasVon(S.st.n).f;
    const n = kern.abbildungen(S.st.k, kern.achse(S.st, S.t / 1000), M);
    for (let j = 0; j < n; j += 1) {
      const px = M[j * 4] * S.x + M[j * 4 + 1] * S.y, py = M[j * 4 + 2] * S.x + M[j * 4 + 3] * S.y;
      funken(px, py, j === S.wer ? 26 : Math.round(64 / n), j === S.wer ? ROT : F, j === S.wer ? 1.6 : 1.3, 1);
    }
    ring(S.wo.x, S.wo.y, "255, 90, 110", 150, 0.55, 8);
  }

  function zeichneRisse() {
    if (!state.endet || !risse || state.grund === "dunkel") return;
    const t = state.zeit - state.endet;
    const weit = clamp(t / 0.32, 0, 1);
    const al = clamp(1.6 - t * 1.1, 0, 1);
    if (al <= 0) return;
    const m = view.m;
    grund();
    g.lineJoin = "round"; g.lineCap = "round";
    g.beginPath();
    for (let j = 0; j < nb; j += 1) {
      const a = M[j * 4], b = M[j * 4 + 1], c = M[j * 4 + 2], d = M[j * 4 + 3];
      for (const P of risse) {
        const bis = 1 + (P.length - 1) * weit;
        for (let i = 0; i < P.length && i < bis; i += 1) {
          let [x, y] = P[i];
          if (i > bis - 1 && i > 0) { const f = bis - i; x = P[i - 1][0] + (x - P[i - 1][0]) * f; y = P[i - 1][1] + (y - P[i - 1][1]) * f; }
          const xx = X(a * x + b * y), yy = Y(c * x + d * y);
          if (i) g.lineTo(xx, yy); else g.moveTo(xx, yy);
        }
      }
    }
    g.globalAlpha = al;
    g.lineWidth = 4.5 * m; g.strokeStyle = "rgba(4, 2, 14, 0.6)"; g.stroke();
    g.lineWidth = Math.max(1, 1.8 * m); g.strokeStyle = "#ffffff"; g.stroke();
    g.globalAlpha = 1;
  }

  // Wer getroffen wurde: ein roter Reif um genau diese Perle, bis zur Tafel.
  function zeichneTreffer() {
    if (!state.endet || !risse || state.grund === "dunkel") return;
    const t = state.zeit - state.endet, m = view.m;
    const x = X(state.S.wo.x), y = Y(state.S.wo.y);
    const r = (34 + 60 * Math.pow(1 - clamp(t / 0.25, 0, 1), 2)) * m;
    grund();
    g.beginPath(); g.arc(x, y, r, 0, TAU);
    g.lineWidth = 8 * m; g.strokeStyle = "rgba(20, 0, 8, 0.8)"; g.stroke();
    g.lineWidth = 4.5 * m; g.strokeStyle = Math.sin(t * 22) > -0.3 ? "#ff3b55" : "#ffffff"; g.stroke();
  }

  function zeichneTeile() {
    const m = view.m;
    grund();
    for (const p of state.teile) {
      if (p.t >= p.leben) continue;
      const a = 1 - p.t / p.leben;
      g.globalAlpha = a > 0.5 ? 1 : a * 2;
      g.fillStyle = p.farbe;
      const r = Math.max(1, p.r * m), x = X(p.x), y = Y(p.y);
      if (p.art) {
        const c = Math.cos(p.w) * r, s = Math.sin(p.w) * r, f = Math.cos(p.w * 1.7);
        g.beginPath(); g.moveTo(x + c, y + s); g.lineTo(x - s * f, y + c * f); g.lineTo(x - c * 0.7, y - s * 0.7); g.fill();
      } else g.fillRect(x - r / 2, y - r / 2, r, r);
    }
    g.globalAlpha = 1;
    for (const W of state.wellen) {
      const k = W.t / W.dauer;
      g.beginPath();
      g.arc(X(W.x), Y(W.y), Math.max(1, (18 + (W.r1 - 18) * (1 - (1 - k) * (1 - k))) * m), 0, TAU);
      g.strokeStyle = `rgba(${W.farbe}, ${(0.8 * (1 - k)).toFixed(3)})`;
      g.lineWidth = Math.max(1, W.breit * m * (1 - k * 0.6));
      g.stroke();
    }
    const d = view.dpr;
    g.textAlign = "center"; g.textBaseline = "middle";
    for (const z of state.zettel) {
      const k = z.t / 1.1;
      g.font = schrift(20);
      g.globalAlpha = clamp(1.8 - k * 1.8, 0, 1);
      const x = X(z.x * 0.9), y = Y(z.y * 0.9) - (24 + k * 26) * d;
      g.lineWidth = 4 * d; g.strokeStyle = "rgba(2, 14, 16, 0.85)"; g.strokeText(z.text, x, y);
      g.fillStyle = "#b9ffe9"; g.fillText(z.text, x, y);
    }
    g.globalAlpha = 1;
  }

  const SERIF = `"Palatino Linotype", Palatino, "Book Antiqua", "Iowan Old Style", Georgia, serif`;
  const schrift = (px, gewicht = 800) => `${gewicht} ${Math.round(px * view.dpr)}px system-ui, -apple-system, "Segoe UI", sans-serif`;
  const serif = (px, gewicht = 700) => `${gewicht} ${Math.round(px * view.dpr)}px ${SERIF}`;

  // Auf dem Ring oben die Fassungen für die Steine der Stufe; innen am Ring
  // ein Lichtbogen: wie lange das Licht noch reicht.
  function zeichneRing() {
    const S = state.S, m = view.m;
    if (state.phase === "bereit") return;
    grund();
    const cx = view.cx * view.dpr, cy = view.cy * view.dpr;
    const u = wandel();
    const st = u < 0.3 ? S.alt : S.st;
    const voll = u < 0.3 ? st.steine.length : S.i;
    const n = st.steine.length;
    const w0 = 0.1;
    for (let i = 0; i < n; i += 1) {
      const w = Math.PI / 2 + ((n - 1) / 2 - i) * w0;
      const x = cx + Math.cos(w) * K.R * 1.045 * m, y = cy - Math.sin(w) * K.R * 1.045 * m;
      g.beginPath(); g.arc(x, y, 10.5 * m, 0, TAU); g.fillStyle = "rgba(24, 12, 4, 0.92)"; g.fill();
      g.lineWidth = Math.max(1, 1.4 * m); g.strokeStyle = "rgba(255, 226, 160, 0.75)"; g.stroke();
      if (i < voll) sprite(steinBild(true), x, y, 0, 1, u < 0.3 ? 1 + 0.4 * Math.sin((u / 0.3) * Math.PI) : 1);
      grund();
    }
    const f = clamp(S.licht / S.st.licht, 0, 1);
    if (f < 1 && f > 0 && !state.endet) {
      const knapp = f < 0.34;
      const r = K.R * 0.985 * m;
      g.beginPath(); g.arc(cx, cy, r, Math.PI / 2 - Math.PI * f, Math.PI / 2 + Math.PI * f);
      g.lineCap = "round";
      g.lineWidth = (knapp ? 5 : 3) * m;
      g.strokeStyle = knapp ? `rgba(255, 120, 80, ${0.6 + 0.4 * Math.sin(state.zeit * 14)})` : "rgba(255, 222, 150, 0.6)";
      g.stroke();
    }
  }

  function text(t, x, y, px, farbe, alpha, serifen = false) {
    g.globalAlpha = clamp(alpha, 0, 1);
    g.font = serifen ? serif(px) : schrift(px, 700);
    g.textAlign = "center"; g.textBaseline = "middle";
    g.lineJoin = "round";
    g.lineWidth = Math.max(3, px * 0.22) * view.dpr; g.strokeStyle = "rgba(6, 3, 16, 0.78)"; g.strokeText(t, x, y);
    g.fillStyle = farbe; g.fillText(t, x, y);
    g.globalAlpha = 1;
  }

  // Bei der Verwandlung steht in der Mitte, welche Stufe kommt und was neu ist.
  function zeichneAnsage() {
    const S = state.S;
    if (state.phase === "bereit" || !S.alt || state.endet) return;
    const t = state.ot + K.KLACK * K.TAKT_MS;
    const lang = K.KLACK * K.TAKT_MS + 250;
    if (t > lang) return;
    const a = clamp((t - 120) / 160, 0, 1) * clamp((lang - t) / 260, 0, 1);
    const gr = clamp(view.s * K.R * 0.17, 26, 62);
    const cx = view.cx * view.dpr, cy = view.cy * view.dpr;
    const mass = 1 + 0.25 * (1 - sanft((t - 120) / 260));
    text(`Stufe ${S.n}`, cx, cy - gr * 0.3 * view.dpr, gr * mass, "#ffe9b4", a, true);
    const neu = NEUES[S.st.neu];
    if (neu) text(neu, cx, cy + gr * 0.62 * view.dpr, clamp(gr * 0.42, 15, 24), "#ffffff", a);
  }

  // Für Neue, am Ort: was wem gehört.
  function zeichneHinweise() {
    const S = state.S;
    if (!state.neuling || S.n > 2 || state.endet || state.phase === "zuschauen" || state.ot < 0) return;
    const d = view.dpr, m = view.m;
    const px = clamp(view.s * 26, 13, 17);
    grund();
    if (S.n === 1 && S.i < 2 && state.ot < 9000) {
      const a = state.phase === "bereit" ? 0 : clamp(state.ot / 300, 0, 1);
      if (S.i === 0) text("du", X(orte[0].x), Y(orte[0].y) + 30 * m + 8 * d, px, "#ffe08a", a);
      text(S.i === 0 ? "dein Spiegelbild" : "zählt auch!", X(orte[1].x), Y(orte[1].y) + 30 * m + 8 * d, px, glasVon(1).bild, a);
    }
    const G = S.st.G[0];
    if (S.n === 1 && G && state.ot / 1000 > G.an && state.ot / 1000 < G.t0 + 1.3) text("Scherben: Keine Perle darf sie berühren", view.cx * d, Y(-K.R * 0.72), px, "#ffb3bd", clamp((state.ot / 1000 - G.an) * 5, 0, 1));
  }

  // Die Gegner (Platz 1, Bestmarke, im Live-Modus die anderen): ein kleines
  // Licht mit Namen aussen am Ring, in der Richtung, in der ihre Perle
  // steht – im Rund selbst hielte man sie für ein Spiegelbild.
  function zeichneGeister() {
    if (!gegner || state.phase === "bereit") return;
    const da = window.LernappGeist?.orte?.(gegner) || [];
    if (!da.length) return;
    const m = view.m;
    const liste = [];
    grund();
    da.forEach((o) => {
      // Wem zugeschaut wird, der steht schon da – als die Perle selbst; sein
      // Name steht darüber.
      if (o.ziel) liste.push({ ...o, sx: X(state.ox) / view.dpr, sy: Y(state.oy) / view.dpr - 20 * view.s });
      if (o.ziel) return;
      g.globalAlpha = clamp(o.blass ?? 1, 0, 1);
      const l = Math.hypot(o.a, o.b) || 1;
      const x = X((o.a / l) * K.R * 1.045), y = Y((o.b / l) * K.R * 1.045);
      g.beginPath(); g.arc(x, y, Math.max(3, 7 * m), 0, TAU);
      g.fillStyle = o.farbe || "#ffffff"; g.fill();
      g.lineWidth = Math.max(1, 2 * m); g.strokeStyle = "rgba(20, 8, 4, 0.8)"; g.stroke();
      liste.push({ ...o, sx: x / view.dpr, sy: Y((o.b / l) * K.R) / view.dpr });
    });
    g.globalAlpha = 1;
    const dpr = view.dpr;
    g.save();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    window.LernappGeist.namen(g, liste, { breit: view.cssW, hoch: view.cssH });
    g.restore();
  }

  function zeichnen() {
    if (!g || !state.S || !view.pw) return;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.clearRect(0, 0, view.pw, view.ph);
    const a = state.ruck * state.ruck * 9 * view.dpr;
    shX = a ? (Math.random() - 0.5) * a : 0; shY = a ? (Math.random() - 0.5) * a : 0;
    glas?.zeichnen();
    orteStellen();
    grund();
    zeichneAchsen();
    zeichneBand();
    zeichneStein();
    if (state.endet) zeichneRisse();
    zeichneGefahren();
    zeichnePerlen();
    zeichneTreffer();
    zeichneTeile();
    zeichneRing();
    zeichneGeister();
    zeichneAnsage();
    zeichneHinweise();
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf in seiner eigenen Welt: Der Zufall hält die Saat
  // (geist.js, zuschauer), startRun baut damit dieselben Stufen, und die
  // Perle geht Schritt für Schritt dorthin, wo die Hand sie damals hatte.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    kulisseAn();
  }

  function zuschauenTakt() {
    const lauf = zuschauer?.lauf;
    const S = state.S;
    if (!lauf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), lauf.dauer);
    let n = 0;
    while (S.lage !== "aus" && S.ms + K.TAKT_MS <= t + 1e-6 && n < 400) {
      const o = lauf.ort(S.ms + K.TAKT_MS);
      if (!o) break;
      merkeVor(S);
      kern.nachspielen(S, o);
      nachSchritt(S);
      n += 1;
    }
    const f = S.lage === "aus" ? 1 : clamp((t - S.ms) / K.TAKT_MS, 0, 1);
    state.rest = 0;
    state.ox = state.vor.x + (S.x - state.vor.x) * f;
    state.oy = state.vor.y + (S.y - state.vor.y) * f;
    if (!state.endet) state.ot = Math.max(S.lage === "lauf" ? 0 : -K.KLACK * K.TAKT_MS, S.t - (1 - f) * K.TAKT_MS);
    if (S.lage !== "aus") kern.vorarbeiten(S);
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt: mit dem ersten Tipp, Klick oder Pfeil – oder im
  // Live-Modus zum gemeinsamen Start (game-shell.js, live.los).
  function losGehts() {
    if (state.phase !== "bereit") return;
    const S = state.S;
    state.phase = "spiel";
    state.rest = 0;
    shell.setPhase("play");
    gegner?.takt(0, { a: S.x, b: S.y, c: kern.lageC(S) });
    gegner?.los();
    kulisseAn();
    ton("kaleidoskop.stein", { laut: 0.45, note: note(1, 0) - 12 }, 0);
    kids()?.vibrate?.(8);
  }

  function startRun() {
    clearStep();
    stopLoop();
    kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    const S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    state.S = S;
    state.phase = "bereit";
    state.punkte = 0;
    state.grund = "";
    state.endet = 0;
    state.zeit = 0;
    state.rest = 0;
    state.ox = S.x; state.oy = S.y; state.ot = 0;
    state.zx = S.x; state.zy = S.y;
    merkeVor(S);
    state.teile.length = 0;
    state.wellen.length = 0;
    state.zettel.length = 0;
    state.ruck = 0;
    state.halt = 0;
    state.knappTon = 0;
    state.schwung = 0;
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    gemeldet.clear();
    risse = null;
    spurLeeren();
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt || {});
    zeiger.id = null;
    tasten.clear();
    tv.x = 0; tv.y = 0;
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt kal-prompt", "");
    shell.play.append(promptEl, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    glas.setze();
    messen();
    promptSetzen();
    takt(0);

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  // Der Satz vor dem Start: die ganze Regel.
  let promptEl = null;
  function promptSetzen() {
    if (!promptEl) return;
    const wie = state.beruehrung ? "Zieh die goldene Perle mit dem Finger" : "Führ die goldene Perle mit Maus oder Pfeilen";
    const satz = `${wie} – ihre Spiegelbilder ziehen mit. Holt Edelsteine, berührt keine Scherbe!`;
    if (promptEl.textContent !== satz) promptEl.textContent = satz;
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 3);
    const start = performance.now();
    zahl.textContent = "0";
    const lauf = (now) => {
      if (!zahl.isConnected) return;
      const k = Math.min(1, (now - start) / dauer);
      zahl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k))));
      if (k < 1) window.requestAnimationFrame(lauf);
    };
    window.requestAnimationFrame(lauf);
  }

  // Woran es endete – und an welcher Perle.
  const WOMIT = {
    splitter: "Ein Splitter traf", spiegel: "Eine Spiegelscherbe traf", zeiger: "Der Zeiger traf", aussen: "Der Zeiger vom Rand traf",
    pendel: "Das Pendel traf", welle: "Eine Welle traf", kette: "Eine Scherbenkette traf",
  };
  function grundText() {
    const S = state.S;
    if (state.grund === "dunkel") return "Das Licht hinter dem Glas ging aus";
    if (!WOMIT[state.grund]) return "";
    return `${WOMIT[state.grund]} ${S.wer === 0 ? "deine Perle" : S.st.k === 1 ? "dein Spiegelbild" : "eines deiner Spiegelbilder"}`;
  }

  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    state.phase = "ende";
    zeiger.id = null;
    tasten.clear();
    const S = state.S;
    const punkte = S.punkte;
    state.punkte = punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    const sek = Math.round((S.tick * K.TAKT_MS) / 1000);
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: [
        { was: `${S.steine} ${S.steine === 1 ? "Edelstein" : "Edelsteine"}`, punkte: S.steinPunkte },
        { was: `${S.geschafft} ${S.geschafft === 1 ? "Stufe" : "Stufen"} × ${K.BONUS}`, punkte: S.geschafft * K.BONUS },
      ],
      detail: [grundText(), `Stufe ${S.n}`, `${sek} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Kaleidoskop",
    area: "geschwindigkeit",
    accent: "#E9BD6C",
    accentDark: "#8f5f1f",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "kaleidoscope", fassung: "k1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "kaleidoscope", host, art: "tempo", fassung: "k1", zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // ---------------------------------------------------------------------------
  // Finger, Maus, Tasten
  // ---------------------------------------------------------------------------
  // Der Finger zieht relativ (FINGER mal so weit), die Maus führt direkt.
  // Mehrere Finger: Der zuletzt aufgesetzte gilt.
  const imSpiel = () => state.phase === "spiel" && !state.endet && !state.autopilot;
  function mausZiel(event) {
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    const w = weltVon(event.clientX - r.left, event.clientY - r.top);
    zielSetzen(w.x, w.y);
  }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    if (event.pointerType === "mouse") {
      zeiger.maus = true;
      zeiger.id = null;
      if (state.phase === "bereit" && !shell.live) losGehts();
      if (imSpiel()) mausZiel(event);
      return;
    }
    zeiger.maus = false;
    zeiger.id = event.pointerId;
    zeiger.x = event.clientX;
    zeiger.y = event.clientY;
    if (state.phase === "bereit" && !shell.live) losGehts();
  });
  host.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || !imSpiel()) return;
    zeiger.maus = true;
    mausZiel(event);
  });
  // Der Finger darf aus dem Bild gleiten: gelesen wird überall.
  window.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse" || event.pointerId !== zeiger.id) return;
    const dx = event.clientX - zeiger.x, dy = event.clientY - zeiger.y;
    zeiger.x = event.clientX;
    zeiger.y = event.clientY;
    if (imSpiel()) zielSetzen(state.zx + (dx * FINGER) / view.s, state.zy - (dy * FINGER) / view.s);
  });
  const fingerWeg = (event) => { if (event.pointerId === zeiger.id) zeiger.id = null; };
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  window.addEventListener("blur", () => { zeiger.id = null; tasten.clear(); });
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });

  const TASTEN = {
    ArrowLeft: "l", ArrowRight: "r", ArrowUp: "o", ArrowDown: "u",
    a: "l", d: "r", w: "o", s: "u", A: "l", D: "r", W: "o", S: "u",
  };
  document.addEventListener("keydown", (event) => {
    const t = TASTEN[event.key];
    if (!t) return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    event.preventDefault();
    tasten.add(t);
    if (state.phase === "bereit" && !shell.live) losGehts();
  });
  document.addEventListener("keyup", (event) => {
    const t = TASTEN[event.key];
    if (t) tasten.delete(t);
  });

  window.addEventListener("resize", () => messen());
  window.addEventListener("orientationchange", () => messen());
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Die Welt als Text: die ersten n Stufen mit ihren Steinen und was in den
  // ersten zwölf Sekunden durchzieht – für die Prüfung «dieselbe Welt».
  function kursText(n = 20) {
    const zeilen = [];
    for (let i = 1; i <= n; i += 1) {
      const st = kern.stufeNeu(state.S.W, i);
      kern.stueckBauen(st);
      kern.stueckBauen(st);
      zeilen.push(`${i} k${st.k} a${st.a0.toFixed(3)} d${st.dreh.toFixed(3)} S${st.steine.map((q) => `${q.x},${q.y}`).join(" ")} G${st.G.map((G) => `${G.art}${G.t0.toFixed(2)}:${(G.x0 ?? G.phi ?? G.bogen?.[0][0] ?? 0).toFixed(2)}`).join(" ")}`);
    }
    return zeilen.join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappKaleidoskop = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, pilot, messen,
    glas: () => glas,
    // Wo ein Punkt der Welt gerade im Bild steht (CSS-Pixel der Leinwand).
    bildVon: (x, y) => ({ x: X(x) / view.dpr, y: Y(y) / view.dpr }),
    // Der eingebaute Pilot spielt (true, oder seine Art) oder die Hand (false).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null;
    },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
