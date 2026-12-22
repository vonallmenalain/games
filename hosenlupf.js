/*
 * hosenlupf.js – Hosenlupf.
 * ---------------------------------------------------------------------------
 * Ein Schwingfest, gemalt im Geist von Ferdinand Hodler: zwei Schwinger im
 * Sägemehl, die Hände am Gurt des anderen, dahinter das Rund voller Menschen
 * und die Berge in Bändern.
 *
 * Es gibt nur drei Dinge zu tun: links halten drückt nach links, rechts halten
 * nach rechts, beides zugleich (oder nach oben wischen) lupft. Der Rest ist
 * Physik (muskeln, unterschritt): Jeder Körper besteht aus Hüfte, Nacken und
 * zwei Füssen; der Rumpf richtet sich auf, die Beine federn, und die Füsse
 * setzen dorthin nach, wohin der Körper fällt (fuesse). Die beiden halten sich
 * am Gurt – was der eine tut, reisst den anderen mit.
 *
 * Ein Lupf bringt so viel, wie der andere gerade schlecht steht und schon in
 * diese Richtung unterwegs ist (lupfWert). Steht er fest, war es vergebens:
 * Dann stehst du einen Augenblick auf einem Bein, und er lupft zurück
 * (konter). Schlecht steht er, während er angreift – und wenn er sich gegen
 * deinen Druck stemmt und du genau dann die Richtung wechselst (stolpern).
 *
 * Liegt einer auf dem Rücken, ist der Gang vorbei. Neun Gänge sind immer
 * dieselben (FOLGE), danach mischt die Saat. Jeder Gegner hat seinen Körper
 * und seinen Angriff (GEGNER); jeder Angriff kündigt sich an: Er senkt die
 * Hüfte, schnaubt und scharrt. Mit den Gängen ziehen Mittag, Föhn (Böen),
 * Gewitter (nasses Sägemehl) und Abendrot über den Platz (wetterBei).
 *
 * Punkte: 10 je gewonnenem Gang, dazu 1 bis 10 für den Wurf – seine Flughöhe
 * und seine Drehung (wurfPunkte).
 *
 * Gerechnet wird in festen Schritten (K.TAKT_MS), nur mit Grundrechenarten und
 * Wurzeln: Dieselbe Saat (zufall.js) und dieselben Züge geben auf jedem Gerät
 * denselben Lauf. Die Aufzeichnung (geist.js) fasst je drei Schritte (33 ms)
 * in eine Probe: c hält für jeden davon links und rechts als Bits, dazu 64,
 * wenn hier Schluss war. a und b sagen, wo die beiden stehen (Zentimeter).
 *
 * Das Bild (Leinwand 2D): Himmel, Berge, Publikum und Sägemehl werden je
 * Stimmung einmal gemalt (malplan, ein Stück je Bild, während noch das alte
 * Wetter herrscht) und danach nur noch hingelegt. Das Publikum gibt es zweimal,
 * sitzend und jubelnd; in Streifen gelegt wird daraus La Ola. Die Schwinger
 * zeichnet maleKoerper in jedem Bild neu, mit Knien, Ellbogen und Gesicht.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "hosenlupf") return;

  const host = document.querySelector("#hos-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: wer wann angreift und wer nach dem neunten Gang antritt. Was
  // nur dem Auge dient (Sägemehl, Hüte, Regen), nimmt Math.random.
  const zufall = window.LernappZufall?.fuer?.("swissWrestling") || {
    fest: false, neu() {}, zahl: Math.random, halte() {},
  };

  // --- Kern: Anfang ---
  function kernBauen(Z = {}) {
    const K = {
      TAKT_MS: 11,          // ein Schritt
      EIN: 3,               // eine Probe der Aufzeichnung: drei Schritte (33 ms)
      UNTER: 2,             // so viele Teilschritte rechnet die Physik je Schritt
      G: 13,                // Schwerkraft (m/s²)
      // Der Körper: Hüfte und Nacken als Massen, dazwischen der Rumpf, zwei
      // Füsse. Knie, Ellbogen und Kopf zeichnet nur das Bild.
      RUMPF: 0.62, BEIN: 0.92, STAND: 0.75,
      MH: 1, MS: 0.8,
      FEDER: 950, DAEMPF: 46, BEIN_MAX: 95,       // ein Bein als Feder
      AUF: 34, AUF_D: 3.6, AUF_MAX: 13,           // die Kraft, die den Rumpf aufrichtet
      LEHNE: 0.36, LEHNE_DIR: 0.2,                // so weit lehnen sie ineinander (Sinus)
      DRUCK: 17,            // so stark drückt und zieht, wer eine Richtung hält
      HALT: 26, HALT_D: 7,  // wer nichts hält, bleibt über den Füssen
      MU: 1.15,
      XI: 0.24,             // so weit voraus (s) denkt der Fuss beim Nachsetzen
      SPREIZ: 0.21,         // halbe Schrittstellung
      // Der Griff am Gurt: so nah und so weit ist der Nacken von der Hüfte des anderen
      GRIFF_A: 0.62, GRIFF_B: 0.92, GRIFF_FLUG: 1.2,
      BRUST: 0.4, HUEFTE: 0.42,
      // Der Lupf: je schlechter der andere steht und je mehr er schon in die
      // Richtung des Wurfs unterwegs ist, desto mehr davon kommt an.
      LUPF_T: 0.27, LUPF_A: 92, LUPF_HALT: 0.9, LUPF_PAUSE: 0.62, LUPF_MIN: 0.4, LUPF_V: 1.2, LUPF_W: 5.6,
      DREH: 7.5, DREH_MAX: 9.5,
      // Der Gang
      GRIFF_T: 0.95, PLATT_T: 0.55, WECHSEL_T: 1.05, KOMMT: 2.3,
      RING: 3.4,
      WIND: 5.5, BOE_A: 1.15, BOE_T: 1.1,         // eine Böe: Ansage, dann Stoss (s)
      NACH_MAX: 5, NACH_V: 6.4, NACH_P: 5,
      NOTE: 10, WURF_MAX: 10,
      ...Z,
    };
    const H = K.TAKT_MS / 1000 / K.UNTER;
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    const wurzel = Math.sqrt;
    const betrag = (v) => (v < 0 ? -v : v);

    function figur(d, x, art) {
      const fuss = (s) => ({ x: x + s * K.SPREIZ, y: 0, vx: 0, vy: 0, an: true, t: 0, T: 0, x0: 0, x1: 0, s });
      return {
        d, art, m: art.m, mh: K.MH * art.m, ms: K.MS * art.m,
        hx: x, hy: K.STAND * 0.97 * art.gr, hu: 0, hv: 0,
        sx: x + d * 0.2, sy: K.STAND * art.gr + 0.58, su: 0, sv: 0,
        f: [fuss(-1), fuss(1)],
        n: 2, xi: x, stand: 1, last: 0,
        dir: 0, will: false, lupf: 0, pause: 0, lupfP: 0, lupfG: false, lupfR: 0, wurfR: 0, zielW: 0, nachW: 0, dw: 0, wackel: 0, fest: 0, mitte: 1, atem: 0, lose: false, zx: 0, zy: 0, qx: 0, qy: 0, lehn: 0, scharrt: false, platt: false, schlaff: 0, flug: 0, dreh: 0, hoch: 0, tief: 0, liegt: 0, wert: 0,
        ax: 0, ay: 0, bx: 0, by: 0,
      };
    }

    // Was die Muskeln eines Schwingers in diesem Teilschritt tun.
    function muskeln(S, F, O) {
      const A = F.art, h = H;
      let n = 0, a = 1e9, b = -1e9;
      for (const f of F.f) if (f.an) { n += 1; if (f.x < a) a = f.x; if (f.x > b) b = f.x; }
      F.n = n;
      const M = F.mh + F.ms;
      const cx = (F.mh * F.hx + F.ms * F.sx) / M, cv = (F.mh * F.hu + F.ms * F.su) / M;
      F.xi = cx + cv * K.XI;
      // Der Stand: 1 heisst fest auf beiden Füssen, 0 in der Luft oder am Kippen.
      let st = 0;
      if (n === 2) { const r = Math.min(F.xi - a, b - F.xi); st = clamp(0.62 + r / 0.28, 0, 1); } else if (n === 1) st = 0.3 * clamp(1 - betrag(F.xi - a) / 0.3, 0, 1);
      // Wer vergeblich lupft, steht einen Augenblick auf einem Bein.
      // Stemmt er sich gleich gegen den anderen, fängt er sich rascher.
      if (F.wackel > 0) { F.wackel -= F.dir * F.d > 0 ? h * 3.5 : h; st *= 0.25; }
      F.stand += (st - F.stand) * 0.09;
      // Kräfte
      let fhx = 0, fhy = -K.G * F.mh, fsx = 0, fsy = -K.G * F.ms;
      const wach = F.schlaff <= 0;
      if (F.lupf > 0) F.lupf -= h;
      if (F.pause > 0) F.pause -= h;
      if (F.atem > 0) F.atem -= h * 0.28;                  // vergebliche Lupfe kosten Atem
      const lu = F.lupf > 0;
      // Der Rumpf richtet sich auf (in der Luft fehlt der Halt dazu).
      const rx = (F.sx - F.hx) / K.RUMPF, ry = (F.sy - F.hy) / K.RUMPF;
      // Wer den anderen nicht hält, steht aufrecht und rappelt sich auch aus
      // dem Liegen wieder auf.
      const frei = S.griff < 0.4;
      if (wach && (n || (frei && F.hy < 1))) {
        let ts = F.d * K.LEHNE * A.lehne + F.dir * K.LEHNE_DIR + F.lehn;
        if (lu) ts = -F.d * 0.3 + F.dir * 0.2;
        else if (frei) ts = F.d * 0.14 + F.dir * 0.12;
        ts = clamp(ts, -0.8, 0.8);
        const tc = wurzel(1 - ts * ts);
        let err = ts * ry - tc * rx;                         // Sinus des fehlenden Winkels
        if (ts * rx + tc * ry < 0) err = err < 0 ? -1 : 1;
        const om = ((F.su - F.hu) * ry - (F.sv - F.hv) * rx) / K.RUMPF;
        const mom = clamp(K.AUF * err - K.AUF_D * om, -K.AUF_MAX, K.AUF_MAX) * F.m * (frei ? 1.7 : A.kraft * (n === 2 ? 1 : 0.6)) / K.RUMPF;
        fsx += mom * ry; fsy -= mom * rx; fhx -= mom * ry; fhy += mom * rx;
      }
      // Die Beine tragen.
      let last = 0;
      if (wach) {
        const L0 = (lu ? 0.92 : K.STAND * A.gr + 0.035 - F.tief * 0.14);
        for (const f of F.f) {
          if (!f.an) continue;
          const dx = F.hx - f.x, dy = F.hy - f.y, L = wurzel(dx * dx + dy * dy) || 1e-6;
          const vL = (F.hu * dx + F.hv * dy) / L;
          const kr = clamp(K.FEDER * F.m * (L0 - L) - K.DAEMPF * F.m * vL, 0, K.BEIN_MAX * F.m * A.kraft);
          fhx += (kr * dx) / L * 0.55; fhy += (kr * dy) / L; last += (kr * dy) / L;
        }
      }
      F.last += (last - F.last) * 0.25;
      // Drücken, ziehen oder über den Füssen bleiben: so viel, wie der Boden hergibt.
      if (wach && n) {
        const mid = (a + b) / 2;
        let dr = F.dir ? F.dir * K.DRUCK * A.druck * F.m : 0;
        const halt = (-K.HALT * (cx - mid) - K.HALT_D * cv) * F.m * (F.lose ? 0.25 : 1);
        if (frei) dr = dr * 0.55 - K.HALT_D * cv * F.m * 0.35 * (F.dir ? 1 : 0);
        dr += F.dir ? halt * 0.35 : halt;
        dr += S.wind * K.WIND * F.m;
        const grenze = K.MU * S.mu * F.last * (n === 2 ? 1 : 0.8);
        dr = clamp(dr, -grenze, grenze);
        const o = frei ? 0.52 : 0.6;
        fhx += dr * o; fsx += dr * (1 - o);
      }
      F.ax = fhx; F.ay = fhy; F.bx = fsx; F.by = fsy;
      // Der Lupf: an der Hüfte des anderen hinauf und in die Richtung des
      // Wurfs; das Gegengewicht tragen die eigenen Beine.
      if (lu && F.lupfP > 0 && O.flug < 0.16) {
        const Mo = O.mh + O.ms, R = F.lupfR;
        let kr = K.LUPF_A * Mo / 1.8 * F.lupfP;
        if (F.lupfG) {
          // Sitzt der Griff, kommt er auch hinauf: mit dem Tempo, das der Lupf wert ist.
          const vy = (O.mh * O.hv + O.ms * O.sv) / Mo, soll = K.LUPF_V + K.LUPF_W * F.lupfP;
          kr = clamp((soll - vy) / Math.max(F.lupf, 0.06) + K.G, 0, 120) * Mo;
        }
        O.zx += R * kr * 0.1; O.zy += kr * 0.66; O.qy += kr * 0.34; O.qx += R * kr * 0.1;
        // … und er dreht sich: über die Schulter oder rücklings.
        const m = -R * K.DREH * (O.mh + O.ms) / 1.8 * F.lupfP, ox = (O.sx - O.hx) / K.RUMPF, oy = (O.sy - O.hy) / K.RUMPF;
        O.qx -= m * oy; O.qy += m * ox; O.zx += m * oy; O.zy -= m * ox;
        F.ay -= Math.min(kr * 0.3, 40 * F.m);
      }
    }

    // Die Füsse setzen nach, damit der Schwerpunkt über ihnen bleibt.
    function fuesse(S, F) {
      const h = H, A = F.art;
      const [p, q] = F.f[0].x <= F.f[1].x ? F.f : [F.f[1], F.f[0]];
      let schwebt = false;
      for (const f of F.f) if (f.t > 0) schwebt = true;
      const wach = F.schlaff <= 0;
      const mitte = F.xi + F.d * 0.02;
      for (const f of F.f) {
        const s = f === p ? -1 : 1;
        const ziel = mitte + s * K.SPREIZ * A.breit;
        if (f.an) {
          const dx = F.hx - f.x, dy = F.hy - f.y;
          if (dx * dx + dy * dy > K.BEIN * K.BEIN * 1.03 || !wach) { f.an = false; f.t = 0; f.vx = F.hu; f.vy = F.hv; continue; }
          if (!schwebt && !F.scharrt && betrag(ziel - f.x) > (F.lupf > 0 ? 0.34 : 0.13)) {
            const andere = f === p ? q : p;
            const zA = mitte - s * K.SPREIZ * A.breit;
            if (betrag(ziel - f.x) >= betrag(zA - andere.x) - 1e-9 && andere.an) {
              f.an = false; f.t = 1e-6; f.T = A.schritt; f.x0 = f.x; f.x1 = ziel; schwebt = true;
              S.ereignis.push({ art: "schritt", d: F.d, x: f.x });
            }
          }
        } else if (f.t > 0) {
          f.t += h;
          const k = clamp(f.t / f.T, 0, 1);
          f.x1 += (ziel - f.x1) * 0.12;
          const kk = k * k * (3 - 2 * k);
          const nx = f.x0 + (f.x1 - f.x0) * kk;
          f.vx = (nx - f.x) / h; f.x = nx;
          const grund = F.hy > K.BEIN ? F.hy - K.BEIN * 0.96 : 0;
          f.y = Math.max(grund, 0.5 * k * (1 - k));
          if (!wach) f.t = 0;
          else if (k >= 1 && grund <= 0) { f.an = true; f.t = 0; f.y = 0; f.vx = 0; f.vy = 0; S.ereignis.push({ art: "tritt", d: F.d, x: f.x }); }
        } else {
          // Er baumelt: an der Hüfte, in der Verlängerung des Rumpfs.
          const rx = (F.sx - F.hx) / K.RUMPF, ry = (F.sy - F.hy) / K.RUMPF;
          const zx = F.hx - rx * 0.7 + ry * f.s * 0.17 * 1, zy = F.hy - ry * 0.7 - rx * f.s * 0.17;
          f.vx += (zx - f.x) * 90 * h - (f.vx - F.hu) * 7 * h; f.vy += ((zy - f.y) * 90 - K.G * 0.6) * h - (f.vy - F.hv) * 7 * h;
          f.x += f.vx * h; f.y += f.vy * h;
          const dx = f.x - F.hx, dy = f.y - F.hy, L = wurzel(dx * dx + dy * dy) || 1e-6;
          if (L > K.BEIN * 0.98) { const g = (K.BEIN * 0.98) / L; f.x = F.hx + dx * g; f.y = F.hy + dy * g; }
          if (f.y < 0.03) { f.y = 0.03; if (f.vy < 0) f.vy = 0; f.vx *= 0.9; }
          if (wach && !schwebt && F.hy < K.BEIN * 1.02 && F.hv < 0.6) { f.t = 1e-6; f.T = 0.12; f.x0 = f.x; f.x1 = ziel; schwebt = true; }
        }
      }
    }

    // Abstand zweier Punkte in [lo, hi] bringen (w: 1 / Masse).
    const P = new Float64Array(8);         // Hüfte und Nacken beider: hx, hy, sx, sy
    const W = new Float64Array(4);
    function abstand(i, j, lo, hi, steif) {
      const a = i * 2, b = j * 2;
      const dx = P[b] - P[a], dy = P[b + 1] - P[a + 1];
      const L = wurzel(dx * dx + dy * dy) || 1e-6;
      const z = L < lo ? Math.min(lo, L + 0.012) : L > hi ? Math.max(hi, L - 0.05) : L;
      if (z === L) return;
      const k = ((L - z) / L) * steif / (W[i] + W[j]);
      P[a] += dx * k * W[i]; P[a + 1] += dy * k * W[i];
      P[b] -= dx * k * W[j]; P[b + 1] -= dy * k * W[j];
    }

    // Im Flug dreht er so weit, dass er auf dem Rücken landet – wenn die Zeit
    // dafür reicht. Sonst landet er, wie es kommt.
    const s0 = (F) => { let w = -F.wurfR * F.nachW; while (w > 6.283) w -= 6.283; while (w < 0) w += 6.283; return w; };
    function drehen(F, h) {
      const M = F.mh + F.ms, y = (F.mh * F.hy + F.ms * F.sy) / M, v = (F.mh * F.hv + F.ms * F.sv) / M;
      const q = v * v + 2 * K.G * Math.max(0, y - 0.3), T = (v + wurzel(q > 0 ? q : 0)) / K.G;
      if (T < 0.06) return;
      const rx = (F.sx - F.hx) / K.RUMPF, ry = (F.sy - F.hy) / K.RUMPF;
      const om = ((F.sv - F.hv) * rx - (F.su - F.hu) * ry) / K.RUMPF;       // gegen den Uhrzeiger
      if (!F.zielW) {
        // Wie weit ist es bis auf den Rücken? Ist viel Zeit, dann einmal mehr herum.
        let w = F.wurfR * F.d > 0 ? 4.35 : 1.95;
        // Beim zweiten Mal zählt, wie er gerade liegt.
        if (F.nachW) { w -= s0(F); while (w < 1.2) w += 6.283; }
        while ((w + 6.283) / T < K.DREH_MAX * 0.86) w += 6.283;
        if (w / T > K.DREH_MAX) w = -1;
        F.zielW = w;
      }
      if (F.zielW < 0) return;
      const s = -F.wurfR, rest = F.zielW - s * (F.dreh - F.nachW);
      const soll = s * clamp(rest / T, 0, K.DREH_MAX + 1);
      const da = clamp((soll - om) * 0.12, -0.9, 0.9) * K.RUMPF;
      // Um den eigenen Schwerpunkt: der Nacken mehr, die Hüfte weniger.
      const a = F.mh / M, b = F.ms / M;
      F.su -= da * ry * a; F.sv += da * rx * a; F.hu += da * ry * b; F.hv -= da * rx * b;
    }

    function unterschritt(S) {
      const h = H, A = S.ich, B = S.er;
      A.zx = 0; A.zy = 0; B.zx = 0; B.zy = 0; A.qx = 0; A.qy = 0; B.qx = 0; B.qy = 0;
      muskeln(S, A, B); muskeln(S, B, A);
      for (const F of S.beide) {
        const i = F === A ? 0 : 4;
        F.hu += ((F.ax + F.zx) / F.mh) * h; F.hv += ((F.ay + F.zy) / F.mh) * h;
        F.su += ((F.bx + F.qx) / F.ms) * h; F.sv += ((F.by + F.qy) / F.ms) * h;
        if (F.flug > 0) drehen(F, h);
        P[i] = F.hx + F.hu * h; P[i + 1] = F.hy + F.hv * h;
        P[i + 2] = F.sx + F.su * h; P[i + 3] = F.sy + F.sv * h;
      }
      W[0] = 1 / A.mh; W[1] = 1 / A.ms; W[2] = 1 / B.mh; W[3] = 1 / B.ms;
      const flug = A.flug > 0 || B.flug > 0, g = S.griff, hi = K.GRIFF_B + (1 - g) * 2.4, lo = K.GRIFF_A * g;
      const liegt = A.liegt > 0 || B.liegt > 0;
      for (let k = 0; k < 10; k += 1) {
        abstand(0, 1, K.RUMPF, K.RUMPF, 1);
        abstand(2, 3, K.RUMPF, K.RUMPF, 1);
        if (flug) {
          // Wer fliegt, lässt los; wer wirft, hält ihn mit einer Hand am Gurt, solange es hinaufgeht.
          if (B.flug > 0 && B.hv > 0 && !S.nach) abstand(1, 2, 0.35, K.GRIFF_FLUG, 0.4);
          if (A.flug > 0 && A.hv > 0) abstand(3, 0, 0.35, K.GRIFF_FLUG, 0.4);
        } else if (g > 0) {
          abstand(1, 2, lo, hi, 0.5 * g); abstand(3, 0, lo, hi, 0.5 * g);
          if (!liegt) { abstand(1, 3, K.BRUST * g, 99, 0.6); abstand(0, 2, K.HUEFTE * g, 99, 0.6); }
        }
        for (let i = 0; i < 8; i += 2) { const r = i % 4 ? 0.17 : 0.15; if (P[i + 1] < r) P[i + 1] = r; }
      }
      for (const F of S.beide) {
        const i = F === A ? 0 : 4;
        const rx = F.sx - F.hx, ry = F.sy - F.hy;
        let hu = (P[i] - F.hx) / h, hv = (P[i + 1] - F.hy) / h, su = (P[i + 2] - F.sx) / h, sv = (P[i + 3] - F.sy) / h;
        // Sägemehl bremst, was darin liegt.
        if (P[i + 1] < 0.16) hu *= 0.93;
        if (P[i + 3] < 0.18) su *= 0.93;
        // Kein Glied wird je schneller als ein Mensch fliegt.
        F.hu = clamp(hu * 0.9995, -9, 9); F.hv = clamp(hv, -11, 9); F.su = clamp(su * 0.9995, -9, 9); F.sv = clamp(sv, -11, 9);
        F.hx = P[i]; F.hy = P[i + 1]; F.sx = P[i + 2]; F.sy = P[i + 3];
        const nx = F.sx - F.hx, ny = F.sy - F.hy;
        F.dw += (rx * ny - ry * nx) / (K.RUMPF * K.RUMPF);
        fuesse(S, F);
      }
    }

    // Ein Lupf, in Richtung R (-1 links, 1 rechts). Gibt zurück, wie viel davon ankommt.
    function lupfWert(F, O, R) {
      const v = (O.mh * O.hu + O.ms * O.su) / (O.mh + O.ms);
      const stand = O.wackel > 0 && O.art !== ICH ? O.stand : Math.max(O.stand, O.fest);
      const mit = 0.7 + 0.56 * clamp((v * R) / 1.4, -1, 1);
      return (1 - K.LUPF_HALT * clamp(stand * 1.15, 0, 1) * O.art.halt) * mit * (F.art === ICH ? (0.6 + 0.4 * F.stand) * (1 - 0.18 * Math.max(0, F.atem - 0.4)) : 0.92) * F.art.lupf;
    }
    function lupfen(S, F, O, R, konter = false) {
      if (F.pause > 0 || F.lupf > 0 || F.schlaff > 0 || O.flug > 0 || F.flug > 0 || !F.n || S.griff < 0.6) return false;
      // Wer gerade selbst ausgehoben wird, hat keinen Halt mehr.
      if (O.lupf > 0 && O.lupfP > K.LUPF_MIN * 0.9) return false;
      const p = lupfWert(F, O, R);
      const gut = p > K.LUPF_MIN;
      F.lupf = K.LUPF_T; F.pause = K.LUPF_PAUSE + K.LUPF_T;
      F.lupfG = gut; F.lupfR = R; F.lupfP = gut ? 0.55 + clamp(p - K.LUPF_MIN, 0, 0.6) * 1.35 : p * 0.22;
      if (!gut) { F.pause += 0.25; F.wackel = konter ? 0.3 : 0.75; F.atem = Math.min(3, F.atem + 1); }
      S.ereignis.push({ art: "lupf", d: F.d, p, gut });
      return gut;
    }

    // Einmal je Schritt: Wer fliegt, wer liegt?
    function lagen(S, h) {
      for (const F of S.beide) {
        const O = F === S.ich ? S.er : S.ich;
        if (F.schlaff > 0) F.schlaff -= h;
        const ry = (F.sy - F.hy) / K.RUMPF, rx = (F.sx - F.hx) / K.RUMPF;
        if (F.flug > 0) {
          F.flug += h; F.schlaff = Math.max(F.schlaff, 0.2);
          F.dreh += F.dw; F.dw = 0;
          F.hoch = Math.max(F.hoch, F.hy, F.sy);
          if (F.flug > 0.1 && F.hv < 0) S.griff = Math.max(0, S.griff - h * 9);
          if (F.flug > 0.12 && Math.min(F.hy, F.sy) < 0.24) {
            S.ereignis.push({ art: "aufprall", d: F.d, x: (F.hx + F.sx) / 2, v: Math.max(-F.hv, -F.sv, 0) });
            F.flug = 0; F.schlaff = 0.4; F.zielW = 0;
          } else if (F.flug > 0.12 && F.hv <= 0 && F.hy < K.BEIN && ry > 0.75) { F.flug = 0; F.schlaff = 0; F.zielW = 0; }
        } else if (O.flug <= 0 && !F.f[0].an && !F.f[1].an && O.lupf > 0 && O.lupfP > K.LUPF_MIN && F.hy > 0.92) {
          F.flug = h; F.schlaff = 0.2; F.dreh = 0; F.dw = 0; F.hoch = F.hy; F.wurfR = O.lupfR; F.zielW = 0; F.nachW = 0;
          S.ereignis.push({ art: "flug", d: F.d });
        } else F.dw = 0;
        F.liegt = F.sy < 0.45 ? F.liegt + h : 0;
        // Auf dem Rücken: Der Nacken liegt, und die Brust schaut nach oben.
        F.platt = F.sy < 0.24 && F.hy < 0.75 && -F.d * rx > 0.25 && ry < 0.35;
      }
    }

    // -------------------------------------------------------------------------
    // Die Gegner: Körper und Angriffe
    // -------------------------------------------------------------------------
    // m: Masse, gr: Beinlänge, kraft: Muskeln, druck: wie stark er schiebt,
    // lupf: wie stark er lupft, halt: wie fest er steht, breit/schritt: seine
    // Füsse, reakt: wann er sich gegen deinen Druck stemmt (s), gegen: wie
    // stark, warte: Pause zwischen den Angriffen (s), ansage: so lange kündigt
    // er an (nie unter 0,7 s), konter: so schnell straft er einen zu frühen
    // Lupf (s, 0: nie), plan: seine Angriffe der Reihe nach.
    const GEGNER = {
      lehrling: { block: 0.75, ruhe: 0.9, fest: 0.1, m: 0.8, gr: 0.96, kraft: 0.75, druck: 0.62, lupf: 0.82, halt: 0.86, breit: 0.85, schritt: 0.21, reakt: 0.3, gegen: 0.5, warte: 2.3, ansage: 1.15, konter: 0.62, lang: 0.5, plan: ["stoss", "zug"] },
      metzger: { block: 0.72, ruhe: 0.6, fest: 0.54, m: 1.5, gr: 0.95, kraft: 1.1, druck: 0.98, lupf: 0.9, halt: 1.04, breit: 1.2, schritt: 0.22, reakt: 0.46, gegen: 0.75, warte: 2, ansage: 1.3, konter: 0.7, lang: 0.56, plan: ["stoss"] },
      senn: { block: 0.72, ruhe: 0.6, fest: 0.56, m: 1.15, gr: 1, kraft: 1, druck: 0.95, lupf: 0.95, halt: 0.98, breit: 1, schritt: 0.18, reakt: 0.36, gegen: 0.7, warte: 1.5, ansage: 1.15, konter: 0.6, lang: 0.52, plan: ["zug"] },
      langer: { block: 0.7, ruhe: 0.6, fest: 0.55, m: 1.05, gr: 1.2, kraft: 0.85, druck: 0.9, lupf: 1.15, halt: 0.9, breit: 0.95, schritt: 0.22, reakt: 0.52, gegen: 0.7, warte: 1.35, ansage: 1.1, konter: 0.56, lang: 0.5, plan: ["hebel", "stoss", "hebel", "zug"] },
      turner: { block: 0.68, ruhe: 0.6, fest: 0.58, m: 0.85, gr: 0.94, kraft: 1.05, druck: 1, lupf: 0.95, halt: 0.95, breit: 0.95, schritt: 0.13, reakt: 0.17, gegen: 0.8, warte: 1.15, ansage: 0.95, konter: 0.46, lang: 0.3, plan: ["sprung", "zug", "sprung", "stoss"] },
      zwilling: { block: 0.66, ruhe: 0.6, fest: 0.62, m: 0.95, gr: 0.98, kraft: 1, druck: 1, lupf: 0.95, halt: 0.96, breit: 1, schritt: 0.16, reakt: 0.26, gegen: 0.8, warte: 1.05, ansage: 0.9, konter: 0.42, lang: 0.4, plan: ["stoss", "zug"] },
      boeser: { block: 0.6, ruhe: 0.2, fest: 0.72, m: 1.45, gr: 1.05, kraft: 1.2, druck: 1.1, lupf: 1.12, halt: 1.06, breit: 1.15, schritt: 0.15, reakt: 0.36, gegen: 0.95, warte: 1.15, ansage: 0.9, konter: 0.4, lang: 0.34, plan: ["finte", "stoss", "zug", "finte", "hebel"] },
      muni: { block: 0.6, ruhe: 0.2, fest: 0.7, m: 2.1, gr: 1.02, kraft: 1.3, druck: 1.12, lupf: 1, halt: 1.08, breit: 1.25, schritt: 0.2, reakt: 0.55, gegen: 0.9, warte: 1.2, ansage: 1.05, konter: 0.52, lang: 0.42, plan: ["stoss", "stoss", "hebel"], leben: 2 },
    };
    for (const k in GEGNER) { const A = GEGNER[k]; A.art = k; A.lehne = A.lehne || 1; A.leben = A.leben || 1; }
    const ICH = { art: "ich", fest: 0, m: 1, gr: 1, kraft: 1.2, druck: 1, lupf: 1, halt: 1, lehne: 1, breit: 1, schritt: 0.15, leben: 1 };
    // Die ersten zehn Gänge sind immer dieselben, danach mischt die Saat.
    const FOLGE = ["lehrling", "metzger", "senn", "langer", "turner", "zwilling", "zwilling", "boeser", "muni"];
    const SPAETER = ["metzger", "senn", "langer", "turner", "zwilling", "boeser", "muni"];
    // Das Wetter zu den Gängen: Morgen, Mittag, Föhn, Gewitter, Abendrot.
    const wetterBei = (g) => (g < 2 ? "morgen" : g < 4 ? "mittag" : g < 6 ? "foehn" : g < 8 ? "gewitter" : g < 11 ? "abend" : ["foehn", "gewitter", "abend"][Math.floor((g - 11) / 2) % 3]);

    // Zwei eigene Folgen aus der Saat: eine für die Gegner, eine für alles, was
    // im Kampf gewürfelt wird. So verschiebt ein Blick voraus nichts.
    function folge(rnd) {
      let a = Math.floor(rnd() * 4294967296) | 0;
      return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }
    function neueWelt(rnd) { const wer = folge(rnd), kampf = folge(rnd); return { wer, rnd: kampf, gaenge: [], topf: [] }; }
    function gangBei(W, i) {
      while (W.gaenge.length <= i) {
        const g = W.gaenge.length;
        let art = FOLGE[g];
        if (!art) {
          if (!W.topf.length) W.topf = SPAETER.slice();
          art = W.topf.splice(Math.floor(W.wer() * W.topf.length), 1)[0];
        }
        const doppel = art === "zwilling" && (g < FOLGE.length ? FOLGE[g - 1] === "zwilling" : W.gaenge[g - 1].art === "zwilling" && !W.gaenge[g - 1].doppel);
        // Nach einem Zwilling kommt immer der andere.
        if (art === "zwilling" && !doppel && g >= FOLGE.length) W.topf.push("zwilling*");
        W.gaenge.push({ art, doppel, ab: Math.floor(W.wer() * 4), boe: W.wer() * 2 });
        if (W.topf.length && W.topf[W.topf.length - 1] === "zwilling*") {
          W.topf.pop();
          W.gaenge.push({ art: "zwilling", doppel: true, ab: Math.floor(W.wer() * 4), boe: W.wer() * 2 });
        }
      }
      return W.gaenge[i];
    }
    // Mit jedem Gang werden alle etwas schneller und fester.
    function gegnerBauen(S, i) {
      const G0 = gangBei(S.W, i), A = GEGNER[G0.art];
      const W0 = i < FOLGE.length ? 0.5 : G0.boe / 2;           // später ist jeder ein wenig anders
      const q = clamp((i - 1) / 9, 0, 1), spaet = Math.max(0, i - 9);
      const B = Object.assign({}, A);
      B.warte = Math.max(0.35, A.warte * (1 - 0.3 * q) - 0.05 * spaet);
      B.ansage = Math.max(0.7, A.ansage * (1 - 0.1 * q) - 0.02 * spaet);
      B.druck = A.druck * (1 + 0.06 * q + 0.03 * spaet);
      B.lupf = A.lupf * (1 + 0.06 * q + 0.03 * spaet);
      B.halt = A.halt * (1 + 0.015 * spaet);
      B.fest = Math.min(0.9, A.fest + 0.03 * spaet);
      B.block = Math.max(0.3, A.block - 0.03 * spaet);
      B.reakt = Math.max(0.1, A.reakt * (0.85 + 0.3 * W0) * (1 - 0.02 * spaet));
      if (B.konter) B.konter = Math.max(0.16, B.konter * (1 - 0.03 * spaet));
      const F = figur(-1, S.ich.hx + K.KOMMT, B);
      F.leben = B.leben; F.doppel = G0.doppel;
      return F;
    }

    function neuerLauf(W) {
      const ich = figur(1, -0.42, ICH);
      const S = {
        W, tick: 0, ms: 0, gang: 0, ph: "griff", pt: 0, griff: 0, sucht: 0, mu: 1, wind: 0, boe: { t: -1.2, R: 0 }, lupe: 0, schutz: 0, will: 0, nochmal: 0, beideVorhin: false, nach: 0,
        ich, er: null, beide: null, alt: null, altX: 0,
        punkte: 0, siege: 0, wuerfe: 0, best: 0,
        ki: { ph: "warten", t: 0, nr: 0, art: "", R: 0, konter: 0, w: 0, gegen: 0, seit: 0, vorDir: 0, vorT: 0, stolper: 0, halt: 0, haltR: 0 },
        letzte: 0, letzteT: 0, beideVor: false,
        aus: false, grund: "", ereignis: [], wurf: null,
      };
      S.er = gegnerBauen(S, 0);
      S.er.hx = 0.75; S.er.sx = 0.55; S.er.f[0].x = 0.54; S.er.f[1].x = 0.96;
      S.beide = [S.ich, S.er];
      wetterSetzen(S);
      kiNeu(S, true);
      return S;
    }
    // Föhn: Eine Böe kündigt sich an (Fahnen, Hüte, Staub) und drückt dann beide.
    function boeen(S, h) {
      const B = S.boe;
      if (S.wetter !== "foehn" || S.ph !== "kampf") { B.t = -1.2; S.wind *= 0.9; return; }
      B.t += h;
      if (B.t >= 0 && !B.R) { B.R = S.W.rnd() < 0.5 ? -1 : 1; S.ereignis.push({ art: "boe", R: B.R }); }
      const an = B.t > K.BOE_A && B.t < K.BOE_A + K.BOE_T;
      S.wind += ((an ? B.R : 0) - S.wind) * 0.12;
      if (B.t > K.BOE_A + K.BOE_T) { B.t = -1.6 - 1.6 * S.W.rnd(); B.R = 0; }
    }
    function wetterSetzen(S) {
      const w = wetterBei(S.gang);
      if (w !== S.wetter) { S.wetter = w; S.ereignis.push({ art: "wetter", w }); }
      S.mu = w === "gewitter" ? 0.62 : 1;
    }

    // -------------------------------------------------------------------------
    // Was der Gegner im Sinn hat
    // -------------------------------------------------------------------------
    function kiNeu(S, erstes) {
      const I = S.ki, A = S.er.art;
      I.ph = "warten"; I.t = 0; I.konter = 0;
      I.w = A.warte * (0.8 + 0.4 * S.W.rnd()) * (erstes ? (S.gang === 0 ? 1.3 : 0.8) : 1);
      S.er.scharrt = false;
    }
    function ki(S, h) {
      const I = S.ki, E = S.er, F = S.ich, A = E.art;
      I.t += h;
      E.lehn = 0; E.tief += ((I.ph === "ansage" ? 1 : 0) - E.tief) * 0.12;
      E.scharrt = false; I.zittern = 0;
      // Die Ruhe des Gegners: Wer ihn wiegt und umkehrt, während er sich gerade
      // dagegenstemmt, lässt ihn ins Leere laufen – dann stolpert er.
      E.mitte = Math.min(1, E.mitte + h * 0.4);
      if (S.griff < 1 || S.pt < 0.15) { I.vorDir = 0; I.vorT = 0; I.gegen = 0; I.gegenZiel = 0; }
      I.vorT += h;
      if (F.dir && F.dir !== I.vorDir) {
        if (I.vorDir && I.vorT > 0.16 && E.dir * F.dir > 0.2 && I.ph === "warten" && I.stolper <= 0) {
          E.mitte = Math.max(0, E.mitte - 0.5); I.stolper = 0.25;
          const ganz = E.mitte <= A.ruhe;
          if (ganz) { E.wackel = 0.62; E.mitte = 0.3; }
          S.ereignis.push({ art: "stolpern", d: E.d, x: E.hx, ganz });
        }
        I.vorDir = F.dir; I.vorT = 0;
      }
      if (I.stolper > 0) I.stolper -= h;
      E.dir = 0;
      // Wer sich genau gegen seinen Angriff stemmt, steht fest – je später der
      // Gang, desto weniger.
      I.halt = F.dir && F.dir === I.haltR ? I.halt + h : 0; I.haltR = F.dir;
      // Wer endlos in eine Richtung hält, wird müde: Dann hilft es nicht mehr.
      const frisch = clamp((3 - I.halt) / 1.1, 0, 1);
      const stemmt = F.dir && I.ph === "angriff" && F.dir * I.R < 0 ;
      const faengt = I.konter > 0 && F.dir * F.d > 0;       // … oder sich nach einem Fehlgriff sofort fängt
      F.fest += ((stemmt ? A.block * frisch : faengt ? clamp(1.25 - 0.45 * F.atem, 0, 0.8) : 0) - F.fest) * 0.18;
      F.lose = I.ph === "angriff" && !F.dir;
      E.fest = A.fest * E.mitte * (I.ph === "angriff" || I.ph === "erholen" ? 0.25 : I.ph === "luege" ? 1.35 : 1);
      // Ausgehoben: Sein Angriff ist vorbei.
      if (F.lupf > 0 && F.lupfG) { if (I.ph !== "warten") kiNeu(S, false); I.konter = 0; I.gegen = 0; return; }
      if (E.schlaff > 0 || E.flug > 0 || E.liegt > 0.2) { if (I.ph !== "warten") kiNeu(S, false); return; }
      const zu = F.hx < E.hx ? -1 : 1;           // wo steht der Spieler
      // Ein zu früher Lupf des Spielers wird gestraft.
      if (I.konter > 0) {
        I.konter -= h; E.tief += (0.7 - E.tief) * 0.1;
        E.dir = I.konter < 0.12 ? I.R : 0;
        if (I.konter <= 0) { I.konter = 0; lupfen(S, E, F, I.R, true); kiNeu(S, false); }
        return;
      }
      if (I.ph === "warten") {
        // Er stemmt sich gegen das, was der Spieler tut – mit Verspätung.
        const v = (E.hu * E.mh + E.su * E.ms) / (E.mh + E.ms);
        const soll = v > 0.32 ? -1 : v < -0.32 ? 1 : 0;
        if (soll !== I.gegenZiel) { I.gegenZiel = soll; I.seit = 0; }
        I.seit += h;
        if (I.seit > A.reakt) I.gegen = I.gegenZiel;
        E.dir = I.gegen * A.gegen;
        if (I.t > I.w && S.griff > 0.9) {
          I.art = A.plan[(I.nr + S.W.gaenge[S.gang].ab * (S.gang < FOLGE.length ? 0 : 1)) % A.plan.length]; I.nr += 1;
          I.ph = "ansage"; I.t = 0; I.gegen = 0; I.gegenZiel = 0;
          I.R = I.art === "zug" ? -zu : zu;
          S.ereignis.push({ art: "ansage", was: I.art, R: I.R });
        }
      } else if (I.ph === "ansage") {
        // Er senkt die Hüfte und scharrt: Dabei steht er schlechter.
        E.scharrt = true;
        E.lehn = I.art === "zug" ? -zu * 0.22 : zu * 0.16;
        const dauer = I.art === "finte" ? A.ansage * 0.62 : A.ansage;
        if (I.t > dauer) {
          I.t = 0;
          if (I.art === "finte" && !I.fintig) { I.fintig = true; I.ph = "luege"; } else { I.fintig = false; I.ph = "angriff"; S.ereignis.push({ art: "angriff", was: I.art, R: I.R }); }
        }
      } else if (I.ph === "luege") {
        // Der Böse tut nur so: Er steht einen Augenblick wie ein Fels.
        E.lehn = -zu * 0.1;
        if (I.t > 0.42) { I.ph = "ansage"; I.t = A.ansage * 0.3; I.art = "stoss"; I.R = zu; }
      } else if (I.ph === "angriff") {
        // Er drückt oder zieht, bis du schlecht stehst, dann lupft er – oder
        // eben zuletzt doch, und dann vergeblich.
        const lang = I.art === "hebel" ? A.lang * 0.7 : A.lang;
        E.dir = I.R * (I.art === "hebel" ? 0.9 : 1.6);
        // Im Angriff gibt er seinen Stand preis: Das ist der Augenblick.
        E.stand = Math.min(E.stand, Math.max(0, 1 - I.t * 5));
        if (I.art === "sprung" && I.t < h * 1.5 && E.n) { E.hv += 3.4; E.sv += 3.6; E.hu += zu * 1.5; E.su += zu * 2.1; for (const f of E.f) { f.an = false; f.t = 0; f.vy = 3; } }
        if (E.n && I.t > lang && (I.t > lang + 0.22 || lupfWert(E, F, I.R) > 0.44)) {
          lupfen(S, E, F, I.R);
          I.ph = "erholen"; I.t = 0;
        } else if (I.t > 1) { I.ph = "erholen"; I.t = 0; }
      } else if (I.ph === "erholen") {
        E.dir = I.t < 0.25 ? I.R * 0.8 : 0;
        if (I.t > 0.75) kiNeu(S, false);
      }
    }

    // -------------------------------------------------------------------------
    // Ein Schritt: l, r – was der Spieler hält. Beide zugleich: Lupf.
    // -------------------------------------------------------------------------
    function wurfPunkte(F) {
      // Flughöhe (ab der Schulterhöhe) und Drehung.
      const d = betrag(F.dreh) / 6.283;
      return clamp(Math.round(clamp((F.hoch - 2.3) * 9, 0, 6.5) + clamp((d - 0.2) * 4.6, 0, 4.4)), 1, K.WURF_MAX);
    }
    function schritt(S, l, r) {
      if (S.aus) return;
      const h = K.TAKT_MS / 1000, I = S.ich, E = S.er;
      S.tick += 1; S.ms += K.TAKT_MS; S.pt += h;
      // Die Eingabe
      const beide = l && r;
      if (l !== r) { S.letzte = l ? -1 : 1; S.letzteT = 0; } else S.letzteT += h;
      I.dir = l !== r ? (l ? -1 : 1) * (S.ph === "kampf" ? (S.griff > 0.5 ? 1 : 0.4) : S.ph === "griff" ? 0.3 : 0) : 0;
      // Ein Lupf, der gerade nicht geht (beide Füsse in der Luft), wartet kurz.
      if (S.ph === "kampf" && beide && !S.beideVor) S.will = 0.2;
      S.will -= h;
      if (S.ph === "kampf" && S.will > 0 && I.n && I.pause <= 0 && I.lupf <= 0) {
        S.will = 0;
        // Der Wurf geht dorthin, wohin der andere ohnehin schon fällt.
        const R = lupfWert(I, E, 1) > lupfWert(I, E, -1) ? 1 : -1;
        const gut = lupfen(S, I, E, R);
        if (!gut && I.lupf > 0 && E.art.konter && S.ki.konter <= 0 && E.schlaff <= 0) { S.ki.konter = E.art.konter; S.ki.R = I.hx < E.hx ? -1 : 1; }
      }
      S.beideVor = beide;
      boeen(S, h);
      if (S.ph === "wechsel" && S.pt < 0.9) {
        // Hin zum Verlierer, ihm das Sägemehl abwischen.
        const zuIhm = S.altX - I.hx;
        I.d = zuIhm < 0 ? -1 : 1;
        if (betrag(zuIhm) > 0.72 && S.pt < 0.8) I.dir = I.d;
      }
      if (S.ph === "kampf") ki(S, h); else { E.dir = 0; E.tief *= 0.9; E.scharrt = false; }
      // Nach einem Wurf ohne Ende: wieder zueinander, wieder greifen.
      if (S.ph === "griff" || (S.ph === "kampf" && (S.griff < 1 || I.liegt > 0.05 || E.liegt > 0.05))) {
        const frei = I.flug <= 0 && E.flug <= 0 && I.schlaff <= 0 && E.schlaff <= 0 && I.liegt <= 0 && E.liegt <= 0;
        const ab = E.hx - I.hx, s = betrag(ab) < 0.3 && S.sucht < 1 ? I.d : ab < 0 ? -1 : 1;
        if (frei) {
          I.d = s; E.d = -s;
          if (ab * s > 0.95) { const eil = S.pt > 0.7 && ab * s > 1.5; if (!I.dir || eil) I.dir = s * (eil ? 0.9 : 0.5); E.dir = -s * (eil ? 1.35 : S.ph === "griff" ? 1 : 0.8); }
          // Zu nah, um zu greifen: einen halben Schritt auseinander.
          else if (ab * s < 0.55) { I.hu -= s * 0.09; I.su -= s * 0.09; E.hu += s * 0.09; E.su += s * 0.09; }
          // Dauert es zu lange (gebückt am Rand), greifen sie eben so.
          S.sucht += h;
          if (ab * s < 1.25 && ab * s > 0.3 && ((I.sy - I.hy > 0.45 && E.sy - E.hy > 0.45) || S.sucht > 1.8)) S.griff = Math.min(1, S.griff + h * 4.2);
        } else if (I.liegt > 0.05 || E.liegt > 0.05) S.griff = Math.max(0, S.griff - h * 8);
        if (S.griff >= 1) S.sucht = 0;
        if (S.ph === "griff" && S.griff >= 1) { S.ph = "kampf"; S.pt = 0; S.ereignis.push({ art: "gang", nr: S.gang }); }
      }
      // Wer unter dem Fallenden steht und genau dann noch einmal lupft, wenn er
      // auf Brusthöhe herunterkommt, wirft ihn gleich noch einmal hinauf.
      if (beide && !S.beideVorhin) S.nochmal = 0.13;
      S.nochmal -= h; S.beideVorhin = beide;
      if (S.nochmal > 0 && S.ph === "kampf" && E.flug > 0.25 && E.hv < -0.5 && I.n && I.flug <= 0 && S.nach < K.NACH_MAX) {
        const ex = (E.hx + E.sx) / 2 - (I.hx + I.sx) / 2, ey = (E.hy + E.sy) / 2;
        if (betrag(ex) < 0.72 && ey > 0.8 && ey < 1.75) {
          const v = K.NACH_V + 0.35 * S.nach, dv = v - (E.mh * E.hv + E.ms * E.sv) / (E.mh + E.ms);
          E.hv += dv; E.sv += dv; E.hu = E.hu * 0.3 - ex * 0.6; E.su = E.su * 0.3 - ex * 0.6;
          E.zielW = 0; E.nachW = E.dreh; E.flug = 0.12;
          I.lupf = 0.2; I.lupfP = 0; I.lupfG = false; I.pause = 0.2; S.nach += 1; S.nochmal = 0;
          S.ereignis.push({ art: "nachlupf", x: E.hx, y: ey, n: S.nach });
        }
      }
      // Am Rand des Sägemehls liegt es hoch: Weiter hinaus geht es nicht.
      for (const F of S.beide) if (F.flug <= 0) {
        const u = F.hx > K.RING ? F.hx - K.RING : F.hx < -K.RING ? F.hx + K.RING : 0;
        if (u) { F.hu -= u * 0.6; F.su -= u * 0.6; }
      }
      // Die Lupe: Ein grosser Wurf läuft in der Luft halb so schnell.
      const G0 = E.flug > 0 ? E : I.flug > 0 ? I : null;
      const lupe = G0 && G0.flug > 0.1 && G0.flug < 0.62 && G0.hoch > 1.7;
      const n = lupe ? 1 : K.UNTER;
      S.lupe += ((lupe ? 1 : 0) - S.lupe) * 0.2;
      for (let k = 0; k < n; k += 1) unterschritt(S);
      if (S.ph === "kampf" || S.ph === "griff" || S.ph === "platt") lagen(S, n * H);
      if (S.ph === "kampf") {
        // Wer den anderen in der Luft hat, darf dabei selbst umfallen.
        S.schutz = E.flug > 0 ? 0.3 : Math.max(0, S.schutz - h);
        // Wer gerade selbst durch die Luft fliegt, gewinnt nicht, weil der andere
        // beim Wurf mit hinfällt – erst muss er wieder unten sein.
        if (E.platt && I.flug <= 0) gewonnen(S); else if (I.platt && S.schutz <= 0) { S.ph = "platt"; S.pt = 0; S.aus = true; S.grund = E.art.art; S.ereignis.push({ art: "verloren", x: I.hx }); }
      } else if (S.ph === "platt") {
        if (!S.muniAuf) E.schlaff = 1;
        if (S.pt > (S.muniAuf ? 0.6 : K.PLATT_T)) {
          if (S.muniAuf) { S.muniAuf = false; S.ph = "griff"; S.pt = 0; E.schlaff = 0; E.liegt = 0; } else {
            S.gang += 1; S.alt = E; S.altX = E.hx; S.ph = "wechsel"; S.pt = 0; S.griff = 0;
            wetterSetzen(S);
            S.ereignis.push({ art: "wechsel", nr: S.gang });
          }
        }
      } else if (S.ph === "wechsel") {
        const doppel = gangBei(S.W, S.gang).doppel;
        if (S.pt > (doppel ? 0.1 : K.WECHSEL_T)) {
          S.er = gegnerBauen(S, S.gang); S.beide = [I, S.er]; S.ph = "griff"; S.pt = 0; S.ki.nr = 0;
          kiNeu(S, true);
          S.ereignis.push({ art: "kommt", wer: S.er.art.art, nr: S.gang });
        }
      }
      for (const F of S.beide) if (!(F.hx > -50 && F.hx < 50)) { S.aus = true; S.grund = "fehler"; }
    }
    function gewonnen(S) {
      const E = S.er;
      const w = wurfPunkte(E) + K.NACH_P * S.nach;
      S.nach = 0;
      E.leben -= 1;
      const note = E.leben > 0 ? 0 : K.NOTE;
      S.punkte += w + note; S.wuerfe += w; S.best = Math.max(S.best, w);
      if (note) S.siege += 1;
      S.muniAuf = E.leben > 0;
      S.ph = "platt"; S.pt = 0; S.griff = 0;
      S.ereignis.push({ art: "sieg", w, note, x: E.hx, hoch: E.hoch, dreh: E.dreh, R: E.wurfR });
      E.hoch = 0; E.dreh = 0;
    }

    // Ein ruhiger Schwinger zum Zuschauen und Prüfen: stemmt sich gegen den
    // Angriff und lupft, sobald der andere darin seinen Stand preisgibt.
    const LOTSE = [false, false];
    function lotse(S) {
      const I = S.ki, F = S.ich, E = S.er;
      let d = 0, lu = false;
      if (S.ph === "kampf") {
        if (I.konter > 0 || F.wackel > 0) d = E.hx > F.hx ? 1 : -1;
        else if (I.ph === "angriff") { d = -I.R; lu = I.t > 0.12 && F.pause <= 0 && !S.beideVor && (lupfWert(F, E, 1) > K.LUPF_MIN + 0.06 || lupfWert(F, E, -1) > K.LUPF_MIN + 0.06); }
        else if (I.ph === "warten" && S.griff >= 1 && E.flug <= 0) {
          // Unterdessen wiegt er ihn: drücken, bis der andere dagegenhält, dann umkehren.
          const s = I.vorDir || -1;
          d = E.dir * s < -0.2 && I.vorT > 0.2 ? -s : s;
          if (S.pt < 0.5) d = 0;
          if (E.wackel > 0 && F.pause <= 0 && !S.beideVor && Math.max(lupfWert(F, E, 1), lupfWert(F, E, -1)) > K.LUPF_MIN + 0.05) lu = true;
        } else if (I.ph === "erholen") d = -I.R * 0;
        if (F.dir === 0 && S.wind) d = d || (S.wind > 0.3 ? -1 : S.wind < -0.3 ? 1 : 0);
      }
      LOTSE[0] = lu || d < 0; LOTSE[1] = lu || d > 0;
      return LOTSE;
    }

    return { lotse, K, H, GEGNER, figur, unterschritt, clamp, lupfen, lupfWert, lagen, neueWelt, gangBei, neuerLauf, schritt, wetterBei };
  }
  // --- Kern: Ende ---

  const kern = kernBauen();
  const K = kern.K;
  const clamp = kern.clamp;
  const TAU = Math.PI * 2;
  const streu = (n) => (Math.random() - 0.5) * 2 * n;
  const misch = (a, b, f) => a + (b - a) * f;

  const TOP_COUNT = 5;
  const ENDE_T = 1.15;            // so lange sieht man die Niederlage, bevor die Tafel kommt (s)
  const AUS = 64;                 // in der Aufzeichnung: hier war Schluss
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.hosenlupf", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
    : {
      read: () => ({ runs: 0, scores: [] }),
      write(data) { return data; },
      update(fn) { return fn(this.read()); },
      onChange() { return () => {}; },
    };

  // ---------------------------------------------------------------------------
  // Zustand
  // ---------------------------------------------------------------------------
  // Was das Bild von einem Schwinger braucht: wo er im letzten und in diesem
  // Schritt war, dazu Miene und Sägemehl am Rücken.
  const pose = () => ({ hx: 0, hy: 0.7, sx: 0, sy: 1.3, ax: 0, ay: 0, bx: 0, by: 0, d: 1 });
  const bildVonEinem = () => ({ vor: pose(), jetzt: pose(), da: pose(), muehe: 0, schreck: 0, freude: 0, wut: 0, staub: 0, blinzeln: 1, arm: 0, wischen: 0, jubel: 0, gang: 0 });

  const state = {
    phase: "bereit",        // bereit | spiel | zuschauen | ende
    S: null,                // der Lauf des Kerns
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der es endete
    dauer: 0,               // die Spielzeit (ms), zu der es endete
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    probe: 0,               // die Bits der laufenden Probe
    ich: bildVonEinem(),
    er: bildVonEinem(),
    alt: null,              // der Verlierer, dem noch das Sägemehl abgewischt wird
    kommt: 0,               // so lange ist der neue Gegner schon da (s)
    schilder: [],           // «+10», das aufsteigt
    spuren: [],             // Abdrücke im Sägemehl
    banner: null,           // wer da kommt
    neuesWetter: "",
    hinweis: { text: "", c: "#fff", a: 0 },
    ansageT: 0, boeR: 0, nachRest: 0,
    stoss: 0,               // Rütteln
    halt: 0,                // das kurze Anhalten beim Aufprall (s)
    jubel: 0, raunen: 0, welle: -1,         // was das Publikum tut
    blitz: 0, blitzT: 4,
    windBild: 0,            // der Wind im Bild: 1 ist eine kräftige Böe nach rechts
    neuling: true,
    lernt: 0,               // wie viele Gänge der Neuling schon gewonnen hat
    beruehrung: false,      // Finger (true) oder Tasten – für den Satz vor dem Start
    autopilot: false,       // spielt der eingebaute Schwinger? (Vorführung, Prüfskripte)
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
  let klVolk = null;

  function clearStep() {
    if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; }
  }
  function stopLoop() {
    if (frame) { window.cancelAnimationFrame(frame); frame = null; }
  }

  // ---------------------------------------------------------------------------
  // Steuerung: zwei Seiten, beliebig viele Finger, dazu die Tasten
  // ---------------------------------------------------------------------------
  const finger = new Map();       // Kennung → { seite, y } (y: wo er zuletzt tief lag)
  const tasten = { links: false, rechts: false, hoch: false };
  // Ein kurzer Tipp, der zwischen zwei Schritten beginnt und endet, zählt
  // trotzdem einen Schritt lang.
  const tipp = { links: false, rechts: false, hoch: 0 };
  const WISCH = 34;               // so weit hinauf (px) ist es ein Lupf
  const WISCH_T = 90;             // … und so lange hält er an (ms)
  const haelt = (seite) => {
    if (tasten[seite]) return true;
    for (const f of finger.values()) if (f.seite === seite) return true;
    return false;
  };
  function druecken(seite, kennung = "taste", y = 0) {
    if (state.phase === "zuschauen" || state.phase === "ende" || state.endet) return;
    if (kennung === "taste") tasten[seite] = true; else finger.set(kennung, { seite, y, t: performance.now() });
    if (seite === "hoch") tipp.hoch = Math.max(tipp.hoch, 33); else tipp[seite] = true;
    if (state.phase === "bereit" && !shell.live) losGehts();
  }
  function loslassen(seite, kennung = "taste") {
    if (kennung !== "taste") finger.delete(kennung);
    else if (seite) tasten[seite] = false;
    else { tasten.links = false; tasten.rechts = false; tasten.hoch = false; }
  }
  function allesLos() {
    finger.clear();
    tasten.links = false; tasten.rechts = false; tasten.hoch = false; tipp.links = false; tipp.rechts = false; tipp.hoch = 0;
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
  function kulisseAn() {
    kulisseAus();
    klVolk = klang()?.kulisse?.("hosenlupf.publikum", { laut: 0 }) || null;
  }
  function kulisseAus() { klVolk?.stop(); klVolk = null; }
  // Das Rund hört man immer: Es raunt, wenn einer wankt, und braust auf, wenn
  // einer fliegt.
  function klangTakt() {
    if (!klVolk) return;
    const laeuft = state.phase === "spiel" || state.phase === "zuschauen";
    const w = laeuft ? clamp(0.12 + state.raunen * 0.45 + state.jubel * 0.75, 0, 1) : 0;
    klVolk.setze?.(w); klVolk.laut?.(laeuft ? 0.22 + 0.62 * w : 0);
  }

  // ---------------------------------------------------------------------------
  // Die Malerei: Himmel, Berge, Rund und Sägemehl, je Stimmung einmal gemalt
  // ---------------------------------------------------------------------------
  // himmel: von oben nach unten; berge: [Schatten, Licht, Kontur] von hinten
  // nach vorn; saege: [Fläche, hell, dunkel]; sonne: [x, y (Anteil), Grösse];
  // licht: von welcher Seite es kommt; wolken: Form (reihen, linsen, tuermen).
  const WETTER = {
    morgen: {
      himmel: ["#6fb0d4", "#9fd0dc", "#dcebd2", "#fbe6ae", "#fbcb8c"], wolken: "kranz", wolke: ["#fffaf0", "#f6d9b8", "#6d93c4"],
      sonne: [0.2, 0.62, 0.075], sonneF: ["#fffbe6", "#ffe9a0"], strahlen: 0,
      berge: [["#7f9fd6", "#fff0d8", "#3f5c9c"], ["#4f79b8", "#a8cbe0", "#2c4a86"], ["#4d8f63", "#b6cf72", "#24564a"]],
      dunst: "rgba(255, 238, 200, 0.55)", volk: null, saege: ["#e8bd6c", "#f7dc9c", "#c58f42"], gras: ["#8dbb55", "#5c9445"],
      schatten: "rgba(92, 58, 84, 0.36)", lang: 1.0, licht: -1, kontur: "#2d2450", vorn: ["#33305c", "#ffcf8e"],
    },
    mittag: {
      himmel: ["#2f8fd8", "#5fb4e6", "#a6dcee", "#def2e2", "#f8f3cc"], wolken: "reihen", wolke: ["#ffffff", "#d4ebf6", "#3f86c8"],
      sonne: [0.7, 0.2, 0.07], sonneF: ["#ffffff", "#fff3a8"], strahlen: 1,
      berge: [["#5c8fd0", "#ffffff", "#2a559c"], ["#3474bd", "#8cc4e6", "#1c4485"], ["#57a04a", "#c4dc62", "#286038"]],
      dunst: "rgba(235, 250, 255, 0.4)", volk: null, saege: ["#f0c874", "#ffe9ae", "#cf9a4a"], gras: ["#96cc4e", "#62a63e"],
      schatten: "rgba(52, 60, 120, 0.4)", lang: 0.12, licht: 1, kontur: "#241f52", vorn: ["#243a72", "#fff2b8"],
    },
    foehn: {
      himmel: ["#2a63b4", "#4f8ccc", "#a9c4de", "#f3dfc0", "#f7c98c"], wolken: "linsen", wolke: ["#fff6ea", "#e0b9a8", "#5a5c9c"],
      sonne: null, sonneF: ["#fff", "#fff"], strahlen: 0,
      berge: [["#3d57a8", "#efd6e4", "#1f2f78"], ["#2c4796", "#8b9bd6", "#162a68"], ["#3f7f4c", "#b9c356", "#1c4a3a"]],
      dunst: "rgba(255, 220, 190, 0.24)", volk: "rgba(120, 70, 60, 0.1)", saege: ["#e2b266", "#f5d694", "#b98240"], gras: ["#92b04a", "#5f8c3c"],
      schatten: "rgba(70, 40, 80, 0.4)", lang: -0.7, licht: 1, kontur: "#241d50", vorn: ["#2c2a5e", "#ffc890"],
    },
    gewitter: {
      himmel: ["#1f2c48", "#33475f", "#54707a", "#8da08a", "#cfc88c"], wolken: "tuerme", wolke: ["#5f7384", "#3a4c62", "#18243e"],
      sonne: null, sonneF: ["#fff", "#fff"], strahlen: 0,
      berge: [["#38537a", "#93aab4", "#152744"], ["#27426a", "#5e7f94", "#0f1f3a"], ["#2f5a48", "#6f8f58", "#0f2c2a"]],
      dunst: "rgba(170, 190, 180, 0.3)", volk: "rgba(24, 38, 72, 0.44)", saege: ["#a8804a", "#c9a468", "#7a5630"], gras: ["#557d44", "#36583a"],
      schatten: "rgba(20, 20, 50, 0.42)", lang: 0.1, licht: -1, kontur: "#141230", vorn: ["#121a36", "#9fb4c4"],
    },
    abend: {
      himmel: ["#3a4a98", "#8a5fa8", "#e0708a", "#ff9a5c", "#ffd878"], wolken: "reihen", wolke: ["#ffc08a", "#e8607c", "#5c3f8e"],
      sonne: [0.78, 0.74, 0.1], sonneF: ["#fff6c8", "#ffd060"], strahlen: 1,
      berge: [["#8a4f9c", "#ffa870", "#46206c"], ["#5b3f92", "#e8708a", "#2c1a5c"], ["#4f5a4a", "#c98a4a", "#221c3c"]],
      dunst: "rgba(255, 170, 120, 0.36)", volk: "rgba(150, 40, 70, 0.2)", saege: ["#e2985a", "#ffc684", "#b0643c"], gras: ["#84883e", "#525c34"],
      schatten: "rgba(60, 20, 70, 0.44)", lang: -1.3, licht: 1, kontur: "#26123e", vorn: ["#2a1646", "#ffb070"],
    },
  };

  // Ein eigener Zufall fürs Malen: Das Bild ist immer dasselbe.
  let malZ = 1;
  const mz = () => { malZ = (malZ * 16807) % 2147483647; return malZ / 2147483647; };
  const mzs = (n) => (mz() - 0.5) * 2 * n;
  const hexe = new Map();
  function rgb(hex) {
    let c = hexe.get(hex);
    if (!c) { const n = parseInt(hex.slice(1), 16); c = [n >> 16, (n >> 8) & 255, n & 255]; hexe.set(hex, c); }
    return c;
  }
  const farbeZw = (a, b, f, wackel = 0) => {
    const p = rgb(a), q = rgb(b), w = wackel ? mzs(wackel) : 0;
    return `rgb(${clamp(p[0] + (q[0] - p[0]) * f + w, 0, 255) | 0},${clamp(p[1] + (q[1] - p[1]) * f + w, 0, 255) | 0},${clamp(p[2] + (q[2] - p[2]) * f + w * 0.8, 0, 255) | 0})`;
  };
  const verlauf = (liste, f, wackel) => { const n = liste.length - 1, i = Math.min(n - 1, Math.floor(clamp(f, 0, 0.9999) * n)); return farbeZw(liste[i], liste[i + 1], clamp(f, 0, 1) * n - i, wackel); };

  // Ein Satz Leinwände je Stimmung: a ist im Bild, b wird im Voraus gemalt.
  // Undurchsichtige Schichten (Himmel, Boden) legt der Browser schneller hin.
  const leinwand = (alpha = true) => { const c = document.createElement("canvas"); c.width = 2; c.height = 2; c.getContext("2d", { alpha }); return c; };
  const satz = () => ({ art: "", fertig: false, himmel: leinwand(false), volk: leinwand(), jubel: leinwand(), boden: leinwand(false), vorn: leinwand() });
  let A = satz(), B = satz();
  let malplan = [];               // was noch zu malen ist, ein Stück je Bild
  let wechsel = 1;                // 0 → 1: Das neue Wetter zieht auf

  const RAND_X = 1.75;            // so weit (m) schwenkt der Blick zur Seite

  // Wie gross die Schichten sind (Bildpunkte der Leinwand).
  function schichten() {
    const p = view.px, W = view.pw, m = view.s * p;
    return {
      himmelW: Math.ceil(W + 2 * RAND_X * 0.1 * m) + 2, himmelH: Math.ceil((view.rang1 + 0.42 * view.s) * p),
      volkW: Math.ceil(W + 2 * RAND_X * 0.3 * m) + 2, volkH: Math.ceil((view.rang0 - view.rang1) * p + 0.72 * m),
      bodenW: Math.ceil(W + 2 * RAND_X * m) + 2, bodenH: Math.ceil((view.cssH - view.rang0) * p) + 6,
      vornW: Math.ceil(W + 2 * RAND_X * 1.35 * m) + 2, vornH: Math.ceil(view.vorn * p + 0.14 * m),
    };
  }
  function stellen(c, w, h) { if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } else c.getContext("2d").clearRect(0, 0, w, h); }

  function malenPlanen(Z, art) {
    const w = WETTER[art], M = schichten(), p = view.px, m = view.s * p;
    Z.art = art; Z.fertig = false;
    const plan = [];
    plan.push(() => { malZ = 77; stellen(Z.himmel, M.himmelW, M.himmelH); himmelMalen(Z.himmel.getContext("2d"), M.himmelW, M.himmelH, w); });
    plan.push(() => { malZ = 5; wolkenMalen(Z.himmel.getContext("2d"), M.himmelW, M.himmelH, w); });
    for (let i = 0; i < 3; i += 1) plan.push(() => { malZ = 911 + i * 77; bergeMalen(Z.himmel.getContext("2d"), M.himmelW, M.himmelH, w, i); });
    const n = reihen();
    for (const jubel of [false, true]) {
      const c = jubel ? Z.jubel : Z.volk;
      plan.push(() => stellen(c, M.volkW, M.volkH));
      for (let r = 0; r < n; r += 1) plan.push(() => { malZ = 4001 + r * 131; reiheMalen(c.getContext("2d"), M.volkW, M.volkH - 0.12 * m, m, r, n, jubel, art); });
      plan.push(() => { if (w.volk) { const q = c.getContext("2d"); q.globalCompositeOperation = "source-atop"; q.fillStyle = w.volk; q.fillRect(0, 0, M.volkW, M.volkH); q.globalCompositeOperation = "source-over"; } });
    }
    plan.push(() => { malZ = 31; stellen(Z.boden, M.bodenW, M.bodenH); bodenMalen(Z.boden.getContext("2d"), M.bodenW, M.bodenH, m, w, art); });
    for (const teil of [0, 1, 2]) plan.push(() => { malZ = 63 + teil; saegemehlMalen(Z.boden.getContext("2d"), M.bodenW, M.bodenH, m, w, art, teil); });
    plan.push(() => { malZ = 17; stellen(Z.vorn, M.vornW, M.vornH); vornMalen(Z.vorn.getContext("2d"), M.vornW, M.vornH, m, w); });
    plan.push(() => { Z.fertig = true; });
    // Nach jedem Stück gleich fertig malen lassen.
    return plan.map((f) => () => { f(); for (const c of [Z.himmel, Z.volk, Z.jubel, Z.boden, Z.vorn]) if (c.width > 8) setzen(c); });
  }
  // Der Browser malt gern erst, wenn er ein Bild braucht – dann alles auf
  // einmal. Einmal auf ein Pünktchen abgezogen, ist die Schicht gleich fertig.
  const punkt = leinwand();
  const setzen = (c) => punkt.getContext("2d").drawImage(c, 0, 0, 8, 8, 0, 0, 1, 1);
  function malTakt(alles = false) {
    if (!malplan.length) return;
    if (alles) { while (malplan.length) malplan.shift()(); return; }
    const t = performance.now();
    do malplan.shift()(); while (malplan.length && performance.now() - t < 2.5);
  }
  // Dieses Wetter jetzt – gemalt ist es meist schon.
  function wetterZeigen(art, sofort) {
    if (A.art === art && A.fertig) { wechsel = 1; return; }
    if (B.art !== art) malplan = malenPlanen(B, art);
    malTakt(true);
    const x = A; A = B; B = x;
    wechsel = sofort || !B.fertig ? 1 : 0;
  }
  function wetterVorbereiten(art) {
    if (wechsel < 1 || malplan.length || A.art === art || (B.art === art && B.fertig)) return;
    malplan = malenPlanen(B, art);
  }

  // Der Himmel: Bänder, waagrecht gestrichen, wie Hodler den Genfersee malt.
  function himmelMalen(q, W, H, w) {
    const n = 34;
    for (let i = 0; i < n; i += 1) {
      const y = (i / n) * H;
      q.fillStyle = verlauf(w.himmel, i / (n - 1)); q.fillRect(0, y, W, H / n + 1.5);
    }
    q.lineCap = "round";
    const z = 150;
    for (let i = 0; i < z; i += 1) {
      const f = mz(), y = f * H, x = mz() * W, l = (0.1 + mz() * 0.3) * W;
      q.strokeStyle = verlauf(w.himmel, clamp(f + mzs(0.09), 0, 1), 10); q.globalAlpha = 0.5; q.lineWidth = Math.max(1.5, (0.004 + mz() * 0.007) * H);
      q.beginPath(); q.moveTo(x - l, y); q.bezierCurveTo(x - l * 0.4, y + mzs(0.012) * H, x + l * 0.4, y + mzs(0.012) * H, x + l, y + mzs(0.006) * H); q.stroke();
    }
    q.globalAlpha = 1;
    if (w.sonne) {
      const x = w.sonne[0] * W, y = w.sonne[1] * H, r = w.sonne[2] * Math.min(W, H * 1.2);
      // Strahlen in Ringen – das Licht als Ornament.
      if (w.strahlen) {
        q.strokeStyle = w.sonneF[1]; q.lineCap = "round";
        for (let ring = 0; ring < 5; ring += 1) {
          const k = 22 + ring * 4; q.globalAlpha = 0.62 - ring * 0.11; q.lineWidth = Math.max(1.2, r * (0.12 - ring * 0.012));
          for (let i = 0; i < k; i += 1) { const a = ((i + (ring % 2) * 0.5) / k) * TAU, r0 = r * (1.45 + ring * 0.75), r1 = r0 + r * 0.46; q.beginPath(); q.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); q.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); q.stroke(); }
        }
        q.globalAlpha = 1;
      }
      const v = q.createRadialGradient(x, y, r * 0.5, x, y, r * 3.4); v.addColorStop(0, w.sonneF[1]); v.addColorStop(1, "rgba(255, 230, 150, 0)");
      q.globalAlpha = 0.75; q.fillStyle = v; q.beginPath(); q.arc(x, y, r * 3.4, 0, TAU); q.fill(); q.globalAlpha = 1;
      q.fillStyle = w.sonneF[0]; q.beginPath(); q.arc(x, y, r, 0, TAU); q.fill();
      q.strokeStyle = w.sonneF[1]; q.lineWidth = r * 0.13; q.stroke();
    }
  }

  // Eine Wolke als Ornament: flacher Bauch, runde Buckel, kräftige Kontur.
  const BUCKEL = [[-0.74, 0.42], [-0.4, 0.74], [0.02, 1], [0.44, 0.7], [0.76, 0.4]];
  function wolke(q, x, y, b, h, w) {
    const lw = Math.max(1.4, h * 0.085);
    const form = (r, farbe) => {
      q.fillStyle = farbe; q.beginPath();
      for (const [f, g1] of BUCKEL) { const k = h * 0.62 * g1 + r; q.moveTo(x + f * b + k, y - h * 0.34 * g1); q.ellipse(x + f * b, y - h * 0.34 * g1, k * 1.25, k, 0, 0, TAU); }
      q.moveTo(x + b + r, y); q.ellipse(x, y, b + r, h * 0.24 + r, 0, 0, TAU); q.fill();
    };
    form(lw, w.wolke[2]); form(0, w.wolke[0]);
    q.lineCap = "round"; q.strokeStyle = w.wolke[1]; q.lineWidth = h * 0.13;
    for (const [dy, l] of [[0.1, 0.72], [-0.12, 0.5], [-0.36, 0.26]]) { q.beginPath(); q.moveTo(x - b * l, y + h * dy); q.quadraticCurveTo(x, y + h * (dy + 0.1), x + b * l * 0.9, y + h * dy); q.stroke(); }
  }
  function wolkenMalen(q, W, H, w) {
    const e = Math.min(W, H * 1.15), mitte = W * 0.5;
    if (w.wolken === "reihen") {
      // Hodlers Parallelismus: Reihe um Reihe, zum Horizont hin kleiner.
      for (let r = 0; r < 5; r += 1) {
        const f = r / 4, y = H * (0.13 + 0.42 * Math.pow(f, 0.8)), b = e * (0.13 - 0.082 * f), h = b * 0.42, ab = b * 2.7, n = Math.ceil(W / ab / 2) + 1;
        for (let i = -n; i <= n; i += 1) wolke(q, mitte + (i + (r % 2 ? 0.5 : 0)) * ab, y + Math.abs(i) * h * 0.18, b * (0.92 + 0.1 * Math.cos(i * 2)), h, w);
      }
    } else if (w.wolken === "kranz") {
      // Ein Kranz aus Wolken um den Gipfel, wie um den Niesen.
      for (const [r, n, k] of [[0.62, 11, 0.078], [0.44, 9, 0.058]]) for (let i = 0; i < n; i += 1) {
        const a = Math.PI * (0.08 + (0.84 * i) / (n - 1)), x = mitte + Math.cos(a) * e * r * 0.98, y = H * 0.72 - Math.sin(a) * Math.min(e * 0.95, H) * r;
        wolke(q, x, y, e * k * (0.8 + 0.35 * Math.sin(a)), e * k * 0.5, w);
      }
    } else if (w.wolken === "linsen") {
      // Föhnfische: glatte Linsen, übereinandergeschichtet.
      for (const [fx, fy, k, n] of [[0.26, 0.2, 0.3, 4], [0.76, 0.13, 0.24, 3], [0.6, 0.4, 0.27, 3], [0.1, 0.44, 0.17, 2]]) for (let i = 0; i < n; i += 1) {
        const x = W * fx + i * e * 0.02, y = H * fy + i * e * 0.034, b = e * k * (1 - i * 0.13), h = e * 0.03;
        q.beginPath(); q.moveTo(x - b, y); q.quadraticCurveTo(x - b * 0.1, y - h * 2.1, x + b, y); q.quadraticCurveTo(x, y + h * 1.0, x - b, y); q.closePath();
        q.fillStyle = i % 2 ? w.wolke[1] : w.wolke[0]; q.fill(); q.strokeStyle = w.wolke[2]; q.lineWidth = Math.max(1.4, e * 0.0045); q.stroke();
      }
    } else {
      // Gewittertürme: dunkle Buckel, einer über dem anderen.
      for (let r = 0; r < 4; r += 1) {
        const y = H * (0.02 + r * 0.13), b = e * (0.27 - r * 0.035), n = Math.ceil(W / b / 1.5) + 1;
        const f = { wolke: [farbeZw(w.wolke[1], w.wolke[0], r / 3.4), farbeZw(w.wolke[2], w.wolke[1], r / 4), w.wolke[2]] };
        for (let i = 0; i <= n; i += 1) wolke(q, (i - 0.5 + (r % 2) * 0.5) * b * 1.5, y + H * 0.1 + mzs(0.02) * H, b * (0.95 + mzs(0.12)), b * 0.62, f);
      }
      q.strokeStyle = "rgba(190, 210, 215, 0.2)"; q.lineWidth = 1.5;
      for (let i = 0; i < 90; i += 1) { const x = mz() * W, y = H * (0.42 + mz() * 0.3), l = H * 0.12; q.beginPath(); q.moveTo(x, y); q.lineTo(x - l * 0.22, y + l); q.stroke(); }
    }
  }

  // Die Berge in Bändern: Schattenseite, Lichtseite, Kontur, Striche am Hang.
  function bergeMalen(q, W, H, w, i) {
    const [dunkel, hell, kontur] = w.berge[i], e = Math.min(W, H * 1.15);
    const fuss = H * [0.88, 0.97, 1.05][i], hoch = Math.min(H * [0.56, 0.34, 0.2][i], e * [0.42, 0.26, 0.15][i]), mitte = W * 0.5;
    // Die Gipfel, spiegelbildlich um die Mitte gesetzt (und dann etwas verrückt).
    const G = [];
    if (i === 0) for (const [x, h, b] of [[-0.6, 0.62, 0.3], [0.66, 0.66, 0.3], [-0.98, 0.76, 0.36], [1.04, 0.7, 0.36], [-0.31, 0.82, 0.3], [0.33, 0.8, 0.28], [0, 1, 0.36]]) G.push([mitte + x * e, h, b * e]);
    else if (i === 1) for (const [x, h, b] of [[-0.88, 0.8, 0.36], [0.9, 0.86, 0.36], [-0.46, 0.72, 0.34], [0.5, 0.76, 0.34], [-0.1, 0.44, 0.3], [0.2, 0.4, 0.28]]) G.push([mitte + x * e, h, b * e]);
    else for (const [x, h, b] of [[-0.92, 0.8, 0.52], [0.92, 0.86, 0.52], [-0.42, 0.52, 0.46], [0.42, 0.5, 0.46], [0, 0.34, 0.5]]) G.push([mitte + x * e, h, b * e]);
    for (let x = mitte - 1.5 * e; x > -0.4 * e; x -= 0.44 * e) { G.unshift([x, 0.7 + mz() * 0.16, 0.36 * e]); G.unshift([W - x, 0.7 + mz() * 0.16, 0.36 * e]); }
    const L = w.licht;
    for (const [x, h, b] of G) {
      const y = fuss - hoch * h, n = 7;
      // Der Grat: gebrochene Linien, links und rechts hinunter.
      const grat = (s) => { const l = []; for (let k = 1; k <= n; k += 1) { const f = k / n; l.push([x + s * b * (Math.pow(f, i === 2 ? 0.8 : 0.94) + (k < n ? mzs(0.018) : 0)), y + (fuss + 4 - y) * (Math.pow(f, i === 2 ? 1.7 : 1.12) + (k < n ? mzs(0.03) : 0))]); } return l; };
      const li = grat(-1), re = grat(1);
      q.beginPath(); q.moveTo(li[n - 1][0], li[n - 1][1]); for (let k = n - 2; k >= 0; k -= 1) q.lineTo(li[k][0], li[k][1]); q.lineTo(x, y); for (const o of re) q.lineTo(o[0], o[1]); q.closePath();
      q.fillStyle = dunkel; q.fill();
      q.save(); q.clip();
      // Die Lichtseite: zackig gegen die Mitte hin abgesetzt.
      const seite = L > 0 ? re : li;
      q.beginPath(); q.moveTo(x, y); for (const o of seite) q.lineTo(o[0], o[1]);
      for (let k = n; k >= 1; k -= 1) { const f = k / n; q.lineTo(x + L * b * 0.34 * f * f + (k % 2 ? L : -L) * b * 0.055 * f, y + (fuss - y) * f * 0.98); }
      q.closePath();
      const v = q.createLinearGradient(0, y, 0, fuss); v.addColorStop(0, hell); v.addColorStop(i === 0 ? 0.62 : 0.85, farbeZw(hell, dunkel, i === 0 ? 0.65 : 0.55)); v.addColorStop(1, farbeZw(hell, dunkel, 0.85)); q.fillStyle = v; q.fill();
      // Rippen auf der Schattenseite und Striche, die dem Hang folgen.
      q.lineCap = "round";
      const striche = Math.round((i === 2 ? 46 : 36));
      for (let k = 0; k < striche; k += 1) {
        const s = mz() < 0.5 ? -1 : 1, f = 0.08 + mz() * 0.85, u = mz(), px = x + s * b * f * u, py = y + (fuss - y) * (f * 0.92 + 0.04), l = b * (0.05 + mz() * 0.08), licht = s === L;
        q.strokeStyle = licht ? farbeZw(hell, dunkel, mz() * 0.4, 16) : farbeZw(dunkel, mz() < 0.5 ? kontur : hell, mz() * 0.32, 14); q.globalAlpha = 0.72; q.lineWidth = Math.max(1.2, e * (0.0035 + mz() * 0.005));
        q.beginPath(); q.moveTo(px, py); q.quadraticCurveTo(px + s * l * 0.4, py + l * 0.8, px + s * l * 0.95, py + l * (i === 2 ? 0.7 : 1.25)); q.stroke();
      }
      q.globalAlpha = 1; q.restore();
      q.strokeStyle = kontur; q.lineJoin = "round"; q.lineWidth = Math.max(1.4, e * [0.0052, 0.0058, 0.005][i]);
      q.beginPath(); q.moveTo(li[n - 1][0], li[n - 1][1]); for (let k = n - 2; k >= 0; k -= 1) q.lineTo(li[k][0], li[k][1]); q.lineTo(x, y); for (const o of re) q.lineTo(o[0], o[1]); q.stroke();
      if (i === 0) { q.lineWidth *= 0.7; q.beginPath(); q.moveTo(x, y); for (let k = 1; k <= 4; k += 1) q.lineTo(x + L * b * 0.02 * k + (k % 2 ? 1 : -1) * b * 0.03, y + (fuss - y) * 0.13 * k); q.stroke(); }
    }
    // Tannen und Hütten auf den nahen Hügeln.
    if (i === 2) {
      q.fillStyle = kontur;
      for (let k = 0; k < 90; k += 1) { const x = mz() * W, y = fuss - hoch * (0.06 + 0.3 * mz()), h = e * (0.012 + mz() * 0.014); q.beginPath(); q.moveTo(x - h * 0.34, y); q.lineTo(x, y - h * 1.3); q.lineTo(x + h * 0.34, y); q.fill(); }
      for (const f of [0.16, 0.3, 0.67, 0.86]) { const x = W * f, y = fuss - hoch * (0.2 + 0.12 * mz()), h = e * 0.015; q.fillStyle = "#7a4a30"; q.fillRect(x - h, y - h * 0.9, h * 2, h); q.fillStyle = "#c8543c"; q.beginPath(); q.moveTo(x - h * 1.4, y - h * 0.8); q.lineTo(x, y - h * 1.8); q.lineTo(x + h * 1.4, y - h * 0.8); q.fill(); }
    }
    // Dunst zwischen den Bändern.
    const v = q.createLinearGradient(0, fuss - hoch * 0.5, 0, fuss); v.addColorStop(0, "rgba(255, 255, 255, 0)"); v.addColorStop(1, w.dunst); q.fillStyle = v; q.fillRect(0, fuss - hoch * 0.5, W, hoch * 0.5 + 2);
  }

  // Das Rund: Reihe um Reihe Menschen, an den Seiten höher – man steht mitten
  // darin.
  const reihen = () => clamp(Math.round((view.rang0 - view.rang1) / (0.19 * view.s)), 6, 11);
  const reiheY = (H, m, r, n) => { const f = r / (n - 1); return 0.55 * m + 0.2 * m + (H - 0.55 * m - 0.34 * m) * (0.42 * f + 0.58 * f * f); };
  const HEMD = ["#fbf6ea", "#fbf6ea", "#a8cfe8", "#7fb0dc", "#d8443c", "#3b5ca0", "#f0c84a", "#5b9a58", "#e88a6a", "#e8dcc0", "#8a5a8e"];
  const HAUT = ["#f0bd94", "#e8ae84", "#d99c74", "#f5cba6", "#b97a54"];
  const HAAR = ["#4a2c1c", "#2a1f1e", "#a8693a", "#d8a85c", "#c8c0b4", "#7a4426"];
  function reiheMalen(q, W, H, m, r, n, jubel, art) {
    const f = r / (n - 1), gr = m * misch(0.062, 0.108, f), ab = gr * 1.95, k = 0.055 * H / (W * W / 4) * (2.2 - f), y0 = reiheY(H, m, r, n);
    // Die Stufe, auf der sie sitzen.
    q.fillStyle = r % 2 ? "#8a5c3c" : "#7a4e36";
    q.beginPath(); const bis = 24; for (let i = 0; i <= bis; i += 1) { const x = (W * i) / bis, y = y0 - k * (x - W / 2) * (x - W / 2) + gr * 0.9; if (i) q.lineTo(x, y); else q.moveTo(x, y); }
    q.lineTo(W, H + m); q.lineTo(0, H + m); q.closePath(); q.fill();
    const schirm = art === "gewitter";
    for (let x = -ab * mz(); x < W + ab; x += ab * (0.88 + 0.24 * mz())) {
      const da = mz(), hemd = HEMD[Math.floor(mz() * HEMD.length)], haut = HAUT[Math.floor(mz() * HAUT.length)], haar = HAAR[Math.floor(mz() * HAAR.length)], hut = mz(), neig = mzs(0.16), arm = mz(), hopp = mz();
      if (da < 0.035) continue;
      const y = y0 - k * (x - W / 2) * (x - W / 2) + mzs(0.12) * gr - (jubel ? gr * (0.42 + 0.5 * hopp) : 0);
      const t = f * 0.9 + 0.1;
      // Rumpf
      q.fillStyle = hemd; q.strokeStyle = "#2a2348"; q.lineWidth = Math.max(0.8, gr * 0.12 * t);
      if (jubel && arm < 0.86) {
        // Arme hoch
        q.lineCap = "round"; const a = 0.5 + 0.5 * arm, w = gr * 0.42;
        for (const s of [-1, 1]) { q.strokeStyle = "#2a2348"; q.lineWidth = w + gr * 0.2 * t; q.beginPath(); q.moveTo(x + s * gr * 0.6, y + gr * 1.1); q.lineTo(x + s * gr * (0.75 + 0.35 * a), y - gr * (0.75 + 0.5 * hopp)); q.stroke(); q.strokeStyle = arm < 0.4 ? haut : hemd; q.lineWidth = w; q.stroke(); }
        q.strokeStyle = "#2a2348"; q.lineWidth = Math.max(0.8, gr * 0.12 * t);
      }
      q.beginPath(); const tief = f === 1 ? 4.2 : 2.6; q.moveTo(x - gr * 0.92, y + gr * tief); q.bezierCurveTo(x - gr * 0.98, y + gr * 0.9, x - gr * 0.55, y + gr * 0.72, x, y + gr * 0.7); q.bezierCurveTo(x + gr * 0.55, y + gr * 0.72, x + gr * 0.98, y + gr * 0.9, x + gr * 0.92, y + gr * tief); q.fill(); q.stroke();
      // Kopf
      const hx = x + neig * gr, hy = y;
      q.fillStyle = haut; q.beginPath(); q.ellipse(hx, hy, gr * 0.52, gr * 0.62, neig, 0, TAU); q.fill(); q.stroke();
      if (schirm && hut < 0.17) {
        q.fillStyle = ["#c8323a", "#2f5aa8", "#e0a83a", "#3f7a58"][Math.floor(arm * 4)]; q.beginPath(); q.arc(hx, hy - gr * 0.2, gr * 1.5, Math.PI, TAU); q.closePath(); q.fill(); q.stroke();
      } else if (hut < 0.3) {
        // Strohhut mit Band
        q.fillStyle = "#f0d488"; q.beginPath(); q.ellipse(hx, hy - gr * 0.3, gr * 0.92, gr * 0.2, neig, 0, TAU); q.fill(); q.stroke(); q.beginPath(); q.arc(hx, hy - gr * 0.34, gr * 0.5, Math.PI, TAU); q.closePath(); q.fill(); q.stroke();
        q.fillStyle = arm < 0.5 ? "#c8323a" : "#2b3a6c"; q.fillRect(hx - gr * 0.5, hy - gr * 0.48, gr, gr * 0.16);
      } else if (hut < 0.44) { q.fillStyle = arm < 0.5 ? "#3e5a44" : "#3a3040"; q.beginPath(); q.ellipse(hx, hy - gr * 0.3, gr * 0.86, gr * 0.17, neig, 0, TAU); q.fill(); q.beginPath(); q.moveTo(hx - gr * 0.5, hy - gr * 0.32); q.quadraticCurveTo(hx - gr * 0.3, hy - gr * 1.05, hx, hy - gr * 0.86); q.quadraticCurveTo(hx + gr * 0.3, hy - gr * 1.05, hx + gr * 0.5, hy - gr * 0.32); q.fill(); }
      else { q.fillStyle = haar; q.beginPath(); q.arc(hx, hy - gr * 0.08, gr * 0.58, Math.PI * 1.02, TAU - 0.06); q.quadraticCurveTo(hx, hy - gr * 0.34, hx - gr * 0.56, hy - gr * 0.08); q.fill(); if (hut > 0.82) q.fillRect(hx - gr * 0.6, hy - gr * 0.1, gr * 0.24, gr * 0.62); }
      // Gesicht: von Reihe zu Reihe deutlicher
      if (f > 0.25) {
        q.fillStyle = "#2a2348"; const e = gr * 0.085; q.beginPath(); q.arc(hx - gr * 0.18, hy + gr * 0.02, e, 0, TAU); q.arc(hx + gr * 0.18, hy + gr * 0.02, e, 0, TAU); q.fill();
        if (jubel) { q.fillStyle = "#8c2030"; q.beginPath(); q.ellipse(hx, hy + gr * 0.32, gr * 0.17, gr * 0.17, 0, 0, TAU); q.fill(); } else { q.lineWidth = Math.max(0.7, gr * 0.09); q.beginPath(); q.moveTo(hx - gr * 0.13, hy + gr * 0.32); q.lineTo(hx + gr * 0.13, hy + gr * 0.32); q.stroke(); }
      }
    }
  }

  // Der Platz: Bretterwand, Wiese, ein Brunnen, der Kampfrichtertisch.
  function bodenMalen(q, W, H, m, w, art) {
    const mitte = W / 2, wand = 0.24 * m;
    q.fillStyle = w.gras[0]; q.fillRect(0, 0, W, H);
    // Wiese in gemähten Bändern
    const n = 11;
    for (let i = 0; i < n; i += 1) { const f = i / n, y = wand + (H - wand) * Math.pow(f, 1.5), y1 = wand + (H - wand) * Math.pow((i + 1) / n, 1.5); q.fillStyle = farbeZw(w.gras[0], w.gras[1], (i % 2 ? 0.35 : 0) + f * 0.6); q.fillRect(0, y, W, y1 - y + 1); }
    q.lineCap = "round";
    for (let i = 0; i < 420; i += 1) { const f = mz(), y = wand + (H - wand) * f, x = mz() * W, l = m * (0.025 + 0.06 * f); q.strokeStyle = farbeZw(w.gras[mz() < 0.6 ? 1 : 0], w.kontur, mz() * 0.25, 18); q.lineWidth = Math.max(1, m * 0.011 * (0.5 + f)); q.globalAlpha = 0.6; q.beginPath(); q.moveTo(x, y); q.lineTo(x + mzs(0.5) * l, y - l); q.stroke(); }
    q.globalAlpha = 1;
    // Die Bretterwand vor dem Rund, mit Wappenfarben
    q.fillStyle = "#b98a54"; q.fillRect(0, 0, W, wand);
    const b = 0.3 * m;
    for (let i = -1; i * b < W; i += 1) {
      const x = mitte + (i - Math.floor(W / b / 2)) * b;
      q.fillStyle = farbeZw("#c89a60", "#a87444", mz()); q.fillRect(x, 0, b - 2, wand);
      if (i % 4 === 0) { q.fillStyle = "#c8323a"; q.fillRect(x + b * 0.14, wand * 0.16, b * 0.7, wand * 0.62); q.fillStyle = "#fff"; q.fillRect(x + b * 0.43, wand * 0.24, b * 0.12, wand * 0.46); q.fillRect(x + b * 0.3, wand * 0.39, b * 0.38, wand * 0.16); } else if (i % 4 === 2) { q.fillStyle = "#f3efe2"; q.fillRect(x + b * 0.14, wand * 0.16, b * 0.7, wand * 0.62); q.fillStyle = "#2f5aa8"; q.fillRect(x + b * 0.14, wand * 0.47, b * 0.7, wand * 0.31); }
    }
    q.fillStyle = w.kontur; q.fillRect(0, wand - Math.max(2, m * 0.018), W, Math.max(2, m * 0.018)); q.fillRect(0, 0, W, Math.max(2, m * 0.014));
    if (w.volk) { q.fillStyle = w.volk; q.fillRect(0, 0, W, wand); }
    // Blumen am Fuss der Wand
    for (let i = 0; i < 60; i += 1) { const x = mz() * W, y = wand + m * (0.03 + 0.05 * mz()); q.fillStyle = ["#fff", "#f3c93a", "#d8443c", "#fff"][i % 4]; q.beginPath(); q.arc(x, y, m * 0.014, 0, TAU); q.fill(); }
    // Der Brunnen, an dem sie sich abkühlen (links), der Tisch der Kampfrichter (rechts)
    if (H > 0.8 * m) {
      // Im selben Licht wie das Volk.
      const v = w.volk ? w.volk.match(/[\d.]+/g).map(Number) : null, im = (f) => (v ? farbeZw(f, "#" + v.slice(0, 3).map((n) => n.toString(16).padStart(2, "0")).join(""), v[3]) : f);
      const bx = mitte - 2.95 * m, by = wand + 0.37 * m, L = Math.max(1.6, m * 0.02);
      q.strokeStyle = w.kontur; q.lineWidth = L; q.lineJoin = "round";
      q.fillStyle = im("#8a5a36"); q.fillRect(bx - 0.05 * m, by - 0.52 * m, 0.1 * m, 0.4 * m); q.strokeRect(bx - 0.05 * m, by - 0.52 * m, 0.1 * m, 0.4 * m);
      q.fillStyle = im("#9c6a40"); q.beginPath(); q.moveTo(bx - 0.4 * m, by - 0.18 * m); q.lineTo(bx + 0.4 * m, by - 0.18 * m); q.lineTo(bx + 0.34 * m, by + 0.06 * m); q.lineTo(bx - 0.34 * m, by + 0.06 * m); q.closePath(); q.fill(); q.stroke();
      q.fillStyle = im("#8fd0e8"); q.beginPath(); q.ellipse(bx, by - 0.18 * m, 0.38 * m, 0.045 * m, 0, 0, TAU); q.fill(); q.stroke();
      q.strokeStyle = im("#dff4ff"); q.lineWidth = L * 1.4; q.beginPath(); q.moveTo(bx + 0.05 * m, by - 0.44 * m); q.quadraticCurveTo(bx + 0.18 * m, by - 0.42 * m, bx + 0.19 * m, by - 0.2 * m); q.stroke();
      const tx = mitte + 2.85 * m;
      for (const [dx, hemd] of [[-0.21, "#f7f2e4"], [0.21, "#a8cfe8"]]) { q.strokeStyle = w.kontur; q.lineWidth = L; q.fillStyle = im(hemd); q.beginPath(); q.ellipse(tx + dx * m, by - 0.24 * m, 0.13 * m, 0.17 * m, 0, 0, TAU); q.fill(); q.stroke(); q.fillStyle = im("#e8ae84"); q.beginPath(); q.arc(tx + dx * m, by - 0.44 * m, 0.08 * m, 0, TAU); q.fill(); q.stroke(); q.fillStyle = im("#2d2450"); for (const u of [-0.03, 0.02]) { q.beginPath(); q.arc(tx + (dx * 0.9 + u) * m, by - 0.44 * m, 0.011 * m, 0, TAU); q.fill(); } q.fillStyle = im("#5a4030"); q.fillRect(tx + (dx * 0.9 - 0.04) * m, by - 0.415 * m, 0.075 * m, 0.022 * m); q.fillStyle = im("#3e5a44"); q.beginPath(); q.ellipse(tx + dx * m, by - 0.5 * m, 0.13 * m, 0.028 * m, 0, 0, TAU); q.fill(); q.beginPath(); q.arc(tx + dx * m, by - 0.51 * m, 0.07 * m, Math.PI, TAU); q.fill(); }
      q.fillStyle = im("#fbf6ea"); q.strokeStyle = w.kontur; q.fillRect(tx - 0.46 * m, by - 0.17 * m, 0.92 * m, 0.24 * m); q.strokeRect(tx - 0.46 * m, by - 0.17 * m, 0.92 * m, 0.24 * m); q.fillStyle = im("#c8323a"); q.fillRect(tx - 0.46 * m, by - 0.06 * m, 0.92 * m, 0.05 * m);
    }
  }
  // Der Ring aus Sägemehl: ein grosses, helles Rund mit Rand und Spuren.
  function saegemehlMalen(q, W, H, m, w, art, teil) {
    const cx = W / 2, cy = (view.boden - view.rang0) * view.px, rx = 3.85 * m, hinten = 0.5 * m, vorn = Math.min(1.25 * m, H - cy - 0.1 * m);
    const rund = (dx, dy) => { q.beginPath(); q.ellipse(cx, cy, rx + dx, hinten + dy, 0, Math.PI, TAU); q.ellipse(cx, cy, rx + dx, vorn + dy, 0, 0, Math.PI); q.closePath(); };
    if (!teil) { rund(0.09 * m, 0.05 * m); q.fillStyle = farbeZw(w.saege[2], w.kontur, 0.35); q.fill();
    rund(0, 0); const v = q.createLinearGradient(0, cy - hinten, 0, cy + vorn); v.addColorStop(0, farbeZw(w.saege[0], w.saege[2], 0.2)); v.addColorStop(0.35, w.saege[0]); v.addColorStop(1, farbeZw(w.saege[0], w.saege[1], 0.45)); q.fillStyle = v; q.fill(); }
    rund(0, 0); q.save(); q.clip();
    // Gewischte Bögen im Sägemehl, dann Tausende Späne
    q.lineCap = "round";
    if (!teil) for (let i = 0; i < 70; i += 1) { const f = mz(), y = cy - hinten + (hinten + vorn) * f, x = cx + mzs(rx), l = m * (0.2 + 0.7 * mz()); q.strokeStyle = farbeZw(w.saege[0], w.saege[mz() < 0.55 ? 1 : 2], 0.25 + mz() * 0.4); q.globalAlpha = 0.5; q.lineWidth = m * (0.012 + 0.045 * f * mz()); q.beginPath(); q.moveTo(x - l, y); q.quadraticCurveTo(x, y + mzs(0.09) * m, x + l, y + mzs(0.03) * m); q.stroke(); }
    q.globalAlpha = 0.85;
    if (teil) for (let i = 0; i < 750; i += 1) { const f = mz(), y = cy - hinten + (hinten + vorn) * f, x = cx + mzs(rx), b = m * (0.007 + 0.017 * f) * (0.6 + mz()); q.fillStyle = w.saege[mz() < 0.52 ? 1 : 2]; q.fillRect(x, y, b * (1 + mz()), b * 0.55); }
    q.globalAlpha = 1;
    if (teil === 2 && art === "gewitter") for (let i = 0; i < 9; i += 1) { const x = cx + mzs(rx * 0.85), y = cy + vorn * (0.18 + 0.7 * mz()), b = m * (0.16 + 0.3 * mz()); q.fillStyle = "rgba(40, 52, 80, 0.55)"; q.beginPath(); q.ellipse(x, y, b, b * 0.17, 0, 0, TAU); q.fill(); q.strokeStyle = "rgba(190, 215, 225, 0.6)"; q.lineWidth = Math.max(1, m * 0.01); q.beginPath(); q.ellipse(x, y, b * 0.8, b * 0.12, 0, Math.PI * 1.1, Math.PI * 1.7); q.stroke(); }
    q.restore();
    rund(0, 0); q.strokeStyle = w.kontur; q.lineWidth = Math.max(2, m * 0.022); q.stroke();
  }

  // Ganz vorn: die Köpfe der ersten Reihe, von hinten, im Gegenlicht.
  function vornMalen(q, W, H, m, w) {
    const tief = H - 0.14 * m, gr = Math.min(tief * 0.36, m * 0.24), [dunkel, saum] = w.vorn;
    q.lineJoin = "round"; q.lineCap = "round";
    for (let i = 0, x = -gr; x < W + gr * 2; i += 1) {
      const y = tief - gr * (0.95 + 0.42 * mz()), t = mz(), b = gr * (0.92 + 0.16 * mz());
      const kopf = () => {
        q.beginPath(); q.moveTo(x - b * 1.7, H + 6); q.bezierCurveTo(x - b * 1.65, y + b * 0.95, x - b * 0.7, y + b * 0.85, x - b * 0.42, y + b * 0.5);
        q.bezierCurveTo(x - b * 0.8, y - b * 0.4, x - b * 0.5, y - b * 0.95, x, y - b * 0.95); q.bezierCurveTo(x + b * 0.5, y - b * 0.95, x + b * 0.8, y - b * 0.4, x + b * 0.42, y + b * 0.5);
        q.bezierCurveTo(x + b * 0.7, y + b * 0.85, x + b * 1.65, y + b * 0.95, x + b * 1.7, H + 6);
      };
      kopf(); q.fillStyle = farbeZw(dunkel, w.kontur, mz() * 0.5); q.fill(); q.strokeStyle = saum; q.lineWidth = Math.max(1.6, b * 0.07); q.globalAlpha = 0.85; q.stroke(); q.globalAlpha = 1;
      if (t < 0.42) { q.fillStyle = farbeZw(dunkel, "#e8c878", 0.42); q.strokeStyle = saum; q.beginPath(); q.ellipse(x, y - b * 0.42, b * 1.35, b * 0.3, mzs(0.08), 0, TAU); q.fill(); q.stroke(); q.beginPath(); q.moveTo(x - b * 0.72, y - b * 0.5); q.bezierCurveTo(x - b * 0.72, y - b * 1.32, x + b * 0.72, y - b * 1.32, x + b * 0.72, y - b * 0.5); q.fill(); q.stroke(); q.fillStyle = farbeZw(dunkel, "#c8323a", 0.55); q.fillRect(x - b * 0.72, y - b * 0.72, b * 1.44, b * 0.2); } else if (t < 0.6) { q.fillStyle = farbeZw(dunkel, "#3f6a4a", 0.3); q.beginPath(); q.ellipse(x, y - b * 0.4, b * 1.16, b * 0.22, 0, 0, TAU); q.fill(); q.stroke(); q.beginPath(); q.moveTo(x - b * 0.66, y - b * 0.46); q.quadraticCurveTo(x - b * 0.4, y - b * 1.5, x, y - b * 1.2); q.quadraticCurveTo(x + b * 0.4, y - b * 1.5, x + b * 0.66, y - b * 0.46); q.fill(); q.stroke(); q.strokeStyle = "#f3efe2"; q.lineWidth = b * 0.1; q.beginPath(); q.moveTo(x + b * 0.5, y - b * 0.6); q.quadraticCurveTo(x + b * 0.9, y - b * 1.3, x + b * 0.75, y - b * 1.75); q.stroke(); } else {
        // Barhäuptig: Haarknoten mit Band oder kurzes Haar und Ohren.
        q.fillStyle = farbeZw(dunkel, "#a8693a", 0.3); q.strokeStyle = saum; q.lineWidth = Math.max(1.6, b * 0.07);
        if (t < 0.8) { q.beginPath(); q.arc(x, y - b * 0.98, b * 0.36, 0, TAU); q.fill(); q.stroke(); q.strokeStyle = farbeZw(dunkel, "#c8323a", 0.6); q.lineWidth = b * 0.13; q.beginPath(); q.moveTo(x - b * 0.3, y - b * 0.66); q.quadraticCurveTo(x, y - b * 0.54, x + b * 0.3, y - b * 0.66); q.stroke(); } else {
          for (const s of [-1, 1]) { q.beginPath(); q.ellipse(x + s * b * 0.63, y - b * 0.12, b * 0.13, b * 0.2, s * 0.15, 0, TAU); q.fill(); q.stroke(); }
          q.beginPath(); q.moveTo(x - b * 0.52, y - b * 0.02); q.bezierCurveTo(x - b * 0.6, y - b * 0.98, x + b * 0.6, y - b * 0.98, x + b * 0.52, y - b * 0.02); q.quadraticCurveTo(x, y + b * 0.26, x - b * 0.52, y - b * 0.02); q.fill();
        }
      }
      x += b * (2.5 + 0.7 * mz());
    }
  }

  // ---------------------------------------------------------------------------
  // Die Schwinger. Gemalt wird in Metern, y nach oben (weltAn).
  // ---------------------------------------------------------------------------
  // hemd, hell: Fläche und Licht; b: wie breit; bauch: wie weit er vorsteht;
  // kopf: Grösse; was: was ihn unverwechselbar macht (maleKopf, maleRumpf).
  const AUSSEHEN = {
    ich: { name: "Du", hemd: "#86b9e6", hell: "#bfe0f6", hose: "#3d3650", zwilch: "#e0c48c", haut: "#f0bb90", haar: "#6b3d1e", b: 1, bauch: 0.03, kopf: 1.16, was: "edelweiss", schnauz: 0.8 },
    lehrling: { name: "Der Lehrling", art: "noch wacklig auf den Beinen", hemd: "#f6efdc", hell: "#ffffff", hose: "#5a5470", zwilch: "#e6d09c", haut: "#f8cba6", haar: "#e8b545", b: 0.84, bauch: -0.02, kopf: 1.16, was: "schopf", schnauz: 0 },
    metzger: { name: "Der Metzger", art: "schwer, schiebt nur", hemd: "#fbf3e8", hell: "#ffffff", hose: "#4a3440", zwilch: "#d8b87c", haut: "#f0a888", haar: "#2c2024", b: 1.3, bauch: 0.17, kopf: 1.18, was: "glatze", schnauz: 1.35 },
    senn: { name: "Der Senn", art: "zieht dich zu sich", hemd: "#2f5296", hell: "#5f86c8", hose: "#4e4238", zwilch: "#dcc088", haut: "#dc9c70", haar: "#8a5026", b: 1.06, bauch: 0.04, kopf: 1.16, was: "senn", schnauz: 1, bart: true },
    langer: { name: "Der Lange", art: "hebelt von oben, kippt leicht", hemd: "#b793d6", hell: "#dcc4ee", hose: "#33405c", zwilch: "#dcc490", haut: "#f2c49c", haar: "#2b2530", b: 0.84, bauch: -0.01, kopf: 1.1, was: "lang", schnauz: 0.45 },
    turner: { name: "Der Turner", art: "flink, springt dich an", hemd: "#ffffff", hell: "#ffffff", hose: "#f4f0e6", zwilch: "#dcc490", haut: "#e8ac7c", haar: "#33241e", b: 0.93, bauch: -0.02, kopf: 1.1, was: "scheitel", schnauz: 0.6, dreh: true },
    zwilling: { name: "Der Zwilling", art: "und gleich danach der andere", hemd: "#d8453c", hell: "#f08a6a", hose: "#39324a", zwilch: "#e0c48c", haut: "#f8c4a0", haar: "#d8642a", b: 1, bauch: 0.03, kopf: 1.16, was: "locken", schnauz: 0.5 },
    boeser: { name: "Der Böse", art: "täuscht an und straft jeden zu frühen Lupf", hemd: "#3c3456", hell: "#6e6296", hose: "#241e34", zwilch: "#c8a870", haut: "#d8946c", haar: "#38282a", b: 1.22, bauch: 0.07, kopf: 1.2, was: "kranz", schnauz: 1.6 },
    muni: { name: "Der Muni", art: "der Lebendpreis: Er will nicht umfallen", hemd: "#8a4e2c", hell: "#b8743e", hose: "#7a4426", zwilch: "#e0c48c", haut: "#c88a5a", haar: "#5c3018", b: 1.34, bauch: 0.12, kopf: 1.35, was: "muni", schnauz: 0 },
  };
  let KONTUR = "#2d2450";
  const KL = 0.021;               // so breit (m) ist die Kontur
  const dunkler = new Map();
  const dl = (hex) => { let c = dunkler.get(hex); if (!c) { const p = rgb(hex); c = `rgb(${(p[0] * 0.72 + 8) | 0},${(p[1] * 0.71 + 8) | 0},${(p[2] * 0.76 + 14) | 0})`; dunkler.set(hex, c); } return c; };

  // Eine Linie durch drei Punkte, erst die Kontur, dann die Farbe.
  function glied(c, x0, y0, x1, y1, x2, y2, w, farbe) {
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineTo(x2, y2);
    c.lineWidth = w + 2 * KL; c.strokeStyle = KONTUR; c.stroke();
    c.lineWidth = w; c.strokeStyle = farbe; c.stroke();
  }
  // Knie oder Ellbogen: zwei gleich lange Knochen, geknickt zur Seite (nx, ny).
  const KN = { x: 0, y: 0, ex: 0, ey: 0 };
  function knick(x0, y0, x1, y1, l, nx, ny) {
    let dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1e-6;
    if (L > l * 1.98) { const k = (l * 1.98) / L; dx *= k; dy *= k; L = l * 1.98; }
    const z = Math.sqrt(Math.max(0, l * l - (L * L) / 4)); let px = -dy / L, py = dx / L;
    if (px * nx + py * ny < 0) { px = -px; py = -py; }
    KN.x = x0 + dx / 2 + px * z; KN.y = y0 + dy / 2 + py * z; KN.ex = x0 + dx; KN.ey = y0 + dy;
    return KN;
  }

  // Was sich aus der Haltung ergibt: Achsen des Rumpfs, Kopf.
  function gestell(B, look) {
    const P = B.da, G = B.g || (B.g = {}), L = Math.hypot(P.sx - P.hx, P.sy - P.hy) || 1;
    G.rx = (P.sx - P.hx) / L; G.ry = (P.sy - P.hy) / L; G.vx = P.d * G.ry; G.vy = -P.d * G.rx; G.L = 0.62;
    // Der Kopf hält sich aufrecht, solange er kann; im Flug hängt er am Rumpf.
    const auf = B.fliegt || B.liegt ? 0 : 0.6; let kx = G.rx * (1 - auf) + P.d * 0.03, ky = G.ry * (1 - auf) + auf; const kl = Math.hypot(kx, ky) || 1; kx /= kl; ky /= kl;
    G.kx = kx; G.ky = ky; G.kvx = P.d * ky; G.kvy = -P.d * kx;
    // Im Griff liegt der Kopf an der Schulter des anderen: einen Fingerbreit zurück.
    const vor = B.imGriff ? -0.045 : 0.035; G.kopfX = P.sx + G.rx * 0.07 + kx * 0.13 * look.kopf + G.kvx * vor; G.kopfY = P.sy + G.ry * 0.07 + ky * 0.13 * look.kopf + G.kvy * vor;
    return G;
  }
  const ortX = (B, x, y) => B.da.hx + B.g.vx * x + B.g.rx * y;
  const ortY = (B, x, y) => B.da.hy + B.g.vy * x + B.g.ry * y;

  function maleBein(c, B, look, nah) {
    const P = B.da, G = B.g, b = look.b, fx = nah ? P.ax : P.bx, fy = nah ? P.ay : P.by;
    const hx = P.hx, hy = P.hy, k = knick(hx, hy, fx, fy + 0.075, 0.485, G.vx, G.vy), kx = k.x, ky = k.y, ex = k.ex, ey = k.ey;
    const hose = nah ? look.hose : dl(look.hose), zw = nah ? look.zwilch : dl(look.zwilch), tier = look.was === "muni";
    // Der Schuh: Er steht flach, in der Luft folgt er dem Schienbein.
    const luft = clamp(ey - 0.12, 0, 0.2) * 5; let ux = P.d * (1 - luft * 0.75) + (ey > 0.3 ? (ex - kx) * luft : 0), uy = (ey - ky) * luft * 1.1; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
    c.lineCap = "round"; c.lineJoin = "round";
    glied(c, hx, hy, kx, ky, ex, ey, 0.15 * b + 0.01, hose);
    if (tier) { c.fillStyle = "#2c2024"; c.strokeStyle = KONTUR; c.lineWidth = KL; c.beginPath(); c.ellipse(ex + ux * 0.02, ey - 0.02, 0.1, 0.06, 0, 0, TAU); c.fill(); c.stroke(); } else {
      const w = 0.095; c.beginPath(); c.moveTo(ex - ux * 0.045, ey - uy * 0.045 - 0.02); c.lineTo(ex + ux * 0.14, ey + uy * 0.14 - 0.03);
      c.lineWidth = w + 2 * KL; c.strokeStyle = KONTUR; c.stroke(); c.lineWidth = w; c.strokeStyle = nah ? "#5c4032" : "#40303a"; c.stroke();
    }
    // Licht am Schienbein und die Zwilchhose bis übers Knie
    if (nah) { c.beginPath(); c.moveTo(misch(kx, ex, 0.3) - 0.022, misch(ky, ey, 0.3)); c.lineTo(misch(kx, ex, 0.85) - 0.022, misch(ky, ey, 0.85)); c.lineWidth = 0.028; c.strokeStyle = "rgba(255, 240, 220, 0.28)"; c.stroke(); }
    const zx = misch(hx, kx, 0.88), zy = misch(hy, ky, 0.88); c.lineCap = "butt";
    const nx = kx - hx, ny = ky - hy;
    c.beginPath(); c.moveTo(hx - nx * 0.1, hy - ny * 0.1); c.lineTo(zx, zy); c.lineWidth = 0.215 * b + 0.02 + 2 * KL; c.strokeStyle = KONTUR; c.stroke();
    c.beginPath(); c.moveTo(hx - nx * 0.1, hy - ny * 0.1); c.lineTo(misch(hx, kx, 0.83), misch(hy, ky, 0.83)); c.lineWidth = 0.215 * b + 0.02; c.strokeStyle = zw; c.stroke();
    if (nah) {
      // Falten im Zwilch
      const l = Math.hypot(nx, ny) || 1, qx = -ny / l, qy = nx / l; c.lineCap = "round"; c.lineWidth = 0.013; c.strokeStyle = "rgba(110, 70, 40, 0.6)"; c.beginPath();
      for (const [f, q0, q1] of [[0.3, -0.08, 0.02], [0.46, 0.08, -0.03], [0.66, -0.085, 0.0]]) { c.moveTo(hx + nx * f + qx * q0 * b, hy + ny * f + qy * q0 * b); c.lineTo(hx + nx * (f + 0.06) + qx * q1 * b, hy + ny * (f + 0.06) + qy * q1 * b); }
      c.stroke();
    }
    c.lineCap = "round";
  }

  function maleArm(c, B, look, nah, zx, zy) {
    const G = B.g, b = look.b, x0 = ortX(B, nah ? -0.03 : 0.05, 0.53), y0 = ortY(B, nah ? -0.03 : 0.05, 0.53);
    // Der Ellbogen zeigt nach aussen und zurück.
    const k = knick(x0, y0, zx, zy, 0.35, -G.vx * 0.8 + G.rx * 0.35, -G.vy * 0.8 + G.ry * 0.35);
    const hemd = nah ? look.hemd : dl(look.hemd), haut = nah ? look.haut : dl(look.haut), tier = look.was === "muni";
    glied(c, misch(x0, k.x, 0.75), misch(y0, k.y, 0.75), k.x, k.y, k.ex, k.ey, 0.098 * b, tier ? hemd : haut);
    // Der aufgekrempelte Ärmel
    const ax = misch(k.x, k.ex, 0.14), ay = misch(k.y, k.ey, 0.14);
    glied(c, x0, y0, k.x, k.y, ax, ay, 0.138 * b, hemd);
    if (nah && !tier) { c.beginPath(); c.moveTo(x0, y0); c.lineTo(misch(x0, k.x, 0.9), misch(y0, k.y, 0.9)); c.lineWidth = 0.05; c.strokeStyle = look.hell; c.globalAlpha = 0.6; c.stroke(); c.globalAlpha = 1; }
    c.fillStyle = tier ? "#2c2024" : haut; c.strokeStyle = KONTUR; c.lineWidth = KL; c.beginPath(); c.arc(k.ex, k.ey, 0.062 * (tier ? 1.15 : 1), 0, TAU); c.fill(); c.stroke();
    if (!tier && nah) { c.lineWidth = KL * 0.6; c.beginPath(); for (let i = -1; i <= 1; i += 1) { c.moveTo(k.ex + G.vx * 0.02 + G.rx * 0.026 * i, k.ey + G.vy * 0.02 + G.ry * 0.026 * i); c.lineTo(k.ex + G.vx * 0.055 + G.rx * 0.026 * i, k.ey + G.vy * 0.055 + G.ry * 0.026 * i); } c.stroke(); }
  }

  // Der Rumpf in eigenen Achsen: x nach vorn, y zum Nacken.
  function maleRumpf(c, B, look) {
    const P = B.da, G = B.g, b = look.b, bu = look.bauch, licht = WETTER[A.art]?.licht * P.d > 0;
    c.save(); c.transform(G.vx, G.vy, G.rx, G.ry, P.hx, P.hy);
    // Hals
    if (look.was !== "muni") { c.lineCap = "butt"; const kx = (G.kopfX - P.hx) * G.vx + (G.kopfY - P.hy) * G.vy, ky = (G.kopfX - P.hx) * G.rx + (G.kopfY - P.hy) * G.ry; c.beginPath(); c.moveTo(-0.005, 0.5); c.lineTo(kx * 0.8, ky - 0.02); c.lineWidth = 0.13 + 0.05 * (b - 1) + 2 * KL; c.strokeStyle = KONTUR; c.stroke(); c.lineWidth = 0.13 + 0.05 * (b - 1); c.strokeStyle = look.haut; c.stroke(); c.lineCap = "round"; }
    c.beginPath(); c.moveTo(-0.155 * b, -0.05);
    c.bezierCurveTo(-0.19 * b, 0.12, -0.215 * b, 0.3, -0.2 * b, 0.42);
    c.bezierCurveTo(-0.19 * b, 0.56, -0.12 * b, 0.615, -0.04, 0.62);
    c.bezierCurveTo(0.05 * b, 0.62, 0.13 * b, 0.6, 0.155 * b, 0.49);
    c.bezierCurveTo(0.18 * b, 0.38, 0.15 * b + bu * 1.25, 0.28, 0.15 * b + bu, 0.15);
    c.bezierCurveTo(0.15 * b + bu * 0.9, 0.05, 0.14 * b, 0, 0.14 * b, -0.05); c.closePath();
    c.fillStyle = look.hemd; c.fill();
    // Die Lichtseite als eigene Fläche
    c.globalAlpha = 0.85; c.fillStyle = look.hell; c.beginPath();
    if (licht) { c.moveTo(0.05 * b, 0.56); c.bezierCurveTo(0.12 * b, 0.56, 0.14 * b, 0.44, 0.13 * b + bu * 0.7, 0.3); c.bezierCurveTo(0.13 * b + bu, 0.16, 0.12 * b + bu * 0.6, 0.08, 0.1 * b, 0.05); c.bezierCurveTo(0.03 * b + bu * 0.6, 0.2, 0.09 * b, 0.36, 0.05 * b, 0.56); } else { c.moveTo(-0.08 * b, 0.585); c.bezierCurveTo(-0.17 * b, 0.55, -0.185 * b, 0.42, -0.175 * b, 0.32); c.bezierCurveTo(-0.17 * b, 0.2, -0.155 * b, 0.1, -0.135 * b, 0.05); c.bezierCurveTo(-0.08 * b, 0.2, -0.12 * b, 0.4, -0.08 * b, 0.585); }
    c.fill(); c.globalAlpha = 1;
    muster(c, look, b, bu);
    // Falten: Der Stoff spannt, wo gezogen wird.
    c.lineWidth = 0.011; c.strokeStyle = "rgba(40, 24, 70, 0.45)"; c.beginPath(); c.moveTo(-0.13 * b, 0.1); c.quadraticCurveTo(-0.02, 0.16, 0.02, 0.27); c.moveTo(0.1 * b + bu * 0.6, 0.1); c.quadraticCurveTo(0.03, 0.15, 0, 0.22); c.moveTo(-0.15 * b, 0.42); c.quadraticCurveTo(-0.07, 0.4, -0.03, 0.34); c.stroke();
    // Sägemehl am Rücken
    if (B.staub > 0.02) {
      c.globalAlpha = Math.min(1, B.staub); c.fillStyle = WETTER[A.art].saege[0];
      c.beginPath(); c.ellipse(-0.12 * b, 0.36, 0.055, 0.17 * B.staub + 0.03, 0.1, 0, TAU); c.fill(); c.fillStyle = WETTER[A.art].saege[1];
      for (let i = 0; i < 16; i += 1) { const x = -0.17 + ((i * 37) % 23) / 23 * 0.24, y = 0.08 + ((i * 53) % 29) / 29 * 0.46; c.fillRect(x * b, y, 0.022, 0.014); } c.globalAlpha = 1;
    }
    c.beginPath(); c.moveTo(-0.155 * b, -0.05);
    c.bezierCurveTo(-0.19 * b, 0.12, -0.215 * b, 0.3, -0.2 * b, 0.42);
    c.bezierCurveTo(-0.19 * b, 0.56, -0.12 * b, 0.615, -0.04, 0.62);
    c.bezierCurveTo(0.05 * b, 0.62, 0.13 * b, 0.6, 0.155 * b, 0.49);
    c.bezierCurveTo(0.18 * b, 0.38, 0.15 * b + bu * 1.25, 0.28, 0.15 * b + bu, 0.15);
    c.bezierCurveTo(0.15 * b + bu * 0.9, 0.05, 0.14 * b, 0, 0.14 * b, -0.05);
    c.lineWidth = KL; c.strokeStyle = KONTUR; c.stroke();
    // Das Gesäss der Zwilchhose und der Gurt
    c.fillStyle = look.zwilch; c.beginPath(); c.moveTo(-0.17 * b, 0.05); c.bezierCurveTo(-0.23 * b, -0.04, -0.18 * b, -0.16, -0.06 * b, -0.15); c.lineTo(0.1 * b, -0.13); c.bezierCurveTo(0.17 * b, -0.1, 0.17 * b + bu * 0.4, 0, 0.15 * b + bu * 0.7, 0.05); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(-0.17 * b, 0.05); c.bezierCurveTo(-0.23 * b, -0.04, -0.18 * b, -0.16, -0.06 * b, -0.15); c.moveTo(0.12 * b, -0.12); c.bezierCurveTo(0.17 * b, -0.1, 0.17 * b + bu * 0.4, 0, 0.15 * b + bu * 0.7, 0.05); c.stroke();
    c.beginPath(); c.moveTo(-0.172 * b, 0.055); c.quadraticCurveTo(0, 0.02, 0.15 * b + bu * 0.75, 0.055); c.lineWidth = 0.052 + KL; c.strokeStyle = KONTUR; c.stroke(); c.lineWidth = 0.046; c.strokeStyle = "#7a3f24"; c.stroke();
    c.fillStyle = "#f3cf5a"; c.fillRect(0.1 * b + bu * 0.6, 0.02, 0.045, 0.055);
    if (B.blitz > 0.02) {
      // Für Neue: Der Gurt blitzt, wenn der andere schlecht steht.
      const x = 0.0, y = 0.05, r = 0.1 + 0.16 * B.blitz; c.globalAlpha = B.blitz; c.strokeStyle = "#fff6b0"; c.lineWidth = 0.03; c.beginPath(); for (let i = 0; i < 8; i += 1) { const a = (i / 8) * TAU + state.zeit * 2, r1 = i % 2 ? r * 1.7 : r * 1.25; c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); c.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); } c.stroke(); c.globalAlpha = 1;
    }
    c.restore();
  }
  function blume(c, x, y, r) { c.fillStyle = "#fffdf0"; c.beginPath(); for (let i = 0; i < 6; i += 1) { const a = (i / 6) * TAU; c.moveTo(x, y); c.arc(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7, r * 0.5, 0, TAU); } c.fill(); c.fillStyle = "#e8b83a"; c.beginPath(); c.arc(x, y, r * 0.4, 0, TAU); c.fill(); }
  function muster(c, look, b, bu) {
    const w = look.was;
    if (w === "edelweiss") { for (const [x, y] of [[-0.12, 0.16], [-0.14, 0.33], [-0.1, 0.49], [-0.03, 0.24], [-0.03, 0.41], [0.02, 0.54], [0.06, 0.14], [0.07, 0.32], [0.1, 0.46]]) blume(c, x, y, 0.024); } else if (w === "glatze") { c.lineWidth = 0.018; c.strokeStyle = "#d8505a"; c.beginPath(); for (let i = 0; i < 6; i += 1) { const x = (-0.14 + i * 0.058) * b; c.moveTo(x, 0.06); c.quadraticCurveTo(x + bu * (i / 5) * 1.5, 0.24, x * 0.86, 0.56); } c.stroke(); } else if (w === "schopf") { c.lineWidth = 0.014; c.strokeStyle = "#5f9a5a"; c.beginPath(); for (let i = 0; i < 4; i += 1) { const x = (-0.12 + i * 0.075) * b; c.moveTo(x, 0.06); c.lineTo(x, 0.56); } for (let i = 0; i < 5; i += 1) { c.moveTo(-0.17 * b, 0.12 + i * 0.1); c.lineTo(0.15 * b, 0.12 + i * 0.1); } c.stroke(); } else if (w === "senn") { // Die Sennenkutte: rote Stickerei am Saum und über der Brust
      c.lineWidth = 0.022; c.strokeStyle = "#e0463c"; c.beginPath(); c.moveTo(0.07, 0.6); c.lineTo(0.09, 0.08); c.stroke(); for (const y of [0.16, 0.28, 0.4, 0.52]) blume(c, 0.03, y, 0.02); } else if (w === "lang") { c.lineWidth = 0.012; c.strokeStyle = "#8458b0"; c.beginPath(); for (let i = 0; i < 5; i += 1) { c.moveTo(-0.17 * b, 0.12 + i * 0.1); c.lineTo(0.15 * b, 0.12 + i * 0.1); } c.stroke(); } else if (w === "scheitel") { c.lineWidth = 0.026; c.strokeStyle = "#d8323a"; c.beginPath(); c.moveTo(-0.16 * b, 0.13); c.lineTo(0.11 * b, 0.56); c.stroke(); } else if (w === "locken") { c.lineWidth = 0.02; c.strokeStyle = "#f8e4c0"; c.beginPath(); c.moveTo(-0.05 * b, 0.07); c.lineTo(-0.09 * b, 0.6); c.moveTo(0.06 * b, 0.07); c.lineTo(0.03 * b, 0.6); c.stroke(); } else if (w === "kranz") { c.lineWidth = 0.02; c.strokeStyle = "#d8a83a"; c.beginPath(); c.moveTo(0.05, 0.6); c.lineTo(0.09 + bu * 0.8, 0.09); c.stroke(); for (const y of [0.18, 0.32, 0.46]) { c.fillStyle = "#f3cf5a"; c.beginPath(); c.arc(0.02, y, 0.017, 0, TAU); c.fill(); } } else if (w === "muni") { // Fell, helle Brust
      c.fillStyle = "#e8c8a0"; c.beginPath(); c.ellipse(0.13, 0.32, 0.075, 0.2, 0.1, 0, TAU); c.fill(); c.lineWidth = 0.012; c.strokeStyle = "rgba(60, 28, 16, 0.5)"; c.beginPath(); for (let i = 0; i < 9; i += 1) { const x = -0.2 + (i % 3) * 0.08, y = 0.14 + Math.floor(i / 3) * 0.15; c.moveTo(x, y); c.lineTo(x + 0.02, y - 0.05); } c.stroke(); }
  }

  // Der Kopf in Dreiviertelansicht: x schaut zum anderen, y nach oben. Die
  // Miene: muehe, schreck, freude, wut (0..1), zu (Augen geschlossen).
  function maleKopf(c, B, look, zu) {
    const G = B.g, K1 = look.kopf, w = look.was; c.save(); c.transform(G.kvx * K1, G.kvy * K1, G.kx * K1, G.ky * K1, G.kopfX, G.kopfY); c.lineJoin = "round"; c.lineCap = "round";
    if (w === "muni") { maleMuniKopf(c, B, zu); c.restore(); return; }
    const schr = B.schreck, mue = Math.max(B.muehe, B.wut), fr = B.freude, lw = KL / K1;
    const schmal = w === "lang" ? 0.88 : w === "glatze" ? 1.1 : 1, lang = w === "lang" ? 1.12 : 1;
    // Haar im Nacken
    if (w !== "glatze") { c.fillStyle = look.haar; c.beginPath(); c.ellipse(-0.035, 0.03, 0.135 * schmal, 0.135 * lang, 0, 0, TAU); c.fill(); c.lineWidth = lw; c.strokeStyle = KONTUR; c.stroke(); }
    // Ohr
    c.fillStyle = look.haut; c.strokeStyle = KONTUR; c.lineWidth = lw; const ohr = w === "schopf" ? 1.35 : 1; c.beginPath(); c.ellipse(-0.092 * schmal, -0.005, 0.03 * ohr, 0.043 * ohr, 0.2, 0, TAU); c.fill(); c.stroke();
    // Gesicht
    c.beginPath(); c.moveTo(-0.085 * schmal, 0.06); c.bezierCurveTo(-0.08 * schmal, 0.17 * lang, 0.13 * schmal, 0.17 * lang, 0.128 * schmal, 0.04); c.bezierCurveTo(0.14 * schmal, -0.05, 0.115 * schmal, -0.145 * lang - schr * 0.02, 0.035, -0.15 * lang - schr * 0.025); c.bezierCurveTo(-0.05 * schmal, -0.15 * lang, -0.09 * schmal, -0.07, -0.085 * schmal, 0.06); c.closePath(); c.fill(); c.stroke();
    // Rote Backen von der Anstrengung
    c.globalAlpha = 0.28 + 0.5 * mue; c.fillStyle = "#e8604a"; c.beginPath(); c.ellipse(-0.03, -0.045, 0.034, 0.026, 0, 0, TAU); c.ellipse(0.112 * schmal, -0.045, 0.018, 0.024, 0, 0, TAU); c.fill(); c.globalAlpha = 1;
    // Bart
    if (look.bart) { c.fillStyle = look.haar; c.beginPath(); c.moveTo(-0.088, 0.02); c.bezierCurveTo(-0.11, -0.12, -0.04, -0.235, 0.05, -0.23); c.bezierCurveTo(0.13, -0.22, 0.15, -0.1, 0.128, -0.02); c.bezierCurveTo(0.1, -0.06, 0.0, -0.075, -0.045, -0.03); c.closePath(); c.fill(); c.stroke(); }
    // Augen
    const auf = zu ? 0.08 : clamp(1 - mue * 0.48 + schr * 0.55 - fr * 0.3, 0.16, 1.6), ax = [0.022, 0.092 * schmal];
    if (zu || auf < 0.17) { c.lineWidth = lw * 0.9; c.beginPath(); for (const x of ax) { c.moveTo(x - 0.024, 0.022); c.quadraticCurveTo(x, zu ? 0.008 : 0.036, x + 0.022, 0.022); } c.stroke(); } else {
      c.fillStyle = "#fffdf6"; c.beginPath(); for (const x of ax) { c.moveTo(x + 0.026, 0.022); c.ellipse(x, 0.022, 0.026, 0.028 * auf, 0, 0, TAU); } c.fill();
      c.lineWidth = lw * 0.75; c.beginPath(); for (const x of ax) { c.moveTo(x - 0.027, 0.024); c.ellipse(x, 0.022, 0.027, 0.029 * auf, 0, Math.PI, 0, true); } c.stroke();
      c.fillStyle = "#241b3c"; c.beginPath(); for (const x of ax) { const r = 0.0155 - schr * 0.004; c.moveTo(x + 0.012 + r, 0.02); c.ellipse(x + 0.009 * (1 - schr), 0.02, r, Math.min(r, 0.03 * auf), 0, 0, TAU); } c.fill();
    }
    // Brauen
    const br = 0.062 + schr * 0.032 - mue * 0.016, kipp = mue * 0.024 - schr * 0.02; c.lineWidth = (w === "kranz" || w === "glatze" ? 0.026 : 0.018); c.strokeStyle = w === "glatze" ? "#2c2024" : look.haar; c.beginPath(); c.moveTo(-0.012, br + kipp * 0.7); c.lineTo(0.044, br - kipp); c.moveTo(0.074 * schmal, br - kipp); c.lineTo(0.12 * schmal, br + kipp * 0.7); c.stroke();
    // Mund
    c.strokeStyle = KONTUR; c.lineWidth = lw * 0.8; const mx = 0.062, my = -0.088 * lang;
    if (schr > 0.45) { c.fillStyle = "#7a1c2c"; c.beginPath(); c.ellipse(mx, my - 0.012, 0.026, 0.034 * schr, 0, 0, TAU); c.fill(); c.stroke(); } else if (fr > 0.4) { c.fillStyle = "#fffdf6"; c.beginPath(); c.moveTo(mx - 0.044, my + 0.012); c.quadraticCurveTo(mx, my - 0.058, mx + 0.04, my + 0.012); c.closePath(); c.fill(); c.stroke(); } else if (mue > 0.35) { c.fillStyle = "#fffdf6"; c.beginPath(); c.rect(mx - 0.036, my - 0.016, 0.07, 0.028); c.fill(); c.stroke(); c.lineWidth = lw * 0.4; c.beginPath(); for (let i = 1; i < 4; i += 1) { c.moveTo(mx - 0.036 + i * 0.0175, my - 0.016); c.lineTo(mx - 0.036 + i * 0.0175, my + 0.012); } c.stroke(); } else { c.beginPath(); c.moveTo(mx - 0.024, my); c.quadraticCurveTo(mx, my - 0.006, mx + 0.026, my + 0.004); c.stroke(); }
    // Schnauz
    if (look.schnauz) { const s = look.schnauz, y = -0.052 * lang + schr * 0.012, d = look.dreh ? 0.034 : -0.02 * s; c.fillStyle = look.haar; c.lineWidth = lw * 0.6; c.beginPath(); c.moveTo(mx + 0.006, y + 0.014); c.bezierCurveTo(mx - 0.02 * s, y + 0.02, mx - 0.06 * s, y - 0.004, mx - 0.075 * s, y + d); c.bezierCurveTo(mx - 0.05 * s, y - 0.034 * s, mx - 0.012, y - 0.026, mx + 0.006, y - 0.006); c.bezierCurveTo(mx + 0.02, y - 0.026, mx + 0.044 * s, y - 0.034 * s, mx + 0.062 * s, y + d); c.bezierCurveTo(mx + 0.05 * s, y - 0.004, mx + 0.026 * s, y + 0.02, mx + 0.006, y + 0.014); c.fill(); c.stroke(); }
    // Nase
    c.fillStyle = look.haut; c.strokeStyle = KONTUR; c.lineWidth = lw * 0.8; const nl = w === "lang" ? 1.35 : 1; c.beginPath(); c.moveTo(0.062, 0.022); c.bezierCurveTo(0.075, -0.002, 0.1 * nl, -0.022, 0.092 * nl, -0.038); c.bezierCurveTo(0.082, -0.054, 0.052, -0.05, 0.05, -0.036); c.fill(); c.stroke();
    // Was auf dem Kopf ist
    if (w === "kranz") {
      c.fillStyle = "#6a4a34"; c.beginPath(); c.arc(0.0, 0.05, 0.128, 0.1, Math.PI - 0.1); c.closePath(); c.fill(); c.stroke();
      c.lineWidth = lw * 0.55; for (let i = 0; i < 9; i += 1) { const a = 0.05 + (i / 8) * (Math.PI - 0.1), x = 0.012 + Math.cos(a) * 0.138, y = 0.075 + Math.sin(a) * 0.075; c.fillStyle = i % 2 ? "#3f8a3e" : "#66ae4a"; c.beginPath(); c.ellipse(x, y, 0.043, 0.02, a + 0.9 + (i % 2) * 0.9, 0, TAU); c.fill(); c.stroke(); } c.fillStyle = "#c89048"; for (const a of [0.7, 1.7, 2.6]) { c.beginPath(); c.arc(0.012 + Math.cos(a) * 0.135, 0.07 + Math.sin(a) * 0.075, 0.014, 0, TAU); c.fill(); }
    } else if (w === "glatze") { c.strokeStyle = "rgba(255, 255, 255, 0.75)"; c.lineWidth = 0.018; c.beginPath(); c.arc(0.02, 0.05, 0.075, 1.6, 2.5); c.stroke(); c.fillStyle = look.haar; c.beginPath(); c.ellipse(-0.092, 0.045, 0.02, 0.042, 0.2, 0, TAU); c.fill(); } else if (w === "senn") {
      c.fillStyle = look.haar; c.beginPath(); c.ellipse(-0.085, 0.05, 0.028, 0.05, 0, 0, TAU); c.fill(); c.fillStyle = "#1f1b2c"; c.beginPath(); c.moveTo(-0.115, 0.075); c.bezierCurveTo(-0.1, 0.21, 0.12, 0.21, 0.125, 0.085); c.quadraticCurveTo(0, 0.12, -0.115, 0.075); c.fill(); c.stroke(); c.strokeStyle = "#e0a83a"; c.lineWidth = 0.014; c.beginPath(); c.moveTo(-0.106, 0.098); c.quadraticCurveTo(0.005, 0.138, 0.118, 0.105); c.stroke(); for (const x of [-0.05, 0.01, 0.07]) blume(c, x, 0.145, 0.014);
    } else {
      c.fillStyle = look.haar; c.beginPath();
      if (w === "locken") { for (let i = 0; i < 9; i += 1) { const a = -0.12 + (i / 8) * (Math.PI + 0.55), x = 0.005 + Math.cos(a) * 0.112, y = 0.062 + Math.sin(a) * 0.085; c.moveTo(x + 0.043, y); c.arc(x, y, 0.043, 0, TAU); } c.fill(); c.lineWidth = lw * 0.5; for (let i = 0; i < 6; i += 1) { const a = 0.2 + (i / 5) * 2.7; c.beginPath(); c.arc(0.005 + Math.cos(a) * 0.115, 0.065 + Math.sin(a) * 0.09, 0.024, a, a + 3.6); c.stroke(); } } else if (w === "schopf") { c.moveTo(-0.12, 0.03); c.bezierCurveTo(-0.15, 0.13, -0.09, 0.2, -0.05, 0.17); c.lineTo(-0.02, 0.215); c.lineTo(0.025, 0.175); c.lineTo(0.075, 0.205); c.lineTo(0.085, 0.158); c.lineTo(0.145, 0.15); c.bezierCurveTo(0.13, 0.11, 0.1, 0.1, 0.09, 0.085); c.bezierCurveTo(0.02, 0.115, -0.05, 0.1, -0.072, 0.03); c.closePath(); c.fill(); c.stroke(); } else { const h = w === "lang" ? 0.03 : 0; c.moveTo(-0.115, -0.01); c.bezierCurveTo(-0.16, 0.1, -0.08, 0.2 + h, 0.03, 0.182 + h); c.bezierCurveTo(0.11, 0.18 + h, 0.142, 0.13, 0.13, 0.072 + h); c.bezierCurveTo(0.1, 0.12 + h, 0.02, 0.115 + h, -0.03, 0.105 + h); c.bezierCurveTo(-0.06, 0.09, -0.07, 0.05, -0.072, 0.0); c.closePath(); c.fill(); c.stroke(); if (w === "scheitel") { c.strokeStyle = "rgba(255, 230, 200, 0.6)"; c.lineWidth = 0.01; c.beginPath(); c.moveTo(-0.02, 0.175); c.quadraticCurveTo(0.0, 0.14, 0.03, 0.11); c.stroke(); } }
    }
    c.restore();
  }
  function maleMuniKopf(c, B, zu) {
    const schr = B.schreck, wut = Math.max(B.wut, B.muehe), lw = KL * 0.75; c.strokeStyle = KONTUR; c.lineWidth = lw;
    // Hörner
    c.fillStyle = "#f3e6c4"; for (const [x, s] of [[-0.05, -1], [0.07, 1]]) { c.beginPath(); c.moveTo(x - 0.03, 0.1); c.bezierCurveTo(x + s * 0.06, 0.13, x + s * 0.13, 0.16, x + s * 0.11, 0.25); c.bezierCurveTo(x + s * 0.06, 0.2, x + s * 0.02, 0.17, x + 0.03, 0.13); c.closePath(); c.fill(); c.stroke(); }
    // Ohren
    c.fillStyle = "#7a4426"; c.beginPath(); c.ellipse(-0.14, 0.065, 0.062, 0.03, -0.35 - schr * 0.5, 0, TAU); c.fill(); c.stroke();
    // Schädel und Maul
    c.fillStyle = "#8a4e2c"; c.beginPath(); c.moveTo(-0.1, 0.03); c.bezierCurveTo(-0.1, 0.16, 0.12, 0.17, 0.125, 0.06); c.bezierCurveTo(0.14, 0.01, 0.18, -0.05, 0.19, -0.09); c.bezierCurveTo(0.16, -0.18, 0.02, -0.17, 0, -0.11); c.bezierCurveTo(-0.04, -0.07, -0.1, -0.04, -0.1, 0.03); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = "#e8c0a0"; c.beginPath(); c.ellipse(0.105, -0.095, 0.092, 0.058, -0.12, 0, TAU); c.fill(); c.stroke();
    // Stirnlocke
    c.fillStyle = "#5c3018"; c.beginPath(); for (let i = 0; i < 5; i += 1) { const x = -0.04 + i * 0.03; c.moveTo(x + 0.028, 0.115); c.arc(x, 0.115 - (i % 2) * 0.02, 0.028, 0, TAU); } c.fill();
    // Nüstern, Maul, Ring
    c.fillStyle = "#4a2028"; c.beginPath(); c.ellipse(0.085, -0.075, 0.014 + wut * 0.006, 0.012 + wut * 0.008, 0, 0, TAU); c.ellipse(0.15, -0.08, 0.013 + wut * 0.006, 0.012 + wut * 0.008, 0, 0, TAU); c.fill();
    c.lineWidth = lw * 0.9; c.beginPath(); if (schr > 0.4) { c.ellipse(0.11, -0.13, 0.03, 0.02, 0, 0, TAU); c.fill(); } else { c.moveTo(0.05, -0.12); c.quadraticCurveTo(0.11, -0.14, 0.17, -0.118); } c.stroke();
    c.strokeStyle = "#f3cf5a"; c.lineWidth = 0.014; c.beginPath(); c.arc(0.12, -0.112, 0.024, Math.PI * 1.02, TAU * 0.99); c.stroke();
    // Augen
    c.strokeStyle = KONTUR; c.lineWidth = lw * 0.8;
    if (zu) { c.beginPath(); c.moveTo(-0.005, 0.03); c.lineTo(0.035, 0.025); c.moveTo(0.075, 0.03); c.lineTo(0.11, 0.025); c.stroke(); } else { const a = clamp(1 - wut * 0.4 + schr * 0.6, 0.4, 1.6); c.fillStyle = "#fffdf6"; c.beginPath(); c.ellipse(0.015, 0.03, 0.025, 0.025 * a, 0, 0, TAU); c.moveTo(0.113, 0.03); c.ellipse(0.092, 0.03, 0.021, 0.025 * a, 0, 0, TAU); c.fill(); c.stroke(); c.fillStyle = "#241b3c"; c.beginPath(); c.arc(0.024, 0.027, 0.012, 0, TAU); c.arc(0.099, 0.027, 0.011, 0, TAU); c.fill(); c.lineWidth = 0.016; c.beginPath(); c.moveTo(-0.018, 0.07 + schr * 0.02); c.lineTo(0.04, 0.058 - wut * 0.018 + schr * 0.03); c.moveTo(0.072, 0.058 - wut * 0.018 + schr * 0.03); c.lineTo(0.118, 0.07 + schr * 0.02); c.stroke(); }
  }
  // Was der Muni um den Hals trägt, und sein Schwanz.
  function maleMuniSchmuck(c, B) {
    const wipp = Math.sin(state.zeit * 6) * 0.03, x0 = ortX(B, 0.02, 0.6), y0 = ortY(B, 0.02, 0.6), x1 = ortX(B, 0.2 + wipp, 0.4), y1 = ortY(B, 0.2 + wipp, 0.4);
    c.lineWidth = 0.06 + KL; c.strokeStyle = KONTUR; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(ortX(B, 0.16, 0.56), ortY(B, 0.16, 0.56), x1, y1); c.stroke(); c.lineWidth = 0.05; c.strokeStyle = "#c8323a"; c.stroke();
    c.fillStyle = "#e0b048"; c.strokeStyle = KONTUR; c.lineWidth = KL; c.beginPath(); c.moveTo(x1 - 0.05, y1 + 0.02); c.bezierCurveTo(x1 - 0.1, y1 - 0.05, x1 - 0.1, y1 - 0.12, x1 - 0.06, y1 - 0.17); c.lineTo(x1 + 0.06, y1 - 0.17); c.bezierCurveTo(x1 + 0.1, y1 - 0.12, x1 + 0.1, y1 - 0.05, x1 + 0.05, y1 + 0.02); c.closePath(); c.fill(); c.stroke();
    for (let i = 0; i < 5; i += 1) { const f = i / 4, x = ortX(B, -0.12 + f * 0.26, 0.64 - f * 0.06), y = ortY(B, -0.12 + f * 0.26, 0.64 - f * 0.06); c.fillStyle = ["#d8443c", "#fffdf0", "#f3c93a", "#e87aa0", "#fffdf0"][i]; c.beginPath(); c.arc(x, y, 0.038, 0, TAU); c.fill(); c.lineWidth = KL * 0.6; c.stroke(); }
  }
  function maleSchwanz(c, B) {
    const w = Math.sin(state.zeit * 5) * 0.1, x = ortX(B, -0.26, 0), y = ortY(B, -0.26, 0), ex = ortX(B, -0.44 + w, -0.38), ey = ortY(B, -0.44 + w, -0.38);
    c.lineWidth = 0.04 + KL * 1.4; c.strokeStyle = KONTUR; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(ortX(B, -0.42, 0.06), ortY(B, -0.42, 0.06), ex, ey); c.stroke(); c.lineWidth = 0.04; c.strokeStyle = "#7a4426"; c.stroke(); c.fillStyle = "#4a2614"; c.beginPath(); c.ellipse(ex, ey - 0.05, 0.045, 0.085, w * 2, 0, TAU); c.fill(); c.lineWidth = KL * 0.8; c.strokeStyle = KONTUR; c.stroke();
  }

  // ---------------------------------------------------------------------------
  // Die Fläche und die Kamera
  // ---------------------------------------------------------------------------
  const view = { px: 1, cssW: 0, cssH: 0, pw: 0, ph: 0, s: 100, boden: 500, rang0: 400, rang1: 250, vorn: 80, hoch: true, guete: 1, langsam: 0, schnell: 0, decke: 1, fest: false };
  const cam = { x: 0, y: 0, wx: 0, wy: 0 };

  function buildPlatz() {
    const platz = shell.el("div", "hos-platz");
    feld = shell.el("div", "hos-feld");
    if (!canvas) { canvas = document.createElement("canvas"); canvas.className = "hos-canvas"; g = canvas.getContext("2d", { alpha: false }); }
    feld.append(canvas);
    platz.append(feld);
    return platz;
  }

  function messen() {
    if (!canvas || !feld) return;
    const cssW = Math.max(80, feld.clientWidth), cssH = Math.max(80, feld.clientHeight);
    // Auf grossen Bildschirmen genügen gut zwei Millionen Bildpunkte.
    const px = Math.round(Math.min(shellApi.bildpunkte(cssW, cssH, 2), Math.max(1, Math.sqrt(2.4e6 / (cssW * cssH)))) * view.guete * 100) / 100;
    if (cssW === view.cssW && cssH === view.cssH && px === view.px) return;
    view.cssW = cssW; view.cssH = cssH; view.px = px; view.hoch = cssH > cssW;
    view.pw = Math.max(2, Math.round(cssW * px)); view.ph = Math.max(2, Math.round(cssH * px));
    canvas.width = view.pw; canvas.height = view.ph;
    // Hochkant füllen die beiden die Breite; quer sieht man den ganzen Ring.
    view.s = view.hoch ? Math.min(cssW / 2.75, cssH / 5.4) : Math.min(cssW / 4.6, cssH / 4.1);
    view.boden = Math.round(cssH * (view.hoch ? 0.7 : 0.785));
    view.rang0 = Math.round(view.boden - 1.02 * view.s);
    view.rang1 = Math.round(Math.max(cssH * (view.hoch ? 0.36 : 0.3), view.rang0 - 1.5 * view.s));
    view.vorn = Math.round(cssH * (view.hoch ? 0.13 : 0.115));
    // Die Schichten passen nicht mehr: beide neu.
    const art = A.art || "morgen";
    A.art = ""; B.art = ""; A.fertig = false; B.fertig = false; malplan = []; wechsel = 1;
    wetterZeigen(art, true);
  }
  // Flüssig geht vor scharf (wie game-shell.js, bildpunkte – nur früher).
  function gueteTakt(sekunden) {
    if (view.fest) return;
    if (sekunden > 0.027) view.langsam += Math.min(sekunden, 0.1); else view.langsam = Math.max(0, view.langsam - sekunden * 0.5);
    if (view.langsam > 1.4 && view.guete > 0.6) { view.guete = Math.round((view.guete - 0.2) * 10) / 10; view.langsam = 0; }
  }

  function kameraTakt(dt) {
    const I = state.ich.da, E = state.er.da, S = state.S, da = S.ph !== "wechsel" && !(S.ph === "griff" && Math.abs(E.hx - I.hx) > 1.7);
    const W = view.cssW / view.s, zx = clamp(da ? (I.hx + E.hx) / 2 : I.hx * 0.75 + 0.1, -RAND_X, RAND_X), a = dt === null ? 1 : 1 - Math.exp(-dt * (Math.abs(zx - cam.x) > W * 0.2 ? 6 : 3.2));
    cam.x += (zx - cam.x) * a;
    // Wer sehr hoch fliegt, nimmt den Blick mit hinauf.
    const top = Math.max(I.hy, I.sy, E.hy, E.sy) + 0.42, platz = (view.boden - view.cssH * 0.13) / view.s;
    cam.y += (Math.max(0, top - platz) - cam.y) * (dt === null ? 1 : 1 - Math.exp(-dt * 9));
    const st = ruhig() ? 0 : state.stoss * state.stoss * 7;
    cam.wx = st * Math.sin(state.zeit * 83); cam.wy = Math.abs(st * Math.cos(state.zeit * 61));
  }

  // ---------------------------------------------------------------------------
  // Was fliegt: Sägemehl, Schnauben, Hüte, Schweiss, Halme
  // ---------------------------------------------------------------------------
  const TEILE_N = 240;
  const teile = Array.from({ length: TEILE_N }, () => ({ da: false, nr: 0, x: 0, y: 0, vx: 0, vy: 0, l: 0, max: 1, g: 0.02, w: 0, dw: 0, c: "#fff", vorn: true }));
  let teilI = 0;
  function teil(nr, x, y, vx, vy, max, gr, c, vorn = true) {
    for (let k = 0; k < 40; k += 1) { teilI = (teilI + 1) % TEILE_N; if (!teile[teilI].da) break; }
    const t = teile[teilI]; t.da = true; t.nr = nr; t.x = x; t.y = y; t.vx = vx; t.vy = vy; t.l = max; t.max = max; t.g = gr; t.w = streu(3); t.dw = streu(9); t.c = c; t.vorn = vorn;
    return t;
  }
  const wenige = (n) => (ruhig() ? Math.ceil(n / 3) : n);
  function spaene(x, y, n, kraft = 1, dx = 0) {
    const F = WETTER[A.art].saege;
    for (let i = 0; i < wenige(n); i += 1) teil(0, x + streu(0.12 * kraft), y + Math.random() * 0.05, streu(1.5 * kraft) + dx, (0.8 + Math.random() * 2.6) * kraft, 0.5 + Math.random() * 0.7, 0.014 + Math.random() * 0.02, F[i % 3], i % 4 !== 0);
  }
  function staub(x, y, n, kraft = 1) { for (let i = 0; i < wenige(n); i += 1) teil(1, x + streu(0.3 * kraft), y + 0.05, streu(1.3 * kraft), 0.25 + Math.random() * 0.6 * kraft, 0.45 + Math.random() * 0.45, 0.08 + Math.random() * 0.1 * kraft, WETTER[A.art].saege[1], i % 2 === 0); }
  function schnauben(B) { const G = B.g; if (!G) return; const d = B.da.d; for (let i = 0; i < wenige(5); i += 1) teil(2, G.kopfX + d * 0.2, G.kopfY - 0.06, d * (0.9 + Math.random() * 1.1), -0.35 + streu(0.3), 0.3 + Math.random() * 0.25, 0.04 + Math.random() * 0.03, "#ffffff"); }
  function schweiss(B, n) { const G = B.g; if (!G) return; for (let i = 0; i < wenige(n); i += 1) teil(4, G.kopfX, G.kopfY + 0.1, streu(1.8), 0.9 + Math.random() * 1.2, 0.5, 0.02, "#cfeeff"); }
  function huete(n) { const b = view.cssW / view.s; for (let i = 0; i < wenige(n); i += 1) teil(3, cam.x + streu(b * 0.5), (view.boden - misch(view.rang1, view.rang0, 0.35 + Math.random() * 0.6)) / view.s, streu(0.8), 2.4 + Math.random() * 2.2, 1.9, 0.11 + Math.random() * 0.03, ["#f0d488", "#3e5a44", "#f0d488", "#4a3a52"][i % 4], false); }
  function teileTakt(dt) {
    const wind = state.windBild;
    for (const t of teile) {
      if (!t.da) continue;
      t.l -= dt; if (t.l <= 0) { t.da = false; continue; }
      const G = t.nr === 0 ? 9 : t.nr === 3 ? 3.6 : t.nr === 4 ? 8 : 0, luft = t.nr === 1 || t.nr === 2 ? 2.6 : t.nr === 0 ? 0.9 : 0.4;
      t.vy -= G * dt; t.vx += (wind * 3.2 - t.vx * luft) * dt; if (t.nr === 1 || t.nr === 2) t.vy -= t.vy * luft * dt;
      t.x += t.vx * dt; t.y += t.vy * dt; t.w += t.dw * dt;
      if (t.y < 0 && t.nr !== 5) { t.y = 0; t.vy *= -0.15; t.vx *= 0.4; t.dw = 0; if (t.nr === 0 || t.nr === 4) t.l = Math.min(t.l, 0.25); }
    }
  }
  function maleTeile(c, vorn) {
    for (let nr = 0; nr < 6; nr += 1) for (const t of teile) {
      if (!t.da || t.nr !== nr || t.vorn !== vorn) continue;
      const u = t.l / t.max;
      if (nr === 0) { c.fillStyle = t.c; c.fillRect(t.x - t.g, t.y, t.g * 2, t.g); } else if (nr === 1 || nr === 2) { c.globalAlpha = (nr === 1 ? 0.42 : 0.8) * Math.min(1, u * 2); c.fillStyle = t.c; c.beginPath(); c.arc(t.x, t.y, t.g * (1.9 - u), 0, TAU); c.fill(); c.globalAlpha = 1; } else if (nr === 3) {
        c.save(); c.translate(t.x, t.y); c.rotate(t.w * 0.3); c.globalAlpha = Math.min(1, u * 4); c.fillStyle = t.c; c.strokeStyle = KONTUR; c.lineWidth = 0.012; c.beginPath(); c.ellipse(0, 0, t.g, t.g * 0.26, 0, 0, TAU); c.fill(); c.stroke(); c.beginPath(); c.arc(0, 0.01, t.g * 0.52, 0, Math.PI); c.closePath(); c.fill(); c.stroke(); c.fillStyle = "#c8323a"; c.fillRect(-t.g * 0.5, 0.01, t.g, t.g * 0.16); c.restore(); c.globalAlpha = 1;
      } else if (nr === 4) { c.fillStyle = t.c; c.beginPath(); c.ellipse(t.x, t.y, t.g * 0.8, t.g * 1.5, 0, 0, TAU); c.fill(); } else { c.globalAlpha = Math.min(1, u * 3) * 0.9; c.strokeStyle = t.c; c.lineWidth = 0.014; c.beginPath(); c.moveTo(t.x, t.y); c.lineTo(t.x + Math.cos(t.w) * t.g, t.y + Math.sin(t.w) * t.g); c.stroke(); c.globalAlpha = 1; }
    }
  }

  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  const weltAn = () => { const m = view.s * view.px; g.setTransform(m, 0, 0, -m, view.pw / 2 - cam.x * m + cam.wx * view.px, (view.boden + cam.y * view.s + cam.wy) * view.px); };
  const bildX = (x) => view.cssW / 2 + (x - cam.x) * view.s + cam.wx;
  const bildY = (y) => view.boden + (cam.y - y) * view.s + cam.wy;

  // Wie hoch das Publikum an dieser Stelle gerade aufspringt (0..1).
  function sprung(f) {
    let v = state.jubel * (0.55 + 0.45 * Math.sin(state.zeit * 10 + f * 17));
    if (state.welle >= 0) { const d = Math.abs(f - state.welle) / 0.17; if (d < 1) v = Math.max(v, 0.5 + 0.5 * Math.cos(d * Math.PI)); }
    return v;
  }
  const STREIFEN = 14;
  // Himmel, Volk und Boden eines Wetters, je von x0 bis x1 (Bildpunkte): so
  // lassen sich beim Wechsel zwei Bilder nebeneinanderlegen, ohne etwas
  // doppelt zu malen.
  function legeHimmel(Z, dy, x0, x1) {
    const sx = clamp(Math.round((cam.x + RAND_X) * 0.1 * view.s * view.px), 0, Z.himmel.width - view.pw), h = Z.himmel.height;
    g.drawImage(Z.himmel, sx + x0, 0, x1 - x0, h, x0, dy, x1 - x0, h);
  }
  function legeVolk(Z, dy, x0, x1) {
    const p = view.px, m = view.s * p, W = view.pw, y1 = Math.round(view.rang1 * p - 0.6 * m) + dy, vh = Z.volk.height, sx = clamp(Math.round((cam.x + RAND_X) * 0.3 * m) + Math.round(cam.wx * p), 0, Z.volk.width - W);
    if (state.jubel < 0.03 && state.welle < 0) { g.drawImage(Z.volk, sx + x0, 0, x1 - x0, vh, x0, y1, x1 - x0, vh); return; }
    const b = Math.ceil(W / STREIFEN);
    for (let i = 0; i < STREIFEN; i += 1) {
      const a = Math.max(x0, i * b), e = Math.min(x1, i * b + b, W); if (e <= a) continue;
      const v = sprung((i + 0.5) / STREIFEN), auf = Math.round(v * 0.09 * m);
      g.drawImage(v > 0.3 || state.jubel > 0.45 ? Z.jubel : Z.volk, sx + a, 0, e - a, vh, a, y1 - auf, e - a, vh);
    }
  }
  function legeBoden(Z, dy, x0, x1) {
    const p = view.px, sx = clamp(Math.round((cam.x + RAND_X) * view.s * p) - Math.round(cam.wx * p), 0, Z.boden.width - view.pw), y2 = Math.round(view.rang0 * p) + dy, h = Z.boden.height;
    g.drawImage(Z.boden, sx + x0, 0, x1 - x0, h, x0, y2, x1 - x0, h);
  }
  function maleSchichten(dy) {
    const W = view.pw;
    if (wechsel >= 1 || !B.fertig) { legeHimmel(A, dy, 0, W); maleFahnen(dy); legeVolk(A, dy, 0, W); legeBoden(A, dy, 0, W); return; }
    // Das neue Wetter zieht von links über den Platz: Nur am weichen Rand
    // liegen beide Bilder übereinander.
    const rand = Math.round(W * 0.26), n = 6, f = Math.round(wechsel * (W + rand)), ab = clamp(f - rand, 0, W);
    for (let k = 0; k < 3; k += 1) {
      const lege = k === 0 ? legeHimmel : k === 1 ? legeVolk : legeBoden;
      if (ab > 0) lege(A, dy, 0, ab);
      if (ab < W) lege(B, dy, ab, W);
      for (let i = 0; i < n; i += 1) {
        const a = clamp(f - rand + Math.round((rand * i) / n), 0, W), e = clamp(f - rand + Math.round((rand * (i + 1)) / n), 0, W);
        if (e > a) { g.globalAlpha = 1 - (i + 0.5) / n; lege(A, dy, a, e); g.globalAlpha = 1; }
      }
      if (k === 0) maleFahnen(dy);
    }
  }

  // Fahnen am oberen Rand: Sie zeigen den Wind.
  const FAHNEN = [[0.07, 0], [0.27, 1], [0.8, 2]];
  function maleFahnen(dy) {
    const p = view.px, m = view.s * p, W = view.pw, wind = state.windBild, zug = clamp(0.35 + Math.abs(wind) * 0.8, 0, 1), s = wind < -0.05 ? -1 : 1, x0 = -(cam.x * 0.3) * m;
    g.lineJoin = "round";
    for (const [f, art] of FAHNEN) {
      const rand = (f - 0.5) * (f - 0.5) * 4, x = W * f + x0, y = view.rang1 * p + dy - m * (0.34 + 0.2 * rand), b = 0.4 * m, h = 0.4 * m, t = state.zeit * (2.6 + 3.4 * Math.abs(wind)) + f * 9;
      g.lineWidth = Math.max(2, 0.03 * m); g.strokeStyle = KONTUR; g.beginPath(); g.moveTo(x, y - 0.04 * m); g.lineTo(x, y + 0.95 * m); g.stroke();
      const wy = (u) => Math.sin(t - u * 4.4) * 0.05 * m * u + (1 - zug) * u * u * 0.3 * m, wx = (u) => x + s * u * b * (0.72 + 0.28 * zug);
      const flaeche = (u0, u1, v0, v1) => { g.beginPath(); for (let i = 0; i <= 5; i += 1) { const u = u0 + ((u1 - u0) * i) / 5; if (i) g.lineTo(wx(u), y + wy(u) + v0 * h); else g.moveTo(wx(u), y + wy(u) + v0 * h); } for (let i = 5; i >= 0; i -= 1) { const u = u0 + ((u1 - u0) * i) / 5; g.lineTo(wx(u), y + wy(u) + v1 * h); } g.closePath(); };
      if (art === 0) { g.fillStyle = "#d8232e"; flaeche(0, 1, 0, 1); g.fill(); g.fillStyle = "#fff"; flaeche(0.4, 0.6, 0.2, 0.8); g.fill(); flaeche(0.2, 0.8, 0.4, 0.6); g.fill(); } else if (art === 1) { g.fillStyle = "#f8f4e6"; flaeche(0, 1, 0, 0.5); g.fill(); g.fillStyle = "#2f62b4"; flaeche(0, 1, 0.5, 1); g.fill(); } else { g.fillStyle = "#f3c93a"; flaeche(0, 1, 0, 1); g.fill(); g.fillStyle = "#c8232e"; flaeche(0, 1, 0.38, 0.62); g.fill(); }
      flaeche(0, 1, 0, 1); g.lineWidth = Math.max(1.5, 0.016 * m); g.strokeStyle = KONTUR; g.stroke();
    }
  }

  // Wohin die Hände greifen.
  function haende(B, O, rolle, dt) {
    const H = B.hand || (B.hand = { nx: 0, ny: 1, fx: 0, fy: 1, neu: true }), t = state.zeit; let nx, ny, fx, fy;
    const greift = rolle === "griff";
    if (greift) { nx = ortX(O, 0.0, 0.07); ny = ortY(O, 0.0, 0.07); fx = ortX(O, 0.1, 0.12); fy = ortY(O, 0.1, 0.12); } else if (rolle === "flug") { const a = t * 11; nx = ortX(B, 0.25 * Math.cos(a), 0.95 + 0.16 * Math.sin(a)); ny = ortY(B, 0.25 * Math.cos(a), 0.95 + 0.16 * Math.sin(a)); fx = ortX(B, -0.4 + 0.15 * Math.sin(a), 0.78); fy = ortY(B, -0.4 + 0.15 * Math.sin(a), 0.78); } else if (rolle === "liegt") { nx = ortX(B, -0.12, 1.02); ny = Math.max(0.06, ortY(B, -0.12, 1.02)); fx = ortX(B, 0.42, 0.66); fy = Math.max(0.06, ortY(B, 0.42, 0.66)); } else if (rolle === "jubel") { const a = Math.sin(t * 9) * 0.05; nx = ortX(B, 0.12 + a, 1.16); ny = ortY(B, 0.12 + a, 1.16); fx = ortX(B, -0.12 - a, 1.14); fy = ortY(B, -0.12 - a, 1.14); } else if (rolle === "wischen") { const a = Math.sin(t * 17) * 0.13; nx = ortX(O, -0.2, 0.34 + a); ny = ortY(O, -0.2, 0.34 + a); fx = ortX(B, 0.3, 0.2); fy = ortY(B, 0.3, 0.2); } else if (rolle === "geht") { const a = Math.sin(B.gang * 7) * 0.24; nx = ortX(B, a, -0.08); ny = ortY(B, a, -0.08); fx = ortX(B, -a, -0.08); fy = ortY(B, -a, -0.08); } else { // bereit: die Arme vor, die Hände offen
      const a = Math.sin(t * 3.2) * 0.03; nx = ortX(B, 0.46, 0.3 + a); ny = ortY(B, 0.46, 0.3 + a); fx = ortX(B, 0.5, 0.44 - a); fy = ortY(B, 0.5, 0.44 - a); }
    const k = H.neu ? 1 : 1 - Math.exp(-dt * (greift ? 26 : 15)); H.neu = false;
    H.nx += (nx - H.nx) * k; H.ny += (ny - H.ny) * k; H.fx += (fx - H.fx) * k; H.fy += (fy - H.fy) * k;
    return H;
  }

  function maleSchatten(B) {
    const P = B.da, w = WETTER[A.art], hoch = clamp((Math.min(P.hy, P.sy) - 0.55) / 2, 0, 1), x = (P.hx * 2 + P.sx + P.ax + P.bx) / 5, breit = Math.max(0.36, Math.abs(P.sx - P.hx) * 0.8 + 0.2, Math.abs(P.ax - P.bx) * 0.62 + 0.14) * (1 - hoch * 0.35);
    g.fillStyle = w.schatten; g.beginPath(); g.ellipse(x + w.lang * 0.3, -0.03, breit + Math.abs(w.lang) * 0.3, 0.075 * (1 - hoch * 0.4), 0, 0, TAU); g.fill();
  }

  // Die beiden, ineinander verhakt: erst was hinten liegt, dann was vorn.
  function malePaar(dt) {
    const S = state.S, I = state.ich, E = state.er, LI = AUSSEHEN.ich, LE = AUSSEHEN[S.er.art.art], zeigeE = S.ph !== "wechsel";
    const verhakt = zeigeE && S.griff > 0.45 && !I.fliegt && !E.fliegt && !I.liegt && !E.liegt; I.imGriff = verhakt; E.imGriff = verhakt;
    gestell(I, LI); if (zeigeE) gestell(E, LE);
    const griff = zeigeE && S.griff > 0.45, nah = Math.abs(I.da.hx - E.da.hx) < 1.1;
    const alt = state.alt;
    let rI = "bereit", rE = "bereit";
    if (I.fliegt) rI = "flug"; else if (I.liegt) rI = "liegt"; else if (griff || (E.fliegt && nah && E.steigt)) rI = "griff"; else if (alt && alt.t > 0.25 && alt.t < 1.05 && S.ph !== "kampf") rI = "wischen"; else if (I.jubel > 0) rI = "jubel";
    if (E.fliegt) rE = "flug"; else if (E.liegt) rE = "liegt"; else if (griff || (I.fliegt && nah && I.steigt)) rE = "griff"; else if (E.jubel > 0) rE = "jubel";
    if (alt) maleAlt(alt, dt);
    const hI = haende(I, rI === "wischen" ? alt.B : E, rI, dt), hE = zeigeE ? haende(E, I, rE, dt) : null, zuI = I.liegt && S.aus, zuE = E.liegt && S.ph === "platt";
    if (zeigeE) { if (LE.was === "muni") maleSchwanz(g, E); maleArm(g, E, LE, false, hE.fx, hE.fy); maleBein(g, E, LE, false); }
    maleArm(g, I, LI, false, hI.fx, hI.fy); maleBein(g, I, LI, false);
    if (zeigeE) maleBein(g, E, LE, true);
    maleBein(g, I, LI, true);
    if (zeigeE) { maleRumpf(g, E, LE); if (LE.was === "muni") maleMuniSchmuck(g, E); maleKopf(g, E, LE, zuE || E.blinzeln < 0.12); }
    maleRumpf(g, I, LI); maleKopf(g, I, LI, zuI || I.blinzeln < 0.12);
    if (zeigeE) maleArm(g, E, LE, true, hE.nx, hE.ny);
    maleArm(g, I, LI, true, hI.nx, hI.ny);
  }
  // Der Verlierer: steht auf, lässt sich abwischen und geht aus dem Ring.
  function maleAlt(alt, dt) {
    const B = alt.B, L = AUSSEHEN[alt.art], S = state.S;
    gestell(B, L);
    const h = haende(B, B, alt.t < 0.5 ? "bereit" : "geht", dt);
    if (L.was === "muni") maleSchwanz(g, B);
    maleArm(g, B, L, false, h.fx, h.fy); maleBein(g, B, L, false); maleBein(g, B, L, true); maleRumpf(g, B, L); if (L.was === "muni") maleMuniSchmuck(g, B); maleKopf(g, B, L, alt.t < 0.3); maleArm(g, B, L, true, h.nx, h.ny);
    return S;
  }

  // Die Ansage: Er scharrt, und im Sägemehl wächst die Richtung, in die er gleich will.
  function maleAnsage() {
    // Auch die Antwort auf einen Lupf ins Leere sieht man kommen – nur kürzer.
    const S = state.S, I = S.ki, k = I.konter > 0; if (S.ph !== "kampf" || (!k && I.ph !== "ansage" && I.ph !== "angriff")) return;
    const u = k ? clamp(1.25 - I.konter / S.er.art.konter, 0, 1) : I.ph === "angriff" ? 1 : clamp(I.t / S.er.art.ansage, 0, 1), mx = (state.ich.da.hx + state.er.da.hx) / 2, weg = !k && I.ph === "angriff" ? clamp(1 - I.t * 2.2, 0, 1) : 1, s = I.R;
    g.lineCap = "round"; g.lineJoin = "round";
    for (let i = 0; i < 3; i += 1) {
      const da = clamp(u * 3.4 - i, 0, 1); if (da <= 0 || weg <= 0) continue;
      const x = mx + s * (-0.42 + i * 0.4 + (!k && I.ph === "angriff" ? I.t * 1.3 : 0)), y = -0.42, gr = 0.12 + 0.03 * i;
      g.globalAlpha = da * weg; g.beginPath(); g.moveTo(x - s * gr, y + gr * 0.75); g.lineTo(x + s * gr * 0.7, y); g.lineTo(x - s * gr, y - gr * 0.75);
      g.lineWidth = 0.125; g.strokeStyle = KONTUR; g.stroke(); g.lineWidth = 0.082; g.strokeStyle = !k && I.ph === "angriff" ? "#ffe07a" : "#e8402e"; g.stroke();
    }
    g.globalAlpha = 1;
  }

  const SCHRIFT = '"Iowan Old Style", "Palatino Linotype", Palatino, "Book Antiqua", Georgia, serif';
  function schrift(text, x, y, gr, farbe, a = 1, art = "800") {
    g.globalAlpha = a; g.font = `${art} ${Math.round(gr)}px ${SCHRIFT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round"; g.miterLimit = 2;
    g.lineWidth = gr * 0.24; g.strokeStyle = KONTUR; g.strokeText(text, x, y); g.fillStyle = farbe; g.fillText(text, x, y); g.globalAlpha = 1;
  }

  function maleWetter() {
    const p = view.px, W = view.cssW, H = view.cssH, t = state.zeit, wind = state.windBild, w = A.art;
    g.setTransform(p, 0, 0, p, 0, 0);
    if (w === "gewitter" && !ruhig()) {
      g.strokeStyle = "rgba(205, 225, 240, 0.5)"; g.lineWidth = 1.3; g.beginPath();
      for (let i = 0; i < 74; i += 1) { const v = 900 + (i % 5) * 170, x = ((i * 137.5 + t * 120) % (W + 80)) - 20, y = ((i * 211.7 + t * v) % (H + 60)) - 40, l = 13 + (i % 4) * 5; g.moveTo(x, y); g.lineTo(x - l * 0.24, y + l); }
      g.stroke();
    }
    // Die Böe: geschwungene Linien, wie Hodler Wind gemalt hätte.
    if (Math.abs(wind) > 0.04) {
      const s = wind < 0 ? -1 : 1; g.strokeStyle = "#fff4dc"; g.lineCap = "round";
      for (let i = 0; i < 9; i += 1) { const f = (t * (0.7 + (i % 3) * 0.22) + i * 0.37) % 1.3, x = s > 0 ? (f - 0.2) * W : (1.2 - f) * W, y = H * (0.2 + 0.62 * ((i * 0.618) % 1)), l = W * 0.2; g.globalAlpha = Math.min(0.75, Math.abs(wind)) * Math.sin(clamp(f / 1.3, 0, 1) * Math.PI); g.lineWidth = 2 + (i % 3); g.beginPath(); g.moveTo(x - s * l, y + 7); g.bezierCurveTo(x - s * l * 0.5, y - 12, x - s * l * 0.2, y + 12, x, y); g.quadraticCurveTo(x + s * 20, y - 11, x + s * 7, y - 19); g.stroke(); }
      g.globalAlpha = 1;
    }
    if (state.blitz > 0.02) { g.globalAlpha = state.blitz * 0.5; g.fillStyle = "#e8f2ff"; g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
  }

  function maleTafeln() {
    const p = view.px, W = view.cssW, H = view.cssH, S = state.S, frei = shellApi.frei?.() || 0; g.setTransform(p, 0, 0, p, 0, 0);
    for (const s of state.schilder) { const u = s.l / s.max, auf = 1 - u, x = clamp(bildX(s.x), 46, W - 46), y = Math.max(frei + 30, bildY(s.y) - (1 - (1 - auf) * (1 - auf)) * 0.36 * view.s), gr = s.g * clamp(view.s / 128, 0.72, 1.7) * (1 + 0.45 * Math.max(0, u - 0.84) * 6); schrift(s.text, x, y, gr, s.c, Math.min(1, u * 3.2)); }
    // Wer da kommt
    const b = state.banner;
    if (b && b.t < b.max && state.phase !== "bereit") {
      const a = Math.max(0, Math.min(1, b.t * 5, (b.max - b.t) * 3)), gr = clamp(W * 0.082, 21, Math.min(H * 0.085, 62)), y = Math.max(frei + gr * 0.9, H * (view.hoch ? 0.135 : 0.12)) - (1 - Math.min(1, b.t * 5)) * 14;
      schrift(b.gross, W / 2, y, gr, "#fff3cf", a); if (b.klein) schrift(b.klein, W / 2, y + gr * 0.92, clamp(gr * 0.5, 14, 30), "#ffe0a0", a, "700"); if (b.wetter) schrift(b.wetter, W / 2, y + gr * 1.6, clamp(gr * 0.47, 13, 25), "#d4ecff", a, "italic 700");
    }
    // Für Neue: was jetzt hilft, gleich über den Köpfen
    const h = state.hinweis;
    if (h && h.a > 0.02) {
      // Quer am Handy ist über den Köpfen kein Platz: dann unter die Füsse.
      const gr = clamp(Math.min(W, H) * 0.055, 18, 38), oben = Math.max(frei + 96, bildY(1.98)), y = oben + gr > bildY(1.72) ? bildY(-0.5) : oben; g.font = `800 ${Math.round(gr)}px ${SCHRIFT}`; const b1 = g.measureText(h.text).width + gr * 1.3;
      g.globalAlpha = h.a * 0.86; g.fillStyle = KONTUR; g.beginPath(); if (g.roundRect) g.roundRect(W / 2 - b1 / 2, y - gr * 0.86, b1, gr * 1.72, gr * 0.5); else g.rect(W / 2 - b1 / 2, y - gr * 0.86, b1, gr * 1.72); g.fill(); g.globalAlpha = 1;
      schrift(h.text, W / 2, y + 1, gr, h.c, h.a);
    }
    return S;
  }

  // Ein Wimpel mit Namen für jeden, der dieselben Gänge schon geschwungen hat.
  const geister = [];
  function maleGeister() {
    geister.length = 0;
    if (!gegner || state.phase === "bereit") return;
    (window.LernappGeist?.orte?.(gegner) || []).forEach((o, i) => { if (i > 4 || o.ziel) return; geister.push({ ...o, sx: view.cssW * [0.2, 0.8, 0.5, 0.35, 0.65][i], sy: view.rang0 + 0.2 * view.s + (i > 1 ? -18 : 0), weit: "" }); });
    if (geister.length) window.LernappGeist.namen(g, geister, { breit: view.cssW, hoch: view.cssH });
  }

  function zeichnen() {
    if (!state.S || !view.pw || !A.fertig) return;
    const f = (state.phase === "spiel" || state.phase === "zuschauen") && !state.halt ? clamp(state.rest / K.TAKT_MS, 0, 1) : 1;
    for (const B1 of [state.ich, state.er]) { const v = B1.vor, j = B1.jetzt, d = B1.da; d.hx = misch(v.hx, j.hx, f); d.hy = misch(v.hy, j.hy, f); d.sx = misch(v.sx, j.sx, f); d.sy = misch(v.sy, j.sy, f); d.ax = misch(v.ax, j.ax, f); d.ay = misch(v.ay, j.ay, f); d.bx = misch(v.bx, j.bx, f); d.by = misch(v.by, j.by, f); d.d = j.d; }
    kameraTakt(bildDt === null ? null : bildDt);
    KONTUR = WETTER[A.art].kontur;
    g.setTransform(1, 0, 0, 1, 0, 0);
    const dy = Math.round((cam.y * view.s * 0.9 + cam.wy) * view.px);
    if (dy > 0) { g.fillStyle = WETTER[A.art].himmel[0]; g.fillRect(0, 0, view.pw, dy); }
    maleSchichten(dy);
    maleGeister();
    weltAn();
    // Abdrücke im Sägemehl
    const w = WETTER[A.art];
    for (const a of state.spuren) { g.globalAlpha = Math.min(0.6, a.a); g.fillStyle = w.saege[2]; g.beginPath(); g.ellipse(a.x, -0.05 - a.y, a.g, a.g * 0.17, 0, 0, TAU); g.fill(); g.fillStyle = w.saege[1]; g.beginPath(); g.ellipse(a.x + 0.03, -0.09 - a.y, a.g * 0.82, a.g * 0.11, 0, 0, TAU); g.fill(); } g.globalAlpha = 1;
    maleSchatten(state.ich); if (state.S.ph !== "wechsel") maleSchatten(state.er); if (state.alt) maleSchatten(state.alt.B);
    maleTeile(g, false);
    maleAnsage();
    malePaar(bildDt || 0.016);
    maleTeile(g, true);
    // Die erste Reihe
    const Z = A, p = view.px, m = view.s * p, W = view.pw, sx = clamp(Math.round((cam.x + RAND_X) * 1.35 * m), 0, Z.vorn.width - W), hopp = Math.round((state.jubel * Math.abs(Math.sin(state.zeit * 8)) * 0.11 + 0.012 * Math.sin(state.zeit * 1.7)) * m);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(Z.vorn, sx, 0, W, Z.vorn.height, 0, view.ph - Math.round(view.vorn * p) - hopp, W, Z.vorn.height);
    maleWetter();
    maleTafeln();
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function poseNehmen(P, F) {
    P.hx = F.hx; P.hy = F.hy; P.sx = F.sx; P.sy = F.sy; P.d = F.d;
    P.ax = F.f[0].x; P.ay = F.f[0].y; P.bx = F.f[1].x; P.by = F.f[1].y;
  }
  const poseKopie = (A1, B1) => { for (const k in B1) A1[k] = B1[k]; };
  function posenNehmen(S, beide) {
    poseKopie(state.ich.vor, state.ich.jetzt); poseNehmen(state.ich.jetzt, S.ich);
    poseKopie(state.er.vor, state.er.jetzt); poseNehmen(state.er.jetzt, S.er);
    if (beide) { poseKopie(state.ich.vor, state.ich.jetzt); poseKopie(state.er.vor, state.er.jetzt); }
  }

  const WETTER_TEXT = { foehn: "Föhn: Die Böen schieben euch beide", gewitter: "Gewitter: Das Sägemehl wird rutschig" };
  function schild(text, x, y, c, gr = 30, l = 1.3) { state.schilder.push({ text, x, y, c, g: gr, l, max: l }); }
  function spur(x, gr) { if (state.spuren.length > 11) state.spuren.shift(); state.spuren.push({ x, y: Math.random() * 0.12, g: gr, a: 0.75 }); }

  // Was der Kern meldet, wird Bild und Klang.
  function ereignisse(S) {
    for (const e of S.ereignis) {
      const a = e.art, B1 = e.d > 0 ? state.ich : state.er;
      if (a === "tritt") { spaene(e.x, 0.02, 2, 0.45); ton("hosenlupf.scharren", { laut: 0.16 + 0.1 * Math.random(), hoehe: 0.9 + 0.2 * Math.random() }, 120); } else if (a === "gang") { ton("hosenlupf.stoff", { laut: 0.75 }, 200); schweiss(state.er, 2); } else if (a === "lupf") {
        ton("hosenlupf.stoff", { laut: e.gut ? 0.95 : 0.6, hoehe: e.d > 0 ? 1 : 0.85 }, 90); ton("hosenlupf.keuchen", { laut: e.gut ? 0.8 : 0.55, hoehe: e.d > 0 ? 1.06 : 0.86 }, 120);
        B1.muehe = 1; spaene((state.ich.jetzt.hx + state.er.jetzt.hx) / 2, 0.02, e.gut ? 16 : 6, e.gut ? 1 : 0.6); state.raunen = Math.min(1, state.raunen + (e.gut ? 0.8 : 0.35));
        if (!e.gut) schweiss(B1, 5);
      } else if (a === "flug") { state.raunen = 1; B1.schreck = 1; ton("hosenlupf.raunen", { laut: 0.8 }, 300); if (state.banner) state.banner.t = Math.max(state.banner.t, state.banner.max - 0.33); } else if (a === "nachlupf") { ton("hosenlupf.keuchen", { laut: 0.9, hoehe: 1.15 }, 60); ton("hosenlupf.stoff", { laut: 1 }, 60); schild(`+${K.NACH_P}`, e.x, e.y + 0.6, "#ffe07a", 27, 0.9); spaene(e.x, e.y, 14, 0.9); state.jubel = Math.max(state.jubel, 0.6); } else if (a === "aufprall") {
        const v = clamp(e.v / 7, 0.3, 1); ton("hosenlupf.aufprall", { laut: 0.55 + 0.45 * v }, 90); spaene(e.x, 0.04, 34 * v + 10, 0.7 + v * 0.75); staub(e.x, 0.04, 9 * v + 3, 0.7 + v * 0.6); spur(e.x, 0.42); state.stoss = Math.max(state.stoss, v); if (state.phase === "spiel") state.halt = 0.055 * v; B1.staub = Math.max(B1.staub, 0.7);
      } else if (a === "stolpern") { if (e.ganz) { state.er.schreck = 0.8; schweiss(state.er, 6); state.raunen = Math.min(1, state.raunen + 0.5); ton("hosenlupf.stolpern", { laut: 0.6 }, 100); } else ton("hosenlupf.stoff", { laut: 0.3, hoehe: 1.2 }, 160); spaene(e.x, 0.02, e.ganz ? 12 : 5, 0.7); } else if (a === "ansage") { state.ansageT = 0; ton("hosenlupf.schnauben", { laut: 0.85, hoehe: S.er.art.art === "muni" ? 0.62 : S.er.art.m > 1.3 ? 0.82 : 1 }, 200); } else if (a === "angriff") { ton("hosenlupf.keuchen", { laut: 0.75, hoehe: S.er.art.m > 1.3 ? 0.74 : 0.9 }, 120); spaene(state.er.jetzt.hx, 0.02, 9, 0.8, -e.R * 0.8); } else if (a === "sieg") siegFeiern(S, e); else if (a === "verloren") niederlage(S, e); else if (a === "wechsel") {
        const n = bildVonEinem(); for (const k of ["vor", "jetzt", "da"]) poseKopie(n[k], state.er[k]); n.staub = 1;
        state.alt = { B: n, art: S.alt.art.art, t: 0, von: Object.assign({}, state.er.da), x: 0 }; if (S.wetter !== A.art) { wetterZeigen(S.wetter, false); state.neuesWetter = WETTER_TEXT[S.wetter] || ""; if (S.wetter === "gewitter") { state.blitz = ruhig() ? 0 : 1; ton("hosenlupf.donner", { laut: 0.6 }, 0); } }
      } else if (a === "kommt") {
        const neu = bildVonEinem(); state.er = neu; poseNehmen(neu.jetzt, S.er); poseKopie(neu.vor, neu.jetzt); poseKopie(neu.da, neu.jetzt); banner(S, e.wer, e.nr);
      } else if (a === "boe") { state.boeR = e.R; ton("hosenlupf.boe", { laut: 0.8 }, 300); }
    }
    S.ereignis.length = 0;
  }
  function banner(S, wer, nr) {
    const L = AUSSEHEN[wer]; state.banner = { t: 0, max: S.er.doppel ? 1.8 : 2.7, gross: S.er.doppel ? "Der andere Zwilling" : L.name, klein: S.er.doppel ? "" : L.art, wetter: state.neuesWetter || "" }; state.neuesWetter = ""; void nr;
  }
  function siegFeiern(S, e) {
    const gross = clamp(e.w / 10, 0.2, 1); state.jubel = 0.75 + 0.35 * gross; if (e.w >= 6) state.welle = -0.15;
    state.ich.freude = 1; state.ich.jubel = 0.55; state.er.staub = 1; state.lernt += 1;
    if (e.note) schild(`+${e.note}`, e.x - 0.34, 0.75, "#fff3cf", 31, 1.35); else { state.banner = { t: 0, max: 1.6, gross: "Er steht wieder auf!", klein: "", wetter: "" }; }
    schild(`+${e.w}`, e.x + (e.note ? 0.36 : 0), 1.02, "#ffd24a", 27 + 12 * gross, 1.55);
    if (e.w >= 5) huete(4 + e.w * 1.4);
    ton("hosenlupf.jubel", { laut: 0.55 + 0.45 * gross }, 200); if (e.note) for (let i = 0; i < 5; i += 1) ton("hosenlupf.treicheln", { laut: (0.2 + 0.22 * gross) * (1 - i * 0.12), note: [55, 60, 53, 62, 57][i], verzoegerung: 0.25 + i * 0.17 + Math.random() * 0.05 }, 0);
    if (e.w >= 7 || S.er.art.art === "boeser" || S.er.art.art === "muni") ton("hosenlupf.jauchzer", { laut: 0.6, hoehe: 0.94 + Math.random() * 0.12 }, 900);
    kids()?.vibrate?.(16);
  }
  function niederlage(S, e) {
    state.endet = state.zeit; state.dauer = S.ms; state.grund = S.grund; state.ich.staub = 1; state.er.freude = 1; state.er.jubel = 1.4; state.jubel = 0.5; ton("hosenlupf.jubel", { laut: 0.45 }, 200); ton("hosenlupf.raunen", { laut: 0.9 }, 0); staub(e.x, 0.05, 8, 1); kids()?.vibrate?.([30, 40, 60]);
  }

  // Ein Schritt des Kerns mit allem, was daran hängt.
  function schrittTun(S, l, r) {
    kern.schritt(S, l, r);
    if (S.aus && !state.endet) { state.endet = state.zeit; state.dauer = S.ms; }
    posenNehmen(S, false);
    if (S.ereignis.length) ereignisse(S);
    if (S.punkte !== state.punkte) { state.punkte = S.punkte; shell.setCount(state.punkte); }
  }

  const ziel = { a: 0, b: 0, c: 0 };
  function ortVon(S) { ziel.a = Math.round(S.ich.hx * 100); ziel.b = Math.round(S.er.hx * 100); return ziel; }

  function spielTakt(dt) {
    const S = state.S;
    if (state.halt > 0) { state.halt -= dt; return; }
    state.rest = Math.min(state.rest + dt * 1000, 400);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      let l, r;
      if (state.autopilot) { const z = kern.lotse(S); l = z[0]; r = z[1]; } else {
        const hoch = tasten.hoch || tipp.hoch > 0;
        l = hoch || haelt("links") || tipp.links; r = hoch || haelt("rechts") || tipp.rechts;
        tipp.links = false; tipp.rechts = false; if (tipp.hoch > 0) tipp.hoch -= K.TAKT_MS;
      }
      // Die Probe: für jeden ihrer Schritte links (1) und rechts (2).
      const i = S.tick % K.EIN;
      if (i === 0) state.probe = 0;
      state.probe |= ((l ? 1 : 0) | (r ? 2 : 0)) << (2 * i);
      schrittTun(S, l, r);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) { const o = ortVon(S); o.c = state.probe; gegner?.takt(state.punkte, o); }
      if (state.halt > 0) break;
    }
    if (S.aus) state.rest = 0;
  }

  // Nach dem Ende rechnet die Physik fürs Auge weiter: Einer liegt, einer steht.
  function nachher(dt) {
    const S = state.S; state.nachRest = Math.min(0.1, state.nachRest + dt);
    S.ich.schlaff = 1; S.ich.dir = 0; S.er.dir = 0; S.er.scharrt = false; S.griff = Math.max(0, S.griff - dt * 6); S.wind = 0;
    while (state.nachRest >= K.TAKT_MS / 1000) { state.nachRest -= K.TAKT_MS / 1000; for (let k = 0; k < K.UNTER; k += 1) kern.unterschritt(S); posenNehmen(S, false); S.er.schlaff = Math.max(0, S.er.schlaff - 0.011); S.er.flug = 0; }
    S.ereignis.length = 0;
  }

  function mienen(dt) {
    const S = state.S, I = S.ich, E = S.er, bI = state.ich, bE = state.er, kampf = S.ph === "kampf" && !S.aus, k = 1 - Math.exp(-dt * 11);
    const zieh = (B1, n, z, s = k) => { B1[n] += (z - B1[n]) * s; };
    for (const [B1, F, O] of [[bI, I, E], [bE, E, I]]) {
      B1.fliegt = F.flug > 0; B1.steigt = F.hv > 0.5; B1.liegt = F.flug <= 0 && (F.sy < 0.55 || (S.ph === "platt" && F.sy < 0.8));
      B1.jubel = Math.max(0, B1.jubel - dt); B1.blinzeln = B1.blinzeln <= 0 ? 1 + Math.random() * 3 : B1.blinzeln - dt;
      const schlecht = kampf && F.stand < 0.22 && O.lupf <= 0;
      zieh(B1, "muehe", kampf ? clamp(0.3 + (F.dir ? 0.35 : 0) + (F.lupf > 0 ? 0.6 : 0), 0, 1) : 0);
      zieh(B1, "schreck", F.flug > 0 ? 1 : kampf && F.wackel > 0 ? 0.75 : schlecht ? 0.35 : B1.liegt ? 0.2 : 0, F.flug > 0 ? k * 1.6 : k * 0.7);
      zieh(B1, "freude", B1.jubel > 0 || (S.ph === "wechsel" && B1 === bI) || (S.aus && B1 === bE) ? 1 : 0, k * 0.7);
      B1.staub = Math.max(0, B1.staub - dt * 0.05);
    }
    zieh(bE, "wut", kampf && (S.ki.ph === "ansage" || S.ki.ph === "angriff") ? 1 : 0);
    const reif = kampf && E.flug <= 0 && I.lupf <= 0 && I.pause <= 0 && Math.max(kern.lupfWert(I, E, 1), kern.lupfWert(I, E, -1)) > K.LUPF_MIN + 0.03;
    zieh(bE, "blitz", reif && state.neuling && state.lernt < 4 ? 1 : 0, k * 1.5);
    hinweise(S, reif, dt);
  }
  // Wer erst ein, zwei Runden hatte, liest in den ersten Gängen mit.
  function hinweise(S, reif, dt) {
    const h = state.hinweis, I = S.ki; let text = "", c = "#fff3cf";
    if (state.neuling && state.lernt < 3 && S.ph === "kampf" && !S.aus && S.er.flug <= 0 && S.ich.flug <= 0) {
      if (reif && I.ph !== "ansage") { text = state.beruehrung ? "Jetzt beide: Lupf!" : "Jetzt ↑: Lupf!"; c = "#ffe07a"; } else if (I.ph === "ansage" || (I.ph === "angriff" && I.t < 0.2)) { text = I.R < 0 ? "Halte rechts dagegen!" : "Halte links dagegen!"; c = "#ffb08a"; } else if (S.ich.wackel > 0) text = S.ich.hx < S.er.hx ? "Zu früh! Halte rechts dagegen!" : "Zu früh! Halte links dagegen!";
    }
    if (text) { h.text = text; h.c = c; h.a = Math.min(1, h.a + dt * 9); } else h.a = Math.max(0, h.a - dt * 5);
  }

  function altTakt(dt) {
    const a = state.alt; if (!a) return;
    const P = a.B.da, V = a.von, S = state.S; a.t += dt; const t = a.t;
    a.B.gang += dt; a.B.schreck = 0; a.B.muehe = Math.max(0, 0.6 - t); a.B.freude = t > 0.9 ? 0.7 : 0; a.B.blinzeln = a.B.blinzeln <= 0 ? 2 : a.B.blinzeln - dt;
    // Aufstehen: von den Schultern über die Knie auf die Füsse.
    const u = clamp(t / 0.62, 0, 1), k = u * u * (3 - 2 * u), geht = Math.max(0, t - 1.05), ab = V.hx + (V.hx < state.ich.da.hx ? -1 : 1) * 0.0;
    if (geht > 0 && !a.weg) a.weg = -1;                       // nach links hinaus: Von rechts kommt schon der Nächste
    const s = a.weg || 0, x = ab + s * (geht * 1.5 + Math.max(0, geht - 0.2) * 0.8), wipp = Math.abs(Math.sin(a.B.gang * 7)) * 0.03;
    P.d = s || (ab < state.ich.da.hx ? 1 : -1) * (t > 0.3 ? -1 : 1);
    if (t <= 0.3) P.d = V.d;
    P.hx = misch(V.hx, x, k); P.hy = misch(V.hy, 0.76 + (s ? wipp : 0), k); const zx = misch(V.sx, x + P.d * 0.1, k), zy = misch(V.sy, 1.36 + (s ? wipp : 0), k), L = Math.hypot(zx - P.hx, zy - P.hy) || 1;
    P.sx = P.hx + ((zx - P.hx) / L) * 0.62; P.sy = P.hy + ((zy - P.hy) / L) * 0.62;
    const g1 = Math.sin(a.B.gang * 7), sch = s ? 0.26 : 0; P.ax = misch(V.ax, x - 0.14 + g1 * sch, k); P.bx = misch(V.bx, x + 0.14 - g1 * sch, k); P.ay = misch(V.ay, s ? Math.max(0, Math.cos(a.B.gang * 7)) * 0.1 : 0, k); P.by = misch(V.by, s ? Math.max(0, -Math.cos(a.B.gang * 7)) * 0.1 : 0, k);
    if (t > 0.35 && t < 1.05) { a.B.staub = Math.max(0.08, a.B.staub - dt * 1.35); if (Math.random() < dt * 40) spaene(P.sx, P.sy - 0.2, 1, 0.5); if (Math.floor(t * 5.4) !== Math.floor((t - dt) * 5.4)) ton("hosenlupf.wischen", { laut: 0.45 }, 100); }
    if (Math.abs(P.hx - cam.x) > view.cssW / view.s / 2 + 0.7 || t > 7) state.alt = null;
  }

  function nebenbei(dt) {
    const S = state.S, laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    state.stoss = Math.max(0, state.stoss - dt * 3.4);
    state.jubel = Math.max(0, state.jubel - dt * (state.jubel > 0.5 ? 0.38 : 0.6)); state.raunen = Math.max(0, state.raunen - dt * 0.8);
    if (state.welle >= 0 || state.welle < -0.01) { if (state.welle > -0.9) { state.welle += dt * 0.95; if (state.welle > 1.2) state.welle = -1; } }
    for (let i = state.schilder.length - 1; i >= 0; i -= 1) { state.schilder[i].l -= dt; if (state.schilder[i].l <= 0) state.schilder.splice(i, 1); }
    if (state.banner && laeuft) state.banner.t += dt;
    for (const s of state.spuren) s.a = Math.max(0.16, s.a - dt * 0.05);
    if (wechsel < 1) wechsel = Math.min(1, wechsel + dt / 0.9); else malTakt();
    // Der Wind: Die Böe sieht man, bevor sie drückt.
    const vorher = S.boe.R && S.boe.t < K.BOE_A ? S.boe.R * 0.45 * clamp(S.boe.t / 0.5, 0, 1) : 0, zielWind = S.wetter === "foehn" ? S.wind || vorher : S.wetter === "gewitter" ? -0.12 : 0;
    state.windBild += (zielWind - state.windBild) * Math.min(1, dt * 8);
    if (Math.abs(state.windBild) > 0.2 && Math.random() < dt * (ruhig() ? 8 : 30)) { const s = state.windBild < 0 ? -1 : 1, b = view.cssW / view.s; teil(5, cam.x - s * (b / 2 + 0.2), Math.random() * 2.4, s * (4 + Math.random() * 3), streu(0.6), 1.3, 0.05 + Math.random() * 0.06, Math.random() < 0.5 ? "#f3d590" : "#c8944a", Math.random() < 0.7); }
    // Er scharrt: Bei jedem Zug spritzt Sägemehl nach hinten, und er schnaubt.
    if (laeuft && S.er.scharrt && S.ph === "kampf") {
      const t0 = state.ansageT; state.ansageT += dt; if (Math.floor(t0 / 0.3) !== Math.floor(state.ansageT / 0.3)) { const F = S.er.f[0].x > S.er.f[1].x === S.er.d < 0 ? S.er.f[0] : S.er.f[1]; spaene(F.x, 0.03, 7, 0.75, -S.er.d * 1.6); schnauben(state.er); ton("hosenlupf.scharren", { laut: 0.5 }, 140); }
    }
    if (S.wetter === "gewitter" && laeuft) { state.blitzT -= dt; if (state.blitzT < 0) { state.blitzT = 5 + Math.random() * 6; if (!ruhig()) state.blitz = 1; ton("hosenlupf.donner", { laut: 0.4 }, 0); } }
    state.blitz = Math.max(0, state.blitz - dt * 3.2);
    mienen(dt); altTakt(dt); teileTakt(dt);
    // Das nächste Wetter malen, solange dieses noch steht.
    if (laeuft) { let w = ""; for (let i = 1; i < 5 && !w; i += 1) { const n = kern.wetterBei(S.gang + i); if (n !== A.art) w = n; } if (w) wetterVorbereiten(w); } else if (state.endet && A.art !== "morgen") wetterVorbereiten("morgen");
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Ist es aus, läuft die Uhr weiter, und die Aufzeichnung hält den letzten
    // Ort fest: So sieht man das Ende beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      ziel.c = state.probe | AUS;
      gegner?.takt(state.punkte, ziel);
    }
    if (state.endet && (state.phase === "spiel" || state.phase === "zuschauen")) {
      nachher(dt);
      if (state.zeit - state.endet >= ENDE_T && state.phase === "spiel") { finish(); return; }
    }
    if (state.phase === "bereit") warten(dt);
    nebenbei(dt);
    klangTakt();
  }
  // Vor dem Start stehen sie sich gegenüber und atmen.
  function warten() {
    const S = state.S, a = Math.sin(state.zeit * 2.6) * 0.012;
    posenNehmen(S, true); state.ich.jetzt.sy += a; state.er.jetzt.sy -= a; state.ich.vor.sy = state.ich.jetzt.sy; state.er.vor.sy = state.er.jetzt.sy;
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const echt = Math.max(0, (now - last) / 1000), dt = Math.min(echt, 0.05);
    last = now;
    messen();
    takt(dt);
    if (!frame) return;
    bildDt = dt;
    zeichnen();
    if (state.phase === "spiel" || state.phase === "zuschauen") gueteTakt(echt);
  }
  let bildDt = null;

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf: Der Zufall hält die Saat (geist.js, zuschauer),
  // startRun stellt damit dieselben Gegner auf, und der Kern rechnet Schritt
  // für Schritt neu – mit genau den Zügen von damals.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    kulisseAn();
    banner(state.S, state.S.er.art.art, 0);
  }

  function zuschauenTakt() {
    const lauf = zuschauer?.lauf, S = state.S;
    if (!lauf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), lauf.dauer), P = K.EIN * K.TAKT_MS;
    let n = 0;
    while (!state.endet && !S.aus && S.ms + K.TAKT_MS <= t + 1e-6 && n < 200) {
      // Die Züge dieses Schritts stehen in der Probe am Ende seiner 33 ms.
      const i = S.tick % K.EIN, bis = (S.tick - i) / K.EIN + 1;
      if (i === 0 || state.probe < 0) { const o = lauf.ort(Math.min(bis * P, lauf.dauer)); state.probe = o ? Math.round(o.c) || 0 : 0; }
      const c = state.probe >> (2 * i);
      schrittTun(S, Boolean(c & 1), Boolean(c & 2));
      n += 1;
      // Damals war hier Schluss – auch wenn beide hier noch stehen (eine sehr
      // lange Aufzeichnung ist dünner).
      if (!S.aus && i === K.EIN - 1 && state.probe & AUS) { S.aus = true; state.endet = state.zeit; state.dauer = S.ms; }
    }
    state.halt = 0;
    state.rest = clamp(t - S.ms, 0, K.TAKT_MS);
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt mit dem ersten Druck – oder im Live-Modus zum
  // gemeinsamen Start (game-shell.js, live.los). Der Druck zählt schon.
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    shell.setPhase("play");
    gegner?.los();
    kulisseAn();
    banner(state.S, state.S.er.art.art, 0);
    ton("hosenlupf.raunen", { laut: 0.5 }, 0);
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
    state.S.ereignis.length = 0;
    state.phase = "bereit";
    state.punkte = 0;
    state.grund = "";
    state.endet = 0;
    state.dauer = 0;
    state.rest = 0; state.nachRest = 0;
    state.probe = 0;
    state.ich = bildVonEinem(); state.er = bildVonEinem(); state.alt = null;
    posenNehmen(state.S, true);
    state.schilder.length = 0; state.spuren.length = 0;
    state.stoss = 0; state.halt = 0; state.jubel = 0; state.raunen = 0; state.welle = -1; state.blitz = 0; state.blitzT = 4; state.windBild = 0; state.ansageT = 0;
    state.banner = null; state.neuesWetter = ""; state.lernt = 0; state.hinweis = { text: "", c: "#fff", a: 0 };
    for (const t of teile) t.da = false;
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    allesLos();
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt hos-prompt", "");
    shell.play.append(promptEl, buildPlatz());
    if (state.neuling) handZeigen();
    if (!view.cssW) A.art = "morgen";
    messen();
    wetterZeigen("morgen", true);
    promptSetzen();
    cam.x = 0; cam.y = 0; bildDt = null;
    zeichnen();

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  // Der Satz vor dem ersten Druck.
  let promptEl = null;
  function promptSetzen() {
    if (!promptEl) return;
    const text = state.beruehrung
      ? "Links oder rechts halten drückt ihn dorthin, beide zugleich lupft. Wirf ihn, sobald er wankt!"
      : "← oder → halten drückt ihn dorthin, ↑ lupft. Wirf ihn, sobald er wankt!";
    if (promptEl.textContent !== text) promptEl.textContent = text;
  }
  // Für Neue: links und rechts ein Feld, bis sie beide Seiten gehalten haben.
  let handEl = null;
  function handZeigen() {
    handEl = shell.el("div", "hos-haende");
    for (const s of ["links", "rechts"]) handEl.append(shell.el("span", `hos-hand hos-hand-${s}${state.beruehrung ? "" : " hos-hand-taste"}`, state.beruehrung ? "halten" : s === "links" ? "←" : "→"));
    feld.append(handEl);
  }
  function handTakt(seite) {
    const h = handEl?.querySelector(`.hos-hand-${seite}`);
    if (h) h.classList.add("hos-hand-fertig");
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

  function grundText() {
    const L = AUSSEHEN[state.grund];
    return L ? `${L.name} hat dich auf den Rücken gelegt` : "";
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
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    // Gleich unter der Zahl, wie sie zustande kam. Darunter, woran es endete.
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: [
        { was: `${S.siege} ${S.siege === 1 ? "Gang" : "Gänge"} gewonnen`, punkte: S.siege * K.NOTE },
        { was: "Würfe", mal: "Höhe und Drehung", punkte: S.wuerfe },
      ],
      detail: [grundText(), `${Math.round((state.dauer || S.ms) / 1000)} Sekunden`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
    // Auf der Tafel in Ruhe den Morgen malen: Der nächste Lauf soll sofort da sein.
    if (A.art !== "morgen") morgenMalen();
  }
  function morgenMalen() {
    if (state.phase !== "ende" || A.art === "morgen") return;
    wechsel = 1;
    if (!malplan.length) { if (B.art === "morgen" && B.fertig) return; wetterVorbereiten("morgen"); } else if (B.art !== "morgen") { malplan = []; B.art = ""; wetterVorbereiten("morgen"); }
    malTakt();
    window.setTimeout(morgenMalen, 16);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Hosenlupf",
    area: "geschwindigkeit",
    accent: "#D8483A",
    accentDark: "#7c2418",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "swissWrestling", fassung: "h1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "swissWrestling", host, art: "tempo", fassung: "h1", zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Finger und Maus: Es zählt, in welcher Hälfte gedrückt wurde – auch mehrere
  // Finger zugleich. Wer einen Finger rasch nach oben zieht, lupft.
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (state.phase === "ende") return;
    const r = (feld || host).getBoundingClientRect();
    const seite = event.clientX < r.left + r.width / 2 ? "links" : "rechts";
    druecken(seite, event.pointerId, event.clientY);
    handTakt(seite);
  });
  window.addEventListener("pointermove", (event) => {
    const f = finger.get(event.pointerId);
    if (!f) return;
    const jetzt = performance.now(), y = event.clientY;
    if (y > f.y || jetzt - f.t > 220) { f.y = y; f.t = jetzt; }
    if (f.y - y > WISCH) { tipp.hoch = WISCH_T; f.y = y - 400; f.t = jetzt + 400; }
  });
  const fingerWeg = (event) => loslassen(null, event.pointerId);
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  window.addEventListener("blur", allesLos);
  host.addEventListener("contextmenu", (event) => { if (!event.target.closest("a, input")) event.preventDefault(); });

  // Tasten: ← → oder A und D; lupfen: ↑, W oder die Leertaste (oder ← und →).
  const TASTE = { a: "links", A: "links", ArrowLeft: "links", d: "rechts", D: "rechts", ArrowRight: "rechts", " ": "hoch", ArrowUp: "hoch", w: "hoch", W: "hoch" };
  document.addEventListener("keydown", (event) => {
    const seite = TASTE[event.key];
    if (!seite || event.ctrlKey || event.metaKey || event.altKey) return;
    if (document.activeElement?.tagName === "INPUT" || (event.key === " " && document.activeElement?.tagName === "BUTTON")) return;
    if (state.phase !== "bereit" && state.phase !== "spiel") return;
    event.preventDefault();
    if (event.repeat) return;
    druecken(seite);
    if (seite !== "hoch") handTakt(seite);
  });
  document.addEventListener("keyup", (event) => {
    const seite = TASTE[event.key];
    if (seite) loslassen(seite);
  });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Die Gegner als Text: die ersten n Gänge – für die Prüfung «dieselbe Welt».
  function kursText(n = 24) {
    const W = state.S.W, l = [];
    for (let i = 0; i < n; i += 1) { const x = kern.gangBei(W, i); l.push(`${i + 1} ${x.art}${x.doppel ? "*" : ""} ${x.ab} ${Math.round(x.boe * 100)} ${kern.wetterBei(i)}`); }
    return l.join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappHosenlupf = {
    K, kern, state, view, cam, takt, zeichnen, canvas: () => canvas, losGehts, kursText, druecken, loslassen, allesLos, wetterZeigen, bildX, bildY,
    // Der eingebaute Schwinger spielt (true) oder der Finger (false).
    autopilot(an) { state.autopilot = Boolean(an); },
    halte: (saat) => zufall.halte?.(saat),
    guete(wert) { view.fest = wert !== null && wert !== undefined; view.guete = view.fest ? wert : 1; messen(); },
  };
})();
