# Schneemann im Sommer: die Einträge von früher

Was in den gemeinsamen Dateien über dieses Spiel stand. Zum Zurückholen kommt jedes Stück wieder an seinen Ort (`archiv/README.md`).

## `scripts/seiten-bauen.mjs`, SPIELE

```js
  {
    seite: "schneemann", spiel: "summerSnowman", page: "schneemann", js: "schneemann.js",
    titel: "Schneemann im Sommer", buehne: { id: "smr-stage", klasse: "cm-stage smr-stage" },
    text: "Schneemann im Sommer: Bleib im Schatten, die Sonne schmilzt ihn – ein Dorfplatz im Hochsommer, Pflaster, Brunnen, Café, Park und Badi. Der Finger führt den Schneemann von Schatten zu Schatten: unter Wolken, Sonnenschirmen und Bäumen, hinter Velos, Lieferwagen und dem Zeppelin her – bevor ihn die Mittagshitze einholt.",
    baut: "den Dorfplatz im Hochsommer mit Schatten, Schirmen, Brunnen und dem Schneemann",
  },
```

## `mini-games.js`, SPIELE

```js
    { id: "summerSnowman", seite: "schneemann", page: "schneemann" },
```

## `mini-games.js`, SEIT

```js
    summerSnowman: "2026-12-11",
```

## `mini-games.js`, TIERS_VORGABE

```js
    // Schneemann im Sommer: der Finger führt den Schneemann von Schatten zu Schatten – die Sonne schmilzt ihn, von unten kommt die Mittagshitze.
    summerSnowman: 1,
```

## `mini-games.js`, ANSEHBAR

```js
    // Der Schneemann im Sommer: a, b, wohin er will (halbe Einheiten des Wegs, 4 Einheiten sind ein Meter),
    // c 1 solange ein Finger liegt (oder die Maus im Bild ist, eine Pfeiltaste gedrückt), dazu 4, sobald er
    // geschmolzen ist. Gelesen wird alle drei Schritte; er geht beim Zuschauen aus der Saat Schritt für
    // Schritt neu – schneemann.js, zuschauenTakt.
    summerSnowman: { fassung: "s1" },
```

## `klang.js`, PLAETZE

```js
    "schneemann.sommer": { s: "a-grillen", schleife: true },
    "schneemann.badi": { s: "a-badi", schleife: true },
    "schneemann.zischen": { s: "a-zischen", schleife: true },
    "schneemann.brunnen": { d: "blaetter-fluss", schleife: true },
    "schneemann.grill": { s: "a-brutzeln", schleife: true },
    "schneemann.sprenger": { s: "a-schnee", schleife: true },
    "schneemann.zeppelin": { s: "a-propeller", schleife: true },
    "schneemann.schritt": { s: "knirsch" },
    "schneemann.tropfen": { s: "plitsch" },
    "schneemann.kuehl": { s: "atem" },
    "schneemann.eis": { s: "eiswuerfel" },
    "schneemann.glace": { s: "blubb" },
    "schneemann.schirm": { s: "schirm" },
    "schneemann.velo": { s: "woosh-kurz" },
    "schneemann.wagen": { s: "boee" },
    "schneemann.schmelzen": { d: "platsch" },
```

## `klang.js`, BEREICH

```js
    summerSnowman: "schneemann",
```

## `klang.js`, PEGEL_SCHLEIFE

```js
"a-brutzeln": 7.5, 
"a-badi": 14.6,
```

## `klang.js`, SCHLEIFE

```js
    // Der Grill: Fett brutzelt, Glut knackt.
    "a-brutzeln": () => schleifeBauen(({ aus, merke, takt }) => {
      const s = merke(rauschQuelle());
      const bp = filter("bandpass", 2400, 0.6);
      const g = verst(0.05);
      s.connect(bp).connect(g).connect(aus);
      let k = 0.5;
      takt(() => {
        glatt(g.gain, (0.03 + 0.06 * k) * (0.5 + Math.random()), 0.05);
        if (Math.random() < 0.5) rausch(ctx.currentTime + 0.01, { dauer: 0.01, f: 2500 + Math.random() * 4000, q: 3, r: 0.01, laut: 0.06 + Math.random() * 0.08, ziel: aus });
        if (Math.random() < 0.06) rausch(ctx.currentTime + 0.01, { dauer: 0.03, typ: "lowpass", f: 900, r: 0.025, laut: 0.12, ziel: aus });
      }, 45);
      return { setze: (w) => { k = w; } };
    }),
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

In `highscore.js` (Titel und Einheit) und in `firestore.rules` (`miniSpiele`) steht `summerSnowman` weiterhin.
