
  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  // cx, cy: die Mitte des Feuers (CSS-Pixel); s: CSS-Pixel je Einheit; pw, ph:
  // die Bildpunkte der Szene (dpr mal Güte). Das Licht (500 Einheiten) füllt
  // die kurze Seite; was darüber hinaus zu sehen ist, ist Alp, Kante und
  // Nebelmeer. Hoch und quer zeigen dieselbe Welt.
  const view = {
    dpr: 1, cssW: 0, cssH: 0, frei: 0, pw: 0, ph: 0, s: 0.36, cx: 0, cy: 0, hochkant: true,
    guete: 1, langsam: 0, schnell: 0, hoch: 0, fest: false, schnitt: 0.016, vorher: 0, seit: 0,
    ox: 0, oy: 0, z: 1,      // was die Kamera gerade dazutut: Versatz (Einheiten), Zoom
  };
  const HALB = 541;                // so weit reicht das Bild auf der kurzen Seite
  const PARALLAXE = 0.045;         // um so viel weicht die Welt der Motte aus
  const bildX = (x) => view.cx + (x + view.ox) * view.s * view.z;
  const bildY = (y) => view.cy + (y + view.oy) * view.s * view.z;
  // Ein Punkt des Bildes (CSS-Pixel) in der Welt – so, dass die Motte genau
  // unter der Maus steht, wenn sie dort ankommt.
  const weltVon = (px, py) => ({ x: (px - view.cx) / view.s / (1 - PARALLAXE), y: (py - view.cy) / view.s / (1 - PARALLAXE) });

  function buildPlatz() {
    const platz = shell.el("div", "mot-platz");
    feld = shell.el("div", "mot-feld");
    feld.append(canvas, hud);
    platz.append(feld);
    return platz;
  }

  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth);
    const cssH = Math.max(80, feld.clientHeight);
    // Auf der Grafikkarte höchstens gut drei Millionen Bildpunkte, ohne sie
    // deutlich weniger (dann malt der Prozessor).
    const grenze = gl ? 3.2e6 : 0.75e6;
    const dpr = clamp(Math.min(shellApi.geraetDpr(), Math.sqrt(grenze / (cssW * cssH))), 0.7, 2);
    // Während der Runde bleibt das Feuer, wo es ist – auch wenn sich oben die
    // Leiste ändert.
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && cssW === view.mW && cssH === view.mH;
    const frei = laeuft ? view.frei : Math.min(cssH * 0.3, shell?.frei?.(feld) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return;
    const andere = cssW !== view.mW || cssH !== view.mH || frei !== view.frei;
    view.cssW = cssW; view.cssH = cssH; view.dpr = dpr; view.frei = frei;
    view.mW = cssW; view.mH = cssH;
    view.pw = Math.max(2, Math.round(cssW * dpr * view.guete));
    view.ph = Math.max(2, Math.round(cssH * dpr * view.guete));
    const hoch = cssH - frei;
    view.hochkant = hoch > cssW;
    const kurz = Math.min(cssW, hoch);
    view.s = kurz / (2 * HALB);
    view.cx = cssW / 2;
    // Hochkant liegt das Feuer eine Spur über der Mitte: Unten hat der Daumen Platz.
    view.cy = frei + hoch / 2 - Math.min(hoch * 0.05, Math.max(0, hoch - cssW) * 0.14);
    if (canvas.width !== view.pw) canvas.width = view.pw;
    if (canvas.height !== view.ph) canvas.height = view.ph;
    const hd = Math.min(2, Math.max(1, shellApi.geraetDpr()));
    view.hd = hd;
    const hw = Math.round(cssW * hd), hh = Math.round(cssH * hd);
    if (hud.width !== hw) hud.width = hw;
    if (hud.height !== hh) hud.height = hh;
    hudVoll = true;
    if (andere) weltMalen();
  }

  // ---------------------------------------------------------------------------
  // Farben je Stufe: das Licht der Nacht, das Nebelmeer und das Feuer. Nach
  // jeder Goldglut brennt es in der nächsten Farbe – bengalisches Feuer.
  // ---------------------------------------------------------------------------
  // amb: Himmelslicht · n1, n2: Nebel oben, unten · f1: Feuerschein fern,
  // f2: nah · k1, k2, k3: die Flamme aussen, innen, im Kern
  const STIMMUNG = [
    { amb: [0.20, 0.19, 0.40], n1: [0.62, 0.47, 0.70], n2: [0.17, 0.15, 0.36], f1: [1.0, 0.40, 0.10], f2: [1.0, 0.70, 0.34], k1: [0.95, 0.22, 0.04], k2: [1.0, 0.58, 0.12], k3: [1.0, 0.95, 0.72] },
    { amb: [0.12, 0.13, 0.32], n1: [0.36, 0.38, 0.68], n2: [0.09, 0.10, 0.27], f1: [1.0, 0.16, 0.34], f2: [1.0, 0.50, 0.56], k1: [0.80, 0.04, 0.24], k2: [1.0, 0.26, 0.40], k3: [1.0, 0.88, 0.86] },
    { amb: [0.07, 0.11, 0.23], n1: [0.22, 0.38, 0.52], n2: [0.05, 0.09, 0.20], f1: [0.08, 0.80, 0.52], f2: [0.50, 1.0, 0.74], k1: [0.0, 0.50, 0.36], k2: [0.18, 0.92, 0.58], k3: [0.86, 1.0, 0.90] },
    { amb: [0.10, 0.11, 0.28], n1: [0.46, 0.50, 0.82], n2: [0.10, 0.11, 0.30], f1: [0.40, 0.20, 1.0], f2: [0.72, 0.56, 1.0], k1: [0.26, 0.16, 0.86], k2: [0.48, 0.50, 1.0], k3: [0.93, 0.95, 1.0] },
    { amb: [0.34, 0.26, 0.38], n1: [1.0, 0.68, 0.58], n2: [0.44, 0.26, 0.44], f1: [1.0, 0.50, 0.14], f2: [1.0, 0.82, 0.48], k1: [1.0, 0.32, 0.05], k2: [1.0, 0.70, 0.18], k3: [1.0, 0.98, 0.84] },
  ];
  const stimmung = (n) => STIMMUNG[n < STIMMUNG.length ? n : 1 + ((n - 1) % (STIMMUNG.length - 1))];
  // Die Stimmung von jetzt: zwischen der letzten und der neuen Farbe.
  const JETZT = { amb: [0, 0, 0], n1: [0, 0, 0], n2: [0, 0, 0], f1: [0, 0, 0], f2: [0, 0, 0], k1: [0, 0, 0], k2: [0, 0, 0], k3: [0, 0, 0] };
  function stimmungStellen(gold) {
    const a = stimmung(Math.max(0, state.stufe - 1)), b = stimmung(state.stufe);
    const k = state.stufe ? weich((state.farbK - 0.45) / 0.55) : 1;
    for (const f in JETZT) for (let i = 0; i < 3; i += 1) JETZT[f][i] = lerp(a[f][i], b[f][i], k);
    // In der Goldglut ist alles golden.
    if (gold > 0) {
      const G = GOLD;
      for (const f in G) for (let i = 0; i < 3; i += 1) JETZT[f][i] = lerp(JETZT[f][i], G[f][i], gold);
    }
  }
  const GOLD = { f1: [1.0, 0.62, 0.10], f2: [1.0, 0.86, 0.36], k1: [0.95, 0.36, 0.02], k2: [1.0, 0.74, 0.16], k3: [1.0, 0.97, 0.70] };
  // Die Funken: gold, rosa (zielt auf die Motte), türkis, violett.
  const FUNKENFARBE = [[1.0, 0.66, 0.16], [1.0, 0.26, 0.56], [0.10, 0.92, 0.86], [0.62, 0.42, 1.0]];

  // ---------------------------------------------------------------------------
  // Vorgemaltes (2D): die Alp mit allem, was darauf steht, und der Bogen mit
  // Motte, Fledermaus und Lichtern. Ein fester Würfel: jedes Mal gleich.
  // ---------------------------------------------------------------------------
  function neueLeinwand(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h));
    return c;
  }
  const wuerfel = pilot.wuerfel;
  const rgba = (c, a = 1) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;

  // Die Dinge auf der Alp, in Einheiten der Welt: zwei Leinwände, eine für die
  // Farbe, eine für die Schatten, die das Feuer wirft (rot).
  const welt = { x0: 0, y0: 0, w: 1, h: 1, dinge: null, schatten: null, feuer: [], ax: 1, ay: 1 };
  function dingeMalen() {
    // Welcher Ausschnitt der Welt im Bild ist, mit etwas Rand für die Kamera.
    const rand = 46;
    welt.x0 = -view.cx / view.s - rand; welt.y0 = -view.cy / view.s - rand;
    welt.w = view.cssW / view.s + 2 * rand; welt.h = view.cssH / view.s + 2 * rand;
    // Wie weit die Alp reicht, bis sie zum Nebelmeer abbricht.
    const lang = Math.max(welt.w, welt.h) / 2;
    const weit = clamp(lang * 0.7, 640, 900);
    welt.ax = view.hochkant ? 640 : weit; welt.ay = view.hochkant ? weit : 640;
    const m = Math.min(view.s * view.dpr, Math.sqrt(1.7e6 / (welt.w * welt.h)));
    const f = welt.dinge = neueLeinwand(welt.w * m, welt.h * m);
    const sch = welt.schatten = neueLeinwand(welt.w * m * 0.6, welt.h * m * 0.6);
    const c = f.getContext("2d"), d = sch.getContext("2d");
    c.setTransform(f.width / welt.w, 0, 0, f.height / welt.h, -welt.x0 * f.width / welt.w, -welt.y0 * f.height / welt.h);
    d.fillStyle = "#000"; d.fillRect(0, 0, sch.width, sch.height);
    d.setTransform(sch.width / welt.w, 0, 0, sch.height / welt.h, -welt.x0 * sch.width / welt.w, -welt.y0 * sch.height / welt.h);
    const z = wuerfel(18910801);
    const oval = (x, y) => Math.hypot(x / welt.ax, y / welt.ay);

    // Ein Schatten: vom Ding weg vom Feuer, nach aussen breiter und blasser.
    const schatten = (x, y, breit, lang2, stark = 1) => {
      const r = Math.hypot(x, y) || 1, ux = x / r, uy = y / r;
      const v = d.createLinearGradient(x, y, x + ux * lang2, y + uy * lang2);
      v.addColorStop(0, `rgba(255,0,0,${stark})`); v.addColorStop(0.55, `rgba(255,0,0,${stark * 0.6})`); v.addColorStop(1, "rgba(255,0,0,0)");
      d.fillStyle = v;
      const b2 = breit * (1 + lang2 / r) * 1.05;
      d.beginPath();
      d.moveTo(x - uy * breit, y + ux * breit);
      d.lineTo(x + ux * lang2 - uy * b2, y + uy * lang2 + ux * b2);
      d.lineTo(x + ux * lang2 + uy * b2, y + uy * lang2 - ux * b2);
      d.lineTo(x + uy * breit, y - ux * breit);
      d.closePath(); d.fill();
    };
    // Die Seite zum Feuer leuchtet, die andere ist dunkel.
    const seite = (x, y, r, hell, dunkel) => {
      const l = Math.hypot(x, y) || 1;
      const v = c.createLinearGradient(x - x / l * r, y - y / l * r, x + x / l * r, y + y / l * r);
      v.addColorStop(0, hell); v.addColorStop(0.5, dunkel); v.addColorStop(1, dunkel);
      return v;
    };

    // Die Feuer der anderen Gipfel: Felsgrate, die aus dem Nebel ragen.
    welt.feuer = [];
    const plaetze = view.hochkant
      ? [[-330, -1], [260, -1.18], [-90, 1.02], [360, 1.14], [-400, 1.2], [60, -1.42]]
      : [[-1, -300], [-1.2, 250], [1.03, -210], [1.2, 330], [-1.38, -40], [1.42, 60]];
    const kante = lang - 60;
    for (const [px, py] of plaetze) {
      const x = view.hochkant ? px : px * (weit + 90), y = view.hochkant ? py * (weit + 90) : py;
      if (Math.abs(x) > welt.w / 2 + 80 || Math.abs(y) > kante + 260) continue;
      // Eine kleine Alp für sich: Felsrand, dunkle Matte, warm um ihr Feuer.
      const gr = 74 + z() * 34, w0 = z() * TAU, e = 0.72 + z() * 0.25, wd = z() * 3;
      const umriss = (f) => { c.beginPath(); for (let i = 0; i <= 60; i += 1) { const w = (i / 60) * TAU, q = gr * f * (1 + 0.10 * Math.sin(w * 3 + w0) + 0.07 * Math.sin(w * 5 + w0 * 2) + 0.05 * Math.sin(w * 11 + w0 * 5)); const a = Math.cos(w) * q, b = Math.sin(w) * q * e; c.lineTo(x + a * Math.cos(wd) - b * Math.sin(wd), y + a * Math.sin(wd) + b * Math.cos(wd)); } c.closePath(); };
      for (const [f, farbe] of [[1.26, "rgba(70, 72, 96, 0.30)"], [1.17, "rgba(84, 86, 108, 0.55)"], [1.08, "rgba(120, 120, 136, 0.95)"], [1.0, "rgb(58, 78, 66)"]]) { umriss(f); c.fillStyle = farbe; c.fill(); }
      const warm = c.createRadialGradient(x, y, 2, x, y, gr * 0.72);
      warm.addColorStop(0, "rgba(255, 214, 140, 0.95)"); warm.addColorStop(0.3, "rgba(236, 166, 84, 0.62)"); warm.addColorStop(1, "rgba(200, 120, 60, 0)");
      umriss(0.96); c.fillStyle = warm; c.fill();
      for (let i = 0; i < 16; i += 1) {
        const w = z() * TAU, q = gr * (0.42 + z() * 0.36), ux = Math.cos(w), uy = Math.sin(w), tx = x + ux * q, ty = y + uy * q * 0.9;
        c.strokeStyle = "rgba(14, 18, 26, 0.5)"; c.lineWidth = 5; c.beginPath(); c.moveTo(tx, ty); c.lineTo(tx + ux * 17, ty + uy * 17); c.stroke();
        c.fillStyle = "#1e3a34"; c.beginPath(); c.arc(tx, ty, 4 + z() * 3, 0, TAU); c.fill();
        c.fillStyle = "#c69a58"; c.beginPath(); c.arc(tx - ux * 1.6, ty - uy * 1.6, 2, 0, TAU); c.fill();
      }
      welt.feuer.push({ x, y, k: z() });
    }

    // Ein Weg schlängelt sich vom Feuer über die Alp zur Kante.
    c.lineCap = "round"; c.lineJoin = "round";
    const wegAus = view.hochkant ? [[36, 118], [96, 250], [30, 390], [120, 520], [60, 660], [170, 800]] : [[118, 40], [262, 96], [420, 40], [560, 140], [700, 90], [860, 190]];
    for (const [breit, farbe] of [[26, "rgba(60, 46, 34, 0.35)"], [16, "rgba(150, 122, 90, 0.42)"], [7, "rgba(190, 160, 122, 0.32)"]]) {
      c.strokeStyle = farbe; c.lineWidth = breit; c.beginPath(); c.moveTo(wegAus[0][0], wegAus[0][1]);
      for (let i = 1; i < wegAus.length - 1; i += 1) c.quadraticCurveTo(wegAus[i][0], wegAus[i][1], (wegAus[i][0] + wegAus[i + 1][0]) / 2, (wegAus[i][1] + wegAus[i + 1][1]) / 2);
      c.stroke();
    }

    // Die Feuerstelle: verbrannte Erde, Steinkreis, Scheite im Stern.
    const asche = c.createRadialGradient(0, 0, 10, 0, 0, 170);
    asche.addColorStop(0, "rgba(18, 11, 9, 0.98)"); asche.addColorStop(0.55, "rgba(30, 20, 16, 0.86)"); asche.addColorStop(1, "rgba(34, 24, 18, 0)");
    c.fillStyle = asche; c.beginPath(); c.arc(0, 0, 170, 0, TAU); c.fill();
    for (let i = 0; i < 20; i += 1) {
      const w = (i / 20) * TAU + z() * 0.12, r = 104 + z() * 7, x = Math.cos(w) * r, y = Math.sin(w) * r, gr = 10 + z() * 5;
      c.fillStyle = seite(x, y, gr, "#e0b48a", "#3a332f");
      c.beginPath(); c.ellipse(x, y, gr, gr * (0.7 + z() * 0.25), w + z(), 0, TAU); c.fill();
      schatten(x, y, gr * 0.7, 70, 0.7);
    }
    for (let i = 0; i < 9; i += 1) {
      const w = (i / 9) * TAU + 0.2;
      c.save(); c.rotate(w); c.fillStyle = "#1c110c"; c.fillRect(14, -9, 76, 18); c.fillStyle = "#7c4526"; c.fillRect(16, -7, 72, 5); c.fillStyle = "#c98a55"; c.beginPath(); c.ellipse(90, 0, 5, 9, 0, 0, TAU); c.fill(); c.restore();
    }

    // Blumen im Gras: Alpenrosen, Enzian, Margeriten.
    const blumen = ["#ff7d9c", "#8fa4ff", "#fff3dc", "#ffd56b"];
    for (let i = 0; i < 420; i += 1) {
      const w = z() * TAU, r = 150 + Math.sqrt(z()) * 620, x = Math.cos(w) * r, y = Math.sin(w) * r;
      if (oval(x, y) > 0.9) continue;
      c.fillStyle = blumen[(z() * 4) | 0]; c.globalAlpha = 0.35 + z() * 0.4;
      c.beginPath(); c.arc(x, y, 1.6 + z() * 1.8, 0, TAU); c.fill();
    }
    c.globalAlpha = 1;
    // Steine.
    for (let i = 0; i < 30; i += 1) {
      const w = z() * TAU, r = 200 + z() * 440, x = Math.cos(w) * r, y = Math.sin(w) * r, gr = 5 + z() * 12;
      if (oval(x, y) > 0.94) continue;
      schatten(x, y, gr * 0.75, 60 + gr * 6, 0.75);
      c.fillStyle = seite(x, y, gr, "#e6cfb6", "#4a4a5a");
      c.beginPath(); c.ellipse(x, y, gr, gr * (0.65 + z() * 0.3), z() * 3, 0, TAU); c.fill();
    }

    // Die Leute um das Feuer: von oben Kopf und Schultern, die Schatten lang.
    const kleider = ["#8d3b3b", "#365a86", "#c7a35a", "#4e7a55", "#7a4b7d", "#b9b2a6", "#2f3a56", "#a85f34"];
    const haar = ["#3a2a20", "#6b4a2c", "#c9a066", "#1f1a1c", "#8d8a88", "#7c3b22"];
    const mensch = (x, y, gr) => {
      const w = Math.atan2(-y, -x);
      schatten(x, y, gr * 0.62, 150 + z() * 60, 0.95);
      c.save(); c.translate(x, y); c.rotate(w);
      c.fillStyle = kleider[(z() * 8) | 0]; c.beginPath(); c.ellipse(0, 0, gr * 0.5, gr, 0, 0, TAU); c.fill();
      c.fillStyle = "rgba(255, 196, 130, 0.55)"; c.beginPath(); c.ellipse(gr * 0.22, 0, gr * 0.25, gr * 0.86, 0, 0, TAU); c.fill();
      c.fillStyle = haar[(z() * 6) | 0]; c.beginPath(); c.arc(0, 0, gr * 0.44, 0, TAU); c.fill();
      c.fillStyle = "rgba(255, 210, 160, 0.8)"; c.beginPath(); c.ellipse(gr * 0.3, 0, gr * 0.14, gr * 0.26, 0, 0, TAU); c.fill();
      c.restore();
    };
    for (const [w0, zahl] of [[0.45, 4], [1.25, 2], [2.2, 5], [3.45, 3], [4.3, 2], [5.4, 4]]) {
      for (let i = 0; i < zahl; i += 1) { const w = w0 + (i - (zahl - 1) / 2) * 0.115 + (z() - 0.5) * 0.03, r = 322 + (i % 2) * 17 + z() * 12; mensch(Math.cos(w) * r, Math.sin(w) * r, 18 + z() * 3 - (z() < 0.25 ? 5 : 0)); }
    }

    // Kühe, Zaun, Hütte, Tannen: am Rand des Lichts.
    const kuh = (x, y, w) => {
      schatten(x, y, 17, 190, 0.95);
      c.save(); c.translate(x, y); c.rotate(w); c.scale(1.35, 1.35);
      c.fillStyle = "#5d3b28"; c.beginPath(); c.ellipse(0, 0, 27, 13, 0, 0, TAU); c.fill();
      c.fillStyle = "#efe2cf"; for (const [a, b, e, h] of [[-12, -4, 8, 6], [7, 5, 9, 6], [2, -8, 7, 4]]) { c.beginPath(); c.ellipse(a, b, e, h, 0.4, 0, TAU); c.fill(); }
      c.fillStyle = "#6d4730"; c.beginPath(); c.ellipse(32, 1, 10, 7, 0, 0, TAU); c.fill();
      c.fillStyle = "#f2e4d2"; c.beginPath(); c.ellipse(38, 1, 4, 5, 0, 0, TAU); c.fill();
      c.strokeStyle = "#e9dcc4"; c.lineWidth = 2; c.beginPath(); c.moveTo(27, -7); c.lineTo(31, -13); c.moveTo(27, 9); c.lineTo(31, 15); c.stroke();
      c.fillStyle = "#e8b84a"; c.beginPath(); c.arc(25, 1, 3, 0, TAU); c.fill();
      c.restore();
    };
    const O = view.hochkant ? (x, y) => [x, y] : (x, y) => [y, x];
    for (const [a, b, w] of [[-150, 470, 0.5], [-215, 520, 2.6], [-70, 545, -0.4], [215, -500, 3.6], [130, -560, 1.0]]) { const [x, y] = O(a, b); kuh(x, y, w); }

    const zaun = (punkte) => {
      for (let i = 0; i < punkte.length - 1; i += 1) {
        const [ax, ay] = punkte[i], [bx, by] = punkte[i + 1];
        c.strokeStyle = "#a47a54"; c.lineWidth = 3.2; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke();
        c.strokeStyle = "rgba(255, 206, 150, 0.6)"; c.lineWidth = 1.2; c.stroke();
        const n = 3; for (let j = 0; j < n; j += 1) { const x = lerp(ax, bx, j / n), y = lerp(ay, by, j / n); schatten(x, y, 3, 130, 0.8); c.fillStyle = "#d3a878"; c.beginPath(); c.arc(x, y, 4, 0, TAU); c.fill(); }
      }
    };
    const bogenPunkte = (w0, w1, n, r) => Array.from({ length: n }, (_, i) => { const w = lerp(w0, w1, i / (n - 1)); return O(Math.cos(w) * r, Math.sin(w) * (r + 60)); });
    zaun(bogenPunkte(1.15, 2.4, 9, 462)); zaun(bogenPunkte(-2.35, -1.55, 6, 470));

    // Die Hütte: Schindeldach, First, Kamin, ein warmes Fenster.
    const huette = (x, y, w, gr) => {
      schatten(x, y, gr * 0.95, 330, 1);
      c.save(); c.translate(x, y); c.rotate(w); c.scale(gr / 50, gr / 50);
      c.fillStyle = "#1b1216"; c.fillRect(-62, -44, 124, 88);
      for (let s = -1; s <= 1; s += 2) for (let i = 0; i < 6; i += 1) {
        c.fillStyle = s < 0 ? `rgb(${150 - i * 13}, ${106 - i * 10}, ${78 - i * 7})` : `rgb(${72 - i * 5}, ${58 - i * 4}, ${66 - i * 4})`;
        c.fillRect(-60, s < 0 ? -7 - i * 6.5 : i * 6.5, 120, 7);
      }
      c.strokeStyle = "rgba(20, 12, 14, 0.5)"; c.lineWidth = 1;
      for (let i = 0; i < 46; i += 1) { const a = -58 + z() * 116, b = -40 + z() * 80; c.beginPath(); c.moveTo(a, b); c.lineTo(a, b + 6); c.stroke(); }
      c.fillStyle = "#e2b98c"; c.fillRect(-62, -2.5, 124, 4);
      c.fillStyle = "#6b5a58"; c.fillRect(22, 8, 14, 14); c.fillStyle = "#1a1216"; c.fillRect(25, 11, 8, 8);
      c.fillStyle = "#d9cbb8"; for (const [a, b] of [[-40, -20], [-10, -28], [34, -18], [-30, 22], [6, 28]]) { c.beginPath(); c.ellipse(a, b, 4, 3, 0, 0, TAU); c.fill(); }
      c.restore();
    };
    const [hx, hy] = view.hochkant ? [-268, -505] : [-600, -180];
    huette(hx, hy, view.hochkant ? 0.35 : 1.2, 56);
    const [h2x, h2y] = view.hochkant ? [330, 560] : [478, 322];
    huette(h2x, h2y, view.hochkant ? -0.5 : 0.7, 40);

    const tanne = (x, y, gr) => {
      schatten(x, y, gr * 0.72, gr * 7.5, 1);
      const w0 = z() * TAU;
      for (let lage = 0; lage < 4; lage += 1) {
        const R = gr * (1 - lage * 0.23), n = 13 - lage * 2;
        c.fillStyle = seite(x, y, R, ["#5f7a48", "#87904e", "#b9a35c", "#e6c57e"][lage], ["#23403c", "#2f5049", "#3d6157", "#4d7466"][lage]);
        c.beginPath();
        for (let i = 0; i < n * 2; i += 1) { const w = w0 + lage * 0.4 + (i / (n * 2)) * TAU, q = i % 2 ? R * (0.66 + z() * 0.1) : R * (0.94 + z() * 0.12); c.lineTo(x + Math.cos(w) * q, y + Math.sin(w) * q); }
        c.closePath(); c.fill();
      }
    };
    const baeume = [];
    for (let i = 0; i < 900 && baeume.length < 92; i += 1) {
      const x = welt.x0 + z() * welt.w, y = welt.y0 + z() * welt.h, r = Math.hypot(x, y), o = oval(x, y);
      if (r < 545 || o > 0.93 || Math.hypot(x - hx, y - hy) < 115 || Math.hypot(x - h2x, y - h2y) < 95) continue;
      // In Gruppen: Wald, wo das Rauschen hoch ist.
      if (Math.sin(x * 0.011 + 1.3) + Math.sin(y * 0.013 - x * 0.004) < -0.1) continue;
      const gr = 24 + z() * 20;
      if (baeume.some((b) => Math.hypot(b[0] - x, b[1] - y) < (b[2] + gr) * 0.62)) continue;
      baeume.push([x, y, gr]);
    }
    baeume.sort((a, b) => Math.hypot(b[0], b[1]) - Math.hypot(a[0], a[1]));
    for (const b of baeume) tanne(b[0], b[1], b[2]);
  }

  // Der Bogen: alles, was als Viereck gezeichnet wird. [x, y, w, h] in 1024.
  const BOGEN = 1024;
  const R = {
    halo: [0, 0, 128, 128], scheibe: [128, 0, 128, 128], kern: [256, 0, 128, 128], ring: [384, 0, 128, 128], breitring: [512, 0, 256, 256],
    schweif: [0, 128, 256, 64], strahl: [0, 192, 256, 64], stern: [256, 128, 128, 128], voll: [390, 134, 116, 116],
    z0: [768, 0, 128, 64], z1: [896, 0, 128, 64], z2: [768, 64, 128, 64], z3: [896, 64, 128, 64], flocke: [768, 128, 64, 64], fuehler: [768, 192, 256, 128],
    vorn: [0, 256, 340, 300], hinten: [340, 256, 260, 260], leib: [600, 256, 150, 300], schatten: [750, 330, 270, 226],
    fledfluegel: [0, 560, 400, 260], fledleib: [400, 560, 150, 220], scheit: [560, 560, 256, 72], riss: [560, 640, 256, 72], flamme: [820, 560, 200, 300],
  };
  let bogen = null;
  function bogenMalen() {
    if (bogen) return bogen;
    bogen = neueLeinwand(BOGEN, BOGEN);
    const c = bogen.getContext("2d");
    const z = wuerfel(77);
    const in_ = (r, fn) => { c.save(); c.beginPath(); c.rect(r[0], r[1], r[2], r[3]); c.clip(); c.translate(r[0], r[1]); fn(r[2], r[3]); c.restore(); };
    const rund = (r, stops) => in_(r, (w, h) => {
      const v = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2 - 1);
      for (const [k, f] of stops) v.addColorStop(k, f);
      c.fillStyle = v; c.fillRect(0, 0, w, h);
    });
    const W = (a) => `rgba(255, 255, 255, ${a})`;
    rund(R.halo, [[0, W(1)], [0.18, W(0.62)], [0.42, W(0.22)], [0.7, W(0.06)], [1, W(0)]]);
    rund(R.scheibe, [[0, W(1)], [0.62, W(1)], [0.8, W(0.5)], [1, W(0)]]);
    rund(R.kern, [[0, W(1)], [0.55, W(1)], [0.72, W(0.55)], [1, W(0)]]);
    rund(R.ring, [[0, W(0)], [0.74, W(0)], [0.86, W(1)], [0.93, W(0.9)], [1, W(0)]]);
    rund(R.breitring, [[0, W(0)], [0.62, W(0)], [0.88, W(0.7)], [0.95, W(1)], [1, W(0)]]);
    rund(R.flocke, [[0, W(1)], [0.5, W(0.7)], [1, W(0)]]);
    in_(R.voll, (w, h) => { c.fillStyle = "#fff"; c.fillRect(0, 0, w, h); });
    // Der Schweif eines Funkens: rechts der Kopf, links läuft er aus.
    for (const [r, hinten] of [[R.schweif, 2.2], [R.strahl, 0.6]]) in_(r, (w, h) => {
      const bild2 = c.createImageData(w, h);
      for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
        const k = x / (w - 1), q = Math.abs((y + 0.5) / h - 0.5) * 2;
        const a = r === R.schweif ? Math.pow(k, hinten) * Math.max(0, 1 - q / (0.15 + 0.8 * k)) ** 1.4 : (k < 0.06 ? k / 0.06 : Math.pow(1 - (k - 0.06) / 0.94, hinten)) * Math.max(0, 1 - q) ** 1.5;
        const i = (y * w + x) * 4;
        bild2.data[i] = bild2.data[i + 1] = bild2.data[i + 2] = 255; bild2.data[i + 3] = 255 * a;
      }
      c.putImageData(bild2, r[0], r[1]);
    });
    in_(R.stern, (w, h) => {
      c.translate(w / 2, h / 2); c.fillStyle = "#fff";
      for (let i = 0; i < 4; i += 1) { c.rotate(Math.PI / 2); c.beginPath(); c.moveTo(0, -4); c.lineTo(60, 0); c.lineTo(0, 4); c.fill(); }
      const v = c.createRadialGradient(0, 0, 0, 0, 0, 26); v.addColorStop(0, W(1)); v.addColorStop(1, W(0)); c.fillStyle = v; c.fillRect(-26, -26, 52, 52);
    });
    ["10", "6", "3", "1"].forEach((t, i) => in_(R[`z${i}`], (w, h) => {
      c.font = "800 46px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle";
      c.fillStyle = "#fff"; c.fillText(`+${t}`, w / 2, h / 2 + 3);
    }));

    // --- Die Motte: ein Nachtpfauenauge, der rechte Flügel (links gespiegelt) ---
    const auge = (x, y, r) => {
      const ringe = [[1, "#2a1a1c"], [0.86, "#f3d79a"], [0.7, "#8a3b2c"], [0.56, "#1a1420"], [0.42, "#4a8fe0"], [0.26, "#120d14"]];
      for (const [k, f] of ringe) { c.fillStyle = f; c.beginPath(); c.arc(x, y, r * k, 0, TAU); c.fill(); }
      c.fillStyle = W(0.95); c.beginPath(); c.ellipse(x - r * 0.16, y - r * 0.2, r * 0.13, r * 0.08, -0.6, 0, TAU); c.fill();
      c.strokeStyle = "rgba(190, 225, 255, 0.9)"; c.lineWidth = r * 0.09; c.beginPath(); c.arc(x, y, r * 0.42, 2.6, 4.6); c.stroke();
    };
    const fluegel = (pfad, wurzel, baender, augeBei, rippen) => {
      c.save(); pfad(); c.clip();
      const v = c.createRadialGradient(wurzel[0], wurzel[1], 10, wurzel[0], wurzel[1], 330);
      v.addColorStop(0, "#8d5a48"); v.addColorStop(0.16, "#e2c3a2"); v.addColorStop(0.36, "#fff6e4"); v.addColorStop(0.64, "#fdeed6"); v.addColorStop(0.78, "#e0a67c"); v.addColorStop(0.9, "#8f4338"); v.addColorStop(1, "#5a2230");
      c.fillStyle = v; c.fillRect(0, 0, 400, 400);
      // Wellige Binden rund um die Wurzel.
      for (const [r, breit, farbe] of baender) {
        c.strokeStyle = farbe; c.lineWidth = breit; c.beginPath();
        for (let w = -1.8; w <= 1.8; w += 0.04) { const q = r + Math.sin(w * 13 + r) * 5 + Math.sin(w * 5) * 7; c.lineTo(wurzel[0] + Math.cos(w) * q, wurzel[1] + Math.sin(w) * q); }
        c.stroke();
      }
      // Adern und feine Schuppen.
      c.strokeStyle = "rgba(90, 52, 40, 0.42)"; c.lineWidth = 1.6;
      for (const w of rippen) { c.beginPath(); c.moveTo(wurzel[0], wurzel[1]); c.quadraticCurveTo(wurzel[0] + Math.cos(w) * 150, wurzel[1] + Math.sin(w) * 150 - 8, wurzel[0] + Math.cos(w) * 340, wurzel[1] + Math.sin(w) * 340); c.stroke(); }
      for (let i = 0; i < 1500; i += 1) { const x = z() * 340, y = z() * 300, w = Math.atan2(y - wurzel[1], x - wurzel[0]); c.strokeStyle = z() < 0.5 ? "rgba(255, 246, 228, 0.16)" : "rgba(80, 44, 34, 0.14)"; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(w) * 7, y + Math.sin(w) * 7); c.stroke(); }
      auge(augeBei[0], augeBei[1], augeBei[2] * 1.22);
      c.restore();
      c.save(); pfad(); c.strokeStyle = "#331420"; c.lineWidth = 11; c.stroke(); c.restore();
    };
    in_(R.vorn, () => fluegel(() => {
      c.beginPath(); c.moveTo(8, 246); c.bezierCurveTo(40, 160, 130, 60, 250, 22); c.bezierCurveTo(300, 8, 334, 14, 332, 40);
      c.bezierCurveTo(330, 84, 306, 150, 292, 196); c.bezierCurveTo(262, 226, 200, 246, 150, 262); c.bezierCurveTo(90, 284, 30, 292, 8, 268); c.closePath();
    }, [8, 256], [[112, 9, "rgba(104, 58, 44, 0.85)"], [124, 3, "rgba(255, 244, 222, 0.8)"], [238, 12, "rgba(120, 66, 48, 0.75)"], [252, 4, "rgba(255, 240, 214, 0.85)"], [300, 9, "rgba(92, 48, 38, 0.6)"]], [176, 158, 30], [-1.0, -0.85, -0.7, -0.52, -0.34, -0.15, 0]));
    in_(R.hinten, () => fluegel(() => {
      c.beginPath(); c.moveTo(6, 40); c.bezierCurveTo(70, 8, 170, 6, 226, 40); c.bezierCurveTo(262, 72, 250, 140, 214, 190);
      c.bezierCurveTo(180, 236, 120, 258, 78, 246); c.bezierCurveTo(40, 220, 18, 130, 6, 62); c.closePath();
    }, [6, 50], [[92, 7, "rgba(104, 58, 44, 0.7)"], [176, 12, "rgba(120, 66, 48, 0.8)"], [190, 4, "rgba(255, 240, 214, 0.85)"], [222, 9, "rgba(92, 48, 38, 0.6)"]], [134, 118, 27], [0.1, 0.35, 0.6, 0.85, 1.1, 1.3]));
    // Der Leib: Kopf oben, pelzige Brust, geringelter Hinterleib.
    in_(R.leib, (w) => {
      const mx = w / 2;
      for (let i = 0; i < 9; i += 1) { const y = 270 - i * 17, b = 11 + i * 2.9; c.fillStyle = i % 2 ? "#f0dcc0" : "#8f5a44"; c.beginPath(); c.ellipse(mx, y, b, 13, 0, 0, TAU); c.fill(); }
      const pelz = (x, y, rx, ry, n, farben, lang2) => { for (let i = 0; i < n; i += 1) { const a = z() * TAU, k = Math.sqrt(z()); const px = x + Math.cos(a) * rx * k, py = y + Math.sin(a) * ry * k; c.strokeStyle = farben[(z() * farben.length) | 0]; c.lineWidth = 2.2; c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(a) * lang2 * (0.5 + z()), py + Math.sin(a) * lang2 * (0.5 + z()) + lang2 * 0.35); c.stroke(); } };
      pelz(mx, 212, 26, 58, 240, ["rgba(255, 242, 220, 0.6)", "rgba(196, 150, 112, 0.5)", "rgba(120, 72, 54, 0.45)"], 11);
      c.fillStyle = "#d9b793"; c.beginPath(); c.ellipse(mx, 112, 40, 48, 0, 0, TAU); c.fill();
      pelz(mx, 112, 40, 48, 520, ["#fff4e0", "#f0d7b4", "#d5a97d", "#a87556", "#fff9ee"], 17);
      c.fillStyle = "#c79a74"; c.beginPath(); c.arc(mx, 54, 21, 0, TAU); c.fill();
      pelz(mx, 56, 20, 18, 130, ["#fff2da", "#e3c19b", "#a87556"], 10);
      for (const s of [-1, 1]) { c.fillStyle = "#1a1216"; c.beginPath(); c.arc(mx + s * 16, 46, 7.5, 0, TAU); c.fill(); c.fillStyle = "rgba(255, 226, 180, 0.95)"; c.beginPath(); c.arc(mx + s * 15 - 2, 43, 2.4, 0, TAU); c.fill(); }
    });
    // Die gefiederten Fühler, beide zusammen: unten in der Mitte der Kopf.
    in_(R.fuehler, (w, h) => {
      for (const s of [-1, 1]) {
        const P = (k) => [w / 2 + s * (8 + 92 * Math.sin(k * 1.35)), h - 6 - 104 * k + 26 * k * k];
        for (let k = 0.08; k < 1; k += 0.035) { const [x, y] = P(k), [x2, y2] = P(k + 0.02), a = Math.atan2(y2 - y, x2 - x), l = 17 * Math.sin(Math.PI * Math.min(1, k * 0.9 + 0.08)); c.strokeStyle = "rgba(240, 214, 176, 0.92)"; c.lineWidth = 2.2; c.beginPath(); c.moveTo(x + Math.cos(a - 1.1) * l, y + Math.sin(a - 1.1) * l); c.lineTo(x, y); c.lineTo(x + Math.cos(a + 1.1) * l, y + Math.sin(a + 1.1) * l); c.stroke(); }
        c.strokeStyle = "#8a5a42"; c.lineWidth = 4; c.beginPath(); for (let k = 0; k <= 1.001; k += 0.05) { const [x, y] = P(k); c.lineTo(x, y); } c.stroke();
      }
    });
    // Ihr Schatten am Boden: weich.
    in_(R.schatten, (w, h) => {
      for (let i = 0; i < 26; i += 1) { const k = i / 25; c.fillStyle = "rgba(255, 255, 255, 0.055)"; const m = 1 - k * 0.45; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(w / 2 + s * w * 0.22, h * 0.42, w * 0.25 * m, h * 0.24 * m, s * -0.5, 0, TAU); c.ellipse(w / 2 + s * w * 0.15, h * 0.62, w * 0.16 * m, h * 0.2 * m, s * 0.5, 0, TAU); c.fill(); } c.beginPath(); c.ellipse(w / 2, h * 0.55, w * 0.06 * m, h * 0.32 * m, 0, 0, TAU); c.fill(); }
    });

    // --- Die Fledermaus: der rechte Flügel mit Fingerknochen, der Leib ---
    in_(R.fledfluegel, () => {
      const P = () => { c.beginPath(); c.moveTo(6, 96); c.quadraticCurveTo(60, 40, 128, 30); c.quadraticCurveTo(230, 6, 392, 66); c.quadraticCurveTo(330, 84, 300, 146); c.quadraticCurveTo(262, 118, 214, 188); c.quadraticCurveTo(176, 140, 120, 206); c.quadraticCurveTo(84, 160, 8, 190); c.closePath(); };
      P(); const v = c.createLinearGradient(0, 0, 390, 120); v.addColorStop(0, "#2a1f33"); v.addColorStop(0.6, "#3a2a44"); v.addColorStop(1, "#1d1626"); c.fillStyle = v; c.fill();
      c.save(); P(); c.clip(); c.strokeStyle = "rgba(255, 170, 120, 0.16)"; c.lineWidth = 14; c.beginPath(); c.moveTo(60, 120); c.quadraticCurveTo(180, 60, 330, 90); c.stroke(); c.restore();
      c.strokeStyle = "#7c6288"; c.lineCap = "round"; c.lineWidth = 7; c.beginPath(); c.moveTo(6, 100); c.lineTo(126, 32); c.stroke(); c.lineWidth = 4;
      for (const [x, y] of [[390, 66], [300, 144], [214, 186], [120, 204]]) { c.beginPath(); c.moveTo(126, 32); c.quadraticCurveTo((126 + x) / 2 + 16, (32 + y) / 2 - 18, x, y); c.stroke(); }
      c.fillStyle = "#cfb8d8"; c.beginPath(); c.arc(126, 26, 5, 0, TAU); c.fill();
      P(); c.strokeStyle = "rgba(196, 170, 220, 0.6)"; c.lineWidth = 2.5; c.stroke();
    });
    in_(R.fledleib, (w) => {
      const mx = w / 2;
      c.fillStyle = "#3b2d42"; c.beginPath(); c.ellipse(mx, 128, 30, 66, 0, 0, TAU); c.fill();
      for (let i = 0; i < 260; i += 1) { const a = z() * TAU, k = Math.sqrt(z()); c.strokeStyle = z() < 0.5 ? "rgba(140, 112, 150, 0.5)" : "rgba(30, 20, 36, 0.5)"; c.lineWidth = 2; const x = mx + Math.cos(a) * 28 * k, y = 126 + Math.sin(a) * 62 * k; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (z() - 0.5) * 6, y + 10); c.stroke(); }
      for (const s of [-1, 1]) { c.fillStyle = "#4b3853"; c.beginPath(); c.moveTo(mx + s * 6, 52); c.quadraticCurveTo(mx + s * 40, 28, mx + s * 30, 2); c.quadraticCurveTo(mx + s * 6, 14, mx + s * 2, 44); c.fill(); c.fillStyle = "#c98a9c"; c.beginPath(); c.moveTo(mx + s * 12, 44); c.quadraticCurveTo(mx + s * 32, 28, mx + s * 27, 12); c.quadraticCurveTo(mx + s * 12, 22, mx + s * 9, 40); c.fill(); }
      c.fillStyle = "#4b3853"; c.beginPath(); c.ellipse(mx, 56, 22, 24, 0, 0, TAU); c.fill();
      for (const s of [-1, 1]) { c.fillStyle = "#ffcf6a"; c.beginPath(); c.arc(mx + s * 10, 48, 4.6, 0, TAU); c.fill(); c.fillStyle = "#1a0f14"; c.beginPath(); c.arc(mx + s * 10, 47, 2, 0, TAU); c.fill(); }
    });
    // Ein Scheit, und seine glühenden Risse.
    in_(R.scheit, (w, h) => {
      const v = c.createLinearGradient(0, 8, 0, h - 8); v.addColorStop(0, "#6d4632"); v.addColorStop(0.4, "#3c241b"); v.addColorStop(1, "#1a0f0d");
      c.fillStyle = v; c.beginPath(); c.roundRect ? c.roundRect(8, 10, w - 16, h - 20, 20) : c.rect(8, 10, w - 16, h - 20); c.fill();
      c.fillStyle = "#b98256"; c.beginPath(); c.ellipse(w - 20, h / 2, 11, 24, 0, 0, TAU); c.fill(); c.strokeStyle = "#7a4a30"; c.lineWidth = 3; c.beginPath(); c.ellipse(w - 20, h / 2, 5, 12, 0, 0, TAU); c.stroke();
    });
    in_(R.riss, (w, h) => {
      c.lineCap = "round";
      for (const [breit, a] of [[13, 0.22], [6, 0.6], [2.6, 1]]) { c.strokeStyle = W(a); c.lineWidth = breit; const q = wuerfel(5); for (let i = 0; i < 6; i += 1) { let x = 24 + i * 36, y = 20 + q() * 30; c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 4; j += 1) { x += 8 + q() * 14; y = clamp(y + (q() - 0.5) * 26, 14, h - 14); c.lineTo(x, y); } c.stroke(); } }
    });
    // Eine Flammenzunge, unten breit.
    in_(R.flamme, (w, h) => {
      for (let i = 0; i < 22; i += 1) { const k = i / 21, b = (w * 0.36) * (1 - k * 0.8), y0 = h - 20, y1 = 14 + k * h * 0.42; c.fillStyle = W(0.075); c.beginPath(); c.moveTo(w / 2, y1); c.bezierCurveTo(w / 2 + b * 0.5, h * 0.42, w / 2 + b * 1.2, h * 0.6, w / 2 + b * 0.8, y0 - b * 0.3); c.quadraticCurveTo(w / 2, y0 + 10, w / 2 - b * 0.8, y0 - b * 0.3); c.bezierCurveTo(w / 2 - b * 1.2, h * 0.6, w / 2 - b * 0.5, h * 0.42, w / 2, y1); c.fill(); }
    });
    return bogen;
  }
