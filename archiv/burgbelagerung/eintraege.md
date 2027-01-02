# Burgbelagerung: die Einträge von früher

Was in den gemeinsamen Dateien über dieses Spiel stand. Zum Zurückholen kommt jedes Stück wieder an seinen Ort (`archiv/README.md`).

## `scripts/seiten-bauen.mjs`, SPIELE

```js
  {
    seite: "burgbelagerung", spiel: "castleSiege", page: "burgbelagerung", js: "burgbelagerung.js",
    titel: "Burgbelagerung", buehne: { id: "bur-stage", klasse: "cm-stage bur-stage" },
    text: "Burgbelagerung: Eine mittelalterliche Buchseite wird lebendig – Hasen mit Spiessen, Ritter auf Schnecken und ein Drache aus der Initiale ziehen gegen deine Burg. Halte gedrückt, und der Arm der grossen Schleuder schwingt; lass los, und die Schlinge geht auf: früh steil und nah, spät flach und weit. Trifft ein Stein mehrere, zählt jeder mehr als der vorige. Türme kippst du auf das eigene Heer, Schnecken triffst du nur von oben, Schildkröten nur unten durch. Nach jeder Welle blättert die Seite um.",
    baut: "die gemalten Buchseiten mit Rautenhimmel, Ranken und Initialen, die Burg mit der grossen Schleuder und das Heer aus Hasen, Schnecken und Türmen",
  },
```

## `mini-games.js`, SPIELE

```js
    { id: "castleSiege", seite: "burgbelagerung", page: "burgbelagerung" },
```

## `mini-games.js`, SEIT

```js
    castleSiege: "2026-12-22",
```

## `mini-games.js`, TIERS_VORGABE

```js
    // Burgbelagerung: neu; der Besitzer hat es am 22. Dezember 2026 in Auftrag gegeben. Ein Griff: drücken lässt den
    // Arm schwingen, loslassen wirft; wer die Mauer erreicht, bricht sie, danach entscheidet das Tor.
    castleSiege: 9,
```

## `mini-games.js`, ANSEHBAR

```js
    // Burgbelagerung: Aus der Saat entsteht dasselbe Heer; c hält für je drei Schritte, in welchem
    // gedrückt und losgelassen wurde, und das Ende.
    castleSiege: { fassung: "b1", eingabe: "c" },
```

## `klang.js`, PLAETZE

```js
    // Burgbelagerung: Das Holz ächzt, das Gegengewicht rumpelt, die Schlinge
    // pfeift; Stein klingt auf Erde, Holz und Schale verschieden, Hasen quieken,
    // und die Drehleier dreht eiliger, je näher das Heer kommt.
    "burgbelagerung.leier": { s: "a-bur-leier", schleife: true },
    "burgbelagerung.schwung": { s: "bur-schwung" },
    "burgbelagerung.schlinge": { s: "bur-schlinge" },
    "burgbelagerung.erde": { s: "bur-erde" },
    "burgbelagerung.holz": { s: "bur-holz" },
    "burgbelagerung.panzer": { s: "bur-panzer" },
    "burgbelagerung.hase": { s: "bur-hase" },
    "burgbelagerung.mauer": { s: "bur-mauer" },
    "burgbelagerung.glocke": { s: "bur-glocke" },
    "burgbelagerung.kuh": { s: "bur-kuh" },
    "burgbelagerung.blatt": { s: "bur-blatt" },
    "burgbelagerung.horn": { s: "bur-horn" },
    "burgbelagerung.gefahr": { s: "bur-gefahr" },
    "burgbelagerung.feuer": { s: "bur-feuer" },
```

## `klang.js`, BEREICH

```js
    castleSiege: "burgbelagerung",
```

## `klang.js`, SYNTH

