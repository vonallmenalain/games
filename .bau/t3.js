
  // ---------------------------------------------------------------------------
  // Figuren und Dinge – je Bild gezeichnet, in Metern
  // ---------------------------------------------------------------------------
  // welt: die Leinwand in Metern (y nach oben), pixel: in Bildpunkten.
  let wackelX = 0, wackelY = 0;
  function welt() { const m = V.mc * view.dpr; g.setTransform(m, 0, 0, -m, V.ox * view.dpr + wackelX, V.oy * view.dpr + wackelY); }
  function pixel() { g.setTransform(1, 0, 0, 1, 0, 0); }

  // Ein Glied aus zwei gleich langen Stücken von (ax, ay) nach (bx, by); knick:
  // auf welche Seite das Gelenk ausweicht.
  function glied(farbe, b, ax, ay, bx, by, l, knick) {
    const dx = bx - ax, dy = by - ay, d = Math.min(Math.hypot(dx, dy), 2 * l - 1e-3) || 1e-3;
    const h = Math.sqrt(Math.max(0, l * l - d * d / 4)) * knick, e = Math.hypot(dx, dy) || 1;
    const mx = ax + dx / e * d / 2 - dy / e * h, my = ay + dy / e * d / 2 + dx / e * h;
    g.strokeStyle = farbe; g.lineWidth = b; g.lineCap = "round"; g.lineJoin = "round";
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(mx, my); g.lineTo(bx, by); g.stroke();
  }

  const HEMD = "#f6e6c2", HAUT = "#e9ab7c", HAAR = "#5b3520", HOLZ = "#96602c", LEDER = "#5a3820", BLAU = "#2c5a72", GELB = "#f0b030", STAHL = "#a9b8c2";

  // Die Armbrust: von oben gesehen, Drehpunkt (0, 0), sie zeigt nach +x.
  // s: wie weit gespannt (0 … 1); da: liegt ein Bolzen darauf (0 … 1)?
  function armbrust(s, da, voll) {
    fl(g, DK(HOLZ), [-0.66, -0.14, -0.66, 0.02, -0.2, 0.0, 1.08, 0.0, 1.08, -0.075, -0.1, -0.12, -0.3, -0.2, -0.38, -0.12]);
    fl(g, HL(HOLZ), [-0.66, 0.02, -0.66, 0.11, -0.2, 0.09, 1.08, 0.065, 1.08, 0.0, -0.2, 0.0]);
    const tx = 0.76 - 0.3 * s, ty = 0.84 - 0.1 * s, nx = lerp(0.66, 0.08, s);
    // Die Sehne, dann der Bogen aus Stahl.
    g.strokeStyle = HL("#fff6dd"); g.lineWidth = 0.03; g.lineJoin = "round";
    g.beginPath(); g.moveTo(tx, ty); g.lineTo(nx, 0.02); g.lineTo(tx, -ty); g.stroke();
    g.lineCap = "round";
    g.strokeStyle = DK("#2a3947"); g.lineWidth = 0.15;
    g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(1.06 + 0.04 * s, ty * 0.62, 1.0, 0); g.quadraticCurveTo(1.06 + 0.04 * s, -ty * 0.62, tx, -ty); g.stroke();
    g.strokeStyle = HL(STAHL); g.lineWidth = 0.055;
    g.beginPath(); g.moveTo(tx + 0.01, ty); g.quadraticCurveTo(1.08 + 0.04 * s, ty * 0.62, 1.02, 0.04); g.stroke();
    fl(g, HL(GELB), [0.9, -0.09, 0.9, 0.1, 1.0, 0.1, 1.0, -0.09]);
    if (da > 0) {
      const b = nx + 0.5 * (1 - da);
      g.globalAlpha = da;
      bolzenForm(b + 1.0, 0.03, 0);
      g.globalAlpha = 1;
    }
    if (voll) rund(g, HL("#fff3c4"), nx, 0.02, 0.06);
  }
  // Ein Bolzen mit der Spitze bei (x, y).
  function bolzenForm(x, y, w) {
    g.save(); g.translate(x, y); if (w) g.rotate(w);
    strich(g, TINTE, 0.13, [-0.98, 0, -0.16, 0], "butt"); strich(g, "#fff3d2", 0.075, [-0.96, 0, -0.16, 0], "butt");
    fl(g, TINTE, [-0.24, -0.13, 0.04, 0, -0.24, 0.13]);
    fl(g, TINTE, [-1.06, 0.15, -0.76, 0.02, -0.76, -0.02, -1.06, -0.15, -0.98, 0]); fl(g, GOLD, [-1.02, 0.11, -0.8, 0.0, -1.02, -0.11, -0.95, 0]);
    g.restore();
  }

  // Tell, auf einem Knie. b: wohin er schaut (-1 … 1), w: wohin die Armbrust zeigt.
  function tell(w, b, s, da, voll, rueck) {
    const c = Math.cos(w), si = Math.sin(w), bb = Math.abs(b) < 0.18 ? (b < 0 ? -0.18 : 0.18) : b;
    const hoch = clamp(si, 0, 1);
    const atem = Math.sin(state.zeit * 2.1) * 0.012;
    g.save(); g.scale(bb, 1);
    // Schatten, Beine, Schuhe.
    g.globalAlpha = 0.32; rund(g, TINTE, -0.1, 0.03, 1.15, 0.13); g.globalAlpha = 1;
    strich(g, DK(BLAU), 0.36, [-0.18, 0.95, -0.12, 0.24, -0.78, 0.2]); strich(g, DK(LEDER), 0.24, [-0.72, 0.2, -1.02, 0.14, -1.06, 0.34]);
    strich(g, HL(BLAU), 0.38, [0.12, 0.92, 0.66, 0.94, 0.62, 0.36]); strich(g, HL(HEMD), 0.29, [0.63, 0.5, 0.62, 0.26]);
    fl(g, DK(LEDER), [0.44, 0.0, 0.44, 0.24, 0.8, 0.24, 1.04, 0.1, 1.04, 0.0]);
    // Der hintere Arm liegt unter dem Leib.
    g.restore();
    const ruX = -c * 0.14 * rueck, ruY = -si * 0.14 * rueck;
    const vx = c * 0.6 + ruX + si * 0.05, vy = K.AY + si * 0.6 + ruY - c * 0.05;
    const hx = -c * 0.22 + ruX + si * 0.1 * Math.sign(b || 1), hy = K.AY - si * 0.22 + ruY - 0.12;
    glied(DK(HEMD), 0.27, -0.32 * bb, 1.66 + atem, vx, vy, 0.62, b < 0 ? 0.9 : -0.9); rund(g, DK(HAUT), vx, vy, 0.12);
    g.save(); g.scale(bb, 1);
    // Das Hirtenhemd: Schoss, Gurt, Rücken im Licht, Brust im Schatten.
    fl(g, HL(HEMD), [-0.5, 0.66, -0.44, 1.14, 0.4, 1.14, 0.62, 0.8, 0.3, 0.62, -0.1, 0.72]);
    fl(g, DK(HEMD), [0.06, 0.7, 0.08, 1.14, 0.4, 1.14, 0.62, 0.8, 0.3, 0.62]);
    fl(g, HL(HEMD), [-0.44, 1.1, -0.56, 1.5 + atem, -0.4, 1.9 + atem, 0.12, 2.0 + atem, 0.4, 1.82 + atem, 0.43, 1.42, 0.38, 1.1]);
    fl(g, DK(HEMD), [0.12, 1.1, 0.2, 1.5, 0.1, 1.98 + atem, 0.4, 1.82 + atem, 0.43, 1.42, 0.38, 1.1]);
    fl(g, HL(LEDER), [-0.46, 1.04, -0.46, 1.17, 0.4, 1.17, 0.4, 1.04]); fl(g, HL(GELB), [0.12, 1.02, 0.12, 1.19, 0.27, 1.19, 0.27, 1.02]);
    // Der Köcher auf dem Rücken.
    fl(g, HL(LEDER), [-0.82, 1.2, -0.58, 1.95, -0.36, 1.88, -0.58, 1.13]); fl(g, HL(GELB), [-0.62, 1.82, -0.58, 1.95, -0.36, 1.88, -0.4, 1.75]);
    for (let i = 0; i < 3; i += 1) strich(g, i === 1 ? HL("#fff6dd") : HL(GELB), 0.06, [-0.54 + i * 0.07, 1.93 - i * 0.02, -0.49 + i * 0.08, 2.14 - i * 0.03]);
    // Die Kapuze, der Kopf – er folgt der Armbrust.
    g.save(); g.translate(-0.12 - 0.12 * hoch, 2.2 + atem); g.rotate((si >= 0 ? hoch : si) * 0.62);
    fl(g, DK(HEMD), [-0.42, -0.3, -0.36, 0.05, -0.1, 0.16, 0.24, -0.02, 0.34, -0.3]);
    rund(g, HL(HAUT), 0.02, 0.2, 0.27, 0.29);
    fl(g, HL(HAUT), [0.24, 0.26, 0.36, 0.12, 0.24, 0.08]);
    fl(g, HL(HAAR), [-0.02, 0.1, 0.1, 0.06, 0.29, 0.05, 0.31, -0.08, 0.2, -0.26, 0.02, -0.24, -0.16, -0.04, -0.2, 0.2, -0.08, 0.24]);
    fl(g, DK(HAAR), [-0.29, 0.02, -0.33, 0.36, -0.14, 0.53, 0.14, 0.53, 0.29, 0.38, 0.1, 0.36, -0.04, 0.26, -0.12, 0.06]);
    strich(g, TINTE, 0.04, [0.12, 0.24, 0.2, 0.24]);
    // Der Hut mit der Feder.
    fl(g, DK("#3c6b4a"), [-0.44, 0.4, 0.46, 0.34, 0.48, 0.43, 0.22, 0.47, 0.1, 0.76, -0.2, 0.76, -0.27, 0.5, -0.44, 0.49]);
    fl(g, HL("#4f8a5c"), [-0.44, 0.44, -0.27, 0.48, -0.2, 0.76, -0.02, 0.76, -0.06, 0.47, 0.0, 0.41]);
    strich(g, HL(GOLD), 0.07, [-0.2, 0.5, -0.42, 0.78, -0.72, 0.86]);
    g.restore(); g.restore();
    // Die Armbrust und der vordere Arm.
    g.save(); g.translate(ruX, K.AY + ruY); g.rotate(w); armbrust(s, da, voll); g.restore();
    glied(HL(HEMD), 0.29, 0.16 * bb, 1.66 + atem, hx, hy, 0.44, b < 0 ? 1 : -1); rund(g, HL(HAUT), hx, hy, 0.125);
  }

  // Eine Figur, die wirft: Füsse bei (cx, fy), b: wohin sie schaut. hand: wo
  // ihre Hand gerade ist (Welt). art: walter, hedwig, knecht.
  function werfer(art, cx, fy, b, hx, hy, apfelDa, freut) {
    const wipp = Math.abs(Math.sin(state.zeit * 9)) * 0.16 * freut + Math.sin(state.zeit * 2.3 + cx) * 0.012;
    const gr = art === "knecht" ? 1.22 : 1;
    g.globalAlpha = 0.3; rund(g, TINTE, cx, fy + 0.02, 0.6, 0.08); g.globalAlpha = 1;
    g.save(); g.translate(cx, fy + wipp); g.scale(b * gr, gr);
    const lx = (hx - cx) * b / gr, ly = (hy - fy - wipp) / gr;
    if (art === "hedwig") {
      // Zopf, Rock, Schürze, Mieder.
      fl(g, DK(HAAR), [-0.18, 1.86, -0.44, 1.5, -0.4, 1.12, -0.28, 1.12, -0.26, 1.48, -0.06, 1.7]);
      fl(g, HL(BLAU), [-0.22, 1.02, -0.58, 0.0, 0.52, 0.0, 0.26, 1.02]); fl(g, DK(BLAU), [0.12, 1.02, 0.2, 0.0, 0.52, 0.0, 0.26, 1.02]);
      fl(g, HL(HEMD), [-0.06, 1.0, -0.12, 0.16, 0.34, 0.16, 0.22, 1.0]);
      fl(g, HL(GELB), [-0.24, 0.98, -0.3, 1.46, 0.3, 1.46, 0.26, 0.98]); fl(g, DK(GELB), [0.08, 0.98, 0.1, 1.46, 0.3, 1.46, 0.26, 0.98]);
      fl(g, HL(HEMD), [-0.3, 1.38, -0.2, 1.54, 0.2, 1.54, 0.3, 1.38, 0.0, 1.26]);
    } else if (art === "knecht") {
      strich(g, DK("#4b4560"), 0.25, [-0.14, 0.85, -0.2, 0.1]); strich(g, HL("#4b4560"), 0.25, [0.14, 0.85, 0.22, 0.1]); strich(g, DK(LEDER), 0.2, [0.2, 0.07, 0.4, 0.06]); strich(g, DK(LEDER), 0.2, [-0.2, 0.07, -0.02, 0.06]);
      fl(g, HL("#6a5f8a"), [-0.36, 0.7, -0.3, 1.0, 0.3, 1.0, 0.36, 0.7]);
      fl(g, HL(STAHL), [-0.3, 0.96, -0.36, 1.46, -0.16, 1.58, 0.2, 1.58, 0.36, 1.46, 0.3, 0.96]); fl(g, DK(STAHL), [0.06, 0.96, 0.08, 1.58, 0.2, 1.58, 0.36, 1.46, 0.3, 0.96]);
    } else {
      strich(g, DK(LEDER), 0.2, [-0.12, 0.8, -0.16, 0.1]); strich(g, HL(LEDER), 0.2, [0.12, 0.8, 0.16, 0.1]); strich(g, DK(HAAR), 0.15, [-0.16, 0.06, 0.02, 0.06]); strich(g, DK(HAAR), 0.15, [0.16, 0.06, 0.36, 0.06]);
      fl(g, HL(HEMD), [-0.3, 0.72, -0.28, 1.42, -0.14, 1.52, 0.16, 1.52, 0.28, 1.42, 0.32, 0.72]); fl(g, DK(HEMD), [0.06, 0.72, 0.06, 1.52, 0.16, 1.52, 0.28, 1.42, 0.32, 0.72]);
      fl(g, HL("#4f8a5c"), [-0.29, 0.9, -0.28, 1.42, -0.12, 1.5, -0.12, 0.9]); fl(g, DK("#4f8a5c"), [0.12, 0.9, 0.12, 1.5, 0.28, 1.42, 0.3, 0.9]); fl(g, HL(LEDER), [-0.3, 0.84, -0.3, 0.95, 0.31, 0.95, 0.31, 0.84]);
    }
    // Der ruhige Arm.
    const armF = art === "knecht" ? "#6a5f8a" : HEMD, dick = art === "knecht" ? 0.21 : 0.17;
    if (art === "knecht") {
      glied(DK(armF), dick, -0.26, 1.42, -0.5, 1.02, 0.34, -1);
      strich(g, DK(HOLZ), 0.07, [-0.54, 0.0, -0.5, 2.35]); fl(g, HL(STAHL), [-0.5, 2.8, -0.58, 2.3, -0.86, 2.22, -0.84, 1.94, -0.5, 2.02, -0.42, 2.3]);
    } else glied(DK(armF), dick, -0.22, 1.38, freut > 0.2 ? -0.5 : -0.34, freut > 0.2 ? 1.95 : 0.92, 0.36, freut > 0.2 ? 1 : -1);
    // Der Kopf.
    rund(g, HL(HAUT), 0.03, 1.74, 0.21, 0.235); fl(g, HL(HAUT), [0.2, 1.78, 0.3, 1.68, 0.2, 1.65]); strich(g, TINTE, 0.03, [0.11, 1.78, 0.17, 1.78]);
    if (art === "hedwig") fl(g, HL(HAAR), [-0.2, 1.62, -0.24, 1.88, -0.06, 2.02, 0.16, 1.98, 0.22, 1.86, 0.02, 1.88, -0.06, 1.72]);
    else if (art === "knecht") { fl(g, HL(STAHL), [-0.42, 1.82, 0.44, 1.78, 0.24, 1.94, 0.1, 2.16, -0.12, 2.16, -0.24, 1.94]); fl(g, DK(STAHL), [0.04, 1.8, 0.44, 1.78, 0.24, 1.94, 0.1, 2.16, 0.02, 2.16]); fl(g, HL(HAAR), [-0.14, 1.6, 0.2, 1.62, 0.16, 1.48, 0.0, 1.46]); }
    else { fl(g, HL("#d99b3d"), [-0.19, 1.66, -0.24, 1.9, -0.06, 2.05, 0.18, 2.0, 0.25, 1.86, 0.04, 1.88, -0.08, 1.74]); }
    glied(HL(armF), dick, 0.2, 1.4, lx, ly, Math.max(0.4, Math.hypot(lx - 0.2, ly - 1.4) / 2 + 0.01), 1); rund(g, HL(HAUT), lx, ly, 0.085);
    g.restore();
    if (apfelDa) { if (apfelDa === "apfel") { g.save(); g.translate(hx, hy + 0.16); g.scale(0.42, 0.42); apfelForm(1, 0); g.restore(); } else rund(g, TINTE, hx, hy + 0.2, 0.26); }
  }

  // Ein Apfel (Halbmesser r) um (0, 0): helle Kontur, Rot, Schattenseite, Glanz, Stiel und Blatt.
  function apfelForm(r, w, gold = false, x = g) {
    const f = (k) => { x.beginPath(); x.moveTo(0, 0.72 * k * r); x.bezierCurveTo(0.42 * r * k, 1.12 * r * k, 1.1 * r * k, 0.86 * r * k, 1.02 * r * k, 0.05 * r); x.bezierCurveTo(0.96 * r * k, -0.66 * r * k, 0.5 * r * k, -1.12 * r * k, 0.0, -0.9 * r * k); x.bezierCurveTo(-0.5 * r * k, -1.12 * r * k, -0.96 * r * k, -0.66 * r * k, -1.02 * r * k, 0.05 * r); x.bezierCurveTo(-1.1 * r * k, 0.86 * r * k, -0.42 * r * k, 1.12 * r * k, 0, 0.72 * k * r); x.closePath(); };
    x.save();
    if (w) x.rotate(w);
    x.strokeStyle = CREME; x.lineWidth = 0.3 * r; x.lineCap = "round"; x.beginPath(); x.moveTo(0, 0.6 * r); x.quadraticCurveTo(0.04 * r, 1.0 * r, 0.24 * r, 1.3 * r); x.stroke();
    f(1.14); x.fillStyle = CREME; x.fill();
    f(1); x.fillStyle = gold ? GOLD : ROT; x.fill();
    x.save(); x.clip();
    x.fillStyle = gold ? GOLD_S : ROT_S; x.beginPath(); x.moveTo(0.5 * r, 1.2 * r); x.bezierCurveTo(0.72 * r, 0.3 * r, 0.42 * r, -0.62 * r, -0.62 * r, -0.86 * r); x.lineTo(-0.4 * r, -1.4 * r); x.lineTo(1.5 * r, -1.2 * r); x.lineTo(1.5 * r, 1.2 * r); x.closePath(); x.fill();
    x.restore();
    x.fillStyle = gold ? "#fff2b0" : ROT_L; x.beginPath(); x.ellipse(-0.52 * r, 0.34 * r, 0.16 * r, 0.34 * r, -0.5, 0, TAU); x.fill();
    x.strokeStyle = "#4a2a18"; x.lineWidth = 0.14 * r; x.beginPath(); x.moveTo(0, 0.58 * r); x.quadraticCurveTo(0.04 * r, 0.98 * r, 0.22 * r, 1.26 * r); x.stroke();
    x.fillStyle = "#2f7a55"; x.beginPath(); x.moveTo(0.06 * r, 0.86 * r); x.quadraticCurveTo(-0.3 * r, 1.42 * r, -0.86 * r, 1.22 * r); x.quadraticCurveTo(-0.5 * r, 0.78 * r, 0.06 * r, 0.86 * r); x.fill();
    x.restore();
  }

  // Die Dinge, die fliegen, als fertige Bilder – jedes in 24 Drehungen wäre
  // zu viel: Das Bild wird beim Hinlegen gedreht.
  const bilder = new Map();
  function bilderLeeren() { bilder.clear(); }
  function dingBild(art, r) {
    const s = Math.max(2, Math.round(M(r)));
    const k = `${art}|${s}`;
    let b = bilder.get(k);
    if (!b) {
      const h = Math.ceil(s * 1.75);
      const c = leinwand(h * 2, h * 2), x = c.getContext("2d");
      x.setTransform(1, 0, 0, -1, h, h);
      if (art === "apfel" || art === "gold") apfelForm(s, 0, art === "gold", x);
      else if (art === "stein") {
        const p = [-0.95, -0.2, -0.8, 0.5, -0.25, 0.95, 0.4, 0.88, 0.95, 0.35, 0.9, -0.4, 0.35, -0.95, -0.45, -0.85].map((v) => v * s);
        x.lineJoin = "round"; x.strokeStyle = TINTE; x.lineWidth = s * 0.36; weg(x, p); x.stroke();
        fl(x, "#8e98a4", p); fl(x, "#c9d0d6", [-0.95, -0.2, -0.8, 0.5, -0.25, 0.95, 0.4, 0.88, 0.0, 0.45, -0.5, 0.2].map((v) => v * s)); fl(x, "#5d6875", [0.9, -0.4, 0.35, -0.95, -0.45, -0.85, 0.1, -0.4].map((v) => v * s));
      } else {
        // Der Pechtopf: schwarz mit gelbem Rand – das einzige, was man nicht treffen darf.
        x.strokeStyle = GOLD; x.lineWidth = s * 0.34; x.beginPath(); x.ellipse(0, -0.1 * s, 0.95 * s, 0.85 * s, 0, 0, TAU); x.stroke();
        rund(x, "#0d1020", 0, -0.1 * s, 0.95 * s, 0.85 * s); x.fillStyle = "#0d1020"; x.fillRect(-0.72 * s, 0.5 * s, 1.44 * s, 0.34 * s);
        x.fillStyle = "#39405e"; x.beginPath(); x.ellipse(-0.42 * s, 0.05 * s, 0.14 * s, 0.4 * s, -0.4, 0, TAU); x.fill();
        fl(x, GOLD, [-0.62, 0.7, 0.62, 0.7, 0.62, 0.84, -0.62, 0.84].map((v) => v * s));
        fl(x, GOLD, [-0.3, -0.5, 0.3, -0.02, 0.18, 0.12, -0.42, -0.36].map((v) => v * s)); fl(x, GOLD, [0.3, -0.5, -0.3, -0.02, -0.18, 0.12, 0.42, -0.36].map((v) => v * s));
      }
      b = { c, h };
      if (bilder.size > 90) bilder.clear();
      bilder.set(k, b);
    }
    return b;
  }
  function lege(b, x, y, w = 0, k = 1) {
    const c = Math.cos(w) * k, s = Math.sin(w) * k;
    g.setTransform(c, s, -s, c, X(x) + wackelX, Y(y) + wackelY);
    g.drawImage(b.c, -b.h, -b.h);
  }

  // Eine Flamme: drei Zungen, die flackern.
  function flamme(x, y, h, saat) {
    const t = state.zeit * 9 + saat, a = Math.sin(t) * 0.16 + state.windBild * -0.05, b = Math.sin(t * 1.7 + 1) * 0.12;
    fl(g, "#ff9a2a", [x - 0.36 * h, y, x - 0.42 * h, y + 0.4 * h, x - 0.1 * h + a * h, y + (1.1 + b) * h, x + 0.1 * h, y + 0.62 * h, x + 0.3 * h + a * h, y + (0.86 - b) * h, x + 0.4 * h, y + 0.34 * h, x + 0.3 * h, y]);
    fl(g, "#ffe27a", [x - 0.2 * h, y, x - 0.22 * h, y + 0.3 * h, x + a * h * 0.6, y + (0.68 + b) * h, x + 0.2 * h, y + 0.3 * h, x + 0.17 * h, y]);
  }

  // Eine Fahne am Mast (x, y): Bei Windstille hängt sie, im Sturm steht sie.
  function fahne(x, y, l, h, staerke, saat) {
    const s = staerke < 0 ? -1 : 1, k = clamp(Math.abs(staerke), 0, 1);
    const w = -1.45 + 1.35 * Math.pow(k, 0.7);
    const n = 6, oben = [], unten = [];
    let px = x, py = y;
    for (let i = 0; i <= n; i += 1) {
      const u = i / n, wl = Math.sin(state.zeit * (4 + 7 * k) - u * 5 + saat) * (0.12 + 0.12 * k) * u;
      oben.push(px, py + wl * 0.6); unten.push(px + (1 - k) * 0.2 * s, py - h * (1 - 0.1 * u) + wl);
      px += Math.cos(w + wl) * l / n * s; py += Math.sin(w + wl) * l / n;
    }
    fl(g, HL("#ffcf33"), [...oben, ...umgekehrt(unten)]);
    const m = (i) => [(oben[i] + unten[i]) / 2, (oben[i + 1] + unten[i + 1]) / 2];
    const [ax, ay] = m(4), [bx, by] = m(8);
    fl(g, HL("#1b1b22"), [ax, ay - h * 0.26, ax - 0.04, ay + h * 0.24, (ax + bx) / 2, (ay + by) / 2 + h * 0.12, bx, by + h * 0.24, bx, by - h * 0.26, (ax + bx) / 2, (ay + by) / 2 - h * 0.36]);
  }

  // ---------------------------------------------------------------------------
  // Teilchen: Schnitze, Saft, Splitter, Funken – aus einem festen Vorrat
  // ---------------------------------------------------------------------------
  const TEILE = Array.from({ length: 120 }, () => ({ art: "", x: 0, y: 0, vx: 0, vy: 0, w: 0, dw: 0, t: 0, leben: 0, r: 0, farbe: "" }));
  let teilNr = 0;
  function teil(art, x, y, vx, vy, leben, r, farbe) {
    const p = TEILE[teilNr];
    teilNr = (teilNr + 1) % TEILE.length;
    p.art = art; p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.w = Math.random() * TAU; p.dw = (Math.random() - 0.5) * 16; p.t = 0; p.leben = leben; p.r = r; p.farbe = farbe;
  }
  const SPUREN = [], KRAENZE = [], ZAHLEN = [];
  function effekteLeeren() { TEILE.forEach((p) => { p.leben = 0; }); SPUREN.length = 0; KRAENZE.length = 0; ZAHLEN.length = 0; }
  function teileTakt(dt) {
    for (const p of TEILE) {
      if (p.t >= p.leben) continue;
      p.t += dt;
      p.vy -= (p.art === "blatt" ? 2 : 14) * dt;
      p.vx *= 1 - dt * 0.8;
      p.x += p.vx * dt; p.y += p.vy * dt; p.w += p.dw * dt;
      if (p.y < 0.05 && p.vy < 0) { p.y = 0.05; p.vy = Math.abs(p.vy) > 2 ? -p.vy * 0.3 : 0; p.vx *= 0.5; p.dw *= 0.4; }
    }
    while (SPUREN.length && state.zeit - SPUREN[0].seit > 0.5) SPUREN.shift();
    while (KRAENZE.length && state.zeit - KRAENZE[0].t0 > 0.7) KRAENZE.shift();
    while (ZAHLEN.length && state.zeit - ZAHLEN[0].t0 > 1.4) ZAHLEN.shift();
  }
  // Ein Apfel zerplatzt: zwei, drei Schnitze und Saft in der Richtung des Bolzens.
  function platzen(x, y, r, vx, vy, gold, viel = 1) {
    const n = ruhig() ? 3 : Math.round(9 * viel);
    const kx = vx * 0.16, ky = vy * 0.16;
    for (let i = 0; i < 3; i += 1) teil(gold ? "goldschnitz" : "schnitz", x, y, kx + (Math.random() - 0.5) * 7, ky + 1 + Math.random() * 4, 0.9 + Math.random() * 0.5, r * (0.75 + Math.random() * 0.3), "");
    for (let i = 0; i < n; i += 1) {
      const w = Math.random() * TAU, v = 2 + Math.random() * 7;
      teil("saft", x, y, kx * 1.4 + Math.cos(w) * v, ky * 1.4 + Math.sin(w) * v, 0.35 + Math.random() * 0.4, r * (0.1 + Math.random() * 0.16), gold ? (i % 2 ? GOLD : "#fff2b0") : i % 3 ? CREME : ROT);
    }
  }
  function zeichneTeile() {
    for (const p of TEILE) {
      if (p.t >= p.leben) continue;
      const k = p.t / p.leben, a = k > 0.7 ? (1 - k) / 0.3 : 1;
      if (p.art === "saft") { g.globalAlpha = a; rund(g, p.farbe, p.x, p.y, p.r * (1 - 0.4 * k)); continue; }
      g.globalAlpha = a;
      g.save(); g.translate(p.x, p.y); g.rotate(p.w);
      if (p.art === "schnitz" || p.art === "goldschnitz") {
        // Ein halber Apfel: Schale, Fleisch, Kerne.
        g.fillStyle = p.art === "schnitz" ? ROT : GOLD; g.beginPath(); g.arc(0, 0, p.r, 0, Math.PI); g.closePath(); g.fill();
        g.fillStyle = "#fff6d8"; g.beginPath(); g.ellipse(0, 0, p.r * 0.84, p.r * 0.8, 0, 0, Math.PI); g.closePath(); g.fill();
        rund(g, "#5a3420", -0.14 * p.r, 0.24 * p.r, 0.06 * p.r, 0.12 * p.r); rund(g, "#5a3420", 0.14 * p.r, 0.24 * p.r, 0.06 * p.r, 0.12 * p.r);
      } else if (p.art === "stern") fl(g, p.farbe, [-p.r, 0, -p.r * 0.2, p.r * 0.2, 0, p.r, p.r * 0.2, p.r * 0.2, p.r, 0, p.r * 0.2, -p.r * 0.2, 0, -p.r, -p.r * 0.2, -p.r * 0.2]);
      else fl(g, p.farbe, [-p.r, -p.r * 0.35, p.r * 0.8, -p.r * 0.5, p.r, p.r * 0.3, -p.r * 0.7, p.r * 0.45]);
      g.restore();
    }
    g.globalAlpha = 1;
  }
  // Ein Strahlenkranz wie auf dem Plakat: Keile, die aufspringen und verlöschen.
  function zeichneKraenze() {
    for (const k of KRAENZE) {
      const t = (state.zeit - k.t0) / k.dauer;
      if (t >= 1 || t < 0) continue;
      const auf = 1 - (1 - t) * (1 - t) * (1 - t), R = k.r * (0.35 + 0.65 * auf), i0 = k.r * auf * auf * 0.92;
      g.globalAlpha = (1 - t) * k.stark; g.fillStyle = k.farbe;
      g.beginPath();
      for (let i = 0; i < k.n; i += 1) {
        const w = k.w + (i / k.n) * TAU, b = TAU / k.n * 0.24, rr = R * (i % 2 ? 1 : 0.72);
        g.moveTo(k.x + Math.cos(w - b) * i0, k.y + Math.sin(w - b) * i0); g.lineTo(k.x + Math.cos(w - b * 0.7) * rr, k.y + Math.sin(w - b * 0.7) * rr); g.lineTo(k.x + Math.cos(w + b * 0.7) * rr, k.y + Math.sin(w + b * 0.7) * rr); g.lineTo(k.x + Math.cos(w + b) * i0, k.y + Math.sin(w + b) * i0); g.closePath();
      }
      g.fill();
    }
    g.globalAlpha = 1;
  }
  function kranz(x, y, r, dauer = 0.32, stark = 0.95, n = 14, farbe = CREME) { KRAENZE.push({ x, y, r, dauer, stark, n, farbe, w: Math.random() * TAU, t0: state.zeit }); if (KRAENZE.length > 12) KRAENZE.shift(); }
  function zeichneZahlen() {
    if (!ZAHLEN.length) return;
    pixel();
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    for (const z of ZAHLEN) {
      const t = state.zeit - z.t0;
      if (t > z.dauer) continue;
      const auf = t < 0.12 ? 0.5 + 0.75 * (t / 0.12) : t < 0.2 ? 1.25 - 0.25 * (t - 0.12) / 0.08 : 1;
      const gr = Math.max(13 * view.dpr, M(z.gross)) * auf;
      g.globalAlpha = clamp((z.dauer - t) / 0.25, 0, 1);
      g.font = `900 ${Math.round(gr)}px "Avenir Next Condensed", "Arial Narrow", "Roboto Condensed", Impact, system-ui, sans-serif`;
      const px = clamp(X(z.x), gr, view.pw - gr), py = Math.max(view.frei * view.dpr + gr * 0.7, Y(z.y + 0.35 + t * 0.9));
      g.lineWidth = gr * 0.2; g.strokeStyle = TINTE; g.strokeText(z.text, px, py); g.fillStyle = z.farbe; g.fillText(z.text, px, py);
    }
    g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------------
  // Das Volk: dunkle Rücken am unteren Rand, in zwei Haltungen
  // ---------------------------------------------------------------------------
  function volkMalen(F, A, jubelt, reihe) {
    const r = kern.wuerfel(88 + reihe * 7);
    const s = (A.hoch ? 1.5 : 1.15) * (reihe ? 1 : 0.86), hoehe = 3.1 * s;
    const m = A.mc * view.dpr, c = leinwand(view.pw + 2 * m, hoehe * m), x = c.getContext("2d");
    x.setTransform(m, 0, 0, -m, m - A.L * m, hoehe * m);
    const farbe = reihe ? F.volk : F.mitteS, kante = reihe ? F.mitteS : F.mitteL;
    const luecke = A.hoch ? 0 : 5.4;
    for (let px = A.L - 0.6 + reihe * 0.4; px < A.R + 0.8; px += (0.86 + r() * 0.3) * s) {
      const h = (1.18 + r() * 0.3 + (reihe ? 0 : 0.42)) * s, art = Math.floor(r() * 5), arm = r();
      if (Math.abs(px) < luecke) continue;
      fl(x, farbe, [px - 0.52 * s, -0.4, px - 0.5 * s, h - 0.5 * s, px - 0.3 * s, h - 0.26 * s, px + 0.3 * s, h - 0.26 * s, px + 0.5 * s, h - 0.5 * s, px + 0.52 * s, -0.4]);
      fl(x, kante, [px - 0.52 * s, -0.4, px - 0.5 * s, h - 0.5 * s, px - 0.3 * s, h - 0.26 * s, px - 0.18 * s, h - 0.26 * s, px - 0.38 * s, h - 0.54 * s, px - 0.42 * s, -0.4]);
      rund(x, farbe, px, h, 0.27 * s, 0.31 * s);
      if (art === 0) fl(x, farbe, [px - 0.5 * s, h + 0.1 * s, px + 0.5 * s, h + 0.1 * s, px + 0.26 * s, h + 0.2 * s, px + 0.18 * s, h + 0.48 * s, px - 0.18 * s, h + 0.48 * s, px - 0.26 * s, h + 0.2 * s]);
      else if (art === 1) { rund(x, farbe, px, h + 0.3 * s, 0.17 * s); } else if (art === 2) fl(x, farbe, [px - 0.34 * s, h - 0.2 * s, px - 0.3 * s, h + 0.26 * s, px, h + 0.46 * s, px + 0.3 * s, h + 0.26 * s, px + 0.34 * s, h - 0.2 * s]);
      else if (art === 3) { fl(x, farbe, [px - 0.3 * s, h + 0.08 * s, px - 0.24 * s, h + 0.38 * s, px + 0.24 * s, h + 0.38 * s, px + 0.3 * s, h + 0.08 * s]); strich(x, kante, 0.05 * s, [px + 0.14 * s, h + 0.36 * s, px + 0.36 * s, h + 0.72 * s]); }
      if (jubelt && arm < 0.72) {
        const d = r() < 0.5 ? -1 : 1;
        strich(x, farbe, 0.17 * s, [px + 0.36 * d * s, h - 0.42 * s, px + 0.56 * d * s, h + 0.2 * s, px + 0.42 * d * s, h + 0.78 * s]);
        if (arm < 0.24) strich(x, farbe, 0.17 * s, [px - 0.36 * d * s, h - 0.42 * s, px - 0.54 * d * s, h + 0.16 * s, px - 0.44 * d * s, h + 0.72 * s]);
        else if (arm > 0.5) fl(x, farbe, [px + 0.14 * d * s, h + 0.86 * s, px + 0.7 * d * s, h + 0.92 * s, px + 0.58 * d * s, h + 1.18 * s, px + 0.28 * d * s, h + 1.14 * s]);
      }
    }
    return { c, m, hoehe, s };
  }
  function zeichneVolk(b) {
    if (!b?.volk) return;
    pixel();
    const j = state.jubel, t = state.zeit;
    for (let i = 0; i < 2; i += 1) {
      const v = b.volk[i * 2 + (j > 0.22 ? 1 : 0)];
      if (!v) continue;
      const hub = Math.abs(Math.sin(t * 8 + i * 1.7)) * 0.34 * j + Math.sin(t * 1.1 + i) * 0.03 + 0.12 * state.raunen;
      // Hochkant füllen sie den Fuss des Blatts, quer schauen sie an den Seiten herein.
      const grund = V.hoch ? V.B - (i ? 0.6 : 0.12) : V.B - (i ? 0.75 : 0.1);
      g.drawImage(v.c, Math.round(-v.m + Math.sin(t * 0.7 + i * 2) * M(0.06) * (0.4 + j)), Math.round(Y(grund + v.hoehe + hub)));
    }
  }
