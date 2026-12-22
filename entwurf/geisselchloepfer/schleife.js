    // Geisselchlöpfer: die Winternacht auf dem Dorfplatz – weicher Nebelwind,
    // weit weg einzelne Glocken; k: wie stark der Westwind bläst, er heult.
    "a-gei-nacht": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle()), lp = filter("lowpass", 420, 0.5), g = verst(0.2), bp = filter("bandpass", 620, 7), gb = verst(0.02);
      s.connect(lp).connect(g).connect(aus); s.connect(bp).connect(gb).connect(aus);
      let k = 0.3, warte = 2200;
      takt(() => {
        const boe = 0.75 + Math.random() * 0.5;
        glatt(g.gain, (0.16 + 0.3 * k) * boe, 0.7); glatt(lp.frequency, (300 + 700 * k) * boe, 0.8);
        glatt(gb.gain, (0.05 + 0.75 * k) * boe, 0.5); glatt(bp.frequency, (420 + 420 * k) * (0.8 + Math.random() * 0.45), 0.7);
        warte -= 600;
        if (warte <= 0) { warte = 3600 + Math.random() * 5200; const f = [262, 330, 392][Math.floor(Math.random() * 3)]; ton(f, ctx.currentTime + 0.02, { a: 0.004, r: 1.6, laut: 0.028, ziel: aus }); ton(f * 2.4, ctx.currentTime + 0.02, { a: 0.004, r: 0.7, laut: 0.01, ziel: aus }); }
      }, 600);
      return { setze: (w) => { k = w; glatt(gb.gain, 0.05 + 0.75 * k); glatt(g.gain, 0.16 + 0.3 * k); } };
    }),
    // Geisselchlöpfer: Der Wilde Mann steht auf dem Platz – er schnauft, und
    // seine Treicheln schlagen im Schritt; k: wie wenig Zeit noch bleibt.
    "a-gei-mann": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle()), bp = filter("bandpass", 300, 1.4), g = verst(0.02);
      s.connect(bp).connect(g).connect(aus);
      let k = 0.3, n = ctx.currentTime + 0.1, i = 0;
      takt(() => {
        const jetzt = ctx.currentTime;
        if (n < jetzt - 0.3) n = jetzt + 0.03;
        while (n < jetzt + 0.14) {
          const h = [1, 0.84, 1.19, 0.84][i % 4];
          for (const [f, l, r] of [[196, 0.16, 0.5], [287, 0.1, 0.4], [431, 0.1, 0.3], [877, 0.04, 0.14]]) ton(f * h, n, { a: 0.002, r, laut: l, ziel: aus });
          rausch(n, { dauer: 0.02, f: 1700, q: 1, a: 0.001, r: 0.016, laut: 0.07, ziel: aus });
          if (i % 2 === 0) ton(74, n, { f2: 40, gleit: 0.09, a: 0.003, r: 0.2, laut: 0.36, ziel: aus });
          if (i % 4 === 0) { g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0.34, n, 0.16); g.gain.setTargetAtTime(0.03, n + 0.45, 0.2); }
          n += 0.56 - 0.3 * k; i += 1;
        }
      }, 50);
      return { setze: (w) => { k = Math.max(0, Math.min(1, w)); } };
    }),
