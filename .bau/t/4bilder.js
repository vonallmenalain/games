
  // --- Skispringen: Steindruck-Plakat ------------------------------------------------
  BILD.schanze = {
    licht: [240, 235, 215],
    // Ein Punkt auf der Schanze (k: 0 oben, 1 an der Kante) und ihre Neigung.
    x: (k) => 7 + 61 * k, y: (k) => 62 - 44 * Math.max(0, 1 - k) ** 1.75 - (k > 1 ? (k - 1) * 8 : 0),
    winkel(k) { const S = BILD.schanze; return Math.atan2(S.y(k + 0.02) - S.y(k - 0.02), 61 * 0.04); },
    hg(c, Z) {
      const S = BILD.schanze, r = malWuerfel(61);
      re(c, 0, 0, B, H, "#f3e4c4");
      // Die rote Sonne mit Strahlen
      for (let i = 0; i < 24; i += 1) { const a = (i / 24) * TAU, b = a + 0.13; vl(c, [76, 24, 76 + Math.cos(a) * 120, 24 + Math.sin(a) * 120, 76 + Math.cos(b) * 120, 24 + Math.sin(b) * 120], "#f7d9a0"); }
      kr(c, 76, 24, 12, "#e4482f");
      vl(c, [22, 62, 40, 27, 47, 36, 58, 17, 72, 40, 80, 33, 100, 58, 100, 70, 22, 70], "#7fb0c9"); vl(c, [40, 27, 47, 36, 45, 41, 41, 37, 37, 42, 34, 38.5], "#fdf6e4"); vl(c, [58, 17, 66, 30, 62, 33, 58, 28, 53, 33, 51, 28], "#fdf6e4"); vl(c, [80, 33, 88, 43, 83, 43, 80, 40, 77, 42, 75.5, 37], "#fdf6e4");
      vl(c, [10, 72, 30, 52, 48, 60, 66, 50, 84, 60, 100, 52, 100, 80, 10, 80], "#1f4e74");
      for (let i = 0; i < 26; i += 1) { const x = 20 + r() * 82, y = 66 + r() * 7, h = 5 + r() * 6; vl(c, [x - h * 0.3, y, x, y - h, x + h * 0.3, y], "#143651"); }
      // Auslauf mit Publikum
      c.beginPath(); c.moveTo(60, 74); c.bezierCurveTo(80, 68, 84, 88, 102, 88); c.lineTo(102, 92); c.lineTo(0, 92); c.lineTo(0, 84); c.lineTo(60, 80); c.closePath(); c.fillStyle = "#fdf6e4"; c.fill();
      for (let i = 0; i < 46; i += 1) { const x = 74 + r() * 28, y = 66 + r() * 9 + (x - 74) * 0.26; kr(c, x, y, 1.05, ["#e4482f", "#143651", "#f0a83a"][i % 3]); kr(c, x, y - 1.3, 0.62, "#f3d9b8"); }
      // Der Turm und die Spur
      c.beginPath(); c.moveTo(0, S.y(-0.12)); for (let k = -0.12; k <= 1.001; k += 0.04) c.lineTo(S.x(k), S.y(k)); c.lineTo(68, 72); c.lineTo(63, 92); c.lineTo(0, 92); c.closePath(); c.fillStyle = "#e4482f"; c.fill();
      c.save(); c.clip(); for (let i = -2; i < 16; i += 1) { c.beginPath(); c.moveTo(i * 9, 92); c.lineTo(i * 9 + 26, 20); st(c, "#b9301d", 1.1); c.beginPath(); c.moveTo(i * 9 + 26, 92); c.lineTo(i * 9, 20); st(c, "#b9301d", 1.1); } c.restore();
      const spur = (a, b, f, br, d) => { c.beginPath(); for (let k = a; k <= b + 0.001; k += 0.01) c.lineTo(S.x(k), S.y(k) + d); st(c, f, br, "butt"); };
      spur(-0.12, 1, "#fdf6e4", 3.4, 0.6); spur(-0.12, 1, "#143651", 0.5, 2.5);
      // Die Zone: Hier wird abgesprungen.
      const von = KANAL.schanze.ort(Z, Z.tk - Z.fenster); spur(von, 1, "#ffb32c", 3.4, 0.6);
      re(c, 67.4, 48, 0.9, 15, "#143651"); vl(c, [68.3, 48, 77, 50.4, 68.3, 53], "#e4482f"); re(c, S.x(von) - 0.4, S.y(von) - 9, 0.7, 9, "#143651"); vl(c, [S.x(von) - 0.4, S.y(von) - 9, S.x(von) - 6, S.y(von) - 7.2, S.x(von) - 0.4, S.y(von) - 5.4], "#ffb32c");
      text(c, "GRAND PRIX", 23, 80, 5.6, "#fdf6e4", FETT); text(c, "SKISPRINGEN · 1936", 23, 85.2, 2.8, "#fdf6e4", NORMAL, "center", 700);
      for (let i = 0; i < 500; i += 1) kr(c, r() * 100, r() * 90, 0.12 + r() * 0.16, r() < 0.5 ? "rgba(255,255,255,.35)" : "rgba(60,30,10,.13)");
    },
    springer(c, art) {
      const N = "#143651", R = "#fdf6e4";
      if (art === "flug") { str(c, -7, 2.6, 8.6, -1.2, "#e4482f", 0.9); str(c, -6, 4, 9, 1.6, "#ffb32c", 0.9); str(c, -1.4, 1.4, 4.6, -4.6, N, 2.3); str(c, 4.4, -4.4, 7.6, -7.4, N, 3); str(c, 6.4, -6.4, 1.4, -5.4, N, 1.3); kr(c, 9.2, -9, 1.9, "#ffb32c"); kr(c, 10.2, -8.8, 0.9, R); return; }
      str(c, -6.4, 0, 6.8, 0, "#e4482f", 1); str(c, 6.6, 0, 8, -0.9, "#e4482f", 0.9);
      if (art === "hocke") { str(c, 0.4, -0.8, -1.8, -4.4, N, 2.3, 2.6, -3.4); str(c, -1.8, -4.6, 3.6, -6, N, 3.2); str(c, 2.8, -5.6, -3.6, -5.6, N, 1.2); kr(c, 5.6, -6.8, 1.9, "#ffb32c"); kr(c, 6.6, -6.4, 0.9, R); } else { str(c, 0, -0.8, 0.4, -6, N, 2.2); str(c, 0.4, -6, 1, -10, N, 3); str(c, 1, -9.6, 3.6, -6.4, N, 1.2); kr(c, 1.6, -13, 1.9, "#ffb32c"); kr(c, 2.6, -12.8, 0.9, R); }
    },
    mal(c, Z, V) {
      const S = BILD.schanze;
      let x, y, w, art = Z.hocke ? "hocke" : "steh";
      if (Z.aus > 0) { const t = V.nach + 0.02; x = 68 + t * 52; y = 60 - t * 26 + t * t * 34; w = -0.12 + t * 0.3; art = "flug"; for (let i = 0; i < 4; i += 1) { c.globalAlpha = 0.5; str(c, x - 12 - i * 5, y + 1 + i * 1.6, x - 17 - i * 6, y + 2.4 + i * 2, "#fdf6e4", 0.7); c.globalAlpha = 1; } } else if (Z.aus < 0) { const t = V.nach; x = S.x(Z.s) + t * 26; y = S.y(Math.min(1, Z.s)) - t * 30 + t * t * 85; w = t * 9; } else { x = S.x(Z.s); y = S.y(Z.s) - 1.4; w = S.winkel(Z.s); }
      if (!Z.aus && Z.s > 0.15) for (let i = 1; i < 5; i += 1) { const k = Z.s - i * 0.035; kr(c, S.x(k), S.y(k) - 1.6 - (i * 7 + V.z * 40) % 3, 0.7 + i * 0.14, "rgba(255,255,255,.85)"); }
      c.save(); c.translate(x, y); c.rotate(w); S.springer(c, art); c.restore();
      if (Z.aus > 0) text(c, `${Math.round(108 + Z.bonus * 5.5)} m`, 44, 15, 9, "#143651", FETT);
    },
  };

  // --- Slalom: Direktübertragung, hinter dem Fahrer her ---------------------------------
  BILD.slalom = {
    licht: [190, 210, 255], HO: 27,
    hg(c, Z) {
      const film = Boolean(Z.film);
      c.fillStyle = film ? grad(c, 0, 0, 0, 30, 0, "#22304d", 1, "#8fa3c4") : grad(c, 0, 0, 0, 30, 0, "#3f6fd1", 0.6, "#a9b9ef", 1, "#ffd9c4"); c.fillRect(0, 0, B, 40);
      vl(c, [-2, 30, 8, 13, 15, 19, 26, 5, 35, 17, 42, 12, 54, 27, 62, 15, 70, 21, 81, 7, 92, 19, 102, 12, 102, 34, -2, 34], film ? "#5d6f94" : "#7d8fd0");
      const l = film ? "#dfe7f5" : "#ffe3d8"; vl(c, [26, 5, 35, 17, 31, 21, 27, 14, 22, 20, 19, 13], l); vl(c, [81, 7, 92, 19, 86, 21, 81, 14, 76, 20, 74.5, 15], l); vl(c, [8, 13, 15, 19, 12, 23, 8, 18, 4, 22, 3.4, 19.4], l); vl(c, [62, 15, 70, 21, 65, 22, 62, 19, 58, 23, 57.4, 21], l);
      c.fillStyle = grad(c, 0, 27, 0, H, 0, film ? "#c3d0e6" : "#d7e2ff", 0.4, film ? "#e6edf8" : "#f4f8ff", 1, "#ffffff"); c.fillRect(0, 27, B, H);
      c.fillStyle = "rgba(120,150,220,.20)"; vl(c, [0, 27, 40, 27, 0, 58]); c.fill(); vl(c, [100, 27, 60, 27, 100, 58]); c.fill();
      // Wald am Pistenrand
      const r = malWuerfel(71);
      for (let i = 0; i < 26; i += 1) { const s = i % 2, x = s ? 60 + r() * 42 : 40 - r() * 42, y = 27.6 + Math.abs(x - 50) * 0.05, h = 3 + Math.abs(x - 50) * 0.13; vl(c, [x - h * 0.32, y, x, y - h, x + h * 0.32, y], i % 3 ? "#2b4a78" : "#3a5c8c"); }
    },
    tanne: () => vorrat("slalom:tanne", 26, 40, (c) => {
      re(c, 11.4, 34, 3.2, 6, "#4a2f2a");
      for (let i = 0; i < 4; i += 1) { const y = 2 + i * 8, w = 5 + i * 2.6; vl(c, [13 - w, y + 13, 13, y - 1, 13 + w, y + 13], i % 2 ? "#1f4a52" : "#245860"); vl(c, [13 - w, y + 13, 13, y - 1, 13 - w * 0.3, y + 11.6], "#eef5ff"); }
    }),
    tor: (i) => vorrat(`slalom:tor${i}`, 10, 22, (c) => { const f = i ? "#1d62e0" : "#e8283c"; re(c, 1, 1, 1.2, 21, f); re(c, 7.8, 1, 1.2, 21, f); rd(c, 1.6, 3, 6.8, 8.4, 0.5, f); rd(c, 2.4, 3.8, 5.2, 6.8, 0.4, i ? "#4f8bff" : "#ff5a68"); re(c, 2.4, 6.4, 5.2, 1.6, "#fff"); }),
    lawine: () => vorrat("slalom:lawine", 130, 26, (c) => { const r = malWuerfel(77); for (let i = 0; i < 90; i += 1) { const x = r() * 130, y = 12 + r() * 14, q = 5 + r() * 6; c.fillStyle = rgrad(c, x, y, 0, q, 0, "rgba(255,255,255,.95)", 0.7, "rgba(235,242,255,.75)", 1, "rgba(220,232,255,0)"); c.fillRect(x - q, y - q, 2 * q, 2 * q); } }),
    vorher(Z) { const S = BILD.slalom; S.tanne(); S.tor(0); S.tor(1); if (Z.film) S.lawine(); },
    mal(c, Z, V) {
      const S = BILD.slalom, HO = S.HO, Y0 = 72;
      const y = Z.y + (Z.aus > 0 ? V.nach * 42 * 0.8 : 0) - (V.vorlauf ? (1 - V.vorlauf) * 12 : 0);
      const tief = (d) => 1 / (1 + Math.max(-0.35, d / 42) * 1.55);
      // Rillen der Piste: Sie ziehen vorbei und zeigen das Tempo.
      for (let i = 0; i < 12; i += 1) { const d = i * 12 - (y % 12), s = tief(d), yy = HO + (Y0 - HO) * s; if (yy > H) continue; c.globalAlpha = Math.min(0.5, s * 0.5); c.beginPath(); c.moveTo(50 - 62 * s, yy); c.quadraticCurveTo(50, yy + 2.4 * s, 50 + 62 * s, yy); st(c, "#a9c0ee", 0.9 * s, "butt"); c.globalAlpha = 1; }
      const tn = S.tanne();
      for (let i = 9; i >= 0; i -= 1) for (let q = 0; q < 2; q += 1) { const n = Math.floor(y / 26) + i, d = n * 26 + q * 13 - y + 8; if (d < -18) continue; const s = tief(d), x = 50 + (q ? 1 : -1) * (58 + ((n * 37 + q * 11) % 9)) * s, yy = HO + (Y0 - HO) * s; c.drawImage(tn, x - 13 * s, yy - 38 * s, 26 * s, 40 * s); }
      let gemalt = false;
      const fahrer = () => {
        gemalt = true;
        const kipp = klemm(Z.vx / 62, -1, 1);
        c.save(); c.translate(Z.x, Y0);
        if (Z.aus < 0) { c.translate(V.nach * 8 * Math.sign(Z.vx || 1), -Math.sin(Math.min(1, V.nach * 1.6) * Math.PI) * 6); c.rotate(V.nach * 8 * Math.sign(Z.vx || 1)); }
        ell(c, 0, 1, 7, 1.4, "rgba(60,90,160,.35)");
        // Pulverschnee
        if (Math.abs(kipp) > 0.15 && !Z.aus) for (let i = 0; i < 9; i += 1) { const t = (V.z * 3 + i * 0.111) % 1; kr(c, -Math.sign(kipp) * (3 + t * 13), 1 - Math.sin(t * Math.PI) * (4 + i % 3 * 2), 0.6 + t * 1.6, `rgba(255,255,255,${(1 - t) * 0.95})`); }
        c.rotate(kipp * 0.42);
        for (const s of [-1, 1]) { c.save(); c.translate(s * 2.1, 0.6); c.rotate(kipp * 0.2); rd(c, -0.75, -5.4, 1.5, 9.4, 0.7, "#111a3a"); rd(c, -0.45, -5, 0.9, 8.6, 0.4, "#ffce3a"); c.restore(); }
        str(c, -2.1, -0.6, -1.5, -7, "#16224f", 2.7, -2.9, -3.8); str(c, 2.1, -0.6, 1.5, -7, "#16224f", 2.7, 2.9, -3.8);
        rd(c, -3.3, -13.4, 6.6, 7.8, 2.6, "#e8283c"); rd(c, -2.1, -12.4, 4.2, 5, 0.6, "#fff"); text(c, "7", 0, -9.8, 4.6, "#16224f");
        str(c, -3, -11.8, -5.6, -6.4, "#e8283c", 1.8, -6, -9.6); str(c, 3, -11.8, 5.6, -6.4, "#e8283c", 1.8, 6, -9.6); str(c, -5.6, -6.4, -7.6, 1, "#8d99b8", 0.45); str(c, 5.6, -6.4, 7.6, 1, "#8d99b8", 0.45);
        kr(c, 0, -15.7, 2.6, "#ffce3a"); re(c, -2.6, -16, 5.2, 0.9, "#16224f");
        c.restore();
      };
      for (let i = Z.tore.length - 1; i >= 0; i -= 1) {
        const T = Z.tore[i], d = T.y - y;
        if (d > 190) continue;
        if (d < 0 && !gemalt) fahrer();
        if (d < -16) continue;
        const s = tief(d), yy = HO + (Y0 - HO) * s, g = S.tor(i % 2), naechst = i === Z.i && !Z.aus;
        const xl = 50 + (T.x - T.w - 50) * s, xr = 50 + (T.x + T.w - 50) * s;
        if (naechst) { c.globalAlpha = 0.34; vl(c, [xl, yy, xr, yy, xr + 1.6 * s, yy + 2.6 * s, xl - 1.6 * s, yy + 2.6 * s], i % 2 ? "#1d62e0" : "#e8283c"); c.globalAlpha = 1; }
        const um = T.ok || T.aus ? 0 : 0;
        c.drawImage(g, xl - 9 * s, yy - 21 * s + um, 10 * s, 22 * s); c.drawImage(g, xr - 1 * s, yy - 21 * s, 10 * s, 22 * s);
      }
      if (!gemalt) fahrer();
      if (Z.film) { const a = 0.5 + 0.5 * Math.sin(V.z * 2.1); leg(c, S.lawine(), -15 + Math.sin(V.z * 6) * 4, 76 - a * 4); leg(c, S.lawine(), -20 - Math.sin(V.z * 4.4) * 5, 83 - a * 3); }
    },
  };

  // --- Penalty: Flutlicht, Sicht hinter dem Goalie ----------------------------------------
  BILD.goalie = {
    licht: [130, 235, 150],
    hg(c) {
      re(c, 0, 0, B, H, "#070d1c");
      const r = malWuerfel(81);
      for (let i = 0; i < 420; i += 1) { const y = 7 + r() * 21; kr(c, r() * 100, y, 0.5 + r() * 0.55, ["#26345c", "#3b2d57", "#1d4a5e", "#6b3a4c", "#58618a", "#a98f6a"][Math.floor(r() * 6)]); }
      re(c, 0, 26, B, 4.4, "#101a38"); ["#e8283c", "#ffce3a", "#2f8df0", "#fff", "#38c172"].forEach((f, i) => { rd(c, 2 + i * 20, 26.6, 17, 3.2, 0.3, f); text(c, ["RÖSTI", "GROSI-TV", "BADI", "ZÜNDER", "CHÄS"][i], 10.5 + i * 20, 28.3, 2.3, i === 1 || i === 3 ? "#101a38" : "#fff", FETT); });
      for (let i = 0; i < 9; i += 1) { const a = 30.4 + 60 * (i / 9) ** 1.7, b = 30.4 + 60 * ((i + 1) / 9) ** 1.7; re(c, 0, a, B, b - a + 0.2, i % 2 ? "#2f9a48" : "#38ad52"); }
      c.fillStyle = grad(c, 0, 30, 0, H, 0, "rgba(255,255,220,.25)", 0.5, "rgba(0,0,0,0)", 1, "rgba(0,20,10,.45)"); c.fillRect(0, 30, B, 60);
      c.beginPath(); c.moveTo(12, 90); c.lineTo(27, 41); c.lineTo(73, 41); c.lineTo(88, 90); st(c, "rgba(255,255,255,.75)", 0.7); ell(c, 50, 42.8, 1.2, 0.5, "#fff");
      for (const x of [10, 90]) { re(c, x - 0.6, 0, 1.2, 9, "#1a2340"); rd(c, x - 7, 1, 14, 6, 0.6, "#cfd8ee"); for (let i = 0; i < 8; i += 1) kr(c, x - 5.2 + (i % 4) * 3.5, 2.6 + Math.floor(i / 4) * 2.7, 1.1, "#fff"); c.fillStyle = rgrad(c, x, 4, 2, 34, 0, "rgba(235,245,255,.7)", 0.3, "rgba(200,220,255,.2)", 1, "rgba(200,220,255,0)"); c.fillRect(x - 34, -30, 68, 68); }
      // Das Netz und die Pfosten, ganz nah
      c.globalAlpha = 0.17; for (let x = 4; x < 100; x += 5.2) str(c, x, 12, x + (x - 50) * 0.1, 90, "#fff", 0.35); for (let y = 16; y < 90; y += 5.2) str(c, 4, y, 96, y, "#fff", 0.35); c.globalAlpha = 1;
      for (const s of [0, 1]) { const x = s ? 94 : 2; c.fillStyle = grad(c, x, 0, x + 4, 0, 0, "#c3cbe0", 0.4, "#fff", 1, "#8d99b8"); c.fillRect(x, 10, 4, 80); } c.fillStyle = grad(c, 0, 9, 0, 13, 0, "#fff", 1, "#9aa5c2"); c.fillRect(2, 9, 96, 4);
    },
    goalie: () => vorrat("goalie:g", 36, 36, (c) => {
      // Von hinten, die Arme gestreckt nach oben: So hechtet er.
      str(c, 15, 25, 12.6, 33, "#101a38", 3); str(c, 21, 25, 23.4, 33, "#101a38", 3); rd(c, 10, 32, 5, 3, 1.4, "#ff5a28"); rd(c, 21, 32, 5, 3, 1.4, "#ff5a28");
      rd(c, 12, 11, 12, 15, 4, "#ffd21f"); re(c, 12, 23, 12, 3.4, "#101a38"); text(c, "1", 18, 18, 8, "#101a38");
      str(c, 13.4, 13.6, 10.4, 4.4, "#ffd21f", 3.3, 9.4, 9.6); str(c, 22.6, 13.6, 25.6, 4.4, "#ffd21f", 3.3, 26.6, 9.6); rd(c, 7.6, 0.6, 5.6, 5.4, 2, "#ff5a28"); rd(c, 22.8, 0.6, 5.6, 5.4, 2, "#ff5a28");
      kr(c, 18, 9, 3.7, "#5a3418"); kr(c, 18, 10.6, 2.6, "#f0c39c"); kr(c, 18, 8.4, 3.5, "#5a3418");
    }),
    bereit: () => vorrat("goalie:b", 36, 32, (c) => {
      str(c, 15, 20, 11, 29, "#101a38", 3.1, 11.4, 24); str(c, 21, 20, 25, 29, "#101a38", 3.1, 24.6, 24); rd(c, 8, 28, 5, 3, 1.4, "#ff5a28"); rd(c, 23, 28, 5, 3, 1.4, "#ff5a28");
      rd(c, 11.6, 6.6, 12.8, 14.6, 4, "#ffd21f"); re(c, 11.6, 18, 12.8, 3.4, "#101a38"); text(c, "1", 18, 13, 8, "#101a38");
      str(c, 12.8, 9, 5.4, 12.6, "#ffd21f", 3.3, 7.4, 8); str(c, 23.2, 9, 30.6, 12.6, "#ffd21f", 3.3, 28.6, 8); rd(c, 2, 11.4, 5.4, 5.6, 2, "#ff5a28"); rd(c, 28.6, 11.4, 5.4, 5.6, 2, "#ff5a28");
      kr(c, 18, 4.6, 3.7, "#5a3418"); kr(c, 18, 6.2, 2.4, "#f0c39c"); kr(c, 18, 4, 3.5, "#5a3418");
    }),
    ball: () => vorrat("goalie:ball", 12, 12, (c) => { c.fillStyle = rgrad(c, 4.6, 4, 0, 6, 0, "#fff", 0.7, "#e6eaf4", 1, "#a9b3cc"); kr(c, 6, 6, 5.6); c.fill(); for (let i = 0; i < 5; i += 1) { const w = (i / 5) * TAU - 0.3; kr(c, 6 + Math.cos(w) * 4.1, 6 + Math.sin(w) * 4.1, 1.2, "#1a2340"); } kr(c, 6, 6, 1.6, "#1a2340"); }),
    vorher() { const S = BILD.goalie; S.goalie(); S.bereit(); S.ball(); },
    mal(c, Z, V) {
      const S = BILD.goalie, t = Z.t + (Z.aus ? V.nach : 0);
      // Der Schütze: läuft an, lehnt sich in die Ecke, schiesst.
      const an = klemm(t / Z.ts, 0, 1), vor = klemm((t - (Z.ts - Z.vorher)) / (Z.vorher * 0.7), 0, 1);
      const sx = 50 - Z.ecke * 0 + lerp(-7, -2.6, an), sy = lerp(33, 41.4, an);
      let neig = 0;
      if (vor > 0) { neig = Z.ecke * 0.55 * vor; if (Z.finte && vor < 0.55) neig = -Z.ecke * 0.42 * Math.sin(vor * Math.PI / 0.55); }
      ell(c, sx, sy + 0.5, 4, 0.8, "rgba(0,30,10,.4)");
      c.save(); c.translate(sx, sy); c.scale(0.92, 0.92);
      const lauf = an < 1 ? Math.sin(t * 15) : 0, tritt = klemm((t - Z.ts + 0.12) / 0.2, 0, 1);
      glied(c, -1.2, -7, 3.6, lauf * 0.7, 3.8, lauf * 0.6 - 0.2, "#fff", 2.1); glied(c, 1.2, -7, 3.6, tritt ? lerp(-0.7, 0.9, tritt) * (Z.ecke || 1) : -lauf * 0.7, 3.8, tritt ? lerp(-1.2, 1.2, tritt) * (Z.ecke || 1) : -lauf * 0.6, "#fff", 2.1);
      c.translate(0, -7); c.rotate(neig);
      rd(c, -3, -8.4, 6, 9, 2, "#e8283c"); str(c, -2.6, -7, -6.4, -3.6 + lauf * 2, "#e8283c", 1.9); str(c, 2.6, -7, 6.4, -3.6 - lauf * 2, "#e8283c", 1.9); kr(c, 0, -11, 2.5, "#e9b88e"); kr(c, 0, -12, 2.4, "#1a1210"); re(c, -1.6, -0.8, 3.2, 1.6, "#fff"); c.restore();
      // Der Ball
      const f = klemm((t - Z.ts) / Z.flug, 0, 1);
      const zx = 50 + Z.ecke * 29, zy = 40 + Z.hoehe * 9;
      let bx = lerp(50, zx, f), by = lerp(42.4, zy, f) - Math.sin(f * Math.PI) * 5, br = lerp(1.1, 5.4, f * f);
      // Der Goalie
      const h = Z.hecht ? klemm((t - Z.th) / 0.3, 0, 1) : 0;
      const gx = 50 + (Z.hecht || 0) * 21 * aus3(h), gy = 70 - Math.sin(h * Math.PI * 0.62) * 13;
      ell(c, gx, 86, 12, 2, "rgba(0,20,8,.45)");
      const gehalten = Z.aus > 0;
      if (gehalten) { bx = gx + Z.hecht * 13.6; by = gy - 8.6; br = 5; }
      if (!gehalten && f > 0 && f < 1) for (let i = 1; i < 4; i += 1) { c.globalAlpha = 0.2; const q = Math.max(0, f - i * 0.05); kr(c, lerp(50, zx, q), lerp(42.4, zy, q) - Math.sin(q * Math.PI) * 5, lerp(1.1, 5.4, q * q) * 0.8, "#fff"); c.globalAlpha = 1; }
      const drin = Z.aus < 0 && t > Z.ts + Z.flug;
      if (drin) { const q = t - Z.ts - Z.flug; br = 5.4 - q * 2; by += q * 60; }
      const ball = () => dreh(c, S.ball(), bx, by, t * 14, Math.max(0.1, br / 5.6));
      if (!gehalten) ball();
      if (!Z.hecht) leg(c, S.bereit(), 50 - 18 + Math.sin(t * 6) * 1.4, 56 + Math.abs(Math.sin(t * 6)) * -1); else dreh(c, S.goalie(), gx, gy, Z.hecht * lerp(0.3, 1.22, aus3(h)));
      if (gehalten) { ball(); }
    },
  };

  // --- Quizshow: Samstagabend 1987 --------------------------------------------------------------
  BILD.quiz = {
    licht: [190, 90, 255],
    hg(c, Z) {
      c.fillStyle = grad(c, 0, 0, 0, H, 0, "#1a0840", 0.6, "#3a0f74", 1, "#12042c"); c.fillRect(0, 0, B, H);
      for (let i = 0; i < 9; i += 1) { c.globalAlpha = 0.1; vl(c, [50, -14, i * 14 - 12, 90, i * 14 - 5, 90], i % 2 ? "#4ff0ff" : "#ff5ad0"); c.globalAlpha = 1; }
      const r = malWuerfel(91); for (let i = 0; i < 60; i += 1) kr(c, r() * 100, r() * 60, 0.15 + r() * 0.3, ["#fff", "#ffd94a", "#4ff0ff"][i % 3]);
      // Boden mit Leuchtgitter
      re(c, 0, 72, B, 18, "#0c0320"); for (let i = -8; i < 9; i += 1) str(c, 50 + i * 7, 72, 50 + i * 17, 90, i % 2 ? "#ff5ad0" : "#7d3dff", 0.3); for (let i = 0; i < 5; i += 1) str(c, 0, 72 + i * i * 1.1, 100, 72 + i * i * 1.1, "#7d3dff", 0.3);
      // Die Tafel
      for (const [x, y, w, h, f] of [[17, 13, 66, 27, "#4ff0ff"]]) { rd(c, x - 1.6, y - 1.6, w + 3.2, h + 3.2, 4, "rgba(79,240,255,.22)"); rd(c, x, y, w, h, 3, f); c.fillStyle = grad(c, 0, y, 0, y + h, 0, "#1b2f86", 1, "#0a1244"); rd(c, x + 0.9, y + 0.9, w - 1.8, h - 1.8, 2.4); c.fill(); }
      text(c, Z.frage, 50, 27.4, 17, "#fff"); text(c, Z.frage, 50, 27, 17, "#fff7c8");
      // Der Quizmaster
      str(c, 47, 79, 46, 88, "#12042c", 2.6); str(c, 53, 79, 54, 88, "#12042c", 2.6); vl(c, [43, 62, 57, 62, 56, 80, 44, 80], "#d92c9c"); for (let i = 0; i < 26; i += 1) kr(c, 44 + r() * 12, 63 + r() * 16, 0.3, "#ffd9f4"); vl(c, [48, 62, 52, 62, 50, 70], "#fff"); vl(c, [48.4, 63, 51.6, 63, 51.6, 65, 48.4, 65], "#ffd94a");
      kr(c, 50, 56.6, 4.6, "#f0c39c"); c.beginPath(); c.arc(50, 55.4, 5, Math.PI * 0.95, TAU * 1.02); c.fillStyle = "#6b3a12"; c.fill(); ell(c, 50, 51.4, 5.4, 2.4, "#6b3a12"); kr(c, 48.3, 56.4, 0.55, "#1a1020"); kr(c, 51.7, 56.4, 0.55, "#1a1020"); c.beginPath(); c.arc(50, 57.8, 1.9, 0.1, Math.PI - 0.1); c.closePath(); c.fillStyle = "#fff"; c.fill(); str(c, 47.4, 51, 45.4, 55, "#6b3a12", 1.6); str(c, 52.6, 51, 54.6, 55, "#6b3a12", 1.6);
      str(c, 44, 64, 47.4, 66, "#d92c9c", 2.4, 41.4, 69); str(c, 47.4, 66, 48.6, 61.6, "#1a1020", 0.9); kr(c, 48.7, 61, 1, "#c9ced9");
    },
    knopf: (s, an, zahl) => vorrat(`quiz:k${s}${an}${zahl}`, 40, 27, (c) => {
      const F = an === 1 ? ["#3bff9c", "#0f8f4e", "#04502a"] : an === 2 ? ["#ff5a4a", "#a8161c", "#5a0710"] : s < 0 ? ["#ffd94a", "#d98a10", "#7a3d00"] : ["#ff6ad4", "#b01e8a", "#5a0750"];
      rd(c, 0.6, 1.4, 38.8, 25, 5, "rgba(0,0,0,.4)"); rd(c, 0.6, 0.6, 38.8, 24.6, 5, F[0]); c.fillStyle = grad(c, 0, 2, 0, 24, 0, F[1], 1, F[2]); rd(c, 1.8, 1.8, 36.4, 22.2, 4); c.fill(); rd(c, 3.4, 2.8, 33.2, 7, 3, "rgba(255,255,255,.2)"); text(c, zahl, 20, 13.8, 15.5, "#fff");
    }),
    vorher(Z) { const S = BILD.quiz; S.knopf(-1, 0, String(Z.links)); S.knopf(1, 0, String(Z.rechts)); },
    mal(c, Z, V) {
      const S = BILD.quiz;
      for (let i = 0; i < 26; i += 1) { const oben = i < 13, x = 20 + (i % 13) * 5; const an = (i + Math.floor(V.z * 7)) % 3 === 0; kr(c, x, oben ? 11 : 42, 0.8, an ? "#fffbe0" : "#7a5bd0"); }
      for (const s of [-1, 1]) {
        const zahl = String(s < 0 ? Z.links : Z.rechts), gewaehlt = Z.wahl === s;
        const art = Z.aus && s === Z.recht ? 1 : gewaehlt ? 2 : 0;
        const x = s < 0 ? 1 : 59, y = 45 + (gewaehlt ? 1.2 : 0) + (Z.aus ? 0 : Math.sin(V.z * 4 + s) * 0.35);
        if (art === 1 && Math.floor(V.nach * 12) % 2) schein(c, "90,255,170", x + 20, y + 13, 28, 0.6);
        leg(c, S.knopf(s, art, zahl), x, y);
      }
      if (Z.aus > 0) konfetti(c, V.nach, 50, 40, 1.1);
    },
  };

  // --- Seiltänzer: Zirkusplakat --------------------------------------------------------------------
  BILD.seil = {
    licht: [255, 120, 80], SY: 66,
    hg(c) {
      for (let i = 0; i < 26; i += 1) { const a = Math.PI + (i / 26) * Math.PI, b = Math.PI + ((i + 1) / 26) * Math.PI; vl(c, [50, -26, 50 - Math.cos(a) * 170, -26 - Math.sin(a) * 170, 50 - Math.cos(b) * 170, -26 - Math.sin(b) * 170], i % 2 ? "#c42b2b" : "#f3dfb6"); }
      c.fillStyle = grad(c, 0, 0, 0, H, 0, "rgba(60,8,20,.15)", 0.55, "rgba(70,8,24,.55)", 1, "rgba(30,2,14,.95)"); c.fillRect(0, 0, B, H);
      for (const s of [0, 1]) { c.save(); if (s) { c.translate(100, 0); c.scale(-1, 1); } c.globalAlpha = 0.2; vl(c, [-4, -4, 4, -8, 74, 80, 30, 84], "#fff4cf"); c.globalAlpha = 1; c.restore(); }
      for (let i = 0; i < 9; i += 1) { const x = i * 12.5; vl(c, [x - 6.3, -1, x + 6.3, -1, x, 9], i % 2 ? "#f2b632" : "#1f6f78"); kr(c, x, 9.4, 1, "#f2b632"); }
      const r = malWuerfel(101); for (let q = 0; q < 3; q += 1) for (let i = 0; i < 20; i += 1) { const x = i * 5.4 + (q % 2) * 2.7 - 1, y = 80 + q * 4 + r(); kr(c, x, y, 2, ["#3b0a1c", "#2a0614", "#1b030c"][q]); re(c, x - 2.4, y + 1.6, 4.8, 6, ["#3b0a1c", "#2a0614", "#1b030c"][q]); }
      for (const x of [3, 97]) { re(c, x - 1.6, 58, 3.2, 40, "#7a3d12"); re(c, x - 1.6, 58, 1, 40, "#c98a3a"); re(c, x - 5, 64.6, 10, 1.6, "#f2b632"); }
    },
    taenzer: () => vorrat("seil:t", 78, 40, (c) => {
      // Füsse bei (39, 37)
      str(c, 38.4, 25, 38.8, 36.4, "#f3dfb6", 2.4, 36.8, 31); str(c, 39.8, 25, 40.6, 36.4, "#fff3d6", 2.4, 42, 31); rd(c, 36.6, 35.8, 5.6, 1.4, 0.7, "#c42b2b");
      vl(c, [33, 26, 46, 26, 43.6, 21, 35.4, 21], "#1f6f78"); vl(c, [32, 27, 35, 24, 38, 27, 41, 24, 44, 27, 47, 25, 45, 22, 34, 22], "#2f97a0");
      vl(c, [35.6, 22, 43.6, 22, 42.6, 13.4, 36.6, 13.4], "#c42b2b"); for (let i = 0; i < 3; i += 1) kr(c, 39.6, 15.4 + i * 2.2, 0.45, "#f2b632");
      str(c, 36.6, 14.6, 30, 18.6, "#f0c39c", 1.7, 32.6, 14.4); str(c, 42.6, 14.6, 49, 18.6, "#f0c39c", 1.7, 46.6, 14.4);
      kr(c, 39.6, 9.4, 3, "#f0c39c"); c.beginPath(); c.arc(39.6, 8.8, 3.2, Math.PI, TAU); c.fillStyle = "#2a0a14"; c.fill(); kr(c, 39.6, 4.6, 1.7, "#2a0a14"); vl(c, [38, 5.4, 41.2, 5.4, 39.6, 1.4], "#f2b632"); kr(c, 38.4, 9.8, 0.4, "#2a0a14"); kr(c, 40.8, 9.8, 0.4, "#2a0a14"); str(c, 38.8, 11, 40.4, 11, "#c42b2b", 0.5);
      str(c, 2, 20.4, 76, 20.4, "#5a2d0c", 1.3); str(c, 2, 20, 76, 20, "#f2b632", 0.7); for (const x of [2.4, 75.6]) { kr(c, x, 20.4, 2.2, "#c42b2b"); kr(c, x - 0.6, 19.8, 0.8, "#ff8a7a"); }
    }),
    vorher() { BILD.seil.taenzer(); },
    mal(c, Z, V) {
      const S = BILD.seil, SY = S.SY, w = Z.w;
      // Das Seil hängt unter dem Tänzer durch
      c.beginPath(); c.moveTo(0, SY - 0.6); c.quadraticCurveTo(50, SY + 3.6, 100, SY - 0.6); st(c, "#2a0a14", 1.7); c.beginPath(); c.moveTo(0, SY - 1); c.quadraticCurveTo(50, SY + 3.2, 100, SY - 1); st(c, "#f3dfb6", 0.9);
      schein(c, "255,240,200", 50, 46, 34, 0.45);
      let rot = w, y = SY + 1.2, x = 50;
      if (Z.aus < 0) { const t = V.nach; rot = w + Math.sign(w) * t * 3; x += Math.sign(w) * t * 26; y += t * t * 110; }
      if (Z.aus > 0) { y -= Math.abs(Math.sin(V.nach * 9)) * 3; rot = w * (1 - weich(V.nach * 4)); }
      c.save(); c.translate(x, y); c.rotate(rot); c.scale(0.96, 0.96); c.drawImage(S.taenzer(), -39, -37, 78, 40); c.restore();
      // Wie nah am Fallen: der Bogen über dem Kopf
      if (!Z.aus) {
        const g = KANAL.seil.GRENZE;
        c.beginPath(); c.arc(50, SY, 47, -Math.PI / 2 - g, -Math.PI / 2 + g); st(c, "rgba(255,244,207,.5)", 0.8, "butt");
        for (const s of [-1, 1]) { c.beginPath(); c.arc(50, SY, 47, -Math.PI / 2 + s * g - 0.05, -Math.PI / 2 + s * g + 0.05); st(c, "#ff4a3a", 3, "butt"); }
        const q = -Math.PI / 2 + w; kr(c, 50 + Math.cos(q) * 47, SY + Math.sin(q) * 47, 2, Math.abs(w) > g * 0.55 ? "#ff4a3a" : "#ffd94a");
      }
      for (const b of Z.boeen || []) { const t = Z.t - b.t; if (t > -0.25 && t < 0.35) { const s = Math.sign(b.a); for (let i = 0; i < 5; i += 1) { const q = (t + 0.25) * 170 - i * 9; c.globalAlpha = 0.7; str(c, 50 + s * (q - 60), 26 + i * 7, 50 + s * (q - 42), 26 + i * 7, "#fff", 0.7); c.globalAlpha = 1; } } }
    },
  };

  // --- Holzfäller: Holzschnitt ------------------------------------------------------------------------
  BILD.holz = {
    licht: [235, 215, 180],
    hg(c) {
      re(c, 0, 0, B, H, "#efe2c6");
      const r = malWuerfel(111), N = "#1a1512";
      // Himmel aus Schnittlinien, die um die Sonne laufen
      kr(c, 50, 20, 9, "#d93a22"); for (let i = 0; i < 15; i += 1) { c.beginPath(); c.arc(50, 20, 11.4 + i * 3.4, 0, TAU); c.setLineDash([3 + r() * 9, 0.8 + r() * 1.6]); st(c, N, 0.35 + i * 0.05, "butt"); } c.setLineDash([]);
      vl(c, [0, 62, 0, 42, 12, 33, 24, 44, 33, 36, 46, 48, 60, 38, 72, 46, 84, 34, 100, 45, 100, 62], "#efe2c6"); vl(c, [0, 62, 0, 44, 12, 35, 24, 46, 33, 38, 46, 50, 60, 40, 72, 48, 84, 36, 100, 47, 100, 62], N);
      for (let i = 0; i < 46; i += 1) { const x = r() * 100, y = 47 + r() * 12; str(c, x, y, x + 2 + r() * 3, y + 3 + r() * 3, "#efe2c6", 0.4); }
      for (let i = 0; i < 17; i += 1) { const x = i * 6.4 - 2 + r() * 2, y = 68 + r() * 3, h = 15 + r() * 11; for (let q = 0; q < 5; q += 1) vl(c, [x - (q + 1) * 0.9, y - h + (q + 1) * h * 0.2, x, y - h + q * h * 0.17, x + (q + 1) * 0.9, y - h + (q + 1) * h * 0.2], N); for (let q = 1; q < 5; q += 1) str(c, x - q * 0.7, y - h + q * h * 0.2 + 0.4, x + q * 0.3, y - h + q * h * 0.18, "#efe2c6", 0.35); }
      re(c, 0, 69, B, 21, N); for (let i = 0; i < 90; i += 1) { const x = r() * 100, y = 70 + r() * 19; str(c, x, y, x + 2 + r() * 7, y - 0.3, "#efe2c6", 0.25 + r() * 0.35); }
      // Der Bock
      str(c, 30, 88, 42, 64, N, 3.4); str(c, 70, 88, 58, 64, N, 3.4); str(c, 30.4, 88, 42, 65, "#efe2c6", 0.6); str(c, 69.6, 88, 58, 65, "#efe2c6", 0.6);
    },
    stamm: (n) => vorrat(`holz:stamm${n}`, 52, 52, (c) => {
      const x = 26, y = 26, N = "#1a1512", r = malWuerfel(113 + n);
      c.beginPath(); for (let i = 0; i <= 60; i += 1) { const w = (i / 60) * TAU, q = 25 + Math.sin(w * 7) * 0.4 + r() * 0.5; c.lineTo(x + Math.cos(w) * q, y + Math.sin(w) * q); } c.closePath(); c.fillStyle = N; c.fill();
      kr(c, x, y, 21.6, "#f7ecd3"); for (let q = 2.2; q < 21; q += 1.9) { c.beginPath(); for (let i = 0; i <= 50; i += 1) { const w = (i / 50) * TAU, z = q + Math.sin(w * 3 + n) * 0.5 + Math.sin(w * 5) * 0.25; c.lineTo(x + 1.6 * (1 - q / 21) + Math.cos(w) * z, y - 1 * (1 - q / 21) + Math.sin(w) * z); } c.closePath(); st(c, N, 0.35 + (q % 3.8 < 1.9 ? 0.4 : 0)); }
      str(c, x + 1, y - 1, x + 15, y - 14, N, 0.5); str(c, x + 1, y - 1, x - 17, y - 9, N, 0.45); str(c, x, y, x + 4, y + 20, N, 0.4);
    }),
    blatt: () => vorrat("holz:blatt", 96, 14, (c) => {
      const N = "#1a1512"; c.beginPath(); c.moveTo(8, 3); c.quadraticCurveTo(48, 0.5, 88, 3); c.lineTo(88, 7); for (let x = 88; x > 8; x -= 2.5) { c.lineTo(x - 1.25, 10.4); c.lineTo(x - 2.5, 7.4); } c.closePath(); c.fillStyle = "#d93a22"; c.fill(); st(c, N, 0.8); str(c, 12, 4.6, 84, 4.6, "#f7ecd3", 0.5);
      rd(c, 3, 0.4, 3.6, 13, 1.4, N); rd(c, 89.4, 0.4, 3.6, 13, 1.4, N);
    }),
    mann: (s) => vorrat(`holz:mann${s}`, 26, 46, (c) => {
      c.save(); if (s) { c.translate(26, 0); c.scale(-1, 1); } const N = "#1a1512", P = "#efe2c6";
      str(c, 8, 28, 5, 44, N, 5, 6, 36); str(c, 11, 28, 15, 44, N, 5, 15, 35); rd(c, 1.6, 42, 8, 4, 1.4, N); rd(c, 12, 42, 9, 4, 1.4, N);
      vl(c, [4, 30, 15, 30, 16, 13, 9, 10, 3, 15], "#d93a22"); for (let i = 0; i < 4; i += 1) { str(c, 4, 14 + i * 4.4, 15.6, 14 + i * 4.4, N, 0.7); str(c, 5 + i * 3.2, 12.6, 5 + i * 3, 30, N, 0.7); } str(c, 6, 13, 5.6, 30, N, 0.9); str(c, 12.6, 13, 13, 30, N, 0.9);
      kr(c, 11.4, 6.6, 4.2, P); vl(c, [8, 7.6, 16, 7.4, 14.6, 15, 9.6, 14.4], N); for (let i = 0; i < 3; i += 1) str(c, 10 + i * 1.8, 9.4, 10.6 + i * 1.6, 13, P, 0.3); re(c, 6.8, 1.4, 9, 3.4, "#d93a22"); re(c, 6.8, 4.2, 9.4, 1.1, N); kr(c, 13.4, 6.2, 0.5, N);
      str(c, 10, 14.6, 24, 21, N, 4.6, 16, 21); str(c, 10, 14.6, 24, 21, "#d93a22", 3.2, 16, 21); kr(c, 24, 21, 1.9, P); c.restore();
    }),
    vorher(Z) { const S = BILD.holz; S.stamm(Math.floor(Z.ringe * 3)); S.blatt(); S.mann(0); S.mann(1); },
    mal(c, Z, V) {
      const S = BILD.holz, x = 50, y = 46, R = 24, n = Math.floor(Z.ringe * 3);
      const q = klemm(Z.tief / Z.soll, 0, 1), sy = lerp(y - R - 1, y + R - 2, q), k = S.stamm(n);
      if (Z.aus > 0) {
        // Durch: Die zwei Hälften kippen auseinander
        const t = V.nach, u = k.width / 52;
        for (const s of [-1, 1]) { c.save(); c.translate(x + s * (3 + t * 46), y + t * t * 60); c.rotate(s * t * 1.7); c.drawImage(k, s < 0 ? 0 : 26 * u, 0, 26 * u, 52 * u, s < 0 ? -26 : 0, -26, 26, 52); c.restore(); }
      } else {
        leg(c, k, x - 26, y - 26);
        if (q > 0) { re(c, x - 1.1, y - R - 2, 2.2, sy - y + R + 3, "#1a1512"); re(c, x - 0.5, y - R - 2, 1, sy - y + R + 2, "#efe2c6"); }
        // Bis hierhin noch
        c.setLineDash([1.6, 1.6]); str(c, x, sy + 5, x, y + R - 2, "#d93a22", 0.9); c.setLineDash([]);
      }
      const zug = Z.zug, by = Z.aus > 0 ? y + R + 1 : sy;
      leg(c, S.mann(0), -4 + zug * 0.7, 42); leg(c, S.mann(1), 78 + zug * 0.7, 42);
      c.save(); c.translate(x + zug, by); c.rotate(zug * 0.004); c.scale(0.68, 1); leg(c, S.blatt(), -48, -9); c.restore();
      // Späne
      const an = Z.ri && !Z.aus ? 1 : Z.aus > 0 ? 1 - V.nach * 2 : 0;
      if (an > 0 && Z.tief > 0) for (let i = 0; i < 14; i += 1) { const t = (V.z * 2.3 + i * 0.0714) % 1, s = i % 2 ? 1 : -1; const px = x + s * (2 + t * (8 + i)), py = by + 1 + t * t * 30 - t * 7; re(c, px, py, 1.1, 0.7, i % 3 ? "#1a1512" : "#d93a22"); }
    },
  };

  // --- Fallschirm: Dokumentarfilm aus der Luft ---------------------------------------------------------------
  BILD.schirm = {
    licht: [130, 215, 160],
    hg() {}, eigen: true,
    land: () => vorrat("schirm:land", 130, 117, (c) => {
      const r = malWuerfel(121), F = ["#8fb84f", "#6fa545", "#c9b85a", "#a7c763", "#5b8f3f", "#dcc873", "#7fae5a", "#b58f4e"];
      re(c, 0, 0, 130, 117, "#6fa545");
      // Felder: ein verdrehtes Gitter, jedes mit eigenen Furchen
      c.save(); c.translate(65, 58); c.rotate(0.22);
      for (let y = -90; y < 90;) { const h = 9 + r() * 9; for (let x = -100; x < 100;) { const w = 8 + r() * 17; const f = F[Math.floor(r() * F.length)]; re(c, x, y, w - 0.5, h - 0.5, f); c.globalAlpha = 0.16; if (r() < 0.6) for (let q = 1; q < (r() < 0.5 ? w : h); q += 1.3) { if (r() < 0.02) break; if (w > h) re(c, x, y + (q % h), w - 0.5, 0.45, "#22400f"); else re(c, x + (q % w), y, 0.45, h - 0.5, "#22400f"); } c.globalAlpha = 1; x += w; } y += h; }
      c.restore();
      for (let i = 0; i < 9; i += 1) { const x = r() * 130, y = r() * 117; for (let q = 0; q < 26; q += 1) { const a = r() * TAU, d = r() * 7; kr(c, x + Math.cos(a) * d + 0.3, y + Math.sin(a) * d * 0.8 + 0.4, 1.2, "#1c3d1a"); kr(c, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, 1.1, q % 3 ? "#2f6330" : "#3f7a3a"); } }
      c.beginPath(); c.moveTo(-5, 26); c.bezierCurveTo(30, 12, 32, 62, 60, 66); c.bezierCurveTo(92, 72, 90, 104, 136, 98); st(c, "#d8cfa0", 5.4); st(c, "#3f8fb8", 4.2); c.beginPath(); c.moveTo(-5, 25.4); c.bezierCurveTo(30, 11.4, 32, 61.4, 60, 65.4); st(c, "#7cc3dd", 0.8);
      c.beginPath(); c.moveTo(20, -4); c.bezierCurveTo(44, 40, 76, 30, 82, 60); c.bezierCurveTo(88, 90, 60, 100, 62, 124); st(c, "#efe6d0", 1.5); st(c, "#8a8276", 0.8);
      // Der Bauernhof und das Zielkreuz
      for (const [x, y, w, h, f] of [[72, 40, 8, 5, "#b4412c"], [82, 44, 5, 8, "#8f3323"], [73, 48, 5, 4, "#c9583c"]]) { re(c, x + 0.6, y + 0.8, w, h, "rgba(20,40,10,.5)"); re(c, x, y, w, h / 2, f); re(c, x, y + h / 2, w, h / 2, "#7a2a1c"); }
      kr(c, 62, 54, 5.4, "#f7f3e2"); kr(c, 62, 54, 3.8, "#e4382c"); kr(c, 62, 54, 2, "#f7f3e2");
    }, 0.8),
    wolke: () => vorrat("schirm:wolke", 40, 26, (c) => { const r = malWuerfel(127); for (let i = 0; i < 24; i += 1) { const x = 9 + r() * 22, y = 8 + r() * 10, q = 4 + r() * 5; c.fillStyle = rgrad(c, x, y, 0, q, 0, "rgba(255,255,255,.62)", 0.6, "rgba(255,255,255,.34)", 1, "rgba(255,255,255,0)"); c.fillRect(x - q, y - q, 2 * q, 2 * q); } }, 0.6),
    springer: () => vorrat("schirm:s", 34, 34, (c) => {
      const O = "#ff6a1f", D = "#b83c08";
      str(c, 15, 21, 8, 30, D, 3.6, 9.6, 24); str(c, 19, 21, 26, 30, D, 3.6, 24.4, 24); rd(c, 5.4, 28, 4.4, 4.6, 1.4, "#26211f"); rd(c, 24.2, 28, 4.4, 4.6, 1.4, "#26211f");
      str(c, 13.6, 13, 7, 4.6, O, 3.2, 6.6, 11.4); str(c, 20.4, 13, 27, 4.6, O, 3.2, 27.4, 11.4); kr(c, 7, 3.8, 1.6, "#f0c39c"); kr(c, 27, 3.8, 1.6, "#f0c39c");
      rd(c, 12, 10, 10, 13.4, 3.6, O); rd(c, 13, 11.6, 8, 9.6, 1.6, "#2456a8"); rd(c, 14, 12.6, 6, 3, 0.7, "#4f86dd"); str(c, 13.4, 21, 20.6, 21, "#ffd21f", 0.8); kr(c, 17, 7, 3.7, "#f4f6fa"); kr(c, 17, 7, 2.7, "#e4382c"); re(c, 14.2, 5, 5.6, 1.5, "#26211f");
    }),
    kappe: () => vorrat("schirm:kappe", 74, 74, (c) => {
      const F = ["#e4382c", "#fff4d6", "#ffb21f", "#fff4d6"]; kr(c, 38, 39, 34, "rgba(10,30,10,.35)");
      for (let i = 0; i < 16; i += 1) { const a = (i / 16) * TAU, b = ((i + 1) / 16) * TAU; c.beginPath(); c.moveTo(37, 37); c.lineTo(37 + Math.cos(a) * 34, 37 + Math.sin(a) * 34); c.quadraticCurveTo(37 + Math.cos((a + b) / 2) * 37, 37 + Math.sin((a + b) / 2) * 37, 37 + Math.cos(b) * 34, 37 + Math.sin(b) * 34); c.closePath(); c.fillStyle = F[i % 4]; c.fill(); st(c, "rgba(90,20,0,.35)", 0.35); }
      c.fillStyle = rgrad(c, 29, 27, 2, 42, 0, "rgba(255,255,255,.5)", 0.5, "rgba(255,255,255,0)", 1, "rgba(60,10,0,.35)"); kr(c, 37, 37, 35); c.fill(); kr(c, 37, 37, 3, "#5a1408");
    }),
    vorher() { const S = BILD.schirm; S.land(); S.wolke(); S.springer(); S.kappe(); },
    mal(c, Z, V) {
      const S = BILD.schirm, ende = Z.t0 + Z.fenster;
      const zt = Z.t + (Z.aus > 0 ? V.nach * 0.1 : Z.aus < 0 ? V.nach * 0.8 : 0), q = zt / ende;
      // Die Erde kommt näher
      const m = 1.16 * Math.exp(Math.min(1.35, q) * 1.02), w = zt * 0.06 + 0.15, k = S.land();
      c.save(); c.translate(48, 45); c.rotate(w); c.scale(m, m); c.drawImage(k, -62, -54, 130, 117); c.restore();
      const wk = S.wolke();
      for (let i = 0; i < Z.wolken.length; i += 1) { const o = Z.wolken[i], t = ((o[1] + zt * 0.55 * o[2]) % 1), g = 0.5 + t * t * 4.4; c.globalAlpha = Math.min(1, t * 4) * (1 - t) * 1.2 * (1 - klemm(q - 0.5, 0, 0.5)); if (c.globalAlpha > 0.02) c.drawImage(wk, 48 + (o[0] - 50) * g * 0.7 - 20 * g, 45 + ((o[0] * 7) % 60 - 30) * g * 0.8 - 13 * g, 40 * g, 26 * g); c.globalAlpha = 1; }
      // Der Springer
      const zit = Z.aus ? 0 : 0.35;
      const auf = Z.aus > 0 ? federn(V.nach / 0.34) : 0;
      const sx = 46 + Math.sin(V.z * 31) * zit, sy = 47 + Math.sin(V.z * 27) * zit, g = 1.05 - auf * 0.35;
      if (Z.aus < 0 && Z.grund === "zu spät gezogen") { const t = V.nach; if (t < 0.22) dreh(c, S.springer(), sx, sy, 0, g * (1 - t * 3.4)); else { for (let i = 0; i < 14; i += 1) { const a = i * 0.449, d = (t - 0.2) * 60; kr(c, 48 + Math.cos(a) * d, 47 + Math.sin(a) * d, Math.max(0.2, 5 - t * 4), i % 2 ? "#b59a5c" : "#e6d8a8"); } kr(c, 48, 47, 5, "#4a3a1a"); } } else {
        dreh(c, S.springer(), sx, sy, Math.sin(V.z * 3) * 0.06, g);
        if (auf) dreh(c, S.kappe(), sx, sy - 1, 0.1, auf * 0.95); else if (Z.aus < 0) dreh(c, S.kappe(), sx, sy, V.nach, 0.26, 0.4);
      }
      // Der Höhenmesser: grün ist gut, rot ist zu spät
      const x = 84, y0 = 15, h = 64, yv = (t) => y0 + h * klemm(t / ende, 0, 1.06);
      rd(c, x - 1.6, y0 - 3, 14, h + 9, 2, "rgba(12,20,16,.78)"); re(c, x, y0, 6.6, h, "#39443e"); re(c, x, yv(Z.t0), 6.6, yv(ende) - yv(Z.t0), "#34e07a"); re(c, x, y0 + h, 6.6, 4, "#ff3b2f");
      for (let i = 0; i < 9; i += 1) re(c, x + 7.4, y0 + i * 8, i % 2 ? 2 : 3.4, 0.5, "#dfe8e0");
      const ny = yv(Z.t); vl(c, [x - 4, ny - 2.4, x + 1.2, ny, x - 4, ny + 2.4], "#fff"); re(c, x, ny - 0.5, 6.6, 1, "#fff");
      if (Z.t > Z.t0 && !Z.aus && Math.floor(V.z * 12) % 2) { rd(c, x - 1.6, y0 - 3, 14, h + 9, 2); st(c, "#34e07a", 1.2); }
      rd(c, 5, 70, 27, 8.6, 1.4, "rgba(12,20,16,.78)"); text(c, `${Math.max(0, Math.round((Z.hoch * (1 - Math.min(1, Z.t / (ende * 1.02)))) / 10) * 10)} m`, 18.5, 74.6, 5.4, "#fff", TIPP, "center", 700);
    },
  };
