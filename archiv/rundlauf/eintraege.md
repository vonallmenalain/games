# Rundlauf: die Einträge von früher

Was in den gemeinsamen Dateien über dieses Spiel stand. Zum Zurückholen kommt jedes Stück wieder an seinen Ort (`archiv/README.md`).

## `scripts/seiten-bauen.mjs`, SPIELE

```js
  {
    seite: "rundlauf", spiel: "tableRun", page: "rundlauf", js: "rundlauf.js",
    titel: "Rundlauf", buehne: { id: "rdl-stage", klasse: "cm-stage rdl-stage" },
    text: "Rundlauf: Sechs rennen um den Pingpongtisch, jeder schlägt einmal – kurz getippt fliegt der Ball flach und schnell, länger gehalten hoch und langsam. Flach wirft die anderen hinaus, hoch lässt dir Zeit zum Rennen. Je weniger übrig bleiben, desto schneller bist du wieder dran.",
    baut: "den Pausenplatz, den Pingpongtisch und die Kinder, die darum herum rennen",
  },
```

## `mini-games.js`, SPIELE

```js
    { id: "tableRun", seite: "rundlauf", page: "rundlauf" },
```

## `mini-games.js`, SEIT

```js
    tableRun: "2027-01-01",
```

## `mini-games.js`, TIERS_VORGABE

```js
    // Rundlauf: je Schlag 1 (hoch) bis 4 (flach), mal die Hitze des Ballwechsels, genau getroffen doppelt; je Hinauswurf 10,
    // an jedem Ort 5 mehr; allein am Tisch 5, 10, 15 … Nur wenige kommen über 3000.
    tableRun: 9,
```

## `mini-games.js`, ANSEHBAR_ZUEGE

```js
    // Rundlauf: Die Züge sind die Handlungen, a der Schritt (60 je Sekunde), b was dazugehört, c Nummer und Art –
    // rundlauf.js, meldeZug. Aus Saat und Zügen entsteht derselbe Lauf neu. Seit z2 fliegt der Ball für alle gleich
    // schnell, und wer jemanden hinauswirft, schlägt selbst auf.
    tableRun: { fassung: "z2" },
```

## `mini-games.js`, ZUSCHAUBAR

```js
    tableRun: { zug: true },
```

## `klang.js`, PLAETZE

```js
    // === Rundlauf: Klangplätze – Anfang ===
    "rundlauf.klack": { s: "rdl-klack" },
    "rundlauf.satt": { s: "rdl-satt" },
    "rundlauf.tock": { s: "rdl-tock" },
    "rundlauf.nass": { s: "rdl-nass" },
    "rundlauf.boden": { s: "rdl-boden" },
    "rundlauf.schwung": { s: "rdl-schwung" },
    "rundlauf.holen": { s: "rdl-holen" },
    "rundlauf.wurf": { s: "rdl-wurf" },
    "rundlauf.netz": { s: "rdl-netz" },
    "rundlauf.kante": { s: "rdl-kante" },
    "rundlauf.hecht": { s: "rdl-hecht" },
    "rundlauf.stirn": { s: "rdl-stirn" },
    "rundlauf.raus": { s: "rdl-raus" },
    "rundlauf.allein": { s: "rdl-allein" },
    "rundlauf.kerze": { s: "rdl-kerze" },
    "rundlauf.ende": { s: "rdl-ende" },
    "rundlauf.hof": { s: "a-publikum", schleife: true },
    "rundlauf.bad": { s: "a-badi", schleife: true },
    "rundlauf.fest": { s: "a-dra-fest", schleife: true },
    "rundlauf.halle": { s: "a-publikum", schleife: true },
    "rundlauf.nacht": { s: "a-grillen", schleife: true },
    "rundlauf.garten": { s: "a-summen", schleife: true },
```

## `klang.js`, BEREICH

```js
    tableRun: "rundlauf",
```

## `klang.js`, SYNTH

