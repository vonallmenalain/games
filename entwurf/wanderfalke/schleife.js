    // Der Fahrtwind des Falken, vom Hauch (k = 0) zum Brüllen (k = 1): unten
    // ein breites Rauschen, das sich öffnet, darüber das Pfeifen an den
    // Schwingen, das mit dem Tempo steigt, und ein Zittern, wenn es brüllt.
    "a-wfk-wind": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle()), s2 = merke(rauschQuelle());
      const lp = filter("lowpass", 500, 0.4), hp = filter("highpass", 60, 0.5), pf = filter("bandpass", 700, 5), g = verst(0.1), p = verst(0.02), z = verst(1);
      s.connect(hp).connect(lp).connect(g).connect(z).connect(aus);
      s2.connect(pf).connect(p).connect(z);
      let k = 0.3;
      takt(() => { glatt(z.gain, 1 + (Math.random() - 0.5) * (0.12 + 0.5 * k * k), 0.03); }, 55);
      return { setze: (w) => { k = w; glatt(lp.frequency, 260 + 1300 * w + 4200 * w * w * w, 0.07); glatt(g.gain, 0.05 + 0.5 * w * w + 0.12 * w, 0.07); glatt(pf.frequency, 520 + 1900 * w, 0.07); glatt(p.gain, 0.015 + 0.22 * w * w, 0.07); } };
    }),
