
  // ---------------------------------------------------------------------------
  // Bildschirm: Schnee, Schrift, Zeichen
  // ---------------------------------------------------------------------------
  // Das Rauschen: einmal gewürfelt, in jedem Bild anders hingelegt.
  let rauschBild = null;
  function rauschen(c, b, h, a = 1) {
    if (!rauschBild) {
      rauschBild = flaeche(256, 256);
      const q = rauschBild.getContext("2d"), d = q.createImageData(256, 256), r = malWuerfel(200);
      for (let i = 0; i < d.data.length; i += 4) { const v = r() < 0.5 ? r() * 70 : 90 + r() * 165; d.data[i] = v; d.data[i + 1] = v; d.data[i + 2] = Math.min(255, v * 1.08 + 8); d.data[i + 3] = 255; }
      q.putImageData(d, 0, 0);
    }
    const m = Math.max(1.6, b / 240), s = 256 * m;
    c.globalAlpha = a; c.imageSmoothingEnabled = false;
    const ox = -Math.random() * s, oy = -Math.random() * s;
    for (let y = oy; y < h; y += s) for (let x = ox; x < b; x += s) c.drawImage(rauschBild, x, y, s, s);
    c.imageSmoothingEnabled = true; c.globalAlpha = 1;
  }

  // Ein Wort im Bild, wie vom Schriftgenerator: weiss, dunkler Rand, ein
  // Farbsaum wie bei einer alten Röhre. Einmal gemalt, dann nur gelegt.
  const wortBreite = (t) => { const c = messBild; c.font = `900 17px ${FETT}`; return Math.min(84, c.measureText(t).width); };
  const messBild = flaeche(2, 2).getContext("2d");
  const wortBild = (t) => vorrat(`alle:wort${t}`, 92, 22, (c) => {
    let gr = 17;
    c.font = `900 ${gr}px ${FETT}`;
    const b = c.measureText(t).width; if (b > 84) gr *= 84 / b;
    c.font = `900 ${gr}px ${FETT}`; c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round";
    c.lineWidth = gr * 0.3; c.strokeStyle = "rgba(8,6,20,.92)"; c.strokeText(t, 46, 11.6);
    c.fillStyle = "rgba(255,40,80,.85)"; c.fillText(t, 45.3, 11.6); c.fillStyle = "rgba(40,220,255,.85)"; c.fillText(t, 46.7, 11.6);
    c.fillStyle = "#fffef4"; c.fillText(t, 46, 11.4);
  });

  // Die Zeichen der Gesten: eine Hand und ein Pfeil, 26 × 20 gross.
  function handZeichen(c, x, y, g = 1, w = 0) {
    c.save(); c.translate(x, y); c.rotate(w); c.scale(g, g);
    const F = () => { c.beginPath(); rundPfad(c, -1.5, 0, 3, 8, 1.5); rundPfad(c, -3.6, 5.6, 8.8, 6.6, 2.6); rundPfad(c, -5.6, 5, 2.8, 5, 1.4); };
    F(); st(c, "rgba(8,6,20,.92)", 2.2); F(); c.fillStyle = "#fffef4"; c.fill(); for (let i = 0; i < 2; i += 1) str(c, 1.4 + i * 1.9, 6, 1.4 + i * 1.9, 8.4, "rgba(20,16,40,.45)", 0.4); c.restore();
  }
  const pfeil2 = (c, x, y, w, g, f = "#ffe14a") => { c.save(); c.translate(x, y); c.rotate(w); c.scale(g, g); const p = [-5, -1.5, 1, -1.5, 1, -4.6, 6, 0, 1, 4.6, 1, 1.5, -5, 1.5]; vl(c, p); st(c, "rgba(8,6,20,.92)", 2); vl(c, p, f); c.restore(); };
  // k: 0 bis 1, der Lauf der Geste.
  const ZEICHEN = {
    tipp(c, k) { const d = k < 0.35 ? Math.sin((k / 0.35) * Math.PI) : 0; if (d > 0.3) for (let i = 0; i < 5; i += 1) { const w = -Math.PI + i * Math.PI / 4; str(c, Math.cos(w) * 4, -6 + Math.sin(w) * 4, Math.cos(w) * 7, -6 + Math.sin(w) * 7, "#ffe14a", 1.2); } handZeichen(c, 0, -5 + (1 - d) * 2.4); },
    halten(c, k) { kr(c, 0, -4.4, 6); st(c, "rgba(8,6,20,.92)", 3.4); kr(c, 0, -4.4, 6); st(c, "rgba(255,255,255,.35)", 1.7); c.beginPath(); c.arc(0, -4.4, 6, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, k * 1.25)); st(c, "#ffe14a", 1.9, "butt"); handZeichen(c, 0, -4.8 + (k > 0.85 ? 2.4 : 0)); },
    seiten(c, k) { const l = k < 0.5; pfeil2(c, -9, 0, Math.PI, l ? 1.5 : 1.1, l ? "#ffe14a" : "#fffef4"); pfeil2(c, 9, 0, 0, l ? 1.1 : 1.5, l ? "#fffef4" : "#ffe14a"); },
    hoch(c, k) { pfeil2(c, 7, -1, -Math.PI / 2, 1.4); handZeichen(c, -3, 3 - weich(k * 1.5) * 11); },
    runter(c, k) { pfeil2(c, 7, -1, Math.PI / 2, 1.4); handZeichen(c, -3, -9 + weich(k * 1.5) * 11); },
    wisch(c, k) { for (let i = 0; i < 4; i += 1) { const w = i * Math.PI / 2; pfeil2(c, Math.cos(w) * 8, Math.sin(w) * 6.6, w, 0.85, Math.floor(k * 4) === i ? "#ffe14a" : "#fffef4"); } handZeichen(c, 0, -4, 0.8); },
    saege(c, k) { pfeil2(c, -9.6, 3, Math.PI, 1.1); pfeil2(c, 9.6, 3, 0, 1.1); handZeichen(c, Math.sin(k * TAU * 2) * 6, -6); },
    senk(c, k) { pfeil2(c, 8, -5.4, -Math.PI / 2, 1); pfeil2(c, 8, 5.4, Math.PI / 2, 1); handZeichen(c, -2, -5 + Math.sin(k * TAU) * 5); },
    waag(c, k) { pfeil2(c, -10, 3, Math.PI, 1); pfeil2(c, 10, 3, 0, 1); handZeichen(c, Math.sin(k * TAU) * 6, -6); },
    warten(c, k) { const p = 1 - Math.abs(Math.sin(k * TAU)) * 0.1; kr(c, 0, 0, 8 * p); st(c, "rgba(8,6,20,.92)", 3.6); kr(c, 0, 0, 8 * p); st(c, "#ffe14a", 1.9); re(c, -3.2, -3.8, 2.2, 7.6, "#fffef4"); re(c, 1, -3.8, 2.2, 7.6, "#fffef4"); },
    nichts(c, k) { handZeichen(c, 0, -5, 0.95); kr(c, 0, 0, 8.8); st(c, "rgba(8,6,20,.92)", 3.6); kr(c, 0, 0, 8.8); st(c, "#ff4a3a", 2.1); str(c, -6.2, -6.2, 6.2, 6.2, "#ff4a3a", 2.1 + Math.sin(k * TAU) * 0.2); },
  };

  // Das Testbild der Sendepause. n: Nummer des nächsten Blocks.
  function testbildMalen(c, n, titel) {
    re(c, 0, 0, B, H, "#7d7d7d");
    for (let i = 0; i <= 14; i += 1) { re(c, i * 7.15 - 0.2, 0, 0.4, H, "#e8e8e8"); re(c, 0, i * 7.15 - 0.2, B, 0.4, "#e8e8e8"); }
    for (let i = 0; i < 14; i += 1) { if (i % 2) { re(c, i * 7.15, 0, 7.15, 3.4, "#fff"); re(c, i * 7.15, 86.6, 7.15, 3.4, "#fff"); } else { re(c, i * 7.15, 0, 7.15, 3.4, "#111"); re(c, i * 7.15, 86.6, 7.15, 3.4, "#111"); } }
    c.save(); kr(c, 50, 45, 40); c.clip();
    re(c, 0, 0, B, H, "#111"); re(c, 0, 5, B, 9, "#f4f4f4"); ["#d8d23a", "#38cfd0", "#3bc24a", "#cf3fc6", "#d3382f", "#2f45c9"].forEach((f, i) => re(c, 10 + i * 13.4, 14, 13.5, 17, f)); for (let i = 0; i < 8; i += 1) { const v = Math.round((i / 7) * 255); re(c, 10 + i * 10, 62, 10.1, 9, `rgb(${v},${v},${v})`); } for (let i = 0; i < 40; i += 1) re(c, 12 + i * 1.95, 71, 0.95, 6, i % 2 ? "#fff" : "#111"); re(c, 0, 77, B, 14, "#d8d23a"); re(c, 42, 77, 16, 14, "#d3382f");
    c.restore(); kr(c, 50, 45, 40); st(c, "#fff", 0.9);
    text(c, "GROSI-TV", 50, 9.6, 5.6, "#111"); text(c, titel, 50, 39.4, 9.4, "#fff"); text(c, `TEMPO ${n + 1}`, 43, 50.4, 10.8, "#ffe14a");
  }

  // ---------------------------------------------------------------------------
  // Die Stube
  // ---------------------------------------------------------------------------
  const view = { cssW: 0, cssH: 0, dpr: 1, frei: 0, hoch: true, T: null };
  const ebene = {};                                 // die Leinwände der Stube

  // Wo alles steht (CSS-Pixel). Hochkant füllt das Gerät die Breite, quer
  // steht es in der Mitte der Stube, das Bedienfeld rechts vom Bild.
  function aufteilen(w, h, frei) {
    const hoch = h - frei > w * 1.05;
    const L = { hoch, w, h, frei };
    if (hoch) {
      const platz = h - frei;
      let gw = Math.min(w - Math.max(10, w * 0.03), 760);
      const mass = (g) => { const bz = g * 0.042, sw = g - bz * 2, sh = sw * 0.9, ph = klemm(g * 0.19, 46, 120), kh = g * 0.25; return { bz, sw, sh, ph, kh, gh: bz + sh + bz * 0.7 + ph + bz * 0.7 }; };
      let m = mass(gw);
      while (m.kh * 0.86 + m.gh + Math.max(54, h * 0.12) > platz && gw > 160) { gw -= 4; m = mass(gw); }
      const rest = platz - (m.kh * 0.86 + m.gh);
      L.gx = (w - gw) / 2; L.gy = frei + m.kh * 0.86 + Math.min(rest * 0.2, 46); L.gw = gw; L.gh = m.gh; L.bz = m.bz;
      L.sx = L.gx + m.bz; L.sy = L.gy + m.bz; L.sw = m.sw; L.sh = m.sh;
      L.px = L.sx; L.py = L.sy + m.sh + m.bz * 0.7; L.pw = m.sw; L.ph = m.ph;
      L.kh = m.kh;
    } else {
      // Ganz flach (Telefon quer): Der Kater darf neben die Schildchen oben.
      const flach = h < 480, unten = Math.max(20, h * (flach ? 0.09 : 0.15));
      let sh = (h - frei * (flach ? 0.5 : 1) - unten) / 1.3;
      sh = Math.min(sh, (w * 0.86) / 1.44);
      const sw = sh / 0.9, bz = sh * 0.046, pw = sw * 0.2;
      L.gw = bz * 3 + sw + pw; L.gh = sh + bz * 2; L.kh = sh * 0.25; L.bz = bz;
      L.gx = (w - L.gw) / 2; L.gy = h - unten - L.gh - sh * 0.02;
      L.sx = L.gx + bz; L.sy = L.gy + bz; L.sw = sw; L.sh = sh;
      L.px = L.sx + sw + bz; L.py = L.sy; L.pw = pw; L.ph = sh;
    }
    L.kw = L.kh * 1.75; L.kx = L.gx + L.gw * (hoch ? 0.5 : h < 480 ? 0.84 : 0.52) - L.kw * 0.5; L.ky = L.gy - L.kh * 0.86;
    L.boden = L.gy + L.gh + L.gw * 0.018;            // Oberkante des Möbels
    // Das Fenster: hochkant hinter dem Kater, quer links an der Wand.
    if (hoch) { const fw = Math.min(w * 0.5, 330); L.fx = w * 0.07; L.fw = fw; L.fy = -20; L.fh = L.gy - 6 - L.fy - L.kh * 0.1; } else { L.fw = Math.max(40, Math.min(L.gx - w * 0.045, h * 0.36)); L.fx = (L.gx - L.fw) / 2 - w * 0.006; L.fy = Math.max(h * 0.1, 40); L.fh = h * 0.46; }
    return L;
  }

  // Holz: Grundton, Maserung, ein paar Astlöcher.
  function holz(c, x, y, w, h, saat, F, quer = true) {
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    re(c, x, y, w, h, F[0]);
    const r = malWuerfel(saat), lang = quer ? w : h, breit = quer ? h : w;
    for (let q = 0; q < breit; q += 1.4 + r() * 2.6) {
      const f = r() < 0.55 ? F[1] : F[2]; c.globalAlpha = 0.1 + r() * 0.28; c.beginPath();
      const a = r() * 9, b = 1 + r() * 3.4;
      for (let i = 0; i <= 14; i += 1) { const l = (i / 14) * lang, v = q + Math.sin(i * 0.5 + a) * b + Math.sin(i * 0.17 + a * 2) * b * 1.6; if (quer) c.lineTo(x + l, y + v); else c.lineTo(x + v, y + l); }
      c.strokeStyle = f; c.lineWidth = 0.6 + r() * 1.5; c.stroke();
    }
    c.globalAlpha = 1; c.restore();
  }
  const TEAK = ["#8a4b23", "#5d2c10", "#b26a35"], NUSS = ["#5e3317", "#3a1c0a", "#834c25"];

  function tapete(c, w, h, L) {
    // Siebzigerjahre: Ogee-Muster in Braun, Orange und Senf
    const g = Math.max(44, Math.min(w, h) * 0.125), k = flaeche(g * view.dpr, g * 1.5 * view.dpr), q = k.getContext("2d");
    q.scale(k.width / g, k.height / (g * 1.5));
    re(q, 0, 0, g, g * 1.5, "#8c4a1c");
    const tropfen = (x, y, s, f) => { q.beginPath(); q.moveTo(x, y - 0.75 * g * s); q.bezierCurveTo(x + 0.18 * g * s, y - 0.42 * g * s, x + 0.5 * g * s, y - 0.4 * g * s, x + 0.5 * g * s, y); q.bezierCurveTo(x + 0.5 * g * s, y + 0.4 * g * s, x + 0.18 * g * s, y + 0.42 * g * s, x, y + 0.75 * g * s); q.bezierCurveTo(x - 0.18 * g * s, y + 0.42 * g * s, x - 0.5 * g * s, y + 0.4 * g * s, x - 0.5 * g * s, y); q.bezierCurveTo(x - 0.5 * g * s, y - 0.4 * g * s, x - 0.18 * g * s, y - 0.42 * g * s, x, y - 0.75 * g * s); q.fillStyle = f; q.fill(); };
    for (const [x, y] of [[0, 0], [g, 0], [0, g * 1.5], [g, g * 1.5], [g / 2, g * 0.75]]) { tropfen(x, y, 0.95, "#c96a24"); tropfen(x, y, 0.72, "#e39a35"); tropfen(x, y, 0.52, "#8c4a1c"); tropfen(x, y, 0.32, "#f0c26a"); tropfen(x, y, 0.15, "#7a3512"); }
    c.save(); c.fillStyle = c.createPattern(k, "repeat"); c.scale(1 / view.dpr, 1 / view.dpr); c.fillRect(0, 0, w * view.dpr, h * view.dpr); c.restore();
    // Abendschatten: oben und aussen dunkler
    const mx = L.gx + L.gw / 2, my = L.gy + L.gh * 0.4;
    c.fillStyle = rgrad(c, mx, my, L.gw * 0.3, Math.max(w, h) * 0.8, 0, "rgba(40,14,10,.32)", 0.5, "rgba(36,12,14,.62)", 1, "rgba(20,6,14,.88)"); c.fillRect(0, 0, w, h);
  }

  // Der Himmel im Fenster, je Block ein anderer.
  const HIMMEL = [
    ["#5f79b8", "#f2a65e", "#ffdf9a", "#7a5a78", "abend"], ["#35386f", "#c0506a", "#ff9f5a", "#4b2f52", "rot"], ["#121b4a", "#3b4f96", "#8f86b8", "#1d2147", "blau"],
    ["#060a24", "#12204f", "#2a3d78", "#0c1230", "nacht"], ["#151a2c", "#2f3a55", "#54607c", "#12172a", "schnee"], ["#04101f", "#0b3242", "#1f6a62", "#071722", "licht"], ["#2a1c4a", "#a04a78", "#ffc08a", "#33203f", "morgen"],
  ];
  function himmelMalen(k, n) {
    const c = k.getContext("2d"), w = k.width, h = k.height, F = HIMMEL[n % HIMMEL.length], r = malWuerfel(300 + n);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = grad(c, 0, 0, 0, h, 0, F[0], 0.62, F[1], 0.85, F[2]); c.fillRect(0, 0, w, h);
    if (n % 7 >= 2) for (let i = 0; i < 46; i += 1) kr(c, r() * w, r() * h * 0.7, (0.4 + r() * 1.1) * w / 220, `rgba(255,250,230,${0.3 + r() * 0.6})`);
    if (F[4] === "abend") { c.fillStyle = rgrad(c, w * 0.62, h * 0.7, 2, w * 0.7, 0, "rgba(255,244,190,1)", 0.12, "rgba(255,214,120,.8)", 1, "rgba(255,180,90,0)"); c.fillRect(0, 0, w, h); }
    if (F[4] === "nacht" || F[4] === "blau") { const g = w * (F[4] === "nacht" ? 0.13 : 0.07), mx = w * 0.66, my = h * 0.42; c.fillStyle = rgrad(c, mx, my, g * 0.6, g * 3.4, 0, "rgba(230,236,255,.5)", 1, "rgba(200,215,255,0)"); c.fillRect(0, 0, w, h); kr(c, mx, my, g, "#f7f2da"); kr(c, mx - g * 0.3, my - g * 0.2, g * 0.22, "#e3dcc0"); kr(c, mx + g * 0.3, my + g * 0.3, g * 0.16, "#e3dcc0"); }
    if (F[4] === "licht") for (let i = 0; i < 26; i += 1) { const x = (i / 26) * w; c.fillStyle = grad(c, 0, h * 0.1, 0, h * 0.7, 0, "rgba(90,255,190,0)", 0.6, `rgba(90,255,190,${0.16 + 0.12 * Math.sin(i * 0.7)})`, 1, "rgba(90,255,190,0)"); c.fillRect(x, h * (0.12 + 0.08 * Math.sin(i * 0.5)), w / 20, h * 0.56); }
    // Dächer und Hügel draussen
    c.beginPath(); c.moveTo(0, h); c.lineTo(0, h * 0.84); c.quadraticCurveTo(w * 0.3, h * 0.72, w * 0.55, h * 0.84); c.quadraticCurveTo(w * 0.8, h * 0.76, w, h * 0.86); c.lineTo(w, h); c.closePath(); c.fillStyle = F[3]; c.globalAlpha = 0.6; c.fill(); c.globalAlpha = 1;
    for (let i = 0; i < 6; i += 1) { const x = (i / 6) * w - 4, b = w * 0.19, y = h * (0.9 + (i % 3) * 0.02); vl(c, [x, h, x, y, x + b / 2, y - b * 0.42, x + b, y, x + b, h], F[3]); if (n % 7 >= 1) { re(c, x + b * 0.28, y + b * 0.1, b * 0.13, b * 0.16, "#ffd27a"); if (i % 2) re(c, x + b * 0.58, y + b * 0.1, b * 0.13, b * 0.16, "#ffb95a"); } if (F[4] === "schnee") vl(c, [x - 2, y, x + b / 2, y - b * 0.46, x + b + 2, y, x + b * 0.86, y, x + b / 2, y - b * 0.3, x + b * 0.14, y], "#eef3ff"); }
    if (F[4] === "schnee") for (let i = 0; i < 90; i += 1) kr(c, r() * w, r() * h, (0.7 + r() * 1.7) * w / 220, `rgba(255,255,255,${0.5 + r() * 0.5})`);
  }

  function blume(c, x, y, g) {
    // Ein Gummibaum: grosse, glänzende Blätter
    const B0 = [[0, -1.02, -0.15, 0.4], [-0.32, -0.8, -0.9, 0.42], [0.34, -0.76, 0.85, 0.42], [-0.42, -0.45, -1.35, 0.4], [0.44, -0.42, 1.3, 0.42], [-0.14, -0.66, -0.5, 0.34], [0.16, -0.6, 0.45, 0.34], [-0.2, -0.28, -1.7, 0.3], [0.22, -0.24, 1.75, 0.3]];
    c.save(); c.translate(x, y); c.scale(g, g);
    c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(0.05, -0.5, 0, -0.95); st(c, "#3a2412", 0.05);
    for (const [bx, by, w, l] of B0) { c.save(); c.translate(bx * 0.4, by + 0.1); c.rotate(w); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(0.2, -l * 0.3, 0.19, -l * 0.85, 0, -l * 1.15); c.bezierCurveTo(-0.19, -l * 0.85, -0.2, -l * 0.3, 0, 0); c.fillStyle = grad(c, -0.15, 0, 0.17, 0, 0, "#0f3a26", 0.49, "#2f7d4a", 0.51, "#1d5a35", 1, "#4da869"); c.fill(); c.restore(); }
    c.restore();
  }

  function stubeMalen(L) {
    const k = ebene.grund, w = L.w, h = L.h, d = view.dpr;
    k.width = Math.round(w * d); k.height = Math.round(h * d);
    const c = k.getContext("2d"); c.setTransform(d, 0, 0, d, 0, 0);
    tapete(c, w, h, L);
    const hoch = L.hoch, m = L.gw / 400;
    // --- Fenster mit Vorhang -------------------------------------------------------
    const F = [L.fx, L.fy, L.fw, L.fh], fr = Math.max(5, L.fw * 0.045);
    re(c, F[0] - fr * 1.7 + 3, F[1] - fr + 5, F[2] + fr * 3.4, F[3] + fr * 2.4, "rgba(0,0,0,.4)");
    re(c, F[0] - fr * 1.7, F[1] - fr * 1.7, F[2] + fr * 3.4, F[3] + fr * 3.4, "#e9dcc2"); re(c, F[0] - fr * 0.7, F[1] - fr * 0.7, F[2] + fr * 1.4, F[3] + fr * 1.4, "#c8b690");
    c.clearRect(F[0], F[1], F[2], F[3]);
    re(c, F[0] + F[2] / 2 - fr * 0.45, F[1], fr * 0.9, F[3], "#e9dcc2"); re(c, F[0], F[1] + F[3] * 0.36, F[2], fr * 0.7, "#e9dcc2");
    re(c, F[0] - fr * 2.6, F[1] + F[3] + fr * 0.9, F[2] + fr * 5.2, fr * 1.5, "#f3e8d0"); re(c, F[0] - fr * 2.6, F[1] + F[3] + fr * 2.1, F[2] + fr * 5.2, fr * 0.5, "rgba(0,0,0,.35)");
    // Geranien auf dem Sims
    if (!hoch) for (let i = 0; i < 3; i += 1) { const x = F[0] + F[2] * (0.2 + i * 0.3), y = F[1] + F[3] + fr * 0.9; vl(c, [x - fr * 1.5, y - fr * 2.4, x + fr * 1.5, y - fr * 2.4, x + fr * 1.1, y, x - fr * 1.1, y], "#a8492c"); const r = malWuerfel(320 + i); for (let q = 0; q < 12; q += 1) kr(c, x + (r() - 0.5) * fr * 4, y - fr * 3 - r() * fr * 2.4, fr * 0.7, "#2f6b3a"); for (let q = 0; q < 9; q += 1) kr(c, x + (r() - 0.5) * fr * 3.6, y - fr * 4 - r() * fr * 2.4, fr * 0.6, r() < 0.5 ? "#e8364c" : "#ff6a6a"); }
    const vorhang = (x, b, s) => { for (let i = 0; i < 7; i += 1) { const q = b / 7, x0 = x + i * q; c.fillStyle = grad(c, x0, 0, x0 + q, 0, 0, "#6e2a1e", 0.45, "#c25a34", 1, "#5c2018"); c.beginPath(); c.moveTo(x0, F[1] - fr * 3); c.lineTo(x0 + q + 0.5, F[1] - fr * 3); c.quadraticCurveTo(x0 + q * 0.5 + (s ? 4 : -4), F[1] + F[3] * 0.6, x0 + q + (s ? 3 : -3), F[1] + F[3] + fr * 4); c.lineTo(x0 + (s ? 3 : -3), F[1] + F[3] + fr * 4); c.quadraticCurveTo(x0 - q * 0.5 + (s ? 4 : -4), F[1] + F[3] * 0.6, x0, F[1] - fr * 3); c.fill(); } };
    vorhang(F[0] - fr * 3.2, F[2] * 0.2, 0); vorhang(F[0] + F[2] * 0.86, F[2] * 0.2, 1); if (!hoch) { re(c, F[0] - fr * 4.4, F[1] - fr * 4, F[2] + fr * 8.8, fr * 1.2, "#3a1c0a"); kr(c, F[0] - fr * 4.6, F[1] - fr * 3.4, fr * 1.1, "#c98a3a"); kr(c, F[0] + F[2] + fr * 4.6, F[1] - fr * 3.4, fr * 1.1, "#c98a3a"); }
    // --- Bilder und die Kuckucksuhr ---------------------------------------------------
    const rahmen = (x, y, b, hh, n) => { re(c, x + 3, y + 4, b, hh, "rgba(0,0,0,.45)"); holz(c, x, y, b, hh, 330 + n, NUSS); re(c, x + b * 0.09, y + b * 0.09, b * 0.82, hh - b * 0.18, "#f0e6cf"); c.save(); c.beginPath(); c.rect(x + b * 0.16, y + b * 0.16, b * 0.68, hh - b * 0.32); c.clip(); const ix = x + b * 0.16, iy = y + b * 0.16, iw = b * 0.68, ih = hh - b * 0.32;
      if (n === 0) { c.fillStyle = grad(c, 0, iy, 0, iy + ih, 0, "#9ec9e2", 1, "#e9f1ea"); c.fillRect(ix, iy, iw, ih); vl(c, [ix, iy + ih * 0.8, ix + iw * 0.3, iy + ih * 0.42, ix + iw * 0.44, iy + ih * 0.56, ix + iw * 0.62, iy + ih * 0.16, ix + iw * 0.76, iy + ih * 0.42, ix + iw, iy + ih * 0.62, ix + iw, iy + ih, ix, iy + ih], "#6f8296"); vl(c, [ix + iw * 0.62, iy + ih * 0.16, ix + iw * 0.7, iy + ih * 0.31, ix + iw * 0.62, iy + ih * 0.36, ix + iw * 0.54, iy + ih * 0.32], "#fff"); re(c, ix, iy + ih * 0.78, iw, ih * 0.3, "#5b8a4a"); } else { re(c, ix, iy, iw, ih, "#b9a27e"); const gx = ix + iw / 2, gy = iy + ih * 0.42, g = iw * 0.21; c.fillStyle = rgrad(c, gx, gy, g * 0.4, iw * 0.7, 0, "#d9c39c", 1, "#94805c"); c.fillRect(ix, iy, iw, ih); c.beginPath(); c.moveTo(ix + iw * 0.06, iy + ih); c.quadraticCurveTo(ix + iw * 0.14, iy + ih * 0.7, gx, iy + ih * 0.66); c.quadraticCurveTo(ix + iw * 0.86, iy + ih * 0.7, ix + iw * 0.94, iy + ih); c.closePath(); c.fillStyle = "#5a3f52"; c.fill(); for (let i = 0; i < 5; i += 1) kr(c, gx - g * 0.7 + i * g * 0.35, iy + ih * 0.7 + Math.abs(i - 2) * -g * 0.08 + g * 0.16, g * 0.13, "#fdf6e4"); kr(c, gx, gy - g * 1.18, g * 0.52, "#e9e4da"); kr(c, gx, gy - g * 0.2, g * 1.22, "#f1ede4"); ell(c, gx, gy + g * 0.12, g * 0.92, g * 1.06, "#ecc9a2"); c.beginPath(); c.moveTo(gx - g * 0.96, gy); c.quadraticCurveTo(gx - g * 0.6, gy - g * 0.75, gx, gy - g * 0.62); c.quadraticCurveTo(gx + g * 0.6, gy - g * 0.75, gx + g * 0.96, gy); c.quadraticCurveTo(gx + g * 0.9, gy - g * 1.25, gx, gy - g * 1.3); c.quadraticCurveTo(gx - g * 0.9, gy - g * 1.25, gx - g * 0.96, gy); c.fillStyle = "#f7f3ea"; c.fill(); for (const q of [-1, 1]) { kr(c, gx + q * g * 0.37, gy + g * 0.02, g * 0.29, "rgba(255,255,255,.5)"); kr(c, gx + q * g * 0.37, gy + g * 0.02, g * 0.29); st(c, "#4a3222", Math.max(0.7, g * 0.08)); kr(c, gx + q * g * 0.37, gy + g * 0.04, g * 0.08, "#2a1a10"); ell(c, gx + q * g * 0.52, gy + g * 0.46, g * 0.2, g * 0.13, "rgba(226,120,100,.5)"); } str(c, gx - g * 0.09, gy, gx + g * 0.09, gy, "#4a3222", Math.max(0.6, g * 0.07)); c.beginPath(); c.arc(gx, gy + g * 0.42, g * 0.34, 0.25, Math.PI - 0.25); st(c, "#a4483c", Math.max(0.8, g * 0.1)); }
      c.restore(); };
    const uhr = (x, y, g) => { c.save(); c.translate(x, y); c.scale(g, g); re(c, -0.42, 0.7, 0.03, 1.1, "#c9a14a"); re(c, 0.36, 0.7, 0.03, 0.8, "#c9a14a"); ell(c, -0.4, 1.9, 0.08, 0.17, "#7a4a1e"); ell(c, 0.38, 1.6, 0.08, 0.17, "#7a4a1e"); re(c, -0.02, 0.7, 0.04, 0.5, "#c9a14a"); kr(c, 0, 1.25, 0.11, "#d9b04a"); vl(c, [-0.62, 0.78, -0.62, -0.1, 0.62, -0.1, 0.62, 0.78], "#6b3a18"); vl(c, [-0.86, 0.02, 0, -0.8, 0.86, 0.02, 0.72, 0.14, 0, -0.56, -0.72, 0.14], "#3f200c"); for (const s of [-1, 1]) for (let i = 0; i < 4; i += 1) ell(c, s * (0.25 + i * 0.18), -0.6 + i * 0.18, 0.13, 0.07, "#2f6b3a", s * 0.8); kr(c, 0, 0.36, 0.33, "#f4e8cc"); kr(c, 0, 0.36, 0.33); st(c, "#3f200c", 0.05); for (let i = 0; i < 12; i += 1) { const w = i * TAU / 12; kr(c, Math.cos(w) * 0.26, 0.36 + Math.sin(w) * 0.26, 0.022, "#3f200c"); } str(c, 0, 0.36, 0.05, 0.14, "#1a0d05", 0.035); str(c, 0, 0.36, 0.17, 0.42, "#1a0d05", 0.045); rd(c, -0.14, -0.32, 0.28, 0.3, 0.12, "#1a0d05"); c.restore(); };
    if (hoch) { const x = w * 0.72, y = Math.max(L.frei - 6, 40), b = w * 0.2; rahmen(x, y + 4, b, b * 1.12, 1); } else {
      const rx = L.gx + L.gw + (w - L.gx - L.gw) * 0.5, b = Math.min(w * 0.085, h * 0.17);
      uhr(rx + b * 0.62, h * 0.24, b * 0.42); rahmen(rx - b * 1.32, h * 0.14, b, b * 1.2, 1); rahmen(rx - b * 1.44, h * 0.14 + b * 1.42, b * 1.24, b * 0.94, 0);
    }
    // --- Das Möbel ------------------------------------------------------------------------
    const y0 = L.boden, tief = h - y0, mx0 = hoch ? 0 : Math.max(0, L.gx - L.gw * 0.16), mw = hoch ? w : Math.min(w, L.gw * 1.32);
    const boden = hoch ? h : h - Math.max(8, h * 0.035);
    if (!hoch) { holz(c, 0, h - h * 0.075, w, h * 0.075, 341, ["#4a2712", "#2a1206", "#6b3c1c"]); re(c, 0, h - h * 0.075, w, 2, "rgba(255,200,140,.2)"); re(c, 0, h - h * 0.095, w, h * 0.02, "#3a1c0a"); }
    if (!hoch) { re(c, mx0 + mw * 0.04, boden - 4, mw * 0.03, h - boden + 4, "#241005"); re(c, mx0 + mw * 0.93, boden - 4, mw * 0.03, h - boden + 4, "#241005"); }
    holz(c, mx0, y0, mw, boden - y0, 342, TEAK); c.fillStyle = grad(c, 0, y0, 0, boden, 0, "rgba(255,210,150,.12)", 0.12, "rgba(0,0,0,.1)", 1, "rgba(10,2,0,.62)"); c.fillRect(mx0, y0, mw, boden - y0);
    const platte = Math.max(9, tief * 0.1); re(c, mx0, y0 + platte, mw, 2.4, "rgba(0,0,0,.5)"); re(c, mx0, y0, mw, 1.6, "rgba(255,220,170,.55)");
    // Schubladen mit Knöpfen
    const n = hoch ? 2 : 3, th = boden - y0 - platte - 8; if (th > 26) for (let i = 0; i < n; i += 1) { const b = mw / n, x = mx0 + i * b + b * 0.04; re(c, x, y0 + platte + 7, b * 0.92, th - 4, "rgba(0,0,0,.28)"); holz(c, x + 2, y0 + platte + 8, b * 0.92 - 4, th - 7, 344 + i, TEAK); c.fillStyle = grad(c, 0, y0 + platte, 0, boden, 0, "rgba(0,0,0,.12)", 1, "rgba(10,2,0,.6)"); c.fillRect(x + 2, y0 + platte + 8, b * 0.92 - 4, th - 7); re(c, x + 2, y0 + platte + 8, b * 0.92 - 4, 1.4, "rgba(255,210,160,.3)"); const kx = x + b * 0.46, ky = y0 + platte + 8 + Math.min(th * 0.42, 60); kr(c, kx + 1.5, ky + 2.5, 7 * m + 2, "rgba(0,0,0,.45)"); c.fillStyle = rgrad(c, kx - 2, ky - 3, 1, 8 * m + 2, 0, "#fff0c0", 0.4, "#c98a3a", 1, "#5f3510"); kr(c, kx, ky, 6 * m + 2); c.fill(); }
    // --- Häkeldeckli unter dem Gerät ----------------------------------------------------------
    const dx = L.gx + L.gw * 0.03, dw = L.gw * 0.94, z = 13, zb = dw / z, zh = Math.min(zb * 0.9, tief * 0.44);
    c.save(); c.shadowColor = "rgba(0,0,0,.45)"; c.shadowBlur = 5 * d; c.shadowOffsetY = 2 * d; c.beginPath(); c.moveTo(dx, y0 - 1.5); for (let i = 0; i < z; i += 1) c.arc(dx + zb * (i + 0.5), y0 + zh * 0.42, zb / 2, Math.PI, 0, true); c.lineTo(dx + dw, y0 - 1.5); c.closePath(); c.fillStyle = "#f7f0df"; c.fill(); c.restore();
    for (let i = 0; i < z; i += 1) { const x = dx + zb * (i + 0.5), y = y0 + zh * 0.42; for (let q = 0; q < 7; q += 1) { const w0 = q * Math.PI / 6; ell(c, x + Math.cos(w0) * zb * 0.32, y + Math.sin(w0) * zb * 0.32, zb * 0.055, zb * 0.075, "#8a5a34", w0 + Math.PI / 2); } kr(c, x, y + zb * 0.05, zb * 0.1, "#8a5a34"); kr(c, x, y + zb * 0.05, zb * 0.045, "#f7f0df"); } for (let i = 0; i < z * 2; i += 1) kr(c, dx + zb * 0.5 * (i + 0.5), y0 + zh * 0.12, zb * 0.06, "#8a5a34");
    // --- Der Fernseher ----------------------------------------------------------------------------
    const G = [L.gx, L.gy, L.gw, L.gh], rad = L.gw * 0.035;
    c.save(); c.shadowColor = "rgba(0,0,0,.7)"; c.shadowBlur = 26 * d; c.shadowOffsetY = 8 * d; rd(c, G[0], G[1], G[2], G[3], rad, "#2a1206"); c.restore();
    for (const s of [0.12, 0.88]) vl(c, [G[0] + G[2] * s - 9 * m, G[1] + G[3] - 2, G[0] + G[2] * s + 9 * m, G[1] + G[3] - 2, G[0] + G[2] * s + 6 * m, y0 + 1, G[0] + G[2] * s - 6 * m, y0 + 1], "#1a0a03");
    c.save(); rd(c, G[0], G[1], G[2], G[3], rad); c.clip(); holz(c, G[0], G[1], G[2], G[3], 350, ["#a5602c", "#6b3210", "#cf8a4a"]); c.fillStyle = grad(c, 0, G[1], 0, G[1] + G[3], 0, "rgba(255,226,170,.34)", 0.06, "rgba(255,220,160,0)", 0.7, "rgba(0,0,0,.12)", 1, "rgba(0,0,0,.5)"); c.fillRect(G[0], G[1], G[2], G[3]); c.restore();
    rd(c, G[0] + 0.8, G[1] + 0.8, G[2] - 1.6, G[3] - 1.6, rad); st(c, "rgba(255,220,160,.35)", 1.4);
    // Chromrahmen und schwarze Maske
    const S = [L.sx, L.sy, L.sw, L.sh], cr = L.bz * 0.42, sr = L.sw * 0.075;
    rd(c, S[0] - cr, S[1] - cr, S[2] + cr * 2, S[3] + cr * 2, sr + cr, "#1a0a03"); c.fillStyle = grad(c, S[0], S[1], S[0] + S[2] * 0.4, S[1] + S[3], 0, "#fff6e0", 0.3, "#9a8c78", 0.55, "#f3e6cc", 0.8, "#6b5d4a", 1, "#d8c7a6"); rd(c, S[0] - cr * 0.86, S[1] - cr * 0.86, S[2] + cr * 1.72, S[3] + cr * 1.72, sr + cr * 0.8); c.fill(); rd(c, S[0] - cr * 0.34, S[1] - cr * 0.34, S[2] + cr * 0.68, S[3] + cr * 0.68, sr + cr * 0.3, "#0b0a0c");
    pultMalen(c, L);
    // --- Links und rechts vom Gerät -----------------------------------------------------------------
    if (hoch) { if (tief > 70) { const g = Math.min(tief * 0.9, w * 0.42); blume(c, w * 1.0, y0 + tief * 0.55 + g * 0.3, g); } } else {
      const g = Math.min(h * 0.4, L.gx * 1.0); const px = L.gx * 0.34, py = h * 0.93; blume(c, px, py - g * 0.3, g); vl(c, [px - g * 0.22, py - g * 0.34, px + g * 0.22, py - g * 0.34, px + g * 0.16, py, px - g * 0.16, py], "#d98a2a"); re(c, px - g * 0.24, py - g * 0.37, g * 0.48, g * 0.06, "#f0a63c"); for (let i = 0; i < 4; i += 1) kr(c, px - g * 0.13 + i * g * 0.087, py - g * 0.17, g * 0.03, "#7a3512");
      // Stehlampe rechts
      const lx = L.gx + L.gw + (w - L.gx - L.gw) * 0.64, ly = h * 0.95, lh = h * 0.42, lb = Math.min(h * 0.115, (w - L.gx - L.gw) * 0.3); c.fillStyle = rgrad(c, lx, ly - lh, 4, lb * 3.4, 0, "rgba(255,206,120,.62)", 0.4, "rgba(255,180,90,.22)", 1, "rgba(255,170,80,0)"); c.fillRect(lx - lb * 3.4, ly - lh - lb * 3.4, lb * 6.8, lb * 6.8); re(c, lx - 2.4, ly - lh, 5, lh, "#c98a3a"); ell(c, lx, ly, lb * 0.5, lb * 0.12, "#8a5a24"); c.fillStyle = grad(c, 0, ly - lh - lb * 0.72, 0, ly - lh + lb * 0.42, 0, "#ffb85a", 0.5, "#fff0bd", 1, "#ffb14a"); vl(c, [lx - lb * 0.56, ly - lh - lb * 0.72, lx + lb * 0.56, ly - lh - lb * 0.72, lx + lb, ly - lh + lb * 0.42, lx - lb, ly - lh + lb * 0.42]); c.fill(); for (let i = -3; i < 4; i += 1) str(c, lx + i * lb * 0.17, ly - lh - lb * 0.7, lx + i * lb * 0.29, ly - lh + lb * 0.4, "rgba(180,90,20,.35)", 1); for (let i = 0; i < 17; i += 1) { const x = lx - lb + (i / 16) * lb * 2; re(c, x - 0.8, ly - lh + lb * 0.42, 1.6, lb * 0.13, "#c9672a"); }
    }
  }

  // Das Bedienfeld ohne Lichter: Fassungen, Drehknöpfe, Lautsprecher.
  function pultMalen(c, L) {
    const { px, py, pw, ph, hoch } = L, r = Math.min(pw, ph) * 0.09;
    rd(c, px, py, pw, ph, r, "#1a120d"); c.fillStyle = grad(c, 0, py, 0, py + ph, 0, "#3b2c22", 0.5, "#271b14", 1, "#17100b"); rd(c, px + 1.4, py + 1.4, pw - 2.8, ph - 2.8, r); c.fill(); rd(c, px + 1, py + 1, pw - 2, ph - 2, r); st(c, "rgba(232,200,140,.4)", 1.2);
    const P = pultMasse(L);
    // LED-Fenster
    rd(c, P.lx - 3, P.ly - 3, P.lw + 6, P.lh + 6, 5, "#c9b48a"); rd(c, P.lx - 1.4, P.ly - 1.4, P.lw + 2.8, P.lh + 2.8, 4, "#050805");
    // Fassungen der Sicherungen
    for (let i = 0; i < 3; i += 1) { const x = P.sx + (hoch ? i * P.sd : 0), y = P.sy + (hoch ? 0 : i * P.sd); rd(c, x - P.sw / 2 - 2, y - P.sh / 2 - 2, P.sw + 4, P.sh + 4, 5, "#0b0705"); }
    text(c, "SICHERUNGEN", hoch ? P.sx + P.sd : P.sx, hoch ? P.sy + P.sh / 2 + ph * 0.13 : P.sy - P.sh / 2 - pw * 0.13, hoch ? ph * 0.115 : pw * 0.092, "#d9bf8a", NORMAL, "center", 800);
    // Drehknöpfe
    for (const [x, y, g] of P.k) { kr(c, x + 1.6, y + 3, g, "rgba(0,0,0,.6)"); c.fillStyle = grad(c, x - g, y - g, x + g, y + g, 0, "#fff3d6", 0.35, "#b39a70", 0.6, "#6b5636", 1, "#d9c08e"); kr(c, x, y, g); c.fill(); for (let i = 0; i < 26; i += 1) { const w = i * TAU / 26; str(c, x + Math.cos(w) * g * 0.84, y + Math.sin(w) * g * 0.84, x + Math.cos(w) * g * 0.98, y + Math.sin(w) * g * 0.98, "rgba(50,30,10,.5)", 1); } c.fillStyle = grad(c, x - g * 0.6, y - g * 0.6, x + g * 0.6, y + g * 0.6, 0, "#8d7850", 1, "#f3e3bd"); kr(c, x, y, g * 0.66); c.fill(); str(c, x, y, x + g * 0.36, y - g * 0.46, "#2a1a0a", Math.max(1.6, g * 0.13)); }
    // Lautsprecher
    if (P.g) { const [gx, gy, gw, gh] = P.g; for (let y = gy; y < gy + gh; y += Math.max(3.4, gh / 14)) { rd(c, gx, y, gw, Math.max(1.6, gh / 34), 1, "#080503"); re(c, gx, y + Math.max(1.6, gh / 34), gw, 0.6, "rgba(232,200,140,.25)"); } }
    text(c, "GROSI COLOR", hoch ? P.k[0][0] - ph * 0 + (P.k[1][0] - P.k[0][0]) / 2 : px + pw / 2, hoch ? py + ph * 0.87 : py + ph * 0.965, hoch ? ph * 0.115 : pw * 0.092, "#d9bf8a", SERIF, "center", 700);
  }
  function pultMasse(L) {
    const { px, py, pw, ph, hoch } = L;
    if (hoch) return { lx: px + ph * 0.18, ly: py + ph * 0.22, lw: ph * 0.98, lh: ph * 0.56, sx: px + pw * 0.44, sy: py + ph * 0.42, sd: ph * 0.44, sw: ph * 0.26, sh: ph * 0.52, k: [[px + pw - ph * 1.12, py + ph * 0.43, ph * 0.27], [px + pw - ph * 0.44, py + ph * 0.43, ph * 0.27]], g: null };
    return { lx: px + pw * 0.12, ly: py + pw * 0.14, lw: pw * 0.76, lh: pw * 0.44, sx: px + pw * 0.5, sy: py + ph * 0.32, sd: ph * 0.085, sw: pw * 0.66, sh: ph * 0.062, k: [[px + pw * 0.5, py + ph * 0.625, pw * 0.22]], g: [px + pw * 0.14, py + ph * 0.735, pw * 0.72, ph * 0.19] };
  }

  // Was am Bedienfeld leuchtet: die Kanalnummer und die drei Sicherungen.
  const SEG = ["1110111", "0010010", "1011101", "1011011", "0111010", "1101011", "1101111", "1010010", "1111111", "1111011"];
  function ziffer(c, n, x, y, b, h) {
    const d = b * 0.17, s = SEG[n], T = [[x + d, y, b - 2 * d, d], [x, y + d * 0.7, d, h / 2 - d], [x + b - d, y + d * 0.7, d, h / 2 - d], [x + d, y + h / 2 - d / 2, b - 2 * d, d], [x, y + h / 2 + d * 0.3, d, h / 2 - d], [x + b - d, y + h / 2 + d * 0.3, d, h / 2 - d], [x + d, y + h - d, b - 2 * d, d]];
    T.forEach((t, i) => rd(c, t[0], t[1], t[2], t[3], d * 0.4, s[i] === "1" ? "#5dff7a" : "rgba(70,255,110,.09)"));
  }
  const pult = { bild: "", neu: true };
  function pultLichter(L, nr, sicher, blitz) {
    // Nur wenn sich etwas ändert: Die glühenden Drähte flackern nicht je Bild.
    const zeichen = `${nr}|${sicher}|${blitz > 0 ? Math.ceil(blitz * 8) : 0}`;
    if (!pult.neu && pult.bild === zeichen) return;
    pult.bild = zeichen; pult.neu = false;
    const k = ebene.pult, c = k.getContext("2d"), d = view.dpr, P = pultMasse(L);
    c.setTransform(d, 0, 0, d, -L.px * d, -L.py * d); c.clearRect(L.px, L.py, L.pw, L.ph);
    c.fillStyle = rgrad(c, P.lx + P.lw / 2, P.ly + P.lh / 2, 2, P.lw * 0.75, 0, "rgba(70,255,110,.3)", 1, "rgba(70,255,110,0)"); c.fillRect(P.lx, P.ly, P.lw, P.lh);
    const zh = P.lh * 0.74, zb = zh * 0.52, x0 = P.lx + P.lw / 2 - zb * 1.12, t = String(nr % 100).padStart(2, "0");
    if (nr > 0) { ziffer(c, Number(t[0]), x0, P.ly + (P.lh - zh) / 2, zb, zh); ziffer(c, Number(t[1]), x0 + zb * 1.24, P.ly + (P.lh - zh) / 2, zb, zh); } else { rd(c, x0 + zb * 0.1, P.ly + P.lh * 0.46, zb * 0.8, zb * 0.17, 1, "#5dff7a"); rd(c, x0 + zb * 1.34, P.ly + P.lh * 0.46, zb * 0.8, zb * 0.17, 1, "#5dff7a"); }
    for (let i = 0; i < 3; i += 1) {
      const x = P.sx + (L.hoch ? i * P.sd : 0), y = P.sy + (L.hoch ? 0 : i * P.sd), an = i < sicher, w = P.sw, h = P.sh, bricht = i === sicher && blitz > 0;
      c.save(); c.translate(x, y); if (!L.hoch) c.rotate(-Math.PI / 2); const b = L.hoch ? w : h, l = L.hoch ? h : w;
      if (an || bricht) { const f = bricht ? "255,255,240" : "255,180,70"; c.fillStyle = rgrad(c, 0, 0, 1, l * 0.8, 0, `rgba(${f},.75)`, 1, `rgba(${f},0)`); c.fillRect(-l * 0.8, -l * 0.8, l * 1.6, l * 1.6); }
      c.fillStyle = an ? grad(c, -b / 2, 0, b / 2, 0, 0, "#ffb74a", 0.4, "#fff3c4", 1, "#ff9a2a") : grad(c, -b / 2, 0, b / 2, 0, 0, "#2b2523", 0.4, "#5a504b", 1, "#171312"); rd(c, -b / 2, -l * 0.32, b, l * 0.64, b * 0.2); c.fill();
      if (an) { c.beginPath(); c.moveTo(0, -l * 0.3); for (let q = -3; q <= 3; q += 1) c.lineTo((q % 2 ? 1 : -1) * b * 0.14, q * l * 0.08); c.lineTo(0, l * 0.3); st(c, "#c2410c", Math.max(1.2, b * 0.1)); } else { str(c, 0, -l * 0.3, -b * 0.12, -l * 0.1, "#0b0807", b * 0.12); str(c, 0, l * 0.3, b * 0.1, l * 0.12, "#0b0807", b * 0.12); ell(c, 0, 0, b * 0.4, l * 0.2, "rgba(0,0,0,.6)"); }
      for (const s of [-1, 1]) { c.fillStyle = grad(c, -b / 2, 0, b / 2, 0, 0, "#8d8a86", 0.35, "#fff", 1, "#6b6763"); rd(c, -b * 0.56, s < 0 ? -l / 2 : l * 0.3, b * 1.12, l * 0.2, b * 0.08); c.fill(); }
      re(c, -b * 0.26, -l * 0.26, b * 0.12, l * 0.5, "rgba(255,255,255,.55)"); c.restore();
    }
  }

  // Das Glas: Wölbung, Zeilen, dunkle Ecken, eine Spiegelung vom Fenster –
  // einmal gemalt und als eigene Ebene über das Bild gelegt.
  function glasMalen(L) {
    const k = ebene.glas, d = view.dpr, w = L.sw, h = L.sh; k.width = Math.round(w * d); k.height = Math.round(h * d);
    const c = k.getContext("2d"); c.setTransform(d, 0, 0, d, 0, 0);
    // Zeilen: jede zweite etwas dunkler, in ganzen Bildpunkten
    const z = Math.max(2, Math.round(h * d / 150)); c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = "rgba(4,2,16,.11)"; for (let y = 0; y < k.height; y += z * 2) c.fillRect(0, y, k.width, z); c.setTransform(d, 0, 0, d, 0, 0);
    c.save(); c.scale(1, h / w); c.fillStyle = rgrad(c, w / 2, w / 2, w * 0.36, w * 0.74, 0, "rgba(0,0,0,0)", 0.6, "rgba(4,0,12,.22)", 1, "rgba(2,0,8,.78)"); c.fillRect(0, 0, w, w); c.restore();
    // Spiegelung
    c.save(); c.globalAlpha = 0.11; c.fillStyle = "#fff"; vl(c, [w * 0.07, h * 0.1, w * 0.25, h * 0.055, w * 0.24, h * 0.3, w * 0.075, h * 0.33]); c.fill(); c.restore();
    c.beginPath(); c.moveTo(w * 0.05, h * 0.07); c.bezierCurveTo(w * 0.3, h * 0.018, w * 0.7, h * 0.018, w * 0.95, h * 0.07); c.bezierCurveTo(w * 0.7, h * 0.05, w * 0.3, h * 0.05, w * 0.05, h * 0.07); c.fillStyle = "rgba(255,255,255,.22)"; c.fill();
    // Die Maske: Ecken rund, Seiten leicht gewölbt; ausserhalb schwarz
    const e = w * 0.012, r = w * 0.075; c.beginPath(); c.rect(-1, -1, w + 2, h + 2); c.moveTo(r, e); c.quadraticCurveTo(w / 2, -e * 0.4, w - r, e); c.quadraticCurveTo(w - e, e, w - e, r); c.quadraticCurveTo(w + e * 0.4, h / 2, w - e, h - r); c.quadraticCurveTo(w - e, h - e, w - r, h - e); c.quadraticCurveTo(w / 2, h + e * 0.4, r, h - e); c.quadraticCurveTo(e, h - e, e, h - r); c.quadraticCurveTo(-e * 0.4, h / 2, e, r); c.quadraticCurveTo(e, e, r, e); c.closePath(); c.fillStyle = "#0b0a0c"; c.fill("evenodd");
  }

  // Das Licht des Fernsehers in der Stube: ein kleines Bild, das der Browser
  // weich vergrössert. Neu gemalt nur beim Umschalten.
  let lichtJetzt = "";
  function lichtMalen(L, f, stark) {
    const zeichen = `${f}|${stark}`; if (zeichen === lichtJetzt) return; lichtJetzt = zeichen;
    const k = ebene.licht, w = k.width, h = k.height, c = k.getContext("2d"), sx = w / L.w, sy = h / L.h, mx = (L.sx + L.sw / 2) * sx, my = (L.sy + L.sh / 2) * sy, ry = (L.hoch ? L.sw * 1.15 : L.sh * 1.45) * sy, rx = (L.hoch ? L.sw * 1.0 : L.sw * 1.3) * sx;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); c.save(); c.translate(mx, my); c.scale(rx, ry); const q = f.join(","); c.fillStyle = rgrad(c, 0, 0, 0.3, 1, 0, `rgba(${q},${0.62 * stark})`, 0.35, `rgba(${q},${0.34 * stark})`, 0.7, `rgba(${q},${0.1 * stark})`, 1, `rgba(${q},0)`); c.fillRect(-1, -1, 2, 2); c.restore();
  }

  // ---------------------------------------------------------------------------
  // Der Kater
  // ---------------------------------------------------------------------------
  // Q: laune (ruhig, froh, schreck, wach), seit (s), z (Zeit), licht [r,g,b].
  // Er malt auf 175 × 100; das Gerät beginnt bei y = 86.
  const FELL = ["#e08a3a", "#b8621c", "#f7c07a", "#fff3e0"];
  function katerMalen(c, Q) {
    const t = Q.z, schreck = Q.laune === "schreck" ? klemm(1 - (Q.seit - 0.5) / 0.4, 0, 1) : 0, froh = Q.laune === "froh" ? klemm(1 - (Q.seit - 0.5) / 0.3, 0, 1) : 0;
    const hops = schreck ? Math.sin(klemm(Q.seit / 0.34, 0, 1) * Math.PI) * 15 : froh ? Math.abs(Math.sin(Q.seit * 10)) * 2 * froh : 0, atem = Math.sin(t * 2.1) * 0.8;
    ell(c, 88, 87, 54 - hops * 0.8, 3.4, "rgba(0,0,0,.4)");
    // Schwanz: hängt vor dem Gerät herunter und pendelt; vor Schreck steht er auf
    const sw = Math.sin(t * 1.7) * 6 + Math.sin(t * 0.6) * 4;
    c.beginPath(); if (schreck > 0.1) { c.moveTo(130, 76 - hops); c.bezierCurveTo(152, 70 - hops, 146, 40 - hops, 152, 12 - hops * 0.4); st(c, FELL[1], 15); c.beginPath(); c.moveTo(130, 76 - hops); c.bezierCurveTo(152, 70 - hops, 146, 40 - hops, 152, 12 - hops * 0.4); st(c, FELL[0], 12); for (let i = 0; i < 9; i += 1) { const y = 16 + i * 6 - hops * 0.6; str(c, 142, y + 2, 138, y - 2, FELL[1], 2); str(c, 156, y + 2, 160, y - 2, FELL[1], 2); } } else { c.moveTo(128, 78); c.bezierCurveTo(150, 80, 152, 88, 150 + sw * 0.3, 99); st(c, FELL[1], 11); c.beginPath(); c.moveTo(128, 78); c.bezierCurveTo(150, 80, 152, 88, 150 + sw * 0.3, 99); st(c, FELL[0], 8.6); }
    // Körper
    const hoch = schreck * 13; c.save(); c.translate(0, -hops);
    if (schreck > 0.15) for (const x of [66, 78, 112, 124]) str(c, x, 70, x + (x < 90 ? -2 : 3), 86, FELL[x % 4 ? 0 : 1], 8.4);
    c.beginPath(); c.moveTo(54, 86 - hoch * 0.6); c.bezierCurveTo(46, 58 - hoch, 66, 45 - hoch - atem, 92, 46 - hoch * 1.5 - atem); c.bezierCurveTo(122, 46 - hoch * 1.3, 140, 60 - hoch, 137, 86 - hoch * 0.6); c.closePath(); c.fillStyle = grad(c, 0, 40, 0, 88, 0, FELL[0], 1, FELL[1]); c.fill();
    c.save(); c.clip(); for (let i = 0; i < 5; i += 1) { c.beginPath(); c.moveTo(94 + i * 9.4, 42 - hoch); c.quadraticCurveTo(101 + i * 9.4, 56 - hoch, 95 + i * 10, 68 - hoch); st(c, FELL[1], 3.6); } ell(c, 66, 84, 16, 17, FELL[3]); c.restore();
    if (schreck > 0.15) for (let i = 0; i < 11; i += 1) { const x = 70 + i * 6, y = 46 - hoch * 1.35 + Math.abs(i - 4) * 0.9; vl(c, [x - 3, y + 3, x + 1.6, y - 7 * schreck, x + 4, y + 3], FELL[0]); }
    if (schreck < 0.15) { rd(c, 55, 79, 17, 8.4, 4.2, FELL[3]); rd(c, 74, 79.6, 16, 8, 4, FELL[3]); for (const x of [60, 65, 79, 84]) str(c, x, 82, x, 86, "rgba(120,60,20,.4)", 0.9); }
    // Kopf
    const nick = Q.laune === "ruhig" ? Math.sin(t * 0.9) * 1 : 0, kx = 66 + (Q.blick || 0) * 2, ky = 47 - hoch * 0.9 + nick;
    c.save(); c.translate(kx, ky); c.rotate((Q.blick || 0) * 0.06 + (froh ? Math.sin(Q.seit * 10) * 0.07 : 0));
    for (const s of [-1, 1]) { const zuck = Q.laune === "wach" && Math.sin(t * 5 + s) > 0.86 ? 0.2 : 0; c.save(); c.translate(s * 13, -14); c.rotate(s * (0.12 + zuck + schreck * 0.5)); vl(c, [-8, 9, 0, -12, 8, 8], FELL[0]); vl(c, [-4, 7, 0, -6, 4.4, 6], "#f2a08a"); c.restore(); }
    c.beginPath(); c.ellipse(0, 0, 23, 19.4, 0, 0, TAU); c.fillStyle = rgrad(c, -5, -8, 3, 28, 0, FELL[2], 0.7, FELL[0], 1, FELL[1]); c.fill();
    for (const x of [-5, 0, 5]) str(c, x, -18.4, x * 0.8, -11, FELL[1], 2.6); for (const s of [-1, 1]) { str(c, s * 22, -1, s * 14.6, 0, FELL[1], 2.4); str(c, s * 21, 5, s * 15, 4.6, FELL[1], 2.2); }
    ell(c, -4.6, 7.6, 7.4, 5.8, FELL[3]); ell(c, 4.6, 7.6, 7.4, 5.8, FELL[3]); ell(c, 0, 12.4, 5, 3.6, FELL[3]);
    const blinz = Q.laune === "ruhig" && (t % 4.3) < 0.13; for (const s of [-1, 1]) { const x = s * 9;
      if (froh > 0.2 || blinz) { c.beginPath(); c.arc(x, froh > 0.2 ? -0.4 : -2.6, 4.4, Math.PI * (froh > 0.2 ? 1.12 : 0.12), Math.PI * (froh > 0.2 ? 1.88 : 0.88)); st(c, "#3a1c0a", 1.9); } else { const g = 5 + schreck * 2.6; ell(c, x, -2.4, g, g * 1.02, "#fdf6c8"); ell(c, x, -2.4, g * 0.86, g * 0.9, schreck > 0.2 ? "#fff" : "#a9d14a"); ell(c, x + (Q.blick || 0) * 1.4, -2.4 + (schreck > 0.2 ? 0 : 0.9), schreck > 0.2 ? 1.5 : 2.2 + Q.weit * 1.4, schreck > 0.2 ? 1.5 : 4, "#1a0d05"); kr(c, x - 1.4, -4.4, 1.1, "#fff"); } }
    vl(c, [-2.6, 4, 2.6, 4, 0, 6.8], "#d9626a"); if (schreck > 0.2) ell(c, 0, 11, 3, 3.8 * schreck, "#7a2a22"); else { c.beginPath(); c.moveTo(-4.6, 9); c.quadraticCurveTo(-2, 11.4, 0, 8.4); c.quadraticCurveTo(2, 11.4, 4.6, 9); st(c, "#5a2a14", 1.1); }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i += 1) str(c, s * 9, 7 + i * 1.8, s * (26 + i), 3 + i * 4.4 - schreck * 4, "rgba(255,250,235,.75)", 0.6);
    c.restore(); rd(c, 52, 63 - hoch * 0.8, 27, 4.6, 2.3, "#c8324a"); kr(c, 65, 69 - hoch * 0.8, 3.1, "#ffd24a"); c.restore();
    // Das Licht des Bildes von unten
    c.globalCompositeOperation = "source-atop"; c.fillStyle = grad(c, 0, 92, 0, 40, 0, `rgba(${Q.licht.join(",")},.55)`, 1, `rgba(${Q.licht.join(",")},0)`); c.fillRect(0, 0, 175, 100); if (Q.dunkel) { c.fillStyle = `rgba(16,10,36,${Q.dunkel})`; c.fillRect(0, 0, 175, 100); } c.globalCompositeOperation = "source-over";
    if (Q.dunkel > 0.5) for (const s of [-1, 1]) { ell(c, kx + s * 9, ky - 2.4 - hops, 4, 4, "#e6ff8a"); ell(c, kx + s * 9, ky - 2.4 - hops, 1.4, 3.6, "#1a0d05"); }
  }
