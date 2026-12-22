  // ---------------------------------------------------------------------------
  // Das Haus: sechs Häuser übereinander, jedes zehn Stockwerke hoch
  // ---------------------------------------------------------------------------
  // Farben und Licht je Haus. himmel: oben, Mitte, unten; gestirn: Ort im Bild
  // (−1 … 1, quer mal Seitenverhältnis), Radius, wie hell die Scheibe ist.
  const HB = 4.1;                 // halbe Breite des Hauses (m)
  const TIEF = -2.3;              // so tief sind die Zimmer
  const KAP = [
    { name: "Sandstein", wand: ["#eebf86", M.quader, 1.8], zier: "#fff0d2", sims: "#f3cf9e", band: "#c4562f", holz: "#7a3b22", akzent: "#2f8f86", h0: "#2b2a63", h1: "#d8627a", h2: "#ffc47a", g: [0.55, -0.12, 0.2, 1.5], gF: "#ffd49a", was: [0.15, 0.55, 0], sonne: [0.62, 0.42, 0.66], sF: [0.72, 0.4, 0.22], oben: [0.24, 0.2, 0.36], unten: [0.24, 0.13, 0.14], lampe: [1.9, 1.0, 0.4], glut: [1.45, 1.05, 0.72], dunst: "#e98f7c" },
    { name: "Backstein", wand: ["#b9492f", M.ziegel, 1.2], zier: "#f2e2c4", sims: "#e4cfa6", band: "#23475f", holz: "#5a2a1c", akzent: "#e0b04a", h0: "#0c1a4a", h1: "#4467b5", h2: "#f0a08a", g: [-0.6, -0.5, 0.0, 0], gF: "#ff9d7a", was: [0.6, 0.35, 0], sonne: [-0.5, 0.5, 0.7], sF: [0.22, 0.26, 0.46], oben: [0.15, 0.2, 0.42], unten: [0.18, 0.12, 0.16], lampe: [2.6, 1.4, 0.55], glut: [1.5, 1.05, 0.68], dunst: "#5f7ac0" },
    { name: "Jugendstil", wand: ["#4f9d92", M.putz, 1.8], zier: "#f4e2b0", sims: "#e8c66e", band: "#7b2d5a", holz: "#e8c66e", akzent: "#d98cab", h0: "#050a26", h1: "#142463", h2: "#4a62b8", g: [0.5, 0.52, 0.17, 2.2], gF: "#e8edff", was: [1, 0.3, 0], sonne: [0.45, 0.6, 0.66], sF: [0.22, 0.3, 0.54], oben: [0.1, 0.14, 0.34], unten: [0.08, 0.08, 0.2], lampe: [2.8, 1.5, 0.6], glut: [1.5, 1.04, 0.66], dunst: "#2a3f8a" },
    { name: "Fachwerk", wand: ["#efdcb4", M.putz, 1.8], zier: "#6b3a22", sims: "#4d2818", band: "#8f2f22", holz: "#3a1d12", akzent: "#c9a03c", h0: "#0d1220", h1: "#2c3850", h2: "#66718a", g: [0, 0.3, 0.0, 0], gF: "#5a6a8a", was: [0, 1, 0], sonne: [-0.3, 0.6, 0.74], sF: [0.14, 0.18, 0.27], oben: [0.12, 0.15, 0.25], unten: [0.08, 0.08, 0.13], lampe: [2.6, 1.4, 0.55], glut: [1.45, 1.0, 0.64], dunst: "#3e4a66" },
    { name: "Schiefer", wand: ["#6f8fc0", M.schindel, 1.8], zier: "#fdfdff", sims: "#ffffff", band: "#c8415a", holz: "#7a4a34", akzent: "#c8415a", h0: "#2a5cb8", h1: "#8fc0f4", h2: "#ffe0d8", g: [-0.5, 0.1, 0.15, 1.6], gF: "#fff0cc", was: [0, 0.35, 0], sonne: [-0.55, 0.45, 0.7], sF: [0.72, 0.54, 0.42], oben: [0.34, 0.42, 0.66], unten: [0.3, 0.28, 0.42], lampe: [1.4, 0.85, 0.4], glut: [1.45, 1.1, 0.78], dunst: "#cfe0f8" },
    { name: "Sternwarte", wand: ["#3a4796", M.sterne, 1.8], zier: "#c4dcec", sims: "#f0c860", band: "#8f5bd0", holz: "#f0c860", akzent: "#4fd0b0", h0: "#02040f", h1: "#071233", h2: "#123a5a", g: [-0.55, 0.62, 0.07, 1.6], gF: "#cfe8ff", was: [1.3, 0, 1], sonne: [-0.4, 0.62, 0.67], sF: [0.12, 0.4, 0.38], oben: [0.1, 0.18, 0.34], unten: [0.09, 0.06, 0.24], lampe: [2.7, 1.5, 0.65], glut: [1.5, 1.06, 0.7], dunst: "#12305a" },
  ];
  const kapVon = (k) => Math.min(KAP.length - 1, Math.max(0, Math.floor((k - 1) / K.TERR)));

  // Wer in den Zimmern wohnt: Figur, Tapete (Farbe, Muster), Möbel.
  const ZIMMER = [
    { wer: 0, wand: ["#a97cc8", M.damast], moebel: ["sessel", "bild", "lampe"], fbM: "#c8553d" },
    { wer: 1, wand: ["#7fae7a", M.streifen], moebel: ["sofa", "stehlampe", "bild"], fbM: "#355c7d" },
    { wer: 2, wand: ["#d0574a", M.damast], moebel: ["notenpult", "bild", "luester"], fbM: "#6b2c3a", wiegt: 0.5 },
    { wer: 3, wand: ["#f2ead2", M.fliesen], moebel: ["herd", "bord", "lampe"], fbM: "#4a7a8c" },
    { wer: 4, wand: ["#f3a9bd", M.streifen], moebel: ["spiegel", "luester"], fbM: "#e8c66e", wiegt: 0.7 },
    { wer: 5, wand: ["#7fb8e0", M.punkte], moebel: ["kiste", "bild", "lampe"], fbM: "#e76f51", wiegt: 0.35 },
    { wer: 6, wand: ["#f0c75e", M.putz], moebel: ["staffelei", "bild"], fbM: "#8a5a2a" },
    { wer: 7, wand: ["#e08a4a", M.damast], moebel: ["luester", "grammo"], fbM: "#c9a03c", wiegt: 0.9 },
    { wer: 13, wand: ["#b03a48", M.damast], moebel: ["buehne", "luester"], fbM: "#7a1626", wiegt: 0.4 },
    { wer: 14, wand: ["#5fa8a0", M.streifen], moebel: ["buecher", "stehlampe"], fbM: "#c98a4b" },
    { wer: 15, wand: ["#d8a45e", M.damast], moebel: ["buecher", "sessel", "lampe"], fbM: "#386641" },
  ];

  // Eine Papierfigur aus dem Bogen: x, y die Füsse, gross die Höhe der Figur.
  function papier(N, nr, x, y, z, gross, wiegt = 0, e = 0.7, spiegeln = false, c = "#ffffff") {
    const [u0, v0, u1, v1] = feldUV(nr % 4, 2);
    const w = gross * 0.64, h = gross * 1.28;
    N.stil(c, M.leute + Math.floor(nr / 4), e, wiegt ? ((nr * 0.37 + Math.abs(x) * 0.7 + y * 0.13) % 1) : 0);
    N.durch = true; N.wi = wiegt;
    N.vier([x - w, y - gross * 0.03, z], [x + w, y - gross * 0.03, z], [x + w, y + h, z], [x - w, y + h, z], spiegeln ? u1 : u0, v0, spiegeln ? u0 : u1, v1);
    N.durch = false; N.wi = 0;
  }
  // Ein kleines Bild aus den «Dingen» (Feld k von 4 × 4).
  function ding(N, k, x0, y0, x1, y1, z, e = 0.5, breit = 1) {
    const [u0, v0, , v1] = feldUV(k, 4);
    N.stil("#ffffff", M.dinge, e);
    N.vier([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], u0, v0, u0 + breit * 0.25 - 0.004, v1);
  }

  const MOEBEL = {
    sessel(N, x, y, R) { const c = R.fbM; N.stil(c, M.putz, 0.5, 0.05); N.kasten(x - 0.9, y, -1.5, x - 0.3, y + 0.34, -0.95, "hu", 0.7, 1); N.kasten(x - 0.9, y + 0.34, -1.55, x - 0.3, y + 0.95, -1.38, "hu", 0.75, 1.1); N.kasten(x - 0.98, y, -1.5, x - 0.86, y + 0.55, -0.92, "hu", 0.7, 1.05); N.kasten(x - 0.34, y, -1.5, x - 0.22, y + 0.55, -0.92, "hu", 0.7, 1.05); },
    sofa(N, x, y, R) { N.stil(R.fbM, M.putz, 0.5, 0.05); N.kasten(x - 0.85, y, -1.6, x + 0.75, y + 0.36, -1, "hu", 0.7, 1); N.kasten(x - 0.85, y + 0.36, -1.65, x + 0.75, y + 0.88, -1.45, "hu", 0.75, 1.1); N.stil("#f2c14e", M.punkte, 0.5); N.kasten(x - 0.7, y + 0.36, -1.44, x - 0.4, y + 0.68, -1.3, "hu"); },
    bild(N, x, y, R, z) { const n = 5 + (z % 3), o = ((z >> 3) % 5) * 0.1 - 0.2; N.stil("#c99a3c", M.putz, 0.4, 0.3); N.kasten(x + o + 0.12, y + 1.05, TIEF + 0.02, x + o + 0.78, y + 1.75, TIEF + 0.07, "h"); ding(N, 8 + (n - 4), x + o + 0.18, y + 1.11, x + o + 0.72, y + 1.69, TIEF + 0.075, 0.6); },
    lampe(N, x, y) { N.stil("#3a2a22", M.putz, 0.2); N.kasten(x - 0.012, y + 1.95, -1.21, x + 0.012, y + 2.4, -1.19, "h"); N.stil("#ffe0a0", M.streifen, 1); N.uv = 0.4; N.dreh(x, y + 1.66, -1.2, [[0.3, 0, 1.15], [0.12, 0.3, 0.85]], 10); },
    stehlampe(N, x, y) { N.stil("#5a3a22", M.putz, 0.3); N.kasten(x + 0.68, y, -1.5, x + 0.72, y + 1.3, -1.46, "h"); N.stil("#ffdf9a", M.streifen, 1); N.uv = 0.4; N.dreh(x + 0.7, y + 1.22, -1.48, [[0.24, 0, 1.15], [0.13, 0.36, 0.9]], 10); },
    luester(N, x, y) { N.stil("#e8b84a", M.putz, 0.6, 0.6); N.kasten(x - 0.012, y + 1.92, -1.21, x + 0.012, y + 2.4, -1.19, "h"); N.dreh(x, y + 1.8, -1.2, [[0.34, 0], [0.38, 0.04], [0.02, 0.16]], 12); for (let k = 0; k < 6; k += 1) { const w = (k / 6) * TAU; N.stil("#fff3c4", M.putz, 1); N.kasten(x + Math.cos(w) * 0.34 - 0.025, y + 1.84, -1.2 + Math.sin(w) * 0.34 - 0.025, x + Math.cos(w) * 0.34 + 0.025, y + 1.98, -1.2 + Math.sin(w) * 0.34 + 0.025, "hu"); } },
    notenpult(N, x, y) { N.stil("#3a2418", M.putz, 0.4); N.kasten(x + 0.56, y, -0.82, x + 0.59, y + 0.85, -0.79, "h"); N.stil("#fffaf0", M.putz, 0.8); N.vier([x + 0.36, y + 0.82, -0.78], [x + 0.8, y + 0.82, -0.78], [x + 0.8, y + 1.14, -0.88], [x + 0.36, y + 1.14, -0.88]); },
    herd(N, x, y) { N.stil("#39404f", M.putz, 0.35, 0.3); N.kasten(x + 0.1, y, -1.9, x + 0.88, y + 0.72, -1.2, "hu", 0.8, 1); N.stil("#ff9a3c", M.putz, 1); N.wand(x + 0.24, y + 0.16, x + 0.74, y + 0.42, -1.195); N.stil("#c1121f", M.putz, 0.5, 0.4); N.dreh(x + 0.5, y + 0.72, -1.5, [[0.2, 0], [0.22, 0.26], [0.0, 0.3]], 10); },
    bord(N, x, y) { N.stil("#8a5a34", M.holz, 0.5, 0, 1); N.kasten(x - 0.88, y + 1.32, TIEF, x - 0.1, y + 1.37, TIEF + 0.28, "h"); for (const [dx, c, h] of [[-0.8, "#e9c46a", 0.2], [-0.62, "#2a9d8f", 0.28], [-0.42, "#e76f51", 0.18], [-0.24, "#f4f1de", 0.24]]) { N.stil(c, M.putz, 0.5, 0.3); N.dreh(x + dx, y + 1.37, TIEF + 0.14, [[0.07, 0], [0.08, h * 0.6], [0.04, h]], 8); } },
    spiegel(N, x, y) { N.stil("#e8b84a", M.putz, 0.5, 0.5); N.kasten(x - 0.85, y + 0.2, TIEF + 0.01, x - 0.25, y + 1.75, TIEF + 0.06, "h"); N.stil("#dff1ff", M.putz, 0.7, 0.8); N.vier([x - 0.78, y + 0.27, TIEF + 0.07], [x - 0.32, y + 0.27, TIEF + 0.07], [x - 0.32, y + 1.68, TIEF + 0.07], [x - 0.78, y + 1.68, TIEF + 0.07], 0, 0, 1, 1, [0.7, 0.9, 1.1, 0.85]); N.stil("#c98a4b", M.holz, 0.5); N.kasten(x - 0.95, y + 0.78, -1.6, x + 0.95, y + 0.83, -1.55, "h"); },
    kiste(N, x, y) { N.stil("#c1443c", M.holz, 0.55, 0, 1); N.kasten(x - 0.9, y, -1.5, x - 0.36, y + 0.36, -1.1, "hu"); for (const [dx, c, dy] of [[0.55, "#e63946", 0], [0.78, "#ffd23f", 0], [0.66, "#2a9d8f", 0.22]]) { N.stil(c, M.punkte, 0.6, 0, 0.8); N.kasten(x + dx - 0.1, y + dy, -1.1, x + dx + 0.1, y + dy + 0.21, -0.9, "hu"); } },
    staffelei(N, x, y) { N.stil("#8a5a34", M.putz, 0.5); N.vier([x + 0.36, y, -0.9], [x + 0.41, y, -0.9], [x + 0.62, y + 1.6, -1.02], [x + 0.57, y + 1.6, -1.02]); N.vier([x + 0.86, y, -0.9], [x + 0.91, y, -0.9], [x + 0.67, y + 1.6, -1.02], [x + 0.62, y + 1.6, -1.02]); ding(N, 11, x + 0.3, y + 0.62, x + 0.94, y + 1.3, -0.92, 0.75); },
    grammo(N, x, y) { N.stil("#7a4a2a", M.holz, 0.5); N.kasten(x + 0.45, y, -1.7, x + 0.85, y + 0.62, -1.3, "hu"); N.stil("#f0b83c", M.putz, 0.6, 0.8); N.t = lage(eins(), x + 0.62, y + 0.72, -1.4, 0.5, 1, 0, 0.5); N.dreh(0, 0, 0, [[0.03, 0], [0.06, 0.2], [0.12, 0.34], [0.28, 0.46]], 12); N.t = null; },
    buecher(N, x, y) { N.stil("#6b4226", M.holz, 0.5); N.kasten(x - 0.92, y, TIEF, x + 0.12, y + 1.95, TIEF + 0.24, "h", 0.8, 1); for (let k = 0; k < 4; k += 1) { N.stil("#ffffff", M.dinge, 0.55); N.vier([x - 0.86, y + 0.05 + k * 0.47, TIEF + 0.245], [x + 0.06, y + 0.05 + k * 0.47, TIEF + 0.245], [x + 0.06, y + 0.48 + k * 0.47, TIEF + 0.245], [x - 0.86, y + 0.48 + k * 0.47, TIEF + 0.245], 0.003 + (k % 2) * 0.1, k % 2 ? 0.127 : 0.003, 0.39 + (k % 2) * 0.1, k % 2 ? 0.247 : 0.123); } },
    buehne(N, x, y) { N.stil("#a01c2c", M.streifen, 0.5, 0.1, 0.7); N.vier([x - 0.95, y, -1.4], [x - 0.45, y, -1.5], [x - 0.3, y + 2.3, -1.5], [x - 0.95, y + 2.3, -1.4], 0, 0, 1, 3, [0.7, 1, 1, 0.8]); N.vier([x + 0.45, y, -1.5], [x + 0.95, y, -1.4], [x + 0.95, y + 2.3, -1.4], [x + 0.3, y + 2.3, -1.5], 0, 0, 1, 3, [1, 0.7, 0.8, 1]); N.stil("#c98a4b", M.parkett, 0.6, 0, 1); N.kasten(x - 0.94, y, -2, x + 0.94, y + 0.1, -0.7, "hu"); },
  };

  // Der Raum hinter einem Fenster. hell: 0 dunkel (offenes Fenster), 1 bewohnt,
  // 2 golden (Kundschaft).
  function raum(N, x, y0, hell, wand, zahl, wenig = 0) {
    const b = 0.95 - wenig, u = y0 - 0.02 + wenig, o = y0 + 2.36 - wenig, z0 = -0.24, z1 = TIEF + wenig;
    const e = hell === 0 ? 0.42 : hell === 2 ? 0.9 : 0.78;
    const dunkel = hell === 0;
    const c = dunkel ? "#142460" : hell === 2 ? "#ffa62e" : wand[0];
    const m = wand[1];
    const s = 0.9;
    N.stil(c, m, e, 0, s);
    N.vier([x - b, u, z1], [x + b, u, z1], [x + b, o, z1], [x - b, o, z1], 0, 0, (2 * b) / s, (o - u) / s, dunkel ? [0.5, 0.62, 0.36, 0.3] : [0.72, 0.72, 0.98, 0.98]);
    N.stil(dunkler(c, dunkel ? 0.75 : 0.86), m, e, 0, s);
    N.vier([x - b, u, z0], [x - b, u, z1], [x - b, o, z1], [x - b, o, z0], 0, 0, 2 / s, (o - u) / s, dunkel ? [0.3, 0.5, 0.35, 0.2] : [0.5, 0.75, 1, 0.62]);
    N.vier([x + b, u, z1], [x + b, u, z0], [x + b, o, z0], [x + b, o, z1], 0, 0, 2 / s, (o - u) / s, dunkel ? [0.65, 0.3, 0.2, 0.4] : [0.75, 0.5, 0.62, 1]);
    N.stil(dunkel ? "#151c3a" : "#b9773e", M.parkett, e, 0, 1.2);
    N.vier([x - b, u, z0], [x + b, u, z0], [x + b, u, z1], [x - b, u, z1], 0, 0, 1.6, 1.7, dunkel ? [0.5, 0.5, 0.8, 0.8] : [0.8, 0.8, 1, 1]);
    N.stil(dunkel ? "#0c1230" : hell === 2 ? "#ffe39a" : "#e8c79a", M.putz, e * 0.85);
    N.vier([x - b, o, z1], [x + b, o, z1], [x + b, o, z0], [x - b, o, z0], 0, 0, 1, 1, dunkel ? [0.8, 0.8, 0.5, 0.5] : [0.9, 0.9, 0.5, 0.5]);
    if (dunkel) return;
    // Teppich
    N.stil(["#c1443c", "#2a6f77", "#7a3b7a", "#d99a2b"][zahl % 4], M.damast, e * 0.9, 0, 0.7);
    N.vier([x - 0.6, u + 0.012, -0.6], [x + 0.6, u + 0.012, -0.6], [x + 0.6, u + 0.012, -1.7], [x - 0.6, u + 0.012, -1.7], 0, 0, 1.6, 1.4);
  }

  // Ein Vorhang, der seitlich gerafft ist – oder (weht) aus dem Fenster fliegt.
  function vorhang(N, x, y0, s, c, weht) {
    const n = weht ? 7 : 3, oben = y0 + K.FH - 0.02;
    N.stil(c, M.streifen, weht ? 0.62 : 0.55, 0, 0.5);
    N.durch = true;
    const p0 = N.n, sp = 4;
    for (let j = 0; j <= n; j += 1) {
      const t = j / n, y = oben - t * (weht ? 1.62 : 1.9);
      const br = weht ? 0.27 + 0.16 * Math.sin(t * 2.6) : 0.4 * (1 - 0.55 * Math.sin(Math.min(1, t * 1.5) * Math.PI) * (t < 0.67 ? 1 : 0.3)) - 0.06;
      for (let i = 0; i <= sp; i += 1) {
        const u = i / sp;
        N.ecke(x + s * (K.FB - 0.01 - br * u), y, weht ? -0.04 + 0.26 * t * (0.4 + u * 0.6) : -0.2 - 0.03 * (i % 2), 0.2 * (i % 2 ? 1 : -1), 0, 1, u * 1.6 + (s > 0 ? 0 : 0.5), t, (i % 2 ? 0.86 : 1.05) * (weht ? 1 : 1 - 0.25 * t), weht ? t * (0.3 + 0.7 * u) : 0);
      }
    }
    for (let j = 0; j < n; j += 1) for (let i = 0; i < sp; i += 1) { const a = p0 + j * (sp + 1) + i; N.drei(a, a + 1, a + sp + 2); N.drei(a, a + sp + 2, a + sp + 1); }
    N.durch = false;
  }

  // Ein Fenster mit allem, was dazu gehört. y0: Sims, im Netz des Stockwerks.
  function fensterBauen(N, F, kap, k) {
    const P = KAP[kap], x = F.x, y0 = K.SIMS, y1 = K.SIMS + K.FH, b = K.FB, l = F.leben;
    const gold = F.art === "gold", loch = F.art === "offen" || F.art === "laden";
    const zier = gold ? "#ffd25a" : loch ? misch(P.zier, "#7f8aa8", 0.35) : P.zier;
    // Die Leibung.
    N.stil(dunkler(zier, 0.8), M.putz, loch ? 0 : 0.18);
    N.vier([x - b, y0, 0], [x - b, y0, -0.25], [x - b, y1, -0.25], [x - b, y1, 0], 0, 0, 0.2, 1, [0.9, 0.7, 0.6, 0.8]);
    N.vier([x + b, y0, -0.25], [x + b, y0, 0], [x + b, y1, 0], [x + b, y1, -0.25], 0, 0, 0.2, 1, [0.7, 0.9, 0.8, 0.6]);
    N.vier([x - b, y1, -0.25], [x + b, y1, -0.25], [x + b, y1, 0], [x - b, y1, 0], 0, 0, 1, 0.2, [0.5, 0.5, 0.7, 0.7]);
    N.vier([x - b, y0, 0], [x + b, y0, 0], [x + b, y0, -0.25], [x - b, y0, -0.25], 0, 0, 1, 0.2);
    // Der Rahmen auf der Wand und das Sims.
    N.stil(zier, M.putz, gold ? 0.35 : 0, gold ? 0.6 : 0.04);
    N.kasten(x - b - 0.13, y0, 0, x - b, y1 + 0.13, 0.07, "hu", 0.92, 1.05);
    N.kasten(x + b, y0, 0, x + b + 0.13, y1 + 0.13, 0.07, "hu", 0.92, 1.05);
    N.kasten(x - b, y1, 0, x + b, y1 + 0.13, 0.07, "hlr", 1, 1.05);
    N.stil(gold ? "#ffe08a" : P.sims, M.putz, gold ? 0.3 : 0, 0.05);
    N.kasten(x - b - 0.18, y0 - 0.12, 0, x + b + 0.18, y0, 0.19, "h", 0.72, 1.08);
    // Was darüber sitzt – je Haus anders.
    N.stil(gold ? "#ffd25a" : P.sims, M.putz, gold ? 0.35 : 0, 0.05);
    if (kap === 0 || kap === 4) { N.kasten(x - b - 0.16, y1 + 0.13, 0, x + b + 0.16, y1 + 0.22, 0.15, "h", 0.8, 1.1); const q = y1 + 0.22; N.vier([x - b - 0.16, q, 0.09], [x + b + 0.16, q, 0.09], [x + 0.02, q + 0.24, 0.09], [x - 0.02, q + 0.24, 0.09]); if (kap === 4) { N.stil("#ffffff", M.putz, 0.12); N.vier([x - b - 0.2, q, 0.16], [x + 0.02, q + 0.26, 0.12], [x + 0.02, q + 0.36, 0.1], [x - b - 0.2, q + 0.09, 0.14]); N.vier([x - 0.02, q + 0.26, 0.12], [x + b + 0.2, q, 0.16], [x + b + 0.2, q + 0.09, 0.14], [x - 0.02, q + 0.36, 0.1]); } }
    else if (kap === 1) { for (let i = 0; i < 9; i += 1) { N.stil(i % 2 ? P.zier : "#8f3524", M.putz, 0); const a = x - b - 0.13 + (i * (2 * b + 0.26)) / 9, w = (2 * b + 0.26) / 9; const h = 0.2 + (i === 4 ? 0.12 : 0); N.kasten(a, y1 + 0.13, 0, a + w, y1 + 0.13 + h, 0.05 + (i === 4 ? 0.05 : 0), "hu"); } }
    else if (kap === 2) { const cx = x, cy = y1 + 0.06, n = 9; for (let i = 0; i < n; i += 1) { const a = Math.PI * (i / n), c = Math.PI * ((i + 1) / n), R = b + 0.13, H = 0.4; N.vier([cx + Math.cos(a) * R, cy + Math.sin(a) * H, 0.06], [cx + Math.cos(a) * R, cy + Math.sin(a) * H + 0.09, 0.08], [cx + Math.cos(c) * R, cy + Math.sin(c) * H + 0.09, 0.08], [cx + Math.cos(c) * R, cy + Math.sin(c) * H, 0.06]); } N.stil(P.akzent, M.laub, 0.1); N.vier([x - b, y1 + 0.13, 0.03], [x + b, y1 + 0.13, 0.03], [x + b * 0.5, y1 + 0.4, 0.03], [x - b * 0.5, y1 + 0.4, 0.03], 0, 0, 1.2, 0.3); }
    else if (kap === 5) { N.kasten(x - b - 0.13, y1 + 0.13, 0, x + b + 0.13, y1 + 0.19, 0.12, "h"); N.stil("#4fd0b0", M.putz, 0.8); N.scheibe(x, y1 + 0.34, 0.05, 0.1, 10); }
    // Schnee auf dem Sims.
    if (kap === 4) { N.stil("#ffffff", M.putz, 0.14); N.kasten(x - b - 0.18, y0, 0.02, x + b + 0.18, y0 + 0.05, 0.18, "hu"); }

    if (loch) {
      raum(N, x, y0, 0, ["#1a2550", M.streifen], l);
      // Ein Bett, in dem einer schläft; der Mond scheint auf den Boden.
      N.stil("#2a2440", M.holz, 0.3); N.kasten(x - 0.9, y0, -1.75, x + 0.9, y0 + 0.34, -1.05, "hu", 0.6, 1); N.kasten(x - 0.92, y0, -1.75, x - 0.82, y0 + 0.8, -1.05, "hu", 0.6, 1);
      papier(N, 8, x + 0.02, y0 + 0.12, -1.2, 1.36, 0, 0.42, false, "#7a86c8");
      N.stil("#6f8ae0", M.putz, 0.5); N.a = 0.35; N.durch = true; N.vier([x - 0.55, y0 + 0.01, -0.3], [x + 0.1, y0 + 0.01, -0.3], [x + 0.35, y0 + 0.01, -1], [x - 0.2, y0 + 0.01, -1]); N.durch = false; N.a = 1;
      if (F.art === "offen") {
        // Die Flügel, nach innen aufgeschlagen, und die wehenden Vorhänge.
        for (const s of [-1, 1]) {
          const ax = x + s * (b - 0.02), bx = x + s * (b - 0.16), z0 = -0.25, z1 = -0.92;
          N.stil(dunkler(P.zier, 0.62), M.putz, 0.12);
          const L = (t0, t1, q0, q1) => { const A = [ax + (bx - ax) * t0, y0 + q0, z0 + (z1 - z0) * t0], B = [ax + (bx - ax) * t1, y0 + q0, z0 + (z1 - z0) * t1]; const C = [B[0], y0 + q1, B[2]], D = [A[0], y0 + q1, A[2]]; if (s < 0) N.vier(A, B, C, D); else N.vier(B, A, D, C); };
          L(0, 1, 0, 0.09); L(0, 1, 1.87, 1.96); L(0, 0.12, 0.09, 1.87); L(0.88, 1, 0.09, 1.87); L(0.12, 0.88, 1.2, 1.26);
          vorhang(N, x, y0, s, "#c3d3ff", true);
        }
      } else {
        // Der Kasten für den Rollladen.
        N.stil("#d8d2c4", M.putz, 0.05, 0.1); N.kasten(x - b - 0.02, y1 - 0.02, -0.02, x + b + 0.02, y1 + 0.13, 0.13, "h", 0.8, 1.1);
        N.stil("#d8342c", M.putz, 0.2); N.wand(x - b, y1 + 0.03, x + b, y1 + 0.08, 0.135);
      }
      return;
    }
    if (gold) {
      raum(N, x, y0, 2, ["#ffa62e", M.damast], l);
      const w = 10 + ((k / K.GOLD_ALLE) % 3), w2 = 10 + ((k / K.GOLD_ALLE + 1) % 3);
      papier(N, w, x - 0.28, y0 + 0.05, -0.42, 1.5, 0.9, 0.95);
      papier(N, w2, x + 0.38, y0 + 0.05, -0.75, 1.45, 0.8, 0.9, true);
      MOEBEL.luester(N, x, y0, { fbM: "#e8b84a" });
      // Das Schild und die Wimpel.
      const v = 1 - 3 / 6;
      N.stil("#ffffff", M.schild, 0.75); N.vier([x - 0.72, y0 - 0.56, 0.12], [x + 0.72, y0 - 0.56, 0.12], [x + 0.72, y0 - 0.16, 0.12], [x - 0.72, y0 - 0.16, 0.12], 0.0, v + 0.004, 1, v + 0.162);
      for (let i = 0; i < 9; i += 1) { const t = i / 8, xx = x + (t - 0.5) * 2 * (b + 0.08), yy = y1 + 0.1 - 0.3 * 4 * t * (1 - t); N.stil(["#e63946", "#ffd23f", "#2a9d8f", "#457b9d"][i % 4], M.putz, 0.6); N.durch = true; N.fl = 0.18; const p = N.ecke(xx - 0.09, yy, 0.16, 0, 0, 1, 0, 0, 1, 0.02); N.ecke(xx, yy - 0.2, 0.16, 0, 0, 1, 0, 0, 0.9, 0.2); N.ecke(xx + 0.09, yy, 0.16, 0, 0, 1, 0, 0, 1, 0.02); N.drei(p, p + 1, p + 2); N.durch = false; N.fl = 0; }
      return;
    }
    // Bewohnt und zu: warmes Licht, jemand lebt darin.
    const Z = ZIMMER[F.wer];
    raum(N, x, y0, 1, Z.wand, l >> 4);
    for (const m of Z.moebel) MOEBEL[m](N, x, y0, Z, l >> 5);
    if (Z.wer === 14) papier(N, 14, x + ((l >> 6) % 2 ? 0.2 : -0.2), y0 - 0.02, -0.34, 1.2, 0, 0.62, Boolean((l >> 7) % 2));
    else papier(N, Z.wer, x + (((l >> 6) % 5) - 2) * 0.05 - (Z.moebel.includes("notenpult") || Z.moebel.includes("staffelei") ? 0.12 : 0), y0, -0.62, Z.wer === 5 ? 1.55 : 1.5, Z.wiegt || 0, 0.8);
    const vf = ["#c8455a", "#2f7f8f", "#e0a63a", "#7a5aa0", "#fff2d8"][(l >> 8) % 5];
    vorhang(N, x, y0, -1, vf, false); vorhang(N, x, y0, 1, vf, false);
    // Glas und Kreuz.
    N.stil("#bfe0ff", M.putz, 0, 0.7); N.a = 0.07; N.durch = true; N.wand(x - b, y0, x + b, y1, -0.13); N.stil("#ffffff", M.putz, 0.9); N.a = 0.07; N.durch = true;
    N.vier([x - b + 0.1, y0 + 0.5, -0.12], [x - b + 0.42, y0 + 0.5, -0.12], [x + 0.1, y1 - 0.1, -0.12], [x - 0.22, y1 - 0.1, -0.12]); N.durch = false; N.a = 1;
    N.stil(P.zier, M.putz, 0.12);
    N.kasten(x - 0.03, y0, -0.16, x + 0.03, y1, -0.09, "hou"); N.kasten(x - b, y0 + 1.36, -0.16, x + b, y0 + 1.41, -0.09, "hlr");
    N.kasten(x - b, y0, -0.16, x - b + 0.06, y1, -0.09, "hlou"); N.kasten(x + b - 0.06, y0, -0.16, x + b, y1, -0.09, "hrou"); N.kasten(x - b, y0, -0.16, x + b, y0 + 0.07, -0.09, "hlru"); N.kasten(x - b, y1 - 0.06, -0.16, x + b, y1, -0.09, "hlro");
    // Ein Blumenkasten – oder nichts.
    if ((l >> 9) % 5 < 3 && kap !== 5) {
      N.stil(P.band, M.holz, 0.05, 0, 1); N.kasten(x - 0.62, y0, 0.02, x + 0.62, y0 + 0.16, 0.17, "hu");
      const [u0, v0, u1, v1] = feldUV(12, 4);
      const bl = kap === 4 ? "#ffffff" : ["#ff8fa3", "#ffd166", "#ffffff", "#f28482"][(l >> 11) % 4];
      N.stil(bl, M.tiere, 0.18); N.durch = true;
      for (let i = 0; i < 3; i += 1) N.vier([x - 0.66 + i * 0.44, y0 + 0.08, 0.13], [x - 0.22 + i * 0.44, y0 + 0.08, 0.13], [x - 0.22 + i * 0.44, y0 + 0.46, 0.16], [x - 0.66 + i * 0.44, y0 + 0.46, 0.16], u0, v0, u1, v1);
      N.durch = false;
    }
  }

  // Die Wand eines Stockwerks um seine Fenster herum, mit Gesims und Zierat.
  function wandBauen(N, S, kap) {
    const P = KAP[kap], H = K.H, y0 = K.SIMS, y1 = K.SIMS + K.FH, b = K.FB;
    const [c, m, uv] = P.wand;
    const xs = S.fenster.map((F) => F.x).sort((p, q) => p - q);
    N.stil(c, m, 0, 0.02, uv);
    // Unten, oben, dazwischen: unter dem Gesims ist es dunkler.
    N.wand(-HB, 0, HB, y0, 0, [0.95, 0.95, 1, 1]);
    N.wand(-HB, y1, HB, H, 0, [1, 1, 0.66, 0.66]);
    let a = -HB;
    for (const x of [...xs, null]) { const bis = x === null ? HB : x - b; N.wand(a, y0, bis, y1, 0); if (x !== null) a = x + b; }
    // Die Seiten des Turms.
    N.vier([-HB, 0, -3], [-HB, 0, 0], [-HB, H, 0], [-HB, H, -3], 0, 0, 1.6, 2, [0.5, 0.8, 0.8, 0.5]);
    N.vier([HB, 0, 0], [HB, 0, -3], [HB, H, -3], [HB, H, 0], 0, 0, 1.6, 2, [0.8, 0.5, 0.5, 0.8]);
    // Das Gesims zwischen den Stockwerken.
    N.stil(P.sims, M.putz, 0, 0.05);
    N.kasten(-HB - 0.06, -0.09, 0, HB + 0.06, 0.03, 0.17, "h", 0.68, 1.06);
    N.stil(P.zier, M.putz, 0, 0.03);
    N.kasten(-HB, 0.03, 0, HB, 0.11, 0.09, "hlr", 0.9, 1);
    if (kap === 0) {
      for (const s of [-1, 1]) for (let i = 0; i < 5; i += 1) N.kasten(s < 0 ? -HB - 0.03 : HB - (i % 2 ? 0.36 : 0.52), 0.14 + i * 0.69, 0, s < 0 ? -HB + (i % 2 ? 0.36 : 0.52) : HB + 0.03, 0.14 + i * 0.69 + 0.62, 0.06, "h", 0.94, 1.02);
    } else if (kap === 1) {
      for (const s of [-1, 1]) N.kasten(s < 0 ? -HB - 0.02 : HB - 0.22, 0.11, 0, s < 0 ? -HB + 0.22 : HB + 0.02, H - 0.09, 0.08, "hou", 1, 0.8);
      N.stil("#7a2c1c", M.ziegel, 0, 0, 1.2); N.wand(-HB, H - 0.36, HB, H - 0.2, 0.02);
      for (let i = 0; i < 20; i += 1) { N.stil(P.sims, M.putz, 0); const x = -HB + 0.1 + i * 0.415; N.kasten(x, H - 0.22, 0, x + 0.16, H - 0.09, 0.1, "ho", 0.7, 0.9); }
    } else if (kap === 2) {
      N.stil("#ffffff", M.dinge, 0.12, 0.35); for (let i = 0; i < 8; i += 1) N.vier([-HB + i * 1.025, H - 0.44, 0.02], [-HB + (i + 1) * 1.025, H - 0.44, 0.02], [-HB + (i + 1) * 1.025, H - 0.12, 0.05], [-HB + i * 1.025, H - 0.12, 0.05], 0.502, 0.003, 0.998, 0.122);
      for (const s of [-1, 1]) { N.stil(P.sims, M.putz, 0, 0.4); N.dreh(s * (HB - 0.12), 0.1, 0, [[0.1, 0], [0.1, H - 0.3], [0.15, H - 0.2]], 8, -0.25, 0.25); N.stil("#2f6f55", M.laub, 0.05); N.durch = true; N.vier([s * (HB - 0.3) - 0.22, 0.1, 0.05], [s * (HB - 0.3) + 0.22, 0.1, 0.05], [s * (HB - 0.3) + 0.16, H - 0.4, 0.07], [s * (HB - 0.3) - 0.16, H - 0.4, 0.07], 0, 0, 0.5, 3.2); N.durch = false; }
    } else if (kap === 3) {
      N.stil(P.zier, M.holz, 0, 0, 1);
      N.kasten(-HB, 0.1, 0, HB, 0.3, 0.05, "hlr"); N.kasten(-HB, H - 0.3, 0, HB, H - 0.12, 0.05, "hlr", 0.8, 0.7);
      for (const x of [-HB, HB - 0.2, ...xs.slice(1).map((x, i) => (x + xs[i]) / 2 - 0.09)]) N.kasten(x, 0.3, 0, x + 0.2, H - 0.3, 0.05, "hou");
      const sch = (xa, xb, ya, yb) => N.vier([xa, ya, 0.035], [xa + 0.17, ya, 0.035], [xb + 0.17, yb, 0.035], [xb, yb, 0.035]);
      for (const x of xs) { sch(x - b - 0.05, x - 0.5, 0.3, y0 - 0.12); sch(x + 0.4, x + b - 0.1, 0.3, y0 - 0.12); sch(x + b - 0.12, x + 0.38, 0.3, y0 - 0.12); sch(x - 0.52, x - b - 0.02, 0.3, y0 - 0.12); }
    } else if (kap === 4) {
      N.stil("#ffffff", M.putz, 0.14); N.kasten(-HB - 0.08, 0.03, 0.02, HB + 0.08, 0.13, 0.16, "h", 0.9, 1.05);
      for (let i = 0; i < 17; i += 1) { const x = -HB + 0.2 + i * 0.49 + ((S.saat >> i) % 3) * 0.05, l = 0.12 + ((S.saat >> (i + 3)) % 5) * 0.05; N.stil("#e4f3ff", M.putz, 0.2, 0.9); const p = N.ecke(x - 0.035, -0.09, 0.16, 0, 0, 1, 0, 0); N.ecke(x, -0.09 - l, 0.16, 0, 0, 1, 0, 0); N.ecke(x + 0.035, -0.09, 0.16, 0, 0, 1, 0, 0); N.drei(p, p + 1, p + 2); }
    } else {
      for (const s of [-1, 1]) { N.stil(P.zier, M.putz, 0.1, 0.8); N.dreh(s * (HB - 0.12), 0.1, 0, [[0.14, 0], [0.09, 0.12], [0.09, H - 0.4], [0.16, H - 0.22]], 8, -0.25, 0.25); }
      for (let i = 0; i < 13; i += 1) { N.stil("#fff1b8", M.putz, 1); N.scheibe(-3.7 + i * 0.617, H - 0.22, 0.02, 0.045, 7); }
    }
  }

  // Die Terrasse: Dach des alten Hauses, Säulen, dahinter nur Himmel.
  function terrasseBauen(N, S, kap) {
    const P = KAP[kap], V = KAP[kap - 1] || P, H = K.H;
    N.stil(V.sims, M.putz, 0, 0.06);
    N.kasten(-HB - 0.16, -0.2, -3, HB + 0.16, 0.04, 0.2, "h", 0.66, 1.05);
    N.stil("#d9b48a", M.fliesen, 0.1, 0.2, 1.4); N.vier([-HB, 0.045, 0.1], [HB, 0.045, 0.1], [HB, 0.045, -3.2], [-HB, 0.045, -3.2], 0, 0, 6, 2.4, [1, 1, 0.7, 0.7]);
    // Geländer hinten, Säulen, Balken darüber.
    N.stil(P.zier, M.putz, 0, 0.08);
    N.kasten(-HB, 0.92, -3.1, HB, 1.0, -2.98, "h"); for (let i = 0; i < 22; i += 1) N.dreh(-HB + 0.2 + i * 0.37, 0.04, -3.04, [[0.05, 0], [0.085, 0.25], [0.035, 0.6], [0.06, 0.88]], 6, -0.25, 0.25);
    for (const x of [-HB + 0.28, -1.35, 1.35, HB - 0.28]) for (const z of [-0.25, -2.7]) { N.stil(P.zier, M.putz, 0, 0.12); N.dreh(x, 0.04, z, [[0.28, 0], [0.28, 0.12], [0.19, 0.2], [0.17, H - 0.75], [0.27, H - 0.6], [0.29, H - 0.5]], 12); if (kap === 2 || kap === 1) { N.stil("#3f7f4a", M.laub, 0.05); N.durch = true; N.dreh(x, 0.04, z, [[0.23, 0], [0.2, 1], [0.21, 2.2], [0.27, H - 0.6]], 9); N.durch = false; } }
    N.stil(P.zier, M.putz, 0, 0.05); N.kasten(-HB - 0.05, H - 0.48, -3, HB + 0.05, H, 0.04, "h", 0.86, 0.95);
    N.stil(dunkler(P.zier, 0.7), M.holz, 0.08, 0, 1); N.vier([-HB, H - 0.48, -3], [HB, H - 0.48, -3], [HB, H - 0.48, 0], [-HB, H - 0.48, 0], 0, 0, 4, 1.4);
    // Tischchen, Bäumchen, jemand liest.
    const w = S.saat % 11, w2 = [0, 15, 7, 2, 5][kap % 5];
    N.stil(P.band, M.putz, 0, 0.3); N.dreh(0, 0.04, -1.7, [[0.26, 0], [0.04, 0.06], [0.04, 0.72], [0.48, 0.74], [0.48, 0.78], [0.0, 0.79]], 14);
    papier(N, ZIMMER[w].wer, -0.72, 0.05, -1.9, 1.55, ZIMMER[w].wiegt || 0, 0.45); papier(N, w2 === ZIMMER[w].wer ? 3 : w2, 0.8, 0.05, -1.8, 1.5, 0.3, 0.45, true);
    for (const x of [-2.7, 2.7]) { N.stil("#b5532f", M.putz, 0, 0.1); N.dreh(x, 0.04, -1.2, [[0.22, 0], [0.32, 0.45], [0.35, 0.5], [0.0, 0.48]], 12); N.stil("#5b3a22", M.putz); N.kasten(x - 0.03, 0.5, -1.23, x + 0.03, 1.2, -1.17, "h"); N.stil(kap >= 4 ? "#e8f3ff" : "#4f9450", M.laub, 0.06); N.durch = true; N.uv = 0.8; N.kugel(x, 1.62, -1.2, 0.52, 12); N.durch = false; }
    // Lichterkette und Wirtshausschild.
    for (let j = 0; j < 3; j += 1) for (let i = 1; i < 10; i += 1) { const t = i / 10, a = [-HB + 0.28, -1.35, 1.35][j], e = [-1.35, 1.35, HB - 0.28][j]; N.stil(["#ffe08a", "#ff9e7a", "#a8e6ff"][i % 3], M.putz, 1); N.kugel(a + (e - a) * t, H - 0.66 - 1.4 * t * (1 - t), 0.02, 0.05, 6); }
    const nr = kap === 5 ? 5 : 4, v = 1 - (nr + 1) / 6;
    N.stil("#ffffff", M.schild, 0.35); N.vier([-1.1, H - 0.44, 0.06], [1.1, H - 0.44, 0.06], [1.1, H - 0.06, 0.06], [-1.1, H - 0.06, 0.06], 0, v + 0.004, 1, v + 0.162);
  }

  // Unten das Musikhaus: Schaufenster, Markise, Tür.
  function ladenBauen(N) {
    const P = KAP[0], H = K.EG;
    N.stil(P.wand[0], P.wand[1], 0, 0.02, P.wand[2]);
    N.wand(-HB, 3.55, HB, H, 0, [0.85, 0.85, 0.66, 0.66]);
    N.stil("#6b1f2c", M.putz, 0, 0.35);
    N.wand(-HB, 0, HB, 0.55, 0.02); N.wand(-HB, 3.2, HB, 3.55, 0.02);
    for (const x of [-HB, -1.02, 0.86, HB - 0.18]) { N.stil("#7d2636", M.putz, 0, 0.35); N.kasten(x, 0, 0, x + 0.18, 3.55, 0.08, "hou"); }
    N.stil("#e8c66e", M.putz, 0.05, 0.6); N.kasten(-HB, 0.55, 0, HB, 0.61, 0.1, "h"); N.kasten(-HB, 3.17, 0, HB, 3.22, 0.09, "h");
    // Zwei Schaufenster und in der Mitte die Tür.
    for (const [a, b, wand] of [[-HB + 0.18, -1.02, "#d9a441"], [1.04, HB - 0.18, "#c8604a"]]) {
      const u = 0.55, o = 3.2, z = -2.6;
      N.stil(wand, M.damast, 0.8, 0, 1); N.vier([a, u, z], [b, u, z], [b, o, z], [a, o, z], 0, 0, 3, 2.6, [0.75, 0.75, 1, 1]);
      N.stil(dunkler(wand, 0.8), M.damast, 0.75, 0, 1); N.vier([a, u, 0], [a, u, z], [a, o, z], [a, o, 0], 0, 0, 2.6, 2.6, [0.6, 0.8, 1, 0.7]); N.vier([b, u, z], [b, u, 0], [b, o, 0], [b, o, z], 0, 0, 2.6, 2.6, [0.8, 0.6, 0.7, 1]);
      N.stil("#b9773e", M.parkett, 0.75, 0, 1); N.vier([a, u, 0], [b, u, 0], [b, u, z], [a, u, z], 0, 0, 3, 2.6);
      N.stil("#fff0d4", M.putz, 0.75); N.vier([a, o, z], [b, o, z], [b, o, 0], [a, o, 0]);
      N.stil("#cfe6ff", M.putz, 0, 1); N.a = 0.12; N.durch = true; N.wand(a, u, b, o, -0.02); N.stil("#ffffff", M.putz, 0.9); N.a = 0.09; N.durch = true; N.vier([a + 0.3, u + 0.2, -0.01], [a + 0.9, u + 0.2, -0.01], [a + 1.9, o - 0.1, -0.01], [a + 1.3, o - 0.1, -0.01]); N.durch = false; N.a = 1;
    }
    // Links steht ein Flügel im Schaufenster, daneben die Geigerin; rechts Geigen und das Grammophon.
    N.t = lage(eins(), -2.75, 0.56, -1.35, 0, 0.95); fluegelBauen(N, 0.35); N.t = null;
    papier(N, 2, -1.5, 0.56, -0.7, 1.55, 0.5, 0.75);
    N.t = lage(eins(), 1.55, 0.56, -0.5, 0, 1.15); MOEBEL.grammo(N, 0, 0); N.t = null;
    papier(N, 13, 1.75, 0.56, -0.9, 1.6, 0.4, 0.75);
    for (let i = 0; i < 4; i += 1) { const x = 1.75 + i * 0.6; N.stil(["#b5622a", "#8a3f1c", "#c98a3a", "#a04a20"][i], M.putz, 0.5, 0.6); N.t = lage(eins(), x, 1.95, -2.4, 0.12 * (i % 2 ? 1 : -1), 1); N.dreh(0, 0, 0, [[0.02, 0], [0.19, 0.08], [0.2, 0.2], [0.12, 0.32], [0.16, 0.44], [0.13, 0.56], [0.02, 0.6]], 8, -0.25, 0.25); N.stil("#2a1a14", M.putz, 0.3); N.kasten(-0.025, 0.1, 0.18, 0.025, 1.0, 0.24, "h"); N.t = null; }
    MOEBEL.luester(N, -2.5, 0.62); MOEBEL.luester(N, 2.5, 0.62);
    // Die Tür.
    N.stil("#7a2434", M.holz, 0.05, 0.3, 1); N.wand(-0.84, 0, 0.86, 3.2, -0.14, [0.7, 0.7, 1, 1]);
    for (const x of [-0.7, 0.08]) { N.stil("#ffd98a", M.damast, 0.85, 0, 0.6); N.wand(x, 1.15, x + 0.62, 2.9, -0.13); N.stil("#8f3042", M.putz, 0, 0.3); N.kasten(x, 0.3, -0.14, x + 0.62, 0.95, -0.08, "h"); }
    N.stil("#e8c66e", M.putz, 0.2, 0.9); N.kugel(0.0, 1.05, -0.06, 0.05, 8);
    N.stil("#c9b69a", M.putz); N.kasten(-1.1, 0, -0.1, 1.1, 0.12, 0.25, "h");
    // Das Schild und die Markise.
    N.stil("#ffffff", M.schild, 0.3); N.vier([-2.4, 3.7, 0.1], [2.4, 3.7, 0.1], [2.4, 4.42, 0.1], [-2.4, 4.42, 0.1], 0, 5 / 6 + 0.004, 1, 1 - 0.004);
    N.stil("#e8c66e", M.putz, 0.1, 0.5); N.kasten(-2.47, 3.63, 0, 2.47, 3.7, 0.14, "h"); N.kasten(-2.47, 4.42, 0, 2.47, 4.49, 0.14, "h");
    for (let i = 0; i < 16; i += 1) { N.stil(i % 2 ? "#fff3dc" : "#c1352e", M.putz, 0.14); const a = -HB + (i * 2 * HB) / 16, b = a + (2 * HB) / 16; N.vier([a, 3.2, 0.2], [b, 3.2, 0.2], [b, 3.52, 0.03], [a, 3.52, 0.03]); N.vier([a, 3.06, 0.2], [b, 3.06, 0.2], [b, 3.2, 0.2], [a, 3.2, 0.2], 0, 0, 1, 1, [0.9, 0.9, 1, 1]); }
    for (let i = 0; i < 9; i += 1) { N.stil("#ffe6a8", M.putz, 1); N.kugel(-2.4 + i * 0.6, 4.6, 0.12, 0.06, 6); }
    N.stil(P.zier, M.putz); for (const s of [-1, 1]) for (let i = 0; i < 2; i += 1) N.kasten(s < 0 ? -HB : HB - 0.5, 3.6 + i * 0.68, 0, s < 0 ? -HB + 0.5 : HB, 4.2 + i * 0.68, 0.06, "h");
  }

  // Alles eines Stockwerks, Stück für Stück gebaut (je Bild ein Schritt).
  function stockSchritte(S) {
    const N = netzNeu(9000), kap = kapVon(S.k);
    const l = [];
    if (S.k === 0) l.push(() => ladenBauen(N));
    else if (S.art === "terrasse") l.push(() => terrasseBauen(N, S, kap));
    else {
      l.push(() => wandBauen(N, S, kap));
      // Nebeneinander wohnt nie zweimal derselbe.
      S.fenster.forEach((F) => { F.wer = (S.saat + F.nr * 4 + (F.leben % 3)) % ZIMMER.length; });
      for (const F of S.fenster) l.push(() => fensterBauen(N, F, kap, S.k));
    }
    return { N, l, k: S.k };
  }
