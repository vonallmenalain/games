# Fischteich: die Einträge von früher

Was in den gemeinsamen Dateien über dieses Spiel stand. Zum Zurückholen kommt jedes Stück wieder an seinen Ort (`archiv/README.md`).

## `scripts/seiten-bauen.mjs`, SPIELE

```js
  {
    seite: "fischteich", spiel: "fishPond", page: "pond", js: "fischteich.js",
    titel: "Fischteich", buehne: { id: "ft-stage", klasse: "cm-stage ft-stage" },
    text: "Fischteich: Tippe jeden Fisch an, bevor er davonschwimmt – wer zuerst kam, geht zuerst.",
    baut: "der Teich mit den Fischen",
  },
```

## `mini-games.js`, SPIELE

```js
    { id: "fishPond", seite: "fischteich", page: "pond" },
```

## `mini-games.js`, SEIT

```js
fishPond: "2026-09-20", 
```

## `mini-games.js`, ANSEHBAR_ZUEGE

```js
    // Fassung z3: Seit Dezember 2026 ein Strom, in dem zuerst geht, wer zuerst kam; Gefangene tauchen weg,
    // und wer einen entwischen lässt, ist raus. Die Züge sind die Fänge – b die lückenlos gefangenen ab dem
    // ersten, a die danach als Bits, c was (0 Fang, 1 weg, 2 Fisch b entwischt); die Fische schwimmen beim
    // Zuschauen aus der Saat auf denselben Bahnen (fischteich.js, meldeZug).
    fishPond: { fassung: "z3" },
```

## `mini-games.js`, ZUSCHAUBAR

```js
    fishPond: { zug: true },
```

## `klang.js`, PLAETZE

```js
    "fischteich.fisch": { s: "blubb" },
    "fischteich.teich": { d: "fischteich-teich", schleife: true },
```

## `klang.js`, BEREICH

```js
fishPond: "fischteich", 
```

## Noch an ihrem Ort

In `highscore.js` (Titel und Einheit) und in `firestore.rules` (`miniSpiele`) steht `fishPond` weiterhin.

## scripts/check-zuschauen.mjs – Bot, Bild und RAUS

```js
  // Fängt, wer gerade im Teich ist – zuerst den, der als nächster geht –,
  // und hört nach raus Fängen auf: Der nächste entwischt.
  fishPond: ({ raus }) => {
    let getippt = 0;
    let warte = 0;
    const tick = () => {
      const F = window.LernappFischteich;
      const st = F.state;
      if (window.LernappLiveSpiel.istFertig() || st.phase === "over" || st.phase === "zuschauen") return;
      requestAnimationFrame(tick);
      if (st.phase !== "play" || performance.now() < warte || getippt >= raus) return;
      warte = performance.now() + 120;
      const t = F.zeit();
      const frei = st.fische.filter((f) => !f.gefangen && f.tIn + 0.2 <= t && t < f.tWeg - 0.1).sort((a, b) => a.tWeg - b.tWeg)[0];
      if (!frei) return;
      getippt += 1;
      frei.node.click();
    };
    requestAnimationFrame(tick);
  },

  // Welche Fische gefangen sind (ihre Nummern im Strom) und woran die Runde
  // endete – die Bahnen kommen bei beiden aus derselben Saat.
  fishPond: () => {
    const st = window.LernappFischteich.state;
    const ende = st.ende && st.ende.art !== "zeit" ? `${st.ende.art}#${st.ende.nr}` : "";
    return { punkte: st.punkte, gefangen: (st.strom?.fische || []).filter((f) => f.gefangen).map((f) => f.nr).join(","), ende };
  },

fishPond: [2, 9, 16]
```
