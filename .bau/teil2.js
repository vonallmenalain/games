
  const kern = kernBauen();
  const K = kern.K;
  const pilot = pilotBauen(kern);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, k) => a + (b - a) * k;
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const STURZ_MS = 1050;          // so lange sieht man das Ende, bevor die Tafel kommt
  const WELLE = 0.3;              // so lange (s) läuft die Welle über das Bild
  const HALT_MS = 70;             // so lange steht das Bild beim Aufprall
  // Was neu ist, steht kurz oben – die ersten Runden lang.
  const HINWEIS = {
    see: "Winter: Das Eis trägt",
    waechte: "Sommer: Der Schnee schmilzt",
    kuehe: "Winter: Die Kühe sind im Stall",
    stufe: "Auf Winter wechseln: Der Schnee wirft dich hoch",
    galerie: "Unter der Galerie: Sommer",
    spalte: "Winter: Eine Schneebrücke",
    ski: "Skischule: im Sommer zu Hause",
    fuder: "Winter: Das Heu ist verfüttert",
    baer: "Winter: Der Bär schläft",
    vorhang: "Sommer: Das Eis wird Wasser",
    bach: "Buckel auf dem Eis: zweimal tippen hüpft",
    lift: "Zwischen die Stangen, dann Winter: hinauf!",
    front: "Wetterfront: Sie wechselt selbst",
  };
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.jahreszeiten", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null,                // der Lauf des Kerns
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der sie stürzte
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    halt: 0,                // so lange (s) steht das Bild noch still
    tipps: [],              // Tipps, die auf ihren Schritt warten (ms ab der Spieluhr)
    maske: 0,               // in welchen Schritten seit der letzten Probe getippt wurde
    ziel: { a: 0, b: 0, c: 0 },
    vor: { x: 0, y: 0 },    // einen Schritt zuvor – fürs Bild dazwischen
    welle: null,            // { t0, x, y, von, nach }
    bildJahr: 0,            // welche Jahreszeit das Bild zeigt
    demo: 0,                // wann vor dem Start die nächste Welle kommt
    seitTipp: 9,
    stoss: 0,
    ansage: null,
    angesagt: new Set(),
    zahlen: [],             // «+10» am Ort
    verlust: null,
    neuling: true,
    runden: 0,
    autopilot: null,
    autopilotArt: {},
    schritt: 0,             // die Phase des Laufs (Umdrehungen)
    stauch: 0, stauchV: 0,  // Feder: gestaucht (−) oder gestreckt (+)
    lehne: 0,
    landete: -9,
    camY: 0,
    camLang: 0,
    camX: 0,
    bildX: 0,
  };

  let shell = null;
  let feld = null;
  let canvas = null;
  let g = null;
  let frame = null;
  let last = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;
  let klSommer = null;
  let klWinter = null;
  let klSchritt = null;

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
  function ton(id, o = {}, pause = 50) {
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }

  // Im Sommer zirpen die Grillen, im Winter geht der Wind; dazu ihre Schritte.
  function kulisseAn() {
    kulisseAus();
    klSommer = klang()?.kulisse?.("jahreszeiten.sommerluft", { laut: 0 }) || null;
    klWinter = klang()?.kulisse?.("jahreszeiten.winterwind", { laut: 0 }) || null;
    klSchritt = klang()?.kulisse?.("jahreszeiten.schritte", { laut: 0 }) || null;
  }
  function kulisseAus() {
    klSommer?.stop();
    klWinter?.stop();
    klSchritt?.stop();
    klSommer = null;
    klWinter = null;
    klSchritt = null;
  }
  function klangTakt() {
    if (!klSommer && !klWinter) return;
    const S = state.S;
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    const w = S.jahr;
    klSommer?.setze?.(0.5);
    klSommer?.laut?.(laeuft ? (w ? 0 : 0.42) : 0.1);
    klWinter?.setze?.(clamp(0.25 + S.v / 40, 0, 1));
    klWinter?.laut?.(laeuft ? (w ? 0.5 : 0.05) : 0.05);
    klSchritt?.setze?.(clamp(S.v / 19, 0, 1));
    klSchritt?.laut?.(laeuft && S.fest && !S.eis ? (w ? 0.22 : 0.4) : 0);
  }

  // ---------------------------------------------------------------------------
  // Teilchen – ein fester Vorrat, der immer wieder gebraucht wird
  // ---------------------------------------------------------------------------
  const TEILE = [];
  for (let i = 0; i < 200; i += 1) TEILE.push({ art: "", x: 0, y: 0, vx: 0, vy: 0, leben: 0, max: 1, r: 0.05, farbe: "#fff", w: 0, dw: 0, g: 0, zieh: 0 });
  let teilNr = 0;
  function teil(art, x, y, vx, vy, leben, r, farbe, schwer = 6, zieh = 1.2) {
    const t = TEILE[teilNr];
    teilNr = (teilNr + 1) % TEILE.length;
    t.art = art; t.x = x; t.y = y; t.vx = vx; t.vy = vy; t.leben = leben; t.max = leben; t.r = r; t.farbe = farbe;
    t.w = Math.random() * TAU; t.dw = (Math.random() - 0.5) * 9; t.g = schwer; t.zieh = zieh;
  }
  const mengeVon = (n) => (ruhig() ? Math.ceil(n / 3) : n);
  const BLUETEN = ["#ff5a5f", "#ffd23f", "#ffffff", "#ff8fb1", "#8a6fe8"];
  function teileTakt(dt) {
    for (const t of TEILE) {
      if (t.leben <= 0) continue;
      t.leben -= dt;
      t.vx -= t.vx * t.zieh * dt;
      t.vy -= t.vy * t.zieh * dt + t.g * dt;
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      t.w += t.dw * dt;
    }
  }
  function schneeStaub(x, y, n, kraft = 1, vx = 0) {
    for (let i = 0; i < mengeVon(n); i += 1) {
      const w = Math.random() * Math.PI;
      teil("schnee", x + (Math.random() - 0.5) * 0.5, y + Math.random() * 0.15, vx + Math.cos(w) * 2.6 * kraft, Math.sin(w) * 3.2 * kraft, 0.35 + Math.random() * 0.45, 0.05 + Math.random() * 0.09, "#ffffff", 9, 1.6);
    }
  }
  function halme(x, y, n) {
    for (let i = 0; i < mengeVon(n); i += 1) {
      teil("bluete", x + (Math.random() - 0.5) * 0.5, y + 0.05, (Math.random() - 0.6) * 3, 1.2 + Math.random() * 2.4, 0.45 + Math.random() * 0.4, 0.05 + Math.random() * 0.04, Math.random() < 0.55 ? "#8fd43f" : BLUETEN[(Math.random() * 5) | 0], 9, 1.4);
    }
  }
  // Was die Welle aufwirbelt: im Winter Flocken, im Sommer Blüten.
  function wellenWirbel(jahr, x, y) {
    const n = mengeVon(34);
    for (let i = 0; i < n; i += 1) {
      const w = (i / n) * TAU + Math.random() * 0.3;
      const v = 12 + Math.random() * 13;
      if (jahr) teil("flocke", x + Math.cos(w) * 0.6, y + Math.sin(w) * 0.6, Math.cos(w) * v + state.S.v * 0.6, Math.sin(w) * v, 0.45 + Math.random() * 0.5, 0.06 + Math.random() * 0.08, "#ffffff", 3, 3.4);
      else teil("bluete", x + Math.cos(w) * 0.6, y + Math.sin(w) * 0.6, Math.cos(w) * v + state.S.v * 0.6, Math.sin(w) * v, 0.45 + Math.random() * 0.5, 0.07 + Math.random() * 0.06, BLUETEN[i % 5], 4, 3.4);
    }
  }

  // ---------------------------------------------------------------------------
  // Ereignisse des Kerns: Ton und Bild
  // ---------------------------------------------------------------------------
  let melodie = 0;
  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "wechsel") {
        welleAb(e.jahr);
        melodie = (melodie + 1) % 5;
        const h = [1, 1.12, 1.26, 1.5, 1.33][melodie];
        if (e.jahr) ton("jahreszeiten.winter", { laut: 0.55, hoehe: h }, 20);
        else ton("jahreszeiten.sommer", { laut: 0.6, hoehe: h * 0.84 }, 20);
        state.seitTipp = 0;
        if (!e.selbst) kids()?.vibrate?.(5);
      } else if (e.art === "wurf") {
        state.stauchV += 5.5 * Math.min(1, e.d + 0.4);
        schneeStaub(e.x, e.y - 0.1, 12, 1.15, S.v * 0.35);
        ton("jahreszeiten.wurf", { laut: e.d > 2 ? 0.75 : 0.42, hoehe: e.d > 2 ? 0.8 : 1.05 }, 60);
        if (e.d > 2) state.stoss = Math.max(state.stoss, 0.35);
      } else if (e.art === "landung") {
        if (e.v > 2.4) {
          state.stauchV -= Math.min(7, e.v * 0.75);
          state.landete = state.zeit;
          if (S.jahr) schneeStaub(e.x, e.y, 5, Math.min(1, e.v / 9), S.v * 0.3);
          else halme(e.x, e.y, 4);
          ton("jahreszeiten.landung", { laut: clamp(e.v / 16, 0.12, 0.5), hoehe: S.jahr ? 0.9 : 1.15 }, 90);
        }
      } else if (e.art === "lohn") {
        state.zahlen.push({ x: e.x, y: e.y + (e.was ? 0.5 : 1.5), t0: state.zeit, was: e.was });
        if (state.zahlen.length > 6) state.zahlen.shift();
        ton(e.was ? "jahreszeiten.kristall" : "jahreszeiten.edelweiss", { laut: 0.6, hoehe: 1 + 0.06 * ((S.blumen + S.kristalle) % 6) }, 30);
        for (let i = 0; i < mengeVon(12); i += 1) {
          const w = (i / 12) * TAU;
          teil(e.was ? "flocke" : "bluete", e.x, e.y, Math.cos(w) * 4 + S.v * 0.5, Math.sin(w) * 4 + 1, 0.5 + Math.random() * 0.3, 0.07, e.was ? "#c9f4ff" : i % 3 ? "#ffffff" : "#ffd23f", 4, 2.4);
        }
        kids()?.vibrate?.(8);
      } else if (e.art === "front") {
        ton("jahreszeiten.front", { laut: 0.6, hoehe: e.jahr ? 0.85 : 1.15 }, 200);
      } else if (e.art === "sturz") sturzBild(e.wie, state.phase === "zuschauen");
    }
  }

  // Die Welle: Von der Hirtin aus wird die andere Jahreszeit.
  function welleAb(nach) {
    const S = state.S;
    // Läuft die letzte Welle noch, laufen beide: Ringe aus Sommer und Winter.
    const alt = state.welle && state.zeit - state.welle.t0 < WELLE ? state.welle : null;
    if (alt) alt.alt = null;
    state.welle = { t0: state.zeit, von: 1 - nach, nach, alt };
    state.bildJahr = nach;
    wellenWirbel(nach, S.x, S.y + 0.8);
    himmelTausch(nach);
  }

  const NASSER_TOD = { see: true, bach: true };
  // Das Ende: Sie prallt zurück, versinkt oder fällt.
  function sturzBild(wie, nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    // In der Aufzeichnung steht, dass hier Schluss war (c, Bit 2).
    // Die Probe gilt für die angebrochenen Schritte mit: Ihre Zeit wird voll.
    if (state.phase === "spiel") {
      const voll = K.EIN * K.TAKT_MS;
      S.ms = (Math.floor(S.ms / voll) + 1) * voll;
      gegner?.takt(state.punkte, probe(2));
    }
    state.endet = state.zeit || 1e-3;
    state.grund = wie;
    const nass = NASSER_TOD[wie], loch = wie === "spalte";
    state.verlust = {
      wie, nass, loch, t0: state.zeit, x: S.x, y: S.y, w: 0,
      vx: nass ? S.v * 0.25 : loch ? S.v * 0.45 : -2.6,
      vy: nass ? -2.2 : loch ? -5 : 5.4,
      dw: nass ? -0.8 : loch ? -3.5 : 5.2,
      ruht: false,
      bis: nass || loch ? (kern.dingBei(S.W, S.x)?.x1 ?? S.x + 1) - 0.55 : 0,
    };
    state.halt = ruhig() ? 0 : HALT_MS / 1000;
    state.stoss = nass || loch ? 0.35 : 0.9;
    if (nass) {
      ton("jahreszeiten.platsch", { laut: 0.85 }, 0);
      const b = kern.boden(S.W, S.x);
      for (let i = 0; i < mengeVon(34); i += 1) teil("tropfen", S.x + (Math.random() - 0.5) * 0.9, b, (Math.random() - 0.4) * 5, 3 + Math.random() * 6.5, 0.6 + Math.random() * 0.4, 0.05 + Math.random() * 0.07, Math.random() < 0.4 ? "#ffffff" : "#7fe3ee", 16, 0.6);
    } else if (loch) ton("jahreszeiten.absturz", { laut: 0.8 }, 0);
    else {
      ton("jahreszeiten.aufprall", { laut: 0.85 }, 0);
      if (wie === "kuehe") ton("jahreszeiten.glocke", { laut: 0.7 }, 0);
      if (S.jahr) schneeStaub(S.x + 0.3, S.y + 0.8, 26, 1.7);
      else halme(S.x + 0.3, S.y + 0.4, 16);
      for (let i = 0; i < mengeVon(7); i += 1) teil("stern", S.x + 0.35, S.y + 1, (Math.random() - 0.5) * 6, 1 + Math.random() * 5, 0.6 + Math.random() * 0.3, 0.11, "#ffd23f", 7, 1);
    }
    kids()?.vibrate?.([30, 40, 60]);
    if (nurBild) return;
    clearStep();
    stepTimer = window.setTimeout(finish, STURZ_MS);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  // Eine Probe für die Aufzeichnung (siehe oben). dazu: 2 nach dem Ende.
  function probe(dazu = 0) {
    const S = state.S;
    state.ziel = {
      a: Math.round(S.x * 10),
      b: Math.round((S.y - kern.boden(S.W, S.x)) * 100),
      c: S.jahr + dazu + 4 * state.maske,
    };
    state.maske = 0;
    return state.ziel;
  }

  function schrittEins(tipp) {
    const S = state.S;
    state.vor.x = S.x;
    state.vor.y = S.y;
    kern.schritt(S, tipp);
    ereignisse(S);
    if (S.punkte !== state.punkte) {
      state.punkte = S.punkte;
      shell.setCount(state.punkte);
    }
  }

  // Ein Tipp gilt in dem Schritt, in dem er geschah: Er wartet mit seiner
  // Zeit (ms auf der Spieluhr), bis die Schritte dort sind.
  function spielTakt(dt) {
    const S = state.S;
    state.rest = Math.min(state.rest + dt * 1000, 400);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      let tipp = false;
      if (state.autopilot) tipp = pilot.tippt(S, state.autopilot);
      if (state.tipps.length && state.tipps[0] <= S.ms + K.TAKT_MS) { state.tipps.shift(); tipp = true; }
      if (tipp) state.maske |= 1 << (S.tick % K.EIN);
      schrittEins(tipp);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) gegner?.takt(state.punkte, probe());
    }
    if (S.aus) state.rest = 0;
  }

  function nebenbei(dt) {
    state.stoss = Math.max(0, state.stoss - dt * 2.6);
    state.seitTipp += dt;
    teileTakt(dt);
    const S = state.S;
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    // Stauchen und Strecken: eine kleine Feder.
    state.stauchV += (-190 * state.stauch - 17 * state.stauchV) * dt;
    state.stauch = clamp(state.stauch + state.stauchV * dt, -0.32, 0.3);
    if (laeuft) {
      if (!S.eis || !S.fest) state.schritt += dt * (1.15 + S.v * 0.105) * (S.fest ? 1 : 0.35);
      state.lehne += ((S.fest ? (S.eis ? 0.05 : 0.2 + S.v * 0.012) : clamp(-S.vy * 0.035, -0.25, 0.3)) - state.lehne) * Math.min(1, dt * 14);
      if (S.fest && S.jahr && Math.random() < dt * 16) schneeStaub(S.x - 0.2, S.y, 1, 0.45, 0);
      hinweise(S);
    } else if (state.phase === "bereit") {
      state.lehne += (0 - state.lehne) * Math.min(1, dt * 8);
      // Vor dem ersten Tipp zeigt sich die Verwandlung schon von selbst.
      if (state.demo && state.zeit >= state.demo) {
        S.jahr = 1 - S.jahr;
        S.P = S.jahr;
        S.y = S.jahr ? K.SCHNEE : 0;
        state.vor.y = S.y;
        state.stauchV += S.jahr ? 6 : -4;
        if (S.jahr) schneeStaub(S.x, S.y, 14, 1.1);
        welleAb(S.jahr);
        state.demo = state.zeit + (S.jahr ? 2.1 : 2.6);
      }
    }
    const V = state.verlust;
    if (V && !V.ruht) {
      if (V.nass) {
        V.vx *= 1 - dt * 3; V.vy += (-1.5 - V.vy) * dt * 4; V.w += V.dw * dt;
        if (Math.random() < dt * 14) teil("blase", V.x + (Math.random() - 0.5) * 0.4, V.y + 0.7, 0, 1.2, 0.7, 0.05 + Math.random() * 0.05, "#e8fbff", -1, 1);
      } else {
        V.vy -= K.G * (V.loch ? 0.8 : 0.95) * dt;
        V.w += V.dw * dt;
      }
      V.x += V.vx * dt;
      // In der Spalte bleibt sie zwischen den Wänden, im See im Becken.
      if (V.bis && V.x > V.bis) { V.x = V.bis; V.vx *= -0.35; }
      V.y += V.vy * dt;
      if (!V.nass && !V.loch) {
        const unten = kern.boden(S.W, V.x) + (S.jahr ? K.SCHNEE : 0);
        if (V.y < unten && V.vy < 0) {
          V.y = unten;
          if (V.vy < -4) { V.vy *= -0.32; V.vx *= 0.5; } else { V.vy = 0; V.vx = 0; V.ruht = true; }
          V.dw = 0;
          V.w = 1.45;
          if (S.jahr) schneeStaub(V.x, V.y, 8, 0.9); else halme(V.x, V.y, 5);
        }
      }
    }
    if (state.zahlen.length && state.zeit - state.zahlen[0].t0 > 1) state.zahlen.shift();
    kameraTakt(dt);
    haarTakt(dt);
    wetterTakt(dt);
  }

  // Was gleich zum ersten Mal kommt, steht kurz oben.
  function hinweise(S) {
    const L = S.W.z;
    for (let i = S.z0; i < L.length && L[i].x0 < S.x + 11; i += 1) {
      const z = L[i];
      if (!z.neu || state.angesagt.has(z.nr)) continue;
      const art = z.art;
      state.angesagt.add(z.nr);
      const schwer = art === "lift" || art === "bach" || art === "front";
      if (state.runden < (schwer ? 12 : 4) && HINWEIS[art]) state.ansage = { text: HINWEIS[art], t0: state.zeit };
    }
  }

  function takt(dt) {
    if (state.halt > 0) { state.halt -= dt; state.zeit += dt * 0.02; return; }
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Nach dem Sturz läuft die Uhr weiter, und die Aufzeichnung hält den
    // letzten Ort fest: So sieht man das Ende beim Zuschauen so lange wie
    // damals, bevor die Tafel kommt.
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      gegner?.takt(state.punkte, probe(2));
    }
    nebenbei(dt);
    klangTakt();
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    messen();
    takt(dt);
    zeichnen();
    vorratTakt();
  }
