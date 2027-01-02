# Geisselchlöpfer: die Einträge von früher

Was in den gemeinsamen Dateien über dieses Spiel stand. Zum Zurückholen kommt jedes Stück wieder an seinen Ort (`archiv/README.md`).

## `scripts/seiten-bauen.mjs`, SPIELE

```js
  {
    seite: "geisselchloepfer", spiel: "whipCrack", page: "geisselchloepfer", js: "geisselchloepfer.js",
    titel: "Geisselchlöpfer", buehne: { id: "gei-stage", klasse: "cm-stage gei-stage" },
    text: "Geisselchlöpfer: Nur der Knall vertreibt die Wintergeister – Ein verschneiter Dorfplatz in der blauen Stunde, dichter Nebel, drei Laternen und eine Geissel aus Licht. Ausholen, zuschlagen, zurückziehen: Wo die Spitze umschlägt, knallt es, der Nebel reisst auf und die Geister lösen sich. Mehrere mit einem Knall geben mehr Punkte. Holzmasken brauchen zwei Knalle, Kinder mit Räbeliechtli darf keiner treffen, der Westwind drückt die Schnur ab, und der Wilde Mann trägt drei Glocken. Geht die letzte Laterne aus, ist die Nacht verloren.",
    baut: "geisselchloepfer.js",
  },
```

## `mini-games.js`, SPIELE

```js
    { id: "whipCrack", seite: "geisselchloepfer", page: "geisselchloepfer" },
```

## `mini-games.js`, SEIT

```js
    whipCrack: "2026-12-22",
```

## `mini-games.js`, TIERS_VORGABE

```js
    // Geisselchlöpfer: Mit dem Finger eine gerechnete Peitsche schwingen; nur wo die Spitze umschlägt, knallt es und
    // lösen sich Geister auf. Drei Laternen hüten, Nebel in WebGL.
    whipCrack: 9,
```

## `mini-games.js`, ANSEHBAR

```js
    // Geisselchlöpfer: a und b, wo die Hand ist (1/60 Einheit), c der Knall in diesen drei Schritten (Ort,
    // Tempo, Schritt; + 4 am Ende); aus Saat und Knallen entsteht der Lauf neu, die Schnur wird aus der
    // Hand nachgezeichnet.
    whipCrack: { fassung: "g1", eingabe: "c" },
```

## `klang.js`, PLAETZE

```js
    // Geisselchlöpfer: der Knall mit dem Echo der Hauswände, das Zischen der
    // Schnur davor, Geister, die verwehen, die Treicheln des Wilden Manns –
    // alles selbst gebaut.
    "geisselchloepfer.nacht": { s: "a-gei-nacht", schleife: true },
    "geisselchloepfer.mann": { s: "a-gei-mann", schleife: true },
    "geisselchloepfer.knall": { s: "gei-knall" },
    "geisselchloepfer.doppel": { s: "gei-doppel" },
    "geisselchloepfer.zisch": { s: "gei-zisch" },
    "geisselchloepfer.geist": { s: "gei-geist" },
    "geisselchloepfer.maske": { s: "gei-maske" },
    "geisselchloepfer.schnell": { s: "gei-pfiff" },
    "geisselchloepfer.blasen": { s: "gei-blasen" },
    "geisselchloepfer.aus": { s: "gei-aus" },
    "geisselchloepfer.glocke": { s: "gei-treichel" },
    "geisselchloepfer.stampft": { s: "gei-stampf" },
    "geisselchloepfer.kinder": { s: "gei-kinder" },
    "geisselchloepfer.schreck": { s: "gei-schreck" },
    "geisselchloepfer.hund": { s: "wuff" },
    "geisselchloepfer.vertrieben": { s: "gei-vertrieben" },
    "geisselchloepfer.ende": { s: "gei-ende" },
```

## `klang.js`, BEREICH

```js
    whipCrack: "geisselchloepfer",
```

## `klang.js`, SYNTH

