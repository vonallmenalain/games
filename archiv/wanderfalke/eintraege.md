# Wanderfalke: die Einträge von früher

Was in den gemeinsamen Dateien über dieses Spiel stand. Zum Zurückholen kommt jedes Stück wieder an seinen Ort (`archiv/README.md`).

## `scripts/seiten-bauen.mjs`, SPIELE

```js
  {
    seite: "wanderfalke", spiel: "falconDive", page: "wanderfalke", js: "wanderfalke.js",
    titel: "Wanderfalke", buehne: { id: "wfk-stage", klasse: "cm-stage wfk-stage" },
    text: "Flügel anlegen und stürzen, im letzten Augenblick abfangen – ein Wanderfalke fliegt durch ein Alpental, der See glänzt, unter ihm ziehen die Tauben. Halten lässt ihn fallen, bis gegen 390 km/h, loslassen öffnet die Flügel, und der Schwung trägt ihn wieder hinauf. Nur im Sturz und schnell genug schlägt er seine Beute; sie gibt ihm Kraft, und je schneller, desto mehr Punkte. Dazwischen Felsbögen, Seilbahnen, ein Steinadler, Heissluftballone, ein Nebelmeer mit dem nächsten Tal darunter und ein Gewitter in der Nacht.",
    baut: "das Alpental mit See, Dörfern und Bergen, den Wanderfalken Feder für Feder, die Vögel und was ihm im Weg steht",
  },
```

## `mini-games.js`, SPIELE

```js
    { id: "falconDive", seite: "wanderfalke", page: "wanderfalke" },
```

## `mini-games.js`, SEIT

```js
    falconDive: "2026-12-22",
```

## `mini-games.js`, TIERS_VORGABE

```js
    // Wanderfalke: Neu (Dezember 2026), noch nicht eingestuft
    falconDive: 9,
```

## `mini-games.js`, ANSEHBAR

```js
    // Wanderfalke: a wie weit im Tal, b wie hoch, c wohin er lenkt (Viertelmeter mal 16), 1/2/4 je Schritt
    // gehalten, 8 am Ende
    falconDive: { fassung: "w1", eingabe: "c" },
```

## `klang.js`, PLAETZE

```js
    // Wanderfalke: der Fahrtwind vom Hauch bis zum Brüllen und das Gewitter als
    // Kulisse; Flügel anlegen und öffnen, der Schlag (steigt mit der Serie),
    // sein Ruf, der Steinadler, Beute, die ausweicht, Gischt, Gras, das Seil,
    // der Aufwind, die Böe, Kuhglocken von unten, Donner, Aufprall, Wasser.
    "wanderfalke.wind": { s: "a-wfk-wind", schleife: true },
    "wanderfalke.gewitter": { s: "a-regen", schleife: true },
    "wanderfalke.anlegen": { s: "woosh-kurz" },
    "wanderfalke.oeffnen": { s: "wfk-oeffnen" },
    "wanderfalke.schlag": { s: "wfk-schlag" },
    "wanderfalke.schrei": { s: "wfk-schrei" },
    "wanderfalke.adler": { s: "wfk-adler" },
    "wanderfalke.flattern": { s: "flatter" },
    "wanderfalke.wasser": { s: "wfk-gischt" },
    "wanderfalke.wiese": { s: "wfk-gras" },
    "wanderfalke.seil": { s: "wfk-seil" },
    "wanderfalke.auftrieb": { s: "wfk-auftrieb" },
    "wanderfalke.boee": { s: "boee" },
    "wanderfalke.glocken": { s: "wfk-glocken" },
    "wanderfalke.donner": { s: "donner" },
    "wanderfalke.aufprall": { s: "whomp" },
    "wanderfalke.platsch": { d: "platsch" },
```

## `klang.js`, BEREICH

```js
    falconDive: "wanderfalke",
```

## `klang.js`, SYNTH

