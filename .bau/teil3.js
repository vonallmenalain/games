
  // ---------------------------------------------------------------------------
  // Die Bauten auf den Blättern (in Metern, y nach oben, null ist der Boden)
  // ---------------------------------------------------------------------------
  function turm(q, x, y0, b, h, art, wand, dach, licht, r, e = 1) {
    q.fillStyle = wand;
    q.fillRect(x - b / 2, y0, b, h);
    const o = y0 + h;
    if (art === "spitz") {
      eck(q, [x - b * 0.68, o - 0.02 * e, x + b * 0.68, o - 0.02 * e, x + b * 0.1, o + b * 1.75, x, o + b * 2.1, x - b * 0.1, o + b * 1.75], dach);
      q.fillRect(x - 0.012 * e, o + b * 2, 0.024 * e, 0.42 * e);
      const d = r() < 0.5 ? -1 : 1;
      eck(q, [x, o + b * 2 + 0.42 * e, x + d * 0.4 * e, o + b * 2 + 0.33 * e, x + d * 0.24 * e, o + b * 2 + 0.28 * e, x + d * 0.36 * e, o + b * 2 + 0.2 * e, x, o + b * 2 + 0.22 * e], dach);
    } else if (art === "zinne") {
      const n = Math.max(3, Math.round(b / (0.17 * e)) | 1);
      q.fillRect(x - b * 0.6, o - 0.08 * e, b * 1.2, 0.16 * e);
      for (let i = 0; i < n; i += 2) q.fillRect(x - b * 0.6 + (i / n) * b * 1.2, o + 0.07 * e, (b * 1.2) / n, 0.13 * e);
    } else if (art === "mansarde") {
      eck(q, [x - b * 0.54, o, x + b * 0.54, o, x + b * 0.45, o + 0.42 * e, x + b * 0.3, o + 0.6 * e, x - b * 0.3, o + 0.6 * e, x - b * 0.45, o + 0.42 * e], dach);
    }
    if (!licht) return;
    q.fillStyle = licht;
    q.beginPath();
    const sp = Math.max(1, Math.round(b / (0.34 * e))), ze = Math.max(1, Math.round(h / (0.5 * e)));
    for (let i = 0; i < sp; i += 1) {
      for (let j = 0; j < ze; j += 1) {
        if (r() < 0.38) continue;
        const wx = x - b / 2 + ((i + 0.5) / sp) * b, wy = y0 + ((j + 0.42) / ze) * h, w = 0.055 * e;
        q.moveTo(wx - w, wy); q.lineTo(wx + w, wy); q.lineTo(wx + w, wy + 0.13 * e); q.arc(wx, wy + 0.13 * e, w, 0, Math.PI); q.closePath();
      }
    }
    q.fill();
  }

  // Wie hoch die Treppe oben bei x verläuft: Darauf (dahinter) stehen die
  // Bauten, ihr Fuss bleibt verdeckt.
  function stufeBei(x) {
    const a = Math.abs(x);
    if (a <= weg.x[WEG_N]) return view.hT;
    let i = WEG_N;
    while (i > 1 && weg.x[i] < a && weg.x[i - 1] >= weg.x[i]) i -= 1;
    return weg.x[i] >= a ? weg.y[i] : view.hT * 0.4;
  }
  const bau = (q, x, b, oben, art, wand, dach, licht, r, e) => {
    const y0 = Math.min(stufeBei(x - b / 2), stufeBei(x + b / 2)) - 0.2;
    turm(q, x, y0, b, Math.max(0.1, oben - y0), art, wand, dach, licht, r, e);
  };

  function zypresse(q, x, y, h, farbe, r) {
    q.fillStyle = farbe;
    q.beginPath();
    q.moveTo(x, y);
    const n = 9;
    for (let i = 0; i <= n; i += 1) { const u = i / n; q.lineTo(x + (Math.sin(u * Math.PI) ** 0.7 * h * 0.13 + 0.01) * (0.85 + r() * 0.3), y + u * h); }
    for (let i = n; i >= 0; i -= 1) { const u = i / n; q.lineTo(x - (Math.sin(u * Math.PI) ** 0.7 * h * 0.13 + 0.01) * (0.85 + r() * 0.3), y + u * h); }
    q.closePath();
    q.fill();
  }

  // Ein Bergzug von links nach rechts, unten bis yu.
  function berge(q, y, hoch, farbe, saat, yu, stufen = 26, zacken = 1) {
    const L = view.halb + 0.5;
    q.fillStyle = farbe;
    q.beginPath();
    q.moveTo(-L, yu);
    for (let i = 0; i <= stufen; i += 1) {
      const u = i / stufen;
      const n = 0.5 * Math.sin(u * 5.1 + saat) + 0.32 * Math.sin(u * 11.7 + saat * 2.3) + 0.18 * zacken * (hash01(i * 3.7 + saat) - 0.5) * 2;
      q.lineTo(-L + u * 2 * L, y + n * hoch);
    }
    q.lineTo(L, yu);
    q.closePath();
    q.fill();
  }

  // Die Scheibe hinter allem: Sonne, Mond, Kronleuchter – mit Rasterpunkten
  // und einem Ring aus einem einzigen Pinselzug.
  function scheibe(q, pal, r, { ring = pal.tief, ringA = 0.9, unten = true } = {}) {
    const { sy, sr } = view;
    q.fillStyle = pal.scheibe;
    q.beginPath();
    q.arc(0, sy, sr, 0, TAU);
    q.fill();
    q.save();
    q.beginPath();
    q.arc(0, sy, sr * 0.985, 0, TAU);
    q.clip();
    raster(q, -sr, sy - sr, sr, sy + sr, 0.155, pal.raster, (x, y) => {
      const u = unten ? (sy + sr * 0.25 - y) / (sr * 1.15) : (y - sy + sr * 0.1) / (sr * 1.05);
      return clamp(u + 0.12 * Math.sin(x * 2.1), 0, 1) ** 1.15;
    });
    q.restore();
    const p = [];
    const a0 = -2.2 + r() * 0.5;
    for (let i = 0; i <= 16; i += 1) { const a = a0 + (i / 16) * TAU * 0.93, R = sr * (1.075 + 0.018 * Math.sin(i * 0.9)); p.push(Math.cos(a) * R, sy + Math.sin(a) * R); }
    q.globalAlpha = ringA;
    pinsel(q, p, 0.17, ring, r, 13, 0.5);
    q.globalAlpha = 1;
  }

  // Das Papier: Grund mit dunklem Rand, ein paar breite, blasse Züge – als
  // Liste kleiner Schritte, damit das nächste Blatt nebenher entstehen kann.
  const STREIFEN = 5;
  function papier(q, pal, r) {
    const W = q.canvas.width, H = q.canvas.height, l = [];
    for (let i = 0; i < STREIFEN; i += 1) {
      l.push(() => {
        q.setTransform(1, 0, 0, 1, 0, 0);
        const gr = q.createRadialGradient(W / 2, H * 0.42, Math.min(W, H) * 0.2, W / 2, H * 0.46, Math.hypot(W, H) * 0.56);
        gr.addColorStop(0, pal.papier);
        gr.addColorStop(0.55, pal.papier);
        gr.addColorStop(1, pal.rand);
        q.fillStyle = gr;
        const y0 = Math.floor((H * i) / STREIFEN);
        q.fillRect(0, y0, W, Math.floor((H * (i + 1)) / STREIFEN) - y0);
      });
    }
    const L = view.halb;
    for (let i = 0; i < 5; i += 1) {
      const y = lerp(0.4, view.boden / view.m, r()), x = (r() - 0.5) * L, br = 0.5 + r() * 0.7, d = r() * 0.5, e = r() * 0.4;
      l.push(() => {
        malT(q);
        q.globalAlpha = 0.16;
        pinsel(q, [x - L * 0.9, y - 0.3, x - L * 0.3, y + d, x + L * 0.4, y - e, x + L, y + 0.3], br, pal.rand, r, 18, 0.7);
        q.globalAlpha = 1;
      });
    }
    return l;
  }
  function koernen(q) {
    const H = q.canvas.height, l = [];
    for (let i = 0; i < STREIFEN; i += 1) {
      l.push(() => {
        q.setTransform(1, 0, 0, 1, 0, 0);
        q.globalCompositeOperation = "source-atop";
        q.fillStyle = q.createPattern(korn(), "repeat");
        const y0 = Math.floor((H * i) / STREIFEN);
        q.fillRect(0, y0, q.canvas.width, Math.floor((H * (i + 1)) / STREIFEN) - y0);
        q.globalCompositeOperation = "source-over";
      });
    }
    return l;
  }
  const malT = (q) => q.setTransform(view.m, 0, 0, -view.m, view.cx + view.rand, view.boden);

  // Eine der zwei Treppen, von hinten nach vorn gemalt. art: treppe, teppich,
  // dach, mauer, steg, zug.
  function treppe(q, seite, pal, art, r) {
    q.save();
    q.scale(seite, 1);
    const N = 92;
    const ix = [], iy = [], ax = [], ay = [], cc = [];
    for (let i = 0; i <= N; i += 1) {
      const u = (i / N) * WEG_N, a = Math.max(0, Math.floor(u) - 2), b = Math.min(WEG_N, Math.floor(u) + 3);
      const j = Math.min(WEG_N, Math.round(u));
      let tx = weg.x[b] - weg.x[a], ty = weg.y[b] - weg.y[a];
      const l = Math.hypot(tx, ty) || 1;
      tx /= l; ty /= l;
      const c = weg.c[j], bx = -ty * 0.52 * c, by = tx * 0.2 * c;
      ix.push(weg.x[j] + bx); iy.push(weg.y[j] + by);
      ax.push(weg.x[j] - bx); ay.push(weg.y[j] - by);
      cc.push(c);
    }
    if (art === "zug") {
      const p = [];
      for (let i = 0; i <= N; i += 8) p.push((ix[i] + ax[i]) / 2, (iy[i] + ay[i]) / 2 - 0.02);
      pinsel(q, p.map((v, i) => (i % 2 ? v - 0.1 : v)), 0.62, pal.tief, r, 26, 0.12);
      pinsel(q, p, 0.4, pal.bau, r, 18, 0.25);
      q.restore();
      return;
    }
    // Pfeiler aussen, wo die Treppe frei steht.
    if (art !== "dach") {
      for (let i = N; i >= 0; i -= 1) {
        if (i % 13 !== 6 || ax[i] < view.sr * 0.9) continue;
        const c = cc[i], b = (art === "steg" ? 0.055 : 0.15) * c;
        q.fillStyle = pal.tief;
        q.fillRect((ax[i] + ix[i]) / 2 - b, -0.5, b * 2, iy[i] + 0.4);
      }
    }
    // Die Wand unter der Kante.
    const dick = art === "steg" ? 0.13 : art === "mauer" ? 0.62 : 0.36;
    q.fillStyle = pal.tief;
    for (let i = N; i > 0; i -= 1) {
      for (const [x, y] of [[ax, ay], [ix, iy]]) {
        q.beginPath();
        q.moveTo(x[i], y[i] + 0.01); q.lineTo(x[i - 1], y[i - 1] + 0.01);
        q.lineTo(x[i - 1], y[i - 1] - dick * cc[i - 1]); q.lineTo(x[i], y[i] - dick * cc[i]);
        q.closePath();
        q.fill();
      }
    }
    // Der Belag, Stufe um Stufe: das Licht liegt auf der Kante.
    for (let i = N; i > 0; i -= 1) {
      const k = i - 1;
      eck(q, [ix[i], iy[i], ax[i], ay[i], ax[k], ay[k], ix[k], iy[k]], art === "steg" ? (i % 2 ? pal.bau : pal.boden) : i % 2 ? pal.bau : pal.boden);
      q.strokeStyle = i % 2 ? pal.bau : pal.boden;
      q.lineWidth = 0.012;
      q.stroke();
    }
    if (art === "teppich") {
      for (let i = N; i > 0; i -= 1) {
        const k = i - 1, f = (x, y, u) => lerp(x, y, u);
        eck(q, [f(ix[i], ax[i], 0.26), f(iy[i], ay[i], 0.26), f(ix[i], ax[i], 0.74), f(iy[i], ay[i], 0.74), f(ix[k], ax[k], 0.74), f(iy[k], ay[k], 0.74), f(ix[k], ax[k], 0.26), f(iy[k], ay[k], 0.26)], i % 2 ? pal.scheibe : pal.raster);
      }
    }
    q.strokeStyle = pal.linie;
    q.lineCap = "round";
    if (art === "treppe" || art === "teppich" || art === "mauer") {
      for (let i = 1; i <= N; i += art === "mauer" ? 5 : 2) {
        q.globalAlpha = art === "mauer" ? 0.35 : 0.75;
        q.lineWidth = 0.028 * cc[i];
        q.beginPath(); q.moveTo(ix[i], iy[i]); q.lineTo(ax[i], ay[i]); q.stroke();
      }
    } else if (art === "dach") {
      // Ziegel: Reihen kleiner Bögen quer zum Weg.
      q.globalAlpha = 0.55;
      for (let i = 2; i <= N; i += 2) {
        q.lineWidth = 0.02 * cc[i];
        q.beginPath();
        for (let z = 0; z < 5; z += 1) {
          const u0 = (z + (i % 4 ? 0 : 0.5)) / 5, u1 = Math.min(1, u0 + 0.2);
          const x0 = lerp(ix[i], ax[i], u0), y0 = lerp(iy[i], ay[i], u0), x1 = lerp(ix[i], ax[i], u1), y1 = lerp(iy[i], ay[i], u1);
          q.moveTo(x0, y0); q.quadraticCurveTo((x0 + x1) / 2 + 0.03, (y0 + y1) / 2 - 0.05 * cc[i], x1, y1);
        }
        q.stroke();
      }
    } else if (art === "steg") {
      q.globalAlpha = 0.5;
      for (let i = 1; i <= N; i += 3) { q.lineWidth = 0.02 * cc[i]; q.beginPath(); q.moveTo(ix[i], iy[i]); q.lineTo(ax[i], ay[i]); q.stroke(); }
    }
    q.globalAlpha = 1;
    // Die Lichtkanten entlang des Wegs.
    for (const [x, y, a] of [[ix, iy, 0.9], [ax, ay, 0.6]]) {
      q.globalAlpha = a;
      q.lineWidth = 0.035;
      q.beginPath();
      q.moveTo(x[0], y[0]);
      for (let i = 1; i <= N; i += 1) q.lineTo(x[i], y[i]);
      q.stroke();
    }
    q.globalAlpha = 1;
    // Was am äusseren Rand steht: Balustrade, Zinnen, Pfosten mit Laternen.
    for (let i = N - 2; i >= 8; i -= 1) {
      const c = cc[i];
      if (art === "treppe" || art === "teppich") {
        if (i % 3 || ax[i] < 0) continue;
        if (ay[i] < iy[i] - 0.1 && ax[i] < view.xE * 0.97) continue;
        q.fillStyle = pal.tief;
        q.beginPath();
        q.ellipse(ax[i], ay[i] + 0.16 * c, 0.055 * c, 0.16 * c, 0, 0, TAU);
        q.fill();
        const j = Math.min(N, i + 3);
        q.strokeStyle = pal.tief; q.lineWidth = 0.075 * c;
        q.beginPath(); q.moveTo(ax[i], ay[i] + 0.36 * c); q.lineTo(ax[j], ay[j] + 0.36 * cc[j]); q.stroke();
        q.strokeStyle = pal.linie; q.lineWidth = 0.018 * c; q.globalAlpha = 0.6;
        q.beginPath(); q.moveTo(ax[i], ay[i] + 0.395 * c); q.lineTo(ax[j], ay[j] + 0.395 * cc[j]); q.stroke();
        q.globalAlpha = 1;
      } else if (art === "mauer") {
        if (i % 4 || (ay[i] < iy[i] - 0.1 && ax[i] < view.xE * 0.97)) continue;
        q.fillStyle = pal.tief;
        q.fillRect(ax[i] - 0.13 * c, ay[i] - 0.02, 0.26 * c, 0.42 * c);
        q.fillStyle = pal.linie; q.globalAlpha = 0.7;
        q.fillRect(ax[i] - 0.13 * c, ay[i] + 0.38 * c, 0.26 * c, 0.03 * c);
        q.globalAlpha = 1;
      } else if (art === "steg") {
        if (i % 16 !== 8) continue;
        q.fillStyle = pal.tief;
        q.fillRect(ax[i] - 0.03 * c, ay[i] - 0.2, 0.06 * c, 1.05 * c + 0.2);
        q.fillRect(ax[i] - 0.13 * c, ay[i] + 0.98 * c, 0.26 * c, 0.05 * c);
        q.fillStyle = pal.gold;
        q.beginPath(); q.ellipse(ax[i] - 0.09 * c, ay[i] + 0.8 * c, 0.09 * c, 0.13 * c, 0, 0, TAU); q.fill();
      } else if (art === "dach") {
        if (i % 22 !== 12) continue;
        const h = (0.75 + r() * 0.4) * c;
        q.fillStyle = pal.tief;
        q.fillRect(ax[i] - 0.14 * c, ay[i] - 0.1, 0.28 * c, h + 0.1);
        q.fillRect(ax[i] - 0.19 * c, ay[i] + h, 0.38 * c, 0.09 * c);
        q.fillStyle = pal.linie; q.globalAlpha = 0.6;
        q.fillRect(ax[i] - 0.19 * c, ay[i] + h + 0.075 * c, 0.38 * c, 0.02 * c);
        q.globalAlpha = 1;
      }
    }
    q.restore();
  }

  // Das Tor, aus dem sie kommen, auf dem Absatz zuoberst.
  function tor(q, pal, art) {
    const { hT, xT } = view;
    const b = xT + 0.36;
    if (art !== "zug") {
      q.fillStyle = pal.tief;
      q.fillRect(-b - 0.1, hT - 0.32, 2 * b + 0.2, 0.3);
      q.fillStyle = pal.bau;
      q.fillRect(-b, hT - 0.1, 2 * b, 0.22);
      q.fillStyle = pal.linie;
      q.fillRect(-b, hT + 0.1, 2 * b, 0.025);
    }
    const w = 0.5, h = 0.72, y = hT + 0.06;
    const bogen = (rand) => { q.beginPath(); q.moveTo(-w - rand, y); q.lineTo(-w - rand, y + h); q.arc(0, y + h, w + rand, Math.PI, 0, true); q.lineTo(w + rand, y); q.closePath(); };
    if (art === "haus") {
      eck(q, [-1.05, y, 1.05, y, 1.05, y + 1.15, 1.45, y + 1.1, 0.5, y + 1.75, 0, y + 2.15, -0.5, y + 1.75, -1.45, y + 1.1, -1.05, y + 1.15], pal.tief);
    }
    bogen(0.13);
    q.fillStyle = pal.tief; q.fill();
    bogen(0.05);
    q.fillStyle = pal.linie; q.fill();
    bogen(0);
    q.fillStyle = art === "zug" ? pal.scheibe : pal.nacht ? pal.gold : pal.hell; q.fill();
    if (art === "zug") return;
    // Das Licht dahinter in Punkten, oben das Fallgitter.
    q.save();
    q.clip();
    raster(q, -w, y, w, y + h + w, 0.075, pal.nacht ? pal.rot : pal.scheibe, (x, yy) => clamp(1 - (yy - y) / (h + w * 0.7), 0, 1) * 0.95);
    q.strokeStyle = pal.tief; q.lineWidth = 0.045;
    q.beginPath();
    for (let x = -0.36; x < 0.4; x += 0.18) { q.moveTo(x, y + h + w); q.lineTo(x, y + h + 0.06); }
    q.moveTo(-w, y + h + 0.2); q.lineTo(w, y + h + 0.2);
    q.stroke();
    q.fillStyle = pal.tief;
    for (let x = -0.36; x < 0.4; x += 0.18) { q.beginPath(); q.moveTo(x - 0.045, y + h + 0.08); q.lineTo(x + 0.045, y + h + 0.08); q.lineTo(x, y + h - 0.05); q.fill(); }
    q.restore();
  }

  // Der Boden unter dem Musketier und seine Reichweite.
  function buehne(q, pal, art, r) {
    const b = XF + 0.5;
    const kante = (dy, rx, ry) => { q.beginPath(); q.ellipse(0, dy, rx, ry, 0, 0, TAU); };
    if (art === "zug") {
      pinsel(q, [-b - 0.4, -0.08, -b * 0.4, -0.16, b * 0.4, -0.13, b + 0.4, -0.04], 0.6, pal.tief, r, 30, 0.12);
    } else {
      const t = art === "steg" ? 0.16 : art === "mauer" ? 0.62 : 0.42;
      q.fillStyle = pal.tief;
      q.beginPath();
      q.ellipse(0, -t, b, 0.27, 0, Math.PI, TAU);
      q.lineTo(b, 0); q.ellipse(0, 0, b, 0.27, 0, 0, Math.PI, true);
      q.closePath();
      q.fill();
      if (art !== "steg") {
        q.strokeStyle = pal.bau; q.lineWidth = 0.02; q.globalAlpha = 0.8;
        q.beginPath(); q.ellipse(0, -t * 0.5, b, 0.27, 0, Math.PI + 0.1, TAU - 0.1); q.stroke();
        for (let i = -6; i <= 6; i += 1) { const a = Math.PI * 1.5 + i * 0.21, x = Math.cos(a) * b, y = Math.sin(a) * 0.27; q.beginPath(); q.moveTo(x, y - (i % 2 ? 0 : t * 0.5)); q.lineTo(x, y - (i % 2 ? t * 0.5 : t)); q.stroke(); }
        q.globalAlpha = 1;
      }
      q.fillStyle = pal.boden;
      kante(0, b, 0.27); q.fill();
      q.strokeStyle = pal.linie; q.lineWidth = 0.035; q.globalAlpha = 0.85;
      kante(0, b, 0.27); q.stroke();
      q.globalAlpha = 1;
      if (art === "steg") {
        q.save(); kante(0, b, 0.27); q.clip();
        q.strokeStyle = pal.tief; q.lineWidth = 0.02; q.globalAlpha = 0.5;
        for (let x = -b; x < b; x += 0.24) { q.beginPath(); q.moveTo(x, -0.3); q.lineTo(x * 0.94, 0.3); q.stroke(); }
        q.restore();
      }
    }
    // Die Reichweite: ein heller Streifen nach links und nach rechts, an der
    // Spitze golden.
    for (const d of [-1, 1]) {
      streifen(q, d, 0.55, K.R - K.TIP, pal.nacht ? pal.tusche : pal.hell, pal.nacht ? 0.2 : 0.4);
      streifen(q, d, K.R - K.TIP, K.R, pal.leucht, 1);
      q.strokeStyle = pal.nacht ? "#120a10" : pal.tusche; q.lineWidth = 0.03;
      q.beginPath();
      for (let i = 0; i <= 8; i += 1) { const y = -0.15 + 0.3 * (i / 8), x = d * (K.R + 0.04 * Math.sin((i / 8) * Math.PI)); if (i) q.lineTo(x, y); else q.moveTo(x, y); }
      q.stroke();
    }
  }
  function streifen(q, d, a, b, farbe, alpha) {
    q.globalAlpha = alpha;
    q.fillStyle = farbe;
    q.beginPath();
    const w = 0.13;
    q.moveTo(d * a, -w * 0.7); q.lineTo(d * b, -w);
    q.quadraticCurveTo(d * (b + 0.05), 0, d * b, w); q.lineTo(d * a, w * 0.7);
    q.closePath();
    q.fill();
    q.globalAlpha = 1;
  }

  // Wasser vor der Bühne: ein Spiegel der Scheibe aus Pinselzügen, Wellen.
  function wasser(q, pal, r, spiegel = pal.scheibe) {
    const L = view.halb + 0.5, u = view.unten + 0.2;
    q.fillStyle = pal.wasser;
    q.fillRect(-L, -u, 2 * L, u - 0.18);
    // Der Widerschein: kurze, spitze Flecken, zur Mitte hin dichter.
    q.fillStyle = spiegel;
    q.globalAlpha = 0.9;
    q.beginPath();
    for (let z = 0, y = -0.52; y > -u; z += 1) {
      const k = clamp(-y / u, 0, 1), B0 = view.sr * (0.98 - 0.3 * k), d = 0.09 + 0.1 * k;
      for (let x = -B0 - r() * 0.5; x < B0;) {
        const l = (0.25 + r() * 0.95) * (1 - 0.55 * Math.abs(x) / B0), dick = d * (0.22 + 0.3 * r());
        if (r() > 0.2 + 0.45 * (Math.abs(x) / B0) ** 2) {
          q.moveTo(x, y); q.quadraticCurveTo(x + l * 0.5, y + dick, x + l, y + 0.01); q.quadraticCurveTo(x + l * 0.5, y - dick, x, y);
        }
        x += l + 0.05 + r() * 0.22;
      }
      y -= d * 1.15;
    }
    q.fill();
    q.globalAlpha = 0.5;
    q.strokeStyle = pal.linie;
    q.lineCap = "round";
    for (let i = 0; i < 46; i += 1) {
      const y = -0.4 - r() * (u - 0.4), x = (r() - 0.5) * 2 * L, l = 0.12 + r() * 0.4;
      q.lineWidth = 0.015 + r() * 0.02;
      q.beginPath(); q.moveTo(x - l, y); q.quadraticCurveTo(x, y + 0.05, x + l, y); q.stroke();
    }
    q.globalAlpha = 1;
  }

  // Schilf, Rosen, Blätter: dunkle Ecken im Vordergrund.
  function schilf(q, x, y, n, h, farbe, r) {
    q.strokeStyle = farbe; q.fillStyle = farbe; q.lineCap = "round";
    for (let i = 0; i < n; i += 1) {
      const x0 = x + (r() - 0.5) * 0.9, hh = h * (0.5 + r() * 0.6), b = (r() - 0.5) * 0.7;
      q.lineWidth = 0.02 + r() * 0.025;
      q.beginPath(); q.moveTo(x0, y); q.quadraticCurveTo(x0 + b * 0.2, y + hh * 0.6, x0 + b, y + hh); q.stroke();
      if (r() < 0.45) { q.save(); q.translate(x0 + b, y + hh); q.rotate(-b * 0.7); q.beginPath(); q.ellipse(0, -0.02, 0.035, 0.15, 0, 0, TAU); q.fill(); q.restore(); }
    }
  }
  // Ein Rosenstrauch: Zweige, spitze Blätter, ein paar Blüten.
  function busch(q, x, y, b, farbe, bluete, r) {
    q.fillStyle = farbe; q.strokeStyle = farbe; q.lineCap = "round";
    const blatt = (X, Y, w, l) => {
      const c = Math.cos(w), s = Math.sin(w), px = -s * l * 0.3, py = c * l * 0.3;
      q.moveTo(X, Y);
      q.quadraticCurveTo(X + c * l * 0.45 + px, Y + s * l * 0.45 + py, X + c * l, Y + s * l);
      q.quadraticCurveTo(X + c * l * 0.45 - px, Y + s * l * 0.45 - py, X, Y);
    };
    const enden = [];
    for (let i = 0; i < 11; i += 1) {
      const a0 = 0.12 + (i / 10) * (Math.PI - 0.24) + (r() - 0.5) * 0.2, L = b * (0.85 + r() * 0.55), bieg = (r() - 0.5) * 0.9;
      let X = x + (r() - 0.5) * b * 0.5, Y = y, w = a0;
      q.lineWidth = 0.028;
      q.beginPath(); q.moveTo(X, Y);
      const st = [];
      for (let k = 0; k < 7; k += 1) { w += bieg / 7; X += Math.cos(w) * L / 7 * 1.15; Y += Math.sin(w) * L / 7; q.lineTo(X, Y); st.push([X, Y, w]); }
      q.stroke();
      q.beginPath();
      for (const [k, [bx, by, bw]] of st.entries()) { const l = (0.2 + r() * 0.13) * (1 - k * 0.05); blatt(bx, by, bw + 0.75 + r() * 0.3, l); blatt(bx, by, bw - 0.75 - r() * 0.3, l); }
      blatt(X, Y, w, 0.26);
      q.fill();
      if (i % 2 === 0) enden.push([X, Y]);
    }
    if (!bluete) return;
    for (const [X, Y] of enden) {
      const R = 0.11 + r() * 0.05;
      q.fillStyle = bluete;
      q.beginPath();
      for (let k = 0; k <= 10; k += 1) { const a = (k / 10) * TAU, d = R * (k % 2 ? 1.08 : 0.9); q.lineTo(X + Math.cos(a) * d, Y + Math.sin(a) * d); }
      q.fill();
      q.strokeStyle = farbe; q.lineWidth = 0.018;
      q.beginPath();
      for (let k = 0; k <= 18; k += 1) { const a = k * 0.62, d = R * 0.8 * (1 - k / 19); q.lineTo(X + Math.cos(a) * d, Y + Math.sin(a) * d); }
      q.stroke();
    }
  }
  // Ein Blitz: gezackt, unten verästelt.
  function blitzPfad(q, x, y, x1, y1, r, b) {
    const n = 9, px = [], py = [];
    for (let i = 0; i <= n; i += 1) { const u = i / n; px.push(lerp(x, x1, u) + (i && i < n ? (r() - 0.5) * 0.75 : 0)); py.push(lerp(y, y1, u)); }
    q.beginPath();
    q.moveTo(px[0] - b, py[0]);
    for (let i = 1; i <= n; i += 1) q.lineTo(px[i] - b * (1 - i / n), py[i]);
    for (let i = n - 1; i >= 0; i -= 1) q.lineTo(px[i] + b * (1 - i / n), py[i]);
    q.closePath();
    return [px, py];
  }

  // Die sechs Blätter: Listen kleiner Arbeitsschritte für den Hintergrund (A)
  // und die Bühne davor (B).
  function blattPlan(nr) {
    const pal = blattVon(nr), r = wuerfelBild(nr % BLAETTER.length + 5);
    const { hT, sr, sy, halb } = view;
    const oben = view.boden / view.m, frei = oben - view.frei * view.dpr / view.m;
    const e = clamp((frei - hT) / 3.4, 0.55, 1.15);   // so gross sind die Bauten beim Tor
    const L = halb + 0.45;
    const beide = (q, art) => [() => { malT(q); treppe(q, -1, pal, art, r); }, () => { malT(q); treppe(q, 1, pal, art, r); }];
    const vorn = (q, art, tr = art) => [() => { malT(q); tor(q, pal, tr); }, () => { malT(q); buehne(q, pal, art, r); }];
    const i = nr % BLAETTER.length;
    if (i === 0) {
      return {
        A: (q) => [
          ...papier(q, pal, r),
          () => { malT(q); scheibe(q, pal, r); },
          () => {
            // Das Schloss hinter dem Tor.
            malT(q);
            const y = hT - 0.35;
            for (const d of [-1, 1]) {
              bau(q, d * 2.75 * e, 0.5 * e, y + 0.8 * e, "spitz", pal.fern, pal.bau, pal.hell, r, e);
              bau(q, d * 1.95 * e, 0.75 * e, y + 0.55 * e, "mansarde", pal.fern, pal.bau, pal.hell, r, e);
              bau(q, d * 1.28 * e, 0.56 * e, y + 1.55 * e, "spitz", pal.bau, pal.tief, pal.scheibe, r, e);
            }
            bau(q, 0, 2.1 * e, y + 1.75 * e, "mansarde", pal.bau, pal.tief, pal.scheibe, r, e);
            turm(q, 0, y + 1.75 * e, 0.5 * e, 0.55 * e, "spitz", pal.bau, pal.tief, pal.scheibe, r, e);
          },
          () => {
            malT(q);
            for (const d of [-1, 1]) for (let k = 0; k < 4; k += 1) { const x = view.xE + 0.1 + k * 0.75; if (x < L + 0.4) zypresse(q, d * (x + r() * 0.15), hT * 0.1, hT * (0.62 + r() * 0.2) * (k % 2 ? 0.8 : 1), k % 2 ? pal.bau : pal.fern, r); }
          },
          ...koernen(q),
        ],
        B: (q) => [
          () => { malT(q); wasser(q, pal, r); },
          ...beide(q, "treppe"), ...vorn(q, "treppe"),
          () => { malT(q); for (const d of [-1, 1]) { busch(q, d * (halb - 0.1), -view.unten + 0.05, 0.85, pal.tusche, pal.rot, r); if (!view.hoch) busch(q, d * (halb - 1.3), -view.unten - 0.2, 0.7, pal.tief, pal.rot, r); } },
          ...koernen(q),
        ],
      };
    }
    if (i === 1) {
      return {
        A: (q) => [
          ...papier(q, pal, r),
          () => {
            // Hohe Bogenfenster, Vorhänge.
            malT(q);
            const n = Math.max(2, Math.floor(halb / 1.25));
            for (let k = 0; k < n; k += 1) {
              for (const d of [-1, 1]) {
                const x = d * (halb - 0.42 - k * 1.25), y0 = 0.5, h = oben - 2.1, b = 0.4;
                q.fillStyle = pal.fern;
                q.beginPath(); q.moveTo(x - b, y0); q.lineTo(x - b, y0 + h); q.arc(x, y0 + h, b, Math.PI, 0, true); q.lineTo(x + b, y0); q.closePath(); q.fill();
                q.fillStyle = pal.scheibe; q.globalAlpha = 0.42;
                q.beginPath(); q.moveTo(x - b * 0.78, y0 + 0.15); q.lineTo(x - b * 0.78, y0 + h); q.arc(x, y0 + h, b * 0.78, Math.PI, 0, true); q.lineTo(x + b * 0.78, y0 + 0.15); q.closePath(); q.fill();
                q.globalAlpha = 1; q.strokeStyle = pal.bau; q.lineWidth = 0.035;
                q.beginPath(); q.moveTo(x, y0); q.lineTo(x, y0 + h + b);
                for (let yy = y0 + 0.7; yy < y0 + h + 0.1; yy += 0.75) { q.moveTo(x - b * 0.8, yy); q.lineTo(x + b * 0.8, yy); }
                q.stroke();
              }
            }
          },
          () => { malT(q); scheibe(q, pal, r, { ring: pal.linie, unten: true }); },
          () => {
            malT(q);
            // Der Saal hinter dem Tor: Säulen und ein Giebel.
            const y = hT - 0.1;
            eck(q, [-1.9 * e, y + 1.55 * e, 1.9 * e, y + 1.55 * e, 0, y + 2.25 * e], pal.bau);
            q.fillStyle = pal.tief; q.fillRect(-2 * e, y + 1.42 * e, 4 * e, 0.16 * e);
            for (const x of [-1.7, -1.05, 1.05, 1.7]) { const y0 = stufeBei((Math.abs(x) + 0.11) * e) - 0.2, h = y + 1.45 * e - y0; q.fillStyle = pal.bau; q.fillRect((x - 0.11) * e, y0, 0.22 * e, h); q.fillStyle = pal.linie; q.globalAlpha = 0.5; q.fillRect((x - 0.09) * e, y0, 0.04 * e, h); q.globalAlpha = 1; }
            // Die Vorhänge an den Rändern.
            for (const d of [-1, 1]) {
              q.save(); q.scale(d, 1);
              for (let k = 0; k < 6; k += 1) {
                const x = L - k * 0.16, b = 0.22;
                q.fillStyle = k % 2 ? pal.rot2 : pal.rot;
                q.globalAlpha = 0.95;
                q.beginPath(); q.moveTo(x + b, oben + 0.2); q.lineTo(x - b, oben + 0.2);
                q.bezierCurveTo(x - b - k * 0.1, oben - 2, x - b * 0.4 + 0.1, hT * 0.7, x + 0.22, hT * 0.55 - k * 0.02);
                q.lineTo(x + b + 0.4, hT * 0.55); q.closePath(); q.fill();
              }
              q.restore();
            }
            q.globalAlpha = 1;
          },
          ...koernen(q),
        ],
        B: (q) => [
          () => {
            // Der Boden davor: Schachbrett bis zum Rand.
            malT(q);
            const u = view.unten + 0.2;
            q.fillStyle = pal.wasser; q.fillRect(-L, -u, 2 * L, u - 0.05);
            const reihen = 7;
            for (let z = 0; z < reihen; z += 1) {
              const f = (v) => -0.05 - (u - 0.05) * Math.pow(v / reihen, 1.6), y0 = f(z), y1 = f(z + 1);
              const b0 = 0.55 * (1 + z * 0.3), b1 = 0.55 * (1 + (z + 1) * 0.3);
              for (let k = -14; k < 14; k += 1) if ((k + z) % 2 === 0) eck(q, [k * b0, y0, (k + 1) * b0, y0, (k + 1) * b1, y1, k * b1, y1], pal.tief);
            }
            // Das Parkett glänzt: der Widerschein der Scheibe in Punkten.
            raster(q, -sr, -u, sr, -0.5, 0.15, pal.scheibe, (x, y) => clamp(1.05 - Math.hypot(x / (sr * 0.95), (y + 0.4) / (u * 1.05)), 0, 1) * 0.62);
          },
          ...beide(q, "teppich"), ...vorn(q, "teppich"),
          ...koernen(q),
        ],
      };
    }
    if (i === 2) {
      return {
        A: (q) => [
          ...papier(q, pal, r),
          () => { malT(q); scheibe(q, pal, r, { ring: pal.linie, ringA: 1, unten: false }); },
          () => {
            // Wolken als breite Züge, ein Blitz.
            malT(q);
            for (let k = 0; k < 5; k += 1) { const y = lerp(hT * 0.95, oben, r()), x = (r() - 0.5) * 2 * halb; pinsel(q, [x - 2.2, y, x - 0.7, y + 0.18, x + 0.8, y - 0.1, x + 2.4, y + 0.08], 0.4 + r() * 0.4, k % 2 ? pal.fern : pal.rand, r, 18, 0.5); }
            for (const [x, x1] of [[-halb * 0.72, -halb * 0.5], [halb * 0.8, halb * 0.6]]) {
              const [px, py] = blitzPfad(q, x, oben + 0.2, x1, hT * 0.3, r, 0.07);
              q.fillStyle = pal.hell === "#1a1636" ? "#ffe14d" : pal.linie; q.fill();
              for (let k = 3; k < 7; k += 2) { blitzPfad(q, px[k], py[k], px[k] + (r() - 0.5) * 2, py[k] - 1.3, r, 0.03); q.fill(); }
            }
          },
          () => {
            // Die Stadt: Giebel um Giebel, ein paar Fenster brennen.
            malT(q);
            for (let z = 0; z < 2; z += 1) {
              for (let x = -L; x < L;) {
                const b = 0.55 + r() * 0.6, h = hT * (z ? 0.16 : 0.34) + r() * 0.7, f = z ? pal.tief : pal.fern;
                eck(q, [x, -0.6, x, h, x + b / 2, h + b * (0.5 + r() * 0.4), x + b, h, x + b, -0.6], f);
                if (r() < 0.6) { q.fillRect(x + b * 0.7, h, 0.1, b * 0.75); }
                q.fillStyle = "#ffe14d";
                for (let k = 0; k < 2; k += 1) if (r() < 0.4) q.fillRect(x + b * (0.25 + k * 0.35), h - 0.3 - r() * 0.4, 0.08, 0.12);
                x += b * 0.92;
              }
            }
            // Der Uhrturm hinter dem Tor.
            const y = hT - 0.3;
            for (const d of [-1, 1]) {
              bau(q, d * 1.75 * e, 0.8 * e, y + 0.75 * e, "", pal.fern, pal.tief, "#ffe14d", r, e);
              eck(q, [(d * 1.75 - 0.52) * e, y + 0.72 * e, (d * 1.75 + 0.52) * e, y + 0.72 * e, d * 1.75 * e, y + 1.5 * e], pal.tief);
            }
            const o = Math.max(y + 1.95 * e, hT + 1.22), u = o + 0.33 * e;
            bau(q, 0, 1.75 * e, o, "", pal.bau, pal.tief, "", r, e);
            eck(q, [-1.05 * e, o - 0.05 * e, 1.05 * e, o - 0.05 * e, 0.55 * e, o + 0.8 * e, 0.06, o + 1.55 * e, -0.06, o + 1.55 * e, -0.55 * e, o + 0.8 * e], pal.tief);
            // Die Uhr zeigt kurz vor Mitternacht.
            q.fillStyle = "#ffe14d"; q.beginPath(); q.arc(0, u, 0.27 * e, 0, TAU); q.fill();
            q.strokeStyle = pal.tief; q.lineWidth = 0.05 * e; q.lineCap = "round";
            q.beginPath(); q.moveTo(0, u); q.lineTo(-0.03 * e, u + 0.2 * e); q.moveTo(0, u); q.lineTo(-0.1 * e, u + 0.12 * e); q.stroke();
          },
          ...koernen(q),
        ],
        B: (q) => [
          () => {
            // Vor der Bühne fällt das Dach ab: Ziegelreihen.
            malT(q);
            const u = view.unten + 0.2;
            q.fillStyle = pal.wasser; q.fillRect(-L, -u, 2 * L, u - 0.05);
            q.strokeStyle = pal.linie; q.globalAlpha = 0.4;
            let z = 0;
            for (let y = -0.12; y > -u; z += 1) {
              const b = 0.24 + z * 0.045;
              q.lineWidth = 0.018 + z * 0.002;
              q.beginPath();
              for (let x = -Math.ceil(L / b) * b + (z % 2) * b * 0.5; x < L; x += b) { q.moveTo(x, y); q.quadraticCurveTo(x + b / 2, y - b * 0.95, x + b, y); }
              q.stroke();
              y -= b * 0.55;
            }
            q.globalAlpha = 1;
          },
          ...beide(q, "dach"), ...vorn(q, "dach"),
          ...koernen(q),
        ],
      };
    }
    if (i === 3) {
      return {
        A: (q) => [
          ...papier(q, pal, r),
          () => {
            // Sonnenstrahlen über das ganze Blatt.
            malT(q);
            q.fillStyle = pal.fern;
            q.globalAlpha = 0.75;
            for (let k = 0; k < 18; k += 1) { const a = (k / 18) * TAU + 0.09, b = TAU / 72; q.beginPath(); q.moveTo(0, sy); q.lineTo(Math.cos(a - b) * 20, sy + Math.sin(a - b) * 20); q.lineTo(Math.cos(a + b) * 20, sy + Math.sin(a + b) * 20); q.closePath(); q.fill(); }
            q.globalAlpha = 1;
          },
          () => { malT(q); scheibe(q, pal, r, { ring: pal.tief }); },
          () => {
            malT(q);
            berge(q, hT * 0.42, 0.55, "#f3931c", 1.3, -1, 30);
            berge(q, hT * 0.27, 0.42, "#e4731a", 4.1, -1, 34);
            berge(q, hT * 0.13, 0.3, pal.bau, 7.7, -1, 38);
            const y = hT - 0.3;
            bau(q, 0, 1.9 * e, y + 1.7 * e, "zinne", pal.bau, pal.tief, "", r, e);
            for (const d of [-1, 1]) bau(q, d * 1.2 * e, 0.72 * e, y + 2.3 * e, "zinne", pal.tief, pal.tief, pal.scheibe, r, e);
          },
          ...koernen(q),
        ],
        B: (q) => [
          () => {
            // Die Mauer vor der Bühne: Quader, unten Wolken.
            malT(q);
            const u = view.unten + 0.2;
            q.fillStyle = pal.boden; q.fillRect(-L, -u, 2 * L, u - 0.15);
            q.strokeStyle = pal.tief; q.lineWidth = 0.025; q.globalAlpha = 0.55;
            for (let y = -0.15, z = 0; y > -u; y -= 0.34, z += 1) {
              q.beginPath(); q.moveTo(-L, y); q.lineTo(L, y);
              for (let x = -L + (z % 2) * 0.35; x < L; x += 0.7) { q.moveTo(x, y); q.lineTo(x, y - 0.34); }
              q.stroke();
            }
            q.globalAlpha = 1;
            for (let k = 0; k < 3; k += 1) pinsel(q, [-L, -u + 0.15 + k * 0.3, -L * 0.3, -u + 0.35 + k * 0.28, L * 0.3, -u + 0.12 + k * 0.3, L, -u + 0.3 + k * 0.3], 0.5 - k * 0.13, k % 2 ? pal.papier : pal.scheibe, r, 20, 0.5);
          },
          ...beide(q, "mauer"), ...vorn(q, "mauer"),
          ...koernen(q),
        ],
      };
    }
    if (i === 4) {
      return {
        A: (q) => [
          ...papier(q, pal, r),
          () => { malT(q); scheibe(q, pal, r, { ring: pal.bau, ringA: 0.9 }); },
          () => {
            // Berge wie mit nassem Pinsel: oben dunkel, unten im Nebel.
            malT(q);
            for (const [y, h, f, s] of [[hT * 0.74, 0.9, "#c4d5d2", 2.2], [hT * 0.5, 0.75, "#a9c1c1", 5.3], [hT * 0.28, 0.5, "#8aa8ab", 8.8]]) {
              const gr = q.createLinearGradient(0, y + h, 0, y - 1.7);
              gr.addColorStop(0, f); gr.addColorStop(0.45, f); gr.addColorStop(1, "rgba(223,233,228,0)");
              berge(q, y, h, gr, s, y - 1.7, 40, 1.5);
            }
            for (const d of [-1, 1]) for (let k = 0; k < 7; k += 1) { const x = d * (view.xE * 0.9 + r() * (L - view.xE * 0.7)); zypresse(q, x, hT * 0.16 + r() * 0.2, 0.7 + r() * 0.9, k % 2 ? "#7d9da1" : "#5f8288", r); }
          },
          ...koernen(q),
        ],
        B: (q) => [
          () => { malT(q); wasser(q, pal, r, "#ffffff"); },
          ...beide(q, "steg"), ...vorn(q, "steg", "haus"),
          () => { malT(q); for (const d of [-1, 1]) { schilf(q, d * (halb - 0.25), -view.unten - 0.1, 13, view.unten * 0.95 + 0.4, pal.tusche, r); if (!view.hoch) schilf(q, d * (halb - 1.2), -view.unten - 0.1, 9, view.unten * 0.7, pal.tief, r); } },
          ...koernen(q),
        ],
      };
    }
    return {
      A: (q) => [
        ...papier(q, pal, r),
        () => {
          malT(q);
          for (let k = 0; k < 4; k += 1) { const y = lerp(0, oben, (k + r()) / 4); pinsel(q, [-L, y, -L * 0.3, y + 0.4, L * 0.4, y - 0.3, L, y + 0.2], 0.9, pal.fern, r, 26, 0.6); }
          scheibe(q, pal, r, { ring: pal.tusche, unten: true });
        },
        ...koernen(q),
      ],
      B: (q) => [
        () => {
          malT(q);
          const u = view.unten + 0.2;
          for (let k = 0; k < 4; k += 1) pinsel(q, [-L, -0.6 - k * u * 0.24, 0, -0.75 - k * u * 0.24, L, -0.55 - k * u * 0.24], u * 0.3, k % 2 ? pal.bau : pal.tief, r, 24, 0.4);
        },
        ...beide(q, "zug"), ...vorn(q, "zug"),
        ...koernen(q),
      ],
    };
  }

  // Die gemalten Blätter: das aktuelle und das nächste. a, b wie oben; c ist
  // die Bühne, auf die die Kleckse kommen (eine Kopie von b).
  const blaetter = new Map();
  let arbeit = null;             // c, für das Blatt arbeitNr
  let arbeitNr = -1;
  function blaetterLeeren() { blaetter.clear(); arbeit = null; arbeitNr = -1; }
  function blattAnlegen(nr) {
    const k = nr % BLAETTER.length;
    if (blaetter.has(k)) return blaetter.get(k);
    const w = view.W + 2 * view.rand, h = view.H;
    const bl = { k, a: leinwand(w, h), b: leinwand(w, h), schritte: null, fertig: false };
    const plan = blattPlan(k);
    bl.schritte = [...plan.A(bl.a.getContext("2d", { alpha: false })), ...plan.B(bl.b.getContext("2d"))];
    blaetter.set(k, bl);
    return bl;
  }
  function blattWeiter(bl, budget) {
    const t0 = performance.now();
    while (bl.schritte.length) {
      bl.schritte.shift()();
      if (performance.now() - t0 > budget) break;
    }
    if (!bl.schritte.length) bl.fertig = true;
  }
  // Das Blatt nr fertig malen (falls nötig) und frisch auflegen.
  function blattAuflegen(nr) {
    const k = nr % BLAETTER.length;
    const bl = blattAnlegen(nr);
    if (!bl.fertig) blattWeiter(bl, 1e9);
    if (!arbeit) arbeit = leinwand(view.W + 2 * view.rand, view.H);
    const q = arbeit.getContext("2d");
    q.setTransform(1, 0, 0, 1, 0, 0);
    q.globalCompositeOperation = "copy";
    q.drawImage(bl.b, 0, 0);
    q.globalCompositeOperation = "source-over";
    arbeitNr = nr;
    // Mehr als zwei Blätter braucht es nie zugleich (Blatt 0 für den Neustart
    // zählt mit).
    for (const j of [...blaetter.keys()]) if (j !== k && j !== (k + 1) % BLAETTER.length && j !== 0) blaetter.delete(j);
  }
  // Nebenher das nächste Blatt weitermalen: in jedem dritten Bild ein
  // kleiner Schritt, nie während eines Wechsels.
  let vorausBild = 0;
  function voraus() {
    vorausBild += 1;
    if (vorausBild % 3 || state.endet || state.phase === "ende") return;
    if (state.zeit < 1.2 || (state.S.bogen && state.S.ms / 1000 - state.S.W.bogen[state.S.bogen].t0 < 1)) return;
    const bl = blattAnlegen(state.blatt + 1);
    if (!bl.fertig) blattWeiter(bl, 0);
  }
