# Hosenlupf: die Einträge von früher

Was in den gemeinsamen Dateien über dieses Spiel stand. Zum Zurückholen kommt jedes Stück wieder an seinen Ort (`archiv/README.md`).

## `scripts/seiten-bauen.mjs`, SPIELE

```js
  {
    seite: "hosenlupf", spiel: "swissWrestling", page: "hosenlupf", js: "hosenlupf.js",
    titel: "Hosenlupf", buehne: { id: "hos-stage", klasse: "cm-stage hos-stage" },
    text: "Hosenlupf: Zwei Schwinger, ein Griff, ein Wurf in den Abendhimmel – links halten drückt nach links, rechts halten nach rechts, beide zugleich lupfen. Gelupft wird, wenn der andere schlecht steht: Dann fliegt er in hohem Bogen auf den Rücken. Vom Lehrling über den Metzger und den Bösen mit dem Eichenkranz bis zum jungen Muni, der nicht umfallen will. Zehn Punkte je Gang, dazu bis zu zehn für den Wurf.",
    baut: "hosenlupf.js baut die Bühne in #hos-stage auf. Reihenfolge wie bei klavierzuegler.html.",
  },
```

## `mini-games.js`, SPIELE

```js
    { id: "swissWrestling", seite: "hosenlupf", page: "hosenlupf" },
```

## `mini-games.js`, SEIT

```js
    swissWrestling: "2026-12-22",
```

## `mini-games.js`, TIERS_VORGABE

```js
    // Hosenlupf: zwei Körper mit echter Physik, am Gurt verhakt – links und rechts halten drückt, beides zugleich
    // lupft; Punkte je Gang und Wurf (Hosenlupf)
    swissWrestling: 9,
```

## `mini-games.js`, ANSEHBAR

```js
    // Hosenlupf: Die Aufzeichnung hält je Schritt links und rechts, der Kern rechnet daraus denselben Lauf
    // (hosenlupf.js, zuschauenTakt).
    swissWrestling: { fassung: "h1", eingabe: "c" },
```

## `klang.js`, PLAETZE

```js
    // Hosenlupf (hosenlupf.js): Zwilch und Keuchen im Griff, Schnauben als
    // Ansage, der dumpfe Fall ins Sägemehl, und das Rund, das raunt und jubelt.
    "hosenlupf.publikum": { d: "publikum", schleife: true },
    "hosenlupf.jubel": { d: "turmspringen-publikum" },
    "hosenlupf.raunen": { s: "atem" },
    "hosenlupf.stoff": { s: "hos-stoff" },
    "hosenlupf.keuchen": { s: "hos-keuchen" },
    "hosenlupf.schnauben": { s: "hos-schnauben" },
    "hosenlupf.scharren": { s: "knirschen" },
    "hosenlupf.stolpern": { s: "woosh-kurz" },
    "hosenlupf.aufprall": { s: "hos-aufprall" },
    "hosenlupf.wischen": { d: "blaetter-wisch" },
    "hosenlupf.treicheln": { s: "glocke" },
    "hosenlupf.jauchzer": { s: "hos-jauchzer" },
    "hosenlupf.boe": { s: "boee" },
    "hosenlupf.donner": { s: "donner" },
```

## `klang.js`, BEREICH

```js
    swissWrestling: "hosenlupf",
```

## `klang.js`, SYNTH

