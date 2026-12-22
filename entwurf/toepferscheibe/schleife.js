    // Töpferscheibe – die Scheibe: ein tiefes, rundes Schnurren von Holz und
    // Lager, das mit jeder Umdrehung leise wippt; schneller (k) = höher.
    "a-toe-scheibe": () => schleifeBauen(({ aus, merke }) => {
      const s = merke(rauschQuelle());
      const bp = filter("bandpass", 170, 1.6);
      const g = verst(0.3);
      s.connect(bp).connect(g).connect(aus);
      const o1 = merke(osz("triangle", 58)), o2 = merke(osz("triangle", 87.4));
      const og = verst(0.1), lp = filter("lowpass", 320, 0.7);
      o1.connect(lp); o2.connect(lp); lp.connect(og).connect(aus);
      const lfo = merke(osz("sine", 1.6)), lg = verst(0.12), lg2 = verst(0.03);
      lfo.connect(lg).connect(g.gain); lfo.connect(lg2).connect(og.gain);
      return { setze: (k) => { glatt(o1.frequency, 48 + 46 * k, 0.12); glatt(o2.frequency, 72.4 + 69 * k, 0.12); glatt(bp.frequency, 140 + 210 * k, 0.12); glatt(lfo.frequency, 1.2 + 2.2 * k, 0.2); } };
    }),
    // Die Hand am nassen Ton: ein Gleiten aus Wasser und Schlicker – weich und
    // breit, mit kleinen Blasen darin; je schneller es hinaufgeht (k), desto
    // heller und voller.
    "a-toe-gleiten": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle());
      const bp = filter("bandpass", 620, 0.9), lp = filter("lowpass", 2400, 0.6);
      const g = verst(0.12);
      s.connect(bp).connect(lp).connect(g).connect(aus);
      const nass = filter("bandpass", 1300, 7), ng = verst(0.1);
      s.connect(nass).connect(ng).connect(aus);
      let k = 0.5;
      takt(() => {
        glatt(g.gain, (0.05 + 0.3 * k) * (0.8 + Math.random() * 0.4), 0.04);
        glatt(nass.frequency, 700 + 1500 * k + Math.random() * 700, 0.03);
        glatt(ng.gain, (0.04 + 0.26 * k) * Math.random(), 0.02);
        if (Math.random() < 0.05 + 0.2 * k) ton(260 + Math.random() * 300, ctx.currentTime + 0.01, { f2: 640 + Math.random() * 380, gleit: 0.03, a: 0.004, r: 0.028, laut: 0.05, ziel: aus });
      }, 55);
      return { setze: (w) => { k = w; glatt(bp.frequency, 430 + 900 * w, 0.05); } };
    }),
    // Draussen: am Tag die Zikaden – ein flirrendes, hohes Sägen, das an- und
    // abschwillt; gegen Abend (k → 1) verstummen sie, eine Grille zirpt, und
    // unten hört man das Meer.
    "a-toe-zikaden": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle());
      const z1 = filter("bandpass", 5200, 9), z2 = filter("bandpass", 6700, 12), zg = verst(0.06), am = verst(0.5);
      s.connect(z1).connect(am); s.connect(z2).connect(am); am.connect(zg).connect(aus);
      const sg = merke(osz("sawtooth", 38)), sgg = verst(0.5);
      sg.connect(sgg).connect(am.gain);
      const mf = filter("lowpass", 420, 0.6), mg = verst(0.05);
      s.connect(mf).connect(mg).connect(aus);
      let k = 0, welle = 0, n = 0;
      takt(() => {
        n += 1; welle += 0.06;
        const tag = Math.max(0, 1 - k * 1.7);
        glatt(zg.gain, 0.5 * tag * (0.35 + 0.65 * Math.max(0, Math.sin(welle * 0.8)) * (0.8 + Math.random() * 0.2)), 0.12);
        glatt(mg.gain, 0.1 + 0.16 * Math.pow(0.5 + 0.5 * Math.sin(welle * 0.55), 2), 0.3);
        if (k > 0.5 && n % 9 === 0) for (let i = 0; i < 3; i += 1) ton(4300, ctx.currentTime + 0.02 + i * 0.045, { a: 0.008, r: 0.022, laut: 0.07 * (k - 0.35), ziel: aus });
      }, 110);
      return { setze: (w) => { k = w; } };
    }),