```js
    // === Rundlauf: erzeugte Klänge – Anfang ===
    // Ball auf Holz: ein kurzer hohler Schlag. Wer hoch schlägt, trifft tiefer.
    "rdl-klack": (t, o) => { const h = Number(o?.hoehe) || 1; ton(640 * h, t, { typ: "triangle", f2: 400 * h, gleit: 0.03, a: 0.001, r: 0.055, laut: 0.5 }); ton(310 * h, t, { f2: 190 * h, gleit: 0.05, a: 0.001, r: 0.08, laut: 0.5 }); rausch(t, { dauer: 0.03, f: 1500 * h, q: 1.2, a: 0.001, r: 0.025, laut: 0.35 }); },
    // Der eigene Treffer bekommt Bauch.
    "rdl-satt": (t, o) => { const h = Number(o?.hoehe) || 1; ton(165 * h, t, { f2: 82 * h, gleit: 0.07, a: 0.001, r: 0.12, laut: 0.6 }); rausch(t, { dauer: 0.05, typ: "lowpass", f: 1300, f2: 400, a: 0.001, r: 0.04, laut: 0.4 }); },
    // Ball auf dem Tisch: heller und leichter als der Schläger.
    "rdl-tock": (t, o) => { const h = Number(o?.hoehe) || 1; ton(860 * h, t, { typ: "triangle", f2: 620 * h, gleit: 0.02, a: 0.001, r: 0.035, laut: 0.34 }); ton(430 * h, t, { f2: 300 * h, gleit: 0.03, a: 0.001, r: 0.05, laut: 0.34 }); },
    "rdl-nass": (t) => { rausch(t, { dauer: 0.14, f: 900, f2: 2100, q: 0.9, a: 0.004, r: 0.11, laut: 0.5 }); ton(240, t, { f2: 420, gleit: 0.06, r: 0.08, laut: 0.2 }); },
    "rdl-boden": (t, o) => { const h = Number(o?.hoehe) || 1; ton(390 * h, t, { f2: 250 * h, gleit: 0.03, a: 0.001, r: 0.06, laut: 0.4 }); rausch(t, { dauer: 0.025, typ: "lowpass", f: 1400, a: 0.001, r: 0.02, laut: 0.25 }); },
    "rdl-schwung": (t, o) => { const h = Number(o?.hoehe) || 1; rausch(t, { dauer: 0.2, f: 420 * h, f2: 1250 * h, q: 1.1, a: 0.05, r: 0.13, laut: 0.55 }); },
    // Ausholen: Stoff raschelt, kaum hörbar.
    "rdl-holen": (t) => { rausch(t, { dauer: 0.09, f: 700, f2: 380, q: 0.9, a: 0.02, r: 0.06, laut: 0.35 }); },
    "rdl-wurf": (t) => { rausch(t, { dauer: 0.13, f: 380, f2: 800, q: 1, a: 0.03, r: 0.09, laut: 0.3 }); ton(300, t + 0.02, { typ: "triangle", f2: 210, gleit: 0.05, r: 0.07, laut: 0.2 }); },
    // Ins Netz: ein Schlaff auf Schnur, und das Netz zittert nach.
    "rdl-netz": (t) => { rausch(t, { dauer: 0.16, typ: "lowpass", f: 1500, f2: 350, a: 0.002, r: 0.14, laut: 0.55 }); ton(128, t, { f2: 92, gleit: 0.12, a: 0.002, r: 0.26, laut: 0.42, vib: 24 }); },
    "rdl-kante": (t) => { ton(520, t, { typ: "triangle", f2: 470, gleit: 0.05, a: 0.001, r: 0.1, laut: 0.3, vib: 30 }); rausch(t, { dauer: 0.05, f: 1700, q: 1.4, a: 0.001, r: 0.04, laut: 0.25 }); },
    // Hechtsprung: Luft, Aufschlag, und ein langes Rutschen.
    "rdl-hecht": (t) => { rausch(t, { dauer: 0.26, f: 380, f2: 950, q: 1, a: 0.08, r: 0.1, laut: 0.35 }); ton(112, t + 0.32, { f2: 54, gleit: 0.1, a: 0.002, r: 0.2, laut: 0.6 }); rausch(t + 0.32, { dauer: 0.5, typ: "lowpass", f: 1700, f2: 320, a: 0.01, r: 0.42, laut: 0.45 }); },
    "rdl-stirn": (t) => { ton(290, t, { typ: "triangle", f2: 170, gleit: 0.05, a: 0.001, r: 0.13, laut: 0.55 }); ton(118, t, { f2: 76, gleit: 0.08, a: 0.001, r: 0.14, laut: 0.45 }); },
    // Jemand ist draussen: Zwei Schritte abwärts auf Holz, dazu die andern.
    "rdl-raus": (t, o) => { const h = Number(o?.hoehe) || 1; [[330, 0], [247, 0.11]].forEach(([f, d]) => { ton(f * h, t + d, { typ: "triangle", f2: f * h * 0.97, a: 0.002, r: 0.16, laut: 0.36, tief: 1500 }); ton(f * h / 2, t + d, { a: 0.002, r: 0.2, laut: 0.26 }); }); rausch(t + 0.05, { dauer: 0.5, f: 620, f2: 820, q: 0.9, a: 0.12, r: 0.32, laut: 0.2 }); },
    // Allein am Tisch: drei Stufen hinauf, und alle klatschen.
    "rdl-allein": (t) => { [196, 247, 330].forEach((f, i) => { ton(f, t + i * 0.1, { typ: "triangle", a: 0.003, h: 0.03, r: 0.26, laut: 0.34, tief: 1500 }); ton(f / 2, t + i * 0.1, { a: 0.003, r: 0.24, laut: 0.24 }); }); for (let i = 0; i < 22; i += 1) rausch(t + 0.25 + i * 0.045 + Math.random() * 0.03, { dauer: 0.03, f: 900 + Math.random() * 700, q: 1.3, a: 0.001, r: 0.025, laut: 0.28 * (1 - i / 30) }); },
    // Kerze: Der Ball steigt und steigt, oben ist es still, dann kommt er.
    "rdl-kerze": (t) => { ton(170, t, { f2: 520, gleit: 0.75, a: 0.02, h: 0.3, r: 0.5, laut: 0.24 }); rausch(t, { dauer: 1, f: 380, f2: 1500, q: 0.9, a: 0.05, r: 0.8, laut: 0.4 }); rausch(t + 1.3, { dauer: 0.7, f: 1400, f2: 420, q: 0.9, a: 0.3, r: 0.25, laut: 0.3 }); ton(480, t + 1.3, { f2: 190, gleit: 0.65, a: 0.2, h: 0.15, r: 0.3, laut: 0.18 }); },
    // Aus: drei Töne hinunter, der letzte setzt sich hin.
    "rdl-ende": (t, o) => { const h = Number(o?.hoehe) || 1; [[294, 0], [262, 0.15], [175, 0.32]].forEach(([f, d], i) => { ton(f * h, t + d, { typ: "triangle", f2: f * h * (i === 2 ? 0.84 : 0.98), gleit: i === 2 ? 0.32 : 0.1, a: 0.004, h: i === 2 ? 0.12 : 0.02, r: i === 2 ? 0.34 : 0.14, laut: 0.38, tief: 1200 }); ton(f * h / 2, t + d, { a: 0.004, r: 0.24, laut: 0.26 }); }); },
```

