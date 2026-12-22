    // Primadonna: ihre Stimme. Eine Sägezahn-Quelle mit weichem Obertonabfall,
    // zweifach und leicht verstimmt, durch die vier Formanten eines offenen
    // «a» – der erste und der zweite wandern mit hohen Tönen nach oben, wie es
    // Sopranistinnen tun; dazu das Sängerformant-Band um 3 kHz, ein Hauch Luft
    // und ein kleiner Saal. setze(k): k = 0 Mund zu, sonst die Tonhöhe
    // (h bis cis''', 26 Halbtöne). Jeder Einsatz kommt weich von unten; wer den
    // Ton hält, bekommt nach einer Viertelsekunde sein Vibrato.
    "a-pri-stimme": () => schleifeBauen(({ aus, merke }) => {
      const N = 26, re = new Float32Array(N), im = new Float32Array(N);
      for (let n = 1; n < N; n += 1) im[n] = 1 / Math.pow(n, 1.15);
      const form = ctx.createPeriodicWave(re, im);
      const quelle = verst(0.5), stimme = verst(0), zittern = verst(0);
      const o1 = merke(osz("sine", 440)), o2 = merke(osz("sine", 440));
      o1.setPeriodicWave(form); o2.setPeriodicWave(form);
      o1.detune.value = -5; o2.detune.value = 6;
      o1.connect(quelle); o2.connect(quelle);
      const vib = merke(osz("sine", 5.7)), vh = verst(3);
      vib.connect(vh); vh.connect(o1.detune); vh.connect(o2.detune);
      vib.connect(zittern).connect(stimme.gain);
      const f = [[900, 4, 1.25], [1300, 5, 0.75], [2950, 8, 0.75], [3900, 9, 0.35]].map(([hz, q, laut]) => {
        const b = filter("bandpass", hz, q); quelle.connect(b); b.connect(verst(laut)).connect(stimme); return b;
      });
      const grund = filter("lowpass", 900, 0.6); quelle.connect(grund); grund.connect(verst(0.34)).connect(stimme);
      const luft = merke(rauschQuelle()), lf = filter("bandpass", 3600, 0.8);
      luft.connect(lf); lf.connect(verst(0.035)).connect(stimme);
      // Der Saal: zwei Verzögerungen, gedämpft, ineinander verschränkt.
      const nass = verst(0.3); stimme.connect(aus); stimme.connect(nass);
      const d1 = ctx.createDelay(0.5), d2 = ctx.createDelay(0.5), l1 = filter("lowpass", 3000, 0.4), l2 = filter("lowpass", 2400, 0.4), r1 = verst(0.52), r2 = verst(0.46);
      d1.delayTime.value = 0.087; d2.delayTime.value = 0.131;
      nass.connect(d1); d1.connect(l1).connect(r1).connect(d2); d2.connect(l2).connect(r2).connect(d1);
      l1.connect(aus); l2.connect(aus);
      let an = false, vorher = 0;
      // Hohe Töne tragen von selbst: nach oben hin nimmt sie sich zurück.
      const pegel = (k) => 0.42 * (1 - 0.6 * Math.max(0, (k - 0.3) / 0.7));
      return { setze: (k) => {
        const t = ctx.currentTime;
        if (k < 0.02) { if (an) { an = false; stimme.gain.cancelScheduledValues(t); glatt(stimme.gain, 0, 0.03); glatt(zittern.gain, 0, 0.02); } return; }
        const hz = note(59 + ((k - 0.03) / 0.97) * 26);
        if (!an) {
          an = true;
          for (const o of [o1, o2]) { o.frequency.cancelScheduledValues(t); o.frequency.setValueAtTime(hz * 0.955, t); o.frequency.setTargetAtTime(hz, t, 0.025); }
          stimme.gain.cancelScheduledValues(t); glatt(stimme.gain, pegel(k), 0.016);
          vh.gain.cancelScheduledValues(t); vh.gain.setValueAtTime(4, t); vh.gain.setTargetAtTime(44, t + 0.22, 0.2);
          zittern.gain.cancelScheduledValues(t); zittern.gain.setValueAtTime(0, t); zittern.gain.setTargetAtTime(0.05, t + 0.22, 0.2);
        } else {
          for (const o of [o1, o2]) glatt(o.frequency, hz, 0.018);
          glatt(stimme.gain, pegel(k), 0.03);
          // Beim Gleiten schweigt das Vibrato, danach blüht es wieder auf.
          if (Math.abs(k - vorher) > 0.03) { vh.gain.cancelScheduledValues(t); vh.gain.setTargetAtTime(8, t, 0.03); vh.gain.setTargetAtTime(44, t + 0.2, 0.2); }
        }
        vorher = k;
        glatt(f[0].frequency, Math.max(860, hz * 1.04), 0.03); glatt(f[1].frequency, Math.max(1250, hz * 2.03), 0.03);
        glatt(grund.frequency, Math.max(700, hz * 1.5), 0.03);
      } };
    }),
    // Primadonna: der Tenor in der Gondel – tiefer, dunkler, breiter: dieselbe
    // Bauart mit den Formanten eines Männer-«o». setze(k): k = 0 still, sonst
    // die Tonhöhe (G bis g', 24 Halbtöne); er schwillt gemächlich an und ab.
    "a-pri-tenor": () => schleifeBauen(({ aus, merke }) => {
      const quelle = verst(0.4), stimme = verst(0);
      const o1 = merke(osz("sawtooth", 196)), o2 = merke(osz("sawtooth", 196));
      o1.detune.value = -7; o2.detune.value = 7; o1.connect(quelle); o2.connect(quelle);
      const vib = merke(osz("sine", 5.1)), vh = verst(38); vib.connect(vh); vh.connect(o1.detune); vh.connect(o2.detune);
      [[480, 5, 1.1], [860, 6, 0.8], [2600, 9, 0.5], [2950, 10, 0.4]].forEach(([hz, q, laut]) => { const b = filter("bandpass", hz, q); quelle.connect(b); b.connect(verst(laut)).connect(stimme); });
      stimme.connect(aus);
      const d = ctx.createDelay(0.5), l = filter("lowpass", 1900, 0.4), r = verst(0.45); d.delayTime.value = 0.113;
      stimme.connect(d); d.connect(l).connect(r).connect(d); l.connect(verst(0.45)).connect(aus);
      return { setze: (k) => {
        if (k < 0.02) { glatt(stimme.gain, 0, 0.12); return; }
        const hz = note(43 + ((k - 0.03) / 0.97) * 24);
        glatt(o1.frequency, hz, 0.05); glatt(o2.frequency, hz, 0.05); glatt(stimme.gain, 0.4, 0.09);
      } };
    }),
