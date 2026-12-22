
  // ---------------------------------------------------------------------------
  // Kamera, Haar und Wetter
  // ---------------------------------------------------------------------------
  function kameraTakt(dt) {
    const S = state.S;
    // Sie folgt dem Weg, nicht den Hüpfern – und schaut etwas voraus.
    const v = S.v * 0.5;
    const soll = (kern.boden(S.W, S.x) * 2 + kern.boden(S.W, S.x + v * 0.6) + kern.boden(S.W, S.x + v * 1.3)) / 4;
    const k = 1 - Math.exp(-dt * (3.2 + S.v * 0.16));
    state.camY += (soll - state.camY) * k;
    state.camLang += (soll - state.camLang) * (1 - Math.exp(-dt * 0.55));
  }

  // Zopf und Schal: fünf Glieder, vom Fahrtwind gestreckt.
  const GLIED = 5;
  const haar = { x: new Float32Array(GLIED), y: new Float32Array(GLIED), u: new Float32Array(GLIED), v: new Float32Array(GLIED) };
  function haarTakt(dt) {
    const S = state.S;
    const lauft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    const wind = lauft ? S.v : 1.2;
    const n = dt > 0.02 ? 3 : 2, h = dt / n;
    for (let q = 0; q < n; q += 1) {
      let ax = 0, ay = 0;
      for (let i = 0; i < GLIED; i += 1) {
        const fl = Math.sin(state.zeit * 21 - i * 1.5) * (3 + wind * 1.1);
        haar.u[i] += (-wind * 9 - haar.u[i] * 7) * h;
        haar.v[i] += (-26 + fl * 3 - (lauft ? S.vy * 5 : 0) - haar.v[i] * 7) * h;
        let nx = haar.x[i] + haar.u[i] * h, ny = haar.y[i] + haar.v[i] * h;
        const dx = nx - ax, dy = ny - ay, d = Math.hypot(dx, dy) || 1;
        const l = 0.15;
        nx = ax + dx / d * l; ny = ay + dy / d * l;
        if (h > 0) { haar.u[i] = haar.u[i] * 0.4 + (nx - haar.x[i]) / h * 0.6; haar.v[i] = haar.v[i] * 0.4 + (ny - haar.y[i]) / h * 0.6; }
        haar.x[i] = nx; haar.y[i] = ny;
        ax = nx; ay = ny;
      }
    }
  }

  // Schneeflocken im Winter, Pollen und Blütenblätter im Sommer: x und y von
  // 0 bis 1 über das Bild, z: wie nah.
  const wetter = [];
  for (let i = 0; i < 54; i += 1) wetter.push({ x: Math.random(), y: Math.random(), z: Math.pow(Math.random(), 1.6), w: Math.random() * TAU });
  function wetterTakt(dt) {
    const S = state.S;
    if (!view.m) return;
    const b = view.pw / view.m, h = view.ph / view.m;
    const vx = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet ? S.v : 0;
    const winter = state.bildJahr;
    for (const f of wetter) {
      f.w += dt * (1.2 + f.z);
      f.x -= dt * (vx * (0.35 + f.z * 0.9) + (winter ? 0.7 : 0.35)) / b + Math.sin(f.w) * dt * 0.02;
      f.y += dt * (winter ? 1.1 + f.z * 2.2 : 0.15 + 0.3 * Math.sin(f.w * 1.3)) / h;
      if (f.x < -0.04) f.x += 1.08;
      if (f.y > 1.03) f.y -= 1.06; else if (f.y < -0.03) f.y += 1.06;
    }
  }
  function flockeBild(jahr, art) {
    return sprite(`wetter${jahr}${art}`, -0.2, -0.2, 0.2, 0.2, (c) => {
      if (jahr) {
        if (art === 2) kristallForm(c, 0, 0, 0.16, "rgba(255,255,255,0.95)", 0.032);
        else kreis(c, 0, 0, art ? 0.075 : 0.045, "rgba(255,255,255,0.92)");
      } else if (art === 2) { oval(c, 0, 0, 0.11, 0.055, 0.6, "#ffffff"); oval(c, 0.02, 0.01, 0.06, 0.02, 0.6, "#ffb8cf"); } else kreis(c, 0, 0, art ? 0.05 : 0.032, art ? "rgba(255,246,190,0.95)" : "rgba(255,255,255,0.8)");
    });
  }
  function zeichneWetter() {
    const j = state.bildJahr;
    const s0 = flockeBild(j, 0), s1 = flockeBild(j, 1), s2 = flockeBild(j, 2);
    const n = j ? wetter.length : 22;
    // Nur über dem Weg: Im Boden schneit es nicht.
    const tief = view.boden - (j ? 0.7 : 0.2) * view.m;
    for (let i = 0; i < n; i += 1) {
      const f = wetter[i], s = f.z < 0.35 ? s0 : f.z < 0.8 ? s1 : s2;
      g.drawImage(s.c, Math.round(f.x * view.pw), Math.round(f.y * tief - 0.4 * view.m));
    }
  }

  // ---------------------------------------------------------------------------
  // Die Hirtin mit dem Gitzi im Räf
  // ---------------------------------------------------------------------------
  // Alles in Metern, der Fuss bei (0, 0), y nach oben, sie schaut nach
  // rechts. Zweimal gemalt: zuerst der helle Rand (wie ein Aufkleber), dann
  // die Farben.
  let gang = 0;                   // 0: Rand, 1: Farbe
  let randFarbe = "#fff6e0";
  let nurFarbe = null;            // Geister: alles in einer Farbe
  const RAND_B = 0.1;
  const GROSS = 1.12;             // im Bild etwas grösser, als sie rechnet
  function voll(farbe) {
    if (gang) { g.fillStyle = nurFarbe || farbe; g.fill(); } else { g.lineWidth = RAND_B; g.strokeStyle = randFarbe; g.stroke(); }
  }
  function glied(x0, y0, x1, y1, x2, y2, b, farbe) {
    g.beginPath();
    g.moveTo(x0, y0);
    g.lineTo(x1, y1);
    g.lineTo(x2, y2);
    g.lineWidth = gang ? b : b + RAND_B;
    g.strokeStyle = gang ? nurFarbe || farbe : randFarbe;
    g.stroke();
  }
  const kn = { x: 0, y: 0 };
  // Das Knie (oder der Ellbogen) zwischen zwei Punkten; vor: nach vorn gebeugt.
  function gelenk(x0, y0, x1, y1, l1, l2, vor) {
    let dx = x1 - x0, dy = y1 - y0, d = Math.hypot(dx, dy) || 0.01;
    const D = Math.min(d, (l1 + l2) * 0.995);
    dx /= d; dy /= d;
    const a = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    kn.x = x0 + dx * a - dy * h * vor;
    kn.y = y0 + dy * a + dx * h * vor;
  }
  const fu = { x: 0, y: 0 };
  function fussBei(p, weit) {
    const q = p - Math.floor(p);
    if (q < 0.4) { fu.x = lerp(0.44, -0.42, q / 0.4) * weit; fu.y = 0.03; } else {
      const u = (q - 0.4) / 0.6;
      fu.x = lerp(-0.42, 0.44, glatt(u)) * weit;
      fu.y = 0.03 + 0.5 * Math.sin(Math.PI * Math.pow(u, 0.75)) * weit;
    }
  }

  function zeichneHirtin(x, y, jahr, P) {
    const m = view.m;
    const px = X(x), py = Y(y);
    if (px < -2 * m || px > view.pw + 2 * m) return;
    g.save();
    g.translate(px, py);
    g.scale(m * GROSS, -m * GROSS);
    if (P.w) { g.translate(0, 0.7); g.rotate(P.w); g.translate(0, -0.7); }
    const st = P.stauch || 0;
    g.scale(1 - st * 0.7, 1 + st);
    g.lineCap = "round";
    g.lineJoin = "round";
    // Haltung.
    const steh = P.steht, luft = !P.fest, gleit = P.gleitet;
    const ph = P.schritt;
    const wipp = steh ? 0.012 * Math.sin(state.zeit * 3) : luft || gleit ? 0 : 0.05 * Math.sin(ph * TAU * 2 + 0.6);
    const hy = (gleit ? 0.66 : steh ? 0.8 : 0.79) + wipp;
    const le = P.lehne;
    // Füsse
    let fx1, fy1, fx2, fy2;
    if (steh) { fx1 = 0.12; fy1 = 0.03; fx2 = -0.1; fy2 = 0.03; } else if (gleit) { fx1 = 0.36; fy1 = 0.03; fx2 = -0.34; fy2 = 0.03; } else if (luft) {
      const k = clamp(0.5 - P.vy * 0.07, 0, 1);       // 0 steigt, 1 fällt
      fx1 = lerp(0.34, 0.26, k); fy1 = lerp(0.42, 0.06, k); fx2 = lerp(-0.46, -0.2, k); fy2 = lerp(0.2, 0.2, k);
    } else { fussBei(ph, 1); fx1 = fu.x; fy1 = fu.y; fussBei(ph + 0.5, 1); fx2 = fu.x; fy2 = fu.y; }
    // Schultern und Kopf folgen der Neigung.
    const sx = le * 0.55 + 0.02, sy = hy + 0.44;
    const kx = sx + 0.07 + le * 0.18, ky = sy + 0.31;
    const arm = steh ? 0.25 : luft ? 1.6 : Math.sin(ph * TAU);
    const F = jahr
      ? { rock: "#e2272f", rock2: "#b3182a", leib: "#e2272f", arm: "#e2272f", arm2: "#b3182a", bein: "#2b2350", schuh: "#5a2f1e", hand: "#ffffff" }
      : { rock: "#ee3a34", rock2: "#c4242c", leib: "#2a2350", arm: "#ffffff", arm2: "#d9dcf0", bein: "#ffd8b4", schuh: "#6a3a22", hand: "#ffd8b4" };
    for (gang = 0; gang < 2; gang += 1) {
      // Der hintere Arm, das hintere Bein.
      gelenk(sx - 0.02, sy - 0.03, sx - 0.02 - 0.32 * arm, sy - 0.4 + 0.18 * Math.abs(arm), 0.26, 0.24, -1);
      glied(sx - 0.02, sy - 0.03, kn.x, kn.y, sx - 0.02 - 0.32 * arm + 0.08, sy - 0.38 + 0.2 * Math.abs(arm), 0.1, F.arm2);
      gelenk(-0.02, hy - 0.04, fx2, fy2 + 0.06, 0.41, 0.41, 1);
      glied(-0.02, hy - 0.04, kn.x, kn.y, fx2, fy2 + 0.07, 0.115, F.bein);
      glied(fx2 - 0.03, fy2 + 0.04, fx2 + 0.02, fy2 + 0.035, fx2 + 0.12, fy2 + 0.04, 0.1, F.schuh);
      // Räf: der Korb auf dem Rücken, darin das Gitzi.
      const rx = sx - 0.31, ry = sy - 0.2, rw = 0.05 * Math.sin(ph * TAU * 2 + 1.6);
      const zx = rx - 0.02, zy = ry + 0.42 + rw;
      g.beginPath(); g.ellipse(zx - 0.03, zy - 0.06, 0.14, 0.17, 0, 0, TAU); voll("#fdf6ea");
      g.beginPath(); g.ellipse(zx + 0.03, zy + 0.13, 0.135, 0.115, -0.2, 0, TAU); voll("#ffffff");
      g.beginPath(); g.ellipse(zx + 0.15, zy + 0.09, 0.08, 0.065, -0.3, 0, TAU); voll("#f6ddc8");
      const oh = 0.35 + rw * 7 + (luft ? 0.5 : 0);
      g.beginPath(); g.ellipse(zx - 0.11, zy + 0.17 + rw, 0.105, 0.045, -oh, 0, TAU); voll("#8a5a3c");
      glied(zx + 0.0, zy + 0.23, zx - 0.02, zy + 0.29, zx - 0.07, zy + 0.33, 0.035, "#c9b28a");
      g.beginPath(); g.moveTo(rx - 0.19, ry + 0.27); g.lineTo(rx + 0.17, ry + 0.27); g.lineTo(rx + 0.13, ry - 0.23); g.lineTo(rx - 0.13, ry - 0.23); g.closePath(); voll("#b9782f");
      if (gang && !nurFarbe) {
        g.lineWidth = 0.03; g.strokeStyle = "#7d4a1c";
        g.beginPath();
        for (let i = 0; i < 4; i += 1) { g.moveTo(rx - 0.17 + i * 0.01, ry + 0.17 - i * 0.12); g.lineTo(rx + 0.15 - i * 0.01, ry + 0.17 - i * 0.12); }
        g.stroke();
        g.fillStyle = "#1c1020"; g.beginPath(); g.arc(zx + 0.06, zy + 0.16, 0.022, 0, TAU); g.fill();
      }
      // Zopf oder Schal.
      const ax = jahr ? sx - 0.02 : kx - 0.13, ay = jahr ? sy + 0.1 : ky - 0.03;
      g.beginPath();
      g.moveTo(ax, ay);
      for (let i = 0; i < GLIED; i += 1) g.lineTo(ax + haar.x[i] * (jahr ? 1.15 : 0.62), ay + haar.y[i] * (jahr ? 1.15 : 0.62));
      const hb = jahr ? 0.12 : 0.085;
      g.lineWidth = gang ? hb : hb + RAND_B; g.strokeStyle = gang ? nurFarbe || (jahr ? "#ffc21f" : "#6e3f22") : randFarbe; g.stroke();
      // Das vordere Bein.
      gelenk(0.03, hy - 0.04, fx1, fy1 + 0.06, 0.41, 0.41, 1);
      const bx = kn.x, by = kn.y;
      glied(0.03, hy - 0.04, bx, by, fx1, fy1 + 0.07, 0.125, F.bein);
      glied(fx1 - 0.03, fy1 + 0.04, fx1 + 0.02, fy1 + 0.035, fx1 + 0.13, fy1 + 0.04, 0.11, F.schuh);
      // Rock oder Mantelschoss – die Knie heben ihn an.
      const vorn = Math.max(0.2, bx + 0.09), hint = Math.min(-0.24, (luft ? -0.34 : -0.26) - 0.05 * Math.sin(ph * TAU * 2));
      const sb = hy - (jahr ? 0.26 : 0.31);
      g.beginPath();
      g.moveTo(sx - 0.15, hy + 0.17);
      g.lineTo(sx + 0.14, hy + 0.17);
      g.quadraticCurveTo(vorn, hy, vorn, Math.max(sb, by - 0.12));
      g.quadraticCurveTo((vorn + hint) / 2, sb - 0.08, hint, sb + (luft ? 0.1 : 0.02));
      g.quadraticCurveTo(-0.2, hy, sx - 0.15, hy + 0.17);
      g.closePath();
      voll(F.rock);
      if (gang && !nurFarbe) {
        g.beginPath(); g.moveTo(vorn, Math.max(sb, by - 0.12)); g.quadraticCurveTo((vorn + hint) / 2, sb - 0.08, hint, sb + (luft ? 0.1 : 0.02)); g.lineWidth = jahr ? 0.09 : 0.045; g.strokeStyle = jahr ? "#ffffff" : "#ffd23f"; g.stroke();
      }
      // Oberkörper.
      g.beginPath();
      g.moveTo(sx - 0.16, hy + 0.13); g.lineTo(sx + 0.15, hy + 0.13); g.quadraticCurveTo(sx + 0.21, sy - 0.12, sx + 0.13, sy + 0.05); g.lineTo(sx - 0.12, sy + 0.05); g.quadraticCurveTo(sx - 0.18, sy - 0.15, sx - 0.16, hy + 0.13);
      g.closePath();
      voll(F.leib);
      if (gang && !nurFarbe && !jahr) {
        g.fillStyle = "#ffffff"; g.beginPath(); g.moveTo(sx + 0.02, sy + 0.05); g.lineTo(sx + 0.14, sy + 0.05); g.lineTo(sx + 0.17, sy - 0.1); g.closePath(); g.fill();
        g.fillStyle = "#3f9fe0"; g.beginPath(); g.moveTo(vorn * 0.55, hy + 0.13); g.lineTo(sx + 0.13, hy + 0.15); g.quadraticCurveTo(vorn - 0.02, hy, vorn - 0.03, Math.max(sb, by - 0.12) + 0.05); g.lineTo(vorn * 0.35, sb + 0.03); g.closePath(); g.fill();
      }
      // Kopf.
      g.beginPath(); g.arc(kx, ky, 0.165, 0, TAU); voll("#ffd8b4");
      if (jahr) {
        g.beginPath(); g.arc(kx - 0.01, ky + 0.03, 0.185, -0.02, Math.PI + 0.35); g.closePath(); voll("#2b57c8");
        g.beginPath(); g.arc(kx - 0.1, ky + 0.25, 0.08, 0, TAU); voll("#ffffff");
        g.beginPath(); g.ellipse(sx + 0.03, sy + 0.09, 0.16, 0.075, 0.1, 0, TAU); voll("#ffc21f");
        if (gang && !nurFarbe) { g.lineWidth = 0.06; g.strokeStyle = "#ffffff"; g.beginPath(); g.moveTo(kx - 0.18, ky + 0.01); g.lineTo(kx + 0.17, ky + 0.05); g.stroke(); }
      } else {
        g.beginPath(); g.arc(kx - 0.03, ky + 0.01, 0.175, Math.PI * 0.42, Math.PI * 1.35); g.closePath(); voll("#6e3f22");
        g.beginPath(); g.ellipse(kx - 0.02, ky + 0.1, 0.34, 0.07, 0.12, 0, TAU); voll("#ffd76a");
        g.beginPath(); g.ellipse(kx - 0.035, ky + 0.15, 0.17, 0.13, 0.12, 0, Math.PI); g.closePath(); voll("#ffd76a");
        if (gang && !nurFarbe) { g.lineWidth = 0.05; g.strokeStyle = "#e2272f"; g.beginPath(); g.moveTo(kx - 0.2, ky + 0.125); g.lineTo(kx + 0.13, ky + 0.165); g.stroke(); }
      }
      if (gang && !nurFarbe) {
        g.fillStyle = "#1c1020";
        if (P.w) { g.lineWidth = 0.025; g.strokeStyle = "#1c1020"; g.beginPath(); g.moveTo(kx + 0.06, ky + 0.03); g.lineTo(kx + 0.12, ky - 0.03); g.moveTo(kx + 0.12, ky + 0.03); g.lineTo(kx + 0.06, ky - 0.03); g.stroke(); } else { g.beginPath(); g.ellipse(kx + 0.09, ky, 0.022, 0.035, 0, 0, TAU); g.fill(); }
        g.fillStyle = "#ff9d86"; g.beginPath(); g.arc(kx + 0.05, ky - 0.065, 0.035, 0, TAU); g.fill();
        g.lineWidth = 0.022; g.strokeStyle = "#a8382e"; g.beginPath(); g.arc(kx + 0.1, ky - 0.06, 0.04, -2.4, -0.5); g.stroke();
      }
      // Der vordere Arm.
      const hx = sx + 0.02 + 0.34 * arm + (steh ? 0.02 : 0.05), hyy = sy - 0.36 + (luft ? 0.42 : 0.2 * Math.abs(arm));
      gelenk(sx + 0.02, sy - 0.02, hx, hyy, 0.26, 0.25, -1);
      glied(sx + 0.02, sy - 0.02, kn.x, kn.y, hx, hyy, 0.115, F.arm);
      g.beginPath(); g.arc(hx, hyy, 0.055, 0, TAU); voll(F.hand);
    }
    g.restore();
  }

  // ---------------------------------------------------------------------------
  // Die beiden Welten und die Welle dazwischen
  // ---------------------------------------------------------------------------
  // Wie weit die Welle ist (m, von der Hirtin aus) – und wann sie einen Ort
  // erreicht: Dort wachsen die Dinge aus dem Boden.
  const weiteBis = () => Math.hypot(Math.max(view.links, view.pw / view.m - view.links), Math.max(view.boden, view.ph - view.boden) / view.m) + 1;
  function wellenWeite(W) {
    if (!W) return Infinity;
    const u = (state.zeit - W.t0) / WELLE;
    if (u >= 1) return Infinity;
    return weiteBis() * (0.035 + 0.965 * u * (0.55 + 0.45 * u));
  }
  // 0 … 1 (mit kleinem Überschwung): wie weit ein Ding bei x schon gewachsen ist.
  function gewachsen(x) {
    const W = state.welle;
    if (!W) return 1;
    const R = weiteBis(), d = Math.min(1, Math.abs(x - state.bildX) / R);
    // Umkehrung von wellenWeite: 0.45u² + 0.55u = d
    const u = (-0.55 + Math.sqrt(0.3025 + 1.8 * d)) / 0.9;
    const t = (state.zeit - W.t0 - u * WELLE * 0.9) / 0.17;
    if (t <= 0) return 0.02;
    if (t >= 1) { return 1; }
    const q = t - 1;
    return 1 + 2.2 * q * q * q + 1.2 * q * q;
  }

  function zeichneWelt(jahr, waechst) {
    const S = state.S, m = view.m;
    g.drawImage(himmelHolen(jahr).c, 0, 0);
    // Hügel und Wiesen, jede Kachel an ihrer Parallaxe.
    const vert = clamp(state.camY - state.camLang, -3, 3) * m;
    for (let e = 0; e < 2; e += 1) {
      const F = e ? NAH : FERN, art = e ? "nah" : "fern";
      const w = Math.round(F.b * F.u * m);
      const off = Math.round(state.camX * F.p * m);
      const i0 = Math.floor(off / w), i1 = Math.floor((off + view.pw) / w);
      const y = view.boden + Math.round(vert * (e ? 0.3 : 0.12)) - Math.round((F.hoch * F.u + F.auf) * m);
      for (let i = i0; i <= i1; i += 1) g.drawImage(kachelHolen(art, i, jahr), i * w - off, y);
    }
    // Der Weg.
    const w = Math.round(KACH * m);
    const i0 = Math.floor(camPx / w), i1 = Math.floor((camPx + view.pw) / w);
    for (let i = i0; i <= i1; i += 1) { const k = wegHolen(i, jahr); g.drawImage(k.c, i * w - camPx, view.boden + camPy - k.oy); }
    dinge(jahr, waechst);
    void S;
  }

  // Was auf dem Weg steht: gewachsen, wenn die Welle es erreicht.
  function dinge(jahr, waechst) {
    const S = state.S, L = S.W.z, t = state.zeit;
    const xa = camPx / view.m - 2.5, xb = (camPx + view.pw) / view.m + 2.5;
    for (let i = Math.max(0, S.z0 - 6); i < L.length && L[i].x0 < xb; i += 1) {
      const z = L[i];
      if (z.x1 < xa) continue;
      const b = z.b, W = z.x1 - z.x0;
      if (jahr) {
        if (z.art === "waechte" || z.art === "lift") stelle(waechteBild(z), z.x0, b, waechst ? gewachsen(z.x0 + W / 2) : 1);
        else if (z.art === "ski") {
          const n = Math.max(1, Math.round((W - 0.5) / 0.92));
          for (let k = 0; k < n; k += 1) { const x = z.x0 + 0.62 + (W - 1.24) * (n > 1 ? k / (n - 1) : 0.5); stelle(kind((k + z.bild) % 4, Math.sin(t * 5 + k * 1.9) > 0 ? 1 : 0), x, b + K.SCHNEE - 0.04, waechst ? gewachsen(x) : 1); }
        } else if (z.art === "vorhang") stelle(eisvorhang(), z.m, b, waechst ? gewachsen(z.m) : 1);
        else if (z.art === "baer") { const x = S.baerNr === z.nr ? S.baerX : z.m; stelle(baer(Math.sin(t * 1.6) > 0 ? 1 : 0, true), x, b + K.SCHNEE); zzz(x - 0.5, b + K.SCHNEE + 0.75, t); }
      } else {
        if (z.art === "kuehe") {
          const n = Math.max(1, Math.round((W - 0.6) / 2.05));
          for (let k = 0; k < n; k += 1) { const x = z.x0 + 1.4 + (W - 2.6) * (n > 1 ? k / (n - 1) : 0.5); stelle(kuh((k + z.bild) % 2, Math.floor(t * 2.6 + k * 1.7) & 3), x, b, waechst ? gewachsen(x) : 1); }
        } else if (z.art === "fuder") stelle(triste(), (z.x0 + z.x1) / 2, b, waechst ? gewachsen((z.x0 + z.x1) / 2) : 1);
        else if (z.art === "baer") { const x = S.baerNr === z.nr ? S.baerX : z.m; stelle(baer(Math.floor(t * 6) & 3, false), x, b, waechst ? gewachsen(x) : 1); }
        else if (z.art === "vorhang") wasserfall(z.m, b, t);
      }
      if (z.art === "front") { stelle(frontBild(z.will), z.x0, b + (jahr ? K.SCHNEE : 0)); stelle(frontTafel(z.will), z.x0, b + (jahr ? 0.7 : 0)); }
    }
    // Edelweiss und Kristalle.
    const D = S.W.ding;
    for (let i = Math.max(0, S.d0 - 4); i < D.length && D[i].x < xb; i += 1) {
      const d = D[i];
      if (d.art !== jahr || d.x < xa || S.weg.has(i)) continue;
      stelle(lohnBild(d.art), d.x, d.y + (d.art ? 0 : 0.36) + 0.06 * Math.sin(t * 4 + d.x), waechst ? Math.min(1, gewachsen(d.x)) : 1);
    }
  }

  function zzz(x, y, t) {
    const m = view.m;
    g.fillStyle = "#ffffff";
    for (let i = 0; i < 3; i += 1) {
      const k = (t * 0.55 + i / 3) % 1;
      g.globalAlpha = Math.sin(k * Math.PI);
      g.font = `800 ${Math.round((0.26 + k * 0.22) * m)}px system-ui, sans-serif`;
      g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText("Z", X(x - k * 0.55), Y(y + k * 0.95));
    }
    g.globalAlpha = 1;
  }

  function wasserfall(x, b, t) {
    const m = view.m, px = X(x), y0 = Y(b + 4.78), y1 = Y(b);
    if (px < -m || px > view.pw + m) return;
    const w = 0.62 * m, h = y1 - y0;
    g.fillStyle = "rgba(120,225,240,0.62)";
    g.fillRect(px - w / 2, y0, w, h);
    g.fillStyle = "rgba(255,255,255,0.85)";
    for (let i = 0; i < 6; i += 1) {
      const k = (t * (1.5 + (i % 3) * 0.23) + i * 0.37) % 1, l = h * 0.24;
      const a = Math.max(y0, y0 + k * (h + l) - l), e = Math.min(y1, y0 + k * (h + l));
      if (e > a) g.fillRect(px - w / 2 + (0.08 + i * 0.155) * w, a, Math.max(1, 0.055 * m), e - a);
    }
    for (let i = 0; i < 5; i += 1) {
      const k = (t * 1.7 + i * 0.21) % 1;
      g.globalAlpha = 0.8 * (1 - k);
      g.beginPath(); g.arc(px + (i - 2) * 0.2 * m, y1 - k * 0.3 * m, (0.08 + k * 0.15) * m, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
  }

  // Der Rand der Welle: im Winter kantig wie ein Eisstern, im Sommer rund
  // wie eine Blüte.
  function wellenForm(cx, cy, r, jahr) {
    g.beginPath();
    if (jahr) {
      const n = 24;
      for (let i = 0; i <= n * 2; i += 1) {
        const a = (i / n / 2) * TAU + 0.2, q = i % 2 ? r * 0.91 : r * (i % 4 ? 1 : 1.07);
        if (i) g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); else g.moveTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q);
      }
    } else {
      const n = 14;
      g.moveTo(cx + Math.cos(0) * r * 0.95, cy);
      for (let i = 0; i < n; i += 1) {
        const a = ((i + 0.5) / n) * TAU, e = ((i + 1) / n) * TAU;
        g.quadraticCurveTo(cx + Math.cos(a) * r * 1.16, cy + Math.sin(a) * r * 1.16, cx + Math.cos(e) * r * 0.95, cy + Math.sin(e) * r * 0.95);
      }
    }
    g.closePath();
  }

  function wellenRand(cx, cy, r, jahr, u) {
    wellenForm(cx, cy, r, jahr);
    g.globalAlpha = 0.95 - 0.5 * u;
    g.lineJoin = "round";
    g.lineWidth = (0.34 + 0.5 * u) * view.m;
    g.strokeStyle = jahr ? "#a5ecff" : "#ffe27a";
    g.stroke();
    g.lineWidth = (0.13 + 0.15 * u) * view.m;
    g.strokeStyle = "#ffffff";
    g.stroke();
    g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------------
  // Teilchen, Zahlen, Zeichen
  // ---------------------------------------------------------------------------
  function zeichneTeile() {
    const m = view.m;
    for (const t of TEILE) {
      if (t.leben <= 0) continue;
      const k = t.leben / t.max;
      const px = X(t.x), py = Y(t.y);
      if (px < -20 || px > view.pw + 20 || py < -20 || py > view.ph + 20) continue;
      g.globalAlpha = k > 0.5 ? 1 : k * 2;
      g.fillStyle = t.farbe;
      if (t.art === "schnee" || t.art === "tropfen" || t.art === "blase") {
        const r = t.r * m * (t.art === "schnee" ? 0.6 + (1 - k) * 0.8 : 1);
        g.beginPath(); g.arc(px, py, r, 0, TAU); g.fill();
      } else {
        const c = Math.cos(t.w), s = Math.sin(t.w), a = t.r * m * 1.5, b = t.r * m * (t.art === "bluete" ? 0.7 : t.art === "stern" ? 0.45 : 0.3);
        g.beginPath();
        g.moveTo(px + c * a, py + s * a); g.lineTo(px - s * b, py + c * b); g.lineTo(px - c * a, py - s * a); g.lineTo(px + s * b, py - c * b);
        g.closePath(); g.fill();
        if (t.art !== "bluete") {
          g.beginPath();
          g.moveTo(px - s * a, py + c * a); g.lineTo(px + c * b, py + s * b); g.lineTo(px + s * a, py - c * a); g.lineTo(px - c * b, py - s * b);
          g.closePath(); g.fill();
        }
      }
    }
    g.globalAlpha = 1;
  }

  const SCHRIFT = "system-ui, -apple-system, \"Segoe UI\", sans-serif";
  function zeichneZahlen() {
    if (!state.zahlen.length) return;
    const m = view.m;
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    g.font = `900 ${Math.round(0.5 * m)}px ${SCHRIFT}`;
    for (const z of state.zahlen) {
      const k = (state.zeit - z.t0) / 0.9;
      if (k >= 1) continue;
      const px = X(z.x) , py = Y(z.y + 0.5 + 0.9 * (1 - (1 - k) * (1 - k)));
      g.globalAlpha = clamp((1 - k) * 3, 0, 1);
      g.lineWidth = 0.13 * m; g.strokeStyle = z.was ? "#123a86" : "#7a3a12";
      g.strokeText("+10", px, py);
      g.fillStyle = z.was ? "#d6f8ff" : "#fff2b0";
      g.fillText("+10", px, py);
    }
    g.globalAlpha = 1;
  }

  // Für Neue: Über den ersten Tipps steht, was als Nächstes gut ist.
  function markeBild(will) {
    return sprite(`marke${will}`, -0.75, -1.25, 0.75, 0.75, (c) => {
      poly(c, [-0.24, -0.5, 0.24, -0.5, 0, -1.12], "#ffffff");
      kreis(c, 0, 0, 0.66, "#ffffff");
      kreis(c, 0, 0, 0.56, will ? "#1d4fc0" : "#ff8a1f");
      if (will) kristallForm(c, 0, 0, 0.38, "#ffffff", 0.08);
      else { c.beginPath(); for (let i = 0; i < 8; i += 1) { const a = i / 8 * TAU; c.moveTo(Math.cos(a) * 0.29, Math.sin(a) * 0.29); c.lineTo(Math.cos(a) * 0.43, Math.sin(a) * 0.43); } c.lineWidth = 0.09; c.strokeStyle = "#fff3b8"; c.stroke(); kreis(c, 0, 0, 0.21, "#fff3b8"); }
    });
  }
  function zeichneMarken() {
    if (!state.neuling || state.autopilot || state.phase === "zuschauen" || state.endet) return;
    const S = state.S, T = S.W.taps;
    for (let i = 0; i < 5 && i < T.length; i += 1) {
      const t = T[i], will = i % 2 ? 0 : 1;
      if (t.x < S.x - 1.5 || t.x > S.x + 20) continue;
      if (S.x > t.x && S.jahr === will) continue;
      const nah = clamp(1 - Math.abs(t.x - S.x) / 3, 0, 1);
      stelle(markeBild(will), t.x, kern.boden(S.W, t.x) + 3.75 + 0.1 * Math.sin(state.zeit * 6) - nah * 0.3);
    }
  }

  function zeichneAnsage() {
    const A = state.ansage;
    if (!A || state.phase === "bereit") return;
    const t = state.zeit - A.t0;
    if (t > 2.6) { state.ansage = null; return; }
    const k = clamp(t / 0.16, 0, 1) * clamp((2.6 - t) / 0.4, 0, 1);
    const d = view.dpr;
    let gr = Math.round(clamp(view.cssW / 25, 14, 22) * d);
    g.font = `800 ${gr}px ${SCHRIFT}`;
    let w = g.measureText(A.text).width;
    if (w > view.pw - gr * 3) { gr = Math.floor(gr * (view.pw - gr * 3) / w); g.font = `800 ${gr}px ${SCHRIFT}`; w = g.measureText(A.text).width; }
    g.textAlign = "center";
    g.textBaseline = "middle";
    const cx = view.pw / 2, cy = view.frei * d + gr * 1.9;
    g.globalAlpha = k;
    g.fillStyle = "rgba(18,14,48,0.78)";
    g.beginPath();
    g.roundRect(cx - w / 2 - gr * 0.9, cy - gr, w + gr * 1.8, gr * 2, gr);
    g.fill();
    g.fillStyle = "#ffffff";
    g.fillText(A.text, cx, cy + d);
    g.globalAlpha = 1;
  }

  const POSE = { fest: true, gleitet: false, steht: false, schritt: 0, lehne: 0, stauch: 0, vy: 0, w: 0 };
  const POSE_G = { fest: true, gleitet: false, steht: false, schritt: 0, lehne: 0.18, stauch: 0, vy: 0, w: 0 };
  function zeichneGeister() {
    if (!gegner || state.phase === "bereit") return;
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    if (!orte.length) return;
    const S = state.S;
    orte.forEach((o) => {
      if (o.ziel) return;
      const x = o.a / 10, y = kern.boden(S.W, Math.min(x, S.W.px)) + o.b / 100;
      POSE_G.schritt = x * 0.42;
      const c = Math.round(o.c) || 0;
      g.globalAlpha = 0.42 * (o.blass ?? 1);
      nurFarbe = o.farbe || "#d9c7ff";
      randFarbe = "rgba(255,255,255,0.25)";
      zeichneHirtin(x, y, c & 1, POSE_G);
      nurFarbe = null;
      randFarbe = "#fff6e0";
      g.globalAlpha = 1;
    });
    const dpr = view.dpr;
    g.save();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    window.LernappGeist.namen(g, orte.map((o) => {
      const x = o.a / 10, d = Math.round(x - S.x);
      return { ...o, sx: X(x) / dpr, sy: Y(kern.boden(S.W, Math.min(x, S.W.px)) + o.b / 100 + 2.15) / dpr, weit: d ? `${d > 0 ? "+" : ""}${d} m` : "" };
    }), { breit: view.cssW, hoch: view.cssH });
    g.restore();
  }

  // ---------------------------------------------------------------------------
  // Ein Bild
  // ---------------------------------------------------------------------------
  function zeichnen() {
    if (!g || !state.S || !view.pw) return;
    vorratFuellen();
    const S = state.S;
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    const a = laeuft ? clamp(state.rest / K.TAKT_MS, 0, 1) : 1;
    const x = laeuft ? lerp(state.vor.x, S.x, a) : S.x;
    const y = laeuft ? lerp(state.vor.y, S.y, a) : S.y;
    state.bildX = x;
    let wackX = 0, wackY = 0;
    if (state.stoss > 0 && !ruhig()) { wackX = Math.sin(state.zeit * 91) * state.stoss * 0.1; wackY = Math.cos(state.zeit * 77) * state.stoss * 0.08; }
    state.camX = x - view.links + wackX;
    camPx = Math.round(state.camX * view.m);
    camPy = Math.round((state.camY + wackY) * view.m);

    const W = state.welle;
    const R = wellenWeite(W);
    if (W && R !== Infinity) {
      const alt = wellenWeite(W.alt);
      if (alt !== Infinity) {
        zeichneWelt(W.alt.von, false);
        g.save();
        wellenForm(X(x), Y(y + 0.8), alt * view.m, W.von);
        g.clip();
        zeichneWelt(W.von, false);
        g.restore();
        wellenRand(X(x), Y(y + 0.8), alt * view.m, W.von, 1);
      } else {
        // Die alte Welt nur noch dort, wo die Welle nicht schon war: Reicht
        // sie links über die ganze Höhe, bleibt rechts ein Streifen.
        const ri = R * view.m * 0.9, dy = Math.max(Y(y + 0.8), view.ph - Y(y + 0.8));
        const ab = ri > dy ? Math.floor(X(x) + Math.sqrt(ri * ri - dy * dy)) - 4 : 0;
        const li = ab > 0 && X(x) - Math.sqrt(ri * ri - dy * dy) < 0;
        if (li && ab < view.pw) { g.save(); g.beginPath(); g.rect(ab, 0, view.pw - ab, view.ph); g.clip(); zeichneWelt(W.von, false); g.restore(); } else if (!li) zeichneWelt(W.von, false);
      }
      const cx = X(x), cy = Y(y + 0.8), r = R * view.m;
      g.save();
      wellenForm(cx, cy, r, W.nach);
      g.clip();
      zeichneWelt(W.nach, true);
      g.restore();
      wellenRand(cx, cy, r, W.nach, (state.zeit - W.t0) / WELLE);
    } else {
      const wachsend = W && state.zeit - W.t0 < WELLE + 0.25;
      if (W && !wachsend) state.welle = null;
      zeichneWelt(state.bildJahr, Boolean(wachsend));
    }

    zeichneMarken();
    zeichneGeister();

    // Die Hirtin mit ihrem Schatten.
    const V = state.verlust;
    if (V) {
      POSE.fest = !V.nass && !V.loch && V.ruht; POSE.steht = false; POSE.gleitet = false; POSE.vy = V.vy; POSE.w = V.w || 0.001; POSE.lehne = 0.1; POSE.stauch = 0; POSE.schritt = state.schritt;
      zeichneHirtin(V.x, V.y - (V.ruht || (V.w === 1.45) ? 0.5 : 0), S.jahr, POSE);
    } else {
      const z = kern.dingBei(S.W, x, Math.max(0, S.z0 - 1));
      const gr = kern.grund(S.W, x, S.jahr, S.P, z, y);
      const h = y - gr;
      if (gr > -500 && h < 6) {
        g.globalAlpha = clamp(0.34 - h * 0.05, 0.08, 0.34);
        g.fillStyle = S.jahr ? "#1d3a86" : "#1c3a12";
        g.beginPath(); g.ellipse(X(x), Y(gr) , (0.42 - h * 0.03) * view.m, 0.085 * view.m, 0, 0, TAU); g.fill();
        g.globalAlpha = 1;
      }
      POSE.fest = S.fest || S.hebt; POSE.steht = state.phase === "bereit"; POSE.gleitet = S.eis && S.fest && laeuft; POSE.vy = S.vy; POSE.w = 0;
      POSE.lehne = state.lehne; POSE.stauch = state.stauch; POSE.schritt = state.schritt;
      zeichneHirtin(x, y, S.jahr, POSE);
    }
    zeichneTeile();
    zeichneWetter();
    zeichneZahlen();
    zeichneAnsage();
  }
