# Jongleur: die Einträge von früher

Was in den gemeinsamen Dateien über dieses Spiel stand. Zum Zurückholen kommt jedes Stück wieder an seinen Ort (`archiv/README.md`).

## `scripts/seiten-bauen.mjs`, SPIELE

```js
  {
    seite: "jongleur", spiel: "juggler", page: "juggle", js: "jongleur.js",
    titel: "Jongleur", buehne: { id: "jg-stage", klasse: "cm-stage jg-stage" },
    text: "Jongleur: Links wirft die linke Hand, rechts die rechte – halte alle Bälle in der Luft. Länger halten wirft höher. Alle zehn Fänge kommt einer dazu.",
    baut: "die Manege mit dem Jongleur",
  },
```

## `mini-games.js`, SPIELE

```js
    { id: "juggler", seite: "jongleur", page: "juggle" },
```

## `mini-games.js`, SEIT

```js
juggler: "2026-10-26", 
```

## `mini-games.js`, TIERS_VORGABE

```js
juggler: 1, 
```

## `mini-games.js`, ANSEHBAR_ZUEGE

```js
    juggler: { fassung: "z1" },
```

## `mini-games.js`, ZUSCHAUBAR

```js
    juggler: { zug: true },
```

## `klang.js`, PLAETZE

```js
    "jongleur.wurf": { d: "jongleur-wurf" },
    "jongleur.fang": { d: "jongleur-fang" },
    "jongleur.trommel": { s: "trommelwirbel" },
    "jongleur.zirkus": { d: "publikum", schleife: true },
```

## `klang.js`, BEREICH

```js
juggler: "jongleur",
```

## Noch an ihrem Ort

In `highscore.js` (Titel und Einheit) und in `firestore.rules` (`miniSpiele`) steht `juggler` weiterhin.
