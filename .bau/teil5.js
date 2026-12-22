
  // ---------------------------------------------------------------------------
  // Bilder zum Hinstellen: Kühe, Triste, Kinder, Bär, Wächte, Eis
  // ---------------------------------------------------------------------------
  // Jedes einmal gemalt, in Metern, der Fuss bei (0, 0).
  const sprites = new Map();
  function sprite(key, x0, y0, x1, y1, mal) {
    let s = sprites.get(key);
    if (s) return s;
    const m = view.m;
    const c = leinwand((x1 - x0) * m, (y1 - y0) * m);
    const x = c.getContext("2d");
    x.setTransform(m, 0, 0, -m, -x0 * m, y1 * m);
    x.lineJoin = "round";
    x.lineCap = "round";
    mal(x);
    s = { c, ox: Math.round(x0 * m), oy: Math.round(y1 * m) };
    sprites.set(key, s);
    return s;
  }
  // Hinstellen; k < 1: erst so weit aus dem Boden gewachsen.
  function stelle(s, x, y, k = 1) {
    const px = X(x) + s.ox, py = Y(y) - s.oy;
    if (px > view.pw || px + s.c.width < 0) return;
    if (k >= 0.999) g.drawImage(s.c, px, py);
    else if (k > 0.02) { const h = s.c.height * k; g.drawImage(s.c, px, py + s.oy * (1 - k), s.c.width, h); }
  }

  function kuh(art, bild) {
    return sprite(`kuh${art}${bild}`, -1.25, -0.08, 1.05, 1.75, (c) => {
      const F = art ? { f: "#fff6e8", s: "#c9432e", d: "#e2c9b8", m: "#ffb9a6" } : { f: "#9a6238", s: "#7c4a28", d: "#6b3d22", m: "#ead2b4" };
      const kopf = [0, -0.04, -0.09, -0.04][bild], sw = [0, 0.08, 0.02, -0.08][bild];
      for (const p of [0, 1]) {
        const umr = p === 0;
        const flae = (f, fn) => { c.beginPath(); fn(); if (umr) { c.lineWidth = 0.11; c.strokeStyle = "#2a1626"; c.stroke(); } else { c.fillStyle = f; c.fill(); } };
        // Beine
        for (const [bx, d] of [[-0.42, 1], [0.62, 1], [-0.62, 0], [0.42, 0]]) flae(d ? F.d : F.f, () => c.roundRect(bx - 0.075, 0, 0.15, 0.6, 0.05));
        // Schwanz
        c.beginPath(); c.moveTo(0.78, 1.12); c.quadraticCurveTo(0.96 + sw, 0.9, 0.88 + sw, 0.45); c.lineWidth = umr ? 0.15 : 0.055; c.strokeStyle = umr ? "#2a1626" : F.d; c.stroke();
        // Rumpf, Euter
        flae("#ffb9a6", () => c.ellipse(0.42, 0.5, 0.17, 0.12, 0, 0, TAU));
        flae(F.f, () => { c.moveTo(-0.72, 1.0); c.quadraticCurveTo(-0.72, 1.3, -0.45, 1.28); c.quadraticCurveTo(0.1, 1.2, 0.6, 1.27); c.quadraticCurveTo(0.86, 1.25, 0.82, 0.95); c.quadraticCurveTo(0.8, 0.55, 0.45, 0.55); c.quadraticCurveTo(-0.1, 0.44, -0.5, 0.52); c.quadraticCurveTo(-0.76, 0.6, -0.72, 1.0); });
        // Kopf
        c.save();
        c.translate(-0.78, 1.2 + kopf);
        flae(F.f, () => c.ellipse(-0.02, 0.06, 0.2, 0.17, -0.3, 0, TAU));
        flae(F.f, () => { c.moveTo(-0.02, 0.2); c.lineTo(-0.36, -0.03); c.quadraticCurveTo(-0.42, -0.2, -0.26, -0.21); c.lineTo(0.1, -0.12); c.closePath(); });
        flae(F.m, () => c.ellipse(-0.3, -0.12, 0.13, 0.1, -0.5, 0, TAU));
        flae(F.f, () => c.ellipse(0.2, 0.13, 0.13, 0.06, 0.35, 0, TAU));
        flae("#fbf0d6", () => { c.moveTo(-0.08, 0.2); c.quadraticCurveTo(-0.2, 0.34, -0.12, 0.45); c.quadraticCurveTo(-0.08, 0.32, 0.03, 0.24); });
        flae("#fbf0d6", () => { c.moveTo(0.04, 0.22); c.quadraticCurveTo(0.18, 0.36, 0.13, 0.46); c.quadraticCurveTo(0.24, 0.34, 0.13, 0.18); });
        if (!umr) { kreis(c, -0.12, 0.08, 0.038, "#1d0f18"); kreis(c, -0.36, -0.1, 0.022, "#5a2f2a"); kreis(c, -0.135, 0.095, 0.013, "#ffffff"); }
        c.restore();
        if (!umr) {
          c.fillStyle = F.s;
          if (art) { oval(c, -0.12, 1.02, 0.24, 0.15, 0.3); c.fill(); oval(c, 0.5, 0.9, 0.2, 0.2, 0); c.fill(); oval(c, 0.12, 0.66, 0.13, 0.08, 0); c.fill(); } else { c.beginPath(); c.moveTo(-0.6, 0.62); c.quadraticCurveTo(0.1, 0.5, 0.76, 0.72); c.quadraticCurveTo(0.7, 0.56, 0.45, 0.555); c.quadraticCurveTo(-0.1, 0.445, -0.5, 0.52); c.fill(); }
          c.fillStyle = "#2a1626"; for (const bx of [-0.42, 0.62, -0.62, 0.42]) c.fillRect(bx - 0.075, 0, 0.15, 0.07);
        }
        // Glocke
        flae("#d8342c", () => c.rect(-0.62, 0.72, 0.09, 0.42));
        flae("#ffc63a", () => { c.moveTo(-0.66, 0.74); c.lineTo(-0.5, 0.74); c.lineTo(-0.44, 0.52); c.lineTo(-0.72, 0.52); c.closePath(); });
      }
    });
  }

  function kind(art, bild) {
    const F = [["#ff4a2e", "#ffd23f", "#1f6fd0"], ["#2fb5e8", "#ff4a2e", "#ffffff"], ["#ffd23f", "#7a4be0", "#ff4a2e"], ["#37c077", "#ffffff", "#ff7a2e"]][art];
    return sprite(`kind${art}${bild}`, -0.62, -0.12, 0.62, 1.42, (c) => {
      const k = bild ? 0.05 : 0;
      for (const p of [0, 1]) {
        const u = p === 0;
        const fl = (f, fn) => { c.beginPath(); fn(); if (u) { c.lineWidth = 0.1; c.strokeStyle = "#1a1240"; c.stroke(); } else { c.fillStyle = f; c.fill(); } };
        // Schneepflug: die Ski vorn zusammen.
        fl("#ffd23f", () => { c.moveTo(-0.46, 0.02); c.lineTo(-0.06, -0.06); c.lineTo(-0.04, 0.0); c.lineTo(-0.44, 0.1); c.closePath(); });
        fl("#ffb02e", () => { c.moveTo(0.46, 0.02); c.lineTo(0.06, -0.06); c.lineTo(0.04, 0.0); c.lineTo(0.44, 0.1); c.closePath(); });
        fl(F[2], () => c.roundRect(-0.22, 0.05, 0.17, 0.3, 0.05));
        fl(F[2], () => c.roundRect(0.05, 0.05, 0.17, 0.3, 0.05));
        fl(F[0], () => c.roundRect(-0.25, 0.27 + k, 0.5, 0.44, 0.15));
        fl(F[0], () => c.ellipse(-0.33, 0.52 + k, 0.09, 0.17, -0.5, 0, TAU));
        fl(F[0], () => c.ellipse(0.33, 0.52 + k, 0.09, 0.17, 0.5, 0, TAU));
        fl("#ffd9b8", () => c.arc(0, 0.86 + k, 0.2, 0, TAU));
        fl(F[1], () => { c.arc(0, 0.92 + k, 0.215, -0.05, Math.PI + 0.05); c.closePath(); });
        fl(F[2], () => c.arc(0, 1.2 + k, 0.085, 0, TAU));
        if (!u) {
          rund(c, -0.17, 0.83 + k, 0.34, 0.13, 0.06, "#1a1240");
          rund(c, -0.14, 0.86 + k, 0.13, 0.07, 0.03, "#7fe3ff"); rund(c, 0.01, 0.86 + k, 0.13, 0.07, 0.03, "#7fe3ff");
          c.beginPath(); c.arc(0, 0.78 + k, 0.06, Math.PI, TAU); c.lineWidth = 0.025; c.strokeStyle = "#8a3a2e"; c.stroke();
          rund(c, -0.13, 0.36 + k, 0.26, 0.24, 0.03, "#ffffff"); c.fillStyle = F[2]; c.fillRect(-0.03, 0.4 + k, 0.06, 0.16);
        }
      }
    });
  }

  function triste() {
    return sprite("triste", -1.75, -0.1, 1.75, 3.35, (c) => {
      const um = () => { c.beginPath(); c.moveTo(-1.42, 0); c.bezierCurveTo(-1.75, 0.9, -1.1, 1.7, -0.42, 2.5); c.quadraticCurveTo(-0.12, 2.85, 0, 3.2); c.quadraticCurveTo(0.12, 2.85, 0.42, 2.5); c.bezierCurveTo(1.1, 1.7, 1.75, 0.9, 1.42, 0); c.closePath(); };
      um(); c.lineWidth = 0.14; c.strokeStyle = "#3a1f26"; c.stroke(); c.fillStyle = "#f2b52e"; c.fill();
      c.save(); um(); c.clip();
      c.beginPath(); c.moveTo(0.25, 3.3); c.quadraticCurveTo(0.2, 1.5, 0.55, -0.1); c.lineTo(2, -0.1); c.lineTo(2, 3.3); c.closePath(); c.fillStyle = "#c9822a"; c.fill();
      const r = kern.wuerfel(8);
      for (let i = 0; i < 95; i += 1) { const x = (r() - 0.5) * 3.1, y = r() * 3; strich(c, [x, y, x + x * 0.12 + (r() - 0.5) * 0.1, y - 0.22 - r() * 0.2], 0.035, ["#ffdf7a", "#a8641f", "#ffcb4a", "#d8962a"][i % 4]); }
      c.restore();
      strich(c, [-0.55, 2.28, 0, 2.05, 0.55, 2.28], 0.07, "#7a4a22"); strich(c, [-1.06, 1.55, 0, 1.2, 1.06, 1.55], 0.07, "#7a4a22");
      c.fillStyle = "#7a4a22"; c.fillRect(-0.32, 1.95, 0.1, 0.12);
    });
  }

  function baer(bild, schlaeft) {
    if (schlaeft) return sprite(`baerS${bild}`, -1.1, -0.35, 1.1, 0.75, (c) => {
      const k = bild * 0.03;
      c.beginPath(); c.ellipse(0, -0.05, 0.86, 0.5 + k, 0, 0, Math.PI); c.closePath(); c.fillStyle = "#5d3a28"; c.fill();
      kreis(c, -0.56, 0.05, 0.27, "#6e4731"); kreis(c, -0.4, 0.3, 0.09, "#5d3a28"); kreis(c, -0.7, 0.28, 0.085, "#5d3a28");
      oval(c, -0.74, -0.02, 0.14, 0.1, 0, "#b98a64"); kreis(c, -0.86, 0.01, 0.045, "#1d0f18");
      c.beginPath(); c.arc(-0.6, 0.1, 0.05, Math.PI, TAU); c.lineWidth = 0.025; c.strokeStyle = "#1d0f18"; c.stroke();
      c.beginPath(); c.moveTo(-0.35, 0.42 + k); c.quadraticCurveTo(0.2, 0.68 + k, 0.72, 0.28); c.quadraticCurveTo(0.95, 0.1, 1.05, -0.3); c.lineTo(-1.05, -0.3); c.quadraticCurveTo(-0.9, -0.08, -0.5, -0.1); c.quadraticCurveTo(-0.1, 0.0, 0.05, 0.22); c.quadraticCurveTo(0, 0.34, -0.35, 0.42 + k); c.fillStyle = "#ffffff"; c.fill();
    });
    return sprite(`baer${bild}`, -1.05, -0.08, 0.95, 2.2, (c) => {
      const s = [0, 1, 0, -1][bild];
      for (const p of [0, 1]) {
        const u = p === 0;
        const fl = (f, fn) => { c.beginPath(); fn(); if (u) { c.lineWidth = 0.13; c.strokeStyle = "#1f1018"; c.stroke(); } else { c.fillStyle = f; c.fill(); } };
        fl("#4f2f20", () => c.roundRect(0.08 + s * 0.14, 0, 0.3, 0.66, 0.12));
        fl("#6e432b", () => c.roundRect(-0.36 - s * 0.14, 0, 0.32, 0.66, 0.12));
        fl("#4f2f20", () => c.ellipse(-0.42, 1.36 + s * 0.05, 0.34, 0.13, 2.5, 0, TAU));
        fl("#6e432b", () => c.ellipse(0.06, 0.96, 0.5, 0.64, 0, 0, TAU));
        fl("#b98a64", () => c.ellipse(-0.14, 0.9, 0.25, 0.42, 0.06, 0, TAU));
        fl("#6e432b", () => c.arc(-0.06, 1.93, 0.115, 0, TAU));
        fl("#6e432b", () => c.arc(0.27, 1.93, 0.115, 0, TAU));
        fl("#6e432b", () => c.ellipse(0.04, 1.68, 0.35, 0.31, 0, 0, TAU));
        fl("#c79a72", () => c.ellipse(-0.23, 1.59, 0.2, 0.145, 0.1, 0, TAU));
        fl("#7d4e33", () => c.ellipse(-0.36, 1.12 - s * 0.05, 0.36, 0.14, 2.75, 0, TAU));
        if (!u) {
          kreis(c, -0.4, 1.63, 0.06, "#1d0f18"); kreis(c, -0.1, 1.77, 0.042, "#1d0f18"); kreis(c, -0.115, 1.785, 0.014, "#ffffff");
          c.beginPath(); c.ellipse(-0.28, 1.49, 0.1, 0.055, 0, 0, TAU); c.fillStyle = "#8a1f2a"; c.fill();
          poly(c, [-0.35, 1.525, -0.32, 1.525, -0.335, 1.47], "#ffffff"); poly(c, [-0.24, 1.525, -0.21, 1.525, -0.225, 1.47], "#ffffff");
          for (const [a, b] of [[-0.7, 1.26], [-0.74, 1.6]]) for (let i = 0; i < 3; i += 1) poly(c, [a + i * 0.05, b - s * 0.05, a + i * 0.05 + 0.035, b - s * 0.05, a + i * 0.05 - 0.02, b + 0.09 - s * 0.05], "#fff3d8");
        }
      }
    });
  }

  // Die Wächte: eine erstarrte Welle aus Schnee, die nach vorn überhängt.
  function waechteBild(z) {
    if (z.bildW && z.bildM === view.m) return z.bildW;
    const L = z.x1 - z.x0, lift = z.art === "lift";
    const P = farben(1, stimmungBei(z.x0));
    const m = view.m, xa = -1.0, xb = L + 0.4, yb = 3.75;
    const c = leinwand((xb - xa) * m, (yb + 0.1) * m);
    const x = c.getContext("2d");
    x.setTransform(m, 0, 0, -m, -xa * m, yb * m);
    const form = () => {
      x.beginPath();
      x.moveTo(-0.55, 0.85);
      x.bezierCurveTo(-0.05, 0.98, 0.3, 1.45, 0.12, 2.1);
      x.bezierCurveTo(0.0, 2.45, -0.45, 2.42, -0.78, 2.18);
      x.bezierCurveTo(-0.78, 2.75, -0.32, 3.2, 0.3, 3.18);
      const n = 18;
      for (let i = 2; i <= n; i += 1) { const u = i / n; x.lineTo(u * L, kern.waechteHoch(z, z.x0 + u * L) + 0.06); }
      if (lift) x.lineTo(L + 0.02, 3.2);
      else x.quadraticCurveTo(L + 0.2, 1.05, L + 0.4, 0.98);
      x.lineTo(lift ? L + 0.02 : L + 0.4, lift ? 0 : 0.9);
      if (lift) x.lineTo(0.4, 0);
      x.lineTo(lift ? 0.4 : -0.55, 0.85);
      x.closePath();
    };
    form();
    const gr = x.createLinearGradient(0, 3.3, 0, 0.5);
    gr.addColorStop(0, "#ffffff");
    gr.addColorStop(0.5, P.g);
    gr.addColorStop(1, P.gd);
    x.fillStyle = gr;
    x.fill();
    x.save();
    form();
    x.clip();
    // Die Höhlung vorn im Schatten.
    x.beginPath(); x.moveTo(-0.9, 0.75); x.bezierCurveTo(-0.05, 0.98, 0.3, 1.45, 0.12, 2.1); x.bezierCurveTo(0.0, 2.45, -0.45, 2.42, -0.9, 2.1); x.bezierCurveTo(-0.2, 2.75, 0.75, 2.4, 0.72, 1.55); x.bezierCurveTo(0.7, 1.05, 0.3, 0.72, -0.9, 0.5); x.closePath();
    x.fillStyle = P.zu("alpD", "h1", 0.35); x.fill();
    x.lineCap = "round";
    for (let i = 0; i < 4; i += 1) { x.beginPath(); x.moveTo(0.55 + i * 0.28, 2.75 - i * 0.42); x.bezierCurveTo(L * 0.4, 2.85 - i * 0.44, L * 0.62, 2.2 - i * 0.4, L * 0.98, 1.6 - i * 0.36 + (lift ? 1.2 : 0)); x.lineWidth = 0.07; x.strokeStyle = P.al("alpD", 0.4); x.stroke(); }
    x.restore();
    x.lineJoin = "round";
    x.beginPath(); x.moveTo(-0.78, 2.18); x.bezierCurveTo(-0.78, 2.75, -0.32, 3.2, 0.3, 3.18);
    for (let i = 2; i <= 18; i += 1) x.lineTo(i / 18 * L, kern.waechteHoch(z, z.x0 + i / 18 * L) + 0.03);
    x.lineWidth = 0.09; x.strokeStyle = "#ffffff"; x.stroke();
    // Die Spitzen der Stangen schauen heraus.
    const n = z.schmal ? 1 : Math.max(1, Math.round(L / 1.9));
    for (let i = 0; i <= n; i += 1) { const u = lerp(0.12, L - 0.12, i / n), y = Math.max(1, kern.waechteHoch(z, z.x0 + u)) - 0.1, t = (lift ? 3.75 : 3.4); if (t > y) { x.fillStyle = "#2a1a30"; x.fillRect(u - 0.075, y, 0.15, t - y + 0.04); x.fillStyle = "#ff4a2e"; x.fillRect(u - 0.05, y, 0.1, t - y); oval(x, u, t + 0.04, 0.1, 0.06, 0, "#ffffff"); } }
    z.bildW = { c, ox: Math.round(xa * m), oy: Math.round(yb * m) };
    z.bildM = view.m;
    return z.bildW;
  }

  function eisvorhang() {
    return sprite("eis", -0.95, -0.1, 0.95, 4.9, (c) => {
      const f = () => { c.beginPath(); c.moveTo(-0.72, 4.85); c.lineTo(0.72, 4.85); c.lineTo(0.6, 3.3); c.lineTo(0.66, 1.7); c.lineTo(0.5, 0.75); c.lineTo(0.7, 0); c.lineTo(-0.7, 0); c.lineTo(-0.5, 0.8); c.lineTo(-0.62, 1.9); c.lineTo(-0.56, 3.2); c.closePath(); };
      f(); c.lineWidth = 0.13; c.strokeStyle = "#173a72"; c.stroke();
      const gr = c.createLinearGradient(-0.7, 0, 0.7, 0); gr.addColorStop(0, "#f2fdff"); gr.addColorStop(0.45, "#a4e4fa"); gr.addColorStop(1, "#4fa9e0"); c.fillStyle = gr; c.fill();
      c.save(); f(); c.clip();
      for (const [x, b, k] of [[-0.42, 0.16, "#ffffff"], [-0.12, 0.09, "#d8f6ff"], [0.14, 0.17, "#7fcdf0"], [0.42, 0.12, "#2f86c8"]]) { c.beginPath(); c.moveTo(x - b, 4.9); c.lineTo(x + b, 4.9); c.lineTo(x + b * 0.4, 2.2); c.lineTo(x + b * 0.8, 0); c.lineTo(x - b * 0.7, 0); c.lineTo(x - b * 0.2, 2.4); c.closePath(); c.fillStyle = k; c.globalAlpha = 0.75; c.fill(); }
      c.restore();
      for (const [x, l] of [[-0.86, 0.9], [0.84, 1.1], [-0.76, 0.5]]) poly(c, [x - 0.09, 4.85, x + 0.09, 4.85, x, 4.85 - l], "#c9f1ff");
    });
  }

  function lohnBild(art) {
    return sprite(`lohn${art}`, -0.55, -0.55, 0.55, 0.55, (c) => {
      const gr = c.createRadialGradient(0, 0, 0.05, 0, 0, 0.54);
      gr.addColorStop(0, art ? "rgba(190,245,255,0.95)" : "rgba(255,240,150,0.95)");
      gr.addColorStop(0.5, art ? "rgba(120,220,255,0.4)" : "rgba(255,225,90,0.42)");
      gr.addColorStop(1, art ? "rgba(120,220,255,0)" : "rgba(255,225,90,0)");
      c.fillStyle = gr;
      c.fillRect(-0.55, -0.55, 1.1, 1.1);
      if (art) { kristallForm(c, 0, 0, 0.36, "#1f5fae", 0.13); kristallForm(c, 0, 0, 0.36, "#ffffff", 0.065); kreis(c, 0, 0, 0.07, "#8fe9ff"); } else {
        c.save(); c.shadowBlur = 0; edelweissForm(c, 0, 0, 0.4, "#7a6a3a", "#7a6a3a"); c.restore();
        edelweissForm(c, 0, 0, 0.36, "#ffffff", "#e6ecdf");
        for (const [x, y] of [[0, 0], [0.07, 0.03], [-0.06, 0.05], [0.02, -0.07], [-0.05, -0.04]]) kreis(c, x, y, 0.045, "#ffc91f");
      }
    });
  }

  function frontBild(will) {
    return sprite(`front${will}`, -1.5, -1, 1.5, 11, (c) => {
      const f = will ? [170, 225, 255] : [255, 205, 90];
      const gr = c.createLinearGradient(-1.5, 0, 1.5, 0);
      gr.addColorStop(0, rgba(f, 0)); gr.addColorStop(0.42, rgba(f, 0.32)); gr.addColorStop(0.5, rgba([255, 255, 255], 0.85)); gr.addColorStop(0.58, rgba(f, 0.55)); gr.addColorStop(1, rgba(f, 0));
      c.fillStyle = gr; c.fillRect(-1.5, -1, 3, 12);
    });
  }
  function frontTafel(will) {
    return sprite(`fronttafel${will}`, -0.6, -0.1, 0.6, 3.7, (c) => {
      c.fillStyle = "#3a2438"; c.fillRect(-0.06, 0, 0.12, 2.7);
      kreis(c, 0, 3.05, 0.54, "#2a1a30"); kreis(c, 0, 3.05, 0.48, will ? "#1d3f96" : "#ff7a2e");
      if (will) kristallForm(c, 0, 3.05, 0.32, "#ffffff", 0.07);
      else { c.beginPath(); for (let i = 0; i < 8; i += 1) { const a = i / 8 * TAU; c.moveTo(Math.cos(a) * 0.24, 3.05 + Math.sin(a) * 0.24); c.lineTo(Math.cos(a) * 0.37, 3.05 + Math.sin(a) * 0.37); } c.lineWidth = 0.075; c.strokeStyle = "#ffe48a"; c.stroke(); kreis(c, 0, 3.05, 0.18, "#fff3b8"); }
    });
  }

  // ---------------------------------------------------------------------------
  // Der Vorrat: Kacheln und Himmel, gemalt, bevor man sie braucht
  // ---------------------------------------------------------------------------
  const vorrat = { weg: [new Map(), new Map()], fern: [new Map(), new Map()], nah: [new Map(), new Map()], himmel: [null, null], bald: [null, null], welt: null };
  function vorratLeeren() {
    for (const l of [vorrat.weg, vorrat.fern, vorrat.nah]) for (const m of l) m.clear();
    vorrat.himmel = [null, null];
    vorrat.bald = [null, null];
    sprites.clear();
  }
  function wegHolen(i, jahr) {
    let k = vorrat.weg[jahr].get(i);
    if (!k) { k = wegKachel(state.S.W, i, jahr); vorrat.weg[jahr].set(i, k); }
    return k;
  }
  function kachelHolen(art, i, jahr) {
    const M = vorrat[art][jahr];
    let k = M.get(i);
    if (!k) {
      k = art === "fern" ? fernKachel(i, jahr) : nahKachel(i, jahr);
      M.set(i, k);
    }
    return k;
  }
  // Der Himmel wandelt sich in Stufen – und immer nur in der Welle: Dort
  // fällt es nicht auf, und gemalt wird die nächste Stufe schon vorher.
  const himmelStufe = (x) => Math.round(stimmungBei(x) * 4) / 4;
  function himmelHolen(jahr) {
    if (!vorrat.himmel[jahr]) {
      const h = himmelSchritte(jahr, himmelStufe(state.S ? state.S.x : 0));
      for (const s of h.schritte) s();
      vorrat.himmel[jahr] = h;
    }
    return vorrat.himmel[jahr];
  }
  function himmelTausch(jahr) {
    const b = vorrat.bald[jahr];
    if (b && b.i >= b.schritte.length) { vorrat.himmel[jahr] = b; vorrat.bald[jahr] = null; }
  }
  // Je Bild höchstens eine Sache auf Vorrat malen.
  function vorratTakt() {
    if (!view.pw || !state.S || state.phase === "ende") return;
    // Solange die Welle läuft, hat das Bild genug zu tun.
    if (state.welle && state.zeit - state.welle.t0 < WELLE) return;
    const S = state.S;
    kern.weltBis(S.W, S.x + 60);
    const i0 = Math.floor((S.x - view.links) / KACH), i1 = Math.floor((S.x + view.pw / view.m) / KACH) + 1;
    for (const M of vorrat.weg) for (const k of M.keys()) if (k < i0 - 1) M.delete(k);
    const jetzt = state.bildJahr;
    for (let i = i0; i <= i1; i += 1) for (const j of [jetzt, 1 - jetzt]) if (!vorrat.weg[j].has(i)) { anwaermen(wegHolen(i, j).c); return; }
    for (const [art, F] of [["nah", NAH], ["fern", FERN]]) {
      const w = Math.round(F.b * F.u * view.m), px = S.x * F.p * view.m;
      const a = Math.floor(px / w) - 1, b = Math.floor((px + view.pw) / w) + 1;
      for (const M of vorrat[art]) for (const k of M.keys()) if (k < a - 1) M.delete(k);
      for (let i = a + 1; i <= b; i += 1) for (const j of [jetzt, 1 - jetzt]) if (!vorrat[art][j].has(i)) { anwaermen(kachelHolen(art, i, j)); return; }
    }
    for (const z of S.W.z) { if (z.x1 < S.x) continue; if (z.x0 > S.x + 22) break; if ((z.art === "waechte" || z.art === "lift") && !(z.bildW && z.bildM === view.m)) { anwaermen(waechteBild(z).c); return; } }
    for (const j of [1 - jetzt, jetzt]) {
      const soll = himmelStufe(S.x + 25);
      const h = vorrat.himmel[j];
      let b = vorrat.bald[j];
      if (h && h.n === soll) continue;
      if (!b || b.n !== soll) { b = himmelSchritte(j, soll); b.i = 0; vorrat.bald[j] = b; return; }
      if (b.i < b.schritte.length) { b.schritte[b.i](); b.i += 1; anwaermen(b.c); return; }
    }
  }
  // Vor dem ersten Bild: alles, was gleich zu sehen ist.
  function vorratFuellen() {
    if (vorrat.welt !== state.S.W) {
      vorrat.welt = state.S.W;
      for (const M of vorrat.weg) M.clear();
      // Ein neuer Lauf beginnt wieder am Mittag.
      for (const j of [0, 1]) { if (vorrat.himmel[j] && vorrat.himmel[j].n !== 0) vorrat.himmel[j] = null; vorrat.bald[j] = null; for (const a of ["fern", "nah"]) for (const k of vorrat[a][j].keys()) if (k > 6) vorrat[a][j].delete(k); }
    }
  }
