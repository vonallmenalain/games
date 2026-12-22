    // Fahnenschwinger: Die Seide schnalzt beim Wurf – ein kurzer, trockener
    // Knall der Luft im Tuch, dann flattert der Saum nach. hoehe: rascher
    // geworfen klingt es heller.
    "fah-schnalz": (t, o) => {
      const h = Math.max(0.5, Math.min(1.7, Number(o?.hoehe) || 1));
      rausch(t, { dauer: 0.05, f: 900 * h, f2: 3400 * h, q: 0.9, a: 0.002, r: 0.03, laut: 0.5 });
      ton(170 * h, t, { f2: 80 * h, gleit: 0.06, r: 0.07, laut: 0.28 });
      for (let i = 0; i < 3; i += 1) rausch(t + 0.055 + i * 0.042, { dauer: 0.035, f: (1500 - i * 220) * h, q: 1.1, a: 0.003, r: 0.022, laut: 0.26 - i * 0.06 });
    },
    // Die Hand schliesst sich um den Stock: satt, hölzern, ein wenig Haut.
    "fah-griff": (t, o) => {
      const h = Math.max(0.6, Math.min(1.6, Number(o?.hoehe) || 1));
      rausch(t, { dauer: 0.022, typ: "lowpass", f: 1500 * h, q: 0.6, a: 0.001, r: 0.015, laut: 0.4 });
      ton(196 * h, t, { f2: 128 * h, gleit: 0.05, r: 0.1, laut: 0.5 });
      ton(530 * h, t, { typ: "triangle", f2: 470 * h, gleit: 0.03, r: 0.045, laut: 0.2 });
    },
    // «Ahh»: Die Leute am Rand staunen – neun Stimmen auf dem offenen A (drei
    // Formanten), hinauf und wieder herunter. hoehe hebt sie.
    "fah-ahh": (t, o) => {
      const h = Math.max(0.7, Math.min(1.4, Number(o?.hoehe) || 1));
      const sum = ctx.createGain(); sum.gain.value = 1;
      for (const [f, q, l] of [[760, 5, 1], [1220, 7, 0.6], [2650, 8, 0.22]]) { const b = filter("bandpass", f * (0.96 + h * 0.04), q), g = ctx.createGain(); g.gain.value = l; sum.connect(b).connect(g).connect(bus); }
      for (let i = 0; i < 9; i += 1) {
        const f = (i % 3 ? 205 : 122) * h * (0.86 + 0.035 * i), s = t + Math.random() * 0.09, q = ctx.createOscillator(), g = ctx.createGain();
        q.type = "sawtooth";
        q.frequency.setValueAtTime(f * 0.92, s); q.frequency.linearRampToValueAtTime(f * 1.14, s + 0.22); q.frequency.linearRampToValueAtTime(f * 0.84, s + 0.85);
        huelle(g, s, 0.11, 0.24, 0.5, 0.13);
        q.connect(g).connect(sum); q.start(s); q.stop(s + 0.95);
      }
      rausch(t, { dauer: 0.7, f: 1200, q: 1.5, a: 0.14, r: 0.45, laut: 0.05 });
    },
    // Das Band reisst: Faden um Faden, rasch hintereinander und heller werdend.
    "fah-riss": (t, o) => {
      const h = Math.max(0.5, Math.min(1.5, Number(o?.hoehe) || 1));
      for (let i = 0; i < 13; i += 1) rausch(t + i * 0.019 + Math.random() * 0.006, { dauer: 0.018, typ: "highpass", f: (900 + i * 170) * h, q: 0.8, a: 0.001, r: 0.014, laut: 0.22 + 0.2 * Math.random() });
      ton(150 * h, t + 0.25, { f2: 74 * h, gleit: 0.1, r: 0.16, laut: 0.3 });
    },
    // Eine Dohle ruft: «kjak», kurz und hell, von oben herab; meist zweimal.
    "fah-dohle": (t, o) => {
      const h = Math.max(0.7, Math.min(1.5, Number(o?.hoehe) || 1)), b = filter("bandpass", 2300 * h, 2.2);
      b.connect(bus);
      [0, 0.17].forEach((s, i) => {
        ton(1500 * h, t + s, { typ: "sawtooth", f2: 860 * h, gleit: 0.08, a: 0.006, r: 0.09, laut: 0.4 - i * 0.12, ziel: b });
        rausch(t + s, { dauer: 0.05, f: 2600 * h, q: 1.4, a: 0.004, r: 0.03, laut: 0.12 });
      });
    },
    // Eine kleine Treichel am Rand: das kurze, herbe Klingen von Blech.
    // hoehe stimmt sie (mit jedem Wurf eine Stufe).
    "fah-treichel": (t, o) => {
      const h = Math.max(0.5, Math.min(2.4, Number(o?.hoehe) || 1));
      [[1, 0.3, 0.5], [1.52, 0.24, 0.34], [2.31, 0.15, 0.2], [3.47, 0.08, 0.12]].forEach(([m, l, r]) => ton(523 * h * m, t, { typ: "triangle", a: 0.001, r, laut: l }));
      rausch(t, { dauer: 0.014, f: 3200, q: 1, a: 0.0006, r: 0.01, laut: 0.2 });
    },
    // «Hopp!» – der zweite Schwinger ruft, bevor er wirft.
    "fah-hopp": (t) => {
      const b = filter("bandpass", 560, 3), c = filter("bandpass", 950, 4); b.connect(bus); c.connect(bus);
      for (const z of [b, c]) { ton(196, t, { typ: "sawtooth", f2: 262, gleit: 0.09, a: 0.02, h: 0.07, r: 0.05, laut: 0.5, ziel: z }); }
      rausch(t, { dauer: 0.04, f: 1500, q: 0.8, a: 0.008, r: 0.025, laut: 0.14 });
      rausch(t + 0.16, { dauer: 0.02, typ: "lowpass", f: 900, a: 0.001, r: 0.015, laut: 0.3 });
    },
    // Die Seide liegt im Gras: ein weicher, breiter Schlag, dann sinkt das Tuch.
    "fah-boden": (t, o) => {
      const h = Math.max(0.6, Math.min(1.6, Number(o?.hoehe) || 1));
      ton(104 * h, t, { f2: 48 * h, gleit: 0.12, r: 0.24, laut: 0.55 });
      rausch(t, { dauer: 0.09, typ: "lowpass", f: 700 * h, a: 0.002, r: 0.07, laut: 0.4 });
      rausch(t + 0.05, { dauer: 0.55, f: 1900 * h, f2: 700 * h, q: 0.7, a: 0.05, r: 0.42, laut: 0.14 });
    },
    // Das Alphorn ruft zum neuen Akt: drei Naturtöne hinauf, der letzte liegt.
    "fah-ruf": (t) => {
      [[3, 0, 0.16], [4, 0.17, 0.16], [5, 0.34, 0.6]].forEach(([n, s, l]) => {
        const f = 58.27 * n;
        ton(f, t + s, { typ: "sawtooth", a: 0.035, h: l, r: 0.2, laut: 0.3, tief: 620 + n * 60 });
        ton(f, t + s, { a: 0.03, h: l, r: 0.24, laut: 0.24 });
      });
    },
