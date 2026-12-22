    // Kugellabyrinth: Eine schwere Stahlkugel rollt auf Holz. Unten grollt das
    // Brett als Resonanzkörper, darüber laufen die Poren der Maserung vorbei –
    // je schneller sie rollt, desto höher und dichter.
    "a-kgl-holz": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle()), s2 = merke(rauschQuelle());
      const lp = filter("lowpass", 260, 1.1), kasten = filter("peaking", 142, 3.2), bp = filter("bandpass", 900, 1.1);
      kasten.gain.value = 11;
      const g = verst(0.5), g2 = verst(0.06), welle = verst(0.8);
      const o = merke(osz("sine", 6)), tiefe = verst(0.22);
      s.connect(lp).connect(kasten).connect(g).connect(welle); s2.connect(bp).connect(g2).connect(welle); welle.connect(aus);
      // Eine Kugel ist nie ganz rund: Das Grollen schwillt mit jeder Umdrehung.
      o.connect(tiefe).connect(welle.gain);
      let k = 0;
      takt(() => { if (k > 0.05 && Math.random() < 0.2 + k * 0.5) rausch(ctx.currentTime + 0.01, { dauer: 0.004, typ: "bandpass", f: 500 + 900 * k + Math.random() * 500, q: 2.4, r: 0.014, laut: 0.05 + 0.1 * k, ziel: aus }); }, 62);
      return { setze: (w) => { k = w; glatt(lp.frequency, 190 + 620 * w, 0.05); glatt(bp.frequency, 620 + 1700 * w, 0.05); glatt(g.gain, 0.5 + 0.5 * w, 0.05); glatt(g2.gain, 0.03 + 0.17 * w, 0.05); glatt(o.frequency, 2 + 15 * w, 0.08); } };
    }),
    // Auf Glas und Eis: kaum Reibung, dafür ein heller, gläserner Ton, der mit
    // dem Tempo steigt, und ein feines Zischeln darüber.
    "a-kgl-glas": () => schleifeBauen(({ aus, merke }) => {
      const s = merke(rauschQuelle()), s2 = merke(rauschQuelle());
      const a = filter("bandpass", 1500, 16), b = filter("bandpass", 2350, 20), hp = filter("highpass", 4200, 0.7), lp = filter("lowpass", 240, 0.8);
      const ga = verst(1.6), gb = verst(1.1), gh = verst(0.03), gl = verst(0.35), welle = verst(0.85), o = merke(osz("sine", 5)), tiefe = verst(0.18);
      s.connect(a).connect(ga).connect(welle); s.connect(b).connect(gb).connect(welle); s2.connect(hp).connect(gh).connect(welle); s2.connect(lp).connect(gl).connect(welle); welle.connect(aus);
      o.connect(tiefe).connect(welle.gain);
      return { setze: (w) => { glatt(a.frequency, 1050 + 1250 * w, 0.06); glatt(b.frequency, 1690 + 2050 * w, 0.06); glatt(gh.gain, 0.015 + 0.06 * w, 0.05); glatt(gl.gain, 0.25 + 0.3 * w, 0.05); glatt(o.frequency, 2 + 14 * w, 0.08); } };
    }),
    // Stahl auf Messing: Der Teller singt. Drei Teiltöne einer Klangschale,
    // vom Rollen angeregt, darunter ein metallisches Rauschen.
    "a-kgl-metall": () => schleifeBauen(({ aus, merke }) => {
      const s = merke(rauschQuelle());
      const w1 = [[392, 40, 2.6], [1083, 46, 2.1], [2110, 50, 1.4]].map(([f, q, v]) => { const fl = filter("bandpass", f, q), g = verst(v); s.connect(fl).connect(g).connect(aus); return [fl, f]; });
      const bp = filter("bandpass", 700, 0.8), g = verst(0.16);
      s.connect(bp).connect(g).connect(aus);
      return { setze: (w) => { w1.forEach(([fl, f]) => glatt(fl.frequency, f * (0.94 + 0.2 * w), 0.08)); glatt(bp.frequency, 480 + 1300 * w, 0.05); glatt(g.gain, 0.08 + 0.2 * w, 0.05); } };
    }),
    // Das grosse Uhrwerk unter den Brettern: tick, tack, dazwischen das leise
    // Surren der Räder. Kommen die klappenden Bretter näher, geht es schneller.
    "a-kgl-uhrwerk": () => schleifeBauen(({ aus, merke, takt }) => {
      const o = merke(osz("triangle", 58)), g = verst(0.05), s = merke(rauschQuelle()), bp = filter("bandpass", 240, 1.4), g2 = verst(0.09);
      o.connect(g).connect(aus); s.connect(bp).connect(g2).connect(aus);
      let k = 0, warte = 0, n = 0;
      takt(() => {
        warte -= 30; if (warte > 0) return;
        warte += 560 - 330 * k; n += 1;
        const t = ctx.currentTime + 0.01, f = n % 2 ? 1 : 0.76;
        rausch(t, { dauer: 0.004, typ: "bandpass", f: 2900 * f, q: 2, r: 0.014, laut: 0.4, ziel: aus });
        ton(1310 * f, t, { a: 0.001, r: 0.04, laut: 0.11, ziel: aus }); ton(262 * f, t, { a: 0.002, r: 0.07, laut: 0.13, ziel: aus });
      }, 30);
      return { setze: (w) => { k = w; glatt(g2.gain, 0.07 + 0.12 * w, 0.4); glatt(bp.frequency, 220 + 160 * w, 0.4); } };
    }),
