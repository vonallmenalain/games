/*
 * schneeball.js – Schneeball.
 * ---------------------------------------------------------------------------
 * Ein verschneiter Hang über einem Bergdorf, am Nachmittag. Oben liegt ein
 * Schneeball, und der Hang zieht ihn hinunter – zwischen Felsen und Tannen,
 * an Zäunen, Heustadeln und später an den Chalets des Dorfs vorbei. Gelenkt
 * wird wie beim Slalom mit zwei Hälften: Wer links hält, dreht ihn nach
 * links, wer rechts hält, nach rechts. Aber ein Ball ist kein Skifahrer:
 * Ohne Finger rollt er von selbst zurück in die Fallinie, und dort ist er
 * am schnellsten. Quer rollt er langsam, und jede Kurve kostet Tempo.
 *
 * Das Eigene ist seine Grösse. Er nimmt beim Rollen Schnee auf, und jeder
 * Schneehaufen, durch den er rollt, macht ihn sichtlich grösser. Die Grösse
 * hat Stufen (×1 bis ×4, am Ball zu sehen): So viel zählt jeder Meter. Ein
 * grosser Ball walzt Zäune, Schneemänner, Schlitten und Holzstapel platt
 * (an jedem steht, ab welcher Stufe), lenkt aber träger, braucht mehr Platz
 * und passt nicht durch jeden Torbogen. In der Sonne und auf der gesalzenen
 * Strasse schmilzt er. Dazu Schanzen (in der Luft lenkt er nicht) und
 * Eisflächen (dort auch nicht). Hinter ihm folgt eine Lawine dem Zeitplan:
 * Wer zu viel kurvt, den holt sie ein.
 *
 * Die Welt kommt aus dem Zufall (zufall.js): ohne Turnier jedes Mal eine
 * andere, im Turnier für alle im selben Versuch dieselbe. Sie hängt nur an
 * der Saat, die Runde nur an Spielzeit, Saat und der Lenkung (wann welcher
 * Finger kam und ging). Gebaut wird zuerst der Weg – Abschnitt um Abschnitt
 * ein Schwung hinüber, so weit und so eng, wie ein Ball dieser Grösse bei
 * diesem Tempo noch zu lenken ist (wegWeiter) –, dann um ihn herum, was
 * steht: Um den Weg bleibt ein Schlauch aus Ball und Luft frei
 * (hindernisseBauen). Wer einfach geradeaus rollt, trifft den Riegel, der
 * dort steht, wo der Weg abbiegt. Jeder achte Abschnitt ist besonders, im
 * festen Wechsel und vorher angesagt: eine grosse Schanze über den Bach, ein
 * Bach mit Brücke und ein Steilhang.
 *
 * Gezählt werden Punkte: Jeder Meter den Hang hinunter zählt so viel, wie
 * die Stufe des Balls gerade sagt, dazu Boni fürs Plattwalzen und für eine
 * gerade Landung.
 *
 * Das Bild: Der Hang von oben, die Sonne steht tief im Westen; Tannen,
 * Felsen und Häuser werfen lange Schatten. Mit dem Weg wird es Abend –
 * Nachmittag, Alpenglühen, Blaue Stunde, Sternennacht –, die Laternen und
 * Fenster gehen an. Alles, was steht, ist einmal gemalt und wird nur noch
 * aufgelegt (sprite); der Schnee ist eine Kachel. Man sieht auf jedem Gerät
 * gleich weit voraus (VORNE).
 *
 * Die Gegner (geist.js) rollen als Schneebälle aus Licht mit, so gross, wie
 * sie damals waren, und die besten Läufe lassen sich anschauen
 * (?zuschauen=): am selben Hang, gebaut mit derselben Saat.
 *
 * Eine Einheit ist ein Zentimeter, hundert sind ein Meter. x zählt quer
 * (nach rechts), y den Hang hinunter; der Ball startet bei (0, 0). Der
 * Winkel phi zählt von der Fallinie aus, positiv nach rechts.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "schneeball") return;

  const host = document.querySelector("#sn-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall. Nur die Welt zieht daraus – der Weg und was um ihn steht.
  // Funken, Flocken und Spritzer hängen an festen Zahlen oder an Math.random.
  const zufall = window.LernappZufall?.fuer?.("snowBall") || {
    neu() {},
    zahl: () => Math.random(),
  };

  // ---------------------------------------------------------------------------
  // Die Regeln
  // ---------------------------------------------------------------------------
  const METER = 100;
  // Der Ball: so gross am Start (Halbmesser), so klein und so gross
  // höchstens. Beim Rollen klebt Schnee an (WACHS je Meter), ein
  // Schneehaufen gibt HAUFEN_R dazu, in der Sonne und auf der gesalzenen
  // Strasse schmilzt er (SCHMELZ je Sekunde).
  const R0 = 20;
  const R_MIN = 15;
  const R_MAX = 64;
  const WACHS = 0.08;
  const HAUFEN_R = 5;
  const SCHMELZ = 30;
  // Die Stufen: ab diesem Halbmesser zählt jeder Meter zwei-, drei-,
  // viermal – und bis knapp darunter passt er durch einen Torbogen der
  // Stufe davor.
  const STUFEN = [30, 42, 54];
  // Die Lenkung: Mit dem Finger dreht er sich um OMEGA0 Radiant in der
  // Sekunde (ein grosser Ball träger: mal (R0 / r) hoch OMEGA_EXP), bis
  // PHI_MAX aus der Fallinie. Ohne Finger rollt er von selbst zurück in die
  // Fallinie (TAU_RUECK).
  const OMEGA0 = 2.1;
  const OMEGA_EXP = 0.45;
  const PHI_MAX = 1.2;
  const TAU_RUECK = 0.5;
  // Das Tempo: Der Hang zieht ihn in TAU_V zu seinem Tempo – NAT-mal so
  // schnell wie der Zeitplan, mal cos des Winkels zur Fallinie (quer rollt
  // er langsam), ein grosser Ball etwas schneller (TEMPO_EXP). Jede Kurve
  // aus der Fallinie hinaus kostet ihn DREH_BREMS seines Tempos je Radiant. Auf dem
  // Eis bremst kaum etwas (TAU_EIS). Im Steilhang trägt der Hang STEIL-mal
  // so schnell.
  const TAU_V = 1.3;
  const NAT = 1.33;
  const TEMPO_EXP = 0.12;
  const DREH_BREMS = 0.2;
  const TAU_EIS = 6;
  const STEIL = 1.4;
  // Die Schanze: So lange fliegt er (LUFT_K Sekunden je cm/s, zwischen
  // LUFT_MIN und LUFT_MAX); die grosse trägt LUFT_GROSS-mal so lange. Wer
  // fast gerade landet (unter LANDE_GUT aus der Fallinie), landet perfekt.
  const LUFT_K = 0.0016;
  const LUFT_MIN = 0.32;
  const LUFT_MAX = 0.72;
  const LUFT_GROSS = 1.7;
  const LANDE_GUT = 0.17;
  // Boni, mal die Stufe: plattgewalzt, gerade gelandet.
  const PLATT_BONUS = 3;
  const LANDE_BONUS = 5;
  // Was ab welcher Stufe plattgewalzt wird.
  const HART = { zaun: 2, schneemann: 2, schlitten: 3, holz: 3 };
  // Der Zeitplan: So schnell kommt ein Ball im Plan den Hang hinunter – von
  // V0 cm in der Sekunde gegen V_MAX. Ihm folgt die Lawine, nach ihm ist der
  // Weg gebaut.
  const V0 = 180;
  const V_MAX = 560;
  const V_ZEIT = 42;
  // Die Luft: so viel Platz bleibt um den Weg, je Seite, zusätzlich zum Ball
  // – von L0 gegen L_MIN.
  const L0 = 170;
  const L_MIN = 8;
  const L_ZEIT = 11;
  const L_AB = 4;
  const SCHWER_ZEIT = 20;
  const SCHWER_AB = 6;
  // Wie stark der Weg schwingt: nie steiler aus der Fallinie als PHI_PLAN0
  // (später PHI_PLAN1), nie enger, als DREH_PLAN der Lenkung schafft.
  const PHI_PLAN0 = 0.5;
  const PHI_PLAN1 = 0.9;
  const DREH_PLAN = 0.85;
  const T_ABSCHNITT = 2.4;         // so viele Sekunden im Plan dauert ein Abschnitt
  const EINSTIEG = 3;              // so viele Abschnitte ohne Hindernis, geradeaus
  const TOR_AB = 9;                // ab diesem Abschnitt Torbögen
  const EIS_AB = 12;               // ab diesem Abschnitt Eis
  const SONNE_AB = 5;              // ab diesem Abschnitt Sonnenflecken
  const DY = 10;                   // alle zehn Zentimeter ein Punkt des Wegs
  const RAND0 = 470;               // so weit reicht der Hang von der Mitte – dahinter der Wald
  const RAND_WOG = 70;             // so weit wogt der Waldrand
  const KNAPP = 12;                // haarscharf: weniger Platz als das
  // So weit sieht man: seitlich um den Ball, voraus und mindestens zurück.
  // Auf jedem Gerät gleich weit voraus.
  const SEITE = 300;
  const VORNE = 650;
  const HINTEN = 170;
  const TAKT = 1 / 240;
  const STURZ_MS = 2100;
  // Die Fassung der Aufzeichnung. Sie steht auch wörtlich bei zuschauer und
  // fuer (unten), wo scripts/pruefen.mjs sie mit mini-games.js (ANSEHBAR)
  // vergleicht. t1 war der Schneeball, den ein Tipp vom Finger wegstiess.
  const FASSUNG = "t2";
  // Die Stimmungen nach dem Weg den Hang hinunter.
  const STIMMUNGEN = [
    {
      ab: 0, name: "Nachmittag", nacht: 0,
      schnee: [240, 245, 252], schneeTief: [214, 226, 242], schatten: [120, 150, 200], schattenA: 0.42, lang: 0.75,
      licht: [255, 251, 238], nadel: [26, 70, 52], nadelHell: [74, 124, 86], holz: [128, 86, 54], stein: [128, 128, 136], wasser: [96, 156, 190],
    },
    {
      ab: 5000, name: "Alpenglühen", nacht: 0.15,
      schnee: [255, 226, 220], schneeTief: [236, 196, 206], schatten: [138, 112, 190], schattenA: 0.5, lang: 1.5,
      licht: [255, 200, 168], nadel: [36, 58, 60], nadelHell: [112, 104, 84], holz: [140, 82, 58], stein: [140, 116, 128], wasser: [118, 120, 176],
    },
    {
      ab: 11000, name: "Blaue Stunde", nacht: 0.6,
      schnee: [156, 172, 222], schneeTief: [124, 140, 200], schatten: [56, 66, 132], schattenA: 0.42, lang: 0.55,
      licht: [196, 208, 255], nadel: [16, 34, 52], nadelHell: [42, 66, 92], holz: [74, 58, 70], stein: [86, 92, 124], wasser: [52, 78, 140],
    },
    {
      ab: 18000, name: "Sternennacht", nacht: 1,
      schnee: [86, 102, 152], schneeTief: [66, 80, 130], schatten: [22, 30, 70], schattenA: 0.5, lang: 0.9,
      licht: [196, 214, 255], nadel: [10, 22, 36], nadelHell: [30, 48, 72], holz: [52, 40, 52], stein: [60, 66, 96], wasser: [30, 50, 100],
    },
  ];
  const UEBERGANG = 400;
  // Woher das Licht kommt (Sonne, später Mond): von links oben. Schatten
  // fallen nach rechts unten.
  const SONNE = { x: 0.86, y: 0.5 };

  const TOP_COUNT = 5;
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.schneeball", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  // ---------------------------------------------------------------------------
  // Kleine Rechnungen
  // ---------------------------------------------------------------------------
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, k) => a + (b - a) * k;
  const glatt = (k) => { const t = clamp(k, 0, 1); return t * t * (3 - 2 * t); };
  const TAU = Math.PI * 2;

  const vRef = (t) => V_MAX - (V_MAX - V0) * Math.exp(-Math.max(0, t) / V_ZEIT);
  // So weit ist ein Ball im Plan nach t Sekunden – und wann er bei s ist.
  const sRef = (t) => {
    const tt = Math.max(0, t);
    return V_MAX * tt - (V_MAX - V0) * V_ZEIT * (1 - Math.exp(-tt / V_ZEIT));
  };
  function tRef(s, t0 = null) {
    if (s <= 0) return 0;
    let t = t0 ?? s / ((V0 + V_MAX) / 2);
    for (let i = 0; i < 8; i += 1) t = Math.max(0, t - (sRef(t) - s) / vRef(t));
    return t;
  }
  const luftBei = (t) => L_MIN + (L0 - L_MIN) * Math.exp(-Math.max(0, t - L_AB) / L_ZEIT);
  const schwere = (t) => 1 - Math.exp(-Math.max(0, t - SCHWER_AB) / SCHWER_ZEIT);
  // Wie gross ein Ball im Plan etwa ist, wenn er bei y ankommt – danach
  // richtet sich der Schlauch um den Weg. Wer mehr sammelt, hat es enger.
  const rRef = (y) => 22 + 12 * (1 - Math.exp(-Math.max(0, y) / 9000));
  // Die Stufe eines Balls mit Halbmesser r (1 bis 4) und der grösste
  // Halbmesser, der noch zur Stufe n gehört.
  const stufeBei = (r) => 1 + (r >= STUFEN[0] ? 1 : 0) + (r >= STUFEN[1] ? 1 : 0) + (r >= STUFEN[2] ? 1 : 0);
  const stufeBis = (n) => (n >= 4 ? R_MAX : STUFEN[n - 1] - 0.5);
  // Wie rasch er sich dreht und wie schnell der Hang ihn trägt – nach Grösse.
  const omegaBei = (r) => OMEGA0 * (R0 / Math.max(R_MIN, r)) ** OMEGA_EXP;
  const tempoFaktor = (r) => (Math.max(R_MIN, r) / R0) ** TEMPO_EXP;
  // Wie lange er von einer Schanze fliegt.
  const luftDauer = (v, gross) => clamp(v * LUFT_K, LUFT_MIN, LUFT_MAX) * (gross ? LUFT_GROSS : 1);
  // Die Lawine: So weit hinter dem Plan folgt ihre Front – anfangs gut sechs
  // Meter, bald zweieinhalb.
  const lawineAbstand = (t) => 280 + 420 * Math.exp(-Math.max(0, t) / 12);
  const lawineY = (t) => sRef(t) - lawineAbstand(t);

  const zahlText = (x, stellen = 1) => x.toFixed(stellen).replace(".", ",");

  // Was neben dem Ort in jeder Probe der Aufzeichnung steht (c): der
  // Halbmesser, welcher Finger lenkt, ob er fliegt – am Schluss negativ,
  // woran er zerfiel.
  const inC = (r, lenk, luft) => Math.round(r) * 8 + (lenk + 1) * 2 + (luft ? 1 : 0);
  const ausC = (c) => {
    const n = Math.round(Number(c) || 0);
    if (n <= 0) return { r: R0, lenk: 0, luft: false };
    return { r: clamp(Math.floor(n / 8), R_MIN, R_MAX), lenk: (Math.floor(n / 2) % 4) - 1, luft: Boolean(n % 2) };
  };

  function hash01(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  // Ein fester Zufall für das Bild: Sprites sehen jedes Mal gleich aus.
  function wuerfel(saat) {
    let a = saat >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const rgb = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
  const rgba = (c, alpha) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha})`;
  function stimmungBei(y) {
    let i = 0;
    while (i + 1 < STIMMUNGEN.length && y >= STIMMUNGEN[i + 1].ab) i += 1;
    return i;
  }
  function stimmungMix(y) {
    for (let i = 1; i < STIMMUNGEN.length; i += 1) {
      const d = y - STIMMUNGEN[i].ab;
      if (Math.abs(d) < UEBERGANG) return { a: i - 1, b: i, k: glatt((d + UEBERGANG) / (2 * UEBERGANG)) };
    }
    const w = stimmungBei(y);
    return { a: w, b: w, k: 0 };
  }
  // Wie dunkel es bei y ist (0 Tag, 1 Nacht), weich.
  function nachtBei(y) {
    const m = stimmungMix(y);
    return lerp(STIMMUNGEN[m.a].nacht, STIMMUNGEN[m.b].nacht, m.k);
  }

  // ---------------------------------------------------------------------------
  // Formen: Kreise, Stäbe, Vielecke – gerechnet
  // ---------------------------------------------------------------------------
  const kreis = (x, y, r) => primBox({ k: 0, x, y, r });
  const stab = (x1, y1, x2, y2, r) => primBox({ k: 1, x1, y1, x2, y2, r });
  const poly = (pts) => primBox({ k: 2, pts });

  function primBox(p) {
    if (p.k === 0) { p.bx0 = p.x - p.r; p.bx1 = p.x + p.r; p.by0 = p.y - p.r; p.by1 = p.y + p.r; return p; }
    if (p.k === 1) {
      p.bx0 = Math.min(p.x1, p.x2) - p.r; p.bx1 = Math.max(p.x1, p.x2) + p.r;
      p.by0 = Math.min(p.y1, p.y2) - p.r; p.by1 = Math.max(p.y1, p.y2) + p.r;
      return p;
    }
    let x0 = Infinity; let x1 = -Infinity; let y0 = Infinity; let y1 = -Infinity;
    p.pts.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
    p.bx0 = x0; p.bx1 = x1; p.by0 = y0; p.by1 = y1;
    return p;
  }

  function abstandStrecke(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const l2 = dx * dx + dy * dy;
    let u = l2 > 0 ? ((px - x1) * dx + (py - y1) * dy) / l2 : 0;
    u = u < 0 ? 0 : u > 1 ? 1 : u;
    const ex = x1 + u * dx - px;
    const ey = y1 + u * dy - py;
    return Math.sqrt(ex * ex + ey * ey);
  }

  function imPoly(px, py, pts) {
    let drin = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i, i += 1) {
      const xi = pts[i][0]; const yi = pts[i][1]; const xj = pts[j][0]; const yj = pts[j][1];
      if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) drin = !drin;
    }
    return drin;
  }

  // Wie weit der Punkt (x, y) von der Form weg ist (negativ: drin).
  function abstandForm(p, x, y) {
    if (p.k === 0) return Math.hypot(x - p.x, y - p.y) - p.r;
    if (p.k === 1) return abstandStrecke(x, y, p.x1, p.y1, p.x2, p.y2) - p.r;
    if (imPoly(x, y, p.pts)) return -1;
    const pts = p.pts;
    let d = Infinity;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i, i += 1) d = Math.min(d, abstandStrecke(x, y, pts[j][0], pts[j][1], pts[i][0], pts[i][1]));
    return d;
  }

  // Wie weit ein Hindernis vom Punkt (x, y) weg ist – über alle seine Formen.
  function abstandHindernis(o, x, y) {
    let d = Infinity;
    for (let i = 0; i < o.prims.length; i += 1) {
      const p = o.prims[i];
      if (p.bx0 - x > d || x - p.bx1 > d || p.by0 - y > d || y - p.by1 > d) continue;
      d = Math.min(d, abstandForm(p, x, y));
    }
    return d;
  }

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  // phase:   "bereit" (noch nichts gedrückt), "spiel", "zuschauen", "ende"
  // schritt: "start" (er liegt oben), "roll", "zerfallen"
  const state = {
    phase: "bereit",
    schritt: "start",
    punkte: 0,
    roh: 0,                  // die Meter mal Stufe, ungerundet
    bonus: 0,                // Boni (plattgewalzt, gerade gelandet)
    weiteste: 0,             // so weit war er schon den Hang hinunter
    t: 0,                    // die Spielzeit; sie läuft bei null los
    zeit: 0,                 // die Uhr des Bildes
    lenk: 0,                 // -1 links, 0 kein Finger, 1 rechts
    // Der Ball: Ort, Winkel zur Fallinie, Tempo, Halbmesser, wie weit er
    // gerollt ist (für das Bild), wie er sich staucht, ob er fliegt und
    // worauf er gerade rollt.
    ball: { x: 0, y: 0, phi: 0, v: 0, r: R0, rBild: R0, roll: 0, rollX: 0, ww: 0, wa: 0, wt: 9, luft: null, grund: null },
    stufe: 1,
    stufeMax: 1,
    haufen: 0,               // so viele Schneehaufen eingesammelt
    platt: 0,                // so viel plattgewalzt
    spruenge: 0,
    gelandet: 0,             // davon gerade gelandet
    knappe: 0,               // so oft haarscharf vorbei
    serie: 0,
    serieZeit: -9,
    erstes: {},              // was schon einmal angesagt wurde
    // Der Weg: alle DY cm ein Punkt – wo er quer liegt, die Luft, wann der
    // Plan dort ist, wie schnell der Hang dort trägt, zu welchem Abschnitt.
    weg: { x: [], L: [], t: [], vn: [], nr: [] },
    abschnitte: [],          // { nr, art, y0, y1, xa, xb, Ly, L, k, gebaut }
    hind: [],                // was steht (nach y0 geordnet)
    deko: [],                // was nur zum Bild gehört (Waldrand, Spuren …)
    baeche: [],              // { y0, y1, xc, iw, bruecke }
    schneehaufen: [],        // { x, y, hr, weg } – nach y geordnet
    zonen: [],               // Sonne, Strasse, Eis – nach y0 geordnet
    schanzen: [],            // { x, y0, y1, b, gross }
    frei: [],                // Flugbahnen, in denen nichts stehen darf
    rand: { a: [0, 0], b: [0, 0] },
    hindAb: 0,
    abschnitt: -1,
    stimmung: 0,
    zerfallen: null,
    teile: [],
    schriften: [],
    ansage: null,
    spur: [],
    cam: { x: 0, y: 0 },
    himmel: 0,
    intro: null,
    beben: 0,
  };

  let shell = null;
  let feld = null;
  let canvas = null;
  let g = null;
  let frame = null;
  let last = 0;
  let voraus = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;
  let rollen = null;
  let grollen = null;
  let knoepfe = null;
  let ersterStart = true;
  // Die Finger (und Tasten), die gerade aufliegen – liegen zwei auf, gilt
  // der zuletzt gekommene (wie beim Slalom).
  const finger = [];
  let ebenen = null;

  // s: Bildpunkte je Einheit; mx: wohin im Bild der Ball quer fällt (die
  // Mitte), by: wohin er hoch fällt.
  const view = { s: 1, dpr: 1, cssW: 0, cssH: 0, frei: 0, mx: 0, by: 0 };

  function clearStep() {
    if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; }
  }

  function stopLoop() {
    if (frame) { window.cancelAnimationFrame(frame); frame = null; }
  }

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  let eisKlang = null;
  function klangAn() {
    rollen = klang()?.kulisse("schneeball.rollen") || null;
    rollen?.setze(0.2);
    rollen?.laut(0.2);
    grollen = klang()?.kulisse("schneeball.lawine") || null;
    grollen?.setze(0.3);
    grollen?.laut(0);
    eisKlang = klang()?.kulisse("schneeball.eis", { laut: 0 }) || null;
    eisKlang?.laut(0);
  }

  // Das Rollen wird mit dem Tempo lauter (in der Luft still, auf dem Eis
  // singen die Kufen statt seiner), das Grollen mit der Nähe der Lawine.
  function klangStellen() {
    const b = state.ball;
    const v = b.v;
    const eis = b.grund === "eis" && !b.luft;
    rollen?.setze(clamp(0.15 + v / 900, 0.15, 0.9));
    rollen?.laut(b.luft || eis ? 0 : clamp(0.1 + v / 1400, 0.1, 0.5));
    eisKlang?.setze(clamp(0.3 + v / 1200, 0.3, 0.9));
    eisKlang?.laut(eis ? 0.45 : 0);
    const nah = clamp(1 - (b.y - lawineY(state.t)) / 900, 0, 1);
    grollen?.setze(clamp(0.2 + nah * 0.7, 0.2, 0.9));
    grollen?.laut(0.08 + 0.55 * nah * nah);
  }

  function klangAus() {
    rollen?.stop();
    grollen?.stop();
    eisKlang?.stop();
    rollen = null;
    grollen = null;
    eisKlang = null;
  }

  // ---------------------------------------------------------------------------
  // Der Weg: Abschnitt um Abschnitt ein Schwung
  // ---------------------------------------------------------------------------
  /*
   * Ein Abschnitt dauert im Plan T_ABSCHNITT Sekunden. In ihm schwingt der Weg
   * weich (eine halbe Kosinuswelle) von xa nach xb. Wie weit, entscheidet,
   * was ein Ball dieser Grösse bei diesem Tempo noch schafft: nie steiler aus
   * der Fallinie als PHI_PLAN, nie enger, als DREH_PLAN seiner Lenkung
   * hergibt. Am Anfang und am Ende jedes Abschnitts zeigt der Weg genau den
   * Hang hinunter – dort stehen die Schanzen.
   *
   *   einstieg   die ersten EINSTIEG Abschnitte: geradeaus, nichts im Weg,
   *              Schneehaufen und die erste kleine Schanze
   *   hang       ein Schwung zwischen Hindernissen, manchmal mit Schanze
   *   tor        geradeaus durch einen Torbogen in einer Mauer – davor die
   *              Sonne (später ein gesalzener Platz), in der er schrumpft
   *   eis        geradeaus über eine Eisfläche – dort lenkt er nicht
   *   schanze    der 8., 32., 56. …: geradeaus über eine grosse Schanze und
   *              den Bach dahinter (ohne Brücke)
   *   bach       der 16., 40. …: ein Bach quer über den Hang, über ihn führt
   *              eine Brücke
   *   steil      der 24., 48. …: Der Hang trägt ihn STEIL-mal so schnell
   */
  const wegLaenge = () => Math.max(0, state.weg.x.length - 1) * DY;
  const BESONDERS = ["schanze", "bach", "steil"];
  const GERADE = ["einstieg", "tor", "eis", "schanze", "bach"];

  function wegWeiter() {
    const W = state.weg;
    const n = state.abschnitte.length;
    // Alle Zahlen eines Abschnitts auf einmal: für den Weg und für das, was
    // um ihn steht. So hängt die Welt nicht daran, wie weit voraus gebaut
    // wird (im Spiel Stück für Stück, beim Zuschauen und in der Prüfung
    // auch in grossen Schritten).
    const z = [];
    for (let i = 0; i < 12; i += 1) z.push(zufall.zahl());
    const zH = [];
    for (let i = 0; i < 220; i += 1) zH.push(zufall.zahl());
    const nr = n + 1;
    const vorher = state.abschnitte[n - 1];
    let art = "hang";
    if (n < EINSTIEG) art = "einstieg";
    else if (nr % 8 === 0) art = BESONDERS[(nr / 8 - 1) % 3];
    else if (vorher?.art === "hang" && nr % 8 !== 7) {
      // Ein Torbogen oder eine Eisfläche – nie zweimal hintereinander und
      // nie gleich vor einem besonderen Abschnitt.
      if (n >= TOR_AB && z[5] < 0.24) art = "tor";
      else if (n >= EIS_AB && z[5] > 0.83) art = "eis";
    }
    const y0 = n ? state.abschnitte[n - 1].y1 : 0;
    const t0 = tRef(y0);
    const k = schwere(t0);
    const vp = vRef(t0);
    const lang = art === "steil" ? 1.5 : art === "bach" || art === "schanze" ? 1.3 : art === "tor" ? 1.35 : 1;
    // Eine kleine Schanze: die erste im letzten Einstieg, danach in manchem
    // Schwung – am Anfang. Dahinter bleibt der Weg gerade, so weit er fliegt
    // (gerade), erst dann schwingt er hinüber.
    const rampe = (art === "einstieg" && n === EINSTIEG - 1) || (art === "hang" && n > EINSTIEG && z[6] < 0.3);
    const vFlug = NAT * vp * tempoFaktor(rRef(y0)) * 1.15;
    const gerade = art === "hang" && rampe ? Math.round((170 + vFlug * luftDauer(vFlug, false)) / DY) * DY : 0;
    const Lschwung = Math.max(300, Math.round((vp * T_ABSCHNITT * lang * (0.85 + 0.3 * z[0])) / DY) * DY);
    const Ly = Lschwung + gerade;
    const r = rRef(y0 + Ly);
    const L = luftBei(tRef(y0 + Ly, t0));
    // Gerechnet wird mit dem Tempo, das der Hang ihm gibt – im Steilhang
    // noch mehr: So eng kann er bei diesem Tempo kurven.
    const v = vp * NAT * tempoFaktor(r) * (art === "steil" ? STEIL : 1);
    const phiPlan = lerp(PHI_PLAN0, PHI_PLAN1, k);
    const om = omegaBei(r) * DREH_PLAN;
    let dxMax = Math.min((2 * Lschwung * Math.tan(phiPlan)) / Math.PI, (2 * om * Lschwung * Lschwung) / (Math.PI * Math.PI * v));
    if (art === "steil") dxMax *= 0.5;
    if (n === 0) W.x.push(0);
    const xa = W.x[W.x.length - 1];
    const grenze = Math.max(40, RAND0 - RAND_WOG - r - L - 30);
    let xb = xa;
    if (art === "hang" || art === "steil") {
      const zuletzt = vorher ? Math.sign(vorher.xb - vorher.xa) : 0;
      let d = z[1] < 0.5 ? -1 : 1;
      // Meist zurück zur anderen Seite; nie über den Rand.
      if (zuletzt && z[2] < 0.72) d = -zuletzt;
      if (xa > grenze * 0.45) d = -1;
      if (xa < -grenze * 0.45) d = 1;
      const anteil = z[4] < 0.1 ? 0.25 : 0.5 + 0.5 * z[3];
      xb = clamp(xa + d * dxMax * anteil, -grenze, grenze);
      // Wer geradeaus rollt, soll es nicht schaffen: Ab dem ersten Riegel
      // schwingt der Weg immer genug, dass einer dazwischen passt.
      if (n === EINSTIEG + 2 && Math.abs(xb - xa) < dxMax * 0.8) xb = clamp(xa + d * dxMax * 0.85, -grenze, grenze);
    }
    const torStufe = art === "tor" ? (z[7] < 0.5 ? 2 : 3) : 0;
    // Die Punkte: von y0 (ohne ihn, er gehört zum vorigen) bis y0 + Ly.
    const i0 = W.x.length;
    const iEnde = Math.round((y0 + Ly) / DY);
    let tt = W.t.length ? W.t[W.t.length - 1] : 0;
    if (n === 0) { W.L.push(luftBei(0)); W.t.push(0); W.vn.push(NAT * vRef(0)); W.nr.push(0); }
    for (let i = i0; i <= iEnde; i += 1) {
      const y = i * DY;
      const u = clamp((y - y0 - gerade) / Lschwung, 0, 1);
      W.x.push(xa + (xb - xa) * (1 - Math.cos(Math.PI * u)) / 2);
      tt = tRef(y, tt);
      W.t.push(tt);
      W.L.push(luftBei(tt));
      W.vn.push(NAT * vRef(tt));
      W.nr.push(n);
    }
    const ab = { nr: n, art, y0, y1: y0 + Ly, xa, xb, Ly, gerade, L, k, t0, zH, rampe, torStufe, gebaut: false };
    state.abschnitte.push(ab);
    // Im Steilhang trägt der Hang schneller – weich hinein und hinaus.
    if (art === "steil") {
      for (let i = i0; i <= iEnde; i += 1) {
        const y = i * DY;
        const w = glatt((y - y0) / 200) * glatt((y0 + Ly - y) / 200);
        W.vn[i] *= 1 + (STEIL - 1) * w;
      }
    }
    return ab;
  }

  // Der Weg bei y (weich zwischen den Punkten) und seine Steigung.
  function wegX(y) {
    const W = state.weg;
    const f = clamp(y / DY, 0, W.x.length - 1);
    const i = Math.floor(f);
    const j = Math.min(W.x.length - 1, i + 1);
    return lerp(W.x[i], W.x[j], f - i);
  }
  function wegWert(feld, y) {
    const W = state.weg;
    const liste = W[feld];
    const f = clamp(y / DY, 0, liste.length - 1);
    const i = Math.floor(f);
    const j = Math.min(liste.length - 1, i + 1);
    return lerp(liste[i], liste[j], f - i);
  }
  // Wie schnell der Hang bei y trägt, und wie schnell der Plan dort ist.
  const vNatBei = (y) => (state.weg.vn.length ? wegWert("vn", y) : NAT * V0);
  const vPlanBei = (y) => vRef(state.weg.t.length ? wegWert("t", y) : 0);
  const abschnittBei = (y) => state.abschnitte[state.weg.nr[clamp(Math.round(y / DY), 0, state.weg.nr.length - 1)]];

  // Der Waldrand: wo der Hang links (-1) und rechts (1) aufhört – weich
  // wogend, aus zwei Phasen je Seite.
  function randBei(y, seite) {
    const p = seite < 0 ? state.rand.a : state.rand.b;
    return seite * (RAND0 - RAND_WOG / 2 + (RAND_WOG / 2) * (0.62 * Math.sin(y / 640 + p[0]) + 0.38 * Math.sin(y / 233 + p[1])));
  }

  // ---------------------------------------------------------------------------
  // Was steht: Hindernisse
  // ---------------------------------------------------------------------------
  /*
   * Jedes Hindernis hat Formen (prims) für den Zusammenstoss und Masse für
   * das Bild. Es passt nur, wenn es dem Weg nirgends näher kommt als ein Ball
   * im Plan dort gross ist plus die Luft (schlauchFrei), keinem anderen
   * Hindernis zu nahe steht und keine Flugbahn und keinen Schneehaufen
   * verstellt. Drei Sorten je Schwung:
   *
   *   Riegel   steht dort, wo der Weg herkam – wer geradeaus rollt, trifft
   *            ihn; nach dem Einstieg in jedem Schwung, der weit genug ist
   *   Zange    steht knapp hinter der Kurve auf der Aussenseite – wer zu
   *            weit hinüberschiesst, trifft sie
   *   Füllung  irgendwo, mit der Zeit dichter
   *
   * Zäune, Schneemänner, Schlitten und Holzstapel walzt ein grosser Ball
   * platt (HART: ab welcher Stufe).
   */
  const ARTEN_ZONE = [
    // bis 90 m: die Alp
    { bis: 9000, w: { tanne: 3, fels: 3, zaun: 2.2, stadel: 1.4, schneemann: 0.8 } },
    // bis 170 m: der Wald über dem Dorf
    { bis: 17000, w: { tanne: 5, fels: 1.4, holz: 1.3, stadel: 1.2, zaun: 1.6, schneemann: 0.6 } },
    // dann das Dorf
    { bis: Infinity, w: { chalet: 3.4, tanne: 1.4, brunnen: 0.7, laterne: 0.8, schneemann: 0.8, schlitten: 0.9, zaun: 1.4, holz: 0.9, stadel: 0.6 } },
  ];

  function artWaehlen(y, z) {
    const zone = ARTEN_ZONE.find((a) => y < a.bis);
    const liste = Object.entries(zone.w);
    let summe = 0;
    liste.forEach(([, w]) => { summe += w; });
    let r = z * summe;
    for (const [name, w] of liste) {
      if (r < w) return name;
      r -= w;
    }
    return liste[0][0];
  }

  // Ein Hindernis der Art art an (x, y) – mit seinen Formen. v: eine Zahl
  // aus dem Zufall für Grösse und Gestalt.
  function hindernisBauen(art, x, y, v, v2, gross = 1) {
    const o = { art, x, y, v, v2, prims: [], minD: Infinity, gezaehlt: false, hart: HART[art] || 0, platt: false };
    if (art === "tanne") {
      o.rv = (55 + 50 * v) * gross;
      o.prims.push(kreis(x, y, o.rv * 0.8));
    } else if (art === "fels") {
      o.rv = (34 + 44 * v) * gross;
      o.prims.push(kreis(x, y, o.rv * 0.92));
    } else if (art === "schneemann") {
      o.rv = 32 + 8 * v;
      o.prims.push(kreis(x, y, o.rv));
    } else if (art === "laterne") {
      o.rv = 10;
      o.prims.push(kreis(x, y, 10));
    } else if (art === "zaun") {
      const l = (180 + 240 * v) * gross;
      const w = (v2 - 0.5) * 0.9;
      o.l = l; o.w = w;
      // Die Enden des Zauns (nicht x1/y1: das ist unten der Rahmen).
      o.ax = x - (Math.cos(w) * l) / 2; o.ay = y - (Math.sin(w) * l) / 2;
      o.bx = x + (Math.cos(w) * l) / 2; o.by = y + (Math.sin(w) * l) / 2;
      o.prims.push(stab(o.ax, o.ay, o.bx, o.by, 7));
      o.rv = l / 2 + 7;
    } else {
      // Rechtecke: Heustadel, Chalet, Holzstapel, Schlitten.
      const masse = {
        stadel: [230 + 70 * v, 170 + 50 * v2],
        chalet: [320 + 110 * v, 250 + 70 * v2],
        holz: [150 + 60 * v, 62 + 16 * v2],
        schlitten: [104, 44],
        brunnen: [170 + 50 * v, 74 + 10 * v2],
      }[art];
      o.b = masse[0] * (art === "chalet" || art === "stadel" ? 1 : gross);
      o.h = masse[1] * (art === "chalet" || art === "stadel" ? 1 : gross);
      o.prims.push(poly([[x - o.b / 2, y - o.h / 2], [x + o.b / 2, y - o.h / 2], [x + o.b / 2, y + o.h / 2], [x - o.b / 2, y + o.h / 2]]));
      o.rv = Math.hypot(o.b, o.h) / 2;
    }
    let x0 = Infinity; let x1 = -Infinity; let y0 = Infinity; let y1 = -Infinity;
    o.prims.forEach((p) => { x0 = Math.min(x0, p.bx0); x1 = Math.max(x1, p.bx1); y0 = Math.min(y0, p.by0); y1 = Math.max(y1, p.by1); });
    o.x0 = x0; o.x1 = x1; o.y0 = y0; o.y1 = y1;
    return o;
  }

  // Kommt das Hindernis dem Weg näher als Ball plus Luft (mal f)? Geprüft
  // an den Punkten des Wegs, die es erreichen könnte.
  // Bis wohin der Weg beim Bauen zählt: das Ende des nächsten Abschnitts –
  // auch wenn schon mehr gebaut ist.
  let bauGrenze = Infinity;
  function schlauchFrei(o, f = 1) {
    const W = state.weg;
    const yMax = Math.min(wegLaenge(), bauGrenze);
    const rand = R_MAX + L0 + 10;
    const a = Math.max(0, Math.floor((o.y0 - rand) / DY));
    const b = Math.min(W.x.length - 1, Math.floor(yMax / DY), Math.ceil((o.y1 + rand) / DY));
    if (o.y1 + 40 > yMax) return false;
    for (let i = a; i <= b; i += 1) {
      const y = i * DY;
      const x = W.x[i];
      if (x < o.x0 - rand || x > o.x1 + rand) continue;
      const frei = rRef(y) + W.L[i] * f;
      if (abstandHindernis(o, x, y) < frei) return false;
    }
    return true;
  }

  // Steht es einem anderen zu nahe (auch dem Waldrand, dem Bach, einer
  // Mauer, einer Flugbahn, einem Schneehaufen)?
  function platzFrei(o, abstand = 26) {
    if (o.x0 < randBei(o.y, -1) + 10 || o.x1 > randBei(o.y, 1) - 10) return false;
    for (const bach of state.baeche) {
      if (o.y1 > bach.y0 - 70 && o.y0 < bach.y1 + 70) return false;
    }
    for (const f of state.frei) {
      if (o.x1 > f.x0 && o.x0 < f.x1 && o.y1 > f.y0 && o.y0 < f.y1) return false;
    }
    // Nichts steht auf dem Eis oder auf der Strasse.
    for (let i = state.zonen.length - 1; i >= 0; i -= 1) {
      const z = state.zonen[i];
      if (z.y1 < o.y0 - 1500) break;
      if (z.art === "sonne" || z.art === "salz") continue;
      if (o.x1 > z.x0 - 30 && o.x0 < z.x1 + 30 && o.y1 > z.y0 - 30 && o.y0 < z.y1 + 30) return false;
    }
    const H = state.schneehaufen;
    for (let i = H.length - 1; i >= 0; i -= 1) {
      const h = H[i];
      if (h.y < o.y0 - 400) break;
      if (abstandHindernis(o, h.x, h.y) < h.hr + R_MAX * 0.8) return false;
    }
    const L = state.hind;
    for (let i = L.length - 1; i >= 0; i -= 1) {
      const p = L[i];
      if (p.y1 < o.y0 - 600) break;
      if (p.x0 > o.x1 + abstand || p.x1 < o.x0 - abstand || p.y0 > o.y1 + abstand || p.y1 < o.y0 - abstand) continue;
      if (p.art === "bach" || p.art === "tor") return false;
      // Genauer: Kreise und Rechtecke mit Abstand.
      for (const q of o.prims) {
        const cx = (q.bx0 + q.bx1) / 2;
        const cy = (q.by0 + q.by1) / 2;
        const rr = Math.max(q.bx1 - q.bx0, q.by1 - q.by0) / 2;
        if (abstandHindernis(p, cx, cy) < rr * (q.k === 0 ? 1 : 0.75) + abstand) return false;
      }
    }
    return true;
  }

  function hindernisEinreihen(o) {
    const L = state.hind;
    let i = L.length;
    while (i > 0 && L[i - 1].y0 > o.y0) i -= 1;
    L.splice(i, 0, o);
  }

  function versuche(art, x, y, z, z2, gross, f = 1) {
    if (abschnittBei(y)?.art === "steil") f = Math.max(f, 1.6);
    const o = hindernisBauen(art, x, y, z, z2, gross);
    if (!platzFrei(o) || !schlauchFrei(o, f)) return null;
    hindernisEinreihen(o);
    return o;
  }

  // Die Hindernisse eines Abschnitts – erst, wenn der Weg bis ans Ende des
  // nächsten steht (sie dürfen über die Grenze ragen). Zuerst, was den Weg
  // selbst betrifft (Schanzen und ihre Flugbahn, Mauer, Bach, Eis), dann
  // Hindernisse, Sonne und Schneehaufen.
  function hindernisseBauen(ab) {
    ab.gebaut = true;
    bauGrenze = state.abschnitte[ab.nr + 1].y1;
    const z = ab.zH;
    let zi = 0;
    const nz = () => z[(zi++) % z.length];
    if (ab.rampe) schanzeBauen(ab.art === "einstieg" ? ab.y0 + ab.Ly * 0.3 : ab.y0 + 30, false);
    if (ab.art === "einstieg") {
      // Im Einstieg steht nur weit weg vom Weg etwas – zum Anschauen. Auf
      // dem Weg liegen die ersten Schneehaufen.
      for (let v = 0; v < 14; v += 1) {
        const y = ab.y0 + nz() * ab.Ly;
        const seite = nz() < 0.5 ? -1 : 1;
        const x = seite * (250 + nz() * (RAND0 - 280));
        versuche(nz() < 0.6 ? "tanne" : "fels", x, y, nz() * 0.7, nz(), 1, 1.05);
      }
      const orte = [[0.6], [0.6], [0.85]][ab.nr] || [];
      orte.forEach((u) => haufenSetzen(wegX(ab.y0 + u * ab.Ly), ab.y0 + u * ab.Ly, 30));
      // Und einer etwas neben dem Weg: Wer ihn will, lenkt.
      if (ab.nr === 1) haufenSetzen(wegX(ab.y0 + 0.3 * ab.Ly) + 150, ab.y0 + 0.3 * ab.Ly, 30);
      dekoBauen(ab);
      return;
    }
    const k = ab.k;
    const r = rRef(ab.y1);
    const dx = ab.xb - ab.xa;
    const d = Math.sign(dx) || (nz() < 0.5 ? -1 : 1);
    if (ab.art === "schanze") grosseSchanzeBauen(ab, nz);
    else if (ab.art === "bach") bachBauen(ab, nz);
    else if (ab.art === "tor") torBauen(ab, nz);
    else if (ab.art === "eis") eisBauen(ab, nz);
    // Die ersten zwei Schwünge nach dem Einstieg sind noch frei: Erst danach
    // stehen Riegel und Zange.
    const frueh = ab.nr < EINSTIEG + 2;
    if ((ab.art === "hang" || ab.art === "steil") && !frueh) {
      // Der Riegel: wo der Weg herkam, gegen Ende des Abschnitts.
      if (Math.abs(dx) > 60) {
        for (let v = 0; v < 6; v += 1) {
          const art = artWaehlen(ab.y0, nz());
          const riegelArt = ["zaun", "laterne", "schlitten"].includes(art) ? "tanne" : art;
          const y = ab.y0 + ab.gerade + (ab.Ly - ab.gerade) * (0.72 + 0.22 * nz());
          const x = ab.xa - d * (10 + 30 * nz()) - d * v * 18;
          if (versuche(riegelArt, x, y, nz() * (1 - v * 0.14), nz(), 1)) break;
        }
      }
      // Die Zange: knapp aussen hinter der Kurve.
      if (nz() < lerp(0.4, 0.9, k)) {
        for (let v = 0; v < 5; v += 1) {
          const art = artWaehlen(ab.y1, nz());
          const zArt = art === "chalet" ? "tanne" : art;
          const o = hindernisBauen(zArt, 0, 0, nz() * 0.7, nz(), 1);
          const halb = (o.x1 - o.x0) / 2;
          const y = ab.y1 + ab.Ly * (nz() - 0.6) * 0.3;
          const x = wegX(y) + d * (rRef(y) + wegWert("L", y) + halb + 6 + v * 16 + 20 * nz());
          if (versuche(zArt, x, y, o.v, o.v2, 1)) break;
        }
      }
    }
    // Sonne mitten im Schwung: wer sie meidet, kurvt; wer durchrollt,
    // schrumpft. Später, auf der Strasse, kommt keiner drum herum.
    if ((ab.art === "hang" || ab.art === "steil") && ab.nr >= SONNE_AB && nz() < lerp(0.3, 0.45, k)) {
      // Vor dem Riegel, damit der nicht auf der Strasse steht.
      const y = ab.y0 + ab.Ly * (0.25 + 0.3 * nz());
      if (y < 11000) {
        const ry = 110 + 90 * nz();
        zoneSetzen({ art: "sonne", x: wegX(y) + (nz() - 0.5) * 160, y, rx: 100 + 70 * nz(), ry });
      } else if (nz() < 0.5) {
        const h = 110 + 40 * nz();
        zoneSetzen({ art: "strasse", y0: y - h / 2, y1: y + h / 2 });
      }
    }
    // Die Füllung – in den geraden Abschnitten dünner.
    const dicht = frueh ? 0.4 : ab.art === "hang" ? 1 : ab.art === "steil" ? 0.6 : 0.45;
    const anzahl = Math.round(lerp(4, 16, k) * (ab.Ly / 500) * dicht);
    let gesetzt = 0;
    for (let v = 0; v < anzahl * 6 && gesetzt < anzahl; v += 1) {
      const y = ab.y0 + nz() * ab.Ly;
      const links = randBei(y, -1);
      const rechts = randBei(y, 1);
      const art = artWaehlen(y, nz());
      const v1 = nz();
      const v2 = nz();
      // Wie breit es ist – grosse Häuser brauchen mehr Abstand zum Weg.
      const probe = hindernisBauen(art, 0, 0, v1, v2, 1);
      const halb = (probe.x1 - probe.x0) / 2;
      // Gern nah am Weg: Dort zählen sie.
      const nah = nz() < 0.6;
      const x = nah
        ? wegX(y) + (nz() < 0.5 ? -1 : 1) * (r + wegWert("L", y) + halb + lerp(12, 4, k) + lerp(150, 90, k) * nz())
        : lerp(links + halb + 20, rechts - halb - 20, nz());
      if (versuche(art, x, y, v1, v2, 1)) gesetzt += 1;
    }
    // Die Schneehaufen: manchmal einer auf dem Weg, dazu welche daneben –
    // wer sie will, muss hinüber.
    if (ab.art === "hang" || ab.art === "steil" || ab.art === "eis") {
      if (nz() < lerp(0.4, 0.2, k)) {
        const u = ab.art === "eis" ? 0.9 : 0.35 + 0.5 * nz();
        haufenSetzen(wegX(ab.y0 + u * ab.Ly), ab.y0 + u * ab.Ly, 28 + 6 * nz());
      }
      const neben = 1 + (nz() < k ? 1 : 0);
      for (let i = 0; i < neben; i += 1) {
        if (nz() > 0.6) continue;
        for (let v = 0; v < 4; v += 1) {
          const y = ab.y0 + ab.Ly * (0.2 + 0.7 * nz());
          const xw = wegX(y);
          const seite = nz() < 0.5 ? -1 : 1;
          const x = xw + seite * (rRef(y) + wegWert("L", y) + 40 + 110 * nz());
          if (haufenSetzen(x, y, 28 + 6 * nz(), xw)) break;
        }
      }
    }
    // Zum Bild: der Waldrand, Spuren im Schnee, Grasbüschel.
    dekoBauen(ab);
  }

  // Ein Schneehaufen an (x, y) mit Halbmesser hr – nur, wo er frei liegt und
  // man vom Weg (bei xw) zu ihm hinüber kommt.
  function haufenSetzen(x, y, hr, xw = x) {
    if (x - hr < randBei(y, -1) + 30 || x + hr > randBei(y, 1) - 30) return false;
    const r = rRef(y);
    for (let i = 0; i <= 6; i += 1) {
      const px = lerp(xw, x, i / 6);
      const L = state.hind;
      for (let j = Math.max(0, L.length - 60); j < L.length; j += 1) {
        const o = L[j];
        if (o.y1 < y - 400 || o.y0 > y + 400) continue;
        if (o.art === "bach" || o.art === "tor") { if (y > o.y0 - 80 && y < o.y1 + 80) return false; continue; }
        if (abstandHindernis(o, px, y) < (i === 6 ? hr + r + 30 : r + 10)) return false;
      }
    }
    for (const s of state.schanzen) {
      if (Math.abs(x - s.x) < s.b / 2 + hr && y > s.y0 - hr - 40 && y < s.y1 + hr + 40) return false;
    }
    // Nicht auf der Strasse, nicht auf dem Eis.
    for (const z of state.zonen) {
      if (z.art !== "strasse" && z.art !== "eis") continue;
      if (x + hr > z.x0 && x - hr < z.x1 && y + hr > z.y0 - 20 && y - hr < z.y1 + 20) return false;
    }
    const H = state.schneehaufen;
    for (let i = H.length - 1; i >= 0 && H[i].y > y - 300; i -= 1) {
      if (Math.hypot(H[i].x - x, H[i].y - y) < hr + H[i].hr + 60) return false;
    }
    const h = { x, y, hr, weg: false, v: hash01(x * 0.37 + y * 0.011) };
    let i = H.length;
    while (i > 0 && H[i - 1].y > y) i -= 1;
    H.splice(i, 0, h);
    return true;
  }

  function zoneSetzen(zone) {
    if (zone.art === "sonne" || zone.art === "salz") { zone.y0 = zone.y - zone.ry; zone.y1 = zone.y + zone.ry; zone.x0 = zone.x - zone.rx; zone.x1 = zone.x + zone.rx; }
    if (zone.art === "strasse") { zone.x0 = -RAND0 - 400; zone.x1 = RAND0 + 400; zone.y = (zone.y0 + zone.y1) / 2; }
    const Z = state.zonen;
    let i = Z.length;
    while (i > 0 && Z[i - 1].y0 > zone.y0) i -= 1;
    Z.splice(i, 0, zone);
    return zone;
  }

  // Eine Schanze bei y auf dem Weg (dort zeigt er den Hang hinunter). Dahinter
  // bleibt die Flugbahn frei – geradeaus, so weit der schnellste fliegt.
  function schanzeBauen(y, gross) {
    const x = wegX(y);
    const rr = rRef(y);
    const L = wegWert("L", y);
    const s = { x, y0: y, y1: y + (gross ? 170 : 110), b: 2 * (rr + L) + (gross ? 140 : 70), gross };
    state.schanzen.push(s);
    const steil = abschnittBei(y)?.art === "steil" ? STEIL : 1;
    const vMax = NAT * vRef(tRef(y)) * tempoFaktor(R_MAX) * steil * 1.3;
    const dMax = vMax * luftDauer(vMax, gross) + rr + 60;
    state.frei.push({ x0: x - (rr + L + 24), x1: x + (rr + L + 24), y0: y - 40, y1: s.y1 + dMax });
    return s;
  }

  /*
   * Die grosse Schanze: geradeaus, ein Viertel in den Abschnitt hinein, und
   * gleich dahinter ein Bach quer über den ganzen Hang, ohne Brücke. Er ist so
   * breit, dass ihn noch überspringt, wer mit zwei Dritteln des Tempos
   * kommt, das der Hang dort gibt – wer vorher zu viel gekurvt hat, nicht.
   */
  function grosseSchanzeBauen(ab, nz) {
    const s = schanzeBauen(ab.y0 + ab.Ly * 0.25, true);
    const rr = rRef(s.y1);
    const vHang = NAT * vRef(tRef(s.y1)) * tempoFaktor(rr);
    const vMuss = 0.66 * vHang;
    const weit = vMuss * luftDauer(vMuss, true);
    // Der Bach beginnt erst, wo auch der grösste Ball nicht mehr an ihn
    // stösst, solange er noch auf der Schanze rollt.
    const luecke = R_MAX + 30;
    const breit = clamp(weit - luecke - rr - 25, 80, 170) * (0.9 + 0.1 * nz());
    const y0 = s.y1 + luecke;
    const y1 = y0 + breit;
    const xc = s.x;
    const bach = { y0, y1, xc, iw: 0, bruecke: false, welle: nz() * TAU, laenge: breit };
    state.baeche.push(bach);
    const WEIT = 2400;
    const o = { art: "bach", x: xc, y: (y0 + y1) / 2, v: 0, v2: 0, prims: [], minD: Infinity, gezaehlt: false, bach, hart: 0 };
    o.prims.push(poly([[xc - WEIT, y0], [xc + WEIT, y0], [xc + WEIT, y1], [xc - WEIT, y1]]));
    o.x0 = xc - WEIT; o.x1 = xc + WEIT; o.y0 = y0; o.y1 = y1;
    o.rv = 0;
    hindernisEinreihen(o);
  }

  /*
   * Der Bach: quer über den ganzen Hang, in der Mitte des Abschnitts (dort
   * führt der Weg geradeaus). Über ihn eine Brücke, innen so breit wie der
   * grösste Ball plus die Luft je Seite, mit Geländern. Wasser und Geländer
   * sind Formen wie alle anderen.
   */
  function bachBauen(ab, nz) {
    const yc = ab.y0 + ab.Ly * (0.45 + 0.1 * nz());
    const breit = lerp(80, 120, ab.k) * (0.9 + 0.2 * nz());
    const xc = wegX(yc);
    // Die Brücke trägt jeden Ball, auch den grössten.
    const iw = R_MAX + Math.max(16, wegWert("L", yc) * 0.85);
    const y0 = yc - breit / 2;
    const y1 = yc + breit / 2;
    const bach = { y0, y1, xc, iw, bruecke: true, welle: nz() * TAU, laenge: breit };
    state.baeche.push(bach);
    const WEIT = 2400;
    const o = { art: "bach", x: xc, y: yc, v: 0, v2: 0, prims: [], minD: Infinity, gezaehlt: false, bach, hart: 0 };
    o.prims.push(poly([[xc - WEIT, y0], [xc - iw - 9, y0], [xc - iw - 9, y1], [xc - WEIT, y1]]));
    o.prims.push(poly([[xc + iw + 9, y0], [xc + WEIT, y0], [xc + WEIT, y1], [xc + iw + 9, y1]]));
    o.prims.push(stab(xc - iw - 5, y0 - 26, xc - iw - 5, y1 + 26, 5));
    o.prims.push(stab(xc + iw + 5, y0 - 26, xc + iw + 5, y1 + 26, 5));
    o.prims.forEach((p) => { p.gelaender = p.k === 1; });
    o.x0 = xc - WEIT; o.x1 = xc + WEIT; o.y0 = y0 - 31; o.y1 = y1 + 31;
    o.rv = 0;
    hindernisEinreihen(o);
  }

  /*
   * Der Torbogen: eine Mauer quer über den Hang, in ihr ein Bogen, durch den
   * nur ein Ball bis zur Stufe des Tors passt (torStufe – der Bogen sagt
   * es). Davor liegt auf dem Weg die Sonne (später ein gesalzener Platz):
   * lang genug, dass auch der grösste Ball darin bis auf die
   * Stufe des Tors schmilzt, wenn er im Plan hindurchrollt. Wer klein genug
   * ist, kann um sie herum.
   */
  function torBauen(ab, nz) {
    const N = ab.torStufe;
    const rMax = stufeBis(N);
    const yT = ab.y0 + ab.Ly * 0.8;
    const xc = wegX(yT);
    const L = wegWert("L", yT);
    const iw = rMax + Math.max(14, L * 0.85) + 4;
    const pfeiler = 20;
    const dicke = 26;
    const WEIT = 2400;
    const o = { art: "tor", x: xc, y: yT, v: nz(), v2: 0, prims: [], minD: Infinity, gezaehlt: false, hart: 0, stufe: N, iw, rMax, pfeiler, dicke };
    o.prims.push(poly([[xc - WEIT, yT - dicke / 2], [xc - iw - pfeiler, yT - dicke / 2], [xc - iw - pfeiler, yT + dicke / 2], [xc - WEIT, yT + dicke / 2]]));
    o.prims.push(poly([[xc + iw + pfeiler, yT - dicke / 2], [xc + WEIT, yT - dicke / 2], [xc + WEIT, yT + dicke / 2], [xc + iw + pfeiler, yT + dicke / 2]]));
    o.prims.push(kreis(xc - iw - pfeiler / 2, yT, pfeiler * 0.9));
    o.prims.push(kreis(xc + iw + pfeiler / 2, yT, pfeiler * 0.9));
    // Der Bogen: Wer grösser ist als die Stufe des Tors, stösst an ihn.
    const bogen = stab(xc - iw, yT, xc + iw, yT, dicke / 2);
    bogen.maxR = rMax;
    o.prims.push(bogen);
    o.x0 = xc - WEIT; o.x1 = xc + WEIT; o.y0 = yT - dicke / 2 - 10; o.y1 = yT + dicke / 2 + 10;
    o.rv = 0;
    hindernisEinreihen(o);
    // Die Sonne davor, über die ganze Länge, die der grösste Ball braucht.
    const vy = NAT * vRef(tRef(yT));
    const lang = ((R_MAX - rMax) / SCHMELZ) * vy * 1.25 + 80;
    const yE = yT - 70;
    zoneSetzen({ art: yT < 11000 ? "sonne" : "salz", x: xc, y: yE - lang / 2, rx: rRef(yT) + L + 60 + 40 * nz(), ry: lang / 2 });
  }

  /*
   * Das Eis: ein zugefrorener Weiher auf dem geraden Weg. Wer gerade drauf
   * rollt, rollt gerade drüber; wer schräg kommt, gleitet schräg weiter –
   * und gleich hinter dem Eis stehen links und rechts Felsen.
   */
  function eisBauen(ab, nz) {
    const y0 = ab.y0 + ab.Ly * 0.16;
    const y1 = ab.y0 + ab.Ly * 0.76;
    const halb = rRef(y1) + ab.L + 70 + 60 * nz();
    const x = ab.xa;
    zoneSetzen({ art: "eis", x, y: (y0 + y1) / 2, x0: x - halb, x1: x + halb, y0, y1 });
    for (const seite of [-1, 1]) {
      for (let v = 0; v < 4; v += 1) {
        const art = nz() < 0.6 ? "fels" : "tanne";
        const o = hindernisBauen(art, 0, 0, nz() * 0.6, nz(), 1);
        const h = (o.x1 - o.x0) / 2;
        const y = y1 + 40 + 100 * nz();
        const xx = x + seite * (rRef(y) + wegWert("L", y) + h + 8 + v * 18 + 24 * nz());
        if (versuche(art, xx, y, o.v, o.v2, 1)) break;
      }
    }
  }

  // Was nur zum Bild gehört: Tannen hinter dem Waldrand, Hasenspuren,
  // Grasbüschel, Steilhangrillen. Ohne den Zufall der Welt (es gehört nicht
  // zur Aufgabe), aus festen Zahlen je Abschnitt.
  function dekoBauen(ab) {
    const z = wuerfel(9173 + ab.nr * 7919 + Math.round(state.rand.a[0] * 1000));
    const D = state.deko;
    for (const seite of [-1, 1]) {
      for (let y = ab.y0; y < ab.y1; y += 70 + 60 * z()) {
        const rnd = randBei(y, seite);
        const tief = z();
        const rv = 60 + 55 * z();
        D.push({ art: "tanne", x: rnd + seite * (rv * 0.55 + tief * 240), y: y + 30 * z(), rv, v: z(), wald: true });
        if (z() < 0.55) D.push({ art: "tanne", x: rnd + seite * (rv * 0.6 + 200 + z() * 260), y: y + 40 * z(), rv: rv * (0.8 + 0.4 * z()), v: z(), wald: true });
        if (ab.y0 > 17000 && z() < 0.12) D.push({ art: "chalet", x: rnd + seite * 420, y, b: 420, h: 320, v: z(), v2: z(), wald: true });
      }
    }
    // Hasenspuren: eine Folge von Sprüngen schräg über den Hang.
    if (z() < 0.55) {
      const n = 10 + Math.floor(z() * 14);
      let x = lerp(-RAND0, RAND0, z());
      let y = ab.y0 + z() * ab.Ly;
      const w = (z() - 0.5) * 2.6;
      const pkt = [];
      for (let i = 0; i < n; i += 1) {
        pkt.push([x, y]);
        x += Math.cos(w) * 42;
        y += Math.sin(w) * 42 + 10;
      }
      D.push({ art: "hase", pkt, x: pkt[0][0], y: pkt[0][1], y1: y });
    }
    // Grasbüschel auf der Alp, Rillen im Steilhang.
    if (ab.y0 < 9000) {
      for (let i = 0; i < 4; i += 1) if (z() < 0.6) D.push({ art: "gras", x: lerp(-RAND0, RAND0, z()), y: ab.y0 + z() * ab.Ly, v: z() });
    }
    if (ab.art === "steil") {
      for (let i = 0; i < 9; i += 1) D.push({ art: "rille", x: lerp(-RAND0 + 60, RAND0 - 60, z()), y: ab.y0 + 60, y1: ab.y1 - 60, v: z() });
    }
    D.sort((a, b) => a.y - b.y);
  }

  // Oben am Start: eine Alphütte, ein Wegweiser und Tannen – nur Bild, der
  // Ball rollt ja davon weg.
  function startDeko() {
    const D = state.deko;
    D.push({ art: "chalet", x: -190, y: -360, b: 280, h: 220, v: 0.3, v2: 0.6, wald: true });
    D.push({ art: "tanne", x: 190, y: -380, rv: 92, v: 0.2, wald: true });
    D.push({ art: "tanne", x: 300, y: -250, rv: 70, v: 0.6, wald: true });
    D.push({ art: "tanne", x: -420, y: -120, rv: 80, v: 0.8, wald: true });
    D.push({ art: "schneemann", x: 140, y: -140, rv: 34, v: 0.5, wald: true });
    D.push({ art: "schlitten", x: -120, y: -170, b: 104, h: 44, v: 0.1, wald: true });
    D.sort((a, c) => a.y - c.y);
  }

  function planBis(y, mal = 40) {
    for (let i = 0; i < mal && wegLaenge() < y + 2000; i += 1) wegWeiter();
    const A = state.abschnitte;
    for (let i = 0; i < A.length - 1; i += 1) if (!A[i].gebaut) hindernisseBauen(A[i]);
  }

  function weltNeu() {
    state.weg = { x: [], L: [], t: [], vn: [], nr: [] };
    state.abschnitte = [];
    state.hind = [];
    state.deko = [];
    state.baeche = [];
    state.schneehaufen = [];
    state.zonen = [];
    state.schanzen = [];
    state.frei = [];
    state.hindAb = 0;
    state.abschnitt = -1;
    state.stimmung = 0;
    state.rand = { a: [zufall.zahl() * TAU, zufall.zahl() * TAU], b: [zufall.zahl() * TAU, zufall.zahl() * TAU] };
    startDeko();
    planBis(2400);
  }

  // Die Welt als Text – für die Prüfung, dass in einem Turnier alle
  // dieselbe bekommen.
  function kursText(bis = 60) {
    const yB = sRef(bis) * 1.3;
    planBis(yB + 400, 400);
    const ab = state.abschnitte.filter((a) => a.y0 < yB).map((a) => `${a.art.slice(0, 2)}${Math.round(a.xa)}>${Math.round(a.xb)}${a.rampe ? "^" : ""}${a.torStufe || ""}`);
    const hind = state.hind.filter((o) => o.y < yB).map((o) => `${o.art.slice(0, 2)}${Math.round(o.x)}/${Math.round(o.y)}`);
    const haufen = state.schneehaufen.filter((h) => h.y < yB).map((h) => `${Math.round(h.x)}/${Math.round(h.y)}`);
    const zonen = state.zonen.filter((z) => z.y0 < yB).map((z) => `${z.art[0]}${Math.round(z.y0)}`);
    return `${ab.join(",")} | ${hind.join(",")} | ${haufen.join(",")} | ${zonen.join(",")}`;
  }

  // ---------------------------------------------------------------------------
  // Was der Ball trifft
  // ---------------------------------------------------------------------------
  // Trifft ein Ball mit Halbmesser r an (x, y) zur Zeit t etwas? Dann was.
  // Was er plattwalzen kann (seine Stufe reicht), kommt als { platt: o }
  // zurück. Durch einen Bogen passt, wer klein genug ist. In der Luft (luft)
  // trifft er nur den Waldrand und die Lawine. Nebenher merkt sich jedes
  // Hindernis, wie knapp er an ihm vorbeikam.
  function trifft(x, y, t, r, merken = false, luft = false) {
    if (x - r < randBei(y, -1) || x + r > randBei(y, 1)) return { art: "wald" };
    if (y - r * 0.3 < lawineY(t)) return { art: "lawine" };
    if (luft) return null;
    const stufe = stufeBei(r);
    const L = state.hind;
    while (state.hindAb < L.length && L[state.hindAb].y1 < y - r - 400) state.hindAb += 1;
    for (let i = state.hindAb; i < L.length; i += 1) {
      const o = L[i];
      if (o.y0 > y + r + 60) break;
      if (o.platt) continue;
      if (o.x0 > x + r + 60 || o.x1 < x - r - 60 || o.y1 < y - r - 60) continue;
      for (let j = 0; j < o.prims.length; j += 1) {
        const p = o.prims[j];
        if (p.maxR !== undefined && r <= p.maxR) continue;
        if (p.bx0 > x + r + 60 || p.bx1 < x - r - 60 || p.by0 > y + r + 60 || p.by1 < y - r - 60) continue;
        const d = abstandForm(p, x, y) - r;
        if (d < 0) {
          if (o.hart && stufe >= o.hart) return { art: "platt", platt: o };
          return { art: p.gelaender ? "gelaender" : p.maxR !== undefined ? "bogen" : o.art, o };
        }
        if (merken && d < o.minD && !(o.hart && stufe >= o.hart)) o.minD = d;
      }
    }
    return null;
  }

  // Worauf er rollt: Eis, Sonne, Strasse – oder Schnee (null).
  let zoneAb = 0;
  function zoneBei(x, y) {
    const Z = state.zonen;
    while (zoneAb > 0 && Z[zoneAb - 1].y1 > y - 2000) zoneAb -= 1;
    while (zoneAb < Z.length && Z[zoneAb].y1 < y - 2000) zoneAb += 1;
    for (let i = zoneAb; i < Z.length; i += 1) {
      const z = Z[i];
      if (z.y0 > y) break;
      if (y > z.y1 || x < z.x0 || x > z.x1) continue;
      if (z.art === "sonne" || z.art === "salz") {
        const dx = (x - z.x) / z.rx;
        const dy = (y - z.y) / z.ry;
        if (dx * dx + dy * dy > 1) continue;
      }
      return z.art;
    }
    return null;
  }

  // Ist er an etwas haarscharf vorbei? Gezählt wird, sobald es hinter ihm
  // liegt.
  function knappPruefen() {
    const b = state.ball;
    const L = state.hind;
    for (let i = state.hindAb; i < L.length; i += 1) {
      const o = L[i];
      if (o.y0 > b.y) break;
      if (o.gezaehlt || o.y1 + b.r > b.y) continue;
      o.gezaehlt = true;
      if (o.minD < KNAPP && !o.platt) {
        state.knappe += 1;
        state.serie = state.t - state.serieZeit < 3 ? state.serie + 1 : 1;
        state.serieZeit = state.t;
        schrift(state.serie > 1 ? `Haarscharf ×${state.serie}` : "Haarscharf!", "#fff4c8", 24, 1.1);
        klang()?.ton?.("schneeball.knapp", { laut: 0.55, hoehe: 1 + 0.08 * Math.min(6, state.serie) });
        kids()?.vibrate?.(6);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  function buildPlatz() {
    const platz = shell.el("div", "sn-platz");
    feld = shell.el("div", "sn-feld");
    canvas = document.createElement("canvas");
    canvas.className = "sn-canvas";
    canvas.setAttribute("aria-hidden", "true");
    feld.append(canvas);
    g = canvas.getContext("2d");

    // Die zwei Knöpfe unten links und rechts, wie beim Slalom. Gedrückt wird
    // die ganze Hälfte des Bildes – die Knöpfe zeigen nur, wo, und leuchten,
    // solange ein Finger darauf liegt. Vor dem ersten Druck pulsieren sie.
    knoepfe = shell.el("div", "sn-tipp");
    knoepfe.setAttribute("aria-hidden", "true");
    const ns = "http://www.w3.org/2000/svg";
    [-1, 1].forEach((seite) => {
      const knopf = shell.el("span", `sn-knopf ${seite < 0 ? "sn-knopf-l" : "sn-knopf-r"}`);
      const svg = document.createElementNS(ns, "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      const pfeil = document.createElementNS(ns, "path");
      pfeil.setAttribute("d", seite < 0 ? "M14.5 5.5 8 12l6.5 6.5" : "M9.5 5.5 16 12l-6.5 6.5");
      pfeil.setAttribute("fill", "none");
      pfeil.setAttribute("stroke", "currentColor");
      pfeil.setAttribute("stroke-width", "3");
      pfeil.setAttribute("stroke-linecap", "round");
      pfeil.setAttribute("stroke-linejoin", "round");
      svg.append(pfeil);
      knopf.append(svg);
      knoepfe.append(knopf);
    });
    feld.append(knoepfe);
    platz.append(feld);
    return platz;
  }

  /*
   * Der Massstab: Voraus sieht man auf jedem Gerät VORNE, zurück mindestens
   * HINTEN, quer mindestens SEITE je Seite. Der Ball liegt so, dass VORNE
   * genau bis an den unteren Rand reicht – hochkant bleibt dahinter viel
   * Hang, und man sieht die Lawine kommen.
   */
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth);
    const cssH = Math.max(80, feld.clientHeight);
    const dpr = shellApi.bildpunkte(cssW, cssH, 2);
    const frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return;
    view.cssW = cssW;
    view.cssH = cssH;
    view.dpr = dpr;
    view.frei = frei;
    view.s = Math.min(cssW / (2 * SEITE), (cssH - frei - 8) / (VORNE + HINTEN));
    view.mx = cssW / 2;
    view.by = cssH - 8 - VORNE * view.s;
    const pw = Math.round(cssW * dpr);
    const ph = Math.round(cssH * dpr);
    if (canvas.width !== pw) canvas.width = pw;
    if (canvas.height !== ph) canvas.height = ph;
    ebenenNeu();
    if (!frame) zeichnen();
  }

  const bildX = (x) => view.mx + (x - state.cam.x) * view.s;
  const bildY = (y) => view.by + (y - state.cam.y) * view.s;

  // ---------------------------------------------------------------------------
  // Vorgemaltes
  // ---------------------------------------------------------------------------
  function leinwand(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  }

  function ebenenNeu() {
    ebenen = { sprites: new Map(), kacheln: [], puff: [], schein: null, ball: null, nebel: null };
  }

  // Ein Sprite: einmal gemalt, in Zentimetern um die Mitte (ext je Seite,
  // Schatten eingeschlossen), danach nur noch aufgelegt.
  function sprite(key, ext, malen) {
    let s = ebenen.sprites.get(key);
    if (s) return s;
    const S = view.s * view.dpr;
    const px = Math.ceil(ext * 2 * S) + 4;
    const c = leinwand(px, px);
    const k = c.getContext("2d");
    k.setTransform(S, 0, 0, S, px / 2, px / 2);
    malen(k);
    s = { c, halb: px / 2 / view.dpr };
    ebenen.sprites.set(key, s);
    return s;
  }

  function stimmungsFarben(i) {
    return STIMMUNGEN[i];
  }

  // Ein Stern: n Spitzen zwischen ra und ri, gedreht um rot.
  function stern(k, ra, ri, n, rot, wackel = null) {
    k.beginPath();
    for (let i = 0; i < n * 2; i += 1) {
      const a = rot + (i / (n * 2)) * TAU;
      const rr = (i % 2 ? ri : ra) * (wackel ? 0.9 + 0.2 * wackel(i) : 1);
      const x = Math.cos(a) * rr;
      const y = Math.sin(a) * rr;
      if (i) k.lineTo(x, y); else k.moveTo(x, y);
    }
    k.closePath();
  }

  // Der Schatten eines runden Dings: eine Ellipse, nach rechts unten
  // gezogen.
  function schattenRund(k, r, st, h = 1) {
    const lang = st.lang * h;
    k.save();
    k.translate(SONNE.x * r * lang * 0.7, SONNE.y * r * lang * 0.7);
    k.rotate(Math.atan2(SONNE.y, SONNE.x));
    k.fillStyle = rgba(st.schatten, st.schattenA);
    k.beginPath();
    k.ellipse(0, 0, r * (1 + lang * 0.55), r * 0.9, 0, 0, TAU);
    k.fill();
    k.restore();
  }

  function malTanne(k, o, st) {
    const R = o.rv;
    const z = wuerfel(Math.round(o.v * 1e6) + 17);
    schattenRund(k, R * 0.85, st, 1.35);
    const rot = z() * TAU;
    const dunkel = mix3(st.nadel, [0, 0, 0], 0.4);
    // Der Rand: eine dunkle Silhouette mit vielen Spitzen.
    k.fillStyle = rgb(dunkel);
    stern(k, R, R * 0.74, 17, rot, () => z());
    k.fill();
    const schichten = 5;
    k.lineCap = "round";
    for (let l = 0; l < schichten; l += 1) {
      const rr = R * (0.93 - l * 0.17);
      const n = 15 - l * 2;
      const r0 = rot + l * 0.41;
      const ft = l / (schichten - 1);
      const zacken = [];
      for (let i = 0; i < n * 2; i += 1) zacken.push(z());
      const wackel = (i) => zacken[i % zacken.length];
      // Der Schatten dieser Schicht auf der darunter.
      k.save();
      k.translate(SONNE.x * rr * 0.08, SONNE.y * rr * 0.08);
      k.fillStyle = rgba(mix3(st.nadel, [0, 0, 0], 0.55), 0.6);
      stern(k, rr, rr * 0.7, n, r0, wackel);
      k.fill();
      k.restore();
      const gr = k.createLinearGradient(-rr, -rr * 0.8, rr * 0.8, rr * 0.9);
      gr.addColorStop(0, rgb(mix3(st.nadelHell, st.licht, 0.06 + 0.12 * ft)));
      gr.addColorStop(1, rgb(mix3(st.nadel, [0, 0, 0], 0.18)));
      k.fillStyle = gr;
      stern(k, rr, rr * 0.7, n, r0, wackel);
      k.fill();
      // Schnee liegt in Streifen auf den Ästen – zur Sonne hin mehr.
      for (let i = 0; i < n; i += 1) {
        const a = r0 + (i / n) * TAU;
        const licht = -(Math.cos(a) * SONNE.x + Math.sin(a) * SONNE.y);
        if (licht < -0.25 && z() < 0.7) continue;
        const hell = clamp(0.4 + licht * 0.6, 0, 1);
        k.strokeStyle = rgba(mix3(st.schneeTief, mix3(st.schnee, st.licht, 0.5), hell), 0.95);
        k.lineWidth = rr * (0.07 + 0.05 * z());
        const a0 = rr * (0.32 + 0.18 * z());
        const a1 = rr * (0.74 + 0.1 * z());
        const knick = (z() - 0.5) * 0.12;
        k.beginPath();
        k.moveTo(Math.cos(a) * a0, Math.sin(a) * a0);
        k.lineTo(Math.cos(a + knick) * a1, Math.sin(a + knick) * a1);
        k.stroke();
        if (z() < 0.5) {
          k.lineWidth *= 0.6;
          const b0 = a0 + (a1 - a0) * 0.5;
          const seite = z() < 0.5 ? -0.32 : 0.32;
          k.beginPath();
          k.moveTo(Math.cos(a + knick) * b0, Math.sin(a + knick) * b0);
          k.lineTo(Math.cos(a + seite) * (a1 * 0.92), Math.sin(a + seite) * (a1 * 0.92));
          k.stroke();
        }
      }
    }
    // Die Spitze: ein Häubchen Schnee.
    k.fillStyle = rgb(mix3(st.schnee, st.licht, 0.45));
    k.beginPath();
    k.arc(-R * 0.03, -R * 0.03, R * 0.09, 0, TAU);
    k.fill();
  }

  function malFels(k, o, st) {
    const R = o.rv;
    const z = wuerfel(Math.round(o.v * 1e6) + 5);
    schattenRund(k, R * 0.95, st, 0.65);
    // Ein unregelmässiger Umriss, weich durch die Mitten der Kanten gezogen.
    const n = 13;
    const pts = [];
    let rr = R * 0.9;
    for (let i = 0; i < n; i += 1) {
      const a = (i / n) * TAU + (z() - 0.5) * 0.25;
      rr = clamp(rr + (z() - 0.5) * R * 0.28, R * 0.72, R * 1.06);
      pts.push([Math.cos(a) * rr, Math.sin(a) * rr * 0.86]);
    }
    const pfad = (f, dx, dy) => {
      k.beginPath();
      for (let i = 0; i <= n; i += 1) {
        const p = pts[i % n];
        const q = pts[(i + 1) % n];
        const mx = ((p[0] + q[0]) / 2) * f + dx;
        const my = ((p[1] + q[1]) / 2) * f + dy;
        if (i === 0) k.moveTo(mx, my); else k.quadraticCurveTo(p[0] * f + dx, p[1] * f + dy, mx, my);
      }
      k.closePath();
    };
    const gr = k.createLinearGradient(-R, -R, R * 0.8, R);
    gr.addColorStop(0, rgb(mix3(st.stein, st.licht, 0.3)));
    gr.addColorStop(0.55, rgb(st.stein));
    gr.addColorStop(1, rgb(mix3(st.stein, [0, 0, 0], 0.5)));
    k.fillStyle = gr;
    pfad(1, 0, 0);
    k.fill();
    // Kanten und Risse.
    k.strokeStyle = rgba(mix3(st.stein, [0, 0, 0], 0.65), 0.55);
    k.lineWidth = Math.max(1.5, R * 0.035);
    k.beginPath();
    for (let j = 0; j < 3; j += 1) {
      const a = z() * TAU;
      const l = R * (0.3 + 0.4 * z());
      k.moveTo(Math.cos(a) * R * 0.15, Math.sin(a) * R * 0.15);
      k.lineTo(Math.cos(a + 0.3) * l, Math.sin(a + 0.3) * l * 0.86);
    }
    k.stroke();
    // Schnee liegt obenauf, zur Sonne hin, in zwei Lagen.
    k.fillStyle = rgb(mix3(st.schneeTief, st.licht, 0.2));
    pfad(0.74, -R * 0.08, -R * 0.1);
    k.fill();
    k.fillStyle = rgb(mix3(st.schnee, st.licht, 0.35));
    pfad(0.6, -R * 0.14, -R * 0.15);
    k.fill();
  }

  // Ein Dach von oben, ein Stück Wand davor (sie zeigt zum Betrachter).
  function malHaus(k, o, st, fenster) {
    const B = o.b;
    const H = o.h;
    const nacht = st.nacht;
    const ueber = 16;
    const wandH = H * 0.42;
    // Schatten des Hauses.
    k.fillStyle = rgba(st.schatten, st.schattenA);
    const sl = st.lang * 60;
    k.beginPath();
    k.moveTo(B / 2 + ueber, -H / 2);
    k.lineTo(B / 2 + ueber + SONNE.x * sl * 1.6, -H / 2 + SONNE.y * sl);
    k.lineTo(B / 2 + ueber + SONNE.x * sl * 1.6, H / 2 + wandH + SONNE.y * sl);
    k.lineTo(-B / 2, H / 2 + wandH + SONNE.y * sl * 0.6);
    k.lineTo(-B / 2, H / 2 + wandH);
    k.closePath();
    k.fill();
    // Die Wand vorn: Holz, Fenster, Tür.
    const holz = mix3(st.holz, [0, 0, 0], fenster ? 0.05 : 0.2);
    k.fillStyle = rgb(holz);
    k.fillRect(-B / 2, H / 2 - 4, B, wandH + 4);
    k.strokeStyle = rgba(mix3(holz, [0, 0, 0], 0.45), 0.6);
    k.lineWidth = 2;
    for (let y = H / 2 + 12; y < H / 2 + wandH; y += 14) {
      k.beginPath();
      k.moveTo(-B / 2, y);
      k.lineTo(B / 2, y);
      k.stroke();
    }
    // Ein Sockel aus Stein.
    k.fillStyle = rgb(mix3(st.stein, [0, 0, 0], 0.2));
    k.fillRect(-B / 2, H / 2 + wandH - 18, B, 18);
    if (fenster) {
      const n = Math.max(2, Math.round(B / 140));
      for (let i = 0; i < n; i += 1) {
        const x = -B / 2 + ((i + 0.5) / n) * B;
        const w = 46;
        const h = wandH * 0.42;
        const y = H / 2 + wandH * 0.22;
        if (i === Math.floor(n / 2) && n > 2) {
          // Die Tür, mit einem Kranz.
          k.fillStyle = rgb(mix3(holz, [0, 0, 0], 0.35));
          k.fillRect(x - 22, H / 2 + wandH * 0.2, 44, wandH * 0.62);
          k.strokeStyle = "rgb(40, 110, 60)";
          k.lineWidth = 5;
          k.beginPath();
          k.arc(x, H / 2 + wandH * 0.38, 9, 0, TAU);
          k.stroke();
          continue;
        }
        // Läden, Fensterkreuz, Licht.
        k.fillStyle = "rgb(150, 40, 36)";
        k.fillRect(x - w / 2 - 14, y, 12, h);
        k.fillRect(x + w / 2 + 2, y, 12, h);
        const an = clamp(nacht * 1.4 - 0.1, 0, 1);
        k.fillStyle = rgb(mix3([60, 78, 110], [255, 206, 120], an));
        k.fillRect(x - w / 2, y, w, h);
        if (an > 0.05) {
          const glanz = k.createRadialGradient(x, y + h / 2, 2, x, y + h / 2, w * 1.3);
          glanz.addColorStop(0, `rgba(255, 210, 130, ${0.55 * an})`);
          glanz.addColorStop(1, "rgba(255, 210, 130, 0)");
          k.fillStyle = glanz;
          k.fillRect(x - w * 1.4, y - w, w * 2.8, h + w * 2);
        }
        k.strokeStyle = rgb(mix3(holz, [255, 255, 255], 0.5));
        k.lineWidth = 3;
        k.strokeRect(x - w / 2, y, w, h);
        k.beginPath();
        k.moveTo(x, y);
        k.lineTo(x, y + h);
        k.moveTo(x - w / 2, y + h / 2);
        k.lineTo(x + w / 2, y + h / 2);
        k.stroke();
        // Schnee auf dem Sims.
        k.fillStyle = rgb(st.schnee);
        k.fillRect(x - w / 2 - 4, y + h - 2, w + 8, 6);
      }
    } else {
      // Der Stadel: ein grosses Tor.
      k.fillStyle = rgb(mix3(holz, [0, 0, 0], 0.4));
      k.fillRect(-B * 0.16, H / 2 + wandH * 0.18, B * 0.32, wandH * 0.8);
      k.strokeStyle = rgba(mix3(holz, [255, 255, 255], 0.3), 0.6);
      k.lineWidth = 3;
      k.beginPath();
      k.moveTo(-B * 0.16, H / 2 + wandH * 0.18);
      k.lineTo(B * 0.16, H / 2 + wandH * 0.98);
      k.moveTo(B * 0.16, H / 2 + wandH * 0.18);
      k.lineTo(-B * 0.16, H / 2 + wandH * 0.98);
      k.stroke();
    }
    // Das Dach: zwei Hälften, die obere im Licht. Schnee darauf, der Rand
    // aus Holz.
    k.fillStyle = rgb(mix3(holz, [0, 0, 0], 0.12));
    k.fillRect(-B / 2 - ueber, -H / 2 - ueber, B + 2 * ueber, H + 2 * ueber);
    const oben = k.createLinearGradient(0, -H / 2, 0, 0);
    oben.addColorStop(0, rgb(mix3(st.schnee, st.licht, 0.45)));
    oben.addColorStop(1, rgb(mix3(st.schnee, st.licht, 0.2)));
    k.fillStyle = oben;
    k.fillRect(-B / 2 - ueber + 5, -H / 2 - ueber + 5, B + 2 * ueber - 10, H / 2 + ueber - 5);
    const unten = k.createLinearGradient(0, 0, 0, H / 2);
    unten.addColorStop(0, rgb(st.schneeTief));
    unten.addColorStop(1, rgb(mix3(st.schneeTief, st.schatten, 0.35)));
    k.fillStyle = unten;
    k.fillRect(-B / 2 - ueber + 5, 0, B + 2 * ueber - 10, H / 2 + ueber - 5);
    // Körnung im Schnee auf dem Dach.
    const z = wuerfel(Math.round(B * 7 + H * 13));
    for (let i = 0; i < (B * H) / 900; i += 1) {
      const x = -B / 2 - ueber + 8 + z() * (B + 2 * ueber - 16);
      const y = -H / 2 - ueber + 8 + z() * (H + 2 * ueber - 16);
      const hell = z() < 0.5;
      k.fillStyle = hell ? rgba(mix3(st.schnee, st.licht, 0.7), 0.7) : rgba(mix3(st.schneeTief, st.schatten, 0.3), 0.35);
      k.beginPath();
      k.ellipse(x, y, 3 + z() * 7, 1.5 + z() * 3, 0, 0, TAU);
      k.fill();
    }
    // Der First: ein Wulst Schnee, oben im Licht, unten im Schatten.
    k.fillStyle = rgb(mix3(st.schnee, st.licht, 0.6));
    k.fillRect(-B / 2 - ueber + 5, -7, B + 2 * ueber - 10, 7);
    k.fillStyle = rgb(mix3(st.schneeTief, st.schatten, 0.35));
    k.fillRect(-B / 2 - ueber + 5, 0, B + 2 * ueber - 10, 5);
    // An den Giebeln schaut das Holz hervor.
    k.fillStyle = rgb(mix3(holz, [0, 0, 0], 0.15));
    k.fillRect(-B / 2 - ueber, -H / 2 - ueber, 7, H + 2 * ueber);
    k.fillRect(B / 2 + ueber - 7, -H / 2 - ueber, 7, H + 2 * ueber);
    // Schnee hängt über die Traufe, in weichen Wülsten.
    k.fillStyle = rgb(mix3(st.schneeTief, st.schatten, 0.2));
    for (let x = -B / 2 - ueber + 8; x < B / 2 + ueber - 8; x += 26) {
      k.beginPath();
      k.ellipse(x + 13, H / 2 + ueber - 2, 15, 7 + 3 * hash01(x * 0.3), 0, 0, Math.PI);
      k.fill();
    }
    // Wächten auf dem Dach: weiche Wellen im Schnee.
    k.strokeStyle = rgba(mix3(st.schnee, st.licht, 0.6), 0.7);
    k.lineWidth = 2.5;
    for (let j = 0; j < 3; j += 1) {
      const y = -H / 2 + (j + 0.6) * (H / 2) / 3.2;
      k.beginPath();
      for (let x = -B / 2; x <= B / 2; x += 20) {
        const yy = y + Math.sin(x * 0.03 + j * 2 + o.v * 9) * 4;
        if (x === -B / 2) k.moveTo(x, yy); else k.lineTo(x, yy);
      }
      k.stroke();
    }
    // Eiszapfen an der Traufe.
    k.fillStyle = rgba(mix3(st.licht, [200, 230, 255], 0.5), 0.85);
    for (let x = -B / 2 - ueber + 14; x < B / 2 + ueber - 10; x += 22 + hash01(x) * 18) {
      const l = 8 + hash01(x * 1.7) * 18;
      k.beginPath();
      k.moveTo(x - 4, H / 2 + ueber);
      k.lineTo(x + 4, H / 2 + ueber);
      k.lineTo(x, H / 2 + ueber + l);
      k.closePath();
      k.fill();
    }
    if (fenster) {
      // Der Kamin.
      const kx = B * (0.2 - 0.4 * o.v2);
      const ky = -H * 0.25;
      k.fillStyle = rgb(mix3(st.stein, [0, 0, 0], 0.15));
      k.fillRect(kx - 18, ky - 18, 36, 36);
      k.fillStyle = "rgb(30, 26, 30)";
      k.fillRect(kx - 10, ky - 10, 20, 20);
      k.fillStyle = rgb(st.schnee);
      k.fillRect(kx - 20, ky - 22, 40, 8);
    }
  }

  // Ein Dorfbrunnen: ein langer Trog aus Stein, Eis darin, am einen Ende
  // der Stock mit dem Rohr.
  function malBrunnen(k, o, st) {
    const B = o.b;
    const H = o.h;
    const sl = st.lang * 36;
    k.fillStyle = rgba(st.schatten, st.schattenA);
    k.beginPath();
    k.moveTo(-B / 2, H / 2);
    k.lineTo(B / 2, -H / 2);
    k.lineTo(B / 2 + SONNE.x * sl * 1.6, -H / 2 + SONNE.y * sl);
    k.lineTo(B / 2 + SONNE.x * sl * 1.6, H / 2 + SONNE.y * sl);
    k.lineTo(-B / 2 + SONNE.x * sl, H / 2 + SONNE.y * sl);
    k.closePath();
    k.fill();
    const stein = mix3(st.stein, st.licht, 0.12);
    const gr = k.createLinearGradient(0, -H / 2, 0, H / 2);
    gr.addColorStop(0, rgb(mix3(stein, [255, 255, 255], 0.15)));
    gr.addColorStop(1, rgb(mix3(stein, [0, 0, 0], 0.3)));
    k.fillStyle = gr;
    k.fillRect(-B / 2, -H / 2, B, H);
    // Das Eis im Trog.
    const eis = k.createLinearGradient(-B / 2, -H / 2, B / 2, H / 2);
    eis.addColorStop(0, rgb(mix3(st.wasser, [235, 248, 255], 0.7)));
    eis.addColorStop(1, rgb(mix3(st.wasser, [235, 248, 255], 0.3)));
    k.fillStyle = eis;
    k.fillRect(-B / 2 + 12, -H / 2 + 12, B - 24, H - 24);
    k.strokeStyle = "rgba(255, 255, 255, 0.6)";
    k.lineWidth = 1.5;
    k.beginPath();
    k.moveTo(-B * 0.3, -H * 0.2);
    k.lineTo(-B * 0.05, H * 0.1);
    k.lineTo(B * 0.2, -H * 0.15);
    k.moveTo(-B * 0.05, H * 0.1);
    k.lineTo(B * 0.02, H * 0.3);
    k.stroke();
    // Schnee auf dem Rand.
    k.fillStyle = rgb(mix3(st.schnee, st.licht, 0.35));
    k.fillRect(-B / 2 - 2, -H / 2 - 4, B + 4, 12);
    k.fillRect(-B / 2 - 2, -H / 2, 12, H * 0.7);
    // Der Brunnenstock mit Rohr und Eiszapfen.
    const sx = B / 2 - 20;
    k.fillStyle = rgb(mix3(stein, [0, 0, 0], 0.2));
    k.fillRect(sx - 18, -H / 2 - 30, 36, 40);
    k.fillStyle = rgb(mix3(st.schnee, st.licht, 0.4));
    k.fillRect(sx - 20, -H / 2 - 36, 40, 10);
    k.fillStyle = "rgb(60, 62, 70)";
    k.fillRect(sx - 4, -H / 2 + 4, 8, 26);
    k.fillStyle = "rgba(220, 240, 255, 0.85)";
    k.beginPath();
    k.moveTo(sx - 4, -H / 2 + 30);
    k.lineTo(sx + 4, -H / 2 + 30);
    k.lineTo(sx, -H / 2 + 46);
    k.closePath();
    k.fill();
  }

  function malSchneemann(k, o, st) {
    const R = o.rv;
    schattenRund(k, R, st, 1.1);
    const kugel = (x, y, r) => {
      const gr = k.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
      gr.addColorStop(0, rgb(mix3(st.schnee, st.licht, 0.6)));
      gr.addColorStop(1, rgb(mix3(st.schneeTief, st.schatten, 0.25)));
      k.fillStyle = gr;
      k.beginPath();
      k.arc(x, y, r, 0, TAU);
      k.fill();
    };
    kugel(0, 0, R);
    // Arme: Äste.
    k.strokeStyle = rgb(mix3(st.holz, [0, 0, 0], 0.3));
    k.lineWidth = 3;
    k.beginPath();
    k.moveTo(-R * 0.6, -R * 0.3);
    k.lineTo(-R * 1.25, -R * 0.55);
    k.lineTo(-R * 1.4, -R * 0.75);
    k.moveTo(R * 0.6, -R * 0.3);
    k.lineTo(R * 1.2, -R * 0.1);
    k.lineTo(R * 1.35, -R * 0.25);
    k.stroke();
    kugel(0, -R * 0.32, R * 0.72);
    // Der Schal.
    k.strokeStyle = "rgb(196, 44, 48)";
    k.lineWidth = R * 0.16;
    k.beginPath();
    k.arc(0, -R * 0.5, R * 0.5, Math.PI * 0.15, Math.PI * 0.85);
    k.stroke();
    k.fillStyle = "rgb(196, 44, 48)";
    k.fillRect(R * 0.15, -R * 0.15, R * 0.16, R * 0.4);
    kugel(0, -R * 0.62, R * 0.5);
    // Der Hut.
    k.fillStyle = "rgb(28, 26, 34)";
    k.beginPath();
    k.ellipse(0, -R * 0.82, R * 0.46, R * 0.2, 0, 0, TAU);
    k.fill();
    k.fillRect(-R * 0.27, -R * 1.18, R * 0.54, R * 0.36);
    // Augen, Rüebli, Knöpfe.
    k.fillStyle = "rgb(30, 30, 36)";
    [[-0.17, -0.66], [0.17, -0.66], [0, -0.18], [0, -0.02]].forEach(([x, y]) => {
      k.beginPath();
      k.arc(x * R, y * R, R * 0.06, 0, TAU);
      k.fill();
    });
    k.fillStyle = "rgb(238, 120, 36)";
    k.beginPath();
    k.moveTo(-R * 0.05, -R * 0.56);
    k.lineTo(R * 0.05, -R * 0.56);
    k.lineTo(R * 0.32, -R * 0.42);
    k.closePath();
    k.fill();
  }

  function malLaterne(k, o, st) {
    k.save();
    k.rotate(Math.atan2(SONNE.y, SONNE.x));
    k.fillStyle = rgba(st.schatten, st.schattenA);
    k.fillRect(0, -4, 26 * (0.6 + st.lang) * (1 - st.nacht * 0.6), 8);
    k.restore();
    k.fillStyle = "rgb(36, 36, 44)";
    k.beginPath();
    k.arc(0, 0, 10, 0, TAU);
    k.fill();
    const an = clamp(st.nacht * 1.6 - 0.1, 0, 1);
    k.fillStyle = rgb(mix3([70, 70, 80], [255, 220, 140], an));
    k.fillRect(-8, -8, 16, 16);
    k.fillStyle = "rgb(36, 36, 44)";
    k.fillRect(-11, -11, 22, 5);
    k.fillStyle = rgb(st.schnee);
    k.fillRect(-12, -15, 24, 6);
  }

  function malHolz(k, o, st) {
    const B = o.b;
    const H = o.h;
    k.fillStyle = rgba(st.schatten, st.schattenA);
    k.fillRect(-B / 2 + 10, -H / 2 + 14, B + st.lang * 50, H + 6);
    k.fillStyle = rgb(mix3(st.holz, [0, 0, 0], 0.35));
    k.fillRect(-B / 2, -H / 2, B, H);
    const r = H / 4;
    for (let y = -H / 2 + r; y < H / 2; y += r * 1.9) {
      for (let x = -B / 2 + r; x < B / 2; x += r * 1.95) {
        k.fillStyle = rgb(mix3(mix3([226, 186, 130], st.licht, 0.1), st.schatten, st.nacht * 0.65));
        k.beginPath();
        k.arc(x + hash01(x + y) * 3, y, r * 0.92, 0, TAU);
        k.fill();
        k.strokeStyle = "rgba(140, 92, 50, 0.6)";
        k.lineWidth = 1.5;
        k.beginPath();
        k.arc(x, y, r * 0.5, 0, TAU);
        k.stroke();
      }
    }
    k.fillStyle = rgb(mix3(st.schnee, st.licht, 0.3));
    k.fillRect(-B / 2 - 4, -H / 2 - 6, B + 8, H * 0.35);
  }

  function malSchlitten(k, o, st) {
    const B = o.b;
    const H = o.h;
    k.fillStyle = rgba(st.schatten, st.schattenA);
    k.fillRect(-B / 2 + 8, -H / 2 + 10, B + 20, H);
    k.fillStyle = "rgb(60, 40, 30)";
    k.fillRect(-B / 2, -H / 2, B, 6);
    k.fillRect(-B / 2, H / 2 - 6, B, 6);
    k.fillStyle = rgb(mix3(mix3([196, 120, 70], st.licht, 0.1), st.schatten, st.nacht * 0.6));
    for (let x = -B / 2 + 8; x < B / 2 - 6; x += 16) k.fillRect(x, -H / 2 + 4, 11, H - 8);
    k.strokeStyle = "rgb(160, 40, 40)";
    k.lineWidth = 3;
    k.beginPath();
    k.moveTo(B / 2, -H / 2 + 6);
    k.quadraticCurveTo(B / 2 + 30, 0, B / 2 + 10, H / 2);
    k.stroke();
  }

  // Ein Sprite für ein Hindernis (oder Deko), nach Art, Gestalt und
  // Stimmung.
  function spriteFuer(o, sti) {
    const st = stimmungsFarben(sti);
    const v = Math.round(o.v * 40);
    if (o.art === "tanne") {
      const rq = Math.round(o.rv / 4) * 4;
      return sprite(`t${rq}|${v % 8}|${sti}`, rq * 2.4, (k) => malTanne(k, { rv: rq, v: (v % 8) / 8 + 0.01 }, st));
    }
    if (o.art === "fels") {
      const rq = Math.round(o.rv / 4) * 4;
      return sprite(`f${rq}|${v % 6}|${sti}`, rq * 2, (k) => malFels(k, { rv: rq, v: (v % 6) / 6 + 0.01 }, st));
    }
    if (o.art === "schneemann") return sprite(`s${Math.round(o.rv)}|${sti}`, o.rv * 2.6, (k) => malSchneemann(k, o, st));
    if (o.art === "brunnen") return sprite(`b${Math.round(o.b)}x${Math.round(o.h)}|${sti}`, o.b / 2 + 80, (k) => malBrunnen(k, o, st));
    if (o.art === "laterne") return sprite(`l|${sti}`, 140, (k) => malLaterne(k, o, st));
    if (o.art === "chalet" || o.art === "stadel") {
      const key = `${o.art}${Math.round(o.b)}x${Math.round(o.h)}|${Math.round(o.v2 * 4)}|${sti}`;
      return sprite(key, Math.max(o.b, o.h * 1.5) / 2 + 160, (k) => malHaus(k, o, st, o.art === "chalet"));
    }
    if (o.art === "holz") return sprite(`h${Math.round(o.b)}x${Math.round(o.h)}|${sti}`, o.b / 2 + 70, (k) => malHolz(k, o, st));
    if (o.art === "schlitten") return sprite(`sl|${sti}`, 110, (k) => malSchlitten(k, o, st));
    return null;
  }

  // Die Schneekachel einer Stimmung: Körnung, Windrippel, Glitzer – nahtlos.
  const KACHEL = 256;
  function kachel(sti) {
    if (ebenen.kacheln[sti]) return ebenen.kacheln[sti];
    const st = STIMMUNGEN[sti];
    const dpr = view.dpr;
    const n = Math.round(KACHEL * dpr);
    const c = leinwand(n, n);
    const k = c.getContext("2d");
    k.scale(dpr, dpr);
    k.fillStyle = rgb(st.schnee);
    k.fillRect(0, 0, KACHEL, KACHEL);
    const z = wuerfel(4711 + sti);
    const ueberall = (f) => {
      for (const dx of [-KACHEL, 0, KACHEL]) for (const dy of [-KACHEL, 0, KACHEL]) f(dx, dy);
    };
    // Weiche Mulden.
    for (let i = 0; i < 14; i += 1) {
      const x = z() * KACHEL;
      const y = z() * KACHEL;
      const r = 30 + z() * 60;
      const dunkel = z() < 0.5;
      ueberall((dx, dy) => {
        const gr = k.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        gr.addColorStop(0, rgba(dunkel ? st.schneeTief : mix3(st.schnee, st.licht, 0.5), 0.35));
        gr.addColorStop(1, rgba(dunkel ? st.schneeTief : st.schnee, 0));
        k.fillStyle = gr;
        k.fillRect(x + dx - r, y + dy - r, 2 * r, 2 * r);
      });
    }
    // Windrippel: flache Bögen quer.
    k.lineWidth = 1.2;
    for (let i = 0; i < 22; i += 1) {
      const x = z() * KACHEL;
      const y = z() * KACHEL;
      const l = 20 + z() * 46;
      ueberall((dx, dy) => {
        k.strokeStyle = rgba(st.schneeTief, 0.55);
        k.beginPath();
        k.moveTo(x + dx, y + dy);
        k.quadraticCurveTo(x + dx + l / 2, y + dy - 4, x + dx + l, y + dy + 1);
        k.stroke();
        k.strokeStyle = rgba(mix3(st.schnee, st.licht, 0.6), 0.6);
        k.beginPath();
        k.moveTo(x + dx, y + dy - 1.5);
        k.quadraticCurveTo(x + dx + l / 2, y + dy - 5.5, x + dx + l, y + dy - 0.5);
        k.stroke();
      });
    }
    // Körnung.
    for (let i = 0; i < 520; i += 1) {
      const x = z() * KACHEL;
      const y = z() * KACHEL;
      const hell = z() < 0.5;
      k.fillStyle = rgba(hell ? mix3(st.schnee, [255, 255, 255], 0.6) : st.schneeTief, 0.35 + 0.3 * z());
      k.fillRect(x, y, 1.2, 1.2);
    }
    ebenen.kacheln[sti] = c;
    return c;
  }

  // Ein Glanzpunkt für das Licht der Laternen und für Glitzer, vorgemalt.
  function scheinBild() {
    if (ebenen.schein) return ebenen.schein;
    const n = 128;
    const c = leinwand(n, n);
    const k = c.getContext("2d");
    const gr = k.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    gr.addColorStop(0, "rgba(255, 214, 140, 1)");
    gr.addColorStop(0.3, "rgba(255, 190, 110, 0.55)");
    gr.addColorStop(1, "rgba(255, 170, 90, 0)");
    k.fillStyle = gr;
    k.fillRect(0, 0, n, n);
    ebenen.schein = c;
    return c;
  }

  // Ein Wölkchen Pulverschnee (für die Lawine und das Zerfallen).
  function puffBild(sti, i) {
    const key = sti * 3 + i;
    if (ebenen.puff[key]) return ebenen.puff[key];
    const st = STIMMUNGEN[sti];
    const r = [44, 64, 90][i];
    const S = view.s * view.dpr;
    const n = Math.ceil(r * 2.2 * S);
    const c = leinwand(n, n);
    const k = c.getContext("2d");
    k.setTransform(S, 0, 0, S, n / 2, n / 2);
    const z = wuerfel(300 + key);
    for (let j = 0; j < 7; j += 1) {
      const x = (z() - 0.5) * r * 0.9;
      const y = (z() - 0.5) * r * 0.9;
      const rr = r * (0.45 + 0.3 * z());
      const gr = k.createRadialGradient(x - rr * 0.3, y - rr * 0.35, rr * 0.1, x, y, rr);
      gr.addColorStop(0, rgba(mix3(st.schnee, st.licht, 0.7), 0.95));
      gr.addColorStop(0.7, rgba(st.schneeTief, 0.75));
      gr.addColorStop(1, rgba(st.schneeTief, 0));
      k.fillStyle = gr;
      k.beginPath();
      k.arc(x, y, rr, 0, TAU);
      k.fill();
    }
    const bild = { c, halb: n / 2 / view.dpr };
    ebenen.puff[key] = bild;
    return bild;
  }

  // Die Oberfläche des Schneeballs: Klumpen und Mulden, zum Abrollen.
  function ballTextur() {
    if (ebenen.ball) return ebenen.ball;
    const S = view.s * view.dpr;
    const cm = 120;
    const n = Math.max(8, Math.round(cm * S));
    const c = leinwand(n, n);
    const k = c.getContext("2d");
    k.setTransform(S, 0, 0, S, 0, 0);
    k.fillStyle = "rgb(236, 242, 252)";
    k.fillRect(0, 0, cm, cm);
    const z = wuerfel(99);
    for (let i = 0; i < 90; i += 1) {
      const x = z() * cm;
      const y = z() * cm;
      const r = 1.5 + z() * 5;
      const hell = z() < 0.55;
      for (const dx of [-cm, 0, cm]) {
        for (const dy of [-cm, 0, cm]) {
          k.fillStyle = hell ? "rgba(255, 255, 255, 0.9)" : "rgba(170, 186, 214, 0.55)";
          k.beginPath();
          k.ellipse(x + dx, y + dy, r, r * 0.75, z() * 3, 0, TAU);
          k.fill();
        }
      }
    }
    ebenen.ball = { c, cm };
    return ebenen.ball;
  }

  // ---------------------------------------------------------------------------
  // Schneehaufen, Schanzen, Sonne, Strasse, Eis, Torbögen
  // ---------------------------------------------------------------------------
  // Ein Schneehaufen: frischer Pulverschnee, aufgeschüttet, mit Schatten und
  // ein paar Klumpen obenauf.
  function malHaufen(k, hr, st, v) {
    const z = wuerfel(Math.round(v * 1e5) + 77);
    // Ein kalter Schein um ihn: Hier liegt Schnee zum Mitnehmen.
    const schein = k.createRadialGradient(0, 0, hr * 0.6, 0, 0, hr * 1.9);
    schein.addColorStop(0, "rgba(210, 238, 255, 0.55)");
    schein.addColorStop(1, "rgba(210, 238, 255, 0)");
    k.fillStyle = schein;
    k.beginPath();
    k.arc(0, 0, hr * 1.9, 0, TAU);
    k.fill();
    schattenRund(k, hr * 0.95, st, 0.75);
    const klumpen = [];
    for (let i = 0; i < 9; i += 1) {
      const a = (i / 9) * TAU + z() * 0.5;
      const d = hr * (0.35 + 0.4 * z());
      klumpen.push([Math.cos(a) * d, Math.sin(a) * d * 0.85, hr * (0.3 + 0.22 * z())]);
    }
    klumpen.push([0, 0, hr * 0.62]);
    klumpen.sort((a, b) => a[1] - b[1]);
    klumpen.forEach(([x, y, r]) => {
      const gr = k.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.08, x, y, r);
      gr.addColorStop(0, rgb(mix3([255, 255, 255], st.licht, 0.3)));
      gr.addColorStop(0.6, rgb(mix3(st.schnee, [255, 255, 255], 0.35)));
      gr.addColorStop(1, rgb(mix3(st.schneeTief, st.schatten, 0.3)));
      k.fillStyle = gr;
      k.beginPath();
      k.arc(x, y, r, 0, TAU);
      k.fill();
    });
    // Körner, die glitzern.
    for (let i = 0; i < 14; i += 1) {
      const a = z() * TAU;
      const d = z() * hr * 0.8;
      k.fillStyle = `rgba(255, 255, 255, ${0.5 + 0.5 * z()})`;
      k.fillRect(Math.cos(a) * d - 1, Math.sin(a) * d - 1, 2.2, 2.2);
    }
  }

  function zeichneHaufen(h, st, sti) {
    const hr = Math.round((h.hr * 1.15) / 2) * 2;
    const sp = sprite(`hf${hr}|${Math.round(h.v * 5)}|${sti}`, hr * 2.2, (k) => malHaufen(k, hr, st, Math.round(h.v * 5) / 5 + 0.01));
    zeichneSprite(sp, h.x, h.y, sichtbarY(h.y));
    // Ein Funkeln darüber: Hier gibt es Schnee.
    if (ruhig()) return;
    const f = (state.zeit * 0.9 + h.v) % 1;
    const a = Math.sin(f * Math.PI) ** 4;
    if (a < 0.05) return;
    const x = bildX(h.x + (h.v - 0.5) * h.hr * 0.8);
    const y = bildY(h.y - h.hr * 0.3);
    const l = (4 + 6 * a) * Math.max(0.7, view.s * 1.6);
    g.fillStyle = `rgba(255, 255, 255, ${0.9 * a})`;
    g.fillRect(x - 0.8, y - l, 1.6, 2 * l);
    g.fillRect(x - l, y - 0.8, 2 * l, 1.6);
  }

  // Eine Schanze von oben: unten flach, zur Kante hin hell im Licht; an der
  // Kante ein Schatten, der zeigt, dass es dort hinuntergeht. Die kleine
  // trägt zwei Stangen, die grosse Fahnen und Holz an den Seiten.
  function zeichneSchanze(s, st) {
    const S = view.s;
    const x0 = bildX(s.x - s.b / 2);
    const x1 = bildX(s.x + s.b / 2);
    const y0 = bildY(s.y0);
    const y1 = bildY(s.y1);
    if (y1 < -60 || y0 > view.cssH + 60) return;
    const ein = (x1 - x0) * 0.08;
    // Der Schatten hinter der Kante.
    g.fillStyle = rgba(st.schatten, st.schattenA + 0.1);
    g.beginPath();
    g.moveTo(x0, y1);
    g.lineTo(x1, y1);
    g.lineTo(x1 + SONNE.x * 26 * S, y1 + (s.gross ? 46 : 30) * S);
    g.lineTo(x0 + SONNE.x * 10 * S, y1 + (s.gross ? 46 : 30) * S);
    g.closePath();
    g.fill();
    // Die Fläche.
    const gr = g.createLinearGradient(0, y0, 0, y1);
    gr.addColorStop(0, rgb(mix3(st.schneeTief, st.schatten, 0.15)));
    gr.addColorStop(0.65, rgb(st.schnee));
    gr.addColorStop(1, rgb(mix3(st.schnee, st.licht, 0.7)));
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(x0 + ein, y0);
    g.lineTo(x1 - ein, y0);
    g.lineTo(x1, y1);
    g.lineTo(x0, y1);
    g.closePath();
    g.fill();
    // Gestampfte Rillen den Hang hinunter.
    g.strokeStyle = rgba(st.schneeTief, 0.55);
    g.lineWidth = Math.max(1, 1.6 * S);
    g.beginPath();
    for (let i = 1; i < 6; i += 1) {
      const u = i / 6;
      g.moveTo(lerp(x0 + ein, x1 - ein, u), y0 + 3);
      g.lineTo(lerp(x0, x1, u), y1 - 3);
    }
    g.stroke();
    // Die Kante: ein heller Grat.
    g.strokeStyle = rgb(mix3([255, 255, 255], st.licht, 0.3));
    g.lineWidth = Math.max(1.5, 4 * S);
    g.beginPath();
    g.moveTo(x0, y1);
    g.lineTo(x1, y1);
    g.stroke();
    // Die Seiten: Holz bei der grossen, Schnee bei der kleinen.
    g.strokeStyle = s.gross ? rgb(mix3(st.holz, [0, 0, 0], 0.2)) : rgba(mix3(st.schneeTief, st.schatten, 0.4), 0.8);
    g.lineWidth = Math.max(1.5, (s.gross ? 7 : 4) * S);
    g.beginPath();
    g.moveTo(x0 + ein, y0);
    g.lineTo(x0, y1);
    g.moveTo(x1 - ein, y0);
    g.lineTo(x1, y1);
    g.stroke();
    // Stangen oder Fahnen an der Kante.
    const t = state.zeit;
    for (const sx of [x0, x1]) {
      g.fillStyle = "rgb(40, 36, 44)";
      g.beginPath();
      g.arc(sx, y1, Math.max(2, 4 * S), 0, TAU);
      g.fill();
      if (s.gross) {
        const w = Math.sin(t * 5 + sx) * 4 * S;
        g.fillStyle = "rgb(214, 38, 46)";
        g.beginPath();
        g.moveTo(sx, y1);
        g.lineTo(sx + 26 * S, y1 - 8 * S + w);
        g.lineTo(sx + 2 * S, y1 - 16 * S);
        g.closePath();
        g.fill();
        g.fillStyle = "#fff";
        g.fillRect(sx + 6 * S, y1 - 10 * S + w * 0.4, 7 * S, 2.2 * S);
        g.fillRect(sx + 8.4 * S, y1 - 12.4 * S + w * 0.4, 2.2 * S, 7 * S);
      } else {
        for (let i = 0; i < 4; i += 1) {
          g.fillStyle = i % 2 ? "#ffffff" : "rgb(214, 38, 46)";
          g.fillRect(sx - 2 * S, y1 - (6 + i * 6) * S, 4 * S, 6 * S);
        }
      }
    }
  }

  // Sonne, Strasse und Eis – flach auf dem Schnee, unter allem anderen.
  function zeichneZonen(y0, y1) {
    const Z = state.zonen;
    const st = STIMMUNGEN[stimmungBei(state.himmel)];
    const S = view.s;
    const t = state.zeit;
    for (const z of Z) {
      if (z.y1 < y0 - 100) continue;
      if (z.y0 > y1 + 100) break;
      if (z.art === "sonne") {
        const x = bildX(z.x);
        const y = bildY(z.y);
        g.save();
        g.translate(x, y);
        g.scale(z.rx * S, z.ry * S);
        // Ein warmer Fleck, in der Mitte nass und glänzend.
        const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
        gr.addColorStop(0, rgba(mix3([255, 214, 150], st.licht, 0.3), 0.7));
        gr.addColorStop(0.55, rgba([255, 200, 130], 0.42));
        gr.addColorStop(0.85, rgba([255, 190, 120], 0.2));
        gr.addColorStop(1, "rgba(255, 190, 120, 0)");
        g.fillStyle = gr;
        g.beginPath();
        g.arc(0, 0, 1, 0, TAU);
        g.fill();
        // Matschige Stellen.
        g.fillStyle = rgba(mix3(st.schneeTief, [150, 130, 110], 0.4), 0.35);
        for (let i = 0; i < 7; i += 1) {
          const a = hash01(z.y0 + i) * TAU;
          const d = 0.2 + 0.45 * hash01(z.y0 * 1.3 + i);
          g.beginPath();
          g.ellipse(Math.cos(a) * d, Math.sin(a) * d, 0.12 + 0.08 * hash01(i + z.x), 0.08, a, 0, TAU);
          g.fill();
        }
        g.restore();
        // Glitzernde Tropfen.
        if (!ruhig()) {
          for (let i = 0; i < 8; i += 1) {
            const f = (t * 0.8 + hash01(i * 3.7 + z.y0)) % 1;
            const a = Math.sin(f * Math.PI) ** 6;
            if (a < 0.1) continue;
            const w = hash01(i + z.y0) * TAU;
            const d = 0.7 * hash01(i * 5.1 + z.x);
            const gx = x + Math.cos(w) * d * z.rx * S;
            const gy = y + Math.sin(w) * d * z.ry * S;
            g.fillStyle = `rgba(255, 255, 240, ${a})`;
            g.fillRect(gx - 0.8, gy - 3, 1.6, 6);
            g.fillRect(gx - 3, gy - 0.8, 6, 1.6);
          }
        }
      } else if (z.art === "salz") {
        // Ein gesalzener Platz: nasser, grauer Grund mit Salzkörnern.
        const x = bildX(z.x);
        const y = bildY(z.y);
        g.save();
        g.translate(x, y);
        g.scale(z.rx * S, z.ry * S);
        const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
        const nass = mix3([96, 98, 112], st.schatten, 0.3 + 0.3 * st.nacht);
        gr.addColorStop(0, rgba(nass, 0.9));
        gr.addColorStop(0.8, rgba(nass, 0.75));
        gr.addColorStop(1, rgba(nass, 0));
        g.fillStyle = gr;
        g.beginPath();
        g.arc(0, 0, 1, 0, TAU);
        g.fill();
        g.fillStyle = rgba(st.licht, 0.12);
        g.beginPath();
        g.ellipse(-0.2, -0.25, 0.45, 0.25, -0.4, 0, TAU);
        g.fill();
        g.restore();
        g.fillStyle = "rgba(255, 255, 255, 0.6)";
        for (let i = 0; i < 40; i += 1) {
          const w = hash01(i * 1.3 + z.y0) * TAU;
          const d = Math.sqrt(hash01(i * 2.9 + z.x)) * 0.85;
          g.fillRect(x + Math.cos(w) * d * z.rx * S, y + Math.sin(w) * d * z.ry * S, 1.6, 1.6);
        }
      } else if (z.art === "strasse") {
        const ya = bildY(z.y0);
        const yb = bildY(z.y1);
        const nass = mix3([92, 90, 100], st.schatten, 0.35 + 0.3 * st.nacht);
        g.fillStyle = rgb(nass);
        g.fillRect(0, ya, view.cssW, yb - ya);
        // Glanz der Nässe, Salzkörner, Reifenspuren.
        const gr = g.createLinearGradient(0, ya, 0, yb);
        gr.addColorStop(0, "rgba(255, 255, 255, 0.04)");
        gr.addColorStop(0.5, rgba(st.licht, 0.16));
        gr.addColorStop(1, "rgba(255, 255, 255, 0.03)");
        g.fillStyle = gr;
        g.fillRect(0, ya, view.cssW, yb - ya);
        g.strokeStyle = rgba(mix3(nass, [0, 0, 0], 0.3), 0.6);
        g.lineWidth = Math.max(1, 3 * S);
        g.beginPath();
        for (const f of [0.3, 0.42, 0.62, 0.74]) {
          g.moveTo(0, lerp(ya, yb, f));
          g.lineTo(view.cssW, lerp(ya, yb, f));
        }
        g.stroke();
        g.fillStyle = "rgba(255, 255, 255, 0.55)";
        const ox = ((-state.cam.x * S) % 23 + 23) % 23;
        for (let x = ox - 23; x < view.cssW; x += 23) {
          for (let j = 0; j < 3; j += 1) {
            const h = hash01(x * 0.11 + j * 7 + z.y0 + Math.floor((state.cam.x * S + x) / 23));
            g.fillRect(x + h * 20, lerp(ya, yb, (j + 0.5 + (h - 0.5) * 0.6) / 3), 1.6, 1.6);
          }
        }
        // Weisse Wälle am Rand, vom Pflug.
        g.fillStyle = rgb(mix3(st.schnee, st.licht, 0.2));
        for (let x = -10; x < view.cssW + 10; x += 18) {
          const h1 = (5 + 6 * hash01(x + z.y0)) * Math.max(0.6, S * 1.4);
          const h2 = (5 + 6 * hash01(x * 1.7 + z.y1)) * Math.max(0.6, S * 1.4);
          g.beginPath();
          g.ellipse(x, ya, 12, h1, 0, 0, TAU);
          g.ellipse(x + 9, yb, 12, h2, 0, 0, TAU);
          g.fill();
        }
      } else if (z.art === "eis") {
        const xa = bildX(z.x0);
        const xb = bildX(z.x1);
        const ya = bildY(z.y0);
        const yb = bildY(z.y1);
        const rund = 60 * S;
        const eis = mix3(st.wasser, [220, 240, 255], 0.55 - st.nacht * 0.2);
        const pfad = () => {
          g.beginPath();
          g.moveTo(xa + rund, ya);
          g.lineTo(xb - rund, ya);
          g.quadraticCurveTo(xb, ya, xb, ya + rund);
          g.lineTo(xb, yb - rund);
          g.quadraticCurveTo(xb, yb, xb - rund, yb);
          g.lineTo(xa + rund, yb);
          g.quadraticCurveTo(xa, yb, xa, yb - rund);
          g.lineTo(xa, ya + rund);
          g.quadraticCurveTo(xa, ya, xa + rund, ya);
          g.closePath();
        };
        // Ein Rand aus Schnee, dann das Eis.
        g.strokeStyle = rgb(mix3(st.schnee, st.licht, 0.3));
        g.lineWidth = Math.max(2, 12 * S);
        pfad();
        g.stroke();
        const gr = g.createLinearGradient(xa, ya, xb, yb);
        gr.addColorStop(0, rgb(mix3(eis, [255, 255, 255], 0.35)));
        gr.addColorStop(0.5, rgb(eis));
        gr.addColorStop(1, rgb(mix3(eis, st.schatten, 0.3)));
        g.fillStyle = gr;
        pfad();
        g.fill();
        // Spiegelnde Streifen und Risse.
        g.save();
        pfad();
        g.clip();
        g.strokeStyle = "rgba(255, 255, 255, 0.45)";
        g.lineWidth = Math.max(1, 10 * S);
        for (let i = 0; i < 4; i += 1) {
          const x = lerp(xa, xb, 0.1 + 0.25 * i);
          g.beginPath();
          g.moveTo(x, ya);
          g.lineTo(x + (yb - ya) * 0.35, yb);
          g.stroke();
        }
        g.strokeStyle = "rgba(255, 255, 255, 0.7)";
        g.lineWidth = Math.max(0.8, 1.6 * S);
        g.beginPath();
        for (let i = 0; i < 6; i += 1) {
          let x = lerp(xa, xb, hash01(z.y0 + i * 3.1));
          let y = lerp(ya, yb, hash01(z.y0 * 1.7 + i));
          g.moveTo(x, y);
          for (let j = 0; j < 4; j += 1) {
            x += (hash01(i * 7 + j + z.x) - 0.5) * 70 * S;
            y += (hash01(i * 11 + j * 3 + z.y0) - 0.5) * 70 * S;
            g.lineTo(x, y);
          }
        }
        g.stroke();
        g.restore();
      }
    }
  }

  // Der Torbogen: eine Mauer aus Feldsteinen quer über den Hang, Schnee
  // obenauf; im Durchgang ein Bogen mit einem Schild – höchstens ×2 oder
  // ×3. Ist der Ball grösser, leuchtet das Schild rot.
  function zeichneMauer(o, st) {
    const S = view.s;
    const y = bildY(o.y);
    const h = (o.dicke + 14) * S;
    const xl = bildX(o.x - o.iw - o.pfeiler);
    const xr = bildX(o.x + o.iw + o.pfeiler);
    const stein = mix3(st.stein, st.licht, 0.08);
    const seite = (a, b) => {
      if (b < a) return;
      g.fillStyle = rgba(st.schatten, st.schattenA);
      g.fillRect(a + 8 * S, y - h / 2 + 10 * S, b - a, h);
      g.fillStyle = rgb(mix3(stein, [0, 0, 0], 0.15));
      g.fillRect(a, y - h / 2, b - a, h);
      g.strokeStyle = rgba(mix3(stein, [0, 0, 0], 0.5), 0.7);
      g.lineWidth = Math.max(1, 1.5 * S);
      g.beginPath();
      const w = 34 * S;
      for (let x = a - ((a - bildX(o.x)) % w) - w; x < b; x += w) {
        if (x > a) { g.moveTo(x, y - h / 2); g.lineTo(x, y); }
        if (x + w / 2 > a && x + w / 2 < b) { g.moveTo(x + w / 2, y); g.lineTo(x + w / 2, y + h / 2); }
      }
      g.moveTo(a, y);
      g.lineTo(b, y);
      g.stroke();
      // Schnee obenauf.
      g.fillStyle = rgb(mix3(st.schnee, st.licht, 0.4));
      g.fillRect(a, y - h / 2 - 3 * S, b - a, h * 0.42);
    };
    seite(-20, xl);
    seite(xr, view.cssW + 20);
  }

  function zeichneBogen(o, st, stufe) {
    const S = view.s;
    const y = bildY(o.y);
    const xl = bildX(o.x - o.iw);
    const xr = bildX(o.x + o.iw);
    const p = o.pfeiler * S;
    const h = (o.dicke + 14) * S;
    const stein = mix3(st.stein, st.licht, 0.1);
    // Der Bogen: von oben ein schmales Band aus Steinen, das sich über den
    // Durchgang spannt – darunter sieht man den Schnee.
    const band = h * 0.42;
    g.fillStyle = rgba(st.schatten, st.schattenA * 0.8);
    g.beginPath();
    g.moveTo(xl, y + 6 * S);
    g.quadraticCurveTo((xl + xr) / 2, y + 6 * S - band * 0.6, xr, y + 6 * S);
    g.lineTo(xr + 14 * S, y + band + 18 * S);
    g.quadraticCurveTo((xl + xr) / 2, y + band * 0.4 + 18 * S, xl + 14 * S, y + band + 18 * S);
    g.closePath();
    g.fill();
    const gr = g.createLinearGradient(0, y - band, 0, y + band);
    gr.addColorStop(0, rgb(mix3(stein, [255, 255, 255], 0.25)));
    gr.addColorStop(1, rgb(mix3(stein, [0, 0, 0], 0.35)));
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(xl, y - band / 2);
    g.quadraticCurveTo((xl + xr) / 2, y - band * 1.4, xr, y - band / 2);
    g.lineTo(xr, y + band / 2);
    g.quadraticCurveTo((xl + xr) / 2, y - band * 0.4, xl, y + band / 2);
    g.closePath();
    g.fill();
    // Fugen und der Schlussstein.
    g.strokeStyle = rgba(mix3(stein, [0, 0, 0], 0.55), 0.7);
    g.lineWidth = Math.max(1, 1.4 * S);
    g.beginPath();
    for (let i = 1; i < 8; i += 1) {
      const u = i / 8;
      const x = lerp(xl, xr, u);
      const k = 4 * u * (1 - u);
      g.moveTo(x, y - band / 2 - band * 0.9 * k);
      g.lineTo(x, y + band / 2 - band * 0.9 * k);
    }
    g.stroke();
    g.fillStyle = rgb(mix3(st.schnee, st.licht, 0.45));
    g.beginPath();
    g.moveTo(xl, y - band / 2 - 1);
    g.quadraticCurveTo((xl + xr) / 2, y - band * 1.5, xr, y - band / 2 - 1);
    g.quadraticCurveTo((xl + xr) / 2, y - band * 1.05, xl, y - band / 2 - 1);
    g.fill();
    // Die Pfeiler, über dem Bogen.
    for (const x of [xl - p / 2, xr + p / 2]) {
      g.fillStyle = rgba(st.schatten, st.schattenA);
      g.fillRect(x - p * 0.75 + 10 * S, y - p * 0.85 + 12 * S, p * 1.5, p * 1.7);
      g.fillStyle = rgb(mix3(stein, [0, 0, 0], 0.25));
      g.fillRect(x - p * 0.75, y - p * 0.85, p * 1.5, p * 1.7);
      g.strokeStyle = rgba(mix3(stein, [0, 0, 0], 0.6), 0.8);
      g.lineWidth = Math.max(1, 1.5 * S);
      g.strokeRect(x - p * 0.75, y - p * 0.85, p * 1.5, p * 1.7);
      g.fillStyle = rgb(mix3(st.schnee, st.licht, 0.5));
      g.fillRect(x - p * 0.8, y - p * 0.9, p * 1.6, p * 0.65);
    }
    // Das Schild über dem Durchgang, dem Ball zugewandt: «max ×2». Ist er zu
    // gross, leuchtet es rot.
    const zuGross = stufe > o.stufe;
    const gross = Math.round(clamp(15 * S * 1.6, 12, 18));
    const text = `max ×${o.stufe}`;
    g.font = `900 ${gross}px system-ui, sans-serif`;
    const w = g.measureText(text).width + 14;
    const sx = (xl + xr) / 2;
    const sy = y - band * 1.4 - gross * 0.9;
    g.fillStyle = zuGross ? "rgba(206, 40, 48, 0.96)" : "rgba(28, 44, 86, 0.92)";
    g.beginPath();
    if (g.roundRect) g.roundRect(sx - w / 2, sy - gross * 0.72, w, gross * 1.44, 6);
    else g.rect(sx - w / 2, sy - gross * 0.72, w, gross * 1.44);
    g.fill();
    g.strokeStyle = zuGross ? "#ffd0d0" : "rgba(255, 233, 168, 0.8)";
    g.lineWidth = 1.5;
    g.stroke();
    g.fillStyle = zuGross ? "#ffffff" : "#ffe9a8";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, sx, sy + 1);
  }

  // Was ein grosser Ball plattwalzen kann, trägt ein kleines Schild: ab
  // welcher Stufe. Golden, sobald seine reicht.
  function zeichneMarke(o, stufe, alpha = 1) {
    if (!o.hart || o.platt) return;
    const S = view.s;
    let x = bildX(o.x);
    let y = bildY(o.y);
    if (o.art === "zaun") y -= 20 * S;
    else if (o.b) { x += (o.b / 2) * S; y -= (o.h / 2) * S; }
    else { x += (o.rv || 30) * 0.65 * S; y -= (o.rv || 30) * 0.75 * S; }
    const reicht = stufe >= o.hart;
    const r = clamp(10 * S * 1.6, 8, 12);
    if (alpha < 1) g.globalAlpha = alpha;
    g.fillStyle = reicht ? "rgba(255, 206, 80, 0.95)" : "rgba(30, 36, 60, 0.72)";
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
    g.strokeStyle = reicht ? "#fff7d6" : "rgba(255, 255, 255, 0.6)";
    g.lineWidth = 1.5;
    g.stroke();
    g.font = `900 ${Math.round(r * 1.05)}px system-ui, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = reicht ? "#4a2a00" : "#ffffff";
    g.fillText(`×${o.hart}`, x, y + 0.5);
    if (alpha < 1) g.globalAlpha = 1;
  }

  // Was plattgewalzt ist: Bretter, Klumpen, ein Hut im Schnee.
  function zeichnePlatt(o, st) {
    const S = view.s;
    const x = bildX(o.x);
    const y = bildY(o.y);
    const z = wuerfel(Math.round(o.x * 13 + o.y * 7));
    if (o.art === "schneemann") {
      g.fillStyle = rgb(mix3(st.schnee, st.licht, 0.3));
      for (let i = 0; i < 6; i += 1) {
        g.beginPath();
        g.arc(x + (z() - 0.5) * 60 * S, y + (z() - 0.5) * 40 * S, (8 + 10 * z()) * S, 0, TAU);
        g.fill();
      }
      g.fillStyle = "rgb(28, 26, 34)";
      g.fillRect(x + 10 * S, y - 4 * S, 16 * S, 9 * S);
      g.fillStyle = "rgb(238, 120, 36)";
      g.fillRect(x - 18 * S, y + 6 * S, 12 * S, 3 * S);
      return;
    }
    // Bretter und Scheite, kreuz und quer.
    const n = o.art === "zaun" ? Math.max(4, Math.round(o.l / 40)) : 7;
    g.lineCap = "round";
    for (let i = 0; i < n; i += 1) {
      const u = o.art === "zaun" ? i / (n - 1) : z();
      const px = o.art === "zaun" ? lerp(bildX(o.ax), bildX(o.bx), u) : x + (z() - 0.5) * (o.b || 60) * S;
      const py = o.art === "zaun" ? lerp(bildY(o.ay), bildY(o.by), u) + (z() - 0.5) * 30 * S : y + (z() - 0.5) * (o.h || 40) * S;
      const w = z() * TAU;
      const l = (14 + 16 * z()) * S;
      g.strokeStyle = rgb(mix3(o.art === "schlitten" ? [196, 120, 70] : st.holz, [0, 0, 0], 0.15 + 0.2 * z()));
      g.lineWidth = Math.max(1.5, 5 * S);
      g.beginPath();
      g.moveTo(px - Math.cos(w) * l, py - Math.sin(w) * l);
      g.lineTo(px + Math.cos(w) * l, py + Math.sin(w) * l);
      g.stroke();
    }
  }


  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  function sichtbarY(y) {
    const dy = y - state.cam.y;
    return 1 - glatt((dy - VORNE * 0.94) / (VORNE * 0.12));
  }

  function zeichneBoden() {
    const m = stimmungMix(state.himmel);
    const dpr = view.dpr;
    const T = KACHEL;
    const ox = ((((-state.cam.x * view.s + view.mx) % T) + T) % T) - T;
    const oy = ((((-state.cam.y * view.s + view.by) % T) + T) % T) - T;
    // Was die Lawine schon zudeckt, braucht keinen Schnee darunter.
    const ab = Math.max(oy, oy + Math.floor((bildY(lawineY(state.t)) - 20 - oy) / T) * T);
    const malen = (sti, alpha) => {
      const c = kachel(sti);
      g.globalAlpha = alpha;
      for (let y = ab; y < view.cssH; y += T) {
        for (let x = ox; x < view.cssW; x += T) g.drawImage(c, Math.round(x * dpr) / dpr, Math.round(y * dpr) / dpr, T, T);
      }
    };
    malen(m.a, 1);
    if (m.k > 0.01 && m.b !== m.a) malen(m.b, m.k);
    g.globalAlpha = 1;
  }

  // Der Wald hinter dem Rand: ein Saum aus Schatten, Fläche für Fläche.
  function zeichneWaldsaum() {
    const st = STIMMUNGEN[stimmungBei(state.himmel)];
    const yA = state.cam.y - (view.by + 20) / view.s;
    const yB = state.cam.y + (view.cssH - view.by + 20) / view.s;
    for (const seite of [-1, 1]) {
      g.fillStyle = rgba(mix3(st.schatten, [0, 0, 0], 0.15), 0.42);
      g.beginPath();
      const aussen = seite < 0 ? -40 : view.cssW + 40;
      g.moveTo(aussen, bildY(yA));
      for (let y = yA; y <= yB + 40; y += 40) g.lineTo(bildX(randBei(y, seite) + seite * 30), bildY(y));
      g.lineTo(aussen, bildY(yB + 40));
      g.closePath();
      g.fill();
    }
  }

  function zeichneBaeche() {
    const st = STIMMUNGEN[stimmungBei(state.himmel)];
    const s = view.s;
    state.baeche.forEach((b) => {
      const y0 = bildY(b.y0);
      const y1 = bildY(b.y1);
      if (y1 < -40 || y0 > view.cssH + 40) return;
      // Die Uferböschung, dann das Wasser, Eis am Rand.
      g.fillStyle = rgba(st.schatten, 0.35);
      g.fillRect(0, y0 - 10 * s, view.cssW, (b.y1 - b.y0 + 26) * s);
      const gr = g.createLinearGradient(0, y0, 0, y1);
      gr.addColorStop(0, rgb(mix3(st.wasser, [0, 0, 0], 0.15)));
      gr.addColorStop(0.5, rgb(st.wasser));
      gr.addColorStop(1, rgb(mix3(st.wasser, [0, 0, 0], 0.25)));
      g.fillStyle = gr;
      g.fillRect(0, y0, view.cssW, y1 - y0);
      // Wellen, die quer ziehen.
      g.strokeStyle = rgba(mix3(st.wasser, [255, 255, 255], 0.6), 0.55);
      g.lineWidth = Math.max(1, 2 * s);
      const t = state.zeit;
      for (let j = 0; j < 4; j += 1) {
        const yy = lerp(y0, y1, (j + 0.5) / 4);
        g.beginPath();
        for (let x = -20; x < view.cssW + 20; x += 34) {
          const xx = x + ((t * 60 + j * 40) % 34);
          g.moveTo(xx, yy + Math.sin(xx * 0.05 + j + b.welle) * 2);
          g.lineTo(xx + 14, yy + Math.sin(xx * 0.05 + j + b.welle + 0.6) * 2);
        }
        g.stroke();
      }
      // Eis und Schnee an den Ufern.
      g.fillStyle = rgb(mix3(st.schnee, st.licht, 0.3));
      for (let x = -10; x < view.cssW + 10; x += 22) {
        const h = (4 + 6 * hash01(x + b.y0)) * s;
        g.fillRect(x, y0 - 2, 22, h);
        g.fillRect(x, y1 - h + 2, 22, h * 0.8);
      }
      // Die Brücke: Bohlen, Geländer, Schnee. Hinter der grossen Schanze
      // gibt es keine.
      if (!b.bruecke) return;
      const bx0 = bildX(b.xc - b.iw - 10);
      const bx1 = bildX(b.xc + b.iw + 10);
      const by0 = bildY(b.y0 - 30);
      const by1 = bildY(b.y1 + 30);
      g.fillStyle = rgba(st.schatten, st.schattenA);
      g.fillRect(bx0 + 10 * s, by0 + 10 * s, bx1 - bx0 + 20 * s, by1 - by0);
      g.fillStyle = rgb(mix3(st.holz, [0, 0, 0], 0.1));
      g.fillRect(bx0, by0, bx1 - bx0, by1 - by0);
      g.strokeStyle = rgba(mix3(st.holz, [0, 0, 0], 0.5), 0.8);
      g.lineWidth = Math.max(1, 2 * s);
      for (let y = b.y0 - 30; y < b.y1 + 30; y += 16) {
        g.beginPath();
        g.moveTo(bx0, bildY(y));
        g.lineTo(bx1, bildY(y));
        g.stroke();
      }
      g.fillStyle = rgba(mix3(st.schnee, st.licht, 0.2), 0.8);
      g.fillRect(bx0 + 12 * s, by0, (bx1 - bx0) * 0.25, by1 - by0);
      g.fillRect(bx1 - 12 * s - (bx1 - bx0) * 0.2, by0, (bx1 - bx0) * 0.2, by1 - by0);
      for (const sx of [b.xc - b.iw - 5, b.xc + b.iw + 5]) {
        const x = bildX(sx);
        g.fillStyle = rgb(mix3(st.holz, [0, 0, 0], 0.45));
        g.fillRect(x - 5 * s, by0, 10 * s, by1 - by0);
        g.fillStyle = rgb(mix3(st.schnee, st.licht, 0.4));
        g.fillRect(x - 5 * s, by0, 6 * s, by1 - by0);
        for (let y = b.y0 - 30; y <= b.y1 + 30; y += (b.y1 - b.y0 + 60) / 3) {
          g.fillStyle = rgb(mix3(st.holz, [0, 0, 0], 0.55));
          g.fillRect(x - 8 * s, bildY(y) - 4 * s, 16 * s, 8 * s);
        }
      }
    });
  }

  // Die Spur des Balls: eine Rinne, mit ihm breiter.
  function zeichneSpur() {
    const S = state.spur;
    if (S.length < 2) return;
    const st = STIMMUNGEN[stimmungBei(state.himmel)];
    const yOben = state.cam.y - (view.by + 60) / view.s;
    let a = 0;
    let lo = 0;
    let hi = S.length - 1;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (S[m].y < yOben) lo = m + 1; else hi = m;
    }
    a = Math.max(0, lo - 1);
    g.lineCap = "round";
    g.lineJoin = "round";
    // Ein Pfad je Durchgang: Auf dem sichtbaren Stück wächst der Ball kaum.
    const breite = S[S.length - 1].r * 2 * view.s;
    const pass = (farbe, f, dy) => {
      g.strokeStyle = farbe;
      g.lineWidth = Math.max(1, breite * f);
      g.beginPath();
      g.moveTo(bildX(S[a].x), bildY(S[a].y) + dy);
      // Wo er geflogen ist, setzt die Spur aus.
      for (let q = a + 1; q < S.length; q += 1) {
        if (S[q - 1].luft) g.moveTo(bildX(S[q].x), bildY(S[q].y) + dy);
        else g.lineTo(bildX(S[q].x), bildY(S[q].y) + dy);
      }
      g.stroke();
    };
    pass(rgb(mix3(st.schnee, st.licht, 0.45)), 1.14, -1.5);
    pass(rgb(mix3(st.schnee, mix3(st.schneeTief, st.schatten, 0.3), 0.75)), 0.84, 0);
    pass(rgb(mix3(st.schnee, st.schneeTief, 0.7)), 0.46, 0.8);
  }

  // Der erste Eintrag der Deko, der bei y0 noch zu sehen sein kann (sie
  // ist nach y geordnet; Spuren und Rillen reichen bis gut 15 m weiter).
  function dekoAb(y0) {
    const D = state.deko;
    let lo = 0;
    let hi = D.length;
    while (lo < hi) {
      const m = (lo + hi) >> 1;
      if (D[m].y < y0 - 1600) lo = m + 1; else hi = m;
    }
    return lo;
  }

  function zeichneDeko(y0, y1) {
    const D = state.deko;
    const st = STIMMUNGEN[stimmungBei(state.himmel)];
    for (let i = dekoAb(y0); i < D.length; i += 1) {
      const d = D[i];
      if (d.y > y1 + 300) break;
      if (d.art === "hase") {
        if (d.y1 < y0 || d.y > y1) continue;
        g.fillStyle = rgba(st.schatten, 0.38);
        d.pkt.forEach(([x, y], j) => {
          const sx = bildX(x);
          const sy = bildY(y);
          const r = Math.max(1, 3 * view.s);
          g.beginPath();
          g.ellipse(sx - 4 * view.s, sy, r, r * 1.4, 0, 0, TAU);
          g.ellipse(sx + 4 * view.s, sy + (j % 2 ? 6 : -6) * view.s, r, r * 1.4, 0, 0, TAU);
          g.ellipse(sx, sy + 16 * view.s, r * 1.3, r * 2, 0, 0, TAU);
          g.fill();
        });
        continue;
      }
      if (d.art === "rille") {
        if (d.y1 < y0 || d.y > y1) continue;
        g.strokeStyle = rgba(st.schneeTief, 0.6);
        g.lineWidth = Math.max(1, 5 * view.s);
        g.beginPath();
        for (let y = Math.max(d.y, y0 - 50); y < Math.min(d.y1, y1 + 50); y += 40) {
          const x = d.x + Math.sin(y / 300 + d.v * 9) * 30;
          if (y === Math.max(d.y, y0 - 50)) g.moveTo(bildX(x), bildY(y)); else g.lineTo(bildX(x), bildY(y));
        }
        g.stroke();
        continue;
      }
      if (d.y < y0 - 300 || d.y > y1 + 300) continue;
      if (d.art === "gras") {
        g.strokeStyle = rgba(mix3([120, 110, 60], st.schatten, 0.3), 0.8);
        g.lineWidth = Math.max(1, 1.6 * view.s);
        const sx = bildX(d.x);
        const sy = bildY(d.y);
        g.beginPath();
        for (let j = 0; j < 6; j += 1) {
          const a = -Math.PI / 2 + (j - 2.5) * 0.3;
          g.moveTo(sx + (j - 2.5) * 2 * view.s, sy);
          g.lineTo(sx + Math.cos(a) * 14 * view.s, sy + Math.sin(a) * 14 * view.s);
        }
        g.stroke();
      }
    }
  }

  // Das Licht der Laternen auf dem Schnee, wenn es dunkelt.
  function zeichneLichter(liste) {
    const nacht = nachtBei(state.himmel);
    if (nacht < 0.2) return;
    const bild = scheinBild();
    g.save();
    g.globalCompositeOperation = "lighter";
    g.globalAlpha = clamp((nacht - 0.2) * 1.2, 0, 0.85);
    liste.forEach((o) => {
      if (o.art !== "laterne" && o.art !== "chalet") return;
      const r = (o.art === "laterne" ? 150 : 190) * view.s;
      const x = bildX(o.x);
      const y = bildY(o.y + (o.art === "chalet" ? o.h * 0.8 : 0));
      if (x + r < 0 || x - r > view.cssW || y + r < 0 || y - r > view.cssH) return;
      g.drawImage(bild, x - r, y - r * 0.8, 2 * r, 1.6 * r);
    });
    g.restore();
  }

  function zeichneZaun(o, st) {
    const s = view.s;
    const x1 = bildX(o.ax);
    const y1 = bildY(o.ay);
    const x2 = bildX(o.bx);
    const y2 = bildY(o.by);
    // Schatten.
    const sl = st.lang * 26 * s;
    g.strokeStyle = rgba(st.schatten, st.schattenA);
    g.lineWidth = Math.max(1, 6 * s);
    g.beginPath();
    g.moveTo(x1 + SONNE.x * sl, y1 + SONNE.y * sl);
    g.lineTo(x2 + SONNE.x * sl, y2 + SONNE.y * sl);
    g.stroke();
    // Zwei Latten.
    g.strokeStyle = rgb(mix3(st.holz, [0, 0, 0], 0.15));
    g.lineWidth = Math.max(1, 6 * s);
    g.beginPath();
    g.moveTo(x1, y1 - 3 * s);
    g.lineTo(x2, y2 - 3 * s);
    g.stroke();
    g.strokeStyle = rgb(mix3(st.schnee, st.licht, 0.35));
    g.lineWidth = Math.max(1, 3.5 * s);
    g.beginPath();
    g.moveTo(x1, y1 - 6 * s);
    g.lineTo(x2, y2 - 6 * s);
    g.stroke();
    // Pfosten.
    const n = Math.max(2, Math.round(o.l / 70));
    for (let i = 0; i <= n; i += 1) {
      const x = lerp(x1, x2, i / n);
      const y = lerp(y1, y2, i / n);
      g.fillStyle = rgb(mix3(st.holz, [0, 0, 0], 0.4));
      g.fillRect(x - 5 * s, y - 9 * s, 10 * s, 14 * s);
      g.fillStyle = rgb(mix3(st.schnee, st.licht, 0.5));
      g.fillRect(x - 6 * s, y - 12 * s, 12 * s, 5 * s);
    }
  }

  function zeichneSprite(sp, x, y, alpha = 1) {
    if (!sp) return;
    const dpr = view.dpr;
    const px = Math.round((bildX(x) - sp.halb) * dpr) / dpr;
    const py = Math.round((bildY(y) - sp.halb) * dpr) / dpr;
    if (alpha < 1) g.globalAlpha = alpha;
    g.drawImage(sp.c, px, py, sp.c.width / dpr, sp.c.height / dpr);
    if (alpha < 1) g.globalAlpha = 1;
  }

  // Rauch aus den Kaminen.
  function zeichneRauch(o, st) {
    const t = state.zeit;
    const kx = o.x + o.b * (0.2 - 0.4 * o.v2);
    const ky = o.y - o.h * 0.25;
    for (let i = 0; i < 5; i += 1) {
      const f = ((t * 0.35 + i / 5 + o.v) % 1);
      const x = bildX(kx + f * 140 + Math.sin(t + i) * 8);
      const y = bildY(ky - f * 50);
      const r = (10 + f * 34) * view.s;
      g.fillStyle = rgba(mix3(st.schneeTief, [255, 255, 255], 0.3), 0.32 * (1 - f));
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    }
  }

  // Der Ball bei (x, y) mit Halbmesser r, z Zentimeter über dem Schnee (von
  // einer Schanze). Ein Gegner ist ein Ball aus Licht in seiner Farbe.
  function zeichneBall(x, y, r, alpha = 1, geist = null, z = 0) {
    const gross = 1 + z / 240;
    const sx = bildX(x);
    const sy = bildY(y) - z * 0.25 * view.s;
    const R = r * view.s * gross;
    const b = state.ball;
    const st = STIMMUNGEN[stimmungBei(state.himmel)];
    if (geist) {
      g.globalAlpha = alpha;
      g.fillStyle = rgba(geist, 0.28);
      g.strokeStyle = rgba(geist, 0.9);
      g.lineWidth = 2;
      g.beginPath();
      g.arc(sx, sy, R, 0, TAU);
      g.fill();
      g.stroke();
      g.globalAlpha = 1;
      return;
    }
    // Der Schatten – in der Luft weiter weg und blasser.
    const R0b = r * view.s;
    const weg = z * 0.9 * view.s;
    g.fillStyle = rgba(st.schatten, (st.schattenA + 0.08) * (1 - clamp(z / 400, 0, 0.6)));
    g.beginPath();
    g.ellipse(bildX(x) + SONNE.x * (R0b * st.lang * 0.6 + weg), bildY(y) + SONNE.y * (R0b * st.lang * 0.6 + weg), R0b * (1 + st.lang * 0.35), R0b * 0.92, Math.atan2(SONNE.y, SONNE.x), 0, TAU);
    g.fill();
    // Er staucht sich nach einer Landung oder einem Haufen ein wenig.
    const wab = b.wa * Math.exp(-b.wt / 0.35) * Math.cos(b.wt * 22);
    g.save();
    g.translate(sx, sy);
    g.rotate(b.ww);
    g.scale(1 - wab, 1 + wab * 0.6);
    g.rotate(-b.ww);
    // Die Oberfläche, die mit ihm abrollt.
    g.beginPath();
    g.arc(0, 0, R, 0, TAU);
    g.save();
    g.clip();
    const tex = ballTextur();
    const T = tex.cm * view.s;
    const ox = ((((-b.rollX * view.s) % T) + T) % T) - T;
    const oy = ((((-b.roll * view.s) % T) + T) % T) - T;
    for (let yy = oy - R; yy < R + T; yy += T) {
      if (yy + T < -R) continue;
      for (let xx = ox - R; xx < R + T; xx += T) {
        if (xx + T < -R) continue;
        g.drawImage(tex.c, xx, yy, T, T);
      }
    }
    // Im Abendlicht und nachts nimmt er die Farbe des Schnees an.
    g.globalCompositeOperation = "multiply";
    g.fillStyle = rgb(mix3(st.schnee, [255, 255, 255], 0.25));
    g.fillRect(-R, -R, 2 * R, 2 * R);
    g.globalCompositeOperation = "source-over";
    g.restore();
    // Licht und Rundung: hell links oben, dunkel am Rand rechts unten.
    const gr = g.createRadialGradient(-R * 0.38, -R * 0.42, R * 0.05, 0, 0, R * 1.02);
    gr.addColorStop(0, rgba(mix3(st.licht, [255, 255, 255], 0.5), 0.6));
    gr.addColorStop(0.45, rgba(st.licht, 0.05));
    gr.addColorStop(0.8, rgba(mix3(st.schneeTief, st.schatten, 0.4), 0.45));
    gr.addColorStop(1, rgba(mix3(st.schatten, [0, 0, 0], 0.2), 0.75));
    g.fillStyle = gr;
    g.beginPath();
    g.arc(0, 0, R, 0, TAU);
    g.fill();
    g.strokeStyle = rgba(mix3(st.schatten, [0, 0, 0], 0.3), 0.55);
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(0, 0, R, 0, TAU);
    g.stroke();
    // Ein Glanz.
    g.fillStyle = rgba(mix3(st.licht, [255, 255, 255], 0.5), 0.6);
    g.beginPath();
    g.ellipse(-R * 0.42, -R * 0.48, R * 0.16, R * 0.1, -0.7, 0, TAU);
    g.fill();
    g.restore();
  }

  function zeichneLawine() {
    const ly = lawineY(state.t);
    const sy = bildY(ly);
    const sti = stimmungBei(state.himmel);
    const st = STIMMUNGEN[sti];
    // Ist sie noch über dem Bild, kündigt sie sich als Dunst am Rand an.
    if (sy < -10) {
      const nah = clamp(1 - (-sy) / (360 * view.s), 0, 1);
      if (nah <= 0) return;
      const h = 60 + 50 * nah;
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, rgba(mix3(st.schnee, st.licht, 0.5), 0.75 * nah));
      gr.addColorStop(1, rgba(st.schnee, 0));
      g.fillStyle = gr;
      g.fillRect(0, 0, view.cssW, h);
      return;
    }
    // Dahinter alles weiss.
    g.fillStyle = rgb(mix3(st.schnee, st.licht, 0.45));
    g.fillRect(0, 0, view.cssW, sy);
    // Die Front: Wolke an Wolke, die sich wälzen.
    const t = state.zeit;
    const schritt = 58 * view.s;
    const dpr = view.dpr;
    for (let i = -1; i * schritt < view.cssW + schritt; i += 1) {
      const p = puffBild(sti, (i + 9) % 3);
      const x = i * schritt + Math.sin(t * 1.7 + i * 2.1) * 10 * view.s;
      const y = sy + Math.sin(t * 2.3 + i * 1.3) * 12 * view.s + (i % 2 ? 8 : -6) * view.s;
      g.drawImage(p.c, x - p.halb, y - p.halb, p.c.width / dpr, p.c.height / dpr);
    }
  }

  function zeichneTeile() {
    state.teile.forEach((t) => {
      const a = clamp(t.leben / t.max, 0, 1);
      g.fillStyle = t.farbe ? t.farbe.replace("A", String(a)) : `rgba(255, 255, 255, ${a})`;
      g.beginPath();
      g.arc(bildX(t.x), bildY(t.y), Math.max(0.8, t.r * view.s), 0, TAU);
      g.fill();
    });
  }

  // Flocken, wenn es dunkelt; Glitzer im Licht.
  function zeichneFlocken() {
    const nacht = nachtBei(state.himmel);
    const t = state.zeit;
    if (nacht > 0.3 && !ruhig()) {
      g.fillStyle = `rgba(255, 255, 255, ${0.5 * clamp((nacht - 0.3) * 2, 0, 1)})`;
      for (let i = 0; i < 46; i += 1) {
        const x = ((hash01(i) * view.cssW + t * (14 + 10 * hash01(i + 3)) - state.cam.x * view.s * 0.3) % view.cssW + view.cssW) % view.cssW;
        const y = ((hash01(i + 7) * view.cssH + t * (24 + 18 * hash01(i + 5)) - state.cam.y * view.s * 0.25) % view.cssH + view.cssH) % view.cssH;
        g.beginPath();
        g.arc(x, y, 1 + 1.6 * hash01(i + 11), 0, TAU);
        g.fill();
      }
    }
    // Glitzer: Punkte auf dem Schnee, die aufblitzen.
    const n = 22;
    for (let i = 0; i < n; i += 1) {
      const f = (t * 0.7 + hash01(i * 3.1)) % 1;
      const a = Math.sin(f * Math.PI) ** 6;
      if (a < 0.05) continue;
      const wx = Math.floor(state.cam.x / 600) * 600 + hash01(i + Math.floor(t * 0.7 + hash01(i * 3.1))) * 1200 - 600;
      const wy = state.cam.y - 200 + hash01(i * 7 + Math.floor(t * 0.7 + hash01(i * 3.1))) * (VORNE + 400);
      const x = bildX(wx);
      const y = bildY(wy);
      g.fillStyle = `rgba(255, 255, 255, ${a * 0.9})`;
      g.fillRect(x - 0.6, y - 3, 1.2, 6);
      g.fillRect(x - 3, y - 0.6, 6, 1.2);
    }
  }

  function zeichneGeister() {
    if (!gegner || state.phase === "bereit") return;
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    if (!orte.length) return;
    const namen = [];
    orte.forEach((o) => {
      if (o.ziel) return;
      const x = o.a / 2;
      const y = o.b;
      const r = ausC(o.c).r;
      const sx = bildX(x);
      const sy = bildY(y);
      if (sx > -60 && sx < view.cssW + 60 && sy > -60 && sy < view.cssH + 60) zeichneBall(x, y, r, 0.55 * o.blass, o.farbe);
      const dy = y - state.ball.y;
      namen.push({ ...o, sx, sy: sy - r * view.s - 6, weit: `${dy > 0 ? "+" : ""}${Math.round(dy / METER)} m` });
    });
    window.LernappGeist.namen(g, namen, { breit: view.cssW, hoch: view.cssH });
  }

  function textMitSchatten(text, x, y, farbe, gross) {
    g.font = `900 ${gross}px system-ui, sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineWidth = Math.max(3, gross * 0.18);
    g.strokeStyle = "rgba(20, 26, 60, 0.6)";
    g.strokeText(text, x, y);
    g.fillStyle = farbe;
    g.fillText(text, x, y);
  }

  function zeichneSchriften() {
    state.schriften.forEach((s) => {
      const a = clamp(s.leben / 0.35, 0, 1) * clamp((s.max - s.leben) / 0.12, 0, 1);
      g.globalAlpha = a;
      const y = bildY(state.ball.y) - (state.ball.r + 50) * view.s - (1 - s.leben / s.max) * 18;
      textMitSchatten(s.text, view.cssW / 2, Math.max(view.frei + 30, y), s.farbe, s.gross);
      g.globalAlpha = 1;
    });
  }

  function zeichneAnsage() {
    const a = state.ansage;
    if (!a) return;
    const k = clamp(a.leben / 0.4, 0, 1) * clamp((a.max - a.leben) / 0.2, 0, 1);
    g.globalAlpha = k;
    const gross = Math.round(clamp(Math.min(view.cssW * 0.065, view.cssH * 0.06), 18, 30));
    const y = view.frei + 10 + gross / 2;
    textMitSchatten(a.text, view.cssW / 2, y, a.farbe, gross);
    if (a.unter) textMitSchatten(a.unter, view.cssW / 2, y + gross * 0.6 + 12, "#ffffff", Math.round(gross * 0.52));
    g.globalAlpha = 1;
  }

  // Wie hoch er über dem Schnee fliegt (cm).
  function hoeheBei(luft) {
    if (!luft) return 0;
    const u = clamp(luft.t / luft.dauer, 0, 1);
    return 4 * 150 * luft.dauer * u * (1 - u);
  }

  // Die Stufe am Ball: ×1 bis ×4, rechts oben neben ihm.
  const STUFE_FARBE = ["#ffffff", "#bfe6ff", "#ffd36b", "#ff9ec7"];
  function zeichneStufe(b, z) {
    const S = view.s;
    const R = b.rBild * S * (1 + z / 240);
    const neu = state.stufeZeit !== undefined ? clamp(1 - (state.zeit - state.stufeZeit) / 0.6, 0, 1) : 0;
    const gross = Math.round(clamp(11 + 2 * state.stufe, 13, 19) * (1 + 0.45 * neu));
    const text = `×${state.stufe}`;
    g.font = `900 ${gross}px system-ui, sans-serif`;
    const w = g.measureText(text).width + gross * 0.7;
    const hh = gross * 1.3;
    const x = bildX(b.x) + R * 0.7 + 3;
    const y = bildY(b.y) - z * 0.25 * S - R * 0.7 - hh;
    g.fillStyle = "rgba(24, 30, 58, 0.72)";
    g.beginPath();
    if (g.roundRect) g.roundRect(x, y, w, hh, hh / 2);
    else g.rect(x, y, w, hh);
    g.fill();
    g.strokeStyle = STUFE_FARBE[state.stufe - 1];
    g.lineWidth = 1.5 + 2 * neu;
    g.stroke();
    g.fillStyle = STUFE_FARBE[state.stufe - 1];
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(text, x + w / 2, y + hh / 2 + 1);
  }

  function zeichnen() {
    if (!g || !ebenen) return;
    const dpr = view.dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const beben = state.beben > 0 && !ruhig() ? state.beben : 0;
    if (beben) g.translate((Math.random() - 0.5) * beben, (Math.random() - 0.5) * beben);
    zeichneBoden();
    const y0 = Math.max(state.cam.y - (view.by + 120) / view.s, lawineY(state.t) - 120);
    const y1 = state.cam.y + (view.cssH - view.by + 160) / view.s;
    zeichneWaldsaum();
    zeichneZonen(y0, y1);
    zeichneDeko(y0, y1);
    zeichneBaeche();
    zeichneSpur();
    const sti = stimmungBei(state.himmel);
    const st = STIMMUNGEN[sti];
    state.schanzen.forEach((s) => { if (s.y1 > y0 - 200 && s.y0 < y1 + 200) zeichneSchanze(s, st); });
    // Was steht, von hinten nach vorn – der Ball dazwischen, wo er ist.
    const liste = [];
    const L = state.hind;
    for (let i = Math.max(0, state.hindAb - 30); i < L.length; i += 1) {
      const o = L[i];
      if (o.y0 > y1 + 200) break;
      if (o.y1 < y0 - 300 || o.art === "bach") continue;
      if (o.platt) { zeichnePlatt(o, st); continue; }
      liste.push(o);
    }
    zeichneLichter(liste);
    const H = state.schneehaufen;
    for (let i = 0; i < H.length; i += 1) {
      const h = H[i];
      if (h.y < y0 - 100 || h.weg) continue;
      if (h.y > y1 + 100) break;
      liste.push({ art: "haufen", y: h.y, h });
    }
    const D = state.deko;
    for (let i = dekoAb(y0); i < D.length; i += 1) {
      const d = D[i];
      if (d.y > y1 + 200) break;
      if (!d.wald || d.y < y0 - 300) continue;
      liste.push(d);
    }
    liste.sort((a, c) => a.y - c.y);
    const b = state.ball;
    const z = hoeheBei(b.luft);
    let ballGemalt = state.schritt === "zerfallen" || (state.intro && state.intro.t < 0.25);
    const ballMalen = () => {
      ballGemalt = true;
      zeichneGeister();
      const r = state.intro ? b.rBild * glatt(state.intro.t / state.intro.dauer) : b.rBild;
      zeichneBall(b.x, b.y, r, 1, null, z);
    };
    // In der Luft ist er über allem.
    if (b.luft) ballGemalt = true;
    liste.forEach((o) => {
      if (!ballGemalt && o.y > b.y + 10) ballMalen();
      const alpha = sichtbarY(o.y);
      if (alpha <= 0.01) return;
      if (o.art === "haufen") { zeichneHaufen(o.h, st, sti); return; }
      if (o.art === "tor") { zeichneMauer(o, st); zeichneBogen(o, st, state.stufe); return; }
      if (o.art === "zaun") {
        if (alpha < 1) g.globalAlpha = alpha;
        zeichneZaun(o, st);
        g.globalAlpha = 1;
        zeichneMarke(o, state.stufe, alpha);
        return;
      }
      zeichneSprite(spriteFuer(o, sti), o.x, o.y, alpha);
      if (o.art === "chalet") zeichneRauch(o, st);
      if (o.hart) zeichneMarke(o, state.stufe, alpha);
    });
    if (!ballGemalt) ballMalen();
    if (b.luft && state.schritt !== "zerfallen") {
      zeichneGeister();
      zeichneBall(b.x, b.y, b.rBild, 1, null, z);
    }
    zeichneTeile();
    if (state.schritt !== "zerfallen" && !state.intro && state.phase !== "bereit") zeichneStufe(b, z);
    zeichneLawine();
    zeichneFlocken();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    zeichneSchriften();
    zeichneAnsage();
  }

  // ---------------------------------------------------------------------------
  // Was ihm unterwegs geschieht
  // ---------------------------------------------------------------------------
  // Ein Schneehaufen: Er nimmt ihn auf und wird sichtlich grösser.
  let haufenAb = 0;
  function haufenPruefen(nurBild = false) {
    const b = state.ball;
    const H = state.schneehaufen;
    while (haufenAb > 0 && H[haufenAb - 1].y > b.y - 300) haufenAb -= 1;
    while (haufenAb < H.length && H[haufenAb].y < b.y - 300) haufenAb += 1;
    for (let i = haufenAb; i < H.length; i += 1) {
      const h = H[i];
      if (h.y < b.y - 200) continue;
      if (h.y > b.y + 200) break;
      if (h.weg) continue;
      if (Math.hypot(h.x - b.x, h.y - b.y) > b.r + h.hr * 0.6) continue;
      h.weg = true;
      if (!nurBild) {
        b.r = Math.min(R_MAX, b.r + HAUFEN_R);
        state.haufen += 1;
      }
      puff(h.x, h.y, h.hr, 18);
      b.ww = Math.atan2(b.y - h.y, b.x - h.x);
      b.wa = 0.1;
      b.wt = 0;
      klang()?.ton?.("schneeball.haufen", { laut: 0.6, hoehe: 0.9 + 0.1 * state.stufe });
      kids()?.vibrate?.(5);
    }
  }

  // Ein Zaun, ein Schneemann, ein Schlitten, ein Holzstapel – platt.
  function plattWalzen(o, nurBild = false) {
    if (o.platt) return;
    o.platt = true;
    const b = state.ball;
    if (!nurBild) {
      state.platt += 1;
      const bonus = PLATT_BONUS * state.stufe;
      state.bonus += bonus;
      b.v *= 0.92;
      schrift(`Platt! +${bonus}`, "#ffe9a8", 24, 1.1);
    }
    puff(o.x, o.y, Math.max(30, o.rv || 40), 26);
    state.beben = Math.max(state.beben, 3);
    klang()?.ton?.("schneeball.platt", { laut: 0.7 });
    kids()?.vibrate?.(14);
  }

  // Über die Kante einer Schanze: Er fliegt – geradeaus, wie er kam.
  function abheben(s, nurBild = false) {
    const b = state.ball;
    b.luft = { t: 0, dauer: luftDauer(b.v, s.gross), gross: s.gross };
    if (!nurBild) state.spruenge += 1;
    klang()?.ton?.("schneeball.sprung", { laut: 0.7, hoehe: s.gross ? 0.85 : 1 });
    kids()?.vibrate?.(8);
  }

  function landen(nurBild = false) {
    const b = state.ball;
    const gross = b.luft?.gross;
    b.luft = null;
    puff(b.x, b.y, b.r, 14);
    b.ww = Math.PI / 2;
    b.wa = 0.12;
    b.wt = 0;
    klang()?.ton?.("schneeball.landung", { laut: 0.75 });
    kids()?.vibrate?.(10);
    if (nurBild) return;
    if (Math.abs(b.phi) < LANDE_GUT) {
      state.gelandet += 1;
      const bonus = LANDE_BONUS * state.stufe * (gross ? 2 : 1);
      state.bonus += bonus;
      schrift(`Gelandet! +${bonus}`, "#fff4c8", 26, 1.2);
    } else {
      b.v *= 0.85;
      schrift("Schief gelandet", "#ffffff", 20, 0.9);
    }
  }

  // Eine Wolke Pulverschnee.
  function puff(x, y, r, n) {
    if (ruhig()) return;
    for (let i = 0; i < n; i += 1) {
      const w = Math.random() * TAU;
      const v = 40 + Math.random() * 140;
      const leben = 0.4 + Math.random() * 0.4;
      state.teile.push({ x: x + Math.cos(w) * r * 0.5, y: y + Math.sin(w) * r * 0.5, vx: Math.cos(w) * v, vy: Math.sin(w) * v, r: 2 + Math.random() * 4, leben, max: leben });
    }
  }

  // Hat er eine neue Stufe? Das zeigt er gross – und beim ersten Mal, was
  // sie bedeutet.
  function stufePruefen() {
    const st = stufeBei(state.ball.r);
    if (st === state.stufe) return;
    const hoch = st > state.stufe;
    state.stufe = st;
    state.stufeZeit = state.zeit;
    if (hoch && st > state.stufeMax) {
      state.stufeMax = st;
      if (st === 2 && !state.erstes.stufe2) {
        state.erstes.stufe2 = true;
        ansage("×2 – jeder Meter zählt doppelt", "Zäune und Schneemänner walzt er jetzt platt", "#bfe6ff", 2.8);
      } else if (st === 3 && !state.erstes.stufe3) {
        state.erstes.stufe3 = true;
        ansage("×3", "Jetzt auch Schlitten und Holzstapel", "#ffd36b", 2.4);
      } else if (st === 4 && !state.erstes.stufe4) {
        state.erstes.stufe4 = true;
        ansage("×4 – so gross wird er", "Aber er lenkt träge", "#ff9ec7", 2.4);
      }
    }
    if (hoch) klang()?.ton?.("schneeball.stimmung", { laut: 0.5, hoehe: 0.8 + 0.12 * st });
  }

  // ---------------------------------------------------------------------------
  // Zerfallen
  // ---------------------------------------------------------------------------
  const ARTEN = ["wald", "lawine", "finger", "tanne", "fels", "zaun", "stadel", "chalet", "brunnen", "schneemann", "laterne", "holz", "schlitten", "bach", "gelaender", "bogen", "tor"];
  function zerfallen(was, nurBild = false) {
    if (state.schritt === "zerfallen") return;
    const b = state.ball;
    state.schritt = "zerfallen";
    state.zerfallen = { ...was, zeit: 0, x: b.x, y: b.y };
    b.luft = null;
    klangAus();
    if (!ruhig()) {
      const n = 60;
      const vx = Math.sin(b.phi) * b.v;
      const vy = Math.cos(b.phi) * b.v;
      for (let i = 0; i < n; i += 1) {
        const w = (i / n) * TAU + Math.random() * 0.2;
        const v = 60 + Math.random() * 220;
        const leben = 0.5 + Math.random() * 0.7;
        state.teile.push({ x: b.x + Math.cos(w) * b.r * 0.6, y: b.y + Math.sin(w) * b.r * 0.6, vx: Math.cos(w) * v + vx * 0.4, vy: Math.sin(w) * v + vy * 0.4, r: 2 + Math.random() * b.r * 0.22, leben, max: leben });
      }
      state.beben = 7;
    }
    klang()?.ton?.("schneeball.zerfall", { laut: 0.9 });
    if (was.art === "bach") klang()?.ton?.("schneeball.platsch", { laut: 0.7 });
    kids()?.vibrate?.([20, 30, 60]);
    if (nurBild) return;
    if (state.phase === "spiel") {
      gegner?.takt(state.punkte, { a: Math.round(b.x * 2), b: Math.round(b.y), c: -(1 + Math.max(0, ARTEN.indexOf(was.art))) });
    }
    stepTimer = window.setTimeout(finish, ruhig() ? 900 : STURZ_MS);
  }

  // ---------------------------------------------------------------------------
  // Die Physik
  // ---------------------------------------------------------------------------
  /*
   * In kleinen Schritten (TAKT): Mit Finger dreht er sich, ohne Finger rollt
   * er zurück in die Fallinie. Der Hang zieht sein Tempo zum Tempo des Hangs
   * mal cos seines Winkels; jede Kurve mit dem Finger kostet. Auf dem Eis
   * lenkt nichts und bremst kaum etwas, in der Luft gar nichts. Dann wird
   * nachgesehen: wie weit, wie gross, was er trifft.
   */
  function physik(dt) {
    const b = state.ball;
    const n = Math.max(1, Math.ceil(dt / TAKT - 1e-9));
    const h = dt / n;
    for (let i = 0; i < n; i += 1) {
      if (state.schritt === "zerfallen") return;
      const yAlt = b.y;
      if (b.luft) {
        b.luft.t += h;
      } else {
        const grund = zoneBei(b.x, b.y);
        if (grund !== b.grund && (grund === "sonne" || grund === "strasse" || grund === "salz")) klang()?.ton?.("schneeball.schmelz", { laut: 0.5 });
        b.grund = grund;
        const vH = vNatBei(b.y) * tempoFaktor(b.r);
        if (grund === "eis") {
          b.v += (vH * Math.cos(b.phi) - b.v) * (h / TAU_EIS);
        } else {
          const alt = b.phi;
          if (state.lenk) b.phi = clamp(b.phi + state.lenk * omegaBei(b.r) * h, -PHI_MAX, PHI_MAX);
          else b.phi -= b.phi * (h / TAU_RUECK);
          // Es kostet, ihn aus der Fallinie zu drehen – zurück nicht.
          const gedreht = Math.max(0, Math.abs(b.phi) - Math.abs(alt));
          b.v += (vH * Math.cos(b.phi) - b.v) * (h / TAU_V) - DREH_BREMS * gedreht * b.v;
        }
        if (b.v < 0) b.v = 0;
        if (grund === "sonne" || grund === "strasse" || grund === "salz") b.r = Math.max(R_MIN, b.r - SCHMELZ * h);
        else b.r = Math.min(R_MAX, b.r + (WACHS * b.v * h) / METER);
      }
      const vx = Math.sin(b.phi) * b.v;
      const vy = Math.cos(b.phi) * b.v;
      b.x += vx * h;
      b.y += vy * h;
      b.roll += vy * h;
      b.rollX += vx * h;
      state.t += h;
      b.wt += h;
      if (b.luft && b.luft.t >= b.luft.dauer) landen();
      if (!b.luft) {
        // Über die Kante einer Schanze?
        for (const s of state.schanzen) {
          if (yAlt < s.y1 && b.y >= s.y1 && Math.abs(b.x - s.x) <= s.b / 2) { abheben(s); break; }
        }
        if (!b.luft) haufenPruefen();
      }
      stufePruefen();
      if (b.y > state.weiteste) {
        state.roh += ((b.y - state.weiteste) / METER) * state.stufe;
        state.weiteste = b.y;
      }
      const punkte = Math.floor(state.roh + state.bonus);
      if (punkte !== state.punkte) {
        state.punkte = punkte;
        shell.setCount(punkte);
      }
      let o = trifft(b.x, b.y, state.t, b.r, true, Boolean(b.luft));
      while (o && o.platt) {
        plattWalzen(o.platt);
        o = trifft(b.x, b.y, state.t, b.r, true, Boolean(b.luft));
      }
      if (o) { zerfallen(o); return; }
    }
  }

  // ---------------------------------------------------------------------------
  // Die Lenkung
  // ---------------------------------------------------------------------------
  // Ein Druck gilt zu seiner Zeit, nicht erst im nächsten Bild: Bis dahin
  // rechnet die Physik mit dem alten Finger.
  function nachholen(jetzt) {
    if (state.phase !== "spiel" || state.schritt === "zerfallen") return;
    if (!Number.isFinite(jetzt) || !last) return;
    const mehr = clamp((jetzt - last) / 1000 - voraus, 0, 0.05);
    if (mehr > 0) {
      physik(mehr);
      voraus += mehr;
    }
  }

  function knoepfeZeigen(r) {
    knoepfe?.querySelector(".sn-knopf-l")?.classList.toggle("ist-an", r < 0);
    knoepfe?.querySelector(".sn-knopf-r")?.classList.toggle("ist-an", r > 0);
  }

  function lenkeNeu(jetzt) {
    const r = finger.length ? finger[finger.length - 1].r : 0;
    knoepfeZeigen(r);
    if (state.phase === "zuschauen" || r === state.lenk) return;
    nachholen(jetzt);
    state.lenk = r;
  }

  // Ein Finger (oder eine Taste) kommt: Er lenkt, bis er geht. Der erste
  // startet die Runde.
  function fingerAuf(id, r, jetzt) {
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    const da = finger.findIndex((f) => f.id === id);
    if (da >= 0) finger.splice(da, 1);
    finger.push({ id, r });
    if (state.phase === "bereit") losGehts();
    lenkeNeu(jetzt);
  }

  function fingerWeg(id, jetzt) {
    const da = finger.findIndex((f) => f.id === id);
    if (da < 0) return;
    finger.splice(da, 1);
    lenkeNeu(jetzt);
  }

  function alleWeg() {
    finger.length = 0;
    lenkeNeu(performance.now());
  }

  // Für die Prüfskripte und die Vorführung: lenken wie mit einem Finger –
  // -1 links, 1 rechts, 0 loslassen.
  function lenke(r, jetzt) {
    finger.length = 0;
    if (r) finger.push({ id: "auto", r: Math.sign(r) });
    if (r && state.phase === "bereit") losGehts();
    lenkeNeu(jetzt);
  }

  /*
   * Der Autopilot: welchen Finger er jetzt halten würde, um dem Weg zu
   * folgen (für die Prüfung und die Vorführung). Er schaut, wohin der Ball
   * in «vor» Sekunden zeigt, und zielt auf den Weg ein Stück voraus (blick
   * Sekunden Fahrt): Welcher der drei Griffe – links, keiner, rechts –
   * bringt ihn in «schritt» Sekunden am nächsten an diese Richtung?
   */
  function pilot({ vor = 0.06, blick = 0.32, schritt = 0.12, genau = false } = {}) {
    const b = state.ball;
    if (state.schritt !== "roll" || b.luft) return 0;
    if (b.grund === "eis") return 0;
    // Vor einer Schanze und vor dem Eis geht er gerade: Dort lenkt er
    // nicht mehr.
    for (const s of state.schanzen) {
      if (s.y1 > b.y && s.y0 - b.y < b.v * 0.35 + 40 && Math.abs(b.x - s.x) < s.b / 2 + 20) return 0;
    }
    for (const z of state.zonen) {
      if (z.y0 > b.y + b.v * 0.6 + 40) break;
      if (z.art === "eis" && z.y1 > b.y && b.x > z.x0 && b.x < z.x1) {
        // Gerade drauf: zurück in die Fallinie, und ein wenig zur Mitte.
        const soll = clamp((wegX(z.y0) - b.x) / 400, -0.12, 0.12);
        return b.phi > soll + 0.04 ? -1 : b.phi < soll - 0.04 ? 1 : 0;
      }
    }
    if (genau) return pilotGenau();
    let phi = b.phi;
    if (state.lenk) phi = clamp(phi + state.lenk * omegaBei(b.r) * vor, -PHI_MAX, PHI_MAX);
    else phi *= Math.exp(-vor / TAU_RUECK);
    const px = b.x + Math.sin(phi) * b.v * vor;
    const py = b.y + Math.cos(phi) * b.v * vor;
    const weit = clamp(b.v * blick, 70, 260);
    const yz = py + weit;
    const ziel = Math.atan2(wegX(yz) - px, yz - py);
    const om = omegaBei(b.r);
    const nachher = [
      clamp(phi - om * schritt, -PHI_MAX, PHI_MAX),
      phi * Math.exp(-schritt / TAU_RUECK),
      clamp(phi + om * schritt, -PHI_MAX, PHI_MAX),
    ];
    let best = 1;
    let fehler = Math.abs(nachher[1] - ziel);
    for (const i of [0, 2]) {
      const f = Math.abs(nachher[i] - ziel);
      if (f < fehler - 0.01) { fehler = f; best = i; }
    }
    return best - 1;
  }

  // Der genaue Autopilot (für die Prüfung, dass jeder Hang zu schaffen
  // ist): Er probiert jeden Griff eine Zehntelsekunde lang aus, danach je
  // den besten, und nimmt den, der ihn in sieben Zehntelsekunden am
  // nächsten am Weg hält.
  function pilotGenau() {
    const b = state.ball;
    const om = omegaBei(b.r);
    const h = 0.02;
    const probe = (erster) => {
      let x = b.x;
      let y = b.y;
      let phi = b.phi;
      let kosten = 0;
      const vor = clamp(b.v * 0.3, 90, 200);
      for (let i = 0; i < 35; i += 1) {
        let griff = erster;
        if (i >= 5) {
          const ziel = Math.atan2(wegX(y + vor) - x, vor);
          griff = ziel > phi + 0.05 ? 1 : ziel < phi - 0.05 ? (phi > 0.05 ? 0 : -1) : 0;
          if (griff === 0 && ziel < phi - 0.05 && phi < 0.05) griff = -1;
        }
        if (griff) phi = clamp(phi + griff * om * h, -PHI_MAX, PHI_MAX);
        else phi -= phi * (h / TAU_RUECK);
        x += Math.sin(phi) * b.v * h;
        y += Math.cos(phi) * b.v * h;
        kosten += Math.abs(x - wegX(y)) * (i < 5 ? 0.5 : 1);
      }
      return kosten;
    };
    let best = 0;
    let wert = probe(0);
    for (const g of [-1, 1]) {
      const w = probe(g);
      if (w < wert - 1) { wert = w; best = g; }
    }
    return best;
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    state.schritt = "roll";
    state.t = 0;
    host.dataset.zuschauen = "an";
    shell.setPhase("play");
    zuschauer.los();
    klangAn();
  }

  // Er liegt, wo die Aufzeichnung ihn hat (a: x in Halben, b: y, c: Grösse,
  // Finger und ob er fliegt; am Schluss negativ, woran er zerfiel).
  function zuschauenTakt(dt) {
    const st = zuschauer.stand();
    if (!st) return;
    const b = state.ball;
    if (state.schritt !== "zerfallen") {
      state.t = Math.max(state.t, st.t / 1000);
      const xAlt = b.x;
      const yAlt = b.y;
      b.x = st.a / 2;
      b.y = st.b;
      const vx = st.va / 2;
      const vy = st.vb;
      b.v = Math.hypot(vx, vy);
      if (b.v > 5) b.phi = Math.atan2(vx, vy);
      b.roll += b.y - yAlt;
      b.rollX += b.x - xAlt;
      b.wt += dt;
      b.grund = zoneBei(b.x, b.y);
      planBis(b.y + 3000, 2);
      const c = Math.round(st.c || 0);
      let punkte = Math.max(0, Math.floor(st.punkte));
      if (c < 0) {
        zerfallen({ art: ARTEN[-c - 1] || "wald" }, true);
        const lauf = zuschauer.lauf;
        if (lauf?.wert) punkte = Math.max(punkte, Math.floor(lauf.wert(lauf.dauer)));
      } else {
        const was = ausC(c);
        const rAlt = b.r;
        b.r = was.r;
        state.lenk = was.lenk;
        if (b.r > rAlt + 2) haufenPruefen(true);
        if (was.luft && !b.luft) {
          const s = state.schanzen.find((q) => Math.abs(b.y - q.y1) < 200 && Math.abs(b.x - q.x) < q.b);
          abheben(s || { gross: false }, true);
        } else if (!was.luft && b.luft) {
          landen(true);
        }
        if (b.luft) b.luft.t = Math.min(b.luft.dauer * 0.98, b.luft.t + dt);
        stufePruefen();
        const o = trifft(b.x, b.y, state.t, b.r, true, Boolean(b.luft));
        if (o?.platt) plattWalzen(o.platt, true);
      }
      if (punkte !== state.punkte) {
        state.punkte = punkte;
        shell.setCount(punkte);
      }
      klangStellen();
    }
    if (!zuschauer.weiter() && state.schritt !== "zerfallen") {
      zerfallen(trifft(b.x, b.y, state.t, b.r + 4) || { art: "wald" }, true);
    }
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  // Ein neuer Abschnitt: Ein besonderer wird vorher angesagt; eine neue
  // Stimmung bekommt ihren Namen.
  function abschnittPruefen() {
    const b = state.ball;
    const st = stimmungBei(b.y);
    if (st !== state.stimmung) {
      state.stimmung = st;
      schrift(STIMMUNGEN[st].name, "#fff6e0", 26, 2.4);
      klang()?.ton?.("schneeball.stimmung", { laut: 0.7 });
    }
    const A = state.abschnitte;
    const i = clamp(state.weg.nr[clamp(Math.floor(b.y / DY), 0, state.weg.nr.length - 1)] ?? 0, 0, A.length - 1);
    if (i === state.abschnitt) return;
    state.abschnitt = i;
    const naechster = A[i + 1];
    const sag = (text, unter, farbe) => {
      ansage(text, unter, farbe, 2.4);
      klang()?.ton?.("schneeball.ansage", { laut: 0.7 });
    };
    if (naechster?.art === "schanze") sag("Grosse Schanze voraus", "Gerade drauf – mit Tempo über den Bach", "#ffd9a8");
    else if (naechster?.art === "bach") sag("Bach voraus", "Über die Brücke – nur sie trägt", "#bfe6ff");
    else if (naechster?.art === "steil") sag("Steilhang voraus", "Er wird schnell – gerade halten", "#ffd9a8");
    else if (naechster?.art === "tor") sag(`Torbogen voraus: max ×${naechster.torStufe}`, naechster.y0 < 11000 ? "Zu gross? In der Sonne schmilzt er" : "Zu gross? Auf dem Salz schmilzt er", "#ffe9a8");
    else if (naechster?.art === "eis") sag("Eis voraus", "Dort lenkt er nicht – gerade drauf", "#d8f0ff");
    else if (naechster?.rampe && !state.erstes.rampe) {
      state.erstes.rampe = true;
      sag("Schanze voraus", "In der Luft lenkt er nicht", "#ffffff");
    }
    if (A[i].art === "steil") klang()?.ton?.("schneeball.steil", { laut: 0.6 });
    if (A[i].art === "bach") klang()?.ton?.("schneeball.bruecke", { laut: 0.5, verzoegerung: 0.6 });
  }

  // Die erste Sonne, die er sieht, erklärt sich.
  function zonenAnsagen() {
    if (state.erstes.sonne || state.ansage) return;
    const b = state.ball;
    for (const z of state.zonen) {
      if (z.y0 > b.y + 500) break;
      if (z.y1 < b.y || z.art === "eis") continue;
      state.erstes.sonne = true;
      ansage(z.art === "sonne" ? "Sonne" : z.art === "salz" ? "Salz" : "Gesalzene Strasse", z.art === "strasse" ? "Dort schmilzt er – schnell hinüber" : "Dort schmilzt er – drumherum, wenn es geht", "#ffd9a8", 2.4);
      klang()?.ton?.("schneeball.ansage", { laut: 0.6 });
      return;
    }
  }

  // Schnee, der ihm von den Seiten spritzt – in der Sonne Wasser.
  function spritzen(dt) {
    const b = state.ball;
    if (ruhig() || state.schritt !== "roll" || b.luft) return;
    const v = b.v;
    const n = v * dt * (b.grund === "eis" ? 0.015 : 0.06) * (1 + Math.abs(state.lenk) * 1.5);
    const w0 = Math.atan2(Math.cos(b.phi), Math.sin(b.phi));
    const nass = b.grund === "sonne" || b.grund === "strasse" || b.grund === "salz";
    for (let i = 0; i < n || Math.random() < n - i; i += 1) {
      const seite = state.lenk ? -state.lenk : Math.random() < 0.5 ? -1 : 1;
      const w = w0 + seite * (1.2 + Math.random() * 0.6);
      const sp = 30 + Math.random() * 60;
      state.teile.push({
        x: b.x + Math.cos(w) * b.r * 0.9, y: b.y + Math.sin(w) * b.r * 0.9,
        vx: Math.cos(w) * sp + Math.sin(b.phi) * v * 0.3, vy: Math.sin(w) * sp + Math.cos(b.phi) * v * 0.3,
        r: 1.5 + Math.random() * 2.5, leben: 0.35, max: 0.35, farbe: nass ? "rgba(170, 200, 230, A)" : null,
      });
      if (i > 6) break;
    }
  }

  function takt(dt, strecke = dt) {
    state.zeit += dt;
    const b = state.ball;
    if (state.ansage) { state.ansage.leben -= dt; if (state.ansage.leben <= 0) state.ansage = null; }
    if (state.intro) {
      state.intro.t += dt;
      if (state.intro.t >= state.intro.dauer) {
        state.intro = null;
        host.dataset.intro = "aus";
      }
    }
    if (state.phase === "zuschauen") {
      zuschauenTakt(dt);
      abschnittPruefen();
      knappPruefen();
    } else if (state.phase === "spiel" && state.schritt !== "zerfallen") {
      if (strecke > 0) physik(strecke);
      if (state.schritt !== "zerfallen") {
        abschnittPruefen();
        knappPruefen();
        zonenAnsagen();
      }
      klangStellen();
    }
    if (state.zerfallen) state.zerfallen.zeit += dt;
    if (state.beben > 0) state.beben = Math.max(0, state.beben - dt * 14);
    // Nahe Lawine: Es bebt.
    if (state.phase === "spiel" && state.schritt === "roll") {
      const nah = clamp(1 - (b.y - lawineY(state.t)) / 300, 0, 1);
      state.beben = Math.max(state.beben, nah * 2.5);
    }
    // Der Ball im Bild wächst und schmilzt weich.
    b.rBild += (b.r - b.rBild) * (1 - Math.exp(-dt * 9));
    spritzen(dt);
    // Die Spur – in der Luft keine.
    const S = state.spur;
    if (state.schritt === "roll" && state.phase !== "bereit" && !b.luft) {
      const l = S[S.length - 1];
      if (!l || Math.hypot(b.x - l.x, b.y - l.y) > 7) S.push({ x: b.x, y: b.y, r: b.r, neu: Boolean(l?.luft) });
      if (S.length > 4000) S.splice(0, 1000);
    } else if (b.luft && S.length) {
      S[S.length - 1].luft = true;
    }
    for (let i = state.teile.length - 1; i >= 0; i -= 1) {
      const t = state.teile[i];
      t.vx *= 1 - 3 * dt;
      t.vy *= 1 - 3 * dt;
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      t.leben -= dt;
      if (t.leben <= 0) state.teile.splice(i, 1);
    }
    if (state.teile.length > 400) state.teile.splice(0, state.teile.length - 400);
    for (let i = state.schriften.length - 1; i >= 0; i -= 1) {
      state.schriften[i].leben -= dt;
      if (state.schriften[i].leben <= 0) state.schriften.splice(i, 1);
    }
    // Der Abend schreitet mit dem Weg voran (geglättet).
    state.himmel += (b.y - state.himmel) * (1 - Math.exp(-dt * 1.5));

    // Die Kamera: längs genau mit dem Ball, quer weich hinterher – etwas in
    // die Richtung, in die er rollt. Nie so, dass er aus dem Bild gerät.
    if (state.schritt !== "zerfallen") {
      state.cam.y = b.y;
      const ziel = b.x + clamp(Math.sin(b.phi) * b.v * 0.35, -120, 120);
      const k = state.phase === "bereit" ? 1 : 1 - Math.exp(-dt * 3);
      state.cam.x += (ziel - state.cam.x) * k;
      const sx = bildX(b.x);
      const rand = (b.r + 30) * view.s;
      if (sx < rand) state.cam.x -= (rand - sx) / view.s;
      if (sx > view.cssW - rand) state.cam.x += (sx - view.cssW + rand) / view.s;
    }
    planBis(b.y + 3000, 1);

    if (state.phase === "spiel" && state.schritt !== "zerfallen") {
      gegner?.takt(state.punkte, { a: Math.round(b.x * 2), b: Math.round(b.y), c: inC(b.r, state.lenk, Boolean(b.luft)) });
    }
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = Math.max(last, now);
    const strecke = Math.max(0, dt - voraus);
    voraus = 0;
    messen();
    takt(dt, strecke);
    zeichnen();
  }

  // Die Runde beginnt: mit dem ersten Druck – oder im Live-Modus zum
  // gemeinsamen Start.
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.schritt = "roll";
    state.t = 0;
    state.ball.v = 70;
    if (state.intro) { state.intro = null; host.dataset.intro = "aus"; }
    shell.setPhase("play");
    gegner?.los();
    klangAn();
    kids()?.vibrate?.(8);
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function schrift(text, farbe, gross = 24, dauer = 1.6) {
    state.schriften = [{ text, farbe, gross, leben: dauer, max: dauer }];
  }

  function ansage(text, unter, farbe = "#ffffff", dauer = 2.2) {
    state.ansage = { text, unter, farbe, leben: dauer, max: dauer };
  }

  function startRun() {
    clearStep();
    stopLoop();
    klangAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.phase = "bereit";
    state.schritt = "start";
    state.punkte = 0;
    state.roh = 0;
    state.bonus = 0;
    state.weiteste = 0;
    state.t = 0;
    state.zeit = 0;
    state.himmel = 0;
    state.lenk = 0;
    finger.length = 0;
    state.ball = { x: 0, y: 0, phi: 0, v: 0, r: R0, rBild: R0, roll: 0, rollX: 0, ww: 0, wa: 0, wt: 9, luft: null, grund: null };
    state.stufe = 1;
    state.stufeMax = 1;
    state.stufeZeit = undefined;
    state.haufen = 0;
    state.platt = 0;
    state.spruenge = 0;
    state.gelandet = 0;
    state.knappe = 0;
    state.serie = 0;
    state.serieZeit = -9;
    state.erstes = {};
    state.zerfallen = null;
    state.teile = [];
    state.schriften = [];
    state.ansage = null;
    state.spur = [];
    state.beben = 0;
    zoneAb = 0;
    haufenAb = 0;
    weltNeu();
    voraus = 0;
    shell.setCount(0);
    gegner?.runde();
    delete host.dataset.zuschauen;

    // Beim ersten Start formt sich der Ball erst.
    state.intro = ersterStart && !zuschauer && !shell.live && !ruhig() ? { t: 0, dauer: 1.6 } : null;
    ersterStart = false;
    host.dataset.intro = state.intro ? "an" : "aus";

    shell.clear();
    const prompt = shell.el("p", "cm-prompt sn-prompt", "Links oder rechts halten lenkt – sammle Schnee!");
    shell.play.append(prompt, buildPlatz());
    state.cam = { x: 0, y: 0 };
    view.cssW = 0;
    view.cssH = 0;
    messen();

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 160 + ziel * 6);
    const start = performance.now();
    zahl.textContent = "0";
    const lauf = (now) => {
      if (!zahl.isConnected) return;
      const k = Math.min(1, (now - start) / dauer);
      zahl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k))));
      if (k < 1) window.requestAnimationFrame(lauf);
    };
    window.requestAnimationFrame(lauf);
  }
  const WARUM = {
    wald: "In den Waldrand gerollt",
    lawine: "Von der Lawine eingeholt",
    finger: "Zerdrückt",
    tanne: "An einer Tanne zerschellt",
    fels: "An einem Felsen zerschellt",
    zaun: "In einen Zaun gerollt",
    stadel: "An einen Heustadel geprallt",
    chalet: "An ein Chalet geprallt",
    brunnen: "In den Brunnen gerollt",
    schneemann: "In einen Schneemann gerollt",
    laterne: "An eine Laterne geprallt",
    holz: "In einen Holzstapel gerollt",
    schlitten: "Über einen Schlitten gestolpert",
    bach: "In den Bach gerollt",
    gelaender: "Ans Brückengeländer geprallt",
    bogen: "Zu gross für den Torbogen",
    tor: "An die Mauer geprallt",
  };
  const warumText = (was) => (was ? WARUM[was.art] || "" : "");

  function finish() {
    clearStep();
    stopLoop();
    klangAus();
    if (state.phase === "ende") return;
    state.phase = "ende";
    const punkte = state.punkte;
    const geist = gegner?.ende(punkte) || null;
    const vorher = Number(store.read()?.scores?.[0]) || 0;
    const rekord = punkte > vorher;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    const mehr = [`${Math.floor(state.weiteste / METER)} m`, `bis ×${state.stufeMax}`];
    if (state.spruenge) mehr.push(`${state.spruenge} ${state.spruenge === 1 ? "Sprung" : "Sprünge"}`);
    if (state.platt) mehr.push(`${state.platt} platt`);
    if (state.knappe) mehr.push(`${state.knappe}× haarscharf`);
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      detail: rekord ? `Neuer Rekord! · ${mehr.join(" · ")}` : [warumText(state.zerfallen), ...mehr].filter(Boolean).join(" · "),
      geist,
    });
    if (rekord) host.querySelector(".cm-result-detail")?.classList.add("sn-rekord");
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Schneeball",
    area: "geschwindigkeit",
    accent: "#F5A623",
    accentDark: "#b9741a",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "snowBall", fassung: "t2", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "snowBall", host, art: "tempo", fassung: "t2", alle: true, zufall }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Die linke Hälfte des Bildes lenkt nach links, die rechte nach rechts –
  // jeder Finger für sich. Ein Finger bleibt auf seiner Seite, bis er geht.
  // Nur Knöpfe bleiben Knöpfe.
  const zeitVon = (event) => (Math.abs(performance.now() - event.timeStamp) < 250 ? event.timeStamp : performance.now());
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    const rahmen = (feld || host).getBoundingClientRect();
    fingerAuf(event.pointerId, event.clientX < rahmen.left + rahmen.width / 2 ? -1 : 1, zeitVon(event));
  });
  window.addEventListener("pointerup", (event) => fingerWeg(event.pointerId, zeitVon(event)));
  window.addEventListener("pointercancel", (event) => fingerWeg(event.pointerId, zeitVon(event)));
  // Wer das Fenster verlässt, nimmt auch die Finger vom Bild.
  window.addEventListener("blur", alleWeg);

  // Pfeil links oder A, Pfeil rechts oder D. Leertaste und Enter starten nur.
  const seiteDerTaste = (event) => {
    if (event.key === "ArrowLeft" || event.code === "KeyA") return -1;
    if (event.key === "ArrowRight" || event.code === "KeyD") return 1;
    return 0;
  };
  document.addEventListener("keydown", (event) => {
    const r = seiteDerTaste(event);
    const start = event.key === " " || event.key === "Enter";
    if (!r && !start) return;
    if (document.activeElement?.tagName === "BUTTON") return;
    event.preventDefault();
    if (event.repeat) return;
    if (r) fingerAuf(r < 0 ? "taste-l" : "taste-r", r, zeitVon(event));
    else if (state.phase === "bereit") losGehts();
  });
  document.addEventListener("keyup", (event) => {
    const r = seiteDerTaste(event);
    if (r) fingerWeg(r < 0 ? "taste-l" : "taste-r", zeitVon(event));
  });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); klangAus(); });
  // Für die Prüfskripte und die Vorführung.
  window.LernappSchneeball = {
    METER, R0, R_MIN, R_MAX, STUFEN, HAUFEN_R, SCHMELZ, OMEGA0, PHI_MAX, TAU_RUECK, TAU_V, NAT, DREH_BREMS, STEIL, DY, KNAPP, SEITE, VORNE, HINTEN, TAKT, FASSUNG, STIMMUNGEN, state, view,
    takt, lenke, losGehts, physik, planBis, kursText, trifft, zoneBei, wegX, wegWert, vNatBei, vPlanBei, randBei, abschnittBei, hindernisBauen, hindernisEinreihen,
    vRef, sRef, tRef, luftBei, rRef, stufeBei, stufeBis, omegaBei, tempoFaktor, luftDauer, lawineY, pilot, stimmungBei, zeichnen, bildX, bildY, inC, ausC,
    // Eine feste Saat für die Prüfung (null: wieder frisch).
    halte: (saat) => zufall.halte?.(saat),
  };
})();
