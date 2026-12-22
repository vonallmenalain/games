    // Fahnenschwinger: die Seide. Langsam bewegt rauscht sie nur; je schneller
    // das Tuch fährt (setze), desto rascher und härter knattert der Saum.
    "a-fah-seide": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle()), bp = filter("bandpass", 900, 0.7), g = verst(0.05);
      s.connect(bp).connect(g).connect(aus);
      let k = 0, warte = 0;
      takt(() => {
        warte -= 20;
        if (warte > 0 || k < 0.12) return;
        warte = 150 - 112 * k;
        rausch(ctx.currentTime + 0.005 + Math.random() * 0.012, { dauer: 0.03 + 0.02 * (1 - k), f: 700 + 1700 * k + Math.random() * 500, q: 0.8, a: 0.002, r: 0.022, laut: 0.06 + 0.4 * k * k, ziel: aus });
      }, 20);
      return { setze: (w) => { k = w; glatt(bp.frequency, 480 + 1900 * w, 0.05); glatt(g.gain, 0.03 + 0.2 * w, 0.05); } };
    }),
    // Das Alphorn hält einen Ton: Sägezahn durch einen weichen Tiefpass, der
    // Atem darin. setze wählt den Naturton (0 … 1 = der 4. bis 11. über B).
    "a-fah-alphorn": () => schleifeBauen(({ aus, merke }) => {
      const T = [4, 5, 6, 7, 8, 9, 10, 11], f0 = 46.25, tief = filter("lowpass", 700, 1.1), g = verst(0.34), g2 = verst(0.3);
      const a = merke(ctx.createOscillator()), b = merke(ctx.createOscillator()), v = merke(ctx.createOscillator()), vg = verst(1.6), s = merke(rauschQuelle()), bp = filter("bandpass", 900, 0.8), n = verst(0.02);
      a.type = "sawtooth"; b.type = "sine"; v.frequency.value = 4.6;
      v.connect(vg); vg.connect(a.detune); vg.connect(b.detune); vg.gain.value = 7;
      a.connect(tief).connect(g).connect(aus); b.connect(g2).connect(aus); s.connect(bp).connect(n).connect(aus);
      a.frequency.value = b.frequency.value = f0 * T[0]; a.start(); b.start(); v.start();
      return { setze: (w) => { const f = f0 * T[Math.min(7, Math.floor(Math.max(0, w) * 8))]; glatt(a.frequency, f, 0.03); glatt(b.frequency, f, 0.03); glatt(tief.frequency, 380 + f * 1.5, 0.05); } };
    }),
