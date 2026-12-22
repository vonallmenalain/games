    // Drachenkampf: Die straffe Schnur singt im Wind; je schneller der Drachen, desto höher und schärfer.
    "a-dra-sirren": () => schleifeBauen(({ aus, merke, takt }) => {
      const a = merke(ctx.createOscillator()), b = merke(ctx.createOscillator()), n = merke(rauschQuelle());
      a.type = "sawtooth"; b.type = "triangle";
      const bp = filter("bandpass", 900, 3.2), nb = filter("bandpass", 1800, 5), g = verst(0.0001), ng = verst(0.05);
      a.connect(bp); b.connect(bp); bp.connect(g).connect(aus); n.connect(nb).connect(ng).connect(aus);
      a.start(); b.start();
      let k = 0;
      const stell = (z) => { const f = 250 + 760 * k; glatt(a.frequency, f * z, 0.03); glatt(b.frequency, f * 2.01 * z, 0.03); glatt(bp.frequency, f * 2.4, 0.04); glatt(nb.frequency, f * 4.2, 0.04); glatt(g.gain, 0.10 + 0.20 * k, 0.04); glatt(ng.gain, 0.10 + 0.34 * k, 0.04); };
      stell(1);
      takt(() => stell(0.985 + Math.random() * 0.03), 60);
      return { setze: (w) => { k = w; stell(1); } };
    }),
    // Drachenkampf: An lockerer Schnur knattert das Papier.
    "a-dra-flattern": () => schleifeBauen(({ aus, takt }) => {
      let k = 0.5, warte = 0;
      takt(() => {
        warte -= 25;
        if (warte > 0) return;
        warte = (92 - 40 * k) * (0.75 + Math.random() * 0.5);
        const l = 0.24 + 0.22 * k;
        rausch(ctx.currentTime + 0.01, { dauer: 0.045, f: 780 + 900 * k + Math.random() * 500, q: 1.1, a: 0.003, r: 0.036, laut: l * (0.6 + 0.4 * Math.random()), ziel: aus });
        if (Math.random() < 0.4) rausch(ctx.currentTime + 0.03, { dauer: 0.012, typ: "highpass", f: 3600, a: 0.001, r: 0.01, laut: l * 0.3, ziel: aus });
      }, 25);
      return { setze: (w) => { k = w; } };
    }),
    // Drachenkampf: die Glöckchen der Roten – je näher der Stoss, desto wilder.
    "a-dra-gloeckchen": () => schleifeBauen(({ aus, takt }) => {
      let k = 0, warte = 0, n = 0;
      takt(() => {
        warte -= 25;
        if (warte > 0 || k <= 0.01) return;
        warte = 150 - 100 * k; n += 1;
        const f = [2790, 3520, 3130, 4190][n % 4] * (0.98 + Math.random() * 0.04), t = ctx.currentTime + 0.01;
        ton(f, t, { typ: "triangle", a: 0.001, r: 0.13, laut: 0.10 + 0.08 * k, ziel: aus });
        ton(f * 1.49, t, { a: 0.001, r: 0.06, laut: 0.05, ziel: aus });
      }, 25);
      return { setze: (w) => { k = w; } };
    }),
    // Drachenkampf: das Fest auf den Dächern – fernes Stimmengewirr und eine Tabla, die mitspielt, wenn es gut läuft.
    "a-dra-fest": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle()), bp = filter("bandpass", 620, 0.8), g = verst(0.05);
      s.connect(bp).connect(g).connect(aus);
      let k = 0.3, n = 0, warte = 0;
      const MUSTER = [3, 0, 1, 2, 1, 0, 3, 1, 3, 0, 1, 2, 0, 1, 1, 2];
      takt(() => {
        warte -= 25;
        if (warte > 0) return;
        warte += 150;
        const was = MUSTER[n % 16], t = ctx.currentTime + 0.02, l = 0.10 + 0.24 * k; n += 1;
        if (n % 5 === 0) { glatt(g.gain, (0.05 + 0.10 * k) * (0.7 + Math.random() * 0.6), 0.5); glatt(bp.frequency, 480 + Math.random() * 420, 0.6); }
        if (was & 1) { ton(was === 3 ? 330 : 415, t, { a: 0.002, r: 0.22, laut: l * 0.55, ziel: aus }); rausch(t, { dauer: 0.012, f: 2100, q: 1.4, a: 0.001, r: 0.01, laut: l * 0.5, ziel: aus }); }
        if (was & 2) ton(88, t, { f2: 118, gleit: 0.12, a: 0.003, r: 0.24, laut: l * 0.95, ziel: aus });
      }, 25);
      return { setze: (w) => { k = w; } };
    }),
