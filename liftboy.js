/*
 * liftboy.js – Liftboy.
 * ---------------------------------------------------------------------------
 * Ein Grandhotel der Belle Époque bei Nacht, ein hoher Lichthof. Nebeneinander
 * stehen Lifte aus Messing und Holz, die laufen wie ein Paternoster: In jedem
 * Schacht eine endlose Kette offener Kabinen, ununterbrochen in Fahrt, ohne
 * Türen – der eine Schacht hinauf, der nächste hinunter, jeder in seinem
 * Tempo. In einer Kabine steht der Liftboy. Eine Regel: Ein Tipp, und er
 * steigt hinüber in die Kabine nebenan.
 *
 * Das gelingt nur, wenn drüben gerade eine Kabine auf seiner Höhe ist. Liegt
 * ihr Boden fast bündig mit seinem, ist es «Bündig!» – innerhalb einer
 * Handbreit (LUFT_Y) geht es noch. Liegt er höher, stolpert er über die
 * Schwelle; liegt er tiefer, schlägt er den Kopf an der Decke an; ist drüben
 * gar keine Kabine, tritt er ins Leere. Und in eine besetzte Kabine – ein
 * Gepäckwagen, ein Gast mit Hutschachteln, der Zimmerservice – steigt kein
 * Liftboy.
 *
 * Warten ist erlaubt, aber nicht lange: Jeder Schacht ist nur in einem Band
 * offen und beleuchtet. Darüber dreht sich das Rad im Maschinenraum, darunter
 * liegt der Keller – wer zu lange in seiner Kabine bleibt, fährt hinein.
 *
 * Gezählt werden Punkte: jeder Lift einer, und wer bündig umsteigt, bekommt
 * einen dazu. Schwerer wird es mit jedem Lift: Die Ketten laufen
 * schneller (das Fenster, in dem drüben eine Kabine bündig vorbeikommt, wird
 * kürzer), öfter muss er besetzte Kabinen vorbeiziehen lassen, und das offene
 * Band wird knapper.
 *
 * Gebaut wird das Hotel aus dem Zufall (zufall.js): ohne Turnier jedes Mal
 * anders, im Turnier für alle im selben Versuch gleich. Es ist immer zu
 * schaffen, weil zuerst der Weg entsteht und dann alles um ihn herum
 * (liftNeu): Lift um Lift, wann und auf welcher Höhe der Schritt in den
 * nächsten Schacht genau bündig ist. Die Kette drüben wird so gelegt, dass zu
 * diesem Augenblick eine freie Kabine dort ist; jede andere Kabine, die ihm
 * während seiner Zeit im offenen Band bündig begegnet, ist besetzt. Wer bis
 * zu e (luft) früher oder später tippt, steigt noch in die richtige – ein
 * Fenster von ±e ist genau LUFT_Y geteilt durch das Tempo, mit dem die beiden
 * Böden aneinander vorbeigleiten.
 *
 * Alles hängt nur an der Saat und an der Spielzeit seit dem Start
 * (state.uhr): Wo eine Kabine steht, ist eine Formel (bodenBei). Ein Tipp gilt
 * zu seiner Zeit, nicht erst im nächsten Bild (tippen, voraus).
 *
 * Das Bild: Der Lichthof ist einmal gemalt (wandBild) und wird nur noch
 * aufgelegt, Punkt auf Punkt; ebenso die Kabinen, die Schächte und die
 * Kronleuchter (sprites). Je Bild kommen der Liftboy, die Räder im
 * Maschinenraum und das Licht dazu – auf dem iPhone rastert der Prozessor
 * jede gemalte Fläche.
 *
 * Die Gegner (geist.js) fahren als Liftboys aus Licht mit, und die besten
 * Läufe lassen sich anschauen (?zuschauen=): im selben Hotel, gebaut mit
 * derselben Saat, die Ketten zur Zeit der Aufzeichnung.
 *
 * x zählt nach rechts (Schacht k steht bei k · D), y nach oben; der Boden der
 * Eingangshalle liegt bei 0. Eine Einheit ist gut fünf Zentimeter.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "liftboy") return;

  const host = document.querySelector("#lb-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall. Nur der Weg und die Lifte ziehen daraus. Funken, Staub und
  // welche Fenster leuchten hängen an Math.random oder an festen Zahlen.
  const zufall = window.LernappZufall?.fuer?.("liftBoy") || {
    neu() {},
    zahl: () => Math.random(),
  };

  // ---------------------------------------------------------------------------
  // Die Regeln
  // ---------------------------------------------------------------------------
  const D = 72;                    // so weit stehen die Schächte auseinander
  const KAB_B = 38;                // die Kabine, innen breit
  const KAB_H = 46;                // innen hoch, vom Boden bis zur Decke
  const BODEN = 4;                 // der Boden der Kabine, so dick
  const DACH = 5;                  // ihr Dach
  const P = 66;                    // von Boden zu Boden in der Kette
  const SCHACHT_B = 48;            // der Schacht mit seinen Schienen
  const BOY_H = 38;                // der Liftboy samt Käppi
  const STAND = 5;                 // so weit rechts der Mitte steht er
  // So weit darf drüben der Boden höher oder tiefer liegen – genau so viel
  // Luft hat er über dem Käppi. Fast bündig ist «Bündig!».
  const LUFT_Y = KAB_H - BOY_H;
  const BUENDIG = 2;
  const KNAPP = 0.72 * LUFT_Y;     // darüber: «Knapp!»
  const SCHRITT = 0.2;             // so lange dauert der Schritt hinüber
  // Die Kette: am Start gemütlich, nach dem Einstieg zieht es an. Die Luft
  // (e, in Sekunden) ist LUFT_Y geteilt durch das Tempo, mit dem die zwei
  // Böden aneinander vorbeigleiten – gegenläufig die Summe, gleichläufig
  // der Unterschied.
  const EINSTIEG = 6;              // so viele Lifte lang ist alles frei und langsam
  const TEMPO0 = 13;
  const TEMPO1 = 18;
  const TEMPO_MAX = 96;
  const TEMPO_WEG = 24;            // Lifte, nach denen gut sechs Zehntel des Zuwachses da sind
  // Wie lange er nach dem spätesten Tipp noch im offenen Band bleibt.
  const RESERVE0 = 0.65;
  const RESERVE1 = 0.16;
  const SCHWER_WEG = 30;
  const TURM_MIN = 104;            // so hoch ist ein offenes Band mindestens
  const ETAGE = 80;                // ein Stockwerk des Hotels
  const STOCKWERKE = 10;           // darüber das Glasdach
  const Y_UNTEN = 70;              // dazwischen bleibt der Weg
  const Y_OBEN = 600;
  const START_Y = 3 * ETAGE + 6;
  const STURZ_MS = 1250;
  // Woran es endet – in der Aufzeichnung als Zahl (ortC).
  const STURZ_ART = ["stolpern", "kopf", "leer", "besetzt", "oben", "unten"];
  const WARUM = {
    stolpern: "An der Schwelle gestolpert",
    kopf: "Den Kopf angeschlagen",
    leer: "Ins Leere getreten",
    besetzt: "In eine besetzte Kabine gestiegen",
    oben: "In den Maschinenraum gefahren",
    unten: "In den Keller gefahren",
  };
  // Was in einer besetzten Kabine steht.
  const BESETZT = ["koffer", "dame", "service", "palme", "herr", "hund"];
  // Die Stimmung wechselt mit den Liften.
  //   licht     die Farbe des Lichts (Staub, Ansage)
  //   ton       so werden Schächte, Kabinen und Wand getönt (tonA: wie stark)
  //   girlanden die Lichterketten des Balls (0 … 1), leuchter: die Kronleuchter
  const STIMMUNGEN = [
    { ab: 0, name: "Abend", licht: [255, 176, 96], ton: [255, 150, 70], tonA: 0.06, dach: [[34, 52, 108], [214, 128, 96]], girlanden: 0, leuchter: 1 },
    { ab: 15, name: "Ballnacht", licht: [255, 92, 176], ton: [255, 60, 170], tonA: 0.13, dach: [[22, 18, 64], [74, 40, 108]], girlanden: 1, leuchter: 1.35 },
    { ab: 35, name: "Mitternacht", licht: [70, 100, 220], ton: [16, 26, 90], tonA: 0.36, dach: [[6, 10, 34], [18, 30, 74]], girlanden: 0.35, leuchter: 0.45 },
    { ab: 60, name: "Morgengrauen", licht: [255, 150, 128], ton: [255, 120, 120], tonA: 0.15, dach: [[70, 96, 170], [255, 176, 140]], girlanden: 0, leuchter: 0.6 },
  ];

  const TOP_COUNT = 5;
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.liftboy", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
  const tempoBei = (k) => (k < EINSTIEG ? TEMPO0 + k : TEMPO1 + (TEMPO_MAX - TEMPO1) * (1 - Math.exp(-(k - EINSTIEG) / TEMPO_WEG)));
  const schwereBei = (k) => 1 - Math.exp(-Math.max(0, k - EINSTIEG) / SCHWER_WEG);

  function hash01(n) {
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return x - Math.floor(x);
  }

  const mix3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const rgb = (c) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
  const rgba = (c, alpha) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha})`;

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  // phase:   "bereit" (die Lifte stehen), "spiel", "zuschauen", "ende"
  // schritt: "fahrt" (er steht in seiner Kabine), "schritt" (er steigt um),
  //          "sturz"
  const state = {
    phase: "bereit",
    schritt: "fahrt",
    uhr: 0,                 // Spielzeit seit dem Start – sie allein bewegt die Ketten
    punkte: 0,
    k: 0,                   // in welchem Schacht er ist
    n: 0,                   // in welcher Kabine der Kette (0: die des Wegs)
    buendig: 0,
    knappe: 0,
    serie: 0,
    serieBest: 0,
    lifte: [],
    gang: null,             // der laufende Schritt: { t0, vonK, vonN, nachK, nachN, art }
    sturz: null,
    teile: [],
    schriften: [],
    zeit: 0,
    camX: 0,
    camY: START_Y,
    stoss: 0,
    stimmung: 0,
    stimmungK: 0,           // 0 … 1: wie weit der Übergang zur Stimmung ist
    schauOrt: null,         // beim Zuschauen: der Ort aus der Aufzeichnung
    flackern: 0,            // 1 … 0: das Licht flackert, die Stimmung wechselt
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
  let halle = null;

  const view = { s: 1, dpr: 1, cssW: 0, cssH: 0, w: 220, h: 400, frei: 0, fokus: 0.32 };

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
    halle = klang()?.kulisse("liftboy.halle") || null;
    halle?.setze(0.3);
    halle?.laut(0.45);
  }

  function klangStellen() {
    const L = state.lifte[state.k];
    if (!L || !halle) return;
    halle.setze(clamp(Math.abs(L.u) / TEMPO_MAX, 0.15, 1));
  }

  function klangAus() {
    halle?.stop();
    halle = null;
  }

  // ---------------------------------------------------------------------------
  // Die Lifte
  // ---------------------------------------------------------------------------
  /*
   * Zuerst der Weg, dann die Lifte darum. Ein Lift L ist ein Schacht mit
   * einer Kette: Der Boden der Kabine n steht zur Zeit t bei
   *
   *     L.y0 + L.u · t + n · P
   *
   * Die Kabine 0 ist die des Wegs. Er betritt sie zur Zeit L.tin auf der
   * Höhe L.yin und fährt mit ihr, bis er zur Zeit L.T auf der Höhe L.yT
   * hinübersteigt – in die Kabine 0 des nächsten Lifts, deren Kette genau so
   * gelegt wird (y0), dass ihr Boden in diesem Augenblick dort ist.
   *
   * Das Fenster dafür: ±L.e um L.T. In dieser Zeit verschieben sich die zwei
   * Böden um höchstens LUFT_Y gegeneinander (L.e = LUFT_Y / Gleiten). Und
   * genau eine Kabine kommt ihm in dieser Zeit bündig vorbei: Die nächste
   * gleitet erst eine Teilung später vorbei (L.pi = P / Gleiten).
   *
   * Offen ist der Schacht von L.lo bis L.hi (die Böden, zwischen denen eine
   * Kabine ganz im Licht ist). Vorn, in Fahrtrichtung, so weit, dass er nach
   * dem spätesten Tipp noch L.r Sekunden bleiben dürfte; hinten so weit,
   * dass er auch ankommt, wenn er im letzten Lift früh getippt hat.
   *
   * Jede andere Kabine, die ihm vom frühesten möglichen Tipp bis zu seinem
   * Hinausfahren bündig begegnet, ist besetzt (blk): Wer zu früh will,
   * muss sie vorbeiziehen lassen, und wer zu lange wartet, findet keine
   * freie mehr. So ist der Weg der einzige – und immer zu schaffen.
   */
  function neuerLift(werte) {
    return {
      k: 0, u: 0, tin: 0, yin: 0, ein: 0, y0: 0, lo: 0, hi: 0, T: Infinity, yT: 0, e: 0, pi: 0, r: 0,
      blk: new Map(), salz: 0, deko: 0, muss: 0, zange: 0, gleich: false, ...werte,
    };
  }

  function liftNeu() {
    const L = state.lifte;
    const k = L.length;
    // Je Lift immer dieselben Zahlen aus dem Zufall, gleich welcher Fall.
    const z = Array.from({ length: 10 }, () => zufall.zahl());
    if (!k) {
      L.push(neuerLift({ k: 0, u: tempoBei(0) * (0.92 + 0.16 * z[0]), tin: 0, yin: START_Y, ein: 0, y0: START_Y, salz: z[1], deko: 0 }));
      return;
    }
    const A = L[k - 1];                       // A bekommt jetzt seinen Schritt
    const x = schwereBei(k);
    const sk = tempoBei(k) * (0.86 + 0.28 * z[0]);
    // Die Richtung: meist gegenläufig. Wo es zu hoch oder zu tief wird, lenkt
    // sie den Weg zurück in die Mitte des Hotels.
    const schaetzung = A.yin + A.u * 1.1;
    let dir = -Math.sign(A.u);
    if (k > EINSTIEG && z[1] < 0.25 * Math.exp(-(k - EINSTIEG) / 50) + 0.1) dir = Math.sign(A.u);
    if (schaetzung > Y_OBEN - 80) dir = -1;
    if (schaetzung < Y_UNTEN + 80) dir = 1;
    let betrag = sk;
    let gleiten = Math.abs(A.u) + sk;
    let gleich = dir === Math.sign(A.u);
    if (gleich) {
      // Gleichläufig: Die Kabinen überholen einander langsam – das Fenster
      // ist lang, die Pause bis zur nächsten auch. Schneller als TEMPO_MAX
      // läuft keine Kette; geht beides nicht, läuft sie doch gegen.
      const d = sk * (0.55 + 0.25 * z[2]);
      const schneller = Math.abs(A.u) + d;
      const langsamer = Math.abs(A.u) - d;
      const lOk = langsamer >= Math.max(12, 0.5 * sk);
      const sOk = schneller <= TEMPO_MAX * 1.05;
      if (lOk && (z[3] < 0.5 || !sOk)) betrag = langsamer;
      else if (sOk) betrag = schneller;
      else gleich = false;
      if (gleich) gleiten = Math.abs(betrag - Math.abs(A.u));
      else dir = -dir;
    }
    const u = dir * betrag;
    const e = LUFT_Y / gleiten;
    const pi = P / gleiten;
    // Wie lange er in A wartet: wenigstens so lange, dass der Schritt herüber
    // fertig ist, auch wenn er spät kam, und das ganze Fenster danach liegt.
    // Mal muss er eine oder zwei besetzte Kabinen vorbeiziehen lassen.
    const wMin = SCHRITT + A.ein + e + 0.04;
    let muss = 0;
    if (k > EINSTIEG && z[4] < 0.1 + 0.4 * x) muss = z[5] < 0.25 + 0.35 * x ? 2 : 1;
    let frei = Math.min(0.75 * pi, 0.55 + 0.35 * (1 - x)) * z[6];
    if (!muss) {
      // Muss er nicht warten, kommt ihm vorher auch keine Kabine bündig
      // vorbei – auch nicht, wenn er im letzten Lift früh war.
      frei = Math.min(frei, Math.max(0, pi - 2 * e - 2 * A.ein - 0.1 - (k <= EINSTIEG ? SCHRITT : 0)));
    }
    if (k === 1) frei = Math.max(frei, Math.min(0.9, Math.max(0, pi - 2 * e - SCHRITT - 0.12)));
    // Länger als gut anderthalb Sekunden lässt ihn keiner warten.
    while (muss > 0 && muss * pi + frei > 1.5) muss -= 1;
    if (!muss) frei = Math.min(frei, Math.max(0, pi - 2 * e - 2 * A.ein - 0.1 - (k <= EINSTIEG ? SCHRITT : 0)));
    let w = wMin + muss * pi + frei;
    const reserve = (RESERVE0 + (RESERVE1 - RESERVE0) * x) * (0.85 + 0.3 * z[7]);
    // Bleibt der Weg so im Hotel? Sonst wartet er weniger.
    const raus = (ww) => A.yin + A.u * (ww + e + reserve);
    while ((raus(w) > Y_OBEN + 60 || raus(w) < Y_UNTEN - 50) && (muss > 0 || frei > 0.02)) {
      if (muss > 0) muss -= 1; else frei *= 0.5;
      w = wMin + muss * pi + frei;
    }
    A.T = A.tin + w;
    A.yT = A.yin + A.u * w;
    A.e = e;
    A.pi = pi;
    A.r = reserve;
    // Das offene Band von A.
    const vorn = A.yin + A.u * (w + e + reserve);
    const hinten = A.yin - A.u * A.ein - Math.sign(A.u) * (6 + 46 * z[8]);
    A.lo = Math.min(vorn, hinten);
    A.hi = Math.max(vorn, hinten);
    if (A.hi - A.lo < TURM_MIN) {
      if (A.u > 0) A.lo = A.hi - TURM_MIN; else A.hi = A.lo + TURM_MIN;
    }
    if (k === 1) {
      // Am Start steht seine Kabine im ersten Stock-Band, ganz im Licht.
      if (A.u > 0) A.lo = Math.min(A.lo, START_Y - 24); else A.hi = Math.max(A.hi, START_Y + 24);
    }

    const B = neuerLift({
      k, u, tin: A.T, yin: A.yT, ein: e, y0: A.yT - u * A.T, salz: z[9], gleich,
      deko: k <= EINSTIEG ? 0 : 0.14 + 0.24 * x,
    });
    // Besetzt: jede Kabine von B, die A's Kabine vom frühesten möglichen Tipp
    // bis zum Hinausfahren bündig begegnet – ausser der des Wegs.
    const frueh = A.tin - A.ein + SCHRITT;
    const weg = A.T + e + reserve;
    for (let j = -12; j <= 12; j += 1) {
      if (!j) continue;
      const tj = A.T + j * pi;
      if (tj + e <= frueh || tj - e >= weg) continue;
      const yA = A.y0 + A.u * tj;
      const n = Math.round((yA - B.y0 - u * tj) / P);
      if (!n) continue;
      B.blk.set(n, BESETZT[Math.floor(hash01(B.salz * 977 + n * 13.1) * BESETZT.length)]);
      if (j < 0) B.muss += 1; else B.zange += 1;
    }
    A.muss = B.muss;
    L.push(B);
  }

  // Die Lifte bis k – und einen weiter (der Schritt aus k braucht ihn).
  function planBis(k) {
    while (state.lifte.length < k + 2) liftNeu();
  }

  function liftBei(k) {
    planBis(k);
    return state.lifte[k];
  }

  const bodenBei = (L, n, t) => L.y0 + L.u * t + n * P;

  // Was in Kabine n steht: "" frei, sonst die Art.
  function inhalt(L, n) {
    if (!n) return "";
    const b = L.blk.get(n);
    if (b) return b;
    if (L.deko > 0 && hash01(L.salz * 431 + n * 7.7) < L.deko) {
      return BESETZT[Math.floor(hash01(L.salz * 211 + n * 3.3) * BESETZT.length)];
    }
    return "";
  }

  // Die Kabine von L, deren Boden zur Zeit t am nächsten bei y liegt.
  const kabineBei = (L, y, t) => Math.round((y - L.y0 - L.u * t) / P);

  // Sein Boden: der seiner Kabine, zur Spielzeit.
  const seinBoden = (t = state.uhr) => bodenBei(liftBei(state.k), state.n, t);

  function kursText(bis = 40) {
    planBis(bis);
    return state.lifte.slice(0, bis).map((L) => `${L.u.toFixed(3)}/${L.y0.toFixed(2)}/${L.lo.toFixed(1)}/${L.hi.toFixed(1)}/${L.T.toFixed(3)}/${[...L.blk.keys()].sort((a, b) => a - b).join(",")}`).join(" ");
  }

  // Wie ein Schritt zur Zeit t aus Lift k, Kabine n ausginge.
  function schrittBei(k, n, t) {
    const A = liftBei(k);
    const B = liftBei(k + 1);
    const y = bodenBei(A, n, t);
    const m = kabineBei(B, y, t);
    const f = bodenBei(B, m, t);
    const diff = f - y;
    let art = "";
    if (f > B.hi + 0.5 || f < B.lo - 0.5) art = "leer";
    else if (Math.abs(diff) > KAB_H / 2) art = "leer";
    else if (diff > LUFT_Y) art = "stolpern";
    else if (diff < -LUFT_Y) art = "kopf";
    else if (inhalt(B, m)) art = "besetzt";
    return { m, diff, art };
  }

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  function buildPlatz() {
    const platz = shell.el("div", "lb-platz");
    feld = shell.el("div", "lb-feld");
    canvas = document.createElement("canvas");
    canvas.className = "lb-canvas";
    canvas.setAttribute("aria-hidden", "true");
    feld.append(canvas);
    g = canvas.getContext("2d");

    // Der Hinweis vor dem ersten Tipp: zwei Ringe, die aufgehen – tippen.
    const tipp = shell.el("span", "lb-tipp");
    tipp.setAttribute("aria-hidden", "true");
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 64 64");
    ["lb-tipp-ring", "lb-tipp-ring is-spaet"].forEach((klasse) => {
      const kreis = document.createElementNS(ns, "circle");
      kreis.setAttribute("class", klasse);
      kreis.setAttribute("cx", "32");
      kreis.setAttribute("cy", "32");
      kreis.setAttribute("r", "14");
      kreis.setAttribute("fill", "none");
      kreis.setAttribute("stroke", "#ffffff");
      kreis.setAttribute("stroke-width", "4");
      svg.append(kreis);
    });
    const punkt = document.createElementNS(ns, "circle");
    punkt.setAttribute("cx", "32");
    punkt.setAttribute("cy", "32");
    punkt.setAttribute("r", "8");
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
    // Hochkant: gut drei Schächte nebeneinander; quer ist die Höhe das Mass.
    view.s = Math.min(cssW / (3.1 * D), cssH / (cssW > cssH ? 250 : 300));
    view.w = cssW / view.s;
    view.h = cssH / view.s;
    view.fokus = cssW > cssH ? 0.36 : 0.3;
    const pw = Math.round(cssW * dpr);
    const ph = Math.round(cssH * dpr);
    if (canvas.width !== pw) canvas.width = pw;
    if (canvas.height !== ph) canvas.height = ph;
    spritesNeu();
  }

  // Die Kamera: camX ist die Welt in der Mitte des Bildes, camY ebenso.
  const bildX = (x) => view.cssW / 2 + (x - state.camX) * view.s;
  const bildY = (y) => view.cssH / 2 - (y - state.camY) * view.s;
  // Er steht ein Drittel von links, die Höhe etwas unter der Mitte.
  const camXZiel = (x) => x + (0.5 - view.fokus) * view.w;
  const camYZiel = (y) => clamp(y + BOY_H * 0.5 + view.h * 0.06, view.h * 0.5 - 60, STOCKWERKE * ETAGE + 130 - view.h * 0.5);

  // Wo er im Bild steht – auch mitten im Schritt.
  function seinOrt() {
    const gang = state.gang;
    // Beim Zuschauen im Schritt: wo die Aufzeichnung ihn hat.
    if (state.phase === "zuschauen" && state.schritt === "schritt" && state.schauOrt) return state.schauOrt;
    if (state.schritt === "schritt" && gang) {
      const k = clamp((state.uhr - gang.t0) / SCHRITT, 0, 1);
      const A = liftBei(gang.vonK);
      const B = liftBei(gang.nachK);
      const ya = bodenBei(A, gang.vonN, state.uhr);
      const yb = bodenBei(B, gang.nachN, state.uhr);
      const reicht = gang.art ? 0.55 : 1;
      const kk = Math.min(k, reicht) / reicht;
      const hop = Math.sin(Math.PI * kk) * 5 * (gang.art ? 0.6 : 1);
      return { x: gang.vonK * D + STAND + D * glatt(kk) * reicht, y: lerp(ya, yb, glatt(kk)) + hop };
    }
    if (state.sturz) return { x: state.sturz.x, y: state.sturz.y };
    return { x: state.k * D + STAND, y: seinBoden() };
  }

  // ---------------------------------------------------------------------------
  // Vorgemalt: der Lichthof, die Schächte, die Kabinen, die Leuchter
  // ---------------------------------------------------------------------------
  /*
   * Alles, was sich nicht verformt, wird einmal je Massstab gemalt und dann
   * Punkt auf Punkt aufgelegt (an ganzen Bildpunkten, nie gestreckt). Die
   * Wand des Lichthofs steht weiter hinten: Sie ist kleiner gemalt (FERN)
   * und zieht langsamer vorbei – wie durch ein Objektiv, das auf ihn zielt.
   */
  const FERN = 0.68;               // so viel kleiner ist die Wand hinten
  const BUCHT = 150;               // eine Bucht der Galerie, hinten gemessen
  const NAH = 0.84;                // die Kronleuchter hängen dazwischen
  let sp = null;

  function leinwand(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  }

  // Die Wand und die Leuchter je Massstab; alles Nahe dazu je Stimmung,
  // getönt (toenen) – so liegt kein Licht über dem ganzen Bild, das je Bild
  // gemalt werden müsste.
  function spritesNeu() {
    const f = view.s * view.dpr;
    sp = {
      f,
      stimmung: -1,
      wand: wandMalen(f * FERN),
      leuchter: leuchterMalen(f * NAH),
    };
    dach = null;
    spritesToenen();
  }

  function toenen(c, st) {
    const x = c.getContext("2d");
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalCompositeOperation = "source-atop";
    x.fillStyle = rgba(st.ton, st.tonA);
    x.fillRect(0, 0, c.width, c.height);
    x.globalCompositeOperation = "source-over";
    return c;
  }

  function spritesToenen() {
    if (!sp || sp.stimmung === state.stimmung) return;
    const f = sp.f;
    const st = STIMMUNGEN[state.stimmung];
    sp.stimmung = state.stimmung;
    sp.kabinen = {};
    ["", ...BESETZT].forEach((art) => { sp.kabinen[art] = toenen(kabineMalen(f, art), st); });
    sp.schachtOffen = toenen(schachtMalen(f, true), st);
    sp.schachtZu = toenen(schachtMalen(f, false), st);
    sp.rad = toenen(radMalen(f), st);
    sp.kopfstueck = toenen(kopfstueckMalen(f), st);
    sp.sims = toenen(simsMalen(f), st);
    sp.sockel = toenen(sockelMalen(f), st);
    sp.gesims = toenen(gesimsMalen(f), st);
  }

  // --- Die Wand des Lichthofs: Galerien, Bögen, Türen, Palmen -----------------
  // Eine Bucht, die ganze Höhe des Hotels, vom Marmor der Halle bis unter das
  // Glasdach. Sie wiederholt sich quer; jede zweite trägt ein grosses Fenster
  // statt der Türen.
  const WAND_UNTEN = -140;
  const WAND_OBEN = STOCKWERKE * ETAGE + 260;

  function wandMalen(f) {
    const breit = BUCHT * 2;
    const c = leinwand(breit * f, (WAND_OBEN - WAND_UNTEN) * f);
    const x = c.getContext("2d");
    x.setTransform(f, 0, 0, -f, 0, WAND_OBEN * f);   // y nach oben, Einheiten

    // Der Grund: warmes Ocker, nach oben dunkler in die Nacht.
    const grund = x.createLinearGradient(0, WAND_UNTEN, 0, WAND_OBEN);
    grund.addColorStop(0, "#3a2418");
    grund.addColorStop(0.08, "#5b3a24");
    grund.addColorStop(0.5, "#4a2f22");
    grund.addColorStop(0.82, "#2b1d22");
    grund.addColorStop(1, "#141224");
    x.fillStyle = grund;
    x.fillRect(0, WAND_UNTEN, breit, WAND_OBEN - WAND_UNTEN);

    // Marmor der Halle: Schachbrett in Creme und Schiefer.
    for (let i = 0; i < breit / 20; i += 1) {
      for (let j = 0; j < 4; j += 1) {
        x.fillStyle = (i + j) % 2 ? "#cdbb9c" : "#3b3133";
        x.fillRect(i * 20, -j * 14 - 14, 20, 14);
      }
    }
    x.fillStyle = "rgba(20, 10, 6, 0.45)";
    x.fillRect(0, WAND_UNTEN, breit, -56 - WAND_UNTEN);

    for (let bucht = 0; bucht < 2; bucht += 1) {
      const x0 = bucht * BUCHT;
      const mitte = x0 + BUCHT / 2;
      for (let s = 0; s < STOCKWERKE; s += 1) {
        const y0 = s * ETAGE;
        // Der Bogen der Bucht: dunkle Nische mit warmem Licht.
        const nische = x.createLinearGradient(0, y0, 0, y0 + ETAGE);
        nische.addColorStop(0, "#2a160e");
        nische.addColorStop(0.6, "#4a2a18");
        nische.addColorStop(1, "#24140e");
        x.fillStyle = nische;
        x.beginPath();
        x.moveTo(x0 + 18, y0 + 6);
        x.lineTo(x0 + 18, y0 + ETAGE - 34);
        x.arc(mitte, y0 + ETAGE - 34, BUCHT / 2 - 18, Math.PI, 0, true);
        x.lineTo(x0 + BUCHT - 18, y0 + 6);
        x.closePath();
        x.fill();
        if ((bucht + s) % 3 === 2 && s > 0) {
          // Ein hohes Fenster in die Nacht, mit Sprossen.
          x.fillStyle = "#121a3a";
          x.beginPath();
          x.moveTo(mitte - 20, y0 + 14);
          x.lineTo(mitte - 20, y0 + 48);
          x.arc(mitte, y0 + 48, 20, Math.PI, 0, true);
          x.lineTo(mitte + 20, y0 + 14);
          x.closePath();
          x.fill();
          x.fillStyle = "rgba(255, 240, 200, 0.55)";
          for (let st = 0; st < 5; st += 1) x.fillRect(mitte - 18 + hash01(s * 9 + st + bucht * 31) * 34, y0 + 18 + hash01(s * 7 + st * 3) * 40, 0.8, 0.8);
          x.strokeStyle = "#6b4a2a";
          x.lineWidth = 1.6;
          x.beginPath();
          x.moveTo(mitte, y0 + 14);
          x.lineTo(mitte, y0 + 68);
          x.moveTo(mitte - 20, y0 + 36);
          x.lineTo(mitte + 20, y0 + 36);
          x.stroke();
        } else if (s > 0) {
          // Zwei Zimmertüren mit Nummern und Licht darüber.
          [-1, 1].forEach((seite) => {
            const tx = mitte + seite * 26;
            const licht = hash01(s * 13 + bucht * 5 + seite) > 0.3;
            x.fillStyle = "#3d1f12";
            x.fillRect(tx - 9, y0 + 8, 18, 34);
            x.strokeStyle = "#a8743a";
            x.lineWidth = 1;
            x.strokeRect(tx - 7, y0 + 10, 14, 30);
            x.strokeRect(tx - 5, y0 + 26, 10, 12);
            x.fillStyle = "#e8b860";
            x.beginPath();
            x.arc(tx + 4.5, y0 + 24, 0.9, 0, Math.PI * 2);
            x.fill();
            if (licht) {
              x.fillStyle = "rgba(255, 210, 140, 0.9)";
              x.fillRect(tx - 9, y0 + 7.4, 18, 1);
            }
            // Die Wandlampe zwischen den Türen.
            const lx = mitte;
            const ly = y0 + 34;
            const schein = x.createRadialGradient(lx, ly, 0, lx, ly, 26);
            schein.addColorStop(0, "rgba(255, 214, 150, 0.4)");
            schein.addColorStop(1, "rgba(255, 190, 120, 0)");
            x.fillStyle = schein;
            x.fillRect(lx - 26, ly - 26, 52, 52);
            x.fillStyle = "#ffe2a8";
            x.beginPath();
            x.ellipse(lx, ly, 2.2, 3, 0, 0, Math.PI * 2);
            x.fill();
          });
        }
        // Die Säulen zwischen den Buchten.
        [x0, x0 + BUCHT].forEach((sx) => {
          const saeule = x.createLinearGradient(sx - 9, 0, sx + 9, 0);
          saeule.addColorStop(0, "#5c3c22");
          saeule.addColorStop(0.45, "#c99a5c");
          saeule.addColorStop(0.6, "#e7c88e");
          saeule.addColorStop(1, "#5a3a22");
          x.fillStyle = saeule;
          x.fillRect(sx - 7, y0, 14, ETAGE);
          // Kapitell
          x.fillStyle = "#d9b070";
          x.fillRect(sx - 10, y0 + ETAGE - 16, 20, 3);
          x.fillRect(sx - 8, y0 + ETAGE - 19, 16, 3);
          x.fillStyle = "rgba(60, 30, 14, 0.5)";
          for (let r = 0; r < 4; r += 1) x.fillRect(sx - 5 + r * 3.2, y0, 0.8, ETAGE - 20);
        });
        // Die Galerie: ein Gesims mit Geländer, Messing und Stuck.
        if (s > 0) {
          x.fillStyle = "#6a4528";
          x.fillRect(x0, y0 - 6, BUCHT, 6);
          x.fillStyle = "#e0bc7a";
          x.fillRect(x0, y0 - 1.2, BUCHT, 1.2);
          x.fillStyle = "#3a2214";
          x.fillRect(x0, y0 - 9, BUCHT, 3);
          // Das Geländer: Balustraden
          x.fillStyle = "#c2945a";
          x.fillRect(x0, y0 + 15, BUCHT, 2.2);
          for (let b = 0; b < BUCHT / 7; b += 1) {
            const bx = x0 + 3.5 + b * 7;
            x.fillStyle = "#a47442";
            x.beginPath();
            x.ellipse(bx, y0 + 7.5, 1.7, 6.8, 0, 0, Math.PI * 2);
            x.fill();
          }
          // Eine Palme auf jeder dritten Galerie.
          if (hash01(s * 3.1 + bucht * 1.7) > 0.6) {
            const px = x0 + 30 + hash01(s + bucht) * (BUCHT - 60);
            x.fillStyle = "#6b3a22";
            x.fillRect(px - 4, y0 + 2, 8, 8);
            x.strokeStyle = "#1f3a24";
            x.lineWidth = 2;
            for (let w = 0; w < 7; w += 1) {
              const a = -Math.PI * 0.9 + w * (Math.PI * 0.8 / 6);
              x.beginPath();
              x.moveTo(px, y0 + 10);
              x.quadraticCurveTo(px + Math.cos(a) * 10, y0 + 30, px + Math.cos(a) * 18, y0 + 22 - Math.abs(Math.cos(a)) * 6);
              x.stroke();
            }
          }
        }
      }
      // Über dem obersten Stock: das Gesims unter dem Glasdach.
      const yd = STOCKWERKE * ETAGE;
      x.fillStyle = "#5a3a22";
      x.fillRect(x0, yd - 6, BUCHT, 14);
      x.fillStyle = "#e0bc7a";
      x.fillRect(x0, yd + 6, BUCHT, 1.5);
      for (let b = 0; b < BUCHT / 10; b += 1) {
        x.fillStyle = "#3a2414";
        x.fillRect(x0 + b * 10 + 2, yd - 6, 5, 4);
      }
    }
    // Das Glasdach selbst wird je Stimmung gemalt (dachMalen) – hier nur
    // die Lücke, durch die man es sieht.
    x.clearRect(0, STOCKWERKE * ETAGE + 8, breit, WAND_OBEN);
    // Ein Hauch Wärme über allem.
    x.fillStyle = "rgba(255, 170, 90, 0.04)";
    x.fillRect(0, WAND_UNTEN, breit, WAND_OBEN - WAND_UNTEN);
    return c;
  }

  // --- Das Glasdach mit dem Himmel ----------------------------------------
  // Klein, je Stimmung neu gemalt: ein Streifen Himmel unter Eisenrippen.
  let dach = null;
  function dachMalen(st, f) {
    const hoch = 260;
    const breit = BUCHT * 2;
    const c = leinwand(breit * f, hoch * f);
    const x = c.getContext("2d");
    x.setTransform(f, 0, 0, f, 0, 0);
    const v = x.createLinearGradient(0, 0, 0, hoch);
    v.addColorStop(0, rgb(st.dach[0]));
    v.addColorStop(1, rgb(st.dach[1]));
    x.fillStyle = v;
    x.fillRect(0, 0, breit, hoch);
    for (let i = 0; i < 60; i += 1) {
      x.fillStyle = `rgba(255, 255, 240, ${0.25 + hash01(i * 3.7) * 0.6})`;
      const r = 0.4 + hash01(i * 5.1) * 0.8;
      x.beginPath();
      x.arc(hash01(i * 1.9) * breit, hash01(i * 7.3) * hoch * 0.8, r, 0, Math.PI * 2);
      x.fill();
    }
    // Die Rippen des Glasdachs: Bögen und Sprossen.
    x.strokeStyle = "rgba(30, 20, 26, 0.9)";
    x.lineWidth = 3;
    for (let i = 0; i <= 8; i += 1) {
      x.beginPath();
      x.moveTo(i * (breit / 8), hoch);
      x.lineTo(i * (breit / 8), 0);
      x.stroke();
    }
    x.lineWidth = 1.4;
    for (let j = 1; j < 7; j += 1) {
      x.beginPath();
      x.moveTo(0, hoch - j * 36);
      x.lineTo(breit, hoch - j * 36);
      x.stroke();
    }
    x.strokeStyle = "rgba(255, 220, 160, 0.16)";
    x.lineWidth = 0.8;
    for (let i = 0; i < 8; i += 1) {
      x.beginPath();
      x.moveTo(i * (breit / 8) + 4, hoch);
      x.lineTo(i * (breit / 8) + 4, 0);
      x.stroke();
    }
    return c;
  }

  // --- Der Schacht: Schienen, Glas, Streben ----------------------------------
  // Ein Stockwerk hoch, gekachelt. Offen: dunkles Glas hinter den Kabinen.
  // Zu: Paneele aus Holz und Messing, wo die Kette verborgen läuft.
  function schachtMalen(f, offen) {
    const breit = SCHACHT_B + 8;
    const c = leinwand(breit * f, ETAGE * f);
    const x = c.getContext("2d");
    x.setTransform(f, 0, 0, -f, 0, ETAGE * f);
    const m = breit / 2;
    if (offen) {
      const glas = x.createLinearGradient(m - SCHACHT_B / 2, 0, m + SCHACHT_B / 2, 0);
      glas.addColorStop(0, "#151320");
      glas.addColorStop(0.5, "#2a2232");
      glas.addColorStop(1, "#151320");
      x.fillStyle = glas;
      x.fillRect(m - SCHACHT_B / 2, 0, SCHACHT_B, ETAGE);
      // Spiegelung im Glas
      x.fillStyle = "rgba(255, 220, 170, 0.06)";
      x.beginPath();
      x.moveTo(m - 14, 0);
      x.lineTo(m - 6, 0);
      x.lineTo(m + 8, ETAGE);
      x.lineTo(m, ETAGE);
      x.fill();
      // Die Kette hinten, links und rechts: Glieder
      x.fillStyle = "rgba(120, 96, 70, 0.55)";
      for (let i = 0; i < ETAGE / 4; i += 1) {
        x.fillRect(m - KAB_B / 2 + 2, i * 4 + 0.5, 1.6, 2.6);
        x.fillRect(m + KAB_B / 2 - 3.6, i * 4 + 0.5, 1.6, 2.6);
      }
    } else {
      const holz = x.createLinearGradient(m - SCHACHT_B / 2, 0, m + SCHACHT_B / 2, 0);
      holz.addColorStop(0, "#2a140c");
      holz.addColorStop(0.5, "#4a2616");
      holz.addColorStop(1, "#2a140c");
      x.fillStyle = holz;
      x.fillRect(m - SCHACHT_B / 2, 0, SCHACHT_B, ETAGE);
      x.strokeStyle = "rgba(210, 160, 90, 0.55)";
      x.lineWidth = 0.9;
      x.strokeRect(m - SCHACHT_B / 2 + 5, 5, SCHACHT_B - 10, ETAGE / 2 - 8);
      x.strokeRect(m - SCHACHT_B / 2 + 5, ETAGE / 2 + 3, SCHACHT_B - 10, ETAGE / 2 - 8);
      x.fillStyle = "rgba(255, 210, 140, 0.08)";
      x.fillRect(m - SCHACHT_B / 2 + 6, ETAGE / 2 + 4, SCHACHT_B - 12, 3);
      // Ein Wappen in der Mitte
      x.fillStyle = "rgba(220, 170, 90, 0.5)";
      x.beginPath();
      x.arc(m, ETAGE / 4, 3.2, 0, Math.PI * 2);
      x.fill();
    }
    // Die Schienen aus Messing, mit Nieten.
    [-1, 1].forEach((seite) => {
      const sx = m + seite * (SCHACHT_B / 2 - 1.5);
      const schiene = x.createLinearGradient(sx - 2.5, 0, sx + 2.5, 0);
      schiene.addColorStop(0, "#5c3a16");
      schiene.addColorStop(0.4, "#e8c27a");
      schiene.addColorStop(0.6, "#fff0c4");
      schiene.addColorStop(1, "#7a4e1c");
      x.fillStyle = schiene;
      x.fillRect(sx - 2.5, 0, 5, ETAGE);
      x.fillStyle = "rgba(60, 30, 10, 0.8)";
      for (let i = 0; i < 4; i += 1) {
        x.beginPath();
        x.arc(sx, 10 + i * 20, 0.7, 0, Math.PI * 2);
        x.fill();
      }
    });
    // Eine Querstrebe je Stockwerk.
    x.fillStyle = offen ? "rgba(200, 150, 80, 0.35)" : "#b88a48";
    x.fillRect(m - SCHACHT_B / 2, 0, SCHACHT_B, offen ? 0.8 : 2);
    return c;
  }

  // --- Das Rad im Maschinenraum -----------------------------------------------
  function radMalen(f) {
    const r = 15;
    const c = leinwand(2 * (r + 2) * f, 2 * (r + 2) * f);
    const x = c.getContext("2d");
    x.setTransform(f, 0, 0, f, (r + 2) * f, (r + 2) * f);
    x.fillStyle = "#2b221e";
    x.beginPath();
    for (let i = 0; i < 16; i += 1) {
      const a0 = (i / 16) * Math.PI * 2;
      const a1 = ((i + 0.5) / 16) * Math.PI * 2;
      x.lineTo(Math.cos(a0) * r, Math.sin(a0) * r);
      x.lineTo(Math.cos(a0) * (r + 1.8), Math.sin(a0) * (r + 1.8));
      x.lineTo(Math.cos(a1) * (r + 1.8), Math.sin(a1) * (r + 1.8));
      x.lineTo(Math.cos(a1) * r, Math.sin(a1) * r);
    }
    x.closePath();
    x.fill();
    x.strokeStyle = "#9c7a4c";
    x.lineWidth = 1.6;
    x.beginPath();
    x.arc(0, 0, r - 1.5, 0, Math.PI * 2);
    x.stroke();
    x.lineWidth = 1.8;
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      x.beginPath();
      x.moveTo(Math.cos(a) * 3, Math.sin(a) * 3);
      x.lineTo(Math.cos(a) * (r - 2), Math.sin(a) * (r - 2));
      x.stroke();
    }
    x.fillStyle = "#d8b070";
    x.beginPath();
    x.arc(0, 0, 3.4, 0, Math.PI * 2);
    x.fill();
    return c;
  }

  // --- Oben: der Maschinenraum, unten: der Sims über dem Keller ---------------
  const KOPF_H = 40;
  function kopfstueckMalen(f) {
    const breit = SCHACHT_B + 12;
    const c = leinwand(breit * f, (KOPF_H + 14) * f);
    const x = c.getContext("2d");
    x.setTransform(f, 0, 0, -f, 0, (KOPF_H + 14) * f);
    const m = breit / 2;
    // Das Gehäuse: dunkles Eisen, unten eine Kante aus Messing.
    const eisen = x.createLinearGradient(0, 0, 0, KOPF_H);
    eisen.addColorStop(0, "#2a1e1c");
    eisen.addColorStop(1, "#151012");
    x.fillStyle = eisen;
    x.fillRect(m - SCHACHT_B / 2 - 2, 0, SCHACHT_B + 4, KOPF_H);
    // Die Öffnung zum Rad: ein Halbrund, rot erleuchtet von innen.
    const glut = x.createRadialGradient(m, 4, 2, m, 4, 24);
    glut.addColorStop(0, "rgba(255, 90, 50, 0.55)");
    glut.addColorStop(1, "rgba(80, 10, 10, 0.1)");
    x.fillStyle = glut;
    x.beginPath();
    x.moveTo(m - 20, 4);
    x.arc(m, 4, 20, Math.PI, 0, true);
    x.closePath();
    x.fill();
    // Messingkante, Warnstreifen
    x.fillStyle = "#e0b46a";
    x.fillRect(m - SCHACHT_B / 2 - 3, 0, SCHACHT_B + 6, 2.6);
    for (let i = 0; i < 9; i += 1) {
      x.fillStyle = i % 2 ? "#1a1410" : "#e8b22c";
      x.beginPath();
      const sx = m - SCHACHT_B / 2 - 2 + i * ((SCHACHT_B + 4) / 9);
      x.moveTo(sx, 2.6);
      x.lineTo(sx + (SCHACHT_B + 4) / 9, 2.6);
      x.lineTo(sx + (SCHACHT_B + 4) / 9 + 2, 5.6);
      x.lineTo(sx + 2, 5.6);
      x.fill();
    }
    // Nieten und das Schild
    x.fillStyle = "rgba(200, 160, 100, 0.7)";
    for (let i = 0; i < 6; i += 1) {
      x.beginPath();
      x.arc(m - SCHACHT_B / 2 + 2 + i * ((SCHACHT_B - 4) / 5), KOPF_H - 3, 0.8, 0, Math.PI * 2);
      x.fill();
    }
    // Die Krone obendrauf: ein Giebel aus Messing mit einer Laterne.
    x.fillStyle = "#c89650";
    x.beginPath();
    x.moveTo(m - SCHACHT_B / 2 - 4, KOPF_H);
    x.lineTo(m, KOPF_H + 11);
    x.lineTo(m + SCHACHT_B / 2 + 4, KOPF_H);
    x.closePath();
    x.fill();
    x.fillStyle = "#4a2c16";
    x.beginPath();
    x.moveTo(m - SCHACHT_B / 2 + 3, KOPF_H + 1);
    x.lineTo(m, KOPF_H + 8);
    x.lineTo(m + SCHACHT_B / 2 - 3, KOPF_H + 1);
    x.closePath();
    x.fill();
    x.fillStyle = "#ff5a48";
    x.beginPath();
    x.arc(m, KOPF_H + 4.4, 1.8, 0, Math.PI * 2);
    x.fill();
    return c;
  }

  const SIMS_H = 14;
  function simsMalen(f) {
    const breit = SCHACHT_B + 12;
    const c = leinwand(breit * f, SIMS_H * f);
    const x = c.getContext("2d");
    x.setTransform(f, 0, 0, -f, 0, SIMS_H * f);
    const m = breit / 2;
    x.fillStyle = "#1a1210";
    x.fillRect(m - SCHACHT_B / 2 - 2, 0, SCHACHT_B + 4, SIMS_H - 3);
    // Das Gitter über dem Keller
    x.strokeStyle = "rgba(160, 120, 70, 0.6)";
    x.lineWidth = 0.9;
    for (let i = 0; i < 12; i += 1) {
      x.beginPath();
      x.moveTo(m - SCHACHT_B / 2 + i * 4.4, 1);
      x.lineTo(m - SCHACHT_B / 2 + i * 4.4 + 3, SIMS_H - 4);
      x.stroke();
    }
    x.fillStyle = "#e0b46a";
    x.fillRect(m - SCHACHT_B / 2 - 3, SIMS_H - 3, SCHACHT_B + 6, 2.4);
    for (let i = 0; i < 9; i += 1) {
      x.fillStyle = i % 2 ? "#1a1410" : "#e8b22c";
      const sx = m - SCHACHT_B / 2 - 2 + i * ((SCHACHT_B + 4) / 9);
      x.beginPath();
      x.moveTo(sx, SIMS_H - 3);
      x.lineTo(sx + (SCHACHT_B + 4) / 9, SIMS_H - 3);
      x.lineTo(sx + (SCHACHT_B + 4) / 9 - 2, SIMS_H - 6);
      x.lineTo(sx - 2, SIMS_H - 6);
      x.fill();
    }
    return c;
  }

  // Das Gesims unter dem Glasdach, vorn: Dort enden die Schächte. Eine
  // Kachel, quer wiederholt.
  const GESIMS_H = 16;
  const GESIMS_B = 72;
  function gesimsMalen(f) {
    const c = leinwand(GESIMS_B * f, GESIMS_H * f);
    const x = c.getContext("2d");
    x.setTransform(f, 0, 0, -f, 0, GESIMS_H * f);
    const v = x.createLinearGradient(0, 0, 0, GESIMS_H);
    v.addColorStop(0, "#3a2010");
    v.addColorStop(0.5, "#6a4224");
    v.addColorStop(1, "#2a160c");
    x.fillStyle = v;
    x.fillRect(0, 0, GESIMS_B, GESIMS_H);
    x.fillStyle = "#e6be78";
    x.fillRect(0, 0, GESIMS_B, 1.6);
    x.fillRect(0, GESIMS_H - 4, GESIMS_B, 1.4);
    x.fillStyle = "#2a160c";
    for (let i = 0; i < GESIMS_B / 8; i += 1) x.fillRect(i * 8 + 2, 3, 4, 4.5);
    x.fillStyle = "rgba(255, 220, 150, 0.5)";
    for (let i = 0; i < GESIMS_B / 8; i += 1) x.fillRect(i * 8 + 2, 7.5, 4, 0.8);
    return c;
  }

  // Der Sockel eines Schachts auf dem Marmor der Halle.
  function sockelMalen(f) {
    const breit = SCHACHT_B + 16;
    const hoch = 16;
    const c = leinwand(breit * f, hoch * f);
    const x = c.getContext("2d");
    x.setTransform(f, 0, 0, -f, 0, hoch * f);
    const m = breit / 2;
    const v = x.createLinearGradient(0, 0, 0, hoch);
    v.addColorStop(0, "#2a160c");
    v.addColorStop(1, "#5a3418");
    x.fillStyle = v;
    x.fillRect(m - SCHACHT_B / 2 - 6, 0, SCHACHT_B + 12, 10);
    x.fillStyle = "#e0b46a";
    x.fillRect(m - SCHACHT_B / 2 - 7, 9, SCHACHT_B + 14, 2.2);
    x.fillRect(m - SCHACHT_B / 2 - 4, 13, SCHACHT_B + 8, 1.4);
    x.fillStyle = "#3a2010";
    x.fillRect(m - SCHACHT_B / 2 - 4, 11, SCHACHT_B + 8, 2);
    return c;
  }

  // --- Ein Kronleuchter ---------------------------------------------------
  function leuchterMalen(f) {
    const breit = 70;
    const hoch = 80;
    const c = leinwand(breit * f, hoch * f);
    const x = c.getContext("2d");
    x.setTransform(f, 0, 0, f, (breit / 2) * f, 0);
    // Der Schein
    const schein = x.createRadialGradient(0, 52, 2, 0, 52, 34);
    schein.addColorStop(0, "rgba(255, 230, 170, 0.55)");
    schein.addColorStop(0.5, "rgba(255, 200, 130, 0.14)");
    schein.addColorStop(1, "rgba(255, 190, 120, 0)");
    x.fillStyle = schein;
    x.fillRect(-35, 18, 70, 62);
    // Die Kette
    x.strokeStyle = "#8a6a3a";
    x.lineWidth = 1;
    x.beginPath();
    x.moveTo(0, 0);
    x.lineTo(0, 40);
    x.stroke();
    // Arme in zwei Kränzen
    x.strokeStyle = "#d8b070";
    x.lineWidth = 1.3;
    [[46, 22], [56, 30]].forEach(([y, r]) => {
      x.beginPath();
      x.ellipse(0, y, r, 3.5, 0, 0, Math.PI * 2);
      x.stroke();
      for (let i = 0; i < 7; i += 1) {
        const a = (i / 6) * Math.PI;
        const lx = Math.cos(a) * r;
        x.fillStyle = "#fff4d0";
        x.beginPath();
        x.ellipse(lx, y - 3.5, 1.2, 2.4, 0, 0, Math.PI * 2);
        x.fill();
        x.fillStyle = "rgba(255, 240, 200, 0.85)";
        x.beginPath();
        x.moveTo(lx, y + 1);
        x.lineTo(lx - 1, y + 6);
        x.lineTo(lx, y + 8);
        x.lineTo(lx + 1, y + 6);
        x.fill();
      }
    });
    // Kristalle in der Mitte
    x.fillStyle = "rgba(255, 250, 230, 0.9)";
    for (let i = 0; i < 9; i += 1) {
      x.beginPath();
      x.moveTo(-4 + i, 58 + (i % 3) * 3);
      x.lineTo(-4.6 + i, 64 + (i % 3) * 3);
      x.lineTo(-4 + i, 68 + (i % 3) * 3);
      x.lineTo(-3.4 + i, 64 + (i % 3) * 3);
      x.fill();
    }
    x.fillStyle = "#e8c27a";
    x.beginPath();
    x.arc(0, 42, 2.4, 0, Math.PI * 2);
    x.fill();
    return c;
  }

  // --- Die Kabine ---------------------------------------------------------
  // Messing und Mahagoni, eine Lampe an der Decke, vorn offen. Die Kante des
  // Bodens glänzt: An ihr liest man, ob drüben bündig ist. Eine besetzte
  // Kabine trägt oben ein rotes Licht – und drin steht, wer sie besetzt.
  const KAB_OBEN = 8;              // über dem Dach: Lampe und Zierrat
  function kabineMalen(f, art) {
    const breit = KAB_B + 8;
    const hoch = BODEN + KAB_H + DACH + KAB_OBEN;
    const c = leinwand(breit * f, hoch * f);
    const x = c.getContext("2d");
    // y = 0 ist der Boden der Kabine (oben auf dem Boden), nach oben.
    x.setTransform(f, 0, 0, -f, (breit / 2) * f, (hoch - BODEN) * f);
    const L = -KAB_B / 2;
    const R = KAB_B / 2;
    // Rückwand: Mahagoni mit Füllungen, warm beleuchtet.
    const wand = x.createLinearGradient(0, 0, 0, KAB_H);
    wand.addColorStop(0, "#3c1a0e");
    wand.addColorStop(0.55, "#6a2e16");
    wand.addColorStop(1, "#8a4a22");
    x.fillStyle = wand;
    x.fillRect(L, 0, KAB_B, KAB_H);
    x.strokeStyle = "rgba(240, 180, 100, 0.35)";
    x.lineWidth = 0.7;
    x.strokeRect(L + 4, 6, KAB_B / 2 - 6, KAB_H - 14);
    x.strokeRect(2, 6, KAB_B / 2 - 6, KAB_H - 14);
    // Ein Spiegel mit Goldrahmen
    x.fillStyle = "rgba(180, 190, 210, 0.22)";
    x.fillRect(-6, 18, 12, 16);
    x.strokeStyle = "#d8a860";
    x.lineWidth = 0.9;
    x.strokeRect(-6, 18, 12, 16);
    // Das Licht der Lampe
    const licht = x.createRadialGradient(0, KAB_H - 2, 1, 0, KAB_H - 6, KAB_H);
    licht.addColorStop(0, "rgba(255, 236, 180, 0.55)");
    licht.addColorStop(0.5, "rgba(255, 200, 130, 0.14)");
    licht.addColorStop(1, "rgba(255, 180, 110, 0)");
    x.fillStyle = licht;
    x.fillRect(L, 0, KAB_B, KAB_H);
    // Die Scherengitter, zur Seite geschoben
    x.strokeStyle = "rgba(230, 190, 120, 0.75)";
    x.lineWidth = 0.6;
    [-1, 1].forEach((seite) => {
      const x0 = seite < 0 ? L + 0.5 : R - 5.5;
      for (let i = 0; i < 8; i += 1) {
        x.beginPath();
        x.moveTo(x0, i * (KAB_H / 8));
        x.lineTo(x0 + 5, (i + 1) * (KAB_H / 8));
        x.moveTo(x0 + 5, i * (KAB_H / 8));
        x.lineTo(x0, (i + 1) * (KAB_H / 8));
        x.stroke();
      }
    });

    if (art) inhaltMalen(x, art);

    // Der Boden: Holz, darauf die Kante aus Messing – die Linie, an der man
    // misst. Darunter ein Sockel mit Zierrat.
    x.fillStyle = "#3a1c0c";
    x.fillRect(L - 2, -BODEN, KAB_B + 4, BODEN);
    const kante = x.createLinearGradient(0, -1.6, 0, 0.4);
    kante.addColorStop(0, "#9a6a28");
    kante.addColorStop(1, "#fff2c8");
    x.fillStyle = kante;
    x.fillRect(L - 2.5, -1.6, KAB_B + 5, 2);
    x.fillStyle = "rgba(255, 220, 150, 0.6)";
    for (let i = 0; i < 6; i += 1) {
      x.beginPath();
      x.arc(L + 3 + i * ((KAB_B - 6) / 5), -BODEN + 1.2, 0.6, 0, Math.PI * 2);
      x.fill();
    }
    // Das Dach: ein Gesims, darauf eine Kuppel mit dem Licht.
    x.fillStyle = "#4a2410";
    x.fillRect(L - 2, KAB_H, KAB_B + 4, DACH);
    x.fillStyle = "#e2b468";
    x.fillRect(L - 3, KAB_H, KAB_B + 6, 1.3);
    x.fillRect(L - 2.5, KAB_H + DACH - 1.2, KAB_B + 5, 1.2);
    // Die Lampe an der Decke
    x.fillStyle = "#fff6d8";
    x.beginPath();
    x.ellipse(0, KAB_H - 1.6, 4, 1.8, 0, 0, Math.PI * 2);
    x.fill();
    // Die Kuppel mit Lämpchen: warmweiss frei, rot besetzt.
    x.fillStyle = "#c89650";
    x.beginPath();
    x.moveTo(-8, KAB_H + DACH);
    x.quadraticCurveTo(0, KAB_H + DACH + 9, 8, KAB_H + DACH);
    x.fill();
    const lampe = art ? "#ff3d3d" : "#ffe7a8";
    const hof = x.createRadialGradient(0, KAB_H + DACH + 4, 0, 0, KAB_H + DACH + 4, 9);
    hof.addColorStop(0, art ? "rgba(255, 60, 50, 0.75)" : "rgba(255, 230, 160, 0.55)");
    hof.addColorStop(1, art ? "rgba(255, 40, 30, 0)" : "rgba(255, 220, 140, 0)");
    x.fillStyle = hof;
    x.fillRect(-9, KAB_H + DACH - 5, 18, 18);
    x.fillStyle = lampe;
    x.beginPath();
    x.arc(0, KAB_H + DACH + 4, 2, 0, Math.PI * 2);
    x.fill();
    // Die Pfosten aus Messing
    [L - 1.2, R + 1.2].forEach((px) => {
      const pf = x.createLinearGradient(px - 1.6, 0, px + 1.6, 0);
      pf.addColorStop(0, "#6a4418");
      pf.addColorStop(0.5, "#ffe6a8");
      pf.addColorStop(1, "#7a4e1c");
      x.fillStyle = pf;
      x.fillRect(px - 1.6, -BODEN, 3.2, KAB_H + BODEN + DACH);
    });
    if (art) {
      // Rot schraffiert über dem Eingang: hier nicht.
      x.strokeStyle = "rgba(255, 70, 60, 0.55)";
      x.lineWidth = 1.2;
      x.beginPath();
      x.moveTo(L, KAB_H - 3);
      x.lineTo(R, KAB_H - 3);
      x.stroke();
    }
    return c;
  }

  // Was in einer besetzten Kabine steht – gross genug, dass man es sieht.
  function inhaltMalen(x, art) {
    x.save();
    x.lineCap = "round";
    x.lineJoin = "round";
    if (art === "koffer") {
      // Ein Gepäckwagen: Messinggestell, Koffer, Hutschachteln.
      x.strokeStyle = "#e8c27a";
      x.lineWidth = 1.6;
      x.beginPath();
      x.moveTo(-14, 3);
      x.lineTo(14, 3);
      x.moveTo(-13, 3);
      x.lineTo(-13, 36);
      x.moveTo(13, 3);
      x.lineTo(13, 36);
      x.moveTo(-13, 36);
      x.quadraticCurveTo(0, 42, 13, 36);
      x.stroke();
      x.fillStyle = "#2a1a10";
      [-10, 10].forEach((rx) => { x.beginPath(); x.arc(rx, 1.6, 1.8, 0, Math.PI * 2); x.fill(); });
      const koffer = [[-12, 4, 24, 9, "#7a2c1c"], [-10, 13, 17, 8, "#2c4a6a"], [-11, 21, 13, 7, "#b8874a"], [3, 21, 9, 9, "#5a6a2c"]];
      koffer.forEach(([kx, ky, kw, kh, farbe]) => {
        x.fillStyle = farbe;
        x.beginPath();
        x.roundRect(kx, ky, kw, kh, 1.4);
        x.fill();
        x.strokeStyle = "rgba(255, 220, 160, 0.6)";
        x.lineWidth = 0.6;
        x.strokeRect(kx + 1.5, ky + 1.5, kw - 3, kh - 3);
      });
      x.fillStyle = "#e9dcc0";
      x.beginPath();
      x.ellipse(-4, 30, 5, 2, 0, 0, Math.PI * 2);
      x.fill();
      x.fillRect(-9, 30, 10, 4);
      x.fillStyle = "#c04a5a";
      x.fillRect(-9, 31.4, 10, 1.2);
    } else if (art === "dame") {
      // Eine Dame im Abendkleid, Hutschachteln im Arm.
      x.fillStyle = "#3a1a4a";
      x.beginPath();
      x.moveTo(-9, 0);
      x.quadraticCurveTo(-3, 16, -3.6, 24);
      x.lineTo(3.6, 24);
      x.quadraticCurveTo(3, 16, 9, 0);
      x.closePath();
      x.fill();
      x.fillStyle = "#5a2a6a";
      x.fillRect(-3.6, 22, 7.2, 9);
      x.fillStyle = "#f0d0b0";
      x.beginPath();
      x.arc(0, 34.5, 3.4, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = "#2a1a14";
      x.beginPath();
      x.ellipse(0, 37.4, 4.4, 2.4, 0, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = "#c8384a";
      x.beginPath();
      x.ellipse(0, 39.4, 7.4, 1.6, -0.1, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = "#ffffff";
      x.fillRect(-2.6, 30.4, 5.2, 1);
      [[6, 12, 8, 6, "#e8a0b4"], [7, 18, 6, 5, "#a0c8e8"]].forEach(([hx, hy, hw, hh, farbe]) => {
        x.fillStyle = farbe;
        x.fillRect(hx, hy, hw, hh);
        x.fillStyle = "rgba(255, 255, 255, 0.5)";
        x.fillRect(hx, hy + hh - 1.4, hw, 1.4);
      });
    } else if (art === "herr") {
      // Ein Herr im Frack mit Zylinder und Spazierstock.
      x.fillStyle = "#121018";
      x.fillRect(-3.4, 0, 2.8, 15);
      x.fillRect(0.6, 0, 2.8, 15);
      x.beginPath();
      x.moveTo(-5.5, 14);
      x.lineTo(5.5, 14);
      x.lineTo(4.6, 28);
      x.lineTo(-4.6, 28);
      x.closePath();
      x.fill();
      x.beginPath();
      x.moveTo(-5, 14);
      x.lineTo(-7.5, 6);
      x.lineTo(-4, 14);
      x.fill();
      x.fillStyle = "#f4f0e6";
      x.beginPath();
      x.moveTo(-1.6, 27.6);
      x.lineTo(1.6, 27.6);
      x.lineTo(0, 19);
      x.fill();
      x.fillStyle = "#f0d0b0";
      x.beginPath();
      x.arc(0, 31.5, 3.2, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = "#121018";
      x.fillRect(-3.4, 34, 6.8, 8);
      x.fillRect(-5, 33.6, 10, 1.4);
      x.strokeStyle = "#8a5a2a";
      x.lineWidth = 1;
      x.beginPath();
      x.moveTo(7, 0);
      x.lineTo(6, 18);
      x.stroke();
    } else if (art === "service") {
      // Der Zimmerservice: ein Wagen mit Tischtuch, Glocke und Champagner.
      x.fillStyle = "#f2ece0";
      x.beginPath();
      x.moveTo(-14, 18);
      x.lineTo(14, 18);
      x.lineTo(12, 4);
      x.lineTo(-12, 4);
      x.closePath();
      x.fill();
      x.fillStyle = "rgba(160, 140, 120, 0.4)";
      for (let i = 0; i < 5; i += 1) x.fillRect(-11 + i * 5.4, 4, 1, 14);
      x.fillStyle = "#2a1a10";
      [-10, 10].forEach((rx) => { x.beginPath(); x.arc(rx, 2, 1.8, 0, Math.PI * 2); x.fill(); });
      x.fillStyle = "#dfe4ea";
      x.beginPath();
      x.arc(-3, 18, 7, Math.PI, 0, true);
      x.fill();
      x.fillStyle = "#ffffff";
      x.beginPath();
      x.arc(-3, 25.6, 1.3, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = "#2a5a3a";
      x.fillRect(7, 18, 3, 11);
      x.fillRect(7.8, 29, 1.4, 3);
      x.fillStyle = "#c0c8d0";
      x.fillRect(5.6, 18, 6, 5);
    } else if (art === "palme") {
      // Eine Palme im Kübel, auf dem Weg in den Ballsaal.
      x.fillStyle = "#8a3a1c";
      x.beginPath();
      x.moveTo(-7, 0);
      x.lineTo(7, 0);
      x.lineTo(9, 11);
      x.lineTo(-9, 11);
      x.closePath();
      x.fill();
      x.fillStyle = "#e0b060";
      x.fillRect(-9, 9.5, 18, 1.4);
      x.strokeStyle = "#5a3a1c";
      x.lineWidth = 2;
      x.beginPath();
      x.moveTo(0, 11);
      x.lineTo(0.5, 30);
      x.stroke();
      x.strokeStyle = "#3a7a3a";
      x.lineWidth = 2.2;
      for (let w = 0; w < 7; w += 1) {
        const a = -Math.PI + w * (Math.PI / 6);
        x.beginPath();
        x.moveTo(0.5, 30);
        x.quadraticCurveTo(Math.cos(a) * 10, 36 + Math.sin(-a) * 4, Math.cos(a) * 16, 28 - Math.abs(Math.cos(a)) * 8);
        x.stroke();
      }
    } else if (art === "hund") {
      // Ein grosser Bernhardiner mit Schleife.
      x.fillStyle = "#f0e6d8";
      x.beginPath();
      x.ellipse(-2, 10, 10, 7, 0, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = "#b0602a";
      x.beginPath();
      x.ellipse(-4, 12, 6, 4.4, 0.2, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = "#f0e6d8";
      x.fillRect(4, 0, 3, 8);
      x.fillRect(-10, 0, 3, 8);
      x.beginPath();
      x.ellipse(7, 20, 5.6, 5, 0, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = "#b0602a";
      x.beginPath();
      x.ellipse(5, 23, 3.4, 2.6, 0.4, 0, Math.PI * 2);
      x.fill();
      x.beginPath();
      x.ellipse(3, 19, 2, 4, 0.3, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = "#1a1210";
      x.beginPath();
      x.arc(11.4, 19.4, 1.1, 0, Math.PI * 2);
      x.fill();
      x.beginPath();
      x.arc(8.6, 22, 0.7, 0, Math.PI * 2);
      x.fill();
      x.fillStyle = "#d02a3a";
      x.beginPath();
      x.moveTo(4, 15);
      x.lineTo(8, 17.5);
      x.lineTo(4, 18);
      x.lineTo(0, 17.5);
      x.fill();
    }
    x.restore();
  }

  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  function stimmungBei(punkte) {
    let i = 0;
    STIMMUNGEN.forEach((s, j) => { if (punkte >= s.ab) i = j; });
    return i;
  }

  // Das Licht der Stimmung, weich überblendet.
  function lichtJetzt() {
    const a = STIMMUNGEN[Math.max(0, state.stimmung - 1)];
    const b = STIMMUNGEN[state.stimmung];
    const k = state.stimmung ? glatt(state.stimmungK) : 1;
    return {
      licht: mix3(a.licht, b.licht, k),
      girlanden: lerp(a.girlanden, b.girlanden, k),
      leuchter: lerp(a.leuchter, b.leuchter, k),
    };
  }

  // Die Wand hinten. Über dem Gesims ganz (dort sieht man das Glasdach),
  // darunter nur in den Lücken zwischen den Schächten – den Rest verdecken
  // die Schächte, und gemalt wird nichts, was nicht zu sehen ist.
  function zeichneWand() {
    const f = sp.f * FERN;
    const W = canvas.width;
    const H = canvas.height;
    const kachel = sp.wand;
    const mx = W / 2;
    const my = H / 2;
    const links = mx - state.camX * f;
    const ox = ((Math.round(links) % kachel.width) + kachel.width) % kachel.width - kachel.width;
    const oben = Math.round(my - (WAND_OBEN - state.camY) * f);
    const gesims = py(STOCKWERKE * ETAGE + 8);
    const halle = py(0);
    const st = STIMMUNGEN[sp.stimmung] || STIMMUNGEN[0];
    // Ein Rechteck der Wand (in Bildpunkten), mit dem Ton der Stimmung.
    const stueck = (x0, x1, y0, y1) => {
      if (x1 <= x0 || y1 <= y0) return;
      const ty0 = Math.max(y0, oben);
      const ty1 = Math.min(y1, oben + kachel.height);
      if (ty1 > ty0) {
        for (let tx = ox; tx < x1; tx += kachel.width) {
          const a = Math.max(x0, tx);
          const b = Math.min(x1, tx + kachel.width);
          if (b > a) g.drawImage(kachel, a - tx, ty0 - oben, b - a, ty1 - ty0, a, ty0, b - a, ty1 - ty0);
        }
      }
      if (ty1 < y1) {
        g.fillStyle = "#140c08";
        g.fillRect(x0, Math.max(y0, ty1), x1 - x0, y1 - Math.max(y0, ty1));
      }
      g.fillStyle = rgba(st.ton, st.tonA);
      g.fillRect(x0, y0, x1 - x0, y1 - y0);
    };
    // Über dem Gesims: der Himmel unter dem Glasdach, davor die Wand.
    if (gesims > 0) {
      const yd = Math.round(my - (STOCKWERKE * ETAGE + 8 - state.camY) * f);
      if (!dach) dach = dachMalen(st, f);
      const dachOben = yd - dach.height;
      const bis = Math.min(H, gesims);
      if (dachOben > 0) {
        g.fillStyle = rgb(st.dach[0]);
        g.fillRect(0, 0, W, Math.min(dachOben, bis));
      }
      if (yd > 0 && dachOben < bis) {
        const dox = ((Math.round(links) % dach.width) + dach.width) % dach.width - dach.width;
        const sy0 = Math.max(0, -dachOben);
        const sy1 = Math.min(dach.height, bis - dachOben);
        if (sy1 > sy0) for (let x = dox; x < W; x += dach.width) g.drawImage(dach, 0, sy0, dach.width, sy1 - sy0, x, dachOben + sy0, dach.width, sy1 - sy0);
      }
      stueck(0, W, Math.max(0, Math.min(yd, bis)), bis);
    }
    // Zwischen den Schächten.
    const y0 = Math.max(0, gesims);
    const y1 = Math.min(H, halle);
    if (y1 > y0) {
      const rand = SCHACHT_B / 2 - 0.5;
      const k0 = Math.floor((state.camX - view.w / 2) / D) - 1;
      const k1 = Math.ceil((state.camX + view.w / 2) / D) + 1;
      let x = 0;
      for (let k = Math.max(0, k0); k <= k1 + 1 && x < W; k += 1) {
        const a = clamp(px(k * D - rand), 0, W);
        if (a > x) stueck(x, a, y0, y1);
        x = Math.max(x, clamp(px(k * D + rand), 0, W));
      }
      if (x < W) stueck(x, W, y0, y1);
    }
  }

  // Kronleuchter, die zwischen der Wand und den Schächten hängen.
  function zeichneLeuchter(licht) {
    const f = sp.f * NAH;
    const W = canvas.width;
    const H = canvas.height;
    const bild = sp.leuchter;
    const abstand = 230;
    const mx = W / 2;
    const my = H / 2;
    const x0 = Math.floor((state.camX - (W / 2) / f) / abstand) - 1;
    const x1 = Math.ceil((state.camX + (W / 2) / f) / abstand) + 1;
    g.globalAlpha = clamp(0.55 + 0.45 * licht.leuchter, 0, 1);
    for (let i = x0; i <= x1; i += 1) {
      const wx = i * abstand + 60;
      const hoch = STOCKWERKE * ETAGE - 40 - hash01(i * 3.3) * 220;
      const sx = Math.round(mx + (wx - state.camX) * f - bild.width / 2);
      const sy = Math.round(my - (hoch - state.camY) * f);
      if (sx > W || sx + bild.width < 0 || sy > H || sy + bild.height < 0) continue;
      // Die lange Kette vom Glasdach
      g.fillStyle = "rgba(90, 66, 40, 0.8)";
      g.fillRect(Math.round(sx + bild.width / 2 - f * 0.4), 0, Math.max(1, Math.round(f * 0.8)), Math.max(0, sy));
      g.drawImage(bild, sx, sy);
    }
    g.globalAlpha = 1;
  }

  const px = (x) => Math.round((view.cssW / 2 + (x - state.camX) * view.s) * view.dpr);
  const py = (y) => Math.round((view.cssH / 2 - (y - state.camY) * view.s) * view.dpr);

  // Ein Schacht: das offene Band mit seinen Kabinen, darüber der
  // Maschinenraum, darunter der Sims über dem Keller, ausserhalb Paneele.
  function zeichneSchacht(L, t) {
    const f = sp.f;
    const cx = L.k * D;
    const H = canvas.height;
    const kachelB = sp.schachtOffen.width;
    const sx = px(cx) - Math.round(kachelB / 2);
    const kanteOben = L.hi + KAB_H + DACH;     // hier beginnt der Maschinenraum
    const kanteUnten = L.lo - BODEN;           // hier endet der Schacht nach unten
    const yo = py(kanteOben);
    const yu = py(kanteUnten);
    const kachelH = sp.schachtOffen.height;
    // Die Kacheln stehen an festen Stockwerken der Welt.
    const ersteEtage = Math.floor((state.camY + view.h / 2) / ETAGE) + 1;
    const letzte = Math.floor((state.camY - view.h / 2) / ETAGE) - 1;
    for (let e = ersteEtage; e >= letzte; e -= 1) {
      const top = py((e + 1) * ETAGE);
      const unten = top + kachelH;
      // offen zwischen yo und yu
      const offenVon = clamp(yo, top, unten);
      const offenBis = clamp(yu, top, unten);
      if (offenBis > offenVon) g.drawImage(sp.schachtOffen, 0, offenVon - top, kachelB, offenBis - offenVon, sx, offenVon, kachelB, offenBis - offenVon);
    }
    // Die Kabinen im offenen Band.
    const yMin = kanteUnten - KAB_H - DACH - KAB_OBEN;
    const yMax = kanteOben + BODEN;
    const n0 = Math.ceil((yMin - L.y0 - L.u * t) / P);
    const n1 = Math.floor((yMax - L.y0 - L.u * t) / P);
    for (let n = n0; n <= n1; n += 1) {
      const y = bodenBei(L, n, t);
      const bild = sp.kabinen[inhalt(L, n)];
      const bx = px(cx) - Math.round(bild.width / 2);
      const by = py(y) - Math.round((KAB_H + DACH + KAB_OBEN) * f);
      // Nur was im offenen Band ist – oben und unten abgeschnitten.
      const von = Math.max(0, yo - by);
      const bis = Math.min(bild.height, yu - by);
      if (bis > von) g.drawImage(bild, 0, von, bild.width, bis - von, bx, by + von, bild.width, bis - von);
    }
    // Paneele über dem Maschinenraum und unter dem Keller – bis hinunter
    // auf den Marmor der Halle.
    const halle = py(0);
    const deckel = Math.max(-1, py(STOCKWERKE * ETAGE + 8));
    for (let e = ersteEtage; e >= Math.max(0, letzte); e -= 1) {
      const top = py((e + 1) * ETAGE);
      const unten = top + kachelH;
      const a1 = clamp(top, deckel, yo);
      const a2 = clamp(unten, deckel, yo);
      if (a2 > a1) g.drawImage(sp.schachtZu, 0, a1 - top, kachelB, a2 - a1, sx, a1, kachelB, a2 - a1);
      const b1 = clamp(top, yu, halle);
      const b2 = clamp(unten, yu, halle);
      if (b2 > b1) g.drawImage(sp.schachtZu, 0, b1 - top, kachelB, b2 - b1, sx, b1, kachelB, b2 - b1);
    }
    // Der Sockel auf dem Marmor.
    if (halle < H + 4) {
      const sockel = sp.sockel;
      g.drawImage(sockel, px(cx) - Math.round(sockel.width / 2), halle - sockel.height + Math.round(2 * f));
    }
    // Der Maschinenraum mit seinem Rad – es dreht mit der Kette.
    const kopf = sp.kopfstueck;
    const kx = px(cx) - Math.round(kopf.width / 2);
    const ky = yo - kopf.height;
    if (ky < H && ky + kopf.height > 0) {
      const rad = sp.rad;
      const rx = px(cx);
      const ry = yo - Math.round(5 * f);
      g.save();
      g.beginPath();
      g.rect(kx, ky, kopf.width, kopf.height);
      g.clip();
      g.drawImage(kopf, kx, ky);
      g.translate(rx, ry);
      g.rotate(-(L.y0 + L.u * t) / 15);
      g.drawImage(rad, -rad.width / 2, -rad.height / 2);
      g.restore();
    }
    const sims = sp.sims;
    const sy = yu;
    if (sy < H && sy + sims.height > 0) g.drawImage(sims, px(cx) - Math.round(sims.width / 2), sy);
  }

  // Das Gesims unter dem Glasdach, über die ganze Breite.
  function zeichneGesims() {
    const y = py(STOCKWERKE * ETAGE + 8);
    const bild = sp.gesims;
    if (y <= 0 || y - bild.height >= canvas.height) return;
    const links = canvas.width / 2 - state.camX * sp.f;
    const ox = ((Math.round(links) % bild.width) + bild.width) % bild.width - bild.width;
    for (let x = ox; x < canvas.width; x += bild.width) g.drawImage(bild, x, y - bild.height + Math.round(4 * sp.f));
  }

  // Der Marmor der Halle vorn: ein Schachbrett, das glänzt.
  function zeichneHalle() {
    const y0 = py(0);
    const H = canvas.height;
    if (y0 >= H) return;
    const W = canvas.width;
    const f = sp.f;
    g.fillStyle = "#2a1e1a";
    g.fillRect(0, y0, W, H - y0);
    const feld = 24 * f;
    const versatz = ((-(state.camX * f) % (2 * feld)) + 2 * feld) % (2 * feld);
    g.fillStyle = "#cbb89a";
    for (let r = 0; r * feld * 0.5 < H - y0; r += 1) {
      const h = feld * 0.5;
      for (let i = -2; i * feld < W + feld; i += 1) {
        if ((i + r) % 2) continue;
        g.fillRect(Math.round(i * feld - versatz + (r % 2 ? 0 : 0)), Math.round(y0 + r * h), Math.ceil(feld), Math.ceil(h));
      }
    }
    const glanz = g.createLinearGradient(0, y0, 0, H);
    glanz.addColorStop(0, "rgba(255, 200, 140, 0.35)");
    glanz.addColorStop(1, "rgba(10, 6, 4, 0.7)");
    g.fillStyle = glanz;
    g.fillRect(0, y0, W, H - y0);
  }

  // Die Stufe aus Messing vor seiner Kabine: eine Kante, an der man sieht,
  // wie der Boden drüben steht.
  function zeichneTritt() {
    if (state.schritt !== "fahrt" || state.phase === "ende") return;
    const y = seinBoden();
    const x0 = state.k * D + KAB_B / 2 + 1;
    const sx = bildX(x0);
    const sy = bildY(y);
    const breit = (D - KAB_B) * 0.55 * view.s;
    const v = g.createLinearGradient(sx, 0, sx + breit, 0);
    v.addColorStop(0, "rgba(255, 232, 160, 1)");
    v.addColorStop(0.6, "rgba(255, 226, 150, 0.55)");
    v.addColorStop(1, "rgba(255, 226, 150, 0)");
    g.fillStyle = v;
    g.fillRect(sx, sy - 1.1 * view.s, breit, 2.2 * view.s);
  }

  // --- Der Liftboy --------------------------------------------------------
  /*
   * Rote Uniform mit zwei Reihen goldener Knöpfe, ein rundes Käppi mit
   * Kinnriemen, weisse Handschuhe. Er schaut nach rechts, dorthin, wo er
   * hinübersteigt. Null ist zwischen seinen Füssen, y nach oben.
   *
   *   pose   "steh", "schritt" (k: 0 … 1), "sturz" (dreh)
   */
  function zeichneBoy(sx, sy, s, pose, wahl = {}) {
    const { geist = null, alpha = 1, k = 0, dreh = 0, wippen = 0, ohneKappe = false } = wahl;
    const rot = geist || "#c8182a";
    const rotDunkel = geist || "#7a0c18";
    const gold = geist || "#ffd27a";
    const haut = geist || "#f2cda8";
    const hose = geist || "#1a1424";
    const weiss = geist || "#fbf6ea";
    g.save();
    g.globalAlpha = alpha;
    g.translate(sx, sy);
    g.scale(s, -s);
    if (pose === "sturz") {
      g.translate(0, BOY_H * 0.45);
      g.rotate(-dreh);
      g.translate(0, -BOY_H * 0.45);
    }
    g.translate(0, wippen);
    g.lineCap = "round";
    g.lineJoin = "round";
    const glied = (x0, y0, x1, y1, x2, y2, dick, farbe) => {
      g.strokeStyle = farbe;
      g.lineWidth = dick;
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(x1, y1);
      g.lineTo(x2, y2);
      g.stroke();
    };
    // Beine: im Schritt das vordere voraus, das hintere nach.
    const sch = pose === "schritt" ? Math.sin(k * Math.PI) : 0;
    const vor = pose === "sturz" ? 0.7 : sch;
    glied(-1.6, 15.5, -1.8 - vor * 3, 8, -2.2 - vor * 6, 1.4 + vor * 1.5, 3.6, hose);
    glied(1.6, 15.5, 2.6 + vor * 3.5, 8.4 + vor * 1.6, 2.4 + vor * 7, 1.4 + vor * 3, 3.6, hose);
    if (!geist) {
      // Die goldene Biese an der Hose
      g.strokeStyle = "rgba(255, 210, 120, 0.75)";
      g.lineWidth = 0.5;
      g.beginPath();
      g.moveTo(2.6, 15);
      g.lineTo(3.3 + vor * 3.5, 8.6 + vor * 1.6);
      g.stroke();
    }
    // Schuhe
    g.fillStyle = geist || "#0a0608";
    [[-2.2 - vor * 6, 1.4 + vor * 1.5], [2.4 + vor * 7, 1.4 + vor * 3]].forEach(([fx, fy]) => {
      g.beginPath();
      g.ellipse(fx + 1.2, fy - 0.4, 2.8, 1.3, 0, 0, Math.PI * 2);
      g.fill();
    });
    // Der Rücken-Arm
    const schwing = pose === "schritt" ? sch : pose === "sturz" ? 1 : 0;
    glied(-2.6, 27, -4.4 - schwing * 2, 21, -3.4 - schwing * 3.6, 16, 3, rotDunkel);
    g.fillStyle = weiss;
    g.beginPath();
    g.arc(-3.4 - schwing * 3.6, 15.6, 1.5, 0, Math.PI * 2);
    g.fill();
    // Der Rumpf: die kurze rote Jacke, unten gerade, mit Schösschen.
    g.fillStyle = rot;
    g.beginPath();
    g.moveTo(-4.6, 15);
    g.lineTo(4.8, 15);
    g.lineTo(5, 18);
    g.quadraticCurveTo(5.6, 26, 4.2, 28.6);
    g.lineTo(-4.2, 28.6);
    g.quadraticCurveTo(-5.6, 26, -5, 18);
    g.closePath();
    g.fill();
    if (!geist) {
      g.fillStyle = "rgba(255, 255, 255, 0.12)";
      g.fillRect(1, 16, 2.6, 12);
      g.fillStyle = gold;
      for (let i = 0; i < 4; i += 1) {
        g.beginPath();
        g.arc(0.2, 17 + i * 3, 0.65, 0, Math.PI * 2);
        g.arc(3, 17 + i * 3, 0.65, 0, Math.PI * 2);
        g.fill();
      }
      // Epauletten
      g.fillRect(-4.6, 27.8, 2.6, 1.2);
      g.fillRect(2.2, 27.8, 2.6, 1.2);
      g.fillStyle = rotDunkel;
      g.fillRect(-4.6, 15, 9.4, 1.6);
    }
    // Kragen und Kopf
    g.fillStyle = rotDunkel;
    g.fillRect(-2, 28.4, 4, 1.8);
    g.fillStyle = haut;
    g.beginPath();
    g.ellipse(0.4, 32.6, 3.5, 3.9, 0, 0, Math.PI * 2);
    g.fill();
    if (!geist) {
      g.fillStyle = "#3a2418";
      g.beginPath();
      g.ellipse(-0.8, 33.6, 3, 2.6, 0.2, Math.PI * 0.5, Math.PI * 1.4);
      g.fill();
      g.fillStyle = "#1a1010";
      g.beginPath();
      g.arc(2.6, 33, 0.5, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = "rgba(120, 50, 40, 0.8)";
      g.lineWidth = 0.4;
      g.beginPath();
      g.moveTo(2.2, 31);
      g.lineTo(3.4, 31.2);
      g.stroke();
    }
    // Das Käppi: rund, rot, ein goldenes Band, schräg auf dem Kopf.
    if (!ohneKappe) kappe(0.6, 36.2, 0.16, rot, gold, geist);
    // Der vordere Arm: im Schritt nach vorn, sonst an der Seite.
    const greift = pose === "schritt" ? sch : pose === "sturz" ? -0.6 : 0;
    glied(2.4, 27, 4.4 + greift * 3, 21.4 + greift * 2, 5.2 + greift * 4, 17 + greift * 4, 3, rot);
    g.fillStyle = weiss;
    g.beginPath();
    g.arc(5.2 + greift * 4, 16.6 + greift * 4, 1.5, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  function kappe(x, y, w, rot, gold, geist) {
    g.save();
    g.translate(x, y);
    g.rotate(w);
    g.fillStyle = rot;
    g.beginPath();
    g.roundRect(-3.6, 0, 7.2, 2.8, 0.8);
    g.fill();
    g.beginPath();
    g.ellipse(0, 2.8, 3.6, 0.9, 0, 0, Math.PI * 2);
    g.fill();
    if (!geist) {
      g.fillStyle = gold;
      g.fillRect(-3.6, 0.5, 7.2, 0.9);
      g.fillStyle = "#ffe9b0";
      g.beginPath();
      g.arc(0, 3.4, 0.6, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  function zeichneFigur() {
    const ort = seinOrt();
    const sx = bildX(ort.x);
    const sy = bildY(ort.y);
    if (state.sturz) {
      const f = state.sturz;
      if (!f.fallen) {
        // Die Kabine fährt ihn ins Dunkel: Er verschwindet hinter dem
        // Maschinenraum oder im Keller.
        const L = liftBei(state.k);
        const oben = bildY(L.hi + KAB_H + DACH);
        const unten = bildY(L.lo - BODEN);
        g.save();
        g.beginPath();
        g.rect(0, oben, view.cssW, unten - oben);
        g.clip();
        zeichneBoy(sx, sy, view.s, "steh", {});
        g.restore();
        return;
      }
      zeichneBoy(sx, sy, view.s, "sturz", { dreh: f.dreh, ohneKappe: true });
      if (f.hutY > -1e3) {
        g.save();
        g.translate(bildX(f.hutX), bildY(f.hutY));
        g.scale(view.s, -view.s);
        g.translate(-0.6, -36.2);
        kappe(0.6, 36.2, f.hutDreh, "#c8182a", "#ffd27a", null);
        g.restore();
      }
      return;
    }
    const gang = state.gang;
    if (state.schritt === "schritt" && gang) {
      zeichneBoy(sx, sy, view.s, "schritt", { k: clamp((state.uhr - gang.t0) / SCHRITT, 0, 1) });
      return;
    }
    const wippen = state.phase === "bereit" ? Math.sin(state.zeit * 2.2) * 0.25 : 0;
    zeichneBoy(sx, sy, view.s, "steh", { wippen });
  }

  // Die Gegner als Geist (geist.js): ein Liftboy aus Licht.
  function zeichneGeister() {
    if (!gegner || state.phase === "bereit") return;
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    if (!orte.length) return;
    const namen = [];
    orte.forEach((o) => {
      if (o.ziel) return;
      const x = o.a / 10;
      const y = o.b / 10;
      const sx = bildX(x);
      const sy = bildY(y);
      if (sy < -60 || sy > view.cssH + 60 || sx < -60 || sx > view.cssW + 60) return;
      const schritt = (Math.round(o.c) & 1) === 1;
      zeichneBoy(sx, sy, view.s, schritt ? "schritt" : "steh", { geist: o.farbe, alpha: 0.6 * o.blass, k: 0.5 });
      const lifte = Math.round(x / D) - state.k;
      namen.push({ ...o, sx, sy: sy - (BOY_H + 6) * view.s, weit: `${lifte > 0 ? "+" : ""}${lifte}` });
    });
    window.LernappGeist.namen(g, namen, { breit: view.cssW, hoch: view.cssH });
  }

  // ---------------------------------------------------------------------------
  // Zeichnen: Licht, Funken, Schrift
  // ---------------------------------------------------------------------------
  function zeichneTeile() {
    if (!state.teile.length) return;
    state.teile.forEach((t) => {
      const k = clamp(t.leben / t.max, 0, 1);
      g.globalAlpha = k;
      g.fillStyle = t.farbe;
      g.beginPath();
      g.arc(bildX(t.x), bildY(t.y), Math.max(0.6, t.r * view.s * (0.5 + 0.5 * k)), 0, Math.PI * 2);
      g.fill();
    });
    g.globalAlpha = 1;
  }

  // Staub im Licht der Kronleuchter – nur Zierde.
  const STAUB = Array.from({ length: 46 }, (_, i) => ({
    x: hash01(i * 2.9 + 4), y: hash01(i * 6.1 + 7), r: 0.4 + hash01(i * 8.3) * 0.8, v: 0.008 + hash01(i * 4.7) * 0.02, w: hash01(i * 1.3) * 6,
  }));

  function zeichneStaub(licht) {
    if (ruhig()) return;
    const W = view.cssW;
    const H = view.cssH;
    g.fillStyle = rgba(mix3(licht.licht, [255, 240, 210], 0.6), 0.55);
    g.beginPath();
    STAUB.forEach((f) => {
      const y = ((f.y - state.zeit * f.v + (state.camY * view.s * 0.2) / H) % 1 + 1) % 1;
      const x = ((f.x + Math.sin(state.zeit * 0.4 + f.w) * 0.015 - (state.camX * view.s * 0.15) / W) % 1 + 1) % 1;
      const r = f.r * Math.max(1, view.s * 0.5);
      g.moveTo(x * W + r, y * H);
      g.arc(x * W, y * H, r, 0, Math.PI * 2);
    });
    g.fill();
    // Zum Ball: Konfetti, das langsam durch den Lichthof rieselt.
    if (licht.girlanden < 0.05) return;
    const n = Math.round(KONFETTI.length * Math.min(1, licht.girlanden));
    for (let i = 0; i < n; i += 1) {
      const f = KONFETTI[i];
      const y = ((f.y + state.zeit * f.v + (state.camY * view.s * 0.35) / H) % 1 + 1) % 1;
      const x = ((f.x + Math.sin(state.zeit * 0.9 + f.w) * 0.03 - (state.camX * view.s * 0.25) / W) % 1 + 1) % 1;
      const dreh = state.zeit * f.d + f.w;
      const b = Math.max(1.6, view.s * 1.5);
      g.globalAlpha = 0.85 * Math.min(1, licht.girlanden);
      g.fillStyle = BIRNEN[i % BIRNEN.length];
      g.fillRect(x * W - b * 0.5, y * H - b * Math.abs(Math.cos(dreh)) * 0.5, b, Math.max(0.6, b * Math.abs(Math.cos(dreh))));
    }
    g.globalAlpha = 1;
  }

  const KONFETTI = Array.from({ length: 34 }, (_, i) => ({
    x: hash01(i * 3.7 + 1), y: hash01(i * 5.3 + 2), v: 0.03 + hash01(i * 2.1) * 0.04, w: hash01(i * 9.1) * 6, d: 2 + hash01(i * 1.7) * 4,
  }));

  // Wechselt die Stimmung, flackert das Licht im Hotel kurz – dann sind
  // Schächte und Kabinen neu getönt.
  function zeichneFlackern() {
    if (state.flackern <= 0) return;
    const k = state.flackern;
    const an = Math.sin(k * 26) > 0.2 ? 0.25 : 0.55;
    g.fillStyle = `rgba(6, 4, 12, ${an * k})`;
    g.fillRect(0, 0, view.cssW, view.cssH);
  }

  // Die Lichterketten des Balls: zwischen Wand und Schächten durchhängend,
  // bunte Lämpchen, die leise flackern.
  const GIRLANDE = 230;
  const BIRNEN = ["#ff5a8a", "#ffd25a", "#6ad8ff", "#9aff8a", "#ff9a4a", "#d28aff"];
  function zeichneGirlanden(licht) {
    if (licht.girlanden < 0.02) return;
    const f = view.s * NAH;
    const mx = view.cssW / 2;
    const my = view.cssH / 2;
    const i0 = Math.floor((state.camX - mx / f) / GIRLANDE) - 1;
    const i1 = Math.ceil((state.camX + mx / f) / GIRLANDE) + 1;
    g.lineWidth = Math.max(0.6, 0.5 * f);
    for (let i = i0; i <= i1; i += 1) {
      const ya = 2 * ETAGE + hash01(i * 5.1) * 6 * ETAGE;
      const yb = 2 * ETAGE + hash01((i + 1) * 5.1) * 6 * ETAGE;
      const xa = i * GIRLANDE;
      const xb = xa + GIRLANDE;
      const durch = 46 + hash01(i * 2.3) * 40;
      const pa = { x: mx + (xa - state.camX) * f, y: my - (ya - state.camY) * f };
      const pb = { x: mx + (xb - state.camX) * f, y: my - (yb - state.camY) * f };
      const unten = Math.max(pa.y, pb.y) + durch * f;
      if (Math.min(pa.y, pb.y) > view.cssH + 20 || unten < -20) continue;
      const cx = (pa.x + pb.x) / 2;
      g.strokeStyle = `rgba(40, 24, 20, ${0.8 * licht.girlanden})`;
      g.beginPath();
      g.moveTo(pa.x, pa.y);
      g.quadraticCurveTo(cx, unten * 2 - (pa.y + pb.y) / 2, pb.x, pb.y);
      g.stroke();
      for (let j = 1; j < 18; j += 1) {
        const u = j / 18;
        const x = (1 - u) * (1 - u) * pa.x + 2 * (1 - u) * u * cx + u * u * pb.x;
        const y = (1 - u) * (1 - u) * pa.y + 2 * (1 - u) * u * (unten * 2 - (pa.y + pb.y) / 2) + u * u * pb.y;
        const flacker = 0.75 + 0.25 * Math.sin(state.zeit * (2 + (j % 3)) + j * 1.7 + i);
        g.globalAlpha = licht.girlanden * flacker * 0.35;
        g.fillStyle = BIRNEN[(j + i * 3) % BIRNEN.length];
        g.beginPath();
        g.arc(x, y + 1.6 * f, 4.4 * f, 0, Math.PI * 2);
        g.fill();
        g.globalAlpha = licht.girlanden * flacker;
        g.beginPath();
        g.arc(x, y + 1.6 * f, 1.6 * f, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.globalAlpha = 1;
  }

  function zeichneSchriften() {
    if (!state.schriften.length) return;
    const ort = seinOrt();
    g.textAlign = "center";
    g.textBaseline = "middle";
    state.schriften.forEach((t) => {
      const k = clamp(t.leben / t.max, 0, 1);
      const gross = Math.round(clamp(t.gross * view.s * 0.42, 12, 30));
      g.font = `900 ${gross}px system-ui, sans-serif`;
      const halb = g.measureText(t.text).width / 2 + 8;
      let x;
      let y;
      if (t.oben) {
        x = view.cssW / 2;
        y = view.frei + 46 + (1 - k) * -6;
      } else {
        x = clamp(bildX(ort.x + D * 0.5), halb, view.cssW - halb);
        y = bildY(ort.y + BOY_H + 8) - (1 - k) * 12 * view.s;
      }
      g.globalAlpha = Math.min(1, k * 2.4);
      g.lineWidth = Math.max(3, gross * 0.22);
      g.strokeStyle = "rgba(24, 8, 10, 0.9)";
      g.strokeText(t.text, x, y);
      g.fillStyle = t.farbe;
      g.fillText(t.text, x, y);
    });
    g.globalAlpha = 1;
  }

  function zeichnen() {
    if (!g || !sp) return;
    const wackel = ruhig() ? 0 : Math.sin(state.zeit * 60) * 4 * state.stoss;
    const licht = lichtJetzt();
    const t = state.uhr;
    g.setTransform(1, 0, 0, 1, 0, Math.round(wackel * view.dpr));
    g.globalAlpha = 1;
    zeichneWand();
    zeichneLeuchter(licht);
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, Math.round(wackel * view.dpr));
    zeichneGirlanden(licht);
    g.setTransform(1, 0, 0, 1, 0, Math.round(wackel * view.dpr));
    // Die Schächte im Bild – und einen links und rechts darüber hinaus.
    const k0 = Math.floor((state.camX - view.w / 2) / D) - 1;
    const k1 = Math.ceil((state.camX + view.w / 2) / D) + 1;
    planBis(Math.max(0, k1) + 1);
    for (let k = Math.max(0, k0); k <= k1; k += 1) zeichneSchacht(state.lifte[k], t);
    zeichneGesims();
    zeichneHalle();
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, Math.round(wackel * view.dpr));
    zeichneTritt();
    zeichneGeister();
    zeichneFigur();
    zeichneTeile();
    zeichneStaub(licht);
    zeichneFlackern();
    zeichneSchriften();
  }

  // ---------------------------------------------------------------------------
  // Was aufstiebt
  // ---------------------------------------------------------------------------
  function teile(art, x, y, n, kraft) {
    if (ruhig()) return;
    const farben = { funke: ["#fff2b8", "#ffd27a", "#ffe9a3"], stern: ["#fff8d8", "#ffe27a"], koffer: ["#7a2c1c", "#2c4a6a", "#b8874a"], glut: ["#ff7a3a", "#ffb35a"] };
    for (let i = 0; i < n; i += 1) {
      const w = Math.random() * Math.PI * 2;
      const v = (10 + Math.random() * 30) * kraft;
      const leben = 0.35 + Math.random() * 0.45;
      const auswahl = farben[art] || farben.funke;
      state.teile.push({
        art, x, y, vx: Math.cos(w) * v, vy: Math.sin(w) * v + 14 * kraft,
        r: art === "koffer" ? 1.8 + Math.random() * 1.6 : 0.6 + Math.random() * 0.6, leben, max: leben,
        farbe: auswahl[Math.floor(Math.random() * auswahl.length)],
      });
    }
    if (state.teile.length > 160) state.teile.splice(0, state.teile.length - 160);
  }

  function schrift(text, farbe, gross, oben = false) {
    const neu = { text, farbe, gross, oben, leben: oben ? 1.6 : 0.8, max: oben ? 1.6 : 0.8 };
    state.schriften = state.schriften.filter((s) => s.oben !== oben);
    state.schriften.push(neu);
  }

  // ---------------------------------------------------------------------------
  // Umsteigen, fahren, stürzen
  // ---------------------------------------------------------------------------
  // Was in der Aufzeichnung steht (c): ob er gerade umsteigt (1), woran er
  // gestürzt ist (2 × (Platz in STURZ_ART + 1)) und wie oft es «Bündig!»
  // hiess (mal 16).
  function ortC(warum = "") {
    return (state.schritt === "schritt" ? 1 : 0) + 2 * (STURZ_ART.indexOf(warum) + 1) + 16 * state.buendig;
  }

  function melden(warum = "") {
    if (state.phase !== "spiel") return;
    const ort = seinOrt();
    gegner?.takt(state.punkte, { a: Math.round(ort.x * 10), b: Math.round(ort.y * 10), c: ortC(warum) });
  }

  function umsteigen(t) {
    const r = schrittBei(state.k, state.n, t);
    state.gang = { t0: t, vonK: state.k, vonN: state.n, nachK: state.k + 1, nachN: r.m, art: r.art };
    state.schritt = "schritt";
    klang()?.ton?.("liftboy.schritt");
    if (r.art) {
      // Er tritt hinüber – und es geht schief: Der Sturz kommt mitten im
      // Schritt (schrittTakt).
      return r;
    }
    state.k += 1;
    state.n = r.m;
    // Ein Punkt je Lift, bündig einer dazu.
    const ab = Math.abs(r.diff);
    const buendig = ab <= BUENDIG;
    state.punkte += buendig ? 2 : 1;
    shell.setCount(state.punkte);
    if (buendig) {
      state.buendig += 1;
      state.serie += 1;
      state.serieBest = Math.max(state.serieBest, state.serie);
      klang()?.ton?.("liftboy.buendig", { hoehe: 1 + Math.min(10, state.serie - 1) * 0.045 });
      schrift(state.serie >= 3 ? `Bündig ×${state.serie} +1` : "Bündig! +1", "#ffe08a", state.serie >= 3 ? 38 : 34);
      teile("funke", state.k * D - D / 2, bodenBei(liftBei(state.k), state.n, t) + 1, 10, 0.8);
      if (state.phase === "spiel") kids()?.vibrate?.(8);
    } else {
      state.serie = 0;
      if (ab > KNAPP) {
        state.knappe += 1;
        klang()?.ton?.("liftboy.knapp");
        schrift("Knapp!", "#ffb4a0", 30);
      }
    }
    neueStimmung();
    return r;
  }

  // Eine neue Stimmung im Hotel – angesagt, mit einer Harfe. Sie wechselt
  // mit den Liften (state.k), nicht mit den Punkten.
  function neueStimmung() {
    const st = stimmungBei(state.k);
    if (st === state.stimmung) return;
    state.stimmung = st;
    state.stimmungK = 0;
    state.flackern = 1;
    dach = null;
    spritesToenen();
    klang()?.ton?.("liftboy.stimmung");
    schrift(STIMMUNGEN[st].name, rgb(mix3(STIMMUNGEN[st].licht, [255, 255, 255], 0.45)), 40, true);
  }

  function schrittTakt() {
    const gang = state.gang;
    if (state.schritt !== "schritt" || !gang) return;
    const k = (state.uhr - gang.t0) / SCHRITT;
    if (gang.art && k >= 0.55) {
      sturz(gang.art);
      return;
    }
    if (k >= 1) {
      state.schritt = "fahrt";
      state.gang = null;
    }
  }

  function sturz(warum, nurBild = false, ort = seinOrt()) {
    if (state.schritt === "sturz" && state.sturz) return;
    // In die Aufzeichnung: woran er gestürzt ist. Danach steht der Ort
    // still – geist.js schreibt ihn weiter, bis die Tafel kommt.
    if (state.phase === "spiel") gegner?.takt(state.punkte, { a: Math.round(ort.x * 10), b: Math.round(ort.y * 10), c: ortC(warum) });
    const inDunkel = warum === "oben" || warum === "unten";
    state.schritt = "sturz";
    state.sturz = {
      warum, x: ort.x, y: ort.y,
      vx: inDunkel ? 0 : warum === "stolpern" ? 26 : warum === "besetzt" ? -20 : 14,
      vy: inDunkel ? 0 : warum === "kopf" ? -10 : 34,
      dreh: 0, drehV: warum === "stolpern" ? -5 : warum === "besetzt" ? 3 : 2.4,
      fallen: !inDunkel,
      hutX: ort.x, hutY: ort.y + BOY_H - 2, hutVx: warum === "besetzt" ? -22 : 18, hutVy: 70, hutDreh: 0,
      fahrt: inDunkel ? liftBei(state.k).u : 0,
    };
    state.stoss = 1;
    state.gang = null;
    klangAus();
    klang()?.ton?.("liftboy.sturz");
    if (!inDunkel) klang()?.ton?.("liftboy.fall", { verzoegerung: 0.1 });
    kids()?.vibrate?.([30, 40, 60]);
    if (warum === "besetzt") teile("koffer", ort.x + 14, ort.y + 14, 9, 1.2);
    else if (warum === "kopf") teile("stern", ort.x + 4, ort.y + BOY_H, 10, 0.8);
    else teile(inDunkel ? "glut" : "funke", ort.x, ort.y + 6, 12, 1.1);
    if (nurBild || state.phase === "zuschauen") return;
    stepTimer = window.setTimeout(finish, ruhig() ? 500 : STURZ_MS);
  }

  function sturzTakt(dt) {
    const f = state.sturz;
    if (!f) return;
    // Die Ketten laufen weiter – nur zählt nichts mehr.
    state.uhr += dt;
    if (f.fallen) {
      f.vy -= 540 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.dreh += f.drehV * dt;
    } else {
      // Die Kabine fährt ihn ins Dunkel.
      f.y += f.fahrt * dt;
    }
    f.hutVy -= 300 * dt;
    f.hutX += f.hutVx * dt;
    f.hutY += f.hutVy * dt;
    f.hutDreh += 6 * dt;
  }

  // Die Spielzeit läuft. Was geschieht, hängt nur an ihr.
  function physik(dt) {
    if (state.schritt === "sturz") return;
    state.uhr += dt;
    schrittTakt();
    if (state.schritt === "sturz") return;
    // Fährt er hinaus? Seine Kabine – auch mitten im Schritt die neue.
    const L = liftBei(state.k);
    const y = seinBoden();
    if (L.u > 0 && y > L.hi) sturz("oben");
    else if (L.u < 0 && y < L.lo) sturz("unten");
  }

  // Der Tipp – zu der Zeit, zu der er geschah (jetzt, wie performance.now).
  function tippen(jetzt) {
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    if (state.phase === "bereit") {
      losGehts();
      return;
    }
    if (state.phase !== "spiel" || state.schritt === "sturz") return;
    if (Number.isFinite(jetzt) && last) {
      const mehr = clamp((jetzt - last) / 1000 - voraus, 0, 0.05);
      if (mehr > 0) {
        physik(mehr);
        voraus += mehr;
      }
      if (state.schritt === "sturz") return;
    }
    // Mitten im Schritt zählt kein Tipp.
    if (state.schritt === "schritt") return;
    umsteigen(state.uhr);
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  const schau = { erst: true, buendig: 0, schritt: false, k: 0 };

  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    schau.erst = true;
    schau.buendig = 0;
    schau.schritt = false;
    schau.k = 0;
    shell.setPhase("play");
    zuschauer.los();
    klangAn();
  }

  function sturzZuschauen(warum, ort) {
    sturz(warum, true, ort);
  }

  function zuschauenTakt(dt) {
    const s = zuschauer.stand();
    if (!s) return;
    if (state.schritt !== "sturz") {
      const c = Math.max(0, Math.round(s.c));
      const schritt = (c & 1) === 1;
      const art = STURZ_ART[((c >> 1) & 7) - 1] || "";
      const buendig = c >> 4;
      const erst = schau.erst;
      schau.erst = false;
      // Die Spielzeit der Aufzeichnung: Die Ketten stehen, wo sie damals standen.
      state.uhr = Math.max(0, s.t / 1000);
      const x = s.a / 10;
      const y = s.b / 10;
      state.schauOrt = { x, y };
      if (schritt) {
        // Mitten im Schritt: Er ist, wo die Aufzeichnung ihn hat.
        const von = Math.max(0, Math.floor((x - STAND) / D));
        const k = clamp((x - STAND) / D - von, 0, 1);
        if (!schau.schritt && !erst) klang()?.ton?.("liftboy.schritt");
        state.gang = { t0: state.uhr - k * SCHRITT, vonK: von, vonN: state.n, nachK: von + 1, nachN: 0, art: "" };
        state.schritt = "schritt";
      } else {
        // In einer Kabine: in der, deren Boden dort ist – er fährt mit ihr.
        state.k = Math.max(0, Math.round((x - STAND) / D));
        state.n = kabineBei(liftBei(state.k), y, state.uhr);
        state.schritt = "fahrt";
        state.gang = null;
      }
      schau.schritt = schritt;
      if (buendig > state.buendig && !erst) {
        state.buendig = buendig;
        state.serie += 1;
        klang()?.ton?.("liftboy.buendig", { hoehe: 1 + Math.min(10, state.serie - 1) * 0.045 });
        schrift("Bündig! +1", "#ffe08a", 34);
      }
      state.buendig = Math.max(state.buendig, buendig);
      const punkte = Math.max(0, Math.floor(s.punkte));
      if (punkte !== state.punkte) {
        state.punkte = punkte;
        shell.setCount(punkte);
        neueStimmung();
      }
      klangStellen();
      if (art) {
        // Hier ist er gestürzt: dort, wo die Aufzeichnung steht.
        state.schritt = "fahrt";
        state.gang = null;
        sturzZuschauen(art, { x, y });
      }
    }
    zuschauer.weiter();
    if (state.schritt !== "sturz" && zuschauer.fertig?.()) {
      if (zuschauer.live) klangAus();
      else {
        // Ein Lauf, der nicht sagt, woran: Er fuhr wohl hinaus.
        const L = liftBei(state.k);
        sturzZuschauen(L.u > 0 ? "oben" : "unten", seinOrt());
      }
    }
    if (state.schritt === "sturz") sturzTakt(dt);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function takt(dt, strecke = dt) {
    state.zeit += dt;
    if (state.stoss > 0) state.stoss = Math.max(0, state.stoss - dt * 3.2);
    if (state.stimmungK < 1) state.stimmungK = Math.min(1, state.stimmungK + dt / 1.6);
    if (state.flackern > 0) state.flackern = Math.max(0, state.flackern - dt / (ruhig() ? 0.2 : 0.55));

    if (state.phase === "zuschauen") {
      zuschauenTakt(dt);
    } else if (state.schritt === "sturz") {
      sturzTakt(dt);
    } else if (state.phase === "spiel") {
      if (strecke > 0) physik(strecke);
      klangStellen();
    }

    for (let i = state.teile.length - 1; i >= 0; i -= 1) {
      const t = state.teile[i];
      t.vy -= 90 * dt;
      t.vx *= 1 - 2 * dt;
      t.x += t.vx * dt;
      t.y += t.vy * dt;
      t.leben -= dt;
      if (t.leben <= 0) state.teile.splice(i, 1);
    }
    for (let i = state.schriften.length - 1; i >= 0; i -= 1) {
      state.schriften[i].leben -= dt;
      if (state.schriften[i].leben <= 0) state.schriften.splice(i, 1);
    }

    // Die Kamera folgt ihm weich – beim Sturz bleibt sie stehen.
    if (state.schritt !== "sturz") {
      const ort = seinOrt();
      const zx = camXZiel(ort.x);
      const zy = camYZiel(ort.y);
      const weich = 1 - Math.exp(-(state.phase === "bereit" ? 40 : 6) * dt);
      state.camX += (zx - state.camX) * weich;
      state.camY += (zy - state.camY) * (1 - Math.exp(-(state.phase === "bereit" ? 40 : 4) * dt));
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

  // Die Runde beginnt: mit dem ersten Tipp (die Lifte fahren an) – oder im
  // Live-Modus zum gemeinsamen Start.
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
    state.schritt = "fahrt";
    state.uhr = 0;
    state.punkte = 0;
    state.k = 0;
    state.n = 0;
    state.buendig = 0;
    state.knappe = 0;
    state.serie = 0;
    state.serieBest = 0;
    state.lifte = [];
    state.gang = null;
    state.sturz = null;
    state.teile = [];
    state.schriften = [];
    state.zeit = 0;
    state.stoss = 0;
    state.stimmung = 0;
    state.stimmungK = 1;
    state.flackern = 0;
    state.schauOrt = null;
    dach = null;
    planBis(8);
    voraus = 0;
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    const prompt = shell.el("p", "cm-prompt lb-prompt", "Tippen, wenn drüben eine freie Kabine bündig ist – er steigt um. Genau bündig gibt einen Punkt extra. Der erste Tipp setzt die Lifte in Gang.");
    shell.play.append(prompt, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    messen();
    const ort = seinOrt();
    state.camX = camXZiel(ort.x);
    state.camY = camYZiel(ort.y);

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(800, 160 + ziel * 10);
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
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      detail: `${rekord ? "Neuer Rekord! · " : warum ? `${warum} · ` : ""}${state.k} ${state.k === 1 ? "Lift" : "Lifte"}, ${state.buendig} bündig`,
      geist,
    });
    if (rekord) host.querySelector(".cm-result-detail")?.classList.add("lb-rekord");
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Liftboy",
    area: "geschwindigkeit",
    accent: "#F5A623",
    accentDark: "#b9741a",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); } },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "liftBoy", fassung: "t2", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    // Aufgezeichnet wird nach der Spielzeit (uhr): Beim Zuschauen fahren die
    // Kabinen nach ihr – auch wenn das Spiel einmal ruckelte.
    gegner = window.LernappGeist?.fuer?.({ spiel: "liftBoy", host, art: "tempo", alle: true, zufall, fassung: "t2", uhr: () => state.uhr * 1000 }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Ein Tipp irgendwo aufs Bild: Er steigt um. Nur Knöpfe bleiben Knöpfe.
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    const t = Math.abs(performance.now() - event.timeStamp) < 250 ? event.timeStamp : performance.now();
    tippen(t);
  });

  const TASTEN = new Set([" ", "Enter", "ArrowUp", "ArrowRight"]);
  document.addEventListener("keydown", (event) => {
    if (!TASTEN.has(event.key)) return;
    if (document.activeElement?.tagName === "BUTTON") return;
    event.preventDefault();
    if (event.repeat) return;
    tippen(performance.now());
  });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); klangAus(); });

  // Für die Prüfskripte und die Vorführung.
  window.LernappLiftboy = {
    D, P, KAB_H, BOY_H, LUFT_Y, BUENDIG, SCHRITT, EINSTIEG, STAND, state, view,
    takt, tippen, losGehts, physik, planBis, liftBei, bodenBei, inhalt, kabineBei, schrittBei, kursText, tempoBei, zeichnen,
    seinBoden: () => seinBoden(),
  };
})();
