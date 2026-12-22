  // ---------------------------------------------------------------------------
  // Der Bogen: alle Figuren und Dinge, einmal gemalt, auf einem Blatt
  // ---------------------------------------------------------------------------
  // Gemalt wird mit Canvas 2D beim Start; WebGL nimmt das Blatt als Textur, das
  // einfache Bild (ohne WebGL) zeichnet daraus direkt. U[name] sagt, wo etwas
  // liegt: x, y, w, h in Bildpunkten.
  const BOGEN = 2048;
  const U = {};
  let bogen = null;

  const bildWuerfel = (saat) => {
    let a = saat >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  function bogenMalen() {
    if (bogen) return bogen;
    bogen = document.createElement("canvas");
    bogen.width = BOGEN;
    bogen.height = BOGEN;
    const c = bogen.getContext("2d");
    c.lineCap = "round";
    c.lineJoin = "round";
    let rx = 0, ry = 0, rh = 0;
    const feld1 = (name, w, h, fn) => {
      const p = 5;
      if (rx + w + 2 * p > BOGEN) { rx = 0; ry += rh; rh = 0; }
      const x = rx + p, y = ry + p;
      U[name] = { x, y, w, h, u0: x / BOGEN, v0: y / BOGEN, u1: (x + w) / BOGEN, v1: (y + h) / BOGEN };
      c.save();
      c.beginPath();
      c.rect(x - 2, y - 2, w + 4, h + 4);
      c.clip();
      c.translate(x, y);
      fn(w, h);
      c.restore();
      rx += w + 2 * p;
      rh = Math.max(rh, h + 2 * p);
    };
    // Ein weicher Umriss aus [x, halbe Breite] um die Mittellinie cy.
    const umriss = (pts, cy) => {
      const l = [...pts.map(([x, b]) => [x, cy - b]), ...[...pts].reverse().map(([x, b]) => [x, cy + b])];
      const n = l.length;
      c.beginPath();
      c.moveTo((l[n - 1][0] + l[0][0]) / 2, (l[n - 1][1] + l[0][1]) / 2);
      for (let i = 0; i < n; i += 1) { const a = l[i], b = l[(i + 1) % n]; c.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
      c.closePath();
    };
    const oval = (x, y, a, b, w = 0) => { c.beginPath(); c.ellipse(x, y, a, b, w, 0, TAU); };
    const fell = (pts, cy, farbe, n, saat, laenge = 7, dick = 1.1) => {
      const z = bildWuerfel(saat);
      c.strokeStyle = farbe;
      c.lineWidth = dick;
      const x0 = pts[0][0], x1 = pts[pts.length - 1][0];
      for (let i = 0; i < n; i += 1) {
        const x = x0 + z() * (x1 - x0);
        let b = 0;
        for (let k = 0; k < pts.length - 1; k += 1) if (x >= pts[k][0] && x <= pts[k + 1][0]) b = lerp(pts[k][1], pts[k + 1][1], (x - pts[k][0]) / (pts[k + 1][0] - pts[k][0]));
        const q = (z() * 2 - 1) * b * 0.86;
        c.beginPath();
        c.moveTo(x, cy + q);
        c.quadraticCurveTo(x - laenge * 0.5, cy + q * 1.03, x - laenge, cy + q * 1.1 + (z() - 0.5) * 2);
        c.stroke();
      }
    };
    const RAND = "rgba(18,16,40,0.9)";

    // --- Der Fuchs: 2,1 m von der Schwanzspitze bis zur Nase -------------------
    feld1("fuchs", 320, 116, (w, h) => {
      const cy = h / 2;
      const schwanz = [[7, 1.5], [18, 9], [38, 17], [62, 19.5], [84, 15.5], [102, 8.5], [118, 6]];
      const leib = [[104, 7], [118, 14], [136, 19], [156, 16.5], [178, 15.5], [200, 18.5], [218, 16], [232, 12.5]];
      const kopf = [[222, 10], [236, 17], [250, 20.5], [264, 16.5], [278, 9.5], [294, 6], [310, 3.2]];
      c.lineWidth = 4;
      c.strokeStyle = RAND;
      [schwanz, leib, kopf].forEach((p) => { umriss(p, cy); c.stroke(); });
      // Ohren: Rand zuerst.
      const ohr = (s, f, k) => {
        c.beginPath();
        c.moveTo(251, cy + s * 9);
        c.quadraticCurveTo(247, cy + s * (24 * k), 231, cy + s * (27 * k));
        c.quadraticCurveTo(230, cy + s * 15, 236, cy + s * 7);
        c.closePath();
        c.fillStyle = f;
        c.fill();
      };
      [-1, 1].forEach((s) => { ohr(s, RAND, 1.08); });
      // Schwanz.
      umriss(schwanz, cy);
      const gs = c.createLinearGradient(6, 0, 118, 0);
      gs.addColorStop(0, "#fffaf0"); gs.addColorStop(0.24, "#fff2e0"); gs.addColorStop(0.36, "#ef8a44"); gs.addColorStop(1, "#e2622a");
      c.fillStyle = gs;
      c.fill();
      fell(schwanz, cy, "rgba(150,52,16,0.4)", 60, 11, 12, 1.3);
      fell(schwanz, cy, "rgba(255,214,160,0.5)", 44, 12, 12, 1.2);
      // Leib.
      umriss(leib, cy);
      const gl1 = c.createLinearGradient(0, cy - 20, 0, cy + 20);
      gl1.addColorStop(0, "#c94f1c"); gl1.addColorStop(0.26, "#f07a34"); gl1.addColorStop(0.5, "#e8692b"); gl1.addColorStop(0.74, "#f07a34"); gl1.addColorStop(1, "#c94f1c");
      c.fillStyle = gl1;
      c.fill();
      c.strokeStyle = "rgba(140,44,14,0.45)";
      c.lineWidth = 6;
      c.beginPath(); c.moveTo(112, cy); c.quadraticCurveTo(170, cy + 1, 232, cy); c.stroke();
      fell(leib, cy, "rgba(255,196,130,0.42)", 60, 13, 9, 1.2);
      fell(leib, cy, "rgba(130,40,12,0.32)", 50, 14, 9, 1.1);
      // Ohren.
      [-1, 1].forEach((s) => {
        ohr(s, "#d9591f", 1);
        c.beginPath();
        c.moveTo(243, cy + s * 14);
        c.quadraticCurveTo(243, cy + s * 23, 232, cy + s * 26);
        c.quadraticCurveTo(231, cy + s * 18, 237, cy + s * 12);
        c.fillStyle = "#1c1420";
        c.fill();
      });
      // Kopf.
      umriss(kopf, cy);
      const gk = c.createLinearGradient(222, 0, 310, 0);
      gk.addColorStop(0, "#e8692b"); gk.addColorStop(0.45, "#f5863e"); gk.addColorStop(1, "#d9622a");
      c.fillStyle = gk;
      c.fill();
      c.save();
      umriss(kopf, cy);
      c.clip();
      c.fillStyle = "#fff6ea";
      [-1, 1].forEach((s) => { c.beginPath(); c.moveTo(243, cy + s * 24); c.quadraticCurveTo(262, cy + s * 9, 300, cy + s * 4.4); c.lineTo(306, cy + s * 12); c.closePath(); c.fill(); });
      c.restore();
      fell(kopf, cy, "rgba(255,206,150,0.4)", 26, 15, 6, 1);
      // Augen und Nase.
      [-1, 1].forEach((s) => {
        c.fillStyle = "#140d14"; oval(265, cy + s * 8.6, 4.2, 2.6, s * 0.35); c.fill();
        c.fillStyle = "#ffd257"; oval(266, cy + s * 8.5, 1.9, 1.4); c.fill();
      });
      c.fillStyle = "#120c12"; oval(309, cy, 4, 3.6); c.fill();
      c.fillStyle = "rgba(255,255,255,0.7)"; oval(309.6, cy - 1.2, 1.2, 0.9); c.fill();
    });

    // --- Die Hunde: alle nach rechts, Schwanz links ----------------------------
    // Laufhund: weiss, schwarzer Sattel, brauner Kopf, lange Behänge.
    feld1("hund0", 288, 116, (w, h) => {
      const cy = h / 2;
      const rute = [[6, 1.5], [22, 3.4], [48, 4.4], [74, 6]];
      const leib = [[64, 8], [80, 17], [102, 21], [128, 18.5], [154, 20.5], [180, 23], [200, 19], [214, 15]];
      const kopf = [[204, 12], [218, 18], [234, 19.5], [250, 15], [266, 10.5], [279, 7.5]];
      c.lineWidth = 4; c.strokeStyle = RAND;
      [rute, leib, kopf].forEach((p) => { umriss(p, cy); c.stroke(); });
      umriss(rute, cy); const gr = c.createLinearGradient(6, 0, 74, 0); gr.addColorStop(0, "#fffdf6"); gr.addColorStop(0.35, "#fffdf6"); gr.addColorStop(0.45, "#2a2230"); gr.addColorStop(1, "#2a2230"); c.fillStyle = gr; c.fill();
      umriss(leib, cy); c.fillStyle = "#f7f1e6"; c.fill();
      c.save(); umriss(leib, cy); c.clip();
      c.fillStyle = "#b5672c"; oval(78, cy - 13, 20, 12); c.fill(); oval(80, cy + 14, 20, 11); c.fill();
      c.fillStyle = "#2a2230"; c.beginPath(); c.moveTo(70, cy - 12); c.quadraticCurveTo(110, cy - 25, 168, cy - 15); c.quadraticCurveTo(186, cy, 166, cy + 14); c.quadraticCurveTo(110, cy + 24, 70, cy + 12); c.closePath(); c.fill();
      c.restore();
      fell(leib, cy, "rgba(255,255,255,0.18)", 46, 21, 8);
      umriss(kopf, cy); c.fillStyle = "#c4763a"; c.fill();
      c.save(); umriss(kopf, cy); c.clip(); c.fillStyle = "#fff8ec"; c.beginPath(); c.moveTo(214, cy - 2); c.quadraticCurveTo(250, cy - 6, 284, cy - 10); c.lineTo(284, cy + 10); c.quadraticCurveTo(250, cy + 6, 214, cy + 2); c.fill(); c.restore();
      // Behänge.
      [-1, 1].forEach((s) => { c.beginPath(); c.moveTo(236, cy + s * 14); c.quadraticCurveTo(236, cy + s * 33, 217, cy + s * 34); c.quadraticCurveTo(204, cy + s * 30, 214, cy + s * 14); c.closePath(); c.fillStyle = "#8c4a20"; c.fill(); c.lineWidth = 2.4; c.strokeStyle = RAND; c.stroke(); });
      c.strokeStyle = "#e03a3a"; c.lineWidth = 6.5; c.beginPath(); c.moveTo(206, cy - 16); c.quadraticCurveTo(212, cy, 206, cy + 16); c.stroke();
      gesicht(250, cy, 8.8, 280, "#fff3c0");
    });
    // Windhund: silbern, schmal, lange Schnauze.
    feld1("hund1", 320, 100, (w, h) => {
      const cy = h / 2;
      const rute = [[6, 1.2], [30, 2.6], [70, 3.6], [96, 5]];
      const leib = [[86, 7], [102, 15], [122, 17], [146, 10.5], [170, 11.5], [196, 17], [214, 15.5], [230, 10], [244, 8]];
      const kopf = [[236, 8], [250, 13], [264, 12.5], [280, 8], [298, 5.4], [312, 3.8]];
      c.lineWidth = 4; c.strokeStyle = RAND;
      [rute, leib, kopf].forEach((p) => { umriss(p, cy); c.stroke(); });
      const gg = c.createLinearGradient(0, cy - 18, 0, cy + 18); gg.addColorStop(0, "#3a3550"); gg.addColorStop(0.35, "#655f80"); gg.addColorStop(0.5, "#4d4768"); gg.addColorStop(0.65, "#655f80"); gg.addColorStop(1, "#3a3550");
      c.fillStyle = gg;
      [rute, leib, kopf].forEach((p) => { umriss(p, cy); c.fill(); });
      // Die Renndecke: gelb mit schwarzem Rand, darauf ein Stern.
      c.save(); umriss(leib, cy); c.clip();
      c.fillStyle = "#1c1730"; c.fillRect(112, 0, 106, h); c.fillStyle = "#ffcf2e"; c.fillRect(117, 0, 96, h);
      c.fillStyle = "rgba(255,255,255,0.35)"; c.fillRect(117, cy - 5, 96, 10); c.fillStyle = "rgba(150,80,0,0.25)"; c.fillRect(117, cy - 20, 96, 7); c.fillRect(117, cy + 13, 96, 7);
      c.restore();
      c.fillStyle = "#1c1730"; c.beginPath(); for (let i = 0; i < 10; i += 1) { const a = (i / 10) * TAU, q = i % 2 ? 4 : 9; c.lineTo(178 + Math.cos(a) * q, cy + Math.sin(a) * q); } c.fill();
      [-1, 1].forEach((s) => { c.beginPath(); c.moveTo(262, cy + s * 9); c.quadraticCurveTo(254, cy + s * 19, 238, cy + s * 17); c.quadraticCurveTo(242, cy + s * 9, 252, cy + s * 6); c.closePath(); c.fillStyle = "#2c2742"; c.fill(); c.lineWidth = 2; c.strokeStyle = RAND; c.stroke(); });
      c.strokeStyle = "#ffcf2e"; c.lineWidth = 7; c.beginPath(); c.moveTo(236, cy - 10); c.quadraticCurveTo(240, cy, 236, cy + 10); c.stroke();
      gesicht(276, cy, 6.6, 312, "#ffe9a0", 0.9);
    });
    // Sennenhund: schwarz, weisser Kragen und Blesse, braune Backen, Ringelrute.
    feld1("hund2", 288, 124, (w, h) => {
      const cy = h / 2;
      const leib = [[42, 9], [58, 22], [82, 27], [112, 25], [142, 27], [170, 28], [192, 24], [208, 18]];
      const kopf = [[198, 15], [214, 23], [232, 24], [248, 18], [264, 13], [279, 9.5]];
      c.lineWidth = 4; c.strokeStyle = RAND;
      [leib, kopf].forEach((p) => { umriss(p, cy); c.stroke(); });
      umriss(leib, cy); c.fillStyle = "#25212f"; c.fill();
      fell(leib, cy, "rgba(140,150,200,0.35)", 90, 31, 10, 1.5);
      c.save(); umriss(leib, cy); c.clip(); c.fillStyle = "#fffaf0"; c.beginPath(); c.moveTo(176, cy - 30); c.quadraticCurveTo(192, cy, 176, cy + 30); c.lineTo(204, cy + 30); c.quadraticCurveTo(214, cy, 204, cy - 30); c.fill(); c.restore();
      // Die Rute liegt geringelt auf dem Rücken.
      c.strokeStyle = RAND; c.lineWidth = 19; c.beginPath(); c.arc(58, cy - 4, 13, 0.4, 5.2); c.stroke();
      c.strokeStyle = "#2f2a3a"; c.lineWidth = 14; c.beginPath(); c.arc(58, cy - 4, 13, 0.4, 5.2); c.stroke();
      c.strokeStyle = "#fffaf0"; c.lineWidth = 10; c.beginPath(); c.arc(58, cy - 4, 13, 4.1, 5.2); c.stroke();
      umriss(kopf, cy); c.fillStyle = "#25212f"; c.fill();
      c.save(); umriss(kopf, cy); c.clip();
      c.fillStyle = "#c56a2a"; [-1, 1].forEach((s) => { oval(248, cy + s * 16, 15, 8, s * 0.2); c.fill(); });
      c.fillStyle = "#fffaf0"; c.beginPath(); c.moveTo(206, cy - 2.4); c.quadraticCurveTo(244, cy - 4, 262, cy - 13); c.lineTo(286, cy - 12); c.lineTo(286, cy + 12); c.lineTo(262, cy + 13); c.quadraticCurveTo(244, cy + 4, 206, cy + 2.4); c.fill();
      c.restore();
      [-1, 1].forEach((s) => { c.beginPath(); c.moveTo(234, cy + s * 18); c.quadraticCurveTo(232, cy + s * 34, 214, cy + s * 32); c.quadraticCurveTo(208, cy + s * 24, 216, cy + s * 17); c.closePath(); c.fillStyle = "#1a1722"; c.fill(); c.lineWidth = 2; c.strokeStyle = "rgba(120,126,170,0.7)"; c.stroke(); });
      gesicht(251, cy, 10, 280, "#ffe28a");
    });
    // Dogge: gross, stahlblau, schwere Schultern, Stachelhalsband.
    feld1("hund3", 384, 156, (w, h) => {
      const cy = h / 2;
      const rute = [[6, 2], [40, 4], [84, 6], [110, 8]];
      const leib = [[98, 13], [116, 27], [142, 31], [172, 25], [204, 27], [236, 35], [262, 32], [282, 24]];
      const kopf = [[272, 20], [288, 28], [308, 29], [328, 23], [348, 18], [368, 14], [377, 9]];
      c.lineWidth = 5; c.strokeStyle = RAND;
      [rute, leib, kopf].forEach((p) => { umriss(p, cy); c.stroke(); });
      const gd = c.createLinearGradient(0, cy - 34, 0, cy + 34); gd.addColorStop(0, "#363a55"); gd.addColorStop(0.3, "#5a6284"); gd.addColorStop(0.5, "#474e6e"); gd.addColorStop(0.7, "#5a6284"); gd.addColorStop(1, "#363a55");
      c.fillStyle = gd;
      [rute, leib].forEach((p) => { umriss(p, cy); c.fill(); });
      c.fillStyle = "rgba(24,24,46,0.45)"; [[140, -12, 22, 9], [178, 14, 26, 8], [232, -18, 20, 9], [228, 18, 16, 8]].forEach(([x, y, a, b]) => { oval(x, cy + y, a, b, 0.2); c.fill(); });
      fell(leib, cy, "rgba(170,184,230,0.25)", 60, 41, 10, 1.6);
      c.strokeStyle = "rgba(20,20,40,0.5)"; c.lineWidth = 5; c.beginPath(); c.moveTo(110, cy); c.lineTo(270, cy); c.stroke();
      umriss(kopf, cy); c.fillStyle = "#4b5273"; c.fill();
      c.save(); umriss(kopf, cy); c.clip(); c.fillStyle = "#1b1a2a"; oval(362, cy, 26, 24); c.fill(); c.restore();
      [-1, 1].forEach((s) => { c.beginPath(); c.moveTo(310, cy + s * 18); c.lineTo(286, cy + s * 42); c.lineTo(284, cy + s * 20); c.closePath(); c.fillStyle = "#2b2e48"; c.fill(); c.lineWidth = 2.6; c.strokeStyle = RAND; c.stroke(); });
      c.strokeStyle = "#a52632"; c.lineWidth = 11; c.beginPath(); c.moveTo(272, cy - 26); c.quadraticCurveTo(280, cy, 272, cy + 26); c.stroke();
      c.fillStyle = "#ffe6a8"; for (let i = -3; i <= 3; i += 1) { oval(276 - Math.abs(i) * 0.9, cy + i * 7.4, 2.6, 2.6); c.fill(); }
      gesicht(334, cy, 13, 377, "#ff8a50", 1.35);
    });
    // Dackel: lang, niedrig, im gestrickten Pullover.
    feld1("hund4", 240, 92, (w, h) => {
      const cy = h / 2;
      const rute = [[5, 1.2], [24, 2.6], [48, 4.2]];
      const leib = [[40, 7], [54, 14], [80, 15.5], [110, 15], [140, 16], [160, 14.5], [174, 11]];
      const kopf = [[166, 9], [178, 14], [192, 14.5], [206, 10], [220, 7], [231, 5]];
      c.lineWidth = 3.6; c.strokeStyle = RAND;
      [rute, leib, kopf].forEach((p) => { umriss(p, cy); c.stroke(); });
      c.fillStyle = "#4a2f2a";
      [rute, leib, kopf].forEach((p) => { umriss(p, cy); c.fill(); });
      c.save(); umriss(leib, cy); c.clip();
      const streif = ["#2f8f5b", "#f6f0dc", "#2f8f5b", "#d9433f", "#2f8f5b", "#f6f0dc", "#2f8f5b"];
      streif.forEach((f, i) => { c.fillStyle = f; c.fillRect(68 + i * 13, 0, 13.4, h); });
      c.strokeStyle = "rgba(0,0,0,0.16)"; c.lineWidth = 1.3; for (let x = 70; x < 158; x += 4.2) { c.beginPath(); for (let y = cy - 18; y < cy + 18; y += 5) { c.moveTo(x, y); c.lineTo(x + 2, y + 2.5); c.lineTo(x, y + 5); } c.stroke(); }
      c.restore();
      c.save(); umriss(kopf, cy); c.clip(); c.fillStyle = "#c98242"; oval(222, cy, 18, 6); c.fill(); c.restore();
      [-1, 1].forEach((s) => { c.beginPath(); c.moveTo(194, cy + s * 10); c.quadraticCurveTo(194, cy + s * 26, 179, cy + s * 26); c.quadraticCurveTo(168, cy + s * 22, 177, cy + s * 9); c.closePath(); c.fillStyle = "#33201d"; c.fill(); c.lineWidth = 2; c.strokeStyle = RAND; c.stroke(); });
      gesicht(205, cy, 6.6, 232, "#ffe9a0", 0.85);
    });
    function gesicht(x, cy, b, nase, auge, k = 1) {
      [-1, 1].forEach((s) => {
        c.fillStyle = "#120c14"; oval(x, cy + s * b, 4.6 * k, 3.1 * k, s * 0.3); c.fill();
        c.fillStyle = auge; oval(x + 0.8 * k, cy + s * b, 2.3 * k, 1.7 * k); c.fill();
      });
      c.fillStyle = "#0f0b12"; oval(nase - 1.5 * k, cy, 4.8 * k, 4.6 * k); c.fill();
      c.fillStyle = "rgba(255,255,255,0.65)"; oval(nase - 0.8 * k, cy - 1.6 * k, 1.4 * k, 1 * k); c.fill();
    }
    // Ein Bein (weiss, wird eingefärbt), die Pfote dunkler.
    feld1("bein", 56, 20, (w, h) => {
      c.strokeStyle = RAND; c.lineWidth = 15; c.beginPath(); c.moveTo(9, h / 2); c.lineTo(47, h / 2); c.stroke();
      c.strokeStyle = "#fff"; c.lineWidth = 10.5; c.beginPath(); c.moveTo(9, h / 2); c.lineTo(46, h / 2); c.stroke();
      c.fillStyle = "rgba(0,0,0,0.3)"; oval(47, h / 2, 6, 5.4); c.fill();
    });

    // --- Tannen: Astkränze, die übereinander stehen -----------------------------
    // Jeder Ast: dunkles Nadelgrün, darauf dicke Kissen aus Schnee.
    const kranz = (name, zweige, saat) => feld1(name, 256, 256, (w) => {
      const z = bildWuerfel(saat), m = w / 2, wd = [];
      c.translate(m, m);
      for (let i = 0; i < zweige; i += 1) wd.push({ a: (i / zweige) * TAU + (z() - 0.5) * 0.16, l: m * (0.8 + z() * 0.17), s: z() });
      // Nadeln: jeder Ast ein gezackter Wedel.
      const wedel = (d, k, f) => {
        c.save(); c.rotate(d.a); c.fillStyle = f; c.beginPath(); c.moveTo(0, -9);
        const n = 6;
        for (let i = 1; i <= n; i += 1) { const x = (d.l * k * i) / n, b = (1 - (i - 0.6) / n) * m * 0.3 * k + 4; c.lineTo(x - 4, -b); c.lineTo(x + 3, -b * 0.42); }
        c.lineTo(d.l * k + 5, 0);
        for (let i = n; i >= 1; i -= 1) { const x = (d.l * k * i) / n, b = (1 - (i - 0.6) / n) * m * 0.3 * k + 4; c.lineTo(x + 3, b * 0.42); c.lineTo(x - 4, b); }
        c.lineTo(0, 9); c.closePath(); c.fill(); c.restore();
      };
      wd.forEach((d) => wedel(d, 1, "#0a2236"));
      wd.forEach((d) => wedel(d, 0.92, "#15504c"));
      wd.forEach((d) => wedel(d, 0.72, "#1f6a5b"));
      // Schnee: runde Kissen, nach aussen kleiner, unten blau, oben weiss.
      const kissen = (dy, f, k) => wd.forEach((d) => {
        c.save(); c.rotate(d.a);
        for (let i = 0; i < 6; i += 1) { const t = 0.2 + i * 0.135, r = m * (0.128 - i * 0.012) * k; c.fillStyle = f; oval(d.l * t, Math.sin(d.s * 40 + i * 2) * 3 + dy, r * 1.25, r); c.fill(); }
        c.restore();
      });
      kissen(0, "#8fb0e8", 1.08);
      kissen(0, "#d7e5ff", 0.92);
      kissen(0, "#ffffff", 0.66);
      const r = c.createRadialGradient(0, 0, 0, 0, 0, m * 0.55);
      r.addColorStop(0, "rgba(10,28,60,0.75)"); r.addColorStop(0.6, "rgba(10,28,60,0.28)"); r.addColorStop(1, "rgba(10,28,60,0)");
      c.globalCompositeOperation = "source-atop"; c.fillStyle = r; c.fillRect(-m, -m, w, w);
    });
    kranz("kranz0", 12, 101);
    kranz("kranz1", 10, 202);
    feld1("wipfel", 128, 128, (w) => {
      const m = w / 2, z = bildWuerfel(77);
      c.translate(m, m);
      for (let i = 0; i < 8; i += 1) { const a = (i / 8) * TAU + z() * 0.2; c.fillStyle = "#17403f"; c.beginPath(); c.moveTo(Math.cos(a - 0.4) * 14, Math.sin(a - 0.4) * 14); c.lineTo(Math.cos(a) * m * 0.94, Math.sin(a) * m * 0.94); c.lineTo(Math.cos(a + 0.4) * 14, Math.sin(a + 0.4) * 14); c.fill(); }
      const g1 = c.createRadialGradient(0, 0, 2, 0, 0, m * 0.8); g1.addColorStop(0, "#ffffff"); g1.addColorStop(0.55, "#f2f7ff"); g1.addColorStop(0.8, "rgba(214,228,252,0.75)"); g1.addColorStop(1, "rgba(214,228,252,0)");
      c.fillStyle = g1; c.beginPath(); for (let i = 0; i < 16; i += 1) { const a = (i / 16) * TAU, r = m * (i % 2 ? 0.52 : 0.78); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill();
    });
    // Obstbaum: kahle Äste mit Schnee darauf.
    feld1("obst", 256, 256, (w) => {
      const m = w / 2, z = bildWuerfel(55), aeste = [];
      c.translate(m, m);
      const zweig = (x, y, a, l, d) => {
        if (d < 1.3 || l < 9) return;
        const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l;
        if (Math.hypot(x1, y1) > m * 0.95) return;
        aeste.push([x, y, x1, y1, d]);
        const n = d > 5 ? 3 : 2;
        for (let i = 0; i < n; i += 1) zweig(x1, y1, a + (z() - 0.5) * 1.5, l * (0.62 + z() * 0.24), d * 0.66);
      };
      for (let i = 0; i < 7; i += 1) zweig(0, 0, (i / 7) * TAU + z() * 0.5, m * (0.3 + z() * 0.08), 10.5);
      aeste.forEach(([a, b, e, f, d]) => { c.strokeStyle = "#241a2c"; c.lineWidth = d + 2; c.beginPath(); c.moveTo(a, b); c.lineTo(e, f); c.stroke(); });
      aeste.forEach(([a, b, e, f, d]) => { c.strokeStyle = "#4b3a40"; c.lineWidth = d * 0.8; c.beginPath(); c.moveTo(a, b); c.lineTo(e, f); c.stroke(); });
      aeste.forEach(([a, b, e, f, d]) => { c.strokeStyle = "rgba(236,243,255,0.95)"; c.lineWidth = Math.max(1.4, d * 0.5); c.beginPath(); c.moveTo(a - 1, b - 1); c.lineTo(e - 1, f - 1); c.stroke(); });
    });
    feld1("stamm", 96, 96, (w) => {
      const m = w / 2; c.translate(m, m);
      c.fillStyle = "#1a1322"; oval(0, 0, 40, 40); c.fill();
      c.fillStyle = "#4a3540"; oval(0, 0, 34, 34); c.fill();
      c.strokeStyle = "rgba(20,12,26,0.7)"; c.lineWidth = 3; for (let i = 0; i < 9; i += 1) { const a = (i / 9) * TAU; c.beginPath(); c.moveTo(Math.cos(a) * 20, Math.sin(a) * 20); c.lineTo(Math.cos(a) * 33, Math.sin(a) * 33); c.stroke(); }
    });
    feld1("fels", 160, 160, (w) => {
      const m = w / 2, z = bildWuerfel(9); c.translate(m, m);
      const r = Array.from({ length: 11 }, () => 0.8 + z() * 0.17);
      const form = (k, dx, dy) => { c.beginPath(); r.forEach((q, i) => { const a = (i / 11) * TAU; c.lineTo(Math.cos(a) * m * q * k + dx, Math.sin(a) * m * q * k + dy); }); c.closePath(); };
      form(1.02, 0, 0); c.fillStyle = "#191b30"; c.fill();
      form(0.95, 0, 0); c.fillStyle = "#5b6182"; c.fill();
      c.strokeStyle = "rgba(20,22,44,0.6)"; c.lineWidth = 3; c.beginPath(); c.moveTo(-50, -10); c.lineTo(-10, 6); c.lineTo(8, 52); c.moveTo(-10, 6); c.lineTo(48, -16); c.stroke();
      form(0.72, -4, -4); const f = c.createRadialGradient(-10, -10, 6, 0, 0, m * 0.8); f.addColorStop(0, "#ffffff"); f.addColorStop(1, "#cbd9f6"); c.fillStyle = f; c.fill();
    });
    // Hecke: ein verschneiter Busch mit Hagebutten.
    feld1("busch", 160, 160, (w) => {
      const m = w / 2, z = bildWuerfel(31); c.translate(m, m);
      for (let i = 0; i < 60; i += 1) { const a = z() * TAU, l = m * (0.7 + z() * 0.26); c.strokeStyle = z() < 0.5 ? "#2a1f35" : "#4d3a44"; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * l, Math.sin(a) * l); c.stroke(); }
      c.fillStyle = "rgba(40,44,70,0.9)"; oval(0, 0, m * 0.68, m * 0.68); c.fill();
      for (let i = 0; i < 40; i += 1) { const a = z() * TAU, d = Math.sqrt(z()) * m * 0.62, r = 8 + z() * 10; c.fillStyle = z() < 0.35 ? "#c3d3f3" : "#f4f8ff"; oval(Math.cos(a) * d, Math.sin(a) * d, r, r * 0.85, a); c.fill(); }
      for (let i = 0; i < 13; i += 1) { const a = z() * TAU, d = m * (0.45 + z() * 0.4); c.fillStyle = "#7c1220"; oval(Math.cos(a) * d, Math.sin(a) * d, 5, 5); c.fill(); c.fillStyle = "#ff4a4a"; oval(Math.cos(a) * d - 1, Math.sin(a) * d - 1, 3.4, 3.4); c.fill(); }
    });

    // --- Hof: Dach (eine Seite), Wände, Fenster, Tore ----------------------------
    // Das Dach: oben der First, unten die Traufe.
    feld1("dach", 512, 220, (w, h) => {
      const z = bildWuerfel(63);
      c.fillStyle = "#33253a"; c.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 11) for (let x = (y / 11) % 2 ? -10 : 0; x < w; x += 20) { c.fillStyle = z() < 0.5 ? "#452f42" : "#3b2a3e"; c.fillRect(x + 1, y + 1, 18, 9.4); }
      const g1 = c.createLinearGradient(0, 0, 0, h); g1.addColorStop(0, "#f2f7ff"); g1.addColorStop(0.55, "#dbe7ff"); g1.addColorStop(1, "#b3c6f2");
      c.fillStyle = g1; c.beginPath(); c.moveTo(-4, -4); c.lineTo(w + 4, -4); c.lineTo(w + 4, h - 26);
      for (let x = w; x >= 0; x -= 32) c.quadraticCurveTo(x - 10 + z() * 8, h - 6 - z() * 12, x - 32, h - 26 - z() * 16);
      c.closePath(); c.fill();
      c.strokeStyle = "rgba(120,142,200,0.35)"; c.lineWidth = 3;
      for (let i = 0; i < 9; i += 1) { const x = z() * w, y = 30 + z() * (h - 90); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 40, y + 7, x + 70 + z() * 40, y + z() * 6); c.stroke(); }
      // Eine Schneewehe quer über das Dach, die ein Stück schon gerutscht ist.
      c.fillStyle = "rgba(176,196,240,0.55)"; c.beginPath(); c.moveTo(w * 0.12, h * 0.4); c.bezierCurveTo(w * 0.3, h * 0.28, w * 0.5, h * 0.52, w * 0.78, h * 0.36); c.bezierCurveTo(w * 0.6, h * 0.56, w * 0.3, h * 0.5, w * 0.12, h * 0.4); c.fill();
      c.fillStyle = "rgba(160,180,228,0.6)"; c.fillRect(0, 0, w, 7);
    });
    feld1("wand", 256, 96, (w, h) => {
      const z = bildWuerfel(71); c.fillStyle = "#3a2432"; c.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 12) { c.fillStyle = z() < 0.5 ? "#6b4038" : "#5d3734"; c.fillRect(0, y + 1.5, w, 10); c.fillStyle = "rgba(255,200,150,0.12)"; c.fillRect(0, y + 2, w, 2); }
    });
    feld1("fenster", 72, 84, (w, h) => {
      c.fillStyle = "#fff4d8"; c.fillRect(0, 0, w, h);
      const g1 = c.createLinearGradient(0, 0, 0, h); g1.addColorStop(0, "#ffd87a"); g1.addColorStop(1, "#ff9f3c"); c.fillStyle = g1; c.fillRect(6, 6, w - 12, h - 12);
      c.fillStyle = "#fff3c4"; oval(w / 2, h * 0.45, 17, 20); c.fill();
      c.fillStyle = "#8a4a2a"; c.fillRect(w / 2 - 3, 4, 6, h - 8); c.fillRect(4, h * 0.44, w - 8, 6);
    });
    feld1("tor", 96, 96, (w, h) => {
      c.fillStyle = "#2b1b26"; c.fillRect(0, 0, w, h); c.fillStyle = "#8a4e33"; c.fillRect(5, 5, w - 10, h - 5);
      c.strokeStyle = "#4a2a26"; c.lineWidth = 4; for (let x = 5; x < w; x += 14) { c.beginPath(); c.moveTo(x, 5); c.lineTo(x, h); c.stroke(); }
      c.lineWidth = 9; c.strokeStyle = "#e9dcc4"; c.beginPath(); c.moveTo(9, 9); c.lineTo(w - 9, h - 4); c.moveTo(w - 9, 9); c.lineTo(9, h - 4); c.stroke();
    });
    feld1("loch", 64, 64, (w) => { c.fillStyle = "#120b14"; c.beginPath(); c.moveTo(6, w); c.lineTo(6, 32); c.arc(w / 2, 32, w / 2 - 6, Math.PI, 0); c.lineTo(w - 6, w); c.fill(); });
    feld1("latte", 160, 26, (w, h) => {
      c.fillStyle = "#1d1424"; c.fillRect(0, 2, w, h - 4); c.fillStyle = "#7a4d3a"; c.fillRect(0, 5, w, h - 10);
      c.strokeStyle = "rgba(40,20,24,0.6)"; c.lineWidth = 1.6; c.beginPath(); c.moveTo(8, 13); c.lineTo(70, 12); c.moveTo(80, 15); c.lineTo(150, 14); c.stroke();
      c.fillStyle = "#f4f8ff"; c.beginPath(); c.moveTo(0, 3); c.lineTo(w, 3); c.lineTo(w, 11); for (let x = w; x > 0; x -= 20) c.quadraticCurveTo(x - 10, 17, x - 20, 11); c.fill();
    });
    feld1("pfosten", 48, 48, (w) => {
      const m = w / 2; c.fillStyle = "#1d1424"; oval(m, m, 21, 21); c.fill(); c.fillStyle = "#6e4537"; oval(m, m, 17, 17); c.fill(); c.fillStyle = "#f6f9ff"; oval(m - 1, m - 1, 14.5, 14.5); c.fill();
    });
    // --- Huhn ------------------------------------------------------------------
    feld1("huhn", 128, 96, (w, h) => {
      const cy = h / 2;
      c.fillStyle = RAND; oval(56, cy, 40, 30); c.fill();
      c.fillStyle = "#5a2a18"; [-14, -5, 5, 14].forEach((y, i) => { c.beginPath(); c.moveTo(34, cy + y * 0.4); c.quadraticCurveTo(12, cy + y * 1.4, 3, cy + y * 1.2); c.quadraticCurveTo(10, cy + y * 0.6, 36, cy + y * 0.2 + (i - 1.5)); c.fill(); });
      const g1 = c.createRadialGradient(60, cy, 4, 56, cy, 38); g1.addColorStop(0, "#fff6dc"); g1.addColorStop(0.6, "#ffd58a"); g1.addColorStop(1, "#e08a35"); c.fillStyle = g1; oval(56, cy, 36, 26); c.fill();
      [-1, 1].forEach((s) => { c.fillStyle = "#f0a549"; oval(50, cy + s * 16, 24, 10, s * 0.12); c.fill(); c.strokeStyle = "rgba(90,36,14,0.7)"; c.lineWidth = 2; for (let i = 0; i < 4; i += 1) { c.beginPath(); c.arc(40 + i * 8, cy + s * 16, 7, 1.9, 4.4); c.stroke(); } });
      c.fillStyle = RAND; oval(92, cy, 16, 14); c.fill(); c.fillStyle = "#fff0c9"; oval(91, cy, 13, 11.5); c.fill();
      c.fillStyle = "#ffb21c"; c.beginPath(); c.moveTo(102, cy - 5); c.lineTo(117, cy); c.lineTo(102, cy + 5); c.fill();
      c.fillStyle = "#e5262e"; [[80, 0], [87, -1], [94, 0]].forEach(([x, y]) => { oval(x, cy + y, 6, 4.6); c.fill(); });
      c.fillStyle = "#160d12"; [-1, 1].forEach((s) => { oval(97, cy + s * 7, 2.4, 2.4); c.fill(); });
    });
    feld1("feder", 48, 24, (w, h) => { c.fillStyle = "#ffe2a8"; c.beginPath(); c.moveTo(3, h / 2); c.quadraticCurveTo(20, 0, 45, h / 2); c.quadraticCurveTo(20, h, 3, h / 2); c.fill(); c.strokeStyle = "#c98a3c"; c.lineWidth = 2; c.beginPath(); c.moveTo(3, h / 2); c.lineTo(42, h / 2); c.stroke(); });

    // --- Schnee, Atem, Licht -----------------------------------------------------
    const tupf = (name, w, stufen) => feld1(name, w, w, () => { const m = w / 2, r = c.createRadialGradient(m, m, 0, m, m, m); stufen.forEach(([k, f]) => r.addColorStop(k, f)); c.fillStyle = r; c.fillRect(0, 0, w, w); });
    tupf("flocke", 32, [[0, "rgba(255,255,255,1)"], [0.45, "rgba(255,255,255,0.85)"], [1, "rgba(255,255,255,0)"]]);
    tupf("schein", 128, [[0, "rgba(255,255,255,1)"], [0.25, "rgba(255,255,255,0.62)"], [0.55, "rgba(255,255,255,0.2)"], [1, "rgba(255,255,255,0)"]]);
    tupf("scheibe", 128, [[0, "rgba(255,255,255,1)"], [0.55, "rgba(255,255,255,0.9)"], [1, "rgba(255,255,255,0)"]]);
    feld1("klumpen", 48, 48, (w) => { const m = w / 2, z = bildWuerfel(5); for (let i = 0; i < 9; i += 1) { const a = z() * TAU, d = z() * m * 0.45; c.fillStyle = i < 3 ? "#c6d4f2" : "#ffffff"; oval(m + Math.cos(a) * d, m + Math.sin(a) * d, 6 + z() * 7, 5 + z() * 6); c.fill(); } });
    feld1("wolke", 128, 128, (w) => { const m = w / 2, z = bildWuerfel(8); for (let i = 0; i < 26; i += 1) { const a = z() * TAU, d = Math.sqrt(z()) * m * 0.55, q = m * (0.2 + z() * 0.22), x = m + Math.cos(a) * d, y = m + Math.sin(a) * d, r = c.createRadialGradient(x, y, 0, x, y, q); r.addColorStop(0, "rgba(255,255,255,0.28)"); r.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = r; c.fillRect(0, 0, w, w); } });
    feld1("stern", 48, 48, (w) => { const m = w / 2; c.translate(m, m); const f = (k, s) => { c.beginPath(); for (let i = 0; i < 10; i += 1) { const a = (i / 10) * TAU - Math.PI / 2, r = m * (i % 2 ? 0.42 : 0.94) * k; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fillStyle = s; c.fill(); }; f(1, "#7a3d08"); f(0.78, "#ffd84a"); });
    feld1("ring", 128, 128, (w) => { const m = w / 2; c.strokeStyle = "#fff"; c.lineWidth = 7; c.beginPath(); c.arc(m, m, m - 8, 0, TAU); c.stroke(); });
    feld1("weiss", 16, 16, (w) => { c.fillStyle = "#fff"; c.fillRect(-2, -2, w + 4, w + 4); });
    feld1("augen", 96, 56, (w, h) => {
      [-1, 1].forEach((s) => { const x = w / 2 + s * 20, r = c.createRadialGradient(x, h / 2, 1, x, h / 2, 20); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.3, "rgba(255,255,255,0.55)"); r.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = r; c.fillRect(0, 0, w, h); });
      [-1, 1].forEach((s) => { c.fillStyle = "#fff"; oval(w / 2 + s * 20, h / 2, 10.5, 7.5, s * 0.3); c.fill(); c.fillStyle = "#140a10"; oval(w / 2 + s * 20, h / 2, 2.6, 6); c.fill(); });
    });

    // --- Schatten: liegen nach rechts, der Fuss links -----------------------------
    feld1("schTanne", 256, 104, (w, h) => {
      const m = h / 2; c.fillStyle = "#fff"; c.beginPath(); c.moveTo(6, m - 5); c.lineTo(20, m - 6);
      const n = 6; for (let i = 0; i < n; i += 1) { const x = 18 + (i / n) * 216, b = (m - 4) * (1 - i / (n + 0.6)); c.lineTo(x + 2, m - b); c.lineTo(x + 34, m - b * 0.42); }
      c.lineTo(250, m); for (let i = n - 1; i >= 0; i -= 1) { const x = 18 + (i / n) * 216, b = (m - 4) * (1 - i / (n + 0.6)); c.lineTo(x + 34, m + b * 0.42); c.lineTo(x + 2, m + b); }
      c.lineTo(20, m + 6); c.lineTo(6, m + 5); c.closePath(); c.fill();
    });
    feld1("schObst", 256, 128, (w, h) => {
      const m = h / 2, z = bildWuerfel(14); c.strokeStyle = "#fff";
      const zw = (x, y, a, l, d) => { if (d < 1.4) return; const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l; c.lineWidth = d; c.beginPath(); c.moveTo(x, y); c.lineTo(x1, y1); c.stroke(); for (let i = 0; i < 3; i += 1) zw(x1, y1, a + (z() - 0.5) * 1.5, l * 0.68, d * 0.62); };
      zw(2, m, 0, 74, 11);
    });

    // --- Ziffern fürs Bild («+10») --------------------------------------------------
    c.font = "900 76px system-ui, -apple-system, 'Segoe UI', sans-serif";
    c.textBaseline = "alphabetic";
    [..."0123456789+"].forEach((z) => feld1(`z${z}`, Math.ceil(c.measureText(z).width) + 14, 84, () => {
      c.font = "900 76px system-ui, -apple-system, 'Segoe UI', sans-serif";
      c.lineWidth = 12; c.strokeStyle = "rgba(20,14,40,0.95)"; c.strokeText(z, 7, 68); c.fillStyle = "#fff"; c.fillText(z, 7, 68);
    }));
    if (ry + rh > BOGEN) console.warn("Bogen zu klein", ry + rh);
    return bogen;
  }
