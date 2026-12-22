    // Champagner: die Kapelle – Kontrabass, Banjo, Besen und eine gestopfte
    // Trompete über acht Takte; k zieht das Tempo an. Darunter perlt der Sekt.
    "a-cha-kapelle": () => schleifeBauen(({ aus, merke, takt }) => {
      const perlen = merke(rauschQuelle()), hp = filter("highpass", 7200, 0.6), pg = verst(0.012);
      perlen.connect(hp).connect(pg).connect(aus);
      // Je Takt: Grundton des Basses, Akkord des Banjos.
      const T = [[36, [64, 67, 69, 72]], [33, [61, 64, 67, 69]], [38, [66, 69, 72, 74]], [31, [65, 67, 71, 74]], [36, [64, 67, 69, 72]], [33, [61, 64, 67, 69]], [38, [65, 66, 69, 72]], [31, [65, 67, 71, 77]]];
      // Die Melodien der Trompete: [Achtel, Ton].
      const M = [
        [[0, 79], [2, 76], [3, 79], [6, 81], [8, 76], [11, 73], [14, 76], [16, 78], [18, 74], [19, 78], [22, 81], [24, 79], [27, 77], [30, 74], [32, 76], [35, 79], [38, 84], [40, 81], [43, 79], [46, 76], [48, 74], [50, 78], [52, 77], [54, 74], [56, 71], [59, 74], [62, 72]],
        [[3, 84], [4, 83], [6, 81], [7, 79], [11, 81], [14, 79], [19, 78], [20, 79], [22, 81], [23, 84], [27, 83], [30, 79], [35, 76], [36, 79], [38, 81], [39, 84], [43, 85], [46, 81], [48, 78], [51, 81], [54, 77], [56, 79], [58, 77], [59, 74], [62, 72]],
      ];
      let k = 0.3, i = 0, n = ctx.currentTime + 0.12;
      takt(() => {
        const jetzt = ctx.currentTime;
        if (n < jetzt - 0.3) n = jetzt + 0.05;
        while (n < jetzt + 0.16) {
          const achtel = 60 / (172 + 78 * k) / 2, z = Math.max(jetzt, i % 2 ? n + achtel * 0.3 : n), j = i % 64, [b, A] = T[j >> 3], s = j % 8;
          // Der Bass geht auf eins und drei, dazwischen die Quinte.
          if (s % 4 === 0) { const f = note(b + (s === 4 ? 7 : 0) + 12); ton(f, z, { typ: "triangle", a: 0.006, h: 0.05, r: 0.24, laut: 0.34, tief: 620, ziel: aus }); ton(f / 2, z, { a: 0.006, r: 0.2, laut: 0.16, ziel: aus }); }
          // Das Banjo schlägt nach.
          if (s % 4 === 2) A.forEach((q, m) => ton(note(q), z + m * 0.006, { typ: "triangle", a: 0.002, r: 0.11, laut: 0.085, ziel: aus }));
          if (s === 7 && j % 16 > 8) A.forEach((q) => ton(note(q), z, { typ: "triangle", a: 0.002, r: 0.06, laut: 0.05, ziel: aus }));
          rausch(z, { dauer: s % 4 === 2 ? 0.09 : 0.04, typ: "highpass", f: 6200, a: 0.002, r: s % 4 === 2 ? 0.08 : 0.03, laut: s % 4 === 2 ? 0.07 : 0.03, ziel: aus });
          for (const [w, q] of M[(i >> 6) % 2]) if (w === j) { const f = note(q); ton(f, z, { typ: "sawtooth", a: 0.014, h: achtel * 0.7, r: 0.09, laut: 0.055 + 0.03 * k, tief: 1900 + 900 * k, vib: 5.6, ziel: aus }); ton(f, z, { typ: "square", a: 0.02, h: achtel * 0.5, r: 0.08, laut: 0.018, tief: 2600, ziel: aus }); }
          n += achtel; i += 1;
        }
      }, 45);
      return { setze: (w) => { k = Math.max(0, Math.min(1, w)); glatt(pg.gain, 0.01 + 0.012 * k); } };
    }),
