    // Hosenlupf: Zwilch spannt sich im Griff – zwei, drei raue Risse kurz
    // nacheinander, darunter ein Knarzen. o.hoehe: wer zupackt.
    "hos-stoff": (t, o) => {
      const h = o.hoehe || 1;
      for (let i = 0; i < 9; i += 1) rausch(t + i * 0.017 + Math.random() * 0.008, { dauer: 0.03, f: (900 + i * 95 + Math.random() * 260) * h, q: 1.1, a: 0.002, r: 0.024, laut: 0.16 + 0.12 * Math.random() });
      rausch(t, { dauer: 0.2, f: 420 * h, f2: 760 * h, q: 1.6, a: 0.03, r: 0.12, laut: 0.16 });
      ton(74 * h, t, { typ: "sawtooth", f2: 108 * h, gleit: 0.17, a: 0.02, r: 0.16, laut: 0.07, tief: 620 });
    },
    // Hosenlupf: Ein schwerer Mann fällt ins Sägemehl – dumpf und weich, dann
    // rieseln die Späne.
    "hos-aufprall": (t) => {
      ton(104, t, { f2: 40, gleit: 0.13, r: 0.3, laut: 0.62 });
      ton(61, t + 0.012, { f2: 34, gleit: 0.2, r: 0.26, laut: 0.34 });
      rausch(t, { dauer: 0.2, typ: "lowpass", f: 560, f2: 130, q: 0.6, a: 0.003, r: 0.16, laut: 0.62 });
      rausch(t + 0.045, { dauer: 0.5, f: 2300, f2: 1100, q: 0.5, a: 0.03, r: 0.42, laut: 0.075 });
      for (let i = 0; i < 9; i += 1) rausch(t + 0.12 + Math.random() * 0.42, { dauer: 0.018, f: 1500 + Math.random() * 1500, q: 1.4, a: 0.001, r: 0.015, laut: 0.03 });
    },
    // Hosenlupf: Er schnaubt durch die Nase, zweimal, bevor er angreift.
    // o.hoehe: tief beim Muni, höher beim Lehrling.
    "hos-schnauben": (t, o) => {
      const h = o.hoehe || 1;
      for (const [d, l, k] of [[0, 0.17, 0.8], [0.25, 0.27, 1]]) {
        rausch(t + d, { dauer: l, f: 620 * h, f2: 330 * h, q: 1.3, a: 0.02, r: l * 0.6, laut: 0.5 * k });
        rausch(t + d, { dauer: l * 0.8, f: 1900 * h, f2: 1200 * h, q: 0.8, a: 0.015, r: l * 0.5, laut: 0.13 * k });
        for (let i = 0; i < 5; i += 1) rausch(t + d + 0.02 + i * l * 0.16, { dauer: 0.022, typ: "lowpass", f: 260 * h, a: 0.003, r: 0.016, laut: 0.3 * k });
      }
    },
    // Hosenlupf: das Keuchen beim Lupf – Stimme und Atem in einem Stoss.
    "hos-keuchen": (t, o) => {
      const h = (o.hoehe || 1) * (0.96 + Math.random() * 0.08), v = ctx.createGain(), a = filter("bandpass", 620 * h, 2.2), b = filter("bandpass", 1080 * h, 3);
      v.connect(a).connect(bus); v.connect(b).connect(bus);
      ton(128 * h, t, { typ: "sawtooth", f2: 92 * h, gleit: 0.24, a: 0.018, h: 0.06, r: 0.19, laut: 0.55, vib: 27, ziel: v });
      rausch(t, { dauer: 0.28, f: 1250 * h, f2: 760 * h, q: 0.9, a: 0.02, r: 0.2, laut: 0.17 });
    },
    // Hosenlupf: ein Jauchzer aus dem Rund – Bruststimme, Kehlkopfschlag
    // hinauf, oben ein kurzes Halten, dann fällt er ab.
    "hos-jauchzer": (t, o) => {
      const h = o.hoehe || 1, v = ctx.createGain(), a = filter("bandpass", 980, 1.1), b = filter("bandpass", 1750, 1.5), lp = filter("lowpass", 3400, 0.5), e = echo(0.23, 0.26);
      v.connect(a).connect(lp); v.connect(b).connect(lp); lp.connect(e);
      for (const [d, f, f2, l, k] of [[0, 392, 440, 0.13, 0.6], [0.15, 784, 740, 0.12, 0.8], [0.29, 494, 523, 0.1, 0.6], [0.41, 988, 1047, 0.3, 1], [0.74, 1047, 620, 0.26, 0.7]]) {
        ton(f * h, t + d, { typ: "triangle", f2: f2 * h, gleit: l * 0.9, a: 0.012, h: l * 0.55, r: l * 0.5, laut: 0.42 * k, vib: 6.2, ziel: v });
        ton(f * h, t + d, { typ: "sawtooth", f2: f2 * h, gleit: l * 0.9, a: 0.012, h: l * 0.5, r: l * 0.45, laut: 0.07 * k, ziel: v });
      }
    },