```js
    // Der Wurfarm: Das Holz ächzt (Stoss um Stoss, immer schneller), das
    // Gegengewicht rumpelt. o.hoehe tiefer: Ein ganzer Turm neigt sich.
    "bur-schwung": (t, o = {}) => {
      const h = o.hoehe || 1;
      let s = 0;
      for (let i = 0; i < 13; i += 1) { rausch(t + s, { dauer: 0.03, f: (420 + i * 38) * h, q: 7, a: 0.002, r: 0.026, laut: 1.5 * (0.5 + i / 20) }); s += (0.062 - i * 0.003) / h; }
      ton(150 * h, t, { typ: "sawtooth", f2: 235 * h, gleit: 0.4 / h, a: 0.03, h: 0.2 / h, r: 0.2, laut: 0.07, tief: 900 });
      rausch(t + 0.04, { dauer: 0.5 / h, typ: "lowpass", f: 170, f2: 90, a: 0.1, r: 0.25, laut: 0.75 });
    },
    // Die Schlinge pfeift: erst hell anschwellend, dann der Stein, der davonzieht.
    "bur-schlinge": (t, o = {}) => {
      const h = o.hoehe || 1;
      rausch(t, { dauer: 0.09, f: 900 * h, f2: 3600 * h, q: 3, a: 0.05, r: 0.035, laut: 0.5 });
      rausch(t + 0.05, { dauer: 0.42, f: 3000 * h, f2: 700 * h, q: 2.4, a: 0.02, r: 0.38, laut: 0.4 });
      ton(1500 * h, t + 0.05, { f2: 640 * h, gleit: 0.4, a: 0.03, r: 0.34, laut: 0.035 });
      ton(210, t + 0.02, { typ: "triangle", f2: 95, gleit: 0.08, r: 0.1, laut: 0.3 });
    },
    // Der Stein in der Erde: ein dumpfer Schlag, dann rieselt es.
    "bur-erde": (t, o = {}) => {
      const h = o.hoehe || 1;
      ton(125 * h, t, { f2: 42 * h, gleit: 0.13, r: 0.22, laut: 0.7 });
      rausch(t, { dauer: 0.12, typ: "lowpass", f: 900 * h, f2: 250, a: 0.002, r: 0.1, laut: 0.5 });
      for (let i = 0; i < 6; i += 1) rausch(t + 0.07 + Math.random() * 0.22, { dauer: 0.02, f: 1400 + Math.random() * 1600, q: 3, r: 0.016, laut: 0.09 });
    },
    // Stein auf Holz: es kracht und splittert.
    "bur-holz": (t, o = {}) => {
      const h = o.hoehe || 1;
      ton(260 * h, t, { typ: "triangle", f2: 130 * h, gleit: 0.07, r: 0.13, laut: 0.55 });
      ton(540 * h, t, { f2: 380 * h, gleit: 0.05, r: 0.06, laut: 0.22 });
      rausch(t, { dauer: 0.05, f: 1100 * h, q: 1.6, a: 0.001, r: 0.045, laut: 0.6 });
      for (let i = 0; i < 5; i += 1) rausch(t + 0.03 + i * 0.022 + Math.random() * 0.02, { dauer: 0.018, f: (900 + Math.random() * 1500) * h, q: 6, a: 0.001, r: 0.015, laut: 0.4 - i * 0.05 });
    },
    // Auf der Schale, auf dem Schild: hart und hohl, der Stein springt weg.
    "bur-panzer": (t, o = {}) => {
      const h = o.hoehe || 1;
      for (const [f, r, l] of [[610, 0.16, 0.34], [1010, 0.12, 0.22], [1640, 0.09, 0.15], [2710, 0.05, 0.08]]) ton(f * h, t, { r, laut: l });
      rausch(t, { dauer: 0.025, f: 2400 * h, q: 1.4, a: 0.001, r: 0.022, laut: 0.45 });
      ton(840 * h, t + 0.075, { r: 0.07, laut: 0.1 });
    },
    // Ein getroffener Hase: Er quiekt und fliegt davon.
    "bur-hase": (t, o = {}) => {
      const h = o.hoehe || 1;
      ton(980 * h, t, { typ: "triangle", f2: 2050 * h, gleit: 0.055, a: 0.006, h: 0.03, r: 0.06, laut: 0.3 });
      ton(2050 * h, t + 0.07, { typ: "triangle", f2: 880 * h, gleit: 0.24, a: 0.01, h: 0.05, r: 0.2, laut: 0.24, vib: 26 });
      ton(1960 * h, t, { f2: 4100 * h, gleit: 0.055, a: 0.006, h: 0.03, r: 0.05, laut: 0.06 });
    },
    // Mauerwerk stürzt: Quader um Quader, darunter ein langes Grollen.
    "bur-mauer": (t, o = {}) => {
      const h = o.hoehe || 1;
      rausch(t, { dauer: 1.1, typ: "lowpass", f: 420 * h, f2: 110, a: 0.02, r: 0.85, laut: 0.9 });
      ton(78 * h, t, { f2: 34, gleit: 0.6, a: 0.01, r: 0.75, laut: 0.6 });
      for (let i = 0; i < 13; i += 1) { const s = t + 0.02 + (i / 13) ** 1.3 * 0.85 + Math.random() * 0.05, l = 1 - i / 17, f = (160 + Math.random() * 240) * h; ton(f, s, { typ: "triangle", f2: f * 0.55, gleit: 0.05, r: 0.08, laut: 0.4 * l }); rausch(s, { dauer: 0.04, f: f * 5, q: 1.5, a: 0.001, r: 0.035, laut: 0.4 * l }); }
    },
    // Die eigene Glocke: tief, unrein, lange.
    "bur-glocke": (t) => {
      for (const [k, r, l] of [[0.5, 2.6, 0.2], [1, 2.2, 0.26], [1.19, 1.8, 0.17], [1.51, 1.3, 0.12], [2.02, 1.1, 0.14], [2.74, 0.7, 0.08], [3.76, 0.4, 0.05], [5.1, 0.2, 0.04]]) { ton(330 * k, t, { a: 0.003, r, laut: l }); ton(331.6 * k, t, { a: 0.003, r: r * 0.9, laut: l * 0.5 }); }
      rausch(t, { dauer: 0.03, f: 1800, q: 1.2, a: 0.001, r: 0.028, laut: 0.35 });
    },
    // Die Kuh muht: zwei Formanten, die sich öffnen und schliessen.
    "bur-kuh": (t, o = {}) => {
      const h = o.hoehe || 1, a = ctx.createGain(), f1 = filter("bandpass", 320, 3), f2 = filter("bandpass", 760, 4);
      a.connect(f1).connect(bus); a.connect(f2).connect(bus);
      f1.frequency.setValueAtTime(260, t); f1.frequency.linearRampToValueAtTime(560, t + 0.3); f1.frequency.linearRampToValueAtTime(300, t + 0.85);
      f2.frequency.setValueAtTime(620, t); f2.frequency.linearRampToValueAtTime(1080, t + 0.3); f2.frequency.linearRampToValueAtTime(700, t + 0.85);
      ton(118 * h, t, { typ: "sawtooth", f2: 168 * h, gleit: 0.25, a: 0.07, h: 0.18, r: 0.12, laut: 0.7, ziel: a });
      ton(168 * h, t + 0.25, { typ: "sawtooth", f2: 104 * h, gleit: 0.6, a: 0.06, h: 0.32, r: 0.28, laut: 0.7, vib: 6, ziel: a });
    },
    // Die Seite wendet sich: Pergament ist steif – es knackt, rauscht und legt sich.
    "bur-blatt": (t, o = {}) => {
      const h = o.hoehe || 1;
      rausch(t, { dauer: 0.75, f: 900 * h, f2: 3400 * h, q: 0.8, a: 0.35, r: 0.36, laut: 0.4 });
      for (let i = 0; i < 16; i += 1) rausch(t + 0.03 + i * 0.042 + Math.random() * 0.02, { dauer: 0.022, f: (1500 + Math.random() * 2600) * h, q: 2.2, a: 0.001, r: 0.018, laut: 0.12 + 0.2 * Math.random() });
      rausch(t + 0.78, { dauer: 0.12, typ: "lowpass", f: 1300, f2: 300, a: 0.004, r: 0.1, laut: 0.55 });
    },
    // Das Kuhhorn: Es ruft an, was neu ist.
    "bur-horn": (t, o = {}) => {
      const h = o.hoehe || 1;
      for (const [f, s, d, l] of [[note(55), 0, 0.12, 0.8], [note(62), 0.17, 0.42, 1]]) {
        ton(f * h * 0.97, t + s, { typ: "sawtooth", f2: f * h, gleit: 0.06, a: 0.035, h: d, r: 0.16, laut: 0.3 * l, tief: 950 });
        ton(f * h * 1.004, t + s, { typ: "square", a: 0.05, h: d, r: 0.14, laut: 0.08 * l, tief: 700, vib: 5 });
        rausch(t + s, { dauer: d + 0.15, f: 1300, q: 1, a: 0.03, r: 0.1, laut: 0.05 });
      }
    },
    // Gefahr: Drüben wird gespannt – die Ratsche rattert, der Ton zieht hoch.
    "bur-gefahr": (t, o = {}) => {
      const h = o.hoehe || 1;
      for (let i = 0; i < 15; i += 1) rausch(t + i * (0.075 - i * 0.0016), { dauer: 0.022, f: (1100 + i * 60) * h, q: 5, a: 0.001, r: 0.019, laut: 1.0 + i * 0.05 });
      ton(190 * h, t, { typ: "sawtooth", f2: 420 * h, gleit: 0.95, a: 0.25, h: 0.55, r: 0.2, laut: 0.11, tief: 1400, vib: 11 });
    },
    // Feuer: Es faucht auf und knistert nach.
    "bur-feuer": (t, o = {}) => {
      const h = o.hoehe || 1;
      rausch(t, { dauer: 0.7, f: 260 * h, f2: 950 * h, q: 0.7, a: 0.07, r: 0.5, laut: 0.7 });
      ton(90 * h, t, { f2: 48, gleit: 0.2, r: 0.3, laut: 0.45 });
      for (let i = 0; i < 9; i += 1) rausch(t + 0.1 + Math.random() * 0.6, { dauer: 0.014, f: 2200 + Math.random() * 2600, q: 5, a: 0.001, r: 0.011, laut: 0.28 });
    },
```

## `klang.js`, PEGEL

```js
"bur-schwung": 7.3, 
"bur-schlinge": 4.9, 
"bur-erde": -6.9, 
"bur-holz": -3.3, 
"bur-panzer": -1.6, 
"bur-hase": -1.8, 
"bur-mauer": -4.7, 
"bur-glocke": -5.6, 
"bur-kuh": -1.5, 
"bur-blatt": 6.1, 
"bur-horn": -2.7, 
"bur-gefahr": 5, 
"bur-feuer": -0.2,
```

## `klang.js`, PEGEL_SCHLEIFE

```js
    "a-bur-leier": -5.9,
```

## `klang.js`, SCHLEIFE

```js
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
```

## Noch an ihrem Ort

In `highscore.js` (Titel und Einheit) und in `firestore.rules` (`miniSpiele`) steht `castleSiege` weiterhin.
