/*
 * kugelfisch.js – Kugelfisch.
 * ---------------------------------------------------------------------------
 * Ein Korallenriff bei Nacht, von der Seite gesehen. Die Strömung trägt einen
 * kleinen Kugelfisch von selbst nach rechts, langsam immer schneller. Eine
 * Regel: Halten bläst ihn auf, Loslassen lässt die Luft raus.
 *
 * Aufgeblasen ist er gross, stachlig und steigt; schlank ist er klein und
 * sinkt. Beides hängt zusammen, und beides braucht einen Moment: Wer drückt,
 * dem schwillt er in drei Zehntelsekunden ganz an, wer loslässt, dem fällt er
 * in gut vier wieder zusammen – und erst ab der Hälfte steigt er.
 *
 * Unten liegt Sand, auf dem er ausruhen darf. Alles andere sticht oder
 * brennt: Riffblöcke voller Seeigel, Felsdächer mit Feuerkorallen, Vorhänge
 * aus Quallen. Unter einem tiefen Felsbogen passt nur, wer schlank ist – und
 * schlank sinkt er. Und dann die Räuber: Ein Barrakuda schiesst von vorn
 * heran, eine Muräne schnappt aus ihrem Loch im Riff. Beide schnappen nur
 * nach einem schlanken Fisch – wer im Augenblick des Bisses aufgeblasen ist,
 * schreckt sie mit seinen Stacheln ab. Gross sein heisst aber steigen, Richtung
 * Decke. Ein Ring um den Kopf des Räubers schliesst sich, bis er zubeisst.
 *
 * Gebaut wird das Riff aus dem Zufall (zufall.js): ohne Turnier jedes Mal ein
 * anderes, im Turnier für alle im selben Versuch dasselbe. Es ist immer zu
 * schaffen, weil zuerst ein Weg entsteht – wann er aufbläst und wann er
 * loslässt (plan.halten) – und dann das Riff darum (Abschnitte, Absichten).
 * Um den Weg liegt ein Band: Darin bleibt, wer bis zu `luftBei` Sekunden
 * früher oder später drückt und loslässt. Gerechnet wird das Band nicht nur
 * mit einem verschobenen Druck, sondern mit zweien hintereinander (varianteRechnen):
 * Wer einmal zu lang hält und gleich wieder, ist noch drin. Dächer, Blöcke
 * und Bögen liegen genau ausserhalb dieses Bands, mit einem kleinen Rand.
 *
 * Die Strömung hängt nur an der Spielzeit (xBei), der Fisch nur an Zeit und
 * Eingabe – genau gerechnet (fisch), wie fein auch geteilt wird. So sehen Weg,
 * Spiel, Autopilot und Zuschauen dieselbe Bahn.
 *
 * Das Bild: Wasser, Lichtfinger des Mondes und das ferne Riff sind einmal
 * gemalt (hintergrundBild, fernBild) und werden aufgelegt; das Riff selbst
 * wird in Stücken gemalt (Stuecke), sobald es feststeht, und dann Punkt auf
 * Punkt aufgelegt. Je Bild kommen nur Plankton, Quallenschein, Räuber, Ringe,
 * Blasen und der Fisch dazu.
 *
 * Zwanzig Einheiten sind ein Meter. x zählt voraus, y nach oben.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "kugelfisch") return;

  const host = document.querySelector("#kg-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall. Nur das Riff zieht daraus – der Weg, die Räuber, die Art der
  // Dächer. Was im Sand liegt, wie Plankton treibt und was aufsprudelt, hängt
  // an festen Zahlen oder an Math.random.
  const zufall = window.LernappZufall?.fuer?.("pufferFish") || {
    neu() {},
    zahl: () => Math.random(),
  };

  // ---------------------------------------------------------------------------
  // Die Regeln
  // ---------------------------------------------------------------------------
  const METER = 20;
  const TAKT = 1 / 240;
  // Der Fisch: schlank R0, aufgeblasen R1 (Halbmesser). Wie schnell er sinkt
  // oder steigt, hängt allein daran, wie aufgeblasen er ist (p, 0 bis 1):
  // schlank sinkt er mit V_SINK, ganz aufgeblasen steigt er mit V_STEIG.
  const R0 = 10;
  const R1 = 20;
  const V_SINK = 88;
  const V_STEIG = 96;
  const VA = -V_SINK;
  const VB = V_SINK + V_STEIG;
  const P_NEUTRAL = V_SINK / VB;
  // So lange braucht er, um ganz anzuschwellen (T_AUF) und ganz zusammenzufallen.
  const T_AUF = 0.3;
  const T_AB = 0.42;
  // Ein Räuber beisst nur, wer im Augenblick des Bisses weniger als so weit
  // aufgeblasen ist. Wer es erst in den letzten PERFEKT Sekunden geworden ist
  // – oder es nur noch so kurz bleibt –, bekommt «Stachelschreck!».
  const P_SCHRECK = 0.7;
  const REICH = P_SCHRECK * T_AUF;
  const PERFEKT = 0.14;
  const KNAPP = 1.5;                  // so nah an Stachel oder Nessel: «Haarscharf!»
  // Die Strömung nach der Spielzeit: von knapp 5 auf 9 Meter in der Sekunde.
  const V0 = 95;
  const VMAX = 180;
  const TW = 80;
  // Die Luft um den Weg: so viele Sekunden früher oder später darf gedrückt
  // und losgelassen werden. Dazu ein Rand in Einheiten.
  const E0 = 0.14;
  const E_MIN = 0.014;
  const E_WEG = 14;
  const M0 = 9;
  const M_MIN = 2;
  // Der Einstieg: Auf den ersten EIN_M Metern läuft die Uhr der Schwierigkeit
  // (schwerUhr) nur mit EIN_TEMPO – die Luft um den Weg, der Rand und der
  // Raum über dem Sand bleiben dort grösser, Räuber, Felder und Muränen
  // kommen später, und kein Räuber beisst unter einem engen Dach. Danach holt
  // sie über EIN_NACH Sekunden auf und ist wieder die bisherige Kurve.
  const EIN_M = 140;
  const EIN_TEMPO = 0.4;
  const EIN_NACH = 25;
  // So viel Wasser liegt über dem Sand, wo das Dach nicht eng sein muss.
  const RAUM0 = 230;
  const RAUM_MIN = 150;
  const RAUM_WEG = 50;
  const H_MIN = 15;                 // so hoch ist ein Riffblock mindestens
  const H_MAX = 150;
  const DX = 4;                     // Abstand der Proben von Boden und Dach
  const EINSTIEG = 1.6;             // so lange liegt er am Anfang auf dem Sand
  const STURZ_MS = 1250;
  const STUECK = 160;               // so breit ist ein gemaltes Stück Riff

  // Die Stimmungen nach der Strecke (Meter).
  const STIMMUNGEN = [
    {
      m: 0, name: "Dämmerung",
      oben: [44, 120, 146], unten: [6, 30, 58], licht: [255, 220, 170], sand: [190, 170, 128], sandTief: [58, 52, 58],
      fels: [62, 52, 80], felsTief: [18, 16, 36], plankton: [170, 255, 226], quelle: [255, 150, 200], ferne: [20, 70, 96],
    },
    {
      m: 110, name: "Nacht",
      oben: [18, 58, 110], unten: [3, 12, 36], licht: [196, 216, 255], sand: [126, 136, 150], sandTief: [30, 34, 54],
      fels: [44, 44, 78], felsTief: [10, 12, 30], plankton: [150, 240, 255], quelle: [190, 150, 255], ferne: [10, 36, 72],
    },
    {
      m: 240, name: "Leuchtgarten",
      oben: [36, 24, 92], unten: [6, 4, 28], licht: [176, 146, 255], sand: [100, 96, 134], sandTief: [24, 18, 48],
      fels: [50, 34, 82], felsTief: [12, 8, 30], plankton: [120, 255, 190], quelle: [255, 120, 220], ferne: [26, 16, 64],
    },
    {
      m: 380, name: "Tiefseekante",
      oben: [10, 26, 50], unten: [0, 3, 10], licht: [90, 180, 230], sand: [64, 74, 90], sandTief: [10, 14, 24],
      fels: [30, 36, 56], felsTief: [4, 6, 16], plankton: [80, 220, 255], quelle: [120, 210, 255], ferne: [4, 18, 36],
    },
  ];
  const FARBEN = ["oben", "unten", "licht", "sand", "sandTief", "fels", "felsTief", "plankton", "quelle", "ferne"];

  const TOP_COUNT = 5;
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.kugelfisch", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
  const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const rgb = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
  const rgba = (c, alpha) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha})`;

  function hash01(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  // Die Strömung: genau nach der Zeit, und die Strecke ist ihr Integral.
  const vBei = (t) => V0 + (VMAX - V0) * (1 - Math.exp(-Math.max(0, t) / TW));
  const xBei = (t) => (t <= 0 ? V0 * t : V0 * t + (VMAX - V0) * (t - TW * (1 - Math.exp(-t / TW))));
  function tBeiX(x) {
    if (x <= 0) return x / V0;
    let t = x / V0;
    for (let i = 0; i < 30; i += 1) {
      const d = (xBei(t) - x) / vBei(t);
      t -= d;
      if (Math.abs(d) < 1e-9) break;
    }
    return t;
  }
  const meterBei = (x) => Math.max(0, x / METER);
  const radius = (p) => R0 + (R1 - R0) * p;

  // Der Sand: ein paar sanfte Dünen, für alle dieselben.
  const sandBei = (x) => 14 * Math.sin(x / 260) + 7 * Math.sin(x / 97 + 1.7) + 3 * Math.sin(x / 41 + 0.4);

  let tEin = null;
  const tEinBei = () => (tEin === null ? (tEin = tBeiX(EIN_M * METER)) : tEin);
  function schwerUhr(t) {
    const te = tEinBei();
    if (t <= te) return Math.max(0, t) * EIN_TEMPO;
    const k = glatt((t - te) / EIN_NACH);
    return lerp(te * EIN_TEMPO + (t - te), t, k);
  }
  const luftBei = (t) => E_MIN + (E0 - E_MIN) * Math.exp(-schwerUhr(t) / E_WEG);
  const randBei = (t) => M_MIN + (M0 - M_MIN) * Math.exp(-schwerUhr(t) / E_WEG);
  const raumBei = (t) => RAUM_MIN + (RAUM0 - RAUM_MIN) * Math.exp(-schwerUhr(t) / RAUM_WEG);
  const schwereBei = (t) => 1 - Math.exp(-schwerUhr(t) / 35);
  // So lange liegt er (im Weg) auf dem Sand, bevor das Nächste kommt.
  const restBei = (t) => lerp(0.85, 0.12, schwereBei(t));
  // So lange vor dem Biss ist der Ring zu sehen.
  const vorwarnBei = (t) => lerp(1.5, 0.85, schwereBei(t));

  // Ein Stück Zeit schwimmen, genau gerechnet: Aufblasen und Zusammenfallen
  // gehen gleichmässig (p), das Tempo hängt gerade an p – also ist die Höhe
  // ein Stück Parabel. Gibt zurück, wann p die Schwelle P_SCHRECK nach oben
  // kreuzte (Zeit ab Anfang des Stücks), sonst -1.
  function fisch(k, h, an) {
    let rest = h;
    let kreuz = -1;
    const c = an ? 1 / T_AUF : -1 / T_AB;
    const bis = an ? (1 - k.p) * T_AUF : k.p * T_AB;
    const d = Math.min(rest, Math.max(0, bis));
    if (d > 0) {
      if (an && k.p < P_SCHRECK && k.p + c * d >= P_SCHRECK) kreuz = (P_SCHRECK - k.p) * T_AUF;
      k.y += (VA + VB * k.p) * d + (VB * c * d * d) / 2;
      k.p = clamp(k.p + c * d, 0, 1);
      rest -= d;
    }
    if (rest > 0) k.y += (VA + VB * k.p) * rest;
    return kreuz;
  }

  // Auf dem Sand liegt er – tiefer nicht.
  function aufDemSand(k, x) {
    const b = sandBei(x) + radius(k.p);
    if (k.y < b) { k.y = b; return true; }
    return k.y <= b + 1e-6;
  }

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  // phase:   "bereit" (noch nichts gedrückt), "spiel", "zuschauen", "ende"
  // schritt: "schwimmt", "sturz"
  const state = {
    phase: "bereit",
    schritt: "schwimmt",
    punkte: 0,
    uhr: 0,
    x: 0,
    fisch: { y: R0, p: 0 },
    gedrueckt: false,
    schwelle: -10,                  // wann er zuletzt über P_SCHRECK schwoll
    liegt: true,
    raeuberNr: 0,                   // der nächste Räuber, der zubeissen wird
    schreck: 0,                     // abgeschreckte Räuber
    perfekte: 0,                    // davon «Stachelschreck!»
    knappe: 0,                      // «Haarscharf!»
    knappNr: -1,                    // in welchem Abschnitt es zuletzt haarscharf war
    serie: 0,
    serieBest: 0,
    sturz: null,
    teile: [],
    schriften: [],
    zeit: 0,
    camY: 60,
    stoss: 0,
    stimmung: 0,
    schauP: 0,
    vorP: 0,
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
  let meer = null;

  const view = { s: 1, dpr: 1, cssW: 0, cssH: 0, w: 350, h: 600, frei: 0, vorn: 80, mitte: 300 };

  function clearStep() {
    if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; }
  }

  function stopLoop() {
    if (frame) { window.cancelAnimationFrame(frame); frame = null; }
  }

  // ---------------------------------------------------------------------------
  // Der Weg und das Riff
  // ---------------------------------------------------------------------------
  /*
   * plan.halten   der Weg: {a, b, ea, eb} – drücken bei a, loslassen bei b,
   *               mit der Luft ea und eb (Sekunden) an beiden Enden
   * plan.absichten was das Riff dort will: {art, t0, t1, nr, stil}
   *               boden: Seeigel, wo das Band hoch genug über dem Sand liegt
   *               decke: das Dach liegt eng über dem Band (sonst weit weg)
   *               bogen: wie decke, aber ein tiefer Felsbogen über dem Sand
   * plan.raeuber  {t, art, x, nr} – wann ein Räuber zubeisst
   * plan.stile    {t0, t1, stil} – Fels mit Feuerkorallen oder Quallen
   *
   * Das Band (band) liegt in Schritten von TAKT: der Weg selbst (yN, pN) und
   * was die Varianten höchstens und mindestens erreichen (yHi, pHi, yLo).
   * Daraus folgt für jede Probe des Riffs (alle DX Einheiten), wie tief das
   * Dach höchstens hängen (ca) und wie hoch ein Block höchstens ragen darf (fa).
   */
  const plan = { halten: [], absichten: [], raeuber: [], stile: [], T: 0, nr: 0, arten: [] };
  const band = { n: 0, yN: [], pN: [], yHi: [], pHi: [], yLo: [], fertigBis: 0, varianten: 0, nomIdx: 0, k: { y: R0, p: 0 } };
  const geo = { boden: [], bodenArt: [], decke: [], deckeArt: [], nr: [], ca: [], fa: [], ziel: [], gerechnet: 0, gezielt: 0, fertig: 0, absicht: 0 };
  // Wo das Dach von eng auf weit wechselt, steigt es höchstens so steil an
  // (Einheiten Höhe je Einheit Weg) – sonst hingen dünne Felszapfen herab.
  const STEIL = 1.1;
  const STEIL_N = Math.ceil((RAUM0 + 60) / STEIL / DX);

  function planNeu() {
    plan.halten = [];
    plan.absichten = [];
    plan.raeuber = [];
    plan.stile = [];
    plan.T = 0;
    plan.nr = 0;
    plan.arten = [];
    band.n = 0;
    band.yN = [];
    band.pN = [];
    band.yHi = [];
    band.pHi = [];
    band.yLo = [];
    band.fertigBis = 0;
    band.varianten = 0;
    band.nomIdx = 0;
    band.k = { y: sandBei(0) + R0, p: 0 };
    geo.boden = [];
    geo.bodenArt = [];
    geo.decke = [];
    geo.deckeArt = [];
    geo.nr = [];
    geo.ca = [];
    geo.fa = [];
    geo.ziel = [];
    geo.gerechnet = 0;
    geo.gezielt = 0;
    geo.fertig = 0;
    geo.absicht = 0;
  }

  // Ist er nach dem Weg zur Zeit t am Aufblasen? (Und wann ändert es sich?)
  function eingabe(liste, t, ab = 0) {
    for (let i = ab; i < liste.length; i += 1) {
      const [a, b] = liste[i];
      if (t < a) return { an: false, bis: a, i };
      if (t < b) return { an: true, bis: b, i };
    }
    return { an: false, bis: Infinity, i: liste.length };
  }

  // Ein Schritt nach einer Liste von Zeiten [a, b], am Ende auf den Sand.
  function simSchritt(k, t, h, liste, ab = 0) {
    let tt = t;
    const ende = t + h;
    let i = ab;
    while (tt < ende - 1e-12) {
      const e = eingabe(liste, tt, i);
      i = e.i;
      const bis = Math.min(ende, e.bis);
      fisch(k, bis - tt, e.an);
      tt = bis;
    }
    aufDemSand(k, xBei(ende));
    return i;
  }

  // Den Weg selbst Schritt um Schritt rechnen – nur so weit, wie er feststeht.
  function nominalBis(t) {
    const liste = plan.halten.map((h) => [h.a, h.b]);
    while (band.n * TAKT < t - 1e-9) {
      const n = band.n;
      if (n === 0) {
        band.yN[0] = band.k.y;
        band.pN[0] = band.k.p;
        band.yHi[0] = band.k.y;
        band.pHi[0] = band.k.p;
        band.yLo[0] = band.k.y;
      }
      band.nomIdx = simSchritt(band.k, n * TAKT, TAKT, liste, Math.max(0, band.nomIdx - 1));
      band.yN[n + 1] = band.k.y;
      band.pN[n + 1] = band.k.p;
      band.yHi[n + 1] = band.k.y;
      band.pHi[n + 1] = band.k.p;
      band.yLo[n + 1] = band.k.y;
      band.n = n + 1;
    }
  }

  function nomBei(t) {
    nominalBis(t + TAKT);
    const i = clamp(Math.round(t / TAKT), 0, band.n);
    return { y: band.yN[i], p: band.pN[i] };
  }

  // Ab t ohne weiteren Druck: Wann liegt er schlank auf dem Sand?
  function landZeit(t) {
    const k = { ...nomBei(t) };
    let tt = Math.round(t / TAKT) * TAKT;
    for (let n = 0; n < 2000; n += 1) {
      if (k.p <= 1e-9 && k.y <= sandBei(xBei(tt)) + R0 + 0.01) return tt;
      fisch(k, TAKT, false);
      tt += TAKT;
      aufDemSand(k, xBei(tt));
    }
    return tt;
  }

  // Wie hoch ein Riffblock über dem Sand stehen kann, wenn der Weg bei a
  // aufbläst und a + 2e + dL loslässt: gerechnet wie das Band und das Riff
  // (varianteRechnen, geoRechnen), aber nur mit den beiden Varianten, auf
  // die es ankommt – wer um die Luft zu kurz hält (die Unterkante) und wer
  // um die Luft zu lang (der dickste Fisch) –, beide aus der Ruhe auf dem
  // Sand. Bis Dezember 2026 fehlte diese Rechnung: Dann hob, wer zu kurz
  // hielt, in jedem vierten Riff am ersten Block kaum vom Sand ab, der Block
  // blieb unter H_MIN und fiel weg – und wer nichts tat, schwamm durch.
  function blockHoehe(a, e, dL) {
    const ea = luftBei(a);
    const b = a + 2 * e + dL;
    const eb = luftBei(b);
    const t0 = Math.round((a - ea - 0.05) / TAKT) * TAKT;
    const tief = { y: sandBei(xBei(t0)) + R0, p: 0 };
    const dick = { ...tief };
    const fa = new Map();
    for (let t = t0; t < b + eb + 2; t += TAKT) {
      fisch(tief, TAKT, t >= a + ea && t < b - eb);
      fisch(dick, TAKT, t >= a - ea && t < b + eb);
      const x = xBei(t + TAKT);
      aufDemSand(tief, x);
      aufDemSand(dick, x);
      const r = radius(dick.p);
      const m = randBei(t + TAKT);
      for (let j = Math.ceil((x - r) / DX); j <= Math.floor((x + r) / DX); j += 1) {
        const dx = j * DX - x;
        const unten = tief.y - Math.sqrt(Math.max(0, r * r - dx * dx)) - m;
        if (!fa.has(j) || unten < fa.get(j)) fa.set(j, unten);
      }
      if (t > b && tief.p <= 1e-9 && tief.y <= sandBei(x) + R0 + 0.01) break;
    }
    let hoch = -Infinity;
    fa.forEach((unten, j) => { hoch = Math.max(hoch, Math.min(unten, sandBei(j * DX) + H_MAX) - sandBei(j * DX)); });
    return hoch;
  }

  function halt(a, b) {
    const ea = luftBei(a);
    const eb = luftBei(b);
    plan.halten.push({ a, b, ea, eb });
  }

  function absicht(art, t0, t1, nr) {
    if (t1 > t0) plan.absichten.push({ art, t0, t1, nr });
  }

  // Die Varianten zu Halt i: Halt i-1 und i länger (früher gedrückt, später
  // losgelassen) und kürzer. Von kurz vor i-1 bis kurz nach i+1 oder bis er
  // wieder genau auf dem Weg liegt – dann hätte jeder wieder aufgeholt.
  function varianteRechnen(i) {
    const H = plan.halten;
    const h = H[i];
    const vor = H[i - 1];
    const nach = H[i + 1];
    const start = vor ? vor.a - vor.ea : h.a - h.ea;
    const ende = Math.min(plan.T, nach ? nach.a + nach.ea + 0.4 : h.b + 3);
    nominalBis(ende + TAKT);
    const s0 = Math.max(0, Math.floor(start / TAKT) - 1);
    const s1 = Math.min(band.n - 1, Math.ceil(ende / TAKT));
    const nahe = H.filter((x) => x.b + x.eb > start - 1 && x.a - x.ea < ende + 1);
    [1, -1].forEach((sgn) => {
      const liste = [];
      nahe.forEach((x) => {
        const veraendert = x === h || x === vor;
        const a = veraendert ? x.a - sgn * x.ea : x.a;
        const b = veraendert ? x.b + sgn * x.eb : x.b;
        if (b <= a) return;
        const l = liste[liste.length - 1];
        if (l && a <= l[1]) l[1] = Math.max(l[1], b); else liste.push([a, b]);
      });
      const k = { y: band.yN[s0], p: band.pN[s0] };
      let ab = 0;
      for (let s = s0; s < s1; s += 1) {
        ab = simSchritt(k, s * TAKT, TAKT, liste, Math.max(0, ab - 1));
        const j = s + 1;
        if (sgn > 0) {
          if (k.y > band.yHi[j]) band.yHi[j] = k.y;
          if (k.p > band.pHi[j]) band.pHi[j] = k.p;
        } else if (k.y < band.yLo[j]) band.yLo[j] = k.y;
        // Wieder genau auf dem Weg – von hier an ist er derselbe.
        if (j * TAKT > h.b + h.eb + 0.05 && Math.abs(k.y - band.yN[j]) < 0.01 && Math.abs(k.p - band.pN[j]) < 1e-4) break;
      }
    });
  }

  // Wie weit das Band feststeht: bis zum Anfang der ersten Variante, die
  // noch fehlt (sie braucht den Halt danach).
  function bandRechnen() {
    const H = plan.halten;
    while (band.varianten < H.length) {
      const i = band.varianten;
      const h = H[i];
      if (!H[i + 1] && plan.T < h.b + 3) break;
      varianteRechnen(i);
      band.varianten += 1;
    }
    const u = band.varianten;
    let bis = plan.T - E0 - 0.05;
    if (H[u - 1]) bis = Math.min(bis, H[u - 1].a - H[u - 1].ea - 0.05);
    else if (H[u]) bis = Math.min(bis, H[u].a - H[u].ea - 0.05);
    nominalBis(bis + TAKT);
    band.fertigBis = Math.max(band.fertigBis, Math.min(bis, (band.n - 1) * TAKT));
  }

  // Die Proben des Riffs: Was das Band an Dach und Boden verlangt (ca, fa),
  // und, sobald nichts mehr dazukommt, das Riff selbst.
  function geoRechnen() {
    const sBis = Math.floor(band.fertigBis / TAKT);
    for (let s = geo.gerechnet; s <= sBis; s += 1) {
      const t = s * TAKT;
      const x = xBei(t);
      const r = radius(band.pHi[s]);
      const m = randBei(t);
      const j0 = Math.max(0, Math.ceil((x - r) / DX));
      const j1 = Math.floor((x + r) / DX);
      for (let j = j0; j <= j1; j += 1) {
        const dx = j * DX - x;
        const c = Math.sqrt(Math.max(0, r * r - dx * dx));
        const oben = band.yHi[s] + c + m;
        const unten = band.yLo[s] - c - m;
        if (geo.ca[j] === undefined || oben > geo.ca[j]) geo.ca[j] = oben;
        if (geo.fa[j] === undefined || unten < geo.fa[j]) geo.fa[j] = unten;
      }
    }
    geo.gerechnet = Math.max(geo.gerechnet, sBis + 1);
    const xFertig = xBei(sBis * TAKT) - R1 - DX;
    const jBis = Math.floor(xFertig / DX);
    for (let j = geo.gezielt; j <= jBis; j += 1) probeFestlegen(j);
    geo.gezielt = Math.max(geo.gezielt, jBis + 1);
    // Das Dach selbst: nie tiefer, als das Band verlangt (ca), und zum Ziel
    // hin höchstens STEIL ansteigend.
    const fBis = geo.gezielt - STEIL_N;
    for (let j = geo.fertig; j < fBis; j += 1) {
      let d = geo.ziel[j];
      for (let n = 1; n <= STEIL_N; n += 1) {
        const r = STEIL * n * DX;
        if (j - n >= 0) d = Math.min(d, geo.ziel[j - n] + r);
        d = Math.min(d, geo.ziel[j + n] + r);
      }
      geo.decke[j] = Math.max(geo.ca[j] ?? -Infinity, d);
    }
    geo.fertig = Math.max(geo.fertig, fBis);
  }

  function probeFestlegen(j) {
    const x = j * DX;
    const t = tBeiX(x);
    const sand = sandBei(x);
    const A = plan.absichten;
    // Die Absichten, die hier gelten (sie liegen nach t0 geordnet).
    while (geo.absicht < A.length && A[geo.absicht].t1 < t - 4) geo.absicht += 1;
    let boden = false;
    let eng = false;
    let bogen = false;
    let nr = -1;
    for (let i = geo.absicht; i < A.length; i += 1) {
      const a = A[i];
      if (a.t0 > t + 3) break;
      if (t < a.t0 || t > a.t1) continue;
      if (a.art === "boden") boden = true;
      if (a.art === "decke") eng = true;
      if (a.art === "bogen") { eng = true; bogen = true; }
      nr = a.nr;
    }
    const ca = geo.ca[j] ?? sand + 2 * R1;
    const fa = geo.fa[j] ?? sand;
    let b = sand;
    let bArt = 0;
    if (boden) {
      const h = Math.min(fa, sand + H_MAX);
      if (h - sand >= H_MIN) { b = h; bArt = 1; }
    }
    const raum = sand + raumBei(t) + 22 * Math.sin(x / 170) + 12 * Math.sin(x / 61 + 2);
    let dArt = 0;
    if (bogen) dArt = 2;
    else if (stilBei(t) === "qualle") dArt = 1;
    geo.boden[j] = b;
    geo.bodenArt[j] = bArt;
    geo.ziel[j] = eng ? ca : Math.max(ca, raum);
    geo.deckeArt[j] = dArt;
    geo.nr[j] = nr;
  }

  function stilBei(t) {
    for (let i = plan.stile.length - 1; i >= 0; i -= 1) {
      const s = plan.stile[i];
      if (s.t0 <= t && t < s.t1) return s.stil;
      if (s.t1 < t - 6) break;
    }
    return "fels";
  }

  // Eine Probe des Riffs bei j (vor dem Start und dahinter: Sand und viel Raum).
  function probe(j) {
    if (j < 0 || j >= geo.fertig) {
      const x = j * DX;
      return { boden: sandBei(x), bodenArt: 0, decke: sandBei(x) + RAUM0 + 30, deckeArt: 0, nr: -1 };
    }
    return { boden: geo.boden[j], bodenArt: geo.bodenArt[j], decke: geo.decke[j], deckeArt: geo.deckeArt[j], nr: geo.nr[j] };
  }

  // ---------------------------------------------------------------------------
  // Die Abschnitte
  // ---------------------------------------------------------------------------
  /*
   * Jeder Abschnitt hängt an den Weg an, was er braucht – nie früher als
   * plan.T –, und schiebt plan.T ans Ende. Er zieht immer gleich viele
   * Zahlen, was auch geschieht: Das Riff soll an der Saat hängen, nicht an den
   * Zweigen dieser Funktion.
   *
   *   ruhe     er liegt auf dem Sand
   *   block    ein Riffblock voller Seeigel: aufblasen, drüber, sinken
   *   feld     mehrere Blöcke dicht hintereinander, darüber ein Felsdach
   *   bogen    ein tiefer Felsbogen über dem Sand – nur schlank passt er
   *   raeuber  ein Barrakuda von vorn: im Augenblick des Bisses aufgeblasen
   *   muraene  ein Block, aus dem eine Muräne schnappt, wenn er drüber ist
   */
  function abschnittNeu() {
    const z = [];
    for (let i = 0; i < 8; i += 1) z.push(zufall.zahl());
    const nr = plan.nr;
    plan.nr += 1;
    const T = plan.T;
    let art;
    if (nr === 0) art = "ruhe";
    else if (nr === 1 || nr === 2) art = "block";
    else if (nr === 3) art = "bogen";
    else if (nr === 4) art = "block";
    else if (nr === 5) art = "raeuber";
    else {
      const k = schwereBei(T);
      const tu = schwerUhr(T);
      const w = {
        block: 3,
        bogen: tu > 5 ? 2 : 0,
        raeuber: tu > 8 ? 1.5 + k : 0,
        feld: tu > 12 ? 1.4 : 0,
        muraene: tu > 16 ? 1.2 : 0,
        ruhe: 1.1 * (1 - k),
      };
      const [v1, v2] = plan.arten.slice(-2);
      if (v1 && v1 === v2) w[v1] = 0;
      const summe = Object.values(w).reduce((s, x) => s + x, 0);
      let r = z[0] * summe;
      art = "block";
      for (const [name, x] of Object.entries(w)) {
        if (r < x) { art = name; break; }
        r -= x;
      }
    }
    plan.arten.push(art);
    // Das Dach: Fels mit Feuerkorallen, ab der Nacht auch Quallen.
    const stil = art !== "bogen" && meterBei(xBei(T)) > 90 && z[7] < 0.35 ? "qualle" : "fels";
    const t0 = T;
    ABSCHNITTE[art](z, nr);
    plan.stile.push({ t0, t1: plan.T, stil, art });
  }

  const ABSCHNITTE = {
    ruhe(z, nr) {
      const T = plan.T;
      const land = landZeit(T);
      plan.T = Math.max(land, T) + (nr === 0 ? EINSTIEG : lerp(0.35, 0.9, z[1]) * (1 - 0.6 * schwereBei(T)));
    },

    block(z, nr) {
      const T = plan.T;
      const e = luftBei(T);
      const a = T + restBei(T) * lerp(0.6, 1.4, z[1]);
      // Wie lange hält, wer um die Luft zu kurz hält? Daran hängt die Höhe
      // des Blocks: unter gut 0,36 s hebt er kaum vom Sand ab. Reicht es
      // nicht für einen Block (blockHoehe), hält der Weg etwas länger.
      let dL = lerp(0.38, 0.56, z[2]);
      for (let n = 0; n < 12 && blockHoehe(a, e, dL) < H_MIN + 1; n += 1) dL += 0.02;
      const b = a + 2 * e + dL;
      halt(a, b);
      const land = landZeit(b);
      absicht("boden", a - e, land + 0.2, nr);
      if (nr >= 4 && z[3] < lerp(0.15, 0.6, schwereBei(T))) absicht("decke", a + 0.5 * (b - a), b + 0.35, nr);
      plan.T = land + 0.02;
    },

    feld(z, nr) {
      const T = plan.T;
      const e = luftBei(T);
      let a = T + restBei(T) * lerp(0.6, 1.2, z[1]);
      const n = 2 + Math.floor(z[2] * (2 + 2 * schwereBei(T)));
      const a0 = a;
      let b = a;
      for (let i = 0; i < n; i += 1) {
        const dL = lerp(0.36, 0.5, hash01(z[3] * 97 + i));
        b = a + 2 * e + dL;
        halt(a, b);
        a = b + lerp(0.22, 0.4, hash01(z[4] * 89 + i)) + 2 * e;
      }
      const land = landZeit(b);
      absicht("boden", a0 - e, land + 0.2, nr);
      absicht("decke", a0 + 0.25, b + 0.3, nr);
      plan.T = land + 0.02;
    },

    bogen(z, nr) {
      const T = plan.T;
      const land = landZeit(T);
      const D = lerp(0.35, 0.95, z[1]) * (nr < 6 ? 0.7 : 1);
      const t0 = Math.max(T, land) + 0.05;
      absicht("bogen", t0, t0 + D, nr);
      plan.T = t0 + D;
    },

    raeuber(z, nr) {
      const T = plan.T;
      const e = luftBei(T);
      const vor = lerp(0.55, 1.1, z[1]) * (T < 12 ? 1.4 : 1);
      const spar = lerp(0.015, 0.06, z[2]);
      let ts = T + vor;
      let a = ts - e - REICH - spar;
      if (a < T + 0.02) { ts += T + 0.02 - a; a = T + 0.02; }
      const b = ts + e + 0.06;
      halt(a, b);
      plan.raeuber.push({ t: ts, art: "barrakuda", x: xBei(ts), nr, seite: z[5] < 0.5 ? 1 : -1 });
      if (nr > 5 && T > tEinBei() && z[3] < lerp(0.25, 0.7, schwereBei(T))) absicht("decke", a + 0.05, b + 0.3, nr);
      const land = landZeit(b);
      plan.T = land + 0.02;
    },

    muraene(z, nr) {
      const T = plan.T;
      const e = luftBei(T);
      const a = T + restBei(T) * lerp(0.7, 1.3, z[1]);
      const dL = lerp(0.5, 0.66, z[2]);
      const b = a + 2 * e + dL;
      halt(a, b);
      const ts = b - e - lerp(0.03, 0.12, z[3]);
      plan.raeuber.push({ t: ts, art: "muraene", x: xBei(ts), nr });
      const land = landZeit(b);
      absicht("boden", a - e, land + 0.2, nr);
      if (T > tEinBei() && z[4] < lerp(0.1, 0.45, schwereBei(T))) absicht("decke", a + 0.5 * (b - a), b + 0.3, nr);
      plan.T = land + 0.02;
    },
  };

  // Planen, bis das Riff bis x feststeht.
  function planBis(x) {
    let n = 0;
    while (geo.fertig * DX < x && n < 400) {
      abschnittNeu();
      bandRechnen();
      geoRechnen();
      n += 1;
    }
  }

  // Das Riff als Text – für die Prüfung, dass in einem Turnier alle dasselbe
  // bekommen.
  function kursText(bisM = 300) {
    const x = bisM * METER;
    planBis(x + 200);
    const t = tBeiX(x);
    const h = plan.halten.filter((k) => k.a < t).map((k) => `${k.a.toFixed(3)}-${k.b.toFixed(3)}`).join(",");
    const r = plan.raeuber.filter((k) => k.t < t).map((k) => `${k.art[0]}${k.t.toFixed(3)}`).join(",");
    let riff = "";
    for (let j = 0; j * DX < x; j += 10) riff += `${Math.round(geo.boden[j])}/${Math.round(geo.decke[j])}${geo.bodenArt[j]}${geo.deckeArt[j]};`;
    const arten = plan.stile.filter((k) => k.t0 < t).map((k) => k.art).join(",");
    return `${arten}|${h}|${r}|${riff}`;
  }

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  function buildPlatz() {
    const platz = shell.el("div", "kg-platz");
    feld = shell.el("div", "kg-feld");
    canvas = document.createElement("canvas");
    canvas.className = "kg-canvas";
    canvas.setAttribute("aria-hidden", "true");
    feld.append(canvas);
    g = canvas.getContext("2d");

    // Der Hinweis vor dem ersten Druck: ein Ring, der sich füllt – halten.
    const tipp = shell.el("span", "kg-tipp");
    tipp.setAttribute("aria-hidden", "true");
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 64 64");
    const spur = document.createElementNS(ns, "circle");
    spur.setAttribute("class", "kg-tipp-spur");
    const ring = document.createElementNS(ns, "circle");
    ring.setAttribute("class", "kg-tipp-ring");
    [spur, ring].forEach((kreis) => {
      kreis.setAttribute("cx", "32");
      kreis.setAttribute("cy", "32");
      kreis.setAttribute("r", "22");
      kreis.setAttribute("fill", "none");
      kreis.setAttribute("stroke", "#ffffff");
      kreis.setAttribute("stroke-width", "5");
      svg.append(kreis);
    });
    const punkt = document.createElementNS(ns, "circle");
    punkt.setAttribute("cx", "32");
    punkt.setAttribute("cy", "32");
    punkt.setAttribute("r", "9");
    punkt.setAttribute("fill", "#ffffff");
    svg.append(punkt);
    tipp.append(svg);
    feld.append(tipp);
    platz.append(feld);
    return platz;
  }

  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth);
    const cssH = Math.max(80, feld.clientHeight);
    const dpr = shellApi.bildpunkte(cssW, cssH, 2);
    const frei = Math.min(cssH * 0.4, shell?.frei?.(canvas) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return;
    view.cssW = cssW;
    view.cssH = cssH;
    view.dpr = dpr;
    view.frei = frei;
    // Hochkant sind 310 Einheiten in der Breite im Bild, quer 280 in der Höhe.
    view.s = Math.min(cssW / 310, cssH / 280);
    view.w = cssW / view.s;
    view.h = cssH / view.s;
    // So weit sieht er voraus: hochkant gut drei Viertel des Bildes, quer
    // nicht mehr als 260 Einheiten – sonst sähe, wer quer spielt, weiter.
    view.vorn = view.w - Math.min(view.w * 0.78, 260);
    view.mitte = frei + (cssH - frei) * 0.54;
    const pw = Math.round(cssW * dpr);
    const ph = Math.round(cssH * dpr);
    if (canvas.width !== pw) canvas.width = pw;
    if (canvas.height !== ph) canvas.height = ph;
    ebenenNeu();
  }

  const camX = () => state.x - view.vorn;
  const bildX = (x) => (x - camX()) * view.s;
  const bildY = (y) => view.mitte - (y - state.camY) * view.s;

  // ---------------------------------------------------------------------------
  // Die Stimmung
  // ---------------------------------------------------------------------------
  // Die Farben gehen auf den letzten UEBERGANG Metern vor einer neuen
  // Stimmung in sie über.
  const UEBERGANG = 50;

  function stimmungBei(m) {
    for (let i = 0; i < STIMMUNGEN.length - 1; i += 1) {
      const a = STIMMUNGEN[i];
      const b = STIMMUNGEN[i + 1];
      if (m < b.m) {
        const k = glatt((m - (b.m - UEBERGANG)) / UEBERGANG);
        const f = {};
        FARBEN.forEach((name) => { f[name] = mix3(a[name], b[name], k); });
        f.nacht = (i + k) / (STIMMUNGEN.length - 1);
        return f;
      }
    }
    const f = { ...STIMMUNGEN[STIMMUNGEN.length - 1] };
    f.nacht = 1;
    return f;
  }

  // Die Stimmung in Stufen: In jedem Übergang viermal ein neues Bild für
  // Wasser, Ferne und Vordergrund – sonst nie.
  function stimmungStufe(m) {
    for (let i = 0; i < STIMMUNGEN.length - 1; i += 1) {
      const b = STIMMUNGEN[i + 1];
      if (m < b.m) return i + Math.round(clamp((m - (b.m - UEBERGANG)) / UEBERGANG, 0, 1) * 4) / 4;
    }
    return STIMMUNGEN.length - 1;
  }

  function stimmungBeiStufe(stufe) {
    const n = Math.floor(stufe);
    if (n >= STIMMUNGEN.length - 1) return stimmungBei(STIMMUNGEN[STIMMUNGEN.length - 1].m);
    return stimmungBei(STIMMUNGEN[n + 1].m - UEBERGANG + (stufe - n) * UEBERGANG - 1e-6);
  }

  function stimmungNr(m) {
    let n = 0;
    STIMMUNGEN.forEach((s, i) => { if (m >= s.m) n = i; });
    return n;
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: Wasser, Mond und das ferne Riff – vorgemalt
  // ---------------------------------------------------------------------------
  let hintergrund = null;
  let hintergrundG = null;
  const hintergrundStand = { m: -99 };
  let fern = null;
  const fernStand = { m: -99 };
  let stuecke = new Map();

  function leinwand(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(2, Math.round(w));
    c.height = Math.max(2, Math.round(h));
    return c;
  }

  function ebenenNeu() {
    hintergrund = null;
    hintergrundStand.m = -99;
    fern = null;
    fernStand.m = -99;
    stuecke = new Map();
    vornBild = null;
    vornStand.m = -99;
  }

  // Das Wasser: oben hell vom Mond, unten tief. Dazu die Lichtfinger, die
  // durch die Oberfläche fallen, und ein dunkler Rand. Das Bild ist höher als
  // die Leinwand: Es gleitet ein wenig mit, wenn die Kamera steigt.
  function hintergrundMalen(F) {
    const W = canvas.width;
    const H = Math.round(canvas.height * 1.35);
    if (!hintergrund || hintergrund.width !== W || hintergrund.height !== H) {
      hintergrund = leinwand(W, H);
      hintergrundG = hintergrund.getContext("2d");
    }
    const k = hintergrundG;
    k.setTransform(1, 0, 0, 1, 0, 0);
    const v = k.createLinearGradient(0, 0, 0, H);
    v.addColorStop(0, rgb(mix3(F.oben, F.licht, 0.16)));
    v.addColorStop(0.3, rgb(F.oben));
    v.addColorStop(0.75, rgb(mix3(F.oben, F.unten, 0.7)));
    v.addColorStop(1, rgb(F.unten));
    k.fillStyle = v;
    k.fillRect(0, 0, W, H);
    // Der Mond über der Oberfläche: ein weiter Schein oben rechts.
    const mx = W * 0.72;
    const my = -H * 0.05;
    const schein = k.createRadialGradient(mx, my, 0, mx, my, Math.max(W, H) * 0.75);
    schein.addColorStop(0, rgba(F.licht, 0.5 * (1 - 0.5 * F.nacht)));
    schein.addColorStop(0.35, rgba(F.licht, 0.14));
    schein.addColorStop(1, rgba(F.licht, 0));
    k.fillStyle = schein;
    k.fillRect(0, 0, W, H);
    // Die Oberfläche: ein heller, gewellter Saum ganz oben.
    k.fillStyle = rgba(F.licht, 0.22);
    k.beginPath();
    k.moveTo(0, 0);
    for (let x = 0; x <= W + 10; x += 10) k.lineTo(x, H * 0.018 + Math.sin(x * 0.03) * H * 0.006 + Math.sin(x * 0.071) * H * 0.004);
    k.lineTo(W, 0);
    k.closePath();
    k.fill();
    // Lichtfinger: schräge Bahnen, oben hell, nach unten verblassend.
    const finger = 6;
    for (let i = 0; i < finger; i += 1) {
      const fx = W * (0.08 + 0.17 * i + 0.06 * hash01(i * 7.7));
      const breit = W * (0.04 + 0.05 * hash01(i * 3.1));
      const lang = H * (0.55 + 0.35 * hash01(i * 5.3));
      const schraeg = -W * 0.22;
      const lv = k.createLinearGradient(0, 0, 0, lang);
      lv.addColorStop(0, rgba(F.licht, 0.16 + 0.08 * hash01(i)));
      lv.addColorStop(1, rgba(F.licht, 0));
      k.fillStyle = lv;
      k.beginPath();
      k.moveTo(fx, 0);
      k.lineTo(fx + breit, 0);
      k.lineTo(fx + breit * 2.2 + schraeg, lang);
      k.lineTo(fx + schraeg, lang);
      k.closePath();
      k.fill();
    }
    // Ein dunkler Rand: Die Ecken liegen im Dunkel der Tiefe.
    const rand = k.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.35, W / 2, H * 0.45, Math.max(W, H) * 0.8);
    rand.addColorStop(0, "rgba(0,0,0,0)");
    rand.addColorStop(1, rgba(F.unten, 0.55));
    k.fillStyle = rand;
    k.fillRect(0, 0, W, H);
  }

  // Das ferne Riff: Silhouetten im Dunst, eine Kachel, die sich wiederholt.
  const FERN_B = 900;
  const FERN_H = 260;

  function fernMalen(F) {
    const f = view.s * view.dpr * 0.9;
    fern = leinwand(FERN_B * f, FERN_H * f);
    const k = fern.getContext("2d");
    k.scale(f, f);
    const tief = mix3(F.ferne, F.unten, 0.35);
    // Zwei Lagen: hinten heller (im Dunst), vorn dunkler.
    [[0.75, 0.55, 3.1], [1, 0.85, 7.9]].forEach(([hoch, alpha, saat], lage) => {
      k.fillStyle = rgba(lage ? tief : mix3(F.ferne, F.oben, 0.3), alpha);
      k.beginPath();
      k.moveTo(0, FERN_H);
      for (let x = 0; x <= FERN_B; x += 6) {
        const u = x / FERN_B;
        const welle = 0.5 + 0.5 * Math.sin(u * Math.PI * 2 * 3 + saat) * Math.sin(u * Math.PI * 2 * 5 + saat * 2);
        const zacke = hash01(Math.floor(x / 6) + saat * 31) * 0.12;
        k.lineTo(x, FERN_H - FERN_H * hoch * (0.18 + 0.4 * welle + zacke));
      }
      k.lineTo(FERN_B, FERN_H);
      k.closePath();
      k.fill();
      // Fächerkorallen und Tangsäulen auf dem Kamm.
      k.strokeStyle = rgba(lage ? tief : mix3(F.ferne, F.oben, 0.3), alpha);
      k.lineCap = "round";
      for (let i = 0; i < 14; i += 1) {
        const x = FERN_B * hash01(i * 3.3 + saat);
        const u = x / FERN_B;
        const welle = 0.5 + 0.5 * Math.sin(u * Math.PI * 2 * 3 + saat) * Math.sin(u * Math.PI * 2 * 5 + saat * 2);
        const y0 = FERN_H - FERN_H * hoch * (0.18 + 0.4 * welle);
        const h = 26 + 40 * hash01(i * 7.1 + saat);
        if (i % 2) {
          k.lineWidth = 2;
          for (let a = -3; a <= 3; a += 1) {
            k.beginPath();
            k.moveTo(x, y0);
            k.quadraticCurveTo(x + a * 4, y0 - h * 0.6, x + a * 7, y0 - h * (0.8 + 0.2 * Math.cos(a)));
            k.stroke();
          }
        } else {
          k.lineWidth = 3;
          k.beginPath();
          k.moveTo(x, y0);
          k.bezierCurveTo(x + 8, y0 - h * 0.4, x - 8, y0 - h * 0.7, x + 3, y0 - h * 1.3);
          k.stroke();
        }
      }
    });
    // Ein paar leuchtende Punkte: Anemonen in der Ferne.
    for (let i = 0; i < 26; i += 1) {
      k.fillStyle = rgba(F.plankton, 0.25 + 0.35 * hash01(i * 9.1));
      k.beginPath();
      k.arc(FERN_B * hash01(i * 1.7), FERN_H * (0.6 + 0.35 * hash01(i * 2.9)), 1 + 1.4 * hash01(i * 4.3), 0, Math.PI * 2);
      k.fill();
    }
  }

  function zeichneHintergrund(F, m) {
    const stufe = stimmungStufe(m);
    if (!hintergrund || stufe !== hintergrundStand.m) {
      hintergrundMalen(stimmungBeiStufe(stufe));
      hintergrundStand.m = stufe;
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    const extra = hintergrund.height - canvas.height;
    const off = Math.round(clamp(extra * 0.5 + (state.camY - 90) * view.s * view.dpr * 0.18, 0, extra));
    g.drawImage(hintergrund, 0, -off);
    if (!fern || stufe !== fernStand.m) {
      fernMalen(stimmungBeiStufe(stufe));
      fernStand.m = stufe;
    }
    // Das ferne Riff zieht langsamer vorbei.
    const f = view.s * view.dpr * 0.9;
    const breit = fern.width;
    const sandY = bildY(sandBei(state.x)) * view.dpr;
    const y = Math.round(sandY - fern.height * 0.92 + (state.camY - 60) * view.s * view.dpr * 0.25);
    const lauf = ((camX() * 0.35 * f) % breit + breit) % breit;
    for (let x = -Math.round(lauf); x < canvas.width; x += breit) g.drawImage(fern, x, y);
    // Unter dem fernen Riff: Dunkel bis zum Rand.
    if (y + fern.height < canvas.height) {
      g.fillStyle = rgb(mix3(F.ferne, F.unten, 0.35));
      g.fillRect(0, y + fern.height - 1, canvas.width, canvas.height - y - fern.height + 1);
    }
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: das Riff in Stücken
  // ---------------------------------------------------------------------------
  /*
   * Ein Stück ist STUECK Einheiten breit, einmal gemalt, sobald das Riff
   * dort feststeht, und dann je Bild nur noch aufgelegt. Gemalt wird in
   * Welteinheiten (y nach oben), in der Stimmung, die gerade gilt. Die
   * Gefahrenlinie (Boden, Dach) ist die Spitze der Stacheln und Nesseln: Der
   * Fels liegt ein Stück dahinter.
   */
  const RAND_PX = 6;
  const SAND_LO = -100;             // so tief reicht der gemalte Sand, darunter ist er einfarbig
  const IGEL_TIEF = 8;              // so weit liegt der Fels unter den Spitzen der Seeigel
  const DACH_TIEF = 7;              // so weit hängt der Fels über den Spitzen der Feuerkorallen

  // Ein weiches Rauschen über x – für die Oberkante der Felsdächer.
  function rauschen(x) {
    const i = Math.floor(x);
    const f = x - i;
    return lerp(hash01(i), hash01(i + 1), f * f * (3 - 2 * f));
  }
  // Wie dick ein Felsdach ist: von der Unterkante bis zu seiner Oberkante.
  const dickeBei = (x) => 92 + 34 * rauschen(x / 70) + 18 * rauschen(x / 23 + 7) + 10 * Math.sin(x / 131);

  // Ein Stück in der Stimmung seines Orts. Liegt es in einem Übergang, wird
  // es zweimal gemalt – in den Farben seines Anfangs und seines Endes – und
  // quer überblendet: So gibt es an den Nähten keinen Sprung.
  function stueckMalen(c) {
    const x0 = c * STUECK;
    const FA = stimmungBei(meterBei(x0));
    const FB = stimmungBei(meterBei(x0 + STUECK));
    const s = stueckMalenIn(c, FA, true);
    if (FARBEN.every((n) => FA[n].every((v, i) => Math.abs(v - FB[n][i]) < 1.5))) return s;
    const b = stueckMalenIn(c, FB, false).bild;
    const k = b.getContext("2d");
    k.setTransform(1, 0, 0, 1, 0, 0);
    k.globalCompositeOperation = "destination-in";
    const v = k.createLinearGradient(RAND_PX, 0, b.width - RAND_PX, 0);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, "#000");
    k.fillStyle = v;
    k.fillRect(0, 0, b.width, b.height);
    const ka = s.bild.getContext("2d");
    ka.setTransform(1, 0, 0, 1, 0, 0);
    ka.drawImage(b, 0, 0);
    return s;
  }

  function stueckMalenIn(c, F, merken) {
    const x0 = c * STUECK;
    const x1 = x0 + STUECK;
    const f = view.s * view.dpr;
    const rand = RAND_PX / f;
    const xa = x0 - rand - DX;
    const xb = x1 + rand + DX;
    const ja = Math.floor(xa / DX) - 1;
    const jb = Math.ceil(xb / DX) + 1;
    const P = [];
    for (let j = ja; j <= jb; j += 1) {
      const x = j * DX;
      P.push({ x, ...probe(j), sand: sandBei(x), oben: probe(j).decke + dickeBei(x) });
    }
    const lo = SAND_LO;
    const hi = Math.max(...P.map((p) => (p.deckeArt === 1 ? p.decke + 40 : p.oben))) + 50;
    const bild = leinwand((STUECK + 2 * rand) * f, (hi - lo) * f);
    const k = bild.getContext("2d");
    k.setTransform(f, 0, 0, -f, (rand - x0) * f, hi * f);
    const stueck = { bild, x0, hi, lo, quallen: merken ? [] : null, leuchten: merken ? [] : null, unten: rgb(F.sandTief) };
    k.lineJoin = "round";
    k.lineCap = "round";

    // 1. Der Sand: ein fester Verlauf in der Höhe – so passen die Stücke aneinander.
    const sv = k.createLinearGradient(0, lo, 0, 26);
    sv.addColorStop(0, rgb(F.sandTief));
    sv.addColorStop(0.55, rgb(mix3(F.sand, F.sandTief, 0.55)));
    sv.addColorStop(1, rgb(F.sand));
    k.fillStyle = sv;
    k.beginPath();
    k.moveTo(xa, lo - 2);
    P.forEach((p) => k.lineTo(p.x, p.sand));
    k.lineTo(xb, lo - 2);
    k.closePath();
    k.fill();
    // Der Saum, wo der Mond hinscheint, und Rippeln.
    k.strokeStyle = rgba(mix3(F.sand, F.licht, 0.5), 0.6);
    k.lineWidth = 1.4;
    k.beginPath();
    P.forEach((p, i) => (i ? k.lineTo(p.x, p.sand - 0.5) : k.moveTo(p.x, p.sand - 0.5)));
    k.stroke();
    k.strokeStyle = rgba(F.sandTief, 0.3);
    k.lineWidth = 0.9;
    for (let x = Math.floor(xa / 7) * 7; x < xb; x += 7) {
      const h = hash01(x * 0.37);
      const y = sandBei(x) - 3 - h * 16;
      k.beginPath();
      k.moveTo(x - 2.5, y);
      k.quadraticCurveTo(x, y + 1.4, x + 2.5, y);
      k.stroke();
    }
    // Was im Sand liegt – nur dort, wo Sand ist.
    for (let x = Math.floor(xa / 19) * 19; x < xb; x += 19) {
      const h = hash01(x * 1.13 + 5);
      const p = probe(Math.round(x / DX));
      if (p.bodenArt || h < 0.25) continue;
      const y = sandBei(x);
      const art = Math.floor(hash01(x * 2.7) * 7);
      if (art === 0) seestern(k, x, y + 0.5, 3.5 + 2 * h, h * 6);
      else if (art === 1) muschel(k, x, y + 0.3, 2.6 + 1.5 * h);
      else if (art === 2) {
        k.fillStyle = rgba(mix3(F.sandTief, F.fels, 0.5), 0.9);
        k.beginPath();
        k.ellipse(x, y + 1.2, 4 + 3 * h, 2.6 + 1.4 * h, 0, 0, Math.PI * 2);
        k.fill();
        k.fillStyle = rgba(F.licht, 0.2);
        k.beginPath();
        k.ellipse(x - 1, y + 2.6, 2 + h, 0.8, 0, 0, Math.PI * 2);
        k.fill();
      } else if (art === 3) anemone(k, x, y, F, h, stueck);
      else seegras(k, x, y, F, h);
    }

    // 2. Riffblöcke: Korallenfels, obenauf Seeigel bis an die Gefahrenlinie.
    let lauf = null;
    const laeufe = [];
    P.forEach((p, i) => {
      if (p.bodenArt) {
        if (!lauf) { lauf = { a: i, b: i }; laeufe.push(lauf); } else lauf.b = i;
      } else lauf = null;
    });
    laeufe.forEach((l) => blockMalen(k, P, l, F));

    // 3. Das Dach: Felsdächer mit Feuerkorallen – oder ein Vorhang aus Quallen.
    let i = 0;
    while (i < P.length) {
      let e = i;
      while (e + 1 < P.length && (P[e + 1].deckeArt === 1) === (P[i].deckeArt === 1)) e += 1;
      if (P[i].deckeArt === 1) quallenMalen(k, P, i, e, F, stueck); else dachMalen(k, P, i, e, F, stueck);
      i = e + 1;
    }

    // 4. Die Löcher der Muränen.
    plan.raeuber.forEach((r) => {
      if (r.art !== "muraene" || r.x < xa - 20 || r.x > xb + 20) return;
      const y = lochY(r.x);
      k.fillStyle = "rgba(4, 2, 10, 0.95)";
      k.beginPath();
      k.ellipse(r.x, y, 7.5, 4.6, 0, 0, Math.PI * 2);
      k.fill();
      k.strokeStyle = rgba(mix3(F.fels, F.licht, 0.3), 0.9);
      k.lineWidth = 1.6;
      k.beginPath();
      k.ellipse(r.x, y, 7.5, 4.6, 0, 0.1, Math.PI - 0.1);
      k.stroke();
    });
    return stueck;
  }

  // Wo das Loch einer Muräne ist: im Block unter ihr, sonst im Sand.
  function lochY(x) {
    const p = probe(Math.round(x / DX));
    return (p.bodenArt ? p.boden - IGEL_TIEF : sandBei(x)) - 5;
  }

  function seestern(k, x, y, r, dreh) {
    k.fillStyle = "#e0703c";
    k.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const w = dreh + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.42 : r;
      k.lineTo(x + Math.cos(w) * rr, y + Math.sin(w) * rr * 0.55);
    }
    k.closePath();
    k.fill();
    k.fillStyle = "rgba(255, 220, 170, 0.6)";
    k.beginPath();
    k.arc(x, y, r * 0.18, 0, Math.PI * 2);
    k.fill();
  }

  function muschel(k, x, y, r) {
    k.fillStyle = "#e9d7c0";
    k.beginPath();
    k.moveTo(x - r, y);
    k.quadraticCurveTo(x, y + r * 1.4, x + r, y);
    k.closePath();
    k.fill();
    k.strokeStyle = "rgba(150, 110, 90, 0.6)";
    k.lineWidth = 0.5;
    for (let i = -2; i <= 2; i += 1) {
      k.beginPath();
      k.moveTo(x, y + 0.2);
      k.lineTo(x + i * r * 0.4, y + r * 0.6 * (1 - Math.abs(i) * 0.15));
      k.stroke();
    }
  }

  function seegras(k, x, y, F, h) {
    k.strokeStyle = rgba(mix3([70, 160, 110], F.sandTief, 0.3), 0.9);
    k.lineWidth = 1.4;
    for (let i = 0; i < 5; i += 1) {
      const lang = 9 + 14 * hash01(h * 13 + i);
      const neig = (i - 2) * 1.6;
      k.beginPath();
      k.moveTo(x + i * 1.5, y);
      k.quadraticCurveTo(x + i * 1.5 + neig, y + lang * 0.6, x + i * 1.5 + neig * 2.2, y + lang);
      k.stroke();
    }
  }

  // Eine Anemone im Sand: ein Büschel Arme mit leuchtenden Spitzen.
  function anemone(k, x, y, F, h, stueck) {
    const farbe = h < 0.5 ? [255, 120, 180] : [120, 255, 210];
    k.strokeStyle = rgba(mix3(farbe, F.sandTief, 0.45), 0.95);
    k.lineWidth = 1.6;
    k.beginPath();
    for (let i = 0; i < 9; i += 1) {
      const w = Math.PI * (0.18 + 0.64 * (i / 8));
      const l = 6 + 3 * hash01(h * 31 + i);
      k.moveTo(x, y + 2);
      k.quadraticCurveTo(x + Math.cos(w) * l * 0.4, y + 2 + Math.sin(w) * l * 0.8, x + Math.cos(w) * l, y + 2 + Math.sin(w) * l);
    }
    k.stroke();
    k.fillStyle = rgb(mix3(farbe, [255, 255, 255], 0.4));
    for (let i = 0; i < 9; i += 1) {
      const w = Math.PI * (0.18 + 0.64 * (i / 8));
      const l = 6 + 3 * hash01(h * 31 + i);
      k.beginPath();
      k.arc(x + Math.cos(w) * l, y + 2 + Math.sin(w) * l, 0.9, 0, Math.PI * 2);
      k.fill();
    }
    k.fillStyle = rgba(mix3(farbe, F.sandTief, 0.6), 1);
    k.beginPath();
    k.ellipse(x, y + 1.2, 3, 2, 0, 0, Math.PI * 2);
    k.fill();
    stueck.leuchten?.push({ x, y: y + 7, r: 9, farbe, h });
  }

  // Ein Riffblock: von der Gefahrenlinie (p.boden) zurückgesetzt der Fels,
  // auf ihm Seeigel, deren Stacheln die Linie erreichen.
  function blockMalen(k, P, l, F) {
    const a = Math.max(0, l.a - 1);
    const b = Math.min(P.length - 1, l.b + 1);
    const oben = (p) => (p.bodenArt ? p.boden - IGEL_TIEF : p.sand + 2);
    const umriss = () => {
      k.beginPath();
      k.moveTo(P[a].x, P[a].sand - 3);
      for (let i = a; i <= b; i += 1) k.lineTo(P[i].x, oben(P[i]));
      k.lineTo(P[b].x, P[b].sand - 3);
      k.closePath();
    };
    k.fillStyle = rgb(mix3(F.fels, F.felsTief, 0.35));
    umriss();
    k.fill();
    k.save();
    umriss();
    k.clip();
    // Hirnkorallen: gewundene Rillen; Schwämme in Farbe.
    k.strokeStyle = rgba(F.felsTief, 0.6);
    k.lineWidth = 1.1;
    for (let i = a; i <= b; i += 2) {
      const p = P[i];
      const h = oben(p) - p.sand;
      for (let n = 0; n < h / 9; n += 1) {
        const y = p.sand + 4 + n * 9 + hash01(p.x + n) * 4;
        k.beginPath();
        k.arc(p.x, y, 2.6 + 2 * hash01(p.x * 3 + n), 0.3, Math.PI - 0.3);
        k.stroke();
      }
    }
    for (let i = a; i <= b; i += 2) {
      const p = P[i];
      if (hash01(p.x * 0.71) < 0.5) continue;
      const y = p.sand + (oben(p) - p.sand) * (0.2 + 0.7 * hash01(p.x * 0.33));
      k.fillStyle = hash01(p.x) < 0.5 ? "rgba(236, 120, 84, 0.8)" : "rgba(160, 96, 214, 0.75)";
      k.beginPath();
      k.arc(p.x, y, 1.6 + 1.6 * hash01(p.x * 1.9), 0, Math.PI * 2);
      k.fill();
    }
    // Unten im Schatten, oben vom Mond: ein Saum innen entlang der Kante.
    k.strokeStyle = rgba(mix3(F.fels, F.licht, 0.35), 0.55);
    k.lineWidth = 3.2;
    k.beginPath();
    for (let i = a; i <= b; i += 1) (i === a ? k.moveTo(P[i].x, oben(P[i])) : k.lineTo(P[i].x, oben(P[i])));
    k.stroke();
    k.restore();
    // Die Seeigel: dicht an dicht, die Stacheln bis zur Gefahrenlinie.
    for (let i = l.a; i <= l.b; i += 2) {
      const p = P[i];
      if (!p.bodenArt) continue;
      igel(k, p.x + (hash01(p.x * 0.9) - 0.5) * 2, p.boden - IGEL_TIEF + 2, IGEL_TIEF - 2, hash01(p.x * 1.3));
    }
  }

  function igel(k, x, y, lang, h) {
    k.strokeStyle = "#160b26";
    k.lineWidth = 0.85;
    k.beginPath();
    for (let i = 0; i < 13; i += 1) {
      const w = Math.PI * (0.05 + 0.9 * (i / 12)) + (h - 0.5) * 0.2;
      const l = lang * (0.6 + 0.4 * Math.sin(w));
      k.moveTo(x, y);
      k.lineTo(x + Math.cos(w) * (3.4 + l), y + Math.sin(w) * (3.4 + l));
    }
    k.stroke();
    k.fillStyle = "#1e1132";
    k.beginPath();
    k.arc(x, y, 4, 0, Math.PI * 2);
    k.fill();
    // Leuchtende Punkte auf dem Igel – so sieht man ihn auch in der Nacht.
    k.fillStyle = "rgba(150, 130, 255, 0.95)";
    for (let i = 0; i < 4; i += 1) {
      const w = Math.PI * (0.2 + 0.2 * i);
      k.fillRect(x + Math.cos(w) * 2.4 - 0.55, y + Math.sin(w) * 2.4 - 0.55, 1.1, 1.1);
    }
    // Die Spitzen der obersten Stacheln: ein Hauch Licht.
    k.strokeStyle = "rgba(180, 160, 255, 0.6)";
    k.lineWidth = 0.65;
    k.beginPath();
    for (let i = 3; i <= 9; i += 1) {
      const w = Math.PI * (0.05 + 0.9 * (i / 12)) + (h - 0.5) * 0.2;
      const r = 3.4 + lang * (0.6 + 0.4 * Math.sin(w));
      k.moveTo(x + Math.cos(w) * (r - 1.6), y + Math.sin(w) * (r - 1.6));
      k.lineTo(x + Math.cos(w) * r, y + Math.sin(w) * r);
    }
    k.stroke();
  }

  // Das Felsdach: ein dickes Riffdach mit unregelmässiger Oberkante. Von
  // seiner Unterkante hängen Feuerkorallen bis an die Gefahrenlinie, auf
  // seiner Oberkante wachsen Fächerkorallen. Ein Bogen ist ebenso gebaut.
  function dachMalen(k, P, i0, i1, F, stueck) {
    const a = Math.max(0, i0 - 1);
    const b = Math.min(P.length - 1, i1 + 1);
    const unter = (p) => p.decke + DACH_TIEF + 1.4 * Math.sin(p.x * 0.37);
    const umriss = () => {
      k.beginPath();
      for (let i = a; i <= b; i += 1) (i === a ? k.moveTo(P[i].x, unter(P[i])) : k.lineTo(P[i].x, unter(P[i])));
      for (let i = b; i >= a; i -= 1) k.lineTo(P[i].x, P[i].oben);
      k.closePath();
    };
    k.fillStyle = rgb(F.fels);
    umriss();
    k.fill();
    k.save();
    umriss();
    k.clip();
    // Dunkle Brocken und Löcher im Fels.
    for (let x = Math.floor(P[a].x / 9) * 9; x <= P[b].x; x += 9) {
      const p = P[clamp(Math.round((x - P[0].x) / DX), 0, P.length - 1)];
      const h = hash01(x * 0.53 + 3);
      const y = lerp(unter(p) + 8, p.oben - 6, hash01(x * 1.7 + 1));
      k.fillStyle = rgba(F.felsTief, 0.35 + 0.3 * h);
      k.beginPath();
      k.ellipse(x, y, 5 + 7 * h, 3 + 5 * hash01(x * 2.3), h, 0, Math.PI * 2);
      k.fill();
    }
    // Krusten in Farbe: Schwämme, Moostierchen.
    for (let x = Math.floor(P[a].x / 7) * 7; x <= P[b].x; x += 7) {
      if (hash01(x * 0.29) < 0.55) continue;
      const p = P[clamp(Math.round((x - P[0].x) / DX), 0, P.length - 1)];
      const y = lerp(unter(p) + 4, p.oben - 4, hash01(x * 0.8) * 0.8);
      const h = hash01(x * 2.3);
      k.fillStyle = h < 0.33 ? "rgba(226, 96, 128, 0.75)" : h < 0.66 ? "rgba(240, 170, 64, 0.65)" : "rgba(120, 200, 230, 0.55)";
      k.beginPath();
      k.arc(x, y, 1.4 + 1.8 * hash01(x), 0, Math.PI * 2);
      k.fill();
    }
    // Ein Saum aus Licht unten (vom Sand zurückgeworfen) und oben (vom Mond).
    k.strokeStyle = rgba(mix3(F.fels, F.licht, 0.25), 0.55);
    k.lineWidth = 5;
    k.beginPath();
    for (let i = a; i <= b; i += 1) (i === a ? k.moveTo(P[i].x, unter(P[i])) : k.lineTo(P[i].x, unter(P[i])));
    k.stroke();
    k.strokeStyle = rgba(mix3(F.fels, F.licht, 0.5), 0.7);
    k.lineWidth = 4;
    k.beginPath();
    for (let i = a; i <= b; i += 1) (i === a ? k.moveTo(P[i].x, P[i].oben) : k.lineTo(P[i].x, P[i].oben));
    k.stroke();
    k.restore();
    // Auf dem Dach: Fächerkorallen und Geweihkorallen als Schattenriss.
    for (let x = Math.floor(P[a].x / 13) * 13; x <= P[b].x; x += 13) {
      const h = hash01(x * 0.77 + 9);
      if (h < 0.45) continue;
      const p = P[clamp(Math.round((x - P[0].x) / DX), 0, P.length - 1)];
      const y = p.oben - 1;
      const hoch = 10 + 16 * hash01(x * 1.9);
      k.strokeStyle = rgb(mix3(F.fels, F.felsTief, 0.3));
      if (h < 0.75) {
        k.lineWidth = 1.2;
        for (let n = -3; n <= 3; n += 1) {
          k.beginPath();
          k.moveTo(x, y);
          k.quadraticCurveTo(x + n * 2.4, y + hoch * 0.6, x + n * 4, y + hoch * (0.75 + 0.25 * Math.cos(n * 0.5)));
          k.stroke();
        }
      } else {
        k.lineWidth = 2;
        k.beginPath();
        k.moveTo(x, y);
        k.lineTo(x + 1, y + hoch * 0.5);
        k.lineTo(x - 4, y + hoch * 0.8);
        k.moveTo(x + 1, y + hoch * 0.5);
        k.lineTo(x + 5, y + hoch);
        k.moveTo(x + 0.5, y + hoch * 0.25);
        k.lineTo(x + 6, y + hoch * 0.45);
        k.stroke();
        k.fillStyle = rgba(F.plankton, 0.9);
        k.fillRect(x + 4.4, y + hoch - 0.6, 1.2, 1.2);
        k.fillRect(x - 4.6, y + hoch * 0.8 - 0.6, 1.2, 1.2);
      }
    }
    // Die Feuerkorallen: verzweigt, orange glühend, die Spitzen an der Linie.
    for (let i = i0; i <= i1; i += 2) {
      const p = P[i];
      const x = p.x + (hash01(p.x * 0.61) - 0.5) * 2.5;
      const yTop = unter(p) + 1;
      const h = hash01(p.x * 1.7);
      const mitte = (yTop + p.decke) / 2;
      k.strokeStyle = "rgba(255, 112, 46, 0.95)";
      k.lineWidth = 1.7;
      k.beginPath();
      k.moveTo(x, yTop);
      k.lineTo(x + (h - 0.5) * 2, mitte);
      k.lineTo(x + (h - 0.5) * 1.2, p.decke + 0.4);
      k.moveTo(x + (h - 0.5) * 2, mitte);
      k.lineTo(x + (h - 0.5) * 2 + 2.6, p.decke + 1.4);
      k.moveTo(x + (h - 0.5) * 2, mitte + 1);
      k.lineTo(x + (h - 0.5) * 2 - 2.4, p.decke + 1.8);
      k.stroke();
      k.fillStyle = "rgba(255, 222, 140, 1)";
      k.fillRect(x + (h - 0.5) * 1.2 - 0.65, p.decke - 0.2, 1.3, 1.3);
      if (hash01(p.x * 0.13) < 0.12) stueck.leuchten?.push({ x, y: p.decke + 3, r: 8, farbe: [255, 120, 50], h });
    }
  }

  // Ein Vorhang aus Quallen: Glocken ein Stück über der Linie, die Nesseln
  // hängen bis an sie heran. Darüber offenes Wasser.
  function quallenMalen(k, P, i0, i1, F, stueck) {
    for (let i = i0; i <= i1; i += 3) {
      const p = P[i];
      const h = hash01(p.x * 0.47 + 1.3);
      const x = p.x + (h - 0.5) * 3;
      const gross = 6 + 3 * h;
      const yG = p.decke + 14 + 12 * hash01(p.x * 0.9);
      k.strokeStyle = rgba(F.quelle, 0.6);
      k.lineWidth = 0.75;
      k.beginPath();
      for (let n = -2; n <= 2; n += 1) {
        k.moveTo(x + n * gross * 0.3, yG - 1);
        k.bezierCurveTo(x + n * gross * 0.3 + 2, yG - (yG - p.decke) * 0.4, x + n * gross * 0.3 - 2, yG - (yG - p.decke) * 0.7, x + n * gross * 0.25 + (h - 0.5) * 2, p.decke);
      }
      k.stroke();
      k.fillStyle = rgba(F.quelle, 0.45);
      k.beginPath();
      k.moveTo(x - gross, yG);
      k.bezierCurveTo(x - gross, yG + gross * 1.3, x + gross, yG + gross * 1.3, x + gross, yG);
      k.quadraticCurveTo(x, yG - 2, x - gross, yG);
      k.fill();
      k.fillStyle = rgba(mix3(F.quelle, [255, 255, 255], 0.55), 0.6);
      k.beginPath();
      k.ellipse(x, yG + gross * 0.55, gross * 0.45, gross * 0.3, 0, 0, Math.PI * 2);
      k.fill();
      stueck.quallen?.push({ x, y: yG + gross * 0.4, r: gross, h });
    }
  }

  function stueckBei(c, F) {
    let s = stuecke.get(c);
    if (s) return s;
    if ((c + 1) * STUECK + 40 > geo.fertig * DX) return null;
    s = stueckMalen(c);
    stuecke.set(c, s);
    return s;
  }

  function zeichneRiff(F) {
    const f = view.s * view.dpr;
    const c0 = Math.floor(camX() / STUECK);
    const c1 = Math.floor((camX() + view.w) / STUECK);
    let neu = 0;
    let unten = null;
    g.setTransform(1, 0, 0, 1, 0, 0);
    for (let c = c0; c <= c1 + 1; c += 1) {
      // Was im Bild ist, wird gemalt; voraus höchstens ein Stück je Bild.
      let s = stuecke.get(c);
      if (!s) {
        if (c > c1 && neu) continue;
        s = stueckBei(c, F);
        if (s) neu += 1;
      }
      if (!s || c > c1) continue;
      const x = Math.round((s.x0 - camX()) * f) - RAND_PX;
      const y = Math.round((view.mitte - (s.hi - state.camY) * view.s) * view.dpr);
      g.drawImage(s.bild, x, y);
      if (!unten) unten = { y: y + s.bild.height, farbe: s.unten };
    }
    // Unter dem gemalten Sand (alle Stücke enden auf derselben Höhe):
    // einfarbig bis an den Rand.
    if (unten && unten.y < canvas.height) {
      g.fillStyle = unten.farbe;
      g.fillRect(0, unten.y - 1, canvas.width, canvas.height - unten.y + 1);
    }
    // Was links aus dem Bild ist, braucht niemand mehr.
    for (const c of stuecke.keys()) if (c < c0 - 1) stuecke.delete(c);
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  }

  // Der Schein der Quallen, Anemonen und Feuerkorallen: je Bild ein sanftes
  // Pulsieren. Ein vorgemalter weicher Fleck, nur aufgelegt.
  let schein = null;

  function scheinBild() {
    if (schein) return schein;
    const n = 64;
    schein = leinwand(n, n);
    const k = schein.getContext("2d");
    const v = k.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    v.addColorStop(0, "rgba(255,255,255,0.9)");
    v.addColorStop(0.35, "rgba(255,255,255,0.35)");
    v.addColorStop(1, "rgba(255,255,255,0)");
    k.fillStyle = v;
    k.fillRect(0, 0, n, n);
    return schein;
  }

  // Ein Fleck in einer Farbe: der weisse Schein, eingefärbt (je Farbe einmal).
  const scheine = new Map();
  function scheinIn(farbe) {
    const key = farbe.map((x) => Math.round(x / 24) * 24).join(",");
    let c = scheine.get(key);
    if (c) return c;
    const w = scheinBild();
    c = leinwand(w.width, w.height);
    const k = c.getContext("2d");
    k.drawImage(w, 0, 0);
    k.globalCompositeOperation = "source-in";
    k.fillStyle = `rgb(${key})`;
    k.fillRect(0, 0, c.width, c.height);
    scheine.set(key, c);
    return c;
  }

  function zeichneScheine(F) {
    if (ruhig()) return;
    const c0 = Math.floor(camX() / STUECK);
    const c1 = Math.floor((camX() + view.w) / STUECK);
    g.globalCompositeOperation = "lighter";
    const quelle = scheinIn(F.quelle);
    for (let c = c0; c <= c1; c += 1) {
      const s = stuecke.get(c);
      if (!s) continue;
      s.quallen.forEach((q) => {
        const puls = 0.5 + 0.5 * Math.sin(state.zeit * 2.2 + q.h * 9);
        const sx = bildX(q.x);
        if (sx < -40 || sx > view.cssW + 40) return;
        const r = q.r * view.s * (2 + 0.6 * puls);
        g.globalAlpha = 0.25 + 0.3 * puls;
        g.drawImage(quelle, sx - r, bildY(q.y) - r, 2 * r, 2 * r);
      });
      s.leuchten.forEach((q) => {
        const puls = 0.5 + 0.5 * Math.sin(state.zeit * 1.6 + q.h * 11);
        const sx = bildX(q.x);
        if (sx < -40 || sx > view.cssW + 40) return;
        const r = q.r * view.s * (1.4 + 0.4 * puls);
        g.globalAlpha = (0.18 + 0.22 * puls) * (0.5 + 0.5 * F.nacht);
        g.drawImage(scheinIn(q.farbe), sx - r, bildY(q.y) - r, 2 * r, 2 * r);
      });
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: Plankton
  // ---------------------------------------------------------------------------
  const PLANKTON = Array.from({ length: 70 }, (_, i) => ({ x: hash01(i * 3.7), y: hash01(i * 5.3 + 1), t: hash01(i * 7.9) * 6, r: 0.8 + 1.4 * hash01(i * 2.2), tiefe: 0.4 + 0.8 * hash01(i * 9.4) }));

  function zeichnePlankton(F) {
    const W = view.cssW;
    const H = view.cssH;
    const fx = view.vorn * view.s;
    const fy = bildY(state.fisch.y);
    const still = ruhig();
    PLANKTON.forEach((p) => {
      const x = ((p.x * W - camX() * view.s * p.tiefe * 0.6 + (still ? 0 : state.zeit * 6 * p.tiefe)) % W + W) % W;
      const y = ((p.y * H + (state.camY - 60) * view.s * p.tiefe * 0.6 + (still ? 0 : Math.sin(state.zeit * 0.7 + p.t) * 6)) % H + H) % H;
      const d = Math.hypot(x - fx, y - fy) / (60 * view.s);
      const nah = clamp(1.4 - d, 0, 1);
      const funkeln = still ? 0.7 : 0.5 + 0.5 * Math.sin(state.zeit * 2 + p.t);
      g.globalAlpha = clamp(0.12 + 0.3 * funkeln * (0.4 + 0.6 * F.nacht) + 0.7 * nah, 0, 1);
      g.fillStyle = rgb(F.plankton);
      const r = p.r * (1 + nah);
      g.fillRect(x - r / 2, y - r / 2, r, r);
    });
    g.globalAlpha = 1;
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: der Kugelfisch
  // ---------------------------------------------------------------------------
  /*
   * Gemalt in Welteinheiten um seine Mitte, nach rechts schauend. p: wie
   * aufgeblasen. Schlank ist er länglich mit Schwanzflosse, aufgeblasen fast
   * eine Kugel, und die Stacheln stehen auf. Der Körper misst genau, was
   * auch zählt (radius); nur die Stacheln reichen etwas darüber hinaus.
   */
  function zeichneFisch(sx, sy, s, p, wahl = {}) {
    const geist = wahl.geist || null;
    const still = ruhig();
    const t = still ? 0 : state.zeit;
    const r = radius(p);
    const rx = r * lerp(1.42, 1.06, p);
    const ry = r;
    g.save();
    g.translate(sx, sy);
    g.scale(s, s);
    g.rotate(wahl.dreh || 0);
    if (wahl.alpha !== undefined) g.globalAlpha = wahl.alpha;
    // Die Schwanzflosse: schlank gross, aufgeblasen ein Stummel.
    const schwanz = lerp(1, 0.45, p);
    const wedel = Math.sin(t * (wahl.schnell ? 22 : 11)) * 2.2;
    g.fillStyle = geist || "#d79a3c";
    g.beginPath();
    g.moveTo(-rx * 0.88, 0);
    g.lineTo(-rx * 0.88 - 9 * schwanz, -6 * schwanz + wedel);
    g.quadraticCurveTo(-rx * 0.88 - 6 * schwanz, wedel * 0.5, -rx * 0.88 - 9 * schwanz, 6 * schwanz + wedel);
    g.closePath();
    g.fill();
    // Die Stacheln.
    if (p > 0.2) {
      const lang = (p - 0.2) * 7.5;
      g.strokeStyle = geist || "#5b3a1c";
      g.lineWidth = 1.1;
      g.beginPath();
      for (let i = 0; i < 22; i += 1) {
        const w = (i / 22) * Math.PI * 2 + 0.12;
        const cx = Math.cos(w);
        const cy = Math.sin(w);
        if (cx < -0.9) continue;
        g.moveTo(cx * rx * 0.94, cy * ry * 0.94);
        g.lineTo(cx * (rx + lang), cy * (ry + lang));
      }
      g.stroke();
    }
    if (geist) {
      g.fillStyle = geist;
      g.beginPath();
      g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
      return;
    }
    // Der Körper: oben ocker, unten hell.
    g.fillStyle = "#e9bc5c";
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = "#fbf1dc";
    g.beginPath();
    g.ellipse(rx * 0.08, ry * 0.95, rx * 1.05, ry * 0.78, 0, 0, Math.PI * 2);
    g.fill();
    // Der Rücken dunkler, mit Tupfen.
    g.fillStyle = "#b8823a";
    g.beginPath();
    g.ellipse(-rx * 0.1, -ry * 0.92, rx * 1.05, ry * 0.62, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "rgba(90, 56, 24, 0.75)";
    const tupfen = [[-0.45, -0.45, 0.13], [-0.1, -0.62, 0.11], [0.2, -0.4, 0.09], [-0.62, -0.1, 0.1], [-0.28, -0.18, 0.08], [0.05, -0.15, 0.07]];
    tupfen.forEach(([x, y, rr]) => {
      g.beginPath();
      g.arc(x * rx, y * ry, rr * ry, 0, Math.PI * 2);
      g.fill();
    });
    // Mondlicht auf dem Rücken.
    g.fillStyle = "rgba(255, 245, 220, 0.28)";
    g.beginPath();
    g.ellipse(-rx * 0.05, -ry * 0.78, rx * 0.6, ry * 0.18, -0.1, 0, Math.PI * 2);
    g.fill();
    g.restore();
    // Rote Bäckchen, wenn er sich aufbläst.
    if (p > 0.45) {
      g.fillStyle = `rgba(255, 120, 110, ${0.45 * (p - 0.45) / 0.55})`;
      g.beginPath();
      g.ellipse(rx * 0.42, ry * 0.25, ry * 0.18, ry * 0.11, 0, 0, Math.PI * 2);
      g.fill();
    }
    // Die Brustflosse: ein kleiner Fächer, der flattert.
    const fl = Math.sin(t * 16) * 0.5;
    g.fillStyle = "rgba(230, 170, 80, 0.85)";
    g.save();
    g.translate(rx * 0.05, ry * 0.25);
    g.rotate(0.6 + fl);
    g.beginPath();
    g.ellipse(-3.2, 0, 4, 2.2, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
    // Das Auge: gross, mit Glanz – und ein Blinzeln ab und zu.
    const ax = rx * 0.5;
    const ay = -ry * 0.28;
    const ar = 3.1 + 0.9 * p;
    const blinzeln = !still && (Math.floor(state.zeit * 10) % 37) === 0;
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.ellipse(ax, ay, ar, blinzeln ? 0.4 : ar, 0, 0, Math.PI * 2);
    g.fill();
    if (!blinzeln) {
      g.fillStyle = "#14233a";
      g.beginPath();
      g.arc(ax + 0.7, ay + 0.2, ar * 0.62, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.arc(ax + 1.4, ay - 0.9, ar * 0.22, 0, Math.PI * 2);
      g.fill();
    }
    // Der Mund: ein kleines «o» vorn – aufgeblasen gespitzt.
    g.fillStyle = "#7a3b2a";
    g.beginPath();
    g.ellipse(rx * 0.97, ry * 0.12, 1.1 + 0.6 * p, 1.2 + 0.3 * p, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  function zeichneFigur() {
    const f = state.fisch;
    const sx = view.vorn * view.s;
    const sy = bildY(f.y);
    if (state.schritt === "sturz" && state.sturz) {
      const s = state.sturz;
      if (s.weg) return;
      zeichneFisch(sx + s.dx * view.s, sy - s.dy * view.s, view.s, s.p, { dreh: s.dreh, alpha: clamp(1 - s.zeit * 0.7, 0, 1), schnell: true });
      return;
    }
    const vy = VA + VB * f.p;
    zeichneFisch(sx, sy, view.s, f.p, { dreh: clamp(-vy / 700, -0.18, 0.18), schnell: state.gedrueckt });
  }

  // Die Gegner als Geist (geist.js): ein Kugelfisch aus Licht.
  function zeichneGeister() {
    if (!gegner || state.phase === "bereit") return;
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    if (!orte.length) return;
    const namen = [];
    orte.forEach((o) => {
      if (o.ziel) return;
      const sx = bildX(o.a);
      const sy = bildY(o.b / 10);
      if (sx < -40 || sx > view.cssW + 40) return;
      const p = clamp((Math.round(o.c) & 15) / 15, 0, 1);
      zeichneFisch(sx, sy, view.s, p, { geist: o.farbe, alpha: 0.55 * o.blass });
      const dx = o.a - state.x;
      namen.push({ ...o, sx, sy: sy - 30 * view.s, weit: `${dx > 0 ? "+" : ""}${Math.round(dx / METER)} m` });
    });
    window.LernappGeist.namen(g, namen, { breit: view.cssW, hoch: view.cssH });
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: die Räuber
  // ---------------------------------------------------------------------------
  /*
   * Der Barrakuda wartet ein Stück vor der Stelle, an der er zubeisst, und
   * folgt der Höhe des Fischs. In den letzten LUNGE Sekunden schiesst er
   * heran. Wer im Biss aufgeblasen ist, vor dem dreht er ab (flucht).
   */
  const LUNGE = 0.26;
  const BARRAKUDA_L = 104;

  function raeuberLage(r, t) {
    const f = state.fisch;
    const xs = r.x;
    if (r.art === "barrakuda") {
      const warte = xs + 70;
      let x = warte;
      if (t > r.t - LUNGE) x = lerp(warte, xs + radius(f.p) + 4, glatt((t - (r.t - LUNGE)) / LUNGE));
      let y = r.y ?? f.y;
      if (r.flucht !== undefined) {
        const k = t - r.flucht;
        x = xs + radius(f.p) + 4 + k * 60 + k * k * 400;
        y = (r.y ?? f.y) + r.seite * k * k * 260;
      }
      if (r.biss) x = xs + R1 - (state.zeit - r.bissZeit) * 160;
      // Nie im Sand: Er schwimmt ein Stück darüber.
      return { x, y: Math.max(y, sandBei(x + 50) + 12) };
    }
    // Die Muräne: aus ihrem Loch hinauf zum Fisch.
    return { x: xs, y: lochY(xs) };
  }

  function zeichneRaeuber() {
    const t = state.uhr;
    const vorwarn = vorwarnBei(t);
    // Beim ersten Räuber sagt es das Spiel einmal.
    const erster = plan.raeuber[0];
    if (erster && !erster.gesagt && state.phase === "spiel" && t > erster.t - vorwarn) {
      erster.gesagt = true;
      schrift("Aufblasen, bevor er zubeisst!", "#ffd0c4", 30, true);
    }
    plan.raeuber.forEach((r, i) => {
      if (r.x < camX() - 140 || r.x > camX() + view.w + 140) return;
      if (r.weg && t > r.weg + 1.4) return;
      if (r.art === "barrakuda") zeichneBarrakuda(r, t, vorwarn, i);
      else zeichneMuraene(r, t, vorwarn, i);
    });
  }

  function ring(sx, sy, k, s) {
    if (k <= 0 || k > 1) return;
    const R = 26 * s;
    g.strokeStyle = `rgba(255, 90, 70, ${0.35 + 0.4 * (1 - k)})`;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(sx, sy, R, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = `rgba(255, 140, 110, ${0.9})`;
    g.lineWidth = 3;
    g.beginPath();
    g.arc(sx, sy, R * (0.22 + 1.5 * k), 0, Math.PI * 2);
    g.stroke();
  }

  function zeichneBarrakuda(r, t, vorwarn, i) {
    const f = state.fisch;
    // Er folgt der Höhe des Fischs – bis zum Biss.
    if (r.flucht === undefined && !r.biss) r.y = r.y === undefined ? f.y : lerp(r.y, f.y, 0.12);
    const lage = raeuberLage(r, t);
    const sx = bildX(lage.x);
    const sy = bildY(lage.y);
    const s = view.s;
    const flieht = r.flucht !== undefined;
    const schnell = t > r.t - LUNGE || flieht;
    const welle = ruhig() ? 0 : Math.sin(state.zeit * (schnell ? 30 : 7) + i);
    g.save();
    g.translate(sx, sy);
    g.scale(s, s);
    if (flieht) {
      g.rotate(-r.seite * clamp((t - r.flucht) * 3, 0, 1.1));
      g.globalAlpha = clamp(1.3 - (t - r.flucht), 0, 1);
    }
    const L = BARRAKUDA_L;
    const H = 9;
    const maul = t > r.t - LUNGE - 0.15 && !flieht ? 0.3 : 0.05;
    // Der Körper: lang, silbern, vorn die Schnauze (links, zum Fisch).
    g.fillStyle = "#9fb3c4";
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(L * 0.12, -H * 1.2, L * 0.6, -H + welle, L * 0.86, -H * 0.4 + welle * 1.5);
    g.lineTo(L * 0.86, H * 0.4 + welle * 1.5);
    g.bezierCurveTo(L * 0.6, H + welle, L * 0.12, H * 1.1, 0, 0);
    g.fill();
    // Rücken dunkel, mit Bändern.
    g.fillStyle = "#3c4e62";
    g.beginPath();
    g.moveTo(2, -1.5);
    g.bezierCurveTo(L * 0.12, -H * 1.2, L * 0.6, -H + welle, L * 0.86, -H * 0.4 + welle * 1.5);
    g.lineTo(L * 0.86, -1 + welle * 1.5);
    g.bezierCurveTo(L * 0.5, -2 + welle, L * 0.2, -2, 2, -1.5);
    g.fill();
    g.fillStyle = "rgba(30, 40, 56, 0.55)";
    for (let n = 0; n < 7; n += 1) {
      const x = L * (0.2 + n * 0.09);
      g.fillRect(x, -H * 0.9 + welle * (x / L), 3, H * 1.1);
    }
    // Schwanzflosse.
    g.fillStyle = "#5e7389";
    g.beginPath();
    g.moveTo(L * 0.85, welle * 1.5);
    g.lineTo(L + 4, -H * 1.3 + welle * 2.5);
    g.lineTo(L - 2, welle * 2);
    g.lineTo(L + 4, H * 1.3 + welle * 2.5);
    g.closePath();
    g.fill();
    // Rückenflossen.
    g.beginPath();
    g.moveTo(L * 0.38, -H * 0.95);
    g.lineTo(L * 0.46, -H * 1.9);
    g.lineTo(L * 0.5, -H * 0.95);
    g.moveTo(L * 0.66, -H * 0.8 + welle);
    g.lineTo(L * 0.72, -H * 1.6 + welle);
    g.lineTo(L * 0.75, -H * 0.75 + welle);
    g.fill();
    // Das Maul: Unterkiefer vor, Zähne.
    g.fillStyle = "#1a2230";
    g.beginPath();
    g.moveTo(-1, 1);
    g.lineTo(L * 0.16, 1 + maul * 10);
    g.lineTo(L * 0.16, 2);
    g.closePath();
    g.fill();
    g.strokeStyle = "#f2f4f8";
    g.lineWidth = 0.8;
    g.beginPath();
    for (let n = 0; n < 5; n += 1) {
      const x = 2 + n * 3;
      g.moveTo(x, 1);
      g.lineTo(x + 0.8, 3);
    }
    g.stroke();
    // Das Auge: gelb, kalt.
    g.fillStyle = "#ffd84a";
    g.beginPath();
    g.arc(L * 0.1, -3, 2.6, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#101010";
    g.beginPath();
    g.arc(L * 0.1 - 0.5, -3, 1.3, 0, Math.PI * 2);
    g.fill();
    g.restore();
    // Der Ring um den Kopf: zu, wenn er zubeisst.
    if (!flieht && !r.biss) ring(sx + 6 * s, sy - 2 * s, (r.t - t) / vorwarn, s);
  }

  function zeichneMuraene(r, t, vorwarn) {
    const loch = raeuberLage(r, t);
    const f = state.fisch;
    const lx = bildX(loch.x);
    const ly = bildY(loch.y);
    const s = view.s;
    // Wie weit sie aus dem Loch ist (0 bis 1): erst lauernd, dann der Biss.
    let raus = 0.18 + 0.06 * Math.sin(state.zeit * 3);
    if (t > r.t - 0.18) raus = glatt((t - (r.t - 0.18)) / 0.18);
    if (r.flucht !== undefined) raus = Math.max(0, 1 - (t - r.flucht) * 4);
    if (r.biss) raus = 1;
    const ziel = r.ziel || { x: loch.x + 4, y: Math.max(loch.y + 30, f.y) };
    if (t < r.t && r.flucht === undefined) r.ziel = { x: loch.x + 4, y: f.y };
    const kx = bildX(lerp(loch.x, ziel.x, raus));
    const ky = bildY(lerp(loch.y + 4, ziel.y - radius(0.7) * 0.6, raus));
    if (raus > 0.02) {
      g.lineCap = "round";
      g.strokeStyle = "#3f5a2a";
      g.lineWidth = 9 * s;
      g.beginPath();
      g.moveTo(lx, ly + 3 * s);
      g.quadraticCurveTo(lx - 10 * s * raus, (ly + ky) / 2, kx, ky);
      g.stroke();
      g.strokeStyle = "rgba(200, 220, 120, 0.5)";
      g.lineWidth = 2 * s;
      g.setLineDash([2 * s, 4 * s]);
      g.stroke();
      g.setLineDash([]);
      // Der Kopf mit offenem Maul.
      g.save();
      g.translate(kx, ky);
      g.rotate(-Math.PI / 2 + (raus > 0.5 ? 0.1 : 0.3));
      g.scale(s, s);
      g.fillStyle = "#4c6a32";
      g.beginPath();
      g.ellipse(4, 0, 9, 5.5, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#1a1410";
      g.beginPath();
      g.moveTo(12, 0);
      g.lineTo(2, -2 - 3 * raus);
      g.lineTo(2, 2 + 3 * raus);
      g.closePath();
      g.fill();
      g.fillStyle = "#ffe066";
      g.beginPath();
      g.arc(3, -3.6, 1.6, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    if (r.flucht === undefined && !r.biss) ring(lx, ly - 4 * s, (r.t - t) / vorwarn, s);
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: Blasen, Schrift
  // ---------------------------------------------------------------------------
  function zeichneTeile() {
    if (!state.teile.length) return;
    g.lineWidth = Math.max(0.8, 0.7 * view.s);
    state.teile.forEach((t) => {
      const k = clamp(t.leben / t.max, 0, 1);
      const sx = bildX(t.x);
      const sy = bildY(t.y);
      const r = Math.max(0.8, t.r * view.s);
      if (t.art === "blase") {
        g.strokeStyle = `rgba(220, 245, 255, ${0.7 * k})`;
        g.beginPath();
        g.arc(sx, sy, r, 0, Math.PI * 2);
        g.stroke();
      } else {
        g.fillStyle = t.art === "funke" ? `rgba(255, 230, 150, ${k})` : `rgba(255, 140, 90, ${k * 0.8})`;
        g.fillRect(sx - r / 2, sy - r / 2, r, r);
      }
    });
  }

  function zeichneSchriften() {
    if (!state.schriften.length) return;
    g.textAlign = "center";
    g.textBaseline = "middle";
    state.schriften.forEach((t) => {
      const k = clamp(t.leben / t.max, 0, 1);
      const gross = Math.round(clamp(t.gross * view.s * 0.55, 14, 30));
      g.font = `900 ${gross}px system-ui, sans-serif`;
      const halb = g.measureText(t.text).width / 2 + 8;
      const x = clamp(t.oben ? view.cssW / 2 : view.vorn * view.s + 30 * view.s, halb, view.cssW - halb);
      const y = t.oben ? view.frei + gross * 1.6 : Math.max(view.frei + gross, bildY(state.fisch.y) - (48 + (1 - k) * 14) * view.s);
      g.globalAlpha = Math.min(1, k * 2.4);
      g.lineWidth = Math.max(3, gross * 0.22);
      g.strokeStyle = "rgba(4, 12, 30, 0.9)";
      g.strokeText(t.text, x, y);
      g.fillStyle = t.farbe;
      g.fillText(t.text, x, y);
    });
    g.globalAlpha = 1;
  }

  // Vorne, unter dem Sand: dunkle Schattenrisse von Felsen und Seegras, die
  // schneller vorbeiziehen – nur dort, wo nichts geschieht.
  const VORN_B = 700;
  const VORN_H = 90;
  let vornBild = null;
  const vornStand = { m: -99 };

  function vornMalen(F) {
    const f = view.s * view.dpr;
    vornBild = leinwand(VORN_B * f, VORN_H * f);
    const k = vornBild.getContext("2d");
    k.scale(f, f);
    const farbe = rgb(mix3(F.sandTief, [0, 0, 0], 0.45));
    k.fillStyle = farbe;
    k.strokeStyle = farbe;
    k.lineCap = "round";
    k.beginPath();
    k.moveTo(0, VORN_H);
    for (let x = 0; x <= VORN_B; x += 5) {
      const u = (x / VORN_B) * Math.PI * 2;
      const h = 22 + 12 * Math.sin(u * 3 + 1) + 8 * Math.sin(u * 7 + 2) + 6 * hash01(Math.floor(x / 5) * 1.7);
      k.lineTo(x, VORN_H - h);
    }
    k.lineTo(VORN_B, VORN_H);
    k.closePath();
    k.fill();
    for (let i = 0; i < 18; i += 1) {
      const x = VORN_B * hash01(i * 4.1 + 2);
      const u = (x / VORN_B) * Math.PI * 2;
      const y0 = VORN_H - (20 + 12 * Math.sin(u * 3 + 1) + 8 * Math.sin(u * 7 + 2));
      const hoch = 22 + 30 * hash01(i * 2.9);
      k.lineWidth = 2.6;
      for (let n = 0; n < 4; n += 1) {
        k.beginPath();
        k.moveTo(x + n * 3, y0 + 2);
        k.quadraticCurveTo(x + n * 3 + 7, y0 - hoch * 0.5, x + n * 3 + (n - 1.5) * 5, y0 - hoch * (0.7 + 0.3 * hash01(i + n)));
        k.stroke();
      }
    }
  }

  function zeichneVorn(F, m) {
    const stufe = stimmungStufe(m);
    if (!vornBild || stufe !== vornStand.m) {
      vornMalen(stimmungBeiStufe(stufe));
      vornStand.m = stufe;
    }
    const sandY = bildY(sandBei(state.x)) * view.dpr;
    const platz = canvas.height - sandY;
    if (platz < 60 * view.dpr) return;
    const f = view.s * view.dpr;
    const y = Math.round(Math.max(sandY + 34 * f, canvas.height - vornBild.height));
    const breit = vornBild.width;
    const lauf = ((camX() * 1.35 * f) % breit + breit) % breit;
    g.setTransform(1, 0, 0, 1, 0, 0);
    for (let x = -Math.round(lauf); x < canvas.width; x += breit) g.drawImage(vornBild, x, y);
    if (y + vornBild.height < canvas.height) {
      g.fillStyle = rgb(mix3(F.sandTief, [0, 0, 0], 0.45));
      g.fillRect(0, y + vornBild.height - 1, canvas.width, canvas.height - y - vornBild.height + 1);
    }
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  }

  function zeichnen() {
    if (!g || !canvas) return;
    const m = meterBei(state.x);
    const F = stimmungBei(m);
    g.globalAlpha = 1;
    zeichneHintergrund(F, m);
    zeichneRiff(F);
    zeichneVorn(F, m);
    const wackel = ruhig() ? 0 : Math.sin(state.zeit * 60) * 4 * state.stoss;
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, Math.round(wackel * view.dpr));
    zeichneScheine(F);
    zeichnePlankton(F);
    zeichneRaeuber();
    zeichneGeister();
    zeichneFigur();
    zeichneTeile();
    zeichneSchriften();
  }

  // ---------------------------------------------------------------------------
  // Was aufsprudelt
  // ---------------------------------------------------------------------------
  function teile(art, x, y, n, kraft) {
    if (ruhig()) return;
    for (let i = 0; i < n; i += 1) {
      const w = Math.random() * Math.PI * 2;
      const v = (8 + Math.random() * 26) * kraft;
      const leben = art === "blase" ? 0.6 + Math.random() * 0.6 : 0.3 + Math.random() * 0.4;
      state.teile.push({
        art, x, y, vx: Math.cos(w) * v + (art === "blase" ? vBei(state.uhr) * 0.6 : 0), vy: Math.sin(w) * v + (art === "blase" ? 20 : 0),
        r: art === "blase" ? 1 + Math.random() * 1.8 : 1 + Math.random() * 1.2, leben, max: leben,
      });
    }
    if (state.teile.length > 90) state.teile.splice(0, state.teile.length - 90);
  }

  function schrift(text, farbe, gross, oben = false) {
    state.schriften = [{ text, farbe, gross, oben, leben: oben ? 1.6 : 0.8, max: oben ? 1.6 : 0.8 }];
  }

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  function klangAn() {
    meer = klang()?.kulisse("kugelfisch.meer") || null;
    meer?.setze(0.3);
    meer?.laut(0.6);
  }

  function klangStellen() {
    meer?.setze(clamp((vBei(state.uhr) - V0) / (VMAX - V0), 0, 1));
  }

  function klangAus() {
    meer?.stop();
    meer = null;
  }

  // ---------------------------------------------------------------------------
  // Schwimmen, Räuber, stürzen
  // ---------------------------------------------------------------------------
  const STURZ_ART = ["seeigel", "koralle", "qualle", "bogen", "barrakuda", "muraene"];

  function ortC(warum = "") {
    return Math.round(clamp(state.fisch.p, 0, 1) * 15) + 16 * (STURZ_ART.indexOf(warum) + 1) + 128 * (state.perfekte + 256 * state.knappe);
  }

  function melden(warum = "") {
    if (state.phase !== "spiel") return;
    gegner?.takt(state.punkte, { a: Math.round(state.x), b: Math.round(state.fisch.y * 10), c: ortC(warum) });
  }

  function serieZaehlen(text, farbe) {
    state.serie += 1;
    state.serieBest = Math.max(state.serieBest, state.serie);
    schrift(state.serie >= 3 ? `${text} ×${state.serie}` : text, farbe, 38);
  }

  // Ein Räuber beisst zu: abgeschreckt – oder geschnappt.
  function biss(r) {
    const f = state.fisch;
    if (f.p >= P_SCHRECK - 1e-9) {
      r.flucht = state.uhr;
      r.weg = state.uhr;
      state.schreck += 1;
      // Knapp: erst eben aufgeblasen – oder gleich wieder zu schlank.
      const spaet = state.gedrueckt ? state.uhr - state.schwelle : Infinity;
      const gleich = state.gedrueckt ? Infinity : (f.p - P_SCHRECK) * T_AB;
      const knapp = Math.min(spaet, gleich) <= PERFEKT;
      klang()?.ton?.("kugelfisch.schreck");
      klang()?.ton?.("kugelfisch.flucht", { verzoegerung: 0.08 });
      teile("funke", state.x + 6, f.y, 8, 1);
      if (knapp) {
        state.perfekte += 1;
        serieZaehlen("Stachelschreck!", "#ffe08a");
        kids()?.vibrate?.(12);
      } else {
        state.serie = 0;
        schrift("Abgeschreckt", "#cfe9ff", 30);
      }
      return true;
    }
    r.biss = true;
    r.bissZeit = state.zeit;
    sturz(r.art);
    return false;
  }

  function sturz(warum, nurBild = false) {
    if (state.schritt === "sturz") return;
    if (state.phase === "spiel") melden(warum);
    const f = state.fisch;
    state.schritt = "sturz";
    state.sturz = { warum, p: f.p, zeit: 0, dx: 0, dy: 0, dreh: 0, vx: 20, vy: warum === "barrakuda" || warum === "muraene" ? 0 : -30, weg: false };
    state.stoss = 1;
    state.gedrueckt = false;
    klangAus();
    if (warum === "barrakuda" || warum === "muraene") {
      klang()?.ton?.("kugelfisch.schnapp");
      state.sturz.weg = true;
    } else {
      klang()?.ton?.("kugelfisch.sturz");
    }
    teile("blase", state.x, f.y, 14, 1.4);
    teile("nessel", state.x, f.y, 10, 1.2);
    kids()?.vibrate?.([30, 40, 60]);
    if (nurBild || state.phase === "zuschauen") return;
    stepTimer = window.setTimeout(finish, ruhig() ? 500 : STURZ_MS);
  }

  function sturzTakt(dt) {
    const s = state.sturz;
    if (!s) return;
    s.zeit += dt;
    s.vy -= 40 * dt;
    s.dx += s.vx * dt;
    s.dy += s.vy * dt;
    s.dreh += 4 * dt;
    s.vx *= 1 - 2 * dt;
  }

  // Wie nah er an Stachel, Nessel oder Fels ist – und woran.
  function abstand() {
    const f = state.fisch;
    const r = radius(f.p);
    const x = state.x;
    let frei = Infinity;
    let art = "";
    let nr = -1;
    const j0 = Math.ceil((x - r) / DX);
    const j1 = Math.floor((x + r) / DX);
    for (let j = j0; j <= j1; j += 1) {
      const dx = j * DX - x;
      const c = Math.sqrt(Math.max(0, r * r - dx * dx));
      const p = probe(j);
      const oben = p.decke - (f.y + c);
      if (oben < frei) { frei = oben; art = STURZ_ART[[1, 2, 3][p.deckeArt]]; nr = p.nr; }
      if (p.bodenArt) {
        const unten = f.y - c - p.boden;
        if (unten < frei) { frei = unten; art = "seeigel"; nr = p.nr; }
      }
    }
    return { frei, art, nr };
  }

  // Ein Stück Zeit: schwimmen, auf dem Sand liegen, Räuber, Riff.
  function bewegen(h) {
    const f = state.fisch;
    const pVor = f.p;
    const kreuz = fisch(f, h, state.gedrueckt);
    if (kreuz >= 0) state.schwelle = state.uhr + kreuz;
    state.uhr += h;
    state.x = xBei(state.uhr);
    state.liegt = aufDemSand(f, state.x);
    if (pVor < 0.05 && f.p >= 0.05) klang()?.ton?.("kugelfisch.blasen");
    const a = abstand();
    if (a.frei < 0) { sturz(a.art); return; }
    if (state.phase === "spiel" && a.frei < KNAPP && a.nr >= 0 && a.nr !== state.knappNr) {
      state.knappNr = a.nr;
      state.knappe += 1;
      klang()?.ton?.("kugelfisch.knapp");
      serieZaehlen("Haarscharf!", "#9ef0ff");
    }
    const meter = Math.floor(meterBei(state.x));
    if (meter !== state.punkte) {
      state.punkte = meter;
      shell.setCount(meter);
      neueStimmung();
    }
  }

  function physik(dt) {
    const n = Math.max(1, Math.ceil(dt / TAKT - 1e-9));
    const h = dt / n;
    for (let i = 0; i < n; i += 1) {
      if (state.schritt === "sturz" || state.phase !== "spiel") return;
      planBis(state.x + view.w + 2 * STUECK + 200);
      const r = plan.raeuber[state.raeuberNr];
      if (r && r.t <= state.uhr + h) {
        const d = Math.max(0, r.t - state.uhr);
        if (d > 0) bewegen(d);
        if (state.schritt === "sturz") return;
        state.raeuberNr += 1;
        if (!biss(r)) return;
        if (h - d > 0) bewegen(h - d);
      } else bewegen(h);
    }
  }

  // Drücken und Loslassen gelten zu der Zeit, zu der sie geschahen.
  function vorholen(jetzt) {
    if (!Number.isFinite(jetzt) || !last) return;
    const mehr = clamp((jetzt - last) / 1000 - voraus, 0, 0.05);
    if (mehr > 0) {
      physik(mehr);
      voraus += mehr;
    }
  }

  function druecken(jetzt) {
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    if (state.phase === "bereit") {
      losGehts();
      state.gedrueckt = true;
      return;
    }
    if (state.phase !== "spiel" || state.schritt === "sturz") return;
    vorholen(jetzt);
    if (state.schritt === "sturz") return;
    state.gedrueckt = true;
    teile("blase", state.x + radius(state.fisch.p), state.fisch.y + 2, 3, 0.5);
  }

  function loslassen(jetzt) {
    if (!state.gedrueckt) return;
    if (state.phase === "spiel" && state.schritt !== "sturz") vorholen(jetzt);
    state.gedrueckt = false;
    if (state.phase === "spiel" && state.schritt !== "sturz" && state.fisch.p > 0.3) {
      klang()?.ton?.("kugelfisch.luft", { laut: 0.6 });
      teile("blase", state.x + radius(state.fisch.p) * 0.9, state.fisch.y + 1, 6, 0.8);
    }
  }

  function neueStimmung() {
    const n = stimmungNr(meterBei(state.x));
    if (n === state.stimmung) return;
    state.stimmung = n;
    if (state.phase === "spiel" || state.phase === "zuschauen") {
      klang()?.ton?.("kugelfisch.stimmung");
      schrift(STIMMUNGEN[n].name, "#e6f4ff", 34, true);
    }
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  const schau = { erst: true, knappe: 0, perfekte: 0 };

  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    schau.erst = true;
    schau.knappe = 0;
    schau.perfekte = 0;
    shell.setPhase("play");
    zuschauer.los();
    klangAn();
  }

  function zuschauenTakt(dt) {
    const s = zuschauer.stand();
    if (!s) return;
    const f = state.fisch;
    if (state.schritt !== "sturz") {
      const c = Math.max(0, Math.round(s.c));
      const p = (c & 15) / 15;
      const art = STURZ_ART[((c >> 4) & 7) - 1] || "";
      const zaehler = Math.floor(c / 128);
      const perfekte = zaehler % 256;
      const knappe = Math.floor(zaehler / 256);
      const erst = schau.erst;
      schau.erst = false;
      // Die Zeit folgt der Strecke: So stehen Räuber und Riff, wo sie damals standen.
      state.x = Math.max(0, s.a);
      state.uhr = tBeiX(state.x);
      planBis(state.x + view.w + 2 * STUECK + 200);
      const vorP = f.p;
      f.y = s.b / 10;
      f.p = p;
      state.gedrueckt = p > vorP + 1e-3 || (p >= 1 - 1e-3 && vorP >= 1 - 1e-3);
      if (!erst && vorP < 0.05 && p >= 0.05) klang()?.ton?.("kugelfisch.blasen");
      if (!erst && vorP > 0.3 && p < vorP - 1e-3 && state.vorP <= vorP) klang()?.ton?.("kugelfisch.luft", { laut: 0.6 });
      state.vorP = vorP;
      // Räuber, an denen er schon vorbei ist: abgeschreckt.
      while (state.raeuberNr < plan.raeuber.length && plan.raeuber[state.raeuberNr].t <= state.uhr + 1e-3) {
        const r = plan.raeuber[state.raeuberNr];
        state.raeuberNr += 1;
        // Der Räuber, an dem der Lauf endet, beisst zu.
        if (art === r.art && Math.abs(r.t - state.uhr) < 0.25) continue;
        if (r.flucht === undefined) {
          r.flucht = r.t;
          r.weg = r.t;
          state.schreck += 1;
          if (!erst) {
            klang()?.ton?.("kugelfisch.schreck");
            klang()?.ton?.("kugelfisch.flucht", { verzoegerung: 0.08 });
          }
        }
      }
      if (perfekte > state.perfekte && !erst) { state.perfekte = perfekte; serieZaehlen("Stachelschreck!", "#ffe08a"); }
      if (knappe > state.knappe && !erst) { state.knappe = knappe; klang()?.ton?.("kugelfisch.knapp"); serieZaehlen("Haarscharf!", "#9ef0ff"); }
      state.perfekte = Math.max(state.perfekte, perfekte);
      state.knappe = Math.max(state.knappe, knappe);
      klangStellen();
      if (art) {
        const r = plan.raeuber.find((x) => x.art === art && Math.abs(x.t - state.uhr) < 0.3 && x.flucht === undefined);
        if (r) { r.biss = true; r.bissZeit = state.zeit; }
        sturz(art, true);
      }
    }
    const punkte = Math.max(0, Math.floor(s.punkte));
    if (punkte !== state.punkte) {
      state.punkte = punkte;
      shell.setCount(punkte);
      neueStimmung();
    }
    zuschauer.weiter();
    if (state.schritt !== "sturz" && zuschauer.fertig?.()) {
      if (zuschauer.live) klangAus();
      else sturz(abstand().art || "seeigel", true);
    }
    if (state.schritt === "sturz") sturzTakt(dt);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function takt(dt, strecke = dt) {
    state.zeit += dt;
    if (state.stoss > 0) state.stoss = Math.max(0, state.stoss - dt * 3.2);

    if (state.phase === "zuschauen") {
      zuschauenTakt(dt);
    } else if (state.schritt === "sturz") {
      sturzTakt(dt);
    } else if (state.phase === "spiel") {
      if (strecke > 0) physik(strecke);
      klangStellen();
    } else {
      planBis(state.x + view.w + 2 * STUECK + 200);
    }

    for (let i = state.teile.length - 1; i >= 0; i -= 1) {
      const t = state.teile[i];
      if (t.art === "blase") t.vy += 30 * dt; else t.vy -= 10 * dt;
      t.vx *= 1 - 2.2 * dt;
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      t.leben -= dt;
      if (t.leben <= 0) state.teile.splice(i, 1);
    }
    for (let i = state.schriften.length - 1; i >= 0; i -= 1) {
      state.schriften[i].leben -= dt;
      if (state.schriften[i].leben <= 0) state.schriften.splice(i, 1);
    }

    // Die Kamera: in der Höhe weich der Mitte zwischen Sand und Dach nach,
    // ein Stück voraus – und nie so, dass der Fisch aus dem Bild käme.
    if (state.schritt !== "sturz") {
      let summe = 0;
      let n = 0;
      for (let x = state.x - 40; x <= state.x + 160; x += 20) {
        const p = probe(Math.round(x / DX));
        summe += (sandBei(x) + Math.min(p.decke, sandBei(x) + 260)) / 2;
        n += 1;
      }
      let ziel = summe / n;
      // Hochkant ist viel Platz: Der Sand liegt dann im unteren Viertel.
      ziel = Math.min(ziel, sandBei(state.x + 60) + (view.cssH * 0.76 - view.mitte) / view.s);
      const halb = (view.h - view.frei / view.s) * 0.42;
      ziel = clamp(ziel, state.fisch.y - halb + 30, state.fisch.y + halb - 30);
      state.camY += (ziel - state.camY) * (1 - Math.exp(-(state.phase === "bereit" ? 30 : 2.6) * dt));
    }

    if (state.phase === "spiel" && state.schritt !== "sturz") melden();
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const strecke = Math.max(0, dt - voraus);
    voraus = 0;
    messen();
    takt(dt, strecke);
    zeichnen();
  }

  // Die Runde beginnt: mit dem ersten Druck – oder im Live-Modus zum
  // gemeinsamen Start. Die Strömung setzt ein.
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.uhr = 0;
    shell.setPhase("play");
    gegner?.los();
    klangAn();
    kids()?.vibrate?.(8);
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function startRun() {
    clearStep();
    stopLoop();
    klangAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.phase = "bereit";
    state.schritt = "schwimmt";
    state.punkte = 0;
    state.uhr = 0;
    state.x = 0;
    state.fisch = { y: sandBei(0) + R0, p: 0 };
    state.gedrueckt = false;
    state.schwelle = -10;
    state.liegt = true;
    state.raeuberNr = 0;
    state.schreck = 0;
    state.perfekte = 0;
    state.knappe = 0;
    state.knappNr = -1;
    state.serie = 0;
    state.serieBest = 0;
    state.sturz = null;
    state.teile = [];
    state.schriften = [];
    state.zeit = 0;
    state.stoss = 0;
    state.stimmung = 0;
    state.vorP = 0;
    planNeu();
    stuecke = new Map();
    voraus = 0;
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    const prompt = shell.el("p", "cm-prompt kg-prompt", "Halten bläst ihn auf – er steigt. Loslassen: schlank, er sinkt. Abschrecken, wenn ein Räuber zubeisst.");
    shell.play.append(prompt, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    messen();
    planBis(view.w + 2 * STUECK + 200);
    state.camY = sandBei(0) + 110;

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(800, 160 + ziel * 4);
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
    seeigel: "In die Seeigel geraten",
    koralle: "An die Feuerkoralle gestossen",
    qualle: "In die Quallen geraten",
    bogen: "Am Felsbogen hängen geblieben",
    barrakuda: "Vom Barrakuda geschnappt",
    muraene: "Von der Muräne geschnappt",
  };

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
    const warum = WARUM[state.sturz?.warum] || "";
    const mehr = [];
    if (state.perfekte) mehr.push(`${state.perfekte} Stachelschreck`);
    if (state.knappe) mehr.push(`${state.knappe} haarscharf`);
    shell.showResult({
      label: "Deine Meter",
      points: punkte,
      detail: rekord ? "Neuer Rekord!" : [warum, ...mehr].filter(Boolean).join(" · "),
      geist,
    });
    if (rekord) host.querySelector(".cm-result-detail")?.classList.add("kg-rekord");
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Kugelfisch",
    area: "geschwindigkeit",
    accent: "#F5A623",
    accentDark: "#b9741a",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  // Fassung t3: Seit Dezember 2026 steht jeder Riffblock (blockHoehe) –
  // dieselbe Saat baut seither oft ein anderes Riff. Ältere Läufe werden
  // nicht mehr abgespielt.
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "pufferFish", fassung: "t3", zufall, einheit: "m", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "pufferFish", host, art: "tempo", alle: true, zufall, fassung: "t3" }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Drücken irgendwo aufs Bild: Er bläst sich auf, solange der Finger liegt.
  // Nur Knöpfe bleiben Knöpfe.
  const zeitVon = (event) => (Math.abs(performance.now() - event.timeStamp) < 250 ? event.timeStamp : performance.now());
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    druecken(zeitVon(event));
  });
  window.addEventListener("pointerup", (event) => loslassen(zeitVon(event)));
  window.addEventListener("pointercancel", (event) => loslassen(zeitVon(event)));
  window.addEventListener("blur", () => loslassen(performance.now()));

  const TASTEN = new Set([" ", "Enter", "ArrowUp"]);
  document.addEventListener("keydown", (event) => {
    if (!TASTEN.has(event.key)) return;
    if (document.activeElement?.tagName === "BUTTON") return;
    event.preventDefault();
    if (event.repeat) return;
    druecken(performance.now());
  });
  document.addEventListener("keyup", (event) => {
    if (!TASTEN.has(event.key)) return;
    loslassen(performance.now());
  });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); klangAus(); });

  // Für die Prüfskripte und die Vorführung.
  window.LernappKugelfisch = {
    METER, R0, R1, T_AUF, T_AB, P_SCHRECK, PERFEKT, KNAPP, TAKT, V_SINK, V_STEIG, state, view, plan, band, geo,
    takt, druecken, loslassen, losGehts, physik, planBis, kursText, luftBei, randBei, tEinBei, schwerUhr, xBei, tBeiX, vBei, radius, sandBei, probe, abstand, zeichnen,
  };
})();
