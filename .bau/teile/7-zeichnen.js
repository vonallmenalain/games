
  // ---------------------------------------------------------------------------
  // Zeichnen: die Ebene der Figuren
  // ---------------------------------------------------------------------------
  const SCHRIFT = '"Arial Black", "Segoe UI Black", system-ui, -apple-system, "Segoe UI", sans-serif';
  const reihe = [];        // was der Tiefe nach gezeichnet wird: { y, art, ding }
  let reiheN = 0;
  function einreihen(y, art, ding) {
    let q = reihe[reiheN];
    if (!q) { q = { y: 0, art: 0, ding: null }; reihe[reiheN] = q; }
    q.y = y; q.art = art; q.ding = ding;
    let i = reiheN;
    reiheN += 1;
    while (i > 0 && reihe[i - 1].y > q.y) { reihe[i] = reihe[i - 1]; i -= 1; }
    reihe[i] = q;
  }

  function schatten(x, y, r, a) {
    const b = bild(`schatten:${Math.round(r * view.m)}`, r * 2 * view.m, r * 1.1 * view.m, (k, w, h) => {
      k.fillStyle = "rgba(8, 6, 32, 0.62)";
      k.beginPath(); k.ellipse(w / 2, h / 2, w * 0.48, h * 0.46, 0, 0, TAU); k.fill();
    });
    g.globalAlpha = a;
    g.drawImage(b, Math.round(x - b.width / 2), Math.round(y - b.height / 2));
    g.globalAlpha = 1;
  }

  // Wo ein Geist in diesem Bild steht (rest ms nach dem letzten Schritt).
  const restSek = () => (state.endet || state.S.starr > 0 || state.phase === "bereit" ? 0 : state.rest / 1000);

  // Wie gut man einen Geist im Nebel sieht (0,1–1).
  function sicht(F) {
    const n = nebelBei(F.x, F.y);
    return n < 0.05 ? 1 : clamp(1.15 - n * 1.25, 0.05, 1);
  }

  function zeichneGeist(F) {
    const m = view.m, z = state.zeit, r = restSek();
    const x = F.x + F.vx * r, y = F.y + F.vy * r;
    const sx = SX(x, y), sy = SY(x, y);
    const vx = view.quer ? F.vy : F.vx, vy = view.quer ? -F.vx : F.vy;
    let i = 0, spiegel = 1, dreh = 0, sw = 1, sh = 1, hoch = 0, a = 1;
    if (F.z === "kommt") { const u = clamp((F.t + state.rest) / K.KOMMT_MS, 0, 1); a = u * u; sh = 0.4 + 0.6 * u; sw = 1.5 - 0.5 * u; }
    if (F.art === "irr") {
      i = Math.floor(z * 11 + F.w * 8) % 8;
      hoch = 1.2 + Math.sin(z * 3.4 + F.w * 9) * 0.6;
      dreh = clamp(vx * 0.012, -0.35, 0.35);
    } else if (F.art === "hetz") {
      i = Math.floor(z * 15 + F.w * 6) % 6;
      spiegel = vx < 0 ? -1 : 1;
      dreh = clamp(vy * 0.006, -0.3, 0.3) * spiegel;
    } else if (F.art === "maske") {
      const an = F.z === "zuckt" || F.z === "stoss";
      i = an ? 1 : 0;
      hoch = 1 + Math.sin(z * 2.6 + F.w * 9) * 0.7;
      dreh = clamp(vx * 0.01, -0.4, 0.4) + Math.sin(z * 2 + F.w * 7) * 0.05;
      if (F.z === "zuckt") { const u = F.t / K.M_ZUCKT; sw = 1 + 0.22 * u; sh = 1 - 0.14 * u; dreh += Math.sin(z * 55) * 0.06; }
      if (F.z === "stoss") { sw = 0.9; sh = 1.14; }
    } else if (F.art === "geiss") {
      i = F.z === "zielt" ? 1 : F.z === "stoss" ? 2 : F.z === "muede" ? 3 : 0;
      const wx = F.z === "da" || F.z === "kommt" ? state.S.x - F.x : F.zx, wy = F.z === "da" || F.z === "kommt" ? state.S.y - F.y : F.zy;
      const bx = view.quer ? wy : wx;
      spiegel = bx < 0 ? -1 : 1;
      if (F.z === "da") { hoch = Math.abs(Math.sin(z * 7 + F.w * 5)) * 0.9; dreh = Math.sin(z * 7 + F.w * 5) * 0.05; }
      if (F.z === "zielt") { sw = 1 + Math.sin(z * 40) * 0.02; sh = 0.94; }
      if (F.z === "muede") { sh = 0.95 + Math.sin(z * 8) * 0.03; }
    } else {
      i = F.leben < 2 ? 1 : 0;
      const t = z * 3 + F.w * 6;
      hoch = Math.abs(Math.sin(t)) * 0.8; dreh = Math.sin(t) * 0.055;
      if (F.wankt > 0) { dreh += Math.sin(z * 30) * 0.12 * (F.wankt / K.B_WANKT); sw = 1.06; sh = 0.94; }
    }
    // Am Schluss sieht man, wer es war: Er wächst über ihn, die anderen verblassen.
    if (state.endet) {
      const u = clamp((z - state.endet) * 3, 0, 1);
      if (F === state.S.wer) { sw *= 1 + 0.35 * u; sh *= 1 + 0.35 * u; hoch += 5 * u; dreh += Math.sin(z * 26) * 0.07 * u; } else a *= 1 - 0.75 * u;
    }
    const s0 = state.endet && F === state.S.wer ? 1 : sicht(F);
    schatten(sx, sy, F.r * 1.25, 0.8 * a * s0);
    const b = geistBild(F.art, i);
    const c = Math.cos(dreh), s = Math.sin(dreh);
    if (s0 < 0.99) {
      // Im Nebel: nur die Augen glimmen
      const ho = F.art === "bozen" ? 12.4 : F.art === "geiss" ? 14 : F.art === "maske" ? 8 : F.art === "hetz" ? 4.5 : 4.5;
      const w = F.art === "bozen" ? 3 : 1.5;
      g.fillStyle = "#ff7a2a";
      g.globalAlpha = (1 - s0) * a;
      g.beginPath(); g.arc(sx - w * m, sy - (ho + hoch) * m, m * 0.62, 0, TAU); g.arc(sx + w * m, sy - (ho + hoch) * m, m * 0.62, 0, TAU); g.fill();
    }
    g.globalAlpha = a * s0;
    g.setTransform(c * sw * spiegel, s * sw * spiegel, -s * sh, c * sh, sx, sy - hoch * m);
    g.drawImage(b, -b.fx, -b.fy);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
  }

  // Die Linie der Schnabelgeiss im Schnee: Sie füllt sich, dann schiesst sie vor.
  function zeichneZiele(S) {
    const m = view.m;
    if (state.endet && state.zeit - state.endet > 0.3) return;
    for (const F of S.F) {
      if (F.art !== "geiss" || (F.z !== "zielt" && F.z !== "stoss")) continue;
      const ziel = (F.neu ? K.G_ZIEL0 : K.G_ZIEL) * Math.max(0.55, 1 - S.ms / 1000 * 0.0035);
      const u = F.z === "stoss" ? 1 : clamp((F.t + state.rest) / ziel, 0, 1);
      const l = 66, a = F.z === "stoss" ? 0.5 * (1 - F.t / K.G_STOSS_MS) : 0.35 + 0.5 * u;
      const x0 = SX(F.x, F.y), y0 = SY(F.x, F.y), x1 = SX(F.x + F.zx * l, F.y + F.zy * l), y1 = SY(F.x + F.zx * l, F.y + F.zy * l);
      g.globalAlpha = a;
      g.fillStyle = u >= K.G_FEST ? "#ff4a2a" : "#ffb52e";
      g.beginPath();
      const n = 9;
      const dx = (x1 - x0) / n, dy = (y1 - y0) / n, w = 1.1 * m * (0.6 + u * 0.8);
      const e = Math.hypot(dx, dy) || 1, nx = -dy / e, ny = dx / e;
      for (let i = 1; i <= Math.ceil(n * Math.min(1, 0.35 + u)); i += 1) {
        const ax = x0 + dx * i, ay = y0 + dy * i;
        g.moveTo(ax + dx * 0.42, ay + dy * 0.42);
        g.lineTo(ax - dx * 0.2 + nx * w * 1.6, ay - dy * 0.2 + ny * w * 1.6);
        g.lineTo(ax, ay);
        g.lineTo(ax - dx * 0.2 - nx * w * 1.6, ay - dy * 0.2 - ny * w * 1.6);
      }
      g.fill();
      g.globalAlpha = 1;
    }
  }

  // Zerrissene Geister: das Bild in zwei Hälften, die auseinanderfliegen.
  function zeichneRisse() {
    const m = view.m;
    for (const r of state.risse) {
      const u = r.t / 0.55, a = 1 - u;
      const b = geistBild(r.art, r.art === "bozen" || r.art === "maske" ? 1 : 0);
      const v = Math.hypot(r.vx, r.vy) || 1;
      const vx = (view.quer ? r.vy : r.vx) / v, vy = (view.quer ? -r.vx : r.vy) / v;
      const x = SX(r.x, r.y), y = SY(r.x, r.y);
      const hoehe = b.fy * 0.5;
      for (const q of [-1, 1]) {
        const w = q * u * (1.1 + r.w), weit = (4 + 15 * (1 - (1 - u) * (1 - u))) * m;
        const px = x + (vx * weit + -vy * q * weit * 0.45), py = y - hoehe + (vy * weit + vx * q * weit * 0.45) - Math.sin(u * 3) * 3 * m;
        const k = 1 + u * 0.25;
        g.globalAlpha = a;
        g.setTransform(Math.cos(w) * k, Math.sin(w) * k, -Math.sin(w) * k, Math.cos(w) * k, px, py);
        const halb = Math.round(b.width / 2);
        if (q < 0) g.drawImage(b, 0, 0, halb, b.height, -b.fx, -b.fy + hoehe, halb, b.height);
        else g.drawImage(b, halb, 0, b.width - halb, b.height, -b.fx + halb, -b.fy + hoehe, b.width - halb, b.height);
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
    }
  }

  // Der Schwung der Glocke: eine Sichel aus Licht hinter ihr, vorn so breit wie
  // die Glocke, hinten spitz – darin gestochene Linien wie im Holz.
  const GLOCKE_HOCH = 6.5;
  const SPUR_S = 0.26;
  const sichel = Array.from({ length: SPUR_MAX }, () => ({ x: 0, y: 0, nx: 0, ny: 0, u: 0 }));
  let sichelN = 0;
  function sichelBauen() {
    const m = view.m, z = state.zeit;
    sichelN = 0;
    let weg = 0;
    for (let i = 0; i < SPUR_MAX; i += 1) {
      const p = state.spur[(state.spurN - i + SPUR_MAX) % SPUR_MAX];
      const alt = (z - p.t) / SPUR_S;
      if (alt >= 1 || p.v <= 0) break;
      const x = SX(p.x, p.y), y = SY(p.x, p.y) - (GLOCKE_HOCH - 5) * m;
      if (sichelN) {
        const v = sichel[sichelN - 1], l = Math.hypot(x - v.x, y - v.y);
        if (l < 0.6 * m) continue;
        weg += l;
      }
      const q = sichel[sichelN];
      q.x = x; q.y = y; q.u = alt;
      sichelN += 1;
    }
    if (sichelN < 2 || weg < 4 * m) { sichelN = 0; return; }
    // Glätten: ein Zug, keine Zacken.
    for (let k = 0; k < 2; k += 1) {
      let vx = sichel[0].x, vy = sichel[0].y;
      for (let i = 1; i < sichelN - 1; i += 1) {
        const q = sichel[i], n = sichel[i + 1], x = q.x, y = q.y;
        q.x = (vx + 2 * x + n.x) / 4; q.y = (vy + 2 * y + n.y) / 4;
        vx = x; vy = y;
      }
    }
    for (let i = 0; i < sichelN; i += 1) {
      const a = sichel[Math.max(0, i - 1)], b = sichel[Math.min(sichelN - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      sichel[i].nx = -(b.y - a.y) / l; sichel[i].ny = (b.x - a.x) / l;
      // Auch der Ort der letzten Punkte zählt: gleichmässig spitz auslaufen.
      sichel[i].u = Math.max(sichel[i].u, i / (sichelN - 1));
    }
  }
  // Ein Band von ab0 bis ab1 quer zur Bahn (in Einheiten, −1 bis 1 über die Breite).
  function band(ab0, ab1, breit, bis) {
    const m = view.m;
    g.beginPath();
    for (let i = 0; i < sichelN; i += 1) { const p = sichel[i], b = breit * m * Math.sqrt(Math.max(0, 1 - p.u / bis)) * ab0; if (i) g.lineTo(p.x + p.nx * b, p.y + p.ny * b); else g.moveTo(p.x + p.nx * b, p.y + p.ny * b); }
    for (let i = sichelN - 1; i >= 0; i -= 1) { const p = sichel[i], b = breit * m * Math.sqrt(Math.max(0, 1 - p.u / bis)) * ab1; g.lineTo(p.x + p.nx * b, p.y + p.ny * b); }
    g.closePath(); g.fill();
  }
  function zeichneSpur() {
    if (state.endet) return;
    sichelBauen();
    if (!sichelN || state.glut < 0.05) return;
    const B = K.RB * (0.6 + 0.4 * Math.min(1, state.glut * 1.6));
    g.globalAlpha = Math.min(0.95, state.glut * 2.2);
    g.fillStyle = TINTE; band(-1.18, 1.18, B, 1.04);
    g.fillStyle = "#ff8a1f"; band(-1, 1, B, 1);
    g.fillStyle = "#ffc93f"; band(-0.78, 0.86, B, 0.86);
    g.fillStyle = "#fff6cf"; band(-0.12, 0.66, B, 0.62);
    g.fillStyle = "#b8400f"; band(-0.62, -0.5, B, 0.95); band(-0.3, -0.22, B, 0.8); band(0.76, 0.84, B, 0.9);
    g.globalAlpha = 1;
  }

  function zeichneRiemenUndGlocke() {
    const b = jetzt, m = view.m, S = state.S;
    const fx = SX(b.x, b.y), fy = SY(b.x, b.y), gx = SX(b.bx, b.by), gy0 = SY(b.bx, b.by);
    const dx = gx - fx, dy = gy0 - fy, d = Math.hypot(dx, dy) || 1;
    const hx = dx / d, hy = dy / d;
    const v = kern.tempo(b);
    // Je schneller, desto höher fliegt sie; ihr Mund zeigt nach aussen.
    const zug = clamp(d / m / K.L0, 0, 1) * clamp(v / 90, 0, 1);
    const hoch = GLOCKE_HOCH + zug * 2.5;
    const x1 = fx + hx * 3.3 * m + state.neig * 2.4 * m, y1 = fy - 8.4 * m + hy * 2.3 * m;
    const x2 = gx, y2 = gy0 - hoch * m;
    const slack = Math.max(0, 1 - d / m / kern.laenge(S)) * 5 * m;
    const w = Math.atan2(-hx * zug, 0.55 + hy * zug * 0.9 + (1 - zug) * 0.6);
    if (state.endet) return;
    // Der Riemen: breites Leder mit Messingnieten
    g.lineCap = "round";
    g.beginPath(); g.moveTo(x1, y1); g.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + slack, x2, y2);
    g.strokeStyle = TINTE; g.lineWidth = 2.3 * m; g.stroke();
    g.strokeStyle = "#ffe0a0"; g.lineWidth = 1.7 * m; g.stroke();
    g.strokeStyle = "#a63c1f"; g.lineWidth = 1.15 * m; g.stroke();
    g.fillStyle = "#ffd98a";
    const n = Math.max(1, Math.round(d / m / 3));
    g.beginPath();
    for (let i = 1; i < n; i += 1) {
      const u = i / n, a = (1 - u) * (1 - u), c = 2 * u * (1 - u), e = u * u;
      const px = a * x1 + c * (x1 + x2) / 2 + e * x2, py = a * y1 + c * ((y1 + y2) / 2 + slack) + e * y2;
      g.moveTo(px + 0.34 * m, py); g.arc(px, py, 0.34 * m, 0, TAU);
    }
    g.fill();
    const glut = state.glut;
    if (glut > 0.03) scheinAuf("255, 176, 60", x2 - Math.sin(w) * 5 * m, y2 + Math.cos(w) * 5 * m, 13, glut * 0.75);
    const t = treichelBild(glut > 0.35 ? 1 : 0);
    const st = 1 + state.laut * 0.08;
    g.setTransform(Math.cos(w) * st, Math.sin(w) * st, -Math.sin(w) * st, Math.cos(w) * st, x2, y2);
    g.drawImage(t, -t.fx, -t.fy);
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  function zeichneFigur() {
    const b = jetzt, m = view.m;
    const x = SX(b.x, b.y), y = SY(b.x, b.y);
    const dx = SX(b.bx, b.by) - x, dy = SY(b.bx, b.by) - y, d = Math.hypot(dx, dy) || 1;
    const vorn = dy >= 0;
    const tot = state.endet ? clamp((state.zeit - state.endet) * 3.2, 0, 1) : 0;
    schatten(x, y, 4.2, 0.85);
    schatten(SX(b.bx, b.by), SY(b.bx, b.by), 3.2, state.endet ? 0 : 0.7);
    if (!vorn) zeichneRiemenUndGlocke();
    g.save();
    g.translate(x, y);
    g.scale(m, m);
    trychlerMalen(g, dx / d, dy / d, {
      gang: state.gang, neig: state.neig, neigY: state.neigY, blick: state.blick, lauf: clamp(Math.hypot(b.vx, b.vy) / 40, 0, 1),
      wickel: b.wickel, wirr: state.S.wirr, tot,
    });
    g.restore();
    if (vorn) zeichneRiemenUndGlocke();
    // Die Glocke liegt nach dem Sturz im Schnee.
    if (state.endet) {
      const u = state.zeit - state.endet, t = treichelBild(0), w = 1.35 + Math.sin(u * 18) * 0.3 * Math.max(0, 1 - u * 1.6);
      const gx = SX(b.bx, b.by), gy = SY(b.bx, b.by);
      g.setTransform(Math.cos(w), Math.sin(w), -Math.sin(w), Math.cos(w), gx + 3 * m, gy - 3 * m);
      g.drawImage(t, -t.fx, -t.fy);
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
  }

  function zeichneTeile() {
    const m = view.m;
    for (const p of state.teile) {
      if (!p.da) continue;
      const k = p.t / p.leben, a = k < 0.6 ? 1 : (1 - k) / 0.4;
      const x = SX(p.x, p.y), y = SY(p.x, p.y) - p.z * m;
      g.globalAlpha = a;
      g.fillStyle = p.farbe;
      const r = p.r * m;
      if (p.art === 0) {
        // Ein Funke: ein kurzer Stich in Flugrichtung
        const vx = view.quer ? p.vy : p.vx, vy = (view.quer ? -p.vx : p.vy) - p.vz * 0.7, l = Math.hypot(vx, vy) || 1, q = r * (1.4 + l * 0.05);
        g.beginPath(); g.moveTo(x + (vx / l) * q, y + (vy / l) * q); g.lineTo(x - (vy / l) * r * 0.42, y + (vx / l) * r * 0.42); g.lineTo(x - (vx / l) * q, y - (vy / l) * q); g.lineTo(x + (vy / l) * r * 0.42, y - (vx / l) * r * 0.42); g.fill();
      } else if (p.art === 3) {
        // Ein Fetzen Geisterlicht: ein Häkchen, das sich dreht.
        const w = p.w * 0.6, q = r * (1.1 + k * 0.9), c = Math.cos(w) * q, s = Math.sin(w) * q;
        g.beginPath(); g.moveTo(x - c * 1.5, y - s * 1.5); g.quadraticCurveTo(x - s * 1.7, y + c * 1.7, x + c * 1.5, y + s * 1.5); g.quadraticCurveTo(x - s * 0.7, y + c * 0.7, x - c * 1.5, y - s * 1.5); g.fill();
      } else {
        const c = Math.cos(p.w) * r, s = Math.sin(p.w) * r, h = p.art === 2 ? 0.4 : 0.8;
        g.beginPath(); g.moveTo(x + c, y + s); g.lineTo(x - s * h, y + c * h); g.lineTo(x - c, y - s); g.lineTo(x + s * h, y - c * h); g.fill();
      }
    }
    g.globalAlpha = 1;
  }

  // Der Schnee, der fällt: drei Tiefen, vorn gross und schnell.
  function flockenNeu() {
    state.flocken = [];
    const n = clamp(Math.round((view.cssW * view.cssH) / 9000), 34, 90);
    for (let i = 0; i < n; i += 1) state.flocken.push({ x: Math.random(), y: Math.random(), t: 0.35 + Math.random() * 0.9, w: Math.random() * TAU });
  }
  function zeichneSchnee(dt) {
    const d = view.dpr, W = view.pw, H = view.ph;
    const wind = [0.012, 0.03, -0.05, 0.07][state.ort];
    g.fillStyle = state.ort === 3 ? "#ffd9c4" : "#ffffff";
    g.beginPath();
    for (const f of state.flocken) {
      f.y += dt * f.t * 0.09; f.x += dt * (wind * f.t + Math.sin(state.zeit * 0.9 + f.w) * 0.012);
      if (f.y > 1.02) { f.y = -0.02; f.x = Math.random(); }
      if (f.x > 1.02) f.x = -0.02; else if (f.x < -0.02) f.x = 1.02;
      const x = f.x * W, y = f.y * H, r = f.t * 1.75 * d;
      g.moveTo(x, y - r); g.lineTo(x + r * 0.62, y); g.lineTo(x, y + r); g.lineTo(x - r * 0.62, y);
    }
    g.globalAlpha = 0.72;
    g.fill();
    g.globalAlpha = 1;
  }

  function zeichneZettel() {
    const d = view.dpr;
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    for (const z of state.zettel) {
      const u = z.t, auf = u < 0.12 ? 0.5 + (u / 0.12) * 0.75 : u < 0.2 ? 1.25 - ((u - 0.12) / 0.08) * 0.25 : 1;
      const px = Math.round((17 + Math.min(z.n, 8) * 3.6) * d * clamp(view.s / 4.4, 0.92, 1.5));
      const x = clamp(view.ox + z.qx * view.m, 30 * d, view.pw - 30 * d), y = Math.max((view.frei + 20) * d, view.oy + (z.qy - 10 - u * 9) * view.m);
      g.globalAlpha = clamp((1 - u) * 3, 0, 1);
      g.font = `900 ${Math.round((px * auf) / 2) * 2}px ${SCHRIFT}`;
      g.lineWidth = px * 0.24; g.strokeStyle = TINTE; g.strokeText(z.text, x, y);
      g.fillStyle = z.n >= 4 ? "#ff7a2a" : z.n >= 2 ? "#ffc93f" : "#ffffff";
      g.fillText(z.text, x, y);
    }
    g.globalAlpha = 1;
  }

  // Der Name des Orts, wenn der Zug dort ankommt.
  function zeichneTafel() {
    const T = state.tafel;
    if (!T) return;
    const d = view.dpr, u = T.t;
    const a = clamp(Math.min(u * 4, (2.4 - u) * 2.2), 0, 1);
    const px = Math.round(clamp(view.cssW * 0.08, 26, 46) * d);
    const y = Math.max((view.frei + 30) * d, view.oy - 4 * view.m) + px * 1.4;
    g.globalAlpha = a;
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    g.font = `900 ${px}px ${SCHRIFT}`;
    g.lineWidth = px * 0.3; g.strokeStyle = TINTE; g.strokeText(T.text, view.pw / 2, y);
    g.fillStyle = "#fff1d0"; g.fillText(T.text, view.pw / 2, y);
    g.globalAlpha = 1;
  }

  function zeichneHinweis() {
    const H = state.hinweis;
    if (!H || state.endet) return;
    const d = view.dpr, u = H.t, a = clamp(Math.min(u * 5, (H.sek - u) * 3), 0, 1);
    const px = Math.round(15 * d * clamp(view.s / 4.4, 1, 1.35));
    const y0 = view.oy + view.qh * view.m * (H.oben ? 0.09 : 0.86);
    g.globalAlpha = a;
    g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
    g.font = `800 ${px}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    H.zeilen.forEach((t, i) => {
      const y = y0 + i * px * 1.25;
      g.lineWidth = px * 0.34; g.strokeStyle = "rgba(11, 10, 38, 0.92)"; g.strokeText(t, view.pw / 2, y);
      g.fillStyle = "#fff6de"; g.fillText(t, view.pw / 2, y);
    });
    g.globalAlpha = 1;
  }

  // Die Gegner (Platz 1, Bestmarke, im Live-Modus die anderen): ein kleines
  // Licht mit Namen, wo ihr Trychler ging.
  function zeichneGegner() {
    if (!gegner || state.phase === "bereit") return;
    const orteG = window.LernappGeist?.orte?.(gegner) || [];
    if (!orteG.length) return;
    const m = view.m, sichtbar = orteG.filter((o) => !o.ziel);
    orteG.forEach((o) => {
      // Der, dem zugeschaut wird, steht schon da.
      if (o.ziel) return;
      const x = SX(o.a / K.QU, o.b / K.QU), y = SY(o.a / K.QU, o.b / K.QU);
      g.beginPath(); g.arc(x, y - 2 * m, Math.max(2, 1.5 * m), 0, TAU);
      g.fillStyle = "rgba(255, 255, 255, 0.35)"; g.fill();
      g.lineWidth = Math.max(1, 0.4 * m); g.strokeStyle = o.farbe || "rgba(255, 255, 255, 0.7)"; g.stroke();
    });
    const dpr = view.dpr;
    g.save();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    window.LernappGeist.namen(g, sichtbar.map((o) => ({ ...o, sx: SX(o.a / K.QU, o.b / K.QU) / dpr, sy: SY(o.a / K.QU, o.b / K.QU) / dpr + 6 })), { breit: view.cssW, hoch: view.cssH });
    g.restore();
  }

  // Ohne WebGL: die Klangwellen als gestochene Ringe, der Nebel als Schwaden.
  let lichtBlatt = null;
  function lichtFleck(H, x, y, r, a) {
    if (a <= 0.02) return;
    const je = H.teiler * view.dpr, n = Math.max(8, Math.round(r / je)), q = n * 2;
    if (!lichtBlatt) { const c = document.createElement("canvas"); c.width = 2; c.height = 2; lichtBlatt = { c, k: c.getContext("2d"), n: 0, maske: new Map() }; }
    if (lichtBlatt.c.width < q) { lichtBlatt.c.width = q; lichtBlatt.c.height = q; }
    if (!lichtBlatt.maske.has(n)) {
      if (lichtBlatt.maske.size > 6) lichtBlatt.maske.clear();
      const c = document.createElement("canvas"); c.width = q; c.height = q;
      const k = c.getContext("2d"), lg = k.createRadialGradient(n, n, 0, n, n, n);
      lg.addColorStop(0, "#000"); lg.addColorStop(0.5, "rgba(0, 0, 0, 0.85)"); lg.addColorStop(0.8, "rgba(0, 0, 0, 0.3)"); lg.addColorStop(1, "rgba(0, 0, 0, 0)");
      k.fillStyle = lg; k.fillRect(0, 0, q, q);
      lichtBlatt.maske.set(n, c);
    }
    const k = lichtBlatt.k, sx = Math.round((x - ruck.x) / je) - n, sy = Math.round((y - ruck.y) / je) - n;
    k.globalCompositeOperation = "source-over";
    k.clearRect(0, 0, q, q);
    k.drawImage(H.c, -sx, -sy);
    k.globalCompositeOperation = "destination-in";
    k.drawImage(lichtBlatt.maske.get(n), 0, 0);
    g.globalAlpha = Math.min(1, a);
    g.drawImage(lichtBlatt.c, 0, 0, q, q, sx * je + ruck.x, sy * je + ruck.y, q * je, q * je);
    g.globalAlpha = 1;
  }
  function grundAuf(c) {
    if (c.width === view.pw && c.height === view.ph) g.drawImage(c, ruck.x, ruck.y);
    else g.drawImage(c, ruck.x, ruck.y, view.pw, view.ph);
  }
  // Der Nebel: das Gitter als kleines Bild, weich darübergezogen.
  let schwaden = null;
  function nebel2D() {
    const w = gitter.w, h = gitter.h, m = view.m;
    if (!schwaden || schwaden.c.width !== w || schwaden.c.height !== h) {
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      const k = c.getContext("2d");
      schwaden = { c, k, bild: k.createImageData(w, h) };
    }
    const px = schwaden.bild.data, f = FARBEN[state.ort].nebel, R = rauschen(), z = state.zeit;
    for (let y = 0; y < h; y += 1) {
      const ry = (Math.floor(y * 2.1 + z * 0.8) & (RN - 1)) * RN;
      const rand = Math.min(1, y / 14, (h - 1 - y) / 6);      // oben und unten läuft er aus
      for (let x = 0; x < w; x += 1) {
        const n = gitter.nebel[y * w + x], i = (y * w + x) * 4;
        if (n < 0.01) { px[i + 3] = 0; continue; }
        const r = R[(ry + (Math.floor(x * 1.3 + z * 2.4) & (RN - 1))) * 4] / 255;
        const l = 170 + r * 70;
        px[i] = f[0] * l; px[i + 1] = f[1] * l; px[i + 2] = f[2] * l;
        px[i + 3] = 255 * rand * Math.min(0.86, n * (0.55 + r * 0.6));
      }
    }
    schwaden.k.putImageData(schwaden.bild, 0, 0);
    g.imageSmoothingEnabled = true;
    g.drawImage(schwaden.c, view.ox + ruck.x - UEBER * m, view.oy + ruck.y - UEBER * m, w * ZELLE * m, h * ZELLE * m);
  }
  function grund2D() {
    const W = state.wechsel, a = ortGrund(state.ort);
    if (W) {
      const r = wechselRadius() * view.m;
      grundAuf(ortGrund(W.von));
      g.save(); g.beginPath(); g.arc(SX(W.x, W.y), SY(W.x, W.y), Math.max(1, r), 0, TAU); g.clip();
      grundAuf(a); g.restore();
    } else grundAuf(a);
    const b = jetzt, m = view.m, H = orte.hell[state.ort], je = H.teiler * view.dpr;
    // Das Licht: Aus dem hellen Schnee ein weicher Fleck um Figur und Glocke …
    lichtFleck(H, SX(b.x, b.y), SY(b.x, b.y), 27 * m, state.endet ? 0.25 : 0.95);
    if (state.glut > 0.1) lichtFleck(H, SX(b.bx, b.by), SY(b.bx, b.by), 21 * m, state.glut);
    // … und Ringe, wo die Klangwellen durchfahren.
    for (const w of state.wellen) {
      const k = 1 - w.t / (w.art === 1 ? 2.4 : 1.15);
      if (k <= 0.02) continue;
      g.setTransform(je, 0, 0, je, ruck.x, ruck.y);
      g.strokeStyle = H.muster;
      for (let i = 0; i < 3; i += 1) {
        g.globalAlpha = clamp(k * (0.4 + 0.6 * k) * w.kraft * (0.3 + i * 0.16), 0, 1);
        g.lineWidth = ((11 - i * 3.4) * m) / je;
        g.beginPath(); g.arc((SX(w.x, w.y) - ruck.x) / je, (SY(w.x, w.y) - ruck.y) / je, Math.max(1, w.r * m) / je, 0, TAU); g.stroke();
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
    g.globalAlpha = 1;
    if (kern.nebel(state.S.ms) > 0.02 && state.phase !== "bereit") nebel2D();
    if (state.endet) { g.globalAlpha = todAnteil() * 0.55; g.fillStyle = "#0b0a26"; g.fillRect(0, 0, view.pw, view.ph); g.globalAlpha = 1; }
  }

  let bildZuletzt = 0;
  function zeichnen() {
    if (!g || !state.S || !view.pw || !jetzt) return;
    const S = state.S;
    const dt = clamp(state.zeit - bildZuletzt, 0, 0.05);
    bildZuletzt = state.zeit;
    const wack = ruhig() ? 0 : state.stoss * state.stoss * 1.25 * view.m;
    ruck.x = wack ? Math.round(Math.sin(state.zeit * 71) * wack) : 0;
    ruck.y = wack ? Math.round(Math.cos(state.zeit * 57) * wack) : 0;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    if (licht.ok) { schnittMalen(); g.clearRect(0, 0, view.pw, view.ph); } else grund2D();
    if (!state.flocken.length) flockenNeu();
    zeichneZiele(S);
    // Der Tiefe nach: Fackeln, Geister, der Trychler
    reiheN = 0;
    for (const f of fackeln()) einreihen(SY(f.x, f.y), 0, f);
    // Am Schluss steht hinter ihm, wer ihn erwischt hat.
    for (const q of S.F) einreihen(state.endet && q === S.wer ? SY(jetzt.x, jetzt.y) - 0.5 : SY(q.x, q.y), 1, q);
    einreihen(SY(jetzt.x, jetzt.y), 2, null);
    zeichneSpur();
    for (let i = 0; i < reiheN; i += 1) {
      const q = reihe[i];
      if (q.art === 0) {
        const x = SX(q.ding.x, q.ding.y), y = q.y, b = fackelBild(Math.floor(state.zeit * 12 + q.ding.w * 3) % 8);
        scheinAuf("255, 140, 50", x, y - 11 * view.m, 9, 0.6);
        g.drawImage(b, Math.round(x - b.fx), Math.round(y - b.fy));
      } else if (q.art === 1) zeichneGeist(q.ding);
      else zeichneFigur();
    }
    zeichneRisse();
    zeichneGegner();
    zeichneTeile();
    zeichneSchnee(dt);
    zeichneZettel();
    zeichneTafel();
    zeichneHinweis();
  }
