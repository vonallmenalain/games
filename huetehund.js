/*
 * huetehund.js – Hütehund.
 * ---------------------------------------------------------------------------
 * Eine Alp im Abendlicht. Der Finger ist der Hund (am Rechner die Maus): Wo
 * er hinzeigt, rennt der Hund hin, und die Schafe weichen ihm aus – sie
 * fliehen, sobald er ihnen zu nahe kommt, bleiben aber beieinander. So
 * treibt man die Herde den Hang hinauf, durch jedes Gatter. Jedes Gatter
 * zählt einen Punkt, und hinter jedem wartet ein neues Schaf.
 *
 * Von unten steigt der Abendschatten nach, immer schneller. Ein Schaf, das
 * er einholt, ist verloren – ebenso eines, das über die Felskante stürzt
 * oder in den Bach gerät (nur an der Furt geht es hinüber). Das erste
 * verlorene Schaf beendet die Runde.
 *
 * Die Alp führt eins nach dem andern ein, immer an derselben Stelle: erst
 * breite Gatter, dann Felsbrocken, die die Herde teilen (ab dem dritten
 * Abschnitt), die Felskante (ab dem fünften), den Bach mit der Furt (ab dem
 * siebten) und beides zusammen. Danach würfelt der Zufall (zufall.js – im
 * Turnier für alle dieselbe Alp), und die Gatter werden schmaler.
 *
 * Gerechnet wird in festen Schritten (TAKT_MS) und in eigenen Einheiten: Die
 * Alp ist 100 breit, y zeigt den Hang hinauf. Der Kern rechnet nur mit
 * Grundrechenarten und Wurzeln – so gibt derselbe Finger auf jedem Gerät
 * dieselbe Herde. Der Finger zählt alle drei Schritte (33 ms, im Takt der
 * Aufzeichnung): Die Aufzeichnung (geist.js) hält genau diese Punkte fest,
 * und wer einen Lauf anschaut, sieht die Herde Schritt für Schritt wieder so
 * laufen wie damals.
 *
 * Die Gegner (geist.js) laufen als Hunde aus Licht mit (a, b: wohin ihr Hund
 * wollte, in halben Einheiten; c: 1 solange der Finger lag, 4 sobald ein
 * Schaf verloren war).
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "huetehund") return;

  const host = document.querySelector("#hh-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur die Alp – wo die Gatter, Felsen, Kanten und Bäche liegen
  // und wo die neuen Schafe grasen. Gras, Blumen und Staub nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("sheepDog") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: die Alp, die Schafe, der Hund und der Schatten – ohne Bild und
  // ohne Ton. Nur Grundrechenarten und Wurzeln (die rechnet jeder Browser
  // gleich): dieselbe Saat und derselbe Finger geben dieselbe Herde.
  function kernBauen(Z = {}) {
    const K = {
      W: 100, L: 115, R: 2,
      // Ein Schritt dauert 11 ms; der Finger zählt alle EIN Schritte (33 ms).
      TAKT_MS: 11, EIN: 3,
      // Der Hund: so schnell rennt er, so rasch kommt er auf Touren.
      R_HUND: 2.4, V_HUND: 150, A_HUND: 1100,
      // Die Schafe: Fluchtdistanz und -kraft, Tempo in Ruhe und auf der Flucht.
      R_FLUCHT: 22, K_FLUCHT: 230, V_FLUCHT: 28, V_RUHE: 6,
      R_NACHBAR: 14, K_ZUSAMMEN: 2, K_ZUSAMMEN_ANGST: 5, K_GLEICH: 1.8,
      ABSTAND: 4.6, K_ABSTAND: 260,
      REIB_RUHE: 3.5, REIB_ANGST: 0.8, ANGST_ZERFALL: 0.8, ANGST_ANSTECKUNG: 0.75,
      WANDERN: 2.2,
      // Ränder: Wald und Mauern stossen sanft ab, Kante und Bach nur wenig –
      // ein Schaf zögert dort, aber wer es hinüberjagt, verliert es.
      WAND: 3.5, K_WAND: 140, WARN: 6, K_KANTE: 70, K_WASSER: 80,
      // Der Abendschatten: wo er beginnt, wie schnell er steigt (Einheiten je
      // Sekunde, und je Sekunde schneller), und wie weit er höchstens unter
      // dem untersten Schaf zurückbleibt.
      SCH_START: -12, SCH_V0: 3.5, SCH_A: 0.05, SCH_VMAX: 12, SCH_FERN: 70,
      // Die Gatter: die Öffnung des ersten, um so viel schmaler je Gatter,
      // höchstens so schmal.
      GATTER_B0: 46, GATTER_ZUG: 2.6, GATTER_MIN: 18, PFOSTEN: 1.1,
      // Der Bach: halbe Breite, die Furt anfangs und zuletzt.
      BACH_HALB: 4.4, FURT0: 36, FURT_MIN: 20,
      // So weit voraus grasen die neuen Schafe schon.
      VORAUS: 300,
      ...Z,
    };
    const { W, L, R } = K;
    const DT = K.TAKT_MS / 1000;
    const r2 = (v) => Math.round(v * 64) / 64;

    // Ein Rauschen aus ganzen Zahlen: für das Grasen der Schafe.
    function rauschen(a, b) {
      let h = (a * 374761393 + b * 668265263) | 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      h ^= h >>> 16;
      return (h >>> 0) / 4294967296;
    }

    // -------------------------------------------------------------------------
    // Die Alp: Abschnitt s reicht von s·L bis (s+1)·L, oben steht Gatter s+1.
    // -------------------------------------------------------------------------
    const neueWelt = (zahl) => ({ zahl, ab: [] });
    function weltBis(Wt, s) {
      while (Wt.ab.length <= s) Wt.ab.push(abschnittBauen(Wt, Wt.ab.length));
      return Wt;
    }
    const abschnittBei = (Wt, y) => {
      const s = Math.max(0, Math.floor(y / L));
      weltBis(Wt, s);
      return Wt.ab[s];
    };

    // Die Felskante: u ist der Abstand von der Wand ihrer Seite; was näher an
    // der Wand liegt als die Kante, ist Abgrund.
    function kanteU(ka, y) {
      if (!ka || y <= ka.ya || y >= ka.yb) return -1;
      const p = ka.p;
      for (let i = 1; i < p.length; i += 1) {
        if (y <= p[i].y) {
          const k = (y - p[i - 1].y) / (p[i].y - p[i - 1].y);
          return p[i - 1].u + (p[i].u - p[i - 1].u) * k;
        }
      }
      return -1;
    }
    const uVon = (ka, x) => (ka.seite < 0 ? x : W - x);
    const bachY = (b, x) => b.ym + b.k * (x - 50);
    const inFurt = (b, x) => x > b.fa && x < b.fb;

    function frei(a, x, y, rand) {
      if (x < rand + 3 || x > W - rand - 3) return false;
      if (a.kante) {
        const u = kanteU(a.kante, y);
        if (u >= 0 && uVon(a.kante, x) < u + rand + 12) return false;
        // Auch knapp vor und nach der Kante nicht – dort führt der Weg vorbei.
        if (y > a.kante.ya - rand - 6 && y < a.kante.yb + rand + 6 && uVon(a.kante, x) < a.kante.tief + rand + 10) return false;
      }
      if (a.bach) {
        const d = Math.abs(y - bachY(a.bach, x));
        if (d < a.bach.halb + rand + 9) return false;
        if (x > a.bach.fa - rand - 10 && x < a.bach.fb + rand + 10 && d < a.bach.halb + rand + 22) return false;
      }
      for (const st of a.steine) {
        const dx = st.x - x, dy = st.y - y;
        if (dx * dx + dy * dy < (st.r + rand + 14) * (st.r + rand + 14)) return false;
      }
      return true;
    }

    function abschnittBauen(Wt, s) {
      const z = Wt.zahl;
      const y0 = s * L, y1 = y0 + L, g = s + 1;
      const vor = s > 0 ? Wt.ab[s - 1] : null;
      // Was hier vorkommt – die ersten Abschnitte führen eins nach dem andern ein.
      let felsen = 0, kante = false, bach = false;
      if (s === 2 || s === 3) felsen = 1;
      else if (s === 4) kante = true;
      else if (s === 5) { kante = true; felsen = 1; }
      else if (s === 6) bach = true;
      else if (s === 7) { bach = true; felsen = 1; }
      else if (s === 8) { kante = true; bach = true; }
      else if (s >= 9) {
        const w = z();
        kante = w < 0.75;
        bach = w > 0.4;
        felsen = z() < 0.65 ? 1 : 0;
        if (s >= 12 && z() < 0.5) felsen += 1;
      }
      const a = { s, y0, y1, g, steine: [], kante: null, bach: null, neu: [], gatter: null };

      if (kante) {
        const seite = s === 4 ? -1 : s === 5 ? 1 : (z() < 0.5 ? -1 : 1);
        const tief = r2(s === 4 ? 15 : s === 5 ? 18 : 16 + z() * 10);
        const ya = y0 + (bach ? 6 : 14), yb = y1 - 12;
        const p = [{ y: ya, u: 0 }];
        for (let y = ya + 9; y < yb - 8; y += 9) p.push({ y: r2(y), u: r2(tief + (z() - 0.5) * 5) });
        p.push({ y: yb, u: 0 });
        a.kante = { seite, tief, ya, yb, p, tiefst: Math.max(...p.map((q) => q.u)) };
      }

      // Das Gatter oben: die Öffnung im Wechsel links und rechts, immer
      // schmaler und weiter weg von der Mitte.
      const breite = Math.max(K.GATTER_MIN, K.GATTER_B0 - K.GATTER_ZUG * (g - 1));
      let mitte;
      if (g === 1) mitte = 50;
      else if (g === 2) mitte = 36;
      else if (g === 3) mitte = 64;
      else {
        const seite = vor.gatter.mitte < 50 ? 1 : -1;
        mitte = 50 + seite * Math.min(32, 6 + 2 * g) * (0.45 + 0.55 * z());
      }
      let lo = breite / 2 + 4, hi = W - breite / 2 - 4;
      if (a.kante) {
        if (a.kante.seite < 0) lo = Math.max(lo, breite / 2 + a.kante.tief * 0.6);
        else hi = Math.min(hi, W - breite / 2 - a.kante.tief * 0.6);
      }
      mitte = r2(Math.max(lo, Math.min(hi, mitte)));
      a.gatter = { y: y1, mitte, a: r2(mitte - breite / 2), b: r2(mitte + breite / 2), breite };

      if (bach) {
        const fb = Math.max(K.FURT_MIN, K.FURT0 - 2 * Math.max(0, g - 7));
        const ym = r2(y0 + 42 + z() * (L - 84));
        const k = r2((z() - 0.5) * 0.32);
        let flo = fb / 2 + 7, fhi = W - fb / 2 - 7;
        if (a.kante) {
          if (a.kante.seite < 0) flo = Math.max(flo, a.kante.tiefst + 7 + fb / 2);
          else fhi = Math.min(fhi, W - a.kante.tiefst - 7 - fb / 2);
        }
        const f = r2(flo + z() * Math.max(0, fhi - flo));
        a.bach = { ym, k, halb: K.BACH_HALB, fa: r2(f - fb / 2), fb: r2(f + fb / 2), f };
      }

      for (let n = 0; n < felsen; n += 1) {
        for (let v = 0; v < 10; v += 1) {
          const r = r2(4.5 + z() * 2.5);
          const x = r2(18 + z() * 64), y = r2(y0 + 26 + z() * (L - 52));
          if (!frei(a, x, y, r)) continue;
          a.steine.push({ x, y, r });
          break;
        }
      }

      // Die Schafe: unten die Herde, in jedem weiteren Abschnitt eines (später
      // zwei), das schon grast – erst nah am Gatter, dann abseits.
      if (s === 0) {
        const muster = [[0, 0], [-6, 3], [6, 2], [-3, -5], [4, -6]];
        for (const [dx, dy] of muster) a.neu.push({ x: r2(50 + dx + (z() - 0.5) * 2), y: r2(34 + dy + (z() - 0.5) * 2) });
      } else {
        const zahl = s >= 10 && s % 2 === 0 ? 2 : 1;
        for (let n = 0; n < zahl; n += 1) {
          for (let v = 0; v < 12; v += 1) {
            const seitlich = s >= 5;
            const x = r2(seitlich ? 50 + (z() < 0.5 ? -1 : 1) * (16 + z() * 18) : vor.gatter.mitte + (z() - 0.5) * 16);
            const y = r2(y0 + 16 + z() * 20 + n * 6);
            if (!frei(a, x, y, R + 4) && v < 11) continue;
            a.neu.push({ x: Math.max(R + 4, Math.min(W - R - 4, x)), y });
            break;
          }
        }
      }
      return a;
    }

    // -------------------------------------------------------------------------
    // Der Lauf
    // -------------------------------------------------------------------------
    function neuerLauf(Wt) {
      weltBis(Wt, 1);
      const S = {
        W: Wt, tick: 0, ms: 0,
        hund: { x: 50, y: 12, vx: 0, vy: 0, tx: 50, ty: 12 },
        schafe: [], schafeBis: -1,
        schatten: K.SCH_START, gatter: 0, aus: false, verlust: null, ereignis: [],
      };
      neueSchafe(S);
      return S;
    }

    function neueSchafe(S) {
      for (;;) {
        const s = S.schafeBis + 1;
        weltBis(S.W, s);
        const a = S.W.ab[s];
        if (a.y0 > S.schatten + K.VORAUS) return;
        for (const p of a.neu) S.schafe.push({ id: S.schafe.length + 1, x: p.x, y: p.y, vx: 0, vy: 0, angst: 0, fx: 0, fy: 0, neu: 0 });
        S.schafeBis = s;
      }
    }

    // Wie weit ein Punkt von der Kante, vom Wasser, von der Wand ist – für
    // das sanfte Zurückweichen der Schafe und die Warnung im Bild.
    function randKraft(S, a, out) {
      out.x = 0; out.y = 0;
      if (a.x < R + K.WAND) out.x += K.K_WAND * (R + K.WAND - a.x) / K.WAND;
      if (a.x > W - R - K.WAND) out.x -= K.K_WAND * (a.x - (W - R - K.WAND)) / K.WAND;
      const ab = abschnittBei(S.W, a.y);
      if (ab.kante) {
        const u = kanteU(ab.kante, a.y);
        if (u >= 0) {
          const abst = uVon(ab.kante, a.x) - u;
          if (abst < K.WARN) out.x += (ab.kante.seite < 0 ? 1 : -1) * K.K_KANTE * (K.WARN - Math.max(0, abst)) / K.WARN;
        }
      }
      if (ab.bach && !inFurt(ab.bach, a.x)) {
        const d = a.y - bachY(ab.bach, a.x);
        const ad = d < 0 ? -d : d;
        if (ad < ab.bach.halb + K.WARN) out.y += (d < 0 ? -1 : 1) * K.K_WASSER * (ab.bach.halb + K.WARN - ad) / K.WARN;
      }
    }

    const tmp = { x: 0, y: 0 };
    // Ein Schritt. tx, ty: wohin der Hund will (nur an den Zählpunkten des
    // Fingers – sonst bleibt das alte Ziel).
    function schritt(S, tx, ty) {
      S.ereignis.length = 0;
      if (S.aus) return;
      const dt = DT;
      const H = S.hund;
      if (tx !== undefined) { H.tx = tx; H.ty = ty; }

      // Der Hund rennt hin – rasch, aber nicht im Nu.
      {
        const dx = H.tx - H.x, dy = H.ty - H.y;
        const d = Math.sqrt(dx * dx + dy * dy);
        const will = d < 1e-6 ? 0 : Math.min(K.V_HUND, d * 10) / d;
        let ax = dx * will - H.vx, ay = dy * will - H.vy;
        const am = Math.sqrt(ax * ax + ay * ay), lim = K.A_HUND * dt;
        if (am > lim) { ax *= lim / am; ay *= lim / am; }
        H.vx += ax; H.vy += ay;
        H.x += H.vx * dt; H.y += H.vy * dt;
        if (H.x < K.R_HUND) { H.x = K.R_HUND; H.vx = 0; }
        if (H.x > W - K.R_HUND) { H.x = W - K.R_HUND; H.vx = 0; }
        // Über den Abgrund springt er nicht.
        const ab = abschnittBei(S.W, H.y);
        if (ab.kante) {
          const u = kanteU(ab.kante, H.y);
          if (u >= 0 && uVon(ab.kante, H.x) < u + K.R_HUND) {
            H.x = ab.kante.seite < 0 ? u + K.R_HUND : W - u - K.R_HUND;
            H.vx = 0;
          }
        }
      }

      neueSchafe(S);
      const sch = S.schafe, N = sch.length;
      const RN2 = K.R_NACHBAR * K.R_NACHBAR;
      for (let i = 0; i < N; i += 1) {
        const a = sch[i];
        let fx = 0, fy = 0, angst = 0;
        const hx = a.x - H.x, hy = a.y - H.y;
        const hd = Math.sqrt(hx * hx + hy * hy) + 1e-9;
        if (hd < K.R_FLUCHT) {
          angst = 1 - hd / K.R_FLUCHT;
          fx += (hx / hd) * K.K_FLUCHT * angst;
          fy += (hy / hd) * K.K_FLUCHT * angst;
        }
        let n = 0, cx = 0, cy = 0, vx = 0, vy = 0, sx = 0, sy = 0, nAngst = 0;
        for (let j = 0; j < N; j += 1) {
          if (j === i) continue;
          const b = sch[j];
          const dx = b.x - a.x, dy = b.y - a.y;
          const d2 = dx * dx + dy * dy;
          if (d2 > RN2) continue;
          const d = Math.sqrt(d2) + 1e-9;
          n += 1; cx += b.x; cy += b.y; vx += b.vx; vy += b.vy;
          if (b.angst > nAngst) nAngst = b.angst;
          if (d < K.ABSTAND) {
            const f = K.K_ABSTAND * (1 - d / K.ABSTAND);
            sx -= (dx / d) * f; sy -= (dy / d) * f;
          }
        }
        const A = a.angst > angst ? a.angst : angst;
        if (n) {
          cx /= n; cy /= n; vx /= n; vy /= n;
          const kz = K.K_ZUSAMMEN + K.K_ZUSAMMEN_ANGST * A;
          fx += (cx - a.x) * kz; fy += (cy - a.y) * kz;
          const kg = K.K_GLEICH * (0.3 + A);
          fx += (vx - a.vx) * kg; fy += (vy - a.vy) * kg;
        }
        fx += sx; fy += sy;
        // In Ruhe grast es und schlendert ein wenig.
        const k = Math.floor(S.tick / 64);
        const ruhe = 1 - (A > 1 ? 1 : A);
        fx += (rauschen(a.id, k) * 2 - 1) * K.WANDERN * ruhe;
        fy += (rauschen(a.id + 7919, k) * 2 - 1) * K.WANDERN * ruhe;
        randKraft(S, a, tmp);
        fx += tmp.x; fy += tmp.y;
        a.fx = fx; a.fy = fy;
        a.neu = Math.max(angst, a.angst - K.ANGST_ZERFALL * dt, nAngst * K.ANGST_ANSTECKUNG);
      }
      for (let i = 0; i < N; i += 1) {
        const a = sch[i];
        const schreck = a.neu > 0.45 && a.angst <= 0.45;
        a.angst = a.neu;
        if (schreck) S.ereignis.push({ art: "schreck", i });
        a.vx += a.fx * dt; a.vy += a.fy * dt;
        const st = a.angst * 2 > 1 ? 1 : a.angst * 2;
        const reib = K.REIB_RUHE + (K.REIB_ANGST - K.REIB_RUHE) * st;
        a.vx *= 1 - reib * dt; a.vy *= 1 - reib * dt;
        const ab = abschnittBei(S.W, a.y);
        let vmax = K.V_RUHE + (K.V_FLUCHT - K.V_RUHE) * (a.angst * 2.2 > 1 ? 1 : a.angst * 2.2);
        if (ab.bach && inFurt(ab.bach, a.x) && Math.abs(a.y - bachY(ab.bach, a.x)) < ab.bach.halb + 1) vmax *= 0.85;
        const v = Math.sqrt(a.vx * a.vx + a.vy * a.vy);
        if (v > vmax) { a.vx *= vmax / v; a.vy *= vmax / v; }
        a.x += a.vx * dt; a.y += a.vy * dt;
      }
      // Sie drängen sich, aber sie überlappen nicht.
      const D2 = 2 * R * 0.92;
      for (let i = 0; i < N; i += 1) {
        const a = sch[i];
        for (let j = i + 1; j < N; j += 1) {
          const b = sch[j];
          const dx = b.x - a.x, dy = b.y - a.y;
          const d2 = dx * dx + dy * dy;
          if (d2 >= D2 * D2) continue;
          const d = Math.sqrt(d2) + 1e-9;
          const sch2 = (D2 - d) / 2;
          a.x -= (dx / d) * sch2; a.y -= (dy / d) * sch2;
          b.x += (dx / d) * sch2; b.y += (dy / d) * sch2;
        }
      }
      // Wände, Felsen und Zäune.
      for (let i = 0; i < N; i += 1) {
        const a = sch[i];
        if (a.x < R) { a.x = R; if (a.vx < 0) a.vx = 0; }
        if (a.x > W - R) { a.x = W - R; if (a.vx > 0) a.vx = 0; }
        const s0 = Math.max(0, Math.floor(a.y / L));
        for (let s = Math.max(0, s0 - 1); s <= s0 + 1; s += 1) {
          weltBis(S.W, s);
          const ab = S.W.ab[s];
          for (const st of ab.steine) {
            const dx = a.x - st.x, dy = a.y - st.y;
            const min = st.r + R;
            const d2 = dx * dx + dy * dy;
            if (d2 >= min * min) continue;
            const d = Math.sqrt(d2) + 1e-9;
            a.x = st.x + (dx / d) * min; a.y = st.y + (dy / d) * min;
            const vn = (a.vx * dx + a.vy * dy) / d;
            if (vn < 0) { a.vx -= (vn * dx) / d; a.vy -= (vn * dy) / d; }
          }
          zaun(S, a, ab.gatter, ab.g);
        }
      }
      // Verloren?
      let tief = Infinity;
      for (let i = 0; i < N && !S.aus; i += 1) {
        const a = sch[i];
        if (a.y < tief) tief = a.y;
        const ab = abschnittBei(S.W, a.y);
        let art = "";
        if (ab.kante) {
          const u = kanteU(ab.kante, a.y);
          if (u >= 0 && uVon(ab.kante, a.x) < u - 1.2) art = "kante";
        }
        if (!art && ab.bach && !inFurt(ab.bach, a.x) && Math.abs(a.y - bachY(ab.bach, a.x)) < ab.bach.halb - 1.2) art = "bach";
        if (!art && a.y < S.schatten) art = "schatten";
        if (art) {
          S.aus = true;
          S.verlust = { art, i, x: a.x, y: a.y, vx: a.vx, vy: a.vy };
          S.ereignis.push({ art: "verlust", wie: art, i });
        }
      }
      // Ein Gatter ist geschafft, sobald das letzte Schaf durch ist – dann
      // fällt es hinter der Herde zu.
      while (!S.aus && tief > (S.gatter + 1) * L + R + 0.5) {
        S.gatter += 1;
        S.ereignis.push({ art: "gatter", g: S.gatter });
      }
      const t = S.ms / 1000;
      const v = Math.min(K.SCH_VMAX, K.SCH_V0 + K.SCH_A * t);
      S.schatten = Math.max(S.schatten + v * dt, tief - K.SCH_FERN);
      S.tick += 1;
      S.ms = S.tick * K.TAKT_MS;
    }

    // Der Zaun mit dem Gatter: Durch die Öffnung geht es, solange das Gatter
    // offen ist; die Pfosten runden die Ecken.
    function zaun(S, a, gt, g) {
      const offen = g > S.gatter;
      const dy = a.y - gt.y;
      const lim = R + 0.5;
      if (dy > -lim - 1 && dy < lim + 1 && offen) {
        for (const px of [gt.a, gt.b]) {
          const ex = a.x - px, ey = dy;
          const min = K.PFOSTEN + R;
          const d2 = ex * ex + ey * ey;
          if (d2 < min * min) {
            const d = Math.sqrt(d2) + 1e-9;
            a.x = px + (ex / d) * min; a.y = gt.y + (ey / d) * min;
            const vn = (a.vx * ex + a.vy * ey) / d;
            if (vn < 0) { a.vx -= (vn * ex) / d; a.vy -= (vn * ey) / d; }
          }
        }
      }
      const dy2 = a.y - gt.y;
      if (dy2 <= -lim || dy2 >= lim) return;
      if (offen && a.x > gt.a && a.x < gt.b) return;
      // Von welcher Seite kam es?
      const vorher = a.y - a.vy * DT;
      const hart = a.vy < 0 ? -a.vy : a.vy;
      if (vorher < gt.y) { a.y = gt.y - lim; if (a.vy > 0) a.vy = 0; } else { a.y = gt.y + lim; if (a.vy < 0) a.vy = 0; }
      if (hart > 10) S.ereignis.push({ art: "zaun", x: a.x, y: gt.y, v: hart });
    }

    // Wie nah ein Schaf an einer Gefahr ist: 0 sicher, 1 gleich verloren – für
    // die Warnung im Bild.
    function gefahrVon(S, a) {
      let g = Math.max(0, 1 - (a.y - S.schatten) / 14);
      const ab = abschnittBei(S.W, a.y);
      if (ab.kante) {
        const u = kanteU(ab.kante, a.y);
        if (u >= 0) g = Math.max(g, 1 - (uVon(ab.kante, a.x) - u) / 7);
      }
      if (ab.bach && !inFurt(ab.bach, a.x)) g = Math.max(g, 1 - (Math.abs(a.y - bachY(ab.bach, a.x)) - ab.bach.halb) / 6);
      return Math.max(0, Math.min(1, g));
    }

    return { K, DT, neueWelt, weltBis, abschnittBei, neuerLauf, schritt, kanteU, uVon, bachY, inFurt, gefahrVon, rauschen };
  }
  // --- Kern: Ende ---

  // --- Pilot: Anfang ---
  // Der Pilot: ein Hütehund, der weiss, was er tut. Er sammelt ein, was
  // abseits steht, und treibt die Herde von hinten aufs nächste Ziel – das
  // Gatter, die Furt, um Felsen herum, und an der Kante von der Kante weg.
  // Für die Vorführung und die Prüfskripte.
  function pilotBauen(kern, o = {}) {
    const NAH = o.nah ?? 0.75, RAND = o.rand ?? 0.3;
    const { K } = kern;
    const { W, L } = K;
    const pilotNeu = (o = {}) => ({ ...o });
    function ziel(S) {
      const sch = S.schafe;
      const g = S.gatter + 1;
      const gy = g * L;
      kern.weltBis(S.W, g);
      const ab = S.W.ab[g - 1];
      const herde = sch.filter((a) => a.y < gy + 3);
      if (!herde.length) return { x: S.hund.x, y: S.hund.y };
      let gx = 0, gyy = 0;
      for (const a of herde) { gx += a.x; gyy += a.y; }
      gx /= herde.length; gyy /= herde.length;
      // Wohin die Herde soll – und wie sanft (vor der Furt und im Gatter
      // drängt er weniger, damit niemand seitlich ausweicht).
      let T = { x: ab.gatter.mitte, y: gy + 16 };
      let sanft = 0;
      if (gyy < gy - 24) T = { x: ab.gatter.mitte, y: gy - 6 };
      else sanft = 0.3;
      const b = ab.bach;
      if (b) {
        const unten = herde.filter((a) => a.y < kern.bachY(b, a.x) + b.halb + 2);
        if (unten.length) {
          const yc = kern.bachY(b, b.f);
          const uy = unten.reduce((s, a) => s + a.y, 0) / unten.length;
          const ux = unten.reduce((s, a) => s + a.x, 0) / unten.length;
          if (uy < yc - 16 || Math.abs(ux - b.f) > (b.fb - b.fa) * 0.3) {
            T = { x: b.f, y: Math.min(yc - 12, uy + 30) };
            sanft = uy > yc - 36 ? 0.6 : 0;
          } else {
            T = { x: b.f, y: yc + b.halb + 18 };
            sanft = 1;
          }
        }
      }
      if (ab.kante && gyy < ab.kante.yb - 4) {
        const rand = ab.kante.tiefst + 18;
        if (ab.kante.seite < 0) T.x = Math.max(T.x, rand); else T.x = Math.min(T.x, W - rand);
      }
      // Ein Fels im Weg: daneben vorbei.
      for (const st of ab.steine) {
        const dx = T.x - gx, dy = T.y - gyy;
        const l2 = dx * dx + dy * dy || 1;
        const k = Math.max(0, Math.min(1, ((st.x - gx) * dx + (st.y - gyy) * dy) / l2));
        const px = gx + dx * k, py = gyy + dy * k;
        if (Math.hypot(st.x - px, st.y - py) < st.r + 9 && k > 0.05 && k < 0.95) {
          const seite = st.x > 50 ? -1 : 1;
          T = { x: st.x + seite * (st.r + 14), y: st.y };
        }
      }
      // Wer ist am weitesten weg, wer in Gefahr?
      const n = herde.length;
      const fN = K.R * 2.3 * Math.sqrt(n) + 5;
      let weit = null, wd = 0, not = null, nd = 0;
      for (const a of herde) {
        const d = Math.hypot(a.x - gx, a.y - gyy);
        if (d > wd) { wd = d; weit = a; }
        const gef = kern.gefahrVon(S, a);
        if (gef > nd) { nd = gef; not = a; }
      }
      // Wer steht am Zaun, aber nicht vor der Öffnung? Der Äusserste zuerst.
      let stau = null, sd = 0;
      for (const a of herde) {
        if (a.y > gy - 9 && a.y < gy && (a.x < ab.gatter.a + 1 || a.x > ab.gatter.b - 1)) {
          const d = Math.abs(a.x - ab.gatter.mitte);
          if (d > sd) { sd = d; stau = a; }
        }
      }
      const H = S.hund;
      let ziel;
      if (not && nd > 0.35) {
        // Zwischen das Schaf und die Gefahr.
        const ab2 = kern.abschnittBei(S.W, not.y);
        let ux = gx - not.x, uy = gyy - not.y;
        if (not.y - S.schatten < 14) { ux = 0; uy = 1; } else if (ab2.kante && kern.kanteU(ab2.kante, not.y) >= 0) { ux = ab2.kante.seite < 0 ? 1 : -1; uy = 0.3; } else if (ab2.bach) { uy = not.y < kern.bachY(ab2.bach, not.x) ? -1 : 1; ux = (ab2.bach.f - not.x) * 0.02; }
        const l = Math.hypot(ux, uy) || 1;
        ziel = { x: not.x - (ux / l) * K.R_FLUCHT * 0.55, y: not.y - (uy / l) * K.R_FLUCHT * 0.55 };
      } else if (stau) {
        // Am Zaun neben der Öffnung: von aussen her zur Öffnung schieben.
        const sg = stau.x > ab.gatter.mitte ? 1 : -1;
        ziel = { x: stau.x + sg * 11, y: stau.y - 5 };
      } else if (wd > fN) {
        const ux = weit.x - gx, uy = weit.y - gyy, l = Math.hypot(ux, uy) || 1;
        ziel = { x: weit.x + (ux / l) * K.R_FLUCHT * 0.5, y: weit.y + (uy / l) * K.R_FLUCHT * 0.5 };
      } else {
        const ux = gx - T.x, uy = gyy - T.y, l = Math.hypot(ux, uy) || 1;
        const abst = Math.min(wd, fN) * NAH + K.R_FLUCHT * (RAND + 0.22 * sanft);
        ziel = { x: gx + (ux / l) * abst, y: gyy + (uy / l) * abst };
      }
      // Nicht mitten durch die Herde: aussen herum.
      const rad = Math.min(wd, fN) + 5;
      const hx = H.x - gx, hy = H.y - gyy, zx = ziel.x - gx, zy = ziel.y - gyy;
      const hl = Math.hypot(hx, hy), zl = Math.hypot(zx, zy);
      if (hl > 1 && zl > 1) {
        const cos = (hx * zx + hy * zy) / (hl * zl);
        if (cos < 0.2) {
          const w = Math.atan2(hy, hx);
          const kreuz = hx * zy - hy * zx;
          const w2 = w + (kreuz > 0 ? 1 : -1) * 0.9;
          const r = Math.max(rad + 6, Math.min(hl, rad + 14));
          ziel = { x: gx + Math.cos(w2) * r, y: gyy + Math.sin(w2) * r };
        }
      }
      if (o.dbg) o.dbg({ T, sanft, gx, gyy, wd, fN, nd, not: not && { x: not.x, y: not.y }, weit: weit && { x: weit.x, y: weit.y }, ziel, n: herde.length });
      return { x: Math.max(1, Math.min(W - 1, ziel.x)), y: ziel.y };
    }
    return { pilotNeu, ziel };
  }
  // --- Pilot: Ende ---
})();
