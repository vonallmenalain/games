    // Primadonna: Ein Glas zerspringt – auf seinem Ton (o.note). Zuerst der
    // Knacks, dann die Eigentöne eines Kelchs (1 : 2,3 : 4,2 : 6,6), und
    // hinterher rieseln ein paar Splitter. o.gross: tiefer Bauch, mehr Scherben.
    "pri-klirr": (t, o) => {
      const f = note((Number(o?.note) || 76) + 12), gross = Boolean(o?.gross);
      rausch(t, { dauer: 0.05, typ: "highpass", f: 3800, a: 0.0008, r: 0.045, laut: 0.3 });
      rausch(t + 0.012, { dauer: gross ? 0.32 : 0.18, typ: "bandpass", f: 7200, q: 0.7, a: 0.002, r: gross ? 0.3 : 0.16, laut: 0.16 });
      [[1, 0.2, 0.62], [2.32, 0.1, 0.4], [4.25, 0.06, 0.24], [6.63, 0.035, 0.14]].forEach(([m, l, r]) => { if (f * m < 14000) ton(f * m, t, { a: 0.001, r: r * (gross ? 1.5 : 1), laut: l }); });
      if (gross) ton(f / 2, t, { a: 0.001, r: 0.5, laut: 0.1 });
      const n = gross ? 9 : 5;
      for (let i = 0; i < n; i += 1) ton(2600 + Math.random() * 5200, t + 0.05 + Math.random() * (gross ? 0.42 : 0.24), { a: 0.0006, r: 0.03 + Math.random() * 0.06, laut: 0.028 + Math.random() * 0.03 });
    },
    // Primadonna: Das Orchester zupft mit – Kontrabass, dann der Akkord
    // darüber (o.bass, o.noten: Halbtöne). Kurz und rund, wie Pizzicato.
    "pri-zupf": (t, o) => {
      const b = Number(o?.bass) || 48, l = o?.noten || [60, 64, 67];
      ton(note(b), t, { typ: "triangle", a: 0.003, r: 0.34, laut: 0.34 });
      ton(note(b), t, { typ: "sawtooth", a: 0.002, r: 0.12, laut: 0.1, tief: 520 });
      l.forEach((n, i) => { const s = t + 0.012 + i * 0.011; ton(note(n), s, { typ: "sawtooth", a: 0.002, r: 0.17, laut: 0.055, tief: 1500 }); ton(note(n), s, { typ: "triangle", a: 0.002, r: 0.24, laut: 0.085 }); });
      rausch(t, { dauer: 0.02, f: 900, q: 1.5, a: 0.001, r: 0.016, laut: 0.07 });
    },
    // Primadonna: Ein Seil des Leuchters reisst – ein trockener Knall, die
    // Fasern schnurren davon, die Balken ächzen, alle Kristalle erschrecken.
    "pri-seil": (t) => {
      rausch(t, { dauer: 0.045, typ: "bandpass", f: 1500, q: 0.8, a: 0.0008, r: 0.04, laut: 0.5 });
      ton(210, t, { typ: "triangle", f2: 58, gleit: 0.12, a: 0.001, r: 0.22, laut: 0.45 });
      ton(760, t + 0.03, { typ: "sawtooth", f2: 130, gleit: 0.2, a: 0.004, r: 0.2, laut: 0.08, tief: 1700 });
      ton(96, t + 0.16, { typ: "sawtooth", f2: 74, gleit: 0.3, a: 0.04, h: 0.1, r: 0.24, laut: 0.12, tief: 420, vib: 17 });
      for (let i = 0; i < 12; i += 1) ton(2100 + Math.random() * 3900, t + 0.05 + Math.random() * 0.4, { a: 0.0008, r: 0.09 + Math.random() * 0.12, laut: 0.035 });
    },
    // Primadonna: Der Leuchter kommt. Der Aufschlag, ein Berg von Glas, und
    // das Orchester setzt den Schlussakkord (d-Moll, tief).
    "pri-sturz": (t) => {
      ton(120, t, { f2: 34, gleit: 0.25, a: 0.001, r: 0.55, laut: 0.6 });
      rausch(t, { dauer: 0.16, typ: "lowpass", f: 900, a: 0.001, r: 0.14, laut: 0.45 });
      rausch(t + 0.01, { dauer: 0.75, typ: "highpass", f: 3000, a: 0.002, r: 0.7, laut: 0.26 });
      for (let i = 0; i < 22; i += 1) ton(1500 + Math.random() * 5600, t + Math.random() * 0.8, { a: 0.0008, r: 0.08 + Math.random() * 0.2, laut: 0.045 });
      [38, 45, 50, 53, 57, 62].forEach((n) => ton(note(n), t + 0.34, { typ: "sawtooth", a: 0.015, h: 0.34, r: 0.75, laut: 0.075, tief: 1900 }));
    },
    // Primadonna: Vorsicht, Verbotenes – zwei schnelle, blecherne Schläge auf
    // einem kleinen Triangel, leicht schief.
    "pri-warnung": (t) => { for (const s of [0, 0.11]) { ton(1480, t + s, { typ: "square", a: 0.001, r: 0.07, laut: 0.05, tief: 5200 }); ton(2093, t + s, { a: 0.001, r: 0.16, laut: 0.12 }); ton(3110, t + s, { a: 0.001, r: 0.1, laut: 0.06 }); } },
    // Primadonna: Sie holt Luft – ein rasches, hörbares Schnappen.
    "pri-atem": (t) => { rausch(t, { dauer: 0.26, f: 1100, f2: 2700, q: 1.1, a: 0.14, r: 0.09, laut: 0.2 }); rausch(t, { dauer: 0.24, typ: "highpass", f: 4800, a: 0.12, r: 0.1, laut: 0.05 }); },
    // Primadonna: Die Stimme kippt – der Kiekser, erst hinauf, dann weg.
    "pri-kiekser": (t, o) => { const f = note(Number(o?.note) || 74); ton(f, t, { typ: "sawtooth", f2: f * 1.72, gleit: 0.05, a: 0.004, h: 0.05, r: 0.05, laut: 0.13, tief: 3000 }); ton(f * 0.8, t + 0.12, { typ: "sawtooth", f2: f * 0.42, gleit: 0.18, a: 0.01, h: 0.04, r: 0.14, laut: 0.12, tief: 1500, vib: 23 }); },
    // Primadonna: Der Saal klatscht – viele Hände, erst durcheinander, dann
    // dünner, und zwei rufen «Bravo» (nur die Vokale).
    "pri-applaus": (t) => {
      for (let i = 0; i < 46; i += 1) { const u = Math.random(); rausch(t + 0.05 + u * u * 1.5 + Math.random() * 0.12, { dauer: 0.035, f: 900 + Math.random() * 1500, q: 1.4, a: 0.0015, r: 0.03, laut: 0.1 + 0.16 * (1 - u) }); }
      [[170, 0.22], [214, 0.46]].forEach(([f, s]) => { ton(f, t + s, { typ: "sawtooth", f2: f * 1.22, gleit: 0.12, a: 0.03, h: 0.12, r: 0.05, laut: 0.07, tief: 900 }); ton(f * 1.2, t + s + 0.22, { typ: "sawtooth", f2: f * 0.86, gleit: 0.2, a: 0.02, h: 0.12, r: 0.12, laut: 0.06, tief: 620 }); });
    },
    // Primadonna: Ein Kohlkopf platzt – nasser Knacks, die Blätter flattern.
    "pri-kohl": (t) => { rausch(t, { dauer: 0.07, typ: "lowpass", f: 1300, a: 0.001, r: 0.06, laut: 0.45 }); ton(240, t, { f2: 90, gleit: 0.07, a: 0.001, r: 0.09, laut: 0.35 }); for (let i = 0; i < 5; i += 1) rausch(t + 0.04 + i * 0.035, { dauer: 0.03, f: 2200 - i * 180, q: 2, a: 0.002, r: 0.025, laut: 0.12 }); },
    // Primadonna: Das hohe C hat den ganzen Saal erwischt – alles Glas auf
    // einmal, eine Kaskade von oben nach unten, darunter ein tiefer Atemzug.
    "pri-kaskade": (t) => {
      rausch(t, { dauer: 0.9, typ: "highpass", f: 5200, f2: 2400, a: 0.004, r: 0.8, laut: 0.24 });
      ton(65, t, { a: 0.01, h: 0.1, r: 0.8, laut: 0.4 });
      for (let i = 0; i < 26; i += 1) { const f = note(108 - i * 1.1 + Math.random() * 3); ton(f, t + i * 0.022, { a: 0.0008, r: 0.35, laut: 0.06 }); ton(f * 2.32, t + i * 0.022, { a: 0.0008, r: 0.12, laut: 0.022 }); }
    },