```js
    // Hosenlupf: Zwilch spannt sich im Griff – zwei, drei raue Risse kurz
    // nacheinander, darunter ein Knarzen. o.hoehe: wer zupackt.
    "hos-stoff": (t, o) => {
      const h = o.hoehe || 1;
      for (let i = 0; i < 9; i += 1) rausch(t + i * 0.017 + Math.random() * 0.008, { dauer: 0.03, f: (900 + i * 95 + Math.random() * 260) * h, q: 1.1, a: 0.002, r: 0.024, laut: 0.16 + 0.12 * Math.random() });
      rausch(t, { dauer: 0.2, f: 420 * h, f2: 760 * h, q: 1.6, a: 0.03, r: 0.12, laut: 0.16 });
      ton(74 * h, t, { typ: "sawtooth", f2: 108 * h, gleit: 0.17, a: 0.02, r: 0.16, laut: 0.07, tief: 620 });
    },
    // Hosenlupf: Ein schwerer Mann fällt ins Sägemehl – dumpf und weich, dann
    // rieseln die Späne.
    "hos-aufprall": (t) => {
      ton(104, t, { f2: 40, gleit: 0.13, r: 0.3, laut: 0.62 });
      ton(61, t + 0.012, { f2: 34, gleit: 0.2, r: 0.26, laut: 0.34 });
      rausch(t, { dauer: 0.24, typ: "lowpass", f: 900, f2: 150, q: 0.6, a: 0.003, r: 0.19, laut: 0.62 });
      rausch(t + 0.045, { dauer: 0.5, f: 2300, f2: 1100, q: 0.5, a: 0.03, r: 0.42, laut: 0.17 });
      for (let i = 0; i < 9; i += 1) rausch(t + 0.12 + Math.random() * 0.42, { dauer: 0.018, f: 1500 + Math.random() * 1500, q: 1.4, a: 0.001, r: 0.015, laut: 0.08 });
    },
    // Hosenlupf: Er schnaubt durch die Nase, zweimal, bevor er angreift.
    // o.hoehe: tief beim Muni, höher beim Lehrling.
    "hos-schnauben": (t, o) => {
      const h = o.hoehe || 1;
      for (const [d, l, k] of [[0, 0.17, 0.8], [0.25, 0.27, 1]]) {
        rausch(t + d, { dauer: l, f: 620 * h, f2: 330 * h, q: 1.3, a: 0.02, r: l * 0.6, laut: 0.8 * k });
        rausch(t + d, { dauer: l * 0.8, f: 1900 * h, f2: 1200 * h, q: 0.8, a: 0.015, r: l * 0.5, laut: 0.07 * k });
        for (let i = 0; i < 5; i += 1) rausch(t + d + 0.02 + i * l * 0.16, { dauer: 0.022, typ: "lowpass", f: 260 * h, a: 0.003, r: 0.016, laut: 0.3 * k });
      }
    },
    // Hosenlupf: das Keuchen beim Lupf – Stimme und Atem in einem Stoss.
    "hos-keuchen": (t, o) => {
      const h = (o.hoehe || 1) * (0.96 + Math.random() * 0.08), v = ctx.createGain(), a = filter("bandpass", 620 * h, 2.2), b = filter("bandpass", 1080 * h, 3);
      v.connect(a).connect(bus); v.connect(b).connect(bus);
      ton(128 * h, t, { typ: "sawtooth", f2: 92 * h, gleit: 0.24, a: 0.018, h: 0.06, r: 0.19, laut: 0.55, vib: 27, ziel: v });
      rausch(t, { dauer: 0.28, f: 1250 * h, f2: 760 * h, q: 0.9, a: 0.02, r: 0.2, laut: 0.17 });
    },
    // Hosenlupf: ein Jauchzer aus dem Rund – Bruststimme, Kehlkopfschlag
    // hinauf, oben ein kurzes Halten, dann fällt er ab.
    "hos-jauchzer": (t, o) => {
      const h = o.hoehe || 1, v = ctx.createGain(), a = filter("bandpass", 980, 1.1), b = filter("bandpass", 1750, 1.5), lp = filter("lowpass", 3400, 0.5), e = echo(0.23, 0.26);
      v.connect(a).connect(lp); v.connect(b).connect(lp); lp.connect(e);
      for (const [d, f, f2, l, k] of [[0, 392, 440, 0.13, 0.6], [0.15, 784, 740, 0.12, 0.8], [0.29, 494, 523, 0.1, 0.6], [0.41, 988, 1047, 0.3, 1], [0.74, 1047, 620, 0.26, 0.7]]) {
        ton(f * h, t + d, { typ: "triangle", f2: f2 * h, gleit: l * 0.9, a: 0.012, h: l * 0.55, r: l * 0.5, laut: 0.42 * k, vib: 6.2, ziel: v });
        ton(f * h, t + d, { typ: "sawtooth", f2: f2 * h, gleit: l * 0.9, a: 0.012, h: l * 0.5, r: l * 0.45, laut: 0.07 * k, ziel: v });
      }
    },
```

## `klang.js`, PEGEL

```js
"hos-stoff": 11.1, 
"hos-aufprall": -4.6, 
"hos-schnauben": 5.1, 
"hos-keuchen": 1.5, 
"hos-jauchzer": -8.1,
```

## Noch an ihrem Ort

In `highscore.js` (Titel und Einheit) und in `firestore.rules` (`miniSpiele`) steht `swissWrestling` weiterhin.