```js
    // Geisselchlöpfer: der Knall. Die Spitze ist schneller als der Schall – ein
    // Schlag von einer Tausendstelsekunde, trocken und scharf, darunter ein
    // kurzer Stoss Luft; dann kommt er von den Hauswänden zurück, jedes Mal
    // anders weit. hoehe: wie schnell die Spitze war (heller, härter).
    "gei-knall": (t, o) => {
      const h = Math.max(0.6, Math.min(1.5, Number(o?.hoehe) || 1));
      rausch(t, { dauer: 0.006, typ: "highpass", f: 1500 * h, a: 0.0003, r: 0.005, laut: 1.5 });
      rausch(t, { dauer: 0.03, f: 2900 * h, q: 0.6, a: 0.0004, r: 0.028, laut: 1.1 });
      ton(1700 * h, t, { typ: "triangle", f2: 260, gleit: 0.012, a: 0.0004, r: 0.02, laut: 0.7 });
      ton(190, t, { f2: 62, gleit: 0.05, a: 0.0006, r: 0.09, laut: 0.4 });
      const w = 0.075 + Math.random() * 0.035;
      [[1, 0.85, 2300], [1.9 + Math.random() * 0.3, 0.6, 1700], [3.1 + Math.random() * 0.5, 0.42, 1200], [4.7 + Math.random() * 0.9, 0.26, 850]].forEach(([m, l, f], i) => {
        rausch(t + w * m, { dauer: 0.03 + 0.03 * i, f: f * h, q: 0.8, a: 0.001 + 0.003 * i, r: 0.028 + 0.028 * i, laut: l });
        rausch(t + w * m + 0.013 + Math.random() * 0.01, { dauer: 0.03 + 0.03 * i, f: f * 0.8, q: 0.7, a: 0.002, r: 0.028 + 0.028 * i, laut: l * 0.5 });
      });
      rausch(t + 0.03, { dauer: 0.8, typ: "lowpass", f: 1300, f2: 420, a: 0.02, r: 0.7, laut: 0.11 });
    },
    // Geisselchlöpfer: der grosse Knall danach – er rollt über das ganze Tal
    // und kommt von den Felsen zurück.
    "gei-doppel": (t) => {
      rausch(t, { dauer: 0.09, f: 1500, q: 0.5, a: 0.0005, r: 0.085, laut: 0.9 });
      ton(120, t, { f2: 34, gleit: 0.22, a: 0.001, r: 0.5, laut: 0.8 });
      rausch(t, { dauer: 0.5, typ: "lowpass", f: 900, f2: 160, a: 0.002, r: 0.45, laut: 0.55 });
      [0.24, 0.43, 0.7, 1.02].forEach((z, i) => { rausch(t + z, { dauer: 0.3, typ: "lowpass", f: 1500 - 300 * i, f2: 260, a: 0.006, r: 0.27, laut: 0.3 - 0.06 * i }); ton(85 - 9 * i, t + z, { f2: 38, gleit: 0.16, a: 0.004, r: 0.24, laut: 0.24 - 0.05 * i }); });
    },
    // Geisselchlöpfer: Die Schnur zischt durch die Luft, bevor es knallt –
    // steigt, wird schmal und reisst ab. hoehe: wie schnell die Hand zieht.
    "gei-zisch": (t, o) => {
      const h = Math.max(0.6, Math.min(1.6, Number(o?.hoehe) || 1));
      rausch(t, { dauer: 0.17, f: 620 * h, f2: 4300 * h, q: 1.7, a: 0.05, r: 0.05, laut: 0.55 });
      rausch(t + 0.02, { dauer: 0.13, typ: "highpass", f: 3000 * h, a: 0.06, r: 0.03, laut: 0.08 });
      rausch(t, { dauer: 0.16, f: 240 * h, f2: 760 * h, q: 1.2, a: 0.04, r: 0.08, laut: 0.3 });
    },
    // Geisselchlöpfer: Ein Geist löst sich auf – ein Seufzer, der in die Höhe
    // verweht, mit zwei hohlen Tönen darin. hoehe steigt mit jedem Geist.
    "gei-geist": (t, o) => {
      const h = Math.max(0.6, Math.min(2, Number(o?.hoehe) || 1));
      ton(392 * h, t, { f2: 784 * h, gleit: 0.3, a: 0.02, h: 0.05, r: 0.3, laut: 0.2, vib: 8 });
      ton(588 * h, t + 0.02, { f2: 1170 * h, gleit: 0.32, a: 0.03, h: 0.03, r: 0.28, laut: 0.09, vib: 6.5 });
      rausch(t, { dauer: 0.42, f: 900 * h, f2: 3600 * h, q: 2.2, a: 0.03, r: 0.34, laut: 0.24 });
    },
    // Geisselchlöpfer: Die Holzmaske birst – ein Riss im trockenen Holz, dann
    // fallen die Späne.
    "gei-maske": (t, o) => {
      const h = Number(o?.hoehe) || 1;
      rausch(t, { dauer: 0.03, f: 1700 * h, q: 0.9, a: 0.0005, r: 0.028, laut: 0.8 });
      ton(310 * h, t, { typ: "triangle", f2: 150 * h, gleit: 0.05, a: 0.001, r: 0.12, laut: 0.55 }); ton(505 * h, t + 0.004, { f2: 270 * h, gleit: 0.04, a: 0.001, r: 0.07, laut: 0.25 });
      for (let i = 0; i < 7; i += 1) { const z = t + 0.05 + Math.random() * 0.3, f = 500 + Math.random() * 900; ton(f * h, z, { typ: "triangle", f2: f * 0.7, gleit: 0.02, a: 0.001, r: 0.03 + Math.random() * 0.03, laut: 0.16 }); rausch(z, { dauer: 0.012, f: 2400, q: 1.5, a: 0.0005, r: 0.01, laut: 0.12 }); }
    },
    // Geisselchlöpfer: Der Schnelle kündigt sich an – ein Pfeifen aus dem
    // Nebel, das näher kommt und kippt, kurz bevor er losfährt.
    "gei-pfiff": (t, o) => {
      const h = Number(o?.hoehe) || 1;
      ton(880 * h, t, { f2: 1480 * h, gleit: 1.0, a: 0.12, h: 0.78, r: 0.16, laut: 0.16, vib: 11 });
      ton(1330 * h, t + 0.1, { f2: 2230 * h, gleit: 0.95, a: 0.2, h: 0.6, r: 0.14, laut: 0.06, vib: 13 });
      rausch(t, { dauer: 1.15, f: 1200 * h, f2: 2600 * h, q: 7, a: 0.3, r: 0.2, laut: 0.3 });
    },
    // Geisselchlöpfer: Einer ist da und bläst – zweimal, das zweite Mal fester.
    "gei-blasen": (t) => {
      rausch(t, { dauer: 0.3, f: 520, f2: 900, q: 1.1, a: 0.07, r: 0.17, laut: 0.4 });
      rausch(t + 0.34, { dauer: 0.42, f: 560, f2: 1350, q: 1.0, a: 0.1, r: 0.2, laut: 0.6 });
      rausch(t + 0.36, { dauer: 0.36, typ: "highpass", f: 3200, a: 0.12, r: 0.18, laut: 0.06 });
    },
    // Geisselchlöpfer: Eine Laterne geht aus – die Flamme flattert, erstickt,
    // und ein tiefer Ton sackt weg.
    "gei-aus": (t) => {
      for (let i = 0; i < 4; i += 1) rausch(t + i * 0.045, { dauer: 0.05, typ: "lowpass", f: 900 - 150 * i, a: 0.004, r: 0.04, laut: 0.5 - 0.09 * i });
      rausch(t + 0.17, { dauer: 0.7, typ: "highpass", f: 4200, a: 0.01, r: 0.62, laut: 0.05 });
      ton(233, t + 0.06, { f2: 110, gleit: 0.5, a: 0.01, h: 0.1, r: 0.6, laut: 0.35 }); ton(277, t + 0.06, { f2: 130, gleit: 0.5, a: 0.01, h: 0.1, r: 0.5, laut: 0.16 });
      ton(70, t + 0.05, { f2: 40, gleit: 0.3, a: 0.004, r: 0.45, laut: 0.45 });
    },
    // Geisselchlöpfer: Eine der drei Treicheln des Wilden Manns – gehämmertes
    // Blech, schräg und breit. hoehe: welche.
    "gei-treichel": (t, o) => {
      const h = Number(o?.hoehe) || 1;
      rausch(t, { dauer: 0.02, f: 1900 * h, q: 0.8, a: 0.0005, r: 0.018, laut: 0.4 });
      [[196, 0.3, 1.3], [287, 0.2, 1.0], [431, 0.22, 0.8], [622, 0.13, 0.55], [877, 0.1, 0.4], [1290, 0.06, 0.25]].forEach(([f, l, r]) => { ton(f * h, t, { a: 0.001, r, laut: l }); ton(f * h * 1.011, t, { a: 0.001, r: r * 0.7, laut: l * 0.5 }); });
      ton(196 * h, t + 0.27, { a: 0.001, r: 0.8, laut: 0.1 }); ton(431 * h, t + 0.27, { a: 0.001, r: 0.4, laut: 0.08 });
    },
    // Geisselchlöpfer: Der Wilde Mann stampft auf – der gefrorene Boden bebt,
    // alle Schellen klirren.
    "gei-stampf": (t, o) => {
      const h = Number(o?.hoehe) || 1;
      ton(88 * h, t, { f2: 30, gleit: 0.18, a: 0.002, r: 0.42, laut: 0.9 }); rausch(t, { dauer: 0.26, typ: "lowpass", f: 420, f2: 120, a: 0.002, r: 0.24, laut: 0.7 });
      for (let i = 0; i < 6; i += 1) { const z = t + 0.03 + Math.random() * 0.22, f = (320 + Math.random() * 700) * h; ton(f, z, { a: 0.001, r: 0.18, laut: 0.07 }); ton(f * 1.47, z, { a: 0.001, r: 0.1, laut: 0.04 }); }
    },
    // Geisselchlöpfer: Kinder mit Räbeliechtli – ein Glöcklein und eine kleine
    // Melodie, wie gesummt.
    "gei-kinder": (t, o) => {
      const h = Number(o?.hoehe) || 1;
      [[76, 0], [74, 0.19], [72, 0.38], [74, 0.57], [76, 0.76], [79, 0.95]].forEach(([n, z]) => { const f = note(n) * h; ton(f, t + z, { typ: "triangle", a: 0.025, h: 0.07, r: 0.13, laut: 0.18, vib: 5 }); ton(f * 2, t + z, { a: 0.002, r: 0.3, laut: 0.06 }); });
    },
    // Geisselchlöpfer: Sie erschrecken – ein Aufschrei, und die Lichter fallen.
    "gei-schreck": (t) => {
      [[1050, 0], [1240, 0.03], [890, 0.05]].forEach(([f, z]) => ton(f, t + z, { typ: "sawtooth", f2: f * 0.55, gleit: 0.4, a: 0.015, h: 0.08, r: 0.28, laut: 0.12, tief: 2600, vib: 9 }));
      rausch(t + 0.02, { dauer: 0.2, f: 2100, q: 1.2, a: 0.01, r: 0.17, laut: 0.22 });
    },
    // Geisselchlöpfer: Der Wilde Mann ist vertrieben – der Nebel fährt auf und
    // eine Laterne findet ihr Licht wieder.
    "gei-vertrieben": (t) => {
      rausch(t, { dauer: 1.1, typ: "lowpass", f: 500, f2: 3800, a: 0.04, r: 0.8, laut: 0.4 }); ton(98, t, { f2: 49, gleit: 0.5, a: 0.004, r: 0.7, laut: 0.45 });
      [[62, 0.1], [69, 0.2], [74, 0.3], [78, 0.4]].forEach(([n, z]) => { ton(note(n), t + z, { a: 0.01, h: 0.1, r: 0.9, laut: 0.13 }); ton(note(n) * 2.01, t + z, { a: 0.004, r: 0.4, laut: 0.05 }); });
    },
    // Geisselchlöpfer: Die letzte Laterne ist aus – alle Masken lachen leise
    // im Dunkeln.
    "gei-ende": (t) => {
      ton(65, t, { f2: 41, gleit: 0.9, a: 0.02, h: 0.4, r: 0.8, laut: 0.45 }); rausch(t, { dauer: 1.3, typ: "lowpass", f: 700, f2: 180, a: 0.1, r: 0.9, laut: 0.25 });
      [0, 0.13, 0.26, 0.41, 0.58].forEach((z, i) => { for (const f of [262, 311, 370]) ton(f * (1 - 0.045 * i), t + 0.12 + z, { typ: "sawtooth", f2: f * (0.82 - 0.045 * i), gleit: 0.08, a: 0.008, r: 0.1, laut: 0.085, tief: 900 }); });
    },
```

