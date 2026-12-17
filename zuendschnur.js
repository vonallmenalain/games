/*
 * zuendschnur.js – Zündschnur.
 * ---------------------------------------------------------------------------
 * Die Nacht vor dem 1. August, ein alter Estrich voller Gerümpel, von oben:
 * Kisten, Truhen, Koffer, Fässer, Säcke und Bücherstapel auf den Dielen,
 * links und rechts fällt das Dach bis zum Boden. Durch die Dachluken scheint
 * der Mond, und durchs undichte Dach tropft der Regen. Das einzige warme
 * Licht ist der Funke: Er frisst sich eine Zündschnur entlang, sprüht,
 * raucht und wirft flackernde Schatten. Hinter ihm bleibt Asche.
 *
 * Die Schnur legt man selbst. Sie wächst an ihrem Ende, und das Ende folgt
 * dem Finger – nicht dorthin, wo er liegt, sondern so, wie er sich bewegt:
 * Der Finger kann irgendwo liegen und verdeckt nichts (wie bei der
 * Kreidebahn). Am Rechner fängt die Bühne die Maus ein (Pointer Lock), dazu
 * gehen die Pfeiltasten. Der Funke frisst sich hinterher, immer schneller.
 *
 * Die Regeln:
 *   - Vorrat: Höchstens VORRAT cm noch heile Schnur liegen vor dem Funken
 *     (L0, mit der Höhe weniger, nie unter L_MIN). Weiter geht das Ende nicht.
 *   - Die Schnur liegt nur auf freiem Boden – nicht durch Kisten, Pfützen
 *     oder in die Dachschräge – und nie über ihr eigenes, noch heiles Stück.
 *   - Holt der Funke das Ende ein, erlischt er: aus.
 *   - Tropfen: Unter einer undichten Stelle tropft es im festen Takt; der
 *     Ring um die nasse Stelle füllt sich, und ist er voll, fällt der
 *     Tropfen. Was dann dort an Schnur liegt, ist nass – der Funke erlischt,
 *     sobald er hinkommt; sitzt er selbst dort, gleich. Durchkommen heisst:
 *     nach einem Tropfen hinein, vor dem nächsten hinaus. Die Länge des Wegs
 *     ist dabei das Timing – ein Umweg im freien Vorraum davor verzögert den
 *     Funken.
 *   - Feuerwerk: Ein Vulkan, ein Feuerrad, eine Rakete auf dem Boden. Wer die
 *     Schnur durch den goldenen Ring legt, zündet es, wenn der Funke vorbei
 *     kommt: BONUS Punkte und ein Schwall Licht.
 *   - Kerzen (später): Ihre Flamme flackert im festen Takt auf. Liegt dann
 *     Schnur im hellen Ring, fängt sie dort Feuer, und der Funke springt vor
 *     – der Vorsprung ist weg. Liegt das Ende selbst drin, ist es aus.
 *
 * Gezählt wird die Höhe, die der Funke erreicht (je JE_PUNKT cm ein Punkt),
 * dazu das Feuerwerk. Schwerer wird es mit der Höhe: Der Funke ist schneller,
 * der Vorrat kürzer, die Gassen sind enger, die Tropfen dichter. Jede neue
 * Sache kommt zuerst an fester Stelle allein (Feuerwerk im dritten
 * Abschnitt, Tropfen im fünften, Pfützen im achten, die Kerze im
 * zwölften), mit einem Zettel daneben, und erst danach würfelt der Zufall.
 *
 * Gebaut wird der Estrich aus der Saat (zufall.js; im Turnier für alle
 * derselbe), Abschnitt um Abschnitt (ABSCHNITT cm), und er ist immer zu
 * schaffen: Zuerst entsteht ein Weg (weg) – mit einem freien Vorraum vor
 * jeder Tropfstelle und einem Abstecher durch jedes Feuerwerk –, dann
 * kommt das Gerümpel darum herum, nie näher als die Gasse (frei) erlaubt.
 * Kerzen bleiben mit ihrem hellen Ring weg vom Weg und vom Vorraum.
 *
 * Gerechnet wird in festen Schritten (TAKT_MS, drei je 33 ms) in cm. Die
 * Aufzeichnung (geist.js) hält alle 33 ms fest, wohin der Finger das Ende
 * zieht (a, b in mm) und das Ende (c). Beim Zuschauen (?zuschauen=) legt
 * dieselbe Hand dieselbe Schnur Schritt für Schritt neu.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "zuendschnur") return;

  const host = document.querySelector("#zds-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur der Estrich. Funken, Rauch und Staub nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("fuseSpark") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: Estrich, Schnur, Funke, Tropfen, Kerzen und Pilot – ohne Bild
  // und ohne Ton.
  function kernBauen(Z = {}) {
    const K = {
      // Ein Schritt (ms); alle EIN Schritte (33 ms) eine Probe.
      TAKT_MS: 11, EIN: 3,
      // Der Estrich: so breit (cm) zwischen den Dachschrägen.
      W: 120,
      // Die Schnur: halbe Dicke (so nah an Kisten und Schräge), so nah nie an
      // ihr eigenes heiles Stück (ausser den letzten SELBST_FREI cm), alle
      // PUNKT cm ein Punkt. LEGEN: so schnell (cm/s) wächst sie höchstens.
      // NAH: so weit läuft das Ziel des Fingers dem Ende höchstens voraus.
      RAND: 1.3, SELBST: 2.6, SELBST_FREI: 5, PUNKT: 0.8, LEGEN: 150, NAH: 10,
      // Der Funke (cm/s): V0 + V_PLUS je cm Höhe, höchstens V_MAX.
      V0: 16, V_PLUS: 0.014, V_MAX: 70,
      // Der Vorrat (cm heile Schnur vor dem Funken): L0, je cm Höhe L_MINUS
      // weniger, nie unter L_MIN.
      L0: 78, L_MINUS: 0.012, L_MIN: 40,
      // Ein Abschnitt (cm). Der Funke startet bei START_Y, die Schnur liegt
      // START_L cm weit vor.
      ABSCHNITT: 100, START_Y: 14, START_L: 24, VORLAUF: 40,
      // Punkte: je JE_PUNKT cm Höhe einer, je Feuerwerk BONUS.
      JE_PUNKT: 10, BONUS: 10,
      // Die Gasse um den Weg (halbe Breite, cm): FREI0, je Abschnitt FREI_N
      // enger, nie unter FREI_MIN. Wie weit der Weg seitlich ausschlägt.
      FREI0: 14, FREI_N: 0.3, FREI_MIN: 6.5, PENDEL0: 7, PENDEL_N: 1.1, PENDEL_MAX: 24,
      // Feuerwerk: ab dem Abschnitt FEUER_AB, der Ring hat ZUEND_R cm.
      FEUER_AB: 2, ZUEND_R: 7,
      // Tropfen: ab TROPF_AB; Ring TROPF_R0 cm, je Abschnitt enger bis
      // TROPF_R_MIN. Der Takt: Durchbrennen + LUFT s (LUFT0, je Abschnitt
      // LUFT_N weniger, nie unter LUFT_MIN). Der Vorraum davor: VORRAUM cm
      // hoch, VORRAUM_B cm halb breit.
      // Die erste Tropfstelle lässt LUFT_ERST s Luft.
      TROPF_AB: 4, TROPF_R0: 12, TROPF_R_N: 0.12, TROPF_R_MIN: 9,
      LUFT0: 2.6, LUFT_N: 0.045, LUFT_MIN: 0.6, LUFT_ERST: 3.6, VORRAUM: 30, VORRAUM_B: 15,
      // Pfützen ab PFUETZE_AB.
      PFUETZE_AB: 7,
      // Kerzen ab KERZE_AB: der Leuchter R0 cm (fest), der helle Ring R1 cm.
      // Sie flackern alle KERZE_P ms auf (je Abschnitt KERZE_P_N weniger,
      // nie unter KERZE_P_MIN): KERZE_VOR ms wächst die Flamme, KERZE_SPITZE
      // ms brennt der Ring.
      KERZE_AB: 11, KERZE_R0: 3.4, KERZE_R1: 11, KERZE_P: 2800, KERZE_P_N: 30, KERZE_P_MIN: 1900,
      KERZE_VOR: 800, KERZE_SPITZE: 450,
      ...Z,
    };
    const DT = K.TAKT_MS / 1000;
    const klemm = (v, a, b) => Math.max(a, Math.min(b, v));
    const abst = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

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
    // Ein eigener Würfel je Abschnitt.
    const saatFuer = (saat, nr) => (Math.imul((saat >>> 0) ^ 0x85ebca6b, 2654435761) + Math.imul(nr, 40503) + nr * 7919) >>> 0;

    const tempoBei = (h) => Math.min(K.V_MAX, K.V0 + K.V_PLUS * Math.max(0, h - K.START_Y));
    const vorratBei = (h) => Math.max(K.L_MIN, K.L0 - K.L_MINUS * Math.max(0, h - K.START_Y));
    const freiBei = (n) => Math.max(K.FREI_MIN, K.FREI0 - K.FREI_N * n);
    const pendelBei = (n) => Math.min(K.PENDEL_MAX, K.PENDEL0 + K.PENDEL_N * n);
    const tropfRBei = (n) => Math.max(K.TROPF_R_MIN, K.TROPF_R0 - K.TROPF_R_N * (n - K.TROPF_AB));
    const luftBei = (n) => (n === K.TROPF_AB ? K.LUFT_ERST : Math.max(K.LUFT_MIN, K.LUFT0 - K.LUFT_N * (n - K.TROPF_AB)));
    const kerzePBei = (n) => Math.max(K.KERZE_P_MIN, K.KERZE_P - K.KERZE_P_N * (n - K.KERZE_AB));

    // Was im Abschnitt n vorkommt: die ersten Abschnitte fest, danach Zufall.
    function wasIn(n, r) {
      const w = { tropfen: false, feuer: false, kerze: false, pfuetzen: n >= K.PFUETZE_AB, zettel: "" };
      if (n === K.FEUER_AB) { w.feuer = true; w.zettel = "feuer"; return w; }
      if (n === K.TROPF_AB) { w.tropfen = true; w.zettel = "tropfen"; return w; }
      if (n === K.KERZE_AB) { w.kerze = true; w.zettel = "kerze"; return w; }
      if (n < K.FEUER_AB) return w;
      if (n === K.TROPF_AB + 4 || n === K.TROPF_AB + 7) w.tropfen = true;
      else if (n > K.KERZE_AB) w.tropfen = r() < (n >= 22 ? 0.72 : 0.5);
      w.feuer = n === K.FEUER_AB + 3 || (n > K.FEUER_AB + 3 && r() < (n < 12 ? 0.42 : 0.5));
      if (n > K.KERZE_AB + 1) w.kerze = r() < (n >= 22 ? 0.5 : 0.34);
      return w;
    }

    // Die Arten von Gerümpel: Form (r Rechteck, k Kreis), Grösse (cm) und ab
    // welchem Abschnitt, mit welchem Gewicht.
    const ARTEN = [
      { art: "kiste", f: "r", w: [13, 24], h: [12, 22], ab: 0, g: 5 },
      { art: "truhe", f: "r", w: [26, 38], h: [15, 19], ab: 0, g: 2 },
      { art: "koffer", f: "r", w: [20, 28], h: [13, 17], ab: 1, g: 2 },
      { art: "fass", f: "k", r: [7, 10], ab: 0, g: 2 },
      { art: "sack", f: "k", r: [6, 8.5], ab: 1, g: 2 },
      { art: "buecher", f: "r", w: [11, 15], h: [9, 13], ab: 2, g: 2 },
      { art: "kommode", f: "r", w: [40, 52], h: [17, 21], ab: 6, g: 1.5 },
      { art: "pfosten", f: "r", w: [8, 8], h: [8, 8], ab: 3, g: 1 },
    ];

    // Abstand eines Punkts zu einem Hindernis (0 innen).
    function abstandZu(o, x, y) {
      if (o.f === "k") return Math.max(0, abst(x, y, o.x, o.y) - o.r);
      const dx = Math.max(o.x0 - x, 0, x - o.x1);
      const dy = Math.max(o.y0 - y, 0, y - o.y1);
      return Math.hypot(dx, dy);
    }
    // Zwei Formen (Hindernis oder freie Fläche) zu nah beieinander?
    function zuNah(a, b, luft) {
      if (a.f === "k" && b.f === "k") return abst(a.x, a.y, b.x, b.y) < a.r + b.r + luft;
      if (a.f === "k") return abstandZu(b, a.x, a.y) < a.r + luft;
      if (b.f === "k") return abstandZu(a, b.x, b.y) < b.r + luft;
      return !(a.x1 + luft <= b.x0 || b.x1 + luft <= a.x0 || a.y1 + luft <= b.y0 || b.y1 + luft <= a.y0);
    }
    const rechteck = (x0, y0, x1, y1, mehr = {}) => ({ f: "r", x0, y0, x1, y1, x: (x0 + x1) / 2, y: (y0 + y1) / 2, ...mehr });
    const kreis = (x, y, r, mehr = {}) => ({ f: "k", x, y, r, x0: x - r, y0: y - r, x1: x + r, y1: y + r, ...mehr });

    // --- Der Estrich ---
    function neueWelt(saat) {
      return {
        saat: saat >>> 0,
        n: 0,                  // der nächste Abschnitt
        teile: [],             // je Abschnitt: hind, tropfen, feuer, kerzen, luken, zettel, frei
        weg: [],               // der Weg, alle 2 cm ein Punkt { x, y }
        wp: { x: K.W / 2, y: 0 },
        feuerZahl: 0,
        tropfZahl: 0,
      };
    }

    // Den Weg vom letzten Wegpunkt zum Punkt (x, y) in 2-cm-Schritten.
    function wegNach(W, x, y) {
      const a = W.wp;
      const d = abst(a.x, a.y, x, y);
      const n = Math.max(1, Math.ceil(d / 2));
      for (let i = 1; i <= n; i += 1) W.weg.push({ x: a.x + (x - a.x) * i / n, y: a.y + (y - a.y) * i / n });
      W.wp = { x, y };
      return W.weg.length - 1;
    }

    // Die Wegpunkte, deren y zwischen y0 und y1 liegt (der Weg steigt immer).
    function wegIndex(W, y) {
      let lo = 0, hi = W.weg.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (W.weg[mid].y < y) lo = mid + 1;
        else hi = mid;
      }
      return lo;
    }
    function wegAbstand(W, o, bis = 1e9) {
      const i0 = wegIndex(W, o.y0 - 40), i1 = wegIndex(W, o.y1 + 40);
      let best = bis;
      for (let i = i0; i < i1 && i < W.weg.length; i += 1) {
        const p = W.weg[i];
        const d = o.f === "k" ? Math.max(0, abst(p.x, p.y, o.x, o.y) - o.r) : abstandZu(o, p.x, p.y);
        if (d < best) best = d;
      }
      return best;
    }

    function abschnitt(W) {
      const n = W.n;
      const r = wuerfel(saatFuer(W.saat, n));
      const y0 = n * K.ABSCHNITT, y1 = y0 + K.ABSCHNITT;
      const T = { n, y0, y1, hind: [], tropfen: [], feuer: [], kerzen: [], luken: [], zettel: [], frei: [] };
      W.teile[n] = T;
      W.n += 1;
      const was = wasIn(n, r);
      const frei = freiBei(n);
      const pendel = pendelBei(n);
      const R = K.W;
      const xLo = 16, xHi = R - 16;

      // 1. Der Weg. Erst gerade hinauf (der Anfang), dann im Pendel.
      if (n === 0) {
        wegNach(W, R / 2, 0.01);
        W.weg.length = 0;
        W.weg.push({ x: R / 2, y: 0 });
        wegNach(W, R / 2, K.START_Y + K.START_L + 14);
      }
      let tropfBei = was.tropfen ? y0 + 4 + r() * 10 : Infinity;
      let feuerBei = was.feuer ? y0 + 14 + r() * 56 : Infinity;
      // Der Weg läuft VORLAUF cm über den Abschnitt hinaus: So kommt ihm
      // später nichts mehr in die Quere, was hier schon steht.
      while (W.wp.y < y1 + K.VORLAUF) {
        const a = W.wp;
        if (a.y >= tropfBei) {
          // Die Tropfstelle: gerade hinauf durch Vorraum, Ring und Ausgang.
          tropfBei = Infinity;
          const tr = tropfRBei(n);
          const xd = klemm(a.x + (r() - 0.5) * 10, 22, R - 22);
          const iQ = wegNach(W, xd, a.y + 7);
          const yQ = W.wp.y;
          const iE = wegNach(W, xd, yQ + K.VORRAUM);
          const dy = W.wp.y + tr + 1;
          wegNach(W, xd, dy);
          const iX = wegNach(W, xd, dy + tr + 4);
          const v = tempoBei(dy);
          const P = Math.max(900, Math.round(((2 * tr + 3) / v + luftBei(n)) * 1000));
          W.tropfZahl += 1;
          const d = { id: W.tropfZahl, x: xd, y: dy, r: tr, P, phase: Math.round(r() * P), iQ, iE, iX, yQ, yE: yQ + K.VORRAUM, n };
          T.tropfen.push(d);
          T.frei.push(rechteck(xd - K.VORRAUM_B, yQ - 2, xd + K.VORRAUM_B, yQ + K.VORRAUM));
          T.frei.push(kreis(xd, dy, tr + 1));
          // Links und rechts der Ringe stehen Kisten: Hindurch geht es nur
          // durch den Ring.
          const fl = Math.max(tr + 1.5, frei);
          const hoch = [dy - tr + 0.5, dy + tr + 1];
          const links = rechteck(Math.max(0, xd - fl - 14 - r() * 10), hoch[0], xd - fl, hoch[1], { art: r() < 0.5 ? "kiste" : "truhe", flanke: true });
          const rechts = rechteck(xd + fl, hoch[0], Math.min(R, xd + fl + 14 + r() * 10), hoch[1], { art: r() < 0.5 ? "kiste" : "koffer", flanke: true });
          [links, rechts].forEach((o) => { if (o.x1 - o.x0 > 5) T.hind.push(o); });
          continue;
        }
        if (a.y >= feuerBei) {
          // Ein Abstecher durchs Feuerwerk – zur Seite mit mehr Platz.
          feuerBei = Infinity;
          const seite = a.x < R / 2 ? 1 : -1;
          const fx = klemm(a.x + seite * (17 + r() * 9), 12, R - 12);
          const fy = a.y + 12 + r() * 6;
          wegNach(W, fx, fy);
          W.feuerZahl += 1;
          const arten = ["vulkan", "rad", "vulkan", "rakete"];
          const f = { id: W.feuerZahl, x: fx, y: fy, art: arten[(W.feuerZahl - 1) % 4], n };
          T.feuer.push(f);
          T.frei.push(kreis(fx, fy, K.ZUEND_R + 3));
          if (f.art === "rakete") T.luken.push({ x: fx, y: fy + 4, w: 34, h: 26 });
          continue;
        }
        const dy = 12 + r() * 7;
        let dx = (r() + r() - 1) * pendel;
        dx = klemm(dx, -1.2 * dy, 1.2 * dy);
        const x = klemm(a.x + dx, xLo, xHi);
        wegNach(W, x, a.y + dy);
      }

      // 2. Die Kerze: neben dem Weg, ihr heller Ring weit genug weg.
      if (was.kerze) {
        const iA = wegIndex(W, y0 + 15), iB = wegIndex(W, y1 - 15);
        for (let versuch = 0; versuch < 30; versuch += 1) {
          const p = W.weg[Math.min(W.weg.length - 1, iA + Math.floor(r() * Math.max(1, iB - iA)))];
          if (!p) break;
          const seite = r() < 0.5 ? -1 : 1;
          const kx = p.x + seite * (K.KERZE_R1 + frei * 0.5 + 4 + r() * 6);
          const ky = p.y + (r() - 0.5) * 10;
          if (kx < 8 || kx > R - 8) continue;
          const k = kreis(kx, ky, K.KERZE_R0, { art: "kerze" });
          if (wegAbstand(W, kreis(kx, ky, K.KERZE_R1)) < 3) continue;
          if ([...T.frei, ...(W.teile[n - 1]?.frei || [])].some((f) => zuNah(f, kreis(kx, ky, K.KERZE_R1), 1))) continue;
          if ([...T.hind, ...(W.teile[n - 1]?.hind || [])].some((q) => zuNah(q, k, 2))) continue;
          const P = kerzePBei(n);
          T.kerzen.push({ x: kx, y: ky, r0: K.KERZE_R0, r1: K.KERZE_R1, P, phase: Math.round(r() * P), n });
          T.hind.push(k);
          T.frei.push(kreis(kx, ky, K.KERZE_R0 + 3));
          break;
        }
      }

      // 3. Die Dachluke (nur Mondlicht), jeden dritten Abschnitt.
      if (n % 3 === 1 && !T.luken.length) T.luken.push({ x: 24 + r() * (R - 48), y: y0 + 20 + r() * 60, w: 34, h: 26 });

      // 4. Das Gerümpel um den Weg.
      const versuche = n === 0 ? 5 : Math.min(30, 8 + n);
      const nachbarn = [...(W.teile[n - 1]?.hind || []), ...T.hind];
      const freiFlaechen = [...T.frei, ...(W.teile[n - 1]?.frei || [])];
      const arten = ARTEN.filter((a) => n >= a.ab);
      if (was.pfuetzen) arten.push({ art: "pfuetze", f: "k", r: [6, 11], ab: K.PFUETZE_AB, g: 1.6 });
      const summe = arten.reduce((s, a) => s + a.g, 0);
      for (let v = 0; v < versuche; v += 1) {
        let z = r() * summe;
        const art = arten.find((a) => (z -= a.g) < 0) || arten[0];
        let o;
        if (art.f === "k") {
          const rr = art.r[0] + r() * (art.r[1] - art.r[0]);
          o = kreis(rr + r() * (R - 2 * rr), y0 + r() * K.ABSCHNITT, rr, { art: art.art });
        } else {
          let w = art.w[0] + r() * (art.w[1] - art.w[0]);
          let h = art.h[0] + r() * (art.h[1] - art.h[0]);
          if (r() < 0.4 && art.art !== "pfosten") [w, h] = [h, w];
          const x0 = r() * (R - w);
          const yy = y0 + r() * K.ABSCHNITT - h / 2;
          o = rechteck(x0, yy, x0 + w, yy + h, { art: art.art });
        }
        if (o.y0 < (n === 0 ? K.START_Y + K.START_L + 8 : 0)) continue;
        if (wegAbstand(W, o, frei + 1) < frei) continue;
        if (freiFlaechen.some((f) => zuNah(f, o, 1))) continue;
        if (nachbarn.some((q) => zuNah(q, o, 2.5))) continue;
        T.hind.push(o);
        nachbarn.push(o);
      }

      // 5. Ein Zettel bei allem, was neu ist.
      if (was.zettel) {
        const bei = was.zettel === "feuer" ? T.feuer[0] : was.zettel === "tropfen" ? T.tropfen[0] : T.kerzen[0];
        if (bei) {
          // Neben die Sache, auf freien Boden – zur Not auch auf eine Kiste,
          // nur nie auf den Weg.
          const proben = [[-1, 0], [1, 0], [-1, -0.6], [1, -0.6], [-1, 0.6], [1, 0.6], [-1.4, 0], [1.4, 0], [-1.4, 0.9], [1.4, 0.9], [-1.4, -0.9], [1.4, -0.9], [0, 1], [0, -1], [0.6, 1.2], [-0.6, 1.2]];
          const dreh = (r() - 0.5) * 0.25;
          for (const streng of [true, false]) {
            const ort = proben.find(([sx, sy]) => {
              const zx = bei.x + sx * 30, zy = bei.y + sy * 26;
              const z = rechteck(zx - 13, zy - 6, zx + 13, zy + 6);
              if (z.x0 < 2 || z.x1 > R - 2) return false;
              if (streng && [...T.hind, ...nachbarn].some((q) => zuNah(q, z, 1))) return false;
              return wegAbstand(W, z, 4) >= 3;
            });
            if (!ort) continue;
            T.zettel.push({ x: bei.x + ort[0] * 30, y: bei.y + ort[1] * 26, art: was.zettel, dreh });
            break;
          }
        }
      }
      return T;
    }

    function weltBis(W, y) {
      while (W.n * K.ABSCHNITT < y + K.ABSCHNITT) abschnitt(W);
    }

    // Die Abschnitte, die zwischen y0 und y1 etwas haben können.
    function teileBei(W, y0, y1) {
      const a = Math.max(0, Math.floor((y0 - 60) / K.ABSCHNITT));
      const b = Math.floor((y1 + 60) / K.ABSCHNITT);
      weltBis(W, (b + 1) * K.ABSCHNITT);
      const liste = [];
      for (let n = a; n <= b; n += 1) if (W.teile[n]) liste.push(W.teile[n]);
      return liste;
    }

    // --- Der Lauf ---
    function neuerLauf(saat) {
      const W = neueWelt(saat);
      weltBis(W, 300);
      const x = K.W / 2;
      const S = {
        saat: W.saat, W, tick: 0, ms: 0, aus: false, grund: "", ereignis: [],
        // Die Schnur: Punkte { x, y, s (cm ab dem Anfang), n (nass) } und das
        // Ende (hx, hy) – es liegt noch zwischen dem letzten Punkt und dem Finger.
        pts: [], hx: x, hy: K.START_Y + K.START_L,
        // Der Funke: fs cm entlang der Schnur, fi der Punkt davor, sx/sy wo.
        fs: 0, fi: 0, sx: x, sy: K.START_Y,
        // Wohin der Finger das Ende zieht (cm).
        zx: x, zy: K.START_Y + K.START_L,
        maxY: K.START_Y, punkte: 0, bonus: 0, feuer: 0, an: new Set(), nassAn: new Set(),
        spruenge: 0,
        pilot: { i: 0, plan: null, zuletzt: 0, sim: false },
      };
      for (let s = 0; s <= K.START_L - K.PUNKT / 2; s += K.PUNKT) S.pts.push({ x, y: K.START_Y + s, s, n: 0 });
      return S;
    }

    const letzter = (S) => S.pts[S.pts.length - 1];
    const endeS = (S) => { const l = letzter(S); return l.s + abst(l.x, l.y, S.hx, S.hy); };
    const vorsprung = (S) => endeS(S) - S.fs;

    // Darf das Ende nach (x, y)?
    function frei(S, x, y, Lmax) {
      if (x < K.RAND || x > K.W - K.RAND || y < K.RAND) return false;
      const l = letzter(S);
      const s = l.s + abst(l.x, l.y, x, y);
      if (s - S.fs > Lmax) return false;
      for (const T of teileBei(S.W, y, y)) {
        for (const o of T.hind) {
          if (o.f === "k") { if (abst(x, y, o.x, o.y) < o.r + K.RAND) return false; }
          else if (x > o.x0 - K.RAND && x < o.x1 + K.RAND && y > o.y0 - K.RAND && y < o.y1 + K.RAND) return false;
        }
      }
      for (let i = S.pts.length - 1; i > S.fi; i -= 1) {
        const p = S.pts[i];
        if (s - p.s < K.SELBST_FREI) continue;
        if (abst(x, y, p.x, p.y) < K.SELBST) return false;
      }
      return true;
    }

    // Das Ende wandert zum Finger – höchstens LEGEN cm/s, in kleinen Stücken,
    // und gleitet an Kanten entlang.
    function legen(S) {
      const Lmax = vorratBei(S.maxY);
      let rest = K.LEGEN * DT;
      for (let n = 0; rest > 1e-6 && n < 12; n += 1) {
        const dx = S.zx - S.hx, dy = S.zy - S.hy;
        const d = Math.hypot(dx, dy);
        if (d < 0.05) break;
        const st = Math.min(rest, d, 0.6);
        const ux = dx / d, uy = dy / d;
        let nx = S.hx + ux * st, ny = S.hy + uy * st;
        if (!frei(S, nx, ny, Lmax)) {
          const proben = Math.abs(ux) >= Math.abs(uy)
            ? [[S.hx + Math.sign(ux) * st * Math.max(0.5, Math.abs(ux)), S.hy], [S.hx, S.hy + Math.sign(uy) * st * Math.abs(uy)]]
            : [[S.hx, S.hy + Math.sign(uy) * st * Math.max(0.5, Math.abs(uy))], [S.hx + Math.sign(ux) * st * Math.abs(ux), S.hy]];
          const ok = proben.find(([px, py]) => abst(px, py, S.hx, S.hy) > 0.02 && frei(S, px, py, Lmax));
          if (!ok) break;
          [nx, ny] = ok;
        }
        S.hx = nx;
        S.hy = ny;
        rest -= st;
        const l = letzter(S);
        const dl = abst(l.x, l.y, nx, ny);
        if (dl >= K.PUNKT) S.pts.push({ x: nx, y: ny, s: l.s + dl, n: 0 });
      }
    }

    function funkeSetzen(S) {
      const a = S.pts[S.fi];
      const b = S.pts[S.fi + 1] || { x: S.hx, y: S.hy, s: endeS(S) };
      const k = b.s > a.s ? klemm((S.fs - a.s) / (b.s - a.s), 0, 1) : 0;
      S.sx = a.x + (b.x - a.x) * k;
      S.sy = a.y + (b.y - a.y) * k;
      if (S.sy > S.maxY) S.maxY = S.sy;
      S.punkte = Math.floor(Math.max(0, S.maxY - K.START_Y) / K.JE_PUNKT) + S.bonus;
    }

    function ende(S, grund) {
      if (S.aus) return;
      S.aus = true;
      S.grund = grund;
      S.ereignis.push({ art: "aus", grund });
    }

    // Der Funke frisst sich vor.
    function brennen(S) {
      const ziel = S.fs + tempoBei(S.maxY) * DT;
      while (S.fi + 1 < S.pts.length && S.pts[S.fi + 1].s <= ziel) {
        S.fi += 1;
        if (S.pts[S.fi].n) {
          S.fs = S.pts[S.fi].s;
          funkeSetzen(S);
          ende(S, "nass");
          return;
        }
      }
      const e = endeS(S);
      if (ziel >= e) {
        S.fs = e;
        funkeSetzen(S);
        ende(S, "eingeholt");
        return;
      }
      S.fs = ziel;
      funkeSetzen(S);
      for (const T of teileBei(S.W, S.sy, S.sy)) {
        for (const f of T.feuer) {
          if (S.an.has(f.id) || abst(S.sx, S.sy, f.x, f.y) >= K.ZUEND_R) continue;
          S.an.add(f.id);
          S.feuer += 1;
          S.bonus += K.BONUS;
          funkeSetzen(S);
          S.ereignis.push({ art: "feuer", f });
        }
      }
    }

    // Die Abschnitte um das heile Stück der Schnur.
    function heilBereich(S) {
      let lo = Math.min(S.sy, S.hy), hi = Math.max(S.sy, S.hy);
      for (let i = S.fi + 1; i < S.pts.length; i += 8) { lo = Math.min(lo, S.pts[i].y); hi = Math.max(hi, S.pts[i].y); }
      return teileBei(S.W, lo - 20, hi + 20);
    }

    // Wo es eben tropft.
    const tropftJetzt = (d, ms) => ms >= d.phase && (ms - d.phase) % d.P < K.TAKT_MS;
    function tropfen(S) {
      for (const T of heilBereich(S)) {
        for (const d of T.tropfen) {
          if (!tropftJetzt(d, S.ms)) continue;
          S.ereignis.push({ art: "tropfen", d });
          let nass = false;
          for (let i = S.fi + 1; i < S.pts.length; i += 1) {
            const p = S.pts[i];
            if (!p.n && abst(p.x, p.y, d.x, d.y) < d.r) { p.n = 1; nass = true; }
          }
          if (abst(S.hx, S.hy, d.x, d.y) < d.r) {
            const l = letzter(S);
            const dl = abst(l.x, l.y, S.hx, S.hy);
            if (dl > 0.01) S.pts.push({ x: S.hx, y: S.hy, s: l.s + dl, n: 1 });
            else l.n = 1;
            nass = true;
          }
          if (nass) S.ereignis.push({ art: "nass", d });
          if (abst(S.sx, S.sy, d.x, d.y) < d.r) { ende(S, "nass"); return; }
        }
      }
    }

    // Die Kerzen: wann sie aufflackern (0 bis 1 wächst die Flamme, 1 brennt
    // der Ring, sonst 0).
    function kerzeLage(k, ms) {
      const t = (((ms - k.phase) % k.P) + k.P) % k.P;
      if (t < K.KERZE_SPITZE) return { wachs: 1, spitze: true, t };
      if (t > k.P - K.KERZE_VOR) return { wachs: (t - (k.P - K.KERZE_VOR)) / K.KERZE_VOR, spitze: false, t };
      return { wachs: 0, spitze: false, t };
    }
    function kerzen(S) {
      for (const T of heilBereich(S)) {
        for (const k of T.kerzen) {
          const lage = kerzeLage(k, S.ms);
          if (!lage.spitze) continue;
          let bis = -1;
          for (let i = S.pts.length - 1; i > S.fi; i -= 1) {
            if (abst(S.pts[i].x, S.pts[i].y, k.x, k.y) < k.r1) { bis = i; break; }
          }
          const kopf = abst(S.hx, S.hy, k.x, k.y) < k.r1;
          if (bis < 0 && !kopf) continue;
          const von = S.fs;
          if (kopf) {
            S.fs = endeS(S);
            S.fi = S.pts.length - 1;
          } else {
            S.fi = bis;
            S.fs = S.pts[bis].s;
          }
          S.spruenge += 1;
          funkeSetzen(S);
          S.ereignis.push({ art: "kerze", k, von, nach: S.fs });
          if (kopf) { ende(S, "eingeholt"); return; }
        }
      }
    }

    function schritt(S) {
      if (S.aus) return;
      S.tick += 1;
      S.ms += K.TAKT_MS;
      weltBis(S.W, Math.max(S.hy, S.sy) + 200);
      legen(S);
      brennen(S);
      if (!S.aus) tropfen(S);
      if (!S.aus) kerzen(S);
    }

    // Wohin der Finger zieht (cm) – auf mm gerundet, wie es die Aufzeichnung
    // kennt, und nie weiter als NAH vor dem Ende.
    function zielen(S, x, y) {
      const dx = x - S.hx, dy = y - S.hy;
      const d = Math.hypot(dx, dy);
      const k = d > K.NAH ? K.NAH / d : 1;
      S.zx = Math.round((S.hx + dx * k) * 10) / 10;
      S.zy = Math.round((S.hy + dy * k) * 10) / 10;
    }

    // Beim Zuschauen: das Ziel genau so, wie es aufgezeichnet ist (mm).
    function setzeZiel(S, a, b) {
      S.zx = a / 10;
      S.zy = b / 10;
    }

    // --- Der Pilot ---
    // Er folgt dem Weg; vor jeder Tropfstelle probiert er im Kopf, mit
    // wie vielen Schlaufen im Vorraum der Funke zwischen zwei Tropfen durch
    // den Ring kommt, und wartet am Ring auf den nächsten Tropfen.
    function klon(S) {
      const a = Math.max(0, S.fi - 1);
      return {
        ...S,
        pts: S.pts.slice(a).map((p) => ({ ...p })),
        fi: S.fi - a,
        an: new Set(S.an),
        nassAn: new Set(S.nassAn),
        ereignis: [],
        pilot: { ...S.pilot, plan: S.pilot.plan ? { ...S.pilot.plan } : null },
      };
    }

    function schlaufen(d, k) {
      const A = K.VORRAUM_B - 4;
      const H = d.yE - d.yQ;
      const pts = [];
      if (k > 0) {
        const sp = H / (k + 1);
        for (let j = 1; j <= k; j += 1) {
          const y = d.yQ + j * sp;
          const a = j % 2 ? -1 : 1;
          pts.push({ x: d.x + a * A, y }, { x: d.x - a * A, y });
        }
      }
      pts.push({ x: d.x, y: d.yE - 3 });
      return pts;
    }

    function naechsteTropfstelle(S) {
      for (const T of teileBei(S.W, S.hy - 20, S.hy + 120)) {
        for (const d of T.tropfen) if (d.id > S.pilot.zuletzt) return d;
      }
      return null;
    }

    function pilotPlanen(S, d) {
      if (S.pilot.sim) return { d, k: 0, pts: schlaufen(d, 0), j: 0, phase: "vorraum" };
      for (let k = 0; k <= 4; k += 1) {
        const T = klon(S);
        T.pilot.sim = true;
        T.pilot.plan = { d, k, pts: schlaufen(d, k), j: 0, phase: "vorraum" };
        for (let n = 0; n < 2400 && !T.aus && T.maxY < d.y + d.r + 6; n += 1) {
          if (T.tick % K.EIN === 0) pilotZiel(T);
          schritt(T);
        }
        if (!T.aus) return { d, k, pts: schlaufen(d, k), j: 0, phase: "vorraum" };
      }
      return { d, k: 0, pts: schlaufen(d, 0), j: 0, phase: "vorraum" };
    }

    function pilotZiel(S) {
      const P = S.pilot;
      const W = S.W;
      weltBis(W, S.hy + 250);
      if (!P.plan) {
        const d = naechsteTropfstelle(S);
        if (d && P.i >= d.iQ - 3) {
          P.plan = pilotPlanen(S, d);
        }
      }
      const plan = P.plan;
      if (plan) {
        const d = plan.d;
        if (plan.phase === "vorraum") {
          const q = plan.pts[plan.j];
          if (abst(S.hx, S.hy, q.x, q.y) < 1.2) {
            plan.j += 1;
            if (plan.j >= plan.pts.length) plan.phase = "warten";
          }
          const z = plan.pts[Math.min(plan.j, plan.pts.length - 1)];
          zielen(S, z.x, z.y);
          if (plan.phase === "vorraum") return;
        }
        if (plan.phase === "warten") {
          // Los, wenn der Funke vor dem nächsten Tropfen durch den Ring ist.
          const v = tempoBei(S.maxY);
          const L = vorsprung(S);
          const bis = S.ms < d.phase ? d.phase - S.ms : d.P - (S.ms - d.phase) % d.P;
          const durch = (L + 2 * d.r + 7) / v * 1000 + (P.marge || 60);
          if (durch >= bis && L >= v * 0.12) { zielen(S, d.x, d.yE - 3); return; }
          plan.phase = "durch";
        }
        if (plan.phase === "durch") {
          zielen(S, d.x, d.y + d.r + 5);
          if (S.hy > d.y + d.r + 2) {
            P.plan = null;
            P.zuletzt = d.id;
            P.i = d.iX;
          }
          return;
        }
      }
      while (P.i < W.weg.length - 1 && abst(W.weg[P.i].x, W.weg[P.i].y, S.hx, S.hy) < 3.5) P.i += 1;
      const z = W.weg[Math.min(P.i + 1, W.weg.length - 1)];
      zielen(S, z.x, z.y);
    }

    // Die Enden, wie die Aufzeichnung sie in c kennt.
    const FLAGGE = { eingeholt: 1, nass: 2 };
    const GRUND = { 1: "eingeholt", 2: "nass" };

    return {
      K, DT, wuerfel, saatFuer, tempoBei, vorratBei, freiBei, tropfRBei, luftBei, wasIn,
      neueWelt, weltBis, teileBei, abschnitt, neuerLauf, schritt, zielen, setzeZiel, frei, endeS, vorsprung,
      kerzeLage, tropftJetzt, pilotZiel, klon, schlaufen, ende, FLAGGE, GRUND, abstandZu,
    };
  }
  // --- Kern: Ende ---

  const kern = kernBauen();
  const K = kern.K;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const TAU = Math.PI * 2;
  const abst = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

  const TOP_COUNT = 5;
  const AUS_MS = 1700;            // so lange dauert das Verglühen vor der Tafel
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.zuendschnur", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    endet: 0,               // die Bildzeit, zu der der Funke erlosch
    dauer: 0,               // die Spielzeit dazu (s)
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,                // was vom letzten Bild an Spielzeit übrig blieb (ms)
    ziel: { a: 0, b: 0, c: 0 },
    // Wohin der Finger zieht (cm) – zwischen zwei Proben gesammelt.
    hand: { x: 0, y: 0 },
    funken: [], rauch: [], splash: [], spruehen: [], schrift: [], blitze: [],
    feuerZeit: new Map(),   // Feuerwerk-id → Bildzeit der Zündung
    kerzeZeit: [],          // Sprünge an Kerzen (Bildzeit, Kerze)
    cam: 0,                 // die Höhe (cm), die unten im Bild steht
    licht: 1,               // wie hell der Funke noch leuchtet (beim Verglühen 0)
    neuling: false,
    autopilot: null,        // spielt der eingebaute Pilot? (Vorführung, Prüfskripte)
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
  let klRegen = null;
  let klZisch = null;

  function clearStep() {
    if (stepTimer) { window.clearTimeout(stepTimer); stepTimer = null; }
  }

  function stopLoop() {
    if (frame) { window.cancelAnimationFrame(frame); frame = null; }
  }

  // ---------------------------------------------------------------------------
  // Klang
  // ---------------------------------------------------------------------------
  const zuletzt = new Map();
  function ton(id, o = {}, pause = 40) {
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }

  function kulisseAn() {
    if (!klRegen) klRegen = klang()?.kulisse?.("zuendschnur.regen", { laut: 0.2 }) || null;
  }
  function zischAn() {
    if (!klZisch) klZisch = klang()?.kulisse?.("zuendschnur.zisch", { laut: 0.32 }) || null;
  }
  function zischAus() {
    klZisch?.stop();
    klZisch = null;
  }
  function kulisseAus() {
    klRegen?.stop();
    klRegen = null;
    zischAus();
  }

  // ---------------------------------------------------------------------------
  // Was am Funken geschieht
  // ---------------------------------------------------------------------------
  function nachSchritt(S) {
    for (const e of S.ereignis) {
      if (e.art === "feuer") gezuendet(e.f);
      else if (e.art === "nass") nassGeworden(e.d);
      else if (e.art === "kerze") kerzeSprung(e);
      else if (e.art === "aus") erloschen(e.grund, state.phase !== "spiel");
    }
    S.ereignis.length = 0;
    if (S.punkte !== state.punkte) {
      state.punkte = S.punkte;
      shell.setCount(state.punkte);
    }
  }

  // Ein Feuerwerk zündet: Licht, Funken, Klang – und die Punkte steigen auf.
  function gezuendet(f) {
    state.feuerZeit.set(f.id, state.zeit);
    ton("zuendschnur.zuenden", { laut: 0.75 }, 0);
    if (f.art === "rakete") window.setTimeout(() => { if (state.feuerZeit.has(f.id)) ton("zuendschnur.knall", { laut: 0.7 }, 0); }, 900);
    else ton("zuendschnur.knistern", { laut: 0.6 }, 0);
    kids()?.vibrate?.([10, 30, 16]);
    state.schrift.push({ x: f.x + (f.x < K.W / 2 ? 9 : -9), y: f.y + 5, text: `+${K.BONUS}`, t0: state.zeit });
  }

  function nassGeworden(d) {
    ton("zuendschnur.nass", { laut: 0.35 }, 120);
    state.splash.push({ x: d.x, y: d.y, r: d.r, t0: state.zeit, nass: true });
  }

  function kerzeSprung(e) {
    ton("zuendschnur.kerze", { laut: 0.7 }, 0);
    kids()?.vibrate?.(14);
    state.kerzeZeit.push({ t0: state.zeit, k: e.k });
    state.blitze.push({ x: e.k.x, y: e.k.y, t0: state.zeit, r: e.k.r1 });
  }

  // Der Funke erlischt: Ein letzter Rauch, dann wird es dunkel.
  function erloschen(grund, nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    state.ziel = { a: Math.round(S.zx * 10), b: Math.round(S.zy * 10), c: kern.FLAGGE[grund] || 1 };
    if (state.phase === "spiel") gegner?.takt(S.punkte, state.ziel);
    state.endet = state.zeit || 1e-3;
    state.dauer = S.ms / 1000;
    state.grund = grund;
    zischAus();
    ton(grund === "nass" ? "zuendschnur.nass" : "zuendschnur.aus", { laut: 0.85 }, 0);
    kids()?.vibrate?.([30, 40, 60]);
    for (let i = 0; i < (ruhig() ? 4 : 16); i += 1) rauchStoss(S.sx, S.sy, 1.6);
    if (nurBild || state.phase !== "spiel") return;
    clearStep();
    freigeben();
    stepTimer = window.setTimeout(finish, AUS_MS);
  }

  // ---------------------------------------------------------------------------
  // Die Hand: gelesen alle drei Schritte (33 ms)
  // ---------------------------------------------------------------------------
  // a, b: wohin der Finger das Ende zieht (mm); c: das Ende (kern.FLAGGE).
  function lesen() {
    const S = state.S;
    if (state.autopilot) {
      kern.pilotZiel(S);
      state.hand = { x: S.zx, y: S.zy };
    } else {
      tastenSchieben();
      kern.zielen(S, state.hand.x, state.hand.y);
      // Was das Ende nicht erreicht, bleibt nicht als Ziel stehen.
      state.hand = { x: S.zx, y: S.zy };
    }
    state.ziel = { a: Math.round(S.zx * 10), b: Math.round(S.zy * 10), c: 0 };
    gegner?.takt(S.punkte, state.ziel);
  }

  function spielTakt(dt) {
    const S = state.S;
    state.rest = Math.min(state.rest + dt * 1000, 400);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      kern.schritt(S);
      nachSchritt(S);
      if (S.aus) break;
      if (S.tick % K.EIN === 0) lesen();
    }
    if (S.aus) state.rest = 0;
  }

  // Der Finger, die Maus oder die Tasten schieben das Ziel (CSS-Pixel → cm).
  function schieben(dxCss, dyCss) {
    if (state.phase !== "spiel" || state.endet || state.autopilot) return;
    const proCm = view.m / view.dpr;
    if (!(proCm > 0)) return;
    state.hand.x += dxCss / proCm;
    state.hand.y -= dyCss / proCm;
    const S = state.S;
    const d = abst(state.hand.x, state.hand.y, S.hx, S.hy);
    if (d > K.NAH) {
      state.hand.x = S.hx + (state.hand.x - S.hx) * K.NAH / d;
      state.hand.y = S.hy + (state.hand.y - S.hy) * K.NAH / d;
    }
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Nach dem Erlöschen läuft die Uhr weiter, und die Aufzeichnung hält das
    // Ende fest: So sieht man es beim Zuschauen so lange wie damals.
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      gegner?.takt(state.punkte, state.ziel);
    }
    nebenbei(dt);
  }

  function loop(now) {
    frame = window.requestAnimationFrame(loop);
    const dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    messen();
    takt(dt);
    zeichnen();
  }

  // Funken, Rauch, Spritzer und Feuerwerk – nur fürs Bild.
  function funkenStoss(x, y, n, kraft = 1, farbe = null) {
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * TAU;
      const v = (18 + Math.random() * 46) * kraft;
      state.funken.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, leben: 0.18 + Math.random() * 0.35 * kraft, alt: 0, farbe });
    }
  }
  function rauchStoss(x, y, kraft = 1) {
    state.rauch.push({
      x: x + (Math.random() - 0.5) * 2, y: y + (Math.random() - 0.5) * 2,
      vx: (Math.random() - 0.5) * 6 * kraft, vy: (Math.random() - 0.3) * 6 * kraft,
      r: 1.5 + Math.random() * 1.5, wachs: 5 + Math.random() * 5 * kraft, leben: 1.2 + Math.random() * 1.2 * kraft, alt: 0,
    });
  }

  let funkenRest = 0;
  let rauchRest = 0;
  const tropfenZuletzt = new Map();
  function nebenbei(dt) {
    const S = state.S;
    if (!S) return;
    const brennt = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    state.licht = brennt ? 1 : (state.endet ? Math.max(0, state.licht - dt * 1.4) : state.licht);
    if (brennt && S.tick > 0) {
      funkenRest += dt * (ruhig() ? 10 : 46);
      while (funkenRest >= 1) { funkenRest -= 1; funkenStoss(S.sx, S.sy, 1, 0.8); }
      rauchRest += dt * (ruhig() ? 3 : 9);
      while (rauchRest >= 1) { rauchRest -= 1; rauchStoss(S.sx, S.sy); }
    }
    // Die Kamera folgt dem Funken – etwas voraus, wo das Ende liegt.
    const ziel = Math.max(0, S.sy + clamp(S.hy - S.sy, -10, 60) * 0.35 - sichtUnten());
    state.cam = state.phase === "bereit" ? ziel : state.cam + (ziel - state.cam) * Math.min(1, dt * 3.2);
    // Feuerwerk: Funken, solange es brennt.
    for (const [id, t0] of state.feuerZeit) {
      const f = feuerNach(id);
      if (!f) continue;
      const alt = state.zeit - t0;
      if (f.art === "rakete") {
        if (alt < 0.9 && Math.random() < dt * 40) funkenStoss(f.x, f.y + alt * 30, 1, 0.6, "gold");
        if (alt >= 0.9 && alt - dt < 0.9) for (let i = 0; i < (ruhig() ? 10 : 46); i += 1) state.spruehen.push(spruehTeil(f.x, f.y + 26, i));
      } else if (alt < 2.6) {
        const n = (ruhig() ? 12 : 110) * dt;
        for (let i = 0; i < n || Math.random() < n - i; i += 1) {
          if (i >= n) break;
          const a = f.art === "rad" ? alt * 18 + (i % 2) * Math.PI + (Math.random() - 0.5) * 0.4 : Math.random() * TAU;
          const v = f.art === "rad" ? 34 + Math.random() * 16 : 20 + Math.random() * 46;
          state.spruehen.push({
            x: f.x, y: f.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, alt: 0, leben: 0.5 + Math.random() * 0.6,
            farbe: ["#ffd36a", "#ff7a3c", "#fff1c2", f.art === "rad" ? "#7fe0ff" : "#ff4f6d"][Math.floor(Math.random() * 4)],
          });
        }
      }
    }
    // Tropfen, die eben fielen (auch weit weg vom Funken): ein Spritzer und Klang.
    for (const T of sichtbareTeile()) {
      for (const d of T.tropfen) {
        const k = Math.floor((S.ms - d.phase) / d.P);
        if (S.ms < d.phase) continue;
        if (tropfenZuletzt.get(d.id) !== k) {
          if (tropfenZuletzt.has(d.id)) {
            state.splash.push({ x: d.x, y: d.y, r: d.r, t0: state.zeit });
            if (brennt) ton("zuendschnur.tropfen", { laut: 0.32, hoehe: 0.9 + (d.id % 5) * 0.06 }, 30);
          }
          tropfenZuletzt.set(d.id, k);
        }
      }
    }
    const zieh = (liste, fn) => liste.filter((p) => { p.alt += dt; fn(p); return p.alt < p.leben; });
    state.funken = zieh(state.funken, (f) => { f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 1 - dt * 3; f.vy *= 1 - dt * 3; });
    state.spruehen = zieh(state.spruehen, (f) => { f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 1 - dt * 1.6; f.vy *= 1 - dt * 1.6; });
    state.rauch = zieh(state.rauch, (r) => { r.x += r.vx * dt; r.y += r.vy * dt + dt * 2; r.r += r.wachs * dt; });
    state.splash = state.splash.filter((s) => state.zeit - s.t0 < 0.6);
    state.blitze = state.blitze.filter((b) => state.zeit - b.t0 < 0.5);
    state.schrift = state.schrift.filter((s) => state.zeit - s.t0 < 1.3);
    if (state.funken.length > 260) state.funken.splice(0, state.funken.length - 260);
    if (state.spruehen.length > 420) state.spruehen.splice(0, state.spruehen.length - 420);
    if (state.rauch.length > 90) state.rauch.splice(0, state.rauch.length - 90);
  }

  function spruehTeil(x, y, i) {
    const a = (i / 46) * TAU + Math.random() * 0.2;
    const v = 40 + Math.random() * 30;
    return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, alt: 0, leben: 0.9 + Math.random() * 0.5, farbe: ["#ff4f6d", "#ffd36a", "#7fe0ff", "#b98cff"][i % 4] };
  }

  function feuerNach(id) {
    const W = state.S.W;
    for (let n = Math.max(0, W.n - 1); n >= 0; n -= 1) {
      const T = W.teile[n];
      if (!T) continue;
      const f = T.feuer.find((q) => q.id === id);
      if (f) return f;
      if (T.y1 < state.S.sy - 300) break;
    }
    return null;
  }

  // ---------------------------------------------------------------------------
  // Das Bild
  // ---------------------------------------------------------------------------
  // Gemalt wird alles im warmen Licht des Funkens; darüber kommt die Nacht –
  // ein dunkler Schleier, der nur um den Funken offen ist. Was der Funke
  // nicht sieht (hinter Kisten), deckt die Nacht wieder zu: harte Schatten,
  // die mit dem Flackern zittern. Vorgemalt sind der Boden (ein Stück, das
  // sich wiederholt), jedes Gerümpel, die Zettel und die Lichter: Je Bild wird
  // nur 1:1 kopiert.
  const view = { cssW: 0, cssH: 0, dpr: 1, pw: 0, ph: 0, frei: 0, oben: 0, m: 1, ox: 0 };
  const LICHT_R = 64;               // so weit (cm) reicht das Licht des Funkens
  const NACHT = [6, 8, 20];
  const NACHT_A = 0.72;
  const NACHT_FARBE = `rgba(${NACHT.join(",")},${NACHT_A})`;
  const BODEN_P = 64;               // so hoch (cm) ist das Stück Boden, das sich wiederholt
  const X = (x) => view.ox + x * view.m;
  const Y = (y) => view.ph - (y - state.cam) * view.m;

  function buildPlatz() {
    const platz = shell.el("div", "zds-platz");
    feld = shell.el("div", "zds-feld");
    canvas = document.createElement("canvas");
    canvas.className = "zds-canvas";
    canvas.setAttribute("aria-hidden", "true");
    feld.append(canvas);
    g = canvas.getContext("2d");
    platz.append(feld);
    return platz;
  }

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
    view.pw = Math.round(cssW * dpr);
    view.ph = Math.round(cssH * dpr);
    canvas.width = view.pw;
    canvas.height = view.ph;
    view.oben = frei * dpr;
    // Hochkant füllt der Estrich die Breite, quer die Höhe (150 cm sichtbar).
    view.m = Math.max(1, Math.min(view.pw / 132, (view.ph - view.oben) / 150));
    view.ox = Math.round((view.pw - K.W * view.m) / 2);
    bilder = null;
  }

  // So weit (cm) unter dem Funken endet das Bild: Er steht im unteren Drittel.
  const sichtUnten = () => (view.m > 0 && view.ph ? 0.3 * (view.ph - view.oben) / view.m : 60);
  function sichtbareTeile() {
    const S = state.S;
    if (!S || !view.m) return [];
    return kern.teileBei(S.W, state.cam - 20, state.cam + view.ph / view.m + 20);
  }

  // ---------------------------------------------------------------------------
  // Vorgemalt
  // ---------------------------------------------------------------------------
  let bilder = null;
  // Vorgemaltes je Ding im Estrich; was weit unter dem Bild liegt, fliegt
  // wieder hinaus (ein langer Lauf sähe sonst Hunderte Kisten).
  let gemalt = new Map();
  let aufraeumen = 0;
  function altesWeg() {
    if ((aufraeumen += 1) % 90) return;
    const unten = state.cam - 80;
    for (const o of gemalt.keys()) if ((o.y1 ?? o.y) < unten) gemalt.delete(o);
  }

  function leinwand(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  }

  // Ein fester Würfel fürs Bild (nicht der Estrich: der kommt aus der Saat).
  const bildWuerfel = (s) => kern.wuerfel(Math.floor(s) >>> 0);

  function alleBilder() {
    if (bilder) return bilder;
    gemalt = new Map();
    const m = view.m;
    const B = {};
    B.boden = bodenMalen();
    const L = 2 * Math.round(LICHT_R * m);
    B.L = L;
    B.loch = leinwand(L, L);
    {
      const c = B.loch.getContext("2d");
      const gr = c.createRadialGradient(L / 2, L / 2, 0, L / 2, L / 2, L / 2);
      gr.addColorStop(0, "rgba(0,0,0,1)");
      gr.addColorStop(0.22, "rgba(0,0,0,0.98)");
      gr.addColorStop(0.5, "rgba(0,0,0,0.74)");
      gr.addColorStop(0.78, "rgba(0,0,0,0.3)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = gr;
      c.fillRect(0, 0, L, L);
    }
    B.lichtKarte = leinwand(L, L);
    B.lk = B.lichtKarte.getContext("2d");
    B.glut = glowMalen(10 * m, [[0, "rgba(255,236,190,0.95)"], [0.18, "rgba(255,176,80,0.55)"], [0.5, "rgba(255,110,30,0.16)"], [1, "rgba(255,80,20,0)"]]);
    B.warm = glowMalen(30 * m, [[0, "rgba(255,150,60,0.22)"], [0.5, "rgba(255,120,40,0.08)"], [1, "rgba(255,100,30,0)"]]);
    B.kerzeLicht = glowMalen(24 * m, [[0, "rgba(255,200,120,0.4)"], [0.4, "rgba(255,160,70,0.14)"], [1, "rgba(255,140,50,0)"]]);
    B.feuerLicht = glowMalen(56 * m, [[0, "rgba(255,210,140,0.55)"], [0.35, "rgba(255,150,70,0.22)"], [1, "rgba(255,120,40,0)"]]);
    B.flamme = flammeMalen(m);
    B.mond = mondMalen(m);
    B.kerze = kerzeMalen(m);
    B.zettel = {};
    bilder = B;
    return B;
  }

  function glowMalen(r, stops) {
    const R = Math.max(2, Math.round(r));
    const c = leinwand(2 * R, 2 * R);
    const x = c.getContext("2d");
    const gr = x.createRadialGradient(R, R, 0, R, R, R);
    stops.forEach(([o, f]) => gr.addColorStop(o, f));
    x.fillStyle = gr;
    x.fillRect(0, 0, 2 * R, 2 * R);
    return c;
  }

  function flammeMalen(m) {
    const w = Math.max(6, Math.round(5 * m)), h = Math.max(10, Math.round(9 * m));
    const c = leinwand(w, h);
    const x = c.getContext("2d");
    const gr = x.createRadialGradient(w / 2, h * 0.66, 0, w / 2, h * 0.6, h * 0.55);
    gr.addColorStop(0, "rgba(255,255,235,1)");
    gr.addColorStop(0.3, "rgba(255,214,120,0.9)");
    gr.addColorStop(0.7, "rgba(255,120,40,0.45)");
    gr.addColorStop(1, "rgba(255,80,20,0)");
    x.fillStyle = gr;
    x.beginPath();
    x.moveTo(w / 2, 0);
    x.bezierCurveTo(w * 0.95, h * 0.45, w * 0.92, h * 0.98, w / 2, h);
    x.bezierCurveTo(w * 0.08, h * 0.98, w * 0.05, h * 0.45, w / 2, 0);
    x.fill();
    return c;
  }

  // Das Mondlicht einer Dachluke auf dem Boden: ein schräges, weiches Viereck
  // mit dem Kreuz des Fensters.
  function mondMalen(m) {
    const w = Math.round(40 * m), h = Math.round(34 * m);
    const c = leinwand(w, h);
    const x = c.getContext("2d");
    x.translate(w / 2, h / 2);
    x.transform(1, 0, -0.28, 1, 0, 0);
    const pw = 30 * m, ph = 24 * m;
    x.shadowColor = "rgba(170,200,255,0.7)";
    x.shadowBlur = 3 * m;
    x.fillStyle = "rgba(170,200,255,0.55)";
    x.fillRect(-pw / 2, -ph / 2, pw, ph);
    x.shadowBlur = 0;
    x.globalCompositeOperation = "destination-out";
    x.fillStyle = "rgba(0,0,0,0.85)";
    x.fillRect(-0.9 * m, -ph / 2, 1.8 * m, ph);
    x.fillRect(-pw / 2, -0.9 * m, pw, 1.8 * m);
    return c;
  }

  function kerzeMalen(m) {
    const R = Math.round((K.KERZE_R0 + 1.6) * m);
    const c = leinwand(2 * R, 2 * R);
    const x = c.getContext("2d");
    const r0 = K.KERZE_R0 * m;
    x.translate(R, R);
    x.fillStyle = "rgba(0,0,0,0.35)";
    x.beginPath(); x.arc(0.5 * m, 0.7 * m, r0 + 0.8 * m, 0, TAU); x.fill();
    const gr = x.createRadialGradient(-r0 * 0.4, -r0 * 0.4, r0 * 0.1, 0, 0, r0);
    gr.addColorStop(0, "#f3d27a");
    gr.addColorStop(0.6, "#b8862f");
    gr.addColorStop(1, "#6e4c17");
    x.fillStyle = gr;
    x.beginPath(); x.arc(0, 0, r0, 0, TAU); x.fill();
    x.strokeStyle = "rgba(255,236,170,0.5)";
    x.lineWidth = 0.3 * m;
    x.beginPath(); x.arc(0, 0, r0 * 0.72, 0, TAU); x.stroke();
    // Die Kerze von oben: Wachs, ein Tropfen, der Docht.
    const k = 1.5 * m;
    const wg = x.createRadialGradient(-k * 0.3, -k * 0.3, 0, 0, 0, k);
    wg.addColorStop(0, "#fffaf0");
    wg.addColorStop(1, "#e7dcc4");
    x.fillStyle = wg;
    x.beginPath(); x.arc(0, 0, k, 0, TAU); x.fill();
    x.fillStyle = "#f6efe0";
    x.beginPath(); x.ellipse(k * 0.9, k * 0.3, k * 0.35, k * 0.6, 0.4, 0, TAU); x.fill();
    x.fillStyle = "#2a2018";
    x.beginPath(); x.arc(0, 0, 0.25 * m, 0, TAU); x.fill();
    return c;
  }

  // Der Boden: Dielen in Laufrichtung, links und rechts die Dachschräge mit
  // Sparren, Schalung und Spinnweben. Ein Stück, BODEN_P cm hoch.
  function bodenMalen() {
    const m = view.m;
    const w = view.pw;
    const h = Math.max(8, Math.round(BODEN_P * m));
    const c = leinwand(w, h);
    const x = c.getContext("2d");
    const r = bildWuerfel(7331);
    const x0 = view.ox, x1 = view.ox + K.W * m;
    // Die Dielen.
    const breite = K.W / 9;
    for (let i = 0; i < 9; i += 1) {
      const a = x0 + i * breite * m, b = a + breite * m;
      const l = 27 + r() * 9, s = 30 + r() * 14, hue = 24 + r() * 8;
      x.fillStyle = `hsl(${hue}, ${s}%, ${l}%)`;
      x.fillRect(a, 0, b - a, h);
      // Maserung: feine, leicht wellige Linien.
      for (let j = 0; j < 7; j += 1) {
        const gx = a + (0.1 + r() * 0.8) * (b - a);
        x.strokeStyle = `hsla(${hue - 4}, ${s + 6}%, ${l - 7 - r() * 5}%, ${0.25 + r() * 0.3})`;
        x.lineWidth = Math.max(1, (0.12 + r() * 0.2) * m);
        x.beginPath();
        const phase = r() * TAU, amp = (0.2 + r() * 0.6) * m;
        for (let yy = 0; yy <= h; yy += 6) {
          const xx = gx + Math.sin(phase + (yy / h) * TAU * 2) * amp;
          if (yy === 0) x.moveTo(xx, yy); else x.lineTo(xx, yy);
        }
        x.stroke();
      }
      // Ein Ast im Holz.
      if (r() < 0.5) {
        const ax = a + (0.25 + r() * 0.5) * (b - a), ay = r() * h;
        x.fillStyle = `hsla(${hue - 6}, ${s + 10}%, ${l - 14}%, 0.75)`;
        x.beginPath(); x.ellipse(ax, ay, 0.9 * m, 1.6 * m, 0, 0, TAU); x.fill();
        x.strokeStyle = `hsla(${hue - 6}, ${s + 10}%, ${l - 10}%, 0.45)`;
        x.lineWidth = Math.max(1, 0.2 * m);
        x.beginPath(); x.ellipse(ax, ay, 1.6 * m, 3 * m, 0, 0, TAU); x.stroke();
      }
      // Wo eine Diele endet: eine Fuge quer, daneben zwei Nägel.
      const fy = Math.round(r() * h);
      x.fillStyle = "rgba(20,10,6,0.7)";
      x.fillRect(a, fy, b - a, Math.max(1, 0.25 * m));
      x.fillStyle = "rgba(40,34,30,0.9)";
      [0.3, 0.7].forEach((k) => {
        x.beginPath(); x.arc(a + k * (b - a), (fy + 1.6 * m) % h, Math.max(1, 0.28 * m), 0, TAU); x.fill();
      });
      // Die Fuge zwischen den Dielen.
      x.fillStyle = "rgba(15,8,4,0.85)";
      x.fillRect(Math.round(b) - Math.max(1, Math.round(0.15 * m)), 0, Math.max(1, Math.round(0.3 * m)), h);
    }
    // Staub und Kratzer.
    for (let i = 0; i < 70; i += 1) {
      x.fillStyle = `rgba(${r() < 0.5 ? "230,210,180" : "20,12,8"},${0.04 + r() * 0.06})`;
      x.beginPath(); x.arc(x0 + r() * (x1 - x0), r() * h, (0.3 + r() * 1.6) * m, 0, TAU); x.fill();
    }
    // Die Dachschräge links und rechts.
    [[0, x0, -1], [x1, w, 1]].forEach(([a, b, seite]) => {
      if (b - a < 1) return;
      x.fillStyle = "#2c1d14";
      x.fillRect(a, 0, b - a, h);
      // Die Schalung: Bretter in Laufrichtung.
      for (let bx = seite < 0 ? x0 : x1, i = 0; seite < 0 ? bx > 0 : bx < w; bx += seite * 9 * m, i += 1) {
        x.fillStyle = `hsl(25, ${22 + (i % 3) * 5}%, ${14 + (i % 2) * 3}%)`;
        x.fillRect(seite < 0 ? bx - 9 * m : bx, 0, 9 * m, h);
        x.fillStyle = "rgba(0,0,0,0.55)";
        x.fillRect(seite < 0 ? bx - 9 * m : bx, 0, Math.max(1, 0.3 * m), h);
      }
      // Je Stück ein Sparren quer.
      const sy = h * 0.5;
      const sg = x.createLinearGradient(0, sy - 4 * m, 0, sy + 4 * m);
      sg.addColorStop(0, "#6b4a30");
      sg.addColorStop(0.5, "#4d3321");
      sg.addColorStop(1, "#2e1e13");
      x.fillStyle = sg;
      x.fillRect(a, sy - 4 * m, b - a, 8 * m);
      // Gegen aussen (das Dach steigt) wird es dunkler.
      const dg = x.createLinearGradient(seite < 0 ? x0 : x1, 0, seite < 0 ? 0 : w, 0);
      dg.addColorStop(0, "rgba(0,0,0,0)");
      dg.addColorStop(1, "rgba(0,0,0,0.6)");
      x.fillStyle = dg;
      x.fillRect(a, 0, b - a, h);
      // Spinnweben im Winkel zwischen Sparren und Schwelle.
      const wx = seite < 0 ? x0 - 6 * m : x1 + 6 * m;
      x.strokeStyle = "rgba(220,220,230,0.22)";
      x.lineWidth = Math.max(1, 0.12 * m);
      for (let k = 1; k <= 4; k += 1) {
        x.beginPath();
        x.arc(seite < 0 ? x0 - 0.5 * m : x1 + 0.5 * m, sy + 4 * m, k * 2.2 * m, seite < 0 ? Math.PI * 1.02 : Math.PI * 1.5, seite < 0 ? Math.PI * 1.5 : Math.PI * 1.98);
        x.stroke();
      }
      for (let k = 0; k < 4; k += 1) {
        const an = (seite < 0 ? Math.PI : Math.PI * 1.5) + (k / 3) * Math.PI / 2;
        x.beginPath();
        x.moveTo(seite < 0 ? x0 - 0.5 * m : x1 + 0.5 * m, sy + 4 * m);
        x.lineTo(seite < 0 ? x0 - 0.5 * m + Math.cos(an) * 9 * m : x1 + 0.5 * m + Math.cos(an) * 9 * m, sy + 4 * m + Math.sin(an) * 9 * m);
        x.stroke();
      }
      void wx;
    });
    // Die Schwelle, wo die Schräge auf den Boden trifft.
    [x0, x1].forEach((sx, i) => {
      const bw = 3 * m;
      const a = i === 0 ? sx - bw : sx;
      const gr = x.createLinearGradient(a, 0, a + bw, 0);
      gr.addColorStop(0, i === 0 ? "#2a1a10" : "#7a5536");
      gr.addColorStop(1, i === 0 ? "#7a5536" : "#2a1a10");
      x.fillStyle = gr;
      x.fillRect(a, 0, bw, h);
    });
    return c;
  }

  // --- Gerümpel ---
  function gerümpelBild(o) {
    let b = gemalt.get(o);
    if (b) return b;
    const m = view.m;
    const pad = Math.ceil(2.4 * m);
    const w = (o.x1 - o.x0) * m, h = (o.y1 - o.y0) * m;
    const c = leinwand(w + 2 * pad, h + 2 * pad);
    const x = c.getContext("2d");
    const r = bildWuerfel(o.x * 131 + o.y * 17 + 3);
    x.translate(pad, pad);
    const art = o.art;
    // Der weiche Schatten am Boden (nicht bei Pfützen).
    if (art !== "pfuetze") {
      x.save();
      x.shadowColor = "rgba(0,0,0,0.6)";
      x.shadowBlur = 1.6 * m;
      x.shadowOffsetX = 0.5 * m;
      x.shadowOffsetY = 0.8 * m;
      x.fillStyle = "rgba(0,0,0,0.5)";
      if (o.f === "k") { x.beginPath(); x.arc(w / 2, h / 2, o.r * m * 0.97, 0, TAU); x.fill(); }
      else x.fillRect(0.3 * m, 0.3 * m, w - 0.6 * m, h - 0.6 * m);
      x.restore();
    }
    const kante = (farbeHell, farbeDunkel, d = 0.6) => {
      // Ein Rand: oben links Licht, unten rechts Schatten.
      x.lineWidth = d * m;
      x.strokeStyle = farbeHell;
      x.beginPath(); x.moveTo(d * m / 2, h - d * m / 2); x.lineTo(d * m / 2, d * m / 2); x.lineTo(w - d * m / 2, d * m / 2); x.stroke();
      x.strokeStyle = farbeDunkel;
      x.beginPath(); x.moveTo(w - d * m / 2, d * m / 2); x.lineTo(w - d * m / 2, h - d * m / 2); x.lineTo(d * m / 2, h - d * m / 2); x.stroke();
    };
    if (art === "kiste" || art === "pfosten") {
      if (art === "pfosten") {
        // Ein Ständer bis unters Dach: Hirnholz mit Jahrringen.
        x.fillStyle = "#8a6440";
        x.fillRect(0, 0, w, h);
        x.strokeStyle = "rgba(70,40,20,0.55)";
        x.lineWidth = Math.max(1, 0.2 * m);
        for (let k = 1; k < 7; k += 1) { x.beginPath(); x.arc(w * 0.42, h * 0.55, k * 0.75 * m, 0, TAU); x.stroke(); }
        x.strokeStyle = "rgba(30,15,8,0.8)";
        x.lineWidth = Math.max(1, 0.3 * m);
        x.beginPath(); x.moveTo(w * 0.42, h * 0.55); x.lineTo(w * 0.95, h * 0.3); x.stroke();
        kante("rgba(255,220,170,0.35)", "rgba(20,10,5,0.6)", 0.7);
      } else {
        const hue = 28 + r() * 10, l = 38 + r() * 8;
        x.fillStyle = `hsl(${hue}, 38%, ${l}%)`;
        x.fillRect(0, 0, w, h);
        // Bretter quer zur langen Seite.
        const quer = w >= h;
        const n = Math.max(2, Math.round((quer ? h : w) / (4.5 * m)));
        for (let k = 0; k < n; k += 1) {
          x.fillStyle = `hsla(${hue}, 40%, ${l - 4 + r() * 8}%, 1)`;
          if (quer) x.fillRect(0, (k * h) / n, w, h / n - 0.25 * m);
          else x.fillRect((k * w) / n, 0, w / n - 0.25 * m, h);
          x.fillStyle = "rgba(25,12,5,0.6)";
          if (quer) x.fillRect(0, ((k + 1) * h) / n - 0.25 * m, w, 0.25 * m);
          else x.fillRect(((k + 1) * w) / n - 0.25 * m, 0, 0.25 * m, h);
        }
        // Der Rahmen und die Nägel.
        x.strokeStyle = `hsl(${hue - 4}, 40%, ${l - 14}%)`;
        x.lineWidth = 1.6 * m;
        x.strokeRect(0.8 * m, 0.8 * m, w - 1.6 * m, h - 1.6 * m);
        x.fillStyle = "rgba(40,40,44,0.9)";
        [[1, 1], [w / m - 1, 1], [1, h / m - 1], [w / m - 1, h / m - 1]].forEach(([nx, ny]) => {
          x.beginPath(); x.arc(nx * m, ny * m, 0.3 * m, 0, TAU); x.fill();
        });
        // Mal eine Aufschrift mit Schablone.
        if (r() < 0.55 && w > 12 * m && h > 9 * m) {
          const worte = ["1. AUGUST", "ZERBRECHLICH", "BÜCHER", "WEIHNACHTEN", "OBEN", "ALT", "STROH"];
          x.save();
          x.translate(w / 2, h / 2);
          if (!quer) x.rotate(-Math.PI / 2);
          x.fillStyle = "rgba(30,14,8,0.55)";
          x.font = `700 ${Math.round(2.2 * m)}px ui-monospace, Menlo, monospace`;
          x.textAlign = "center";
          x.textBaseline = "middle";
          x.fillText(worte[Math.floor(r() * worte.length)], 0, 0);
          x.restore();
        }
        kante("rgba(255,225,180,0.35)", "rgba(15,8,4,0.65)");
      }
    } else if (art === "truhe") {
      x.fillStyle = "#5b3420";
      x.fillRect(0, 0, w, h);
      const lg = x.createLinearGradient(0, 0, 0, h);
      lg.addColorStop(0, "rgba(255,210,160,0.2)");
      lg.addColorStop(0.5, "rgba(0,0,0,0)");
      lg.addColorStop(1, "rgba(0,0,0,0.3)");
      x.fillStyle = lg;
      x.fillRect(0, 0, w, h);
      const lang = w >= h;
      // Eisenbänder.
      x.fillStyle = "#2f2a28";
      const bands = 3;
      for (let k = 0; k < bands; k += 1) {
        const p = (k + 0.5) / bands;
        if (lang) x.fillRect(p * w - 0.9 * m, 0, 1.8 * m, h);
        else x.fillRect(0, p * h - 0.9 * m, w, 1.8 * m);
      }
      x.fillStyle = "rgba(200,190,170,0.5)";
      for (let k = 0; k < bands; k += 1) {
        const p = (k + 0.5) / bands;
        for (let j = 0; j < 4; j += 1) {
          const q = (j + 0.5) / 4;
          x.beginPath();
          if (lang) x.arc(p * w, q * h, 0.3 * m, 0, TAU); else x.arc(q * w, p * h, 0.3 * m, 0, TAU);
          x.fill();
        }
      }
      // Das Schloss vorne.
      x.fillStyle = "#c79a3a";
      if (lang) x.fillRect(w / 2 - 1.4 * m, h - 2.4 * m, 2.8 * m, 2.4 * m);
      else x.fillRect(w - 2.4 * m, h / 2 - 1.4 * m, 2.4 * m, 2.8 * m);
      kante("rgba(255,220,170,0.3)", "rgba(10,5,2,0.7)");
    } else if (art === "koffer") {
      const farben = ["#6d3a2a", "#3f4d3a", "#7a5a32", "#2f3f55", "#6a2f3a"];
      const f = farben[Math.floor(r() * farben.length)];
      const rr = 1.6 * m;
      x.fillStyle = f;
      x.beginPath();
      x.roundRect ? x.roundRect(0, 0, w, h, rr) : x.rect(0, 0, w, h);
      x.fill();
      const lg = x.createLinearGradient(0, 0, w, h);
      lg.addColorStop(0, "rgba(255,235,200,0.22)");
      lg.addColorStop(1, "rgba(0,0,0,0.3)");
      x.fillStyle = lg;
      x.fill();
      x.strokeStyle = "rgba(0,0,0,0.45)";
      x.lineWidth = 0.4 * m;
      x.beginPath();
      x.roundRect ? x.roundRect(1.2 * m, 1.2 * m, w - 2.4 * m, h - 2.4 * m, rr * 0.6) : x.rect(1.2 * m, 1.2 * m, w - 2.4 * m, h - 2.4 * m);
      x.stroke();
      // Zwei Riemen und Aufkleber von Reisen.
      const lang = w >= h;
      x.fillStyle = "rgba(40,24,14,0.85)";
      [0.28, 0.72].forEach((p) => {
        if (lang) x.fillRect(p * w - 0.9 * m, 0, 1.8 * m, h); else x.fillRect(0, p * h - 0.9 * m, w, 1.8 * m);
      });
      const kleber = ["#e8c25a", "#d8604a", "#5aa0c8", "#e6e0cc"];
      for (let k = 0; k < 2 + Math.floor(r() * 2); k += 1) {
        x.fillStyle = kleber[Math.floor(r() * kleber.length)];
        const kx = (0.15 + r() * 0.7) * w, ky = (0.2 + r() * 0.6) * h, kr = (1.4 + r() * 1.2) * m;
        x.beginPath();
        if (r() < 0.5) x.arc(kx, ky, kr, 0, TAU); else x.rect(kx - kr, ky - kr * 0.7, kr * 2, kr * 1.4);
        x.fill();
        x.fillStyle = "rgba(0,0,0,0.25)";
        x.fillRect(kx - kr * 0.6, ky - 0.15 * m, kr * 1.2, 0.3 * m);
      }
    } else if (art === "buecher") {
      // Ein Stapel: Bücher verschoben übereinander, oben das letzte.
      const farben = ["#7a2a2a", "#2a4a6a", "#3d5a2a", "#6a5a2a", "#4a2a5a", "#2a2a2a"];
      const n = 3 + Math.floor(r() * 2);
      for (let k = 0; k < n; k += 1) {
        const s = 1 - (k / n) * 0.18;
        x.save();
        x.translate(w / 2 + (r() - 0.5) * 1.2 * m, h / 2 + (r() - 0.5) * 1.2 * m);
        x.rotate((r() - 0.5) * 0.18);
        const bw = w * s * 0.92, bh = h * s * 0.92;
        x.fillStyle = "#e9e0c8";
        x.fillRect(-bw / 2, -bh / 2, bw, bh);
        x.fillStyle = farben[Math.floor(r() * farben.length)];
        x.fillRect(-bw / 2, -bh / 2, bw * 0.96, bh);
        x.fillStyle = "rgba(255,220,140,0.45)";
        x.fillRect(-bw / 2 + bw * 0.12, -bh / 2, bw * 0.06, bh);
        x.strokeStyle = "rgba(0,0,0,0.4)";
        x.lineWidth = 0.25 * m;
        x.strokeRect(-bw / 2, -bh / 2, bw, bh);
        x.restore();
      }
    } else if (art === "kommode") {
      x.fillStyle = "#6a4128";
      x.fillRect(0, 0, w, h);
      x.strokeStyle = "#4a2a18";
      x.lineWidth = 1.2 * m;
      x.strokeRect(1.4 * m, 1.4 * m, w - 2.8 * m, h - 2.8 * m);
      // Ein Spitzendeckchen und ein Bilderrahmen.
      x.fillStyle = "rgba(240,232,214,0.85)";
      const dx = w * (0.25 + r() * 0.2), dy = h / 2;
      x.beginPath(); x.ellipse(dx, dy, 5 * m, 4 * m, 0, 0, TAU); x.fill();
      x.strokeStyle = "rgba(200,190,170,0.9)";
      x.lineWidth = 0.2 * m;
      for (let k = 1; k <= 3; k += 1) { x.beginPath(); x.ellipse(dx, dy, k * 1.4 * m, k * 1.1 * m, 0, 0, TAU); x.stroke(); }
      x.save();
      x.translate(w * 0.72, h / 2);
      x.rotate(0.15);
      x.fillStyle = "#c9a55a";
      x.fillRect(-4 * m, -3 * m, 8 * m, 6 * m);
      x.fillStyle = "#3b3326";
      x.fillRect(-3 * m, -2 * m, 6 * m, 4 * m);
      x.restore();
      kante("rgba(255,220,170,0.3)", "rgba(10,5,2,0.7)");
    } else if (art === "fass") {
      const R = o.r * m;
      x.translate(w / 2, h / 2);
      const gr = x.createRadialGradient(-R * 0.3, -R * 0.3, R * 0.1, 0, 0, R);
      gr.addColorStop(0, "#9a6c42");
      gr.addColorStop(1, "#5a3a20");
      x.fillStyle = gr;
      x.beginPath(); x.arc(0, 0, R, 0, TAU); x.fill();
      x.strokeStyle = "rgba(30,15,6,0.5)";
      x.lineWidth = Math.max(1, 0.2 * m);
      for (let k = 0; k < 10; k += 1) {
        const y0 = -R + (k + 0.5) * (2 * R) / 10;
        const hw = Math.sqrt(Math.max(0, R * R - y0 * y0)) * 0.85;
        x.beginPath(); x.moveTo(-hw, y0); x.lineTo(hw, y0); x.stroke();
      }
      x.strokeStyle = "#2e2b2a";
      x.lineWidth = 1.2 * m;
      x.beginPath(); x.arc(0, 0, R - 0.6 * m, 0, TAU); x.stroke();
      x.strokeStyle = "rgba(220,210,200,0.3)";
      x.lineWidth = 0.3 * m;
      x.beginPath(); x.arc(0, 0, R - 0.9 * m, Math.PI * 1.05, Math.PI * 1.6); x.stroke();
      x.fillStyle = "#2a1a10";
      x.beginPath(); x.arc(R * 0.4, -R * 0.1, 0.7 * m, 0, TAU); x.fill();
    } else if (art === "sack") {
      const R = o.r * m;
      x.translate(w / 2, h / 2);
      x.beginPath();
      for (let k = 0; k <= 24; k += 1) {
        const a = (k / 24) * TAU;
        const rr = R * (0.9 + 0.1 * Math.sin(a * 3 + o.x) + 0.04 * Math.sin(a * 7));
        if (k === 0) x.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      const gr = x.createRadialGradient(-R * 0.25, -R * 0.3, R * 0.1, 0, 0, R);
      gr.addColorStop(0, "#c9a878");
      gr.addColorStop(1, "#7a6040");
      x.fillStyle = gr;
      x.fill();
      x.strokeStyle = "rgba(60,40,20,0.45)";
      x.lineWidth = Math.max(1, 0.25 * m);
      for (let k = 0; k < 9; k += 1) {
        const a = (k / 9) * TAU + 0.2;
        x.beginPath(); x.moveTo(Math.cos(a) * R * 0.15, Math.sin(a) * R * 0.15); x.quadraticCurveTo(Math.cos(a + 0.3) * R * 0.5, Math.sin(a + 0.3) * R * 0.5, Math.cos(a) * R * 0.85, Math.sin(a) * R * 0.85); x.stroke();
      }
      x.fillStyle = "#5a4024";
      x.beginPath(); x.arc(0, 0, R * 0.18, 0, TAU); x.fill();
      x.strokeStyle = "#c4b48a";
      x.lineWidth = 0.35 * m;
      x.beginPath(); x.arc(0, 0, R * 0.2, 0, TAU); x.stroke();
    } else if (art === "pfuetze") {
      const R = o.r * m;
      x.translate(w / 2, h / 2);
      x.beginPath();
      for (let k = 0; k <= 30; k += 1) {
        const a = (k / 30) * TAU;
        const rr = R * (0.88 + 0.1 * Math.sin(a * 2 + o.y) + 0.05 * Math.sin(a * 5 + o.x));
        if (k === 0) x.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      x.closePath();
      const gr = x.createRadialGradient(-R * 0.3, -R * 0.35, R * 0.05, 0, 0, R);
      gr.addColorStop(0, "rgba(120,150,185,0.5)");
      gr.addColorStop(0.55, "rgba(48,66,92,0.6)");
      gr.addColorStop(1, "rgba(30,44,64,0.62)");
      x.fillStyle = gr;
      x.fill();
      x.strokeStyle = "rgba(20,30,44,0.55)";
      x.lineWidth = 0.6 * m;
      x.stroke();
      x.strokeStyle = "rgba(170,200,240,0.3)";
      x.lineWidth = 0.25 * m;
      x.stroke();
      // Spiegelungen: ein heller Streifen, zwei Ringe vom letzten Tropfen.
      x.strokeStyle = "rgba(230,240,255,0.42)";
      x.lineWidth = 0.35 * m;
      x.beginPath(); x.ellipse(-R * 0.25, -R * 0.3, R * 0.38, R * 0.1, -0.5, 0, Math.PI); x.stroke();
      x.strokeStyle = "rgba(200,220,250,0.18)";
      x.lineWidth = 0.2 * m;
      [0.22, 0.4].forEach((k) => { x.beginPath(); x.arc(R * 0.2, R * 0.15, R * k, 0, TAU); x.stroke(); });
    } else if (art === "kerze") {
      // Der Leuchter kommt aus B.kerze.
    }
    b = { c, dx: pad, dy: pad };
    gemalt.set(o, b);
    return b;
  }

  // --- Feuerwerk ---
  function feuerBild(f) {
    let b = gemalt.get(f);
    if (b) return b;
    const m = view.m;
    const R = Math.round(6 * m);
    const c = leinwand(2 * R, 2 * R);
    const x = c.getContext("2d");
    x.translate(R, R);
    x.fillStyle = "rgba(0,0,0,0.45)";
    x.beginPath(); x.arc(0.6 * m, 0.8 * m, 4.4 * m, 0, TAU); x.fill();
    if (f.art === "vulkan") {
      // Ein Kegel mit Streifen, die Lunte in der Spitze.
      const farben = ["#c8323c", "#f1c84a", "#2f6fb5", "#f1ebe0"];
      for (let k = 0; k < 8; k += 1) {
        x.fillStyle = farben[k % farben.length];
        x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, 4 * m, (k / 8) * TAU, ((k + 1) / 8) * TAU); x.closePath(); x.fill();
      }
      const gr = x.createRadialGradient(-1.2 * m, -1.2 * m, 0, 0, 0, 4 * m);
      gr.addColorStop(0, "rgba(255,255,255,0.35)");
      gr.addColorStop(1, "rgba(0,0,0,0.35)");
      x.fillStyle = gr;
      x.beginPath(); x.arc(0, 0, 4 * m, 0, TAU); x.fill();
      x.fillStyle = "#2a1a10";
      x.beginPath(); x.arc(0, 0, 0.7 * m, 0, TAU); x.fill();
    } else if (f.art === "rad") {
      // Ein Feuerrad auf einem Brettchen.
      x.fillStyle = "#7a5432";
      x.fillRect(-4.6 * m, -1.4 * m, 9.2 * m, 2.8 * m);
      x.strokeStyle = "#c8323c";
      x.lineWidth = 1.1 * m;
      x.beginPath(); x.arc(0, 0, 3.4 * m, 0, TAU); x.stroke();
      x.strokeStyle = "#f1c84a";
      x.lineWidth = 0.35 * m;
      for (let k = 0; k < 6; k += 1) {
        const a = (k / 6) * TAU;
        x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * 3.4 * m, Math.sin(a) * 3.4 * m); x.stroke();
      }
      x.fillStyle = "#e9e0c8";
      x.beginPath(); x.arc(0, 0, 0.9 * m, 0, TAU); x.fill();
    } else {
      // Eine Rakete in der Flasche: grünes Glas, oben die rote Spitze.
      const gr = x.createRadialGradient(-1 * m, -1 * m, 0.2 * m, 0, 0, 3.6 * m);
      gr.addColorStop(0, "rgba(150,220,150,0.95)");
      gr.addColorStop(1, "rgba(30,90,40,0.95)");
      x.fillStyle = gr;
      x.beginPath(); x.arc(0, 0, 3.6 * m, 0, TAU); x.fill();
      x.fillStyle = "#1a3a20";
      x.beginPath(); x.arc(0, 0, 1.5 * m, 0, TAU); x.fill();
      x.fillStyle = "#c8323c";
      x.beginPath(); x.arc(0, 0, 1.1 * m, 0, TAU); x.fill();
      x.fillStyle = "#f1ebe0";
      x.beginPath(); x.arc(-0.3 * m, -0.3 * m, 0.4 * m, 0, TAU); x.fill();
    }
    b = { c, dx: R, dy: R };
    gemalt.set(f, b);
    return b;
  }

  // --- Zettel ---
  const ZETTEL = {
    feuer: ["Feuerwerk!", "Schnur durch den", "goldenen Ring legen"],
    tropfen: ["Es tropft!", "Erst nach dem Tropfen", "durch den Ring"],
    kerze: ["Die Kerze flackert", "auf: Schnur weg", "vom hellen Ring!"],
  };
  function zettelBild(z) {
    let b = gemalt.get(z);
    if (b) return b;
    const m = view.m;
    const w = 26 * m, h = 13 * m;
    const R = Math.ceil(Math.hypot(w, h) / 2 + 2 * m);
    const c = leinwand(2 * R, 2 * R);
    const x = c.getContext("2d");
    x.translate(R, R);
    x.rotate(-z.dreh);
    x.shadowColor = "rgba(0,0,0,0.5)";
    x.shadowBlur = 1.2 * m;
    x.shadowOffsetY = 0.4 * m;
    x.fillStyle = "#efe6cf";
    x.fillRect(-w / 2, -h / 2, w, h);
    x.shadowColor = "transparent";
    x.fillStyle = "rgba(160,140,100,0.18)";
    x.fillRect(-w / 2, -h / 2, w, 1.6 * m);
    // Eine Reissnadel.
    x.fillStyle = "#c8323c";
    x.beginPath(); x.arc(0, -h / 2 + 1.2 * m, 0.7 * m, 0, TAU); x.fill();
    const zeilen = ZETTEL[z.art] || [""];
    x.fillStyle = "#2a2a3a";
    x.textAlign = "center";
    x.textBaseline = "middle";
    zeilen.forEach((t, i) => {
      x.font = `${i === 0 ? 800 : 600} ${Math.round((i === 0 ? 2.5 : 2.05) * m)}px "Bradley Hand", "Segoe Print", "Comic Sans MS", system-ui, sans-serif`;
      x.fillText(t, 0, -h / 2 + (3.6 + i * 3.1) * m);
    });
    b = { c, dx: R, dy: R };
    gemalt.set(z, b);
    return b;
  }

  // ---------------------------------------------------------------------------
  // Malen
  // ---------------------------------------------------------------------------
  function zeichneBoden(B) {
    const h = B.boden.height;
    // Der Boden wandert mit der Kamera (1:1, in Stücken).
    const off = ((state.cam * view.m) % h + h) % h;
    for (let y = view.ph - h + off; y + h > 0; y -= h) g.drawImage(B.boden, 0, Math.round(y));
  }

  // Asche, der Brandfleck darunter und die heile Schnur.
  function zeichneSchnur() {
    const S = state.S;
    const m = view.m;
    const yLo = state.cam - 20, yHi = state.cam + view.ph / m + 20;
    // Die Asche vom Funken rückwärts, solange sie im Bild ist.
    g.lineJoin = "round";
    g.lineCap = "round";
    g.beginPath();
    g.moveTo(X(S.sx), Y(S.sy));
    let aussen = 0, n = 0;
    for (let i = S.fi; i >= 0; i -= 1) {
      const p = S.pts[i];
      if (p.y < yLo || p.y > yHi) { aussen += 1; if (aussen > 80) break; g.moveTo(X(p.x), Y(p.y)); continue; }
      aussen = 0;
      g.lineTo(X(p.x), Y(p.y));
      n += 1;
    }
    if (n) {
      g.strokeStyle = "rgba(20,10,4,0.28)";
      g.lineWidth = 2.6 * m;
      g.stroke();
      g.strokeStyle = "#3a3633";
      g.lineWidth = 0.85 * m;
      g.stroke();
      g.strokeStyle = "rgba(150,144,136,0.75)";
      g.lineWidth = 0.35 * m;
      g.setLineDash([0.25 * m, 0.8 * m]);
      g.stroke();
      g.setLineDash([]);
    }
    // Die heile Schnur: dunkler Rand, rotbraun, gedreht.
    g.beginPath();
    g.moveTo(X(S.sx), Y(S.sy));
    for (let i = S.fi + 1; i < S.pts.length; i += 1) g.lineTo(X(S.pts[i].x), Y(S.pts[i].y));
    g.lineTo(X(S.hx), Y(S.hy));
    g.strokeStyle = "rgba(0,0,0,0.45)";
    g.lineWidth = 1.5 * m;
    g.stroke();
    g.strokeStyle = "#7c321c";
    g.lineWidth = 1.0 * m;
    g.stroke();
    g.strokeStyle = "#c2683a";
    g.lineWidth = 0.42 * m;
    g.setLineDash([0.5 * m, 0.7 * m]);
    g.lineDashOffset = 0;
    g.stroke();
    g.setLineDash([]);
    // Was nass ist: dunkelblau, mit einem Glanz.
    g.strokeStyle = "#16263c";
    g.lineWidth = 1.1 * m;
    g.beginPath();
    let nass = false;
    for (let i = S.fi + 1; i < S.pts.length; i += 1) {
      const p = S.pts[i];
      if (p.n) {
        const q = S.pts[i - 1];
        g.moveTo(X(q.x), Y(q.y));
        g.lineTo(X(p.x), Y(p.y));
        nass = true;
      }
    }
    if (nass) {
      g.stroke();
      g.strokeStyle = "rgba(140,190,255,0.5)";
      g.lineWidth = 0.3 * m;
      g.stroke();
    }
    // Das Ende: ein ausgefranster Knoten.
    g.fillStyle = "#9a4a2a";
    g.beginPath(); g.arc(X(S.hx), Y(S.hy), 0.75 * m, 0, TAU); g.fill();
  }

  function zeichneTropfstellen(teile, nachher) {
    const S = state.S;
    const m = view.m;
    for (const T of teile) {
      for (const d of T.tropfen) {
        const x = X(d.x), y = Y(d.y), r = d.r * m;
        if (y < -r * 2 || y > view.ph + r * 2) continue;
        const t = S.ms < d.phase ? d.P - (d.phase - S.ms) : (S.ms - d.phase) % d.P;
        const k = clamp(t / d.P, 0, 1);
        if (!nachher) {
          // Der nasse Fleck auf den Dielen.
          const gr = g.createRadialGradient(x, y, r * 0.1, x, y, r);
          gr.addColorStop(0, "rgba(14,22,36,0.72)");
          gr.addColorStop(0.75, "rgba(18,28,44,0.5)");
          gr.addColorStop(1, "rgba(18,28,44,0)");
          g.fillStyle = gr;
          g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
          continue;
        }
        // Der Ring füllt sich bis zum nächsten Tropfen – auch im Dunkeln.
        const bald = 1 - k < 0.16;
        g.lineWidth = Math.max(1.5, 0.45 * m);
        g.strokeStyle = "rgba(150,200,255,0.2)";
        g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
        g.strokeStyle = bald ? `rgba(190,225,255,${0.65 + 0.3 * Math.sin(state.zeit * 30)})` : "rgba(150,200,255,0.62)";
        g.lineWidth = Math.max(2, (bald ? 0.8 : 0.55) * m);
        g.beginPath(); g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + k * TAU); g.stroke();
        // Der Tropfen hängt schon und wird grösser.
        if (k > 0.7) {
          const rr = (0.3 + (k - 0.7) * 2.6) * m;
          g.fillStyle = "rgba(170,210,255,0.75)";
          g.beginPath(); g.arc(x, y, rr, 0, TAU); g.fill();
          g.fillStyle = "rgba(255,255,255,0.8)";
          g.beginPath(); g.arc(x - rr * 0.35, y - rr * 0.35, rr * 0.3, 0, TAU); g.fill();
        }
      }
    }
    if (!nachher) return;
    for (const s of state.splash) {
      const alt = (state.zeit - s.t0) / 0.6;
      const x = X(s.x), y = Y(s.y);
      g.strokeStyle = `rgba(170,210,255,${0.8 * (1 - alt)})`;
      g.lineWidth = Math.max(1, 0.35 * m);
      g.beginPath(); g.arc(x, y, (1 + alt * (s.r * 0.6)) * m, 0, TAU); g.stroke();
      g.fillStyle = `rgba(190,225,255,${0.9 * (1 - alt)})`;
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * TAU + s.t0 * 7;
        const d = (1 + alt * 5) * m;
        g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d - Math.sin(alt * Math.PI) * 2 * m, 0.3 * m, 0, TAU); g.fill();
      }
    }
  }

  function zeichneFeuerwerk(teile, nachher) {
    const S = state.S;
    const m = view.m;
    for (const T of teile) {
      for (const f of T.feuer) {
        const x = X(f.x), y = Y(f.y);
        if (y < -12 * m || y > view.ph + 12 * m) continue;
        const an = S.an.has(f.id);
        if (!nachher) {
          if (an) {
            g.fillStyle = "rgba(10,6,4,0.55)";
            g.beginPath(); g.arc(x, y, 5 * m, 0, TAU); g.fill();
          }
          const b = feuerBild(f);
          g.globalAlpha = an ? 0.45 : 1;
          g.drawImage(b.c, Math.round(x - b.dx), Math.round(y - b.dy));
          g.globalAlpha = 1;
          continue;
        }
        if (an) continue;
        // Der goldene Ring: Wer die Schnur hindurchlegt, zündet es.
        const puls = 0.5 + 0.5 * Math.sin(state.zeit * 4 + f.id);
        g.strokeStyle = `rgba(255,205,90,${0.45 + 0.3 * puls})`;
        g.lineWidth = Math.max(1.5, 0.4 * m);
        g.setLineDash([1.4 * m, 1.1 * m]);
        g.lineDashOffset = -state.zeit * 3 * m;
        g.beginPath(); g.arc(x, y, K.ZUEND_R * m, 0, TAU); g.stroke();
        g.setLineDash([]);
      }
    }
  }

  function zeichneKerzen(teile, nachher) {
    const S = state.S;
    const B = bilder;
    const m = view.m;
    for (const T of teile) {
      for (const k of T.kerzen) {
        const x = X(k.x), y = Y(k.y);
        if (y < -k.r1 * 2 * m || y > view.ph + k.r1 * 2 * m) continue;
        const lage = kern.kerzeLage(k, S.ms);
        if (!nachher) {
          g.drawImage(B.kerze, Math.round(x - B.kerze.width / 2), Math.round(y - B.kerze.height / 2));
          continue;
        }
        // Der helle Ring: Er glimmt auf, bevor die Flamme hochschiesst.
        const w = lage.spitze ? 1 : lage.wachs;
        g.save();
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = 0.5 + 0.5 * w;
        g.drawImage(B.kerzeLicht, Math.round(x - B.kerzeLicht.width / 2), Math.round(y - B.kerzeLicht.height / 2));
        if (lage.spitze) {
          g.fillStyle = `rgba(255,170,70,${0.16 + 0.1 * Math.sin(state.zeit * 40)})`;
          g.beginPath(); g.arc(x, y, k.r1 * m, 0, TAU); g.fill();
        }
        const s = 1 + 1.4 * w + 0.08 * Math.sin(state.zeit * 23 + k.x);
        g.globalAlpha = 1;
        g.drawImage(B.flamme, x - B.flamme.width * s / 2, y - B.flamme.height * s * 0.85, B.flamme.width * s, B.flamme.height * s);
        g.restore();
        g.strokeStyle = lage.spitze ? "rgba(255,190,90,0.95)" : `rgba(255,170,80,${0.2 + 0.6 * w})`;
        g.lineWidth = Math.max(1.5, (lage.spitze ? 0.8 : 0.35 + 0.4 * w) * m);
        g.setLineDash(lage.spitze ? [] : [0.9 * m, 0.9 * m]);
        g.beginPath(); g.arc(x, y, k.r1 * m, 0, TAU); g.stroke();
        g.setLineDash([]);
      }
    }
    for (const b of state.blitze) {
      const alt = (state.zeit - b.t0) / 0.5;
      g.strokeStyle = `rgba(255,220,140,${0.9 * (1 - alt)})`;
      g.lineWidth = Math.max(2, 1.2 * m * (1 - alt));
      g.beginPath(); g.arc(X(b.x), Y(b.y), (b.r + alt * 6) * m, 0, TAU); g.stroke();
    }
  }

  // Schatten: Was hinter einer Kiste liegt, sieht der Funke nicht.
  function schattenVieleck(o, lx, ly) {
    const m = view.m;
    const far = LICHT_R * m * 1.6;
    const aus = (px, py) => {
      const dx = px - lx, dy = py - ly, d = Math.hypot(dx, dy) || 1;
      return [px + (dx / d) * far, py + (dy / d) * far];
    };
    if (o.f === "k") {
      const cx = X(o.x), cy = Y(o.y), r = o.r * m;
      const d = Math.hypot(cx - lx, cy - ly);
      if (d <= r + 1) return null;
      const a0 = Math.atan2(cy - ly, cx - lx);
      const b = Math.acos(r / d);
      // Die Tangentenpunkte und der Bogen auf der abgewandten Seite.
      const pts = [];
      const n = 8;
      // Die Rückseite liegt um a0 herum (a0 zeigt vom Licht weg), zwischen
      // den beiden Tangentenpunkten.
      for (let i = 0; i <= n; i += 1) {
        const a = a0 - (Math.PI - b) + (i / n) * 2 * (Math.PI - b);
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
      const t1p = pts[0], t2p = pts[pts.length - 1];
      return [...pts, aus(t2p[0], t2p[1]), aus(t1p[0], t1p[1])];
    }
    const ecken = [[X(o.x0), Y(o.y0)], [X(o.x1), Y(o.y0)], [X(o.x1), Y(o.y1)], [X(o.x0), Y(o.y1)]];
    if (lx > ecken[0][0] && lx < ecken[1][0] && ly < ecken[0][1] && ly > ecken[2][1]) return null;
    const mx = X(o.x), my = Y(o.y);
    const basis = Math.atan2(my - ly, mx - lx);
    const winkel = ecken.map(([px, py]) => {
      let a = Math.atan2(py - ly, px - lx) - basis;
      while (a > Math.PI) a -= TAU;
      while (a < -Math.PI) a += TAU;
      return a;
    });
    let i1 = 0, i2 = 0;
    winkel.forEach((a, i) => { if (a < winkel[i1]) i1 = i; if (a > winkel[i2]) i2 = i; });
    // Von i1 nach i2 auf dem Weg, der hinten herum führt (weiter vom Licht).
    const weg = (dir) => {
      const liste = [i1];
      for (let i = i1; i !== i2;) { i = (i + dir + 4) % 4; liste.push(i); }
      return liste;
    };
    const a = weg(1), b = weg(-1);
    const fern = (liste) => liste.slice(1, -1).reduce((s, i) => s + Math.hypot(ecken[i][0] - lx, ecken[i][1] - ly), 0) / Math.max(1, liste.length - 2);
    const kette = (a.length === 2 ? -1 : fern(a)) >= (b.length === 2 ? -1 : fern(b)) ? a : b;
    const pts = kette.map((i) => ecken[i]);
    const t1 = ecken[i1], t2 = ecken[i2];
    return [...pts, aus(t2[0], t2[1]), aus(t1[0], t1[1])];
  }

  // Die Nacht: überall dunkel, nur um den Funken offen, mit Schatten.
  function zeichneNacht(B, teile) {
    const S = state.S;
    const m = view.m;
    const L = B.L;
    const flacker = 0.9 + 0.06 * Math.sin(state.zeit * 31) + 0.04 * Math.sin(state.zeit * 13.7 + 1.3);
    const lx = X(S.sx) + Math.sin(state.zeit * 17) * 0.3 * m;
    const ly = Y(S.sy) + Math.cos(state.zeit * 21) * 0.3 * m;
    const sx0 = Math.round(lx - L / 2), sy0 = Math.round(ly - L / 2);
    const lk = B.lk;
    lk.globalCompositeOperation = "copy";
    lk.fillStyle = NACHT_FARBE;
    lk.fillRect(0, 0, L, L);
    lk.globalCompositeOperation = "destination-out";
    lk.globalAlpha = clamp(state.licht * flacker, 0, 1);
    lk.drawImage(B.loch, 0, 0);
    lk.globalAlpha = 1;
    if (state.licht > 0.02) {
      const r2 = (LICHT_R * m) ** 2;
      for (const T of teile) {
        for (const o of T.hind) {
          if (o.art === "pfuetze" || o.art === "kerze") continue;
          const nx = clamp(lx, X(o.x0), X(o.x1)), ny = clamp(ly, Y(o.y1), Y(o.y0));
          if ((nx - lx) ** 2 + (ny - ly) ** 2 > r2) continue;
          const pts = schattenVieleck(o, lx, ly);
          if (!pts) continue;
          lk.beginPath();
          pts.forEach(([px, py], i) => (i ? lk.lineTo(px - sx0, py - sy0) : lk.moveTo(px - sx0, py - sy0)));
          lk.closePath();
          lk.globalCompositeOperation = "destination-out";
          lk.fillStyle = "#000";
          lk.fill();
          lk.globalCompositeOperation = "source-over";
          lk.fillStyle = NACHT_FARBE;
          lk.fill();
        }
      }
    }
    lk.globalCompositeOperation = "source-over";
    // Rund um das Quadrat: nur Nacht.
    g.fillStyle = NACHT_FARBE;
    g.beginPath();
    g.rect(0, 0, view.pw, view.ph);
    g.rect(sx0, sy0, L, L);
    g.fill("evenodd");
    g.drawImage(B.lichtKarte, sx0, sy0);
  }

  function zeichneLichter(B, teile) {
    const S = state.S;
    const m = view.m;
    g.save();
    g.globalCompositeOperation = "lighter";
    // Mondlicht aus den Dachluken.
    for (const T of teile) {
      for (const l of T.luken) {
        const x = X(l.x), y = Y(l.y);
        if (y < -B.mond.height || y > view.ph + B.mond.height) continue;
        g.globalAlpha = 0.24;
        g.drawImage(B.mond, Math.round(x - B.mond.width / 2), Math.round(y - B.mond.height / 2));
      }
    }
    // Feuerwerk, das eben brennt.
    for (const [id, t0] of state.feuerZeit) {
      const f = feuerNach(id);
      if (!f) continue;
      const alt = state.zeit - t0;
      const k = f.art === "rakete" ? (alt < 0.9 ? 0.25 : Math.max(0, 1 - (alt - 0.9) / 1.2)) : Math.max(0, 1 - alt / 2.8);
      if (k <= 0) continue;
      const fy = f.art === "rakete" && alt >= 0.9 ? f.y + 26 : f.y;
      g.globalAlpha = k * (0.85 + 0.15 * Math.sin(state.zeit * 37));
      g.drawImage(B.feuerLicht, Math.round(X(f.x) - B.feuerLicht.width / 2), Math.round(Y(fy) - B.feuerLicht.height / 2));
    }
    // Der Funke selbst: warm um ihn herum.
    if (state.licht > 0.02) {
      const fl = 0.8 + 0.2 * Math.sin(state.zeit * 29);
      g.globalAlpha = state.licht * fl;
      g.drawImage(B.warm, Math.round(X(S.sx) - B.warm.width / 2), Math.round(Y(S.sy) - B.warm.height / 2));
    }
    g.restore();
  }

  function zeichneFunke(B) {
    const S = state.S;
    const m = view.m;
    const x = X(S.sx), y = Y(S.sy);
    g.save();
    g.globalCompositeOperation = "lighter";
    // Die Glut an der Asche gleich hinter dem Funken.
    if (state.licht > 0.02) {
      g.lineCap = "round";
      let s = S.fs;
      let i = S.fi;
      let px = S.sx, py = S.sy;
      for (let k = 1; k <= 6 && i >= 0; k += 1) {
        const ziel = s - 1.2;
        while (i > 0 && S.pts[i].s > ziel) i -= 1;
        const p = S.pts[i];
        g.strokeStyle = `rgba(255,${120 - k * 12},40,${(0.75 - k * 0.11) * state.licht})`;
        g.lineWidth = 0.9 * m;
        g.beginPath(); g.moveTo(X(px), Y(py)); g.lineTo(X(p.x), Y(p.y)); g.stroke();
        px = p.x; py = p.y; s = ziel;
      }
    }
    // Funken und Feuerwerk.
    for (const f of state.funken) {
      const k = 1 - f.alt / f.leben;
      g.strokeStyle = f.farbe === "gold" ? `rgba(255,210,110,${k})` : `rgba(255,${180 + Math.round(70 * k)},${Math.round(90 * k)},${k})`;
      g.lineWidth = Math.max(1, 0.22 * m);
      g.beginPath();
      g.moveTo(X(f.x), Y(f.y));
      g.lineTo(X(f.x - f.vx * 0.025), Y(f.y - f.vy * 0.025));
      g.stroke();
    }
    for (const f of state.spruehen) {
      const k = 1 - f.alt / f.leben;
      g.globalAlpha = k;
      g.strokeStyle = f.farbe;
      g.lineWidth = Math.max(1.5, 0.5 * m);
      g.beginPath();
      g.moveTo(X(f.x), Y(f.y));
      g.lineTo(X(f.x - f.vx * 0.04), Y(f.y - f.vy * 0.04));
      g.stroke();
    }
    g.globalAlpha = 1;
    if (state.licht > 0.02) {
      const fl = 0.85 + 0.15 * Math.sin(state.zeit * 41);
      g.globalAlpha = state.licht * fl;
      g.drawImage(B.glut, Math.round(x - B.glut.width / 2), Math.round(y - B.glut.height / 2));
      g.globalAlpha = state.licht;
      g.fillStyle = "#fffbe8";
      g.beginPath(); g.arc(x, y, 0.55 * m * fl, 0, TAU); g.fill();
    }
    g.restore();
    // Rauch, vom Funken beschienen.
    for (const r of state.rauch) {
      const k = 1 - r.alt / r.leben;
      const nah = clamp(1 - Math.hypot(r.x - S.sx, r.y - S.sy) / LICHT_R, 0.15, 1) * Math.max(0.2, state.licht);
      g.fillStyle = `rgba(${Math.round(90 + 90 * nah)},${Math.round(84 + 76 * nah)},${Math.round(80 + 60 * nah)},${0.16 * k})`;
      g.beginPath(); g.arc(X(r.x), Y(r.y), r.r * m, 0, TAU); g.fill();
    }
  }

  // Das Ende der Schnur: der Vorrat als Ring, und wohin der Finger zieht.
  function zeichneEnde() {
    const S = state.S;
    if (state.endet) return;
    const m = view.m;
    const x = X(S.hx), y = Y(S.hy);
    const v = kern.tempoBei(S.maxY);
    const L = kern.vorsprung(S);
    const Lmax = kern.vorratBei(S.maxY);
    const sek = L / v;
    const k = clamp(L / Lmax, 0, 1);
    const knapp = sek < 0.9;
    const puls = 0.5 + 0.5 * Math.sin(state.zeit * 18);
    g.lineWidth = Math.max(2, 0.45 * m);
    g.strokeStyle = "rgba(255,255,255,0.14)";
    g.beginPath(); g.arc(x, y, 2.8 * m, 0, TAU); g.stroke();
    g.strokeStyle = knapp ? `rgba(255,${80 + Math.round(60 * puls)},60,0.95)` : k > 0.97 ? "rgba(255,230,160,0.9)" : "rgba(255,200,110,0.85)";
    g.beginPath(); g.arc(x, y, 2.8 * m, -Math.PI / 2, -Math.PI / 2 + k * TAU); g.stroke();
    // Das Ziel des Fingers, wenn es dem Ende vorausläuft.
    const dz = Math.hypot(S.zx - S.hx, S.zy - S.hy);
    if (state.phase === "spiel" && dz > 1.2) {
      g.fillStyle = "rgba(255,240,210,0.35)";
      g.beginPath(); g.arc(X(S.zx), Y(S.zy), 0.7 * m, 0, TAU); g.fill();
    }
  }

  function zeichneSchrift() {
    const m = view.m;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `800 ${Math.round(4 * m)}px system-ui, sans-serif`;
    for (const s of state.schrift) {
      const alt = (state.zeit - s.t0) / 1.3;
      g.fillStyle = `rgba(255,220,120,${1 - alt})`;
      g.fillText(s.text, X(s.x), Y(s.y + alt * 8));
    }
  }

  function zeichneGeister() {
    if (!gegner || state.phase === "bereit") return;
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    if (!orte.length) return;
    const m = view.m;
    const zeigen = [];
    orte.forEach((o) => {
      if (o.ziel) return;
      if (!Number.isFinite(o.a) || !Number.isFinite(o.b)) return;
      if (!Number.isInteger(o.lauf?.saat) || o.lauf.saat !== zufall.saat?.()) return;
      const x = X(o.a / 10), y = Y(o.b / 10);
      if (y < -20 || y > view.ph + 20) return;
      g.globalAlpha = 0.85 * o.blass;
      g.fillStyle = o.farbe;
      g.beginPath(); g.arc(x, y, Math.max(3 * view.dpr, 1.1 * m), 0, TAU); g.fill();
      g.globalAlpha = 1;
      zeigen.push({ ...o, sx: x / view.dpr, sy: (y - 2.4 * m) / view.dpr });
    });
    if (!zeigen.length) return;
    g.save();
    g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    window.LernappGeist.namen(g, zeigen, { breit: view.cssW, hoch: view.cssH });
    g.restore();
  }

  function zeichnen() {
    if (!g || !state.S || !view.pw) return;
    const B = alleBilder();
    const teile = sichtbareTeile();
    altesWeg();
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    zeichneBoden(B);
    zeichneTropfstellen(teile, false);
    zeichneSchnur();
    zeichneFeuerwerk(teile, false);
    zeichneKerzen(teile, false);
    for (const T of teile) {
      for (const o of T.hind) {
        if (o.art === "kerze") continue;
        const y = Y(o.y1);
        if (y > view.ph + 4 || Y(o.y0) < -4) continue;
        const b = gerümpelBild(o);
        g.drawImage(b.c, Math.round(X(o.x0) - b.dx), Math.round(y - b.dy));
      }
    }
    zeichneNacht(B, teile);
    zeichneLichter(B, teile);
    // Was man auch im Dunkeln lesen muss.
    for (const T of teile) {
      for (const z of T.zettel) {
        const b = zettelBild(z);
        g.globalAlpha = 0.92;
        g.drawImage(b.c, Math.round(X(z.x) - b.dx), Math.round(Y(z.y) - b.dy));
        g.globalAlpha = 1;
      }
    }
    zeichneTropfstellen(teile, true);
    zeichneFeuerwerk(teile, true);
    zeichneKerzen(teile, true);
    zeichneEnde();
    zeichneFunke(B);
    zeichneGeister();
    zeichneSchrift();
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf: Dieselbe Hand legt dieselbe Schnur Schritt für
  // Schritt neu – alle drei Schritte, wohin der Finger damals zog.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    kulisseAn();
    zischAn();
  }

  function nachspielen(S, lauf, bis, jeSchritt, max = 2000) {
    let n = 0;
    while (!S.aus && S.ms + K.TAKT_MS <= bis + 1e-6 && n < max) {
      if (S.tick > 0 && S.tick % K.EIN === 0) {
        const c = Math.round(lauf.ort(S.ms)?.c) || 0;
        // Damals war hier Schluss.
        if (c && kern.GRUND[c]) { kern.ende(S, kern.GRUND[c]); jeSchritt(S); break; }
      }
      kern.schritt(S);
      jeSchritt(S);
      n += 1;
      if (!S.aus && S.tick % K.EIN === 0) {
        const o = lauf.ort(S.ms);
        if (o && Number.isFinite(o.a) && Number.isFinite(o.b)) kern.setzeZiel(S, Math.round(o.a), Math.round(o.b));
      }
    }
  }

  function zuschauenTakt() {
    const lauf = zuschauer?.lauf;
    const S = state.S;
    if (!lauf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), lauf.dauer);
    if (!state.endet) nachspielen(S, lauf, t, nachSchritt);
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulisseAus();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  // Die Runde beginnt mit der ersten Berührung (oder Taste) – im Live-Modus
  // zum gemeinsamen Start.
  function losGehts() {
    if (state.phase !== "bereit") return;
    const S = state.S;
    state.phase = "spiel";
    state.rest = 0;
    state.hand = { x: S.hx, y: S.hy };
    shell.setPhase("play");
    state.ziel = { a: Math.round(S.zx * 10), b: Math.round(S.zy * 10), c: 0 };
    gegner?.los();
    gegner?.takt(0, state.ziel);
    kulisseAn();
    zischAn();
    ton("zuendschnur.los", { laut: 0.7 }, 0);
    kids()?.vibrate?.(8);
  }

  function startRun() {
    clearStep();
    stopLoop();
    kulisseAus();
    freigeben();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(Math.floor(zufall.zahl() * 4294967296));
    state.phase = "bereit";
    state.punkte = 0;
    state.grund = "";
    state.endet = 0;
    state.dauer = 0;
    state.zeit = 0;
    state.rest = 0;
    state.licht = 1;
    state.cam = 0;
    state.ziel = { a: 0, b: 0, c: 0 };
    state.hand = { x: state.S.hx, y: state.S.hy };
    state.funken = [];
    state.rauch = [];
    state.splash = [];
    state.spruehen = [];
    state.schrift = [];
    state.blitze = [];
    state.feuerZeit = new Map();
    state.kerzeZeit = [];
    tropfenZuletzt.clear();
    state.neuling = !(Number(store.read()?.runs) >= 3);
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    const prompt = shell.el("p", "cm-prompt zds-prompt", "Zieh irgendwo auf der Bühne: Das Ende der Zündschnur folgt deiner Bewegung, und der Funke frisst sich hinterher – immer schneller. Holt er das Ende ein oder läuft er ins Nasse, ist es aus.");
    shell.play.append(prompt, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    messen();
    state.cam = Math.max(0, state.S.sy - sichtUnten());

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 4);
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

  const GRUND_TEXT = {
    eingeholt: "Der Funke hat das Ende eingeholt",
    nass: "Der Funke ist im Nassen erloschen",
    zeit: "",
  };
  const meter = (cm) => (cm / 100).toFixed(1).replace(".", ",");
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    freigeben();
    if (state.phase === "ende") return;
    // Im Live-Modus endet die Runde auch, wenn die Zeit des Abends um ist.
    if (!state.grund) state.grund = "zeit";
    state.phase = "ende";
    const S = state.S;
    const punkte = S.punkte;
    state.punkte = punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    // Unter der Zahl, wie sie zustande kam: die Weite und das Feuerwerk.
    const weit = Math.max(0, S.maxY - K.START_Y);
    shell.showResult({
      label: "Deine Punkte",
      points: punkte,
      rechnung: [
        { was: `${meter(weit)} m weit gebrannt`, punkte: Math.floor(weit / K.JE_PUNKT) },
        { was: `${S.feuer} ${S.feuer === 1 ? "Feuerwerk" : "Feuerwerke"} gezündet`, mal: `× ${K.BONUS}`, punkte: S.feuer * K.BONUS },
      ],
      detail: [GRUND_TEXT[state.grund] || "", `${Math.round(state.dauer || S.ms / 1000)} Sekunden`].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Zündschnur",
    area: "geschwindigkeit",
    accent: "#E8813A",
    accentDark: "#9a4a1c",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); } },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "fuseSpark", fassung: "z1", zufall, einheit: "Punkte", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "fuseSpark", host, art: "tempo", fassung: "z1", zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // ---------------------------------------------------------------------------
  // Die Hand: Finger, Maus (eingefangen) und Tasten
  // ---------------------------------------------------------------------------
  // Der Finger kann irgendwo liegen: Es zählt nur, wie er sich bewegt.
  const finger = { id: null, x: 0, y: 0 };
  const fang = { an: false, seit: 0 };
  const maus = { x: null, y: null };
  function fangen() {
    if (fang.an || typeof host.requestPointerLock !== "function") return;
    try { host.requestPointerLock()?.catch?.(() => {}); } catch {}
  }
  function freigeben() {
    if (document.pointerLockElement === host) {
      try { document.exitPointerLock?.(); } catch {}
    }
  }
  document.addEventListener("pointerlockchange", () => {
    fang.an = document.pointerLockElement === host;
    fang.seit = performance.now();
    maus.x = null;
  });

  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input, select, textarea, .cm-overlay")) return;
    if (event.button !== undefined && event.button > 0) return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    finger.id = event.pointerId;
    finger.x = event.clientX;
    finger.y = event.clientY;
    maus.x = event.clientX;
    maus.y = event.clientY;
    if (state.phase === "bereit" && !shell.live) losGehts();
    if (event.pointerType === "mouse" && state.phase === "spiel") fangen();
    if (event.pointerType !== "mouse") event.preventDefault?.();
  });
  host.addEventListener("pointermove", (event) => {
    if (state.phase !== "spiel") return;
    if (event.pointerType === "mouse") {
      if (fang.an) {
        const dx = Number(event.movementX) || 0, dy = Number(event.movementY) || 0;
        // Gleich nach dem Einfangen und als grosser Satz ist es keine Hand,
        // sondern ein Aussetzer des Browsers.
        if (performance.now() - fang.seit < 100 || Math.hypot(dx, dy) > Math.max(160, view.cssH * 0.45)) return;
        schieben(dx, dy);
        return;
      }
      // Noch nicht eingefangen: die Maus über der Bühne schiebt auch.
      if (maus.x !== null) schieben(event.clientX - maus.x, event.clientY - maus.y);
      maus.x = event.clientX;
      maus.y = event.clientY;
      return;
    }
    if (event.pointerId !== finger.id) return;
    schieben(event.clientX - finger.x, event.clientY - finger.y);
    finger.x = event.clientX;
    finger.y = event.clientY;
  });
  const fingerWeg = (event) => { if (event.pointerId === finger.id) finger.id = null; };
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  host.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse" && !fang.an) maus.x = null; });

  // Die Pfeiltasten (oder WASD) schieben das Ziel – etwas schneller als der Funke.
  const tasten = { l: false, r: false, h: false, u: false };
  const TASTE = {
    ArrowLeft: "l", a: "l", A: "l", ArrowRight: "r", d: "r", D: "r",
    ArrowUp: "h", w: "h", W: "h", ArrowDown: "u", s: "u", S: "u",
  };
  function tastenSchieben() {
    const dx = (tasten.r ? 1 : 0) - (tasten.l ? 1 : 0);
    const dy = (tasten.h ? 1 : 0) - (tasten.u ? 1 : 0);
    if (!dx && !dy) return;
    const S = state.S;
    const v = Math.max(36, kern.tempoBei(S.maxY) * 1.7) * K.TAKT_MS * K.EIN / 1000;
    const d = Math.hypot(dx, dy);
    // Von dort, wo das Ende liegt: Die Tasten ziehen, sie schieben nichts auf.
    const bx = Math.hypot(state.hand.x - S.hx, state.hand.y - S.hy) > 3 ? S.hx : state.hand.x;
    const by = Math.hypot(state.hand.x - S.hx, state.hand.y - S.hy) > 3 ? S.hy : state.hand.y;
    state.hand.x = bx + (dx / d) * v * 1.6;
    state.hand.y = by + (dy / d) * v * 1.6;
  }
  document.addEventListener("keydown", (event) => {
    const k = TASTE[event.key];
    const start = event.key === " " || event.key === "Enter";
    if (!k && !start) return;
    if (document.activeElement?.tagName === "BUTTON" || document.activeElement?.tagName === "INPUT") return;
    if (state.phase === "zuschauen" || state.phase === "ende") return;
    event.preventDefault();
    if (k) tasten[k] = true;
    if (state.phase === "bereit" && !shell.live && !event.repeat) losGehts();
  });
  document.addEventListener("keyup", (event) => {
    const k = TASTE[event.key];
    if (k) tasten[k] = false;
  });
  window.addEventListener("blur", () => { finger.id = null; tasten.l = tasten.r = tasten.h = tasten.u = false; });

  window.addEventListener("resize", () => messen());
  window.addEventListener("orientationchange", () => messen());
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); freigeben(); });

  // Der Estrich als Text: die ersten n Abschnitte – für die Prüfung «dieselbe Welt».
  function kursText(n = 20) {
    const Wt = kern.neueWelt(state.S.saat);
    kern.weltBis(Wt, n * K.ABSCHNITT);
    const z = (v) => Math.round(v * 10) / 10;
    return Wt.teile.slice(0, n).map((T) => [
      T.n,
      T.hind.map((o) => `${o.art}@${z(o.x)},${z(o.y)}`).join(","),
      T.tropfen.map((d) => `T${z(d.x)},${z(d.y)}/${d.P}`).join(","),
      T.feuer.map((f) => `F${f.art}@${z(f.x)},${z(f.y)}`).join(","),
      T.kerzen.map((k) => `K${z(k.x)},${z(k.y)}/${k.P}`).join(","),
    ].filter((t) => t !== "").join(" ")).join("\n");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappZuendschnur = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, schieben,
    // Wo ein Punkt des Estrichs gerade im Bild steht (CSS-Pixel der Leinwand).
    bildVon: (x, y) => ({ x: X(x) / view.dpr, y: Y(y) / view.dpr }),
    // Der eingebaute Pilot legt die Schnur (true) oder die Hand (false).
    autopilot(an) {
      state.autopilot = an ? (typeof an === "object" ? an : {}) : null;
      if (state.S) state.S.pilot.marge = an?.marge || 60;
    },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
