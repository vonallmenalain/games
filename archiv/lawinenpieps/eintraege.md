# Lawinenpieps: die Einträge von früher

Was in den gemeinsamen Dateien über dieses Spiel stand. Zum Zurückholen kommt jedes Stück wieder an seinen Ort (`archiv/README.md`).

## `scripts/seiten-bauen.mjs`, SPIELE

```js
  {
    seite: "lawinenpieps", spiel: "avalancheBeacon", page: "lawinenpieps", js: "lawinenpieps.js",
    titel: "Lawinenpieps", buehne: { id: "lp-stage", klasse: "cm-stage lp-stage" },
    text: "Lawinenpieps: Das Suchgerät piepst schneller, je näher du kommst – ein Lawinenkegel im klaren Winterlicht. Der Pfeil führt im Bogen der Feldlinie hin, unter drei Metern zählt nur noch die kleinste Zahl: dort sondieren, treffen, graben. Jeder Verschüttete hat eine Überlebensuhr, und später liegen zwei oder drei im Kegel.",
    baut: "den Lawinenkegel im Winterlicht mit Retter, Suchgerät, Sonde und Schaufel",
  },
```

## `mini-games.js`, SPIELE

```js
    { id: "avalancheBeacon", seite: "lawinenpieps", page: "lawinenpieps" },
```

## `mini-games.js`, SEIT

```js
    avalancheBeacon: "2026-12-11",
```

## `mini-games.js`, TIERS_VORGABE

```js
    // Lawinenpieps: das Suchgerät führt im Bogen der Feldlinie zum Verschütteten – unter 3 m die kleinste Zahl suchen, sondieren, graben, gegen die Überlebensuhr.
    avalancheBeacon: 1,
```

## `mini-games.js`, ANSEHBAR

```js
    // Der Lawinenpieps: a und b, wo der Retter steht (2 cm; x quer zum Hang, y hangab), c 1 solange der
    // Knopf gehalten wird (graben), 2 sobald die Uhr abgelaufen ist, und ab 4 wie oft der Knopf gedrückt
    // wurde (mal 4, die letzten sechs Bits – so geht beim Ausdünnen einer langen Aufzeichnung kein Stich
    // verloren). Gelesen wird jeden Schritt; Gerät, Sonde, Graben und Uhr rechnet der Kern beim Zuschauen
    // aus der Saat neu – lawinenpieps.js, zuschauenTakt.
    avalancheBeacon: { fassung: "l1" },
```

## `klang.js`, PLAETZE

```js
    "lawinenpieps.pieps": { s: "pieps" },
    "lawinenpieps.wind": { s: "a-wind", schleife: true },
    "lawinenpieps.schritt": { s: "knirschen" },
    "lawinenpieps.sonde": { s: "sonde" },
    "lawinenpieps.treffer": { s: "whomp-weich" },
    "lawinenpieps.schaufel": { s: "schaufel" },
    "lawinenpieps.fund": { s: "aufatmen" },
    "lawinenpieps.handy": { s: "klack" },
    "lawinenpieps.stoerung": { s: "a-kies", schleife: true },
    "lawinenpieps.aus": { s: "ab-sanft" },
    "lawinenpieps.lawine": { s: "boee" },
```

## `klang.js`, BEREICH

```js
    avalancheBeacon: "lawinenpieps",
```

## `klang.js`, SYNTH

```js
    // Die Sonde fährt in den Schnee: ein gedämpftes Zischen, das dunkler
    // wird, vorn ein feines Klicken des Metalls.
    sonde: (t) => {
      ton(2600, t, { a: 0.002, r: 0.03, laut: 0.04 });
      rausch(t, { dauer: 0.26, typ: "lowpass", f: 2600, f2: 600, q: 0.9, a: 0.02, r: 0.12, laut: 0.3 });
    },
    // Eine Schaufel Schnee: das Blatt sticht ein, dann fliegt der Schnee.
    schaufel: (t) => {
      ton(150, t, { f2: 90, gleit: 0.06, r: 0.07, laut: 0.18 });
      rausch(t, { dauer: 0.06, typ: "lowpass", f: 1800, r: 0.04, laut: 0.25 });
      rausch(t + 0.07, { dauer: 0.2, f: 1100, f2: 500, q: 0.7, a: 0.03, r: 0.12, laut: 0.18 });
    },
    // Er ist draussen: ein warmer, aufatmender Klang – ein weicher Dur-Akkord,
    // der langsam einsetzt, und ein Hauch Luft. Keine Glocke.
    aufatmen: (t) => {
      [55, 59, 62, 67].forEach((n, i) => ton(note(n), t + i * 0.035, { typ: "triangle", a: 0.08, h: 0.15, r: 0.7, laut: 0.1 - i * 0.01, tief: 1800 }));
      ton(note(43), t, { a: 0.1, h: 0.1, r: 0.6, laut: 0.12 });
      rausch(t, { dauer: 0.5, f: 900, f2: 500, q: 0.6, a: 0.15, r: 0.3, laut: 0.06 });
    },
```

## `klang.js`, PEGEL

```js
sonde: 5.0, 
schaufel: 8.5, 
aufatmen: 1.5,
```

## Noch an ihrem Ort

In `highscore.js` (Titel und Einheit) und in `firestore.rules` (`miniSpiele`) steht `avalancheBeacon` weiterhin.
