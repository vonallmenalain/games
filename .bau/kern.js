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
      const see = 13 - Math.abs(r - K.SEE_R) + 26 * (rauschen(W.saat, x / 26, y / 26, 3) - 0.52);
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
      const x = (i + 0.5 + (wurf(W.saat, i, j, 20) - 0.5) * 2 * 0.15) * K.RASTER;
      const y = (j + 0.5 + (wurf(W.saat, i, j, 21) - 0.5) * 2 * 0.15) * K.RASTER;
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
      for (let i = Math.floor((x0 - 3) / R); i <= Math.floor((x1 + 3) / R); i += 1) for (let j = Math.floor((y0 - 3) / R); j <= Math.floor((y1 + 3) / R); j += 1) {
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
      if (eis(W, x0 + C / 2, y0 + C / 2) > -9) {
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
        f: { x: 0, y: 0, h: -PI / 2, vx: 0, vy: 0, w: 0, tempo: 0.35, hak: 0, hakT: 0, hakDir: -1, pause: 0, dir: -1, dreh: 0, eis: false, hecke: false },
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
      const blind0 = misch(K.BLIND0, K.BLIND0_ENDE, f);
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
