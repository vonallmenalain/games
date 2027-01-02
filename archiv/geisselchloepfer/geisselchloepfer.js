/*
 * geisselchloepfer.js – Geisselchlöpfer.
 * ---------------------------------------------------------------------------
 * Ein verschneiter Schwyzer Dorfplatz in der blauen Stunde, Nebel so dicht,
 * dass man die Häuser nur ahnt. Aus dem Nebel kommen die Wintergeister auf die
 * drei Laternen zu. In der Mitte steht der Chlöpfer mit der Geissel: Nur ihr
 * Knall löst Geister auf – und reisst den Nebel auf, bis man dahinter Dorf,
 * Kirchturm und die beiden Mythen sieht.
 *
 * Gesteuert wird die Hand: Der Finger liegt irgendwo, die Hand folgt seiner
 * Bewegung in einem Kreis um die Schulter (39 CSS-Pixel sind eine Einheit, auf
 * jedem Gerät gleich); mit der Maus genügt Bewegen ohne Drücken, mit Tasten
 * drehen ← →, ↑ ↓ stellen die Weite, die Leertaste schlägt. Die Geissel ist
 * gerechnet, nicht gespielt: ein Stecken und eine Kette aus 25 Gliedern, zur
 * Spitze immer leichter (Verlet, Teilschritte von 1,1 ms). Die Bewegung der
 * Hand läuft als Welle hinaus; schlägt die Spitze um und war sie schnell
 * genug, knallt es genau dort. Ausholen, zuschlagen, zurückziehen – wo es
 * knallt, hängt an Richtung, Länge und Tempo des Zugs.
 *
 * Punkte: 1 je Geist, mit EINEM Knall mehrere: 1 + 2 + 3 … Wer durchkommt,
 * bläst eine Laterne aus: Es wird dunkler und der Nebel dichter. Nach und
 * nach (PLAN) kommen Holzmasken (zwei Knalle), der Schnelle im Bogen, Kinder
 * mit Räbeliechtli, Sternsinger und ein Hund (kein Knall darf sie treffen),
 * der Westwind (er drückt die Geissel ab), die Nebelbank (nur ein Knall reisst
 * sie auf) und der Wilde Mann mit drei Glocken, die in der leuchtenden
 * Reihenfolge getroffen werden wollen; dafür brennt eine Laterne wieder. Mit
 * der Zeit wird es Nacht, dann Morgen am Dreikönigstag.
 *
 * Zwei Uhren: Die Geissel hängt am Finger und rechnet mit ihm, der Platz
 * rechnet in festen Schritten (TAKT_MS) und kennt von ihr nur den Knall –
 * gerundet auf die Zahl, die auch aufgezeichnet wird. Dieselbe Saat
 * (zufall.js – im Turnier für alle dieselbe) und dieselben Knalle geben auf
 * jedem Gerät denselben Lauf. Aufgezeichnet wird alle drei Schritte (33 ms,
 * geist.js): a, b, wo die Hand ist (1/60 Einheit von der Schulter), c der
 * Knall in diesen drei Schritten (kern.alsZahl, sonst 0), + 4 nach dem Ende.
 * Beim Zuschauen zeichnet die Schnur die Hand nach, und die Spitze wird sanft
 * dorthin geführt, wo es damals knallte.
 *
 * Gemalt wird mit WebGL 2: Der Platz ist einmal vorgemalt (Helligkeit, eigenes
 * Licht, Nähe) und wird im Shader eingefärbt; darüber liegt der Nebel, dessen
 * Dichte in einem groben Gitter gerechnet wird. Alles andere sind Vierecke aus
 * einem Bogen. Ohne WebGL (?ohne-webgl=1) malt eine 2D-Leinwand dasselbe
 * einfacher.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "geisselchloepfer") return;

  const host = document.querySelector("#gei-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur, was woher wohin kommt. Funken und Schnee nehmen
  // Math.random, das Dorf eine eigene feste Saat.
  const zufall = window.LernappZufall?.fuer?.("whipCrack") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: die Geissel, der Platz mit seinen drei Laternen, die Geister und
  // der Pilot – ohne Bild und ohne Ton. Einheiten: Der Boden ist y = 0, die
  // Schulter des Chlöpfers (SX, SY), x nach rechts, y nach oben.
  //
  // Zwei Teile, die sich nur über den Knall kennen: Die Geissel (geissel, hand)
  // ist Physik in Teilschritten von gut einer Millisekunde und hängt am Finger.
  // Der Platz (schritt) rechnet in festen Schritten von 11 ms und erfährt von
  // der Geissel nur, wo und wie stark es geknallt hat – gerundet auf genau die
  // Zahl, die auch aufgezeichnet wird. Darum entsteht beim Zuschauen derselbe
  // Lauf, auch wenn die Schnur dort nur ungefähr nachgezeichnet ist.
  function kernBauen(Z = {}) {
    const K = {
      TAKT_MS: 11, EIN: 3,
      SX: 0, SY: 2.6,
      // Das Feld: so weit links und rechts, so hoch sieht man immer.
      XM: 5.4, YM: 11,
      // Die Laternen: links, in der Mitte (auf der Brunnensäule), rechts.
      LAT: [{ x: -4.2, y: 3.5 }, { x: 0, y: 7.3 }, { x: 4.2, y: 3.5 }],
      // Der Knall: Halbmesser, der Doppelchlapf, und so lange (ms) braucht die
      // Geissel, bis sie wieder mit voller Wucht knallt.
      RK: 1.2, R_DOPPEL: 2.7, ERHOLT: 460, MATT: 0.42,
      DOPPEL_AB: 150, DOPPEL_BIS: 470, DOPPEL_PAUSE: 2200,
      // Tempo der Geister (Einheiten/s), Abstand zweier Geister (s): am Anfang,
      // nach einer, zwei, drei Minuten.
      V: [1.1, 2.6, 3.6, 4.7], D: [2.0, 0.84, 0.5, 0.34],
      // So lange (Schritte) bläst ein Geist, bis das Licht aus ist.
      BLASEN: 58,
      // Der Schnelle kündigt sich so viele Schritte vorher an.
      WARN: 118,
      // Der Wilde Mann: Punkte je Glocke, so lange hat man Zeit (s).
      GLOCKEN: [2, 3, 5], MANN_S: 15,
      ...Z,
    };
    const DT = K.TAKT_MS / 1000;
    const wurzel = Math.sqrt;
    const klemm = (v, a, b) => (v < a ? a : v > b ? b : v);
    const lerp = (a, b, k) => a + (b - a) * k;
    const PI = Math.PI;
    // Sinus nur mit Grundrechenarten: auf jedem Gerät dieselbe Zahl.
    function sinus(x) {
      x -= 2 * PI * Math.round(x / (2 * PI));
      if (x > PI / 2) x = PI - x;
      if (x < -PI / 2) x = -PI - x;
      const y = x * x;
      return x * (1 - y / 6 * (1 - y / 20 * (1 - y / 42 * (1 - y / 72 * (1 - y / 110)))));
    }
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
    // Eine Zahl je Minute, dazwischen gleitend; danach steigt sie weiter.
    function kurve(l, q) {
      const n = l.length - 1;
      if (q >= n) return Math.max(l[n] * 0.2, l[n] + (l[n] - l[n - 1]) * 0.6 * (q - n));
      const i = Math.floor(q);
      return lerp(l[i], l[i + 1], q - i);
    }

    // -------------------------------------------------------------------------
    // Die Geissel: ein Stecken und daran eine Kette aus 25 Gliedern, am Griff
    // schwer, an der Spitze leicht. Verlet mit festen Teilschritten; Abstände
    // werden der Reihe nach eingehalten, zu scharfe Knicke geglättet. Was die
    // Hand tut, läuft als Welle hinaus (C) und wächst dabei (GA) – das täte sie
    // auch von selbst, hier ein wenig zuverlässiger. Eine sanfte Führung (LEIT)
    // hält die Schnur in der Richtung des Zugs. Es knallt, wo die Spitze über
    // der Schwelle war, hinausflog und umschlägt.
    // -------------------------------------------------------------------------
    const G = {
      N: 26, L: 3.2, G: 11.5, H: 0.0011, IT: 3, TAPER: 2.85, SEG: 0.5,
      LUFT: 2.85, BIEG: 0.115, C: 31.4, GA: 2.54, KA: 136, VR: 5.4, V_AUF: 54, FALL: 0.564, WEIT: 1.8, ENDE: 0.73,
      STOCK: 1.0, ST_F: 33.7, ST_D: 0.686, ST_V: 17.3, KNICK: 0.925, KW: 0.424, LEIT: 17.4, LK: 40, LT: 0.157, WIND: 1.15,
      // Die Hand: Kreis um die Schulter, Ruheplatz, wie rasch sie dorthin
      // zurücksinkt, wie viel weiter als der Finger sie geht (39 Bildpunkte
      // sind eine Einheit), wie träge sie ist.
      R: 1.815, NX: 0.2, NY: -0.35, HEIM: 0.265, FAK: 1.1, EINH: 39, VMAX: 60, TAU: 0.013,
      ...(Z.G || {}),
    };
    const GN = G.N, GH = G.H;
    const gl = new Float64Array(GN), gw = new Float64Array(GN), gs = new Float64Array(GN), gv = new Int32Array(GN);
    {
      let sum = 0, s = 0;
      for (let i = 1; i < GN; i += 1) { gl[i] = 1 - (1 - G.SEG) * (i - 1) / (GN - 2); sum += gl[i]; }
      for (let i = 0; i < GN; i += 1) { gl[i] *= G.L / sum; s += gl[i]; gs[i] = s; gw[i] = i ? Math.exp(G.TAPER * s / G.L) : 0; gv[i] = Math.min(255, Math.round(s / G.C / GH)); }
    }
    const feld = () => new Float64Array(GN);
    function geisselNeu() {
      const P = {
        x: feld(), y: feld(), vx: feld(), vy: feld(), px: feld(), py: feld(),
        hvx: new Float64Array(256), hvy: new Float64Array(256), hi: 0,
        // die Hand: wohin der Finger sie stellt (hx, hy), wo sie wirklich ist (gx, gy) – von der Schulter aus
        hx: G.NX, hy: G.NY, gx: G.NX, gy: G.NY, lx: G.NX, ly: G.NY, svx: 0, svy: 0,
        th: 1.25, om: 0, sp: 0, vp: 0, tp: 0, vpx: 0, vpy: 0, vpa: 0, t: 0, zu: -1, pv: 0, dx: 0, dy: 1, td: -1, knall: null, zische: 0,
      };
      let x = K.SX + P.gx + G.STOCK * Math.cos(P.th), y = K.SY + P.gy + G.STOCK * Math.sin(P.th);
      for (let i = 0; i < GN; i += 1) { if (i) { if (y > 0.05 + gl[i]) y -= gl[i]; else { x += gl[i]; y = 0.05; } } P.x[i] = x; P.y[i] = y; }
      return P;
    }
    // Der Finger geht um (dx, dy) weiter (Einheiten, y nach oben) in dt Sekunden:
    // Die Hand folgt im Kreis um die Schulter. Wer über den Rand zieht, bleibt am
    // Rand – und Umkehren wirkt sofort. Steht der Finger, sinkt sie zurück.
    function handZieht(P, dx, dy, dt) {
      dx *= G.FAK; dy *= G.FAK;
      let v = wurzel(dx * dx + dy * dy) / Math.max(1e-4, dt);
      if (v > G.VMAX) { dx *= G.VMAX / v; dy *= G.VMAX / v; v = G.VMAX; }
      let x = P.hx + dx, y = P.hy + dy;
      const k = 1 - Math.exp(-dt * Math.max(0, 1 - v / 6) / G.HEIM);
      x += (G.NX - x) * k; y += (G.NY - y) * k;
      const r = wurzel(x * x + y * y);
      if (r > G.R) { x *= G.R / r; y *= G.R / r; }
      P.hx = x; P.hy = y;
    }
    // Ein Teilschritt der Schnur; (zx, zy) ist, wo der Finger die Hand haben will.
    function geisselTeil(P, zx, zy, wind) {
      const { x, y, vx, vy, px, py } = P, h = GH;
      P.knall = null;
      { const a = 1 - Math.exp(-h / G.TAU); P.gx += (zx - P.gx) * a; P.gy += (zy - P.gy) * a; }
      const hx = K.SX + P.gx, hy = K.SY + P.gy;
      { const a = 1 - Math.exp(-h / 0.012); P.svx += ((P.gx - P.lx) / h - P.svx) * a; P.svy += ((P.gy - P.ly) / h - P.svy) * a; P.lx = P.gx; P.ly = P.gy; }
      P.hi = (P.hi + 1) & 255; P.hvx[P.hi] = P.svx; P.hvy[P.hi] = P.svy;
      const hv = wurzel(P.svx * P.svx + P.svy * P.svy);
      // Wohin der Zug geht: die Richtung, in der die Hand am schnellsten war.
      P.pv *= 1 - h / 0.09;
      if (hv > G.VR && hv >= P.pv) { P.pv = hv; P.dx = P.svx / hv; P.dy = P.svy / hv; P.td = P.t; }
      const leit = P.t - P.td < G.LT && P.t > 0.01;
      // Der Stecken schwingt dorthin, wohin die Hand zieht – beim Umkehren oben herum.
      let ziel = 1.25, kraft = 0.18;
      if (hv > 2) { ziel = Math.atan2(P.svy, P.svx); kraft = Math.min(1, 0.18 + (hv - 2) / G.ST_V); }
      let d = ziel - P.th; d -= 2 * PI * Math.round(d / 2 / PI);
      if (Math.abs(d) > 2.2 && Math.sin(P.th + d / 2) < 0) d -= Math.sign(d) * 2 * PI;
      const F = G.ST_F * (0.35 + 0.65 * kraft);
      P.om = klemm(P.om + (F * F * d * kraft - 2 * G.ST_D * F * P.om) * h, -45, 45);
      P.th += P.om * h;
      P.th -= 2 * PI * Math.round(P.th / 2 / PI);
      for (let i = 0; i < GN; i += 1) { px[i] = x[i]; py[i] = y[i]; }
      x[0] = hx + G.STOCK * Math.cos(P.th); y[0] = hy + G.STOCK * Math.sin(P.th);
      const g = G.G * h, luft = 1 - G.LUFT * h;
      for (let i = 1; i < GN; i += 1) {
        const u = gs[i] / G.L, j = (P.hi - gv[i]) & 255, ax = P.hvx[j], ay = P.hvy[j], v = wurzel(ax * ax + ay * ay);
        if (v > G.VR) { const m = 1 + G.GA * u, k = Math.min(1, G.KA * h * Math.min(1, (v - G.VR) / G.VR)); vx[i] += (ax * m - vx[i]) * k; vy[i] += (ay * m - vy[i]) * k; }
        if (leit && i > 6) {
          // Der Wind schiebt die Linie, der die Schnur folgt, zur Seite.
          const wx = wind * G.WIND * u * u;
          const ab = P.dx * (y[i] - K.SY) - P.dy * (x[i] - K.SX - wx), vq = P.dx * vy[i] - P.dy * vx[i], k = Math.min(1, G.LK * h * u) * (-ab * G.LEIT - vq);
          vx[i] -= P.dy * k; vy[i] += P.dx * k;
        }
        const w = wind * 3;
        vx[i] = w + (vx[i] - w) * luft; vy[i] = vy[i] * luft - g;
        x[i] += vx[i] * h; y[i] += vy[i] * h;
        if (y[i] < 0.05) y[i] = 0.05;
      }
      for (let it = 0; it < G.IT; it += 1) {
        for (let i = 1; i < GN; i += 1) {
          const dx = x[i] - x[i - 1], dy = y[i] - y[i - 1], q = wurzel(dx * dx + dy * dy) || 1e-9, c = (q - gl[i]) / q / (gw[i] + gw[i - 1]);
          x[i - 1] += dx * c * gw[i - 1]; y[i - 1] += dy * c * gw[i - 1];
          x[i] -= dx * c * gw[i]; y[i] -= dy * c * gw[i];
        }
        if (it === 0) {
          for (let i = 2; i < GN; i += 1) {
            const dx = x[i] - x[i - 2], dy = y[i] - y[i - 2], q = wurzel(dx * dx + dy * dy) || 1e-9, soll = G.KNICK * (gl[i] + gl[i - 1]);
            if (q < soll) { const c = G.KW * (q - soll) / q / (gw[i] + gw[i - 2]); x[i - 2] += dx * c * gw[i - 2]; y[i - 2] += dy * c * gw[i - 2]; x[i] -= dx * c * gw[i]; y[i] -= dy * c * gw[i]; }
          }
        }
      }
      for (let i = 0; i < GN; i += 1) { vx[i] = (x[i] - px[i]) / h; vy[i] = (y[i] - py[i]) / h; if (i && y[i] <= 0.051) { vx[i] *= 1 - 9 * h; if (vy[i] < 0) vy[i] = 0; } }
      for (let i = GN - 2; i > 0; i -= 1) { vx[i] += ((vx[i - 1] + vx[i + 1]) / 2 - vx[i]) * G.BIEG; vy[i] += ((vy[i - 1] + vy[i + 1]) / 2 - vy[i]) * G.BIEG; }
      P.t += h;
      const e = GN - 1, sp = wurzel(vx[e] * vx[e] + vy[e] * vy[e]);
      P.sp = sp;
      if (sp > P.vp) {
        P.vp = sp; P.tp = P.t; P.vpx = x[e]; P.vpy = y[e];
        const ax = x[e] - hx, ay = y[e] - hy, al = wurzel(ax * ax + ay * ay) || 1;
        P.vpa = al > G.WEIT ? (ax * vx[e] + ay * vy[e]) / al / sp : -1;
      } else if (sp < G.FALL * P.vp) {
        if (P.vp > G.V_AUF && P.t - P.tp < 0.05 && P.vpa > 0 && P.vpy > 0.5 && P.t - P.zu > 0.12) { P.knall = { v: P.vp, x: lerp(P.vpx, x[e], G.ENDE), y: lerp(P.vpy, y[e], G.ENDE) }; P.zu = P.t; }
        P.vp = sp;
      } else if (P.t - P.tp > 0.05) { P.vp = sp; P.tp = P.t; }
    }

    // -------------------------------------------------------------------------
    // Der Knall als Zahl, wie sie aufgezeichnet wird: Ort auf 1/32 Einheit, das
    // Tempo in 16 Stufen, der Schritt innerhalb der Probe (1 … 3); + 4: Schluss.
    // -------------------------------------------------------------------------
    function alsZahl(k, sub) {
      const xq = klemm(Math.round((k.x + 8) * 32), 0, 511), yq = klemm(Math.round(k.y * 32), 0, 511), vq = klemm(Math.round((k.v - 50) / 7), 0, 15);
      return ((xq * 512 + yq) * 16 + vq) * 8 + sub;
    }
    function ausZahl(c) {
      const sub = c & 3;
      if (!sub) return null;
      const r = Math.floor(c / 8), vq = r % 16, o = Math.floor(r / 16);
      return { sub, x: Math.floor(o / 512) / 32 - 8, y: (o % 512) / 32, v: 50 + vq * 7 };
    }

    // -------------------------------------------------------------------------
    // Die Nacht: ein fester Ablauf, gewürfelt ist nur, woher was kommt
    // -------------------------------------------------------------------------
    const PLAN = [
      "eins", "paar", "maske", "schnell", "kinder",
      "mann", "wind", "misch", "nebel", "stern", "misch",
      "mann", "hund", "misch", "misch", "misch", "misch",
    ];
    const typVon = (k) => (k < PLAN.length ? PLAN[k] : (k - 5) % 6 === 0 ? "mann" : "misch");
    const DAUER = { eins: 8.2, paar: 6.6, maske: 7.4, schnell: 7, kinder: 8.2, mann: 12.5, wind: 8, nebel: 8, stern: 8, hund: 7, misch: 6.4 };
    const HUND = [2.7, 0.62], WAND = { kinder: 1.0, stern: 0.85, hund: 2.7 };

    function neueWelt(zahl) {
      const s = []; for (let i = 0; i < 4; i += 1) s.push(Math.floor(zahl() * 4294967296) >>> 0);
      return { saaten: (k) => (s[k % 4] ^ Math.imul(k + 1, 0x9e3779b1)) >>> 0, wellen: [] };
    }
    // Woher ein Geist kommt: vom Rand auf der Seite seiner Laterne, oder über
    // die Dächer. seite: -1 links, 0 oben, 1 rechts.
    function rand(rnd, seite) {
      if (seite) return { x: seite * (K.XM + 1.1), y: 1.2 + rnd() * 7.6 };
      return { x: (rnd() * 2 - 1) * 4.4, y: K.YM + 0.9 };
    }
    const SEITE_ZU = [-1, 0, 1];
    function welle(W, k) {
      for (let i = W.wellen.length; i <= k; i += 1) W.wellen.push(welleBauen(W, i));
      return W.wellen[k];
    }
    function welleBauen(W, k) {
      const rnd = wuerfel(W.saaten(k)), typ = typVon(k), t0 = k ? W.wellen[k - 1].t0 + W.wellen[k - 1].dauer : 0;
      const q = t0 / 60, A = { k, typ, q, t0, dauer: DAUER[typ], g: [], u: [], wind: 0, bank: null, mann: 0, mit: [typ] };
      const v = kurve(K.V, q), abst = kurve(K.D, q);
      // Ein Geist: t Sekunden nach Beginn, zu Laterne z, von der Seite s.
      const geist = (art, t, z, o = {}) => {
        const s = o.s ?? (rnd() < 0.72 ? SEITE_ZU[z] : Math.floor(rnd() * 3) - 1), p = o.p || rand(rnd, s);
        const d = { t, art, x: p.x, y: p.y, z, bieg: o.bieg ?? (rnd() * 2 - 1) * 0.28, v: (o.v ?? v) * (0.93 + rnd() * 0.14), amp: 0.18 + rnd() * 0.22, ph: rnd() * 6.28 };
        if (art === "schnell") { d.v = Math.max(2.9, v * 2.15) * (0.95 + rnd() * 0.1); d.bieg = (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.18); d.amp = 0; }
        if (art === "maske") d.v *= 0.86;
        A.g.push(d); return d;
      };
      // Mehrere, die miteinander ziehen: Wer wartet, trifft sie mit einem Knall.
      const rudel = (n, t, z, art = "husch") => {
        const e = geist(art, t, z, { bieg: (rnd() * 2 - 1) * 0.2 }), lx = K.LAT[z].x - e.x, ly = K.LAT[z].y - e.y, l = wurzel(lx * lx + ly * ly);
        for (let i = 1; i < n; i += 1) {
          const quer = (i % 2 ? 1 : -1) * (0.75 + 0.2 * rnd()) * Math.ceil(i / 2), d = geist("husch", t + 0.15 + 0.25 * rnd(), z, { p: { x: e.x - ly / l * quer, y: e.y + lx / l * quer }, bieg: e.bieg });
          d.v = e.v * (0.98 + rnd() * 0.08);
        }
      };
      const wer = [0, 1, 2]; for (let i = 2; i > 0; i -= 1) { const j = Math.floor(rnd() * (i + 1)); [wer[i], wer[j]] = [wer[j], wer[i]]; }
      const lat = (i) => wer[i % 3];
      const unschuld = (art, t) => { const s = rnd() < 0.5 ? -1 : 1; A.u.push({ art, t, s, v: WAND[art] * (0.94 + rnd() * 0.12) }); };
      const fuellen = (von, bis, dichte, o = {}) => {
        let t = von, i = 0;
        while (t < bis) {
          const w = rnd(), z = lat(i + Math.floor(rnd() * 2));
          const pm = o.maske ?? klemm(0.1 + 0.09 * q, 0, 0.34), ps = o.schnell ?? klemm(0.08 + 0.09 * q, 0, 0.36), pr = o.rudel ?? klemm(0.2 + 0.08 * q, 0, 0.42);
          let n = 1;
          if (w < pm) geist("maske", t, z);
          else if (w < pm + ps) geist("schnell", t, z);
          else if (w < pm + ps + pr) { n = 2 + (rnd() < 0.25 + 0.2 * q ? 1 : 0); rudel(n, t, z); }
          else geist("husch", t, z);
          t += abst / dichte * (0.8 + 0.4 * rnd()) * (n > 1 ? 1 + 0.4 * (n - 1) : 1); i += 1;
        }
      };
      if (typ === "eins") { [0.4, 3.2, 5.8].forEach((t, i) => geist("husch", t, lat(i), { s: SEITE_ZU[lat(i)], bieg: i % 2 ? -0.12 : 0.12, v: 0.92 + 0.06 * i })); }
      else if (typ === "paar") { rudel(2, 0.3, lat(0)); geist("husch", 3.1, lat(1)); rudel(2, 4.9, lat(2)); }
      else if (typ === "maske") { geist("maske", 0.4, lat(0), { s: SEITE_ZU[lat(0)], bieg: 0.1 }); geist("husch", 3.6, lat(1)); geist("husch", 5.2, lat(2)); }
      else if (typ === "schnell") { geist("schnell", 0.6, lat(0), { s: SEITE_ZU[lat(0)] }); geist("husch", 3.2, lat(1)); geist("schnell", 5.0, lat(2), { s: SEITE_ZU[lat(2)] }); }
      else if (typ === "kinder") { unschuld("kinder", 0.2); geist("husch", 1.2, 0, { s: -1 }); geist("husch", 3.2, 2, { s: 1 }); rudel(2, 5.2, 1); geist("maske", 6.4, lat(0)); }
      else if (typ === "mann") { A.mann = 1 + PLAN.slice(0, k).filter((x) => x === "mann").length + (k >= PLAN.length ? Math.floor((k - 11) / 6) : 0); fuellen(4.2, A.dauer - 1, 0.42 + 0.06 * q, { rudel: 0.15 }); }
      else if (typ === "wind") { A.wind = 1; geist("husch", 1.6, 2, { s: 1 }); geist("husch", 3.4, 1, { s: 0 }); fuellen(4.8, A.dauer, 0.9); }
      else if (typ === "nebel") { A.bank = { x: (rnd() < 0.5 ? -1 : 1) * 3.3, y: 5.2 }; fuellen(1.4, A.dauer, 0.95); }
      else if (typ === "stern") { unschuld("stern", 0.2); fuellen(1, A.dauer, 0.95); }
      else if (typ === "hund") { unschuld("hund", 0.4); fuellen(0.8, A.dauer, 1); }
      else {
        // Gemischt: ein, zwei, drei bekannte Störungen zugleich.
        const alle = ["kinder", "wind", "nebel", "stern", "hund"].filter((x) => PLAN.indexOf(x) < k), n = k < 10 ? 1 : k < 17 ? 2 : 3;
        for (let i = 0; i < 20 && A.mit.length < n + 1; i += 1) {
          const x = alle[Math.floor(rnd() * alle.length)];
          if (!x || A.mit.includes(x) || (WAND[x] && A.mit.some((y) => WAND[y]) && rnd() < 0.6)) continue;
          A.mit.push(x);
          if (x === "wind") A.wind = (rnd() < 0.5 ? -1 : 1) * (0.9 + 0.12 * q);
          else if (x === "nebel") A.bank = { x: (rnd() * 2 - 1) * 3.4, y: 4 + rnd() * 3 };
          else unschuld(x, 0.3 + rnd() * 1.5);
        }
        fuellen(0.2, A.dauer, 1);
      }
      A.g.sort((a, b) => a.t - b.t);
      return A;
    }

    function neuerLauf(W) {
      welle(W, 1);
      return {
        W, tick: 0, ms: 0, punkte: 0, k: 0, A: W.wellen[0], gi: 0, ui: 0, aus: false, grund: "",
        lat: K.LAT.map((o) => ({ x: o.x, y: o.y, an: true, seit: 0, blas: 0 })),
        g: [], u: [], mann: null, bank: null, wind: 0, windZiel: 0, windVon: 0,
        knallMs: -9e9, doppelMs: -9e9, kx: 0, ky: 1, ereignis: [], nr: 0,
        // Für die Tafel
        knalle: 0, getroffen: 0, mehr: 0, mannPunkte: 0, maenner: 0, best: 0, doppelte: 0,
      };
    }

    const brennen = (S) => S.lat.reduce((n, l) => n + (l.an ? 1 : 0), 0);
    function naechste(S, x, y) {
      let b = -1, bd = 1e9;
      S.lat.forEach((l, i) => { if (!l.an) return; const d = (l.x - x) * (l.x - x) + (l.y - y) * (l.y - y); if (d < bd) { bd = d; b = i; } });
      return b;
    }
    // Der Weg eines Geists: ein Bogen vom Ort (x, y) zu seiner Laterne.
    function wegSetzen(S, g, x, y, bieg, v, mindest = 0) {
      const l = S.lat[g.z], dx = l.x - x, dy = l.y - y, d = wurzel(dx * dx + dy * dy) || 0.01;
      // kurz vor dem Licht bleibt er stehen und bläst
      const s = Math.max(0, d - 0.55) / d;
      g.x0 = x; g.y0 = y; g.x1 = x + dx * s; g.y1 = y + dy * s;
      g.cx = x + dx * 0.5 - dy * bieg; g.cy = y + dy * 0.5 + dx * bieg;
      g.T = Math.max(mindest, d * (1 + bieg * bieg * 1.4) / v); g.t0 = S.tick; g.blas = 0;
    }
    function ortSetzen(S, g) {
      const u = klemm((S.tick - g.t0) * DT / g.T, 0, 1), a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u;
      const w = g.amp * sinus(g.ph + (S.tick - g.t0) * DT * 2.4) * (u < 0.1 ? u * 10 : 1) * (1 - u);
      const dx = g.x1 - g.x0, dy = g.y1 - g.y0, d = wurzel(dx * dx + dy * dy) || 1;
      g.vorX = g.x; g.vorY = g.y;
      g.x = a * g.x0 + b * g.cx + c * g.x1 - dy / d * w; g.y = Math.max(0.6, a * g.y0 + b * g.cy + c * g.y1 + dx / d * w); g.u = u;
      return u;
    }
    const RAD = { husch: 0.55, maske: 0.72, schnell: 0.5 };
    function geistNeu(S, d) {
      const g = { nr: (S.nr += 1), art: d.art, z: S.lat[d.z].an ? d.z : naechste(S, d.x, d.y), r: RAD[d.art], v: d.v, amp: d.amp, ph: d.ph, x: d.x, y: d.y, vorX: d.x, vorY: d.y, seit: S.tick, warn: d.art === "schnell" ? K.WARN : 0, leben: d.art === "maske" ? 2 : 1, blas: 0, u: 0 };
      if (g.z < 0) return;
      wegSetzen(S, g, d.x, d.y, d.bieg, d.v);
      g.bieg = d.bieg;
      if (g.warn) { g.warnX = klemm(d.x, -K.XM + 0.45, K.XM - 0.45); g.warnY = klemm(d.y, 0.8, K.YM - 0.5); }
      S.g.push(g);
      S.ereignis.push({ art: "kommt", g });
    }
    const UR = { kinder: [[0, 1.05, 0.72], [0.1, 2.25, 0.5]], hund: [[0, 0.62, 0.5]], stern: [[0, 1.0, 0.6], [0.35, 3.35, 0.55]] };
    function lichtAus(S, z, wodurch) {
      const l = S.lat[z];
      if (!l.an) return;
      l.an = false; l.seit = S.tick; l.blas = 0;
      S.ereignis.push({ art: "aus", z, x: l.x, y: l.y, wodurch });
      if (!brennen(S)) { S.aus = true; S.grund = wodurch; S.ereignis.push({ art: "ende", grund: wodurch, x: l.x, y: l.y }); return; }
      // Die anderen, die hierher wollten, suchen sich ein neues Licht – mit Anlauf.
      for (const g of S.g) if (g.z === z) { g.z = naechste(S, g.x, g.y); wegSetzen(S, g, g.x, g.y, 0.15 * (g.nr % 2 ? 1 : -1), g.v, 2); g.warn = Math.min(g.warn, 40); }
    }

    // Der Wilde Mann: wo er steht, wo seine Glocken hängen (um ihn herum).
    const GLOCKE = [[-2.95, 6.6], [2.95, 6.6], [0, 9.5]];
    function mannOrt(S, M, i, t = S.tick) {
      const s = (t - M.t0) * DT, w = M.weit * sinus(s * M.tempo);
      return { x: GLOCKE[i][0] + w, y: GLOCKE[i][1] + 0.22 * sinus(s * 2.1 + i * 2) };
    }
    const UNTERWEGS = 190;     // so viele Schritte, bis er aus dem Nebel ist

    // Es knallt bei (k.x, k.y): Was im Umkreis ist, löst sich auf.
    function knallen(S, k) {
      const dt = S.ms - S.knallMs, dx = k.x - K.SX, dy = k.y - K.SY, d = wurzel(dx * dx + dy * dy) || 1, ux = dx / d, uy = dy / d;
      const gegen = ux * S.kx + uy * S.ky < -0.35;
      const doppel = gegen && dt > K.DOPPEL_AB && dt < K.DOPPEL_BIS && S.ms - S.doppelMs > K.DOPPEL_PAUSE && S.erholt >= 0.95;
      const erholt = klemm(dt / K.ERHOLT, K.MATT, 1);
      const R = doppel ? K.R_DOPPEL : K.RK * erholt * (0.9 + 0.2 * klemm((k.v - 60) / 70, 0, 1));
      S.erholt = erholt; S.knallMs = S.ms; S.kx = ux; S.ky = uy; S.knalle += 1;
      if (doppel) { S.doppelMs = S.ms; S.doppelte += 1; }
      const E = { art: "knall", x: k.x, y: k.y, v: k.v, r: R, doppel, erholt, n: 0, ux, uy };
      S.ereignis.push(E);
      // Die Reihenfolge der Punkte: der nächste an der Knallstelle zuerst.
      const treffer = [];
      for (const g of S.g) {
        if (g.warn > 0 || S.tick - g.seit < 24) continue;
        const ax = g.x - k.x, ay = g.y - k.y, a = wurzel(ax * ax + ay * ay);
        if (a < R + g.r * 0.85) treffer.push([a, g]);
      }
      treffer.sort((a, b) => a[0] - b[0] || a[1].nr - b[1].nr);
      const punkt = (x, y, p, was, g = null) => { S.punkte += p; S.ereignis.push({ art: "treffer", x, y, plus: p, n: E.n, was, g, doppel }); };
      for (const [, g] of treffer) {
        E.n += 1; S.getroffen += 1; S.mehr += E.n - 1;
        punkt(g.x, g.y, E.n, g.leben > 1 ? "maske" : g.art, g);
        g.leben -= 1;
        if (g.leben > 0 && doppel) { E.n += 1; S.getroffen += 1; S.mehr += E.n - 1; punkt(g.x, g.y, E.n, "husch", g); g.leben = 0; }
        if (g.leben > 0) {
          // Die Maske ist weg; was darunter war, taumelt zurück und kommt wieder.
          const bx = g.x - S.lat[g.z].x, by = g.y - S.lat[g.z].y, b = wurzel(bx * bx + by * by) || 1;
          g.art = "husch"; g.r = RAD.husch; g.entlarvt = S.tick; g.seit = S.tick;
          const x = klemm(g.x + bx / b * 1.1, -K.XM, K.XM), y = klemm(g.y + by / b * 1.1, 1, K.YM - 0.5);
          wegSetzen(S, g, x, y, -g.bieg, g.v * 1.15, 1.3);
        }
      }
      S.g = S.g.filter((g) => g.leben > 0);
      if (E.n > S.best) S.best = E.n;
      // Der Wilde Mann: nur die Glocke, die leuchtet.
      const M = S.mann;
      if (M && !M.weg && S.tick - M.t0 > UNTERWEGS * 0.75) {
        const o = mannOrt(S, M, M.folge[M.i]), a = (o.x - k.x) * (o.x - k.x) + (o.y - k.y) * (o.y - k.y), weit = R + 0.5;
        if (a < weit * weit) {
          const p = K.GLOCKEN[Math.min(2, M.i)]; S.mannPunkte += p; punkt(o.x, o.y, p, "glocke"); S.ereignis.at(-1).i = M.i; S.ereignis.at(-1).glocke = M.folge[M.i];
          M.i += 1; M.traf = S.tick;
          if (M.i >= M.folge.length) {
            M.weg = S.tick; M.besiegt = true; S.maenner += 1;
            const z = S.lat.findIndex((l) => !l.an);
            if (z >= 0) { S.lat[z].an = true; S.lat[z].seit = S.tick; }
            S.ereignis.push({ art: "vertrieben", x: o.x, y: o.y, z, n: M.n });
          }
        }
      }
      const B = S.bank;
      if (B) { const a = wurzel((B.x - k.x) * (B.x - k.x) + (B.y - k.y) * (B.y - k.y)); if (a < B.r + R * 0.6) { B.loecher.push({ x: k.x, y: k.y, r: R * 1.9, t: S.tick }); if (doppel || B.loecher.length > 5) B.bis = Math.min(B.bis, S.tick + 60); S.ereignis.push({ art: "riss", x: k.x, y: k.y }); } }
      // Wen kein Knall treffen darf.
      for (const u of S.u) {
        if (u.flieht) continue;
        for (const [ox, oy, r] of UR[u.art]) {
          const ax = u.x + ox * u.s - k.x, ay = oy - k.y, w = R * 0.82 + r * 0.6;
          if (ax * ax + ay * ay < w * w) {
            u.flieht = S.tick; S.ereignis.push({ art: "schreck", u, x: u.x, y: oy });
            const z = naechste(S, u.x, oy);
            if (z >= 0) lichtAus(S, z, u.art);
            return;
          }
        }
      }
    }

    // Ein Schritt des Platzes. k: der Knall in diesem Schritt (gerundet) oder null.
    function schritt(S, k = null) {
      S.ereignis.length = 0;
      if (S.aus) return;
      S.tick += 1; S.ms += K.TAKT_MS;
      const t = S.tick * DT;
      if (t >= S.A.t0 + S.A.dauer) {
        S.k += 1; S.A = welle(S.W, S.k); S.gi = 0; S.ui = 0;
        welle(S.W, S.k + 1);
        S.ereignis.push({ art: "welle", k: S.k, typ: S.A.typ, mit: S.A.mit });
        S.windZiel = S.A.wind;
        if (S.A.wind) S.ereignis.push({ art: "wind", w: S.A.wind });
        if (S.A.bank) { S.bank = { x: S.A.bank.x * 1.9, zx: S.A.bank.x, y: S.A.bank.y, r: 2.5, t0: S.tick, bis: S.tick + Math.round((S.A.dauer + 1) / DT), loecher: [], k: 0 }; S.ereignis.push({ art: "bank" }); }
        if (S.A.mann) {
          const rnd = wuerfel(S.W.saaten(S.k) ^ 0x5bd1e995), f = [0, 1, 2]; for (let i = 2; i > 0; i -= 1) { const j = Math.floor(rnd() * (i + 1)); [f[i], f[j]] = [f[j], f[i]]; }
          const n = S.A.mann; if (n > 2) f.push(f[0]); if (n > 3) f.push(f[1]);
          S.mann = { n, t0: S.tick, i: 0, folge: f, weit: Math.min(1.5, 0.35 * n), tempo: 0.7 + 0.12 * n, weg: 0, traf: -999, bis: S.tick + Math.round((K.MANN_S - Math.min(3, 0.6 * (n - 1))) / DT) };
          S.ereignis.push({ art: "mann", n });
        }
      }
      const ta = t - S.A.t0;
      while (S.gi < S.A.g.length && S.A.g[S.gi].t <= ta) { geistNeu(S, S.A.g[S.gi]); S.gi += 1; }
      while (S.ui < S.A.u.length && S.A.u[S.ui].t <= ta) {
        const d = S.A.u[S.ui]; S.ui += 1;
        const u = { art: d.art, s: d.s, v: d.v, x: -d.s * (K.XM + 1.3), vorX: -d.s * (K.XM + 1.3), t0: S.tick, flieht: 0 };
        S.u.push(u); S.ereignis.push({ art: "unschuld", u });
      }
      // Der Wind schwillt an und ab.
      S.wind += klemm(S.windZiel - S.wind, -DT * 0.8, DT * 0.8);
      // Die Unschuldigen gehen quer über den Platz; der Hund bleibt zwischendurch stehen.
      for (const u of S.u) {
        u.vorX = u.x;
        let v = u.v;
        if (u.art === "hund" && !u.flieht) { const z = ((S.tick - u.t0) * DT) % 2.1; if (z > 1.35) v = 0; u.steht = v === 0; }
        u.x += u.s * v * DT * (u.flieht ? 3.4 : 1);
      }
      if (S.u.length && Math.abs(S.u[0].x) > K.XM + 1.6 && S.u[0].x * S.u[0].s > 0) S.u.shift();
      const B = S.bank;
      if (B) {
        B.x += (B.zx - B.x) * DT * 1.2;
        B.k = klemm(Math.min((S.tick - B.t0) * DT / 1.6, (B.bis - S.tick) * DT / 0.6), 0, 1);
        B.loecher = B.loecher.filter((l) => S.tick - l.t < 420);
        if (S.tick >= B.bis) S.bank = null;
      }
      if (k) knallen(S, k);
      if (S.aus) return;
      for (let i = 0; i < S.g.length; i += 1) {
        const g = S.g[i];
        if (g.warn > 0) { g.warn -= 1; g.t0 = S.tick; g.vorX = g.x; g.vorY = g.y; if (g.warn === 0) S.ereignis.push({ art: "los", g }); continue; }
        if (ortSetzen(S, g) >= 1) {
          if (!g.blas) S.ereignis.push({ art: "blaest", z: g.z, g });
          g.blas += 1; S.lat[g.z].blas = Math.max(S.lat[g.z].blas, g.blas);
          if (g.blas >= K.BLASEN) {
            g.leben = 0; S.ereignis.push({ art: "lacht", g });
            lichtAus(S, g.z, g.art);
            S.g = S.g.filter((x) => x !== g);
            if (S.aus) return;
            break;
          }
        }
      }
      for (let z = 0; z < 3; z += 1) { const l = S.lat[z]; if (l.blas) { let m = 0; for (const g of S.g) if (g.z === z && g.blas > m) m = g.blas; l.blas = m; } }
      const M = S.mann;
      if (M) {
        if (!M.weg && S.tick >= M.bis) {
          M.weg = S.tick; S.ereignis.push({ art: "stampft" });
          const z = naechste(S, 0, 6);
          if (z >= 0) lichtAus(S, z, "mann");
        }
        if (M.weg && S.tick - M.weg > 150) S.mann = null;
      }
    }

    // -------------------------------------------------------------------------
    // Die Hand des Piloten: ausholen, zuschlagen, zurückziehen – als Weg des
    // Fingers. Er sieht nur, was auf dem Platz ist; mit Fehlern wird er zum
    // nachgebildeten Menschen (Simulation) oder zur Vorführung.
    // -------------------------------------------------------------------------
    // Zug (Bildpunkte) → Weite des Knalls (Einheiten von der Schulter)
    const WEITE = Z.WEITE || [[62, 3.4], [70, 4.0], [90, 5.35], [110, 6.0], [140, 6.35], [170, 6.5]];
    function zugFuer(d) {
      if (d <= WEITE[0][1]) return WEITE[0][0];
      for (let i = 1; i < WEITE.length; i += 1) if (d <= WEITE[i][1]) { const [a, da] = WEITE[i - 1], [b, db] = WEITE[i]; return lerp(a, b, (d - da) / (db - da)); }
      return WEITE.at(-1)[0];
    }
    const weich = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : 0.5 - 0.5 * Math.cos(PI * k));
    function pilotNeu(o = {}) {
      const p = { sicht: 0.1, richtung: 1, weite: 0.03, pause: 0.12, achtsam: 1, geduld: 0.8, neu: 0, aus: 45, saat: 5, streuT: 0.03, doppelt: 0, ...o };
      p.rnd = wuerfel(p.saat * 7919 + 13);
      p.zug = null; p.bereit = 0.3; p.gesehen = new Map(); p.kennt = new Set(["husch"]); p.vx = 0; p.vy = 0;
      return p;
    }
    const gauss = (r) => (r() + r() + r() + r() - 2) * 1.73;
    function pilotWahl(S, p, t) {
      // Was sieht er – und seit wann?
      const im = [];
      const seit = (key, art) => { if (!p.gesehen.has(key)) { const neu = !p.kennt.has(art); p.kennt.add(art); p.gesehen.set(key, t + p.sicht * (0.8 + 0.4 * p.rnd()) + (neu ? p.neu : 0)); } return p.gesehen.get(key) <= t; };
      const verdeckt = (x, y) => { const B = S.bank; if (!B || B.k < 0.6) return false; const a = wurzel((B.x - x) * (B.x - x) + (B.y - y) * (B.y - y)); return a < B.r * 0.85 && !B.loecher.some((l) => (l.x - x) * (l.x - x) + (l.y - y) * (l.y - y) < l.r * l.r); };
      for (const g of S.g) {
        if (g.warn > 0 || S.tick - g.seit < 24 || Math.abs(g.x) > K.XM + 0.2 || g.y > K.YM) continue;
        if (verdeckt(g.x, g.y) && !g.blas) continue;
        if (!seit(g.nr, g.art)) continue;
        const rest = (1 - g.u) * g.T + (K.BLASEN - g.blas) * DT;
        // Wo er sein wird, wenn es knallt.
        const vor = 0.32 + p.aus * 0.0012, vx = (g.x - g.vorX) / DT, vy = (g.y - g.vorY) / DT, f = g.u < 1 ? Math.min(vor, (1 - g.u) * g.T) : 0;
        im.push({ x: g.x + vx * f, y: g.y + vy * f, rest, w: 1 });
      }
      const M = S.mann;
      if (M && !M.weg && S.tick - M.t0 > UNTERWEGS && seit(`m${M.n}-${M.i}`, "mann")) { const o = mannOrt(S, M, M.folge[M.i], S.tick + 34); im.push({ x: o.x, y: o.y, rest: Math.min(6, (M.bis - S.tick) * DT), w: 2.2 }); }
      if (!im.length) return null;
      let best = null, bw = -1e9;
      for (const a of im) {
        // Mitten zwischen Nahe zielen, wenn zwei beisammen sind.
        let x = a.x, y = a.y, n = 1;
        for (const b of im) if (b !== a && (b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y) < 3.2) { x += b.x; y += b.y; n += 1; }
        x /= n; y /= n;
        const d = wurzel((x - K.SX) * (x - K.SX) + (y - K.SY) * (y - K.SY));
        if (d > 7.7 || d < 3.1) continue;
        // Schreckt der Knall Kinder auf?
        let boese = false;
        if (p.achtsam > 0) for (const u of S.u) for (const [ox, oy, r] of UR[u.art]) { const ux = u.x + (ox + u.v * 0.35) * u.s, ab = wurzel((ux - x) * (ux - x) + (oy - y) * (oy - y)); if (!u.flieht && ab < K.RK * 0.9 + r * 0.6 + 0.25) boese = p.achtsam >= 1 || p.rnd() < p.achtsam; }
        if (boese) continue;
        const wert = 9 / (0.7 + a.rest) + n * n * 0.9 * a.w - Math.max(0, d - 6.6) * 2 - Math.max(0, 4 - d) * 2;
        // Noch weit weg: warten, bis sie beisammen sind.
        if (a.rest > 2.2 + 3 * p.geduld && n < 2 && d > 6.4) continue;
        if (wert > bw) { bw = wert; best = { x, y }; }
      }
      return best;
    }
    // Wo der Finger des Piloten zur Zeit t (s) ist: Weg seit dem Beginn (Bildpunkte, y nach oben).
    function pilotFinger(S, p, t, wohin) {
      const z = p.zug;
      if (z) {
        const s = t - z.t0; let d = -z.aus * weich(s / z.aT);
        d += z.vor * weich((s - z.aT) / z.vT) - z.rk * weich((s - z.aT - z.vT) / z.rT);
        wohin.x = z.x + z.c * d; wohin.y = z.y + z.s * d;
        if (z.doppel) { const e = weich((s - z.aT - z.vT - z.dW) / z.dT); wohin.x -= z.c * z.vor * 1.05 * e; wohin.y -= z.s * z.vor * 1.05 * e; }
        if (s > z.ganz) { p.zug = null; p.bereit = t + p.pause * (0.6 + 0.8 * p.rnd()); p.fx = wohin.x; p.fy = wohin.y; }
        return;
      }
      wohin.x = p.fx || 0; wohin.y = p.fy || 0;
      if (t < p.bereit || S.aus) return;
      const ziel = pilotWahl(S, p, t);
      if (!ziel) return;
      const wx = S.wind * G.WIND * 0.9 * (p.windAhnung ?? 1);
      const dx = ziel.x - wx - K.SX, dy = ziel.y - K.SY, d = wurzel(dx * dx + dy * dy);
      const w = Math.atan2(dy, dx) + gauss(p.rnd) * p.richtung / 57.3;
      const vor = Math.max(p.schwach ?? 60, zugFuer(d) * (1 + gauss(p.rnd) * p.weite)), n = () => 1 + gauss(p.rnd) * p.streuT;
      const aT = 0.15 * n(), vT = 0.12 * n(), rT = 0.14 * n(), doppel = p.doppelt > p.rnd();
      p.zug = { t0: t, x: p.fx || 0, y: p.fy || 0, c: Math.cos(w), s: Math.sin(w), aus: p.aus * n(), aT, vor, vT, rk: doppel ? 0 : vor * 0.4, rT, doppel, dW: 0.05, dT: 0.12, ganz: aT + vT + rT + (doppel ? 0.2 : 0.02), ziel };
    }

    return {
      K, G, GN, DT, sinus, klemm, lerp, wuerfel, kurve, PLAN, typVon, neueWelt, welle, neuerLauf, schritt, brennen, mannOrt, UNTERWEGS, UR, RAD,
      geisselNeu, handZieht, geisselTeil, alsZahl, ausZahl, pilotNeu, pilotFinger, zugFuer,
    };
  }
  // --- Kern: Ende ---

  const kern = kernBauen();
  const { K, G } = kern;
  const TAU = Math.PI * 2;
  const clamp = kern.klemm, lerp = kern.lerp;
  const weich = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
  const naeher = (v, ziel, k) => v + (ziel - v) * Math.min(1, k);

  const TOP_COUNT = 5;
  const ENDE_MS = 1150;           // so lange sieht man den Schluss, bevor die Tafel kommt
  const HAND_Q = 60;              // die Hand in der Aufzeichnung: 1/60 Einheit
  // Was neu kommt, steht kurz oben – einmal je Runde.
  const ANSAGEN = {
    paar: "Zwei mit einem Knall: 1 + 2 Punkte",
    maske: "Die Holzmaske braucht zwei Knalle",
    schnell: "Es pfeift: Einer kommt schnell und im Bogen",
    kinder: "Kinder mit Räbeliechtli – ja nicht treffen!",
    mann: "Der Wilde Mann: Triff die Glocke, die leuchtet",
    wind: "Westwind! Er drückt die Geissel ab",
    nebel: "Eine Nebelbank: Knall sie auf",
    stern: "Die Sternsinger – nicht treffen!",
    hund: "Der Hund ist los – nicht treffen!",
  };
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.geisselchloepfer", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null,                // der Lauf des Kerns
    P: null,                // die Geissel
    demo: null,             // vor dem Start: ein Lauf, der sich selbst vorführt
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der die Runde endete
    dauer: 0,               // die Spielzeit (ms), zu der sie endete
    zeit: 0,                // die Bildzeit (s) – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    restG: 0,               // dasselbe für die Geissel (s)
    knallWartet: null,      // ein Knall der Geissel, der auf den nächsten Schritt wartet
    probe: 0,               // was die Aufzeichnung in diesen drei Schritten bekommt (c)
    schauC: 0,              // beim Zuschauen: der Knall in diesen drei Schritten
    ziel: null,             // beim Zuschauen: wohin die Spitze geführt wird { x, y, ms }
    ort: { a: 0, b: 0, c: 0 },
    licht: [1, 1, 1],       // wie hell jede Laterne im Bild ist
    amb: 1,                 // wie hell der Platz ist
    dichte: 1,              // wie dicht der Nebel ist
    windBild: 0,
    stoss: 0,               // Rütteln
    blitz: { x: 0, y: 0, k: 0, w: 0.3 },
    mannDa: 0,
    ansage: null,
    angesagt: new Set(),
    letzterKnall: 0,        // Bildzeit des letzten Knalls (für die Hinweise)
    zischt: 0,
    halt: 0,                // so lange (s) steht der Platz nach einem wuchtigen Treffer still
    leer: 0,                // Weg des Fingers (px) seit dem letzten Knall (für die Hinweise)
    neuling: true,
    beruehrung: false,
    autopilot: null,
    autopilotArt: {},
  };
  // Der Finger (oder die Maus): sein Weg seit dem letzten Bild, in CSS-Pixeln.
  const finger = { id: null, x: 0, y: 0, dx: 0, dy: 0, maus: false };
  // Tasten: Richtung (rad) und Weite des Schlags
  const tasten = { w: Math.PI / 2, d: 5.4, links: false, rechts: false, hoch: false, runter: false, aktiv: 0, p: null, wo: { x: 0, y: 0 } };

  let shell = null;
  let feld = null;
  let canvas = null;
  let hud = null;            // Schrift (2D, meist leer)
  let g = null;
  let frame = null;
  let last = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;

  const lauf = () => state.demo?.S || state.S;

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
  function ton(id, o = {}, pause = 50) {
    if (state.demo) return;
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }
  let klNacht = null, klMann = null;
  function kulisseAn() {
    kulisseAus();
    klNacht = klang()?.kulisse?.("geisselchloepfer.nacht", { laut: 0.5 }) || null;
    klMann = klang()?.kulisse?.("geisselchloepfer.mann", { laut: 0 }) || null;
  }
  function kulisseAus() {
    klNacht?.stop(); klMann?.stop();
    klNacht = null; klMann = null;
  }
  function klangTakt() {
    if (!klNacht && !klMann) return;
    const w = Math.abs(state.windBild), aus = state.phase === "ende" ? 0 : 1;
    klNacht?.laut?.(aus * (0.4 + 0.5 * w));
    klNacht?.setze?.(clamp(0.15 + 0.75 * w, 0, 1));
    const M = state.S?.mann, da = M && !M.weg && !state.endet;
    klMann?.laut?.(aus * (da ? 0.75 * state.mannDa : 0));
    klMann?.setze?.(da ? clamp((state.S.tick - M.t0) / (M.bis - M.t0), 0, 1) : 0);
  }

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  // m: CSS-Pixel je Einheit; (ox, oy): wo die Welt ihren Punkt (0, 0) hat, der
  // Boden unter dem Chlöpfer; L, R, T, B: was zu sehen ist; pw, ph: Bildpunkte
  // (dpr mal Güte); hd: Schärfe der Schrift.
  const view = {
    dpr: 1, cssW: 0, cssH: 0, frei: 0, pw: 0, ph: 0, m: 36, ox: 0, oy: 0, L: 0, R: 0, T: 0, B: 0, hoch: true, hd: 1, mW: 0, mH: 0,
    guete: 1, langsam: 0, schnell: 0, schnitt: 0.016, vorher: 0, seit: 0, zaeh: 0, wieder: 0, fest: false,
  };
  const X = (x) => view.ox + x * view.m;
  const Y = (y) => view.oy - y * view.m;

  function buildPlatz() {
    const platz = shell.el("div", "gei-platz");
    feld = shell.el("div", "gei-feld");
    if (gl && view.zaeh > 2.5) auf2d();
    if (!canvas) grafikStarten();
    if (!hud) {
      hud = document.createElement("canvas");
      hud.className = "gei-hud";
      hud.setAttribute("aria-hidden", "true");
      g = hud.getContext("2d");
    }
    feld.append(canvas, hud);
    platz.append(feld);
    return platz;
  }

  let sicherPx = null;
  function sicherUnten() {
    if (sicherPx !== null) return sicherPx;
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;left:0;bottom:0;width:0;height:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none";
    document.body.append(probe);
    sicherPx = probe.offsetHeight || 0;
    probe.remove();
    return sicherPx;
  }

  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight);
    // Auf der Grafikkarte höchstens gut drei Millionen Bildpunkte, ohne sie
    // deutlich weniger (dann malt der Prozessor).
    const dpr = clamp(Math.min(shellApi.geraetDpr(), Math.sqrt((gl ? 3.0e6 : 0.7e6) / (cssW * cssH))), 0.7, 2);
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && cssW === view.mW && cssH === view.mH;
    const frei = laeuft ? view.frei : Math.min(cssH * 0.3, shell?.frei?.(feld) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return;
    const andere = cssW !== view.mW || cssH !== view.mH || frei !== view.frei || !szene;
    Object.assign(view, { cssW, cssH, dpr, frei, mW: cssW, mH: cssH });
    view.pw = Math.max(2, Math.round(cssW * dpr * view.guete));
    view.ph = Math.max(2, Math.round(cssH * dpr * view.guete));
    const sicher = Math.min(48, sicherUnten());
    view.hoch = cssH - frei > cssW * 1.12;
    if (view.hoch) {
      // Hochkant trägt die Breite das Feld; unter dem Platz liegt Schnee für den Finger.
      view.m = Math.min(cssW / (2 * K.XM + 0.1), (cssH - frei - sicher) / (K.YM + 2.9));
      view.oy = Math.min(Math.max(frei + (K.YM + 0.15) * view.m, cssH * 0.705), cssH - sicher - 2.6 * view.m);
    } else {
      view.m = Math.min((cssH - frei - sicher) / (K.YM + 1.75), cssW / (2 * K.XM + 0.6));
      view.oy = cssH - sicher - 1.45 * view.m;
    }
    view.ox = cssW / 2;
    view.L = -view.ox / view.m; view.R = (cssW - view.ox) / view.m; view.T = view.oy / view.m; view.B = -(cssH - view.oy) / view.m;
    if (canvas.width !== view.pw) canvas.width = view.pw;
    if (canvas.height !== view.ph) canvas.height = view.ph;
    view.hd = Math.min(2, Math.max(1, shellApi.geraetDpr()));
    const hw = Math.round(cssW * view.hd), hh = Math.round(cssH * view.hd);
    if (hud.width !== hw) hud.width = hw;
    if (hud.height !== hh) hud.height = hh;
    hudVoll = true;
    if (andere) { nebelBauen(); szeneMalen(); }
  }

  // Die Güte: Bleiben Bilder länger aus, malt das Spiel mit weniger Bildpunkten.
  function gueteTakt(sekunden) {
    if (view.fest || state.phase === "bereit" || sekunden > 0.2 || document.hidden) { view.langsam = 0; return; }
    view.schnitt += (sekunden - view.schnitt) * 0.06;
    // Hat weniger Auflösung nichts gebracht und kommt genau jedes zweite Bild,
    // spart das Gerät Strom (30 Bilder je Sekunde): zurück zur vollen Schärfe.
    if (view.vorher) {
      view.seit += sekunden;
      if (view.seit > 1.3) {
        if (view.schnitt > 0.0315 && view.schnitt < 0.0352 && view.schnitt > view.vorher * 0.93) { view.guete = 1; view.fest = true; view.cssW = 0; }
        view.vorher = 0;
      }
      return;
    }
    if (sekunden > 0.0215) view.langsam += sekunden;
    else view.langsam = Math.max(0, view.langsam - sekunden * 0.6);
    if (sekunden < 0.0185) view.schnell += sekunden; else view.schnell = 0;
    let neu = view.guete;
    if (gl && view.guete < 0.5 && sekunden > 0.036) view.zaeh += sekunden;
    if (view.langsam > 0.9) { neu = Math.max(0.45, view.guete * 0.82); if (neu < view.guete) { view.vorher = view.schnitt; view.seit = 0; } }
    else if (view.schnell > 12 && view.guete < 0.99 && view.wieder < 1) { neu = Math.min(1, view.guete / 0.82); view.wieder += 1; }
    if (neu === view.guete) return;
    view.guete = neu; view.langsam = 0; view.schnell = 0; view.cssW = 0;
  }

  // ---------------------------------------------------------------------------
  // Vorgemaltes: der Platz (als Kanäle, die der Shader einfärbt) und der Bogen
  // mit allen Figuren. Feste Würfel: jedes Mal gleich.
  // ---------------------------------------------------------------------------
  function leinwand(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    return c;
  }
  // Ein weicher, geschlossener Umriss durch die Punkte (Mittelpunkte als Anker).
  function weichWeg(c, p) {
    const n = p.length / 2;
    c.beginPath();
    c.moveTo((p[0] + p[2 * n - 2]) / 2, (p[1] + p[2 * n - 1]) / 2);
    for (let i = 0; i < n; i += 1) { const j = (i + 1) % n; c.quadraticCurveTo(p[2 * i], p[2 * i + 1], (p[2 * i] + p[2 * j]) / 2, (p[2 * i + 1] + p[2 * j + 1]) / 2); }
    c.closePath();
  }
  const weichForm = (c, farbe, p) => { c.fillStyle = farbe; weichWeg(c, p); c.fill(); };
  function eckForm(c, farbe, p) { c.fillStyle = farbe; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath(); c.fill(); }
  function zug(c, farbe, b, p, kappe = "round") { c.strokeStyle = farbe; c.lineWidth = b; c.lineCap = kappe; c.lineJoin = "round"; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); }
  function rund(c, farbe, x, y, rx, ry = rx, w = 0) { c.fillStyle = farbe; c.beginPath(); c.ellipse(x, y, rx, ry, w, 0, TAU); c.fill(); }

  // Der Platz. Rot: wie hell (Schnee 1, Schatten 0; am Himmel: Sterne), Grün:
  // eigenes Licht (Fenster), Blau: wie nah (0 Himmel, 0.25 Berg … 1 vorne).
  const f3 = (hell, licht, nah) => `rgb(${Math.round(clamp(hell, 0, 1) * 255)},${Math.round(clamp(licht, 0, 1) * 255)},${Math.round(nah * 255)})`;
  function platzMalen(c, r) {
    // Einheiten der Welt, y nach oben; L, R: was links und rechts zu sehen ist.
    const L = view.L - 0.3, R = view.R + 0.3, OBEN = view.T + 0.5, UNTEN = view.B - 0.5;
    c.fillStyle = f3(0, 0, 0); c.fillRect(L, UNTEN, R - L, OBEN - UNTEN);
    for (let i = 0; i < 150; i += 1) { const x = L + r() * (R - L), y = 7 + r() * (OBEN - 7), g = 0.012 + r() * r() * 0.03; c.globalAlpha = 0.35 + 0.65 * r(); rund(c, f3(1, 0, 0), x, y, g); }
    c.globalAlpha = 1;
    // Ein Berg: Grat links, Gipfel, Grat rechts; helle Schneebänder, dunkler Fels.
    const berg = (grat, fuss, nah, hell) => {
      const n = grat.length / 2;
      const p = [grat[0], fuss, ...grat, grat[2 * n - 2], fuss];
      c.save(); c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.closePath();
      c.fillStyle = f3(hell * 0.62, 0, nah); c.fill(); c.clip();
      let gip = 0; for (let i = 1; i < n; i += 1) if (grat[2 * i + 1] > grat[2 * gip + 1]) gip = i;
      const gx = grat[2 * gip], gy = grat[2 * gip + 1];
      // Die Mondseite (links) hell, die andere im Schatten.
      eckForm(c, f3(hell * 0.24, 0, nah), [gx, gy + 0.3, gx + 0.32, gy - 1.1, gx - 0.12, gy - 2.1, gx + 0.5, gy - 3.4, gx + 0.1, fuss, grat[2 * n - 2] + 3, fuss, grat[2 * n - 2] + 3, gy + 1]);
      for (let i = 0; i < 46; i += 1) {
        // Schneebänder, schräg durch den Fels
        const x = grat[0] + r() * (grat[2 * n - 2] - grat[0]), y = fuss + Math.pow(r(), 0.8) * (gy - fuss), l = 0.2 + r() * 0.85, links = x < gx + 0.1;
        c.globalAlpha = 0.35 + 0.5 * r();
        zug(c, f3(hell * (links ? 1 : 0.52), 0, nah), 0.03 + r() * 0.07, [x, y, x + l * 0.6, y - l * (links ? 0.55 : 0.75), x + l, y - l * (links ? 1.15 : 1.4)]);
      }
      for (let i = 0; i < 34; i += 1) { const x = grat[0] + r() * (grat[2 * n - 2] - grat[0]), y = fuss + r() * (gy - fuss); c.globalAlpha = 0.3 + 0.35 * r(); zug(c, f3(hell * 0.13, 0, nah), 0.03 + r() * 0.05, [x, y, x + 0.12 * (r() - 0.3), y - 0.3 - r() * 0.7]); }
      c.globalAlpha = 1;
      c.restore();
    };
    // Kleiner Mythen mit der Haggenspitze links, Grosser Mythen rechts davon.
    const mx = view.hoch ? 0 : -5.2, my = view.hoch ? -0.9 : -3.5;
    berg([-9.6 + mx, 6.8, -7.6 + mx, 8.6, -6.9 + mx, 9.7 + my, -6.3 + mx, 9.0 + my, -5.2 + mx, 10.6 + my, -4.55 + mx, 12.5 + my, -4.2 + mx, 11.9 + my, -3.8 + mx, 12.75 + my, -3.2 + mx, 11.2 + my, -2.2 + mx, 9.2, -0.6 + mx, 7.2, 0.4, 5.6], 4, 0.2, 0.85);
    berg([-3.2 + mx, 5.2, -1.6 + mx, 7.6, -0.5 + mx, 9.4 + my * 0.5, 0.35 + mx, 11.5 + my, 0.95 + mx, 13.4 + my, 1.3 + mx, 14.35 + my, 1.72 + mx, 13.9 + my, 2.3 + mx, 12.2 + my, 3.2 + mx, 10.5 + my, 4.3 + mx, 8.8, 6.4 + mx, 7.2, 9.5, 6.2, 13, 5.2], 4, 0.24, 1);
    // Der Wald am Hang
    const tannen = (y0, y1, hoch, nah, hell, schritt) => { for (let x = L - 0.5; x < R + 0.5; x += schritt * (0.6 + 0.8 * r())) { const y = y0 + (y1 - y0) * (0.5 + 0.5 * Math.sin(x * 0.7 + y0 * 3)), h = hoch * (0.6 + 0.7 * r()), b = h * 0.24; for (let s = 0; s < 3; s += 1) { const u = s / 3, yy = y + h * u * 0.8; eckForm(c, f3(hell * (0.7 + 0.3 * s), 0, nah), [x - b * (1 - u * 0.62), yy, x, yy + h * 0.5, x + b * (1 - u * 0.62), yy]); } zug(c, f3(hell * 4.5, 0, nah), 0.022, [x - b * 0.45, y + h * 0.42, x, y + h * 1.02]); } };
    c.fillStyle = f3(0.42, 0, 0.32); c.fillRect(L, 1, R - L, 4.6); tannen(4.6, 5.9, 1.0, 0.32, 0.1, 0.42);
    c.fillStyle = f3(0.5, 0, 0.4); c.fillRect(L, 1, R - L, 3.4); tannen(3.6, 4.5, 0.9, 0.4, 0.08, 0.7);

    // Ein Schwyzer Haus: steiles Giebeldach unter Schnee, Klebdächer, Reihenfenster.
    const haus = (x, y, b, h, dach, nah, o = {}) => {
      const wand = f3(o.wand ?? 0.2, 0, nah), schnee = f3(0.93, 0, nah), dunkel = f3(0.05, 0, nah), balken = f3((o.wand ?? 0.2) * 0.55, 0, nah), hb = b / 2;
      eckForm(c, wand, [x - hb, y, x - hb, y + h, x, y + h + dach, x + hb, y + h, x + hb, y]);
      for (let k = 0.28; k < h; k += 0.28) zug(c, balken, 0.018, [x - hb, y + k, x + hb, y + k], "butt");
      // Dach mit dickem Schnee, die rechte Seite im Schatten
      zug(c, dunkel, 0.16, [x - hb - 0.24, y + h - 0.26, x, y + h + dach + 0.02, x + hb + 0.24, y + h - 0.26], "butt");
      weichForm(c, schnee, [x - hb - 0.34, y + h - 0.2, x - hb * 0.5, y + h + dach * 0.52, x - 0.08, y + h + dach + 0.28, x + 0.08, y + h + dach + 0.28, x + hb * 0.5, y + h + dach * 0.52 + 0.24, x + hb + 0.36, y + h - 0.14, x + hb + 0.3, y + h - 0.26, x, y + h + dach + 0.02, x - hb - 0.3, y + h - 0.28]);
      zug(c, f3(0.5, 0, nah), 0.09, [x + 0.12, y + h + dach + 0.1, x + hb + 0.28, y + h - 0.16]);
      const reihe = (yy, n, licht) => { const w = Math.min(0.24, b / (n * 1.9)); for (let i = 0; i < n; i += 1) { const fx = x + (i - (n - 1) / 2) * w * 1.75; c.fillStyle = dunkel; c.fillRect(fx - w * 0.6, yy - 0.03, w * 1.2, w * 1.5 + 0.06); const an = licht > r(); c.fillStyle = f3(an ? 0.6 : 0.12, an ? 0.55 + 0.45 * r() : 0, nah); c.fillRect(fx - w * 0.46, yy, w * 0.92, w * 1.5); if (an) { c.fillStyle = dunkel; c.fillRect(fx - 0.012, yy, 0.024, w * 1.5); c.fillRect(fx - w * 0.46, yy + w * 0.75, w * 0.92, 0.022); } c.fillStyle = schnee; c.fillRect(fx - w * 0.66, yy - 0.05, w * 1.32, 0.035); } };
      const g = Math.max(1, Math.round(h / 0.95));
      for (let e = 0; e < g; e += 1) { const yy = y + 0.38 + e * (h / g); reihe(yy, Math.max(2, Math.round(b / 0.55)), o.licht ?? 0.45); if (e) { eckForm(c, dunkel, [x - hb - 0.1, yy - 0.2, x + hb + 0.1, yy - 0.2, x + hb + 0.04, yy - 0.12, x - hb - 0.04, yy - 0.12]); zug(c, schnee, 0.06, [x - hb - 0.08, yy - 0.1, x + hb + 0.08, yy - 0.1]); } }
      if (dach > 0.8) reihe(y + h + dach * 0.22, 2, o.licht ?? 0.45);
      if (o.kamin) { c.fillStyle = f3(0.15, 0, nah); c.fillRect(x + hb * 0.4, y + h + dach * 0.5, 0.2, 0.62); c.fillStyle = schnee; c.fillRect(x + hb * 0.4 - 0.04, y + h + dach * 0.5 + 0.6, 0.28, 0.1); }
    };
    const w = R - L;
    // Hintere Reihe, dann die Kirche, dann die Häuser am Platz
    for (let x = L - 0.6; x < R + 1; x += 1.5 + r() * 0.5) haus(x, 1.5, 1.25 + r() * 0.35, 1.5 + r() * 0.7, 0.8 + r() * 0.4, 0.5, { wand: 0.24 + r() * 0.1, licht: 0.35 });
    if (view.hoch) kirche(c, r, 2.35, 1.3, 0.56);
    else { c.save(); c.translate(6.6, 1.3); c.scale(0.88, 0.88); kirche(c, r, 0, 0, 0.56); c.restore(); }
    const nahe = view.hoch
      ? [[-4.6, 2.0, 2.0, 1.25], [-2.55, 1.75, 1.55, 1.0], [4.75, 1.9, 2.1, 1.3]]
      : [[-9.6, 2.3, 2.6, 1.5], [-7.0, 2.1, 2.0, 1.3], [-4.7, 1.95, 1.7, 1.15], [-2.7, 1.7, 1.5, 0.95], [2.75, 1.7, 1.45, 0.95], [4.9, 1.95, 1.7, 1.2], [8.6, 2.2, 1.7, 1.3], [11.0, 2.3, 2.5, 1.5]];
    for (const [x, b, h, d] of nahe) haus(x, 1.0, b, h, d, 0.66, { wand: 0.15, licht: 0.6, kamin: true });
    if (!view.hoch) for (const s of [-1, 1]) for (let x = s < 0 ? 12.1 : 13.4; x < R + 1.5; x += 2.45) haus(s * x, 1.0, 2.1 + r() * 0.4, 1.9 + r() * 0.8, 1.2 + r() * 0.4, 0.66, { wand: 0.15, licht: 0.6, kamin: true });
    // Der Platz: Schnee, nach vorne heller, mit Spuren
    { const v = c.createLinearGradient(0, 1.35, 0, UNTEN); v.addColorStop(0, f3(0.55, 0, 0.66)); v.addColorStop(0.28, f3(0.72, 0, 0.84)); v.addColorStop(0.6, f3(0.62, 0, 0.96)); v.addColorStop(1, f3(0.4, 0, 1)); c.fillStyle = v; c.beginPath(); c.moveTo(L, UNTEN); c.lineTo(L, 1.05); for (let x = L; x <= R + 0.3; x += 0.6) c.lineTo(x, 1.08 + 0.07 * Math.sin(x * 1.7) + 0.04 * Math.sin(x * 4.1)); c.lineTo(R + 0.3, UNTEN); c.closePath(); c.fill(); }
    for (let i = 0; i < 70; i += 1) { const u = Math.pow(r(), 0.7), y = 0.9 - u * (0.9 - UNTEN), x = L + r() * w, s = 0.4 + u * 2; c.globalAlpha = 0.16 + 0.14 * r(); rund(c, f3(r() < 0.55 ? 0.95 : 0.34, 0, 0.8 + 0.2 * u), x, y, 0.5 * s * (0.5 + r()), 0.035 * s); }
    c.globalAlpha = 1;
    // Fussspuren, die zum Chlöpfer führen
    for (let i = 0; i < 16; i += 1) { const u = i / 16, y = 0.75 - Math.pow(u, 1.5) * 1.0 - (i > 9 ? (i - 9) * 0.03 : 0), x = -2.2 + u * 2.0 + (i % 2 ? 0.1 : -0.1); rund(c, f3(0.3, 0, 0.9), x, y, 0.09 * (0.6 + u), 0.035 * (0.6 + u)); }
    brunnen(c);
    for (const s of [-1, 1]) pfosten(c, s);
    // Eine alte Schlittenspur zieht nach vorne, daran steht der Schlitten selbst.
    for (const s of [0, 0.34]) { c.globalAlpha = 0.5; zug(c, f3(0.3, 0, 0.95), 0.05, [2.4 + s, 0.55, 2.9 + s * 1.2, -0.3, 2.5 + s * 1.6, -1.6, 1.2 + s * 2.4, -3.2, -0.6 + s * 3.4, UNTEN]); c.globalAlpha = 0.35; zug(c, f3(0.98, 0, 0.95), 0.03, [2.46 + s, 0.55, 2.96 + s * 1.2, -0.3, 2.56 + s * 1.6, -1.6, 1.26 + s * 2.4, -3.2, -0.54 + s * 3.4, UNTEN]); }
    c.globalAlpha = 1;
    { const x = view.hoch ? 2.5 : 3.6, y = view.hoch ? -1.15 : 0.05, h = f3(0.08, 0, 0.97), l = f3(0.34, 0, 0.97), w0 = f3(1, 0, 0.97); rund(c, f3(0.32, 0, 0.95), x + 0.75, y - 0.02, 1.05, 0.1); zug(c, h, 0.07, [x - 0.1, y + 0.62, x - 0.02, y + 0.22, x + 0.2, y + 0.06, x + 1.6, y + 0.06]); for (const q of [0.45, 0.95, 1.4]) zug(c, h, 0.06, [x + q, y + 0.07, x + q, y + 0.4]); zug(c, l, 0.09, [x + 0.12, y + 0.42, x + 1.68, y + 0.42]); weichForm(c, w0, [x + 0.1, y + 0.45, x + 0.5, y + 0.6, x + 1.2, y + 0.58, x + 1.7, y + 0.45, x + 0.9, y + 0.44]); }
    // Vorne am Rand: ein Tannenast voller Schnee und ein Holzzaun, ganz nah
    if (view.hoch) for (const s of [-1, 1]) for (let i = 0; i < 3; i += 1) { const y = UNTEN + 0.9 + i * 0.75, x = s * (view.R + 0.15); weichForm(c, f3(0.06, 0, 1), [x, y + 0.36, x - s * 0.9, y + 0.12, x - s * (1.75 - 0.3 * i), y - 0.28, x - s * 0.9, y - 0.22, x, y - 0.12]); weichForm(c, f3(0.86, 0, 1), [x, y + 0.42, x - s * 0.8, y + 0.22, x - s * (1.45 - 0.3 * i), y - 0.12, x - s * 0.8, y + 0.04, x, y + 0.12]); }
  }
  // St. Martin: Turm mit Uhr, Glockenstube und barocker Haube, das Schiff daneben.
  function kirche(c, r, x, y, nah) {
    const wand = f3(0.44, 0, nah), schatten = f3(0.2, 0, nah), dunkel = f3(0.04, 0, nah), schnee = f3(0.95, 0, nah), haube = f3(0.13, 0, nah);
    eckForm(c, wand, [x + 0.5, y, x + 0.5, y + 2.7, x + 1.0, y + 4.0, x + 3.4, y + 4.0, x + 3.9, y + 2.7, x + 3.9, y]);
    eckForm(c, schnee, [x + 0.4, y + 2.62, x + 0.95, y + 4.12, x + 3.45, y + 4.12, x + 4.05, y + 2.62]);
    for (let i = 0; i < 3; i += 1) { c.fillStyle = f3(0.7, 0.85, nah); c.beginPath(); c.ellipse(x + 1.45 + i * 0.85, y + 1.75, 0.15, 0.17, 0, 0, TAU); c.rect(x + 1.3 + i * 0.85, y + 0.8, 0.3, 0.95); c.fill(); }
    c.fillStyle = wand; c.fillRect(x - 0.62, y, 1.24, 6.3);
    c.fillStyle = schatten; c.fillRect(x + 0.18, y, 0.44, 6.3);
    for (const h of [2.6, 4.35, 6.2]) { c.fillStyle = schatten; c.fillRect(x - 0.7, y + h, 1.4, 0.1); c.fillStyle = schnee; c.fillRect(x - 0.72, y + h + 0.1, 1.44, 0.06); }
    // Uhr und Schallfenster
    rund(c, f3(0.8, 0.5, nah), x - 0.05, y + 3.6, 0.4); rund(c, dunkel, x - 0.05, y + 3.6, 0.34); rund(c, f3(0.75, 0.35, nah), x - 0.05, y + 3.6, 0.3); zug(c, dunkel, 0.04, [x - 0.05, y + 3.6, x - 0.05, y + 3.84]); zug(c, dunkel, 0.04, [x - 0.05, y + 3.6, x + 0.1, y + 3.52]);
    for (const s of [-0.3, 0.12]) { c.fillStyle = dunkel; c.beginPath(); c.ellipse(x + s + 0.05, y + 5.6, 0.13, 0.16, 0, 0, TAU); c.rect(x + s - 0.08, y + 4.8, 0.26, 0.8); c.fill(); }
    // Die Haube: Bauch, Laterne, Zwiebel, Kreuz
    weichForm(c, haube, [x - 0.78, y + 6.3, x - 0.74, y + 6.75, x - 0.38, y + 7.25, x - 0.2, y + 7.7, x + 0.2, y + 7.7, x + 0.38, y + 7.25, x + 0.74, y + 6.75, x + 0.78, y + 6.3]);
    weichForm(c, schnee, [x - 0.76, y + 6.45, x - 0.66, y + 6.9, x - 0.3, y + 7.35, x - 0.14, y + 7.7, x - 0.02, y + 7.4, x - 0.12, y + 6.95, x - 0.3, y + 6.6, x - 0.5, y + 6.45]);
    c.fillStyle = dunkel; c.fillRect(x - 0.2, y + 7.6, 0.4, 0.62); c.fillStyle = f3(0.6, 0.6, nah); c.fillRect(x - 0.1, y + 7.68, 0.2, 0.42);
    weichForm(c, haube, [x - 0.3, y + 8.2, x - 0.34, y + 8.5, x - 0.12, y + 8.8, x - 0.03, y + 9.6, x + 0.03, y + 9.6, x + 0.12, y + 8.8, x + 0.34, y + 8.5, x + 0.3, y + 8.2]);
    weichForm(c, schnee, [x - 0.3, y + 8.35, x - 0.26, y + 8.6, x - 0.1, y + 8.82, x - 0.02, y + 9.2, x + 0.0, y + 8.7, x - 0.12, y + 8.45]);
    zug(c, dunkel, 0.045, [x, y + 9.5, x, y + 10.15]); zug(c, dunkel, 0.045, [x - 0.14, y + 9.95, x + 0.14, y + 9.95]);
  }
  // Der Dorfbrunnen hinter dem Chlöpfer: Becken, Säule, zuoberst die mittlere Laterne.
  function brunnen(c) {
    const n = 0.84, stein = f3(0.36, 0, n), hell = f3(0.66, 0, n), dunkel = f3(0.1, 0, n), schnee = f3(1, 0, n);
    rund(c, f3(0.32, 0, 0.8), 0.1, 0.32, 2.15, 0.24);
    eckForm(c, stein, [-1.75, 1.15, -1.55, 0.35, 1.55, 0.35, 1.75, 1.15]); eckForm(c, dunkel, [0.5, 1.15, 0.45, 0.35, 1.55, 0.35, 1.75, 1.15]);
    for (const x of [-1.05, -0.35, 0.35, 1.05]) zug(c, dunkel, 0.03, [x * 1.08, 1.12, x, 0.4]);
    weichForm(c, schnee, [-1.92, 1.12, -1.7, 1.36, -0.8, 1.42, 0.1, 1.36, 0.9, 1.44, 1.75, 1.34, 1.92, 1.12, 1.0, 1.1, 0, 1.14, -1.0, 1.1]);
    c.fillStyle = stein; c.fillRect(-0.2, 1.2, 0.4, 5.0); c.fillStyle = hell; c.fillRect(-0.2, 1.2, 0.12, 5.0); c.fillStyle = dunkel; c.fillRect(0.1, 1.2, 0.1, 5.0);
    for (const y of [2.1, 4.3, 5.95]) { c.fillStyle = hell; c.fillRect(-0.3, y, 0.6, 0.14); c.fillStyle = schnee; c.fillRect(-0.3, y + 0.14, 0.6, 0.06); }
    eckForm(c, stein, [-0.24, 6.2, -0.46, 6.55, 0.46, 6.55, 0.24, 6.2]); weichForm(c, schnee, [-0.52, 6.54, -0.4, 6.68, 0, 6.72, 0.4, 6.68, 0.52, 6.54, 0, 6.5]);
    zug(c, dunkel, 0.09, [-0.15, 3.1, -0.75, 3.0, -0.8, 2.86]); zug(c, dunkel, 0.09, [0.15, 3.1, 0.75, 3.0, 0.8, 2.86]);
    // Eiszapfen
    for (let i = 0; i < 9; i += 1) { const x = -1.6 + i * 0.4; eckForm(c, f3(0.95, 0, n), [x, 1.14, x + 0.1, 1.14, x + 0.05, 1.14 - 0.12 - 0.13 * ((i * 7) % 3)]); }
  }
  // Ein Laternenpfosten mit geschmiedetem Arm; die Laterne selbst hängt als Bild daran.
  function pfosten(c, s) {
    const n = 0.9, x = s * 5.02, holz = f3(0.13, 0, n), schnee = f3(1, 0, n);
    rund(c, f3(0.3, 0, 0.86), x, 0.12, 0.7, 0.1);
    zug(c, holz, 0.2, [x, 0.1, x, 4.75], "butt"); zug(c, f3(0.42, 0, n), 0.05, [x - 0.07, 0.1, x - 0.07, 4.75], "butt");
    zug(c, holz, 0.1, [x, 4.45, s * 4.1, 4.45]); zug(c, holz, 0.07, [x, 3.75, s * 4.55, 4.42]);
    c.strokeStyle = holz; c.lineWidth = 0.05; c.beginPath(); c.arc(s * 4.62, 4.2, 0.16, 0, TAU); c.stroke();
    zug(c, holz, 0.035, [s * 4.2, 4.45, s * 4.2, 4.1]);
    weichForm(c, schnee, [x - 0.2, 4.72, x - 0.16, 4.95, x, 5.0, x + 0.16, 4.95, x + 0.2, 4.72]); weichForm(c, schnee, [s * 4.05, 4.48, s * 4.5, 4.58, s * 4.95, 4.5, s * 4.95, 4.47, s * 4.5, 4.46]);
    weichForm(c, schnee, [x - 0.55, 0.05, x - 0.25, 0.34, x + 0.2, 0.36, x + 0.55, 0.05]);
  }

  // ---------------------------------------------------------------------------
  // Der Bogen: alle Figuren und Lichter in einem Bild
  // ---------------------------------------------------------------------------
  const BOGEN = 2048;
  const R = {};
  let bogen = null;
  function bogenMalen() {
    if (bogen) return bogen;
    bogen = leinwand(BOGEN, BOGEN);
    const c = bogen.getContext("2d");
    let px = 2, py = 2, zeile = 0;
    // Ein Feld im Bogen: fn malt mit (0, 0) in der Mitte (oder oben links).
    const mal = (name, w, h, fn, mitte = true) => {
      if (px + w + 2 > BOGEN) { px = 2; py += zeile + 4; zeile = 0; }
      R[name] = [px, py, w, h];
      c.save(); c.beginPath(); c.rect(px, py, w, h); c.clip(); c.translate(px + (mitte ? w / 2 : 0), py + (mitte ? h / 2 : 0));
      fn(c, w, h); c.restore();
      px += w + 4; zeile = Math.max(zeile, h);
    };
    const r = kern.wuerfel(4711);
    const kreisVerlauf = (rad, st) => { const v = c.createRadialGradient(0, 0, 0, 0, 0, rad); for (const [o, a, f = "255,255,255"] of st) v.addColorStop(o, `rgba(${f},${a})`); return v; };
    mal("mann", 645, 750, (x) => { x.scale(0.75, 0.75); mannMalen(x); });
    mal("koerper", 420, 640, (x) => koerperMalen(x));
    mal("stern2", 420, 640, (x) => sternsingerMalen(x));
    mal("kinder0", 380, 420, (x) => kinderMalen(x, 0));
    mal("kinder1", 380, 420, (x) => kinderMalen(x, 1));
    mal("maske", 330, 330, maskeMalen);
    mal("ring", 330, 330, (x) => { const v = x.createRadialGradient(0, 0, 118, 0, 0, 163); v.addColorStop(0, "rgba(255,255,255,0)"); v.addColorStop(0.62, "rgba(255,255,255,0.3)"); v.addColorStop(0.8, "rgba(255,255,255,1)"); v.addColorStop(0.9, "rgba(255,255,255,0.5)"); v.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = v; x.fillRect(-165, -165, 330, 330); });
    mal("stern", 330, 330, (x) => { x.fillStyle = kreisVerlauf(165, [[0, 1], [0.08, 0.9], [0.2, 0.28], [0.5, 0.07], [1, 0]]); x.fillRect(-165, -165, 330, 330); for (let i = 0; i < 14; i += 1) { const w = i / 14 * TAU + r() * 0.2, l = (i % 2 ? 90 : 160) * (0.75 + 0.25 * r()), b = 0.05; const v = x.createLinearGradient(0, 0, Math.cos(w) * l, Math.sin(w) * l); v.addColorStop(0, "rgba(255,255,255,0.95)"); v.addColorStop(1, "rgba(255,255,255,0)"); eckForm(x, v, [Math.cos(w - 1.57) * 5, Math.sin(w - 1.57) * 5, Math.cos(w) * l, Math.sin(w) * l, Math.cos(w + 1.57) * 5, Math.sin(w + 1.57) * 5, -Math.cos(w) * 5 * b, 0]); } });
    mal("schnell", 300, 220, schnellMalen);
    mal("husch", 220, 240, huschMalen);
    mal("glocke", 220, 270, glockeMalen);
    mal("arm", 110, 240, armMalen); mal("unterarm", 110, 260, unterarmMalen); mal("stecken", 60, 260, steckenMalen);
    mal("hund0", 280, 200, (x) => hundMalen(x, 0)); mal("hund1", 280, 200, (x) => hundMalen(x, 1)); mal("hund2", 280, 200, (x) => hundMalen(x, 2));
    mal("laterne", 150, 220, laterneMalen);
    mal("halo", 256, 256, (x) => { x.fillStyle = kreisVerlauf(128, [[0, 1], [0.12, 0.72], [0.3, 0.32], [0.55, 0.1], [0.8, 0.02], [1, 0]]); x.fillRect(-128, -128, 256, 256); });
    // Nebelfetzen: weiche Ballen mit ausgefranstem Rand
    for (let k = 0; k < 3; k += 1) mal(`fetzen${k}`, 220, 220, (x) => { for (let i = 0; i < 46; i += 1) { const w = r() * TAU, d = Math.sqrt(r()) * 58, s = 16 + r() * 32; const X = Math.cos(w) * d, Y = Math.sin(w) * d, v = x.createRadialGradient(X, Y, 0, X, Y, s); v.addColorStop(0, "rgba(255,255,255,0.24)"); v.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = v; x.fillRect(X - s, Y - s, 2 * s, 2 * s); } });
    // Eine Strähne: lang, oben breit, unten ausgefranst
    mal("straehne", 120, 260, (x) => { for (let i = 0; i < 26; i += 1) { const X = (r() - 0.5) * 64, l = 120 + r() * 125, b = 5 + r() * 12; const v = x.createLinearGradient(0, -128, 0, -128 + l); v.addColorStop(0, "rgba(255,255,255,0)"); v.addColorStop(0.15, "rgba(255,255,255,0.32)"); v.addColorStop(1, "rgba(255,255,255,0)"); x.strokeStyle = v; x.lineWidth = b; x.lineCap = "round"; x.beginPath(); x.moveTo(X * 0.7, -112); x.quadraticCurveTo(X + (r() - 0.5) * 30, -128 + l * 0.5, X * 1.25, -128 + l); x.stroke(); } });
    mal("flamme", 64, 110, (x) => { const v = x.createRadialGradient(0, 22, 0, 0, 10, 50); v.addColorStop(0, "rgba(255,255,255,1)"); v.addColorStop(0.35, "rgba(255,226,140,1)"); v.addColorStop(0.75, "rgba(255,150,40,0.85)"); v.addColorStop(1, "rgba(255,90,10,0)"); weichForm(x, v, [0, -54, 13, -18, 22, 14, 14, 42, 0, 50, -14, 42, -22, 14, -13, -18]); });
    mal("kern", 64, 64, (x) => { x.fillStyle = kreisVerlauf(32, [[0, 1], [0.4, 0.95], [0.7, 0.35], [1, 0]]); x.fillRect(-32, -32, 64, 64); });
    mal("funke", 96, 20, (x) => { const v = x.createLinearGradient(-48, 0, 48, 0); v.addColorStop(0, "rgba(255,255,255,0)"); v.addColorStop(0.8, "rgba(255,255,255,1)"); v.addColorStop(1, "rgba(255,255,255,0.6)"); weichForm(x, v, [-48, 0, 20, -6, 46, -3, 46, 3, 20, 6]); });
    mal("flocke", 40, 40, (x) => { x.fillStyle = kreisVerlauf(20, [[0, 1], [0.45, 0.75], [1, 0]]); x.fillRect(-20, -20, 40, 40); });
    mal("schatten", 128, 48, (x) => { x.scale(1, 0.36); x.fillStyle = kreisVerlauf(64, [[0, 0.9, "6,12,34"], [0.5, 0.55, "6,12,34"], [1, 0, "6,12,34"]]); x.fillRect(-64, -64, 128, 128); });
    mal("voll", 12, 12, (x) => { x.fillStyle = "#fff"; x.fillRect(-6, -6, 12, 12); });
    // Ein Band mit weichen Rändern (quer gesehen) für Schnur und Pinselzug
    mal("band", 12, 64, (x) => { const v = x.createLinearGradient(0, -32, 0, 32); v.addColorStop(0, "rgba(255,255,255,0)"); v.addColorStop(0.3, "rgba(255,255,255,0.75)"); v.addColorStop(0.5, "rgba(255,255,255,1)"); v.addColorStop(0.7, "rgba(255,255,255,0.75)"); v.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = v; x.fillRect(-6, -32, 12, 64); });
    mal("glut", 12, 64, (x) => { const v = x.createLinearGradient(0, -32, 0, 32); v.addColorStop(0, "rgba(255,255,255,0)"); v.addColorStop(0.5, "rgba(255,255,255,1)"); v.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = v; x.fillRect(-6, -32, 12, 64); });
    // Ziffern für die Punkte am Ort
    for (const z of "+0123456789") mal(`z${z}`, 68, 96, (x) => { x.font = "900 84px 'Iowan Old Style', Georgia, 'Times New Roman', serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.lineJoin = "round"; x.lineWidth = 11; x.strokeStyle = "rgba(20,14,34,0.88)"; x.strokeText(z, 0, 4); x.fillStyle = "#fff"; x.fillText(z, 0, 4); });
    if (py + zeile > BOGEN) console.error("Bogen zu klein", py + zeile);
    return bogen;
  }

  // Die Figuren. Mondlicht von links oben (Silberblau), die Laternen geben Gold.
  const TIEF = "#0d1330", NACHT = "#1a2450", SILBER = "#dfe8ff", STAHL = "#8fa4d6", GOLDF = "#ffcf6b";
  // Der Chlöpfer von hinten: Hirthemd, schwarzer Hut, Stiefel im Schnee. 150 Bildpunkte je Einheit,
  // die Füsse bei y = 310, die Schulter des Schlagarms bei (30, -80).
  function koerperMalen(c) {
    // Beine und Stiefel
    for (const s of [-1, 1]) { weichForm(c, "#141a3c", [s * 12, 120, s * 78, 118, s * 82, 200, s * 74, 292, s * 34, 296, s * 26, 200]); weichForm(c, "#0a0f28", [s * 30, 252, s * 78, 250, s * 88, 296, s * 84, 312, s * 26, 312, s * 26, 290]); zug(c, "rgba(143,164,214,0.65)", 5, [s < 0 ? -76 : 32, 150, s < 0 ? -78 : 30, 215, s < 0 ? -76 : 34, 250]); }
    // Das Hirthemd: weit, mit Falten, unten gestickt
    const v = c.createLinearGradient(-120, 0, 130, 40); v.addColorStop(0, "#f1f5ff"); v.addColorStop(0.32, "#c3d0f2"); v.addColorStop(0.62, "#7f92c8"); v.addColorStop(1, "#43538f");
    weichForm(c, v, [-40, -128, -92, -104, -104, -30, -112, 60, -124, 158, -60, 176, 0, 170, 62, 178, 122, 156, 112, 60, 104, -30, 88, -106, 40, -128, 0, -134]);
    c.save(); weichWeg(c, [-40, -128, -92, -104, -104, -30, -112, 60, -124, 158, -60, 176, 0, 170, 62, 178, 122, 156, 112, 60, 104, -30, 88, -106, 40, -128, 0, -134]); c.clip();
    for (const [x0, x1, a] of [[-70, -92, 0.34], [-34, -46, 0.4], [6, 4, 0.42], [40, 58, 0.45], [74, 96, 0.4]]) { c.strokeStyle = `rgba(40,54,110,${a})`; c.lineWidth = 9; c.beginPath(); c.moveTo(x0 * 0.6, -60); c.quadraticCurveTo(x0, 60, x1, 176); c.stroke(); c.strokeStyle = `rgba(255,255,255,${a * 0.7})`; c.lineWidth = 4; c.beginPath(); c.moveTo(x0 * 0.6 - 8, -50); c.quadraticCurveTo(x0 - 9, 60, x1 - 9, 176); c.stroke(); }
    // Gürtel mit Messing, gestickter Saum
    zug(c, "#1b2247", 17, [-112, 38, 0, 52, 112, 38], "butt"); for (let i = -3; i <= 3; i += 1) rund(c, GOLDF, i * 30, 50 - Math.abs(i) * 4, 4.5);
    for (let i = 0; i < 13; i += 1) { const x = -112 + i * 18.6; zug(c, "rgba(52,68,128,0.85)", 3, [x, 148, x + 9, 138, x + 18, 148]); }
    c.restore();
    // Kragen / Kapuze
    weichForm(c, "#aebde6", [-58, -122, -30, -92, 0, -84, 34, -92, 60, -122, 30, -142, 0, -148, -30, -142]); zug(c, "rgba(40,54,110,0.6)", 4, [-44, -114, 0, -90, 46, -114]);
    // Der linke Arm in die Hüfte gestemmt
    weichForm(c, "#dbe4fc", [-84, -108, -128, -62, -152, 2, -128, 26, -96, 44, -88, 28, -116, 4, -98, -34, -72, -70]); zug(c, "rgba(64,80,140,0.6)", 5, [-90, -80, -124, -10, -104, 20]);
    rund(c, "#c9a48c", -96, 34, 13);
    // Kopf und Hut
    weichForm(c, "#c39a83", [-25, -196, 25, -196, 28, -150, 12, -134, -12, -134, -28, -150]); weichForm(c, "#241a24", [-29, -198, 29, -198, 31, -166, 18, -150, 0, -146, -18, -150, -31, -166]);
    weichForm(c, "#0b0f26", [-74, -192, -40, -204, 0, -207, 40, -204, 74, -192, 58, -180, 0, -174, -58, -180]); weichForm(c, "#121838", [-40, -196, -42, -246, -20, -262, 0, -256, 22, -262, 42, -246, 40, -196, 0, -188]);
    zug(c, GOLDF, 5, [-39, -207, 0, -200, 39, -207]); zug(c, "rgba(223,232,255,0.8)", 4, [-70, -194, -44, -204, -41, -242, -24, -259]);
    // Gemsbart am Hut
    for (let i = 0; i < 9; i += 1) zug(c, i % 2 ? "#8a7a6a" : "#e9dfcf", 2.4, [32, -214, 38 + i * 4, -256 - 12 * Math.sin(i / 8 * Math.PI) ]);
    // Goldener Saum rechts von den Laternen
    zug(c, "rgba(255,196,96,0.55)", 5, [90, -96, 104, -30, 112, 60, 120, 146]);
  }
  function armMalen(c) { const v = c.createLinearGradient(-40, 0, 40, 0); v.addColorStop(0, "#f1f5ff"); v.addColorStop(0.5, "#a9b9e4"); v.addColorStop(1, "#4d5e9c"); weichForm(c, v, [-26, -116, 26, -116, 40, -70, 34, 20, 30, 112, 0, 118, -30, 112, -34, 20, -40, -70]); zug(c, "rgba(64,80,140,0.5)", 5, [6, -80, 2, 10, 8, 96]); }
  function unterarmMalen(c) { const v = c.createLinearGradient(-40, 0, 40, 0); v.addColorStop(0, "#f7f9ff"); v.addColorStop(0.5, "#b8c6ec"); v.addColorStop(1, "#5a6aa8"); weichForm(c, v, [-28, -126, 28, -126, 34, -60, 38, 40, 22, 66, -22, 66, -38, 40, -34, -60]); zug(c, "#3a4a88", 6, [-30, 50, 0, 58, 30, 50]); weichForm(c, "#d8ae94", [-17, 62, 17, 62, 24, 88, 18, 112, 0, 120, -18, 112, -24, 88]); zug(c, "rgba(110,60,50,0.55)", 3, [-14, 96, 14, 96]); }
  function steckenMalen(c) { zug(c, "#3a2415", 17, [0, 118, 0, -112]); zug(c, "#7a4e2a", 9, [-2, 116, -2, -112]); zug(c, "#c08a4e", 3, [-4, 112, -4, -112]); for (let i = 0; i < 5; i += 1) zug(c, GOLDF, 4, [-8, -96 + i * 9, 8, -92 + i * 9]); }

  // Die kleine rote Maske der Nebelhuschen: hohle Augen, schiefes Grinsen.
  function huschMalen(c) {
    const um = [0, -104, 56, -92, 84, -40, 74, 30, 40, 86, 0, 112, -42, 84, -76, 26, -84, -42, -56, -92];
    weichForm(c, "#2a0a16", um.map((x) => x * 1.05));
    const v = c.createLinearGradient(-70, -70, 70, 80); v.addColorStop(0, "#ff6a4e"); v.addColorStop(0.45, "#d92b2f"); v.addColorStop(1, "#7a1022");
    weichForm(c, v, um.map((x) => x * 0.95));
    for (const s of [-1, 1]) {
      weichForm(c, "#150611", [s * 10, -22, s * 26, -44, s * 58, -46, s * 66, -20, s * 40, -2, s * 18, -4]); rund(c, "#fff6d8", s * 36, -22, 8); rund(c, "rgba(255,246,216,0.35)", s * 36, -22, 16);
      weichForm(c, "#5a0c1a", [s * 6, -38, s * 30, -66, s * 70, -62, s * 62, -52, s * 30, -52]);
      rund(c, "rgba(255,150,120,0.5)", s * 46, 18, 15, 12);
    }
    weichForm(c, "#ff8a68", [-8, -18, 8, -18, 16, 16, 0, 26, -16, 16]); weichForm(c, "#8a1626", [2, -10, 8, -14, 16, 16, 2, 24]);
    weichForm(c, "#150611", [-48, 34, 0, 46, 52, 28, 36, 66, 0, 78, -30, 66]); eckForm(c, "#f7ead2", [-30, 42, -14, 46, -20, 60]); eckForm(c, "#f7ead2", [12, 46, 30, 41, 24, 58]);
    zug(c, "rgba(255,220,190,0.75)", 5, [-58, -66, -36, -84, -6, -92]);
  }
  // Die Holzmaske: breit, geschnitzt, mit Hörnern, Fellbrauen und Hauern.
  function maskeMalen(c) {
    for (const s of [-1, 1]) {
      weichForm(c, "#2a0f14", [s * 52, -66, s * 104, -84, s * 134, -128, s * 128, -163, s * 158, -130, s * 156, -76, s * 118, -34, s * 66, -26]);
      const v = c.createLinearGradient(s * 60, -40, s * 140, -160); v.addColorStop(0, "#7a5a3c"); v.addColorStop(0.5, "#d9c49a"); v.addColorStop(1, "#fff6de");
      weichForm(c, v, [s * 58, -64, s * 106, -80, s * 138, -124, s * 131, -154, s * 152, -126, s * 150, -78, s * 114, -40, s * 66, -34]);
      for (let i = 0; i < 4; i += 1) zug(c, "rgba(70,40,24,0.6)", 4, [s * (76 + i * 19), -72 - i * 13, s * (86 + i * 19), -44 - i * 18]);
      weichForm(c, "#4a0d18", [s * 92, -30, s * 138, -30, s * 122, 14, s * 90, 22]);
    }
    const um = [0, -106, 62, -98, 104, -52, 104, 20, 78, 90, 34, 142, 0, 152, -34, 142, -78, 90, -104, 20, -104, -52, -62, -98];
    weichForm(c, "#24070f", um.map((x) => x * 1.04));
    const v = c.createLinearGradient(-90, -90, 90, 120); v.addColorStop(0, "#f2553c"); v.addColorStop(0.4, "#bd1f28"); v.addColorStop(1, "#5e0a1a"); weichForm(c, v, um.map((x) => x * 0.96));
    c.save(); weichWeg(c, um.map((x) => x * 0.96)); c.clip(); c.strokeStyle = "rgba(60,6,16,0.45)"; c.lineWidth = 4; for (let i = -5; i <= 5; i += 1) { c.beginPath(); c.moveTo(i * 20, -110); c.quadraticCurveTo(i * 26, 10, i * 14, 150); c.stroke(); } c.restore();
    for (const s of [-1, 1]) {
      weichForm(c, "#12040c", [s * 14, -18, s * 34, -40, s * 74, -40, s * 82, -12, s * 52, 6, s * 24, 4]); rund(c, "#ffe9a8", s * 48, -17, 10); rund(c, "rgba(255,220,130,0.35)", s * 48, -17, 22);
      for (let i = 0; i < 8; i += 1) zug(c, i % 2 ? "#ffffff" : "#c9d3ee", 9, [s * (14 + i * 10), -44 - i * 1.5, s * (24 + i * 12), -70 - 8 * Math.sin(i)]);
      weichForm(c, "#ff7a58", [s * 48, 22, s * 84, 14, s * 78, 48, s * 54, 54]);
    }
    weichForm(c, "#e33a30", [-15, -26, 15, -26, 34, 38, 14, 54, -14, 54, -34, 38]); weichForm(c, "#6e0d1c", [4, -20, 15, -24, 34, 38, 12, 52, 6, 30]); rund(c, "#12040c", -13, 44, 6, 5); rund(c, "#12040c", 13, 44, 6, 5);
    weichForm(c, "#12040c", [-66, 66, 0, 76, 66, 66, 52, 112, 0, 124, -52, 112]); for (let i = -3; i <= 3; i += 1) eckForm(c, "#f3e4c4", [i * 16 - 7, 73 - Math.abs(i) * 1.5, i * 16 + 7, 73 - Math.abs(i) * 1.5, i * 16, 90]); for (const s of [-1, 1]) weichForm(c, "#fff3d6", [s * 46, 108, s * 62, 106, s * 68, 58, s * 60, 76]);
    zug(c, "rgba(255,214,180,0.7)", 6, [-76, -66, -50, -88, -10, -96]);
  }
  // Der Schnelle: langer Schnabel, Federn nach hinten; schaut nach rechts.
  function schnellMalen(c) {
    for (let i = 0; i < 6; i += 1) { const y = -52 + i * 20; weichForm(c, i % 2 ? "#e8eeff" : "#9fb2e2", [-10, y * 0.5, -70, y - 14, -146, y * 1.25 - 18 + i * 3, -74, y + 6]); }
    weichForm(c, "#2a0a16", [-46, -56, 14, -70, 58, -40, 146, 16, 142, 28, 52, 34, 8, 66, -44, 50, -62, 0]);
    const v = c.createLinearGradient(-40, -60, 40, 60); v.addColorStop(0, "#ff7a52"); v.addColorStop(0.5, "#dd2a30"); v.addColorStop(1, "#7a1022"); weichForm(c, v, [-40, -49, 12, -62, 52, -36, 130, 15, 128, 21, 48, 26, 6, 58, -38, 43, -54, 0]);
    weichForm(c, "#8a1424", [46, 6, 128, 17, 128, 22, 46, 27, 26, 18]); weichForm(c, "#150611", [-8, -26, 14, -38, 40, -20, 22, -6, 0, -6]); rund(c, "#fff6d8", 17, -20, 7.5); rund(c, "rgba(255,246,216,0.35)", 17, -20, 15); zug(c, "#4a0a18", 9, [-14, -40, 40, -34]); zug(c, "rgba(255,220,190,0.8)", 5, [-28, -44, 8, -54, 40, -38]);
  }
  // Der Wilde Mann: ein Berg aus Tannreisig, darüber die Maske, auf den Schultern das Joch.
  function mannMalen(c) {
    // 100 Bildpunkte je Einheit; Füsse bei y = 480, die Mitte der Maske bei (0, -190)
    const r = kern.wuerfel(99);
    const zottel = (x, y, l, b, w, f) => { c.save(); c.translate(x, y); c.rotate(w); weichForm(c, f, [-b, 0, 0, -b * 0.6, b, 0, b * 0.35, l * 0.7, 0, l, -b * 0.35, l * 0.7]); c.restore(); };
    weichForm(c, "#0c1330", [-150, -210, -290, -120, -330, 60, -350, 300, -300, 490, 300, 490, 350, 300, 330, 60, 290, -120, 150, -210, 0, -260]);
    for (let e = 0; e < 11; e += 1) for (let i = 0; i < 26; i += 1) { const y = 430 - e * 62, hb = 330 - Math.max(0, e - 6) * 34 - Math.abs(e - 3) * 5, x = (i / 25 * 2 - 1) * hb + (r() - 0.5) * 18, hell = x < -60 ? 0.6 : 0.25; const k = clamp(hell * (0.5 + r() * 0.7), 0, 1); zottel(x, y - 50, 74 + r() * 34, 13 + r() * 6, -x * 0.0011 + (r() - 0.5) * 0.24, `rgb(${Math.round(20 + 90 * k)},${Math.round(34 + 116 * k)},${Math.round(66 + 140 * k)})`); }
    // Schnee auf den Schultern
    for (const s of [-1, 1]) weichForm(c, s < 0 ? "#f2f6ff" : "#b3c2ea", [s * 80, -228, s * 190, -196, s * 282, -126, s * 300, -92, s * 210, -150, s * 110, -186]);
    // Das Joch
    zug(c, "#20130c", 34, [-318, -150, -160, -186, 160, -186, 318, -150]); zug(c, "#7a4c28", 18, [-316, -156, -160, -192, 160, -192, 316, -156]); zug(c, "#c8924f", 5, [-310, -162, -160, -198, 160, -198, 310, -162]);
    // Haar und Bart aus Reisig
    for (let i = 0; i < 40; i += 1) { const w = i / 40 * TAU, k = 0.3 + 0.7 * r() * (Math.cos(w) < 0 ? 1 : 0.4); zottel(Math.cos(w) * 100, -230 + Math.sin(w) * 112, 78 + 30 * r() + (Math.sin(w) > 0.3 ? 74 : 0), 14, w - Math.PI / 2, `rgb(${Math.round(24 + 80 * k)},${Math.round(40 + 100 * k)},${Math.round(70 + 118 * k)})`); }
    // Maske
    const um = [0, -118, 66, -106, 98, -48, 92, 26, 54, 84, 0, 100, -54, 84, -92, 26, -98, -48, -66, -106]; c.save(); c.translate(0, -230); c.scale(1.12, 1.12);
    weichForm(c, "#1c050d", um.map((x) => x * 1.05)); const v = c.createLinearGradient(-80, -90, 80, 90); v.addColorStop(0, "#ff5f40"); v.addColorStop(0.4, "#c4212a"); v.addColorStop(1, "#58091a"); weichForm(c, v, um.map((x) => x * 0.95));
    for (const s of [-1, 1]) { weichForm(c, "#12040c", [s * 12, -24, s * 34, -50, s * 74, -46, s * 80, -14, s * 48, 4, s * 22, 2]); rund(c, "#ffd76a", s * 46, -22, 13); rund(c, "rgba(255,200,90,0.35)", s * 46, -22, 28); weichForm(c, "#f4f7ff", [s * 6, -40, s * 30, -76, s * 88, -78, s * 82, -56, s * 40, -54]); weichForm(c, "#8e1523", [s * 40, 14, s * 72, 10, s * 60, 44]); }
    weichForm(c, "#e8412f", [-17, -28, 17, -28, 40, 34, 16, 50, -16, 50, -40, 34]); weichForm(c, "#12040c", [-50, 54, 0, 60, 50, 54, 34, 80, 0, 88, -34, 80]); for (let i = -2; i <= 2; i += 1) eckForm(c, "#f3e4c4", [i * 17 - 8, 58, i * 17 + 8, 58, i * 17, 74]); c.restore();
    for (let i = 0; i < 17; i += 1) { const x = -76 + i * 9.5; zottel(x, -122, 118 + 40 * Math.sin(i / 16 * Math.PI) + 14 * r(), 12, -x * 0.002, i % 3 ? "#d5def6" : "#8c9fd2"); }
    // Ein Stern aus Tannreisig zuoberst, wo die dritte Glocke hängt
    zug(c, "#20130c", 18, [0, -340, 0, -470]); zug(c, "#8a5a30", 8, [-3, -340, -3, -470]);
    for (const s of [-1, 1]) zug(c, "#20130c", 14, [0, -420, s * 60, -470]);
  }
  // Eine Treichel: gehämmertes Messing (gefärbt wird mit Licht).
  function glockeMalen(c) {
    zug(c, "#2a170c", 22, [-46, -112, 0, -128, 46, -112]); zug(c, "#6e4423", 12, [-46, -114, 0, -130, 46, -114]);
    weichForm(c, "#23130a", [-52, -108, 52, -108, 78, -30, 104, 92, 0, 116, -104, 92, -78, -30]);
    const v = c.createLinearGradient(-90, 0, 90, 0); v.addColorStop(0, "#fff0b8"); v.addColorStop(0.25, "#f0b74a"); v.addColorStop(0.6, "#b4742a"); v.addColorStop(1, "#5e3315"); weichForm(c, v, [-46, -100, 46, -100, 70, -28, 94, 84, 0, 106, -94, 84, -70, -28]);
    c.strokeStyle = "rgba(90,46,16,0.75)"; c.lineWidth = 6; c.beginPath(); c.moveTo(-84, 62); c.quadraticCurveTo(0, 84, 84, 62); c.stroke(); c.beginPath(); c.moveTo(-60, -44); c.quadraticCurveTo(0, -30, 60, -44); c.stroke();
    zug(c, "rgba(255,255,235,0.8)", 7, [-52, -70, -64, 10, -72, 56]); rund(c, "#3a2010", 0, 114, 17, 15);
    // Edelweiss, eingepunzt
    for (let i = 0; i < 6; i += 1) { const w = i / 6 * TAU; weichForm(c, "rgba(96,50,18,0.6)", [0, 12, Math.cos(w - 0.3) * 18, 12 + Math.sin(w - 0.3) * 18, Math.cos(w) * 31, 12 + Math.sin(w) * 31, Math.cos(w + 0.3) * 18, 12 + Math.sin(w + 0.3) * 18]); }
  }
  // Eine Laterne: Eisen und Glas, die Flamme kommt als eigenes Bild dazu.
  function laterneMalen(c) {
    zug(c, "#0a0f26", 8, [0, -106, 0, -88]); weichForm(c, "#0a0f26", [-16, -88, 16, -88, 50, -56, 58, -44, -58, -44, -50, -56]); weichForm(c, "#f3f7ff", [-20, -92, 0, -98, 20, -92, 46, -66, 0, -74, -46, -66]);
    eckForm(c, "rgba(30,38,80,0.55)", [-44, -46, 44, -46, 36, 74, -36, 74]); eckForm(c, "rgba(255,255,255,0.12)", [-40, -42, -14, -42, -20, 70, -33, 70]);
    zug(c, "#0a0f26", 8, [-45, -46, -37, 76]); zug(c, "#0a0f26", 8, [45, -46, 37, 76]); zug(c, "#0a0f26", 4, [0, -46, 0, 76]); zug(c, "#0a0f26", 4, [-41, 14, 41, 14]); weichForm(c, "#0a0f26", [-48, 70, 48, 70, 52, 88, 30, 100, -30, 100, -52, 88]); zug(c, "rgba(143,164,214,0.8)", 3, [-47, -40, -40, 72]);
  }
  // Zwei Kinder mit Räbeliechtli an langen Stecken (nach rechts unterwegs). 150 je Einheit, Füsse y = 200.
  function kinderMalen(c, k) {
    const kind = (x, g, jacke, hell, kappe, s) => {
      c.save(); c.translate(x, 200); c.scale(g, g);
      const a = (k ? 1 : -1) * s * 16;
      zug(c, "#121736", 22, [-6, -62, -8 - a, -4]); zug(c, "#1b2450", 22, [8, -62, 8 + a, -4]); zug(c, "#0a0e24", 20, [-10 - a, -5, 4 - a, -5]); zug(c, "#0a0e24", 20, [6 + a, -5, 22 + a, -5]);
      const v = c.createLinearGradient(-36, 0, 36, 0); v.addColorStop(0, hell); v.addColorStop(1, jacke); weichForm(c, v, [-26, -138, 24, -138, 38, -96, 40, -52, 0, -44, -40, -52, -38, -96]);
      rund(c, "#eabfa0", 6, -164, 27, 28); weichForm(c, kappe, [-24, -164, -22, -196, 4, -208, 32, -194, 34, -170, 6, -180]); rund(c, "#ffffff", 2, -208, 10); rund(c, "#1a1430", 17, -164, 3.4); rund(c, "#ff9d80", 20, -153, 5, 4); zug(c, "#f4e3b0", 12, [-22, -138, 0, -132, 26, -138]);
      // Stecken und Räbe
      zug(c, "#5a3a22", 6, [22, -104, 58, -262]); zug(c, hell, 17, [6, -122, 27, -108]); rund(c, "#eabfa0", 27, -110, 8);
      zug(c, "#3a2616", 3, [58, -262, 58, -240]); const w = c.createRadialGradient(58, -214, 2, 58, -214, 30); w.addColorStop(0, "#fff6cf"); w.addColorStop(0.5, "#ffc258"); w.addColorStop(1, "#d9742a"); weichForm(c, w, [58, -243, 82, -232, 88, -208, 74, -188, 58, -178, 42, -188, 28, -208, 34, -232]); for (const [dx, dy] of [[-10, -4], [10, -4], [0, 10]]) rund(c, "#fffbe6", 58 + dx, -212 + dy, 4.5); weichForm(c, "#8a5a92", [44, -238, 58, -246, 72, -238, 58, -232]);
      c.restore();
    };
    kind(-88, 0.92, "#31509a", "#8fb3f2", "#e9b94a", 1); kind(56, 1.06, "#3c7a78", "#9fded0", "#f1ead8", -1);
  }
  // Ein Sennenhund: läuft (0, 1) oder sitzt (2), schaut nach rechts.
  function hundMalen(c, k) {
    const f = "#141a38", w = "#f1ead8", b = "#c98a4a";
    if (k < 2) {
      const a = k ? 26 : -22;
      zug(c, "#0d1228", 17, [-56, 26, -66 - a, 60, -60 - a * 1.3, 88]); zug(c, "#0d1228", 17, [44, 26, 46 + a, 58, 54 + a * 1.3, 88]);
      weichForm(c, f, [-92, -18, -40, -36, 30, -36, 72, -30, 74, 14, 34, 40, -40, 36, -86, 28]); zug(c, f, 18, [-84, -12, -116, -40, -110, -66]); zug(c, w, 9, [-114, -48, -109, -66]);
      zug(c, f, 18, [-64, 24, -58 + a, 58, -64 + a * 1.4, 88]); zug(c, b, 13, [-59 + a, 62, -64 + a * 1.4, 86]); zug(c, f, 18, [52, 24, 52 - a, 58, 62 - a * 1.3, 88]); zug(c, b, 13, [53 - a, 62, 62 - a * 1.3, 86]); rund(c, w, -62 + a * 1.4, 89, 11, 7); rund(c, w, 64 - a * 1.3, 89, 11, 7);
      weichForm(c, w, [58, -26, 80, -14, 74, 22, 50, 30, 46, 0]);
    } else { weichForm(c, f, [-58, 88, -76, 40, -48, -6, 20, -40, 60, -20, 58, 40, 40, 90]); zug(c, b, 15, [44, 30, 46, 86]); rund(c, w, 50, 89, 13, 8); rund(c, b, -40, 78, 26, 14); zug(c, f, 17, [-60, 74, -102, 82, -122, 70]); weichForm(c, w, [44, -20, 66, -10, 62, 34, 42, 40]); }
    const kx = 78, ky = -50; weichForm(c, f, [kx - 34, ky - 12, kx - 20, ky - 34, kx + 12, ky - 34, kx + 28, ky - 14, kx + 22, ky + 18, kx - 14, ky + 24, kx - 32, ky + 10]); weichForm(c, b, [kx + 4, ky + 2, kx + 30, ky - 6, kx + 52, ky + 6, kx + 46, ky + 20, kx + 12, ky + 20]); weichForm(c, w, [kx + 6, ky - 32, kx + 16, ky - 30, kx + 52, ky + 4, kx + 44, ky + 10, kx + 18, ky - 2]); rund(c, "#0a0d1e", kx + 51, ky + 5, 6); rund(c, "#fff", kx + 14, ky - 10, 4); rund(c, "#0a0d1e", kx + 15, ky - 10, 2.6); weichForm(c, "#0a0e24", [kx - 30, ky - 26, kx - 12, ky - 32, kx - 10, ky + 2, kx - 26, ky + 16, kx - 40, ky - 4]);
    zug(c, GOLDF, 7, [kx - 26, ky + 26, kx, ky + 32, kx + 14, ky + 26]); rund(c, "#fff0b8", kx - 2, ky + 40, 8);
  }
  // Die Sternsinger: drei Könige, der mittlere trägt den Stern hoch über die Köpfe.
  function sternsingerMalen(c) {
    const koenig = (x, g, f1, f2, krone) => { c.save(); c.translate(x, 310); c.scale(g, g); const v = c.createLinearGradient(-50, 0, 50, 0); v.addColorStop(0, f1); v.addColorStop(1, f2); weichForm(c, v, [-26, -170, 26, -170, 48, -90, 60, -6, 0, 0, -60, -6, -48, -90]); zug(c, "#fff3d0", 8, [-54, -10, 0, -4, 54, -10]); zug(c, "rgba(20,24,60,0.4)", 6, [4, -150, 10, -10]); weichForm(c, "#fbf6e8", [-34, -168, 0, -152, 34, -168, 22, -186, -22, -186]); rund(c, "#e2b494", 6, -202, 27, 28); rund(c, "#1a1430", 18, -203, 3.4); eckForm(c, krone, [-24, -214, -28, -250, -12, -232, 4, -258, 18, -232, 34, -250, 32, -214]); c.restore(); };
    koenig(-104, 0.94, "#7f9fe4", "#2f4488", GOLDF); koenig(104, 0.9, "#a9d9d4", "#326468", "#f4e3b0");
    // Stange und Stern (Mitte bei y = -192 → 3,35 Einheiten über dem Boden)
    zug(c, "#4a2f1a", 9, [30, 170, 52, -190]); koenig(0, 1.04, "#f6efdc", "#8a86b4", "#ffd97a"); zug(c, "#e2b494", 15, [34, 146, 36, 140]);
    c.save(); c.translate(52, -192); const v = c.createRadialGradient(0, 0, 4, 0, 0, 92); v.addColorStop(0, "#fffbe0"); v.addColorStop(0.5, "#ffd05a"); v.addColorStop(1, "#d98a26"); const p = []; for (let i = 0; i < 16; i += 1) { const w = i / 16 * TAU - Math.PI / 2, l = i % 2 ? 36 : i % 4 ? 74 : 92; p.push(Math.cos(w) * l, Math.sin(w) * l); } eckForm(c, "#6a3a12", p.map((x) => x * 1.07)); eckForm(c, v, p); rund(c, "#fffdf0", 0, 0, 20); c.restore();
  }

  // ---------------------------------------------------------------------------
  // Der Nebel: ein grobes Gitter über dem Bild (Dichte und wohin er gerade
  // verdrängt ist). Jeder Knall reisst ihn als Ring auf, dann schliesst er sich
  // langsam vom Rand her. Der Shader (oder ohne WebGL eine kleine Leinwand,
  // gross gezogen) macht daraus das Bild.
  // ---------------------------------------------------------------------------
  const nebel = { b: 0, h: 0, d: null, u: null, v: null, w: null, bild: null, wellen: [], klein: null, daten: null };
  function nebelBauen() {
    const z = Math.max(view.cssW, view.cssH) / 92;
    const b = Math.max(24, Math.round(view.cssW / z)), h = Math.max(24, Math.round(view.cssH / z));
    if (b === nebel.b && h === nebel.h) return;
    Object.assign(nebel, { b, h, d: new Float32Array(b * h).fill(1), u: new Float32Array(b * h), v: new Float32Array(b * h), w: new Float32Array(b * h), bild: new Uint8Array(b * h * 4), klein: null });
  }
  function nebelReissen(x, y, r, wucht = 1) { if (nebel.wellen.length > 7) nebel.wellen.shift(); nebel.wellen.push({ x: X(x), y: Y(y), r: r * view.m, t: 0, wucht }); }
  // Etwas zieht durch den Nebel und nimmt ihn mit (Bildpunkte, Weg je Bild).
  function nebelStreifen(x, y, dx, dy, r, k) {
    const { b, h, d, u, v } = nebel, sx = b / view.cssW, sy = h / view.cssH, x0 = Math.max(0, Math.floor((x - r) * sx)), x1 = Math.min(b - 1, Math.ceil((x + r) * sx)), y0 = Math.max(0, Math.floor((y - r) * sy)), y1 = Math.min(h - 1, Math.ceil((y + r) * sy));
    for (let j = y0; j <= y1; j += 1) for (let i = x0; i <= x1; i += 1) { const ax = i / sx - x, ay = j / sy - y, a = 1 - (ax * ax + ay * ay) / (r * r); if (a <= 0) continue; const o = j * b + i; d[o] *= 1 - k * a; u[o] = clamp(u[o] + dx * a * 0.02, -1, 1); v[o] = clamp(v[o] + dy * a * 0.02, -1, 1); }
  }
  function nebelTakt(dt) {
    const { b, h, d, u, v, w } = nebel;
    if (!d) return;
    const sx = view.cssW / b, sy = view.cssH / h, S = lauf(), B = S?.bank;
    const zu = dt * 0.3, ab = Math.exp(-dt * 1.1), diff = Math.min(0.2, dt * 3.4);
    const bx = B ? X(B.x) : 0, by = B ? Y(B.y) : 0, br = B ? B.r * view.m * 1.25 : 1, bk = B ? B.k * 1.9 : 0;
    // vom Rand her: Austausch mit den Nachbarn, dazu langsames Nachfliessen
    for (let j = 0; j < h; j += 1) for (let i = 0; i < b; i += 1) {
      const o = j * b + i, l = i ? o - 1 : o, r = i < b - 1 ? o + 1 : o, t = j ? o - b : o, n = j < h - 1 ? o + b : o;
      let soll = state.dichte;
      if (bk) { const ax = (i * sx - bx) / br, ay = (j * sy - by) / (br * 0.8), a = 1 - ax * ax - ay * ay; if (a > 0) soll += bk * a * (2 - a); }
      w[o] = d[o] + (d[l] + d[r] + d[t] + d[n] - 4 * d[o]) * diff + (soll - d[o]) * (soll > 1.01 && d[o] >= 0.9 ? dt * 1.7 : zu);
      u[o] *= ab; v[o] *= ab;
    }
    nebel.d = w; nebel.w = d;
    const D = nebel.d;
    for (let k = nebel.wellen.length - 1; k >= 0; k -= 1) {
      const q = nebel.wellen[k]; q.t += dt;
      const s = Math.min(1, q.t / 0.42), e = 1 - (1 - s) * (1 - s) * (1 - s), R1 = q.r * (0.35 + 1.55 * e), R0 = R1 * 0.72, aus = R1 * 1.3;
      const x0 = Math.max(0, Math.floor((q.x - aus) / sx)), x1 = Math.min(b - 1, Math.ceil((q.x + aus) / sx)), y0 = Math.max(0, Math.floor((q.y - aus) / sy)), y1 = Math.min(h - 1, Math.ceil((q.y + aus) / sy)), stoss = (1 - s) * 0.42 * q.wucht;
      for (let j = y0; j <= y1; j += 1) for (let i = x0; i <= x1; i += 1) {
        const ax = i * sx - q.x, ay = j * sy - q.y, a = Math.sqrt(ax * ax + ay * ay) || 1, o = j * b + i;
        if (a < R1) { const f = a < R0 ? 0.02 : 0.02 + 0.98 * (a - R0) / (R1 - R0); if (D[o] > f) D[o] = f; } else if (a < aus) D[o] = Math.min(2.6, D[o] + (1 - (a - R1) / (aus - R1)) * dt * 5 * (1 - s));
        if (a < aus) { const f = stoss * Math.min(1, a / R1); u[o] = clamp(u[o] + ax / a * f, -1, 1); v[o] = clamp(v[o] + ay / a * f, -1, 1); }
      }
      if (s >= 1) nebel.wellen.splice(k, 1);
    }
  }
  const nebelBei = (x, y) => { const i = clamp(Math.round(X(x) / view.cssW * nebel.b), 0, nebel.b - 1), j = clamp(Math.round(Y(y) / view.cssH * nebel.h), 0, nebel.h - 1); return nebel.d[j * nebel.b + i]; };

  // ---------------------------------------------------------------------------
  // Die Stimmung: blaue Stunde, Nacht, Mond, Dämmerung, Dreikönigsmorgen
  // ---------------------------------------------------------------------------
  // o, u: Himmel oben und unten · n: Nebel · d, h: Schnee im Schatten, im Licht · m: Mond · t: Ton der Figuren
  const STIMMUNG = [
    { s: 0, o: [0.02, 0.045, 0.19], u: [0.20, 0.33, 0.74], n: [0.215, 0.325, 0.665], d: [0.018, 0.035, 0.14], h: [0.50, 0.65, 0.98], m: 0.75, t: [0.95, 0.98, 1.05] },
    { s: 34, o: [0.008, 0.018, 0.085], u: [0.07, 0.13, 0.36], n: [0.125, 0.195, 0.455], d: [0.01, 0.02, 0.085], h: [0.42, 0.56, 0.92], m: 1, t: [0.90, 0.95, 1.05] },
    { s: 72, o: [0.008, 0.024, 0.07], u: [0.10, 0.19, 0.34], n: [0.19, 0.275, 0.445], d: [0.015, 0.03, 0.075], h: [0.62, 0.73, 0.96], m: 1.15, t: [0.94, 0.97, 1.03] },
    { s: 104, o: [0.05, 0.04, 0.18], u: [0.42, 0.26, 0.52], n: [0.335, 0.27, 0.53], d: [0.04, 0.03, 0.12], h: [0.72, 0.65, 0.95], m: 0.7, t: [0.98, 0.94, 1.02] },
    { s: 140, o: [0.15, 0.22, 0.58], u: [1.0, 0.55, 0.36], n: [0.80, 0.47, 0.47], d: [0.11, 0.075, 0.20], h: [1.0, 0.80, 0.76], m: 0.25, t: [1.03, 0.96, 0.95] },
    { s: 180, o: [0.30, 0.50, 0.86], u: [1.02, 0.82, 0.56], n: [0.90, 0.76, 0.66], d: [0.2, 0.17, 0.27], h: [1.05, 0.98, 0.92], m: 0.05, t: [1.06, 1.02, 0.96] },
  ];
  const JETZT = { o: [0, 0, 0], u: [0, 0, 0], n: [0, 0, 0], d: [0, 0, 0], h: [0, 0, 0], m: 1, t: [1, 1, 1] };
  function stimmungStellen(s) {
    let i = 0; while (i < STIMMUNG.length - 2 && s > STIMMUNG[i + 1].s) i += 1;
    const a = STIMMUNG[i], b = STIMMUNG[i + 1], k = weich((s - a.s) / (b.s - a.s));
    for (const f of ["o", "u", "n", "d", "h", "t"]) for (let j = 0; j < 3; j += 1) JETZT[f][j] = lerp(a[f][j], b[f][j], k);
    JETZT.m = lerp(a.m, b.m, k);
  }

  // ---------------------------------------------------------------------------
  // WebGL 2: der Platz im Nebel als ein Rechteck, alles andere als Stapel
  // von Vierecken aus dem Bogen
  // ---------------------------------------------------------------------------
  const VS_PLATZ = `#version 300 es
  in vec2 aOrt; out vec2 vUv; out vec2 vW; out float vOben; uniform vec4 uKam;
  void main() { vUv = aOrt; vOben = uKam.y; vW = vec2(uKam.x + aOrt.x * uKam.z, uKam.y - aOrt.y * uKam.w); gl_Position = vec4(aOrt.x * 2.0 - 1.0, 1.0 - aOrt.y * 2.0, 0.0, 1.0); }`;
  const FS_PLATZ = `#version 300 es
  precision highp float;
  uniform sampler2D uSzene, uNebel, uRausch;
  uniform vec3 uO, uU, uN, uD, uH; uniform vec4 uZug; uniform vec4 uMond; uniform vec3 uLat[3]; uniform vec4 uBlitz; uniform float uAmb;
  in vec2 vUv; in vec2 vW; in float vOben; out vec4 farbe;
  void main() {
    vec3 s = texture(uSzene, vUv).rgb;
    vec3 n = texture(uNebel, vUv).rgb;
    vec2 weg = (n.gb - 0.502) * 2.0;
    float dicht = n.r * 3.0;
    vec2 p = vW * vec2(0.052, 0.078) - weg * vec2(0.10, -0.13);
    float a = texture(uRausch, p + uZug.xy).r, b = texture(uRausch, p * 2.35 + uZug.zw).g;
    float wolke = a * 0.62 + b * 0.38;
    float hoehe = clamp(vW.y / min(13.0, vOben * 0.96), 0.0, 1.0);
    // Himmel, Mond, Sterne
    vec3 himmel = mix(uU, uO, smoothstep(0.25, 1.1, vW.y / 15.0));
    vec2 zm = vW - uMond.xy; float dm = length(zm);
    float scheibe = smoothstep(uMond.z, uMond.z - 0.05, dm);
    float hof = uMond.w * (0.42 / (1.0 + dm * dm * 0.55) + 0.12 / (1.0 + dm * 0.35));
    himmel += vec3(0.75, 0.86, 1.0) * hof + s.r * vec3(0.7, 0.8, 1.0) * uMond.w * 0.8;
    himmel = mix(himmel, vec3(1.0, 0.99, 0.94) * (0.86 + 0.14 * texture(uRausch, zm * 0.21).g), scheibe * min(1.0, uMond.w * 1.3 + 0.15));
    float land = step(0.08, s.b);
    vec3 boden = mix(uD, uH, s.r) * uAmb * (1.0 + 0.55 * clamp(1.0 - dicht, 0.0, 1.0));
    // Licht der Laternen und des Knalls: auf Schnee und Wänden, und im Nebel
    float warm = 0.0, dunst = 0.0;
    for (int i = 0; i < 3; i++) { vec2 z = vW - uLat[i].xy; z.y *= 0.85; float q = dot(z, z); warm += uLat[i].z / (1.0 + q * 0.30) * smoothstep(60.0, 0.0, q); dunst += uLat[i].z / (1.0 + q * 0.85) * smoothstep(30.0, 0.0, q); }
    vec2 zb = vW - uBlitz.xy; float qb = dot(zb, zb), blitz = uBlitz.z / (1.0 + qb * uBlitz.w);
    vec3 gold = vec3(1.0, 0.66, 0.27);
    boden = mix(boden, (s.r * 0.95 + 0.05) * vec3(1.0, 0.67, 0.31), 1.0 - exp(-warm * 0.85)) + (s.r * 0.7 + 0.04) * vec3(1.0, 0.80, 0.48) * blitz * 0.8;
    vec3 col = mix(himmel, boden, land);
    // Der Nebel: dichter am Boden und in der Ferne, vorne nur Schleier
    float fern = 1.0 - s.b, tief = mix(0.62, 1.0 - 0.74 * s.b * s.b, land);
    float dick = dicht * tief * mix(1.25, 0.42, hoehe) * (0.42 + 1.25 * smoothstep(0.24, 0.72, wolke));
    float f = 1.0 - exp(-dick * 2.9);
    float bank = smoothstep(1.25, 2.3, dicht); f = mix(f, 0.96, bank);
    f *= 1.0 - 0.72 * scheibe * (1.0 - land) * min(1.0, uMond.w);
    vec3 nf = uN * (0.62 + 0.62 * wolke) * (0.8 + 0.2 * uAmb) + vec3(0.55, 0.66, 0.9) * hof * 0.5;
    nf = mix(nf, (uN * 0.7 + 0.3 * dot(uN, vec3(0.34))) * (1.2 + 0.75 * wolke) + 0.05, bank);
    nf = mix(nf, vec3(1.0, 0.62, 0.26) * (0.55 + 0.6 * wolke), 1.0 - exp(-dunst * 1.05));
    nf += vec3(1.0, 0.76, 0.42) * blitz * (0.15 + 0.4 * wolke);
    col = mix(col, nf, f);
    col += s.g * land * vec3(1.0, 0.68, 0.30) * (1.0 - 0.72 * f) * 0.95;
    // Rand etwas dunkler, feines Korn gegen Streifen
    vec2 r = vUv - 0.5; col *= 1.06 - 0.85 * dot(r, r);
    col += (texture(uRausch, gl_FragCoord.xy / 128.0).b - 0.5) * 0.012;
    farbe = vec4(col, 1.0);
  }`;
  const VS_STAPEL = `#version 300 es
  in vec2 aOrt; in vec2 aUv; in vec4 aTon; in vec4 aZu; uniform vec2 uBild; out vec2 vUv; out vec4 vTon; out vec2 vZu; out vec2 vS;
  void main() { vUv = aUv; vTon = aTon; vZu = aZu.xy; vS = aOrt / uBild; gl_Position = vec4(vS.x * 2.0 - 1.0, 1.0 - vS.y * 2.0, 0.0, 1.0); }`;
  const FS_STAPEL = `#version 300 es
  precision mediump float;
  uniform sampler2D uBogen, uSzene; uniform vec3 uTon; in vec2 vUv; in vec4 vTon; in vec2 vZu; in highp vec2 vS; out vec4 farbe;
  void main() {
    vec4 t = texture(uBogen, vUv);
    vec4 c = t * vTon.a; c.rgb *= vTon.rgb * mix(uTon, vec3(1.0), vZu.x);
    if (vZu.y > 0.01) { float nah = texture(uSzene, vS).b; c *= 1.0 - smoothstep(vZu.y - 0.015, vZu.y + 0.015, nah); }
    farbe = vec4(c.rgb, c.a * (1.0 - vZu.x));
  }`;

  const bild = { ok: false, verloren: false, prog: {}, tex: {}, vao: null, puffer: null, platzVao: null };
  let gl = null, zweiD = null;
  const ECKEN = 4 * 3600, WORTE = 5;
  const F32 = new Float32Array(ECKEN * WORTE), U32 = new Uint32Array(F32.buffer);
  let ecken = 0, tonJetzt = 0xffffffff, zuJetzt = 0;

  function programm(vs, fs, namen) {
    const teil = (art, q) => { const s = gl.createShader(art); gl.shaderSource(s, q); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) || "Shader"); return s; };
    const p = gl.createProgram();
    gl.attachShader(p, teil(gl.VERTEX_SHADER, vs)); gl.attachShader(p, teil(gl.FRAGMENT_SHADER, fs));
    ["aOrt", "aUv", "aTon", "aZu"].forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) || "Programm");
    const u = { p }; for (const n of namen) u[n] = gl.getUniformLocation(p, n);
    return u;
  }
  function textur(was, { wdh = false, mip = false } = {}) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, was instanceof HTMLCanvasElement);
    if (was instanceof HTMLCanvasElement) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, was);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, was.b, was.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, was.d);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    const r = wdh ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, r); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, r);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    return t;
  }
  // Kachelbares Rauschen: zwei verschiedene Wolken und ein feines Korn.
  let rauschDaten = null;
  function rauschMalen() {
    if (rauschDaten) return rauschDaten;
    const n = 256, d = new Uint8Array(n * n * 4), r = kern.wuerfel(77);
    const lage = (g) => { const w = new Float32Array(g * g); for (let i = 0; i < w.length; i += 1) w[i] = r(); return (x, y) => { const X0 = x * g / n, Y0 = y * g / n, i = Math.floor(X0), j = Math.floor(Y0); let a = X0 - i, b = Y0 - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const p = (u, v) => w[(v % g) * g + (u % g)]; return (p(i, j) * (1 - a) + p(i + 1, j) * a) * (1 - b) + (p(i, j + 1) * (1 - a) + p(i + 1, j + 1) * a) * b; }; };
    const wolke = () => { const l = [4, 8, 16, 32, 64].map(lage), f = new Float32Array(n * n); let lo = 9, hi = -9; for (let y = 0; y < n; y += 1) for (let x = 0; x < n; x += 1) { let v = 0, k = 0.5; for (const q of l) { v += q(x, y) * k; k *= 0.52; } f[y * n + x] = v; if (v < lo) lo = v; if (v > hi) hi = v; } return f.map((v) => (v - lo) / (hi - lo)); };
    const a = wolke(), b = wolke();
    for (let i = 0; i < n * n; i += 1) { d[i * 4] = a[i] * 255; d[i * 4 + 1] = b[i] * 255; d[i * 4 + 2] = r() * 255; d[i * 4 + 3] = 255; }
    rauschDaten = { b: n, h: n, d };
    return rauschDaten;
  }
  function grafikBauen() {
    bild.prog.platz = programm(VS_PLATZ, FS_PLATZ, ["uKam", "uSzene", "uNebel", "uRausch", "uO", "uU", "uN", "uD", "uH", "uZug", "uMond", "uLat", "uBlitz", "uAmb"]);
    bild.prog.stapel = programm(VS_STAPEL, FS_STAPEL, ["uBild", "uBogen", "uSzene", "uTon"]);
    bild.tex.bogen = textur(bogenMalen(), { mip: true });
    bild.tex.rausch = textur(rauschMalen(), { wdh: true });
    bild.tex.szene = null; bild.tex.nebel = null; bild.nb = 0;
    // Ein Rechteck über alles
    bild.platzVao = gl.createVertexArray(); gl.bindVertexArray(bild.platzVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    // Der Stapel
    bild.vao = gl.createVertexArray(); gl.bindVertexArray(bild.vao);
    bild.puffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bild.puffer); gl.bufferData(gl.ARRAY_BUFFER, F32.byteLength, gl.DYNAMIC_DRAW);
    const w = WORTE * 4;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, w, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.UNSIGNED_SHORT, true, w, 8);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, w, 12);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, w, 16);
    const ix = new Uint16Array(ECKEN / 4 * 6); for (let i = 0, k = 0; i < ECKEN; i += 4, k += 6) { ix[k] = i; ix[k + 1] = i + 1; ix[k + 2] = i + 2; ix[k + 3] = i; ix[k + 4] = i + 2; ix[k + 5] = i + 3; }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    bild.ok = true;
    if (szene) szeneHochladen();
  }
  let szene = null;
  function szeneHochladen() { if (bild.tex.szene) gl.deleteTexture(bild.tex.szene); bild.tex.szene = textur(szene); }
  // Der Platz wird je Grösse des Bilds einmal gemalt.
  function szeneMalen() {
    const f = Math.min(gl ? 2 : 1, Math.sqrt((gl ? 2.4e6 : 0.7e6) / (view.cssW * view.cssH)));
    szene = leinwand(view.cssW * f, view.cssH * f);
    const c = szene.getContext("2d", { willReadFrequently: !gl });
    c.setTransform(view.m * f, 0, 0, -view.m * f, view.ox * f, view.oy * f);
    platzMalen(c, kern.wuerfel(1291));
    if (gl) { if (bild.ok && !gl.isContextLost()) szeneHochladen(); } else zweiDPlatz.stufe = -1;
  }

  function grafikStarten() {
    canvas = document.createElement("canvas");
    canvas.className = "gei-canvas";
    canvas.setAttribute("aria-hidden", "true");
    // ?ohne-webgl=1 zeigt das einfachere Bild (für die Prüfung).
    const ohne = new URLSearchParams(window.location.search).get("ohne-webgl") === "1";
    try {
      gl = ohne ? null : canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
      if (gl) grafikBauen();
    } catch (fehler) {
      console.error(fehler);
      gl = null; bild.ok = false;
      canvas = canvas.cloneNode(false);
    }
    if (!gl) { bogenMalen(); zweiD = canvas.getContext("2d", { alpha: false }); return; }
    canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); bild.ok = false; bild.verloren = true; });
    canvas.addEventListener("webglcontextrestored", () => { try { grafikBauen(); bild.verloren = false; } catch (fehler) { console.warn(fehler); } });
  }
  // Malt ein Rechner WebGL ohne Grafikkarte, bleibt es auch mit wenig
  // Bildpunkten zäh: Dann nimmt die nächste Runde die 2D-Leinwand.
  function auf2d() {
    const neu = canvas.cloneNode(false);
    canvas.replaceWith(neu); canvas = neu;
    gl = null; bild.ok = false;
    zweiD = canvas.getContext("2d", { alpha: false });
    Object.assign(view, { zaeh: 0, guete: 1, langsam: 0, schnell: 0, vorher: 0, cssW: 0, schnitt: 0.016 });
  }

  // Der Pinsel: Farbe, dann Vierecke aus dem Bogen (CSS-Bildpunkte). zu: 0 deckt,
  // 1 leuchtet dazu; hinter: verdeckt von allem im Platz, was näher ist.
  const TON = { r: 1, g: 1, b: 1, a: 1, zu: 0 };
  const b8 = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + 0.5) | 0);
  const tonZahl = (r, gg, b, a) => ((b8(a) << 24) | (b8(b) << 16) | (b8(gg) << 8) | b8(r)) >>> 0;
  function farbe(r, gg, b, a = 1, zu = 0, hinter = 0) {
    TON.r = r; TON.g = gg; TON.b = b; TON.a = clamp(a, 0, 1); TON.zu = zu;
    if (gl) { tonJetzt = tonZahl(r, gg, b, a); zuJetzt = b8(zu) | (b8(hinter) << 8); }
  }
  function ecke(x, y, u, v, ton) { const i = ecken * WORTE; F32[i] = x; F32[i + 1] = y; U32[i + 2] = ((v << 16) | u) >>> 0; U32[i + 3] = ton; U32[i + 4] = zuJetzt; ecken += 1; }
  const UVS = 65535 / BOGEN;
  function viereck(q, x, y, ax, ay, bx, by, u0 = 0, u1 = 1, v0 = 0, v1 = 1) {
    if (!gl) { viereck2d(q, x, y, ax, ay, bx, by, u0, u1, v0, v1); return; }
    if (ecken + 4 > ECKEN) return;
    const w = q[2] - 1.2, h = q[3] - 1.2, X0 = q[0] + 0.6, Y0 = q[1] + 0.6;
    const a = ((X0 + w * u0) * UVS) | 0, b = ((X0 + w * u1) * UVS) | 0, c = ((Y0 + h * v0) * UVS) | 0, d = ((Y0 + h * v1) * UVS) | 0;
    ecke(x, y, a, c, tonJetzt); ecke(x + ax, y + ay, b, c, tonJetzt); ecke(x + ax + bx, y + ay + by, b, d, tonJetzt); ecke(x + bx, y + by, a, d, tonJetzt);
  }
  const mitte = (q, x, y, w, h) => viereck(q, x - w / 2, y - h / 2, w, 0, 0, h);
  const punkt = (q, x, y, r) => viereck(q, x - r, y - r, 2 * r, 0, 0, 2 * r);
  // Gedreht um (x, y): das Bild w breit, h hoch, sein Mittelpunkt um (mx, my) versetzt (vor der Drehung).
  function gedreht(q, x, y, w, h, rad, mx = 0, my = 0) {
    const c = Math.cos(rad), s = Math.sin(rad), lx = mx - w / 2, ly = my - h / 2;
    viereck(q, x + lx * c - ly * s, y + lx * s + ly * c, w * c, w * s, -h * s, h * c);
  }
  function stapelZeigen() {
    if (!gl || !ecken) return;
    const P = bild.prog.stapel; gl.useProgram(P.p);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, bild.tex.bogen); gl.uniform1i(P.uBogen, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, bild.tex.szene); gl.uniform1i(P.uSzene, 1);
    gl.uniform2f(P.uBild, view.cssW, view.cssH); gl.uniform3fv(P.uTon, JETZT.t);
    gl.bindVertexArray(bild.vao); gl.bindBuffer(gl.ARRAY_BUFFER, bild.puffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, U32, 0, ecken * WORTE);
    gl.enable(gl.BLEND); gl.drawElements(gl.TRIANGLES, (ecken / 4) * 6, gl.UNSIGNED_SHORT, 0);
    ecken = 0;
  }
  const LAT9 = new Float32Array(9);
  function platzZeigen(kam) {
    const P = bild.prog.platz; gl.useProgram(P.p);
    gl.viewport(0, 0, view.pw, view.ph); gl.disable(gl.BLEND);
    const { b, h, d, u, v, bild: q } = nebel;
    for (let i = 0; i < b * h; i += 1) { q[i * 4] = Math.min(255, d[i] * 85); q[i * 4 + 1] = 128 + u[i] * 127; q[i * 4 + 2] = 128 + v[i] * 127; q[i * 4 + 3] = 255; }
    gl.activeTexture(gl.TEXTURE1);
    if (!bild.tex.nebel || bild.nb !== b * 1000 + h) { if (bild.tex.nebel) gl.deleteTexture(bild.tex.nebel); bild.tex.nebel = textur({ b, h, d: q }); bild.nb = b * 1000 + h; } else { gl.bindTexture(gl.TEXTURE_2D, bild.tex.nebel); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, b, h, gl.RGBA, gl.UNSIGNED_BYTE, q); }
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, bild.tex.szene); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, bild.tex.rausch);
    gl.uniform1i(P.uSzene, 0); gl.uniform1i(P.uNebel, 1); gl.uniform1i(P.uRausch, 2);
    gl.uniform4f(P.uKam, view.L, view.T, view.R - view.L, view.T - view.B);
    gl.uniform3fv(P.uO, JETZT.o); gl.uniform3fv(P.uU, JETZT.u); gl.uniform3fv(P.uN, JETZT.n); gl.uniform3fv(P.uD, JETZT.d); gl.uniform3fv(P.uH, JETZT.h);
    gl.uniform4f(P.uZug, kam.zx, kam.zy, kam.zx2, kam.zy2);
    gl.uniform4f(P.uMond, kam.mx, kam.my, 0.62, JETZT.m);
    for (let i = 0; i < 3; i += 1) { LAT9[i * 3] = K.LAT[i].x; LAT9[i * 3 + 1] = K.LAT[i].y; LAT9[i * 3 + 2] = kam.licht[i]; }
    gl.uniform3fv(P.uLat, LAT9);
    gl.uniform4f(P.uBlitz, kam.bx, kam.by, kam.blitz, kam.bw); gl.uniform1f(P.uAmb, kam.amb);
    gl.bindVertexArray(bild.platzVao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  // ---------------------------------------------------------------------------
  // Ohne WebGL: derselbe Platz einmal eingefärbt (je halbe Stimmung neu), der
  // Nebel als kleine Leinwand darüber, die Vierecke einzeln
  // ---------------------------------------------------------------------------
  const zweiDPlatz = { bild: null, stufe: -1, zeile: 0, neu: null, daten: null, aus: null };
  function platz2dMalen(kam, sek) {
    const Q = zweiDPlatz, stufe = Math.floor(sek / 12);
    // Das neue Bild entsteht in Streifen, damit nichts stockt.
    if (Q.stufe !== stufe && !Q.daten) { const c = szene.getContext("2d"); Q.daten = c.getImageData(0, 0, szene.width, szene.height); Q.aus = c.createImageData(szene.width, szene.height); Q.zeile = 0; Q.ziel = stufe; Q.f = JSON.parse(JSON.stringify(JETZT)); }
    if (Q.daten) {
      const { width: b, height: h, data: e } = Q.daten, a = Q.aus.data, F = Q.f, bis = Q.bild ? Math.min(h, Q.zeile + 40) : h, f = szene.width / view.cssW;
      for (let y = Q.zeile; y < bis; y += 1) { const wy = (view.oy - y / f) / view.m, k = weich((wy / 15 - 0.25) / 0.85); for (let x = 0; x < b; x += 1) { const o = (y * b + x) * 4, s = e[o] / 255, g = e[o + 1] / 255, n = e[o + 2] / 255, land = n > 0.08, fl = land ? 0.62 * (1 - 0.8 * n * n) : 0.12; for (let i = 0; i < 3; i += 1) { let v = land ? F.d[i] + (F.h[i] - F.d[i]) * s : F.u[i] + (F.o[i] - F.u[i]) * k + s * 0.6; v += (F.n[i] * 0.95 - v) * fl; v += g * (i === 0 ? 0.9 : i === 1 ? 0.6 : 0.26); a[o + i] = v * 255; } a[o + 3] = 255; } }
      Q.zeile = bis;
      if (bis >= h) { const c = Q.bild || leinwand(b, h); c.width = b; c.height = h; c.getContext("2d").putImageData(Q.aus, 0, 0); Q.bild = c; Q.daten = null; Q.aus = null; Q.stufe = Q.ziel; }
    }
    const c = zweiD; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
    c.drawImage(Q.bild, 0, 0, view.pw, view.ph);
    // der Nebel
    const N = nebel; if (!N.klein || N.klein.width !== N.b || N.klein.height !== N.h) { N.klein = leinwand(N.b, N.h); N.daten = N.klein.getContext("2d").createImageData(N.b, N.h); }
    const p = N.daten.data, r = rauschMalen(), warm = kam.licht;
    for (let j = 0; j < N.h; j += 1) for (let i = 0; i < N.b; i += 1) {
      const o = j * N.b + i, wx = view.L + (view.R - view.L) * i / N.b, wy = view.T - (view.T - view.B) * j / N.h;
      const q = (((wy * 18 + kam.zy * 256 + 5120 - N.v[o] * 20) & 255) * 256 + ((wx * 12 + kam.zx * 256 + 5120 - N.u[o] * 20) & 255)) * 4, w = r.d[q] / 255;
      let g = 0; for (let k = 0; k < 3; k += 1) { const zx = wx - K.LAT[k].x, zy = wy - K.LAT[k].y; g += warm[k] / (1 + (zx * zx + zy * zy) * 0.5); }
      const zx = wx - kam.bx, zy = wy - kam.by; const bl = kam.blitz / (1 + (zx * zx + zy * zy) * kam.bw);
      const mw = 1 - Math.exp(-g * 1.5), ew = 0.6 + 0.55 * w;
      p[o * 4] = (lerp(JETZT.n[0] * (0.7 + 0.5 * w), ew, mw) + bl) * 255; p[o * 4 + 1] = (lerp(JETZT.n[1] * (0.7 + 0.5 * w), 0.6 * ew, mw) + bl * 0.86) * 255; p[o * 4 + 2] = (lerp(JETZT.n[2] * (0.7 + 0.5 * w), 0.26 * ew, mw) + bl * 0.6) * 255;
      p[o * 4 + 3] = clamp(N.d[o] * (0.12 + 0.6 * w) * (wy < 0 ? 0.55 : 1) + g * 0.25 + bl * 0.3, 0, 0.94) * 255;
    }
    N.klein.getContext("2d").putImageData(N.daten, 0, 0);
    c.imageSmoothingEnabled = true; c.drawImage(N.klein, 0, 0, view.pw, view.ph);
  }
  // Weisse Lichter werden je Farbe einmal getönt und aufgehoben.
  const getoent = new Map();
  function getoentes(q) {
    const r = Math.min(15, Math.round(TON.r * 15)), gg = Math.min(15, Math.round(TON.g * 15)), b = Math.min(15, Math.round(TON.b * 15));
    if (r === 15 && gg === 15 && b === 15) return null;
    const key = (q[0] * 2048 + q[1]) * 4096 + (r << 8 | gg << 4 | b);
    let c = getoent.get(key); if (c) return c;
    if (getoent.size > 240) getoent.clear();
    const f = Math.min(1, 160 / Math.max(q[2], q[3])); c = leinwand(q[2] * f, q[3] * f);
    const x = c.getContext("2d"); x.drawImage(bogenMalen(), q[0], q[1], q[2], q[3], 0, 0, c.width, c.height);
    x.globalCompositeOperation = "multiply"; x.fillStyle = `rgb(${r * 17}, ${gg * 17}, ${b * 17})`; x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = "destination-in"; x.drawImage(bogenMalen(), q[0], q[1], q[2], q[3], 0, 0, c.width, c.height);
    getoent.set(key, c); return c;
  }
  function viereck2d(q, x, y, ax, ay, bx, by, u0, u1, v0, v1) {
    if (TON.a <= 0.004) return;
    const c = zweiD, m = view.pw / view.cssW;
    c.globalAlpha = TON.a; c.globalCompositeOperation = TON.zu > 0.5 ? "lighter" : "source-over";
    c.setTransform(ax * m, ay * m, bx * m, by * m, x * m, y * m);
    const t = getoentes(q);
    if (t) c.drawImage(t, t.width * u0, t.height * v0, t.width * (u1 - u0), t.height * (v1 - v0), 0, 0, 1, 1);
    else c.drawImage(bogenMalen(), q[0] + q[2] * u0, q[1] + q[3] * v0, q[2] * (u1 - u0), q[3] * (v1 - v0), 0, 0, 1, 1);
  }

  // ---------------------------------------------------------------------------
  // Teilchen: Funken, Schneestaub, Nebelfetzen, Holzsplitter, Rauch (gedeckelt)
  // ---------------------------------------------------------------------------
  const TEILE = Array.from({ length: 190 }, () => ({ art: 0, x: 0, y: 0, vx: 0, vy: 0, leben: 0, dauer: 1, r: 0.1, w: 0, vw: 0, cr: 1, cg: 1, cb: 1, bild: 0 }));
  let teilNr = 0;
  const FUNKE = 0, STAUB = 1, FETZEN = 2, SPLITTER = 3, RAUCH = 4;
  function teil(art, x, y, vx, vy, dauer, r, cr, cg, cb) {
    const p = TEILE[teilNr]; teilNr = (teilNr + 1) % TEILE.length;
    p.art = art; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.leben = dauer; p.dauer = dauer; p.r = r; p.w = Math.random() * TAU; p.vw = (Math.random() - 0.5) * (art === SPLITTER ? 22 : 1.6); p.cr = cr; p.cg = cg; p.cb = cb; p.bild = (Math.random() * 3) | 0;
  }
  function teileTakt(dt) {
    for (const p of TEILE) {
      if (p.leben <= 0) continue;
      p.leben -= dt;
      const zieh = p.art === FUNKE ? 4.5 : p.art === STAUB ? 3 : p.art === SPLITTER ? 1.2 : 2.6, k = Math.exp(-zieh * dt);
      p.vx *= k; p.vy *= k;
      if (p.art === SPLITTER) p.vy -= 13 * dt; else if (p.art === STAUB) p.vy -= 2.2 * dt; else if (p.art === RAUCH) p.vy += 1.6 * dt; else if (p.art === FUNKE) p.vy -= 5 * dt;
      if (p.art !== FUNKE) p.vx += state.windBild * 4 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.w += p.vw * dt;
    }
  }
  const FETZ = ["fetzen0", "fetzen1", "fetzen2"];
  function zeichneTeile() {
    const m = view.m;
    for (const p of TEILE) {
      if (p.leben <= 0) continue;
      const k = p.leben / p.dauer, x = X(p.x), y = Y(p.y);
      if (p.art === FUNKE) { const v = Math.hypot(p.vx, p.vy); farbe(p.cr, p.cg, p.cb, Math.min(1, k * 1.6), 1); gedreht(R.funke, x, y, Math.max(5, m * (0.12 + v * 0.028)), Math.max(1.6, m * p.r * 0.7), Math.atan2(-p.vy, p.vx)); }
      else if (p.art === STAUB) { farbe(p.cr, p.cg, p.cb, k * 0.9, 0); punkt(R.flocke, x, y, m * p.r * (0.6 + 0.4 * k)); }
      else if (p.art === SPLITTER) { farbe(p.cr, p.cg, p.cb, Math.min(1, k * 3), 0); gedreht(R.voll, x, y, m * p.r * 1.7, m * p.r * 0.7, p.w); }
      else { const a = p.art === RAUCH ? 0.42 * k : 0.5 * k * k; farbe(p.cr, p.cg, p.cb, a, p.art === RAUCH ? 0 : 0.12); const r = m * p.r * (1.7 - 0.7 * k); gedreht(R[FETZ[p.bild]], x, y, 2 * r, 2 * r, p.w); }
    }
  }

  // Knallringe, Zahlen
  const KNALLE = Array.from({ length: 5 }, () => ({ x: 0, y: 0, r: 1, doppel: false, t0: -9, w: 0, rot: false }));
  let knallNr = 0;
  function ringAuf(x, y, r, doppel = false, rot = false) { const q = KNALLE[knallNr]; knallNr = (knallNr + 1) % KNALLE.length; q.x = x; q.y = y; q.r = r; q.doppel = doppel; q.rot = rot; q.t0 = state.zeit; q.w = Math.random() * TAU; }
  function zeichneKnalle() {
    const m = view.m;
    for (const q of KNALLE) {
      const t = state.zeit - q.t0, lang = q.doppel ? 0.62 : 0.4;
      if (t < 0 || t > lang) continue;
      const k = t / lang, e = 1 - (1 - k) ** 3, x = X(q.x), y = Y(q.y), aus = (1 - k) ** 1.6;
      if (q.rot) { farbe(1, 0.12, 0.08, aus, 0.7); punkt(R.ring, x, y, m * q.r * (0.5 + e) / 0.8); continue; }
      // Die Druckwelle: innen Gold, aussen ein zweiter, schnellerer Hauch
      farbe(1, 0.86, 0.5, aus, 0.85); punkt(R.ring, x, y, m * q.r * (0.22 + 0.86 * e) / 0.8);
      farbe(0.75, 0.88, 1, aus * 0.5, 0.9); punkt(R.ring, x, y, m * q.r * (0.3 + 1.75 * e) / 0.8);
      if (q.doppel) { farbe(1, 0.7, 0.3, aus * 0.8, 1); punkt(R.ring, x, y, m * q.r * (0.1 + 0.55 * e) / 0.8); }
      const b = 1 - t / (q.doppel ? 0.24 : 0.13);
      if (b > 0) {
        farbe(1, 0.80, 0.42, b, 1); gedreht(R.stern, x, y, m * q.r * (2.1 + 1.6 * (1 - b)), m * q.r * (2.1 + 1.6 * (1 - b)), q.w);
        farbe(1, 0.78, 0.40, 0.8 * b, 1); punkt(R.halo, x, y, m * q.r * 0.9); farbe(1, 1, 0.95, b, 1); punkt(R.halo, x, y, m * q.r * 0.42);
      }
    }
  }
  const ZAHLEN = Array.from({ length: 12 }, () => ({ n: 0, x: 0, y: 0, gross: 1, gold: false, t0: -9, dauer: 1 }));
  let zahlNr = 0;
  function zahl(n, x, y, gross, gold, dauer = 0.85) {
    // Treffen mehrere dicht beieinander ein, stapeln sich die Zahlen, statt sich zu verdecken.
    for (let i = 0; i < 6; i += 1) { const z = ZAHLEN.find((o) => state.zeit - o.t0 < 0.4 && Math.abs(o.x - x) < 0.85 * gross && Math.abs(o.y - y) < 0.4 * (gross + o.gross)); if (!z) break; y = z.y + 0.42 * (gross + z.gross); }
    const z = ZAHLEN[zahlNr]; zahlNr = (zahlNr + 1) % ZAHLEN.length;
    z.n = n; z.x = clamp(x, view.L + 0.9, view.R - 0.9); z.y = Math.min(y, view.T - (view.frei / view.m) - 0.6); z.gross = gross; z.gold = gold; z.t0 = state.zeit; z.dauer = dauer;
  }
  function zeichneZahlen() {
    for (const z of ZAHLEN) {
      const t = state.zeit - z.t0;
      if (t < 0 || t > z.dauer) continue;
      const k = t / z.dauer, auf = t < 0.09 ? 0.4 + 0.9 * (t / 0.09) : 1 + 0.3 * Math.exp(-(t - 0.09) * 14), h = Math.max(24, view.m * 0.95) * z.gross * auf, b = h * 0.6;
      const text = `+${z.n}`, y = Y(z.y + 0.75 * (1 - (1 - k) * (1 - k)));
      let x = X(z.x) - (text.length - 1) * b * 0.5;
      if (z.gold) farbe(1, 0.83, 0.36, Math.min(1, (1 - k) * 3), 0.0); else farbe(0.94, 0.97, 1, Math.min(1, (1 - k) * 3), 0.0);
      for (const c of text) { mitte(R[`z${c}`], x, y, h * 0.71, h); x += b; }
    }
  }
  function effekteLeeren() {
    for (const p of TEILE) p.leben = 0;
    for (const q of KNALLE) q.t0 = -9;
    for (const z of ZAHLEN) z.t0 = -9;
    for (const q of ZUEGE) q.t0 = -9;
    nebel.wellen.length = 0; nebel.d?.fill(1); nebel.u?.fill(0); nebel.v?.fill(0);
    SPUR.n = 0; state.blitz.k = 0; state.stoss = 0;
  }

  // ---------------------------------------------------------------------------
  // Die Geissel: Schnur aus geglätteten Punkten; dahinter die Fläche, die sie
  // überstrichen hat – ein Pinselzug aus Licht mit Borstenstrichen. Nach dem
  // Knall bleibt der Zug kurz stehen und verglüht.
  // ---------------------------------------------------------------------------
  const GN = kern.GN, GM = 2 * GN - 1, LAGEN = 22, LAGE_TEILE = 7;
  const ZX = new Float32Array(GM), ZY = new Float32Array(GM), glattX = new Float32Array(GN), glattY = new Float32Array(GN);
  const SPUR = { x: new Float32Array(LAGEN * GM), y: new Float32Array(LAGEN * GM), kopf: 0, n: 0, zaehler: 0 };
  const ZUEGE = [0, 1].map(() => ({ x: new Float32Array(LAGEN * GM), y: new Float32Array(LAGEN * GM), n: 0, t0: -9, doppel: false }));
  let zugNr = 0;
  const BORSTE = new Float32Array(GM);
  { const r = kern.wuerfel(31); for (let i = 0; i < GM; i += 1) BORSTE[i] = 0.35 + 0.65 * r() * (i % 3 === 0 ? 0.55 : 1); }
  function glaetten(P, ax, ay) {
    const { x, y } = P;
    for (let i = 0; i < GN; i += 1) { if (i === 0 || i === GN - 1) { glattX[i] = x[i]; glattY[i] = y[i]; } else { glattX[i] = (x[i - 1] + 2 * x[i] + x[i + 1]) / 4; glattY[i] = (y[i - 1] + 2 * y[i] + y[i + 1]) / 4; } }
    for (let i = 0; i < GN - 1; i += 1) {
      const a = i ? i - 1 : 0, d = i < GN - 2 ? i + 2 : GN - 1;
      ax[2 * i] = glattX[i]; ay[2 * i] = glattY[i];
      ax[2 * i + 1] = (9 * (glattX[i] + glattX[i + 1]) - glattX[a] - glattX[d]) / 16; ay[2 * i + 1] = (9 * (glattY[i] + glattY[i + 1]) - glattY[a] - glattY[d]) / 16;
    }
    ax[GM - 1] = glattX[GN - 1]; ay[GM - 1] = glattY[GN - 1];
  }
  // Alle paar Teilschritte eine Lage merken.
  function spurTakt(P) {
    SPUR.zaehler += 1;
    if (SPUR.zaehler < LAGE_TEILE) return;
    SPUR.zaehler = 0;
    glaetten(P, ZX, ZY);
    SPUR.kopf = (SPUR.kopf + 1) % LAGEN; SPUR.n = Math.min(LAGEN, SPUR.n + 1);
    SPUR.x.set(ZX, SPUR.kopf * GM); SPUR.y.set(ZY, SPUR.kopf * GM);
  }
  // Beim Knall: den ganzen Schwung festhalten.
  function zugMerken(doppel) {
    const q = ZUEGE[zugNr]; zugNr = (zugNr + 1) % ZUEGE.length;
    q.n = SPUR.n; q.t0 = state.zeit; q.doppel = doppel;
    for (let k = 0; k < SPUR.n; k += 1) { const o = ((SPUR.kopf - k + LAGEN) % LAGEN) * GM; q.x.set(SPUR.x.subarray(o, o + GM), k * GM); q.y.set(SPUR.y.subarray(o, o + GM), k * GM); }
  }
  // Ein Viereck mit vier eigenen Deckkräften (nur WebGL; sonst eine Fläche).
  function streif(x0, y0, a0, x1, y1, a1, x2, y2, a2, x3, y3, a3, r, gg, b) {
    if (!gl) { const c = zweiD, m = view.pw / view.cssW; c.setTransform(m, 0, 0, m, 0, 0); c.globalCompositeOperation = "lighter"; c.globalAlpha = Math.min(1, (a0 + a1 + a2 + a3) / 4); c.fillStyle = `rgb(${b8(r)},${b8(gg)},${b8(b)})`; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x3, y3); c.fill(); return; }
    if (ecken + 4 > ECKEN) return;
    const u = ((R.voll[0] + 6) * UVS) | 0, v = ((R.voll[1] + 6) * UVS) | 0;
    ecke(x0, y0, u, v, tonZahl(r, gg, b, a0)); ecke(x1, y1, u, v, tonZahl(r, gg, b, a1)); ecke(x2, y2, u, v, tonZahl(r, gg, b, a2)); ecke(x3, y3, u, v, tonZahl(r, gg, b, a3));
  }
  const eins = (i) => i, jung = (i) => (SPUR.kopf - i + LAGEN) % LAGEN;
  // Die überstrichene Fläche: qx, qy Lage um Lage (die jüngste zuerst).
  function zugMalen(qx, qy, n, lage, kraft, r, gg, b, schritt) {
    farbe(1, 1, 1, 1, 1);
    for (let k = 0; k < n - 1; k += 1) {
      const o = lage(k) * GM, p = lage(k + 1) * GM, alt = kraft * (1 - k / (n - 1)) ** 1.4, alt2 = kraft * (1 - (k + 1) / (n - 1)) ** 1.4;
      let va = -1;
      for (let i = 12; i < GM; i += schritt) {
        const dx = qx[o + i] - qx[p + i], dy = qy[o + i] - qy[p + i], v = clamp((Math.sqrt(dx * dx + dy * dy) - 0.09) * 3.6, 0, 1) * BORSTE[i] * (i / GM);
        if (va >= 0 && (v > 0.02 || va > 0.02)) { const j = i - schritt; streif(X(qx[o + j]), Y(qy[o + j]), va * alt, X(qx[o + i]), Y(qy[o + i]), v * alt, X(qx[p + i]), Y(qy[p + i]), v * alt2, X(qx[p + j]), Y(qy[p + j]), va * alt2, r, gg, b); }
        va = v;
      }
    }
  }
  function schnur(breit, r, gg, b, a, zu, q) {
    // Ein Band entlang der Schnur, am Griff dick, zur Spitze fein.
    if (!gl) {
      const c = zweiD, m = view.pw / view.cssW; c.setTransform(m, 0, 0, m, 0, 0); c.globalCompositeOperation = zu ? "lighter" : "source-over"; c.globalAlpha = a; c.strokeStyle = `rgb(${b8(r)},${b8(gg)},${b8(b)})`; c.lineCap = "round"; c.lineJoin = "round";
      for (let s = 0; s < GM - 1; s += 10) { c.lineWidth = Math.max(1, view.m * breit * (1.15 - s / GM)); c.beginPath(); c.moveTo(X(ZX[s]), Y(ZY[s])); for (let i = s + 1; i <= Math.min(GM - 1, s + 10); i += 1) c.lineTo(X(ZX[i]), Y(ZY[i])); c.stroke(); }
      return;
    }
    farbe(r, gg, b, a, zu);
    const u = ((q[0] + 6) * UVS) | 0, v0 = ((q[1] + 1) * UVS) | 0, v1 = ((q[1] + q[3] - 1) * UVS) | 0, m = view.m;
    let lx = 0, ly = 0, lu = 0, lv = 0;
    for (let i = 0; i < GM; i += 1) {
      const a0 = i ? i - 1 : 0, a1 = i < GM - 1 ? i + 1 : GM - 1, dx = ZX[a1] - ZX[a0], dy = -(ZY[a1] - ZY[a0]), l = Math.sqrt(dx * dx + dy * dy) || 1;
      const w = Math.max(0.9, m * breit * (1.15 - i / GM)), nx = -dy / l * w, ny = dx / l * w, x = X(ZX[i]), y = Y(ZY[i]);
      if (i && ecken + 4 <= ECKEN) { ecke(lx + lu, ly + lv, u, v0, tonJetzt); ecke(x + nx, y + ny, u, v0, tonJetzt); ecke(x - nx, y - ny, u, v1, tonJetzt); ecke(lx - lu, ly - lv, u, v1, tonJetzt); }
      lx = x; ly = y; lu = nx; lv = ny;
    }
  }
  // Die Bahn der Spitze: ein Pinselstrich aus Borsten, breit, wo sie schnell war.
  const HAAR = [-1, -0.62, -0.3, 0.05, 0.36, 0.7, 1], HAAR_A = [0.35, 0.8, 0.55, 1, 0.6, 0.85, 0.4];
  function pinsel(qx, qy, n, lage, kraft, r, gg, b, breit) {
    farbe(1, 1, 1, 1, 1);
    const m = view.m, e = GM - 1;
    let lx = 0, ly = 0, lnx = 0, lny = 0, lb = 0, la = 0;
    for (let k = 0; k < n; k += 1) {
      const o = lage(k) * GM + e, p = lage(Math.min(n - 1, k + 1)) * GM + e, v0 = lage(Math.max(0, k - 1)) * GM + e, x = X(qx[o]), y = Y(qy[o]);
      const dx = (qx[p] - qx[v0]) * m, dy = -(qy[p] - qy[v0]) * m, l = Math.sqrt(dx * dx + dy * dy) || 1, v = clamp(l / m * 0.9 - 0.1, 0, 1), u = 1 - k / (n - 1);
      const nx = -dy / l, ny = dx / l, w = m * breit * (0.15 + 0.85 * v) * (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, u * 1.1))), a = kraft * v * u ** 0.7;
      if (k && (a > 0.01 || la > 0.01)) for (let i = 0; i < 6; i += 1) { const h0 = HAAR[i], h1 = HAAR[i + 1], f = HAAR_A[i]; streif(lx + lnx * lb * h0, ly + lny * lb * h0, la * f, lx + lnx * lb * h1, ly + lny * lb * h1, la * HAAR_A[i + 1] * 0.8, x + nx * w * h1, y + ny * w * h1, a * HAAR_A[i + 1] * 0.8, x + nx * w * h0, y + ny * w * h0, a * f, r, gg, b); }
      lx = x; ly = y; lnx = nx; lny = ny; lb = w; la = a;
    }
  }
  function zeichneZuege() {
    for (const q of ZUEGE) {
      const t = state.zeit - q.t0, lang = q.doppel ? 0.7 : 0.42;
      if (t < 0 || t > lang) continue;
      const k = 1 - t / lang;
      zugMalen(q.x, q.y, q.n, eins, 0.7 * k * k * (q.doppel ? 1.5 : 1), 1, lerp(0.34, 0.66, k), lerp(0.08, 0.26, k), 2);
      pinsel(q.x, q.y, q.n, eins, 0.85 * k ** 1.5, 1, lerp(0.32, 0.72, k), lerp(0.06, 0.30, k), q.doppel ? 0.6 : 0.34);
    }
    if (SPUR.n > 2) { zugMalen(SPUR.x, SPUR.y, SPUR.n, jung, 0.7, 1, 0.70, 0.28, gl ? 1 : 3); pinsel(SPUR.x, SPUR.y, SPUR.n, jung, 0.8, 1, 0.74, 0.32, 0.3); }
  }
  function zeichneGeissel(P) {
    glaetten(P, ZX, ZY);
    const v = clamp(P.sp / 90, 0, 1);
    schnur(0.36, 1, 0.50, 0.12, 0.30 + 0.3 * v, 1, R.glut);
    schnur(0.115, 0.24, 0.10, 0.04, 0.85, 0.2, R.band);
    schnur(0.080, 1, 0.74, 0.30, 1, 0.25, R.band);
    schnur(0.036, 1, 0.96, 0.76, 1, 0.7, R.band);
    // Der Zwick an der Spitze glüht mit dem Tempo.
    const e = GN - 1; if (v > 0.12) { farbe(1, 0.8, 0.45, v, 1); punkt(R.halo, X(P.x[e]), Y(P.y[e]), view.m * (0.1 + 0.4 * v)); }
  }
  // Ein Knochen: die Punkte (0, t0) und (0, t1) des Bilds kommen auf a und b.
  function knochen(q, t0, t1, ax, ay, bx, by, breit) {
    const dx = bx - ax, dy = by - ay, l = Math.sqrt(dx * dx + dy * dy) || 1, f = l / Math.abs(t1 - t0), h = q[3] * f, w = q[2] * breit, s = t1 > t0 ? 1 : -1;
    const ux = dx / l * s, uy = dy / l * s, k = (q[3] / 2 + t0) * f;     // (ux, uy): im Bild nach unten
    viereck(q, ax - ux * k - uy * w / 2, ay - uy * k + ux * w / 2, uy * w, -ux * w, ux * h, uy * h);
  }
  function zeichneChloepfer(P) {
    const m = view.m, sx = X(K.SX), sy = Y(K.SY), lehn = clamp(P.gx * 0.045, -0.09, 0.09), hub = P.gy * 0.02;
    farbe(1, 1, 1, 0.8); mitte(R.schatten, X(-0.15), Y(-0.05), m * 2.9, m * 0.75);
    // Der Körper lehnt sich in den Schlag, die Füsse bleiben stehen.
    const w = m * 2.8, h = m * 4.267 * (1 + hub), fx = X(K.SX - 0.2), fy = Y(0);
    farbe(1, 1, 1, 1); viereck(R.koerper, fx - w / 2 + lehn * h, fy - h * 0.984, w, 0, -lehn * h, h);
    // Arm: Schulter – Ellbogen – Hand
    const hx = X(K.SX + P.gx), hy = Y(K.SY + P.gy), ax = sx + lehn * m * 2.6, ay = sy, dx = hx - ax, dy = hy - ay, d = Math.min(Math.sqrt(dx * dx + dy * dy) || 1, m * 1.94), l1 = m * 0.98, l2 = m * 0.98;
    const c = clamp((d * d + l1 * l1 - l2 * l2) / (2 * d * l1), -1, 1), a = Math.atan2(dy, dx) + Math.acos(c) * (dx > 0 ? 1 : -1), ex = ax + Math.cos(a) * l1, ey = ay + Math.sin(a) * l1;
    farbe(1, 1, 1, 1);
    knochen(R.stecken, 100, -112, hx, hy, X(P.x[0]), Y(P.y[0]), m / 150 * 0.9);
    knochen(R.arm, -100, 100, ax, ay, ex, ey, m / 150 * 0.86);
    knochen(R.unterarm, -112, 92, ex, ey, hx, hy, m / 150 * 0.84);
  }

  // ---------------------------------------------------------------------------
  // Die Geister, der Wilde Mann, Kinder und Hund, Laternen
  // ---------------------------------------------------------------------------
  // Was in der Nebelbank steckt, sieht man erst, wenn sie aufgerissen ist.
  function sichtbar(S, x, y) {
    const B = S.bank; if (!B || B.k <= 0) return 1;
    const a = Math.hypot(B.x - x, B.y - y) / (B.r * 0.95); if (a >= 1.15) return 1;
    let s = clamp((a - 0.85) / 0.3, 0, 1);
    for (const l of B.loecher) s = Math.max(s, clamp((l.r * 1.1 - Math.hypot(l.x - x, l.y - y)) / 0.5, 0, 1) * clamp((420 - (S.tick - l.t)) / 60, 0, 1));
    return lerp(1, s, B.k);
  }
  function zeichneGeist(S, q, al) {
    const m = view.m, t = state.zeit;
    if (q.warn > 0) {
      // Der Schnelle, bevor er losfährt: Am Rand glimmt es rot, dann schiesst er heraus.
      const k = 1 - q.warn / K.WARN, x = X(q.warnX), y = Y(q.warnY), l = S.lat[q.z], w = Math.atan2(Y(l.y) - y, X(l.x) - x), puls = 0.5 + 0.5 * Math.sin(t * (10 + 16 * k));
      farbe(1, 0.10, 0.07, 0.35 + 0.35 * k + 0.2 * puls, 0.85); punkt(R.halo, x, y, m * (1.1 + 0.7 * k));
      farbe(1, 0.2, 0.12, 0.9 * (0.4 + 0.6 * puls), 0.7); punkt(R.ring, x, y, m * lerp(1.7, 0.55, k) / 0.8);
      const r = Math.cos(w) < 0 ? -1 : 1, b = m * (0.9 + 0.35 * k);
      farbe(1, 1, 1, clamp(k * 3, 0, 1)); gedrehtSp(R.schnell, x + Math.sin(t * 55) * m * 0.04 * k, y, b * 1.36, b, r);
      return;
    }
    const x0 = lerp(q.vorX, q.x, al), y0 = lerp(q.vorY, q.y, al);
    const vx = q.x - q.vorX, vy = -(q.y - q.vorY), v = Math.hypot(vx, vy) || 1e-6;
    // Schweif und Schwanken folgen weich.
    if (q.sx === undefined) { q.sx = vx / v; q.sy = vy / v; q.b0 = t + Math.random() * 9; }
    if (v > 0.002) { q.sx = naeher(q.sx, vx / v, 0.08); q.sy = naeher(q.sy, vy / v, 0.08); }
    const sicht = sichtbar(S, x0, y0) * clamp((S.tick - q.seit) / (q.entlarvt ? 8 : 26), 0, 1);
    const blas = q.blas / K.BLASEN, atem = Math.sin((t + q.b0) * 5), x = X(x0), y = Y(y0) + atem * m * 0.05;
    const gr = q.art === "maske" ? 1.35 : q.art === "schnell" ? 0.95 : 1, sx = q.sx, sy = q.sy;
    if (sicht < 0.05) { farbe(1, 0.12, 0.08, 0.16, 1); punkt(R.halo, x, y, m * 0.7); return; }
    // Dunkler Hof, damit der helle Leib sich vom Nebel löst
    farbe(0.02, 0.04, 0.16, 0.5 * sicht); punkt(R.halo, x - sx * m * 0.25, y - sy * m * 0.25, m * 1.55 * gr);
    // Strähnen, die nachwehen
    const rad = Math.atan2(sx * 0.9 + 0.0, -(sy * 0.9) + 0.45), lang = q.art === "schnell" ? 3.1 : 1.75;
    farbe(0.72, 0.83, 1, 0.8 * sicht, 0.12);
    for (let i = -1; i <= 1; i += 1) gedreht(R.straehne, x, y, m * 0.85 * gr, m * lang * gr, rad + i * 0.34 + 0.16 * Math.sin(t * 3.1 + i * 2 + q.b0), i * m * 0.12, m * lang * gr * 0.40);
    farbe(0.86, 0.93, 1, 0.95 * sicht, 0.08); gedreht(R.fetzen0, x, y, m * 2.0 * gr, m * 2.0 * gr, t * 0.7 + q.b0);
    farbe(0.70, 0.82, 1, 0.7 * sicht, 0.08); gedreht(R.fetzen1, x - sx * m * 0.42 * gr, y - sy * m * 0.42 * gr, m * 1.4 * gr, m * 1.4 * gr, -t * 0.9);
    // Die Maske: das Einzige, was rot ist
    farbe(1, 0.10, 0.06, (0.34 + 0.4 * blas) * sicht, 0.9); punkt(R.halo, x, y, m * (1.15 * gr + 0.5 * blas));
    const neig = clamp(sx * 0.3, -0.3, 0.3) + 0.07 * atem;
    farbe(1, 1, 1, sicht, 0, 0);
    if (q.art === "maske") gedreht(R.maske, x, y, m * 2.1, m * 2.1, neig * 0.6);
    else if (q.art === "schnell") { const r = sx < 0 ? -1 : 1; gedrehtSp(R.schnell, x, y, m * 1.4, m * 1.03, r, Math.atan2(sy * r, Math.abs(sx)) * 0.7 * r); }
    else gedreht(R.husch, x, y, m * (1.08 + 0.12 * blas), m * (1.18 + 0.12 * blas), neig);
  }
  // Wie gedreht, aber gespiegelt, wenn r = −1.
  function gedrehtSp(q, x, y, w, h, r, rad = 0) { const c = Math.cos(rad), s = Math.sin(rad); viereck(q, x - (w / 2) * c * r + (h / 2) * s, y - (w / 2) * s * r - (h / 2) * c, w * c * r, w * s * r, -h * s, h * c); }

  // Die Nebelbank liegt auch vor den Geistern – ausser dort, wo ein Knall sie aufriss.
  function zeichneBank(S) {
    const B = S.bank; if (!B || B.k <= 0.02) return;
    const m = view.m, t = state.zeit, n = JETZT.n, grau = (n[0] + n[1] + n[2]) * 0.4;
    for (let i = 0; i < 11; i += 1) {
      const w = i * 2.4 + 0.12 * Math.sin(t * 0.7 + i), d = B.r * 0.62 * Math.sqrt(i / 11), x = B.x + Math.cos(w) * d * 1.15, y = B.y + Math.sin(w) * d * 0.8;
      let a = 1; for (const l of B.loecher) a = Math.min(a, clamp((Math.hypot(l.x - x, l.y - y) - l.r * 0.7) / 0.9, 0, 1) + clamp((S.tick - l.t - 330) / 90, 0, 1));
      const h = 1.5 + 0.25 * (i % 3); farbe(Math.min(1, lerp(n[0], grau, 0.45) * h + 0.07), Math.min(1, lerp(n[1], grau, 0.45) * h + 0.08), Math.min(1, lerp(n[2], grau, 0.45) * h + 0.09), 0.8 * a * B.k, 0); gedreht(R[FETZ[i % 3]], X(x), Y(y), m * 3.3, m * 2.9, t * 0.16 * (i % 2 ? 1 : -1) + i);
    }
  }
  function zeichneMann(S, al) {
    const M = S.mann; if (!M) return;
    const m = view.m, da = weich((S.tick - M.t0) / kern.UNTERWEGS), weg = M.weg ? clamp((S.tick - M.weg) / 120, 0, 1) : 0, a = da * (1 - weg), t = state.zeit;
    if (a <= 0.01) return;
    const o = kern.mannOrt(S, M, 2, S.tick + al), rest = (M.bis - S.tick) / (M.bis - M.t0), wut = M.weg ? 0 : clamp(1 - rest * 4, 0, 1);
    const kl = lerp(0.8, 0.93, da) * (M.besiegt ? 1 - 0.25 * weg : 1 + 0.06 * weg), stampf = Math.abs(Math.sin(t * (2.2 + 5 * wut))) * 0.08 * (1 + wut * 2);
    const x = X(o.x), y = Y(5.65 - 1.6 * (1 - da) + stampf - (M.besiegt ? weg * 2 : 0));
    farbe(0.02, 0.03, 0.12, 0.55 * a); punkt(R.halo, x, y + m * 0.4, m * 6);
    farbe(1, 1, 1, a, 0, 0.72); gedreht(R.mann, x, y, m * 8.6 * kl, m * 10 * kl, 0.015 * Math.sin(t * 1.7));
    // Seine Augen glühen, je weniger Zeit bleibt.
    farbe(1, 0.35, 0.12, a * (0.35 + 0.55 * wut * (0.5 + 0.5 * Math.sin(t * 14))), 1); for (const s of [-1, 1]) punkt(R.halo, x + s * m * 0.48 * kl, y - m * 2.55 * kl, m * (0.55 + 0.4 * wut));
    for (let i = 0; i < 3; i += 1) {
      const b = kern.mannOrt(S, M, i, S.tick + al), dran = !M.weg && M.folge[M.i] === i, X1 = X(b.x), Y1 = Y(b.y - 1.6 * (1 - da)), schwung = 0.12 * Math.sin(t * 2.4 + i * 2) + (S.tick - M.traf < 60 && M.folge[M.i - 1] === i ? 0.5 * Math.sin((S.tick - M.traf) * 0.35) * (1 - (S.tick - M.traf) / 60) : 0);
      if (dran) { const p = 0.5 + 0.5 * Math.sin(t * 6); farbe(1, 0.72, 0.25, a * (0.75 + 0.25 * p), 1); punkt(R.halo, X1, Y1, m * (2.0 + 0.3 * p)); farbe(1, 0.85, 0.4, a * (0.55 + 0.45 * p), 0.8); punkt(R.ring, X1, Y1, m * (1.02 + 0.1 * p) / 0.8); }
      const h = dran ? 1.15 : 0.42; farbe(h, h, dran ? 1.05 : 0.62, a, 0); gedreht(R.glocke, X1, Y1 - m * 0.6, m * 1.12, m * 1.38, schwung, 0, m * 0.6);
    }
  }
  function zeichneUnschuld(S, al) {
    const m = view.m, t = state.zeit;
    for (const u of S.u) {
      const x = X(lerp(u.vorX, u.x, al)), hops = Math.abs(Math.sin(t * (u.flieht ? 16 : 7))) * (u.flieht ? 0.14 : 0.05), y = Y(0.12 + (u.steht ? 0 : hops)), k = Math.floor(t * (u.flieht ? 9 : 4)) % 2;
      farbe(1, 1, 1, 0.75); mitte(R.schatten, x, Y(0.08), m * (u.art === "stern" ? 3.0 : 2.0), m * 0.42);
      if (u.art === "hund") { farbe(1, 0.75, 0.35, 0.42, 1); punkt(R.halo, x, y - m * 0.5, m * 1.3); farbe(1, 1, 1, 1); gedrehtSp(R[u.steht ? "hund2" : k ? "hund1" : "hund0"], x, y - m * 0.62, m * 1.87, m * 1.33, u.s); }
      else if (u.art === "kinder") {
        // Unter ihren Lichtern liegt ein warmer Kreis: Hier darf es nicht knallen.
        farbe(1, 0.66, 0.24, 0.5, 1); punkt(R.halo, x, y - m * 1.7, m * 2.1); farbe(1, 0.7, 0.3, 0.4, 1); mitte(R.halo, x, Y(0.05), m * 4.4, m * 0.9);
        farbe(1, 1, 1, 1); gedrehtSp(R[k ? "kinder1" : "kinder0"], x, y - m * 1.27, m * 2.53, m * 2.8, u.s);
        if (!u.flieht) for (const [ax, ay] of [[-0.23, 2.26], [0.78, 2.6]]) { farbe(1, 0.72, 0.3, 0.6 + 0.15 * Math.sin(t * 9 + ax * 5), 1); punkt(R.halo, x + ax * u.s * m, y - (ay - 1.4 + 0.13) * m - m * 0.45, m * 0.75); }
      } else {
        farbe(1, 0.7, 0.28, 0.55, 1); punkt(R.halo, x + 0.35 * u.s * m, y - 3.25 * m, m * 2.3); farbe(1, 0.7, 0.3, 0.4, 1); mitte(R.halo, x, Y(0.05), m * 5, m * 0.9);
        farbe(1, 1, 1, 1); gedrehtSp(R.stern2, x, y - m * 2.07, m * 2.8, m * 4.267, u.s);
        farbe(1, 0.86, 0.5, 0.55 + 0.2 * Math.sin(t * 5), 1); gedreht(R.stern, x + 0.35 * u.s * m, y - 3.35 * m, m * 2.2, m * 2.2, t * 0.3);
      }
    }
  }
  function zeichneLaternen(S) {
    const m = view.m, t = state.zeit;
    for (let i = 0; i < 3; i += 1) {
      const l = S.lat[i], h = state.licht[i], x = X(l.x), y = Y(l.y), wehen = state.windBild * 0.2 + 0.05 * Math.sin(t * 1.9 + i * 2), hang = i === 1 ? 0 : 1, not = l.an ? l.blas / K.BLASEN : 0;
      if (h > 0.02) { farbe(1, 0.56, 0.16, 0.42 * h, 1); punkt(R.halo, x, y, m * 2.3); farbe(1, 0.70, 0.30, 0.6 * h, 1); punkt(R.halo, x, y, m * 0.95); }
      const d = 0.55 + 0.45 * h; farbe(d, d, d + 0.05, 1); gedreht(R.laterne, x, y - (hang ? m * 0.46 : 0), m * 0.72, m * 1.056, wehen * hang, 0, hang ? m * 0.46 : 0);
      if (h > 0.02) {
        // Bläst einer, legt sich die Flamme weg und wird klein.
        const fl = 0.9 + 0.12 * Math.sin(t * 17 + i) + 0.08 * Math.sin(t * 31 + i * 3), nx = not ? Math.sin(t * 40) * 0.05 : 0, seit = not ? 0.9 * (S.g.find((q) => q.z === i && q.blas)?.x > l.x ? -1 : 1) : state.windBild * 0.35;
        farbe(1, 0.95, 0.8, h, 0.6); gedreht(R.flamme, x, y + m * 0.28, m * 0.36, m * 0.62 * fl * (1 - 0.45 * not), seit * (0.4 + 0.6 * not) + nx, 0, -m * 0.24);
        farbe(1, 0.95, 0.75, h * 0.9, 1); punkt(R.kern, x, y + m * 0.1, m * 0.2);
      }
      if (not > 0) { const p = 0.5 + 0.5 * Math.sin(t * 26); farbe(1, 0.14, 0.08, 0.55 + 0.45 * p, 0.6); punkt(R.ring, x, y, m * lerp(1.7, 0.7, not) / 0.8); }
    }
  }
  // Die Gegner: blasse kleine Chlöpfer hinten auf dem Platz, mit Namen.
  const PLAETZE = [-1.7, 1.9, -3.1, 3.2, -2.4, 2.6, -3.9, 4.0];
  const namen = [];
  const hexRgb = (h) => (/^#[0-9a-f]{6}$/i.test(h || "") ? [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255] : [0.85, 0.78, 1]);
  function zeichneGegner() {
    namen.length = 0;
    if (!gegner || state.phase === "bereit" || state.demo) return;
    const m = view.m; let i = 0;
    (window.LernappGeist?.orte?.(gegner) || []).forEach((o) => {
      if (o.ziel) return;
      if (i >= PLAETZE.length) return;
      const x = PLAETZE[i], y = 0.55 + (i % 2) * 0.1, f = hexRgb(o.farbe), a = 0.62 * (o.blass ?? 1), k = 0.4; i += 1;
      farbe(f[0], f[1], f[2], a, 0.15); mitte(R.koerper, X(x - 0.2 * k), Y(y + 2.067 * k), m * 2.8 * k, m * 4.267 * k);
      const hx = x + o.a / HAND_Q * k, hy = y + (2.6 + o.b / HAND_Q) * k; farbe(f[0], f[1], f[2], a, 0.4);
      const sx = X(x), sy = Y(y + 2.6 * k), ex = X(hx), ey = Y(hy), l = Math.hypot(ex - sx, ey - sy); gedreht(R.voll, (sx + ex) / 2, (sy + ey) / 2, l, m * 0.09, Math.atan2(ey - sy, ex - sx));
      namen.push({ ...o, sx: X(x), sy: Y(y + 4.2 * k) - 15 * ((i - 1) >> 1), weit: "" });
    });
  }

  // ---------------------------------------------------------------------------
  // Schneeflocken und der Wind
  // ---------------------------------------------------------------------------
  const FLOCKEN = Array.from({ length: 44 }, (_, i) => ({ u: Math.random(), v: Math.random(), n: 0.35 + 0.65 * (i / 44), p: Math.random() * TAU }));
  function flockenTakt(dt) {
    const w = state.windBild;
    for (const f of FLOCKEN) { f.v += dt * (0.03 + 0.05 * f.n) * (1 + Math.abs(w)); f.u += dt * (w * 0.75 * f.n + 0.012 * Math.sin(state.zeit * 0.9 + f.p)); if (f.v > 1.03) { f.v = -0.03; f.u = Math.random(); } if (f.u > 1.05) f.u -= 1.1; else if (f.u < -0.05) f.u += 1.1; }
  }
  function zeichneFlocken() {
    const w = state.windBild, st = Math.abs(w), b = Math.max(2.2, view.m * 0.075);
    for (const f of FLOCKEN) {
      const x = f.u * view.cssW, y = f.v * view.cssH;
      if (st > 0.12) { farbe(0.86, 0.93, 1, 0.5 * f.n, 0.4); gedreht(R.funke, x, y, b * (2 + 16 * st * f.n), b * 0.9 * f.n, w > 0 ? 0.08 : Math.PI - 0.08); } else { farbe(0.9, 0.95, 1, 0.75 * f.n, 0.2); punkt(R.flocke, x, y, b * f.n); }
    }
    // Böen: lange Schleier quer übers Bild
    if (st > 0.15) for (let i = 0; i < 6; i += 1) { const l = view.m * 6, u = ((state.zeit * (0.55 + 0.1 * (i % 3)) * (w > 0 ? 1 : -1) + i * 0.37) % 1 + 1) % 1, x = lerp(-l, view.cssW + l, u), y = Y(1.4 + i * 1.55 + 0.4 * Math.sin(state.zeit * 2 + i)); farbe(0.8, 0.9, 1, 0.3 * Math.min(1, st), 0.5); gedreht(R.straehne, x, y, view.m * 0.9, l, w > 0 ? Math.PI / 2 : -Math.PI / 2); }
  }
  // In der Vorführung und am Anfang zeigt ein Finger, wie es geht.
  const zeig = { x: 0, y: 0, a: 0, sx: new Float32Array(12), sy: new Float32Array(12) };
  function zeichneFinger() {
    if (zeig.a < 0.02) return;
    const x = view.cssW / 2 + zeig.x, y = (view.hoch ? Math.min(lerp(view.oy, view.cssH, 0.4), view.cssH - 122) : Y(1.5)) - zeig.y, r = 21;
    const X0 = view.hoch ? 0 : Math.min(view.cssW * 0.28, view.m * 6.4);
    for (let i = 11; i >= 0; i -= 1) { farbe(1, 0.86, 0.5, 0.16 * zeig.a * (1 - i / 12), 0.6); punkt(R.kern, x + X0 + (zeig.sx[i] - zeig.x), y - (zeig.sy[i] - zeig.y), r * (1 - i * 0.05)); }
    farbe(1, 1, 1, 0.3 * zeig.a, 0.2); punkt(R.kern, x + X0, y, r); farbe(1, 0.92, 0.7, 0.9 * zeig.a, 0.3); punkt(R.ring, x + X0, y, r / 0.8);
  }

  // ---------------------------------------------------------------------------
  // Schrift: Ansagen, Namen, Zielmarke der Tasten
  // ---------------------------------------------------------------------------
  let hudVoll = false;
  function zeichneHud() {
    const A = state.ansage, etwas = Boolean(A) || namen.length > 0 || tasten.aktiv > 0;
    if (!etwas && !hudVoll) return;
    g.setTransform(view.hd, 0, 0, view.hd, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, view.cssW, view.cssH);
    hudVoll = etwas;
    if (!etwas) return;
    if (namen.length) window.LernappGeist.namen(g, namen, { breit: view.cssW, hoch: view.cssH });
    if (tasten.aktiv > 0 && state.phase === "spiel") {
      const x = X(K.SX + Math.cos(tasten.w) * tasten.d), y = Y(K.SY + Math.sin(tasten.w) * tasten.d);
      g.globalAlpha = Math.min(0.85, tasten.aktiv); g.strokeStyle = "#ffe2a0"; g.lineWidth = 2; g.setLineDash([5, 6]); g.beginPath(); g.arc(x, y, view.m * K.RK, 0, TAU); g.stroke(); g.setLineDash([]); g.beginPath(); g.moveTo(x - 6, y); g.lineTo(x + 6, y); g.moveTo(x, y - 6); g.lineTo(x, y + 6); g.stroke();
    }
    if (A) {
      const t = state.zeit - A.t0, a = Math.min(1, t * 6, (A.dauer - t) * 4);
      if (a > 0) {
        const gross = clamp(view.cssW * 0.042, 14.5, 20);
        g.font = `700 ${gross}px "Iowan Old Style", "Palatino Linotype", Georgia, serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
        const zeilen = []; let zeile = "";
        for (const wort of A.text.split(" ")) { const neu = zeile ? `${zeile} ${wort}` : wort; if (zeile && g.measureText(neu).width > Math.min(view.cssW - 40, 460)) { zeilen.push(zeile); zeile = wort; } else zeile = neu; }
        zeilen.push(zeile);
        const y0 = view.hoch ? lerp(view.oy, view.cssH, 0.42) - (zeilen.length - 1) * gross * 0.6 : view.cssH - Math.max(26, view.m * 0.55) - (zeilen.length - 1) * gross * 1.25;
        g.globalAlpha = a; g.lineWidth = gross * 0.34; g.strokeStyle = "rgba(10, 16, 44, 0.75)";
        zeilen.forEach((z, i) => { const y = y0 + i * gross * 1.3; g.strokeText(z, view.cssW / 2, y); g.fillStyle = "#fff0c8"; g.fillText(z, view.cssW / 2, y); });
      }
    }
    g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------------
  // Ein Bild
  // ---------------------------------------------------------------------------
  const kam = { zx: 0, zy: 0, zx2: 0, zy2: 0, mx: 0, my: 0, licht: [1, 1, 1], bx: 0, by: 0, blitz: 0, bw: 0.3, amb: 1 };
  function zeichnen() {
    if (gl && (!bild.ok || gl.isContextLost())) return;
    if (!szene) return;
    const S = lauf(), P = state.P, t = state.zeit, sek = S.ms / 1000;
    stimmungStellen(sek);
    // Rütteln: das ganze Bild um ein paar Bildpunkte
    const ox = view.ox, oy = view.oy, st = ruhig() ? 0 : state.stoss * state.stoss * view.m * 0.16;
    if (st > 0.2) { view.ox += Math.sin(t * 91) * st; view.oy += Math.cos(t * 77) * st; }
    // Der Nebel zieht, mit dem Wind schneller; der Mond steigt und sinkt.
    kam.mx = view.hoch ? -3.3 + 0.012 * sek : 3.6 + 0.012 * sek; kam.my = (view.oy - view.frei) / view.m - 1.25 - 0.004 * sek;
    kam.licht = state.licht; kam.amb = lerp(state.amb, 1, 0.65 * weich((sek - 90) / 60)); kam.bx = state.blitz.x; kam.by = state.blitz.y; kam.blitz = state.blitz.k; kam.bw = state.blitz.w;
    if (gl) platzZeigen(kam); else platz2dMalen(kam, sek);
    const al = clamp(state.demo ? state.demo.rest / K.TAKT_MS : state.rest / K.TAKT_MS, 0, 1);
    zeichneMann(S, al);
    zeichneGegner();
    zeichneLaternen(S);
    zeichneUnschuld(S, al);
    zeichneZuege();
    zeichneChloepfer(P);
    for (const q of S.g) zeichneGeist(S, q, al);
    zeichneBank(S);
    zeichneGeissel(P);
    zeichneTeile();
    zeichneKnalle();
    zeichneFlocken();
    zeichneZahlen();
    zeichneFinger();
    stapelZeigen();
    view.ox = ox; view.oy = oy;
    zeichneHud();
  }

  // ---------------------------------------------------------------------------
  // Was im Kern geschieht, wird Bild und Ton
  // ---------------------------------------------------------------------------
  function sagen(was, spaeter = 0) {
    if (state.demo || !ANSAGEN[was] || state.angesagt.has(was)) return;
    state.angesagt.add(was);
    state.ansage = { text: ANSAGEN[was], t0: state.zeit + spaeter, dauer: 2.7 };
  }
  function ereignisse(S) {
    const spiel = state.phase === "spiel";
    for (const e of S.ereignis) {
      if (e.art === "knall") {
        const k = clamp((e.v - 60) / 70, 0, 1), zufallHoch = 0.94 + Math.random() * 0.12;
        state.letzterKnall = state.zeit; state.leer = 0;
        ringAuf(e.x, e.y, e.r, e.doppel); nebelReissen(e.x, e.y, e.r * 1.25, e.doppel ? 1.6 : 1); zugMerken(e.doppel);
        Object.assign(state.blitz, { x: e.x, y: e.y, k: e.doppel ? 2.0 : 0.8 + 0.3 * k, w: e.doppel ? 0.10 : 0.42 });
        state.stoss = Math.max(state.stoss, e.doppel ? 1 : 0.35 + 0.25 * k);
        // Ein Treffer mit Wucht hält den Platz einen Augenblick an; die Schnur läuft weiter.
        if (spiel && !ruhig()) state.halt = e.doppel ? 0.07 : e.n >= 2 ? 0.045 : 0;
        for (let i = 0, n = e.doppel ? 34 : 13; i < n; i += 1) { const w = Math.random() * TAU, v = (4 + Math.random() * 11) * (e.doppel ? 1.6 : 1); teil(FUNKE, e.x, e.y, Math.cos(w) * v + e.ux * 3, Math.sin(w) * v + e.uy * 3, 0.22 + Math.random() * 0.3, 0.07 + Math.random() * 0.05, 1, 0.8, 0.42); }
        for (let i = 0; i < 9; i += 1) { const w = Math.random() * TAU, v = 2 + Math.random() * 5; teil(STAUB, e.x + Math.cos(w) * 0.3, e.y + Math.sin(w) * 0.3, Math.cos(w) * v, Math.sin(w) * v, 0.5 + Math.random() * 0.5, 0.05 + Math.random() * 0.06, 0.95, 0.98, 1); }
        if (e.doppel) ton("geisselchloepfer.doppel", { laut: 1, hoehe: zufallHoch }, 0);
        ton("geisselchloepfer.knall", { laut: (0.5 + 0.35 * k) * (0.55 + 0.45 * e.erholt), hoehe: zufallHoch * (0.84 + 0.36 * k) }, 0);
        if (spiel) kids()?.vibrate?.(e.doppel ? [18, 30, 26] : 9);
      } else if (e.art === "treffer") {
        if (e.was === "glocke") {
          zahl(e.plus, e.x, e.y + 0.4, 1.35, true, 1.0); ringAuf(e.x, e.y, 1.7);
          for (let i = 0; i < 12; i += 1) { const w = Math.random() * TAU, v = 3 + Math.random() * 7; teil(FUNKE, e.x, e.y, Math.cos(w) * v, Math.sin(w) * v, 0.4 + Math.random() * 0.3, 0.1, 1, 0.75, 0.3); }
          ton("geisselchloepfer.glocke", { hoehe: [0.84, 1, 1.26][e.glocke] || 1, laut: 0.9 }, 0); state.stoss = Math.max(state.stoss, 0.6);
          continue;
        }
        zahl(e.plus, e.x, e.y + 0.2, 0.86 + 0.17 * Math.min(6, e.n), e.n > 1, 0.75 + 0.08 * e.n);
        const g0 = e.g, ax = g0.x - S.lat[Math.max(0, g0.z)].x;
        if (e.was === "maske") {
          // Das Holz birst
          for (let i = 0; i < 15; i += 1) { const w = Math.random() * TAU, v = 3 + Math.random() * 7, h = i % 4; teil(SPLITTER, e.x + Math.cos(w) * 0.4, e.y + Math.sin(w) * 0.4, Math.cos(w) * v, Math.sin(w) * v + 3, 0.7 + Math.random() * 0.5, 0.1 + Math.random() * 0.14, h === 3 ? 0.9 : 0.82, h === 3 ? 0.82 : 0.13, h === 3 ? 0.62 : 0.14); }
          ton("geisselchloepfer.maske", { laut: 0.85, hoehe: 0.95 + Math.random() * 0.12 }, 0);
        } else {
          for (let i = 0; i < 6; i += 1) { const w = Math.random() * TAU, v = 1.5 + Math.random() * 3.5; teil(FETZEN, e.x, e.y, Math.cos(w) * v, Math.sin(w) * v + 0.8, 0.55 + Math.random() * 0.4, 0.55 + Math.random() * 0.45, 0.80, 0.89, 1); }
          for (let i = 0; i < 6; i += 1) { const w = Math.random() * TAU, v = 2 + Math.random() * 6; teil(SPLITTER, e.x, e.y, Math.cos(w) * v + Math.sign(ax), Math.sin(w) * v + 2, 0.5 + Math.random() * 0.3, 0.06 + Math.random() * 0.08, 0.92, 0.17, 0.15); }
          ton("geisselchloepfer.geist", { laut: 0.5 + 0.06 * Math.min(5, e.n), hoehe: 0.86 + 0.13 * Math.min(6, e.n), verzoegerung: 0.05 + 0.05 * (e.n - 1) }, 0);
        }
        if (e.n >= 3) state.stoss = Math.max(state.stoss, 0.6 + 0.08 * e.n);
      } else if (e.art === "kommt") {
        if (e.g.art === "schnell") ton("geisselchloepfer.schnell", { laut: 0.6, hoehe: 0.94 + Math.random() * 0.12 }, 0);
       
      } else if (e.art === "blaest") { ton("geisselchloepfer.blasen", { laut: 0.8 }, 0); }
      else if (e.art === "aus") {
        ringAuf(e.x, e.y, 2.1, false, true); nebelReissen(e.x, e.y, 0.8, 0.5);
        for (let i = 0; i < 9; i += 1) teil(RAUCH, e.x + (Math.random() - 0.5) * 0.3, e.y + 0.1, (Math.random() - 0.5) * 1.2, 0.8 + Math.random() * 1.6, 1.1 + Math.random() * 0.8, 0.35 + Math.random() * 0.4, 0.30, 0.34, 0.48);
        for (let i = 0; i < 10; i += 1) teil(FUNKE, e.x, e.y, (Math.random() - 0.5) * 7, Math.random() * 6, 0.5, 0.08, 1, 0.45, 0.12);
        ton("geisselchloepfer.aus", { laut: 0.95 }, 0); state.stoss = Math.max(state.stoss, 0.8);
        if (spiel) kids()?.vibrate?.([24, 30, 40]);
      } else if (e.art === "schreck") {
        ringAuf(e.x, e.y, 1.7, false, true); ton(e.u.art === "hund" ? "geisselchloepfer.hund" : "geisselchloepfer.schreck", { laut: 0.9 }, 0);
      } else if (e.art === "unschuld") {
        ton(e.u.art === "hund" ? "geisselchloepfer.hund" : "geisselchloepfer.kinder", { laut: e.u.art === "hund" ? 0.5 : 0.6, hoehe: e.u.art === "stern" ? 0.8 : 1 }, 0);
        if (S.A.typ !== "misch") sagen(e.u.art);
      } else if (e.art === "vertrieben") {
        for (let i = 0; i < 26; i += 1) { const w = Math.random() * TAU, v = 2 + Math.random() * 8; teil(FETZEN, e.x + (Math.random() - 0.5) * 3, 5 + (Math.random() - 0.5) * 5, Math.cos(w) * v, Math.sin(w) * v, 0.8 + Math.random() * 0.7, 1.0 + Math.random() * 0.9, 0.7, 0.8, 1); }
        nebelReissen(0, 6, 4.2, 1.8); ringAuf(0, 6, 4.6); state.stoss = 1; Object.assign(state.blitz, { x: 0, y: 6, k: 1.8, w: 0.06 });
        ton("geisselchloepfer.vertrieben", { laut: 0.9 }, 0);
        if (e.z >= 0) { const l = S.lat[e.z]; ringAuf(l.x, l.y, 1.8); for (let i = 0; i < 12; i += 1) teil(FUNKE, l.x, l.y, (Math.random() - 0.5) * 8, Math.random() * 8, 0.7, 0.1, 1, 0.8, 0.4); }
      } else if (e.art === "stampft") { state.stoss = 1; ton("geisselchloepfer.stampft", { laut: 1 }, 0); for (let i = 0; i < 20; i += 1) teil(STAUB, (Math.random() - 0.5) * 8, 0.3, (Math.random() - 0.5) * 6, 2 + Math.random() * 5, 0.9, 0.12, 0.95, 0.98, 1); }
      else if (e.art === "riss") nebelReissen(e.x, e.y, 2.0, 1.3);
      else if (e.art === "mann") { sagen("mann", 0.6); ton("geisselchloepfer.stampft", { laut: 0.7, hoehe: 1.1 }, 0); }
      else if (e.art === "welle") { if (e.typ !== "misch") { if (e.typ === "paar" ? state.neuling : e.typ !== "mann" && e.typ !== "kinder" && e.typ !== "stern" && e.typ !== "hund") sagen(e.typ); } }
      else if (e.art === "ende") schlussBild(S, e, state.phase === "zuschauen");
    }
  }

  // Die letzte Laterne ist aus: Dunkel, der Nebel schliesst sich, die Masken glühen.
  function schlussBild(S, e, nurBild = false) {
    if (state.demo) { state.demo = null; return; }
    if (state.endet) return;
    // In der Aufzeichnung steht, dass hier Schluss war (c, + 4).
    if (state.phase === "spiel") { state.ort = { ...state.ort, c: state.probe + 4 }; gegner?.takt(state.punkte, state.ort); }
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms;
    state.grund = e.grund;
    state.ansage = null;
    finger.id = null;
    state.stoss = 1;
    ton("geisselchloepfer.ende", { laut: 0.9, verzoegerung: 0.12 }, 0);
    if (nurBild) return;
    kids()?.vibrate?.([30, 40, 60]);
    clearStep();
    stepTimer = window.setTimeout(finish, ENDE_MS);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  // Die Geissel n Teilschritte weiter; die Hand geht dabei von (x0, y0) nach (x1, y1).
  function geisselWeiter(P, n, x0, y0, x1, y1, wind, zaehlt) {
    for (let k = 1; k <= n; k += 1) {
      kern.geisselTeil(P, x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, wind);
      if (state.ziel) fuehren(P);
      spurTakt(P);
      if (P.knall && zaehlt && !state.knallWartet) state.knallWartet = P.knall;
    }
    // Das Zischen: einmal je Schwung, sobald die Hand richtig zieht.
    if (P.td === P.t || P.t - P.td < 0.012) { if (P.pv > 9 && state.zeit - state.zischt > 0.24) { state.zischt = state.zeit; ton("geisselchloepfer.zisch", { laut: clamp(0.25 + P.pv * 0.022, 0, 0.85), hoehe: 0.85 + Math.min(0.5, P.pv * 0.018) }, 0); } }
  }
  // Beim Zuschauen: Die Spitze trifft dort ein, wo es damals knallte.
  function fuehren(P) {
    const z = state.ziel, e = GN - 1, r = Math.max(G.H, z.rest), k = Math.min(1, G.H / r), dx = (z.x - P.x[e]) * k, dy = (z.y - P.y[e]) * k;
    z.rest -= G.H;
    for (let i = 8; i < GN; i += 1) { const u = (i - 7) / (GN - 8), a = u * u; P.x[i] += dx * a; P.y[i] += dy * a; }
  }

  const PW = { x: 0, y: 0, lx: 0, ly: 0 };
  function pilotSchritt(S, p, P, zaehlt) {
    kern.pilotFinger(S, p, S.ms / 1000, PW);
    const dx = PW.x - PW.lx, dy = PW.y - PW.ly, x0 = P.hx, y0 = P.hy; PW.lx = PW.x; PW.ly = PW.y;
    kern.handZieht(P, dx / G.EINH, dy / G.EINH, kern.DT);
    geisselWeiter(P, 10, x0, y0, P.hx, P.hy, S.wind, zaehlt);
  }
  // Ein Schlag mit den Tasten: derselbe Zug, den ein Finger machen würde.
  function tastenSchlag() {
    const S = state.S, t = state.zeit;
    if (tasten.p?.zug && t - tasten.p.zug.t0 < 0.3) return;
    tasten.p ||= kern.pilotNeu({ pause: 0 });
    const vor = kern.zugFuer(tasten.d) * (1 + 0.02 * Math.abs(S.wind));
    tasten.p.zug = { t0: t, x: 0, y: 0, c: Math.cos(tasten.w), s: Math.sin(tasten.w), aus: 45, aT: 0.13, vor, vT: 0.12, rk: vor * 0.4, rT: 0.14, doppel: false, dW: 0, dT: 1, ganz: 0.4 };
    tasten.wo.x = 0; tasten.wo.y = 0;
  }
  function fingerTakt(dt) {
    const S = state.S, P = state.P, x0 = P.hx, y0 = P.hy;
    let dx = finger.dx, dy = -finger.dy; finger.dx = 0; finger.dy = 0;
    state.leer += Math.hypot(dx, dy);
    if (tasten.p?.zug) { const lx = tasten.wo.x, ly = tasten.wo.y; kern.pilotFinger(S, tasten.p, state.zeit, tasten.wo); dx += tasten.wo.x - lx; dy += tasten.wo.y - ly; }
    kern.handZieht(P, dx / G.EINH, dy / G.EINH, Math.max(dt, 0.001));
    state.restG += dt;
    const n = Math.floor(state.restG / G.H + 1e-6); state.restG -= n * G.H;
    if (n > 0) geisselWeiter(P, n, x0, y0, P.hx, P.hy, S.wind, state.phase === "spiel" && !state.endet);
  }

  // Alle drei Schritte eine Probe: wo die Hand ist, der Knall darin.
  function aufzeichnen() {
    state.ort = { a: Math.round(state.P.hx * HAND_Q), b: Math.round(state.P.hy * HAND_Q), c: state.probe };
    state.probe = 0;
    gegner?.takt(state.punkte, state.ort);
  }
  function nachSchritt(S) {
    ereignisse(S);
    if (S.punkte !== state.punkte) { state.punkte = S.punkte; shell.setCount(state.punkte); }
  }
  function spielTakt(dt) {
    const S = state.S;
    if (!state.autopilot) fingerTakt(dt);
    if (state.halt > 0) { state.halt -= dt; return; }
    state.rest = Math.min(state.rest + dt * 1000, 400);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      if (state.autopilot) pilotSchritt(S, state.autopilot, state.P, true);
      let k = null;
      // Höchstens ein Knall je Probe; gerechnet wird mit der gerundeten Zahl.
      if (state.knallWartet && !state.probe) { state.probe = kern.alsZahl(state.knallWartet, S.tick % K.EIN + 1); k = kern.ausZahl(state.probe); state.knallWartet = null; }
      kern.schritt(S, k);
      nachSchritt(S);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) aufzeichnen();
    }
    if (S.aus) state.rest = 0;
    // Hinweise für Neue: Es hat noch nie geknallt.
    if (state.neuling && !state.autopilot && !S.knalle && !state.ansage && S.ms > 3200 && !state.angesagt.has("wie")) { state.angesagt.add("wie"); state.ansage = { text: "Kurz ausholen, dann schnell zum Geist hin schlagen", t0: state.zeit, dauer: 3 }; }
    // … oder die Hand bewegt sich viel, aber zu gemächlich.
    else if (state.neuling && !state.autopilot && S.knalle && !state.ansage && state.leer > 900 && !state.angesagt.has("rasch")) { state.angesagt.add("rasch"); state.leer = 0; state.ansage = { text: "Rascher zuschlagen: Erst der Knall vertreibt sie", t0: state.zeit, dauer: 2.6 }; }
  }

  // Vor dem Start führt sich das Spiel selbst vor – nie vom Anfang an, sonst meint man, die eigene Runde
  // laufe schon. Geprüfte Läufe, still vorgespult: Zu sehen ist er erst gegen Morgen, wenn der Himmel sich färbt.
  const DEMO_SAATEN = [2, 5, 7, 13], DEMO_AB = 108000, DEMO_S = 30;
  let demoNr = Math.floor(Math.random() * DEMO_SAATEN.length);
  function demoSchritt(D) {
    pilotSchritt(D.S, D.p, state.P, true);
    const k = state.knallWartet ? kern.ausZahl(kern.alsZahl(state.knallWartet, 1)) : null; state.knallWartet = null;
    kern.schritt(D.S, k);
    if ((Math.abs(PW.x) > 60 || Math.abs(PW.y) > 60) && !D.p.zug) { D.p.fx = PW.x * 0.92; D.p.fy = PW.y * 0.92; PW.lx -= PW.x * 0.08; PW.ly -= PW.y * 0.08; PW.x = D.p.fx; PW.y = D.p.fy; }
  }
  function demoNeu() {
    demoNr = (demoNr + 1) % DEMO_SAATEN.length;
    const saat = DEMO_SAATEN[demoNr], S = kern.neuerLauf(kern.neueWelt(kern.wuerfel(saat * 7919)));
    const D = state.demo = { S, p: kern.pilotNeu({ pause: 0.2, sicht: 0.2, geduld: 0.2, saat }), rest: 0, bis: 0 };
    PW.x = 0; PW.y = 0; PW.lx = 0; PW.ly = 0; state.P = kern.geisselNeu(); state.knallWartet = null;
    // Bis kurz davor ist der Platz leer, das kostet nichts; danach spielt der Pilot.
    while (S.ms < DEMO_AB - 5000) { S.g.length = 0; S.u.length = 0; S.mann = null; kern.schritt(S); }
    while (!S.aus && S.ms < DEMO_AB) demoSchritt(D);
    S.ereignis.length = 0; D.bis = S.tick + DEMO_S * 1000 / K.TAKT_MS;
  }
  function demoTakt(dt) {
    if (!state.demo) demoNeu();
    const D = state.demo;
    D.rest = Math.min(D.rest + dt * 1000, 200);
    while (D.rest >= K.TAKT_MS) {
      D.rest -= K.TAKT_MS;
      demoSchritt(D);
      ereignisse(D.S);
      if (!state.demo || D.S.aus || D.S.tick > D.bis) { demoNeu(); return; }
    }
    // Der Finger der Vorführung
    for (let i = 11; i > 0; i -= 1) { zeig.sx[i] = zeig.sx[i - 1]; zeig.sy[i] = zeig.sy[i - 1]; }
    zeig.x = PW.x * 0.9; zeig.y = PW.y * 0.9; zeig.sx[0] = zeig.x; zeig.sy[0] = zeig.y;
  }

  function nebenbei(dt) {
    const S = lauf();
    zeig.a = naeher(zeig.a, state.phase === "bereit" ? 1 : 0, dt * 6);
    state.stoss = Math.max(0, state.stoss - dt * 3.6);
    state.blitz.k = state.blitz.k > 0.02 ? state.blitz.k * Math.exp(-dt * 11) : 0;
    state.windBild = naeher(state.windBild, S.wind, dt * 4);
    let n = 0;
    for (let i = 0; i < 3; i += 1) { const l = S.lat[i], soll = l.an ? (1 - 0.55 * l.blas / K.BLASEN) * (0.93 + 0.07 * Math.sin(state.zeit * 11 + i * 2)) : 0; state.licht[i] = naeher(state.licht[i], soll, dt * (l.an ? 9 : 14)); if (l.an) n += 1; }
    state.amb = naeher(state.amb, [0.34, 0.62, 0.84, 1][n], dt * 3.5);
    state.dichte = naeher(state.dichte, state.endet ? 2.3 : [1.6, 1.42, 1.18, 1][n], dt * (state.endet ? 2.2 : 0.8));
    const M = S.mann; state.mannDa = M ? weich((S.tick - M.t0) / kern.UNTERWEGS) : 0;
    const w = state.windBild; kam.zx += dt * (0.010 - w * 0.10); kam.zy += dt * 0.006; kam.zx2 -= dt * (0.017 + w * 0.16); kam.zy2 += dt * 0.012;
    if (state.ansage && state.zeit - state.ansage.t0 > state.ansage.dauer) state.ansage = null;
    tasten.aktiv = Math.max(0, tasten.aktiv - dt);
    if (tasten.links !== tasten.rechts) { tasten.w = clamp(tasten.w + (tasten.links ? 1 : -1) * 3.1 * dt, 0.02, Math.PI - 0.02); tasten.aktiv = 2.5; }
    if (tasten.hoch !== tasten.runter) { tasten.d = clamp(tasten.d + (tasten.hoch ? 1 : -1) * 5 * dt, 3.4, 6.4); tasten.aktiv = 2.5; }
    teileTakt(dt); flockenTakt(dt);
    // Schnur und Geister ziehen den Nebel mit.
    const P = state.P;
    if (P && P.sp > 25) for (let i = 14; i < GN; i += 4) { const v = Math.hypot(P.vx[i], P.vy[i]); if (v > 14) nebelStreifen(X(P.x[i]), Y(P.y[i]), P.vx[i] * 0.4, -P.vy[i] * 0.4, view.m * 0.5, Math.min(0.3, v * 0.005)); }
    nebelTakt(Math.min(dt, 0.034));
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt(dt);
    else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    else if (state.phase === "spiel") {
      // Ist die Runde aus, läuft die Uhr weiter, und die Aufzeichnung hält das
      // Ende fest: So sieht man es beim Zuschauen so lange wie damals.
      state.S.ms += dt * 1000;
      gegner?.takt(state.punkte, state.ort);
      if (!state.autopilot) fingerTakt(dt);
    }
    nebenbei(dt);
    klangTakt();
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    gueteTakt((now - last) / 1000);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    messen();
    takt(dt);
    zeichnen();
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf in seiner eigenen Welt: Der Zufall hält die Saat
  // (geist.js, zuschauer), und jeder Knall fällt im selben Schritt wie damals.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.demo = null;
    effekteLeeren();
    state.P = kern.geisselNeu();
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    kulisseAn();
  }
  function zuschauenTakt() {
    const L = zuschauer?.lauf, S = state.S, P = state.P;
    if (!L?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), L.dauer), breit = K.TAKT_MS * K.EIN;
    let n = 0;
    while (!state.endet && !S.aus && S.ms + K.TAKT_MS <= t + 1e-6 && n < 200) {
      const v = S.tick % K.EIN;
      if (v === 0) {
        // Damals war hier Schluss (c, + 4).
        if (state.schauC & 4) { S.aus = true; schlussBild(S, { grund: "aus", x: 0, y: 1 }, true); break; }
        // Die Probe am Ende dieser drei Schritte sagt, was in ihnen geschah.
        const o = L.ort(S.ms + breit);
        state.schauC = o ? Math.round(o.c) || 0 : 0;
        // Knallt es gleich? Dann findet die Spitze dorthin.
        if (!state.ziel) for (let i = 0; i < 4; i += 1) { const q = i ? L.ort(S.ms + breit * (i + 1)) : o, k = q ? kern.ausZahl(Math.round(q.c) || 0) : null; if (k) { state.ziel = { x: k.x, y: k.y, tick: S.tick + i * K.EIN + k.sub, rest: (i * K.EIN + k.sub) * kern.DT }; break; } }
      }
      const h = L.ort(S.ms + K.TAKT_MS), x0 = P.hx, y0 = P.hy;
      if (h) { P.hx = h.a / HAND_Q; P.hy = h.b / HAND_Q; }
      geisselWeiter(P, 10, x0, y0, P.hx, P.hy, S.wind, false);
      const c = state.schauC, k = (c & 3) === v + 1 ? kern.ausZahl(c) : null;
      if (state.ziel && S.tick + 1 >= state.ziel.tick) state.ziel = null;
      kern.schritt(S, k);
      nachSchritt(S);
      n += 1;
    }
    state.rest = state.endet ? 0 : clamp(t - S.ms, 0, K.TAKT_MS);
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt, sobald man aufsetzt (der erste Schlag zählt schon) –
  // oder im Live-Modus zum gemeinsamen Start (game-shell.js, live.los).
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.demo = null;
    Object.assign(state, { rest: 0, restG: 0, probe: 0, knallWartet: null, ansage: null, windBild: 0, letzterKnall: state.zeit });
    PW.x = 0; PW.y = 0; PW.lx = 0; PW.ly = 0; for (const z of ZAHLEN) z.t0 = -9;
    finger.dx = 0; finger.dy = 0;
    shell.setPhase("play");
    aufzeichnen();
    gegner?.los();
    kulisseAn();
    kids()?.vibrate?.(8);
  }

  function startRun() {
    clearStep();
    stopLoop();
    kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    state.P = kern.geisselNeu();
    Object.assign(state, {
      phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, restG: 0, knallWartet: null, probe: 0, schauC: 0, ziel: null,
      ort: { a: 0, b: 0, c: 0 }, licht: [1, 1, 1], amb: 1, dichte: 1, windBild: 0, stoss: 0, ansage: null, angesagt: new Set(), letzterKnall: 0, zischt: 0, leer: 0, halt: 0,
    });
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    if (state.autopilot) state.autopilot = kern.pilotNeu(state.autopilotArt || {});
    finger.id = null; finger.dx = 0; finger.dy = 0;
    Object.assign(tasten, { w: Math.PI / 2, d: 5.4, links: false, rechts: false, hoch: false, runter: false, aktiv: 0, p: null });
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt gei-prompt", "");
    shell.play.append(promptEl, buildPlatz());
    view.cssW = 0; view.mW = 0;
    sicherPx = null;
    messen();
    effekteLeeren();
    promptSetzen();
    demoNeu();
    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  // Der Satz vor dem Start.
  let promptEl = null;
  function promptSetzen() {
    if (!promptEl) return;
    const text = state.beruehrung
      ? "Irgendwo ausholen, zuschlagen, zurückziehen: Nur der Knall vertreibt Geister. Hüte die drei Laternen!"
      : "Mit der Maus ausholen, zuschlagen, zurückziehen (oder Pfeile und Leertaste): Nur der Knall vertreibt Geister. Hüte die drei Laternen!";
    if (promptEl.textContent !== text) promptEl.textContent = text;
    const oben = view.hoch ? `${Math.round(view.cssH - promptEl.offsetHeight - 12 - sicherUnten())}px` : "";
    if (promptEl.style.top !== oben) promptEl.style.top = oben;
    promptEl.classList.toggle("gei-unten", !view.hoch);
  }

  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score");
    if (!zahlEl) return;
    if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 4), start = performance.now();
    zahlEl.textContent = "0";
    const weiter = (now) => {
      if (!zahlEl.isConnected) return;
      const k = Math.min(1, (now - start) / dauer);
      zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k))));
      if (k < 1) window.requestAnimationFrame(weiter);
    };
    window.requestAnimationFrame(weiter);
  }

  const GRUND_TEXT = {
    husch: "Ein Nebelhuscher hat die letzte Laterne ausgeblasen",
    maske: "Eine Holzmaske hat die letzte Laterne ausgeblasen",
    schnell: "Der Schnelle hat die letzte Laterne ausgeblasen",
    kinder: "Der Knall traf die Kinder – die letzte Laterne ist aus",
    stern: "Der Knall traf die Sternsinger – die letzte Laterne ist aus",
    hund: "Der Knall traf den Hund – die letzte Laterne ist aus",
    mann: "Der Wilde Mann hat die letzte Laterne ausgestampft",
    aus: "",
  };
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    state.phase = "ende";
    finger.id = null;
    const punkte = state.punkte, S = state.S;
    // Die Aufzeichnung reicht bis zur Tafel, auch wenn das Gerät am Schluss
    // stockte: Beim Zuschauen sieht man das Ende gleich lange.
    if (state.endet) { S.ms = Math.max(S.ms, state.dauer + ENDE_MS); gegner?.takt(punkte, state.ort); }
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    // Unter der Zahl, wie sie zustande kam – wenn mehr dabei war als einzelne Geister.
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: S.mehr > 0 || S.mannPunkte > 0 ? [
        { was: `${S.getroffen} ${S.getroffen === 1 ? "Geist" : "Geister"}`, punkte: S.getroffen },
        S.mehr ? { was: "mehrere mit einem Knall", punkte: S.mehr } : null,
        S.mannPunkte ? { was: S.maenner > 1 ? `der Wilde Mann, ${S.maenner}-mal vertrieben` : S.maenner ? "der Wilde Mann" : "Glocken des Wilden Manns", punkte: S.mannPunkte } : null,
      ].filter(Boolean) : null,
      detail: [GRUND_TEXT[state.grund] || "", `${S.knalle} ${S.knalle === 1 ? "Knall" : "Knalle"}`, `${Math.round((state.dauer || S.ms) / 1000)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Geisselchlöpfer",
    area: "geschwindigkeit",
    accent: "#E9A53A",
    accentDark: "#1d2c62",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "whipCrack", fassung: "g1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "whipCrack", host, art: "tempo", fassung: "g1", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // ---------------------------------------------------------------------------
  // Finger, Maus, Tasten
  // ---------------------------------------------------------------------------
  // Der Finger: nur sein Weg zählt. Die Maus lenkt auch ohne Drücken.
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (event.button > 0 || state.phase === "zuschauen" || state.phase === "ende") return;
    if (finger.id !== null && event.pointerType !== "mouse") return;
    finger.id = event.pointerId; finger.maus = event.pointerType === "mouse"; finger.x = event.clientX; finger.y = event.clientY;
    try { host.setPointerCapture?.(event.pointerId); } catch {}
    if (state.phase === "bereit" && !shell.live) losGehts();
  });
  window.addEventListener("pointermove", (event) => {
    if (event.pointerType === "mouse") {
      if (finger.maus && event.pointerId === finger.id) { finger.dx += event.clientX - finger.x; finger.dy += event.clientY - finger.y; }
      finger.id = event.pointerId; finger.maus = true;
    } else {
      if (event.pointerId !== finger.id) return;
      finger.dx += event.clientX - finger.x; finger.dy += event.clientY - finger.y;
    }
    finger.x = event.clientX; finger.y = event.clientY;
  });
  const fingerWeg = (event) => { if (event.pointerType !== "mouse" && event.pointerId === finger.id) finger.id = null; };
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  document.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") finger.id = null; });
  window.addEventListener("blur", () => { finger.id = null; tasten.links = false; tasten.rechts = false; tasten.hoch = false; tasten.runter = false; });

  const TASTEN = {
    ArrowLeft: "links", a: "links", A: "links", ArrowRight: "rechts", d: "rechts", D: "rechts",
    ArrowUp: "hoch", w: "hoch", W: "hoch", ArrowDown: "runter", s: "runter", S: "runter",
  };
  document.addEventListener("keydown", (event) => {
    const was = TASTEN[event.key];
    if (!was && event.key !== " " && event.key !== "Enter") return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    if (state.phase === "zuschauen" || state.phase === "ende" || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    if (event.repeat) return;
    if (state.phase === "bereit" && !shell.live) losGehts();
    tasten.aktiv = 2.5;
    if (was) tasten[was] = true;
    else if (event.key === " " && state.phase === "spiel" && !state.endet) tastenSchlag();
  });
  document.addEventListener("keyup", (event) => { const was = TASTEN[event.key]; if (was) tasten[was] = false; });

  window.addEventListener("resize", () => { sicherPx = null; messen(); promptSetzen(); });
  window.addEventListener("orientationchange", () => { sicherPx = null; messen(); promptSetzen(); });
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Die Welt als Text: die ersten n Abschnitte – für die Prüfung «dieselbe Welt».
  function kursText(n = 20) {
    const z = (v) => Math.round(v * 100) / 100, raus = [];
    for (let k = 0; k <= n; k += 1) {
      const A = kern.welle(state.S.W, k);
      raus.push([k, A.typ, A.mit.join("+"), z(A.wind), z(A.t0), A.mann, A.bank ? `B${z(A.bank.x)}/${z(A.bank.y)}` : "", A.u.map((u) => `${u.art}@${z(u.t)}:${u.s}/${z(u.v)}`).join(","), A.g.map((d) => `${d.art[0]}${d.z}@${z(d.t)}:${z(d.x)}/${z(d.y)}/${z(d.v)}/${z(d.bieg)}`).join(",")].join(" "));
    }
    return raus.join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappGeisselchloepfer = {
    K, G, kern, state, view, takt, zeichnen, losGehts, kursText, finger, nebel, bild,
    // Mit welchem Bild gemalt wird: "webgl2" oder "2d".
    grafik: () => (gl ? "webgl2" : "2d"),
    // Ein Bildpunkt lesen erzwingt das Rastern (für Zeitmessungen).
    fertigMalen: () => { if (gl) { const p = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); return p[0]; } return zweiD.getImageData(0, 0, 1, 1).data[0]; },
    // Wo ein Punkt des Platzes gerade im Bild steht (CSS-Pixel der Leinwand).
    bildVon: (x, y) => ({ x: X(x), y: Y(y) }),
    // Der eingebaute Pilot spielt (true, oder { sicht, pause, richtung … saat }) oder die Hand (false).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? kern.pilotNeu(state.autopilotArt) : null;
    },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
