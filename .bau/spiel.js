
  const kern = kernBauen();
  const { K } = kern;
  const pilot = pilotBauen(kern);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, k) => a + (b - a) * k;
  const weich = (k) => { const x = clamp(k, 0, 1); return x * x * (3 - 2 * x); };
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const ENDE_MS = 1150;           // so lange sieht man das Ende, bevor die Tafel kommt
  const FASSUNG = "m1";
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.motte", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const TEILE = 220;              // Zierfunken, Flügelstaub, Asche – wiederverwendet
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null,                // der Lauf des Kerns
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der die Runde endete
    dauer: 0,               // die Spielzeit (ms), zu der sie endete
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    mx: 0, my: K.START_Y,   // wo die Motte im Bild ist (Einheiten)
    zx: 0, zy: K.START_Y,   // wohin sie will
    vx: 0, vy: 0,           // wie schnell sie im Bild fliegt (geglättet, Einheiten je s)
    blick: -Math.PI / 2,    // wohin sie schaut
    neig: 0,                // wie sehr sie zur Seite kippt (-1 … 1)
    schlag: 0,              // der Flügelschlag (Phase)
    staub: 0,
    nah: 0,                 // wie nah am Feuer (0 … 1), geglättet – fürs Licht und den Klang
    ringLicht: [0, 0, 0, 0],// wie hell jeder Lichtkreis leuchtet
    gold: 0,                // wie sehr die Goldglut gerade leuchtet (0 … 1)
    stufe: 0,               // welche Farbe das Feuer hat (Zahl der Goldgluten)
    farbK: 1,               // wie weit der Wechsel zur neuen Farbe ist
    flacker: 1, flackZiel: 1,
    ruck: 0,                // Rütteln
    zoom: 0,
    puls: 0,                // kurzer Lichtstoss, wenn das Feuer Funken wirft
    wellen: [],             // Ringe, die sich ausbreiten
    zettel: [],             // «+38» am Ort
    hinweis: null,          // { text, bis }
    gezeigt: new Set(),     // welche Hinweise schon da waren
    goldVon: 0,             // der Stand der Tausendstelpunkte zu Beginn der Goldglut
    neuling: true,
    beruehrung: false,
    autopilot: null,
    teile: { n: 0, x: new Float32Array(TEILE), y: new Float32Array(TEILE), vx: new Float32Array(TEILE), vy: new Float32Array(TEILE), t: new Float32Array(TEILE), l: new Float32Array(TEILE), g: new Float32Array(TEILE), art: new Uint8Array(TEILE) },
  };

  let shell = null;
  let feld = null;
  let canvas = null;        // die Szene (WebGL, sonst 2D)
  let hud = null;           // Namen und Hinweise (2D, meist leer)
  let g = null;             // der Stift dazu
  let frame = null;
  let last = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;
  let klFeuer = null, klNacht = null, klFluegel = null, klWind = null;
  // Der Zeiger: Der Finger schiebt (seit seinem letzten Ort), die Maus führt.
  const zeiger = { id: null, x: 0, y: 0, maus: false, ox: 0, oy: 0 };
  const FINGER = 1.2;             // so viel weiter als der Finger geht die Motte
  const tasten = new Set();
  let tastVx = 0, tastVy = 0;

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
    klNacht = klang()?.kulisse?.("motte.nacht", { laut: 0.35 }) || null;
    klFeuer = klang()?.kulisse?.("motte.feuer", { laut: 0.4 }) || null;
    klFluegel = klang()?.kulisse?.("motte.fluegel", { laut: 0.12 }) || null;
    klFeuer?.setze?.(0.4);
  }
  function kulisseAus() {
    klNacht?.stop(); klFeuer?.stop(); klFluegel?.stop(); klWind?.stop();
    klNacht = null; klFeuer = null; klFluegel = null; klWind = null;
  }
  // Das Feuer prasselt lauter, je näher die Motte ist, und ihre Flügel summen
  // höher – man hört, wie viel es gerade gibt.
  function klangTakt() {
    if (!klFeuer) return;
    const S = state.S;
    const aus = state.endet ? 0.35 : 1;
    const f = kern.flammeBei(S.W, S.ms);
    const flamme = f && S.ms >= f.tF && S.ms < f.tE ? 1 : 0;
    klFeuer.setze?.(clamp(0.25 + 0.6 * state.nah + flamme * 0.5, 0, 1));
    klFeuer.laut((0.3 + 0.5 * state.nah + 0.5 * flamme) * aus);
    klFluegel?.setze?.(0.25 + 0.65 * state.nah);
    klFluegel?.laut((state.endet ? 0 : 0.1 + 0.18 * state.nah));
    klNacht?.laut(0.38 * (1 - 0.7 * state.nah));
    let wind = 0;
    for (const b of S.W.winde) wind = Math.max(wind, kern.windStaerke(b, S.ms));
    if (wind > 0 && !klWind) { klWind = klang()?.kulisse?.("motte.wind", { laut: 0 }) || null; klWind?.setze?.(0.7); }
    klWind?.laut(0.7 * wind * aus);
    if (!wind && klWind) { klWind.stop(); klWind = null; }
  }

  // ---------------------------------------------------------------------------
  // Zierde: Funken, Staub, Asche, Ringe. Nach Math.random, nie gefährlich.
  // Arten: 0 Zierfunke (klein, dunkelrot), 1 Flügelstaub, 2 Asche, 3 Gold, 4 Glut
  // ---------------------------------------------------------------------------
  function teil(art, x, y, vx, vy, leben, gross) {
    const T = state.teile;
    let i = T.n;
    if (i >= TEILE) { i = (Math.random() * TEILE) | 0; } else T.n += 1;
    T.x[i] = x; T.y[i] = y; T.vx[i] = vx; T.vy[i] = vy; T.t[i] = 0; T.l[i] = leben; T.g[i] = gross; T.art[i] = art;
  }
  function streue(art, x, y, n, kraft, leben, gross) {
    for (let i = 0; i < n; i += 1) {
      const w = Math.random() * TAU, v = (0.25 + 0.75 * Math.random()) * kraft;
      teil(art, x, y, Math.cos(w) * v, Math.sin(w) * v, leben * (0.6 + 0.7 * Math.random()), gross * (0.6 + 0.8 * Math.random()));
    }
  }
  function welle(x, y, r0, r1, dauer, breit, r, gg, b, a = 1) {
    if (state.wellen.length > 14) state.wellen.shift();
    state.wellen.push({ x, y, r0, r1, dauer, breit, r, g: gg, b, a, t: 0 });
  }
  function teileTakt(dt) {
    const T = state.teile;
    for (let i = T.n - 1; i >= 0; i -= 1) {
      T.t[i] += dt;
      if (T.t[i] >= T.l[i]) {
        const j = T.n - 1;
        T.n = j;
        T.x[i] = T.x[j]; T.y[i] = T.y[j]; T.vx[i] = T.vx[j]; T.vy[i] = T.vy[j]; T.t[i] = T.t[j]; T.l[i] = T.l[j]; T.g[i] = T.g[j]; T.art[i] = T.art[j];
        continue;
      }
      const b = 1 - dt * (T.art[i] === 1 ? 2.4 : 1.6);
      T.vx[i] *= b; T.vy[i] *= b;
      T.x[i] += T.vx[i] * dt; T.y[i] += T.vy[i] * dt;
    }
    const W = state.wellen;
    for (let i = W.length - 1; i >= 0; i -= 1) { W[i].t += dt; if (W[i].t >= W[i].dauer) W.splice(i, 1); }
    const Z = state.zettel;
    for (let i = Z.length - 1; i >= 0; i -= 1) { Z[i].t += dt; if (Z[i].t > 1.4) Z.splice(i, 1); }
  }

  // Ein Satz für Neulinge, beim ersten Mal, am Ort.
  function hinweis(id, text, sek = 2.6) {
    if (!state.neuling || state.gezeigt.has(id)) return;
    state.gezeigt.add(id);
    state.hinweis = { text, von: state.zeit, bis: state.zeit + sek };
  }

  // ---------------------------------------------------------------------------
  // Was der Kern meldet – im Spiel und beim Zuschauen dasselbe
  // ---------------------------------------------------------------------------
  const NOTE = [79, 74, 71, 67];  // die Saite je Lichtkreis, innen am höchsten
  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "ring") {
        // Nur hinein klingt es – und jeder Kreis eine Stufe höher.
        if (e.nach < e.von) ton("motte.kreis", { laut: 0.3 + 0.06 * (3 - e.nach), note: NOTE[e.nach] }, 160);
      } else if (e.art === "kranz" || e.art === "mauer") {
        state.puls = Math.max(state.puls, 1);
        ton("motte.funken", { laut: 0.42, hoehe: 0.9 + Math.random() * 0.2 }, 120);
        streue(0, 0, 0, 7, 260, 0.7, 5);
      } else if (e.art === "spirale" || e.art === "rosette") {
        state.puls = Math.max(state.puls, 0.45);
        ton("motte.funken", { laut: 0.28, hoehe: 1.05 + Math.random() * 0.45 }, 200);
      } else if (e.art === "zielt") {
        ton("motte.zielt", { laut: 0.34, hoehe: 1.05 }, 200);
        hinweis("zielt", "Der rosa Strahl zielt auf dich – weg da!");
      } else if (e.art === "faecher") {
        state.puls = Math.max(state.puls, 0.8);
        ton("motte.funken", { laut: 0.55, hoehe: 1.5 }, 60);
      } else if (e.art === "warnung") {
        ton("motte.warnung", { laut: 0.7 }, 0);
        hinweis("flamme", "Gleich schiesst eine Stichflamme hoch – hinaus aus dem roten Kreis!", 2.4);
      } else if (e.art === "stichflamme") {
        ton("motte.stichflamme", { laut: 0.95 }, 0);
        state.puls = 2.2;
        ruetteln(1);
        welle(0, 0, 90, 620, 0.75, 26, 1, 0.75, 0.45, 0.8);
        streue(4, 0, 0, 34, 900, 1.1, 9);
        kids()?.vibrate?.(18);
      } else if (e.art === "glut") {
        ton("motte.glut", { laut: 0.55 }, 0);
        state.goldVon = S.goldSum;
        state.stufe += 1;
        state.farbK = 0;
        welle(0, 0, 300, 40, 0.5, 14, 1, 0.8, 0.3, 0.7);
        hinweis("glut", "Jetzt hinein – die Goldglut gibt doppelte Punkte!", 2.6);
      } else if (e.art === "glutaus") {
        const mehr = Math.floor(S.goldSum / 1000) - Math.floor(state.goldVon / 1000);
        if (mehr > 0) state.zettel.push({ x: S.x, y: S.y, t: 0, text: `+${mehr}` });
      } else if (e.art === "wurf") {
        ton("motte.funken", { laut: 0.45, hoehe: 0.62 }, 0);
        hinweis("scheit", "Das Scheit platzt gleich – Abstand!");
      } else if (e.art === "platzt") {
        ton("motte.platzt", { laut: 0.6, hoehe: 0.72 }, 60);
        welle(e.x, e.y, 10, 130, 0.35, 12, 1, 0.7, 0.35, 0.9);
        streue(4, e.x, e.y, 14, 420, 0.6, 7);
        ruetteln(0.25);
      } else if (e.art === "wind") {
        hinweis("wind", "Der Wind drückt alle Funken zur Seite");
      } else if (e.art === "regen") {
        hinweis("regen", "Glut fällt herab – der Kreis am Boden zeigt, wo");
      } else if (e.art === "aufschlag") {
        ton("motte.platzt", { laut: 0.2, hoehe: 1.1 + Math.random() * 0.5 }, 70);
        welle(e.x, e.y, 12, 62, 0.3, 9, 1, 0.65, 0.3, 0.8);
        streue(4, e.x, e.y, 5, 240, 0.45, 6);
      } else if (e.art === "ruf") {
        ton("motte.ruf", { laut: 0.75 }, 0);
        welle(e.x * 0.86, e.y * 0.86, 10, 190, 0.7, 5, 0.75, 0.85, 1, 0.7);
        welle(e.x * 0.86, e.y * 0.86, 0, 120, 0.9, 4, 0.75, 0.85, 1, 0.5);
        if (e.jagt) hinweis("jagd", "Zu lange draussen: Die Fledermaus hat dich gehört!");
        else hinweis("flug", "Die Fledermaus fliegt quer hindurch – weg von ihrer Linie!");
      } else if (e.art === "stoss") {
        ton("motte.fledermaus", { laut: 0.6 }, 0);
      } else if (e.art === "aus") schluss(e, state.phase === "zuschauen");
    }
  }

  function ruetteln(k) { if (!ruhig()) { state.ruck = Math.max(state.ruck, k); state.zoom = Math.max(state.zoom, k); } }

  // Die Runde ist aus: Die Motte brennt – oder die Fledermaus hat sie.
  function schluss(e, nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms;
    state.grund = e.grund;
    state.mx = S.x; state.my = S.y;
    state.hinweis = null;
    ton("motte.tod", { laut: 0.9 }, 0);
    if (e.grund === "fledermaus") {
      ton("motte.fledermaus", { laut: 0.8, hoehe: 0.8 }, 0);
      streue(1, S.x, S.y, 26, 420, 0.9, 7);
    } else {
      streue(4, S.x, S.y, 22, 420, 0.8, 8);
      streue(2, S.x, S.y, 14, 160, 1.3, 9);
      welle(S.x, S.y, 12, 170, 0.45, 14, 1, 0.8, 0.45, 1);
    }
    ruetteln(0.7);
    kids()?.vibrate?.([30, 40, 60]);
    if (nurBild) return;
    clearStep();
    stepTimer = window.setTimeout(finish, ENDE_MS);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function nachSchritt(S) {
    ereignisse(S);
    if (S.punkte !== state.punkte) {
      state.punkte = S.punkte;
      shell.setCount(state.punkte);
    }
  }

  // Wohin die Motte will: die Tasten schieben das Ziel, die Maus ist es, der
  // Finger hat es schon geschoben (fingerZieht).
  function zielStellen(dt) {
    let tx = 0, ty = 0;
    for (const t of tasten) { if (t === "l") tx -= 1; else if (t === "r") tx += 1; else if (t === "o") ty -= 1; else if (t === "u") ty += 1; }
    const l = Math.hypot(tx, ty) || 1;
    const a = 1 - Math.exp(-dt * 16);
    tastVx += ((tx / l) * 620 - tastVx) * a;
    tastVy += ((ty / l) * 620 - tastVy) * a;
    if (tasten.size || Math.abs(tastVx) + Math.abs(tastVy) > 6) {
      state.zx = state.mx + tastVx * dt;
      state.zy = state.my + tastVy * dt;
    } else if (zeiger.maus) {
      const w = weltVon(zeiger.x, zeiger.y);
      state.zx = w.x + zeiger.ox;
      state.zy = w.y + zeiger.oy;
    }
    const r = Math.hypot(state.zx, state.zy);
    if (r > K.RAND) { state.zx *= K.RAND / r; state.zy *= K.RAND / r; }
  }

  const WEG = { x: 0, y: 0 };
  function spielTakt(dt) {
    const S = state.S;
    const x0 = state.mx, y0 = state.my;
    if (!state.autopilot) {
      zielStellen(dt);
      const dx = state.zx - x0, dy = state.zy - y0;
      const d = Math.hypot(dx, dy);
      const weit = (K.V_MAX * dt * 1000) / K.TAKT_MS;
      const k = d > weit ? weit / d : 1;
      state.mx = x0 + dx * k;
      state.my = y0 + dy * k;
    }
    const vorher = state.rest;
    state.rest = Math.min(state.rest + dt * 1000, 400);
    const ganz = state.rest - vorher || 1;
    let bis = K.TAKT_MS - vorher;
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      const vx = S.x, vy = S.y;
      if (state.autopilot) {
        const z = pilot.ziel(S, state.autopilot);
        WEG.x = z.x; WEG.y = z.y;
        state.vorX = vx; state.vorY = vy;
      } else {
        // Wo die Hand sie in genau diesem Schritt hatte.
        const k = clamp(bis / ganz, 0, 1);
        WEG.x = x0 + (state.mx - x0) * k;
        WEG.y = y0 + (state.my - y0) * k;
      }
      bis += K.TAKT_MS;
      kern.schritt(S, WEG);
      gegner?.takt(S.punkte, { a: S.x, b: S.y, c: kern.lageC(S) });
      nachSchritt(S);
    }
    if (S.aus) { state.rest = 0; return; }
    if (state.autopilot) {
      const k = clamp(state.rest / K.TAKT_MS, 0, 1);
      state.mx = lerp(state.vorX ?? S.x, S.x, k);
      state.my = lerp(state.vorY ?? S.y, S.y, k);
      state.zx = state.mx; state.zy = state.my;
    }
  }

  // Die Spielzeit im Bild (ms): zwischen zwei Schritten weiter – und nach dem
  // Ende rollt alles in Zeitlupe aus.
  function bildZeit() {
    const S = state.S;
    if (state.endet) return state.dauer + 170 * (1 - Math.exp(-(state.zeit - state.endet) * 3.2));
    // Der Pilot (und wer zuschaut) sieht die Motte zwischen den letzten zwei
    // Schritten; dort sind dann auch die Funken.
    if (state.autopilot) return Math.max(0, S.ms - K.TAKT_MS + state.rest);
    return S.ms + state.rest;
  }

  let mxVor = 0, myVor = 0;
  function nebenbei(dt) {
    const S = state.S;
    teileTakt(dt);
    const tot = Boolean(state.endet);
    const t = bildZeit();
    // Tempo, Neigung, Blick: Sie schaut immer ins Licht und legt sich in den Flug.
    if (dt > 0) {
      const a = 1 - Math.exp(-dt * 14);
      state.vx += ((state.mx - mxVor) / dt - state.vx) * a;
      state.vy += ((state.my - myVor) / dt - state.vy) * a;
    }
    mxVor = state.mx; myVor = state.my;
    const r = Math.hypot(state.mx, state.my) || 1;
    const zumFeuer = Math.atan2(-state.my, -state.mx);
    const v = Math.hypot(state.vx, state.vy);
    // Schnell geradeaus dreht sie sich in den Flug, langsam zurück zum Licht.
    const kurs = Math.atan2(state.vy, state.vx);
    let d = kurs - zumFeuer; d -= TAU * Math.round(d / TAU);
    const ziel = zumFeuer + clamp(d, -1, 1) * clamp((v - 120) / 900, 0, 0.75);
    let db = ziel - state.blick; db -= TAU * Math.round(db / TAU);
    state.blick += db * (1 - Math.exp(-dt * 11));
    const quer = (-state.vx * Math.sin(state.blick) + state.vy * Math.cos(state.blick)) / 700;
    state.neig += (clamp(quer, -1, 1) - state.neig) * (1 - Math.exp(-dt * 12));
    state.schlag += dt * (7.5 + 5.5 * clamp(v / 700, 0, 1) + 1.5 * state.nah);
    // Staub von den Flügeln, wenn sie schnell fliegt.
    if (!tot && state.phase !== "bereit" && v > 260 && !ruhig()) {
      state.staub += dt * v * 0.035;
      while (state.staub > 1) { state.staub -= 1; teil(1, state.mx + (Math.random() - 0.5) * 70, state.my + (Math.random() - 0.5) * 70, state.vx * 0.08 + (Math.random() - 0.5) * 40, state.vy * 0.08 + (Math.random() - 0.5) * 40, 0.7 + Math.random() * 0.4, 3.4); }
    }
    // Zierfunken steigen aus dem Feuer.
    if (Math.random() < dt * (ruhig() ? 5 : 16)) { const w = Math.random() * TAU, q = 30 + Math.random() * 60; teil(0, Math.cos(w) * q, Math.sin(w) * q, Math.cos(w) * 70 + (Math.random() - 0.5) * 60, Math.sin(w) * 70 + (Math.random() - 0.5) * 60, 0.7 + Math.random() * 0.8, 3.2); }
    const gold = !tot && kern.goldBei(S.W, t);
    state.gold += ((gold ? 1 : 0) - state.gold) * (1 - Math.exp(-dt * 8));
    if (gold && Math.random() < dt * 60) { const w = Math.random() * TAU, q = 50 + Math.random() * 330; teil(3, Math.cos(w) * q, Math.sin(w) * q, (Math.random() - 0.5) * 30, -30 - Math.random() * 40, 0.8 + Math.random() * 0.7, 4); }
    // Licht: das Feuer flackert, stösst auf, wenn es Funken wirft.
    if (Math.random() < dt * 14) state.flackZiel = 0.86 + Math.random() * 0.28;
    state.flacker += (state.flackZiel - state.flacker) * (1 - Math.exp(-dt * 13));
    state.puls *= Math.exp(-dt * 5.5);
    state.ruck *= Math.exp(-dt * 7);
    state.zoom *= Math.exp(-dt * 4);
    state.farbK = Math.min(1, state.farbK + dt / 3.4);
    const nah = tot ? 0 : clamp((K.LICHT - r) / (K.LICHT - 110), 0, 1);
    state.nah += (nah - state.nah) * (1 - Math.exp(-dt * 7));
    for (let i = 0; i < 4; i += 1) {
      const soll = !tot && state.phase !== "bereit" && S.ring === i ? 1 : 0;
      state.ringLicht[i] += (soll - state.ringLicht[i]) * (1 - Math.exp(-dt * (soll ? 14 : 5)));
    }
    if (state.hinweis && state.zeit > state.hinweis.bis) state.hinweis = null;
  }

  function takt(dt) {
    state.zeit += dt;
    const S = state.S;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Ist die Runde aus, läuft die Uhr weiter, und die Aufzeichnung hält den
    // letzten Ort fest: So sieht man das Ende beim Zuschauen so lange wie
    // damals, bevor die Tafel kommt.
    else if (state.phase === "spiel") {
      S.ms += dt * 1000;
      gegner?.takt(state.punkte, { a: S.x, b: S.y, c: kern.lageC(S) });
    } else if (state.phase === "bereit") {
      // Vor dem Start schwebt sie auf der Stelle.
      state.mx = Math.sin(state.zeit * 1.3) * 16;
      state.my = K.START_Y + Math.sin(state.zeit * 2.1) * 9;
      state.zx = 0; state.zy = K.START_Y;
    }
    nebenbei(dt);
    klangTakt();
  }

  // Wird es zäh, malt die Szene mit weniger Bildpunkten – flüssig geht vor.
  function gueteTakt(sekunden) {
    if (view.fest || state.phase === "bereit" || sekunden > 0.2 || document.hidden) { view.langsam = 0; return; }
    view.schnitt += (sekunden - view.schnitt) * 0.06;
    // Hat weniger Auflösung nichts gebracht und kommt genau jedes zweite Bild,
    // spart das Gerät Strom (30 Bilder je Sekunde): zurück zur vollen Schärfe.
    if (view.vorher) {
      view.seit += sekunden;
      if (view.seit > 1.3) {
        if (view.schnitt > 0.0315 && view.schnitt < 0.0352 && view.schnitt > view.vorher * 0.93) { view.guete = 1; view.fest = true; view.cssW = 0; }
        view.vorher = 0;
      }
      return;
    }
    if (sekunden > 0.0215) view.langsam += sekunden;
    else view.langsam = Math.max(0, view.langsam - sekunden * 0.6);
    if (sekunden < 0.0185) view.schnell += sekunden; else view.schnell = 0;
    let neu = view.guete;
    if (gl && view.guete < 0.5 && sekunden > 0.036) view.zaeh = (view.zaeh || 0) + sekunden;
    if (view.langsam > 0.9) { neu = Math.max(0.45, view.guete * 0.82); if (neu < view.guete) { view.vorher = view.schnitt; view.seit = 0; } }
    else if (view.schnell > 12 && view.guete < 0.99 && view.hoch < 1) { neu = Math.min(1, view.guete / 0.82); view.hoch += 1; }
    if (neu === view.guete) return;
    view.guete = neu;
    view.langsam = 0;
    view.schnell = 0;
    view.cssW = 0;
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    gueteTakt((now - last) / 1000);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    messen();
    takt(dt);
    zeichnen();
  }
