
  // ---------------------------------------------------------------------------
  // Ohne WebGL: dasselbe Bild einfacher, mit Canvas 2D
  // ---------------------------------------------------------------------------
  // Dieselben Listen (Schatten, Figuren) wie oben, jedes Viereck als Bild aus
  // dem Bogen; der Boden kommt aus kleinen Kacheln mit Schnee, Eis und Spuren.
  let c2 = null, bogenSchatten = null;
  const boden = new Map();
  const BODEN_PX = 128;
  function einfachStarten() {
    const neu = document.createElement("canvas");
    neu.className = "fux-canvas";
    neu.setAttribute("aria-hidden", "true");
    canvas = neu;
    c2 = canvas.getContext("2d", { alpha: false });
    bogenMalen();
    bogenSchatten = document.createElement("canvas");
    bogenSchatten.width = BOGEN; bogenSchatten.height = BOGEN;
    const c = bogenSchatten.getContext("2d");
    c.drawImage(bogen, 0, 0);
    c.globalCompositeOperation = "source-in";
    c.fillStyle = "#1d2f86";
    c.fillRect(0, 0, BOGEN, BOGEN);
    state.einfach = true;
  }
  function bodenKachel(cx, cy) {
    const nr = buchNr(cx, cy);
    let B = boden.get(nr);
    if (B) return B;
    if (boden.size > 90) boden.delete(boden.keys().next().value);
    B = document.createElement("canvas");
    B.width = BODEN_PX; B.height = BODEN_PX;
    boden.set(nr, B);
    const c = B.getContext("2d"), N = 32, bild = c.createImageData(N, N), W = state.S.W, st = K.KACHEL / N, T = kern.kachel(W, cx, cy);
    for (let j = 0; j < N; j += 1) for (let i = 0; i < N; i += 1) {
      const x = cx * K.KACHEL + (i + 0.5) * st, y = cy * K.KACHEL + (j + 0.5) * st, o = (j * N + i) * 4;
      const e = T.eis ? kern.eis(W, x, y) : -9, h = kern.rauschen(W.saat, x / 5.2, y / 3.4, 60), k = glatt(e * 3 + 0.5);
      let du = 0;
      for (const d of T.d) if (Math.hypot(x - d.x, y - d.y) < d.r) du = S0().loecher.has(d.id) ? 2 : 1;
      const f = 0.86 + 0.16 * h;
      bild.data[o] = du === 2 ? 6 : lerp(178 * f, du ? 70 : 40, k); bild.data[o + 1] = du === 2 ? 20 : lerp(206 * f, du ? 170 : 78, k); bild.data[o + 2] = du === 2 ? 44 : lerp(252 * f, du ? 200 : 140, k); bild.data[o + 3] = 255;
    }
    const klein = document.createElement("canvas");
    klein.width = N; klein.height = N;
    klein.getContext("2d").putImageData(bild, 0, 0);
    c.imageSmoothingEnabled = true;
    c.drawImage(klein, 0, 0, BODEN_PX, BODEN_PX);
    return B;
  }
  function spur2d(x, y, w, l, b, art) {
    if (!c2) return;
    const nr = buchNr(Math.floor(x / K.KACHEL), Math.floor(y / K.KACHEL)), B = boden.get(nr);
    if (art === 3) { boden.delete(nr); return; }
    if (!B) return;
    const c = B.getContext("2d"), q = BODEN_PX / K.KACHEL, px = (x - Math.floor(x / K.KACHEL) * K.KACHEL) * q, py = (y - Math.floor(y / K.KACHEL) * K.KACHEL) * q;
    c.fillStyle = art === 2 ? "rgba(96,124,208,0.25)" : "rgba(70,96,190,0.6)";
    c.beginPath(); c.ellipse(px, py, Math.max(1, l * q * 0.7), Math.max(1, b * q * 0.7), w, 0, TAU); c.fill();
  }
  function einfachStoss(B, bild) {
    const d = B.d;
    for (let n = 0; n < B.n; n += 1) {
      const i = n * 4 * ECK, a = d[i + 7];
      if (a <= 0.01) continue;
      const ax = d[i], ay = d[i + 1], u0 = d[i + 2] * BOGEN, v0 = d[i + 3] * BOGEN, w = d[i + ECK + 2] * BOGEN - u0, h = d[i + 2 * ECK + 3] * BOGEN - v0;
      if (Math.max(ax, d[i + 2 * ECK]) < -200 || Math.min(ax, d[i + 2 * ECK]) > view.pw + 200) continue;
      c2.globalAlpha = Math.min(1, a);
      c2.globalCompositeOperation = d[i + 8] > 0.5 ? "lighter" : "source-over";
      c2.setTransform((d[i + ECK] - ax) / w, (d[i + ECK + 1] - ay) / w, (d[i + 3 * ECK] - ax) / h, (d[i + 3 * ECK + 1] - ay) / h, ax, ay);
      c2.drawImage(bild, u0, v0, w, h, 0, 0, w, h);
    }
    c2.setTransform(1, 0, 0, 1, 0, 0);
    c2.globalAlpha = 1;
    c2.globalCompositeOperation = "source-over";
  }
  function einfachZeichnen() {
    if (!c2) return;
    const C = K.KACHEL, x0 = Math.floor((OX - view.pw / M / 2) / C), x1 = Math.floor((OX + view.pw / M / 2) / C), y0 = Math.floor((OY - view.ph / M / 2) / C), y1 = Math.floor((OY + view.ph / M / 2) / C);
    for (let cx = x0; cx <= x1; cx += 1) for (let cy = y0; cy <= y1; cy += 1) {
      const px = Math.floor(bx(cx * C, 0)), py = Math.floor(by(cy * C, 0));
      c2.drawImage(bodenKachel(cx, cy), px, py, Math.ceil(bx((cx + 1) * C, 0)) - px, Math.ceil(by((cy + 1) * C, 0)) - py);
    }
    c2.globalAlpha = 1;
    einfachStoss(schatten, bogenSchatten);
    einfachStoss(figuren, bogen);
  }
