# Zapping: die Einträge von früher

Was in den gemeinsamen Dateien über dieses Spiel stand. Zum Zurückholen kommt jedes Stück wieder an seinen Ort (`archiv/README.md`).

## `scripts/seiten-bauen.mjs`, SPIELE

```js
  {
    seite: "zapping", spiel: "channelZap", page: "zapping", js: "zapping.js",
    titel: "Zapping", buehne: { id: "zap-stage", klasse: "cm-stage zap-stage" },
    text: "Grosis alter Fernseher schaltet von selbst um – mach auf jedem Kanal, was das Wort verlangt. Kaminfeger, Quizshow, Western, Rösti: Alle paar Sekunden wartet eine andere Aufgabe. Jeder Fehler brennt eine von drei Sicherungen durch, und nach jeder Sendepause läuft alles schneller.",
    baut: "zapping.js – der Kern, 21 Kanäle, die Stube",
  },
```

## `mini-games.js`, SPIELE

```js
    { id: "channelZap", seite: "zapping", page: "zapping" },
```

## `mini-games.js`, SEIT

```js
    channelZap: "2026-12-22",
```

## `mini-games.js`, TIERS_VORGABE

```js
    // Zapping: neu im Dezember 2026.
    channelZap: 9,
```

## `mini-games.js`, ANSEHBAR

```js
    // gezogen (a, b) und gedrückt (c), der Kern rechnet neu
    channelZap: { fassung: "z1", eingabe: "abc" },
```

## `klang.js`, PLAETZE

```js
    "zapping.klack": { s: "klack" },
    "zapping.schnee": { s: "zisch" },
    "zapping.gut": { s: "hackbrett" },
    "zapping.sieg": { s: "fanfare" },
    "zapping.weg": { s: "krach" },
    "zapping.fauch": { s: "verpuffen" },
    "zapping.tipp": { s: "domino" },
    "zapping.klatsch": { s: "knall" },
    "zapping.glocke": { s: "glocke" },
    "zapping.bass": { s: "pauke" },
    "zapping.takt": { s: "domino" },
    "zapping.melodie": { s: "hackbrett" },
    "zapping.film": { s: "trommelwirbel" },
    "zapping.pause": { s: "harfe" },
    "zapping.aus": { s: "ab" },
    "zapping.summen": { s: "a-summen", schleife: true },
```

## `klang.js`, BEREICH

```js
    channelZap: "zapping",
```

## Noch an ihrem Ort

In `highscore.js` (Titel und Einheit) und in `firestore.rules` (`miniSpiele`) steht `channelZap` weiterhin.
