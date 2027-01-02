# Dünnes Eis: die Einträge von früher

Was in den gemeinsamen Dateien über dieses Spiel stand. Zum Zurückholen kommt jedes Stück wieder an seinen Ort (`archiv/README.md`).

## `scripts/seiten-bauen.mjs`, SPIELE

```js
  {
    seite: "duenneseis", spiel: "thinIce", page: "duenneseis", js: "duenneseis.js",
    titel: "Dünnes Eis", buehne: { id: "di-stage", klasse: "cm-stage di-stage" },
    text: "Dünnes Eis: Halten lenkt, die Laternen geben Schwung – ein Bergsee in der Mondnacht, schwarzes Eis unter Sternen und Nordlicht. Hinter der Läuferin bricht das Eis, und die Kante wird immer schneller: um Wasserlöcher herum, über dünnes Eis, das bremst, von Laterne zu Laterne.",
    baut: "den Bergsee in der Mondnacht mit der Läuferin und den Laternen",
  },
```

## `mini-games.js`, SPIELE

```js
    { id: "thinIce", seite: "duenneseis", page: "duenneseis" },
```

## `mini-games.js`, SEIT

```js
thinIce: "2026-12-10", 
```

## `mini-games.js`, TIERS_VORGABE

```js
    // Dünnes Eis: links und rechts halten lenkt, Laternen geben Schwung – hinter der Läuferin bricht das Eis.
    thinIce: 1,
```

## `mini-games.js`, ANSEHBAR

```js
    // Dünnes Eis: a die Strecke voraus (cm), b quer (cm), c 0 steht, 1 fährt, 2 auf dünnem Eis, mal 4
    // der Sturz (Platz in STURZ_ART + 1). Die Bruchkante rechnet das Spiel aus Zeit und Vorsprung nach –
    // duenneseis.js, zuschauenTakt.
    thinIce: { fassung: "t1" },
```

## `klang.js`, PLAETZE

```js
    "duenneseis.wind": { s: "a-wind", schleife: true },
    "duenneseis.kufen": { s: "a-eis", schleife: true },
    "duenneseis.bogen": { s: "a-schnee", schleife: true },
    "duenneseis.bruch": { s: "a-grollen", schleife: true },
    "duenneseis.laterne": { s: "perle" },
    "duenneseis.duenn": { s: "klack" },
    "duenneseis.einbruch": { d: "platsch" },
    "duenneseis.kante": { s: "brecher" },
    "duenneseis.ufer": { s: "whomp-weich" },
```

## `klang.js`, BEREICH

```js
thinIce: "duenneseis", 
```

## Noch an ihrem Ort

In `highscore.js` (Titel und Einheit) und in `firestore.rules` (`miniSpiele`) steht `thinIce` weiterhin.