## `klang.js`, PEGEL

```js
"gei-knall": -4.5, 
"gei-doppel": -6.6, 
"gei-zisch": 2, 
"gei-geist": -0.3, 
"gei-maske": -0.1, 
"gei-pfiff": -1, 
"gei-blasen": 3.7, 
"gei-aus": -6.8, 
"gei-treichel": -4.4, 
"gei-stampf": -8.7, 
"gei-kinder": 1.5, 
"gei-schreck": 2.8, 
"gei-vertrieben": -2.1, 
"gei-ende": -8.5,
```

## `klang.js`, PEGEL_SCHLEIFE

```js
"a-gei-nacht": 0.9, 
"a-gei-mann": -1.5,
```

## `klang.js`, SCHLEIFE

```js
    // Geisselchlöpfer: die Winternacht auf dem Dorfplatz – weicher Nebelwind,
    // weit weg einzelne Glocken; k: wie stark der Westwind bläst, er heult.
    "a-gei-nacht": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle()), lp = filter("lowpass", 420, 0.5), g = verst(0.2), bp = filter("bandpass", 620, 7), gb = verst(0.02);
      s.connect(lp).connect(g).connect(aus); s.connect(bp).connect(gb).connect(aus);
      let k = 0.3, warte = 2200;
      takt(() => {
        const boe = 0.75 + Math.random() * 0.5;
        glatt(g.gain, (0.16 + 0.3 * k) * boe, 0.7); glatt(lp.frequency, (300 + 700 * k) * boe, 0.8);
        glatt(gb.gain, (0.05 + 0.75 * k) * boe, 0.5); glatt(bp.frequency, (420 + 420 * k) * (0.8 + Math.random() * 0.45), 0.7);
        warte -= 600;
        if (warte <= 0) { warte = 3600 + Math.random() * 5200; const f = [262, 330, 392][Math.floor(Math.random() * 3)]; ton(f, ctx.currentTime + 0.02, { a: 0.004, r: 1.6, laut: 0.028, ziel: aus }); ton(f * 2.4, ctx.currentTime + 0.02, { a: 0.004, r: 0.7, laut: 0.01, ziel: aus }); }
      }, 600);
      return { setze: (w) => { k = w; glatt(gb.gain, 0.05 + 0.75 * k); glatt(g.gain, 0.16 + 0.3 * k); } };
    }),
    // Geisselchlöpfer: Der Wilde Mann steht auf dem Platz – er schnauft, und
    // seine Treicheln schlagen im Schritt; k: wie wenig Zeit noch bleibt.
    "a-gei-mann": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle()), bp = filter("bandpass", 300, 1.4), g = verst(0.02);
      s.connect(bp).connect(g).connect(aus);
      let k = 0.3, n = ctx.currentTime + 0.1, i = 0;
      takt(() => {
        const jetzt = ctx.currentTime;
        if (n < jetzt - 0.3) n = jetzt + 0.03;
        while (n < jetzt + 0.14) {
          const h = [1, 0.84, 1.19, 0.84][i % 4];
          for (const [f, l, r] of [[196, 0.16, 0.5], [287, 0.1, 0.4], [431, 0.1, 0.3], [877, 0.04, 0.14]]) ton(f * h, n, { a: 0.002, r, laut: l, ziel: aus });
          rausch(n, { dauer: 0.02, f: 1700, q: 1, a: 0.001, r: 0.016, laut: 0.07, ziel: aus });
          if (i % 2 === 0) ton(74, n, { f2: 40, gleit: 0.09, a: 0.003, r: 0.2, laut: 0.36, ziel: aus });
          if (i % 4 === 0) { g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0.34, n, 0.16); g.gain.setTargetAtTime(0.03, n + 0.45, 0.2); }
          n += 0.56 - 0.3 * k; i += 1;
        }
      }, 50);
      return { setze: (w) => { k = Math.max(0, Math.min(1, w)); } };
    }),
```

## Noch an ihrem Ort

In `highscore.js` (Titel und Einheit) und in `firestore.rules` (`miniSpiele`) steht `whipCrack` weiterhin.
