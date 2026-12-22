
  // ---------------------------------------------------------------------------
  // Die Szene. Alles in Einheiten der Welt; TT ist die Spielzeit im Bild (ms).
  // ---------------------------------------------------------------------------
  let TT = 0;
  const O1 = { x: 0, y: 0 }, O2 = { x: 0, y: 0 };

  // Was am Boden liegt: ferne Feuer, Warnkreise, Schatten.
  function zeichneBoden() {
    const S = state.S, W = S.W;
    for (const f of welt.feuer) {
      const fl = 0.75 + 0.25 * Math.sin(state.zeit * (7 + f.k * 5) + f.k * 40) * Math.sin(state.zeit * 3.1 + f.k * 9);
      farbeVon(JETZT.f1, 0.42 * fl, 1); punkt(R.halo, f.x, f.y, 92);
      farbeVon(JETZT.f2, 0.95 * fl, 1); punkt(R.halo, f.x, f.y, 26);
      farbe(1, 1, 0.92, fl, 1); punkt(R.kern, f.x, f.y, 5.5);
    }
    // Wie viel es wo gibt: die Zahlen in den Lichtkreisen.
    const wz = -0.62;
    for (let i = 0; i < 4; i += 1) {
      const r = i ? (K.RINGE[i - 1] + K.RINGE[i]) / 2 : 134;
      const a = state.phase === "bereit" ? 0.8 : 0.26 + 0.6 * state.ringLicht[i];
      const x = Math.cos(wz) * r, y = Math.sin(wz) * r;
      farbe(0.10, 0.05, 0.10, a * 0.5); punkt(R.halo, x, y, 34);
      farbeVon(JETZT.k3, a); viereck(R[`z${i}`], x - 34, y - 17, 68, 0, 0, 34);
    }
    // Die Stichflamme kündigt sich an: Der Kreis, den sie frisst, läuft zu.
    const f = kern.flammeBei(W, TT);
    if (f && TT < f.tF + 160 && !state.endet) {
      const k = clamp((TT - f.t0) / (f.tF - f.t0), 0, 1);
      const p = 0.5 + 0.5 * Math.sin(k * k * 46);
      farbe(1, 0.10, 0.04, 0.10 + 0.16 * k + 0.08 * p, 0.6); punkt(R.scheibe, 0, 0, K.SF_R * 1.16);
      kreisLinie(K.SF_R, 7, 1, 0.34, 0.14, 0.75 + 0.25 * p);
      const zu = 1 - ((k * 3) % 1);
      farbe(1, 0.50, 0.20, 0.5 * (1 - zu) * k, 1); punkt(R.ring, 0, 0, lerp(110, K.SF_R * 1.1, 1 - zu));
    }
    // Goldglut: Der Boden der inneren Kreise glänzt.
    if (state.gold > 0.01) {
      const p = 0.5 + 0.5 * Math.sin(state.zeit * 9);
      farbe(1, 0.72, 0.18, state.gold * (0.20 + 0.06 * p), 1); punkt(R.halo, 0, 0, 430);
      for (let i = 0; i < 3; i += 1) { const k = (state.zeit * 0.55 + i / 3) % 1; farbe(1, 0.84, 0.36, state.gold * 0.5 * Math.sin(k * Math.PI), 1); punkt(R.ring, 0, 0, lerp(300, 50, k)); }
    }
    // Der Schatten der Fledermäuse, und auf welcher Linie sie kommen.
    for (const b of S.fleder) {
      const da = TT - b.t0;
      if (da < 0 || TT > b.tE) continue;
      if (TT < b.tS + 240) {
        const a = Math.min(1, da / 180) * clamp((b.tS + 240 - TT) / 240, 0, 1);
        const bl = 0.6 + 0.4 * Math.sin(da * 0.022);
        farbe(0.03, 0.02, 0.12, 0.5 * a); band(R.voll, b.x0, b.y0, b.x0 + b.c * b.lang, b.y0 + b.s * b.lang, K.R_FLEDER * 2);
        farbe(0.66, 0.82, 1, 0.9 * a * bl, 0.6);
        for (const s of [-1, 1]) { const nx = -b.s * K.R_FLEDER * s, ny = b.c * K.R_FLEDER * s; band(R.voll, b.x0 + nx, b.y0 + ny, b.x0 + b.c * b.lang + nx, b.y0 + b.s * b.lang + ny, 4.5); }
        // Pfeile laufen in die Richtung, in die sie stösst.
        for (let i = 0; i < 5; i += 1) { const k = ((i / 5) + da * 0.0009) % 1, q = k * b.lang; farbe(0.85, 0.94, 1, a * Math.min(1, 2 * Math.sin(k * Math.PI)), 0.4); for (const s of [-1, 1]) band(R.voll, b.x0 + b.c * (q - 25) - b.s * 25 * s, b.y0 + b.s * (q - 25) + b.c * 25 * s, b.x0 + b.c * q, b.y0 + b.s * q, 9); }
      }
      if (TT > b.tS) { const w = kern.flederWeg(b, TT); farbe(0.02, 0.01, 0.06, 0.5); schattenVon(b.x0 + b.c * w, b.y0 + b.s * w, b.c, b.s, 300, 0.20); }
    }
    // Glutregen: der Kreis am Boden, wo es einschlägt.
    for (let i = S.iR; i < W.regen.length; i += 1) {
      const q = W.regen[i];
      const rest = q.t - TT;
      if (rest > K.RG_WARN) break;
      const k = clamp(1 - rest / K.RG_WARN, 0, 1);
      if (rest > 0) {
        farbe(0.12, 0.02, 0.02, 0.30 + 0.35 * k); punkt(R.scheibe, q.x, q.y, K.RG_R * 1.15);
        farbe(1, 0.36, 0.14, 0.45 + 0.55 * k, 0.8); punkt(R.ring, q.x, q.y, K.RG_R * 1.1);
        farbe(1, 0.62, 0.3, 0.7 * k, 1); punkt(R.ring, q.x, q.y, K.RG_R * lerp(2.5, 1.1, k));
      } else if (rest > -K.RG_BRENNT) {
        const b = 1 + rest / K.RG_BRENNT;
        farbe(1, 0.42, 0.12, b, 0.9); punkt(R.halo, q.x, q.y, K.RG_R * 2.3);
        farbe(1, 0.9, 0.62, b, 0.8); punkt(R.kern, q.x, q.y, K.RG_R * 1.1);
      }
    }
    // Die Scheite: fliegen im Bogen, liegen, glühen auf – und platzen.
    for (let i = S.iS; i < W.scheite.length; i += 1) {
      const q = W.scheite[i];
      if (q.t0 > TT) break;
      if (TT > q.tB) continue;
      const kF = clamp((TT - q.t0) / (q.tL - q.t0), 0, 1);
      const x = q.x * kF, y = q.y * kF, h = Math.sin(kF * Math.PI);
      const kG = clamp((TT - q.tL) / (q.tB - q.tL), 0, 1);
      if (kF >= 1) {
        const p = 0.5 + 0.5 * Math.sin(kG * kG * 40);
        farbe(1, 0.30, 0.08, 0.25 + 0.5 * kG * p, 0.9); punkt(R.halo, x, y, 56 + 44 * kG);
        farbe(1, 0.55, 0.22, 0.4 + 0.6 * kG, 0.9); punkt(R.ring, x, y, lerp(110, 26, kG));
      }
      farbe(0, 0, 0, 0.45); punkt(R.scheibe, x * 1.03, y * 1.03, 24 + 8 * h);
      const w = q.dreh + (1 - kF) * 9, c = Math.cos(w), s = Math.sin(w), gr = 74 * (1 + h * 0.9);
      const hell = 0.8 + 0.2 * kF;
      farbe(hell, hell * 0.8, hell * 0.66); gedreht(R.scheit, x, y - h * 26, gr, gr * 0.3, c, s);
      farbe(1, 0.45 + 0.45 * kG, 0.12 + 0.5 * kG, 0.55 + 0.45 * kG, 0.9); gedreht(R.riss, x, y - h * 26, gr, gr * 0.3, c, s);
    }
    // Der Strahl, der auf die Motte zielt: je Funke eine feine Linie.
    for (const q of S.strahlen) {
      const k = clamp(1 - (q.t - TT) / q.warn, 0, 1);
      const th = q.fest || state.endet ? q.th : Math.atan2(state.my, state.mx);
      for (let j = 0; j < q.n; j += 1) {
        const w = th + (j - (q.n - 1) / 2) * q.breit * (q.fest ? 1 : 0.25 + 0.75 * k), c = Math.cos(w), s = Math.sin(w);
        farbe(1, 0.22, 0.52, (q.fest ? 0.75 : 0.18 + 0.3 * k), 0.8); band(R.strahl, c * 70, s * 70, c * 560, s * 560, q.fest ? 10 : 15);
      }
      farbe(1, 0.4, 0.62, 0.8 * k, 1); punkt(R.halo, Math.cos(th) * 70, Math.sin(th) * 70, 40 + 30 * k);
    }
  }

  // Eine scharfe Kreislinie aus kurzen Stücken.
  function kreisLinie(r, breit, rot, gg, b, a) {
    const n = 40, x = r * 2 * Math.tan(Math.PI / n);
    farbe(rot, gg, b, a, 0.7);
    for (let i = 0; i < n; i += 1) { const w = (i / n) * TAU, c = Math.cos(w), s = Math.sin(w); gedreht(R.voll, c * r, s * r, breit, x, c, s); }
  }

  // Ein weicher Schatten mit Flügeln: vom Feuer weg versetzt.
  function schattenVon(x, y, c, s, gr, weg) {
    const r = Math.hypot(x, y) || 1, v = 14 + r * weg * 0.16;
    gedreht(R.schatten, x + (x / r) * v, y + (y / r) * v, gr * 1.12, gr * 0.94, -s, c);
  }

  // Die Motte bei (x, y), Blick w; hell: Licht, a: Deckkraft, ton: Farbe.
  // Der Flügelschlag ist die Breite der Flügel – von oben gesehen genau das.
  function motteMalen(x, y, w, schlag, neig, gr, r, gg, b, a = 1) {
    const c = Math.cos(w), s = Math.sin(w), rx = -s, ry = c;   // vorwärts, rechts
    const m = gr / 340;
    const auf = Math.cos(schlag), vorn = 0.78 + 0.26 * auf, hint = 0.82 + 0.20 * Math.cos(schlag - 0.7);
    for (let lage = 0; lage < 2; lage += 1) for (let i = -1; i <= 1; i += 2) {
      const q = lage ? R.vorn : R.hinten;
      const k = (lage ? vorn : hint) * (1 + 0.28 * neig * i);
      const lx = (lage ? 4 : 6) * m, ly = (lage ? -262 : -30) * m;  // Ecke des Bildes gegen die Brust
      const sch = (lage ? -0.10 : 0.06) * (1 - auf) * i;            // die Spitzen schwingen vor und zurück
      const bx = q[2] * m * k * i, h = q[3] * m;
      const hell = 0.86 + 0.14 * auf - 0.12 * neig * i;
      farbe(r * hell, gg * hell, b * hell, a);
      const ax = rx * bx - c * sch * bx * i, ay = ry * bx - s * sch * bx * i;
      viereck(q, x + rx * lx * i - c * ly, y + ry * lx * i - s * ly, ax, ay, -c * h, -s * h);
    }
    farbe(r, gg, b, a);
    // Leib und Fühler: das Bild steht aufrecht, der Kopf schaut nach vorn.
    const ml = m * 1.22, lb = R.leib[2] * ml, lh = R.leib[3] * ml, dy = -112 * ml;
    viereck(R.leib, x - rx * lb / 2 - c * dy, y - ry * lb / 2 - s * dy, rx * lb, ry * lb, -c * lh, -s * lh);
    const fb = 190 * m, fh = 95 * m, kopf = 74 * m;
    viereck(R.fuehler, x - rx * fb / 2 + c * (kopf + fh), y - ry * fb / 2 + s * (kopf + fh), rx * fb, ry * fb, -c * fh, -s * fh);
  }

  function zeichneMotte() {
    if (state.endet) { if (state.grund !== "fledermaus") zeichneEnde(); return; }
    const x = state.mx, y = state.my;
    const nah = state.nah;
    const L = 0.95 + 0.18 * nah * state.flacker;
    const f = JETZT.f2;
    motteMalen(x, y, state.blick, state.schlag * 3.6, state.neig, 98,
      L * lerp(1, f[0], 0.35), L * lerp(1, f[1], 0.35), L * lerp(1, f[2], 0.35));
    // Der Leib, der zählt: ein heller Kern.
    const p = 0.5 + 0.5 * Math.sin(state.zeit * 6);
    farbe(1, 0.95, 0.78, 0.50 + 0.12 * p, 1); punkt(R.halo, x, y, 27);
    farbe(0.16, 0.05, 0.07, 0.75); punkt(R.kern, x, y, K.R_MOTTE * 1.42);
    farbe(1, 0.99, 0.93); punkt(R.kern, x, y, K.R_MOTTE * 1.08);
    if (state.phase === "bereit") {
      const k = (state.zeit * 0.7) % 1;
      farbe(1, 0.95, 0.75, 0.8 * (1 - k), 1); punkt(R.ring, x, y, 20 + 80 * k);
    }
  }
  // Das Ende: Sie verglüht – oder die Fledermaus trägt sie fort.
  function zeichneEnde() {
    const t = state.zeit - state.endet;
    let x = state.mx, y = state.my;
    if (state.grund === "fledermaus") {
      // Von mehreren Fledermäusen trägt sie die davon, die sie erwischt hat.
      let b = null, nah = Infinity;
      for (const q of state.S.fleder) {
        if (state.dauer < q.tS) continue;
        const v = kern.flederWeg(q, state.dauer), e = Math.hypot(q.x0 + q.c * v - x, q.y0 + q.s * v - y);
        if (e < nah) { nah = e; b = q; }
      }
      if (b) { const w = kern.flederWeg(b, state.dauer + t * 900); x = b.x0 + b.c * w; y = b.y0 + b.s * w; }
      motteMalen(x, y, state.blick + t * 3, 1 + t * 20, 0.6, 70 * Math.max(0.5, 1 - t * 0.4), 0.7, 0.66, 0.8, 1 - clamp((t - 0.75) / 0.3, 0, 1));
      return;
    }
    const k = clamp(t / 0.95, 0, 1);
    const kohle = 1 - weich(k * 2.2);
    const dreh = state.blick + 5 * k * k;
    const a = 1 - clamp((t - 0.55) / 0.5, 0, 1);
    motteMalen(x, y + 30 * k * k, dreh, 0.4 + t * 30 * (1 - k), 0.5 * k, 82 * (1 - 0.45 * k), lerp(0.10, 1, kohle), lerp(0.05, 0.85, kohle), lerp(0.06, 0.65, kohle), a);
    // Flammen lecken an ihr hoch, ein heller Stoss am Anfang.
    for (let i = 0; i < 7; i += 1) {
      const w = (i / 7) * TAU + i, q = 12 + 26 * ((i * 37) % 10) / 10, z = 0.6 + 0.4 * Math.sin(state.zeit * 19 + i * 2);
      const fa = Math.sin(Math.min(1, t * 3.2) * Math.PI * 0.5) * a * z;
      farbe(1, 0.42, 0.08, 0.75 * fa, 0.9); viereck(R.flamme, x + Math.cos(w) * q - 17, y + Math.sin(w) * q - 52 * z, 34, 0, 0, 58 * z);
      farbe(1, 0.86, 0.45, 0.7 * fa, 1); viereck(R.flamme, x + Math.cos(w) * q - 8, y + Math.sin(w) * q - 26 * z, 16, 0, 0, 30 * z);
    }
    farbe(1, 0.75, 0.4, 0.9 * (1 - k), 1); punkt(R.halo, x, y, 70 + 130 * k);
    farbe(1, 1, 0.94, clamp(1 - t * 7, 0, 1), 1); punkt(R.stern, x, y, 120);
  }

  function zeichneFledermaeuse() {
    const S = state.S;
    // Wer lange draussen bleibt, den sieht sie: Augen im Dunkeln.
    if (!state.endet && state.phase !== "bereit" && S.jagdK > 0.35 && S.ms > K.JAGD_AB - 2500) {
      const k = clamp((S.jagdK - 0.35) / 0.65, 0, 1), w = Math.atan2(state.my, state.mx) + 0.5 * Math.sin(state.zeit * 1.1), q = lerp(660, 575, k);
      fledermausMalen(Math.cos(w) * q, Math.sin(w) * q, w + Math.PI, state.zeit * 16, 110 + 30 * k, 0.55 + 0.35 * k, 0.75 * k);
    }
    for (const b of S.fleder) {
      if (TT < b.tS || TT > b.tE + 200) continue;
      const w = kern.flederWeg(b, state.endet && state.grund === "fledermaus" ? state.dauer + (state.zeit - state.endet) * 900 : TT);
      const x = b.x0 + b.c * w, y = b.y0 + b.s * w;
      farbe(0.62, 0.70, 1, 0.42, 1); band(R.schweif, x - b.c * 420, y - b.s * 420, x, y, 120);
      farbe(0.70, 0.78, 1, 0.6, 1); punkt(R.halo, x, y, 170);
      fledermausMalen(x, y, Math.atan2(b.s, b.c), state.zeit * 24, 310, 1, 1);
    }
  }
  function fledermausMalen(x, y, w, schlag, gr, hell, a) {
    const c = Math.cos(w), s = Math.sin(w), rx = -s, ry = c, m = gr / 800;
    const r = Math.hypot(x, y), L = hell * (1.75 + 0.55 * clamp(1 - r / 620, 0, 1));
    const auf = Math.cos(schlag);
    for (let i = -1; i <= 1; i += 2) {
      const q = R.fledfluegel, b = q[2] * m * (0.72 + 0.30 * auf) * i, h = q[3] * m, sch = 0.16 * auf;
      farbe(L * (1.25 - 0.15 * auf), L * 1.05, L * 1.3, a);
      viereck(q, x + rx * 10 * m * i + c * 120 * m, y + ry * 10 * m * i + s * 120 * m, rx * b - c * sch * Math.abs(b), ry * b - s * sch * Math.abs(b), -c * h, -s * h);
    }
    const q = R.fledleib, b = q[2] * m * 1.25, h = q[3] * m * 1.25, d = 112 * m * 1.25;
    farbe(L * 1.2, L * 1.05, L * 1.25, a);
    viereck(q, x - rx * b / 2 + c * d, y - ry * b / 2 + s * d, rx * b, ry * b, -c * h, -s * h);
  }

  // Die Funken: ein langes Band Licht hinter jedem – zusammen zeichnen sie das
  // Muster nach wie eine Langzeitbelichtung –, dann dunkler Saum, farbiger
  // Ring, weisser Kern. Der Kern ist, was trifft.
  function zeichneFunken() {
    const S = state.S;
    const lang = 900;          // so lange (ms) reicht der Schweif zurück
    const wv = kern.windVersatz(S.W, TT), wx = wv.x, wy = wv.y;
    const wv2 = kern.windVersatz(S.W, Math.max(0, TT - lang)), vx = wv2.x, vy = wv2.y;
    const n = S.n;
    for (let i = 0; i < n; i += 1) {
      const alter = TT - S.fT[i];
      if (alter <= 0) continue;
      kern.ort(S, i, TT, wx, wy, O1);
      const d = Math.min(lang, alter);
      const F = FUNKENFARBE[S.fArt[i]];
      const k = d / lang;
      const mx = wx + (vx - wx) * k, my = wy + (vy - wy) * k;
      farbe(F[0], F[1], F[2], 0.62 * Math.min(1, alter / 160), 1);
      if (S.fW[i]) {
        // Gekrümmt: in drei Stücken, jedes schmaler als das vor ihm.
        let x1 = O1.x, y1 = O1.y;
        for (let j = 1; j <= 3; j += 1) {
          const q = j / 3;
          kern.ort(S, i, TT - d * q, wx + (mx - wx) * q, wy + (my - wy) * q, O2);
          SCHWEIF[0] = R.schweif[0] + R.schweif[2] * (1 - q); SCHWEIF[2] = R.schweif[2] / 3;
          SCHWEIF[1] = R.schweif[1]; SCHWEIF[3] = R.schweif[3];
          band(gl ? SCHWEIF : R.schweif, O2.x, O2.y, x1, y1, 25);
          x1 = O2.x; y1 = O2.y;
        }
      } else {
        kern.ort(S, i, TT - d, mx, my, O2);
        band(R.schweif, O2.x, O2.y, O1.x, O1.y, 25);
      }
    }
    // Zuerst alle Säume, dann alle Ringe, dann alle Kerne: So bleibt jeder
    // Funke lesbar, auch wo sie dicht fliegen.
    for (let lage = 0; lage < 3; lage += 1) {
      for (let i = 0; i < n; i += 1) {
        const alter = TT - S.fT[i];
        const F = FUNKENFARBE[S.fArt[i]];
        kern.ort(S, i, TT, wx, wy, O1);
        if (alter <= 0) {
          // Er glimmt noch an seinem Platz: ein Punkt, der wächst.
          const k = clamp((TT - S.fAb[i]) / Math.max(1, S.fT[i] - S.fAb[i]), 0, 1);
          if (lage === 1) { farbe(F[0], F[1], F[2], 0.35 + 0.6 * k, 0.8); punkt(R.kern, O1.x, O1.y, 4 + 9 * k); }
          else if (lage === 2) { farbe(1, 1, 0.95, k * k); punkt(R.kern, O1.x, O1.y, 2 + 5 * k); }
          continue;
        }
        if (lage === 0) { farbe(0.07, 0.02, 0.10, 0.80); punkt(R.scheibe, O1.x, O1.y, 20); }
        else if (lage === 1) { farbe(F[0], F[1], F[2]); punkt(R.kern, O1.x, O1.y, 15.5); }
        else { farbe(1, 1, 0.96); punkt(R.kern, O1.x, O1.y, 9.4); }
      }
    }
    // Welcher sie traf.
    if (state.endet && S.durch >= 0) {
      for (let i = 0; i < n; i += 1) if (S.fNr[i] === S.durch) {
        kern.ort(S, i, TT, wx, wy, O1);
        const k = clamp((state.zeit - state.endet) * 2.2, 0, 1);
        farbe(1, 1, 1, 0.9 * (1 - k * 0.5), 1); punkt(R.ring, O1.x, O1.y, lerp(90, 30, weich(k)));
      }
    }
  }
  const SCHWEIF = [0, 0, 0, 0];

  function zeichneTeile() {
    const T = state.teile;
    for (let i = 0; i < T.n; i += 1) {
      const k = T.t[i] / T.l[i], a = Math.min(1, (1 - k) * 2.2), x = T.x[i], y = T.y[i], r = T.g[i];
      const art = T.art[i];
      if (art === 0) { farbe(0.85, 0.22, 0.05, 0.6 * a, 0.8); punkt(R.flocke, x, y, r * (1 - 0.5 * k)); }
      else if (art === 1) { farbe(1, 0.9, 0.7, 0.5 * a, 0.6); punkt(R.flocke, x, y, r); }
      else if (art === 2) { farbe(0.12, 0.10, 0.12, 0.7 * a); punkt(R.flocke, x, y, r * (1 + k)); }
      else if (art === 3) { farbe(1, 0.84, 0.36, a * (0.5 + 0.5 * Math.sin(T.t[i] * 22 + i)), 1); punkt(R.stern, x, y, r * 3.2); }
      else { farbe(1, 0.5 + 0.3 * (1 - k), 0.16, a, 0.9); punkt(R.flocke, x, y, r * (1 - 0.6 * k)); }
    }
    for (const w of state.wellen) {
      const k = w.t / w.dauer, r = lerp(w.r0, w.r1, 1 - (1 - k) * (1 - k));
      farbe(w.r, w.g, w.b, w.a * (1 - k), 1); punkt(r > 90 ? R.breitring : R.ring, 0 + w.x, w.y, Math.max(1, r));
    }
  }

  // Glut, die vom Himmel fällt: von der Kamera weg, also gross zuerst.
  function zeichneRegen() {
    const S = state.S, W = S.W;
    for (let i = S.iR; i < W.regen.length; i += 1) {
      const q = W.regen[i], rest = q.t - TT;
      if (rest > 520) break;
      if (rest <= 0) continue;
      const k = rest / 520, x = q.x * (1 + 0.5 * k), y = q.y * (1 + 0.5 * k) - 190 * k, r = 11 + 26 * k;
      farbe(1, 0.42, 0.10, 0.75 * (1 - k * 0.8), 1); punkt(R.halo, x, y, r * 2);
      farbe(1, 0.85, 0.5, 0.95 * (1 - k * 0.8), 0.6); punkt(R.kern, x, y, r * 0.7);
    }
  }
  // Der Wind: lange helle Fahnen ziehen mit ihm übers Bild.
  function zeichneWind() {
    for (const b of state.S.W.winde) {
      const s = kern.windStaerke(b, TT);
      if (!s) continue;
      for (let i = 0; i < 16; i += 1) {
        const q = ((i * 0.618) % 1 - 0.5) * 1150, k = ((i * 0.37 + TT * 0.00055 * (1 + (i % 3) * 0.2)) % 1), l = lerp(-760, 760, k), w = 14 * Math.sin(k * 9 + i);
        const x = b.x * l - b.y * (q + w), y = b.y * l + b.x * (q + w);
        farbe(0.82, 0.90, 1, 0.20 * s * Math.sin(k * Math.PI), 0.9); band(R.schweif, x - b.x * 240, y - b.y * 240, x, y, 9);
      }
    }
  }

  // Die Gegner: durchscheinende Motten in ihrer Farbe, die Namen darüber.
  const geisterOrte = [];
  const farbTeile = new Map();
  function farbTeil(f) {
    let c = farbTeile.get(f);
    if (c) return c;
    const x = neueLeinwand(1, 1).getContext("2d", { willReadFrequently: true });
    x.fillStyle = "#fff"; x.fillStyle = f || "#fff"; x.fillRect(0, 0, 1, 1);
    const d = x.getImageData(0, 0, 1, 1).data;
    c = [d[0] / 255, d[1] / 255, d[2] / 255];
    farbTeile.set(f, c);
    return c;
  }
  function zeichneGeister() {
    geisterOrte.length = 0;
    if (!gegner || state.phase === "bereit") return;
    (window.LernappGeist?.orte?.(gegner) || []).forEach((o) => {
      // Wem gerade zugeschaut wird, der ist die Motte selbst – kein Geist.
      if (o.ziel) return;
      geisterOrte.push(o);
      const c = farbTeil(o.farbe);
      motteMalen(o.a, o.b, Math.atan2(-o.b, -o.a), state.zeit * 26 + o.a, 0, 58, c[0], c[1], c[2], 0.34);
    });
  }

  // ---------------------------------------------------------------------------
  // Ein Bild
  // ---------------------------------------------------------------------------
  function zeichnen() {
    if (!state.S || !view.pw) return;
    TT = bildZeit();
    const W = state.S.W;
    // Die Kamera weicht der Motte etwas aus und rüttelt, wenn es kracht.
    const rk = state.ruck * 15;
    view.ox = -PARALLAXE * state.mx + rk * Math.sin(state.zeit * 71);
    view.oy = -PARALLAXE * state.my + rk * Math.sin(state.zeit * 83 + 1);
    view.z = 1 + 0.035 * state.zoom;
    kameraStellen();
    const gold = state.gold;
    stimmungStellen(gold);
    const f = kern.flammeBei(W, TT);
    let R0 = kern.feuerRadius(W, TT), kraft = 1;
    // Vor der Stichflamme holt das Feuer Luft: Es wird klein und bläulich hell.
    if (f && TT < f.tF) { const k = clamp((TT - f.t0) / (f.tF - f.t0), 0, 1); R0 *= 1 - 0.34 * weich(k); kraft = 1 + 0.25 * k; }
    const flamme = f && TT >= f.tF && TT < f.tE + 260 ? clamp((R0 - K.FEUER) / (K.SF_R - K.FEUER), 0, 1) : 0;
    const hell = state.flacker * (state.phase === "bereit" ? 1.12 : 1) * (f && TT < f.tF ? 0.72 : 1) + state.puls * 0.22;
    if (gl) {
      if (bild.ok) zeichneGl(R0, kraft, hell, flamme);
    } else zeichne2d(R0, hell, flamme);
    zeichneHud();
  }

  function zeichneVorn(flamme) {
    // Der Schein über dem Feuer.
    farbeVon(JETZT.f1, 0.34 + 0.30 * flamme + 0.12 * state.puls, 1); punkt(R.halo, 0, 0, 300 + 420 * flamme);
    farbeVon(JETZT.f2, 0.36 + 0.2 * state.flacker, 1); punkt(R.halo, 0, 0, 120 + 160 * flamme);
    zeichneTeile();
    zeichneGeister();
    zeichneMotte();
    zeichneWind();
    zeichneFledermaeuse();
    // Die geraubte Motte hängt sichtbar in den Fängen, also über der Fledermaus.
    if (state.endet && state.grund === "fledermaus") zeichneEnde();
    zeichneFunken();
    zeichneRegen();
  }

  function zeichneGl(R0, kraft, hell, flamme) {
    const gold = state.gold;
    const P = bild.prog;
    gl.viewport(0, 0, view.pw, view.ph);
    gl.disable(gl.BLEND);
    gl.useProgram(P.welt.p);
    gl.bindVertexArray(bild.leer);
    ["dinge", "schatten", "rausch"].forEach((n, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, bild.tex[n]); });
    gl.uniform1i(P.welt.uDinge, 0); gl.uniform1i(P.welt.uSchatten, 1); gl.uniform1i(P.welt.uRausch, 2);
    kameraSetzen(P.welt);
    gl.uniform4f(P.welt.uKiste, welt.x0, welt.y0, 1 / welt.w, 1 / welt.h);
    gl.uniform3fv(P.welt.uAmb, JETZT.amb); gl.uniform3fv(P.welt.uN1, JETZT.n1); gl.uniform3fv(P.welt.uN2, JETZT.n2);
    gl.uniform3fv(P.welt.uF1, JETZT.f1); gl.uniform3fv(P.welt.uF2, JETZT.f2);
    gl.uniform4f(P.welt.uLicht, hell, state.puls, flamme * 320, gold);
    gl.uniform4fv(P.welt.uRing, state.ringLicht);
    const t = state.zeit;
    const zit = 0.020 * Math.sin(t * 9.7) + 0.014 * Math.sin(t * 17.3 + 1) + 0.010 * Math.sin(t * 31);
    gl.uniform4f(P.welt.uAlp, 1 / welt.ax, 1 / welt.ay, zit - 0.012, zit * 0.6 + 0.016 * Math.sin(t * 6.1 + 2) + 0.012);
    gl.uniform1f(P.welt.uZeit, t % 4000);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    ecken = 0;
    zeichneBoden();
    if (!state.endet) { farbe(0.02, 0.01, 0.05, 0.62); schattenVon(state.mx, state.my, Math.cos(state.blick), Math.sin(state.blick), 150, 0.34); }
    stapelZeigen();

    gl.useProgram(P.feuer.p);
    gl.bindVertexArray(bild.leer);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, bild.tex.rausch);
    gl.uniform1i(P.feuer.uRausch, 0);
    kameraSetzen(P.feuer);
    gl.uniform1f(P.feuer.uWeit, Math.max(170, R0 * 1.75));
    gl.uniform4f(P.feuer.uFeuer, R0 * 0.97, kraft, gold, t % 4000);
    gl.uniform3fv(P.feuer.uK1, JETZT.k1); gl.uniform3fv(P.feuer.uK2, JETZT.k2); gl.uniform3fv(P.feuer.uK3, JETZT.k3);
    gl.enable(gl.BLEND);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    zeichneVorn(flamme);
    stapelZeigen();
  }

  function zeichne2d(R0, hell, flamme) {
    const c = zweiD, m = 1 / KAM.m;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
    if (boden2d) c.drawImage(boden2d, (welt.x0 - KAM.x) * m, (welt.y0 - KAM.y) * m, welt.w * m, welt.h * m);
    farbeVon(JETZT.f1, clamp(0.30 * hell + 0.25 * flamme, 0, 0.8), 1); punkt(R.halo, 0, 0, 560);
    for (let i = 0; i < 4; i += 1) if (state.ringLicht[i] > 0.02) { kreisLinie(K.RINGE[i], 5, JETZT.f2[0], JETZT.f2[1], JETZT.f2[2], 0.9 * state.ringLicht[i]); }
    zeichneBoden();
    if (!state.endet) { farbe(0.02, 0.01, 0.05, 0.55); schattenVon(state.mx, state.my, Math.cos(state.blick), Math.sin(state.blick), 150, 0.34); }
    // Das Feuer aus gemalten Zungen, die sich drehen und recken.
    farbeVon(JETZT.k1, 0.85); punkt(R.scheibe, 0, 0, R0 * 0.98);
    for (let lage = 0; lage < 3; lage += 1) {
      const F = [JETZT.k1, JETZT.k2, JETZT.k3][lage], n = 10 - lage * 2, q = R0 * [1.14, 0.88, 0.58][lage];
      for (let i = 0; i < n; i += 1) {
        const w = (i / n) * TAU + lage * 0.4 + state.zeit * (lage % 2 ? -0.35 : 0.28) + 0.22 * Math.sin(state.zeit * 2.3 + i * 1.7), l = q * (0.84 + 0.2 * Math.sin(state.zeit * (8 + lage) + i * 2.4)), b = q * 1.5, co = Math.cos(w), si = Math.sin(w);
        farbeVon(F, 0.92, 0); viereck(R.flamme, co * l + si * b / 2, si * l - co * b / 2, -si * b, co * b, -co * l * 1.3, -si * l * 1.3);
      }
    }
    farbeVon(JETZT.k3, 0.9, 1); punkt(R.halo, 0, 0, R0 * 0.8);
    zeichneVorn(flamme);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
  }

  // ---------------------------------------------------------------------------
  // Schrift: Namen der Gegner, Hinweise für Neulinge, «+38»
  // ---------------------------------------------------------------------------
  let hudVoll = false;
  function schriftzug(text, x, y, gross, farbig, a) {
    g.font = `800 ${gross}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
    g.globalAlpha = a;
    g.lineJoin = "round"; g.lineWidth = gross * 0.28; g.strokeStyle = "rgba(24, 10, 22, 0.82)";
    g.strokeText(text, x, y);
    g.fillStyle = farbig; g.fillText(text, x, y);
  }
  function zeichneHud() {
    const etwas = Boolean(state.hinweis) || state.zettel.length > 0 || geisterOrte.length > 0;
    if (!etwas && !hudVoll) return;
    g.setTransform(view.hd, 0, 0, view.hd, 0, 0);
    g.globalAlpha = 1;
    g.clearRect(0, 0, view.cssW, view.cssH);
    hudVoll = etwas;
    if (!etwas) return;
    if (geisterOrte.length) window.LernappGeist.namen(g, geisterOrte.map((o) => ({ ...o, sx: bildX(o.a), sy: bildY(o.b - 52) })), { breit: view.cssW, hoch: view.cssH });
    g.textAlign = "center"; g.textBaseline = "middle";
    for (const q of state.zettel) {
      const k = q.t / 1.4;
      schriftzug(q.text, clamp(bildX(q.x), 40, view.cssW - 40), bildY(q.y) - 34 - 46 * (1 - (1 - k) * (1 - k)), 26 + 8 * Math.max(0, 1 - q.t * 5), "#ffd766", Math.min(1, (1 - k) * 2.5));
    }
    const h = state.hinweis;
    if (h) {
      const a = Math.min(1, (state.zeit - h.von) * 6, (h.bis - state.zeit) * 4);
      const gross = clamp(view.cssW * 0.042, 15, 21);
      g.font = `800 ${gross}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
      // In höchstens drei Zeilen umbrechen; auf der Seite, auf der die Motte nicht ist.
      const zeilen = [];
      let zeile = "";
      for (const wort of h.text.split(" ")) { const neu = zeile ? `${zeile} ${wort}` : wort; if (zeile && g.measureText(neu).width > Math.min(view.cssW - 36, 460)) { zeilen.push(zeile); zeile = wort; } else zeile = neu; }
      zeilen.push(zeile);
      const oben = state.my > 0;
      const y0 = oben ? Math.max(view.frei + gross * 1.6, view.cy - 440 * view.s) : Math.min(view.cssH - gross * (zeilen.length * 1.25 + 0.6), view.cy + 440 * view.s);
      zeilen.forEach((z, i) => schriftzug(z, view.cssW / 2, y0 + i * gross * 1.25, gross, "#fff1cf", Math.max(0, a)));
    }
    g.globalAlpha = 1;
  }
