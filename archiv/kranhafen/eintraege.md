# Kranhafen: die Einträge von früher

Was in den gemeinsamen Dateien über dieses Spiel stand. Zum Zurückholen kommt jedes Stück wieder an seinen Ort (`archiv/README.md`).

## `scripts/seiten-bauen.mjs`, SPIELE

```js
  {
    seite: "kranhafen", spiel: "craneHarbor", page: "harbor", js: "kranhafen.js",
    titel: "Kranhafen", buehne: { id: "kh-stage", klasse: "cm-stage kh-stage" },
    text: "Kranhafen: Der Container pendelt am Kran – tippe im richtigen Moment und stapel ihn auf das fahrende Schiff. Jedes Schiff bringt einen Auftrag: Hochhaus, Treppe, Sortieren, Eilfracht, Gefahrgut.",
    baut: "der Hafen mit dem Kran",
  },
```

## `mini-games.js`, SPIELE

```js
    { id: "craneHarbor", seite: "kranhafen", page: "harbor" },
```

## `mini-games.js`, SEIT

```js
craneHarbor: "2026-10-24", 
```

## `mini-games.js`, TIERS_VORGABE

```js
craneHarbor: 1, 
```

## `mini-games.js`, ANSEHBAR_ZUEGE

```js
    craneHarbor: { fassung: "z2" },
```

## `mini-games.js`, ZUSCHAUBAR

```js
    craneHarbor: { zug: true },
```

## `klang.js`, PLAETZE

```js
    "kranhafen.los": { d: "kranhafen-los" },
    "kranhafen.aufsetzen": { d: "kranhafen-aufsetzen" },
    "kranhafen.wasser": { d: "platsch" },
    "kranhafen.ambient": { d: "kranhafen-ambient", schleife: true },
```

## `klang.js`, BEREICH

```js
craneHarbor: "kranhafen", 
```

## Noch an ihrem Ort

In `highscore.js` (Titel und Einheit) und in `firestore.rules` (`miniSpiele`) steht `craneHarbor` weiterhin.

## scripts/check-zuschauen.mjs – Bot, Bild und RAUS

```js
  craneHarbor: ({ raus, seed }) => {
    let r = seed;
    const zufall = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
    // Ein Ziel neben der Mitte – oder genau die Mitte (dort rastet "perfekt" ein).
    const neu = () => { const z = (zufall() - 0.5) * 20; return Math.abs(z) < 3 ? 0 : z; };
    let ziel = neu();
    const host = document.querySelector(".cm-stage") || document.body;
    const tick = () => {
      const K = window.LernappKranhafen;
      const st = K.state;
      if (window.LernappLiveSpiel.istFertig() || st.phase === "ende" || st.phase === "zuschauen") return;
      requestAnimationFrame(tick);
      if (st.phase !== "spiel") return;
      // Wo der Container landen würde, liesse man ihn jetzt los – auf einen
      // Platz, auf den er gehört.
      const v = K.vorhersage();
      if (!v) return;
      const tippen = st.kisten >= raus ? v.daneben : !v.daneben && v.passt && Math.abs(v.ende - ziel) < 1.2;
      if (!tippen) return;
      ziel = neu();
      host.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    };
    requestAnimationFrame(tick);
  },

  craneHarbor: () => {
    // Die Container auf dem Schiff unter dem Kran, je Stellplatz, in
    // Hundertstel – so genau, wie der Zug sie trägt.
    const st = window.LernappKranhafen.state;
    return { punkte: st.punkte, kisten: st.kisten, schiff: st.schiffNr, verpatzt: st.schiff.verpatzt, stapel: st.stapel.map((k) => `${k.spalte}:${Math.round(k.off * 100)}`) };
  },

craneHarbor: [3, 12, 24]
```
