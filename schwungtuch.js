/*
 * schwungtuch.js – Schwungtuch: Bild und Finger. Die Regeln: schwungtuch-logik.js,
 * der Rahmen: vier.js.
 * ---------------------------------------------------------------------------
 * Beide Tablets sehen dasselbe Tuch, jedes von seiner Seite: Die eigenen zwei
 * Ecken sind vorne, die der anderen hinten (dreh, ecke). Das Tuch selbst ist
 * ein kleines Netz aus Federn, das jedes Tablet für sich schwingen lässt –
 * angestossen von den vier Ecken und von dem, was darauf landet. Die eigene
 * Ecke folgt dem Finger sofort, ohne den Umweg über das andere Tablet.
 */
(() => {
  "use strict";
  const STAND = "?v=1";
  const L = window.LernappVierLogik;
  if (document.body?.dataset?.page !== "schwungtuch" || !L || !window.LernappVier) return;
  const { ARTEN: AR, FELD: F, ZUSTAND: ZU, KULLER } = L;

  // Wo die Figuren auf den zwei Blättern liegen: [Blatt, x, y, Breite, Höhe]
  // (figuren-1.webp, figuren-2.webp; 4 × 4 Zellen zu 360 Punkten).
  const BILD = {
    "kueken": [0, 49, 38, 261, 283], "flamingo": [0, 419, 25, 242, 309], "pinguin": [0, 770, 35, 260, 289], "papagei": [0, 1114, 33, 292, 293],
    "kueken-fliegt": [0, 19, 401, 322, 278], "flamingo-fliegt": [0, 369, 379, 342, 321], "pinguin-fliegt": [0, 728, 401, 344, 277], "papagei-fliegt": [0, 1084, 405, 352, 270],
    "mama-0": [0, 27, 724, 305, 352], "mama-1": [0, 390, 724, 299, 352], "mama-2": [0, 743, 724, 314, 352], "mama-3": [0, 1103, 724, 313, 352],
    "ei": [0, 62, 1121, 236, 278], "ei-offen": [0, 409, 1112, 261, 295], "igel": [0, 742, 1114, 316, 292], "biene": [0, 1084, 1095, 352, 330],
    "kuh": [1, 34, 4, 292, 352], "kuh-fliegt": [1, 364, 51, 352, 257], "drachenei": [1, 766, 12, 267, 335], "drache": [1, 1114, 11, 291, 338],
    "drache-fliegt": [1, 4, 369, 352, 341], "pelikan": [1, 364, 400, 352, 279], "sturm": [1, 724, 412, 352, 255], "wolke": [1, 1084, 371, 352, 338],
    "blume-durst": [1, 27, 724, 306, 352], "blume": [1, 423, 724, 233, 352], "stern": [1, 735, 748, 330, 304], "mond": [1, 1111, 742, 298, 316],
    "busch": [1, 11, 1084, 338, 352], "laub": [1, 364, 1109, 352, 301], "gluehwurm": [1, 759, 1102, 282, 316], "laterne": [1, 1093, 1084, 333, 352],
  };
  const NAME = { [AR.KUEKEN]: "kueken", [AR.FLAMINGO]: "flamingo", [AR.PINGUIN]: "pinguin", [AR.PAPAGEI]: "papagei", [AR.EI]: "ei", [AR.IGEL]: "igel", [AR.KUH]: "kuh", [AR.DRACHENEI]: "drachenei", [AR.DRACHE]: "drache" };
  const FLIEGT = { [AR.KUEKEN]: "kueken-fliegt", [AR.FLAMINGO]: "flamingo-fliegt", [AR.PINGUIN]: "pinguin-fliegt", [AR.PAPAGEI]: "papagei-fliegt", [AR.KUH]: "kuh-fliegt", [AR.DRACHE]: "drache-fliegt" };
  const PFLAUME = "#46305f";
  const JE_BILD = 3;                // so viele Lichter ergeben ein Sternbild
  const BODEN = -0.5;               // der Rasen unter dem Tuch
  // Die acht Farben des Tuchs, je 64 Töne vom Schatten bis zum Licht.
  const TUCH = ["#ee5a63", "#f78f3a", "#ffd24d", "#7ccb5f", "#36b8b8", "#5490ee", "#9671e4", "#f47fb4"];
  const TOENE = 64;
  const zahl16 = (f) => [1, 3, 5].map((i) => parseInt(f.slice(i, i + 2), 16));
  const PALETTE = TUCH.map((f) => {
    const c = zahl16(f);
    return Array.from({ length: TOENE }, (_, i) => {
      const s = i / (TOENE - 1);
      const m = s < 0.55 ? c.map((x, k) => x * (0.56 + 0.44 * (s / 0.55)) + [40, 18, 62][k] * 0.42 * (1 - s / 0.55)) : c.map((x, k) => x + ([255, 249, 228][k] - x) * ((s - 0.55) / 0.45) * 0.62);
      return `rgb(${m.map((x) => Math.round(Math.min(255, x))).join(",")})`;
    });
  });
  const N = 15;                     // Knoten des Netzes je Seite
  const RINGE = 11;
  const SPEICHEN = 80;                // 16 Bahnen zu fünf Streifen
  const { klemm, misch } = window.LernappVierKern;
  const weich = (f) => f * f * (3 - 2 * f);

  // Ein weicher Lichtfleck, einmal gemalt.
  const lichter = new Map();
  function licht(W, farbe) {
    if (!lichter.has(farbe)) {
      const c = W.leinwand(128, 128);
      const g = c.getContext("2d");
      const v = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      const [r, gr, b] = zahl16(farbe);
      [[0, 1], [0.25, 0.55], [0.6, 0.16], [1, 0]].forEach(([o, a]) => v.addColorStop(o, `rgba(${r},${gr},${b},${a})`));
      g.fillStyle = v;
      g.fillRect(0, 0, 128, 128);
      lichter.set(farbe, c);
    }
    return lichter.get(farbe);
  }

  function buehne(ctx) {
    const { W, wirt, plan, meine, sitz, ruhig, klang } = ctx;
    const s = W.szene(wirt);
    const g = s.g;
    const funken = W.glitzer();
    const dreh = sitz === "b" ? -1 : 1;
    const ICH = sitz === "b" ? 2 : 1;                       // Sicht: 1 Tablet a, 2 Tablet b
    const ecke = sitz === "b" ? [2, 3, 0, 1] : [0, 1, 2, 3]; // vorne links, vorne rechts, hinten rechts, hinten links
    const CX = [-1, 1, 1, -1];
    const CY = [1, 1, -1, -1];
    const nacht = plan.art === "nacht";
    const verborgen = (sicht) => !ctx.allein && Boolean(sicht) && sicht !== ICH;

    // --- Bilder ------------------------------------------------------------------
    const blatt = [null, null];
    let grundBild = null;
    let zeltBild = null;
    let grund = null;
    let zelt = null;
    [1, 2].forEach((n) => W.bild(`schwungtuch/figuren-${n}`, STAND).then((b) => { blatt[n - 1] = b; }));
    W.bild(`schwungtuch/${nacht ? "nacht" : "wiese"}`, STAND).then((b) => { grundBild = b; masse = ""; });
    if (nacht) W.bild("schwungtuch/zelt", STAND).then((b) => { zeltBild = b; masse = ""; });

    // --- Die Kamera: schräg von oben -------------------------------------------------
    let masse = "";
    let cam = { f: 1, sin: 0.6, cos: 0.8, cx: 0, cy: 0, neben: 1.3, vorn: 1.12 };
    const WEIT = 4.4;
    const FAHRT = 0.14;             // so viel der Bildhöhe fährt sie beim grossen Wurf
    const HIMMEL = 0.22;            // … und der Himmel dahinter
    let PX = 0;
    let PY = 0;
    let PS = 1;                     // Punkte je Einheit an dieser Stelle
    let kam = 0;                    // so weit schaut die Kamera nach oben (0 … 1)
    let kamV = 0;
    let kamZiel = 0;
    function ort(x, y, z) {
      const zz = z - 0.25;
      const d = WEIT - (y * cam.cos + zz * cam.sin);
      PS = cam.f / d;
      PX = cam.cx + x * PS;
      PY = cam.cy - (zz * cam.cos - y * cam.sin) * PS + kam * s.h * FAHRT;
    }
    const griff = [{ x0: 0, y0: 1, x1: 0, y1: 0 }, { x0: 0, y0: 1, x1: 0, y1: 0 }];
    function messen() {
      const k = `${s.b}|${s.h}|${s.dpr}`;
      if (k === masse || s.b < 120 || s.h < 160) return;
      masse = k;
      const q = s.b / s.h;
      const w = q > 1.2 ? 0.64 : q > 0.95 ? 0.72 : 0.86;
      cam = { f: 1, sin: Math.sin(w), cos: Math.cos(w), cx: s.b / 2, cy: 0, neben: q > 1.2 ? 1.42 : q > 0.95 ? 1.32 : 1.22, vorn: q > 1.2 ? 1.12 : q > 0.95 ? 1.18 : 1.42 };
      const alt = kam;
      kam = 0;
      ort(1, 1, 0.25);
      let f = (s.b * (q > 1.2 ? 0.325 : q > 0.95 ? 0.34 : 0.375)) / PS;
      ort(0, -1.25, 1.1);
      const oben = PY;
      ort(0, 1.12, BODEN);
      const unten = PY;
      const eng = s.h < 520;
      const po = eng ? 46 : 84;
      const pu = eng ? 2 : 12;
      f = Math.min(f, (s.h - po - pu) / (unten - oben));
      cam.f = f;
      cam.cy = po - oben * f + (s.h - po - pu - (unten - oben) * f) * 0.6;
      griff.forEach((e, i) => { ort(CX[i], 1, 0); e.x0 = PX; e.y0 = PY; ort(CX[i], 1, 1); e.x1 = PX; e.y1 = PY; });
      kam = alt;
      if (grundBild) {
        // Höher als der Schirm: Beim grossen Schwung fährt das Bild hinauf.
        grund = W.fuellend(grundBild, s.b, s.h * (1 + HIMMEL), s.dpr, { y: q > 1.7 ? 0.8 : 1 });
        toenen(grund);
      }
      if (zeltBild) zelt = W.fuellend(zeltBild, s.b, s.h, s.dpr, { y: 0.85 });
    }
    // Andere Tageszeiten aus demselben Bild, einmal beim Vormalen.
    function toenen(c) {
      const t = { 4: ["#ffd9a8", "rgba(255,150,90,0.16)"], 5: ["#fff0d0", "rgba(255,190,90,0.10)"], 6: ["#c9d9ea", "rgba(90,120,170,0.18)"], 8: ["#b4bfd6", "rgba(80,80,140,0.20)"] }[plan.etappe];
      if (!t) return;
      const h = c.getContext("2d");
      h.globalCompositeOperation = "multiply";
      h.fillStyle = t[0];
      h.fillRect(0, 0, c.width, c.height);
      h.globalCompositeOperation = "source-over";
      h.fillStyle = t[1];
      h.fillRect(0, 0, c.width, c.height);
    }

    // --- Das Tuch: ein Netz aus Federn --------------------------------------------------
    const hoch = new Float32Array(N * N).fill(0.35);
    const tempo = new Float32Array(N * N);
    const eckH = [0.42, 0.42, 0.42, 0.42];
    const eckV = [0, 0, 0, 0];
    const lage = (i) => (i / (N - 1)) * 2 - 1;
    const netzX = new Float32Array(N * N);
    const netzY = new Float32Array(N * N);
    const netzD = new Float32Array(N * N);   // die Wölbung wirkt in der Mitte am meisten
    const netzS = new Float32Array(N * N);   // der Saum hängt zwischen den Ecken durch
    for (let j = 0; j < N; j += 1) for (let i = 0; i < N; i += 1) {
      const n = j * N + i;
      const x = lage(i);
      const y = lage(j);
      netzX[n] = x;
      netzY[n] = y;
      netzD[n] = (1 - x * x) * (1 - y * y);
      netzS[n] = 0.075 * ((1 - x * x) * y ** 6 + (1 - y * y) * x ** 6);
    }
    let zittert = 0;
    function netzSchritt(w, dt) {
      zittert += dt;
      for (let e = 0; e < 4; e += 1) {
        const p = ecke[e];
        const eigenes = e < 2 && plan.leute[p].art === "kind";
        const wert = eigenes ? ctx.eigen(p) : null;
        if (eigenes && L.haelt(wert)) {
          const ziel = L.eckenZiel(w, p, wert);
          eckV[e] += ((ziel - eckH[e]) * 420 - eckV[e] * 38) * dt;
          eckV[e] = klemm(eckV[e], -8, 8);
        } else eckV[e] = (w.h[p] - eckH[e]) * 16;
        eckH[e] = klemm(eckH[e] + eckV[e] * dt, 0, 1.02);
      }
      const last = [];
      for (const d of w.it) {
        if (d[F.ZU] !== ZU.DA || d[F.A] > 0.12) continue;
        const a = d[F.ART];
        last.push([d[F.X] * dreh, d[F.Y] * dreh, a === AR.KUH ? 26 : a === AR.DRACHENEI ? 13 : a === AR.DRACHE ? 11 : a === AR.TROPFEN ? 2 + d[F.MASS] * 1.1 : 4.5, a === AR.KUH ? 8 : 22]);
      }
      const teile = Math.max(1, Math.ceil(dt / 0.009));
      const h = dt / teile;
      const woelbt = w.bu - L.DURCH * 1.3;
      for (let t = 0; t < teile; t += 1) {
        for (let j = 0; j < N; j += 1) for (let i = 0; i < N; i += 1) {
          const n = j * N + i;
          const z = hoch[n];
          const x = netzX[n];
          const y = netzY[n];
          const ziel = (eckH[0] * (1 - x) * (1 + y) + eckH[1] * (1 + x) * (1 + y) + eckH[2] * (1 + x) * (1 - y) + eckH[3] * (1 - x) * (1 - y)) / 4 + woelbt * netzD[n] - netzS[n];
          const zug = (i ? hoch[n - 1] : z) + (i < N - 1 ? hoch[n + 1] : z) + (j ? hoch[n - N] : z) + (j < N - 1 ? hoch[n + N] : z) - 4 * z;
          let k = (ziel - z) * 85 + zug * 300 - tempo[n] * 4.4;
          for (const [lx, ly, m, eng] of last) { const q = (x - lx) ** 2 + (y - ly) ** 2; if (q < 0.5) k -= m * Math.exp(-q * eng); }
          tempo[n] += k * h;
        }
        for (let n = 0; n < N * N; n += 1) hoch[n] += tempo[n] * h;
        hoch[(N - 1) * N] = eckH[0];
        hoch[N * N - 1] = eckH[1];
        hoch[N - 1] = eckH[2];
        hoch[0] = eckH[3];
        // Der Stoff dehnt sich nicht: Nahe bei der Hand kann er nicht viel
        // tiefer oder höher sein als sie.
        for (const [n, u, v] of [[(N - 1) * N, 1, -N], [N * N - 1, -1, -N], [N - 1, -1, N], [0, 1, N]]) for (let a = 0; a < 5; a += 1) for (let b = a ? 0 : 1; b < 5 - a; b += 1) {
          const m = n + a * u + b * v;
          const frei = 0.02 + 0.098 * Math.hypot(a, b);
          const weg = hoch[m] - hoch[n];
          if (weg > frei) { hoch[m] = hoch[n] + frei; tempo[m] *= 0.9; } else if (weg < -frei) { hoch[m] = hoch[n] - frei; tempo[m] *= 0.9; }
        }
      }
    }
    function stoss(x, y, kraft, eng = 9) { for (let n = 0; n < N * N; n += 1) tempo[n] += kraft * Math.exp(-((netzX[n] - x) ** 2 + (netzY[n] - y) ** 2) * eng); }
    let NX = 0;
    let NY = 0;
    // Die Höhe des Tuchs hier, und daneben (NX, NY) sein Gefälle.
    function tuchHoehe(x, y) {
      const fx = klemm((x + 1) * 0.5 * (N - 1), 0, N - 1.001);
      const fy = klemm((y + 1) * 0.5 * (N - 1), 0, N - 1.001);
      const i = Math.floor(fx);
      const j = Math.floor(fy);
      const u = fx - i;
      const v = fy - j;
      const n = j * N + i;
      const a = hoch[n];
      const b = hoch[n + 1];
      const c = hoch[n + N];
      const d = hoch[n + N + 1];
      NX = ((b - a) * (1 - v) + (d - c) * v) * (N - 1) * 0.5;
      NY = ((c - a) * (1 - u) + (d - b) * u) * (N - 1) * 0.5;
      return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
    }
    // Gemalt wird in Ringen und Speichen, wie ein Fallschirm genäht ist.
    const pkt = [];
    for (let r = 0; r <= RINGE; r += 1) for (let sp = 0; sp < SPEICHEN; sp += 1) {
      const w = (sp / SPEICHEN) * Math.PI * 2;
      const c = Math.cos(w);
      const t = Math.sin(w);
      const rand = 1 / Math.max(Math.abs(c), Math.abs(t));
      const q = r / RINGE;
      // Zwischen den Ecken ist der Saum ein wenig eingezogen.
      const ein = 1 - 0.045 * q ** 4 * (1 - Math.min(Math.abs(c), Math.abs(t)) / Math.max(Math.abs(c), Math.abs(t)));
      const kreis = misch(1, rand, q ** 1.4);
      pkt.push([c * q * kreis * ein, t * q * kreis * ein]);
    }
    // Jede Bahn hat fünf Streifen, jeder Streifen vier Stücke mit einem Verlauf
    // vom inneren zum äusseren Rand: So sieht man Falten und keine Kacheln.
    const STUECKE = [0, 2, 5, 8, RINGE];
    const flaechen = [];
    for (let k = 0; k < 4; k += 1) for (let sp = 0; sp < SPEICHEN; sp += 1) {
      const n = (sp + 1) % SPEICHEN;
      const weg = [];
      for (let r = STUECKE[k]; r <= STUECKE[k + 1]; r += 1) weg.push(r * SPEICHEN + sp);
      for (let r = STUECKE[k + 1]; r >= STUECKE[k]; r -= 1) weg.push(r * SPEICHEN + n);
      const halb = weg.length / 2;
      flaechen.push({ weg, e: [weg[0], weg[weg.length - 1], weg[halb - 1], weg[halb]], y: weg.reduce((m, i) => m + pkt[i][1], 0) / weg.length, farbe: PALETTE[Math.floor(sp / 5) % 8], falte: [-0.05, 0.01, 0.045, 0.01, -0.04][sp % 5] });
    }
    flaechen.sort((a, b) => a.y - b.y);
    // Falten, die von den vier Ecken ausgehen, wo gezogen wird: fest im Stoff,
    // aber umso tiefer, je höher die Ecke ist.
    const falten = pkt.map(([x, y]) => CX.map((cx, e) => {
      const l = Math.hypot(x - cx, y - CY[e]);
      const w = Math.atan2(y - CY[e], x - cx);
      return Math.sin(w * 13 + e * 1.3 + Math.sin(l * 2 + e) * 0.5) * Math.exp(-l * 1.3) * Math.min(1, l * 4) * 0.3;
    }));
    const SX = new Float32Array(pkt.length);
    const SY = new Float32Array(pkt.length);
    const SH = new Float32Array(pkt.length);
    const saum = RINGE * SPEICHEN;
    function tuchMalen() {
      for (let i = 0; i < pkt.length; i += 1) {
        const [x, y] = pkt[i];
        const wind = Math.sin(zittert * 2.1 + x * 3.1 + y * 2.3) * 0.008;
        const z = tuchHoehe(x, y) + wind;
        // Das Licht kommt von oben links hinten.
        const f = falten[i];
        SH[i] = 0.55 + NX * 0.62 + NY * 0.5 + wind * 5 - (0.25 - z) * 0.1 + f[0] * (0.35 + eckH[0]) + f[1] * (0.35 + eckH[1]) + f[2] * (0.35 + eckH[2]) + f[3] * (0.35 + eckH[3]);
        ort(x, y, z);
        SX[i] = PX;
        SY[i] = PY;
      }
      g.lineJoin = "round";
      g.lineWidth = 0.9;
      const dunkler = nacht ? 0.2 : 0;
      const ton = (f, h, tief) => f.farbe[Math.round(klemm(h + f.falte * tief - dunkler, 0, 1) * (TOENE - 1))];
      for (const f of flaechen) {
        const [a, b, c, d] = f.e;
        const innen = ton(f, (SH[a] + SH[b]) * 0.5, 0.7);
        const aussen = ton(f, (SH[c] + SH[d]) * 0.5, 1);
        let t = innen;
        if (innen !== aussen) {
          const x0 = (SX[a] + SX[b]) / 2;
          const y0 = (SY[a] + SY[b]) / 2;
          const x1 = (SX[c] + SX[d]) / 2;
          const y1 = (SY[c] + SY[d]) / 2;
          if (Math.abs(x1 - x0) + Math.abs(y1 - y0) > 3) { t = g.createLinearGradient(x0, y0, x1, y1); t.addColorStop(0, innen); t.addColorStop(1, aussen); }
        }
        g.beginPath();
        for (const i of f.weg) g.lineTo(SX[i], SY[i]);
        g.closePath();
        g.fillStyle = t;
        g.strokeStyle = t;
        g.fill();
        g.stroke();
      }
      // Nähte
      g.beginPath();
      for (let sp = 0; sp < SPEICHEN; sp += 5) for (let r = 1; r <= RINGE; r += 1) { const i = r * SPEICHEN + sp; if (r === 1) g.moveTo(SX[i], SY[i]); else g.lineTo(SX[i], SY[i]); }
      g.strokeStyle = "rgba(70, 30, 86, 0.34)";
      g.lineWidth = Math.max(1, PS * 0.007);
      g.stroke();
      // Der Saum
      const rand = () => { g.beginPath(); for (let sp = 0; sp < SPEICHEN; sp += 1) g.lineTo(SX[saum + sp], SY[saum + sp]); g.closePath(); };
      const dick = cam.f / 200;
      rand();
      g.strokeStyle = PFLAUME;
      g.lineWidth = dick * 1.9;
      g.stroke();
      g.strokeStyle = nacht ? "#d9c8ec" : "#fff3d6";
      g.lineWidth = dick * 1.15;
      g.stroke();
      // Der Knopf in der Mitte
      g.beginPath();
      for (let sp = 0; sp < SPEICHEN; sp += 2) g.lineTo(SX[SPEICHEN + sp], SY[SPEICHEN + sp]);
      g.closePath();
      g.fillStyle = nacht ? "#d9c8ec" : "#fff3d6";
      g.fill();
      g.strokeStyle = PFLAUME;
      g.lineWidth = Math.max(1, dick * 0.45);
      g.stroke();
    }
    // Der Schatten auf dem Rasen: ein weicher Fleck, einmal gemalt.
    const schatten = W.leinwand(256, 256);
    {
      const h = schatten.getContext("2d");
      h.shadowColor = nacht ? "rgba(4, 5, 28, 0.55)" : "rgba(34, 58, 22, 0.46)";
      h.shadowBlur = 40;
      h.shadowOffsetX = 600;
      h.fillStyle = "#000";
      W.rund(h, -600 + 46, 46, 164, 164, 34);
      h.fill();
    }
    function tuchSchatten() {
      const m = 1.02 + (eckH[0] + eckH[1] + eckH[2] + eckH[3]) * 0.02;
      ort(-m, -m, BODEN);
      const oben = PY;
      ort(-m, m, BODEN);
      const b = (cam.cx - PX) * 0.93;
      const h = PY - oben;
      g.drawImage(schatten, cam.cx - b * 1.56, oben - h * 0.28, b * 3.12, h * 1.56);
    }

    // --- Figuren ------------------------------------------------------------------------
    // anker: 0 Mitte, 1 Füsse. hoehe in Punkten.
    function mal(name, x, y, hoehe, { w = 0, spiegel = false, quetsch = 0, anker = 0, alpha = 1 } = {}) {
      const [b, bx, by, bb, bh] = BILD[name];
      const bild = blatt[b];
      if (!bild || alpha <= 0) return;
      const k = hoehe / bh;
      g.save();
      g.translate(x, y);
      if (w) g.rotate(w);
      g.scale((spiegel ? -1 : 1) * (1 + quetsch * 0.7), 1 - quetsch);
      if (alpha < 1) g.globalAlpha *= alpha;
      g.drawImage(bild, bx, by, bb, bh, (-bb * k) / 2, anker ? -hoehe : -hoehe / 2, bb * k, hoehe);
      g.restore();
    }
    function schein(farbe, x, y, r, alpha = 1) { g.globalAlpha = alpha; g.drawImage(licht(W, farbe), x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; }
    function fleck(x, y, r, alpha) {
      const z = tuchHoehe(x, y);
      // Auf der Rückseite der Kuppel sieht man ihn nicht.
      const zeigt = klemm((cam.sin - NY * cam.cos) * 4, 0, 1) * alpha;
      if (zeigt < 0.02) return;
      ort(x, y, z);
      g.fillStyle = `rgba(50, 20, 64, ${zeigt})`;
      g.beginPath();
      g.ellipse(PX, PY, r * PS, r * PS * cam.sin, 0, 0, 7);
      g.fill();
    }
    // Was sich nur im Bild merkt: Drehung und Stauchung je Ding.
    const eigen = new Map();
    const sinn = (nr) => { if (!eigen.has(nr)) eigen.set(nr, { w: 0, q: 0, qv: 0, z: null, da: 0 }); return eigen.get(nr); };

    // Ein Häufchen Lichter: goldene Punkte und drei Glühwürmchen, die mitreiten.
    function lichterMalen(x, y, r, alpha, zeit, nr) {
      schein("#ffb52e", x, y - r * 0.2, r * 2.1, alpha * 0.8);
      const ort2 = (i, n, tempo2, weit) => { const a = i * (6.283 / n) + nr + zeit * tempo2; return [x + Math.cos(a) * weit, y + Math.sin(a) * weit * 0.6 - r * 0.25]; };
      for (let i = 0; i < 7; i += 1) {
        const [px, py] = ort2(i * 3, 7, 0.7, r * (i % 2 ? 1.05 : 0.6));
        const gr = r * (0.3 + 0.1 * Math.sin(zeit * 5 + i * 1.7));
        schein("#ffe37a", px, py, gr, alpha);
        g.globalAlpha = alpha;
        g.fillStyle = "#fffbe0";
        g.beginPath();
        g.arc(px, py, Math.max(1.5, r * 0.075), 0, 7);
        g.fill();
        g.globalAlpha = 1;
      }
      for (let i = 0; i < 3; i += 1) {
        const [px, py] = ort2(i, 3, -0.9, r * 0.62);
        mal("gluehwurm", px, py + Math.sin(zeit * 6 + i * 2 + nr) * r * 0.08, r * 0.82, { alpha, w: Math.sin(zeit * 4 + i) * 0.15, spiegel: i === 1 });
      }
    }
    function tropfenMalen(x, y, r, wackel) {
      g.save();
      g.translate(x, y);
      g.scale(1 + wackel, 1 - wackel);
      const v = g.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.1);
      v.addColorStop(0, "#e9fbff");
      v.addColorStop(0.45, "#7cc9f2");
      v.addColorStop(1, "#3178cf");
      g.fillStyle = v;
      g.beginPath();
      g.ellipse(0, 0, r, r * 0.8, 0, 0, 7);
      g.fill();
      g.strokeStyle = "rgba(38, 52, 122, 0.75)";
      g.lineWidth = Math.max(1.4, r * 0.08);
      g.stroke();
      g.fillStyle = "rgba(255,255,255,0.9)";
      g.beginPath();
      g.ellipse(-r * 0.38, -r * 0.34, r * 0.2, r * 0.12, -0.6, 0, 7);
      g.fill();
      g.restore();
    }

    // Was hoch fliegt, bleibt oben im Bild und wird kleiner, bis es ein Punkt
    // am Himmel ist – so sieht man es fliegen und wieder herunterkommen.
    const steigt = (a) => (a < 0.6 ? a : 0.6 + 1.05 * (1 - Math.exp(-(a - 0.6) / 1.5)));
    // Ein Ding auf dem Tuch, in der Luft oder beim Pelikan.
    function dingMalen(d, w, dt, zeit) {
      const art = d[F.ART];
      const k = KULLER[art];
      const x = d[F.X] * dreh;
      const y = d[F.Y] * dreh;
      const m = sinn(d[F.NR]);
      m.da = zeit;
      m.qv += (-m.q * 190 - m.qv * 11) * dt;
      m.q = klemm(m.q + m.qv * dt, -0.35, 0.45);
      if (d[F.ZU] === ZU.FORT) { pelikanMalen(d, x, y, zeit); return; }
      const a = Math.max(0, d[F.A]);
      // Den letzten Flug der beiden Grossen zeigen eigene Szenen (kuh-fliegt, fest).
      if (d[F.ZU] === ZU.WEG && ((art === AR.DRACHE && w.ph === 2) || (art === AR.KUH && a > 4))) return;
      const auf = tuchHoehe(x, y);
      const drin = Math.abs(x) < 1.02 && Math.abs(y) < 1.02;
      const z = a < 0.03 ? auf : Math.max(auf, L.hoehe(w.h, w.bu, klemm(d[F.X], -1, 1), klemm(d[F.Y], -1, 1)) + steigt(a));
      if (drin) fleck(x, y, k.r * (1 - 0.5 * Math.min(1, a / 3)), (nacht ? 0.36 : 0.26) * (1 - 0.7 * Math.min(1, a / 4)));
      ort(x, y, z);
      const gr = (2.6 * k.r * PS) / (1 + Math.max(0, a - 0.6) * 0.17);
      if (a > 0.6) PY = Math.max(PY, 62 + gr + (d[F.NR] % 4) * 15);
      if (art === AR.LICHTER) { lichterMalen(PX, PY - gr * 0.2, gr * (d[F.ZU] === ZU.WEG ? 0.5 + (2 - d[F.UHR]) * 0.9 : 0.5), d[F.ZU] === ZU.WEG ? klemm(d[F.UHR], 0, 1) : 1, zeit, d[F.NR]); return; }
      if (art === AR.TROPFEN) { const r = k.r * PS * Math.cbrt(d[F.MASS]) * 1.12; tropfenMalen(PX, PY - r * 0.6, r, m.q + Math.sin(zeit * 7 + d[F.NR]) * 0.05); return; }
      const v = d[F.VX] * dreh;
      const lauf = Math.hypot(d[F.VX], d[F.VY]);
      const ei = art === AR.EI || art === AR.DRACHENEI;
      const plump = art === AR.KUH || art === AR.DRACHE;
      if (a > 0.25) m.w += (Math.sin(zeit * 6 + d[F.NR]) * 0.22 - m.w) * Math.min(1, dt * 6);
      else if (plump) m.w += (klemm(v * 0.5, -0.3, 0.3) - m.w) * Math.min(1, dt * 6);
      else if (lauf > 0.16) m.w += ((v + (v < 0 ? -1 : 1) * Math.abs(d[F.VY]) * 0.5) / (k.r * 1.2)) * dt;
      else { const rund = Math.round(m.w / (Math.PI * 2)) * Math.PI * 2; m.w += (rund - m.w) * Math.min(1, dt * 5); }
      if (Math.abs(m.w) > 60) m.w %= Math.PI * 2;
      const wackel = ei && a < 0.1 ? Math.sin(zeit * (8 + d[F.MASS] * 12)) * (0.03 + d[F.MASS] * 0.12) : 0;
      const name = a > 0.6 && FLIEGT[art] && (d[F.ZU] === ZU.WEG || d[F.VZ] > -5) ? FLIEGT[art] : NAME[art];
      const ruht = !ei && !plump && lauf < 0.16 && a < 0.05 ? Math.abs(Math.sin(zeit * 3 + d[F.NR])) * 0.05 : 0;
      mal(name, PX, PY - gr * (0.44 - m.q * 0.4) - ruht * gr, gr * (name === NAME[art] ? 1 : 1.12), { w: m.w + wackel, quetsch: klemm(m.q + ruht, -0.3, 0.42) });
      if (ei && a < 0.3) {
        // Die Sonne füllt den Kreis – dann schlüpft es.
        if (d[F.MASS] > 0.01) {
          const r = gr * 0.62;
          g.lineCap = "round";
          g.beginPath();
          g.arc(PX, PY - gr * 0.44, r, 0, 7);
          g.strokeStyle = "rgba(70, 48, 95, 0.35)";
          g.lineWidth = gr * 0.1;
          g.stroke();
          g.beginPath();
          g.arc(PX, PY - gr * 0.44, r, -Math.PI / 2, -Math.PI / 2 + d[F.MASS] * Math.PI * 2);
          g.strokeStyle = "#ffcf3f";
          g.lineWidth = gr * 0.075;
          g.stroke();
        }
        const risse = art === AR.DRACHENEI ? (d[F.MASS] > 0.66 ? 2 : d[F.MASS] > 0.33 ? 1 : 0) : d[F.MASS] > 0.6 ? 1 : 0;
        for (let i = 0; i < risse; i += 1) {
          g.save();
          g.translate(PX, PY - gr * 0.44);
          g.rotate(m.w + wackel + i * 1.1 - 0.3);
          g.beginPath();
          [[-0.16, -0.24], [-0.07, -0.14], [-0.02, -0.25], [0.06, -0.13], [0.12, -0.22], [0.17, -0.1]].forEach(([u, q]) => g.lineTo(u * gr, q * gr));
          g.strokeStyle = PFLAUME;
          g.lineWidth = Math.max(2, gr * 0.022);
          g.stroke();
          g.restore();
        }
      }
    }
    // Hinuntergefallen: Es sitzt im Gras und staunt, dann bringt es der Pelikan zurück.
    function pelikanMalen(d, x, y, zeit) {
      const art = d[F.ART];
      const t = 1 - d[F.UHR] / L.HOLT;
      const l = Math.hypot(x, y) || 1;
      const gx = x + (x / l) * 0.32;
      const gy = klemm(y + (y / l) * 0.32, -1.6, 1.15);
      let px = gx;
      let py = gy;
      let pz = BODEN;
      if (t < 0.12) { const f = t / 0.12; px = misch(x, gx, f); py = misch(y, gy, f); pz = misch(0.1, BODEN, f * f) + Math.sin(f * Math.PI) * 0.12; }
      const traegt = t > 0.4;
      if (traegt) { const f = weich((t - 0.4) / 0.6); px = misch(gx, 0, f); py = misch(gy, 0, f); pz = misch(BODEN, 1.75, Math.sin((f * Math.PI) / 2)); }
      ort(px, py, pz);
      const k = KULLER[art];
      const gr = 2.6 * k.r * PS;
      const [bx, by, bs] = [PX, PY, PS];
      if (art === AR.LICHTER) lichterMalen(bx, by - gr * 0.2, gr * 0.5, 1, zeit, d[F.NR]);
      else mal(NAME[art] || "ei", bx, by - gr * 0.42, gr, { w: traegt ? Math.sin(zeit * 9) * 0.14 : Math.sin(zeit * 5) * 0.12 });
      if (t > 0.1 && t < 0.45 && art !== AR.LICHTER) {
        g.fillStyle = "#ffe27a";
        for (let i = 0; i < 4; i += 1) { const q = zeit * 4 + i * 1.57; g.save(); g.translate(bx + Math.cos(q) * gr * 0.5, by - gr * 0.95 + Math.sin(q) * gr * 0.14); W.FORMEN.stern(g, gr * 0.1); g.restore(); }
      }
      if (t > 0.16) {
        const links = gx < 0;
        const f = Math.min(1, (t - 0.16) / 0.24);
        const vx = traegt ? bx : misch(links ? -160 : s.b + 160, bx, weich(f));
        const vy = traegt ? by : misch(by - s.h * 0.55, by, weich(f));
        const pg = Math.max(0.5 * bs, art === AR.KUH ? 0.62 * bs : 0);
        const flug = Math.sin(zeit * (art === AR.KUH ? 26 : 15));
        mal("pelikan", vx, vy - gr * 0.72 - pg * 0.3 + flug * 5, pg, { spiegel: traegt ? gx < 0 : links, quetsch: flug * 0.09, w: flug * 0.03 });
      }
    }

    // --- Nester, Büsche, Blumen am Rand -----------------------------------------------------
    const nestOrt = [];
    function nestZiel(n) {
      const k = dreh === 1 ? n[0] : (n[0] + 2) % 4;
      const v = n[1] * dreh;
      return [[v, cam.vorn + 0.08, -0.42], [cam.neben, v, -0.34], [v, -1.42, -0.06], [-cam.neben, v, -0.34]][k];
    }
    function nesterRechnen(w, dt) {
      w.nest.forEach((n, i) => {
        const [x, y, z] = nestZiel(n);
        const o = nestOrt[i] || (nestOrt[i] = { x, y, z, vx: x, vy: y, vz: z, f: 1, pop: 0, nein: 0, sicht: n[4] });
        if (Math.hypot(o.zx - x, o.zy - y) > 0.05 || o.zx === undefined) { o.vx = o.x; o.vy = o.y; o.vz = o.z; o.zx = x; o.zy = y; o.f = o.zx === undefined ? 1 : 0; }
        o.f = Math.min(1, o.f + dt / 0.9);
        const f = weich(o.f);
        o.x = misch(o.vx, x, f);
        o.y = misch(o.vy, y, f);
        o.z = misch(o.vz, z, f) + Math.abs(Math.sin(o.f * Math.PI * 3)) * 0.14 * (o.f < 1 ? 1 : 0);
        o.pop = Math.max(0, o.pop - dt * 2.4);
        o.nein = Math.max(0, o.nein - dt * 1.6);
      });
    }
    function nestMalen(w, i, zeit) {
      const n = w.nest[i];
      const o = nestOrt[i];
      ort(o.x, o.y, o.z);
      const x = PX + Math.sin(o.nein * 26) * o.nein * 12;
      const y = PY;
      const gr = 0.6 * PS;
      const q = Math.sin(o.pop * Math.PI * 2) * 0.12 * o.pop + Math.sin(zeit * 2.2 + i) * 0.012;
      if (n[2] === AR.BLUME) {
        const dran = plan.durst[w.du] === n[0];
        const blueht = !dran && n[3] >= plan.noetig;
        mal(blueht ? "blume" : "blume-durst", x, y, gr * (blueht ? 1.12 + o.pop * 0.2 : 0.98), { anker: 1, quetsch: q });
        if (dran && !verborgen(plan.durstSicht[w.du]) && w.ph === 0) {
          const r = gr * 0.25;
          const by = y - gr * 1.16 + Math.sin(zeit * 4) * 4;
          blase(x, by, r * 1.25);
          tropfenMalen(x, by, r * 0.62, Math.sin(zeit * 6) * 0.05);
          for (let t = 0; t < plan.noetig; t += 1) { g.beginPath(); g.arc(x + (t - (plan.noetig - 1) / 2) * r * 0.62, by + r * 1.72, r * 0.24, 0, 7); g.fillStyle = t < n[3] ? "#3f93e6" : "rgba(255,255,255,0.85)"; g.fill(); g.strokeStyle = PFLAUME; g.lineWidth = 2; g.stroke(); }
        }
        return;
      }
      if (verborgen(n[4])) { mal("busch", x, y, gr * 1.02, { anker: 1, quetsch: q + Math.sin(zeit * 9 + i * 2) * 0.012 }); return; }
      if (n[4] && !ctx.allein) mal("busch", x + gr * 0.18, y - gr * 0.05, gr * 1.02, { anker: 1 });
      const will = w.ph === 0 && w.it.some((d) => d[F.ZU] === ZU.DA && (d[F.ART] === n[2] || (n[2] === AR.LAUB && d[F.ART] === AR.IGEL)));
      const ruft = will ? Math.abs(Math.sin(zeit * 4.2)) * 0.05 : 0;
      mal(n[2] === AR.LAUB ? "laub" : `mama-${n[2]}`, x, y - ruft * gr, gr * (n[2] === AR.LAUB ? 0.92 : 1), { anker: 1, quetsch: q });
      // Wer schon da ist, schaut aus dem Nest.
      const wie = NAME[n[2] === AR.LAUB ? AR.IGEL : n[2]];
      for (let t = 0; t < Math.min(3, n[3] - (o.kommt || 0)); t += 1) mal(wie, x + (t - 1) * gr * 0.27 + (t === 1 ? 0 : 0), y - gr * 0.42 - ruft * gr * (1 + t * 0.4), gr * 0.3, { quetsch: Math.sin(zeit * 5 + t * 2) * 0.05 });
    }
    function blase(x, y, r) {
      g.beginPath();
      g.moveTo(x - r * 0.3, y + r * 0.7);
      g.lineTo(x, y + r * 1.42);
      g.lineTo(x + r * 0.34, y + r * 0.7);
      g.closePath();
      g.fillStyle = "#fffaf0";
      g.strokeStyle = PFLAUME;
      g.lineWidth = Math.max(2, r * 0.09);
      g.stroke();
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.stroke();
      g.fill();
      g.beginPath();
      g.moveTo(x - r * 0.28, y + r * 0.68);
      g.lineTo(x, y + r * 1.34);
      g.lineTo(x + r * 0.32, y + r * 0.68);
      g.closePath();
      g.fill();
    }
    // Das wissen nur die anderen: Über ihnen steht ein Fragezeichen.
    function frage(name, zeit) {
      ort(0, -1.34, 1.12);
      const r = klemm(PS * 0.17, 24, 60);
      const x = PX;
      const y = Math.max(PY, 60 + r + 26) + Math.sin(zeit * 3) * 4;
      for (const e of [2, 3]) { ort(CX[e] * 1.12, -1.2, 0.2); g.beginPath(); g.moveTo(x + (PX > x ? r : -r) * 1.7, y + r * 0.3); g.quadraticCurveTo((x + PX) / 2, y + r * 0.2, PX, PY - PS * 0.36); g.strokeStyle = "rgba(255,250,240,0.9)"; g.setLineDash([2, 11]); g.lineCap = "round"; g.lineWidth = 6; g.stroke(); g.setLineDash([]); }
      W.rund(g, x - r * 1.75, y - r, r * 3.5, r * 2, r);
      g.fillStyle = "#fffaf0";
      g.strokeStyle = PFLAUME;
      g.lineWidth = Math.max(2, r * 0.09);
      g.stroke();
      g.fill();
      if (name === "tropfen") tropfenMalen(x - r * 0.75, y, r * 0.55, 0); else mal(name, x - r * 0.75, y, r * 1.5);
      g.fillStyle = "#7d5cf0";
      g.font = `900 ${Math.round(r * 1.5)}px system-ui, sans-serif`;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("?", x + r * 0.85, y + r * 0.08);
    }

    // --- Die vier, die halten ------------------------------------------------------------
    function haltende(vorne, zeit) {
      for (const e of vorne ? [0, 1] : [3, 2]) {
        const p = ecke[e];
        const l = plan.leute[p];
        const hh = eckH[e];
        const zieht = klemm(eckV[e] * 0.05, -0.12, 0.12);
        const hopp = Math.max(0, hh - 0.86) * 0.8;
        ort(CX[e] * (vorne ? Math.min(cam.neben - 0.03, 1.13 + (cam.neben - 1.22) * 1.3) : cam.neben + 0.04), vorne ? cam.vorn : -1.42, (vorne ? BODEN : BODEN + 0.12) + hopp);
        const gr = (vorne ? 0.7 : 0.66) * PS;
        g.fillStyle = nacht ? "rgba(5,6,30,0.35)" : "rgba(38,62,24,0.25)";
        g.beginPath();
        g.ellipse(PX, PY + hopp * PS * 0.8, gr * 0.3, gr * 0.08, 0, 0, 7);
        g.fill();
        W.figurMalen(g, l.tier, l.farbe, PX, PY, gr, { spiegel: CX[e] > 0, gross: vorne ? 360 : 256, quetsch: (0.45 - hh) * 0.16 - zieht, kipp: CX[e] * (hh - 0.5) * 0.1 });
        // Die Schnur von der Pfote zur Ecke
        const pfX = PX - CX[e] * gr * 0.22;
        const pfY = PY - gr * (0.36 + hh * 0.14);
        ort(CX[e], CY[e], hh);
        g.beginPath();
        g.moveTo(pfX, pfY);
        g.quadraticCurveTo((pfX + PX) / 2, Math.max(pfY, PY) + gr * 0.08 * (1.2 - hh), PX, PY);
        g.lineCap = "round";
        g.strokeStyle = PFLAUME;
        g.lineWidth = PS * 0.036;
        g.stroke();
        g.strokeStyle = W.FARBEN[l.farbe].farbe;
        g.lineWidth = PS * 0.022;
        g.stroke();
      }
    }
    const zeit0 = [0, 0];
    function griffeMalen(w, zeit, zug) {
      for (const e of [3, 2, 0, 1]) {
        const p = ecke[e];
        const l = plan.leute[p];
        const F2 = W.FARBEN[l.farbe];
        const mein = e < 2 && l.art === "kind";
        ort(CX[e], CY[e], eckH[e]);
        const r = mein ? klemm(PS * 0.105, 26, 44) : klemm(PS * 0.05, 9, 18);
        const x = PX;
        const y = PY;
        const haelt = mein && L.haelt(ctx.eigen(p));
        // Beim gemeinsamen Wurf leuchtet, wer unten bereit ist.
        if (zug && w.h[p] < 0.34) { g.globalCompositeOperation = "lighter"; schein("#ffd86b", x, y, r * 2.6, 0.75); g.globalCompositeOperation = "source-over"; }
        if (mein) {
          // Die Bahn: So weit geht es hinauf und hinunter.
          g.lineCap = "round";
          g.beginPath();
          g.moveTo(griff[e].x0, griff[e].y0 + kam * s.h * FAHRT);
          g.lineTo(griff[e].x1, griff[e].y1 + kam * s.h * FAHRT);
          g.strokeStyle = nacht ? "rgba(255,250,240,0.16)" : "rgba(255,250,240,0.34)";
          g.lineWidth = r * 0.62;
          g.stroke();
          const runter = zug ? w.h[p] > 0.34 : false;
          const alleTief = zug && w.h.every((q) => q < 0.36);
          const kitzelt = w.bi?.[p];
          const zeig = (richtung, f) => {
            for (let i = 0; i < 3; i += 1) {
              const t = (zeit * 1.6 + i / 3) % 1;
              const cy = y + richtung * (r * 1.35 + t * r * 1.9);
              g.globalAlpha = Math.sin(t * Math.PI);
              g.beginPath();
              g.moveTo(x - r * 0.5, cy - richtung * r * 0.3);
              g.lineTo(x, cy + richtung * r * 0.12);
              g.lineTo(x + r * 0.5, cy - richtung * r * 0.3);
              g.lineJoin = "round";
              g.strokeStyle = PFLAUME;
              g.lineWidth = r * 0.36;
              g.stroke();
              g.strokeStyle = f;
              g.lineWidth = r * 0.22;
              g.stroke();
              g.globalAlpha = 1;
            }
          };
          if (kitzelt) { zeig(Math.sin(zeit * 9) > 0 ? -1 : 1, "#ffd24d"); } else if (runter) zeig(1, "#fffaf0"); else if (alleTief) zeig(-1, "#ffd24d"); else if (!haelt) { zeig(-1, "#fffaf0"); zeig(1, "#fffaf0"); }
          if (!haelt) {
            zeit0[e] = zeit0[e] || zeit;
            const f = 0.5 + 0.5 * Math.sin(zeit * 5);
            g.beginPath();
            g.arc(x, y, r * (1.25 + f * 0.25), 0, 7);
            g.strokeStyle = `rgba(255,250,240,${0.9 - f * 0.5})`;
            g.lineWidth = 5;
            g.stroke();
          } else zeit0[e] = 0;
        }
        const druck = haelt ? 0.92 : 1;
        g.beginPath();
        g.arc(x, y + (haelt ? 0 : r * 0.1), r * druck, 0, 7);
        g.fillStyle = PFLAUME;
        g.fill();
        g.beginPath();
        g.arc(x, y, r * 0.88 * druck, 0, 7);
        g.fillStyle = F2.farbe;
        g.fill();
        if (mein) {
          g.beginPath();
          g.arc(x, y, r * 0.52 * druck, 0, 7);
          g.fillStyle = "#fff6e2";
          g.fill();
          g.beginPath();
          g.ellipse(x - r * 0.3, y - r * 0.52, r * 0.26, r * 0.13, -0.6, 0, 7);
          g.fillStyle = "rgba(255,255,255,0.7)";
          g.fill();
        }
        if (w.bi?.[p]) {
          const q = zeit * 7;
          mal("biene", x + Math.sin(q) * r * 0.5, y - r * 1.15 + Math.cos(q * 1.7) * 6, Math.max(54, r * (mein ? 2.3 : 3.4)), { w: Math.sin(q * 2) * 0.12, spiegel: CX[e] < 0 });
        }
      }
    }

    // --- Himmel: Sterne, Mond, Wolken, Sternbilder ---------------------------------------------
    const himmelY = (f) => s.h * f + kam * s.h * HIMMEL * 0.8;
    // Aus dem Umriss eines Tiers wird sein Sternbild.
    const sternbilder = [];
    function sternbild(i) {
      if (sternbilder[i]) return sternbilder[i];
      const c = W.leinwand(300, 300);
      const h = c.getContext("2d", { willReadFrequently: true });
      let punkte = [];
      if (i < 4) {
        const l = plan.leute[i];
        const f = W.figurJetzt(l.tier, l.farbe, 256);
        if (!f) return null;
        h.drawImage(f, 22, 22);
        const d = h.getImageData(0, 0, 300, 300).data;
        for (let n = 0; n < 15; n += 1) {
          const w = (n / 15) * Math.PI * 2 - Math.PI / 2;
          for (let r = 140; r > 10; r -= 2) {
            const x = Math.round(150 + Math.cos(w) * r);
            const y = Math.round(150 + Math.sin(w) * r);
            if (d[(y * 300 + x) * 4 + 3] > 120) { punkte.push([x, y]); break; }
          }
        }
        // Das Tier selbst nur als blauer Schimmer
        h.globalCompositeOperation = "source-in";
        h.fillStyle = "#a9c6ff";
        h.fillRect(0, 0, 300, 300);
        const c2 = W.leinwand(300, 300);
        const h2 = c2.getContext("2d");
        h2.globalAlpha = 0.34;
        h2.drawImage(c, 0, 0);
        h.globalCompositeOperation = "source-over";
        h.clearRect(0, 0, 300, 300);
        h.drawImage(c2, 0, 0);
      } else punkte = Array.from({ length: 12 }, (_, n) => { const t = (n / 12) * Math.PI * 2; return [150 + 16 * Math.sin(t) ** 3 * 7, 145 - (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 7]; });
      h.strokeStyle = "rgba(222, 234, 255, 0.85)";
      h.lineWidth = 2.5;
      h.beginPath();
      punkte.forEach(([x, y]) => h.lineTo(x, y));
      h.closePath();
      h.stroke();
      punkte.forEach(([x, y], n) => {
        const r = n % 3 ? 16 : 24;
        h.drawImage(licht(W, "#fff0b0"), x - r, y - r, r * 2, r * 2);
        h.fillStyle = "#fffdf0";
        h.beginPath();
        h.arc(x, y, n % 3 ? 3 : 4.6, 0, 7);
        h.fill();
      });
      sternbilder[i] = c;
      return c;
    }
    const bildAn = [0, 0, 0, 0, 0];
    function himmel(w, dt, zeit) {
      const gr = Math.min(s.b, s.h) * 0.2;
      if (nacht) {
        const mx = s.b * 0.865;
        const my = himmelY(0.2);
        schein("#fff2c4", mx, my, gr * 1.2, 0.5);
        mal("mond", mx, my, gr * 0.9, { w: Math.sin(zeit * 0.8) * 0.05 });
        // Kommt da nicht wieder die Kuh?
        const r = ((w.t / 1000) % 34) - 17;
        if (r > 0 && r < 5) { const f = r / 5; mal("kuh-fliegt", s.b * (1.08 - f * 0.5), himmelY(0.2 - Math.sin(f * Math.PI) * 0.14), gr * 0.34, { w: 0.2 - f * 0.4 }); }
        const an = Math.min(5, Math.floor(w.g / JE_BILD));
        const orte = s.b > s.h ? [[0.16, 0.19], [0.36, 0.13], [0.62, 0.14], [0.78, 0.33], [0.49, 0.25]] : [[0.17, 0.15], [0.42, 0.13], [0.66, 0.21], [0.2, 0.29], [0.45, 0.25]];
        for (let i = 0; i < an; i += 1) {
          bildAn[i] = Math.min(1, bildAn[i] + dt * 0.9);
          const c = sternbild(i);
          if (!c) continue;
          const f = weich(bildAn[i]);
          const q = gr * (i === 4 ? 0.8 : 1.15) * (1.4 - 0.4 * f);
          g.globalAlpha = f * (0.86 + 0.14 * Math.sin(zeit * 2.4 + i));
          g.drawImage(c, s.b * orte[i][0] - q / 2, himmelY(orte[i][1]) - q / 2, q, q);
          g.globalAlpha = 1;
        }
      }
      const wi = L.wind(plan, w.t);
      if (wi && w.ph === 0) {
        const hinten = (dreh === 1 ? 2 : 0) === wi.von;
        if (hinten || ctx.allein) {
          const f = wi.blaest ? 1 : wi.f;
          mal("sturm", s.b / 2 + (wi.blaest ? Math.sin(zeit * 40) * 3 : 0), himmelY(0.17), gr * (0.7 + 0.5 * weich(f)), { quetsch: wi.blaest ? -0.06 : 0.1 * Math.sin(f * 9) });
        }
      }
    }
    // Der Wind selbst: Striche über dem Tuch, auf beiden Seiten zu sehen.
    function windStriche(w, zeit) {
      const wi = L.wind(plan, w.t);
      if (!wi?.blaest || w.ph !== 0) return;
      const r = (dreh === 1 ? 2 : 0) === wi.von ? 1 : -1;
      g.lineCap = "round";
      g.strokeStyle = `rgba(255,255,255,${0.6 * Math.sin(wi.f * Math.PI)})`;
      for (let i = 0; i < 9; i += 1) {
        const t = (zeit * 1.3 + i * 0.37) % 1;
        const x = ((i * 0.618) % 1) * 2.4 - 1.2;
        const y = r * (t * 2.8 - 1.4);
        g.beginPath();
        ort(x, y, 0.75);
        g.lineWidth = PS * 0.018;
        g.moveTo(PX, PY);
        ort(x + Math.sin(i) * 0.1, y - r * 0.22, 0.78);
        const mx = PX;
        const my = PY;
        ort(x, y - r * 0.42, 0.75);
        g.quadraticCurveTo(mx, my, PX, PY);
        g.stroke();
      }
    }
    function sonneMalen(w, zeit) {
      if (!["eier", "drache"].includes(plan.art) || w.ph !== 0 || !w.it.some((d) => d[F.ART] === AR.EI || d[F.ART] === AR.DRACHENEI)) return;
      const [a, b] = L.wandert(plan, w.t, plan.art === "drache" ? 0.42 : 0.5);
      const x = a * dreh;
      const y = b * dreh;
      const z = tuchHoehe(x, y);
      ort(x, y, z);
      const r = 0.38 * PS;
      // Der Strahl vom Himmel
      const v = g.createLinearGradient(0, 0, 0, PY + r * cam.sin);
      v.addColorStop(0, "rgba(255, 240, 170, 0)");
      v.addColorStop(1, "rgba(255, 236, 150, 0.42)");
      g.fillStyle = v;
      g.beginPath();
      g.moveTo(PX - r * 0.35 + s.b * 0.05, 0);
      g.lineTo(PX + r * 0.35 + s.b * 0.05, 0);
      // … und unten rund, genau um den Fleck herum.
      g.lineTo(PX + r, PY);
      g.ellipse(PX, PY, r, r * cam.sin, 0, 0, Math.PI);
      g.closePath();
      g.fill();
      g.save();
      g.translate(PX, PY);
      g.scale(1, cam.sin);
      schein("#ffd23f", 0, 0, r * 1.25, 0.6);
      g.globalCompositeOperation = "lighter";
      schein("#ffc23a", 0, 0, r * 1.35, 0.5);
      g.globalCompositeOperation = "source-over";
      g.rotate(zeit * 0.4);
      g.strokeStyle = "#fff4b8";
      g.lineWidth = 5;
      g.setLineDash([r * 0.2, r * 0.19]);
      g.lineCap = "round";
      g.beginPath();
      g.arc(0, 0, r, 0, 7);
      g.stroke();
      g.setLineDash([]);
      g.restore();
    }
    function ring(x, y, r, farbe, zeit) {
      ort(x, y, tuchHoehe(x, y));
      g.save();
      g.translate(PX, PY);
      g.scale(1, cam.sin);
      g.globalCompositeOperation = "lighter";
      schein(farbe, 0, 0, r * PS * 1.3, 0.4 + 0.15 * Math.sin(zeit * 4));
      g.globalCompositeOperation = "source-over";
      g.rotate(zeit * 0.5);
      g.strokeStyle = "rgba(255, 250, 225, 0.95)";
      g.lineWidth = PS * 0.02;
      g.setLineDash([PS * 0.07, PS * 0.07]);
      g.beginPath();
      g.arc(0, 0, r * PS, 0, 7);
      g.stroke();
      g.setLineDash([]);
      g.restore();
    }
    function sternZiel(w, zeit, vorne) {
      if (plan.art !== "sterne" || w.ph !== 0 || w.g >= plan.sterne.length) return;
      const [a, b, sicht] = plan.sterne[w.g];
      if (verborgen(sicht)) { if (vorne) frage("stern", zeit); return; }
      const x = a * dreh;
      const y = b * dreh;
      if (!vorne) { ring(x, y, 0.3, "#ffd75a", zeit); return; }
      const z = tuchHoehe(x, y);
      ort(x, y, z);
      const ux = PX;
      const uy = PY;
      ort(x, y, 1.62);
      const oy = Math.max(PY, 112);
      g.fillStyle = "#fff2b0";
      for (let i = 0; i < 6; i += 1) { const t = (zeit * 0.5 + i / 6) % 1; g.globalAlpha = Math.sin(t * Math.PI) * 0.9; g.save(); g.translate(misch(ux, PX, t) + Math.sin(t * 9 + i) * 5, misch(uy, oy, t)); W.FORMEN.funke(g, PS * 0.028); g.restore(); }
      g.globalAlpha = 1;
      schein("#ffe27a", PX, oy, PS * 0.36, 0.7);
      mal("stern", PX, oy + Math.sin(zeit * 3) * 5, PS * 0.32, { w: Math.sin(zeit * 2) * 0.1 });
    }
    // Beim ersten Mal zeigen kleine Herzen, wer wohin will.
    function wegZeigen(w, zeit) {
      if (w.ph !== 0 || plan.art !== "heim" || w.g >= (plan.etappe ? 1 : 2)) return;
      const d = w.it.find((q) => q[F.ZU] === ZU.DA && q[F.A] < 0.1);
      const i = d ? w.nest.findIndex((n) => n[2] === d[F.ART] || (n[2] === AR.LAUB && d[F.ART] === AR.IGEL)) : -1;
      if (i < 0 || verborgen(w.nest[i][4])) return;
      const x = d[F.X] * dreh;
      const y = d[F.Y] * dreh;
      ort(x, y, tuchHoehe(x, y) + 0.12);
      const [x0, y0] = [PX, PY];
      ort(nestOrt[i].x, nestOrt[i].y, nestOrt[i].z + 0.25);
      const [x1, y1] = [PX, PY];
      for (let k = 0; k < 6; k += 1) {
        const t = (zeit * 0.55 + k / 6) % 1;
        g.save();
        g.translate(misch(x0, x1, t), misch(y0, y1, t) - Math.sin(t * Math.PI) * PS * 0.12);
        g.globalAlpha = Math.sin(t * Math.PI);
        g.fillStyle = "#ff6f9f";
        W.FORMEN.herz(g, PS * 0.042);
        g.restore();
      }
    }
    function wolkeMalen(w, zeit) {
      if (plan.art !== "blumen" || w.ph !== 0) return;
      const [a, b] = L.wandert(plan, w.t, 0.62, 1.3);
      fleck(a * dreh, b * dreh, 0.3, 0.12);
      ort(a * dreh, b * dreh, 1.72);
      mal("wolke", PX, Math.max(PY, 118) + Math.sin(zeit * 2) * 4, PS * 0.52);
    }

    // --- Kleine Szenen, die nur das Bild kennt ----------------------------------------------------
    let szenen = [];
    const spiele = (dauer, male, fertig) => szenen.push({ t: 0, dauer, male, fertig });
    function szenenMalen(dt, zeit) {
      szenen = szenen.filter((x) => {
        x.t += dt;
        const f = Math.min(1, x.t / x.dauer);
        x.male(f, zeit, dt);
        if (f >= 1) x.fertig?.();
        return f < 1;
      });
    }
    // «Muh»: ein tiefer, runder Ton, der ansteigt und wieder fällt.
    function muh(hoehe = 1) {
      const kids = window.LernappKids;
      const c = kids?.audioKontext?.();
      const aus = kids?.ausgang?.();
      if (!c || !aus) return;
      try {
        const t = c.currentTime + 0.02;
        const o = c.createOscillator();
        const f = c.createBiquadFilter();
        const l = c.createGain();
        o.type = "sawtooth";
        [[0, 118], [0.18, 165], [0.75, 158], [1.15, 104]].forEach(([d, h], i) => (i ? o.frequency.linearRampToValueAtTime(h * hoehe, t + d) : o.frequency.setValueAtTime(h * hoehe, t)));
        f.type = "lowpass";
        f.Q.value = 5;
        [[0, 210], [0.25, 620], [0.8, 560], [1.15, 240]].forEach(([d, h], i) => (i ? f.frequency.linearRampToValueAtTime(h, t + d) : f.frequency.setValueAtTime(h, t)));
        [[0, 0.0001], [0.12, 0.2], [0.8, 0.17], [1.18, 0.0001]].forEach(([d, h], i) => (i ? l.gain.linearRampToValueAtTime(h, t + d) : l.gain.setValueAtTime(h, t)));
        o.connect(f).connect(l).connect(aus);
        o.start(t);
        o.stop(t + 1.25);
      } catch { /* ohne Ton */ }
    }
    const konfetti = (n = 60) => {
      for (let i = 0; i < 5; i += 1) funken.streu({ x: s.b * (0.14 + i * 0.18), y: s.h * 0.42, zahl: n / 5, farben: TUCH, form: ["stern", "herz", "kreis", "funke"], tempo: 460, gross: 10, schwer: 420, dauer: 1.9, breit: 80, hoch: 0.9 });
    };
    let zeltAb = 0;
    function zeltMalen(jetzt, zeit) {
      const t = (jetzt - zeltAb) / 1000;
      if (t < 0) return;
      if (t < 0.75) {
        // Das Tuch schlägt über allen zusammen.
        const f = weich(t / 0.75);
        const r = Math.hypot(s.b, s.h) * 0.62 * f;
        for (let i = 0; i < 16; i += 1) { g.beginPath(); g.moveTo(s.b / 2, s.h * 0.45); g.arc(s.b / 2, s.h * 0.45, r, (i / 16) * 6.2832 + f * 0.8, ((i + 1.05) / 16) * 6.2832 + f * 0.8); g.fillStyle = PALETTE[i % 8][13 + (i % 2) * 3]; g.fill(); }
        return;
      }
      if (zelt) g.drawImage(zelt, 0, 0, s.b, s.h);
      else { g.fillStyle = "#4d3b86"; g.fillRect(0, 0, s.b, s.h); }
      const gr = Math.min(s.b * 0.23, s.h * 0.34);
      const hinein = (i) => { const f = klemm((t - 0.85 - i * 0.2) / 0.5, 0, 1); return [weich(f), Math.sin(f * Math.PI) * gr * 0.6]; };
      const da = (i, x, y, male) => { const [f, hopp] = hinein(i); if (f > 0) male(x * s.b + (1 - f) * (x < 0.5 ? -s.b * 0.5 : s.b * 0.5), y * s.h - hopp, Math.sin(zeit * 2.6 + i) * 0.018); };
      da(5, 0.13, 0.76, (x, y, q) => mal("kuh", x, y, gr * 1.02, { anker: 1, quetsch: q }));
      da(6, 0.87, 0.76, (x, y, q) => mal("drache", x, y, gr * 0.86, { anker: 1, quetsch: q, spiegel: true }));
      ecke.slice().sort((a, b) => a - b).forEach((p, i) => da(i, 0.29 + i * 0.14, 0.86 + (i % 3 ? 0.02 : 0), (x, y, q) => W.figurMalen(g, plan.leute[p].tier, plan.leute[p].farbe, x, y, gr, { quetsch: q, gross: 360 })));
      ["kueken", "flamingo", "igel", "pinguin", "papagei"].forEach((n, i) => da(7 + i, 0.24 + i * 0.13, 0.955, (x, y, q) => mal(n, x, y, gr * 0.36, { anker: 1, quetsch: q * 2 })));
      g.globalCompositeOperation = "lighter";
      for (let i = 0; i < 22; i += 1) schein("#ffe08a", s.b * ((i * 0.618 + Math.sin(zeit * 0.3 + i) * 0.02) % 1), s.h * (0.08 + ((i * 0.37) % 1) * 0.55) + Math.sin(zeit + i * 2) * 9, 10 + 9 * (0.5 + 0.5 * Math.sin(zeit * 2.2 + i * 1.3)), 0.9);
      g.globalCompositeOperation = "source-over";
      if (t < 1.2) { g.fillStyle = `rgba(255, 246, 220, ${1 - (t - 0.75) / 0.45})`; g.fillRect(0, 0, s.b, s.h); }
    }

    // --- Oben: was noch fehlt, und die drei Sterne, die langsam auslaufen ------------------------
    const oben = W.el("div", "st-oben");
    const reihe = W.el("div", "st-reihe");
    const sterne = W.el("div", "st-sterne");
    const sternEl = [0, 1, 2].map(() => { const k = W.el("span", "st-stern", "★"); const v = W.el("span", "st-voll", "★"); k.append(v); sterne.append(k); return v; });
    oben.setAttribute("aria-hidden", "true");
    oben.append(reihe, sterne);
    wirt.append(oben);
    const sorten = {
      heim: plan.folge.filter((k) => k !== AR.KUH).sort((a, b) => a - b).map((k) => [NAME[k], k]), eier: plan.folge.map(() => ["ei", AR.KUEKEN]), sterne: (plan.sterne || []).map(() => ["stern", -1]),
      blumen: (plan.durst || []).map(() => ["blume", -1]), drache: ["drachenei", "drachenei", "drachenei", "drache-fliegt", "drache-fliegt", "drache-fliegt"].map((n) => [n, -1]), nacht: Array(Math.floor(plan.zahl / JE_BILD)).fill(["stern", -2]),
    }[plan.art];
    const marken = sorten.map(([name, art]) => { const c = W.leinwand(72, 72); c.className = "st-marke"; reihe.append(c); return { c, name, art, an: null }; });
    let obenStand = "";
    function obenZeigen(w) {
      if (!blatt[0] || !blatt[1]) return;
      const je = new Map();
      w.nest.forEach((n) => { const a = n[2] === AR.LAUB ? AR.IGEL : n[2]; je.set(a, (je.get(a) || 0) + n[3]); });
      let nr = 0;
      const an = marken.map((m) => { nr += 1; if (m.art === -1) return w.g >= nr; if (m.art === -2) return w.g >= nr * JE_BILD; const z = je.get(m.art) || 0; if (z > 0) { je.set(m.art, z - 1); return true; } return w.ph > 0; });
      const t = w.t / 1000;
      const [z3, z2] = plan.zeit;
      const voll = w.ph > 0 ? [1, w.st >= 2 ? 1 : 0, w.st >= 3 ? 1 : 0] : [1, klemm((z2 - t) / (z2 - z3), 0, 1), klemm((z3 - t) / z3, 0, 1)];
      const stand = `${an.map(Number).join("")}|${voll.map((v) => Math.round(v * 40)).join(",")}`;
      if (stand === obenStand) return;
      obenStand = stand;
      voll.forEach((v, i) => { sternEl[i].style.clipPath = `inset(${Math.round((1 - v) * 78 + (v < 1 ? 11 : 0))}% 0 0 0)`; });
      marken.forEach((m, i) => {
        if (m.an === an[i]) return;
        if (m.an === false) { m.c.classList.remove("ist-neu"); void m.c.offsetWidth; m.c.classList.add("ist-neu"); }
        m.an = an[i];
        const [b, x, y, bb, bh] = BILD[m.name];
        const h = m.c.getContext("2d");
        const k = Math.min(68 / bb, 68 / bh);
        h.clearRect(0, 0, 72, 72);
        h.imageSmoothingQuality = "high";
        h.drawImage(blatt[b], x, y, bb, bh, 36 - (bb * k) / 2, 36 - (bh * k) / 2, bb * k, bh * k);
        m.c.classList.toggle("ist-an", an[i]);
      });
    }

    // --- Finger: Die Ecke geht dorthin, wo der Finger ist --------------------------------------------
    const amZug = [null, null];
    const wert = (e, y) => Math.round(klemm((griff[e].y0 - y) / (griff[e].y0 - griff[e].y1), 0, 1) * 100);
    const finger = W.finger(wirt, {
      ab: (f) => { messen(); amZug[f.halb] = f; ctx.setze(meine[f.halb], wert(f.halb, f.y)); klang("tipp", { hoehe: 0.8 + f.halb * 0.2, laut: 0.6 }); },
      zieh: (f) => { if (amZug[f.halb] === f) ctx.setze(meine[f.halb], wert(f.halb, f.y)); },
      auf: (f) => {
        if (amZug[f.halb] !== f) return;
        // Liegt dort noch ein Finger, hält der weiter.
        const rest = finger.alle().filter((q) => q.halb === f.halb).pop() || null;
        amZug[f.halb] = rest;
        ctx.setze(meine[f.halb], rest ? wert(f.halb, rest.y) : -1);
      },
    });

    // --- Jedes Bild --------------------------------------------------------------------------------
    let zeit = 0;
    let gemahnt = -20;
    let alleTiefVor = false;
    const wuschVor = [0, 0, 0, 0];
    let kuhSagt = false;
    const brauchtZug = (w) => {
      if (w.ph === 1) return true;
      if (w.ph !== 0) return false;
      const da = w.it.filter((d) => d[F.ZU] === ZU.DA && d[F.A] < 0.15);
      if (da.some((d) => d[F.ART] === AR.KUH || d[F.ART] === AR.DRACHE)) return true;
      if (plan.art === "sterne" && w.g < plan.sterne.length) { const [x, y, sicht] = plan.sterne[w.g]; return !verborgen(sicht) && da.some((d) => Math.hypot(d[F.X] - x, d[F.Y] - y) < 0.3); }
      if (nacht) return da.length > 0 && da.every((d) => Math.hypot(d[F.X], d[F.Y]) < L.WURFKREIS);
      return false;
    };
    function zeichne(w, dt, jetzt) {
      messen();
      // Noch ohne Grösse (die Seite wird gerade umgebaut): nichts malen.
      if (!masse) return;
      zeit += dt;
      s.frisch(false);
      if (plan.art === "nacht" && w.ende && !zeltAb) zeltAb = jetzt - 2500;
      if (zeltAb && jetzt - zeltAb > 750) { zeltMalen(jetzt, zeit); funken.male(g, dt); obenZeigen(w); return; }
      netzSchritt(w, Math.min(dt, 0.05));
      nesterRechnen(w, dt);
      // Die Kamera folgt dem grossen Wurf nach oben.
      kamZiel = Math.max(0, kamZiel - dt * 0.75);
      const kz = ruhig ? 0 : weich(klemm(kamZiel, 0, 1));
      kamV += ((kz - kam) * 60 - kamV * 13) * dt;
      kam = klemm(kam + kamV * dt, 0, 1.05);

      if (grund) g.drawImage(grund, 0, -s.h * HIMMEL * (1 - Math.min(1, kam)), s.b, s.h * (1 + HIMMEL));
      else { g.fillStyle = nacht ? "#1d2350" : "#a9cf7a"; g.fillRect(0, 0, s.b, s.h); }
      himmel(w, dt, zeit);
      const zug = brauchtZug(w);
      const hinten = w.nest.map((_, i) => i).sort((a, b) => nestOrt[a].y - nestOrt[b].y);
      tuchSchatten();
      hinten.filter((i) => nestOrt[i].y < 0.9).forEach((i) => nestMalen(w, i, zeit));
      haltende(false, zeit);
      tuchMalen();
      sonneMalen(w, zeit);
      if (nacht && w.ph === 0) ring(0, 0, L.WURFKREIS, "#8fb4ff", zeit);
      sternZiel(w, zeit, false);
      const dinge = [...w.it].sort((a, b) => a[F.Y] * dreh - b[F.Y] * dreh);
      const vorn = (d) => d[F.ZU] === ZU.FORT;
      dinge.filter((d) => !vorn(d)).forEach((d) => dingMalen(d, w, dt, zeit));
      haltende(true, zeit);
      hinten.filter((i) => nestOrt[i].y >= 0.9).forEach((i) => nestMalen(w, i, zeit));
      dinge.filter(vorn).forEach((d) => dingMalen(d, w, dt, zeit));
      wegZeigen(w, zeit);
      wolkeMalen(w, zeit);
      windStriche(w, zeit);
      sternZiel(w, zeit, true);
      griffeMalen(w, zeit, zug);
      // Was nur die anderen sehen
      if (w.ph === 0 && plan.etappe === 4) {
        const d = w.it.find((q) => q[F.ZU] === ZU.DA);
        const n = d && w.nest.find((m) => m[2] === d[F.ART]);
        if (n && verborgen(n[4])) frage(NAME[d[F.ART]], zeit);
      }
      if (w.ph === 0 && plan.art === "blumen" && w.du < plan.durst.length && verborgen(plan.durstSicht[w.du])) frage("tropfen", zeit);
      if (w.ph === 3) obenBleiben(w, zeit);
      szenenMalen(dt, zeit);
      funken.male(g, dt);
      if (zeltAb) zeltMalen(jetzt, zeit);
      obenZeigen(w);
      if (eigen.size > 40) for (const [nr, m] of eigen) if (zeit - m.da > 3) eigen.delete(nr);

      // Kleine Klänge zu dem, was die vier tun
      for (let e = 0; e < 4; e += 1) { if (eckV[e] > 3.4 && zeit - wuschVor[e] > 0.6) { wuschVor[e] = zeit; if (e < 2) klang("wusch", { hoehe: 0.7 + e * 0.1, laut: 0.7 }); } }
      const alleTief = zug && w.h.every((h) => h < 0.35);
      if (alleTief && !alleTiefVor) klang("bereit", { laut: 0.8 });
      alleTiefVor = alleTief;
      // Lässt hier jemand lange los, sagt es dieses Tablet – einmal, freundlich.
      if (ctx.laeuft() && w.ph === 0 && w.t > 5000 && zeit - gemahnt > 14 && [0, 1].some((e) => plan.leute[ecke[e]].art === "kind" && zeit0[e] && zeit - zeit0[e] > 3.5) && !W.spricht()) { gemahnt = zeit; ctx.sprich("festhalten", { hier: true }); }
    }
    function obenBleiben(w, zeit2) {
      // Alle vier ganz hoch: Vier Balken füllen sich über den Ecken.
      for (let e = 0; e < 4; e += 1) {
        const p = ecke[e];
        ort(CX[e], CY[e], eckH[e]);
        const f = klemm(w.h[p] / 0.76, 0, 1);
        g.beginPath();
        g.arc(PX, PY, klemm(PS * 0.17, 20, 62), -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2);
        g.strokeStyle = f >= 1 ? "#ffd24d" : "rgba(255,250,240,0.85)";
        g.lineWidth = 7 + (f >= 1 ? Math.sin(zeit2 * 10) * 2 : 0);
        g.lineCap = "round";
        g.stroke();
      }
    }

    const nestBild = (nr) => { const o = nestOrt[nr]; if (!o) return [s.b / 2, s.h / 2, 100]; ort(o.x, o.y, o.z); return [PX, PY - 0.4 * PS, 0.6 * PS]; };
    const WIRKUNG = {
      landet([nr, art, hart], w) {
        const m = sinn(nr);
        m.qv += hart * (art === AR.KUH ? 0.7 : 0.9);
        const d = w.it.find((q) => q[F.NR] === nr);
        if (d) stoss(d[F.X] * dreh, d[F.Y] * dreh, -hart * (art === AR.KUH ? 0.85 : 0.22), art === AR.KUH ? 3 : 9);
        if (art === AR.KUH) { klang("plumps"); if (!kuhSagt) { kuhSagt = true; muh(); ctx.sprich("kuh-da"); } } else if (art === AR.TROPFEN) klang("platsch", { laut: 0.35, hoehe: 1.3 }); else if (art === AR.LICHTER) klang("glitzer", { laut: 0.5 }); else { klang("boing", { hoehe: 1.5, laut: 0.7 }); if (art < 4 && hart > 4) klang("piep", { hoehe: 0.9 + art * 0.1 }); }
      },
      heim([nr, art, x, y, nest], w) {
        const o = nestOrt[nest];
        // Zieht die Mama gleich um, wartet sie, bis das Küken bei ihr ist.
        const [zx, zy, zz] = o ? [o.x, o.y, o.z + 0.36] : [0, 0, 0];
        if (o) o.kommt = (o.kommt || 0) + 1;
        const x0 = x * dreh;
        const y0 = y * dreh;
        const z0 = tuchHoehe(x0, y0);
        eigen.delete(nr);
        spiele(0.5, (f) => {
          ort(misch(x0, zx, f), misch(y0, zy, f), misch(z0, zz, f) + Math.sin(f * Math.PI) * 0.42);
          mal(FLIEGT[art] || NAME[art], PX, PY, 0.34 * PS * (1 - f * 0.25), { w: f * 6.28 * (x0 < 0 ? -1 : 1) });
        }, () => {
          if (o) { o.kommt = Math.max(0, (o.kommt || 0) - 1); o.pop = 1; }
          const [px, py] = nestBild(nest);
          funken.streu({ x: px, y: py, zahl: 18, form: ["herz", "funke"], farben: ["#ff7fa8", "#ffd3e5", "#ffe27a"], tempo: 210, gross: 9 });
          klang("richtig");
          klang("piep", { hoehe: 1.1 });
        });
        if (w.g < plan.zahl && plan.umzug) window.setTimeout(() => klang("kicher", { laut: 0.5 }), 700);
      },
      nein([nest]) { const o = nestOrt[nest]; if (o) o.nein = 1; klang("boing", { hoehe: 0.8 }); klang("kicher", { laut: 0.4, hoehe: 0.8 }); },
      runter([, art, x, y]) { klang("runter"); window.setTimeout(() => klang(art === AR.KUH ? "plumps" : "plopp"), 260); const l = Math.hypot(x, y) || 1; ort((x * dreh) * (1 + 0.3 / l), Math.min(1.15, y * dreh * (1 + 0.3 / l)), BODEN); funken.streu({ x: PX, y: PY, zahl: 10, farben: ["#9ccc65", "#cde39a", "#fff"], form: "kreis", tempo: 130, gross: 6 }); },
      versteckt() { klang("kicher"); nestOrt.forEach((o) => { funken.streu({ x: (ort(o.x, o.y, o.z), PX), y: PY - 40, zahl: 8, farben: ["#7fb069", "#a9cf7a", "#fff"], form: "tropfen", tempo: 150, gross: 7 }); }); },
      schwung(_, w) {
        kamZiel = w.ph === 1 || w.it.some((d) => d[F.ZU] === ZU.WEG) ? 1.6 : 1.15;
        klang("wusch", { hoehe: 0.9 });
        klang("huepf");
        klang("regenbogen", { laut: 0.7 });
        for (let n = 0; n < N * N; n += 1) tempo[n] += 2.6 * netzD[n];
        ort(0, 0, 0.6);
        funken.streu({ x: PX, y: PY, zahl: 34, farben: TUCH, form: ["funke", "stern"], tempo: 420, gross: 9, breit: PS * 1.4, hoch: 0.9, dauer: 1.1 });
      },
      daneben() { klang("runter", { laut: 0.6 }); },
      stern([nr, ding], w) {
        const d = w.it.find((q) => q[F.NR] === ding);
        const x = (d ? d[F.X] : 0) * dreh;
        const y = (d ? d[F.Y] : 0) * dreh;
        ort(x, y, 1.62);
        const px = PX;
        const py = Math.max(PY, 112);
        const gr = PS * 0.32;
        window.setTimeout(() => { klang("stern", { hoehe: 1 + nr * 0.08 }); funken.streu({ x: px, y: py, zahl: 26, farben: ["#ffe27a", "#fff", "#ffc63f"], form: "stern", tempo: 300, gross: 9 }); }, 230);
        spiele(1, (f) => { const q = weich(klemm((f - 0.2) / 0.8, 0, 1)); mal("stern", misch(px, s.b / 2, q), misch(py, 34, q) - Math.sin(q * Math.PI) * 40, gr * (1 - q * 0.8) * (1 + 0.3 * Math.sin(f * 12) * (1 - f)), { w: f * 9 }); });
      },
      giessen([nest, mass]) { const [px, py] = nestBild(nest); const o = nestOrt[nest]; if (o) o.pop = 0.7; klang("platsch"); klang("nimm", { hoehe: 1 + mass * 0.06 }); funken.streu({ x: px, y: py - 20, zahl: 8 + mass * 4, farben: ["#7cc9f2", "#d5f3ff", "#3f93e6"], form: "tropfen", tempo: 210, gross: 8, schwer: 520 }); },
      blueht([nest]) { const [px, py] = nestBild(nest); const o = nestOrt[nest]; if (o) o.pop = 1; klang("zauber"); funken.streu({ x: px, y: py - 30, zahl: 28, farben: ["#f47fb4", "#ffd3e5", "#ffe27a"], form: ["herz", "stern"], tempo: 280, gross: 10 }); },
      platsch([x, y, , nest]) { klang("platsch", { hoehe: 0.8 }); ort(x * dreh * 1.1, Math.min(1.1, y * dreh * 1.1), -0.2); funken.streu({ x: PX, y: PY, zahl: 14, farben: ["#7cc9f2", "#d5f3ff"], form: "tropfen", tempo: 190, gross: 7, schwer: 520 }); if (nest >= 0 && nestOrt[nest]) { nestOrt[nest].nein = 1; } },
      schluepft([nr, x, y]) { sinn(nr).qv -= 4; ort(x * dreh, y * dreh, tuchHoehe(x * dreh, y * dreh)); funken.streu({ x: PX, y: PY - 30, zahl: 20, farben: ["#fff6e2", "#ffd9a0", "#ffe27a"], form: "kreis", tempo: 240, gross: 9 }); klang("plopp"); klang("piep"); klang("nimm"); },
      knackt([nr]) { sinn(nr).qv += 3; klang("klick"); klang("klick", { hoehe: 0.6 }); klang("nimm", { hoehe: 0.8 }); },
      "drache-da"([, x, y]) { ort(x * dreh, y * dreh, 0.5); funken.streu({ x: PX, y: PY, zahl: 40, farben: ["#36b8b8", "#9671e4", "#ffe27a", "#fff"], form: ["stern", "kreis"], tempo: 360, gross: 11 }); klang("zauber"); klang("kicher"); ctx.sprich("drache-da"); },
      "drache-fliegt"([, mal2]) { klang("kicher", { hoehe: 0.8 + mal2 * 0.1 }); },
      "kuh-kommt"() { klang("runter", { hoehe: 1.4 }); window.setTimeout(() => klang("runter", { hoehe: 1.1 }), 350); },
      "kuh-fliegt"([, mal2]) {
        muh(1 + mal2 * 0.14);
        if (mal2 < 3) return;
        kamZiel = 2.6;
        ctx.sprich("kuh-weg", { hinten: true });
        spiele(3.4, (f, z) => {
          const q = weich(klemm(f * 5, 0, 1)) * weich(klemm((1 - f) * 5, 0, 1));
          const mx = s.b * 0.5;
          const my = s.h * (0.2 - (1 - q) * 0.4);
          const gr = Math.min(s.b, s.h) * 0.24;
          schein("#fff6d0", mx, my, gr * 1.1, 0.8 * q);
          mal("mond", mx, my, gr);
          const k = klemm((f - 0.2) / 0.62, 0, 1);
          if (k > 0 && k < 1) { const kx = s.b * (1.1 - k * 1.2); const ky = my + gr * 0.9 - Math.sin(k * Math.PI) * gr * 1.55; mal("kuh-fliegt", kx, ky, gr * 0.72, { w: 0.5 - k }); if (Math.sin(z * 50) > 0) funken.streu({ x: kx + gr * 0.4, y: ky, zahl: 2, tempo: 60, farben: TUCH, form: "stern", gross: 8 }); }
        });
      },
      "biene-da"([p]) { if (meine.includes(p)) klang("kicher", { hoehe: 1.6, laut: 0.6 }); },
      "biene-weg"([p]) {
        const e = ecke.indexOf(p);
        ort(CX[e], CY[e], eckH[e]);
        const x0 = PX;
        const y0 = PY;
        klang("huepf", { hoehe: 1.4 });
        spiele(1.1, (f, z) => mal("biene", x0 + CX[e] * f * f * s.b * 0.4 + Math.sin(z * 14) * 14, y0 - 40 - f * s.h * 0.5, 70 * (1 - f * 0.3), { w: Math.sin(z * 20) * 0.3, spiegel: CX[e] > 0 }));
      },
      leuchtet([nr]) { klang("stern", { hoehe: 0.8 + nr * 0.06 }); },
      "alle-hoch"([zumZelt]) { klang("fertig"); ctx.sprich(zumZelt ? "zelt" : "alle-hoch"); nestOrt.forEach((o) => { o.pop = 1; }); },
      fest() {
        klang("fertig");
        konfetti(80);
        window.setTimeout(() => konfetti(50), 650);
        if (plan.art === "drache") {
          kamZiel = 2.4;
          spiele(2.4, (f, z) => {
            const w = f * Math.PI * 2.6 + 2.6;
            const x = s.b * (0.5 + Math.cos(w) * 0.36);
            const y = s.h * (0.34 + Math.sin(w * 1) * 0.2);
            TUCH.forEach((c, i) => { g.beginPath(); for (let t = 0; t < 14; t += 1) { const v = w - t * 0.07; g.lineTo(s.b * (0.5 + Math.cos(v) * 0.36), s.h * (0.34 + Math.sin(v) * 0.2) + (i - 3.5) * 6 + 14); } g.strokeStyle = c; g.globalAlpha = 0.75; g.lineWidth = 7; g.stroke(); g.globalAlpha = 1; });
            mal("drache-fliegt", x, y, Math.min(s.b, s.h) * 0.24, { spiegel: Math.sin(w) > 0, w: Math.sin(z * 8) * 0.08 });
          });
        }
      },
      zelt() { zeltAb = performance.now(); W.klang("wusch", { hoehe: 0.6 }); W.klang("zauber"); window.setTimeout(() => klang("fertig"), 1000); },
    };

    // Für scripts/check-schwungtuch.mjs
    const test = window.LernappVier.test;
    if (test) test.tuch = () => ({ griff, hoch: [...eckH], ecke, zelt: zeltAb > 0, bilder: Boolean(blatt[0] && blatt[1] && grund), y: (e, s) => misch(griff[e].y0, griff[e].y1, s / 100) });

    return {
      zeichne,
      effekt: (art, daten, w) => { messen(); if (masse) WIRKUNG[art]?.(daten, w); },
      halt() { finger.halt(); s.halt(); },
    };
  }

  window.LernappVier.starte({
    logik: L,
    stand: STAND,
    unter: "Jede hält eine Ecke des grossen Tuchs. Lasst die Küken in ihre Nester rollen und werft sie zusammen zu den Sternen.",
    held: "schwungtuch/kachel",
    grund: "schwungtuch/karte",
    musik: { karte: "himmelszauber/musik-stall", runde: (etappe) => (etappe === 9 ? "einhorninsel/m-sterne" : etappe === 8 ? "einhorninsel/m-mutig" : etappe === 7 ? "reitplatzferien/musik-hof" : etappe % 2 ? "einhorninsel/m-insel" : "reitplatzferien/musik-hof") },
    rolle: () => ({ symbol: "↕️", text: "Deine Ecke!" }),
    buehne,
  });
})();
