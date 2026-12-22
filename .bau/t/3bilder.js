
  // --- Kaminfeger: Bilderbuch bei Nacht ----------------------------------------
  BILD.kamin = {
    licht: [96, 128, 235],
    hg(c, Z) {
      const film = Boolean(Z.film);
      c.fillStyle = film ? grad(c, 0, 0, 0, H, 0, "#2b1230", 0.5, "#8c2f4b", 1, "#f08a4b") : grad(c, 0, 0, 0, H, 0, "#0b1440", 0.55, "#27408f", 1, "#5a7fd0");
      c.fillRect(0, 0, B, H);
      const r = malWuerfel(1);
      for (let i = 0; i < 34; i += 1) kr(c, 24 + r() * 52, r() * 60, 0.18 + r() * 0.3, `rgba(255,250,225,${0.35 + r() * 0.6})`);
      c.fillStyle = rgrad(c, 52, 32, 12, 34, 0, film ? "rgba(255,214,140,.65)" : "rgba(214,228,255,.5)", 1, "rgba(200,220,255,0)"); c.fillRect(16, 0, 72, 70);
      kr(c, 52, 32, 15, film ? "#ffe2a6" : "#f6f1d8");
      [[46, 27, 3.2], [57, 36, 2.4], [55, 25, 1.5], [47, 39, 1.8], [61, 29, 1.2]].forEach((m) => kr(c, m[0], m[1], m[2], film ? "#f7cd84" : "#e2dcbf"));
      // Dächer in der Ferne
      const fern = film ? "#5b1f3f" : "#1d2f70", nah = film ? "#36122e" : "#13204f";
      [[20, 74, 12, 9], [31, 70, 9, 7], [41, 75, 12, 9], [53, 71, 10, 7], [63, 76, 14, 10]].forEach((d) => { re(c, d[0], d[1], d[2], 30, fern); vl(c, [d[0] - 1, d[1], d[0] + d[2] / 2, d[1] - d[3], d[0] + d[2] + 1, d[1]], fern); });
      [[22, 82, 16, 9], [44, 84, 13, 8], [59, 81, 18, 10]].forEach((d) => { re(c, d[0], d[1], d[2], 20, nah); vl(c, [d[0] - 1, d[1], d[0] + d[2] / 2, d[1] - d[3], d[0] + d[2] + 1, d[1]], nah); re(c, d[0] + 3, d[1] + 2, 2, 2.6, "#ffd27a"); re(c, d[0] + 8, d[1] + 2, 2, 2.6, "#ffb95a"); });
    },
    // Eine Hauswand von 60 Einheiten Höhe, die sich oben und unten schliesst.
    wand: (seite, film) => vorrat(`kamin:wand${seite}${film}`, 25, 60, (c) => {
      const F = film ? ["#4a1f33", "#5d2a3d", "#3a1629", "#ffb25a"] : [["#2c3f86", "#37509f", "#223170", "#ffcf6b"], ["#48367c", "#574596", "#372763", "#ffcf6b"]][seite];
      re(c, 0, 0, 25, 60, F[0]);
      const r = malWuerfel(seite + 3);
      for (let y = 0; y < 60; y += 3) for (let x = (y / 3) % 2 ? -2 : 0; x < 25; x += 5) if (r() < 0.36) rd(c, x + 0.3, y + 0.3, 4.4, 2.4, 0.4, r() < 0.5 ? F[1] : F[2]);
      const kante = seite ? 0 : 23.6;
      re(c, kante, 0, 1.4, 60, F[1]);
      for (let y = 0; y < 60; y += 6) rd(c, seite ? 0 : 21.8, y + 0.4, 3.2, 2.8, 0.4, F[1]);
      const fenster = (x, y, an) => {
        re(c, x - 0.9, y - 0.9, 9.8, 13.4, F[2]);
        c.fillStyle = an ? grad(c, 0, y, 0, y + 11.5, 0, "#fff1b8", 1, "#ff9d3c") : "#14204a"; c.fillRect(x, y, 8, 11.5);
        re(c, x + 3.6, y, 0.8, 11.5, F[2]); re(c, x, y + 5, 8, 0.8, F[2]);
        re(c, x - 3, y - 0.4, 2, 12.3, film ? "#7d2f3a" : "#3d8a86"); re(c, x + 9, y - 0.4, 2, 12.3, film ? "#7d2f3a" : "#3d8a86");
        for (let i = 0; i < 6; i += 1) { re(c, x - 2.7, y + 0.5 + i * 2, 1.4, 0.5, "rgba(0,0,0,.22)"); re(c, x + 9.3, y + 0.5 + i * 2, 1.4, 0.5, "rgba(0,0,0,.22)"); }
        re(c, x - 1.4, y + 12, 10.8, 1.3, "#dfe3f2");
      };
      fenster(seite ? 9 : 7, 6, true); fenster(seite ? 9 : 7, 36, seite === 1);
      if (!seite) { ell(c, 11, 44.5, 2.2, 1.6, "#0a1233"); }
    }),
    huerde: (art, s) => vorrat(`kamin:h${art}${s}`, 18, 15, (c) => {
      // Gemalt für die linke Wand; rechts gespiegelt.
      c.save(); if (s) { c.translate(18, 0); c.scale(-1, 1); }
      if (art === 0) { // Blumenkistchen
        re(c, 1, 11.4, 3, 1.2, "#20120d"); vl(c, [1, 14, 2.4, 14, 10, 11, 8, 11], "#20120d");
        rd(c, 1, 6.6, 13.5, 5, 0.8, "#a8492c"); re(c, 1, 6.6, 13.5, 1.2, "#cf6a3e");
        [[2.6, 5], [5, 3.6], [7.6, 4.8], [10, 3.4], [12.8, 5]].forEach((b, i) => { kr(c, b[0], b[1] + 1.4, 1.9, "#3f9a56"); kr(c, b[0], b[1], 1.7, i % 2 ? "#ff5d6c" : "#ffd84d"); kr(c, b[0], b[1], 0.6, "#fff4d0"); });
      } else if (art === 1) { // Laterne
        re(c, 0.6, 3, 1.2, 9, "#120d18"); re(c, 0.6, 3.4, 9.4, 1.1, "#120d18"); str(c, 1.6, 9, 7, 4.4, "#120d18", 0.7);
        vl(c, [7, 5.6, 13, 5.6, 12, 11.6, 8, 11.6], "#ffe59a"); vl(c, [6.4, 5.8, 13.6, 5.8, 10, 2.6], "#120d18"); re(c, 7.6, 11.4, 4.8, 1.1, "#120d18"); re(c, 9.6, 5.6, 0.7, 6, "#7a5a2a");
      } else { // Balkon
        re(c, 0, 10.4, 15, 1.9, "#e8ecfa"); re(c, 0, 12.3, 14, 0.8, "#8d9ac6");
        re(c, 0, 4.2, 15, 1, "#0f1530"); for (let x = 1; x < 15; x += 2.1) re(c, x, 4.6, 0.6, 6, "#0f1530");
        kr(c, 13, 3.2, 1.6, "#ff7d9b"); kr(c, 10.8, 3.6, 1.3, "#4bb06a");
      }
      c.restore();
    }),
    vorher(Z) { for (let s = 0; s < 2; s += 1) { BILD.kamin.wand(s, Boolean(Z.film)); for (let a = 0; a < 3; a += 1) BILD.kamin.huerde(a, s); } },
    mal(c, Z, V) {
      const Y0 = 62, film = Boolean(Z.film);
      const zurueck = Z.aus < 0 ? -((V.nach * 62) * V.nach) : 0;
      const weg = Z.weg + (Z.aus > 0 ? V.nach * 46 * 0.6 : 0) + (V.vorlauf ? (V.vorlauf - 1) * 10 : 0);
      for (let s = 0; s < 2; s += 1) {
        const k = BILD.kamin.wand(s, film), o = ((weg + s * 17) % 60 + 60) % 60;
        for (let y = o - 60; y < H; y += 60) leg(c, k, s ? 75 : 0, y);
      }
      for (const h of Z.h) {
        const y = Y0 - (h.y - weg);
        if (y < -12 || y > H + 12) continue;
        if (h.art === 1) schein(c, "255,214,120", h.s ? 66 : 34, y - 0.5, 12, 0.75);
        leg(c, BILD.kamin.huerde(h.art, h.s), h.s ? 58.5 : 23.5, y - 8.6);
      }
      // Der Kaminfeger
      const k = Z.luft >= 0 ? Z.luft : 0, flug = Z.luft >= 0;
      const x = lerp(29.4, 70.6, Z.px), y = Y0 - (flug ? Math.sin(k * Math.PI) * 5 : 0) - zurueck * 1.1;
      const blick = Z.seite ? 1 : -1;               // die Wand, an der er klettert
      c.save(); c.translate(x, y);
      if (Z.aus < 0) c.rotate(V.nach * 7 * -blick);
      else if (flug) c.rotate((Z.seite ? -1 : 1) * Math.sin(k * Math.PI) * 0.45);
      c.scale(blick, 1);
      const a = Math.sin(weg * 0.42) * (flug ? 0 : 1), S0 = "#0d0c16", S1 = "#262338";
      // Schal
      c.beginPath(); c.moveTo(-0.5, -3.6); c.quadraticCurveTo(-5, -2.4 + Math.sin(V.z * 9) * 1.4, -9.5, -1.4 + Math.sin(V.z * 9 + 1) * 2); st(c, "#e8364c", 1.7);
      str(c, -3.6, 6.5, -4.6, -8.5, "#7d5a38", 0.8); ell(c, -4.7, -9.2, 2.9, 1.5, "#1a1512"); // Besen
      glied(c, -0.6, 2.6, 3.4, flug ? -0.9 : 0.75 + a * 0.5, 3.6, flug ? -1.4 : 0.05 + a * 0.35, S0, 2);
      glied(c, 0, 2.6, 3.4, flug ? 0.6 : 0.75 - a * 0.5, 3.6, flug ? 0.1 : 0.05 - a * 0.35, S1, 2);
      rd(c, -2.9, -4.4, 5.6, 8, 2.3, S1); re(c, -2.6, 0.4, 5, 0.9, "#c9a14a");
      glied(c, 0.8, -3, 3, flug ? 2.6 : 2 - a * 0.5, 3, flug ? 2.9 : 2.5 - a * 0.3, S1, 1.7);
      kr(c, 0.6, -6.9, 2.7, "#f3c9a5"); re(c, 1.6, -7.5, 0.9, 1.1, "#1a1020"); kr(c, 3, -6.3, 0.55, "#e8a583");
      rd(c, -2.9, -9.8, 7, 1.2, 0.5, S0); rd(c, -1.8, -13.6, 4.8, 4.3, 0.5, S0); re(c, -1.8, -10.7, 4.8, 0.9, "#e8364c");
      c.restore();
    },
  };

  // --- Turmbau: Pixelgrafik -----------------------------------------------------
  // Gemalt auf 100 × 90 grosse Punkte und hart vergrössert.
  const pixelBild = flaeche(100, 90), pixelGrund = flaeche(100, 90);
  BILD.turm = {
    licht: [110, 200, 235],
    hg(c, Z) {
      const p = pixelGrund.getContext("2d");
      const S0 = ["#1b2a6b", "#2c4a9e", "#3f7ac4", "#62aede", "#9ad7ec", "#d6f1ee"];
      S0.forEach((f, i) => re(p, 0, i * 12, 100, 13, f));
      for (let i = 1; i < 6; i += 1) for (let x = 0; x < 100; x += 2) { re(p, x + (i % 2), i * 12 - 1, 1, 1, S0[i]); re(p, x + ((i + 1) % 2), i * 12, 1, 1, S0[i - 1]); }
      const wolke = (x, y) => { re(p, x, y + 2, 17, 3, "#fff"); re(p, x + 3, y, 7, 3, "#fff"); re(p, x + 9, y + 1, 5, 2, "#fff"); re(p, x + 1, y + 5, 15, 1, "#b7dff0"); };
      wolke(6, 33); wolke(76, 26); wolke(64, 48);
      const r = malWuerfel(7);
      for (let x = 0; x < 100;) { const w = 6 + Math.floor(r() * 7), h = 10 + Math.floor(r() * 20); re(p, x, 82 - h, w, h, "#4a72b0"); for (let y = 84 - h; y < 80; y += 3) for (let q = x + 1; q < x + w - 1; q += 2) if (r() < 0.45) re(p, q, y, 1, 1, "#86b8df"); x += w; }
      for (let x = -2; x < 100;) { const w = 7 + Math.floor(r() * 9), h = 5 + Math.floor(r() * 11); re(p, x, 82 - h, w, h, "#2c4680"); for (let y = 84 - h; y < 80; y += 3) for (let q = x + 1; q < x + w - 1; q += 3) if (r() < 0.6) re(p, q, y, 1, 1, "#ffd95a"); x += w + 1; }
      re(p, 0, 82, 100, 8, "#5fb548"); re(p, 0, 82, 100, 1, "#a5e06a"); for (let x = 0; x < 100; x += 3) re(p, x, 83 + (x % 2), 1, 1, "#3f8a38"); re(p, 0, 86, 100, 4, "#8a5a34");
      // Der Kran
      for (let x = 0; x < 100; x += 4) { re(p, x, 14, 4, 1, "#ffcf33"); re(p, x, 18, 4, 1, "#e0a21c"); for (let q = 0; q < 3; q += 1) re(p, x + (x % 8 ? q : 3 - q), 15 + q, 1, 1, "#e0a21c"); }
      re(p, 0, 19, 100, 1, "#8a5f10");
      c.imageSmoothingEnabled = false; c.drawImage(pixelGrund, 0, 0, B, H); c.imageSmoothingEnabled = true;
      void Z;
    },
    F: [["#ff6b5e", "#c43d3c", "#ffa593"], ["#ffc93c", "#d19216", "#ffe88f"], ["#4fc3a1", "#2b8c74", "#94ead0"], ["#a678e8", "#6f47b4", "#d0b2ff"]],
    block(p, x, y, w, n) {
      const f = BILD.turm.F[n % 4];
      const X = Math.round(x - w / 2), W = Math.round(w), Y = Math.round(y);
      re(p, X, Y, W, 11, "#14183c"); re(p, X + 1, Y + 1, W - 2, 9, f[0]); re(p, X + 1, Y + 1, W - 2, 1, f[2]); re(p, X + 1, Y + 9, W - 2, 1, f[1]); re(p, X + W - 2, Y + 1, 1, 9, f[1]);
      for (let q = X + 3; q < X + W - 4; q += 5) { re(p, q, Y + 3, 3, 4, "#14183c"); re(p, q, Y + 3, 3, 3, "#bff3ff"); re(p, q, Y + 3, 1, 1, "#fff"); }
    },
    eigen: true,                                    // malt seinen Grund selbst
    mal(c, Z, V) {
      const p = pixelBild.getContext("2d");
      p.drawImage(pixelGrund, 0, 0);
      const oben = 82 - Z.stock * 11, T = BILD.turm;
      for (let i = 0; i < Z.stock; i += 1) T.block(p, Z.x0 + ((i * 7 + Z.farbe) % 3 - 1) * (i === Z.stock - 1 ? 0 : 1), 82 - (i + 1) * 11, Z.bw, Z.farbe + i);
      // Bauarbeiter
      const jubel = Z.aus > 0 ? Math.floor(V.nach * 9) % 2 : 0;
      const mann = (x, f) => { re(p, x, 77 - jubel * 2, 3, 4, f); re(p, x, 73 - jubel * 2, 3, 3, "#ffce9e"); re(p, x - 1, 73 - jubel * 2, 5, 1, "#ffcf33"); re(p, x, 72 - jubel * 2, 3, 1, "#ffcf33"); re(p, x, 81 - jubel * 2, 1, 1, "#14183c"); re(p, x + 2, 81 - jubel * 2, 1, 1, "#14183c"); if (Z.aus > 0) { re(p, x - 1, 74 - jubel * 2, 1, 3, f); re(p, x + 3, 74 - jubel * 2, 1, 3, f); } };
      mann(9, "#3c6fe0"); mann(86, "#e04f7a"); mann(92, "#3c6fe0");
      const x = Z.fall < 0 ? KANAL.turm.ort(Z, Z.t) : Z.fx;
      const wagen = Z.fall < 0 ? x : KANAL.turm.ort(Z, Z.t);
      re(p, Math.round(wagen) - 5, 15, 10, 5, "#14183c"); re(p, Math.round(wagen) - 4, 16, 8, 3, "#e85a4f");
      if (Z.fall < 0) { re(p, Math.round(wagen), 20, 1, 6, "#14183c"); re(p, Math.round(x) - 4, 25, 9, 1, "#14183c"); T.block(p, x, 26, Z.bw, Z.farbe + Z.stock); } else {
        re(p, Math.round(wagen), 20, 1, 4, "#14183c");
        let y = 26 + (oben - 11 - 26) * Math.min(1, Z.fall) ** 2;
        let fx = Z.fx;
        if (Z.aus < 0) { y += V.nach * V.nach * 210; fx += Math.sign(Z.fx - Z.x0) * V.nach * 26; }
        T.block(p, fx, y, Z.bw, Z.farbe + Z.stock);
        if (Z.aus > 0) for (let i = 0; i < 10; i += 1) { const w = i * 2.4, d = 5 + V.nach * 60; re(p, Math.round(Z.fx + Math.cos(w) * d * 1.1), Math.round(oben - 6 + Math.sin(w) * d * 0.6), 2, 2, i % 2 ? "#fff" : "#ffcf33"); }
        else if (Z.fall > 0 && Z.fall < 1) for (let i = 0; i < 3; i += 1) re(p, Math.round(Z.fx - Z.bw / 2 + 2 + i * (Z.bw / 2 - 2)), Math.round(y) - 7, 1, 5, "#ffffff");
      }
      c.imageSmoothingEnabled = false; c.drawImage(pixelBild, 0, 0, B, H); c.imageSmoothingEnabled = true;
    },
  };

  // --- Tresor: Film noir ----------------------------------------------------------
  BILD.tresor = {
    licht: [200, 205, 215],
    hg(c) {
      c.fillStyle = grad(c, 0, 0, B, H, 0, "#15161a", 0.5, "#3a3c44", 1, "#0a0a0d"); c.fillRect(0, 0, B, H);
      // Licht durch die Jalousie
      c.save(); c.beginPath(); c.moveTo(8, 0); c.lineTo(88, 0); c.lineTo(100, 76); c.lineTo(26, 90); c.closePath(); c.clip();
      for (let i = 0; i < 15; i += 1) { c.fillStyle = `rgba(232,234,242,${0.3 - Math.abs(i - 6) * 0.022})`; vl(c, [0, i * 7 - 10, 100, i * 7 - 22, 100, i * 7 - 18.4, 0, i * 7 - 6.4]); c.fill(); }
      c.restore();
      // Der Schatten des Panzerknackers
      c.save(); c.globalAlpha = 0.86;
      vl(c, [-2, 90, -2, 60, 6, 53, 15, 51, 22, 55, 28, 66, 30, 90], "#050506"); ell(c, 14, 44, 6.4, 8, "#050506"); ell(c, 14.5, 38.4, 12, 2.3, "#050506", -0.08); rd(c, 7.4, 28, 13.4, 10.5, 3, "#050506"); vl(c, [20, 45, 24, 47.4, 19.6, 49], "#050506");
      c.restore();
      // Die Tür
      const x = 56, y = 49;
      c.fillStyle = rgrad(c, x + 5, y + 7, 28, 43, 0, "rgba(0,0,0,.8)", 1, "rgba(0,0,0,0)"); c.fillRect(8, 2, 92, 88);
      kr(c, x, y, 37, "#24262b"); c.fillStyle = grad(c, x - 30, y - 30, x + 30, y + 30, 0, "#e6e8ee", 0.32, "#8b8f99", 0.55, "#40434b", 0.75, "#9ca0aa", 1, "#2a2c31"); kr(c, x, y, 36); c.fill();
      c.fillStyle = grad(c, x - 26, y - 26, x + 26, y + 26, 0, "#3a3d44", 0.5, "#7f838d", 1, "#1c1d21"); kr(c, x, y, 32); c.fill();
      for (let i = 0; i < 16; i += 1) { const w = (i / 16) * TAU; kr(c, x + Math.cos(w) * 34, y + Math.sin(w) * 34, 1.1, "#17181b"); kr(c, x + Math.cos(w) * 34 - 0.3, y + Math.sin(w) * 34 - 0.3, 0.6, "#d8dbe2"); }
      kr(c, x, y, 29.5, "#0c0d0f"); c.fillStyle = grad(c, x, y - 28, x, y + 28, 0, "#f2f3f6", 0.5, "#c4c7ce", 1, "#7c8089"); kr(c, x, y, 28.6); c.fill();
      for (let i = 0; i < 60; i += 1) { const w = (i / 60) * TAU, l = i % 5 ? 1.6 : 3.2; c.beginPath(); c.moveTo(x + Math.cos(w) * 28, y + Math.sin(w) * 28); c.lineTo(x + Math.cos(w) * (28 - l), y + Math.sin(w) * (28 - l)); st(c, "#1a1b1f", i % 5 ? 0.35 : 0.7, "butt"); }
      for (let i = 0; i < 12; i += 1) { const w = (i / 12) * TAU - Math.PI / 2; text(c, String(i * 5), x + Math.cos(w) * 21.4, y + Math.sin(w) * 21.4, 3.4, "#24262b", SERIF, "center", 700); }
    },
    griff: () => vorrat("tresor:griff", 34, 34, (c) => {
      const x = 17, y = 17;
      kr(c, x + 1, y + 1.6, 13.4, "rgba(0,0,0,.35)"); c.fillStyle = grad(c, 5, 5, 29, 29, 0, "#fff", 0.4, "#aeb2bb", 0.6, "#5b5e67", 1, "#c5c8d0"); kr(c, x, y, 13); c.fill();
      for (let i = 0; i < 36; i += 1) { const w = (i / 36) * TAU; str(c, x + Math.cos(w) * 11.4, y + Math.sin(w) * 11.4, x + Math.cos(w) * 12.8, y + Math.sin(w) * 12.8, "#33353b", 0.6); }
      c.fillStyle = grad(c, 8, 8, 26, 26, 0, "#4a4d55", 1, "#121316"); kr(c, x, y, 9.6); c.fill(); c.fillStyle = grad(c, 10, 10, 24, 24, 0, "#eceef2", 1, "#62656e"); kr(c, x, y, 5); c.fill();
    }),
    vorher() { BILD.tresor.griff(); },
    mal(c, Z, V) {
      const x = 56, y = 49;
      const auf = Z.aus > 0 ? aus3(V.nach / 0.4) : 0;
      // Die Kerbe, die einzige Farbe im Bild
      if (!auf) {
        const puls = 0.75 + 0.25 * Math.sin(V.z * 8);
        schein(c, "255,196,60", x + Math.cos(Z.kerbe) * 25, y + Math.sin(Z.kerbe) * 25, 15, 0.55 * puls);
        c.beginPath(); c.arc(x, y, 25.4, Z.kerbe - Z.hw, Z.kerbe + Z.hw); st(c, "#a86a00", 7.4, "butt");
        c.beginPath(); c.arc(x, y, 25.4, Z.kerbe - Z.hw + 0.02, Z.kerbe + Z.hw - 0.02); st(c, "#ffc935", 6, "butt");
        c.beginPath(); c.arc(x, y, 27.2, Z.kerbe - Z.hw + 0.05, Z.kerbe + Z.hw - 0.05); st(c, "#fff0b0", 1, "butt");
      }
      dreh(c, BILD.tresor.griff(), x, y, Z.w + auf * 3);
      c.save(); c.translate(x, y); c.rotate(Z.w + auf * 3);
      vl(c, [3, -2.2, 26.5, -0.55, 29, 0, 26.5, 0.55, 3, 2.2], Z.aus < 0 ? "#ff3b30" : "#101114"); vl(c, [4, -0.9, 26, -0.25, 26, 0, 4, 0], "rgba(255,255,255,.5)");
      c.restore(); kr(c, x, y, 2.4, "#101114"); kr(c, x - 0.6, y - 0.6, 1, "#e6e8ee");
      const t = Z.t - Z.klick;
      if (Z.klick > 0 && t < 0.25 && !auf) { c.globalAlpha = 1 - t / 0.25; c.beginPath(); c.arc(x, y, 14 + t * 90, 0, TAU); st(c, "#ffd873", 1.4); c.globalAlpha = 1; }
      for (let i = 0; i < Z.n; i += 1) { const q = x - (Z.n - 1) * 3.4 + i * 6.8; kr(c, q, 87, 2, "#0c0d0f"); kr(c, q, 87, 1.4, i < Z.i ? "#ffc935" : "#44474f"); }
      if (auf) {
        // Die Tür schwingt auf: Gold dahinter
        c.globalAlpha = auf; schein(c, "255,206,90", x, y, 52, auf);
        c.save(); c.translate(x, y); c.beginPath(); c.arc(0, 0, 30, 0, TAU); c.clip();
        re(c, -30, -30, 60, 60, "#3b2300"); c.globalAlpha = 1;
        for (let r = 0; r < 5; r += 1) for (let i = 0; i < 6 - r; i += 1) { const bx = -26 + i * 9.4 + r * 4.7, by = 22 - r * 7; vl(c, [bx, by, bx + 8.6, by, bx + 7, by - 5.4, bx + 1.6, by - 5.4], r % 2 ? "#ffd34d" : "#ffc02a"); vl(c, [bx + 1.6, by - 5.4, bx + 7, by - 5.4, bx + 6.4, by - 6.6, bx + 2.2, by - 6.6], "#fff0ad"); }
        c.scale(1 - auf * 0.94, 1); c.translate(-30 * auf * 8, 0); kr(c, 0, 0, 31, "#9a9ea8"); kr(c, 0, 0, 27, "#6a6e78");
        c.restore();
      }
    },
  };

  // --- Drehscheibe: die grosse Samstagabendshow, 1974 --------------------------------
  BILD.scheibe = {
    licht: [255, 160, 60],
    hg(c) {
      re(c, 0, 0, B, H, "#5a1f0d");
      const F = ["#e2622a", "#f2a13b", "#7a2b12", "#f5d08a"];
      for (let i = 0; i < 32; i += 1) { const a = (i / 32) * TAU, b = ((i + 1) / 32) * TAU; vl(c, [50, 40, 50 + Math.cos(a) * 90, 40 + Math.sin(a) * 90, 50 + Math.cos(b) * 90, 40 + Math.sin(b) * 90], F[i % 4]); }
      c.fillStyle = rgrad(c, 50, 40, 20, 78, 0, "rgba(255,226,150,.5)", 0.45, "rgba(120,30,0,0)", 1, "rgba(40,6,0,.75)"); c.fillRect(0, 0, B, H);
      // Showtreppe und Vorhang
      for (let i = 0; i < 4; i += 1) { re(c, 0, 74 + i * 4, B, 4, ["#8e2f14", "#a53a18", "#bd481d", "#d65a26"][i]); re(c, 0, 74 + i * 4, B, 0.7, "#ffd27a"); }
      for (const s of [0, 1]) { c.save(); if (s) { c.translate(100, 0); c.scale(-1, 1); } for (let i = 0; i < 5; i += 1) { c.fillStyle = grad(c, i * 3.4, 0, i * 3.4 + 3.6, 0, 0, "#5e0f1c", 0.5, "#c22a3c", 1, "#5e0f1c"); c.beginPath(); c.moveTo(i * 3.4, 0); c.lineTo(i * 3.4 + 3.6, 0); c.quadraticCurveTo(i * 3 + 2, 50, i * 1.6 + 2.6, 90); c.lineTo(i * 1.6, 90); c.quadraticCurveTo(i * 3 - 1, 50, i * 3.4, 0); c.fill(); } c.restore(); }
      kr(c, 51, 42, 32, "rgba(40,8,0,.45)"); kr(c, 50, 40, 31.6, "#7a4a12"); c.fillStyle = grad(c, 20, 10, 80, 70, 0, "#ffe7a3", 0.5, "#c98a26", 1, "#7a4a12"); kr(c, 50, 40, 31); c.fill(); kr(c, 50, 40, 27.4, "#3a1206");
    },
    scheibe: (hw) => vorrat(`scheibe:s${hw}`, 54, 54, (c) => {
      const F = ["#f7ead0", "#1f8a8c", "#e2622a", "#7a2b12"];
      const n = 11, frei = TAU - 2 * hw;
      for (let i = 0; i < n; i += 1) { const a = hw + (i / n) * frei, b = hw + ((i + 1) / n) * frei; c.beginPath(); c.moveTo(27, 27); c.arc(27, 27, 26.6, a, b); c.closePath(); c.fillStyle = F[i % 4]; c.fill(); c.strokeStyle = "#3a1206"; c.lineWidth = 0.5; c.stroke(); }
      c.beginPath(); c.moveTo(27, 27); c.arc(27, 27, 26.6, -hw, hw); c.closePath(); c.fillStyle = rgrad(c, 27, 27, 4, 27, 0, "#fff6c9", 0.6, "#ffcf33", 1, "#f0a10a"); c.fill(); c.strokeStyle = "#fff"; c.lineWidth = 0.9; c.stroke();
      c.save(); c.translate(27, 27); c.translate(18, 0); c.beginPath(); for (let i = 0; i < 10; i += 1) { const w = (i / 10) * TAU, r = i % 2 ? 2 : 4.8; c.lineTo(Math.cos(w) * r, Math.sin(w) * r); } c.closePath(); c.fillStyle = "#c2410c"; c.fill(); c.restore();
      kr(c, 27, 27, 6.4, "#3a1206"); c.fillStyle = rgrad(c, 25.5, 25.5, 0, 6, 0, "#fff2c4", 1, "#c98a26"); kr(c, 27, 27, 5.2); c.fill();
    }),
    pfeil(c, x, y, rot, f = "#d11f3f") {
      c.save(); c.translate(x, y); if (rot) c.rotate(rot);
      vl(c, [-0.45, 0, 0.45, 0, 0, -3.4], "#dfe5ee"); re(c, -0.7, -0.2, 1.4, 5, "#c9a14a"); re(c, -0.35, 4.6, 0.7, 6, "#2a1a10");
      vl(c, [0, 6.6, 2.9, 9.4, 2.9, 13.6, 0, 11], f); vl(c, [0, 6.6, -2.9, 9.4, -2.9, 13.6, 0, 11], "#ff5872"); c.restore();
    },
    vorher(Z) { BILD.scheibe.scheibe(Z.hw); schein(document.createElement("canvas").getContext("2d"), "255,220,130", 0, 0, 1); },
    mal(c, Z, V) {
      const S = BILD.scheibe;
      const nachlauf = V.nach > 0 ? Z.om * 0.5 * (1 - Math.exp(-V.nach * 3)) : 0;
      const w = Z.w + nachlauf;
      dreh(c, S.scheibe(Z.hw), 50, 40, w);
      for (let i = 0; i < Z.pfeile.length; i += 1) { const a = w + Z.pfeile[i]; S.pfeil(c, 50 + Math.cos(a) * 23, 40 + Math.sin(a) * 23, a - Math.PI / 2, "#1d5e86"); }
      const takt = Math.floor(V.z * (Z.aus > 0 ? 12 : 5));
      for (let i = 0; i < 24; i += 1) { const a = (i / 24) * TAU; const an = (i + takt) % 3 === 0; kr(c, 50 + Math.cos(a) * 29.2, 40 + Math.sin(a) * 29.2, 1.05, an ? "#fffbe6" : "#a8701a"); if (an) schein(c, "255,220,130", 50 + Math.cos(a) * 29.2, 40 + Math.sin(a) * 29.2, 3.6, 0.7); }
      if (Z.flug < 1 || !Z.aus) {
        const k = Math.max(0, Z.flug);
        const y = lerp(73 + Math.sin(V.z * 7) * 0.6, 63, k);
        if (k > 0) for (let i = 0; i < 3; i += 1) re(c, 49 + i, y + 12, 0.35, 8, "rgba(255,255,255,.6)");
        S.pfeil(c, 50, y, 0);
      } else { const a = Math.PI / 2 + nachlauf; if (Z.aus > 0 || V.nach < 0.12) S.pfeil(c, 50 + Math.cos(a) * 23, 40 + Math.sin(a) * 23, a - Math.PI / 2); else S.pfeil(c, 50 + V.nach * 26, 63 + V.nach * V.nach * 130, V.nach * 9); }
      if (Z.aus > 0) konfetti(c, V.nach, 50, 40, 1);
    },
  };
  // Konfetti aus dem Nichts: 26 Schnipsel, allein aus der Zeit gerechnet.
  const KONFETTI = ["#ffcf33", "#ff5d6c", "#41c7c7", "#fff6d8", "#8f6bff"];
  function konfetti(c, t, x, y, kraft) {
    for (let i = 0; i < 26; i += 1) {
      const w = i * 2.399, v = (26 + (i * 37) % 34) * kraft;
      const px = x + Math.cos(w) * v * t * 1.5, py = y + Math.sin(w) * v * t * 1.2 - 16 * t + 62 * t * t;
      c.save(); c.translate(px, py); c.rotate(t * 9 + i); re(c, -1, -0.6 * Math.cos(t * 13 + i), 2, 1.3 * Math.abs(Math.cos(t * 13 + i)) + 0.2, KONFETTI[i % 5]); c.restore();
    }
  }

  // --- Dachläufer: Neonstadt, Videokassette 1986 ------------------------------------------
  BILD.dach = {
    licht: [255, 70, 190],
    hg(c, Z) {
      const film = Boolean(Z.film);
      c.fillStyle = film ? grad(c, 0, 0, 0, 66, 0, "#04121f", 0.5, "#0b4a5c", 1, "#41d3b8") : grad(c, 0, 0, 0, 66, 0, "#12063a", 0.45, "#5b1280", 0.8, "#e0308c", 1, "#ff9a56"); c.fillRect(0, 0, B, H);
      const r = malWuerfel(11);
      for (let i = 0; i < 40; i += 1) kr(c, r() * 100, r() * 34, 0.15 + r() * 0.25, "rgba(255,255,255,.75)");
      // Die gestreifte Sonne
      c.save(); kr(c, 64, 40, 20); c.clip();
      c.fillStyle = film ? grad(c, 0, 20, 0, 60, 0, "#eafff4", 1, "#1fb7c4") : grad(c, 0, 20, 0, 60, 0, "#fff27a", 0.5, "#ff9a3d", 1, "#ff2e8a"); c.fillRect(40, 18, 50, 44); c.restore();
      c.save(); kr(c, 64, 40, 20.4); c.clip(); for (let i = 0; i < 7; i += 1) re(c, 40, 37 + i * 3.4, 50, 0.5 + i * 0.33, film ? "#0d5766" : "#a01c86"); c.restore();
      c.fillStyle = rgrad(c, 64, 40, 18, 44, 0, film ? "rgba(90,255,220,.3)" : "rgba(255,110,180,.42)", 1, "rgba(255,90,170,0)"); c.fillRect(14, 0, 86, 86);
    },
    reihe: (i, film) => vorrat(`dach:reihe${i}${film}`, 80, 46, (c) => {
      const r = malWuerfel(20 + i), f = film ? ["#0a3a49", "#062531"][i] : ["#4a1470", "#250a48"][i], licht0 = film ? ["#3fd2c0", "#c8fff0"][i] : ["#ff6ab0", "#ffd36a"][i];
      for (let x = 0; x < 80;) {
        const w = Math.min(80 - x, 6 + Math.floor(r() * 8)), h = (i ? 12 : 22) + r() * (i ? 14 : 20);
        re(c, x, 46 - h, w + 0.2, h, f);
        if (r() < 0.4) re(c, x + w / 2 - 0.2, 46 - h - 4, 0.4, 4, f);
        for (let y = 48 - h; y < 45; y += 2.4) for (let q = x + 1; q < x + w - 1; q += 1.9) if (r() < 0.28) re(c, q, y, 0.9, 1.1, licht0);
        x += w;
      }
    }),
    haus: (art, film) => vorrat(`dach:haus${art}${film}`, 40, 52, (c) => {
      const N = film ? ["#58ffe0", "#8affc1", "#58ffe0", "#e4ff7a"] : ["#38f2ff", "#ff4fd0", "#8f7bff", "#ffd94a"], n = N[art];
      c.fillStyle = grad(c, 0, 0, 0, 52, 0, film ? "#0b2430" : "#1c0d3e", 1, "#05020f"); c.fillRect(0, 0, 40, 52);
      const r = malWuerfel(30 + art);
      for (let y = 6; y < 50; y += 5.4) for (let x = 2.4; x < 38; x += 4.6) { const an = r(); if (an < 0.34) re(c, x, y, 2.6, 3.2, an < 0.12 ? n : film ? "#2a7d80" : "#7a3ba8"); else re(c, x, y, 2.6, 3.2, "rgba(255,255,255,.05)"); }
      c.fillStyle = n; c.globalAlpha = 0.25; c.fillRect(0, 0, 40, 2.6); c.globalAlpha = 1; c.fillRect(0, 0, 40, 0.9);
    }),
    laeufer(c, x, y, takt, luft, f, f2) {
      c.save(); c.translate(x, y);
      const a = luft ? 0.95 : Math.sin(takt), b = luft ? -0.75 : -Math.sin(takt), q = luft ? 0 : Math.abs(Math.cos(takt)) * 0.8;
      c.translate(0, -q); c.rotate(luft ? -0.06 : 0.1);
      glied(c, -0.3, -6, 3.3, b * 0.95 + 0.25, 3.3, Math.min(0.1, b) * 1.4 - 0.25, f2, 1.75);
      glied(c, 0.1, -10.6, 2.5, a * 1.1 - 0.2, 2.5, a * 0.9 + 0.8, f2, 1.4);
      str(c, 0, -6.2, 0.9, -11, f, 3.5);
      glied(c, 0.1, -6, 3.3, a * 0.95 + 0.25, 3.3, Math.min(0.1, a) * 1.4 - 0.25, f, 1.85);
      kr(c, 1.7, -14, 2.15, f); vl(c, [0.8, -15.8, -3.8, -15.6 + Math.sin(takt * 0.7), -3, -14, 0.4, -13.6], f);
      glied(c, 0.6, -10.8, 2.5, b * 1.1 - 0.1, 2.5, b * 0.9 + 0.9, f, 1.5);
      c.restore();
    },
    vorher(Z) { const f = Boolean(Z.film); for (let i = 0; i < 2; i += 1) BILD.dach.reihe(i, f); for (let i = 0; i < 4; i += 1) BILD.dach.haus(i, f); },
    mal(c, Z, V) {
      const D = BILD.dach, film = Boolean(Z.film), XS = KANAL.dach.XS, G = 61;
      const x = Z.x + (Z.aus > 0 ? V.nach * 45 : Z.aus < 0 ? 0 : 0) - (V.vorlauf ? (1 - V.vorlauf) * 14 : 0);
      for (let i = 0; i < 2; i += 1) { const k = D.reihe(i, film), o = (x * [0.14, 0.34][i]) % 80; for (let q = -o; q < B; q += 80) leg(c, k, q, i ? 40 : 28); }
      for (const d of Z.D) {
        const a = d.a - x + XS, b = d.b - x + XS, y = G - d.h;
        if (b < 0 || a > B) continue;
        const k = D.haus(d.art, film);
        for (let q = a; q < Math.min(b, B); q += 40) { const w = Math.min(40, b - q); if (q + w < 0) continue; c.drawImage(k, 0, 0, (w / 40) * k.width, k.height, q, y, w + 0.05, 52); }
        const n = film ? "#58ffe0" : ["#38f2ff", "#ff4fd0", "#8f7bff", "#ffd94a"][d.art];
        re(c, a, y, 0.7, 40, n); re(c, b - 0.7, y, 0.7, 40, n);
      }
      let y = G - Z.y, dx = XS;
      let dy = 0, rot = 0;
      if (Z.aus < 0) { dy = V.nach * V.nach * 120 - V.nach * 14; rot = V.nach * 6; }
      const takt = Z.x * 0.3 + V.nach * 13;
      if (Z.aus < 0) { c.save(); c.translate(dx, y - 8 + dy); c.rotate(-rot); D.laeufer(c, 0, 8, 1, true, "#fff", "#ff4fd0"); c.restore(); return; }
      // Leuchtspur
      for (let i = 4; i > 0; i -= 1) { c.globalAlpha = 0.09 * (5 - i); const vy = Z.luft ? Z.vy * i * 0.02 : 0; D.laeufer(c, dx - i * 2.3, y + vy, takt - i * 0.35, Z.luft, film ? "#58ffe0" : "#ff4fd0", film ? "#58ffe0" : "#38f2ff"); }
      c.globalAlpha = 1;
      schein(c, film ? "90,255,220" : "255,90,210", dx, y - 8, 13, 0.4);
      D.laeufer(c, dx, y, takt, Z.luft, "#ffffff", film ? "#9dfbe6" : "#ffc2ee");
    },
  };

  // --- Brückenbauer: Bastelsendung aus Papier -------------------------------------------------
  // Papier mit Schatten: nur beim Vormalen.
  function papier(c, mal, f, tief = 1) {
    c.save(); c.shadowColor = "rgba(40,20,30,.38)"; c.shadowBlur = 1.8 * tief * bau.u; c.shadowOffsetY = 0.9 * tief * bau.u; c.shadowOffsetX = 0.4 * tief * bau.u;
    c.fillStyle = f; c.beginPath(); mal(c); c.fill(); c.restore();
  }
  BILD.bruecke = {
    licht: [255, 220, 170], X0: 20, Y0: 64,
    hg(c, Z) {
      const S = BILD.bruecke, xr = S.X0 + Z.luecke;
      re(c, 0, 0, B, H, "#f6c9a4");
      const r = malWuerfel(41);
      papier(c, () => kr(c, 78, 22, 11), "#fff0b3"); papier(c, () => kr(c, 78, 22, 7.4), "#ffc94a", 0.6);
      papier(c, () => { c.moveTo(-2, 52); for (let x = -2; x <= 102; x += 13) c.lineTo(x + 6.5, 31 + r() * 14), c.lineTo(x + 13, 46 + r() * 8); c.lineTo(102, 92); c.lineTo(-2, 92); }, "#e59a8a");
      papier(c, () => { c.moveTo(-2, 60); for (let x = -2; x <= 102; x += 17) c.quadraticCurveTo(x + 8.5, 43 + r() * 9, x + 17, 56 + r() * 5); c.lineTo(102, 92); c.lineTo(-2, 92); }, "#b9758c");
      for (let i = 0; i < 9; i += 1) { const x = 4 + i * 12 + r() * 5; papier(c, () => { c.moveTo(x, 68); c.lineTo(x + 3, 52 - r() * 4); c.lineTo(x + 6, 68); }, i % 2 ? "#5d8a6e" : "#73a27c", 0.6); }
      // Ufer links, Pfeiler rechts
      papier(c, () => { c.moveTo(-3, S.Y0); c.lineTo(S.X0, S.Y0); c.lineTo(S.X0 - 2, 74); c.lineTo(S.X0 - 0.5, 92); c.lineTo(-3, 92); }, "#8a5a44");
      papier(c, () => { c.moveTo(-3, S.Y0 - 0.2); c.lineTo(S.X0 + 0.6, S.Y0 - 0.2); c.lineTo(S.X0 + 0.2, S.Y0 + 2.8); for (let x = S.X0 - 2; x > -4; x -= 3) c.lineTo(x, S.Y0 + (x % 2 ? 4.4 : 2.6)); c.lineTo(-3, S.Y0 + 3); }, "#7cb35f", 0.5);
      papier(c, () => { c.moveTo(xr, S.Y0); c.lineTo(xr + Z.breit, S.Y0); c.lineTo(xr + Z.breit + 1.4, 92); c.lineTo(xr - 1.4, 92); }, "#a56a4c");
      papier(c, () => c.rect(xr - 0.8, S.Y0 - 0.2, Z.breit + 1.6, 3), "#7cb35f", 0.5);
      // Rote Mitte des Pfeilers: Da sitzt der Balken am besten.
      re(c, xr + Z.breit / 2 - 1.3, S.Y0 - 0.2, 2.6, 3, "#e8464f");
      papier(c, () => { c.moveTo(xr + Z.breit / 2, S.Y0 - 0.4); c.lineTo(xr + Z.breit / 2 + 0.7, S.Y0 - 0.4); c.lineTo(xr + Z.breit / 2 + 0.7, S.Y0 - 13); c.lineTo(xr + Z.breit / 2 + 7.5, S.Y0 - 10.4); c.lineTo(xr + Z.breit / 2, S.Y0 - 7.8); }, "#e8464f", 0.5);
    },
    ziege: () => vorrat("bruecke:ziege", 17, 16, (c) => {
      papier(c, () => { c.moveTo(4, 13.6); c.lineTo(4, 8); c.lineTo(11, 7.4); c.lineTo(11.6, 13.6); c.lineTo(10.2, 13.6); c.lineTo(9.6, 10.6); c.lineTo(5.8, 10.6); c.lineTo(5.4, 13.6); }, "#fff7ea", 0.4);
      papier(c, () => { c.moveTo(10, 8.6); c.lineTo(11, 4); c.lineTo(14.6, 5); c.lineTo(15.4, 7); c.lineTo(12.4, 7.6); c.lineTo(11.6, 9.4); }, "#fff7ea", 0.4);
      c.beginPath(); c.moveTo(11.4, 4.3); c.quadraticCurveTo(10.4, 1.4, 8.2, 1.2); st(c, "#8a5a44", 0.9); c.beginPath(); c.moveTo(12.4, 4.2); c.quadraticCurveTo(12, 1.2, 10, 0.7); st(c, "#8a5a44", 0.9);
      kr(c, 13, 5.6, 0.45, "#2a1a1a"); vl(c, [13.6, 7.4, 14.6, 7.2, 13.8, 9.2], "#e6d8c4"); vl(c, [4, 8, 2.4, 6.6, 4.4, 8.8], "#fff7ea"); re(c, 11.1, 8, 1.6, 0.9, "#e8464f"); kr(c, 12, 9.4, 0.7, "#ffc94a");
    }),
    wasser: (i) => vorrat(`bruecke:w${i}`, 120, 18, (c) => papier(c, () => { c.moveTo(0, 6); for (let x = 0; x < 120; x += 6) c.quadraticCurveTo(x + 3, i ? 2 : 1, x + 6, 6); c.lineTo(120, 19); c.lineTo(0, 19); }, ["#4aa5b8", "#2f7f9c"][i], 0.7)),
    vorher() { BILD.bruecke.ziege(); BILD.bruecke.wasser(0); BILD.bruecke.wasser(1); },
    mal(c, Z, V) {
      const S = BILD.bruecke, x0 = S.X0, y0 = S.Y0;
      const wk = vorrat("bruecke:wolke", 24, 14, (q) => papier(q, () => { q.arc(7, 8, 4.4, 0, TAU); q.arc(13, 6.4, 5, 0, TAU); q.arc(18, 8.6, 3.6, 0, TAU); q.rect(6, 8, 13, 4.2); }, "#fffaf0", 0.7));
      for (let i = 0; i < 2; i += 1) { const x = [22, 52][i] + Math.sin(V.z * 1.6 + i * 2) * 2.4; re(c, x + 11.6, 0, 0.25, [13, 6][i], "rgba(90,50,40,.6)"); leg(c, wk, x, [11, 4][i]); }
      leg(c, S.wasser(0), -10 + Math.sin(V.z * 1.5) * 3, 74);
      // Der Balken
      const zuKurz = Z.aus < 0;
      const w = Z.kipp * Math.PI / 2 + (zuKurz ? V.nach * 1.7 : 0);
      if (Z.l > 0) {
        c.save(); c.translate(x0, y0 - 0.4 + (zuKurz ? V.nach * V.nach * 95 : 0)); c.rotate(w);
        re(c, 0.5, -Z.l + 0.4, 2.7, Z.l, "rgba(40,20,30,.28)");
        re(c, -1.5, -Z.l, 3, Z.l, "#d99a55"); re(c, -1.5, -Z.l, 0.9, Z.l, "#efbd7d");
        for (let y = 5; y < Z.l; y += 5) re(c, -1.5, -y, y % 10 ? 1.2 : 2.2, 0.35, "#8a5a2c");
        c.restore();
      }
      // Die Ziege wartet und geht dann hinüber
      const drueben = Z.aus > 0 ? aus3(V.nach / 0.5) : 0;
      const zx = lerp(1.5, x0 + Z.luecke - 4 + Z.breit / 2 - 5, drueben), zy = y0 - 14.2 - (drueben > 0 && drueben < 1 ? Math.abs(Math.sin(drueben * 12)) * 3 : 0) - (Z.lage === 1 ? Math.abs(Math.sin(V.z * 14)) * 0.5 : 0);
      leg(c, S.ziege(), zx, zy);
      leg(c, S.wasser(1), -14 - Math.sin(V.z * 1.9) * 3, 79);
      if (zuKurz && V.nach > 0.4) for (let i = 0; i < 9; i += 1) { const t = V.nach - 0.4, q = (i - 4) * 5; kr(c, x0 + Z.l * 0.55 + q * (0.6 + t * 2), 79 - t * 46 + t * t * 130 + Math.abs(q) * 0.3, 1.2, "#bfe9f2"); }
    },
  };

  // --- Liftboy: Hotelquerschnitt, 1958 -------------------------------------------------------------
  BILD.lift = {
    licht: [120, 215, 190], YB: 80,
    hg(c, Z) {
      const yz = 80 - Z.ziel;
      re(c, 0, 0, B, H, "#1c3a40");
      const F = [["#f2c14e", "#d99b2b"], ["#e4643e", "#b8472a"], ["#3f9c95", "#2b7772"], ["#f3e3c3", "#d6bf95"]];
      const boeden = [yz - 42, yz - 21, yz, yz + 21, yz + 42, yz + 63].filter((y) => y < 78 && y > -4); boeden.push(80);
      boeden.sort((a, b) => a - b);
      let vor = -4;
      const r = malWuerfel(51 + Math.round(Z.ziel));
      boeden.forEach((y, i) => {
        const h = y - vor, ziel = Math.abs(y - yz) < 0.01, f = ziel ? F[3] : F[i % 3], halle = y === 80;
        for (const s of [0, 1]) {
          const x = s ? 65 : 0;
          re(c, x, vor, 35, h, f[0]);
          for (let q = x + 1.6; q < x + 35; q += 4) re(c, q, vor, 0.9, h, f[1]);
          re(c, x, y - 4.6, 35, 0.5, "rgba(255,255,255,.4)"); re(c, x, y - 4.1, 35, 4.1, "rgba(30,20,20,.2)");
          if (h > 13) {
            const bx = s ? 88 : 12;
            if (halle && !s) { rd(c, 4, y - 9, 20, 9, 1, "#5b2f22"); re(c, 3, y - 10, 22, 1.4, "#c98a4a"); kr(c, 9, y - 12, 1.6, "#ffd76a"); }
            else if (halle) { ell(c, 86, y - 5, 5, 6, "#2f7a4d"); re(c, 84, y - 3, 4, 3, "#a8492c"); } else if (i % 2 === s) { rd(c, bx - 6, y - h + 5, 12, 6.5, 0.6, "#2b1d16"); re(c, bx - 5.2, y - h + 5.8, 10.4, 4.9, r() < 0.5 ? "#7fc8d8" : "#ffe3a3"); vl(c, [bx - 5.2, y - h + 10.7, bx - 1, y - h + 7.4, bx + 1.6, y - h + 9.2, bx + 3.4, y - h + 8, bx + 5.2, y - h + 10.7], "#3f7d63"); } else {
              re(c, bx - 5, y - 13, 10, 13, "#7b3f28"); re(c, bx - 4, y - 12, 8, 12, "#9c5535"); kr(c, bx + 2.6, y - 6, 0.6, "#ffd76a"); text(c, String(200 + i * 100 + 4), bx, y - 9.6, 2.4, "#ffe9b0", SERIF);
            }
          }
        }
        vor = y;
      });
      boeden.forEach((y) => { for (const x of [0, 65]) { re(c, x, y, 35, 1.8, "#2b1d16"); re(c, x, y, 35, 0.6, "#8a5a3a"); } });
      // Der Schacht
      c.fillStyle = grad(c, 35, 0, 65, 0, 0, "#0c1a1e", 0.5, "#1f3e45", 1, "#0c1a1e"); c.fillRect(35, 0, 30, H);
      for (let y = 2; y < H; y += 6) re(c, 35, y, 30, 0.4, "rgba(255,255,255,.05)");
      for (const x of [35, 62.6]) { c.fillStyle = grad(c, x, 0, x + 2.4, 0, 0, "#7d8d92", 0.5, "#e6eef0", 1, "#5d6c70"); c.fillRect(x, 0, 2.4, H); }
      // Die Marke auf der Höhe des Stockwerks, so breit wie erlaubt
      re(c, 31, yz - Z.tol, 4, Z.tol * 2, "#167a4c"); re(c, 65, yz - Z.tol, 4, Z.tol * 2, "#167a4c"); re(c, 31, yz - 0.7, 38, 1.4, "#3bff9c"); vl(c, [27.4, yz - 3, 33, yz, 27.4, yz + 3], "#3bff9c"); vl(c, [72.6, yz - 3, 67, yz, 72.6, yz + 3], "#3bff9c");
      // Die Dame mit Koffer
      const x = 77;
      ell(c, x, yz - 0.2, 5, 0.8, "rgba(0,0,0,.25)"); vl(c, [x - 3.6, yz - 3, x + 3.6, yz - 3, x + 2, yz - 10, x - 2, yz - 10], "#c8324a"); re(c, x - 1.4, yz - 3.2, 0.9, 3, "#f0c39c"); re(c, x + 0.6, yz - 3.2, 0.9, 3, "#f0c39c"); kr(c, x, yz - 12.2, 2.1, "#f0c39c"); ell(c, x + 0.3, yz - 13.3, 3.6, 1.2, "#c8324a"); kr(c, x + 1.7, yz - 12, 1.4, "#3a1d12"); str(c, x - 1.6, yz - 9, x - 4, yz - 5.2, "#f0c39c", 1); rd(c, x - 8, yz - 4.8, 5.6, 4.6, 0.6, "#7b4a22"); re(c, x - 6.2, yz - 5.6, 2, 0.8, "#3a1d12");
    },
    kabine: () => vorrat("lift:kabine", 26, 20, (c) => {
      rd(c, 0.4, 0.4, 25.2, 19.4, 1.4, "#7a4a12"); c.fillStyle = grad(c, 0, 1, 0, 18, 0, "#fff3c9", 1, "#e8b65a"); rd(c, 1.6, 1.8, 22.8, 16.6, 0.8); c.fill();
      for (let x = 3; x < 24; x += 3.6) re(c, x, 1.8, 0.4, 16.6, "rgba(140,80,20,.35)");
      re(c, 0.4, 18.2, 25.2, 1.6, "#c98a26"); ell(c, 13, 2.4, 3.4, 1.2, "#fff");
      // Der Liftboy
      re(c, 11, 13.6, 1.6, 4.6, "#2a2438"); re(c, 13.6, 13.6, 1.6, 4.6, "#2a2438"); rd(c, 10, 8, 6.2, 6.6, 1.4, "#c8324a"); for (let i = 0; i < 3; i += 1) { kr(c, 12, 9.4 + i * 1.7, 0.4, "#ffd76a"); kr(c, 14.2, 9.4 + i * 1.7, 0.4, "#ffd76a"); }
      kr(c, 13.1, 6.2, 2.1, "#f3c9a5"); rd(c, 11, 2.9, 4.2, 2, 0.5, "#c8324a"); re(c, 11, 4.4, 4.2, 0.5, "#ffd76a"); kr(c, 12.5, 6.2, 0.3, "#2a1a1a"); kr(c, 13.9, 6.2, 0.3, "#2a1a1a"); str(c, 15.6, 9, 18, 6.4, "#c8324a", 1.4); re(c, 18.6, 7.6, 0.9, 3.6, "#7a4a12"); kr(c, 19, 7.4, 0.9, "#c8324a");
    }),
    vorher() { BILD.lift.kabine(); },
    mal(c, Z, V) {
      const S = BILD.lift, sturz = Z.aus < 0 && Z.y > Z.ziel ? V.nach * 60 : 0;
      const y = S.YB - Z.y - sturz + (Z.vy > 0 ? Math.sin(V.z * 60) * 0.12 : 0);
      re(c, 47, 0, 0.7, Math.max(0, y - 18), "#0a0f11"); re(c, 52.4, 0, 0.7, Math.max(0, y - 18), "#0a0f11");
      const k = (Z.y * 2.4) % 6; for (let q = k - 6; q < y - 18; q += 6) re(c, 46.8, q, 1.1, 1.6, "#59686c");
      schein(c, "255,226,150", 50, y - 9, 24, 0.5);
      leg(c, S.kabine(), 37, y - 18.4);
      // Türflügel: zu während der Fahrt, auf beim Halt
      const zu = 1 - (Z.aus > 0 ? aus3(V.nach / 0.25) : Z.tuer * 0.5);
      if (Z.fuhr || Z.aus) { c.globalAlpha = 0.9; for (const s of [0, 1]) { const w = 11.2 * zu; c.fillStyle = "#b98336"; c.fillRect(s ? 61.4 - w : 38.6, y - 16.6, w, 16.4); re(c, s ? 61.4 - w : 38.6 + w - 0.7, y - 16.6, 0.7, 16.4, "#ffe3a3"); for (let q = 1; q < 4; q += 1) re(c, s ? 61.4 - w + q * 2.6 * zu : 38.6 + q * 2.6 * zu, y - 15, 0.4, 13, "#8a5a1c"); } c.globalAlpha = 1; }
      if (Z.aus > 0) schein(c, "90,255,170", 50, S.YB - Z.ziel, 26, 0.6 * (1 - V.nach));
    },
  };
