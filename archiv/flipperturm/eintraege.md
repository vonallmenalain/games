# Flipperturm: die Einträge von früher

Was in den gemeinsamen Dateien über dieses Spiel stand. Zum Zurückholen kommt jedes Stück wieder an seinen Ort (`archiv/README.md`).

## `scripts/seiten-bauen.mjs`, SPIELE

```js
  {
    seite: "flipperturm", spiel: "flipperTower", page: "flipperturm", js: "flipperturm.js",
    titel: "Flipperturm", buehne: { id: "fu-stage", klasse: "cm-stage fu-stage" },
    text: "Flipperturm: Links und rechts die Flipper, Halten fängt die Kugel – ein alter Flipperkasten aus Holz und Messing, hochkant und ohne Ende. Durch die leuchtende Klappe geht es in die nächste Etage, und von unten rückt der Boden nach.",
    baut: "den Flipperturm aus Holz und Messing mit Kugel, Flippern und Klappen",
  },
```

## `mini-games.js`, SPIELE

```js
    { id: "flipperTower", seite: "flipperturm", page: "flipperturm" },
```

## `mini-games.js`, SEIT

```js
flipperTower: "2026-12-10", 
```

## `mini-games.js`, TIERS_VORGABE

```js
    // Flipperturm: links und rechts die Flipper, Halten fängt – durch die Klappe in die nächste Etage, der Boden rückt nach.
    flipperTower: 1,
```

## `mini-games.js`, ANSEHBAR

```js
    // Der Flipperturm: a und b der Ort der Kugel im Turm (Zehntel; der Turm ist 100 breit, eine Etage 112 hoch),
    // c welche Flipper oben sind (1 die linken, 2 die rechten) und 4, sobald der Boden die Kugel geholt hat. Der
    // Turm folgt aus der Saat, Schieber und Boden aus der Spielzeit – flipperturm.js, zuschauenTakt.
    flipperTower: { fassung: "t1" },
```

## `klang.js`, PLAETZE

```js
    "flipperturm.kessel": { s: "a-kessel", schleife: true },
    "flipperturm.flipper": { s: "klack" },
    "flipperturm.schlag": { s: "kick" },
    "flipperturm.durch": { s: "woosh-kurz" },
    "flipperturm.etage": { s: "glocke" },
    "flipperturm.holz": { s: "holzblock" },
    "flipperturm.stift": { s: "pling" },
    "flipperturm.bock": { s: "pop" },
    "flipperturm.hinab": { s: "ab-sanft" },
    "flipperturm.aus": { s: "zisch" },
```

## `klang.js`, BEREICH

```js
flipperTower: "flipperturm", 
```

## Noch an ihrem Ort

In `highscore.js` (Titel und Einheit) und in `firestore.rules` (`miniSpiele`) steht `flipperTower` weiterhin.
