
  const kern = kernBauen();
  const { K, ARTEN } = kern;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const glatt = (k) => { const t = clamp(k, 0, 1); return t * t * (3 - 2 * t); };
  const drehWeg = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const TOP_COUNT = 5;

  const store = cloudApi?.register?.({
    key: "lernapp.fuchs",
    empty: () => ({ runs: 0, scores: [] }),
    merge: cloudApi.mergeScores(TOP_COUNT),
  }) || { read: () => ({ runs: 0, scores: [] }), update: () => {} };

  // Vom Ende bis zur Tafel (ms).
  const ENDE_MS = 1150;
  // Die Aufzeichnung: c hält, was in den drei Schritten vor der Probe gedrückt
  // war (0 … 4 je Schritt, zur Basis 5); AUS sagt, dass hier Schluss war.
  const AUS = 128;

  let shell = null;
  let gegner = null;
  let zuschauer = null;
  let stepTimer = 0;
  let frame = 0;
  let last = 0;

  const state = {
    S: null, phase: "bereit", punkte: 0, zeit: 0, rest: 0, endet: 0, dauer: 0, grund: "",
    e: 0, fen: [0, 0, 0], neuling: false, autopilot: false, plan: null, planAb: 0,
    halt: 0, zuck: 0, teile: [], zahlen: [], wackel: new Map(), brueche: new Map(), blitz: 0, kochen: 0,
    tode: null, tipp: "", tippSeit: 0, einfach: false, tiere: new Map(), fuchs: null, bellAb: 0, m: 0, zuschauC: 0,
  };

  const clearStep = () => { window.clearTimeout(stepTimer); stepTimer = 0; };
  const stopLoop = () => { window.cancelAnimationFrame(frame); frame = 0; };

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
  let klLauf = null, klNacht = null;
  function kulisseAn() {
    kulisseAus();
    klLauf = klang()?.kulisse?.("fuchs.lauf", { laut: 0 }) || null;
    klNacht = klang()?.kulisse?.("fuchs.nacht", { laut: 0 }) || null;
  }
  function kulisseAus() {
    klLauf?.stop(); klNacht?.stop();
    klLauf = null; klNacht = null;
  }
  function klangTakt() {
    if (!klLauf && !klNacht) return;
    const S = state.S, an = laeuft();
    const v = an ? Math.hypot(S.f.vx, S.f.vy) : 0;
    klLauf?.setze?.(clamp(v / 10, 0, 1));
    klLauf?.laut?.(an ? (S.f.eis ? 0.06 : 0.16 + 0.2 * clamp(v / 9, 0, 1) + (S.f.hak > 0 ? 0.25 : 0)) : 0);
    klNacht?.setze?.(clamp(0.25 + stimmung.flocken * 0.5, 0, 1));
    klNacht?.laut?.(0.12 + stimmung.flocken * 0.22);
  }
  const laeuft = () => (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;

  // ---------------------------------------------------------------------------
  // Teilchen: Schneestaub, Klumpen, Atem, Federn – fester Vorrat, kein Abfall
  // ---------------------------------------------------------------------------
  const TEILE_MAX = 420;
  const teile = Array.from({ length: TEILE_MAX }, () => ({ art: "", x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, max: 0, r: 0, w: 0, dw: 0, rot: 1, gr: 1, bl: 1, a: 1 }));
  let teilNr = 0;
  function teil(art, x, y, z, vx, vy, vz, max, r, o) {
    const T = teile[teilNr];
    teilNr = (teilNr + 1) % TEILE_MAX;
    T.art = art; T.x = x; T.y = y; T.z = z; T.vx = vx; T.vy = vy; T.vz = vz; T.t = 0; T.max = max; T.r = r;
    T.w = Math.random() * TAU; T.dw = (Math.random() - 0.5) * 10;
    T.rot = o?.rot ?? 1; T.gr = o?.gr ?? 1; T.bl = o?.bl ?? 1; T.a = o?.a ?? 1;
    return T;
  }
  // Schnee stiebt: n Klumpen und Staub in Richtung (dx, dy).
  function stieben(x, y, dx, dy, n, kraft) {
    const k = ruhig() ? 0.5 : 1;
    for (let i = 0; i < n * k; i += 1) {
      const s = kraft * (0.35 + Math.random() * 0.9), q = (Math.random() - 0.5) * 1.1;
      teil("klumpen", x + (Math.random() - 0.5) * 0.5, y + (Math.random() - 0.5) * 0.5, 0.05, dx * s - dy * q * s, dy * s + dx * q * s, 1.5 + Math.random() * 2.6 * Math.min(1.4, kraft / 4), 0.5 + Math.random() * 0.35, 0.05 + Math.random() * 0.09);
    }
    for (let i = 0; i < n * 0.45 * k; i += 1) {
      const s = kraft * (0.2 + Math.random() * 0.5);
      teil("staub", x + (Math.random() - 0.5) * 0.4, y + (Math.random() - 0.5) * 0.4, 0.2, dx * s + (Math.random() - 0.5) * 1.6, dy * s + (Math.random() - 0.5) * 1.6, 0.5, 0.55 + Math.random() * 0.5, 0.3 + Math.random() * 0.35);
    }
  }
  function teileTakt(dt) {
    for (const T of teile) {
      if (!T.art) continue;
      T.t += dt;
      if (T.t >= T.max) { T.art = ""; continue; }
      T.x += T.vx * dt; T.y += T.vy * dt; T.w += T.dw * dt;
      if (T.art === "klumpen" || T.art === "span" || T.art === "tropfen") {
        T.z += T.vz * dt; T.vz -= 11 * dt;
        if (T.z < 0) { T.z = 0; T.vx *= 0.2; T.vy *= 0.2; T.vz = 0; T.dw = 0; }
      } else if (T.art === "feder") {
        T.vx *= 1 - 2.4 * dt; T.vy *= 1 - 2.4 * dt; T.z = Math.max(0, T.z + T.vz * dt); T.vz -= (T.vz + 0.5) * 2 * dt;
      } else {
        T.vx *= 1 - 2.6 * dt; T.vy *= 1 - 2.6 * dt; T.z += T.vz * dt;
      }
    }
    for (let i = state.zahlen.length - 1; i >= 0; i -= 1) { state.zahlen[i].t += dt; if (state.zahlen[i].t > 1.1) state.zahlen.splice(i, 1); }
  }

  // ---------------------------------------------------------------------------
  // Ereignisse des Kerns: Ton, Bild und die Ansagen
  // ---------------------------------------------------------------------------
  const ANSAGE = [
    "", "Windhund: duckt sich, dann schiesst er geradeaus", "Sennenhund: schneidet dir den Weg ab",
    "Dogge: walzt alles nieder – nur ein Baum hält sie", "Dackel: dreht so eng wie du",
  ];
  function ansagen(text, sek = 2.6) {
    if (!tippEl || !text) return;
    state.tipp = text;
    state.tippSeit = state.zeit;
    state.tippBis = state.zeit + sek;
    tippEl.textContent = text;
    tippEl.classList.add("ist-da");
  }
  function tippTakt() {
    if (state.tipp && state.zeit > state.tippBis) { state.tipp = ""; tippEl?.classList.remove("ist-da"); }
    if (!state.neuling || !laeuft()) return;
    // Die ersten Runden: ein Satz, wenn er gerade hilft.
    const S = state.S, t = S.ms / 1000;
    if (state.lehre === 0 && t > 0.6) { state.lehre = 1; ansagen("Kurz halten: kleine Kurve. Lang halten: grosse.", 2.6); }
    else if (state.lehre === 1 && t > 4.2) { state.lehre = 2; ansagen("Eng um einen Baum: Der Hund kracht hinein.", 3); }
    else if (state.lehre === 2 && t > 9.4 && !state.tipp) { state.lehre = 3; if (!S.haken) ansagen("Links und rechts zusammen: ein Haken!", 3); }
  }

  function abstandLaut(x, y) {
    return clamp(1.15 - Math.hypot(x - state.S.f.x, y - state.S.f.y) / 24, 0.12, 1);
  }
  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "haken") {
        ton("fuchs.haken", { laut: 0.7, hoehe: 0.92 + Math.random() * 0.16 }, 0);
        state.zuck = Math.max(state.zuck, 0.25);
        kids()?.vibrate?.(10);
      } else if (e.art === "huhn") {
        ton("fuchs.huhn", { laut: 0.6, hoehe: 0.95 + Math.random() * 0.1 }, 0);
        for (let i = 0; i < 9; i += 1) teil("feder", e.x, e.y, 0.4, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5, 1.2 + Math.random(), 0.9 + Math.random() * 0.8, 0.16);
        zahlHin(e.x, e.y, e.punkte, 0);
        kids()?.vibrate?.(8);
      } else if (e.art === "ko") {
        const l = abstandLaut(e.x, e.y);
        ton("fuchs.gefangen", { laut: 0.25 + 0.4 * l }, 0);
        ton("fuchs.treffer", { laut: 0.5 + 0.2 * l, hoehe: [1, 1.19, 1.5, 1.78][Math.min(3, e.kette - 1)] }, 0);
        zahlHin(e.x, e.y, e.punkte, e.kette);
        stieben(e.x, e.y, 0, 0, 0, 0);
        for (let i = 0; i < 16; i += 1) { const a = Math.random() * TAU; stieben(e.x, e.y, Math.cos(a), Math.sin(a), 1, 3.6); }
        state.zuck = Math.max(state.zuck, 0.3 + 0.25 * l);
        // Ein Atemzug, in dem alles steht: Der Treffer sitzt.
        if (l > 0.35 && state.phase === "spiel") state.halt = Math.max(state.halt, 0.045);
        kids()?.vibrate?.(e.kette > 1 ? [12, 20, 18] : 14);
      } else if (e.art === "baum") {
        state.wackel.set(e.id, state.zeit);
        ton("fuchs.baum", { laut: 0.3 + 0.5 * abstandLaut(e.x, e.y), hoehe: 0.85 + Math.random() * 0.2 }, 0);
        for (let i = 0; i < 18; i += 1) { const a = Math.random() * TAU, d = 0.5 + Math.random() * 1.2; teil("klumpen", e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, 1.4 + Math.random() * 1.6, Math.cos(a) * 1.2, Math.sin(a) * 1.2, 0.4, 0.9, 0.09 + Math.random() * 0.1); }
        for (let i = 0; i < 7; i += 1) { const a = Math.random() * TAU; teil("staub", e.x + Math.cos(a), e.y + Math.sin(a), 0.8, Math.cos(a) * 1.5, Math.sin(a) * 1.5, 0, 1.1, 0.7 + Math.random() * 0.4); }
      } else if (e.art === "streif") {
        state.wackel.set(e.id, state.zeit);
        ton("fuchs.baum", { laut: 0.35, hoehe: 1.3 }, 0);
        stieben(e.x, e.y, 0.4, 0.4, 8, 2);
        kids()?.vibrate?.(12);
      } else if (e.art === "bruch") {
        state.brueche.set(e.id, { t: state.zeit, x: e.x, y: e.y, h: e.h, was: e.was });
        ton("fuchs.zaun", { laut: 0.35 + 0.5 * abstandLaut(e.x, e.y), hoehe: 0.9 + Math.random() * 0.2 }, 0);
        const c = Math.cos(e.h), s = Math.sin(e.h);
        for (let i = 0; i < 9; i += 1) teil("span", e.x + (Math.random() - 0.5) * 1.6, e.y + (Math.random() - 0.5) * 1.6, 0.5, c * (3 + Math.random() * 4) + (Math.random() - 0.5) * 4, s * (3 + Math.random() * 4) + (Math.random() - 0.5) * 4, 2 + Math.random() * 2, 1 + Math.random() * 0.6, 0.28 + Math.random() * 0.4, { bl: e.was === "hecke" ? 0 : 1 });
        stieben(e.x, e.y, c, s, 12, 4);
      } else if (e.art === "hecke") {
        ton("fuchs.huhn", { laut: 0.3, hoehe: 0.8 }, 0);
        stieben(e.x, e.y, 0, 0, 10, 2);
        for (let i = 0; i < 12; i += 1) { const a = Math.random() * TAU; teil("klumpen", e.x, e.y, 0.8, Math.cos(a) * 2.4, Math.sin(a) * 2.4, 1.5, 0.7, 0.08); }
      } else if (e.art === "einbruch") {
        spurLoch(e.x, e.y, e.r);
        ton("fuchs.eis", { laut: 0.4 + 0.5 * abstandLaut(e.x, e.y) }, 0);
        ton("fuchs.wasser", { laut: 0.3 + 0.5 * abstandLaut(e.x, e.y) }, 0);
        for (let i = 0; i < 20; i += 1) { const a = Math.random() * TAU; teil("tropfen", e.x, e.y, 0.1, Math.cos(a) * (1 + Math.random() * 4), Math.sin(a) * (1 + Math.random() * 4), 3 + Math.random() * 3, 0.9, 0.05 + Math.random() * 0.07); }
      } else if (e.art === "eis") ton("fuchs.eis", { laut: 0.2, hoehe: 1.3 }, 300);
      else if (e.art === "sprung") ton("fuchs.sprint", { laut: 0.2 * abstandLaut(e.x, e.y) }, 100);
      else if (e.art === "ducken") ton("fuchs.pfiff", { laut: 0.5 * abstandLaut(e.x, e.y) }, 0);
      else if (e.art === "sprint") { ton("fuchs.sprint", { laut: 0.6 * abstandLaut(e.x, e.y) }, 0); stiebHund(S, e.hund); }
      else if (e.art === "neu") {
        ton("fuchs.bellen", { laut: 0.55 }, 0);
        if (e.erster) ansagen(ANSAGE[e.rasse]);
      } else if (e.art === "aus") tod(e);
    }
  }
  function stiebHund(S, id) {
    const D = S.hunde.find((q) => q.id === id);
    if (D) stieben(D.x, D.y, -Math.cos(D.h), -Math.sin(D.h), 14, 4);
  }
  function zahlHin(x, y, p, kette) {
    if (state.zahlen.length > 7) state.zahlen.shift();
    state.zahlen.push({ x, y, text: `+${p}`, t: 0, kette });
  }

  // Aus: Der Fuchs überschlägt sich, die Meute kommt zum Stehen, dann die Tafel.
  function tod(e, nurBild = state.phase === "zuschauen") {
    if (state.endet) return;
    const S = state.S;
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms;
    state.grund = e.grund;
    state.tode = { t: 0, grund: e.grund, x: S.f.x, y: S.f.y, h: S.f.h, vx: S.f.vx, vy: S.f.vy, dw: (Math.random() < 0.5 ? -1 : 1) * 9 };
    if (e.grund === "wasser") {
      ton("fuchs.wasser", { laut: 0.8 }, 0);
      for (let i = 0; i < 26; i += 1) { const a = Math.random() * TAU; teil("tropfen", S.f.x, S.f.y, 0.1, Math.cos(a) * 3, Math.sin(a) * 3, 4 + Math.random() * 3, 1, 0.09); }
    } else {
      ton(e.grund === "hund" ? "fuchs.gefangen" : "fuchs.baum", { laut: 0.9 }, 0);
      for (let i = 0; i < 34; i += 1) { const a = Math.random() * TAU; stieben(S.f.x, S.f.y, Math.cos(a), Math.sin(a), 1, 5); }
      if (e.grund !== "hund") { let nah = null, best = 9; for (const B of kern.kachelBei(S.W, S.f.x, S.f.y).b) { const d = Math.hypot(B.x - S.f.x, B.y - S.f.y); if (d < best) { best = d; nah = B; } } if (nah) { state.wackel.set(nah.id, state.zeit); for (let i = 0; i < 26; i += 1) { const a = Math.random() * TAU, d = Math.random() * 1.6; teil("klumpen", nah.x + Math.cos(a) * d, nah.y + Math.sin(a) * d, 2 + Math.random() * 2, Math.cos(a), Math.sin(a), 0, 1, 0.12); } } }
    }
    ton("fuchs.ende", { laut: 0.5, verzoegerung: 0.12 }, 0);
    state.zuck = 0.9;
    state.halt = 0.07;
    kids()?.vibrate?.([30, 40, 60]);
    kulisseAus();
    if (nurBild) return;
    alleWeg();
    clearStep();
    stepTimer = window.setTimeout(finish, ENDE_MS);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  const finger = [];          // was gerade gehalten wird, in der Reihenfolge, wie es kam
  // Aus Fingern und Tasten wird eine Eingabe (0 … 4). Beide Seiten zusammen:
  // ein Haken – zu der Seite, die schon gehalten war. Leertaste allein: zur
  // gehaltenen oder zuletzt gelenkten Seite.
  function lenkeNeu() {
    let l = -1, r = -1, h = false;
    finger.forEach((f, i) => { if (f.r < 0) l = i; else if (f.r > 0) r = i; else h = true; });
    let e = 0;
    if (h) e = l >= 0 && r < 0 ? 3 : r >= 0 && l < 0 ? 4 : (state.letzte < 0 ? 3 : 4);
    else if (l >= 0 && r >= 0) e = l < r ? 3 : 4;
    else if (l >= 0) e = 1;
    else if (r >= 0) e = 2;
    if (e === 1) state.letzte = -1;
    if (e === 2) state.letzte = 1;
    state.e = e;
    knopfL?.classList.toggle("ist-an", e === 1 || e >= 3);
    knopfR?.classList.toggle("ist-an", e === 2 || e >= 3);
  }

  function autopilotTakt(S) {
    const t = S.ms / 1000;
    if (!state.plan || t >= state.planAb + 0.099) { state.plan = kern.pilot(S, typeof state.autopilot === "object" ? state.autopilot : {}); state.planAb = t; }
    state.e = t - state.planAb < state.plan[1] ? state.plan[0] : state.plan[2];
  }
  const fenster = () => state.fen[0] + 5 * state.fen[1] + 25 * state.fen[2];
  const probeOrt = (c) => ({ a: Math.round(state.S.f.x * 10), b: Math.round(state.S.f.y * 10), c });

  function nachSchritt(S) {
    if (S.ereignis.length) ereignisse(S);
    if (S.punkte !== state.punkte) { state.punkte = S.punkte; shell.setCount(state.punkte); }
  }
  const vor = { x: 0, y: 0, h: 0 };
  function merkeVor(S) {
    vor.x = S.f.x; vor.y = S.f.y; vor.h = S.f.h;
    for (const D of S.hunde) { D.px = D.x; D.py = D.y; D.ph = D.h; }
  }
  function spielTakt(dt) {
    const S = state.S;
    state.rest = Math.min(state.rest + dt * 1000, 250);
    while (state.rest >= K.TAKT_MS && !S.aus && state.halt <= 0) {
      state.rest -= K.TAKT_MS;
      merkeVor(S);
      if (state.autopilot) autopilotTakt(S);
      const k = S.tick % K.EIN;
      if (k === 0) state.fen.fill(0);
      state.fen[k] = state.e;
      kern.schritt(S, state.e);
      if (S.tick % K.EIN === 0) gegner?.takt(S.punkte, probeOrt(fenster() + (S.aus ? AUS : 0)));
      nachSchritt(S);
      if (S.aus) {
        // Das angebrochene Fenster noch ganz hinschreiben, dann läuft nur
        // noch die Uhr: So sieht man das Ende beim Zuschauen gleich lange.
        const fertig = Math.ceil(S.tick / K.EIN) * K.EIN * K.TAKT_MS;
        if (fertig > S.ms) { S.ms = fertig; gegner?.takt(S.punkte, probeOrt(fenster() + AUS)); }
        state.rest = 0;
      }
    }
  }

  function takt(dt) {
    // Der Atemzug beim Treffer: Das Bild steht, die Uhr des Laufs auch.
    if (state.halt > 0) { state.halt -= dt; state.zeit += dt * 0.15; tippTakt(); return; }
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      gegner?.takt(state.punkte, probeOrt(fenster() + AUS));
    } else if (state.phase === "bereit") bereitTakt(dt);
    if (state.tode) todTakt(dt);
    state.zuck = Math.max(0, state.zuck - dt * 2.6);
    teileTakt(dt);
    stimmungTakt(dt);
    tiereTakt(dt);
    kameraTakt(dt);
    tippTakt();
    klangTakt();
    bellenTakt();
  }
  function bellenTakt() {
    if (!laeuft() || state.zeit < state.bellAb) return;
    let nah = null, best = 26;
    for (const D of state.S.hunde) if (D.z < kern.TAUMEL && D.dist < best) { best = D.dist; nah = D; }
    if (nah) ton("fuchs.bellen", { laut: 0.16 + 0.34 * clamp(1 - best / 18, 0, 1), hoehe: [1, 1.15, 0.9, 0.7, 1.4][nah.art] }, 0);
    state.bellAb = state.zeit + 0.7 + Math.random() * 1.6;
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    messen();
    takt(dt);
    zeichnen();
  }
