# Fahnenschwinger: die Einträge von früher

Was in den gemeinsamen Dateien über dieses Spiel stand. Zum Zurückholen kommt jedes Stück wieder an seinen Ort (`archiv/README.md`).

## `scripts/seiten-bauen.mjs`, SPIELE

```js
  {
    seite: "fahnenschwinger", spiel: "flagThrow", page: "fahnenschwinger", js: "fahnenschwinger.js",
    titel: "Fahnenschwinger", buehne: { id: "fah-stage", klasse: "cm-stage fah-stage" },
    text: "Fahnenschwinger: Die Fahne hinaufwerfen und am Griff wieder fangen – eine riesige Fahne aus Seide, durch die das Licht scheint, und ein Band quer über die Wiese. Halten und schwingen, im Schwung hinauf loslassen, und wenn sie herunterkommt, am freien Griff zupacken. Jeder Wurf muss über das Band, und das Band steigt. Der Alphornbläser hält seinen Ton nur kurz, dazu kommen Böen, ein zweites Band, eine schwere Fahne, Dohlen und der Zuwurf eines zweiten Schwingers. Jede halbe Drehung zählt.",
    baut: "fahnenschwinger.js",
  },
```

## `mini-games.js`, SPIELE

```js
    { id: "flagThrow", seite: "fahnenschwinger", page: "fahnenschwinger" },
```

## `mini-games.js`, SEIT

```js
    flagThrow: "2026-12-22",
```

## `mini-games.js`, TIERS_VORGABE

```js
    // Fahnenschwinger: Eine Fahne schwingen, werfen und am Griff fangen; ein starrer Stock mit Trägheit und Drall,
    // die Seide als Gitter in WebGL, das Band steigt mit jedem Wurf.
    flagThrow: 9,
```

## `mini-games.js`, ANSEHBAR

```js
    // Fahnenschwinger: a und b, wo der Finger ist (cm), c, ob er in jedem der drei Schritte aufliegt (1,
    // 2, 4; 64 am Ende); aus Saat und Finger entsteht der Lauf neu.
    flagThrow: { fassung: "f1", eingabe: "abc" },
```

## `klang.js`, PLAETZE

```js
    // Fahnenschwinger: die Seide knattert nach ihrem Tempo, das Alphorn hält den
    // Ton, dazu Griff, Schnalzen, Treichel und das «Ahh» der Leute.
    "fahnenschwinger.seide": { s: "a-fah-seide", schleife: true },
    "fahnenschwinger.alphorn": { s: "a-fah-alphorn", schleife: true },
    "fahnenschwinger.wind": { s: "a-wind", schleife: true },
    "fahnenschwinger.schnalz": { s: "fah-schnalz" },
    "fahnenschwinger.griff": { s: "fah-griff" },
    "fahnenschwinger.dreh": { s: "woosh-kurz" },
    "fahnenschwinger.band": { s: "fah-treichel" },
    "fahnenschwinger.knauf": { s: "glocke" },
    "fahnenschwinger.ahh": { s: "fah-ahh" },
    "fahnenschwinger.riss": { s: "fah-riss" },
    "fahnenschwinger.dohle": { s: "fah-dohle" },
    "fahnenschwinger.ruf": { s: "fah-hopp" },
    "fahnenschwinger.akt": { s: "fah-ruf" },
    "fahnenschwinger.boden": { s: "fah-boden" },
```

## `klang.js`, BEREICH

```js
    flagThrow: "fahnenschwinger",
```

## `klang.js`, SYNTH

