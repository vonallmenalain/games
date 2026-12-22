    // Kugellabyrinth: Stahl schlägt an eine Holzleiste – ein harter, heller
    // Kontakt, die Leiste antwortet hohl, und die Kugel selbst singt kurz nach.
    "kgl-klack": (t) => {
      rausch(t, { dauer: 0.008, typ: "highpass", f: 3800, r: 0.012, laut: 0.34 });
      ton(1240, t, { a: 0.001, r: 0.045, laut: 0.34, f2: 1120, gleit: 0.03 });
      ton(705, t, { typ: "triangle", a: 0.001, r: 0.075, laut: 0.4, f2: 640, gleit: 0.05 });
      ton(238, t, { a: 0.002, r: 0.09, laut: 0.34, f2: 190, gleit: 0.06 });
      ton(4720, t, { a: 0.001, r: 0.13, laut: 0.045 });
      ton(6310, t, { a: 0.001, r: 0.09, laut: 0.028 });
    },
    // Glas gegen Stahl: hell, zweimal kurz hintereinander, mit langem Klirren.
    "kgl-murmel": (t) => {
      const e = echo(0.11, 0.2);
      [0, 0.034].forEach((d, i) => {
        const l = i ? 0.5 : 1;
        rausch(t + d, { dauer: 0.004, typ: "highpass", f: 6000, r: 0.008, laut: 0.24 * l });
        [[2310, 0.24, 0.16], [3680, 0.17, 0.11], [5930, 0.1, 0.07], [8100, 0.05, 0.04]].forEach(([f, v, r]) => ton(f * (i ? 1.04 : 1), t + d, { a: 0.001, r, laut: v * l, ziel: i ? e : undefined }));
      });
      ton(420, t, { a: 0.002, r: 0.05, laut: 0.16 });
    },
    // Die Kugel fällt ins Loch: Sie stösst am Rand an, ein hohler Plumps, dann
    // fällt sie lange durchs Räderwerk – das Pfeifen sinkt und wird leiser –,
    // und tief unten trifft sie auf Messing, dreimal, immer ferner.
    "kgl-plumps": (t) => {
      const e = echo(0.23, 0.5);
      rausch(t, { dauer: 0.01, typ: "highpass", f: 3000, r: 0.02, laut: 0.22 });
      ton(610, t, { typ: "triangle", a: 0.001, r: 0.05, laut: 0.26 });
      ton(205, t + 0.05, { a: 0.004, r: 0.28, laut: 0.62, f2: 62, gleit: 0.2 });
      rausch(t + 0.05, { dauer: 0.05, typ: "lowpass", f: 420, r: 0.12, laut: 0.4 });
      ton(980, t + 0.14, { a: 0.12, h: 0.1, r: 0.42, laut: 0.05, f2: 260, gleit: 0.6, ziel: e });
      rausch(t + 0.14, { dauer: 0.5, typ: "bandpass", f: 1500, f2: 380, q: 1.6, a: 0.15, r: 0.2, laut: 0.1, ziel: e });
      [[0.72, 1], [0.95, 0.5], [1.1, 0.28]].forEach(([d, l]) => {
        [[523, 0.2, 0.7], [1397, 0.12, 0.45], [2217, 0.07, 0.3]].forEach(([f, v, r]) => ton(f, t + d, { a: 0.001, r, laut: v * l, ziel: e }));
        rausch(t + d, { dauer: 0.006, typ: "highpass", f: 2600, r: 0.015, laut: 0.16 * l, ziel: e });
      });
    },
    // Ein ganzes Brett reisst aus dem Scharnier: Knall, splitterndes Holz,
    // dann das dumpfe Poltern, mit dem es in die Tiefe geht.
    "kgl-krachen": (t) => {
      const e = echo(0.2, 0.42);
      rausch(t, { dauer: 0.02, typ: "bandpass", f: 1900, q: 0.7, r: 0.06, laut: 0.6 });
      ton(148, t, { typ: "triangle", a: 0.002, r: 0.22, laut: 0.55, f2: 62, gleit: 0.15 });
      for (let i = 0; i < 9; i += 1) { const d = 0.03 + Math.random() * 0.3; rausch(t + d, { dauer: 0.006, typ: "bandpass", f: 900 + Math.random() * 2400, q: 3, r: 0.02 + Math.random() * 0.03, laut: 0.36 * (1 - d * 1.8) }); }
      [[0.42, 1], [0.66, 0.6], [0.84, 0.35]].forEach(([d, l]) => { ton(118, t + d, { typ: "triangle", a: 0.003, r: 0.16, laut: 0.3 * l, f2: 70, gleit: 0.1, ziel: e }); rausch(t + d, { dauer: 0.02, typ: "lowpass", f: 620, r: 0.09, laut: 0.24 * l, ziel: e }); });
    },
    // Am Lochrand: Stahl taumelt auf dem Messingring, die Schläge kommen immer
    // dichter – wie eine Münze, die sich auf dem Tisch ausdreht.
    "kgl-rand": (t) => {
      let d = 0, a = 0.085;
      for (let i = 0; i < 11; i += 1) {
        const l = 0.55 + 0.45 * (i / 10);
        [[1730, 0.16, 0.09], [2920, 0.11, 0.07], [4410, 0.05, 0.05]].forEach(([f, v, r]) => ton(f * (1 + i * 0.012), t + d, { a: 0.001, r, laut: v * l }));
        rausch(t + d, { dauer: 0.003, typ: "highpass", f: 5200, r: 0.006, laut: 0.08 * l });
        d += a; a = Math.max(0.03, a * 0.88);
      }
    },
    // Gerettet: Sie fasst wieder Holz – ein satter Aufsetzer, und der Ring, an
    // dem sie hing, klingt befreit als Quinte nach oben aus.
    "kgl-rettung": (t) => {
      const e = echo(0.16, 0.36);
      ton(210, t, { a: 0.002, r: 0.12, laut: 0.4, f2: 150, gleit: 0.08 });
      rausch(t, { dauer: 0.01, typ: "bandpass", f: 1500, q: 1, r: 0.03, laut: 0.2 });
      [[587, 0, 0.9], [880, 0.075, 1.2], [1174.7, 0.15, 1.5]].forEach(([f, d, r]) => { ton(f, t + d, { a: 0.003, r, laut: 0.2, ziel: e }); ton(f * 2.76, t + d, { a: 0.001, r: r * 0.3, laut: 0.06, ziel: e }); });
    },
    // Der Federbolzen: ein Riegel springt auf, die Spiralfeder schnarrt aus.
    "kgl-feder": (t) => {
      rausch(t, { dauer: 0.008, typ: "highpass", f: 2600, r: 0.02, laut: 0.4 });
      ton(96, t, { a: 0.002, r: 0.12, laut: 0.55, f2: 170, gleit: 0.07 });
      ton(232, t + 0.01, { typ: "sawtooth", a: 0.003, r: 0.42, laut: 0.2, f2: 318, gleit: 0.3, vib: 27, tief: 1900 });
      ton(466, t + 0.01, { a: 0.003, r: 0.34, laut: 0.14, f2: 640, gleit: 0.3, vib: 27 });
      rausch(t + 0.02, { dauer: 0.12, typ: "bandpass", f: 700, f2: 2600, q: 1.2, a: 0.03, r: 0.12, laut: 0.16 });
    },
    // Ein Messingglöckchen, von der Kugel angestossen: der Klöppel, dann ein
    // klarer Ton (o.note) mit den schiefen Obertönen eines kleinen Glöckchens.
    "kgl-glocke": (t, o) => {
      const e = echo(0.19, 0.3), f = note(Number.isFinite(Number(o?.note)) ? Number(o.note) : 84);
      rausch(t, { dauer: 0.003, typ: "highpass", f: 5000, r: 0.006, laut: 0.14 });
      [[1, 0.24, 0.9], [2.74, 0.12, 0.42], [5.18, 0.05, 0.2], [0.5, 0.05, 0.5]].forEach(([k, v, r]) => ton(f * k, t, { a: 0.001, r, laut: v, ziel: e }));
      ton(f * 1.004, t + 0.13, { a: 0.001, r: 0.6, laut: 0.09, ziel: e });
    },
