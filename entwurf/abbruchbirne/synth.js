    // Die Abbruchkugel in Mauerwerk: ein kurzer, harter Schlag, darunter ein
    // tiefer Stoss, den man im Bauch spürt, und gleich danach brechen Ziegel.
    // hoehe: tief ist Beton, hoch eine dünne Mauer.
    "abb-stein": (t, o) => {
      const h = Math.max(0.45, Math.min(1.8, Number(o?.hoehe) || 1));
      rausch(t, { dauer: 0.05, typ: "highpass", f: 1800 * h, a: 0.001, r: 0.04, laut: 0.5 });
      ton(118 * h, t, { f2: 34 * h, gleit: 0.16, a: 0.002, h: 0.03, r: 0.34, laut: 0.85 });
      rausch(t, { dauer: 0.34, typ: "lowpass", f: 1500 * h, f2: 240 * h, a: 0.002, r: 0.28, laut: 0.75 });
      for (let i = 0; i < 6; i += 1) { const u = t + 0.045 + i * 0.04 + Math.random() * 0.03; rausch(u, { dauer: 0.05, f: (500 + Math.random() * 1100) * h, q: 3.5, a: 0.001, r: 0.045, laut: 0.42 * (1 - i * 0.12) }); }
    },
    // Die Kugel in ein Riegelhaus: Balken knacken und splittern, hohl und trocken.
    "abb-holz": (t, o) => {
      const h = Math.max(0.5, Math.min(1.9, Number(o?.hoehe) || 1));
      ton(150 * h, t, { f2: 62 * h, gleit: 0.1, a: 0.002, h: 0.01, r: 0.2, laut: 0.6 });
      [310, 470, 730].forEach((f, n) => ton(f * h, t + n * 0.007, { typ: "triangle", f2: f * h * 0.82, gleit: 0.08, a: 0.001, r: 0.09, laut: 0.24 }));
      rausch(t, { dauer: 0.14, f: 900 * h, q: 1.2, a: 0.001, r: 0.12, laut: 0.5 });
      for (let i = 0; i < 7; i += 1) { const u = t + 0.03 + Math.random() * 0.24; rausch(u, { dauer: 0.028, f: (1300 + Math.random() * 1900) * h, q: 5, a: 0.001, r: 0.024, laut: 0.55 }); ton((380 + Math.random() * 420) * h, u, { typ: "triangle", a: 0.001, r: 0.035, laut: 0.16 }); }
    },
    // Eine ganze Glasfront springt: der helle Knall, dann ein Schauer von
    // Scherben, der auf die Strasse prasselt und ausklingelt.
    "abb-glas": (t, o) => {
      const h = Math.max(0.6, Math.min(1.5, Number(o?.hoehe) || 1));
      rausch(t, { dauer: 0.22, typ: "highpass", f: 3000 * h, a: 0.001, r: 0.2, laut: 0.55 });
      ton(170, t, { f2: 60, gleit: 0.1, r: 0.16, laut: 0.3 });
      for (let i = 0; i < 26; i += 1) {
        const k = i / 26, u = t + 0.02 + k * k * 1.05 + Math.random() * 0.05, f = (2100 + Math.random() * 4200) * h;
        ton(f, u, { a: 0.001, r: 0.05 + Math.random() * 0.14, laut: 0.17 * (1 - 0.7 * k) });
        if (i % 3 === 0) rausch(u, { dauer: 0.03, typ: "highpass", f: 4200, a: 0.001, r: 0.028, laut: 0.26 * (1 - 0.7 * k) });
      }
    },
    // Ein Stockwerk schlägt auf dem andern auf: ein tiefes, breites Grollen mit
    // zwei Stössen, das langsam wegrollt.
    "abb-einsturz": (t, o) => {
      const h = Math.max(0.5, Math.min(1.7, Number(o?.hoehe) || 1));
      ton(74 * h, t, { f2: 27 * h, gleit: 0.4, a: 0.004, h: 0.16, r: 1.1, laut: 0.9 });
      ton(58 * h, t + 0.14, { f2: 26 * h, gleit: 0.4, a: 0.006, h: 0.14, r: 1.0, laut: 0.6 });
      rausch(t, { dauer: 1.7, typ: "lowpass", f: 900 * h, f2: 120 * h, a: 0.006, r: 1.25, laut: 0.8 });
      rausch(t + 0.05, { dauer: 1.1, f: 460 * h, f2: 200 * h, q: 0.8, a: 0.03, r: 0.8, laut: 0.45 });
    },
    // Danach prasselt der Schutt: viele Brocken, erst dicht, dann immer
    // spärlicher, kleine hell, grosse dumpf.
    "abb-schutt": (t, o) => {
      const h = Math.max(0.6, Math.min(1.6, Number(o?.hoehe) || 1));
      rausch(t, { dauer: 1.1, f: 1500 * h, f2: 600 * h, q: 0.6, a: 0.05, r: 0.95, laut: 0.14 });
      for (let i = 0; i < 30; i += 1) { const k = i / 30, gross = Math.random() < 0.3; rausch(t + k ** 1.7 * 1.35 + Math.random() * 0.05, { dauer: 0.05, f: (gross ? 340 + Math.random() * 260 : 1100 + Math.random() * 2300) * h, q: gross ? 2.4 : 4, a: 0.001, r: gross ? 0.05 : 0.026, laut: (gross ? 0.6 : 0.42) * (1 - 0.65 * k) }); }
    },
    // Stahlseil unter Zug: Es ächzt in kleinen Rucken, die rasch
    // aufeinanderfolgen. hoehe: kurzes Seil ächzt höher.
    "abb-knarren": (t, o) => {
      const h = Math.max(0.4, Math.min(1.8, Number(o?.hoehe) || 1));
      for (let i = 0; i < 9; i += 1) { const u = t + i * 0.034 + Math.random() * 0.012, f = (240 + 26 * i + Math.random() * 40) * h; ton(f, u, { typ: "sawtooth", f2: f * 1.12, gleit: 0.03, a: 0.003, r: 0.032, laut: 0.2, tief: 1500 * h }); ton(f * 2.42, u, { typ: "triangle", a: 0.002, r: 0.03, laut: 0.1 }); }
    },
    // Ein Klavier fällt vier Stockwerke tief: Der Kasten kracht, und alle
    // Saiten klingen auf einmal, verstimmt, lange nach.
    "abb-klavier": (t) => {
      rausch(t, { dauer: 0.16, typ: "lowpass", f: 1400, f2: 300, a: 0.001, r: 0.14, laut: 0.7 });
      ton(96, t, { f2: 46, gleit: 0.12, r: 0.2, laut: 0.6 });
      [82, 117, 156, 208, 262, 331, 415, 494, 622, 784, 932, 1175].forEach((f, n) => { const g = f * (0.985 + Math.random() * 0.03); ton(g, t + 0.008 * n * Math.random(), { typ: "triangle", a: 0.002, h: 0.12, r: 2.3 - n * 0.09, laut: 0.1 }); ton(g * 2.01, t, { a: 0.001, r: 0.4, laut: 0.035 }); });
    },
    // Stahl auf Stahl: die Kugel am Kran, der Kran an der Mauer. Schief
    // gestimmte Obertöne, die durcheinander ausklingen.
    "abb-blech": (t, o) => {
      const h = Math.max(0.4, Math.min(1.8, Number(o?.hoehe) || 1));
      rausch(t, { dauer: 0.06, typ: "highpass", f: 2000, a: 0.001, r: 0.05, laut: 0.4 });
      [196, 311, 463, 689, 1021, 1487].forEach((f, n) => ton(f * h, t, { typ: n < 2 ? "triangle" : "sine", a: 0.001, h: 0.02, r: 0.95 - n * 0.12, laut: 0.24 - n * 0.03 }));
      ton(90 * h, t, { f2: 40 * h, gleit: 0.1, r: 0.16, laut: 0.5 });
    },
