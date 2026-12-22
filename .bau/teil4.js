
  // ---------------------------------------------------------------------------
  // Die Figuren: ein Gerippe aus Winkeln, darüber Tusche
  // ---------------------------------------------------------------------------
  // Eine Haltung: 0 Hüfte vor (m), 1 wie hoch er springt (0: die Füsse stehen am Boden),
  // dann Winkel: 2 Rumpf nach vorn, 3 Kopf, 4 Arm vorn (0 hängt, 90 zeigt nach
  // vorn), 5 Ellbogen, 6 Arm hinten, 7 Ellbogen, 8 Bein vorn, 9 Knie (beugt
  // nach hinten), 10 Bein hinten, 11 Knie, 12 Klinge (0 waagrecht vor).
  const haltung = (hx, hy, ...grad) => Float32Array.from([hx, hy, ...grad.map((w) => (w * Math.PI) / 180)]);
  const H = {
    garde: haltung(0, 0, -5, 6, 52, 44, -112, -66, 40, 46, -32, 16, 9),
    garde2: haltung(0, 0, -2, 4, 58, 34, -108, -72, 43, 50, -33, 18, 5),
    ausfall: haltung(0.1, 0, 27, -18, 90, 0, -76, -6, 80, 84, -58, 2, 0),
    hoch: haltung(0.05, 0, 12, -4, 116, -4, -70, -40, 62, 58, -44, 6, 12),
    hieb: haltung(0.08, 0, 32, -14, 72, 6, -120, -30, 70, 68, -52, 4, -22),
    tief: haltung(0.05, 0, 42, -30, 92, 2, -112, 6, 98, 104, -28, 84, 5),
    sprung: haltung(0.1, 0.2, 20, -12, 94, 0, -100, -30, 96, 60, -62, 40, 0),
    parade: haltung(0, 0, -10, 14, 132, 26, -96, -50, 46, 50, -36, 20, 112),
    parade2: haltung(0, 0, 8, -2, 118, 34, -120, -40, 50, 56, -40, 18, 74),
    fehl: haltung(0.12, 0, 60, -30, 58, -18, -150, 24, 72, 40, -56, 26, -46),
    offen: haltung(0.02, 0, 30, -6, 24, 10, -52, 30, 40, 46, -30, 34, -58),
    gruss: haltung(0, 0, -3, 2, 58, 104, -26, 16, 10, 6, -14, 4, 84),
    getroffen: haltung(-0.05, 0, -36, -22, 128, 26, -146, -30, 46, 40, -18, 44, 70),
    knie: haltung(0, 0, 14, 30, 24, 20, -20, 20, 84, 96, -6, 88, -40),
    holen: haltung(-0.04, 0, -14, 10, 118, 66, -70, -30, 34, 34, -36, 14, 150),
    wurf: haltung(-0.04, 0, -18, 12, 148, 60, 52, 10, 40, 26, -34, 12, 0),
    geworfen: haltung(0.05, 0, 26, -10, 84, -8, -60, -20, 60, 54, -44, 6, 0),
    schild: haltung(0, 0, 8, -2, 62, 40, -30, 60, 36, 40, -30, 18, 30),
    flug: haltung(0, 0, -30, -30, 140, 24, -150, -40, 74, 60, 26, 70, 60),
    kauern: haltung(0, 0, 46, 24, 60, 70, -20, 70, 112, 118, 96, 122, 30),
  };
  const mischen = (aus, a, b, k) => { for (let i = 0; i < 13; i += 1) aus[i] = a[i] + (b[i] - a[i]) * k; return aus; };
  const nach = (aus, ziel, k) => { for (let i = 0; i < 13; i += 1) aus[i] += (ziel[i] - aus[i]) * k; return aus; };
  const P1 = new Float32Array(13), P2 = new Float32Array(13);
  const G = Math.PI / 180;
  // Laufen: phi ist, wie weit er im Schritt ist, vor wie sehr er sich vorlegt.
  function laufen(aus, phi, vor, stark) {
    const s = Math.sin(phi), c = Math.cos(phi);
    aus[0] = 0; aus[1] = 0;
    aus[2] = (8 + vor) * G; aus[3] = (-4 - vor * 0.5) * G;
    aus[4] = (44 - 10 * s) * G; aus[5] = 62 * G;
    aus[6] = (-24 + 34 * s * stark) * G; aus[7] = (50 + 14 * s) * G;
    aus[8] = (12 + 40 * s * stark) * G; aus[9] = (12 + 62 * Math.max(0, c) * stark) * G;
    aus[10] = (12 - 40 * s * stark) * G; aus[11] = (12 + 62 * Math.max(0, -c) * stark) * G;
    aus[12] = (38 + 6 * s) * G;
    return aus;
  }

  // Was die Arten unterscheidet. gross/breit: der Körper; hut, feder, klinge.
  const TYP = {
    held: { gross: 1.04, breit: 1, hut: "krempe", feder: "gross", klinge: 1.02, schaerpe: true, spitzbart: true },
    // Der Gegner in der Bestenliste: derselbe Fechter in einer einzigen Farbe.
    r: { gross: 1.04, breit: 1, hut: "krempe", feder: "gross", klinge: 1.02, umhang: 0.95 },
    g: { gross: 0.98, breit: 1, hut: "krempe", feder: "klein", klinge: 0.82, rock: true },
    h: { gross: 1.16, breit: 1.28, hut: "krempe", feder: "busch", klinge: 0.86, schaerpe: true, schultern: true, umhang: 0.62 },
    m: { gross: 1.05, breit: 1.05, hut: "schlapp", klinge: 0.8, mantel: true },
    w: { gross: 1, breit: 0.92, hut: "tuch", bandelier: true, klinge: 0 },
    s: { gross: 1.08, breit: 1.18, hut: "helm", schild: true, klinge: 0.7, rock: true },
    l: { gross: 0.96, breit: 0.88, hut: "zopf", klinge: 0.78, fahne: true },
    d: { gross: 1.2, breit: 1.1, hut: "krempe", feder: "doppel", klinge: 1.02, umhang: 1.05, schultern: true, schaerpe: true, spitzbart: true },
  };

  // Umriss: Ist eine Farbe gesetzt, wird alles in ihr und etwas dicker gemalt –
  // so leuchtet, wer in Reichweite ist.
  let umriss = null, umrissDick = 0.09;
  function fuell(q, farbe) {
    if (umriss) {
      q.fillStyle = umriss; q.strokeStyle = umriss; q.lineWidth = umrissDick; q.lineJoin = "round";
      q.fill(); q.stroke();
    } else { q.fillStyle = farbe; q.fill(); }
  }
  function glied(q, x1, y1, r1, x2, y2, r2) {
    const a = Math.atan2(y2 - y1, x2 - x1);
    q.moveTo(x1 + Math.cos(a + Math.PI / 2) * r1, y1 + Math.sin(a + Math.PI / 2) * r1);
    q.arc(x1, y1, r1, a + Math.PI / 2, a + Math.PI * 1.5);
    q.arc(x2, y2, r2, a - Math.PI / 2, a + Math.PI / 2);
    q.closePath();
  }
  // Eine Feder: geschwungen, mit Kerben an der Unterseite.
  function feder(q, x, y, w0, len, breite, bieg, farbe) {
    const n = 8;
    q.beginPath();
    let X = x, Y = y, w = w0;
    const st = len / n;
    q.moveTo(X, Y);
    for (let i = 1; i <= n; i += 1) {
      w += bieg / n;
      X += Math.cos(w) * st; Y += Math.sin(w) * st;
      const u = i / n, b = breite * Math.sin(Math.PI * Math.pow(u, 0.65)) + 0.004;
      q.lineTo(X - Math.sin(w) * b, Y + Math.cos(w) * b);
    }
    for (let i = n; i >= 1; i -= 1) {
      const u = i / n, b = breite * Math.sin(Math.PI * Math.pow(u, 0.65)) * (i % 2 ? 1.05 : 0.6) + 0.004;
      q.lineTo(X + Math.sin(w) * b, Y - Math.cos(w) * b);
      X -= Math.cos(w) * st; Y -= Math.sin(w) * st;
      w -= bieg / n;
    }
    q.closePath();
    fuell(q, farbe);
  }

  // Wo die Schulter und die Klingenspitze der zuletzt gemalten Figur sind.
  const gelenk = { sx: 0, sy: 0, hx: 0, hy: 0, kx: 0, ky: 0 };

  // Eine Figur, nach +x gewandt, der Boden bei y = 0. F: tusche, hell, akz
  // (ihre Farbe), akz2 (dunkler). o: wehen (0…1, wie schnell sie ist), ohneHut,
  // ohneKlinge, auf (Schild 0 zu … 1 offen), messer (hält eins).
  function figur(q, art, P, F, t, o) {
    const T = TYP[art], b = T.breit, tusche = F.tusche;
    const wehen = o.wehen || 0;
    const L1 = 0.46, L2 = 0.45;
    const kvx = L1 * Math.sin(P[8]), kvy = -L1 * Math.cos(P[8]), wv = P[8] - P[9];
    const khx = L1 * Math.sin(P[10]), khy = -L1 * Math.cos(P[10]), wh = P[10] - P[11];
    const fvx = kvx + L2 * Math.sin(wv), fvy = kvy - L2 * Math.cos(wv);
    const fhx = khx + L2 * Math.sin(wh), fhy = khy - L2 * Math.cos(wh);
    const hx = P[0], hy = 0.055 - Math.min(fvy, fhy) + P[1];
    const sr = Math.sin(P[2]), cr = Math.cos(P[2]);
    const nx = hx + 0.56 * sr, ny = hy + 0.56 * cr;          // Hals
    const sx = hx + 0.47 * sr, sy = hy + 0.47 * cr;          // Schultern
    gelenk.sx = sx; gelenk.sy = sy; gelenk.hx = hx; gelenk.hy = hy;
    const arm = (w, e, r) => { const ex = sx + 0.29 * Math.sin(w), ey = sy - 0.29 * Math.cos(w); return [ex, ey, ex + 0.27 * Math.sin(w + e), ey - 0.27 * Math.cos(w + e), r]; };
    const stiefel = (fx, fy, w, kx, ky) => {
      const r = hy + fy < 0.13 ? 0 : clamp(w * 0.75, -1.2, 0.5);
      glied(q, hx + fx, hy + fy, 0.05, hx + fx + 0.15 * Math.cos(r), hy + fy - 0.022 + 0.15 * Math.sin(r), 0.03);
      glied(q, hx + lerp(kx, fx, 0.12), hy + lerp(ky, fy, 0.12), 0.088 * b, hx + lerp(kx, fx, 0.4), hy + lerp(ky, fy, 0.4), 0.056);
    };

    // Der Umhang der Gegner weht hinter ihnen.
    if (T.umhang) umhangMalen(q, sx, sy, T.umhang, wehen, t, F, b);
    // Hinten: Arm und Bein.
    const [ex2, ey2, hx2, hy2] = arm(P[6], P[7]);
    q.beginPath();
    glied(q, sx - 0.02, sy, 0.068 * b, ex2, ey2, 0.05);
    glied(q, ex2, ey2, 0.05, hx2, hy2, 0.036);
    glied(q, hx, hy, 0.098 * b, hx + khx, hy + khy, 0.066);
    glied(q, hx + khx, hy + khy, 0.062, hx + fhx, hy + fhy, 0.044);
    stiefel(fhx, fhy, wh, khx, khy);
    fuell(q, tusche);
    q.beginPath();
    glied(q, lerp(ex2, hx2, 0.6), lerp(ey2, hy2, 0.6), 0.055, lerp(ex2, hx2, 0.82), lerp(ey2, hy2, 0.82), 0.042);
    fuell(q, F.hell);
    // Vorn: das Bein, der Rumpf mit Schössen.
    q.beginPath();
    glied(q, hx, hy, 0.1 * b, hx + kvx, hy + kvy, 0.068);
    glied(q, hx + kvx, hy + kvy, 0.064, hx + fvx, hy + fvy, 0.045);
    stiefel(fvx, fvy, wv, kvx, kvy);
    fuell(q, tusche);
    q.save();
    q.translate(hx, hy);
    q.rotate(-P[2]);
    const wipp = 0.02 * Math.sin(t * 9 + hx);
    q.beginPath();
    q.moveTo(-0.1 * b, 0.02);
    q.quadraticCurveTo(-0.15 * b, 0.26, -0.135 * b, 0.42);
    q.quadraticCurveTo(-0.1 * b, 0.52, -0.045, 0.57);
    q.lineTo(0.05, 0.57);
    q.quadraticCurveTo(0.15 * b, 0.48, 0.15 * b, 0.36);
    q.quadraticCurveTo(0.13 * b, 0.16, 0.1 * b, 0.02);
    q.lineTo(0.19 * b + wipp, -0.17);
    q.quadraticCurveTo(0.02, -0.12, -0.05, -0.15);
    q.lineTo((-0.2 - 0.1 * wehen) * b - wipp, -0.16 + 0.05 * wehen);
    q.closePath();
    fuell(q, tusche);
    if (T.rock) {
      // Der Waffenrock in seiner Farbe, mit einem hellen Streifen.
      q.beginPath();
      q.moveTo(-0.075 * b, 0.47); q.lineTo(0.08 * b, 0.47); q.quadraticCurveTo(0.13 * b, 0.25, 0.1 * b, 0.02);
      q.lineTo(0.15 * b + wipp, -0.18); q.lineTo((-0.13 - 0.12 * wehen) * b, -0.18 + 0.03 * wehen); q.quadraticCurveTo(-0.09 * b, 0.2, -0.075 * b, 0.47);
      fuell(q, F.akz);
      if (!umriss) { q.beginPath(); q.rect(-0.03 * b, 0.2, 0.085 * b, 0.035); q.rect(-0.005 * b, 0.12, 0.035 * b, 0.19); q.rect(-0.1 * b, 0.0, 0.2 * b, 0.032); fuell(q, F.hell); }
    }
    if (T.schaerpe || T.bandelier) {
      q.beginPath();
      q.moveTo(-0.12 * b, 0.46); q.lineTo(-0.06 * b, 0.52); q.lineTo(0.13 * b, 0.1); q.lineTo(0.1 * b, 0.03);
      q.closePath();
      fuell(q, F.akz);
      if (T.bandelier && !umriss) { q.beginPath(); for (let i = 0; i < 3; i += 1) q.rect(-0.06 * b + i * 0.05, 0.36 - i * 0.11, 0.022, 0.1); fuell(q, F.hell); }
    }
    if (T.schaerpe) { q.beginPath(); q.moveTo(-0.11 * b, 0.05); q.lineTo(-0.1 * b, -0.02); q.lineTo((-0.26 - 0.16 * wehen) * b, -0.2 + 0.16 * wehen + wipp); q.lineTo((-0.17 - 0.16 * wehen) * b, -0.24 + 0.16 * wehen - wipp); q.closePath(); fuell(q, F.akz); }
    // Der Kragen.
    q.beginPath(); q.moveTo(-0.085, 0.53); q.lineTo(-0.04, 0.6); q.lineTo(0.06, 0.6); q.lineTo(0.12, 0.5); q.lineTo(0.02, 0.535); q.closePath();
    fuell(q, F.hell);
    q.restore();
    if (T.fahne) {
      // Der Läufer zieht seine Schärpe wie eine Fahne nach.
      const l = 0.35 + 0.75 * wehen;
      q.beginPath(); q.moveTo(hx - 0.07, hy + 0.1); q.lineTo(hx - 0.05, hy + 0.01);
      q.quadraticCurveTo(hx - l * 0.6, hy - 0.12 + 0.07 * Math.sin(t * 13), hx - l, hy + 0.02 + 0.08 * Math.sin(t * 15 + 1));
      q.lineTo(hx - l * 0.93, hy + 0.12 + 0.08 * Math.sin(t * 15 + 1));
      q.quadraticCurveTo(hx - l * 0.55, hy + 0.02 + 0.07 * Math.sin(t * 13), hx - 0.07, hy + 0.1);
      fuell(q, F.akz);
    }

    // Der Kopf und was darauf sitzt.
    q.save();
    q.translate(nx, ny);
    q.rotate(-(P[2] * 0.35 + P[3]));
    q.translate(0.015, 0.125);
    if (T.hut !== "helm" && T.hut !== "tuch") {
      // Das Haar fällt auf den Kragen.
      q.beginPath(); q.moveTo(0.02, 0.08); q.quadraticCurveTo(-0.17, 0.1, -0.15 - 0.03 * wehen, -0.06); q.quadraticCurveTo(-0.17 - 0.07 * wehen, -0.13, -0.1 - 0.05 * wehen, -0.17); q.quadraticCurveTo(-0.02, -0.15, 0.0, -0.05); q.closePath();
      fuell(q, tusche);
    }
    q.beginPath();
    q.arc(0, 0, 0.102, 0, TAU);
    q.moveTo(0.085, 0.045); q.lineTo(0.148, -0.008); q.lineTo(0.09, -0.03); q.closePath();
    if (T.spitzbart) { q.moveTo(0.02, -0.08); q.lineTo(0.105, -0.055); q.lineTo(0.082, -0.165); q.closePath(); }
    fuell(q, tusche);
    if (!umriss) { q.beginPath(); q.moveTo(0.04, 0.012); q.lineTo(0.088, 0.02); q.lineTo(0.084, 0.0); q.closePath(); fuell(q, F.hell); }
    if (!o.ohneHut) hutMalen(q, T, F, t, wehen);
    q.restore();
    if (T.schultern) { q.beginPath(); q.ellipse(sx, sy + 0.03, 0.13 * b, 0.055, -P[2], 0, TAU); fuell(q, F.akz); }

    // Der Mantel hüllt ihn ein, nur Kopf und Klinge schauen heraus.
    if (T.mantel) {
      const w = wehen, r1 = 0.035 * Math.sin(t * 8), r2 = 0.04 * Math.sin(t * 8 + 2);
      q.beginPath();
      q.moveTo(nx + 0.09, ny - 0.02);
      q.quadraticCurveTo(sx + 0.2, sy - 0.2, hx + 0.24 - 0.05 * w, hy - 0.32 + r1);
      q.lineTo(hx + 0.1 - 0.1 * w, hy - 0.4 + r2); q.lineTo(hx - 0.02 - 0.12 * w, hy - 0.33 + r1); q.lineTo(hx - 0.18 - 0.22 * w, hy - 0.44 + 0.1 * w + r2);
      q.lineTo(hx - 0.34 - 0.34 * w, hy - 0.4 + 0.22 * w + r1);
      q.quadraticCurveTo(hx - 0.3 - 0.12 * w, sy - 0.25, nx - 0.13, ny + 0.0);
      q.quadraticCurveTo(nx - 0.12, ny + 0.12, nx - 0.02, ny + 0.06);
      q.closePath();
      fuell(q, F.akz);
      if (!umriss) {
        q.beginPath(); q.moveTo(nx - 0.04, ny - 0.02); q.quadraticCurveTo(sx - 0.02, sy - 0.3, hx - 0.18 - 0.22 * w, hy - 0.44 + 0.1 * w + r2); q.lineTo(hx - 0.34 - 0.34 * w, hy - 0.4 + 0.22 * w + r1); q.quadraticCurveTo(hx - 0.3 - 0.12 * w, sy - 0.25, nx - 0.13, ny); q.closePath();
        fuell(q, F.akz2);
      }
    }

    // Der Arm vorn mit der Klinge.
    const [ex, ey, hx1, hy1] = arm(P[4], P[5]);
    const kl = P[12], ck = Math.cos(kl), sk = Math.sin(kl);
    gelenk.kx = hx1 + ck * T.klinge; gelenk.ky = hy1 + sk * T.klinge;
    if (T.klinge && !o.ohneKlinge) {
      q.lineCap = "round";
      if (umriss) { q.strokeStyle = umriss; q.lineWidth = 0.05 + umrissDick; q.beginPath(); q.moveTo(hx1, hy1); q.lineTo(gelenk.kx, gelenk.ky); q.stroke(); }
      else {
        q.beginPath();
        q.moveTo(hx1 - sk * 0.03, hy1 + ck * 0.03); q.lineTo(gelenk.kx, gelenk.ky); q.lineTo(hx1 + sk * 0.03, hy1 - ck * 0.03); q.closePath();
        q.fillStyle = tusche; q.fill();
        q.strokeStyle = F.stahl || F.hell; q.lineWidth = 0.02; q.beginPath(); q.moveTo(hx1 + ck * 0.12, hy1 + sk * 0.12); q.lineTo(hx1 + ck * T.klinge * 0.95, hy1 + sk * T.klinge * 0.95); q.stroke();
        // Der Korb.
        q.fillStyle = tusche;
        q.beginPath(); q.ellipse(hx1 + ck * 0.055, hy1 + sk * 0.055, 0.032, 0.088, kl, 0, TAU); q.fill();
      }
    }
    if (o.messer) messerMalen(q, hx1, hy1, 1.9, F);
    q.beginPath();
    glied(q, sx, sy, 0.076 * b, ex, ey, 0.056);
    glied(q, ex, ey, 0.056, hx1, hy1, 0.038);
    q.moveTo(hx1 + 0.045, hy1); q.arc(hx1, hy1, 0.045, 0, TAU);
    fuell(q, tusche);
    q.beginPath();
    glied(q, lerp(ex, hx1, 0.55), lerp(ey, hy1, 0.55), 0.064, lerp(ex, hx1, 0.8), lerp(ey, hy1, 0.8), 0.045);
    fuell(q, F.hell);
    if (T.schild) {
      const a = o.auf || 0;
      q.save();
      q.translate(lerp(sx + 0.36, hx - 0.05, a), lerp(sy - 0.2, hy + 0.12, a));
      q.rotate(lerp(-0.05, 0.9, a));
      const schildPfad = (k) => { q.beginPath(); q.moveTo(-0.13 * k, 0.4 * k); q.quadraticCurveTo(0.09 * k, 0.5 * k, 0.17 * k, 0.32 * k); q.quadraticCurveTo(0.23 * k, -0.1 * k, 0.02 * k, -0.55 * k); q.quadraticCurveTo(-0.2 * k, -0.15 * k, -0.13 * k, 0.4 * k); };
      schildPfad(1.12); fuell(q, tusche);
      if (!umriss) {
        schildPfad(0.93); fuell(q, F.akz);
        q.beginPath(); q.moveTo(0.0, 0.33); q.lineTo(0.045, 0.33); q.lineTo(0.035, 0.1); q.lineTo(0.15, 0.1); q.lineTo(0.15, 0.03); q.lineTo(0.033, 0.03); q.lineTo(0.015, -0.33); q.lineTo(-0.02, 0.03); q.lineTo(-0.11, 0.03); q.lineTo(-0.11, 0.1); q.lineTo(-0.01, 0.1); q.closePath(); fuell(q, F.hell);
      }
      q.restore();
    }
  }

  function hutMalen(q, T, F, t, wehen) {
    const w = Math.sin(t * 5.3) * 0.05 + Math.sin(t * 11) * 0.04 * wehen;
    if (T.hut === "krempe" || T.hut === "schlapp") {
      const sch = T.hut === "schlapp";
      q.save();
      q.translate(-0.005, 0.045);
      if (T.feder === "gross") { feder(q, -0.03, 0.1, 2.35 + w, 0.58 + 0.06 * wehen, 0.075, 1.3 - 0.45 * wehen, F.akz); }
      else if (T.feder === "klein") { feder(q, -0.04, 0.1, 2.0 + w, 0.36, 0.05, 1.15 - 0.4 * wehen, F.akz); }
      else if (T.feder === "busch") {
        feder(q, 0.05, 0.12, 1.55 + w * 0.6, 0.5, 0.1, 1.0, F.akz);
        feder(q, -0.02, 0.12, 1.95 + w, 0.62, 0.11, 1.3 - 0.3 * wehen, F.akz);
        feder(q, -0.07, 0.1, 2.5 + w * 1.2, 0.56, 0.095, 1.3 - 0.4 * wehen, F.akz);
      } else if (T.feder === "doppel") {
        feder(q, -0.01, 0.12, 2.0 + w, 0.7, 0.085, 1.5 - 0.4 * wehen, F.akz);
        feder(q, -0.06, 0.1, 2.6 + w * 1.2, 0.62, 0.075, 1.4 - 0.4 * wehen, F.hell);
      }
      q.beginPath();
      if (sch) {
        q.moveTo(-0.32, -0.03); q.quadraticCurveTo(-0.2, 0.05, -0.12, 0.06); q.quadraticCurveTo(-0.1, 0.17, 0.0, 0.18); q.quadraticCurveTo(0.09, 0.17, 0.11, 0.06);
        q.quadraticCurveTo(0.2, 0.03, 0.28, -0.06); q.quadraticCurveTo(0.1, -0.01, -0.02, 0.0); q.quadraticCurveTo(-0.2, -0.01, -0.32, -0.03);
      } else {
        q.moveTo(-0.32, 0.12); q.quadraticCurveTo(-0.21, 0.03, -0.12, 0.06); q.lineTo(-0.1, 0.18); q.quadraticCurveTo(-0.01, 0.235, 0.085, 0.175); q.lineTo(0.115, 0.055);
        q.quadraticCurveTo(0.2, 0.05, 0.29, 0.0); q.quadraticCurveTo(0.14, -0.015, 0.0, -0.01); q.quadraticCurveTo(-0.2, -0.02, -0.32, 0.12);
      }
      q.closePath();
      fuell(q, F.tusche);
      if (!umriss) { q.beginPath(); q.moveTo(-0.117, 0.075); q.lineTo(-0.11, 0.11); q.quadraticCurveTo(0, 0.125, 0.098, 0.105); q.lineTo(0.106, 0.07); q.quadraticCurveTo(0, 0.088, -0.117, 0.075); fuell(q, F.akz); }
      q.restore();
    } else if (T.hut === "tuch") {
      q.beginPath(); q.moveTo(0.1, 0.025); q.quadraticCurveTo(0.1, 0.12, 0.0, 0.125); q.quadraticCurveTo(-0.12, 0.11, -0.112, 0.0); q.closePath(); fuell(q, F.akz);
      for (const k of [0, 1]) { q.beginPath(); q.moveTo(-0.1, 0.05); q.quadraticCurveTo(-0.22, 0.05 + w - k * 0.06, -0.33 - 0.05 * wehen, -0.06 - k * 0.09 + w * 2 + 0.1 * wehen); q.lineTo(-0.27, -0.09 - k * 0.09 + w * 2 + 0.08 * wehen); q.quadraticCurveTo(-0.18, -0.02 - k * 0.05, -0.1, 0.0); q.closePath(); fuell(q, F.akz); }
    } else if (T.hut === "helm") {
      q.beginPath(); q.moveTo(-0.24, 0.03); q.quadraticCurveTo(-0.14, 0.05, -0.12, 0.06); q.quadraticCurveTo(-0.1, 0.2, 0.0, 0.2); q.quadraticCurveTo(0.1, 0.2, 0.12, 0.05); q.quadraticCurveTo(0.17, 0.05, 0.25, 0.09); q.quadraticCurveTo(0.13, -0.01, 0.0, 0.0); q.quadraticCurveTo(-0.14, -0.01, -0.24, 0.03); q.closePath(); fuell(q, F.tusche);
      q.beginPath(); q.moveTo(-0.13, 0.14); q.quadraticCurveTo(-0.08, 0.33, 0.06, 0.27); q.quadraticCurveTo(0.12, 0.24, 0.1, 0.17); q.quadraticCurveTo(0.0, 0.24, -0.13, 0.14); fuell(q, F.akz);
    } else if (T.hut === "zopf") {
      q.beginPath(); q.moveTo(0.1, 0.03); q.quadraticCurveTo(0.09, 0.13, -0.01, 0.125); q.quadraticCurveTo(-0.13, 0.12, -0.12, 0.0); q.closePath(); fuell(q, F.tusche);
      q.beginPath(); q.moveTo(-0.09, 0.09); q.quadraticCurveTo(-0.28, 0.12 + w * 2, -0.42 - 0.08 * wehen, 0.02 + w * 3 + 0.05 * wehen); q.quadraticCurveTo(-0.26, 0.0 + w, -0.1, 0.02); q.closePath(); fuell(q, F.akz);
      q.beginPath(); q.moveTo(0.104, 0.045); q.lineTo(-0.115, 0.06); q.lineTo(-0.115, 0.025); q.lineTo(0.106, 0.01); q.closePath(); fuell(q, F.akz);
    }
  }

  function umhangMalen(q, sx, sy, len, wehen, t, F, b) {
    const w = 0.22 + 0.95 * wehen;
    const dx = -Math.sin(w), dy = -Math.cos(w), px = -dy, py = dx;     // px, py: quer, nach vorn-unten
    const r = (i) => 0.05 * Math.sin(t * 7 + i * 1.9);
    const X = sx + 0.02, Y = sy + 0.05;
    q.beginPath();
    q.moveTo(X + 0.06, Y);
    q.quadraticCurveTo(X + dx * len * 0.5 + px * 0.16, Y + dy * len * 0.5 + py * 0.16, X + dx * len + px * (0.2 + r(0)), Y + dy * len + py * (0.2 + r(0)));
    for (let i = 1; i <= 4; i += 1) { const u = lerp(0.2, -0.24, i / 4), l = len * (i % 2 ? 0.9 : 1.02) + r(i); q.lineTo(X + dx * l + px * u, Y + dy * l + py * u); }
    q.quadraticCurveTo(X + dx * len * 0.5 - px * 0.24 * b, Y + dy * len * 0.5 - py * 0.24 * b, X - 0.13 * b, Y + 0.03);
    q.closePath();
    fuell(q, F.akz2);
    if (!umriss) {
      q.beginPath();
      q.moveTo(X - 0.02, Y + 0.02);
      q.quadraticCurveTo(X + dx * len * 0.5 - px * 0.05, Y + dy * len * 0.5 - py * 0.05, X + dx * len - px * 0.02, Y + dy * len - py * 0.02);
      for (let i = 2; i <= 4; i += 1) { const u = lerp(0.2, -0.24, i / 4), l = len * (i % 2 ? 0.9 : 1.02) + r(i); q.lineTo(X + dx * l + px * u, Y + dy * l + py * u); }
      q.quadraticCurveTo(X + dx * len * 0.5 - px * 0.24 * b, Y + dy * len * 0.5 - py * 0.24 * b, X - 0.13 * b, Y + 0.03);
      q.closePath();
      fuell(q, F.akz);
    }
  }

  function messerMalen(q, x, y, w, F) {
    q.save(); q.translate(x, y); q.rotate(w);
    q.beginPath(); q.moveTo(0, 0.034); q.lineTo(0.26, 0.026); q.lineTo(0.36, 0); q.lineTo(0.26, -0.026); q.lineTo(0, -0.034); q.closePath();
    fuell(q, F.tusche);
    if (!umriss) { q.beginPath(); q.moveTo(0.02, 0.012); q.lineTo(0.31, 0.004); q.lineTo(0.02, -0.018); q.closePath(); fuell(q, F.hell); }
    q.beginPath(); q.rect(-0.03, -0.07, 0.035, 0.14); q.rect(-0.17, -0.03, 0.15, 0.06); fuell(q, F.akz);
    q.restore();
  }
