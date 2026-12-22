
  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  // In Bildpunkten: m je Meter (so gewählt, dass eine Kachel eine ganze Zahl
  // Bildpunkte breit ist), boden, wo der Weg (ohne Schnee) liegt; links, wie
  // viele Meter vor ihr zu sehen sind. Hochkant trägt die Breite SICHT_H
  // Meter, quer SICHT_Q – so sieht niemand viel weiter voraus.
  const SICHT_H = 12.4;
  const SICHT_Q = 16;
  const KACH = 5;                 // so breit ist eine Kachel des Wegs (m)
  const FERN = { p: 0.16, u: 0.46, b: 24, hoch: 12, tief: 3, auf: 0.45 };   // die Hügel: Parallaxe, Massstab, Breite (Einheiten)
  const NAH = { p: 0.46, u: 0.8, b: 12, hoch: 4.4, tief: 3.6, auf: 0.2 };      // die Wiesen und Bäume davor; auf: so hoch über dem Weg (m)
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, sicher: 0, mc: 30, m: 60, pw: 0, ph: 0, boden: 0, links: 2.5, hoch: false, tief: 9 };
  let camPx = 0, camPy = 0;
  const X = (x) => Math.round(x * view.m) - camPx;
  const Y = (y) => view.boden + camPy - Math.round(y * view.m);

  function buildPlatz() {
    const platz = shell.el("div", "jhz-platz");
    feld = shell.el("div", "jhz-feld");
    canvas = document.createElement("canvas");
    canvas.className = "jhz-canvas";
    canvas.setAttribute("aria-hidden", "true");
    feld.append(canvas);
    g = canvas.getContext("2d", { alpha: false });
    platz.append(feld);
    return platz;
  }

  // Wie viel am unteren Bildrand frei bleiben muss (die Geste des Handys).
  let sicherPx = null;
  function sicherUnten() {
    if (sicherPx !== null) return sicherPx;
    const p = document.createElement("div");
    p.style.cssText = "position:fixed;left:0;bottom:0;width:0;height:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none";
    document.body.append(p);
    sicherPx = p.offsetHeight || 0;
    p.remove();
    return sicherPx;
  }

  const PIXEL_MAX = 2.5e6;        // mehr Bildpunkte malt sie nie
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth);
    const cssH = Math.max(80, feld.clientHeight);
    const dpr = Math.max(1, Math.min(shellApi.bildpunkte(cssW, cssH, 2), Math.sqrt(PIXEL_MAX / (cssW * cssH))));
    const frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    const sicher = Math.min(48, sicherUnten());
    if (cssW === view.cssW && cssH === view.cssH && Math.abs(dpr - view.dpr) < 0.005 && frei === view.frei && sicher === view.sicher) return;
    view.cssW = cssW;
    view.cssH = cssH;
    view.dpr = dpr;
    view.frei = frei;
    view.sicher = sicher;
    view.pw = Math.round(cssW * dpr);
    view.ph = Math.round(cssH * dpr);
    view.hoch = cssH > cssW * 1.15;
    const mc = view.hoch ? Math.min(cssW / SICHT_H, (cssH - frei) / 15) : Math.min(cssW / SICHT_Q, (cssH - frei) / 8.6);
    view.m = Math.round(mc * dpr * KACH) / KACH;
    view.mc = view.m / dpr;
    view.links = view.hoch ? 2.55 : Math.min(3.8, cssW / view.mc * 0.23);
    view.boden = Math.round((view.hoch ? cssH * 0.635 : frei + (cssH - frei) * 0.665) * dpr);
    view.tief = (view.ph - view.boden) / view.m + 0.3;
    canvas.width = view.pw;
    canvas.height = view.ph;
    vorratLeeren();
    promptSetzen();
  }

  function leinwand(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  }
  // Ein Bild gleich rastern lassen (sonst täte es der Browser erst beim
  // ersten Auflegen, alles auf einmal): ein Punkt davon auf ein Hilfsblatt.
  const hilfsblatt = leinwand(1, 1).getContext("2d");
  const anwaermen = (c) => hilfsblatt.drawImage(c, 0, 0, 1, 1, 0, 0, 1, 1);

  // ---------------------------------------------------------------------------
  // Farben: fünf Stimmungen je Jahreszeit, dazwischen gemischt
  // ---------------------------------------------------------------------------
  const zahlVon = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const misch = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const rgba = (c, al = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${al})`;
  const FELD = ["h0", "h1", "h2", "h3", "sonne", "wolke", "alpH", "alpD", "alpS", "f1", "f2", "wald", "n1", "n2", "g", "gd", "e1", "e2", "e3", "e4", "e5", "fels", "felsD", "licht"];
  const STIMMUNG = [[
    // Sommer: Mittag, goldener Nachmittag, Abendrot, violette Sommernacht, Morgen
    ["#0b7fc2", "#3fb6de", "#a9e2dc", "#fff0bd", "#fff8d8", "#ffffff", "#fbead0", "#8d9fd0", "#ffffff", "#8ecb55", "#58a856", "#2c7f58", "#a6da48", "#6cb63c", "#86cf34", "#4a9a2c", "#c4703c", "#a35830", "#7f412b", "#5c2f28", "#3f2126", "#d9c3a4", "#9a86a0", "#fff3b8"],
    ["#1f86bb", "#6cc0c2", "#ffdf93", "#ffc65c", "#fff4bf", "#fff3d4", "#ffdca4", "#a78bb4", "#fff3da", "#c0c04a", "#86a03f", "#437a45", "#d8cf45", "#9fae36", "#b2c934", "#718f2a", "#c96a33", "#a8522b", "#833c29", "#5e2b28", "#401f27", "#e3bd8f", "#a07a90", "#ffe9a0"],
    ["#45308a", "#c5456f", "#ff7d4d", "#ffc85f", "#ffeeb2", "#ffb48f", "#ffb07e", "#7c4688", "#ffd9ba", "#b47a40", "#7a4d4b", "#4c3462", "#cf9540", "#93613f", "#c4983a", "#80602d", "#a8492f", "#87362f", "#64283a", "#471f38", "#2f1830", "#cf8a70", "#7c4a72", "#ffd98a"],
    ["#1c1759", "#5d2b8c", "#c4478b", "#ff9b6a", "#ffe0a8", "#b0669e", "#c67da6", "#4a2f7d", "#f2b9c6", "#68509a", "#463872", "#2a2458", "#7a6aa0", "#4d4680", "#7fae4a", "#47703f", "#7d3c5c", "#602d52", "#472246", "#331a3a", "#22122c", "#8f6490", "#543a70", "#ffd07a"],
    ["#3a63b8", "#8ea6e0", "#ffc0a6", "#ffe9b0", "#fff6d8", "#fff0ea", "#ffd9c0", "#8d8ac8", "#fff4ee", "#86bf78", "#5a9a74", "#336f64", "#a8cf6a", "#74a85a", "#93cc4e", "#529444", "#b8674c", "#965040", "#733b3a", "#532b33", "#3a1f2a", "#dcb8a8", "#9080a8", "#fff0b0"],
  ], [
    // Winter: blaue Mondnacht, Nordlicht, violette Sternennacht, Eisnacht, Wintermorgen
    ["#070f3c", "#14347f", "#3f7cc8", "#b4dbfb", "#f6faff", "#8fb2ea", "#e8f2ff", "#5b77bd", "#ffffff", "#8db0e8", "#5a7dc3", "#1e3a80", "#c2d8fa", "#8bade2", "#f8fcff", "#b3ccf4", "#4d4f90", "#3b3c78", "#2c2c60", "#1f1f4a", "#141536", "#7f8cc8", "#454f90", "#ffcf7a"],
    ["#030a26", "#093550", "#16807c", "#8cf0c8", "#f2fff9", "#5fb8b0", "#d2f2ec", "#2d6884", "#ffffff", "#6cb4bf", "#3a7c96", "#0d3852", "#a9e0de", "#69b0bc", "#f2fffc", "#a0dadd", "#2f5a76", "#234764", "#1a3550", "#12263e", "#0b1a2c", "#6b9fb4", "#2f5a78", "#ffd98c"],
    ["#0b0630", "#2a1a72", "#6748be", "#cdb4ff", "#fbf4ff", "#a68be6", "#ece2ff", "#6550b0", "#ffffff", "#9a86de", "#6450b0", "#261c66", "#cdbffb", "#9a88de", "#fbf8ff", "#c6b6f4", "#55408e", "#423074", "#31235c", "#231946", "#171032", "#8a78c8", "#4b3c90", "#ffc983"],
    ["#02172e", "#065478", "#259fc0", "#ccfaff", "#f4ffff", "#7fd4e8", "#dff8ff", "#3f8db4", "#ffffff", "#7cc9e0", "#3f92b6", "#0b3f62", "#b8eefa", "#74c4de", "#f4feff", "#a4e2f2", "#2c6488", "#215070", "#183c58", "#102b42", "#0a1d30", "#78b4d0", "#336a90", "#ffd890"],
    ["#1b2a70", "#6664b6", "#d695c4", "#ffd2cd", "#fff6f0", "#f0b8d4", "#ffe4e6", "#8a78c0", "#ffffff", "#b8a0dc", "#8070bc", "#3c3880", "#e2ccf0", "#ae98d8", "#fff6fa", "#dcbce6", "#6a5494", "#54417c", "#403062", "#2e234c", "#1f1836", "#a48cc4", "#604c94", "#ffcf90"],
  ]].map((zeit) => zeit.map((l) => l.map(zahlVon)));
  // Wie viele Sterne, wie viel Nordlicht, wie gross die Sonne über dem Horizont (0 … 1).
  const STERNE = [0.8, 1, 1, 0.75, 0.25];
  const NORDLICHT = [0.72, 1, 0.7, 0.9, 0.12];
  const SONNE_HOCH = [0.78, 0.6, 0.27, 0.42, 0.62];
  const WOLKEN = [0.12, 0.42, 0.93, 0.3, 0.02, 0.54];
  const stimmungBei = (x) => kern.stufen([[0, 0], [130, 0.15], [330, 1], [620, 2], [960, 3], [1450, 4], [2100, 5], [3000, 6]], x);
  const zwischen = (l, n) => { const a = Math.floor(n) % 5, k = n - Math.floor(n); return lerp(l[a], l[(a + 1) % 5], k); };
  const farbCache = new Map();
  function farben(jahr, n) {
    const q = Math.round(n * 12);
    const key = q * 2 + jahr;
    let P = farbCache.get(key);
    if (P) return P;
    const a = Math.floor(q / 12) % 5, k = q / 12 - Math.floor(q / 12);
    const A = STIMMUNG[jahr][a], B = STIMMUNG[jahr][(a + 1) % 5];
    P = { jahr, n: q / 12, roh: {} };
    FELD.forEach((f, i) => { const c = misch(A[i], B[i], k); P.roh[f] = c; P[f] = rgba(c); });
    P.al = (f, al) => rgba(P.roh[f], al);
    P.zu = (f, f2, u) => rgba(misch(P.roh[f], P.roh[f2], u));
    P.hell = (f, u) => rgba(misch(P.roh[f], [255, 255, 255], u));
    P.dunkel = (f, u) => rgba(misch(P.roh[f], [20, 10, 50], u));
    farbCache.set(key, P);
    return P;
  }

  // ---------------------------------------------------------------------------
  // Kleine Malhilfen
  // ---------------------------------------------------------------------------
  function poly(c, pts, farbe) {
    c.beginPath();
    c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.closePath();
    if (farbe) { c.fillStyle = farbe; c.fill(); }
  }
  function kreis(c, x, y, r, farbe) {
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    if (farbe) { c.fillStyle = farbe; c.fill(); }
  }
  function oval(c, x, y, a, b, w, farbe) {
    c.beginPath();
    c.ellipse(x, y, a, b, w, 0, TAU);
    if (farbe) { c.fillStyle = farbe; c.fill(); }
  }
  function strich(c, pts, breite, farbe) {
    c.beginPath();
    c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.lineWidth = breite;
    c.strokeStyle = farbe;
    c.stroke();
  }
  function rund(c, x, y, w, h, r, farbe) {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    if (farbe) { c.fillStyle = farbe; c.fill(); }
  }
  const glatt = (u) => { const k = clamp(u, 0, 1); return k * k * (3 - 2 * k); };

  // ---------------------------------------------------------------------------
  // Der Himmel: Sonne mit Strahlen – oder Mond, Sterne, Nordlicht –, die Alpen
  // ---------------------------------------------------------------------------
  // Als Liste kleiner Schritte, damit während der Runde nie alles auf einmal
  // gemalt wird (vorratTakt).
  function himmelSchritte(jahr, n) {
    const w = view.pw, h = Math.min(view.ph, Math.round(view.boden + 1.4 * view.m));
    const c = leinwand(w, h);
    const x = c.getContext("2d", { alpha: false });
    const P = farben(jahr, n);
    const G = view.boden;                   // die Linie des Wegs
    const oben = view.frei * view.dpr;
    const u = Math.min(w, (G - oben) * 1.05);    // das Mass für alles hier
    const sx = w * (view.hoch ? 0.69 : 0.7);
    const sr = u * (view.hoch ? 0.115 : 0.1);
    const sy = lerp(G - u * 0.52, oben + sr * 1.7, zwischen(SONNE_HOCH, n));
    const rnd = kern.wuerfel(4711);
    const S = [];
    S.push(() => {
      const gr = x.createLinearGradient(0, 0, 0, G * 0.93);
      gr.addColorStop(0, P.h0);
      gr.addColorStop(0.42, P.h1);
      gr.addColorStop(0.75, P.h2);
      gr.addColorStop(1, P.h3);
      x.fillStyle = gr;
      x.fillRect(0, 0, w, h);
    });
    if (!jahr) {
      // Die Strahlen des Plakats: breite Keile aus der Sonne.
      S.push(() => {
        const R = Math.hypot(w, h) * 1.05;
        const gr = x.createRadialGradient(sx, sy, sr, sx, sy, R * 0.75);
        gr.addColorStop(0, P.al("sonne", 0.55));
        gr.addColorStop(0.35, P.al("sonne", 0.22));
        gr.addColorStop(1, P.al("sonne", 0.02));
        x.fillStyle = gr;
        x.beginPath();
        const k = 22;
        for (let i = 0; i < k; i += 1) {
          const a = (i / k) * TAU + 0.07;
          x.moveTo(sx, sy);
          x.lineTo(sx + Math.cos(a) * R, sy + Math.sin(a) * R);
          x.lineTo(sx + Math.cos(a + TAU / k / 2) * R, sy + Math.sin(a + TAU / k / 2) * R);
        }
        x.fill();
      });
      S.push(() => {
        for (const [k, al] of [[2.5, 0.16], [1.85, 0.24], [1.36, 0.42]]) kreis(x, sx, sy, sr * k, P.al("sonne", al));
        kreis(x, sx, sy, sr, P.sonne);
      });
    } else {
      S.push(() => {
        const zahl = Math.round(230 * zwischen(STERNE, n));
        const d = view.dpr;
        for (let i = 0; i < zahl; i += 1) {
          const px = rnd() * w, py = Math.pow(rnd(), 1.25) * G * 0.8, gross = rnd() < 0.09;
          x.fillStyle = `rgba(255,255,255,${(0.3 + 0.7 * rnd()).toFixed(2)})`;
          if (gross) {
            const r = (2.2 + 2.4 * rnd()) * d;
            poly(x, [px, py - r, px + r * 0.22, py - r * 0.22, px + r, py, px + r * 0.22, py + r * 0.22, px, py + r, px - r * 0.22, py + r * 0.22, px - r, py, px - r * 0.22, py - r * 0.22]);
            x.fill();
          } else { const r = (0.7 + rnd() * 0.8) * d; x.fillRect(px, py, r, r); }
        }
      });
      // Das Nordlicht: gefaltete Vorhänge, unten hell, nach oben verblassend.
      // Klein gerechnet und weich vergrössert.
      const stark = zwischen(NORDLICHT, n);
      if (stark > 0.04) {
        const q = 5 * view.dpr, lw = Math.ceil(w / q), lh = Math.ceil(G * 0.75 / q);
        const klein = leinwand(lw, lh);
        const kx = klein.getContext("2d");
        const bild = kx.createImageData(lw, lh);
        const D = bild.data;
        const LICHT = [["#58ffb0", 0.44, 0.34, 1], ["#39d8e6", 0.33, 0.27, 2.1], ["#b070ff", 0.25, 0.28, 3.4]];
        for (const [farbe, yy, hoch, f] of LICHT) S.push(() => {
          const F = zahlVon(farbe);
          for (let px = 0; px < lw; px += 1) {
            const u0 = px / lw;
            const y0 = G / q * (yy + 0.07 * Math.sin(u0 * 5.1 + f * 2) + 0.035 * Math.sin(u0 * 13 + f * 5));
            const fa = 0.55 + 0.45 * Math.sin(u0 * 46 + 3 * Math.sin(u0 * 9 + f));
            const hh = G / q * hoch * (0.65 + 0.35 * Math.sin(u0 * 17 + f));
            const al = stark * 0.95 * fa * (0.45 + 0.55 * Math.sin(u0 * Math.PI));
            for (let py = Math.max(0, Math.floor(y0 - hh)); py < Math.min(lh, y0 + 4); py += 1) {
              const k = (y0 - py) / hh;
              const s1 = k < 0 ? Math.max(0, 1 + k * hh / 4) : (1 - k) * (1 - k);
              const st = al * s1 * 255, i = (py * lw + px) * 4, weiss = Math.max(0, 0.5 - k * 3);
              // Vormultipliziert gedacht: hellste Farbe gewinnt, Deckung summiert.
              const alt = D[i + 3], neu = Math.min(235, alt + st), t = neu > 0 ? st / (alt + st || 1) : 0;
              D[i] += (F[0] + (255 - F[0]) * weiss - D[i]) * t;
              D[i + 1] += (F[1] + (255 - F[1]) * weiss - D[i + 1]) * t;
              D[i + 2] += (F[2] + (255 - F[2]) * weiss - D[i + 2]) * t;
              D[i + 3] = neu;
            }
          }
        });
        S.push(() => {
          kx.putImageData(bild, 0, 0);
          x.imageSmoothingEnabled = true;
          x.imageSmoothingQuality = "high";
          x.drawImage(klein, 0, 0, lw, lh, 0, 0, lw * q, lh * q);
        });
      }
      S.push(() => {
        for (const [k, al] of [[3.1, 0.05], [2.25, 0.08], [1.55, 0.13]]) kreis(x, sx, sy, sr * k, P.al("sonne", al));
        kreis(x, sx, sy, sr, P.sonne);
        for (const [a, b, r] of [[-0.35, -0.25, 0.24], [0.28, 0.12, 0.3], [-0.12, 0.45, 0.16], [0.35, -0.45, 0.13], [-0.55, 0.22, 0.1]]) kreis(x, sx + a * sr, sy + b * sr, r * sr, P.al("h2", 0.28));
      });
    }
    // Wolkenbänke: unten flach, wie gestempelt.
    S.push(() => {
      const w0 = kern.wuerfel(77);
      for (let i = 0; i < 6; i += 1) {
        const cx = w * (0.02 + 0.98 * WOLKEN[i]), cy = lerp(oben, G, 0.08 + 0.36 * w0()), s = u * (0.07 + 0.075 * w0());
        const b = s * (1.6 + w0());
        x.fillStyle = P.al("wolke", jahr ? 0.24 : 0.84);
        x.save();
        x.beginPath();
        x.rect(cx - b * 2, cy - s * 3, b * 4, s * 3);
        x.clip();
        x.beginPath();
        for (let k = 0; k < 6; k += 1) {
          const q = k / 5, r = s * (0.38 + 0.62 * Math.sin(q * Math.PI)) * (0.8 + 0.4 * w0());
          x.moveTo(cx + (q - 0.5) * b * 1.7 + r, cy);
          x.arc(cx + (q - 0.5) * b * 1.7, cy, r, 0, TAU);
        }
        x.fill();
        x.restore();
        x.fillStyle = P.al("h2", jahr ? 0.18 : 0.35);
        x.fillRect(cx - b * 0.75, cy - s * 0.12, b * 1.5, s * 0.12);
      }
    });
    // Zwei Ketten Alpen: hinten blass, vorn klar, Licht links, Schatten rechts.
    S.push(() => alpen(x, P, w, G, u, 0));
    S.push(() => alpen(x, P, w, G, u, 1));
    S.push(() => {
      // Dunst am Fuss der Berge.
      const gr = x.createLinearGradient(0, G - u * 0.34, 0, G - u * 0.08);
      gr.addColorStop(0, P.al("h3", 0));
      gr.addColorStop(1, P.al("h3", jahr ? 0.55 : 0.75));
      x.fillStyle = gr;
      x.fillRect(0, G - u * 0.34, w, u * 0.34 + 1.4 * view.m);
    });
    return { c, n, jahr, schritte: S };
  }

  // Eine Bergkette. Dieselben Formen in beiden Jahreszeiten – nur Farbe und
  // Schnee wechseln.
  function alpen(x, P, w, G, u, kette) {
    const jahr = P.jahr;
    const rnd = kern.wuerfel(kette ? 91 : 23);
    const fuss = G + 0.2 * view.m;
    const L = [];
    const breit = u * (kette ? 0.62 : 0.5);
    const zahl = Math.ceil(w / (breit * 0.52)) + 1;
    for (let i = 0; i < zahl; i += 1) {
      L.push({ x: (i - 0.2 + (rnd() - 0.5) * 0.35) * breit * 0.52, h: u * (kette ? 0.34 + 0.2 * rnd() : 0.52 + 0.17 * rnd()), b: breit * (0.85 + 0.4 * rnd()), z: rnd() * 1000 });
    }
    // Der eine Berg, den jeder kennt.
    if (kette) L.push({ x: w * (view.hoch ? 0.27 : 0.33), h: u * 0.735, b: u * 0.72, z: 5, horn: true });
    const blass = kette ? 0 : 0.42;
    const ton = (f, z = 0) => rgba(misch(misch(P.roh[f], P.roh.h2, blass), [255, 255, 255], z));
    for (const B of L) {
      const r = kern.wuerfel(Math.floor(B.z * 97) + 3);
      const gx = B.x, gy = fuss - B.h, hb = B.b;
      // Umriss: links hinauf, rechts hinab, gezackt.
      const li = [], re = [], gr = [];
      const n = 9;
      for (let i = 0; i <= n; i += 1) {
        const k = i / n;
        const zack = i === 0 || i === n ? 0 : (r() - 0.5) * 0.09;
        let l = Math.pow(k, 1.12), q = Math.pow(k, 1.05);
        if (B.horn) { l = k < 0.4 ? k * 0.42 : 0.168 + (k - 0.4) * 1.3; q = k < 0.45 ? k * 0.62 : 0.28 + (k - 0.45) * 1.25; }
        li.push(gx - hb * (l * 0.62 + zack), gy + B.h * k);
        re.push(gx + hb * (q * 0.62 + (i === 0 || i === n ? 0 : (r() - 0.5) * 0.09)), gy + B.h * k);
        gr.push(gx + hb * ((B.horn ? 0.07 : 0.05) * k * 2 + (i % 2 ? 0.055 : -0.035) * (i ? 1 : 0)), gy + B.h * k);
      }
      const rueck = (a) => { const o = []; for (let i = a.length - 2; i >= 0; i -= 2) o.push(a[i], a[i + 1]); return o; };
      poly(x, [...gr, ...rueck(re)], ton("alpD"));
      poly(x, [...li, ...rueck(gr)], ton("alpH"));
      // Schnee: im Sommer nur oben und in Rinnen, im Winter fast ganz.
      const bis = jahr ? 0.86 : B.horn ? 0.42 : 0.3;
      const hell = [gx, gy], dunkel = [gx, gy];
      const m = 7;
      for (let i = 1; i <= m; i += 1) {
        const k = (i / m) * bis, j = Math.min(n - 1, Math.floor(k * n)), f = k * n - j;
        const lx = lerp(li[j * 2], li[j * 2 + 2], f), rx = lerp(re[j * 2], re[j * 2 + 2], f);
        hell.push(lx, gy + B.h * k);
        dunkel.push(rx, gy + B.h * k);
      }
      const uy = gy + B.h * bis;
      const zick = (von, bisX) => {
        const o = [];
        const t = 6;
        for (let i = 1; i < t; i += 1) o.push(lerp(von, bisX, i / t), uy + (i % 2 ? 1 : -1.5) * B.h * (jahr ? 0.055 : 0.05) * (0.6 + r() * 0.8));
        return o;
      };
      const gm = Math.floor(bis * n);
      const gx2 = lerp(gr[gm * 2], gr[Math.min(n, gm + 1) * 2], bis * n - gm);
      const grat = [];
      for (let i = gm; i >= 1; i -= 1) grat.push(gr[i * 2], gr[i * 2 + 1]);
      poly(x, [...hell, ...zick(hell[hell.length - 2], gx2), gx2, uy, ...grat], ton("alpS"));
      poly(x, [...dunkel, ...zick(dunkel[dunkel.length - 2], gx2), gx2, uy, ...grat], rgba(misch(misch(P.roh.alpS, P.roh.alpD, 0.5), P.roh.h2, blass)));
      if (B.horn) {
        // Alpenglühen auf der Kante.
        x.lineJoin = "round";
        strich(x, li.slice(0, 12), Math.max(1.5, u * 0.004), rgba(misch(P.roh.sonne, P.roh.alpH, 0.2), 0.9));
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Häuser, Tannen, Bäume – für Hügel und Wiesen, in Einheiten, y nach oben
  // ---------------------------------------------------------------------------
  function tanne(c, x, y, h, P, dunst, rnd) {
    const f = (k, z = 0) => rgba(misch(misch(P.roh[k], P.roh.h3, dunst), [255, 255, 255], z));
    const st = 4;
    poly(c, [x - h * 0.03, y, x + h * 0.03, y, x + h * 0.03, y + h * 0.2, x - h * 0.03, y + h * 0.2], f("felsD"));
    for (let i = 0; i < st; i += 1) {
      const u = y + h * (0.12 + i * 0.2), b = h * (0.27 - i * 0.05), o = u + h * 0.34;
      poly(c, [x - b, u, x, u - h * 0.03, x + b, u, x + b * 0.12, o, x - b * 0.12, o], f("wald"));
      poly(c, [x, u - h * 0.03, x + b, u, x + b * 0.12, o, x, o], rgba(misch(misch(P.roh.wald, [10, 8, 50], 0.22), P.roh.h3, dunst)));
      if (P.jahr) poly(c, [x - b * 0.96, u + h * 0.012, x - b * 0.45, u + h * 0.035, x - b * 0.1, u + h * 0.02, x + b * 0.4, u + h * 0.045, x + b * 0.75, u + h * 0.012, x + b * 0.1, o, x - b * 0.12, o], f("alpS"));
    }
    void rnd;
  }
  function laubbaum(c, x, y, h, P, dunst) {
    const f = (k, z = 0) => rgba(misch(misch(P.roh[k], P.roh.h3, dunst), [255, 255, 255], z));
    c.lineCap = "round";
    strich(c, [x, y, x, y + h * 0.5], h * 0.07, f("e3"));
    if (P.jahr) {
      for (const [a, b, d, e] of [[0, 0.35, -0.24, 0.72], [0, 0.42, 0.26, 0.78], [0, 0.45, -0.06, 0.98], [-0.12, 0.54, -0.34, 0.56], [0.13, 0.6, 0.36, 0.6], [-0.03, 0.7, 0.14, 0.94], [-0.17, 0.64, -0.2, 0.9]]) strich(c, [x + a * h, y + b * h, x + d * h, y + e * h], h * 0.032, f("e3"));
      for (const [a, b] of [[-0.24, 0.72], [0.26, 0.78], [-0.06, 0.98], [-0.34, 0.56], [0.36, 0.6]]) oval(c, x + a * h, y + b * h + h * 0.02, h * 0.07, h * 0.026, 0, f("alpS"));
    } else {
      for (const [a, b, r] of [[-0.2, 0.62, 0.2], [0.2, 0.66, 0.21], [0, 0.86, 0.23], [0, 0.6, 0.24]]) kreis(c, x + a * h, y + b * h, r * h, f("n2"));
      for (const [a, b, r] of [[-0.24, 0.68, 0.13], [0.13, 0.74, 0.13], [-0.06, 0.93, 0.14]]) kreis(c, x + a * h, y + b * h, r * h, f("n1"));
    }
  }
  function chalet(c, x, y, b, P, dunst, art) {
    const f = (r) => rgba(misch(r, P.roh.h3, dunst));
    const holz = P.jahr ? [92, 62, 92] : [150, 86, 48], hell = P.jahr ? [196, 206, 240] : [250, 236, 210];
    const h = b * 0.62;
    // Sockel, Wand, Laube, Dach.
    poly(c, [x - b / 2, y, x + b / 2, y, x + b / 2, y + h * 0.38, x - b / 2, y + h * 0.38], f(hell));
    poly(c, [x - b / 2, y + h * 0.38, x + b / 2, y + h * 0.38, x + b / 2, y + h * 0.7, x, y + h * 1.2, x - b / 2, y + h * 0.7], f(holz));
    const lic = P.jahr ? P.roh.licht : [120, 170, 200];
    for (const [a, q] of [[-0.3, 0.1], [0, 0.1], [0.3, 0.1], [-0.27, 0.48], [0, 0.48], [0.27, 0.48], [0, 0.82]]) {
      c.fillStyle = rgba(P.jahr ? lic : misch(lic, P.roh.h3, dunst));
      c.fillRect(x + a * b - b * 0.055, y + q * h, b * 0.11, h * 0.17);
      if (!P.jahr && q > 0.3 && q < 0.6) { c.fillStyle = f([224, 52, 52]); c.fillRect(x + a * b - b * 0.08, y + q * h - h * 0.05, b * 0.16, h * 0.06); }
    }
    const dach = P.jahr ? P.roh.alpS : art ? [176, 66, 50] : [112, 70, 58];
    poly(c, [x - b * 0.64, y + h * 0.6, x, y + h * 1.3, x + b * 0.64, y + h * 0.6, x + b * 0.64, y + h * (P.jahr ? 0.74 : 0.69), x, y + h * (P.jahr ? 1.5 : 1.4), x - b * 0.64, y + h * (P.jahr ? 0.74 : 0.69)], f(dach));
    if (P.jahr) {
      // Rauch aus dem Kamin.
      poly(c, [x + b * 0.2, y + h * 1.1, x + b * 0.3, y + h * 1.05, x + b * 0.3, y + h * 1.42, x + b * 0.2, y + h * 1.42], f(holz));
      for (let i = 0; i < 4; i += 1) kreis(c, x + b * (0.27 + i * 0.09), y + h * (1.55 + i * 0.17), b * (0.05 + i * 0.022), P.al("alpS", 0.34 - i * 0.06));
    }
  }
  function kirche(c, x, y, h, P, dunst) {
    const f = (r) => rgba(misch(r, P.roh.h3, dunst));
    const wand = P.jahr ? [206, 214, 246] : [255, 248, 232], schatten = P.jahr ? [140, 150, 206] : [214, 196, 190];
    const dach = P.jahr ? P.roh.alpS : [178, 62, 48];
    poly(c, [x, y, x + h * 0.62, y, x + h * 0.62, y + h * 0.3, x, y + h * 0.3], f(wand));
    poly(c, [x - h * 0.02, y + h * 0.28, x + h * 0.66, y + h * 0.28, x + h * 0.56, y + h * 0.48, x + h * 0.05, y + h * 0.48], f(dach));
    poly(c, [x - h * 0.2, y, x, y, x, y + h * 0.62, x - h * 0.2, y + h * 0.62], f(wand));
    poly(c, [x - h * 0.06, y, x, y, x, y + h * 0.62, x - h * 0.06, y + h * 0.62], f(schatten));
    poly(c, [x - h * 0.23, y + h * 0.6, x + h * 0.03, y + h * 0.6, x - h * 0.1, y + h], f(dach));
    kreis(c, x - h * 0.13, y + h * 0.5, h * 0.045, f(P.jahr ? P.roh.licht : [250, 200, 70]));
    c.fillStyle = rgba(P.jahr ? P.roh.licht : misch([110, 150, 190], P.roh.h3, dunst));
    for (let i = 0; i < 3; i += 1) { c.beginPath(); c.arc(x + h * (0.14 + i * 0.17), y + h * 0.17, h * 0.035, 0, Math.PI); c.rect(x + h * (0.105 + i * 0.17), y + h * 0.08, h * 0.07, h * 0.09); c.fill(); }
  }

  // ---------------------------------------------------------------------------
  // Die Hügel (fern) und die Wiesen (nah) – Kacheln mit eigener Parallaxe
  // ---------------------------------------------------------------------------
  const ORTE = ["alp", "see", "dorf", "pass", "gletscher"];
  const ortBei = (x) => ORTE[x < 110 ? 0 : x < 260 ? 1 : x < 470 ? 2 : x < 760 ? 3 : 4 - (Math.floor((x - 760) / 260) % 5)] || "alp";
  const hHinten = (u) => 5.3 + 1.7 * Math.sin(u * 0.137 + 1) + 0.8 * Math.sin(u * 0.31 + 2.3);
  const hVorn = (u) => 2.7 + 1.0 * Math.sin(u * 0.19 + 0.5) + 0.45 * Math.sin(u * 0.53);
  const hNah = (u) => 0.95 + 0.3 * Math.sin(u * 0.43 + 0.9) + 0.14 * Math.sin(u * 1.1);

  function huegelForm(c, u0, u1, f, unten, farbe) {
    c.beginPath();
    c.moveTo(u0, unten);
    for (let u = u0; u <= u1 + 0.01; u += 0.5) c.lineTo(u, f(u));
    c.lineTo(u1, unten);
    c.closePath();
    c.fillStyle = farbe;
    c.fill();
  }

  function fernKachel(i, jahr) {
    const e = FERN.u * view.m;
    const w = Math.round(FERN.b * e), h = Math.round((FERN.hoch + FERN.tief) * e);
    const c = leinwand(w, h);
    const x = c.getContext("2d");
    const wx = (i + 0.5) * w / view.m / FERN.p;
    const P = farben(jahr, stimmungBei(wx));
    const ort = ortBei(wx);
    const u0 = i * FERN.b;
    x.setTransform(w / FERN.b, 0, 0, -e, -u0 * w / FERN.b, FERN.hoch * e);
    const rnd = kern.wuerfel(9000 + i * 7);
    const D = 0.3;
    const f = (k, d = D) => P.zu(k, "h3", d);
    // Von Rand zu Rand gemischt: So stossen die Kacheln ohne Kante aneinander.
    const PL = farben(jahr, stimmungBei(i * w / view.m / FERN.p)), PR = farben(jahr, stimmungBei((i + 1) * w / view.m / FERN.p));
    const quer = (k, d) => { const gr = x.createLinearGradient(u0, 0, u0 + FERN.b, 0); gr.addColorStop(0, PL.zu(k, "h3", d)); gr.addColorStop(1, PR.zu(k, "h3", d)); return gr; };
    const viaD = (n) => n === "pass" || n === "gletscher";
    // Hinten: helle Matten mit Wald und Felsbändern.
    huegelForm(x, u0 - 1, u0 + FERN.b + 1, hHinten, -4, quer("f1", 0.38));
    const hell = P.jahr ? "alpS" : "n1";
    for (let k = -1; k < 4; k += 1) {
      const u = u0 + k * 8 + 2.5;
      poly(x, [u, hHinten(u) - 0.1, u + 4.5, hHinten(u + 4.5) - 0.1, u + 3, hHinten(u + 3) - 1.5, u + 1, hHinten(u + 1) - 0.9], quer(hell, 0.42));
    }
    for (let k = 0; k < 15; k += 1) {
      const u = Math.floor(rnd() * FERN.b * 2) / 2 + u0;
      if (u < u0 + 1.2 || u > u0 + FERN.b - 1.2) continue;
      const hh = 1.1 + rnd() * 0.7;
      tanne(x, u, hHinten(u) - 0.3 - rnd() * 1.1, hh, P, 0.42, rnd);
    }
    if (viaD(ort)) {
      viadukt(x, u0, P, ort, rnd);
      // Wo die Bahn anfängt oder aufhört, verschwindet sie im Tunnel.
      const nb = (n) => ortBei((i + n + 0.5) * w / view.m / FERN.p);
      for (const [n, q] of [[-1, 0], [1, FERN.b]]) {
        if (viaD(nb(n))) continue;
        const u = u0 + q, v = q ? -1 : 1;
        x.beginPath(); x.moveTo(u - v * 2, -4); x.lineTo(u - v * 2, 7.6); x.quadraticCurveTo(u + v * 2.4, 7.7, u + v * 3.6, 5.6); x.quadraticCurveTo(u + v * 4.6, 3, u + v * 6.2, -4); x.closePath(); x.fillStyle = quer("f1", 0.3); x.fill();
        x.beginPath(); x.ellipse(u + v * 3.35, 5.15, 0.75, 1.75, 0, 0, Math.PI); x.fillStyle = P.dunkel("e4", 0.3); x.fill();
      }
    }
    else if (ort === "see") {
      // Der See im Tal: Segel im Sommer, zugefroren im Winter.
      x.fillStyle = P.jahr ? f("alpS", 0.25) : "rgba(74,190,214,1)";
      x.beginPath();
      x.moveTo(u0 + 0.6, 1); x.quadraticCurveTo(u0 + 1.4, 3.5, u0 + 4.5, 3.5); x.lineTo(u0 + FERN.b - 4.5, 3.5); x.quadraticCurveTo(u0 + FERN.b - 1.4, 3.5, u0 + FERN.b - 0.6, 1);
      x.closePath();
      x.fill();
      x.fillStyle = P.jahr ? P.al("h1", 0.25) : "rgba(255,255,255,0.4)";
      for (let k = 0; k < 9; k += 1) x.fillRect(u0 + 3.5 + rnd() * (FERN.b - 9), 2.2 + rnd() * 1.2, 1 + rnd() * 2.4, 0.05);
      if (!P.jahr) for (const q of [5.5, 14.5]) {
        poly(x, [u0 + q - 0.55, 2.85, u0 + q + 0.55, 2.85, u0 + q + 0.38, 2.62, u0 + q - 0.38, 2.62], "#b2432f");
        poly(x, [u0 + q, 2.95, u0 + q, 4.5, u0 + q + 0.8, 3.0], "#ffffff");
        poly(x, [u0 + q - 0.08, 2.95, u0 + q - 0.08, 4.1, u0 + q - 0.55, 3.0], "#ffe2c0");
      }
    }
    // Vorn: dunklere Hügel mit Häusern.
    huegelForm(x, u0 - 1, u0 + FERN.b + 1, hVorn, -4, quer("f2", 0.24));
    if (P.jahr) huegelForm(x, u0 - 1, u0 + FERN.b + 1, (u) => hVorn(u) - 0.25 - 0.2 * Math.sin(u * 1.3), -4, quer("f2", 0.12));
    const leute = ort === "dorf" ? 7 : ort === "gletscher" ? 0 : ort === "see" ? 3 : 2;
    if (ort === "dorf") kirche(x, u0 + 11.5, hVorn(u0 + 11.5) - 0.3, 4.3, P, 0.12);
    for (let k = 0; k < leute; k += 1) {
      const u = u0 + 2 + (k + 0.5 * rnd()) * (FERN.b - 4) / Math.max(1, leute);
      if (ort === "dorf" && Math.abs(u - u0 - 12) < 2.6) continue;
      chalet(x, u, hVorn(u) - 0.35, 1.5 + rnd() * 0.6, P, 0.12, rnd() < 0.5);
    }
    for (let k = 0; k < 13; k += 1) {
      const u = u0 + 1.2 + rnd() * (FERN.b - 2.4);
      if (rnd() < 0.7) tanne(x, u, hVorn(u) - 0.5 - rnd() * 0.9, 1.5 + rnd() * 0.9, P, 0.2, rnd);
    }
    return c;
  }

  // Die rote Bahn auf dem Viadukt – am Pass und beim Gletscher.
  function viadukt(c, u0, P, ort, rnd) {
    const f = (r, d = 0.24) => rgba(misch(r, P.roh.h3, d));
    const stein = P.jahr ? [138, 146, 204] : [206, 178, 150], dunkel = P.jahr ? [92, 100, 168] : [160, 126, 120];
    const oben = 5.15;
    c.fillStyle = f(stein);
    c.beginPath();
    c.rect(u0, oben - 0.55, FERN.b, 0.55);
    for (let k = 0; k < 9; k += 1) {
      const u = u0 + k * (FERN.b / 8);
      c.rect(u - 0.32, 0, 0.64, oben - 0.5);
    }
    c.fill();
    c.fillStyle = f(dunkel);
    for (let k = 0; k < 9; k += 1) { const u = u0 + k * (FERN.b / 8); c.fillRect(u + 0.08, 0, 0.24, oben - 0.5); }
    c.fillStyle = f(stein);
    for (let k = 0; k < 8; k += 1) {
      const u = u0 + (k + 0.5) * (FERN.b / 8);
      c.beginPath();
      c.moveTo(u - 1.5, oben - 0.4);
      c.lineTo(u + 1.5, oben - 0.4);
      c.lineTo(u + 1.5, oben - 1.75);
      c.arc(u, oben - 1.75, 1.18, 0, Math.PI, false);
      c.lineTo(u - 1.5, oben - 1.75);
      c.closePath();
      c.fill("evenodd");
    }
    if (P.jahr) { c.fillStyle = f([255, 255, 255], 0.1); c.fillRect(u0, oben, FERN.b, 0.16); }
    if (ort === "pass" || rnd() < 0.5) {
      for (let k = 0; k < 4; k += 1) {
        const u = u0 + 5 + k * 3.35;
        rund(c, u, oben + 0.18, 3.15, 1.25, 0.18, f([222, 44, 48], 0.06));
        c.fillStyle = P.jahr ? rgba(P.roh.licht) : "#fdf3dc";
        for (let j = 0; j < 4; j += 1) c.fillRect(u + 0.3 + j * 0.7, oben + 0.72, 0.46, 0.4);
        c.fillStyle = P.jahr ? "#ffffff" : "#e8e2dc";
        c.fillRect(u + 0.08, oben + 1.36, 3, P.jahr ? 0.2 : 0.1);
      }
    }
  }

  function nahKachel(i, jahr) {
    const e = NAH.u * view.m;
    const w = Math.round(NAH.b * e), tief = NAH.tief, h = Math.round((NAH.hoch + tief) * e);
    const c = leinwand(w, h);
    const x = c.getContext("2d");
    const wx = (i + 0.5) * w / view.m / NAH.p;
    const P = farben(jahr, stimmungBei(wx));
    const ort = ortBei(wx);
    const u0 = i * NAH.b;
    x.setTransform(w / NAH.b, 0, 0, -e, -u0 * w / NAH.b, NAH.hoch * e);
    const rnd = kern.wuerfel(31000 + i * 13);
    const kahl = ort === "gletscher" || ort === "pass";
    const zahl = kahl ? 2 : 3;
    for (let k = 0; k < zahl; k += 1) {
      const u = u0 + 1.6 + (k + rnd() * 0.7) * (NAH.b - 3.2) / zahl;
      const hh = (kahl ? 1.4 : 1.8) + rnd() * (kahl ? 0.7 : 1.2);
      if (rnd() < (kahl ? 0.9 : 0.6)) tanne(x, u, hNah(u) - 0.25, hh, P, 0.3, rnd);
      else laubbaum(x, u, hNah(u) - 0.2, hh * 0.85, P, 0.26);
    }
    // Die Matte: hell oben, nach unten satter.
    const PL = farben(jahr, stimmungBei(i * w / view.m / NAH.p)), PR = farben(jahr, stimmungBei((i + 1) * w / view.m / NAH.p));
    const quer = x.createLinearGradient(u0, 0, u0 + NAH.b, 0);
    quer.addColorStop(0, PL.zu("n1", "h3", 0.16));
    quer.addColorStop(1, PR.zu("n1", "h3", 0.16));
    huegelForm(x, u0 - 1, u0 + NAH.b + 1, hNah, -tief - 1, quer);
    const gr = x.createLinearGradient(0, 1.4, 0, -1.2);
    gr.addColorStop(0, jahr ? "rgba(74,96,190,0)" : "rgba(38,110,30,0)");
    gr.addColorStop(1, jahr ? "rgba(74,96,190,0.4)" : "rgba(38,110,30,0.5)");
    x.fillStyle = gr;
    x.fill();
    if (jahr) {
      for (let k = 0; k < 5; k += 1) {
        const u = u0 + rnd() * (NAH.b - 3);
        x.beginPath();
        x.moveTo(u, hNah(u) - 0.35);
        x.quadraticCurveTo(u + 1.4, hNah(u) - 0.05, u + 2.8, hNah(u + 2.8) - 0.5);
        x.quadraticCurveTo(u + 1.4, hNah(u) - 0.42, u, hNah(u) - 0.35);
        x.fillStyle = P.al("alpS", 0.75);
        x.fill();
      }
    } else {
      // Gemähte Streifen und Blumen als Tupfer.
      x.save();
      huegelForm(x, u0 - 1, u0 + NAH.b + 1, (u) => hNah(u) - 0.02, -tief - 1, "rgba(0,0,0,0)");
      x.clip();
      for (let k = -1; k < 5; k += 1) poly(x, [u0 + k * 3, -2, u0 + k * 3 + 1.4, -2, u0 + k * 3 + 2.8, 2, u0 + k * 3 + 1.8, 2], P.al("n1", 0.5));
      x.restore();
      for (let k = 0; k < 46; k += 1) {
        const u = u0 + 0.1 + rnd() * (NAH.b - 0.2);
        kreis(x, u, hNah(u) - 0.1 - rnd() * 1.1, 0.035 + rnd() * 0.03, BLUETEN[(rnd() * 5) | 0]);
      }
    }
    // Ein Zaun läuft mit.
    if (!kahl) {
      const fz = rgba(misch(P.roh.e2, P.roh.h3, 0.3));
      for (let k = 0; k < 8; k += 1) { const u = u0 + 0.75 + k * 1.5; x.fillStyle = fz; x.fillRect(u - 0.05, hNah(u) - 0.55, 0.1, 0.62); if (jahr) { x.fillStyle = P.alpS; x.fillRect(u - 0.075, hNah(u) + 0.05, 0.15, 0.06); } }
      x.lineWidth = 0.05;
      x.strokeStyle = fz;
      for (const d of [0.1, 0.32]) { x.beginPath(); for (let u = u0 - 0.2; u <= u0 + NAH.b + 0.21; u += 0.4) x.lineTo(u, hNah(u) - d); x.stroke(); }
    }
    return c;
  }
