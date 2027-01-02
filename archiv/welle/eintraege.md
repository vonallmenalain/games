# Die Welle: die Einträge von früher

Was in den gemeinsamen Dateien über dieses Spiel stand. Zum Zurückholen kommt jedes Stück wieder an seinen Ort (`archiv/README.md`).

## `scripts/seiten-bauen.mjs`, SPIELE

```js
  {
    seite: "welle", spiel: "waveRide", page: "wave", js: "welle.js",
    titel: "Die Welle", buehne: { id: "wl-stage", klasse: "cm-stage wl-stage" },
    text: "Die Welle: Links halten fährt die Wand hinauf, rechts hinunter – pump dir Schwung und surf tief in der Röhre, nur dort gibt es Punkte. Hinter dir jagt der Schaum.",
    baut: "die Welle im Abendlicht mit der Surferin",
  },
```

## `mini-games.js`, SPIELE

```js
    { id: "waveRide", seite: "welle", page: "wave" },
```

## `mini-games.js`, SEIT

```js
waveRide: "2026-11-10", 
```

## `mini-games.js`, TIERS_VORGABE

```js
    // Die Welle: ein Finger, eine Wand aus Wasser.
    waveRide: 1,
```

## `mini-games.js`, ANSEHBAR

```js
    // Hier ist c kein Winkel, sondern der Abstand zum Schaum (mal 100) – er
    // soll genauso mitgleiten.
    waveRide: { fassung: "t2", winkel: true },
```

## `klang.js`, PLAETZE

```js
    "welle.brandung": { s: "a-fahrtwind", schleife: true },
    "welle.roehre": { s: "roehre" },
    "welle.sturz": { s: "brecher" },
```

## `klang.js`, BEREICH

```js
waveRide: "welle", 
```

## `klang.js`, SYNTH

```js
    // Die Welle: Das Dach schliesst sich über dem Surfer – ein hohles
    // Rauschen, das dunkler wird. Und der Brecher, der ihn verschluckt.
    roehre: (t) => {
      rausch(t, { dauer: 0.7, f: 1100, f2: 320, q: 1.8, a: 0.12, r: 0.45, laut: 0.3 });
      ton(140, t + 0.05, { f2: 85, gleit: 0.4, a: 0.08, h: 0.15, r: 0.35, laut: 0.12 });
    },
```

## `klang.js`, PEGEL

```js
roehre: 3.4, 
```

## Noch an ihrem Ort

In `highscore.js` (Titel und Einheit) und in `firestore.rules` (`miniSpiele`) steht `waveRide` weiterhin.
