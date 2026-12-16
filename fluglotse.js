/*
 * fluglotse.js – Fluglotse.
 * ---------------------------------------------------------------------------
 * Ein kleiner Flugplatz in einem Alpental in der Dämmerung, von oben: die
 * Piste mit ihren Lichtern, ein Bergsee, ein Dorf mit Helikopterplatz, ein
 * Fluss, ringsum Wald, Fels und die verschneiten Gipfel.
 *
 * Von den Rändern kommen Flugzeuge, in festem, angekündigtem Takt (ein Pfeil
 * am Rand, K.ANSAGE_MS vorher), und fliegen geradeaus. Der Finger (oder die
 * Maus) zieht von einem Flugzeug aus eine Linie – das Flugzeug fliegt sie ab.
 * Die Farbe sagt, wohin es gehört: Orange auf die Piste, nur von Süden her
 * (K.TOR: durch die Schwelle nach Norden), Grün aufs H (K.HELI), Blau auf den
 * See (K.SEE). Wer seinen Platz richtig erreicht, landet: ein Punkt. Am Rand
 * kehrt ein Flugzeug um, es verschwindet nie. Kommen sich zwei zu nahe
 * (K.ARTEN, r), ist die Runde vorbei – davor leuchten beide rot (K.WARN).
 *
 * Der Takt: zuerst ein Flugzeug, nach fünfeinhalb und zehneinhalb Sekunden
 * das zweite und dritte (immer gleich, K.EINFLUG); dann nach sechseinhalb Sekunden
 * eins und immer rascher (K.TAKT0, K.TAKT_AB, K.TAKT_MIN, K.TAKT_SPAET), dazu fliegen
 * die Neuen immer schneller (K.TEMPO_AB, K.TEMPO_JE_S). Erst Flugzeuge, dann Helikopter und Wasserflugzeuge
 * (K.FEST), ab dem dreizehnten jedes vierte ein Jet (K.JET_AB, K.JET_ALLE).
 *
 * Gerechnet wird in festen Schritten (TAKT_MS) in einer Welt von 100 × 140
 * Einheiten, nur mit Grundrechenarten und Wurzeln: dieselbe Saat (zufall.js
 * – im Turnier für alle derselbe Himmel) und derselbe Finger geben auf jedem
 * Gerät denselben Lauf. Im Querformat liegt die Welt gedreht im Bild, sie
 * bleibt dieselbe. Der Finger zählt jeden Schritt (33 ms) in halben
 * Einheiten; genau das hält die Aufzeichnung (geist.js) fest (a, b: wo der
 * Finger ist, (x + 10) · 2 und (y + 10) · 2; c: 1 solange er drückt, 2 nach
 * dem Ende), und wer einen Lauf anschaut, sieht ihn Schritt für Schritt neu
 * entstehen.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "fluglotse") return;

  const host = document.querySelector("#flg-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall baut nur den Plan: wann was von wo kommt. Wald, Dorf und
  // Lichter im Bild nehmen eigene Saaten.
  const zufall = window.LernappZufall?.fuer?.("airTraffic") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  function kernBauen(Z = {}) {
    const K = {
      TAKT_MS: 33,          // ein Schritt – und eine Probe des Fingers
      W: 100,               // die Welt: so breit …
      H: 140,               // … und so hoch (Norden oben)
      RAND: 4,              // so nah am Rand kehrt ein Flugzeug um
      GRIFF: 9,             // so weit vom Finger fasst er ein Flugzeug
      PUNKT: 1.5,           // alle so viele Einheiten ein Punkt der Linie
      PFAD_MAX: 360,
      QU: 2,                // der Finger zählt in halben Einheiten
      ANSAGE_MS: 2600,      // so lange vorher steht der Pfeil am Rand
      WARN: 7,              // so viel weiter als der Zusammenstoss leuchten beide rot
      ARTEN: {
        P: { v: 5.2, r: 2.3 },   // Flugzeug: auf die Piste
        H: { v: 4.3, r: 2.1 },   // Helikopter: aufs H
        S: { v: 4.8, r: 2.3 },   // Wasserflugzeug: auf den See
        J: { v: 7.4, r: 2.9 },   // Jet: auf die Piste
      },
      FEST: "PPPHPHSPSHPP", // die ersten zwölf
      JET_AB: 13,           // ab dem dreizehnten …
      JET_ALLE: 4,          // … jedes vierte ein Jet
      ERSTE: [1000, 6500, 11500],
      TAKT0: 6500,          // dann so lange bis zum nächsten …
      TAKT_AB: 330,         // … je Flugzeug so viel weniger …
      TAKT_MIN: 1600,       // … bis hinunter auf so lange, …
      TAKT_SPAET: 0.985,    // … und danach je Flugzeug noch so viel kürzer
      TEMPO_AB: 25000,      // ab hier werden die Neuen schneller …
      TEMPO_JE_S: 0.0094,   // … je Sekunde um so viel (ohne Ende)
      PISTE: { x: 62, y0: 50, y1: 102, b: 7 },
      TOR: { x0: 56.5, x1: 67.5, y0: 95, y1: 109, cos: 0.55 },
      HELI: { x: 25, y: 104, r: 6 },
      SEE: { x: 30, y: 34, r: 6.5 },
      LANDE_MS: { P: 2600, J: 2600, H: 1500, S: 2200 },
      END: 2,
      ...Z,
    };
    const DT = K.TAKT_MS / 1000;
    const wurzel = Math.sqrt;
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    // Umkehren am Rand: je Schritt um 0.12 (Bogenmass) – als feste Zahlen,
    // damit jedes Gerät gleich dreht.
    const DC = 0.9928086358538663;
    const DS = 0.11971220728891936;
    const EINFLUG = [
      { x: -5, y: 118, zx: 100, zy: 118 },
      { x: 34, y: -5, zx: 52, zy: 60 },
      { x: 105, y: 36, zx: 40, zy: 62 },
    ];
    const piste = (typ) => typ === "P" || typ === "J";

    function ereignis(S, e) { S.ereignis.push(e); }

    function richtung(x, y, zx, zy) {
      const dx = zx - x, dy = zy - y, d = wurzel(dx * dx + dy * dy) || 1;
      return { x, y, hx: dx / d, hy: dy / d };
    }
    function einflug(rnd) {
      const seite = Math.floor(rnd() * 4) % 4;
      const s = 0.12 + 0.76 * rnd();
      const zx = 25 + 50 * rnd(), zy = 35 + 70 * rnd();
      if (seite === 0) return richtung(s * K.W, -5, zx, zy);
      if (seite === 1) return richtung(K.W + 5, s * K.H, zx, zy);
      if (seite === 2) return richtung(s * K.W, K.H + 5, zx, zy);
      return richtung(-5, s * K.H, zx, zy);
    }
    const tempo = (ms) => 1 + (K.TEMPO_JE_S * Math.max(0, ms - K.TEMPO_AB)) / 1000;

    // Der Plan: wann (t, in ms) was (typ) von wo (drei Möglichkeiten) kommt.
    function neuerPlan(rnd) {
      const L = [];
      let t = 0, spaet = 1;
      for (let k = 1; k <= 400; k += 1) {
        if (k <= K.ERSTE.length) t = K.ERSTE[k - 1];
        else {
          const d = K.TAKT0 - K.TAKT_AB * (k - K.ERSTE.length - 1);
          if (d < K.TAKT_MIN) spaet *= K.TAKT_SPAET;
          t += Math.round(Math.max(K.TAKT_MIN, d) * spaet);
        }
        let typ;
        if (k <= K.FEST.length) typ = K.FEST[k - 1];
        else {
          const w = rnd();
          typ = (k - K.JET_AB) % K.JET_ALLE === 0 ? "J" : w < 0.4 ? "P" : w < 0.7 ? "H" : "S";
        }
        const kand = [];
        if (k <= EINFLUG.length) { const e = EINFLUG[k - 1]; kand.push(richtung(e.x, e.y, e.zx, e.zy)); }
        else for (let i = 0; i < 3; i += 1) kand.push(einflug(rnd));
        L.push({ k, t, typ, kand });
      }
      return L;
    }

    function neuerLauf(plan) {
      const S = {
        plan, tick: 0, ms: 0, F: [], ansage: [], naechst: 0, id: 0,
        griff: -1, unten: false, fx: 50, fy: 70,
        punkte: 0, zahl: { P: 0, H: 0, S: 0, J: 0 }, wege: 0, kehren: 0,
        aus: false, grund: "", crash: null, warn: [], paare: new Set(),
        ereignis: [],
      };
      ansagen(S);
      return S;
    }

    // Wer bald kommt, wird angesagt – von dort, wo am meisten Platz ist.
    function ansagen(S) {
      while (S.naechst < S.plan.length && S.plan[S.naechst].t - K.ANSAGE_MS <= S.ms) {
        const p = S.plan[S.naechst];
        let best = p.kand[0], bd = -1;
        for (const c of p.kand) {
          let d = 1e9;
          for (const F of S.F) {
            if (F.land) continue;
            const dx = F.x - c.x, dy = F.y - c.y;
            d = Math.min(d, dx * dx + dy * dy);
          }
          for (const a of S.ansage) {
            const dx = a.x - c.x, dy = a.y - c.y;
            d = Math.min(d, dx * dx + dy * dy);
          }
          if (d > bd) { bd = d; best = c; }
        }
        S.ansage.push({ k: p.k, t: p.t, typ: p.typ, x: best.x, y: best.y, hx: best.hx, hy: best.hy });
        S.naechst += 1;
        ereignis(S, { art: "ansage", k: p.k, typ: p.typ });
      }
    }

    function neuerFlieger(id, a) {
      const A = K.ARTEN[a.typ];
      return {
        id, k: a.k, typ: a.typ, x: a.x, y: a.y, hx: a.hx, hy: a.hy, v: A.v * tempo(a.t), r: A.r,
        pfad: [], pi: 0, lx: a.x, ly: a.y, ziel: false, drin: false, kehre: null, kehrt: false, land: 0, ab: a.t,
      };
    }

    function starten(S) {
      for (let i = 0; i < S.ansage.length;) {
        const a = S.ansage[i];
        if (a.t > S.ms) { i += 1; continue; }
        S.ansage.splice(i, 1);
        S.id += 1;
        S.F.push(neuerFlieger(S.id, a));
        ereignis(S, { art: "neu", typ: a.typ, id: S.id });
      }
    }

    // Am Rand: umkehren, in festen Schritten gedreht.
    function kehren(F) {
      if (!F.kehre) {
        let tx = F.hx, ty = F.hy, n = false;
        if ((F.x < K.RAND && F.hx < 0) || (F.x > K.W - K.RAND && F.hx > 0)) { tx = -tx; n = true; }
        if ((F.y < K.RAND && F.hy < 0) || (F.y > K.H - K.RAND && F.hy > 0)) { ty = -ty; n = true; }
        if (!n) return;
        F.kehre = { tx, ty };
        F.kehrt = true;
      }
      const { tx, ty } = F.kehre;
      // Schnelle drehen je Schritt öfter – so bleibt der Bogen klein, auch für späte Jets.
      for (let i = Math.ceil(F.v / 6); i > 0; i -= 1) {
        if (F.hx * tx + F.hy * ty >= DC) { F.hx = tx; F.hy = ty; F.kehre = null; return; }
        const s = F.hx * ty - F.hy * tx >= 0 ? 1 : -1;
        const hx = F.hx * DC - s * F.hy * DS, hy = s * F.hx * DS + F.hy * DC;
        const l = wurzel(hx * hx + hy * hy);
        F.hx = hx / l;
        F.hy = hy / l;
      }
    }

    // Ein Schritt in der Luft: der Linie nach, sonst geradeaus.
    function fliege(F, gezogen) {
      let rest = F.v * DT;
      if (F.pi < F.pfad.length) F.kehre = null;
      while (rest > 1e-9 && F.pi < F.pfad.length) {
        const p = F.pfad[F.pi];
        const dx = p.x - F.x, dy = p.y - F.y, d = wurzel(dx * dx + dy * dy);
        if (d < 1e-6) { F.pi += 1; continue; }
        F.hx = dx / d;
        F.hy = dy / d;
        if (d <= rest) { F.x = p.x; F.y = p.y; rest -= d; F.pi += 1; }
        else { F.x += F.hx * rest; F.y += F.hy * rest; rest = 0; }
      }
      if (F.pi >= F.pfad.length && F.pfad.length && !gezogen) { F.pfad = []; F.pi = 0; F.ziel = false; }
      if (rest > 1e-9) {
        if (F.drin) kehren(F);
        F.x += F.hx * rest;
        F.y += F.hy * rest;
      }
      if (!F.drin && F.x > K.RAND && F.x < K.W - K.RAND && F.y > K.RAND && F.y < K.H - K.RAND) F.drin = true;
    }

    // Ist das Flugzeug auf seinem Platz – auf der Piste nur nach Norden?
    function landeTest(F) {
      if (piste(F.typ)) {
        const T = K.TOR;
        return F.x >= T.x0 && F.x <= T.x1 && F.y >= T.y0 && F.y <= T.y1 && F.hy <= -T.cos;
      }
      const P = F.typ === "H" ? K.HELI : K.SEE;
      const dx = F.x - P.x, dy = F.y - P.y;
      return dx * dx + dy * dy <= P.r * P.r;
    }
    // Endet die Linie (ein Stück von x0, y0 nach x1, y1) auf dem Platz?
    function zielTreffer(typ, x0, y0, x1, y1) {
      if (piste(typ)) {
        const T = K.TOR;
        return x1 >= T.x0 && x1 <= T.x1 && y1 >= T.y0 && y1 <= T.y1 && y1 - y0 <= -T.cos * K.PUNKT;
      }
      const P = typ === "H" ? K.HELI : K.SEE;
      const dx = x1 - P.x, dy = y1 - P.y;
      return dx * dx + dy * dy <= P.r * P.r;
    }

    // Gelandet: auf der Piste ausrollen, sonst sachte auf die Mitte.
    function landeTakt(F) {
      F.land += K.TAKT_MS;
      const k = F.land / K.LANDE_MS[F.typ];
      if (piste(F.typ)) {
        const v = F.v * (1 - 0.7 * clamp(k, 0, 1));
        F.x += (K.PISTE.x - F.x) * 0.1;
        F.hx *= 0.8;
        F.hy = -wurzel(1 - F.hx * F.hx);
        F.x += F.hx * v * DT;
        F.y += F.hy * v * DT;
      } else {
        const P = F.typ === "H" ? K.HELI : K.SEE;
        const v = F.v * (1 - 0.85 * clamp(k, 0, 1));
        F.x += F.hx * v * DT + (P.x - F.x) * 0.05;
        F.y += F.hy * v * DT + (P.y - F.y) * 0.05;
      }
      return k >= 1;
    }

    // Der Finger als ganze Zahlen (halbe Einheiten) – so steht er in der Aufzeichnung.
    function eingabe(u) {
      const x = Number.isFinite(Number(u?.x)) ? Number(u.x) : 50;
      const y = Number.isFinite(Number(u?.y)) ? Number(u.y) : 70;
      return {
        d: u?.d ? 1 : 0,
        x: clamp(Math.round((x + 10) * K.QU), 0, (K.W + 20) * K.QU),
        y: clamp(Math.round((y + 10) * K.QU), 0, (K.H + 20) * K.QU),
      };
    }

    // Die Linie wächst dem Finger nach, Punkt um Punkt.
    function ziehen(S, F, x, y) {
      if (F.ziel) return;
      const fx = clamp(x, 2, K.W - 2), fy = clamp(y, 2, K.H - 2);
      let lx = F.lx, ly = F.ly;
      let dx = fx - lx, dy = fy - ly, d = wurzel(dx * dx + dy * dy);
      while (d >= K.PUNKT && F.pfad.length < K.PFAD_MAX) {
        const nx = lx + (dx / d) * K.PUNKT, ny = ly + (dy / d) * K.PUNKT;
        F.pfad.push({ x: nx, y: ny });
        const treff = zielTreffer(F.typ, lx, ly, nx, ny);
        lx = nx;
        ly = ny;
        if (treff) { F.ziel = true; ereignis(S, { art: "ziel", id: F.id, typ: F.typ, x: nx, y: ny }); break; }
        dx = fx - lx;
        dy = fy - ly;
        d = wurzel(dx * dx + dy * dy);
      }
      F.lx = lx;
      F.ly = ly;
    }

    function finger(S, ein) {
      const d = ein?.d ? 1 : 0;
      const x = (ein?.x ?? 120) / K.QU - 10, y = (ein?.y ?? 160) / K.QU - 10;
      S.fx = x;
      S.fy = y;
      if (d && !S.unten) {
        let best = null, bd = K.GRIFF * K.GRIFF;
        for (const F of S.F) {
          if (F.land) continue;
          const dx = F.x - x, dy = F.y - y, dd = dx * dx + dy * dy;
          if (dd < bd) { bd = dd; best = F; }
        }
        if (best) {
          S.griff = best.id;
          best.pfad = [];
          best.pi = 0;
          best.ziel = false;
          best.kehre = null;
          best.lx = best.x;
          best.ly = best.y;
          S.wege += 1;
          ereignis(S, { art: "griff", id: best.id, typ: best.typ });
        }
      }
      if (d && S.griff >= 0) {
        const F = S.F.find((f) => f.id === S.griff);
        if (!F || F.land) S.griff = -1;
        else ziehen(S, F, x, y);
      }
      if (!d) S.griff = -1;
      S.unten = Boolean(d);
    }

    // Zu nah? Rot leuchten – oder der Zusammenstoss.
    function pruefen(S) {
      const L = S.F.filter((F) => !F.land);
      const neu = new Set();
      const warn = [];
      for (let i = 0; i < L.length; i += 1) {
        for (let j = i + 1; j < L.length; j += 1) {
          const A = L[i], B = L[j];
          const dx = A.x - B.x, dy = A.y - B.y, d2 = dx * dx + dy * dy, rr = A.r + B.r;
          if (d2 < rr * rr) {
            S.aus = true;
            S.grund = "crash";
            S.crash = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2, a: A.id, b: B.id };
            ereignis(S, { art: "crash", ...S.crash });
            return;
          }
          const w = rr + K.WARN;
          // Rot nur, wer sich nähert.
          const nah = dx * (A.hx * A.v - B.hx * B.v) + dy * (A.hy * A.v - B.hy * B.v) < 0 || d2 < (rr + 2) * (rr + 2);
          if (d2 < w * w && nah) {
            const key = Math.min(A.id, B.id) * 65536 + Math.max(A.id, B.id);
            neu.add(key);
            warn.push(A.id, B.id);
            if (!S.paare.has(key)) ereignis(S, { art: "warnung", a: A.id, b: B.id, x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 });
          }
        }
      }
      S.paare = neu;
      S.warn = warn;
    }

    // Ein Schritt. ein: der Finger (eingabe).
    function schritt(S, ein) {
      S.ereignis.length = 0;
      if (S.aus) return;
      S.tick += 1;
      S.ms = S.tick * K.TAKT_MS;
      ansagen(S);
      starten(S);
      finger(S, ein);
      for (let i = S.F.length - 1; i >= 0; i -= 1) {
        const F = S.F[i];
        if (F.land) {
          if (landeTakt(F)) S.F.splice(i, 1);
          continue;
        }
        F.kehrt = false;
        fliege(F, F.id === S.griff);
        if (F.kehrt) { S.kehren += 1; ereignis(S, { art: "kehre", id: F.id, x: F.x, y: F.y }); }
        if (landeTest(F)) {
          F.land = K.TAKT_MS;
          F.pfad = [];
          F.pi = 0;
          F.kehre = null;
          if (S.griff === F.id) S.griff = -1;
          S.punkte += 1;
          S.zahl[F.typ] += 1;
          ereignis(S, { art: "landung", typ: F.typ, id: F.id, x: F.x, y: F.y });
        }
      }
      pruefen(S);
    }

    // Wohin alle fliegen, wenn niemand eingreift (für den Piloten):
    // je Flugzeug alle je Schritte ein Ort, NaN wenn es gelandet ist.
    function kopie(F) {
      return { ...F, kehre: F.kehre ? { tx: F.kehre.tx, ty: F.kehre.ty } : null };
    }
    function vorschau(S, dauer, je = 3) {
      const n = Math.max(1, Math.ceil(dauer / (K.TAKT_MS * je)));
      const L = S.F.filter((F) => !F.land).map(kopie);
      const spur = new Map();
      const neu = (F) => {
        const a = new Float32Array(2 * (n + 1));
        a.fill(NaN);
        spur.set(F.id, { a, r: F.r, typ: F.typ });
      };
      L.forEach(neu);
      const kommen = S.ansage.slice();
      let ms = S.ms, nid = -1;
      for (let i = 0; i <= n; i += 1) {
        for (const F of L) {
          if (F.land) continue;
          const a = spur.get(F.id).a;
          a[2 * i] = F.x;
          a[2 * i + 1] = F.y;
        }
        if (i === n) break;
        for (let s = 0; s < je; s += 1) {
          ms += K.TAKT_MS;
          for (let k = kommen.length - 1; k >= 0; k -= 1) {
            if (kommen[k].t > ms) continue;
            const F = neuerFlieger(nid, kommen[k]);
            nid -= 1;
            kommen.splice(k, 1);
            L.push(F);
            neu(F);
          }
          for (const F of L) {
            if (F.land) continue;
            fliege(F, false);
            if (landeTest(F)) F.land = 1;
          }
        }
      }
      return { spur, n };
    }
    // Ein Flugzeug auf einer anderen Linie (für den Piloten).
    function spurEins(F, pfad, n, je = 3) {
      const G = kopie(F);
      G.pfad = pfad;
      G.pi = 0;
      G.kehre = null;
      G.land = 0;
      const a = new Float32Array(2 * (n + 1));
      a.fill(NaN);
      for (let i = 0; i <= n; i += 1) {
        if (G.land) break;
        a[2 * i] = G.x;
        a[2 * i + 1] = G.y;
        for (let s = 0; s < je && !G.land; s += 1) {
          fliege(G, false);
          if (landeTest(G)) G.land = 1;
        }
      }
      return a;
    }

    return { K, piste, tempo, neuerPlan, neuerLauf, schritt, eingabe, vorschau, spurEins, landeTest, zielTreffer };
  }
  // --- Kern: Ende ---

  // --- Pilot: Anfang ---
  /*
   * Der eingebaute Pilot – für die Vorführung und die Prüfung, und mit
   * Streuung, Zögern, langsamem Finger und kurzem Blick voraus als
   * nachgebildeter Spieler. Er schaut voraus (kern.vorschau), wer wem zu
   * nahe kommt, nimmt das dringendste Flugzeug und zieht ihm eine Linie auf
   * seinen Platz – direkt, oder erst mit einer oder zwei Warteschleifen, wenn
   * der direkte Weg jemandem zu nahe käme.
   */
  function pilotBauen(kern) {
    const { K } = kern;
    const wurzel = Math.sqrt;
    function wuerfel(saat) {
      let a = (saat >>> 0) || 1;
      return () => { a = (Math.imul(a, 1664525) + 1013904223) >>> 0; return a / 4294967296; };
    }
    function pilotNeu(art = {}) {
      const A = { streu: 0, reakt: 0, tempo: 110, weit: 12, saat: 1, ...art };
      return {
        art: A, rnd: wuerfel(A.saat), modus: "frei", fid: -1, pts: null, lang: 0, weg: 0, seg: 0, segW: 0,
        warte: 0, ms: 0, denk: 0, x: 50, y: 70, nx: 0, ny: 0, rx: 0, ry: 0, gemacht: new Map(),
      };
    }
    const MARGE = 3;
    const inFeld = (x, y, r = 6) => ({ x: Math.max(r, Math.min(K.W - r, x)), y: Math.max(r, Math.min(K.H - r, y)) });

    function linie(L, bx, by) {
      const a = L[L.length - 1];
      const dx = bx - a.x, dy = by - a.y, d = wurzel(dx * dx + dy * dy);
      const n = Math.max(1, Math.ceil(d / 1.5));
      for (let i = 1; i <= n; i += 1) L.push({ x: a.x + (dx * i) / n, y: a.y + (dy * i) / n });
    }

    // Der Weg auf den Platz, ab (x, y): auf die Piste über den Anflug im Süden.
    function anflug(typ, x, y) {
      const L = [{ x, y }];
      if (kern.piste(typ)) {
        const px = K.PISTE.x;
        if (y >= 120 && Math.abs(x - px) <= 16) linie(L, px, Math.min(y - 4, 116));
        else {
          const s = inFeld(x < px ? px - 15 : px + 15, 126);
          linie(L, s.x, s.y);
          linie(L, px, 116);
        }
        linie(L, px, 97);
      } else {
        const P = typ === "H" ? K.HELI : K.SEE;
        linie(L, P.x, P.y);
      }
      return L.slice(1);
    }

    // Eine Warteschleife (Radius 7) neben dem Flugzeug, so oft herum.
    function schleife(F, seite, runden) {
      const R = 7;
      const c = inFeld(F.x - seite * F.hy * R, F.y + seite * F.hx * R, R + 4);
      const a0 = Math.atan2(F.y - c.y, F.x - c.x);
      const r = Math.max(4, Math.hypot(F.x - c.x, F.y - c.y));
      const tx = -Math.sin(a0), ty = Math.cos(a0);
      const dir = tx * F.hx + ty * F.hy >= 0 ? 1 : -1;
      const n = Math.ceil((TAU * r * runden) / 1.5);
      const L = [];
      for (let i = 1; i <= n; i += 1) {
        const a = a0 + (dir * TAU * runden * i) / n;
        L.push({ x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r });
      }
      return L;
    }

    // Wie knapp es wird: der kleinste Abstand über den Zusammenstoss hinaus.
    function knapp(a, F, spur, n, bis = Infinity) {
      let min = Infinity, wann = Infinity;
      for (let i = 0; i <= n; i += 1) {
        const x = a[2 * i], y = a[2 * i + 1];
        if (Number.isNaN(x)) break;
        for (const [id, o] of spur) {
          if (id === F.id) continue;
          const ox = o.a[2 * i], oy = o.a[2 * i + 1];
          if (Number.isNaN(ox)) continue;
          const d = Math.hypot(x - ox, y - oy) - F.r - o.r;
          if (d < min) min = d;
          if (d < MARGE && i < wann) wann = i;
        }
        if (i > bis) break;
      }
      return { min, wann };
    }

    function waehle(S, P) {
      const luft = S.F.filter((F) => !F.land && F.x > -2 && F.x < K.W + 2 && F.y > -2 && F.y < K.H + 2);
      if (!luft.length) return null;
      const { spur, n } = kern.vorschau(S, P.art.weit * 1000);
      const kand = [];
      for (const F of luft) {
        const eigen = spur.get(F.id);
        if (!eigen) continue;
        const { wann } = knapp(eigen.a, F, spur, n);
        const zuletzt = P.gemacht.get(F.id);
        if (F.ziel && wann === Infinity) continue;
        if (zuletzt !== undefined && P.ms - zuletzt < 2500) continue;
        kand.push({ F, wann });
      }
      if (!kand.length) return null;
      kand.sort((a, b) => (a.wann - b.wann) || ((a.F.ziel ? 1 : 0) - (b.F.ziel ? 1 : 0)) || (a.F.id - b.F.id));
      const F = kand[0].F;
      const wege = [anflug(F.typ, F.x, F.y)];
      for (const r of [1, 2]) {
        for (const seite of [1, -1]) {
          const s = schleife(F, seite, r);
          const e = s[s.length - 1];
          wege.push([...s, ...anflug(F.typ, e.x, e.y)]);
        }
      }
      let best = null, bestMin = -Infinity;
      for (const w of wege) {
        const a = kern.spurEins(F, w, n);
        const { min } = knapp(a, F, spur, n);
        if (min >= MARGE) { best = w; break; }
        if (min > bestMin) { bestMin = min; best = w; }
      }
      return { F, pts: best };
    }

    function punktAuf(P, weg) {
      const L = P.pts;
      while (P.seg < L.length - 1) {
        const a = L[P.seg], b = L[P.seg + 1];
        const l = Math.hypot(b.x - a.x, b.y - a.y);
        if (P.segW + l >= weg) {
          const k = l > 1e-9 ? (weg - P.segW) / l : 1;
          return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
        }
        P.segW += l;
        P.seg += 1;
      }
      return L[L.length - 1];
    }

    // Was der Pilot mit dem Finger tut – jeden Schritt gefragt.
    function ziel(S, P) {
      P.ms += K.TAKT_MS;
      let d = 0, fest = false;
      if (P.modus === "zieh") {
        const F = S.F.find((f) => f.id === P.fid);
        if (!F || F.land) { P.modus = "frei"; P.warte = P.art.reakt; }
        else {
          P.weg += (P.art.tempo * K.TAKT_MS) / 1000;
          const p = punktAuf(P, P.weg);
          P.x = p.x;
          P.y = p.y;
          d = 1;
          if (P.weg >= P.lang) P.modus = "los";
        }
      } else if (P.modus === "los") {
        P.modus = "frei";
        P.warte = P.art.reakt;
      } else if (P.warte > 0) {
        P.warte -= K.TAKT_MS;
      } else if (P.ms >= P.denk) {
        P.denk = P.ms + 140;
        const w = waehle(S, P);
        if (w) {
          P.modus = "zieh";
          P.fid = w.F.id;
          P.pts = [{ x: w.F.x, y: w.F.y }, ...w.pts];
          P.lang = 0;
          for (let i = 1; i < P.pts.length; i += 1) P.lang += Math.hypot(P.pts[i].x - P.pts[i - 1].x, P.pts[i].y - P.pts[i - 1].y);
          P.weg = 0;
          P.seg = 0;
          P.segW = 0;
          P.x = w.F.x;
          P.y = w.F.y;
          P.gemacht.set(w.F.id, P.ms);
          d = 1;
          fest = true;
        }
      }
      if (P.art.streu > 0) {
        if (P.rnd() < 0.2) {
          const g = () => (P.rnd() + P.rnd() + P.rnd() - 1.5) * 1.41;
          P.rx = g() * P.art.streu;
          P.ry = g() * P.art.streu;
        }
        P.nx += (P.rx - P.nx) * 0.35;
        P.ny += (P.ry - P.ny) * 0.35;
      }
      const z = fest ? 0.4 : 1;
      return { d, x: P.x + P.nx * z, y: P.y + P.ny * z };
    }

    return { pilotNeu, ziel, waehle, anflug, schleife };
  }
  // --- Pilot: Ende ---

  const TAU = Math.PI * 2;
  const kern = kernBauen();
  const K = kern.K;
  const pilot = pilotBauen(kern);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  const TOP_COUNT = 5;
  const ENDE_MS = 1400;           // so lange steht der Zusammenstoss, bevor die Tafel kommt
  const TOUCH_HOCH = 8;           // ein Finger meint etwas über der Stelle, die er berührt (CSS-Pixel)
  const FARBE = { P: "#ffb238", J: "#ff7b3a", H: "#5be38e", S: "#58c4ff" };
  const DUNKEL = { P: "#a8661a", J: "#a8401c", H: "#23824a", S: "#1f6fa8" };
  const NAME = { P: ["Flugzeug", "Flugzeuge"], J: ["Jet", "Jets"], H: ["Helikopter", "Helikopter"], S: ["Wasserflugzeug", "Wasserflugzeuge"] };
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.fluglotse", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    S: null,
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der die Runde endete
    zeit: 0,
    dt: 0,
    rest: 0,
    ein: { d: 0, x: 120, y: 160 },
    ziel: { a: 120, b: 160, c: 0 },
    vor: new Map(),         // wo jedes Flugzeug einen Schritt zuvor war – fürs Bild dazwischen
    winkel: new Map(),      // wohin es im Bild schaut (geglättet)
    blitz: new Map(),       // seit wann seine Linie auf dem Platz endet
    teile: [],
    plus: [],
    stoss: 0,
    neuling: true,
    hinweis: null,
    gesehen: new Set(),
    beruehrung: false,
    autopilot: null,
    autopilotArt: {},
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
  let klMotor = null;
  const zeiger = { id: null, da: false, frisch: false, wx: 50, wy: 70, dx: 50, dy: 70, touch: false };
  const ruck = { x: 0, y: 0 };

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
  function ton(id, o = {}, pause = 60) {
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }
  function kulisseAn() {
    kulisseAus();
    klMotor = klang()?.kulisse?.("fluglotse.motor", { laut: 0.08 }) || null;
  }
  function kulisseAus() {
    klMotor?.stop();
    klMotor = null;
  }
  function klangTakt() {
    if (!klMotor) return;
    const laeuft = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet;
    const n = state.S ? state.S.F.length : 0;
    klMotor.laut?.(laeuft ? 0.05 + clamp(n / 8, 0, 1) * 0.12 : 0.02);
    klMotor.setze?.(clamp(n / 8, 0, 1));
  }

  // ---------------------------------------------------------------------------
  // Teilchen: Feuer, Rauch, Staub, Gischt
  // ---------------------------------------------------------------------------
  function teil(art, x, y, vx, vy, leben, r) {
    if (state.teile.length > 220) state.teile.shift();
    state.teile.push({ art, x, y, vx, vy, t: 0, leben, r });
  }
  function explosion(x, y) {
    for (let i = 0; i < 36; i += 1) {
      const a = Math.random() * TAU, v = 4 + Math.random() * 14;
      teil("feuer", x, y, Math.cos(a) * v, Math.sin(a) * v, 0.35 + Math.random() * 0.5, 0.5 + Math.random() * 0.9);
    }
    for (let i = 0; i < 18; i += 1) {
      const a = Math.random() * TAU, v = 1 + Math.random() * 4;
      teil("rauch", x, y, Math.cos(a) * v, Math.sin(a) * v, 1.2 + Math.random() * 1.2, 1.2 + Math.random() * 1.5);
    }
    for (let i = 0; i < 14; i += 1) {
      const a = Math.random() * TAU, v = 8 + Math.random() * 12;
      teil("funke", x, y, Math.cos(a) * v, Math.sin(a) * v, 0.5 + Math.random() * 0.5, 0.25);
    }
  }
  function staub(x, y, typ) {
    const art = typ === "S" ? "gischt" : "staub";
    for (let i = 0; i < 10; i += 1) {
      const a = Math.random() * TAU, v = 1 + Math.random() * 3;
      teil(art, x + (Math.random() - 0.5) * 2, y + (Math.random() - 0.5) * 2, Math.cos(a) * v, Math.sin(a) * v, 0.6 + Math.random() * 0.5, 0.6 + Math.random() * 0.6);
    }
  }
  function teileTakt(dt) {
    const T = state.teile;
    for (let i = T.length - 1; i >= 0; i -= 1) {
      const p = T[i];
      p.t += dt;
      if (p.t >= p.leben) { T.splice(i, 1); continue; }
      const brems = p.art === "funke" ? 1.2 : 3;
      p.vx *= 1 - Math.min(1, dt * brems);
      p.vy *= 1 - Math.min(1, dt * brems);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.art === "rauch" || p.art === "staub" || p.art === "gischt") p.r += dt * 1.4;
    }
    for (let i = state.plus.length - 1; i >= 0; i -= 1) {
      state.plus[i].t += dt;
      if (state.plus[i].t > 1) state.plus.splice(i, 1);
    }
  }

  // ---------------------------------------------------------------------------
  // Was der Kern meldet
  // ---------------------------------------------------------------------------
  function ereignisse(S) {
    for (const e of S.ereignis) {
      if (e.art === "ansage") {
        ton("fluglotse.ansage", { laut: 0.28 }, 200);
      } else if (e.art === "neu") {
        if (!state.gesehen.has(e.typ)) {
          state.gesehen.add(e.typ);
          if (state.neuling) {
            const text = {
              P: "Orange: auf die Piste – in Pfeilrichtung",
              H: "Grün: der Helikopter gehört aufs H",
              S: "Blau: das Wasserflugzeug landet auf dem See",
              J: "Ein Jet: schneller – auch er auf die Piste",
            }[e.typ];
            state.hinweis = { text, bis: state.zeit + 6 };
          }
        }
      } else if (e.art === "griff") {
        ton("fluglotse.griff", { laut: 0.3 }, 40);
        kids()?.vibrate?.(6);
      } else if (e.art === "ziel") {
        ton("fluglotse.ziel", { laut: 0.45, hoehe: e.typ === "H" ? 1.2 : e.typ === "S" ? 0.9 : 1 }, 60);
        state.blitz.set(e.id, state.zeit);
      } else if (e.art === "landung") {
        ton("fluglotse.landung", { laut: 0.6, hoehe: 0.95 + Math.min(0.4, S.punkte * 0.01) }, 40);
        staub(e.x, e.y, e.typ);
        state.plus.push({ x: e.x, y: e.y, t: 0, farbe: FARBE[e.typ] });
        kids()?.vibrate?.(12);
      } else if (e.art === "warnung") {
        ton("fluglotse.warnung", { laut: 0.42 }, 350);
        kids()?.vibrate?.(15);
      } else if (e.art === "kehre") {
        ton("fluglotse.kehre", { laut: 0.16 }, 250);
      } else if (e.art === "crash") {
        rundeAus(state.phase === "zuschauen");
      }
    }
  }

  // Zusammengestossen: die Runde ist vorbei.
  function rundeAus(nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    if (state.phase === "spiel") gegner?.takt(state.punkte, { ...state.ziel, c: state.ziel.c | K.END });
    state.endet = state.zeit || 1e-3;
    state.grund = "crash";
    if (S.crash) explosion(S.crash.x, S.crash.y);
    state.stoss = 1;
    ton("fluglotse.crash", { laut: 0.85 }, 0);
    kids()?.vibrate?.([30, 40, 60]);
    if (nurBild) return;
    zeiger.da = false;
    clearStep();
    stepTimer = window.setTimeout(finish, ENDE_MS);
  }

  // ---------------------------------------------------------------------------
  // Der Finger – jeden Schritt gelesen und aufgezeichnet
  // ---------------------------------------------------------------------------
  function fingerLesen() {
    const S = state.S;
    let u;
    if (state.autopilot) u = pilot.ziel(S, state.autopilot);
    else if (zeiger.frisch) {
      // Wo er aufsetzt, zählt – auch wenn er schon weitergewischt hat.
      zeiger.frisch = false;
      u = { d: 1, x: zeiger.dx, y: zeiger.dy };
    } else u = { d: zeiger.da ? 1 : 0, x: zeiger.wx, y: zeiger.wy };
    state.ein = kern.eingabe(u);
    state.ziel = { a: state.ein.x, b: state.ein.y, c: state.ein.d };
    gegner?.takt(state.punkte, state.ziel);
  }

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function merkeVor(S) {
    for (const F of S.F) {
      const v = state.vor.get(F.id);
      if (v) { v.x = F.x; v.y = F.y; } else state.vor.set(F.id, { x: F.x, y: F.y });
    }
  }

  function nachSchritt(S) {
    ereignisse(S);
    if (S.punkte !== state.punkte) {
      state.punkte = S.punkte;
      shell.setCount(state.punkte);
    }
    if (state.vor.size > S.F.length + 8) {
      const da = new Set(S.F.map((F) => F.id));
      for (const id of state.vor.keys()) if (!da.has(id)) { state.vor.delete(id); state.winkel.delete(id); state.blitz.delete(id); }
    }
  }

  function spielTakt(dt) {
    const S = state.S;
    state.rest = Math.min(state.rest + dt * 1000, 300);
    while (state.rest >= K.TAKT_MS && !S.aus) {
      state.rest -= K.TAKT_MS;
      merkeVor(S);
      kern.schritt(S, state.ein);
      nachSchritt(S);
      if (S.aus) break;
      fingerLesen();
    }
    if (S.aus) state.rest = 0;
  }

  function nebenbei(dt) {
    state.stoss = Math.max(0, state.stoss - dt * 1.8);
    teileTakt(dt);
  }

  function takt(dt) {
    state.zeit += dt;
    state.dt = dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Nach dem Ende steht das Bild noch einen Moment; die Aufzeichnung hält
    // so lange den letzten Finger fest.
    else if (state.phase === "spiel") {
      state.S.ms += dt * 1000;
      gegner?.takt(state.punkte, { ...state.ziel, c: state.ziel.c | K.END });
    }
    nebenbei(dt);
    klangTakt();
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
  // Die Fläche: die Welt (100 × 140) im Hochformat aufrecht, im Querformat
  // gedreht (Norden links). m: Bildpunkte je Einheit; ox, oy: wo die Ecke
  // (0, 0) im Hochformat liegt, im Querformat die Ecke (W, 0).
  // ---------------------------------------------------------------------------
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, pw: 0, ph: 0, s: 4, m: 4, quer: false, ox: 0, oy: 0 };

  function buildPlatz() {
    const platz = shell.el("div", "flg-platz");
    feld = shell.el("div", "flg-feld");
    canvas = document.createElement("canvas");
    canvas.className = "flg-canvas";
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
    view.quer = cssW > cssH * 1.05;
    const ww = view.quer ? K.H : K.W, wh = view.quer ? K.W : K.H;
    const nutz = cssH - frei - 4;
    const s = Math.min(cssW / ww, nutz / wh);
    view.s = s;
    view.m = s * dpr;
    view.ox = Math.round(((cssW - ww * s) / 2) * dpr);
    view.oy = Math.round((frei + 2 + (nutz - wh * s) / 2) * dpr);
    if (canvas.width !== view.pw) canvas.width = view.pw;
    if (canvas.height !== view.ph) canvas.height = view.ph;
    bg.bild = null;
    sprites.clear();
    promptSetzen();
  }

  // Welt → Bildpunkte (mit dem Ruck beim Zusammenstoss).
  const SX = (x, y) => (view.quer ? view.ox + y * view.m : view.ox + x * view.m) + ruck.x;
  const SY = (x, y) => (view.quer ? view.oy + (K.W - x) * view.m : view.oy + y * view.m) + ruck.y;
  // Bildpunkte → Welt.
  function weltVon(px, py) {
    const m = view.m || 1;
    if (view.quer) return { x: K.W - (py - view.oy) / m, y: (px - view.ox) / m };
    return { x: (px - view.ox) / m, y: (py - view.oy) / m };
  }
  // Eine Richtung der Welt im Bild.
  const bildRichtung = (hx, hy) => (view.quer ? { x: hy, y: -hx } : { x: hx, y: hy });
  function weltTransform(k, dx = 0, dy = 0) {
    const m = view.m;
    if (view.quer) k.setTransform(0, -m, m, 0, view.ox + dx, view.oy + m * K.W + dy);
    else k.setTransform(m, 0, 0, m, view.ox + dx, view.oy + dy);
  }

  // ---------------------------------------------------------------------------
  // Vorgemaltes – auf dem iPhone rastert der Prozessor jede Fläche, darum
  // liegt das ganze Tal als fertiges Bild bereit und wird 1:1 aufgelegt;
  // Flugzeuge, Schatten und Lichter sind kleine vorgemalte Bilder.
  // ---------------------------------------------------------------------------
  function leinwand(w, h) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  }
  function zufallVon(saat) {
    let a = (saat >>> 0) || 7;
    return () => { a = (Math.imul(a, 1103515245) + 12345) >>> 0; return a / 4294967296; };
  }
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const sm = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

  // Rauschen für das Gelände (nur fürs Bild).
  function gitter(ix, iy, s) {
    let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(s, 1442695041);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    n ^= n >>> 16;
    return (n & 0xffff) / 0xffff;
  }
  function wert(x, y, s) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = gitter(ix, iy, s), b = gitter(ix + 1, iy, s), c = gitter(ix, iy + 1, s), d = gitter(ix + 1, iy + 1, s);
    return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
  }
  function fbm(x, y, s, okt = 4) {
    let summe = 0, amp = 0.5, f = 1, norm = 0;
    for (let o = 0; o < okt; o += 1) {
      summe += wert(x * f, y * f, s + o * 17) * amp;
      norm += amp;
      amp *= 0.5;
      f *= 2.03;
    }
    return summe / norm;
  }

  // Das Tal: Berge links, rechts und im Norden, nach Süden offen.
  function hoehe(x, y) {
    const n = fbm(x * 0.045 + 3.1, y * 0.045 + 7.7, 11);
    const g1 = 1 - Math.abs(2 * fbm(x * 0.045 + 11, y * 0.045 + 2, 23, 4) - 1);
    const g2 = 1 - Math.abs(2 * fbm(x * 0.12 + 5, y * 0.12 + 9, 29, 3) - 1);
    const grat = g1 * g1 * 0.75 + g2 * g2 * 0.25;
    const links = 13 - x + (n - 0.5) * 18, rechts = x - 89 + (n - 0.5) * 18, nord = 17 - y + (n - 0.5) * 16;
    const berg = Math.max(sm(links / 24), sm(rechts / 24), sm(nord / 22));
    return 0.1 * n + berg * (0.4 + 0.75 * grat);
  }
  function seeTiefe(x, y) {
    const ex = (x - K.SEE.x) / 20, ey = (y - K.SEE.y) / 13.5;
    const e = ex * ex + ey * ey + (fbm(x * 0.12, y * 0.12, 5, 3) - 0.5) * 0.4;
    return 1 - e;
  }
  function waldDichte(x, y) {
    const f = fbm(x * 0.085 + 40, y * 0.085 + 9, 31);
    let d = sm((f - 0.47) / 0.14);
    // Kein Wald auf dem Flugplatz und im Dorf.
    if (x > 50 && x < 92 && y > 38 && y < 132) d *= x < 53 || x > 89 ? 0.4 : 0;
    const dx = x - 24, dy = y - 118;
    d *= sm((Math.sqrt(dx * dx + dy * dy) - 15) / 6);
    return d;
  }

  const FLUSS = [[30, 46], [34, 56], [33, 66], [38, 78], [41, 92], [40, 104], [44, 116], [43, 128], [46, 142], [48, 162]];
  const STRASSE = [
    [[2, 131], [12, 126], [24, 118], [35, 117], [44, 116], [56, 113], [70, 108], [76, 96], [76, 78]],
    [[24, 118], [16, 108], [12, 92], [13, 74], [16, 56], [12, 46], [8, 30], [6, 10]],
  ];

  // Ein glatter Zug durch Punkte (Mittelpunkte als Stützen).
  function glatt(k, pts) {
    k.beginPath();
    k.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i += 1) {
      const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
      k.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
    }
    const l = pts[pts.length - 1];
    k.lineTo(l[0], l[1]);
  }

  // Weiche Lichtpunkte, einmal gemalt.
  const gluehen = new Map();
  function glut(farbe) {
    let c = gluehen.get(farbe);
    if (c) return c;
    const n = 64;
    c = leinwand(n, n);
    const k = c.getContext("2d");
    const rg = k.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    rg.addColorStop(0, `rgba(${farbe}, 1)`);
    rg.addColorStop(0.18, `rgba(${farbe}, 0.75)`);
    rg.addColorStop(0.45, `rgba(${farbe}, 0.22)`);
    rg.addColorStop(1, `rgba(${farbe}, 0)`);
    k.fillStyle = rg;
    k.fillRect(0, 0, n, n);
    gluehen.set(farbe, c);
    return c;
  }
  const GLUT = { warm: "255, 196, 120", weiss: "236, 244, 255", gruen: "96, 255, 150", rot: "255, 84, 70", blau: "120, 200, 255", orange: "255, 170, 70", gelb: "255, 236, 150" };
  // Ein Licht in Welt-Einheiten (r: Radius des Scheins).
  function licht(k, x, y, r, farbe, a = 1) {
    const b = glut(GLUT[farbe] || farbe);
    k.globalAlpha = a;
    k.drawImage(b, x - r, y - r, 2 * r, 2 * r);
    k.globalAlpha = 1;
  }

  const bg = { bild: null };
  function hintergrundMalen() {
    const w = view.pw, h = view.ph, m = view.m;
    const c = leinwand(w, h);
    const k = c.getContext("2d");

    // 1) Das Gelände: grob gerechnet, mit Licht von Nordwesten (Mond) und
    // einem warmen Rest Abendrot von Westen, dann weich vergrössert.
    const st = Math.max(2, Math.round(Math.min(4, m * 0.55)));
    const gw = Math.ceil(w / st) + 2, gh = Math.ceil(h / st) + 2;
    const HH = new Float32Array(gw * gh), WA = new Float32Array(gw * gh), WD = new Float32Array(gw * gh);
    for (let j = 0; j < gh; j += 1) {
      for (let i = 0; i < gw; i += 1) {
        const p = weltVon((i - 0.5) * st, (j - 0.5) * st);
        const idx = j * gw + i;
        HH[idx] = hoehe(p.x, p.y);
        WA[idx] = seeTiefe(p.x, p.y);
        WD[idx] = waldDichte(p.x, p.y);
      }
    }
    const klein = leinwand(gw, gh);
    const kk = klein.getContext("2d");
    const img = kk.createImageData(gw, gh);
    const px = img.data;
    const L = bildRichtung(-0.62, -0.78);
    const LW = bildRichtung(-0.95, 0.3);
    const schritt = st / m;
    const WIESE = [40, 70, 60], WALD = [18, 42, 40], FELS = [78, 84, 108], SCHNEE = [214, 226, 246];
    for (let j = 0; j < gh; j += 1) {
      for (let i = 0; i < gw; i += 1) {
        const idx = j * gw + i;
        const hh = HH[idx];
        const hx = (HH[j * gw + Math.min(gw - 1, i + 1)] - HH[j * gw + Math.max(0, i - 1)]) / (2 * schritt);
        const hy = (HH[Math.min(gh - 1, j + 1) * gw + i] - HH[Math.max(0, j - 1) * gw + i]) / (2 * schritt);
        let nx = -hx * 14, ny = -hy * 14;
        const nl = Math.sqrt(nx * nx + ny * ny + 1);
        nx /= nl; ny /= nl;
        const nz = 1 / nl;
        const lit = nx * L.x * 0.75 + ny * L.y * 0.75 + nz * 0.62;
        const warm = Math.max(0, nx * LW.x + ny * LW.y) * 0.9;
        let col;
        const t = WA[idx];
        if (t > 0) {
          // Der See: am Ufer heller, in der Tiefe dunkel, mit einem Schimmer.
          const tief = sm(t / 0.5);
          col = mix([58, 98, 128], [14, 34, 66], tief);
          const p = weltVon((i - 0.5) * st, (j - 0.5) * st);
          const welle = fbm(p.x * 0.5, p.y * 1.4, 77, 2);
          const glanz = sm(1 - Math.abs((p.x - p.y * 0.4 - 8) / 9)) * 0.5;
          col = mix(col, [120, 150, 190], glanz * (0.4 + welle * 0.6) * 0.7);
          if (t < 0.05) col = mix(col, [150, 160, 170], 0.55);
        } else {
          const p = weltVon((i - 0.5) * st, (j - 0.5) * st);
          const flecken = fbm(p.x * 0.3, p.y * 0.3, 91, 2);
          const fels = sm((hh - 0.25) / 0.18), schnee = sm((hh - 0.62) / 0.1) * (0.55 + 0.45 * sm((nz - 0.55) / 0.3));
          col = mix(WIESE, [52, 76, 58], flecken * 0.6);
          col = mix(col, WALD, WD[idx] * (1 - fels));
          col = mix(col, FELS, fels);
          const sh = 0.42 + lit * 0.85;
          col = [col[0] * sh + 70 * warm, col[1] * sh + 30 * warm, col[2] * sh + 8 * warm];
          // Schnee: im Licht ein Hauch Alpenglühen, im Schatten blau.
          const licht = clamp(lit, 0, 1);
          const sn = mix([78, 96, 140], [232, 230, 242], licht * licht);
          col = mix(col, [sn[0] + 40 * warm, sn[1] + 6 * warm, sn[2] - 10 * warm], schnee);
          if (t > -0.06) col = mix(col, [128, 132, 128], (t + 0.06) / 0.06 * 0.5);
        }
        // Dämmerung: alles ein wenig ins Blau.
        const o = idx * 4;
        px[o] = col[0] * 0.86 + 4;
        px[o + 1] = col[1] * 0.88 + 8;
        px[o + 2] = col[2] * 0.92 + 20;
        px[o + 3] = 255;
      }
    }
    kk.putImageData(img, 0, 0);
    k.imageSmoothingEnabled = true;
    k.imageSmoothingQuality = "high";
    k.drawImage(klein, -st, -st, gw * st, gh * st);

    // 2) Was auf dem Boden liegt – in Welt-Einheiten gemalt.
    k.save();
    weltTransform(k);
    k.lineCap = "round";
    k.lineJoin = "round";
    const r = zufallVon(4242);
    // Der Fluss vom See ins Tal.
    glatt(k, FLUSS);
    k.strokeStyle = "rgba(20, 30, 34, 0.55)";
    k.lineWidth = 3.1;
    k.stroke();
    k.strokeStyle = "#2c5578";
    k.lineWidth = 2;
    k.stroke();
    k.strokeStyle = "rgba(150, 190, 225, 0.35)";
    k.lineWidth = 0.4;
    k.stroke();
    // Strassen, mit Laternen.
    STRASSE.forEach((s) => {
      glatt(k, s);
      k.strokeStyle = "rgba(14, 18, 24, 0.5)";
      k.lineWidth = 1.5;
      k.stroke();
      k.strokeStyle = "#5e5a56";
      k.lineWidth = 0.95;
      k.stroke();
    });
    // Brücke über den Fluss.
    k.fillStyle = "#77706a";
    k.save();
    k.translate(44.2, 116);
    k.rotate(-0.08);
    k.fillRect(-2.2, -0.7, 4.4, 1.4);
    k.restore();
    // Bäume: dunkle Kronen mit hellem Rand zum Mond.
    const lw = { x: -0.62, y: -0.78 };
    const wmin = weltVon(0, 0), wmax = weltVon(w, h);
    const x0 = Math.floor(Math.min(wmin.x, wmax.x)) - 2, x1 = Math.ceil(Math.max(wmin.x, wmax.x)) + 2;
    const y0 = Math.floor(Math.min(wmin.y, wmax.y)) - 2, y1 = Math.ceil(Math.max(wmin.y, wmax.y)) + 2;
    for (let y = y0; y < y1; y += 1.7) {
      for (let x = x0; x < x1; x += 1.7) {
        const tx = x + (r() - 0.5) * 1.6, ty = y + (r() - 0.5) * 1.6;
        const d = waldDichte(tx, ty);
        const zuf = r();
        if (zuf > d * 0.95) continue;
        if (seeTiefe(tx, ty) > -0.08 || hoehe(tx, ty) > 0.45) continue;
        let flussNah = false;
        for (let i = 0; i < FLUSS.length - 1 && !flussNah; i += 1) {
          if (Math.abs(tx - FLUSS[i][0]) < 3 && Math.abs(ty - FLUSS[i][1]) < 7) flussNah = Math.abs(tx - (FLUSS[i][0] + (FLUSS[i + 1][0] - FLUSS[i][0]) * ((ty - FLUSS[i][1]) / (FLUSS[i + 1][1] - FLUSS[i][1])))) < 2.2;
        }
        if (flussNah) continue;
        const rr = 0.55 + r() * 0.45;
        k.fillStyle = "rgba(6, 14, 16, 0.45)";
        k.beginPath();
        k.arc(tx + 0.35, ty + 0.45, rr, 0, TAU);
        k.fill();
        k.fillStyle = zuf < 0.3 ? "#183a33" : "#14302c";
        k.beginPath();
        k.arc(tx, ty, rr, 0, TAU);
        k.fill();
        k.fillStyle = "rgba(96, 140, 120, 0.4)";
        k.beginPath();
        k.arc(tx + lw.x * rr * 0.35, ty + lw.y * rr * 0.35, rr * 0.45, 0, TAU);
        k.fill();
      }
    }

    // Der Flugplatz: Rasen, Rollwege, Vorfeld, Halle, Turm.
    const PI = K.PISTE;
    k.fillStyle = "rgba(70, 104, 84, 0.35)";
    k.fillRect(PI.x - 9, PI.y0 - 5, 18, PI.y1 - PI.y0 + 30);
    k.fillStyle = "#3a3e48";
    k.strokeStyle = "rgba(10, 12, 18, 0.5)";
    k.lineWidth = 0.4;
    [[PI.x + 3.5, 57, 10.5, 2.6], [PI.x + 3.5, 93, 12.5, 2.6], [74.6, 76, 2.6, 19.6]].forEach(([x, y, ww, hh]) => {
      k.fillRect(x, y, ww, hh);
    });
    k.fillStyle = "#424754";
    k.fillRect(72, 54, 15, 22);
    k.strokeRect(72, 54, 15, 22);
    k.strokeStyle = "rgba(255, 210, 80, 0.55)";
    k.lineWidth = 0.18;
    k.beginPath();
    k.moveTo(PI.x + 3.5, 58.3); k.lineTo(74, 58.3);
    k.moveTo(PI.x + 3.5, 94.3); k.lineTo(75.9, 94.3); k.lineTo(75.9, 76);
    k.stroke();
    // Halle
    k.fillStyle = "#2b2f38";
    k.fillRect(74, 43, 12, 10);
    const dach = k.createLinearGradient(74, 43, 86, 53);
    dach.addColorStop(0, "#5d6474");
    dach.addColorStop(1, "#3a404d");
    k.fillStyle = dach;
    k.fillRect(74.4, 43.4, 11.2, 9.2);
    k.strokeStyle = "rgba(255, 255, 255, 0.08)";
    k.lineWidth = 0.15;
    for (let x = 75.5; x < 86; x += 1.4) { k.beginPath(); k.moveTo(x, 43.6); k.lineTo(x, 52.4); k.stroke(); }
    // Abgestellte Flugzeuge auf dem Vorfeld.
    [[78, 60, 0.4], [83, 66, -0.3], [78, 71, 0.2]].forEach(([x, y, wi]) => {
      k.save();
      k.translate(x, y);
      k.rotate(wi + Math.PI / 2);
      k.scale(0.55, 0.55);
      maleFlieger(k, "P", "#c9ced8", "#7d8390");
      k.restore();
    });
    // Turm
    k.fillStyle = "rgba(0, 0, 0, 0.4)";
    k.beginPath(); k.arc(82.6, 82.6, 2.4, 0, TAU); k.fill();
    k.fillStyle = "#4d5260";
    k.beginPath(); k.arc(82, 82, 2.2, 0, TAU); k.fill();
    k.fillStyle = "#1b2433";
    k.beginPath(); k.arc(82, 82, 1.5, 0, TAU); k.fill();
    k.fillStyle = "rgba(140, 220, 255, 0.55)";
    k.beginPath(); k.arc(82, 82, 1.5, -2.4, -0.6); k.lineTo(82, 82); k.fill();
    // Die Piste
    k.fillStyle = "rgba(0, 0, 0, 0.35)";
    k.fillRect(PI.x - PI.b / 2 - 0.4, PI.y0 - 0.4, PI.b + 0.8, PI.y1 - PI.y0 + 0.8);
    const asph = k.createLinearGradient(PI.x - PI.b / 2, 0, PI.x + PI.b / 2, 0);
    asph.addColorStop(0, "#3a3e49");
    asph.addColorStop(0.5, "#454a56");
    asph.addColorStop(1, "#383c47");
    k.fillStyle = asph;
    k.fillRect(PI.x - PI.b / 2, PI.y0, PI.b, PI.y1 - PI.y0);
    k.fillStyle = "rgba(235, 240, 250, 0.75)";
    k.fillRect(PI.x - PI.b / 2 + 0.25, PI.y0, 0.18, PI.y1 - PI.y0);
    k.fillRect(PI.x + PI.b / 2 - 0.43, PI.y0, 0.18, PI.y1 - PI.y0);
    for (let y = PI.y0 + 5; y < PI.y1 - 9; y += 4) k.fillRect(PI.x - 0.15, y, 0.3, 2.2);
    // Schwelle im Süden: Klaviertasten, Nummer, Aufsetzzone.
    for (let i = 0; i < 6; i += 1) {
      const x = PI.x - PI.b / 2 + 0.7 + i * 1.02 + (i >= 3 ? 0.35 : 0);
      k.fillRect(x, PI.y1 - 2.8, 0.6, 2.3);
    }
    k.font = "bold 2.6px system-ui, -apple-system, sans-serif";
    k.textAlign = "center";
    k.textBaseline = "middle";
    k.fillText("36", PI.x, PI.y1 - 5.2);
    k.fillRect(PI.x - 2.6, PI.y1 - 12, 1, 2.6);
    k.fillRect(PI.x + 1.6, PI.y1 - 12, 1, 2.6);
    k.save();
    k.translate(PI.x, PI.y0 + 5.2);
    k.rotate(Math.PI);
    k.globalAlpha = 0.5;
    k.fillText("18", 0, 0);
    k.restore();
    // Das Tor: ein orange Feld mit Pfeilen nach Norden.
    const T = K.TOR;
    k.fillStyle = "rgba(255, 170, 60, 0.12)";
    k.fillRect(T.x0, T.y0 + 6.6, T.x1 - T.x0, T.y1 - T.y0 - 6.6);
    k.strokeStyle = "rgba(255, 180, 70, 0.55)";
    k.lineWidth = 0.3;
    k.setLineDash([1, 0.8]);
    k.strokeRect(T.x0, T.y0 + 6.6, T.x1 - T.x0, T.y1 - T.y0 - 6.6);
    k.setLineDash([]);
    k.strokeStyle = "rgba(255, 190, 90, 0.7)";
    k.lineWidth = 0.45;
    [105.3, 107.6].forEach((y) => {
      k.beginPath();
      k.moveTo(PI.x - 2.6, y + 1.3);
      k.lineTo(PI.x, y - 0.6);
      k.lineTo(PI.x + 2.6, y + 1.3);
      k.stroke();
    });
    // Windsack
    k.fillStyle = "#e8e8e8";
    k.fillRect(PI.x + 6.4, 99.4, 0.25, 0.25);
    k.fillStyle = "#ff8a3a";
    k.beginPath(); k.moveTo(PI.x + 6.5, 99.2); k.lineTo(PI.x + 6.5, 100); k.lineTo(PI.x + 6.5 - 0.2, 97.2); k.closePath(); k.fill();
    // Pistenlichter (die Anflugbefeuerung blinkt im Bild).
    k.globalCompositeOperation = "lighter";
    for (let y = PI.y0 + 1; y <= PI.y1 - 1; y += 4) {
      licht(k, PI.x - PI.b / 2 - 0.3, y, 0.9, "weiss", 0.8);
      licht(k, PI.x + PI.b / 2 + 0.3, y, 0.9, "weiss", 0.8);
    }
    for (let x = PI.x - PI.b / 2; x <= PI.x + PI.b / 2 + 0.01; x += 1.4) {
      licht(k, x, PI.y1 + 0.3, 0.8, "gruen", 0.9);
      licht(k, x, PI.y0 - 0.3, 0.8, "rot", 0.9);
    }
    ANFLUG.forEach(([x, y]) => licht(k, x, y, 0.85, "gelb", 0.55));
    k.globalCompositeOperation = "source-over";

    // Der Helikopterplatz am Dorfrand.
    const HE = K.HELI;
    k.fillStyle = "rgba(0, 0, 0, 0.4)";
    k.beginPath(); k.arc(HE.x + 0.4, HE.y + 0.5, 4.5, 0, TAU); k.fill();
    k.fillStyle = "#454a54";
    k.beginPath(); k.arc(HE.x, HE.y, 4.4, 0, TAU); k.fill();
    k.strokeStyle = "rgba(240, 244, 250, 0.85)";
    k.lineWidth = 0.35;
    k.beginPath(); k.arc(HE.x, HE.y, 3.5, 0, TAU); k.stroke();
    k.fillStyle = "rgba(240, 244, 250, 0.9)";
    k.fillRect(HE.x - 1.5, HE.y - 1.7, 0.6, 3.4);
    k.fillRect(HE.x + 0.9, HE.y - 1.7, 0.6, 3.4);
    k.fillRect(HE.x - 1.1, HE.y - 0.3, 2.2, 0.6);
    k.strokeStyle = "rgba(90, 230, 140, 0.4)";
    k.lineWidth = 0.3;
    k.setLineDash([1.1, 0.9]);
    k.beginPath(); k.arc(HE.x, HE.y, HE.r, 0, TAU); k.stroke();
    k.setLineDash([]);

    // Der See: Steg, Bootshaus, der Landekreis mit Bojen.
    const SE = K.SEE;
    k.fillStyle = "#6b5a48";
    k.fillRect(11.5, 36.6, 5.5, 0.9);
    k.fillStyle = "#3d3a3a";
    k.fillRect(8.6, 35.2, 3.4, 3.6);
    k.fillStyle = "#5a4c48";
    k.fillRect(8.8, 35.4, 3, 1.6);
    k.strokeStyle = "rgba(120, 200, 255, 0.45)";
    k.lineWidth = 0.3;
    k.setLineDash([1.2, 0.9]);
    k.beginPath(); k.arc(SE.x, SE.y, SE.r, 0, TAU); k.stroke();
    k.setLineDash([]);

    // Das Dorf: Häuser mit Licht in den Fenstern, eine Kirche.
    const rd = zufallVon(77);
    const haeuser = [];
    STRASSE.forEach((s, si) => {
      for (let i = 0; i < s.length - 1; i += 1) {
        const [ax, ay] = s[i], [bx, by] = s[i + 1];
        const l = Math.hypot(bx - ax, by - ay);
        const n = Math.floor(l / 3.2);
        for (let j = 0; j < n; j += 1) {
          if (rd() < (si === 0 ? 0.25 : 0.62)) continue;
          const t = (j + 0.5) / n;
          const seite = rd() < 0.5 ? -1 : 1;
          const ox = (-(by - ay) / l) * seite * (2 + rd() * 1.2), oy = ((bx - ax) / l) * seite * (2 + rd() * 1.2);
          const x = ax + (bx - ax) * t + ox, y = ay + (by - ay) * t + oy;
          if (Math.hypot(x - HE.x, y - HE.y) < 7.5) continue;
          if (x > 50 && y > 40 && y < 112) continue;
          if (seeTiefe(x, y) > -0.1) continue;
          if (Math.abs(x - 43.5) < 3.2 && y > 100) continue;
          haeuser.push({ x, y, w: Math.atan2(by - ay, bx - ax), gr: 1.4 + rd() * 0.7 });
        }
      }
    });
    haeuser.forEach((H) => {
      k.save();
      k.translate(H.x, H.y);
      k.rotate(H.w);
      k.fillStyle = "rgba(0, 0, 0, 0.45)";
      k.fillRect(-H.gr + 0.3, -0.85 + 0.4, H.gr * 2, 1.7);
      k.fillStyle = "#4a3f3c";
      k.fillRect(-H.gr, -0.85, H.gr * 2, 1.7);
      k.fillStyle = "#6a5650";
      k.fillRect(-H.gr, -0.85, H.gr * 2, 0.85);
      k.strokeStyle = "rgba(255, 255, 255, 0.12)";
      k.lineWidth = 0.1;
      k.beginPath(); k.moveTo(-H.gr, 0); k.lineTo(H.gr, 0); k.stroke();
      k.restore();
    });
    // Kirche
    k.save();
    k.translate(14, 123.5);
    k.rotate(-0.4);
    k.fillStyle = "rgba(0, 0, 0, 0.45)";
    k.fillRect(-2.5, -1.1, 5.6, 2.8);
    k.fillStyle = "#8d8178";
    k.fillRect(-2.8, -1.3, 5, 2.6);
    k.fillStyle = "#a99c92";
    k.fillRect(-2.8, -1.3, 5, 1.3);
    k.fillStyle = "#5a4e48";
    k.fillRect(2.2, -0.7, 1.5, 1.4);
    k.restore();
    k.globalCompositeOperation = "lighter";
    haeuser.forEach((H, i) => {
      if (i % 3 === 2) return;
      const a = 0.55 + ((i * 37) % 10) / 25;
      licht(k, H.x + Math.cos(H.w) * 0.6, H.y + Math.sin(H.w) * 0.6, 1.9, "warm", a);
    });
    STRASSE.forEach((s) => {
      for (let i = 0; i < s.length - 1; i += 1) {
        const [ax, ay] = s[i], [bx, by] = s[i + 1];
        const n = Math.floor(Math.hypot(bx - ax, by - ay) / 6);
        for (let j = 0; j < n; j += 1) {
          const x = ax + ((bx - ax) * (j + 0.5)) / n, y = ay + ((by - ay) * (j + 0.5)) / n;
          if (x > 50 && y > 40 && y < 100) continue;
          licht(k, x, y, 1.5, "warm", 0.35);
        }
      }
    });
    licht(k, 14, 123.5, 3, "warm", 0.4);
    licht(k, 80, 65, 7, "warm", 0.25);
    licht(k, 82, 82, 2.6, "blau", 0.4);
    k.globalCompositeOperation = "source-over";
    k.restore();

    // Der letzte Rest Abendrot über den Bergen im Nordwesten.
    k.save();
    weltTransform(k);
    k.globalCompositeOperation = "lighter";
    const rot = k.createRadialGradient(-10, -10, 0, -10, -10, 95);
    rot.addColorStop(0, "rgba(255, 140, 90, 0.32)");
    rot.addColorStop(0.5, "rgba(200, 90, 110, 0.12)");
    rot.addColorStop(1, "rgba(120, 60, 120, 0)");
    k.fillStyle = rot;
    k.fillRect(-120, -120, 240, 240);
    k.restore();
    // 3) Der Rahmen: am Rand dunkler, oben ein Hauch Nachtblau.
    const vg = k.createRadialGradient(w / 2, h * 0.55, Math.min(w, h) * 0.35, w / 2, h * 0.55, Math.max(w, h) * 0.8);
    vg.addColorStop(0, "rgba(8, 12, 30, 0)");
    vg.addColorStop(1, "rgba(8, 12, 30, 0.55)");
    k.fillStyle = vg;
    k.fillRect(0, 0, w, h);
    // Wo die Flugzeuge umkehren: zarte Ecken am Rand der Welt.
    k.strokeStyle = "rgba(200, 225, 255, 0.28)";
    k.lineWidth = Math.max(1, view.dpr * 1.2);
    const ecke = 6;
    [[0, 0, 1, 1], [K.W, 0, -1, 1], [0, K.H, 1, -1], [K.W, K.H, -1, -1]].forEach(([x, y, sx, sy]) => {
      k.beginPath();
      k.moveTo(SX(x + sx * ecke, y) - ruck.x, SY(x + sx * ecke, y) - ruck.y);
      k.lineTo(SX(x, y) - ruck.x, SY(x, y) - ruck.y);
      k.lineTo(SX(x, y + sy * ecke) - ruck.x, SY(x, y + sy * ecke) - ruck.y);
      k.stroke();
    });
    bg.bild = c;
  }

  // Die Anflugbefeuerung: eine Reihe im Süden der Piste und ein Querbalken.
  const ANFLUG = [];
  for (let y = 104; y <= 124; y += 2.5) ANFLUG.push([62, y]);
  for (let x = 57; x <= 67; x += 2.5) if (x !== 62) ANFLUG.push([x, 114]);

  // --- Die Flugzeuge: von oben, Nase nach +x, in Einheiten.
  function oval(k, x, y, rx, ry) {
    k.beginPath();
    k.ellipse(x, y, rx, ry, 0, 0, TAU);
  }
  function maleFlieger(k, typ, farbe = FARBE[typ], dunkel = DUNKEL[typ]) {
    const rand = "rgba(8, 12, 22, 0.85)";
    k.lineJoin = "round";
    k.lineWidth = 0.22;
    k.strokeStyle = rand;
    const flaeche = (pts) => {
      k.beginPath();
      k.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i += 1) k.lineTo(pts[i][0], pts[i][1]);
      k.closePath();
      k.fill();
      k.stroke();
    };
    const glanz = (x, y, rx, ry) => { k.fillStyle = "rgba(255, 255, 255, 0.35)"; oval(k, x, y, rx, ry); k.fill(); };
    if (typ === "P" || typ === "S") {
      const span = typ === "S" ? 4.4 : 3.9;
      if (typ === "S") {
        k.fillStyle = "#d9dee6";
        [-1.35, 1.35].forEach((y) => { oval(k, 0.4, y, 2.9, 0.38); k.fill(); k.stroke(); });
        k.strokeStyle = "rgba(40, 50, 60, 0.9)";
        k.lineWidth = 0.18;
        k.beginPath(); k.moveTo(0.9, -1.3); k.lineTo(0.9, 1.3); k.moveTo(-0.6, -1.3); k.lineTo(-0.6, 1.3); k.stroke();
        k.strokeStyle = rand;
        k.lineWidth = 0.22;
      }
      k.fillStyle = farbe;
      flaeche([[-3.2, -1.5], [-2.5, -1.5], [-2.2, 0], [-2.5, 1.5], [-3.2, 1.5], [-3.0, 0]]);
      flaeche([[-0.25, -span], [1.15, -span], [1.35, 0], [1.15, span], [-0.25, span], [-0.1, 0]]);
      k.fillStyle = dunkel;
      k.fillRect(0.0, -span + 0.05, 1.1, 0.55);
      k.fillRect(0.0, span - 0.6, 1.1, 0.55);
      k.fillStyle = farbe;
      oval(k, 0, 0, 3.3, 0.66);
      k.fill();
      k.stroke();
      glanz(0.2, -0.2, 2.2, 0.2);
      k.fillStyle = "#1c2a3c";
      oval(k, 1.35, 0, 0.62, 0.42);
      k.fill();
      k.fillStyle = "rgba(170, 220, 255, 0.5)";
      oval(k, 1.5, -0.12, 0.3, 0.14);
      k.fill();
      k.fillStyle = "#c9ced8";
      k.beginPath(); k.arc(3.3, 0, 0.24, 0, TAU); k.fill();
      k.fillStyle = "rgba(230, 236, 245, 0.3)";
      oval(k, 3.45, 0, 0.14, 1.45);
      k.fill();
      k.strokeStyle = dunkel;
      k.lineWidth = 0.28;
      k.beginPath(); k.moveTo(-3.15, 0); k.lineTo(-2.1, 0); k.stroke();
    } else if (typ === "J") {
      k.fillStyle = farbe;
      flaeche([[-2.9, -0.3], [-3.9, -2.0], [-4.35, -2.0], [-3.8, 0], [-4.35, 2.0], [-3.9, 2.0], [-2.9, 0.3]]);
      flaeche([[1.1, -0.55], [-1.3, -4.3], [-2.1, -4.3], [-1.0, -0.55], [-1.0, 0.55], [-2.1, 4.3], [-1.3, 4.3], [1.1, 0.55]]);
      k.fillStyle = "#9aa1ad";
      [-1.9, 1.9].forEach((y) => { oval(k, -0.35, y, 0.75, 0.32); k.fill(); k.stroke(); });
      k.fillStyle = farbe;
      oval(k, -0.1, 0, 3.9, 0.62);
      k.fill();
      k.stroke();
      glanz(0.2, -0.2, 2.8, 0.18);
      k.fillStyle = dunkel;
      k.fillRect(-1.2, -4.25, 0.75, 0.9);
      k.fillRect(-1.2, 3.35, 0.75, 0.9);
      k.fillStyle = "#1c2a3c";
      oval(k, 2.65, 0, 0.7, 0.36);
      k.fill();
      k.fillStyle = "rgba(170, 220, 255, 0.5)";
      oval(k, 2.85, -0.1, 0.32, 0.12);
      k.fill();
    } else {
      // Helikopter: Rumpf, Heckausleger, Kufen; der Rotor dreht im Bild.
      k.strokeStyle = "rgba(30, 36, 44, 0.95)";
      k.lineWidth = 0.28;
      k.beginPath();
      k.moveTo(-1.3, -1.25); k.lineTo(1.7, -1.25);
      k.moveTo(-1.3, 1.25); k.lineTo(1.7, 1.25);
      k.stroke();
      k.strokeStyle = rand;
      k.lineWidth = 0.22;
      k.fillStyle = farbe;
      flaeche([[-1, -0.28], [-4.1, -0.18], [-4.1, 0.18], [-1, 0.28]]);
      flaeche([[-3.7, -0.15], [-4.4, -0.9], [-4.6, -0.9], [-4.2, 0], [-4.6, 0.9], [-4.4, 0.9], [-3.7, 0.15]]);
      oval(k, 0.3, 0, 1.9, 1.15);
      k.fill();
      k.stroke();
      glanz(0, -0.35, 1.2, 0.3);
      k.fillStyle = "#1c2a3c";
      oval(k, 1.25, 0, 0.85, 0.8);
      k.fill();
      k.fillStyle = "rgba(170, 220, 255, 0.45)";
      oval(k, 1.5, -0.3, 0.38, 0.18);
      k.fill();
      k.fillStyle = "rgba(230, 236, 245, 0.07)";
      k.beginPath(); k.arc(0.2, 0, 4.2, 0, TAU); k.fill();
      k.fillStyle = "#30363f";
      k.beginPath(); k.arc(0.2, 0, 0.32, 0, TAU); k.fill();
    }
  }

  const sprites = new Map();
  const SPRITE_E = 11;            // ein Flugzeugbild ist so viele Einheiten gross
  function spriteHolen(typ, schatten = false) {
    const key = `${typ}${schatten ? "s" : ""}`;
    let b = sprites.get(key);
    if (b) return b;
    const m = view.m;
    const n = Math.ceil(SPRITE_E * m);
    if (schatten) {
      const v = spriteHolen(typ);
      b = leinwand(n, n);
      const k = b.getContext("2d");
      k.drawImage(v, 0, 0);
      k.globalCompositeOperation = "source-in";
      k.fillStyle = "rgba(2, 6, 14, 1)";
      k.fillRect(0, 0, n, n);
    } else {
      b = leinwand(n, n);
      const k = b.getContext("2d");
      k.setTransform(m, 0, 0, m, n / 2, n / 2);
      maleFlieger(k, typ);
    }
    sprites.set(key, b);
    return b;
  }

  // Wo die Positionslichter sitzen (links rot, rechts grün), in Einheiten.
  const LICHTER = { P: [0.5, 3.9], S: [0.45, 4.4], J: [-1.7, 4.3], H: [0.3, 1.15] };

  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  const ortTmp = { x: 0, y: 0 };
  function ortVon(F, k) {
    const V = state.vor.get(F.id);
    if (!V || k >= 1) { ortTmp.x = F.x; ortTmp.y = F.y; return ortTmp; }
    ortTmp.x = V.x + (F.x - V.x) * k;
    ortTmp.y = V.y + (F.y - V.y) * k;
    return ortTmp;
  }
  function winkelVon(F) {
    const r = bildRichtung(F.hx, F.hy);
    const ziel = Math.atan2(r.y, r.x);
    let w = state.winkel.get(F.id);
    if (w === undefined) w = ziel;
    let d = ziel - w;
    while (d > Math.PI) d -= TAU;
    while (d < -Math.PI) d += TAU;
    w += d * Math.min(1, state.dt * 12);
    state.winkel.set(F.id, w);
    return w;
  }

  // Die Lichter am Boden, die blinken: Anflug («Kaninchen»), H, Bojen, Turm.
  function zeichneLichter() {
    const t = state.zeit, m = view.m;
    g.globalCompositeOperation = "lighter";
    const reihe = ANFLUG.filter((p) => p[0] === K.PISTE.x).sort((a, b) => b[1] - a[1]);
    const i = Math.floor((t % 0.9) / 0.9 * (reihe.length + 3));
    if (i < reihe.length) {
      const [x, y] = reihe[i];
      const b = glut(GLUT.weiss), r = 2.4 * m;
      g.drawImage(b, SX(x, y) - r, SY(x, y) - r, 2 * r, 2 * r);
    }
    const HE = K.HELI;
    const puls = 0.45 + 0.4 * Math.sin(t * 3.2);
    for (let j = 0; j < 8; j += 1) {
      const a = (j / 8) * TAU, x = HE.x + Math.cos(a) * 4.7, y = HE.y + Math.sin(a) * 4.7;
      g.globalAlpha = puls;
      const b = glut(GLUT.gruen), r = 1.1 * m;
      g.drawImage(b, SX(x, y) - r, SY(x, y) - r, 2 * r, 2 * r);
    }
    const SE = K.SEE;
    for (let j = 0; j < 4; j += 1) {
      const a = (j / 4) * TAU + 0.4, x = SE.x + Math.cos(a) * SE.r, y = SE.y + Math.sin(a) * SE.r;
      const an = ((t * 0.8 + j * 0.25) % 1) < 0.5;
      g.globalAlpha = an ? 0.95 : 0.25;
      const b = glut(GLUT.blau), r = 1.4 * m;
      g.drawImage(b, SX(x, y) - r, SY(x, y) - r, 2 * r, 2 * r);
    }
    g.globalAlpha = (t % 1.6) < 0.12 ? 1 : 0;
    if (g.globalAlpha) {
      const b = glut(GLUT.gruen), r = 3 * m;
      g.drawImage(b, SX(82, 82) - r, SY(82, 82) - r, 2 * r, 2 * r);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    // Bojen
    g.fillStyle = "#ff8f3a";
    for (let j = 0; j < 4; j += 1) {
      const a = (j / 4) * TAU + 0.4, x = SE.x + Math.cos(a) * SE.r, y = SE.y + Math.sin(a) * SE.r;
      g.beginPath();
      g.arc(SX(x, y), SY(x, y), Math.max(1.5, 0.45 * m), 0, TAU);
      g.fill();
    }
  }

  // Der Platz des gefassten Flugzeugs leuchtet.
  function zeichneZonen(S) {
    const F = S.griff >= 0 ? S.F.find((f) => f.id === S.griff) : null;
    if (!F) return;
    const m = view.m, d = view.dpr;
    const puls = 0.5 + 0.5 * Math.sin(state.zeit * 7);
    g.save();
    weltTransform(g, ruck.x, ruck.y);
    g.lineWidth = 0.5;
    if (kern.piste(F.typ)) {
      const T = K.TOR;
      g.fillStyle = `rgba(255, 170, 60, ${0.18 + 0.14 * puls})`;
      g.fillRect(T.x0, T.y0, T.x1 - T.x0, T.y1 - T.y0);
      g.strokeStyle = `rgba(255, 200, 110, ${0.6 + 0.4 * puls})`;
      g.strokeRect(T.x0, T.y0, T.x1 - T.x0, T.y1 - T.y0);
      g.strokeStyle = `rgba(255, 220, 150, ${0.7 + 0.3 * puls})`;
      g.lineWidth = 0.7;
      for (let y = T.y1 - 1.5; y > T.y0 + 1; y -= 3.4) {
        const v = ((state.zeit * 6) % 3.4);
        g.beginPath();
        g.moveTo(K.PISTE.x - 3, y - v + 1.6);
        g.lineTo(K.PISTE.x, y - v - 0.6);
        g.lineTo(K.PISTE.x + 3, y - v + 1.6);
        g.stroke();
      }
    } else {
      const P = F.typ === "H" ? K.HELI : K.SEE;
      g.fillStyle = F.typ === "H" ? `rgba(90, 230, 140, ${0.16 + 0.14 * puls})` : `rgba(100, 190, 255, ${0.16 + 0.14 * puls})`;
      g.strokeStyle = F.typ === "H" ? `rgba(140, 255, 180, ${0.6 + 0.4 * puls})` : `rgba(150, 215, 255, ${0.6 + 0.4 * puls})`;
      g.beginPath();
      g.arc(P.x, P.y, P.r + puls * 0.6, 0, TAU);
      g.fill();
      g.stroke();
    }
    g.restore();
    void m; void d;
  }

  // Die Linien: gestrichelt, wo sie noch frei enden, durchgezogen, wo sie auf dem Platz enden.
  function zeichneWege(S, k) {
    const m = view.m;
    g.lineCap = "round";
    g.lineJoin = "round";
    for (const F of S.F) {
      if (F.land || F.pi >= F.pfad.length) continue;
      const o = ortVon(F, k);
      g.beginPath();
      g.moveTo(SX(o.x, o.y), SY(o.x, o.y));
      for (let i = F.pi; i < F.pfad.length; i += 1) {
        const p = F.pfad[i];
        g.lineTo(SX(p.x, p.y), SY(p.x, p.y));
      }
      if (F.ziel) {
        const b = state.blitz.get(F.id);
        const frisch = b !== undefined ? clamp(1 - (state.zeit - b) / 0.5, 0, 1) : 0;
        g.setLineDash([]);
        g.strokeStyle = "rgba(4, 8, 18, 0.45)";
        g.lineWidth = 0.95 * m + frisch * m;
        g.stroke();
        g.strokeStyle = FARBE[F.typ];
        g.lineWidth = 0.5 * m + frisch * 0.8 * m;
        g.globalAlpha = 0.95;
        g.stroke();
      } else {
        g.setLineDash([0.9 * m, 0.85 * m]);
        g.strokeStyle = "rgba(4, 8, 18, 0.4)";
        g.lineWidth = 0.85 * m;
        g.stroke();
        g.strokeStyle = FARBE[F.typ];
        g.lineWidth = 0.42 * m;
        g.globalAlpha = 0.85;
        g.stroke();
        g.setLineDash([]);
      }
      g.globalAlpha = 1;
      const l = F.pfad[F.pfad.length - 1];
      if (S.griff === F.id) {
        g.fillStyle = "#ffffff";
        g.beginPath();
        g.arc(SX(l.x, l.y), SY(l.x, l.y), 0.6 * m, 0, TAU);
        g.fill();
      } else if (F.ziel) {
        g.strokeStyle = FARBE[F.typ];
        g.lineWidth = 0.35 * m;
        g.beginPath();
        g.arc(SX(l.x, l.y), SY(l.x, l.y), 1.1 * m, 0, TAU);
        g.stroke();
      }
    }
  }

  // Ein Flugzeug im Bild: Schatten, Rumpf, Rotor, Lichter.
  function zeichneEinen(F, o, w, gross, schatten, alpha) {
    const m = view.m;
    const b = spriteHolen(F.typ);
    const c = Math.cos(w) * gross, s = Math.sin(w) * gross;
    const x = SX(o.x, o.y), y = SY(o.x, o.y);
    if (schatten > 0) {
      const sb = spriteHolen(F.typ, true);
      g.globalAlpha = 0.32 * alpha;
      g.setTransform(c, s, -s, c, x + schatten * 1.1 * m, y + schatten * 1.8 * m);
      g.drawImage(sb, -sb.width / 2, -sb.height / 2);
    }
    g.globalAlpha = alpha;
    g.setTransform(c, s, -s, c, x, y);
    g.drawImage(b, -b.width / 2, -b.height / 2);
    if (F.typ === "H") {
      // Der Rotor: zwei Blätter, die sich drehen.
      const a = state.zeit * (F.land ? 18 * (1 - Math.min(1, F.land / 1500) * 0.6) : 26) + F.id;
      g.strokeStyle = "rgba(220, 228, 240, 0.6)";
      g.lineWidth = 0.3 * m;
      g.lineCap = "round";
      g.beginPath();
      for (let i = 0; i < 2; i += 1) {
        const aa = a + (i * Math.PI) / 2;
        const ex = Math.cos(aa) * 4.1 * m, ey = Math.sin(aa) * 4.1 * m;
        g.moveTo(0.2 * m - ex, -ey);
        g.lineTo(0.2 * m + ex, ey);
      }
      g.stroke();
    }
    // Positionslichter, und alle gut zwei Sekunden der Blitz.
    const [lx, ly] = LICHTER[F.typ];
    g.globalCompositeOperation = "lighter";
    const r = 1.1 * m;
    g.globalAlpha = 0.9 * alpha;
    g.drawImage(glut(GLUT.rot), lx * m - r, -ly * m - r, 2 * r, 2 * r);
    g.drawImage(glut(GLUT.gruen), lx * m - r, ly * m - r, 2 * r, 2 * r);
    const blink = ((state.zeit + F.id * 0.37) % 1.3) < 0.07;
    if (blink && !ruhig()) {
      const rb = 2.6 * m;
      g.globalAlpha = alpha;
      g.drawImage(glut(GLUT.weiss), lx * m - rb, -ly * m - rb, 2 * rb, 2 * rb);
      g.drawImage(glut(GLUT.weiss), lx * m - rb, ly * m - rb, 2 * rb, 2 * rb);
    }
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    g.setTransform(1, 0, 0, 1, 0, 0);
  }

  function zeichneFlieger(S, k) {
    // Erst die Gelandeten (am Boden), dann die in der Luft.
    for (const F of S.F) {
      if (!F.land) continue;
      const q = clamp(F.land / K.LANDE_MS[F.typ], 0, 1);
      const o = ortVon(F, k);
      const alpha = q > 0.7 ? 1 - (q - 0.7) / 0.3 : 1;
      zeichneEinen(F, o, winkelVon(F), 1 - 0.18 * Math.min(1, q * 2.5), Math.max(0, 1 - q * 3), alpha);
    }
    for (const F of S.F) {
      if (F.land) continue;
      const o = ortVon(F, k);
      zeichneEinen(F, o, winkelVon(F), 1, 1, 1);
    }
  }

  // Zu nah: ein roter Ring um beide.
  function zeichneWarnung(S, k) {
    if (!S.warn.length && !S.crash) return;
    const m = view.m;
    const puls = 0.5 + 0.5 * Math.sin(state.zeit * 16);
    const ids = new Set(S.warn);
    if (S.crash) { ids.add(S.crash.a); ids.add(S.crash.b); }
    for (const F of S.F) {
      if (!ids.has(F.id) || F.land) continue;
      const o = ortVon(F, k);
      const x = SX(o.x, o.y), y = SY(o.x, o.y);
      g.strokeStyle = `rgba(255, 70, 60, ${0.55 + 0.45 * puls})`;
      g.lineWidth = Math.max(2, 0.5 * m);
      g.beginPath();
      g.arc(x, y, (F.r + 3.2 + puls * 0.6) * m, 0, TAU);
      g.stroke();
    }
  }

  // Wer bald kommt: ein Pfeil am Rand mit dem Flugzeug und einem Ring, der sich füllt.
  function zeichneAnsagen(S) {
    const m = view.m;
    for (const a of S.ansage) {
      const rest = a.t - S.ms;
      const p = clamp(1 - rest / K.ANSAGE_MS, 0, 1);
      const x0 = clamp(a.x, 3.6, K.W - 3.6), y0 = clamp(a.y, 3.6, K.H - 3.6);
      const x = SX(x0, y0), y = SY(x0, y0);
      const r = 3.1 * m;
      const blink = rest < 700 && !ruhig() ? 0.6 + 0.4 * Math.sin(state.zeit * 18) : 1;
      g.fillStyle = "rgba(8, 14, 28, 0.78)";
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
      g.strokeStyle = "rgba(255, 255, 255, 0.2)";
      g.lineWidth = Math.max(1.5, 0.35 * m);
      g.stroke();
      g.strokeStyle = FARBE[a.typ];
      g.globalAlpha = blink;
      g.lineWidth = Math.max(2, 0.55 * m);
      g.beginPath();
      g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + p * TAU);
      g.stroke();
      const d = bildRichtung(a.hx, a.hy);
      const w = Math.atan2(d.y, d.x);
      const b = spriteHolen(a.typ);
      const gr = 0.46;
      g.setTransform(Math.cos(w) * gr, Math.sin(w) * gr, -Math.sin(w) * gr, Math.cos(w) * gr, x, y);
      g.drawImage(b, -b.width / 2, -b.height / 2);
      g.setTransform(1, 0, 0, 1, 0, 0);
      // Der Pfeil zeigt, wohin es fliegt.
      const ax = x + d.x * r * 1.45, ay = y + d.y * r * 1.45;
      g.fillStyle = FARBE[a.typ];
      g.beginPath();
      g.moveTo(ax + d.x * 0.9 * m, ay + d.y * 0.9 * m);
      g.lineTo(ax - d.y * 0.8 * m - d.x * 0.5 * m, ay + d.x * 0.8 * m - d.y * 0.5 * m);
      g.lineTo(ax + d.y * 0.8 * m - d.x * 0.5 * m, ay - d.x * 0.8 * m - d.y * 0.5 * m);
      g.closePath();
      g.fill();
      g.globalAlpha = 1;
    }
  }

  function zeichneTeile() {
    const m = view.m;
    for (const p of state.teile) {
      const q = p.t / p.leben;
      const x = SX(p.x, p.y), y = SY(p.x, p.y), r = Math.max(1, p.r * m);
      if (p.art === "feuer" || p.art === "funke") {
        g.globalCompositeOperation = "lighter";
        g.globalAlpha = (1 - q) * (p.art === "funke" ? 1 : 0.85);
        const b = glut(q < 0.3 ? GLUT.gelb : GLUT.orange);
        const rr = r * (p.art === "funke" ? 1.4 : 2.2 * (1 - q * 0.4));
        g.drawImage(b, x - rr, y - rr, 2 * rr, 2 * rr);
        g.globalCompositeOperation = "source-over";
      } else {
        g.globalAlpha = (1 - q) * (p.art === "rauch" ? 0.55 : 0.4);
        g.fillStyle = p.art === "rauch" ? "#2b2f38" : p.art === "gischt" ? "#d8ecff" : "#c9c4bc";
        g.beginPath();
        g.arc(x, y, r, 0, TAU);
        g.fill();
      }
    }
    g.globalAlpha = 1;
    // Der Blitz beim Zusammenstoss.
    const S = state.S;
    if (S.crash && state.endet) {
      const q = clamp((state.zeit - state.endet) / 0.6, 0, 1);
      if (q < 1) {
        const x = SX(S.crash.x, S.crash.y), y = SY(S.crash.x, S.crash.y);
        g.strokeStyle = `rgba(255, 220, 160, ${1 - q})`;
        g.lineWidth = Math.max(2, (1 - q) * 1.2 * m);
        g.beginPath();
        g.arc(x, y, (3 + q * 18) * m, 0, TAU);
        g.stroke();
      }
    }
  }

  // +1 über dem Platz, wo eins gelandet ist.
  function zeichnePlus() {
    if (!state.plus.length) return;
    const d = view.dpr;
    g.font = `800 ${Math.round(18 * d)}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (const p of state.plus) {
      const q = p.t;
      g.globalAlpha = q < 0.7 ? 1 : 1 - (q - 0.7) / 0.3;
      const x = SX(p.x, p.y), y = SY(p.x, p.y) - (12 + q * 26) * d;
      g.lineWidth = 4 * d;
      g.strokeStyle = "rgba(6, 10, 22, 0.8)";
      g.strokeText("+1", x, y);
      g.fillStyle = p.farbe;
      g.fillText("+1", x, y);
    }
    g.globalAlpha = 1;
  }

  // Für Neue: was gerade zu tun ist.
  function zeichneHilfe(S) {
    if (!state.neuling || state.endet || state.phase !== "spiel") return;
    let text = "";
    if (state.hinweis && state.zeit < state.hinweis.bis) text = state.hinweis.text;
    else if (S.punkte < 1 && S.F.length) text = state.beruehrung ? "Zieh mit dem Finger vom Flugzeug eine Linie auf die Piste" : "Zieh mit der Maus vom Flugzeug eine Linie auf die Piste";
    if (!text) return;
    const d = view.dpr;
    g.font = `700 ${Math.round(14 * d)}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    g.textAlign = "center";
    g.textBaseline = "bottom";
    const x = view.pw / 2;
    const y = view.ph - 14 * d;
    g.lineWidth = 4 * d;
    g.strokeStyle = "rgba(6, 10, 22, 0.85)";
    g.strokeText(text, x, y);
    g.fillStyle = "#ffffff";
    g.fillText(text, x, y);
  }

  function zeichnen() {
    if (!g || !state.S || !view.pw) return;
    const S = state.S;
    const wack = ruhig() ? 0 : state.stoss * state.stoss * 1.1 * view.m;
    ruck.x = wack ? Math.round(Math.sin(state.zeit * 67) * wack) : 0;
    ruck.y = wack ? Math.round(Math.cos(state.zeit * 53) * wack) : 0;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = "source-over";
    if (!bg.bild) hintergrundMalen();
    if (ruck.x || ruck.y) { g.fillStyle = "#0b1220"; g.fillRect(0, 0, view.pw, view.ph); }
    g.drawImage(bg.bild, ruck.x, ruck.y);
    const k = (state.phase === "spiel" || state.phase === "zuschauen") && !state.endet ? clamp(state.rest / K.TAKT_MS, 0, 1) : 1;
    zeichneLichter();
    zeichneZonen(S);
    zeichneWege(S, k);
    zeichneFlieger(S, k);
    zeichneWarnung(S, k);
    zeichneAnsagen(S);
    zeichneTeile();
    zeichnePlus();
    zeichneHilfe(S);
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Lauf mit seinem eigenen Plan: Der Zufall hält die
  // Saat (geist.js, zuschauer), startRun baut damit denselben Plan, und die
  // Flugzeuge fliegen Schritt für Schritt neu – mit dem Finger von damals.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    kulisseAn();
  }

  function zuschauenTakt() {
    const lauf = zuschauer?.lauf;
    const S = state.S;
    if (!lauf?.ort) { zuschauer?.weiter(); return; }
    const t = Math.min(zuschauer.zeit(), lauf.dauer);
    let n = 0;
    while (!state.endet && !S.aus && S.ms + K.TAKT_MS <= t + 1e-6 && n < 200) {
      const o = lauf.ort(S.ms);
      if (o) {
        const c = Math.round(o.c) || 0;
        if (c & K.END) { rundeAus(true); break; }
        state.ein = { d: c & 1, x: Math.round(o.a), y: Math.round(o.b) };
        state.ziel = { a: state.ein.x, b: state.ein.y, c };
      }
      merkeVor(S);
      kern.schritt(S, state.ein);
      nachSchritt(S);
      n += 1;
    }
    state.rest = clamp(t - S.ms, 0, K.TAKT_MS);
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
    shell.setPhase("play");
    fingerLesen();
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
    state.S = kern.neuerLauf(kern.neuerPlan(() => zufall.zahl()));
    state.phase = "bereit";
    state.punkte = 0;
    state.grund = "";
    state.endet = 0;
    state.zeit = 0;
    state.rest = 0;
    state.ein = kern.eingabe({ d: 0, x: 50, y: 70 });
    state.ziel = { a: state.ein.x, b: state.ein.y, c: 0 };
    state.vor.clear();
    state.winkel.clear();
    state.blitz.clear();
    state.teile = [];
    state.plus = [];
    state.stoss = 0;
    state.hinweis = null;
    state.gesehen = new Set();
    state.neuling = !((Number(store.read()?.runs) || 0) >= 3);
    if (state.autopilot) state.autopilot = pilot.pilotNeu(state.autopilotArt || {});
    zeiger.da = false;
    zeiger.frisch = false;
    zeiger.id = null;
    zeiger.wx = 50;
    zeiger.wy = 70;
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    state.beruehrung = Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);
    promptEl = shell.el("p", "cm-prompt flg-prompt", "");
    shell.play.append(promptEl, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    messen();
    promptSetzen();
    nebenbei(0);

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  // Der Satz vor dem Start: die ganze Regel.
  let promptEl = null;
  function promptSetzen() {
    if (!promptEl) return;
    const wie = state.beruehrung ? "Zieh mit dem Finger" : "Zieh mit der Maus (Taste gedrückt)";
    const text = `${wie} eine Linie vom Flugzeug auf seinen Platz – es fliegt sie ab. Orange auf die Piste in Pfeilrichtung, Grün aufs H, Blau auf den See. Kommen sich zwei zu nahe, ist die Runde vorbei. Nur mit Finger oder Maus – tipp aufs Bild, und es geht los.`;
    if (promptEl.textContent !== text) promptEl.textContent = text;
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 250 + ziel * 25);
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

  const dauerText = (ms) => {
    const s = Math.max(0, Math.floor(ms / 1000));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  };

  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulisseAus();
    if (state.phase === "ende") return;
    if (!state.grund) state.grund = "crash";
    state.phase = "ende";
    zeiger.da = false;
    const S = state.S;
    const punkte = S.punkte;
    state.punkte = punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    shell.showResult({
      label: "Deine Landungen",
      points: punkte,
      detail: [
        ...["P", "J", "H", "S"].filter((t) => S.zahl[t]).map((t) => `${S.zahl[t]} ${NAME[t][S.zahl[t] === 1 ? 0 : 1]}`),
        `${dauerText(S.tick * K.TAKT_MS)} im Turm`,
      ].join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Fluglotse",
    area: "geschwindigkeit",
    accent: "#FFB238",
    accentDark: "#a8661a",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "airTraffic", fassung: "f1", zufall, einheit: "Landungen", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "airTraffic", host, art: "tempo", fassung: "f1", alle: true, zufall, uhr: () => (state.S ? state.S.ms : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Finger und Maus: aufsetzen fasst das nächste Flugzeug, ziehen malt seine Linie.
  const imSpiel = () => state.phase === "bereit" || state.phase === "spiel";
  function weltVonClient(cx, cy, touch) {
    const r = canvas?.getBoundingClientRect();
    if (!r) return { x: 50, y: 70 };
    return weltVon((cx - r.left) * view.dpr, (cy - r.top - (touch ? TOUCH_HOCH : 0)) * view.dpr);
  }
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    if (!imSpiel() || zeiger.da) return;
    const touch = event.pointerType !== "mouse";
    zeiger.id = event.pointerId;
    zeiger.da = true;
    zeiger.frisch = true;
    zeiger.touch = touch;
    if (touch && !state.beruehrung) { state.beruehrung = true; promptSetzen(); }
    const w = weltVonClient(event.clientX, event.clientY, touch);
    zeiger.wx = zeiger.dx = w.x;
    zeiger.wy = zeiger.dy = w.y;
    if (state.phase === "bereit" && !shell.live) losGehts();
  });
  window.addEventListener("pointermove", (event) => {
    if (!zeiger.da || event.pointerId !== zeiger.id || !imSpiel()) return;
    const w = weltVonClient(event.clientX, event.clientY, zeiger.touch);
    zeiger.wx = w.x;
    zeiger.wy = w.y;
  });
  const fingerWeg = (event) => {
    if (event.pointerId === zeiger.id) { zeiger.da = false; zeiger.id = null; }
  };
  window.addEventListener("pointerup", fingerWeg);
  window.addEventListener("pointercancel", fingerWeg);
  window.addEventListener("blur", () => { zeiger.da = false; zeiger.id = null; });

  window.addEventListener("resize", () => messen());
  window.addEventListener("orientationchange", () => messen());
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulisseAus(); });

  // Der Plan als Text: die ersten n Flugzeuge – für die Prüfung «dieselbe Welt».
  function kursText(n = 20) {
    const z = (v) => Math.round(v * 10) / 10;
    return state.S.plan.slice(0, n).map((p) => `${p.t}${p.typ}:${p.kand.map((c) => `${z(c.x)},${z(c.y)}`).join("/")}`).join(" ");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappFluglotse = {
    K, kern, state, view, takt, zeichnen, losGehts, kursText, pilot, TOUCH_HOCH,
    get zuschauer() { return zuschauer; },
    bildVon: (x, y) => ({ x: (SX(x, y) - ruck.x) / view.dpr, y: (SY(x, y) - ruck.y) / view.dpr }),
    weltVon: (cssX, cssY) => weltVon(cssX * view.dpr, cssY * view.dpr),
    // Der eingebaute Pilot spielt (true, oder { streu, reakt, tempo, weit, … }) oder der Finger (false).
    autopilot(an) {
      state.autopilotArt = an && typeof an === "object" ? an : {};
      state.autopilot = an ? pilot.pilotNeu(state.autopilotArt) : null;
    },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
