/* =====================================================================
   Reitplatzferien – die Landkarten

   Ein Land besteht aus Papierlagen (Weg, Wasser, Sand, Wald …), die hier
   aus einfachen Formen als Abstandskarten gerechnet werden: in jedem
   Kästchen steht, wie weit es bis zum Rand der Lage ist. Daraus schneidet
   der Schattierer in reitplatz-bild.js gestochen scharfe Papierkanten, und
   die Figuren lesen dieselbe Karte, um nicht ins Wasser zu laufen.

   Masse: 1 Einheit = 1 Bildpunkt bei Vergrösserung 1; ein Einhorn ist rund
   190 Einheiten hoch.
   ===================================================================== */

(function () {
  "use strict";

  const R = (window.Reitplatz = window.Reitplatz || {});
  const T = 8; // Einheiten je Kästchen

  const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
  const reihe = (s) => new Float32Array(s.split(" ").flatMap(hex));

  /* 12 Farben: Wiese tief/mittel/hoch · Weg · Wegrand · Sand · Waldboden 1/2 · Wasser flach/mittel/tief · Moos */
  const FARBEN = {
    fruehling: reihe("#7fb765 #96c974 #b0d987 #ecd6a8 #d8bb88 #f1dcae #2f8a86 #3a9c93 #a6e0dc #6fc7d2 #4aa9c6 #9ac35a"),
    sommer: reihe("#5f9f52 #74b15e #8dc26d #ead09a #cfae78 #f0d8a2 #1f7a7c #2a8c8a #9adfe0 #58bdd3 #3697c0 #86b64a"),
    herbst: reihe("#b98f45 #cda256 #ddb669 #e6cd9f #c4a06d #ecd3a2 #7a5a50 #8c6a58 #a8d6d4 #6fb3bf #4b8fa9 #a99a45"),
    winter: reihe("#cfe0ea #dfebf2 #f1f7fa #d9cdbb #b9aa95 #e9dfcd #5e93a6 #72a5b5 #d9f1f8 #a5d6ea #78b7d8 #c4dbd6"),
    grummoria: reihe("#6aa85c #80ba6a #98ca7b #d9c194 #b99c6e #e2cc9b #3b7f78 #4a9187 #8fd2d6 #58b0c8 #3a8db4 #86b355"),
    wolken: reihe("#f3dfee #fbeaf3 #fffaf6 #ffe3c2 #f3c3a6 #fff1d2 #d9c9f1 #e6dbf7 #b9defa #8fc6f3 #6aa9ea #e2f3ff"),
    eis: reihe("#a9d3ea #bfe1f2 #d8eff9 #eaf7fc #92bfdc #f2fbfe #6fa9d1 #84badd #9fe0ee #57b9da #2f8fc1 #cbe9f6"),
    grau: reihe("#6fb35c #86c46c #9fd47e #f0c987 #d3a45f #f6d99a #c677b5 #d88dc4 #9fe3e0 #5cc4d6 #3c9ecb #f0a45a"),
    duester: reihe("#58ab8c #6cbf9c #8bd3b1 #f4d3e2 #d49dbb #f8e2ec #7560ae #8a74c4 #aeeaf0 #63c9e2 #3d95d0 #c59de2"),
  };

  /* ---- Formen: Abstand zum Rand, innen negativ ---- */
  const form = {
    kreis: (x, y, r) => ({ k: [x - r, y - r, x + r, y + r], d: (a, b) => Math.hypot(a - x, b - y) - r }),
    oval: (x, y, rx, ry) => ({ k: [x - rx, y - ry, x + rx, y + ry], d: (a, b) => { const q = Math.hypot((a - x) / rx, (b - y) / ry); return (q - 1) * Math.min(rx, ry) * (q < 1 ? 1 : 1.05); } }),
    kasten: (x, y, hb, hh, r) => ({ k: [x - hb, y - hh, x + hb, y + hh], d: (a, b) => { const p = Math.abs(a - x) - hb + r, q = Math.abs(b - y) - hh + r; return Math.hypot(Math.max(p, 0), Math.max(q, 0)) + Math.min(Math.max(p, q), 0) - r; } }),
    ringbahn: (x, y, rx, ry, breit) => ({ k: [x - rx - breit, y - ry - breit, x + rx + breit, y + ry + breit], d: (a, b) => { const w = Math.atan2((b - y) / ry, (a - x) / rx); return Math.hypot(a - x - Math.cos(w) * rx, b - y - Math.sin(w) * ry) - breit; } }),
    /* Linienzug, weich gerundet */
    zug: (r, ...p) => {
      const q = [];
      for (let i = 0; i + 3 < p.length; i += 2) {
        const p0 = [p[Math.max(0, i - 2)], p[Math.max(1, i - 1)]], p1 = [p[i], p[i + 1]], p2 = [p[i + 2], p[i + 3]], p3 = i + 5 < p.length ? [p[i + 4], p[i + 5]] : p2;
        for (let s = 0; s < 6; s++) {
          const t = s / 6, t2 = t * t, t3 = t2 * t;
          q.push([0, 1].map((k) => 0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)));
        }
      }
      q.push([p[p.length - 2], p[p.length - 1]]);
      const xs = q.map((a) => a[0]), ys = q.map((a) => a[1]);
      return {
        punkte: q,
        k: [Math.min(...xs) - r, Math.min(...ys) - r, Math.max(...xs) + r, Math.max(...ys) + r],
        d: (a, b) => {
          let m = 1e9;
          for (let i = 1; i < q.length; i++) {
            const [x1, y1] = q[i - 1], [x2, y2] = q[i];
            const vx = x2 - x1, vy = y2 - y1;
            const t = Math.max(0, Math.min(1, ((a - x1) * vx + (b - y1) * vy) / (vx * vx + vy * vy || 1)));
            const e = (a - x1 - vx * t) ** 2 + (b - y1 - vy * t) ** 2;
            if (e < m) m = e;
          }
          return Math.sqrt(m) - r;
        },
      };
    },
  };
  const { kreis, oval, kasten, ringbahn, zug } = form;

  function rauschen(saat) {
    const z = R.zufall(saat);
    const N = 64;
    const g = new Float32Array(N * N).map(() => z());
    const lies = (x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y);
      let fx = x - xi, fy = y - yi;
      fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
      const a = (yi & 63) * N, b = ((yi + 1) & 63) * N, c = xi & 63, d = (xi + 1) & 63;
      return (g[a + c] * (1 - fx) + g[a + d] * fx) * (1 - fy) + (g[b + c] * (1 - fx) + g[b + d] * fx) * fy;
    };
    return (x, y) => lies(x, y) * 0.62 + lies(x * 2.1 + 9, y * 2.1 + 5) * 0.27 + lies(x * 4.3, y * 4.3 + 11) * 0.11;
  }

  /* ---------------------------------------------------------------- *
   *  Die sechs Länder
   * ---------------------------------------------------------------- */
  const BERGE = (z, punkte) => punkte.map(([x, y, h]) => ({ art: z() < 0.6 ? "berg-1" : "berg-2", x, y, h: h || 330, r: 0, still: 1 }));
  /* Eine Bergkette, über die man nur fliegend kommt: zwei versetzte Reihen, Fuss an Fuss */
  const KETTE = (z, x, von, bis) => { const a = []; for (let y = von, i = 0; y <= bis; y += 92, i++) { const h = 350 + z() * 130; a.push({ art: i % 3 ? "berg-1" : "berg-2", x: x + (i % 2 ? 112 : -112) + (z() - 0.5) * 46, y, h, r: 172, ry: 84, still: 1, berg: 1, sp: z() < 0.5 ? -1 : 1 }); } return a; };

  const ORTE = { // wohin Schmetterlinge führen, wo Türen sind
    start: { x: 1310, y: 2010 },
    reitplatz: { x: 1500, y: 2010 },
    stall: { x: 830, y: 1660 },
    hof: { x: 1450, y: 1370 },
    altar: { x: 1890, y: 1680 },
    baecker: { x: 2080, y: 1420 },
    rosen: { x: 2520, y: 1370 },
    stern: { x: 2930, y: 1240 },
    teich: { x: 4430, y: 1650 },
    feen: { x: 3950, y: 1060 },
    rennen: { x: 1430, y: 3430 },
    gang: { x: 560, y: 900 },
    insel: { x: 3200, y: 3330 },
    wild: { x: 4500, y: 2900 },
    fest: { x: 2300, y: 2050 },
    moosloch: { x: 3420, y: 1640 },
    bank: { x: 2700, y: 2060 },
    basteln: { x: 2560, y: 2650 },
    ring: { x: 640, y: 2190 },
    krippe: { x: 565, y: 1665 },
    beet: { x: 350, y: 1740 },
    berge: { x: 5830, y: 1960 }, // gleich hinter der Bergkette
    bambus: { x: 6790, y: 2560 },
    bruecke: { x: 7050, y: 2700 },
    palast: { x: 8650, y: 2800 },
    dornen: { x: 6640, y: 1040 },
    heide: { x: 8380, y: 900 },
    wild2: { x: 7750, y: 760 },
    tiger: { x: 6560, y: 3260 },
  };

  // Hier stehen die Töggel hinter den Bergen: Davor darf kein Baum sie verdecken
  const TOEGGELORTE = [[6040, 1640], [6230, 1700], [5880, 2640], [6640, 3830], [8960, 1010], [8700, 1090], [6660, 3240], [7180, 1980]];
  const WEST = [0, 0, 5280, 4400];
  const LAENDER = {
    hof: () => {
      const z = R.zufall(77);
      const weg = [
        zug(46, 830, 1690, 1000, 1760, 1180, 1700, 1330, 1500, 1450, 1400),
        zug(46, 1450, 1430, 1700, 1500, 2080, 1470, 2520, 1420, 2930, 1290),
        zug(44, 2600, 1420, 2900, 1530, 3260, 1600, 3640, 1560, 4010, 1500),
        zug(40, 3640, 1560, 3760, 1330, 3950, 1110),
        zug(44, 1180, 1700, 1280, 1800),
        zug(42, 1890, 1520, 1890, 1690, 2060, 1900, 2300, 2050),
        zug(44, 2300, 2050, 2240, 2400, 2060, 2650),
        zug(42, 2300, 2050, 2700, 2300, 3000, 2620, 3190, 2900, 3200, 3240),
        zug(42, 2700, 2300, 3300, 2420, 3900, 2600, 4500, 2850),
        zug(40, 830, 1690, 660, 1500, 560, 1220, 560, 940),
        // die neuen Häuser und der goldene Ring
        zug(42, 2300, 2050, 2520, 2090, 2700, 2070), zug(40, 2240, 2400, 2400, 2620, 2560, 2650), zug(40, 830, 1690, 720, 1880, 640, 2060, 640, 2200),
        zug(40, 4500, 2850, 4900, 2500, 5080, 2150),
        // hinter den Bergen
        zug(46, 5700, 1960, 6000, 1930, 6350, 2060, 6640, 2330, 6790, 2560, 7040, 2690),
        zug(42, 6000, 1930, 6130, 2400, 6060, 2900, 6240, 3300, 6560, 3270), zug(38, 6240, 3300, 6300, 3560),
        zug(40, 6350, 2060, 6520, 1600, 6640, 1060), zug(40, 6640, 1060, 7150, 1120, 7750, 860, 8380, 880, 8900, 940),
        zug(38, 8650, 2790, 8420, 2850),
      ];
      const steg = [zug(64, 3130, 1590, 3420, 1590), zug(60, 3130, 2390, 3480, 2470), zug(58, 3195, 2760, 3200, 3200), zug(58, 6960, 2690, 7760, 2730)];
      return {
        breit: 9600, hoch: 4400, farben: "sommer", jahreszeiten: true, saat: 5,
        weg: [...weg, ringbahn(1450, 3000, 760, 430, 74), kreis(1450, 1420, 120), kreis(2300, 2050, 170), kreis(4430, 1640, 90), oval(3200, 3330, 200, 130), kreis(6790, 2560, 110), kreis(8380, 880, 120), kreis(8650, 2800, 110)],
        sand: [kasten(1500, 2010, 520, 250, 120), oval(8620, 2900, 1580, 1270), oval(8900, 3900, 1500, 620)],
        gras: [oval(8650, 2720, 330, 205)], // auf der Insel wächst Gras aus dem Sand
        bruecken: [[6990, 2688, 7780, 2732, 118]],
        wasser: [zug(74, 3240, -80, 3330, 500, 3220, 980, 3290, 1500, 3270, 1980, 3340, 2440, 3240, 2800), oval(3200, 3330, 560, 420), oval(4430, 1370, 330, 215), oval(700, 2500, 200, 130), oval(8700, 2900, 1450, 1130), oval(9100, 3900, 1500, 520), oval(6420, 3760, 190, 112), oval(9100, 1290, 230, 120)],
        steg: [...steg, oval(3200, 3330, 330, 230), oval(8650, 2740, 450, 310)],
        wald: [oval(4430, 1420, 1000, 860), kreis(3880, 1100, 380), oval(6640, 900, 640, 470)],
        moos: [oval(6650, 2950, 230, 130), oval(8380, 760, 240, 110), kreis(3420, 1690, 0.1), kreis(4950, 2100, 170), oval(4880, 1000, 200, 120), oval(3860, 1900, 190, 100)],
        dinge: [
          { art: "h-stall", x: 830, y: 1610, h: 470, r: 160, ry: 60, tuer: "stall" },
          { art: "h-hof", x: 1450, y: 1310, h: 560, r: 250, ry: 70, tuer: "zimmer", neben: "kamera" },
          { art: "h-baecker", x: 2080, y: 1360, h: 350, r: 140, ry: 55, tuer: "baeckerei" },
          { art: "h-rosen", x: 2520, y: 1310, h: 400, r: 150, ry: 55, tuer: "malen" },
          { art: "h-stern", x: 2930, y: 1180, h: 470, r: 95, ry: 50, tuer: "stern" },
          { art: "h-feen", x: 3950, y: 1000, h: 350, r: 125, ry: 50, tuer: "feen" },
          { art: "altar", x: 1890, y: 1620, h: 150, r: 78, ry: 40, id: "altar" },
          { art: "gang", x: 560, y: 850, h: 330, r: 130, ry: 40, tor: "grummoria", id: "gang" },
          { art: "t-wolken", x: 3000, y: 3290, h: 210, r: 62, ry: 26, tor: "wolken", id: "t-wolken" },
          { art: "t-eis", x: 3200, y: 3230, h: 210, r: 62, ry: 26, tor: "eis", id: "t-eis" },
          { art: "t-grau", x: 3400, y: 3290, h: 210, r: 62, ry: 26, tor: "grau", id: "t-grau" },
          { art: "fahne", x: 1450, y: 3336, h: 230, r: 0, still: 1 }, { art: "fahne", x: 1450, y: 3546, h: 230, r: 0, still: 1 },
          { art: "laterne", x: 1270, y: 1420, h: 210, r: 14, licht: "#ffcf7a" }, { art: "laterne", x: 1640, y: 1420, h: 210, r: 14, licht: "#ffcf7a" },
          { art: "laterne", x: 2300, y: 1330, h: 200, r: 14, licht: "#ffcf7a" }, { art: "laterne", x: 2740, y: 1260, h: 200, r: 14, licht: "#ffcf7a" },
          { art: "laterne", x: 1040, y: 1650, h: 200, r: 14, licht: "#ffcf7a" }, { art: "laterne", x: 3090, y: 1500, h: 200, r: 14, licht: "#ffcf7a" }, { art: "laterne", x: 3480, y: 1490, h: 200, r: 14, licht: "#ffcf7a" },
          { art: "ballen", x: 1005, y: 1575, h: 80, r: 44, heb: 1 }, { art: "ballen", x: 640, y: 1840, h: 80, r: 44, heb: 1 }, { art: "ballen", x: 1080, y: 1580, h: 78, r: 44, heb: 1 },
          { art: "fass", x: 1230, y: 1360, h: 110, r: 38, heb: 1 }, { art: "fass", x: 1700, y: 1370, h: 110, r: 38, heb: 1 }, { art: "fass", x: 2260, y: 1420, h: 108, r: 38, heb: 1 },
          { art: "kuh", x: 1090, y: 2700, h: 135, r: 50, tier: 1 }, { art: "kuh", x: 1400, y: 2990, h: 135, r: 50, tier: 1 },
          { art: "h-bank", x: 2700, y: 1960, h: 370, r: 160, ry: 55, tuer: "bank" },
          { art: "h-basteln", x: 2560, y: 2550, h: 380, r: 150, ry: 52, tuer: "basteln" },
          { art: "t-pokal", x: 640, y: 2120, h: 300, r: 74, ry: 28, tor: "duester", id: "ring" },
          { art: "krippe", x: 565, y: 1595, h: 118, r: 58, ry: 30, id: "krippe" },
          ...[[300, 1650], [390, 1670], [310, 1750], [400, 1770], [330, 1850]].map(([x, y]) => ({ art: "e-rueebli", x, y, h: 70, r: 0, heb: 1, futter: 1 })), ...[[400, 1580], [440, 1860], [500, 1810]].map(([x, y]) => ({ art: "e-apfel", x, y, h: 62, r: 0, heb: 1, futter: 1 })),
          { art: "futter", x: 700, y: 1740, h: 92, r: 34 },
          ...[[540, 2210], [1130, 2430], [2060, 1660], [2980, 1640], [2420, 2760], [6060, 2460]].map(([x, y]) => ({ art: "glitzersack", x, y, h: 78, r: 0, heb: 1, futter: 1 })), // Futterglitzer für die Krippe
          // hinter den Bergen
          { art: "h-bambus", x: 6790, y: 2450, h: 420, r: 160, ry: 55, tuer: "kochen" },
          { art: "h-palast", x: 8650, y: 2680, h: 560, r: 190, ry: 62, tuer: "palast" },
          { art: "laterne", x: 5760, y: 1870, h: 200, r: 14, licht: "#ffcf7a" }, { art: "laterne", x: 6980, y: 2610, h: 200, r: 14, licht: "#ffcf7a" }, { art: "laterne", x: 6560, y: 2430, h: 200, r: 14, licht: "#ffcf7a" },
          { art: "sandburg", x: 7100, y: 3080, h: 130, r: 46 }, { art: "sandburg", x: 7470, y: 1960, h: 110, r: 40 }, { art: "ufer-stein", x: 7330, y: 2260, h: 110, r: 60 }, { art: "ufer-stein", x: 6990, y: 3500, h: 130, r: 66 },
          { art: "palme", x: 8330, y: 2590, h: 300, r: 22 }, { art: "palme", x: 8980, y: 2640, h: 320, r: 22 }, { art: "palme", x: 8400, y: 2960, h: 290, r: 22 }, { art: "palme", x: 8900, y: 2950, h: 300, r: 22 },
          ...KETTE(z, 5400, 130, 4330),
          ...BERGE(z, [[5900, 330, 400], [6500, 250, 440], [7200, 280, 380], [7900, 250, 420], [8600, 290, 440], [9250, 330, 400], [9500, 800, 420], [9520, 1350, 380]]),
          { art: "stumpf", x: 2640, y: 2980, h: 170, r: 70, ry: 40 }, { art: "stumpf", x: 4900, y: 1700, h: 170, r: 70, ry: 40, licht: "#ffd98a" },
          { art: "festbaum", x: 2300, y: 1960, h: 420, r: 26, id: "festbaum", still: 1 },
          ...BERGE(z, [[220, 560, 420], [900, 470, 420], [1500, 400, 380], [2150, 420, 400], [2750, 380, 360], [3700, 330, 420], [4150, 260, 470], [4650, 280, 440], [170, 1200, 380], [130, 2140, 330]]),
        ],
        streu: [
          { art: "baum", zahl: 74, h: [235, 300], r: 26, in: "wiese", frei: 74, wo: WEST },
          { art: "tanne", zahl: 46, h: [240, 330], r: 24, in: "wiese", frei: 66, wo: WEST },
          { art: "laternenbaum", zahl: 17, h: [270, 340], r: 28, in: "wald", licht: "#ffd98a", frei: 128, wo: WEST },
          { art: "sternbaum", zahl: 20, h: [250, 330], r: 24, in: "wald", licht: "#a9b4ff", frei: 120, wo: WEST },
          { art: "pilz-blau", zahl: 28, h: [70, 120], r: 22, in: "wald", licht: "#7fd8ff", frei: 40, wo: WEST },
          { art: "pilz-gelb", zahl: 20, h: [70, 115], r: 22, in: "wald", licht: "#ffd76a", frei: 40, wo: WEST },
          { art: "farn", zahl: 46, h: [66, 100], r: 0, in: "wald", frei: 34, wo: WEST },
          { art: "kristall", zahl: 16, h: [90, 140], r: 26, in: "wald", licht: "#c79bff", frei: 46, wo: WEST },
          // hinter den Bergen: Dornenwald, Bambus, Strand, Heide
          { art: "dorn-baum", zahl: 13, h: [220, 290], r: 30, in: "wald", licht: "#ff7a3a", frei: 150, wo: [5800, 300, 7500, 1500], ohne: [6640, 1080, 400] },
          { art: "dorn-fels", zahl: 9, h: [90, 130], r: 46, in: "wald", licht: "#ff4a2a", frei: 90, wo: [5800, 300, 7500, 1500], ohne: [6640, 1080, 300] },
          { art: "bambus-1", zahl: 34, h: [250, 350], r: 22, in: "wiese", frei: 48, wo: [6280, 1780, 7200, 3900] },
          { art: "bambus-2", zahl: 28, h: [230, 330], r: 20, in: "wiese", frei: 48, wo: [6280, 1780, 7200, 3900] },
          { art: "palme", zahl: 18, h: [260, 340], r: 22, in: "sand", frei: 60, wo: [6700, 1500, 9500, 4300] },
          { art: "muschel", zahl: 20, h: [36, 56], r: 0, in: "sand", frei: 30, wo: [6700, 1500, 9500, 4300] },
          { art: "baum", zahl: 34, h: [235, 300], r: 26, in: "wiese", frei: 74, wo: [5720, 200, 9500, 4300] },
          { art: "tanne", zahl: 22, h: [240, 330], r: 24, in: "wiese", frei: 66, wo: [5720, 200, 9500, 1700] },
        ],
        blumen: 1700, glitzer: 105, hufeisen: 9,
        tiere: [["reh", 13, 128], ["hase", 20, 62], ["igel", 8, 48], ["fuchs", 7, 84], ["eule", 5, 74]],
      };
    },

    grummoria: () => {
      const z = R.zufall(191);
      const haus = (x, y, i) => ({ art: i % 3 === 2 ? "d-turm" : "d-haus", x, y, h: i % 3 === 2 ? 390 : 300, r: 105, ry: 48, finster: 1, licht: i % 3 === 2 ? "#7dff8a" : "#a884ff", hell: ["h-baecker", "h-rosen", "h-feen"][i % 3], id: `haus${i}`, tuer: "dhaus" });
      const p = [[790, 1240], [1110, 1010], [1120, 1880], [1540, 1230], [1950, 950], [1960, 1900]];
      return {
        breit: 3700, hoch: 2500, farben: "grummoria", saat: 23, maske: 2, tuch: 1, dunkel: 0.34,
        weg: [zug(50, 330, 1450, 700, 1460, 1000, 1420, 1350, 1500, 1750, 1420, 2200, 1450, 2700, 1330, 3000, 1290), zug(40, 1000, 1420, 1100, 1120), zug(40, 1750, 1420, 1950, 1060), zug(40, 1750, 1440, 1900, 1700, 1960, 1990), zug(40, 1050, 1440, 1160, 1700, 1120, 1960), kreis(3000, 1330, 190)],
        sand: [], moos: [oval(2420, 1860, 200, 110), oval(700, 1950, 190, 100)],
        wasser: [zug(60, 2400, -60, 2440, 500, 2380, 1000, 2450, 1500, 2400, 2100, 2460, 2560)],
        steg: [zug(76, 2280, 1420, 2580, 1370)],
        wald: [oval(620, 700, 420, 260), oval(1500, 2150, 520, 200), oval(3100, 2050, 380, 240)],
        dinge: [
          { art: "gang", x: 330, y: 1380, h: 330, r: 120, ry: 36, tor: "hof", id: "gang" },
          ...p.map(([x, y], i) => haus(x, y, i)),
          { art: "d-burg", x: 3010, y: 1200, h: 620, r: 290, ry: 70, id: "burg", finster: 1, hell: "h-hof" },
          ...BERGE(z, [[300, 480, 420], [900, 380, 440], [1500, 360, 420], [2100, 330, 440], [2750, 340, 430], [3300, 520, 460], [3560, 1050, 420], [3560, 1700, 420]]),
        ],
        streu: [
          { art: "d-baum", zahl: 46, h: [230, 320], r: 26, in: "wiese", frei: 74, finster: 1, hell: "baum-2" },
          { art: "d-fels", zahl: 22, h: [100, 160], r: 46, in: "wiese", frei: 60 },
          { art: "busch-grau", zahl: 24, h: [80, 110], r: 0, in: "wiese", frei: 44, finster: 1, hell: "farn" },
        ],
        blumen: 240, glitzer: 22, hufeisen: 2, tiere: [],
      };
    },

    /* Das Düsterland hinter dem goldenen Ring: alles ist verwunschen, in der Schattenburg steht der Thron */
    duester: () => {
      const z = R.zufall(311);
      const HELL = ["h-rosen", "h-basteln", "h-baecker", "h-bambus", "h-feen"];
      const haus = (x, y, i) => ({ art: i % 2 ? "d-turm" : "d-haus", x, y, h: i % 2 ? 420 : 330, r: 112, ry: 50, finster: 1, licht: i % 2 ? "#ff6a4a" : "#a884ff", hell: HELL[i % 5], id: `dhaus${i}`, tuer: "dhaus" });
      return {
        breit: 5400, hoch: 3700, farben: "duester", saat: 67, maske: 2, tuch: 1, dunkel: 0.42,
        weg: [zug(50, 440, 2960, 900, 2900, 1350, 2700, 1800, 2760, 2400, 2620, 2900, 2760, 3500, 2620, 4000, 2280, 4120, 1800), zug(40, 1350, 2700, 1300, 2300, 1050, 2000, 1020, 1560), zug(40, 1300, 2300, 1800, 2060, 2080, 1700), zug(40, 2400, 2620, 2500, 2300, 2620, 1760), zug(40, 1800, 2760, 1900, 3050), kreis(4120, 1700, 170), zug(56, 4120, 1800, 4120, 1330)],
        sand: [], moos: [oval(1650, 1300, 210, 120), oval(3450, 3080, 260, 120), oval(4800, 2700, 180, 110)],
        wasser: [oval(4120, 1130, 860, 520), oval(700, 2300, 190, 120), oval(2900, 3300, 240, 110)],
        steg: [oval(4120, 1070, 610, 330), zug(80, 4120, 1300, 4120, 1760)],
        wald: [oval(700, 1200, 380, 330), oval(1900, 900, 520, 260), oval(4700, 3150, 460, 260)],
        dinge: [
          { art: "t-duester", x: 420, y: 2880, h: 340, r: 96, ry: 34, tor: "hof", id: "raus" },
          ...[[900, 2660], [1020, 1420], [2080, 1590], [2620, 1640], [1900, 3180]].map(([x, y], i) => haus(x, y, i)),
          { art: "s-burg", x: 4120, y: 1090, h: 720, r: 330, ry: 74, id: "burg", finster: 1, licht: "#ff4a3a", hell: "h-palast", tuer: "thron" },
          { art: "statue", x: 3800, y: 1850, h: 230, r: 60, ry: 30, finster: 0 }, { art: "statue", x: 4440, y: 1850, h: 230, r: 60, ry: 30, sp: -1 },
          ...KETTE(z, 3180, 330, 2130),
          ...BERGE(z, [[300, 480, 420], [900, 360, 440], [1500, 330, 420], [2200, 340, 440], [4000, 300, 430], [4700, 360, 460], [5180, 900, 420], [5220, 1600, 420], [5200, 2300, 400], [180, 1700, 380]]),
        ],
        streu: [
          { art: "dorn-baum", zahl: 44, h: [230, 330], r: 30, in: "wiese", frei: 82, finster: 1, hell: "baum-1", licht: "#ff7a3a" },
          { art: "d-baum", zahl: 34, h: [230, 320], r: 26, in: "wiese", frei: 74, finster: 1, hell: "laternenbaum" },
          { art: "dorn-fels", zahl: 26, h: [90, 150], r: 46, in: "wiese", frei: 60, finster: 1, hell: "kristall", licht: "#ff4a2a" },
          { art: "busch-grau", zahl: 34, h: [80, 110], r: 0, in: "wiese", frei: 44, finster: 1, hell: "farn" },
        ],
        blumen: 520, glitzer: 40, hufeisen: 3, tiere: [],
      };
    },

    wolken: () => ({
      breit: 2700, hoch: 1900, farben: "wolken", saat: 31,
      weg: [zug(54, 420, 1080, 800, 1000, 1200, 1080, 1700, 900, 2150, 960), zug(48, 1200, 1080, 1250, 1400, 1700, 1500)], sand: [], moos: [kreis(1250, 560, 160), oval(2100, 1420, 210, 130)],
      wasser: [oval(860, 640, 210, 120), oval(1980, 560, 230, 130), oval(800, 1500, 260, 120)], steg: [], wald: [],
      dinge: [
        { art: "t-wolken", x: 420, y: 990, h: 250, r: 70, ry: 26, tor: "hof", id: "raus" },
        { art: "wolkeninsel", x: 2230, y: 880, h: 380, r: 130, ry: 50, still: 1 }, { art: "wolkeninsel", x: 1500, y: 560, h: 300, r: 100, ry: 40, still: 1 },
      ],
      streu: [{ art: "wolke", zahl: 34, h: [80, 170], r: 40, in: "wiese", frei: 66 }, { art: "sternbaum", zahl: 12, h: [220, 280], r: 22, in: "wiese", licht: "#ffe6a0", frei: 70 }],
      blumen: 160, glitzer: 46, hufeisen: 1, tiere: [],
    }),

    eis: () => ({
      breit: 2700, hoch: 1900, farben: "eis", saat: 41, dunkel: 0.42, tuch: 1,
      weg: [zug(52, 420, 1080, 800, 1150, 1250, 1000, 1700, 1120, 2200, 960), zug(46, 1250, 1000, 1300, 640)], sand: [], moos: [oval(1900, 640, 220, 120)],
      wasser: [oval(1000, 1500, 300, 130), oval(1750, 1440, 260, 130), oval(800, 640, 230, 110)], steg: [], wald: [],
      dinge: [
        { art: "t-eis", x: 420, y: 990, h: 250, r: 70, ry: 26, tor: "hof", id: "raus" },
        { art: "schneemann", x: 1290, y: 560, h: 190, r: 40 }, { art: "schneemann", x: 2010, y: 1080, h: 170, r: 38 }, { art: "schneemann", x: 1420, y: 1240, h: 160, r: 38 },
      ],
      streu: [{ art: "eiskristall", zahl: 40, h: [90, 210], r: 40, in: "wiese", licht: "#9fe6ff", frei: 66 }, { art: "tanne", fest: "tanne-4", zahl: 16, h: [220, 300], r: 24, in: "wiese", frei: 66 }, { art: "kristall", zahl: 14, h: [90, 130], r: 26, in: "wiese", licht: "#c79bff", frei: 50 }],
      blumen: 0, glitzer: 46, hufeisen: 1, tiere: [],
    }),

    grau: () => ({
      breit: 2700, hoch: 1900, farben: "grau", saat: 53, maske: 1,
      weg: [zug(52, 420, 1080, 860, 980, 1300, 1120, 1750, 960, 2250, 1060), zug(46, 1300, 1120, 1330, 1480)], sand: [], moos: [oval(1900, 1420, 230, 120)],
      wasser: [oval(900, 560, 240, 120), oval(1900, 560, 260, 130)], steg: [], wald: [oval(760, 1480, 330, 170)],
      dinge: [
        { art: "t-grau", x: 420, y: 990, h: 250, r: 70, ry: 26, tor: "hof", id: "raus" },
        { art: "hase-stein", x: 960, y: 1160, h: 80, r: 34, stein: "hase" }, { art: "hase-stein", x: 1560, y: 860, h: 80, r: 34, stein: "hase" }, { art: "hase-stein", x: 2080, y: 1230, h: 80, r: 34, stein: "hase" },
        { art: "hase-stein", x: 1350, y: 600, h: 80, r: 34, stein: "hase" }, { art: "hase-stein", x: 1650, y: 1560, h: 80, r: 34, stein: "hase" },
      ],
      streu: [{ art: "baum", fest: "baum-1", zahl: 24, h: [230, 290], r: 26, in: "wiese", frei: 74, farblos: 1 }, { art: "busch-grau", zahl: 26, h: [80, 110], r: 0, in: "wiese", frei: 50, farblos: 1, hell: "farn" }, { art: "tanne", fest: "tanne-2", zahl: 12, h: [230, 290], r: 24, in: "wiese", frei: 70, farblos: 1 }],
      blumen: 300, glitzer: 30, hufeisen: 1, tiere: [],
    }),
  };

  const NAMEN = { fruehling: 1, sommer: 2, herbst: 3, winter: 4 };

  /* ---------------------------------------------------------------- *
   *  Aus der Beschreibung wird ein Land
   * ---------------------------------------------------------------- */
  const fertig = {};
  function baue(id) {
    if (fertig[id]) return fertig[id];
    const l = LAENDER[id]();
    const tb = Math.ceil(l.breit / T);
    const th = Math.ceil(l.hoch / T);
    const N = tb * th;
    const rau = rauschen(l.saat);
    const ebene = (formen, glatt = 34) => {
      const a = new Float32Array(N).fill(400);
      for (const f of formen) {
        const [x0, y0, x1, y1] = f.k;
        const i0 = Math.max(0, Math.floor((x0 - 100) / T)), i1 = Math.min(tb - 1, Math.ceil((x1 + 100) / T));
        const j0 = Math.max(0, Math.floor((y0 - 100) / T)), j1 = Math.min(th - 1, Math.ceil((y1 + 100) / T));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const o = j * tb + i;
          const d = f.d((i + 0.5) * T, (j + 0.5) * T);
          const e = a[o];
          const h = Math.max(glatt - Math.abs(d - e), 0) / glatt;
          a[o] = Math.min(d, e) - h * h * glatt * 0.25;
        }
      }
      return a;
    };
    const weg = ebene(l.weg);
    const sand = ebene(l.sand);
    if (l.gras) { const g = ebene(l.gras); for (let o = 0; o < N; o++) sand[o] = Math.max(sand[o], -g[o]); }
    const wasser = ebene(l.wasser, 60);
    const steg = ebene(l.steg || []);
    const wald = ebene(l.wald, 80);
    const moos = ebene(l.moos);
    const s1 = new Uint8Array(N * 4);
    const s2 = new Uint8Array(N * 4);
    const w8 = (d) => Math.max(0, Math.min(255, Math.round((0.5 - d / 128) * 255)));
    for (let j = 0; j < th; j++) for (let i = 0; i < tb; i++) {
      const o = j * tb + i;
      const x = (i + 0.5) * T, y = (j + 0.5) * T;
      const n1 = (rau(x / 150, y / 150) - 0.5) * 44;
      const n2 = (rau(x / 90 + 30, y / 90 + 8) - 0.5) * 20;
      const n3 = (rau(x / 210 + 11, y / 210 + 40) - 0.5) * 110;
      s1[o * 4] = w8(weg[o] + n2);
      s1[o * 4 + 1] = w8(Math.max(wasser[o] + n1 * 0.7, -(steg[o] + n2) - 6));
      s1[o * 4 + 2] = w8(sand[o] + n2 * 0.35);
      s1[o * 4 + 3] = w8(wald[o] + n3);
      const rand = kastenRand(x, y, l.breit, l.hoch);
      s2[o * 4] = w8(rand + n1 * 0.5);
      s2[o * 4 + 1] = w8((0.5 - rau(x / 430 + 3, y / 430 + 17)) * 300);
      s2[o * 4 + 2] = w8(moos[o] + n1);
      s2[o * 4 + 3] = 255;
    }
    const land = { id, breit: l.breit, hoch: l.hoch, tb, th, s1, s2, farben: FARBEN[l.farben], jahreszeiten: Boolean(l.jahreszeiten), art: l, dunkel: l.dunkel || 0, tuch: l.tuch || 0 };
    /* Lage in Einheiten an einem Ort: positiv = innen. e: 0 Weg, 1 Wasser, 2 Sand, 3 Wald; 4 Land, 6 Moos */
    land.lage = (e, x, y) => {
      const a = e < 4 ? s1 : s2;
      const k = e % 4;
      const u = Math.max(0, Math.min(tb - 1.001, x / T - 0.5)), v = Math.max(0, Math.min(th - 1.001, y / T - 0.5));
      const i = Math.floor(u), j = Math.floor(v), fx = u - i, fy = v - j;
      const o = (j * tb + i) * 4 + k;
      const p = (a[o] * (1 - fx) + a[o + 4] * fx) * (1 - fy) + (a[o + tb * 4] * (1 - fx) + a[o + tb * 4 + 4] * fx) * fy;
      return (p / 255 - 0.5) * 128;
    };
    if (l.maske) {
      const mb = Math.ceil(l.breit / 24), mh = Math.ceil(l.hoch / 24);
      const m = { b: mb, h: mh, d: new Uint8Array(mb * mh * 4) };
      land.maske = m;
      land.maskeArt = l.maske;
      land.frei = (x, y) => { const i = Math.max(0, Math.min(mb - 1, Math.round(x / 24 - 0.5))), j = Math.max(0, Math.min(mh - 1, Math.round(y / 24 - 0.5))); return m.d[(j * mb + i) * 4] / 255; };
      land.befreie = (x, y, r) => { // Farbe kommt zurück, mit weichem Rand; meldet, ob sich etwas geändert hat
        let neu = false;
        for (let j = Math.max(0, Math.floor((y - r) / 24)); j <= Math.min(mh - 1, Math.ceil((y + r) / 24)); j++) for (let i = Math.max(0, Math.floor((x - r) / 24)); i <= Math.min(mb - 1, Math.ceil((x + r) / 24)); i++) {
          const d = Math.hypot((i + 0.5) * 24 - x, (j + 0.5) * 24 - y);
          const v = Math.round(255 * Math.max(0, Math.min(1, (r - d) / 110)));
          const o = (j * mb + i) * 4;
          if (v > m.d[o]) { m.d[o] = v; neu = true; }
        }
        return neu;
      };
      land.anteil = () => { let s = 0; for (let i = 0; i < m.d.length; i += 4) s += m.d[i]; return s / (m.d.length / 4) / 255; };
    } else land.frei = () => 1;

    /* ---- Dinge verteilen ---- */
    const z = R.zufall(l.saat * 7 + 1);
    const dinge = [];
    const gitter = new Map();
    const GK = 200;
    const merke = (d) => { const k = `${Math.floor(d.x / GK)},${Math.floor(d.y / GK)}`; if (!gitter.has(k)) gitter.set(k, []); gitter.get(k).push(d); };
    const nah = (x, y, r) => {
      const n = Math.ceil((r + 160) / GK);
      const a = Math.floor(x / GK), b = Math.floor(y / GK);
      for (let j = b - n; j <= b + n; j++) for (let i = a - n; i <= a + n; i++) for (const d of gitter.get(`${i},${j}`) || []) {
        if (Math.hypot(d.x - x, (d.y - y) * 1.3) < r + (d.r || 0) + (d.tuer || d.finster && d.r > 80 ? 60 : 0)) return true;
      }
      return false;
    };
    const setze = (d) => { const o = { h: 100, r: 0, ry: 0, auf: 0, va: 0, wackel: 0, phase: z() * 6.28, sp: 1, ...d }; if (!o.ry) o.ry = o.r * 0.7; dinge.push(o); merke(o); return o; };
    l.dinge.forEach(setze);
    const ruhig = [ORTE.start, ...(id === "hof" ? Object.values(ORTE) : [])];
    for (const s of l.streu) {
      let da = 0;
      const [x0, y0, x1, y1] = s.wo || [0, 0, l.breit, l.hoch];
      const amStrand = s.in === "sand";
      for (let v = 0; v < s.zahl * 30 && da < s.zahl; v++) {
        const x = Math.max(130, x0) + z() * (Math.min(l.breit - 130, x1) - Math.max(130, x0)), y = Math.max(190, y0) + z() * (Math.min(l.hoch - 90, y1) - Math.max(190, y0));
        const wa = land.lage(3, x, y);
        if (s.in === "wald" ? wa < 26 : wa > -20) continue;
        if (amStrand) { if ((l.bruecken || []).some(([a, b, c]) => x > a - 130 && x < c + 130 && Math.abs(y - b) < 170) || land.lage(2, x, y) < 14 || land.lage(1, x, y) > -18 || land.lage(0, x, y) > -34 || land.lage(4, x, y) < 50 || nah(x, y, s.frei)) continue; } else if (land.lage(0, x, y) > -34 || land.lage(1, x, y) > -30 || land.lage(2, x, y) > -46 || (s.h[0] > 200 && (land.lage(2, x, y - 120) > -20 || land.lage(0, x, y - 90) > -16 || land.lage(1, x, y - 60) > -20)) || land.lage(4, x, y) < 50 || nah(x, y, s.frei)) continue;
        if (ruhig.some((o) => Math.hypot(o.x - x, o.y - y) < 130)) continue;
        if (id === "hof" && x > 5600 && TOEGGELORTE.some(([a, b]) => Math.abs(x - a) < 190 && y > b - 60 && y < b + 330)) continue;
        if (s.ohne && Math.hypot(s.ohne[0] - x, (s.ohne[1] - y) * 1.4) < s.ohne[2]) continue; // Lichtung
        if (id === "hof" && x > 700 && x < 2200 && y > 2560 && y < 3440 && ((x - 1450) / 660) ** 2 + ((y - 3000) / 340) ** 2 < 1 && z() < 0.6) continue;
        const h = s.h[0] + z() * (s.h[1] - s.h[0]);
        setze({ art: s.fest || s.art, x, y, h, r: s.r, sp: z() < 0.5 ? -1 : 1, licht: s.licht, finster: s.finster, farblos: s.farblos, hell: s.hell, jahr: !s.fest && (s.art === "baum" || s.art === "tanne"), baum: /baum|tanne|bambus|palme/.test(s.art) && !/fest/.test(s.art) });
        da += 1;
      }
    }
    if (id === "hof") { // Zaun um den Reitplatz, Lücke links und rechts unten
      for (let i = 0; i < 9; i++) setze({ art: "zaun", x: 1500 + (i - 4) * 118, y: 1752, h: 74, r: 30, ry: 12, still: 1 });
      for (const x of [1050, 1168, 1286, 1714, 1832, 1950]) setze({ art: "zaun", x, y: 2292, h: 74, r: 30, ry: 12, still: 1 });
    }
    dinge.forEach((d, i) => { d.nr = i; });
    land.berge = dinge.some((d) => d.berg);
    land.dinge = dinge;
    land.nah = nah;
    land.umgebung = (x, y, r, tu) => {
      for (let j = Math.floor((y - r) / GK); j <= Math.floor((y + r) / GK); j++) for (let i = Math.floor((x - r) / GK); i <= Math.floor((x + r) / GK); i++) { const g = gitter.get(`${i},${j}`); if (g) for (const d of g) if (!d.weg) tu(d); }
    };
    land.versetze = (d, x, y) => { const g = gitter.get(`${Math.floor(d.x / GK)},${Math.floor(d.y / GK)}`); if (g) g.splice(g.indexOf(d), 1); d.x = x; d.y = y; merke(d); };

    /* Kleines am Boden: Gras, Blumen, Steine – ohne Kollision */
    const klein = [];
    for (let v = 0; v < l.blumen * 2.4; v++) {
      const x = z() * l.breit, y = z() * l.hoch;
      if (land.lage(0, x, y) > -14 || land.lage(1, x, y) > -14 || land.lage(2, x, y) > -14 || land.lage(4, x, y) < 24) continue;
      const wa = land.lage(3, x, y) > 0;
      const w = z();
      klein.push(w < 0.5 ? { f: "~gras", x, y, h: 30 + z() * 24, c: wa ? 1 : 0, i: Math.floor(z() * 3) } : w < 0.93 ? { f: z() < 0.5 ? "~bluete" : "~margrite", x, y, h: 16 + z() * 14, c: wa ? 3 : 2, i: Math.floor(z() * 5), d: z() * 6 } : { f: "~stein", x, y, h: 18 + z() * 16, c: 4, i: 0 });
    }
    for (const w of l.wasser) { // Seerosen am Ufer
      if (id !== "hof" || !w.k) continue;
      for (let v = 0; v < 60; v++) { const x = w.k[0] + z() * (w.k[2] - w.k[0]), y = w.k[1] + z() * (w.k[3] - w.k[1]); const d = land.lage(1, x, y); if (d > 22 && d < 44) klein.push({ f: "seerose", x, y, h: 26 + z() * 18, c: 5, i: 0 }); }
    }
    klein.sort((a, b) => a.y - b.y);
    land.klein = klein;

    /* freie Plätze für Glitzer, Tiere, Hufeisen */
    land.platz = (test, zufall = Math.random) => {
      for (let v = 0; v < 200; v++) {
        const x = 170 + zufall() * (l.breit - 340), y = 230 + zufall() * (l.hoch - 400);
        if (land.lage(1, x, y) > -26 || land.lage(4, x, y) < 60 || nah(x, y, 34)) continue;
        if (test && !test(x, y)) continue;
        return { x, y };
      }
      return { x: l.breit / 2, y: l.hoch / 2 };
    };
    if (id !== "grau") fertig[id] = land;
    return land;
  }
  const kastenRand = (x, y, b, h) => { const p = Math.abs(x - b / 2) - b / 2 + 40 + 260, q = Math.abs(y - h / 2) - h / 2 + 40 + 260; return Math.hypot(Math.max(p, 0), Math.max(q, 0)) + Math.min(Math.max(p, q), 0) - 260; };

  Object.assign(R, { baueLand: baue, ORTE, FARBEN, JAHRESZEIT: NAMEN, rennbahn: { x: 1450, y: 3000, rx: 760, ry: 430 } });
})();
