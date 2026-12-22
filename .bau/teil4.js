
  // ---------------------------------------------------------------------------
  // Der Weg: der Schnitt durch den Boden, je Kachel einmal für jede Jahreszeit
  // ---------------------------------------------------------------------------
  const ohneBoden = (z) => z && (kern.NASS[z.art] || z.art === "spalte");
  // Die Schichten folgen dem Gelände gemittelt – an einer Felsstufe liegen
  // sie versetzt wie an einer Verwerfung.
  const schichtBei = (W, x) => (kern.boden(W, x - 2.4) + kern.boden(W, x - 1.1) + kern.boden(W, x) + kern.boden(W, x + 1.1) + kern.boden(W, x + 2.4)) / 5;
  const SCHICHT = [[0.42, "e2", 0.1, 1.7, 0], [1.5, "e3", 0.2, 0.9, 2], [3.3, "e4", 0.3, 0.55, 4], [5.9, "e5", 0.35, 0.4, 1]];

  // Die Punkte einer Linie von xa bis xb, mit scharfen Kanten an den Stufen.
  function linie(W, xa, xb, f) {
    const o = [];
    const kn = [];
    for (let i = 1; i < W.kn.length; i += 1) {
      const a = W.kn[i - 1], b = W.kn[i];
      if (b.x > xa && b.x < xb && b.x - a.x < 1e-6 && Math.abs(a.y - b.y) > 0.01) kn.push(b.x);
    }
    let k = 0;
    for (let x = xa; x < xb + 0.06; x += 0.125) {
      while (k < kn.length && kn[k] <= x) { o.push(kn[k] - 1e-4, f(kn[k] - 1e-4), kn[k] + 1e-5, f(kn[k] + 1e-5)); k += 1; }
      o.push(x, f(x));
    }
    return o;
  }
  function flaeche(c, pts, unten, farbe) {
    c.beginPath();
    c.moveTo(pts[0], unten);
    for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.lineTo(pts[pts.length - 2], unten);
    c.closePath();
    c.fillStyle = farbe;
    c.fill();
  }

  // Was im Boden steckt – alle anderthalb Meter vielleicht etwas.
  function imBoden(c, W, xa, xb, P) {
    const jahr = P.jahr;
    for (let k = Math.floor(xa / 1.5) - 1; k <= Math.ceil(xb / 1.5) + 1; k += 1) {
      const r = kern.wuerfel(kern.saatFuer(W.saat, 70000 + k));
      const x = (k + 0.2 + 0.6 * r()) * 1.5;
      const z = kern.dingBei(W, x);
      const frei = !ohneBoden(z) && !ohneBoden(kern.dingBei(W, x - 1)) && !ohneBoden(kern.dingBei(W, x + 1));
      const s0 = schichtBei(W, x);
      // Steine in jeder Schicht.
      for (let i = 0; i < 6; i += 1) {
        const d = 0.6 + r() * Math.min(10, view.tief), sx = x + (r() - 0.5) * 1.4, s = 0.07 + r() * 0.17, t = r();
        if (!frei && d < 3) continue;
        const sy = s0 - d;
        poly(c, [sx - s, sy, sx - s * 0.5, sy + s * 0.7, sx + s * 0.6, sy + s * 0.62, sx + s, sy - s * 0.05, sx + s * 0.4, sy - s * 0.55, sx - s * 0.6, sy - s * 0.5], P.zu(d < 1.5 ? "e2" : d < 3.3 ? "e3" : "e4", t < 0.5 ? "fels" : "e5", t < 0.5 ? 0.3 : 0.45));
      }
      const was = r();
      if (frei && was < 0.17) {
        // Wurzeln.
        c.lineCap = "round";
        for (const q of [-0.35, 0, 0.3]) { c.beginPath(); c.moveTo(x, s0 - 0.05); c.quadraticCurveTo(x + q * 0.5, s0 - 0.5, x + q * 1.8, s0 - 0.95 - r() * 0.5); c.lineWidth = 0.05; c.strokeStyle = P.zu("e1", "fels", 0.35); c.stroke(); }
      } else if (frei && was < 0.5 && (k & 3) === 0) {
        // Ein Murmeltierbau: im Sommer leer mit Heu, im Winter schlafen sie.
        const by = s0 - 1.25;
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(x + 0.9, kern.boden(W, x + 0.9) - 0.02);
        c.quadraticCurveTo(x + 0.95, by + 0.35, x + 0.25, by);
        c.lineWidth = 0.26;
        c.strokeStyle = P.e5;
        c.stroke();
        oval(c, x, by, 0.62, 0.36, 0, P.e5);
        oval(c, x, by - 0.2, 0.48, 0.12, 0, jahr ? "#a98a5a" : "#e0b04a");
        if (jahr) for (const q of [-0.2, 0.18]) murmeltier(c, x + q, by - 0.1, 0.21, true);
        else murmeltier(c, x - 0.12, by - 0.13, 0.24, false);
      } else if (was < 0.42 && view.tief > 2.4) {
        ammonit(c, x, s0 - 2.1 - r() * 1.2, 0.24 + r() * 0.12, P);
      } else if (was < 0.55 && view.tief > 4.5) {
        kristalle(c, x, s0 - 4.3 - r() * 2.2, 0.7 + r() * 0.35, P, r);
      } else if (was < 0.63 && view.tief > 6) {
        skelett(c, x, s0 - 6.6 - r() * 0.8, P);
      } else if (was < 0.7 && view.tief > 5.5) {
        stollen(c, x, s0 - 5.4 - r() * 2.4, P);
      } else if (frei && was > 0.9 && was < 0.95 && !jahr) {
        c.lineCap = "round";
        c.beginPath();
        c.moveTo(x - 0.25, s0 - 0.72);
        c.bezierCurveTo(x - 0.1, s0 - 0.5, x, s0 - 0.95, x + 0.25, s0 - 0.68);
        c.lineWidth = 0.07;
        c.strokeStyle = "#ff9d8a";
        c.stroke();
      }
    }
  }
  function murmeltier(c, x, y, s, schlaeft) {
    oval(c, x, y, s, s * 0.72, 0, "#a0683c");
    if (schlaeft) {
      kreis(c, x - s * 0.5, y + s * 0.08, s * 0.42, "#8a5630");
      c.beginPath(); c.arc(x - s * 0.55, y + s * 0.1, s * 0.13, Math.PI, TAU); c.lineWidth = s * 0.09; c.strokeStyle = "#2a1712"; c.stroke();
    } else {
      kreis(c, x - s * 0.55, y + s * 0.75, s * 0.42, "#a0683c");
      kreis(c, x - s * 0.7, y + s * 0.82, s * 0.09, "#1d0f0c");
      kreis(c, x - s * 0.95, y + s * 0.7, s * 0.08, "#1d0f0c");
      kreis(c, x - s * 0.35, y + s * 1.14, s * 0.13, "#8a5630");
    }
  }
  function ammonit(c, x, y, s, P) {
    kreis(c, x, y, s, P.zu("fels", "e3", 0.25));
    c.beginPath();
    for (let a = 0; a < 15; a += 0.4) { const q = s * (1 - a / 16); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    c.lineWidth = s * 0.12;
    c.strokeStyle = P.e4;
    c.stroke();
  }
  // Eine Druse: aussen Stein, innen dunkel, von oben und unten Kristalle.
  function kristalle(c, x, y, s, P, r) {
    const F = P.jahr ? ["#7fe9ff", "#e2fdff", "#2f8fd8"] : ["#c98bff", "#ffdcff", "#7435c9"];
    oval(c, x, y, s * 1.22, s * 0.86, 0, P.zu("e4", "fels", 0.42));
    oval(c, x, y, s * 1.1, s * 0.74, 0, P.zu("e5", "e4", 0.1));
    oval(c, x, y - s * 0.06, s * 0.95, s * 0.6, 0, rgba(misch(zahlVon(F[2]), [10, 6, 30], 0.72)));
    c.save();
    c.beginPath(); c.ellipse(x, y, s * 1.06, s * 0.71, 0, 0, TAU); c.clip();
    const nadel = (bx, by, w, l, b) => {
      const ca = Math.cos(w), sa = Math.sin(w), nx = -sa * b, ny = ca * b, ex = bx + ca * l, ey = by + sa * l;
      poly(c, [bx + nx, by + ny, ex + nx, ey + ny, ex + ca * b * 1.3, ey + sa * b * 1.3, ex - nx, ey - ny, bx - nx, by - ny], F[0]);
      poly(c, [bx, by, ex + nx * 0.1, ey + ny * 0.1, ex + ca * b * 1.3, ey + sa * b * 1.3, ex - nx, ey - ny, bx - nx, by - ny], F[2]);
      poly(c, [bx + nx, by + ny, ex + nx, ey + ny, ex + nx * 0.55, ey + ny * 0.55, bx + nx * 0.55, by + ny * 0.55], F[1]);
    };
    for (let i = 0; i < 6; i += 1) { const q = (i - 2.5) / 2.5; nadel(x + q * s * 0.75, y - s * (0.74 - 0.26 * q * q), Math.PI / 2 - q * 0.75 + (r() - 0.5) * 0.3, s * (0.38 + 0.4 * r()), s * (0.07 + 0.03 * r())); }
    for (let i = 0; i < 3; i += 1) { const q = (i - 1) / 1.4; nadel(x + q * s * 0.8, y + s * (0.74 - 0.25 * q * q), -Math.PI / 2 + q * 0.5, s * (0.16 + 0.2 * r()), s * 0.06); }
    c.restore();
  }
  function skelett(c, x, y, P) {
    const f = P.zu("fels", "alpS", 0.45);
    c.lineCap = "round";
    c.lineJoin = "round";
    strich(c, [x - 1.2, y + 0.1, x - 0.5, y + 0.28, x + 0.2, y + 0.24, x + 0.8, y - 0.02, x + 1.3, y - 0.05], 0.09, f);
    for (let i = 0; i < 7; i += 1) { c.beginPath(); c.arc(x - 0.35 + i * 0.13, y + 0.06, 0.22 - Math.abs(i - 3) * 0.018, -0.3, Math.PI * 0.62); c.lineWidth = 0.045; c.strokeStyle = f; c.stroke(); }
    poly(c, [x - 1.85, y + 0.08, x - 1.3, y + 0.34, x - 1.1, y + 0.12, x - 1.25, y - 0.05, x - 1.8, y - 0.02], f);
    kreis(c, x - 1.36, y + 0.17, 0.06, P.e5);
    for (const [a, b] of [[-0.4, -0.5], [0.45, -0.52]]) strich(c, [x + a, y + 0.1, x + a + 0.1, y + b * 0.5, x + a - 0.05, y + b], 0.07, f);
  }
  function stollen(c, x, y, P) {
    // Ein Stollen mit Laterne – jemand hat hier Kristalle gesucht.
    rund(c, x - 0.8, y - 0.45, 1.6, 0.95, [0.1, 0.1, 0.45, 0.45], P.e5);
    kreis(c, x + 0.25, y + 0.1, 0.42, P.al("licht", 0.16));
    kreis(c, x + 0.25, y + 0.1, 0.24, P.al("licht", 0.3));
    c.fillStyle = "#5a3a2a";
    c.fillRect(x - 0.72, y - 0.45, 0.09, 0.85); c.fillRect(x + 0.63, y - 0.45, 0.09, 0.85); c.fillRect(x - 0.78, y + 0.36, 1.56, 0.09);
    c.fillStyle = P.licht; c.fillRect(x + 0.19, y + 0.02, 0.12, 0.17);
    strich(c, [x - 0.35, y - 0.42, x - 0.05, y + 0.05], 0.05, "#a8794a");
    c.beginPath(); c.arc(x - 0.1, y - 0.1, 0.24, 0.35, 1.75); c.lineWidth = 0.06; c.strokeStyle = "#cfd6e6"; c.stroke();
  }

  // Die Schneestange: Sie zeigt im Sommer, wo im Winter die Wächte liegt.
  function stange(c, x, y, h, P) {
    c.fillStyle = "#2a1a30";
    c.fillRect(x - 0.075, y, 0.15, h + 0.04);
    for (let i = 0; i * 0.42 < h - 0.05; i += 1) { c.fillStyle = i % 2 ? "#ffffff" : "#ff4a2e"; c.fillRect(x - 0.05, y + i * 0.42, 0.1, Math.min(0.42, h - i * 0.42)); }
    if (P.jahr) oval(c, x, y + h + 0.05, 0.1, 0.06, 0, "#ffffff");
  }
  function tafel(c, x, y, h, zeichen, P) {
    c.fillStyle = "#5a3826";
    c.fillRect(x - 0.045, y, 0.09, h);
    c.save();
    c.translate(x, y + h);
    zeichen(c);
    c.restore();
    if (P.jahr) { c.fillStyle = "#ffffff"; c.beginPath(); c.roundRect(x - 0.33, y + h + 0.24, 0.66, 0.11, 0.05); c.fill(); }
  }
  const gelb = (c) => { rund(c, -0.36, -0.28, 0.72, 0.56, 0.06, "#2a1a20"); rund(c, -0.32, -0.24, 0.64, 0.48, 0.04, "#ffd23f"); };

  // Alles Feste an einem Ding – in beiden Jahreszeiten an derselben Stelle.
  function malDing(c, W, z, P) {
    const jahr = P.jahr, b = z.b, sch = jahr ? K.SCHNEE : 0;
    const L = z.x1 - z.x0;
    if (kern.NASS[z.art]) {
      const bach = z.art === "bach";
      const tief = bach ? 1.05 : Math.min(2.4, 0.75 + L * 0.27);
      const e = (x) => glatt((x - z.x0) / Math.min(1.1, L * 0.4)) * glatt((z.x1 - x) / Math.min(1.1, L * 0.4));
      const B = (x) => kern.boden(W, clamp(x, z.x0 + 0.01, z.x1 - 0.01));
      const grundL = [], obenL = [];
      const n = Math.max(12, Math.ceil(L * 5));
      for (let i = 0; i <= n; i += 1) { const x = lerp(z.x0, z.x1, i / n); grundL.push(x, B(x) - tief * e(x)); }
      const spiegel = jahr ? K.EIS : -0.12;
      for (let i = n; i >= 0; i -= 1) { const x = lerp(z.x0, z.x1, i / n); obenL.push(x, B(x) + spiegel); }
      c.beginPath();
      c.moveTo(grundL[0], grundL[1]);
      for (let i = 2; i < grundL.length; i += 2) c.lineTo(grundL[i], grundL[i + 1]);
      for (let i = 0; i < obenL.length; i += 2) c.lineTo(obenL[i], obenL[i + 1]);
      c.closePath();
      const my = bach ? (z.b + z.bu) / 2 : b;
      const gr = c.createLinearGradient(0, my + spiegel, 0, my - tief - (bach ? 1 : 0));
      if (jahr) { gr.addColorStop(0, "#2c6bb0"); gr.addColorStop(1, "#122a5e"); } else { gr.addColorStop(0, "#35d3df"); gr.addColorStop(0.35, "#16a3c4"); gr.addColorStop(1, "#0c5f97"); }
      c.fillStyle = gr;
      c.fill();
      c.lineJoin = "round";
      strich(c, grundL, 0.12, jahr ? "#51548f" : "#ecd097");
      const r = kern.wuerfel(z.bild + 5);
      // Fische.
      if (!bach) for (let i = 0; i < Math.min(3, Math.ceil(L / 2.4)); i += 1) {
        const x = z.x0 + 1 + r() * Math.max(0.1, L - 2), y = b - 0.5 - r() * Math.max(0.05, tief - 1), s = 0.2 + r() * 0.08, v = r() < 0.5 ? 1 : -1;
        const f = jahr ? "#6fa3dc" : i % 2 ? "#ffd23f" : "#ff7a4a";
        oval(c, x, y, s, s * 0.45, 0, f);
        poly(c, [x - v * s * 0.8, y, x - v * s * 1.5, y + s * 0.45, x - v * s * 1.5, y - s * 0.45], f);
        kreis(c, x + v * s * 0.6, y + s * 0.1, s * 0.09, "#10203a");
      }
      if (jahr) {
        // Das Eis: dick, hell, mit Rissen und einem Glanz obendrauf.
        const eis = [];
        for (let i = 0; i < obenL.length; i += 2) eis.push(obenL[i], obenL[i + 1]);
        for (let i = 0; i <= n; i += 1) { const x = lerp(z.x0, z.x1, i / n); eis.push(x, B(x) + K.EIS - 0.62 - 0.18 * Math.sin(x * 3.1) * e(x)); }
        poly(c, eis, "#a9e6f7");
        const unten = [];
        for (let i = 0; i <= n; i += 1) { const x = lerp(z.x0, z.x1, i / n); unten.push(x, B(x) + K.EIS - 0.16); }
        for (let i = n; i >= 0; i -= 1) { const x = lerp(z.x0, z.x1, i / n); unten.push(x, B(x) + K.EIS - 0.62 - 0.18 * Math.sin(x * 3.1) * e(x)); }
        poly(c, unten, "#6cc4e6");
        c.lineCap = "round";
        for (let i = 0; i < L * 0.9; i += 1) { const x = z.x0 + 0.3 + r() * (L - 0.6), y = B(x) + K.EIS; strich(c, [x, y - 0.05, x + 0.14 - r() * 0.28, y - 0.25, x + 0.2 - r() * 0.4, y - 0.5], 0.03, "rgba(255,255,255,0.85)"); }
        const kante = [];
        for (let i = 0; i <= n; i += 1) { const x = lerp(z.x0, z.x1, i / n); kante.push(x, B(x) + K.EIS - 0.04); }
        strich(c, kante, 0.09, "#ffffff");
      } else {
        const welle = [];
        for (let i = 0; i <= n * 2; i += 1) { const x = lerp(z.x0 + 0.05, z.x1 - 0.05, i / n / 2); welle.push(x, B(x) - 0.12 + 0.035 * Math.sin(x * 5)); }
        strich(c, welle, 0.09, "#e9fdff");
        c.lineCap = "round";
        for (let i = 0; i < L * 0.7; i += 1) { const x = z.x0 + 0.5 + r() * Math.max(0.1, L - 1.6); strich(c, [x, B(x) - 0.32 - r() * 0.25, x + 0.3 + r() * 0.5, B(x + 0.5) - 0.32 - r() * 0.2], 0.045, "rgba(255,255,255,0.55)"); }
        // Schilf am Ufer.
        for (const [x, v] of [[z.x0 + 0.12, 1], [z.x1 - 0.12, -1]]) for (let i = 0; i < 4; i += 1) { const h = 0.45 + r() * 0.4; c.beginPath(); c.moveTo(x + v * i * 0.09, b - 0.3); c.quadraticCurveTo(x + v * i * 0.09, b + h * 0.5, x + v * (i * 0.13 - 0.12), b + h); c.lineWidth = 0.05; c.strokeStyle = P.gd; c.stroke(); if (i % 2) oval(c, x + v * (i * 0.13 - 0.12), b + h, 0.045, 0.12, 0, "#8a4b2a"); }
      }
      // Die Buckel: im Sommer Steine im Bach, im Winter Schneehügel.
      for (const h of z.buckel || []) {
        const y = B(h);
        if (jahr) {
          c.beginPath(); c.ellipse(h, y + K.EIS - 0.05, 0.52, K.BUCKEL + 0.1, 0, 0, Math.PI); c.fillStyle = "#ffffff"; c.fill();
          c.beginPath(); c.moveTo(h + 0.52, y + K.EIS - 0.05); c.ellipse(h, y + K.EIS - 0.05, 0.52, K.BUCKEL + 0.1, 0, 0, Math.PI * 0.42); c.quadraticCurveTo(h + 0.1, y + K.EIS + 0.15, h - 0.1, y + K.EIS - 0.05); c.closePath(); c.fillStyle = "#9fc0f0"; c.fill();
        } else { poly(c, [h - 0.42, y - 0.6, h - 0.36, y - 0.05, h - 0.08, y + 0.16, h + 0.26, y + 0.06, h + 0.42, y - 0.6], P.fels); poly(c, [h + 0.05, y - 0.6, h + 0.02, y + 0.12, h + 0.26, y + 0.06, h + 0.42, y - 0.6], P.felsD); }
      }
      return;
    }
    if (z.art === "spalte") {
      const unten = b - view.tief - 5;
      const r = kern.wuerfel(z.bild + 9);
      const li = [z.x0, b + (jahr ? 0.3 : 0)], re = [z.x1, b + (jahr ? 0.3 : 0)];
      for (let y = b - 0.6; y > unten; y -= 0.7) { const q = Math.min(1, (b - y) / 9); li.push(z.x0 + 0.05 + L * 0.2 * q + r() * 0.22, y); re.push(z.x1 - 0.05 - L * 0.2 * q - r() * 0.22, y); }
      const rueck = []; for (let i = re.length - 2; i >= 0; i -= 2) rueck.push(re[i], re[i + 1]);
      const gr = c.createLinearGradient(0, b, 0, b - Math.min(9, view.tief));
      if (jahr) { gr.addColorStop(0, "#3f74c4"); gr.addColorStop(0.5, "#16306e"); gr.addColorStop(1, "#070c26"); } else { gr.addColorStop(0, "#6a4a66"); gr.addColorStop(0.45, "#3a2350"); gr.addColorStop(1, "#160c26"); }
      poly(c, [...li, ...rueck]);
      c.fillStyle = gr;
      c.fill();
      c.lineJoin = "round";
      strich(c, li, 0.12, jahr ? "#b4e6fb" : P.felsD);
      strich(c, re, 0.12, jahr ? "#8accf0" : P.fels);
      if (!jahr) {
        // Tief unten rauscht ein Wildbach.
        c.save();
        poly(c, [...li, ...rueck]);
        c.clip();
        const w = [z.x0 - 0.5, b - 14, z.x0 - 0.5, b - 6.6];
        for (let x = z.x0; x <= z.x1 + 0.2; x += 0.1) w.push(x, b - 6.6 + 0.09 * Math.sin(x * 6.3));
        poly(c, [...w, z.x1 + 0.5, b - 14], "#2584b4");
        strich(c, w.slice(4), 0.1, "#d8fbff");
        for (let i = 0; i < 5; i += 1) { const x = z.x0 + L * (0.22 + 0.13 * i), y = b - 7 - r() * 1.2; strich(c, [x, y, x + 0.35, y], 0.05, "rgba(180,240,250,0.7)"); }
        c.restore();
      } else {
        // Die Schneebrücke mit Eiszapfen darunter.
        const o = [];
        for (let i = 0; i <= 16; i += 1) o.push(lerp(z.x0 - 0.5, z.x1 + 0.5, i / 16), b + K.SCHNEE + 0.012);
        for (let i = 16; i >= 0; i -= 1) o.push(lerp(z.x0 - 0.5, z.x1 + 0.5, i / 16), b + 0.12 + 0.4 * Math.sin((i / 16) * Math.PI));
        poly(c, o, "#ffffff");
        const u = [];
        for (let i = 0; i <= 16; i += 1) u.push(lerp(z.x0 - 0.5, z.x1 + 0.5, i / 16), b + 0.34 + 0.4 * Math.sin((i / 16) * Math.PI));
        for (let i = 16; i >= 0; i -= 1) u.push(lerp(z.x0 - 0.5, z.x1 + 0.5, i / 16), b + 0.12 + 0.4 * Math.sin((i / 16) * Math.PI));
        poly(c, u, "#a8c6f4");
        for (let i = 1; i < 9; i += 1) { const x = lerp(z.x0, z.x1, i / 9), y = b + 0.16 + 0.4 * Math.sin((i / 9) * Math.PI); poly(c, [x - 0.06, y, x + 0.06, y, x, y - 0.25 - r() * 0.45], "#c9f1ff"); }
      }
      return;
    }
    if (z.art === "stufe") {
      // Die Felswand.
      const h = z.hoch, y0 = b - h;
      const r = kern.wuerfel(z.bild + 3);
      const x = z.x0, top = jahr ? 0.04 : -0.16;
      // Drei Bänke Fels, nach hinten in die Erde verzahnt: vorn hell, dann im Schatten.
      const zack = (x1, f) => {
        const p = [x, y0 - 0.9];
        const nn = 5;
        for (let i = 0; i <= nn; i += 1) p.push(x + 0.035 * ((i % 2) * 2 - 1), lerp(y0 - 0.7, b + top, i / nn));
        for (let i = 7; i >= 0; i -= 1) p.push(x + x1 * (0.72 + 0.28 * ((i * 37) % 10) / 10) + (i % 2 ? 0.16 : -0.1), lerp(y0 - 0.9, b + top, Math.min(1, i / 7)));
        poly(c, p, f);
      };
      zack(1.75, P.zu("felsD", "e3", 0.55));
      zack(1.15, P.felsD);
      zack(0.5, P.fels);
      for (let i = 0; i < 2 + h * 1.5; i += 1) { const y = y0 + h * (0.06 + 0.84 * r()), l = 0.25 + r() * 0.6; strich(c, [x + 0.02, y, x + l * 0.5, y - 0.05, x + l, y + 0.03], 0.045, P.zu("felsD", "e5", 0.4)); }
      strich(c, [x, y0 - 0.02, x - 0.02, y0 + h * 0.4, x + 0.02, b + top], 0.08, jahr ? "#d9f4ff" : P.hell("fels", 0.55));
      if (!z.amLift) {
        // Der gelbe Wegweiser davor: hinauf!
        tafel(c, x - 1.55, y0 + sch, 1.15, (q) => { gelb(q); poly(q, [-0.2, -0.16, -0.08, -0.16, 0.08, 0.0, 0.17, -0.08, 0.17, 0.15, -0.06, 0.15, 0.0, 0.07, -0.2, -0.13], "#2a1a20"); }, P);
      }
      return;
    }
    if (z.art === "waechte" || z.art === "lift") {
      const n = z.schmal ? 1 : Math.max(1, Math.round(L / 1.9));
      const hoch = z.art === "lift" ? 3.75 : 3.4;
      for (let i = 0; i <= n; i += 1) stange(c, lerp(z.x0 + 0.12, z.x1 - 0.12, i / n), b, hoch, P);
      if (!jahr) {
        // Im Sommer: ein Rest Altschnee und Schmelzwasser.
        const u = [];
        for (let i = 0; i <= 10; i += 1) u.push(lerp(z.x0 + 0.25, z.x1 - 0.35, i / 10), b + 0.03 + 0.13 * Math.sin((i / 10) * Math.PI) * (0.8 + 0.3 * Math.sin(i * 2)));
        flaeche(c, u, b - 0.06, "#ffffff");
        strich(c, [z.x0 + 0.3, b - 0.05, z.x1 - 0.2, b - 0.05], 0.06, "#7fe3ee");
        if (z.art === "lift") for (let i = 0; i < 3; i += 1) { const y = b + 0.9 + i * 0.75, x = (z.x0 + z.x1) / 2; poly(c, [x - 0.24, y, x, y + 0.22, x + 0.24, y, x + 0.24, y + 0.16, x, y + 0.38, x - 0.24, y + 0.16], "rgba(255,255,255,0.75)"); }
      }
      return;
    }
    if (z.art === "kuehe") {
      // Die Weide: Zaun, Brunnentrog und das Schild – das sieht man auch im Schnee.
      const n = Math.max(2, Math.round(L / 1.25));
      for (let i = 0; i <= n; i += 1) { const x = lerp(z.x0, z.x1, i / n); rund(c, x - 0.055, b - 0.05, 0.11, 1.32, 0.04, jahr ? "#54407a" : "#a5683a"); if (jahr) oval(c, x, b + 1.29, 0.1, 0.06, 0, "#ffffff"); }
      c.fillStyle = jahr ? "#54407a" : "#a5683a";
      for (const h of [0.5, 0.95, 1.17]) if (h > sch) c.fillRect(z.x0, b + h - 0.04, L, 0.08);
      if (jahr) { c.fillStyle = "#ffffff"; c.fillRect(z.x0, b + 1.2, L, 0.05); }
      tafel(c, z.x0 - 0.12, b, 2.25, (q) => { gelb(q); kuhZeichen(q); }, P);
      return;
    }
    if (z.art === "fuder") {
      // Die Heutriste steht um ihre Stange – die bleibt das ganze Jahr.
      const x = (z.x0 + z.x1) / 2;
      c.fillStyle = "#6b4226";
      c.fillRect(x - 0.07, b, 0.14, 3.45);
      kreis(c, x, b + 3.5, 0.11, jahr ? "#ffffff" : "#6b4226");
      if (jahr) { for (const q of [-0.5, -0.2, 0.25, 0.55]) strich(c, [x + q, b + 0.95, x + q * 1.35, b + 1.2 + Math.abs(q) * 0.1], 0.05, "#d8a53c"); oval(c, x, b + 1.02, 0.75, 0.12, 0, "#ffffff"); }
      return;
    }
    if (z.art === "baer") {
      for (const x of [z.x0 - 0.4]) tafel(c, x, b, 2.05, (q) => { gelb(q); kreis(q, 0, -0.05, 0.1, "#2a1a20"); for (const [u, v] of [[-0.14, 0.06], [-0.05, 0.12], [0.05, 0.12], [0.14, 0.06]]) kreis(q, u, v, 0.045, "#2a1a20"); }, P);
      return;
    }
    if (z.art === "ski") {
      // Das Tor der Skischule: im Sommer stehen nur die Pfosten und die Kegel.
      const top = b + 3.15;
      for (const x of [z.x0 + 0.05, z.x1 - 0.05]) { rund(c, x - 0.06, b, 0.12, 3.25, 0.03, jahr ? "#3f3a78" : "#7a4a30"); if (jahr) oval(c, x, b + 3.27, 0.11, 0.06, 0, "#ffffff"); }
      const F = ["#ff4a2e", "#ffd23f", "#2fb5e8", "#ffffff"];
      const n = Math.max(4, Math.round(L / 0.55));
      c.lineWidth = 0.04;
      c.strokeStyle = "#3a2438";
      c.beginPath();
      for (let i = 0; i <= 20; i += 1) c.lineTo(lerp(z.x0, z.x1, i / 20), top - 0.35 * Math.sin((i / 20) * Math.PI));
      c.stroke();
      for (let i = 0; i < n; i += 1) { const q = (i + 0.5) / n, x = lerp(z.x0, z.x1, q), y = top - 0.35 * Math.sin(q * Math.PI); poly(c, [x - 0.15, y, x + 0.15, y, x, y - 0.32], F[i % 4]); }
      if (!jahr) for (let x = z.x0 + 0.7; x < z.x1 - 0.4; x += 0.95) { poly(c, [x - 0.12, b, x + 0.12, b, x + 0.03, b + 0.34, x - 0.03, b + 0.34], "#ff7a2e"); c.fillStyle = "#ffffff"; c.fillRect(x - 0.075, b + 0.13, 0.15, 0.07); }
      return;
    }
    if (z.art === "vorhang") {
      // Der Überhang: Von ihm fällt das Wasser – oder hängt das Eis.
      const x = z.m, y = b + 4.7;
      poly(c, [x - 1.7, y + 1.35, x - 1.25, y + 0.35, x - 0.85, y + 0.02, x + 0.85, y, x + 1.4, y + 0.3, x + 1.95, y + 1.4, x + 0.9, y + 1.75, x - 0.7, y + 1.7], P.fels);
      poly(c, [x + 0.2, y + 0.01, x + 0.85, y, x + 1.4, y + 0.3, x + 1.95, y + 1.4, x + 0.9, y + 1.75, x + 0.45, y + 0.9], P.felsD);
      if (jahr) poly(c, [x - 1.7, y + 1.33, x - 0.7, y + 1.68, x + 0.9, y + 1.73, x + 1.95, y + 1.38, x + 1.2, y + 1.95, x - 0.3, y + 2.02, x - 1.3, y + 1.7], "#ffffff");
      else { poly(c, [x - 1.72, y + 1.33, x - 0.7, y + 1.68, x + 0.9, y + 1.73, x + 1.97, y + 1.38, x + 1.1, y + 1.87, x - 0.4, y + 1.9], P.g); c.beginPath(); c.ellipse(x, b - 0.02, 1.0, 0.14, 0, 0, TAU); c.fillStyle = "#3fcbe0"; c.fill(); }
      return;
    }
    if (z.art === "galerie") {
      const xa = z.x0 - 0.12, xb = z.x1 + 0.12, d = b + K.DECKE;
      const stein = jahr ? "#8f97d0" : "#d6c0a2", dunkel = jahr ? "#4a4f94" : "#8a6a72", innen = jahr ? "#2c3170" : "#5a3f58";
      // Die Rückwand, mit offenen Bögen zum Tal.
      c.fillStyle = innen;
      const n = Math.max(1, Math.round(L / 1.7));
      c.beginPath();
      c.rect(xa + 0.1, b, xb - xa - 0.2, K.DECKE);
      for (let i = 0; i < n; i += 1) { const u = lerp(z.x0 + 0.25, z.x1 - 0.25, (i + 0.5) / n), w = (L - 0.5) / n * 0.36; c.moveTo(u - w, b + 0.72); c.lineTo(u - w, b + 1.45); c.arc(u, b + 1.45, w, Math.PI, 0, true); c.lineTo(u + w, b + 0.72); c.closePath(); }
      c.fill("evenodd");
      if (jahr) {
        // Voller Schnee: Hier geht nichts.
        const u = [];
        for (let i = 0; i <= 14; i += 1) u.push(lerp(z.x0 + 0.02, z.x1 - 0.02, i / 14), b + 1.75 + 0.14 * Math.sin(i * 1.3) - (i === 0 || i === 14 ? 0.3 : 0));
        flaeche(c, u, b, "#dbe8ff");
        poly(c, [z.x0 + 0.02, b + 1, z.x0 + 0.02, b + 1.45, z.x0 + 0.5, b + 1.2, z.x0 + 0.9, b + 1], "#ffffff");
        for (let x = z.x0 + 0.2; x < z.x1 - 0.1; x += 0.3) poly(c, [x - 0.07, d, x + 0.07, d, x, d - 0.2 - 0.18 * Math.abs(Math.sin(x * 7))], "#c9f1ff");
      }
      for (const x of [z.x0 + 0.02, z.x1 - 0.26]) { c.fillStyle = x < z.x0 + 1 ? stein : dunkel; c.fillRect(x, d - 0.32, 0.24, 0.32); }
      poly(c, [xa - 0.18, d, xb + 0.18, d, xb + 0.18, d + 0.42, xa - 0.05, d + 0.42, xa - 0.18, d + 0.3], stein);
      c.fillStyle = dunkel;
      c.fillRect(xa - 0.18, d, xb - xa + 0.36, 0.11);
      const top = [];
      for (let i = 0; i <= 12; i += 1) top.push(lerp(xa - 0.2, xb + 0.2, i / 12), d + 0.42 + (jahr ? 0.34 : 0.1) + (jahr ? 0.07 : 0.04) * Math.sin(i * 1.7));
      flaeche(c, top, d + 0.38, jahr ? "#ffffff" : P.g);
      return;
    }
  }
  function kuhZeichen(c) {
    c.fillStyle = "#2a1a20";
    c.beginPath();
    c.roundRect(-0.2, -0.06, 0.32, 0.17, 0.04);
    c.rect(-0.18, -0.17, 0.045, 0.14);
    c.rect(-0.09, -0.17, 0.045, 0.14);
    c.rect(0.0, -0.17, 0.045, 0.14);
    c.rect(0.07, -0.17, 0.045, 0.14);
    c.roundRect(0.1, 0.0, 0.16, 0.13, 0.03);
    c.fill();
  }

  // Die Reichweite eines Dings nach links und rechts (m), fürs Malen.
  const RAND = 2.2;
  function wegKachel(W, i, jahr) {
    const x0 = i * KACH, x1 = x0 + KACH;
    const P = farben(jahr, stimmungBei(x0));
    let hoch = -1e9, tief = 1e9;
    for (let x = x0 - 0.5; x <= x1 + 0.5; x += 0.25) { const b = kern.boden(W, x); if (b > hoch) hoch = b; if (b < tief) tief = b; }
    // Welche Dinge hier hineinreichen, und wie hoch.
    const D = [];
    let ueber = jahr ? 1.5 : 0.75;
    for (const z of W.z) {
      if (z.x1 + RAND < x0) continue;
      if (z.x0 - RAND > x1) break;
      if (z.art === "front") continue;
      D.push(z);
      const h = { waechte: 3.6, lift: 4, kuehe: 2.8, fuder: 3.8, baer: 2.6, ski: 3.5, vorhang: 6.9, galerie: 3.4, stufe: 1.7, see: 1.4, bach: 1.7, spalte: 1.4 }[z.art] || 1;
      ueber = Math.max(ueber, z.b + h - hoch);
    }
    // Bis hinunter an den Bildrand – auch wenn die Kamera noch tiefer steht.
    for (let x = x0 - 13; x <= x1 + 13; x += 1) { const b = kern.boden(W, x); if (b < tief) tief = b; }
    const oben = hoch + ueber, unten = tief - view.tief - 0.8;
    const c = leinwand(KACH * view.m, (oben - unten) * view.m);
    const m = view.m;
    const oy = Math.round(oben * m);
    const x = c.getContext("2d");
    x.setTransform(m, 0, 0, -m, -x0 * m, oy);
    const boden = (u) => kern.boden(W, u);
    // Erde und Schichten.
    flaeche(x, linie(W, x0 - 0.2, x1 + 0.2, boden), unten - 1, P.e1);
    for (const [d, f, a, q, ph] of SCHICHT) {
      if (d > view.tief + 2) break;
      const pts = [];
      for (let u = x0 - 0.25; u <= x1 + 0.26; u += 0.25) pts.push(u, schichtBei(W, u) - d + a * Math.sin(u * q + ph) + a * 0.5 * Math.sin(u * q * 2.3 + ph * 2));
      flaeche(x, pts, unten - 1, P[f]);
      x.lineWidth = 0.05;
      x.strokeStyle = P.zu(f, "e1", 0.45);
      x.beginPath();
      for (let k = 0; k < pts.length; k += 2) x.lineTo(pts[k], pts[k + 1]);
      x.stroke();
    }
    imBoden(x, W, x0, x1, P);
    // Zuerst, was in den Boden geht (Fels, Becken, Spalten), dann die Decke
    // aus Gras oder Schnee, dann, was darauf steht.
    for (const z of D) if (z.art === "stufe") malDing(x, W, z, P);
    decke(x, W, x0, x1, P);
    for (const z of D) if (ohneBoden(z)) malDing(x, W, z, P);
    for (const z of D) if (!ohneBoden(z) && z.art !== "stufe") malDing(x, W, z, P);
    lohnSchatten(x, W, x0, x1, jahr);
    return { c, oy, hoch: c.height };
  }

  // Die Decke: im Sommer Gras und Blumen, im Winter ein Meter Schnee.
  function decke(c, W, x0, x1, P) {
    const jahr = P.jahr;
    // Stücke ohne Loch.
    const S = [];
    let a = x0 - 0.3;
    for (const z of W.z) {
      if (z.x1 < x0 - 0.3) continue;
      if (z.x0 > x1 + 0.3) break;
      if (!ohneBoden(z)) continue;
      if (z.x0 > a) S.push([a, z.x0]);
      a = Math.max(a, z.x1);
    }
    if (a < x1 + 0.3) S.push([a, x1 + 0.3]);
    for (const [p, q] of S) {
      if (q - p < 0.02) continue;
      const f = (u) => {
        const b = kern.boden(W, u);
        if (!jahr) return b;
        const z = kern.dingBei(W, u);
        return b + (z && z.art === "stufe" ? kern.schnee(W, u, z) : K.SCHNEE);
      };
      const L = linie(W, p, q, f);
      if (jahr) {
        const u = [];
        for (let i = 0; i < L.length; i += 2) u.push(L[i], kern.boden(W, L[i]) - 0.1 - 0.05 * Math.sin(L[i] * 4));
        c.beginPath();
        c.moveTo(L[0], L[1]);
        for (let i = 2; i < L.length; i += 2) c.lineTo(L[i], L[i + 1]);
        for (let i = u.length - 2; i >= 0; i -= 2) c.lineTo(u[i], u[i + 1]);
        c.closePath();
        c.fillStyle = P.gd;
        c.fill();
        // Der obere Teil heller, mit weichem Schattenrand.
        c.beginPath();
        c.moveTo(L[0], L[1]);
        for (let i = 2; i < L.length; i += 2) c.lineTo(L[i], L[i + 1]);
        for (let i = L.length - 2; i >= 0; i -= 2) { const t = L[i + 1] - kern.boden(W, L[i]); c.lineTo(L[i], L[i + 1] - t * (0.46 + 0.16 * Math.sin(L[i] * 1.7) + 0.07 * Math.sin(L[i] * 4.3))); }
        c.closePath();
        c.fillStyle = P.g;
        c.fill();
        c.lineJoin = "round";
        c.beginPath();
        for (let i = 0; i < L.length; i += 2) c.lineTo(L[i], L[i + 1] - 0.03);
        c.lineWidth = 0.07;
        c.strokeStyle = "#ffffff";
        c.stroke();
        // Was der Schnee zudeckt, schimmert durch: Grasbüschel, Steine.
        const r = kern.wuerfel(kern.saatFuer(W.saat, 81000 + Math.floor(p * 3)));
        for (let k = 0; k < (q - p) * 1.4; k += 1) { const u2 = p + r() * (q - p), y = f(u2) - 0.12 - r() * 0.5; c.fillStyle = "rgba(255,255,255,0.9)"; c.fillRect(u2, y, 0.035, 0.035); }
      } else {
        const u = [];
        for (let i = 0; i < L.length; i += 2) u.push(L[i], L[i + 1] - 0.2 - 0.09 * Math.abs(Math.sin(L[i] * 5.1)) - 0.05 * Math.sin(L[i] * 2.3));
        c.beginPath();
        c.moveTo(L[0], L[1] + 0.02);
        for (let i = 2; i < L.length; i += 2) c.lineTo(L[i], L[i + 1] + 0.02);
        for (let i = u.length - 2; i >= 0; i -= 2) c.lineTo(u[i], u[i + 1]);
        c.closePath();
        c.fillStyle = P.gd;
        c.fill();
        c.beginPath();
        c.moveTo(L[0], L[1] + 0.02);
        for (let i = 2; i < L.length; i += 2) c.lineTo(L[i], L[i + 1] + 0.02);
        for (let i = L.length - 2; i >= 0; i -= 2) c.lineTo(L[i], L[i + 1] - 0.09 - 0.035 * Math.sin(L[i] * 6));
        c.closePath();
        c.fillStyle = P.g;
        c.fill();
      }
    }
    if (jahr) return;
    // Halme und Blumen – niedrig, damit nichts wie ein Hindernis aussieht.
    c.lineCap = "round";
    for (let k = Math.floor((x0 - 0.4) / 0.21); k <= (x1 + 0.4) / 0.21; k += 1) {
      const r = kern.wuerfel(kern.saatFuer(W.saat, 90000 + k));
      const u = k * 0.21 + r() * 0.16;
      const z = kern.dingBei(W, u);
      if (ohneBoden(z) || (z && (z.art === "galerie" || z.art === "waechte" || z.art === "lift"))) continue;
      const b = kern.boden(W, u);
      if (Math.abs(kern.boden(W, u + 0.1) - b) > 0.3 || Math.abs(kern.boden(W, u - 0.1) - b) > 0.3) continue;
      const h = 0.1 + r() * 0.13, was = r(), nei = (r() - 0.5) * 0.12;
      strich(c, [u, b - 0.02, u + nei, b + h], 0.035, r() < 0.5 ? P.g : P.gd);
      strich(c, [u + 0.05, b - 0.02, u + 0.05 - nei, b + h * 0.75], 0.03, P.gd);
      if (was < 0.3) {
        const f = BLUETEN[(r() * 5) | 0], y = b + h + 0.1;
        strich(c, [u, b, u + nei, y], 0.028, P.gd);
        if (was < 0.13) { for (let i = 0; i < 5; i += 1) kreis(c, u + nei + Math.cos(i * TAU / 5) * 0.05, y + Math.sin(i * TAU / 5) * 0.05, 0.038, f); kreis(c, u + nei, y, 0.028, f === "#ffd23f" ? "#ffffff" : "#ffd23f"); }
        else kreis(c, u + nei, y, 0.058, f);
      }
    }
  }

  // Was in der anderen Jahreszeit lockt, sieht man hier als blassen Umriss.
  function lohnSchatten(c, W, x0, x1, jahr) {
    for (const d of W.ding) {
      if (d.x < x0 - 0.6) continue;
      if (d.x > x1 + 0.6) break;
      if (d.art === jahr) continue;
      c.globalAlpha = jahr ? 0.5 : 0.55;
      if (d.art === 0) { kreis(c, d.x, d.y + 0.34, 0.3, "rgba(255,226,120,0.35)"); edelweissForm(c, d.x, d.y + 0.34, 0.2, "#e9f1ff", "#c9d8f6"); }
      else kristallForm(c, d.x, d.y, 0.3, "#ffffff", 0.045);
      c.globalAlpha = 1;
    }
  }
  function edelweissForm(c, x, y, s, f1, f2) {
    for (let l = 0; l < 2; l += 1) for (let i = 0; i < 7; i += 1) {
      const a = (i + l * 0.5) / 7 * TAU, r = s * (l ? 0.72 : 1);
      const px = x + Math.cos(a) * r * 0.55, py = y + Math.sin(a) * r * 0.55;
      oval(c, px, py, r * 0.52, r * 0.2, a, l ? f1 : f2);
    }
  }
  function kristallForm(c, x, y, s, farbe, breit) {
    c.lineCap = "round";
    c.lineWidth = breit;
    c.strokeStyle = farbe;
    c.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = i / 6 * TAU + Math.PI / 6, ca = Math.cos(a), sa = Math.sin(a);
      c.moveTo(x, y);
      c.lineTo(x + ca * s, y + sa * s);
      for (const q of [0.45, 0.72]) for (const v of [-1, 1]) {
        const b = a + v * 0.9;
        c.moveTo(x + ca * s * q, y + sa * s * q);
        c.lineTo(x + ca * s * q + Math.cos(b) * s * 0.26, y + sa * s * q + Math.sin(b) * s * 0.26);
      }
    }
    c.stroke();
  }
