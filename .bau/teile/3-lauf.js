
  const kern = kernBauen();
  const K = kern.K;
  const pilot = pilotBauen(kern);
  const clamp = kern.clamp;
  const TAU = Math.PI * 2;
  const misch = (a, b, k) => a + (b - a) * k;

  const FASSUNG = "t1";
  const TOP_COUNT = 5;
  const ENDE_MS = 1150;           // so lange sieht man das Ende, bevor die Tafel kommt
  const ENDE = 1;                 // c in der Aufzeichnung: die Runde ist aus
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.trychler", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const TEILE_MAX = 220;
  const SPUR_MAX = 54;
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null,                // der Lauf des Kerns
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der die Runde endete
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was seit dem letzten Schritt vergangen ist (ms)
    zx: 50, zy: 96,         // wohin der Finger den Trychler gerade führt
    ein: { a: 200, b: 384 },
    ort: 0,                 // welcher Ort im Bild ist
    versatz: null,
    wechsel: null,          // der Übergang zum nächsten: { von, nach, x, y, t }
    spur: [], spurN: 0,     // wo die Glocke eben war (Ring aus SPUR_MAX Punkten)
    teile: [], teilI: 0,    // Funken und Fetzen (fester Vorrat)
    risse: [],              // Geister, die eben zerreissen
    wellen: [],             // Klangwellen im Schnee
    zettel: [],             // «+3» am Ort des Geschehens
    kommen: new Map(),      // Geist-Nummer → wann er im Bild erschien
    flocken: [],
    stoss: 0,               // Rütteln (0–1)
    glut: 0,                // wie hell die Glocke glüht (0–1)
    laut: 0,                // der letzte Schlag klingt nach (0–1)
    gang: 0, neig: 0, neigY: 0, blick: 1, stauch: 0, schal: [],
    tafel: null,            // der Name des Orts, kurz eingeblendet
    neuling: true,
    gelernt: {},            // welche Hinweise schon standen
    hinweis: null,
    beruehrung: false,
    autopilot: null, autopilotArt: {},
  };
  for (let i = 0; i < TEILE_MAX; i += 1) state.teile.push({ da: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, leben: 1, r: 1, art: 0, farbe: "#fff", w: 0, dw: 0 });
  for (let i = 0; i < SPUR_MAX; i += 1) state.spur.push({ x: 0, y: 0, fx: 0, fy: 0, v: 0, t: -9 });
  for (let i = 0; i < 5; i += 1) state.schal.push({ x: 0, y: 0, vx: 0, vy: 0 });

  let shell = null;
  let frame = null;
  let last = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;
  let klWind = null;
  // Der Finger: Er führt die Figur um seinen Weg, nie an seinen Ort – er darf
  // also liegen, wo er will, und verdeckt nichts. Die Maus zeigt den Ort selbst.
  const zeiger = { id: null, x: 0, y: 0, maus: false };
  const tasten = new Set();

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
    klWind = klang()?.kulisse?.("trychler.wind", { laut: 0.3 }) || null;
    klWind?.setze?.(0.15);
  }
  function kulisseAus() {
    klWind?.stop();
    klWind = null;
  }
  function klangTakt() {
    if (!klWind) return;
    klWind.setze?.(clamp(0.12 + state.ort * 0.13 + kern.nebel(state.S.ms) * 0.2, 0, 1));
  }
  // Der Schlag der Treichel: tief und dunkel; je mehr Schwung, desto heller.
  const LEITER = [50, 53, 55, 57, 60, 62, 65, 67, 69, 72, 74, 77];

  // ---------------------------------------------------------------------------
  // Funken, Fetzen, Wellen – in Einheiten der Welt; z ist die Höhe
  // ---------------------------------------------------------------------------
  // art: 0 Funke, 1 Schneebrocken, 2 Holzspan, 3 Dampf
  function teil(art, x, y, z, vx, vy, vz, leben, r, farbe) {
    const p = state.teile[state.teilI];
    state.teilI = (state.teilI + 1) % TEILE_MAX;
    p.da = true; p.art = art; p.x = x; p.y = y; p.z = z; p.vx = vx; p.vy = vy; p.vz = vz;
    p.t = 0; p.leben = leben; p.r = r; p.farbe = farbe;
    p.w = Math.random() * TAU; p.dw = (Math.random() - 0.5) * 16;
  }
  function spruehe(art, n, x, y, z, kraft, vx, vy, farben, r = 0.6) {
    for (let i = 0; i < n; i += 1) {
      const w = Math.random() * TAU, v = (0.25 + Math.random()) * kraft;
      teil(art, x, y, z, Math.cos(w) * v + vx, Math.sin(w) * v + vy, 6 + Math.random() * kraft * 0.7, 0.35 + Math.random() * 0.55, r * (0.6 + Math.random() * 0.9), farben[i % farben.length]);
    }
  }
  // Eine Klangwelle: kraft 0–1,5.
  function klangwelle(x, y, kraft, art = 0) {
    const W = state.wellen;
    if (W.length >= WELLEN_MAX) W.shift();
    W.push({ x, y, r: art === 1 ? 0 : 3, kraft, t: 0, art });
  }
  const WELLEN_MAX = 6;

  function teileTakt(dt) {
    for (const p of state.teile) {
      if (!p.da) continue;
      p.t += dt;
      if (p.t >= p.leben) { p.da = false; continue; }
      const luft = p.art === 3 ? 2.6 : 1.8;
      p.vx *= 1 - dt * luft; p.vy *= 1 - dt * luft;
      p.vz -= dt * (p.art === 3 ? -4 : p.art === 0 ? 26 : 46);
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.w += p.dw * dt;
      if (p.z < 0) { p.z = 0; p.vz *= -0.25; p.vx *= 0.5; p.vy *= 0.5; }
    }
    const W = state.wellen;
    for (let i = W.length - 1; i >= 0; i -= 1) {
      const w = W[i];
      w.t += dt;
      w.r += dt * (w.art === 1 ? 105 : 92) * (1 - 0.35 * Math.min(1, w.t));
      if (w.t > (w.art === 1 ? 2.4 : 1.15)) W.splice(i, 1);
    }
    const R = state.risse;
    for (let i = R.length - 1; i >= 0; i -= 1) { R[i].t += dt; if (R[i].t > 0.55) R.splice(i, 1); }
    const Z = state.zettel;
    for (let i = Z.length - 1; i >= 0; i -= 1) { Z[i].t += dt; if (Z[i].t > 1) Z.splice(i, 1); }
    if (state.tafel) { state.tafel.t += dt; if (state.tafel.t > 2.4) state.tafel = null; }
    state.stoss = Math.max(0, state.stoss - dt * 3.4);
    state.laut = Math.max(0, state.laut - dt * 1.6);
    state.stauch = Math.max(0, state.stauch - dt * 5);
  }

  // ---------------------------------------------------------------------------
  // Was der Kern meldet – im Spiel und beim Zuschauen dasselbe
  // ---------------------------------------------------------------------------
  const GEISTFARBEN = ["#d9fff3", "#7ff5dc", "#36c9b4"];
  const HOLZ = ["#e9d3a0", "#b5763b", "#ff6a2a"];
  // «+3» am Ort – neben den «+2» desselben Schwungs, nie darüber.
  function zettel(e) {
    const Z = state.zettel;
    let qx = QX(e.x, e.y), qy = QY(e.x, e.y);
    const s = qx > view.qw * 0.5 ? -1 : 1;
    for (let i = 0; i < 8; i += 1) {
      const v = Z.find((q) => q.t < 0.75 && Math.abs(q.qx - qx) < 12 && Math.abs(q.qy - q.t * 9 - qy) < 8);
      if (!v) break;
      qx += 5.5 * s; qy -= 3.2;
    }
    Z.push({ qx, qy, t: 0, text: `+${e.p}`, n: e.n });
  }
  // Ein Geist reisst auf.
  function wegBild(e) {
    const vx = e.vx * 0.22, vy = e.vy * 0.22;
    const gross = e.typ === "bozen" ? 2.2 : 1;
    spruehe(0, Math.round(7 * gross), e.x, e.y, 5, 26 * gross, vx * 1.6, vy * 1.6, GEISTFARBEN, 0.55);
    if (e.typ === "maske" || e.typ === "bozen" || e.typ === "geiss") spruehe(2, Math.round(6 * gross), e.x, e.y, 6, 24 * gross, vx * 1.4, vy * 1.4, HOLZ, 0.9);
    else spruehe(3, 3, e.x, e.y, 4, 9, vx, vy, GEISTFARBEN, 1.5);
    state.risse.push({ art: e.typ, x: e.x, y: e.y, vx: e.vx, vy: e.vy, t: 0, w: Math.random() });
    if (state.risse.length > 14) state.risse.shift();
    zettel(e);
    klangwelle(e.x, e.y, e.typ === "bozen" ? 1.5 : Math.min(1.1, 0.5 + e.n * 0.12));
    if (e.n >= 3 || e.typ === "bozen") state.stoss = Math.max(state.stoss, e.typ === "bozen" ? 1 : 0.25 + e.n * 0.07);
  }
  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "schwung") {
        const k = clamp((e.v - K.SCHNELL) / 110, 0, 1);
        ton("trychler.schlag", { laut: 0.2 + k * 0.22, note: 55 + Math.round(k * 4) }, 240);
        if (state.laut < 0.55) klangwelle(e.x, e.y, 0.3 + k * 0.55);
        state.laut = 1;
      } else if (e.art === "weg") {
        const i = Math.min(LEITER.length - 1, e.n - 1 + (e.typ === "bozen" ? 2 : 0));
        ton("trychler.treffer", { laut: 0.3 + Math.min(0.2, e.n * 0.03), note: LEITER[i] }, 25);
        ton("trychler.weg", { laut: 0.28 }, 60);
        wegBild(e);
        state.kommen.delete(e.id);
        kids()?.vibrate?.(e.typ === "bozen" ? 24 : 9);
      } else if (e.art === "prall") {
        ton("trychler.prall", { laut: 0.6, hoehe: 0.8 }, 60);
        spruehe(2, 10, e.x, e.y, 7, 34, e.vx * 0.2, e.vy * 0.2, HOLZ, 0.8);
        spruehe(0, 8, e.x, e.y, 7, 40, 0, 0, ["#ffe9a8", "#ffb43a"], 0.6);
        klangwelle(e.x, e.y, 1.2);
        state.stoss = Math.max(state.stoss, 0.7);
        kids()?.vibrate?.(18);
      } else if (e.art === "kommt") {
        if (e.typ === "bozen") ton("trychler.bozen", { laut: 0.5, hoehe: 0.75 }, 300);
        else if (e.typ !== "irr") ton("trychler.kommt", { laut: 0.2 }, 420);
        state.kommen.set(e.id, state.zeit);
        if (e.neu) neueArt(e);
      } else if (e.art === "zuckt") ton("trychler.zuckt", { laut: 0.42 }, 90);
      else if (e.art === "stoss") ton("trychler.stoss", { laut: 0.4 }, 60);
      else if (e.art === "wirr") {
        ton("trychler.wirr", { laut: 0.5 }, 200);
        spruehe(1, 9, e.x, e.y, 2, 20, 0, 0, ["#ffffff", "#cfd2ff"], 0.8);
        kids()?.vibrate?.([12, 30, 12]);
        hinweisSetzen("wirr", 1.6);
      } else if (e.art === "aus") rundeAus(state.phase === "zuschauen");
    }
  }

  // Für Neue: kurze Sätze am Ort, je einmal in einer Runde.
  const HINWEISE = {
    los: ["Ruck hin und zurück –", "die Glocke schwingt mit"],
    schnell: ["Glüht sie, vertreibt sie"],
    mehr: ["Mehrere im selben Schwung:", "+1 +2 +3"],
    maske: ["Die Maske weicht aus –", "und stösst in die Lücke"],
    geiss: ["Schnabelgeiss: weg aus der Linie!"],
    bozen: ["Bozen: voller Schwung", "oder zweimal treffen"],
    wirr: ["Verwickelt! Dreh", "auch andersherum"],
  };
  function hinweisSetzen(name, sek) {
    if (!state.neuling || state.gelernt[name] || state.phase !== "spiel") return;
    state.gelernt[name] = true;
    // Unten im Bild – ausser die Geister kommen gerade von dort.
    const oben = state.S.F.some((F) => QY(F.x, F.y) > view.qh * 0.66);
    state.hinweis = { zeilen: HINWEISE[name], t: 0, sek, oben };
  }
  function neueArt(e) {
    if (HINWEISE[e.typ]) hinweisSetzen(e.typ, 3.4);
  }
  function hinweisTakt(dt) {
    const H = state.hinweis;
    if (H) { H.t += dt; if (H.t > H.sek) state.hinweis = null; }
    if (state.phase !== "spiel" || !state.neuling) return;
    const ms = state.S.ms;
    if (ms > 250) hinweisSetzen("los", 3);
    if (ms > 3700 && !state.hinweis) hinweisSetzen("schnell", 2.4);
    if (ms > 8600 && !state.hinweis) hinweisSetzen("mehr", 3);
  }

  // Die Runde ist aus: Ein Geist hat den Trychler berührt.
  function rundeAus(nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    state.endet = state.zeit || 1e-3;
    state.grund = S.grund;
    state.stoss = 1;
    ton("trychler.aus", { laut: 0.7 }, 0);
    ton("trychler.ort", { laut: 0.5, note: 36, verzoegerung: 0.05 }, 0);
    spruehe(1, 16, S.x, S.y, 3, 30, 0, 0, ["#ffffff", "#cfd2ff"], 1);
    spruehe(0, 14, S.x, S.y, 6, 36, 0, 0, ["#ff6a2a", "#ffd27a"], 0.7);
    state.wellen.length = 0;
    klangwelle(S.x, S.y, 1.5);
    kids()?.vibrate?.([30, 40, 60]);
    if (nurBild) return;
    zeiger.id = null;
    tasten.clear();
    clearStep();
    stepTimer = window.setTimeout(finish, ENDE_MS);
  }

  // Der Zug zieht weiter: Eine grosse Glockenwelle trägt den neuen Ort herein.
  const ORTSNAMEN = ["Dorfplatz", "Waldrand", "Schlucht", "Kirchplatz, Mitternacht"];
  function ortTakt(S) {
    const soll = kern.ortBei(S.ms + 500);
    if (soll === state.ort || state.wechsel) return;
    // Noch nicht fertig gemalt? Dann kommt er ein paar Bilder später.
    if (!ortDa(soll) && S.ms < K.ORTE[soll] + 9000) { orte.eilt = soll; return; }
    ortWechseln(soll, S.x, S.y);
  }
  function ortWechseln(nach, x, y) {
    state.wechsel = { von: state.ort, nach, x, y, t: 0 };
    state.ort = nach;
    state.tafel = { text: ORTSNAMEN[nach], t: 0 };
    klangwelle(x, y, 1.5, 1);
    state.stoss = Math.max(state.stoss, 0.5);
    if (nach === 3) for (let i = 0; i < 4; i += 1) klang()?.ton?.("trychler.ort", { laut: 0.55, note: 40, verzoegerung: i * 1.15 });
    else ton("trychler.ort", { laut: 0.55, note: 43 - nach }, 0);
  }

  // ---------------------------------------------------------------------------
  // Der Finger, die Maus, die Tasten – jeden Schritt gelesen
  // ---------------------------------------------------------------------------
  const tastenRichtung = { x: 0, y: 0 };
  function tastenLesen() {
    let x = 0, y = 0;
    for (const t of tasten) {
      if (t === "l") x -= 1; else if (t === "r") x += 1; else if (t === "o") y -= 1; else if (t === "u") y += 1;
    }
    const l = Math.hypot(x, y) || 1;
    // Die Tasten meinen das Bild; die Welt liegt im Querformat gedreht darin.
    tastenRichtung.x = view.quer ? -y / l : x / l;
    tastenRichtung.y = view.quer ? x / l : y / l;
    return x !== 0 || y !== 0;
  }
  function zielSetzen(x, y) {
    state.zx = clamp(x, K.RAND, K.W - K.RAND);
    state.zy = clamp(y, K.RAND, K.H - K.RAND);
  }
  function zielLesen() {
    const S = state.S;
    if (state.autopilot) {
      const o = pilot.ziel(S, state.autopilot);
      zielSetzen(o.x, o.y);
    } else if (tasten.size) {
      if (tastenLesen()) zielSetzen(S.x + tastenRichtung.x * 9, S.y + tastenRichtung.y * 9);
      state.tastenZog = true;
    } else if (state.tastenZog) {
      state.tastenZog = false;
      zielSetzen(S.x, S.y);
    }
    state.ein = kern.eingabe(state.zx, state.zy);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function nachSchritt(S) {
    ereignisse(S);
    if (!state.endet) ortTakt(S);
    if (S.punkte !== state.punkte) {
      state.punkte = S.punkte;
      shell.setCount(state.punkte);
    }
    if (state.kommen.size > S.F.length + 30) state.kommen.clear();
    // Der Schnabel klappert immer höher, solange die Geiss zielt.
    for (const F of S.F) {
      if (F.art !== "geiss" || F.z !== "zielt") continue;
      const i = Math.floor((F.t - 120) / 190);
      if (i >= 0 && i < 5 && (F.t - 120) - i * 190 < K.TAKT_MS) ton("trychler.schnabel", { laut: 0.2 + i * 0.04, hoehe: 0.8 + i * 0.06 }, 40);
    }
  }

  function spielTakt(dt) {
    const S = state.S;
    state.rest = Math.min(state.rest + dt * 1000, 300);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      zielLesen();
      // Die Probe k der Aufzeichnung ist die Eingabe des Schritts k → k + 1.
      gegner?.takt(S.punkte, { a: state.ein.a, b: state.ein.b, c: 0 });
      kern.schritt(S, state.ein);
      nachSchritt(S);
    }
    if (S.aus) state.rest = 0;
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Nach dem Ende steht das Bild noch einen Moment; die Aufzeichnung läuft
    // so lange weiter, damit man es auch beim Zuschauen sieht.
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      gegner?.takt(state.punkte, { a: state.ein.a, b: state.ein.b, c: ENDE });
    } else if (state.phase === "bereit") bereitTakt(dt);
    nebenbei(dt);
    klangTakt();
  }

  // Wo Figur und Glocke in diesem Bild sind – vom letzten Schritt weitergerechnet.
  let jetzt = null;
  function nebenbei(dt) {
    const S = state.S;
    jetzt = kern.vorschau(S, state.zx, state.zy, state.endet ? 0 : state.rest);
    // Aus der Schau in den Lauf: Er gleitet an seinen Platz.
    const V = state.versatz;
    if (V) {
      V.t += dt;
      const k = Math.max(0, 1 - V.t / 0.22);
      jetzt.x += V.x * k * k; jetzt.y += V.y * k * k; jetzt.bx += V.x * k * k; jetzt.by += V.y * k * k;
      if (k === 0) state.versatz = null;
    }
    const v = kern.tempo(jetzt);
    const heiss = !state.endet && S.wirr <= 0 && v >= K.SCHNELL * (S.laeuft ? 0.82 : 1);
    state.glut += ((heiss ? clamp(0.55 + (v - K.SCHNELL) / 160, 0.55, 1) : 0) - state.glut) * Math.min(1, dt * (heiss ? 26 : 9));
    // Die Spur der Glocke: im Bogen um ihn herum, feiner als die Bilder.
    if (dt > 0) {
      const L = state.spur[state.spurN];
      const n = state.zeit - L.t > 0.1 ? 1 : 3;
      const rx = L.x - L.fx, ry = L.y - L.fy, r0 = Math.hypot(rx, ry) || 1;
      const qx = jetzt.bx - jetzt.x, qy = jetzt.by - jetzt.y, r1 = Math.hypot(qx, qy) || 1;
      const w0 = Math.atan2(ry, rx);
      let dw = Math.atan2(qy, qx) - w0;
      if (dw > Math.PI) dw -= TAU; else if (dw < -Math.PI) dw += TAU;
      const t0 = L.t, fx0 = L.fx, fy0 = L.fy, x0 = L.x, y0 = L.y;
      for (let i = 1; i <= n; i += 1) {
        const u = i / n, r = misch(r0, r1, u), w = w0 + dw * u;
        state.spurN = (state.spurN + 1) % SPUR_MAX;
        const p = state.spur[state.spurN];
        p.fx = misch(fx0, jetzt.x, u); p.fy = misch(fy0, jetzt.y, u);
        // Nah am Leib fliegt sie gerade durch, weiter draussen im Bogen.
        if (i === n || Math.min(r0, r1) < 7) { p.x = misch(x0, jetzt.bx, u); p.y = misch(y0, jetzt.by, u); } else { p.x = p.fx + Math.cos(w) * r; p.y = p.fy + Math.sin(w) * r; }
        p.v = !state.endet && S.wirr <= 0 && v > K.SCHNELL * 0.6 ? v : 0;
        p.t = n === 1 ? state.zeit : misch(t0, state.zeit, u);
      }
    }
    figurTakt(dt, v);
    teileTakt(dt);
    hinweisTakt(dt);
    if (state.wechsel) { state.wechsel.t += dt; if (state.wechsel.t > 1.5) state.wechsel = null; }
    gitterTakt(dt);
  }

  // Die Haltung: Er neigt sich in den Lauf, geht, der Schal weht nach.
  function figurTakt(dt, v) {
    const b = jetzt;
    // im Bild gedacht: nach rechts, nach unten
    const vx = view.quer ? b.vy : b.vx, vy = view.quer ? -b.vx : b.vy;
    const v0 = Math.hypot(vx, vy);
    state.gang += dt * (3 + Math.min(22, v0 * 0.35)) * (v0 > 5 ? 1 : 0);
    if (v0 > 9) {
      const alt = Math.floor(state.schritt || 0);
      state.schritt = (state.schritt || 0) + dt * v0 * 0.11;
      if (Math.floor(state.schritt) !== alt && !state.endet && state.phase !== "bereit") {
        ton("trychler.schritt", { laut: 0.16, hoehe: 0.85 + Math.random() * 0.3 }, 90);
        if (v0 > 60) spruehe(1, 2, b.x, b.y, 0.5, 8, -b.vx * 0.12, -b.vy * 0.12, ["#ffffff", "#cfd2ff"], 0.5);
      }
    }
    const f = Math.min(1, dt * 16);
    state.neig += (clamp(vx / 135, -1, 1) - state.neig) * f;
    state.neigY += (clamp(vy / 135, -1, 1) - state.neigY) * f;
    if (Math.abs(vx) > 18) state.blick = vx > 0 ? 1 : -1;
    // Der Schal: eine kleine Kette
    let px = 0, py = 0;
    const s = Math.min(dt, 0.033);
    for (let i = 0; i < state.schal.length; i += 1) {
      const q = state.schal[i];
      const zx = px - vx * 0.012 - state.blick * 0.85, zy = py - vy * 0.008 + 0.35 + Math.sin(state.zeit * 5 + i) * 0.12;
      q.vx += (zx - q.x) * 120 * s; q.vy += (zy - q.y) * 120 * s;
      q.vx *= 1 - 9 * s; q.vy *= 1 - 9 * s;
      q.x += q.vx * s; q.y += q.vy * s;
      px = q.x; py = q.y;
    }
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    messen();
    vorratTakt();
    takt(dt);
    zeichnen();
    gueteTakt(now);
  }
