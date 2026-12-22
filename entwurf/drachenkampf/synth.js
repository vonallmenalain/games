    // Drachenkampf: Die Schnur wird straff – ein heller Zupfer, der nach oben schnappt, und ein kurzer Luftzug.
    "dra-zug": (t) => {
      ton(410, t, { typ: "sawtooth", f2: 860, gleit: 0.07, a: 0.003, r: 0.13, laut: 0.16, tief: 3400 });
      ton(1230, t, { typ: "triangle", f2: 1900, gleit: 0.06, r: 0.08, laut: 0.07 });
      rausch(t, { dauer: 0.17, f: 1300, f2: 4200, q: 1.1, a: 0.03, r: 0.11, laut: 0.2 });
    },
    // Drachenkampf: Glasstaub auf der Schnur – «zapp»: ein scharfer Schnitt, die Schnur peitscht singend weg.
    "dra-schnitt": (t) => {
      rausch(t, { dauer: 0.035, typ: "highpass", f: 5200, a: 0.001, r: 0.03, laut: 0.55 });
      ton(3300, t, { typ: "sawtooth", f2: 760, gleit: 0.11, a: 0.001, r: 0.12, laut: 0.17, tief: 6500 });
      ton(2350, t + 0.012, { f2: 1250, gleit: 0.2, r: 0.24, laut: 0.11, vib: 38 });
      rausch(t + 0.02, { dauer: 0.16, f: 5200, f2: 1700, q: 2.2, a: 0.004, r: 0.13, laut: 0.16 });
    },
    // Drachenkampf: ein Schlag auf die Tabla – das helle Fell klingt nach, das tiefe gleitet.
    "dra-tabla": (t) => {
      rausch(t, { dauer: 0.018, f: 2400, q: 1.2, a: 0.001, r: 0.015, laut: 0.3 });
      ton(392, t, { f2: 384, gleit: 0.2, a: 0.001, r: 0.42, laut: 0.34 });
      ton(784, t, { a: 0.001, r: 0.26, laut: 0.14 });
      ton(1180, t, { a: 0.001, r: 0.14, laut: 0.07 });
      ton(98, t, { f2: 142, gleit: 0.16, a: 0.002, r: 0.26, laut: 0.3 });
    },
    // Drachenkampf: Jubel von den Dächern – ein Dutzend Stimmen, die zusammen hochziehen.
    "dra-jubel": (t) => {
      const lp = filter("bandpass", 1050, 0.7), lp2 = filter("bandpass", 2300, 1.1), g2 = ctx.createGain();
      g2.gain.value = 0.5; lp.connect(bus); lp2.connect(g2).connect(bus);
      for (let i = 0; i < 12; i += 1) {
        const f = 190 * Math.pow(2, (i % 6) / 5) * (0.95 + Math.random() * 0.1), s = Math.random() * 0.13;
        for (const ziel of [lp, lp2]) ton(f, t + s, { typ: "sawtooth", f2: f * (1.35 + Math.random() * 0.2), gleit: 0.3, a: 0.09, h: 0.16 + Math.random() * 0.2, r: 0.38, laut: 0.075, vib: 5 + Math.random() * 3, ziel });
      }
      rausch(t, { dauer: 0.8, f: 1500, q: 0.7, a: 0.14, r: 0.5, laut: 0.1 });
    },
    // Drachenkampf: Der Jäger stösst zu – ein Sturzflug, der heranreisst, mit klirrenden Glöckchen.
    "dra-stoss": (t) => {
      rausch(t, { dauer: 0.6, f: 3600, f2: 520, q: 1.5, a: 0.05, r: 0.42, laut: 0.42 });
      ton(980, t, { typ: "sawtooth", f2: 210, gleit: 0.5, a: 0.02, h: 0.12, r: 0.4, laut: 0.1, tief: 2600 });
      for (let i = 0; i < 7; i += 1) ton(3100 + (i % 3) * 430, t + i * 0.055, { typ: "triangle", a: 0.001, r: 0.07, laut: 0.06 });
    },
    // Drachenkampf: Er zielt – die Fussglöckchen rasseln auf, darunter zwei Schläge der grossen Trommel.
    "dra-zielt": (t) => {
      for (let i = 0; i < 16; i += 1) { const f = 2600 + 700 * ((i * 5) % 4) + Math.random() * 90; ton(f, t + i * 0.042, { typ: "triangle", a: 0.001, r: 0.1, laut: 0.055 + 0.045 * (i / 16) }); ton(f * 1.51, t + i * 0.042, { a: 0.001, r: 0.05, laut: 0.03 }); }
      for (const [s, l] of [[0, 0.42], [0.21, 0.34]]) { ton(150, t + s, { f2: 74, gleit: 0.12, a: 0.002, r: 0.24, laut: l }); rausch(t + s, { dauer: 0.03, f: 900, q: 1.2, a: 0.001, r: 0.025, laut: l * 0.4 }); }
    },
    // Drachenkampf: Papier zerreisst an der Dachkante – knatternde Fasern, dann der dumpfe Aufschlag des Stabs.
    "dra-riss": (t) => {
      for (let i = 0; i < 15; i += 1) rausch(t + i * 0.021 + Math.random() * 0.008, { dauer: 0.02, typ: "bandpass", f: 1500 + i * 230 + Math.random() * 900, q: 1.3, a: 0.001, r: 0.016, laut: 0.5 * (0.5 + 0.5 * Math.random()) });
      rausch(t, { dauer: 0.36, f: 2200, f2: 5200, q: 0.8, a: 0.02, r: 0.12, laut: 0.16 });
      ton(210, t + 0.02, { f2: 90, gleit: 0.1, a: 0.002, r: 0.16, laut: 0.3 });
    },
    // Drachenkampf: Tauben fliegen auf – klatschende Flügel, erst dicht, dann weiter weg, und ein Gurren.
    "dra-tauben": (t) => {
      for (let i = 0; i < 14; i += 1) { const l = 0.55 * (1 - i / 19) * (0.7 + 0.3 * Math.random()); rausch(t + i * 0.068 + Math.random() * 0.014, { dauer: 0.045, f: 1050 + Math.random() * 700, q: 0.9, a: 0.004, r: 0.034, laut: l }); }
      ton(410, t + 0.1, { f2: 520, gleit: 0.16, a: 0.03, h: 0.08, r: 0.14, laut: 0.1, vib: 24 });
      ton(470, t + 0.42, { f2: 380, gleit: 0.22, a: 0.03, h: 0.12, r: 0.18, laut: 0.09, vib: 24 });
    },
    // Drachenkampf: Feuerwerk über der Stadt – zwei dumpfe Schläge und das Prasseln danach.
    "dra-feuerwerk": (t) => {
      for (const [s, l] of [[0, 1], [0.24, 0.7]]) { ton(120, t + s, { f2: 42, gleit: 0.2, a: 0.002, r: 0.42, laut: 0.45 * l }); rausch(t + s, { dauer: 0.3, typ: "lowpass", f: 1500, f2: 300, a: 0.002, r: 0.26, laut: 0.35 * l }); }
      for (let i = 0; i < 24; i += 1) rausch(t + 0.18 + Math.random() * 0.75, { dauer: 0.014, typ: "highpass", f: 3000 + Math.random() * 3500, a: 0.001, r: 0.011, laut: 0.22 * Math.random() });
    },
