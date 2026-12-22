
  const kern = kernBauen();
  const K = kern.K;
  const pilot = pilotBauen(kern);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const sanft = (u) => { const v = clamp(u, 0, 1); return v * v * (3 - 2 * v); };
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const ENDE_MS = 1250;           // so lange sieht man das Glas springen, bevor die Tafel kommt
  const FINGER = 1.2;             // so viel weiter als der Finger geht die Perle
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.kaleidoskop", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  // Die Gläser: je Stufe fünf Farben (dunkel, drei kräftige, hell), wie gross
  // die Scherben im Muster sind (gross), wie viel Zierat darüberliegt (zier)
  // und die Farbe der Spiegelbilder (bild).
  // f: fünf Farben, von tief bis blass; gross: wie fein das Glas ist; zier:
  // wie viel darin liegt; bild: die Farbe der Spiegelbilder; still: wie viel
  // Licht im Spiel dahinter bleibt (warmes Glas weniger, die Scherben sind rot).
  const GLAS = [
    { name: "Tiefsee", f: ["#032d55", "#0085ad", "#1fd6c2", "#3750dd", "#c6fff5"], gross: 0.6, zier: 0.9, bild: "#b8fff4" },
    { name: "Kirchenfenster", f: ["#10248a", "#d0142c", "#ffb703", "#1f6bff", "#fff3cf"], gross: 0.62, zier: 0.75, bild: "#bcd6ff", still: 0.85 },
    { name: "Rosen", f: ["#5a0b46", "#ea2077", "#ff86b2", "#8f35e0", "#ffe6f2"], gross: 0.66, zier: 1, bild: "#ffd0e6", still: 0.75 },
    { name: "Eis", f: ["#0d2f74", "#3fb0f0", "#b4e8ff", "#7a6cf0", "#ffffff"], gross: 0.8, zier: 0.35, bild: "#d8f1ff" },
    { name: "Jade", f: ["#0b4030", "#1d9e64", "#b8e05a", "#0c7c93", "#fbffd8"], gross: 0.76, zier: 0.9, bild: "#dcffc4" },
    { name: "Abendrot", f: ["#241a68", "#7a4bf0", "#ff6d9e", "#ffb35a", "#fff5e2"], gross: 0.64, zier: 0.7, bild: "#e3d2ff" },
    { name: "Pfau", f: ["#03464a", "#0fb59a", "#1e74ff", "#f0be3c", "#d9fff2"], gross: 0.72, zier: 1, bild: "#b6fff0" },
    { name: "Nordlicht", f: ["#0a2c50", "#15cf98", "#8df293", "#7d52ff", "#eafff6"], gross: 0.54, zier: 0.8, bild: "#c8ffdf" },
    { name: "Glut", f: ["#3d0a12", "#d8420a", "#ffa72e", "#7a1a5e", "#fff2bd"], gross: 0.7, zier: 0.55, bild: "#ffe0a8", still: 0.62 },
    { name: "Gold", f: ["#191426", "#c8920e", "#56508e", "#ffd766", "#ffffff"], gross: 0.6, zier: 1, bild: "#fff0bd", still: 0.75 },
    { name: "Herbst", f: ["#4a1c06", "#d9660c", "#ffc03a", "#6d2a4e", "#ffe9b8"], gross: 0.56, zier: 0.6, bild: "#ffd9ae", still: 0.7 },
    { name: "Regenbogen", f: ["#5b21d6", "#ff2d55", "#ffd60a", "#0fb8ff", "#eaffea"], gross: 0.58, zier: 0.85, bild: "#e6f0ff" },
  ];
  const glasVon = (n) => GLAS[(n - 1) % GLAS.length];

  // Was die neue Stufe bringt – steht bei der Verwandlung in der Mitte.
  const NEUES = {
    vier: "Vier Perlen", zeiger: "Der Zeiger dreht sich", sechs: "Sechs Perlen", pendel: "Das Pendel schwingt",
    welle: "Wellen – durch die Lücken", dreh: "Die Spiegel drehen sich", acht: "Acht Perlen, Spiegelscherben",
    kette: "Scherbenketten", aussen: "Ein Zeiger vom Rand", schief: "Schiefe Wellen – eine Lücke passt allen", zwei: "Zwei Zeiger",
  };

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null,                // der Lauf des Kerns
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der die Runde endete
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    k: 1,                   // beim Zuschauen: wie weit zwischen zwei Schritten
    vor: { x: 0, y: 0, t: 0, n: 1 }, // der Schritt zuvor
    ox: 0, oy: 0,           // wo die Perle im Bild ist (Einheiten)
    ot: 0,                  // die Zeit der Stufe im Bild (ms)
    zx: 0, zy: 0,           // wohin die Hand sie will
    teile: [],              // Glitzer und Glassplitter
    wellen: [],             // Ringe
    zettel: [],             // «+8»
    ruck: 0,                // Rütteln (0 … 1)
    halt: 0,                // kurzes Einfrieren (s)
    neuling: true,
    beruehrung: false,
    autopilot: null,
    autopilotArt: {},
    knappTon: 0,
    schwung: 0,             // letzter Durchgang des Pendels (Klang)
  };

  let shell = null;
  let feld = null;
  let canvas = null;
  let g = null;
  let rahmen = null;        // die Leinwand mit dem Messingring
  let glas = null;          // das Glas (WebGL oder gemalt)
  let frame = null;
  let last = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;
  let klRaum = null;

  // Finger und Maus. Der Finger zieht relativ: Wo er aufsetzt, bleibt die
  // Perle, wo sie ist; am Rand bleibt sie stehen und kommt beim Umkehren
  // sofort zurück.
  const zeiger = { id: null, x: 0, y: 0, maus: false };
  const tasten = new Set();
  const tv = { x: 0, y: 0 };      // Schwung der Pfeiltasten (Einheiten je s)

  function clearStep() {
    if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; }
  }

  function stopLoop() {
    if (frame) { window.cancelAnimationFrame(frame); frame = null; }
  }

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map();
  function ton(id, o = {}, pause = 60) {
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }

  function kulisseAn() {
    kulisseAus();
    klRaum = klang()?.kulisse?.("kaleidoskop.raum", { laut: 0.34 }) || null;
    klRaum?.setze?.(0.35);
  }

  function kulisseAus() {
    klRaum?.stop();
    klRaum = null;
  }

  // Die Steine klingen eine Tonleiter hinauf, jede Stufe in ihrer Tonart.
  const LEITER = [0, 2, 4, 7, 9, 12, 14, 16];
  const GRUND = [69, 67, 72, 74, 65, 69, 71, 67, 72, 64, 69, 74];
  const note = (n, i) => GRUND[(n - 1) % GRUND.length] + LEITER[Math.min(LEITER.length - 1, i)];

  // ---------------------------------------------------------------------------
  // Glitzer, Splitter, Ringe, Zettel – in Einheiten des Runds. Die Liste ist
  // gedeckelt, tote Teile werden wiederverwendet.
  // ---------------------------------------------------------------------------
  const TEILE_MAX = 170;
  function teil(x, y, vx, vy, leben, r, farbe, art = 0) {
    let p = null;
    const T = state.teile;
    if (T.length < TEILE_MAX) { p = {}; T.push(p); } else {
      for (let i = 0; i < T.length; i += 1) if (T[i].t >= T[i].leben) { p = T[i]; break; }
      if (!p) p = T[(Math.random() * T.length) | 0];
    }
    p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.t = 0; p.leben = leben; p.r = r; p.farbe = farbe; p.art = art;
    p.w = Math.random() * TAU; p.vw = (Math.random() - 0.5) * 9;
  }
  function funken(x, y, n, farben, kraft = 1, art = 0) {
    for (let i = 0; i < n; i += 1) {
      const w = Math.random() * TAU, v = (50 + Math.random() * 230) * kraft;
      teil(x, y, Math.cos(w) * v, Math.sin(w) * v, 0.35 + Math.random() * 0.5, art ? 5 + Math.random() * 11 : 2 + Math.random() * 4, farben[i % farben.length], art);
    }
  }
  function ring(x, y, farbe, r1 = 90, dauer = 0.5, breit = 4) {
    if (state.wellen.length > 12) state.wellen.shift();
    state.wellen.push({ x, y, farbe, r1, dauer, breit, t: 0 });
  }
  function teileTakt(dt) {
    const T = state.teile;
    const zieh = 1 - Math.min(1, dt * 2.4);
    for (let i = 0; i < T.length; i += 1) {
      const p = T[i];
      if (p.t >= p.leben) continue;
      p.t += dt;
      p.vx *= zieh; p.vy *= zieh;
      if (p.art) p.vy -= 520 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.w += p.vw * dt;
    }
    const L = state.wellen;
    for (let i = L.length - 1; i >= 0; i -= 1) { L[i].t += dt; if (L[i].t >= L[i].dauer) L.splice(i, 1); }
    const Z = state.zettel;
    for (let i = Z.length - 1; i >= 0; i -= 1) { Z[i].t += dt; if (Z[i].t > 1.1) Z.splice(i, 1); }
    state.ruck = Math.max(0, state.ruck - dt * 2.6);
  }

  // ---------------------------------------------------------------------------
  // Was der Kern meldet – im Spiel und beim Zuschauen dasselbe
  // ---------------------------------------------------------------------------
  const STEIN = ["#5dffd0", "#d6fff2", "#ffffff", "#25d9a6"];
  const ROT = ["#ff3d55", "#ff8a96", "#ffffff", "#c40f2e"];

  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "stein") {
        ton("kaleidoskop.stein", { laut: 0.62, note: note(S.ereignis.length > 1 ? S.n - 1 : S.n, e.i - 1) }, 0);
        funken(e.x, e.y, 12, STEIN);
        ring(e.x, e.y, "120, 255, 214", 84, 0.45, 4);
        state.zettel.push({ x: e.x, y: e.y, t: 0, text: `+${e.punkte}` });
        glas?.puls(e.x, e.y);
        kids()?.vibrate?.(8);
      } else if (e.art === "klack") {
        klack(S);
      } else if (e.art === "stufe") {
        gemeldet.clear();
      } else if (e.art === "aus") schluss(e, state.phase === "zuschauen");
    }
  }

  // Die Verwandlung: Was da war, zerspringt zu Glitzer, das Rohr dreht sich.
  function klack(S) {
    ton("kaleidoskop.klack", { laut: 0.75 }, 0);
    ton("kaleidoskop.muster", { laut: 0.5, verzoegerung: 0.12 }, 0);
    ton("kaleidoskop.dreh", { laut: 0.5 }, 0);
    kids()?.vibrate?.([12, 40, 18]);
    const alt = S.alt;
    const t = S.altT / 1000;
    for (const G of alt.G) {
      if (t < G.t0 || t > G.t1) continue;
      gefahrOrte(G, t, (x, y) => funken(x, y, 5, ROT, 0.9, 1));
    }
    if (!ruhig()) state.ruck = 0.35;
    glas?.klack(S.alt, S.st);
  }

  // Die Runde ist aus: Eine Scherbe hat eine Perle getroffen – das Glas
  // springt, von jeder Perle aus, genau gespiegelt. Oder das Licht ging aus.
  function schluss(e, nurBild = false) {
    if (state.endet) return;
    state.endet = state.zeit || 1e-3;
    state.grund = e.grund;
    if (e.grund === "dunkel") {
      ton("kaleidoskop.dunkel", { laut: 0.6 }, 0);
    } else {
      ton("kaleidoskop.treffer", { laut: 0.95 }, 0);
      ton("kaleidoskop.schlag", { laut: 0.55 }, 0);
      risseBauen(e);
      if (!ruhig()) state.ruck = 1;
      state.halt = 0.07;
    }
    glas?.bruch(e);
    kids()?.vibrate?.([30, 40, 70]);
    if (nurBild) return;
    zeiger.id = null;
    tasten.clear();
    clearStep();
    stepTimer = window.setTimeout(finish, ENDE_MS);
  }

  // Klänge, die an der Zeit hängen: eine Scherbe meldet sich, das Pendel
  // geht durch, das Licht wird knapp.
  const gemeldet = new Set();
  function klangTakt() {
    const S = state.S;
    if (!S || state.endet || S.lage !== "lauf" || (state.phase !== "spiel" && state.phase !== "zuschauen")) return;
    const t = state.ot / 1000;
    for (const G of S.st.G) {
      if (G.takt === undefined && t >= G.an && t < G.t1 && !gemeldet.has(G)) {
        gemeldet.add(G);
        if (t - G.an < 0.3) {
          if (G.art === "splitter") ton("kaleidoskop.scherbe", { laut: 0.32, hoehe: 0.9 + Math.random() * 0.3 }, 90);
          else if (G.art === "welle") ton("kaleidoskop.welle", { laut: 0.5 }, 0);
          else if (G.art === "kette") ton("kaleidoskop.kette", { laut: 0.32 }, 0);
          else ton("kaleidoskop.zeiger", { laut: 0.4 }, 0);
        }
      }
      if (G.art === "pendel" && t > G.t0) {
        const h = Math.floor((2 * (t - G.t0)) / G.T + 0.5);
        if (h !== state.schwung) { state.schwung = h; ton("kaleidoskop.schwung", { laut: 0.3 }, 200); }
      }
    }
    if (S.licht < 3000) {
      const s = Math.ceil(S.licht / 750);
      if (s !== state.knappTon) { state.knappTon = s; ton("kaleidoskop.knapp", { laut: 0.3, hoehe: 1.3 - s * 0.08 }, 0); }
    } else state.knappTon = 0;
  }

  // ---------------------------------------------------------------------------
  // Wohin die Hand die Perle will
  // ---------------------------------------------------------------------------
  function handTakt(dt) {
    let x = 0, y = 0;
    for (const t of tasten) { if (t === "l") x -= 1; else if (t === "r") x += 1; else if (t === "o") y += 1; else y -= 1; }
    const l = Math.hypot(x, y) || 1;
    const f = Math.min(1, dt * 16);
    tv.x += ((x / l) * 560 - tv.x) * f;
    tv.y += ((y / l) * 560 - tv.y) * f;
    if (tasten.size || Math.abs(tv.x) + Math.abs(tv.y) > 12) zielSetzen(state.zx + tv.x * dt, state.zy + tv.y * dt);
  }

  function zielSetzen(x, y) {
    const d = Math.hypot(x, y);
    const f = d > K.RP ? K.RP / d : 1;
    state.zx = x * f; state.zy = y * f;
  }

  const hand = { x: 0, y: 0 };
  function zielLesen() {
    if (state.autopilot) {
      const z = pilot.ziel(state.S, state.autopilot);
      state.zx = z.x; state.zy = z.y;
    }
    hand.x = state.zx; hand.y = state.zy;
    return hand;
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function merkeVor(S) {
    const V = state.vor;
    V.x = S.x; V.y = S.y; V.t = S.t; V.n = S.n;
  }

  function nachSchritt(S) {
    ereignisse(S);
    if (S.punkte !== state.punkte) {
      state.punkte = S.punkte;
      shell.setCount(state.punkte);
    }
  }

  function spielTakt(dt) {
    const S = state.S;
    handTakt(dt);
    state.rest = Math.min(state.rest + dt * 1000, 400);
    while (state.rest >= K.TAKT_MS && S.lage !== "aus") {
      state.rest -= K.TAKT_MS;
      merkeVor(S);
      kern.schritt(S, zielLesen());
      gegner?.takt(S.punkte, { a: S.x, b: S.y, c: kern.lageC(S) });
      nachSchritt(S);
    }
    if (S.lage === "aus") { state.rest = 0; state.ox = S.x; state.oy = S.y; state.ot = S.t; return; }
    // Im Bild steht die Perle schon dort, wo der nächste Schritt sie liest.
    if (state.autopilot) {
      const f = state.rest / K.TAKT_MS;
      state.ox = state.vor.x + (S.x - state.vor.x) * f; state.oy = state.vor.y + (S.y - state.vor.y) * f;
      state.ot = S.t - (1 - f) * K.TAKT_MS;
      if (S.lage === "lauf" && state.ot < 0) state.ot = 0;
    } else {
      const p = kern.zug(S.x, S.y, state.zx, state.zy, (K.V * Math.max(4, state.rest)) / K.TAKT_MS);
      state.ox = p.x; state.oy = p.y;
      state.ot = S.t + state.rest;
      if (S.lage === "klack" && state.ot > 0) state.ot = 0;
    }
    // In ruhigen Bildern vorarbeiten: das nächste Stück der Stufe.
    if (dt < 0.03) kern.vorarbeiten(S);
  }

  function takt(dt) {
    if (state.halt > 0) { state.halt -= dt; dt *= 0.05; }
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Ist die Runde aus, hält die Aufzeichnung den letzten Ort fest: So sieht
    // man das Ende beim Zuschauen so lange wie damals, bevor die Tafel kommt.
    else if (state.phase === "spiel") {
      const S = state.S;
      S.ms += dt * 1000;
      gegner?.takt(state.punkte, { a: S.x, b: S.y, c: kern.lageC(S) });
    } else if (state.phase === "bereit") {
      // Vor dem Start wiegt sich die Perle ein wenig: Man sieht, dass das
      // Spiegelbild gespiegelt mitgeht.
      const w = ruhig() ? 0 : Math.min(1, state.zeit * 1.5) * 13;
      state.ox = state.S.x + w * Math.sin(state.zeit * 2.1); state.oy = state.S.y + w * 0.7 * Math.sin(state.zeit * 3.3);
    }
    teileTakt(dt);
    spurTakt(dt);
    glas?.takt(dt);
    klangTakt();
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const echt = (now - last) / 1000;
    const dt = clamp(echt, 0, 0.05);
    last = now;
    messen();
    takt(dt);
    zeichnen();
    glas?.guete(echt);
  }
