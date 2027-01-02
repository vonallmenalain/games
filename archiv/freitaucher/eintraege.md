# Freitaucher: die Einträge von früher

Was in den gemeinsamen Dateien über dieses Spiel stand. Zum Zurückholen kommt jedes Stück wieder an seinen Ort (`archiv/README.md`).

## `scripts/seiten-bauen.mjs`, SPIELE

```js
  {
    seite: "freitaucher", spiel: "freeDive", page: "freedive", js: "freitaucher.js",
    titel: "Freitaucher", buehne: { id: "fd-stage", klasse: "cm-stage fd-stage" },
    text: "Freitaucher: Ein Atemzug, so tief du dich traust – halte, um zu schwimmen. Nur Perlen, die du nach oben bringst, zählen.",
    baut: "das Meer mit dem Taucher",
  },
```

## `mini-games.js`, SPIELE

```js
    { id: "freeDive", seite: "freitaucher", page: "freedive" },
```

## `mini-games.js`, SEIT

```js
freeDive: "2026-10-28",
```

## `mini-games.js`, TIERS_VORGABE

```js
freeDive: 1,
```

## `mini-games.js`, ANSEHBAR

```js
    freeDive: { fassung: "t1", winkel: true },
```

## `klang.js`, PLAETZE

```js
    "freitaucher.flosse": { s: "flosse" },
    "freitaucher.perle": { s: "perle" },
    "freitaucher.meer": { s: "a-unterwasser", schleife: true },
    "freitaucher.herz": { s: "a-herz", schleife: true },
    "freitaucher.atem": { s: "atem" },
    "freitaucher.qualle": { s: "stich" },
```

## `klang.js`, BEREICH

```js
freeDive: "freitaucher", 
```

## Noch an ihrem Ort

In `highscore.js` (Titel und Einheit) und in `firestore.rules` (`miniSpiele`) steht `freeDive` weiterhin.
