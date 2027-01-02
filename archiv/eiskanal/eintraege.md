# Eiskanal: die Einträge von früher

Was in den gemeinsamen Dateien über dieses Spiel stand. Zum Zurückholen kommt jedes Stück wieder an seinen Ort (`archiv/README.md`).

## `scripts/seiten-bauen.mjs`, SPIELE

```js
  {
    seite: "eiskanal", spiel: "iceRun", page: "icerun", js: "eiskanal.js",
    titel: "Eiskanal", buehne: { id: "ek-stage", klasse: "cm-stage ek-stage" },
    text: "Eiskanal: Links halten lenkt nach links, rechts nach rechts – eine Bobfahrt bei Nacht durch Steilkurven im Flutlicht. Die ruhige Linie bringt Tempo, jede Bande bremst.",
    baut: "die Eisbahn bei Nacht mit dem Bob",
  },
```

## `mini-games.js`, SPIELE

```js
    { id: "iceRun", seite: "eiskanal", page: "icerun" },
```

## `mini-games.js`, SEIT

```js
iceRun: "2026-11-10", 
```

## `mini-games.js`, TIERS_VORGABE

```js
    // Eine Bobfahrt bei Nacht, aus dem Schlitten gesehen.
    iceRun: 1,
```

## `mini-games.js`, ANSEHBAR

```js
    iceRun: { fassung: "t1" },
```

## `klang.js`, PLAETZE

```js
    "eiskanal.kufen": { s: "a-eis", schleife: true },
    "eiskanal.wind": { s: "a-fahrtwind", schleife: true },
    "eiskanal.bande": { s: "whomp" },
    "eiskanal.sturz": { s: "schnee-sturz" },
```

## `klang.js`, BEREICH

```js
iceRun: "eiskanal", 
```

## Noch an ihrem Ort

In `highscore.js` (Titel und Einheit) und in `firestore.rules` (`miniSpiele`) steht `iceRun` weiterhin.
