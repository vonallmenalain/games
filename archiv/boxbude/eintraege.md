# Boxbude: die Einträge von früher

Was in den gemeinsamen Dateien über dieses Spiel stand. Zum Zurückholen kommt jedes Stück wieder an seinen Ort (`archiv/README.md`).

## `scripts/seiten-bauen.mjs`, SPIELE

```js
  {
    seite: "boxbude", spiel: "boxingBooth", page: "boxbude", js: "boxbude.js",
    titel: "Boxbude", buehne: { id: "box-stage", klasse: "cm-stage box-stage" },
    text: "Boxbude: Jahrmarkt um 1900, sieben Gegner, zwei Fäuste – du stehst im Ring und schaust aus den eigenen Augen. Holt der Gegner aus, wische weg von der leuchtenden Faust (nach unten: ducken); geht sein Schlag ins Leere, steht er offen, und du tippst links und rechts zu. Der Bäckermeister, der Matrose, der Turnlehrer, der Kraftmensch, das Känguru, der Baron und der Box-Automat verraten sich alle anders. Wer drauflosschlägt, trifft nur die Deckung; nach drei Treffern gehst du k. o.",
    baut: "boxbude.js",
  },
```

## `mini-games.js`, SPIELE

```js
    { id: "boxingBooth", seite: "boxbude", page: "boxbude" },
```

## `mini-games.js`, SEIT

```js
    boxingBooth: "2026-12-22",
```

## `mini-games.js`, TIERS_VORGABE

```js
    // Boxbude: Ausweichen und kontern aus den eigenen Augen, sieben Gegner mit eigener Schwäche, gemalt wie ein
    // Plakat um 1900 (Wischen und Tippen, Pfeile und A/D).
    boxingBooth: 9,
```

## `mini-games.js`, ANSEHBAR

```js
    // Boxbude: c hält je Probe die Eingaben der drei Schritte (1, 2 Schlag, 3, 4 weichen, 5 ducken, 6 bis
    // 8 dasselbe aus einem Tipp heraus; je Schritt eine Stelle zur Basis 9, +729 am Ende); aus Saat und
    // Eingaben entsteht der Kampf neu. a zählt nur mit, b ist der wievielte Gegner.
    boxingBooth: { fassung: "b1", eingabe: "c" },
```

## `klang.js`, PLAETZE

```js
    // Boxbude: Drehorgel, Leder auf Backe, Bauch und Kinn, Luftzug, Gong, und
    // jeder Gegner mit seinem Laut.
    "boxbude.orgel": { s: "a-box-orgel", schleife: true },
    "boxbude.gong": { s: "box-gong" },
    "boxbude.luft": { s: "swisch" },
    "boxbude.hepp": { s: "box-hepp" },
    "boxbude.eigen": { s: "box-eigen" },
    "boxbude.backe": { s: "box-backe" },
    "boxbude.bauch": { s: "box-bauch" },
    "boxbude.deckung": { s: "box-deckung" },
    "boxbude.wumms": { s: "box-wumms" },
    "boxbude.jubel": { d: "turmspringen-publikum" },
    "boxbude.plakat": { s: "flatter" },
```

## `klang.js`, BEREICH

```js
    boxingBooth: "boxbude",
```

## `klang.js`, SYNTH

