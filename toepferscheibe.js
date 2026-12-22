/*
 * toepferscheibe.js – Töpferscheibe.
 * ---------------------------------------------------------------------------
 * Ein Strich, und eine Vase steht da: Auf der Scheibe dreht sich nasser Ton.
 * Wer den Finger aufsetzt und nach oben zieht, zieht die Wand mit – seine Höhe
 * ist ihr Rand (S.h), sein Abstand zur Achse ihre Weite (S.x). Die andere
 * Hälfte entsteht von selbst. Dahinter leuchtet der Umriss der bestellten
 * Form; ist der Rand oben, kommt das Gefäss in die Flammen, die Glasur läuft
 * darüber, und der nächste Klumpen klatscht auf die Scheibe.
 *
 * Die Gefahr steckt im Handwerk: Neben dem Umriss ziehen, zu hastig reissen
 * oder zögern, bis der Ton trocken ist (S.trocken, die helle Kante, die von
 * unten nachkommt) – alles bringt ihn ins Eiern (S.eiern). Ruhig weiter auf
 * der Linie fängt er sich wieder. Bei 1 klatscht alles zusammen: Schluss.
 * Schluss ist auch, wenn der Kunde zum zweiten Mal ein Gefäss zurückgibt
 * (Güte unter K.ZURUECK).
 *
 * Punkte: je Gefäss die Güte mal seinen Wert (wertVon: 10 beim ersten, bei
 * jedem weiteren einer mehr).
 *
 * Alles kommt einzeln und an fester Stelle dazu (FEST): beim 5. sitzt der
 * Klumpen nicht mittig, beim 7. springt die Katze auf den Tisch, beim 8. ist
 * der Ton weich, beim 10. erlischt der Umriss, das 12. und 13. sind Zwillinge,
 * ab dem 16. reicht das Licht nur bis knapp über den Rand. Danach mischt die
 * Saat.
 *
 * Gerechnet wird in festen Schritten (K.TAKT_MS), nur mit Grundrechenarten,
 * Wurzeln und einer eigenen Sinustafel: Dieselbe Saat (zufall.js) und dieselbe
 * Hand geben auf jedem Gerät denselben Lauf. Die Hand wird alle 33 ms einmal
 * gelesen und gerundet (K.RASTER); genau diese Zahlen rechnet der Kern und
 * schreibt die Aufzeichnung (geist.js): a und b sagen, wohin die Hand zieht,
 * c, ob sie am Ton ist (1), ob links (2) – und 64, wenn hier Schluss war. Wer
 * einen Lauf anschaut, sieht ihn daraus Schritt für Schritt neu entstehen.
 *
 * Das Bild (WebGL 2): Jedes Gefäss ist ein Drehkörper – ein Netz für alle, das
 * die Weiten als Zahlenreihe bekommt; Nässe, Rillen, Glut und Glasur rechnet
 * der Schattierer. Die Glasuren werden mit dem Pinsel gemalt (glasurMalen),
 * während man das Gefäss zieht. Die Werkstatt ist ein einziges gemaltes Bild,
 * über das die Tageszeit als Licht wandert. Ohne WebGL zeichnet maleFlach ein
 * einfacheres Bild derselben Welt.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "toepferscheibe") return;

  const host = document.querySelector("#toe-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur die Bestellungen – welche Form, welche Glasur, welche
  // Tücke. Spritzer, Funken und Staub nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("potteryWheel") || {
    fest: false, neu() {}, zahl: Math.random, halte() {},
  };

  // --- Kern: Anfang ---
  // Der Kern: Ton, Hand und Bestellung – ohne Bild und ohne Ton (im Ohr).
  // Längen in Einheiten (rund eine Handbreite), Zeiten in Sekunden; y wächst
  // von der Scheibe nach oben, x von der Achse nach aussen.
  function kernBauen(Z = {}) {
    const K = {
      // Ein Schritt dauert 11 ms; alle EIN Schritte (33 ms) wird die Hand
      // gelesen, auf 1/RASTER gerundet.
      TAKT_MS: 11, EIN: 3, RASTER: 200,
      // Die Wand: alle DY eine Weite, N davon; so hoch (H0) liegt der Klumpen
      // da, bevor man zieht.
      DY: 0.025, N: 152, H0: 0.3,
      // Die Hand am Ton: Zur Seite folgt er wie an einer Feder (OM, ZETA –
      // weicher Ton träger: OM_W, ZETA_W), nach oben mit HUB je Sekunde
      // Abstand, höchstens VMAX; hinunter drücken lässt er sich um ZURUECK_H.
      OM: 24, ZETA: 0.86, OM_W: 7.4, ZETA_W: 0.52, HUB: 15, VMAX: 3.6, ZURUECK_H: 0.5,
      // Reisst die Hand weiter als SPANN voraus, wird die Wand dünn.
      SPANN: 0.42,
      // Das Eiern (0 … 1, je Sekunde): die Abweichung über frei(), mal
      // streng(); dazu TROCK, wenn der Ton am Rand trocken ist, und RISS, wenn
      // man reisst. Wer stillhält (höchstens HALT je Sekunde), den kostet es
      // nur STILL davon. Auf dem Umriss beruhigt es sich um ruhe().
      HALT: 1.4, STILL: 0.1,
      TROCK: 1.15, RISS: 1.5,
      // Die Güte: bis GUT neben dem Umriss volle Punkte, ab SCHLECHT keine.
      GUT: 0.03, SCHLECHT: 0.21, ZURUECK: 0.35, LEBEN: 2,
      // Bis der nächste Klumpen bereitliegt (s): zuerst, später – und nach
      // einem Scherbenhaufen.
      WECHSEL: [1.15, 0.75], WECHSEL_Z: 1.25,
      // Unmittig: um EXZ schlägt der Klumpen aus, mit EXF Schwüngen je Sekunde.
      EXZ: [0.15, 0.27], EXF: [0.42, 0.62],
      // Die Katze: Der Tisch schlägt um KATZE aus und schwingt nach (KF, KZ).
      KATZE: [0.28, 0.38], KF: 1.25, KZ: 0.28,
      // Der Umriss, der erlischt: so lange (s) ist er zu sehen.
      ZEIG: [1.9, 1.15], BLENDE: 0.5,
      // Die Lampe: So weit über dem Rand sieht man den Umriss noch.
      LAMPE: [0.95, 0.55],
      // Über D_BIS Gefässe wird es schwerer.
      D_BIS: 40,
      ...Z,
    };
    const DT = K.TAKT_MS / 1000;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const lerp = (a, b, t) => a + (b - a) * t;
    const stufe = (l, k) => {
      for (let i = 1; i < l.length; i += 1) if (k < l[i][0]) return lerp(l[i - 1][1], l[i][1], (k - l[i - 1][0]) / (l[i][0] - l[i - 1][0]));
      return l[l.length - 1][1];
    };
    // Ein Sinus nur aus Grundrechenarten (u in Umdrehungen): auf jedem Gerät
    // gleich.
    const sinus = (u) => {
      let x = u - Math.floor(u);
      const s = x < 0.5 ? 1 : -1;
      if (x >= 0.5) x -= 0.5;
      const p = 16 * x * (0.5 - x);
      return s * (0.775 * p + 0.225 * p * p);
    };

    // -------------------------------------------------------------------------
    // Schwierigkeit
    // -------------------------------------------------------------------------
    const schwere = (k) => clamp((k - 3) / (K.D_BIS - 3), 0, 1);
    // Wie schnell der Ton von unten her trocknet (Einheiten je Sekunde) und
    // wie lange er vorher nass bleibt.
    const TROCKNET = Z.TROCKNET || [[1, 0.36], [3, 0.56], [6, 0.8], [10, 1.02], [15, 1.26], [20, 1.5], [26, 1.75], [32, 2.02], [40, 2.6], [50, 3.9], [64, 6]];
    const NASS = Z.NASS || [[1, 2.4], [3, 1.6], [6, 1.25], [12, 1.0], [20, 0.82], [30, 0.6], [42, 0.4]];
    // Wie weit man neben dem Umriss liegen darf, ohne dass es eiert, und wie
    // streng es ist, wenn man weiter daneben liegt.
    const FREI = Z.FREI || [[1, 0.18], [2, 0.14], [4, 0.082], [8, 0.062], [14, 0.055], [22, 0.05], [32, 0.045], [45, 0.036]];
    const STRENG = Z.STRENG || [[1, 2.5], [2, 5], [4, 12], [8, 15], [20, 15.5], [32, 19]];
    // Mehr als so viel je Sekunde bringt es nie ins Eiern.
    const HOECHST = Z.HOECHST || [[1, 0.6], [4, 0.95], [12, 1.35], [30, 1.8]];
    const RUHE = Z.RUHE || [[1, 0.5], [4, 0.28], [10, 0.2], [30, 0.14]];
    const trocknet = (k) => stufe(TROCKNET, k);
    const nass = (k) => stufe(NASS, k);
    const wertVon = (k) => 9 + k;

    // -------------------------------------------------------------------------
    // Die Formen: Stützpunkte [Höhe 0 … 1, Weite], dazwischen weich – oder
    // mit Kanten gerade.
    // -------------------------------------------------------------------------
    const FORMEN = {
      schale: { H: 1.25, p: [[0, 0.62], [0.2, 0.66], [0.55, 0.98], [1, 1.36]] },
      becher: { H: 1.75, p: [[0, 0.62], [0.4, 0.6], [0.75, 0.68], [1, 0.82]] },
      vase: { H: 2.25, p: [[0, 0.56], [0.2, 0.84], [0.45, 1.08], [0.72, 0.68], [0.86, 0.54], [1, 0.72]] },
      flasche: { H: 2.7, p: [[0, 0.74], [0.18, 0.94], [0.4, 0.92], [0.6, 0.4], [0.78, 0.26], [0.92, 0.28], [1, 0.42]] },
      kugel: { H: 1.95, p: [[0, 0.5], [0.24, 1.0], [0.52, 1.2], [0.78, 0.94], [0.93, 0.5], [1, 0.52]] },
      doppelbauch: { H: 2.6, p: [[0, 0.6], [0.2, 1.02], [0.36, 0.86], [0.5, 0.46], [0.7, 0.82], [0.87, 0.42], [1, 0.58]] },
      amphore: { H: 2.95, p: [[0, 0.5], [0.09, 0.28], [0.3, 0.74], [0.54, 1.08], [0.74, 0.62], [0.86, 0.38], [0.94, 0.42], [1, 0.66]] },
      kelch: { H: 2.5, p: [[0, 0.78], [0.12, 0.6], [0.24, 0.24], [0.42, 0.22], [0.58, 0.66], [0.8, 0.98], [1, 0.84]] },
      krug: { H: 2.35, p: [[0, 0.7], [0.3, 1.02], [0.55, 0.82], [0.72, 0.52], [0.88, 0.62], [1, 0.94]] },
      trichter: { H: 2.4, p: [[0, 1.02], [0.25, 0.7], [0.5, 0.36], [0.75, 0.68], [1, 1.14]] },
      kanten: { H: 2.3, eckig: true, p: [[0, 0.62], [0.34, 1.12], [0.5, 1.12], [0.7, 0.44], [0.86, 0.44], [1, 0.8]] },
      stufen: { H: 2.45, eckig: true, p: [[0, 1.06], [0.26, 1.06], [0.36, 0.72], [0.56, 0.72], [0.66, 0.4], [0.86, 0.4], [1, 0.62]] },
      zacken: { H: 2.6, eckig: true, p: [[0, 0.6], [0.22, 1.02], [0.42, 0.5], [0.62, 0.98], [0.82, 0.44], [1, 0.74]] },
      pagode: { H: 2.95, p: [[0, 0.7], [0.12, 1.04], [0.28, 0.56], [0.42, 0.92], [0.57, 0.46], [0.7, 0.78], [0.84, 0.36], [1, 0.56]] },
      spindel: { H: 3.3, p: [[0, 0.52], [0.12, 0.3], [0.34, 0.5], [0.56, 0.3], [0.76, 0.2], [0.92, 0.24], [1, 0.52]] },
      tulpe: { H: 3.1, p: [[0, 0.66], [0.1, 0.4], [0.3, 0.26], [0.5, 0.36], [0.7, 0.84], [0.86, 0.72], [1, 1.02]] },
    };
    // Was zuerst und allein kommt, an fester Stelle (Gefäss → was).
    const FEST = Z.FEST || {
      1: { f: "schale" }, 2: { f: "becher" }, 3: { f: "vase" }, 4: { f: "flasche" },
      5: { f: "becher", exz: 1 }, 6: { f: "doppelbauch" }, 7: { f: "vase", katze: 1 }, 8: { f: "krug", weich: 1 },
      9: { f: "amphore" }, 10: { f: "kugel", kurz: 1 }, 11: { f: "kanten" }, 12: { f: "kelch", zwilling: 1 }, 13: { zwilling: 2 },
      14: { f: "stufen" }, 15: { f: "spindel" }, 16: { f: "trichter", lampe: 1 },
    };
    // Danach: Formen und Tücken aus der Saat.
    const SPAETER = ["vase", "flasche", "kugel", "doppelbauch", "amphore", "kelch", "krug", "trichter", "kanten", "stufen", "zacken", "pagode", "spindel", "tulpe"];
    const TUECKEN = ["exz", "katze", "weich", "kurz", "lampe"];

    // Die Weiten einer Form, alle DY eine: zwischen den Stützpunkten kubisch
    // (die Steigung aus den Nachbarn, an Umkehrpunkten null) oder gerade.
    function weiten(p, H, eckig) {
      const n = p.length, m = new Array(n).fill(0), aus = new Array(K.N);
      if (!eckig) {
        for (let i = 0; i < n; i += 1) {
          const a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)];
          m[i] = (b[1] - a[1]) / (b[0] - a[0]);
          if (i > 0 && i < n - 1 && (p[i][1] - a[1]) * (b[1] - p[i][1]) <= 0) m[i] = 0;
        }
      }
      let j = 0;
      for (let i = 0; i < K.N; i += 1) {
        const u = clamp((i * K.DY) / H, 0, 1);
        while (j < n - 2 && u > p[j + 1][0]) j += 1;
        const w = p[j + 1][0] - p[j][0], t = (u - p[j][0]) / w;
        if (eckig) aus[i] = lerp(p[j][1], p[j + 1][1], t);
        else {
          const t2 = t * t, t3 = t2 * t;
          aus[i] = p[j][1] * (2 * t3 - 3 * t2 + 1) + m[j] * w * (t3 - 2 * t2 + t) + p[j + 1][1] * (3 * t2 - 2 * t3) + m[j + 1] * w * (t3 - t2);
        }
        aus[i] = clamp(aus[i], 0.14, 1.46);
      }
      return aus;
    }

    function neueWelt(rnd) {
      const W = { rnd, t: [null], letzte: "", ruhe: 0 };
      weltBis(W, 6);
      return W;
    }

    // Die nächste Bestellung.
    function topfBauen(W, k) {
      const z = W.rnd, d = schwere(k), fest = FEST[k];
      const T = { k, d, f: "", H: 0, R: null, g: null, exz: 0, exf: 0, phase: 0, katze: 0, kSeite: 1, weich: false, kurz: 0, zwilling: 0, lampe: 0, saat: Math.floor(z() * 1e9), stil: 0, wert: wertVon(k), trocknet: trocknet(k), nass: nass(k) };
      const tuecken = {};
      // Immer gleich viele Würfe, was auch kommt.
      const w = [z(), z(), z(), z(), z(), z()];
      T.stil = Math.floor(z() * 1e6);
      const vor = W.t[k - 1];
      if (fest) { T.f = fest.f || ""; for (const t of TUECKEN) if (fest[t]) tuecken[t] = true; T.zwilling = fest.zwilling || 0; } else {
        // Nach einem Zwilling ohne Umriss … sonst eine Form, die nicht eben war.
        if (vor.zwilling === 1) T.zwilling = 2;
        else {
          const l = SPAETER.filter((f) => f !== W.letzte && f !== vor.f);
          T.f = l[Math.floor(w[0] * l.length)];
          if (w[1] < 0.12) T.zwilling = 1;
        }
        // Tücken: eine, später zwei; der erloschene Umriss und die Lampe nie
        // zusammen.
        if (T.zwilling !== 2) {
          const n = w[2] < lerp(0.25, 0, d) ? 0 : w[2] > lerp(1.1, 0.35, d) ? 2 : 1;
          const a = Math.floor(w[3] * TUECKEN.length), b = (a + 1 + Math.floor(w[4] * (TUECKEN.length - 1))) % TUECKEN.length;
          if (n > 0) tuecken[TUECKEN[a]] = true;
          if (n > 1 && !(TUECKEN[a] === "kurz" && TUECKEN[b] === "lampe") && !(TUECKEN[a] === "lampe" && TUECKEN[b] === "kurz")) tuecken[TUECKEN[b]] = true;
          if (T.zwilling === 1) delete tuecken.kurz;
        }
      }
      W.letzte = vor?.f || "";
      if (T.zwilling === 2) { T.f = vor.f; T.H = vor.H; T.R = vor.R; T.g = vor.g; for (let i = 0; i < 2 * (FORMEN[T.f].p.length + 1); i += 1) z(); } else {
        // Jede Form ein wenig anders: höher, bauchiger, der Hals enger.
        const F = FORMEN[T.f], frueh = k <= 4 ? 0.6 : 1;
        T.H = F.H * (1 + (z() - 0.5) * 0.16 * frueh);
        z();
        const p = F.p.map((q, i) => {
          const a = z(), b = z();
          return [i === 0 || i === F.p.length - 1 ? q[0] : q[0] + (a - 0.5) * 0.05 * frueh, clamp(q[1] * (1 + (b - 0.5) * 0.26 * frueh), 0.18, 1.42)];
        });
        T.g = p;
        T.R = weiten(p, T.H, F.eckig);
      }
      T.eckig = Boolean(FORMEN[T.f].eckig);
      // Der Fuss: bis H0 liegt der Klumpen schon in der richtigen Weite da.
      if (tuecken.exz) { T.exz = lerp(K.EXZ[0], K.EXZ[1], d); T.exf = lerp(K.EXF[0], K.EXF[1], d); T.phase = w[5] < 0.5 ? 0 : 0.5; }
      if (tuecken.katze) { T.katze = T.H * (0.42 + 0.22 * w[5]); T.kSeite = w[4] < 0.5 ? -1 : 1; T.kHart = lerp(K.KATZE[0], K.KATZE[1], d); }
      if (tuecken.weich) T.weich = true;
      if (tuecken.kurz) T.kurz = k <= 10 ? K.ZEIG[0] : lerp(K.ZEIG[0], K.ZEIG[1], d);
      if (tuecken.lampe) T.lampe = k <= 16 ? K.LAMPE[0] : lerp(K.LAMPE[0], K.LAMPE[1], d);
      // Vorher angesagt heisst länger nass: Neues darf man erst anschauen.
      if (fest && (fest.exz || fest.katze || fest.weich || fest.kurz || fest.zwilling || fest.lampe)) T.nass += 0.5;
      if (T.kurz) T.nass += T.kurz * 0.6;
      T.frei = stufe(FREI, k) * (T.kurz || T.zwilling === 2 ? 1.6 : 1) * (T.exz ? 1.35 : 1) * (T.weich ? 1.35 : 1);
      T.abw = stufe(STRENG, k);
      T.hoechst = stufe(HOECHST, k);
      T.ruhe = stufe(RUHE, k);
      W.t.push(T);
      return T;
    }
    function weltBis(W, k) { while (W.t.length <= k) topfBauen(W, W.t.length); }
    // Die bestellte Weite in der Höhe y.
    function sollBei(T, y) {
      const u = clamp(y / K.DY, 0, K.N - 1.001), i = Math.floor(u);
      return T.R[i] + (T.R[i + 1] - T.R[i]) * (u - i);
    }

    // -------------------------------------------------------------------------
    // Der Lauf
    // -------------------------------------------------------------------------
    function neuerLauf(W) {
      const S = {
        W, tick: 0, ms: 0, aus: false, verlust: null, ereignis: [],
        k: 0, T: null, punkte: 0, zurueck: 0, fertige: [], wechsel: 0,
        // Der Ton auf der Scheibe: die Weiten (r), wie hoch der Rand (h), wo
        // die Hand ihn hält (x, v), wie weit er trocken ist, wie er eiert.
        r: new Array(K.N).fill(0), h: K.H0, hMax: K.H0, x: 0, v: 0, t: 0, trocken: 0, eiern: 0,
        haelt: false, seite: 1, zx: 0, zy: 0,
        // Wo die Achse des Tons steht: der Klumpen neben der Mitte, dazu der
        // Stoss der Katze.
        mitte: 0, stoss: 0, stossV: 0, katzeDa: false,
        // Für den Zug: wie oft angesetzt, wann begonnen, wie gleichmässig.
        zuege: 0, zugT: 0, vSum: 0, vSum2: 0, vN: 0, abw: 0, reisst: false,
      };
      auflegen(S);
      return S;
    }
    function auflegen(S) {
      S.k += 1;
      weltBis(S.W, S.k + 3);
      const T = S.W.t[S.k];
      S.T = T;
      for (let i = 0; i < K.N; i += 1) S.r[i] = T.R[i];
      S.h = K.H0; S.hMax = K.H0; S.x = sollBei(T, K.H0); S.v = 0; S.t = 0; S.trocken = 0; S.eiern = 0;
      S.haelt = false; S.zx = S.x; S.zy = S.h; S.mitte = 0; S.stoss = 0; S.stossV = 0; S.katzeDa = false;
      S.zuege = 0; S.zugT = 0; S.vSum = 0; S.vSum2 = 0; S.vN = 0; S.abw = 0; S.reisst = false; S.wechsel = 0;
      S.ereignis.push({ art: "auf", k: S.k });
    }
    // Wo die Hand ansetzt: am Rand, so wie er gerade steht (auf der Seite s).
    const randBei = (S, s) => sollRand(S) + s * S.mitte;
    const sollRand = (S) => S.r[clamp(Math.round(S.h / K.DY), 0, K.N - 1)];

    // Wie gut die Wand auf dem Umriss liegt (0 … 1): Wo er sich rasch neigt
    // oder eng wird, zählt es mehr.
    function guete(S) {
      const T = S.T, n = Math.floor(T.H / K.DY);
      let summe = 0, gew = 0;
      for (let i = Math.ceil(K.H0 / K.DY) + 1; i <= n; i += 1) {
        const e = Math.abs(S.r[i] - T.R[i]);
        const steil = Math.min(2, Math.abs(T.R[Math.min(i + 2, K.N - 1)] - T.R[i - 2]) / (4 * K.DY));
        const w = 1 + 0.8 * steil + (T.R[i] < 0.42 ? 0.6 : 0);
        summe += w * clamp(1 - (e - K.GUT) / (K.SCHLECHT - K.GUT), 0, 1);
        gew += w;
      }
      return summe / gew;
    }

    function sturz(S, wie) {
      if (S.aus) return;
      S.aus = true;
      S.verlust = { wie, h: S.h };
      S.ereignis.push({ art: "sturz", wie });
    }

    function fertig(S) {
      const T = S.T, q = guete(S);
      // In einem einzigen Zug, rasch und gleichmässig: Dann singt es.
      const m = S.vSum / Math.max(1, S.vN), streu = Math.sqrt(Math.max(0, S.vSum2 / Math.max(1, S.vN) - m * m));
      const gold = S.zuege === 1 && q >= 0.72 && m >= Math.max(1.05, 1.3 * T.trocknet) && streu < 0.34 * m;
      const zurueck = q < K.ZURUECK;
      const p = zurueck ? 0 : Math.max(1, Math.round(q * T.wert)) + (gold ? Math.round(T.wert / 2) : 0);
      S.punkte += p;
      if (zurueck) S.zurueck += 1;
      const F = { k: S.k, T, r: S.r.slice(), H: T.H, q, p, gold, zurueck };
      S.fertige.push(F);
      S.haelt = false; S.reisst = false;
      S.wechsel = zurueck ? K.WECHSEL_Z : lerp(K.WECHSEL[0], K.WECHSEL[1], T.d);
      S.ereignis.push({ art: "fertig", F });
      if (S.zurueck >= K.LEBEN) sturz(S, "kunde");
    }

    // Ein Schritt. an: ist die Hand am Ton; s: auf welcher Seite (-1, 1);
    // zx, zy: wohin sie zieht (x von der Mitte der Scheibe nach aussen).
    function schritt(S, an, s, zx, zy) {
      S.tick += 1;
      S.ms = S.tick * K.TAKT_MS;
      if (S.ereignis.length) S.ereignis = [];
      if (S.aus) return;
      if (S.wechsel > 0) {
        S.wechsel -= DT;
        if (S.wechsel <= 0) auflegen(S);
        return;
      }
      const T = S.T;
      S.t += DT;
      // Der Klumpen schlägt aus, und was die Katze anrichtet, schwingt nach.
      const w = 6.2831853 * K.KF;
      S.stossV += (-w * w * S.stoss - 2 * K.KZ * w * S.stossV) * DT;
      S.stoss += S.stossV * DT;
      S.mitte = (T.exz ? T.exz * Math.min(1, S.t / 0.7) * sinus(S.t * T.exf + T.phase) : 0) + S.stoss;

      if (an && !S.haelt) { S.zuege += 1; S.seite = s; S.x = randBei(S, s); S.v = 0; if (!S.zugT) S.zugT = S.t; S.ereignis.push({ art: "fasst" }); }
      if (!an && S.haelt) S.ereignis.push({ art: "laesst" });
      S.haelt = an;
      const h0 = S.h;
      S.reisst = false;
      if (an) {
        S.zx = zx; S.zy = zy;
        const om = T.weich ? K.OM_W : K.OM, ze = T.weich ? K.ZETA_W : K.ZETA;
        S.v += (om * om * (zx - S.x) - 2 * ze * om * S.v) * DT;
        S.x += S.v * DT;
        const vor = zy - S.h;
        S.h = clamp(S.h + clamp(vor * K.HUB, -K.VMAX, K.VMAX) * DT, Math.max(K.H0, S.hMax - K.ZURUECK_H), T.H);
        if (S.h > S.hMax) S.hMax = S.h;
        S.reisst = vor > K.SPANN;
        // Was der Rand überstreicht, ist die Wand.
        const r = clamp(S.x - S.seite * S.mitte, 0.1, 1.6);
        const i0 = Math.round(h0 / K.DY), i1 = Math.round(S.h / K.DY);
        const rVor = S.r[clamp(i0, 0, K.N - 1)];
        if (i1 > i0) for (let i = i0 + 1; i <= i1; i += 1) S.r[i] = lerp(rVor, r, (i - i0) / (i1 - i0));
        else S.r[i1] = r;
        // Knapp unter dem Rand gibt die Wand noch ein wenig nach.
        for (let i = 1; i <= 3; i += 1) { const j = i1 - i; if (j * K.DY > K.H0) S.r[j] += (S.r[j + 1] - S.r[j]) * [0, 0.05, 0.03, 0.015][i]; }
        const vy = (S.h - h0) / DT;
        if (S.h > K.H0 + 0.15 && S.h < T.H - 0.15) { S.vSum += vy; S.vSum2 += vy * vy; S.vN += 1; }
      }
      if (T.katze && !S.katzeDa && S.h >= T.katze) {
        S.katzeDa = true;
        S.stossV += T.kSeite * -1 * T.kHart * w;
        S.ereignis.push({ art: "katze", s: T.kSeite });
      }
      // Der Ton trocknet von unten her.
      if (S.t > T.nass) S.trocken = Math.min(T.H, S.trocken + T.trocknet * DT);

      // Das Eiern.
      let g = 0;
      S.abw = Math.abs(sollRand(S) - sollBei(T, S.h));
      if (an && S.abw > T.frei) g += Math.min(T.hoechst, T.abw * (S.abw - T.frei)) * lerp(K.STILL, 1, clamp((S.h - h0) / DT / K.HALT, 0, 1));
      if (S.trocken > S.h) g += K.TROCK;
      if (S.reisst) g += K.RISS;
      S.eiern = Math.max(0, S.eiern + (g > 0 ? g : -T.ruhe) * DT);
      if (S.eiern >= 1) { S.eiern = 1; sturz(S, S.trocken > S.h ? "trocken" : S.reisst ? "gerissen" : "geeiert"); return; }
      if (S.h >= T.H - 0.045) { for (let i = Math.round(S.h / K.DY); i <= Math.floor(T.H / K.DY) + 1; i += 1) S.r[i] = sollRand(S); S.h = T.H; fertig(S); }
    }

    // Eine Hand auf das Raster der Aufzeichnung.
    const runde = (v) => Math.round(v * K.RASTER);

    return { K, DT, FORMEN, FEST, TUECKEN, clamp, lerp, sinus, schwere, trocknet, nass, wertVon, weiten, neueWelt, weltBis, sollBei, neuerLauf, randBei, sollRand, guete, sturz, schritt, runde };
  }
  // --- Kern: Ende ---

  // --- Pilot: Anfang ---
  // Der eingebaute Pilot (Vorführung, Prüfskripte): Er fährt dem Umriss nach
  // und lenkt um so viel früher, wie der Ton träge ist. Mit streu, verzug,
  // glatt, lesen und merk spielt er wie ein Mensch: Er zittert, sieht Stösse
  // zu spät, schneidet enge Kurven, liest Neues erst und merkt sich Formen
  // ungenau.
  function pilotBauen(kern) {
    const { K, DT, clamp, lerp } = kern;
    const P33 = K.EIN * DT;
    const wuerfel = (saat) => { let a = saat >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
    const pilotNeu = (o = {}) => {
      const { saat = 1, ...rest } = o;
      return {
        r: wuerfel(saat * 31 + 7), k: 0, wart: 0, y: 0, zittern: 0, driftV: 0, spur: [], falsch: null, kennt: new Set(), hand: 1, katze: 0,
        // streu: so ungenau (Einheiten) führt er; verzug: so spät (s) sieht er,
        // was die Achse tut, vor: wie gut er das vorausahnt; glatt: über so
        // viel Zeit (s) verschleift er die Linie; warten: so lange schaut er
        // die Form an, neu: um so viel länger, wenn etwas zum ersten Mal kommt;
        // merk: so ungenau merkt er sich eine Form; eile: wie viel schneller
        // als der Ton trocknet; vMin, vMax: sein eigenes Tempo;
        // still: so langsam zieht er, während der Tisch noch wackelt.
        streu: 0, verzug: 0, vor: 1, glatt: 0, warten: 0.12, neu: 0, merk: 0, eile: 1.35, vMin: 1.0, vMax: 3.2, traege: 1, still: 0.1,
        ...rest,
      };
    };
    const gauss = (P) => { let s = 0; for (let i = 0; i < 6; i += 1) s += P.r(); return (s - 3) / 0.7071; };
    const tueckenVon = (T) => ["exz", "katze", "weich", "kurz", "lampe"].filter((t) => T[t]).concat(T.zwilling === 2 ? ["zwilling"] : []);

    // Wohin er in dieser Probe zieht: [an, Seite, x, y].
    const aus = [false, 1, 0, 0];
    function ziel(S, P) {
      const T = S.T;
      aus[0] = false;
      if (S.wechsel > 0 || S.aus) { P.k = 0; return aus; }
      if (P.k !== S.k) {
        P.k = S.k;
        P.y = S.h; P.zittern = 0; P.spur.length = 0;
        P.hand = S.k % 3 === 0 ? -1 : 1;
        P.wart = P.warten * (0.75 + 0.5 * P.r());
        for (const t of tueckenVon(T)) if (!P.kennt.has(t)) { P.kennt.add(t); P.wart += P.neu; }
        if (T.kurz) P.wart = Math.max(P.wart, Math.min(T.kurz * 0.75, T.nass * 0.8));
        // Was er sich merkt: die Form, da und dort daneben.
        const m = P.merk * (T.kurz || T.zwilling === 2 ? 1 : 0.0);
        P.falsch = m ? Array.from({ length: 7 }, () => gauss(P) * m) : null;
      }
      const s = P.hand;
      // Dem Stoss der Katze läuft niemand nach: Den lässt man ausschwingen.
      P.spur.push(S.mitte - S.stoss * (P.verzug ? 1 : 0));
      const nV = Math.round(P.verzug / P33);
      if (P.spur.length > nV + 3) P.spur.shift();
      if (S.t < P.wart) return aus;
      // Wie schnell: rascher, als der Ton trocknet, und wenn es eng wird, noch
      // rascher.
      const eng = clamp((0.55 - (S.h - S.trocken)) / 0.55, 0, 1);
      const v = clamp(Math.max(P.vMin, T.trocknet * P.eile) * (1 + 0.5 * eng * (P.verzug ? 1 : 0)), 0, P.vMax);
      // Nach dem Sprung der Katze hält er still, bis der Tisch ruht – solange
      // der Ton nass ist.
      if (S.katzeDa) P.katze += P33; else P.katze = 0;
      const wackelt = P.katze > P.verzug * (1 - P.vor) && Math.abs(S.stoss) + 0.12 * Math.abs(S.stossV) > 0.05;
      const still = wackelt && S.h - S.trocken > 0.25 ? P.still : 1;
      P.y = Math.min(T.H + 0.03, Math.max(P.y, S.h) + v * still * P33);
      if (P.y - S.h > 0.36) P.y = S.h + 0.36;
      // Die Weite dort, wo der Rand sein wird, wenn der Ton gefolgt ist.
      const om = T.weich ? K.OM_W : K.OM, ze = T.weich ? K.ZETA_W : K.ZETA;
      const vor = (T.weich ? P.traege : 1) * ((2 * ze) / om) * v;
      const hier = S.h + v * P33 * 0.5;
      const lies = (y) => {
        let q = kern.sollBei(T, clamp(y, K.H0, T.H));
        if (P.falsch) { const u = clamp((y / T.H) * 6, 0, 5.999), i = Math.floor(u); q += lerp(P.falsch[i], P.falsch[i + 1], u - i) * clamp((y - K.H0) / 0.4, 0, 1); }
        return q;
      };
      let x = 0;
      if (P.glatt) { for (let i = 0; i < 5; i += 1) x += lies(hier + vor + (i - 2) * 0.5 * P.glatt * v) / 5; } else x = lies(hier + vor);
      if (T.weich && !P.glatt) { const h = 0.05, a = (lies(hier + vor + h) - 2 * lies(hier + vor) + lies(hier + vor - h)) / (h * h); x += clamp((a * v * v) / (om * om) * (1 - 2 * ze * ze), -0.3, 0.3) * 0.8; }
      // Der Ton neben der Mitte: mitgehen.
      const n = P.spur.length, i = Math.max(0, n - 1 - nV), m0 = P.spur[i], m1 = P.spur[Math.max(0, i - 1)];
      const mitte = m0 + (m0 - m1) * (nV + 0.5 + (2 * ze) / om / P33) * P.vor;
      P.zittern += -P.zittern * 0.13 + gauss(P) * P.streu * 0.5 * (0.7 + 0.35 * v);
      x += s * mitte + P.zittern;
      aus[0] = true; aus[1] = s; aus[2] = x; aus[3] = P.y;
      return aus;
    }
    return { pilotNeu, ziel };
  }
  // --- Pilot: Ende ---

  const kern = kernBauen();
  const K = kern.K;
  const pilot = pilotBauen(kern);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, t) => a + (b - a) * t;
  const weich = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const STURZ_MS = 1150;          // so lange sieht man das Ende, bevor die Tafel kommt
  const AUS = 64;                 // in der Aufzeichnung: hier war Schluss
  const FASSUNG = "t1";
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.toepferscheibe", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der es endete
    dauer: 0,               // die Spielzeit (ms), zu der es endete
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    probe: { a: 0, b: 0, c: 0 },                       // was die Hand in dieser Probe tut
    vor: { h: K.H0, mitte: 0, eiern: 0 },              // einen Schritt zuvor – fürs Bild dazwischen
    dreh: 0, tempo: 1,      // wie weit und wie schnell sich die Scheibe dreht
    eiern: 0,               // geglättet, fürs Bild
    nass: 0, auf: 0,        // wie lange der Klumpen schon liegt (Bild)
    griff: 0,               // wie fest die Hand gerade am Ton ist (0 … 1)
    flug: [],               // die fertigen Gefässe unterwegs durch Flammen und Glasur ins Regal
    regal: [],              // was schon steht
    streifen: null,         // die Abweichung, eben fertig: { t, F }
    zahlen: [],             // «+8», das aufsteigt
    stoss: 0,               // Rütteln
    katze: { da: false, t: 0, art: "", s: 1, x: 0, geht: 0 },
    verlust: null,          // wie es endete, fürs Bild
    vormachen: 0,           // so weit zieht sich der Ton im Startbild selbst hinauf
    tag: 0,                 // die Tageszeit: 0 Morgen … 1 Nacht
    gezeigt: new Set(),     // welche Hinweise in dieser Runde schon da waren
    neuling: true,
    beruehrung: false,
    autopilot: null,        // spielt der eingebaute Pilot? (Vorführung, Prüfskripte)
    autopilotArt: {},
  };

  let shell = null;
  let feld = null;
  let canvas = null;
  let gl = null;
  let hinweisEl = null;
  let frame = null;
  let last = 0;
  let gegner = null;
  let zuschauer = null;
  let klScheibe = null;
  let klZug = null;
  let klLuft = null;

  function stopLoop() {
    if (frame) { window.cancelAnimationFrame(frame); frame = null; }
  }

  // ---------------------------------------------------------------------------
  // Steuerung: ein Finger (oder die Maus), der den Ton mitnimmt – dazu Tasten
  // ---------------------------------------------------------------------------
  // Der Finger zieht, was der Rand tut, aber von dort aus, wo er aufsetzt: So
  // verdeckt er weder den Rand noch den Umriss. Ist ein Gefäss fertig, genügt
  // es, den Finger wieder nach unten zu nehmen – ob abgehoben oder nicht.
  const hand = { id: null, x: 0, y: 0, an: false, frisch: false, zieht: false, seite: 1, ax: 0, ay: 0, x0: 0, h0: 0 };
  const tasten = { hoch: false, runter: false, links: false, rechts: false, zx: 0, zy: 0, v: 0, zieht: false };
  const LOS_PX = 3, WIEDER_PX = 12;

  function fassen(x, y, id = 0) {
    if (state.phase === "zuschauen" || state.phase === "ende" || state.endet) return;
    if (hand.an && hand.id !== id) return;
    const r = (feld || host).getBoundingClientRect(), mx = r.left + view.mx, nah = Math.min(40, r.width * 0.08);
    hand.id = id; hand.x = x; hand.y = y; hand.an = true; hand.frisch = true; hand.zieht = false;
    if (Math.abs(x - mx) > nah) hand.seite = x < mx ? -1 : 1;
    hand.ax = x; hand.ay = y;
    if (state.phase === "bereit" && !shell.live) losGehts();
  }
  function ziehen(x, y, id = 0) {
    if (!hand.an || hand.id !== id) return;
    hand.x = x; hand.y = y;
  }
  function loslassen(id = 0) {
    if (hand.id !== id) return;
    hand.an = false; hand.zieht = false; hand.id = null;
  }
  function allesLos() {
    hand.an = false; hand.zieht = false; hand.id = null;
    tasten.hoch = false; tasten.runter = false; tasten.links = false; tasten.rechts = false; tasten.zieht = false;
  }

  // Einmal je Probe (33 ms): Was tut die Hand? Schreibt state.probe – genau
  // diese Zahlen rechnet der Kern, und genau sie kommen in die Aufzeichnung.
  function handLesen(S) {
    const P = state.probe;
    let an = false, seite = 1, zx = 0, zy = 0;
    if (state.autopilot) {
      const z = pilot.ziel(S, state.autopilot);
      an = z[0]; seite = z[1]; zx = z[2]; zy = z[3];
    } else if (S.wechsel > 0) {
      hand.zieht = false; tasten.zieht = false;
      if (hand.an) { hand.ax = hand.x; hand.ay = hand.y; hand.frisch = false; }
    } else if (hand.an) {
      const e = view.s;
      if (!hand.zieht) {
        // Wartet darauf, dass es hinaufgeht: Der Ansatz wandert mit nach unten.
        if (hand.y > hand.ay) { hand.ay = hand.y; hand.ax = hand.x; }
        if (hand.ay - hand.y >= (hand.frisch ? LOS_PX : WIEDER_PX)) {
          hand.zieht = true; hand.ax = hand.x; hand.ay = hand.y;
          hand.h0 = S.h; hand.x0 = kern.randBei(S, hand.seite);
        }
      }
      if (hand.zieht) {
        an = true; seite = hand.seite;
        zx = hand.x0 + (seite * (hand.x - hand.ax)) / e;
        zy = hand.h0 + (hand.ay - hand.y) / (e * view.cos);
        // Weiter als der Ton mitkommt, zählt nicht – sonst liefe er nach.
        const hoechst = Math.min(S.h + 0.62, S.T.H + 0.12), tiefst = S.hMax - K.ZURUECK_H;
        if (zy > hoechst) { hand.h0 -= zy - hoechst; zy = hoechst; } else if (zy < tiefst) { hand.h0 += tiefst - zy; zy = tiefst; }
        if (zx < 0.05) { hand.x0 += 0.05 - zx; zx = 0.05; } else if (zx > 1.75) { hand.x0 -= zx - 1.75; zx = 1.75; }
      }
    } else if (tasten.hoch || tasten.runter || tasten.links || tasten.rechts) {
      if (!tasten.zieht) { tasten.zieht = true; tasten.zx = kern.randBei(S, 1); tasten.zy = S.h; tasten.v = 0; }
      const dt = (K.EIN * K.TAKT_MS) / 1000, r = (tasten.rechts ? 1 : 0) - (tasten.links ? 1 : 0);
      const v = Math.max(0.95, S.T.trocknet * 1.25);
      tasten.v += (r * 1.5 * Math.max(0.8, v) - tasten.v) * (r ? 0.3 : 0.6);
      tasten.zx = clamp(tasten.zx + tasten.v * dt, 0.05, 1.75);
      tasten.zy = clamp(tasten.zy + ((tasten.hoch ? v : 0) - (tasten.runter ? 1 : 0)) * dt, S.h - 0.2, Math.min(S.h + 0.35, S.T.H + 0.12));
      an = true; seite = 1; zx = tasten.zx; zy = tasten.zy;
    } else tasten.zieht = false;
    P.c = an ? 1 | (seite < 0 ? 2 : 0) : 0;
    if (an) { P.a = kern.runde(zx); P.b = kern.runde(zy); }
  }

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map();
  function ton(id, o, pause = 60) {
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }
  // Angeschlagen klingt ein Gefäss nach seiner Form: gross und bauchig tief,
  // schmal und klein hell – auf einer Leiter, damit die Sammlung ein Lied ist.
  const LEITER = [0, 2, 4, 7, 9];
  function noteVon(F) {
    let v = 0;
    const n = Math.floor(F.H / K.DY);
    for (let i = 0; i < n; i += 1) v += F.r[i] * F.r[i] * K.DY;
    const i = clamp(Math.round(17 - 3.1 * Math.sqrt(v) * 2.4), 0, 14);
    return 62 + LEITER[i % 5] + 12 * Math.floor(i / 5);
  }
  function kulisseAn() {
    kulisseAus();
    klScheibe = klang()?.kulisse?.("toepferscheibe.scheibe", { laut: 0 }) || null;
    klZug = klang()?.kulisse?.("toepferscheibe.gleiten", { laut: 0 }) || null;
    klLuft = klang()?.kulisse?.("toepferscheibe.zikaden", { laut: 0 }) || null;
  }
  function kulisseAus() {
    klScheibe?.stop(); klZug?.stop(); klLuft?.stop();
    klScheibe = null; klZug = null; klLuft = null;
  }
  let zugTempo = 0;
  function klangTakt(dt) {
    if (!klScheibe && !klZug) return;
    const S = state.S, laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    // Die Scheibe: höher mit dem Tempo; eiert der Ton, stolpert sie.
    const stolpern = state.eiern * 0.22 * Math.sin(state.dreh * TAU);
    klScheibe?.setze?.(laeuft ? clamp((state.tempo - 1) / 2.4 + stolpern, 0, 1) : 0);
    klScheibe?.laut?.(laeuft ? 0.42 + 0.4 * state.eiern + 0.25 * Math.abs(stolpern) : 0);
    const v = laeuft && S.haelt ? clamp((S.h - state.vor.h) / (K.TAKT_MS / 1000) / 2.6, 0, 1) : 0;
    zugTempo += (v - zugTempo) * Math.min(1, dt * 14);
    klZug?.setze?.(zugTempo);
    klZug?.laut?.(S.haelt && laeuft ? 0.22 + 0.7 * zugTempo : 0);
    klLuft?.setze?.(state.tag);
    klLuft?.laut?.(laeuft ? 0.3 : 0.12);
  }

  // ---------------------------------------------------------------------------
  // Was es zu sehen und zu hören gibt, wenn etwas geschieht
  // ---------------------------------------------------------------------------
  // Hinweise: kurz und am Ort – das erste Mal in einer Runde, und die ersten
  // Regeln nur für Neue.
  let hinweisBis = 0;
  function hinweis(text, sek = 2.2) {
    if (!hinweisEl) return;
    if (hinweisEl.textContent !== text) hinweisEl.textContent = text;
    hinweisEl.classList.add("toe-da");
    hinweisBis = state.zeit + sek;
  }
  function hinweisTakt() {
    if (hinweisBis && state.zeit > hinweisBis) { hinweisBis = 0; hinweisEl?.classList.remove("toe-da"); }
  }
  const NEU = {
    exz: "Der Ton sitzt nicht mittig – geh mit!",
    katze: "Bei der Pfote springt die Katze auf den Tisch",
    weich: "Weicher Ton: früher lenken!",
    kurz: "Merk dir die Form – der Umriss erlischt",
    zwilling: "Ein Zwilling: dieselbe Form, ohne Umriss",
    lampe: "Es dunkelt: Du siehst nur noch bis zum Schein",
  };
  function ansagen(T) {
    for (const t of ["exz", "katze", "weich", "kurz", "lampe"]) if (T[t] && !state.gezeigt.has(t)) { state.gezeigt.add(t); hinweis(NEU[t], 3); return; }
    if (T.zwilling === 2) { hinweis(NEU.zwilling, 2.4); return; }
    if (!state.neuling) return;
    if (T.k === 2) hinweis("Ruhig auf der Linie bleiben – daneben eiert der Ton", 2.8);
    else if (T.k === 3) hinweis("Unten trocknet er schon: zügig hinauf!", 2.6);
  }

  function ereignisse(S) {
    for (const E of S.ereignis) {
      if (E.art === "auf") aufgelegt(S);
      else if (E.art === "fasst") { state.griff = 1; ton("toepferscheibe.fassen", { laut: 0.5, hoehe: 0.95 + 0.1 * Math.random() }, 120); kids()?.vibrate?.(6); spritzen(S, 5, 0.6); }
      else if (E.art === "katze") katzeSpringt(E.s);
      else if (E.art === "fertig") gefaessFertig(S, E.F);
      else if (E.art === "sturz") sturz(E.wie);
    }
  }
  function aufgelegt(S) {
    const T = S.T;
    state.auf = 0; state.vor.h = S.h; state.vor.mitte = 0; state.vor.eiern = 0;
    state.streifen = null;
    state.eiern = 0;
    formNeu(T);
    glasurBeginnen(T);
    if (S.k > 1) { ton("toepferscheibe.klumpen", { laut: 0.75, hoehe: 0.92 + 0.16 * Math.random() }, 0); if (!ruhig()) state.stoss = Math.max(state.stoss, 0.35); aufklatschen(T); }
    ansagen(T);
    const Q = state.katze;
    if (T.katze) { Q.da = true; Q.art = "lauert"; Q.t = 0; Q.s = T.kSeite; Q.geht = 0; } else if (Q.da) { Q.geht = 0.0001; }
  }
  function katzeSpringt() {
    const Q = state.katze;
    Q.art = "springt"; Q.t = 0;
    ton("toepferscheibe.katze", { laut: 0.8 }, 0);
  }

  function gefaessFertig(S, F) {
    const T = F.T;
    glasurFertig(F.k);
    F.note = noteVon(F);
    const dauer = F.zurueck ? K.WECHSEL_Z : lerp(K.WECHSEL[0], K.WECHSEL[1], T.d);
    state.flug.push({ F, t: 0, dauer: Math.max(0.95, dauer + 0.2), slot: F.k % GLASUREN, eiern: state.eiern, dreh: state.dreh, gelandet: false, klang: 0 });
    state.streifen = { t: 0, F };
    streifenBauen(F);
    ton("toepferscheibe.ofen", { laut: 0.7, hoehe: 0.9 + 0.2 * Math.random() }, 0);
    const y = T.H * 0.55, r = kern.sollBei(T, y);
    if (F.p > 0) state.zahlen.push({ text: `+${F.p}`, t: 0, x: clamp(r + 0.42, 0.7, 1.55), y, gold: F.gold, gross: F.gold ? 1.3 : 0.75 + 0.35 * F.q });
    kids()?.vibrate?.(F.gold ? [10, 30, 10] : 10);
    if (F.gold) { ton("toepferscheibe.singen", { laut: 0.9, note: F.note }, 0); goldregen(T); }
  }

  // Das Ende: Alles sackt zusammen – oder der Kunde hat genug.
  function sturz(wie) {
    if (state.endet) return;
    state.endet = state.zeit || 1e-6;
    state.dauer = state.S.ms;
    state.grund = wie;
    state.verlust = { wie, t: 0, seite: Math.random() < 0.5 ? -1 : 1 };
    if (wie !== "kunde") {
      ton("toepferscheibe.klatsch", { laut: 1 }, 0);
      zusammenklatschen(state.S);
      if (!ruhig()) state.stoss = 1;
    }
    kids()?.vibrate?.([30, 40, 60]);
    klZug?.laut?.(0);
    const Q = state.katze;
    if (Q.da && !Q.geht) Q.geht = 0.0001;
    // Beim Zuschauen kommt die Tafel vom Zuschauer selbst (geist.js).
  }

  // ---------------------------------------------------------------------------
  // Die Grafik (WebGL 2)
  // ---------------------------------------------------------------------------
  // Der Blick geht ein wenig von oben auf die Scheibe (COS, SIN), ohne
  // Fluchtpunkt: So liegt der Rand des Tons genau auf dem gezeichneten
  // Umriss. Alle Masse im Bild sind CSS-Pixel; view.s ist eine Einheit.
  const COS = 0.9744, SIN = 0.225;
  const view = { dpr: 1, cssW: 0, cssH: 0, pw: 0, ph: 0, s: 90, cos: COS, mx: 0, gy: 0, quer: false, guete: 1, decke: 1, mittel: 0.016, vorher: null, fest: false, langsam: 0, schnell: 0 };
  const bild = { ok: false, prog: {}, tex: {}, raumFuer: "" };
  const GLASUREN = 3;             // so viele Glasuren sind zugleich in Arbeit
  const RING = 60, SAEULE = 108;  // das Netz der Gefässe: rundum, der Länge nach

  const KOPF = "#version 300 es\nprecision highp float;\nprecision highp int;\n";
  const VS_TOPF = `${KOPF}
    layout(location=0) in vec2 aE;
    uniform vec4 uR[39];
    uniform float uH, uRot, uOffen, uOval;
    uniform vec4 uOrt;
    uniform vec2 uFl, uBieg;
    uniform float uKipp;
    out vec3 vN; out vec4 vT; out float vInnen;
    float roh(int i){ return uR[i >> 2][i & 3]; }
    float weite(float y){ float u = clamp(y / 0.025, 0.0, 150.0); float f = floor(u); int i = int(f); return mix(roh(i), roh(i + 1), u - f); }
    float glatt(float y){ return (weite(y - 0.03) + weite(y) * 2.0 + weite(min(uH, y + 0.03))) * 0.25; }
    void main(){
      float a = aE.x * 6.2831853, v = aE.y, D = 0.055;
      float y, r, nr = 1.0, ny = 0.0, innen = 0.0;
      if (v <= 1.0) {
        y = v * uH; r = glatt(y);
        ny = -(weite(min(uH, y + 0.045)) - weite(max(0.0, y - 0.045))) / (min(uH, y + 0.045) - max(0.0, y - 0.045));
      } else if (v < 1.2) {
        float w = (v - 1.0) / 0.2 * 3.14159;
        r = glatt(uH) - D * 0.5 + cos(w) * D * 0.5; y = uH + sin(w) * D * 0.5;
        nr = cos(w); ny = sin(w); innen = 0.02;
      } else {
        float t = (v - 1.2) / 0.8, rr = glatt(uH) - D;
        float yo = mix(uH, max(0.12, uH - 1.7), t), ro = min(rr * (1.0 + 0.5 * t), glatt(yo) - D) * (1.0 - smoothstep(0.86, 1.0, t));
        float rc = rr * (1.0 - t), yc = uH + 0.1 * (1.0 - (rc / rr) * (rc / rr));
        y = mix(yc, yo, uOffen); r = mix(rc, ro, uOffen);
        nr = mix(0.5 * (1.0 - t), -1.0, uOffen); ny = mix(1.0, 0.25, uOffen); innen = mix(0.02, 0.1 + 0.9 * t, uOffen);
      }
      float u = aE.x + uRot;
      r *= 1.0 + uOval * cos(12.566 * aE.x + 6.2831853 * uRot) * min(1.0, y * 0.6);
      vec3 P = vec3(r * cos(a), y, r * sin(a));
      float yy = y / 2.4;
      P.xz += uBieg * yy * (0.35 + 0.65 * yy);
      vec3 N = normalize(vec3(nr * cos(a), ny, nr * sin(a)));
      float ck = cos(uKipp), sk = sin(uKipp);
      P.xy = vec2(P.x * ck - (P.y - uH * 0.5) * sk, P.x * sk + (P.y - uH * 0.5) * ck + uH * 0.5);
      N.xy = vec2(N.x * ck - N.y * sk, N.x * sk + N.y * ck);
      vN = vec3(N.x, N.y * ${COS} - N.z * ${SIN}, N.y * ${SIN} + N.z * ${COS});
      vT = vec4(u, y, y / uH, r); vInnen = innen;
      vec2 p = uOrt.xy + vec2(P.x, -(P.y * ${COS} - P.z * ${SIN})) * uOrt.z;
      gl_Position = vec4(p.x / uFl.x * 2.0 - 1.0, 1.0 - p.y / uFl.y * 2.0, -(P.z * ${COS} + P.y * ${SIN}) * 0.12, 1.0);
    }`;
  const FS_TOPF = `${KOPF}
    in vec3 vN; in vec4 vT; in float vInnen;
    uniform sampler2D uGlasur, uRausch;
    uniform vec3 uSonne, uUmg, uLampe, uTon;
    uniform float uTrocken, uGlut, uFront, uFeucht, uGold, uZeit;
    out vec4 aus;
    float fenster(vec3 N){
      vec2 r = 2.0 * N.z * N.xy;
      vec2 d = (r - vec2(-0.66, -0.1)) / vec2(0.17, 0.62);
      float k = smoothstep(1.0, 0.8, abs(d.x)) * smoothstep(1.0, 0.86, abs(d.y));
      k *= 1.0 - 0.8 * smoothstep(0.16, 0.06, abs(d.x)) ;
      k *= 1.0 - 0.8 * smoothstep(0.09, 0.03, abs(abs(d.y - 0.02) - 0.34));
      vec2 e = (r - vec2(0.8, -0.05)) / vec2(0.1, 0.7);
      return k + 0.22 * smoothstep(1.0, 0.2, abs(e.x)) * smoothstep(1.0, 0.6, abs(e.y));
    }
    void main(){
      float tu = vT.x, y = vT.y;
      vec4 n1 = texture(uRausch, vec2(tu, y * 0.31));
      vec4 n2 = texture(uRausch, vec2(tu * 3.0, y * 0.9 + 0.37));
      vec3 N = normalize(vN);
      float n = texture(uRausch, vec2(tu * 2.0, 0.61)).b;
      float yF = uFront + (n - 0.5) * 0.55 + (n2.g - 0.5) * 0.06;
      float gl0 = smoothstep(yF - 0.008, yF + 0.008, y);
      float wulst = gl0 * (1.0 - smoothstep(yF, yF + 0.09, y));
      float nass = smoothstep(uTrocken - 0.03, uTrocken + 0.05, y + (n1.r - 0.5) * 0.16) * uFeucht;
      // Fingerrillen: ein Gewinde, das sich mitdreht.
      float ph = 6.2831853 * (y * 8.5 - tu + (n1.b - 0.5) * 0.3);
      float ri = cos(ph), fein = sin(6.2831853 * (y * 37.0 - tu * 2.0 + n1.b * 0.9));
      float tief = (1.0 - gl0) * (1.0 - smoothstep(0.0, 0.05, vInnen) * 0.7);
      N = normalize(N + vec3(0.0, 1.0, 0.0) * ((ri * 0.2 + fein * 0.07) * tief + wulst * 0.6 * (1.0 - smoothstep(yF, yF + 0.05, y) * 2.0)) + vec3((n2.r - 0.5) * 0.07 * tief, 0.0, 0.0));
      vec3 L = normalize(vec3(-0.68, 0.42, 0.6));
      float nl = max(0.0, (dot(N, L) + 0.18) / 1.18);
      float kante = pow(1.0 - clamp(N.z, 0.0, 1.0), 3.0);
      vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
      float f = fenster(N), nh = max(0.0, dot(N, H));
      vec3 umg = uUmg * (0.62 + 0.38 * N.y + 0.25 * N.x) + uSonne * 0.1 * (0.5 - 0.5 * N.y);
      float la = max(0.0, dot(N, normalize(vec3(0.55, 0.5, 0.65))));
      vec3 licht = umg + uSonne * nl + uLampe * la;
      // Der Ton: nass dunkel und spiegelnd, trocken hell und stumpf.
      vec3 roh = mix(uTon, vec3(0.62, 0.25, 0.1), 0.42);
      vec3 c = mix(uTon * 1.1 + 0.16, roh * (0.42 + 0.3 * roh), nass) * (0.94 + 0.12 * n2.g) * (1.0 + 0.1 * sin(ph + 0.8) * tief);
      c = c * licht;
      vec3 spiegel = (uSonne * 0.9 + uUmg * 0.9 + uLampe * 0.5);
      c += spiegel * nass * (f * 0.5 + pow(nh, 60.0) * 0.6 + kante * 0.3);
      c += uSonne * (1.0 - nass) * pow(nh, 9.0) * 0.05;
      // Die Glasur.
      if (gl0 > 0.001) {
        vec4 g = texture(uGlasur, vec2(tu, 1.0 - clamp(vT.z, 0.0, 1.0)));
        float metall = clamp((1.0 - g.a) * 2.2, 0.0, 1.0);
        vec3 q = g.rgb * g.rgb;
        vec3 m = q * licht * 1.06 + spiegel * (f * 0.85 + pow(nh, 90.0) * 0.8 + kante * 0.4);
        float hz = 0.5 + 0.5 * sin(3.0 * N.y + 5.0 * N.x + 0.6);
        vec3 au = vec3(1.0, 0.72, 0.28) * (0.2 + 0.55 * hz * hz + 0.7 * nl) * (uSonne * 0.7 + uUmg + uLampe * 0.8) + vec3(1.0, 0.86, 0.5) * spiegel * (f * 1.5 + pow(nh, 24.0));
        m = mix(m, au, max(metall, uGold * (1.0 - smoothstep(0.02, 0.0, abs(vT.z - 0.5) - 0.47))));
        m += spiegel * wulst * 0.25;
        c = mix(c, m, gl0);
      }
      // Innen wird es dunkel.
      c *= mix(1.0, 0.12, smoothstep(0.02, 0.7, vInnen));
      c *= 0.55 + 0.45 * smoothstep(0.0, 0.3, y);
      // Die Glut.
      float h = uGlut * (0.7 + 0.6 * n2.b) * (1.0 - 0.5 * gl0);
      c = mix(c, c * 0.35, min(1.0, h));
      float heiss = h * (0.42 + 0.45 * n2.b + 0.35 * n1.r) * (0.35 + 0.75 * N.z);
      c += vec3(1.0, 0.19, 0.03) * h * 0.95 + vec3(1.0, 0.52, 0.12) * heiss * heiss * 1.15;
      c = c * (1.0 + c * 0.12) / (1.0 + c * 0.42);
      aus = vec4(sqrt(max(c, 0.0)), 1.0);
    }`;
  // Die Werkstatt: ein gemaltes Bild (Farbe der Dinge; durchsichtig ist es
  // dort, wo man hinaussieht) mal das Licht der Stunde.
  const VS_VOLL = `${KOPF}
    out vec2 vU;
    void main(){ vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); vU = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5); gl_Position = vec4(p, 0.999, 1.0); }`;
  const FS_RAUM = `${KOPF}
    in vec2 vU;
    uniform sampler2D uWand, uLicht, uRausch;
    uniform vec3 uSonne, uUmg, uLampe, uHimO, uHimU, uMeer, uGlanz;
    uniform vec4 uFen;
    uniform vec2 uWander, uFl, uGest;
    uniform float uZeit, uDunst, uBlitz;
    out vec4 aus;
    void main(){
      vec4 w = texture(uWand, vU);
      vec3 l = texture(uLicht, vU + uWander).rgb;
      float la = texture(uLicht, vU).b;
      vec3 c = vec3(0.0);
      if (w.a > 0.003) {
        vec3 al = w.rgb * w.rgb;
        c = al * (uUmg * (0.8 + 0.5 * l.g) + uSonne * l.r * 1.5 + uLampe * la * 1.7 + uBlitz * vec3(1.0, 0.45, 0.15));
      }
      if (w.a < 0.997) {
        // Draussen: Himmel, Meer, die Sonne und ihr Glitzern.
        vec2 p = (vU * uFl - uFen.xy) / uFen.w;
        vec2 so = uGest;
        float d = length((p - so) * vec2(1.0, 1.0));
        vec3 h = mix(uHimU, uHimO, smoothstep(0.1, -1.15, p.y)) + uGlanz * (exp(-d * d * 90.0) * 1.8 + exp(-d * 4.2) * 0.42);
        if (p.y > 0.0) {
          float t = p.y;
          float tief = log(0.05 + t);
          float w1 = texture(uRausch, vec2(p.x * 0.17 / (0.2 + t) + uZeit * 0.004, tief * 1.7 + uZeit * 0.021)).g;
          float w2 = texture(uRausch, vec2(p.x * 0.26 / (0.2 + t) - uZeit * 0.006, tief * 2.6 + uZeit * 0.034)).g;
          float wl = w1 + w2 - 1.0;
          float gz = smoothstep(0.1, 0.42, wl) * exp(-abs(p.x - so.x) * (7.0 - 4.0 * min(1.0, t)));
          h = mix(uHimU * 0.42 + uMeer * 0.7, uMeer, smoothstep(0.0, 0.5, t)) * (1.0 + 0.22 * wl) + uGlanz * gz * 1.7;
        }
        c = mix(h, c, w.a);
      }
      c += uSonne * l.g * uDunst * (0.3 + 0.7 * w.a) + uLampe * la * la * 0.16;
      c = c * (1.0 + c * 0.12) / (1.0 + c * 0.42);
      aus = vec4(sqrt(max(c, 0.0)), 1.0);
    }`;
  // Die Scheibe: gedrehtes Metall mit Schlieren von Ton. Der Glanz steht
  // still, die Schlieren drehen sich.
  const VS_SCHEIBE = `${KOPF}
    uniform vec4 uOrt; uniform vec2 uFl; out vec2 vP;
    void main(){ vec2 e = vec2(gl_VertexID == 1 || gl_VertexID == 2 || gl_VertexID == 4 ? 1.0 : -1.0, gl_VertexID == 2 || gl_VertexID == 4 || gl_VertexID == 5 ? 1.0 : -1.0);
      vP = vec2(e.x * 1.78, e.y * 0.45 - 0.06); vec2 p = uOrt.xy + vec2(vP.x, -vP.y) * uOrt.z;
      gl_Position = vec4(p.x / uFl.x * 2.0 - 1.0, 1.0 - p.y / uFl.y * 2.0, 0.9, 1.0); }`;
  const FS_SCHEIBE = `${KOPF}
    in vec2 vP; uniform sampler2D uRausch; uniform vec3 uSonne, uUmg, uLampe, uTon; uniform float uRot, uFuss, uMitte, uPx; out vec4 aus;
    void main(){
      vec2 p = vec2(vP.x, vP.y / ${SIN});
      float r = length(p), R = 1.6, a = 0.0;
      vec3 c = vec3(0.0);
      float w = atan(-p.y, p.x) / 6.2831853;
      if (r < R) {
        float tu = w + uRot;
        vec4 n = texture(uRausch, vec2(tu * 2.0, r * 0.42));
        float ring = sin(r * 150.0) * 0.5 + 0.5, stufe = smoothstep(0.012, 0.0, abs(fract(r * 3.1) - 0.5) - 0.47);
        vec3 al = mix(vec3(0.2, 0.17, 0.15), vec3(0.32, 0.27, 0.23), ring * 0.5) * (1.0 - 0.35 * stufe);
        float an = pow(abs(cos((w - 0.62) * 6.2831853)), 26.0) + 0.5 * pow(abs(cos((w - 0.18) * 6.2831853)), 40.0);
        float ton = smoothstep(0.5, 0.72, n.r * 0.7 + 0.42 * smoothstep(1.5, uFuss + 0.1, r));
        c = al * (uUmg * 1.1 + uSonne * 0.8 + uLampe * 0.7) + an * (uSonne * 0.75 + uUmg * 0.5 + uLampe * 0.35) * (0.55 + 0.45 * ring) * (1.0 - 0.6 * ton);
        vec3 schl = uTon * 0.8 * (uUmg + uSonne * 0.75 + uLampe * 0.6) + smoothstep(0.55, 0.9, n.g) * an * uSonne * 0.7;
        c = mix(c, schl, ton * 0.85);
        float rf = length(p - vec2(uMitte, 0.0));
        c *= mix(1.0, 0.28, exp(-max(0.0, rf - uFuss) * 5.0));
        c += (uSonne * 0.8 + uUmg) * smoothstep(0.03, 0.0, R - r) * 0.5;
        a = smoothstep(R, R - 0.02, r);
      } else {
        // Der Rand der Scheibe und ihr Schatten in der Wanne.
        vec2 q = vec2(vP.x, (vP.y + 0.085) / ${SIN});
        float s = length(q);
        if (s < R && vP.y < 0.0) { float nx = vP.x / R; c = vec3(0.24, 0.19, 0.16) * (uUmg + uSonne * max(0.0, 0.55 - nx) * 1.3 + uLampe * max(0.0, 0.4 + nx) * 0.8) * (0.7 + 0.3 * sin(atan(q.x, -q.y) * 90.0 + uRot * 565.0)); a = 1.0; }
        else { vec2 t = vec2(vP.x, (vP.y + 0.13) / ${SIN}); a = 0.62 * smoothstep(1.78, 1.5, length(t)); c = vec3(0.0); aus = vec4(0.0, 0.0, 0.0, a); return; }
      }
      c = c * (1.0 + c * 0.12) / (1.0 + c * 0.42);
      aus = vec4(sqrt(max(c, 0.0)) * a, a);
    }`;
  // Der Umriss: ein Gefäss aus Licht hinter dem Ton (x: Höhe, y: Weite,
  // z: quer zur Linie, w: 0 Fläche, 1 Linie).
  const VS_LINIE = `${KOPF}
    layout(location=0) in vec4 aL; uniform vec4 uOrt; uniform vec2 uFl; uniform float uSeite, uBreit; layout(location=1) in vec2 aN; out vec4 vL; out float vY;
    void main(){ vec2 P = vec2(aL.y * (aL.w < 0.5 ? aL.z : 1.0), aL.x); if (aL.w > 0.5) P += aN * aL.z * uBreit; P.x *= uSeite;
      vec2 p = uOrt.xy + vec2(P.x, -P.y * ${COS}) * uOrt.z; vL = aL; vY = aL.x;
      gl_Position = vec4(p.x / uFl.x * 2.0 - 1.0, 1.0 - p.y / uFl.y * 2.0, 0.5, 1.0); }`;
  const FS_LINIE = `${KOPF}
    in vec4 vL; in float vY; uniform vec3 uFarbe; uniform vec4 uSicht; uniform float uH, uZeit, uKern; out vec4 aus;
    void main(){
      float a;
      if (vL.w < 0.5) { float u = abs(vL.z); a = 0.035 + 0.3 * pow(u, 9.0) + 0.05 * smoothstep(0.75, 0.62, abs(vL.z + 0.55) * 4.0); a *= 0.9; }
      else { float d = abs(vL.z); a = smoothstep(uKern + 0.06, uKern, d) + 0.42 * exp(-d * d * 9.0) * (1.0 - d); }
      a *= uSicht.x * mix(uSicht.y, 1.0, smoothstep(uH - 0.02, uH + 0.03, vY));
      a *= 1.0 - smoothstep(uSicht.z - 0.32, uSicht.z, vY);
      a *= smoothstep(uSicht.w - 0.25, uSicht.w - 0.4, vY);
      aus = vec4(uFarbe * a, a * 0.55);
    }`;
  // Bildchen: Spritzer, Flammen, Funken, Scherben, die Katze, Zahlen, das Regal.
  const VS_BILD = `${KOPF}
    layout(location=0) in vec2 aP; layout(location=1) in vec2 aU; layout(location=2) in vec4 aC; layout(location=3) in float aA; uniform vec2 uFl; out vec2 vU; out vec4 vC; out float vA;
    void main(){ vU = aU; vC = aC; vA = aA; gl_Position = vec4(aP.x / uFl.x * 2.0 - 1.0, 1.0 - aP.y / uFl.y * 2.0, 0.0, 1.0); }`;
  const FS_BILD = `${KOPF}
    in vec2 vU; in vec4 vC; in float vA; uniform sampler2D uT; out vec4 aus;
    void main(){ vec4 t = texture(uT, vU); aus = vec4(t.rgb * vC.rgb * vC.a, t.a * vC.a * (1.0 - vA)); }`;

  function programm(vs, fs) {
    const p = gl.createProgram();
    for (const [art, q] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(art);
      gl.shaderSource(s, q); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`Töpferscheibe, Schattierer: ${gl.getShaderInfoLog(s)}`);
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`Töpferscheibe, Programm: ${gl.getProgramInfoLog(p)}`);
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i += 1) { const a = gl.getActiveUniform(p, i), name = a.name.replace(/\[0\]$/, ""); u[name] = gl.getUniformLocation(p, a.name); }
    return { p, u };
  }
  function texturNeu(quelle, { breit = 0, hoch = 0, wieder = false, stufen = false, voraus = false } = {}) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, voraus);
    if (quelle) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, quelle);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, breit, hoch, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, stufen ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wieder ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wieder === true ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    if (stufen && quelle) gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  }

  const STAPEL_N = 420, STAPEL_B = 24;
  const stapel = { vao: null, vbo: null, n: 0, buf: new ArrayBuffer(STAPEL_N * 4 * STAPEL_B), f: null, u8: null };
  stapel.f = new Float32Array(stapel.buf); stapel.u8 = new Uint8Array(stapel.buf);
  const FACH = 192, FACH_H = 240, FAECHER_X = 10, FAECHER_Y = 5;   // das Regal als Bildbogen

  function grafikBauen() {
    bild.ok = false;
    bild.tex = {};
    bild.prog = { topf: programm(VS_TOPF, FS_TOPF), raum: programm(VS_VOLL, FS_RAUM), scheibe: programm(VS_SCHEIBE, FS_SCHEIBE), linie: programm(VS_LINIE, FS_LINIE), bild: programm(VS_BILD, FS_BILD) };
    // Das Netz der Gefässe.
    const e = [], idx = [], LIPPE = 6, INNEN = 18, zeilen = SAEULE + LIPPE + INNEN;
    for (let j = 0; j <= zeilen; j += 1) {
      const v = j <= SAEULE ? j / SAEULE : j <= SAEULE + LIPPE ? 1 + (0.2 * (j - SAEULE)) / LIPPE : 1.2 + (0.8 * (j - SAEULE - LIPPE)) / INNEN;
      for (let i = 0; i <= RING; i += 1) e.push(i / RING, v === 1.2 ? 1.2001 : v);
    }
    for (let j = 0; j < zeilen; j += 1) for (let i = 0; i < RING; i += 1) { const a = j * (RING + 1) + i, b = a + 1, c = a + RING + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    bild.topf = { vao: gl.createVertexArray(), n: idx.length };
    gl.bindVertexArray(bild.topf.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(e), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    // Umriss und Abweichungsstreifen.
    for (const n of ["linie", "streif"]) {
      const o = { vao: gl.createVertexArray(), vbo: gl.createBuffer(), nF: 0, nL: 0 };
      gl.bindVertexArray(o.vao); gl.bindBuffer(gl.ARRAY_BUFFER, o.vbo); gl.bufferData(gl.ARRAY_BUFFER, 24 * 2000, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 24, 16);
      bild[n] = o;
    }
    // Der Stapel der Bildchen.
    stapel.vao = gl.createVertexArray(); stapel.vbo = gl.createBuffer();
    const l = new Uint16Array(STAPEL_N * 6);
    for (let i = 0; i < STAPEL_N; i += 1) l.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    gl.bindVertexArray(stapel.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, stapel.vbo); gl.bufferData(gl.ARRAY_BUFFER, stapel.buf.byteLength, gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, l, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, STAPEL_B, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, STAPEL_B, 8);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, STAPEL_B, 16);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.UNSIGNED_BYTE, true, STAPEL_B, 20);
    bild.leer = gl.createVertexArray();
    gl.bindVertexArray(null);
    // Die Bilder.
    bild.tex.rausch = texturNeu(rauschMalen(), { wieder: true, stufen: true });
    bild.tex.atlas = texturNeu(atlasMalen(), { stufen: true, voraus: true });
    bild.tex.glasur = [];
    for (let i = 0; i < GLASUREN; i += 1) bild.tex.glasur.push(texturNeu(null, { breit: GL_B, hoch: GL_H, wieder: "x", stufen: true }));
    bild.tex.regal = texturNeu(null, { breit: FACH * FAECHER_X, hoch: FACH_H * FAECHER_Y });
    bild.fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, bild.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, bild.tex.regal, 0);
    const tiefe = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, tiefe); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, FACH * FAECHER_X, FACH_H * FAECHER_Y);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, tiefe);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    bild.raumFuer = "";
    bild.ok = true;
  }
  function grafikStarten() {
    canvas = document.createElement("canvas");
    canvas.className = "toe-canvas";
    canvas.setAttribute("aria-hidden", "true");
    try {
      gl = /[?&]ohnegl\b/.test(window.location.search) ? null : canvas.getContext("webgl2", { antialias: true, alpha: false, depth: true, powerPreference: "high-performance" });
      if (gl) grafikBauen();
    } catch (fehler) {
      console.warn(fehler);
      bild.ok = false;
    }
    canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); bild.ok = false; });
    canvas.addEventListener("webglcontextrestored", () => {
      try {
        grafikBauen(); view.cssW = 0; messen();
        glasurAuftrag = null;
        for (const V of state.flug) { glasurBeginnen(V.F.T); glasurAlles(); }
        if (state.S) { formNeu(state.S.T); glasurVoraus(); }
        // Das Regal brennt nach, ein Gefäss je Bild (nachBrennen).
        for (const R of state.regal) R.da = false;
      } catch (fehler) { console.warn(fehler); }
    });
  }

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  function buildPlatz() {
    const platz = shell.el("div", "toe-platz");
    feld = shell.el("div", "toe-feld");
    if (!canvas) grafikStarten();
    hinweisEl = shell.el("p", "toe-hinweis", "");
    hinweisEl.setAttribute("aria-live", "polite");
    feld.append(canvas, hinweisEl);
    platz.append(feld);
    return platz;
  }

  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight);
    const dpr = shellApi.bildpunkte(cssW, cssH, 2);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr) return;
    view.cssW = cssW; view.cssH = cssH; view.dpr = dpr;
    view.quer = cssW > cssH * 1.05;
    // Hochkant liegt die Leiste mit den Knöpfen über dem Bild.
    const leiste = host.querySelector(".cm-bar")?.getBoundingClientRect(), ueber = leiste ? leiste.bottom - feld.getBoundingClientRect().top : 0;
    view.kopf = ueber > 4 ? ueber + 42 : 0;
    // Hochkant füllt die Scheibe die Breite; quer steht sie in der Mitte,
    // links die Tür zum Meer, rechts das Regal.
    view.s = Math.min(cssW / 3.72, cssH / (view.quer ? 5.15 : 6.1));
    view.mx = cssW / 2; view.gy = cssH - view.s * (view.quer ? 0.86 : 1.02);
    view.pw = Math.max(2, Math.round(cssW * dpr * view.guete)); view.ph = Math.max(2, Math.round(cssH * dpr * view.guete));
    if (canvas.width !== view.pw) canvas.width = view.pw;
    if (canvas.height !== view.ph) canvas.height = view.ph;
    raumBauen();
  }
  // Flüssig geht vor scharf: Kommen die Bilder zu langsam, wird mit weniger
  // Bildpunkten gezeichnet – und wieder mit mehr, wenn lange Luft war.
  function gueteTakt(sekunden) {
    if (view.fest || !bild.ok) return;
    if (sekunden < 0.2) view.mittel += (sekunden - view.mittel) * 0.08;
    if (view.vorher && view.mittel < view.vorher.mittel * 0.85) view.vorher = null;
    if (sekunden > 0.027) view.langsam += Math.min(sekunden, 0.1); else view.langsam = Math.max(0, view.langsam - sekunden * 0.5);
    if (sekunden < 0.0185) view.schnell += sekunden; else view.schnell = 0;
    let neu = view.guete;
    if (view.langsam > 1.2) {
      if (view.vorher && view.mittel > view.vorher.mittel * 0.92) {
        // Kleiner half nichts: Etwas anderes hält die Bilder auf (etwa der
        // Stromsparmodus mit 30 Bildern je Sekunde). Dann lieber scharf.
        neu = view.vorher.guete; view.fest = true;
      } else {
        view.vorher = { guete: view.guete, mittel: view.mittel };
        neu = Math.max(0.42, view.guete - (view.mittel > 0.045 ? 0.25 : 0.15));
        // Was sich eben als zu viel erwies, wird nicht noch einmal versucht.
        view.decke = Math.min(view.decke, view.guete - 0.05);
      }
    } else if (view.schnell > 8) neu = Math.min(1, view.guete + 0.1);
    if (neu > view.decke && !view.fest) neu = view.guete;
    if (neu === view.guete) { if (view.langsam > 1.2) view.langsam = 0; return; }
    view.guete = neu; view.langsam = 0; view.schnell = 0; view.cssW = 0;
  }

  // Das Licht der Stunde: Morgen, Mittag, Nachmittag, goldene Stunde,
  // Dämmerung, Nacht. Farben als Licht (dürfen über 1 gehen).
  const STUNDEN = [
    { t: 0, sonne: [1.6, 1.16, 0.74], umg: [0.38, 0.45, 0.51], lampe: [0, 0, 0], himO: [0.1, 0.36, 0.72], himU: [0.95, 0.68, 0.46], meer: [0.01, 0.27, 0.42], glanz: [1.1, 0.75, 0.4], so: [-0.12, -0.42] },
    { t: 0.24, sonne: [1.9, 1.62, 1.22], umg: [0.4, 0.5, 0.56], lampe: [0, 0, 0], himO: [0.08, 0.36, 0.78], himU: [0.42, 0.72, 0.92], meer: [0.01, 0.27, 0.44], glanz: [0.8, 0.8, 0.7], so: [0.1, -1.3] },
    { t: 0.46, sonne: [2.0, 1.36, 0.76], umg: [0.36, 0.41, 0.47], lampe: [0, 0, 0], himO: [0.12, 0.36, 0.68], himU: [0.95, 0.8, 0.58], meer: [0.04, 0.27, 0.4], glanz: [1.3, 0.95, 0.5], so: [0.16, -0.62] },
    { t: 0.64, sonne: [2.1, 0.92, 0.34], umg: [0.27, 0.27, 0.4], lampe: [0.12, 0.07, 0.03], himO: [0.24, 0.22, 0.5], himU: [1.25, 0.56, 0.2], meer: [0.2, 0.18, 0.32], glanz: [2.0, 0.8, 0.25], so: [0.18, -0.13] },
    { t: 0.8, sonne: [0.62, 0.26, 0.3], umg: [0.2, 0.19, 0.38], lampe: [0.75, 0.42, 0.16], himO: [0.09, 0.08, 0.3], himU: [0.75, 0.27, 0.36], meer: [0.09, 0.08, 0.24], glanz: [0.5, 0.2, 0.2], so: [0.2, 0.05] },
    { t: 1, sonne: [0.1, 0.16, 0.32], umg: [0.1, 0.14, 0.29], lampe: [1.35, 0.76, 0.3], himO: [0.012, 0.025, 0.1], himU: [0.06, 0.12, 0.26], meer: [0.015, 0.04, 0.11], glanz: [0.5, 0.6, 0.75], so: [-0.1, -0.5] },
  ];
  const licht = { sonne: [0, 0, 0], umg: [0, 0, 0], lampe: [0, 0, 0], himO: [0, 0, 0], himU: [0, 0, 0], meer: [0, 0, 0], glanz: [0, 0, 0], so: [0, 0] };
  function lichtMischen(t) {
    let i = 0;
    while (i < STUNDEN.length - 2 && t > STUNDEN[i + 1].t) i += 1;
    const a = STUNDEN[i], b = STUNDEN[i + 1], f = clamp((t - a.t) / (b.t - a.t), 0, 1);
    for (const n in licht) for (let j = 0; j < licht[n].length; j += 1) licht[n][j] = lerp(a[n][j], b[n][j], f);
    // Die Lampe flackert ein wenig.
    const fl = 1 + 0.05 * Math.sin(state.zeit * 9.1) * Math.sin(state.zeit * 5.3);
    for (let j = 0; j < 3; j += 1) licht.lampe[j] *= fl;
  }

  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  let prog = null;
  function nimm(p) { if (prog !== p) { gl.useProgram(p.p); prog = p; } return p.u; }
  function textur(ort, t, wo) { gl.activeTexture(gl.TEXTURE0 + ort); gl.bindTexture(gl.TEXTURE_2D, t); if (wo) gl.uniform1i(wo, ort); }

  function maleRaum(blitz) {
    const u = nimm(bild.prog.raum), F = bild.fenster;
    textur(0, bild.tex.wand, u.uWand); textur(1, bild.tex.licht, u.uLicht); textur(2, bild.tex.rausch, u.uRausch);
    gl.uniform3fv(u.uSonne, licht.sonne); gl.uniform3fv(u.uUmg, licht.umg); gl.uniform3fv(u.uLampe, licht.lampe);
    gl.uniform3fv(u.uHimO, licht.himO); gl.uniform3fv(u.uHimU, licht.himU); gl.uniform3fv(u.uMeer, licht.meer); gl.uniform3fv(u.uGlanz, licht.glanz);
    gl.uniform4f(u.uFen, F.x, F.horizont, 0, F.gross); gl.uniform2f(u.uFl, view.cssW, view.cssH); gl.uniform2f(u.uGest, licht.so[0], licht.so[1]);
    gl.uniform2f(u.uWander, (state.tag - 0.3) * 0.1, (0.3 - state.tag) * 0.09);
    gl.uniform1f(u.uZeit, state.zeit % 1000); gl.uniform1f(u.uDunst, 0.2 + 0.03 * Math.sin(state.zeit * 0.7)); gl.uniform1f(u.uBlitz, blitz);
    gl.bindVertexArray(bild.leer);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  const reihe = new Float32Array(39 * 4);
  // Ein Gefäss: r Weiten, h Höhe, o { x, y, s } (Fuss in CSS-Pixeln), dazu
  // was gerade mit ihm geschieht.
  const TOPF0 = { rot: 0, offen: 1, oval: 0, bx: 0, bz: 0, kipp: 0, trocken: 0, glut: 0, front: 99, feucht: 1, gold: 0, ton: [0.62, 0.3, 0.15] };
  function maleTopf(r, h, x, y, s, o, slot, breit = view.cssW, hoch = view.cssH) {
    const u = nimm(bild.prog.topf);
    for (let i = 0; i < 152; i += 1) reihe[i] = r[i];
    const letzte = r[Math.min(151, Math.max(0, Math.round(h / K.DY)))];
    for (let i = Math.round(h / K.DY) + 1; i < 156; i += 1) reihe[i] = letzte;
    gl.uniform4fv(u.uR, reihe);
    gl.uniform1f(u.uH, h); gl.uniform1f(u.uRot, o.rot % 1); gl.uniform1f(u.uOffen, o.offen); gl.uniform1f(u.uOval, o.oval);
    gl.uniform4f(u.uOrt, x, y, s, 0); gl.uniform2f(u.uFl, breit, hoch); gl.uniform2f(u.uBieg, o.bx, o.bz); gl.uniform1f(u.uKipp, o.kipp);
    gl.uniform3fv(u.uSonne, o.neutral ? NEUTRAL[0] : licht.sonne); gl.uniform3fv(u.uUmg, o.neutral ? NEUTRAL[1] : licht.umg); gl.uniform3fv(u.uLampe, o.neutral ? NEUTRAL[2] : licht.lampe);
    gl.uniform3fv(u.uTon, o.ton);
    gl.uniform1f(u.uTrocken, o.trocken); gl.uniform1f(u.uGlut, o.glut); gl.uniform1f(u.uFront, o.front); gl.uniform1f(u.uFeucht, o.feucht); gl.uniform1f(u.uGold, o.gold); gl.uniform1f(u.uZeit, state.zeit % 1000);
    textur(0, bild.tex.glasur[slot], u.uGlasur); textur(1, bild.tex.rausch, u.uRausch);
    gl.bindVertexArray(bild.topf.vao);
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, bild.topf.n, gl.UNSIGNED_SHORT, 0);
    gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND);
  }
  const NEUTRAL = [[1.45, 1.2, 0.95], [0.42, 0.5, 0.58], [0.1, 0.06, 0.03]];

  function maleScheibe(fuss) {
    const u = nimm(bild.prog.scheibe);
    gl.uniform4f(u.uOrt, view.mx + bild.rx, view.gy + bild.ry, view.s, 0); gl.uniform2f(u.uFl, view.cssW, view.cssH);
    gl.uniform3fv(u.uSonne, licht.sonne); gl.uniform3fv(u.uUmg, licht.umg); gl.uniform3fv(u.uLampe, licht.lampe); gl.uniform3fv(u.uTon, state.S.T ? tonFarbe(state.S.T) : TOPF0.ton);
    gl.uniform1f(u.uRot, state.dreh % 1); gl.uniform1f(u.uFuss, fuss); gl.uniform1f(u.uMitte, bild.mitte);
    textur(1, bild.tex.rausch, u.uRausch);
    gl.bindVertexArray(bild.leer);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  // Der Umriss einer Bestellung als Netz: die Fläche dazwischen (ein Gefäss
  // aus Glas) und die Linie. Nur neu, wenn ein neues Gefäss kommt.
  const linienPuffer = new Float32Array(6 * 700);
  function formNeu(T) {
    if (!bild.ok) return;
    const L = linienPuffer, n = Math.floor(T.H / 0.05) + 1;
    let k = 0;
    const p = (a, b, c, d, e, f) => { L[k] = a; L[k + 1] = b; L[k + 2] = c; L[k + 3] = d; L[k + 4] = e; L[k + 5] = f; k += 6; };
    const y0 = 0.02;
    for (let i = 0; i <= n; i += 1) { const y = Math.min(T.H, y0 + i * 0.05), r = kern.sollBei(T, y); p(y, r, -1, 0, 0, 0); p(y, r, 1, 0, 0, 0); }
    bild.linie.nF = k / 6;
    for (let i = 0; i <= n; i += 1) {
      const y = Math.min(T.H, y0 + i * 0.05), r = kern.sollBei(T, y), d = (kern.sollBei(T, Math.min(T.H, y + 0.02)) - kern.sollBei(T, Math.max(0, y - 0.02))) / (Math.min(T.H, y + 0.02) - Math.max(0, y - 0.02)), w = Math.hypot(1, d);
      p(y, r, -1, 1, 1 / w, -d / w); p(y, r, 1, 1, 1 / w, -d / w);
    }
    bild.linie.nL = k / 6 - bild.linie.nF;
    gl.bindBuffer(gl.ARRAY_BUFFER, bild.linie.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, L.subarray(0, k));
  }
  // Die Abweichung, eben fertig: ein Band zwischen Ton und Umriss.
  function streifenBauen(F) {
    if (!bild.ok) return;
    const L = linienPuffer, T = F.T, n = Math.min(150, Math.floor(T.H / 0.025));
    let k = 0;
    for (let i = Math.round(K.H0 / K.DY); i <= n; i += 1) {
      const y = i * K.DY;
      for (const r of [F.r[i], T.R[i]]) { L[k] = y; L[k + 1] = r; L[k + 2] = 0; L[k + 3] = 1; L[k + 4] = 0; L[k + 5] = 0; k += 6; }
    }
    bild.streif.nF = k / 6;
    gl.bindBuffer(gl.ARRAY_BUFFER, bild.streif.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, L.subarray(0, k));
  }
  function maleLinie(was, x, y, s, farbe, sicht, unten, h, decke, oben, teil = 3) {
    const u = nimm(bild.prog.linie), o = bild[was];
    gl.uniform4f(u.uOrt, x, y, s, 0); gl.uniform2f(u.uFl, view.cssW, view.cssH);
    gl.uniform3fv(u.uFarbe, farbe); gl.uniform4f(u.uSicht, sicht, unten, decke, oben); gl.uniform1f(u.uH, h); gl.uniform1f(u.uZeit, state.zeit % 1000);
    const px = 11 / s; gl.uniform1f(u.uBreit, px); gl.uniform1f(u.uKern, 0.13);
    gl.bindVertexArray(o.vao);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (was === "streif") { for (const q of [-1, 1]) { gl.uniform1f(u.uSeite, q); gl.drawArrays(gl.TRIANGLE_STRIP, 0, o.nF); } return; }
    gl.uniform1f(u.uSeite, 1);
    if (teil & 1) gl.drawArrays(gl.TRIANGLE_STRIP, 0, o.nF);
    if (teil & 2) for (const q of [-1, 1]) { gl.uniform1f(u.uSeite, q); gl.drawArrays(gl.TRIANGLE_STRIP, o.nF, o.nL); }
  }

  // Bildchen sammeln und auf einen Schlag zeichnen.
  function blatt(x, y, hx, hy, w, r, g, b, a, add, u0, v0, u1, v1) {
    if (stapel.n >= STAPEL_N) return;
    const c = Math.cos(w), s = Math.sin(w), f = stapel.f, q = stapel.u8;
    for (let i = 0; i < 4; i += 1) {
      const ex = i === 0 || i === 3 ? -hx : hx, ey = i < 2 ? -hy : hy, k = (stapel.n * 4 + i) * 6, b8 = k * 4 + 16;
      f[k] = x + ex * c - ey * s; f[k + 1] = y + ex * s + ey * c; f[k + 2] = i === 0 || i === 3 ? u0 : u1; f[k + 3] = i < 2 ? v0 : v1;
      q[b8] = clamp(r, 0, 1) * 255; q[b8 + 1] = clamp(g, 0, 1) * 255; q[b8 + 2] = clamp(b, 0, 1) * 255; q[b8 + 3] = clamp(a, 0, 1) * 255; q[b8 + 4] = add ? 255 : 0;
    }
    stapel.n += 1;
  }
  function stapelMalen(t) {
    if (!stapel.n) return;
    const u = nimm(bild.prog.bild);
    gl.uniform2f(u.uFl, view.cssW, view.cssH);
    textur(0, t, u.uT);
    gl.bindVertexArray(stapel.vao); gl.bindBuffer(gl.ARRAY_BUFFER, stapel.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, stapel.u8, 0, stapel.n * 4 * STAPEL_B);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawElements(gl.TRIANGLES, stapel.n * 6, gl.UNSIGNED_SHORT, 0);
    stapel.n = 0;
  }

  // ---------------------------------------------------------------------------
  // Mit dem Pinsel: Rauschen, Bildchen, Werkstatt
  // ---------------------------------------------------------------------------
  function wuerfelVon(saat) {
    let a = saat >>> 0;
    return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function leinwand(b, h) { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(b)); c.height = Math.max(1, Math.round(h)); return c; }

  // Ein Rauschen, das sich nahtlos wiederholt: rot grob, grün fein, blau
  // dazwischen.
  let rauschBild = null;
  function rauschMalen() {
    if (rauschBild) return rauschBild;
    const N = 256, c = leinwand(N, N), q = c.getContext("2d"), d = q.createImageData(N, N), z = wuerfelVon(4711);
    const kanal = (k, netze) => {
      const summe = new Float32Array(N * N);
      let g = 0;
      for (const [m, w] of netze) {
        const l = Float32Array.from({ length: m * m }, z), f = m / N;
        g += w;
        for (let y = 0; y < N; y += 1) {
          const v = y * f, j = Math.floor(v), tv = v - j, sv = tv * tv * (3 - 2 * tv), j0 = (j % m) * m, j1 = ((j + 1) % m) * m;
          for (let x = 0; x < N; x += 1) {
            const u = x * f, i = Math.floor(u), tu = u - i, su = tu * tu * (3 - 2 * tu), i0 = i % m, i1 = (i + 1) % m;
            const a = l[j0 + i0] + (l[j0 + i1] - l[j0 + i0]) * su, b = l[j1 + i0] + (l[j1 + i1] - l[j1 + i0]) * su;
            summe[y * N + x] += (a + (b - a) * sv) * w;
          }
        }
      }
      for (let i = 0; i < N * N; i += 1) d.data[i * 4 + k] = clamp((summe[i] / g - 0.5) * 1.9 + 0.5, 0, 1) * 255;
    };
    kanal(0, [[4, 1], [8, 0.8], [16, 0.5], [64, 0.2]]); kanal(1, [[16, 0.7], [32, 1], [64, 0.9], [128, 0.6]]); kanal(2, [[8, 1], [16, 0.9], [32, 0.5]]);
    for (let i = 0; i < N * N; i += 1) d.data[i * 4 + 3] = 255;
    q.putImageData(d, 0, 0);
    rauschBild = c;
    return c;
  }
  // Dasselbe Rauschen als graues Korn zum Auflegen.
  let kornBild = null;
  function korn() {
    if (kornBild) return kornBild;
    const r = rauschMalen(), c = leinwand(256, 256), q = c.getContext("2d");
    q.drawImage(r, 0, 0);
    const d = q.getImageData(0, 0, 256, 256), z = wuerfelVon(99);
    for (let i = 0; i < d.data.length; i += 4) { const v = clamp(128 + (d.data[i + 1] - 128) * 0.9 + (z() - 0.5) * 50, 0, 255); d.data[i] = v; d.data[i + 1] = v; d.data[i + 2] = v; }
    q.putImageData(d, 0, 0);
    kornBild = c;
    return c;
  }

  // --- Der Bildbogen: 1024 × 1024 ---
  const FELD = 128;
  const B = { schein: 0, tropfen: 1, klecks: 2, klecks2: 3, scherbe: 4, scherbe2: 5, flamme: 6, flamme2: 7, flamme3: 8, stern: 9, pfote: 10, rauch: 11, ring: 12, staub: 13, krug: 14, bruch: 15, platsch: 40, platsch2: 41 };
  const UV = [];
  for (let i = 0; i < 48; i += 1) { const x = (i % 8) * FELD, y = Math.floor(i / 8) * FELD; UV.push([(x + 2) / 1024, (y + 2) / 1024, (x + FELD - 2) / 1024, (y + FELD - 2) / 1024]); }
  const KATZE_UV = {}, ZIFFER = {};
  function atlasMalen() {
    const c = leinwand(1024, 1024), q = c.getContext("2d"), z = wuerfelVon(7);
    const feld = (i, malen) => { q.save(); q.beginPath(); q.rect((i % 8) * FELD, Math.floor(i / 8) * FELD, FELD, FELD); q.clip(); q.translate((i % 8) * FELD + 64, Math.floor(i / 8) * FELD + 64); malen(); q.restore(); };
    const schein = (r, stufen) => { const g = q.createRadialGradient(0, 0, 0, 0, 0, r); for (const [p, a] of stufen) g.addColorStop(p, `rgba(255,255,255,${a})`); q.fillStyle = g; q.fillRect(-64, -64, 128, 128); };
    feld(B.schein, () => schein(60, [[0, 1], [0.18, 0.62], [0.45, 0.2], [0.75, 0.05], [1, 0]]));
    feld(B.tropfen, () => { q.fillStyle = "#fff"; q.beginPath(); q.moveTo(0, -46); q.bezierCurveTo(12, -14, 26, 4, 26, 22); q.arc(0, 22, 26, 0, Math.PI); q.bezierCurveTo(-26, 4, -12, -14, 0, -46); q.fill(); q.fillStyle = "rgba(255,255,255,1)"; });
    const klecks = (n, wild) => { q.fillStyle = "#c9c9c9"; q.beginPath(); for (let i = 0; i <= n; i += 1) { const w = (i / n) * TAU, r = 30 + wild * 0.75 * (z() - 0.4); q[i ? "lineTo" : "moveTo"](Math.cos(w) * r, Math.sin(w) * r * 0.86); } q.closePath(); q.lineJoin = "round"; q.lineWidth = 14; q.strokeStyle = "#c9c9c9"; q.stroke(); q.fill(); q.fillStyle = "rgba(255,255,255,0.9)"; q.beginPath(); q.ellipse(-12, -14, 12, 6, -0.6, 0, TAU); q.fill(); q.fillStyle = "rgba(60,60,60,0.35)"; q.beginPath(); q.ellipse(8, 20, 26, 10, -0.2, 0, TAU); q.fill(); };
    feld(B.klecks, () => klecks(11, 26)); feld(B.klecks2, () => klecks(8, 40));
    const scherbe = (p) => { q.beginPath(); p.forEach(([x, y], i) => q[i ? "lineTo" : "moveTo"](x, y)); q.closePath(); q.fillStyle = "#fff"; q.fill(); q.lineWidth = 7; q.strokeStyle = "rgba(150,95,60,0.95)"; q.beginPath(); q.moveTo(...p[0]); q.lineTo(...p[1]); q.lineTo(...p[2]); q.stroke(); };
    feld(B.scherbe, () => scherbe([[-44, 20], [-6, 46], [42, 12], [22, -40], [-26, -26]])); feld(B.scherbe2, () => scherbe([[-34, 34], [30, 30], [14, -46]]));
    const flamme = (s) => { for (let i = 0; i < 16; i += 1) { const w = 26 - i * 1.3, y = 34 - i * 5.6, x = Math.sin(i * 0.55 + s) * i * 0.95, g = q.createRadialGradient(x, y, 0, x, y, w + 8); g.addColorStop(0, `rgba(255,255,255,${0.32 - i * 0.012})`); g.addColorStop(1, "rgba(255,255,255,0)"); q.fillStyle = g; q.fillRect(-64, -64, 128, 128); } };
    feld(B.flamme, () => flamme(0)); feld(B.flamme2, () => flamme(2.2)); feld(B.flamme3, () => flamme(4.1));
    feld(B.stern, () => { schein(20, [[0, 1], [0.4, 0.5], [1, 0]]); q.fillStyle = "#fff"; for (const w of [0, Math.PI / 2]) { q.save(); q.rotate(w); q.beginPath(); q.moveTo(-60, 0); q.quadraticCurveTo(0, 1, 0, 7); q.quadraticCurveTo(0, 1, 60, 0); q.quadraticCurveTo(0, -1, 0, -7); q.quadraticCurveTo(0, -1, -60, 0); q.fill(); q.restore(); } });
    feld(B.pfote, () => { q.fillStyle = "rgba(10,12,24,0.55)"; q.beginPath(); q.arc(0, 0, 60, 0, TAU); q.fill(); q.fillStyle = "#fff"; q.beginPath(); q.moveTo(0, 0); q.bezierCurveTo(18, -4, 36, 22, 24, 34); q.bezierCurveTo(14, 42, 8, 30, 0, 30); q.bezierCurveTo(-8, 30, -14, 42, -24, 34); q.bezierCurveTo(-36, 22, -18, -4, 0, 0); q.fill(); for (const [x, y, w] of [[-32, -4, -0.5], [-13, -24, -0.15], [13, -24, 0.15], [32, -4, 0.5]]) { q.beginPath(); q.ellipse(x, y, 9.5, 14, w, 0, TAU); q.fill(); } });
    feld(B.rauch, () => { for (let i = 0; i < 26; i += 1) { const w = z() * TAU, r = z() * 30, x = Math.cos(w) * r, y = Math.sin(w) * r, g = q.createRadialGradient(x, y, 0, x, y, 28); g.addColorStop(0, "rgba(255,255,255,0.13)"); g.addColorStop(1, "rgba(255,255,255,0)"); q.fillStyle = g; q.fillRect(-64, -64, 128, 128); } });
    feld(B.ring, () => { q.strokeStyle = "rgba(255,255,255,0.25)"; q.lineWidth = 16; q.beginPath(); q.arc(0, 0, 46, 0, TAU); q.stroke(); q.strokeStyle = "#fff"; q.lineWidth = 6; q.stroke(); });
    feld(B.staub, () => schein(30, [[0, 1], [0.5, 0.75], [0.8, 0.2], [1, 0]]));
    const krug = () => { q.beginPath(); q.moveTo(-14, -48); q.lineTo(14, -48); q.bezierCurveTo(8, -30, 10, -26, 24, -12); q.bezierCurveTo(44, 8, 28, 40, 14, 48); q.lineTo(-14, 48); q.bezierCurveTo(-28, 40, -44, 8, -24, -12); q.bezierCurveTo(-10, -26, -8, -30, -14, -48); q.closePath(); };
    feld(B.krug, () => { krug(); q.fillStyle = "#fff"; q.fill(); q.lineWidth = 7; q.strokeStyle = "#fff"; q.beginPath(); q.arc(24, -18, 16, -2.2, 1.4); q.stroke(); });
    feld(B.bruch, () => { q.fillStyle = "#fff"; for (const [x, y, w, p] of [[-10, 34, 0.1, [[-26, 12], [22, 14], [16, -12], [-4, -4], [-20, -16]]], [22, 26, 0.7, [[-14, 12], [16, 10], [6, -16]]], [-30, 14, -0.6, [[-12, 14], [14, 8], [-4, -18]]], [8, -2, 0.4, [[-14, 8], [12, 12], [8, -12]]]]) { q.save(); q.translate(x, y); q.rotate(w); q.beginPath(); p.forEach(([a, b], i) => q[i ? "lineTo" : "moveTo"](a, b)); q.closePath(); q.fill(); q.restore(); } });
    // Was dem Betrachter an die Scheibe klatscht: ein runder Spritzer mit
    // Ausläufern, dick und nass.
    const platsch = () => {
      const n = 15, arme = Array.from({ length: n }, (_, i) => [(i / n) * TAU + (z() - 0.5) * 0.25, 30 + z() * z() * 24, 3 + z() * 4.5]);
      const form = (k) => { q.beginPath(); q.arc(0, 0, 29 * k, 0, TAU); q.fill(); for (const [w, l, b] of arme) { q.lineWidth = b * 1.5 * k; q.lineCap = "round"; q.beginPath(); q.moveTo(0, 0); q.lineTo(Math.cos(w) * (l - b), Math.sin(w) * (l - b)); q.stroke(); q.beginPath(); q.arc(Math.cos(w) * (l - b), Math.sin(w) * (l - b), b * k, 0, TAU); q.fill(); } };
      q.fillStyle = "#8d8d8d"; q.strokeStyle = "#8d8d8d"; form(1); q.save(); q.translate(-1.5, -2); q.fillStyle = "#cfcfcf"; q.strokeStyle = "#cfcfcf"; form(0.82); q.restore();
      q.fillStyle = "rgba(255,255,255,0.95)"; q.beginPath(); q.ellipse(-11, -13, 9, 4, -0.7, 0, TAU); q.fill(); q.beginPath(); q.arc(4, -18, 2, 0, TAU); q.fill();
    };
    feld(B.platsch, platsch); feld(B.platsch2, platsch);
    // Zahlen.
    q.textAlign = "center"; q.textBaseline = "middle"; q.font = "800 96px Georgia, 'Times New Roman', serif"; q.lineJoin = "round";
    [..."0123456789+"].forEach((s, i) => {
      const x = i * 93, y = 256;
      q.lineWidth = 14; q.strokeStyle = "rgba(28,14,10,0.85)"; q.strokeText(s, x + 46, y + 66); q.fillStyle = "#fff"; q.fillText(s, x + 46, y + 66);
      ZIFFER[s] = [(x + 1) / 1024, (y + 2) / 1024, (x + 92) / 1024, (y + 126) / 1024, q.measureText(s).width / 93];
    });
    // Die Katze: sitzt, lauert, springt, landet – schwarz, mit einem Saum Licht.
    ["sitzt", "lauert", "springt", "schlaeft"].forEach((wie, i) => {
      q.save(); q.beginPath(); q.rect(i * 256, 384, 256, 256); q.clip(); q.translate(i * 256, 384); katzeMalen(q, wie); q.restore();
      KATZE_UV[wie] = [(i * 256 + 2) / 1024, 386 / 1024, (i * 256 + 254) / 1024, 638 / 1024];
    });
    return c;
  }
  function katzeMalen(q, wie) {
    const fell = "#17131c", saum = "rgba(255,196,128,0.55)", blau = "rgba(130,170,215,0.35)";
    const umriss = (pfad, sx = 1.5, sy = 2) => { q.save(); q.fillStyle = saum; q.translate(-sx, -sy); pfad(); q.fill(); q.restore(); q.save(); q.fillStyle = blau; q.translate(sx, 0); pfad(); q.fill(); q.restore(); q.fillStyle = fell; pfad(); q.fill(); };
    const strich = (pfad, breit) => { q.lineCap = "round"; q.lineJoin = "round"; q.lineWidth = breit; q.save(); q.strokeStyle = saum; q.translate(-1.5, -2); pfad(); q.stroke(); q.restore(); q.strokeStyle = fell; pfad(); q.stroke(); };
    const auge = (x, y, w = 0, g = 1) => { q.save(); q.translate(x, y); q.rotate(w); q.fillStyle = "#d8e84a"; q.beginPath(); q.ellipse(0, 0, 7.5 * g, 6 * g, 0, 0, TAU); q.fill(); q.fillStyle = "#0a0a08"; q.beginPath(); q.ellipse(0, 0.4, 3 * g, 5.4 * g, 0, 0, TAU); q.fill(); q.fillStyle = "#fff"; q.beginPath(); q.arc(-1.6 * g, -2.2 * g, 1.5 * g, 0, TAU); q.fill(); q.restore(); };
    const kopf = (x, y, g = 1, dreh = 0) => {
      q.save(); q.translate(x, y); q.rotate(dreh); q.scale(g, g);
      umriss(() => { q.beginPath(); q.moveTo(-34, -6); q.lineTo(-36, -46); q.quadraticCurveTo(-24, -40, -14, -29); q.quadraticCurveTo(0, -33, 14, -29); q.quadraticCurveTo(24, -40, 36, -46); q.lineTo(34, -6); q.bezierCurveTo(40, 18, 18, 31, 0, 31); q.bezierCurveTo(-18, 31, -40, 18, -34, -6); q.closePath(); });
      q.fillStyle = "#4a3038"; for (const s of [-1, 1]) { q.beginPath(); q.moveTo(s * 31, -14); q.lineTo(s * 32, -37); q.lineTo(s * 19, -26); q.closePath(); q.fill(); }
      auge(-15, -2, 0.18); auge(15, -2, -0.18);
      q.fillStyle = "#8a5560"; q.beginPath(); q.moveTo(-4, 10); q.lineTo(4, 10); q.lineTo(0, 14); q.closePath(); q.fill();
      q.strokeStyle = "rgba(230,225,235,0.55)"; q.lineWidth = 1; for (const s of [-1, 1]) for (const w of [-0.12, 0.06, 0.24]) { q.beginPath(); q.moveTo(s * 12, 13); q.lineTo(s * 46, 13 + w * 46); q.stroke(); }
      q.restore();
    };
    if (wie === "sitzt") {
      strich(() => { q.beginPath(); q.moveTo(176, 214); q.bezierCurveTo(232, 222, 236, 178, 214, 160); q.bezierCurveTo(202, 150, 196, 164, 204, 170); }, 15);
      umriss(() => { q.beginPath(); q.moveTo(100, 112); q.bezierCurveTo(70, 148, 60, 196, 66, 230); q.quadraticCurveTo(72, 238, 128, 238); q.quadraticCurveTo(190, 240, 194, 222); q.bezierCurveTo(200, 180, 178, 138, 156, 112); q.closePath(); });
      q.strokeStyle = "rgba(255,200,140,0.16)"; q.lineWidth = 3; q.beginPath(); q.moveTo(112, 236); q.quadraticCurveTo(108, 200, 114, 176); q.moveTo(142, 236); q.quadraticCurveTo(146, 200, 140, 176); q.stroke();
      kopf(128, 88, 1.12);
    } else if (wie === "lauert") {
      strich(() => { q.beginPath(); q.moveTo(48, 196); q.bezierCurveTo(6, 190, 14, 138, 38, 126); }, 14);
      umriss(() => { q.beginPath(); q.moveTo(34, 236); q.bezierCurveTo(24, 176, 52, 140, 84, 146); q.bezierCurveTo(116, 156, 140, 176, 168, 168); q.lineTo(206, 190); q.quadraticCurveTo(214, 226, 236, 230); q.quadraticCurveTo(240, 238, 226, 238); q.lineTo(168, 238); q.quadraticCurveTo(150, 220, 116, 226); q.quadraticCurveTo(112, 238, 96, 238); q.closePath(); });
      kopf(186, 164, 0.95, 0.06);
    } else if (wie === "springt") {
      strich(() => { q.beginPath(); q.moveTo(48, 118); q.bezierCurveTo(20, 96, 26, 60, 8, 44); }, 13);
      strich(() => { q.beginPath(); q.moveTo(70, 134); q.lineTo(44, 176); q.lineTo(18, 188); }, 17); strich(() => { q.beginPath(); q.moveTo(88, 142); q.lineTo(74, 188); q.lineTo(52, 206); }, 16);
      strich(() => { q.beginPath(); q.moveTo(166, 142); q.lineTo(206, 172); q.lineTo(236, 176); }, 15); strich(() => { q.beginPath(); q.moveTo(152, 150); q.lineTo(184, 190); q.lineTo(214, 202); }, 15);
      umriss(() => { q.beginPath(); q.moveTo(40, 116); q.bezierCurveTo(48, 86, 92, 82, 128, 92); q.bezierCurveTo(160, 98, 184, 108, 190, 128); q.bezierCurveTo(184, 160, 150, 160, 118, 154); q.bezierCurveTo(84, 158, 48, 152, 40, 116); q.closePath(); });
      kopf(196, 106, 0.92, 0.1);
    } else {
      umriss(() => { q.beginPath(); q.moveTo(36, 238); q.bezierCurveTo(22, 176, 92, 160, 140, 172); q.bezierCurveTo(206, 176, 236, 212, 222, 238); q.closePath(); });
      kopf(92, 198, 0.86, -0.12);
      strich(() => { q.beginPath(); q.moveTo(214, 226); q.bezierCurveTo(190, 244, 130, 236, 112, 230); }, 15);
    }
  }

  // --- Die Werkstatt ---
  // Zwei Bilder: Farbe der Dinge (durchsichtig, wo man hinaussieht) und das
  // Licht, klein und weich (rot: Sonne auf den Dingen, grün: Strahl in der
  // Luft und Helligkeit der Öffnung, blau: Lampe).
  function raumBauen() {
    const W = view.cssW, H = view.cssH, d = view.dpr * Math.max(0.6, view.guete);
    const name = `${W}|${H}|${Math.round(d * 100)}|${bild.ok}`;
    if (bild.raumFuer === name) return;
    bild.raumFuer = name;
    regalPlanen();
    const c = leinwand(W * d, H * d), q = c.getContext("2d");
    q.scale(c.width / W, c.height / H);
    raumMalen(q, W, H);
    const lw = Math.round(W / 2.5), lh = Math.round(H / 2.5), cl = leinwand(lw, lh), l = cl.getContext("2d");
    l.scale(lw / W, lh / H);
    lichtMalen(l, W, H);
    if (!bild.ok) { bild.raumBild = c; bild.lichtBild = cl; return; }
    for (const [n, t] of [["wand", c], ["licht", cl]]) { if (bild.tex[n]) gl.deleteTexture(bild.tex[n]); bild.tex[n] = texturNeu(t); }
  }
  // Wo was steht (CSS-Pixel): das Fenster zum Meer, die Regalbretter, die Lampe.
  function regalPlanen() {
    const W = view.cssW, H = view.cssH, s = view.s, oben = view.gy - 3.55 * COS * s;
    if (view.quer) {
      const b = Math.min(W * 0.235, 400), links = Math.max(W * 0.035, view.mx - 1.95 * s - b - W * 0.045), h = Math.min(H * 0.7, b * 1.75), ob = H * 0.09;
      bild.fenster = { x: links + b * 0.5, l: links, r: links + b, o: ob, u: ob + h, tuer: true, horizont: ob + h * 0.56, gross: b * 1.0 };
      const rl = Math.min(W * 0.965 - b, view.mx + 1.95 * s + W * 0.04), n = 3, dh = Math.min(H * 0.225, 190);
      bild.regal = { l: rl, r: rl + b, y: Array.from({ length: n }, (_, i) => H * 0.075 + dh * (i + 0.86)), h: dh, je: 5 };
      bild.lampe = { x: view.mx + 1.75 * s, y: Math.min(H * 0.26, oben + s * 0.6) };
    } else {
      // Hochkant: unter der Leiste das Fenster, daneben das Regal.
      const kopf = view.kopf || 8, platz = Math.max(64, oben - kopf - 14), fh = Math.min(platz + Math.min(34, s * 0.3), W * 0.62), b = Math.min(W * 0.37, Math.max(fh * 0.72, 74)), n = Math.round(clamp(platz / 72, 1, 3));
      bild.fenster = { x: 16 + b / 2, l: 16, r: 16 + b, o: kopf, u: kopf + fh, tuer: false, horizont: kopf + fh * 0.6, gross: b * 1.05 };
      const dh = Math.min(84, platz / n);
      bild.regal = { l: 16 + b + 24, r: W - 14, y: Array.from({ length: n }, (_, i) => kopf - 4 + (platz - dh * n) * 0.5 + dh * (i + 0.94)), h: dh, je: Math.round(clamp((W - b - 52) / 46, 4, 6)) };
      bild.lampe = { x: W - 34, y: oben + s * 0.75 };
    }
  }
  function kornAuf(q, x, y, b, h, alpha, gross, art = "overlay") {
    q.save(); q.globalCompositeOperation = art; q.globalAlpha = alpha; q.translate(x, y); q.scale(gross, gross); q.fillStyle = q.createPattern(korn(), "repeat"); q.fillRect(0, 0, b / gross, h / gross); q.restore();
  }
  function bogenPfad(q, F, zu = 0) {
    const l = F.l - zu, r = F.r + zu, o = F.o - zu, u = F.u + (F.tuer ? 0 : zu), m = (l + r) / 2, h = (r - l) / 2;
    q.beginPath(); q.moveTo(l, u); q.lineTo(l, o + h * 0.95); q.bezierCurveTo(l, o + h * 0.36, m - h * 0.55, o, m, o); q.bezierCurveTo(m + h * 0.55, o, r, o + h * 0.36, r, o + h * 0.95); q.lineTo(r, u); q.closePath();
  }
  function brettMalen(q, x, y, b, h, z, farbe = [118, 78, 46]) {
    const g = q.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, `rgb(${farbe.map((v) => v * 1.35).join()})`); g.addColorStop(0.18, `rgb(${farbe.join()})`); g.addColorStop(1, `rgb(${farbe.map((v) => v * 0.55).join()})`);
    q.fillStyle = g; q.fillRect(x, y, b, h);
    q.save(); q.beginPath(); q.rect(x, y, b, h); q.clip();
    for (let i = 0; i < h * 0.9; i += 1) { const yy = y + z() * h; q.strokeStyle = z() < 0.6 ? `rgba(40,20,8,${0.06 + 0.16 * z()})` : `rgba(255,214,160,${0.03 + 0.08 * z()})`; q.lineWidth = 0.4 + z() * 1.1; q.beginPath(); q.moveTo(x, yy); const a = z() * 6, w = 0.6 + z() * 1.6; for (let xx = 0; xx <= b; xx += 24) q.lineTo(x + xx, yy + Math.sin(xx * 0.012 + a) * w); q.stroke(); }
    q.restore();
  }
  function raumMalen(q, W, H) {
    const z = wuerfelVon(2026), F = bild.fenster, R = bild.regal, s = view.s, mx = view.mx, gy = view.gy, u = view.quer ? H / 760 : W / 390;
    // Der Verputz: Kalk über Ocker, fleckig, unten blaugrün gestrichen.
    const g0 = q.createLinearGradient(0, 0, 0, H);
    g0.addColorStop(0, "#ecdcc0"); g0.addColorStop(0.45, "#e2cca9"); g0.addColorStop(1, "#c7a884");
    q.fillStyle = g0; q.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i += 1) { const x = z() * W, y = z() * H, r = (30 + z() * 130) * u, g = q.createRadialGradient(x, y, 0, x, y, r), h = z(); g.addColorStop(0, h < 0.4 ? "rgba(255,244,220,0.2)" : h < 0.75 ? "rgba(120,86,56,0.15)" : "rgba(150,110,80,0.18)"); g.addColorStop(1, "rgba(150,110,80,0)"); q.fillStyle = g; q.fillRect(x - r, y - r, r * 2, r * 2); }
    kornAuf(q, 0, 0, W, H, 0.2, 0.9 * u + 0.4); kornAuf(q, 0, 0, W, H, 0.16, 4.4 * u);
    sockelMalen(q, W, gy - s * 0.74, gy + s * 0.3, u, z);
    // Risse und Kellenzüge.
    q.lineCap = "round";
    for (let i = 0; i < 16; i += 1) { let x = z() * W, y = z() * H * 0.8, w = z() * TAU; q.strokeStyle = `rgba(70,45,28,${0.12 + z() * 0.2})`; q.lineWidth = 0.5 + z() * 0.7; q.beginPath(); q.moveTo(x, y); for (let j = 0; j < 14; j += 1) { w += (z() - 0.5) * 1.1; x += Math.cos(w) * 9 * u; y += Math.sin(w) * 9 * u; q.lineTo(x, y); } q.stroke(); }
    // Abgeplatzter Putz mit Ziegeln darunter.
    const ziegel = (x, y, r) => {
      q.save(); q.beginPath(); for (let i = 0; i <= 18; i += 1) { const w = (i / 18) * TAU, rr = r * (0.75 + 0.4 * z()); q[i ? "lineTo" : "moveTo"](x + Math.cos(w) * rr * 1.25, y + Math.sin(w) * rr); } q.closePath();
      q.fillStyle = "#7d5a40"; q.fill(); q.save(); q.clip(); const zh = 11 * u, zb = 27 * u; for (let j = -6; j < 7; j += 1) for (let i = -5; i < 6; i += 1) { q.fillStyle = `rgb(${150 + z() * 40},${84 + z() * 24},${56 + z() * 16})`; q.fillRect(x + (i + (j & 1) * 0.5) * zb, y + j * zh, zb - 2.2 * u, zh - 2 * u); } q.restore();
      q.strokeStyle = "rgba(60,36,20,0.5)"; q.lineWidth = 2.4 * u; q.stroke(); q.strokeStyle = "rgba(255,240,214,0.55)"; q.lineWidth = 1; q.translate(0, 1.6 * u); q.stroke(); q.restore();
    };
    if (view.quer) { ziegel(F.r + (mx - 1.95 * s - F.r) * 0.5, H * 0.7, 32 * u); ziegel(R.l - 20 * u, H * 0.05, 40 * u); } else ziegel(W * 0.965, gy - s * 2.0, 17 * u);
    // Die Nische hinter der Scheibe: dunkel, damit der Ton und sein Umriss
    // leuchten.
    const nb = view.quer ? 1.86 * s : Math.min(1.8 * s, W / 2 - 5), no = gy - (view.quer ? 3.72 : 3.62) * COS * s, N = { l: mx - nb, r: mx + nb, o: no, u: gy + s * 0.4, tuer: true };
    bild.nische = N;
    q.save(); bogenPfad(q, N, 9 * u); const gn0 = q.createLinearGradient(N.l, 0, N.r, 0); gn0.addColorStop(0, "#b59a78"); gn0.addColorStop(0.5, "#d8c3a0"); gn0.addColorStop(1, "#e6d3b2"); q.fillStyle = gn0; q.fill(); kornAuf(q, N.l - 12 * u, N.o - 12 * u, nb * 2 + 24 * u, N.u - N.o, 0.3, u); q.restore();
    q.save(); bogenPfad(q, N); q.clip();
    const gn = q.createRadialGradient(mx + nb * 0.35, gy - s * 1.2, s * 0.3, mx, gy - s * 1.4, s * 3.1);
    gn.addColorStop(0, "#4e6a70"); gn.addColorStop(0.45, "#33494f"); gn.addColorStop(1, "#17232a");
    q.fillStyle = gn; q.fillRect(N.l, N.o, nb * 2, N.u - N.o);
    kornAuf(q, N.l, N.o, nb * 2, N.u - N.o, 0.4, 1.2 * u); kornAuf(q, N.l, N.o, nb * 2, N.u - N.o, 0.34, 4 * u);
    const gs = q.createLinearGradient(N.l, 0, N.l + nb * 0.5, 0); gs.addColorStop(0, "rgba(6,10,14,0.75)"); gs.addColorStop(1, "rgba(6,10,14,0)"); q.fillStyle = gs; q.fillRect(N.l, N.o, nb * 0.5, N.u - N.o);
    // Kacheln als Fries in der Nische, halb verblichen.
    const kb = nb / 7, ky = gy - s * 0.72; for (let i = 0; i < 14; i += 1) { const x = N.l + i * kb; q.globalAlpha = 0.34 + 0.2 * z(); q.fillStyle = "#9fb8b4"; q.fillRect(x + 0.6, ky, kb - 1.2, kb - 1.2); q.strokeStyle = "#1f4c7a"; q.lineWidth = 1.3 * u; q.beginPath(); q.arc(x + kb / 2, ky + kb / 2, kb * 0.3, 0, TAU); q.moveTo(x + 2, ky + 2); q.quadraticCurveTo(x + kb / 2, ky + kb / 2, x + kb - 2, ky + 2); q.moveTo(x + 2, ky + kb - 3); q.quadraticCurveTo(x + kb / 2, ky + kb / 2, x + kb - 2, ky + kb - 3); q.stroke(); q.fillStyle = "#c07a2c"; q.beginPath(); q.arc(x + kb / 2, ky + kb / 2, kb * 0.1, 0, TAU); q.fill(); } q.globalAlpha = 1;
    q.restore();
    // Die Öffnung zum Meer: Laibung, dann ausgeschnitten, davor Ranken.
    bogenPfad(q, F, 8 * u); q.fillStyle = "#efe0c4"; q.fill(); q.strokeStyle = "rgba(90,60,36,0.5)"; q.lineWidth = 1.4 * u; q.stroke();
    q.save(); q.globalCompositeOperation = "destination-out"; bogenPfad(q, F); q.fill(); q.restore();
    draussenMalen(q, F, z, u);
    if (!F.tuer) { brettMalen(q, F.l - 14 * u, F.u, F.r - F.l + 28 * u, 7 * u, z, [150, 104, 66]); topfPflanze(q, F.l + (F.r - F.l) * 0.78, F.u + 1, 17 * u, z); }
    rankenMalen(q, F, z, u);
    // Das Regal.
    for (const y of R.y) {
      q.fillStyle = "rgba(20,12,8,0.34)"; q.fillRect(R.l + 2, y + 6 * u, R.r - R.l, 9 * u);
      brettMalen(q, R.l - 6 * u, y, R.r - R.l + 12 * u, 6.5 * u, z);
      for (const x of [R.l + 10 * u, R.r - 12 * u]) { q.fillStyle = "#4c3322"; q.beginPath(); q.moveTo(x - 3 * u, y + 6 * u); q.lineTo(x + 4 * u, y + 6 * u); q.lineTo(x, y + 17 * u); q.closePath(); q.fill(); }
    }
    // Quer: am Boden grosse Amphoren, an der Wand Werkzeug.
    if (view.quer) {
      const amph = (x, y, h, f) => { const g = q.createLinearGradient(x - h * 0.3, 0, x + h * 0.3, 0); g.addColorStop(0, f[0]); g.addColorStop(0.35, f[1]); g.addColorStop(1, f[2]); q.fillStyle = "rgba(20,10,6,0.3)"; q.beginPath(); q.ellipse(x + h * 0.08, y, h * 0.34, h * 0.05, 0, 0, TAU); q.fill(); q.strokeStyle = f[1]; q.lineWidth = h * 0.045; for (const k of [-1, 1]) { q.beginPath(); q.moveTo(x + k * h * 0.09, y - h * 0.93); q.bezierCurveTo(x + k * h * 0.34, y - h * 0.96, x + k * h * 0.3, y - h * 0.74, x + k * h * 0.25, y - h * 0.68); q.stroke(); } q.fillStyle = g; q.beginPath(); q.moveTo(x - h * 0.12, y - h); q.lineTo(x + h * 0.12, y - h); q.bezierCurveTo(x + h * 0.08, y - h * 0.86, x + h * 0.09, y - h * 0.82, x + h * 0.26, y - h * 0.68); q.bezierCurveTo(x + h * 0.36, y - h * 0.44, x + h * 0.2, y - h * 0.12, x + h * 0.11, y); q.lineTo(x - h * 0.11, y); q.bezierCurveTo(x - h * 0.2, y - h * 0.12, x - h * 0.36, y - h * 0.44, x - h * 0.26, y - h * 0.68); q.bezierCurveTo(x - h * 0.09, y - h * 0.82, x - h * 0.08, y - h * 0.86, x - h * 0.12, y - h); q.closePath(); q.fill(); q.save(); q.clip(); kornAuf(q, x - h * 0.4, y - h, h * 0.8, h, 0.4, u); q.strokeStyle = "rgba(50,22,10,0.35)"; q.lineWidth = h * 0.012; for (const t of [0.62, 0.59, 0.4, 0.37]) { q.beginPath(); q.ellipse(x, y - h * t, h * 0.34, h * 0.035, 0, 0, Math.PI); q.stroke(); } q.restore(); };
      amph(R.r - 34 * u, H * 0.985 - 20 * u, 176 * u, ["#8c4a28", "#c9814e", "#6b3419"]); amph(R.r - 128 * u, H * 0.985, 142 * u, ["#a0683c", "#dba873", "#7c4a26"]);
      werkzeugMalen(q, mx + 1.86 * s + 34 * u, H * 0.09, u, z);
    }
    // Der Balken oben.
    if (view.quer) { brettMalen(q, 0, 0, W, 20 * u, z, [84, 54, 34]); for (let i = 0; i < 5; i += 1) buschMalen(q, mx - 1.3 * s + i * 0.62 * s, 18 * u, (24 + z() * 14) * u, z); }
    // Die Lampe.
    const La = bild.lampe; q.strokeStyle = "#2c1d14"; q.lineWidth = 1.6 * u; q.beginPath(); if (view.quer) q.moveTo(La.x, 0); else { q.moveTo(W, La.y - 46 * u); q.lineTo(La.x - 4 * u, La.y - 46 * u); q.moveTo(W, La.y - 26 * u); q.quadraticCurveTo(W - 14 * u, La.y - 30 * u, W - 18 * u, La.y - 46 * u); q.moveTo(La.x, La.y - 46 * u); } q.lineTo(La.x, La.y - 18 * u); q.stroke();
    q.fillStyle = "#3a271b"; q.beginPath(); q.moveTo(La.x - 5 * u, La.y - 19 * u); q.lineTo(La.x + 5 * u, La.y - 19 * u); q.lineTo(La.x + 14 * u, La.y - 8 * u); q.lineTo(La.x - 14 * u, La.y - 8 * u); q.closePath(); q.fill(); q.fillRect(La.x - 12 * u, La.y + 13 * u, 24 * u, 4 * u); q.fillStyle = "#ffe9c0"; q.fillRect(La.x - 9 * u, La.y - 8 * u, 18 * u, 21 * u); q.strokeStyle = "#3a271b"; q.lineWidth = 1.8 * u; for (const x of [-10, 0, 10]) { q.beginPath(); q.moveTo(La.x + x * u, La.y - 8 * u); q.lineTo(La.x + x * u, La.y + 13 * u); q.stroke(); }
    // Der Tisch und die Wanne der Scheibe.
    const ty = gy + s * 0.16;
    brettMalen(q, 0, ty, W, H - ty, z, [120, 80, 50]);
    q.fillStyle = "rgba(255,226,180,0.25)"; q.fillRect(0, ty, W, 1.6 * u);
    for (let i = 0; i < 26; i += 1) { const x = z() * W, y = ty + 6 + z() * (H - ty), r = (3 + z() * 13) * u; q.fillStyle = `rgba(214,170,130,${0.1 + z() * 0.16})`; q.beginPath(); q.ellipse(x, y, r * 1.7, r * 0.45, 0, 0, TAU); q.fill(); }
    kornAuf(q, 0, ty, W, H - ty, 0.34, u);
    // Die Wanne: ein flacher Ring aus dunklem Holz mit Schlicker darin.
    const wr = 1.83 * s, wy = gy + s * 0.13;
    q.fillStyle = "rgba(20,10,6,0.45)"; q.beginPath(); q.ellipse(mx + 5 * u, wy + s * 0.27, wr * 1.03, wr * 0.27, 0, 0, TAU); q.fill();
    const gw = q.createLinearGradient(mx - wr, 0, mx + wr, 0); gw.addColorStop(0, "#5a3a26"); gw.addColorStop(0.3, "#9a6a44"); gw.addColorStop(1, "#43291a");
    q.fillStyle = gw; q.beginPath(); q.ellipse(mx, wy, wr, wr * 0.232, 0, Math.PI, TAU); q.lineTo(mx + wr, wy + s * 0.2); q.ellipse(mx, wy + s * 0.2, wr, wr * 0.232, 0, 0, Math.PI); q.closePath(); q.fill();
    q.fillStyle = "#caa27a"; q.beginPath(); q.ellipse(mx, wy, wr, wr * 0.232, 0, 0, TAU); q.fill(); q.fillStyle = "#3a2418"; q.beginPath(); q.ellipse(mx, wy, wr * 0.965, wr * 0.222, 0, 0, TAU); q.fill();
    q.fillStyle = "rgba(170,110,74,0.55)"; q.beginPath(); q.ellipse(mx, wy + 3 * u, wr * 0.93, wr * 0.2, 0, 0, TAU); q.fill();
    // Wasserschale, Schwamm, Hölzer.
    const sch = (x, y, r) => { q.fillStyle = "rgba(20,10,6,0.4)"; q.beginPath(); q.ellipse(x + 3, y + r * 0.42, r * 1.05, r * 0.3, 0, 0, TAU); q.fill(); const g = q.createLinearGradient(x - r, 0, x + r, 0); g.addColorStop(0, "#e8dcc4"); g.addColorStop(0.4, "#c8b698"); g.addColorStop(1, "#7a6850"); q.fillStyle = g; q.beginPath(); q.moveTo(x - r, y); q.bezierCurveTo(x - r * 0.9, y + r * 0.5, x - r * 0.4, y + r * 0.56, x, y + r * 0.56); q.bezierCurveTo(x + r * 0.4, y + r * 0.56, x + r * 0.9, y + r * 0.5, x + r, y); q.closePath(); q.fill(); q.fillStyle = "#efe4cc"; q.beginPath(); q.ellipse(x, y, r, r * 0.27, 0, 0, TAU); q.fill(); q.fillStyle = "#3d6a72"; q.beginPath(); q.ellipse(x, y + r * 0.02, r * 0.9, r * 0.21, 0, 0, TAU); q.fill(); q.fillStyle = "rgba(255,255,255,0.65)"; q.beginPath(); q.ellipse(x - r * 0.35, y - r * 0.03, r * 0.22, r * 0.04, -0.1, 0, TAU); q.fill(); };
    if (view.quer) { sch(mx - 2.55 * s, gy + s * 0.34, 0.42 * s); hoelzer(q, mx + 2.1 * s, gy + s * 0.5, u, z); } else sch(W * 0.115, H - 21 * u, 30 * u);
    if (!view.quer) hoelzer(q, W * 0.76, H - 16 * u, u * 0.9, z);
  }
  function hoelzer(q, x, y, u, z) {
    for (const [dx, dy, l, w, f] of [[0, 0, 74, -0.16, "#a8743f"], [16, 9, 66, 0.05, "#c99255"], [40, -4, 52, 0.3, "#80502a"]]) {
      q.save(); q.translate(x + dx * u, y + dy * u); q.rotate(w); q.fillStyle = "rgba(20,10,6,0.35)"; q.fillRect(2, 3 * u, l * u, 4 * u); q.fillStyle = f; q.beginPath(); q.moveTo(0, -2.4 * u); q.lineTo(l * 0.66 * u, -2.4 * u); q.quadraticCurveTo(l * u, -8 * u, l * u, 0); q.quadraticCurveTo(l * u, 5 * u, l * 0.66 * u, 2.4 * u); q.lineTo(0, 2.4 * u); q.closePath(); q.fill(); q.fillStyle = "rgba(255,230,190,0.4)"; q.fillRect(2 * u, -1.8 * u, l * 0.6 * u, 1 * u); q.restore();
    }
    q.fillStyle = "#e3b45a"; q.beginPath(); q.ellipse(x + 86 * u, y + 2 * u, 15 * u, 8 * u, -0.1, 0, TAU); q.fill(); for (let i = 0; i < 14; i += 1) { q.fillStyle = "rgba(120,70,20,0.45)"; q.beginPath(); q.arc(x + (76 + z() * 20) * u, y + (-3 + z() * 9) * u, 1.1 * u, 0, TAU); q.fill(); }
  }
  function werkzeugMalen(q, x, y, u, z) {
    q.strokeStyle = "#3a2618"; q.lineWidth = 3 * u; q.beginPath(); q.moveTo(x - 22 * u, y + 22 * u); q.lineTo(x + 22 * u, y + 22 * u); q.stroke();
    for (const [dx, l] of [[-15, 62], [0, 78], [15, 54]]) { q.strokeStyle = "#6d4a2c"; q.lineWidth = 3.2 * u; q.beginPath(); q.moveTo(x + dx * u, y + 22 * u); q.lineTo(x + dx * u, y + l * u); q.stroke(); q.strokeStyle = "#cfc6b8"; q.lineWidth = 1.6 * u; q.beginPath(); q.ellipse(x + dx * u, y + (l + 9) * u, 5 * u, 9 * u, 0, 0, TAU); q.stroke(); }
    if (z() < 0) q.stroke();
  }
  function buschMalen(q, x, y, l, z) {
    q.strokeStyle = "#8a7a4a"; q.lineWidth = 1.2; for (let i = 0; i < 22; i += 1) { const w = (z() - 0.5) * 0.9, ll = l * (0.6 + 0.5 * z()); q.strokeStyle = ["#7c7440", "#9c8a4c", "#6a5c74", "#8a6c8c"][i % 4]; q.beginPath(); q.moveTo(x, y); q.quadraticCurveTo(x + w * ll * 0.3, y + ll * 0.5, x + w * ll, y + ll); q.stroke(); q.fillStyle = ["#8b7bb0", "#a893c4", "#7d8a4c"][i % 3]; q.beginPath(); q.ellipse(x + w * ll, y + ll, 1.7, 3.6, -w, 0, TAU); q.fill(); }
    q.strokeStyle = "#caa36a"; q.lineWidth = 2.4; q.beginPath(); q.moveTo(x - 4, y + l * 0.16); q.lineTo(x + 4, y + l * 0.16); q.stroke();
  }
  // Was draussen vor dem Meer steht: Hang, weisse Häuser, Zypressen.
  // Der untere Teil der Wand: verblichenes Türkis mit einem Streifen, an
  // vielen Stellen bis auf den Kalk abgewetzt.
  function sockelMalen(q, W, y0, y1, u, z) {
    const f = leinwand(W, y1 - y0 + 12 * u), p = f.getContext("2d"), h = f.height;
    const g = p.createLinearGradient(0, 0, 0, h); g.addColorStop(0, "#4f8f93"); g.addColorStop(1, "#2f6a74"); p.fillStyle = g; p.fillRect(0, 6 * u, W, h);
    p.fillStyle = "#b5552c"; p.fillRect(0, 0, W, 4.5 * u);
    kornAuf(p, 0, 0, W, h, 0.3, 2 * u);
    p.globalCompositeOperation = "destination-out";
    for (let i = 0; i < 70 * (W / 390); i += 1) { const x = z() * W, y = Math.pow(z(), 1.6) * h, r = (2 + z() * z() * 15) * u; p.globalAlpha = 0.25 + z() * 0.6; p.beginPath(); for (let k = 0; k <= 9; k += 1) { const w = (k / 9) * TAU, rr = r * (0.6 + z() * 0.7); p[k ? "lineTo" : "moveTo"](x + Math.cos(w) * rr * 1.5, y + Math.sin(w) * rr); } p.fill(); }
    q.save(); q.globalAlpha = 0.8; q.drawImage(f, 0, y0); q.restore();
  }
  function draussenMalen(q, F, z, u) {
    q.save(); bogenPfad(q, F); q.clip();
    const b = F.r - F.l, hy = F.horizont;
    // Eine Insel im Dunst.
    q.fillStyle = "rgba(120,130,150,0.62)"; q.beginPath(); q.moveTo(F.l + b * 0.5, hy + 0.5); q.bezierCurveTo(F.l + b * 0.6, hy - b * 0.05, F.l + b * 0.66, hy - b * 0.13, F.l + b * 0.74, hy - b * 0.11); q.bezierCurveTo(F.l + b * 0.82, hy - b * 0.09, F.l + b * 0.9, hy - b * 0.02, F.l + b, hy + 0.5); q.closePath(); q.fill();
    // Der Hang links.
    const u0 = F.u;
    q.fillStyle = "#6f7a45"; q.beginPath(); q.moveTo(F.l - 2, hy + b * 0.02); q.bezierCurveTo(F.l + b * 0.2, hy + b * 0.06, F.l + b * 0.34, hy + (u0 - hy) * 0.6, F.l + b * 0.62, u0 + 2); q.lineTo(F.l - 2, u0 + 2); q.closePath(); q.fill(); kornAuf(q, F.l, hy, b, u0 - hy, 0.6, 0.5 * u);
    const haus = (x, y, g, kuppel) => { q.fillStyle = "#f6efe2"; q.fillRect(x, y - g, g * 1.25, g); q.fillStyle = "#c9bba6"; q.fillRect(x + g * 1.25, y - g * 0.94, g * 0.34, g * 0.94); q.fillStyle = "#35628e"; if (kuppel) { q.beginPath(); q.arc(x + g * 0.62, y - g, g * 0.48, Math.PI, TAU); q.fill(); } q.fillRect(x + g * 0.2, y - g * 0.62, g * 0.22, g * 0.3); q.fillRect(x + g * 0.72, y - g * 0.62, g * 0.22, g * 0.62); };
    haus(F.l + b * 0.03, hy + (u0 - hy) * 0.34, b * 0.1, false); haus(F.l + b * 0.15, hy + (u0 - hy) * 0.5, b * 0.12, true); haus(F.l + b * 0.02, hy + (u0 - hy) * 0.7, b * 0.13, false); haus(F.l + b * 0.27, hy + (u0 - hy) * 0.74, b * 0.1, false);
    for (const [x, y, h] of [[0.13, 0.36, 0.26], [0.345, 0.7, 0.3], [0.01, 0.9, 0.34], [0.44, 0.94, 0.26]]) { q.fillStyle = "#2f3f28"; q.beginPath(); const xx = F.l + b * x, yy = hy + (u0 - hy) * y; q.moveTo(xx, yy - b * h); q.bezierCurveTo(xx + b * 0.045, yy - b * h * 0.5, xx + b * 0.03, yy, xx, yy); q.bezierCurveTo(xx - b * 0.03, yy, xx - b * 0.045, yy - b * h * 0.5, xx, yy - b * h); q.fill(); }
    // Ein Segel.
    q.fillStyle = "#fff8ea"; q.beginPath(); q.moveTo(F.l + b * 0.68, hy + (u0 - hy) * 0.16); q.lineTo(F.l + b * 0.68, hy - b * 0.02); q.quadraticCurveTo(F.l + b * 0.76, hy + (u0 - hy) * 0.08, F.l + b * 0.755, hy + (u0 - hy) * 0.15); q.closePath(); q.fill();
    // Ein Schatten der Laibung.
    q.restore();
    if (F.tuer) {
      // Ein Steinboden davor und eine Türschwelle.
      q.fillStyle = "#cbb594"; q.fillRect(F.l - 9 * u, F.u - 2, b + 18 * u, 9 * u); q.fillStyle = "rgba(60,36,20,0.4)"; q.fillRect(F.l - 9 * u, F.u + 6 * u, b + 18 * u, 3 * u);
    } else {
      q.strokeStyle = "#2c5a72"; q.lineWidth = 4.4 * u; q.beginPath(); q.moveTo(F.x, F.o); q.lineTo(F.x, F.u); q.moveTo(F.l, F.o + (F.u - F.o) * 0.42); q.lineTo(F.r, F.o + (F.u - F.o) * 0.42); q.stroke(); q.lineWidth = 3.4 * u; bogenPfad(q, F, -1.4 * u); q.stroke(); q.strokeStyle = "rgba(170,220,230,0.45)"; q.lineWidth = 1 * u; q.beginPath(); q.moveTo(F.x - 1.8 * u, F.o + 4); q.lineTo(F.x - 1.8 * u, F.u); q.stroke();
    }
  }
  function topfPflanze(q, x, y, g, z) {
    q.fillStyle = "#b5623a"; q.beginPath(); q.moveTo(x - g * 0.62, y - g * 0.9); q.lineTo(x + g * 0.62, y - g * 0.9); q.lineTo(x + g * 0.44, y); q.lineTo(x - g * 0.44, y); q.closePath(); q.fill(); q.fillStyle = "#cf7a4c"; q.fillRect(x - g * 0.7, y - g * 1.04, g * 1.4, g * 0.24);
    for (let i = 0; i < 30; i += 1) { const w = -Math.PI / 2 + (z() - 0.5) * 2.7, r = g * (0.35 + z() * 0.85), px = x + Math.cos(w) * r, py = y - g + Math.sin(w) * r; q.fillStyle = ["#4d7a3a", "#3b6330", "#6a9448"][i % 3]; q.beginPath(); q.ellipse(px, py, g * 0.2, g * 0.13, w, 0, TAU); q.fill(); }
    for (let i = 0; i < 9; i += 1) { const w = -Math.PI / 2 + (z() - 0.5) * 2.2, r = g * (0.8 + z() * 0.55), px = x + Math.cos(w) * r, py = y - g + Math.sin(w) * r; for (let j = 0; j < 5; j += 1) { q.fillStyle = j % 2 ? "#e0402e" : "#f2664e"; q.beginPath(); q.arc(px + (z() - 0.5) * g * 0.22, py + (z() - 0.5) * g * 0.22, g * 0.09, 0, TAU); q.fill(); } }
  }
  function rankenMalen(q, F, z, u) {
    // Bougainvillea: ein dichter Schwall über dem Bogen, links am schwersten.
    const b = F.r - F.l, h = F.u - F.o, g = u * (view.quer ? 1.15 : 0.95), bl = [];
    const buschel = (x, y, r, n) => { for (let i = 0; i < n; i += 1) { const w = z() * TAU, rr = r * Math.sqrt(z()); bl.push([x + Math.cos(w) * rr * 1.25, y + Math.sin(w) * rr, z()]); } };
    for (let i = 0; i <= 12; i += 1) { const t = i / 12, m = Math.abs(t - 0.5) * 2, x = F.l + b * t, y = F.o + h * 0.34 * Math.pow(m, 2.6) * (F.tuer ? 0.75 : 1); buschel(x, y - 2 * g, (9 + 9 * (1 - t) + 4 * z()) * g, Math.round(34 - 16 * t)); }
    for (const [t, l] of [[0.01, 0.62], [0.09, 0.3], [0.2, 0.16], [0.94, 0.2], [1.0, 0.44]]) { let x = F.l + b * t, y = F.o + h * 0.34 * Math.pow(Math.abs(t - 0.5) * 2, 2.6); const n = Math.round((h * l) / (7 * g)); for (let i = 0; i < n; i += 1) { x += (z() - 0.5) * 5 * g; y += 7 * g; buschel(x, y, (8 - (6 * i) / n) * g, 9); } }
    for (const [x, y, w] of bl) { if (w > 0.4) continue; q.fillStyle = ["#2f5226", "#45722f", "#5c8c3c"][Math.floor(w * 7.4)]; q.beginPath(); q.ellipse(x + 2 * g, y + 1.5 * g, 4.4 * g, 2.5 * g, w * 15, 0, TAU); q.fill(); }
    for (const [x, y, w] of bl) { if (w <= 0.26) continue; const f = ["#a81f68", "#cf2f80", "#e24a97", "#f07ab4", "#f9a6cd"][Math.floor(((w * 97) % 1) * 5)]; q.fillStyle = f; for (let k = 0; k < 3; k += 1) { const a = w * 40 + (k * TAU) / 3; q.beginPath(); q.ellipse(x + Math.cos(a) * 1.7 * g, y + Math.sin(a) * 1.7 * g, 2.3 * g, 1.6 * g, a, 0, TAU); q.fill(); } q.fillStyle = "#fff3c8"; q.fillRect(x - 0.5 * g, y - 0.5 * g, 1 * g, 1 * g); }
  }
  function lichtMalen(l, W, H) {
    const F = bild.fenster, La = bild.lampe, s = view.s, b = F.r - F.l, h = F.u - F.o, gy = view.gy, mx = view.mx;
    l.fillStyle = "#000"; l.fillRect(0, 0, W, H);
    l.globalCompositeOperation = "lighter";
    // Himmelslicht rund um die Öffnung.
    const g1 = l.createRadialGradient(F.x, F.o + h * 0.5, b * 0.3, F.x, F.o + h * 0.5, Math.max(W, H) * 0.55); g1.addColorStop(0, "rgba(46,58,0,1)"); g1.addColorStop(0.5, "rgba(12,18,0,1)"); g1.addColorStop(1, "rgba(0,0,0,1)"); l.fillStyle = g1; l.fillRect(0, 0, W, H);
    // Der Fleck Sonne: die Öffnung, schräg über Wand und Tisch geworfen – in
    // Streifen (die Latten der Läden).
    const fleck = (x, y, br, ho, schraeg, staerke, latten) => { for (let i = 0; i < latten; i += 1) { const y0 = y + (ho * i) / latten, y1 = y0 + (ho / latten) * 0.66; l.fillStyle = `rgba(${staerke},0,0,1)`; l.beginPath(); l.moveTo(x + (y0 - y) * schraeg, y0); l.lineTo(x + br + (y0 - y) * schraeg, y0 + br * 0.3); l.lineTo(x + br + (y1 - y) * schraeg, y1 + br * 0.3); l.lineTo(x + (y1 - y) * schraeg, y1); l.closePath(); l.fill(); } };
    if (view.quer) {
      fleck(F.r + b * 0.12, F.o + h * 0.34, (mx - 1.86 * s - F.r) * 0.62, h * 0.52, 0.12, 200, 9);
      fleck(bild.regal.l + b * 0.02, H * 0.17, b * 0.78, h * 0.5, 0.2, 168, 10);
      l.fillStyle = "rgba(180,0,0,1)"; l.beginPath(); l.moveTo(W * 0.02, H); l.lineTo(mx - 2.4 * s, gy + s * 0.14); l.lineTo(mx - 0.6 * s, gy + s * 0.14); l.lineTo(W * 0.36, H); l.closePath(); l.fill();
    } else {
      fleck(F.r + 12, F.o + h * 0.1, (W - F.r) * 0.66, h * 1.0, 0.16, 176, 8);
      l.fillStyle = "rgba(170,0,0,1)"; l.beginPath(); l.moveTo(W * 0.06, H); l.lineTo(W * 0.18, gy + s * 0.14); l.lineTo(W * 0.62, gy + s * 0.14); l.lineTo(W * 0.66, H); l.closePath(); l.fill();
    }
    // Die Nische liegt tiefer in der Wand: kaum Sonne darin.
    l.save(); l.globalCompositeOperation = "multiply"; l.fillStyle = "rgb(26,255,255)"; bogenPfad(l, bild.nische); l.fill(); l.restore();
    // Die Strahlen: von der Öffnung schräg herunter zur Scheibe.
    for (let i = 0; i < 6; i += 1) {
      const t = i / 6, x0 = F.l + b * (0.1 + 0.85 * t), y0 = F.o + h * (0.12 + 0.12 * (i % 2)), x1 = mx + s * (-2.1 + 3.4 * t), y1 = gy + s * 0.5, w0 = b * 0.05, w1 = s * (0.22 + 0.12 * (i % 3));
      const g = l.createLinearGradient(x0, y0, x1, y1), a = 62 + 30 * ((i * 7) % 3); g.addColorStop(0, `rgba(0,${a},0,1)`); g.addColorStop(0.55, `rgba(0,${Math.round(a * 0.5)},0,1)`); g.addColorStop(1, "rgba(0,0,0,1)");
      l.fillStyle = g; l.beginPath(); l.moveTo(x0 - w0, y0); l.lineTo(x0 + w0, y0); l.lineTo(x1 + w1, y1); l.lineTo(x1 - w1, y1); l.closePath(); l.fill();
    }
    // Die Lampe: ihr Schein auf Wand und Tisch.
    const g2 = l.createRadialGradient(La.x, La.y, 0, La.x, La.y, Math.max(s * 4.2, W * 0.34)); g2.addColorStop(0, "rgba(0,0,255,1)"); g2.addColorStop(0.12, "rgba(0,0,170,1)"); g2.addColorStop(0.45, "rgba(0,0,78,1)"); g2.addColorStop(1, "rgba(0,0,8,1)"); l.fillStyle = g2; l.fillRect(0, 0, W, H);
    l.globalCompositeOperation = "source-over";
    // Weich machen: klein und wieder gross.
    const k = leinwand(l.canvas.width / 2.2, l.canvas.height / 2.2), kq = k.getContext("2d"); kq.imageSmoothingQuality = "high"; kq.drawImage(l.canvas, 0, 0, k.width, k.height); l.save(); l.setTransform(1, 0, 0, 1, 0, 0); l.globalAlpha = 0.6; l.imageSmoothingQuality = "high"; l.drawImage(k, 0, 0, l.canvas.width, l.canvas.height); l.restore();
  }

  // ---------------------------------------------------------------------------
  // Die Glasuren
  // ---------------------------------------------------------------------------
  // Eine Glasur ist ein abgewickeltes Bild (GL_B rundum, GL_H vom Rand bis zum
  // Fuss). Gemalt wird sie in kleinen Schritten, während man das Gefäss zieht;
  // welche es wird, sagt die Saat (T.stil). Gold ist, wo das Bild halb
  // durchsichtig ist (gold()).
  const GL_B = 1024, GL_H = 512;
  let glasurBild = null, glasurAuftrag = null;

  // Bänder und Muster, die alle Stile brauchen. x läuft immer ganz herum.
  const rundum = (n, malen) => { const b = GL_B / n; for (let i = 0; i < n; i += 1) malen(i * b, b, i); };
  function linie(q, y, h, f) { q.fillStyle = f; q.fillRect(0, y, GL_B, h); }
  function gold(q, malen) {
    // Zuerst die Farbe, dann dieselben Striche halb durchsichtig gestanzt.
    q.save(); q.strokeStyle = "#e2a93c"; q.fillStyle = "#e2a93c"; malen(); q.globalCompositeOperation = "destination-out"; q.globalAlpha = 0.5; malen(); q.restore();
  }
  function maeander(q, y, h, f, n = 26) {
    q.strokeStyle = f; q.lineWidth = h * 0.13; q.lineJoin = "miter"; q.lineCap = "butt"; q.beginPath();
    rundum(n, (x, b) => { const p = (u, v) => [x + b * u, y + h * v]; q.moveTo(...p(0, 0.93)); q.lineTo(...p(0, 0.07)); q.lineTo(...p(0.82, 0.07)); q.lineTo(...p(0.82, 0.72)); q.lineTo(...p(0.34, 0.72)); q.lineTo(...p(0.34, 0.4)); q.lineTo(...p(0.56, 0.4)); q.moveTo(...p(0, 0.93)); q.lineTo(...p(1, 0.93)); });
    q.stroke();
  }
  function wellen(q, y, h, f, n = 22) { q.strokeStyle = f; q.lineWidth = h * 0.15; q.lineCap = "round"; q.beginPath(); rundum(n, (x, b) => { q.moveTo(x, y + h * 0.86); q.bezierCurveTo(x + b * 0.4, y + h * 0.86, x + b * 0.35, y + h * 0.14, x + b * 0.66, y + h * 0.16); q.bezierCurveTo(x + b * 0.95, y + h * 0.2, x + b * 0.9, y + h * 0.62, x + b * 0.68, y + h * 0.56); q.moveTo(x, y + h * 0.86); q.quadraticCurveTo(x + b * 0.5, y + h * 1.02, x + b, y + h * 0.86); }); q.stroke(); }
  function strahlen(q, y, h, f, n = 26) { q.fillStyle = f; q.beginPath(); rundum(n, (x, b) => { q.moveTo(x + b * 0.12, y + h); q.lineTo(x + b * 0.5, y); q.lineTo(x + b * 0.88, y + h); q.closePath(); }); q.fill(); }
  function zungen(q, y, h, f1, f2, n = 34) { rundum(n, (x, b, i) => { q.fillStyle = i % 2 ? f1 : f2; q.beginPath(); q.moveTo(x + b * 0.1, y); q.lineTo(x + b * 0.9, y); q.lineTo(x + b * 0.9, y + h * 0.7); q.arc(x + b * 0.5, y + h * 0.7, b * 0.4, 0, Math.PI); q.closePath(); q.fill(); }); }
  function schuppen(q, y0, y1, r, f, breit = 1.6) { q.lineWidth = breit; q.strokeStyle = f; const n = Math.round(GL_B / (r * 2)), b = GL_B / n; let j = 0; for (let y = y0; y < y1 + r; y += r * 0.72, j += 1) { q.beginPath(); for (let i = -1; i <= n; i += 1) { const x = (i + (j % 2) * 0.5 + 0.5) * b; for (const k of [1, 0.68, 0.36]) { q.moveTo(x + r * k, y); q.arc(x, y, r * k, 0, Math.PI, true); } } q.stroke(); } }
  function spirale(q, x, y, r, dreh, windungen = 1.6) { q.moveTo(x + Math.cos(dreh) * r, y + Math.sin(dreh) * r); const n = 26; for (let i = 1; i <= n; i += 1) { const t = i / n, w = dreh + t * windungen * TAU, rr = r * (1 - t * 0.92); q.lineTo(x + Math.cos(w) * rr, y + Math.sin(w) * rr); } }
  function blattAuf(q, x, y, l, b, w) { q.save(); q.translate(x, y); q.rotate(w); q.beginPath(); q.moveTo(0, 0); q.quadraticCurveTo(l * 0.5, -b, l, 0); q.quadraticCurveTo(l * 0.5, b, 0, 0); q.fill(); q.restore(); }
  function koerner(q, n, z, f, r0, r1, y0 = 0, y1 = GL_H) { q.fillStyle = f; for (let i = 0; i < n; i += 1) { q.beginPath(); q.arc(z() * GL_B, y0 + z() * (y1 - y0), r0 + z() * (r1 - r0), 0, TAU); q.fill(); } }

  // Figuren (Mitte unten bei 0, 0; h: Höhe).
  const FIGUR = {
    krieger(q, h, f, g) {
      const s = h / 100; q.save(); q.scale(s, s); q.fillStyle = f; q.strokeStyle = f; q.lineCap = "round"; q.lineJoin = "round";
      q.lineWidth = 2.4; q.beginPath(); q.moveTo(-34, -30); q.lineTo(38, -92); q.stroke();
      q.lineWidth = 9; q.beginPath(); q.moveTo(-4, -44); q.lineTo(14, -26); q.lineTo(8, -3); q.lineTo(16, -2); q.moveTo(-6, -44); q.lineTo(-14, -22); q.lineTo(-30, -6); q.lineTo(-24, -2); q.stroke();
      q.beginPath(); q.moveTo(-14, -72); q.lineTo(8, -72); q.lineTo(7, -40); q.lineTo(-13, -38); q.closePath(); q.fill();
      q.beginPath(); q.arc(0, -82, 7.5, 0, TAU); q.fill(); q.beginPath(); q.moveTo(-16, -78); q.bezierCurveTo(-18, -102, 6, -104, 12, -92); q.lineTo(4, -92); q.bezierCurveTo(-4, -96, -10, -90, -10, -78); q.closePath(); q.fill();
      q.beginPath(); q.arc(4, -56, 17, 0, TAU); q.fill(); q.strokeStyle = g; q.lineWidth = 1.7; q.beginPath(); q.arc(4, -56, 13, 0, TAU); q.stroke(); q.beginPath(); spirale(q, 4, -56, 9, 0, 2); q.stroke(); q.beginPath(); q.moveTo(-11, -47); q.lineTo(-12, -40); q.moveTo(-15, -92); q.lineTo(-4, -99); q.stroke();
      q.restore();
    },
    pferd(q, h, f, g) {
      const s = h / 100; q.save(); q.scale(s, s); q.fillStyle = f; q.strokeStyle = f; q.lineCap = "round"; q.lineJoin = "round";
      q.beginPath(); q.moveTo(-34, -58); q.bezierCurveTo(-20, -68, 6, -58, 20, -64); q.bezierCurveTo(26, -80, 30, -90, 40, -94); q.lineTo(43, -100); q.lineTo(46, -92); q.bezierCurveTo(56, -84, 60, -76, 62, -72); q.quadraticCurveTo(58, -66, 50, -72); q.bezierCurveTo(44, -70, 40, -56, 34, -46); q.bezierCurveTo(20, -36, -18, -38, -34, -42); q.closePath(); q.fill();
      q.lineWidth = 5; q.beginPath(); q.moveTo(30, -48); q.lineTo(44, -34); q.lineTo(40, -18); q.moveTo(26, -44); q.lineTo(34, -22); q.lineTo(28, -3); q.moveTo(-30, -48); q.lineTo(-24, -26); q.lineTo(-32, -4); q.moveTo(-34, -48); q.lineTo(-42, -28); q.lineTo(-54, -12); q.stroke();
      q.lineWidth = 6; q.beginPath(); q.moveTo(-34, -54); q.bezierCurveTo(-52, -60, -50, -30, -62, -28); q.stroke();
      q.strokeStyle = g; q.lineWidth = 1.6; q.beginPath(); for (let i = 0; i < 6; i += 1) { q.moveTo(22 + i * 3.4, -66 - i * 5); q.lineTo(28 + i * 3.2, -60 - i * 5); } q.moveTo(-20, -56); q.quadraticCurveTo(-14, -48, -20, -42); q.stroke();
      q.restore();
    },
    delfin(q, h, f, g) {
      const s = h / 60; q.save(); q.scale(s, s); q.fillStyle = f; q.beginPath(); q.moveTo(48, -22); q.bezierCurveTo(30, -48, -10, -52, -34, -20); q.bezierCurveTo(-38, -14, -44, -10, -56, -14); q.bezierCurveTo(-50, -4, -50, 0, -54, 8); q.bezierCurveTo(-40, 4, -34, 0, -28, -8); q.bezierCurveTo(-8, -26, 18, -20, 34, -16); q.quadraticCurveTo(44, -16, 48, -22); q.closePath(); q.fill(); q.beginPath(); q.moveTo(-6, -43); q.quadraticCurveTo(-10, -58, -22, -58); q.quadraticCurveTo(-18, -46, -20, -36); q.closePath(); q.fill(); q.strokeStyle = g; q.lineWidth = 2; q.beginPath(); q.moveTo(-26, -14); q.bezierCurveTo(-6, -32, 18, -28, 36, -21); q.stroke(); q.fillStyle = g; q.beginPath(); q.arc(30, -27, 2, 0, TAU); q.fill(); q.restore();
    },
    eule(q, h, f, g) {
      const s = h / 100; q.save(); q.scale(s, s); q.fillStyle = f; q.beginPath(); q.moveTo(-24, -92); q.quadraticCurveTo(0, -84, 24, -92); q.bezierCurveTo(36, -70, 34, -26, 10, -6); q.lineTo(-10, -6); q.bezierCurveTo(-34, -26, -36, -70, -24, -92); q.closePath(); q.fill(); q.fillStyle = g; for (const x of [-11, 11]) { q.beginPath(); q.arc(x, -72, 9.5, 0, TAU); q.fill(); } q.fillStyle = f; for (const x of [-11, 11]) { q.beginPath(); q.arc(x, -72, 4.6, 0, TAU); q.fill(); } q.fillStyle = g; q.beginPath(); q.moveTo(-3.5, -65); q.lineTo(3.5, -65); q.lineTo(0, -56); q.closePath(); q.fill(); q.strokeStyle = g; q.lineWidth = 1.8; for (let j = 0; j < 4; j += 1) for (let i = -2; i <= 2; i += 1) { q.beginPath(); q.arc(i * 8 + (j % 2) * 4 - 2, -48 + j * 9, 3.4, 0, Math.PI); q.stroke(); } q.strokeStyle = f; q.lineWidth = 3; q.beginPath(); for (const x of [-7, 7]) { q.moveTo(x, -8); q.lineTo(x, 0); q.moveTo(x - 5, 0); q.lineTo(x + 5, 0); } q.stroke(); q.restore();
    },
    krake(q, h, f, g) {
      const s = h / 100; q.save(); q.scale(s, s); q.strokeStyle = f; q.fillStyle = f; q.lineCap = "round"; q.lineJoin = "round";
      for (const m of [-1, 1]) for (let i = 0; i < 4; i += 1) { const l = [[30, -86, 14], [44, -60, 13], [42, -30, 12], [20, -10, 11]][i]; q.lineWidth = 7.4 - i * 0.6; q.beginPath(); q.moveTo(m * 7, -50 + i * 4); q.quadraticCurveTo(m * (14 + i * 3), l[1] + (i < 2 ? 22 : 2), m * (l[0] - 4), l[1] + (i < 2 ? 8 : 6)); q.stroke(); q.lineWidth = 4.4; q.beginPath(); for (let k = 0; k <= 20; k += 1) { const t = k / 20, w = (i < 2 ? Math.PI * 0.5 : Math.PI * 0.4) - t * 1.55 * TAU, r = l[2] * (1 - t * 0.82); q[k ? "lineTo" : "moveTo"](m * (l[0] + Math.cos(w) * r), l[1] + Math.sin(w) * r); } q.stroke(); }
      q.beginPath(); q.ellipse(0, -66, 15, 21, 0, 0, TAU); q.fill(); q.beginPath(); q.ellipse(0, -46, 11, 10, 0, 0, TAU); q.fill(); q.fillStyle = g; for (const x of [-6, 6]) { q.beginPath(); q.arc(x, -53, 5, 0, TAU); q.fill(); } q.fillStyle = f; for (const x of [-6, 6]) { q.beginPath(); q.arc(x, -53, 2.2, 0, TAU); q.fill(); } q.fillStyle = g; for (let i = 0; i < 5; i += 1) { q.beginPath(); q.arc((i - 2) * 4.6, -72 - (i % 2) * 5, 1.5, 0, TAU); q.fill(); }
      q.restore();
    },
    kranich(q, h, f, g) {
      const s = h / 100; q.save(); q.scale(s, s); q.fillStyle = f; q.strokeStyle = f; q.lineCap = "round"; q.lineWidth = 3.4; q.beginPath(); q.moveTo(20, -52); q.bezierCurveTo(40, -58, 40, -80, 52, -84); q.stroke(); q.beginPath(); q.moveTo(50, -88); q.lineTo(70, -82); q.lineTo(52, -80); q.fill(); q.beginPath(); q.moveTo(24, -50); q.bezierCurveTo(0, -62, -20, -48, -44, -40); q.bezierCurveTo(-24, -34, 8, -34, 24, -50); q.fill(); q.beginPath(); q.moveTo(8, -52); q.bezierCurveTo(-4, -84, -28, -96, -50, -98); q.bezierCurveTo(-40, -76, -28, -56, -10, -46); q.closePath(); q.fill(); q.beginPath(); q.moveTo(6, -46); q.bezierCurveTo(6, -20, -4, -6, -18, 2); q.bezierCurveTo(-20, -18, -16, -34, -10, -44); q.closePath(); q.fill(); q.strokeStyle = g; q.lineWidth = 1.7; q.beginPath(); for (let i = 0; i < 5; i += 1) { q.moveTo(-4 - i * 5, -58 - i * 4); q.lineTo(-16 - i * 7, -80 - i * 3.4); } q.stroke(); q.strokeStyle = f; q.lineWidth = 2; q.beginPath(); q.moveTo(-40, -40); q.lineTo(-70, -34); q.moveTo(-40, -38); q.lineTo(-68, -28); q.stroke(); q.fillStyle = "#c8302a"; q.beginPath(); q.arc(53, -87, 3, 0, TAU); q.fill(); q.restore();
    },
    fisch(q, h, f, g) { const s = h / 60; q.save(); q.scale(s, s); q.fillStyle = f; q.beginPath(); q.moveTo(44, -28); q.bezierCurveTo(24, -52, -8, -46, -26, -28); q.lineTo(-48, -44); q.quadraticCurveTo(-40, -28, -48, -12); q.lineTo(-26, -28); q.bezierCurveTo(-8, -10, 24, -4, 44, -28); q.closePath(); q.fill(); q.strokeStyle = g; q.lineWidth = 2; q.beginPath(); for (let i = 0; i < 4; i += 1) { q.moveTo(14 - i * 10, -42); q.quadraticCurveTo(22 - i * 10, -28, 14 - i * 10, -14); } q.stroke(); q.fillStyle = g; q.beginPath(); q.arc(30, -31, 3.4, 0, TAU); q.fill(); q.restore(); },
    bluete(q, h, f, g) { const r = h / 2; q.save(); q.translate(0, -r); q.fillStyle = f; for (const [n, k, w0] of [[9, 1, 0], [7, 0.66, 0.3]]) for (let i = 0; i < n; i += 1) { q.save(); q.rotate((i / n) * TAU + w0); q.beginPath(); q.moveTo(0, 0); q.bezierCurveTo(-r * 0.36 * k, -r * 0.5 * k, -r * 0.2 * k, -r * k, 0, -r * 0.9 * k); q.bezierCurveTo(r * 0.2 * k, -r * k, r * 0.36 * k, -r * 0.5 * k, 0, 0); q.fill(); q.strokeStyle = g; q.lineWidth = Math.max(1, r * 0.055); q.stroke(); q.restore(); } q.fillStyle = g; q.beginPath(); q.arc(0, 0, r * 0.2, 0, TAU); q.fill(); q.restore(); },
  };
  const figuren = (q, y, h, n, l, f, g) => rundum(n, (x, b, i) => { q.save(); q.translate(x + b / 2, y); FIGUR[l[i % l.length]](q, h, f, g); q.restore(); });

  // Je Stil: der Reihe nach kleine Schritte (q, z). w: Würfe aus der Saat.
  const STILE = [
    // Attisch, schwarzfigurig – oder rotfigurig, umgekehrt.
    { name: "attisch", ton: [0.68, 0.3, 0.13], malen: (w) => {
      const rot = w[1] < 0.35, a = rot ? "#17100e" : "#cf6a30", b = rot ? "#d0692f" : "#15100f", was = [["krieger", "krieger", "pferd"], ["pferd"], ["krieger"], ["eule"], ["krieger", "eule"]][Math.floor(w[2] * 5)], n = was[0] === "eule" ? 12 : was.length === 3 ? 9 : 8;
      return [(q) => { linie(q, 0, GL_H, a); }, (q) => { linie(q, 0, 64, b); zungen(q, 72, 40, b, rot ? "#8c2f1c" : "#8c2a1a"); linie(q, 66, 4, b); }, (q) => maeander(q, 128, 34, b), (q) => { linie(q, 118, 3, b); linie(q, 170, 4, b); linie(q, 322, 5, b); linie(q, 333, 3, b); },
        (q) => figuren(q, 318, 136, n, was, b, a), (q) => wellen(q, 344, 34, b), (q) => { linie(q, 384, 3, b); linie(q, 392, 44, b); linie(q, 408, 4, rot ? "#d0692f" : "#8c2a1a"); }, (q) => { strahlen(q, 440, 54, b); linie(q, 496, 16, b); }];
    } },
    // Kobalt auf weissem Porzellan.
    { name: "kobalt", ton: [0.72, 0.62, 0.52], malen: (w) => {
      const b = w[1] < 0.6 ? "#1b3f9c" : "#14307e", h = "#6f93d8", was = w[2] < 0.4 ? "bluete" : w[2] < 0.7 ? "kranich" : "fisch", l = [(q) => { linie(q, 0, GL_H, "#f1f3f2"); }];
      l.push((q) => { linie(q, 0, 10, b); linie(q, 15, 3, b); wellen(q, 24, 38, b, 24); linie(q, 68, 4, b); }, (q) => { strahlen(q, 78, 34, h, 40); linie(q, 116, 3, b); linie(q, 122, 6, b); });
      // Eine Ranke, die rundum läuft, mit Blüten in den Bögen.
      l.push((q) => { q.strokeStyle = b; q.lineWidth = 5; q.lineCap = "round"; q.beginPath(); for (let x = 0; x <= GL_B; x += 8) q[x ? "lineTo" : "moveTo"](x, 232 + Math.sin((x / GL_B) * TAU * 5) * 54); q.stroke(); q.lineWidth = 3.4; q.beginPath(); rundum(20, (x, br, i) => { const y = 232 + Math.sin((x / GL_B) * TAU * 5) * 54; spirale(q, x + 8, y + (i % 2 ? 26 : -26), 17, i % 2 ? -1.4 : 1.4, 1.4); }); q.stroke(); });
      l.push((q) => { q.fillStyle = b; rundum(40, (x, br, i) => { const y = 232 + Math.sin((x / GL_B) * TAU * 5) * 54; blattAuf(q, x, y, 26, 7, (i % 2 ? 1 : -1) * (0.7 + (i % 3) * 0.3)); }); });
      l.push((q) => rundum(10, (x, br, i) => { const y = 232 - Math.sin(((x + br / 2) / GL_B) * TAU * 5) * 44; q.save(); q.translate(x + br / 2, y + 36); FIGUR[was](q, was === "bluete" ? 74 : 64, b, "#f1f3f2"); q.restore(); if (i < 0) q.fill(); }));
      l.push((q) => { linie(q, 330, 6, b); linie(q, 340, 3, b); schuppen(q, 372, 410, 20, b, 2.4); linie(q, 0, 0, b); }, (q) => { linie(q, 414, 14, "#f1f3f2"); linie(q, 424, 4, b); zungen(q, 434, 52, b, h, 28); linie(q, 496, 5, b); });
      return l;
    } },
    // Iznik: Türkis, Kobalt und Rot, Nelken und Tulpen – oder Sternfliesen.
    { name: "iznik", ton: [0.7, 0.42, 0.28], malen: (w) => {
      const grund = w[1] < 0.55 ? "#0f9aa0" : "#f3f1e8", t = grund === "#0f9aa0", k = "#123a86", r = "#c93a22", g = t ? "#e9f4ee" : "#15868c", l = [(q) => linie(q, 0, GL_H, grund)];
      l.push((q) => { linie(q, 0, 14, k); linie(q, 18, 4, g); rundum(32, (x, b, i) => { q.fillStyle = i % 2 ? r : k; q.beginPath(); q.arc(x + b / 2, 42, 11, 0, TAU); q.fill(); q.fillStyle = "#f6f1e2"; q.beginPath(); q.arc(x + b / 2, 42, 4, 0, TAU); q.fill(); }); linie(q, 62, 4, g); linie(q, 70, 8, k); });
      if (w[2] < 0.55) {
        l.push((q) => { rundum(9, (x, b, i) => { q.save(); q.translate(x + b / 2, 398); q.strokeStyle = t ? "#0b3b4c" : "#1f6a42"; q.lineWidth = 5; q.lineCap = "round"; for (const [dx, dy] of [[-30, -190], [2, -274], [34, -170]]) { q.beginPath(); q.moveTo(0, 0); q.bezierCurveTo(dx * 0.1, dy * 0.4, dx * 1.5, dy * 0.6, dx, dy); q.stroke(); } if (i < 0) q.fill(); q.restore(); }); });
        l.push((q) => rundum(9, (x, b) => { q.save(); q.translate(x + b / 2, 398); q.fillStyle = t ? "#0b3b4c" : "#1f6a42"; for (const [px, py, lg, wi] of [[-4, -40, 70, -2.1], [4, -60, 74, -1.0], [-8, -110, 54, -2.3], [10, -130, 50, -0.9]]) blattAuf(q, px, py, lg, 11, wi); q.restore(); }));
        l.push((q) => rundum(9, (x, b, i) => { q.save(); q.translate(x + b / 2, 398); const tulpe = (px, py, gr, f) => { q.save(); q.translate(px, py); q.fillStyle = f; q.beginPath(); q.moveTo(0, 14 * gr); q.bezierCurveTo(-26 * gr, 6 * gr, -18 * gr, -26 * gr, -15 * gr, -46 * gr); q.lineTo(-5 * gr, -20 * gr); q.lineTo(0, -52 * gr); q.lineTo(5 * gr, -20 * gr); q.lineTo(15 * gr, -46 * gr); q.bezierCurveTo(18 * gr, -26 * gr, 26 * gr, 6 * gr, 0, 14 * gr); q.fill(); q.restore(); }; tulpe(2, -274, 1, r); tulpe(-30, -190, 0.74, t ? "#f4efe0" : k); q.translate(34, -148); FIGUR.bluete(q, 46, i % 2 ? r : k, "#f6f1e2"); q.restore(); }));
      } else {
        l.push((q) => { const n = 9, b = GL_B / n; for (let j = 0; j < 3; j += 1) for (let i = 0; i < n; i += 1) { const x = (i + 0.5) * b, y = 142 + j * b; q.fillStyle = (i + j) % 2 ? k : t ? "#f3f1e8" : "#0f9aa0"; q.beginPath(); for (let e = 0; e < 16; e += 1) { const wi = (e / 16) * TAU, rr = b * (e % 2 ? 0.375 : 0.5); q[e ? "lineTo" : "moveTo"](x + Math.cos(wi) * rr, y + Math.sin(wi) * rr); } q.closePath(); q.fill(); } });
        l.push((q) => { const n = 9, b = GL_B / n; for (let j = 0; j < 3; j += 1) for (let i = 0; i < n; i += 1) { q.save(); q.translate((i + 0.5) * b, 142 + j * b + b * 0.3); FIGUR.bluete(q, b * 0.6, (i + j) % 2 ? "#f3f1e8" : r, (i + j) % 2 ? r : "#f6e7c0"); q.restore(); } });
        l.push((q) => gold(q, () => { const n = 9, b = GL_B / n; q.lineWidth = 3; q.beginPath(); for (let j = 0; j < 3; j += 1) for (let i = 0; i < n; i += 1) for (let e = 0; e <= 16; e += 1) { const wi = (e / 16) * TAU, rr = b * (e % 2 ? 0.375 : 0.5); q[e ? "lineTo" : "moveTo"]((i + 0.5) * b + Math.cos(wi) * rr, 142 + j * b + Math.sin(wi) * rr); } q.stroke(); }));
      }
      l.push((q) => { linie(q, 404, 6, k); linie(q, 414, 34, r); q.strokeStyle = "#f6f1e2"; q.lineWidth = 4; q.beginPath(); rundum(30, (x, b) => { q.moveTo(x, 431); q.quadraticCurveTo(x + b / 4, 416, x + b / 2, 431); q.quadraticCurveTo(x + b * 0.75, 446, x + b, 431); }); q.stroke(); linie(q, 452, 5, k); linie(q, 462, 50, t ? "#0c7f88" : k); });
      return l;
    } },
    // Raku: schwarz oder schneeweiss, voller Haarrisse – die Brüche mit Gold
    // geflickt.
    { name: "raku", ton: [0.3, 0.22, 0.19], malen: (w) => {
      const hell = w[1] < 0.45, l = [(q, z) => { const g = q.createLinearGradient(0, 0, 0, GL_H); if (hell) { g.addColorStop(0, "#e9e4da"); g.addColorStop(0.6, "#d7d2c6"); g.addColorStop(1, "#8f8a80"); } else { const f = w[2] < 0.5 ? ["#11302f", "#1f5a55", "#0a1414"] : ["#2a1512", "#7a2a18", "#0f0a0c"]; g.addColorStop(0, f[0]); g.addColorStop(0.45, f[1]); g.addColorStop(1, f[2]); } q.fillStyle = g; q.fillRect(0, 0, GL_B, GL_H); for (let i = 0; i < 26; i += 1) { const x = z() * GL_B, y = z() * GL_H, r = 40 + z() * 120, k = q.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, hell ? "rgba(120,140,140,0.22)" : "rgba(90,200,180,0.16)"); k.addColorStop(1, "rgba(0,0,0,0)"); q.fillStyle = k; q.fillRect(x - r, y - r, 2 * r, 2 * r); } }];
      for (let t = 0; t < 3; t += 1) l.push((q, z) => { q.strokeStyle = hell ? "rgba(30,28,30,0.7)" : "rgba(4,6,8,0.75)"; q.lineWidth = 1.3; q.beginPath(); for (let i = 0; i < 46; i += 1) { let x = z() * GL_B, y = z() * GL_H, wi = z() * TAU; q.moveTo(x, y); for (let j = 0; j < 9; j += 1) { wi += (z() - 0.5) * 1.5; x += Math.cos(wi) * 17; y += Math.sin(wi) * 17; q.lineTo(x, y); } } q.stroke(); });
      l.push((q, z) => gold(q, (() => { const wege = []; for (let i = 0; i < 6; i += 1) { let x = (i + 0.3 + z() * 0.4) * (GL_B / 6), y = z() < 0.5 ? 0 : 120 + z() * 200, wi = Math.PI * (0.3 + z() * 0.4); const zweig = (x0, y0, w0, n, br) => { const p = [[x0, y0]]; for (let j = 0; j < n; j += 1) { w0 += (z() - 0.5) * 0.9; x0 += Math.cos(w0) * 34; y0 += Math.sin(w0) * 34; p.push([x0, y0]); if (br > 3 && z() < 0.34) zweig(x0, y0, w0 + (z() < 0.5 ? -1 : 1) * (0.7 + z() * 0.5), 3 + Math.floor(z() * 4), br * 0.62); } wege.push([p, br]); }; zweig(x, y, wi, 12, 7); } return () => { q.lineCap = "round"; q.lineJoin = "round"; for (const [p, br] of wege) { q.lineWidth = br; q.beginPath(); p.forEach(([x, y], i) => q[i ? "lineTo" : "moveTo"](x, y)); q.stroke(); } }; })()));
      l.push((q) => gold(q, () => { q.fillRect(0, 0, GL_B, 9); }));
      return l;
    } },
    // Bauhaus: Kreise, Bögen, Balken.
    { name: "bauhaus", ton: [0.62, 0.44, 0.3], malen: (w) => {
      const F = [["#f1e6d0", "#d8362a", "#1f4e9a", "#f0b429", "#161616"], ["#1b1c22", "#e8543a", "#f1e6d0", "#3fa7a0", "#f0b429"], ["#ecd9c0", "#e0683c", "#22405e", "#9ab8a8", "#161616"]][Math.floor(w[1] * 3)], n = 8, l = [(q) => linie(q, 0, GL_H, F[0])];
      for (let j = 0; j < 4; j += 1) l.push((q, z) => { const b = GL_B / n, y = 18 + j * 120; for (let i = 0; i < n; i += 1) { const x = i * b, a = F[1 + Math.floor(z() * 4)], c = F[1 + Math.floor(z() * 4)], t = Math.floor(z() * 7), r = Math.floor(z() * 4); q.save(); q.translate(x + b / 2, y + 58); q.rotate((r * Math.PI) / 2); q.scale(b / 128, 0.92); q.fillStyle = a; if (t === 0) { q.beginPath(); q.arc(0, 0, 52, 0, TAU); q.fill(); q.fillStyle = c; q.beginPath(); q.arc(0, 0, 26, 0, TAU); q.fill(); } else if (t === 1) { q.beginPath(); q.arc(-64, 64, 120, -Math.PI / 2, 0); q.lineTo(-64, 64); q.fill(); q.fillStyle = F[0]; q.beginPath(); q.arc(-64, 64, 78, -Math.PI / 2, 0); q.lineTo(-64, 64); q.fill(); q.fillStyle = c; q.beginPath(); q.arc(-64, 64, 40, -Math.PI / 2, 0); q.lineTo(-64, 64); q.fill(); } else if (t === 2) { q.fillRect(-64, -64, 64, 128); q.fillStyle = c; q.beginPath(); q.arc(0, 0, 46, -Math.PI / 2, Math.PI / 2); q.fill(); } else if (t === 3) { for (let k = 0; k < 5; k += 1) q.fillRect(-60 + k * 25, -60, 12, 120); } else if (t === 4) { q.beginPath(); q.moveTo(-62, 62); q.lineTo(62, 62); q.lineTo(-62, -62); q.fill(); q.fillStyle = c; q.beginPath(); q.arc(26, -26, 24, 0, TAU); q.fill(); } else if (t === 5) { q.fillRect(-62, -12, 124, 24); q.fillStyle = c; q.fillRect(-12, -62, 24, 124); } else { q.beginPath(); q.arc(0, -6, 58, 0, Math.PI); q.fill(); q.fillStyle = c; q.beginPath(); q.arc(0, -10, 34, Math.PI, TAU); q.fill(); } q.restore(); } });
      l.push((q) => { linie(q, 0, 14, F[4]); linie(q, 498, 14, F[4]); });
      return l;
    } },
    // Majolika: Zitronen, blaue Bänder, gelbe Bögen.
    { name: "majolika", ton: [0.74, 0.5, 0.34], malen: (w) => {
      const b = "#1d4fa0", o = w[1] < 0.5, l = [(q) => linie(q, 0, GL_H, o ? "#f6f2e6" : "#1f55a6")], blau = o ? b : "#f3ead2";
      l.push((q) => { linie(q, 0, 16, "#f0a71e"); linie(q, 20, 6, blau); zungen(q, 30, 44, "#f0a71e", blau, 30); linie(q, 82, 6, blau); linie(q, 92, 4, "#3a8a4e"); });
      l.push((q, z) => rundum(8, (x, br, i) => { q.save(); q.translate(x + br / 2, 210 + (i % 2) * 76); for (let k = 0; k < 7; k += 1) { q.fillStyle = k % 2 ? "#2f7d46" : "#4c9e52"; blattAuf(q, (z() - 0.5) * 40, (z() - 0.5) * 30, 58 + z() * 22, 14, (k / 7) * TAU + z() * 0.4); } q.restore(); }));
      l.push((q, z) => rundum(8, (x, br, i) => { q.save(); q.translate(x + br / 2, 210 + (i % 2) * 76); const zi = (px, py, wi, g) => { q.save(); q.translate(px, py); q.rotate(wi); q.scale(g, g); const v = q.createRadialGradient(-10, -10, 3, 0, 0, 40); v.addColorStop(0, "#fff2a0"); v.addColorStop(0.5, "#f8cf2e"); v.addColorStop(1, "#dd8f14"); q.fillStyle = v; q.beginPath(); q.moveTo(-44, 0); q.bezierCurveTo(-34, -6, -30, -27, 0, -27); q.bezierCurveTo(28, -27, 32, -8, 45, -2); q.bezierCurveTo(32, 8, 28, 27, 0, 27); q.bezierCurveTo(-30, 27, -34, 6, -44, 0); q.fill(); q.restore(); }; zi(-14, 6, 0.5 + z() * 0.5, 0.95); zi(20, -12, -0.7 + z() * 0.4, 0.82); FIGUR.bluete(q, 30, "#ffffff", "#f0a71e"); q.restore(); }));
      l.push((q) => { q.strokeStyle = blau; q.lineWidth = 3; q.beginPath(); rundum(8, (x, br, i) => { const y = 286 - (i % 2) * 76; spirale(q, x + br / 2, y, 20, i, 1.7); spirale(q, x + br / 2 + 26, y + 26, 11, i + 2, 1.4); }); q.stroke(); });
      l.push((q) => { linie(q, 372, 5, blau); linie(q, 382, 40, "#f0a71e"); q.fillStyle = o ? b : "#1f55a6"; rundum(24, (x, br) => { q.beginPath(); q.moveTo(x + br / 2, 385); q.lineTo(x + br * 0.92, 402); q.lineTo(x + br / 2, 419); q.lineTo(x + br * 0.08, 402); q.closePath(); q.fill(); }); linie(q, 426, 5, blau); }, (q) => { wellen(q, 440, 40, blau, 20); linie(q, 488, 24, "#2f7d46"); });
      return l;
    } },
    // Minoisch: der Krake und was im Meer sonst schwimmt.
    { name: "minoisch", ton: [0.72, 0.46, 0.27], malen: (w) => {
      const f = w[1] < 0.6 ? "#3a1d14" : "#8a2f1a", g = "#ecd2a0", d = w[2] < 0.5, l = [(q, z) => { linie(q, 0, GL_H, g); koerner(q, 260, z, "rgba(150,90,40,0.16)", 1, 4); }];
      l.push((q) => { linie(q, 0, 26, f); linie(q, 32, 5, f); linie(q, 44, 3, f); wellen(q, 54, 34, f, 20); }, (q) => figuren(q, 372, 262, 5, ["krake"], f, g));
      l.push((q, z) => { for (let i = 0; i < 15; i += 1) { const x = (i + 0.5) * (GL_B / 15), y = 116 + (i % 3) * 110; if (i % 3 === 1) continue; q.save(); q.translate(x, y + 40); q.fillStyle = f; if (d) { q.beginPath(); for (let e = 0; e < 10; e += 1) { const wi = (e / 10) * TAU, r = e % 2 ? 5 : 15; q[e ? "lineTo" : "moveTo"](Math.cos(wi) * r, Math.sin(wi) * r); } q.fill(); } else { q.strokeStyle = f; q.lineWidth = 2.6; q.beginPath(); for (let k = -2; k <= 2; k += 1) { q.moveTo(0, 12); q.quadraticCurveTo(k * 8, 0, k * 11, -15 + Math.abs(k) * 3); } q.stroke(); } q.restore(); } koerner(q, 60, z, f, 1.5, 3.4, 100, 372); });
      l.push((q) => { linie(q, 384, 5, f); linie(q, 394, 3, f); linie(q, 404, 34, f); rundum(28, (x, b) => { q.fillStyle = g; q.beginPath(); q.arc(x + b / 2, 421, 8, 0, TAU); q.fill(); q.fillStyle = f; q.beginPath(); q.arc(x + b / 2, 421, 3, 0, TAU); q.fill(); }); }, (q) => { strahlen(q, 446, 50, f, 22); linie(q, 498, 14, f); });
      return l;
    } },
    // Kristallglasur: Farben, die ineinanderlaufen, mit Sternen darin.
    { name: "kristall", ton: [0.5, 0.42, 0.37], malen: (w) => {
      const F = [["#0c2f52", "#1c7a8c", "#e2c07a", "#f4ecd2"], ["#3a1240", "#b13a5c", "#f0a24a", "#ffe9b8"], ["#0f3a2c", "#3f9a6c", "#d9e2a0", "#fffbe0"], ["#14183c", "#4658b8", "#9ac8e8", "#f4faff"]][Math.floor(w[1] * 4)], l = [(q) => { const g = q.createLinearGradient(0, 0, 0, GL_H); g.addColorStop(0, F[2]); g.addColorStop(0.16, F[1]); g.addColorStop(0.62, F[0]); g.addColorStop(1, F[1]); q.fillStyle = g; q.fillRect(0, 0, GL_B, GL_H); }];
      l.push((q, z) => { for (let i = 0; i < 70; i += 1) { const x = (i / 70) * GL_B + z() * 8, b = 4 + z() * 13, h = 70 + z() * 170, g = q.createLinearGradient(0, 30, 0, 30 + h); g.addColorStop(0, `${F[2]}cc`); g.addColorStop(1, `${F[1]}00`); q.fillStyle = g; q.beginPath(); q.moveTo(x - b, 20); q.lineTo(x + b, 20); q.lineTo(x + b * 0.4, 30 + h); q.lineTo(x - b * 0.4, 30 + h); q.fill(); } });
      for (let t = 0; t < 4; t += 1) l.push((q, z) => { for (let i = 0; i < 6; i += 1) { const x = 60 + z() * (GL_B - 120), y = 110 + z() * 340, r = 18 + z() * 46; q.save(); q.translate(x, y); q.rotate(z() * TAU); q.lineWidth = 1.1; for (let k = 0; k < 44; k += 1) { const wi = (k / 44) * TAU, rr = r * (0.72 + 0.28 * z()); q.strokeStyle = k % 3 ? `${F[3]}66` : `${F[2]}aa`; q.beginPath(); q.moveTo(0, 0); q.lineTo(Math.cos(wi) * rr, Math.sin(wi) * rr); q.stroke(); } const g = q.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, `${F[3]}cc`); g.addColorStop(0.3, `${F[2]}44`); g.addColorStop(0.92, `${F[3]}22`); g.addColorStop(1, `${F[3]}00`); q.fillStyle = g; q.beginPath(); q.arc(0, 0, r, 0, TAU); q.fill(); q.restore(); } });
      if (w[2] < 0.5) l.push((q) => gold(q, () => { q.fillRect(0, 0, GL_B, 12); q.fillRect(0, 494, GL_B, 6); }));
      return l;
    } },
    // Wellen und Kraniche: Indigo und Gold.
    { name: "indigo", ton: [0.6, 0.5, 0.42], malen: (w) => {
      const F = w[1] < 0.5 ? ["#12224e", "#e8eef4", "#7fa0d0"] : w[1] < 0.8 ? ["#e9e2d0", "#1a2f66", "#8c3a3a"] : ["#7a1a1c", "#f0dcb0", "#d08a4a"], l = [(q) => linie(q, 0, GL_H, F[0])];
      l.push((q) => schuppen(q, 372, 512, 32, F[1], 2.6), (q) => { linie(q, 0, 22, F[1]); linie(q, 28, 4, F[2]); }, (q) => figuren(q, 262, 118, 6, ["kranich"], F[1], F[0]));
      l.push((q, z) => { q.fillStyle = `${F[2]}`; for (let i = 0; i < 9; i += 1) { const x = 60 + (i / 9) * GL_B, y = i % 2 ? 90 + z() * 30 : 300 + z() * 26; for (let k = 0; k < 4; k += 1) { q.beginPath(); q.ellipse(x + k * 17 - 26, y + (k % 2) * 6, 22, 7, 0, 0, TAU); q.fill(); } } });
      l.push((q) => gold(q, () => { q.lineWidth = 4; q.beginPath(); rundum(6, (x, b) => { q.moveTo(x + 30, 112); q.arc(x + 4, 112, 26, 0, Math.PI * 1.98); }); q.stroke(); q.fillRect(0, 22, GL_B, 5); q.fillRect(0, 340, GL_B, 4); }));
      return l;
    } },
  ];
  const wuerfe = (T) => { const z = wuerfelVon(T.stil * 7 + 3); return [z(), z(), z(), z()]; };
  // Zwei gleiche Stile nie hintereinander: Der Stil wandert mit der Nummer.
  const stilVon = (T) => STILE[(Math.floor(wuerfe(T)[0] * 3) + T.k * 4) % STILE.length];
  const tonFarbe = (T) => stilVon(T).ton;

  function glasurBeginnen(T) {
    if (!bild.ok) return;
    if (glasurAuftrag) glasurAlles();
    glasurAuftrag = { k: T.k, slot: T.k % GLASUREN, z: wuerfelVon(T.stil + 77), l: stilVon(T).malen(wuerfe(T)), i: 0 };
  }
  function glasurSchritt() {
    const A = glasurAuftrag;
    if (!A) return;
    glasurBild ||= leinwand(GL_B, GL_H);
    const q = glasurBild.getContext("2d");
    if (A.i < A.l.length) { q.save(); if (A.i === 0) q.clearRect(0, 0, GL_B, GL_H); A.l[A.i](q, A.z); q.restore(); A.i += 1; return; }
    gl.bindTexture(gl.TEXTURE_2D, bild.tex.glasur[A.slot]);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, glasurBild);
    gl.generateMipmap(gl.TEXTURE_2D);
    glasurAuftrag = null;
  }
  function glasurAlles() { while (glasurAuftrag) glasurSchritt(); }
  function glasurVoraus() { if (state.S) glasurBeginnen(state.S.T); }
  function glasurFertig(k) { if (glasurAuftrag && glasurAuftrag.k <= k) glasurAlles(); }

  // ---------------------------------------------------------------------------
  // Spritzer, Funken, Scherben
  // ---------------------------------------------------------------------------
  const TEILE_N = 240;
  const teile = Array.from({ length: TEILE_N }, () => ({ da: false, nr: 0, x: 0, y: 0, vx: 0, vy: 0, l: 0, l0: 1, g: 0.1, gz: 0, w: 0, dw: 0, r: 1, gr: 1, b: 1, a: 1, add: false, fall: 0, luft: 0, boden: -9 }));
  let teilNr = 0;
  const streu = (v) => (Math.random() * 2 - 1) * v;
  // Orte in Einheiten, vom Fuss des Gefässes aus.
  function teil(nr, x, y, vx, vy, leben, gross, farbe, o) {
    const t = teile[teilNr]; teilNr = (teilNr + 1) % TEILE_N;
    t.da = true; t.nr = nr; t.x = x; t.y = y; t.vx = vx; t.vy = vy; t.l = leben; t.l0 = leben; t.g = gross; t.r = farbe[0]; t.gr = farbe[1]; t.b = farbe[2];
    t.a = o?.a ?? 1; t.add = Boolean(o?.add); t.fall = o?.fall ?? 0; t.luft = o?.luft ?? 0; t.w = o?.w ?? Math.random() * TAU; t.dw = o?.dw ?? 0; t.gz = o?.gz ?? 0; t.boden = o?.boden ?? -9;
    return t;
  }
  function teileLeeren() { for (const t of teile) t.da = false; }
  function teileTakt(dt) {
    for (const t of teile) {
      if (!t.da) continue;
      t.l -= dt;
      if (t.l <= 0) { t.da = false; continue; }
      t.vy -= t.fall * dt; const br = Math.max(0, 1 - t.luft * dt); t.vx *= br; t.vy *= br;
      t.x += t.vx * dt; t.y += t.vy * dt; t.w += t.dw * dt; t.g += t.gz * dt;
      if (t.y < t.boden && t.vy < 0) { t.y = t.boden; t.vy *= -0.28; t.vx *= 0.4; t.dw *= 0.3; }
    }
  }
  const wenige = (n) => (ruhig() ? Math.ceil(n * 0.4) : n);
  const tonHell = [0, 0, 0];
  function tonLicht(T, k = 1) { const f = T ? tonFarbe(T) : TOPF0.ton; for (let i = 0; i < 3; i += 1) tonHell[i] = Math.sqrt(f[i] * k * (licht.umg[i] * 1.2 + licht.sonne[i] * 0.6 + licht.lampe[i] * 0.6)); return tonHell; }
  function spritzen(S, n, kraft, y = S.h) {
    const f = tonLicht(S.T);
    for (let i = 0; i < wenige(n); i += 1) { const s = Math.random() < 0.5 ? -1 : 1, r = kern.sollRand(S); teil(Math.random() < 0.6 ? B.tropfen : B.staub, S.mitte + s * r, y + streu(0.06), s * (0.5 + Math.random() * 1.9) * kraft, (0.4 + Math.random() * 1.5) * kraft, 0.45 + Math.random() * 0.4, 0.018 + Math.random() * 0.035, f, { fall: 6.5, w: 0 }); }
  }
  function aufklatschen(T) {
    const f = tonLicht(T), r = kern.sollBei(T, 0.1);
    for (let i = 0; i < wenige(16); i += 1) { const s = streu(1); teil(i % 3 ? B.tropfen : B.klecks, s * r, 0.05, s * (0.9 + Math.random() * 1.6), 0.5 + Math.random() * 1.4, 0.4 + Math.random() * 0.3, 0.02 + Math.random() * 0.04, f, { fall: 7, w: 0 }); }
  }
  // Alles sackt zusammen: Der Ton fliegt in Fetzen von der Scheibe.
  function zusammenklatschen(S) {
    const f = tonLicht(S.T);
    for (let i = 0; i < wenige(70); i += 1) {
      const y = Math.random() * S.h, s = streu(1), r = kern.sollBei(S.T, y);
      teil([B.klecks, B.klecks2, B.tropfen][i % 3], S.mitte + s * r, y * 0.8, s * (0.8 + Math.random() * 3.6), 0.3 + Math.random() * 3.2, 0.7 + Math.random() * 0.7, 0.03 + Math.random() * Math.random() * 0.17, f, { fall: 7.5, dw: streu(7), boden: -0.35 - Math.random() * 0.3 });
    }
    // Ein paar Klumpen fliegen dem Betrachter an die Scheibe.
    if (!ruhig()) for (let i = 0; i < 6; i += 1) state.linse.push({ x: 0.08 + Math.random() * 0.84, y: 0.1 + Math.random() * 0.72, g: 14 + Math.random() * 30, nr: i % 2 ? B.platsch : B.platsch2, t: -0.1 - Math.random() * 0.14, w: Math.random() * TAU, v: 6 + Math.random() * 16 });
  }
  function goldregen(T) {
    for (let i = 0; i < wenige(46); i += 1) { const y = Math.random() * T.H, s = streu(1), r = kern.sollBei(T, y); teil(i % 3 ? B.stern : B.schein, s * r, y, s * (0.3 + Math.random()), 0.3 + Math.random() * 1.6, 0.7 + Math.random() * 0.8, 0.05 + Math.random() * 0.1, [1, 0.8, 0.38], { add: true, fall: 1.2, luft: 1.2, dw: streu(4) }); }
  }
  state.linse = [];

  // ---------------------------------------------------------------------------
  // Was nebenher geschieht (Bild und Klang, nie die Regel)
  // ---------------------------------------------------------------------------
  function nebenbei(dt) {
    const S = state.S, laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    state.stoss = Math.max(0, state.stoss - dt * 2.8);
    state.griff += ((laeuft && S.haelt ? 1 : 0) - state.griff) * Math.min(1, dt * 12);
    state.auf += dt;
    // Die Scheibe dreht von Gefäss zu Gefäss schneller.
    const tempo = state.phase === "bereit" ? 0.8 : state.endet ? 0.25 : 1.15 + Math.min(2.1, S.k * 0.062);
    state.tempo += (tempo - state.tempo) * Math.min(1, dt * (state.endet ? 2.2 : 2));
    state.dreh = (state.dreh + state.tempo * dt) % 1000;
    state.eiern += (S.eiern - state.eiern) * Math.min(1, dt * 16);
    const tag = clamp((S.k - 1 + (S.T ? clamp(S.h / S.T.H, 0, 1) : 0) * 0.6) / 21, 0, 1);
    state.tag += (tag - state.tag) * Math.min(1, dt * (Math.abs(tag - state.tag) > 0.3 ? 9 : 1.4));
    // Beim Ziehen spritzt Schlicker; eiert es, immer mehr.
    if (laeuft && S.haelt && Math.random() < dt * (5 + 60 * state.eiern * state.eiern)) spritzen(S, 1 + Math.floor(state.eiern * 3), 0.6 + state.eiern);
    if (laeuft && S.trocken > S.h - 0.32 && S.t > S.T.nass) {
      ton("toepferscheibe.knistern", { laut: 0.35 + 0.5 * clamp((S.trocken - S.h + 0.32) / 0.4, 0, 1) }, 210);
      if (Math.random() < dt * 26) { const s = Math.random() < 0.5 ? -1 : 1, y = Math.min(S.h, S.trocken); teil(B.scherbe2, S.mitte + s * kern.sollBei(S.T, y), y, s * (0.3 + Math.random()), 0.4, 0.5, 0.025, [0.9, 0.72, 0.56], { fall: 6, dw: streu(9) }); }
    }
    if (laeuft && state.eiern > 0.45) ton("toepferscheibe.aechzen", { laut: 0.25 + 0.75 * (state.eiern - 0.45) / 0.55, hoehe: 0.85 + 0.35 * state.eiern }, 520 - 300 * state.eiern);
    // Staub im Licht.
    if (Math.random() < dt * (ruhig() ? 2 : 9) && bild.fenster) { const u = Math.random(); teil(B.staub, lerp((bild.fenster.x - view.mx) / view.s, 0.9, u) + streu(0.7), lerp((view.gy - bild.fenster.o) / view.s - 0.8, 0.2, u) + streu(0.4), 0.05 + streu(0.1), -0.03 + streu(0.07), 3 + Math.random() * 2, 0.008 + Math.random() * 0.014, [1, 0.9, 0.7], { add: true, a: 0.7 * (1 - 0.7 * state.tag) }); }
    if (state.streifen) { state.streifen.t += dt; if (state.streifen.t > 0.8) state.streifen = null; }
    for (let i = state.zahlen.length - 1; i >= 0; i -= 1) { state.zahlen[i].t += dt; if (state.zahlen[i].t > 1.15) state.zahlen.splice(i, 1); }
    for (const l of state.linse) { l.t += dt; if (l.t > 0) l.y += (l.v * dt) / Math.max(200, view.cssH); }
    if (state.verlust) state.verlust.t += dt;
    flugTakt(dt);
    katzeTakt(dt, laeuft);
    teileTakt(dt);
    hinweisTakt();
    if (bild.ok) glasurSchritt();
  }

  // Ein fertiges Gefäss: die Flammen hinauf (FEUER), die Glasur herunter
  // (GLAS), dann ins Regal – oder zurück in den Hof.
  const FEUER = 0.34, GLAS = 0.42;
  function flugTakt(dt) {
    for (let i = state.flug.length - 1; i >= 0; i -= 1) {
      const V = state.flug[i], F = V.F, H = F.H;
      V.t += dt; V.dreh += dt * state.tempo * Math.max(0.12, 1 - V.t * 0.9);
      if (V.t < FEUER + 0.08) for (let n = 0; n < (ruhig() ? 1 : 3); n += 1) { const y = clamp(V.t / FEUER, 0, 1) * H * (0.5 + 0.6 * Math.random()), s = streu(1); teil([B.flamme, B.flamme2, B.flamme3][n], s * kern.sollBei(F.T, y) * 1.05, y + 0.1, s * 0.3, 1.6 + Math.random() * 2, 0.22 + Math.random() * 0.2, 0.26 + Math.random() * 0.24, n ? [1, 0.42, 0.08] : [1, 0.75, 0.3], { add: true, a: 0.75, w: streu(0.3), gz: 0.3 }); }
      if (!F.zurueck && !V.klang && V.t > FEUER + GLAS * 0.62) { V.klang = 1; if (!F.gold) ton("toepferscheibe.klang", { laut: 0.55 + 0.35 * F.q, note: F.note }, 0); }
      if (F.zurueck && !V.klang && V.t > 0.72) {
        V.klang = 1; ton("toepferscheibe.scherben", { laut: 0.9 }, 0);
        hinweis(state.S.zurueck >= K.LEBEN ? "Schon wieder zurück – das war der letzte Kunde" : "Der Kunde gibt es zurück. Noch so eines, und es ist Schluss.", 2.6);
        const f = [0.86, 0.5, 0.32], P = flugOrt(V), x = (P.x - view.mx) / view.s, y = (view.gy - P.y) / view.s;
        for (let n = 0; n < wenige(26); n += 1) teil(n % 2 ? B.scherbe : B.scherbe2, x + streu(0.35), y + Math.random() * 0.5, streu(2.6), 0.6 + Math.random() * 2.6, 0.7 + Math.random() * 0.5, 0.05 + Math.random() * 0.1, f, { fall: 8, dw: streu(10), boden: -0.62 });
      }
      if (V.t >= V.dauer) { if (!F.zurueck) insRegal(V); state.flug.splice(i, 1); }
    }
  }
  const ort = { x: 0, y: 0, s: 1, kipp: 0, weg: 0 };
  // Wo ein fertiges Gefäss gerade ist (Fuss, CSS-Pixel) und wie gross.
  function flugOrt(V) {
    const F = V.F, s = view.s;
    if (F.zurueck) {
      const u = clamp((V.t - 0.3) / 0.42, 0, 1), se = F.k % 2 ? -1 : 1;
      ort.x = view.mx + se * u * 1.25 * s; ort.y = view.gy - (Math.sin(u * Math.PI) * 0.9 - u * u * 0.3) * s; ort.s = s * (1 - 0.25 * u); ort.kipp = -se * u * 2.4; ort.weg = u >= 1 ? 1 : 0;
      return ort;
    }
    const L = fachOrt(state.regal.length + state.flug.filter((o) => !o.F.zurueck && o !== V && o.t > V.t).length, state.regal.length + 1);
    const los = Math.min(V.dauer - 0.42, 0.62), a = weich(0.1, 0.4, V.t), u = weich(los, V.dauer, V.t), f = u * u;
    ort.x = lerp(view.mx, L.x, u); ort.y = lerp(view.gy - 0.13 * s * a - Math.sin(u * Math.PI) * s * 0.5, L.y, f * (3 - 2 * f)); ort.s = lerp(s * (1 + 0.03 * a), L.s, u); ort.kipp = Math.sin(u * Math.PI) * 0.22 * (L.x < view.mx ? 1 : -1); ort.weg = 0;
    return ort;
  }

  // --- Das Regal ---
  const fach = { x: 0, y: 0, s: 1 };
  // Der Platz des i-ten Gefässes, wenn n im Regal stehen: Wird es eng, rücken
  // alle zusammen.
  function fachOrt(i, n) {
    const R = bild.regal, z = R.y.length, je = Math.max(R.je, Math.ceil(n / z)), j = Math.floor(i / je), b = (R.r - R.l) / je;
    fach.x = R.l + b * ((i % je) + 0.5); fach.y = R.y[Math.min(z - 1, j)] + 1; fach.s = Math.min((R.h * 0.92) / 3.3, (Math.max(b, (R.r - R.l) / R.je) * 1.2) / 2.3);
    return fach;
  }
  function regalLeeren() { state.regal.length = 0; state.linse.length = 0; }
  function insRegal(V) {
    const nr = state.regal.length;
    state.regal.push({ F: V.F, nr, x: 0, y: 0, da: false, t: 0, slot: V.slot });
    brennen(state.regal[nr]);
  }
  // Ein Gefäss ein letztes Mal zeichnen – in sein Fach im Bildbogen.
  function brennen(R) {
    if (!bild.ok) return;
    const F = R.F, i = R.nr % (FAECHER_X * FAECHER_Y), x = (i % FAECHER_X) * FACH, y = Math.floor(i / FAECHER_X) * FACH_H;
    gl.bindFramebuffer(gl.FRAMEBUFFER, bild.fbo);
    gl.viewport(x, y, FACH, FACH_H); gl.enable(gl.SCISSOR_TEST); gl.scissor(x, y, FACH, FACH_H);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const o = { ...TOPF0, rot: state.dreh, front: 0.1, neutral: true, gold: F.gold ? 1 : 0, ton: tonFarbe(F.T), feucht: 0 };
    maleTopf(F.r, F.H, FACH / 2, FACH_H - 16, 60, o, R.slot, FACH, FACH_H);
    gl.disable(gl.SCISSOR_TEST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, view.pw, view.ph);
    R.da = true;
  }
  // Nach einem verlorenen Grafikkontext ist der Bildbogen leer: ein Gefäss je
  // Bild noch einmal glasieren, in dem Fach, das gerade keiner braucht.
  function nachBrennen() {
    if (glasurAuftrag || !state.S) return;
    const l = state.regal, ab = Math.max(0, l.length - FAECHER_X * FAECHER_Y);
    let i = l.length - 1;
    while (i >= ab && l[i].da) i -= 1;
    if (i < ab) return;
    const R = l[i];
    glasurBeginnen(R.F.T);
    R.slot = glasurAuftrag.slot = (state.S.k + 1) % GLASUREN;
    glasurAlles();
    brennen(R);
  }
  function maleRegal() {
    const n = state.regal.length;
    if (!n) return;
    if (!state.regal[n - 1].da || !state.regal[0].da) nachBrennen();
    const L = licht, f = [0, 0, 0];
    for (let i = 0; i < 3; i += 1) f[i] = Math.min(1, Math.sqrt((L.umg[i] * 1.25 + L.sonne[i] * 0.42 + L.lampe[i] * 0.55) / (NEUTRAL[1][i] * 0.9 + 0.62)));
    for (let i = Math.max(0, n - FAECHER_X * FAECHER_Y); i < n; i += 1) {
      const R = state.regal[i], P = fachOrt(i, n);
      if (!R.x) { R.x = P.x; R.y = P.y; R.s = P.s; }
      R.x += (P.x - R.x) * 0.16; R.y += (P.y - R.y) * 0.16; R.s += (P.s - R.s) * 0.16;
      if (!R.da) continue;
      const k = R.nr % (FAECHER_X * FAECHER_Y), u0 = ((k % FAECHER_X) * FACH) / (FACH * FAECHER_X), v0 = (Math.floor(k / FAECHER_X) * FACH_H) / (FACH_H * FAECHER_Y), g = R.s / 60;
      // Der Bildbogen steht auf dem Kopf (WebGL): v von unten.
      blatt(R.x, R.y - (FACH_H / 2 - 16) * g, (FACH / 2) * g, (FACH_H / 2) * g, 0, f[0], f[1], f[2], 1, false, u0, v0 + 1 / FAECHER_Y, u0 + 1 / FAECHER_X, v0);
    }
    stapelMalen(bild.tex.regal);
  }

  // --- Die Katze ---
  function katzeTakt(dt, laeuft) {
    const Q = state.katze, S = state.S;
    if (!Q.da) return;
    Q.t += dt;
    if (Q.art === "springt" && Q.t > 0.2) { Q.art = "sitzt"; Q.t = 0; for (let i = 0; i < 8; i += 1) teil(B.rauch, katzeOrt(Q.s) + streu(0.3), -0.42, streu(0.6), 0.2, 0.5, 0.12, [0.8, 0.7, 0.55], { a: 0.3, gz: 0.2 }); if (!ruhig()) state.stoss = Math.max(state.stoss, 0.8); }
    if (Q.geht) { Q.geht += dt; if (Q.geht > 0.5) { Q.da = false; Q.geht = 0; } }
    if (!laeuft && S.aus && Q.art === "lauert") Q.art = "sitzt";
  }
  // Wo sie sitzt: vorn am Tisch, neben der Scheibe.
  const katzeOrt = (s) => s * Math.min(1.42, (view.cssW / view.s) * 0.5 - 0.42);
  function maleKatze() {
    const Q = state.katze, S = state.S;
    if (!Q.da) return;
    const s = view.s, g = 0.62 * s, aus = Q.geht ? clamp(Q.geht / 0.45, 0, 1) : 0, zx = view.mx + bild.rx + katzeOrt(Q.s) * s, zy = view.gy + bild.ry + 0.62 * s;
    let wie = Q.art, x = zx, y = zy, w = 0;
    const T = S.T, bisY = T?.katze ? clamp((S.h - K.H0) / (T.katze - K.H0), 0, 1) : 1;
    // Bis sie springt, kommt sie von der Seite herein und duckt sich – je
    // näher der Rand der Pfote kommt, desto mehr wackelt der Hintern.
    if (Q.art === "lauert") { const e = weich(0, 0.45, Q.t); x = zx + Q.s * (1 - e) * 1.3 * s + Q.s * 0.2 * s; y = zy - 0.02 * s; w = Math.sin(state.zeit * 26) * 0.028 * weich(0.45, 1, bisY); } else if (Q.art === "springt") { const u = Q.t / 0.2; x = zx + Q.s * 0.2 * s * (1 - u); y = zy - Math.sin(u * Math.PI) * 0.42 * s; w = -Q.s * 0.2 * (1 - 2 * u); }
    if (aus) { x += Q.s * aus * aus * 1.6 * s; wie = "springt"; }
    const u = KATZE_UV[wie], sp = wie === "springt" ? (aus ? Q.s > 0 : Q.s < 0) : Q.s < 0;
    const a = [0.62 + 0.38 * Math.min(1, licht.umg[0] + licht.sonne[0] * 0.4 + licht.lampe[0] * 0.5)];
    blatt(x, y - g * 0.87, g, g, w, a[0], a[0], a[0] * 1.02, 1, false, sp ? u[0] : u[2], u[1], sp ? u[2] : u[0], u[3]);
  }

  // --- Die anderen ---
  // Wer mitspielt (Platz 1, Bestmarke, im Live-Modus alle): links am Rand je
  // ein kleiner Krug in seiner Farbe, der so hoch ist, wie die Hand gerade
  // zieht – und in Scherben liegt, wenn es aus ist. Darunter der Name.
  const RIVALEN = 4, namen = [], farbRgb = new Map();
  function rgbVon(f) {
    let c = farbRgb.get(f);
    if (!c) { const m = /^#([0-9a-f]{6})$/i.exec(f || ""), n = m ? parseInt(m[1], 16) : 0xffe2b0; c = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; farbRgb.set(f, c); }
    return c;
  }
  function maleRivalen(f) {
    const da = gegner && state.phase !== "bereit" ? window.LernappGeist?.orte?.(gegner) || [] : [];
    let n = 0;
    da.forEach((o) => {
      // Wem gerade zugeschaut wird, der steht selbst an der Scheibe.
      if (o.ziel) return;
      if (n >= RIVALEN) return;
      const c = rgbVon(o.farbe), aus = Boolean(Math.round(o.c) & AUS), a = 0.85 * clamp(o.blass ?? 1, 0, 1);
      const x = view.quer ? 36 + n * 66 : 32, y = view.quer ? view.cssH - 20 : bild.fenster.u + 50 + n * 60, h = aus ? 11 : 9 + 11 * clamp(o.b / K.RASTER / 3, 0, 1), u = UV[aus ? B.bruch : B.krug];
      if (!f) blatt(x, y - h, 11, h, 0, c[0], c[1], c[2], a, false, u[0], u[1], u[2], u[3]);
      else {
        // Ohne WebGL: dasselbe als einfache Form.
        f.globalAlpha = a; f.fillStyle = o.farbe || "#ffe2b0"; f.beginPath();
        if (aus) { f.moveTo(x - 9, y); f.lineTo(x - 5, y - 7); f.lineTo(x - 1, y - 2); f.lineTo(x + 4, y - 8); f.lineTo(x + 9, y); } else f.ellipse(x, y - h, 7, h, 0, 0, TAU);
        f.fill(); f.globalAlpha = 1;
      }
      const e = namen[n] || (namen[n] = shell.el("span", "toe-name", "")), text = o.art === "eigen" ? "Bestmarke" : String(o.name || "");
      if (!e.isConnected) feld.append(e);
      if (e.textContent !== text) e.textContent = text;
      const wo = `translate(${Math.round(x)}px, ${Math.round(y)}px) translate(-50%, 0)`;
      if (e.style.transform !== wo) e.style.transform = wo;
      e.style.opacity = a.toFixed(2);
      n += 1;
    });
    for (let i = n; i < namen.length; i += 1) if (namen[i].style.opacity !== "0") namen[i].style.opacity = "0";
  }

  // ---------------------------------------------------------------------------
  // Das ganze Bild
  // ---------------------------------------------------------------------------
  const topfO = { ...TOPF0 };
  const platt = new Array(K.N).fill(0);
  function zeichnen() {
    if (!state.S || !view.pw) return;
    if (!bild.ok || !gl || gl.isContextLost()) { maleFlach(); return; }
    prog = null;
    lichtMischen(state.schau ? 0.66 : state.tag);
    const S = state.S, T = S.T, s = view.s, stoss = ruhig() ? 0 : state.stoss * state.stoss * 5, W = view.cssW;
    bild.rx = Math.sin(state.zeit * 71) * stoss; bild.ry = Math.cos(state.zeit * 57) * stoss;
    gl.viewport(0, 0, view.pw, view.ph);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    let feuer = 0;
    for (const V of state.flug) feuer = Math.max(feuer, weich(0, 0.12, V.t) * (1 - weich(FEUER, FEUER + 0.4, V.t)));
    maleRaum(feuer * 0.55);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    maleRegal();
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !S.aus;
    const f = laeuft ? clamp(state.rest / K.TAKT_MS, 0, 1) : 1, v = state.vor;
    let h = lerp(v.h, S.h, f);
    const mitte = lerp(v.mitte, S.mitte, f);
    // Vor dem ersten Griff macht der Ton vor, was man tun soll: Er wächst am
    // Umriss hinauf und sinkt wieder zusammen.
    if (state.phase === "bereit") { const u = state.zeit % 3.6; state.vormachen = (T.H - K.H0) * (weich(0.7, 1.9, u) - weich(2.75, 3.3, u)); } else if (state.vormachen > 0.01) state.vormachen *= 0.72; else state.vormachen = 0;
    const vor = state.vormachen;
    if (vor > 0) h += vor;
    const wechsel = S.wechsel > 0, bx = view.mx + bild.rx, by = view.gy + bild.ry;
    bild.mitte = mitte;
    const V = state.verlust, faellt = V && V.wie !== "kunde" ? V.t : 0;
    const fuss = wechsel ? 0.2 : S.r[2] * (faellt ? 1 + weich(0.1, 0.4, faellt) * 0.5 : 1);
    maleScheibe(V?.wie === "kunde" ? 0.1 : fuss);
    // Der Umriss: ein Gefäss aus Licht. Er zittert mit, wo die Achse steht,
    // und wird rot, je mehr es eiert.
    const daT = state.auf, W2 = state.eiern * state.eiern;
    let sicht = 0;
    if (!wechsel && !V && T.zwilling !== 2) sicht = weich(0, 0.25, daT) * (T.kurz ? 1 - weich(T.kurz, T.kurz + K.BLENDE, S.t) : 1);
    if (state.phase === "bereit") sicht = 0.86 + 0.14 * Math.sin(state.zeit * 3);
    const tagL = 1 - 0.25 * state.tag, far = [lerp(0.62, 1.15, W2), lerp(0.95, 0.4, W2) * tagL, lerp(1.0, 0.24, W2) * tagL], decke = T.lampe && laeuft ? h + T.lampe : 99;
    if (sicht > 0.01) maleLinie("linie", bx + mitte * s, by, s, far, sicht, 0.9, h, decke, 99, 3);
    // Der Ton auf der Scheibe.
    if (!wechsel && !(V && V.wie === "kunde")) {
      const o = topfO, e = state.eiern, w = state.dreh * TAU * 1.0;
      Object.assign(o, TOPF0);
      o.rot = state.dreh; o.ton = tonFarbe(T); o.offen = weich(K.H0 + 0.02, K.H0 + 0.6, h); o.trocken = S.trocken;
      const am = e * e * 0.17 + (T.weich ? 0.012 : 0);
      o.oval = e * e * 0.075; o.bx = Math.cos(w) * am * Math.min(2.4, h); o.bz = Math.sin(w) * am * Math.min(2.4, h);
      let r = S.r, hh = h, ys = 0;
      if (vor > 0) { r = platt; const n = S.h / K.DY; for (let i = 0; i < K.N; i += 1) platt[i] = i <= n ? S.r[i] : lerp(S.r[Math.floor(n)], kern.sollBei(T, Math.min(T.H, i * K.DY)), Math.min(1, (i - n) / 6)); }
      const an = clamp(daT / 0.16, 0, 1);
      if (daT < 0.3 && state.phase !== "bereit") { ys = (1 - an) * (1 - an) * -1.6 * s; const q = Math.max(0, 1 - Math.abs(daT - 0.2) / 0.1) * 0.22; hh = h * (1 - q); r = platt; for (let i = 0; i < K.N; i += 1) platt[i] = S.r[Math.min(K.N - 1, Math.round(i * (1 + q * 0.25)))] * (1 + q * 0.5); }
      if (faellt) {
        // Er knickt zur Seite, sackt in Falten zusammen und liegt als Fladen da.
        const k = weich(0, 0.42, faellt), kn = weich(0, 0.26, faellt), hEnd = 0.2 + 0.05 * h;
        hh = lerp(S.h, hEnd, k * k); r = platt; const V0 = Math.min(1.5, 0.5 + 0.34 * S.h);
        for (let i = 0; i < K.N; i += 1) { const y = i * K.DY, u = clamp(y / hh, 0, 1), alt = S.r[clamp(Math.round((u * S.h) / K.DY), 0, K.N - 1)], fl = V0 * Math.sqrt(Math.max(0.02, 1 - u * u * 0.9)); platt[i] = lerp(alt * (1 + 0.16 * k * Math.sin(u * 19 + 1)), fl * (1 + 0.05 * Math.sin(u * 14)), k * k); }
        const kx = V.seite * kn * (1 - k) * 2.2 * Math.max(0.6, S.h / 2.2); o.bx = lerp(o.bx, kx, kn); o.bz *= 1 - kn; o.oval = lerp(o.oval, 0.1, k); o.offen = lerp(o.offen, 0.0, k); o.trocken = S.trocken * (1 - k) - 0.3 * k;
      }
      maleTopf(r, hh, bx + mitte * s, by + ys, s, o, T.k % GLASUREN);
      // Vor dem Ton die Linie noch einmal, leise: Man sieht, wo man daneben
      // lag, und wo es weitergeht.
      if (sicht > 0.01) maleLinie("linie", bx + mitte * s, by, s, far, sicht * 0.9, 0.34, h, decke, 99, 2);
      if (state.phase === "bereit" && vor > 0) { const u = state.zeit % 3.6, a = weich(0.35, 0.7, u) * (1 - weich(2.2, 2.7, u)), x = bx + (kern.sollBei(T, Math.min(T.H, h)) + 0.02) * s, y = by - h * COS * s; blatt(x, y, 0.3 * s, 0.3 * s, 0, 1, 0.86, 0.6, a * 0.8, true, ...UV[B.schein]); blatt(x, y, 0.13 * s, 0.13 * s, 0, 1, 0.97, 0.88, a, false, ...UV[B.ring]); }
      if (state.griff > 0.02 && laeuft) maleGriff(S, bx, by, s, h, mitte);
      if (T.katze && !S.katzeDa) { const a = 0.8 + 0.2 * Math.sin(state.zeit * 7), nah = clamp(1 - (T.katze - h) / 0.9, 0, 1), g = (0.115 + 0.035 * nah) * s; for (const q of [-1, 1]) blatt(bx + (mitte + q * (kern.sollBei(T, T.katze) + 0.2)) * s, by - T.katze * COS * s, g, g, 0, 1, 0.82 - 0.4 * nah, 0.4 - 0.2 * nah, a, false, ...UV[B.pfote]); }
    }
    // Der Rest liegt vorn: Teilchen, fertige Gefässe, Katze, Zahlen.
    for (const t of teile) {
      if (!t.da) continue;
      const k = t.l / t.l0, u = UV[t.nr], g = Math.max(0.6, t.g * s), a = t.a * (k < 0.4 ? k / 0.4 : 1) * (t.nr === B.staub && t.l0 > 2 ? Math.min(1, (1 - k) * 5) : 1);
      const zieh = t.nr === B.tropfen ? Math.atan2(t.vx, t.vy) : t.w;
      blatt(bx + t.x * s, by - t.y * s * COS, g, g, zieh, t.r, t.gr, t.b, a, t.add, u[0], u[1], u[2], u[3]);
    }
    stapelMalen(bild.tex.atlas);
    for (const F of state.flug) maleFlug(F);
    if (state.streifen && state.flug.length) { const X = state.streifen, a = weich(0, 0.05, X.t) * (1 - weich(0.45, 0.75, X.t)); maleLinie("streif", bx, by - 0.02 * s, s, [1.25, 0.42, 0.2], a * 0.95, 1, 0, 99, 99); }
    maleKatze();
    maleRivalen();
    for (const Z of state.zahlen) maleZahl(Z, bx, by, s);
    if (S.zurueck > 0 && state.phase !== "ende") { const x = view.quer ? view.mx + 1.5 * s : W - 30, y = view.gy + 0.72 * s; blatt(x, Math.min(view.cssH - 22, y), 17, 17, 0, 0.94, 0.5, 0.34, 0.9, false, ...UV[B.bruch]); }
    for (const l of state.linse) if (l.t > 0) { const g = l.g * Math.min(1, l.t / 0.06) * (view.quer ? 1.5 : 1), c = tonLicht(T, 0.8), u = UV[l.nr]; blatt(l.x * W, l.y * view.cssH, g, g * (1 + l.t * 0.25), l.w * 0.2, c[0], c[1], c[2], 0.96, false, u[0], u[1], u[2], u[3]); }
    stapelMalen(bild.tex.atlas);
  }

  function maleFlug(V) {
    const F = V.F, P = flugOrt(V);
    if (P.weg) return;
    const o = topfO; Object.assign(o, TOPF0);
    o.rot = V.dreh; o.ton = tonFarbe(F.T); o.kipp = P.kipp; o.feucht = 1 - weich(0, 0.2, V.t);
    o.glut = weich(0, 0.18, V.t) * (1 - weich(FEUER + 0.04, FEUER + 0.5, V.t)) * 1.1;
    const g = weich(FEUER - 0.06, FEUER + GLAS, V.t);
    o.front = F.zurueck ? 99 : lerp(F.H + 0.5, -0.12, g); o.gold = F.gold ? 1 : 0;
    const e = V.eiern * V.eiern * (1 - weich(0, 0.3, V.t)) * 0.17, w = V.dreh * TAU; o.bx = Math.cos(w) * e * 2; o.bz = Math.sin(w) * e * 2;
    maleTopf(F.r, F.H, P.x + bild.rx, P.y + bild.ry, P.s, o, V.slot);
  }
  // Die Hand: zwei Finger aus Licht und Schlicker am Rand – aussen, innen.
  function maleGriff(S, bx, by, s, h, mitte) {
    const r = kern.sollRand(S), y = by - h * COS * s, a = state.griff, u = UV[B.schein], q = UV[B.ring];
    for (const k of [-1, 1]) {
      const x = bx + (mitte + k * r) * s, vorn = k === S.seite;
      blatt(x, y, 0.2 * s, 0.2 * s, 0, 1, 0.86, 0.6, a * (vorn ? 0.75 : 0.35), true, u[0], u[1], u[2], u[3]);
      if (vorn) blatt(x, y, 0.085 * s, 0.085 * s, 0, 1, 0.97, 0.88, a, false, q[0], q[1], q[2], q[3]);
    }
  }
  function maleZahl(Z, bx, by, s) {
    const k = Z.t, h = Math.max(19, 0.27 * s) * Z.gross, auf = Math.min(1, k / 0.12), g = h * (0.6 + 0.4 * auf + 0.18 * Math.sin(Math.min(1, k / 0.22) * Math.PI)), a = 1 - weich(0.75, 1.15, k);
    let b = 0; for (const c of Z.text) b += ZIFFER[c][4] * g * 1.45 + 1;
    let x = clamp(bx + Z.x * s, b / 2 + 6, view.cssW - b / 2 - 6) - b / 2; const y = by - (Z.y + 0.55 * (1 - Math.pow(1 - Math.min(1, k), 3))) * s * COS;
    for (const c of Z.text) { const u = ZIFFER[c], w = u[4] * g * 1.45 + 1; blatt(x + w / 2, y, g * 0.727, g, 0, 1, Z.gold ? 0.82 : 0.95, Z.gold ? 0.32 : 0.8, a, false, u[0], u[1], u[2], u[3]); x += w; }
  }

  // ---------------------------------------------------------------------------
  // Ohne WebGL: dieselbe Welt, einfacher
  // ---------------------------------------------------------------------------
  let flachC = null;
  function maleFlach() {
    if (!canvas || gl) { if (!flachC && gl?.isContextLost?.()) return; if (gl) return; }
    const q = canvas.getContext("2d");
    if (!q) return;
    const W = view.cssW, H = view.cssH, S = state.S, T = S.T, s = view.s, bx = view.mx, by = view.gy;
    q.setTransform(view.pw / W, 0, 0, view.ph / H, 0, 0);
    lichtMischen(state.tag);
    if (!flachC || flachC.fuer !== bild.raumFuer) {
      flachC = leinwand(view.pw, view.ph); flachC.fuer = bild.raumFuer; const f = flachC.getContext("2d"); f.scale(view.pw / W, view.ph / H);
      const g = f.createLinearGradient(0, bild.fenster.o, 0, bild.fenster.u); g.addColorStop(0, "#5fa8d8"); g.addColorStop(0.58, "#f2d2a0"); g.addColorStop(0.6, "#1f7a96"); g.addColorStop(1, "#0f4a66"); f.fillStyle = g; f.fillRect(0, 0, W, H);
      if (bild.raumBild) f.drawImage(bild.raumBild, 0, 0, W, H); f.fillStyle = "rgba(24,34,58,0.34)"; f.fillRect(0, 0, W, H);
    }
    q.drawImage(flachC, 0, 0, W, H);
    const scheibe = (x, y, r, f) => { q.fillStyle = f; q.beginPath(); q.ellipse(x, y, r, r * SIN, 0, 0, TAU); q.fill(); };
    scheibe(bx, by + 0.08 * s, 1.6 * s, "#2c2320"); scheibe(bx, by, 1.6 * s, "#6b5a4e"); scheibe(bx, by, 1.3 * s, "#7c6857");
    for (let i = 0; i < 3; i += 1) { const w = (state.dreh + i / 3) * TAU; q.fillStyle = "rgba(190,120,80,0.5)"; q.beginPath(); q.ellipse(bx + Math.cos(w) * s, by + Math.sin(w) * s * SIN, 0.2 * s, 0.05 * s, 0, 0, TAU); q.fill(); }
    const topf = (r, h, x, y, e, f) => { const g = q.createLinearGradient(x - e, 0, x + e, 0); g.addColorStop(0, f[1]); g.addColorStop(0.3, f[0]); g.addColorStop(1, f[2]); q.fillStyle = g; q.beginPath(); const n = Math.floor(h / K.DY); for (let i = 0; i <= n; i += 2) q.lineTo(x + r[i] * e, y - i * K.DY * COS * e); for (let i = n; i >= 0; i -= 2) q.lineTo(x - r[Math.max(0, i)] * e, y - i * K.DY * COS * e); q.closePath(); q.fill(); scheibe(x, y, r[0] * e, f[0]); scheibe(x, y - h * COS * e, r[n] * e, f[2]); };
    state.regal.forEach((R, i) => { const P = fachOrt(i, state.regal.length), c = tonFarbe(R.F.T).map((v) => Math.round(Math.sqrt(v) * 230)); topf(R.F.r, R.F.H, P.x, P.y, P.s, [`rgb(${c})`, "#f4e6cc", "#4a2a1c"]); });
    const daneben = S.eiern;
    if (S.wechsel <= 0 && state.grund !== "kunde") {
      const e = daneben * daneben * 0.2 * Math.cos(state.dreh * TAU), k = state.verlust ? 1 - weich(0, 0.4, state.verlust.t) * 0.85 : 1;
      topf(S.r, S.h * k, bx + (S.mitte + e) * s, by, s, ["#b5622f", "#e9a06a", "#5c2c14"]);
      const sicht = state.verlust || T.zwilling === 2 || (T.kurz && S.t > T.kurz) ? 0 : 1;
      if (sicht) for (const m of [-1, 1]) { q.strokeStyle = daneben > 0.55 ? "#ff7a4a" : "#d6f4ff"; q.lineWidth = 3; q.beginPath(); for (let y = 0; y <= T.H + 0.01; y += 0.05) { if (T.lampe && y > S.h + T.lampe) break; q.lineTo(bx + (S.mitte + m * kern.sollBei(T, Math.min(T.H, y))) * s, by - y * COS * s); } q.stroke(); }
      if (T.katze && !S.katzeDa) { q.fillStyle = "#ffb347"; for (const m of [-1, 1]) { q.beginPath(); q.arc(bx + m * (kern.sollBei(T, T.katze) + 0.2) * s, by - T.katze * COS * s, 9, 0, TAU); q.fill(); } }
    }
    for (const V of state.flug) { const P = flugOrt(V); if (!P.weg) topf(V.F.r, V.F.H, P.x, P.y, P.s, V.t < FEUER ? ["#ff8a3a", "#ffd080", "#b03010"] : ["#1f8f98", "#d9f2ee", "#0d4656"]); }
    if (state.katze.da) { q.fillStyle = "#17131c"; const x = bx + katzeOrt(state.katze.s) * s, y = by + 0.6 * s; q.beginPath(); q.ellipse(x, y - 0.25 * s, 0.24 * s, 0.32 * s, 0, 0, TAU); q.arc(x, y - 0.66 * s, 0.17 * s, 0, TAU); q.fill(); q.fillStyle = "#d8e84a"; for (const m of [-1, 1]) { q.beginPath(); q.arc(x + m * 0.07 * s, y - 0.68 * s, 0.03 * s, 0, TAU); q.fill(); } }
    for (const t of teile) { if (!t.da || t.add) continue; q.fillStyle = `rgba(${Math.round(t.r * 255)},${Math.round(t.gr * 255)},${Math.round(t.b * 255)},${Math.min(1, t.l / t.l0 * 2)})`; q.beginPath(); q.arc(bx + t.x * s, by - t.y * COS * s, Math.max(1, t.g * s * 0.6), 0, TAU); q.fill(); }
    q.textAlign = "center"; q.font = `800 ${Math.round(0.32 * s)}px Georgia, serif`;
    maleRivalen(q);
    for (const Z of state.zahlen) { q.fillStyle = `rgba(255,240,200,${1 - weich(0.75, 1.15, Z.t)})`; q.fillText(Z.text, bx + Z.x * s, by - (Z.y + Z.t * 0.4) * s); }
  }
  // Ein Bild der Fläche als Datenadresse (Prüfskripte).
  function ausgeben() { zeichnen(); return canvas.toDataURL("image/png"); }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  const ziel = { a: 0, b: 0, c: 0 };
  function schrittTun(S) {
    const v = state.vor, P = state.probe;
    v.h = S.h; v.mitte = S.mitte; v.eiern = S.eiern;
    kern.schritt(S, Boolean(P.c & 1), P.c & 2 ? -1 : 1, P.a / K.RASTER, P.b / K.RASTER);
    if (S.ereignis.length) ereignisse(S);
    if (S.punkte !== state.punkte) { state.punkte = S.punkte; shell.setCount(state.punkte); }
  }

  function spielTakt(dt) {
    const S = state.S, P = state.probe;
    state.rest = Math.min(state.rest + dt * 1000, 400);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      if (S.tick % K.EIN === 0) handLesen(S);
      schrittTun(S);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) { ziel.a = P.a; ziel.b = P.b; ziel.c = P.c; gegner?.takt(state.punkte, ziel); }
    }
    if (S.aus) state.rest = 0;
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Ist es aus, läuft die Uhr weiter, und die Aufzeichnung hält den letzten
    // Stand fest: So sieht man das Ende beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      ziel.a = state.probe.a; ziel.b = state.probe.b; ziel.c = state.probe.c | AUS;
      gegner?.takt(state.punkte, ziel);
      if ((state.zeit - state.endet) * 1000 >= STURZ_MS) finish();
    }
    nebenbei(dt);
    klangTakt(dt);
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const echt = Math.max(0, (now - last) / 1000), dt = Math.min(echt, 0.05);
    last = now;
    messen();
    takt(dt);
    if (!frame) return;
    zeichnen();
    if (state.phase === "spiel" || state.phase === "zuschauen") gueteTakt(echt);
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf in seiner eigenen Werkstatt: Der Zufall hält die
  // Saat (geist.js, zuschauer), startRun legt dieselben Bestellungen hin, und
  // die Hand zieht Schritt für Schritt, was sie damals zog.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    kulisseAn();
  }

  function zuschauenTakt() {
    const lauf = zuschauer?.lauf, S = state.S, Q = state.probe;
    if (!lauf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), lauf.dauer), P = K.EIN * K.TAKT_MS;
    let n = 0;
    while (!state.endet && !S.aus && S.ms + K.TAKT_MS <= t + 1e-6 && n < 300) {
      // Was die Hand in dieser Probe tat, steht am Ende ihrer 33 ms.
      const i = S.tick % K.EIN, bis = (S.tick - i) / K.EIN + 1;
      if (i === 0) {
        const o = lauf.ort(Math.min(bis * P, lauf.dauer));
        Q.a = o ? Math.round(o.a) || 0 : 0; Q.b = o ? Math.round(o.b) || 0 : 0; Q.c = o ? Math.round(o.c) || 0 : 0;
      }
      schrittTun(S);
      n += 1;
      // Damals war hier Schluss – auch wenn der Ton hier noch steht (eine
      // sehr lange Aufzeichnung ist dünner).
      if (!S.aus && i === K.EIN - 1 && Q.c & AUS) { kern.sturz(S, "geeiert"); ereignisse(S); }
    }
    state.rest = clamp(t - S.ms, 0, K.TAKT_MS);
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt mit dem ersten Griff in den Ton – oder im Live-Modus zum
  // gemeinsamen Start (game-shell.js, live.los). Der Griff zählt schon.
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    shell.setPhase("play");
    gegner?.los();
    kulisseAn();
    kids()?.vibrate?.(8);
  }

  function startRun() {
    stopLoop();
    kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.phase = "bereit";
    state.punkte = 0;
    state.grund = "";
    state.endet = 0;
    state.dauer = 0;
    state.rest = 0;
    state.probe.a = 0; state.probe.b = 0; state.probe.c = 0;
    state.flug.length = 0; state.regal.length = 0; state.zahlen.length = 0;
    state.streifen = null; state.verlust = null; state.stoss = 0; state.eiern = 0; state.griff = 0;
    state.katze.da = false; state.katze.geht = 0; state.katze.art = "";
    state.tag = 0; state.tempo = 1;
    state.gezeigt.clear();
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt || {});
    allesLos();
    shell.setCount(0);

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt toe-prompt", "");
    shell.play.append(promptEl, buildPlatz());
    promptSetzen();
    hinweisBis = 0;
    view.cssW = 0;
    messen();
    teileLeeren();
    regalLeeren();
    state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    ereignisse(state.S);
    state.auf = 9;
    gegner?.runde();

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  // Der Satz vor dem ersten Griff.
  let promptEl = null;
  function promptSetzen() {
    if (!promptEl) return;
    const wie = state.beruehrung ? "Zieh den Ton hoch" : "Zieh den Ton mit gedrückter Maus hoch (oder ↑ ← →)";
    const text = `${wie}, dem Umriss nach – ruhig und zügig. Sonst eiert er und klatscht zusammen!`;
    if (promptEl.textContent !== text) promptEl.textContent = text;
  }

  function zaehleHoch(zielZahl) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || zielZahl <= 1) { zahl.textContent = String(zielZahl); return; }
    const dauer = Math.min(900, 200 + zielZahl * 2), start = performance.now();
    zahl.textContent = "0";
    const lauf = (now) => {
      if (!zahl.isConnected) return;
      const k = Math.min(1, (now - start) / dauer);
      zahl.textContent = String(Math.round(zielZahl * (1 - (1 - k) * (1 - k))));
      if (k < 1) window.requestAnimationFrame(lauf);
    };
    window.requestAnimationFrame(lauf);
  }

  function grundText() {
    if (state.grund === "kunde") return "Zum zweiten Mal kam ein Gefäss zurück";
    if (state.grund === "trocken") return "Der Ton war trocken und brach zusammen";
    if (state.grund === "gerissen") return "Zu hastig gezogen: Die Wand riss";
    if (state.grund === "geeiert") return state.S.T.katze && state.S.katzeDa ? "Nach dem Sprung der Katze eierte alles auseinander" : "Der Ton eierte zu stark und klatschte zusammen";
    return "";
  }
  function finish() {
    if (state.phase === "zuschauen") return;
    kulisseAus();
    if (state.phase === "ende") return;
    state.phase = "ende";
    stopLoop();
    allesLos();
    const S = state.S, punkte = state.punkte;
    const gut = S.fertige.filter((F) => !F.zurueck), gold = gut.filter((F) => F.gold);
    const bonus = gold.reduce((a, F) => a + Math.round(F.T.wert / 2), 0);
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    // Gleich unter der Zahl, wie sie zustande kam: die Gefässe und das Gold.
    // Darunter, woran es endete, und wie lange es ging.
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: [
        { was: `${gut.length} ${gut.length === 1 ? "Gefäss" : "Gefässe"}`, punkte: punkte - bonus },
        { was: `${gold.length} × Gold`, punkte: bonus },
      ],
      detail: [grundText(), `${Math.round((state.dauer || S.ms) / 1000)} Sekunden`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
    // Die Sammlung im Abendlicht: ein letztes Bild hinter der Tafel.
    state.schau = true;
    zeichnen();
    state.schau = false;
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Töpferscheibe",
    area: "geschwindigkeit",
    accent: "#D8793A",
    accentDark: "#8a3d14",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "potteryWheel", fassung: FASSUNG, zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "potteryWheel", host, art: "tempo", fassung: FASSUNG, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Finger und Maus.
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (state.phase === "ende") return;
    fassen(event.clientX, event.clientY, event.pointerId);
  });
  window.addEventListener("pointermove", (event) => ziehen(event.clientX, event.clientY, event.pointerId), { passive: true });
  const fingerWeg = (event) => loslassen(event.pointerId);
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  window.addEventListener("blur", allesLos);
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });

  // Tasten: ↑ zieht, ← → machen enger und weiter, ↓ drückt den Rand hinunter.
  const TASTE = { ArrowUp: "hoch", w: "hoch", W: "hoch", " ": "hoch", ArrowDown: "runter", s: "runter", S: "runter", ArrowLeft: "links", a: "links", A: "links", ArrowRight: "rechts", d: "rechts", D: "rechts" };
  document.addEventListener("keydown", (event) => {
    const was = TASTE[event.key];
    if (!was || event.ctrlKey || event.metaKey || event.altKey) return;
    if (document.activeElement?.tagName === "INPUT" || (event.key === " " && document.activeElement?.tagName === "BUTTON")) return;
    if (state.phase !== "bereit" && state.phase !== "spiel") return;
    event.preventDefault();
    if (event.repeat) return;
    tasten[was] = true;
    if (state.phase === "bereit" && !shell.live) losGehts();
  });
  document.addEventListener("keyup", (event) => { const was = TASTE[event.key]; if (was) tasten[was] = false; });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { stopLoop(); kulisseAus(); });

  // Die Bestellungen als Text: die ersten n – für die Prüfung «dieselbe Welt».
  function kursText(n = 20) {
    const W = state.S.W;
    kern.weltBis(W, n);
    return W.t.slice(1, n + 1).map((T) => `${T.k} ${T.f} ${T.H.toFixed(3)} ${T.R[20].toFixed(3)}/${T.R[60].toFixed(3)} ${["exz", "katze", "weich", "kurz", "lampe"].filter((t) => T[t]).join("+")}${T.zwilling ? ` Z${T.zwilling}` : ""} ${T.stil}`).join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappToepferscheibe = {
    K, kern, state, view, bild, takt, zeichnen, losGehts, kursText, pilot, fassen, ziehen, loslassen, allesLos, hand, tasten, ausgeben,
    // Der eingebaute Pilot spielt (true, oder seine Art) oder der Finger (false).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null;
    },
    halte: (saat) => zufall.halte?.(saat),
    guete(wert) { view.fest = wert !== null && wert !== undefined; view.guete = view.fest ? wert : 1; view.cssW = 0; messen(); },
  };
})();
