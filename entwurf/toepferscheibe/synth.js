    // Töpferscheibe – die Hände fassen den nassen Klumpen: ein kurzer, satter
    // Schmatz, unten weich, darüber zwei kleine Blasen im Schlicker.
    "toe-fassen": (t, o = {}) => {
      const h = o.hoehe || 1;
      rausch(t, { dauer: 0.09, typ: "lowpass", f: 1500 * h, f2: 420 * h, q: 1.6, a: 0.012, r: 0.06, laut: 0.34 });
      ton(330 * h, t + 0.012, { f2: 620 * h, gleit: 0.045, a: 0.006, r: 0.045, laut: 0.13 });
      ton(250 * h, t + 0.06, { f2: 540 * h, gleit: 0.04, a: 0.005, r: 0.04, laut: 0.09 });
    },
    // Ein frischer Klumpen landet auf der Scheibe: dumpf und schwer, mit
    // einem nassen Rand.
    "toe-klumpen": (t, o = {}) => {
      const h = o.hoehe || 1;
      ton(128 * h, t, { f2: 58 * h, gleit: 0.09, a: 0.003, r: 0.16, laut: 0.55 });
      rausch(t, { dauer: 0.07, typ: "lowpass", f: 1700, f2: 500, q: 1.1, a: 0.003, r: 0.06, laut: 0.4 });
      rausch(t + 0.035, { dauer: 0.1, f: 950 * h, f2: 500, q: 2.2, a: 0.02, r: 0.07, laut: 0.16 });
    },
    // Alles sackt zusammen: ein breiter, nasser Klatsch, dann rutschen Fetzen
    // nach und tropfen von der Scheibe.
    "toe-klatsch": (t) => {
      rausch(t, { dauer: 0.24, f: 340, f2: 760, q: 1.4, a: 0.16, r: 0.06, laut: 0.16 });
      const n = t + 0.2;
      ton(112, n, { f2: 40, gleit: 0.16, a: 0.003, r: 0.3, laut: 0.62 });
      rausch(n, { dauer: 0.16, typ: "lowpass", f: 3200, f2: 380, q: 0.9, a: 0.002, r: 0.16, laut: 0.62 });
      for (let i = 0; i < 9; i += 1) {
        const s = n + 0.12 + i * 0.055 + Math.random() * 0.05;
        rausch(s, { dauer: 0.045, typ: "lowpass", f: 1500 - i * 90, f2: 420, q: 2, a: 0.006, r: 0.04, laut: 0.26 * (1 - i / 11) });
        if (i % 3 === 0) ton(300 + Math.random() * 160, s + 0.02, { f2: 620, gleit: 0.035, a: 0.004, r: 0.03, laut: 0.07 });
      }
    },
    // Der Ofen: Die Flammen fauchen von unten herauf – ein Atemzug aus tiefem
    // Rauschen, der hell wird, darin das Knistern.
    "toe-ofen": (t, o = {}) => {
      const h = o.hoehe || 1;
      rausch(t, { dauer: 0.55, typ: "lowpass", f: 260 * h, f2: 1500 * h, q: 1.1, a: 0.12, r: 0.4, laut: 0.5 });
      rausch(t + 0.05, { dauer: 0.4, f: 700 * h, f2: 2300 * h, q: 0.8, a: 0.16, r: 0.26, laut: 0.16 });
      ton(62 * h, t, { f2: 96 * h, gleit: 0.3, a: 0.09, h: 0.1, r: 0.3, laut: 0.2 });
      for (let i = 0; i < 6; i += 1) rausch(t + 0.1 + Math.random() * 0.45, { dauer: 0.01, f: 2400 + Math.random() * 2400, q: 3, a: 0.001, r: 0.012, laut: 0.12 });
    },
    // Mit dem Knöchel ans fertige Gefäss: gebrannter Ton klingt wie eine
    // kleine, trockene Glocke – Hohlraum unten, zwei schiefe Obertöne, die
    // rasch weg sind. o.note: nach seiner Form (toepferscheibe.js, noteVon).
    "toe-klang": (t, o = {}) => {
      const f = note(Number(o.note) || 74);
      ton(f, t, { a: 0.002, r: 0.95, laut: 0.24 });
      ton(f * 1.004, t, { a: 0.002, r: 0.7, laut: 0.1 });
      ton(f * 2.42, t, { a: 0.001, r: 0.36, laut: 0.1 });
      ton(f * 4.13, t, { a: 0.001, r: 0.14, laut: 0.06 });
      ton(f * 0.5, t, { typ: "triangle", a: 0.003, r: 0.16, laut: 0.12 });
      rausch(t, { dauer: 0.012, f: 2600, q: 1.6, a: 0.001, r: 0.012, laut: 0.22 });
    },
    // Der Ton singt: wie ein nasser Finger auf dem Glasrand – schwillt an,
    // schwebt und bleibt lange stehen, darüber die Quinte und die Oktave.
    "toe-singen": (t, o = {}) => {
      const f = note((Number(o.note) || 74) + 12);
      [[1, 0.2, 0], [1.0035, 0.14, 0.03], [1.5, 0.1, 0.16], [2, 0.09, 0.3], [3, 0.04, 0.42]].forEach(([k, l, s]) => ton(f * k, t + s, { a: 0.2, h: 0.35, r: 1.3, laut: l, vib: 5.2 }));
      rausch(t, { dauer: 0.5, f: f * 2, q: 14, a: 0.18, r: 0.3, laut: 0.2 });
    },
    // Das Gefäss zerbricht im Hof: ein Schlag, dann springen die Scherben
    // über die Fliesen, jede mit ihrem eigenen kurzen Klang.
    "toe-scherben": (t) => {
      rausch(t, { dauer: 0.05, typ: "highpass", f: 1500, a: 0.001, r: 0.07, laut: 0.5 });
      ton(210, t, { f2: 120, gleit: 0.05, a: 0.002, r: 0.08, laut: 0.3 });
      for (let i = 0; i < 15; i += 1) {
        const s = t + 0.012 + Math.pow(Math.random(), 1.5) * 0.55, f = 1500 + Math.random() * 3300, l = 0.17 * (1 - (s - t) / 0.75);
        ton(f, s, { a: 0.001, r: 0.05 + Math.random() * 0.07, laut: l });
        ton(f * 1.62, s, { a: 0.001, r: 0.03, laut: l * 0.5 });
        rausch(s, { dauer: 0.006, f: 4200, q: 1.4, a: 0.001, r: 0.012, laut: l });
      }
    },
    // Der Ton trocknet: ein feines, sprödes Reissen – wenige kurze Körner,
    // hell und ohne jeden Nachklang.
    "toe-knistern": (t) => {
      for (let i = 0; i < 5; i += 1) rausch(t + Math.random() * 0.17, { dauer: 0.006, f: 1700 + Math.random() * 2600, q: 3.5, a: 0.0008, r: 0.008 + Math.random() * 0.012, laut: 0.3 + Math.random() * 0.3 });
    },
    // Der Ton eiert: Die Achse ächzt bei jeder Umdrehung – ein tiefes,
    // hölzernes Stöhnen, das sich hinauf- und wieder hinunterzieht.
    "toe-aechzen": (t, o = {}) => {
      const h = o.hoehe || 1;
      ton(132 * h, t, { typ: "sawtooth", f2: 196 * h, gleit: 0.1, a: 0.03, h: 0.03, r: 0.12, laut: 0.2, tief: 900, vib: 31 });
      rausch(t, { dauer: 0.15, f: 520 * h, f2: 880 * h, q: 6, a: 0.04, r: 0.08, laut: 0.3 });
    },
    // Die Katze: ein kurzes, fragendes Miauen im Sprung und die Pfoten auf dem
    // Tisch.
    "toe-katze": (t) => {
      const c = ctx.createOscillator(), fl = filter("bandpass", 900, 3), g = ctx.createGain();
      c.type = "sawtooth";
      c.frequency.setValueAtTime(520, t); c.frequency.linearRampToValueAtTime(760, t + 0.1); c.frequency.linearRampToValueAtTime(600, t + 0.3);
      fl.frequency.setValueAtTime(800, t); fl.frequency.linearRampToValueAtTime(1900, t + 0.13); fl.frequency.linearRampToValueAtTime(950, t + 0.3);
      huelle(g, t, 0.045, 0.1, 0.17, 0.5);
      c.connect(fl).connect(g).connect(bus);
      c.start(t); c.stop(t + 0.4);
      for (const s of [0.19, 0.235]) { ton(150, t + s, { f2: 80, gleit: 0.04, r: 0.06, laut: 0.4 }); rausch(t + s, { dauer: 0.03, typ: "lowpass", f: 700, r: 0.03, laut: 0.24 }); }
    },