## `klang.js`, PEGEL

```js
    // Planetensuppe: Pegel – Ende
    // Rundlauf: Pegel – Anfang
    "rdl-klack": -3.7,
    "rdl-satt": -3.3,
    "rdl-tock": 0,
    "rdl-nass": 2,
    "rdl-boden": 0,
    "rdl-schwung": 6,
    "rdl-holen": 3,
    "rdl-wurf": 3,
    "rdl-netz": -2.2,
    "rdl-kante": 2,
    "rdl-hecht": 0,
    "rdl-stirn": -4,
    "rdl-raus": 0,
    "rdl-allein": -3.3,
    "rdl-kerze": -1.9,
    "rdl-ende": -4.8,
```

## `klang.js`, PEGEL_SCHLEIFE

```js
"a-badi": 14.6,
```

## `klang.js`, SCHLEIFE

```js
    // Die Badi von fern: Stimmen, die an- und abschwellen, ab und zu ein
    // Platschen und ein ferner Ruf – gedämpft, nie schrill.
    "a-badi": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle());
      const bp = filter("bandpass", 700, 1.4);
      const bp2 = filter("bandpass", 1400, 2);
      const g = verst(0.05);
      const g2 = verst(0.02);
      s.connect(bp).connect(g).connect(aus);
      s.connect(bp2).connect(g2).connect(aus);
      let k = 0.5;
      takt(() => {
        glatt(g.gain, (0.03 + 0.05 * k) * (0.6 + Math.random() * 0.8), 0.25);
        glatt(bp.frequency, 550 + Math.random() * 350, 0.3);
        glatt(g2.gain, (0.01 + 0.02 * k) * Math.random(), 0.2);
        if (Math.random() < 0.08) rausch(ctx.currentTime + 0.01, { dauer: 0.25, typ: "lowpass", f: 1800, f2: 500, a: 0.01, r: 0.2, laut: 0.06 + 0.06 * k, ziel: aus });
        if (Math.random() < 0.05) {
          const f = 600 + Math.random() * 500;
          ton(f, ctx.currentTime + 0.01, { typ: "triangle", f2: f * 1.25, gleit: 0.12, a: 0.02, h: 0.05, r: 0.12, laut: 0.012, tief: 1500, ziel: aus });
        }
      }, 220);
      return { setze: (w) => { k = w; } };
    }),
```

## Noch an ihrem Ort

In `highscore.js` (Titel und Einheit) und in `firestore.rules` (`miniSpiele`) steht `tableRun` weiterhin.
