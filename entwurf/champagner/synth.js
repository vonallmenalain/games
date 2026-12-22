    // Champagner: Eine Schale klingt an – jede hat ihren Ton (o.note), dazu
    // die schrägen Obertöne von Glas; lauter angestossen auch heller.
    "cha-glas": (t, o) => {
      const f = note(o?.note || 88), h = Math.min(1, o?.laut ?? 0.5);
      ton(f, t, { a: 0.001, r: 0.75, laut: 0.24 }); ton(f * 1.004, t, { a: 0.001, r: 0.5, laut: 0.1 });
      ton(f * 2.76, t, { a: 0.001, r: 0.2, laut: 0.07 + 0.06 * h }); ton(f * 5.4, t, { a: 0.001, r: 0.07, laut: 0.05 * h });
      rausch(t, { dauer: 0.012, typ: "highpass", f: 5200, a: 0.001, r: 0.009, laut: 0.07 * h });
    },
    // Champagner: Eine Schale zerspringt am Boden – der Knacks und das Klirren danach.
    "cha-scherben": (t) => {
      rausch(t, { dauer: 0.05, typ: "highpass", f: 2600, a: 0.001, r: 0.045, laut: 0.5 }); rausch(t + 0.02, { dauer: 0.22, typ: "highpass", f: 5200, a: 0.004, r: 0.2, laut: 0.16 });
      for (let i = 0; i < 9; i += 1) { const z = t + 0.015 + Math.random() ** 1.5 * 0.34, f = 2300 + Math.random() * 3900; ton(f, z, { a: 0.001, r: 0.06 + Math.random() * 0.14, laut: 0.12 * (1 - (z - t)) }); ton(f * 1.52, z, { a: 0.001, r: 0.05, laut: 0.04 }); }
    },
    // Champagner: Ein Gast nimmt sein Glas – ein Fingerschnipp und zwei Töne hinauf (o.note).
    "cha-serviert": (t, o) => {
      const n = o?.note || 72;
      rausch(t, { dauer: 0.02, f: 2400, q: 2, a: 0.001, r: 0.016, laut: 0.24 });
      [[0, 0], [4, 0.055], [7, 0.11]].forEach(([d, z]) => { const f = note(n + 12 + d); ton(f, t + z, { a: 0.002, r: 0.42, laut: 0.15 }); ton(f * 3.01, t + z, { a: 0.002, r: 0.12, laut: 0.035 }); });
    },
    // Champagner: An der Bar – der Korken knallt, es schäumt und perlt ein.
    "cha-nachschub": (t) => {
      ton(330, t, { f2: 1250, gleit: 0.035, a: 0.001, r: 0.06, laut: 0.5 }); rausch(t, { dauer: 0.03, f: 1500, q: 1.2, a: 0.001, r: 0.026, laut: 0.4 });
      rausch(t + 0.05, { dauer: 0.75, typ: "highpass", f: 4200, a: 0.05, r: 0.6, laut: 0.11 });
      for (let i = 0; i < 12; i += 1) { const z = t + 0.12 + i * 0.045 + Math.random() * 0.03; ton(620 + i * 62 + Math.random() * 90, z, { f2: 980 + i * 74, gleit: 0.03, a: 0.002, r: 0.04, laut: 0.06 }); }
    },
    // Champagner: Der ganze Saal stösst an – ein Akkord aus zwölf Gläsern, darüber ein Glitzern.
    "cha-prosit": (t) => {
      [72, 79, 84, 88, 91, 93, 96, 98, 100, 103, 108].forEach((n, i) => { const z = t + i * 0.014, f = note(n); ton(f, z, { a: 0.001, r: 1.5 - i * 0.07, laut: 0.12 }); ton(f * 2.76, z, { a: 0.001, r: 0.3, laut: 0.022 }); });
      rausch(t, { dauer: 0.02, typ: "highpass", f: 5000, a: 0.001, r: 0.016, laut: 0.16 });
      [96, 100, 103, 108, 112].forEach((n, i) => ton(note(n), t + 0.3 + i * 0.06, { a: 0.002, r: 0.5, laut: 0.05 }));
    },
    // Champagner: Das Tablett scheppert zu Boden – Blech, das kreiselnd ausschlägt.
    "cha-krach": (t) => {
      ton(95, t, { f2: 48, gleit: 0.16, a: 0.002, r: 0.24, laut: 0.5 }); rausch(t, { dauer: 0.09, f: 1900, q: 0.7, a: 0.001, r: 0.08, laut: 0.4 });
      const schlag = (z, l) => { for (const f of [523, 811, 1187, 1733, 2511]) ton(f * (0.99 + Math.random() * 0.02), z, { a: 0.001, r: 0.09 + 0.3 * l, laut: 0.07 * l }); rausch(z, { dauer: 0.03, f: 3200, a: 0.001, r: 0.026, laut: 0.12 * l }); };
      let z = t + 0.04, d = 0.15; for (let i = 0; i < 9; i += 1) { schlag(z, 1 - i * 0.09); z += d; d *= 0.8; }
    },
    // Champagner: Schluss – die gestopfte Posaune: wah, wah, waaah.
    "cha-schluss": (t) => {
      [[62, 0, 0.13], [61, 0.23, 0.13], [60, 0.46, 0.55]].forEach(([n, z, h], i) => { const f = note(n - 5); ton(f, t + z, { typ: "sawtooth", a: 0.03, h, r: 0.13, laut: 0.24, tief: 620, vib: i === 2 ? 5.5 : 0, f2: i === 2 ? f * 0.94 : null, gleit: 0.6 }); ton(f * 2, t + z + 0.02, { typ: "square", a: 0.05, h: h * 0.6, r: 0.1, laut: 0.045, tief: 1100 }); });
    },
    // Champagner: Der Tusch der Kapelle – ein neuer Saal, ein neuer Tanz.
    "cha-tusch": (t) => {
      const b = (n, z, h, l) => { ton(note(n), t + z, { typ: "sawtooth", a: 0.012, h, r: 0.1, laut: l, tief: 2600 }); ton(note(n) * 1.005, t + z, { typ: "sawtooth", a: 0.02, h, r: 0.1, laut: l * 0.6, tief: 1800 }); };
      [67, 72, 76].forEach((n) => b(n, 0, 0.05, 0.075)); [69, 72, 77].forEach((n) => b(n, 0.13, 0.03, 0.075)); [72, 76, 79, 84].forEach((n) => b(n, 0.27, 0.24, 0.075));
      rausch(t + 0.27, { dauer: 0.7, typ: "highpass", f: 6500, a: 0.002, r: 0.65, laut: 0.12 });
    },
    // Champagner: Der Charleston stampft – Absatz auf Parkett und kleine Trommel.
    "cha-stampf": (t) => {
      ton(135, t, { f2: 52, gleit: 0.07, a: 0.001, r: 0.12, laut: 0.55 }); rausch(t, { dauer: 0.1, f: 2100, q: 0.6, a: 0.001, r: 0.09, laut: 0.26 }); rausch(t + 0.004, { dauer: 0.02, typ: "highpass", f: 3600, a: 0.001, r: 0.016, laut: 0.18 });
    },
    // Champagner: Das Schiffshorn, tief über dem Wasser.
    "cha-horn": (t) => {
      [[87, 0.2], [130.8, 0.15], [174.6, 0.07]].forEach(([f, l]) => { ton(f, t, { typ: "sawtooth", a: 0.09, h: 0.75, r: 0.55, laut: l, tief: 520 }); ton(f * 1.006, t + 0.02, { typ: "sawtooth", a: 0.12, h: 0.7, r: 0.5, laut: l * 0.7, tief: 380 }); });
      rausch(t, { dauer: 1.2, typ: "lowpass", f: 420, a: 0.1, r: 0.5, laut: 0.1 });
    },
