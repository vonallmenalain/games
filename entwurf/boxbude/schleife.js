    // Die Drehorgel vor der Bude: ein Walzer mit Hum-ta-ta, Pfeifen mit etwas
    // Luft darin, die Kurbel eiert leicht. setze(k) dreht schneller.
    "a-box-orgel": () => schleifeBauen(({ aus, takt }) => {
      let k = 0, i = 0, wann = ctx.currentTime + 0.05;
      const weich = filter("lowpass", 2600, 0.6); weich.connect(aus);
      // Achtel je Takt (6), 0 = Pause. Bass und Akkord dazu.
      const LIED = [76, 0, 79, 0, 84, 0, 83, 84, 83, 81, 79, 0, 77, 0, 81, 0, 86, 0, 84, 86, 84, 83, 81, 0, 79, 81, 79, 77, 76, 0, 74, 76, 77, 79, 81, 83, 84, 0, 79, 0, 76, 0, 74, 0, 72, 0, 0, 0,
        76, 77, 76, 75, 76, 0, 79, 0, 72, 0, 76, 0, 74, 75, 74, 73, 74, 0, 77, 0, 71, 0, 74, 0, 72, 74, 76, 77, 79, 81, 83, 84, 86, 88, 86, 84, 83, 0, 81, 83, 79, 0, 84, 0, 84, 0, 0, 0];
      const BASS = [48, 43, 53, 50, 43, 43, 48, 48, 48, 48, 43, 43, 48, 53, 43, 48];
      const TERZ = [[64, 67], [65, 71], [69, 72], [65, 69], [65, 71], [65, 71], [64, 67], [64, 67], [64, 67], [64, 67], [65, 71], [65, 71], [64, 67], [69, 72], [65, 71], [64, 67]];
      const pfeife = (n, t, lang, laut) => { const f = note(n) * (1 + 0.004 * Math.sin(t * 2.3)); ton(f, t, { typ: "square", a: 0.012, h: Math.max(0, lang - 0.05), r: 0.05, laut: laut * 0.5, ziel: weich }); ton(f * 2, t, { a: 0.012, h: Math.max(0, lang - 0.05), r: 0.05, laut: laut * 0.6, vib: 6, ziel: weich }); };
      takt(() => {
        const jetzt = ctx.currentTime;
        if (wann < jetzt) wann = jetzt + 0.02;
        while (wann < jetzt + 0.2) {
          const achtel = 0.185 - 0.075 * k, s = i % LIED.length, m = Math.floor(s / 6) % 16, z = s % 6;
          if (LIED[s]) pfeife(LIED[s], wann, achtel * (LIED[(s + 1) % LIED.length] ? 0.8 : 1.5), 0.13);
          if (z === 0) ton(note(BASS[m]), wann, { typ: "triangle", a: 0.01, h: achtel * 0.8, r: 0.08, laut: 0.22, ziel: aus });
          else if (z === 2 || z === 4) for (const n of TERZ[m]) pfeife(n, wann, achtel * 0.6, 0.045);
          wann += achtel; i += 1;
        }
      }, 45);
      return { setze: (w) => { k = w; } };
    }),
