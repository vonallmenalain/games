# Trychler: die Einträge von früher

Was in den gemeinsamen Dateien über dieses Spiel stand. Zum Zurückholen kommt jedes Stück wieder an seinen Ort (`archiv/README.md`).

## `scripts/seiten-bauen.mjs`, SPIELE

```js
  {
    seite: "trychler", spiel: "bellRinger", page: "trychler", js: "trychler.js",
    titel: "Trychler", buehne: { id: "tyl-stage", klasse: "cm-stage tyl-stage" },
    text: "Trychler: Schwing die schwere Glocke und vertreib die Geister – Altjahrswoche im Haslital, ein lebender Holzschnitt aus Schnee, Fackeln und Nebel. Der Finger führt den Trychler, die Glocke schwingt am Lederriemen hinterher. Nur eine schnelle Glocke vertreibt; mehrere Geister im selben Schwung zählen +1, +2, +3. Berührt dich einer, ist die Runde vorbei. Wie lange hältst du bis Mitternacht durch?",
    baut: "den Dorfplatz im Haslital mit Holzhäusern, Fackeln, Geistern und dem Trychler mit seiner Glocke",
  },
```

## `mini-games.js`, SPIELE

```js
    { id: "bellRinger", seite: "trychler", page: "trychler" },
```

## `mini-games.js`, SEIT

```js
    bellRinger: "2026-12-22",
```

## `mini-games.js`, TIERS_VORGABE

```js
    // Trychler: neu im Dezember 2026.
    bellRinger: 9,
```

## `mini-games.js`, ANSEHBAR

```js
    // Trychler: a, b ist je Schritt, wohin der Finger den Trychler führt (Viertel-Einheiten), c = 1 am
    // Schluss; die Geister kommen aus der Saat, der Kern rechnet denselben Lauf neu – trychler.js,
    // zuschauenTakt.
    bellRinger: { fassung: "t1", eingabe: "abc" },
```

## `klang.js`, PLAETZE

```js
    // Trychler: die Treichel (tief, je Treffer im selben Schwung ein Ton höher
    // auf dem Hackbrett), die Geister am Rand, der Schnabel der Geiss, der Wind.
    "trychler.wind": { s: "a-wind", schleife: true },
    "trychler.schlag": { s: "glocke" },
    "trychler.treffer": { s: "hackbrett" },
    "trychler.weg": { s: "verpuffen" },
    "trychler.kommt": { s: "atem" },
    "trychler.zuckt": { s: "klack" },
    "trychler.schnabel": { s: "holzblock" },
    "trychler.stoss": { s: "woosh-kurz" },
    "trychler.prall": { s: "einschlag" },
    "trychler.bozen": { s: "donner" },
    "trychler.wirr": { s: "rip" },
    "trychler.schritt": { s: "knirschen" },
    "trychler.ort": { s: "glocke" },
    "trychler.aus": { s: "whomp" },
```

## `klang.js`, BEREICH

```js
    bellRinger: "trychler",
```

## Noch an ihrem Ort

In `highscore.js` (Titel und Einheit) und in `firestore.rules` (`miniSpiele`) steht `bellRinger` weiterhin.
