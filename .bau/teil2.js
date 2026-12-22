
  const kern = kernBauen();
  const { K } = kern;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const TAU = Math.PI * 2;
  const hash01 = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

  const TOP_COUNT = 5;
  const ENDE_MS = 1150;           // so lange sieht man ihn fallen, bevor die Tafel kommt
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.musketier", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };
  // Welche Gegner dieses Gerät schon wie oft gezeigt hat: Jede Art wird die
  // ersten zwei Male mit einem Satz vorgestellt.
  const GESEHEN = "lernapp.musketier.gesehen";
  function gesehenLesen() {
    try { return JSON.parse(localStorage.getItem(GESEHEN) || "{}") || {}; } catch { return {}; }
  }
  function gesehenMerken(g) {
    try { localStorage.setItem(GESEHEN, JSON.stringify(g)); } catch { /* ohne Speicher eben jedes Mal */ }
  }

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null,                // der Lauf des Kerns
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der er getroffen wurde
    dauer: 0,
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom Bild noch nicht gerechnet ist (ms)
    ziel: { a: 0, b: 0, c: 0 },
    autopilot: null,
    // Was man sieht.
    blatt: 0,               // welcher Bogen gerade gemalt dasteht
    serie: 0,               // Treffer ohne Fehlstich – nur für die Tonleiter
    held: { x: 0, zu: 0, dir: 1, art: "garde", t0: -9, vor: 0, hocke: 0, dauer: 0 },
    kam: 0, ruck: 0, ruckX: 0, schwenk: 0, stoss: 0,
    flieger: [], dinge: [], kleckse: [], striche: [], zahlen: [], wellen: [],
    negativ: 0,             // bis dann (Bildzeit) ist das Blatt umgekehrt
    banner: null,
    hinweis: null,
    gesehen: {}, gezeigt: new Set(),
    druck: { l: -9, r: -9 },
    meister: null, taeter: null,
  };

  let shell = null, feld = null, canvas = null, g = null;
  let frame = null, last = 0, stepTimer = null;
  let gegner = null, zuschauer = null;
  let klWind = null;

  function clearStep() { if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; } }
  function stopLoop() { if (frame) { window.cancelAnimationFrame(frame); frame = null; } }

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map();
  function ton(id, o = {}, pause = 40) {
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }
  function kulisseAn() { if (!klWind) klWind = klang()?.kulisse?.("musketier.wind", { laut: 0.3 }) || null; }
  function kulisseAus() { klWind?.stop(); klWind = null; }
  // Die Tonleiter der Serie (d-Moll ohne Halbtöne): Mit jedem Treffer ohne
  // Fehlstich eine Stufe höher, oben pendelt sie.
  const LEITER = [62, 65, 67, 69, 72, 74, 77, 79, 81, 84, 81, 86, 84, 79, 81, 77];
  const leiter = (n) => LEITER[n < 10 ? n : 6 + ((n - 10) % 10)] ?? 74;
  function klinge(n, laut = 1) {
    ton("musketier.stahl", { laut: 0.85 * laut, hoehe: 1 + 0.045 * Math.min(12, n) }, 30);
    // Die Klinge singt nach. Bewusst nicht die gerechnete Saite («hackbrett»):
    // Die rechnet jede neue Tonhöhe erst beim Stich und hielt das Bild an.
    ton("musketier.saite", { laut: 0.38 * laut, note: leiter(n) + 12 }, 30);
  }

  // ---------------------------------------------------------------------------
  // Farben: jedes Blatt ein Papier, eine Scheibe, drei Töne, eine Tusche
  // ---------------------------------------------------------------------------
  // papier/rand: das Blatt und sein dunklerer Rand; scheibe/raster: die Sonne
  // und ihre Punkte; fern, bau, tief: die drei Töne der Bauten von hell nach
  // dunkel; linie: das Licht auf den Kanten; tusche: die Figuren, die Gegner
  // ausser ihrer Farbe; hell: Kragen, Handschuhe, Klingen; rot/rot2: der
  // Umhang des Musketiers; gold: die Spitze der Reichweite; nacht: Figuren
  // hell auf dunkel (die Kleckse sind dann tiefer).
  const BLAETTER = [
    { name: "Der Schlosshof", papier: "#f3e3c3", rand: "#dfc393", scheibe: "#ffab25", raster: "#f2811d", fern: "#e2c08a", bau: "#bb8747", tief: "#6e4524", linie: "#f8e9c8", tusche: "#17110f", hell: "#fff4dc", rot: "#d81e36", rot2: "#8e0f24", gold: "#ffd84a", boden: "#a06f38", wasser: "#e9cf9c", leucht: "#ffe04a", ringe: "#17110f", schatten: "rgba(40,20,8,0.35)" },
    { name: "Der Ballsaal", papier: "#1f8f8e", rand: "#12666c", scheibe: "#ffe6a3", raster: "#f6c35c", fern: "#197b7f", bau: "#115961", tief: "#0a343d", linie: "#7fd8c8", tusche: "#041014", hell: "#fff6de", rot: "#f0273f", rot2: "#9c0f28", gold: "#ffd84a", boden: "#0e4a53", wasser: "#17757a", leucht: "#ffe04a", ringe: "#041014", schatten: "rgba(0,12,16,0.45)" },
    { name: "Die Dächer", papier: "#15132b", rand: "#0a0918", scheibe: "#4a34e8", raster: "#6d5bff", fern: "#221f44", bau: "#322d63", tief: "#0d0b1e", linie: "#8f84ff", tusche: "#f6f1e4", hell: "#1a1636", rot: "#ff2f47", rot2: "#a30f2b", gold: "#ffe14d", boden: "#29254f", wasser: "#1b1838", nacht: true, leucht: "#ffe14d", ringe: "#8f84ff", schatten: "rgba(0,0,0,0.45)" },
    { name: "Der Wehrgang", papier: "#ffc51f", rand: "#f29a12", scheibe: "#fff3d2", raster: "#ffd97a", fern: "#f79a1b", bau: "#cf5a14", tief: "#7a2410", linie: "#ffe49a", tusche: "#1c0b08", hell: "#fff6de", rot: "#d3142f", rot2: "#850a20", gold: "#ffffff", boden: "#b04a10", wasser: "#f7a91c", leucht: "#35f0dc", ringe: "#1c0b08", schatten: "rgba(60,14,4,0.4)" },
    { name: "Der Nebelsee", papier: "#dfe9e4", rand: "#b7cbc8", scheibe: "#ffffff", raster: "#cfdedb", fern: "#b4c9c7", bau: "#6f8f94", tief: "#2f4a52", linie: "#eef6f2", tusche: "#0f1a1e", hell: "#ffffff", rot: "#e3203a", rot2: "#960f26", gold: "#ffc92e", boden: "#5a7b82", wasser: "#c3d5d2", leucht: "#ffc92e", ringe: "#0f1a1e", schatten: "rgba(10,30,36,0.35)" },
    { name: "Das rote Blatt", papier: "#d4202c", rand: "#8f0d1c", scheibe: "#16080b", raster: "#3a0d14", fern: "#b5141f", bau: "#7d0b17", tief: "#2a060b", linie: "#ff7a5c", tusche: "#fff3dc", hell: "#2a060b", rot: "#ffc91f", rot2: "#c07c00", gold: "#ffe14d", boden: "#5e0812", wasser: "#a80f1b", nacht: true, leucht: "#ffe14d", ringe: "#2a060b", schatten: "rgba(20,0,4,0.45)" },
  ];
  const blattVon = (nr) => BLAETTER[nr % BLAETTER.length];
  // Die Farben der Gegner: auf hellen Blättern leuchtend, auf dunklen tiefer.
  const FARBE = { g: "#2f6bff", h: "#ffb400", m: "#8a35f5", w: "#0fae62", s: "#13b9d9", l: "#ff2f92", d: "#ff6a1a" };
  const FARBE_TIEF = { g: "#2347dd", h: "#c07a00", m: "#7424d8", w: "#0b8049", s: "#0c86a3", l: "#c81a6e", d: "#d24c0a" };
  const farbeVon = (art, pal) => (pal.nacht ? FARBE_TIEF : FARBE)[art] || FARBE.g;

  // ---------------------------------------------------------------------------
  // Die Fläche und der Weg der Gegner
  // ---------------------------------------------------------------------------
  // m: Bildpunkte je Meter; cx, boden: wo der Musketier steht; hT: wie hoch
  // das Tor liegt, aus dem sie kommen; xE: wie weit aussen die Treppen
  // ausholen (alles in Metern); rand: so viel malen die Blätter über den Rand
  // hinaus, damit die Kamera mitgehen kann.
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, W: 0, H: 0, m: 50, cx: 0, boden: 0, hoch: true, hT: 6, xE: 3, xT: 0.42, rand: 0, sicher: 0, unten: 3, sy: 3, sr: 2.6, halb: 3.6 };
  const XF = 2.12;                // bis hierhin ist der Boden flach
  const WEG_N = 180;
  const weg = { x: new Float32Array(WEG_N + 1), y: new Float32Array(WEG_N + 1), c: new Float32Array(WEG_N + 1) };
  const WEG_BIS = K.SICHT + 0.5;

  function buildPlatz() {
    const platz = shell.el("div", "mus-platz");
    feld = shell.el("div", "mus-feld");
    canvas = document.createElement("canvas");
    canvas.className = "mus-canvas";
    canvas.setAttribute("aria-hidden", "true");
    feld.append(canvas);
    g = canvas.getContext("2d", { alpha: false });
    platz.append(feld);
    return platz;
  }

  let sicherPx = null;
  function sicherUnten() {
    if (sicherPx !== null) return sicherPx;
    const probe = document.createElement("div");
    probe.style.cssText = "position:fixed;left:0;bottom:0;width:0;height:env(safe-area-inset-bottom,0px);visibility:hidden;pointer-events:none";
    document.body.append(probe);
    sicherPx = probe.offsetHeight || 0;
    probe.remove();
    return sicherPx;
  }

  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth);
    const cssH = Math.max(80, feld.clientHeight);
    const dpr = shellApi.bildpunkte(cssW, cssH, 2);
    const frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    const sicher = Math.min(40, sicherUnten());
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return;
    Object.assign(view, { cssW, cssH, dpr, frei, sicher, W: Math.round(cssW * dpr), H: Math.round(cssH * dpr) });
    view.hoch = cssH - frei > cssW * 1.15;
    let m, boden;
    if (view.hoch) {
      m = Math.min(cssW / 7.1, (cssH - frei) / 12.6);
      boden = frei + (cssH - frei) * 0.725;
      view.hT = clamp(((boden - frei) / m) * 0.66, 4.6, 8);
      view.xE = Math.min(cssW / 2 / m - 0.52, view.hT * 0.62);
    } else {
      m = Math.min((cssH - frei) / 7.3, cssW / 9.6);
      boden = cssH - Math.max(sicher, cssH * 0.19);
      view.hT = ((boden - frei) / m) * 0.6;
      view.xE = Math.min(cssW / 2 / m - 0.9, view.hT * 1.62);
    }
    view.m = m * dpr;
    view.cx = view.W / 2;
    view.boden = Math.round(boden * dpr);
    view.unten = (cssH - boden) / m;
    view.halb = cssW / 2 / m;
    view.rand = Math.round(0.34 * view.m);
    view.sr = view.hoch ? Math.min(view.xE * 0.93, view.hT * 0.46) : view.hT * 0.8;
    view.sy = view.hoch ? view.hT * 0.5 : view.hT * 0.66;
    if (canvas.width !== view.W) canvas.width = view.W;
    if (canvas.height !== view.H) canvas.height = view.H;
    wegBauen();
    blaetterLeeren();
  }

  // Der Weg: flach vor ihm, dann schwingt er nach aussen und hinauf und
  // hinten wieder zur Mitte, bis zum Tor. Nach hinten werden sie kleiner.
  function wegBauen() {
    const { hT, xE, xT } = view;
    const hE = hT * 0.42;
    const bez = (p0, p1, p2, p3, u) => { const v = 1 - u; return v * v * v * p0 + 3 * v * v * u * p1 + 3 * v * u * u * p2 + u * u * u * p3; };
    const px = [], py = [], pc = [], len = [0];
    const M = 200;
    for (let i = 0; i <= M; i += 1) {
      const u = (i / M) * 2;
      const x = u <= 1 ? bez(XF, lerp(XF, xE, 0.62), xE, xE, u) : bez(xE, xE, lerp(xE, xT, 0.42), xT, u - 1);
      const y = u <= 1 ? bez(0, 0, hE * 0.42, hE, u) : bez(hE, hE * 1.62, hT, hT, u - 1);
      px.push(x); py.push(y);
      pc.push(1 - 0.5 * Math.pow(clamp(y / hT, 0, 1), 0.85));
      if (i) len.push(len[i - 1] + Math.hypot(x - px[i - 1], y - py[i - 1]) / (pc[i] * 0.5 + pc[i - 1] * 0.5));
    }
    let j = 0;
    for (let i = 0; i <= WEG_N; i += 1) {
      const ziel = (i / WEG_N) * len[M];
      while (j < M - 1 && len[j + 1] < ziel) j += 1;
      const k = clamp((ziel - len[j]) / Math.max(1e-6, len[j + 1] - len[j]), 0, 1);
      weg.x[i] = lerp(px[j], px[j + 1], k);
      weg.y[i] = lerp(py[j], py[j + 1], k);
      weg.c[i] = lerp(pc[j], pc[j + 1], k);
    }
    // Wo die Treppe am weitesten aussen ist (m entlang des Wegs).
    let aussen = 0;
    for (let i = 1; i <= WEG_N; i += 1) if (weg.x[i] > weg.x[aussen]) aussen = i;
    weg.kehre = XF + (aussen / WEG_N) * (WEG_BIS - XF);
  }
  // Wo einer steht, der s Meter weit weg ist (Betrag): x, y in Metern, c wie
  // gross.
  const wo = { x: 0, y: 0, c: 1 };
  function platz(s) {
    if (s <= XF) { wo.x = s; wo.y = 0; wo.c = 1; return wo; }
    const u = clamp((s - XF) / (WEG_BIS - XF), 0, 1) * WEG_N;
    const i = Math.min(WEG_N - 1, Math.floor(u)), k = u - i;
    wo.x = lerp(weg.x[i], weg.x[i + 1], k);
    wo.y = lerp(weg.y[i], weg.y[i + 1], k);
    wo.c = lerp(weg.c[i], weg.c[i + 1], k);
    return wo;
  }

  // ---------------------------------------------------------------------------
  // Pinsel, Raster, Papier – womit die Blätter gemalt werden
  // ---------------------------------------------------------------------------
  function leinwand(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }
  function wuerfelBild(saat) { return kern.wuerfel(saat * 7919 + 17); }
  function eck(q, p, farbe) {
    q.beginPath();
    q.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) q.lineTo(p[i], p[i + 1]);
    q.closePath();
    if (farbe) { q.fillStyle = farbe; q.fill(); }
  }
  // Ein Pinselstrich durch die Punkte p (x, y, …): viele Borsten nebeneinander,
  // die verschieden früh trocken laufen.
  function pinsel(q, p, breite, farbe, r, borsten = 16, trocken = 0.35) {
    q.save();
    q.strokeStyle = farbe;
    q.lineCap = "round";
    const n = p.length / 2;
    for (let b = 0; b < borsten; b += 1) {
      const o = ((b + 0.5) / borsten - 0.5) * breite;
      const von = r() * r() * trocken * 0.6, bis = 1 - r() * r() * trocken;
      q.globalAlpha = 0.55 + r() * 0.45;
      q.lineWidth = (breite / borsten) * (1.1 + r() * 1.1);
      q.beginPath();
      let an = false;
      const M = 26;
      const wob = r() * 9, dw = (r() - 0.5) * breite * 0.08;
      for (let i = 0; i <= M; i += 1) {
        const u = lerp(von, bis, i / M) * (n - 1);
        const j = Math.min(n - 2, Math.floor(u)), k = u - j;
        const x0 = p[j * 2], y0 = p[j * 2 + 1], x1 = p[j * 2 + 2], y1 = p[j * 2 + 3];
        // Weich durch die Ecken (Catmull–Rom).
        const xa = j ? p[j * 2 - 2] : x0, ya = j ? p[j * 2 - 1] : y0;
        const xb = j < n - 2 ? p[j * 2 + 4] : x1, yb = j < n - 2 ? p[j * 2 + 5] : y1;
        const cr = (a, c, d, e) => 0.5 * (2 * c + (d - a) * k + (2 * a - 5 * c + 4 * d - e) * k * k + (3 * c - a - 3 * d + e) * k * k * k);
        const dr = (a, c, d, e) => 0.5 * ((d - a) + 2 * (2 * a - 5 * c + 4 * d - e) * k + 3 * (3 * c - a - 3 * d + e) * k * k);
        const x = cr(xa, x0, x1, xb), y = cr(ya, y0, y1, yb);
        const tx = dr(xa, x0, x1, xb), ty = dr(ya, y0, y1, yb);
        const l = Math.hypot(tx, ty) || 1;
        const oo = o + Math.sin(i * 0.7 + wob) * dw;
        const X = x - (ty / l) * oo, Y = y + (tx / l) * oo;
        if (an) q.lineTo(X, Y); else { q.moveTo(X, Y); an = true; }
      }
      q.stroke();
    }
    q.restore();
  }
  // Rasterpunkte wie im Druck: in einem Kreis oder Rechteck, gross(x, y) 0…1.
  function raster(q, x0, y0, x1, y1, schritt, farbe, gross) {
    q.fillStyle = farbe;
    q.beginPath();
    let z = 0;
    for (let y = y0; y <= y1; y += schritt * 0.87) {
      for (let x = x0 + (z % 2) * schritt * 0.5; x <= x1; x += schritt) {
        const r = gross(x, y) * schritt * 0.62;
        if (r > schritt * 0.05) { q.moveTo(x + r, y); q.arc(x, y, r, 0, TAU); }
      }
      z += 1;
    }
    q.fill();
  }
  let kornBild = null;
  function korn() {
    if (kornBild) return kornBild;
    const n = 256, c = leinwand(n, n), q = c.getContext("2d");
    const bild = q.createImageData(n, n), r = wuerfelBild(3);
    for (let i = 0; i < n * n; i += 1) {
      const v = r();
      const hell = v > 0.5;
      bild.data[i * 4] = bild.data[i * 4 + 1] = bild.data[i * 4 + 2] = hell ? 255 : 0;
      bild.data[i * 4 + 3] = Math.pow(Math.abs(v - 0.5) * 2, 4) * 15;
    }
    q.putImageData(bild, 0, 0);
    q.globalAlpha = 0.06;
    q.lineWidth = 0.7;
    for (let i = 0; i < 90; i += 1) {
      q.strokeStyle = r() < 0.5 ? "#fff" : "#000";
      q.beginPath();
      const x = r() * n, y = r() * n, a = r() * TAU, l = 6 + r() * 16;
      q.moveTo(x, y);
      q.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + r() * 5, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
      q.stroke();
    }
    kornBild = c;
    return c;
  }
