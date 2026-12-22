
  // ---------------------------------------------------------------------------
  // Ereignisse des Kerns: Ton und Bild
  // ---------------------------------------------------------------------------
  const STUFEN_TON = [67, 72, 76, 79, 84, 88, 91];
  function zahl(text, x, y, gross, farbe = CREME, dauer = 0.85) {
    // Treffen mehrere dicht beieinander ein, stapeln sich die Zahlen, statt sich zu verdecken.
    for (let n = 0; n < 5; n += 1) {
      const z = ZAHLEN.find((o) => state.zeit - o.t0 < 0.45 && Math.abs(o.x - x) < 0.9 * gross && Math.abs(o.y + (state.zeit - o.t0) * 0.9 - y) < 0.42 * (gross + o.gross));
      if (!z) break;
      y = z.y + (state.zeit - z.t0) * 0.9 + 0.44 * (gross + z.gross);
    }
    ZAHLEN.push({ text, x, y, gross, farbe, dauer, t0: state.zeit });
    if (ZAHLEN.length > 14) ZAHLEN.shift();
  }

  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "schuss") {
        state.w = e.b.w; state.sehne = 0; state.rueck = 1;
        ton("apfelschuss.sehne", { note: 45 + Math.round(e.st / 5), laut: 0.75 }, 0);
        if (state.phase === "spiel") kids()?.vibrate?.(5);
        if (S.schuss) {
          // Wie hoch käme er bei Walter an?
          const z = kern.zielOrt(S), tz = (z.x - e.b.x0) / Math.max(1, e.b.vx), y = kern.dingY(e.b, tz);
          if (e.b.vx > 1 && y < z.y - S.schuss.B.r - K.RB && y > -0.4) state.sprung = state.zeit;
        }
      } else if (e.art === "treffer") {
        const gold = e.d.art === "gold";
        platzen(e.x, e.y, e.d.r, e.b.vx, e.b.vy, gold, e.n > 1 ? 1.3 : 1);
        kranz(e.x, e.y, e.d.r * (2.1 + 0.55 * e.n), 0.28 + 0.05 * e.n, 0.95, 12 + 2 * Math.min(5, e.n), gold ? GOLD : CREME);
        zahl(`+${e.plus}`, e.x, e.y, 0.62 + 0.2 * Math.min(6, e.n) + (gold ? 0.35 : 0), gold || e.n > 1 ? GOLD : CREME, 0.8 + 0.08 * e.n);
        ton("apfelschuss.treffer", { hoehe: 0.8 + 0.1 * e.n, laut: 0.8 }, 0);
        if (gold) ton("apfelschuss.gold", { laut: 0.6 }, 0);
        else if (e.n > 1) ton("apfelschuss.saite", { note: STUFEN_TON[Math.min(6, e.n - 1)], laut: 0.55 + 0.08 * e.n }, 0);
        state.jubel = Math.min(1, state.jubel + [0, 0.05, 0.32, 0.65, 1][Math.min(4, e.n)] + (gold ? 0.3 : 0));
        if (e.n >= 3) { state.lupe = 0.3; state.stoss = Math.max(state.stoss, 0.35 + 0.1 * e.n); }
        if (state.phase === "spiel") kids()?.vibrate?.(e.n > 1 ? 14 : 7);
      } else if (e.art === "stein") {
        SPUREN.push({ b: e.b, t1: (S.tick - e.b.tick) * kern.DT, n: e.b.n, seit: state.zeit });
        for (let i = 0; i < 6; i += 1) teil("splitter", e.x, e.y, (Math.random() - 0.5) * 8, (Math.random() - 0.2) * 6, 0.5, 0.1, i % 2 ? "#c9d0d6" : GOLD);
        kranz(e.x, e.y, 0.7, 0.16, 0.9, 8);
        ton("apfelschuss.stein", { laut: 0.7 }, 0);
      } else if (e.art === "schild") {
        SPUREN.push({ b: e.b, t1: (S.tick - e.b.tick) * kern.DT, n: e.b.n, seit: state.zeit });
        state.stecken.push({ art: "schild", x: clamp(e.dx, -0.8, 0.8), y: clamp(e.dy, -0.5, 0.5), w: e.b.w, t0: state.zeit });
        if (state.stecken.length > 6) state.stecken.shift();
        for (let i = 0; i < 5; i += 1) teil("splitter", e.x, e.y, (Math.random() - 0.5) * 6, (Math.random() - 0.6) * 5, 0.5, 0.09, HOLZ);
        ton("apfelschuss.holz", { laut: 0.8 }, 0);
      } else if (e.art === "vorbei") {
        // Hinweise für Neue, je einmal: zu wenig gezogen, nicht vorgehalten.
        if (state.neuling && !state.demo && !state.autopilot && state.phase === "spiel" && !e.b.n && !state.ansage) {
          const was = e.b.st < 9 ? "kraft" : "vorhalten";
          if (!state.angesagt.has(was)) { state.angesagt.add(was); state.ansage = { text: was === "kraft" ? "Weiter ziehen: mehr Kraft" : "Vorhalten: Der Bolzen braucht einen Moment", t0: state.zeit, dauer: 2 }; }
        }
        SPUREN.push({ b: e.b, t1: (S.tick - e.b.tick) * kern.DT, n: e.b.n, seit: state.zeit });
      } else if (e.art === "boden") {
        if (e.d.art === "stein") { ton("apfelschuss.stein", { laut: 0.4 }, 0); state.stoss = Math.max(state.stoss, 0.3); for (let i = 0; i < 5; i += 1) teil("splitter", e.x, 0.1, (Math.random() - 0.5) * 5, 1 + Math.random() * 3, 0.5, 0.09, P.fuge); }
        else if (e.d.art === "gold") platzen(e.x, 0.2, e.d.r * 0.8, 0, 6, true, 0.7);
        else if (e.d.art === "topf") { ton("apfelschuss.topf", { laut: 0.35 }, 0); for (let i = 0; i < 8; i += 1) teil("saft", e.x, 0.2, (Math.random() - 0.5) * 6, 1 + Math.random() * 4, 0.6, 0.1, i % 2 ? TINTE : "#ff9a2a"); }
      } else if (e.art === "wurf") {
        if (e.d.von === "korbL" || e.d.von === "korbR") ton("apfelschuss.korb", { laut: 0.5 }, 200);
        if (e.d.von === "fass") ton("apfelschuss.fass", { laut: 0.35, hoehe: 0.6 }, 60);
      } else if (e.art === "abschnitt") {
        const A = e.A;
        state.stecken.length = 0;
        if (ANSAGEN[A.typ] && !state.demo && !state.angesagt.has(A.typ)) { state.angesagt.add(A.typ); state.ansage = { text: ANSAGEN[A.typ], t0: state.zeit, dauer: 2.5 }; }
      } else if (e.art === "stille") {
        state.ansage = null;
        if (!state.angesagt.has("schuss")) { state.angesagt.add("schuss"); state.ansage = { text: "Der Schuss: ein Bolzen, ein Apfel", t0: state.zeit + 0.55, dauer: 2.6 }; }
        state.letzter = S.schuss.B; state.sprung = 0; state.stecken.length = 0; state.jubel = 0;
        wechsle({ art: "schuss", akt: S.A.akt, n: e.n }, kern.ORT.links.x - 0.3, 2.2, 0.75);
        if (!state.autopilot && !zeiger && state.phase === "spiel") { tasten.w = 0.35; state.hand.q = kern.qAus(0.35); }
      } else if (e.art === "meister") {
        state.stecken.push({ art: "stamm", x: e.x + 0.5, y: e.y, w: Math.atan2(e.b.vy - e.b.g * 0.2, e.b.vx), t0: state.zeit });
        platzen(e.x, e.y, 0.5, e.b.vx, 3, false, 2.2); platzen(e.x, e.y, 0.45, e.b.vx * 0.3, 6, false, 1.4);
        kranz(e.x, e.y, 3.4, 0.55, 1, 20); kranz(e.x, e.y, 1.7, 0.35, 1, 12, ROT);
        zahl(`+${e.plus}`, e.x - 0.6, e.y + 0.5, 1.5, GOLD, 1.3);
        state.jubel = 1; state.stoss = 0.8;
        ton("apfelschuss.meister", { laut: 0.9 }, 0); ton("apfelschuss.treffer", { hoehe: 0.7, laut: 1 }, 0);
        if (state.phase === "spiel") kids()?.vibrate?.([12, 40, 24]);
        const akt = S.A.akt + 1, zu = { art: "markt", akt };
        wechsle(zu, e.x, e.y, 0.7, 0.4);
        state.wort = { text: farbenVon(zu).wort, t0: state.zeit + 0.75, dauer: 2.1 };
      } else if (e.art === "brett") {
        state.stecken.push({ art: "stamm", x: Math.min(e.x + 0.12, S.schuss.B.x - 0.15), y: Math.max(0.15, e.y), w: Math.atan2(e.b.vy - e.b.g * 0.2, e.b.vx), t0: state.zeit });
        for (let i = 0; i < 7; i += 1) teil("splitter", e.x, e.y, -Math.random() * 6, (Math.random() - 0.3) * 6, 0.6, 0.1, "#7c8fae");
        ton("apfelschuss.holz", { laut: 1 }, 0);
      } else if (e.art === "aus") schlussBild(S, e, state.phase === "zuschauen");
    }
  }

  // Die Runde ist aus: Das Plakat verliert seine Farben – vom Apfel aus, der
  // gefallen ist und als Einziges rot bleibt.
  function schlussBild(S, e, nurBild = false) {
    if (state.demo) { state.demo = null; return; }
    if (state.endet) return;
    // In der Aufzeichnung steht, dass hier Schluss war (c, Bit 4).
    if (state.phase === "spiel") { state.ort = { ...state.ort, c: state.probe | 4 }; gegner?.takt(state.punkte, state.ort); }
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms;
    state.grund = e.grund;
    state.ansage = null;
    state.wort = null;
    zeiger = null;
    if (e.grund === "boden" || e.grund === "topf") {
      const topf = e.grund === "topf";
      if (topf) {
        kranz(e.x, e.y, 4.2, 0.6, 1, 18, GOLD); kranz(e.x, e.y, 2.4, 0.5, 1, 12, "#ff9a2a");
        for (let i = 0; i < 26; i += 1) { const w = Math.random() * TAU, v = 2 + Math.random() * 8; teil("saft", e.x, e.y, Math.cos(w) * v, Math.sin(w) * v, 0.7 + Math.random() * 0.6, 0.08 + Math.random() * 0.16, i % 3 ? TINTE : "#ff9a2a"); }
        ton("apfelschuss.topf", { laut: 1 }, 0);
      } else {
        const p = []; for (let i = 0; i < 18; i += 1) { const w = i / 18 * TAU, r = i % 2 ? 0.62 + Math.random() * 0.12 : 0.9 + Math.random() * 0.35; p.push(Math.cos(w) * r, Math.sin(w) * r); }
        state.fleck = { x: e.x, r: 0.5, p, t0: state.zeit };
        platzen(e.x, 0.25, 0.5, 0, 14, false, 1.6);
        ton("apfelschuss.boden", { laut: 0.9 }, 0);
      }
      wechsle({ art: "markt", akt: -1 }, e.x, topf ? e.y : 0.1, 0.55, topf ? 0.22 : 0.12);
    } else {
      state.schreck = 1;
      state.apfelFall = { x: 0, y: 0, vx: 0.9, vy: e.grund === "zauder" ? 0.4 : 2.2, w: 0 };
    }
    ton("apfelschuss.aus", { laut: 0.6 }, 0);
    state.stoss = 1;
    if (nurBild) return;
    kids()?.vibrate?.([30, 40, 60]);
    clearStep();
    stepTimer = window.setTimeout(finish, ENDE_MS);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  // Was der Finger zieht: Richtung (entgegen dem Zug) und Kraft.
  function zugLesen() {
    if (!zeiger) return false;
    const dx = zeiger.x - zeiger.x0, dy = zeiger.y - zeiger.y0, l = Math.hypot(dx, dy);
    if (l < TOT_PX) { state.hand.st = 0; state.hand.zieht = false; return false; }
    let w = Math.atan2(dy, -dx);
    if (w < -Math.PI / 2) w += TAU;
    state.hand.q = kern.qAus(w);
    state.hand.st = clamp(Math.round((l - TOT_PX) / (ZUG_VOLL - TOT_PX) * K.STUFEN), 0, K.STUFEN);
    state.hand.zieht = true;
    return true;
  }

  // Die Eingabe für einen Schritt.
  const EIN = { q: 0, st: 0, los: false };
  function eingabe(S) {
    if (state.autopilot) {
      const h = pilot.hand(S, state.autopilot);
      state.hand.q = h.q; state.hand.zieht = true;
      EIN.q = h.q; EIN.st = h.st; EIN.los = h.los;
      return EIN;
    }
    EIN.q = state.hand.q; EIN.st = state.hand.st; EIN.los = false;
    // Beim Schuss zählt nur ein richtiger Zug: Wer kaum gespannt loslässt, setzt ab.
    if (state.los && S.schuss && state.los.st < 8) state.los = null;
    // Zwei Schüsse in denselben drei Schritten hätten in der Aufzeichnung nicht Platz.
    if (state.los && !state.probe) { EIN.q = state.los.q; EIN.st = state.los.st; EIN.los = true; state.los = null; }
    return EIN;
  }

  // Alle drei Schritte eine Probe: wohin er zeigt, wie weit gespannt, der Schuss darin.
  function aufzeichnen() {
    state.ort = { a: Math.round(kern.winkelAus(state.hand.q) * 180 / Math.PI), b: Math.round(state.sehne * K.STUFEN), c: state.probe };
    state.probe = 0;
    gegner?.takt(state.punkte, state.ort);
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
    // Nach drei und mehr mit einem Bolzen hält die Zeit kurz den Atem an –
    // nur für das Auge: Gerechnet wird in denselben Schritten.
    let f = 1;
    if (state.lupe > 0) { state.lupe -= dt; if (!ruhig()) f = state.lupe > 0.235 ? 0.08 : 0.42; }
    state.rest = Math.min(state.rest + dt * 1000 * f, 400);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      const ein = eingabe(S);
      if (ein.los) state.probe = ((ein.st * 2048 + ein.q) << 3) | (S.tick % K.EIN + 1);
      kern.schritt(S, ein);
      nachSchritt(S);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) aufzeichnen();
    }
    if (S.aus) state.rest = 0;
  }

  // Vor dem Start führt sich das Spiel selbst vor: ein Pilot auf einer eigenen Welt.
  let demoSaat = 11;
  function demoNeu() {
    demoSaat += 1;
    const r = kern.wuerfel(demoSaat * 7919);
    state.demo = { S: kern.neuerLauf(kern.neueWelt(r)), p: pilot.pilotNeu({ pause: 0.75, sicht: 0.5, geduld: 0.55, mut: 1.4, saat: demoSaat }), rest: 0 };
  }
  function demoTakt(dt) {
    const D = state.demo;
    if (!D) { demoNeu(); return; }
    D.rest = Math.min(D.rest + dt * 1000, 200);
    while (D.rest >= K.TAKT_MS) {
      D.rest -= K.TAKT_MS;
      const h = pilot.hand(D.S, D.p);
      state.hand.q = h.q;
      kern.schritt(D.S, h);
      ereignisse(D.S);
      if (!state.demo) { demoNeu(); return; }
      if (D.S.k >= 3) { demoNeu(); return; }
    }
  }

  const naeher = (v, ziel, k) => v + (ziel - v) * Math.min(1, k);
  function nebenbei(dt) {
    const S = lauf();
    state.stoss = Math.max(0, state.stoss - dt * 2.6);
    state.rueck = Math.max(0, state.rueck - dt * 6);
    state.jubel = Math.max(0, state.jubel - dt * (S.schuss ? 0.4 : 0.75));
    state.schreck = Math.max(0, state.schreck - dt * 3);
    teileTakt(dt);
    // Die Pfeiltasten drehen, zuerst langsam, gehalten schneller.
    if (tasten.links !== tasten.rechts && state.phase !== "zuschauen") {
      tasten.seit += dt;
      const v = lerp(TASTE_V0, TASTE_V1, clamp(tasten.seit / 0.45, 0, 1));
      tasten.w = clamp(tasten.w + (tasten.links ? 1 : -1) * v * dt, kern.winkelAus(0), kern.winkelAus(K.Q));
      state.hand.q = kern.qAus(tasten.w);
    } else tasten.seit = 0;
    if (tasten.spannt !== null) {
      tasten.spannt += dt;
      state.hand.st = clamp(Math.round(tasten.spannt / TASTE_SPANN * K.STUFEN), 1, K.STUFEN);
      state.hand.zieht = true;
    }
    // Die Armbrust im Bild. Der Finger wirkt sofort; Pilot und Aufzeichnung werden geglättet.
    const vonSelbst = state.demo || state.autopilot || state.phase === "zuschauen";
    const zitter = kern.zittern(S);
    let ziel = kern.winkelAus(state.hand.q);
    if (vonSelbst) {
      state.handW = naeher(state.handW ?? ziel, ziel, dt * 16);
      state.w = state.handW + zitter;
      if (state.phase !== "zuschauen") state.sehne = S.laden > 6 || state.endet ? 0 : Math.min(1, state.sehne + dt / 0.3);
      else state.sehne = naeher(state.sehne, state.hand.st / K.STUFEN, dt * 30);
    } else {
      state.w = ziel + zitter;
      const s = state.hand.zieht && !state.endet ? state.hand.st / K.STUFEN : 0;
      state.sehne = s > state.sehne ? naeher(state.sehne, s, dt * 45) : s;
    }
    if (S.schuss || state.szene?.art === "schuss") state.blick = naeher(state.blick, 1, dt * 14);
    else { const c = Math.cos(state.w); if (Math.abs(c) > 0.14) state.blick = clamp(state.blick + Math.sign(c) * dt * 11, -1, 1); else state.blick = clamp(state.blick + (state.blick < 0 ? -1 : 1) * dt * 11, -1, 1); }
    state.bolzenDa = S.laden > 0 ? clamp(1 - S.laden / (K.LADEN * 0.6), 0, 1) : 1;
    // Wind, Lauben, Knecht: Alles kommt und geht weich.
    state.windBild = naeher(state.windBild, S.wind, dt * 3);
    state.windWeg += state.windBild * dt * 1.6; state.wolkenWeg += state.windBild * dt * 0.25;
    const mit = S.schuss ? [] : S.A.mit;
    state.laube = naeher(state.laube, mit.includes("fenster") ? 1 : 0, dt * 7);
    state.knecht = naeher(state.knecht, mit.includes("stein") || mit.includes("topf") ? 1 : 0, dt * 6);
    // Das Volk raunt, wenn ein Apfel tief fällt.
    let tief = 0;
    if (!state.endet) for (const d of S.dinge) if (d.art === "apfel") { const t = kern.zeitSeit(S, d), y = kern.dingY(d, t); if (d.vy - d.g * t < 0 && y < 3.6) tief = Math.max(tief, 1 - y / 3.6); }
    state.raunen = naeher(state.raunen, tief, dt * 8);
    const f = state.apfelFall;
    if (f) { f.vy -= 13 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.w -= 7 * dt; const u = -(state.letzter?.y ?? 3) + 0.3; if (f.y < u) { f.y = u; f.vy = Math.abs(f.vy) > 1.5 ? -f.vy * 0.4 : 0; f.vx *= 0.6; } }
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "bereit") demoTakt(dt);
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Ist die Runde aus, läuft die Uhr weiter, und die Aufzeichnung hält das
    // Ende fest: So sieht man es beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      gegner?.takt(state.punkte, state.ort);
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
    malTakt();
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf in seiner eigenen Welt: Der Zufall hält die Saat
  // (geist.js, zuschauer), und jeder Schuss fällt im selben Schritt wie damals.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.demo = null;
    effekteLeeren();
    state.wort = null;
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    kulisseAn();
  }

  function zuschauenTakt() {
    const L = zuschauer?.lauf;
    const S = state.S;
    if (!L?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), L.dauer), breit = K.TAKT_MS * K.EIN;
    let n = 0;
    while (!state.endet && !S.aus && S.ms + K.TAKT_MS <= t + 1e-6 && n < 200) {
      const v = S.tick % K.EIN;
      if (v === 0) {
        // Damals war hier Schluss (c, Bit 4).
        if (state.schauC & 4) { S.aus = true; schlussBild(S, { grund: "aus", x: 0, y: 1 }, true); break; }
        // Die Probe am Ende dieser drei Schritte sagt, was in ihnen geschah.
        const o = L.ort(S.ms + breit), jetzt = L.ort(S.ms);
        state.schauC = o ? Math.round(o.c) || 0 : 0;
        if (jetzt) { state.hand.q = kern.qAus(jetzt.a * Math.PI / 180); state.hand.st = clamp(Math.round(jetzt.b), 0, K.STUFEN); state.hand.zieht = true; }
      }
      const c = state.schauC, wert = c >> 3;
      EIN.los = (c & 3) === v + 1; EIN.q = EIN.los ? wert & 2047 : state.hand.q; EIN.st = EIN.los ? Math.min(K.STUFEN, wert >> 11) : 0;
      kern.schritt(S, EIN);
      nachSchritt(S);
      n += 1;
    }
    state.rest = state.endet ? 0 : clamp(t - S.ms, 0, K.TAKT_MS);
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt, sobald man aufsetzt (der erste Zug zählt schon) – oder
  // im Live-Modus zum gemeinsamen Start (game-shell.js, live.los).
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.demo = null;
    state.rest = 0;
    state.los = null;
    state.probe = 0;
    effekteLeeren();
    state.hand.st = 0;
    state.hand.zieht = false;
    state.sehne = 0;
    state.jubel = 0;
    state.stecken.length = 0;
    if (state.wort) { state.wort.t0 = state.zeit - 9; state.wort.dauer = 9.45; }
    shell.setPhase("play");
    zugLesen();
    aufzeichnen();
    gegner?.los();
    kulisseAn();
    kids()?.vibrate?.(8);
  }

  function startRun() {
    clearStep();
    stopLoop();
    kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    Object.assign(state, {
      phase: "bereit", demo: null, punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, lupe: 0, los: null, schauC: 0, probe: 0,
      ort: { a: 90, b: 0, c: 0 }, w: Math.PI / 2, handW: null, sehne: 0, rueck: 0, bolzenDa: 1, laube: 0, knecht: 0, windBild: 0, windWeg: 0, wolkenWeg: 0,
      stecken: [], fleck: null, letzter: null, schreck: 0, sprung: 0, apfelFall: null, stoss: 0, ansage: null, angesagt: new Set(), jubel: 0, raunen: 0, wechsel: null,
      szene: { art: "markt", akt: 0 }, wort: { text: "ALTDORF", t0: erstesMal ? 0.55 : -9, dauer: 1e9 },
    });
    state.hand.q = kern.qAus(Math.PI / 2); state.hand.st = 0; state.hand.zieht = false;
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt || {});
    zeiger = null;
    tasten.links = false; tasten.rechts = false; tasten.spannt = null; tasten.w = Math.PI / 2;
    effekteLeeren();
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt aps-prompt", "");
    shell.play.append(promptEl, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    sicherPx = null;
    messen();
    promptSetzen();
    // Beim allerersten Mal liegt das Plakat in zwei Farben da – dann läuft die Farbe hinein.
    if (erstesMal && !ruhig()) { state.szene = { art: "markt", akt: -1 }; wechsle({ art: "markt", akt: 0 }, 0, 3.2, 0.9, 0.25); }
    erstesMal = false;
    demoNeu();
    plakatHolen({ art: "markt", akt: 0 }, true);
    plakatHolen(state.szene, true);

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  // Der Satz vor dem Start.
  let promptEl = null;
  function promptSetzen() {
    if (!promptEl) return;
    const text = state.beruehrung
      ? "Irgendwo zurückziehen, zielen, loslassen. Kein Apfel darf zu Boden fallen!"
      : "Mit der Maus zurückziehen, zielen, loslassen (oder ← → und Leertaste). Kein Apfel darf zu Boden fallen!";
    if (promptEl.textContent !== text) promptEl.textContent = text;
    // Hochkant steht er unter dem Platz, quer am unteren Rand.
    const oben = view.hoch ? `${Math.round(view.markt.oy + (view.cssH - view.markt.oy) * 0.58)}px` : "";
    if (promptEl.style.top !== oben) promptEl.style.top = oben;
    promptEl.classList.toggle("aps-unten", !view.hoch);
  }

  function zaehleHoch(ziel) {
    const zahlEl = host.querySelector(".cm-result-score");
    if (!zahlEl) return;
    if (ruhig() || ziel <= 1) { zahlEl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 4);
    const start = performance.now();
    zahlEl.textContent = "0";
    const weiter = (now) => {
      if (!zahlEl.isConnected) return;
      const k = Math.min(1, (now - start) / dauer);
      zahlEl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k))));
      if (k < 1) window.requestAnimationFrame(weiter);
    };
    window.requestAnimationFrame(weiter);
  }

  const GRUND_TEXT = {
    boden: "Ein Apfel ist gefallen",
    topf: "In den Pechtopf geschossen",
    tief: "Zu tief geschossen",
    daneben: "Am Apfel vorbei",
    zauder: "Zu lange gezögert",
    aus: "",
  };
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    state.phase = "ende";
    zeiger = null;
    const punkte = state.punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    // Unter der Zahl, wie sie zustande kam – wenn mehr dabei war als einzelne Äpfel.
    const S = state.S;
    const mehr = S.mehr > 0 || S.gold > 0 || S.schuesse > 0;
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: mehr ? [
        { was: `${S.aepfel} ${S.aepfel === 1 ? "Apfel" : "Äpfel"}`, punkte: S.aepfel },
        S.mehr ? { was: "mehrere mit einem Bolzen", punkte: S.mehr } : null,
        S.gold ? { was: S.gold === 1 ? "1 goldener" : `${S.gold} goldene`, mal: `× ${K.GOLD}`, punkte: S.gold * K.GOLD } : null,
        S.schuesse ? { was: S.schuesse === 1 ? "Der Schuss" : `Der Schuss, ${S.schuesse}-mal`, punkte: S.schussPunkte } : null,
      ].filter(Boolean) : null,
      detail: [GRUND_TEXT[state.grund] || "", `${S.abgeschossen} Bolzen`, `${Math.round((state.dauer || S.ms) / 1000)} s`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Apfelschuss",
    area: "geschwindigkeit",
    accent: "#E2261C",
    accentDark: "#8f1118",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "appleShot", fassung: "a1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "appleShot", host, art: "tempo", fassung: "a1", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // ---------------------------------------------------------------------------
  // Finger, Maus, Tasten
  // ---------------------------------------------------------------------------
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (event.button > 0 || state.phase === "zuschauen" || state.phase === "ende" || state.endet) return;
    // Der zweite Finger zählt nicht: Der erste zielt.
    if (zeiger) return;
    zeiger = { id: event.pointerId, x0: event.clientX, y0: event.clientY, x: event.clientX, y: event.clientY };
    try { host.setPointerCapture?.(event.pointerId); } catch {}
    if (state.phase === "bereit" && !shell.live) losGehts();
  });
  host.addEventListener("pointermove", (event) => {
    if (!zeiger || event.pointerId !== zeiger.id) return;
    zeiger.x = event.clientX;
    zeiger.y = event.clientY;
    if (zugLesen()) tasten.w = kern.winkelAus(state.hand.q);
  });
  window.addEventListener("pointerup", (event) => {
    if (!zeiger || event.pointerId !== zeiger.id) return;
    // Der letzte Punkt zählt mit – ausser der Finger rutscht beim Abheben.
    if (Math.hypot(event.clientX - zeiger.x, event.clientY - zeiger.y) > 6) { zeiger.x = event.clientX; zeiger.y = event.clientY; }
    if (zugLesen() && state.phase === "spiel" && !state.endet) state.los = { q: state.hand.q, st: state.hand.st };
    zeiger = null;
    state.hand.zieht = false;
  });
  window.addEventListener("pointercancel", (event) => {
    if (!zeiger || event.pointerId !== zeiger.id) return;
    zeiger = null;
    state.hand.zieht = false;
  });
  window.addEventListener("blur", () => { zeiger = null; state.hand.zieht = false; tasten.links = false; tasten.rechts = false; tasten.spannt = null; });

  const LINKS = new Set(["ArrowLeft", "a", "A"]);
  const RECHTS = new Set(["ArrowRight", "d", "D"]);
  document.addEventListener("keydown", (event) => {
    const k = event.key;
    if (k !== " " && k !== "Enter" && !LINKS.has(k) && !RECHTS.has(k)) return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    if (state.phase === "zuschauen" || state.phase === "ende" || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    if (event.repeat) return;
    if (state.phase === "bereit" && !shell.live) losGehts();
    if (LINKS.has(k)) tasten.links = true;
    else if (RECHTS.has(k)) tasten.rechts = true;
    else if (k === " " && tasten.spannt === null && !zeiger) { tasten.spannt = 0; state.hand.st = 1; }
  });
  document.addEventListener("keyup", (event) => {
    const k = event.key;
    if (LINKS.has(k)) tasten.links = false;
    else if (RECHTS.has(k)) tasten.rechts = false;
    else if (k === " " && tasten.spannt !== null) {
      tasten.spannt = null;
      state.hand.zieht = false;
      if (state.phase === "spiel" && !state.endet) state.los = { q: state.hand.q, st: state.hand.st };
    }
  });

  window.addEventListener("resize", () => { sicherPx = null; messen(); promptSetzen(); });
  window.addEventListener("orientationchange", () => { sicherPx = null; messen(); promptSetzen(); });
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Die Welt als Text: die ersten n Abschnitte – für die Prüfung «dieselbe Welt».
  function kursText(n = 20) {
    const z = (v) => Math.round(v * 100) / 100;
    const raus = [];
    for (let k = 0; k <= n; k += 1) {
      const A = kern.abschnitt(state.S.W, k);
      raus.push([k, A.typ, A.mit.join("+"), z(A.wind), A.dauer,
        A.schuss ? `S${z(A.schuss.x)}/${z(A.schuss.a)}/${z(A.schuss.p1)}/${z(A.schuss.ph1)}` : A.wuerfe.map((d) => `${d.art[0]}${d.von}@${z(d.t)}:${z(d.vx)}/${z(d.vy)}`).join(",")].join(" "));
    }
    return raus.join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappApfelschuss = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, pilot, plakatHolen, malTakt, teile: TEILE,
    // Wo ein Punkt des Platzes gerade im Bild steht (CSS-Pixel der Leinwand).
    bildVon: (x, y) => { const A = ansichtVon(state.szene); return { x: A.ox + x * A.mc, y: A.oy - y * A.mc }; },
    // Der eingebaute Pilot spielt (true, oder { sicht, pause, winkel, … saat }) oder die Hand (false).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null;
    },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
