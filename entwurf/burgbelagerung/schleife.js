    // Die Drehleier: zwei Bordune, darüber eine Weise im Sechsachtel (dorisch);
    // die Schnarre schlägt den Takt. setze: Es wird eiliger, lauter, schärfer.
    "a-bur-leier": () => schleifeBauen(({ aus, merke, takt }) => {
      const dach = filter("lowpass", 1900, 0.6), bauch = filter("peaking", 640, 1.1);
      bauch.gain.value = 7;
      dach.connect(bauch).connect(aus);
      // Die Bordune: G und D, jede Saite doppelt und nie ganz rein.
      const bord = verst(0.05);
      bord.connect(dach);
      for (const f of [note(43), note(43) * 1.003, note(50), note(50) * 0.998]) { const o = merke(osz("sawtooth", f)); o.connect(bord); }
      // Das Rad läuft nicht ganz rund.
      const rad = merke(osz("sine", 2.3)), radG = verst(0.007);
      rad.connect(radG).connect(bord.gain);
      // Die Melodiesaite.
      const sang = verst(0.0001), a = merke(osz("sawtooth", note(67))), b = merke(osz("sawtooth", note(67) * 1.004));
      a.connect(sang); b.connect(sang); sang.connect(dach);
      // Die Schnarre: ein Steg, der auf dem Holz rasselt.
      const schn = verst(0.0001), sf = filter("bandpass", 2300, 1.2), s = merke(osz("sawtooth", note(43)));
      s.connect(sf).connect(schn).connect(aus);
      const W = [74, 2, 72, 1, 70, 2, 69, 1, 67, 2, 69, 1, 70, 3, 72, 2, 70, 1, 69, 2, 67, 1, 65, 2, 67, 1, 69, 3, 74, 2, 76, 1, 77, 2, 76, 1, 74, 2, 72, 1, 70, 3, 69, 1, 70, 1, 72, 1, 69, 2, 65, 1, 67, 3, 62, 3];
      let k = 0.5, i = 0, n = 0, t = ctx.currentTime + 0.12;
      takt(() => {
        if (t < ctx.currentTime) t = ctx.currentTime + 0.05;
        while (t < ctx.currentTime + 0.25) {
          const f = note(W[i]), achtel = 0.205 - 0.085 * k, d = W[i + 1] * achtel;
          // Der Ton rutscht kurz an; bei langen Tönen ein Praller.
          a.frequency.setTargetAtTime(f, t, 0.006); b.frequency.setTargetAtTime(f * 1.004, t, 0.006);
          if (W[i + 1] === 3) { a.frequency.setTargetAtTime(f * 1.122, t + achtel, 0.004); a.frequency.setTargetAtTime(f, t + achtel * 1.35, 0.004); }
          sang.gain.setTargetAtTime(0.045 + 0.035 * k, t, 0.008); sang.gain.setTargetAtTime(0.03 + 0.02 * k, t + d * 0.6, 0.05);
          for (let q = 0; q < W[i + 1]; q += 1) { const l = (n + q) % 3 === 0 ? 1 : k > 0.45 ? 0.5 : 0; if (l) { schn.gain.setTargetAtTime((0.05 + 0.13 * k) * l, t + q * achtel, 0.006); schn.gain.setTargetAtTime(0.0001, t + q * achtel + 0.045, 0.02); } }
          n = (n + W[i + 1]) % 3; i = (i + 2) % W.length; t += d;
        }
      }, 60);
      return { setze: (w) => { k = w; glatt(dach.frequency, 1500 + 1700 * w, 0.4); } };
    }),
