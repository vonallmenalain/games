
  // --- Kochsendung: die Rösti in der Pfanne ------------------------------------------------
  BILD.roesti = {
    licht: [255, 190, 110], X: 44, Y: 49, R: 26,
    hg(c) {
      // Kachelwand, Herdplatte, Tuch
      re(c, 0, 0, B, H, "#dfe9e2"); const r = malWuerfel(131);
      for (let y = 0; y < 90; y += 11) for (let x = 0; x < 100; x += 11) { rd(c, x + 0.4, y + 0.4, 10.2, 10.2, 0.8, ["#f4f7f0", "#eaf2ea", "#f8f5e6"][Math.floor(r() * 3)]); if (r() < 0.16) { kr(c, x + 5.5, y + 5.5, 2.6, "#e88a3a"); kr(c, x + 5.5, y + 5.5, 1.2, "#f4f7f0"); for (let i = 0; i < 4; i += 1) kr(c, x + 5.5 + Math.cos(i * 1.571) * 2.6, y + 5.5 + Math.sin(i * 1.571) * 2.6, 1.1, "#3f8f7d"); } }
      c.fillStyle = grad(c, 0, 8, 0, 90, 0, "#4a4d55", 0.5, "#2c2e34", 1, "#17181c"); rd(c, 3, 10, 82, 90, 4); c.fill(); rd(c, 4, 11, 80, 1, 0.5, "rgba(255,255,255,.35)");
      for (let i = 0; i < 4; i += 1) { const w = i * Math.PI / 2 + 0.785; str(c, 44 + Math.cos(w) * 20, 49 + Math.sin(w) * 20, 44 + Math.cos(w) * 37, 49 + Math.sin(w) * 37, "#0a0b0d", 3.2); str(c, 44 + Math.cos(w) * 20, 48.4 + Math.sin(w) * 20, 44 + Math.cos(w) * 37, 48.4 + Math.sin(w) * 37, "#5a5e68", 0.7); }
      c.fillStyle = rgrad(c, 44, 50, 26, 40, 0, "rgba(60,140,255,.75)", 0.35, "rgba(50,110,255,.3)", 1, "rgba(30,80,255,0)"); c.fillRect(0, 6, 90, 90);
    },
    pfanne: () => vorrat("roesti:pfanne", 74, 70, (c) => {
      // Mitte bei (33, 33)
      c.save(); c.translate(33, 33); c.rotate(0.72); rd(c, 26, -3.4, 24, 6.8, 3, "#15161a"); rd(c, 27, -2.8, 21, 1.6, 0.8, "#4b4f58"); kr(c, 46, 0, 1.4, "#2c2e34"); c.restore();
      kr(c, 34, 35, 31.4, "rgba(0,0,0,.45)"); c.fillStyle = grad(c, 8, 6, 58, 60, 0, "#6a6e78", 0.4, "#24262b", 1, "#0b0c0e"); kr(c, 33, 33, 31); c.fill(); c.fillStyle = rgrad(c, 30, 30, 6, 30, 0, "#3b3530", 0.75, "#26231f", 1, "#131210"); kr(c, 33, 33, 28); c.fill();
      c.beginPath(); c.arc(33, 33, 29.6, Math.PI * 1.02, Math.PI * 1.6); st(c, "rgba(255,255,255,.42)", 0.9);
      c.fillStyle = rgrad(c, 24, 24, 0, 16, 0, "rgba(255,226,140,.3)", 1, "rgba(255,226,140,0)"); kr(c, 33, 33, 27.6); c.fill();
    }),
    // Vier Bräunungen derselben Rösti, dazwischen wird überblendet.
    roesti: (n) => vorrat(`roesti:r${n}`, 54, 54, (c) => {
      const F = [["#efdc9a", "#f8edbf", "#d9bf70", "#c8aa58"], ["#e9b344", "#f6cf6e", "#c98a22", "#a86a14"], ["#c06a1c", "#de8f35", "#8f4710", "#5f2c08"], ["#3a2012", "#55301a", "#1f0f08", "#0d0604"]][n];
      const r = malWuerfel(137);
      c.beginPath(); for (let i = 0; i <= 80; i += 1) { const w = (i / 80) * TAU, q = 23.6 + Math.sin(w * 9) * 0.5 + r() * 1.1; c.lineTo(27 + Math.cos(w) * q, 27 + Math.sin(w) * q); } c.closePath(); c.fillStyle = F[3]; c.fill();
      kr(c, 27, 26.4, 22.6, F[0]);
      for (let i = 0; i < 420; i += 1) { const w = r() * TAU, d = Math.sqrt(r()) * 21.6, a = r() * Math.PI, l = 1.6 + r() * 2.6, x = 27 + Math.cos(w) * d, y = 26.4 + Math.sin(w) * d; const f = r(); str(c, x - Math.cos(a) * l, y - Math.sin(a) * l, x + Math.cos(a) * l, y + Math.sin(a) * l, f < 0.36 ? F[1] : f < 0.72 ? F[2] : d > 17 ? F[3] : F[0], 0.75); }
      c.fillStyle = rgrad(c, 19, 17, 2, 30, 0, "rgba(255,246,210,.38)", 0.55, "rgba(255,240,200,0)", 1, "rgba(50,20,0,.4)"); kr(c, 27, 26.4, 23); c.fill();
    }),
    dampf: () => vorrat("roesti:dampf", 20, 20, (c) => { c.fillStyle = rgrad(c, 10, 10, 0, 10, 0, "rgba(255,255,255,.5)", 0.5, "rgba(255,255,255,.2)", 1, "rgba(255,255,255,0)"); c.fillRect(0, 0, 20, 20); }, 0.4),
    vorher() { const S = BILD.roesti; S.pfanne(); for (let i = 0; i < 4; i += 1) S.roesti(i); S.dampf(); },
    // Von roh (0) über goldbraun (1) bis verbrannt (1,35)
    scheibe(c, x, y, b, sx, sy, rot) {
      const S = BILD.roesti, k = b < 1 ? b : 1 + (b - 1) * 4.4, i = Math.min(2, Math.floor(k)), q = klemm(k - i, 0, 1);
      dreh(c, S.roesti(i), x, y, rot, sx, sy); if (q > 0.02) { c.globalAlpha = q; dreh(c, S.roesti(i + 1), x, y, rot, sx, sy); c.globalAlpha = 1; }
    },
    mal(c, Z, V) {
      const S = BILD.roesti, X = S.X, Y = S.Y, stark = Z.flamme > 1;
      for (let i = 0; i < 28; i += 1) { const w = (i / 28) * TAU, l = (stark ? 7.5 : 4) + Math.sin(V.z * 23 + i * 2.1) * 1.3; c.save(); c.translate(X + Math.cos(w) * 30.4, Y + Math.sin(w) * 30.4); c.rotate(w); vl(c, [0, -1.8, l, 0, 0, 1.8], stark ? "#ffb13a" : "#4fa3ff"); vl(c, [0, -1, l * 0.55, 0, 0, 1], "#dff0ff"); c.restore(); }
      leg(c, S.pfanne(), X - 33, Y - 33);
      const zit = Z.aus ? 0 : 0.3;
      const flug = Z.aus && Z.flug >= 0;
      if (!flug) {
        for (let i = 0; i < 16; i += 1) { const t = (V.z * (1.6 + (i % 5) * 0.3) + i * 0.37) % 1, w = i * 2.4 + Math.floor(V.z * 1.6 + i * 0.37) * 1.3; c.globalAlpha = 1 - t; kr(c, X + Math.cos(w) * 25.2, Y + Math.sin(w) * 25.2, 0.5 + t * 1.3); st(c, "#ffe9a8", 0.4); c.globalAlpha = 1; }
        S.scheibe(c, X + Math.sin(V.z * 41) * zit, Y + Math.cos(V.z * 37) * zit, Z.braun, 0.98, 0.98, 0.3);
        if (Z.aus < 0) for (let i = 0; i < 5; i += 1) { c.globalAlpha = 0.8; c.fillStyle = "#26211f"; schein(c, "30,26,24", X - 12 + i * 6, Y - 6 - V.nach * 40 - i * 4, 14 + V.nach * 16, 0.8); }
      } else {
        const t = V.nach / 0.42, y = Y - Math.sin(Math.min(1, t) * Math.PI) * 30, dr = Math.cos(Math.min(1, t) * Math.PI);
        ell(c, X, Y, 20 - 6 * Math.sin(Math.min(1, t) * Math.PI), 19, "rgba(0,0,0,.35)");
        S.scheibe(c, X, y, dr > 0 ? 0.1 : Z.braun, 1 + (Y - y) * 0.006, Math.max(0.06, Math.abs(dr)), 0.3);
      }
      // Dampf
      const dk = S.dampf(); for (let i = 0; i < 6; i += 1) { const t = (V.z * 0.7 + i / 6) % 1; c.globalAlpha = Math.sin(t * Math.PI) * 0.8 * klemm(Z.braun * 1.6, 0, 1); const g = 9 + t * 15; c.drawImage(dk, X - 16 + i * 6 + Math.sin(V.z * 2 + i) * 3 - g / 2, Y - 2 - t * 40 - g / 2, g, g); c.globalAlpha = 1; }
      // Die Bräunungstafel: Der Zeiger steigt, golden ist die Mitte.
      const x = 88, y0 = 80, h = 62, v = (b) => y0 - klemm(b / 1.32, 0, 1) * h;
      rd(c, x - 2, y0 - h - 3, 11, h + 6, 2, "#fff8e6"); rd(c, x - 1.2, y0 - h - 2.2, 9.4, h + 4.4, 1.4, "#b98336");
      re(c, x, y0 - h, 7, h, "#3a2012"); re(c, x, v(1 - Z.tol), 7, y0 - v(1 - Z.tol), "#f3e2a4"); re(c, x, v(0.5), 7, v(0.0) - v(0.5), "#f8f0cd"); re(c, x, v(1 + Z.tol), 7, v(1 - Z.tol) - v(1 + Z.tol), "#ffb21f"); re(c, x, v(1) - 0.5, 7, 1, "#fff6c9");
      const n = v(Z.braun); vl(c, [x - 5.4, n - 2.8, x + 0.8, n, x - 5.4, n + 2.8], "#d9301f"); re(c, x, n - 0.45, 7, 0.9, "#d9301f");
      if (Math.abs(Z.braun - 1) < Z.tol && !Z.aus) { rd(c, x - 2, y0 - h - 3, 11, h + 6, 2); st(c, "#ff7a1f", 1.3); }
    },
  };

  // --- Wetterbericht: Computergrafik von 1992 ----------------------------------------------------
  const SCHWEIZ = [6, 57, 9, 50, 14, 47, 17, 41, 24, 36, 27, 30, 34, 27, 38, 22, 45, 24, 47, 20, 53, 18, 57, 21, 63, 20, 70, 23, 75, 27, 74, 34, 78, 39, 86, 39, 90, 43, 87, 49, 83, 48, 81, 53, 76, 52, 73, 58, 70, 55, 66, 58, 66, 66, 62, 70, 59, 63, 55, 60, 52, 55, 46, 60, 42, 66, 35, 69, 27, 66, 22, 58, 17, 56, 12, 60];
  BILD.wetter = {
    licht: [90, 170, 255],
    hg(c) {
      c.fillStyle = grad(c, 0, 0, 0, H, 0, "#0d2f8c", 0.6, "#1b63c9", 1, "#0a2466"); c.fillRect(0, 0, B, H);
      for (let i = 0; i < 12; i += 1) { re(c, 0, i * 8, B, 0.25, "rgba(255,255,255,.12)"); re(c, i * 9, 0, 0.25, H, "rgba(255,255,255,.12)"); }
      for (let i = 5; i > 0; i -= 1) { c.save(); c.translate(i * 0.45, i * 0.6); vl(c, SCHWEIZ, i === 5 ? "rgba(0,10,50,.5)" : "#1f6b2c"); c.restore(); }
      c.fillStyle = grad(c, 0, 18, 0, 70, 0, "#7bd35a", 0.55, "#4fae45", 1, "#2f8a4a"); vl(c, SCHWEIZ); c.fill(); st(c, "#c9f5a0", 0.6);
      // Berge und Seen, grob gerastert
      c.save(); vl(c, SCHWEIZ); c.clip(); const r = malWuerfel(141); for (let i = 0; i < 60; i += 1) { const x = 24 + r() * 62, y = 46 + r() * 20 - Math.abs(x - 50) * 0.08, h = 2 + r() * 3; vl(c, [x - h, y, x, y - h * 1.5, x + h, y], "#7d8f6a"); vl(c, [x - h * 0.4, y - h * 0.9, x, y - h * 1.5, x + h * 0.4, y - h * 0.9], "#fff"); } ell(c, 13, 57, 6, 1.6, "#3a9bf0", -0.4); ell(c, 60, 25, 3.6, 0.9, "#3a9bf0", 0.4); ell(c, 48, 38, 2.6, 1, "#3a9bf0", 0.6); c.restore();
      for (const [n, x, y] of [["Basel", 33, 25], ["Zürich", 57, 29], ["Bern", 37, 43], ["Genf", 10, 63], ["Chur", 76, 44], ["Lugano", 64, 73]]) { re(c, x - 0.8, y - 0.8, 1.6, 1.6, "#ffe14a"); text(c, n, x + 1.8, y + 0.2, 3, "#fff", NORMAL, "left", 800); }
      re(c, 0, 79, B, 11, "#ffcf1f"); re(c, 0, 79, B, 0.8, "#fff"); text(c, "WETTER", 4, 85, 6, "#0d2f8c", FETT, "left"); text(c, "MORGEN SONNIG?", 96, 85, 4, "#0d2f8c", NORMAL, "right", 800);
      // Der Wetterfrosch vom Studio
      const x = 91; rd(c, x - 6, 62, 12, 18, 3, "#6b2f86"); vl(c, [x - 2, 62, x + 2, 62, x, 69], "#fff"); vl(c, [x - 0.7, 63, x + 0.7, 63, x + 0.9, 70, x, 71.4, x - 0.9, 70], "#ffcf1f"); kr(c, x, 56.6, 4.6, "#f0c39c"); c.beginPath(); c.arc(x, 55.4, 4.9, Math.PI, TAU); c.fillStyle = "#c9b38a"; c.fill(); rd(c, x - 3.7, 55.4, 3.2, 2.5, 0.8); st(c, "#2a1a30", 0.5); rd(c, x + 0.5, 55.4, 3.2, 2.5, 0.8); st(c, "#2a1a30", 0.5); kr(c, x - 2.1, 56.7, 0.5, "#1a1020"); kr(c, x + 2.1, 56.7, 0.5, "#1a1020"); ell(c, x, 59.2, 2, 0.6, "#8a5a3a"); str(c, x - 5, 65, x - 13, 58, "#6b2f86", 2.6, x - 11, 66); kr(c, x - 13, 57.4, 1.4, "#f0c39c");
    },
    wolke: (ri) => vorrat(`wetter:w${ri}`, 46, 36, (c) => {
      const form = (f, dx, dy) => { c.beginPath(); c.arc(12 + dx, 17 + dy, 8, 0, TAU); c.arc(23 + dx, 12 + dy, 10.6, 0, TAU); c.arc(34 + dx, 17 + dy, 8.4, 0, TAU); c.rect(12 + dx, 14 + dy, 22, 11); c.fillStyle = f; c.fill(); };
      form("rgba(0,10,50,.45)", 1.2, 1.6); form("#5a6a92", 0, 0.8); form("#8c9cc4", 0, 0); c.save(); c.beginPath(); c.arc(22, 10, 8, 0, TAU); c.arc(12, 15, 5.4, 0, TAU); c.fillStyle = "#b5c2e2"; c.fill(); c.restore();
      const w = { re: 0, ru: Math.PI / 2, li: Math.PI, ho: -Math.PI / 2 }[ri];
      c.save(); c.translate(23, 15.6); c.rotate(w); vl(c, [-8.6, -3.4, 0.6, -3.4, 0.6, -8, 10, 0, 0.6, 8, 0.6, 3.4, -8.6, 3.4], "#0a1e5e"); vl(c, [-7.6, -2.3, 1.7, -2.3, 1.7, -5.7, 8.3, 0, 1.7, 5.7, 1.7, 2.3, -7.6, 2.3], "#ffe14a"); c.restore();
    }),
    sonne: () => vorrat("wetter:sonne", 30, 30, (c) => { for (let i = 0; i < 12; i += 1) { const w = (i / 12) * TAU; vl(c, [15 + Math.cos(w - 0.13) * 9, 15 + Math.sin(w - 0.13) * 9, 15 + Math.cos(w) * 14, 15 + Math.sin(w) * 14, 15 + Math.cos(w + 0.13) * 9, 15 + Math.sin(w + 0.13) * 9], "#ffb01f"); } c.fillStyle = rgrad(c, 12, 12, 1, 9, 0, "#fff6b0", 1, "#ffcf1f"); kr(c, 15, 15, 8.4); c.fill(); }),
    vorher(Z) { for (const o of Z.wolken) BILD.wetter.wolke(o.ri); BILD.wetter.sonne(); },
    mal(c, Z, V) {
      const S = BILD.wetter;
      const letzte = Z.wolken[Math.max(0, Z.i - 1)];
      if (Z.i >= Z.wolken.length || Z.aus > 0) dreh(c, S.sonne(), letzte.x, letzte.y + 2, V.nach * 2, federn(V.nach / 0.3) * 1.2);
      // Wartende Wolken schimmern dahinter
      for (let i = Z.wolken.length - 1; i >= 0; i -= 1) {
        const o = Z.wolken[i], k = S.wolke(o.ri);
        if (o.weg >= 0) { const t = o.weg + (Z.aus ? V.nach : 0); if (t > 0.35) continue; const d = t * 260; c.globalAlpha = 1 - t / 0.35; leg(c, k, o.x - 23 + (o.ri === "re" ? d : o.ri === "li" ? -d : 0), o.y - 16 + (o.ri === "ru" ? d : o.ri === "ho" ? -d : 0)); c.globalAlpha = 1; continue; }
        if (i > Z.i + 1) continue;
        const dran = i === Z.i;
        if (!dran) { c.globalAlpha = 0.32; dreh(c, k, o.x, o.y + 2, 0, 0.62); c.globalAlpha = 1; continue; }
        const auf = Z.i ? klemm((Z.t - Z.seit) / 0.12, 0, 1) : 1, g = 0.72 + 0.28 * auf, wb = Math.sin(V.z * 7) * 0.7;
        for (let q = 0; q < 12; q += 1) { const t = (V.z * 1.9 + q * 0.083) % 1; str(c, o.x - 13 + (q * 7) % 27, o.y + 9 + t * 13, o.x - 14 + (q * 7) % 27, o.y + 12 + t * 13, `rgba(120,200,255,${1 - t})`, 0.7); }
        const nase = Z.aus < 0 ? Math.sin(V.nach * 40) * 2 * Math.max(0, 1 - V.nach * 2) : 0;
        dreh(c, k, o.x + nase + (o.ri === "re" ? wb : o.ri === "li" ? -wb : 0), o.y + 2 + (o.ri === "ru" ? wb : o.ri === "ho" ? -wb : 0), 0, g);
      }
    },
  };

  // --- Heisser Draht: Schulfernsehen am Oszilloskop -------------------------------------------------
  BILD.draht = {
    licht: [80, 255, 150],
    hg(c, Z) {
      c.fillStyle = rgrad(c, 50, 45, 10, 70, 0, "#0b3322", 0.7, "#052015", 1, "#020c08"); c.fillRect(0, 0, B, H);
      for (let i = 0; i <= 10; i += 1) { re(c, i * 10 - 0.1, 0, 0.25, H, "rgba(110,255,180,.14)"); re(c, 0, i * 9 - 0.1, B, 0.25, "rgba(110,255,180,.14)"); }
      for (let i = 0; i < 50; i += 1) re(c, i * 2, 44.6, 0.2, 0.9, "rgba(110,255,180,.3)");
      const zug = () => { c.beginPath(); for (let x = -2; x <= 102; x += 0.8) c.lineTo(x, KANAL.draht.drahtY(Z, x)); };
      zug(); st(c, "rgba(70,255,150,.07)", 13); zug(); st(c, "rgba(70,255,150,.13)", 7); zug(); st(c, "rgba(90,255,170,.4)", 3); zug(); st(c, "#d8ffe8", 1.1);
      const xz = Z.x1; c.setLineDash([1.6, 1.6]); str(c, xz, 14, xz, 80, "rgba(140,255,200,.8)", 0.6); c.setLineDash([]); text(c, "ZIEL", xz, 84, 3.6, "#8affc0", TIPP, "center", 700);
      text(c, "VERSUCH 7 · 5000 V", 6, 84, 3.4, "rgba(140,255,200,.75)", TIPP, "left", 700);
    },
    mal(c, Z, V) {
      const x = Z.x, y = Z.y, nah = Z.nah, r = Z.rad;
      const f = Z.aus < 0 ? "#ffffff" : nah > 0.62 ? "#fff27a" : "#c8ffe0";
      // Der durchlaufene Draht glüht heller
      c.beginPath(); for (let q = Math.max(0, x - 26); q <= x; q += 1.6) c.lineTo(q, KANAL.draht.drahtY(Z, q)); st(c, "rgba(170,255,210,.5)", 2.2);
      schein(c, nah > 0.62 ? "255,230,90" : "90,255,170", x, y, r * 2.3, 0.55);
      // Hinterer und vorderer Bogen des Rings
      c.beginPath(); c.ellipse(x, y, r * 0.42, r, 0, 0, TAU); st(c, "rgba(90,255,170,.3)", 3.6); c.beginPath(); c.ellipse(x, y, r * 0.42, r, 0, 0, TAU); st(c, f, 1.4);
      str(c, x, y + r, x, y + r + 13, "rgba(90,255,170,.35)", 4); str(c, x, y + r, x, y + r + 13, f, 1.6); kr(c, x, y + r + 14, 1.8, f);
      if ((nah > 0.55 || Z.aus < 0)) {
        const dy = KANAL.draht.drahtY(Z, x), o = Math.sign(dy - y) || 1, n = Z.aus < 0 ? 9 : 2;
        for (let i = 0; i < n; i += 1) { let px = x, py = dy; c.beginPath(); c.moveTo(px, py); const w = o * Math.PI / 2 + (i - n / 2) * 0.6; for (let q = 0; q < 4; q += 1) { px += Math.cos(w) * 2.4 + Math.sin(V.z * 90 + i * 7 + q * 5) * 1.9; py += Math.sin(w) * 2.4 + Math.cos(V.z * 77 + i * 5 + q * 3) * 1.6; c.lineTo(px, py); } st(c, Z.aus < 0 ? "#fff" : "#fff6b0", 0.7); }
        if (Z.aus < 0) schein(c, "220,255,235", x, dy, 40, Math.max(0, 1 - V.nach * 2.4));
      }
      if (Z.aus > 0) for (let i = 0; i < 3; i += 1) { const t = V.nach * 1.8 - i * 0.16; if (t > 0 && t < 1) { c.globalAlpha = 1 - t; kr(c, x, y, 6 + t * 40); st(c, "#8affc0", 0.8); c.globalAlpha = 1; } }
    },
  };

  // --- Blitzfänger: Tusche auf Reispapier -----------------------------------------------------------------
  BILD.blitz = {
    licht: [225, 225, 215],
    hg(c) {
      c.fillStyle = grad(c, 0, 0, 0, H, 0, "#d9d5c6", 0.5, "#efece0", 1, "#e2dccb"); c.fillRect(0, 0, B, H);
      const r = malWuerfel(151);
      for (let i = 0; i < 340; i += 1) { const x = r() * 100, y = r() * 90; str(c, x, y, x + r() * 3 - 1.5, y + r() * 1.4 - 0.7, "rgba(120,110,80,.12)", 0.18); }
      const berg = (yb, hoch, f, a, n) => { c.save(); c.globalAlpha = a; for (let q = 0; q < 3; q += 1) { const g = grad(c, 0, yb - hoch, 0, yb + 6, 0, f, 0.55, f, 1, "rgba(60,64,72,0)"); c.beginPath(); c.moveTo(-4, yb + 8); let x = -4; const w = malWuerfel(n); while (x < 104) { const b = 14 + w() * 16, h = hoch * (0.4 + w() * 0.6); c.quadraticCurveTo(x + b * 0.4 + q * 0.4, yb - h - q * 0.6, x + b, yb - h * 0.2 + w() * 3); x += b; } c.lineTo(104, yb + 8); c.closePath(); c.fillStyle = g; c.fill(); } c.restore(); };
      berg(56, 34, "#8d94a0", 0.16, 152); berg(64, 26, "#5a616e", 0.2, 153); berg(72, 17, "#30353f", 0.26, 154);
      // Boden mit breitem Pinsel, Kiefer am Rand
      c.save(); c.globalAlpha = 0.88; for (let i = 0; i < 9; i += 1) { c.beginPath(); c.moveTo(-3, 79.6 + i * 0.4); c.bezierCurveTo(26, 78 + r() * 2, 66, 81 + r() * 2, 103, 78.6 + r() * 1.6); st(c, `rgba(22,24,30,${0.24})`, 1.6 + r() * 1.6); } c.restore();
      const g = grad(c, 0, 80, 0, 90, 0, "rgba(40,44,52,.45)", 1, "rgba(40,44,52,.08)"); c.fillStyle = g; c.fillRect(0, 80, B, 10);
      c.beginPath(); c.moveTo(4, 80); c.bezierCurveTo(9, 68, 2, 60, 9, 48); st(c, "#1c1f26", 1.9); for (const [x, y, w] of [[4, 47, 9], [11, 52, 8], [2, 58, 7], [9, 43, 6]]) for (let i = 0; i < 16; i += 1) { const a = Math.PI + (i / 15) * Math.PI; str(c, x + w / 2, y, x + w / 2 + Math.cos(a) * w * 0.62, y + Math.sin(a) * w * 0.34, "rgba(24,30,34,.75)", 0.35); }
      rd(c, 91, 8, 6, 17, 0.5); c.fillStyle = "#c8281e"; c.fill(); text(c, "雷", 94, 13, 5, "#efece0", SERIF, "center", 700); text(c, "電", 94, 20, 5, "#efece0", SERIF, "center", 700);
    },
    wolke: () => vorrat("blitz:wolke", 56, 30, (c) => {
      const r = malWuerfel(157);
      for (let i = 0; i < 60; i += 1) { const w = r() * TAU, d = Math.sqrt(r()), x = 28 + Math.cos(w) * d * 19, y = 13 + Math.sin(w) * d * 6.4, q = 3.4 + r() * 5; c.fillStyle = rgrad(c, x, y, q * 0.2, q, 0, `rgba(26,29,38,${0.12 + r() * 0.24})`, 0.8, "rgba(30,34,44,.15)", 1, "rgba(30,34,44,0)"); c.fillRect(x - q, y - q, q * 2, q * 2); }
      for (let i = 0; i < 7; i += 1) { const x = 11 + i * 5.6; c.beginPath(); c.arc(x, 14 - Math.sin(i * 0.55) * 5.4, 4.2 + (i % 3), Math.PI * 0.9, Math.PI * 1.9); st(c, "rgba(16,18,24,.85)", 0.9); }
      c.beginPath(); c.moveTo(8, 19); c.bezierCurveTo(16, 23, 24, 19, 28, 24); c.bezierCurveTo(33, 19, 42, 23, 49, 18.4); st(c, "rgba(16,18,24,.9)", 1.3);
    }),
    moench: () => vorrat("blitz:m", 22, 50, (c) => {
      // Der Stab ist 36 hoch, die Spitze bei (11, 10)
      str(c, 11, 14, 11, 46, "#2a2c33", 1); for (let i = 0; i < 5; i += 1) re(c, 10, 18 + i * 5.4, 2, 0.5, "#efece0"); vl(c, [9.4, 15.4, 12.6, 15.4, 11, 10], "#c8281e"); str(c, 11, 16, 14.6, 20.4, "#c8281e", 0.7); str(c, 11, 16, 13.6, 22, "#c8281e", 0.5);
      vl(c, [2, 48, 13.4, 48, 10.4, 30.6, 5.4, 30.6], "#1a1c23"); str(c, 4.6, 46, 7, 32, "rgba(239,236,224,.5)", 0.4); str(c, 8.4, 47, 8.6, 34, "rgba(239,236,224,.35)", 0.4); str(c, 8, 33, 11, 34.6, "#1a1c23", 2.2, 10.6, 37.6); kr(c, 11, 34.6, 1, "#e6cfa8"); re(c, 3.4, 39, 8.6, 1.2, "#c8281e");
      kr(c, 7.8, 28.2, 2.3, "#e6cfa8"); vl(c, [1.4, 28.4, 14.2, 28.4, 7.8, 22.6], "#2a2c33"); vl(c, [2.6, 28, 7.8, 23.6, 7, 28], "rgba(239,236,224,.25)");
    }),
    vorher() { BILD.blitz.wolke(); BILD.blitz.moench(); },
    mal(c, Z, V) {
      const S = BILD.blitz, s = Z.schlag[Math.min(Z.i, Z.schlag.length - 1)];
      const wx = KANAL.blitz.wolkeX(Z, Z.t), vorZeit = s ? s.t - Z.t : 9, lad = Z.aus ? 0 : klemm(1 - vorZeit / 1, 0, 1);
      // Regen als feine Striche
      for (let i = 0; i < 26; i += 1) { const t = (V.z * 2.1 + i * 0.0385) % 1, x = (i * 37.7) % 104; str(c, x - t * 6, t * 96 - 6, x - t * 6 - 0.8, t * 96, "rgba(40,46,58,.28)", 0.3); }
      ell(c, wx, 80.4, Z.tol, 1.5, `rgba(200,40,30,${0.12 + lad * 0.4})`);
      leg(c, S.moench(), Z.x - 11, 33.4 + (Math.abs(Z.will - Z.x) > 1 ? Math.abs(Math.sin(V.z * 22)) * -0.9 : 0));
      if (lad > 0.1) schein(c, "200,40,30", wx, 24, 11 + lad * 10, lad * 0.6);
      leg(c, S.wolke(), wx - 28 + (lad > 0.6 ? Math.sin(V.z * 70) * 0.5 : 0), 5);
      const t = Z.aus ? V.nach : Z.t - Z.fang;
      if (t >= 0 && t < 0.42 && (Z.aus || Z.fang > 0)) {
        const o = Z.schlag[Z.aus < 0 ? Z.i : Z.i - 1] || s, fehl = Z.aus < 0;
        const bx = o.x, zx = fehl ? o.x : Z.x, zy = fehl ? 80 : 44;
        if (t < 0.06) { c.globalAlpha = 0.75; re(c, 0, 0, B, H, "#fffdf4"); c.globalAlpha = 1; }
        c.globalAlpha = 1 - t / 0.42; const L = [bx, 25], n = fehl ? 9 : 6; for (let i = 1; i <= n; i += 1) { const k = i / n, q = i < n ? (i % 2 ? 1 : -1) * (2.6 + Math.sin(i * 12.9 + bx) * 1.5) : 0; L.push(lerp(bx, zx, k) + q, lerp(25, zy, k) - (i % 2 && i < n ? 2.2 : 0)); }
        c.lineJoin = "miter"; const zug = (P, w, f) => { c.beginPath(); c.moveTo(P[0], P[1]); for (let i = 2; i < P.length; i += 2) c.lineTo(P[i], P[i + 1]); c.strokeStyle = f; c.lineWidth = w; c.lineCap = "round"; c.stroke(); };
        const ast = (i, s) => [L[i], L[i + 1], L[i] + s * 5, L[i + 1] + 4, L[i] + s * 4, L[i + 1] + 7, L[i] + s * 10, L[i + 1] + 13]; for (const [w, f] of [[3.2, "#15171d"], [1.5, "#c8281e"], [0.5, "#fff6e0"]]) { zug(L, w, f); if (w > 1) { zug(ast(4, 1), w * 0.5, f); zug(ast(6, -1), w * 0.45, f); } } c.lineJoin = "round";
        if (!fehl) for (let i = 0; i < 9; i += 1) { const w = i * 0.7; str(c, zx + Math.cos(w) * (3 + t * 14), zy + Math.sin(w) * (3 + t * 14), zx + Math.cos(w) * (6 + t * 30), zy + Math.sin(w) * (6 + t * 30), "#c8281e", 0.8); } else for (let i = 0; i < 10; i += 1) { const q = (i - 4.5) * 2; kr(c, bx + q * (1 + t * 5), 79 - t * (60 - Math.abs(q) * 4) + t * t * 160, 1.5, "#1a1c23"); }
        c.globalAlpha = 1;
      }
    },
  };

  // --- Western: Stummfilm in Sepia -----------------------------------------------------------------------------
  BILD.western = {
    licht: [255, 200, 130],
    hg(c) {
      c.fillStyle = grad(c, 0, 0, 0, 62, 0, "#8a5a2c", 0.5, "#d9a45c", 1, "#f7dca0"); c.fillRect(0, 0, B, H);
      c.fillStyle = rgrad(c, 50, 47, 3, 40, 0, "#fff6d6", 0.25, "rgba(255,238,190,.7)", 1, "rgba(255,220,150,0)"); c.fillRect(0, 0, B, 80);
      vl(c, [0, 56, 10, 50, 10, 44, 20, 44, 21, 50, 34, 54, 44, 53, 60, 55, 74, 51, 75, 41, 87, 41, 88, 50, 100, 54, 100, 60, 0, 60], "#a9743a");
      c.fillStyle = grad(c, 0, 57, 0, H, 0, "#e8bd78", 1, "#8a5626"); c.fillRect(0, 57, B, 34);
      const r = malWuerfel(161); for (let i = 0; i < 60; i += 1) { const y = 59 + r() * 30; str(c, 50 + (r() - 0.5) * y * 1.5, y, 50 + (r() - 0.5) * y * 1.7, y + 0.6, "rgba(90,50,18,.35)", 0.4); }
      // Die Strasse: Häuser im Fluchtpunkt
      const haus = (s, x0, x1, h0, h1, f, name) => { const X = (x) => (s ? 100 - x : x); vl(c, [X(x0), 90 - x0 * 0.4 + 2, X(x0), h0, X(x1), h1, X(x1), 58 + (30 - x1) * 0.5], f); c.save(); if (name) { c.translate(X((x0 + x1) / 2), (h0 + h1) / 2 + 9); c.transform(1, (s ? -1 : 1) * (h1 - h0) / (x1 - x0) * 0.9, 0, 1, 0, 0); rd(c, -(x1 - x0) * 0.42, -3, (x1 - x0) * 0.84, 6, 0.4, "#e8c890"); text(c, name, 0, 0.2, 4.2, "#3a200c", SERIF, "center", 700); } c.restore(); for (let i = 0; i < 2; i += 1) { const a = lerp(x0, x1, 0.14 + i * 0.46), b = lerp(x0, x1, 0.42 + i * 0.44), ya = lerp(h0, h1, 0.2 + i * 0.44) + 19, yb = lerp(h0, h1, 0.44 + i * 0.44) + 18; vl(c, [X(a), ya, X(b), yb, X(b), yb + 12 - i * 4, X(a), ya + 14 - i * 4], "#2a1608"); vl(c, [X(a) + (s ? -0.6 : 0.6), ya + 1, X(b) + (s ? 0.6 : -0.6), yb + 1, X(b) + (s ? 0.6 : -0.6), yb + 5 - i, X(a) + (s ? -0.6 : 0.6), ya + 6 - i], "#ffd98a"); } };
      haus(0, 0, 17, 4, 21, "#5f3714", "SALOON"); haus(0, 17, 28, 27, 37, "#7a4a1e", ""); haus(1, 0, 17, 7, 23, "#54300f", "BANK"); haus(1, 17, 28, 25, 36, "#744418", "");
      vl(c, [0, 47, 17, 47.6, 17, 49.4, 0, 50], "#3a200c"); vl(c, [100, 49, 83, 48.6, 83, 50.4, 100, 52], "#3a200c"); for (const x of [2, 15, 98, 85]) re(c, x - 0.6, 48, 1.2, 36 - Math.abs(50 - Math.abs(x - 50)) * 0.2, "#3a200c");
      // Der Glockenturm in der Mitte
      re(c, 41.6, 22, 1.8, 34, "#5f3714"); re(c, 56.6, 22, 1.8, 34, "#5f3714"); vl(c, [38, 23, 62, 23, 50, 10], "#4a2a0e"); vl(c, [40.6, 22, 59.4, 22, 50, 12.4], "#7a4a1e"); re(c, 39.6, 41, 20.8, 2, "#4a2a0e"); re(c, 41, 43, 18, 14, "#8a5726"); re(c, 41, 43, 18, 0.6, "#c98f4e");
    },
    glocke: () => vorrat("western:glocke", 14, 16, (c) => { re(c, 6.2, 0, 1.6, 3, "#3a200c"); kr(c, 7, 13.4, 1.5, "#3a200c"); c.beginPath(); c.moveTo(1.4, 12.6); c.quadraticCurveTo(3.4, 10.4, 3.4, 6.4); c.quadraticCurveTo(3.6, 2.2, 7, 2.2); c.quadraticCurveTo(10.4, 2.2, 10.6, 6.4); c.quadraticCurveTo(10.6, 10.4, 12.6, 12.6); c.closePath(); c.fillStyle = grad(c, 2, 0, 12, 0, 0, "#7a4a12", 0.35, "#ffe3a0", 1, "#7a4a12"); c.fill(); st(c, "#3a200c", 0.5); }),
    gegner: (hut) => vorrat(`western:geg${hut}`, 22, 28, (c) => { const N = "#2a1406"; str(c, 9.4, 17, 7.4, 26, N, 2.2); str(c, 12.6, 17, 14.6, 26, N, 2.2); vl(c, [6.6, 8.6, 15.4, 8.6, 16.6, 21.6, 5.4, 21.6], N); str(c, 7.4, 9.6, 4.6, 16.6, N, 1.8, 3.6, 13); str(c, 14.6, 9.6, 17.4, 16.6, N, 1.8, 18.4, 13); kr(c, 11, 6, 2.2, "#7a4a1e"); if (hut) { rd(c, 5.4, 3.8, 11.2, 1.2, 0.6, N); rd(c, 8, 0.6, 6, 3.8, 1, N); } }),
    hut: () => vorrat("western:hut", 14, 6, (c) => { rd(c, 0.6, 3.8, 12.8, 1.4, 0.6, "#2a1406"); rd(c, 3.6, 0.4, 6.8, 4, 1, "#2a1406"); }),
    huefte: (gezogen) => vorrat(`western:h${gezogen}`, 46, 72, (c) => {
      c.translate(0, 20);
      // Vorne gross: der eigene Gurt mit der Hand darüber
      const N = "#1c0d04"; vl(c, [16, 52, 12, 24, 15, 5, 22, -7, 34, -15, 46, -19, 46, 52], N); vl(c, [22, -7, 34, -15, 46, -19, 46, -15, 33, -10, 24, -3], "#5a3312"); vl(c, [17, 52, 13.4, 26, 46, 22, 46, 52], "#38200c");
      vl(c, [12.6, 17, 46, 12, 46, 19, 13, 24], "#6b3d16"); for (let i = 0; i < 8; i += 1) { rd(c, 25 + i * 2.7, 14.6 - i * 0.42, 1.7, 5.4, 0.7, "#e8c27a"); }
      vl(c, [14, 22, 24, 20.6, 24.6, 38, 17, 40], "#7a4a1e"); st(c, "#2a1406", 0.6);
      if (gezogen) { str(c, 34, -6, 11, 16, "#4a2a10", 7.4, 16, 3); vl(c, [2, 12.4, 13, 12.4, 13, 15.6, 2, 15.6], "#c9b18a"); rd(c, 7.4, 11.4, 5.4, 5.4, 1, "#8f7a56"); vl(c, [10, 15, 15, 15, 17, 22, 12.6, 23], "#4a2a10"); kr(c, 13, 17, 3.2, "#d9a56a"); } else { vl(c, [15.6, 14.4, 20.6, 13.4, 22.6, 20.6, 17.4, 21.4], "#c9b18a"); str(c, 35, -7, 15, 9, "#4a2a10", 7.4, 20, 0); for (let i = 0; i < 4; i += 1) str(c, 13.6 + i * 2.2, 10, 12.4 + i * 2.6, 15.4, "#d9a56a", 1.9); kr(c, 15.6, 9.4, 3.2, "#d9a56a"); }
    }),
    vorher() { const S = BILD.western; S.glocke(); S.gegner(0); S.gegner(1); S.hut(); S.huefte(0); S.huefte(1); },
    wort: (Z) => (Z.t >= Z.ts || Z.aus ? "ZIEH!" : null),
    mal(c, Z, V) {
      const S = BILD.western, seit = Z.t - Z.ts, laeutet = seit >= 0;
      if (laeutet && !Z.aus) { for (let i = 0; i < 12; i += 1) { const w = (i / 12) * TAU + V.z; c.globalAlpha = 0.8; vl(c, [50 + Math.cos(w - 0.07) * 10, 30 + Math.sin(w - 0.07) * 10, 50 + Math.cos(w) * 32, 30 + Math.sin(w) * 32, 50 + Math.cos(w + 0.07) * 10, 30 + Math.sin(w + 0.07) * 10], "#fff6d6"); c.globalAlpha = 1; } }
      const gl = laeutet ? Math.sin(seit * 22) * 0.75 : Math.sin(V.z * 1.4) * 0.03;
      c.save(); c.translate(50, 23.6); c.rotate(gl); leg(c, S.glocke(), -7, 0); c.restore();
      if (Z.stoer > 0) { const t = Z.t - Z.stoer; if (t > 0 && t < 1.7) { const x = -8 + t * 70, y = 67 - Math.abs(Math.sin(t * 7)) * 6; if (Z.stoerArt) { c.save(); c.translate(x, y); c.rotate(t * 11); for (let i = 0; i < 9; i += 1) { c.beginPath(); c.ellipse(0, 0, 4.6, 2 + (i % 4) * 0.9, i * 0.7, 0, TAU); st(c, "#5f3714", 0.45); } c.restore(); } else { const ky = 17 + Math.sin(t * 5) * 4, f = Math.sin(t * 24) * 3; c.beginPath(); c.moveTo(x - 5, ky - f); c.quadraticCurveTo(x - 2, ky - 1, x, ky); c.quadraticCurveTo(x + 2, ky - 1, x + 5, ky - f); st(c, "#1c0d04", 1.2); ell(c, x, ky + 0.3, 2, 0.8, "#1c0d04"); } } }
      ell(c, 50, 71.6, 8, 1.2, "rgba(40,20,6,.45)");
      const ohne = Z.aus > 0; leg(c, S.gegner(ohne ? 0 : 1), 39, 45);
      if (ohne) dreh(c, S.hut(), 50 + V.nach * 22, 47 - V.nach * 62 + V.nach * V.nach * 110, V.nach * 12);
      const jetzt = Z.aus > 0 || (Z.aus < 0 && Z.schuss > 0);
      leg(c, S.huefte(jetzt ? 1 : 0), 60 + (jetzt ? 0 : Math.sin(V.z * 2.4) * 0.5), 20);
      if (jetzt && V.nach < 0.12) { schein(c, "255,240,190", 61, 54, 17, 1); vl(c, [62, 54, 52, 50, 57, 54, 50, 56, 57, 56.6, 54, 62, 61, 57], "#fff6d6"); }
      if (Z.aus < 0 && Z.schuss < 0) { if (V.nach < 0.12) schein(c, "255,240,190", 45, 60, 13, 1); text(c, "PENG!", 30, 36, 9, "#fff6d6"); }
      // Kratzer im Film
      const kx = (Math.floor(V.z * 11) * 37.3) % 100; re(c, kx, 0, 0.22, H, "rgba(255,246,214,.5)"); if (Math.floor(V.z * 9) % 4 === 0) kr(c, (kx * 3) % 100, (kx * 7) % 90, 0.7, "rgba(40,20,6,.6)");
    },
  };

  // --- Tagesschau: die Fliege im Studio ----------------------------------------------------------------------------
  BILD.fliege = {
    licht: [110, 160, 235],
    hg(c) {
      c.fillStyle = grad(c, 0, 0, 0, H, 0, "#12306e", 1, "#3f78b8"); c.fillRect(0, 0, B, H);
      c.save(); c.globalAlpha = 0.5; for (const k of [[4, 22, 18, 12, 24, 22, 20, 34, 13, 40, 10, 30], [17, 42, 25, 44, 24, 56, 19, 66, 15, 52], [66, 18, 76, 12, 96, 14, 99, 26, 90, 34, 82, 30, 74, 32, 68, 26], [70, 36, 80, 37, 82, 50, 76, 60, 70, 46], [88, 50, 97, 49, 98, 57, 90, 58]]) vl(c, k, "#7fb2e6"); c.restore();
      for (let i = 0; i < 12; i += 1) re(c, 0, i * 7.5, B, 0.25, "rgba(255,255,255,.14)"); for (let i = 1; i < 10; i += 1) re(c, i * 10, 0, 0.25, H, "rgba(255,255,255,.14)");
      rd(c, 70, 9, 25, 9, 0.6, "#0d1f4c"); text(c, "19:30", 82.5, 13.8, 6.6, "#fff", TIPP, "center", 700);
      // Der Sprecher: Anzug, Krawatte, Schnauz
      c.beginPath(); c.moveTo(14, 84); c.bezierCurveTo(16, 62, 30, 58, 42, 55); c.lineTo(58, 55); c.bezierCurveTo(70, 58, 84, 62, 86, 84); c.closePath(); c.fillStyle = grad(c, 0, 55, 0, 84, 0, "#5b4a3c", 1, "#3a2d24"); c.fill();
      vl(c, [42, 55, 50, 73, 58, 55, 54, 50, 46, 50], "#f6f4ec"); vl(c, [48.4, 57, 51.6, 57, 53.6, 74, 50, 78, 46.4, 74], "#b8322c"); for (let i = 0; i < 4; i += 1) str(c, 47.6, 62 + i * 4, 52.4, 60 + i * 4, "#ffcf6b", 0.8); vl(c, [42, 55, 34, 60, 47.6, 80, 50, 76], "#6b584a"); vl(c, [58, 55, 66, 60, 52.4, 80, 50, 76], "#6b584a");
      re(c, 45, 45, 10, 9, "#d9a883"); ell(c, 36.6, 37, 2.4, 3.6, "#e3b38c"); ell(c, 63.4, 37, 2.4, 3.6, "#e3b38c"); c.beginPath(); c.ellipse(50, 35.6, 13.4, 16, 0, 0, TAU); c.fillStyle = rgrad(c, 45, 29, 3, 22, 0, "#f8d6b4", 1, "#dda983"); c.fill();
      c.beginPath(); c.moveTo(36.4, 33); c.bezierCurveTo(34, 14, 46, 14.6, 52, 15.4); c.bezierCurveTo(64, 14, 67, 24, 63.8, 34); c.bezierCurveTo(63, 26, 58, 23.6, 52, 24); c.bezierCurveTo(44, 24.6, 38, 25, 36.4, 33); c.fillStyle = "#4a2c17"; c.fill(); str(c, 41, 21, 55, 18, "rgba(255,220,170,.28)", 1.2);
      ell(c, 50, 40, 1.9, 2.5, "#d39a72"); c.beginPath(); c.moveTo(42.4, 45.4); c.quadraticCurveTo(46, 41, 50, 42.8); c.quadraticCurveTo(54, 41, 57.6, 45.4); c.quadraticCurveTo(50, 46, 42.4, 45.4); c.fillStyle = "#4a2c17"; c.fill();
      // Das Pult mit den Blättern
      re(c, 0, 79, B, 11, "#0d1f4c"); re(c, 0, 79, B, 1, "#e8eefc"); vl(c, [38, 79.6, 60, 79.6, 63, 86, 35, 86], "#f6f4ec"); for (let i = 0; i < 3; i += 1) re(c, 39, 81.2 + i * 1.6, 20, 0.4, "#9aa3b8");
    },
    patsche: () => vorrat("fliege:p", 26, 50, (c) => { re(c, 12.3, 20, 1.4, 30, "#d8dde8"); rd(c, 2, 1, 22, 21, 3, "#ff5a28"); rd(c, 4, 3, 18, 17, 2, "#ff7d4a"); for (let i = 0; i < 6; i += 1) { re(c, 4, 4.6 + i * 2.8, 18, 0.7, "#c23c10"); re(c, 5 + i * 3, 3, 0.7, 17, "#c23c10"); } }),
    vorher() { BILD.fliege.patsche(); },
    mal(c, Z, V) {
      const S = BILD.fliege, o = KANAL.fliege.ort(Z, Z.t, S.o || (S.o = {}));
      // Augen und Brille folgen der Fliege
      const zu = Z.aus > 0 && V.nach < 0.3 && Math.hypot(Z.hx - 50, Z.hy - 34) < 20;
      for (const s of [-1, 1]) { const x = 50 + s * 6; ell(c, x, 35.4, 3.7, zu ? 0.5 : 2.9, "#fff"); if (!zu) { const w = Math.atan2(o.y - 35.4, o.x - x), d = Math.min(1.5, Math.hypot(o.x - x, o.y - 35.4) * 0.14); kr(c, x + Math.cos(w) * d, 35.4 + Math.sin(w) * d, 1.4, "#2a1a10"); } rd(c, x - 4.9, 31.4, 9.8, 8, 2); st(c, "#2a1a10", 1); str(c, x - 4, 28.4 - (o.sitzt ? 1.4 : 0), x + 4, 28.2 - (o.sitzt ? 1 : 0), "#4a2c17", 1.4); }
      str(c, 48.9, 34.6, 51.1, 34.6, "#2a1a10", 1);
      ell(c, 50, 47.9, 2.2 + Math.sin(V.z * 13) * 0.6, Z.aus ? 2.4 : 0.8 + Math.abs(Math.sin(V.z * 9)) * 1.1, "#7a2a22");
      // Die Fliege
      const weg0 = Z.aus > 0;
      if (!weg0) {
        const x = o.x, y = o.y - (Z.aus < 0 ? V.nach * 60 : 0);
        if (o.sitzt && !Z.aus) { const p = 1 + Math.sin(V.z * 20) * 0.08; c.beginPath(); c.arc(x, y, 7.4 * p, 0, TAU); st(c, "#fff27a", 1.1); }
        c.save(); c.translate(x, y); c.rotate(o.sitzt ? 0 : Math.sin(V.z * 6) * 0.5); c.scale(1.25, 1.25);
        const f = o.sitzt ? 0.35 : Math.abs(Math.sin(V.z * 70));
        c.globalAlpha = 0.75; ell(c, -2.3, -1.4, 2.7, 0.8 + f * 1.3, "#e6f2ff", 0.6); ell(c, 2.3, -1.4, 2.7, 0.8 + f * 1.3, "#e6f2ff", -0.6); c.globalAlpha = 1;
        ell(c, 0, 0.6, 1.7, 2.6, "#1d2430"); kr(c, 0, -2, 1.4, "#1d2430"); kr(c, -0.8, -2.4, 0.7, "#d9332c"); kr(c, 0.8, -2.4, 0.7, "#d9332c"); if (o.sitzt) for (const s of [-1, 1]) { str(c, s, 0, s * 3, 1.6, "#1d2430", 0.35); str(c, s, 1.4, s * 2.8, 3.6, "#1d2430", 0.35); } c.restore();
        if (!o.sitzt) for (let i = 1; i < 5; i += 1) { const q = KANAL.fliege.ort(Z, Math.max(0, Z.t - i * 0.05), S.q || (S.q = {})); kr(c, q.x, q.y, 0.35, "rgba(255,255,255,.7)"); }
      }
      if (Z.aus && Z.klatsch >= 0) {
        const t = V.nach, k = t < 0.07 ? 1.5 - t * 7 : 1, y = Z.hy + (t > 0.32 ? (t - 0.32) * 160 : 0);
        dreh(c, S.patsche(), Z.hx, y + 13 * k, 0, k); if (t < 0.25) for (let i = 0; i < 8; i += 1) { const w = i * 0.785; str(c, Z.hx + Math.cos(w) * 15, Z.hy + Math.sin(w) * 14, Z.hx + Math.cos(w) * (17 + t * 40), Z.hy + Math.sin(w) * (16 + t * 40), "#fff", 1.2); }
      }
    },
  };

  // --- Der rote Knopf: Hochglanz ------------------------------------------------------------------------------------
  BILD.knopf = {
    licht: [255, 80, 70],
    hg(c, Z) {
      c.fillStyle = rgrad(c, 50, 40, 6, 72, 0, "#ffe9d6", 0.4, "#ffb79a", 1, "#8a1f3a"); c.fillRect(0, 0, B, H);
      for (let i = 0; i < 18; i += 1) { c.globalAlpha = 0.16; const a = (i / 18) * TAU; vl(c, [50, 48, 50 + Math.cos(a) * 100, 48 + Math.sin(a) * 100, 50 + Math.cos(a + 0.17) * 100, 48 + Math.sin(a + 0.17) * 100], "#fff"); c.globalAlpha = 1; }
      // Das Pult mit Warnstreifen
      ell(c, 50, 82, 47, 7, "rgba(60,0,20,.35)"); vl(c, [13, 82, 87, 82, 79, 60, 21, 60], "#2a2d38"); vl(c, [21, 60, 79, 60, 77.4, 56.6, 22.6, 56.6], "#565b6c"); c.save(); vl(c, [13, 82, 87, 82, 84.6, 75, 15.4, 75]); c.clip(); for (let i = 0; i < 16; i += 1) vl(c, [8 + i * 6, 84, 11 + i * 6, 84, 15 + i * 6, 74, 12 + i * 6, 74], "#ffcf1f"); c.restore(); vl(c, [13, 82, 87, 82, 86, 87, 14, 87], "#1a1c24");
      ell(c, 50, 60, 27.5, 8.4, "#14161d"); c.fillStyle = grad(c, 22, 0, 78, 0, 0, "#7d8396", 0.3, "#f2f5fb", 0.7, "#8d93a6", 1, "#3b3f4e"); ell(c, 50, 58.6, 26, 7.6); c.fill(); ell(c, 50, 58.4, 23, 6.4, "#23252f");
      const T = ["DRÜCK MICH!", "NUR EIN MAL!", "MERKT KEINER!"][Z.versuch];
      void T;
    },
    kuppel: () => vorrat("knopf:k", 46, 36, (c) => {
      c.beginPath(); c.moveTo(1.6, 26); c.bezierCurveTo(1.6, 6, 12, 1, 23, 1); c.bezierCurveTo(34, 1, 44.4, 6, 44.4, 26); c.bezierCurveTo(44, 32.6, 34, 34.6, 23, 34.6); c.bezierCurveTo(12, 34.6, 2, 32.6, 1.6, 26); c.closePath();
      c.fillStyle = rgrad(c, 16, 10, 1, 34, 0, "#ff9a8a", 0.25, "#f5302c", 0.7, "#b3091a", 1, "#5e0010"); c.fill();
      c.beginPath(); c.ellipse(16.4, 8.6, 9, 4.6, -0.4, 0, TAU); c.fillStyle = "rgba(255,255,255,.72)"; c.fill(); ell(c, 31, 6.8, 2.2, 1.2, "rgba(255,255,255,.6)", 0.4); c.beginPath(); c.arc(23, 19, 18.4, 0.35, 1.5); st(c, "rgba(255,190,170,.4)", 1.4);
    }),
    schild: (n) => vorrat(`knopf:s${n}`, 60, 20, (c) => { rd(c, 1.4, 2, 57.2, 13, 5, "rgba(90,0,30,.35)"); rd(c, 1, 1, 57.2, 13, 5, "#fff"); vl(c, [26, 13, 34, 13, 30, 19], "#fff"); text(c, ["DRÜCK MICH!", "NUR EIN MAL!", "MERKT KEINER!"][n], 29.6, 7.9, 6.6, "#d3122a"); }),
    vorher(Z) { BILD.knopf.kuppel(); BILD.knopf.schild(Z.versuch); },
    mal(c, Z, V) {
      const S = BILD.knopf, puls = Math.sin(V.z * 6), tief = Z.aus < 0 ? 7 * klemm(1 - Math.abs(V.nach - 0.06) * 4, 0.35, 1) : 0;
      schein(c, "255,70,50", 50, 46, 40, 0.35 + 0.18 * puls);
      dreh(c, S.kuppel(), 50, 43.4 + tief + puls * 0.3, 0, 1 + puls * 0.012, 1 - puls * 0.012 - tief * 0.03);
      const w = klemm(V.z * 3 - 1.4, 0, 1); if (!Z.aus && w > 0) dreh(c, S.schild(Z.versuch), 50, 18 + Math.sin(V.z * 5) * 0.8, Math.sin(V.z * 9) * 0.03, federn(w));
      // Eine Hand, die lockt
      if (!Z.aus) { const y = 26 + Math.abs(Math.sin(V.z * 5)) * -5; c.save(); c.translate(80, y + 12); c.rotate(-0.9); str(c, 0, 0, 0, 9, "#f0c39c", 3.4); rd(c, -4.6, 8, 11, 9, 3.6, "#f0c39c"); for (let i = 0; i < 3; i += 1) str(c, 1.4 + i * 2, 9.4, 1.4 + i * 2, 12.4, "#d99f76", 0.6); rd(c, -5.4, 16, 12.6, 9, 1.4, "#2456a8"); re(c, -5.4, 16, 12.6, 1.8, "#fff"); c.restore(); }
      if (Z.aus < 0) { for (let i = 0; i < 10; i += 1) { const a = (i / 10) * TAU, d = 24 + V.nach * 60; vl(c, [50 + Math.cos(a - 0.1) * d * 0.7, 44 + Math.sin(a - 0.1) * d * 0.6, 50 + Math.cos(a) * d * 1.3, 44 + Math.sin(a) * d * 1.1, 50 + Math.cos(a + 0.1) * d * 0.7, 44 + Math.sin(a + 0.1) * d * 0.6], i % 2 ? "#ffcf1f" : "#fff"); } text(c, "BUMM!", 50, 24, 13, "#fff"); }
    },
  };
