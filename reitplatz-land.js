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
    gras: reihe("#3f7f3a #4e9443 #62aa4e #a9cf74 #7fae52 #c7e08e #2f6b38 #3a7a3f #a6e0dc #6fc7d2 #4aa9c6 #7fb84a"),
    himmel: reihe("#f0e2f6 #faeef8 #ffffff #ffe3f0 #f3cbe0 #fff1f8 #d9c9f1 #e6dbf7 #d8eefd #a9d6f8 #7dbbf2 #e2f3ff"),
    duester: reihe("#58ab8c #6cbf9c #8bd3b1 #f4d3e2 #d49dbb #f8e2ec #7560ae #8a74c4 #aeeaf0 #63c9e2 #3d95d0 #c59de2"),
  };

  /* ---------------------------------------------------------------- *
   *  Bösewichtländer: Hinter dem steinernen Tor kommt immer noch eines.
   *  Jedes hat zwei Gesichter – so böse sieht es aus, so schön wird es,
   *  sobald es befreit ist. Die Nummer bestimmt Art, Weg und Aufgabe.
   * ---------------------------------------------------------------- */
  const BOESE = [
    { // Dornen
      boese: "#3a2f45 #45384f #52435a #7d6473 #574552 #8a7480 #2c2438 #352b42 #6b3f5e #512a4a #3a1c38 #5a3a4a", gut: "#8fd07a #a5dc8c #bde9a2 #ffe0ea #f0b3c8 #fff0f4 #5fae8c #73c09c #bfeaf2 #83cfe6 #57aed6 #ffb3cf", gras: "#4d3f58",
      streu: [["dorn-baum", 44, 230, 330, 30, 82, "baum-1", "#ff7a3a"], ["d-baum", 20, 230, 320, 26, 74, "baum-2"], ["dorn-fels", 20, 90, 150, 46, 60, "kristall", "#ff4a2a"]], feinde: ["kobold", "ritter", "ork", "kobold"],
    },
    { // Giftsumpf
      boese: "#3b4a33 #47583a #556844 #77744f #565539 #8c8a5e #2b3a33 #33453b #c4ef62 #93d63c #5f9f28 #6a3f7a", gut: "#7fc760 #96d574 #b0e28c #f6e2b0 #dcc084 #fbeec4 #3f9e88 #52b09a #b5f0e0 #78d8cc #48b4b8 #c9a2ea", gras: "#5d7046",
      streu: [["giftpilz", 46, 110, 240, 34, 66, "pilz-blau", "#9dff5a"], ["d-baum", 26, 230, 320, 26, 74, "baum-4"], ["busch-grau", 26, 80, 110, 0, 44, "farn"]], feinde: ["gommeli", "kobold", "gommeli", "ork"],
    },
    { // Feuerberge
      boese: "#3a2a28 #473230 #553b36 #80604c #5c4138 #8f6a50 #2c1f20 #382728 #ffc24a #ff8a22 #e04a12 #7a2f1c", gut: "#e8b04a #f2c264 #f9d584 #fff0c8 #e8c890 #fff4d6 #b4684a #c67c5c #aef0f4 #6cd4e8 #3fb0dc #ff9e6a", gras: "#5c3f38",
      streu: [["vulkan", 26, 150, 250, 74, 84, "i-brunnen", "#ff7a22"], ["d-fels", 26, 90, 150, 46, 56, "pilz-gelb"], ["d-baum", 22, 220, 300, 26, 74, "baum-3"]], feinde: ["oger", "ork", "kobold", "ork"],
    },
    { // Eisnacht
      boese: "#4a5f86 #587099 #6a84ac #93a9c9 #6a82a8 #a9bcd6 #33466e #3d527d #a8dcf5 #6fb6e0 #3f86bd #7f95c4", gut: "#cfe8f6 #dff1fa #f0f9fd #ffe6f0 #eebfd2 #fff2f6 #8fc4e6 #a4d2ee #c4f4f8 #86dcee #54bce0 #d9c8f6", gras: "#7f97c0",
      streu: [["eiskristall", 40, 100, 220, 40, 66, "kristall", "#9fe6ff"], ["d-baum", 26, 240, 320, 24, 70, "tanne-4"], ["d-kristall", 14, 110, 180, 40, 66, "schneemann", "#e05aff"]], feinde: ["ritter", "reiter", "ritter", "kobold"],
    },
    { // Spuknacht
      boese: "#20403f #29504d #33605b #5a8078 #3b5c57 #6d928a #172f33 #1e3a3e #6adcc4 #3fb0a4 #268080 #3f5a3a", gut: "#7ccf8a #94dc9e #b0e9b6 #f4dcf6 #d6b0e0 #fbeefc #4a9ab0 #5eacc0 #bcf4e8 #7ce2d2 #46bebe #ffc0d8", gras: "#3a6a62",
      streu: [["d-baum", 48, 230, 330, 26, 74, "sternbaum"], ["giftpilz", 20, 80, 130, 24, 50, "pilz-gelb", "#7dffe0"], ["busch-grau", 34, 80, 110, 0, 44, "farn"]], feinde: ["flieger", "kobold", "ritter", "flieger"],
    },
    { // Dunkle Kristalle
      boese: "#35284d #41325c #4f3d6d #765f92 #523f6b #86709f #261c3c #302449 #e07ae8 #b04cc8 #742690 #5a3f8a", gut: "#b48ae0 #c4a0ea #d6b8f4 #ffe3f4 #eab8d8 #fff0fa #7a5cc0 #8e70d0 #c8f0ff #8cd2f8 #5eacec #ff9ede", gras: "#5a4678",
      streu: [["d-kristall", 44, 120, 250, 44, 74, "kristall", "#ff4ae0"], ["dorn-fels", 20, 90, 140, 44, 60, "pilz-blau", "#ff4a8a"], ["d-baum", 18, 230, 310, 26, 74, "laternenbaum"]], feinde: ["ritter", "troll", "kobold", "ritter"],
    },
    { // Steinwüste
      boese: "#8a6a44 #9a7850 #ab885c #cdaa7a #8f6f48 #d6b480 #6a4c34 #785840 #6fb0a8 #4a8d8c #2f6a70 #7a4a3a", gut: "#a8d46c #bce082 #d0ec9e #fbe3ae #e6c27c #fff0c8 #56b084 #6cc096 #b2f2ec #6edcdc #38b6cc #ffc766", gras: "#a8824f",
      streu: [["d-fels", 40, 100, 190, 48, 62, "ufer-stein"], ["dorn-baum", 26, 220, 300, 28, 80, "palme", "#ff7a3a"], ["dorn-fels", 18, 90, 140, 44, 60, "sandburg", "#ff6a2a"]], feinde: ["kobold", "oger", "kobold", "reiter"],
    },
    { // Gewitter
      boese: "#333d52 #3e495f #4a566d #6e7a92 #4b566b #7d889e #262f42 #2f394d #7a8fc0 #5468a0 #37487c #4d4470", gut: "#79c9a0 #90d7b2 #aae5c6 #fff2c2 #ead08c #fff8da #5a86d0 #6e9ade #c4e8ff #86c4fa #5a9cec #ffe07a", gras: "#525f7a", blitze: 1,
      streu: [["d-baum", 38, 230, 330, 26, 74, "laternenbaum"], ["d-fels", 26, 100, 170, 46, 60, "wolke"], ["d-kristall", 14, 110, 180, 40, 66, "kristall", "#7aa0ff"]], feinde: ["reiter", "flieger", "ork", "ritter"],
    },
  ];
  BOESE.forEach((t, i) => { FARBEN[`boese-${i}`] = reihe(t.boese); FARBEN[`boese-${i}-gut`] = reihe(t.gut); });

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
    versteck: { x: 1000, y: 880 }, // das Bösewichthaus und das nette Haus: dazwischen schleicht der Ninja
    nett: { x: 2330, y: 880 },
    steintor: { x: 2150, y: 3800 },
    altestor: { x: 4800, y: 3420 },
    altestor2: { x: 5930, y: 3070 },
    vorTor1: { x: 2150, y: 3950 }, vorTor2: { x: 2150, y: 4090 }, vorTor3: { x: 4800, y: 3560 }, vorTor4: { x: 4800, y: 3700 }, vorTor5: { x: 5930, y: 3200 }, vorTor6: { x: 5930, y: 3330 }, wiese1: { x: 330, y: 1960 }, wiese2: { x: 330, y: 1820 }, wiese3: { x: 180, y: 1950 }, // hier steht kein Baum im Weg
    bauernhof: { x: 330, y: 1560 },
    scheune: { x: 226, y: 1130 }, hof1: { x: 330, y: 2230 }, hof2: { x: 300, y: 2450 }, hof3: { x: 280, y: 2640 }, hof4: { x: 400, y: 2860 }, hof5: { x: 200, y: 2960 }, hof6: { x: 430, y: 3050 }, weide: { x: 340, y: 3160 }, hof7: { x: 520, y: 2700 }, hof8: { x: 200, y: 3310 }, hof9: { x: 470, y: 3310 },
    beet: { x: 350, y: 1740 },
    berge: { x: 5830, y: 1960 }, // gleich hinter der Bergkette
    bambus: { x: 6790, y: 2560 },
    bruecke: { x: 7050, y: 2700 },
    palast: { x: 8650, y: 2800 },
    dornen: { x: 6640, y: 1040 },
    heide: { x: 8380, y: 900 },
    wild2: { x: 7750, y: 760 },
    tiger: { x: 6560, y: 3260 },
    schule: { x: 3700, y: 2340 }, plakat: { x: 1835, y: 1500 }, show: { x: 1150, y: 4060 }, himmelstor: { x: 1600, y: 4130 }, halt1: { x: 3010, y: 2270 }, grastor: { x: 4100, y: 3980 },
    // hinter den neuen Bergen: die Grasinsel, und hinter den nächsten Bergen die Häuserinsel
    grasinsel: { x: 11400, y: 2420 }, halt2: { x: 11720, y: 2420 }, hausinsel: { x: 14450, y: 2160 }, halt3: { x: 14560, y: 2900 }, kino: { x: 14470, y: 1840 }, internet: { x: 14960, y: 1880 },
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
        // Schleichweg vom Bösewichthaus zum netten Haus, Bauernhof, steinernes und altes Tor
        zug(38, 560, 1020, 800, 960, 1000, 880, 1180, 690, 1480, 640, 1780, 690, 2040, 840, 2330, 880), zug(38, 2330, 880, 2300, 1120, 2300, 1440),
        zug(36, 660, 1500, 500, 1540, 330, 1560), zug(34, 560, 1180, 400, 1130, 226, 1116), zug(34, 330, 1560, 300, 1860, 330, 2120, 360, 2420, 480, 2720, 400, 2960, 330, 3180), zug(38, 2560, 2650, 2490, 3050, 2420, 3450, 2390, 3760, 2150, 3850), kreis(2150, 3850, 90), zug(38, 4500, 2850, 4600, 3120, 4610, 3400, 4800, 3470), kreis(4800, 3470, 80), zug(34, 6060, 2900, 6090, 3060, 5930, 3120), kreis(5930, 3120, 74),
        // hinter den Bergen
        zug(46, 5700, 1960, 6000, 1930, 6350, 2060, 6640, 2330, 6790, 2560, 7040, 2690),
        zug(42, 6000, 1930, 6130, 2400, 6060, 2900, 6240, 3300, 6560, 3270), zug(38, 6240, 3300, 6300, 3560),
        zug(40, 6350, 2060, 6520, 1600, 6640, 1060), zug(40, 6640, 1060, 7150, 1120, 7750, 860, 8380, 880, 8900, 940),
        zug(38, 8650, 2790, 8420, 2850),
        // Schulhaus, Bushaltestelle, Bühne und Himmelstor, Grastor
        zug(40, 3700, 2350, 3690, 2440, 3680, 2530), kreis(3700, 2350, 70), zug(38, 2700, 2070, 2790, 2170, 2900, 2240, 3040, 2250), kreis(3010, 2240, 90),
        zug(42, 1430, 3470, 1390, 3700, 1250, 3900, 1150, 4060), oval(1150, 4070, 260, 80), zug(38, 1300, 4080, 1460, 4130, 1600, 4140), zug(36, 4700, 3480, 4430, 3640, 4180, 3820, 4100, 3990), kreis(4100, 3990, 70),
        zug(40, 11130, 2400, 11400, 2430, 11730, 2430),
        zug(46, 13500, 2010, 13980, 1940, 14470, 1900, 14960, 1930, 15380, 2040), zug(46, 14470, 1900, 14480, 2200, 14470, 2520, 14540, 2880), zug(40, 13780, 2470, 14130, 2540, 14470, 2520, 14800, 2540, 15150, 2470), zug(40, 14080, 2890, 14300, 2900, 14560, 2900, 14960, 2910), kreis(14470, 2190, 150),
      ];
      const steg = [zug(215, 10150, -120, 10120, 1100, 10170, 2300, 10130, 3400, 10150, 4520), zug(215, 12760, -120, 12790, 1100, 12740, 2300, 12780, 3400, 12760, 4520), zug(64, 3130, 1590, 3420, 1590), zug(60, 3130, 2390, 3480, 2470), zug(58, 3195, 2760, 3200, 3200), zug(58, 6960, 2690, 7760, 2730)];
      return {
        breit: 16000, hoch: 4400, farben: "sommer", jahreszeiten: true, saat: 5,
        weg: [...weg, ringbahn(1450, 3000, 760, 430, 74), kreis(1450, 1420, 120), kreis(2300, 2050, 170), kreis(4430, 1640, 90), oval(3200, 3330, 200, 130), kreis(6790, 2560, 110), kreis(8380, 880, 120), kreis(8650, 2800, 110)],
        sand: [kasten(1500, 2010, 520, 250, 120), oval(8620, 2900, 1580, 1270), oval(8900, 3900, 1500, 620), zug(95, 9640, -100, 9660, 900, 9700, 1900), oval(11400, 2250, 660, 490), oval(14450, 2300, 1290, 870)],
        gras: [oval(8650, 2720, 330, 205), zug(280, 10150, -120, 10120, 1100, 10170, 2300, 10130, 3400, 10150, 4520), zug(280, 12760, -120, 12790, 1100, 12740, 2300, 12780, 3400, 12760, 4520), oval(11400, 2250, 560, 390), oval(14450, 2300, 1180, 760)], // auf der Insel wächst Gras aus dem Sand
        bruecken: [[6990, 2688, 7780, 2732, 118]],
        wasser: [zug(74, 3240, -80, 3330, 500, 3220, 980, 3290, 1500, 3270, 1980, 3340, 2440, 3240, 2800), oval(3200, 3330, 560, 420), oval(4430, 1370, 330, 215), oval(700, 2500, 200, 130), oval(8700, 2900, 1450, 1130), oval(9100, 3900, 1500, 520), oval(6420, 3760, 190, 112), oval(9100, 1290, 230, 120), kasten(12960, 2200, 3200, 2700, 200)], // und dann das grosse Meer
        steg: [...steg, oval(3200, 3330, 330, 230), oval(8650, 2740, 450, 310), oval(11400, 2250, 650, 480), oval(14450, 2300, 1280, 860)],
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
          { art: "kuh", x: 1090, y: 2700, h: 135, r: 50, tier: 1, milch: 1 }, { art: "kuh", x: 1400, y: 2990, h: 135, r: 50, tier: 1, milch: 1 },
          { art: "h-bank", x: 2700, y: 1960, h: 370, r: 160, ry: 55, tuer: "bank" },
          { art: "h-basteln", x: 2560, y: 2550, h: 380, r: 150, ry: 52, tuer: "basteln" },
          { art: "t-pokal", x: 640, y: 2120, h: 300, r: 74, ry: 28, tor: "duester", id: "ring" },
          { art: "krippe", x: 565, y: 1595, h: 118, r: 58, ry: 30, id: "krippe" },
          // Bauernhof gleich neben dem Stall: Haus, Nester, Eierkorb, Kühe; die Milchkannen füllt erst die Kuh
          { art: "h-bauer", x: 330, y: 1480, h: 350, r: 150, ry: 52, id: "bauer", tuer: "bauer" }, { art: "eierkorb", x: 505, y: 1500, h: 84, r: 30, ry: 18, id: "korb" },
          ...[[150, 1590], [205, 1655], [140, 1720]].map(([x, y], i) => ({ art: "nest", x, y, h: 46, r: 0, id: `nest${i}` })), ...[[150, 1592], [205, 1657], [140, 1722]].map(([x, y], i) => ({ art: "ei", x, y, h: 46, r: 0, heb: 1, ei: i })),
          { art: "kuh", x: 480, y: 1930, h: 135, r: 50, tier: 1, milch: 1 }, { art: "kuh", x: 170, y: 1880, h: 135, r: 50, tier: 1, milch: 1, sp: -1 },
          ...[0, 1, 2].map((i) => ({ art: "milchkanne", x: 380 + i * 30, y: 1900, h: 84, r: 0, heb: 1, kanne: i })),
          // Der grosse Bauernhof: hinter dem Haus die rote Scheune, unten Felder, Obst und die Weide
          { art: "scheune", x: 226, y: 1030, h: 400, r: 190, ry: 56, id: "scheune", tuer: "rossstall" }, { art: "brunnen", x: 590, y: 1330, h: 170, r: 52, ry: 28 }, { art: "karren", x: 520, y: 2060, h: 118, r: 52, ry: 24 },
          { art: "traktor", x: 200, y: 2330, h: 190, r: 92, ry: 34, id: "traktor" }, { art: "trog", x: 210, y: 3080, h: 92, r: 62, ry: 24, id: "trog" }, { art: "apfelbaum", x: 540, y: 2860, h: 300, r: 30, ry: 20, id: "apfelbaum" }, { art: "vogelscheuche", x: 285, y: 2700, h: 190, r: 22, still: 1 },
          ...[[120, 2560], [235, 2590], [120, 2690], [170, 2810]].map(([x, y]) => ({ art: "mais", x, y, h: 148, r: 40, ry: 18 })), ...[[400, 2560], [405, 2690], [345, 2810]].map(([x, y]) => ({ art: "sonnenblumen", x, y, h: 150, r: 40, ry: 18 })),
          ...[[110, 2170], [560, 3120], [120, 3230]].map(([x, y]) => ({ art: "strohballen", x, y, h: 100, r: 46, ry: 24 })), ...[[500, 2920], [590, 2930], [545, 2960]].map(([x, y]) => ({ art: "e-apfel", x, y, h: 60, r: 0, heb: 1, futter: 1 })), { art: "ballen", x: 430, y: 2260, h: 80, r: 44, heb: 1 },
          // Schleichweg des Ninjas, das steinerne Tor mit dem bösen Baum, zwei alte Tore
          { art: "h-versteck", x: 1000, y: 800, h: 360, r: 145, ry: 50, id: "versteck", tuer: "versteck", licht: "#8dff6a" }, { art: "h-nett", x: 2330, y: 800, h: 360, r: 150, ry: 50, id: "nett", tuer: "nett", licht: "#ffb0c8" },
          { art: "steintor", x: 2150, y: 3720, h: 400, r: 130, ry: 44, tor: "boese", id: "steintor", licht: "#ff8a2a" },
          { art: "altes-tor", x: 4800, y: 3350, h: 290, r: 120, ry: 34, tor: "haus", id: "altestor", licht: "#ffd98a" }, { art: "altes-tor", x: 5930, y: 3000, h: 290, r: 120, ry: 34, tor: "haus", id: "altestor2", licht: "#ffd98a" },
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
          // Schule, Plakat und Bühne, der Bus, das Grastor und das Tor über die Wolken
          { art: "h-schule", x: 3700, y: 2260, h: 440, r: 165, ry: 56, tuer: "schule", id: "schule" },
          { art: "plakat", x: 1835, y: 1420, h: 250, r: 60, ry: 20, id: "plakat" }, { art: "plakat", x: 760, y: 3980, h: 250, r: 60, ry: 20, id: "plakat2" },
          { art: "h-buehne", x: 1150, y: 3950, h: 430, r: 205, ry: 60, tuer: "show", id: "buehne" },
          { art: "t-himmel", x: 1600, y: 4040, h: 300, r: 104, ry: 34, tor: "himmel", id: "himmelstor", licht: "#ffe6f4" }, { art: "t-gras", x: 4100, y: 3900, h: 290, r: 104, ry: 34, tor: "gras", id: "grastor" },
          { art: "h-halt", x: 2890, y: 2040, h: 250, r: 110, ry: 34, id: "halt1" }, { art: "bus", x: 3010, y: 2200, h: 215, r: 130, ry: 30, tuer: "bus", id: "bus1", halt: "halt1" },
          // hinter den neuen Bergen
          ...KETTE(z, 10150, 130, 4330), ...KETTE(z, 12770, 130, 4330),
          { art: "t-gras", x: 11130, y: 2300, h: 290, r: 104, ry: 34, tor: "gras", id: "grastor2" }, { art: "ballon", x: 11420, y: 2060, h: 380, r: 40, ry: 24, still: 1, id: "ballon" },
          { art: "h-halt", x: 11590, y: 2290, h: 250, r: 110, ry: 34, id: "halt2" }, { art: "bus", x: 11810, y: 2400, h: 215, r: 130, ry: 30, tuer: "bus", id: "bus2", halt: "halt2" },
          { art: "palme", x: 11000, y: 2010, h: 300, r: 22, baum: 1 }, { art: "palme", x: 11850, y: 2060, h: 320, r: 22, baum: 1 }, { art: "palme", x: 11270, y: 2620, h: 290, r: 22, baum: 1 }, { art: "palme", x: 11660, y: 2600, h: 300, r: 22, baum: 1 }, { art: "sandburg", x: 11480, y: 2640, h: 120, r: 44 }, { art: "glitzersack", x: 11250, y: 2140, h: 78, r: 0, heb: 1, futter: 1 },
          ...[["dorf-1", 13500, 1930, "glace"], ["dorf-2", 13980, 1830, "musik"], ["dorf-3", 15400, 1950, "blumen"], ["dorf-4", 13760, 2380, "tierhaus"], ["dorf-5", 15170, 2380, "laternen"], ["dorf-6", 14060, 2810, "fische"]].map(([art, x, y, tuer]) => ({ art, x, y, h: 330, r: 168, ry: 50, dach: 0.9, id: art, tuer, licht: "#ffcf8a" })),
          { art: "h-kino", x: 14470, y: 1800, h: 480, r: 200, ry: 58, tuer: "kino", id: "kino", dach: 0.8, licht: "#ffb0e0" }, { art: "h-internet", x: 14970, y: 1830, h: 450, r: 185, ry: 56, tuer: "internet", id: "internet", dach: 0.79, licht: "#9fe6ff" },
          { art: "t-himmel", x: 14470, y: 2380, h: 300, r: 104, ry: 34, tor: "himmel", id: "himmelstor2", licht: "#ffe6f4" }, { art: "h-halt", x: 14420, y: 2780, h: 250, r: 110, ry: 34, id: "halt3" }, { art: "bus", x: 14660, y: 2870, h: 215, r: 130, ry: 30, tuer: "bus", id: "bus3", halt: "halt3" },
          { art: "laterne", x: 14250, y: 2130, h: 200, r: 14, licht: "#ffcf7a" }, { art: "laterne", x: 14690, y: 2130, h: 200, r: 14, licht: "#ffcf7a" }, { art: "laterne", x: 13880, y: 2600, h: 200, r: 14, licht: "#ffcf7a" }, { art: "laterne", x: 14980, y: 2650, h: 200, r: 14, licht: "#ffcf7a" },
          ...BERGE(z, [[5900, 330, 400], [6500, 250, 440], [7200, 280, 380], [7900, 250, 420], [8600, 290, 440], [9250, 330, 400], [9500, 800, 420], [9520, 1350, 380]]),
          { art: "stumpf", x: 2640, y: 2980, h: 170, r: 70, ry: 40 }, { art: "stumpf", x: 4900, y: 1700, h: 170, r: 70, ry: 40, licht: "#ffd98a" },
          { art: "festbaum", x: 2300, y: 1960, h: 420, r: 26, id: "festbaum", still: 1 },
          ...BERGE(z, [[220, 560, 420], [900, 470, 420], [1500, 400, 380], [2150, 420, 400], [2750, 380, 360], [3700, 330, 420], [4150, 260, 470], [4650, 280, 440], [150, 3500, 360]]),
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
          { art: "palme", zahl: 12, h: [260, 340], r: 22, in: "sand", frei: 60, wo: [13100, 1380, 15800, 3250] }, { art: "muschel", zahl: 16, h: [36, 56], r: 0, in: "sand", frei: 30, wo: [10700, 1380, 15800, 3250] }, { art: "baum", zahl: 7, h: [235, 290], r: 26, in: "wiese", frei: 110, wo: [13300, 2300, 15600, 3100] },
        ],
        blumen: 2700, glitzer: 120, hufeisen: 9,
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
          { art: "altes-tor", x: 430, y: 1700, h: 250, r: 104, ry: 30, tor: "haus", id: "altestor", licht: "#ffd98a" },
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
          { art: "altes-tor", x: 620, y: 3200, h: 250, r: 104, ry: 30, tor: "haus", id: "altestor", licht: "#ffd98a" },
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

    /* Das nächste Bösewichtland: Weg, Aufgaben und Burg werden aus der Nummer gewürfelt */
    boese: () => {
      const nr = (R.stand && R.stand.boese && R.stand.boese.nr) || 0;
      const T_ = BOESE[nr % BOESE.length], z = R.zufall(4001 + nr * 97), um = (v) => (z() - 0.5) * 2 * v;
      const aufgabe = ["haus", "baum", "einhorn", "kristall"][(nr + Math.floor(nr / BOESE.length)) % 4], zahl = aufgabe === "baum" || aufgabe === "kristall" ? 4 : 3;
      const breit = 4300, hoch = 2900, by = 1000 + z() * 520;
      let s = z() < 0.5 ? 1 : -1;
      const y0 = 1500 + um(160), P_ = [[430, y0 + 60]];
      for (const x of [1050, 1720, 2400, 3020]) { P_.push([x + um(70), 1500 + s * (230 + z() * 260)]); s = -s; }
      const ende = [3600, by + 150];
      const weg = [zug(48, ...P_.flat(), ...ende), kreis(ende[0], ende[1] + 20, 150)];
      // Die Aufgaben stehen abseits vom Weg, dort wo er ausschwingt auf der anderen Seite
      const orte = [];
      for (let i = 0; i < zahl; i++) { const [px, py] = P_[1 + i], o = py > 1500 ? -1 : 1; const x = Math.max(1060, px + um(150)), y = Math.max(600, Math.min(2420, py + o * (560 + z() * 160))); orte.push([x, y]); weg.push(zug(38, px, py, (px + x) / 2 + um(60), (py + y) / 2 + 40, x, y + 110)); }
      const naechstes = [3900, Math.min(2560, by + 560)];
      weg.push(zug(40, ende[0], ende[1], 3800, by + 380, naechstes[0], naechstes[1] + 90));
      const o1 = P_[1][1] > 1500 ? -1 : 1, alt = [600, y0 + o1 * 420];
      weg.push(zug(34, 560, y0 + 40, 600, y0 + o1 * 200 + 40, alt[0], alt[1] + 70), kreis(410, y0 + 90, 95), kreis(alt[0], alt[1] + 95, 85), kreis(naechstes[0], naechstes[1] + 110, 95)); // vor jedem Tor bleibt ein Platz frei
      const frei = (x, y, r) => weg.every((w) => w.d(x, y) > r) && orte.every(([a, b]) => Math.hypot(a - x, b - y) > r + 200) && Math.hypot(3600 - x, by - y) > r + 420 && Math.hypot(alt[0] - x, alt[1] - y) > r + 200 && Math.hypot(naechstes[0] - x, naechstes[1] - y) > r + 260;
      const flaeche = (n, r, ab) => { const l = []; for (let v = 0; v < 160 && l.length < n; v++) { const x = 400 + z() * (breit - 800), y = 480 + z() * (hoch - 900), q = r * (0.8 + z() * 0.5); if (frei(x, y, q * ab) && l.every((a) => Math.hypot(a[0] - x, a[1] - y) > r * 2.6)) l.push([x, y, q]); } return l; };
      const wasser = flaeche(4, 150, 1.25), wald = flaeche(3, 260, 0.8);
      const HELL = ["h-rosen", "h-basteln", "h-baecker", "h-bambus", "h-feen", "h-nett"], q = Math.floor(z() * 6);
      const ding = {
        baum: () => ({ art: "b-baum", h: 380, r: 92, ry: 44, hell: "g-baum", licht: "#ffb02a", braucht: 4 }),
        haus: (i) => ({ art: ["d-haus", "d-turm", "h-versteck"][(i + nr) % 3], h: (i + nr) % 3 === 1 ? 410 : 330, r: 110, ry: 50, hell: HELL[(q + i) % 6], licht: ["#a884ff", "#ff6a4a", "#8dff6a"][(i + nr) % 3], braucht: 4 }),
        einhorn: () => ({ art: "d-kristall", h: 330, r: 88, ry: 46, hell: "kristall", licht: "#ff4ae0", braucht: 3 }),
        kristall: () => ({ art: "d-kristall", h: 340, r: 88, ry: 46, hell: ["i-brunnen", "i-karussell", "festbaum", "laternenbaum"][nr % 4], licht: "#ff4ae0", braucht: 4 }),
      }[aufgabe];
      return {
        breit, hoch, farben: `boese-${nr % BOESE.length}-gut`, farbenBoese: `boese-${nr % BOESE.length}`, saat: 401 + nr * 13, maske: 3, tuch: 1, dunkel: 0.3 + (nr % 3) * 0.06, grasFarbe: T_.gras,
        boese: { nr, thema: nr % BOESE.length, aufgabe, zahl, feinde: T_.feinde, blitze: T_.blitze, orte, weg: P_, ende, kreuze: nr ? [P_[2], P_[4]].slice(0, 1 + (nr % 2)).map(([x, y]) => [x + 150, y + 10]) : [] },
        weg, sand: [], moos: flaeche(2, 120, 1).map(([x, y, r]) => oval(x, y, r * 1.5, r * 0.8)),
        wasser: wasser.map(([x, y, r]) => oval(x, y, r * 1.5, r * 0.85)), steg: [], wald: wald.map(([x, y, r]) => oval(x, y, r * 1.5, r)),
        dinge: [
          { art: "steintor", x: 410, y: y0 - 20, h: 400, r: 130, ry: 44, tor: "hof", id: "raus", licht: "#ff8a2a" },
          { art: "altes-tor", x: alt[0], y: alt[1], h: 270, r: 112, ry: 32, tor: "haus", id: "altestor", licht: "#ffd98a" },
          ...orte.map(([x, y], i) => ({ x, y, finster: 1, zeigt: 1, id: `aufgabe${i}`, ...ding(i) })),
          { art: "k-burg", x: 3600, y: by, h: 680, r: 300, ry: 72, id: "burg", finster: 1, licht: "#ff4a3a", hell: nr % 2 ? "h-hof" : "h-palast", tuer: "hofstaat" },
          { art: "steintor", x: naechstes[0], y: naechstes[1], h: 400, r: 130, ry: 44, tor: "boese", id: "weiter", licht: "#ff8a2a" },
          ...BERGE(z, [[260, 430, 400], [820, 350, 420], [1450, 330, 440], [2080, 350, 400], [2700, 330, 430], [3050, 420, 400], [4160, 560, 420], [4190, 1500, 380], [160, 1050, 360]]),
        ],
        streu: T_.streu.map(([art, zahl_, h0, h1, r, frei_, hell, licht]) => ({ art, fest: art, zahl: zahl_, h: [h0, h1], r, in: "wiese", frei: frei_, finster: 1, hell, licht })),
        blumen: 620, glitzer: 30, hufeisen: 2, tiere: [],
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

    /* Grasland: alles voll Gras, hoch wie Büsche. Den Weg schneidet man mit Flugmessern frei. */
    gras: () => {
      const z = R.zufall(Math.floor(Math.random() * 1e6)), dinge = [], breit = 3300, hoch = 2300;
      const tor = { art: "t-gras", x: 420, y: 1120, h: 310, r: 108, ry: 34, tor: "hof", id: "raus" };
      const orte = [[900, 620], [1180, 1700], [1720, 980], [2250, 560], [2380, 1640], [2860, 1060]].map(([x, y]) => [x + (z() - 0.5) * 160, y + (z() - 0.5) * 140]);
      for (let j = 0, y = 250; y < hoch - 90; y += 74, j++) for (let x = 130 + (j % 2) * 46; x < breit - 110; x += 92) {
        const a = x + (z() - 0.5) * 22, b = y + (z() - 0.5) * 16;
        if (Math.hypot(a - 440, (b - 1240) * 1.3) < 210 || (Math.abs(a - 420) < 190 && b < 1240 && b > 1040)) continue;
        dinge.push({ art: z() < 0.72 ? "gras-1" : "gras-2", x: a, y: b, h: 128 + z() * 46, r: 50, ry: 36, sp: z() < 0.5 ? -1 : 1, halm: 1 });
      }
      return {
        breit, hoch, farben: "gras", saat: 91, zaeh: 1, rahmen: "gras", orte,
        weg: [Object.assign(oval(440, 1230, 190, 120))], sand: [], moos: [], wasser: [], steg: [], wald: [oval(1650, 1150, 1900, 1400)],
        dinge: [tor, ...dinge], streu: [], blumen: 500, glitzer: 40, hufeisen: 0, tiere: [],
      };
    },

    /* Der Flug über die Wolken: unten Himmelblau, darin Wolkenfelder, ringsum Ringe, Mond, Sterne, Ballone */
    himmel: () => {
      const z = R.zufall(137), feld = [[620, 1560, 400, 210], [1500, 760, 330, 170], [1750, 2250, 380, 180], [2720, 1420, 430, 210], [3500, 620, 340, 160], [3700, 2280, 400, 190], [4650, 1380, 420, 210], [5400, 720, 320, 170], [5500, 2250, 360, 180]];
      return {
        breit: 6100, hoch: 3000, farben: "himmel", saat: 131, flug: 1,
        weg: [], sand: [], moos: [], wasser: [kasten(3050, 1500, 3200, 1700, 100)], steg: feld.map(([x, y, a, b]) => oval(x, y, a, b)), wald: [],
        dinge: [{ art: "t-himmel", x: 560, y: 1500, h: 330, r: 110, ry: 36, tor: "hof", id: "raus" }, ...feld.slice(1).map(([x, y], i) => ({ art: "wolkeninsel", x: x + (i % 2 ? 120 : -130), y: y - 20, h: 300 + (i % 3) * 50, r: 0, still: 1 }))],
        streu: [{ art: "wolke", zahl: 46, h: [80, 170], r: 0, in: "wiese", frei: 60 }, { art: "sternbaum", zahl: 18, h: [220, 290], r: 0, in: "wiese", licht: "#ffe6a0", frei: 70 }],
        blumen: 260, glitzer: 30, hufeisen: 0, tiere: [], z: z(),
      };
    },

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
  R.landNeu = (id) => { delete fertig[id]; }; // beim nächsten Besuch frisch gebaut (das nächste Bösewichtland)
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
        // Lange Wege: Blöcke, die weit daneben liegen, braucht niemand nachzurechnen
        const fern = new Uint8Array(f.punkte ? ((i1 >> 3) + 1) * ((j1 >> 3) + 1) : 0), fw = (i1 >> 3) + 1;
        if (f.punkte) for (let j = j0 >> 3; j <= j1 >> 3; j++) for (let i = i0 >> 3; i <= i1 >> 3; i++) if (f.d((i * 8 + 4) * T, (j * 8 + 4) * T) > 150) fern[j * fw + i] = 1;
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          if (f.punkte && fern[(j >> 3) * fw + (i >> 3)]) { i |= 7; continue; }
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
    // Das Rauschen ist das Teuerste: Es wird nur für jedes zweite Kästchen gerechnet und dazwischen gemischt
    const rb = (tb >> 1) + 2, rh = (th >> 1) + 2, rg = [0, 1, 2, 3].map(() => new Float32Array(rb * rh));
    for (let j = 0, o = 0; j < rh; j++) for (let i = 0; i < rb; i++, o++) {
      const x = (i * 2 + 0.5) * T, y = (j * 2 + 0.5) * T;
      rg[0][o] = (rau(x / 150, y / 150) - 0.5) * 44; rg[1][o] = (rau(x / 90 + 30, y / 90 + 8) - 0.5) * 20; rg[2][o] = (rau(x / 210 + 11, y / 210 + 40) - 0.5) * 110; rg[3][o] = (0.5 - rau(x / 430 + 3, y / 430 + 17)) * 300;
    }
    const halb = (k, i, j) => { const g = rg[k], o = (j >> 1) * rb + (i >> 1), a = i & 1, b = j & 1; return a ? (b ? (g[o] + g[o + 1] + g[o + rb] + g[o + rb + 1]) / 4 : (g[o] + g[o + 1]) / 2) : b ? (g[o] + g[o + rb]) / 2 : g[o]; };
    const w8 = (d) => Math.max(0, Math.min(255, Math.round((0.5 - d / 128) * 255)));
    for (let j = 0; j < th; j++) for (let i = 0; i < tb; i++) {
      const o = j * tb + i;
      const x = (i + 0.5) * T, y = (j + 0.5) * T;
      const n1 = halb(0, i, j);
      const n2 = halb(1, i, j);
      const n3 = halb(2, i, j);
      s1[o * 4] = w8(weg[o] + n2);
      s1[o * 4 + 1] = w8(Math.max(wasser[o] + n1 * 0.7, -(steg[o] + n2) - 6));
      s1[o * 4 + 2] = w8(sand[o] + n2 * 0.35);
      s1[o * 4 + 3] = w8(wald[o] + n3);
      const rand = kastenRand(x, y, l.breit, l.hoch);
      s2[o * 4] = w8(rand + n1 * 0.5);
      s2[o * 4 + 1] = w8(halb(3, i, j));
      s2[o * 4 + 2] = w8(moos[o] + n1);
      s2[o * 4 + 3] = 255;
    }
    const land = { id, breit: l.breit, hoch: l.hoch, tb, th, s1, s2, farben: FARBEN[l.farben], farbenBoese: l.farbenBoese ? FARBEN[l.farbenBoese] : null, jahreszeiten: Boolean(l.jahreszeiten), art: l, dunkel: l.dunkel || 0, tuch: l.tuch || 0 };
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

  Object.assign(R, { baueLand: baue, ORTE, FARBEN, BOESE, JAHRESZEIT: NAMEN, rennbahn: { x: 1450, y: 3000, rx: 760, ry: 430 } });
})();
