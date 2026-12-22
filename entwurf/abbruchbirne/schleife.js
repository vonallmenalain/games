    // Der Diesel eines Raupenkrans: tiefe Zündungen, dicht an dicht, darüber
    // das Rasseln der Ketten. setze(0 … 1): wie schnell er fährt.
    "a-abb-diesel": () => schleifeBauen(({ aus, merke }) => {
      const o = merke(osz("sawtooth", 38)), p = merke(osz("square", 19)), tief = merke(filter("lowpass", 210, 1.4)), g = merke(verst(0.5)), g2 = merke(verst(0.22));
      o.connect(g).connect(tief); p.connect(g2).connect(tief); tief.connect(aus);
      const l = merke(osz("square", 9.5)), lg = merke(verst(0.12)); l.connect(lg).connect(g.gain);
      const r = merke(rauschQuelle()), f = merke(filter("bandpass", 1300, 1.6)), rg = merke(verst(0.02)), kette = merke(osz("square", 11)), kg = merke(verst(0.018));
      r.connect(f).connect(rg).connect(aus); kette.connect(kg).connect(rg.gain);
      return { setze(k) { glatt(o.frequency, 36 + 30 * k); glatt(p.frequency, 18 + 15 * k); glatt(l.frequency, 9 + 7.5 * k); glatt(tief.frequency, 190 + 260 * k); glatt(kette.frequency, 6 + 14 * k); glatt(rg.gain, 0.01 + 0.05 * k); glatt(kg.gain, 0.008 + 0.045 * k); } };
    }),
    // Zehn Tonnen Stahl gehen durch die Luft: ein tiefes Rauschen, das mit dem
    // Tempo steigt. setze(0 … 1): wie schnell die Kugel ist.
    "a-abb-seil": () => schleifeBauen(({ aus, merke }) => {
      const r = merke(rauschQuelle()), f = merke(filter("bandpass", 170, 1.5)), g = merke(verst(0)), t = merke(filter("lowpass", 900, 0.7));
      r.connect(f).connect(t).connect(g).connect(aus);
      return { setze(k) { glatt(f.frequency, 120 + 620 * k * k, 0.05); glatt(g.gain, k < 0.02 ? 0 : 0.25 + 1.5 * k, 0.05); } };
    }),