```js
    // Leder auf Backe: ein heller, kurzer Klatsch, darunter gibt die Backe
    // nach. o.fest ist der Kinnhaken: tiefer im Körper, und die Sterne klingeln.
    "box-backe": (t, o) => {
      const h = Number(o?.hoehe) || 1, fest = Boolean(o?.fest);
      rausch(t, { dauer: 0.05, f: 2900 * h, q: 0.8, a: 0.001, r: 0.045, laut: 0.4 });
      rausch(t, { dauer: 0.13, f: 1250 * h, f2: 480 * h, q: 1.1, a: 0.001, r: 0.12, laut: 0.75 });
      ton(330 * h, t, { f2: 150 * h, gleit: 0.07, r: 0.16, laut: 0.42 });
      if (fest) { ton(150, t, { f2: 52, gleit: 0.16, r: 0.26, laut: 0.6 }); [1568, 2093, 2637].forEach((f, i) => ton(f, t + 0.07 + i * 0.05, { r: 0.32, laut: 0.055 })); }
    },
    // In den Bauch: dumpf, satt, und die Wampe schwingt einen Moment nach.
    "box-bauch": (t, o) => {
      const h = Number(o?.hoehe) || 1;
      ton(165 * h, t, { f2: 62 * h, gleit: 0.1, r: 0.24, laut: 0.6 });
      rausch(t, { dauer: 0.08, typ: "lowpass", f: 620 * h, a: 0.002, r: 0.07, laut: 0.45 });
      ton(92 * h, t + 0.09, { f2: 70 * h, gleit: 0.12, r: 0.16, laut: 0.2, vib: 13 });
    },
    // Leder auf Leder: kurz, trocken, ohne Nachklang – hier ist zu.
    "box-deckung": (t, o) => {
      const h = Number(o?.hoehe) || 1;
      rausch(t, { dauer: 0.045, f: 420 * h, q: 1.6, a: 0.001, r: 0.038, laut: 0.7 });
      ton(240 * h, t, { typ: "triangle", f2: 170 * h, gleit: 0.03, r: 0.055, laut: 0.4 });
    },
    // Er trifft dich: ein tiefer Schlag im Schädel, die Zähne klappern, das
    // Ohr pfeift.
    "box-wumms": (t, o) => {
      const h = Number(o?.hoehe) || 1;
      ton(118 * h, t, { f2: 38 * h, gleit: 0.2, r: 0.4, laut: 0.75 });
      rausch(t, { dauer: 0.12, typ: "lowpass", f: 1500, f2: 260, a: 0.001, r: 0.1, laut: 0.55 });
      for (let i = 0; i < 9; i += 1) rausch(t + 0.17 + i * 0.043, { dauer: 0.014, f: 2500 + (i % 2) * 700, q: 5, a: 0.001, r: 0.012, laut: 0.34 - i * 0.026 });
      ton(2960, t + 0.05, { a: 0.05, r: 0.75, laut: 0.03 });
    },
    // Der Ruf, bevor er schlägt: bei jedem eine andere Stimme (o.wer). hoehe
    // sagt die Seite – tief von links, hell von rechts –, und beim Rundschlag
    // (o.typ 0) sackt der Ton nach unten weg: runter mit dir.
    "box-hepp": (t, o) => {
      const h = Number(o?.hoehe) || 1, wer = o?.wer || "b", unten = o?.typ === 0;
      const ruf = (f, a, b, lang, stark = 1, hin = 1.12) => {
        for (const [x, l] of [[a, 1], [b, 0.55]]) {
          const fl = filter("bandpass", x * (0.8 + 0.2 * h), 5), g = verst(l); fl.connect(g).connect(bus);
          ton(f, t, { typ: "sawtooth", f2: f * (unten ? 0.5 : hin), gleit: lang, a: 0.012, h: lang * 0.45, r: lang * 0.55, laut: 0.8 * stark, ziel: fl });
        }
        rausch(t, { dauer: 0.05, f: b, q: 1, a: 0.004, r: 0.04, laut: 0.12 });
      };
      if (wer === "m") ruf(128 * h, 760, 1180, 0.24, 1, 1.3);
      else if (wer === "k") ruf(84 * h, 420, 820, 0.32, 1.25, 0.86);
      else if (wer === "f") ruf(205 * h, 520, 1900, 0.17, 1, 0.9);
      else if (wer === "h") { ton(430 * h, t, { typ: "triangle", f2: 860 * h, gleit: 0.12, a: 0.006, r: 0.18, laut: 0.4, vib: 21 }); ton(860 * h, t, { f2: 1500 * h, gleit: 0.12, r: 0.12, laut: 0.12 }); }
      else if (wer === "t") { for (let i = 0; i < 6; i += 1) ton((2050 + (i % 2) * 190) * (0.72 + 0.28 * h), t + i * 0.032, { a: 0.004, r: 0.036, laut: 0.24 }); rausch(t, { dauer: 0.2, f: 2300 * h, q: 6, r: 0.06, laut: 0.12 }); }
      else if (wer === "a") { for (const v of [1, 1.26]) ton(520 * v * h, t, { typ: "square", f2: 520 * v * h * (unten ? 0.5 : 1.03), gleit: 0.16, a: 0.008, h: 0.07, r: 0.1, laut: 0.12, tief: 2400 }); rausch(t, { dauer: 0.16, typ: "highpass", f: 3000, r: 0.1, laut: 0.13 }); }
      else ruf(152 * h, 480, 900, 0.22);
    },
    // Womit sich jeder verrät, lange bevor er schlägt: Hand an der Schürze,
    // Windmühle, Räuspern des Turnlehrers, tiefes Luftholen, Hüpfer, das
    // Monokel, das Zahnrad.
    "box-eigen": (t, o) => {
      const h = Number(o?.hoehe) || 1, wer = o?.wer || "b";
      if (wer === "m") { for (const d of [0, 0.22]) rausch(t + d, { dauer: 0.2, f: 420 * h, f2: 1100 * h, q: 1.6, a: 0.09, r: 0.1, laut: 0.4 }); }
      else if (wer === "t") { ton(300 * h, t, { typ: "triangle", f2: 420 * h, gleit: 0.05, r: 0.07, laut: 0.24 }); rausch(t, { dauer: 0.05, f: 900, q: 2, r: 0.04, laut: 0.16 }); }
      else if (wer === "k") rausch(t, { dauer: 0.52, f: 380, f2: 1500, q: 1.4, a: 0.4, r: 0.08, laut: 0.55 });
      else if (wer === "h") { ton(120 * h, t, { f2: 250 * h, gleit: 0.14, r: 0.18, laut: 0.42, vib: 26 }); rausch(t, { dauer: 0.05, typ: "lowpass", f: 380, r: 0.04, laut: 0.3 }); }
      else if (wer === "f") { ton(1760 * h, t, { r: 0.3, laut: 0.16 }); ton(2793 * h, t, { r: 0.2, laut: 0.07 }); }
      else if (wer === "a") { for (let i = 0; i < 2; i += 1) { rausch(t + i * 0.06, { dauer: 0.025, f: 1900 * h, q: 4, a: 0.001, r: 0.02, laut: 0.4 }); ton(640 * h * (1 + i * 0.12), t + i * 0.06, { typ: "square", r: 0.06, laut: 0.08, tief: 2600 }); } }
      else for (let i = 0; i < 4; i += 1) rausch(t + i * 0.13, { dauer: 0.11, f: (i % 2 ? 1500 : 1100) * h, q: 1.1, a: 0.03, r: 0.06, laut: 0.3 });
    },
    // Der Gong am Ring: ein Schlag auf dickes Messing, der lange nachsummt.
    "box-gong": (t) => {
      rausch(t, { dauer: 0.03, f: 2400, q: 1, a: 0.001, r: 0.026, laut: 0.2 });
      [[587, 0.3, 1.3], [883, 0.16, 0.9], [1409, 0.12, 0.7], [2210, 0.07, 0.4], [591, 0.18, 1.2]].forEach(([f, l, r]) => ton(f, t, { a: 0.002, r, laut: l }));
    },
```

## `klang.js`, PEGEL

```js
"box-backe": -4.1, 
"box-bauch": -4.3, 
"box-deckung": -1.4, 
"box-wumms": -7.5, 
"box-hepp": -0.6, 
"box-eigen": 9.5, 
"box-gong": -3.4,
```

## `klang.js`, PEGEL_SCHLEIFE

```js
    "a-box-orgel": -5.2,
```

## `klang.js`, SCHLEIFE

```js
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
```

## Noch an ihrem Ort

In `highscore.js` (Titel und Einheit) und in `firestore.rules` (`miniSpiele`) steht `boxingBooth` weiterhin.
