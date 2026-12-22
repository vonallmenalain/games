/*
 * fuchs.js – Fuchs und Meute.
 * ---------------------------------------------------------------------------
 * Eine Winternacht von oben: blaues Mondlicht auf dem Schnee, lange Schatten,
 * ein Hof mit warmen Fenstern. Der Fuchs kommt vom Hühnerhaus, und der
 * Hofhund ist wach. Jede Pfote, jedes Rutschen bleibt im Schnee liegen.
 *
 * Der Fuchs rennt immer. Links halten (linke Bildhälfte, A, Pfeil links)
 * dreht ihn nach links, rechts nach rechts; beide zusammen – oder die
 * Leertaste – schlagen einen Haken: Er bremst fast auf der Stelle, reisst
 * herum zu der Seite, die zuerst gehalten war, und braucht einen Moment, bis
 * er wieder rennt. Die Hunde sind schneller, drehen aber weiter. Erwischt ihn
 * einer, rennt er voll in einen Baum oder in ein Loch im Eis, ist es aus.
 *
 * Seine Waffe ist die Kurve: Ein Hund, der ihm dicht auf den Fersen ist,
 * sieht nur noch den Fuchs. Er kracht in Bäume, Zäune, Hecken, bricht im
 * dünnen Eis ein oder rennt in einen andern – und sitzt dann benommen im
 * Schnee: +5, rasch nacheinander +10, +20, +30. Dazu gibt es einen Punkt je
 * Sekunde und drei je Huhn.
 *
 * Die Meute wächst: die Bracke auf der Spur, der Windhund, der sich duckt und
 * geradeaus schiesst, der Sennenhund, der den Weg abschneidet, die Dogge, die
 * Zäune und andere Hunde niederwalzt, der Dackel, der so eng dreht wie der
 * Fuchs. Nach der Mondnacht kommen Schneefall, Nebel und das Morgenrot.
 *
 * Das Land wächst ohne Ende aus der Saat (zufall.js), in Ringen um den Hof;
 * auch wer wann dazukommt, hängt nur an ihr. Der Kern rechnet in festen
 * Schritten von 11 ms und nur mit + − × ÷ und Wurzel: Dieselbe Saat und
 * dieselben Eingaben geben überall denselben Lauf. Aufgezeichnet werden (für
 * geist.js) der Ort des Fuchses und die Eingaben; wer zuschaut (?zuschauen=),
 * sieht den Lauf aus Saat und Eingaben neu gerechnet, samt Meute und Spuren.
 *
 * Das Bild malt WebGL 2: den Schnee als Fläche mit Höhenkarte (die Spuren),
 * die Schatten als eigene Karte, alle Figuren aus einem selbst gemalten
 * Bilderbogen in einem Zug. Wo es fehlt oder verloren geht, malt eine
 * gewöhnliche Leinwand dieselben Figuren auf einfacheren Schnee.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "fuchs") return;

  const host = document.querySelector("#fux-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur das Land und wer wann dazukommt (eine einzige Zahl, die
  // Saat). Schnee, Funken und Fell nehmen eigene Zahlen.
  const zufall = window.LernappZufall?.fuer?.("foxHunt") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: Land, Fuchs, Meute und Pilot – ohne Bild und ohne Ton. Masse in
  // Metern, x nach rechts, y nach unten (wie im Bild), der Kurs 0 nach rechts
  // und −π/2 hinauf. Gerechnet wird nur mit + − × ÷ und Wurzel (sn, cs, at2
  // statt Math.sin …): So kommt auf jedem Gerät bis aufs letzte Bit dasselbe
  // heraus, und ein Lauf lässt sich überall genau nachrechnen.
  function kernBauen(Z = {}) {
    const PI = 3.141592653589793;
    const TAU = 2 * PI;
    const K = {
      // Ein Schritt (ms); alle EIN Schritte (33 ms) eine Probe.
      TAKT_MS: 11, EIN: 3,
      // Der Fuchs: Tempo V0, mit der Zeit bis V_PLUS mehr (die Hälfte davon
      // nach HALB Sekunden). W: so schnell dreht er (rad/s), TAU_W: so schnell
      // greift die Lenkung, GRIFF: so rasch folgt der Weg der Nase.
      V0: 7.2, V_PLUS: 3.0, HALB: 72,
      W: 3.75, TAU_W: 0.045, GRIFF: 0.075, GRIFF_EIS: 0.4,
      // Der Haken: höchstens HAK_S lang, HAK_W schnell gedreht, bis auf HAK_V
      // des Tempos gebremst; danach zieht er in ERHOL Sekunden wieder an und
      // kann nach HAK_PAUSE den nächsten schlagen.
      HAK_S: 0.27, HAK_MIN: 0.09, HAK_W: 11, HAK_V: 0.12, GRIFF_HAK: 0.095, HAK_PAUSE: 0.85, ERHOL: 0.42, NACH: 0.35,
      // Trefferflächen: der Fuchs an Bäumen, die Schnauze am Fuchs. STOSS: so
      // schnell (m/s, senkrecht) in einen Baum, und es ist aus – sanfter
      // schrammt er nur vorbei.
      FR: 0.18, BAUM: 0.86, FANG: 0.5, STOSS: 5,
      // Die Meute: um so viel schneller (samt HUND_PLUS über die Zeit), fern
      // vom Fuchs holt sie um FERN auf. Näher als BLIND0 sieht ein Hund nur
      // noch den Fuchs, ab BLIND1 sieht er alles.
      HUND_PLUS: 0.1, SPAET: 0.003, FERN: 0.45, BLIND0: 5.2, BLIND0_ENDE: 3.4, BLIND1: 9,
      PRALL: 5,                // so schnell aufeinander, und beide purzeln
      // Punkte: je Sekunde einer, je Huhn, je Hund (rasch nacheinander mehr).
      HUHN: 3, KETTE: [5, 10, 20, 30], KETTE_MS: 3000,
      FANG_HUHN: 0.95,
      // Woher Neue kommen, und wann einer den Weg abkürzt.
      NEU_R: 22, WEIT: 33, MAX: 10,
      // Das Land: Kachel, Baumraster, Ringe um den Hof.
      KACHEL: 8, RASTER: 4.6, STREU: 0.62,
      ZAUN_R: 26, ZAUN_N: 37, BACH_R: 60, BACH_B: 3.1, SEE_R: 133,
      ...Z,
    };
    const DT = K.TAKT_MS / 1000;
    const BRACKE = 0, WIND = 1, SENN = 2, DOGGE = 3, DACKEL = 4;
    // Die Arten: v Tempo (mal das des Fuchses), w Drehen (rad/s), g Griff (s),
    // r Radius, l Länge, sicht (mal), m Gewicht.
    const ARTEN = [
      { name: "Bracke", v: 1.1, w: 2.35, g: 0.12, r: 0.42, l: 1.5, sicht: 1, m: 1 },
      { name: "Windhund", v: 0.98, w: 2.2, g: 0.16, r: 0.36, l: 1.8, sicht: 0.9, m: 0.8 },
      { name: "Sennenhund", v: 1.08, w: 2.6, g: 0.11, r: 0.46, l: 1.55, sicht: 1.25, m: 1.1 },
      { name: "Dogge", v: 1.06, w: 1.55, g: 0.2, r: 0.62, l: 2.1, sicht: 0.7, m: 3 },
      { name: "Dackel", v: 0.92, w: 4.4, g: 0.07, r: 0.3, l: 1.25, sicht: 1, m: 0.5 },
    ];
    // Was ein Hund gerade tut.
    const JAGD = 0, DUCKEN = 1, SPRINT = 2, BREMSEN = 3, SPRUNG = 4, TAUMEL = 10, SITZT = 11, HEIM = 12;

    // --- Rechnen ---
    const klemm = (v, a, b) => (v < a ? a : v > b ? b : v);
    const misch = (a, b, k) => a + (b - a) * k;
    const wrap = (a) => a - TAU * Math.floor((a + PI) / TAU);
    function sn(a) {
      let x = wrap(a);
      if (x > PI / 2) x = PI - x;
      else if (x < -PI / 2) x = -PI - x;
      const q = x * x;
      return x * (1 + q * (-1 / 6 + q * (1 / 120 + q * (-1 / 5040 + q * (1 / 362880 - q / 39916800)))));
    }
    const cs = (a) => sn(a + PI / 2);
    function at2(y, x) {
      const ax = x < 0 ? -x : x, ay = y < 0 ? -y : y;
      if (ax === 0 && ay === 0) return 0;
      const a = ax > ay ? ay / ax : ax / ay;
      const s = a * a;
      let r = ((-0.0464964749 * s + 0.15931422) * s - 0.327622764) * s * a + a;
      if (ay > ax) r = PI / 2 - r;
      if (x < 0) r = PI - r;
      return y < 0 ? -r : r;
    }
    // Wie viel eines Rests in dt verschwindet (Zeitmass tau) – für den Piloten,
    // der gröber rechnet, dasselbe wie in lauter Einzelschritten.
    function anteil(dt, tau) {
      const e = DT / tau;
      if (e >= 1) return 1;
      let r = 1;
      for (let q = dt; q > DT * 0.5; q -= DT) r *= 1 - e;
      return 1 - r;
    }
    const lang = (x, y) => Math.sqrt(x * x + y * y);
    const weich = (k) => { const t = klemm(k, 0, 1); return t * t * (3 - 2 * t); };
    // Ein fester Wurf (0 … 1) für ein Feld und eine Sache.
    function wurf(saat, i, j, k) {
      let h = (saat ^ 0x9e3779b9) >>> 0;
      h = Math.imul(h ^ (i | 0), 0x85ebca6b); h ^= h >>> 13;
      h = Math.imul(h ^ (j | 0), 0xc2b2ae35); h ^= h >>> 16;
      h = Math.imul(h ^ (k | 0), 0x27d4eb2f); h ^= h >>> 15;
      h = Math.imul(h, 0x165667b1); h ^= h >>> 14;
      return (h >>> 0) / 4294967296;
    }
    // Weiches Rauschen (0 … 1).
    function rauschen(saat, x, y, k) {
      const i = Math.floor(x), j = Math.floor(y);
      const u = weich(x - i), v = weich(y - j);
      const a = wurf(saat, i, j, k), b = wurf(saat, i + 1, j, k), c = wurf(saat, i, j + 1, k), d = wurf(saat, i + 1, j + 1, k);
      return misch(misch(a, b, u), misch(c, d, u), v);
    }

    // --- Das Land ---
    // Alles hängt nur an Saat und Ort: Ringe um den Hof, in jede Richtung
    // dieselbe Folge – Matte, Weidezaun, Wald, Bach, Hecken und Heustadel,
    // Tannendickicht, der See; danach von vorn, dichter.
    const HOF = [
      { x: -7.6, y: 10.4, w: 9.5, h: 6.4, art: "haus", hoch: 4.6 },
      { x: 9.4, y: 12, w: 7.4, h: 5.4, art: "stall", hoch: 4.2 },
      { x: 0.2, y: 5.2, w: 2.5, h: 1.9, art: "huehnerhaus", hoch: 1.7 },
      { x: 5.6, y: 6.2, w: 1.3, h: 1.4, art: "huette", hoch: 1.2 },
    ];
    const neueWelt = (saat) => ({ saat: saat >>> 0, kacheln: new Map() });
    const ZYKLUS = 122;
    function ring(W, x, y) {
      const r = lang(x, y) + 9 * (rauschen(W.saat, x / 24, y / 24, 1) - 0.5);
      const runde = r < 156 ? 0 : 1 + Math.floor((r - 156) / ZYKLUS);
      return { r: r - runde * ZYKLUS, runde };
    }
    // Wie tief im Eis (m, unter 0 daneben): der Bach und der See.
    function eis(W, x, y) {
      const { r } = ring(W, x, y);
      if (r < 48 || (r > 72 && r < 107)) return -9;
      const mb = 12 * (rauschen(W.saat, x / 17, y / 17, 2) - 0.5);
      const bach = K.BACH_B - Math.abs(r + mb - K.BACH_R);
      const see = 13 - Math.abs(r - K.SEE_R) + 20 * (rauschen(W.saat, x / 26, y / 26, 3) - 0.52);
      return bach > see ? bach : see;
    }
    // Wie dicht die Bäume stehen (0 … 1).
    function dichte(W, x, y) {
      const { r, runde } = ring(W, x, y);
      const licht = rauschen(W.saat, x / 15, y / 15, 4);
      const mehr = 0.06 * Math.min(3, runde);
      if (r < 9) return 0;
      if (r < 23) return 0.25;
      if (r < 29) return 0.12;
      if (r < 53) return (licht < 0.34 ? 0.14 : misch(0.34, 0.54, weich((r - 29) / 20))) + mehr;
      if (r < 70) return 0.2;
      if (r < 94) return 0.2 + mehr;
      if (r < 116) return (licht < 0.3 ? 0.16 : 0.62) + mehr;
      if (r < 150) return 0.14;
      return 0.32 + mehr;
    }
    const nr = (t, i, j) => (t * 8192 + (i + 4096)) * 8192 + (j + 4096);

    // Der Weidezaun rund um den Hof: n Pfosten auf einem unruhigen Kreis.
    function zaunPunkt(W, k) {
      const n = ((k % K.ZAUN_N) + K.ZAUN_N) % K.ZAUN_N;
      const a = (n / K.ZAUN_N) * TAU;
      const r = K.ZAUN_R + 5 * (rauschen(W.saat, cs(a) * 2.2 + 9, sn(a) * 2.2 + 9, 5) - 0.5);
      return { x: r * cs(a), y: r * sn(a) };
    }
    function zaunRing(W, x, y, weit, raus) {
      const r = lang(x, y);
      if (r < K.ZAUN_R - 6 - weit || r > K.ZAUN_R + 6 + weit) return;
      const m = Math.floor((at2(y, x) / TAU) * K.ZAUN_N);
      for (let k = m - 3; k <= m + 3; k += 1) {
        const n = ((k % K.ZAUN_N) + K.ZAUN_N) % K.ZAUN_N;
        if (wurf(W.saat, n, 0, 6) < 0.15) continue;
        const a = zaunPunkt(W, n), b = zaunPunkt(W, n + 1);
        raus.push({ id: nr(1, n, 0), art: "zaun", ax: a.x, ay: a.y, bx: b.x, by: b.y });
      }
    }
    // Heustadel auf der Matte und in den Feldern.
    function stadelBei(W, i, j) {
      if (wurf(W.saat, i, j, 7) > 0.62) return null;
      const x = (i + 0.2 + 0.6 * wurf(W.saat, i, j, 8)) * 22, y = (j + 0.2 + 0.6 * wurf(W.saat, i, j, 9)) * 22;
      const { r } = ring(W, x, y);
      if (r < 73 || r > 92) return null;
      return { id: nr(2, i, j), x, y, w: 3.6, h: 2.8, art: "stadel", hoch: 2.9 };
    }
    // Hecken und kurze Zäune in den Feldern.
    function heckeBei(W, i, j) {
      const z = wurf(W.saat, i, j, 10);
      if (z > 0.62) return null;
      const x = (i + 0.3 + 0.4 * wurf(W.saat, i, j, 11)) * 10.5, y = (j + 0.3 + 0.4 * wurf(W.saat, i, j, 12)) * 10.5;
      const { r } = ring(W, x, y);
      if (r < 71 || r > 95 || eis(W, x, y) > -5) return null;
      const si = Math.floor(x / 22), sj = Math.floor(y / 22);
      for (let a = si - 1; a <= si + 1; a += 1) for (let b = sj - 1; b <= sj + 1; b += 1) {
        const s = stadelBei(W, a, b);
        if (s && lang(s.x - x, s.y - y) < 6.5) return null;
      }
      const w = Math.floor(wurf(W.saat, i, j, 13) * 4) * (PI / 4) + 0.3 * (wurf(W.saat, i, j, 14) - 0.5);
      const l = 2.6 + 1.5 * wurf(W.saat, i, j, 15);
      return { id: nr(3, i, j), art: z < 0.4 ? "hecke" : "zaun", ax: x - cs(w) * l, ay: y - sn(w) * l, bx: x + cs(w) * l, by: y + sn(w) * l };
    }
    function streckeWeit(s, x, y) {
      const ux = s.bx - s.ax, uy = s.by - s.ay;
      const k = klemm(((x - s.ax) * ux + (y - s.ay) * uy) / (ux * ux + uy * uy), 0, 1);
      return lang(x - s.ax - ux * k, y - s.ay - uy * k);
    }
    // Ein Baum im Raster (i, j) – oder keiner. Zwischen zwei Bäumen bleiben
    // immer gut anderthalb Meter.
    const GROESSE = [0.62, 0.74, 0.88, 1.02];
    function baumBei(W, i, j) {
      // Jede zweite Reihe um eine halbe Zelle versetzt: So bleibt keine Gasse
      // durch den ganzen Wald offen.
      const x = (i + (j & 1 ? 0.75 : 0.25) + (wurf(W.saat, i, j, 20) - 0.5) * 2 * 0.17) * K.RASTER;
      const y = (j + 0.5 + (wurf(W.saat, i, j, 21) - 0.5) * 2 * 0.17) * K.RASTER;
      if (wurf(W.saat, i, j, 22) >= dichte(W, x, y)) return null;
      // Der Start ist frei: ein breiter Weg hinauf.
      if (x > -2.6 && x < 2.6 && y < 2 && y > -15) return null;
      for (const h of HOF) if (x > h.x - h.w / 2 - 2 && x < h.x + h.w / 2 + 2 && y > h.y - h.h / 2 - 2 && y < h.y + h.h / 2 + 2) return null;
      if (eis(W, x, y) > -1.6) return null;
      const zr = [];
      zaunRing(W, x, y, 2, zr);
      for (const s of zr) if (streckeWeit(s, x, y) < 1.9) return null;
      const { r: rr } = ring(W, x, y);
      if (rr > 66 && rr < 100) {
        const hi = Math.floor(x / 10.5), hj = Math.floor(y / 10.5);
        for (let a = hi - 1; a <= hi + 1; a += 1) for (let b = hj - 1; b <= hj + 1; b += 1) {
          const s = heckeBei(W, a, b);
          if (s && streckeWeit(s, x, y) < 2.3) return null;
        }
      }
      if (rr > 66 && rr < 100) {
        const si = Math.floor(x / 22), sj = Math.floor(y / 22);
        for (let a = si - 1; a <= si + 1; a += 1) for (let b = sj - 1; b <= sj + 1; b += 1) {
          const s = stadelBei(W, a, b);
          if (s && Math.abs(s.x - x) < 4 && Math.abs(s.y - y) < 3.6) return null;
        }
      }
      const g = wurf(W.saat, i, j, 23);
      // Auf der Matte Obstbäume (kahl, dünner Stamm), im Dickicht auch Felsen.
      const art = rr < 27 && wurf(W.saat, i, j, 24) < 0.55 ? "obst" : rr > 96 && wurf(W.saat, i, j, 24) < 0.16 ? "fels" : "tanne";
      const v = Math.floor(g * 4);
      return { id: nr(4, i, j), x, y, r: art === "obst" ? 0.4 : GROESSE[v], v, art, dreh: wurf(W.saat, i, j, 25) * TAU };
    }
    // Dünnes Eis: Es trägt nur den Fuchs.
    function duennBei(W, i, j) {
      if (wurf(W.saat, i, j, 30) > 0.6) return null;
      const x = (i + 0.25 + 0.5 * wurf(W.saat, i, j, 31)) * 6.2, y = (j + 0.25 + 0.5 * wurf(W.saat, i, j, 32)) * 6.2;
      const tief = eis(W, x, y);
      if (tief < 1.5) return null;
      return { id: nr(5, i, j), x, y, r: Math.min(2.2, tief * 0.62 + 0.25 * wurf(W.saat, i, j, 33)) };
    }
    // Ein Huhn: dicht an einem Baum (am liebsten zwischen zweien), auf dünnem
    // Eis, das erste nah am Start.
    function huhnBei(W, i, j) {
      if (i === 0 && j === -2) return { id: nr(6, i, j), x: 1.6 * (wurf(W.saat, 0, 0, 40) < 0.5 ? -1 : 1), y: -12.5 };
      if (wurf(W.saat, i, j, 41) > 0.7) return null;
      const x = (i + wurf(W.saat, i, j, 42)) * 12, y = (j + wurf(W.saat, i, j, 43)) * 12;
      if (lang(x, y) < 11) return null;
      if (eis(W, x, y) > 1) {
        const a = Math.floor(x / 6.2), b = Math.floor(y / 6.2);
        const d = duennBei(W, a, b);
        return d ? { id: nr(6, i, j), x: d.x, y: d.y } : null;
      }
      const bi = Math.floor(x / K.RASTER), bj = Math.floor(y / K.RASTER);
      for (let n = 0; n < 9; n += 1) {
        const a = bi + (n % 3) - 1, b = bj + Math.floor(n / 3) - 1;
        const B = baumBei(W, a, b);
        if (!B) continue;
        const N = baumBei(W, a + 1, b) || baumBei(W, a, b + 1) || baumBei(W, a - 1, b) || baumBei(W, a, b - 1);
        if (N) return { id: nr(6, i, j), x: (B.x + N.x) / 2, y: (B.y + N.y) / 2 };
        const w = wurf(W.saat, i, j, 44) * TAU;
        return { id: nr(6, i, j), x: B.x + cs(w) * (B.r + 0.85), y: B.y + sn(w) * (B.r + 0.85) };
      }
      return null;
    }

    // Eine Kachel: was darin steht (eigen, fürs Bild) und was hineinragt
    // (b Bäume, s Strecken, q Häuser, d dünnes Eis, h Hühner – für die Stösse).
    function kachel(W, cx, cy) {
      const key = nr(0, cx, cy);
      const da = W.kacheln.get(key);
      if (da) return da;
      const C = K.KACHEL;
      const x0 = cx * C, y0 = cy * C, x1 = x0 + C, y1 = y0 + C;
      const T = { cx, cy, b: [], s: [], q: [], d: [], h: [], eigen: { b: [], s: [], q: [], d: [], h: [] }, eis: false };
      W.kacheln.set(key, T);
      const drin = (x, y) => x >= x0 && x < x1 && y >= y0 && y < y1;
      const ragt = (x, y, m) => x > x0 - m && x < x1 + m && y > y0 - m && y < y1 + m;
      const R = K.RASTER;
      for (let i = Math.floor((x0 - 4.5) / R); i <= Math.floor((x1 + 4.5) / R); i += 1) for (let j = Math.floor((y0 - 3) / R); j <= Math.floor((y1 + 3) / R); j += 1) {
        const B = baumBei(W, i, j);
        if (!B) continue;
        if (ragt(B.x, B.y, 1.9)) T.b.push(B);
        if (drin(B.x, B.y)) T.eigen.b.push(B);
      }
      const strecke = (s) => {
        if (!s) return;
        const m = 0.9;
        if (Math.min(s.ax, s.bx) - m < x1 && Math.max(s.ax, s.bx) + m > x0 && Math.min(s.ay, s.by) - m < y1 && Math.max(s.ay, s.by) + m > y0) T.s.push(s);
        if (drin((s.ax + s.bx) / 2, (s.ay + s.by) / 2)) T.eigen.s.push(s);
      };
      const zr = [];
      zaunRing(W, x0 + C / 2, y0 + C / 2, C, zr);
      zr.forEach(strecke);
      const mitte = ring(W, x0 + C / 2, y0 + C / 2).r;
      if (mitte > 58 && mitte < 108) {
        for (let i = Math.floor((x0 - 6) / 10.5); i <= Math.floor((x1 + 6) / 10.5); i += 1) for (let j = Math.floor((y0 - 6) / 10.5); j <= Math.floor((y1 + 6) / 10.5); j += 1) strecke(heckeBei(W, i, j));
      }
      const haus = (q) => {
        if (!q) return;
        const m = 1.3;
        if (q.x - q.w / 2 - m < x1 && q.x + q.w / 2 + m > x0 && q.y - q.h / 2 - m < y1 && q.y + q.h / 2 + m > y0) T.q.push(q);
        if (drin(q.x, q.y)) T.eigen.q.push(q);
      };
      if (mitte < 34) HOF.forEach(haus);
      if (mitte > 58 && mitte < 108) {
        for (let i = Math.floor((x0 - 4) / 22); i <= Math.floor((x1 + 4) / 22); i += 1) for (let j = Math.floor((y0 - 4) / 22); j <= Math.floor((y1 + 4) / 22); j += 1) haus(stadelBei(W, i, j));
      }
      if ((mitte > 38 && mitte < 82) || mitte > 96) {
        for (let i = 0; i <= 4 && !T.eis; i += 1) for (let j = 0; j <= 4; j += 1) if (eis(W, x0 + (C * i) / 4, y0 + (C * j) / 4) > -0.8) { T.eis = true; break; }
        if (T.eis) for (let i = Math.floor((x0 - 3) / 6.2); i <= Math.floor((x1 + 3) / 6.2); i += 1) for (let j = Math.floor((y0 - 3) / 6.2); j <= Math.floor((y1 + 3) / 6.2); j += 1) {
          const d = duennBei(W, i, j);
          if (!d) continue;
          if (ragt(d.x, d.y, d.r + 0.2)) T.d.push(d);
          if (drin(d.x, d.y)) T.eigen.d.push(d);
        }
      }
      for (let i = Math.floor((x0 - 8) / 12); i <= Math.floor((x1 + 8) / 12); i += 1) for (let j = Math.floor((y0 - 8) / 12); j <= Math.floor((y1 + 8) / 12); j += 1) {
        const h = huhnBei(W, i, j);
        if (!h) continue;
        if (ragt(h.x, h.y, 1.2)) T.h.push(h);
        if (drin(h.x, h.y)) T.eigen.h.push(h);
      }
      return T;
    }
    const kachelBei = (W, x, y) => kachel(W, Math.floor(x / K.KACHEL), Math.floor(y / K.KACHEL));

    // --- Der Lauf ---
    // Wer wann dazukommt: jede Art zuerst allein, dann ein Paar; ab einer
    // Minute kommen sie in Rudeln aus der Saat – erst zu zweit, dann zu dritt
    // und zu viert, immer rascher, dazwischen ein Atemzug.
    const FOLGE = [
      [9, BRACKE, 0], [17, WIND, 1], [25, SENN, 2], [32, BRACKE, 3], [32.5, BRACKE, 3], [40, DOGGE, 4], [47, WIND, 5], [47.6, BRACKE, 5], [55, DACKEL, 6],
    ];
    const RUDEL_AB = 62;
    // t wann, art, rudel (alle eines Rudels kommen von derselben Seite), platz darin.
    function gastBei(W, n) {
      if (!W.gaeste) {
        W.gaeste = FOLGE.map((q, i) => ({ t: q[0], art: q[1], rudel: q[2], platz: i && FOLGE[i - 1][2] === q[2] ? 1 : 0, leit: i && FOLGE[i - 1][2] === q[2] ? FOLGE[i - 1][1] : q[1] }));
        W.rudel = 0;
        W.rudelT = RUDEL_AB;
      }
      while (W.gaeste.length <= n) {
        const r = W.rudel, viele = r < 3 ? 2 : r < 8 ? 3 : r < 15 ? 4 : 5;
        let leit = BRACKE;
        for (let i = 0; i < viele; i += 1) {
          const z = wurf(W.saat, r, i, 50);
          const art = i === 0 ? (z < 0.24 ? BRACKE : z < 0.48 ? WIND : z < 0.74 ? SENN : z < 0.88 ? DOGGE : DACKEL) : z < 0.6 ? BRACKE : z < 0.78 ? SENN : z < 0.92 ? WIND : DACKEL;
          if (i === 0) leit = art;
          W.gaeste.push({ t: W.rudelT + i * 0.4, art, rudel: 100 + r, platz: i, leit });
        }
        W.rudel += 1;
        W.rudelT += 5 + 4 * (8 / (8 + r));
      }
      return W.gaeste[n];
    }
    const SPUR_N = 128;
    function neuerHund(S, art, x, y, h) {
      const D = { id: S.hundNr, art, x, y, h, vx: 0, vy: 0, v: 0, w: 0, z: JAGD, t: 0, pause: 0.6, seite: S.hundNr % 2 ? 1 : -1, sicht: 9, dist: 20, hoch: 0, wo: "", zaeh: 0 };
      S.hundNr += 1;
      S.hunde.push(D);
      return D;
    }
    function neuerLauf(W) {
      const S = {
        W, tick: 0, ms: 0, aus: false, grund: "", wer: -1, probe: false, ereignis: [],
        f: { x: 0, y: 0, h: -PI / 2, vx: 0, vy: 0, w: 0, tempo: 0.35, hak: 0, hakT: 0, hakDir: -1, pause: 0, dir: -1, dreh: 0, gerade: 0, eis: false, hecke: false },
        e: 0, fr: K.FR,
        spurX: new Float64Array(SPUR_N), spurY: new Float64Array(SPUR_N), spurI: 0,
        hunde: [], hundNr: 0, gast: 0,
        punkte: 0, zeitP: 0, hundP: 0, huhnP: 0, ko: 0, huehner: 0, kette: 0, koMs: -1e9, beste: 0, haken: 0,
        geholt: new Set(), kaputt: new Set(), loecher: new Set(),
      };
      for (let i = 0; i < SPUR_N; i += 1) { S.spurX[i] = 0; S.spurY[i] = i * 0.16; }
      S.spurI = 0;
      // Der erste Hund springt aus seiner Hütte neben dem Hühnerhaus.
      const D = neuerHund(S, BRACKE, 5.6, 8, PI * 0.95);
      D.pause = 0;
      return S;
    }
    // Für den Piloten: ein Abbild, das die Runde nicht berührt.
    function kopie(S) {
      return {
        ...S, probe: true, ereignis: [], f: { ...S.f }, hunde: S.hunde.map((D) => ({ ...D })),
        spurX: S.spurX.slice(), spurY: S.spurY.slice(), geholt: new Set(S.geholt), kaputt: new Set(S.kaputt), loecher: new Set(S.loecher),
      };
    }
    const reife = (t) => t / (t + K.HALB);                    // 0 … 1 über die Zeit
    const fuchsTempo = (t) => K.V0 + K.V_PLUS * reife(t);
    const melde = (S, e) => { if (!S.probe) S.ereignis.push(e); };

    // Wo der Fuchs vor s Sekunden war.
    function spurBei(S, s) {
      const n = klemm(Math.round(s / 0.022), 0, SPUR_N - 1);
      const i = (S.spurI + n) % SPUR_N;
      return i;
    }

    // --- Der Fuchs ---
    // e: 0 geradeaus, 1 links, 2 rechts, 3 Haken nach links, 4 nach rechts.
    function fuchsSchritt(S, e, dt) {
      const F = S.f;
      const t = S.ms / 1000;
      const v0 = fuchsTempo(t);
      const willHaken = e >= 3;
      const neu = willHaken && S.e < 3;
      if (neu) F.wunsch = 0.12;                                // knapp zu früh gedrückt zählt noch
      else F.wunsch = willHaken ? Math.max(0, (F.wunsch || 0) - dt) : 0;
      if (F.wunsch > 0 && F.pause <= 0 && F.hak <= 0) {
        F.hak = K.HAK_S;
        F.hakT = 0;
        F.hakDir = e === 3 ? -1 : 1;
        F.wunsch = 0;
        S.haken += 1;
        melde(S, { art: "haken", x: F.x, y: F.y, h: F.h, dir: F.hakDir });
      }
      S.e = e;
      const tief = kachelBei(S.W, F.x, F.y).eis ? eis(S.W, F.x, F.y) : -9;
      const aufEis = tief > 0.15;
      if (aufEis !== F.eis) { F.eis = aufEis; if (aufEis) melde(S, { art: "eis", x: F.x, y: F.y }); }
      let soll, tauW = K.TAU_W, griff = aufEis ? K.GRIFF_EIS : K.GRIFF, v = v0;
      if (F.hak > 0) {
        F.hakT += dt;
        F.hak -= dt;
        soll = F.hakDir * K.HAK_W;
        tauW = 0.02;
        if (!aufEis) griff = K.GRIFF_HAK;
        v = v0 * K.HAK_V;
        // Wer früher loslässt, dreht weniger weit.
        if (!willHaken && F.hakT >= K.HAK_MIN) F.hak = 0;
        if (F.hak <= 0) { F.hak = 0; F.pause = K.HAK_PAUSE; F.tempo = K.NACH; F.w *= 0.25; }
      } else {
        const dir = e === 1 || e === 3 ? -1 : e === 2 || e === 4 ? 1 : 0;
        if (dir) F.dir = dir;
        soll = dir * K.W;
        if (F.pause > 0) F.pause = Math.max(0, F.pause - dt);
        F.tempo = Math.min(1, F.tempo + (dt / K.ERHOL) * (1 - K.NACH));
        v = v0 * F.tempo * (dir ? 0.96 : 1) * (F.hecke ? 0.72 : 1);
      }
      F.w += (soll - F.w) * anteil(dt, tauW);
      F.h = wrap(F.h + F.w * dt);
      const k = anteil(dt, griff);
      F.vx += (cs(F.h) * v - F.vx) * k;
      F.vy += (sn(F.h) * v - F.vy) * k;
      F.x += F.vx * dt;
      F.y += F.vy * dt;
      // Wie weit er sich schon im selben Sinn dreht (rad): Wer kreist, dem
      // schneidet die Meute den Weg ab.
      if (Math.abs(F.w) > 1 && (F.w > 0) === (F.dreh > 0)) F.dreh += F.w * dt;
      else if (Math.abs(F.w) > 1) F.dreh = F.w * dt;
      else F.dreh *= 1 - Math.min(1, dt * 1.6);
      // Wie lange er schon geradeaus rennt: Wer keine Haken schlägt, den holen
      // sie, ohne die Bäume aus den Augen zu verlieren.
      F.gerade = F.w > 1.2 || F.w < -1.2 ? 0 : F.gerade + dt;

      // Bäume, Häuser, Wasser, Hecken, Hühner.
      const T = kachelBei(S.W, F.x, F.y);
      for (const B of T.b) {
        const dx = F.x - B.x, dy = F.y - B.y, rr = B.r * K.BAUM + S.fr;
        const d2 = dx * dx + dy * dy;
        if (d2 < rr * rr) { stossFuchs(S, dx, dy, Math.sqrt(d2), rr, B.art === "fels" ? "fels" : "baum", B); if (S.aus) return; }
      }
      for (const q of T.q) {
        const nx = klemm(F.x, q.x - q.w / 2, q.x + q.w / 2), ny = klemm(F.y, q.y - q.h / 2, q.y + q.h / 2);
        const dx = F.x - nx, dy = F.y - ny, d2 = dx * dx + dy * dy;
        if (d2 < S.fr * S.fr) { stossFuchs(S, dx, dy, Math.sqrt(d2), S.fr, "haus", q); if (S.aus) return; }
      }
      let inHecke = false;
      for (const s of T.s) if (s.art === "hecke" && !S.kaputt.has(s.id) && streckeWeit(s, F.x, F.y) < 0.62) inHecke = true;
      if (inHecke && !F.hecke) melde(S, { art: "hecke", x: F.x, y: F.y });
      F.hecke = inHecke;
      for (const d of T.d) {
        if (!S.loecher.has(d.id)) continue;
        if (lang(F.x - d.x, F.y - d.y) < d.r * 0.82) { sterben(S, "wasser", -1); return; }
      }
      for (const h of T.h) {
        if (S.geholt.has(h.id)) continue;
        if (lang(F.x - h.x, F.y - h.y) < K.FANG_HUHN) {
          S.geholt.add(h.id);
          S.huehner += 1;
          S.huhnP += K.HUHN;
          melde(S, { art: "huhn", x: h.x, y: h.y, punkte: K.HUHN });
        }
      }
    }
    function stossFuchs(S, dx, dy, d, rr, was, ding) {
      const F = S.f;
      const nx = d > 1e-6 ? dx / d : 0, ny = d > 1e-6 ? dy / d : -1;
      const vn = -(F.vx * nx + F.vy * ny);
      // Nur ein harter Stoss wirft ihn um.
      if (vn > K.STOSS) { sterben(S, was, -1); return; }
      // Nur gestreift: Er schrammt vorbei und verliert Tempo.
      F.x += nx * (rr - d);
      F.y += ny * (rr - d);
      if (vn > 0) { F.vx += nx * vn; F.vy += ny * vn; }
      if (F.streif !== ding.id || !(S.ms - (F.streifMs || -1e9) < 500)) {
        F.streif = ding.id;
        F.streifMs = S.ms;
        F.tempo = Math.min(F.tempo, 0.62);
        melde(S, { art: "streif", x: F.x - nx * 0.3, y: F.y - ny * 0.3, id: ding.id });
      }
    }
    function sterben(S, grund, wer) {
      S.aus = true;
      S.grund = grund;
      S.wer = wer;
      melde(S, { art: "aus", grund, wer, x: S.f.x, y: S.f.y });
    }

    // --- Die Meute ---
    function vorhalt(S, T) {
      const F = S.f;
      const m = F.h + klemm(F.w, -2.4, 2.4) * T * 0.4;
      const v = lang(F.vx, F.vy) * T * 0.92;
      ziel.x = F.x + cs(m) * v;
      ziel.y = F.y + sn(m) * v;
    }
    const ziel = { x: 0, y: 0 };
    // Kreist der Fuchs, laufen sie dorthin, wo er in T Sekunden auf seinem
    // Kreis sein wird – quer durch die Mitte.
    function imKreis(S, D, v) {
      const F = S.f, w = F.w || 0.01, vv = lang(F.vx, F.vy);
      const R = vv / w, h = at2(F.vy, F.vx);
      const mx = F.x - sn(h) * R, my = F.y + cs(h) * R;
      let T = 0.2;
      for (let n = 0; n < 3; n += 1) {
        const a = h - PI / 2 + w * T;
        ziel.x = mx + cs(a) * R; ziel.y = my + sn(a) * R;
        T = klemm(lang(ziel.x - D.x, ziel.y - D.y) / v, 0.05, 1.6);
      }
    }
    // Ein Hund purzelt: Punkte, rasch nacheinander immer mehr.
    function umwerfen(S, D, wo, x, y, dreh) {
      if (D.z >= TAUMEL) return;
      D.z = TAUMEL;
      D.t = 0;
      D.wo = wo;
      D.w = dreh;
      D.hoch = 0;
      S.kette = S.ms - S.koMs <= K.KETTE_MS ? S.kette + 1 : 1;
      S.koMs = S.ms;
      const p = K.KETTE[Math.min(S.kette, K.KETTE.length) - 1];
      S.ko += 1;
      S.hundP += p;
      if (S.kette > S.beste) S.beste = S.kette;
      melde(S, { art: "ko", hund: D.id, rasse: D.art, wo, x, y, punkte: p, kette: S.kette });
    }

    function hundSchritt(S, D, dt) {
      const A = ARTEN[D.art], F = S.f;
      const t = S.ms / 1000;
      D.t += dt;
      if (D.z === TAUMEL) {
        // Er überschlägt sich und bleibt sitzen.
        const k = Math.min(1, dt * (D.wo === "wasser" ? 7 : 2.6));
        D.vx -= D.vx * k; D.vy -= D.vy * k;
        D.x += D.vx * dt; D.y += D.vy * dt;
        D.w -= D.w * Math.min(1, dt * 2.4);
        D.h = wrap(D.h + D.w * dt);
        if (D.t > 0.9) { D.z = SITZT; D.t = 0; D.vx = 0; D.vy = 0; }
        return;
      }
      if (D.z === SITZT) { if (D.t > 5) { D.z = HEIM; D.t = 0; } return; }
      const dx = F.x - D.x, dy = F.y - D.y;
      const dist = lang(dx, dy);
      D.dist = dist;
      if (D.z === HEIM) {
        // Genug für heute: Er trottet davon.
        const a = at2(D.y, D.x) + PI;
        D.h = wrap(D.h + klemm(wrap(a - D.h), -2 * dt, 2 * dt));
        D.x += cs(D.h) * 1.6 * dt; D.y += sn(D.h) * 1.6 * dt;
        return;
      }
      const f = reife(t);
      const vf = fuchsTempo(t);
      // Nach zweieinhalb Minuten werden sie immer schneller: Ewig geht es nicht.
      let v = vf * A.v * (1 + K.HUND_PLUS * f + K.SPAET * Math.max(0, t - 150)) * (1 + K.FERN * klemm((dist - 7) / 7, 0, 1));
      // Der erste Hund muss erst aufwachen und kommt langsam in Fahrt.
      if (t < 9) v *= klemm((t - 1.1) / 0.8, 0, 1) * (0.8 + 0.2 * (t / 9));
      let w = A.w, griff = A.g;
      const blind0 = misch(K.BLIND0, K.BLIND0_ENDE, f) * (1 - 0.7 * klemm((F.gerade - 1.6) / 1.4, 0, 1));
      const tk = klemm((dist - blind0) / (K.BLIND1 - blind0), 0, 1);
      let sicht = A.sicht * (0.35 + 5.4 * tk);
      if (D.pause > 0) D.pause -= dt;
      ziel.x = F.x; ziel.y = F.y;
      const kreist = Math.abs(F.dreh) > 6.5 && F.hak <= 0 && t > 7;
      if (D.z === DUCKEN) {
        vorhalt(S, klemm(dist / (vf * 2), 0, 0.7));
        v = vf * 0.12; w = 4.5;
        if (D.t > 0.42) {
          D.z = SPRINT; D.t = 0;
          melde(S, { art: "sprint", x: D.x, y: D.y, hund: D.id });
        }
      } else if (D.z === SPRINT) {
        v = vf * 2.05; w = 0.5; sicht = 0.3; griff = 0.1;
        vorhalt(S, 0.15);
        const vorbei = dx * cs(D.h) + dy * sn(D.h) < -2.5;
        if (D.t > 1.15 || vorbei) { D.z = BREMSEN; D.t = 0; }
      } else if (D.z === BREMSEN) {
        v = vf * 0.35; griff = 0.3; w = 2.6; sicht = 0.3;
        if (D.t > 0.55) { D.z = JAGD; D.t = 0; D.pause = 1.3; }
      } else if (kreist) {
        imKreis(S, D, Math.max(4, D.v));
        w *= 1.5; griff *= 0.7;
      } else if (D.art === BRACKE) {
        // Die Nase auf der Spur: Sie läuft, wo er lief – mit der Zeit kürzt sie ab.
        if (dist > 2) {
          const i = spurBei(S, klemm((dist / v) * misch(0.6, 0.18, f), 0.02, 1.4));
          ziel.x = S.spurX[i]; ziel.y = S.spurY[i];
          if (dist > 6) { ziel.x += (-dy / dist) * D.seite * 1.4; ziel.y += (dx / dist) * D.seite * 1.4; }
        }
      } else if (D.art === WIND) {
        vorhalt(S, klemm(dist / v, 0, 0.8));
        const a = wrap(at2(ziel.y - D.y, ziel.x - D.x) - D.h);
        if (dist > 4.2 && dist < 11.5 && D.pause <= 0 && a > -0.45 && a < 0.45) {
          D.z = DUCKEN; D.t = 0;
          melde(S, { art: "ducken", x: D.x, y: D.y, hund: D.id });
        }
      } else if (D.art === SENN) {
        // Er schneidet den Weg ab.
        vorhalt(S, klemm((dist / v) * 1.15, 0, 1.7));
      } else if (D.art === DOGGE) vorhalt(S, klemm(dist / v, 0, 0.6));
      D.sicht = sicht;

      const cx = cs(D.h), cy = sn(D.h);
      const Tk = kachelBei(S.W, D.x, D.y);
      const tief = Tk.eis ? eis(S.W, D.x, D.y) : -9;
      const aufEis = tief > 0.15;
      if (aufEis) { griff *= 4.5; w *= 0.62; }
      const irr = wrap(at2(ziel.y - D.y, ziel.x - D.x) - D.h);
      let soll = klemm(irr / 0.22, -1, 1);
      if (D.z === JAGD && (irr > 0.9 || irr < -0.9)) v *= 0.62;

      // Ausweichen, was er sieht: Bäume, Häuser, Hecken, dünnes Eis.
      if (D.z === JAGD && sicht > 1) {
        let nah = sicht + 1, dreh = 0;
        for (let n = 0; n < 2; n += 1) {
          const T = n ? kachelBei(S.W, D.x + cx * sicht * 0.9, D.y + cy * sicht * 0.9) : Tk;
          if (n && T === Tk) break;
          for (const B of T.b) {
            const bx = B.x - D.x, by = B.y - D.y, vor = bx * cx + by * cy;
            if (vor < 0 || vor - B.r > nah) continue;
            const quer = cx * by - cy * bx, br = B.r + A.r + 0.35;
            if (quer < br && quer > -br && vor - B.r < nah) { nah = vor - B.r; dreh = quer > 0 ? -1 : 1; }
          }
          for (const q of T.q) {
            const bx = q.x - D.x, by = q.y - D.y, vor = bx * cx + by * cy, qr = (q.w + q.h) * 0.3 + 0.3;
            if (vor < 0 || vor - qr > nah) continue;
            const quer = cx * by - cy * bx, br = qr + A.r + 0.3;
            if (quer < br && quer > -br) { nah = vor - qr; dreh = quer > 0 ? -1 : 1; }
          }
          if (D.art !== DACKEL) for (const s of T.s) {
            if (s.art !== "hecke" || S.kaputt.has(s.id)) continue;
            const mx = (s.ax + s.bx) / 2 - D.x, my = (s.ay + s.by) / 2 - D.y;
            if (!kreuzt(D.x, D.y, D.x + cx * (sicht + 1), D.y + cy * (sicht + 1), s)) continue;
            const quer = cx * my - cy * mx;
            const vor = Math.max(0.3, lang(mx, my) - 2);
            if (vor < nah) { nah = vor; dreh = quer > 0 ? -1 : 1; }
          }
          if (D.art !== DOGGE) for (const d of T.d) {
            const bx = d.x - D.x, by = d.y - D.y, vor = bx * cx + by * cy;
            if (vor < 0 || vor - d.r > nah) continue;
            const quer = cx * by - cy * bx, br = d.r + 0.4;
            if (quer < br && quer > -br && vor - d.r < nah) { nah = vor - d.r; dreh = quer > 0 ? -1 : 1; }
          }
        }
        if (dreh) { soll = dreh * 1.3; if (nah < 1.6) v *= 0.7; }
      }
      D.w += (soll * w - D.w) * anteil(dt, 0.09);
      D.h = wrap(D.h + D.w * dt);
      D.v += klemm(v - D.v, -26 * dt, (D.z === SPRINT ? 60 : 14) * dt);
      const k = anteil(dt, griff);
      D.vx += (cs(D.h) * D.v - D.vx) * k;
      D.vy += (sn(D.h) * D.v - D.vy) * k;
      const ax = D.x + cx * A.l * 0.45, ay = D.y + cy * A.l * 0.45;
      D.x += D.vx * dt;
      D.y += D.vy * dt;
      if (D.z === SPRUNG) {
        D.hoch = 4 * D.t * (0.46 - D.t) / 0.2116;
        if (D.t > 0.46) { D.z = JAGD; D.t = 0; D.hoch = 0; }
      }
      const c2 = cs(D.h), s2 = sn(D.h);
      const ex = D.x + c2 * A.l * 0.45, ey = D.y + s2 * A.l * 0.45;

      // Bäume und Häuser.
      const vv = lang(D.vx, D.vy);
      for (const B of Tk.b) {
        const bx = D.x - B.x, by = D.y - B.y, rr = B.r * 0.95 + A.r * 0.8;
        const d2 = bx * bx + by * by;
        if (d2 >= rr * rr) continue;
        prallHund(S, D, bx, by, Math.sqrt(d2), rr, vv, B.art === "fels" ? "fels" : "baum", B);
        if (D.z >= TAUMEL) return;
      }
      for (const q of Tk.q) {
        const nx = klemm(D.x, q.x - q.w / 2, q.x + q.w / 2), ny = klemm(D.y, q.y - q.h / 2, q.y + q.h / 2);
        const bx = D.x - nx, by = D.y - ny, d2 = bx * bx + by * by, rr = A.r * 0.8;
        if (d2 >= rr * rr) continue;
        prallHund(S, D, bx, by, Math.sqrt(d2), rr, vv, "haus", q);
        if (D.z >= TAUMEL) return;
      }
      // Zäune und Hecken: Der Fuchs schlüpft durch. Ein Hund, der sie kommen
      // sieht, springt über den Zaun oder läuft um die Hecke; wer blind
      // hinterherhetzt, kracht hinein.
      if (D.art !== DACKEL && D.z !== SPRUNG) for (const s of Tk.s) {
        if (S.kaputt.has(s.id) || !kreuzt(ax, ay, ex, ey, s)) continue;
        const mx = (s.ax + s.bx) / 2, my = (s.ay + s.by) / 2;
        if (D.art === DOGGE) {
          S.kaputt.add(s.id);
          D.v *= 0.72; D.vx *= 0.72; D.vy *= 0.72;
          melde(S, { art: "bruch", was: s.art, id: s.id, x: ex, y: ey, h: D.h });
        } else if (sicht > 2.6 && D.z === JAGD) {
          if (s.art === "zaun") { D.z = SPRUNG; D.t = 0; melde(S, { art: "sprung", hund: D.id, x: D.x, y: D.y }); }
          else {
            // Vor der Hecke dreht er ab, zum nähern Ende.
            const ux = s.bx - s.ax, uy = s.by - s.ay, l = lang(ux, uy);
            const e = (D.x - mx) * ux + (D.y - my) * uy > 0 ? 1 : -1;
            D.x -= D.vx * dt; D.y -= D.vy * dt;
            D.vx = (ux / l) * e * 4; D.vy = (uy / l) * e * 4;
            D.h = at2(D.vy, D.vx); D.v = 4;
          }
        } else {
          S.kaputt.add(s.id);
          melde(S, { art: "bruch", was: s.art, id: s.id, x: ex, y: ey, h: D.h });
          D.vx *= 0.32; D.vy *= 0.32;
          umwerfen(S, D, s.art, ex, ey, D.seite * 9);
          return;
        }
      }
      // Dünnes Eis trägt nur den Fuchs.
      for (const d of Tk.d) {
        const o = S.loecher.has(d.id);
        if (lang(D.x - d.x, D.y - d.y) > d.r * (o ? 0.85 : 0.72)) continue;
        if (!o) { S.loecher.add(d.id); melde(S, { art: "einbruch", id: d.id, x: d.x, y: d.y, r: d.r }); }
        umwerfen(S, D, "wasser", D.x, D.y, D.seite * 2);
        return;
      }
      // Erwischt.
      if (D.z !== SPRUNG && D.z !== DUCKEN && lang(ex - F.x, ey - F.y) < K.FANG + (D.art === DOGGE ? 0.12 : 0)) sterben(S, "hund", D.id);
    }
    function prallHund(S, D, bx, by, d, rr, vv, was, ding) {
      const nx = d > 1e-6 ? bx / d : 0, ny = d > 1e-6 ? by / d : 1;
      const vn = -(D.vx * nx + D.vy * ny);
      D.x += nx * (rr - d); D.y += ny * (rr - d);
      if (vn > vv * 0.4 && vv > 3.4) {
        D.vx += nx * vn * 1.35; D.vy += ny * vn * 1.35;
        D.vx *= 0.5; D.vy *= 0.5;
        umwerfen(S, D, was, D.x - nx * rr, D.y - ny * rr, (nx * D.vy - ny * D.vx > 0 ? 1 : -1) * 10);
        melde(S, { art: "baum", id: ding.id, x: ding.x, y: ding.y });
      } else if (vn > 0) { D.vx += nx * vn; D.vy += ny * vn; D.v *= 0.9; }
    }
    // Kreuzt der Weg (x0, y0) → (x1, y1) die Strecke s?
    function kreuzt(x0, y0, x1, y1, s) {
      const ax = s.bx - s.ax, ay = s.by - s.ay;
      const d0 = ax * (y0 - s.ay) - ay * (x0 - s.ax), d1 = ax * (y1 - s.ay) - ay * (x1 - s.ax);
      if ((d0 > 0) === (d1 > 0)) return false;
      const bx = x1 - x0, by = y1 - y0;
      const e0 = bx * (s.ay - y0) - by * (s.ax - x0), e1 = bx * (s.by - y0) - by * (s.bx - x0);
      return (e0 > 0) !== (e1 > 0);
    }

    // Hunde unter sich: Wer quer oder frontal zusammenstösst, purzelt; die
    // Dogge rammt die andern weg; wer nebeneinander rennt, drängt sich nur.
    function meuteSchritt(S, dt) {
      const H = S.hunde;
      for (let i = 0; i < H.length; i += 1) {
        const A = H[i];
        if (A.z >= SITZT || A.z === SPRUNG) continue;
        for (let j = i + 1; j < H.length; j += 1) {
          const B = H[j];
          if (B.z >= SITZT || B.z === SPRUNG) continue;
          if (A.z === TAUMEL && B.z === TAUMEL) continue;
          const dx = B.x - A.x, dy = B.y - A.y, rr = ARTEN[A.art].r + ARTEN[B.art].r + 0.18;
          const d2 = dx * dx + dy * dy;
          if (d2 > 6.25) continue;
          const d = Math.sqrt(d2), nx = d > 1e-6 ? dx / d : 1, ny = d > 1e-6 ? dy / d : 0;
          if (d < rr) {
            const rel = lang(A.vx - B.vx, A.vy - B.vy);
            const nah = (A.vx - B.vx) * nx + (A.vy - B.vy) * ny;
            if (rel > K.PRALL && nah > 1.5) {
              const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
              const a = A.art === DOGGE && B.art !== DOGGE, b = B.art === DOGGE && A.art !== DOGGE;
              const s = nah * 0.75;
              const purz = (X, r) => { X.vx = X.vx * 0.55 + nx * s * r; X.vy = X.vy * 0.55 + ny * s * r; umwerfen(S, X, "hund", mx, my, r * 8); };
              if (A.z !== TAUMEL && !a) purz(A, -1);
              else if (a) { A.v *= 0.8; A.vx *= 0.8; A.vy *= 0.8; }
              if (B.z !== TAUMEL && !b) purz(B, 1);
              else if (b) { B.v *= 0.8; B.vx *= 0.8; B.vy *= 0.8; }
              melde(S, { art: "prall", x: mx, y: my });
              continue;
            }
          }
          // Abstand halten – nah am Fuchs vergessen sie es.
          if (A.z === TAUMEL || B.z === TAUMEL) continue;
          const schieb = d < rr ? (rr - d) * 0.5 : A.z === JAGD && B.z === JAGD ? (2.5 - d) * dt * 0.7 : 0;
          A.x -= nx * schieb; A.y -= ny * schieb;
          B.x += nx * schieb; B.y += ny * schieb;
        }
      }
    }

    // Wo ein Neuer auftaucht: ausser Sicht, je nach Art hinten, seitlich oder
    // vorn, auf freiem Boden.
    function gastOrt(S, art, n, platz = 0) {
      const F = S.f, W = S.W;
      const lo = art === SENN ? 0.35 : art === WIND ? 0.9 : 1.9, hi = art === SENN ? 1.2 : art === WIND ? 1.9 : 3;
      const s = wurf(W.saat, n, 1, 51) < 0.5 ? -1 : 1;
      const a0 = F.h + s * misch(lo, hi, wurf(W.saat, n, 2, 51));
      for (let v = 0; v < 12; v += 1) {
        const a = a0 + s * v * 0.3;
        const q = (platz % 2 ? 1 : -1) * Math.ceil(platz / 2) * 1.8;
        const x = F.x + cs(a) * K.NEU_R - sn(a) * q, y = F.y + sn(a) * K.NEU_R + cs(a) * q;
        const T = kachelBei(W, x, y);
        if (T.eis && eis(W, x, y) > -0.5) continue;
        if (T.b.some((B) => lang(B.x - x, B.y - y) < B.r + 1.2) || T.q.length) continue;
        return { x, y };
      }
      return { x: F.x + cs(a0) * K.NEU_R, y: F.y + sn(a0) * K.NEU_R };
    }
    function gaeste(S) {
      let jagen = 0;
      for (const D of S.hunde) if (D.z < TAUMEL) jagen += 1;
      const G = gastBei(S.W, S.gast);
      if (S.ms >= G.t * 1000) {
        if (jagen < K.MAX) {
          const p = gastOrt(S, G.leit, G.rudel, G.platz);
          const D = neuerHund(S, G.art, p.x, p.y, at2(S.f.y - p.y, S.f.x - p.x));
          D.v = fuchsTempo(S.ms / 1000);
          D.vx = cs(D.h) * D.v; D.vy = sn(D.h) * D.v;
          melde(S, { art: "neu", rasse: G.art, hund: D.id, x: p.x, y: p.y, erster: S.gast < FOLGE.length && FOLGE.findIndex((q) => q[1] === G.art) === S.gast && G.art !== BRACKE });
        }
        S.gast += 1;
      }
      // Wer weit zurückfällt, kommt von anderer Seite wieder; wer heim
      // gegangen und ausser Sicht ist, ist weg.
      for (let i = S.hunde.length - 1; i >= 0; i -= 1) {
        const D = S.hunde[i];
        const d = lang(D.x - S.f.x, D.y - S.f.y);
        if (D.z >= TAUMEL) { if (d > 30) S.hunde.splice(i, 1); continue; }
        if (d > K.WEIT) {
          const p = gastOrt(S, SENN, D.id * 31 + Math.floor(S.ms / 1000));
          D.x = p.x; D.y = p.y; D.h = at2(S.f.y - p.y, S.f.x - p.x); D.z = JAGD; D.t = 0;
          D.vx = cs(D.h) * D.v; D.vy = sn(D.h) * D.v;
        }
      }
    }

    // Ein Schritt. dt nur für den Piloten grösser als der Takt.
    function schritt(S, e, dt = DT) {
      if (!S.probe) S.ereignis.length = 0;
      if (S.aus) return;
      S.tick += 1;
      S.ms += dt * 1000;
      fuchsSchritt(S, e, dt);
      if (S.aus) { summe(S); return; }
      if (S.probe || S.tick % 2 === 0) {
        S.spurI = (S.spurI + SPUR_N - 1) % SPUR_N;
        S.spurX[S.spurI] = S.f.x;
        S.spurY[S.spurI] = S.f.y;
      }
      const H = S.hunde;
      for (let i = 0; i < H.length && !S.aus; i += 1) hundSchritt(S, H[i], dt);
      if (!S.aus) meuteSchritt(S, dt);
      if (!S.probe) gaeste(S);
      summe(S);
    }
    function summe(S) {
      S.zeitP = Math.floor(S.ms / 1000);
      S.punkte = S.zeitP + S.hundP + S.huhnP;
    }

    // --- Der Pilot ---
    // Er probiert ein paar Züge am Abbild aus und nimmt den besten: nicht
    // gefangen, kein Baum, Hunde umgeworfen, Hühner geholt, Luft voraus.
    const ZUEGE = [
      [0, 9, 0], [1, 0.16, 0], [2, 0.16, 0], [1, 0.36, 0], [2, 0.36, 0], [1, 0.7, 0], [2, 0.7, 0], [1, 9, 0], [2, 9, 0],
      [1, 0.3, 2], [2, 0.3, 1], [0, 0.3, 1], [0, 0.3, 2], [0, 0.6, 1], [0, 0.6, 2],
      [3, 0.12, 0], [4, 0.12, 0], [3, 0.3, 0], [4, 0.3, 0], [3, 0.3, 2], [4, 0.3, 1],
    ];
    // Den Zug ab S durchrechnen; danach (o.tiefe) das Beste aus fünf
    // Fortsetzungen: Wer nur bis zum nächsten Baum denkt, steht vor ihm.
    const WEITER = [0, 1, 2, 3, 4];
    function gang(S, zug, weit, o) {
      let t = 0;
      while (t < weit && !S.aus) {
        schritt(S, t < zug[1] ? zug[0] : zug[2], o.dt);
        t += o.dt;
      }
      return t;
    }
    function lage(S, S0, t, o) {
      let p = 0;
      if (S.aus) p -= 1000 * (1.6 - t / (o.weit + (o.tiefe || 0)));
      p += (S.hundP - S0.hundP) * o.gier + (S.huhnP - S0.huhnP) * o.gier * 0.8;
      for (const D of S.hunde) if (D.z < TAUMEL) { const d = lang(D.x - S.f.x, D.y - S.f.y); if (d < 7) p -= (7 - d) * (7 - d) * 0.12; }
      return p;
    }
    function wert(S0, zug, o) {
      const S = kopie(S0);
      S.fr += o.luft || 0;
      const t = gang(S, zug, o.weit, o);
      let p = lage(S, S0, t, o);
      if (!S.aus && o.tiefe) {
        p = -1e9;
        for (const e of WEITER) {
          if (e >= 3 && S.f.pause > 0.05) continue;
          const N = kopie(S);
          const q = lage(N, S0, t + gang(N, [e, e >= 3 ? 0.3 : 0.45, 0], o.tiefe, o), o);
          if (q > p) p = q;
        }
      }
      return zug[0] >= 3 ? p - 1.5 : p;
    }
    function pilot(S, o = {}) {
      const art = { dt: 0.033, weit: 0.75, tiefe: 0.9, gier: 0.8, luft: 0.35, ...o };
      let best = -1e9, wahl = ZUEGE[0];
      for (const z of ZUEGE) {
        if (z[0] >= 3 && S.f.pause > 0.05) continue;
        const p = wert(S, z, art);
        if (p > best) { best = p; wahl = z; }
      }
      return wahl;
    }

    return {
      K, DT, ARTEN, FOLGE, HOF, TAU, JAGD, DUCKEN, SPRINT, BREMSEN, SPRUNG, TAUMEL, SITZT, HEIM,
      sn, cs, at2, wrap, lang, klemm, wurf, rauschen, neueWelt, neuerLauf, kopie, schritt, kachel, kachelBei, eis, ring, dichte,
      baumBei, gastBei, fuchsTempo, reife, pilot, wert, ZUEGE, streckeWeit,
    };
  }
  // --- Kern: Ende ---

  const kern = kernBauen();
  const { K, ARTEN } = kern;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const glatt = (k) => { const t = clamp(k, 0, 1); return t * t * (3 - 2 * t); };
  const drehWeg = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const TOP_COUNT = 5;

  const store = cloudApi?.register?.({
    key: "lernapp.fuchs",
    empty: () => ({ runs: 0, scores: [] }),
    merge: cloudApi.mergeScores(TOP_COUNT),
  }) || { read: () => ({ runs: 0, scores: [] }), update: () => {} };

  // Vom Ende bis zur Tafel (ms).
  const ENDE_MS = 1150;
  // Die Aufzeichnung: c hält, was in den drei Schritten vor der Probe gedrückt
  // war (0 … 4 je Schritt, zur Basis 5); AUS sagt, dass hier Schluss war.
  const AUS = 128;

  let shell = null;
  let gegner = null;
  let zuschauer = null;
  let stepTimer = 0;
  let frame = 0;
  let last = 0;

  const state = {
    S: null, phase: "bereit", punkte: 0, zeit: 0, rest: 0, endet: 0, dauer: 0, grund: "",
    e: 0, fen: [0, 0, 0], neuling: false, autopilot: false, plan: null, planAb: 0,
    halt: 0, zuck: 0, teile: [], zahlen: [], wackel: new Map(), brueche: new Map(), blitz: 0, kochen: 0,
    tode: null, tipp: "", tippSeit: 0, einfach: false, tiere: new Map(), fuchs: null, bellAb: 0, m: 0, zuschauC: 0,
  };

  const clearStep = () => { window.clearTimeout(stepTimer); stepTimer = 0; };
  const stopLoop = () => { window.cancelAnimationFrame(frame); frame = 0; };

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map();
  function ton(id, o = {}, pause = 60) {
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }
  let klLauf = null, klNacht = null;
  function kulisseAn() {
    kulisseAus();
    klLauf = klang()?.kulisse?.("fuchs.lauf", { laut: 0 }) || null;
    klNacht = klang()?.kulisse?.("fuchs.nacht", { laut: 0 }) || null;
  }
  function kulisseAus() {
    klLauf?.stop(); klNacht?.stop();
    klLauf = null; klNacht = null;
  }
  function klangTakt() {
    if (!klLauf && !klNacht) return;
    const S = state.S, an = laeuft();
    const v = an ? Math.hypot(S.f.vx, S.f.vy) : 0;
    klLauf?.setze?.(clamp(v / 10, 0, 1));
    klLauf?.laut?.(an ? (S.f.eis ? 0.06 : 0.16 + 0.2 * clamp(v / 9, 0, 1) + (S.f.hak > 0 ? 0.25 : 0)) : 0);
    klNacht?.setze?.(clamp(0.25 + stimmung.flocken * 0.5, 0, 1));
    klNacht?.laut?.(0.12 + stimmung.flocken * 0.22);
  }
  const laeuft = () => (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;

  // ---------------------------------------------------------------------------
  // Teilchen: Schneestaub, Klumpen, Atem, Federn – fester Vorrat, kein Abfall
  // ---------------------------------------------------------------------------
  const TEILE_MAX = 420;
  const teile = Array.from({ length: TEILE_MAX }, () => ({ art: "", x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, max: 0, r: 0, w: 0, dw: 0, rot: 1, gr: 1, bl: 1, a: 1 }));
  let teilNr = 0;
  function teil(art, x, y, z, vx, vy, vz, max, r, o) {
    const T = teile[teilNr];
    teilNr = (teilNr + 1) % TEILE_MAX;
    T.art = art; T.x = x; T.y = y; T.z = z; T.vx = vx; T.vy = vy; T.vz = vz; T.t = 0; T.max = max; T.r = r;
    T.w = Math.random() * TAU; T.dw = (Math.random() - 0.5) * 10;
    T.rot = o?.rot ?? 1; T.gr = o?.gr ?? 1; T.bl = o?.bl ?? 1; T.a = o?.a ?? 1;
    return T;
  }
  // Schnee stiebt: n Klumpen und Staub in Richtung (dx, dy).
  function stieben(x, y, dx, dy, n, kraft) {
    const k = ruhig() ? 0.5 : 1;
    for (let i = 0; i < n * k; i += 1) {
      const s = kraft * (0.35 + Math.random() * 0.9), q = (Math.random() - 0.5) * 1.1;
      teil("klumpen", x + dx * 0.45 + (Math.random() - 0.5) * 0.5, y + dy * 0.45 + (Math.random() - 0.5) * 0.5, 0.05, dx * s - dy * q * s, dy * s + dx * q * s, 1.5 + Math.random() * 2.6 * Math.min(1.4, kraft / 4), 0.5 + Math.random() * 0.35, 0.05 + Math.random() * 0.09);
    }
    for (let i = 0; i < n * 0.45 * k; i += 1) {
      const s = kraft * (0.2 + Math.random() * 0.5);
      teil("staub", x + (Math.random() - 0.5) * 0.4, y + (Math.random() - 0.5) * 0.4, 0.2, dx * s + (Math.random() - 0.5) * 1.6, dy * s + (Math.random() - 0.5) * 1.6, 0.5, 0.55 + Math.random() * 0.5, 0.3 + Math.random() * 0.35);
    }
  }
  function teileTakt(dt) {
    for (const T of teile) {
      if (!T.art) continue;
      T.t += dt;
      if (T.t >= T.max) { T.art = ""; continue; }
      T.x += T.vx * dt; T.y += T.vy * dt; T.w += T.dw * dt;
      if (T.art === "klumpen" || T.art === "span" || T.art === "tropfen") {
        T.z += T.vz * dt; T.vz -= 11 * dt;
        if (T.z < 0) { T.z = 0; T.vx *= 0.2; T.vy *= 0.2; T.vz = 0; T.dw = 0; }
      } else if (T.art === "feder") {
        T.vx *= 1 - 2.4 * dt; T.vy *= 1 - 2.4 * dt; T.z = Math.max(0, T.z + T.vz * dt); T.vz -= (T.vz + 0.5) * 2 * dt;
      } else {
        T.vx *= 1 - 2.6 * dt; T.vy *= 1 - 2.6 * dt; T.z += T.vz * dt;
      }
    }
    for (let i = state.zahlen.length - 1; i >= 0; i -= 1) { state.zahlen[i].t += dt; if (state.zahlen[i].t > 1.1) state.zahlen.splice(i, 1); }
  }

  // ---------------------------------------------------------------------------
  // Ereignisse des Kerns: Ton, Bild und die Ansagen
  // ---------------------------------------------------------------------------
  const ANSAGE = [
    "", "Windhund: duckt sich, dann schiesst er geradeaus", "Sennenhund: schneidet dir den Weg ab",
    "Dogge: walzt alles nieder – nur ein Baum hält sie", "Dackel: dreht so eng wie du",
  ];
  function ansagen(text, sek = 2.6) {
    if (!tippEl || !text) return;
    state.tipp = text;
    state.tippSeit = state.zeit;
    state.tippBis = state.zeit + sek;
    tippEl.textContent = text;
    tippEl.classList.add("ist-da");
  }
  function tippTakt() {
    if (state.tipp && state.zeit > state.tippBis) { state.tipp = ""; tippEl?.classList.remove("ist-da"); }
    if (!state.neuling || !laeuft()) return;
    // Die ersten Runden: ein Satz, wenn er gerade hilft.
    const S = state.S, t = S.ms / 1000;
    if (state.lehre === 0 && t > 0.6) { state.lehre = 1; ansagen("Kurz halten: kleine Kurve. Lang halten: grosse.", 2.6); }
    else if (state.lehre === 1 && t > 4.2) { state.lehre = 2; ansagen("Eng um einen Baum: Der Hund kracht hinein.", 3); }
    else if (state.lehre === 2 && t > 9.4 && !state.tipp) { state.lehre = 3; if (!S.haken) ansagen("Links und rechts zusammen: ein Haken!", 3); }
  }

  function abstandLaut(x, y) {
    return clamp(1.15 - Math.hypot(x - state.S.f.x, y - state.S.f.y) / 24, 0.12, 1);
  }
  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "haken") {
        ton("fuchs.haken", { laut: 0.7, hoehe: 0.92 + Math.random() * 0.16 }, 0);
        state.zuck = Math.max(state.zuck, 0.25);
        kids()?.vibrate?.(10);
      } else if (e.art === "huhn") {
        ton("fuchs.huhn", { laut: 0.6, hoehe: 0.95 + Math.random() * 0.1 }, 0);
        for (let i = 0; i < 9; i += 1) teil("feder", e.x, e.y, 0.4, (Math.random() - 0.5) * 5, (Math.random() - 0.5) * 5, 1.2 + Math.random(), 0.9 + Math.random() * 0.8, 0.16);
        zahlHin(e.x, e.y, e.punkte, 0);
        kids()?.vibrate?.(8);
      } else if (e.art === "ko") {
        const l = abstandLaut(e.x, e.y);
        ton("fuchs.gefangen", { laut: 0.25 + 0.4 * l }, 0);
        ton("fuchs.treffer", { laut: 0.5 + 0.2 * l, hoehe: [1, 1.19, 1.5, 1.78][Math.min(3, e.kette - 1)] }, 0);
        zahlHin(e.x, e.y, e.punkte, e.kette);
        stieben(e.x, e.y, 0, 0, 0, 0);
        for (let i = 0; i < 16; i += 1) { const a = Math.random() * TAU; stieben(e.x, e.y, Math.cos(a), Math.sin(a), 1, 3.6); }
        state.zuck = Math.max(state.zuck, 0.3 + 0.25 * l);
        // Ein Atemzug, in dem alles steht: Der Treffer sitzt.
        if (l > 0.35 && state.phase === "spiel") state.halt = Math.max(state.halt, 0.045);
        kids()?.vibrate?.(e.kette > 1 ? [12, 20, 18] : 14);
      } else if (e.art === "baum") {
        state.wackel.set(e.id, state.zeit);
        ton("fuchs.baum", { laut: 0.3 + 0.5 * abstandLaut(e.x, e.y), hoehe: 0.85 + Math.random() * 0.2 }, 0);
        for (let i = 0; i < 18; i += 1) { const a = Math.random() * TAU, d = 0.5 + Math.random() * 1.2; teil("klumpen", e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, 1.4 + Math.random() * 1.6, Math.cos(a) * 1.2, Math.sin(a) * 1.2, 0.4, 0.9, 0.09 + Math.random() * 0.1); }
        for (let i = 0; i < 7; i += 1) { const a = Math.random() * TAU; teil("staub", e.x + Math.cos(a), e.y + Math.sin(a), 0.8, Math.cos(a) * 1.5, Math.sin(a) * 1.5, 0, 1.1, 0.7 + Math.random() * 0.4); }
      } else if (e.art === "streif") {
        state.wackel.set(e.id, state.zeit);
        ton("fuchs.baum", { laut: 0.35, hoehe: 1.3 }, 0);
        stieben(e.x, e.y, 0.4, 0.4, 8, 2);
        kids()?.vibrate?.(12);
      } else if (e.art === "bruch") {
        state.brueche.set(e.id, { t: state.zeit, x: e.x, y: e.y, h: e.h, was: e.was });
        ton("fuchs.zaun", { laut: 0.35 + 0.5 * abstandLaut(e.x, e.y), hoehe: 0.9 + Math.random() * 0.2 }, 0);
        const c = Math.cos(e.h), s = Math.sin(e.h);
        for (let i = 0; i < 9; i += 1) teil("span", e.x + (Math.random() - 0.5) * 1.6, e.y + (Math.random() - 0.5) * 1.6, 0.5, c * (3 + Math.random() * 4) + (Math.random() - 0.5) * 4, s * (3 + Math.random() * 4) + (Math.random() - 0.5) * 4, 2 + Math.random() * 2, 1 + Math.random() * 0.6, 0.28 + Math.random() * 0.4, { bl: e.was === "hecke" ? 0 : 1 });
        stieben(e.x, e.y, c, s, 12, 4);
      } else if (e.art === "hecke") {
        ton("fuchs.huhn", { laut: 0.3, hoehe: 0.8 }, 0);
        stieben(e.x, e.y, 0, 0, 10, 2);
        for (let i = 0; i < 12; i += 1) { const a = Math.random() * TAU; teil("klumpen", e.x, e.y, 0.8, Math.cos(a) * 2.4, Math.sin(a) * 2.4, 1.5, 0.7, 0.08); }
      } else if (e.art === "einbruch") {
        spurLoch(e.x, e.y, e.r);
        ton("fuchs.eis", { laut: 0.4 + 0.5 * abstandLaut(e.x, e.y) }, 0);
        ton("fuchs.wasser", { laut: 0.3 + 0.5 * abstandLaut(e.x, e.y) }, 0);
        for (let i = 0; i < 20; i += 1) { const a = Math.random() * TAU; teil("tropfen", e.x, e.y, 0.1, Math.cos(a) * (1 + Math.random() * 4), Math.sin(a) * (1 + Math.random() * 4), 3 + Math.random() * 3, 0.9, 0.05 + Math.random() * 0.07); }
      } else if (e.art === "eis") ton("fuchs.eis", { laut: 0.2, hoehe: 1.3 }, 300);
      else if (e.art === "sprung") ton("fuchs.sprint", { laut: 0.2 * abstandLaut(e.x, e.y) }, 100);
      else if (e.art === "ducken") ton("fuchs.pfiff", { laut: 0.5 * abstandLaut(e.x, e.y) }, 0);
      else if (e.art === "sprint") { ton("fuchs.sprint", { laut: 0.6 * abstandLaut(e.x, e.y) }, 0); stiebHund(S, e.hund); }
      else if (e.art === "neu") {
        ton("fuchs.bellen", { laut: 0.55 }, 0);
        if (e.erster) ansagen(ANSAGE[e.rasse]);
      } else if (e.art === "aus") tod(e);
    }
  }
  function stiebHund(S, id) {
    const D = S.hunde.find((q) => q.id === id);
    if (D) stieben(D.x, D.y, -Math.cos(D.h), -Math.sin(D.h), 14, 4);
  }
  function zahlHin(x, y, p, kette) {
    if (state.zahlen.length > 7) state.zahlen.shift();
    state.zahlen.push({ x, y, text: `+${p}`, t: 0, kette });
  }

  // Aus: Der Fuchs überschlägt sich, die Meute kommt zum Stehen, dann die Tafel.
  function tod(e, nurBild = state.phase === "zuschauen") {
    if (state.endet) return;
    const S = state.S;
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms;
    state.grund = e.grund;
    state.tode = { t: 0, grund: e.grund, x: S.f.x, y: S.f.y, h: S.f.h, vx: S.f.vx, vy: S.f.vy, dw: (Math.random() < 0.5 ? -1 : 1) * 9 };
    if (e.grund === "wasser") {
      ton("fuchs.wasser", { laut: 0.8 }, 0);
      for (let i = 0; i < 26; i += 1) { const a = Math.random() * TAU; teil("tropfen", S.f.x, S.f.y, 0.1, Math.cos(a) * 3, Math.sin(a) * 3, 4 + Math.random() * 3, 1, 0.09); }
    } else {
      ton(e.grund === "hund" ? "fuchs.gefangen" : "fuchs.baum", { laut: 0.9 }, 0);
      for (let i = 0; i < 34; i += 1) { const a = Math.random() * TAU; stieben(S.f.x, S.f.y, Math.cos(a), Math.sin(a), 1, 5); }
      if (e.grund !== "hund") {
        let nah = null, best = 9;
        if (e.grund !== "haus") for (const B of kern.kachelBei(S.W, S.f.x, S.f.y).b) { const d = Math.hypot(B.x - S.f.x, B.y - S.f.y); if (d < best) { best = d; nah = B; } }
        // Er prallt zurück, unter der Krone hervor: Man soll sehen, was war.
        const q = state.tode, wx = nah ? S.f.x - nah.x : -S.f.vx, wy = nah ? S.f.y - nah.y : -S.f.vy, l = Math.hypot(wx, wy) || 1;
        q.vx = (wx / l) * 5.6; q.vy = (wy / l) * 5.6;
        if (nah) {
          state.wackel.set(nah.id, state.zeit);
          for (let i = 0; i < 26; i += 1) { const w = Math.random() * TAU, d = Math.random() * 1.6; teil("klumpen", nah.x + Math.cos(w) * d, nah.y + Math.sin(w) * d, 2 + Math.random() * 2, Math.cos(w), Math.sin(w), 0, 1, 0.12); }
        }
      }
    }
    ton("fuchs.ende", { laut: 0.5, verzoegerung: 0.12 }, 0);
    state.zuck = 0.9;
    state.halt = 0.07;
    kids()?.vibrate?.([30, 40, 60]);
    kulisseAus();
    if (nurBild) return;
    alleWeg();
    clearStep();
    stepTimer = window.setTimeout(finish, ENDE_MS);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  const finger = [];          // was gerade gehalten wird, in der Reihenfolge, wie es kam
  // Aus Fingern und Tasten wird eine Eingabe (0 … 4). Beide Seiten zusammen:
  // ein Haken – zu der Seite, die schon gehalten war. Leertaste allein: zur
  // gehaltenen oder zuletzt gelenkten Seite.
  function lenkeNeu() {
    let l = -1, r = -1, h = false;
    finger.forEach((f, i) => { if (f.r < 0) l = i; else if (f.r > 0) r = i; else h = true; });
    let e = 0;
    if (h) e = l >= 0 && r < 0 ? 3 : r >= 0 && l < 0 ? 4 : (state.letzte < 0 ? 3 : 4);
    else if (l >= 0 && r >= 0) e = l < r ? 3 : 4;
    else if (l >= 0) e = 1;
    else if (r >= 0) e = 2;
    if (e === 1) state.letzte = -1;
    if (e === 2) state.letzte = 1;
    state.e = e;
    knopfL?.classList.toggle("ist-an", e === 1 || e >= 3);
    knopfR?.classList.toggle("ist-an", e === 2 || e >= 3);
  }

  function autopilotTakt(S) {
    const t = S.ms / 1000;
    if (!state.plan || t >= state.planAb + 0.099) { state.plan = kern.pilot(S, typeof state.autopilot === "object" ? state.autopilot : {}); state.planAb = t; }
    state.e = t - state.planAb < state.plan[1] ? state.plan[0] : state.plan[2];
  }
  const fenster = () => state.fen[0] + 5 * state.fen[1] + 25 * state.fen[2];
  const probeOrt = (c) => ({ a: Math.round(state.S.f.x * 10), b: Math.round(state.S.f.y * 10), c });

  function nachSchritt(S) {
    if (S.ereignis.length) ereignisse(S);
    if (S.punkte !== state.punkte) { state.punkte = S.punkte; shell.setCount(state.punkte); }
  }
  const vor = { x: 0, y: 0, h: 0 };
  function merkeVor(S) {
    vor.x = S.f.x; vor.y = S.f.y; vor.h = S.f.h;
    for (const D of S.hunde) { D.px = D.x; D.py = D.y; D.ph = D.h; }
  }
  function spielTakt(dt) {
    const S = state.S;
    state.rest = Math.min(state.rest + dt * 1000, 250);
    while (state.rest >= K.TAKT_MS && !S.aus && state.halt <= 0) {
      state.rest -= K.TAKT_MS;
      merkeVor(S);
      if (state.autopilot) autopilotTakt(S);
      const k = S.tick % K.EIN;
      if (k === 0) state.fen.fill(0);
      state.fen[k] = state.e;
      kern.schritt(S, state.e);
      if (S.tick % K.EIN === 0) gegner?.takt(S.punkte, probeOrt(fenster() + (S.aus ? AUS : 0)));
      nachSchritt(S);
      if (S.aus) {
        // Das angebrochene Fenster noch ganz hinschreiben, dann läuft nur
        // noch die Uhr: So sieht man das Ende beim Zuschauen gleich lange.
        const fertig = Math.ceil(S.tick / K.EIN) * K.EIN * K.TAKT_MS;
        if (fertig > S.ms) { S.ms = fertig; gegner?.takt(S.punkte, probeOrt(fenster() + AUS)); }
        state.rest = 0;
      }
    }
  }

  function takt(dt) {
    // Der Atemzug beim Treffer: Das Bild steht, die Uhr des Laufs auch.
    if (state.halt > 0) { state.halt -= dt; state.zeit += dt * 0.15; tippTakt(); return; }
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      gegner?.takt(state.punkte, probeOrt(fenster() + AUS));
    } else if (state.phase === "bereit") bereitTakt(dt);
    if (state.tode) todTakt(dt);
    state.zuck = Math.max(0, state.zuck - dt * 2.6);
    teileTakt(dt);
    stimmungTakt(dt);
    tiereTakt(dt);
    kameraTakt(dt);
    tippTakt();
    klangTakt();
    bellenTakt();
  }
  function bellenTakt() {
    if (!laeuft() || state.zeit < state.bellAb) return;
    let nah = null, best = 26;
    for (const D of state.S.hunde) if (D.z < kern.TAUMEL && D.dist < best) { best = D.dist; nah = D; }
    if (nah) ton("fuchs.bellen", { laut: 0.16 + 0.34 * clamp(1 - best / 18, 0, 1), hoehe: [1, 1.15, 0.9, 0.7, 1.4][nah.art] }, 0);
    state.bellAb = state.zeit + 0.7 + Math.random() * 1.6;
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    messen();
    takt(dt);
    zeichnen();
  }
  // ---------------------------------------------------------------------------
  // Der Bogen: alle Figuren und Dinge, einmal gemalt, auf einem Blatt
  // ---------------------------------------------------------------------------
  // Gemalt wird mit Canvas 2D beim Start; WebGL nimmt das Blatt als Textur, das
  // einfache Bild (ohne WebGL) zeichnet daraus direkt. U[name] sagt, wo etwas
  // liegt: x, y, w, h in Bildpunkten.
  const BOGEN = 2048;
  const U = {};
  let bogen = null;

  const bildWuerfel = (saat) => {
    let a = saat >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  function bogenMalen() {
    if (bogen) return bogen;
    bogen = document.createElement("canvas");
    bogen.width = BOGEN;
    bogen.height = BOGEN;
    const c = bogen.getContext("2d");
    c.lineCap = "round";
    c.lineJoin = "round";
    let rx = 0, ry = 0, rh = 0;
    const feld1 = (name, w, h, fn) => {
      const p = 5;
      if (rx + w + 2 * p > BOGEN) { rx = 0; ry += rh; rh = 0; }
      const x = rx + p, y = ry + p;
      U[name] = { x, y, w, h, u0: x / BOGEN, v0: y / BOGEN, u1: (x + w) / BOGEN, v1: (y + h) / BOGEN };
      c.save();
      c.beginPath();
      c.rect(x - 2, y - 2, w + 4, h + 4);
      c.clip();
      c.translate(x, y);
      fn(w, h);
      c.restore();
      rx += w + 2 * p;
      rh = Math.max(rh, h + 2 * p);
    };
    // Ein weicher Umriss aus [x, halbe Breite] um die Mittellinie cy.
    const umriss = (pts, cy) => {
      const l = [...pts.map(([x, b]) => [x, cy - b]), ...[...pts].reverse().map(([x, b]) => [x, cy + b])];
      const n = l.length;
      c.beginPath();
      c.moveTo((l[n - 1][0] + l[0][0]) / 2, (l[n - 1][1] + l[0][1]) / 2);
      for (let i = 0; i < n; i += 1) { const a = l[i], b = l[(i + 1) % n]; c.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); }
      c.closePath();
    };
    const oval = (x, y, a, b, w = 0) => { c.beginPath(); c.ellipse(x, y, a, b, w, 0, TAU); };
    const fell = (pts, cy, farbe, n, saat, laenge = 7, dick = 1.1) => {
      const z = bildWuerfel(saat);
      c.strokeStyle = farbe;
      c.lineWidth = dick;
      const x0 = pts[0][0], x1 = pts[pts.length - 1][0];
      for (let i = 0; i < n; i += 1) {
        const x = x0 + z() * (x1 - x0);
        let b = 0;
        for (let k = 0; k < pts.length - 1; k += 1) if (x >= pts[k][0] && x <= pts[k + 1][0]) b = lerp(pts[k][1], pts[k + 1][1], (x - pts[k][0]) / (pts[k + 1][0] - pts[k][0]));
        const q = (z() * 2 - 1) * b * 0.86;
        c.beginPath();
        c.moveTo(x, cy + q);
        c.quadraticCurveTo(x - laenge * 0.5, cy + q * 1.03, x - laenge, cy + q * 1.1 + (z() - 0.5) * 2);
        c.stroke();
      }
    };
    const RAND = "rgba(18,16,40,0.9)";

    // --- Der Fuchs: 2,1 m von der Schwanzspitze bis zur Nase -------------------
    feld1("fuchs", 320, 116, (w, h) => {
      const cy = h / 2;
      const schwanz = [[7, 1.5], [18, 9], [38, 17], [62, 19.5], [84, 15.5], [102, 8.5], [118, 6]];
      const leib = [[104, 7], [118, 14], [136, 19], [156, 16.5], [178, 15.5], [200, 18.5], [218, 16], [232, 12.5]];
      const kopf = [[222, 10], [236, 17], [250, 20.5], [264, 16.5], [278, 9.5], [294, 6], [310, 3.2]];
      c.lineWidth = 4;
      c.strokeStyle = RAND;
      [schwanz, leib, kopf].forEach((p) => { umriss(p, cy); c.stroke(); });
      // Ohren: Rand zuerst.
      const ohr = (s, f, k) => {
        c.beginPath();
        c.moveTo(251, cy + s * 9);
        c.quadraticCurveTo(247, cy + s * (24 * k), 231, cy + s * (27 * k));
        c.quadraticCurveTo(230, cy + s * 15, 236, cy + s * 7);
        c.closePath();
        c.fillStyle = f;
        c.fill();
      };
      [-1, 1].forEach((s) => { ohr(s, RAND, 1.08); });
      // Schwanz.
      umriss(schwanz, cy);
      const gs = c.createLinearGradient(6, 0, 118, 0);
      gs.addColorStop(0, "#fffaf0"); gs.addColorStop(0.24, "#fff2e0"); gs.addColorStop(0.36, "#ef8a44"); gs.addColorStop(1, "#e2622a");
      c.fillStyle = gs;
      c.fill();
      fell(schwanz, cy, "rgba(150,52,16,0.4)", 60, 11, 12, 1.3);
      fell(schwanz, cy, "rgba(255,214,160,0.5)", 44, 12, 12, 1.2);
      // Leib.
      umriss(leib, cy);
      const gl1 = c.createLinearGradient(0, cy - 20, 0, cy + 20);
      gl1.addColorStop(0, "#c94f1c"); gl1.addColorStop(0.26, "#f07a34"); gl1.addColorStop(0.5, "#e8692b"); gl1.addColorStop(0.74, "#f07a34"); gl1.addColorStop(1, "#c94f1c");
      c.fillStyle = gl1;
      c.fill();
      c.strokeStyle = "rgba(140,44,14,0.45)";
      c.lineWidth = 6;
      c.beginPath(); c.moveTo(112, cy); c.quadraticCurveTo(170, cy + 1, 232, cy); c.stroke();
      fell(leib, cy, "rgba(255,196,130,0.42)", 60, 13, 9, 1.2);
      fell(leib, cy, "rgba(130,40,12,0.32)", 50, 14, 9, 1.1);
      // Ohren.
      [-1, 1].forEach((s) => {
        ohr(s, "#d9591f", 1);
        c.beginPath();
        c.moveTo(243, cy + s * 14);
        c.quadraticCurveTo(243, cy + s * 23, 232, cy + s * 26);
        c.quadraticCurveTo(231, cy + s * 18, 237, cy + s * 12);
        c.fillStyle = "#1c1420";
        c.fill();
      });
      // Kopf.
      umriss(kopf, cy);
      const gk = c.createLinearGradient(222, 0, 310, 0);
      gk.addColorStop(0, "#e8692b"); gk.addColorStop(0.45, "#f5863e"); gk.addColorStop(1, "#d9622a");
      c.fillStyle = gk;
      c.fill();
      c.save();
      umriss(kopf, cy);
      c.clip();
      c.fillStyle = "#fff6ea";
      [-1, 1].forEach((s) => { c.beginPath(); c.moveTo(243, cy + s * 24); c.quadraticCurveTo(262, cy + s * 9, 300, cy + s * 4.4); c.lineTo(306, cy + s * 12); c.closePath(); c.fill(); });
      c.restore();
      fell(kopf, cy, "rgba(255,206,150,0.4)", 26, 15, 6, 1);
      // Augen und Nase.
      [-1, 1].forEach((s) => {
        c.fillStyle = "#140d14"; oval(265, cy + s * 8.6, 4.2, 2.6, s * 0.35); c.fill();
        c.fillStyle = "#ffd257"; oval(266, cy + s * 8.5, 1.9, 1.4); c.fill();
      });
      c.fillStyle = "#120c12"; oval(309, cy, 4, 3.6); c.fill();
      c.fillStyle = "rgba(255,255,255,0.7)"; oval(309.6, cy - 1.2, 1.2, 0.9); c.fill();
    });

    // --- Die Hunde: alle nach rechts, Schwanz links ----------------------------
    // Laufhund: weiss, schwarzer Sattel, brauner Kopf, lange Behänge.
    feld1("hund0", 288, 116, (w, h) => {
      const cy = h / 2;
      const rute = [[6, 1.5], [22, 3.4], [48, 4.4], [74, 6]];
      const leib = [[64, 8], [80, 17], [102, 21], [128, 18.5], [154, 20.5], [180, 23], [200, 19], [214, 15]];
      const kopf = [[204, 12], [218, 18], [234, 19.5], [250, 15], [266, 10.5], [279, 7.5]];
      c.lineWidth = 4; c.strokeStyle = RAND;
      [rute, leib, kopf].forEach((p) => { umriss(p, cy); c.stroke(); });
      umriss(rute, cy); const gr = c.createLinearGradient(6, 0, 74, 0); gr.addColorStop(0, "#fffdf6"); gr.addColorStop(0.35, "#fffdf6"); gr.addColorStop(0.45, "#2a2230"); gr.addColorStop(1, "#2a2230"); c.fillStyle = gr; c.fill();
      umriss(leib, cy); c.fillStyle = "#f7f1e6"; c.fill();
      c.save(); umriss(leib, cy); c.clip();
      c.fillStyle = "#b5672c"; oval(78, cy - 13, 20, 12); c.fill(); oval(80, cy + 14, 20, 11); c.fill();
      c.fillStyle = "#2a2230"; c.beginPath(); c.moveTo(70, cy - 12); c.quadraticCurveTo(110, cy - 25, 168, cy - 15); c.quadraticCurveTo(186, cy, 166, cy + 14); c.quadraticCurveTo(110, cy + 24, 70, cy + 12); c.closePath(); c.fill();
      c.restore();
      fell(leib, cy, "rgba(255,255,255,0.18)", 46, 21, 8);
      umriss(kopf, cy); c.fillStyle = "#c4763a"; c.fill();
      c.save(); umriss(kopf, cy); c.clip(); c.fillStyle = "#fff8ec"; c.beginPath(); c.moveTo(214, cy - 2); c.quadraticCurveTo(250, cy - 6, 284, cy - 10); c.lineTo(284, cy + 10); c.quadraticCurveTo(250, cy + 6, 214, cy + 2); c.fill(); c.restore();
      // Behänge.
      [-1, 1].forEach((s) => { c.beginPath(); c.moveTo(236, cy + s * 14); c.quadraticCurveTo(236, cy + s * 33, 217, cy + s * 34); c.quadraticCurveTo(204, cy + s * 30, 214, cy + s * 14); c.closePath(); c.fillStyle = "#8c4a20"; c.fill(); c.lineWidth = 2.4; c.strokeStyle = RAND; c.stroke(); });
      c.strokeStyle = "#e03a3a"; c.lineWidth = 6.5; c.beginPath(); c.moveTo(206, cy - 16); c.quadraticCurveTo(212, cy, 206, cy + 16); c.stroke();
      gesicht(250, cy, 8.8, 280, "#fff3c0");
    });
    // Windhund: silbern, schmal, lange Schnauze.
    feld1("hund1", 320, 100, (w, h) => {
      const cy = h / 2;
      const rute = [[6, 1.2], [30, 2.6], [70, 3.6], [96, 5]];
      const leib = [[86, 7], [102, 15], [122, 17], [146, 10.5], [170, 11.5], [196, 17], [214, 15.5], [230, 10], [244, 8]];
      const kopf = [[236, 8], [250, 13], [264, 12.5], [280, 8], [298, 5.4], [312, 3.8]];
      c.lineWidth = 4; c.strokeStyle = RAND;
      [rute, leib, kopf].forEach((p) => { umriss(p, cy); c.stroke(); });
      const gg = c.createLinearGradient(0, cy - 18, 0, cy + 18); gg.addColorStop(0, "#3a3550"); gg.addColorStop(0.35, "#655f80"); gg.addColorStop(0.5, "#4d4768"); gg.addColorStop(0.65, "#655f80"); gg.addColorStop(1, "#3a3550");
      c.fillStyle = gg;
      [rute, leib, kopf].forEach((p) => { umriss(p, cy); c.fill(); });
      // Die Renndecke: gelb mit schwarzem Rand, darauf ein Stern.
      c.save(); umriss(leib, cy); c.clip();
      c.fillStyle = "#1c1730"; c.fillRect(112, 0, 106, h); c.fillStyle = "#ffcf2e"; c.fillRect(117, 0, 96, h);
      c.fillStyle = "rgba(255,255,255,0.35)"; c.fillRect(117, cy - 5, 96, 10); c.fillStyle = "rgba(150,80,0,0.25)"; c.fillRect(117, cy - 20, 96, 7); c.fillRect(117, cy + 13, 96, 7);
      c.restore();
      c.fillStyle = "#1c1730"; c.beginPath(); for (let i = 0; i < 10; i += 1) { const a = (i / 10) * TAU, q = i % 2 ? 4 : 9; c.lineTo(178 + Math.cos(a) * q, cy + Math.sin(a) * q); } c.fill();
      [-1, 1].forEach((s) => { c.beginPath(); c.moveTo(262, cy + s * 9); c.quadraticCurveTo(254, cy + s * 19, 238, cy + s * 17); c.quadraticCurveTo(242, cy + s * 9, 252, cy + s * 6); c.closePath(); c.fillStyle = "#2c2742"; c.fill(); c.lineWidth = 2; c.strokeStyle = RAND; c.stroke(); });
      c.strokeStyle = "#ffcf2e"; c.lineWidth = 7; c.beginPath(); c.moveTo(236, cy - 10); c.quadraticCurveTo(240, cy, 236, cy + 10); c.stroke();
      gesicht(276, cy, 6.6, 312, "#ffe9a0", 0.9);
    });
    // Sennenhund: schwarz, weisser Kragen und Blesse, braune Backen, Ringelrute.
    feld1("hund2", 288, 124, (w, h) => {
      const cy = h / 2;
      const leib = [[42, 9], [58, 22], [82, 27], [112, 25], [142, 27], [170, 28], [192, 24], [208, 18]];
      const kopf = [[198, 15], [214, 23], [232, 24], [248, 18], [264, 13], [279, 9.5]];
      c.lineWidth = 4; c.strokeStyle = RAND;
      [leib, kopf].forEach((p) => { umriss(p, cy); c.stroke(); });
      umriss(leib, cy); c.fillStyle = "#25212f"; c.fill();
      fell(leib, cy, "rgba(140,150,200,0.35)", 90, 31, 10, 1.5);
      c.save(); umriss(leib, cy); c.clip(); c.fillStyle = "#fffaf0"; c.beginPath(); c.moveTo(176, cy - 30); c.quadraticCurveTo(192, cy, 176, cy + 30); c.lineTo(204, cy + 30); c.quadraticCurveTo(214, cy, 204, cy - 30); c.fill(); c.restore();
      // Die Rute liegt geringelt auf dem Rücken.
      c.strokeStyle = RAND; c.lineWidth = 19; c.beginPath(); c.arc(58, cy - 4, 13, 0.4, 5.2); c.stroke();
      c.strokeStyle = "#2f2a3a"; c.lineWidth = 14; c.beginPath(); c.arc(58, cy - 4, 13, 0.4, 5.2); c.stroke();
      c.strokeStyle = "#fffaf0"; c.lineWidth = 10; c.beginPath(); c.arc(58, cy - 4, 13, 4.1, 5.2); c.stroke();
      umriss(kopf, cy); c.fillStyle = "#25212f"; c.fill();
      c.save(); umriss(kopf, cy); c.clip();
      c.fillStyle = "#c56a2a"; [-1, 1].forEach((s) => { oval(248, cy + s * 16, 15, 8, s * 0.2); c.fill(); });
      c.fillStyle = "#fffaf0"; c.beginPath(); c.moveTo(206, cy - 2.4); c.quadraticCurveTo(244, cy - 4, 262, cy - 13); c.lineTo(286, cy - 12); c.lineTo(286, cy + 12); c.lineTo(262, cy + 13); c.quadraticCurveTo(244, cy + 4, 206, cy + 2.4); c.fill();
      c.restore();
      [-1, 1].forEach((s) => { c.beginPath(); c.moveTo(234, cy + s * 18); c.quadraticCurveTo(232, cy + s * 34, 214, cy + s * 32); c.quadraticCurveTo(208, cy + s * 24, 216, cy + s * 17); c.closePath(); c.fillStyle = "#1a1722"; c.fill(); c.lineWidth = 2; c.strokeStyle = "rgba(120,126,170,0.7)"; c.stroke(); });
      gesicht(251, cy, 10, 280, "#ffe28a");
    });
    // Dogge: gross, stahlblau, schwere Schultern, Stachelhalsband.
    feld1("hund3", 384, 156, (w, h) => {
      const cy = h / 2;
      const rute = [[6, 2], [40, 4], [84, 6], [110, 8]];
      const leib = [[98, 13], [116, 27], [142, 31], [172, 25], [204, 27], [236, 35], [262, 32], [282, 24]];
      const kopf = [[272, 20], [288, 28], [308, 29], [328, 23], [348, 18], [368, 14], [377, 9]];
      c.lineWidth = 5; c.strokeStyle = RAND;
      [rute, leib, kopf].forEach((p) => { umriss(p, cy); c.stroke(); });
      const gd = c.createLinearGradient(0, cy - 34, 0, cy + 34); gd.addColorStop(0, "#363a55"); gd.addColorStop(0.3, "#5a6284"); gd.addColorStop(0.5, "#474e6e"); gd.addColorStop(0.7, "#5a6284"); gd.addColorStop(1, "#363a55");
      c.fillStyle = gd;
      [rute, leib].forEach((p) => { umriss(p, cy); c.fill(); });
      c.fillStyle = "rgba(24,24,46,0.45)"; [[140, -12, 22, 9], [178, 14, 26, 8], [232, -18, 20, 9], [228, 18, 16, 8]].forEach(([x, y, a, b]) => { oval(x, cy + y, a, b, 0.2); c.fill(); });
      fell(leib, cy, "rgba(170,184,230,0.25)", 60, 41, 10, 1.6);
      c.strokeStyle = "rgba(20,20,40,0.5)"; c.lineWidth = 5; c.beginPath(); c.moveTo(110, cy); c.lineTo(270, cy); c.stroke();
      umriss(kopf, cy); c.fillStyle = "#4b5273"; c.fill();
      c.save(); umriss(kopf, cy); c.clip(); c.fillStyle = "#1b1a2a"; oval(362, cy, 26, 24); c.fill(); c.restore();
      [-1, 1].forEach((s) => { c.beginPath(); c.moveTo(310, cy + s * 18); c.lineTo(286, cy + s * 42); c.lineTo(284, cy + s * 20); c.closePath(); c.fillStyle = "#2b2e48"; c.fill(); c.lineWidth = 2.6; c.strokeStyle = RAND; c.stroke(); });
      c.strokeStyle = "#a52632"; c.lineWidth = 11; c.beginPath(); c.moveTo(272, cy - 26); c.quadraticCurveTo(280, cy, 272, cy + 26); c.stroke();
      c.fillStyle = "#ffe6a8"; for (let i = -3; i <= 3; i += 1) { oval(276 - Math.abs(i) * 0.9, cy + i * 7.4, 2.6, 2.6); c.fill(); }
      gesicht(334, cy, 13, 377, "#ff8a50", 1.35);
    });
    // Dackel: lang, niedrig, im gestrickten Pullover.
    feld1("hund4", 240, 92, (w, h) => {
      const cy = h / 2;
      const rute = [[5, 1.2], [24, 2.6], [48, 4.2]];
      const leib = [[40, 7], [54, 14], [80, 15.5], [110, 15], [140, 16], [160, 14.5], [174, 11]];
      const kopf = [[166, 9], [178, 14], [192, 14.5], [206, 10], [220, 7], [231, 5]];
      c.lineWidth = 3.6; c.strokeStyle = RAND;
      [rute, leib, kopf].forEach((p) => { umriss(p, cy); c.stroke(); });
      c.fillStyle = "#4a2f2a";
      [rute, leib, kopf].forEach((p) => { umriss(p, cy); c.fill(); });
      c.save(); umriss(leib, cy); c.clip();
      const streif = ["#2f8f5b", "#f6f0dc", "#2f8f5b", "#d9433f", "#2f8f5b", "#f6f0dc", "#2f8f5b"];
      streif.forEach((f, i) => { c.fillStyle = f; c.fillRect(68 + i * 13, 0, 13.4, h); });
      c.strokeStyle = "rgba(0,0,0,0.16)"; c.lineWidth = 1.3; for (let x = 70; x < 158; x += 4.2) { c.beginPath(); for (let y = cy - 18; y < cy + 18; y += 5) { c.moveTo(x, y); c.lineTo(x + 2, y + 2.5); c.lineTo(x, y + 5); } c.stroke(); }
      c.restore();
      c.save(); umriss(kopf, cy); c.clip(); c.fillStyle = "#c98242"; oval(222, cy, 18, 6); c.fill(); c.restore();
      [-1, 1].forEach((s) => { c.beginPath(); c.moveTo(194, cy + s * 10); c.quadraticCurveTo(194, cy + s * 26, 179, cy + s * 26); c.quadraticCurveTo(168, cy + s * 22, 177, cy + s * 9); c.closePath(); c.fillStyle = "#33201d"; c.fill(); c.lineWidth = 2; c.strokeStyle = RAND; c.stroke(); });
      gesicht(205, cy, 6.6, 232, "#ffe9a0", 0.85);
    });
    function gesicht(x, cy, b, nase, auge, k = 1) {
      [-1, 1].forEach((s) => {
        c.fillStyle = "#120c14"; oval(x, cy + s * b, 4.6 * k, 3.1 * k, s * 0.3); c.fill();
        c.fillStyle = auge; oval(x + 0.8 * k, cy + s * b, 2.3 * k, 1.7 * k); c.fill();
      });
      c.fillStyle = "#0f0b12"; oval(nase - 1.5 * k, cy, 4.8 * k, 4.6 * k); c.fill();
      c.fillStyle = "rgba(255,255,255,0.65)"; oval(nase - 0.8 * k, cy - 1.6 * k, 1.4 * k, 1 * k); c.fill();
    }
    // Ein Bein (weiss, wird eingefärbt), die Pfote dunkler.
    feld1("bein", 56, 20, (w, h) => {
      c.strokeStyle = RAND; c.lineWidth = 15; c.beginPath(); c.moveTo(9, h / 2); c.lineTo(47, h / 2); c.stroke();
      c.strokeStyle = "#fff"; c.lineWidth = 10.5; c.beginPath(); c.moveTo(9, h / 2); c.lineTo(46, h / 2); c.stroke();
      c.fillStyle = "rgba(0,0,0,0.3)"; oval(47, h / 2, 6, 5.4); c.fill();
    });

    // --- Tannen: Astkränze, die übereinander stehen -----------------------------
    // Jeder Ast: dunkles Nadelgrün, darauf dicke Kissen aus Schnee.
    const kranz = (name, zweige, saat) => feld1(name, 256, 256, (w) => {
      const z = bildWuerfel(saat), m = w / 2, wd = [];
      c.translate(m, m);
      for (let i = 0; i < zweige; i += 1) wd.push({ a: (i / zweige) * TAU + (z() - 0.5) * 0.16, l: m * (0.8 + z() * 0.17), s: z() });
      // Nadeln: jeder Ast ein gezackter Wedel.
      const wedel = (d, k, f) => {
        c.save(); c.rotate(d.a); c.fillStyle = f; c.beginPath(); c.moveTo(0, -9);
        const n = 6;
        for (let i = 1; i <= n; i += 1) { const x = (d.l * k * i) / n, b = (1 - (i - 0.6) / n) * m * 0.3 * k + 4; c.lineTo(x - 4, -b); c.lineTo(x + 3, -b * 0.42); }
        c.lineTo(d.l * k + 5, 0);
        for (let i = n; i >= 1; i -= 1) { const x = (d.l * k * i) / n, b = (1 - (i - 0.6) / n) * m * 0.3 * k + 4; c.lineTo(x + 3, b * 0.42); c.lineTo(x - 4, b); }
        c.lineTo(0, 9); c.closePath(); c.fill(); c.restore();
      };
      wd.forEach((d) => wedel(d, 1, "#0a2236"));
      wd.forEach((d) => wedel(d, 0.92, "#15504c"));
      wd.forEach((d) => wedel(d, 0.72, "#1f6a5b"));
      // Schnee: runde Kissen, nach aussen kleiner, unten blau, oben weiss.
      const kissen = (dy, f, k) => wd.forEach((d) => {
        c.save(); c.rotate(d.a);
        for (let i = 0; i < 6; i += 1) { const t = 0.2 + i * 0.135, r = m * (0.128 - i * 0.012) * k; c.fillStyle = f; oval(d.l * t, Math.sin(d.s * 40 + i * 2) * 3 + dy, r * 1.25, r); c.fill(); }
        c.restore();
      });
      kissen(0, "#8fb0e8", 1.08);
      kissen(0, "#d7e5ff", 0.92);
      kissen(0, "#ffffff", 0.66);
      const r = c.createRadialGradient(0, 0, 0, 0, 0, m * 0.55);
      r.addColorStop(0, "rgba(10,28,60,0.75)"); r.addColorStop(0.6, "rgba(10,28,60,0.28)"); r.addColorStop(1, "rgba(10,28,60,0)");
      c.globalCompositeOperation = "source-atop"; c.fillStyle = r; c.fillRect(-m, -m, w, w);
    });
    kranz("kranz0", 12, 101);
    kranz("kranz1", 10, 202);
    feld1("wipfel", 128, 128, (w) => {
      const m = w / 2, z = bildWuerfel(77);
      c.translate(m, m);
      for (let i = 0; i < 8; i += 1) { const a = (i / 8) * TAU + z() * 0.2; c.fillStyle = "#17403f"; c.beginPath(); c.moveTo(Math.cos(a - 0.4) * 14, Math.sin(a - 0.4) * 14); c.lineTo(Math.cos(a) * m * 0.94, Math.sin(a) * m * 0.94); c.lineTo(Math.cos(a + 0.4) * 14, Math.sin(a + 0.4) * 14); c.fill(); }
      const g1 = c.createRadialGradient(0, 0, 2, 0, 0, m * 0.8); g1.addColorStop(0, "#ffffff"); g1.addColorStop(0.55, "#f2f7ff"); g1.addColorStop(0.8, "rgba(214,228,252,0.75)"); g1.addColorStop(1, "rgba(214,228,252,0)");
      c.fillStyle = g1; c.beginPath(); for (let i = 0; i < 16; i += 1) { const a = (i / 16) * TAU, r = m * (i % 2 ? 0.52 : 0.78); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.fill();
    });
    // Obstbaum: kahle Äste mit Schnee darauf.
    feld1("obst", 256, 256, (w) => {
      const m = w / 2, z = bildWuerfel(55), aeste = [];
      c.translate(m, m);
      const zweig = (x, y, a, l, d) => {
        if (d < 1.3 || l < 9) return;
        const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l;
        if (Math.hypot(x1, y1) > m * 0.95) return;
        aeste.push([x, y, x1, y1, d]);
        const n = d > 5 ? 3 : 2;
        for (let i = 0; i < n; i += 1) zweig(x1, y1, a + (z() - 0.5) * 1.5, l * (0.62 + z() * 0.24), d * 0.66);
      };
      for (let i = 0; i < 7; i += 1) zweig(0, 0, (i / 7) * TAU + z() * 0.5, m * (0.3 + z() * 0.08), 10.5);
      aeste.forEach(([a, b, e, f, d]) => { c.strokeStyle = "#241a2c"; c.lineWidth = d + 2; c.beginPath(); c.moveTo(a, b); c.lineTo(e, f); c.stroke(); });
      aeste.forEach(([a, b, e, f, d]) => { c.strokeStyle = "#4b3a40"; c.lineWidth = d * 0.8; c.beginPath(); c.moveTo(a, b); c.lineTo(e, f); c.stroke(); });
      aeste.forEach(([a, b, e, f, d]) => { c.strokeStyle = "rgba(236,243,255,0.95)"; c.lineWidth = Math.max(1.4, d * 0.5); c.beginPath(); c.moveTo(a - 1, b - 1); c.lineTo(e - 1, f - 1); c.stroke(); });
    });
    feld1("stamm", 96, 96, (w) => {
      const m = w / 2; c.translate(m, m);
      c.fillStyle = "#1a1322"; oval(0, 0, 40, 40); c.fill();
      c.fillStyle = "#4a3540"; oval(0, 0, 34, 34); c.fill();
      c.strokeStyle = "rgba(20,12,26,0.7)"; c.lineWidth = 3; for (let i = 0; i < 9; i += 1) { const a = (i / 9) * TAU; c.beginPath(); c.moveTo(Math.cos(a) * 20, Math.sin(a) * 20); c.lineTo(Math.cos(a) * 33, Math.sin(a) * 33); c.stroke(); }
    });
    // Ein Findling: kantige Flächen um einen verrückten Gipfel …
    feld1("fels", 160, 160, (w) => {
      const m = w / 2, z = bildWuerfel(29); c.translate(m, m);
      const e = [0, 0.62, 1.3, 1.75, 2.7, 3.25, 4.05, 4.5, 5.45].map((a0) => { const a = a0 + (z() - 0.5) * 0.2, d = m * (0.7 + z() * 0.27); return [Math.cos(a) * d, Math.sin(a) * d * 0.9]; });
      const innen = e.map(([x, y]) => { const k = 0.42 + z() * 0.2; return [x * k + 7, y * k - 9]; });
      const flaeche = (l, f) => { c.beginPath(); l.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); c.fillStyle = f; c.fill(); };
      c.lineJoin = "round"; c.lineWidth = 7; c.strokeStyle = "#14162c"; c.beginPath(); e.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); c.stroke();
      e.forEach((q, i) => { const n = (i + 1) % e.length; flaeche([q, e[n], innen[n], innen[i]], ["#4a4f72", "#5f668c", "#3c4062", "#6d759c", "#50567a"][(i * 3) % 5]); });
      flaeche(innen, "#7c85ab");
      c.strokeStyle = "rgba(18,20,44,0.55)"; c.lineWidth = 2;
      e.forEach((q, i) => { c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(innen[i][0], innen[i][1]); c.stroke(); });
      // Schnee in den Ritzen.
      c.fillStyle = "#c9d8f8"; e.forEach((q, i) => { if (i % 3) return; oval(q[0] * 0.8, q[1] * 0.8, 13, 7, i); c.fill(); });
    });
    // … und die Haube aus Schnee, die daraufliegt.
    feld1("haube", 160, 160, (w) => {
      const m = w / 2, z = bildWuerfel(77); c.translate(m, m);
      const l = Array.from({ length: 13 }, (_, i) => { const a = (i / 13) * TAU, d = m * (0.5 + z() * 0.32 + 0.14 * Math.cos(a * 2)); return [Math.cos(a) * d, Math.sin(a) * d * 0.8]; });
      const haube = (dx, dy, k, f) => { c.beginPath(); l.forEach((q, i) => { const n = l[(i + 1) % l.length], x = (q[0] + n[0]) / 2 * k + dx, y = (q[1] + n[1]) / 2 * k + dy; if (i) c.quadraticCurveTo(q[0] * k + dx, q[1] * k + dy, x, y); else c.moveTo(x, y); }); const q = l[0], n = l[1]; c.quadraticCurveTo(q[0] * k + dx, q[1] * k + dy, (q[0] + n[0]) / 2 * k + dx, (q[1] + n[1]) / 2 * k + dy); c.closePath(); c.fillStyle = f; c.fill(); };
      haube(0, 0, 1.06, "#7f9bd8"); haube(-1, -2, 0.98, "#d2e0fc"); haube(-5, -7, 0.78, "#ffffff");
    });
    // Hecke: ein verschneiter Busch mit Hagebutten.
    feld1("busch", 160, 160, (w) => {
      const m = w / 2, z = bildWuerfel(31); c.translate(m, m);
      for (let i = 0; i < 60; i += 1) { const a = z() * TAU, l = m * (0.7 + z() * 0.26); c.strokeStyle = z() < 0.5 ? "#2a1f35" : "#4d3a44"; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * l, Math.sin(a) * l); c.stroke(); }
      c.fillStyle = "rgba(40,44,70,0.9)"; oval(0, 0, m * 0.68, m * 0.68); c.fill();
      for (let i = 0; i < 40; i += 1) { const a = z() * TAU, d = Math.sqrt(z()) * m * 0.62, r = 8 + z() * 10; c.fillStyle = z() < 0.35 ? "#c3d3f3" : "#f4f8ff"; oval(Math.cos(a) * d, Math.sin(a) * d, r, r * 0.85, a); c.fill(); }
      for (let i = 0; i < 13; i += 1) { const a = z() * TAU, d = m * (0.45 + z() * 0.4); c.fillStyle = "#7c1220"; oval(Math.cos(a) * d, Math.sin(a) * d, 5, 5); c.fill(); c.fillStyle = "#ff4a4a"; oval(Math.cos(a) * d - 1, Math.sin(a) * d - 1, 3.4, 3.4); c.fill(); }
    });

    // --- Hof: Dach (eine Seite), Wände, Fenster, Tore ----------------------------
    // Das Dach: oben der First, unten die Traufe.
    feld1("dach", 512, 220, (w, h) => {
      const z = bildWuerfel(63);
      c.fillStyle = "#33253a"; c.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 11) for (let x = (y / 11) % 2 ? -10 : 0; x < w; x += 20) { c.fillStyle = z() < 0.5 ? "#452f42" : "#3b2a3e"; c.fillRect(x + 1, y + 1, 18, 9.4); }
      const g1 = c.createLinearGradient(0, 0, 0, h); g1.addColorStop(0, "#f2f7ff"); g1.addColorStop(0.55, "#dbe7ff"); g1.addColorStop(1, "#b3c6f2");
      c.fillStyle = g1; c.beginPath(); c.moveTo(-4, -4); c.lineTo(w + 4, -4); c.lineTo(w + 4, h - 26);
      for (let x = w; x >= 0; x -= 32) c.quadraticCurveTo(x - 10 + z() * 8, h - 6 - z() * 12, x - 32, h - 26 - z() * 16);
      c.closePath(); c.fill();
      c.strokeStyle = "rgba(120,142,200,0.35)"; c.lineWidth = 3;
      for (let i = 0; i < 9; i += 1) { const x = z() * w, y = 30 + z() * (h - 90); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 40, y + 7, x + 70 + z() * 40, y + z() * 6); c.stroke(); }
      // Eine Schneewehe quer über das Dach, die ein Stück schon gerutscht ist.
      c.fillStyle = "rgba(176,196,240,0.55)"; c.beginPath(); c.moveTo(w * 0.12, h * 0.4); c.bezierCurveTo(w * 0.3, h * 0.28, w * 0.5, h * 0.52, w * 0.78, h * 0.36); c.bezierCurveTo(w * 0.6, h * 0.56, w * 0.3, h * 0.5, w * 0.12, h * 0.4); c.fill();
      c.fillStyle = "rgba(160,180,228,0.6)"; c.fillRect(0, 0, w, 7);
    });
    feld1("wand", 256, 96, (w, h) => {
      const z = bildWuerfel(71); c.fillStyle = "#3a2432"; c.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 12) { c.fillStyle = z() < 0.5 ? "#6b4038" : "#5d3734"; c.fillRect(0, y + 1.5, w, 10); c.fillStyle = "rgba(255,200,150,0.12)"; c.fillRect(0, y + 2, w, 2); }
    });
    feld1("fenster", 72, 84, (w, h) => {
      c.fillStyle = "#fff4d8"; c.fillRect(0, 0, w, h);
      const g1 = c.createLinearGradient(0, 0, 0, h); g1.addColorStop(0, "#ffd87a"); g1.addColorStop(1, "#ff9f3c"); c.fillStyle = g1; c.fillRect(6, 6, w - 12, h - 12);
      c.fillStyle = "#fff3c4"; oval(w / 2, h * 0.45, 17, 20); c.fill();
      c.fillStyle = "#8a4a2a"; c.fillRect(w / 2 - 3, 4, 6, h - 8); c.fillRect(4, h * 0.44, w - 8, 6);
    });
    feld1("tor", 96, 96, (w, h) => {
      c.fillStyle = "#2b1b26"; c.fillRect(0, 0, w, h); c.fillStyle = "#8a4e33"; c.fillRect(5, 5, w - 10, h - 5);
      c.strokeStyle = "#4a2a26"; c.lineWidth = 4; for (let x = 5; x < w; x += 14) { c.beginPath(); c.moveTo(x, 5); c.lineTo(x, h); c.stroke(); }
      c.lineWidth = 9; c.strokeStyle = "#e9dcc4"; c.beginPath(); c.moveTo(9, 9); c.lineTo(w - 9, h - 4); c.moveTo(w - 9, 9); c.lineTo(9, h - 4); c.stroke();
    });
    feld1("loch", 64, 64, (w) => { c.fillStyle = "#120b14"; c.beginPath(); c.moveTo(6, w); c.lineTo(6, 32); c.arc(w / 2, 32, w / 2 - 6, Math.PI, 0); c.lineTo(w - 6, w); c.fill(); });
    feld1("latte", 160, 26, (w, h) => {
      c.fillStyle = "#1d1424"; c.fillRect(0, 2, w, h - 4); c.fillStyle = "#7a4d3a"; c.fillRect(0, 5, w, h - 10);
      c.strokeStyle = "rgba(40,20,24,0.6)"; c.lineWidth = 1.6; c.beginPath(); c.moveTo(8, 13); c.lineTo(70, 12); c.moveTo(80, 15); c.lineTo(150, 14); c.stroke();
      c.fillStyle = "#f4f8ff"; c.beginPath(); c.moveTo(0, 3); c.lineTo(w, 3); c.lineTo(w, 11); for (let x = w; x > 0; x -= 20) c.quadraticCurveTo(x - 10, 17, x - 20, 11); c.fill();
    });
    feld1("pfosten", 48, 48, (w) => {
      const m = w / 2; c.fillStyle = "#1d1424"; oval(m, m, 21, 21); c.fill(); c.fillStyle = "#6e4537"; oval(m, m, 17, 17); c.fill(); c.fillStyle = "#f6f9ff"; oval(m - 1, m - 1, 14.5, 14.5); c.fill();
    });
    // --- Huhn ------------------------------------------------------------------
    feld1("huhn", 128, 96, (w, h) => {
      const cy = h / 2;
      c.fillStyle = RAND; oval(56, cy, 40, 30); c.fill();
      c.fillStyle = "#5a2a18"; [-14, -5, 5, 14].forEach((y, i) => { c.beginPath(); c.moveTo(34, cy + y * 0.4); c.quadraticCurveTo(12, cy + y * 1.4, 3, cy + y * 1.2); c.quadraticCurveTo(10, cy + y * 0.6, 36, cy + y * 0.2 + (i - 1.5)); c.fill(); });
      const g1 = c.createRadialGradient(60, cy, 4, 56, cy, 38); g1.addColorStop(0, "#fff6dc"); g1.addColorStop(0.6, "#ffd58a"); g1.addColorStop(1, "#e08a35"); c.fillStyle = g1; oval(56, cy, 36, 26); c.fill();
      [-1, 1].forEach((s) => { c.fillStyle = "#f0a549"; oval(50, cy + s * 16, 24, 10, s * 0.12); c.fill(); c.strokeStyle = "rgba(90,36,14,0.7)"; c.lineWidth = 2; for (let i = 0; i < 4; i += 1) { c.beginPath(); c.arc(40 + i * 8, cy + s * 16, 7, 1.9, 4.4); c.stroke(); } });
      c.fillStyle = RAND; oval(92, cy, 16, 14); c.fill(); c.fillStyle = "#fff0c9"; oval(91, cy, 13, 11.5); c.fill();
      c.fillStyle = "#ffb21c"; c.beginPath(); c.moveTo(102, cy - 5); c.lineTo(117, cy); c.lineTo(102, cy + 5); c.fill();
      c.fillStyle = "#e5262e"; [[80, 0], [87, -1], [94, 0]].forEach(([x, y]) => { oval(x, cy + y, 6, 4.6); c.fill(); });
      c.fillStyle = "#160d12"; [-1, 1].forEach((s) => { oval(97, cy + s * 7, 2.4, 2.4); c.fill(); });
    });
    feld1("feder", 48, 24, (w, h) => { c.fillStyle = "#ffe2a8"; c.beginPath(); c.moveTo(3, h / 2); c.quadraticCurveTo(20, 0, 45, h / 2); c.quadraticCurveTo(20, h, 3, h / 2); c.fill(); c.strokeStyle = "#c98a3c"; c.lineWidth = 2; c.beginPath(); c.moveTo(3, h / 2); c.lineTo(42, h / 2); c.stroke(); });

    // --- Schnee, Atem, Licht -----------------------------------------------------
    const tupf = (name, w, stufen) => feld1(name, w, w, () => { const m = w / 2, r = c.createRadialGradient(m, m, 0, m, m, m); stufen.forEach(([k, f]) => r.addColorStop(k, f)); c.fillStyle = r; c.fillRect(0, 0, w, w); });
    tupf("flocke", 32, [[0, "rgba(255,255,255,1)"], [0.45, "rgba(255,255,255,0.85)"], [1, "rgba(255,255,255,0)"]]);
    tupf("schein", 128, [[0, "rgba(255,255,255,1)"], [0.25, "rgba(255,255,255,0.62)"], [0.55, "rgba(255,255,255,0.2)"], [1, "rgba(255,255,255,0)"]]);
    tupf("scheibe", 128, [[0, "rgba(255,255,255,1)"], [0.55, "rgba(255,255,255,0.9)"], [1, "rgba(255,255,255,0)"]]);
    feld1("klumpen", 48, 48, (w) => { const m = w / 2, z = bildWuerfel(5); for (let i = 0; i < 9; i += 1) { const a = z() * TAU, d = z() * m * 0.45; c.fillStyle = i < 3 ? "#c6d4f2" : "#ffffff"; oval(m + Math.cos(a) * d, m + Math.sin(a) * d, 6 + z() * 7, 5 + z() * 6); c.fill(); } });
    feld1("wolke", 128, 128, (w) => { const m = w / 2, z = bildWuerfel(8); for (let i = 0; i < 26; i += 1) { const a = z() * TAU, d = Math.sqrt(z()) * m * 0.55, q = m * (0.2 + z() * 0.22), x = m + Math.cos(a) * d, y = m + Math.sin(a) * d, r = c.createRadialGradient(x, y, 0, x, y, q); r.addColorStop(0, "rgba(255,255,255,0.28)"); r.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = r; c.fillRect(0, 0, w, w); } });
    feld1("stern", 48, 48, (w) => { const m = w / 2; c.translate(m, m); const f = (k, s) => { c.beginPath(); for (let i = 0; i < 10; i += 1) { const a = (i / 10) * TAU - Math.PI / 2, r = m * (i % 2 ? 0.42 : 0.94) * k; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fillStyle = s; c.fill(); }; f(1, "#7a3d08"); f(0.78, "#ffd84a"); });
    feld1("ring", 128, 128, (w) => { const m = w / 2; c.strokeStyle = "#fff"; c.lineWidth = 7; c.beginPath(); c.arc(m, m, m - 8, 0, TAU); c.stroke(); });
    feld1("weiss", 16, 16, (w) => { c.fillStyle = "#fff"; c.fillRect(-2, -2, w + 4, w + 4); });
    feld1("augen", 96, 56, (w, h) => {
      [-1, 1].forEach((s) => { const x = w / 2 + s * 20, r = c.createRadialGradient(x, h / 2, 1, x, h / 2, 20); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.3, "rgba(255,255,255,0.55)"); r.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = r; c.fillRect(0, 0, w, h); });
      [-1, 1].forEach((s) => { c.fillStyle = "#fff"; oval(w / 2 + s * 20, h / 2, 10.5, 7.5, s * 0.3); c.fill(); c.fillStyle = "#140a10"; oval(w / 2 + s * 20, h / 2, 2.6, 6); c.fill(); });
    });

    // --- Schatten: liegen nach rechts, der Fuss links -----------------------------
    feld1("schTanne", 256, 104, (w, h) => {
      const m = h / 2; c.fillStyle = "#fff"; c.beginPath(); c.moveTo(6, m - 5); c.lineTo(20, m - 6);
      const n = 6; for (let i = 0; i < n; i += 1) { const x = 18 + (i / n) * 216, b = (m - 4) * (1 - i / (n + 0.6)); c.lineTo(x + 2, m - b); c.lineTo(x + 34, m - b * 0.42); }
      c.lineTo(250, m); for (let i = n - 1; i >= 0; i -= 1) { const x = 18 + (i / n) * 216, b = (m - 4) * (1 - i / (n + 0.6)); c.lineTo(x + 34, m + b * 0.42); c.lineTo(x + 2, m + b); }
      c.lineTo(20, m + 6); c.lineTo(6, m + 5); c.closePath(); c.fill();
    });
    feld1("schObst", 256, 128, (w, h) => {
      const m = h / 2, z = bildWuerfel(14); c.strokeStyle = "#fff";
      const zw = (x, y, a, l, d) => { if (d < 1.4) return; const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l; c.lineWidth = d; c.beginPath(); c.moveTo(x, y); c.lineTo(x1, y1); c.stroke(); for (let i = 0; i < 3; i += 1) zw(x1, y1, a + (z() - 0.5) * 1.5, l * 0.68, d * 0.62); };
      zw(2, m, 0, 74, 11);
    });

    // --- Ziffern fürs Bild («+10») --------------------------------------------------
    c.font = "900 76px system-ui, -apple-system, 'Segoe UI', sans-serif";
    c.textBaseline = "alphabetic";
    [..."0123456789+"].forEach((z) => feld1(`z${z}`, Math.ceil(c.measureText(z).width) + 14, 84, () => {
      c.font = "900 76px system-ui, -apple-system, 'Segoe UI', sans-serif";
      c.lineWidth = 12; c.strokeStyle = "rgba(20,14,40,0.95)"; c.strokeText(z, 7, 68); c.fillStyle = "#fff"; c.fillText(z, 7, 68);
    }));
    if (ry + rh > BOGEN) console.warn("Bogen zu klein", ry + rh);
    return bogen;
  }

  // ---------------------------------------------------------------------------
  // WebGL: der Schnee als Relief, Schatten, und alle Figuren aus dem Bogen
  // ---------------------------------------------------------------------------
  // Drei Durchgänge je Bild: (1) die Schatten in halber Auflösung in eine
  // eigene Karte (das Dunklere gewinnt, nichts wird doppelt dunkel), (2) der
  // Schnee über die ganze Fläche – sein Relief kommt aus der Spurkarte, darum
  // fängt jede Pfote das Mondlicht –, (3) alle Figuren aus einem Bogen in
  // einem Zug. Die Spurkarte ist ein Ring aus 6 × 6 Kacheln: Was neu ins Bild
  // kommt, wird einmal gemalt, danach kommen nur die neuen Tritte dazu.
  let canvas = null, hud = null, g = null, gl = null;
  const view = { dpr: 1, cssW: 0, cssH: 0, pw: 0, ph: 0, mc: 24, m: 48, frei: 0, wM: 16, hM: 35 };
  const cam = { x: 0, y: -3, zoom: 1, wx: 0, wy: 0 };
  const gfx = { ok: false, verloren: false };

  const KART = 6;                       // Kacheln je Richtung
  const KART_M = KART * K.KACHEL;       // 48 m
  const SPUR_PX = 320;                  // Bildpunkte je Kachel (40 je Meter)
  const FELD_PX = 32;

  const STIMMUNG_GLSL = `
    uniform vec4 uNebel;
    uniform highp vec4 uMitte;
    uniform highp vec2 uGross;
    uniform float uRand;
    vec3 stimmung(vec3 c, float a, highp vec2 px, float n) {
      highp float w = length(px - uMitte.xy);
      float f = uNebel.a * smoothstep(uMitte.z, uMitte.w, w * (0.72 + 0.56 * n));
      c = mix(c, uNebel.rgb * a, f);
      vec2 q = px / uGross - 0.5;
      return c * (1.0 - uRand * dot(q, q));
    }`;

  const SCHNEE_VS = `#version 300 es
    uniform vec4 uCam;
    out highp vec2 vW; out highp vec2 vP; out highp vec2 vS;
    uniform highp vec2 uGross;
    void main() {
      vec2 p = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0);
      vS = p * 0.5 + 0.5;
      vW = uCam.xy + vec2(p.x, -p.y) * uCam.zw;
      vP = vec2(vS.x, 1.0 - vS.y) * uGross;
      gl_Position = vec4(p, 0.0, 1.0);
    }`;
  const SCHNEE_FS = `#version 300 es
    precision highp float;
    in vec2 vW; in vec2 vP; in vec2 vS; out vec4 raus;
    uniform sampler2D uSpur, uFeld, uSch, uRausch;
    uniform vec3 uHell, uDunkel, uEis, uGlanz;
    uniform vec2 uMond, uTex;
    uniform vec4 uGlut;
    uniform float uZeit, uFunkel;
    ${STIMMUNG_GLSL}
    float ab(float a, float b, float x) { return 1.0 - smoothstep(a, b, x); }
    void main() {
      vec2 k = vW * ${(1 / KART_M).toFixed(8)};
      const float e = ${(1.15 / (KART * SPUR_PX)).toFixed(8)};
      vec4 s = texture(uSpur, k);
      float hx = texture(uSpur, k + vec2(e, 0.0)).r - s.r;
      float hy = texture(uSpur, k + vec2(0.0, e)).r - s.r;
      vec4 f = texture(uFeld, k);
      vec4 ra = texture(uRausch, vW * 0.043);
      vec4 rb = texture(uRausch, vW * 0.31);
      // Drei Blicke in die Schattenkarte: weiche Ränder.
      float sch = (texture(uSch, vS).r + texture(uSch, vS + uTex * vec2(0.9, 0.5)).r + texture(uSch, vS + uTex * vec2(-0.6, 0.9)).r) * 0.3333;
      float eis = f.r * 8.0 - 3.0 + (rb.r - 0.5) * 0.34;
      float aufEis = smoothstep(-0.05, 0.05, eis);
      // Das Gefälle: Wehen, feine Windrillen, Spuren.
      float rille = sin(dot(vW, vec2(2.1, 5.3)) + (ra.r + ra.b) * 16.0) * smoothstep(0.42, 0.7, ra.g);
      vec2 n = (f.gb - 0.5) * 0.7 + (rb.gb - 0.5) * 0.09 + vec2(0.03, 0.075) * rille;
      vec2 sp = vec2(hx, hy) * 3.4;
      n += sp * (1.0 - 0.75 * aufEis);
      float wall = smoothstep(-0.75, -0.08, eis) * (1.0 - aufEis);
      float licht = 0.9 + dot(n, uMond) + wall * 0.12;
      float hell = clamp(licht, 0.0, 1.0) * (1.0 - 0.8 * sch);
      vec3 c = mix(uDunkel, uHell, hell);
      c = mix(c, uDunkel * 1.2 + 0.03, 0.72 * clamp((0.47 - s.r) * 3.4, 0.0, 1.0));
      c += uGlanz * (smoothstep(1.02, 1.5, licht) * 0.3) * (1.0 - sch);
      // Funkeln: einzelne Kristalle, die mit dem Blick wandern.
      float gl = texture(uRausch, vW * 0.83).a;
      float bl = fract(gl * 37.0 + dot(vW, vec2(0.21, 0.17)) + uZeit * 0.23);
      c += uGlanz * step(0.9, gl) * smoothstep(0.86, 1.0, bl) * uFunkel * (1.0 - sch) * (1.0 - aufEis);
      // Das Eis: dunkel, mit Rissen, der Mond darin.
      if (aufEis > 0.0) {
        float riss = ab(0.0, 0.035, abs(ra.g - 0.5)) * 0.5 + ab(0.0, 0.03, abs(rb.b - 0.52)) * 0.22;
        vec3 ei = mix(uEis * 0.55, uEis * 1.25, ra.r) + riss * uHell * 0.34;
        vec2 q = (vP - uGross * vec2(0.36, 0.3)) / uGross.y;
        ei += uGlanz * exp(-dot(q, q) * 9.0) * (0.34 + 0.3 * rb.r) * (1.0 - 0.8 * sch);
        ei += uHell * smoothstep(0.02, 0.2, abs(s.r - 0.5)) * 0.5;
        ei *= 1.0 - 0.5 * sch;
        ei = mix(ei, uHell * 0.9, smoothstep(0.62, 0.8, ra.b) * 0.35);
        // Dünn: heller, voller feiner Sprünge – es trägt nur den Fuchs.
        float du = smoothstep(0.02, 0.2, f.a);
        float netz = ab(0.0, 0.05, abs(rb.g - 0.5)) + ab(0.0, 0.05, abs(rb.r - 0.5));
        ei = mix(ei, vec3(0.16, 0.62, 0.72) * (0.55 + 0.5 * uHell.b) * (0.75 + 0.35 * ra.r), du * 0.8);
        ei += du * netz * 0.42 + smoothstep(0.0, 0.05, f.a) * (1.0 - smoothstep(0.06, 0.16, f.a)) * 0.35;
        c = mix(c, ei * (1.0 - 0.35 * ab(0.0, 0.5, eis)), aufEis);
      }
      // Ein Loch: schwarzes Wasser, darin Wellen und der Mond.
      float loch = smoothstep(0.4, 0.55, s.g);
      if (loch > 0.0) {
        float we = sin(rb.r * 14.0 + uZeit * 3.0) * 0.5 + 0.5;
        c = mix(c, vec3(0.01, 0.05, 0.12) + uGlanz * smoothstep(0.86, 1.0, we) * 0.3, loch);
      }
      c += uHell * smoothstep(0.12, 0.4, s.g) * (1.0 - loch) * 0.45;
      // Der warme Schimmer rund um den Fuchs.
      float w = length(vW - uGlut.xy);
      c += vec3(1.0, 0.45, 0.16) * uGlut.z * exp(-w * w * uGlut.w);
      raus = vec4(stimmung(c, 1.0, vP, mix(0.5, ra.r, 0.7) + (gl - 0.5) * 0.12), 1.0);
    }`;

  // Figuren: ein Rechteck (oder ein gebogener Streifen) aus dem Bogen. aEx.x:
  // wie sehr es leuchtet statt deckt, aEx.y: wie sehr Schatten und Nebel zählen.
  const FIGUR_VS = `#version 300 es
    layout(location = 0) in vec2 aP; layout(location = 1) in vec2 aU; layout(location = 2) in vec4 aF; layout(location = 3) in vec2 aEx;
    uniform highp vec2 uGross;
    out vec2 vU; out vec4 vF; out vec2 vEx; out vec2 vP;
    void main() {
      vU = aU; vF = aF; vEx = aEx; vP = aP;
      vec2 p = aP / uGross * 2.0 - 1.0;
      gl_Position = vec4(p.x, -p.y, 0.0, 1.0);
    }`;
  const FIGUR_FS = `#version 300 es
    precision mediump float;
    in vec2 vU; in vec4 vF; in vec2 vEx; in highp vec2 vP; out vec4 raus;
    uniform sampler2D uBogen, uSch;
    ${STIMMUNG_GLSL}
    void main() {
      vec4 t = texture(uBogen, vU);
      vec3 c = t.rgb * vF.rgb;
      float a = t.a * vF.a;
      c *= vF.a;
      if (vEx.y > 0.0) {
        float s = texture(uSch, vec2(vP.x, uGross.y - vP.y) / uGross).r;
        c *= 1.0 - 0.2 * s * vEx.y;
        c = stimmung(c, a, vP, 0.5);
      }
      raus = vec4(c, a * (1.0 - vEx.x));
    }`;
  const SCHATTEN_FS = `#version 300 es
    precision mediump float;
    in vec2 vU; in vec4 vF; in vec2 vEx; in highp vec2 vP; out vec4 raus;
    uniform sampler2D uBogen;
    void main() { raus = vec4(texture(uBogen, vU).a * vF.a); }`;

  // Stempel in die Spurkarte: r ist die Höhe (0,5 unberührt), g offenes Wasser.
  const STEMPEL_VS = `#version 300 es
    layout(location = 0) in vec2 aP; layout(location = 1) in vec2 aU; layout(location = 2) in vec3 aA;
    out vec2 vU; flat out vec3 vA;
    void main() { vU = aU; vA = aA; gl_Position = vec4(aP * 2.0 - 1.0, 0.0, 1.0); }`;
  const STEMPEL_FS = `#version 300 es
    precision highp float;
    in vec2 vU; flat in vec3 vA; out vec4 raus;
    uniform sampler2D uRausch;
    float ab(float a, float b, float x) { return 1.0 - smoothstep(a, b, x); }
    void main() {
      float h = 0.5, a = 0.0, l = 0.0;
      vec4 r = texture(uRausch, vU * 0.13 + vA.z);
      if (vA.x < 0.5) {
        // Eine Pfote: Mulde mit Wulst.
        float d = length(vU);
        h = 0.5 - 0.4 * vA.y * ab(0.42, 0.68, d) + 0.1 * vA.y * smoothstep(0.6, 0.78, d);
        a = ab(0.7, 1.0, d);
      } else if (vA.x < 1.5) {
        // Eine Schleifspur: Rinne, links und rechts aufgeworfener Schnee.
        float d = abs(vU.y) + (r.r - 0.5) * 0.24;
        h = 0.5 - 0.44 * vA.y * ab(0.3, 0.55, d) + 0.34 * vA.y * smoothstep(0.42, 0.66, d) * (0.6 + 0.8 * r.g);
        a = ab(0.72, 1.0, d) * ab(0.75, 1.0, abs(vU.x));
      } else if (vA.x < 2.5) {
        // Eine Wanne: Hier ist einer gepurzelt.
        float d = length(vU) + (r.r - 0.5) * 0.5;
        h = 0.5 - 0.3 * vA.y * ab(0.35, 0.75, d) + 0.3 * vA.y * smoothstep(0.55, 0.78, d) + (r.b - 0.5) * 0.5;
        a = ab(0.8, 1.0, d);
      } else if (vA.x < 3.5) {
        // Ein Loch im Eis.
        float d = length(vU) + (r.r - 0.5) * 0.3 + 0.05 * sin(atan(vU.y, vU.x) * 7.0);
        l = ab(0.74, 0.86, d) + 0.3 * ab(0.86, 1.0, d);
        a = ab(0.96, 1.02, d);
      } else {
        // Klumpen: aufgeworfener Schnee.
        float d = length(vU) + (r.g - 0.5) * 0.5;
        h = 0.5 + 0.4 * vA.y * ab(0.2, 0.9, d);
        a = ab(0.6, 1.0, d);
      }
      raus = vec4(h, l, 0.0, a);
    }`;

  function programm(vs, fs) {
    const mach = (art, text) => {
      const s = gl.createShader(art);
      gl.shaderSource(s, text);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`Shader: ${gl.getShaderInfoLog(s)}`);
      return s;
    };
    const p = gl.createProgram();
    gl.attachShader(p, mach(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, mach(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(`Programm: ${gl.getProgramInfoLog(p)}`);
    const orte = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
    for (let i = 0; i < n; i += 1) { const u = gl.getActiveUniform(p, i); orte[u.name] = gl.getUniformLocation(p, u.name); }
    return { p, orte };
  }

  // --- Ein Stoss Vierecke: vier Ecken zu je zehn Zahlen -------------------------
  const ECK = 10;
  function stoss(max) {
    return { max, d: new Float32Array(max * 4 * ECK), n: 0 };
  }
  const figuren = stoss(3600);
  const schatten = stoss(1400);
  function viereck(B, U0, ax, ay, bx, by, cx, cy, dx, dy, r, g0, b, a, ex, sch) {
    if (B.n >= B.max) return;
    const d = B.d;
    let i = B.n * 4 * ECK;
    B.n += 1;
    d[i] = ax; d[i + 1] = ay; d[i + 2] = U0.u0; d[i + 3] = U0.v0; d[i + 4] = r; d[i + 5] = g0; d[i + 6] = b; d[i + 7] = a; d[i + 8] = ex; d[i + 9] = sch; i += ECK;
    d[i] = bx; d[i + 1] = by; d[i + 2] = U0.u1; d[i + 3] = U0.v0; d[i + 4] = r; d[i + 5] = g0; d[i + 6] = b; d[i + 7] = a; d[i + 8] = ex; d[i + 9] = sch; i += ECK;
    d[i] = cx; d[i + 1] = cy; d[i + 2] = U0.u1; d[i + 3] = U0.v1; d[i + 4] = r; d[i + 5] = g0; d[i + 6] = b; d[i + 7] = a; d[i + 8] = ex; d[i + 9] = sch; i += ECK;
    d[i] = dx; d[i + 1] = dy; d[i + 2] = U0.u0; d[i + 3] = U0.v1; d[i + 4] = r; d[i + 5] = g0; d[i + 6] = b; d[i + 7] = a; d[i + 8] = ex; d[i + 9] = sch;
  }
  // Licht auf das letzte Viereck: Ecken zum Mond hin heller (Kronen, Felsen).
  function rundLicht(B, k) {
    const d = B.d, i0 = (B.n - 1) * 4 * ECK;
    if (B.n < 1) return;
    let mx = 0, my = 0;
    for (let e = 0; e < 4; e += 1) { mx += d[i0 + e * ECK] / 4; my += d[i0 + e * ECK + 1] / 4; }
    for (let e = 0; e < 4; e += 1) {
      const i = i0 + e * ECK, x = d[i] - mx, y = d[i + 1] - my, l = Math.sqrt(x * x + y * y) || 1;
      const f = 1 + k * ((x * stimmung.mx + y * stimmung.my) / l);
      d[i + 4] *= f; d[i + 5] *= f; d[i + 6] *= f;
    }
  }

  // --- Die Spurkarte --------------------------------------------------------------
  // Je Kachel des Landes, was darin gestempelt ist (x, y, Winkel, halbe Länge,
  // halbe Breite, Art, Stärke): So liegt die Spur noch da, wenn der Fuchs nach
  // einer Minute zurückkommt.
  const spurBuch = new Map();
  const BUCH_MAX = 700;
  const karte = { slot: new Array(KART * KART).fill(null), neu: [], da: new Float32Array(400 * 6 * 7), n: 0 };
  const buchNr = (cx, cy) => (cx + 4096) * 8192 + cy + 4096;
  function stempel(x, y, w, l, b, art, kraft) {
    if (!gfx.ok) { spur2d(x, y, w, l, b, art); return; }
    const R = Math.max(l, b), C = K.KACHEL;
    for (let cx = Math.floor((x - R) / C); cx <= Math.floor((x + R) / C); cx += 1) for (let cy = Math.floor((y - R) / C); cy <= Math.floor((y + R) / C); cy += 1) {
      const nr = buchNr(cx, cy);
      let B = spurBuch.get(nr);
      if (!B) { B = []; spurBuch.set(nr, B); }
      if (B.length >= BUCH_MAX * 7) B.splice(0, 7 * 60);
      B.push(x, y, w, l, b, art, kraft);
    }
    // Zu viele auf einmal (lange nicht gezeichnet): Die Kacheln kommen ganz neu.
    if (karte.neu.length < 7 * 300) karte.neu.push(x, y, w, l, b, art, kraft);
    else { karte.neu.length = 0; karte.slot.fill(null); }
  }
  function spurLoch(x, y, r) { stempel(x, y, 0, r * 1.12, r * 1.12, 3, 1); }
  function stempelEcken(x, y, w, l, b, art, kraft, ox, oy) {
    const d = karte.da, c = Math.cos(w), s = Math.sin(w), saat = ((x * 7.13 + y * 3.71) % 1 + 1) % 1;
    const eck = [-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1];
    for (let e = 0; e < 12; e += 2) {
      const u = eck[e], v = eck[e + 1], i = karte.n * 7;
      d[i] = (x + c * u * l - s * v * b - ox) / KART_M;
      d[i + 1] = (y + s * u * l + c * v * b - oy) / KART_M;
      d[i + 2] = u; d[i + 3] = v; d[i + 4] = art; d[i + 5] = kraft; d[i + 6] = saat;
      karte.n += 1;
    }
  }
  function stempelZug() {
    if (!karte.n) return;
    gl.bindVertexArray(gfx.stempel.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gfx.stempel.puffer);
    gl.bufferData(gl.ARRAY_BUFFER, karte.da.subarray(0, karte.n * 7), gl.STREAM_DRAW);
    gl.drawArrays(gl.TRIANGLES, 0, karte.n);
    karte.n = 0;
  }
  const feldBytes = new Uint8Array(FELD_PX * FELD_PX * 4);
  function feldMalen(cx, cy, sx, sy) {
    const W = state.S.W, C = K.KACHEL, st = C / FELD_PX;
    const T = kern.kachel(W, cx, cy);
    const wehe = (x, y) => kern.rauschen(W.saat, x / 5.2, y / 3.4, 60) + 0.45 * kern.rauschen(W.saat, x / 1.7, y / 1.3, 61);
    for (let j = 0; j < FELD_PX; j += 1) for (let i = 0; i < FELD_PX; i += 1) {
      const x = cx * C + (i + 0.5) * st, y = cy * C + (j + 0.5) * st, o = (j * FELD_PX + i) * 4;
      const e = T.eis ? kern.eis(W, x, y) : -9;
      const h = wehe(x, y);
      feldBytes[o] = clamp((e + 3) / 8, 0, 1) * 255;
      feldBytes[o + 1] = clamp(0.5 + (wehe(x + 0.3, y) - h) * 1.5, 0, 1) * 255;
      feldBytes[o + 2] = clamp(0.5 + (wehe(x, y + 0.3) - h) * 1.5, 0, 1) * 255;
      let du = 0;
      for (const d of T.d) { const q = 1 - Math.hypot(x - d.x, y - d.y) / (d.r * 1.08); if (q > du) du = q; }
      feldBytes[o + 3] = du * 255;
    }
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, gfx.feld);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, sx * FELD_PX, sy * FELD_PX, FELD_PX, FELD_PX, gl.RGBA, gl.UNSIGNED_BYTE, feldBytes);
  }
  // Fehlt eine Kachel des Ausschnitts in der Karte, wird sie jetzt gemalt.
  function karteFuellen(alle) {
    const C = K.KACHEL, hw = view.wM / 2 / cam.zoom, hh = view.hM / 2 / cam.zoom;
    const x0 = Math.floor((cam.wx - hw) / C), x1 = Math.floor((cam.wx + hw) / C), y0 = Math.floor((cam.wy - hh) / C), y1 = Math.floor((cam.wy + hh) / C);
    let gemalt = 0;
    const p = gfx.prog.stempel;
    const binden = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, gfx.spurFb); gl.viewport(0, 0, KART * SPUR_PX, KART * SPUR_PX); gl.useProgram(p.p); };
    const male = (cx, cy) => {
      const sx = ((cx % KART) + KART) % KART, sy = ((cy % KART) + KART) % KART, nr = buchNr(cx, cy);
      if (karte.slot[sy * KART + sx] === nr) return false;
      karte.slot[sy * KART + sx] = nr;
      altSpuren(cx, cy);
      feldMalen(cx, cy, sx, sy);
      binden();
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(sx * SPUR_PX, sy * SPUR_PX, SPUR_PX, SPUR_PX);
      gl.clearColor(0.5, 0, 0, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const B = spurBuch.get(nr);
      if (B) {
        const ox = (cx - sx) * C, oy = (cy - sy) * C;
        for (let i = 0; i < B.length; i += 7) { stempelEcken(B[i], B[i + 1], B[i + 2], B[i + 3], B[i + 4], B[i + 5], B[i + 6], ox, oy); if (karte.n >= 399 * 6) stempelZug(); }
        stempelZug();
      }
      gl.disable(gl.SCISSOR_TEST);
      return true;
    };
    for (let cy = y0; cy <= y1; cy += 1) for (let cx = x0; cx <= x1; cx += 1) if (male(cx, cy)) gemalt += 1;
    // Eine Kachel im Voraus je Bild: So kommt nie eine ganze Reihe auf einmal.
    if (!gemalt || alle) {
      const vx = Math.sign(state.S.f.vx), vy = Math.sign(state.S.f.vy);
      const w = x1 - x0 + 1 < KART, h = y1 - y0 + 1 < KART;
      let da = false;
      if (h && vy) for (let cx = x0; cx <= x1 && !da; cx += 1) da = male(cx, vy > 0 ? y1 + 1 : y0 - 1);
      if (w && vx && !da) for (let cy = y0; cy <= y1 && !da; cy += 1) da = male(vx > 0 ? x1 + 1 : x0 - 1, cy);
    }
    // Die neuen Tritte seit dem letzten Bild.
    if (karte.neu.length) {
      binden();
      const N = karte.neu;
      for (let i = 0; i < N.length; i += 7) {
        const mx = Math.floor(N[i] / KART_M) * KART_M, my = Math.floor(N[i + 1] / KART_M) * KART_M, R = Math.max(N[i + 3], N[i + 4]);
        // Am Rand der Karte auch auf der andern Seite.
        const ax = N[i] - mx < R ? 1 : N[i] - mx > KART_M - R ? -1 : 0, ay = N[i + 1] - my < R ? 1 : N[i + 1] - my > KART_M - R ? -1 : 0;
        for (let u = 0; u <= Math.abs(ax); u += 1) for (let v = 0; v <= Math.abs(ay); v += 1) {
          stempelEcken(N[i], N[i + 1], N[i + 2], N[i + 3], N[i + 4], N[i + 5], N[i + 6], mx - u * ax * KART_M, my - v * ay * KART_M);
          if (karte.n >= 396 * 6) stempelZug();
        }
      }
      stempelZug();
      N.length = 0;
    }
    return gemalt;
  }
  function karteLeeren() {
    karte.slot.fill(null);
    karte.neu.length = 0;
    spurBuch.clear();
  }

  // --- Aufbau ------------------------------------------------------------------------
  function rauschBild() {
    const N = 256, px = new Uint8Array(N * N * 4), z = bildWuerfel(4711);
    const ebene = (kanal, stufen) => {
      const f = new Float32Array(N * N);
      for (const [n, stark] of stufen) {
        const w = Float32Array.from({ length: n * n }, () => z());
        for (let y = 0; y < N; y += 1) for (let x = 0; x < N; x += 1) {
          const u = (x / N) * n, v = (y / N) * n, i = Math.floor(u), j = Math.floor(v), a = glatt(u - i), b = glatt(v - j);
          const i1 = (i + 1) % n, j1 = (j + 1) % n;
          f[y * N + x] += stark * lerp(lerp(w[j * n + i], w[j * n + i1], a), lerp(w[j1 * n + i], w[j1 * n + i1], a), b);
        }
      }
      for (let i = 0; i < N * N; i += 1) px[i * 4 + kanal] = clamp(f[i], 0, 1) * 255;
    };
    ebene(0, [[8, 0.5], [16, 0.28], [32, 0.14], [64, 0.08]]);
    ebene(1, [[10, 0.5], [20, 0.28], [40, 0.14], [80, 0.08]]);
    ebene(2, [[9, 0.5], [22, 0.28], [48, 0.14], [96, 0.08]]);
    for (let i = 0; i < N * N; i += 1) px[i * 4 + 3] = z() * 255;
    return { N, px };
  }
  function textur(w, h, format, daten, o = {}) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    const [innen, aussen] = format;
    gl.texImage2D(gl.TEXTURE_2D, 0, innen, w, h, 0, aussen, gl.UNSIGNED_BYTE, daten);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, o.rund ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, o.rund ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    if (o.mip) gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  }
  function rahmen(t) {
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    return f;
  }
  function grafikBauen() {
    gfx.prog = {
      schnee: programm(SCHNEE_VS, SCHNEE_FS), figur: programm(FIGUR_VS, FIGUR_FS),
      schatten: programm(FIGUR_VS, SCHATTEN_FS), stempel: programm(STEMPEL_VS, STEMPEL_FS),
    };
    gl.activeTexture(gl.TEXTURE3);
    const r = rauschBild();
    gfx.rausch = textur(r.N, r.N, [gl.RGBA, gl.RGBA], r.px, { rund: true, mip: true });
    gl.activeTexture(gl.TEXTURE4);
    gfx.bogen = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, gfx.bogen);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bogenMalen());
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.activeTexture(gl.TEXTURE0);
    gfx.spur = textur(KART * SPUR_PX, KART * SPUR_PX, [gl.RGBA8, gl.RGBA], null, { rund: true });
    gfx.spurFb = rahmen(gfx.spur);
    gl.activeTexture(gl.TEXTURE1);
    gfx.feld = textur(KART * FELD_PX, KART * FELD_PX, [gl.RGBA, gl.RGBA], null, { rund: true });
    gfx.sch = null; gfx.schFb = null; gfx.schW = 0; gfx.schH = 0;
    // Die Figuren: ein Feld für alle Ecken, die Reihenfolge der Dreiecke fest.
    const max = figuren.max, ix = new Uint16Array(max * 6);
    for (let i = 0; i < max; i += 1) ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const puffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, puffer);
    [[0, 2, 0], [1, 2, 2], [2, 4, 4], [3, 2, 8]].forEach(([o, n, ab]) => { gl.enableVertexAttribArray(o); gl.vertexAttribPointer(o, n, gl.FLOAT, false, ECK * 4, ab * 4); });
    const ib = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW);
    gfx.figuren = { vao, puffer };
    const v2 = gl.createVertexArray();
    gl.bindVertexArray(v2);
    const p2 = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, p2);
    [[0, 2, 0], [1, 2, 2], [2, 3, 4]].forEach(([o, n, ab]) => { gl.enableVertexAttribArray(o); gl.vertexAttribPointer(o, n, gl.FLOAT, false, 28, ab * 4); });
    gfx.stempel = { vao: v2, puffer: p2 };
    gfx.leer = gl.createVertexArray();
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);
    karte.slot.fill(null);
    gfx.ok = true;
  }
  function schattenKarte() {
    const w = Math.max(2, Math.round(view.pw / 2)), h = Math.max(2, Math.round(view.ph / 2));
    if (gfx.sch && gfx.schW === w && gfx.schH === h) return;
    gl.activeTexture(gl.TEXTURE2);
    if (gfx.sch) { gl.deleteTexture(gfx.sch); gl.deleteFramebuffer(gfx.schFb); }
    gfx.sch = textur(w, h, [gl.R8, gl.RED], null);
    gfx.schFb = rahmen(gfx.sch);
    gfx.schW = w; gfx.schH = h;
  }
  function grafikStarten() {
    canvas = document.createElement("canvas");
    canvas.className = "fux-canvas";
    canvas.setAttribute("aria-hidden", "true");
    hud = document.createElement("canvas");
    hud.className = "fux-hud";
    hud.setAttribute("aria-hidden", "true");
    g = hud.getContext("2d");
    if (!/[?&]ohnegl\b/.test(window.location.search)) {
      try {
        gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
        if (gl) grafikBauen();
      } catch (fehler) { console.warn(fehler); gfx.ok = false; }
    }
    canvas.addEventListener("webglcontextlost", (event) => { event.preventDefault(); gfx.ok = false; gfx.verloren = true; });
    canvas.addEventListener("webglcontextrestored", () => { try { grafikBauen(); gfx.verloren = false; } catch (fehler) { console.warn(fehler); } });
    if (!gfx.ok) einfachStarten();
  }

  function stimmungSetzen(p) {
    const s = stimmung, o = p.orte;
    gl.uniform4f(o.uNebel, s.nebel[0], s.nebel[1], s.nebel[2], s.dicht);
    const fx = (state.fuchs.x - cam.x) * view.m * cam.zoom + view.pw / 2, fy = (state.fuchs.y - cam.y) * view.m * cam.zoom + view.ph / 2;
    gl.uniform4f(o.uMitte, fx, fy, view.m * s.nah, view.m * s.weit);
    gl.uniform2f(o.uGross, view.pw, view.ph);
    gl.uniform1f(o.uRand, s.rand);
  }
  function stossZeichnen(B, p) {
    if (!B.n) return;
    gl.useProgram(p.p);
    gl.bindVertexArray(gfx.figuren.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gfx.figuren.puffer);
    gl.bufferData(gl.ARRAY_BUFFER, B.d.subarray(0, B.n * 4 * ECK), gl.STREAM_DRAW);
    gl.drawElements(gl.TRIANGLES, B.n * 6, gl.UNSIGNED_SHORT, 0);
  }
  function glZeichnen() {
    if (gl.isContextLost()) return;
    schattenKarte();
    gl.disable(gl.BLEND);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, gfx.rausch);
    gl.useProgram(gfx.prog.stempel.p);
    gl.uniform1i(gfx.prog.stempel.orte.uRausch, 3);
    // Nichts lesen, worein gerade gemalt wird.
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, null);
    karteFuellen(false);

    // Schatten: Das Dunklere gewinnt.
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, gfx.schFb);
    gl.viewport(0, 0, gfx.schW, gfx.schH);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.blendEquation(gl.MAX);
    let p = gfx.prog.schatten;
    gl.useProgram(p.p);
    gl.uniform2f(p.orte.uGross, view.pw, view.ph);
    gl.uniform1i(p.orte.uBogen, 4);
    stossZeichnen(schatten, p);
    gl.blendEquation(gl.FUNC_ADD);

    // Der Schnee.
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, view.pw, view.ph);
    gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, gfx.spur);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, gfx.sch);
    p = gfx.prog.schnee;
    const o = p.orte, s = stimmung;
    gl.useProgram(p.p);
    gl.uniform1i(o.uSpur, 0); gl.uniform1i(o.uFeld, 1); gl.uniform1i(o.uSch, 2); gl.uniform1i(o.uRausch, 3);
    // Nur der Rest zur Karte: So bleibt die Rechnung auch weit draussen genau.
    gl.uniform4f(o.uCam, cam.x, cam.y, view.wM / 2 / cam.zoom, view.hM / 2 / cam.zoom);
    gl.uniform3fv(o.uHell, s.hell); gl.uniform3fv(o.uDunkel, s.dunkel); gl.uniform3fv(o.uEis, s.eis); gl.uniform3fv(o.uGlanz, s.glanz);
    // Steigt der Schnee zum Mond hin an, liegt er im Schatten.
    gl.uniform2f(o.uMond, -s.mx * 1.35, -s.my * 1.35);
    gl.uniform2f(o.uTex, 1 / gfx.schW, 1 / gfx.schH);
    gl.uniform4f(o.uGlut, state.fuchs.x, state.fuchs.y, s.glut, 0.32);
    gl.uniform1f(o.uZeit, state.zeit % 1000);
    gl.uniform1f(o.uFunkel, s.funkel);
    stimmungSetzen(p);
    gl.bindVertexArray(gfx.leer);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Alles, was darauf steht.
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    p = gfx.prog.figur;
    gl.useProgram(p.p);
    gl.uniform1i(p.orte.uBogen, 4);
    gl.uniform1i(p.orte.uSch, 2);
    stimmungSetzen(p);
    stossZeichnen(figuren, p);
    gl.bindVertexArray(null);
  }

  // ---------------------------------------------------------------------------
  // Die Stimmung: Mondnacht, Schneefall, Nebel, Morgenrot
  // ---------------------------------------------------------------------------
  // Alle Farben des Bildes hängen an der Uhr des Laufs. mond: aus welcher
  // Richtung das Licht kommt (rad), lang: wie lang die Schatten fallen (mal
  // die Höhe). Der Mond wandert, und mit ihm jeder Schatten.
  const STUFEN = [
    { t: 0, hell: [0.70, 0.84, 1.0], dunkel: [0.10, 0.17, 0.55], eis: [0.05, 0.17, 0.42], glanz: [0.85, 0.95, 1.0], nebel: [0.30, 0.42, 0.85], dicht: 0.14, nah: 9, weit: 24, funkel: 1, flocken: 0.1, wind: 0.1, mond: -2.45, lang: 2.1, fig: [0.88, 0.95, 1.10], glut: 0.17, rand: 0.75 },
    { t: 26, hell: [0.72, 0.83, 1.0], dunkel: [0.13, 0.19, 0.56], eis: [0.06, 0.18, 0.42], glanz: [0.85, 0.93, 1.0], nebel: [0.42, 0.50, 0.88], dicht: 0.2, nah: 9, weit: 24, funkel: 0.9, flocken: 0.3, wind: 0.2, mond: -2.15, lang: 1.8, fig: [0.89, 0.94, 1.09], glut: 0.16, rand: 0.75 },
    { t: 38, hell: [0.80, 0.80, 0.98], dunkel: [0.27, 0.24, 0.60], eis: [0.13, 0.17, 0.42], glanz: [0.7, 0.72, 0.9], nebel: [0.62, 0.60, 0.90], dicht: 0.42, nah: 8, weit: 21, funkel: 0.3, flocken: 1, wind: 0.8, mond: -1.95, lang: 1.4, fig: [0.88, 0.86, 1.0], glut: 0.13, rand: 0.6 },
    { t: 62, hell: [0.80, 0.82, 0.97], dunkel: [0.27, 0.27, 0.60], eis: [0.13, 0.19, 0.42], glanz: [0.7, 0.75, 0.9], nebel: [0.66, 0.70, 0.92], dicht: 0.5, nah: 7.5, weit: 20, funkel: 0.3, flocken: 0.9, wind: 0.9, mond: -1.6, lang: 1.3, fig: [0.88, 0.88, 1.0], glut: 0.13, rand: 0.55 },
    { t: 76, hell: [0.74, 0.93, 0.90], dunkel: [0.10, 0.36, 0.46], eis: [0.05, 0.30, 0.36], glanz: [0.8, 1.0, 0.95], nebel: [0.62, 0.86, 0.84], dicht: 0.8, nah: 5.5, weit: 16, funkel: 0.3, flocken: 0.3, wind: 0.1, mond: -1.35, lang: 1.2, fig: [0.86, 0.98, 0.95], glut: 0.12, rand: 0.5 },
    { t: 98, hell: [0.78, 0.93, 0.89], dunkel: [0.14, 0.36, 0.47], eis: [0.07, 0.30, 0.38], glanz: [0.9, 1.0, 0.92], nebel: [0.72, 0.88, 0.84], dicht: 0.78, nah: 5.5, weit: 16.5, funkel: 0.3, flocken: 0.2, wind: 0.1, mond: -1.1, lang: 1.6, fig: [0.9, 0.98, 0.93], glut: 0.12, rand: 0.5 },
    { t: 107, hell: [0.98, 0.87, 0.80], dunkel: [0.32, 0.26, 0.58], eis: [0.22, 0.24, 0.46], glanz: [1.0, 0.92, 0.75], nebel: [0.98, 0.74, 0.68], dicht: 0.6, nah: 6.5, weit: 20, funkel: 0.5, flocken: 0.18, wind: 0.12, mond: -0.9, lang: 2.2, fig: [0.99, 0.94, 0.92], glut: 0.11, rand: 0.55 },
    { t: 116, hell: [1.0, 0.82, 0.74], dunkel: [0.40, 0.20, 0.56], eis: [0.34, 0.20, 0.44], glanz: [1.0, 0.86, 0.62], nebel: [1.0, 0.66, 0.58], dicht: 0.4, nah: 8, weit: 24, funkel: 0.8, flocken: 0.15, wind: 0.15, mond: -0.65, lang: 2.7, fig: [1.05, 0.9, 0.88], glut: 0.1, rand: 0.6 },
    { t: 160, hell: [1.0, 0.89, 0.76], dunkel: [0.45, 0.28, 0.60], eis: [0.36, 0.28, 0.46], glanz: [1.0, 0.93, 0.7], nebel: [1.0, 0.76, 0.58], dicht: 0.36, nah: 8, weit: 24, funkel: 1, flocken: 0.1, wind: 0.15, mond: -0.35, lang: 2.3, fig: [1.08, 0.96, 0.88], glut: 0.08, rand: 0.55 },
  ];
  const stimmung = { hell: [0, 0, 0], dunkel: [0, 0, 0], eis: [0, 0, 0], glanz: [0, 0, 0], nebel: [0, 0, 0], fig: [1, 1, 1], dicht: 0, nah: 9, weit: 24, funkel: 1, flocken: 0.1, wind: 0, mond: -2.4, lang: 2, glut: 0.1, rand: 0.7, mx: -0.7, my: -0.7 };
  const FARBEN = ["hell", "dunkel", "eis", "glanz", "nebel", "fig"];
  const WERTE = ["dicht", "nah", "weit", "funkel", "flocken", "wind", "mond", "lang", "glut", "rand"];
  function stimmungTakt() {
    const t = state.S ? (state.endet ? state.dauer : state.S.ms) / 1000 : 0;
    let i = 0;
    while (i < STUFEN.length - 2 && t >= STUFEN[i + 1].t) i += 1;
    const A = STUFEN[i], B = STUFEN[i + 1], k = glatt((t - A.t) / (B.t - A.t));
    for (const f of FARBEN) for (let c = 0; c < 3; c += 1) stimmung[f][c] = lerp(A[f][c], B[f][c], k);
    for (const f of WERTE) stimmung[f] = lerp(A[f], B[f], k);
    stimmung.mx = Math.cos(stimmung.mond);
    stimmung.my = Math.sin(stimmung.mond);
  }

  // ---------------------------------------------------------------------------
  // Die Kamera
  // ---------------------------------------------------------------------------
  function kameraTakt(dt) {
    const F = state.fuchs, S = state.S;
    let zx = F.x, zy = F.y, zoom = 1;
    if (state.phase === "bereit") {
      zy += (view.hM < 24 ? 3.4 : 1.6) + Math.sin(state.zeit * 0.5) * 0.12;
      zx += Math.sin(state.zeit * 0.31) * 0.25;
    } else if (!state.endet) {
      const v = Math.hypot(S.f.vx, S.f.vy) || 1, weit = 2.3 * Math.min(1, v / 7);
      zx += (S.f.vx / v) * weit; zy += (S.f.vy / v) * weit;
      let n = 0;
      for (const D of S.hunde) if (D.z < kern.TAUMEL && D.dist < 16) n += 1;
      zoom = 1 - 0.022 * Math.min(6, Math.max(0, n - 1));
    } else zoom = 1.1;
    const k = 1 - Math.exp(-dt * (state.endet ? 2.4 : 4.2));
    if (!state.camDa) { cam.x = zx; cam.y = zy; cam.zoom = zoom; state.camDa = true; }
    cam.x += (zx - cam.x) * k; cam.y += (zy - cam.y) * k;
    cam.zoom += (zoom - cam.zoom) * (1 - Math.exp(-dt * 1.4));
    cam.wx = cam.x; cam.wy = cam.y;
  }

  // ---------------------------------------------------------------------------
  // Die Tiere: ein gebogener Streifen aus dem Bogen, vier Beine, ein Schwanz
  // ---------------------------------------------------------------------------
  // mp: Meter je Bildpunkt des Bogens; anker: welcher Bildpunkt auf dem Ort des
  // Kerns liegt; wurzel: wo der Schwanz ansetzt (0: keiner, der schwingt);
  // vorn, hinten: wo die Beine sitzen; seit, griff: wie weit aussen, wie weit
  // sie ausgreifen (m); pf: die Pfote (m).
  const FIG = [
    { bild: "hund0", mp: 0.0075, dick: 1.2, anker: 190, wurzel: 74, vorn: 192, hinten: 92, seit: 0.21, griff: 0.42, pf: 0.1, bein: [0.97, 0.94, 0.88], hoch: 0.62 },
    { bild: "hund1", mp: 0.0080, dick: 1.2, anker: 211, wurzel: 96, vorn: 208, hinten: 112, seit: 0.17, griff: 0.58, pf: 0.09, bein: [0.36, 0.33, 0.48], hoch: 0.72 },
    { bild: "hund2", mp: 0.0077, dick: 1.12, anker: 189, wurzel: 0, vorn: 188, hinten: 80, seit: 0.24, griff: 0.4, pf: 0.12, bein: [0.78, 0.45, 0.22], hoch: 0.66 },
    { bild: "hund3", mp: 0.0082, dick: 1.12, anker: 262, wurzel: 110, vorn: 256, hinten: 132, seit: 0.29, griff: 0.52, pf: 0.15, bein: [0.36, 0.39, 0.55], hoch: 0.9 },
    { bild: "hund4", mp: 0.0074, dick: 1.2, anker: 156, wurzel: 48, vorn: 158, hinten: 60, seit: 0.14, griff: 0.2, pf: 0.075, bein: [0.5, 0.32, 0.22], hoch: 0.34 },
    { bild: "fuchs", mp: 0.0074, dick: 1.42, anker: 208, wurzel: 118, vorn: 216, hinten: 134, seit: 0.17, griff: 0.42, pf: 0.1, bein: [0.2, 0.12, 0.16], hoch: 0.5 },
  ];
  const FUCHS = 5;
  const BEIN = [[0, -1, 0], [0, 1, 0.13], [1, -1, 0.47], [1, 1, 0.6]];   // vorn?, Seite, Versatz im Galopp
  const GLIED = 5;
  function tierNeu(art, x, y, h) {
    const T = { art, x, y, h, v: 0, ph: Math.random(), bieg: 0, atem: Math.random(), hoch: 0, z: 0, t: 0, sx: new Float32Array(GLIED), sy: new Float32Array(GLIED), ox: new Float32Array(GLIED), oy: new Float32Array(GLIED), lx: x, ly: y, wo: "", id: 0, da: true };
    const F = FIG[art], L = (F.wurzel * F.mp) / (GLIED - 1);
    for (let i = 0; i < GLIED; i += 1) {
      const d = (F.anker - F.wurzel) * F.mp + L * i;
      T.sx[i] = x - Math.cos(h) * d; T.sy[i] = y - Math.sin(h) * d; T.ox[i] = h; T.oy[i] = 0;
    }
    return T;
  }
  // Der Schwanz: eine Kette von Winkeln, jeder federt dem vorderen nach – in
  // der Kurve schwingt er aus, nach dem Haken noch einmal zurück.
  function schwanzTakt(T, dt, wedel) {
    const F = FIG[T.art];
    if (!F.wurzel) return;
    const L = (F.wurzel * F.mp) / (GLIED - 1), d0 = (F.anker - F.wurzel) * F.mp, w0 = T.h - T.bieg * 0.6;
    T.sx[0] = T.x - Math.cos(T.h - T.bieg * 0.3) * d0; T.sy[0] = T.y - Math.sin(T.h - T.bieg * 0.3) * d0;
    let soll = w0 + wedel * Math.sin(state.zeit * (T.art === FUCHS ? 3.4 : 11) + T.id);
    const teilung = Math.max(1, Math.ceil(dt / 0.012)), q = dt / teilung;
    for (let i = 1; i < GLIED; i += 1) {
      const k = 210 - i * 30, c = 0.62 * Math.sqrt(k);
      let w = T.ox[i], v = T.oy[i];
      for (let n = 0; n < teilung; n += 1) { v += (drehWeg(soll - w) * k - v * c) * q; w += v * q; }
      const ab = clamp(drehWeg(w - soll), -0.62, 0.62);
      w = soll + ab;
      T.ox[i] = drehWeg(w); T.oy[i] = v;
      T.sx[i] = T.sx[i - 1] - Math.cos(w) * L; T.sy[i] = T.sy[i - 1] - Math.sin(w) * L;
      soll = w;
    }
  }
  // Ein Schritt weiter: Galopp, Pfoten in den Schnee, Schwanz, Atem.
  function tierSchritt(T, x, y, h, w, dt, o = {}) {
    const F = FIG[T.art];
    const dx = x - T.x, dy = y - T.y, weg = Math.sqrt(dx * dx + dy * dy);
    T.x = x; T.y = y; T.h = h;
    if (dt <= 0) return;
    const v = weg / dt;
    T.v += (v - T.v) * Math.min(1, dt * 14);
    T.bieg += (clamp(w / Math.max(4, T.v), -0.6, 0.6) - T.bieg) * Math.min(1, dt * 16);
    if (!o.liegt && T.hoch <= 0.02) {
      const ph0 = T.ph, zug = (2 * F.griff) / 0.35;
      T.ph += Math.min(weg, 1.2) / zug;
      const c = Math.cos(h), s = Math.sin(h);
      for (const [vorn, seite, ab] of BEIN) {
        if (Math.floor(ph0 + ab) === Math.floor(T.ph + ab)) continue;
        const d = ((vorn ? F.vorn : F.hinten) - F.anker) * F.mp + F.griff * 0.9, q = seite * F.seit * 1.15;
        const fx = x + c * d - s * q, fy = y + s * d + c * q;
        stempel(fx, fy, h, F.pf * 1.5, F.pf * 1.15, 0, o.eis ? 0.25 : 1);
        if (!o.eis && T.v > 5 && Math.random() < 0.5) teil("klumpen", fx, fy, 0.05, -c * T.v * 0.2 + (Math.random() - 0.5), -s * T.v * 0.2 + (Math.random() - 0.5), 1.6 + Math.random(), 0.35, 0.05);
      }
    }
    schwanzTakt(T, dt, o.wedel ?? (T.v < 1 ? 0.2 : 0.05));
    T.atem -= dt * (0.6 + T.v * 0.18);
    if (T.atem < 0 && !o.still) {
      T.atem = 0.75 + Math.random() * 0.4;
      const n = (FIG[T.art].bild === "hund3" ? 0.92 : 0.64);
      teil("atem", x + Math.cos(h) * n, y + Math.sin(h) * n, 0.4, Math.cos(h) * (1.2 + T.v * 0.7), Math.sin(h) * (1.2 + T.v * 0.7), 0.25, 0.8, T.art === 3 ? 0.42 : 0.27);
    }
  }
  function schlittern(x0, y0, x1, y1, breit, kraft) {
    const dx = x1 - x0, dy = y1 - y0, l = Math.sqrt(dx * dx + dy * dy);
    if (l > 0.02 && l < 2) stempel((x0 + x1) / 2, (y0 + y1) / 2, Math.atan2(dy, dx), l / 2 + 0.16, breit, 1, kraft);
  }
  function tiereTakt(dt) {
    const S = state.S, F = S.f;
    const a = laeuft() && state.phase !== "bereit" ? clamp(state.rest / K.TAKT_MS, 0, 1) : 1;
    // Der Fuchs.
    const T = state.fuchs;
    if (state.tode && state.tode.grund !== "wasser") {
      const q = state.tode;
      tierSchritt(T, q.x, q.y, q.h, 0, dt, { liegt: true, still: true });
    } else {
      const x = lerp(vor.x, F.x, a), y = lerp(vor.y, F.y, a), h = vor.h + drehWeg(F.h - vor.h) * a;
      const ox = T.x, oy = T.y;
      tierSchritt(T, x, y, h, F.w, dt, { eis: F.eis, wedel: state.phase === "bereit" ? 0.22 : undefined });
      if (laeuft() && dt > 0) {
        const v = Math.hypot(F.vx, F.vy), quer = Math.abs(Math.cos(h) * F.vy - Math.sin(h) * F.vx);
        const stark = F.hak > 0 ? 1 : clamp((quer - 0.9) / 2.2, 0, 1);
        if (stark > 0.05 && v > 0.6) {
          schlittern(ox, oy, x, y, F.eis ? 0.1 : 0.16 + 0.2 * stark, F.eis ? 0.35 : 0.5 + 0.5 * stark);
          const n = F.eis ? 0.15 : 1, vx = F.vx / (v || 1), vy = F.vy / (v || 1);
          state.kochen += dt * (F.hak > 0 ? 170 : 46 * stark) * n;
          const st = Math.floor(state.kochen);
          state.kochen -= st;
          if (st) stieben(x - Math.cos(h) * 0.25, y - Math.sin(h) * 0.25, vx, vy, st, 1.6 + v * 0.55 + (F.hak > 0 ? 2.2 : 0));
        }
      }
    }
    // Die Meute.
    for (const [id, Q] of state.tiere) Q.da = false;
    for (const D of S.hunde) {
      let Q = state.tiere.get(D.id);
      if (!Q) { Q = tierNeu(D.art, D.x, D.y, D.h); Q.id = D.id; state.tiere.set(D.id, Q); }
      Q.da = true; Q.z = D.z; Q.t = D.t; Q.hoch = D.hoch; Q.wo = D.wo; Q.dist = D.dist;
      const px = D.px ?? D.x, py = D.py ?? D.y, ph = D.ph ?? D.h, nah = Math.abs(D.x - px) + Math.abs(D.y - py) < 2;
      const x = nah ? lerp(px, D.x, a) : D.x, y = nah ? lerp(py, D.y, a) : D.y, h = ph + drehWeg(D.h - ph) * a;
      const ox = Q.x, oy = Q.y, liegt = D.z === kern.TAUMEL || D.z === kern.SITZT;
      tierSchritt(Q, x, y, h, D.w, dt, { liegt, wedel: D.z === kern.SITZT ? 0.25 : undefined, eis: false });
      if (dt > 0 && D.z === kern.TAUMEL && D.wo !== "wasser") {
        if (Q.v > 1) { stempel(x, y, h, 0.55, 0.5, 2, 0.8); if (Math.random() < 0.7) stieben(x, y, D.vx / (Q.v + 1), D.vy / (Q.v + 1), 2, 3); }
      } else if (dt > 0 && D.z < kern.TAUMEL && laeuft()) {
        const quer = Math.abs(Math.cos(h) * D.vy - Math.sin(h) * D.vx);
        if (quer > 1.7 && D.hoch <= 0) { schlittern(ox, oy, x, y, 0.2, 0.55); if (Math.random() < 0.4) stieben(x, y, D.vx / 9, D.vy / 9, 2, 3); }
      }
    }
    for (const [id, Q] of state.tiere) if (!Q.da) state.tiere.delete(id);
  }
  function todTakt(dt) {
    const q = state.tode;
    q.t += dt;
    const k = Math.min(1, dt * 3.2);
    q.vx -= q.vx * k; q.vy -= q.vy * k; q.dw -= q.dw * k;
    q.x += q.vx * dt; q.y += q.vy * dt; q.h += q.dw * dt;
    if (q.t < 0.5 && Math.hypot(q.vx, q.vy) > 0.6) stempel(q.x, q.y, q.h, 0.5, 0.45, 2, 0.9);
  }

  // ---------------------------------------------------------------------------
  // Zeichnen in Bildpunkten: Orte des Landes ins Bild, mit Höhe
  // ---------------------------------------------------------------------------
  // Der Blick kommt senkrecht aus BLICK_H Metern: Was hoch ist, wandert nach
  // aussen. So stehen Tannen und Dächer räumlich im Bild.
  const BLICK_H = 27;
  let M = 48, OX = 0, OY = 0, CX = 0, CY = 0;
  const lupe = (h) => 1 / (1 - h / BLICK_H);
  const bx = (x, h) => CX + (x - OX) * M * (h ? lupe(h) : 1);
  const by = (y, h) => CY + (y - OY) * M * (h ? lupe(h) : 1);
  let fr = 1, fg = 1, fb = 1;                    // die Farbe des Lichts auf Figuren
  // Ein gedrehtes Rechteck um (x, y), Masse in Bildpunkten.
  function fig(B, name, x, y, w, h, dreh, r, g0, b, a, ex, sch) {
    const c = Math.cos(dreh) * 0.5, s = Math.sin(dreh) * 0.5;
    const ux = c * w, uy = s * w, vx = -s * h, vy = c * h;
    viereck(B, U[name], x - ux - vx, y - uy - vy, x + ux - vx, y + uy - vy, x + ux + vx, y + uy + vy, x - ux + vx, y - uy + vy, r, g0, b, a, ex, sch);
  }
  // Ein Band von (x0, y0) nach (x1, y1).
  function band(B, name, x0, y0, x1, y1, breit, r, g0, b, a, ex, sch) {
    const dx = x1 - x0, dy = y1 - y0, l = Math.sqrt(dx * dx + dy * dy) || 1, nx = (-dy / l) * breit * 0.5, ny = (dx / l) * breit * 0.5;
    viereck(B, U[name], x0 - nx, y0 - ny, x1 - nx, y1 - ny, x1 + nx, y1 + ny, x0 + nx, y0 + ny, r, g0, b, a, ex, sch);
  }

  // Ein Tier: art, Ort, Kurs – o: { a Deckkraft, hell, kurz Länge, rolle Winkel,
  // halb nur vorn (im Wasser), farbe [r, g, b], ex }.
  const SPX = new Float32Array(24), SPY = new Float32Array(24), SNX = new Float32Array(24), SNY = new Float32Array(24), SU = new Float32Array(24);
  // Wer sich überschlägt, wird schmaler, aber nie zum Strich.
  const rollBreite = (w) => { const c = Math.cos(w); return c < 0 ? c * 0.5 - 0.5 : c * 0.5 + 0.5; };
  function tierZeichnen(T, o) {
    const F = FIG[T.art], B0 = U[F.bild], hoch = T.hoch || 0;
    const gr = (1 + 0.12 * hoch) * (o.gross || 1), mp = F.mp * gr;
    const lauf = clamp(T.v / 6, 0, 1), welle = Math.sin(T.ph * TAU);
    const dehn = (o.kurz || 1) * (1 + 0.07 * lauf * welle), breit = (1 - 0.05 * lauf * welle) * (o.rolle !== undefined ? rollBreite(o.rolle) : 1);
    const h = T.h, x0 = T.x, y0 = T.y, hz = hoch * 1.1;
    const bieg = T.bieg * 1.25;
    // Die Mittellinie: Schwanz aus seinen Gliedern, der Leib als Bogen.
    let n = 0;
    const put = (x, y, w, u) => { SPX[n] = bx(x, hz); SPY[n] = by(y, hz); SNX[n] = -Math.sin(w); SNY[n] = Math.cos(w); SU[n] = u; n += 1; };
    if (F.wurzel && !o.halb) {
      for (let i = GLIED - 1; i >= 1; i -= 1) {
        const k = i - 1, w = Math.atan2(T.sy[k] - T.sy[i], T.sx[k] - T.sx[i]);
        put(T.sx[i], T.sy[i], w, F.wurzel * (1 - i / (GLIED - 1)));
      }
    }
    const ab = o.halb ? F.anker - 14 : F.wurzel, N = 7;
    for (let i = 0; i <= N; i += 1) {
      const u = ab + ((B0.w - ab) * i) / N, d = (u - F.anker) * mp * dehn, w = h + bieg * d * 1.3, m = h + bieg * d * 0.65;
      put(x0 + Math.cos(m) * d, y0 + Math.sin(m) * d, w, u);
    }
    const hh = B0.h * 0.5 * mp * M * breit * F.dick;
    const a = o.a ?? 1, ex = o.ex || 0, f = o.farbe, hell = o.hell ?? 1;
    // Beine zuerst, unter dem Leib.
    if (!o.halb && o.rolle === undefined && !o.schatten) {
      const c = Math.cos(h), s = Math.sin(h), g1 = F.griff * (hoch > 0 ? 1 : 0.35 + 0.65 * lauf);
      for (const [vorn, seite, vs] of BEIN) {
        const p = T.ph + vs, q = p - Math.floor(p);
        const st = hoch > 0 ? (vorn ? 1 : -1) : q < 0.35 ? 1 - (q / 0.35) * 2 : -1 + 2 * glatt((q - 0.35) / 0.65);
        const d = ((vorn ? F.vorn : F.hinten) - F.anker) * mp * dehn, w = seite * F.seit * gr, w2 = seite * F.seit * 1.2 * gr;
        const e = d + st * g1 * (lauf > 0.03 ? 1 : 0.3) + (lauf > 0.03 ? 0 : vorn ? 0.16 : 0.1);
        const ax = x0 + c * d - s * w, ay = y0 + s * d + c * w, ex1 = x0 + c * e - s * w2, ey1 = y0 + s * e + c * w2;
        band(o.B || figuren, "bein", bx(ax, hz), by(ay, hz), bx(ex1, hz), by(ey1, hz), F.pf * 2.1 * M, (f ? f[0] : F.bein[0] * fr) * hell, (f ? f[1] : F.bein[1] * fg) * hell, (f ? f[2] : F.bein[2] * fb) * hell, a, ex, o.nebel ?? 1);
      }
    }
    const B = o.B || figuren, d = B.d, W = BOGEN;
    const r = (f ? f[0] : lerp(1, fr, T.art === FUCHS ? 0.25 : 0.8)) * hell, g1 = (f ? f[1] : lerp(1, fg, T.art === FUCHS ? 0.25 : 0.8)) * hell, b = (f ? f[2] : lerp(1, fb, T.art === FUCHS ? 0.25 : 0.8)) * hell;
    const qx = o.vx || 0, qy = o.vy || 0, nebel = o.nebel ?? 1;
    for (let i = 0; i < n - 1; i += 1) {
      if (B.n >= B.max) return n;
      const j = i + 1, z = B.n * 4 * ECK;
      B.n += 1;
      for (let e = 0; e < 4; e += 1) {
        const p = z + e * ECK, k = e === 1 || e === 2 ? j : i, s = e < 2 ? -1 : 1;
        // Die Seite zum Mond ist heller.
        const li = 1 + 0.16 * (SNX[k] * s * stimmung.mx + SNY[k] * s * stimmung.my);
        d[p] = SPX[k] + SNX[k] * hh * s + qx; d[p + 1] = SPY[k] + SNY[k] * hh * s + qy;
        d[p + 2] = (B0.x + SU[k]) / W; d[p + 3] = e < 2 ? B0.v0 : B0.v1;
        d[p + 4] = r * li; d[p + 5] = g1 * li; d[p + 6] = b * li; d[p + 7] = a; d[p + 8] = ex; d[p + 9] = nebel;
      }
    }
    return n;
  }
  const WEISS = [1, 1, 1];
  // Der Schatten eines Tieres: der Streifen am Boden und einmal am Ende des
  // Schattens, dazwischen die Fläche, die sein Rücken überstreicht.
  function tierSchatten(T, o = {}) {
    const F = FIG[T.art], hs = (T.hoch || 0) * 1.1, unten = o.rolle === undefined ? 0.42 : 0, lang = stimmung.lang * M;
    const L = (F.hoch + hs) * lang, h0 = (F.hoch * unten + hs) * lang;
    const vx = -stimmung.mx * L, vy = -stimmung.my * L, ux = -stimmung.mx * h0, uy = -stimmung.my * h0;
    const p = { ...o, B: schatten, schatten: true, farbe: WEISS, vx: ux, vy: uy };
    const n = tierZeichnen(T, p);
    for (let i = 0; i < n - 1; i += 1) viereck(schatten, U.weiss, SPX[i] + ux, SPY[i] + uy, SPX[i + 1] + ux, SPY[i + 1] + uy, SPX[i + 1] + vx, SPY[i + 1] + vy, SPX[i] + vx, SPY[i] + vy, 1, 1, 1, 1, 0, 0);
    // Die Beine: vier Striche vom Schnee bis zum Leib.
    if (unten && !hs) {
      const c = Math.cos(T.h), s = Math.sin(T.h);
      for (let i = 0; i < 4; i += 1) {
        const d = ((i < 2 ? F.vorn : F.hinten) - F.anker) * F.mp, w = (i % 2 ? 1 : -1) * F.seit, x = bx(T.x + c * d - s * w, 0), y = by(T.y + s * d + c * w, 0);
        band(schatten, "weiss", x, y, x + ux * 1.15, y + uy * 1.15, 0.12 * M, 1, 1, 1, 0.95, 0, 0);
      }
    }
    p.vx = vx; p.vy = vy;
    tierZeichnen(T, p);
  }

  // ---------------------------------------------------------------------------
  // Was steht: Bäume, Zäune, Hecken, Häuser, Hühner
  // ---------------------------------------------------------------------------
  const HAUFEN = [], haeuser = [], hecken = [];
  const nachFerne = (a, b) => b.fern - a.fern;
  function schattenBand(name, x, y, laenge, breite, a = 1) {
    const sx = -stimmung.mx * laenge * M, sy = -stimmung.my * laenge * M, px = bx(x, 0), py = by(y, 0);
    band(schatten, name, px, py, px + sx, py + sy, breite * M, 1, 1, 1, a, 0, 0);
  }
  // Ein Ding (Strecke a–b in Höhe h) wirft einen schmalen Schatten.
  function schattenStrich(x0, y0, x1, y1, h, breite) {
    const sx = -stimmung.mx * h * stimmung.lang * M, sy = -stimmung.my * h * stimmung.lang * M;
    band(schatten, "weiss", bx(x0, 0) + sx, by(y0, 0) + sy, bx(x1, 0) + sx, by(y1, 0) + sy, breite * M, 1, 1, 1, 0.9, 0, 0);
  }
  function wackelBei(id) {
    const t = state.wackel.get(id);
    if (t === undefined) return 0;
    const d = state.zeit - t;
    if (d > 1.4) { state.wackel.delete(id); return 0; }
    return Math.sin(d * 26) * Math.exp(-d * 4) * 0.22;
  }
  const KRANZ = [["kranz1", 1.55, 0.07, 0.8], ["kranz0", 1.26, 0.26, 0.88], ["kranz1", 0.97, 0.47, 0.95], ["kranz0", 0.68, 0.67, 1.02], ["wipfel", 0.36, 0.84, 1.08]];
  function baumZeichnen(B) {
    const wk = wackelBei(B.id), wx = wk * Math.cos(B.dreh), wy = wk * Math.sin(B.dreh);
    const wind = Math.sin(state.zeit * 1.3 + B.dreh * 3) * 0.02 * (0.5 + 2 * stimmung.wind);
    if (B.art === "fels") {
      fig(figuren, "fels", bx(B.x, 0.2), by(B.y, 0.2), B.r * 2.5 * M, B.r * 2.4 * M, B.dreh, 0.95 * fr, 0.95 * fg, fb, 1, 0, 0.6);
      rundLicht(figuren, 0.3);
      fig(figuren, "haube", bx(B.x - stimmung.mx * 0.05, 0.9), by(B.y - stimmung.my * 0.05, 0.9), B.r * 1.75 * M, B.r * 1.7 * M, B.dreh + 0.6, fr, fg, fb, 1, 0, 0.4);
      rundLicht(figuren, 0.25);
      return;
    }
    if (B.art === "obst") {
      fig(figuren, "stamm", bx(B.x, 0), by(B.y, 0), 0.92 * M, 0.92 * M, B.dreh, 0.8 * fr, 0.8 * fg, 0.8 * fb, 1, 0, 0.6);
      fig(figuren, "stamm", bx(B.x, 0.9), by(B.y, 0.9), 0.62 * M, 0.62 * M, B.dreh, fr, fg, fb, 1, 0, 0.3);
      const q = 3.3 * M * lupe(2.2);
      fig(figuren, "obst", bx(B.x + wx + wind * 2, 2.2), by(B.y + wy, 2.2), q, q, B.dreh, fr, fg, fb, 0.96, 0, 0.2);
      return;
    }
    const H = 4.7 * B.r;
    for (let i = 0; i < KRANZ.length; i += 1) {
      const [n, gr, k, hell] = KRANZ[i], h = H * k, s = gr * B.r * 2 * M * lupe(h);
      fig(figuren, n, bx(B.x + (wx + wind) * k * 1.4, h), by(B.y + wy * k * 1.4, h), s, s, B.dreh + i * 0.7, hell * fr, hell * fg, hell * fb, 1, 0, 0.45 - 0.4 * k);
      rundLicht(figuren, 0.24);
    }
  }
  function baumSchatten(B) {
    const L = stimmung.lang;
    if (B.art === "fels") { for (let i = 0; i < 6; i += 1) { const k = 1 - i * 0.07; fig(schatten, "scheibe", bx(B.x, 0) - stimmung.mx * B.r * L * 0.2 * i * M, by(B.y, 0) - stimmung.my * B.r * L * 0.2 * i * M, B.r * 2.3 * k * M, B.r * 2.3 * k * M, 0, 1, 1, 1, 0.95, 0, 0); } return; }
    if (B.art === "obst") { schattenBand("schObst", B.x, B.y, 3.4 * L * 0.8, 2.8); return; }
    schattenBand("schTanne", B.x - stimmung.mx * -0.2, B.y - stimmung.my * -0.2, 4.7 * B.r * L * 0.8, B.r * 2.9);
  }
  const LATTEN = [0.4, 0.85];
  function zaunZeichnen(s) {
    const br = S0().kaputt.has(s.id) ? state.brueche.get(s.id) || { x: (s.ax + s.bx) / 2, y: (s.ay + s.by) / 2, h: 0 } : null;
    const dx = s.bx - s.ax, dy = s.by - s.ay, l = Math.hypot(dx, dy), ux = dx / l, uy = dy / l, w = Math.atan2(dy, dx);
    const latte = (x0, y0, x1, y1, h) => {
      schattenStrich(x0, y0, x1, y1, h, 0.13);
      band(figuren, "latte", bx(x0, h), by(y0, h), bx(x1, h), by(y1, h), 0.2 * M, 0.92 * fr, 0.92 * fg, 0.92 * fb, 1, 0, 0.6);
    };
    if (br) {
      const k = clamp((br.x - s.ax) * ux + (br.y - s.ay) * uy, 0.7, l - 0.7), t = glatt((state.zeit - (br.t ?? -9)) / 0.18);
      const c = Math.cos(br.h) * t, q = Math.sin(br.h) * t;
      for (const h of LATTEN) {
        latte(s.ax, s.ay, s.ax + ux * (k - 0.75) + c * 0.45, s.ay + uy * (k - 0.75) + q * 0.45, h * (1 - 0.55 * t));
        latte(s.ax + ux * (k + 0.75) + c * 0.45, s.ay + uy * (k + 0.75) + q * 0.45, s.bx, s.by, h * (1 - 0.55 * t));
      }
    } else for (const h of LATTEN) latte(s.ax, s.ay, s.bx, s.by, h);
    for (let i = 0; i <= 2; i += 1) {
      if (br && i === 1) continue;
      const x = s.ax + (dx * i) / 2, y = s.ay + (dy * i) / 2;
      schattenStrich(x, y, x - stimmung.mx * 0.01, y - stimmung.my * 0.01, 0.5, 0.16);
      band(schatten, "weiss", bx(x, 0), by(y, 0), bx(x, 0) - stimmung.mx * 1.1 * stimmung.lang * M, by(y, 0) - stimmung.my * 1.1 * stimmung.lang * M, 0.17 * M, 1, 1, 1, 0.9, 0, 0);
      fig(figuren, "pfosten", bx(x, 0.3), by(y, 0.3), 0.3 * M, 0.3 * M, w, 0.7 * fr, 0.7 * fg, 0.7 * fb, 1, 0, 0.6);
      fig(figuren, "pfosten", bx(x, 1.1), by(y, 1.1), 0.34 * M, 0.34 * M, w, fr, fg, fb, 1, 0, 0.3);
    }
  }
  const S0 = () => state.S;
  function heckeZeichnen(s) {
    const br = S0().kaputt.has(s.id) ? state.brueche.get(s.id) || { x: (s.ax + s.bx) / 2, y: (s.ay + s.by) / 2 } : null;
    const dx = s.bx - s.ax, dy = s.by - s.ay, l = Math.hypot(dx, dy), n = Math.ceil(l / 0.72);
    for (let lage = 0; lage < 2; lage += 1) for (let i = 0; i <= n; i += 1) {
      const x = s.ax + (dx * i) / n, y = s.ay + (dy * i) / n;
      if (br && Math.hypot(x - br.x, y - br.y) < 1.05) continue;
      const nah = Math.max(0, 1 - Math.hypot(x - state.fuchs.x, y - state.fuchs.y) / 1.2), wk = nah * Math.sin(state.zeit * 40 + i) * 0.06;
      if (!lage) for (let q = 0; q < 3; q += 1) fig(schatten, "scheibe", bx(x, 0) - stimmung.mx * stimmung.lang * 0.45 * q * M, by(y, 0) - stimmung.my * stimmung.lang * 0.45 * q * M, 1.35 * M, 1.35 * M, 0, 1, 1, 1, 0.95, 0, 0);
      const h = lage ? 1.15 : 0.3, gr = lage ? 1.05 : 1.45, he = lage ? 1.04 : 0.7;
      fig(figuren, "busch", bx(x + wk, h), by(y + wk, h), gr * M * lupe(h), gr * M * lupe(h), i * 1.7 + lage, he * fr, he * fg, he * fb, 1, 0, 0.5);
      rundLicht(figuren, 0.22);
    }
  }
  // Ein Haus: vier Wände bis zur Traufe, zwei Dachseiten bis zum First.
  function hausZeichnen(q) {
    const w = q.w / 2, h = q.h / 2, H = q.hoch, L = stimmung.lang, quer = q.w >= q.h;
    const sx = -stimmung.mx * L * M, sy = -stimmung.my * L * M;
    const ecke = [[-w, -h], [w, -h], [w, h], [-w, h]];
    for (let i = 0; i < 4; i += 1) {
      const [ax, ay] = ecke[i], [cx, cy] = ecke[(i + 1) % 4], x0 = bx(q.x + ax, 0), y0 = by(q.y + ay, 0), x1 = bx(q.x + cx, 0), y1 = by(q.y + cy, 0);
      viereck(schatten, U.weiss, x0, y0, x1, y1, x1 + sx * H, y1 + sy * H, x0 + sx * H, y0 + sy * H, 1, 1, 1, 1, 0, 0);
    }
    viereck(schatten, U.weiss, bx(q.x - w, 0) + sx * H, by(q.y - h, 0) + sy * H, bx(q.x + w, 0) + sx * H, by(q.y - h, 0) + sy * H, bx(q.x + w, 0) + sx * H, by(q.y + h, 0) + sy * H, bx(q.x - w, 0) + sx * H, by(q.y + h, 0) + sy * H, 1, 1, 1, 1, 0, 0);
    const haus = q.art === "haus", klein = H < 2;
    for (let i = 0; i < 4; i += 1) {
      const [ax, ay] = ecke[i], [cx, cy] = ecke[(i + 1) % 4];
      // Nur die Wände, die zur Bildmitte schauen, sind zu sehen.
      const nx = (ay + cy) / 2 === 0 ? Math.sign(ax) : 0, ny = nx ? 0 : Math.sign(ay);
      if ((q.x + nx * w - OX) * nx + (q.y + ny * h - OY) * ny > 0) continue;
      const li = 0.85 + 0.35 * Math.max(0, nx * stimmung.mx + ny * stimmung.my);
      const wand = (name, u0, u1, h0, h1, r, g0, b, ex, sch) => {
        const xa = q.x + lerp(ax, cx, u0), ya = q.y + lerp(ay, cy, u0), xb = q.x + lerp(ax, cx, u1), yb = q.y + lerp(ay, cy, u1);
        viereck(figuren, U[name], bx(xa, h1), by(ya, h1), bx(xb, h1), by(yb, h1), bx(xb, h0), by(yb, h0), bx(xa, h0), by(ya, h0), r, g0, b, 1, ex, sch);
      };
      wand("wand", 0, 1, 0, H, li * fr, li * fg, li * fb, 0, 0.5);
      const len = Math.hypot(cx - ax, cy - ay);
      if (haus) {
        const n = Math.max(2, Math.round(len / 2.3)), wach = state.phase === "bereit" ? 0 : 1;
        for (let k = 0; k < n; k += 1) {
          const m = (k + 0.5) / n, b = 0.42 / len;
          if (ny < 0 && k === Math.floor(n / 2)) { wand("tor", m - 0.5 / len, m + 0.5 / len, 0, 2, 0.8, 0.8, 0.8, 0, 0.3); continue; }
          const an = (k * 7 + i * 3) % 5 !== 4 || wach;
          const hell = an ? 1.05 : 0.35;
          wand("fenster", m - b, m + b, 1.3, 2.5, hell, hell * (an ? 0.95 : 1), hell * (an ? 0.85 : 1.4), 0, 0);
        }
      } else if (klein) { if (ny < 0) wand("loch", 0.3, 0.7, 0, H * 0.75, 1, 1, 1, 0, 0); }
      else if (ny !== 0) wand("tor", 0.5 - 1.1 / len, 0.5 + 1.1 / len, 0, Math.min(2.4, H * 0.8), 0.95, 0.95, 0.95, 0, 0.4);
    }
    // Das Dach steht rundum etwas über.
    const ue = klein ? 0.16 : 0.45, F = H + (klein ? 0.5 : 1.5), W1 = w + ue, H1 = h + ue;
    const seite = (s) => {
      const li = 1.02 + 0.16 * (quer ? s * stimmung.my : s * stimmung.mx);
      if (quer) viereck(figuren, U.dach, bx(q.x - W1, F), by(q.y, F), bx(q.x + W1, F), by(q.y, F), bx(q.x + W1, H), by(q.y + s * H1, H), bx(q.x - W1, H), by(q.y + s * H1, H), li * fr, li * fg, li * fb, 1, 0, 0);
      else viereck(figuren, U.dach, bx(q.x, F), by(q.y - H1, F), bx(q.x, F), by(q.y + H1, F), bx(q.x + s * W1, H), by(q.y + H1, H), bx(q.x + s * W1, H), by(q.y - H1, H), li * fr, li * fg, li * fb, 1, 0, 0);
    };
    // Zuerst die Seite, die von der Mitte weg schaut.
    const vorn = quer ? (q.y > OY ? 1 : -1) : (q.x > OX ? 1 : -1);
    seite(vorn); seite(-vorn);
    if (haus) {
      const kx = q.x + w * 0.45, ky = q.y - 0.8;
      fig(figuren, "stamm", bx(kx, F + 0.2), by(ky, F + 0.2), 0.95 * M, 0.95 * M, 0.2, 0.9 * fr, 0.75 * fg, 0.7 * fb, 1, 0, 0);
      if (Math.random() < 0.12) teil("rauch", kx, ky, F + 0.4, 0.5 + stimmung.wind, 0.25, 0.5, 3.2, 0.5);
    }
  }
  // Das warme Licht aus den Fenstern auf dem Schnee.
  function hausLicht(q) {
    if (q.art !== "haus") { if (q.art === "huehnerhaus") licht(q.x, q.y - 1.4, 2.6, 0.32); return; }
    for (let i = 0; i < 4; i += 1) licht(q.x - q.w / 2 + (i + 0.5) * (q.w / 4), q.y - q.h / 2 - 1.3, 3.6, 0.4);
    licht(q.x + q.w / 2 + 1.2, q.y - 1, 3.4, 0.34); licht(q.x - q.w / 2 - 1.2, q.y - 1, 3.4, 0.34); licht(q.x, q.y + q.h / 2 + 1.2, 6, 0.36);
  }
  function licht(x, y, r, a) {
    const f = 1 + 0.05 * Math.sin(state.zeit * 7 + x);
    fig(figuren, "schein", bx(x, 0), by(y, 0), r * 2 * M, r * 2 * M, 0, 1, 0.62, 0.26, a * f * 1.7, 0.25, 0);
  }
  function huhnZeichnen(h) {
    const id = h.id % 97, nah = Math.hypot(h.x - state.fuchs.x, h.y - state.fuchs.y), angst = clamp(1 - (nah - 1.5) / 4, 0, 1);
    const w = id * 0.7 + Math.sin(state.zeit * 0.8 + id) * 0.6 + angst * Math.sin(state.zeit * 22 + id) * 0.35;
    const pick = Math.max(0, Math.sin(state.zeit * 3 + id)) * 0.06, gr = 1.2 * (1 + 0.1 * angst * Math.abs(Math.sin(state.zeit * 18)));
    const x = h.x + Math.cos(w) * pick, y = h.y + Math.sin(w) * pick;
    for (let i = 0; i < 3; i += 1) fig(schatten, "scheibe", bx(x, 0) - stimmung.mx * stimmung.lang * 0.18 * i * M, by(y, 0) - stimmung.my * stimmung.lang * 0.18 * i * M, 0.62 * M, 0.5 * M, w, 1, 1, 1, 0.9, 0, 0);
    fig(figuren, "schein", bx(x, 0), by(y, 0), 2.6 * M, 2.6 * M, 0, 1, 0.7, 0.25, 0.3 + 0.08 * Math.sin(state.zeit * 4 + id), 1, 0);
    fig(figuren, "huhn", bx(x, 0.3), by(y, 0.3), gr * M, gr * 0.75 * M, w, 1.02, 1.02, 1, 1, 0, 0.3);
  }

  // Was schon vor dem Fuchs im Schnee lag: Wege auf dem Hof, ab und zu ein Hase.
  function altSpuren(cx, cy) {
    const nr = buchNr(cx, cy);
    if (state.altDa.has(nr)) return;
    state.altDa.add(nr);
    let B = spurBuch.get(nr);
    if (!B) { B = []; spurBuch.set(nr, B); }
    const C = K.KACHEL, x0 = cx * C, y0 = cy * C, W = state.S.W;
    const drin = (x, y, R) => x > x0 - R && x < x0 + C + R && y > y0 - R && y < y0 + C + R;
    const weg = (ax, ay, ex, ey, breit) => {
      const l = Math.hypot(ex - ax, ey - ay), n = Math.ceil(l / 0.34), w = Math.atan2(ey - ay, ex - ax);
      for (let i = 0; i <= n; i += 1) { const k = i / n, q = (i % 2 ? 1 : -1) * breit + Math.sin(i * 1.7) * 0.05 + Math.sin(k * 5) * 0.3, x = ax + (ex - ax) * k - Math.sin(w) * q, y = ay + (ey - ay) * k + Math.cos(w) * q; if (drin(x, y, 0.3)) B.push(x, y, w, 0.21, 0.13, 0, 0.8); }
    };
    if (Math.abs(x0) < 32 && Math.abs(y0) < 32) {
      weg(-7.6, 7, -0.2, 4, 0.13); weg(-0.4, 4, -7.2, 6.9, 0.13); weg(-6.8, 7, 9, 9, 0.14); weg(9, 9, 0.6, 4, 0.13); weg(0.4, 4, 5.4, 5.4, 0.13);
      for (const s of [-0.75, 0.75]) for (let y = 8.6; y > -26; y -= 1.4) { const x = 11 + s + Math.sin(y * 0.16) * 1.6; if (drin(x, y, 1)) B.push(x, y, Math.PI / 2 + Math.cos(y * 0.16) * -0.25, 0.86, 0.17, 1, 0.7); }
    }
    if (kern.wurf(W.saat, cx, cy, 70) < 0.3) {
      // Ein Hase: zwei hinten breit, zwei vorn eng.
      let x = x0 + C * kern.wurf(W.saat, cx, cy, 71), y = y0 + C * kern.wurf(W.saat, cx, cy, 72), w = TAU * kern.wurf(W.saat, cx, cy, 73);
      for (let i = 0; i < 9; i += 1) {
        const c = Math.cos(w), s = Math.sin(w);
        for (const [d, q] of [[0, -0.1], [0, 0.1], [-0.3, 0.02], [-0.46, -0.02]]) { const px = x + c * d - s * q, py = y + s * d + c * q; if (drin(px, py, 0.2) && kern.eis(W, px, py) < -0.4) B.push(px, py, w, 0.11, 0.07, 0, 0.75); }
        x += c * 0.95; y += s * 0.95; w += (kern.wurf(W.saat, cx * 9 + i, cy, 74) - 0.5) * 0.7;
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Das ganze Bild
  // ---------------------------------------------------------------------------
  const flocken = Array.from({ length: 150 }, () => ({ x: Math.random(), y: Math.random(), z: 0.4 + Math.random() * 1.1, w: Math.random() * TAU }));
  const schwaden = Array.from({ length: 9 }, (_, i) => ({ x: Math.random(), y: Math.random(), r: 7 + Math.random() * 5, w: Math.random() * TAU, v: (Math.random() - 0.5) * 0.02, i }));
  const geisterOrte = [];
  let vorX = 0, vorY = 0;
  function listenBauen() {
    figuren.n = 0; schatten.n = 0;
    const S = state.S, s = stimmung;
    M = view.m * cam.zoom; CX = view.pw / 2; CY = view.ph / 2;
    const z = ruhig() ? 0 : state.zuck * state.zuck * 0.5;
    OX = cam.x + (z ? Math.sin(state.zeit * 71) * z : 0); OY = cam.y + (z ? Math.cos(state.zeit * 83) * z : 0);
    cam.x = OX; cam.y = OY;
    fr = s.fig[0]; fg = s.fig[1]; fb = s.fig[2];
    const C = K.KACHEL, hw = view.pw / M / 2, hh = view.ph / M / 2, r = 3;
    const sl = 4.7 * s.lang * 0.85;
    const x0 = Math.floor((OX - hw - r + Math.min(0, s.mx * sl)) / C), x1 = Math.floor((OX + hw + r + Math.max(0, s.mx * sl)) / C);
    const y0 = Math.floor((OY - hh - r + Math.min(0, s.my * sl)) / C), y1 = Math.floor((OY + hh + r + Math.max(0, s.my * sl)) / C);
    HAUFEN.length = 0;
    haeuser.length = 0; hecken.length = 0;
    for (let cx = x0; cx <= x1; cx += 1) for (let cy = y0; cy <= y1; cy += 1) {
      const T = kern.kachel(S.W, cx, cy).eigen;
      for (const B of T.b) { baumSchatten(B); if (Math.abs(B.x - OX) < hw + 2.4 && Math.abs(B.y - OY) < hh + 2.4) HAUFEN.push(B); }
      for (const q of T.q) haeuser.push(q);
      for (const e of T.s) hecken.push(e);
    }
    for (const q of haeuser) hausLicht(q);
    // Die Bahn, auf der der Windhund gleich losschiesst.
    for (const [, Q] of state.tiere) if (Q.z === kern.DUCKEN) {
      const k = clamp(Q.t / 0.42, 0, 1);
      for (let i = 0; i < 9; i += 1) { const d = 1.6 + i * 1.1; if (i / 9 > k * 1.2) break; fig(figuren, "scheibe", bx(Q.x + Math.cos(Q.h) * d, 0), by(Q.y + Math.sin(Q.h) * d, 0), 0.72 * M, 0.2 * M, Q.h, 1, 0.86, 0.5, 0.75 * (1 - i / 11), 0.6, 0); }
    }
    for (const e of hecken) if (e.art === "zaun") zaunZeichnen(e);
    for (let cx = x0; cx <= x1; cx += 1) for (let cy = y0; cy <= y1; cy += 1) for (const h of kern.kachel(S.W, cx, cy).eigen.h) if (!S.geholt.has(h.id) && Math.abs(h.x - OX) < hw + 2 && Math.abs(h.y - OY) < hh + 2) huhnZeichnen(h);

    // Staub liegt unter den Tieren: Er soll die Kurve zeigen, nicht verdecken.
    for (const T of teile) if (T.art === "staub") teilZeichnen(T);
    // Sitzende und purzelnde Hunde, dann die Jäger, dann der Fuchs.
    for (const [, Q] of state.tiere) if (Q.z >= kern.TAUMEL) hundZeichnen(Q);
    geisterZeichnen();
    for (const [, Q] of state.tiere) if (Q.z < kern.TAUMEL) hundZeichnen(Q);
    fuchsZeichnen();
    for (const T of teile) if (T.art && T.art !== "rauch" && T.art !== "staub") teilZeichnen(T);

    for (const e of hecken) if (e.art === "hecke") heckeZeichnen(e);
    // Von aussen nach innen: Was näher an der Mitte steht, liegt darüber.
    for (const B of HAUFEN) B.fern = (B.x - OX) * (B.x - OX) + (B.y - OY) * (B.y - OY);
    HAUFEN.sort(nachFerne);
    for (const q of haeuser) hausZeichnen(q);
    for (const B of HAUFEN) baumZeichnen(B);
    for (const T of teile) if (T.art === "rauch") teilZeichnen(T);
    wetterZeichnen();
    randZeichnen();
    zahlenZeichnen();
    vorX = OX; vorY = OY;
  }
  function hundZeichnen(Q) {
    const fern = Math.abs(Q.x - OX) > view.pw / M / 2 + 5 || Math.abs(Q.y - OY) > view.ph / M / 2 + 5;
    if (fern) return;
    const o = { hell: 1 };
    if (Q.z === kern.TAUMEL) { if (Q.wo === "wasser") { o.halb = true; o.gross = 0.92; } else { o.rolle = Q.t * 13; o.kurz = 0.84; } }
    else if (Q.z === kern.SITZT) { if (Q.wo === "wasser") { o.halb = true; o.gross = 0.92; } else { o.kurz = 0.74; Q.bieg = Math.sin(state.zeit * 3 + Q.id) * 0.35; } }
    else if (Q.z === kern.DUCKEN) { o.kurz = 0.8; o.vx = Math.sin(state.zeit * 90) * 0.02 * M; }
    else if (Q.z === kern.SPRINT) o.kurz = 1.1;
    if (!(Q.wo === "wasser" && Q.z >= kern.TAUMEL)) tierSchatten(Q, { kurz: o.kurz, rolle: o.rolle });
    tierZeichnen(Q, o);
    // Der Windhund, der sich duckt: Die Augen leuchten auf.
    if (Q.z === kern.DUCKEN || Q.z === kern.SPRINT) fig(figuren, "schein", bx(Q.x + Math.cos(Q.h) * 0.6, 0.5), by(Q.y + Math.sin(Q.h) * 0.6, 0.5), 1.8 * M, 1.8 * M, 0, 1, 0.75, 0.2, 0.55, 1, 0);
    if (Q.z === kern.SITZT || (Q.z === kern.TAUMEL && Q.t > 0.4)) {
      const n = 3, kx = Q.x + Math.cos(Q.h) * 0.35, ky = Q.y + Math.sin(Q.h) * 0.35;
      for (let i = 0; i < n; i += 1) { const w = state.zeit * 4.2 + (i / n) * TAU; fig(figuren, "stern", bx(kx + Math.cos(w) * 0.62, 1.1), by(ky + Math.sin(w) * 0.36, 1.1), 0.34 * M, 0.34 * M, state.zeit * 3 + i, 1, 1, 1, 1, 0, 0); }
    }
  }
  function fuchsZeichnen() {
    const T = state.fuchs, q = state.tode, S = state.S;
    if (q && q.grund === "wasser") {
      const k = clamp(q.t / 0.7, 0, 1);
      if (k < 1) tierZeichnen(T, { halb: true, gross: 1 - 0.3 * k, a: 1 - k * k, nebel: 0 });
      return;
    }
    const o = { nebel: 0.25, hell: 1.08 };
    if (q) { o.rolle = Math.min(q.t, 0.55) * 12; if (q.t > 0.55) o.rolle = 6.6; o.kurz = 0.86; }
    else if (S.f.hak > 0) { o.kurz = 0.88; }
    else if (state.phase === "bereit") o.kurz = 0.94;
    tierSchatten(T, { kurz: o.kurz, rolle: o.rolle });
    tierZeichnen(T, o);
    if (q) return;
    // Die Kette: ein Kranz aus Punkten, solange der nächste Hund mehr zählt.
    if (laeuft() && S.kette > 0) {
      const rest = 1 - (S.ms - S.koMs) / K.KETTE_MS, n = 14;
      if (rest > 0) for (let i = 0; i < n; i += 1) if (i / n < rest) { const w = -Math.PI / 2 + (i / n) * TAU; fig(figuren, "scheibe", bx(T.x + Math.cos(w) * 1.5, 0), by(T.y + Math.sin(w) * 1.5, 0), 0.15 * M, 0.15 * M, 0, 1, 0.82, 0.3, 0.9, 0.3, 0); }
    }
    // Der Haken ist wieder da: ein kurzer Ring.
    if (laeuft() && S.f.pause > 0) { const k = 1 - S.f.pause / K.HAK_PAUSE; fig(figuren, "ring", bx(T.x, 0), by(T.y, 0), (0.9 + 1.3 * k) * M, (0.9 + 1.3 * k) * M, 0, 1, 1, 1, 0.16 * (1 - k) + (k > 0.85 ? 0.35 : 0), 0.4, 0); }
  }
  function teilZeichnen(T) {
    const k = T.t / T.max, x = bx(T.x, T.z), y = by(T.y, T.z), a = T.a;
    if (T.art === "klumpen") fig(figuren, "klumpen", x, y, T.r * 2.3 * M, T.r * 2.3 * M, T.w, 0.95 * fr + 0.1, 0.95 * fg + 0.1, 0.98 * fb, k > 0.7 ? (1 - k) / 0.3 : 1, 0, 0.6);
    else if (T.art === "staub") { const r = T.r * (0.6 + 1.6 * k) * 2 * M; fig(figuren, "wolke", x, y, r, r, T.w * 0.3, 0.92 * fr + 0.08, 0.95 * fg + 0.05, fb, 0.85 * (1 - k) * a, 0, 0.4); }
    else if (T.art === "atem") { const r = T.r * (0.5 + 1.5 * k) * 2 * M; fig(figuren, "wolke", x, y, r, r, T.w * 0.2, 0.95, 0.98, 1, 0.75 * (1 - k), 0.2, 0.2); }
    else if (T.art === "rauch") { const r = T.r * (0.7 + 2.6 * k) * 2 * M; fig(figuren, "wolke", x, y, r, r, T.w * 0.1, 0.62 * fr, 0.66 * fg, 0.86 * fb, 0.6 * (1 - k) * Math.min(1, k * 6), 0, 0); }
    else if (T.art === "feder") fig(figuren, "feder", x, y, T.r * 2.6 * M, T.r * 1.3 * M, T.w, 1, 1, 1, k > 0.7 ? (1 - k) / 0.3 : 1, 0, 0);
    else if (T.art === "span") fig(figuren, T.bl ? "latte" : "bein", x, y, T.r * 1.7 * M, T.r * 0.36 * M, T.w, T.bl ? fr : 0.35, T.bl ? fg : 0.25, T.bl ? fb : 0.3, k > 0.75 ? (1 - k) / 0.25 : 1, 0, 0.4);
    else if (T.art === "tropfen") fig(figuren, "flocke", x, y, T.r * 2.4 * M, T.r * 2.4 * M, 0, 0.7, 0.92, 1, 1 - k, 0.2, 0);
  }
  function wetterZeichnen() {
    const s = stimmung, dx = (OX - vorX) * M, dy = (OY - vorY) * M, dt = state.dtBild || 0.016;
    // Schwaden: grosse, langsame Nebelballen.
    if (s.dicht > 0.25) for (const q of schwaden) {
      q.x += (-dx * 1.15) / view.pw + (0.012 + s.wind * 0.05) * dt + q.v * dt; q.y += (-dy * 1.15) / view.ph + 0.006 * dt; q.w += q.v * dt;
      q.x = ((q.x + 0.4) % 1.8 + 1.8) % 1.8 - 0.4; q.y = ((q.y + 0.4) % 1.8 + 1.8) % 1.8 - 0.4;
      const r = q.r * M * 1.5;
      fig(figuren, "wolke", q.x * view.pw, q.y * view.ph, r, r, q.w, s.nebel[0], s.nebel[1], s.nebel[2], 0.6 * (s.dicht - 0.2), 0, 0);
    }
    const n = Math.round(flocken.length * clamp(0.12 + s.flocken, 0, 1));
    const px = Math.max(1, view.mc * 0.055 * view.dpr);
    for (let i = 0; i < n; i += 1) {
      const f = flocken[i], sp = (0.05 + 0.1 * s.flocken) * f.z;
      f.w += dt * 1.6;
      f.x += (-dx * (0.9 + f.z * 0.35)) / view.pw + ((0.02 + s.wind * 0.42) * f.z + Math.sin(f.w) * 0.02) * dt * (view.ph / view.pw > 1 ? 1.4 : 0.7);
      f.y += (-dy * (0.9 + f.z * 0.35)) / view.ph + sp * dt;
      f.x -= Math.floor(f.x); f.y -= Math.floor(f.y);
      const r = px * (1.4 + f.z * 2.2);
      fig(figuren, "flocke", f.x * view.pw, f.y * view.ph, r * (1 + s.wind * 1.4), r, 0.25, 1, 1, 1, 0.5 + 0.35 * f.z, 0.1, 0);
    }
  }
  // Wer jagt, aber nicht im Bild ist, zeigt sich am Rand: ein Augenpaar, und
  // je näher, desto grösser, dazu sein Atem.
  const AUGE = [[1, 0.93, 0.6], [1, 0.8, 0.25], [0.75, 1, 0.75], [1, 0.42, 0.25], [1, 0.8, 0.8]];
  function randZeichnen() {
    if (!laeuft()) return;
    const S = state.S, r = 26 * view.dpr, oben = Math.max(r, (view.frei + 20) * view.dpr);
    for (const [, Q] of state.tiere) {
      if (Q.z >= kern.TAUMEL) continue;
      const x = bx(Q.x, 0), y = by(Q.y, 0);
      if (x > -0.2 * M && x < view.pw + 0.2 * M && y > -0.2 * M && y < view.ph + 0.2 * M) continue;
      const fx = bx(state.fuchs.x, 0), fy = by(state.fuchs.y, 0), dx = x - fx, dy = y - fy;
      const k = Math.min(dx > 0 ? (view.pw - r - fx) / dx : dx < 0 ? (r - fx) / dx : 9, dy > 0 ? (view.ph - r - fy) / dy : dy < 0 ? (oben - fy) / dy : 9);
      const rx = fx + dx * k, ry = fy + dy * k, nah = clamp(1.25 - Q.dist / 26, 0.25, 1), w = (30 + 34 * nah) * view.dpr;
      const f = AUGE[Q.art], bl = Math.sin(state.zeit * 2.3 + Q.id * 2) > 0.985 ? 0.12 : 1;
      fig(figuren, "wolke", rx, ry, w * 2, w * 2, state.zeit * 0.3, 0.08, 0.08, 0.26, 0.75 * nah + 0.2, 0, 0);
      fig(figuren, "augen", rx, ry, w, w * 0.58 * bl, 0, f[0], f[1], f[2], 0.5 + 0.5 * nah, 0.1, 0);
    }
  }
  function zahlenZeichnen() {
    for (const q of state.zahlen) {
      const k = q.t / 1.1, gross = (q.kette > 1 ? 1.15 + 0.25 * Math.min(3, q.kette - 1) : q.kette ? 1.05 : 0.8) * M * (k < 0.12 ? 0.5 + 4.6 * k : 1.05);
      const a = k > 0.65 ? (1 - k) / 0.35 : 1, y = by(q.y, 1.2) - (0.5 + k * 1.3) * M;
      let b = 0;
      for (const z of q.text) b += U[`z${z}`].w - 12;
      let x = clamp(bx(q.x, 1.2) - (b / 84) * gross * 0.5, 8, view.pw - (b / 84) * gross - 8);
      for (const z of q.text) {
        const u = U[`z${z}`], w = (u.w / 84) * gross;
        fig(figuren, `z${z}`, x + w / 2, clamp(y, (view.frei + 20) * view.dpr, view.ph - gross), w, gross, 0, 1, q.kette ? 0.86 : 0.95, q.kette ? 0.3 : 0.8, a, 0, 0);
        x += ((u.w - 12) / 84) * gross;
      }
    }
  }
  // Andere auf demselben Land: blasse Füchse aus Schneestaub.
  const geistTiere = new Map();
  function geisterZeichnen() {
    geisterOrte.length = 0;
    if (state.phase !== "spiel" || !gegner || state.endet) return;
    (window.LernappGeist?.orte?.(gegner) || []).forEach((o, nr) => {
      // Wem gerade zugeschaut wird, der läuft schon als Fuchs.
      if (o.ziel) return;
      const x = o.a / 10, y = o.b / 10;
      let T = geistTiere.get(o.name + o.art);
      if (!T) { T = tierNeu(FUCHS, x, y, -Math.PI / 2); geistTiere.set(o.name + o.art, T); }
      const weg = Math.hypot(o.da, o.db);
      if (weg > 0.5) T.h += drehWeg(Math.atan2(o.db, o.da) - T.h) * 0.25;
      T.v = weg; T.ph += Math.min(1.2, Math.hypot(x - T.x, y - T.y)) / 1.7; T.x = x; T.y = y;
      schwanzTakt(T, 0.016, 0.05);
      geisterOrte.push({ ...o, sx: 0, sy: 0, x, y });
      if (Math.abs(x - OX) > view.pw / M / 2 + 2 || Math.abs(y - OY) > view.ph / M / 2 + 2 || nr > 7) return;
      const f = farbeAus(o.farbe);
      tierZeichnen(T, { a: 0.42 * o.blass, farbe: [0.5 + f[0] * 0.6, 0.5 + f[1] * 0.6, 0.5 + f[2] * 0.6], ex: 0.35, nebel: 0.3 });
    });
  }
  const farben = new Map();
  function farbeAus(text) {
    if (farben.has(text)) return farben.get(text);
    const m = /^#?([0-9a-f]{6})$/i.exec(String(text || "")), n = m ? parseInt(m[1], 16) : 0xbfd8ff;
    const f = [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255];
    farben.set(text, f);
    return f;
  }
  let hudVoll = false;
  function hudZeichnen() {
    const da = geisterOrte.length > 0 && window.LernappGeist?.namen;
    if (!da && !hudVoll) return;
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    g.clearRect(0, 0, view.cssW, view.cssH);
    hudVoll = Boolean(da);
    if (!da) return;
    for (const o of geisterOrte) { o.sx = bx(o.x, 0) / view.dpr; o.sy = by(o.y, 0) / view.dpr - 1.1 * view.mc; o.weit = String(Math.max(0, Math.round(o.p ?? 0))); }
    window.LernappGeist.namen(g, geisterOrte, { breit: view.cssW, hoch: view.cssH, oben: view.frei });
  }

  let bildZuletzt = 0;
  function zeichnen() {
    if (!state.S || !view.pw || !state.fuchs) return;
    state.dtBild = clamp(state.zeit - bildZuletzt, 0, 0.05);
    bildZuletzt = state.zeit;
    listenBauen();
    if (gfx.ok) glZeichnen();
    else if (!gfx.verloren) einfachZeichnen();
    hudZeichnen();
  }

  // ---------------------------------------------------------------------------
  // Ohne WebGL: dasselbe Bild einfacher, mit Canvas 2D
  // ---------------------------------------------------------------------------
  // Dieselben Listen (Schatten, Figuren) wie oben, jedes Viereck als Bild aus
  // dem Bogen; der Boden kommt aus kleinen Kacheln mit Schnee, Eis und Spuren.
  let c2 = null, bogenSchatten = null;
  const boden = new Map();
  const BODEN_PX = 128;
  function einfachStarten() {
    const neu = document.createElement("canvas");
    neu.className = "fux-canvas";
    neu.setAttribute("aria-hidden", "true");
    canvas = neu;
    c2 = canvas.getContext("2d", { alpha: false });
    bogenMalen();
    // Gefärbt wird hier nichts mehr: Der Lichtschein ist gleich warm gemalt.
    const S = U.schein, b2 = bogen.getContext("2d");
    b2.save(); b2.setTransform(1, 0, 0, 1, 0, 0); b2.globalCompositeOperation = "source-in"; b2.beginPath(); b2.rect(S.x, S.y, S.w, S.h); b2.clip();
    b2.fillStyle = "#ffa850"; b2.fillRect(S.x, S.y, S.w, S.h); b2.restore();
    bogenSchatten = document.createElement("canvas");
    bogenSchatten.width = BOGEN; bogenSchatten.height = BOGEN;
    const c = bogenSchatten.getContext("2d");
    c.drawImage(bogen, 0, 0);
    c.globalCompositeOperation = "source-in";
    c.fillStyle = "#1d2f86";
    c.fillRect(0, 0, BOGEN, BOGEN);
    state.einfach = true;
  }
  function bodenKachel(cx, cy) {
    const nr = buchNr(cx, cy);
    let B = boden.get(nr);
    if (B) return B;
    if (boden.size > 90) boden.delete(boden.keys().next().value);
    B = document.createElement("canvas");
    B.width = BODEN_PX; B.height = BODEN_PX;
    boden.set(nr, B);
    const c = B.getContext("2d"), N = 32, bild = c.createImageData(N, N), W = state.S.W, st = K.KACHEL / N, T = kern.kachel(W, cx, cy);
    for (let j = 0; j < N; j += 1) for (let i = 0; i < N; i += 1) {
      const x = cx * K.KACHEL + (i + 0.5) * st, y = cy * K.KACHEL + (j + 0.5) * st, o = (j * N + i) * 4;
      const e = T.eis ? kern.eis(W, x, y) : -9, h = kern.rauschen(W.saat, x / 5.2, y / 3.4, 60), k = glatt(e * 3 + 0.5);
      let du = 0;
      for (const d of T.d) if (Math.hypot(x - d.x, y - d.y) < d.r) du = S0().loecher.has(d.id) ? 2 : 1;
      const f = 0.86 + 0.16 * h;
      bild.data[o] = du === 2 ? 6 : lerp(178 * f, du ? 70 : 40, k); bild.data[o + 1] = du === 2 ? 20 : lerp(206 * f, du ? 170 : 78, k); bild.data[o + 2] = du === 2 ? 44 : lerp(252 * f, du ? 200 : 140, k); bild.data[o + 3] = 255;
    }
    const klein = document.createElement("canvas");
    klein.width = N; klein.height = N;
    klein.getContext("2d").putImageData(bild, 0, 0);
    c.imageSmoothingEnabled = true;
    c.drawImage(klein, 0, 0, BODEN_PX, BODEN_PX);
    return B;
  }
  function spur2d(x, y, w, l, b, art) {
    if (!c2) return;
    const nr = buchNr(Math.floor(x / K.KACHEL), Math.floor(y / K.KACHEL)), B = boden.get(nr);
    if (art === 3) { boden.delete(nr); return; }
    if (!B) return;
    const c = B.getContext("2d"), q = BODEN_PX / K.KACHEL, px = (x - Math.floor(x / K.KACHEL) * K.KACHEL) * q, py = (y - Math.floor(y / K.KACHEL) * K.KACHEL) * q;
    c.fillStyle = art === 2 ? "rgba(96,124,208,0.25)" : "rgba(70,96,190,0.6)";
    c.beginPath(); c.ellipse(px, py, Math.max(1, l * q * 0.7), Math.max(1, b * q * 0.7), w, 0, TAU); c.fill();
  }
  function einfachStoss(B, bild) {
    const d = B.d;
    for (let n = 0; n < B.n; n += 1) {
      const i = n * 4 * ECK, a = d[i + 7];
      if (a <= 0.01) continue;
      const ax = d[i], ay = d[i + 1], u0 = d[i + 2] * BOGEN, v0 = d[i + 3] * BOGEN, w = d[i + ECK + 2] * BOGEN - u0, h = d[i + 2 * ECK + 3] * BOGEN - v0;
      if (Math.max(ax, d[i + 2 * ECK]) < -200 || Math.min(ax, d[i + 2 * ECK]) > view.pw + 200) continue;
      c2.globalAlpha = Math.min(1, a);
      c2.globalCompositeOperation = d[i + 8] > 0.5 ? "lighter" : "source-over";
      c2.setTransform((d[i + ECK] - ax) / w, (d[i + ECK + 1] - ay) / w, (d[i + 3 * ECK] - ax) / h, (d[i + 3 * ECK + 1] - ay) / h, ax, ay);
      c2.drawImage(bild, u0, v0, w, h, 0, 0, w, h);
    }
    c2.setTransform(1, 0, 0, 1, 0, 0);
    c2.globalAlpha = 1;
    c2.globalCompositeOperation = "source-over";
  }
  function einfachZeichnen() {
    if (!c2) return;
    const C = K.KACHEL, x0 = Math.floor((OX - view.pw / M / 2) / C), x1 = Math.floor((OX + view.pw / M / 2) / C), y0 = Math.floor((OY - view.ph / M / 2) / C), y1 = Math.floor((OY + view.ph / M / 2) / C);
    for (let cx = x0; cx <= x1; cx += 1) for (let cy = y0; cy <= y1; cy += 1) {
      const px = Math.floor(bx(cx * C, 0)), py = Math.floor(by(cy * C, 0));
      c2.drawImage(bodenKachel(cx, cy), px, py, Math.ceil(bx((cx + 1) * C, 0)) - px, Math.ceil(by((cy + 1) * C, 0)) - py);
    }
    c2.globalAlpha = 1;
    einfachStoss(schatten, bogenSchatten);
    // Schneefall, Nebel, Morgenrot: ein Schleier über Schnee und Schatten.
    const s = stimmung, dicht = clamp((s.dicht - 0.15) * 0.9, 0, 0.42);
    if (dicht > 0.01) {
      c2.globalAlpha = dicht;
      c2.fillStyle = `rgb(${Math.round(s.nebel[0] * 240)},${Math.round(s.nebel[1] * 240)},${Math.round(s.nebel[2] * 240)})`;
      c2.fillRect(0, 0, view.pw, view.ph);
      c2.globalAlpha = 1;
    }
    einfachStoss(figuren, bogen);
  }

  // ---------------------------------------------------------------------------
  // Aufbau der Seite
  // ---------------------------------------------------------------------------
  let feld = null, knopfL = null, knopfR = null, tippEl = null, promptEl = null;
  const PFEIL = (s) => `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="${s < 0 ? "M34 38C36 24 30 15 14 15M22 6 13 15l9 9" : "M14 38C12 24 18 15 34 15M26 6l9 9-9 9"}" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  function buildPlatz() {
    const platz = shell.el("div", "fux-platz");
    feld = shell.el("div", "fux-feld");
    feld.append(canvas, hud);
    const tasten = shell.el("div", "fux-tasten");
    knopfL = shell.el("div", "fux-knopf fux-knopf-links");
    knopfR = shell.el("div", "fux-knopf fux-knopf-rechts");
    knopfL.innerHTML = PFEIL(-1);
    knopfR.innerHTML = PFEIL(1);
    tasten.append(knopfL, knopfR);
    tippEl = shell.el("p", "fux-tipp", "");
    feld.append(tasten, tippEl);
    platz.append(feld);
    return platz;
  }

  // m je Meter: Hochkant wie quer sieht man gleich viel Land (580 m²).
  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight);
    // Höchstens 3,4 Millionen Bildpunkte: Auf grossen Schirmen geht flüssig vor scharf.
    const dpr = shellApi.bildpunkte(cssW, cssH, clamp(Math.sqrt(3.4e6 / (cssW * cssH)), 1, 2)), frei = Math.min(cssH * 0.3, shell?.frei?.(canvas) || 0);
    if (cssW === view.cssW && cssH === view.cssH && dpr === view.dpr && frei === view.frei) return;
    view.cssW = cssW; view.cssH = cssH; view.dpr = dpr; view.frei = frei;
    view.pw = Math.round(cssW * dpr); view.ph = Math.round(cssH * dpr);
    view.mc = Math.max(Math.sqrt((cssW * cssH) / 580), Math.max(cssW, cssH) / 36.5);
    view.m = view.mc * dpr;
    view.wM = cssW / view.mc; view.hM = cssH / view.mc;
    if (canvas.width !== view.pw) canvas.width = view.pw;
    if (canvas.height !== view.ph) canvas.height = view.ph;
    if (hud.width !== view.pw) hud.width = view.pw;
    if (hud.height !== view.ph) hud.height = view.ph;
    hudVoll = true;
  }

  // Vor dem Start: Der Fuchs steht vor dem Hühnerhaus, horcht, der Hund schläft.
  function bereitTakt() {
    const S = state.S;
    S.f.h = -Math.PI / 2 + Math.sin(state.zeit * 0.7) * 0.12;
    vor.x = S.f.x; vor.y = S.f.y; vor.h = S.f.h;
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Dieselbe Saat, dieselben Eingaben, Schritt für Schritt neu gerechnet: So
  // sind auch Meute, Spuren und Brüche genau die von damals.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    state.S.f.h = -Math.PI / 2;
    shell.setPhase("play");
    zuschauer.los();
    kulisseAn();
  }
  function zuschauenTakt() {
    const lauf = zuschauer?.lauf, S = state.S, F = K.EIN * K.TAKT_MS;
    if (!lauf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), lauf.dauer);
    let n = 0;
    while (!state.endet && !S.aus && n < 240) {
      const k = S.tick % K.EIN;
      if (k === 0) {
        // Was in diesen drei Schritten gedrückt war, steht in der nächsten Probe.
        if (S.ms + F > t + 1e-6) break;
        state.zuschauC = Math.round(lauf.ort(S.ms + F)?.c) || 0;
        const c = state.zuschauC % AUS;
        state.fen[0] = c % 5; state.fen[1] = Math.floor(c / 5) % 5; state.fen[2] = Math.floor(c / 25) % 5;
      }
      merkeVor(S);
      state.e = state.fen[k];
      kern.schritt(S, state.e);
      nachSchritt(S);
      n += 1;
      if (!S.aus && k === K.EIN - 1 && state.zuschauC >= AUS) { S.aus = true; S.grund = "aus"; tod({ grund: "aus" }, true); }
    }
    if (!S.aus) state.rest = clamp(t - S.ms, 0, K.TAKT_MS);
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    state.S.f.h = -Math.PI / 2;
    vor.h = state.S.f.h;
    shell.setPhase("play");
    // Die erste Probe: der Start, noch nichts gedrückt.
    gegner?.los();
    gegner?.takt(0, { a: 0, b: 0, c: 0 });
    kulisseAn();
    ton("fuchs.sprint", { laut: 0.5 }, 0);
    ton("fuchs.bellen", { laut: 0.5, verzoegerung: 0.25 }, 0);
    kids()?.vibrate?.(8);
  }
  function fingerAuf(id, r) {
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    const da = finger.findIndex((f) => f.id === id);
    if (da >= 0) finger.splice(da, 1);
    finger.push({ id, r });
    lenkeNeu();
    if (!shell.live) losGehts();
  }
  function fingerWeg(id) {
    const da = finger.findIndex((f) => f.id === id);
    if (da < 0) return;
    finger.splice(da, 1);
    if (state.phase !== "zuschauen") lenkeNeu();
  }
  function alleWeg() {
    finger.length = 0;
    if (state.phase !== "zuschauen") lenkeNeu();
  }

  function startRun() {
    clearStep();
    stopLoop();
    kulisseAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    const saat = Math.floor(zufall.zahl() * 4294967296) >>> 0;
    state.S = kern.neuerLauf(kern.neueWelt(saat));
    Object.assign(state, {
      phase: "bereit", punkte: 0, grund: "", endet: 0, dauer: 0, zeit: 0, rest: 0, e: 0, letzte: -1, plan: null, planAb: 0, halt: 0, zuck: 0, kochen: 0,
      zahlen: [], tode: null, tipp: "", lehre: 0, camDa: false, bellAb: 1.2, zuschauC: 0,
      neuling: !((Number(store.read()?.runs) || 0) >= 3),
    });
    state.fen.fill(0);
    state.wackel.clear(); state.brueche.clear(); state.tiere.clear(); geistTiere.clear();
    state.altDa = new Set();
    for (const T of teile) T.art = "";
    bildZuletzt = 0;
    boden.clear();
    karteLeeren();
    state.fuchs = tierNeu(FUCHS, 0, 0, -Math.PI / 2);
    merkeVor(state.S);
    alleWeg();
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    const finger1 = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt fux-prompt", finger1
      ? "Halte links oder rechts: Der Fuchs dreht – beide zusammen: ein Haken. Lock die Hunde in Bäume, Zäune und ineinander."
      : "Halte ← oder →: Der Fuchs dreht – Leertaste: ein Haken. Lock die Hunde in Bäume, Zäune und ineinander.");
    shell.play.append(promptEl, buildPlatz());
    view.cssW = 0; view.cssH = 0;
    messen();
    stimmungTakt();
    kameraTakt(0);
    takt(0);

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 5), start = performance.now();
    zahl.textContent = "0";
    const lauf = (now) => {
      if (!zahl.isConnected) return;
      const k = Math.min(1, (now - start) / dauer);
      zahl.textContent = String(Math.round(ziel * (1 - (1 - k) * (1 - k))));
      if (k < 1) window.requestAnimationFrame(lauf);
    };
    window.requestAnimationFrame(lauf);
  }

  const WER = ["Die Bracke", "Der Windhund", "Der Sennenhund", "Die Dogge", "Der Dackel"];
  const GRUND_TEXT = { baum: "In einen Baum gerannt", fels: "In einen Felsen gerannt", haus: "In eine Wand gerannt", wasser: "In ein Loch im Eis gefallen", aus: "" };
  function grundText() {
    if (state.grund === "hund") { const D = state.S.hunde.find((q) => q.id === state.S.wer); return `${WER[D?.art ?? 0]} hat dich erwischt`; }
    return GRUND_TEXT[state.grund] || "";
  }
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    const S = state.S, punkte = state.punkte;
    if (!state.dauer) state.dauer = S.ms;
    state.phase = "ende";
    alleWeg();
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    const rechnung = [{ was: `${S.zeitP} ${S.zeitP === 1 ? "Sekunde" : "Sekunden"}`, punkte: S.zeitP }];
    if (S.ko) rechnung.push({ was: `${S.ko} ${S.ko === 1 ? "Hund" : "Hunde"} abgeschüttelt`, punkte: S.hundP });
    if (S.huehner) rechnung.push({ was: `${S.huehner} ${S.huehner === 1 ? "Huhn" : "Hühner"}`, mal: `× ${K.HUHN}`, punkte: S.huhnP });
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: rechnung.length > 1 ? rechnung : null,
      detail: [grundText(), S.beste > 1 ? `beste Kette: ${S.beste} Hunde` : "", `${Math.round(state.dauer / 1000)} Sekunden`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Fuchs und Meute",
    area: "geschwindigkeit",
    accent: "#FF8A3D",
    accentDark: "#a8481a",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "foxHunt", fassung: "f1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "foxHunt", host, art: "tempo", fassung: "f1", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }
  grafikStarten();
  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // ---------------------------------------------------------------------------
  // Finger, Maus, Tasten
  // ---------------------------------------------------------------------------
  // Die linke Hälfte dreht nach links, die rechte nach rechts, jeder Finger für
  // sich. Mit der Maus: die Hälfte unter dem Zeiger, die rechte Taste schlägt
  // den Haken.
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    const r = (feld || host).getBoundingClientRect();
    const seite = event.clientX < r.left + r.width / 2 ? -1 : 1;
    if (event.pointerType === "mouse" && event.button === 2) fingerAuf("maus-h", 0);
    else fingerAuf(event.pointerId, seite);
  });
  // Eine zweite Maustaste meldet sich nicht als pointerdown.
  host.addEventListener("mousedown", (event) => { if (event.button === 2 && !event.target.closest("button, a, input")) fingerAuf("maus-h", 0); });
  window.addEventListener("mouseup", (event) => { if (event.button === 2) fingerWeg("maus-h"); else fingerWeg("maus-l"); });
  const zeigerWeg = (event) => { fingerWeg(event.pointerId); fingerWeg("maus-h"); };
  window.addEventListener("pointerup", zeigerWeg);
  window.addEventListener("pointercancel", zeigerWeg);
  host.addEventListener("contextmenu", (event) => event.preventDefault());
  window.addEventListener("blur", alleWeg);
  document.addEventListener("visibilitychange", () => { if (document.hidden) alleWeg(); });

  const seiteDerTaste = (event) => {
    if (event.key === "ArrowLeft" || event.code === "KeyA") return -1;
    if (event.key === "ArrowRight" || event.code === "KeyD") return 1;
    if (event.key === " " || event.key === "ArrowUp" || event.key === "ArrowDown" || event.code === "KeyW" || event.code === "KeyS") return 0;
    return null;
  };
  document.addEventListener("keydown", (event) => {
    const r = seiteDerTaste(event);
    if (r === null && event.key !== "Enter") return;
    const an = document.activeElement?.tagName;
    if (an === "BUTTON" || an === "INPUT") return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    event.preventDefault();
    if (event.repeat) return;
    if (r === null) { if (!shell.live) losGehts(); } else fingerAuf(`taste${r}`, r);
  });
  document.addEventListener("keyup", (event) => {
    const r = seiteDerTaste(event);
    if (r !== null) fingerWeg(`taste${r}`);
  });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Das Land und die Gäste als Text – für die Prüfung «dieselbe Welt».
  function kursText(n = 20) {
    const W = state.S.W, z = (v) => Math.round(v * 100) / 100, raus = [];
    for (let i = 0; i < n; i += 1) { const G = kern.gastBei(W, i); raus.push(`${z(G.t)}s ${ARTEN[G.art].name}`); }
    for (const [cx, cy] of [[0, -3], [3, -5], [-6, 2], [5, 6], [-8, -8], [0, -11], [14, 3], [-16, 9]]) {
      const T = kern.kachel(W, cx, cy).eigen;
      raus.push(`${cx}/${cy} ${T.b.map((B) => `${B.art[0]}${z(B.x)}/${z(B.y)}r${B.r}`).join(",")} ${T.s.map((s) => `${s.art[0]}${z(s.ax)}/${z(s.ay)}`).join(",")} ${T.d.map((d) => `d${z(d.x)}/${z(d.y)}`).join(",")} ${T.h.map((h) => `h${z(h.x)}/${z(h.y)}`).join(",")}`);
    }
    return raus.join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappFuchs = {
    K, kern, state, view, cam, takt, zeichnen, losGehts, kursText, messen, neu: startRun,
    // Lenken wie mit den Fingern: 0 geradeaus, 1 links, 2 rechts, 3 und 4 Haken.
    lenke(e) { state.e = e; if (e && !shell.live) losGehts(); },
    // Wo ein Punkt des Landes gerade im Bild steht (CSS-Pixel der Leinwand).
    bildVon: (x, y) => ({ x: bx(x, 0) / view.dpr, y: by(y, 0) / view.dpr }),
    bild: () => ({ webgl: gfx.ok, einfach: state.einfach, figuren: figuren.n, schatten: schatten.n, gl }),
    autopilot(an) { state.autopilot = an || false; state.plan = null; if (!an) state.e = 0; },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
