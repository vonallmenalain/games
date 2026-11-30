/*
 * schneeball.js – Schneeball.
 * ---------------------------------------------------------------------------
 * Ein verschneiter Hang über einem Bergdorf, am Nachmittag. Oben liegt ein
 * Schneeball, und der Hang zieht ihn hinunter – zwischen Felsen und Tannen,
 * an Zäunen, Heustadeln und später an den Chalets des Dorfs vorbei. Man
 * berührt ihn nie. Eine Regel: Ein Tipp irgendwo aufs Bild stösst den
 * Schneeball vom Finger weg – umso stärker, je näher man tippt. Links von ihm
 * getippt rollt er nach rechts, hinter ihm getippt schneller, vor ihm
 * getippt bremst er. Wer ihn selbst trifft, zerdrückt ihn; wer an etwas
 * stösst, dem zerfällt er.
 *
 * Das Eigene: Er wächst. Mit jedem Meter nimmt er Schnee auf, wird grösser
 * und schwerer – ein Stoss wirkt schwächer, die Lücken zwischen Tannen,
 * Zäunen und Häusern werden für ihn enger, und der Hang wird steiler. Hinter
 * ihm löst sich eine Lawine und folgt dem Zeitplan: Wer zu viel bremst oder
 * trödelt, den holt sie ein. Gezählt werden die Meter.
 *
 * Die Welt kommt aus dem Zufall (zufall.js): ohne Turnier jedes Mal eine
 * andere, im Turnier für alle im selben Versuch dieselbe. Sie hängt nur an
 * der Saat, die Runde nur an Spielzeit, Saat und den Tipps (Zeit und Ort in
 * der Welt). Gebaut wird zuerst der Weg – Abschnitt um Abschnitt ein Schwung
 * hinüber, so weit und so eng, wie ein Ball dieser Grösse bei diesem Tempo
 * noch zu lenken ist (wegWeiter) –, dann um ihn herum die Hindernisse: Um den
 * Weg bleibt ein Schlauch aus Ball und Luft frei (hindernisseBauen). Wer
 * einfach geradeaus rollt, trifft den Riegel, der dort steht, wo der Weg
 * abbiegt. Jeder achte Abschnitt ist besonders, im festen Wechsel und vorher
 * angesagt: ein Bach mit einer Brücke und ein Steilhang.
 *
 * Das Bild: Der Hang von oben, die Sonne steht tief im Westen; Tannen,
 * Felsen und Häuser werfen lange Schatten. Mit dem Weg wird es Abend –
 * Nachmittag, Alpenglühen, Blaue Stunde, Sternennacht –, die Laternen und
 * Fenster gehen an. Alles, was steht, ist einmal gemalt und wird nur noch
 * aufgelegt (sprite); der Schnee ist eine Kachel. Man sieht auf jedem Gerät
 * gleich weit voraus (VORNE): Hochkant liegt der Ball in der Mitte, und man
 * sieht die Lawine kommen.
 *
 * Die Gegner (geist.js) rollen als Schneebälle aus Licht mit, und die besten
 * Läufe lassen sich anschauen (?zuschauen=): am selben Hang, gebaut mit
 * derselben Saat; die Stösse stehen in der Aufzeichnung, mit Richtung und
 * Abstand des Fingers.
 *
 * Eine Einheit ist ein Zentimeter, hundert sind ein Meter. x zählt quer
 * (nach rechts), y den Hang hinunter; der Ball startet bei (0, 0).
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
  // Der Ball: so gross am Start (Halbmesser), so gross höchstens; nach
  // S_WACHS Zentimetern Hang hat er gut sechs Zehntel davon zugelegt.
  const R0 = 22;
  const R_MAX = 66;
  const S_WACHS = 15000;
  // Wie schwer er für einen Stoss ist: (r / R0) hoch MASSE_EXP. Doppelt so
  // gross heisst gut 1,8-mal so träge.
  const MASSE_EXP = 1;
  // Der Stoss: J0 (cm/s) dicht am Rand eines Balls der Masse 1, halb so
  // stark D0 weiter weg, ab DMAX vom Rand nichts mehr. Wer näher als
  // BERUEHRT (mal r) an seine Mitte tippt, zerdrückt ihn.
  const J0 = 240;
  const D0 = 40;
  const DMAX = 290;
  const BERUEHRT = 0.85;
  // Die Physik: quer klingt ein Stoss in TAU_Q0 auf ein Drittel ab (der
  // Schnee bremst) – ist er gross und schwer, erst in TAU_Q1: Er behält
  // seinen Schwung. Längs findet er in TAU_L zum Tempo des Hangs zurück. Der Hang
  // trägt ihn NAT-mal so schnell wie den Zeitplan, im Steilhang STEIL-mal mehr.
  const TAU_Q0 = 1.1;
  const TAU_Q1 = 2.3;
  const TAU_L = 1.5;
  const NAT = 1.18;
  const STEIL = 1.4;
  // Der Zeitplan: So schnell rollt ein Ball im Plan den Hang hinunter – von
  // V0 cm in der Sekunde gegen V_MAX. Ihm folgt die Lawine, nach ihm ist der
  // Weg gebaut.
  const V0 = 180;
  const V_MAX = 560;
  const V_ZEIT = 55;
  // Die Luft: so viel Platz bleibt um den Weg, je Seite, zusätzlich zum Ball
  // – von L0 gegen L_MIN.
  const L0 = 150;
  const L_MIN = 10;
  const L_ZEIT = 16;
  const L_AB = 3;
  const SCHWER_ZEIT = 25;
  const SCHWER_AB = 4;
  // Wie stark der Weg den Ball lenken lässt (bei Masse 1): so schnell quer
  // (cm/s) und so stark umlenken (cm/s²) plant er höchstens.
  const Q0 = 200;
  const A0 = 260;
  const T_ABSCHNITT = 2.4;         // so viele Sekunden im Plan dauert ein Abschnitt
  const EINSTIEG = 2;              // so viele Abschnitte ohne Hindernis, geradeaus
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
  // vergleicht.
  const FASSUNG = "t1";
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
  const radiusBei = (y) => R0 + (R_MAX - R0) * (1 - Math.exp(-Math.max(0, y) / S_WACHS));
  const masseBei = (r) => (r / R0) ** MASSE_EXP;
  const tauQBei = (r) => TAU_Q0 + (TAU_Q1 - TAU_Q0) * clamp((r - R0) / (R_MAX - R0), 0, 1);
  // Die Lawine: So weit hinter dem Plan folgt ihre Front – anfangs gut sechs
  // Meter, bald zweieinhalb.
  const lawineAbstand = (t) => 250 + 420 * Math.exp(-Math.max(0, t) / 12);
  const lawineY = (t) => sRef(t) - lawineAbstand(t);

  const zahlText = (x, stellen = 1) => x.toFixed(stellen).replace(".", ",");

  // Wie stark ein Stoss aus dem Abstand d (zur Mitte des Balls, Halbmesser
  // r) ist – vor der Masse – und umgekehrt, wie weit weg man für einen Stoss
  // der Stärke j tippt.
  function stossBei(d, r) {
    const e = d - r;
    if (e >= DMAX) return 0;
    const q = Math.max(0, e) / D0;
    return (J0 / (1 + q * q)) * glatt((DMAX - e) / 70);
  }
  function abstandFuer(j, r) {
    let lo = r;
    let hi = r + DMAX;
    for (let i = 0; i < 24; i += 1) {
      const m = (lo + hi) / 2;
      if (stossBei(m, r) > j) lo = m; else hi = m;
    }
    return (lo + hi) / 2;
  }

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
  // phase:   "bereit" (noch nichts getippt), "spiel", "zuschauen", "ende"
  // schritt: "start" (er liegt oben), "roll", "zerfallen"
  const state = {
    phase: "bereit",
    schritt: "start",
    punkte: 0,
    weiteste: 0,             // so weit war er schon den Hang hinunter (für Punkte und Grösse)
    t: 0,                    // die Spielzeit; sie läuft bei null los
    zeit: 0,                 // die Uhr des Bildes
    // Der Ball: Ort, Tempo, Halbmesser, wie weit er gerollt ist (für das
    // Bild) und wie er sich nach dem letzten Stoss staucht.
    ball: { x: 0, y: 0, vx: 0, vy: 0, r: R0, roll: 0, rollX: 0, ww: 0, wa: 0, wt: 9 },
    stoesse: 0,
    letzterStoss: null,      // { w: Richtung vom Finger, d: Abstand }
    knappe: 0,               // so oft haarscharf vorbei
    serie: 0,
    serieZeit: -9,
    // Der Weg: alle DY cm ein Punkt – wo er quer liegt, die Luft, wann der
    // Plan dort ist, wie schnell der Hang dort trägt, zu welchem Abschnitt.
    weg: { x: [], L: [], t: [], vn: [], nr: [] },
    abschnitte: [],          // { nr, art, y0, y1, xa, xb, Ly, L, k, gebaut }
    hind: [],                // was steht (nach y0 geordnet)
    deko: [],                // was nur zum Bild gehört (Waldrand, Spuren …)
    baeche: [],              // { y0, y1, xc, iw }
    rand: { a: [0, 0], b: [0, 0] },
    hindAb: 0,
    abschnitt: -1,
    stimmung: 0,
    zerfallen: null,
    teile: [],
    stossBilder: [],
    schriften: [],
    ansage: null,
    spur: [],
    cam: { x: 0, y: 0 },
    himmel: 0,
    intro: null,
    pilotBis: 0,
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
  let tippRinge = null;
  let ersterStart = true;
  let ebenen = null;

  // s: Bildpunkte je Einheit; mx: wohin im Bild der Ball quer fällt (die
  // Mitte), by: wohin er hoch fällt. camBild: die Kamera des letzten Bildes
  // (dorthin hat der Finger gezielt).
  const view = { s: 1, dpr: 1, cssW: 0, cssH: 0, frei: 0, mx: 0, by: 0, camBild: { x: 0, y: 0 } };

  function clearStep() {
    if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; }
  }

  function stopLoop() {
    if (frame) { window.cancelAnimationFrame(frame); frame = null; }
  }

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  function klangAn() {
    rollen = klang()?.kulisse("schneeball.rollen") || null;
    rollen?.setze(0.2);
    rollen?.laut(0.2);
    grollen = klang()?.kulisse("schneeball.lawine") || null;
    grollen?.setze(0.3);
    grollen?.laut(0);
  }

  // Das Rollen wird mit dem Tempo lauter, das Grollen mit der Nähe der Lawine.
  function klangStellen() {
    const b = state.ball;
    const v = Math.hypot(b.vx, b.vy);
    rollen?.setze(clamp(0.15 + v / 900, 0.15, 0.9));
    rollen?.laut(clamp(0.1 + v / 1400, 0.1, 0.5));
    const nah = clamp(1 - (b.y - lawineY(state.t)) / 900, 0, 1);
    grollen?.setze(clamp(0.2 + nah * 0.7, 0.2, 0.9));
    grollen?.laut(0.08 + 0.55 * nah * nah);
  }

  function klangAus() {
    rollen?.stop();
    grollen?.stop();
    rollen = null;
    grollen = null;
  }

  // ---------------------------------------------------------------------------
  // Der Weg: Abschnitt um Abschnitt ein Schwung
  // ---------------------------------------------------------------------------
  /*
   * Ein Abschnitt dauert im Plan T_ABSCHNITT Sekunden. In ihm schwingt der Weg
   * weich (eine halbe Kosinuswelle) von xa nach xb. Wie weit, entscheidet,
   * was ein Ball dieser Grösse bei diesem Tempo noch schafft: quer nie
   * schneller als Q0 / Masse, nie stärker umgelenkt als A0 / Masse. Der
   * Einstieg führt geradeaus; ein Bach-Abschnitt auch (zur Brücke); im
   * Steilhang schwingt er halb so weit.
   *
   *   einstieg   die ersten EINSTIEG Abschnitte: kein Hindernis
   *   hang       ein Schwung zwischen Hindernissen
   *   bach       der 8., 24., 40. …: ein Bach quer über den Hang, über ihn
   *              führt eine Brücke
   *   steil      der 16., 32., 48. …: Der Hang trägt ihn STEIL-mal so schnell
   */
  const wegLaenge = () => Math.max(0, state.weg.x.length - 1) * DY;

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
    for (let i = 0; i < 160; i += 1) zH.push(zufall.zahl());
    const nr = n + 1;
    const art = n < EINSTIEG ? "einstieg" : nr % 8 === 0 ? ((nr / 8) % 2 === 1 ? "bach" : "steil") : "hang";
    const y0 = n ? state.abschnitte[n - 1].y1 : 0;
    const t0 = tRef(y0);
    const k = schwere(t0);
    const vp = vRef(t0);
    const lang = art === "steil" ? 1.5 : art === "bach" ? 1.25 : 1;
    const Ly = Math.max(300, Math.round((vp * T_ABSCHNITT * lang * (0.85 + 0.3 * z[0])) / DY) * DY);
    const r = radiusBei(y0 + Ly);
    const L = luftBei(tRef(y0 + Ly, t0));
    const m = masseBei(r);
    // Im Steilhang rollt er schneller, als der Plan es will: Gerechnet wird
    // mit dem Tempo, das der Hang ihm gibt.
    const v = vp * (art === "steil" ? STEIL * NAT : 1);
    let dxMax = Math.min((2 * Ly * (Q0 / m)) / (Math.PI * v), (2 * (A0 / m) * Ly * Ly) / (Math.PI * Math.PI * v * v));
    if (art === "steil") dxMax *= 0.5;
    if (n === 0) W.x.push(0);
    const xa = W.x[W.x.length - 1];
    const grenze = Math.max(40, RAND0 - RAND_WOG - r - L - 30);
    let xb = xa;
    if (art === "hang" || art === "steil") {
      const vorher = state.abschnitte[n - 1];
      const zuletzt = vorher ? Math.sign(vorher.xb - vorher.xa) : 0;
      let d = z[1] < 0.5 ? -1 : 1;
      // Meist zurück zur anderen Seite – ein Slalom; nie über den Rand.
      if (zuletzt && z[2] < 0.72) d = -zuletzt;
      if (xa > grenze * 0.45) d = -1;
      if (xa < -grenze * 0.45) d = 1;
      const anteil = z[4] < 0.1 ? 0.2 : 0.5 + 0.5 * z[3];
      xb = clamp(xa + d * dxMax * anteil, -grenze, grenze);
      // Wer geradeaus rollt, soll es nicht schaffen: Nach dem Einstieg
      // schwingt der Weg immer genug, dass ein Riegel dazwischen passt.
      if (n === EINSTIEG && Math.abs(xb - xa) < dxMax * 0.8) xb = clamp(xa + d * dxMax * 0.85, -grenze, grenze);
    }
    // Die Punkte: von y0 (ohne ihn, er gehört zum vorigen) bis y0 + Ly.
    const i0 = W.x.length;
    const iEnde = Math.round((y0 + Ly) / DY);
    let tt = W.t.length ? W.t[W.t.length - 1] : 0;
    if (n === 0) { W.L.push(luftBei(0)); W.t.push(0); W.vn.push(NAT * vRef(0)); W.nr.push(0); }
    for (let i = i0; i <= iEnde; i += 1) {
      const y = i * DY;
      const u = (y - y0) / Ly;
      W.x.push(xa + (xb - xa) * (1 - Math.cos(Math.PI * u)) / 2);
      tt = tRef(y, tt);
      W.t.push(tt);
      W.L.push(luftBei(tt));
      W.vn.push(NAT * vRef(tt));
      W.nr.push(n);
    }
    const ab = { nr: n, art, y0, y1: y0 + Ly, xa, xb, Ly, L, k, t0, zH, gebaut: false };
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
   * das Bild. Es passt nur, wenn es dem Weg nirgends näher kommt als der Ball
   * dort gross ist plus die Luft (schlauchFrei), und keinem anderen
   * Hindernis zu nahe. Drei Sorten je Abschnitt:
   *
   *   Riegel   steht dort, wo der Weg herkam – wer geradeaus rollt, trifft
   *            ihn; nach dem Einstieg in jedem Schwung, der weit genug ist
   *   Zange    steht knapp hinter der Kurve auf der Aussenseite – wer zu
   *            weit hinüberschiesst, trifft sie
   *   Füllung  irgendwo, mit der Zeit dichter
   */
  const ARTEN_ZONE = [
    // bis 90 m: die Alp
    { bis: 9000, w: { tanne: 3, fels: 3, zaun: 1.6, stadel: 1.4, schneemann: 0.4 } },
    // bis 170 m: der Wald über dem Dorf
    { bis: 17000, w: { tanne: 5, fels: 1.4, holz: 1, stadel: 1.2, zaun: 1.2, schneemann: 0.3 } },
    // dann das Dorf
    { bis: Infinity, w: { chalet: 3.4, tanne: 1.4, brunnen: 0.7, laterne: 0.8, schneemann: 0.35, schlitten: 0.5, zaun: 1.1, holz: 0.6, stadel: 0.6 } },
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
    const o = { art, x, y, v, v2, prims: [], minD: Infinity, gezaehlt: false };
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
      o.x1 = x - (Math.cos(w) * l) / 2; o.y1 = y - (Math.sin(w) * l) / 2;
      o.x2 = x + (Math.cos(w) * l) / 2; o.y2 = y + (Math.sin(w) * l) / 2;
      o.prims.push(stab(o.x1, o.y1, o.x2, o.y2, 7));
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
      const frei = radiusBei(y) + W.L[i] * f;
      if (abstandHindernis(o, x, y) < frei) return false;
    }
    return true;
  }

  // Steht es einem anderen zu nahe (auch dem Waldrand, dem Bach)?
  function platzFrei(o, abstand = 26) {
    if (o.x0 < randBei(o.y, -1) + 10 || o.x1 > randBei(o.y, 1) - 10) return false;
    for (const bach of state.baeche) {
      if (o.y1 > bach.y0 - 70 && o.y0 < bach.y1 + 70) return false;
    }
    const L = state.hind;
    for (let i = L.length - 1; i >= 0; i -= 1) {
      const p = L[i];
      if (p.y1 < o.y0 - 600) break;
      if (p.x0 > o.x1 + abstand || p.x1 < o.x0 - abstand || p.y0 > o.y1 + abstand || p.y1 < o.y0 - abstand) continue;
      if (p.art === "bach") return false;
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
    const ab = state.abschnitte[state.weg.nr[clamp(Math.round(y / DY), 0, state.weg.nr.length - 1)]];
    if (ab?.art === "steil") f = Math.max(f, 1.6);
    const o = hindernisBauen(art, x, y, z, z2, gross);
    if (!platzFrei(o) || !schlauchFrei(o, f)) return null;
    hindernisEinreihen(o);
    return o;
  }

  // Die Hindernisse eines Abschnitts – erst, wenn der Weg bis ans Ende des
  // nächsten steht (sie dürfen über die Grenze ragen).
  function hindernisseBauen(ab) {
    ab.gebaut = true;
    bauGrenze = state.abschnitte[ab.nr + 1].y1;
    const z = ab.zH;
    let zi = 0;
    const nz = () => z[(zi++) % z.length];
    if (ab.art === "einstieg") {
      // Im Einstieg steht nur weit weg vom Weg etwas – zum Anschauen.
      for (let v = 0; v < 14; v += 1) {
        const y = ab.y0 + nz() * ab.Ly;
        const seite = nz() < 0.5 ? -1 : 1;
        const x = seite * (250 + nz() * (RAND0 - 280));
        versuche(nz() < 0.6 ? "tanne" : "fels", x, y, nz() * 0.7, nz(), 1, 1.05);
      }
      dekoBauen(ab, nz);
      return;
    }
    const k = ab.k;
    const r = radiusBei(ab.y1);
    const dx = ab.xb - ab.xa;
    const d = Math.sign(dx) || (nz() < 0.5 ? -1 : 1);
    if (ab.art === "bach") {
      bachBauen(ab, nz);
    } else {
      // Der Riegel: wo der Weg herkam, gegen Ende des Abschnitts.
      if (Math.abs(dx) > 60) {
        for (let v = 0; v < 6; v += 1) {
          const art = artWaehlen(ab.y0, nz());
          const riegelArt = ["zaun", "laterne", "schlitten"].includes(art) ? "tanne" : art;
          const y = ab.y0 + ab.Ly * (0.72 + 0.22 * nz());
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
          const x = wegX(y) + d * (radiusBei(y) + wegWert("L", y) + halb + 6 + v * 16 + 20 * nz());
          if (versuche(zArt, x, y, o.v, o.v2, 1)) break;
        }
      }
      // Die Füllung.
      const anzahl = Math.round(lerp(5, 13, k) * (ab.Ly / 500) * (ab.art === "steil" ? 0.6 : 1));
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
          ? wegX(y) + (nz() < 0.5 ? -1 : 1) * (r + wegWert("L", y) + halb + 12 + 150 * nz())
          : lerp(links + halb + 20, rechts - halb - 20, nz());
        if (versuche(art, x, y, v1, v2, 1)) gesetzt += 1;
      }
    }
    // Zum Bild: der Waldrand, Spuren im Schnee, Grasbüschel.
    dekoBauen(ab, nz);
  }

  /*
   * Der Bach: quer über den ganzen Hang, in der Mitte des Abschnitts (dort
   * führt der Weg geradeaus). Über ihn eine Brücke, innen so breit wie der
   * Ball plus die Luft je Seite, mit Geländern. Wasser und Geländer sind
   * Formen wie alle anderen.
   */
  function bachBauen(ab, nz) {
    const yc = ab.y0 + ab.Ly * (0.45 + 0.1 * nz());
    const breit = lerp(80, 120, ab.k) * (0.9 + 0.2 * nz());
    const xc = wegX(yc);
    const r = radiusBei(yc + breit);
    const iw = r + Math.max(14, wegWert("L", yc) * 0.85);
    const y0 = yc - breit / 2;
    const y1 = yc + breit / 2;
    const bach = { y0, y1, xc, iw, welle: nz() * TAU, laenge: breit };
    state.baeche.push(bach);
    const WEIT = 2400;
    const o = { art: "bach", x: xc, y: yc, v: 0, v2: 0, prims: [], minD: Infinity, gezaehlt: false, bach };
    o.prims.push(poly([[xc - WEIT, y0], [xc - iw - 9, y0], [xc - iw - 9, y1], [xc - WEIT, y1]]));
    o.prims.push(poly([[xc + iw + 9, y0], [xc + WEIT, y0], [xc + WEIT, y1], [xc + iw + 9, y1]]));
    o.prims.push(stab(xc - iw - 5, y0 - 26, xc - iw - 5, y1 + 26, 5));
    o.prims.push(stab(xc + iw + 5, y0 - 26, xc + iw + 5, y1 + 26, 5));
    o.prims.forEach((p) => { p.gelaender = p.k === 1; });
    o.x0 = xc - WEIT; o.x1 = xc + WEIT; o.y0 = y0 - 31; o.y1 = y1 + 31;
    o.rv = 0;
    hindernisEinreihen(o);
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
    const ab = state.abschnitte.filter((a) => a.y0 < yB).map((a) => `${a.art[0]}${Math.round(a.xa)}>${Math.round(a.xb)}`);
    const hind = state.hind.filter((o) => o.y < yB).map((o) => `${o.art.slice(0, 2)}${Math.round(o.x)}/${Math.round(o.y)}`);
    return `${ab.join(",")} | ${hind.join(",")}`;
  }

  // ---------------------------------------------------------------------------
  // Was der Ball trifft
  // ---------------------------------------------------------------------------
  // Trifft ein Ball mit Halbmesser r an (x, y) zur Zeit t etwas? Dann was.
  // Nebenher merkt sich jedes Hindernis, wie knapp er an ihm vorbeikam.
  function trifft(x, y, t, r, merken = false) {
    if (x - r < randBei(y, -1) || x + r > randBei(y, 1)) return { art: "wald" };
    if (y - r * 0.3 < lawineY(t)) return { art: "lawine" };
    const L = state.hind;
    while (state.hindAb < L.length && L[state.hindAb].y1 < y - r - 400) state.hindAb += 1;
    for (let i = state.hindAb; i < L.length; i += 1) {
      const o = L[i];
      if (o.y0 > y + r + 60) break;
      if (o.x0 > x + r + 60 || o.x1 < x - r - 60 || o.y1 < y - r - 60) continue;
      for (let j = 0; j < o.prims.length; j += 1) {
        const p = o.prims[j];
        if (p.bx0 > x + r + 60 || p.bx1 < x - r - 60 || p.by0 > y + r + 60 || p.by1 < y - r - 60) continue;
        const d = abstandForm(p, x, y) - r;
        if (d < 0) return { art: p.gelaender ? "gelaender" : o.art, o };
        if (merken && d < o.minD) o.minD = d;
      }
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
      if (o.minD < KNAPP) {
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

    // Der Hinweis vor dem ersten Tipp: zwei Ringe hinter dem Ball – von dort
    // stösst ein Tipp ihn den Hang hinunter.
    const tipp = shell.el("span", "sn-tipp");
    tipp.setAttribute("aria-hidden", "true");
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 64 64");
    ["sn-tipp-ring", "sn-tipp-ring is-spaet"].forEach((klasse) => {
      const k = document.createElementNS(ns, "circle");
      k.setAttribute("class", klasse);
      k.setAttribute("cx", "32");
      k.setAttribute("cy", "32");
      k.setAttribute("r", "14");
      k.setAttribute("fill", "none");
      k.setAttribute("stroke", "#ffffff");
      k.setAttribute("stroke-width", "4");
      svg.append(k);
    });
    const punkt = document.createElementNS(ns, "circle");
    punkt.setAttribute("cx", "32");
    punkt.setAttribute("cy", "32");
    punkt.setAttribute("r", "8");
    punkt.setAttribute("fill", "#ffffff");
    svg.append(punkt);
    tipp.append(svg);
    tippRinge = tipp;
    feld.append(tipp);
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
    ringeStellen();
    if (!frame) zeichnen();
  }

  const bildX = (x) => view.mx + (x - state.cam.x) * view.s;
  const bildY = (y) => view.by + (y - state.cam.y) * view.s;

  function ringeStellen() {
    if (!tippRinge) return;
    const b = state.ball;
    tippRinge.style.left = `${Math.round(bildX(b.x))}px`;
    tippRinge.style.top = `${Math.round(bildY(b.y) - (b.r + 46) * view.s)}px`;
  }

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
      // Die Brücke: Bohlen, Geländer, Schnee.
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
      for (let q = a + 1; q < S.length; q += 1) g.lineTo(bildX(S[q].x), bildY(S[q].y) + dy);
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
    const x1 = bildX(o.x1);
    const y1 = bildY(o.y1);
    const x2 = bildX(o.x2);
    const y2 = bildY(o.y2);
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

  function zeichneBall(x, y, r, alpha = 1, geist = null) {
    const sx = bildX(x);
    const sy = bildY(y);
    const R = r * view.s;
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
    // Der Schatten.
    g.fillStyle = rgba(st.schatten, st.schattenA + 0.08);
    g.beginPath();
    g.ellipse(sx + SONNE.x * R * st.lang * 0.6, sy + SONNE.y * R * st.lang * 0.6, R * (1 + st.lang * 0.35), R * 0.92, Math.atan2(SONNE.y, SONNE.x), 0, TAU);
    g.fill();
    // Er staucht sich nach einem Stoss ein wenig.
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

  function zeichneStoesse() {
    state.stossBilder.forEach((s) => {
      const k = s.zeit / 0.4;
      const x = bildX(s.fx);
      const y = bildY(s.fy);
      g.strokeStyle = `rgba(255, 255, 255, ${0.8 * (1 - k)})`;
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(x, y, (8 + k * 26) * Math.max(0.8, view.s * 1.4), 0, TAU);
      g.stroke();
      // Linien zum Ball: die Richtung des Stosses.
      const bx = bildX(s.bx);
      const by = bildY(s.by);
      const dx = bx - x;
      const dy = by - y;
      const l = Math.hypot(dx, dy) || 1;
      g.strokeStyle = `rgba(255, 255, 255, ${0.55 * (1 - k) * clamp(s.kraft / 120, 0.25, 1)})`;
      g.lineWidth = 2;
      for (let j = -1; j <= 1; j += 1) {
        const nx = (-dy / l) * j * 7;
        const ny = (dx / l) * j * 7;
        const a = 0.25 + k * 0.4;
        g.beginPath();
        g.moveTo(x + dx * a + nx, y + dy * a + ny);
        g.lineTo(x + dx * (a + 0.25) + nx, y + dy * (a + 0.25) + ny);
        g.stroke();
      }
    });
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
      const r = radiusBei(y);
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
    zeichneDeko(y0, y1);
    zeichneBaeche();
    zeichneSpur();
    const sti = stimmungBei(state.himmel);
    const st = STIMMUNGEN[sti];
    // Was steht, von hinten nach vorn – der Ball dazwischen, wo er ist.
    const liste = [];
    const L = state.hind;
    for (let i = Math.max(0, state.hindAb - 30); i < L.length; i += 1) {
      const o = L[i];
      if (o.y0 > y1 + 200) break;
      if (o.y1 < y0 - 300 || o.art === "bach") continue;
      liste.push(o);
    }
    zeichneLichter(liste);
    const D = state.deko;
    for (let i = dekoAb(y0); i < D.length; i += 1) {
      const d = D[i];
      if (d.y > y1 + 200) break;
      if (!d.wald || d.y < y0 - 300) continue;
      liste.push(d);
    }
    liste.sort((a, b) => a.y - b.y);
    const b = state.ball;
    let ballGemalt = state.schritt === "zerfallen" || (state.intro && state.intro.t < 0.25);
    const ballMalen = () => {
      ballGemalt = true;
      zeichneGeister();
      const r = state.intro ? b.r * glatt(state.intro.t / state.intro.dauer) : b.r;
      zeichneBall(b.x, b.y, r);
    };
    liste.forEach((o) => {
      if (!ballGemalt && o.y > b.y + 10) ballMalen();
      const alpha = sichtbarY(o.y);
      if (alpha <= 0.01) return;
      if (o.art === "zaun") { zeichneZaun(o, st); return; }
      zeichneSprite(spriteFuer(o, sti), o.x, o.y, alpha);
      if (o.art === "chalet") zeichneRauch(o, st);
    });
    if (!ballGemalt) ballMalen();
    zeichneTeile();
    zeichneStoesse();
    zeichneLawine();
    zeichneFlocken();
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    zeichneSchriften();
    zeichneAnsage();
  }

  // ---------------------------------------------------------------------------
  // Der Stoss
  // ---------------------------------------------------------------------------
  // Ein Tipp an (fx, fy) in der Welt. Gibt zurück, wie stark er wirkte.
  function stoss(fx, fy) {
    const b = state.ball;
    const dx = b.x - fx;
    const dy = b.y - fy;
    const d = Math.hypot(dx, dy);
    if (d < b.r * BERUEHRT) {
      zerfallen({ art: "finger" });
      return 0;
    }
    const j = stossBei(d, b.r);
    state.stoesse += 1;
    state.letzterStoss = { w: Math.atan2(fy - b.y, fx - b.x), d };
    stossZeigen(fx, fy, j);
    if (j <= 0.01) return 0;
    const dv = j / masseBei(b.r);
    b.vx += (dx / d) * dv;
    b.vy += (dy / d) * dv;
    b.ww = Math.atan2(dy, dx);
    b.wa = Math.min(0.12, b.wa * Math.exp(-b.wt / 0.35) * 0.6 + (dv / J0) * 0.1);
    b.wt = 0;
    klang()?.ton?.("schneeball.stoss", { laut: 0.25 + 0.5 * (j / J0), hoehe: 0.8 + 0.3 * (j / J0) });
    kids()?.vibrate?.(4);
    return dv;
  }

  function stossZeigen(fx, fy, j) {
    if (ruhig()) return;
    const b = state.ball;
    state.stossBilder.push({ fx, fy, bx: b.x, by: b.y, kraft: j, zeit: 0 });
    if (state.stossBilder.length > 6) state.stossBilder.shift();
    // Ein Wölkchen Schnee, wo der Finger war.
    for (let i = 0; i < 6; i += 1) {
      const w = Math.random() * TAU;
      state.teile.push({ x: fx, y: fy, vx: Math.cos(w) * 60, vy: Math.sin(w) * 60, r: 3 + Math.random() * 3, leben: 0.4, max: 0.4 });
    }
  }

  // ---------------------------------------------------------------------------
  // Zerfallen
  // ---------------------------------------------------------------------------
  const ARTEN = ["wald", "lawine", "finger", "tanne", "fels", "zaun", "stadel", "chalet", "brunnen", "schneemann", "laterne", "holz", "schlitten", "bach", "gelaender"];
  function zerfallen(was, nurBild = false) {
    if (state.schritt === "zerfallen") return;
    const b = state.ball;
    state.schritt = "zerfallen";
    state.zerfallen = { ...was, zeit: 0, x: b.x, y: b.y };
    klangAus();
    if (!ruhig()) {
      const n = 60;
      for (let i = 0; i < n; i += 1) {
        const w = (i / n) * TAU + Math.random() * 0.2;
        const v = 60 + Math.random() * 220;
        const leben = 0.5 + Math.random() * 0.7;
        state.teile.push({ x: b.x + Math.cos(w) * b.r * 0.6, y: b.y + Math.sin(w) * b.r * 0.6, vx: Math.cos(w) * v + b.vx * 0.4, vy: Math.sin(w) * v + b.vy * 0.4, r: 2 + Math.random() * b.r * 0.22, leben, max: leben });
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
  // Längs zieht ihn der Hang zu seinem Tempo, quer bremst der Schnee. Dann
  // wird nachgesehen: wie weit, wie gross, was er trifft.
  function physik(dt) {
    const b = state.ball;
    const n = Math.max(1, Math.ceil(dt / TAKT - 1e-9));
    const h = dt / n;
    for (let i = 0; i < n; i += 1) {
      if (state.schritt === "zerfallen") return;
      const vn = vNatBei(b.y);
      b.vy += (vn - b.vy) * (h / TAU_L);
      b.vx -= b.vx * (h / tauQBei(b.r));
      b.x += b.vx * h;
      b.y += b.vy * h;
      b.roll += b.vy * h;
      b.rollX += b.vx * h;
      state.t += h;
      b.wt += h;
      if (b.y > state.weiteste) {
        state.weiteste = b.y;
        b.r = radiusBei(state.weiteste);
        const punkte = Math.floor(state.weiteste / METER);
        if (punkte !== state.punkte) {
          state.punkte = punkte;
          shell.setCount(punkte);
        }
      }
      const o = trifft(b.x, b.y, state.t, b.r, true);
      if (o) { zerfallen(o); return; }
    }
  }

  /*
   * Ein Tipp an der Stelle (sx, sy) des Bildes (CSS-Pixel) – zu der Zeit, zu
   * der er geschah. Der Ort zählt, wie er im letzten Bild war: Dorthin hat der
   * Finger gezielt.
   */
  function tippen(jetzt, sx = bildX(state.ball.x), sy = bildY(state.ball.y) - 60 * view.s) {
    const x = view.camBild.x + (sx - view.mx) / view.s;
    const y = view.camBild.y + (sy - view.by) / view.s;
    return tippeWelt(x, y, jetzt);
  }

  function tippeWelt(x, y, jetzt) {
    if (state.phase === "zuschauen" || state.phase === "ende") return 0;
    if (state.phase === "bereit") {
      losGehts();
      if (Math.hypot(x - state.ball.x, y - state.ball.y) < state.ball.r * 1.3) return 0;
    }
    if (state.phase !== "spiel" || state.schritt === "zerfallen") return 0;
    if (Number.isFinite(jetzt) && last) {
      const mehr = clamp((jetzt - last) / 1000 - voraus, 0, 0.05);
      if (mehr > 0) {
        physik(mehr);
        voraus += mehr;
      }
      if (state.schritt === "zerfallen") return 0;
    }
    return stoss(x, y);
  }

  /*
   * Der Autopilot: wohin er tippen würde, um dem Weg zu folgen (für die
   * Prüfung und die Vorführung). Er schaut, wo der Ball in «vor» Sekunden
   * ist (wenn sein Tipp ankommt), will dann quer zur Linie des Wegs (in
   * «zeit» Sekunden) und längs so schnell wie der Plan mal «tempo». Bis zum
   * nächsten Tipp (in «abstand») zieht der Hang das Tempo zu sich und bremst
   * der Schnee quer: So viel mehr muss der Stoss geben. Er tippt so nah, dass
   * es genau der fehlende Unterschied ist. «streu» streut den Ort des Tipps
   * (cm), wie ein Finger daneben liegt.
   */
  function pilot({ abstand = 0.22, vor = 0.1, zeit = 0.5, tempo = 1.04, streu = 0, nah = 0, zufallsZahl = Math.random } = {}) {
    const b = state.ball;
    if (state.phase !== "spiel" || state.schritt !== "roll") return null;
    if (state.t < state.pilotBis) return null;
    const vn = vNatBei(b.y);
    const px = b.x + b.vx * vor;
    const py = b.y + b.vy * vor;
    const tq = tauQBei(b.r);
    const vxv = b.vx * Math.exp(-vor / tq);
    const vyv = vn + (b.vy - vn) * Math.exp(-vor / TAU_L);
    const blick = Math.max(20, vyv * (abstand * 0.5 + 0.12));
    const yv = py + blick;
    const steig = (wegX(yv + 25) - wegX(yv - 25)) / 50;
    let vSoll = vPlanBei(py) * tempo;
    // Der Lawine nie zu nahe.
    const luft = py - lawineY(state.t + vor);
    if (luft < 260) vSoll = Math.max(vSoll, vRef(state.t) * 1.35);
    const vyZiel = vSoll;
    const vxZiel = steig * vyZiel + (wegX(py) - px) / zeit;
    const mL = (TAU_L / abstand) * (1 - Math.exp(-abstand / TAU_L));
    const mQ = (tq / abstand) * (1 - Math.exp(-abstand / tq));
    const vx0 = vxZiel / mQ;
    const vy0 = vn + (vyZiel - vn) / mL;
    const dvx = vx0 - vxv;
    const dvy = vy0 - vyv;
    const betrag = Math.hypot(dvx, dvy);
    if (betrag < 5) return null;
    const j = Math.min(betrag * masseBei(b.r), J0 * 0.97, stossBei(b.r + nah, b.r));
    const d = abstandFuer(j, b.r);
    state.pilotBis = state.t + abstand;
    let x = px - (dvx / betrag) * d;
    let y = py - (dvy / betrag) * d;
    if (streu > 0) {
      const u = Math.max(1e-9, zufallsZahl());
      const v = zufallsZahl();
      const m = Math.sqrt(-2 * Math.log(u));
      x += m * Math.cos(TAU * v) * streu;
      y += m * Math.sin(TAU * v) * streu;
    }
    return { x, y };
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
    shell.setPhase("play");
    zuschauer.los();
    klangAn();
  }

  // Er liegt, wo die Aufzeichnung ihn hat (a: x in Halben, b: y, c: die
  // Stösse und woher der letzte kam; am Schluss negativ, woran er zerfiel).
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
      b.vx = st.va / 2;
      b.vy = st.vb;
      b.roll += b.y - yAlt;
      b.rollX += b.x - xAlt;
      b.wt += dt;
      if (b.y > state.weiteste) {
        state.weiteste = b.y;
        b.r = radiusBei(state.weiteste);
      }
      planBis(b.y + 3000, 2);
      trifft(b.x, b.y, state.t, b.r, true);
      const c = Math.round(st.c || 0);
      let punkte = Math.max(0, Math.floor(st.punkte));
      if (c < 0) {
        zerfallen({ art: ARTEN[-c - 1] || "wald" }, true);
        const lauf = zuschauer.lauf;
        if (lauf?.wert) punkte = Math.max(punkte, Math.floor(lauf.wert(lauf.dauer)));
      } else {
        const zahl = Math.floor(c / 1024);
        while (state.stoesse < zahl) {
          state.stoesse += 1;
          if (state.stoesse < zahl) continue;
          const w = ((Math.floor(c / 32) % 32) / 32) * TAU;
          const d = (c % 32) * 9 + b.r;
          const fx = b.x + Math.cos(w) * d;
          const fy = b.y + Math.sin(w) * d;
          const j = stossBei(d, b.r);
          stossZeigen(fx, fy, j);
          if (stossBei(d + 4.5, b.r) <= 0.01) continue;
          b.ww = Math.atan2(-Math.sin(w), -Math.cos(w));
          b.wa = Math.min(0.12, b.wa * Math.exp(-b.wt / 0.35) * 0.6 + (j / masseBei(b.r) / J0) * 0.1);
          b.wt = 0;
          klang()?.ton?.("schneeball.stoss", { laut: 0.25 + 0.5 * (j / J0), hoehe: 0.8 + 0.3 * (j / J0) });
        }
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
    if (naechster?.art === "bach") {
      ansage("Bach voraus", "Über die Brücke – nur sie trägt", "#bfe6ff", 2.4);
      klang()?.ton?.("schneeball.ansage", { laut: 0.7 });
    } else if (naechster?.art === "steil") {
      ansage("Steilhang voraus", "Er wird schnell – bremsen, wo es eng wird", "#ffd9a8", 2.4);
      klang()?.ton?.("schneeball.ansage", { laut: 0.7 });
    }
    if (A[i].art === "steil") klang()?.ton?.("schneeball.steil", { laut: 0.6 });
    if (A[i].art === "bach") klang()?.ton?.("schneeball.bruecke", { laut: 0.5, verzoegerung: 0.6 });
  }

  // Schnee, der ihm von den Seiten spritzt.
  function spritzen(dt) {
    const b = state.ball;
    if (ruhig() || state.schritt !== "roll") return;
    const v = Math.hypot(b.vx, b.vy);
    const n = v * dt * 0.06;
    for (let i = 0; i < n || Math.random() < n - i; i += 1) {
      const seite = Math.random() < 0.5 ? -1 : 1;
      const w = Math.atan2(b.vy, b.vx) + seite * (1.2 + Math.random() * 0.6);
      const sp = 30 + Math.random() * 60;
      state.teile.push({ x: b.x + Math.cos(w) * b.r * 0.9, y: b.y + Math.sin(w) * b.r * 0.9, vx: Math.cos(w) * sp + b.vx * 0.3, vy: Math.sin(w) * sp + b.vy * 0.3, r: 1.5 + Math.random() * 2.5, leben: 0.35, max: 0.35 });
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
    spritzen(dt);
    // Die Spur.
    const S = state.spur;
    if (state.schritt === "roll" && state.phase !== "bereit") {
      const l = S[S.length - 1];
      if (!l || Math.hypot(b.x - l.x, b.y - l.y) > 7) S.push({ x: b.x, y: b.y, r: b.r });
      if (S.length > 4000) S.splice(0, 1000);
    }

    for (let i = state.stossBilder.length - 1; i >= 0; i -= 1) {
      state.stossBilder[i].zeit += dt;
      if (state.stossBilder[i].zeit > 0.4) state.stossBilder.splice(i, 1);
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
      const ziel = b.x + clamp(b.vx * 0.35, -120, 120);
      const k = state.phase === "bereit" ? 1 : 1 - Math.exp(-dt * 3);
      state.cam.x += (ziel - state.cam.x) * k;
      const sx = bildX(b.x);
      const rand = (b.r + 30) * view.s;
      if (sx < rand) state.cam.x -= (rand - sx) / view.s;
      if (sx > view.cssW - rand) state.cam.x += (sx - view.cssW + rand) / view.s;
    }
    planBis(b.y + 3000, 1);

    if (state.phase === "spiel" && state.schritt !== "zerfallen") {
      const ls = state.letzterStoss;
      const c = state.stoesse * 1024 + (ls ? (((Math.round((ls.w / TAU) * 32) % 32) + 32) % 32) * 32 + clamp(Math.round((ls.d - b.r) / 9), 0, 31) : 0);
      gegner?.takt(state.punkte, { a: Math.round(b.x * 2), b: Math.round(b.y), c });
    }
    if (state.phase === "bereit") ringeStellen();
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = Math.max(last, now);
    const strecke = Math.max(0, dt - voraus);
    voraus = 0;
    messen();
    takt(dt, strecke);
    view.camBild = { x: state.cam.x, y: state.cam.y };
    zeichnen();
  }

  // Die Runde beginnt: mit dem ersten Tipp – oder im Live-Modus zum
  // gemeinsamen Start.
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.schritt = "roll";
    state.t = 0;
    state.ball.vy = 60;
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
    state.weiteste = 0;
    state.t = 0;
    state.zeit = 0;
    state.himmel = 0;
    state.ball = { x: 0, y: 0, vx: 0, vy: 0, r: R0, roll: 0, rollX: 0, ww: 0, wa: 0, wt: 9 };
    state.stoesse = 0;
    state.letzterStoss = null;
    state.knappe = 0;
    state.serie = 0;
    state.serieZeit = -9;
    state.zerfallen = null;
    state.teile = [];
    state.stossBilder = [];
    state.schriften = [];
    state.ansage = null;
    state.spur = [];
    state.pilotBis = 0;
    state.beben = 0;
    weltNeu();
    voraus = 0;
    shell.setCount(0);
    gegner?.runde();

    // Beim ersten Start formt sich der Ball erst.
    state.intro = ersterStart && !zuschauer && !shell.live && !ruhig() ? { t: 0, dauer: 1.6 } : null;
    ersterStart = false;
    host.dataset.intro = state.intro ? "an" : "aus";

    shell.clear();
    const prompt = shell.el("p", "cm-prompt sn-prompt", "Tippe neben den Schneeball – der Stoss treibt ihn vom Finger weg. Er wächst!");
    shell.play.append(prompt, buildPlatz());
    state.cam = { x: 0, y: 0 };
    view.camBild = { x: 0, y: 0 };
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
    finger: "Mit dem Finger zerdrückt",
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
    const mehr = [`Ball ${zahlText((state.ball.r * 2) / METER, 2)} m gross`];
    if (state.knappe) mehr.push(`${state.knappe}× haarscharf`);
    shell.showResult({
      label: "Deine Meter",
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
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); } },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "snowBall", fassung: "t1", zufall, einheit: "m", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "snowBall", host, art: "tempo", fassung: "t1", alle: true, zufall }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Ein Tipp irgendwo aufs Bild: Von dort kommt der Stoss. Nur Knöpfe
  // bleiben Knöpfe.
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width) return;
    const t = Math.abs(performance.now() - event.timeStamp) < 250 ? event.timeStamp : performance.now();
    tippen(t, (event.clientX - rect.left) * (view.cssW / rect.width), (event.clientY - rect.top) * (view.cssH / rect.height));
  });

  // Mit der Tastatur: ein Stoss aus mittlerem Abstand – ← schiebt nach
  // links, → nach rechts, ↓ und Leertaste den Hang hinunter, ↑ bremst.
  const TASTEN = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowDown: [0, -1], " ": [0, -1], Enter: [0, -1], ArrowUp: [0, 1] };
  document.addEventListener("keydown", (event) => {
    const r = TASTEN[event.key];
    if (!r) return;
    if (document.activeElement?.tagName === "BUTTON") return;
    event.preventDefault();
    if (event.repeat) return;
    const b = state.ball;
    const d = b.r + 45;
    tippeWelt(b.x + r[0] * d, b.y + r[1] * d, performance.now());
  });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); klangAus(); });
  // Für die Prüfskripte und die Vorführung. tippeWelt(x, y) nimmt
  // Weltkoordinaten, tippen(jetzt, sx, sy) CSS-Pixel der Leinwand.
  window.LernappSchneeball = {
    METER, R0, R_MAX, J0, D0, DMAX, BERUEHRT, TAU_Q0, TAU_Q1, TAU_L, tauQBei, NAT, STEIL, DY, KNAPP, SEITE, VORNE, HINTEN, TAKT, FASSUNG, STIMMUNGEN, state, view,
    takt, tippen, tippeWelt, losGehts, physik, planBis, kursText, trifft, wegX, wegWert, vNatBei, vPlanBei, randBei,
    vRef, sRef, tRef, luftBei, radiusBei, masseBei, lawineY, stossBei, abstandFuer, pilot, stimmungBei, zeichnen, bildX, bildY,
  };
})();
