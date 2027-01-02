# Windschichten: die Einträge von früher

Was in den gemeinsamen Dateien über dieses Spiel stand. Zum Zurückholen kommt jedes Stück wieder an seinen Ort (`archiv/README.md`).

## `scripts/seiten-bauen.mjs`, SPIELE

```js
  {
    seite: "ballon", spiel: "balloonRide", page: "balloon", js: "ballon.js",
    titel: "Windschichten", buehne: { id: "bl-stage", klasse: "cm-stage bl-stage" },
    text: "Windschichten: Halten heizt den Brenner, Loslassen kühlt – jede Höhe hat ihren eigenen Wind. Such die Schicht, die dich weiterträgt.",
    baut: "der Himmel mit den Winden",
  },
```

## `mini-games.js`, SPIELE

```js
    { id: "balloonRide", seite: "ballon", page: "balloon" },
```

## `mini-games.js`, SEIT

```js
balloonRide: "2026-10-24", 
```

## `mini-games.js`, TIERS_VORGABE

```js
balloonRide: 1, 
```

## `mini-games.js`, ANSEHBAR

```js
    balloonRide: { fassung: "t2" },
```

## `klang.js`, PLAETZE

```js
    "ballon.brenner": { d: "ballon-brenner", schleife: true, tempo: true },
    "ballon.wind": { s: "a-wind", schleife: true },
    "ballon.gewitter": { d: "ballon-gewitter" },
```

## `klang.js`, BEREICH

```js
balloonRide: "ballon", 
```

## Noch an ihrem Ort

In `highscore.js` (Titel und Einheit) und in `firestore.rules` (`miniSpiele`) steht `balloonRide` weiterhin.
