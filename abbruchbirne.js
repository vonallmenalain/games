/*
 * abbruchbirne.js – Abbruchbirne.
 * ---------------------------------------------------------------------------
 * Ein Plakat aus den Sechzigern wird lebendig: Ein riesiger Kran fährt von
 * selbst die Strasse entlang, und an seiner Laufkatze hängt eine tonnenschwere
 * Kugel. Der Finger führt die Laufkatze nach links und rechts und das Seil
 * hinauf und hinunter – mehr nicht. Den Schwung macht das Pendel.
 *
 * Häuser mit rotem Kreuz müssen weg, bevor der Kran sie erreicht: Fährt er
 * in eine Mauer, ist Schluss. Golden gerahmte Häuser darf die Kugel nie
 * treffen. Schlägt sie ein Stockwerk weg, kommt alles herunter, was darüber
 * steht: m Stockwerke auf einmal zählen 1 + 2 + … + m. Tief schlagen lohnt
 * sich – und ist schwieriger, denn die Kugel braucht Anlauf.
 *
 * Alles kommt einzeln und an fester Stelle dazu (FEST): Riegelhaus, Backstein,
 * das Denkmal, das Glashaus, der Kamin, der wie ein Baum aufs nächste Haus
 * fällt, der Gastank, der Plattenbau, das Haus, das noch geräumt wird, und der
 * Föhn (K_WIND). Danach mischt die Saat (strophe).
 *
 * Gerechnet wird in festen Schritten (K.TAKT_MS), nur mit Grundrechenarten
 * und Wurzeln: Dieselbe Saat (zufall.js) und dieselbe Hand geben auf jedem
 * Gerät denselben Lauf. Die Kugel ist ein Punkt am Seil, das nur zieht: Wird
 * es schlaff, fliegt sie frei. Die Aufzeichnung (geist.js) hält alle 33 ms
 * fest, wohin die Hand die Laufkatze (a, je 6 cm) und das Seil (b, je 8 cm)
 * führt – der Kern rechnet nur mit genau diesen Zahlen. c sagt, wie weit der
 * Kran ist (Dezimeter), für die Geister. Wer zuschaut, sieht den Lauf daraus
 * Schritt für Schritt neu entstehen.
 *
 * Das Bild (WebGL): lauter Rechtecke aus drei Blättern, die beim Laden einmal
 * gemalt werden (blaetterMalen). Jedes Feld eines Hauses ist ein Bild seiner
 * Fassade, und dahinter liegt ein eingerichtetes Zimmer. Wo die Kugel trifft,
 * löst sich die Fassade in sechzehn Scherben je Feld – und man sieht hinein.
 * Die Tageszeit ist eine Rechnung im Schattierer (u_mal, u_dazu) und kostet
 * nichts. Ohne WebGL zeichnet derselbe Code dieselben Rechtecke mit Canvas 2D.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "abbruchbirne") return;

  const host = document.querySelector("#abb-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur die Strasse. Scherben, Staub und was in den Zimmern steht,
  // nehmen Math.random oder die Saat des Hauses.
  const zufall = window.LernappZufall?.fuer?.("wreckingBall") || {
    fest: false, neu() {}, zahl: Math.random, halte() {},
  };

  // --- Kern: Anfang ---
  // Der Kern: die Strasse mit ihren Häusern, der Kran, die Laufkatze, das Seil
  // und die Kugel – ohne Bild und ohne Ton. Längen in Metern, Zeiten in
  // Sekunden; x wächst in Fahrtrichtung, y nach oben, 0 ist die Strasse.
  function kernBauen(Z = {}) {
    const K = {
      // Ein Schritt dauert 11 ms (das Pendel rechnet darin UNTER-mal); die
      // Aufzeichnung fasst EIN Schritte (33 ms) in eine Probe.
      TAKT_MS: 11, EIN: 3, UNTER: 2,
      // Der Ausleger: so hoch hängt das Seil an der Laufkatze. Die Katze fährt
      // von KX0 bis KX1 vor dem Schild des Krans.
      HJ: 18.4, KX0: 1.9, KX1: 13.4,
      // Das Seil: von L0 (ganz oben) bis L1 (die Kugel streift die Strasse).
      L0: 3.2, L1: 17.2,
      // Worin die Hand gemessen wird (m): Laufkatze und Seil. Genau so steht
      // es in der Aufzeichnung.
      QX: 0.06, QL: 0.08,
      // Die Laufkatze folgt dem Finger: KF je Sekunde des Abstands, höchstens
      // KV m/s, und KA m/s². Ebenso das Seil (einziehen, nachlassen).
      KF: 26, KV: 30, KA: 460, LF: 14, LEIN: 17, LAUS: 13.5, LA: 230,
      // Die Kugel: Radius, Schwerkraft (im Massstab des Bildes), Luft.
      R: 1.15, G: 95, LUFT: 0.09,
      // Ein Stockwerk ist H hoch.
      H: 3,
      // Unter VMIN m/s senkrecht zur Wand geschieht nichts; ab V_DENK gilt
      // eine Berührung am Denkmal. PRALL: wie sehr sie zurückprallt.
      VMIN: 5, V_DENK: 2.2, PRALL: 0.36,
      // Von oben federt das Dach: Nur so viel der Wucht kommt an.
      DACH: 0.42,
      // Jedes Stockwerk trägt, was darüber steht: je Stock darüber so viel fester.
      TRAG: 0.07,
      // Der Kran: Grundtempo über den Weg (TEMPO, unten); ist die Strasse
      // weiter als FREI0 frei, fährt er bis zu SCHUB schneller.
      FREI0: 10.5, FREI1: 5, SCHUB: 4.6, SCHUB_BIS: 7.5, FA: 5, FB: 14,
      // Der Kamin fällt KIPP Sekunden lang, der Gastank zischt ZUND Sekunden,
      // dann reisst er im Umkreis DRUCK das nächste Haus auf jeder Seite mit.
      KIPP: 1.0, ZUND: 0.85, DRUCK: 7.5,
      // Der Föhn: W_AN Sekunden Ansage, W_WEHT Sekunden Wind (m/s²).
      W_AN: 1.5, W_WEHT: 3.6, WIND: 15, WIND_BIS: 22,
      // Über so viele Meter wird es schwerer.
      D_AB: 110, D_BIS: 640,
      ...Z,
    };
    const DT = K.TAKT_MS / 1000;
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    const lerp = (a, b, t) => a + (b - a) * t;

    // Was ein Stockwerk aushält (Tempo mal Tempo, m²/s²), und ab welchem Tempo
    // ein Schlag überhaupt zählt.
    const ART = Z.ART || {
      riegel: { fest: 90, ab: 5 },
      backstein: { fest: 190, ab: 6 },
      fabrik: { fest: 205, ab: 6 },
      glas: { fest: 45, ab: 4.5 },
      platte: { fest: 430, ab: 14 },
      kamin: { fest: 150, ab: 5 },
      tank: { fest: 80, ab: 5 },
      denkmal: { fest: 1e9, ab: 5 },
    };

    // -------------------------------------------------------------------------
    // Schwierigkeit
    // -------------------------------------------------------------------------
    const schwere = (x) => clamp((x - K.D_AB) / (K.D_BIS - K.D_AB), 0, 1);
    const TEMPO = Z.TEMPO || [[0, 0.62], [30, 0.9], [110, 1.35], [230, 1.95], [370, 2.8], [520, 4.0], [700, 6], [900, 10]];
    function tempo(x) {
      for (let i = 1; i < TEMPO.length; i += 1) {
        if (x < TEMPO[i][0]) return lerp(TEMPO[i - 1][1], TEMPO[i][1], (x - TEMPO[i - 1][0]) / (TEMPO[i][0] - TEMPO[i - 1][0]));
      }
      return TEMPO[TEMPO.length - 1][1];
    }
    // Die vier Quartiere: bis zu welchem Meter.
    const QUARTIER = Z.QUARTIER || [118, 250, 400, 1e9];
    const quartier = (x) => { let q = 0; while (x >= QUARTIER[q]) q += 1; return q; };

    // -------------------------------------------------------------------------
    // Die Strasse
    // -------------------------------------------------------------------------
    // Was zuerst kommt, an fester Stelle: [Abstand davor, Art, Stockwerke,
    // Felder, Weiteres]. Jedes Neue steht zuerst allein.
    const FEST = Z.FEST || [
      [11.2, "riegel", 2, 2], [7.5, "riegel", 2, 3], [7.5, "backstein", 3, 2],
      // Das erste Denkmal, mit viel Platz davor und dahinter.
      [8.5, "denkmal", 2, 3, { neu: 1 }], [8.5, "riegel", 3, 2],
      [6.5, "glas", 3, 3, { neu: 1 }], [7, "backstein", 3, 3],
      [7, "riegel", 2, 2], [6.5, "denkmal", 2, 2], [7, "backstein", 4, 2],
      // Die Fabrik: der Kamin, dahinter ein Haus, auf das er fällt.
      [9, "kamin", 4, 1, { neu: 1 }], [5, "fabrik", 3, 3],
      [7, "fabrik", 2, 4], [7.5, "tank", 2, 1, { neu: 1 }], [3.2, "backstein", 4, 2],
      [7.5, "denkmal", 2, 2], [6.5, "fabrik", 3, 2],
      // Die Hochhäuser: der Plattenbau, dann das Haus, das noch geräumt wird.
      [9, "platte", 4, 3, { neu: 1 }], [7, "glas", 4, 3],
      [8, "backstein", 4, 3, { neu: 1, raeumt: 8.6 }], [7.5, "platte", 5, 2],
    ];
    const FB = { riegel: 2.6, backstein: 2.6, fabrik: 2.6, glas: 2.6, platte: 2.5, kamin: 2.3, tank: 4.6, denkmal: 2.5 };

    function neueWelt(rnd) {
      const W = { rnd, h: [], x: 0, nr: 0, wind: [], windX: 0, letzte: "", denk: 0 };
      weltBis(W, 60);
      return W;
    }
    function haus(W, abstand, art, n, nf, o) {
      const z = W.rnd, w = FB[art] * nf, x0 = W.x + abstand;
      const H = {
        id: W.h.length, art, x0, x1: x0 + w, w, nf, n, k: n, h: art === "kamin" ? 3.3 : art === "tank" ? 2.5 : K.H,
        fest: [], sch: [], neu: Boolean(o?.neu), raeumt: o?.raeumt || 0, frei: !o?.raeumt, zuend: 0, tot: false,
        saat: Math.floor(z() * 1e9),
      };
      const A = ART[art];
      for (let i = 0; i < n; i += 1) { H.fest.push(A.fest * (1 + K.TRAG * (n - 1 - i))); H.sch.push(0); }
      W.x = H.x1;
      W.h.push(H);
      return H;
    }
    // Das Neue steht immer gleich da; was dazwischen kommt, wechselt mit der
    // Saat: Höhe, Breite, Abstand, in der Altstadt auch Holz oder Backstein.
    const HOECHST = { riegel: 3, backstein: 4, fabrik: 3, glas: 4, platte: 5, denkmal: 2 };
    function fest(W, f, nr) {
      const z = W.rnd, o = f[4];
      if (o?.neu || nr < 3) { haus(W, f[0], f[1], f[2], f[3], o); return; }
      const a = z(), b = z(), c = z(), d = z();
      const art = nr < 10 && (f[1] === "riegel" || f[1] === "backstein") ? (a < 0.5 ? "riegel" : "backstein") : f[1];
      haus(W, f[0] * (0.95 + 0.16 * b), art, clamp(f[2] + (c < 0.3 ? -1 : c > 0.65 ? 1 : 0), 2, HOECHST[art]), d < 0.5 ? 2 : 3, o);
    }
    // Danach mischt die Saat: Muster aus ein bis drei Bauten.
    const wahl = (z, l) => {
      let s = 0;
      for (let i = 0; i < l.length; i += 1) s += l[i][1];
      let r = z() * s;
      for (let i = 0; i < l.length; i += 1) { r -= l[i][1]; if (r <= 0) return l[i][0]; }
      return l[l.length - 1][0];
    };
    function strophe(W) {
      const z = W.rnd, d = schwere(W.x), q = quartier(W.x);
      const eng = (a, b) => lerp(a, b, d) * (0.9 + 0.25 * z());
      const stamm = () => (q === 1 ? wahl(z, [["fabrik", 3], ["backstein", 2]]) : q === 2 ? wahl(z, [["platte", 2.4], ["backstein", 2], ["glas", 1]]) : wahl(z, [["platte", 2.6], ["backstein", 2], ["fabrik", 1.4], ["riegel", 0.8], ["glas", 0.8]]));
      const hoch = (art) => (art === "riegel" ? 2 + Math.floor(z() * 2) : art === "glas" ? 3 + Math.floor(z() * 2) : 3 + Math.floor(z() * (1.6 + 1.4 * d)));
      const felder = () => 2 + Math.floor(z() * 2);
      const bau = (abstand, o) => { const a = stamm(); return haus(W, abstand, a, Math.min(5, hoch(a)), felder(), o); };
      // Nie zweimal dasselbe Muster hintereinander.
      const liste = [["reihe", 2], ["denkmal", 2.6 + 2 * d], ["kamin", 1.7], ["glas", 1.1], ["tank", 1.4], ["raeumen", 1.3], ["schutz", 1 + 1.6 * d], ["kaminDenk", W.x > 330 ? 1.4 : 0]].filter((e) => e[0] !== W.letzte);
      const m = wahl(z, liste);
      W.letzte = m;
      if (m === "reihe") { bau(eng(7.5, 6)); bau(eng(6, 4.4)); } else if (m === "denkmal") {
        // Ein Haus dicht vor dem Denkmal, eines dahinter: Wer zu wild schlägt,
        // schwingt hindurch.
        bau(eng(7.2, 6)); haus(W, eng(5.6, 3.4), "denkmal", 2, 2 + Math.floor(z() * 2)); bau(eng(6.2, 4.4));
      } else if (m === "kamin") {
        haus(W, eng(7.2, 6), "kamin", 4 + Math.floor(z() * 1.5), 1); bau(eng(4.6, 3.4)); if (z() < 0.5) bau(eng(5.4, 4.4));
      } else if (m === "glas") {
        haus(W, eng(7, 5.8), "glas", 3 + Math.floor(z() * 2), felder()); haus(W, eng(4.6, 3), "denkmal", 2, 2); bau(eng(6.4, 4.6));
      } else if (m === "tank") {
        if (z() < 0.5) { bau(eng(7, 5.8)); haus(W, 3, "tank", 2, 1); bau(3); } else { haus(W, eng(7.2, 6), "tank", 2, 1); bau(3); }
      } else if (m === "raeumen") bau(eng(8, 7), { raeumt: lerp(8.6, 6.6, d) });
      else if (m === "schutz") {
        // Zwei Denkmäler, dazwischen ein Haus: hinüberheben, dosiert schlagen.
        haus(W, eng(6.4, 5), "denkmal", 2, 2); bau(eng(6.4, 4.6)); haus(W, eng(6, 4), "denkmal", 2, 2);
      } else {
        // Der Kamin, und in seiner Reichweite ein Denkmal: oben kappen – oder
        // von hinten.
        haus(W, eng(7, 6), "kamin", 4, 1); haus(W, lerp(7.4, 6.2, z()), "denkmal", 2, 2); bau(eng(6.4, 4.6));
      }
      // Der Föhn: Böen, die an der Kugel reissen. Die erste an fester Stelle.
      while (W.x > (W.windX || K_WIND)) {
        const wx = W.windX || K_WIND;
        W.wind.push({ x: wx, s: z() < 0.5 ? -1 : 1, kraft: lerp(K.WIND, K.WIND_BIS, d) });
        W.windX = wx + lerp(62, 38, d) * (0.8 + 0.4 * z());
      }
    }
    const K_WIND = Z.K_WIND || 300;
    function weltBis(W, x) {
      while (W.x < x + 40) {
        if (W.nr < FEST.length) { fest(W, FEST[W.nr], W.nr); W.nr += 1; } else { W.nr += 1; strophe(W); }
      }
    }

    // -------------------------------------------------------------------------
    // Der Lauf
    // -------------------------------------------------------------------------
    const ZX_BIS = Math.round((K.KX1 - K.KX0) / K.QX), ZL_BIS = Math.round((K.L1 - K.L0) / K.QL);
    const ZX_AB = 44, ZL_AB = 110;
    function neuerLauf(W) {
      const kx = K.KX0 + ZX_AB * K.QX, l = K.L0 + ZL_AB * K.QL;
      return {
        W, h: W.h, tick: 0, ms: 0, aus: false, grund: "", still: false, ereignis: [],
        // Der Kran: sein Schild steht bei f; Laufkatze (davor) und Seil.
        f: 0, vf: 0, kx, vk: 0, l, vl: 0,
        // Die Kugel, und wie sehr das Seil zieht.
        x: kx, y: K.HJ - l, vx: 0, vy: 0, zug: 0, straff: true,
        i0: 0, nah: 99, ziel: null, faellt: [], wind: null, windNr: 0, bw: 0,
        punkte: 0, stock: 0, haeuser: 0, extra: 0, meist: 0, schlaege: 0, sperre: 0,
      };
    }
    // Eine Kopie zum Vorausdenken (nur für den Piloten).
    function kopie(S) {
      const h = [];
      for (let i = S.i0; i < S.h.length && S.h[i].x0 < S.f + 34; i += 1) { const H = S.h[i]; h.push({ ...H, sch: H.sch.slice() }); }
      return { ...S, h, i0: 0, still: true, ereignis: [], faellt: S.faellt.map((F) => ({ ...F, H: h.find((q) => q.id === F.H.id) || F.H })), wind: S.wind ? { ...S.wind } : null };
    }
    const melde = (S, e) => { if (!S.still) S.ereignis.push(e); };

    function schluss(S, grund, H) {
      if (S.aus) return;
      S.aus = true; S.grund = grund; S.opfer = H || null;
      melde(S, { art: "aus", grund, H });
    }

    // Ab Stock k fällt alles, was darüber steht. Kommen m Stockwerke auf
    // einmal, zählen sie 1 + 2 + … + m.
    function bricht(S, H, k, s, wie) {
      const m = H.k - k;
      if (m <= 0) return;
      const oben = H.k;
      H.k = k;
      if (k === 0) { H.tot = true; S.haeuser += 1; }
      const p = (m * (m + 1)) / 2;
      S.punkte += p; S.stock += m; S.extra += p - m; if (m > S.meist) S.meist = m;
      melde(S, { art: "bruch", H, k, oben, m, p, s, wie, x: S.x, y: S.y });
      if (H.art === "kamin" && wie !== "druck" && wie !== "kamin") S.faellt.push({ H, k, m, s, t: 0, lang: m * H.h });
    }
    const steht = (H) => !H.tot && H.art !== "denkmal";
    function explodiert(S, T) {
      bricht(S, T, 0, 0, "tank");
      melde(S, { art: "knall", H: T });
      const xm = (T.x0 + T.x1) / 2, i = S.h.indexOf(T);
      for (const s of [-1, 1]) {
        for (let j = i + s; j >= 0 && j < S.h.length; j += s) {
          const H = S.h[j];
          const weg = s > 0 ? H.x0 - T.x1 : T.x0 - H.x1;
          if (weg > K.DRUCK) break;
          if (H.tot) continue;
          if (H.art === "denkmal" || !H.frei) { if (H.x1 > S.f - 6) schluss(S, "druck", H); } else if (H.art === "tank") { if (!H.zuend) { H.zuend = 0.3; melde(S, { art: "zischt", H }); } } else bricht(S, H, 0, s, "druck");
          break;
        }
      }
      // Die Druckwelle packt auch die Kugel.
      const dx = S.x - xm, dy = S.y - 2.5, d = Math.sqrt(dx * dx + dy * dy) || 1;
      if (d < 11) { const v = 26 * (1 - d / 11); S.vx += (dx / d) * v; S.vy += (dy / d) * v + 6 * (1 - d / 11); }
    }

    // Die Kugel an einem Bau: Wo sie ihn berührt, wie schnell, und was dann.
    function stoss(S, H) {
      const denk = H.art === "denkmal", rand = denk ? 0.28 : 0;
      const x0 = H.x0 + rand, x1 = H.x1 - rand, oben = H.k * H.h + (denk ? 0.7 : 0);
      const nx0 = clamp(S.x, x0, x1), ny0 = clamp(S.y, 0, oben);
      let dx = S.x - nx0, dy = S.y - ny0, d2 = dx * dx + dy * dy;
      if (d2 >= K.R * K.R) return;
      let tief, nx, ny;
      if (d2 > 1e-9) { const d = Math.sqrt(d2); nx = dx / d; ny = dy / d; tief = K.R - d; } else {
        // Mitten drin (das Haus kam ihr entgegen): zur nächsten Seite hinaus.
        const a = S.x - x0, b = x1 - S.x, c = oben - S.y;
        if (c < a && c < b) { nx = 0; ny = 1; tief = c + K.R; } else if (a < b) { nx = -1; ny = 0; tief = a + K.R; } else { nx = 1; ny = 0; tief = b + K.R; }
      }
      const vn = -(S.vx * nx + S.vy * ny);
      const A = ART[H.art];
      if (denk || !H.frei) {
        if (vn > K.V_DENK) { schluss(S, denk ? "denkmal" : "bewohnt", H); melde(S, { art: "treffer", H, k: 0, v: vn, x: nx0, y: ny0, nx, ny, bruch: false, zaehlt: true }); }
      } else if (vn > A.ab && !(H.zuend > 0)) {
        const k = clamp(Math.floor(Math.min(S.y, oben - 0.01) / H.h), 0, H.k - 1);
        const e = vn * vn * (ny > 0.7 ? K.DACH : 1), rest = H.fest[k] - H.sch[k];
        S.schlaege += 1;
        if (e >= rest) {
          // Durch: Was sie an Wucht nicht braucht, behält sie.
          const f = clamp(Math.sqrt(1 - rest / e), 0.34, 0.9);
          melde(S, { art: "treffer", H, k, v: vn, x: nx0, y: ny0, nx, ny, bruch: true, zaehlt: true });
          if (H.art === "tank") { H.zuend = K.ZUND; melde(S, { art: "zischt", H }); } else {
            // Glas zerspringt ganz, gleich, wo man es trifft.
            bricht(S, H, H.art === "glas" ? 0 : k, S.vx >= 0 ? 1 : -1, "kugel");
            S.vx *= f; S.vy *= f;
            return;
          }
        } else {
          H.sch[k] += e;
          melde(S, { art: "treffer", H, k, v: vn, x: nx0, y: ny0, nx, ny, bruch: false, zaehlt: true });
        }
      } else if (vn > 3.4) melde(S, { art: "treffer", H, k: clamp(Math.floor(Math.min(S.y, oben - 0.01) / H.h), 0, H.k - 1), v: vn, x: nx0, y: ny0, nx, ny, bruch: false, zaehlt: false });
      S.x += nx * tief; S.y += ny * tief;
      if (vn > 0) { const j = vn * (1 + (vn > 3 ? K.PRALL : 0)); S.vx += nx * j; S.vy += ny * j; }
    }

    // Ein Schritt: zx, zl – wohin die Hand Laufkatze und Seil führt, in
    // Einheiten von QX und QL. n: so viele Schritte auf einmal (Vorausdenken).
    function schritt(S, zx, zl, n = 1) {
      const dt = DT * n;
      S.tick += n;
      S.ms = S.tick * K.TAKT_MS;
      if (S.ereignis.length) S.ereignis = [];
      if (S.aus) return;
      if (!S.still) weltBis(S.W, S.f + 60);

      // --- Der Kran ---
      const h = S.h;
      while (S.i0 < h.length && h[S.i0].x1 < S.f - 9) S.i0 += 1;
      let nah = 99, Z0 = null;
      for (let i = S.i0; i < h.length; i += 1) {
        const H = h[i];
        if (H.x0 - S.f > 40) break;
        if (H.zuend > 0) { H.zuend -= dt; if (H.zuend <= 0) { H.zuend = 0; explodiert(S, H); } }
        if (!H.frei && S.f >= H.x0 - H.raeumt) { H.frei = true; melde(S, { art: "frei", H }); }
        if (steht(H) && H.x0 - S.f < nah) { nah = H.x0 - S.f; Z0 = H; }
      }
      S.nah = nah; S.ziel = Z0;
      const v0 = tempo(S.f);
      const will = v0 + lerp(K.SCHUB, K.SCHUB_BIS, schwere(S.f)) * clamp((nah - K.FREI0) / K.FREI1, 0, 1);
      S.vf += clamp(will - S.vf, -K.FB * dt, K.FA * dt);
      S.f += S.vf * dt;
      if (Z0 && S.f >= Z0.x0) { S.f = Z0.x0; schluss(S, "mauer", Z0); return; }

      // --- Was fällt und was weht ---
      for (let i = S.faellt.length - 1; i >= 0; i -= 1) {
        const F = S.faellt[i];
        F.t += dt;
        if (F.t < K.KIPP) continue;
        S.faellt.splice(i, 1);
        const T = F.H, j0 = h.indexOf(T);
        let auf = null;
        if (F.s > 0) {
          for (let j = j0 + 1; j < h.length; j += 1) {
            if (h[j].x0 > T.x1 + F.lang - 0.6) break;
            if (!h[j].tot) { auf = h[j]; break; }
          }
        }
        melde(S, { art: "kamin", F, auf });
        if (!auf) continue;
        if (auf.art === "denkmal" || !auf.frei) schluss(S, "kamin", auf);
        else if (auf.art === "tank") { if (!auf.zuend) { auf.zuend = 0.25; melde(S, { art: "zischt", H: auf }); } } else bricht(S, auf, 0, 1, "kamin");
      }
      const wl = S.W.wind;
      if (S.windNr < wl.length && S.f >= wl[S.windNr].x) { S.wind = { t: 0, s: wl[S.windNr].s, kraft: wl[S.windNr].kraft, da: false }; S.windNr += 1; melde(S, { art: "windAn", s: S.wind.s }); }
      S.bw = 0;
      if (S.wind) {
        const B = S.wind;
        B.t += dt;
        if (!B.da && B.t >= K.W_AN) { B.da = true; melde(S, { art: "windDa", s: B.s }); }
        const u = B.t - K.W_AN;
        if (u > K.W_WEHT) { S.wind = null; melde(S, { art: "windWeg" }); } else if (B.da) S.bw = B.s * B.kraft * Math.min(1, u / 0.35, (K.W_WEHT - u) / 0.5);
      }

      // --- Laufkatze und Seil ---
      const zielX = K.KX0 + clamp(zx, 0, ZX_BIS) * K.QX, zielL = K.L0 + clamp(zl, 0, ZL_BIS) * K.QL;
      const nU = K.UNTER * n, d = dt / nU;
      let zug = 0;
      for (let u = 0; u < nU; u += 1) {
        S.vk += clamp(clamp((zielX - S.kx) * K.KF, -K.KV, K.KV) - S.vk, -K.KA * d, K.KA * d);
        S.kx += S.vk * d;
        S.vl += clamp(clamp((zielL - S.l) * K.LF, -K.LEIN, K.LAUS) - S.vl, -K.LA * d, K.LA * d);
        S.l += S.vl * d;
        // Die Kugel: Schwerkraft, Wind, Luft – und das Seil, das nur zieht.
        S.vy -= K.G * d;
        S.vx += S.bw * d;
        const luft = 1 - K.LUFT * d;
        S.vx *= luft; S.vy *= luft;
        S.x += S.vx * d; S.y += S.vy * d;
        const px = S.f + S.kx, dx = S.x - px, dy = S.y - K.HJ;
        const r = Math.sqrt(dx * dx + dy * dy);
        S.straff = r >= S.l - 0.02;
        if (r > S.l) {
          const nx = dx / r, ny = dy / r;
          S.x = px + nx * S.l; S.y = K.HJ + ny * S.l;
          const vr = (S.vx - S.vf - S.vk) * nx + S.vy * ny;
          if (vr > S.vl) { const j = vr - S.vl; S.vx -= nx * j; S.vy -= ny * j; zug += j; }
        }
        // Der Boden, und das Schild des Krans.
        if (S.y < K.R) {
          if (S.vy < -6) melde(S, { art: "boden", v: -S.vy, x: S.x });
          S.y = K.R; if (S.vy < 0) S.vy *= -0.22; S.vx *= 1 - 1.6 * d;
        }
        if (S.x < S.f + 0.55 + K.R) {
          const v = S.vx - S.vf;
          if (v < -5) melde(S, { art: "kran", v: -v, y: S.y });
          S.x = S.f + 0.55 + K.R; if (v < 0) S.vx = S.vf - v * 0.35;
        }
        for (let i = S.i0; i < h.length; i += 1) {
          const H = h[i];
          if (H.x0 > S.x + K.R) break;
          if (!H.tot && H.x1 > S.x - K.R) { stoss(S, H); if (S.aus) return; }
        }
      }
      S.zug = zug / dt;
    }

    // Wohin die Hand müsste, damit die Kugel (hängend) hier steht.
    const zuX = (x) => clamp(Math.round((x - K.KX0) / K.QX), 0, ZX_BIS);
    const zuL = (l) => clamp(Math.round((l - K.L0) / K.QL), 0, ZL_BIS);

    return { K, DT, ART, TEMPO, FEST, QUARTIER, ZX_BIS, ZL_BIS, ZX_AB, ZL_AB, clamp, lerp, tempo, schwere, quartier, neueWelt, weltBis, neuerLauf, kopie, schritt, zuX, zuL, steht };
  }

  // Der Pilot: Er denkt voraus. Alle paar Schritte probiert er an einer Kopie
  // ein paar Dutzend Züge – ausholen, zuschlagen, wie langes Seil – und nimmt
  // den besten. art macht ihn zum Menschen: spaet (ms) sieht er die Welt zu
  // spät, zitter (m) führt er ungenau, alle (Schritte) so oft entscheidet er,
  // n so viele Züge fallen ihm ein, weit (s) so weit denkt er.
  function pilotBauen(kern) {
    const { K, zuX, zuL, clamp } = kern;
    function pilotNeu(art = {}) {
      return { art: { spaet: 0, zitter: 0, alle: 9, n: 34, weit: 1.9, sicht: 14.8, mut: 1, treu: 1.5, ...art }, saat: art.saat || 12345, plan: null, t0: 0, naechste: 0, zx: kern.ZX_AB, zl: kern.ZL_AB, alt: [], fx: 0, fl: 0 };
    }
    function wuerfel(P) { P.saat = (P.saat * 1103515245 + 12345) % 2147483648; return P.saat / 2147483648; }
    const streu = (P) => wuerfel(P) + wuerfel(P) + wuerfel(P) - 1.5;
    // Ein Plan: bis t1 nach x1 mit Seil l1, dann bis t2 nach x2 mit l2, dann x3, l3.
    const wo = (p, t, aus) => { if (t < p[0]) { aus.x = p[1]; aus.l = p[2]; } else if (t < p[3]) { aus.x = p[4]; aus.l = p[5]; } else { aus.x = p[6]; aus.l = p[7]; } };
    const ort = { x: 0, l: 0 };
    function wert(S0, p, ab, weit, A) {
      const S = kern.kopie(S0);
      const n = 2, dt = kern.DT * n;
      const vorP = S.punkte;
      let naehe = 99, zeit = 0;
      for (let t = 0; t < weit; t += dt) {
        wo(p, ab + t, ort);
        kern.schritt(S, zuX(ort.x), zuL(ort.l), n);
        if (S.aus) { zeit = t; break; }
        if (S.punkte > vorP && !zeit) zeit = t;
        for (let i = 0; i < S.h.length; i += 1) {
          const H = S.h[i];
          if (H.tot || (H.art !== "denkmal" && H.frei)) continue;
          if (H.x0 > S.x + 4 || H.x1 < S.x - 4) continue;
          const dx = S.x < H.x0 ? H.x0 - S.x : S.x > H.x1 ? S.x - H.x1 : 0, dy = Math.max(0, S.y - H.k * H.h - 0.7);
          const d = Math.sqrt(dx * dx + dy * dy) - K.R;
          if (d < naehe) naehe = d;
        }
      }
      if (S.aus) return -500 + zeit * 40 + (S.punkte - vorP);
      let w = (S.punkte - vorP) * 3 * A.mut + (S.punkte > vorP ? 9 - zeit * 5 : 0);
      if (naehe < 0.8) w -= (0.8 - naehe) * 16;
      // Vorarbeit: Risse im nächsten Haus, Schwung zur richtigen Zeit.
      const Z = S.ziel;
      if (Z) {
        for (let k = 0; k < Z.k; k += 1) w += (4 + (Z.k - k)) * Math.min(1, Z.sch[k] / Z.fest[k]);
        if (S.nah < 9) w -= (9 - S.nah) * 1.6;
        if (S.nah < 4) w -= (4 - S.nah) * 9;
      }
      // Ein Kamin, der noch fällt: worauf?
      for (const F of S.faellt) {
        if (F.s < 0) continue;
        for (const H of S.h) {
          if (H.x0 < F.H.x1 || H.tot) continue;
          if (H.x0 < F.H.x1 + F.lang) w += H.art === "denkmal" || !H.frei ? -400 : 8;
          break;
        }
      }
      return w;
    }
    function planNeu(P, S) {
      const Z = S.ziel, zx = Z ? Z.x0 - S.f : 14;
      const ho = Z && zx < P.art.sicht ? Z.k * Z.h : 8;
      const r = () => wuerfel(P);
      // Wie tief: meistens tief.
      const u = r();
      const yk = u < 0.45 ? K.R + 0.5 + r() * 1.6 : K.R + 0.4 + r() * (ho - 0.6);
      const l2 = K.HJ - yk;
      const zu = clamp(zx - 1 - r() * 2, K.KX0, K.KX1);
      const zurueck = clamp(zu - 3 - r() * 8, K.KX0, K.KX1);
      const l1 = r() < 0.6 ? l2 : clamp(l2 - 6 * r(), K.L0, K.L1);
      const t1 = 0.05 + r() * 0.95;
      const t2 = t1 + 0.35 + r() * 0.6;
      const v = r();
      if (v < 0.14) { const x = clamp(K.KX0 + r() * 11.5, K.KX0, K.KX1), l = K.L0 + r() * r() * 14; return [9, x, l, 9, x, l, x, l]; }
      if (v < 0.24) { const x = clamp(zx + (Z ? Z.w * r() : 0), K.KX0, K.KX1); return [t1, x, clamp(K.HJ - ho - 3.5 - r() * 3, K.L0, K.L1), t2, x, l2, x, clamp(l2 - 5, K.L0, K.L1)]; }
      if (v < 0.34) { const x = clamp(zx + (Z ? Z.w : 0) + 2 + r() * 3, K.KX0, K.KX1); return [t1, x, l1, t2, clamp(x - 3 - r() * 6, K.KX0, K.KX1), l2, clamp(x - 5, K.KX0, K.KX1), l2]; }
      // Ausholen, zuschlagen, wieder weg – beim Weg oft kürzer.
      return [t1, zurueck, l1, t2, clamp(zu + r() * 4, K.KX0, K.KX1), r() < 0.7 ? l2 : clamp(l2 - 3 * r(), K.L0, K.L1), clamp(zu - 2 - r() * 6, K.KX0, K.KX1), r() < 0.5 ? l2 : clamp(l2 - 8 * r(), K.L0, K.L1)];
    }
    // Vor jedem Schritt: wohin die Hand jetzt führt.
    function ziel(S, P) {
      const A = P.art, t = S.ms / 1000;
      if (S.tick >= P.naechste && !P.neu) {
        P.naechste = S.tick + Math.max(1, Math.round(A.alle * (A.zitter ? 0.7 + 0.6 * wuerfel(P) : 1)));
        // Ein Mensch sieht, was war, und rechnet im Kopf weiter – mit seinem
        // eigenen Plan, aber ungenau.
        let S1 = S;
        if (A.spaet) {
          S1 = kern.kopie(S);
          const f = A.spaet / 1000, ab = P.plan ? t - P.plan.t0 : 0;
          for (let u = 0; u < f && !S1.aus; u += 2 * kern.DT) {
            if (P.plan) wo(P.plan.p, ab + u, ort); else { ort.x = K.KX0 + S.kx - K.KX0; ort.l = S.l; }
            kern.schritt(S1, zuX(ort.x), zuL(ort.l), 2);
          }
          if (S1.aus) S1 = kern.kopie(S);
          S1.x += streu(P) * A.irr * f; S1.y += streu(P) * A.irr * f; S1.vx *= 1 + streu(P) * 0.1 * A.irr; S1.vy *= 1 + streu(P) * 0.1 * A.irr;
        }
        let best = null, bw = -1e9;
        if (P.plan) { best = P.plan.p; bw = wert(S1, best, t + A.spaet / 1000 - P.plan.t0, A.weit, A) + A.treu; }
        let neu = false;
        for (let i = 0; i < A.n; i += 1) {
          const p = planNeu(P, S1);
          const w = wert(S1, p, 0, A.weit, A);
          if (w > bw) { bw = w; best = p; neu = true; }
        }
        if (neu || !P.plan) P.neu = { p: best, t0: t, ab: t + A.spaet / 1000 };
      }
      if (P.neu && t >= P.neu.ab) { P.plan = { p: P.neu.p, t0: P.neu.ab }; P.neu = null; P.fx = streu(P) * A.zitter; P.fl = streu(P) * A.zitter; }
      if (P.plan) { wo(P.plan.p, t - P.plan.t0, ort); P.zx = zuX(ort.x + P.fx); P.zl = zuL(ort.l + P.fl); }
      return P;
    }
    return { pilotNeu, ziel };
  }
  // --- Kern: Ende ---

  const kern = kernBauen();
  const K = kern.K;
  const pilot = pilotBauen(kern);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const misch = (a, b, t) => a + (b - a) * t;
  const TAU = Math.PI * 2;
  const streu = (w) => (Math.random() * 2 - 1) * w;

  const TOP_COUNT = 5;
  const ENDE_MS = 1150;           // so lange sieht man das Ende, bevor die Tafel kommt
  const HINWEIS_KEY = "lernapp.abbruchbirne.hinweise";
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.abbruchbirne", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    halt: 0,                // so lange (s) steht das Bild nach einem grossen Schlag
    zx: kern.ZX_AB, zl: kern.ZL_AB,                   // die laufende Probe
    vor: { f: 0, kx: 0, l: 0, x: 0, y: 0 },           // einen Schritt zuvor – fürs Bild dazwischen
    o: { f: 0, kx: 0, l: 0, x: 0, y: 0 },             // was das Bild gerade zeigt
    bauten: new Map(),      // zu jedem Haus sein Bild (Scherben, Zimmer, was fällt)
    schilder: [],           // «+6», das aufsteigt
    stoss: 0,               // Rütteln
    ruck: 0, ruckV: 0,      // der Ausleger federt
    spur: Array.from({ length: 15 }, () => [0, 0]), // die letzten Orte der Kugel
    nachlauf: null,         // die Kugel, wenn der Kern schon steht
    tod: null,              // wie es endete, fürs Bild
    blitz: 0, zoom: 0,
    schwenk: 0,             // so weit blickt das Bild nach rechts voraus (hochkant)
    wind: 0,                // der Wind im Bild
    winken: 0,
    geister: [],
    neuling: true,
    beruehrung: false,
    hinweis: null, hinweisBis: 0,
    vorspann: null,         // das Haus, das beim ersten Laden einstürzt
    autopilot: null,        // spielt der eingebaute Pilot? (Vorführung, Prüfskripte)
    autopilotArt: {},
  };

  let shell = null;
  let feld = null;
  let canvas = null;
  let hud = null;
  let hudG = null;
  let gl = null;
  let frame = null;
  let last = 0;
  let stepTimer = null;
  let gegner = null;
  let zuschauer = null;
  let klDiesel = null;
  let klSeil = null;
  let ersteRunde = true;

  function clearStep() {
    if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; }
  }
  function stopLoop() {
    if (frame) { window.cancelAnimationFrame(frame); frame = null; }
  }

  // ---------------------------------------------------------------------------
  // Steuerung: eine Hand – Laufkatze (x, vor dem Schild) und Seil (l), in Metern
  // ---------------------------------------------------------------------------
  // Der Finger führt sie mit, wo immer er liegt: Es zählt, wie weit er sich
  // bewegt. Am Anschlag geht nichts verloren – kehrt er um, kehrt auch die
  // Laufkatze sofort um. Die Maus zeigt direkt dorthin, wo die Kugel hängen
  // soll. Die Tasten schieben die Hand.
  const HAND_AB = { x: K.KX0 + kern.ZX_AB * K.QX, l: K.L0 + kern.ZL_AB * K.QL };
  const hand = { x: HAND_AB.x, l: HAND_AB.l, finger: null, px: 0, py: 0, vx: 0, vl: 0, weg: 0, tief: 0 };
  const tasten = { links: false, rechts: false, hoch: false, runter: false };
  const lenkbar = () => (state.phase === "spiel" || state.phase === "bereit") && !state.endet;
  function fuehren(x, l) {
    const nx = clamp(x, K.KX0, K.KX1), nl = clamp(l, K.L0, K.L1);
    hand.weg += Math.abs(nx - hand.x); hand.tief += Math.abs(nl - hand.l);
    hand.x = nx; hand.l = nl;
  }
  // Wie viele Meter ein Bildpunkt des Fingers bewegt.
  const jePunkt = () => 1.42 / Math.min(view.s, 25);
  function fingerAuf(id, px, py, art) {
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    if (hand.finger !== null && hand.finger !== id) return;
    hand.finger = id; hand.px = px; hand.py = py;
    if (art === "mouse") zeigen(px, py);
    if (state.phase === "bereit" && !shell.live) losGehts();
  }
  function fingerZu(px, py) {
    const m = jePunkt();
    fuehren(hand.x + (px - hand.px) * m, hand.l + (py - hand.py) * m);
    hand.px = px; hand.py = py;
  }
  // Die Maus: Laufkatze unter den Zeiger, die Kugel auf seine Höhe.
  function zeigen(px, py) { fuehren(weltX(px) - state.o.f, K.HJ - weltY(py)); }
  function allesLos() {
    hand.finger = null; hand.vx = 0; hand.vl = 0;
    tasten.links = false; tasten.rechts = false; tasten.hoch = false; tasten.runter = false;
  }
  function tastenTakt(dt) {
    const zx = (tasten.rechts ? 1 : 0) - (tasten.links ? 1 : 0), zl = (tasten.runter ? 1 : 0) - (tasten.hoch ? 1 : 0);
    // Gleich da, dann schneller; beim Loslassen steht sie sofort.
    hand.vx = zx ? misch(zx * Math.max(9, Math.abs(hand.vx)), zx * 24, Math.min(1, dt * 7)) : 0;
    hand.vl = zl ? misch(zl * Math.max(8, Math.abs(hand.vl)), zl * 17, Math.min(1, dt * 7)) : 0;
    if (zx || zl) fuehren(hand.x + hand.vx * dt, hand.l + hand.vl * dt);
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
  // Woraus ein Haus ist, hört man.
  const HOLZ = "abbruchbirne.holz", STEIN = "abbruchbirne.stein", GLAS = "abbruchbirne.glas", BLECH = "abbruchbirne.blech";
  const MATERIAL = { riegel: HOLZ, backstein: STEIN, fabrik: STEIN, kamin: STEIN, glas: GLAS, platte: STEIN, tank: BLECH, denkmal: STEIN };
  const TIEFE = { riegel: 1, backstein: 1.08, fabrik: 0.95, kamin: 1.15, glas: 1, platte: 0.68, tank: 1, denkmal: 1.25 };
  function kulisseAn() {
    kulisseAus();
    klDiesel = klang()?.kulisse?.("abbruchbirne.diesel", { laut: 0 }) || null;
    klSeil = klang()?.kulisse?.("abbruchbirne.seil", { laut: 0 }) || null;
  }
  function kulisseAus() {
    klDiesel?.stop(); klSeil?.stop();
    klDiesel = null; klSeil = null;
  }
  function klangTakt() {
    if (!klDiesel && !klSeil) return;
    const S = state.S, laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    const v = clamp(S.vf / 8, 0, 1);
    klDiesel?.setze?.(laeuft ? v : 0); klDiesel?.laut?.(laeuft ? 0.32 + 0.4 * v : 0);
    // Das Seil: Es rauscht mit dem Tempo der Kugel und ächzt mit dem Zug.
    const t = Math.sqrt(S.vx * S.vx + S.vy * S.vy), k = laeuft ? clamp((t - 4) / 32, 0, 1) : 0;
    klSeil?.setze?.(k); klSeil?.laut?.(k < 0.02 ? 0 : 0.12 + 0.88 * k);
    if (laeuft && S.straff && S.zug > 260 && Math.random() < 0.25) ton("abbruchbirne.knarren", { laut: clamp(S.zug / 900, 0.15, 0.7), hoehe: 0.8 + 0.5 * clamp(1 - S.l / 17, 0, 1) }, 420);
  }

  // ---------------------------------------------------------------------------
  // Das Bild, erster Teil: drei Blätter voller Bildchen, einmal gemalt
  // ---------------------------------------------------------------------------
  // Blatt 0: Fassaden, Zimmer, Möbel, Dächer. Blatt 1: Kran, Kugel, Staub,
  // Leute, Strasse, Erde. Blatt 2: die Ferne. Gemalt wird in Metern.
  const BLATT = 2048;
  const P = {
    tinte: "#2b2233", creme: "#f7ead0", weiss: "#fffaf0", senf: "#eeb033", honig: "#ffd05e", tuerkis: "#2a9d96", see: "#7fcfc4", lachs: "#f08a6c", ziegel: "#cf4a31", wein: "#8c2b2f",
    rosa: "#f5bfa9", blau: "#2c5c84", nacht: "#1d3557", olive: "#8b9a46", moos: "#4f7a4a", holz: "#7a4327", hell: "#e2a56b", beton: "#dfd5c1", grau: "#9a948f", stahl: "#4b4f63", gold: "#ffc93c",
  };
  const blaetter = [];
  const R = {};                   // die Bildchen: wo sie auf den Blättern liegen
  function bildchen(name, s, w, h, px, malen, kachel = false) {
    const B = blaetter[s], q = B.q, r = 3, pw = Math.ceil(w * px), ph = Math.ceil(h * px);
    if (B.x + pw + 2 * r > BLATT) { B.x = 0; B.y += B.z; B.z = 0; }
    if (B.y + ph + 2 * r > BLATT) throw new Error(`Blatt ${s} ist voll: ${name}`);
    const x = B.x + r, y = B.y + r;
    B.x += pw + 2 * r; B.z = Math.max(B.z, ph + 2 * r);
    q.save(); q.beginPath(); q.rect(x, y, pw, ph); q.clip(); q.translate(x, y); q.scale(px, px);
    malen(q, w, h);
    q.restore();
    const e = kachel ? 0.7 : 0;
    R[name] = { name, s, w, h, u0: (x + e) / BLATT, v0: (y + e) / BLATT, u1: (x + pw - e) / BLATT, v1: (y + ph - e) / BLATT };
  }
  // Der Zufall der Maler: jedes Mal dasselbe Blatt.
  let malZahl = 7;
  const mz = () => { malZahl = (malZahl * 16807) % 2147483647; return malZahl / 2147483647; };
  const rk = (q, c, x, y, w, h) => { q.fillStyle = c; q.fillRect(x, y, w, h); };
  const kr = (q, c, x, y, r, r2 = r) => { q.fillStyle = c; q.beginPath(); q.ellipse(x, y, r, r2, 0, 0, TAU); q.fill(); };
  function po(q, c, ...p) { q.fillStyle = c; q.beginPath(); for (let i = 0; i < p.length; i += 2) { if (i) q.lineTo(p[i], p[i + 1]); else q.moveTo(p[i], p[i + 1]); } q.closePath(); q.fill(); }
  function li(q, c, b, ...p) { q.strokeStyle = c; q.lineWidth = b; q.lineCap = "round"; q.lineJoin = "round"; q.beginPath(); for (let i = 0; i < p.length; i += 2) { if (i) q.lineTo(p[i], p[i + 1]); else q.moveTo(p[i], p[i + 1]); } q.stroke(); }
  function rr(q, c, x, y, w, h, r) { q.fillStyle = c; q.beginPath(); q.moveTo(x + r, y); q.arcTo(x + w, y, x + w, y + h, r); q.arcTo(x + w, y + h, x, y + h, r); q.arcTo(x, y + h, x, y, r); q.arcTo(x, y, x + w, y, r); q.closePath(); q.fill(); }
  const bogen = (q, c, x, y, w, h) => { q.fillStyle = c; q.beginPath(); q.moveTo(x, y + h); q.lineTo(x, y + w / 2); q.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); q.lineTo(x + w, y + h); q.closePath(); q.fill(); };

  // --- Fassaden: ein Feld, ein Stockwerk hoch -------------------------------
  const FW = 2.6, FH = 3;
  function scheibe(q, x, y, w, h, c = P.nacht) {
    rk(q, c, x, y, w, h);
    q.save(); q.beginPath(); q.rect(x, y, w, h); q.clip();
    q.globalAlpha = 0.3; po(q, "#bfeee6", x + w * 0.1, y + h, x + w * 0.62, y, x + w * 0.95, y, x + w * 0.43, y + h); q.globalAlpha = 1;
    q.restore();
  }
  function schattenOben(q, w) { q.globalAlpha = 0.16; rk(q, P.tinte, 0, 0, w, 0.2); q.globalAlpha = 1; }
  function markise(q, x, y, w, c) {
    const n = 6, b = w / n;
    for (let i = 0; i < n; i += 1) { q.fillStyle = i % 2 ? P.weiss : c; q.beginPath(); q.moveTo(x + i * b, y); q.lineTo(x + (i + 1) * b, y); q.lineTo(x + (i + 1) * b, y + 0.5); q.arc(x + (i + 0.5) * b, y + 0.5, b / 2, 0, Math.PI); q.closePath(); q.fill(); }
    q.globalAlpha = 0.2; rk(q, P.tinte, x + 0.05, y + 0.72, w - 0.1, 0.16); q.globalAlpha = 1;
  }
  function riegel(q, laden, unten, c = "#f8e9cc") {
    const b = "#7c3f2a";
    rk(q, c, 0, 0, FW, FH);
    schattenOben(q, FW);
    rk(q, b, 0, 0, FW, 0.2); rk(q, b, 0, FH - 0.2, FW, 0.2); rk(q, b, 0, 0, 0.11, FH); rk(q, b, FW - 0.11, 0, 0.11, FH);
    if (!unten) {
      rk(q, b, 0, 2.12, FW, 0.16);
      li(q, b, 0.15, 0.14, 2.76, 0.62, 2.2); li(q, b, 0.15, FW - 0.14, 2.76, FW - 0.62, 2.2);
      li(q, b, 0.15, 0.7, 2.24, FW - 0.7, 2.8); li(q, b, 0.15, FW - 0.7, 2.24, 0.7, 2.8);
      rk(q, b, 0.7, 0.5, 1.2, 1.62); rk(q, P.weiss, 0.76, 0.56, 1.08, 1.5); scheibe(q, 0.84, 0.64, 0.92, 1.34); rk(q, P.weiss, 1.27, 0.6, 0.07, 1.4); rk(q, P.weiss, 0.8, 1.12, 1, 0.06);
      for (const x of [0.24, 1.94]) { rk(q, laden, x, 0.52, 0.42, 1.56); q.globalAlpha = 0.28; for (let i = 0; i < 7; i += 1) rk(q, P.tinte, x + 0.05, 0.64 + i * 0.2, 0.32, 0.06); q.globalAlpha = 1; }
      rk(q, P.holz, 0.62, 2.0, 1.36, 0.2);
      for (let i = 0; i < 9; i += 1) { kr(q, P.moos, 0.72 + i * 0.145, 1.97, 0.11); kr(q, i % 3 ? P.ziegel : P.rosa, 0.72 + i * 0.145 + mz() * 0.05, 1.86 + mz() * 0.08, 0.075); }
    } else if (unten === 1) {
      rk(q, b, 0.62, 0.5, 1.36, 2.4); bogen(q, laden, 0.74, 0.62, 1.12, 2.3); rk(q, P.tinte, 1.27, 0.7, 0.04, 2.2); scheibe(q, 0.92, 1.0, 0.28, 0.6); scheibe(q, 1.4, 1.0, 0.28, 0.6); kr(q, P.gold, 1.2, 1.95, 0.05);
      rk(q, P.grau, 0.5, 2.82, 1.6, 0.18);
    } else {
      rk(q, b, 0.26, 0.72, 2.08, 1.72); rk(q, P.weiss, 0.34, 0.8, 1.92, 1.56); scheibe(q, 0.42, 0.88, 1.76, 1.4, "#3a6f86"); rk(q, P.weiss, 1.27, 0.85, 0.06, 1.46);
      for (let i = 0; i < 5; i += 1) kr(q, i % 2 ? P.hell : P.senf, 0.62 + i * 0.32, 2.06, 0.13, 0.09);
      markise(q, 0.2, 0.44, 2.2, laden);
    }
  }
  function ziegelWand(q, c, d, h) {
    rk(q, c, 0, 0, FW, FH);
    for (let i = 0; i < 26; i += 1) { q.globalAlpha = 0.5; rk(q, mz() < 0.5 ? d : h, Math.floor(mz() * 8) * 0.32 + (i % 2) * 0.16, Math.floor(mz() * 24) * 0.125, 0.3, 0.1); }
    q.globalAlpha = 1;
  }
  function backstein(q, v, unten) {
    const c = v ? "#e2795a" : "#cf5a41";
    ziegelWand(q, c, v ? "#c85d42" : "#ad4230", v ? "#ef9676" : "#e07a5c");
    schattenOben(q, FW);
    rk(q, P.creme, 0, 0, FW, 0.13); rk(q, "#d9c3a0", 0, 0.13, FW, 0.05);
    if (!unten) {
      rk(q, P.creme, 0.68, 0.42, 1.24, 2.08); po(q, P.creme, 0.56, 0.5, 0.74, 0.28, 1.86, 0.28, 2.04, 0.5); scheibe(q, 0.8, 0.56, 1.0, 1.82); rk(q, P.creme, 1.26, 0.5, 0.08, 1.9); rk(q, P.creme, 0.76, 1.12, 1.08, 0.07); rk(q, P.creme, 0.56, 2.42, 1.48, 0.16);
      if (v) { rk(q, P.tinte, 0.5, 2.34, 1.6, 0.06); for (let i = 0; i < 9; i += 1) rk(q, P.tinte, 0.53 + i * 0.187, 1.84, 0.045, 0.54); rk(q, P.tinte, 0.5, 1.8, 1.6, 0.07); } else { q.globalAlpha = 0.85; po(q, "#fbdca0", 0.8, 0.56, 1.24, 0.56, 1.1, 1.3, 0.8, 1.7); po(q, "#fbdca0", 1.8, 0.56, 1.36, 0.56, 1.5, 1.3, 1.8, 1.7); q.globalAlpha = 1; }
    } else if (unten === 1) {
      rk(q, P.creme, 0.6, 0.44, 1.4, 2.56); bogen(q, P.tuerkis, 0.74, 0.6, 1.12, 2.4); bogen(q, "#ffe2a0", 0.86, 0.72, 0.88, 0.62); rk(q, "#1f7a75", 1.28, 1.3, 0.05, 1.7); kr(q, P.gold, 1.18, 2.1, 0.06); rk(q, P.grau, 0.46, 2.84, 1.68, 0.16);
    } else {
      rk(q, P.tinte, 0.18, 0.66, 2.24, 2.1); scheibe(q, 0.28, 0.76, 1.3, 1.9, "#3a6f86"); scheibe(q, 1.68, 0.76, 0.64, 2.0, "#2f5d74");
      kr(q, P.lachs, 0.62, 2.1, 0.2); kr(q, P.honig, 1.14, 2.16, 0.16); rk(q, P.creme, 0.34, 2.36, 1.18, 0.09);
      markise(q, 0.08, 0.4, 2.44, v ? P.tuerkis : P.senf);
    }
  }
  function fabrik(q, unten) {
    ziegelWand(q, "#b84a34", "#96382a", "#cf654a");
    schattenOben(q, FW);
    rk(q, "#e3b06a", 0, 0, FW, 0.16);
    rk(q, "#96382a", 0, 0.16, 0.2, FH); rk(q, "#96382a", FW - 0.2, 0.16, 0.2, FH);
    if (unten) { rk(q, P.tinte, 0.42, 0.6, 1.76, 2.4); rk(q, P.tuerkis, 0.52, 0.7, 1.56, 2.3); for (let i = 0; i < 8; i += 1) rk(q, "#1f7a75", 0.52, 0.9 + i * 0.27, 1.56, 0.06); rk(q, P.senf, 0.52, 2.62, 1.56, 0.38); for (let i = 0; i < 5; i += 1) po(q, P.tinte, 0.52 + i * 0.32, 3, 0.68 + i * 0.32, 3, 0.84 + i * 0.32, 2.62, 0.68 + i * 0.32, 2.62); return; }
    bogen(q, "#e3b06a", 0.38, 0.4, 1.84, 2.32); bogen(q, P.nacht, 0.48, 0.5, 1.64, 2.12);
    q.save(); q.beginPath(); q.rect(0.48, 0.5, 1.64, 2.12); q.clip();
    for (let i = 0; i < 4; i += 1) for (let j = 0; j < 5; j += 1) { const m = mz(); q.globalAlpha = m < 0.22 ? 0.85 : 0.4; bogenPane(q, m < 0.22 ? P.honig : m < 0.6 ? P.see : "#4d8ea0", 0.52 + i * 0.41, 0.58 + j * 0.42, 0.33, 0.34); }
    q.restore(); q.globalAlpha = 1;
  }
  const bogenPane = (q, c, x, y, w, h) => { const cx = 1.3, cy = 1.32, r = 0.8; const mx = x + w / 2 < cx ? x : x + w, d = Math.sqrt((mx - cx) ** 2 + Math.min(0, y - cy) ** 2); if (d < r + 0.12) rk(q, c, x, y, w, h); };
  function glasFeld(q, v, unten) {
    rk(q, "#59b9b4", 0, 0, FW, FH);
    const C = ["#8fdcd2", "#6cc7c0", "#a9e8dc", "#4faaa8"];
    for (let i = 0; i < 2; i += 1) for (let j = 0; j < 2; j += 1) rk(q, C[(i + j * 2 + v) % 4], 0.07 + i * 1.27, 0.1 + j * 1.45, 1.19, 1.37);
    q.globalAlpha = 0.5; po(q, "#ffffff", 0.2 + v * 0.5, 3, 1.4 + v * 0.5, 0, 1.75 + v * 0.5, 0, 0.55 + v * 0.5, 3); po(q, "#ffffff", 0.8 + v * 0.5, 3, 2.0 + v * 0.5, 0, 2.1 + v * 0.5, 0, 0.9 + v * 0.5, 3); q.globalAlpha = 1;
    q.fillStyle = P.weiss; rk(q, P.weiss, 0, 0, FW, 0.11); rk(q, P.weiss, 0, 1.46, FW, 0.08); rk(q, P.weiss, 0, 0, 0.06, FH); rk(q, P.weiss, 1.26, 0, 0.08, FH); rk(q, P.weiss, FW - 0.06, 0, 0.06, FH);
    if (unten) { rk(q, P.weiss, 0.6, 0.86, 1.4, 2.14); rk(q, "#3a8f92", 0.7, 0.96, 0.57, 2.04); rk(q, "#3a8f92", 1.33, 0.96, 0.57, 2.04); rk(q, P.senf, 1.16, 1.8, 0.05, 0.5); rk(q, P.senf, 1.4, 1.8, 0.05, 0.5); }
  }
  function platte(q, c, v, unten) {
    rk(q, "#e6dac2", 0, 0, FW, FH); schattenOben(q, FW);
    q.globalAlpha = 0.35; rk(q, P.grau, 0, 0, FW, 0.05); rk(q, P.grau, 0, 0, 0.035, FH); rk(q, P.grau, FW - 0.035, 0, 0.035, FH); q.globalAlpha = 1;
    if (unten) { rk(q, "#4a4358", 0, 0.5, FW, 2.5); rk(q, "#6a6078", 0, 0.5, FW, 0.12); rk(q, "#e6dac2", 0.1, 0.5, 0.34, 2.5); rk(q, "#c9bba0", 0.44, 0.5, 0.1, 2.5); scheibe(q, 1.0, 1.0, 1.2, 2.0, "#7fb7b0"); rk(q, P.weiss, 1.57, 1.0, 0.06, 2.0); return; }
    rk(q, "#fff6e2", 0.2, 0.42, 2.2, 1.3); scheibe(q, 0.28, 0.5, 2.04, 1.14, "#2f4c70"); rk(q, "#fff6e2", 1.02, 0.45, 0.08, 1.24);
    q.globalAlpha = 0.9; rk(q, v % 2 ? P.rosa : "#fbdca0", 1.1, 0.5, 0.42, 1.14); if (v > 1) rk(q, P.see, 0.28, 0.5, 0.3, 1.14); q.globalAlpha = 1;
    rk(q, c, 0.2, 1.86, 2.2, 0.86); q.globalAlpha = 0.16; rk(q, P.tinte, 0.2, 1.86, 2.2, 0.1); rk(q, P.weiss, 0.2, 2.62, 2.2, 0.1); q.globalAlpha = 1;
  }
  function denkmalFeld(q, v, unten) {
    const c = "#fbe3d3", g = P.gold, d = "#e2a63a";
    rk(q, c, 0, 0, FW, FH); schattenOben(q, FW);
    rk(q, g, 0, 0, FW, 0.16); rk(q, d, 0, 0.16, FW, 0.06);
    for (const x of [0.06, FW - 0.32]) { rk(q, P.weiss, x, 0.3, 0.26, 2.7); rk(q, g, x - 0.05, 0.24, 0.36, 0.16); rk(q, g, x - 0.05, 2.84, 0.36, 0.16); q.globalAlpha = 0.2; rk(q, "#b0745a", x + 0.17, 0.42, 0.09, 2.42); q.globalAlpha = 1; }
    if (unten === 1) { rk(q, g, 0.56, 0.5, 1.48, 2.5); bogen(q, P.tuerkis, 0.68, 0.64, 1.24, 2.36); bogen(q, "#ffe9b4", 0.8, 0.76, 1.0, 0.7); rk(q, "#1f7a75", 1.27, 1.46, 0.06, 1.54); kr(q, g, 1.17, 2.2, 0.06); kr(q, g, 1.43, 2.2, 0.06); return; }
    // Das Fenster: offen, dunkel innen – hier winken die Leute.
    po(q, g, 0.5, 0.56, 1.3, 0.24, 2.1, 0.56); po(q, "#f3a98e", 0.78, 0.52, 1.3, 0.32, 1.82, 0.52);
    rk(q, P.weiss, 0.62, 0.58, 1.36, 1.9); rk(q, "#4a2f4e", 0.74, 0.7, 1.12, 1.68);
    q.globalAlpha = 0.95; po(q, v ? P.ziegel : P.tuerkis, 0.74, 0.7, 1.12, 0.7, 0.92, 1.5, 0.74, 1.9); po(q, v ? P.ziegel : P.tuerkis, 1.86, 0.7, 1.48, 0.7, 1.68, 1.5, 1.86, 1.9); q.globalAlpha = 1;
    rk(q, g, 0.52, 2.4, 1.56, 0.16);
  }
  function kaminTeil(q, v) {
    ziegelWand(q, "#c9543c", "#a53f2d", "#e07a5c");
    if (v) { rk(q, P.weiss, 0, 0.5, FW, 1.2); q.globalAlpha = 0.12; rk(q, P.tinte, 0, 0.5, FW, 0.1); q.globalAlpha = 1; }
    q.globalAlpha = 0.28; rk(q, P.tinte, FW * 0.72, 0, FW * 0.28, FH); q.globalAlpha = 0.22; rk(q, "#fff2d0", FW * 0.1, 0, FW * 0.14, FH); q.globalAlpha = 1;
    rk(q, "#8c2b2f", 0, 0, FW, 0.12);
  }

  // --- Zimmer: Tapete, Boden, ein paar Bilder -------------------------------
  function zimmer(q, i) {
    const T = [["#f7c9a0", "#e88f5c"], ["#9fd8cc", "#4fa89d"], ["#f6dd8c", "#dca12c"], ["#f3b0a0", "#d9694f"], ["#bcd3a0", "#7d9a52"], ["#a8c8dc", "#5588a8"], ["#e9d3f0", "#a67fb8"], ["#fbe9c4", "#e2a24a"], ["#e9b8a8", "#8c4a4a"], ["#cfe6d6", "#5f9a80"]][i % 10];
    const [a, b] = T;
    rk(q, a, 0, 0, FW, FH);
    const art = i % 8;
    q.globalAlpha = 0.7;
    if (art === 0) for (let x = 0; x < 7; x += 1) for (let y = 0; y < 7; y += 1) { kr(q, b, 0.2 + x * 0.4 + (y % 2) * 0.2, 0.2 + y * 0.42, 0.13); kr(q, a, 0.2 + x * 0.4 + (y % 2) * 0.2, 0.2 + y * 0.42, 0.06); }
    else if (art === 1) { for (let x = 0; x < 9; x += 1) for (let y = 0; y < 10; y += 1) if ((x + y) % 2) rk(q, P.weiss, x * 0.3, y * 0.3, 0.28, 0.28); }
    else if (art === 2) for (let x = 0; x < 9; x += 1) rk(q, b, x * 0.32, 0, 0.13, FH);
    else if (art === 3) for (let x = 0; x < 6; x += 1) for (let y = 0; y < 6; y += 1) po(q, b, 0.25 + x * 0.5, y * 0.5, 0.42 + x * 0.5, 0.25 + y * 0.5, 0.25 + x * 0.5, 0.5 + y * 0.5, 0.08 + x * 0.5, 0.25 + y * 0.5);
    else if (art === 4) for (let x = 0; x < 6; x += 1) for (let y = 0; y < 6; y += 1) { const X = 0.25 + x * 0.48 + (y % 2) * 0.2, Y = 0.35 + y * 0.5; q.save(); q.translate(X, Y); q.rotate(0.6); kr(q, b, 0, 0, 0.16, 0.07); q.rotate(-1.5); kr(q, b, 0.05, -0.1, 0.13, 0.06); q.restore(); }
    else if (art === 5) for (let x = 0; x < 5; x += 1) for (let y = 0; y < 6; y += 1) { q.strokeStyle = b; q.lineWidth = 0.08; q.beginPath(); q.arc(0.3 + x * 0.6, 0.6 + y * 0.52, 0.27, Math.PI, 0); q.stroke(); q.beginPath(); q.arc(0.3 + x * 0.6, 0.6 + y * 0.52, 0.12, Math.PI, 0); q.stroke(); }
    else if (art === 6) for (let k = 0; k < 26; k += 1) { const x = mz() * 2.6, y = mz() * 2.8; kr(q, P.weiss, x, y, 0.06); for (let j = 0; j < 5; j += 1) kr(q, b, x + 0.09 * Math.cos(j * 1.257), y + 0.09 * Math.sin(j * 1.257), 0.055); }
    else for (let y = 0; y < 8; y += 1) { q.strokeStyle = b; q.lineWidth = 0.07; q.beginPath(); for (let x = 0; x <= 13; x += 1) q.lineTo(x * 0.2, 0.2 + y * 0.38 + (x % 2 ? 0.1 : 0)); q.stroke(); }
    q.globalAlpha = 1;
    if (art === 1) rk(q, "#3f8f86", 0, 1.5, FW, 0.1);
    // Ein Bild an der Wand.
    if (i % 3 !== 1) { const x = 0.4 + (i % 2) * 1.1; rk(q, P.gold, x, 0.75, 0.7, 0.55); rk(q, [P.see, P.lachs, P.creme][i % 3], x + 0.06, 0.81, 0.58, 0.43); po(q, P.moos, x + 0.06, 1.24, x + 0.3, 0.95, x + 0.64, 1.24); }
    // Innen ist es dunkler: oben, und zu den Seiten hin.
    const s = q.createLinearGradient(0, 0, 0, FH); s.addColorStop(0, "rgba(43,20,40,0.5)"); s.addColorStop(0.35, "rgba(43,20,40,0.08)"); s.addColorStop(1, "rgba(43,20,40,0.2)"); q.fillStyle = s; q.fillRect(0, 0, FW, FH);
    const t = q.createLinearGradient(0, 0, FW, 0); t.addColorStop(0, "rgba(43,20,40,0.32)"); t.addColorStop(0.14, "rgba(43,20,40,0)"); t.addColorStop(0.86, "rgba(43,20,40,0)"); t.addColorStop(1, "rgba(43,20,40,0.32)"); q.fillStyle = t; q.fillRect(0, 0, FW, FH);
    rk(q, P.weiss, 0, 2.6, FW, 0.12); rk(q, "#a4623a", 0, 2.72, FW, 0.28); for (let x = 0; x < 6; x += 1) rk(q, "#8a4d2c", x * 0.46 + 0.2, 2.72, 0.03, 0.28);
  }

  // --- Möbel: stehen unten in der Mitte -------------------------------------
  const MOEBEL = {
    wanne: [1.7, 0.95, (q) => { li(q, P.senf, 0.07, 1.5, 0.45, 1.5, 0.08, 1.28, 0.08); rr(q, P.weiss, 0.05, 0.38, 1.5, 0.46, 0.2); rr(q, "#e3d6c4", 0.05, 0.62, 1.5, 0.22, 0.11); rr(q, P.weiss, 0, 0.34, 1.62, 0.12, 0.06); kr(q, P.senf, 0.3, 0.88, 0.08); kr(q, P.senf, 1.3, 0.88, 0.08); for (let i = 0; i < 6; i += 1) kr(q, "#cdeef0", 0.3 + i * 0.18, 0.3 + (i % 2) * 0.03, 0.1); po(q, P.gold, 0.5, 0.26, 0.62, 0.1, 0.72, 0.16, 0.78, 0.28); }],
    klavier: [1.6, 1.35, (q) => { rr(q, "#4a2032", 0, 0, 1.6, 1.3, 0.05); rk(q, "#6b3044", 0.08, 0.1, 1.44, 0.46); rk(q, "#2b1420", 0, 0.62, 1.6, 0.1); rk(q, P.weiss, 0.06, 0.7, 1.48, 0.14); for (let i = 0; i < 12; i += 1) rk(q, P.tinte, 0.12 + i * 0.12, 0.7, 0.05, 0.08); rk(q, "#6b3044", 0.1, 0.94, 1.4, 0.3); rk(q, P.gold, 0.3, 0.2, 0.05, 0.16); rk(q, P.gold, 1.25, 0.2, 0.05, 0.16); }],
    bett: [1.9, 1.05, (q) => { rr(q, P.holz, 0, 0, 0.14, 1.05, 0.05); rr(q, P.holz, 1.76, 0.36, 0.14, 0.69, 0.05); rk(q, P.weiss, 0.1, 0.55, 1.7, 0.3); rr(q, P.weiss, 0.14, 0.34, 0.5, 0.28, 0.1); rr(q, P.ziegel, 0.56, 0.44, 1.24, 0.42, 0.08); for (let i = 0; i < 5; i += 1) kr(q, P.honig, 0.74 + i * 0.22, 0.64 + (i % 2) * 0.1, 0.06); rk(q, P.holz, 0.1, 0.85, 1.7, 0.1); }],
    sessel: [1.05, 1.0, (q) => { rr(q, P.tuerkis, 0.1, 0, 0.8, 0.75, 0.2); rr(q, "#1f7a75", 0, 0.36, 0.26, 0.5, 0.12); rr(q, "#1f7a75", 0.78, 0.36, 0.26, 0.5, 0.12); rr(q, P.see, 0.2, 0.5, 0.62, 0.24, 0.1); li(q, P.holz, 0.06, 0.2, 0.84, 0.12, 0.98); li(q, P.holz, 0.06, 0.84, 0.84, 0.92, 0.98); }],
    sofa: [1.95, 0.95, (q) => { rr(q, P.senf, 0.12, 0, 1.7, 0.72, 0.16); rr(q, "#cf8f1f", 0, 0.3, 0.3, 0.5, 0.13); rr(q, "#cf8f1f", 1.65, 0.3, 0.3, 0.5, 0.13); rr(q, P.honig, 0.26, 0.42, 0.7, 0.26, 0.1); rr(q, P.honig, 0.99, 0.42, 0.7, 0.26, 0.1); rk(q, P.holz, 0.2, 0.8, 0.07, 0.15); rk(q, P.holz, 1.68, 0.8, 0.07, 0.15); }],
    tisch: [1.5, 1.15, (q) => { li(q, P.holz, 0.08, 0.2, 0.55, 0.1, 1.1); li(q, P.holz, 0.08, 1.3, 0.55, 1.4, 1.1); rr(q, P.hell, 0, 0.46, 1.5, 0.12, 0.05); rk(q, P.ziegel, 0.62, 0.22, 0.22, 0.26); kr(q, P.moos, 0.73, 0.14, 0.16, 0.12); kr(q, P.rosa, 0.62, 0.1, 0.07); kr(q, P.honig, 0.8, 0.07, 0.07); kr(q, P.weiss, 1.15, 0.44, 0.12, 0.05); }],
    kuehl: [0.85, 1.75, (q) => { rr(q, P.see, 0, 0, 0.85, 1.7, 0.16); rk(q, P.tuerkis, 0.02, 0.55, 0.81, 0.05); rk(q, P.weiss, 0.66, 0.24, 0.06, 0.24); rk(q, P.weiss, 0.66, 0.7, 0.06, 0.36); q.globalAlpha = 0.3; rr(q, P.weiss, 0.08, 0.08, 0.14, 1.5, 0.07); q.globalAlpha = 1; }],
    herd: [0.95, 1.05, (q) => { rr(q, P.weiss, 0, 0.12, 0.95, 0.9, 0.05); rr(q, P.tinte, 0.12, 0.42, 0.7, 0.42, 0.06); for (let i = 0; i < 4; i += 1) kr(q, P.ziegel, 0.16 + i * 0.2, 0.26, 0.05); rr(q, P.senf, 0.18, 0, 0.36, 0.16, 0.04); }],
    tv: [1.1, 1.05, (q) => { li(q, P.tinte, 0.03, 0.55, 0.2, 0.3, 0); li(q, P.tinte, 0.03, 0.55, 0.2, 0.8, 0.02); rr(q, P.holz, 0, 0.2, 1.1, 0.62, 0.08); rr(q, "#bfe9e2", 0.09, 0.28, 0.7, 0.46, 0.1); po(q, P.weiss, 0.2, 0.7, 0.42, 0.3, 0.56, 0.3, 0.34, 0.7); kr(q, P.gold, 0.94, 0.4, 0.05); kr(q, P.gold, 0.94, 0.56, 0.05); li(q, P.holz, 0.05, 0.2, 0.82, 0.12, 1.02); li(q, P.holz, 0.05, 0.9, 0.82, 0.98, 1.02); }],
    regal: [1.2, 1.9, (q) => { rk(q, P.holz, 0, 0, 1.2, 1.9); for (let j = 0; j < 4; j += 1) { rk(q, "#4f2817", 0.07, 0.08 + j * 0.45, 1.06, 0.37); let x = 0.1; while (x < 1.04) { const w = 0.07 + mz() * 0.07, h = 0.22 + mz() * 0.12; rk(q, [P.ziegel, P.senf, P.tuerkis, P.creme, P.blau, P.lachs][Math.floor(mz() * 6)], x, 0.45 + j * 0.45 - h, w, h); x += w + 0.01; } } }],
    stehlampe: [0.7, 1.7, (q) => { rk(q, P.tinte, 0.32, 0.4, 0.05, 1.25); rr(q, P.tinte, 0.12, 1.6, 0.46, 0.08, 0.04); po(q, P.honig, 0.18, 0, 0.52, 0, 0.7, 0.46, 0, 0.46); }],
    uhr: [0.6, 1.9, (q) => { rr(q, P.holz, 0.04, 0.12, 0.52, 1.78, 0.04); po(q, P.holz, 0, 0.18, 0.3, 0, 0.6, 0.18); kr(q, P.creme, 0.3, 0.42, 0.18); li(q, P.tinte, 0.03, 0.3, 0.42, 0.3, 0.3); li(q, P.tinte, 0.03, 0.3, 0.42, 0.38, 0.46); rk(q, "#4f2817", 0.16, 0.76, 0.28, 0.76); rk(q, P.gold, 0.28, 0.76, 0.03, 0.5); kr(q, P.gold, 0.295, 1.3, 0.08); }],
    kaktus: [0.6, 1.15, (q) => { rr(q, P.moos, 0.2, 0, 0.22, 0.85, 0.11); li(q, P.moos, 0.13, 0.3, 0.5, 0.06, 0.5, 0.06, 0.28); li(q, P.moos, 0.13, 0.3, 0.38, 0.54, 0.38, 0.54, 0.16); kr(q, P.rosa, 0.31, 0.02, 0.08); po(q, P.ziegel, 0.06, 0.78, 0.56, 0.78, 0.46, 1.15, 0.16, 1.15); }],
    maschine: [1.9, 1.6, (q) => { rr(q, P.moos, 0, 0.5, 1.9, 1.1, 0.08); rk(q, "#2f5a34", 0, 1.3, 1.9, 0.3); kr(q, P.tinte, 0.55, 0.6, 0.5); kr(q, P.senf, 0.55, 0.6, 0.4); kr(q, P.tinte, 0.55, 0.6, 0.12); for (let i = 0; i < 6; i += 1) kr(q, P.tinte, 0.55 + 0.26 * Math.cos(i * 1.047), 0.6 + 0.26 * Math.sin(i * 1.047), 0.07); rk(q, P.grau, 1.2, 0.1, 0.4, 0.8); rk(q, P.ziegel, 1.12, 0, 0.56, 0.2); kr(q, P.weiss, 1.4, 1.1, 0.16); }],
    faesser: [1.6, 1.25, (q) => { for (const [x, y, c] of [[0, 0.62, P.tuerkis], [0.8, 0.62, P.senf], [0.4, 0, P.ziegel]]) { rr(q, c, x, y, 0.74, 0.63, 0.06); q.globalAlpha = 0.25; rk(q, P.tinte, x, y + 0.18, 0.74, 0.05); rk(q, P.tinte, x, y + 0.42, 0.74, 0.05); rk(q, P.tinte, x + 0.56, y, 0.18, 0.63); q.globalAlpha = 1; } }],
    pult: [1.5, 1.2, (q) => { rk(q, P.hell, 0, 0.42, 1.5, 0.1); rk(q, P.holz, 0.05, 0.52, 0.5, 0.68); rk(q, P.hell, 0.1, 0.58, 0.4, 0.16); rk(q, P.hell, 0.1, 0.8, 0.4, 0.16); rk(q, P.holz, 1.36, 0.52, 0.08, 0.68); rr(q, P.tinte, 0.75, 0.2, 0.5, 0.22, 0.05); rk(q, P.weiss, 0.85, 0, 0.3, 0.24); }],
  };
  const WOHNEN = ["wanne", "klavier", "bett", "sessel", "sofa", "tisch", "kuehl", "herd", "tv", "regal", "stehlampe", "uhr", "kaktus"];
  const WERK = ["maschine", "faesser", "maschine", "pult"];
  const BUERO = ["pult", "regal", "kaktus", "pult", "sessel"];

  // --- Dächer ---------------------------------------------------------------
  function dachMalen(q, art, w, h) {
    if (art === "riegel") {
      po(q, "#a53a2b", 0, h, 0.75, 0.25, w - 0.75, 0.25, w, h); q.globalAlpha = 0.3; for (let j = 0; j < 5; j += 1) rk(q, P.wein, 0, 0.6 + j * 0.42, w, 0.07); q.globalAlpha = 1;
      po(q, "#c9523c", 0, h, 0.75, 0.25, 1.4, 0.25, 0.9, h); rk(q, "#7c3f2a", 0, h - 0.16, w, 0.16);
      po(q, P.creme, w * 0.38, h - 0.3, w * 0.38, 1.05, w * 0.5, 0.55, w * 0.62, 1.05, w * 0.62, h - 0.3); po(q, "#8c2b2f", w * 0.34, 1.12, w * 0.5, 0.42, w * 0.66, 1.12, w * 0.62, 1.12, w * 0.5, 0.64, w * 0.38, 1.12); scheibe(q, w * 0.44, 1.1, w * 0.12, 0.62);
      rk(q, "#b5553a", w * 0.76, 0, 0.55, 1.1); rk(q, P.tinte, w * 0.76 - 0.06, 0, 0.67, 0.12);
    } else if (art === "backstein") {
      po(q, P.stahl, 0.1, h, 0.5, 0.5, w - 0.5, 0.5, w - 0.1, h); q.globalAlpha = 0.25; for (let i = 0; i < 12; i += 1) rk(q, P.tinte, 0.4 + i * (w - 0.8) / 12, 0.5, 0.04, h); q.globalAlpha = 1;
      rk(q, P.creme, 0, h - 0.24, w, 0.24); rk(q, "#d9c3a0", 0, h - 0.06, w, 0.06);
      for (const x of [0.25, 0.68]) { rk(q, P.creme, w * x, 0.75, 0.75, 1.0); po(q, P.creme, w * x - 0.1, 0.78, w * x + 0.375, 0.4, w * x + 0.85, 0.78); scheibe(q, w * x + 0.13, 0.88, 0.49, 0.76); }
      rk(q, "#cf5a41", w * 0.47, 0, 0.5, 0.7); rk(q, P.tinte, w * 0.47 - 0.05, 0, 0.6, 0.1);
    } else if (art === "fabrik") {
      const n = 3, b = w / n;
      for (let i = 0; i < n; i += 1) { po(q, "#96382a", i * b, h, i * b, 0.2, (i + 1) * b, h - 0.35, (i + 1) * b, h); po(q, P.see, i * b + 0.1, h - 0.4, i * b + 0.1, 0.45, i * b + 0.5, 0.75, i * b + 0.5, h - 0.4); po(q, P.weiss, i * b, 0.32, i * b, 0.1, (i + 1) * b, h - 0.45, (i + 1) * b, h - 0.28); }
      rk(q, "#e3b06a", 0, h - 0.2, w, 0.2);
    } else if (art === "glas") {
      rk(q, P.weiss, 0, h - 0.16, w, 0.16); for (let i = 0; i <= 12; i += 1) rk(q, P.weiss, i * (w - 0.05) / 12, h - 0.75, 0.05, 0.7); rk(q, P.weiss, 0, h - 0.8, w, 0.07); q.globalAlpha = 0.45; rk(q, P.see, 0, h - 0.72, w, 0.6); q.globalAlpha = 1;
      kr(q, P.moos, w * 0.2, h - 0.85, 0.42); kr(q, P.olive, w * 0.28, h - 0.7, 0.34); kr(q, P.moos, w * 0.8, h - 0.75, 0.36); rk(q, P.senf, w * 0.5, 0.3, 0.07, h - 0.4); po(q, P.lachs, w * 0.5 - 0.9, 0.62, w * 0.5 + 0.03, 0.1, w * 0.5 + 0.96, 0.62);
    } else if (art === "platte") {
      rk(q, "#c9bba0", 0, h - 0.22, w, 0.22); rk(q, "#e6dac2", 0, h - 0.34, w, 0.14); rk(q, "#b7a98f", w * 0.1, h - 1.1, 1.5, 0.8); rk(q, "#e6dac2", w * 0.1, h - 1.18, 1.5, 0.14); rk(q, "#59506a", w * 0.1 + 0.4, h - 0.86, 0.5, 0.52);
      for (const x of [0.5, 0.56, 0.8]) { rk(q, P.tinte, w * x, 0.2 + x * 0.5, 0.05, h); for (let i = 0; i < 4; i += 1) rk(q, P.tinte, w * x - 0.34 + i * 0.04, 0.3 + x * 0.5 + i * 0.18, 0.72 - i * 0.08, 0.04); }
    } else {
      // Das Denkmal: ein geschweiftes Dach mit Türmchen.
      const c = P.tuerkis;
      q.fillStyle = c; q.beginPath(); q.moveTo(0, h); q.quadraticCurveTo(w * 0.12, h - 0.3, w * 0.16, h - 1.15); q.lineTo(w * 0.84, h - 1.15); q.quadraticCurveTo(w * 0.88, h - 0.3, w, h); q.closePath(); q.fill();
      q.globalAlpha = 0.25; for (let j = 0; j < 4; j += 1) rk(q, P.nacht, w * 0.05, h - 1.0 + j * 0.24, w * 0.9, 0.06); q.globalAlpha = 1;
      q.fillStyle = "#4fc0b4"; q.beginPath(); q.moveTo(0, h); q.quadraticCurveTo(w * 0.12, h - 0.3, w * 0.16, h - 1.15); q.lineTo(w * 0.24, h - 1.15); q.quadraticCurveTo(w * 0.2, h - 0.3, w * 0.12, h); q.closePath(); q.fill();
      rk(q, P.gold, 0, h - 0.16, w, 0.16); rk(q, P.gold, w * 0.14, h - 1.24, w * 0.72, 0.13);
      rk(q, "#fbe3d3", w * 0.5 - 0.62, h - 2.1, 1.24, 0.9); bogen(q, "#4a2f4e", w * 0.5 - 0.28, h - 1.95, 0.56, 0.72); rk(q, P.gold, w * 0.5 - 0.72, h - 2.18, 1.44, 0.14);
      q.fillStyle = c; q.beginPath(); q.moveTo(w * 0.5 - 0.62, h - 2.18); q.bezierCurveTo(w * 0.5 - 1.0, h - 2.9, w * 0.5 - 0.1, h - 2.8, w * 0.5, h - 3.45); q.bezierCurveTo(w * 0.5 + 0.1, h - 2.8, w * 0.5 + 1.0, h - 2.9, w * 0.5 + 0.62, h - 2.18); q.closePath(); q.fill(); kr(q, P.gold, w * 0.5, h - 3.5, 0.11);
    }
  }

  // --- Blatt 1: der Kran, die Kugel, Leute, Staub ---------------------------
  function gitter(q, w, h, c, d, quer) {
    // Fachwerk: zwei Gurte und die Streben dazwischen, mit dunklem Rand – so
    // hebt es sich vom hellsten und vom dunkelsten Himmel ab.
    const r = "#5a2f1c";
    if (quer) {
      li(q, r, 0.24, 0, h - 0.13, w / 2, 0.13, w, h - 0.13); rk(q, r, 0, 0, w, 0.25); rk(q, r, 0, h - 0.27, w, 0.27); rk(q, r, w / 2 - 0.09, 0, 0.18, h);
      li(q, c, 0.12, 0, h - 0.13, w / 2, 0.13, w, h - 0.13); rk(q, c, 0, 0.05, w, 0.15); rk(q, c, 0, h - 0.22, w, 0.17); rk(q, c, w / 2 - 0.04, 0.05, 0.08, h - 0.1); rk(q, d, 0, h - 0.1, w, 0.05); return;
    }
    li(q, r, 0.24, 0.13, h, w - 0.13, h / 2, 0.13, 0); rk(q, r, 0, 0, 0.27, h); rk(q, r, w - 0.27, 0, 0.27, h); rk(q, r, 0, 0, w, 0.2);
    li(q, c, 0.12, 0.13, h, w - 0.13, h / 2, 0.13, 0); rk(q, c, 0.05, 0, 0.17, h); rk(q, c, w - 0.22, 0, 0.17, h); rk(q, d, w - 0.1, 0, 0.05, h); rk(q, c, 0.05, 0.05, w - 0.1, 0.1);
  }
  const HAUT = ["#f3bd92", "#c98a5e", "#f7d0ae", "#8a5636"];
  function mensch(q, haut, haar, hemd, art) {
    rr(q, hemd, 0.1, 0.52, 0.5, 0.6, 0.16); rk(q, haut, 0.29, 0.42, 0.12, 0.16); kr(q, haut, 0.35, 0.3, 0.17, 0.19);
    if (art === 0) { q.fillStyle = haar; q.beginPath(); q.arc(0.35, 0.27, 0.19, Math.PI, 0); q.fill(); } else if (art === 1) { kr(q, haar, 0.35, 0.18, 0.21, 0.14); kr(q, haar, 0.35, 0.05, 0.09); } else if (art === 2) { rr(q, haar, 0.14, 0.12, 0.42, 0.08, 0.03); rr(q, haar, 0.21, 0, 0.28, 0.16, 0.04); } else { kr(q, haar, 0.35, 0.2, 0.2, 0.13); rk(q, haar, 0.16, 0.2, 0.09, 0.34); rk(q, haar, 0.46, 0.2, 0.09, 0.34); }
    kr(q, P.tinte, 0.29, 0.31, 0.022); kr(q, P.tinte, 0.41, 0.31, 0.022); q.strokeStyle = P.tinte; q.lineWidth = 0.025; q.beginPath(); q.arc(0.35, 0.35, 0.07, 0.2, Math.PI - 0.2); q.stroke();
  }
  function erde(q, v) {
    // Unter der Strasse: Schichten, und was darin liegt.
    const W0 = 20;
    const wellen = (c, y, a, n, ph) => { q.fillStyle = c; q.beginPath(); q.moveTo(0, 11); for (let i = 0; i <= 40; i += 1) q.lineTo((i / 40) * W0, y + a * Math.sin((i / 40) * TAU * n + ph)); q.lineTo(W0, 11); q.closePath(); q.fill(); };
    rk(q, "#d98a54", 0, 0, W0, 11);
    rk(q, "#6d6272", 0, 0, W0, 0.34); rk(q, "#8d8290", 0, 0.34, W0, 0.26);
    for (let i = 0; i < 70; i += 1) kr(q, ["#b9adb4", "#efe0c4", "#7d7281"][i % 3], mz() * W0, 0.5 + mz() * 0.4, 0.05 + mz() * 0.07);
    wellen("#c46f45", 2.1, 0.16, 2, 0.4); wellen("#a4503a", 4.2, 0.22, 3, 1.9); wellen("#7d3a38", 6.6, 0.24, 2, 3.1); wellen("#56283a", 9.0, 0.2, 3, 0.8);
    for (let i = 0; i < 60; i += 1) { const y = 1 + mz() * 9.6; q.globalAlpha = 0.35; kr(q, y < 4 ? "#efb27c" : y < 7 ? "#c9684c" : "#8c4658", mz() * W0, y, 0.08 + mz() * 0.16, 0.06 + mz() * 0.08); } q.globalAlpha = 1;
    const rohr = (c, d, y, b) => { rk(q, c, 0, y, W0, b); q.globalAlpha = 0.3; rk(q, P.weiss, 0, y + b * 0.16, W0, b * 0.18); q.globalAlpha = 1; for (let x = 1.5; x < W0; x += 4) { rk(q, d, x, y - 0.06, 0.24, b + 0.12); } };
    rohr(P.tuerkis, "#1f7a75", 1.5, 0.42);
    rk(q, P.tinte, 0, 2.3, W0, 0.09); rk(q, P.senf, 0, 2.46, W0, 0.07);
    if (!v) {
      // Ein Saurier, eine Amphore, ein Maulwurf.
      const k = P.creme; q.save(); q.translate(4.2, 5.2);
      for (let i = 0; i < 13; i += 1) { const t = i / 12; kr(q, k, t * 6, 0.5 * Math.sin(t * 3.4), 0.14 + 0.1 * Math.sin(t * Math.PI)); if (i > 2 && i < 9) { q.strokeStyle = k; q.lineWidth = 0.1; q.beginPath(); q.arc(t * 6 - 0.3, 0.5 * Math.sin(t * 3.4) + 0.1, 0.62, 0.1, 1.5); q.stroke(); } }
      rr(q, k, 6, -0.62, 1.5, 0.62, 0.24); po(q, k, 6.5, 0.08, 7.4, 0.02, 7.5, 0.24, 6.6, 0.34); kr(q, "#7d3a38", 6.5, -0.36, 0.13); for (let i = 0; i < 6; i += 1) po(q, k, 6.75 + i * 0.12, -0.02, 6.86 + i * 0.12, -0.02, 6.8 + i * 0.12, 0.12);
      li(q, k, 0.14, 2.0, 0.6, 1.7, 1.4, 2.1, 1.9); li(q, k, 0.14, 4.0, 0.2, 4.3, 1.2, 4.0, 1.8); q.restore();
      q.save(); q.translate(15.4, 3.4); q.rotate(0.35); kr(q, P.lachs, 0, 0.5, 0.42, 0.62); rk(q, P.lachs, -0.14, -0.4, 0.28, 0.5); rk(q, P.lachs, -0.24, -0.46, 0.48, 0.12); li(q, P.lachs, 0.08, -0.16, -0.3, -0.42, 0, -0.32, 0.25); li(q, P.lachs, 0.08, 0.16, -0.3, 0.42, 0, 0.32, 0.25); rk(q, P.tinte, -0.38, 0.4, 0.76, 0.08); q.restore();
      kr(q, "#5a2f2c", 1.4, 3.5, 0.9, 0.5); kr(q, P.tinte, 1.5, 3.62, 0.42, 0.3); kr(q, P.rosa, 1.92, 3.6, 0.09); kr(q, P.rosa, 1.75, 3.85, 0.12, 0.07);
      for (let i = 0; i < 5; i += 1) { q.strokeStyle = "#8c4658"; q.lineWidth = 0.16; q.beginPath(); q.arc(12 + i * 0.1, 8.6, 0.5 + i * 0.32, 0, TAU); q.stroke(); }
    } else {
      // Ein Kanal, eine Schatztruhe, ein Untergrundbahnhof.
      kr(q, "#5b5468", 4, 4.7, 1.55); kr(q, P.tinte, 4, 4.7, 1.25); q.fillStyle = P.tuerkis; q.beginPath(); q.arc(4, 4.7, 1.25, 0.35, Math.PI - 0.35); q.fill(); kr(q, P.grau, 3.6, 4.98, 0.3, 0.14); kr(q, P.grau, 3.92, 4.9, 0.12); li(q, P.rosa, 0.04, 3.3, 5.0, 3.0, 4.86);
      rr(q, "#e9dcc4", 8.4, 5.6, 9.6, 2.7, 0.7); rr(q, "#3b3148", 8.7, 5.85, 9.0, 2.2, 0.5); rr(q, P.senf, 9.2, 6.3, 7.6, 1.45, 0.3); rk(q, P.ziegel, 9.2, 7.3, 7.6, 0.22); for (let i = 0; i < 6; i += 1) rr(q, "#d8f3ea", 9.6 + i * 1.2, 6.5, 0.86, 0.6, 0.1); for (let i = 0; i < 5; i += 1) kr(q, P.tinte, 9.95 + i * 1.65, 7.84, 0.2);
      rr(q, P.holz, 14.8, 3.2, 1.3, 0.8, 0.08); q.fillStyle = "#8f5530"; q.beginPath(); q.arc(15.45, 3.3, 0.65, Math.PI, 0); q.fill(); rk(q, P.gold, 14.8, 3.24, 1.3, 0.1); rk(q, P.gold, 15.32, 3.1, 0.26, 0.36); for (let i = 0; i < 6; i += 1) kr(q, P.gold, 14.6 + i * 0.32, 4.06 + (i % 2) * 0.05, 0.12);
      for (const [x, y] of [[1, 8.4], [6.6, 9.4]]) { q.strokeStyle = P.creme; q.lineWidth = 0.18; q.beginPath(); for (let a = 0; a < 14; a += 0.3) q.lineTo(x + 0.05 * a * Math.cos(a), y + 0.05 * a * Math.sin(a)); q.stroke(); }
    }
  }
  const zahlen = "0123456789+";
  function dingeMalen() {
    const b = (n, w, h, px, f, k) => bildchen(n, 1, w, h, px, f, k);
    b("erde0", 20, 11, 48, (q) => erde(q, 0), true); b("erde1", 20, 11, 48, (q) => erde(q, 1), true);
    const G0 = "#ffba1f", G1 = "#d98412";
    b("mast", 1.7, 2, 56, (q, w, h) => gitter(q, w, h, G0, G1, false)); b("arm", 2, 1.35, 56, (q, w, h) => gitter(q, w, h, G0, G1, true));
    b("raupe", 6.4, 1.5, 48, (q) => { rr(q, P.tinte, 0, 0, 6.4, 1.45, 0.7); rr(q, "#5a5066", 0.2, 0.18, 6.0, 1.08, 0.54); for (let i = 0; i < 26; i += 1) rk(q, "#463d52", 0.4 + i * 0.22, 0, 0.08, 0.14); });
    b("rad", 0.95, 0.95, 60, (q) => { kr(q, "#2b2233", 0.475, 0.475, 0.46); kr(q, G0, 0.475, 0.475, 0.34); kr(q, "#2b2233", 0.475, 0.475, 0.12); for (let i = 0; i < 5; i += 1) kr(q, "#2b2233", 0.475 + 0.22 * Math.cos(i * 1.257), 0.475 + 0.22 * Math.sin(i * 1.257), 0.055); });
    b("wagen", 7.6, 4.2, 48, (q) => {
      // Der Oberwagen: Gegengewicht, Motorhaube mit Lüftung, Führerhaus.
      rk(q, P.tinte, 0.6, 3.9, 6.2, 0.3);
      rr(q, "#d93f2b", 0, 1.35, 1.9, 2.6, 0.18); rk(q, "#a82f22", 0, 3.2, 1.9, 0.75); rk(q, P.creme, 0.25, 1.75, 1.4, 0.5);
      q.fillStyle = "#d93f2b"; q.font = "900 0.46px system-ui, sans-serif"; q.textAlign = "center"; q.fillText("60 t", 0.95, 2.17);
      rr(q, G0, 1.7, 1.75, 3.4, 2.25, 0.16); rk(q, G1, 1.7, 3.6, 3.4, 0.4); for (let i = 0; i < 6; i += 1) rk(q, P.tinte, 2.15, 2.1 + i * 0.2, 1.3, 0.09); rk(q, P.creme, 3.75, 2.2, 1.1, 0.8); q.fillStyle = "#d93f2b"; q.font = "900 0.62px system-ui, sans-serif"; q.fillText("A1", 4.3, 2.82);
      rk(q, P.tinte, 2.5, 0.75, 0.24, 1.05); rk(q, P.tinte, 2.42, 0.7, 0.4, 0.14);
      rr(q, G0, 4.9, 0.7, 2.5, 3.3, 0.28); rk(q, G1, 4.9, 3.6, 2.5, 0.4); po(q, "#bdeee6", 5.3, 1.1, 7.0, 1.1, 7.24, 2.65, 5.3, 2.65); po(q, "#8fd6cc", 5.3, 2.0, 7.15, 2.0, 7.24, 2.65, 5.3, 2.65); rk(q, P.tinte, 5.18, 1.0, 0.1, 1.75); rk(q, G0, 6.05, 1.05, 0.1, 1.65);
    });
    b("fahrer", 0.9, 1.3, 60, (q) => { rr(q, P.blau, 0.14, 0.7, 0.62, 0.6, 0.18); kr(q, HAUT[0], 0.45, 0.45, 0.22, 0.24); q.fillStyle = "#ffe14d"; q.beginPath(); q.arc(0.45, 0.4, 0.27, Math.PI, 0); q.fill(); rk(q, "#ffe14d", 0.16, 0.36, 0.66, 0.08); kr(q, P.tinte, 0.53, 0.48, 0.028); kr(q, P.tinte, 0.64, 0.48, 0.028); po(q, "#6b3a22", 0.5, 0.58, 0.72, 0.58, 0.66, 0.64, 0.52, 0.64); });
    b("schild", 0.95, 2.9, 60, (q) => { rr(q, P.tinte, 0, 0, 0.95, 2.9, 0.12); q.save(); q.beginPath(); q.rect(0.3, 0.08, 0.57, 2.74); q.clip(); rk(q, "#ffd43a", 0.3, 0, 0.6, 2.9); for (let i = -1; i < 5; i += 1) po(q, P.tinte, 0.3, 0.55 + i * 0.72, 0.9, 0.1 + i * 0.72, 0.9, 0.46 + i * 0.72, 0.3, 0.91 + i * 0.72); q.restore(); });
    b("katze", 1.9, 1.0, 60, (q) => { rr(q, "#d93f2b", 0.1, 0.24, 1.7, 0.5, 0.1); rk(q, "#a82f22", 0.1, 0.62, 1.7, 0.12); for (const x of [0.4, 1.5]) { kr(q, P.tinte, x, 0.22, 0.21); kr(q, P.grau, x, 0.22, 0.1); } kr(q, P.tinte, 0.95, 0.74, 0.25); kr(q, P.honig, 0.95, 0.74, 0.12); });
    b("kugel", 2.6, 2.6, 92, (q) => {
      kr(q, "#1c1828", 1.3, 1.3, 1.22); kr(q, "#33304a", 1.27, 1.26, 1.15); kr(q, "#474a68", 1.17, 1.12, 0.95); kr(q, "#6a7092", 1.02, 0.92, 0.6); kr(q, "#a4adc8", 0.86, 0.74, 0.27, 0.2); kr(q, "#ffffff", 0.8, 0.68, 0.11, 0.08);
      q.globalAlpha = 0.5; for (const [x, y, r] of [[1.7, 1.5, 0.1], [1.3, 1.9, 0.13], [1.9, 1.05, 0.07], [0.8, 1.65, 0.08], [1.55, 0.75, 0.06]]) { kr(q, "#1c1828", x, y, r, r * 0.7); kr(q, "#8a90b0", x + 0.02, y + r * 0.6, r * 0.8, r * 0.25); } q.globalAlpha = 1;
      q.save(); q.beginPath(); q.arc(1.3, 1.3, 1.15, 0, TAU); q.clip(); q.globalAlpha = 0.92; po(q, P.senf, 0, 1.42, 2.6, 1.42, 2.6, 1.66, 0, 1.66); q.globalAlpha = 0.4; po(q, "#1c1828", 1.7, 1.42, 2.6, 1.42, 2.6, 1.66, 1.6, 1.66); q.restore();
    });
    b("oese", 0.8, 0.8, 70, (q) => { q.strokeStyle = "#1c1828"; q.lineWidth = 0.17; q.beginPath(); q.arc(0.4, 0.4, 0.26, 0, TAU); q.stroke(); q.strokeStyle = "#8a90b0"; q.lineWidth = 0.05; q.beginPath(); q.arc(0.4, 0.4, 0.29, 3.2, 5); q.stroke(); });
    for (let i = 0; i < 3; i += 1) b(`puff${i}`, 2, 2, 72, (q) => {
      const l = []; for (let j = 0; j < 9; j += 1) { const a = j * 0.698 + mz() * 0.4, r = 0.44 + mz() * 0.12; l.push([1 + r * Math.cos(a), 1 + r * Math.sin(a) * 0.92, 0.3 + mz() * 0.12]); }
      for (const [x, y, r] of l) kr(q, "#d9cfc4", x, y, r); kr(q, "#d9cfc4", 1, 1, 0.6); for (const [x, y, r] of l) kr(q, "#ffffff", x - 0.06, y - 0.09, r * 0.86); kr(q, "#ffffff", 0.95, 0.92, 0.56);
    });
    b("stern", 2, 2, 96, (q) => { q.fillStyle = "#fff"; q.beginPath(); for (let i = 0; i < 28; i += 1) { const r = i % 2 ? 0.52 + mz() * 0.1 : 0.82 + mz() * 0.17, a = (i / 28) * TAU; q.lineTo(1 + r * Math.cos(a), 1 + r * Math.sin(a)); } q.closePath(); q.fill(); });
    b("ring", 2, 2, 96, (q) => { q.strokeStyle = "#fff"; q.lineWidth = 0.13; q.beginPath(); q.arc(1, 1, 0.9, 0, TAU); q.stroke(); });
    b("licht", 2, 2, 64, (q) => { const g = q.createRadialGradient(1, 1, 0, 1, 1, 1); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.35, "rgba(255,255,255,0.45)"); g.addColorStop(1, "rgba(255,255,255,0)"); q.fillStyle = g; q.fillRect(0, 0, 2, 2); });
    b("kegel", 2, 2, 64, (q) => { const g = q.createLinearGradient(0, 0, 0, 2); g.addColorStop(0, "rgba(255,255,255,0.85)"); g.addColorStop(1, "rgba(255,255,255,0)"); po(q, g, 0.86, 0, 1.14, 0, 1.96, 2, 0.04, 2); });
    b("sonne", 2, 2, 150, (q) => { kr(q, "#fff", 1, 1, 0.98); });
    b("strahlen", 2, 2, 190, (q) => { for (let i = 0; i < 24; i += 1) { const a = (i / 24) * TAU, d = TAU / 96; const g = q.createRadialGradient(1, 1, 0.1, 1, 1, 1); g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(0.45, "rgba(255,255,255,0.6)"); g.addColorStop(1, "rgba(255,255,255,0)"); po(q, g, 1, 1, 1 + Math.cos(a - d), 1 + Math.sin(a - d), 1 + Math.cos(a + d), 1 + Math.sin(a + d)); } });
    b("wolke0", 7, 2.2, 40, (q) => { rr(q, "#fff", 0.2, 1.2, 6.6, 0.9, 0.45); rr(q, "#fff", 1.2, 0.6, 3.6, 1.0, 0.5); rr(q, "#fff", 2.2, 0.05, 1.9, 1.0, 0.5); rk(q, "#e8e0ea", 0.7, 1.9, 5.6, 0.2); });
    b("wolke1", 5, 1.5, 40, (q) => { rr(q, "#fff", 0.1, 0.7, 4.8, 0.7, 0.35); rr(q, "#fff", 1.6, 0.1, 2.0, 0.9, 0.45); rk(q, "#e8e0ea", 0.5, 1.24, 4, 0.16); });
    // Ziffern für «+6».
    for (const z of zahlen) b(`z${z}`, 0.74, 1.0, 84, (q) => { q.font = "900 1.08px \"Arial Black\", Impact, system-ui, sans-serif"; q.textAlign = "center"; q.textBaseline = "alphabetic"; q.lineJoin = "round"; const br = q.measureText(z).width; q.translate(0.37, 0); q.scale(Math.min(1, 0.62 / br), 1); q.lineWidth = 0.17; q.strokeStyle = P.tinte; q.strokeText(z, 0, 0.9); q.fillStyle = "#fff"; q.fillText(z, 0, 0.9); });
    b("kreuz", 2, 2, 110, (q) => { q.globalAlpha = 0.95; for (const f of [1, -1]) { q.save(); q.translate(1, 1); q.rotate((f * Math.PI) / 4); po(q, "#fff3e2", -1.27, -0.28, 1.2, -0.25, 1.27, 0.23, -1.2, 0.28); q.restore(); } for (const f of [1, -1]) { q.save(); q.translate(1, 1); q.rotate((f * Math.PI) / 4); po(q, "#e3241b", -1.2, -0.2, 1.1, -0.17, 1.2, 0.05, 1.14, 0.17, -1.1, 0.2); for (let i = 0; i < 5; i += 1) po(q, "#e3241b", 0.8 + i * 0.05, -0.15 + i * 0.07, 1.28, -0.13 + i * 0.07, 1.28, -0.1 + i * 0.07, 0.8, -0.1 + i * 0.07); q.restore(); } });
    b("riss", 2.6, 3, 56, (q) => { const z = (x, y, a, n, w) => { let X = x, Y = y; const p = [X, Y]; for (let i = 0; i < n; i += 1) { a += (mz() - 0.5) * 1.5; X += Math.cos(a) * 0.26; Y += Math.sin(a) * 0.26; p.push(X, Y); } li(q, P.tinte, w, ...p); }; for (let i = 0; i < 7; i += 1) z(1.3, 1.5, i * 0.9 + mz(), 5, 0.05); for (let i = 0; i < 3; i += 1) z(1.3, 1.5, i * 2.1 + mz(), 4, 0.09); });
    b("fahne", 1.7, 1.15, 70, (q) => { rk(q, "#fff", 0, 0, 1.7, 1.15); rk(q, P.gold, 0, 0, 1.7, 0.3); rk(q, P.gold, 0, 0.85, 1.7, 0.3); });
    for (let i = 0; i < 4; i += 1) b(`leute${i}`, 0.7, 1.15, 80, (q) => mensch(q, HAUT[i], ["#4a2a1c", "#e8d8c0", P.tinte, "#c9642c"][i], [P.ziegel, P.senf, P.weiss, P.tuerkis][i], i));
    for (let i = 0; i < 4; i += 1) b(`arm${i}`, 0.2, 0.62, 80, (q) => { rr(q, [P.ziegel, P.senf, P.weiss, P.tuerkis][i], 0.03, 0.2, 0.14, 0.42, 0.07); kr(q, HAUT[i], 0.1, 0.12, 0.085); });
    for (let i = 0; i < 3; i += 1) b(`koffer${i}`, 0.6, 0.55, 70, (q) => { li(q, P.tinte, 0.05, 0.2, 0.14, 0.2, 0.05, 0.4, 0.05, 0.4, 0.14); rr(q, [P.holz, P.ziegel, P.blau][i], 0, 0.12, 0.6, 0.42, 0.06); rk(q, P.honig, 0.1, 0.12, 0.06, 0.42); rk(q, P.honig, 0.44, 0.12, 0.06, 0.42); });
    // Was am Strassenrand steht.
    b("baum0", 2.6, 4.4, 46, (q) => { rk(q, P.holz, 1.18, 2.4, 0.24, 2.0); kr(q, P.moos, 1.3, 1.5, 1.25, 1.45); kr(q, "#7fa351", 1.05, 1.2, 0.8, 0.95); kr(q, "#a8c46a", 0.86, 0.95, 0.36, 0.44); });
    b("baum1", 1.7, 5, 46, (q) => { rk(q, P.holz, 0.75, 4, 0.2, 1); q.fillStyle = "#2f6b57"; q.beginPath(); q.moveTo(0.85, 0); q.quadraticCurveTo(1.75, 3.0, 1.35, 4.3); q.lineTo(0.35, 4.3); q.quadraticCurveTo(-0.05, 3, 0.85, 0); q.fill(); q.fillStyle = "#4f8f6e"; q.beginPath(); q.moveTo(0.85, 0.2); q.quadraticCurveTo(0.1, 2.6, 0.45, 4.2); q.lineTo(0.8, 4.2); q.quadraticCurveTo(0.5, 2.4, 0.85, 0.2); q.fill(); });
    b("laterne", 1.3, 4.6, 46, (q) => { rk(q, P.tinte, 0.18, 0.4, 0.12, 4.2); rk(q, P.tinte, 0.1, 4.2, 0.28, 0.4); q.strokeStyle = P.tinte; q.lineWidth = 0.1; q.beginPath(); q.arc(0.62, 0.55, 0.38, Math.PI, 0); q.stroke(); po(q, P.tinte, 0.75, 0.55, 1.25, 0.55, 1.15, 0.72, 0.85, 0.72); kr(q, "#fff2b8", 1.0, 0.82, 0.16); });
    b("auto0", 3.3, 1.5, 56, (q) => auto(q, P.tuerkis, "#1f7a75")); b("auto1", 3.3, 1.5, 56, (q) => auto(q, P.lachs, "#cf5f45")); b("auto2", 3.3, 1.5, 56, (q) => auto(q, P.creme, "#d9c3a0"));
    b("saeule", 1.2, 2.9, 50, (q) => { rk(q, P.creme, 0.12, 0.5, 0.96, 2.4); rk(q, P.ziegel, 0.12, 0.85, 0.5, 0.8); rk(q, P.senf, 0.62, 0.7, 0.46, 0.7); rk(q, P.tuerkis, 0.3, 1.75, 0.7, 0.8); kr(q, P.creme, 0.36, 1.2, 0.14); kr(q, P.tinte, 0.66, 2.1, 0.16); q.fillStyle = P.moos; q.beginPath(); q.arc(0.6, 0.5, 0.56, Math.PI, 0); q.fill(); rk(q, P.moos, 0, 0.42, 1.2, 0.14); rk(q, P.moos, 0.06, 2.7, 1.08, 0.2); });
    b("schranke", 2.2, 1.2, 56, (q) => { rk(q, P.tinte, 0.24, 0.3, 0.1, 0.9); rk(q, P.tinte, 1.86, 0.3, 0.1, 0.9); rk(q, P.weiss, 0, 0.16, 2.2, 0.36); for (let i = 0; i < 5; i += 1) po(q, "#e3241b", i * 0.46, 0.52, 0.22 + i * 0.46, 0.52, 0.42 + i * 0.46, 0.16, 0.2 + i * 0.46, 0.16); kr(q, "#ffb52e", 0.29, 0.1, 0.1); kr(q, "#ffb52e", 1.91, 0.1, 0.1); });
    b("haufen", 6, 1.7, 48, (q) => {
      q.fillStyle = "#cbbfb4"; q.beginPath(); q.moveTo(0, 1.7); for (const [x, y] of [[0.3, 1.2], [0.9, 1.05], [1.3, 0.6], [2.0, 0.55], [2.6, 0.18], [3.3, 0.3], [3.9, 0.12], [4.4, 0.65], [5.1, 0.8], [5.5, 1.25], [6, 1.7]]) q.lineTo(x, y); q.closePath(); q.fill();
      for (let i = 0; i < 46; i += 1) { const x = 0.4 + mz() * 5.2, m = 1 - Math.abs(x - 3.1) / 3.1, y = 1.7 - mz() * 1.35 * m; q.save(); q.translate(x, y); q.rotate(mz() * 3); rk(q, ["#ffffff", "#a89c94", "#e9ded2", "#8f8380", "#ffffff"][i % 5], -0.2, -0.12, 0.24 + mz() * 0.3, 0.16 + mz() * 0.14); q.restore(); }
      for (let i = 0; i < 5; i += 1) li(q, "#6d6066", 0.08, 1 + i * 0.95, 1.4, 1.2 + i * 0.9 + mz() * 0.5, 0.3 + mz() * 0.5);
    });
    b("tank", 4.6, 5.6, 60, (q) => {
      for (const x of [0.55, 1.6, 2.9, 3.95]) rk(q, P.stahl, x - 0.09, 3.4, 0.18, 2.2); li(q, P.stahl, 0.1, 0.55, 5.4, 1.6, 4.0, 2.9, 5.4, 3.95, 4.0);
      kr(q, "#e9f3ea", 2.3, 2.45, 2.2); q.save(); q.beginPath(); q.arc(2.3, 2.45, 2.2, 0, TAU); q.clip(); kr(q, "#c9dcd2", 2.9, 3.0, 2.2); kr(q, "#ffffff", 1.9, 2.0, 1.75); rk(q, "#e3241b", 0, 2.1, 4.6, 0.95); rk(q, "#b51a16", 3.5, 2.1, 1.1, 0.95); q.restore();
      q.fillStyle = P.weiss; q.font = "900 0.86px \"Arial Black\", system-ui, sans-serif"; q.textAlign = "center"; q.fillText("GAS", 2.3, 2.88); rk(q, P.stahl, 1.9, 0.05, 0.8, 0.26); rk(q, "#e3241b", 2.1, 0, 0.4, 0.14);
    });
    b("tafel", 2.6, 1.5, 56, (q) => { rr(q, P.gold, 0, 0, 2.6, 1.3, 0.14); rr(q, "#fff8e4", 0.1, 0.1, 2.4, 1.1, 0.09); q.fillStyle = "#a8621a"; q.font = "900 0.43px system-ui, sans-serif"; q.textAlign = "center"; q.fillText("NOCH", 1.3, 0.55); q.fillText("BEWOHNT", 1.3, 1.02); });
    b("moewe", 1.2, 0.5, 60, (q) => { li(q, "#fff", 0.09, 0.05, 0.12, 0.35, 0.1, 0.6, 0.34, 0.85, 0.1, 1.15, 0.12); });
    b("strich", 2, 0.24, 40, (q) => { const g = q.createLinearGradient(0, 0, 2, 0); g.addColorStop(0, "rgba(255,255,255,0)"); g.addColorStop(0.5, "rgba(255,255,255,1)"); g.addColorStop(1, "rgba(255,255,255,0)"); q.fillStyle = g; q.fillRect(0, 0.06, 2, 0.12); });
  }
  function auto(q, c, d) {
    q.fillStyle = c; q.beginPath(); q.moveTo(0.1, 1.15); q.quadraticCurveTo(0.1, 0.75, 0.7, 0.66); q.quadraticCurveTo(1.0, 0.1, 1.7, 0.1); q.quadraticCurveTo(2.35, 0.1, 2.6, 0.64); q.quadraticCurveTo(3.2, 0.72, 3.22, 1.15); q.closePath(); q.fill();
    po(q, "#bdeee6", 0.98, 0.66, 1.2, 0.3, 1.6, 0.24, 1.6, 0.66); po(q, "#bdeee6", 1.7, 0.66, 1.7, 0.24, 2.1, 0.3, 2.36, 0.66); rk(q, d, 0.1, 1.02, 3.12, 0.14); kr(q, "#fff2b8", 3.1, 0.86, 0.09);
    for (const x of [0.75, 2.55]) { kr(q, P.tinte, x, 1.17, 0.32); kr(q, P.creme, x, 1.17, 0.15); }
  }

  // --- Blatt 2: die Ferne ---------------------------------------------------
  // Fünf Streifen, je 50 m breit; links und rechts passen sie aneinander.
  const FERN_B = 50, FERN_H = 9.4;
  function ferneMalen() {
    const px = (BLATT - 6) / FERN_B;
    const streifen = (n, h, f) => bildchen(n, 2, FERN_B, h, px, f, true);
    streifen("alpen", 8.4, (q, w, h) => {
      const gipfel = [[0, 4.6], [3.5, 2.6], [6, 4.2], [9.5, 0.9], [12, 3.0], [14.5, 1.8], [18, 4.4], [22, 2.2], [24.5, 3.4], [28, 0.5], [31.5, 3.3], [35, 1.7], [38.5, 4.2], [42, 2.4], [45, 3.8], [48, 3.0], [50, 4.6]];
      q.fillStyle = "#b9c9dc"; q.beginPath(); q.moveTo(0, h); for (const [x, y] of gipfel) q.lineTo(x, y); q.lineTo(w, h); q.closePath(); q.fill();
      for (let i = 1; i < gipfel.length - 1; i += 1) { const [x, y] = gipfel[i]; if (y > gipfel[i - 1][1] || y > gipfel[i + 1][1]) continue; const [xr, yr] = gipfel[i + 1], [xl, yl] = gipfel[i - 1]; po(q, "#8fa6c4", x, y, xr, yr, xr + 0.6, h, x - 0.8, h, x + 0.5, y + 2.2, x - 0.2, y + 1.3); po(q, "#ffffff", x, y, x + (xl - x) * 0.45, y + (yl - y) * 0.45, x - 0.7, y + 1.0, x - 0.25, y + 1.7, x + 0.2, y + 0.9, x + 0.6, y + 1.5, x + (xr - x) * 0.4, y + (yr - y) * 0.4); }
      q.fillStyle = "#7fae9c"; q.beginPath(); q.moveTo(0, h); for (let i = 0; i <= 50; i += 1) q.lineTo(i, 6.2 + 0.7 * Math.sin((i / 50) * TAU * 2 + 1) + 0.35 * Math.sin((i / 50) * TAU * 5)); q.lineTo(w, h); q.closePath(); q.fill();
    });
    const haeuser = (q, h, f) => { let x = 0, i = 0; while (x < FERN_B - 0.01) { let w = 2 + mz() * 2.4; if (FERN_B - x - w < 1.8) w = FERN_B - x; f(q, x, w, h, i); x += w; i += 1; } };
    const fenster = (q, c, x, y, w, h, nx, ny, a = 0.5) => { q.globalAlpha = a; for (let i = 0; i < nx; i += 1) for (let j = 0; j < ny; j += 1) rk(q, c, x + (i + 0.28) * (w / nx), y + (j + 0.25) * (h / ny), (w / nx) * 0.44, (h / ny) * 0.5); q.globalAlpha = 1; };
    // Altstadt: Giebel, Kirchtürme.
    streifen("fern0", FERN_H, (q, w, h) => {
      haeuser(q, h, (_, x, b, H, i) => { const y = 5.0 + mz() * 1.8, c = ["#f4cfa4", "#f0b79c", "#f8e3bd", "#e9c7b8", "#d9d6b4"][i % 5]; rk(q, c, x, y, b + 0.02, H - y); if (i % 3 === 1) po(q, "#cf6d55", x, y, x + b * 0.2, y - 1.0, x + b * 0.8, y - 1.0, x + b, y); else po(q, i % 2 ? "#c9604a" : "#b9543f", x - 0.05, y, x + b / 2, y - 1.5, x + b + 0.05, y); fenster(q, "#8c5a5e", x + 0.2, y + 0.25, b - 0.4, 2.6, Math.max(2, Math.round(b / 0.9)), 3); });
      for (const [x, y] of [[11, 0.6], [33, 1.4], [44, 2.3]]) { rk(q, "#f8e8c8", x, y + 3, 1.7, h); rk(q, "#e2c8a4", x + 1.2, y + 3, 0.5, h); po(q, "#3f9c93", x - 0.15, y + 3.05, x + 0.85, y - 0.4, x + 1.85, y + 3.05); kr(q, P.weiss, x + 0.85, y + 3.8, 0.5); li(q, P.tinte, 0.08, x + 0.85, y + 3.8, x + 0.85, y + 3.45); li(q, P.tinte, 0.08, x + 0.85, y + 3.8, x + 1.1, y + 3.9); }
    });
    // Fabriken: Sägedächer, Kamine, ein Gasometer.
    streifen("fern1", FERN_H, (q, w, h) => {
      for (const [x, y, b] of [[3, 1.4, 0.9], [7, 2.6, 0.7], [16, 0.5, 1.0], [27, 1.8, 0.8], [30, 3.0, 0.7], [41, 0.9, 1.0]]) { po(q, "#c9694c", x, h, x + b * 0.16, y, x + b * 0.84, y, x + b, h); rk(q, "#f8e3bd", x + b * 0.14, y + 0.5, b * 0.72, 0.5); rk(q, "#f8e3bd", x + b * 0.12, y + 1.6, b * 0.76, 0.5); }
      rk(q, "#5f9c94", 20, 3.6, 5, h); q.fillStyle = "#79b5aa"; q.beginPath(); q.ellipse(22.5, 3.6, 2.5, 0.8, 0, Math.PI, 0); q.fill(); for (let i = 0; i < 6; i += 1) rk(q, "#3f7f79", 20 + i * 0.96, 3.0, 0.12, h); rk(q, "#3f7f79", 20, 4.8, 5, 0.12); rk(q, "#3f7f79", 20, 6.2, 5, 0.12);
      haeuser(q, h, (_, x, b, H, i) => { const y = 5.8 + mz() * 1.0; rk(q, ["#dd8a5a", "#e9a867", "#c9744f"][i % 3], x, y, b + 0.02, H - y); const n = 3; for (let k = 0; k < n; k += 1) { po(q, "#a4523c", x + (k * b) / n, y, x + (k * b) / n, y - 0.8, x + ((k + 1) * b) / n, y); po(q, "#cdeadf", x + (k * b) / n + 0.05, y - 0.05, x + (k * b) / n + 0.05, y - 0.62, x + (k * b) / n + 0.22, y - 0.5, x + (k * b) / n + 0.22, y - 0.05); } fenster(q, "#6b3a3a", x + 0.1, y + 0.3, b - 0.2, 1.8, 4, 2); });
    });
    // Hochhäuser, am Tag und bei Nacht (dort leuchten Fenster, siehe ferneZeichnen).
    streifen("fern2", FERN_H, (q, w, h) => {
      haeuser(q, h, (_, x, b, H, i) => { const y = 1.0 + mz() * 5.0 * (0.4 + 0.6 * Math.abs(Math.sin(i * 1.7))), c = ["#d9a3a0", "#e9bd9c", "#b98fa8", "#f2d3ac", "#c9a0b4"][i % 5], w1 = b * 0.86; rk(q, c, x + b * 0.06, y, w1, H - y); rk(q, "rgba(70,30,70,0.22)", x + b * 0.06 + w1 * 0.76, y, w1 * 0.24, H - y); const ny = Math.floor((H - y) / 0.62); for (let j = 0; j < ny; j += 1) { q.globalAlpha = 0.5; rk(q, "#6a4468", x + b * 0.06 + 0.16, y + 0.24 + j * 0.62, w1 * 0.76 - 0.3, 0.26); q.globalAlpha = 1; } if (i % 3 === 0) rk(q, "#6a4468", x + b / 2, y - 1.0, 0.09, 1.0); });
      rk(q, "#b98fa8", 0, h - 1.2, w, 1.2);
    });
  }

  function blaetterMalen() {
    for (let s = 0; s < 3; s += 1) {
      const c = document.createElement("canvas"); c.width = BLATT; c.height = BLATT;
      blaetter[s] = { c, q: c.getContext("2d"), x: 0, y: 0, z: 0 };
      bildchen(`weiss${s}`, s, 8, 8, 1, (q) => rk(q, "#ffffff", 0, 0, 8, 8));
      const r = R[`weiss${s}`]; r.u0 = r.u1 = (r.u0 + r.u1) / 2; r.v0 = r.v1 = (r.v0 + r.v1) / 2;
    }
    const b = (n, f) => bildchen(n, 0, FW, FH, 60, f, true);
    b("riegel0", (q) => riegel(q, P.moos, 0)); b("riegel1", (q) => riegel(q, P.ziegel, 0)); b("riegel2", (q) => riegel(q, P.tuerkis, 0, "#fbdcb4")); b("riegelT", (q) => riegel(q, P.moos, 1)); b("riegelL", (q) => riegel(q, P.ziegel, 2));
    b("backstein0", (q) => backstein(q, 0, 0)); b("backstein1", (q) => backstein(q, 1, 0)); b("backsteinT", (q) => backstein(q, 0, 1)); b("backsteinL", (q) => backstein(q, 0, 2)); b("backsteinU", (q) => backstein(q, 1, 1)); b("backsteinM", (q) => backstein(q, 1, 2));
    b("fabrik0", (q) => fabrik(q, 0)); b("fabrik1", (q) => fabrik(q, 0)); b("fabrikT", (q) => fabrik(q, 1));
    b("glas0", (q) => glasFeld(q, 0, 0)); b("glas1", (q) => glasFeld(q, 1, 0)); b("glasT", (q) => glasFeld(q, 0, 1));
    b("platte0", (q) => platte(q, P.senf, 0)); b("platte1", (q) => platte(q, P.tuerkis, 1)); b("platte2", (q) => platte(q, P.lachs, 2)); b("platte3", (q) => platte(q, P.olive, 3)); b("platteT", (q) => platte(q, P.senf, 0, 1));
    b("denkmal0", (q) => denkmalFeld(q, 0, 0)); b("denkmal1", (q) => denkmalFeld(q, 1, 0)); b("denkmalT", (q) => denkmalFeld(q, 0, 1)); b("kamin0", (q) => kaminTeil(q, 0)); b("kamin1", (q) => kaminTeil(q, 1));
    for (let i = 0; i < 12; i += 1) b(`zimmer${i}`, (q) => zimmer(q, i));
    b("werk", (q) => { rk(q, "#c9b49a", 0, 0, FW, FH); q.globalAlpha = 0.4; for (let i = 0; i < 24; i += 1) rk(q, "#a48b70", Math.floor(mz() * 8) * 0.32, Math.floor(mz() * 22) * 0.125, 0.3, 0.1); q.globalAlpha = 0.45; rk(q, P.tinte, 0, 0, FW, 0.4); q.globalAlpha = 1; rk(q, P.senf, 0, 0.42, FW, 0.12); rk(q, P.stahl, 0, 2.74, FW, 0.26); });
    b("buero", (q) => { rk(q, "#d8ece4", 0, 0, FW, FH); q.globalAlpha = 0.5; for (let i = 0; i < 4; i += 1) rk(q, P.weiss, 0.12 + i * 0.64, 0.2, 0.5, 0.1); rk(q, P.tinte, 0, 0, FW, 0.12); q.globalAlpha = 1; rk(q, "#c9684c", 0, 2.76, FW, 0.24); });
    for (const [n, m] of Object.entries(MOEBEL)) bildchen(n, 0, m[0], m[1], 62, m[2]);
    for (const [n, w, h] of [["riegel", 7.8, 2.6], ["backstein", 7.8, 2.2], ["fabrik", 7.8, 1.8], ["glas", 7.8, 1.6], ["platte", 7.8, 1.7], ["denkmal", 6.4, 3.7]]) bildchen(`dach-${n}`, 0, w, h, 54, (q) => dachMalen(q, n, w, h));
    for (let i = 0; i < 3; i += 1) bildchen(`lampe${i}`, 0, 0.8, 0.95, 62, (q) => { rk(q, P.tinte, 0.38, 0, 0.04, 0.6); if (i === 0) po(q, P.ziegel, 0.3, 0.5, 0.5, 0.5, 0.78, 0.84, 0.02, 0.84); else if (i === 1) { kr(q, P.weiss, 0.4, 0.68, 0.26); rk(q, P.senf, 0.3, 0.4, 0.2, 0.06); } else { q.fillStyle = P.tuerkis; q.beginPath(); q.arc(0.4, 0.84, 0.36, Math.PI, 0); q.fill(); } kr(q, "#fff2b8", 0.4, 0.86, 0.12, 0.07); });
    dingeMalen();
    ferneMalen();
    // Ein Hauch Druckerfarbe: feines Korn über alles, wie auf Plakatpapier.
    const k = document.createElement("canvas"); k.width = 256; k.height = 256;
    const kq = k.getContext("2d"), d = kq.createImageData(256, 256);
    for (let i = 0; i < d.data.length; i += 4) { const v = mz(), h = v > 0.5 ? 255 : 30; d.data[i] = h; d.data[i + 1] = h; d.data[i + 2] = h; d.data[i + 3] = Math.abs(v - 0.5) > 0.3 ? 16 : 5; }
    kq.putImageData(d, 0, 0);
    for (const B of blaetter) { B.q.globalCompositeOperation = "source-atop"; B.q.fillStyle = B.q.createPattern(k, "repeat"); B.q.fillRect(16, 0, BLATT, BLATT); B.q.fillRect(0, 16, 16, BLATT); B.q.globalCompositeOperation = "source-over"; }
  }

  // ---------------------------------------------------------------------------
  // Rechtecke zeichnen: WebGL, oder dasselbe mit Canvas 2D
  // ---------------------------------------------------------------------------
  const bild = { ok: false, prog: null, tex: [], vbo: null, ibo: null, u: {}, aufrufe: 0, rechtecke: 0 };
  const VIEL = 5200, WORT = 24;
  const roh = new ArrayBuffer(VIEL * 4 * WORT), rf = new Float32Array(roh), ri = new Uint32Array(roh);
  let nQ = 0, blattJetzt = 0;
  // Der Pinsel: Farbe (schon mit der Deckung verrechnet) und zwei Zahlen: wie
  // sehr es von selbst leuchtet (die Tageszeit geht es nichts an), und ob es
  // Licht ist, das sich dazuzählt.
  let pF = 0xffffffff, pX = 0, flachF = "#ffffff", flachA = 1, flachDazu = false;
  const HEX = new Map();
  const zerlegt = (c) => { let v = HEX.get(c); if (v === undefined) { v = parseInt(c.slice(1), 16); HEX.set(c, v); } return v; };
  function pinsel(c, a = 1, leuchtet = 0, dazu = 0) {
    const v = typeof c === "number" ? c : zerlegt(c), k = a < 0 ? 0 : a > 1 ? 1 : a;
    pF = ((k * 255) << 24) | (((v & 255) * k) << 16) | ((((v >> 8) & 255) * k) << 8) | (((v >> 16) & 255) * k);
    pX = ((dazu * 255) << 8) | ((leuchtet < 0 ? 0 : leuchtet > 1 ? 1 : leuchtet) * 255);
    if (!bild.ok) { flachF = `#${v.toString(16).padStart(6, "0")}`; flachA = k; flachDazu = dazu > 0.5; }
  }
  const mischF = (a, b, t) => { const x = zerlegt(a), y = zerlegt(b), m = (s) => Math.round(((x >> s) & 255) + (((y >> s) & 255) - ((x >> s) & 255)) * t); return (m(16) << 16) | (m(8) << 8) | m(0); };
  const VS = "attribute vec2 a_ort; attribute vec2 a_uv; attribute vec4 a_farbe; attribute vec4 a_mehr; uniform vec4 u_kam; varying vec2 v_uv; varying vec4 v_farbe; varying vec2 v_mehr; void main() { v_uv = a_uv; v_farbe = a_farbe; v_mehr = a_mehr.xy; gl_Position = vec4(a_ort * u_kam.xy + u_kam.zw, 0.0, 1.0); }";
  const FS = "precision mediump float; uniform sampler2D u_bild; uniform vec3 u_mal; uniform vec3 u_dazu; varying mediump vec4 v_farbe; varying mediump vec2 v_mehr; varying highp vec2 v_uv; void main() { vec4 t = texture2D(u_bild, v_uv) * v_farbe; vec3 c = mix(t.rgb * u_mal + u_dazu * t.a, t.rgb, v_mehr.x); gl_FragColor = vec4(c, t.a * (1.0 - v_mehr.y)); }";
  function grafikBauen() {
    const s = (art, q) => { const o = gl.createShader(art); gl.shaderSource(o, q); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const p = gl.createProgram();
    gl.attachShader(p, s(gl.VERTEX_SHADER, VS)); gl.attachShader(p, s(gl.FRAGMENT_SHADER, FS));
    ["a_ort", "a_uv", "a_farbe", "a_mehr"].forEach((n, i) => gl.bindAttribLocation(p, i, n));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p));
    gl.useProgram(p);
    for (const n of ["u_kam", "u_bild", "u_mal", "u_dazu"]) bild.u[n] = gl.getUniformLocation(p, n);
    gl.uniform1i(bild.u.u_bild, 0);
    bild.prog = p;
    bild.vbo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bild.vbo); gl.bufferData(gl.ARRAY_BUFFER, roh.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0); gl.enableVertexAttribArray(1); gl.enableVertexAttribArray(2); gl.enableVertexAttribArray(3);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, WORT, 0); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, WORT, 8); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, WORT, 16); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, WORT, 20);
    const ix = new Uint16Array(VIEL * 6);
    for (let i = 0; i < VIEL; i += 1) { ix[i * 6] = i * 4; ix[i * 6 + 1] = i * 4 + 1; ix[i * 6 + 2] = i * 4 + 2; ix[i * 6 + 3] = i * 4; ix[i * 6 + 4] = i * 4 + 2; ix[i * 6 + 5] = i * 4 + 3; }
    bild.ibo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bild.ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    bild.tex = blaetter.map((B) => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, B.c);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    });
    gl.bindTexture(gl.TEXTURE_2D, bild.tex[0]); blattJetzt = 0;
    bild.ok = true;
  }
  function grafikStarten() {
    canvas = document.createElement("canvas"); canvas.className = "abb-canvas"; canvas.setAttribute("aria-hidden", "true");
    hud = document.createElement("canvas"); hud.className = "abb-hud"; hud.setAttribute("aria-hidden", "true");
    hudG = hud.getContext("2d");
    blaetterMalen();
    const o = { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" };
    try {
      gl = /[?&]ohnegl\b/.test(window.location.search) ? null : canvas.getContext("webgl2", o) || canvas.getContext("webgl", o);
      if (gl) grafikBauen();
    } catch (fehler) { console.warn(fehler); bild.ok = false; }
    canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); bild.ok = false; });
    canvas.addEventListener("webglcontextrestored", () => { try { grafikBauen(); } catch (fehler) { console.warn(fehler); } });
  }
  // Schluss mit dem Stapel: alles auf einmal zur Grafikkarte.
  function ausgeben() {
    if (!nQ) return;
    if (bild.ok) { gl.bufferSubData(gl.ARRAY_BUFFER, 0, nQ === VIEL ? rf : rf.subarray(0, nQ * WORT)); gl.drawElements(gl.TRIANGLES, nQ * 6, gl.UNSIGNED_SHORT, 0); bild.aufrufe += 1; bild.rechtecke += nQ; }
    nQ = 0;
  }
  function blatt(s) { if (s === blattJetzt) return; ausgeben(); blattJetzt = s; if (bild.ok) gl.bindTexture(gl.TEXTURE_2D, bild.tex[s]); }
  // Vier Ecken (links unten, rechts unten, rechts oben, links oben) mit ihrer
  // Stelle auf dem Blatt.
  // Solange dreher.an steht, dreht sich alles um einen Punkt (der Kran kippt,
  // ein Stockwerk fällt schräg).
  const dreher = { an: false, x: 0, y: 0, c: 1, s: 0 };
  function drehen(x, y, w) { dreher.an = w !== 0; dreher.x = x; dreher.y = y; dreher.c = Math.cos(w); dreher.s = Math.sin(w); }
  function vier(s, x0, y0, a0, b0, x1, y1, a1, b1, x2, y2, a2, b2, x3, y3, a3, b3) {
    if (s !== blattJetzt) blatt(s);
    if (dreher.an) {
      const { x, y, c, s: d } = dreher;
      let u = x0 - x, v = y0 - y; x0 = x + u * c - v * d; y0 = y + u * d + v * c; u = x1 - x; v = y1 - y; x1 = x + u * c - v * d; y1 = y + u * d + v * c;
      u = x2 - x; v = y2 - y; x2 = x + u * c - v * d; y2 = y + u * d + v * c; u = x3 - x; v = y3 - y; x3 = x + u * c - v * d; y3 = y + u * d + v * c;
    }
    if (!bild.ok) { flachVier(s, x0, y0, a0, b0, x1, y1, a1, b1, x2, y2, a2, b2, x3, y3, a3, b3); return; }
    if (nQ >= VIEL) ausgeben();
    let i = nQ * WORT; nQ += 1;
    rf[i] = x0; rf[i + 1] = y0; rf[i + 2] = a0; rf[i + 3] = b0; ri[i + 4] = pF; ri[i + 5] = pX; i += 6;
    rf[i] = x1; rf[i + 1] = y1; rf[i + 2] = a1; rf[i + 3] = b1; ri[i + 4] = pF; ri[i + 5] = pX; i += 6;
    rf[i] = x2; rf[i + 1] = y2; rf[i + 2] = a2; rf[i + 3] = b2; ri[i + 4] = pF; ri[i + 5] = pX; i += 6;
    rf[i] = x3; rf[i + 1] = y3; rf[i + 2] = a3; rf[i + 3] = b3; ri[i + 4] = pF; ri[i + 5] = pX;
  }
  // Ein Bildchen in vier Ecken.
  const eck = (r, x0, y0, x1, y1, x2, y2, x3, y3) => vier(r.s, x0, y0, r.u0, r.v1, x1, y1, r.u1, r.v1, x2, y2, r.u1, r.v0, x3, y3, r.u0, r.v0);
  // Aufrecht: links unten bei x, y.
  const steh = (r, x, y, w = r.w, h = r.h) => eck(r, x, y, x + w, y, x + w, y + h, x, y + h);
  // Gedreht um einen Punkt darin (ax, ay: 0 links/unten … 1 rechts/oben).
  function dreh(r, x, y, w, h, rot = 0, ax = 0.5, ay = 0.5) {
    const c = Math.cos(rot), s = Math.sin(rot), l = -ax * w, u = -ay * h, re = l + w, o = u + h;
    eck(r, x + l * c - u * s, y + l * s + u * c, x + re * c - u * s, y + re * s + u * c, x + re * c - o * s, y + re * s + o * c, x + l * c - o * s, y + l * s + o * c);
  }
  // Einfarbig, auf dem Blatt, das gerade liegt.
  function flaeche(x0, y0, x1, y1, x2, y2, x3, y3) { const r = R[`weiss${blattJetzt}`]; vier(blattJetzt, x0, y0, r.u0, r.v0, x1, y1, r.u0, r.v0, x2, y2, r.u0, r.v0, x3, y3, r.u0, r.v0); }
  const kasten = (x, y, w, h) => flaeche(x, y, x + w, y, x + w, y + h, x, y + h);
  function strich(x0, y0, x1, y1, b) { const dx = x1 - x0, dy = y1 - y0, l = Math.sqrt(dx * dx + dy * dy) || 1, nx = (-dy / l) * b * 0.5, ny = (dx / l) * b * 0.5; flaeche(x0 - nx, y0 - ny, x1 - nx, y1 - ny, x1 + nx, y1 + ny, x0 + nx, y0 + ny); }
  // Oben und unten verschieden (der Himmel, der Dunst).
  function verlauf(x, y, w, h, cu, au, co, ao, leuchtet = 1) {
    if (!bild.ok) { flachVerlauf(x, y, w, h, cu, au, co, ao); return; }
    pinsel(cu, au, leuchtet); const f0 = pF; pinsel(co, ao, leuchtet); const f1 = pF;
    kasten(x, y, w, h);
    const i = (nQ - 1) * WORT;
    ri[i + 4] = f0; ri[i + 10] = f0; ri[i + 16] = f1; ri[i + 22] = f1;
  }

  // --- Dasselbe ohne WebGL ---
  let fg = null;
  const fk = { a: 1, bx: 0, by: 0 };
  function flachVerlauf(x, y, w, h, cu, au, co, ao) {
    const X = fk.bx + x * fk.a, Y0 = fk.by - y * fk.a, Y1 = fk.by - (y + h) * fk.a, g = fg.createLinearGradient(0, Y0, 0, Y1);
    const f = (c, a) => { const v = typeof c === "number" ? c : zerlegt(c); return `rgba(${(v >> 16) & 255},${(v >> 8) & 255},${v & 255},${a})`; };
    g.addColorStop(0, f(cu, au)); g.addColorStop(1, f(co, ao)); fg.setTransform(1, 0, 0, 1, 0, 0); fg.globalAlpha = 1; fg.globalCompositeOperation = "source-over"; fg.fillStyle = g; fg.fillRect(X, Y1, w * fk.a, Y0 - Y1);
  }
  const GETOENT = new Map();
  function flachVier(s, x0, y0, a0, b0, x1, y1, a1, b1, x2, y2, a2, b2, x3, y3, a3, b3) {
    const f = fk.a, X0 = fk.bx + x0 * f, Y0 = fk.by - y0 * f, X1 = fk.bx + x1 * f, Y1 = fk.by - y1 * f, X2 = fk.bx + x2 * f, Y2 = fk.by - y2 * f, X3 = fk.bx + x3 * f, Y3 = fk.by - y3 * f;
    fg.globalAlpha = flachA; fg.globalCompositeOperation = flachDazu ? "lighter" : "source-over";
    if (a0 === a2 && b0 === b2) { fg.setTransform(1, 0, 0, 1, 0, 0); fg.fillStyle = flachF; fg.beginPath(); fg.moveTo(X0, Y0); fg.lineTo(X1, Y1); fg.lineTo(X2, Y2); fg.lineTo(X3, Y3); fg.closePath(); fg.fill(); return; }
    const ul = Math.min(a0, a3), ur = Math.max(a1, a2), vo = Math.min(b2, b3), vu = Math.max(b0, b1), sw = (ur - ul) * BLATT, sh = (vu - vo) * BLATT;
    if (sw < 0.5 || sh < 0.5) return;
    let q = blaetter[s].c, sx = ul * BLATT, sy = vo * BLATT;
    // Gefärbte Bildchen (Staub, Sterne) einmal je Farbe umfärben.
    if (flachF !== "#ffffff" && sw < 420 && sh < 420 && s === 1) {
      const k = `${Math.round(sx)}|${Math.round(sy)}|${flachF.slice(0, 2)}${flachF[3]}${flachF[5]}`;
      let c = GETOENT.get(k);
      if (!c && GETOENT.size < 90) { c = document.createElement("canvas"); c.width = Math.ceil(sw); c.height = Math.ceil(sh); const g = c.getContext("2d"); g.drawImage(q, sx, sy, sw, sh, 0, 0, sw, sh); g.globalCompositeOperation = "source-atop"; g.globalAlpha = 0.8; g.fillStyle = flachF; g.fillRect(0, 0, sw, sh); GETOENT.set(k, c); }
      if (c) { q = c; sx = 0; sy = 0; }
    }
    fg.setTransform((X2 - X3) / sw, (Y2 - Y3) / sw, (X0 - X3) / sh, (Y0 - Y3) / sh, X3, Y3);
    fg.drawImage(q, sx, sy, Math.min(sw, q.width - sx), Math.min(sh, q.height - sy), 0, 0, sw, sh);
  }

  // ---------------------------------------------------------------------------
  // Der Blick
  // ---------------------------------------------------------------------------
  const view = { dpr: 1, cssW: 0, cssH: 0, s: 20, breit: 19, hoch: 41, boden: 12, links: 4.2, quer: false };
  const cam = { l: 0, u: 0, s: 20, zx: 0, zy: 0 };
  const weltX = (px) => cam.l + px / cam.s;
  const weltY = (py) => cam.u + (view.cssH - py) / cam.s;
  function kamera(s, l, u) {
    ausgeben();
    if (bild.ok) { const a = (2 * s) / view.cssW, b = (2 * s) / view.cssH; gl.uniform4f(bild.u.u_kam, a, b, -l * a - 1, -u * b - 1); } else { fk.a = s * view.dpr; fk.bx = -l * fk.a; fk.by = canvas.height + u * fk.a; }
  }
  function toenen(m, d) { ausgeben(); if (bild.ok) { gl.uniform3f(bild.u.u_mal, m[0], m[1], m[2]); gl.uniform3f(bild.u.u_dazu, d[0], d[1], d[2]); } }

  // Die vier Quartiere und ihr Licht: ein heller Sommertag, die Fabrik im
  // späten Nachmittag, die Hochhäuser im Abendrot, die Nacht.
  const STIMMUNG = [
    { oben: "#3fb0b4", mitte: "#a5dccb", unten: "#fdeec9", sonne: "#fffbe6", strahl: 0.16, sx: 0.72, sy: 0.66, sr: 2.5, mal: [1, 1, 1], dazu: [0, 0, 0], dunst: "#fbe9c4", staub: "#ffffff", nacht: 0, strasse: "#d9c8b8", kante: "#f6e9d6" },
    { oben: "#e08a3c", mitte: "#f6bf5e", unten: "#fdeab2", sonne: "#fff3c4", strahl: 0.28, sx: 0.66, sy: 0.52, sr: 3.1, mal: [1.03, 0.95, 0.84], dazu: [0.02, 0.0, 0.0], dunst: "#fbd48a", staub: "#fff0d8", nacht: 0.05, strasse: "#d8b898", kante: "#f4dcb8" },
    { oben: "#5b2a66", mitte: "#e2525a", unten: "#ffb45e", sonne: "#ffe08a", strahl: 0.32, sx: 0.6, sy: 0.3, sr: 4.2, mal: [1.0, 0.78, 0.8], dazu: [0.05, 0.0, 0.035], dunst: "#ff9a5c", staub: "#ffd9c0", nacht: 0.3, strasse: "#b98a92", kante: "#eab49c" },
    { oben: "#0b1030", mitte: "#1a2659", unten: "#3f5296", sonne: "#eef2ff", strahl: 0.06, sx: 0.74, sy: 0.74, sr: 1.7, mal: [0.42, 0.46, 0.74], dazu: [0.015, 0.02, 0.07], dunst: "#31427e", staub: "#cfd6f4", nacht: 1, strasse: "#7d7fa6", kante: "#b4bbe0" },
  ];
  const licht = { nacht: 0, mal: [1, 1, 1], dazu: [0, 0, 0], oben: 0, mitte: 0, unten: 0, sonne: 0, dunst: 0, strasse: 0, kante: 0, strahl: 0, sx: 0, sy: 0, sr: 1, q: 0, t: 0 };
  function lichtMischen(f) {
    const q = kern.quartier(f), grenze = kern.QUARTIER[q], t0 = q < 3 ? clamp((f - grenze + 22) / 22, 0, 1) : 0, t = t0 * t0 * (3 - 2 * t0);
    const A = STIMMUNG[q], B = STIMMUNG[Math.min(3, q + 1)];
    for (const k of ["oben", "mitte", "unten", "sonne", "dunst", "strasse", "kante"]) licht[k] = mischF(A[k], B[k], t);
    for (const k of ["nacht", "strahl", "sx", "sy", "sr"]) licht[k] = misch(A[k], B[k], t);
    for (let i = 0; i < 3; i += 1) { licht.mal[i] = misch(A.mal[i], B.mal[i], t); licht.dazu[i] = misch(A.dazu[i], B.dazu[i], t); }
    licht.q = q; licht.t = t;
  }
  // Wie hell die Scheinwerfer des Krans eine Stelle machen (nur nachts).
  const schein = (x) => licht.nacht * 0.62 * clamp(1.25 - Math.abs(x - state.o.f - 8) / 11, 0.12, 1);

  // ---------------------------------------------------------------------------
  // Die Bauten, wie man sie sieht
  // ---------------------------------------------------------------------------
  // Jedes Feld hat eine Fassade aus sechzehn Scherben (Maske m) und dahinter
  // ein Zimmer. Vier Muster, wie die Scherben brechen; am Rand gerade, damit
  // die Felder aneinanderpassen.
  const VOLL = 65535;
  const BRUCH = [0, 1, 2, 3].map(() => { const l = []; for (let r = 0; r < 5; r += 1) for (let c = 0; c < 5; c += 1) l.push(c / 4 + (c % 4 ? streu(0.075) : 0), r / 4 + (r % 4 ? streu(0.075) : 0)); return l; });
  const FASSADE = {
    riegel: [["riegel0", "riegel1", "riegel2"], ["riegelT", "riegelL"]], backstein: [["backstein0", "backstein1"], ["backsteinT", "backsteinL", "backsteinU", "backsteinM"]], fabrik: [["fabrik0", "fabrik1"], ["fabrikT", "fabrik0"]],
    glas: [["glas0", "glas1"], ["glasT", "glas1"]], platte: [["platte0", "platte1", "platte2", "platte3"], ["platteT"]], denkmal: [["denkmal0", "denkmal1"], ["denkmalT", "denkmal0"]], kamin: [["kamin0", "kamin1"], ["kamin0"]], tank: [["glas0"], ["glas0"]],
  };
  const STAUB = { riegel: "#f6dcae", backstein: "#f3bf9f", fabrik: "#eeb08c", glas: "#dcf6ee", platte: "#efe6d2", kamin: "#efb49a", tank: "#e6e6ea", denkmal: "#fde6d8" };
  const HAUFEN = { riegel: "#e2b98a", backstein: "#d9775c", fabrik: "#c4624a", glas: "#a8dcd4", platte: "#dccfb8", kamin: "#cf6a50", tank: "#b8c0c4", denkmal: "#f2cdb8" };
  function bauNeu(H) {
    let s = (H.saat % 2147483646) + 1;
    const z = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const [oben, unten] = FASSADE[H.art], werk = H.art === "fabrik", buero = H.art === "glas" || (H.art === "platte" && z() < 0.3);
    const eine = H.art === "riegel" || H.art === "backstein" ? Math.floor(z() * oben.length) : -1, tuer = Math.floor(z() * H.nf);
    const B = { H, k: H.n, fb: H.w / H.nf, h: H.h, feld: [], fall: [], kipp: null, wk: 0, dach: H.art !== "kamin" && H.art !== "tank", haufen: 0, auf: 0, kreuz: H.frei && H.art !== "denkmal" ? 1 : 0, rahmen: H.art === "denkmal" || !H.frei ? 1 : 0, rahmenT: 0, hell: z(), z: z(), rauch: 0, schrei: 0, gluht: 0 };
    for (let j = 0; j < H.n; j += 1) {
      const l = [];
      for (let i = 0; i < H.nf; i += 1) {
        const wahl = j ? oben[H.art === "platte" ? (j + i * (B.z < 0.5 ? 1 : 2)) % 4 : H.art === "kamin" ? (j === H.n - 1 || j === H.n - 3 ? 1 : 0) : eine >= 0 && z() < 0.8 ? eine : Math.floor(z() * oben.length)] : i === tuer ? unten[0] : unten[Math.min(unten.length - 1, 1)];
        const T = { m: VOLL, r: R[wahl], zi: R[werk ? "werk" : buero ? "buero" : `zimmer${Math.floor(z() * 12)}`], b: Math.floor(z() * 4), moe: [], la: Math.floor(z() * 3), phi: 0, vp: 0, an: z() < 0.7, da: true };
        const l0 = werk ? WERK : buero ? BUERO : WOHNEN;
        let x = 0.12;
        for (let n = 0; n < 2; n += 1) { const nm = l0[Math.floor(z() * l0.length)], r = R[nm]; if (x + r.w > B.fb - 0.1) continue; T.moe.push({ r, nm, x: x + r.w / 2 + z() * Math.max(0, (B.fb - 0.2 - x - r.w) * 0.6) }); x += r.w + 0.12; }
        l.push(T);
      }
      B.feld.push(l);
    }
    return B;
  }
  function bauVon(H) { let B = state.bauten.get(H.id); if (!B) { B = bauNeu(H); state.bauten.set(H.id, B); } return B; }

  // --- Teilchen: Scherben und Bildchen, wiederverwendet ---------------------
  const TEILE = Array.from({ length: 420 }, () => ({ da: false, sch: -1, r: null, b: 0, x: 0, y: 0, vx: 0, vy: 0, w: 0, vw: 0, bx: 1, by: 1, l: 0, max: 1, f: 0xffffff, a: 1, fall: 30, luft: 0.2, prallt: 0, art: 0, hell: 0, dazu: 0, wuchs: 0, vorn: true }));
  let teilNr = 0;
  function teil(r, x, y, vx, vy, gross, leben, o = null) {
    let T = null;
    for (let i = 0; i < 24; i += 1) { teilNr = (teilNr + 1) % TEILE.length; if (!TEILE[teilNr].da) { T = TEILE[teilNr]; break; } }
    if (!T) return null;
    T.da = true; T.sch = -1; T.r = r; T.x = x; T.y = y; T.vx = vx; T.vy = vy; T.w = o?.w ?? 0; T.vw = o?.vw ?? 0; T.bx = gross * (o?.bx ?? 1); T.by = gross * (o?.by ?? 1); T.l = leben; T.max = leben;
    T.f = o?.f ? zerlegt(o.f) : 0xffffff; T.a = o?.a ?? 1; T.fall = o?.fall ?? 30; T.luft = o?.luft ?? 0.2; T.prallt = o?.prallt ?? 0; T.art = o?.art ?? 0; T.hell = o?.hell ?? 0; T.dazu = o?.dazu ?? 0; T.wuchs = o?.wuchs ?? 0;
    return T;
  }
  const PUFFS = Array.from({ length: 120 }, () => ({ da: false, x: 0, y: 0, vx: 0, vy: 0, g: 1, w: 0, vw: 0, l: 0, max: 1, f: 0, n: 0, vorn: false, a: 1, steigt: 0 }));
  let puffNr = 0;
  function puff(x, y, vx, vy, g, leben, f, vorn = false, steigt = 0, a = 1) {
    puffNr = (puffNr + 1) % PUFFS.length;
    const T = PUFFS[puffNr];
    T.da = true; T.x = x; T.y = y; T.vx = vx; T.vy = vy; T.g = g; T.w = Math.random() * TAU; T.vw = streu(0.7); T.l = leben; T.max = leben; T.f = typeof f === "number" ? f : zerlegt(f); T.n = puffNr % 3; T.vorn = vorn; T.steigt = steigt; T.a = a;
  }
  const wenige = (n) => (ruhig() ? Math.ceil(n / 2) : n);
  // Staub, der in beide Richtungen die Strasse entlangrollt.
  function wolke(x, y, breit, n, f, wucht = 1) {
    for (let i = 0; i < wenige(n); i += 1) { const u = Math.random() * 2 - 1; puff(x + u * breit * 0.5, y + Math.random() * 0.8, u * (3 + 7 * Math.random()) * wucht, 1 + Math.random() * 3 * wucht, (0.8 + Math.random() * 1.1) * Math.sqrt(wucht), 0.9 + Math.random() * 0.9, f, Math.random() < 0.22 && y < 1.5, 0.5); }
  }
  function teileTakt(dt) {
    for (const T of TEILE) {
      if (!T.da) continue;
      T.l -= dt;
      if (T.l <= 0) { T.da = false; continue; }
      T.vy -= T.fall * dt; const k = 1 - Math.min(0.9, T.luft * dt);
      T.vx *= k; T.vy *= k; T.x += T.vx * dt; T.y += T.vy * dt; T.w += T.vw * dt;
      if (T.wuchs) { T.bx += T.wuchs * dt; T.by += T.wuchs * dt; }
      if (T.prallt && T.y < T.by * 0.4 - 0.6 && T.vy < 0) {
        if (T.art === 1) { moebelBricht(T); T.da = false; continue; }
        T.y = T.by * 0.4 - 0.6; T.vy *= -T.prallt; T.vx *= 0.6; T.vw *= 0.5; if (T.vy < 1.5) { T.vy = 0; T.vw = 0; T.vx *= 0.8; }
      }
    }
    for (const T of PUFFS) {
      if (!T.da) continue;
      T.l -= dt;
      if (T.l <= 0) { T.da = false; continue; }
      const k = Math.exp(-dt * 2.6); T.vx *= k; T.vy = T.vy * k + T.steigt * dt; T.x += (T.vx + state.wind * 3) * dt; T.y = Math.max(-0.5 + T.g * 0.25, T.y + T.vy * dt); T.w += T.vw * dt;
    }
  }
  function moebelBricht(T) {
    const holz = ["#a4623a", "#e2a56b", "#f7ead0"];
    for (let i = 0; i < 5; i += 1) { blatt(1); teil(R.weiss1, T.x + streu(0.5), 0.1, streu(6), 4 + Math.random() * 7, 0.34, 0.8 + Math.random() * 0.4, { f: holz[i % 3], bx: 1 + Math.random(), by: 0.4, vw: streu(14), prallt: 0.3 }); }
    puff(T.x, 0.2, streu(2), 1.5, 0.7, 0.6, "#f6e3c4", true);
    if (T.r === R.klavier) ton("abbruchbirne.klavier", { laut: 0.9 }, 300);
    else if (Math.random() < 0.5) ton("abbruchbirne.holz", { laut: 0.3, hoehe: 1.5 + Math.random() * 0.4 }, 120);
  }
  // Scherben eines Feldes lösen: Aus der Fassade wird Flug.
  function loesen(B, T, i, j, bits, X, Y, w, vx, vy, wild, teilweise = 1) {
    const los = T.m & bits;
    if (!los) return 0;
    T.m &= ~bits;
    const c = Math.cos(w), s = Math.sin(w);
    let n = 0;
    for (let b = 0; b < 16; b += 1) {
      if (!(los & (1 << b))) continue;
      if (Math.random() > teilweise) continue;
      const lx = (((b & 3) + 0.5) / 4) * B.fb, ly = (((b >> 2) + 0.5) / 4) * B.h;
      const Q = teil(T.r, X + lx * c - ly * s, Y + lx * s + ly * c, vx * (0.4 + Math.random() * 0.9) + streu(wild), vy * (0.4 + Math.random() * 0.9) + streu(wild) + wild * 0.4, 1, 0.9 + Math.random() * 0.8, { w, vw: streu(9), prallt: 0.28, luft: 0.3 });
      if (Q) { Q.sch = b; Q.b = T.b; Q.bx = B.fb; Q.by = B.h; n += 1; }
    }
    return n;
  }
  // Rund um einen Einschlag geht die Wand auf.
  function aufbrechen(B, x, y, rad, vx, vy) {
    const H = B.H;
    for (let j = 0; j < B.k; j += 1) {
      const y0 = j * B.h;
      if (y0 > y + rad || y0 + B.h < y - rad) continue;
      for (let i = 0; i < H.nf; i += 1) {
        const x0 = H.x0 + i * B.fb, T = B.feld[j][i];
        if (x0 > x + rad || x0 + B.fb < x - rad || !T.m) continue;
        let bits = 0;
        for (let b = 0; b < 16; b += 1) {
          const dx = x0 + (((b & 3) + 0.5) / 4) * B.fb - x, dy = y0 + (((b >> 2) + 0.5) / 4) * B.h - y;
          if (dx * dx + dy * dy < rad * rad * (0.75 + Math.random() * 0.5)) bits |= 1 << b;
        }
        if (bits) { loesen(B, T, i, j, bits, x0, y0, 0, vx, vy, 4.5); T.vp += streu(5) + (vx > 0 ? 3 : -3); }
      }
    }
  }
  function moebelLos(T, X, Y, vx, vy) {
    for (const M of T.moe) { const r = M.r; teil(r, X + M.x, Y + r.h / 2 + 0.2, vx + streu(3), vy + 2 + Math.random() * 6, 1, 2.2, { bx: r.w, by: r.h, vw: streu(5), prallt: 0.2, art: 1, fall: 26 }); }
    T.moe.length = 0;
  }
  const mitteVon = (H) => (H.x0 + H.x1) / 2;

  // Ein Stockwerk schlägt auf: Alles, was noch daran war, fliegt.
  function aufschlag(B, j, X, Y, w, s, wucht) {
    const H = B.H;
    for (let i = 0; i < H.nf; i += 1) {
      const T = B.feld[j][i], x0 = X + i * B.fb * Math.cos(w), y0 = Y + i * B.fb * Math.sin(w);
      moebelLos(T, x0, y0, s * 3 + (i - H.nf / 2 + 0.5) * 2.4, 3);
      loesen(B, T, i, j, VOLL, x0, y0, w, s * 5 * wucht + (i - H.nf / 2 + 0.5) * 3.6, 6 * wucht, 5, j > 2 ? 0.45 : 0.7);
      T.da = false;
    }
    wolke(X + H.w / 2, Y, H.w * 1.1, 7 + H.nf * 2, STAUB[H.art], 0.8 + 0.4 * wucht);
    if (H.art === "glas") for (let n = 0; n < wenige(14); n += 1) teil(R.strich, X + Math.random() * H.w, Y + Math.random() * 3, streu(9), 3 + Math.random() * 10, 0.7, 0.4 + Math.random() * 0.5, { f: "#eafffa", vw: streu(12), hell: 1, dazu: 0.7 });
  }
  function dachLos(B, X, Y, w, s) {
    const H = B.H, r = R[`dach-${H.art}`];
    if (!r) return;
    const h = H.art === "denkmal" ? 3.2 : 1.9;
    for (let i = 0; i < 6; i += 1) for (let n = 0; n < 2; n += 1) {
      const T = teil({ ...r, u0: misch(r.u0, r.u1, i / 6), u1: misch(r.u0, r.u1, (i + 1) / 6), v0: misch(r.v0, r.v1, (1 - n) / 2), v1: misch(r.v0, r.v1, (2 - n) / 2) }, X + ((i + 0.5) / 6) * H.w, Y + h * (n + 0.5) * 0.5, s * 4 + (i - 2.5) * 2, 4 + Math.random() * 5, 1, 1.3, { bx: H.w / 6, by: h / 2, w, vw: streu(5), prallt: 0.25 });
      if (!T) return;
    }
  }

  // Ab Stock k bricht es: Das getroffene Stockwerk zerspringt sofort, was
  // darüber steht, sackt nach – ein Stock nach dem anderen schlägt auf.
  function einsturz(B, k, s, wie, vx = 0) {
    const H = B.H, oben = B.k;
    B.k = k; B.wk = 0.12;
    if (H.art === "kamin" && (wie === "kugel")) { B.kipp = { k, m: oben - k, s, t: 0 }; wolke(mitteVon(H), k * B.h + 0.4, 2.4, 6, STAUB.kamin, 0.8); return; }
    for (let j = k; j < oben; j += 1) {
      if (j === k) { for (let i = 0; i < H.nf; i += 1) { const T = B.feld[j][i], x0 = H.x0 + i * B.fb; moebelLos(T, x0, j * B.h, vx * 0.5 + s * 5, 3); loesen(B, T, i, j, VOLL, x0, j * B.h, 0, vx * 0.6 + s * 6, 3, 6); T.da = false; } wolke(mitteVon(H), k * B.h + 0.5, H.w, 10, STAUB[H.art], 1.1); if (j === oben - 1 && B.dach) { dachLos(B, H.x0, (j + 1) * B.h, 0, s); B.dach = false; } continue; }
      // Die Fassade reisst auf: Man sieht in die Zimmer, während sie fallen.
      for (let i = 0; i < H.nf; i += 1) { const T = B.feld[j][i]; let bits = 0; for (let b = 0; b < 16; b += 1) if (Math.random() < (j === k + 1 ? 0.75 : 0.5)) bits |= 1 << b; loesen(B, T, i, j, bits, H.x0 + i * B.fb, j * B.h, 0, s * 3, 1, 2.6, 0.35); T.vp += streu(6); }
      B.fall.push({ j, x: H.x0, y: j * B.h, vx: s * 0.5, vy: 0, w: 0, vw: -s * (0.02 + 0.07 * Math.random() + 0.02 * (j - k)), warte: 0.1 + 0.014 * (j - k), dach: B.dach && j === oben - 1, s });
    }
    if (oben === H.n) B.dach = false;
  }
  function bautenTakt(dt) {
    for (const B of state.bauten.values()) {
      const H = B.H;
      B.wk = Math.max(0, B.wk - dt * 0.35);
      B.schrei = Math.max(0, B.schrei - dt);
      if (B.kreuz > 0 && B.kreuz < 1) { B.kreuz = Math.min(1, B.kreuz + dt * 5); if (B.kreuz === 1) { B.wk = 0.08; ton("abbruchbirne.holz", { laut: 0.6, hoehe: 0.7 }, 0); wolke(mitteVon(H), 0.4, H.w, 5, STAUB[H.art], 0.6); } }
      for (let i = B.fall.length - 1; i >= 0; i -= 1) {
        const F = B.fall[i];
        if (F.warte > 0) { F.warte -= dt; continue; }
        F.vy -= 27 * dt; F.y += F.vy * dt; F.x += F.vx * dt; F.w += F.vw * dt; F.vw *= 1 + dt * 1.5;
        // Unterwegs bröckelt es, und die Lampen schlagen aus.
        for (let n = 0; n < H.nf; n += 1) { const T = B.feld[F.j][n]; T.vp += streu(30) * dt; if (T.m && Math.random() < dt * 9) loesen(B, T, n, F.j, 1 << Math.floor(Math.random() * 16), F.x + n * B.fb, F.y, F.w, F.s * 3, 3, 3); }
        if (Math.random() < dt * 16) puff(F.x + (Math.random() < 0.5 ? 0 : H.w), F.y + 0.3, streu(2), 2, 0.6 + Math.random() * 0.5, 0.7, STAUB[H.art]);
        const ziel = B.k * B.h + Math.min(1.3, B.auf * 0.35);
        if (F.y > ziel) continue;
        B.fall.splice(i, 1); B.auf += 1;
        aufschlag(B, F.j, F.x, ziel, F.w * 0.5, F.s, 1);
        if (F.dach) dachLos(B, F.x, ziel + B.h, F.w, F.s);
        state.stoss = Math.min(1, state.stoss + 0.24); hopsen(mitteVon(H), 1.2);
        ton("abbruchbirne.einsturz", { laut: 0.4 + 0.08 * F.j, hoehe: 1.3 - 0.08 * F.j }, 40);
        if (!B.fall.length) ton("abbruchbirne.schutt", { laut: 0.5 + 0.08 * B.auf }, 200);
      }
      if (B.k < H.n && !B.kipp) B.haufen = Math.min(1, B.haufen + dt * (B.fall.length ? 0.9 : 2.4));
      if (B.kipp) B.kipp.t += dt;
      for (let j = 0; j < H.n; j += 1) for (const T of B.feld[j]) if (T.m !== VOLL && T.da) { T.vp += (-T.phi * 34 - T.vp * 0.9) * dt; T.phi = clamp(T.phi + T.vp * dt, -1.3, 1.3); }
      if (H.art === "kamin" && B.k === H.n && !B.kipp) { B.rauch -= dt; if (B.rauch < 0) { B.rauch = 0.34; if (H.x0 < cam.l + view.breit + 2) puff(mitteVon(H), H.n * B.h + 0.5, 1 + state.wind * 2, 2.4, 0.75, 2.0, licht.nacht > 0.5 ? "#9aa0c4" : "#f4ece0", false, 0.6); } }
      if (H.zuend > 0) { B.wk = 0.05; if (Math.random() < dt * 40) puff(mitteVon(H) + streu(1.8), 4 + streu(1), streu(9), 5 + Math.random() * 6, 0.45, 0.5, "#ffffff", true); }
    }
  }
  // Was am Strassenrand steht, macht einen Satz, wenn es kracht.
  const satz = { x: 0, w: 0, t: 9 };
  function hopsen(x, w) { satz.x = x; satz.w = w; satz.t = 0; }

  // ---------------------------------------------------------------------------
  // Was es zu sehen und zu hören gibt, wenn etwas geschieht
  // ---------------------------------------------------------------------------
  function treffer(e) {
    const H = e.H, B = bauVon(H), v = e.v, wucht = clamp(v / 24, 0.15, 1.3), m = MATERIAL[H.art];
    // Die Kugel kommt aus dieser Richtung (ins Haus hinein).
    const ix = -e.nx * v, iy = -e.ny * v;
    if (!e.zaehlt) { ton(m === GLAS ? STEIN : m, { laut: 0.25 + 0.3 * wucht, hoehe: 1.3 * TIEFE[H.art] }, 90); if (H.art === "platte") { for (let i = 0; i < 4; i += 1) teil(R.licht, e.x, e.y, e.nx * 8 + streu(6), streu(8), 0.3, 0.3, { f: "#fff0b0", hell: 1, dazu: 1 }); puff(e.x, e.y, e.nx * 3, 0, 0.6, 0.4, STAUB.platte); } return; }
    ton(m, { laut: 0.55 + 0.45 * wucht, hoehe: (1.12 - 0.22 * wucht) * TIEFE[H.art] }, 40);
    state.ruckV -= 5 * wucht; B.wk = Math.max(B.wk, 0.06 + 0.1 * wucht);
    state.stoss = Math.max(state.stoss, 0.2 + 0.34 * wucht);
    kids()?.vibrate?.(Math.round(12 + 26 * wucht));
    teil(R.stern, e.x, e.y, 0, 0, 1.6 + 2.6 * wucht, 0.11, { f: "#fffbe0", fall: 0, hell: 1, wuchs: 9, w: Math.random() * 6 });
    aufbrechen(B, e.x + ix * 0.03, e.y + iy * 0.03, 1.15 + 1.25 * wucht, ix * 0.42 + e.nx * 5, iy * 0.3 + 3);
    for (let i = 0; i < wenige(5 + 7 * wucht); i += 1) puff(e.x, e.y + streu(0.8), e.nx * (3 + Math.random() * 7) + streu(3), streu(4) + 1.5, 0.5 + Math.random() * 0.8 * wucht, 0.5 + Math.random() * 0.4, STAUB[H.art]);
    hopsen(e.x, wucht * 0.8);
  }
  function schild(p, x, y, m, o = null) { state.schilder.push({ p, x, y, m, l: 1.35, max: 1.35, warte: o?.warte || 0 }); }
  function ereignisse(S) {
    for (let n = 0; n < S.ereignis.length; n += 1) {
      const e = S.ereignis[n];
      if (e.art === "treffer") treffer(e);
      else if (e.art === "bruch") {
        const B = bauVon(e.H);
        einsturz(B, e.k, e.s, e.wie, e.wie === "kugel" ? S.vx : 0);
        schild(e.p, mitteVon(e.H), Math.min(e.oben * e.H.h + 1.2 + e.m * 0.35, K.HJ - 3), e.m);
        const w = clamp(e.m / 5, 0.2, 1);
        if (e.m > 1) ton("abbruchbirne.einsturz", { laut: 0.5 + 0.5 * w, hoehe: 1.2 - 0.35 * w }, 60);
        if (e.H.art === "kamin" && e.wie === "kugel") ton("abbruchbirne.knarren", { laut: 1, hoehe: 0.55 }, 0);
        if (e.H.art === "glas") ton("abbruchbirne.glas", { laut: 1, hoehe: 0.9 }, 0);
        // Ein kurzes Innehalten bei einem grossen Schlag.
        if (e.m >= 2 && state.phase === "spiel" && !ruhig()) state.halt = Math.max(state.halt, 0.022 + 0.011 * e.m);
        state.zoom = Math.max(state.zoom, 0.2 + 0.14 * e.m);
        kids()?.vibrate?.(e.m > 2 ? [30, 40, 60] : 30);
      } else if (e.art === "zischt") ton("abbruchbirne.zischt", { laut: 0.8 }, 0);
      else if (e.art === "knall") {
        const x = mitteVon(e.H);
        ton("abbruchbirne.knall", { laut: 1 }, 0);
        state.blitz = ruhig() ? 0.3 : 0.6; state.stoss = 1; state.zoom = 1; hopsen(x, 2.4);
        for (const [f, g, l, w] of [["#ff7a2a", 9, 0.42, 16], ["#ffc93c", 6.5, 0.32, 14], ["#ffffff", 4, 0.22, 12]]) teil(R.stern, x, 2.6, 0, 0, g, l, { f, fall: 0, hell: 1, wuchs: w, w: Math.random() * 6 });
        teil(R.ring, x, 2.4, 0, 0, 3, 0.5, { f: "#fff6d8", fall: 0, hell: 1, wuchs: 46, a: 0.8, dazu: 0.6 });
        for (let i = 0; i < wenige(26); i += 1) { const a = Math.random() * Math.PI, v = 6 + Math.random() * 14; puff(x, 2, Math.cos(a) * v, Math.sin(a) * v * 0.9, 1 + Math.random() * 1.4, 0.7 + Math.random() * 0.8, ["#ff8a3a", "#ffc04a", "#6a4a5c", "#8a6070", "#ff5a2a"][i % 5], i % 6 === 0, 2); }
        for (let i = 0; i < wenige(20); i += 1) teil(R.licht, x, 2.5, streu(24), 6 + Math.random() * 22, 0.4, 0.7 + Math.random() * 0.4, { f: "#ffd070", hell: 1, dazu: 1 });
      } else if (e.art === "kamin") {
        // Der Länge nach auf die Strasse – oder aufs nächste Haus.
        const F = e.F, B = bauVon(F.H), x0 = F.s > 0 ? F.H.x1 : F.H.x0;
        if (B.kipp) {
          const w = kippWinkel(B.kipp, 1);
          for (let i = 0; i < B.kipp.m; i += 1) { const T = B.feld[B.kipp.k + i][0], d = (i + 0.5) * B.h, X = x0 + F.s * d * Math.sin(w), Y = B.kipp.k * B.h + d * Math.cos(w); loesen(B, T, 0, 0, VOLL, X - 1, Math.max(0.2, Y - 1), -F.s * w, F.s * 5, 5, 6, 0.8); T.da = false; wolke(X, Math.max(0.3, Y - 1), 3, 5, STAUB.kamin, 1.1); }
          B.kipp = null;
        }
        ton("abbruchbirne.einsturz", { laut: 1, hoehe: 0.8 }, 0); ton("abbruchbirne.schutt", { laut: 0.8 }, 0);
        state.stoss = 1; hopsen(x0 + F.s * 5, 2);
      } else if (e.art === "frei") {
        const B = bauVon(e.H);
        B.rahmen = 0; B.kreuz = 0.01; ton("abbruchbirne.pfiff", { laut: 0.8 }, 0);
        for (let i = 0; i < 14; i += 1) { const a = i / 14; teil(R.weiss1, e.H.x0 + e.H.w * a, e.H.k * 3 + 0.2, streu(3), 3 + Math.random() * 4, 0.5, 1.1, { f: P.gold, bx: 1.6, by: 0.5, vw: streu(8), prallt: 0.3, hell: 0.6 }); }
      } else if (e.art === "windAn") { ton("abbruchbirne.wind", { laut: 0.7 }, 0); } else if (e.art === "windDa") ton("abbruchbirne.wind", { laut: 1, hoehe: 1.2 }, 0);
      else if (e.art === "boden") { ton("abbruchbirne.stein", { laut: clamp(e.v / 30, 0.15, 0.8), hoehe: 0.55 }, 120); wolke(e.x, -0.2, 1.6, Math.round(3 + e.v / 5), "#ecd9c0", clamp(e.v / 20, 0.4, 1)); state.stoss = Math.max(state.stoss, clamp(e.v / 60, 0, 0.4)); hopsen(e.x, clamp(e.v / 20, 0, 1)); } else if (e.art === "kran") { ton("abbruchbirne.blech", { laut: clamp(e.v / 24, 0.2, 0.8), hoehe: 0.8 }, 120); for (let i = 0; i < 6; i += 1) teil(R.licht, S.f + 0.6, e.y, 4 + Math.random() * 8, streu(8), 0.3, 0.3, { f: "#ffe08a", hell: 1, dazu: 1 }); } else if (e.art === "aus") ende(e);
    }
  }

  // Es ist aus: Der Kran steckt in der Mauer, oder die Kugel hat getroffen,
  // was sie nie treffen durfte.
  function ende(e) {
    if (state.endet) return;
    const S = state.S, H = e.H, x = H ? mitteVon(H) : S.f;
    if (state.phase === "spiel") gegner?.takt(state.punkte, ortVon(S));
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms;
    state.grund = e.grund;
    state.tod = { wie: e.grund, H, t: 0, x: e.grund === "mauer" ? S.f : misch(S.x, x, 0.5), y: e.grund === "mauer" ? 6 : 5, los: false };
    state.nachlauf = { x: S.x, y: S.y, vx: S.vx, vy: S.vy };
    state.blitz = ruhig() ? 0.2 : 0.6; state.stoss = 1;
    kids()?.vibrate?.([40, 60, 120]);
    if (e.grund === "mauer") { ton("abbruchbirne.blech", { laut: 1, hoehe: 0.6 }, 0); ton("abbruchbirne.einsturz", { laut: 0.9 }, 0); aufbrechen(bauVon(H), H.x0, 1.6, 2.4, 6, 4); } else {
      ton("abbruchbirne.stein", { laut: 1, hoehe: 0.9 }, 0); ton("abbruchbirne.glas", { laut: 0.8, hoehe: 1.2 }, 0); ton("abbruchbirne.pfiff", { laut: 0.9, hoehe: 0.7 }, 0);
      const B = bauVon(H); B.schrei = 2;
      if (e.grund === "denkmal" || e.grund === "bewohnt") aufbrechen(B, S.x, S.y, 2.6, S.vx * 0.4, 4);
    }
    if (state.phase === "zuschauen") return;
    allesLos();
    clearStep();
    stepTimer = window.setTimeout(finish, ENDE_MS);
  }
  function todTakt(dt) {
    const D = state.tod, N = state.nachlauf, S = state.S;
    if (!D) return;
    D.t += dt;
    if (!D.los && D.t > 0.16) {
      D.los = true;
      if (D.wie !== "mauer") { const B = bauVon(D.H); B.rahmen = 0; for (let i = 0; i < 18; i += 1) teil(R.weiss1, D.H.x0 + Math.random() * D.H.w, Math.random() * D.H.k * 3, streu(8), 4 + Math.random() * 9, 0.5, 1.3, { f: P.gold, bx: 1.8, by: 0.45, vw: streu(10), prallt: 0.3, hell: 0.7 }); einsturz(B, 0, S.vx >= 0 ? 1 : -1, "ende", 0); ton("abbruchbirne.einsturz", { laut: 0.9 }, 0); }
    }
    // Die Kugel schwingt aus – am schrägen Ausleger, wenn der Kran kippt.
    N.vy -= K.G * dt; N.x += N.vx * dt; N.y += N.vy * dt;
    const p = seilPunkt(), dx = N.x - p.x, dy = N.y - p.y, r = Math.sqrt(dx * dx + dy * dy) || 1;
    if (r > S.l) { const nx = dx / r, ny = dy / r, vr = N.vx * nx + N.vy * ny; N.x = p.x + nx * S.l; N.y = p.y + ny * S.l; if (vr > 0) { N.vx -= nx * vr; N.vy -= ny * vr; } }
    if (N.y < K.R) { if (N.vy < -8) wolke(N.x, 0, 2, 5, "#ecd9c0", 0.8); N.y = K.R; N.vy = Math.abs(N.vy) * 0.25; N.vx *= 0.8; }
    N.vx *= 1 - dt * 0.8;
  }

  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  const WEISS = 0xffffff;
  const DUNKEL = 0x5a3f58;
  function scherbe(r, P0, b, x, y, fb, h, c, s, hx = 0, hy = 0) {
    const q = b >> 2, k = b & 3, i = (q * 5 + k) * 2, j = i + 10, du = r.u1 - r.u0, dv = r.v1 - r.v0;
    const a0 = P0[i], b0 = P0[i + 1], a1 = P0[i + 2], b1 = P0[i + 3], a2 = P0[j + 2], b2 = P0[j + 3], a3 = P0[j], b3 = P0[j + 1];
    // hx, hy: wo der Drehpunkt liegt (in Metern im Feld).
    const X0 = a0 * fb - hx, Y0 = b0 * h - hy, X1 = a1 * fb - hx, Y1 = b1 * h - hy, X2 = a2 * fb - hx, Y2 = b2 * h - hy, X3 = a3 * fb - hx, Y3 = b3 * h - hy;
    vier(r.s, x + X0 * c - Y0 * s, y + X0 * s + Y0 * c, r.u0 + a0 * du, r.v1 - b0 * dv, x + X1 * c - Y1 * s, y + X1 * s + Y1 * c, r.u0 + a1 * du, r.v1 - b1 * dv,
      x + X2 * c - Y2 * s, y + X2 * s + Y2 * c, r.u0 + a2 * du, r.v1 - b2 * dv, x + X3 * c - Y3 * s, y + X3 * s + Y3 * c, r.u0 + a3 * du, r.v1 - b3 * dv);
  }
  function maleFeld(B, T, x, y, L) {
    const fb = B.fb, h = B.h;
    if (T.m === VOLL) { pinsel(WEISS, 1, L); steh(T.r, x, y, fb, h); return; }
    // Das Zimmer, eingerichtet.
    const innen = T.an ? Math.max(L, licht.nacht * 0.85) : L;
    pinsel(WEISS, 1, innen); steh(T.zi, x, y, fb, h);
    for (const M of T.moe) steh(M.r, x + M.x - M.r.w / 2, y + 0.22);
    dreh(R[`lampe${T.la}`], x + fb / 2, y + h - 0.08, 0.8, 0.95, T.phi, 0.5, 1);
    pinsel(DUNKEL, 1, 0); kasten(x, y, fb, 0.15); kasten(x, y + h - 0.09, fb, 0.09);
    if (!T.m) return;
    const P0 = BRUCH[T.b];
    pinsel(0x3a2038, 0.5, 0);
    for (let b = 0; b < 16; b += 1) if (T.m & (1 << b)) scherbe(T.r, P0, b, x + 0.11, y - 0.11, fb, h, 1, 0);
    pinsel(WEISS, 1, L);
    for (let b = 0; b < 16; b += 1) if (T.m & (1 << b)) scherbe(T.r, P0, b, x, y, fb, h, 1, 0);
  }
  const sichtbar = (H, rand = 4) => H.x1 > cam.l - rand && H.x0 < cam.l + view.breit + rand;
  function kippWinkel(Q, u) {
    if (Q.grenze === undefined) {
      Q.grenze = 1.5;
      const T = Q.H, S = state.S;
      if (T && Q.s > 0) for (const H of S.h) { if (H.x0 < T.x1 || H.tot) continue; if (H.x0 < T.x1 + Q.m * T.h) { const oben = H.k * H.h - Q.k * T.h; if (oben > 0.5) Q.grenze = Math.min(1.5, Math.atan2(H.x0 - T.x1 + 0.6, oben)); } break; }
    }
    return Q.grenze * Math.pow(clamp(u, 0, 1), 2.3);
  }
  function kaminStueck(B, j, x, L) { const H = B.H, a = H.w * (1 - 0.075 * j), b = H.w * (1 - 0.075 * (j + 1)), y = j * B.h, T = B.feld[j][0]; if (!T.da && T.m === 0) return; pinsel(WEISS, 1, L); eck(T.r, x - a / 2, y, x + a / 2, y, x + b / 2, y + B.h, x - b / 2, y + B.h); }

  function maleBau(B) {
    const H = B.H, L = Math.max(schein(mitteVon(H)), H.art === "denkmal" ? licht.nacht * 0.5 : 0), wk = Math.sin(state.zeit * 74) * B.wk, x0 = H.x0 + wk;
    if (H.art === "tank") return;
    if (B.k === 0 && !B.fall.length) return;
    if (H.art === "kamin") {
      const x = mitteVon(H) + wk;
      for (let j = 0; j < B.k; j += 1) kaminStueck(B, j, x, L);
      if (B.k > 0) { pinsel(0x7a3a34, 1, L); const w = H.w * (1 - 0.075 * B.k) + 0.3; if (B.k === H.n) kasten(x - w / 2, B.k * B.h - 0.1, w, 0.4); }
      return;
    }
    // Die Seitenwand im Schatten gibt ihm Tiefe.
    for (let j = 0; j < B.k; j += 1) {
      const y = j * B.h, T = B.feld[j][H.nf - 1];
      if (T.m) { pinsel(0x84647e, 1, L * 0.7); eck(T.r, x0 + H.w, y, x0 + H.w + 0.62, y + 0.34, x0 + H.w + 0.62, y + B.h + 0.34, x0 + H.w, y + B.h); }
    }
    for (let j = 0; j < B.k; j += 1) for (let i = 0; i < H.nf; i += 1) maleFeld(B, B.feld[j][i], x0 + i * B.fb, j * B.h, L);
    if (B.dach && B.k === H.n) { const r = R[`dach-${H.art}`], h = H.art === "denkmal" ? 3.4 : r.h * 0.95; pinsel(WEISS, 1, L); steh(r, x0 - 0.28, B.k * B.h - 0.03, H.w + 0.56, h); }
    for (const F of B.fall) {
      drehen(F.x + H.w / 2, F.y + B.h / 2, F.w);
      for (let i = 0; i < H.nf; i += 1) maleFeld(B, B.feld[F.j][i], F.x + i * B.fb, F.y, L);
      if (F.dach) { const r = R[`dach-${H.art}`]; pinsel(WEISS, 1, L); steh(r, F.x - 0.28, F.y + B.h - 0.03, H.w + 0.56, H.art === "denkmal" ? 3.4 : r.h * 0.95); }
      dreher.an = false;
    }
  }
  function maleKipp(B) {
    const Q = B.kipp, H = B.H; if (!Q) return;
    Q.H = H;
    const w = kippWinkel(Q, Q.t / K.KIPP), L = schein(mitteVon(H));
    drehen(Q.s > 0 ? H.x1 : H.x0, Q.k * B.h, -Q.s * w);
    for (let j = Q.k; j < Q.k + Q.m; j += 1) kaminStueck(B, j, mitteVon(H), L);
    dreher.an = false;
  }

  // Alles, was auf Blatt 1 an den Häusern hängt: Kreuze, Risse, Rahmen, Leute.
  function maleZeichen(B) {
    const H = B.H, S = state.S, x0 = H.x0, L = Math.max(schein(mitteVon(H)), licht.nacht * 0.4), wk = Math.sin(state.zeit * 74) * B.wk, hoch = B.k * B.h;
    if (H.art === "tank") {
      if (H.tot) return;
      const g = H.zuend > 0 ? 1 + 0.05 * Math.sin(state.zeit * 60) : 1, rot = H.zuend > 0 && Math.sin(state.zeit * 34) > 0;
      pinsel(rot ? 0xff8a7a : WEISS, 1, L); dreh(R.tank, mitteVon(H) + wk, 0, 4.9 * g, 5.9 * g, 0, 0.5, 0);
      if (rot) { pinsel("#ff4a2a", 0.5, 1, 1); dreh(R.licht, mitteVon(H), 3, 13, 13); }
      return;
    }
    if (B.k > 0) {
      for (let j = 0; j < B.k; j += 1) { const a = clamp(H.sch[j] / H.fest[j], 0, 1); if (a > 0.05) for (let i = 0; i < H.nf; i += 1) if (B.feld[j][i].m) { pinsel(WEISS, 0.35 + 0.6 * a, 0); steh(R.riss, x0 + i * B.fb + wk, j * B.h, B.fb, B.h); } }
      if (B.kreuz > 0) {
        // Das rote Kreuz: sechs mal sechs Stücke, und wo die Wand fehlt, fehlt es auch.
        const auf = B.kreuz < 1 ? 1 + (1 - B.kreuz) * 1.4 : 1, g = Math.min(H.w * 0.92, hoch * 0.92, 6.4) * auf, X = mitteVon(H) + wk - g / 2, Y = Math.max(0.2, hoch / 2 - g / 2), r = R.kreuz, d = g / 6, du = (r.u1 - r.u0) / 6, dv = (r.v1 - r.v0) / 6;
        pinsel(WEISS, 0.95 * Math.min(1, B.kreuz * 2), Math.max(L, licht.nacht * 0.75));
        if (H.art === "kamin" || B.kreuz < 1) steh(r, X, Y, g, g);
        else for (let a = 0; a < 6; a += 1) for (let b = 0; b < 6; b += 1) {
          const mx = X + (a + 0.5) * d - x0, my = Y + (b + 0.5) * d, i = Math.floor(mx / B.fb), j = Math.floor(my / B.h);
          if (i < 0 || j < 0 || i >= H.nf || j >= B.k) continue;
          const T = B.feld[j][i], bit = Math.min(3, Math.floor((my / B.h - j) * 4)) * 4 + Math.min(3, Math.floor((mx / B.fb - i) * 4));
          if (!(T.m & (1 << bit))) continue;
          vier(r.s, X + a * d, Y + b * d, r.u0 + a * du, r.v1 - b * dv, X + (a + 1) * d, Y + b * d, r.u0 + (a + 1) * du, r.v1 - b * dv, X + (a + 1) * d, Y + (b + 1) * d, r.u0 + (a + 1) * du, r.v1 - (b + 1) * dv, X + a * d, Y + (b + 1) * d, r.u0 + a * du, r.v1 - (b + 1) * dv);
        }
      }
    }
    if (!B.rahmen) return;
    // Was die Kugel nie treffen darf: ein goldener Rahmen, der atmet, und Leute,
    // die aus den Fenstern winken – heftiger, wenn die Kugel nah ist.
    const o = state.o, dx = o.x < x0 ? x0 - o.x : o.x > H.x1 ? o.x - H.x1 : 0, nah = clamp(1 - (Math.sqrt(dx * dx + Math.max(0, o.y - hoch) ** 2) - K.R) / 5, 0, 1), denk = H.art === "denkmal";
    if (denk) {
      for (let j = 0; j < B.k; j += 1) for (let i = 0; i < H.nf; i += 1) {
        if (B.feld[j][i].r === R.denkmalT) continue;
        const n = (i + j * 2 + (H.id % 4)) % 4, t = state.zeit * (5 + 5 * nah) + i * 1.7 + j, X = x0 + (i + 0.5) * B.fb + 0.1 * Math.sin(t * 0.5), Y = j * B.h + 0.66 - 0.35 * nah * (0.5 + 0.5 * Math.sin(t * 1.3));
        pinsel(WEISS, 1, Math.max(L, licht.nacht * 0.8));
        dreh(R[`arm${n}`], X + 0.22, Y + 0.5, 0.21, 0.66, -0.5 - 0.42 * Math.sin(t), 0.5, 0.06); if (nah > 0.35) dreh(R[`arm${n}`], X - 0.22, Y + 0.5, 0.21, 0.66, 0.5 + 0.42 * Math.sin(t + 1), 0.5, 0.06);
        steh(R[`leute${n}`], X - 0.36, Y, 0.72, 1.18);
      }
      // Die Fahne.
      const X = mitteVon(H), Y = hoch + 3.3; pinsel(P.tinte, 1, 0); kasten(X - 0.04, Y, 0.09, 2.3);
      const r = R.fahne; pinsel(WEISS, 1, Math.max(L, licht.nacht * 0.8)); let vx = 0, vy = 0;
      for (let i = 0; i < 5; i += 1) { const a = i / 5, b = (i + 1) / 5, w1 = 0.17 * b * Math.sin(state.zeit * (6 + Math.abs(state.wind) * 8) - b * 5), nx = b * 1.9; vier(r.s, X + 0.05 + vx, Y + 1.1 + vy, misch(r.u0, r.u1, a), r.v1, X + 0.05 + nx, Y + 1.1 + w1, misch(r.u0, r.u1, b), r.v1, X + 0.05 + nx, Y + 2.25 + w1, misch(r.u0, r.u1, b), r.v0, X + 0.05 + vx, Y + 2.25 + vy, misch(r.u0, r.u1, a), r.v0); vx = nx; vy = w1; }
    }
    const a = 0.16, e = 0.3 + nah * 0.1 * (0.5 + 0.5 * Math.sin(state.zeit * 22)), puls = 0.5 + 0.5 * Math.sin(state.zeit * 4);
    for (const [c, d] of [["#8a4a12", 0.09], [nah > 0.3 ? "#fff0a8" : P.gold, 0]]) { pinsel(c, 1, d ? 0 : 1); kasten(x0 - a - e + d, 0 - d, e, hoch + a + e); kasten(H.x1 + a + d, 0 - d, e, hoch + a + e); kasten(x0 - a - e + d, hoch + a - d, H.w + 2 * (a + e), e); }
    // Ein Glanz läuft um den Rahmen.
    const um = 2 * hoch + H.w, q = ((state.zeit * 0.42 + B.z) % 1) * um, gx = q < hoch ? x0 - a - e / 2 : q < hoch + H.w ? x0 + q - hoch : H.x1 + a + e / 2, gy = q < hoch ? q : q < hoch + H.w ? hoch + a + e / 2 : um - q;
    pinsel("#fffbe0", 1, 1, 0.9); dreh(R.licht, gx, gy, 1.9, 1.9);
    pinsel(P.gold, (0.16 + 0.1 * puls + 0.25 * nah) * (1 + licht.nacht), 1, 1); dreh(R.licht, x0 - a, hoch / 2, 3, hoch * 1.5); dreh(R.licht, H.x1 + a, hoch / 2, 3, hoch * 1.5);
    if (!denk) {
      // Noch bewohnt: die Tafel, und die Letzten kommen mit den Koffern heraus.
      pinsel(WEISS, 1, Math.max(L, licht.nacht)); dreh(R.tafel, mitteVon(H), hoch * 0.55 + 0.1 * puls, 3.6, 2.08, 0.03 * Math.sin(state.zeit * 3));
      const u = clamp((H.raeumt + 8.5 - (H.x0 - S.f)) / 8.5, 0, 1.2);
      for (let i = 0; i < 4; i += 1) {
        const v = (u - 0.1 - i * 0.22) / 0.36; if (v <= 0 || v >= 1) continue;
        const X = mitteVon(H) + (i % 2 ? 1 : -1) * v * (H.w / 2 + 1.6), g = Math.sin(state.zeit * 11 + i) * 0.5, hop = Math.abs(Math.sin(state.zeit * 11 + i)) * 0.09;
        pinsel(P.tinte, 1, L); dreh(R.weiss1, X - 0.08, 0.05, 0.13, 0.75, g, 0.5, 1); dreh(R.weiss1, X + 0.08, 0.05, 0.13, 0.75, -g, 0.5, 1);
        pinsel(WEISS, Math.min(1, v * 6, (1 - v) * 6), L); steh(R[`leute${i}`], X - 0.36, -0.1 + hop, 0.72, 1.18); steh(R[`koffer${i % 3}`], X + (i % 2 ? 0.2 : -0.75), -0.45 + hop);
      }
    }
  }

  // --- Himmel und Ferne -----------------------------------------------------
  const HIMMEL_STERNE = Array.from({ length: 34 }, () => [Math.random(), Math.random() ** 0.7, 1.2 + Math.random() * 2, Math.random() * TAU]);
  const FERN_LICHT = Array.from({ length: 90 }, () => [Math.random() * 50, 0.6 + Math.random() * 5.4, Math.random()]);
  function maleFerne() {
    const W = view.cssW, H = view.cssH, s = view.s, gy = view.boden * s, hh = H - gy, wx = cam.zx * s, wy = cam.zy * s;
    kamera(1, 0, 0); blatt(1);
    // Rückt der Blick heran, schaut unter der Ferne ein Streifen hervor.
    if (Math.abs(cam.s - s) > 1e-3 || Math.abs(wy) > 0.5) { pinsel(licht.dunst, 1, 1); kasten(0, gy - 5 * s, W, 5 * s); }
    verlauf(0, gy - 4, W, hh * 0.46 + 4, licht.unten, 1, licht.mitte, 1); verlauf(0, gy + hh * 0.46, W, hh * 0.54 + 2, licht.mitte, 1, licht.oben, 1);
    if (licht.nacht > 0.35) for (const [x, y, g, p] of HIMMEL_STERNE) { pinsel("#f4f2ff", (licht.nacht - 0.35) * (0.7 + 0.3 * Math.sin(state.zeit * 2 + p)), 1); dreh(R.licht, x * W, gy + hh * (0.35 + 0.65 * y), g * 2.6, g * 2.6); }
    // Die Sonne und ihr Strahlenkranz, wie auf den alten Plakaten.
    const sx = licht.sx * W + wx, sy = gy + licht.sy * hh + wy, sr = licht.sr * s;
    pinsel(licht.sonne, licht.strahl, 1); dreh(R.strahlen, sx, sy, sr * 13, sr * 13, state.zeit * 0.025);
    pinsel(licht.sonne, 0.28, 1); dreh(R.sonne, sx, sy, sr * 2.9, sr * 2.9); pinsel(licht.sonne, 1, 1); dreh(R.sonne, sx, sy, sr * 2, sr * 2);
    for (let i = 0; i < 5; i += 1) { const r = R[`wolke${i % 2}`], b = (i % 2 ? 0.75 : 1) * s, x = ((i * 0.27 * (W + 9 * s) + state.zeit * (3 + i) - cam.l * s * (0.03 + i * 0.012)) % (W + 9 * s) + (W + 9 * s)) % (W + 9 * s) - 8 * s; pinsel(mischF("#ffffff", "#26335f", licht.nacht * 0.8), 0.92, 0.55); steh(r, x, gy + hh * (0.5 + ((i * 0.37) % 0.42)), r.w * b, r.h * b); }
    // Suchscheinwerfer, nachts.
    if (licht.nacht > 0.6) for (let i = 0; i < 3; i += 1) { pinsel("#aebcf6", (licht.nacht - 0.6) * 0.5, 1, 1); dreh(R.kegel, W * (0.14 + i * 0.38), gy, 9 * s, hh * 1.15, 0.42 * Math.sin(state.zeit * (0.35 + i * 0.09) + i * 2), 0.5, 1); }
    // Die Alpen, dann die Stadt: je weiter weg, desto langsamer.
    const reihe = (n, f, l, r0) => { const sc = s * f, a = l - cam.zx * 0.5; kamera(sc, a, -(gy + wy * 0.5) / sc); const br = view.breit / f; for (let k = Math.floor(a / FERN_B); k * FERN_B < a + br; k += 1) { const r = R[typeof n === "string" ? n : n(k)]; pinsel(WEISS, 1, 0); steh(r, k * FERN_B, r0, FERN_B, r.h); if (n !== "alpen" && r === R.fern2 && licht.nacht > 0.15) { for (const [x, y, z] of FERN_LICHT) { const X = k * FERN_B + x; if (X < a - 1 || X > a + br) continue; blatt(2); pinsel(z > 0.3 ? "#ffd77a" : "#9fd8e8", clamp(licht.nacht * 1.4 - z * 0.6, 0, 0.95), 1); kasten(X, y, 0.55, 0.24); } } } };
    blatt(2);
    reihe("alpen", 1.5, cam.l * 0.05, -0.4);
    kamera(1, 0, 0); verlauf(0, gy - 4, W, 9 * s, licht.dunst, 0.75, licht.dunst, 0);
    reihe((k) => { const f = (k * FERN_B + FERN_B / 2 - view.breit / 2) / 0.28 + view.links; return `fern${Math.min(2, kern.quartier(f))}`; }, 1, cam.l * 0.28, -0.3);
    kamera(1, 0, 0); verlauf(0, gy - 4, W, 8 * s, licht.dunst, 0.72, licht.dunst, 0.04);
  }

  // --- Strasse und Untergrund -----------------------------------------------
  const DEKO = ["baum0", "laterne", "auto0", "baum1", "saeule", "laterne", "auto1", "baum0", "auto2", "baum1", "laterne"];
  function maleStrasse() {
    const l = cam.l - 2, b = view.breit + 4;
    blatt(1);
    // Was in den Lücken am Strassenrand steht.
    const h = state.S.h, t = satz.t, hop = (x) => satz.w * Math.max(0, Math.sin(t * 11)) * Math.exp(-t * 4) * clamp(1.2 - Math.abs(x - satz.x) / 16, 0, 1) * 0.8;
    for (let i = 0; i < h.length; i += 1) {
      const a = i ? h[i - 1].x1 : -9, e = h[i].x0; if (e < cam.l - 4) continue; if (a > cam.l + view.breit + 4) break;
      const n = Math.max(1, Math.floor((e - a) / 4.2));
      for (let k = 0; k < n; k += 1) { const x = a + ((k + 0.5) / n) * (e - a), r = R[DEKO[(h[i].saat + k * 3) % DEKO.length]]; if (e - a < r.w + 0.6) continue; pinsel(WEISS, 1, schein(x) * 0.6); steh(r, x - r.w / 2, -0.05 + hop(x)); if (r === R.laterne && licht.nacht > 0.2) { pinsel("#ffdf90", licht.nacht * 0.8, 1, 1); dreh(R.licht, x + 0.35, 3.75, 4.6, 4.6); } }
    }
    pinsel(licht.kante, 1, licht.nacht * 0.5); kasten(l, -0.2, b, 0.24);
    pinsel(licht.strasse, 1, licht.nacht * 0.5); kasten(l, -1.75, b, 1.56);
    pinsel(P.tinte, 0.12, 0); kasten(l, -0.34, b, 0.14);
    // Lange Schatten quer über die Strasse.
    const lang = 1.6 + 2.6 * clamp(state.o.f / 300, 0, 1);
    pinsel(P.tinte, 0.2, 0);
    for (const H of h) { if (H.tot || !sichtbar(H, 6)) continue; flaeche(H.x0 + lang, -1.75, H.x1 + lang, -1.75, H.x1, -0.2, H.x0, -0.2); }
    pinsel(P.creme, 0.75, 0.2 * licht.nacht); for (let x = Math.floor(l / 3) * 3; x < l + b; x += 3) kasten(x, -1.06, 1.5, 0.12);
    pinsel(P.tinte, 1, 0); kasten(l, -2.2, b, 0.6); kasten(l, -30, b, 17.35);
    for (let k = Math.floor((l - 1) / 20); k * 20 < l + b; k += 1) { const v = (((k * 7) % 4) + 4) % 4, r = R[`erde${v & 1}`], x = k * 20 - 0.03; pinsel(WEISS, 1, licht.nacht * 0.45); if (v & 2) eck(r, x + 20.06, -12.75, x, -12.75, x, -1.75, x + 20.06, -1.75); else steh(r, x, -12.75, 20.06, 11); }
    pinsel(P.tinte, 0.25, 0); kasten(l, -1.87, b, 0.14);
    if (licht.nacht > 0.3) { const o = state.o; pinsel("#ffe9b0", licht.nacht * 0.28, 1, 1); dreh(R.licht, o.f + 7, -0.8, 19, 3.4); }
    // Der Schatten der Kugel zeigt, wo sie gerade ist.
    const o = state.o, g = clamp(1.5 - o.y * 0.05, 0.6, 1.4); pinsel(P.tinte, 0.42, 0); dreh(R.sonne, o.x + 0.3, -0.72, 2.7 * g, 0.62 * g);
    for (const H of h) { if (H.tot || H.art === "denkmal" || !H.frei || !sichtbar(H) || H.x0 - 1.7 < o.f + 0.5) continue; pinsel(WEISS, 1, schein(H.x0) * 0.8); steh(R.schranke, H.x0 - 2.1, -0.95 + hop(H.x0)); }
  }
  function maleHaufen() {
    for (const B of state.bauten.values()) {
      const H = B.H; if (!(B.haufen > 0) || !sichtbar(H)) continue;
      const u = B.haufen * (2 - B.haufen);
      pinsel(HAUFEN[H.art], 1, schein(mitteVon(H)));
      if (B.k === 0) steh(R.haufen, mitteVon(H) - (H.w * 0.62 + 0.5), -0.55, H.w * 1.24 + 1, u * Math.min(3.1, 0.9 + 0.42 * H.n + 0.1 * H.w)); else if (H.art !== "kamin") steh(R.haufen, H.x0 + 0.1, B.k * B.h - 0.08, H.w - 0.2, u * 0.9);
    }
  }

  // --- Der Kran -------------------------------------------------------------
  const sag = (x) => -state.ruck * (x / 14) * (x / 14);
  const kippt = () => (state.tod?.wie === "mauer" ? -Math.min(0.42, 1.9 * state.tod.t * state.tod.t) : 0);
  const SP = { x: 0, y: 0 };
  // Wo das Seil an der Laufkatze hängt.
  function seilPunkt() {
    const o = state.o, x = o.f + o.kx, y = K.HJ + sag(o.kx), w = kippt();
    SP.x = x; SP.y = y;
    if (w) { const px = o.f - 2.5, u = x - px, v = y - 1, c = Math.cos(w), s = Math.sin(w); SP.x = px + u * c - v * s; SP.y = 1 + u * s + v * c; }
    return SP;
  }
  function maleKran() {
    const o = state.o, F = o.f, L = licht.nacht * 0.45, w = kippt(), t = state.zeit, brumm = state.phase === "ende" ? 0 : 0.02 * Math.sin(t * 47);
    blatt(1);
    if (licht.nacht > 0.25 && !w) { pinsel("#fff0c0", (licht.nacht - 0.25) * 0.42, 1, 1); dreh(R.kegel, F - 1.2, 14, 13, 19, 0.72, 0.5, 1); dreh(R.kegel, F - 1.2, 9, 8, 17, 1.12, 0.5, 1); }
    if (w) drehen(F - 2.5, 1, w);
    // Mast und Ausleger; unter Last biegt er sich.
    pinsel(WEISS, 1, L);
    const mx = F - 3.35, YA = K.HJ + 0.3;
    for (let y = 2.6; y < YA - 0.1; y += 2) steh(R.mast, mx, y, 1.7, Math.min(2, YA + 0.6 - y));
    const spitze = K.HJ + 5.2;
    pinsel(mischF(P.tinte, "#8f9cc9", licht.nacht * 0.8), 1, licht.nacht); for (const x of [-11.4, 5.5, 14]) strich(mx + 0.85, spitze, F + x, YA + 1.25 + (x > 0 ? sag(x) : 0), 0.09);
    pinsel("#f2a81d", 1, L); strich(mx + 0.2, YA + 1, mx + 0.85, spitze, 0.24); strich(mx + 1.5, YA + 1, mx + 0.85, spitze, 0.24);
    pinsel(WEISS, 1, L);
    for (let i = -5; i < 9; i += 1) { const x = -3.4 + i * 2, a = x > 0 ? sag(x) : 0, b = x + 2 > 0 ? sag(x + 2) : 0; eck(R.arm, F + x, YA + a, F + x + 2, YA + b, F + x + 2, YA + 1.35 + b, F + x, YA + 1.35 + a); }
    pinsel("#d93f2b", 1, L); kasten(F - 13.2, YA - 1.6, 2.2, 2.6); pinsel("#a82f22", 1, L); kasten(F - 13.2, YA - 1.6, 2.2, 0.6);
    // Warnlicht an der Spitze.
    pinsel("#ff4a3a", 1, 1); dreh(R.sonne, F + 14.5, YA + 1.5 + sag(14.4), 0.42, 0.42); if (Math.sin(t * 4) > 0.2) { pinsel("#ff6a4a", 0.7, 1, 1); dreh(R.licht, F + 14.5, YA + 1.5 + sag(14.4), 2.4, 2.4); }
    if (w) dreher.an = false;
    // Der Wagen: Raupen, die sich drehen, das Führerhaus, das Schild.
    const by = -0.95 + brumm;
    pinsel(WEISS, 1, L); steh(R.wagen, F - 8.0, by + 1.05, 7.6, 4.2);
    dreh(R.fahrer, F - 1.95 + clamp(state.S.vk * 0.012, -0.2, 0.2), by + 2.55, 1.05, 1.5, clamp(-state.S.vk * 0.015, -0.3, 0.3), 0.5, 0);
    steh(R.raupe, F - 7.1, by - 0.1, 6.4, 1.5); for (let i = 0; i < 6; i += 1) dreh(R.rad, F - 6.35 + i * 0.94, by + 0.66, 0.95, 0.95, -F / 0.47);
    steh(R.schild, F - 0.95, by + 0.05, 0.95, 3.1);
    if (licht.nacht > 0.2) { pinsel("#fff2c0", licht.nacht, 1, 1); dreh(R.licht, F - 0.4, by + 3.3, 2.2, 2.2); }
  }
  function maleKugel() {
    const o = state.o, S = state.S, p = seilPunkt(), L = licht.nacht * 0.5, dx = o.x - p.x, dy = o.y - p.y, r = Math.sqrt(dx * dx + dy * dy) || 1, w = Math.atan2(dx, -dy);
    blatt(1);
    // Die Bogenspur: Je schneller, desto länger und heller.
    const v = Math.sqrt(S.vx * S.vx + S.vy * S.vy), Q = state.spur;
    if (v > 7 && !state.nachlauf && state.phase !== "bereit") for (let i = 1; i < Q.length; i += 1) {
      const a = Q[i - 1], b = i === Q.length - 1 ? [o.x, o.y] : Q[i], ux = b[0] - a[0], uy = b[1] - a[1], l = Math.sqrt(ux * ux + uy * uy); if (l < 0.02) continue;
      const g = (i / Q.length) * K.R * 0.86, g0 = ((i - 1) / Q.length) * K.R * 0.86, nx = -uy / l, ny = ux / l;
      pinsel(v > 17 ? "#ffd05e" : "#fff6de", clamp((v - 7) / 14, 0, 1) * 0.55 * (i / Q.length), 0.7);
      flaeche(a[0] - nx * g0, a[1] - ny * g0, b[0] - nx * g, b[1] - ny * g, b[0] + nx * g, b[1] + ny * g, a[0] + nx * g0, a[1] + ny * g0);
    }
    // Das Seil: straff zwei gerade Stränge, schlaff ein Bogen.
    const lose = clamp((state.o.l - r) * 0.55, 0, 2.2), n = lose > 0.06 ? 7 : 1, ox = p.x + dx * (1 - 1.55 / r), oy = p.y + dy * (1 - 1.55 / r);
    // Nachts hell, sonst verschwindet es vor dem Himmel.
    pinsel(mischF(P.tinte, "#d3dcfa", licht.nacht * 0.85), 1, licht.nacht);
    for (const q of [-1, 1]) { let ax = p.x + q * 0.24, ay = p.y - 0.1; for (let i = 1; i <= n; i += 1) { const u = i / n, b = Math.sin(u * Math.PI) * lose, X = misch(p.x + q * 0.24, ox + q * 0.09, u) + b * (0.6 + 0.4 * q), Y = misch(p.y - 0.1, oy, u) - b * 0.3; strich(ax, ay, X, Y, 0.11); ax = X; ay = Y; } }
    pinsel(WEISS, 1, L); dreh(R.oese, p.x + dx * (1 - 1.42 / r), p.y + dy * (1 - 1.42 / r), 0.85, 0.85, w);
    dreh(R.kugel, o.x, o.y, 2.6, 2.6, w * 0.85);
    if (licht.nacht > 0.3) { pinsel("#ffe9b0", licht.nacht * 0.35, 1, 1); dreh(R.licht, o.x - 0.35, o.y + 0.4, 2.2, 2.2); }
    // Die Laufkatze.
    const kw = kippt(); pinsel(WEISS, 1, L); dreh(R.katze, p.x, p.y + 0.18, 2.0, 1.05, kw, 0.5, 0.2);
  }
  function malePuffs(vorn) {
    blatt(1);
    for (const T of PUFFS) {
      if (!T.da || T.vorn !== vorn) continue;
      const u = 1 - T.l / T.max, g = T.g * (u < 0.28 ? 0.35 + 0.65 * Math.sin((u / 0.28) * Math.PI * 0.5) : 1 + 0.25 * (u - 0.28)) * (u > 0.55 ? 1 - ((u - 0.55) / 0.45) ** 2 : 1) * 2;
      if (g < 0.05) continue;
      pinsel(T.f, 0.94 * T.a, schein(T.x) * 0.7); dreh(R[T.n === 0 ? "puff0" : T.n === 1 ? "puff1" : "puff2"], T.x, T.y, g, g, T.w);
    }
  }
  function maleTeile() {
    // Zuerst die Scherben (Blatt 0), dann alles andere – je Blatt ein Stapel.
    for (let s = 0; s < 2; s += 1) for (const T of TEILE) {
      if (!T.da || T.r.s !== s) continue;
      const a = T.a * Math.min(1, (T.l / T.max) * 4);
      if (T.sch >= 0) {
        const c = Math.cos(T.w), d = Math.sin(T.w);
        pinsel(WEISS, a, schein(T.x) * 0.7);
        scherbe(T.r, BRUCH[T.b], T.sch, T.x, T.y, T.bx, T.by, c, d, (((T.sch & 3) + 0.5) / 4) * T.bx, (((T.sch >> 2) + 0.5) / 4) * T.by);
      } else { pinsel(T.f, a, Math.max(T.hell, schein(T.x) * 0.7), T.dazu); dreh(T.r, T.x, T.y, T.bx, T.by, T.w); }
    }
  }
  // Steht gleich rechts vom Bild etwas Goldenes, glüht dort der Rand, und eine
  // Fahne zeigt sich: Niemand schwingt blind ins Denkmal.
  function maleVoraus() {
    const S = state.S, r = cam.l + view.breit / (cam.s / view.s);
    for (let i = S.i0; i < S.h.length; i += 1) {
      const H = S.h[i]; if (H.x0 > r + 8) break;
      if (H.x0 < r - 0.6 || (H.art !== "denkmal" && H.frei)) continue;
      const a = clamp((r + 8 - H.x0) / 2.5, 0, 1) * (0.75 + 0.25 * Math.sin(state.zeit * 7));
      blatt(1); pinsel(P.gold, a, 1); kasten(r - 0.34, 0, 0.4, 7); pinsel(P.gold, a * 0.55, 1, 0.7); dreh(R.licht, r, 3.5, 5, 11);
      pinsel(P.tinte, a, 1); kasten(r - 2.5, 7.4, 0.12, 2.5); pinsel(WEISS, a, 1); steh(R.fahne, r - 2.4, 8.7);
      return;
    }
  }
  function maleSchilder() {
    blatt(1);
    for (const Z of state.schilder) {
      const u = 1 - Z.l / Z.max, g = (1.25 + 0.34 * Math.min(6, Z.m)) * (u < 0.12 ? 0.4 + 5.6 * u : u < 0.2 ? 1.07 - (u - 0.12) * 0.9 : 1), t = `+${Z.p}`, b = 0.68 * g, a = u > 0.75 ? (1 - u) * 4 : 1;
      const x0 = clamp(Z.x, cam.l + (t.length * b) / 2 + 0.3, cam.l + view.breit - (t.length * b) / 2 - 0.3), y = Z.y + 2.2 * (1 - (1 - u) * (1 - u));
      if (Z.m > 1) { pinsel("#e3241b", a * 0.96, 1); dreh(R.stern, x0, y, g * (1.7 + t.length * 0.42), g * 1.9, 0.2 * Math.sin(Z.x)); }
      pinsel(Z.m > 1 ? "#ffe45c" : "#ffffff", a, 1);
      for (let i = 0; i < t.length; i += 1) dreh(R[`z${t[i]}`], x0 + (i - (t.length - 1) / 2) * b, y, 0.74 * g, g);
    }
  }
  function maleGeister() {
    blatt(1);
    for (const G of state.geister) {
      const f = G.c / 10, x = f + K.KX0 + G.a * K.QX, y = K.HJ - K.L0 - G.b * K.QL;
      if (x < cam.l - 3 || x > cam.l + view.breit + 3) continue;
      const c = /^#[0-9a-f]{6}$/i.test(G.farbe || "") ? G.farbe : "#d9e8ff", a = 0.42 * (G.blass ?? 1);
      pinsel(c, a, 1); kasten(x - 0.8, K.HJ, 1.6, 0.4); strich(x, K.HJ, x, y + 1, 0.12); dreh(R.sonne, x, y, 2.3, 2.3);
    }
  }

  function zeichnen() {
    if (!state.S || !view.cssW) return;
    orteSetzen(bildDt);
    lichtMischen(state.o.f);
    bild.aufrufe = 0; bild.rechtecke = 0;
    if (bild.ok) { if (gl.isContextLost()) return; gl.viewport(0, 0, canvas.width, canvas.height); } else { fg ||= canvas.getContext("2d"); if (!fg) return; fg.setTransform(1, 0, 0, 1, 0, 0); }
    toenen(licht.mal, licht.dazu);
    state.geister.length = 0;
    if (gegner && state.phase !== "bereit") (window.LernappGeist?.orte?.(gegner) || []).forEach((geist) => {
      // Wem zugeschaut wird, der ist schon der Kran selbst.
      if (geist.ziel) return;
      state.geister.push(geist);
    });
    maleFerne();
    kamera(cam.s, cam.l, cam.u);
    maleStrasse();
    blatt(0);
    const da = [];
    for (const H of state.S.h) { if (H.x0 > cam.l + view.breit + 6) break; if (H.x1 > cam.l - 6) da.push(bauVon(H)); }
    if (state.bauten.has(-1)) da.push(state.bauten.get(-1));
    for (const B of da) maleBau(B);
    for (const B of da) maleKipp(B);
    maleHaufen();
    blatt(1);
    for (const B of da) maleZeichen(B);
    malePuffs(false);
    maleTeile();
    if (state.geister.length) maleGeister();
    maleKran();
    malePuffs(true);
    maleKugel();
    if (state.phase !== "ende") maleVoraus();
    maleSchilder();
    if (state.blitz > 0.02) { pinsel("#fffdf0", state.blitz * state.blitz, 1); kasten(cam.l - 2, cam.u - 2, view.breit + 4, view.hoch + 6); }
    ausgeben();
    maleNamen();
  }
  let hudLeer = true;
  function maleNamen() {
    if (!state.geister.length) { if (!hudLeer) { hudG.setTransform(1, 0, 0, 1, 0, 0); hudG.clearRect(0, 0, hud.width, hud.height); hudLeer = true; } return; }
    hudG.setTransform(1, 0, 0, 1, 0, 0); hudG.clearRect(0, 0, hud.width, hud.height); hudG.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    window.LernappGeist.namen(hudG, state.geister.map((G) => { const f = G.c / 10, d = Math.round(f - state.o.f), x = f + K.KX0 + G.a * K.QX, y = K.HJ - K.L0 - G.b * K.QL + 1.4; return { ...G, sx: (x - cam.l) * cam.s, sy: view.cssH - (y - cam.u) * cam.s, weit: d ? `${d > 0 ? "+" : ""}${d} m` : "" }; }), { breit: view.cssW, hoch: view.cssH });
    hudLeer = false;
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  // Alle drei Schritte (33 ms) zählt die Hand: Dort wird sie gelesen,
  // gerundet und aufgezeichnet – der Kern rechnet nur mit diesen Zahlen.
  const EIN = K.EIN;
  let bildDt = 0;
  const ortVon = (S) => ({ a: state.zx, b: state.zl, c: Math.round(S.f * 10) });
  function handLesen(S) {
    if (S.tick === 0) { state.zx = kern.ZX_AB; state.zl = kern.ZL_AB; } else if (state.autopilot) { state.zx = state.autopilot.zx; state.zl = state.autopilot.zl; hand.x = K.KX0 + state.zx * K.QX; hand.l = K.L0 + state.zl * K.QL; } else { state.zx = kern.zuX(hand.x); state.zl = kern.zuL(hand.l); }
    gegner?.takt(state.punkte, ortVon(S));
  }
  function merkeVor(S) { const v = state.vor; v.f = S.f; v.kx = S.kx; v.l = S.l; v.x = S.x; v.y = S.y; }
  function schrittTun(S) {
    merkeVor(S);
    kern.schritt(S, state.zx, state.zl);
    if (S.tick % 2 === 0) { const l = state.spur.shift(); l[0] = S.x; l[1] = S.y; state.spur.push(l); }
    if (S.ereignis.length) ereignisse(S);
    if (S.punkte !== state.punkte) { state.punkte = S.punkte; shell.setCount(state.punkte); }
  }
  function spielTakt(dt) {
    const S = state.S;
    state.rest = Math.min(state.rest + dt * 1000, 400);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      if (state.autopilot) pilot.ziel(S, state.autopilot);
      if (S.tick % EIN === 0) handLesen(S);
      schrittTun(S);
    }
    if (S.aus) state.rest = 0;
  }

  // Alles, was nur zum Bild gehört.
  function nebenbei(dt) {
    const S = state.S, laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    state.stoss = Math.max(0, state.stoss - dt * 2.4);
    state.blitz = Math.max(0, state.blitz - dt * 4.5);
    state.zoom = Math.max(0, state.zoom - dt * 2.2);
    satz.t += dt;
    // Der Ausleger biegt sich mit dem Zug im Seil und federt nach.
    const last0 = laeuft ? clamp(S.zug / 900, 0, 1.2) : 0.12;
    state.ruckV += ((last0 - state.ruck) * 260 - state.ruckV * 9) * dt; state.ruck = clamp(state.ruck + state.ruckV * dt, -0.7, 1.5);
    for (let i = state.schilder.length - 1; i >= 0; i -= 1) { state.schilder[i].l -= dt; if (state.schilder[i].l <= 0) state.schilder.splice(i, 1); }
    // Der Föhn: erst Blätter und Streifen, dann die Böe.
    const W = S.wind, wind = W && laeuft ? (W.da ? S.bw / 20 : W.s * 0.34 * clamp(W.t / 0.5, 0, 1)) : 0;
    state.wind += (wind - state.wind) * Math.min(1, dt * 8);
    if (W && laeuft && Math.random() < dt * (ruhig() ? 14 : W.da ? 60 : 34)) {
      const s = W.s, y = 1 + Math.random() * 19, x = s > 0 ? cam.l - 1 : cam.l + view.breit + 1, v = (W.da ? 24 : 13) * (0.8 + Math.random() * 0.5);
      if (Math.random() < 0.55) teil(R.strich, x, y, s * v * 1.3, 0, 1, 1.4, { f: "#ffffff", a: 0.6, bx: 4.4, by: 0.34, fall: 0, luft: 0, hell: 0.7 });
      else teil(R.weiss1, x, y * 0.7, s * v * 0.8, streu(3), 0.42, 2, { f: ["#e07a3f", "#eeb033", "#8b9a46"][Math.floor(Math.random() * 3)], by: 0.6, fall: 1.5, luft: 0.05, vw: streu(12) });
    }
    if (state.bauten.size > 26) for (const [id, B] of state.bauten) if (B.H.x1 < state.o.f - 26) state.bauten.delete(id);
    bautenTakt(dt);
    teileTakt(dt);
    todTakt(dt);
    vorspannTakt(dt);
    // Diesel: ein Wölklein aus dem Auspuff.
    if (laeuft && Math.random() < dt * (3 + S.vf)) puff(S.f - 5.3, 4.5, -1.5 - Math.random(), 2.5, 0.35, 0.8, licht.nacht > 0.5 ? "#8088ac" : "#e9dfe0", false, 1);
  }
  function takt(dt) {
    state.zeit += dt;
    if (!state.autopilot) tastenTakt(dt);
    let db = dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) {
      // Ein kurzes Innehalten beim grossen Schlag: Die Spielzeit steht mit.
      if (state.halt > 0) { const h = Math.min(state.halt, dt); state.halt -= h; db = dt - h * 0.85; spielTakt(dt - h); } else spielTakt(dt);
    } else if (state.phase === "spiel") {
      // Ist es aus, läuft die Uhr weiter: So sieht man das Ende beim
      // Zuschauen so lange wie damals.
      state.S.ms += dt * 1000;
      gegner?.takt(state.punkte, ortVon(state.S));
    }
    nebenbei(db);
    klangTakt();
    hinweisTakt();
  }
  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = Math.min(Math.max(0, (now - last) / 1000), 0.05);
    last = now;
    messen();
    bildDt = dt;
    takt(dt);
    zeichnen();
  }

  // Was das Bild zeigt: zwischen zwei Schritten des Kerns, oder das Pendeln
  // vor dem Start, oder das Ausschwingen am Ende. Und der Blick dazu.
  function orteSetzen(dt) {
    const S = state.S, v = state.vor, o = state.o, k = state.endet ? 1 : clamp(state.rest / K.TAKT_MS, 0, 1);
    o.f = misch(v.f, S.f, k); o.kx = misch(v.kx, S.kx, k); o.l = misch(v.l, S.l, k);
    if (state.nachlauf) { o.x = state.nachlauf.x; o.y = state.nachlauf.y; } else { o.x = misch(v.x, S.x, k); o.y = misch(v.y, S.y, k); }
    if (state.phase === "bereit") {
      const V = state.vorspann, w = V ? V.w : 0.075 * Math.sin(state.zeit * 2.4);
      if (V) { o.kx = V.kx; o.l = V.l; } else { o.kx = misch(o.kx, hand.x, 1); o.l = hand.l; }
      o.x = o.f + o.kx + o.l * Math.sin(w); o.y = K.HJ - o.l * Math.cos(w); state.sprung.x = o.x - (S.f + S.kx); state.sprung.y = o.y - (K.HJ - S.l); state.sprung.kx = o.kx - S.kx; state.sprung.l = o.l - S.l; state.sprung.t = 1;
    } else if (state.sprung.t > 0) {
      // Vom Bild vor dem Start weich in den Lauf des Kerns hinüber.
      state.sprung.t = Math.max(0, state.sprung.t - dt * 4.5);
      const u = state.sprung.t * state.sprung.t; o.x += state.sprung.x * u; o.y += state.sprung.y * u; o.kx += state.sprung.kx * u; o.l += state.sprung.l * u;
    }
    // Hochkant ist wenig Platz: Holt die Laufkatze nach rechts aus, blickt das
    // Bild mit – aber nie so weit, dass man die nächste Mauer aus den Augen verliert.
    const weit = clamp((Math.max(o.kx, o.x - o.f) - 7) * 0.8, 0, misch(2.6, 7, clamp((S.nah - 5) / 6, 0, 1))) * clamp((30 - view.breit) / 6, 0, 1);
    state.schwenk += ((state.phase === "bereit" ? 0 : weit) - state.schwenk) * Math.min(1, dt * 5);
    // Der Blick fährt mit dem Kran. Bei einem grossen Schlag rückt er heran,
    // am Ende geht er zu dem, woran es lag.
    const D = state.tod, u = D ? clamp(D.t / 0.8, 0, 1) : 0, z = ruhig() ? 0 : 0.035 * state.zoom * state.zoom + 0.16 * u * u * (3 - 2 * u), s1 = view.s * (1 + z);
    const l0 = o.f - view.links + state.schwenk, u0 = -view.boden, fx = D ? clamp(D.x, l0 + view.breit * 0.2, l0 + view.breit * 0.8) : clamp(o.x, l0 + view.breit * 0.2, l0 + view.breit * 0.8), fy = D ? D.y : clamp(o.y, 2, 12);
    const st = ruhig() ? 0 : state.stoss * state.stoss * 0.55;
    cam.zx = st * (0.7 * Math.sin(state.zeit * 71) + 0.3 * Math.sin(state.zeit * 113)); cam.zy = st * Math.sin(state.zeit * 89 + 1);
    cam.s = s1; cam.l = fx - ((fx - l0) * view.s) / s1 + cam.zx; cam.u = fy - ((fy - u0) * view.s) / s1 + cam.zy;
  }

  // ---------------------------------------------------------------------------
  // Der Vorspann: Beim ersten Mal zeigt die Kugel gleich, was sie kann.
  // ---------------------------------------------------------------------------
  function vorspannStarten() {
    const H = { id: -1, art: "backstein", x0: 5.5, x1: 10.7, w: 5.2, nf: 2, n: 3, k: 3, h: 3, fest: [1, 1, 1], sch: [0, 0, 0], frei: true, zuend: 0, tot: false, saat: 4711, raeumt: 0 };
    state.bauten.set(-1, bauNeu(H));
    state.vorspann = { t: 0, w: -0.46, v: 0, kx: 7.1, l: 12.4, H, los: false };
  }
  function vorspannSchlag() {
    const V = state.vorspann;
    if (!V || V.los) return;
    V.los = true;
    const B = state.bauten.get(-1), x = V.H.x0, y = 5.2;
    aufbrechen(B, x + 0.6, y, 2.5, 9, 4); einsturz(B, 1, 1, "kugel", 12);
    V.H.k = 1; V.rest = 0.55;
    teil(R.stern, x, y, 0, 0, 3.6, 0.11, { f: "#fffbe0", fall: 0, hell: 1, wuchs: 9 });
    state.stoss = 0.7; state.zoom = 0.7; state.ruckV -= 5; hopsen(x, 1);
    ton("abbruchbirne.stein", { laut: 0.8 }, 0); ton("abbruchbirne.einsturz", { laut: 0.8 }, 0);
  }
  function vorspannTakt(dt) {
    const V = state.vorspann;
    if (!V) return;
    V.t += dt;
    if (state.phase !== "bereit" && !V.los) vorspannSchlag();
    if (V.los && V.rest > 0) { V.rest -= dt; if (V.rest <= 0) { const B = state.bauten.get(-1); if (B) { einsturz(B, 0, 1, "druck", 0); V.H.k = 0; V.H.tot = true; } } }
    if (V.t < 0.35) return;
    if (V.t > 4.2 && Math.abs(V.w) < 0.1) { state.vorspann = null; return; }
    // Ein Pendel fürs Auge; nach dem Schlag schwingt es aus, und die Hand
    // bekommt die Laufkatze.
    V.v += (-(K.G / V.l) * Math.sin(V.w) - V.v * (V.los ? 1.5 : 0)) * dt; V.w += V.v * dt;
    if (!V.los && V.kx + V.l * Math.sin(V.w) > V.H.x0 - K.R) { vorspannSchlag(); V.v *= 0.55; }
    if (V.los) { const u = Math.min(1, dt * 1.8); V.kx += (hand.x - V.kx) * u; V.l += (hand.l - V.l) * u; }
  }

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  function buildPlatz() {
    const platz = shell.el("div", "abb-platz");
    feld = shell.el("div", "abb-feld");
    if (!canvas) grafikStarten();
    hinweisEl = shell.el("p", "abb-hinweis", "");
    hinweisEl.setAttribute("aria-hidden", "true");
    feld.append(canvas, hud, hinweisEl);
    platz.append(feld);
    return platz;
  }
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight), dpr = shellApi.bildpunkte(cssW, cssH, 2);
    const frei = Math.min(shellApi.frei?.(feld) || 0, cssH * 0.25);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return;
    view.cssW = cssW; view.cssH = cssH; view.dpr = dpr; view.frei = frei;
    // Hochkant zählt die Breite: der Kran links, davor so viel Strasse, wie
    // die Kugel erreicht. Darunter, wo der Daumen liegt, der Untergrund.
    // Oben bleibt der Ausleger unter der Leiste mit den Knöpfen (frei).
    view.s = Math.min(cssW / 21, (cssH - frei) / 25.4);
    view.breit = cssW / view.s; view.hoch = cssH / view.s; view.quer = cssW > cssH;
    view.boden = clamp(view.hoch - frei / view.s - 22.4, 2.8, view.hoch * 0.29);
    view.links = clamp(3.6 + (view.breit - 21) * 0.5, 3.6, 13.6);
    const w = Math.max(2, Math.round(cssW * dpr)), h = Math.max(2, Math.round(cssH * dpr));
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    if (hud.width !== w) hud.width = w;
    if (hud.height !== h) hud.height = h;
    hudLeer = false;
  }

  // ---------------------------------------------------------------------------
  // Hinweise für Neue: ein kurzer Satz dort, wo es zählt
  // ---------------------------------------------------------------------------
  let hinweisEl = null;
  let gesehen = {};
  try { gesehen = JSON.parse(window.localStorage.getItem(HINWEIS_KEY) || "{}") || {}; } catch { gesehen = {}; }
  const HINWEIS = {
    schwung: "Hin und her: Schwung holen",
    seil: "Weiter unten treffen zählt mehr",
    denkmal: "Golden: nicht berühren",
    kamin: "Fällt in Schlagrichtung",
    tank: "Reisst die Nachbarn mit",
    platte: "Beton braucht viel Schwung",
    raeumt: "Erst wenn der Rahmen fällt",
    foehn: "Föhn: gegenhalten",
  };
  function hinweisWaehlen() {
    const S = state.S, da = (n) => state.neuling || !gesehen[n];
    if (S.wind && da("foehn")) return ["foehn", S.f + 7, 13];
    for (let i = S.i0; i < S.h.length; i += 1) {
      const H = S.h[i], x = mitteVon(H);
      if (H.x0 > cam.l + view.breit - 3 || H.x0 > S.f + 19) break;
      if (H.x1 < S.f + 1) continue;
      const n = H.art === "denkmal" ? "denkmal" : H.raeumt && !H.frei ? "raeumt" : !H.tot && H.neu && HINWEIS[H.art] ? H.art : null;
      if (n && H.neu && da(n) && (n !== "kamin" || H.k === H.n)) return [n, x, Math.max(12.4, H.k * H.h + 1.8)];
      if (H.tot) continue;
      if (S.haeuser === 0 && state.neuling) return ["schwung", S.f + 6.5, 15.2];
      if (S.haeuser < 3 && S.meist < 2 && state.neuling) return ["seil", x, 12.4];
      break;
    }
    return null;
  }
  function hinweisTakt() {
    if (!hinweisEl) return;
    const w = state.phase === "spiel" && !state.endet && !state.hinweiseAus ? hinweisWaehlen() : null, n = w ? w[0] : "";
    if (n !== state.hinweis) {
      if (state.hinweis && !gesehen[state.hinweis]) { gesehen[state.hinweis] = 1; try { window.localStorage.setItem(HINWEIS_KEY, JSON.stringify(gesehen)); } catch { /* ohne Speicher */ } }
      state.hinweis = n;
      hinweisEl.classList.toggle("abb-hinweis-an", Boolean(n));
      if (n) { hinweisEl.textContent = HINWEIS[n]; hinweisEl.dataset.gold = n === "denkmal" || n === "raeumt" ? "1" : ""; state.hinweisBreit = hinweisEl.offsetWidth || 160; }
    }
    if (!w) return;
    // Steht dort gerade ein «+6», rückt der Hinweis darüber.
    const eng = state.schilder.some((Z) => Math.abs(Z.x - w[1]) < 7 && Math.abs(Z.y + 1.6 - w[2]) < 3);
    state.hinweisHoch = misch(state.hinweisHoch || 0, eng ? 3.4 : 0, 0.16);
    const b = state.hinweisBreit / 2 + 10, x = clamp((w[1] - cam.l) * cam.s, b, Math.max(b, view.cssW - b)), y = clamp(view.cssH - (w[2] + state.hinweisHoch - cam.u) * cam.s, 84, view.cssH - 40);
    hinweisEl.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
  }

  // ---------------------------------------------------------------------------
  // Zuschauen: derselbe Lauf, neu gerechnet
  // ---------------------------------------------------------------------------
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    kulisseAn();
  }
  function zuschauenTakt() {
    const lauf = zuschauer?.lauf, S = state.S;
    if (!lauf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), lauf.dauer);
    let n = 0;
    while (!state.endet && !S.aus && S.ms + K.TAKT_MS <= t + 1e-6 && n < 200) {
      if (S.tick === 0) { state.zx = kern.ZX_AB; state.zl = kern.ZL_AB; } else if (S.tick % EIN === 0) { const o = lauf.ort(S.ms); if (o) { state.zx = Math.round(o.a) || 0; state.zl = Math.round(o.b) || 0; } }
      schrittTun(S);
      n += 1;
    }
    state.rest = clamp(t - S.ms, 0, K.TAKT_MS);
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt mit der ersten Berührung – oder im Live-Modus zum
  // gemeinsamen Start (game-shell.js, live.los).
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    shell.setPhase("play");
    gegner?.takt(0, { a: kern.ZX_AB, b: kern.ZL_AB, c: 0 });
    gegner?.los();
    kulisseAn();
    kids()?.vibrate?.(8);
  }

  function startRun() {
    clearStep();
    stopLoop();
    kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    state.phase = "bereit";
    state.punkte = 0; state.grund = ""; state.endet = 0; state.dauer = 0; state.rest = 0; state.halt = 0;
    state.zx = kern.ZX_AB; state.zl = kern.ZL_AB;
    merkeVor(state.S);
    state.bauten.clear();
    state.schilder.length = 0;
    state.stoss = 0; state.ruck = 0; state.ruckV = 0; state.blitz = 0; state.zoom = 0; state.wind = 0; state.schwenk = 0;
    state.tod = null; state.nachlauf = null; state.vorspann = null; state.sprung = { x: 0, y: 0, kx: 0, l: 0, t: 0 };
    state.geister = [];
    for (const T of TEILE) T.da = false;
    for (const T of PUFFS) T.da = false;
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    state.hinweis = "";
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt);
    allesLos();
    hand.x = HAND_AB.x; hand.l = HAND_AB.l; hand.weg = 0; hand.tief = 0;
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    const satz0 = `${state.beruehrung ? "Zieh hin und her, auf und ab" : "Zieh mit Maus oder Pfeiltasten"}: Die Kugel muss jedes Haus mit rotem Kreuz einreissen, bevor der Kran da ist. Golden Gerahmtes nie berühren!`;
    shell.play.append(shell.el("p", "cm-prompt abb-prompt", satz0), buildPlatz());
    view.cssW = 0;
    messen();
    if (ersteRunde && !shell.live && !zuschauer) vorspannStarten();
    ersteRunde = false;
    orteSetzen(0);
    for (const p of state.spur) { p[0] = state.o.x; p[1] = state.o.y; }

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  function zaehleHoch(zielZahl) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || zielZahl <= 1) { zahl.textContent = String(zielZahl); return; }
    const dauer = Math.min(900, 200 + zielZahl * 4), start = performance.now();
    zahl.textContent = "0";
    const lauf = (now) => {
      if (!zahl.isConnected) return;
      const k = Math.min(1, (now - start) / dauer);
      zahl.textContent = String(Math.round(zielZahl * (1 - (1 - k) * (1 - k))));
      if (k < 1) window.requestAnimationFrame(lauf);
    };
    window.requestAnimationFrame(lauf);
  }

  const INS = { riegel: "ins Riegelhaus", backstein: "ins Backsteinhaus", fabrik: "in die Fabrik", kamin: "in den Kamin", glas: "ins Glashaus", platte: "in den Plattenbau", tank: "in den Gastank" };
  function grundText() {
    const H = state.S.opfer, was = H?.art === "denkmal" ? "das Denkmal" : "das bewohnte Haus";
    if (state.grund === "mauer") return `Der Kran fuhr ${INS[H?.art] || "in die Mauer"}`;
    if (state.grund === "denkmal") return "Die Kugel traf das Denkmal";
    if (state.grund === "bewohnt") return "Im Haus wohnten noch Leute";
    if (state.grund === "kamin") return `Der Kamin fiel auf ${was}`;
    if (state.grund === "druck") return `Der Gastank riss ${was} mit`;
    return "";
  }
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    state.phase = "ende";
    allesLos();
    const S = state.S, punkte = state.punkte;
    // Die Aufzeichnung reicht bis zur Tafel, auch wenn das Gerät am Schluss
    // stockte: Beim Zuschauen sieht man das Ende gleich lange.
    if (state.endet) { S.ms = Math.max(S.ms, state.dauer + ENDE_MS); gegner?.takt(punkte, ortVon(S)); }
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    // Gleich unter der Zahl, wie sie zustande kam: jedes Stockwerk eins, und
    // was dazukam, weil mehrere auf einmal fielen.
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: [
        { was: `${S.stock} ${S.stock === 1 ? "Stockwerk" : "Stockwerke"}`, punkte: S.stock },
        { was: S.meist > 1 ? `bis zu ${S.meist} auf einmal` : "mehrere auf einmal", punkte: S.extra },
      ],
      detail: [grundText(), `${Math.round((state.dauer || S.ms) / 1000)} Sekunden`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Abbruchbirne",
    area: "geschwindigkeit",
    accent: "#E5472F",
    accentDark: "#8e2416",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "wreckingBall", fassung: "a1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "wreckingBall", host, art: "tempo", fassung: "a1", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  const imFeld = (event) => { const r = (feld || host).getBoundingClientRect(); return [event.clientX - r.left, event.clientY - r.top]; };
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const [x, y] = imFeld(event);
    fingerAuf(event.pointerId, x, y, event.pointerType);
  });
  // Auch die Zwischenorte eines Fingers zählen nur als Weg: Der letzte genügt.
  window.addEventListener("pointermove", (event) => {
    if (!lenkbar()) return;
    if (event.pointerType === "mouse") { if (event.target.closest?.("button, a, input") || (hand.finger === null && !feld?.contains(event.target) && !host.contains(event.target))) return; const [x, y] = imFeld(event); zeigen(x, y); return; }
    if (hand.finger !== event.pointerId) return;
    const [x, y] = imFeld(event);
    fingerZu(x, y);
  });
  const fingerWeg = (event) => { if (hand.finger === event.pointerId) hand.finger = null; };
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  window.addEventListener("blur", allesLos);
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });

  // Tasten: Pfeile oder WASD.
  const TASTE = { ArrowLeft: "links", ArrowRight: "rechts", ArrowUp: "hoch", ArrowDown: "runter", a: "links", d: "rechts", w: "hoch", s: "runter", A: "links", D: "rechts", W: "hoch", S: "runter" };
  document.addEventListener("keydown", (event) => {
    const r = TASTE[event.key];
    if (!r || event.ctrlKey || event.metaKey || event.altKey || document.activeElement?.tagName === "INPUT") return;
    if (state.phase !== "bereit" && state.phase !== "spiel") return;
    event.preventDefault();
    if (event.repeat) return;
    if (!state.endet) tasten[r] = true;
    if (state.phase === "bereit" && !shell.live) losGehts();
  });
  document.addEventListener("keyup", (event) => { const r = TASTE[event.key]; if (r) tasten[r] = false; });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Die Strasse als Text: die ersten n Bauten – für die Prüfung «dieselbe Strasse».
  function kursText(n = 24) {
    const W = state.S.W;
    for (let i = 0; i < 400 && W.h.length < n; i += 1) kern.weltBis(W, W.x + 1);
    return W.h.slice(0, n).map((H) => `${H.art}${H.n}x${H.nf}@${Math.round(H.x0 * 10)}${H.raeumt ? "r" : ""}`).join(" ");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappAbbruchbirne = {
    K, kern, state, view, bild, cam, hand, takt, zeichnen, losGehts, kursText, pilot, pilotBauen, fuehren, allesLos, TEILE, PUFFS,
    // Der eingebaute Pilot spielt (true, oder seine Art) oder der Finger (false).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null;
    },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
