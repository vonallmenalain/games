
  // ---------------------------------------------------------------------------
  // Die Stimmung: Mondnacht, Schneefall, Nebel, Morgenrot
  // ---------------------------------------------------------------------------
  // Alle Farben des Bildes hängen an der Uhr des Laufs. mond: aus welcher
  // Richtung das Licht kommt (rad), lang: wie lang die Schatten fallen (mal
  // die Höhe). Der Mond wandert, und mit ihm jeder Schatten.
  const STUFEN = [
    { t: 0, hell: [0.70, 0.84, 1.0], dunkel: [0.10, 0.17, 0.55], eis: [0.05, 0.17, 0.42], glanz: [0.85, 0.95, 1.0], nebel: [0.30, 0.42, 0.85], dicht: 0.14, nah: 9, weit: 24, funkel: 1, flocken: 0.1, wind: 0.1, mond: -2.45, lang: 2.1, fig: [0.88, 0.95, 1.10], glut: 0.17, rand: 0.75 },
    { t: 26, hell: [0.72, 0.83, 1.0], dunkel: [0.13, 0.19, 0.56], eis: [0.06, 0.18, 0.42], glanz: [0.85, 0.93, 1.0], nebel: [0.42, 0.50, 0.88], dicht: 0.2, nah: 9, weit: 24, funkel: 0.9, flocken: 0.3, wind: 0.2, mond: -2.15, lang: 1.8, fig: [0.89, 0.94, 1.09], glut: 0.16, rand: 0.75 },
    { t: 38, hell: [0.80, 0.80, 0.98], dunkel: [0.27, 0.24, 0.60], eis: [0.13, 0.17, 0.42], glanz: [0.7, 0.72, 0.9], nebel: [0.62, 0.60, 0.90], dicht: 0.42, nah: 8, weit: 21, funkel: 0.3, flocken: 1, wind: 0.8, mond: -1.95, lang: 1.4, fig: [0.88, 0.86, 1.0], glut: 0.13, rand: 0.6 },
    { t: 62, hell: [0.80, 0.82, 0.97], dunkel: [0.27, 0.27, 0.60], eis: [0.13, 0.19, 0.42], glanz: [0.7, 0.75, 0.9], nebel: [0.66, 0.70, 0.92], dicht: 0.5, nah: 7.5, weit: 20, funkel: 0.3, flocken: 0.9, wind: 0.9, mond: -1.6, lang: 1.3, fig: [0.88, 0.88, 1.0], glut: 0.13, rand: 0.55 },
    { t: 76, hell: [0.74, 0.93, 0.90], dunkel: [0.10, 0.36, 0.46], eis: [0.05, 0.30, 0.36], glanz: [0.8, 1.0, 0.95], nebel: [0.62, 0.86, 0.84], dicht: 0.8, nah: 5.5, weit: 16, funkel: 0.3, flocken: 0.3, wind: 0.1, mond: -1.35, lang: 1.2, fig: [0.86, 0.98, 0.95], glut: 0.12, rand: 0.5 },
    { t: 98, hell: [0.78, 0.93, 0.89], dunkel: [0.14, 0.36, 0.47], eis: [0.07, 0.30, 0.38], glanz: [0.9, 1.0, 0.92], nebel: [0.72, 0.88, 0.84], dicht: 0.78, nah: 5.5, weit: 16.5, funkel: 0.3, flocken: 0.2, wind: 0.1, mond: -1.1, lang: 1.6, fig: [0.9, 0.98, 0.93], glut: 0.12, rand: 0.5 },
    { t: 116, hell: [1.0, 0.82, 0.74], dunkel: [0.40, 0.20, 0.56], eis: [0.34, 0.20, 0.44], glanz: [1.0, 0.86, 0.62], nebel: [1.0, 0.66, 0.58], dicht: 0.4, nah: 8, weit: 24, funkel: 0.8, flocken: 0.15, wind: 0.15, mond: -0.65, lang: 2.7, fig: [1.05, 0.9, 0.88], glut: 0.1, rand: 0.6 },
    { t: 160, hell: [1.0, 0.89, 0.76], dunkel: [0.45, 0.28, 0.60], eis: [0.36, 0.28, 0.46], glanz: [1.0, 0.93, 0.7], nebel: [1.0, 0.76, 0.58], dicht: 0.36, nah: 8, weit: 24, funkel: 1, flocken: 0.1, wind: 0.15, mond: -0.35, lang: 2.3, fig: [1.08, 0.96, 0.88], glut: 0.08, rand: 0.55 },
  ];
  const stimmung = { hell: [0, 0, 0], dunkel: [0, 0, 0], eis: [0, 0, 0], glanz: [0, 0, 0], nebel: [0, 0, 0], fig: [1, 1, 1], dicht: 0, nah: 9, weit: 24, funkel: 1, flocken: 0.1, wind: 0, mond: -2.4, lang: 2, glut: 0.1, rand: 0.7, mx: -0.7, my: -0.7 };
  const FARBEN = ["hell", "dunkel", "eis", "glanz", "nebel", "fig"];
  const WERTE = ["dicht", "nah", "weit", "funkel", "flocken", "wind", "mond", "lang", "glut", "rand"];
  function stimmungTakt() {
    const t = state.S ? (state.endet ? state.dauer : state.S.ms) / 1000 : 0;
    let i = 0;
    while (i < STUFEN.length - 2 && t >= STUFEN[i + 1].t) i += 1;
    const A = STUFEN[i], B = STUFEN[i + 1], k = glatt((t - A.t) / (B.t - A.t));
    for (const f of FARBEN) for (let c = 0; c < 3; c += 1) stimmung[f][c] = lerp(A[f][c], B[f][c], k);
    for (const f of WERTE) stimmung[f] = lerp(A[f], B[f], k);
    stimmung.mx = Math.cos(stimmung.mond);
    stimmung.my = Math.sin(stimmung.mond);
  }

  // ---------------------------------------------------------------------------
  // Die Kamera
  // ---------------------------------------------------------------------------
  function kameraTakt(dt) {
    const F = state.fuchs, S = state.S;
    let zx = F.x, zy = F.y, zoom = 1;
    if (state.phase === "bereit") {
      zy += (view.hM < 24 ? 3.4 : 1.6) + Math.sin(state.zeit * 0.5) * 0.12;
      zx += Math.sin(state.zeit * 0.31) * 0.25;
    } else if (!state.endet) {
      const v = Math.hypot(S.f.vx, S.f.vy) || 1, weit = 2.3 * Math.min(1, v / 7);
      zx += (S.f.vx / v) * weit; zy += (S.f.vy / v) * weit;
      let n = 0;
      for (const D of S.hunde) if (D.z < kern.TAUMEL && D.dist < 16) n += 1;
      zoom = 1 - 0.022 * Math.min(6, Math.max(0, n - 1));
    } else zoom = 1.1;
    const k = 1 - Math.exp(-dt * (state.endet ? 2.4 : 4.2));
    if (!state.camDa) { cam.x = zx; cam.y = zy; cam.zoom = zoom; state.camDa = true; }
    cam.x += (zx - cam.x) * k; cam.y += (zy - cam.y) * k;
    cam.zoom += (zoom - cam.zoom) * (1 - Math.exp(-dt * 1.4));
    cam.wx = cam.x; cam.wy = cam.y;
  }

  // ---------------------------------------------------------------------------
  // Die Tiere: ein gebogener Streifen aus dem Bogen, vier Beine, ein Schwanz
  // ---------------------------------------------------------------------------
  // mp: Meter je Bildpunkt des Bogens; anker: welcher Bildpunkt auf dem Ort des
  // Kerns liegt; wurzel: wo der Schwanz ansetzt (0: keiner, der schwingt);
  // vorn, hinten: wo die Beine sitzen; seit, griff: wie weit aussen, wie weit
  // sie ausgreifen (m); pf: die Pfote (m).
  const FIG = [
    { bild: "hund0", mp: 0.0075, dick: 1.2, anker: 190, wurzel: 74, vorn: 192, hinten: 92, seit: 0.21, griff: 0.42, pf: 0.1, bein: [0.97, 0.94, 0.88], hoch: 0.62 },
    { bild: "hund1", mp: 0.0080, dick: 1.2, anker: 211, wurzel: 96, vorn: 208, hinten: 112, seit: 0.17, griff: 0.58, pf: 0.09, bein: [0.36, 0.33, 0.48], hoch: 0.72 },
    { bild: "hund2", mp: 0.0077, dick: 1.12, anker: 189, wurzel: 0, vorn: 188, hinten: 80, seit: 0.24, griff: 0.4, pf: 0.12, bein: [0.78, 0.45, 0.22], hoch: 0.66 },
    { bild: "hund3", mp: 0.0082, dick: 1.12, anker: 262, wurzel: 110, vorn: 256, hinten: 132, seit: 0.29, griff: 0.52, pf: 0.15, bein: [0.36, 0.39, 0.55], hoch: 0.9 },
    { bild: "hund4", mp: 0.0074, dick: 1.2, anker: 156, wurzel: 48, vorn: 158, hinten: 60, seit: 0.14, griff: 0.2, pf: 0.075, bein: [0.5, 0.32, 0.22], hoch: 0.34 },
    { bild: "fuchs", mp: 0.0074, dick: 1.42, anker: 208, wurzel: 118, vorn: 216, hinten: 134, seit: 0.17, griff: 0.42, pf: 0.1, bein: [0.2, 0.12, 0.16], hoch: 0.5 },
  ];
  const FUCHS = 5;
  const BEIN = [[0, -1, 0], [0, 1, 0.13], [1, -1, 0.47], [1, 1, 0.6]];   // vorn?, Seite, Versatz im Galopp
  const GLIED = 5;
  function tierNeu(art, x, y, h) {
    const T = { art, x, y, h, v: 0, ph: Math.random(), bieg: 0, atem: Math.random(), hoch: 0, z: 0, t: 0, sx: new Float32Array(GLIED), sy: new Float32Array(GLIED), ox: new Float32Array(GLIED), oy: new Float32Array(GLIED), lx: x, ly: y, wo: "", id: 0, da: true };
    const F = FIG[art], L = (F.wurzel * F.mp) / (GLIED - 1);
    for (let i = 0; i < GLIED; i += 1) {
      const d = (F.anker - F.wurzel) * F.mp + L * i;
      T.sx[i] = x - Math.cos(h) * d; T.sy[i] = y - Math.sin(h) * d; T.ox[i] = h; T.oy[i] = 0;
    }
    return T;
  }
  // Der Schwanz: eine Kette von Winkeln, jeder federt dem vorderen nach – in
  // der Kurve schwingt er aus, nach dem Haken noch einmal zurück.
  function schwanzTakt(T, dt, wedel) {
    const F = FIG[T.art];
    if (!F.wurzel) return;
    const L = (F.wurzel * F.mp) / (GLIED - 1), d0 = (F.anker - F.wurzel) * F.mp, w0 = T.h - T.bieg * 0.6;
    T.sx[0] = T.x - Math.cos(T.h - T.bieg * 0.3) * d0; T.sy[0] = T.y - Math.sin(T.h - T.bieg * 0.3) * d0;
    let soll = w0 + wedel * Math.sin(state.zeit * (T.art === FUCHS ? 3.4 : 11) + T.id);
    const teilung = Math.max(1, Math.ceil(dt / 0.012)), q = dt / teilung;
    for (let i = 1; i < GLIED; i += 1) {
      const k = 210 - i * 30, c = 0.62 * Math.sqrt(k);
      let w = T.ox[i], v = T.oy[i];
      for (let n = 0; n < teilung; n += 1) { v += (drehWeg(soll - w) * k - v * c) * q; w += v * q; }
      const ab = clamp(drehWeg(w - soll), -0.62, 0.62);
      w = soll + ab;
      T.ox[i] = drehWeg(w); T.oy[i] = v;
      T.sx[i] = T.sx[i - 1] - Math.cos(w) * L; T.sy[i] = T.sy[i - 1] - Math.sin(w) * L;
      soll = w;
    }
  }
  // Ein Schritt weiter: Galopp, Pfoten in den Schnee, Schwanz, Atem.
  function tierSchritt(T, x, y, h, w, dt, o = {}) {
    const F = FIG[T.art];
    const dx = x - T.x, dy = y - T.y, weg = Math.sqrt(dx * dx + dy * dy);
    T.x = x; T.y = y; T.h = h;
    if (dt <= 0) return;
    const v = weg / dt;
    T.v += (v - T.v) * Math.min(1, dt * 14);
    T.bieg += (clamp(w / Math.max(4, T.v), -0.6, 0.6) - T.bieg) * Math.min(1, dt * 16);
    if (!o.liegt && T.hoch <= 0.02) {
      const ph0 = T.ph, zug = (2 * F.griff) / 0.35;
      T.ph += Math.min(weg, 1.2) / zug;
      const c = Math.cos(h), s = Math.sin(h);
      for (const [vorn, seite, ab] of BEIN) {
        if (Math.floor(ph0 + ab) === Math.floor(T.ph + ab)) continue;
        const d = ((vorn ? F.vorn : F.hinten) - F.anker) * F.mp + F.griff * 0.9, q = seite * F.seit * 1.15;
        const fx = x + c * d - s * q, fy = y + s * d + c * q;
        stempel(fx, fy, h, F.pf * 1.5, F.pf * 1.15, 0, o.eis ? 0.25 : 1);
        if (!o.eis && T.v > 5 && Math.random() < 0.5) teil("klumpen", fx, fy, 0.05, -c * T.v * 0.2 + (Math.random() - 0.5), -s * T.v * 0.2 + (Math.random() - 0.5), 1.6 + Math.random(), 0.35, 0.05);
      }
    }
    schwanzTakt(T, dt, o.wedel ?? (T.v < 1 ? 0.2 : 0.05));
    T.atem -= dt * (0.6 + T.v * 0.18);
    if (T.atem < 0 && !o.still) {
      T.atem = 0.75 + Math.random() * 0.4;
      const n = (FIG[T.art].bild === "hund3" ? 0.92 : 0.64);
      teil("atem", x + Math.cos(h) * n, y + Math.sin(h) * n, 0.4, Math.cos(h) * (1.2 + T.v * 0.7), Math.sin(h) * (1.2 + T.v * 0.7), 0.25, 0.8, T.art === 3 ? 0.42 : 0.27);
    }
  }
  function schlittern(x0, y0, x1, y1, breit, kraft) {
    const dx = x1 - x0, dy = y1 - y0, l = Math.sqrt(dx * dx + dy * dy);
    if (l > 0.02 && l < 2) stempel((x0 + x1) / 2, (y0 + y1) / 2, Math.atan2(dy, dx), l / 2 + 0.16, breit, 1, kraft);
  }
  function tiereTakt(dt) {
    const S = state.S, F = S.f;
    const a = laeuft() && state.phase !== "bereit" ? clamp(state.rest / K.TAKT_MS, 0, 1) : 1;
    // Der Fuchs.
    const T = state.fuchs;
    if (state.tode && state.tode.grund !== "wasser") {
      const q = state.tode;
      tierSchritt(T, q.x, q.y, q.h, 0, dt, { liegt: true, still: true });
    } else {
      const x = lerp(vor.x, F.x, a), y = lerp(vor.y, F.y, a), h = vor.h + drehWeg(F.h - vor.h) * a;
      const ox = T.x, oy = T.y;
      tierSchritt(T, x, y, h, F.w, dt, { eis: F.eis, wedel: state.phase === "bereit" ? 0.22 : undefined });
      if (laeuft() && dt > 0) {
        const v = Math.hypot(F.vx, F.vy), quer = Math.abs(Math.cos(h) * F.vy - Math.sin(h) * F.vx);
        const stark = F.hak > 0 ? 1 : clamp((quer - 0.9) / 2.2, 0, 1);
        if (stark > 0.05 && v > 0.6) {
          schlittern(ox, oy, x, y, F.eis ? 0.1 : 0.16 + 0.2 * stark, F.eis ? 0.35 : 0.5 + 0.5 * stark);
          const n = F.eis ? 0.15 : 1, vx = F.vx / (v || 1), vy = F.vy / (v || 1);
          state.kochen += dt * (F.hak > 0 ? 170 : 46 * stark) * n;
          const st = Math.floor(state.kochen);
          state.kochen -= st;
          if (st) stieben(x - Math.cos(h) * 0.25, y - Math.sin(h) * 0.25, vx, vy, st, 1.6 + v * 0.55 + (F.hak > 0 ? 2.2 : 0));
        }
      }
    }
    // Die Meute.
    for (const [id, Q] of state.tiere) Q.da = false;
    for (const D of S.hunde) {
      let Q = state.tiere.get(D.id);
      if (!Q) { Q = tierNeu(D.art, D.x, D.y, D.h); Q.id = D.id; state.tiere.set(D.id, Q); }
      Q.da = true; Q.z = D.z; Q.t = D.t; Q.hoch = D.hoch; Q.wo = D.wo; Q.dist = D.dist;
      const px = D.px ?? D.x, py = D.py ?? D.y, ph = D.ph ?? D.h, nah = Math.abs(D.x - px) + Math.abs(D.y - py) < 2;
      const x = nah ? lerp(px, D.x, a) : D.x, y = nah ? lerp(py, D.y, a) : D.y, h = ph + drehWeg(D.h - ph) * a;
      const ox = Q.x, oy = Q.y, liegt = D.z === kern.TAUMEL || D.z === kern.SITZT;
      tierSchritt(Q, x, y, h, D.w, dt, { liegt, wedel: D.z === kern.SITZT ? 0.25 : undefined, eis: false });
      if (dt > 0 && D.z === kern.TAUMEL && D.wo !== "wasser") {
        if (Q.v > 1) { stempel(x, y, h, 0.55, 0.5, 2, 0.8); if (Math.random() < 0.7) stieben(x, y, D.vx / (Q.v + 1), D.vy / (Q.v + 1), 2, 3); }
      } else if (dt > 0 && D.z < kern.TAUMEL && laeuft()) {
        const quer = Math.abs(Math.cos(h) * D.vy - Math.sin(h) * D.vx);
        if (quer > 1.7 && D.hoch <= 0) { schlittern(ox, oy, x, y, 0.2, 0.55); if (Math.random() < 0.4) stieben(x, y, D.vx / 9, D.vy / 9, 2, 3); }
      }
    }
    for (const [id, Q] of state.tiere) if (!Q.da) state.tiere.delete(id);
  }
  function todTakt(dt) {
    const q = state.tode;
    q.t += dt;
    const k = Math.min(1, dt * 3.2);
    q.vx -= q.vx * k; q.vy -= q.vy * k; q.dw -= q.dw * k;
    if (q.grund !== "hund" && q.t < 0.05) { q.vx *= -0.35; q.vy *= -0.35; }
    q.x += q.vx * dt; q.y += q.vy * dt; q.h += q.dw * dt;
    if (q.t < 0.5 && Math.hypot(q.vx, q.vy) > 0.6) stempel(q.x, q.y, q.h, 0.5, 0.45, 2, 0.9);
  }

  // ---------------------------------------------------------------------------
  // Zeichnen in Bildpunkten: Orte des Landes ins Bild, mit Höhe
  // ---------------------------------------------------------------------------
  // Der Blick kommt senkrecht aus BLICK_H Metern: Was hoch ist, wandert nach
  // aussen. So stehen Tannen und Dächer räumlich im Bild.
  const BLICK_H = 27;
  let M = 48, OX = 0, OY = 0, CX = 0, CY = 0;
  const lupe = (h) => 1 / (1 - h / BLICK_H);
  const bx = (x, h) => CX + (x - OX) * M * (h ? lupe(h) : 1);
  const by = (y, h) => CY + (y - OY) * M * (h ? lupe(h) : 1);
  let fr = 1, fg = 1, fb = 1;                    // die Farbe des Lichts auf Figuren
  // Ein gedrehtes Rechteck um (x, y), Masse in Bildpunkten.
  function fig(B, name, x, y, w, h, dreh, r, g0, b, a, ex, sch) {
    const c = Math.cos(dreh) * 0.5, s = Math.sin(dreh) * 0.5;
    const ux = c * w, uy = s * w, vx = -s * h, vy = c * h;
    viereck(B, U[name], x - ux - vx, y - uy - vy, x + ux - vx, y + uy - vy, x + ux + vx, y + uy + vy, x - ux + vx, y - uy + vy, r, g0, b, a, ex, sch);
  }
  // Ein Band von (x0, y0) nach (x1, y1).
  function band(B, name, x0, y0, x1, y1, breit, r, g0, b, a, ex, sch) {
    const dx = x1 - x0, dy = y1 - y0, l = Math.sqrt(dx * dx + dy * dy) || 1, nx = (-dy / l) * breit * 0.5, ny = (dx / l) * breit * 0.5;
    viereck(B, U[name], x0 - nx, y0 - ny, x1 - nx, y1 - ny, x1 + nx, y1 + ny, x0 + nx, y0 + ny, r, g0, b, a, ex, sch);
  }

  // Ein Tier: art, Ort, Kurs – o: { a Deckkraft, hell, kurz Länge, rolle Winkel,
  // halb nur vorn (im Wasser), farbe [r, g, b], ex }.
  const SPX = new Float32Array(24), SPY = new Float32Array(24), SNX = new Float32Array(24), SNY = new Float32Array(24), SU = new Float32Array(24);
  function tierZeichnen(T, o) {
    const F = FIG[T.art], B0 = U[F.bild], hoch = T.hoch || 0;
    const gr = (1 + 0.12 * hoch) * (o.gross || 1), mp = F.mp * gr;
    const lauf = clamp(T.v / 6, 0, 1), welle = Math.sin(T.ph * TAU);
    const dehn = (o.kurz || 1) * (1 + 0.07 * lauf * welle), breit = (1 - 0.05 * lauf * welle) * (o.rolle !== undefined ? Math.cos(o.rolle) : 1);
    const h = T.h, x0 = T.x, y0 = T.y, hz = hoch * 1.1;
    const bieg = T.bieg * 1.25;
    // Die Mittellinie: Schwanz aus seinen Gliedern, der Leib als Bogen.
    let n = 0;
    const put = (x, y, w, u) => { SPX[n] = bx(x, hz); SPY[n] = by(y, hz); SNX[n] = -Math.sin(w); SNY[n] = Math.cos(w); SU[n] = u; n += 1; };
    if (F.wurzel && !o.halb) {
      for (let i = GLIED - 1; i >= 1; i -= 1) {
        const k = i - 1, w = Math.atan2(T.sy[k] - T.sy[i], T.sx[k] - T.sx[i]);
        put(T.sx[i], T.sy[i], w, F.wurzel * (1 - i / (GLIED - 1)));
      }
    }
    const ab = o.halb ? F.anker - 14 : F.wurzel, N = 7;
    for (let i = 0; i <= N; i += 1) {
      const u = ab + ((B0.w - ab) * i) / N, d = (u - F.anker) * mp * dehn, w = h + bieg * d * 1.3, m = h + bieg * d * 0.65;
      put(x0 + Math.cos(m) * d, y0 + Math.sin(m) * d, w, u);
    }
    const hh = B0.h * 0.5 * mp * M * breit * F.dick;
    const a = o.a ?? 1, ex = o.ex || 0, f = o.farbe, hell = o.hell ?? 1;
    // Beine zuerst, unter dem Leib.
    if (!o.halb && o.rolle === undefined && !o.schatten) {
      const c = Math.cos(h), s = Math.sin(h), g1 = F.griff * (hoch > 0 ? 1 : 0.35 + 0.65 * lauf);
      for (const [vorn, seite, vs] of BEIN) {
        const p = T.ph + vs, q = p - Math.floor(p);
        const st = hoch > 0 ? (vorn ? 1 : -1) : q < 0.35 ? 1 - (q / 0.35) * 2 : -1 + 2 * glatt((q - 0.35) / 0.65);
        const d = ((vorn ? F.vorn : F.hinten) - F.anker) * mp * dehn, w = seite * F.seit * gr, w2 = seite * F.seit * 1.2 * gr;
        const e = d + st * g1 * (lauf > 0.03 ? 1 : 0.3) + (lauf > 0.03 ? 0 : vorn ? 0.16 : 0.1);
        const ax = x0 + c * d - s * w, ay = y0 + s * d + c * w, ex1 = x0 + c * e - s * w2, ey1 = y0 + s * e + c * w2;
        band(o.B || figuren, "bein", bx(ax, hz), by(ay, hz), bx(ex1, hz), by(ey1, hz), F.pf * 2.1 * M, (f ? f[0] : F.bein[0] * fr) * hell, (f ? f[1] : F.bein[1] * fg) * hell, (f ? f[2] : F.bein[2] * fb) * hell, a, ex, o.nebel ?? 1);
      }
    }
    const B = o.B || figuren, d = B.d, W = BOGEN;
    const r = (f ? f[0] : lerp(1, fr, T.art === FUCHS ? 0.25 : 0.8)) * hell, g1 = (f ? f[1] : lerp(1, fg, T.art === FUCHS ? 0.25 : 0.8)) * hell, b = (f ? f[2] : lerp(1, fb, T.art === FUCHS ? 0.25 : 0.8)) * hell;
    const qx = o.vx || 0, qy = o.vy || 0, nebel = o.nebel ?? 1;
    for (let i = 0; i < n - 1; i += 1) {
      if (B.n >= B.max) return n;
      const j = i + 1, z = B.n * 4 * ECK;
      B.n += 1;
      for (let e = 0; e < 4; e += 1) {
        const p = z + e * ECK, k = e === 1 || e === 2 ? j : i, s = e < 2 ? -1 : 1;
        // Die Seite zum Mond ist heller.
        const li = 1 + 0.16 * (SNX[k] * s * stimmung.mx + SNY[k] * s * stimmung.my);
        d[p] = SPX[k] + SNX[k] * hh * s + qx; d[p + 1] = SPY[k] + SNY[k] * hh * s + qy;
        d[p + 2] = (B0.x + SU[k]) / W; d[p + 3] = e < 2 ? B0.v0 : B0.v1;
        d[p + 4] = r * li; d[p + 5] = g1 * li; d[p + 6] = b * li; d[p + 7] = a; d[p + 8] = ex; d[p + 9] = nebel;
      }
    }
    return n;
  }
  const WEISS = [1, 1, 1];
  // Der Schatten eines Tieres: der Streifen am Boden und einmal am Ende des
  // Schattens, dazwischen die Fläche, die sein Rücken überstreicht.
  function tierSchatten(T, o = {}) {
    const F = FIG[T.art], hs = (T.hoch || 0) * 1.1, L = (F.hoch + hs) * stimmung.lang * M, h0 = hs * stimmung.lang * M;
    const vx = -stimmung.mx * L, vy = -stimmung.my * L, ux = -stimmung.mx * h0, uy = -stimmung.my * h0;
    const p = { ...o, B: schatten, schatten: true, farbe: WEISS, vx: ux, vy: uy };
    const n = tierZeichnen(T, p);
    for (let i = 0; i < n - 1; i += 1) viereck(schatten, U.weiss, SPX[i] + ux, SPY[i] + uy, SPX[i + 1] + ux, SPY[i + 1] + uy, SPX[i + 1] + vx, SPY[i + 1] + vy, SPX[i] + vx, SPY[i] + vy, 1, 1, 1, 1, 0, 0);
    p.vx = vx; p.vy = vy;
    tierZeichnen(T, p);
  }

  // ---------------------------------------------------------------------------
  // Was steht: Bäume, Zäune, Hecken, Häuser, Hühner
  // ---------------------------------------------------------------------------
  const HAUFEN = [], haeuser = [], hecken = [];
  const nachFerne = (a, b) => b.fern - a.fern;
  function schattenBand(name, x, y, laenge, breite, a = 1) {
    const sx = -stimmung.mx * laenge * M, sy = -stimmung.my * laenge * M, px = bx(x, 0), py = by(y, 0);
    band(schatten, name, px, py, px + sx, py + sy, breite * M, 1, 1, 1, a, 0, 0);
  }
  // Ein Ding (Strecke a–b in Höhe h) wirft einen schmalen Schatten.
  function schattenStrich(x0, y0, x1, y1, h, breite) {
    const sx = -stimmung.mx * h * stimmung.lang * M, sy = -stimmung.my * h * stimmung.lang * M;
    band(schatten, "weiss", bx(x0, 0) + sx, by(y0, 0) + sy, bx(x1, 0) + sx, by(y1, 0) + sy, breite * M, 1, 1, 1, 0.9, 0, 0);
  }
  function wackelBei(id) {
    const t = state.wackel.get(id);
    if (t === undefined) return 0;
    const d = state.zeit - t;
    if (d > 1.4) { state.wackel.delete(id); return 0; }
    return Math.sin(d * 26) * Math.exp(-d * 4) * 0.22;
  }
  const KRANZ = [["kranz1", 1.55, 0.07, 0.8], ["kranz0", 1.26, 0.26, 0.88], ["kranz1", 0.97, 0.47, 0.95], ["kranz0", 0.68, 0.67, 1.02], ["wipfel", 0.36, 0.84, 1.08]];
  function baumZeichnen(B) {
    const wk = wackelBei(B.id), wx = wk * Math.cos(B.dreh), wy = wk * Math.sin(B.dreh);
    const wind = Math.sin(state.zeit * 1.3 + B.dreh * 3) * 0.02 * (0.5 + 2 * stimmung.wind);
    if (B.art === "fels") {
      fig(figuren, "fels", bx(B.x, 0.2), by(B.y, 0.2), B.r * 2.3 * M, B.r * 2.3 * M, B.dreh, 0.72 * fr, 0.72 * fg, 0.8 * fb, 1, 0, 0.6);
      rundLicht(figuren, 0.3);
      fig(figuren, "fels", bx(B.x, 0.8), by(B.y, 0.8), B.r * 1.5 * M, B.r * 1.5 * M, B.dreh + 1, fr, fg, fb, 1, 0, 0.4);
      rundLicht(figuren, 0.25);
      return;
    }
    if (B.art === "obst") {
      fig(figuren, "stamm", bx(B.x, 0), by(B.y, 0), 0.92 * M, 0.92 * M, B.dreh, 0.8 * fr, 0.8 * fg, 0.8 * fb, 1, 0, 0.6);
      fig(figuren, "stamm", bx(B.x, 0.9), by(B.y, 0.9), 0.62 * M, 0.62 * M, B.dreh, fr, fg, fb, 1, 0, 0.3);
      const q = 3.3 * M * lupe(2.2);
      fig(figuren, "obst", bx(B.x + wx + wind * 2, 2.2), by(B.y + wy, 2.2), q, q, B.dreh, fr, fg, fb, 0.96, 0, 0.2);
      return;
    }
    const H = 4.7 * B.r;
    for (let i = 0; i < KRANZ.length; i += 1) {
      const [n, gr, k, hell] = KRANZ[i], h = H * k, s = gr * B.r * 2 * M * lupe(h);
      fig(figuren, n, bx(B.x + (wx + wind) * k * 1.4, h), by(B.y + wy * k * 1.4, h), s, s, B.dreh + i * 0.7, hell * fr, hell * fg, hell * fb, 1, 0, 0.45 - 0.4 * k);
      rundLicht(figuren, 0.24);
    }
  }
  function baumSchatten(B) {
    const L = stimmung.lang;
    if (B.art === "fels") { for (let i = 0; i < 3; i += 1) fig(schatten, "scheibe", bx(B.x, 0) - stimmung.mx * B.r * L * 0.45 * i * M, by(B.y, 0) - stimmung.my * B.r * L * 0.45 * i * M, B.r * 2.3 * M, B.r * 2.3 * M, 0, 1, 1, 1, 0.95, 0, 0); return; }
    if (B.art === "obst") { schattenBand("schObst", B.x, B.y, 3.4 * L * 0.8, 2.8); return; }
    schattenBand("schTanne", B.x - stimmung.mx * -0.2, B.y - stimmung.my * -0.2, 4.7 * B.r * L * 0.8, B.r * 2.9);
  }
  const LATTEN = [0.4, 0.85];
  function zaunZeichnen(s) {
    const br = S0().kaputt.has(s.id) ? state.brueche.get(s.id) || { x: (s.ax + s.bx) / 2, y: (s.ay + s.by) / 2, h: 0 } : null;
    const dx = s.bx - s.ax, dy = s.by - s.ay, l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l, w = Math.atan2(dy, dx);
    const latte = (x0, y0, x1, y1, h) => {
      schattenStrich(x0, y0, x1, y1, h, 0.13);
      band(figuren, "latte", bx(x0, h), by(y0, h), bx(x1, h), by(y1, h), 0.2 * M, 0.92 * fr, 0.92 * fg, 0.92 * fb, 1, 0, 0.6);
    };
    if (br) {
      const k = clamp((br.x - s.ax) * ux + (br.y - s.ay) * uy, 0.7, l - 0.7), t = glatt((state.zeit - (br.t ?? -9)) / 0.18);
      const c = Math.cos(br.h) * t, q = Math.sin(br.h) * t;
      for (const h of LATTEN) {
        latte(s.ax, s.ay, s.ax + ux * (k - 0.75) + c * 0.45, s.ay + uy * (k - 0.75) + q * 0.45, h * (1 - 0.55 * t));
        latte(s.ax + ux * (k + 0.75) + c * 0.45, s.ay + uy * (k + 0.75) + q * 0.45, s.bx, s.by, h * (1 - 0.55 * t));
      }
    } else for (const h of LATTEN) latte(s.ax, s.ay, s.bx, s.by, h);
    for (let i = 0; i <= 2; i += 1) {
      if (br && i === 1) continue;
      const x = s.ax + (dx * i) / 2, y = s.ay + (dy * i) / 2;
      schattenStrich(x, y, x - stimmung.mx * 0.01, y - stimmung.my * 0.01, 0.5, 0.16);
      band(schatten, "weiss", bx(x, 0), by(y, 0), bx(x, 0) - stimmung.mx * 1.1 * stimmung.lang * M, by(y, 0) - stimmung.my * 1.1 * stimmung.lang * M, 0.17 * M, 1, 1, 1, 0.9, 0, 0);
      fig(figuren, "pfosten", bx(x, 0.3), by(y, 0.3), 0.3 * M, 0.3 * M, w, 0.7 * fr, 0.7 * fg, 0.7 * fb, 1, 0, 0.6);
      fig(figuren, "pfosten", bx(x, 1.1), by(y, 1.1), 0.34 * M, 0.34 * M, w, fr, fg, fb, 1, 0, 0.3);
    }
  }
  const S0 = () => state.S;
  function heckeZeichnen(s) {
    const br = S0().kaputt.has(s.id) ? state.brueche.get(s.id) || { x: (s.ax + s.bx) / 2, y: (s.ay + s.by) / 2 } : null;
    const dx = s.bx - s.ax, dy = s.by - s.ay, l = Math.hypot(dx, dy), n = Math.ceil(l / 0.72);
    for (let lage = 0; lage < 2; lage += 1) for (let i = 0; i <= n; i += 1) {
      const x = s.ax + (dx * i) / n, y = s.ay + (dy * i) / n;
      if (br && Math.hypot(x - br.x, y - br.y) < 1.05) continue;
      const nah = Math.max(0, 1 - Math.hypot(x - state.fuchs.x, y - state.fuchs.y) / 1.2), wk = nah * Math.sin(state.zeit * 40 + i) * 0.06;
      if (!lage) for (let q = 0; q < 3; q += 1) fig(schatten, "scheibe", bx(x, 0) - stimmung.mx * stimmung.lang * 0.45 * q * M, by(y, 0) - stimmung.my * stimmung.lang * 0.45 * q * M, 1.35 * M, 1.35 * M, 0, 1, 1, 1, 0.95, 0, 0);
      const h = lage ? 1.15 : 0.3, gr = lage ? 1.05 : 1.45, he = lage ? 1.04 : 0.7;
      fig(figuren, "busch", bx(x + wk, h), by(y + wk, h), gr * M * lupe(h), gr * M * lupe(h), i * 1.7 + lage, he * fr, he * fg, he * fb, 1, 0, 0.5);
      rundLicht(figuren, 0.22);
    }
  }
  // Ein Haus: vier Wände bis zur Traufe, zwei Dachseiten bis zum First.
  function hausZeichnen(q) {
    const w = q.w / 2, h = q.h / 2, H = q.hoch, L = stimmung.lang, quer = q.w >= q.h;
    const sx = -stimmung.mx * L * M, sy = -stimmung.my * L * M;
    const ecke = [[-w, -h], [w, -h], [w, h], [-w, h]];
    for (let i = 0; i < 4; i += 1) {
      const [ax, ay] = ecke[i], [cx, cy] = ecke[(i + 1) % 4], x0 = bx(q.x + ax, 0), y0 = by(q.y + ay, 0), x1 = bx(q.x + cx, 0), y1 = by(q.y + cy, 0);
      viereck(schatten, U.weiss, x0, y0, x1, y1, x1 + sx * H, y1 + sy * H, x0 + sx * H, y0 + sy * H, 1, 1, 1, 1, 0, 0);
    }
    viereck(schatten, U.weiss, bx(q.x - w, 0) + sx * H, by(q.y - h, 0) + sy * H, bx(q.x + w, 0) + sx * H, by(q.y - h, 0) + sy * H, bx(q.x + w, 0) + sx * H, by(q.y + h, 0) + sy * H, bx(q.x - w, 0) + sx * H, by(q.y + h, 0) + sy * H, 1, 1, 1, 1, 0, 0);
    const haus = q.art === "haus", klein = H < 2;
    for (let i = 0; i < 4; i += 1) {
      const [ax, ay] = ecke[i], [cx, cy] = ecke[(i + 1) % 4];
      // Nur die Wände, die zur Bildmitte schauen, sind zu sehen.
      const nx = (ay + cy) / 2 === 0 ? Math.sign(ax) : 0, ny = nx ? 0 : Math.sign(ay);
      if ((q.x + nx * w - OX) * nx + (q.y + ny * h - OY) * ny > 0) continue;
      const li = 0.85 + 0.35 * Math.max(0, nx * stimmung.mx + ny * stimmung.my);
      const wand = (name, u0, u1, h0, h1, r, g0, b, ex, sch) => {
        const xa = q.x + lerp(ax, cx, u0), ya = q.y + lerp(ay, cy, u0), xb = q.x + lerp(ax, cx, u1), yb = q.y + lerp(ay, cy, u1);
        viereck(figuren, U[name], bx(xa, h1), by(ya, h1), bx(xb, h1), by(yb, h1), bx(xb, h0), by(yb, h0), bx(xa, h0), by(ya, h0), r, g0, b, 1, ex, sch);
      };
      wand("wand", 0, 1, 0, H, li * fr, li * fg, li * fb, 0, 0.5);
      const len = Math.hypot(cx - ax, cy - ay);
      if (haus) {
        const n = Math.max(2, Math.round(len / 2.3)), wach = state.phase === "bereit" ? 0 : 1;
        for (let k = 0; k < n; k += 1) {
          const m = (k + 0.5) / n, b = 0.42 / len;
          if (ny < 0 && k === Math.floor(n / 2)) { wand("tor", m - 0.5 / len, m + 0.5 / len, 0, 2, 0.8, 0.8, 0.8, 0, 0.3); continue; }
          const an = (k * 7 + i * 3) % 5 !== 4 || wach;
          const hell = an ? 1.05 : 0.35;
          wand("fenster", m - b, m + b, 1.3, 2.5, hell, hell * (an ? 0.95 : 1), hell * (an ? 0.85 : 1.4), 0, 0);
        }
      } else if (klein) { if (ny < 0) wand("loch", 0.3, 0.7, 0, H * 0.75, 1, 1, 1, 0, 0); }
      else if (ny !== 0) wand("tor", 0.5 - 1.1 / len, 0.5 + 1.1 / len, 0, Math.min(2.4, H * 0.8), 0.95, 0.95, 0.95, 0, 0.4);
    }
    // Das Dach steht rundum etwas über.
    const ue = klein ? 0.16 : 0.45, F = H + (klein ? 0.5 : 1.5), W1 = w + ue, H1 = h + ue;
    const seite = (s) => {
      const li = 1.02 + 0.16 * (quer ? s * stimmung.my : s * stimmung.mx);
      if (quer) viereck(figuren, U.dach, bx(q.x - W1, F), by(q.y, F), bx(q.x + W1, F), by(q.y, F), bx(q.x + W1, H), by(q.y + s * H1, H), bx(q.x - W1, H), by(q.y + s * H1, H), li * fr, li * fg, li * fb, 1, 0, 0);
      else viereck(figuren, U.dach, bx(q.x, F), by(q.y - H1, F), bx(q.x, F), by(q.y + H1, F), bx(q.x + s * W1, H), by(q.y + H1, H), bx(q.x + s * W1, H), by(q.y - H1, H), li * fr, li * fg, li * fb, 1, 0, 0);
    };
    // Zuerst die Seite, die von der Mitte weg schaut.
    const vorn = quer ? (q.y > OY ? 1 : -1) : (q.x > OX ? 1 : -1);
    seite(vorn); seite(-vorn);
    if (haus) {
      const kx = q.x + w * 0.45, ky = q.y - 0.8;
      fig(figuren, "stamm", bx(kx, F + 0.2), by(ky, F + 0.2), 0.95 * M, 0.95 * M, 0.2, 0.9 * fr, 0.75 * fg, 0.7 * fb, 1, 0, 0);
      if (Math.random() < 0.12) teil("rauch", kx, ky, F + 0.4, 0.5 + stimmung.wind, 0.25, 0.5, 3.2, 0.5);
    }
  }
  // Das warme Licht aus den Fenstern auf dem Schnee.
  function hausLicht(q) {
    if (q.art !== "haus") { if (q.art === "huehnerhaus") licht(q.x, q.y - 1.4, 2.6, 0.32); return; }
    for (let i = 0; i < 4; i += 1) licht(q.x - q.w / 2 + (i + 0.5) * (q.w / 4), q.y - q.h / 2 - 1.3, 3.6, 0.4);
    licht(q.x + q.w / 2 + 1.2, q.y - 1, 3.4, 0.34); licht(q.x - q.w / 2 - 1.2, q.y - 1, 3.4, 0.34); licht(q.x, q.y + q.h / 2 + 1.2, 6, 0.36);
  }
  function licht(x, y, r, a) {
    const f = 1 + 0.05 * Math.sin(state.zeit * 7 + x);
    fig(figuren, "schein", bx(x, 0), by(y, 0), r * 2 * M, r * 2 * M, 0, 1, 0.62, 0.26, a * f * 1.7, 0.25, 0);
  }
  function huhnZeichnen(h) {
    const id = h.id % 97, nah = Math.hypot(h.x - state.fuchs.x, h.y - state.fuchs.y), angst = clamp(1 - (nah - 1.5) / 4, 0, 1);
    const w = id * 0.7 + Math.sin(state.zeit * 0.8 + id) * 0.6 + angst * Math.sin(state.zeit * 22 + id) * 0.35;
    const pick = Math.max(0, Math.sin(state.zeit * 3 + id)) * 0.06, gr = 1.2 * (1 + 0.1 * angst * Math.abs(Math.sin(state.zeit * 18)));
    const x = h.x + Math.cos(w) * pick, y = h.y + Math.sin(w) * pick;
    for (let i = 0; i < 3; i += 1) fig(schatten, "scheibe", bx(x, 0) - stimmung.mx * stimmung.lang * 0.18 * i * M, by(y, 0) - stimmung.my * stimmung.lang * 0.18 * i * M, 0.62 * M, 0.5 * M, w, 1, 1, 1, 0.9, 0, 0);
    fig(figuren, "schein", bx(x, 0), by(y, 0), 2.6 * M, 2.6 * M, 0, 1, 0.7, 0.25, 0.3 + 0.08 * Math.sin(state.zeit * 4 + id), 1, 0);
    fig(figuren, "huhn", bx(x, 0.3), by(y, 0.3), gr * M, gr * 0.75 * M, w, 1.02, 1.02, 1, 1, 0, 0.3);
  }

  // Was schon vor dem Fuchs im Schnee lag: Wege auf dem Hof, ab und zu ein Hase.
  function altSpuren(cx, cy) {
    const nr = buchNr(cx, cy);
    if (state.altDa.has(nr)) return;
    state.altDa.add(nr);
    let B = spurBuch.get(nr);
    if (!B) { B = []; spurBuch.set(nr, B); }
    const C = K.KACHEL, x0 = cx * C, y0 = cy * C, W = state.S.W;
    const drin = (x, y, R) => x > x0 - R && x < x0 + C + R && y > y0 - R && y < y0 + C + R;
    const weg = (ax, ay, ex, ey, breit) => {
      const l = Math.hypot(ex - ax, ey - ay), n = Math.ceil(l / 0.34), w = Math.atan2(ey - ay, ex - ax);
      for (let i = 0; i <= n; i += 1) { const k = i / n, q = (i % 2 ? 1 : -1) * breit + Math.sin(i * 1.7) * 0.05 + Math.sin(k * 5) * 0.3, x = ax + (ex - ax) * k - Math.sin(w) * q, y = ay + (ey - ay) * k + Math.cos(w) * q; if (drin(x, y, 0.3)) B.push(x, y, w, 0.21, 0.13, 0, 0.8); }
    };
    if (Math.abs(x0) < 32 && Math.abs(y0) < 32) {
      weg(-7.6, 7, -0.2, 4, 0.13); weg(-0.4, 4, -7.2, 6.9, 0.13); weg(-6.8, 7, 9, 9, 0.14); weg(9, 9, 0.6, 4, 0.13); weg(0.4, 4, 5.4, 5.4, 0.13);
      for (const s of [-0.75, 0.75]) for (let y = 8.6; y > -26; y -= 1.4) { const x = 11 + s + Math.sin(y * 0.16) * 1.6; if (drin(x, y, 1)) B.push(x, y, Math.PI / 2 + Math.cos(y * 0.16) * -0.25, 0.86, 0.17, 1, 0.7); }
    }
    if (kern.wurf(W.saat, cx, cy, 70) < 0.3) {
      // Ein Hase: zwei hinten breit, zwei vorn eng.
      let x = x0 + C * kern.wurf(W.saat, cx, cy, 71), y = y0 + C * kern.wurf(W.saat, cx, cy, 72), w = TAU * kern.wurf(W.saat, cx, cy, 73);
      for (let i = 0; i < 9; i += 1) {
        const c = Math.cos(w), s = Math.sin(w);
        for (const [d, q] of [[0, -0.1], [0, 0.1], [-0.3, 0.02], [-0.46, -0.02]]) { const px = x + c * d - s * q, py = y + s * d + c * q; if (drin(px, py, 0.2) && kern.eis(W, px, py) < -0.4) B.push(px, py, w, 0.11, 0.07, 0, 0.75); }
        x += c * 0.95; y += s * 0.95; w += (kern.wurf(W.saat, cx * 9 + i, cy, 74) - 0.5) * 0.7;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Das ganze Bild
  // ---------------------------------------------------------------------------
  const flocken = Array.from({ length: 150 }, () => ({ x: Math.random(), y: Math.random(), z: 0.4 + Math.random() * 1.1, w: Math.random() * TAU }));
  const schwaden = Array.from({ length: 9 }, (_, i) => ({ x: Math.random(), y: Math.random(), r: 7 + Math.random() * 5, w: Math.random() * TAU, v: (Math.random() - 0.5) * 0.02, i }));
  const geisterOrte = [];
  let vorX = 0, vorY = 0;
  function listenBauen() {
    figuren.n = 0; schatten.n = 0;
    const S = state.S, s = stimmung;
    M = view.m * cam.zoom; CX = view.pw / 2; CY = view.ph / 2;
    const z = ruhig() ? 0 : state.zuck * state.zuck * 0.5;
    OX = cam.x + (z ? Math.sin(state.zeit * 71) * z : 0); OY = cam.y + (z ? Math.cos(state.zeit * 83) * z : 0);
    cam.x = OX; cam.y = OY;
    fr = s.fig[0]; fg = s.fig[1]; fb = s.fig[2];
    const C = K.KACHEL, hw = view.pw / M / 2, hh = view.ph / M / 2, r = 3;
    const sl = 4.7 * s.lang * 0.85;
    const x0 = Math.floor((OX - hw - r + Math.min(0, s.mx * sl)) / C), x1 = Math.floor((OX + hw + r + Math.max(0, s.mx * sl)) / C);
    const y0 = Math.floor((OY - hh - r + Math.min(0, s.my * sl)) / C), y1 = Math.floor((OY + hh + r + Math.max(0, s.my * sl)) / C);
    HAUFEN.length = 0;
    haeuser.length = 0; hecken.length = 0;
    for (let cx = x0; cx <= x1; cx += 1) for (let cy = y0; cy <= y1; cy += 1) {
      const T = kern.kachel(S.W, cx, cy).eigen;
      for (const B of T.b) { baumSchatten(B); if (Math.abs(B.x - OX) < hw + 2.4 && Math.abs(B.y - OY) < hh + 2.4) HAUFEN.push(B); }
      for (const q of T.q) haeuser.push(q);
      for (const e of T.s) hecken.push(e);
    }
    for (const q of haeuser) hausLicht(q);
    // Die Bahn, auf der der Windhund gleich losschiesst.
    for (const [, Q] of state.tiere) if (Q.z === kern.DUCKEN) {
      const k = clamp(Q.t / 0.42, 0, 1);
      for (let i = 0; i < 9; i += 1) { const d = 1.6 + i * 1.1; if (i / 9 > k * 1.2) break; fig(figuren, "scheibe", bx(Q.x + Math.cos(Q.h) * d, 0), by(Q.y + Math.sin(Q.h) * d, 0), 0.72 * M, 0.2 * M, Q.h, 1, 0.86, 0.5, 0.75 * (1 - i / 11), 0.6, 0); }
    }
    for (const e of hecken) if (e.art === "zaun") zaunZeichnen(e);
    for (let cx = x0; cx <= x1; cx += 1) for (let cy = y0; cy <= y1; cy += 1) for (const h of kern.kachel(S.W, cx, cy).eigen.h) if (!S.geholt.has(h.id) && Math.abs(h.x - OX) < hw + 2 && Math.abs(h.y - OY) < hh + 2) huhnZeichnen(h);

    // Sitzende und purzelnde Hunde, dann die Jäger, dann der Fuchs.
    for (const [, Q] of state.tiere) if (Q.z >= kern.TAUMEL) hundZeichnen(Q);
    geisterZeichnen();
    for (const [, Q] of state.tiere) if (Q.z < kern.TAUMEL) hundZeichnen(Q);
    fuchsZeichnen();
    for (const T of teile) if (T.art && T.art !== "rauch") teilZeichnen(T);

    for (const e of hecken) if (e.art === "hecke") heckeZeichnen(e);
    // Von aussen nach innen: Was näher an der Mitte steht, liegt darüber.
    for (const B of HAUFEN) B.fern = (B.x - OX) * (B.x - OX) + (B.y - OY) * (B.y - OY);
    HAUFEN.sort(nachFerne);
    for (const q of haeuser) hausZeichnen(q);
    for (const B of HAUFEN) baumZeichnen(B);
    for (const T of teile) if (T.art === "rauch") teilZeichnen(T);
    wetterZeichnen();
    randZeichnen();
    zahlenZeichnen();
    vorX = OX; vorY = OY;
  }
  function hundZeichnen(Q) {
    const fern = Math.abs(Q.x - OX) > view.pw / M / 2 + 5 || Math.abs(Q.y - OY) > view.ph / M / 2 + 5;
    if (fern) return;
    const o = { hell: 1 };
    if (Q.z === kern.TAUMEL) { if (Q.wo === "wasser") { o.halb = true; o.gross = 0.92; } else { o.rolle = Q.t * 13; o.kurz = 0.84; } }
    else if (Q.z === kern.SITZT) { if (Q.wo === "wasser") { o.halb = true; o.gross = 0.92; } else { o.kurz = 0.74; Q.bieg = Math.sin(state.zeit * 3 + Q.id) * 0.35; } }
    else if (Q.z === kern.DUCKEN) { o.kurz = 0.8; o.vx = Math.sin(state.zeit * 90) * 0.02 * M; }
    else if (Q.z === kern.SPRINT) o.kurz = 1.1;
    if (!(Q.wo === "wasser" && Q.z >= kern.TAUMEL)) tierSchatten(Q, { kurz: o.kurz, rolle: o.rolle });
    tierZeichnen(Q, o);
    // Der Windhund, der sich duckt: Die Augen leuchten auf.
    if (Q.z === kern.DUCKEN || Q.z === kern.SPRINT) fig(figuren, "schein", bx(Q.x + Math.cos(Q.h) * 0.6, 0.5), by(Q.y + Math.sin(Q.h) * 0.6, 0.5), 1.8 * M, 1.8 * M, 0, 1, 0.75, 0.2, 0.55, 1, 0);
    if (Q.z === kern.SITZT || (Q.z === kern.TAUMEL && Q.t > 0.4)) {
      const n = 3, kx = Q.x + Math.cos(Q.h) * 0.35, ky = Q.y + Math.sin(Q.h) * 0.35;
      for (let i = 0; i < n; i += 1) { const w = state.zeit * 4.2 + (i / n) * TAU; fig(figuren, "stern", bx(kx + Math.cos(w) * 0.62, 1.1), by(ky + Math.sin(w) * 0.36, 1.1), 0.34 * M, 0.34 * M, state.zeit * 3 + i, 1, 1, 1, 1, 0, 0); }
    }
  }
  function fuchsZeichnen() {
    const T = state.fuchs, q = state.tode, S = state.S;
    if (q && q.grund === "wasser") {
      const k = clamp(q.t / 0.7, 0, 1);
      if (k < 1) tierZeichnen(T, { halb: true, gross: 1 - 0.3 * k, a: 1 - k * k, nebel: 0 });
      return;
    }
    const o = { nebel: 0.25, hell: 1.08 };
    if (q) { o.rolle = Math.min(q.t, 0.55) * 12; if (q.t > 0.55) o.rolle = 6.6; o.kurz = 0.86; }
    else if (S.f.hak > 0) { o.kurz = 0.88; }
    else if (state.phase === "bereit") o.kurz = 0.94;
    tierSchatten(T, { kurz: o.kurz, rolle: o.rolle });
    tierZeichnen(T, o);
    if (q) return;
    // Die Kette: ein Kranz aus Punkten, solange der nächste Hund mehr zählt.
    if (laeuft() && S.kette > 0) {
      const rest = 1 - (S.ms - S.koMs) / K.KETTE_MS, n = 14;
      if (rest > 0) for (let i = 0; i < n; i += 1) if (i / n < rest) { const w = -Math.PI / 2 + (i / n) * TAU; fig(figuren, "scheibe", bx(T.x + Math.cos(w) * 1.5, 0), by(T.y + Math.sin(w) * 1.5, 0), 0.15 * M, 0.15 * M, 0, 1, 0.82, 0.3, 0.9, 0.3, 0); }
    }
    // Der Haken ist wieder da: ein kurzer Ring.
    if (laeuft() && S.f.pause > 0) { const k = 1 - S.f.pause / K.HAK_PAUSE; fig(figuren, "ring", bx(T.x, 0), by(T.y, 0), (0.9 + 1.3 * k) * M, (0.9 + 1.3 * k) * M, 0, 1, 1, 1, 0.16 * (1 - k) + (k > 0.85 ? 0.35 : 0), 0.4, 0); }
  }
  function teilZeichnen(T) {
    const k = T.t / T.max, x = bx(T.x, T.z), y = by(T.y, T.z), a = T.a;
    if (T.art === "klumpen") fig(figuren, "klumpen", x, y, T.r * 2.3 * M, T.r * 2.3 * M, T.w, 0.95 * fr + 0.1, 0.95 * fg + 0.1, 0.98 * fb, k > 0.7 ? (1 - k) / 0.3 : 1, 0, 0.6);
    else if (T.art === "staub") { const r = T.r * (0.6 + 1.6 * k) * 2 * M; fig(figuren, "wolke", x, y, r, r, T.w * 0.3, 0.92 * fr + 0.08, 0.95 * fg + 0.05, fb, 0.85 * (1 - k) * a, 0, 0.4); }
    else if (T.art === "atem") { const r = T.r * (0.5 + 1.5 * k) * 2 * M; fig(figuren, "wolke", x, y, r, r, T.w * 0.2, 0.95, 0.98, 1, 0.75 * (1 - k), 0.2, 0.2); }
    else if (T.art === "rauch") { const r = T.r * (0.7 + 2.6 * k) * 2 * M; fig(figuren, "wolke", x, y, r, r, T.w * 0.1, 0.62 * fr, 0.66 * fg, 0.86 * fb, 0.6 * (1 - k) * Math.min(1, k * 6), 0, 0); }
    else if (T.art === "feder") fig(figuren, "feder", x, y, T.r * 2.6 * M, T.r * 1.3 * M, T.w, 1, 1, 1, k > 0.7 ? (1 - k) / 0.3 : 1, 0, 0);
    else if (T.art === "span") fig(figuren, T.bl ? "latte" : "bein", x, y, T.r * 1.7 * M, T.r * 0.36 * M, T.w, T.bl ? fr : 0.35, T.bl ? fg : 0.25, T.bl ? fb : 0.3, k > 0.75 ? (1 - k) / 0.25 : 1, 0, 0.4);
    else if (T.art === "tropfen") fig(figuren, "flocke", x, y, T.r * 2.4 * M, T.r * 2.4 * M, 0, 0.7, 0.92, 1, 1 - k, 0.2, 0);
  }
  function wetterZeichnen() {
    const s = stimmung, dx = (OX - vorX) * M, dy = (OY - vorY) * M, dt = state.dtBild || 0.016;
    // Schwaden: grosse, langsame Nebelballen.
    if (s.dicht > 0.25) for (const q of schwaden) {
      q.x += (-dx * 1.15) / view.pw + (0.012 + s.wind * 0.05) * dt + q.v * dt; q.y += (-dy * 1.15) / view.ph + 0.006 * dt; q.w += q.v * dt;
      q.x = ((q.x + 0.4) % 1.8 + 1.8) % 1.8 - 0.4; q.y = ((q.y + 0.4) % 1.8 + 1.8) % 1.8 - 0.4;
      const r = q.r * M * 1.5;
      fig(figuren, "wolke", q.x * view.pw, q.y * view.ph, r, r, q.w, s.nebel[0], s.nebel[1], s.nebel[2], 0.6 * (s.dicht - 0.2), 0, 0);
    }
    const n = Math.round(flocken.length * clamp(0.12 + s.flocken, 0, 1));
    const px = Math.max(1, view.mc * 0.055 * view.dpr);
    for (let i = 0; i < n; i += 1) {
      const f = flocken[i], sp = (0.05 + 0.1 * s.flocken) * f.z;
      f.w += dt * 1.6;
      f.x += (-dx * (0.9 + f.z * 0.35)) / view.pw + ((0.02 + s.wind * 0.42) * f.z + Math.sin(f.w) * 0.02) * dt * (view.ph / view.pw > 1 ? 1.4 : 0.7);
      f.y += (-dy * (0.9 + f.z * 0.35)) / view.ph + sp * dt;
      f.x -= Math.floor(f.x); f.y -= Math.floor(f.y);
      const r = px * (1.4 + f.z * 2.2);
      fig(figuren, "flocke", f.x * view.pw, f.y * view.ph, r * (1 + s.wind * 1.4), r, 0.25, 1, 1, 1, 0.5 + 0.35 * f.z, 0.1, 0);
    }
  }
  // Wer jagt, aber nicht im Bild ist, zeigt sich am Rand: ein Augenpaar, und
  // je näher, desto grösser, dazu sein Atem.
  const AUGE = [[1, 0.93, 0.6], [1, 0.8, 0.25], [0.75, 1, 0.75], [1, 0.42, 0.25], [1, 0.8, 0.8]];
  function randZeichnen() {
    if (!laeuft()) return;
    const S = state.S, r = 26 * view.dpr, oben = Math.max(r, (view.frei + 20) * view.dpr);
    for (const [, Q] of state.tiere) {
      if (Q.z >= kern.TAUMEL) continue;
      const x = bx(Q.x, 0), y = by(Q.y, 0);
      if (x > -0.2 * M && x < view.pw + 0.2 * M && y > -0.2 * M && y < view.ph + 0.2 * M) continue;
      const fx = bx(state.fuchs.x, 0), fy = by(state.fuchs.y, 0), dx = x - fx, dy = y - fy;
      const k = Math.min(dx > 0 ? (view.pw - r - fx) / dx : dx < 0 ? (r - fx) / dx : 9, dy > 0 ? (view.ph - r - fy) / dy : dy < 0 ? (oben - fy) / dy : 9);
      const rx = fx + dx * k, ry = fy + dy * k, nah = clamp(1.25 - Q.dist / 26, 0.25, 1), w = (30 + 34 * nah) * view.dpr;
      const f = AUGE[Q.art], bl = Math.sin(state.zeit * 2.3 + Q.id * 2) > 0.985 ? 0.12 : 1;
      fig(figuren, "wolke", rx, ry, w * 2, w * 2, state.zeit * 0.3, 0.08, 0.08, 0.26, 0.75 * nah + 0.2, 0, 0);
      fig(figuren, "augen", rx, ry, w, w * 0.58 * bl, 0, f[0], f[1], f[2], 0.5 + 0.5 * nah, 0.1, 0);
    }
  }
  function zahlenZeichnen() {
    for (const q of state.zahlen) {
      const k = q.t / 1.1, gross = (q.kette > 1 ? 1.15 + 0.25 * Math.min(3, q.kette - 1) : q.kette ? 1.05 : 0.8) * M * (k < 0.12 ? 0.5 + 4.6 * k : 1.05);
      const a = k > 0.65 ? (1 - k) / 0.35 : 1, y = by(q.y, 1.2) - (0.5 + k * 1.3) * M;
      let b = 0;
      for (const z of q.text) b += U[`z${z}`].w - 12;
      let x = clamp(bx(q.x, 1.2) - (b / 84) * gross * 0.5, 8, view.pw - (b / 84) * gross - 8);
      for (const z of q.text) {
        const u = U[`z${z}`], w = (u.w / 84) * gross;
        fig(figuren, `z${z}`, x + w / 2, clamp(y, (view.frei + 20) * view.dpr, view.ph - gross), w, gross, 0, 1, q.kette ? 0.86 : 0.95, q.kette ? 0.3 : 0.8, a, 0, 0);
        x += ((u.w - 12) / 84) * gross;
      }
    }
  }
  // Andere auf demselben Land: blasse Füchse aus Schneestaub.
  const geistTiere = new Map();
  function geisterZeichnen() {
    geisterOrte.length = 0;
    if (state.phase !== "spiel" || !gegner || state.endet) return;
    (window.LernappGeist?.orte?.(gegner) || []).forEach((o, nr) => {
      const x = o.a / 10, y = o.b / 10;
      let T = geistTiere.get(o.name + o.art);
      if (!T) { T = tierNeu(FUCHS, x, y, -Math.PI / 2); geistTiere.set(o.name + o.art, T); }
      const weg = Math.hypot(o.da, o.db);
      if (weg > 0.5) T.h += drehWeg(Math.atan2(o.db, o.da) - T.h) * 0.25;
      T.v = weg; T.ph += Math.min(1.2, Math.hypot(x - T.x, y - T.y)) / 1.7; T.x = x; T.y = y;
      schwanzTakt(T, 0.016, 0.05);
      geisterOrte.push({ ...o, sx: 0, sy: 0, x, y });
      if (Math.abs(x - OX) > view.pw / M / 2 + 2 || Math.abs(y - OY) > view.ph / M / 2 + 2 || nr > 7) return;
      const f = farbeAus(o.farbe);
      tierZeichnen(T, { a: 0.42 * o.blass, farbe: [0.5 + f[0] * 0.6, 0.5 + f[1] * 0.6, 0.5 + f[2] * 0.6], ex: 0.35, nebel: 0.3 });
    });
  }
  const farben = new Map();
  function farbeAus(text) {
    if (farben.has(text)) return farben.get(text);
    const m = /^#?([0-9a-f]{6})$/i.exec(String(text || "")), n = m ? parseInt(m[1], 16) : 0xbfd8ff;
    const f = [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
    farben.set(text, f);
    return f;
  }
  let hudVoll = false;
  function hudZeichnen() {
    const da = geisterOrte.length > 0 && window.LernappGeist?.namen;
    if (!da && !hudVoll) return;
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    g.clearRect(0, 0, view.cssW, view.cssH);
    hudVoll = Boolean(da);
    if (!da) return;
    for (const o of geisterOrte) { o.sx = bx(o.x, 0) / view.dpr; o.sy = by(o.y, 0) / view.dpr - 1.1 * view.mc; o.weit = String(Math.max(0, Math.round(o.p ?? 0))); }
    window.LernappGeist.namen(g, geisterOrte, { breit: view.cssW, hoch: view.cssH, oben: view.frei });
  }

  let bildZuletzt = 0;
  function zeichnen() {
    if (!state.S || !view.pw || !state.fuchs) return;
    state.dtBild = clamp(state.zeit - bildZuletzt, 0, 0.05);
    bildZuletzt = state.zeit;
    listenBauen();
    if (gfx.ok) glZeichnen();
    else if (!gfx.verloren) einfachZeichnen();
    hudZeichnen();
  }