```js
    // Wanderfalke: Er schlägt im Sturz – ein dumpfer Stoss mit der geballten
    // Kralle, darüber ein kurzer Klatsch, dann stiebt die Federwolke.
    // hoehe steigt mit der Serie.
    "wfk-schlag": (t, o) => {
      const h = Math.max(0.6, Math.min(1.6, Number(o?.hoehe) || 1));
      ton(168 * h, t, { f2: 52 * h, gleit: 0.09, a: 0.002, r: 0.17, laut: 0.6 });
      ton(330 * h, t, { typ: "triangle", f2: 150 * h, gleit: 0.05, a: 0.002, r: 0.06, laut: 0.2 });
      rausch(t, { dauer: 0.05, f: 1500 * h, q: 0.9, a: 0.002, r: 0.045, laut: 0.42 });
      rausch(t + 0.03, { dauer: 0.42, f: 3800, f2: 1500, q: 0.7, a: 0.02, r: 0.36, laut: 0.13 });
      for (let i = 0; i < 4; i += 1) rausch(t + 0.09 + i * 0.055, { dauer: 0.04, f: 1900 - i * 190, q: 1.2, a: 0.008, r: 0.028, laut: 0.09 - i * 0.015 });
    },
    // Der Ruf des Wanderfalken: ein rauhes, schnelles «kek-kek-kek-kek».
    "wfk-schrei": (t, o) => {
      const h = Math.max(0.7, Math.min(1.5, Number(o?.hoehe) || 1));
      for (let i = 0; i < 6; i += 1) {
        const s = t + i * 0.112 + (i % 2) * 0.006, l = 0.16 * (i === 0 ? 0.6 : 1 - i * 0.09);
        ton((1650 + 60 * i) * h, s, { typ: "sawtooth", f2: 1230 * h, gleit: 0.07, a: 0.007, h: 0.028, r: 0.035, laut: l, tief: 4300, vib: 60 });
        rausch(s, { dauer: 0.065, f: 2700 * h, q: 2.4, a: 0.006, r: 0.04, laut: l * 0.7 });
      }
    },
    // Er öffnet die Flügel: Der Wind fasst hinein, ein tiefes «Wupp», und die
    // Schwingen flattern kurz. hoehe unter 1: schneller, schwerer.
    "wfk-oeffnen": (t, o) => {
      const h = Math.max(0.6, Math.min(1.4, Number(o?.hoehe) || 1));
      ton(98 * h, t, { f2: 58 * h, gleit: 0.14, a: 0.012, r: 0.2, laut: 0.34 });
      rausch(t, { dauer: 0.34, typ: "lowpass", f: 1500 * h, f2: 330 * h, a: 0.02, r: 0.28, laut: 0.4 });
      for (let i = 0; i < 5; i += 1) rausch(t + 0.05 + i * 0.038, { dauer: 0.032, f: 900 * h + i * 70, q: 1.1, a: 0.006, r: 0.022, laut: 0.16 - i * 0.025 });
    },
    // Der Steinadler von oben: ein heller, gezogener Schrei, zweimal, der
    // zweite tiefer – unverwechselbar anders als der Falke.
    "wfk-adler": (t) => [[0, 2500, 0.42, 0.3], [0.5, 2250, 0.36, 0.24]].forEach(([d, f, l, v]) => {
      ton(f * 0.8, t + d, { typ: "sawtooth", f2: f, gleit: 0.07, a: 0.02, h: 0.05, r: 0.06, laut: v * 0.5, tief: 5200 });
      ton(f, t + d + 0.07, { typ: "sawtooth", f2: f * 0.62, gleit: l, a: 0.02, h: l * 0.45, r: l * 0.5, laut: v * 0.55, tief: 4600, vib: 17 });
      rausch(t + d + 0.05, { dauer: l, f: f * 1.3, f2: f * 0.9, q: 3, a: 0.03, r: l * 0.5, laut: v * 0.45 });
    }),
    // Kuhglocken tief unten auf der Alp: zwei, drei Schläge, blechern und
    // weit weg. hoehe: jede Kuh hat ihre Glocke.
    "wfk-glocken": (t, o) => {
      const h = Math.max(0.6, Math.min(1.6, Number(o?.hoehe) || 1)), n = 2 + Math.floor(Math.random() * 2);
      for (let i = 0; i < n; i += 1) {
        const s = t + i * (0.24 + Math.random() * 0.13), f = 610 * h * (i % 2 ? 1 : 1.012), l = i ? 0.6 + Math.random() * 0.3 : 1;
        [[1, 0.13, 0.5], [1.49, 0.1, 0.36], [2.13, 0.06, 0.24], [2.94, 0.045, 0.16], [4.2, 0.02, 0.08]].forEach(([k, a, r]) => ton(f * k, s, { a: 0.003, r, laut: a * l }));
        rausch(s, { dauer: 0.022, f: 2600 * h, q: 2, a: 0.002, r: 0.018, laut: 0.08 * l });
      }
    },
    // Knapp über dem See: Das Wasser reisst auf und sprüht.
    "wfk-gischt": (t) => {
      rausch(t, { dauer: 0.5, f: 2300, f2: 5200, q: 0.6, a: 0.03, r: 0.4, laut: 0.34 });
      rausch(t, { dauer: 0.22, typ: "lowpass", f: 800, f2: 300, a: 0.01, r: 0.18, laut: 0.22 });
      for (let i = 0; i < 7; i += 1) { const s = t + 0.1 + Math.random() * 0.42; ton(900 + Math.random() * 1500, s, { f2: 1900 + Math.random() * 1400, gleit: 0.03, a: 0.002, r: 0.035, laut: 0.05 }); }
    },
    // Knapp über der Wiese: Die Halme legen sich.
    "wfk-gras": (t) => {
      rausch(t, { dauer: 0.42, f: 3200, f2: 1900, q: 0.8, a: 0.05, r: 0.32, laut: 0.26 });
      for (let i = 0; i < 8; i += 1) rausch(t + i * 0.036 + Math.random() * 0.012, { dauer: 0.022, f: 4200 + Math.random() * 2400, q: 1.6, a: 0.003, r: 0.016, laut: 0.14 });
    },
    // Dicht am Seil der Luftseilbahn vorbei: Es singt, tief und stählern.
    "wfk-seil": (t, o) => {
      const h = Number(o?.hoehe) || 1;
      [[74, 0.2, 0.9], [148.7, 0.13, 0.7], [223.5, 0.07, 0.5], [371, 0.04, 0.35]].forEach(([f, l, r]) => ton(f * h, t, { typ: "sawtooth", a: 0.006, r, laut: l, tief: 900, vib: 7 }));
      rausch(t, { dauer: 0.24, f: 2600 * h, f2: 900 * h, q: 1.6, a: 0.05, r: 0.17, laut: 0.2 });
    },
    // Der Aufwind greift unter die Flügel: warme Luft, die steigt.
    "wfk-auftrieb": (t, o) => {
      const h = Math.max(0.7, Math.min(1.5, Number(o?.hoehe) || 1));
      rausch(t, { dauer: 1.1, f: 260 * h, f2: 1150 * h, q: 1.3, a: 0.3, r: 0.6, laut: 0.4 });
      rausch(t + 0.1, { dauer: 1, f: 620 * h, f2: 2300 * h, q: 2.2, a: 0.35, r: 0.5, laut: 0.12 });
      for (let i = 0; i < 6; i += 1) rausch(t + 0.15 + i * 0.12, { dauer: 0.03, f: 3400 + 260 * i, q: 1.5, a: 0.004, r: 0.02, laut: 0.045 });
    },
```

## `klang.js`, PEGEL

```js
"wfk-schlag": -2.8, 
"wfk-schrei": 6.5, 
"wfk-oeffnen": -0.9, 
"wfk-adler": 3.7, 
"wfk-glocken": 6, 
"wfk-gischt": 4.6, 
"wfk-gras": 7.2, 
"wfk-seil": 5.7, 
"wfk-auftrieb": 11.4,
```

## `klang.js`, PEGEL_SCHLEIFE

```js
    "a-wfk-wind": -3,
```

## `klang.js`, SCHLEIFE

```js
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
```

## Noch an ihrem Ort

In `highscore.js` (Titel und Einheit) und in `firestore.rules` (`miniSpiele`) steht `falconDive` weiterhin.