```js
    // Fahnenschwinger: Die Seide schnalzt beim Wurf – ein kurzer, trockener
    // Knall der Luft im Tuch, dann flattert der Saum nach. hoehe: rascher
    // geworfen klingt es heller.
    "fah-schnalz": (t, o) => {
      const h = Math.max(0.5, Math.min(1.7, Number(o?.hoehe) || 1));
      rausch(t, { dauer: 0.05, f: 900 * h, f2: 3400 * h, q: 0.9, a: 0.002, r: 0.03, laut: 0.5 });
      ton(170 * h, t, { f2: 80 * h, gleit: 0.06, r: 0.07, laut: 0.28 });
      for (let i = 0; i < 3; i += 1) rausch(t + 0.055 + i * 0.042, { dauer: 0.035, f: (1500 - i * 220) * h, q: 1.1, a: 0.003, r: 0.022, laut: 0.26 - i * 0.06 });
    },
    // Die Hand schliesst sich um den Stock: satt, hölzern, ein wenig Haut.
    "fah-griff": (t, o) => {
      const h = Math.max(0.6, Math.min(1.6, Number(o?.hoehe) || 1));
      rausch(t, { dauer: 0.022, typ: "lowpass", f: 1500 * h, q: 0.6, a: 0.001, r: 0.015, laut: 0.4 });
      ton(196 * h, t, { f2: 128 * h, gleit: 0.05, r: 0.1, laut: 0.5 });
      ton(530 * h, t, { typ: "triangle", f2: 470 * h, gleit: 0.03, r: 0.045, laut: 0.2 });
    },
    // «Ahh»: Die Leute am Rand staunen – neun Stimmen auf dem offenen A (drei
    // Formanten), hinauf und wieder herunter. hoehe hebt sie.
    "fah-ahh": (t, o) => {
      const h = Math.max(0.7, Math.min(1.4, Number(o?.hoehe) || 1));
      const sum = ctx.createGain(); sum.gain.value = 1;
      for (const [f, q, l] of [[760, 5, 1], [1220, 7, 0.6], [2650, 8, 0.22]]) { const b = filter("bandpass", f * (0.96 + h * 0.04), q), g = ctx.createGain(); g.gain.value = l; sum.connect(b).connect(g).connect(bus); }
      for (let i = 0; i < 9; i += 1) {
        const f = (i % 3 ? 205 : 122) * h * (0.86 + 0.035 * i), s = t + Math.random() * 0.09, q = ctx.createOscillator(), g = ctx.createGain();
        q.type = "sawtooth";
        q.frequency.setValueAtTime(f * 0.92, s); q.frequency.linearRampToValueAtTime(f * 1.14, s + 0.22); q.frequency.linearRampToValueAtTime(f * 0.84, s + 0.85);
        huelle(g, s, 0.11, 0.24, 0.5, 0.13);
        q.connect(g).connect(sum); q.start(s); q.stop(s + 0.95);
      }
      rausch(t, { dauer: 0.7, f: 1200, q: 1.5, a: 0.14, r: 0.45, laut: 0.05 });
    },
    // Das Band reisst: Faden um Faden, rasch hintereinander und heller werdend.
    "fah-riss": (t, o) => {
      const h = Math.max(0.5, Math.min(1.5, Number(o?.hoehe) || 1));
      for (let i = 0; i < 13; i += 1) rausch(t + i * 0.019 + Math.random() * 0.006, { dauer: 0.018, typ: "highpass", f: (900 + i * 170) * h, q: 0.8, a: 0.001, r: 0.014, laut: 0.22 + 0.2 * Math.random() });
      ton(150 * h, t + 0.25, { f2: 74 * h, gleit: 0.1, r: 0.16, laut: 0.3 });
    },
    // Eine Dohle ruft: «kjak», kurz und hell, von oben herab; meist zweimal.
    "fah-dohle": (t, o) => {
      const h = Math.max(0.7, Math.min(1.5, Number(o?.hoehe) || 1)), b = filter("bandpass", 2300 * h, 2.2);
      b.connect(bus);
      [0, 0.17].forEach((s, i) => {
        ton(1500 * h, t + s, { typ: "sawtooth", f2: 860 * h, gleit: 0.08, a: 0.006, r: 0.09, laut: 0.4 - i * 0.12, ziel: b });
        rausch(t + s, { dauer: 0.05, f: 2600 * h, q: 1.4, a: 0.004, r: 0.03, laut: 0.12 });
      });
    },
    // Eine kleine Treichel am Rand: das kurze, herbe Klingen von Blech.
    // hoehe stimmt sie (mit jedem Wurf eine Stufe).
    "fah-treichel": (t, o) => {
      const h = Math.max(0.5, Math.min(2.4, Number(o?.hoehe) || 1));
      [[1, 0.3, 0.5], [1.52, 0.24, 0.34], [2.31, 0.15, 0.2], [3.47, 0.08, 0.12]].forEach(([m, l, r]) => ton(523 * h * m, t, { typ: "triangle", a: 0.001, r, laut: l }));
      rausch(t, { dauer: 0.014, f: 3200, q: 1, a: 0.0006, r: 0.01, laut: 0.2 });
    },
    // «Hopp!» – der zweite Schwinger ruft, bevor er wirft.
    "fah-hopp": (t) => {
      const b = filter("bandpass", 560, 3), c = filter("bandpass", 950, 4); b.connect(bus); c.connect(bus);
      for (const z of [b, c]) { ton(196, t, { typ: "sawtooth", f2: 262, gleit: 0.09, a: 0.02, h: 0.07, r: 0.05, laut: 0.5, ziel: z }); }
      rausch(t, { dauer: 0.04, f: 1500, q: 0.8, a: 0.008, r: 0.025, laut: 0.14 });
      rausch(t + 0.16, { dauer: 0.02, typ: "lowpass", f: 900, a: 0.001, r: 0.015, laut: 0.3 });
    },
    // Die Seide liegt im Gras: ein weicher, breiter Schlag, dann sinkt das Tuch.
    "fah-boden": (t, o) => {
      const h = Math.max(0.6, Math.min(1.6, Number(o?.hoehe) || 1));
      ton(104 * h, t, { f2: 48 * h, gleit: 0.12, r: 0.24, laut: 0.55 });
      rausch(t, { dauer: 0.09, typ: "lowpass", f: 700 * h, a: 0.002, r: 0.07, laut: 0.4 });
      rausch(t + 0.05, { dauer: 0.55, f: 1900 * h, f2: 700 * h, q: 0.7, a: 0.05, r: 0.42, laut: 0.14 });
    },
    // Das Alphorn ruft zum neuen Akt: drei Naturtöne hinauf, der letzte liegt.
    "fah-ruf": (t) => {
      [[3, 0, 0.16], [4, 0.17, 0.16], [5, 0.34, 0.6]].forEach(([n, s, l]) => {
        const f = 58.27 * n;
        ton(f, t + s, { typ: "sawtooth", a: 0.035, h: l, r: 0.2, laut: 0.3, tief: 620 + n * 60 });
        ton(f, t + s, { a: 0.03, h: l, r: 0.24, laut: 0.24 });
      });
    },
```

## `klang.js`, PEGEL

```js
"fah-schnalz": 0.6, 
"fah-griff": -5, 
"fah-ahh": 8.6, 
"fah-riss": 1.5, 
"fah-dohle": 8.1, 
"fah-treichel": -0.3, 
"fah-hopp": 0.6, 
"fah-boden": -1.8, 
"fah-ruf": -9.4,
```

## `klang.js`, PEGEL_SCHLEIFE

```js
"a-fah-seide": 3.4, 
"a-fah-alphorn": -18.1,
```

## `klang.js`, SCHLEIFE

```js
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
```

## Noch an ihrem Ort

In `highscore.js` (Titel und Einheit) und in `firestore.rules` (`miniSpiele`) steht `flagThrow` weiterhin.
