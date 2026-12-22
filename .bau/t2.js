
  const kern = kernBauen();
  const K = kern.K;
  const pilot = pilotBauen(kern);
  const { klemm: clamp, lerp } = kern;
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const FASSUNG = "a1";
  const ENDE_MS = 1150;           // so lange sieht man den Schluss, bevor die Tafel kommt
  const TOT_PX = 9;               // so weit (CSS-Pixel) ziehen ist noch nichts: loslassen bricht ab
  const ZUG_VOLL = 66;            // hier ist die Armbrust ganz gespannt
  const TASTE_V0 = 0.7, TASTE_V1 = 3.4;   // so schnell drehen die Pfeiltasten (rad/s), am Anfang und gehalten
  const TASTE_SPANN = 0.26;       // so lange (s) spannt die Leertaste bis voll
  // Die Ansagen: Was neu kommt, steht kurz oben – einmal je Runde.
  const ANSAGEN = {
    paar: "Zwei auf einer Linie: 1 + 2 Punkte",
    werfer: "Hedwig wirft mit",
    korb: "Ein ganzer Korb!",
    gold: "Der goldene Apfel: +5 – er darf fallen",
    stein: "Steine: Daran prallt der Bolzen ab",
    fass: "Das Fass rollt",
    wind: "Wind! Schau auf die Fahnen",
    topf: "Pechtöpfe – nicht treffen!",
    schild: "Das Wirtshausschild fängt Bolzen",
    fenster: "Und jetzt aus den Lauben",
  };
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.apfelschuss", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null,                // der Lauf des Kerns
    demo: null,             // vor dem Start: ein Lauf, der sich selbst vorführt
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der die Runde endete
    dauer: 0,               // die Spielzeit (ms), zu der sie endete
    zeit: 0,                // die Bildzeit (s) – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    lupe: 0,                // so lange (s) läuft die Zeit noch langsamer (nach Mehrfachtreffern)
    hand: { q: 1023, st: 0, zieht: false },   // wohin die Armbrust zeigt, wie weit sie gespannt ist
    los: null,              // losgelassen – für den nächsten Schritt: { q, st }
    schauC: 0,              // beim Zuschauen: der Schuss in diesen drei Schritten
    probe: 0,               // was die Aufzeichnung in diesen drei Schritten bekommt (c)
    ort: { a: 90, b: 0, c: 0 },
    blick: 1,               // wohin Tell schaut: -1 links … 1 rechts
    sehne: 0,               // wie weit die Sehne im Bild gespannt ist
    rueck: 0,               // der Rückstoss
    szene: null,            // welches Plakat liegt: { art, akt, n }
    wechsel: null,          // ein Plakat verdrängt das andere: { zu, t0, x, y, dauer }
    w: Math.PI / 2,         // die Armbrust im Bild (rad, mit dem Zittern)
    bolzenDa: 1,            // wie weit der nächste Bolzen schon liegt
    laube: 0, knecht: 0,    // wie weit die Werfer in den Lauben und der Knecht da sind
    windBild: 0, windWeg: 0, wolkenWeg: 0,
    stecken: [],            // Bolzen, die im Schild oder im Stamm stecken
    fleck: null,            // der Apfel, der gefallen ist
    letzter: null,          // der letzte Schuss (für das Bild, bis das neue Plakat liegt)
    schreck: 0, sprung: 0,  // Walter erschrickt, Walter springt zur Seite (seit wann)
    apfelFall: null,        // Walters Apfel, wenn er herunterrollt
    stoss: 0,
    ansage: null,
    angesagt: new Set(),
    wort: null,             // das grosse Wort am Himmel: { text, t0, bis }
    jubel: 0,               // wie sehr das Volk jubelt (0 … 1)
    raunen: 0,
    neuling: true,
    beruehrung: false,
    autopilot: null,
    autopilotArt: {},
  };

  let shell = null;
  let feld = null;
  let canvas = null;
  let g = null;
  let frame = null;
  let last = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;
  let erstesMal = true;
  let zeiger = null;          // der Finger: { id, x0, y0, x, y }
  const tasten = { links: false, rechts: false, seit: 0, spannt: null, w: Math.PI / 2, zuletzt: -9 };

  function clearStep() {
    if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; }
  }
  function stopLoop() {
    if (frame) { window.cancelAnimationFrame(frame); frame = null; }
  }

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map();
  function ton(id, o = {}, pause = 50) {
    if (state.demo) return;
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(`apfelschuss.${id}`, o);
  }
  let klVolk = null, klWind = null, klHerz = null;
  function kulisseAn() {
    kulisseAus();
    klVolk = klang()?.kulisse?.("apfelschuss.volk", { laut: 0 }) || null;
    klWind = klang()?.kulisse?.("apfelschuss.wind", { laut: 0 }) || null;
    klHerz = klang()?.kulisse?.("apfelschuss.herz", { laut: 0 }) || null;
  }
  function kulisseAus() {
    klVolk?.stop(); klWind?.stop(); klHerz?.stop();
    klVolk = null; klWind = null; klHerz = null;
  }
  function klangTakt() {
    if (!klVolk && !klWind && !klHerz) return;
    const S = state.S;
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    const still = S.schuss && S.schuss.phase !== "jubel";
    // Das Volk: raunt, wenn ein Apfel tief fällt, jubelt nach Mehrfachtreffern, schweigt beim Schuss.
    klVolk?.laut?.(state.phase === "ende" ? 0 : still ? 0.02 : 0.16 + 0.55 * state.jubel + 0.3 * state.raunen);
    klVolk?.setze?.(clamp(0.35 + 0.6 * state.jubel + 0.3 * state.raunen, 0, 1));
    const w = Math.abs(S.wind);
    klWind?.laut?.(laeuft && w > 0.1 ? clamp(0.12 + w * 0.16, 0, 0.55) : 0);
    klWind?.setze?.(clamp(0.25 + w * 0.2, 0, 1));
    const t = still && S.schuss.phase === "zielen" ? (S.tick - S.schuss.seit) * kern.DT : 0;
    klHerz?.laut?.(laeuft && still ? 0.9 : 0);
    klHerz?.setze?.(clamp(0.3 + t * 0.08, 0, 1));
  }

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  // Zwei Ansichten desselben Platzes, beide in CSS-Bildpunkten: der Markt
  // (Tell in der Mitte, das Feld K.XM links und rechts, K.YM hoch) und der
  // Platz beim Schuss (Tell links, Walter rechts, näher heran). mc: Bildpunkte
  // je Meter; ox, oy: wo (0, 0) liegt; L, R, T, B: was zu sehen ist (m).
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, sicher: 0, pw: 0, ph: 0, hoch: false, markt: null, schuss: new Map() };

  function buildPlatz() {
    const platz = shell.el("div", "aps-platz");
    feld = shell.el("div", "aps-feld");
    canvas = document.createElement("canvas");
    canvas.className = "aps-canvas";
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

  function ansicht(mc, ox, oy) {
    return { mc, ox, oy, L: -ox / mc, R: (view.cssW - ox) / mc, T: oy / mc, B: -(view.cssH - oy) / mc, frei: view.frei / mc, hoch: view.hoch };
  }

  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth);
    const cssH = Math.max(80, feld.clientHeight);
    let dpr = shellApi.bildpunkte(cssW, cssH, 2);
    // Mehr als gut drei Millionen Bildpunkte bringt niemandem etwas.
    dpr = Math.round(Math.max(1, Math.min(dpr, Math.sqrt(3.4e6 / (cssW * cssH)))) * 100) / 100;
    const frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    const sicher = Math.min(48, sicherUnten());
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei && sicher === view.sicher) return;
    Object.assign(view, { cssW, cssH, dpr, frei, sicher, pw: Math.round(cssW * dpr), ph: Math.round(cssH * dpr) });
    view.hoch = cssH - frei > cssW * 1.12;
    let mc, oy;
    if (view.hoch) {
      // Hochkant trägt die Breite das Feld; unter Tell bleibt der Platz für den Finger.
      mc = Math.min(cssW / 10.3, (cssH - frei - sicher) / 16.2);
      oy = Math.min(Math.max(frei + 12.6 * mc, cssH * 0.655), cssH - sicher - 3 * mc);
    } else {
      mc = Math.min((cssH - frei - sicher) / 13.7, cssW / 11);
      oy = cssH - sicher - 1.75 * mc;
    }
    view.markt = ansicht(mc, cssW / 2, oy);
    view.schuss.clear();
    canvas.width = view.pw;
    canvas.height = view.ph;
    plakateLeeren();
    bilderLeeren();
  }

  // Die Ansicht beim n-ten Schuss: so nahe heran, dass Tell und Walter ins Bild passen.
  function ansichtSchuss(n) {
    if (!view.schuss.has(n)) {
      const D = Math.min(8.1, 6.5 + 0.45 * n);
      const { cssW, cssH, frei, sicher } = view;
      const mc = view.hoch ? cssW / (D + 3.3) : Math.min(cssW / (D + 4.4), (cssH - frei - sicher) / 8.4);
      const oy = view.hoch ? Math.min(view.markt.oy, cssH - sicher - 3 * mc) : cssH - sicher - 1.35 * mc;
      view.schuss.set(n, ansicht(mc, cssW / 2 - (D * 0.5 + (view.hoch ? -0.05 : 0.1)) * mc, oy));
    }
    return view.schuss.get(n);
  }
  const ansichtVon = (sz) => (sz.art === "schuss" ? ansichtSchuss(sz.n) : view.markt);

  // Die Ansicht, in der gerade gezeichnet wird, und ihre Umrechnung in Bildpunkte.
  let V = null;
  const X = (x) => (V.ox + x * V.mc) * view.dpr;
  const Y = (y) => (V.oy - y * V.mc) * view.dpr;
  const M = (m) => m * V.mc * view.dpr;

  function leinwand(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  }

  // ---------------------------------------------------------------------------
  // Farben: jedes Plakat hat seine eigenen paar Druckfarben
  // ---------------------------------------------------------------------------
  const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const misch = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const css = (c, al = 1) => (al >= 1 ? `rgb(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])})` : `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${al})`);
  const CREME = "#fdf0d0";
  const TINTE = "#14203a";
  const ROT = "#e2261c", ROT_S = "#a5121b", ROT_L = "#ff6a4a";
  const GOLD = "#ffc62e", GOLD_S = "#c07f12";

  // Die Plakate. himmel, band: der Himmel und sein heller Streifen am Fuss;
  // strahl: die Sonnenstrahlen; berg L/M/S/D: Licht, Halbton, Schatten, tiefer
  // Schatten; schnee L/S; wald; stadt L/S, dach L/S; bau L/S: die Häuser
  // vorne am Rand; boden, licht, schatten, fuge; volk: die Menge vorne, mitte:
  // hinten; fig: wie die Figuren eingefärbt sind (Farbe, Anteil im Licht, im
  // Schatten); fenster: brennendes Licht.
  const PLAKATE = [
    { // Gold: der Nachmittag, mit dem alles beginnt.
      wort: "ALTDORF", himmel: "#f3b13c", band: "#f8cf73", strahl: "#f7c258", sonne: "#fff0bd", sx: -2.6, sy: 8.6, sr: 1.35,
      fernL: "#f3c98a", fernS: "#8fa6a0", bergL: "#fbe3b4", bergM: "#d9a877", bergS: "#2f6d84", bergD: "#1d4a66", schneeL: "#fff8e6", schneeS: "#8fc0cc",
      dunst: "#fbdc98", wald: "#1f5560", wald2: "#16414f", stadtL: "#fbe6b8", stadtS: "#c39267", dachL: "#4f7f86", dachS: "#24505f", bauL: "#2b5966", bauS: "#17374a", holz: "#0f2839",
      boden: "#e2b671", licht: "#f3d08c", schatten: "#b98550", fuge: "#a87443", volk: "#13283c", mitteL: "#7a5b52", mitteS: "#3b3f52", fenster: null, fensterAus: "#2c4c5c",
      fig: "#f3b13c", figL: 0.05, figS: 0.3, wetter: null,
    },
    { // Abend: Alpenglühen, die Fackeln brennen.
      wort: "ABEND", himmel: "#2b5f86", band: "#e9a48c", strahl: null, sonne: null, sx: 3.1, sy: 10.2, sr: 0,
      fernL: "#c98f97", fernS: "#4d6a92", bergL: "#ffc3a2", bergM: "#c98291", bergS: "#2f4a78", bergD: "#1d3059", schneeL: "#ffe3cb", schneeS: "#7d9cc4",
      dunst: "#d9a0a4", wald: "#1b335a", wald2: "#142749", stadtL: "#c99a90", stadtS: "#4c4f78", dachL: "#3b4d7a", dachS: "#223258", bauL: "#22325a", bauS: "#141f42", holz: "#0d1631",
      boden: "#6d6690", licht: "#d99a6c", schatten: "#3f4270", fuge: "#4c4c7c", volk: "#0e1734", mitteL: "#56507c", mitteS: "#262c56", fenster: "#ffd36a", fensterAus: "#1a2850",
      fig: "#3b4a80", figL: 0.12, figS: 0.45, wetter: null, sterne: 26, fackeln: true,
    },
    { // Mondnacht.
      wort: "NACHT", himmel: "#10204a", band: "#28508a", strahl: null, sonne: "#fdf3cf", sx: -1.9, sy: 8.9, sr: 2.1, mond: true,
      fernL: "#3f69a6", fernS: "#1d3a72", bergL: "#9fc3e6", bergM: "#5f8ac0", bergS: "#1d3870", bergD: "#122650", schneeL: "#e6f2fb", schneeS: "#4f7fb8",
      dunst: "#33609c", wald: "#0f2148", wald2: "#0a1838", stadtL: "#6c8fc2", stadtS: "#22376c", dachL: "#2c4b86", dachS: "#152a58", bauL: "#142752", bauS: "#0b1737", holz: "#060f27",
      boden: "#2c4a80", licht: "#7ea4cf", schatten: "#182c5a", fuge: "#1d3466", volk: "#060d24", mitteL: "#2d4378", mitteS: "#101e45", fenster: "#ffd563", fensterAus: "#10204a",
      fig: "#24407c", figL: 0.22, figS: 0.55, wetter: null, sterne: 90, fackeln: true,
    },
    { // Föhnsturm: gelber Himmel unter einer violetten Wolkenwand.
      wort: "FÖHN", himmel: "#d8a62c", band: "#f4dc83", strahl: "#e3b746", sonne: null, sx: 0, sy: 5, sr: 0,
      fernL: "#9a8fb0", fernS: "#5d5488", bergL: "#e8d5c8", bergM: "#a487a6", bergS: "#54407c", bergD: "#36285a", schneeL: "#fdf4e2", schneeS: "#8d7db4",
      dunst: "#f0d68a", wald: "#33305e", wald2: "#25234a", stadtL: "#e9cf95", stadtS: "#6e5a80", dachL: "#574a80", dachS: "#372f5e", bauL: "#392f5c", bauS: "#221b40", holz: "#17122e",
      boden: "#b99a62", licht: "#ead08a", schatten: "#6f5a72", fuge: "#83695f", volk: "#1a1433", mitteL: "#6a547a", mitteS: "#35294f", fenster: "#ffe07a", fensterAus: "#2a2248",
      fig: "#6a4f7c", figL: 0.12, figS: 0.35, wetter: "laub", wolken: ["#a693c4", "#7d6aa8", "#584787", "#3f3168"],
    },
    { // Schnee.
      wort: "SCHNEE", himmel: "#a9c6d2", band: "#e2edee", strahl: null, sonne: null, sx: 0, sy: 9, sr: 0,
      fernL: "#dfe9ea", fernS: "#93b2c0", bergL: "#fbfdfb", bergM: "#c3d7de", bergS: "#5b8ba3", bergD: "#3a6680", schneeL: "#ffffff", schneeS: "#a6c5d3",
      dunst: "#eef4f3", wald: "#3b6673", wald2: "#2a4f5d", stadtL: "#e8e2d2", stadtS: "#7d9aa6", dachL: "#fbfdfc", dachS: "#b9ced6", bauL: "#355a6b", bauS: "#21404f", holz: "#162f3c",
      boden: "#e6eef0", licht: "#ffffff", schatten: "#a9c3cf", fuge: "#b8ced7", volk: "#17303f", mitteL: "#5d7c8a", mitteS: "#35525f", fenster: "#ffd266", fensterAus: "#2a4b5b",
      fig: "#7ea3b4", figL: 0.08, figS: 0.35, wetter: "schnee", weiss: true,
    },
    { // Nordlicht.
      wort: "NORDLICHT", himmel: "#0b2b3a", band: "#1b6b66", strahl: null, sonne: null, sx: 0, sy: 9, sr: 0,
      fernL: "#2e8a7c", fernS: "#14504f", bergL: "#a8f0c8", bergM: "#4fb596", bergS: "#175656", bergD: "#0d3a40", schneeL: "#e6fff0", schneeS: "#3f9f90",
      dunst: "#1f756c", wald: "#0b333b", wald2: "#07252d", stadtL: "#6fbfa4", stadtS: "#184f54", dachL: "#d4f5e2", dachS: "#3f8a82", bauL: "#0d3840", bauS: "#07232b", holz: "#04171d",
      boden: "#2c7a74", licht: "#8fe0bd", schatten: "#124449", fuge: "#175257", volk: "#041820", mitteL: "#1f6463", mitteS: "#0b3238", fenster: "#ffe07a", fensterAus: "#0a2c36",
      fig: "#1f7a72", figL: 0.18, figS: 0.5, wetter: "schnee", weiss: true, sterne: 90, polar: ["#2fd39a", "#7df0b8", "#1c9d8f", "#b9ffd9"], fackeln: true,
    },
    { // Morgen: Minze und Aprikose.
      wort: "MORGEN", himmel: "#8fd0c0", band: "#fbe3b0", strahl: "#a5dac9", sonne: "#fff6d6", sx: 2.9, sy: 7.4, sr: 1.5,
      fernL: "#fbd6a6", fernS: "#7db0b6", bergL: "#fff0d2", bergM: "#f0bd94", bergS: "#4a8aa0", bergD: "#2f6880", schneeL: "#ffffff", schneeS: "#a4d2dc",
      dunst: "#fdeac4", wald: "#2f7276", wald2: "#205a60", stadtL: "#fff0cc", stadtS: "#d2a07c", dachL: "#5b9aa0", dachS: "#2f6a78", bauL: "#2f6572", bauS: "#1d4654", holz: "#12323f",
      boden: "#efcf98", licht: "#fff0c4", schatten: "#c49a72", fuge: "#c09a70", volk: "#173747", mitteL: "#8a7568", mitteS: "#476068", fenster: null, fensterAus: "#34606c",
      fig: "#f0bd94", figL: 0.05, figS: 0.25, wetter: null,
    },
  ];
  // Der Schuss: zwei Farben, Tinte und Papier – nur der Apfel bleibt rot. Und
  // der Markt in denselben zwei Farben, für die ersten Augenblicke.
  const ZWEI = {
    wort: "", zwei: true, himmel: "#1a2c50", band: "#2b426e", strahl: "#223760", sonne: CREME, sx: -2.6, sy: 8.6, sr: 1.35,
    fernL: "#4c6390", fernS: "#2b426e", bergL: "#e9ddc0", bergM: "#93a0b4", bergS: "#2b426e", bergD: "#1a2c50", schneeL: CREME, schneeS: "#7c8fae",
    dunst: "#3a5280", wald: "#142242", wald2: "#0f1a35", stadtL: "#d9cfb6", stadtS: "#4c6390", dachL: "#4c6390", dachS: "#22365f", bauL: "#142242", bauS: "#0c1530", holz: "#070e22",
    boden: "#8794ac", licht: "#e2d8bf", schatten: "#4c6390", fuge: "#5f7296", volk: "#070e22", mitteL: "#22365f", mitteS: "#142242", fenster: null, fensterAus: "#0f1a35",
    fig: "#1a2c50", figL: 0, figS: 0, wetter: null,
  };
  const farbenVon = (sz) => (sz.art === "schuss" || sz.akt < 0 ? ZWEI : PLAKATE[sz.akt < PLAKATE.length ? sz.akt : 1 + ((sz.akt - 1) % (PLAKATE.length - 1))]);

  // Die Farben der Figuren in einem Plakat: im Licht und im Schatten. Auf den
  // zweifarbigen Blättern wird jede Farbe zu ihrer Helligkeit.
  let P = PLAKATE[0];
  const gefaerbt = new Map();
  function faerbe(hex, schatten) {
    let m = gefaerbt.get(P);
    if (!m) { m = new Map(); gefaerbt.set(P, m); }
    const schl = schatten ? `${hex}s` : hex;
    let c = m.get(schl);
    if (!c) {
      let f = rgb(hex);
      if (schatten) f = misch(f, [20, 24, 52], 0.34);
      if (P.zwei) {
        const l = (f[0] * 0.3 + f[1] * 0.59 + f[2] * 0.11) / 255;
        f = misch([16, 27, 54], rgb(CREME), clamp(l * 1.25 - 0.1, 0, 1));
      } else f = misch(f, rgb(P.fig), schatten ? P.figS : P.figL);
      c = css(f);
      m.set(schl, c);
    }
    return c;
  }
  const HL = (hex) => faerbe(hex, false);
  const DK = (hex) => faerbe(hex, true);

  // ---------------------------------------------------------------------------
  // Formen (in Metern, y nach oben – die Leinwand ist entsprechend gestellt)
  // ---------------------------------------------------------------------------
  function weg(x, p) {
    x.beginPath();
    x.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]);
    x.closePath();
  }
  function fl(x, farbe, p) { x.fillStyle = farbe; weg(x, p); x.fill(); }
  function rund(x, farbe, cx, cy, r, r2 = r) { x.fillStyle = farbe; x.beginPath(); x.ellipse(cx, cy, r, r2, 0, 0, TAU); x.fill(); }
  function strich(x, farbe, b, p, kappe = "round") {
    x.strokeStyle = farbe; x.lineWidth = b; x.lineCap = kappe; x.lineJoin = "round";
    x.beginPath(); x.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]);
    x.stroke();
  }
  // Eine Linie, die im Zickzack läuft: jede Strecke in n Stücke, dazwischen
  // bis amp quer verschoben – so sieht Fels aus, mit der Schere geschnitten.
  function zacken(p, n, amp, r) {
    const raus = [p[0], p[1]];
    for (let i = 0; i + 3 < p.length; i += 2) {
      const ax = p[i], ay = p[i + 1], bx = p[i + 2], by = p[i + 3];
      const l = Math.hypot(bx - ax, by - ay) || 1, nx = -(by - ay) / l, ny = (bx - ax) / l;
      for (let j = 1; j <= n; j += 1) {
        const u = j / n + (j < n ? (r() - 0.5) * 0.5 / n : 0), q = j < n ? (r() - 0.5) * 2 * amp * Math.min(1, l) : 0;
        raus.push(ax + (bx - ax) * u + nx * q, ay + (by - ay) * u + ny * q);
      }
    }
    return raus;
  }
  const umgekehrt = (p) => { const raus = []; for (let i = p.length - 2; i >= 0; i -= 2) raus.push(p[i], p[i + 1]); return raus; };

  // Ein Buchstabe als dicke Striche in einem Kasten der Höhe 1: grosse,
  // gerade Plakatschrift. Jede Form: [Breite, Züge …].
  const SCHRIFT = {
    A: [0.8, [0, 0, 0.29, 1, 0.51, 1, 0.8, 0], [0.12, 0.32, 0.68, 0.32]], B: [0.6, [0, 0, 0, 1, 0.38, 1, 0.54, 0.86, 0.54, 0.68, 0.38, 0.54, 0, 0.54], [0.38, 0.54, 0.6, 0.38, 0.6, 0.16, 0.42, 0, 0, 0]],
    C: [0.68, [0.68, 0.86, 0.5, 1, 0.2, 1, 0, 0.8, 0, 0.2, 0.2, 0, 0.5, 0, 0.68, 0.14]], D: [0.68, [0, 0.5, 0, 1, 0.42, 1, 0.68, 0.76, 0.68, 0.24, 0.42, 0, 0, 0, 0, 0.5]],
    E: [0.52, [0.52, 1, 0, 1, 0, 0, 0.52, 0], [0, 0.52, 0.42, 0.52]], F: [0.5, [0.5, 1, 0, 1, 0, 0], [0, 0.52, 0.42, 0.52]],
    G: [0.7, [0.68, 0.86, 0.5, 1, 0.2, 1, 0, 0.8, 0, 0.2, 0.2, 0, 0.5, 0, 0.7, 0.18, 0.7, 0.46, 0.4, 0.46]], H: [0.66, [0, 0, 0, 1], [0.66, 0, 0.66, 1], [0, 0.52, 0.66, 0.52]],
    I: [0.02, [0.01, 0, 0.01, 1]], L: [0.48, [0, 1, 0, 0, 0.48, 0]], M: [0.86, [0, 0, 0, 1, 0.43, 0.34, 0.86, 1, 0.86, 0]], N: [0.68, [0, 0, 0, 1, 0.68, 0, 0.68, 1]],
    O: [0.76, [0, 0.5, 0, 0.78, 0.22, 1, 0.54, 1, 0.76, 0.78, 0.76, 0.22, 0.54, 0, 0.22, 0, 0, 0.22, 0, 0.5]], R: [0.62, [0, 0, 0, 1, 0.4, 1, 0.6, 0.84, 0.6, 0.62, 0.4, 0.46, 0, 0.46], [0.34, 0.46, 0.62, 0]],
    S: [0.6, [0.58, 0.86, 0.42, 1, 0.16, 1, 0, 0.86, 0, 0.68, 0.14, 0.55, 0.46, 0.46, 0.6, 0.32, 0.6, 0.14, 0.44, 0, 0.16, 0, 0, 0.14]], T: [0.64, [0, 1, 0.64, 1], [0.32, 1, 0.32, 0]],
  };
  SCHRIFT["Ö"] = [...SCHRIFT.O, [0.24, 1.22, 0.25, 1.22], [0.51, 1.22, 0.52, 1.22]];
  const LUECKE = 0.4;
  // L und T rücken zusammen, sonst klafft dazwischen ein Loch.
  const nach = (t, i) => SCHRIFT[t[i]][0] + LUECKE - (t[i] === "L" && t[i + 1] === "T" ? 0.2 : 0);
  const wortBreite = (t) => [...t].reduce((b, _, i) => b + nach(t, i), -LUECKE);

  // ---------------------------------------------------------------------------
  // Das Plakat: der Markt
  // ---------------------------------------------------------------------------
  // Jede Funktion mit * malt ein Stück und gibt dann ab (yield) – so verteilt
  // malTakt ein ganzes Blatt auf viele Bilder, ohne dass eines davon stockt.
  function* himmelMalen(x, A, r) {
    const h = A.T + 1;
    x.fillStyle = P.himmel;
    x.fillRect(A.L - 1, A.B - 1, A.R - A.L + 2, A.T - A.B + 2);
    yield;
    if (P.strahl) {
      const n = 13;
      for (let i = 0; i < n; i += 1) {
        if (i % 4 === 3) yield;
        x.fillStyle = P.strahl;
        const w = 0.12 + (i / n) * TAU, b = TAU / n / 2;
        x.beginPath(); x.moveTo(P.sx, P.sy);
        x.lineTo(P.sx + Math.cos(w) * 34, P.sy + Math.sin(w) * 34); x.lineTo(P.sx + Math.cos(w + b) * 34, P.sy + Math.sin(w + b) * 34);
        x.closePath(); x.fill();
      }
      yield;
    }
    if (P.sterne) {
      for (let i = 0; i < P.sterne * (A.hoch ? 1 : 1.8); i += 1) {
        const sx = lerp(A.L, A.R, r()), sy = lerp(5, h, Math.sqrt(r())), s = 0.025 + r() * r() * 0.07;
        x.fillStyle = i % 5 ? CREME : "#ffe08a";
        if (s > 0.06) fl(x, x.fillStyle, [sx - s * 2.2, sy, sx - s * 0.4, sy + s * 0.4, sx, sy + s * 2.2, sx + s * 0.4, sy + s * 0.4, sx + s * 2.2, sy, sx + s * 0.4, sy - s * 0.4, sx, sy - s * 2.2, sx - s * 0.4, sy - s * 0.4]);
        else { x.beginPath(); x.arc(sx, sy, s, 0, TAU); x.fill(); }
      }
      yield;
    }
    if (P.polar) {
      // Vorhänge aus Licht: senkrechte Bahnen mit gewelltem Saum.
      P.polar.forEach((c, i) => {
        const y0 = 6.2 + i * 1.25, oben = [], unten = [];
        for (let u = 0; u <= 28; u += 1) {
          const px = lerp(A.L - 1, A.R + 1, u / 28), w = Math.sin(px * 0.55 + i * 1.9) * 0.9 + Math.sin(px * 1.3 + i) * 0.35;
          unten.push(px, y0 + w); oben.push(px, y0 + w + 1.5 + 1.3 * Math.abs(Math.sin(px * 0.9 + i * 2.2)) + (u % 2) * 0.35);
        }
        x.globalAlpha = i === 3 ? 0.55 : 0.7;
        fl(x, c, [...unten, ...umgekehrt(oben)]);
        x.globalAlpha = 1;
      });
      yield;
    }
    if (P.sonne) {
      if (!P.mond) { rund(x, P.band, P.sx, P.sy, P.sr * 1.28); rund(x, P.sonne, P.sx, P.sy, P.sr); }
      else {
        rund(x, css(misch(rgb(P.himmel), rgb(P.sonne), 0.16)), P.sx, P.sy, P.sr * 1.5);
        rund(x, css(misch(rgb(P.himmel), rgb(P.sonne), 0.32)), P.sx, P.sy, P.sr * 1.22);
        rund(x, P.sonne, P.sx, P.sy, P.sr);
        const f = css(misch(rgb(P.sonne), rgb(P.himmel), 0.16));
        rund(x, f, P.sx - 0.6, P.sy + 0.5, 0.42, 0.36); rund(x, f, P.sx + 0.55, P.sy + 0.85, 0.24); rund(x, f, P.sx + 0.2, P.sy - 0.55, 0.52, 0.4); rund(x, f, P.sx - 0.95, P.sy - 0.6, 0.22);
      }
      yield;
    }
    // Der helle Streifen am Fuss des Himmels.
    const b = [A.L - 1, 2];
    for (let u = 0; u <= 16; u += 1) b.push(lerp(A.L - 1, A.R + 1, u / 16), 5.6 + Math.sin(u * 1.7) * 0.25 + (u % 2) * 0.18);
    b.push(A.R + 1, 2);
    fl(x, P.band, b);
    if (P.wolken) {
      // Die Föhnmauer: eine Wand aus runden Wolken über den Gipfeln.
      P.wolken.forEach((c, i) => {
        const y0 = lerp(9.9, A.T - A.frei * 0.6, i / P.wolken.length);
        x.fillStyle = c;
        x.beginPath(); x.moveTo(A.L - 1, A.T + 2); x.lineTo(A.L - 1, y0);
        let px = A.L - 1;
        while (px < A.R + 1) { const w = 1.1 + r() * 1.7; x.ellipse(px + w / 2, y0 + 0.25 * r(), w / 2, 0.45 + r() * 0.4, 0, Math.PI, 0, false); px += w; }
        x.lineTo(A.R + 1, A.T + 2); x.closePath(); x.fill();
      });
      yield;
    }
  }

  // Ein Berg aus zwei Flächen, Licht und Schatten, getrennt vom Grat; darauf
  // Schnee mit gezacktem Saum und Rinnen, die vom Grat hinunterlaufen.
  function* bergMalen(x, r, o) {
    const { links, rechts, grat, sx, sy, fy } = o;
    const zl = zacken(links, 3, 0.16, r), zr = zacken(rechts, 3, 0.16, r), zg = zacken(grat, 2, 0.14, r);
    fl(x, o.L, [...zl, ...zg]);
    fl(x, o.S, [...zr, ...umgekehrt(zg)]);
    x.save();
    weg(x, [...zl, ...zr]);
    x.clip();
    yield;
    // Schnee: von oben bis zur Schneegrenze.
    if (o.schnee) {
      const saum = (xa, xb, y0) => {
        const p = []; const n = Math.max(4, Math.round(Math.abs(xb - xa) / 0.34));
        for (let i = 0; i <= n; i += 1) p.push(lerp(xa, xb, i / n), y0 + (i % 2 ? -1 : 0.25) * (0.35 + r() * 0.75));
        return p;
      };
      const gx = (y) => { for (let i = 0; i + 3 < zg.length; i += 2) if (y <= zg[i + 1] && y >= zg[i + 3]) return lerp(zg[i], zg[i + 2], (zg[i + 1] - y) / (zg[i + 1] - zg[i + 3] || 1)); return sx; };
      const oben = []; for (let i = 0; i < zg.length && zg[i + 1] > o.schnee; i += 2) oben.push(zg[i], zg[i + 1]);
      fl(x, o.schneeL, [sx - 9, o.schnee + 0.4, ...saum(sx - 9, gx(o.schnee), o.schnee), ...umgekehrt(oben), sx - 9, sy + 3]);
      fl(x, o.schneeS, [...saum(sx + 9, gx(o.schnee), o.schnee + 0.35), ...umgekehrt(oben), sx + 9, sy + 3]);
      yield;
    }
    // Die Rinnen: auf der Lichtseite Halbton, auf der Schattenseite tiefer.
    const rinne = (px, py, lang, breit, richt, farbe, al) => {
      const p = [px, py]; let cx = px, cy = py; const n = 4 + Math.floor(r() * 3);
      for (let i = 1; i <= n; i += 1) { cx += (lang / n) * richt * (0.4 + r() * 0.9); cy -= lang / n; p.push(cx + (i % 2 ? 0.1 : -0.12), cy); }
      p.push(cx + breit * (0.6 + r() * 0.6), cy + lang * 0.06);
      p.push(lerp(px, cx, 0.55) + breit * 0.75, lerp(py, cy, 0.5));
      x.globalAlpha = al; fl(x, farbe, p); x.globalAlpha = 1;
    };
    for (let i = 0; i < zl.length - 2; i += 2) {
      const u = i / zl.length;
      if (r() < 0.62) rinne(zl[i] + 0.05, zl[i + 1], (zl[i + 1] - fy) * (0.35 + r() * 0.4), 0.35 + 0.55 * r() + u * 0.2, 0.42, o.M, 0.92);
    }
    yield;
    for (let i = 2; i < zg.length - 2; i += 2) {
      if (r() < 0.8) rinne(zg[i], zg[i + 1], (zg[i + 1] - fy) * (0.3 + r() * 0.3), 0.3 + r() * 0.5, -0.55, o.M, 0.92);
      if (r() < 0.75) rinne(zg[i] + 0.1, zg[i + 1], (zg[i + 1] - fy) * (0.3 + r() * 0.35), 0.4 + r() * 0.6, 0.75, o.D, 0.9);
    }
    yield;
    for (let i = 0; i < zr.length - 2; i += 2) if (r() < 0.55) rinne(zr[i] - 0.5, zr[i + 1] - 0.1, (zr[i + 1] - fy) * (0.3 + r() * 0.4), 0.3 + r() * 0.5, 0.35, r() < 0.4 ? o.schneeS || o.M : o.D, 0.85);
    x.restore();
    yield;
  }

  function tannen(x, r, farbe, x0, x1, y0, h, weit) {
    x.fillStyle = farbe;
    x.beginPath(); x.moveTo(x0, y0 - 3);
    for (let px = x0; px < x1; px += weit) {
      const hh = h * (0.6 + r() * 0.6), yy = y0 + Math.sin(px * 0.5) * 0.25, b = weit * 0.62;
      x.lineTo(px - b * 0.2, yy); x.lineTo(px + b * 0.45, yy + hh * 0.5); x.lineTo(px + b * 0.3, yy + hh * 0.5); x.lineTo(px + b * 0.8, yy + hh);
      x.lineTo(px + b * 1.3, yy + hh * 0.5); x.lineTo(px + b * 1.15, yy + hh * 0.5); x.lineTo(px + b * 1.8, yy);
    }
    x.lineTo(x1, y0 - 3); x.closePath(); x.fill();
  }

  function fensterMalen(x, r, fx, fy, b, h, licht = 0.6, laden = null) {
    if (laden) { x.fillStyle = laden; x.fillRect(fx - b * 0.95, fy, b * 0.4, h); x.fillRect(fx + b * 0.55, fy, b * 0.4, h); }
    x.fillStyle = P.fenster && r() < licht ? P.fenster : P.fensterAus;
    x.fillRect(fx - b / 2, fy, b, h);
    x.fillStyle = P.holz;
    x.fillRect(fx - 0.02 * b / 0.3, fy, 0.04 * b / 0.3, h); x.fillRect(fx - b / 2, fy + h * 0.55, b, 0.04 * b / 0.3);
  }

  // Ein Haus der hinteren Reihe: Giebel im Licht, Seite im Schatten.
  function haus(x, r, hx, b, h, dh, o = {}) {
    const y0 = 0.7, s = o.seite ?? b * 0.4;
    fl(x, P.stadtL, [hx, y0, hx, h, hx + b / 2, h + dh, hx + b, h, hx + b, y0]);
    fl(x, P.stadtS, [hx + b, y0, hx + b, h, hx + b + s, h, hx + b + s, y0]);
    if (o.riegel) {
      const f = P.stadtS;
      strich(x, f, 0.07, [hx, h, hx + b, h], "butt"); strich(x, f, 0.07, [hx, h * 0.55, hx + b, h * 0.55], "butt");
      strich(x, f, 0.06, [hx + b * 0.33, y0, hx + b * 0.33, h], "butt"); strich(x, f, 0.06, [hx + b * 0.67, y0, hx + b * 0.67, h], "butt");
      strich(x, f, 0.06, [hx, h * 0.55, hx + b * 0.33, h], "butt"); strich(x, f, 0.06, [hx + b, h * 0.55, hx + b * 0.67, h], "butt"); strich(x, f, 0.06, [hx + b / 2, h, hx + b / 2, h + dh], "butt");
    }
    const n = Math.max(1, Math.round(b / 0.75));
    for (let y = y0 + 0.35; y < h - 0.35; y += 0.85) for (let i = 0; i < n; i += 1) fensterMalen(x, r, hx + b * (i + 0.5) / n, y, 0.24, 0.36, 0.55);
    // Das Dach steht vor und wirft einen Schatten.
    fl(x, P.dachS, [hx - 0.18, h - 0.14, hx + b / 2, h + dh + 0.02, hx + b + 0.18, h - 0.14, hx + b + 0.02, h - 0.14, hx + b / 2, h + dh - 0.2, hx - 0.02, h - 0.14]);
    fl(x, P.dachL, [hx + b / 2, h + dh + 0.02, hx + b / 2 + s, h + dh + 0.02, hx + b + s + 0.14, h - 0.14, hx + b + 0.18, h - 0.14]);
    if (o.kamin) { x.fillStyle = P.stadtS; x.fillRect(hx + b * 0.8, h + dh * 0.55, 0.22, 0.7); }
  }

  // Die Kirche St. Martin: ein Turm mit langem, spitzem Helm.
  function kirche(x, kx, s) {
    const f = (p) => p.map((v, i) => (i % 2 ? 0.7 + v * s : kx + v * s));
    fl(x, P.stadtL, f([0.3, 0, 0.3, 2.1, 2.5, 2.1, 2.5, 0])); fl(x, P.dachL, f([0.3, 2.1, 0.8, 3.0, 2.4, 3.0, 2.7, 2.1]));
    fl(x, P.stadtL, f([-0.45, 0, -0.45, 4.1, 0.08, 4.1, 0.08, 0])); fl(x, P.stadtS, f([0.08, 0, 0.08, 4.1, 0.45, 4.1, 0.45, 0]));
    fl(x, P.dachS, f([-0.56, 4.1, 0.56, 4.1, 0.5, 4.28, -0.5, 4.28]));
    fl(x, P.dachL, f([-0.5, 4.28, 0, 7.1, 0.1, 4.28])); fl(x, P.dachS, f([0.1, 4.28, 0, 7.1, 0.5, 4.28]));
    rund(x, P.sonne || P.fenster || CREME, kx, 0.7 + 7.2 * s, 0.09 * s);
    rund(x, P.stadtS, kx - 0.16 * s, 0.7 + 3.55 * s, 0.25 * s); rund(x, P.schneeL, kx - 0.16 * s, 0.7 + 3.55 * s, 0.19 * s);
    strich(x, P.holz, 0.04 * s, f([-0.16, 3.55, -0.16, 3.68]), "butt"); strich(x, P.holz, 0.04 * s, f([-0.16, 3.55, -0.06, 3.5]), "butt");
    x.fillStyle = P.fensterAus; for (const u of [-0.32, -0.1]) { x.beginPath(); x.ellipse(kx + (u + 0.06) * s, 0.7 + 2.8 * s, 0.07 * s, 0.24 * s, 0, 0, TAU); x.fill(); }
  }

  // Das Türmli auf dem Platz, mit seinem Wandbild.
  function tuermli(x, r, tx, s) {
    const f = (p) => p.map((v, i) => (i % 2 ? 0.7 + v * s : tx + v * s));
    fl(x, P.stadtL, f([-0.7, 0, -0.7, 4.0, 0.42, 4.0, 0.42, 0])); fl(x, P.stadtS, f([0.42, 0, 0.42, 4.0, 0.8, 4.0, 0.8, 0]));
    // Das Wandbild: Berg und Sonne, wie das Plakat selbst.
    fl(x, P.bergS, f([-0.52, 1.5, -0.52, 3.1, 0.26, 3.1, 0.26, 1.5])); fl(x, P.schneeL, f([-0.52, 1.7, -0.12, 2.7, 0.26, 1.9, 0.26, 1.5, -0.52, 1.5])); rund(x, P.fenster || P.band, tx + 0.08 * s, 0.7 + 2.75 * s, 0.13 * s);
    fl(x, P.dachS, f([-0.92, 4.0, 1.02, 4.0, 0.92, 4.2, -0.82, 4.2]));
    fl(x, P.dachL, f([-0.82, 4.2, -0.3, 5.25, 0.1, 5.25, 0.42, 4.2])); fl(x, P.dachS, f([0.1, 5.25, 0.42, 4.2, 0.92, 4.2, 0.36, 5.25]));
    fl(x, P.dachL, f([-0.16, 5.25, 0, 5.9, 0.14, 5.25]));
    x.fillStyle = P.fensterAus; x.beginPath(); x.ellipse(tx - 0.14 * s, 0.7 + 0.62 * s, 0.26 * s, 0.6 * s, 0, 0, TAU); x.fill(); x.fillRect(tx - 0.4 * s, 0.7, 0.52 * s, 0.6 * s);
    for (const u of [-0.45, 0.05]) fensterMalen(x, r, tx + u * s, 0.7 + 3.38 * s, 0.24 * s, 0.34 * s, 0.9);
  }

  // Die dunklen Häuser vorne an den Rändern: Sie rahmen den Platz, und an
  // ihnen hängen die Lauben, aus denen später geworfen wird. s: -1 links, 1 rechts.
  function randhaus(x, r, s, A) {
    const f = (p) => p.map((v, i) => (i % 2 ? v : s * v));
    const wand = s < 0 ? P.bauS : P.bauL, kante = s < 0 ? P.bauL : P.bauS;
    const w = 8.6;
    fl(x, wand, f([4.95, 0.2, 4.95, 9.0, 6.8, 10.9, w, 9.0, w, 0.2]));
    fl(x, kante, f([4.95, 0.2, 4.95, 9.0, 5.2, 9.25, 5.2, 0.2]));
    // Das Dach mit weitem Vorsprung.
    const dach = P.weiss ? P.dachL : s < 0 ? P.dachS : P.dachL;
    fl(x, dach, f([4.25, 8.35, 6.8, 11.15, 9.3, 8.35, 8.95, 8.35, 6.8, 10.65, 4.62, 8.35]));
    fl(x, P.holz, f([4.62, 8.35, 6.8, 10.65, 8.95, 8.35, 8.7, 8.35, 6.8, 10.35, 4.92, 8.35]));
    // Riegel, Fenster mit Läden.
    for (const y of [3.4, 8.3]) strich(x, P.holz, 0.13, f([4.95, y, w, y]), "butt");
    for (const u of [6.25, 7.55]) strich(x, P.holz, 0.1, f([u, 3.4, u, 8.3]), "butt");
    strich(x, P.holz, 0.1, f([6.25, 3.4, 7.55, 5.4]), "butt"); strich(x, P.holz, 0.1, f([7.55, 3.4, 6.25, 5.4]), "butt");
    for (const y of [4.15, 6.75]) for (const u of [5.7, 6.9, 8.1]) fensterMalen(x, r, s * u, y, 0.5, 0.85, 0.75, kante);
    fensterMalen(x, r, s * 6.8, 9.05, 0.44, 0.6, 0.9);
    // Die Türe und das Ladenfenster unten.
    x.fillStyle = P.holz; x.beginPath(); x.ellipse(s * 5.75, 1.9, 0.5, 0.62, 0, 0, TAU); x.fill(); x.fillRect(s * 5.75 - 0.5, 0.2, 1, 1.7);
    x.fillStyle = P.fenster || P.fensterAus; x.fillRect(s * 7.4 - 0.75, 1.1, 1.5, 1.25);
    x.fillStyle = P.holz; for (let i = 0; i <= 3; i += 1) x.fillRect(s * 7.4 - 0.75 + i * 0.5 - 0.03, 1.1, 0.06, 1.25);
    // Die Laube.
    fl(x, P.holz, f([5.2, 5.45, 3.92, 5.62, 3.92, 5.8, 5.2, 5.8])); fl(x, P.holz, f([5.0, 4.6, 5.0, 5.5, 4.2, 5.5]));
    strich(x, P.holz, 0.12, f([3.98, 6.62, 5.1, 6.62]), "butt");
    for (let u = 4.02; u < 5; u += 0.2) strich(x, P.holz, 0.07, f([u, 5.75, u, 6.6]), "butt");
    // Blumen am Geländer: gelb und weiss – Rot gehört den Äpfeln.
    for (let u = 4.0; u < 5.05; u += 0.13) { rund(x, P.wald, s * u, 6.62 + r() * 0.08, 0.1); rund(x, r() < 0.5 ? P.schneeL : P.band, s * (u + 0.04), 6.72 + r() * 0.1, 0.055); }
    // Im Querformat geht die Gasse dahinter weiter.
    if (A.R > 9) {
      fl(x, kante, f([9.0, 0.2, 9.0, 6.4, 10.4, 8.0, 14, 8.0, 14, 0.2])); fl(x, dach, f([8.7, 6.2, 10.4, 8.25, 15, 8.25, 15, 7.6, 10.6, 7.6, 9.2, 6.2]));
      for (const y of [1.6, 3.4, 5.1]) for (const u of [9.9, 11.2, 12.5]) fensterMalen(x, r, s * u, y, 0.46, 0.75, 0.6);
    }
  }

  function* bodenMalen(x, A) {
    fl(x, P.boden, [A.L - 1, 0.75, A.R + 1, 0.75, A.R + 1, A.B - 1, A.L - 1, A.B - 1]);
    yield;
    // Ein Streifen Licht fällt quer über den Platz.
    fl(x, P.licht, [-3.4, 0.75, 0.6, 0.75, 6.2, A.B - 1, -4.4, A.B - 1]);
    fl(x, P.schatten, [A.L - 1, 0.75, -4.6, 0.75, -3.2, -0.6, -4.4, A.B - 1, A.L - 1, A.B - 1]);
    fl(x, P.schatten, [A.R + 1, 0.75, 4.3, 0.75, 5.2, -0.3, 8.2, A.B - 1, A.R + 1, A.B - 1]);
    yield;
    // Das Pflaster: Bögen um die Mitte, wie auf alten Plätzen.
    x.save(); x.beginPath(); x.rect(A.L - 1, A.B - 1, A.R - A.L + 2, 0.75 - A.B + 1); x.clip();
    x.strokeStyle = P.fuge; x.lineCap = "butt";
    for (let i = 0; i < 15; i += 1) {
      const R = 1.5 + i * (0.72 + i * 0.05);
      x.globalAlpha = 0.5; x.lineWidth = 0.03 + i * 0.004;
      x.beginPath(); x.ellipse(0, -0.05, R, R * 0.3, 0, 0, TAU); x.stroke();
    }
    x.globalAlpha = 0.42;
    for (let i = 0; i < 40; i += 1) { const w = (i / 40) * TAU; x.lineWidth = 0.03; x.beginPath(); x.moveTo(Math.cos(w) * 1.5, -0.05 + Math.sin(w) * 0.45); x.lineTo(Math.cos(w) * 30, -0.05 + Math.sin(w) * 9); x.stroke(); }
    x.restore();
    yield;
  }

  // Körnung und Papier: feine helle und dunkle Tupfen wie bei einer Lithografie.
  let korn = null;
  function* koernen(x) {
    if (!korn) {
      korn = leinwand(220, 220);
      const k = korn.getContext("2d"), r = kern.wuerfel(4711);
      for (let i = 0; i < 2600; i += 1) {
        k.fillStyle = r() < 0.5 ? `rgba(255,250,232,${(0.05 + r() * 0.13).toFixed(2)})` : `rgba(10,16,40,${(0.04 + r() * 0.1).toFixed(2)})`;
        const s = r() < 0.85 ? 1 : 2; k.fillRect(r() * 220, r() * 220, s, s);
      }
    }
    // In Streifen: ein ganzes Blatt auf einmal würde ein Bild lang stocken.
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.fillStyle = x.createPattern(korn, "repeat");
    const h = Math.max(40, Math.round(300000 / view.pw));
    for (let y = 0; y < view.ph; y += h) { x.fillRect(0, y, view.pw, h); yield; }
  }

  function* marktMalen(x, A) {
    const r = kern.wuerfel(1291);
    yield* himmelMalen(x, A, kern.wuerfel(77));
    // Der höchste Punkt des Bergs: unter dem grossen Wort am Himmel.
    const top = Math.min(11.0, A.T - A.frei - 2.15);
    const k = (top - 3) / 8;
    const H = (y) => 3 + (y - 3) * k;
    const hp = (p) => p.map((v, i) => (i % 2 ? H(v) : v));
    // Die Kette dahinter.
    {
      const o = [], l = [];
      let px = A.L - 1; const rr = kern.wuerfel(5);
      while (px < A.R + 2) { const w = 1.1 + rr() * 1.6, h = H(5.4 + rr() * 1.7); o.push(px, H(4.2) + rr() * 0.4, px + w * 0.45, h); l.push([px, H(4.2), px + w * 0.45, h, px + w * 0.6, H(4.4), px + w * 0.4, H(3.8)]); px += w; }
      fl(x, P.fernS, [A.L - 1, 2, ...o, A.R + 2, 2]);
      l.forEach((p) => fl(x, P.fernL, p));
      yield;
    }
    const farben = { L: P.bergL, M: P.bergM, S: P.bergS, D: P.bergD, schneeL: P.schneeL, schneeS: P.schneeS };
    if (!A.hoch || A.R > 6.5) {
      // Quer stehen links und rechts zwei kleinere Berge.
      yield* bergMalen(x, kern.wuerfel(31), { ...farben, sx: -7.6, sy: H(8.2), fy: 2.6, links: hp([-14, 2.6, -11.4, 5.0, -10, 6.2, -8.6, 7.3, -7.6, 8.2]), rechts: hp([-7.6, 8.2, -6.6, 7.0, -5.4, 5.4, -3, 2.6]), grat: hp([-7.6, 8.2, -7.9, 6.7, -7.2, 5.2, -7.7, 2.6]), schnee: H(6.4) });
      yield* bergMalen(x, kern.wuerfel(47), { ...farben, sx: 8.4, sy: H(9.0), fy: 2.6, links: hp([2.5, 2.6, 5.4, 5.6, 6.6, 7.2, 7.6, 7.9, 8.4, 9.0]), rechts: hp([8.4, 9.0, 9.7, 7.2, 11.4, 5.6, 14.5, 2.6]), grat: hp([8.4, 9.0, 8.1, 7.3, 8.8, 5.6, 8.2, 2.6]), schnee: H(7.0) });
    }
    // Der grosse Berg.
    yield* bergMalen(x, r, {
      ...farben, sx: 0.75, sy: H(11), fy: 2.6, schnee: H(7.3),
      links: hp([-6.8, 2.6, -5.2, 4.7, -4.2, 5.3, -3.2, 6.8, -2.4, 7.2, -1.3, 8.9, -0.7, 9.2, 0.2, 10.5, 0.75, 11]),
      rechts: hp([0.75, 11, 1.2, 10.3, 1.9, 9.6, 2.5, 8.2, 3.2, 7.7, 4.1, 6.1, 5.1, 5.6, 7.4, 2.6]),
      grat: hp([0.75, 11, 0.55, 9.9, 1.05, 8.9, 0.45, 7.6, 1.15, 6.3, 0.5, 5.1, 1.0, 3.9, 0.7, 2.6]),
    });
    // Dunst am Bergfuss, dann der Bannwald.
    const d = [A.L - 1, 2.4];
    for (let u = 0; u <= 22; u += 1) d.push(lerp(A.L - 1, A.R + 1, u / 22), 3.75 + Math.sin(u * 0.9) * 0.3 + (u % 3 ? 0 : 0.22));
    d.push(A.R + 1, 2.4);
    x.globalAlpha = 0.85; fl(x, P.dunst, d); x.globalAlpha = 1;
    tannen(x, kern.wuerfel(9), P.wald, A.L - 1, A.R + 1, 2.75, 0.85, 0.36);
    yield;
    tannen(x, kern.wuerfel(10), P.wald2, A.L - 1, A.R + 1, 2.1, 0.95, 0.42);
    yield;
    // Die Stadt.
    const rs = kern.wuerfel(23);
    haus(x, rs, -4.7, 1.25, 2.7, 0.9, { riegel: true });
    haus(x, rs, 3.3, 1.3, 2.9, 0.95, { riegel: true, kamin: true });
    haus(x, rs, -1.55, 1.15, 2.2, 0.8, {});
    kirche(x, -2.75, 0.86);
    yield;
    haus(x, rs, -0.05, 1.3, 2.5, 0.9, { riegel: true, kamin: true });
    tuermli(x, rs, 2.35, 0.86);
    if (!A.hoch || A.R > 6.5) { haus(x, rs, -8.6, 1.6, 3.2, 1.0, { riegel: true }); haus(x, rs, -11.3, 1.5, 2.8, 0.9, {}); haus(x, rs, 7.4, 1.6, 3.2, 1.0, { riegel: true }); haus(x, rs, 10.2, 1.6, 2.8, 1.0, {}); }
    yield;
    yield* bodenMalen(x, A);
    // Die Stange mit dem Hut des Vogts (der Hut selbst bewegt sich).
    strich(x, P.holz, 0.11, [1.72, 0.45, 1.72, 4.55], "butt"); fl(x, P.holz, [1.4, 0.35, 2.04, 0.35, 1.86, 0.62, 1.58, 0.62]);
    brunnen(x, -2.05);
    randhaus(x, kern.wuerfel(61), -1, A);
    yield;
    randhaus(x, kern.wuerfel(62), 1, A);
    yield;
    yield* koernen(x);
  }

  // Der Brunnen mit seiner Säule.
  function brunnen(x, bx) {
    const f = (p) => p.map((v, i) => (i % 2 ? 0.42 + v : bx + v));
    fl(x, P.stadtS, f([-0.75, 0, -0.68, 0.5, 0.68, 0.5, 0.75, 0])); fl(x, P.stadtL, f([-0.75, 0, -0.68, 0.5, 0.1, 0.5, 0.1, 0]));
    fl(x, P.schneeS, f([-0.68, 0.5, -0.5, 0.6, 0.5, 0.6, 0.68, 0.5]));
    fl(x, P.stadtL, f([-0.13, 0.5, -0.1, 1.5, 0.02, 1.5, 0.02, 0.5])); fl(x, P.stadtS, f([0.02, 0.5, 0.02, 1.5, 0.1, 1.5, 0.13, 0.5]));
    fl(x, P.stadtS, f([-0.2, 1.5, -0.2, 1.62, 0.2, 1.62, 0.2, 1.5])); rund(x, P.stadtL, bx, 2.2, 0.17);
    strich(x, P.schneeL, 0.05, f([-0.13, 1.1, -0.34, 1.0, -0.42, 0.58])); strich(x, P.schneeL, 0.05, f([0.13, 1.1, 0.34, 1.0, 0.42, 0.58]));
  }

  // ---------------------------------------------------------------------------
  // Das Plakat: Der Schuss – Tinte, Papier und eine riesige Scheibe hinter Walter
  // ---------------------------------------------------------------------------
  function* schussMalen(x, A, n) {
    const D = Math.min(8.1, 6.5 + 0.45 * n), r = kern.wuerfel(300 + n);
    x.fillStyle = P.himmel; x.fillRect(A.L - 1, A.B - 1, A.R - A.L + 2, A.T - A.B + 2);
    const sx = D - 0.15, sy = A.hoch ? 5.0 : 4.3, sr = A.hoch ? 4.3 : 3.5;
    yield;
    // Strahlen aus der Scheibe über den ganzen Himmel.
    for (let i = 0; i < 18; i += 1) { if (i % 4 === 3) yield; x.fillStyle = P.strahl; const w = (i / 18) * TAU + 0.08; x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + Math.cos(w) * 40, sy + Math.sin(w) * 40); x.lineTo(sx + Math.cos(w + TAU / 36) * 40, sy + Math.sin(w + TAU / 36) * 40); x.closePath(); x.fill(); }
    yield;
    // Ein Berg in Tinte.
    const f = { L: "#3f5785", M: "#2b426e", S: "#22365f", D: "#1a2c50", schneeL: "#7c8fae", schneeS: "#3a5280" };
    const h = A.hoch ? 1.35 : 0.8, B = (p) => p.map((v, i) => (i % 2 ? 0.6 + v * h : v));
    yield* bergMalen(x, r, { ...f, sx: 1.6, sy: B([0, 7.4])[1], fy: 0.6, schnee: B([0, 4.6])[1], links: B([-7, 0, -4.4, 2.6, -2.6, 4.2, -0.6, 5.4, 0.8, 6.8, 1.6, 7.4]), rechts: B([1.6, 7.4, 2.6, 6.2, 4.0, 4.6, 6.0, 3.0, 9, 0]), grat: B([1.6, 7.4, 1.3, 5.6, 1.9, 3.9, 1.2, 2.2, 1.7, 0]) });
    rund(x, "#3a5280", sx, sy, sr * 1.16); rund(x, "#9aa6b6", sx, sy, sr * 1.06); rund(x, CREME, sx, sy, sr);
    yield;
    // Die Linde, vor der Walter steht: Stamm und Krone.
    const ty = A.hoch ? 9.2 : 6.6;
    fl(x, "#142242", [D - 1.35, 0.2, D - 0.86, 0.8, D - 0.74, 3.4, D - 0.95, ty, D + 1.5, ty, D + 1.0, 3.4, D + 1.1, 0.8, D + 1.7, 0.2]);
    fl(x, "#22365f", [D - 1.35, 0.2, D - 0.86, 0.8, D - 0.74, 3.4, D - 0.95, ty, D - 0.62, ty, D - 0.5, 3.4, D - 0.58, 0.8, D - 0.8, 0.2]);
    for (const [u, y0, y1] of [[0.1, 4.2, 5.6], [0.45, 1.2, 2.6], [-0.2, 5.2, 6.2], [0.7, 3.4, 4.9]]) strich(x, "#22365f", 0.06, [D + u, y0, D + u + 0.06, (y0 + y1) / 2, D + u - 0.03, y1]);
    strich(x, "#142242", 0.34, [D - 0.5, ty * 0.76, D - 1.5, ty * 0.88, D - 2.3, ty + 0.5]); strich(x, "#142242", 0.26, [D + 0.9, ty * 0.78, D + 1.8, ty * 0.9, D + 2.4, ty + 0.4]);
    for (let i = 0; i < 46; i += 1) { const w = r() * TAU, e = Math.sqrt(r()); rund(x, i % 4 ? "#142242" : "#22365f", D + 0.2 + Math.cos(w) * e * 3.6, ty + 1.7 + Math.sin(w) * e * 1.7, 0.55 + r() * 0.75, 0.45 + r() * 0.5); }
    yield;
    // Die Wachen: Hellebarden in Reih und Glied, davor das Volk – alles in Tinte.
    const reihe = (x0, x1, y, s, c, lanze) => {
      for (let px = x0; px < x1; px += 0.62 * s) {
        const hy = y + (1.5 + r() * 0.16) * s;
        if (lanze && r() < 0.8) { strich(x, c, 0.05 * s, [px + 0.2 * s, y, px + 0.2 * s, hy + 1.35 * s], "butt"); fl(x, c, [px + 0.2 * s, hy + 1.6 * s, px + 0.1 * s, hy + 1.25 * s, px - 0.06 * s, hy + 1.2 * s, px - 0.02 * s, hy + 0.98 * s, px + 0.16 * s, hy + 1.02 * s, px + 0.3 * s, hy + 1.1 * s]); }
        rund(x, c, px, hy, 0.17 * s, 0.2 * s); fl(x, c, [px - 0.34 * s, y - 0.4, px - 0.32 * s, hy - 0.35 * s, px - 0.12 * s, hy - 0.16 * s, px + 0.12 * s, hy - 0.16 * s, px + 0.32 * s, hy - 0.35 * s, px + 0.34 * s, y - 0.4]);
        fl(x, c, [px - 0.3 * s, hy + 0.02 * s, px + 0.3 * s, hy + 0.02 * s, px + 0.14 * s, hy + 0.24 * s, px - 0.14 * s, hy + 0.24 * s]);
      }
    };
    reihe(A.L - 0.4, D - 1.0, 0.75, 1.12, "#142242", true);
    // Der Vogt zu Pferd.
    {
      const vx = D * 0.5 + 0.2, c = "#0c1530", p = (l) => l.map((v, i) => (i % 2 ? 0.55 + v * 1.25 : vx + v * 1.25));
      fl(x, c, p([-0.95, 0.95, -0.8, 1.4, -0.2, 1.45, 0.5, 1.4, 0.95, 2.1, 1.12, 2.3, 1.45, 1.95, 1.5, 1.8, 1.15, 1.75, 0.95, 1.2, 0.8, 0.8, 0.0, 0.7, -0.75, 0.72]));
      for (const u of [-0.8, -0.58, 0.55, 0.76]) strich(x, c, 0.15, p([u, 0.95, u + 0.06, 0.45, u - 0.02, -0.1]));
      strich(x, c, 0.12, p([-0.92, 1.2, -1.15, 0.9, -1.1, 0.4]));
      fl(x, c, p([-0.35, 1.3, -0.28, 2.15, 0.0, 2.35, 0.26, 2.12, 0.3, 1.3])); rund(x, c, vx, 0.55 + 2.52 * 1.25, 0.24);
      fl(x, c, p([-0.42, 2.6, 0.4, 2.6, 0.2, 2.72, 0.12, 2.92, -0.18, 2.9, -0.24, 2.72])); strich(x, c, 0.05, p([-0.12, 2.85, -0.4, 3.2, -0.7, 3.2]));
    }
    yield;
    // Der Boden: Papier mit langen Schatten zu Tell hin.
    fl(x, P.boden, [A.L - 1, 0.85, A.R + 1, 0.85, A.R + 1, A.B - 1, A.L - 1, A.B - 1]);
    fl(x, P.licht, [sx - sr * 0.95, 0.85, sx + sr * 0.8, 0.85, sx + sr * 0.2, A.B - 1, sx - sr * 2.6, A.B - 1]);
    fl(x, P.schatten, [D - 1.3, 0.2, D + 1.7, 0.2, D + 0.9, A.B - 1, D - 4.4, A.B - 1]);
    fl(x, P.schatten, [A.L - 1, 0.85, A.L + 1.6, 0.85, 0.2, -0.2, -0.9, -0.2, -2.4, A.B - 1, A.L - 1, A.B - 1]);
    x.save(); x.beginPath(); x.rect(A.L - 1, A.B - 1, A.R - A.L + 2, 0.85 - A.B + 1); x.clip();
    x.strokeStyle = P.fuge; x.globalAlpha = 0.55;
    for (let i = 0; i < 12; i += 1) { const R = 1.7 + i * (0.8 + i * 0.06); x.lineWidth = 0.03 + i * 0.004; x.beginPath(); x.ellipse(D * 0.5, 0.1, R, R * 0.26, 0, 0, TAU); x.stroke(); }
    x.restore();
    yield;
    yield* koernen(x);
  }

  // ---------------------------------------------------------------------------
  // Die Plakate im Vorrat
  // ---------------------------------------------------------------------------
  const plakate = new Map();      // Schlüssel → { c, fertig, gang, sz }
  const schl = (sz) => `${sz.art}|${sz.art === "schuss" ? sz.n : sz.akt < PLAKATE.length ? sz.akt : 1 + ((sz.akt - 1) % (PLAKATE.length - 1))}`;
  function plakateLeeren() { plakate.clear(); }
  function plakatHolen(sz, sofort = false) {
    const k = schl(sz);
    let b = plakate.get(k);
    if (!b) {
      const A = ansichtVon(sz);
      const c = leinwand(view.pw, view.ph), x = c.getContext("2d", { alpha: false });
      const m = A.mc * view.dpr;
      x.setTransform(m, 0, 0, -m, A.ox * view.dpr, A.oy * view.dpr);
      b = { c, sz, fertig: false, farben: farbenVon(sz), volk: null, gang: null };
      b.gang = sz.art === "schuss" ? schussMalen(x, A, sz.n) : marktGang(x, A, b);
      plakate.set(k, b);
    }
    if (sofort) while (!b.fertig) malStueck(b);
    return b;
  }
  // Der Markt, dann das Volk in seinen Farben: zwei Reihen, still und jubelnd.
  function* marktGang(x, A, b) {
    yield* marktMalen(x, A);
    const volk = [];
    for (let i = 0; i < 4; i += 1) { volk.push(volkMalen(b.farben, A, i % 2 === 1, i >> 1)); yield; }
    b.volk = volk;
  }
  function malStueck(b) {
    const alt = P;
    P = b.farben;
    if (b.gang.next().done) { b.fertig = true; b.gang = null; }
    P = alt;
  }
  // Was als Nächstes gebraucht wird, malt jedes Bild ein paar Millisekunden lang weiter.
  function malTakt(ms = 3) {
    const sz = state.szene;
    if (!sz || !view.markt) return;
    const n = Math.max(0, sz.akt);
    const reihe = sz.art === "schuss" ? [{ art: "markt", akt: sz.akt + 1 }, { art: "schuss", akt: sz.akt + 1, n: sz.n + 1 }]
      : sz.akt < 0 ? [{ art: "markt", akt: 0 }] : [{ art: "schuss", akt: n, n }, { art: "markt", akt: n + 1 }];
    const t0 = performance.now();
    for (const z of reihe) {
      const b = plakatHolen(z);
      if (b.fertig) continue;
      while (!b.fertig && performance.now() - t0 < ms) malStueck(b);
      return;
    }
    // Alles bereit: Was weder jetzt noch bald noch beim Neustart gebraucht wird, geht.
    if (plakate.size > 5) {
      const da = new Set([schl(sz), ...reihe.map(schl), "markt|0", "schuss|0"]);
      for (const k of plakate.keys()) if (!da.has(k)) plakate.delete(k);
    }
  }
