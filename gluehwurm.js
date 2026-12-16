/*
 * gluehwurm.js – Glühwurm.
 * ---------------------------------------------------------------------------
 * Eine Sommernacht am Waldweiher, von oben: Seerosen, Schilf am Ufer, Farn
 * und Gras ringsum, Nebelschwaden, der Mond und die Sterne spiegeln sich im
 * Wasser, und draussen in der Wiese blinken andere Glühwürmchen.
 *
 * Über dem Weiher fliegt ein Glühwurm, immer, und zieht eine Leuchtspur
 * hinter sich her. Links halten (A, Pfeil links, linke Bildhälfte): Er
 * fliegt einen Bogen nach links. Rechts halten: nach rechts. Nichts halten:
 * geradeaus. Er sammelt Lichter – jedes macht die Spur länger; das nächste
 * Licht sieht man schon blass voraus. Fliegt er in die eigene Spur oder ins
 * Schilf am Ufer, erlischt er, und die Runde ist vorbei. Gezählt werden die
 * Lichter.
 *
 * Jedes fünfte Licht ist ein Mondtropfen: Er brennt ein gutes Stück Spur ab
 * – fest alle fünf Lichter, damit man darauf hinfliegen kann. Die Lichter
 * kommen aus der Saat (zufall.js), eins nach dem andern und für alle gleich,
 * ganz gleich, wo einer fliegt: Im Turnier fliegen alle dieselbe Reihe.
 *
 * Am Anfang ist alles ruhig: eine kurze Spur, ein gemächlicher Flug, die
 * ersten drei Lichter immer gleich und nah, danach noch nah und nicht weit
 * vom Kurs. Mit jedem Licht und jeder Sekunde fliegt er schneller, die Spur
 * wird länger, die Lichter liegen weiter und irgendwo im Weiher.
 *
 * Gerechnet wird in festen Schritten (TAKT); wer dieselben Eingaben zur
 * selben Zeit gibt, sieht denselben Flug. Die Gegner (geist.js) fliegen als
 * Lichtpunkte mit (a, b: wo er ist, in Zweitausendsteln des Weiher-Radius;
 * c: 1 links, 2 rechts, 4 erloschen, dazu 8 je Licht), und die besten Läufe
 * lassen sich anschauen (?zuschauen=): mit derselben Saat dieselben Lichter,
 * und die Spur entsteht aus den Orten neu.
 */
(() => {
  "use strict";

  if (document.body.dataset.page !== "gluehwurm") return;

  const host = document.querySelector("#glw-stage");
  const shellApi = window.LernappGameShell;
  const cloudApi = window.LernappGameCloud;
  if (!host || !shellApi) return;

  const kids = () => window.LernappKids || null;
  const klang = () => window.ArcadeKlang || null;
  const ruhig = () => Boolean(kids()?.prefersReducedMotion?.());

  // Der Zufall: nur die Lichter – wo das nächste liegt. Glimmer, Funken
  // und Wellen nehmen Math.random.
  const zufall = window.LernappZufall?.fuer?.("glowWorm") || {
    fest: false, neu() {}, zahl: Math.random,
  };

  // --- Kern: Anfang ---
  // Der Kern: der Weiher, die Lichter, der Glühwurm und seine Spur – ohne
  // Bild und ohne Ton. Gerechnet wird in Weiher-Radien: Die Mitte ist (0, 0),
  // das Ufer liegt bei 1, y zeigt nach unten (wie auf der Leinwand), der Kurs
  // 0 nach rechts und π/2 nach unten.
  function kernBauen(Z = {}) {
    const TAU = Math.PI * 2;
    const K = {
      TAKT: 1 / 240,
      RAND: 0.975,          // weiter hinaus darf die Mitte nicht: dort beginnt das Schilf
      KOPF: 0.022,          // der Glühwurm als Kreis …
      SPUR: 0.012,          // … und die halbe Breite seiner Spur
      DS: 0.008,            // so dicht liegen die Punkte der Spur
      HALS: 0.07,           // so viel Spur gleich hinter ihm zählt nicht (er zieht sie ja hinter sich her)
      FANG: 0.062,          // so nah muss er einem Licht kommen
      X0: 0, Y0: 0.6,       // hier beginnt er …
      KURS0: -Math.PI / 2,  // … und fliegt nach oben
      V0: 0.32,             // Tempo am Anfang (Radien je Sekunde) …
      DV: 0.017,            // … mehr je Licht …
      DVT: 0.0028,          // … und je Sekunde …
      VMAX: 1.12,           // … höchstens
      R0: 0.165,            // der engste Bogen am Anfang …
      DR: 0.0018,           // … weiter je Licht …
      RMAX: 0.22,           // … höchstens
      L0: 0.55,             // die Spur am Anfang …
      DL: 0.2,              // … länger je Licht …
      DLT: 0.008,           // … und je Sekunde
      MOND: 5,              // jedes fünfte Licht ist ein Mondtropfen …
      MOND_KUERZER: 0.6,    // … und brennt so viel Spur ab
      RMAX0: 0.62,          // so weit von der Mitte liegen die ersten Lichter höchstens
      DREH0: 1.75,          // so weit weicht ein frühes Licht von der Richtung ab, aus der man kommt …
      DREH_BIS: 12,         // … ab dem 15. Licht liegt es irgendwo
      G: 0.07,              // Fächer für die Suche nach der Spur
      ...Z,
    };
    const HIT = K.KOPF + K.SPUR;
    const HIT2 = HIT * HIT;
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    const lerp = (a, b, k) => a + (b - a) * k;

    // Wie schnell, wie eng, wie lang – nach Lichtern (n) und Zeit (t).
    const tempo = (n, t) => Math.min(K.VMAX, K.V0 + K.DV * n + K.DVT * t);
    const bogen = (n) => Math.min(K.RMAX, K.R0 + K.DR * n);
    const omega = (n, t) => tempo(n, t) / bogen(n);
    const monde = (n) => Math.floor(n / K.MOND);
    const laenge = (n, t) => Math.max(K.L0, K.L0 + K.DL * n + K.DLT * t - K.MOND_KUERZER * monde(n));
    const istMond = (k) => (k + 1) % K.MOND === 0;   // das fünfte, zehnte, … (k zählt ab 0)

    // -------------------------------------------------------------------------
    // Die Lichter: eins nach dem andern, aus der Saat – für alle gleich, ganz
    // gleich, wo einer fliegt. Die ersten drei liegen immer gleich: geradeaus,
    // dann rechts, dann links. Danach liegt jedes in einem Abstand vom vorigen,
    // der mit der Zeit wächst, und nie zu nah am Ufer.
    // -------------------------------------------------------------------------
    const ANFANG = [[0, 0.12], [0.3, -0.3], [0.04, -0.62]];
    function neueWelt(zahl) {
      return { zahl, lichter: [], ersatz: 0 };
    }
    // Die Spanne eines Lichts: wie weit vom vorigen, wie weit vom Ufer weg.
    function spanne(k) {
      const q = clamp((k - 3) / 27, 0, 1);
      return { dmin: lerp(0.5, 0.75, q), dmax: lerp(0.8, 1.35, q), rmax: lerp(K.RMAX0, 0.86, q), dreh: lerp(K.DREH0, Math.PI, clamp((k - 3) / K.DREH_BIS, 0, 1)) };
    }
    function lichtBei(W, k) {
      while (W.lichter.length <= k) {
        const i = W.lichter.length;
        let x, y;
        if (i < ANFANG.length) [x, y] = ANFANG[i];
        else {
          const v = W.lichter[i - 1];
          const u = W.lichter[i - 2];
          const kommt = Math.atan2(v.y - u.y, v.x - u.x);
          const { dmin, dmax, rmax, dreh } = spanne(i);
          let ok = false;
          for (let versuch = 0; versuch < 40 && !ok; versuch += 1) {
            const a = kommt + (W.zahl() * 2 - 1) * dreh;
            const d = dmin + (dmax - dmin) * W.zahl();
            x = v.x + Math.cos(a) * d;
            y = v.y + Math.sin(a) * d;
            ok = Math.hypot(x, y) <= rmax;
          }
          if (!ok) {
            // Kein Platz gefunden: dann gegenüber, zur Mitte hin.
            W.ersatz += 1;
            const r = Math.hypot(v.x, v.y) || 1;
            x = (-v.x / r) * 0.35;
            y = (-v.y / r) * 0.35;
          }
        }
        W.lichter.push({ k: i, x, y, mond: istMond(i) });
      }
      return W.lichter[k];
    }

    // -------------------------------------------------------------------------
    // Der Lauf
    // -------------------------------------------------------------------------
    function neuerLauf(W) {
      const S = {
        W, x: K.X0, y: K.Y0, kurs: K.KURS0, uhr: 0, s: 0, k: 0, n: 0, punkte: 0, dir: 0,
        aus: false, grund: "", ereignis: [],
        spur: { x: [], y: [], s: [], off: 0, tail: 0, faecher: new Map() },
        letzterPunkt: -1,
      };
      spurPunkt(S);
      return S;
    }

    const fach = (x, y) => (Math.floor(x / K.G) + 64) * 256 + (Math.floor(y / K.G) + 64);
    function spurPunkt(S) {
      const P = S.spur;
      const abs = P.off + P.x.length;
      P.x.push(S.x);
      P.y.push(S.y);
      P.s.push(S.s);
      const f = fach(S.x, S.y);
      const l = P.faecher.get(f);
      if (l) l.push(abs); else P.faecher.set(f, [abs]);
      S.letzterPunkt = S.s;
    }
    // Hinten verglimmt die Spur: alles, was weiter als laenge() hinter ihm liegt.
    function spurKuerzen(S) {
      const P = S.spur;
      const ab = S.s - laenge(S.n, S.uhr);
      const ende = P.off + P.x.length;
      while (P.tail < ende - 1 && P.s[P.tail - P.off] < ab) P.tail += 1;
      if (P.tail - P.off > 4096) {
        const k = P.tail - P.off;
        P.x.splice(0, k);
        P.y.splice(0, k);
        P.s.splice(0, k);
        P.off += k;
      }
    }
    // Der nächste Punkt der Spur bei (x, y), der zählt: nicht älter als ab,
    // nicht jünger als bis (arc length). Gibt das Abstandsquadrat zurück.
    function naechster(S, x, y, ab, bis, max2 = HIT2) {
      const P = S.spur;
      const fx = Math.floor(x / K.G) + 64;
      const fy = Math.floor(y / K.G) + 64;
      let best = max2;
      const tail = Math.max(P.tail, 0);
      for (let i = fx - 1; i <= fx + 1; i += 1) {
        for (let j = fy - 1; j <= fy + 1; j += 1) {
          const l = P.faecher.get(i * 256 + j);
          if (!l) continue;
          while (l.length && l[0] < tail) l.shift();
          for (let m = 0; m < l.length; m += 1) {
            const a = l[m] - P.off;
            const s = P.s[a];
            if (s > bis) break;
            if (s < ab) continue;
            const dx = P.x[a] - x;
            const dy = P.y[a] - y;
            const d2 = dx * dx + dy * dy;
            if (d2 < best) best = d2;
          }
        }
      }
      return best;
    }

    function schritt(S) {
      S.ereignis.length = 0;
      if (S.aus) return;
      const dt = K.TAKT;
      const t = S.uhr;
      S.k += 1;
      const v = tempo(S.n, t);
      S.kurs += (S.dir || 0) * omega(S.n, t) * dt;
      S.x += Math.cos(S.kurs) * v * dt;
      S.y += Math.sin(S.kurs) * v * dt;
      S.s += v * dt;
      S.uhr += dt;
      if (S.s - S.letzterPunkt >= K.DS) spurPunkt(S);
      // Ein Licht?
      const L = lichtBei(S.W, S.n);
      if ((S.x - L.x) ** 2 + (S.y - L.y) ** 2 <= K.FANG * K.FANG) {
        S.n += 1;
        S.punkte = S.n;
        S.ereignis.push({ art: L.mond ? "mond" : "licht", k: L.k, x: L.x, y: L.y });
      }
      spurKuerzen(S);
      // Ins Schilf?
      if (S.x * S.x + S.y * S.y > K.RAND * K.RAND) {
        S.aus = true;
        S.grund = "ufer";
        S.ereignis.push({ art: "aus", grund: "ufer" });
        return;
      }
      // In die eigene Spur?
      if (naechster(S, S.x, S.y, -Infinity, S.s - K.HALS) < HIT2) {
        S.aus = true;
        S.grund = "spur";
        S.ereignis.push({ art: "aus", grund: "spur" });
      }
    }

    // Beim Zuschauen: Er ist jetzt bei (x, y), zur Zeit t, mit n Lichtern.
    // Die Spur dazwischen wird Punkt für Punkt gelegt, die Lichter dazwischen
    // gelten als geholt.
    function folge(S, x, y, t, n) {
      S.ereignis.length = 0;
      const dx = x - S.x;
      const dy = y - S.y;
      const d = Math.hypot(dx, dy);
      if (d > 1e-6) S.kurs = Math.atan2(dy, dx);
      const x0 = S.x, y0 = S.y, s0 = S.s;
      const teile = Math.max(1, Math.ceil(d / K.DS));
      for (let i = 1; i <= teile; i += 1) {
        const k = i / teile;
        S.x = x0 + dx * k;
        S.y = y0 + dy * k;
        S.s = s0 + d * k;
        if (S.s - S.letzterPunkt >= K.DS) spurPunkt(S);
      }
      S.uhr = t;
      while (S.n < n) {
        const L = lichtBei(S.W, S.n);
        S.n += 1;
        S.punkte = S.n;
        S.ereignis.push({ art: L.mond ? "mond" : "licht", k: L.k, x: L.x, y: L.y });
      }
      spurKuerzen(S);
    }

    // -------------------------------------------------------------------------
    // Der Pilot: Er probiert alle 50 ms neun kurze Pläne – erst links,
    // geradeaus oder rechts, dann noch einmal eins davon – und nimmt den
    // ersten Schritt des besten: sicher, nah am Licht, mit Platz danach.
    // -------------------------------------------------------------------------
    const PLAENE = [];
    for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) PLAENE.push([a, b]);
    function probe(S, plan, { t1, t2, dt, vor = 0, vorDir = null }) {
      const n = S.n;
      const L = lichtBei(S.W, n);
      const v = tempo(n, S.uhr);
      const w = omega(n, S.uhr);
      const lang = laenge(n, S.uhr);
      let x = S.x, y = S.y, k = S.kurs, s = S.s, t = 0;
      let frei = 1;
      const ende = vor + t1 + t2;
      while (t < ende) {
        const d = t < vor ? (vorDir ? vorDir(t) : S.dir) : t < vor + t1 ? plan[0] : plan[1];
        k += d * w * dt;
        x += Math.cos(k) * v * dt;
        y += Math.sin(k) * v * dt;
        s += v * dt;
        t += dt;
        const r2 = x * x + y * y;
        if (r2 > K.RAND * K.RAND) return { aus: t };
        const d2 = naechster(S, x, y, s - lang, Math.min(S.s, s - K.HALS), 0.09);
        if (d2 < HIT2 * 1.3) return { aus: t };
        const rand = K.RAND - Math.sqrt(r2);
        frei = Math.min(frei, Math.sqrt(d2) - HIT, rand);
        if ((x - L.x) ** 2 + (y - L.y) ** 2 <= K.FANG * K.FANG * 0.7) return { hat: t, frei, x, y, k };
      }
      return { x, y, k, frei, dist: Math.hypot(L.x - x, L.y - y), s };
    }
    // Wie viel Platz geradeaus vor einem Ort (bis 0.6).
    function platz(S, x, y, k, s) {
      let best = 0;
      for (const da of [-0.5, 0, 0.5]) {
        let l = 0;
        const c = Math.cos(k + da), si = Math.sin(k + da);
        for (; l < 0.6; l += 0.04) {
          const px = x + c * l, py = y + si * l;
          if (px * px + py * py > K.RAND * K.RAND) break;
          if (naechster(S, px, py, s - laenge(S.n, S.uhr) + l, S.s, HIT2 * 1.5) < HIT2 * 1.5) break;
        }
        best = Math.max(best, l);
      }
      return best;
    }
    function pilot(S, o = {}) {
      const t1 = o.t1 ?? 0.22, t2 = o.t2 ?? 0.75, dt = o.dt ?? 1 / 60, vor = o.vor ?? 0, vorDir = o.vorDir || null;
      let best = -Infinity, wahl = 0;
      for (const plan of PLAENE) {
        const r = probe(S, plan, { t1, t2, dt, vor, vorDir });
        let wert;
        if (r.aus !== undefined) wert = -1000 + r.aus * 100;
        else if (r.hat !== undefined) wert = 400 - r.hat * 60 + Math.min(r.frei, 0.15) * 200 + platz(S, r.x, r.y, r.k, S.s) * 60;
        else wert = -r.dist * 60 + Math.min(r.frei, 0.15) * 200 + platz(S, r.x, r.y, r.k, r.s) * 60;
        // Ein leichter Hang zum Geradeausfliegen, damit er nicht zappelt.
        if (plan[0] === 0) wert += 2;
        if (wert > best) { best = wert; wahl = plan[0]; }
      }
      return wahl;
    }

    return {
      K, TAU, HIT, tempo, bogen, omega, laenge, monde, istMond, spanne,
      neueWelt, lichtBei, neuerLauf, schritt, folge, pilot, naechster,
    };
  }
  // --- Kern: Ende ---

  const kern = kernBauen();
  const { K } = kern;
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const lerp = (a, b, k) => a + (b - a) * k;
  const TAU = Math.PI * 2;

  const TOP_COUNT = 5;
  const AUS_MS = 1300;            // so lange sieht man ihn erlöschen, bevor die Tafel kommt
  const PROBE_MS = 33;            // so dicht liegen die Proben (geist.js, TAKT_MS)
  const PILOT_ALLE = 12;          // so oft (in Schritten, 50 ms) entscheidet der Pilot neu
  const ORT = 2000;               // a, b der Aufzeichnung: Zweitausendstel des Radius
  const store = cloudApi
    ? cloudApi.register({ key: "lernapp.gluehwurm", empty: { runs: 0, scores: [] }, merge: cloudApi.mergeScores(TOP_COUNT) })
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
    S: null,                // der Lauf des Kerns: Lichter, Glühwurm, Spur
    punkte: 0,
    grund: "",
    endet: 0,               // die Bildzeit, zu der er erlosch
    dauer: 0,               // die Spielzeit dazu
    zeit: 0,                // die Bildzeit – läuft immer
    rest: 0,
    lenkung: 0,             // was die Finger wollen: -1 links, 0, 1 rechts
    autopilot: false,
    pilotDir: 0,
    neuling: false,
    hinweis: 0,             // welcher Knopf dem Neuling pulsiert (-1, 0, 1)
    hinweisBild: 0,
    schlag: 0,              // der Flügelschlag (Phase)
    lichtSeit: 0,           // seit wann das jetzige Licht das jetzige ist (Bildzeit)
    funken: [],
    wellen: [],
    glut: [],               // Spur, die ein Mondtropfen abgebrannt hat – sie verglimmt
    puls: 0,                // ein Lichtpuls, der die Spur entlangläuft
    aus: null,              // wo und wie er erlosch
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
  let klNacht = null;
  let klSummen = null;
  let knopfLinks = null;
  let knopfRechts = null;
  const finger = [];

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
  function ton(id, o = {}, pause = 50) {
    const ms = performance.now();
    if (ms - (zuletzt.get(id) ?? -1e9) < pause) return;
    zuletzt.set(id, ms);
    klang()?.ton?.(id, o);
  }

  function kulissenAn() {
    if (!klNacht) klNacht = klang()?.kulisse?.("gluehwurm.nacht", { laut: 0.24 }) || null;
    if (!klSummen) klSummen = klang()?.kulisse?.("gluehwurm.summen", { laut: 0.05 }) || null;
  }

  function kulissenAus() {
    klNacht?.stop();
    klNacht = null;
    klSummen?.stop();
    klSummen = null;
  }

  // Je schneller er fliegt, desto lauter summt er.
  function kulissenStellen() {
    if (!klSummen) return;
    const S = state.S;
    const v = S ? (kern.tempo(S.n, S.uhr) - K.V0) / (K.VMAX - K.V0) : 0;
    klSummen.laut(state.endet ? 0 : 0.04 + 0.12 * clamp(v, 0, 1));
    klNacht?.laut(state.endet ? 0.14 : 0.24);
  }

  // Die Töne der Lichter steigen eine Tonleiter hinauf (pentatonisch), nach
  // jedem Mondtropfen von vorn.
  const LEITER = [1, 1.125, 1.25, 1.5, 1.6875];
  const hoeheFuer = (n) => LEITER[(n - 1) % 5] * (1 + Math.min(4, Math.floor((n - 1) / 5)) * 0.06);

  // ---------------------------------------------------------------------------
  // Ereignisse des Kerns: Ton, Bild, Zahl
  // ---------------------------------------------------------------------------
  function ereignisse(S, tailVorher) {
    for (const e of S.ereignis) {
      if (e.art === "licht" || e.art === "mond") lichtGeholt(e, S, tailVorher);
      else if (e.art === "aus") erloeschen();
    }
  }

  function lichtGeholt(e, S, tailVorher) {
    if (S.n > state.punkte) {
      state.punkte = S.n;
      shell.setCount(S.n);
    }
    state.lichtSeit = state.zeit;
    const mond = e.art === "mond";
    if (mond) ton("gluehwurm.mond", { laut: 0.7 }, 0);
    else ton("gluehwurm.licht", { laut: 0.5, hoehe: hoeheFuer(S.n) }, 40);
    kids()?.vibrate?.(mond ? [10, 30, 10] : 6);
    state.wellen.push({ x: e.x, y: e.y, t0: state.zeit, dauer: mond ? 1.6 : 1.1, gross: mond ? 0.34 : 0.2, mond });
    const n = ruhig() ? 4 : mond ? 26 : 12;
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * TAU;
      const v = (mond ? 0.25 : 0.15) + Math.random() * 0.25;
      funke(e.x, e.y, Math.cos(a) * v, Math.sin(a) * v, 0.4 + Math.random() * 0.5, mond ? 2 : 0);
    }
    // Ein Mondtropfen brennt hinten Spur ab: Was weg ist, verglimmt noch kurz.
    if (mond) {
      const P = S.spur;
      const von = Math.max(tailVorher, P.off);
      const bis = Math.min(P.tail, P.off + P.x.length);
      if (bis - von > 1) {
        const pts = [];
        for (let i = von; i < bis; i += 2) pts.push(P.x[i - P.off], P.y[i - P.off]);
        state.glut.push({ pts, t0: state.zeit });
        for (let i = 0; i < pts.length && !ruhig(); i += 16) {
          funke(pts[i], pts[i + 1], (Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.12, 0.5 + Math.random() * 0.6, 1);
        }
      }
    }
  }

  function funke(x, y, vx, vy, leben, art) {
    if (state.funken.length > 220) state.funken.shift();
    state.funken.push({ x, y, vx, vy, t0: state.zeit, leben, art });
  }

  // Er fliegt in die eigene Spur oder ins Schilf: Er erlischt.
  function erloeschen(nurBild = false) {
    if (state.endet) return;
    const S = state.S;
    if (state.phase === "spiel") gegner?.takt(state.punkte, { a: Math.round(S.x * ORT), b: Math.round(S.y * ORT), c: ortC() + 4 });
    state.endet = state.zeit || 1e-3;
    state.dauer = S.uhr;
    state.grund = S.grund || "spur";
    state.aus = { t0: state.zeit, x: S.x, y: S.y, grund: state.grund };
    const n = ruhig() ? 8 : 34;
    for (let i = 0; i < n; i += 1) {
      const a = Math.random() * TAU;
      const v = 0.08 + Math.random() * 0.4;
      funke(S.x, S.y, Math.cos(a) * v, Math.sin(a) * v, 0.5 + Math.random() * 0.9, 3);
    }
    if (state.grund === "ufer") {
      state.wellen.push({ x: S.x * 0.98, y: S.y * 0.98, t0: state.zeit, dauer: 1.4, gross: 0.22, mond: false });
      ton("gluehwurm.ufer", { laut: 0.8 }, 0);
    }
    ton("gluehwurm.spur", { laut: 0.9 }, 0);
    kids()?.vibrate?.([30, 40, 70]);
    if (nurBild) return;
    clearStep();
    stepTimer = window.setTimeout(finish, AUS_MS);
  }

  // Was die Aufzeichnung ausser dem Ort festhält: links (1) oder rechts (2)
  // gehalten, erloschen (4, in erloeschen), und je Licht 8.
  const ortC = () => {
    const S = state.S;
    return (S.dir < 0 ? 1 : S.dir > 0 ? 2 : 0) + 8 * S.n;
  };

  // ---------------------------------------------------------------------------
  // Der Takt
  // ---------------------------------------------------------------------------
  function spielTakt(dt) {
    const S = state.S;
    state.rest += dt;
    while (state.rest >= K.TAKT && !S.aus) {
      state.rest -= K.TAKT;
      if (state.autopilot) {
        if (S.k % PILOT_ALLE === 0) state.pilotDir = kern.pilot(S);
        S.dir = state.pilotDir;
      } else {
        S.dir = state.lenkung;
      }
      const tail = S.spur.tail;
      kern.schritt(S);
      ereignisse(S, tail);
    }
    if (S.aus) state.rest = 0;
  }

  function nebenbei(dt) {
    const S = state.S;
    const fliegt = state.phase !== "bereit" && !state.endet;
    state.schlag += dt * (fliegt ? 34 + 18 * (S ? kern.tempo(S.n, S.uhr) : 0) : 9);
    for (let i = state.funken.length - 1; i >= 0; i -= 1) {
      const f = state.funken[i];
      if (state.zeit - f.t0 > f.leben) { state.funken.splice(i, 1); continue; }
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vx *= Math.exp(-dt * 3);
      f.vy *= Math.exp(-dt * 3);
    }
    for (let i = state.wellen.length - 1; i >= 0; i -= 1) {
      if (state.zeit - state.wellen[i].t0 > state.wellen[i].dauer) state.wellen.splice(i, 1);
    }
    for (let i = state.glut.length - 1; i >= 0; i -= 1) {
      if (state.zeit - state.glut[i].t0 > 0.9) state.glut.splice(i, 1);
    }
    // Ein Lichtpuls läuft alle anderthalb Sekunden vom Kopf die Spur hinab.
    state.puls += dt;
    // Wo er fliegt, stieben ab und zu Fünkchen.
    if (fliegt && S && !ruhig() && Math.random() < dt * 14) {
      funke(S.x - Math.cos(S.kurs) * 0.02, S.y - Math.sin(S.kurs) * 0.02, (Math.random() - 0.5) * 0.06, (Math.random() - 0.5) * 0.06, 0.35 + Math.random() * 0.35, 0);
    }
    glimmerTakt(dt);
    nebelTakt(dt);
  }

  function takt(dt) {
    state.zeit += dt;
    if (state.phase === "zuschauen") zuschauenTakt();
    else if (state.phase === "spiel" && !state.endet) spielTakt(dt);
    // Während er erlischt, läuft die Uhr weiter: So sieht man es beim
    // Zuschauen so lange wie damals, bevor die Tafel kommt.
    else if (state.phase === "spiel") state.S.uhr += dt;
    nebenbei(dt);
    hinweisStellen();
    kulissenStellen();
    const zeigt = state.phase === "zuschauen" ? 0 : state.lenkung;
    knopfLinks?.classList.toggle("ist-an", zeigt < 0);
    knopfRechts?.classList.toggle("ist-an", zeigt > 0);
    knopfLinks?.classList.toggle("ist-hinweis", state.hinweis < 0);
    knopfRechts?.classList.toggle("ist-hinweis", state.hinweis > 0);
    if (state.phase === "spiel" && !state.endet) {
      const S = state.S;
      gegner?.takt(state.punkte, { a: Math.round(S.x * ORT), b: Math.round(S.y * ORT), c: ortC() });
    }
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
  // Der Hinweis: Wer noch kaum gespielt hat, sieht in den ersten Sekunden
  // den Knopf pulsieren, der zum nächsten Licht führt.
  // ---------------------------------------------------------------------------
  function hinweisStellen() {
    if (!state.neuling || state.phase !== "spiel" || state.endet || state.autopilot || state.S.uhr > 16) {
      state.hinweis = 0;
      return;
    }
    // Nicht jedes Bild: Der Pilot rechnet ein paar Pläne durch.
    if (state.zeit - state.hinweisBild < 0.1) return;
    state.hinweisBild = state.zeit;
    state.hinweis = kern.pilot(state.S);
  }

  // ---------------------------------------------------------------------------
  // Die Fläche
  // ---------------------------------------------------------------------------
  // Der Weiher liegt in der Mitte des freien Bildes, rund, ganz zu sehen; was
  // darum herum noch Platz hat, ist Ufer und Wiese. Hochkant bleibt unten
  // Platz für die Knöpfe.
  const view = { dpr: 1, cssW: 0, cssH: 0, frei: 0, W: 0, H: 0, cx: 0, cy: 0, E: 80 };
  const bild = (x, y) => ({ x: view.cx + x * view.E, y: view.cy + y * view.E });

  function buildPlatz() {
    const platz = shell.el("div", "glw-platz");
    feld = shell.el("div", "glw-feld");
    canvas = document.createElement("canvas");
    canvas.className = "glw-canvas";
    canvas.setAttribute("aria-hidden", "true");
    feld.append(canvas);
    g = canvas.getContext("2d");
    // Die zwei Knöpfe: unten links ein Bogen nach links, unten rechts einer
    // nach rechts. Gehalten wird die ganze Hälfte des Bildes; die Knöpfe
    // zeigen nur, wo.
    const tipp = shell.el("div", "glw-tipp");
    tipp.setAttribute("aria-hidden", "true");
    knopfLinks = shell.el("span", "glw-knopf glw-knopf-links");
    knopfRechts = shell.el("span", "glw-knopf glw-knopf-rechts");
    knopfLinks.append(knopfZeichen(-1));
    knopfRechts.append(knopfZeichen(1));
    tipp.append(knopfLinks, knopfRechts);
    feld.append(tipp);
    platz.append(feld);
    return platz;
  }

  // Ein Pfeil, der nach links (-1) oder rechts (1) abbiegt.
  function knopfZeichen(r) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const pfad = (d) => {
      const p = document.createElementNS(ns, "path");
      p.setAttribute("d", d);
      p.setAttribute("fill", "none");
      p.setAttribute("stroke", "currentColor");
      p.setAttribute("stroke-width", "2.2");
      p.setAttribute("stroke-linecap", "round");
      p.setAttribute("stroke-linejoin", "round");
      svg.append(p);
    };
    if (r < 0) {
      pfad("M15 20V13A5 5 0 0 0 10 8H5");
      pfad("M8.5 4.5L5 8l3.5 3.5");
    } else {
      pfad("M9 20V13A5 5 0 0 1 14 8H19");
      pfad("M15.5 4.5L19 8l-3.5 3.5");
    }
    return svg;
  }

  let hintergrund = null;
  let sprites = null;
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
    view.W = Math.round(cssW * dpr);
    view.H = Math.round(cssH * dpr);
    const hochkant = cssH >= cssW * 1.15;
    const unten = hochkant ? Math.min(cssH * 0.1, 76) : 0;
    const hoch = cssH - frei - unten;
    const halb = Math.min(cssW, hoch) / 2;
    // Der Weiher (Radius 1) und ein Saum Schilf.
    view.E = (halb / 1.07) * dpr;
    view.cx = (cssW / 2) * dpr;
    view.cy = (frei + hoch / 2) * dpr;
    if (canvas.width !== view.W) canvas.width = view.W;
    if (canvas.height !== view.H) canvas.height = view.H;
    hintergrund = null;
    sprites = null;
    glimmer.length = 0;
    nebel.length = 0;
  }

  // ---------------------------------------------------------------------------
  // Farben und Vorgemaltes
  // ---------------------------------------------------------------------------
  const rgb = (c, a = 1) => (a >= 1 ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`);
  const GLUEH = [196, 255, 92];           // das Licht des Glühwurms
  const GLUEH_HELL = [238, 255, 176];
  const GOLD = [255, 226, 140];           // die Lichter
  const MOND = [200, 222, 255];           // die Mondtropfen
  const GLUT = [255, 150, 70];            // abgebrannte Spur

  // Ein fester Würfel für das Vorgemalte: Es sieht bei jedem Laden gleich aus.
  const wuerfel = (saat) => {
    let a = saat >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  // Ein Schein: ein runder Verlauf, einmal gemalt, dann nur noch aufgelegt.
  function schein(farbe, r, kern0 = 0.12) {
    const c = document.createElement("canvas");
    const d = Math.max(4, Math.ceil(r * 2));
    c.width = d;
    c.height = d;
    const h = c.getContext("2d");
    const gr = h.createRadialGradient(d / 2, d / 2, 0, d / 2, d / 2, d / 2);
    gr.addColorStop(0, rgb(farbe, 1));
    gr.addColorStop(kern0, rgb(farbe, 0.7));
    gr.addColorStop(0.35, rgb(farbe, 0.22));
    gr.addColorStop(0.7, rgb(farbe, 0.06));
    gr.addColorStop(1, rgb(farbe, 0));
    h.fillStyle = gr;
    h.fillRect(0, 0, d, d);
    return c;
  }

  // Eine Nebelschwade: ein weicher, flacher Fleck.
  function schwade(breit, hoch) {
    const c = document.createElement("canvas");
    c.width = Math.max(4, Math.ceil(breit));
    c.height = Math.max(4, Math.ceil(hoch));
    const h = c.getContext("2d");
    h.translate(c.width / 2, c.height / 2);
    h.scale(1, hoch / breit);
    const gr = h.createRadialGradient(0, 0, 0, 0, 0, breit / 2);
    gr.addColorStop(0, "rgba(205,220,240,0.5)");
    gr.addColorStop(0.5, "rgba(205,220,240,0.22)");
    gr.addColorStop(1, "rgba(205,220,240,0)");
    h.fillStyle = gr;
    h.beginPath();
    h.arc(0, 0, breit / 2, 0, TAU);
    h.fill();
    return c;
  }

  function spritesMalen() {
    const E = view.E;
    return {
      wurm: schein(GLUEH, E * 0.16),
      wurmKern: schein(GLUEH_HELL, E * 0.05, 0.3),
      licht: schein(GOLD, E * 0.13),
      mond: schein(MOND, E * 0.2),
      klein: schein(GLUEH, E * 0.045, 0.25),
      glimm: schein([214, 255, 120], E * 0.06, 0.2),
      glut: schein(GLUT, E * 0.05, 0.25),
      blitz: schein([255, 250, 220], E * 0.5, 0.05),
      nebel: [schwade(E * 1.1, E * 0.32), schwade(E * 0.8, E * 0.26), schwade(E * 1.4, E * 0.4)],
    };
  }

  // ---------------------------------------------------------------------------
  // Der Hintergrund: Wiese, Farn, Steine, der Weiher mit Mond, Sternen und
  // Seerosen, das Schilf am Ufer – einmal gemalt (in voller Auflösung), dann
  // nur noch aufgelegt.
  // ---------------------------------------------------------------------------
  const MOND_ORT = { x: -0.36, y: -0.4, r: 0.1 };

  function hintergrundMalen() {
    const c = document.createElement("canvas");
    c.width = view.W;
    c.height = view.H;
    const h = c.getContext("2d");
    const E = view.E;
    const cx = view.cx;
    const cy = view.cy;
    const z = wuerfel(20261216);
    const W = view.W;
    const H = view.H;
    const P = (x, y) => [cx + x * E, cy + y * E];

    // Die Wiese: dunkel, zum Weiher hin vom Mond ein wenig erhellt.
    let gr = h.createRadialGradient(cx, cy, E * 0.95, cx, cy, Math.max(W, H) * 0.8);
    gr.addColorStop(0, "#16301f");
    gr.addColorStop(0.35, "#0d1f15");
    gr.addColorStop(1, "#040b07");
    h.fillStyle = gr;
    h.fillRect(0, 0, W, H);

    // Moos und Erde: weiche Flecken.
    for (let i = 0; i < 60; i += 1) {
      const x = z() * W;
      const y = z() * H;
      const r = (0.08 + z() * 0.22) * E;
      const hell = z();
      const fl = h.createRadialGradient(x, y, 0, x, y, r);
      fl.addColorStop(0, hell > 0.5 ? "rgba(40,70,44,0.35)" : "rgba(8,16,10,0.45)");
      fl.addColorStop(1, "rgba(0,0,0,0)");
      h.fillStyle = fl;
      h.fillRect(x - r, y - r, r * 2, r * 2);
    }

    // Grasbüschel, von oben: Halme strahlen aus einem Punkt.
    const aussen = (x, y) => Math.hypot(x - cx, y - cy) / E;
    const flaeche = (W * H) / (E * E);
    const bueschel = Math.min(1400, Math.round(flaeche * 70));
    h.lineCap = "round";
    for (let i = 0; i < bueschel; i += 1) {
      const x = z() * W;
      const y = z() * H;
      if (aussen(x, y) < 1.12) continue;
      const halme = 4 + Math.floor(z() * 5);
      const gross = (0.03 + z() * 0.04) * E;
      const hell = z();
      for (let j = 0; j < halme; j += 1) {
        const a = z() * TAU;
        const l = gross * (0.5 + z() * 0.6);
        const k = 0.3 + z() * 0.4;
        const mond = Math.cos(a + 2.3) > 0.4 && hell > 0.6;
        h.strokeStyle = mond ? "rgba(122,168,130,0.5)" : `rgba(${18 + hell * 26 | 0},${44 + hell * 40 | 0},${28 + hell * 22 | 0},0.85)`;
        h.lineWidth = Math.max(1, E * 0.006);
        h.beginPath();
        h.moveTo(x, y);
        h.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + Math.cos(a + 1.57) * l * k * 0.3, y + Math.sin(a) * l * 0.5 + Math.sin(a + 1.57) * l * k * 0.3, x + Math.cos(a) * l, y + Math.sin(a) * l);
        h.stroke();
      }
    }

    // Farne, von oben: ein Kranz aus Wedeln mit Fiederblättchen.
    const farn = (x, y, gross, dreh) => {
      const wedel = 6 + Math.floor(z() * 3);
      for (let w = 0; w < wedel; w += 1) {
        const a = dreh + (w / wedel) * TAU + (z() - 0.5) * 0.4;
        const l = gross * (0.75 + z() * 0.35);
        const bieg = (z() - 0.5) * 0.6;
        const schritte = 14;
        let px = x;
        let py = y;
        let pa = a;
        for (let s = 0; s < schritte; s += 1) {
          const k = s / schritte;
          const nx = px + Math.cos(pa) * (l / schritte);
          const ny = py + Math.sin(pa) * (l / schritte);
          pa += bieg / schritte;
          const blatt = l * 0.2 * Math.sin(Math.PI * (0.15 + k * 0.85)) * (1 - k * 0.5);
          for (const seite of [-1, 1]) {
            const ba = pa + seite * 1.05;
            const lichtseite = Math.cos(ba + 2.3) > 0.3;
            h.fillStyle = lichtseite ? "rgba(58,104,66,0.92)" : "rgba(26,58,34,0.95)";
            h.beginPath();
            h.moveTo(nx, ny);
            h.quadraticCurveTo(nx + Math.cos(ba - seite * 0.35) * blatt * 0.6, ny + Math.sin(ba - seite * 0.35) * blatt * 0.6, nx + Math.cos(ba) * blatt, ny + Math.sin(ba) * blatt);
            h.quadraticCurveTo(nx + Math.cos(ba + seite * 0.5) * blatt * 0.5, ny + Math.sin(ba + seite * 0.5) * blatt * 0.5, nx, ny);
            h.fill();
          }
          h.strokeStyle = "rgba(70,110,70,0.8)";
          h.lineWidth = Math.max(1, E * 0.004);
          h.beginPath();
          h.moveTo(px, py);
          h.lineTo(nx, ny);
          h.stroke();
          px = nx;
          py = ny;
        }
      }
    };
    let farne = 0;
    for (let i = 0; i < 80 && farne < 12; i += 1) {
      const x = z() * W;
      const y = z() * H;
      if (aussen(x, y) < 1.3) continue;
      farn(x, y, (0.16 + z() * 0.12) * E, z() * TAU);
      farne += 1;
    }

    // Steine am Ufer, rund geschliffen, oben links vom Mond beschienen.
    for (let i = 0; i < 9; i += 1) {
      const a = z() * TAU;
      const r = 1.09 + z() * 0.12;
      const [x, y] = P(Math.cos(a) * r, Math.sin(a) * r);
      const rx = (0.03 + z() * 0.035) * E;
      const ry = rx * (0.6 + z() * 0.3);
      const dreh = z() * Math.PI;
      h.save();
      h.translate(x, y);
      h.rotate(dreh);
      h.fillStyle = "rgba(0,0,0,0.35)";
      h.beginPath();
      h.ellipse(rx * 0.15, ry * 0.25, rx, ry, 0, 0, TAU);
      h.fill();
      const sg = h.createLinearGradient(-rx, -ry, rx, ry);
      sg.addColorStop(0, "#6b7a80");
      sg.addColorStop(0.5, "#333d42");
      sg.addColorStop(1, "#181e21");
      h.fillStyle = sg;
      h.beginPath();
      h.ellipse(0, 0, rx, ry, 0, 0, TAU);
      h.fill();
      h.restore();
    }

    // Der Weiher.
    h.save();
    h.beginPath();
    h.arc(cx, cy, E, 0, TAU);
    h.clip();
    gr = h.createRadialGradient(cx + MOND_ORT.x * E, cy + MOND_ORT.y * E, E * 0.05, cx, cy, E * 1.05);
    gr.addColorStop(0, "#1d3d5c");
    gr.addColorStop(0.45, "#0e2337");
    gr.addColorStop(1, "#050c16");
    h.fillStyle = gr;
    h.fillRect(cx - E, cy - E, E * 2, E * 2);

    // Gespiegelte Sterne.
    for (let i = 0; i < 110; i += 1) {
      const a = z() * TAU;
      const r = Math.sqrt(z()) * 0.97;
      const [x, y] = P(Math.cos(a) * r, Math.sin(a) * r);
      const gross = z();
      h.fillStyle = `rgba(215,228,255,${0.25 + gross * 0.45})`;
      h.beginPath();
      h.arc(x, y, Math.max(0.6, E * (0.002 + gross * 0.003)), 0, TAU);
      h.fill();
    }

    // Der gespiegelte Mond: ein Schein, darin die Scheibe, von kleinen
    // Wellen in Streifen zerlegt.
    const [mx, my] = P(MOND_ORT.x, MOND_ORT.y);
    const mr = MOND_ORT.r * E;
    gr = h.createRadialGradient(mx, my, 0, mx, my, mr * 5);
    gr.addColorStop(0, "rgba(210,226,255,0.35)");
    gr.addColorStop(0.3, "rgba(170,196,240,0.12)");
    gr.addColorStop(1, "rgba(150,180,230,0)");
    h.fillStyle = gr;
    h.fillRect(mx - mr * 5, my - mr * 5, mr * 10, mr * 10);
    const dg = h.createRadialGradient(mx - mr * 0.25, my - mr * 0.25, 0, mx, my, mr);
    dg.addColorStop(0, "rgba(252,253,255,0.97)");
    dg.addColorStop(0.75, "rgba(226,236,255,0.92)");
    dg.addColorStop(1, "rgba(196,214,250,0.55)");
    h.fillStyle = dg;
    h.beginPath();
    h.ellipse(mx, my, mr * 1.04, mr, 0, 0, TAU);
    h.fill();
    // Die Meere des Mondes, blass.
    h.fillStyle = "rgba(150,168,206,0.22)";
    for (const [dx, dy, r] of [[-0.3, -0.2, 0.32], [0.25, 0.1, 0.26], [-0.05, 0.4, 0.2], [0.35, -0.35, 0.14]]) {
      h.beginPath();
      h.arc(mx + dx * mr, my + dy * mr, r * mr, 0, TAU);
      h.fill();
    }
    // Kleine Wellen schneiden durch die Scheibe …
    h.fillStyle = "rgba(18,44,70,0.6)";
    for (let k = 0; k < 5; k += 1) {
      const y = my + mr * (-0.62 + k * 0.31 + (z() - 0.5) * 0.06);
      h.beginPath();
      h.ellipse(mx + (z() - 0.5) * mr * 0.4, y, mr * (0.55 + z() * 0.5), Math.max(0.7, mr * 0.035), 0, 0, TAU);
      h.fill();
    }
    // … und tragen Splitter des Lichts zur Seite.
    for (let k = 0; k < 10; k += 1) {
      const seite = k % 2 ? 1 : -1;
      const x = mx + seite * mr * (1.05 + z() * 0.6);
      const y = my + (z() - 0.5) * mr * 1.6;
      h.fillStyle = `rgba(226,236,255,${0.3 + z() * 0.35})`;
      h.beginPath();
      h.ellipse(x, y, mr * (0.1 + z() * 0.25), Math.max(0.7, mr * 0.04), 0, 0, TAU);
      h.fill();
    }
    // Glitzerspur unter dem Mond: Streifen, die nach unten weiter auseinanderfallen.
    for (let k = 0; k < 26; k += 1) {
      const y = my + mr * (1.2 + k * 0.32 + z() * 0.2);
      const breit = mr * (0.25 + z() * 0.6) * (1 - k / 34);
      const x = mx + (z() - 0.5) * mr * (0.4 + k * 0.08);
      h.fillStyle = `rgba(200,218,250,${0.32 * (1 - k / 28)})`;
      h.beginPath();
      h.ellipse(x, y, breit, Math.max(0.7, mr * 0.04), 0, 0, TAU);
      h.fill();
    }

    // Seerosenblätter am Rand, mit Kerbe und Adern; auf einem blüht eine.
    const blaetter = [];
    for (let i = 0; i < 40 && blaetter.length < 9; i += 1) {
      const a = z() * TAU;
      const r = 0.66 + z() * 0.26;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (Math.hypot(x - MOND_ORT.x, y - MOND_ORT.y) < 0.3) continue;
      if (Math.hypot(x - K.X0, y - K.Y0) < 0.2) continue;
      if (blaetter.some((b) => Math.hypot(b.x - x, b.y - y) < 0.16)) continue;
      blaetter.push({ x, y, r: 0.045 + z() * 0.04, dreh: z() * TAU });
    }
    blaetter.forEach((b, i) => {
      const [x, y] = P(b.x, b.y);
      const r = b.r * E;
      h.save();
      h.translate(x, y);
      h.rotate(b.dreh);
      h.fillStyle = "rgba(0,0,0,0.3)";
      h.beginPath();
      h.arc(r * 0.12, r * 0.18, r, 0.2, TAU - 0.2);
      h.lineTo(r * 0.12, r * 0.18);
      h.fill();
      const lg = h.createRadialGradient(-r * 0.3, -r * 0.3, 0, 0, 0, r);
      lg.addColorStop(0, "#3d6b3a");
      lg.addColorStop(1, "#173419");
      h.fillStyle = lg;
      h.beginPath();
      h.arc(0, 0, r, 0.22, TAU - 0.22);
      h.lineTo(0, 0);
      h.closePath();
      h.fill();
      h.strokeStyle = "rgba(110,150,100,0.35)";
      h.lineWidth = Math.max(0.7, E * 0.0025);
      for (let a = 0.6; a < TAU - 0.4; a += 0.62) {
        h.beginPath();
        h.moveTo(0, 0);
        h.lineTo(Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85);
        h.stroke();
      }
      h.restore();
      if (i === 2) {
        // Eine Seerose: Blütenblätter in zwei Kränzen, innen gelb.
        const br = r * 0.7;
        for (let kranz = 0; kranz < 2; kranz += 1) {
          const n = kranz ? 7 : 9;
          for (let j = 0; j < n; j += 1) {
            const a = (j / n) * TAU + kranz * 0.3;
            const l = br * (kranz ? 0.65 : 1);
            h.fillStyle = kranz ? "rgba(255,236,244,0.95)" : "rgba(236,196,214,0.9)";
            h.beginPath();
            h.ellipse(x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5, l * 0.5, l * 0.2, a, 0, TAU);
            h.fill();
          }
        }
        h.fillStyle = "#f4d26a";
        h.beginPath();
        h.arc(x, y, br * 0.18, 0, TAU);
        h.fill();
      }
    });

    // Zum Ufer hin wird das Wasser dunkel.
    gr = h.createRadialGradient(cx, cy, E * 0.82, cx, cy, E);
    gr.addColorStop(0, "rgba(2,6,10,0)");
    gr.addColorStop(1, "rgba(2,6,10,0.55)");
    h.fillStyle = gr;
    h.fillRect(cx - E, cy - E, E * 2, E * 2);
    h.restore();

    // Der Uferrand: ein feiner heller Saum, wo das Wasser ans Schilf stösst.
    h.strokeStyle = "rgba(150,190,220,0.22)";
    h.lineWidth = Math.max(1, E * 0.006);
    h.beginPath();
    h.arc(cx, cy, E * 0.995, 0, TAU);
    h.stroke();

    // Das Schilf: Halme, die vom Ufer nach aussen stehen, im Mondlicht mit
    // hellen Spitzen; dazwischen Rohrkolben.
    const halme = Math.round(Math.min(900, 2 * Math.PI * E / 1.6));
    for (let i = 0; i < halme; i += 1) {
      const a = (i / halme) * TAU + (z() - 0.5) * 0.02;
      const r0 = 0.985 + z() * 0.03;
      const l = 0.05 + z() * 0.1;
      const kipp = (z() - 0.5) * 0.5;
      const [x0, y0] = P(Math.cos(a) * r0, Math.sin(a) * r0);
      const [x1, y1] = P(Math.cos(a + kipp * 0.06) * (r0 + l), Math.sin(a + kipp * 0.06) * (r0 + l));
      const hell = z();
      const mond = Math.cos(a - Math.atan2(MOND_ORT.y, MOND_ORT.x)) > 0.2;
      h.strokeStyle = `rgba(${18 + hell * 30 | 0},${40 + hell * 40 | 0},${24 + hell * 20 | 0},0.95)`;
      h.lineWidth = Math.max(1, E * (0.005 + z() * 0.004));
      h.beginPath();
      h.moveTo(x0, y0);
      h.lineTo(x1, y1);
      h.stroke();
      if (mond && hell > 0.55) {
        h.strokeStyle = "rgba(150,196,160,0.5)";
        h.lineWidth = Math.max(0.8, E * 0.003);
        h.beginPath();
        h.moveTo(lerp(x0, x1, 0.6), lerp(y0, y1, 0.6));
        h.lineTo(x1, y1);
        h.stroke();
      }
    }
    for (let i = 0; i < 26; i += 1) {
      const a = z() * TAU;
      const r = 1.05 + z() * 0.08;
      const [x, y] = P(Math.cos(a) * r, Math.sin(a) * r);
      const l = (0.022 + z() * 0.012) * E;
      h.save();
      h.translate(x, y);
      h.rotate(a + (z() - 0.5) * 0.8);
      h.fillStyle = "rgba(0,0,0,0.35)";
      h.beginPath();
      h.ellipse(l * 0.3, l * 0.15, l, l * 0.32, 0, 0, TAU);
      h.fill();
      h.fillStyle = "#4a2f1c";
      h.beginPath();
      h.ellipse(0, 0, l, l * 0.3, 0, 0, TAU);
      h.fill();
      h.fillStyle = "rgba(170,130,90,0.45)";
      h.beginPath();
      h.ellipse(-l * 0.2, -l * 0.1, l * 0.6, l * 0.1, 0, 0, TAU);
      h.fill();
      h.restore();
    }

    // Die Ränder des Bildes im Dunkel.
    gr = h.createRadialGradient(cx, cy, Math.min(W, H) * 0.45, cx, cy, Math.hypot(W, H) * 0.6);
    gr.addColorStop(0, "rgba(0,0,0,0)");
    gr.addColorStop(1, "rgba(0,0,0,0.55)");
    h.fillStyle = gr;
    h.fillRect(0, 0, W, H);
    return c;
  }

  // ---------------------------------------------------------------------------
  // Was sich bewegt, ohne zu zählen: Glühwürmchen in der Wiese, Nebel
  // ---------------------------------------------------------------------------
  const glimmer = [];
  const nebel = [];
  function glimmerTakt(dt) {
    if (!view.E) return;
    const xs = view.cx / view.E;
    const xe = (view.W - view.cx) / view.E;
    const ys = view.cy / view.E;
    const ye = (view.H - view.cy) / view.E;
    if (!glimmer.length) {
      const soll = ruhig() ? 8 : 30;
      for (let i = 0; i < soll * 6 && glimmer.length < soll; i += 1) {
        const x = -xs + Math.random() * (xs + xe);
        const y = -ys + Math.random() * (ys + ye);
        if (Math.hypot(x, y) < 1.12) continue;
        glimmer.push({ x, y, x0: x, y0: y, ph: Math.random() * TAU, f: 0.4 + Math.random() * 0.7, w: Math.random() * TAU, gross: 0.6 + Math.random() * 0.6 });
      }
    }
    for (const p of glimmer) {
      p.w += dt * 0.6 * (p.f - 0.3);
      p.x = p.x0 + Math.sin(p.w) * 0.05;
      p.y = p.y0 + Math.cos(p.w * 1.3) * 0.04;
      p.ph += dt * p.f * 2;
    }
  }

  function nebelTakt(dt) {
    if (!view.E || ruhig()) return;
    if (!nebel.length) {
      for (let i = 0; i < 3; i += 1) nebel.push({ x: -1.2 + i * 1.1, y: -0.5 + i * 0.45, v: 0.02 + i * 0.008, art: i });
    }
    for (const n of nebel) {
      n.x += n.v * dt;
      if (n.x > 1.7) n.x = -1.7;
    }
  }

  // ---------------------------------------------------------------------------
  // Zeichnen
  // ---------------------------------------------------------------------------
  function zeichneGlitzer() {
    // Auf dem gespiegelten Mond zittern ein paar helle Striche.
    const [mx, my] = [view.cx + MOND_ORT.x * view.E, view.cy + MOND_ORT.y * view.E];
    const mr = MOND_ORT.r * view.E;
    const t = state.zeit;
    g.fillStyle = "rgba(240,246,255,0.55)";
    for (let k = 0; k < 7; k += 1) {
      const a = Math.sin(t * (1.3 + k * 0.37) + k * 2.1);
      if (a < 0.2) continue;
      const y = my + mr * (-0.8 + k * 0.45 + Math.sin(t * 0.7 + k) * 0.08);
      const x = mx + Math.sin(t * 0.9 + k * 1.7) * mr * 0.5;
      g.globalAlpha = (a - 0.2) * 0.9;
      g.fillRect(x - mr * 0.35, y, mr * 0.7, Math.max(1, mr * 0.05));
    }
    g.globalAlpha = 1;
  }

  function zeichneNebel() {
    if (!sprites || !nebel.length) return;
    for (const n of nebel) {
      const sp = sprites.nebel[n.art];
      const p = bild(n.x, n.y);
      g.globalAlpha = 0.45;
      g.drawImage(sp, p.x - sp.width / 2, p.y - sp.height / 2);
    }
    g.globalAlpha = 1;
  }

  function zeichneWellen() {
    const E = view.E;
    for (const w of state.wellen) {
      const k = (state.zeit - w.t0) / w.dauer;
      if (k < 0 || k > 1) continue;
      const p = bild(w.x, w.y);
      for (let j = 0; j < 2; j += 1) {
        const kj = k - j * 0.18;
        if (kj <= 0) continue;
        const r = (0.02 + w.gross * Math.sqrt(kj)) * E;
        g.strokeStyle = w.mond ? `rgba(200,222,255,${0.5 * (1 - kj)})` : `rgba(255,236,170,${0.42 * (1 - kj)})`;
        g.lineWidth = Math.max(1, E * 0.006 * (1 - kj * 0.6));
        g.beginPath();
        g.arc(p.x, p.y, r, 0, TAU);
        g.stroke();
      }
    }
  }

  function zeichneGlimmer() {
    if (!sprites) return;
    const sp = sprites.glimm;
    for (const p of glimmer) {
      const s = Math.sin(p.ph);
      if (s <= 0.1) continue;
      const a = Math.pow(s, 3);
      const q = bild(p.x, p.y);
      const d = sp.width * p.gross;
      g.globalAlpha = a * 0.85;
      g.drawImage(sp, q.x - d / 2, q.y - d / 2, d, d);
    }
    g.globalAlpha = 1;
  }

  // Ein Licht: hell (das jetzige) oder blass (das nächste).
  function zeichneLicht(L, hell, neu) {
    const E = view.E;
    const p = bild(L.x, L.y);
    const t = state.zeit;
    const auf = neu ? clamp(neu, 0, 1) : 1;
    const puls = 1 + 0.1 * Math.sin(t * 5 + L.k * 1.3);
    const sp = L.mond ? sprites.mond : sprites.licht;
    const d = sp.width * puls * (0.6 + 0.4 * auf) * (hell < 1 ? 0.7 : 1);
    g.globalAlpha = hell * auf;
    g.drawImage(sp, p.x - d / 2, p.y - d / 2, d, d);
    const r = E * (L.mond ? 0.022 : 0.015) * (hell < 1 ? 0.8 : 1);
    g.fillStyle = L.mond ? "rgba(236,244,255,1)" : "rgba(255,248,214,1)";
    g.beginPath();
    g.arc(p.x, p.y, r, 0, TAU);
    g.fill();
    if (L.mond) {
      // Ein Mondtropfen funkelt: ein Stern aus vier Strahlen.
      const l = E * 0.07 * (0.85 + 0.15 * Math.sin(t * 3));
      g.strokeStyle = "rgba(230,240,255,0.75)";
      g.lineWidth = Math.max(1, E * 0.004);
      g.beginPath();
      const w = t * 0.4;
      for (let i = 0; i < 2; i += 1) {
        const a = w + i * Math.PI / 2;
        g.moveTo(p.x - Math.cos(a) * l, p.y - Math.sin(a) * l);
        g.lineTo(p.x + Math.cos(a) * l, p.y + Math.sin(a) * l);
      }
      g.stroke();
    }
    if (hell < 1) {
      // Das nächste Licht: ein blasser Ring, damit man es auch sieht.
      g.strokeStyle = L.mond ? "rgba(200,222,255,0.22)" : "rgba(255,226,140,0.2)";
      g.lineWidth = Math.max(1, E * 0.003);
      g.beginPath();
      g.arc(p.x, p.y, K.FANG * E * 0.7, 0, TAU);
      g.stroke();
    } else {
      // Der Fangkreis: so nah muss er heran.
      g.strokeStyle = L.mond ? "rgba(200,222,255,0.4)" : "rgba(255,226,140,0.35)";
      g.lineWidth = Math.max(1, E * 0.004);
      g.setLineDash([E * 0.018, E * 0.022]);
      g.lineDashOffset = -t * E * 0.04;
      g.beginPath();
      g.arc(p.x, p.y, K.FANG * E * (0.96 + 0.04 * Math.sin(t * 4)), 0, TAU);
      g.stroke();
      g.setLineDash([]);
    }
    g.globalAlpha = 1;
  }

  function zeichneLichter() {
    const S = state.S;
    if (!S || (state.endet && state.zeit - state.endet > 0.3)) return;
    const W = S.W;
    const jetzt = kern.lichtBei(W, S.n);
    const danach = kern.lichtBei(W, S.n + 1);
    const neu = (state.zeit - state.lichtSeit) / 0.35;
    zeichneLicht(danach, 0.42, Math.min(1, neu));
    zeichneLicht(jetzt, 1, S.n ? neu : 1);
  }

  // Die Spur: drei Striche übereinander (weiter Schein, Schein, heller Kern),
  // im Mischmodus «lighter». Das hintere Ende wird blasser – tödlich ist sie
  // trotzdem bis ganz hinten.
  function spurStrich(P, von, bis, kopf) {
    const E = view.E;
    const cx = view.cx;
    const cy = view.cy;
    let a = von - P.off;
    g.beginPath();
    g.moveTo(cx + P.x[a] * E, cy + P.y[a] * E);
    for (let i = von + 1; i <= bis; i += 1) {
      a = i - P.off;
      g.lineTo(cx + P.x[a] * E, cy + P.y[a] * E);
    }
    if (kopf) g.lineTo(cx + kopf.x * E, cy + kopf.y * E);
  }

  function zeichneSpur() {
    const S = state.S;
    const P = S.spur;
    const E = view.E;
    const n0 = Math.max(P.tail, P.off);
    const n1 = P.off + P.x.length - 1;
    if (n1 - n0 < 1) return;
    let hell = 1;
    if (state.endet) hell = 1 - 0.55 * clamp((state.zeit - state.endet) / 0.6, 0, 1);
    g.lineCap = "round";
    g.lineJoin = "round";
    const fade = Math.round(0.14 / K.DS);
    const m = Math.min(n1, n0 + fade);
    const kopf = state.endet ? null : { x: S.x, y: S.y };
    const STRICHE = [
      [0.07, GLUEH, 0.08],
      [0.036, GLUEH, 0.2],
      [K.SPUR * 2, GLUEH_HELL, 0.75],
      [0.007, [255, 255, 236], 0.9],
    ];
    // Das blasse Ende, in drei Stufen.
    if (m > n0) {
      for (let st = 0; st < 3; st += 1) {
        const von = n0 + Math.floor(((m - n0) * st) / 3);
        const bis = Math.min(m, n0 + Math.floor(((m - n0) * (st + 1)) / 3) + 1);
        if (bis <= von) continue;
        const k = (st + 1) / 4;
        for (const [w, f, a] of STRICHE) {
          g.lineWidth = Math.max(1, w * E);
          g.strokeStyle = rgb(f, a * k * hell);
          spurStrich(P, von, bis, null);
          g.stroke();
        }
      }
    }
    for (const [w, f, a] of STRICHE) {
      g.lineWidth = Math.max(1, w * E);
      g.strokeStyle = rgb(f, a * hell);
      spurStrich(P, m, n1, kopf);
      g.stroke();
    }
    // Der Lichtpuls: alle 1,5 Sekunden einer, vom Kopf nach hinten.
    if (!state.endet && !ruhig()) {
      const lang = n1 - n0;
      for (let j = 0; j < 2; j += 1) {
        const k = ((state.puls + j * 0.75) % 1.5) / 1.5;
        const weg = Math.round((k * 2.2) / K.DS);
        if (weg > lang) continue;
        const i = n1 - weg - P.off;
        const q = bild(P.x[i], P.y[i]);
        const d = sprites.klein.width * 1.3;
        g.globalAlpha = 0.7 * (1 - k);
        g.drawImage(sprites.klein, q.x - d / 2, q.y - d / 2, d, d);
      }
      g.globalAlpha = 1;
    }
  }

  // Was ein Mondtropfen abgebrannt hat, verglimmt rot.
  function zeichneGlut() {
    const E = view.E;
    for (const gl of state.glut) {
      const k = clamp((state.zeit - gl.t0) / 0.9, 0, 1);
      const pts = gl.pts;
      if (pts.length < 4) continue;
      g.lineCap = "round";
      g.lineJoin = "round";
      g.beginPath();
      g.moveTo(view.cx + pts[0] * E, view.cy + pts[1] * E);
      for (let i = 2; i < pts.length; i += 2) g.lineTo(view.cx + pts[i] * E, view.cy + pts[i + 1] * E);
      g.lineWidth = Math.max(1, E * 0.04);
      g.strokeStyle = rgb(GLUT, 0.18 * (1 - k));
      g.stroke();
      g.lineWidth = Math.max(1, E * K.SPUR * 2 * (1 - k));
      g.strokeStyle = rgb([255, 200, 120], 0.7 * (1 - k) * (1 - k));
      g.stroke();
    }
  }

  function zeichneFunken() {
    const E = view.E;
    for (const f of state.funken) {
      const k = (state.zeit - f.t0) / f.leben;
      if (k < 0 || k > 1) continue;
      const p = bild(f.x, f.y);
      const sp = f.art === 1 ? sprites.glut : sprites.klein;
      const d = sp.width * (f.art === 3 ? 0.9 : 0.6) * (1 - k * 0.5);
      g.globalAlpha = (1 - k) * (f.art === 2 ? 0.9 : 0.75);
      g.drawImage(f.art === 2 ? sprites.mond : sp, p.x - d / 2, p.y - d / 2, d, d);
      g.fillStyle = f.art === 2 ? "#eef4ff" : f.art === 1 ? "#ffd2a0" : "#f4ffc8";
      g.fillRect(p.x - E * 0.003, p.y - E * 0.003, E * 0.006, E * 0.006);
    }
    g.globalAlpha = 1;
  }

  // Der Glühwurm: Flügel, Leib, Kopf, Fühler – und der leuchtende Hinterleib.
  function zeichneWurm(x, y, kurs, hell, mass = 1) {
    const E = view.E * 1.4 * mass;
    const p = bild(x, y);
    const c = Math.cos(kurs);
    const s = Math.sin(kurs);
    const bx = p.x - c * E * 0.016;
    const by = p.y - s * E * 0.016;
    g.globalCompositeOperation = "lighter";
    const sp = sprites.wurm;
    const d = sp.width * mass * (0.92 + 0.08 * Math.sin(state.zeit * 8)) * (0.35 + 0.65 * hell);
    g.globalAlpha = 0.95 * hell;
    g.drawImage(sp, bx - d / 2, by - d / 2, d, d);
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    g.save();
    g.translate(p.x, p.y);
    g.rotate(kurs);
    const schlag = Math.abs(Math.sin(state.schlag));
    g.fillStyle = "rgba(205,222,255,0.3)";
    g.strokeStyle = "rgba(225,236,255,0.35)";
    g.lineWidth = Math.max(0.6, E * 0.0018);
    for (const seite of [-1, 1]) {
      g.beginPath();
      g.ellipse(-E * 0.002, seite * E * (0.008 + 0.009 * schlag), E * 0.02, E * (0.004 + 0.006 * schlag), seite * (0.35 + 0.25 * schlag), 0, TAU);
      g.fill();
      g.stroke();
    }
    // Der Leib, dunkel, mit Deckflügeln.
    g.fillStyle = "#2b2418";
    g.beginPath();
    g.ellipse(E * 0.004, 0, E * 0.015, E * 0.0075, 0, 0, TAU);
    g.fill();
    g.fillStyle = "#4a3b26";
    g.beginPath();
    g.ellipse(E * 0.019, 0, E * 0.0055, E * 0.005, 0, 0, TAU);
    g.fill();
    g.strokeStyle = "rgba(90,74,50,0.9)";
    g.lineWidth = Math.max(0.6, E * 0.0016);
    g.beginPath();
    g.moveTo(E * 0.022, -E * 0.002);
    g.quadraticCurveTo(E * 0.03, -E * 0.006, E * 0.034, -E * 0.01);
    g.moveTo(E * 0.022, E * 0.002);
    g.quadraticCurveTo(E * 0.03, E * 0.006, E * 0.034, E * 0.01);
    g.stroke();
    // Der Hinterleib leuchtet.
    const lg = g.createRadialGradient(-E * 0.014, 0, 0, -E * 0.014, 0, E * 0.012);
    lg.addColorStop(0, hell > 0.5 ? "#fbffd8" : "#8a9460");
    lg.addColorStop(1, hell > 0.5 ? "#c4f25a" : "#4a5232");
    g.fillStyle = lg;
    g.beginPath();
    g.ellipse(-E * 0.013, 0, E * 0.012, E * 0.0085, 0, 0, TAU);
    g.fill();
    g.restore();
  }

  function zeichneGeister() {
    if (!gegner || state.phase === "bereit") return [];
    const orte = window.LernappGeist?.orte?.(gegner) || [];
    if (!orte.length) return [];
    const E = view.E;
    const ms = state.S.uhr * 1000;
    const namen = [];
    g.lineCap = "round";
    g.lineJoin = "round";
    orte.forEach((o) => {
      if (o.ziel) return;
      const c = Math.round(o.c) || 0;
      const p = bild(o.a / ORT, o.b / ORT);
      const blass = o.blass * (c & 4 ? 0.4 : 1);
      // Ein kurzer Schweif: wo er eben war.
      if (o.lauf?.ort) {
        g.beginPath();
        g.moveTo(p.x, p.y);
        for (let k = 1; k <= 8; k += 1) {
          const q = o.lauf.ort(Math.max(0, ms - k * 45));
          g.lineTo(view.cx + (q.a / ORT) * E, view.cy + (q.b / ORT) * E);
        }
        g.strokeStyle = o.farbe;
        g.globalAlpha = 0.35 * blass;
        g.lineWidth = Math.max(1, E * 0.012);
        g.stroke();
      }
      g.globalAlpha = 0.5 * blass;
      const d = sprites.klein.width * 1.6;
      g.drawImage(sprites.klein, p.x - d / 2, p.y - d / 2, d, d);
      g.globalAlpha = 0.85 * blass;
      g.fillStyle = o.farbe;
      g.beginPath();
      g.arc(p.x, p.y, E * 0.014, 0, TAU);
      g.fill();
      g.globalAlpha = 1;
      namen.push({ ...o, sx: p.x / view.dpr, sy: (p.y - E * 0.05) / view.dpr });
    });
    return namen;
  }

  // Wo er erlosch: ein kurzer Blitz.
  function zeichneAus() {
    const a = state.aus;
    if (!a) return;
    const k = (state.zeit - a.t0) / 0.5;
    if (k < 0 || k > 1) return;
    const p = bild(a.x, a.y);
    const d = sprites.blitz.width * (0.4 + 0.8 * k);
    g.globalAlpha = (1 - k) * 0.9;
    g.drawImage(sprites.blitz, p.x - d / 2, p.y - d / 2, d, d);
    g.globalAlpha = 1;
  }

  function zeichnen() {
    if (!g || !state.S) return;
    if (!hintergrund) hintergrund = hintergrundMalen();
    if (!sprites) sprites = spritesMalen();
    const S = state.S;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalCompositeOperation = "source-over";
    g.globalAlpha = 1;
    g.drawImage(hintergrund, 0, 0);
    zeichneGlitzer();
    zeichneWellen();
    g.globalCompositeOperation = "lighter";
    zeichneGlimmer();
    zeichneLichter();
    zeichneGlut();
    zeichneSpur();
    const namen = zeichneGeister();
    zeichneFunken();
    zeichneAus();
    g.globalCompositeOperation = "source-over";
    // Er schwebt vor dem Start leise auf der Stelle; nach dem Erlöschen sinkt
    // er dunkel.
    let hell = 1;
    let mass = 1;
    if (state.endet) {
      const k = clamp((state.zeit - state.endet) / 0.8, 0, 1);
      hell = 1 - k * 0.85;
      mass = 1 - k * 0.25;
    }
    const schwebt = state.phase === "bereit" ? Math.sin(state.zeit * 2.2) * 0.004 : 0;
    zeichneWurm(S.x, S.y + schwebt, S.kurs, hell, mass);
    zeichneNebel();
    if (namen.length) {
      g.save();
      g.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      window.LernappGeist.namen(g, namen, { breit: view.cssW, hoch: view.cssH });
      g.restore();
    }
  }

  // ---------------------------------------------------------------------------
  // Zuschauen
  // ---------------------------------------------------------------------------
  // Ein aufgezeichneter Flug über denselben Weiher: Der Zufall hält die Saat
  // (geist.js, zuschauer), startRun baut damit dieselben Lichter, und der
  // Glühwurm fliegt Bild für Bild dort, wo er war – die Spur entsteht aus
  // seinen Orten neu.
  function zuschauenStarten() {
    if (!zuschauer?.lauf) return;
    startRun();
    state.phase = "zuschauen";
    shell.setPhase("play");
    zuschauer.los();
    kulissenAn();
  }

  function zuschauenTakt() {
    const s = zuschauer.stand();
    if (!s) return;
    // Die allererste Probe ist leer (geist.js schreibt sie vor dem ersten
    // Ort): Bis die zweite da ist, steht er am Start.
    if (state.endet || s.t < 2 * PROBE_MS) { zuschauer.weiter(); return; }
    const S = state.S;
    const c = Math.round(s.c) || 0;
    const tail = S.spur.tail;
    kern.folge(S, s.a / ORT, s.b / ORT, s.t / 1000, c >> 3);
    S.dir = c & 1 ? -1 : c & 2 ? 1 : 0;
    ereignisse(S, tail);
    // Hier erlosch er (c, Bit 4): Die Tafel kommt danach (geist.js).
    if (c & 4) {
      S.grund = Math.hypot(S.x, S.y) > K.RAND - 0.02 ? "ufer" : "spur";
      erloeschen(true);
    }
    zuschauer.weiter();
    if (!state.endet && zuschauer.fertig?.()) kulissenAus();
  }

  // ---------------------------------------------------------------------------
  // Links und rechts
  // ---------------------------------------------------------------------------
  // Die Runde beginnt mit dem ersten Druck – oder im Live-Modus zum
  // gemeinsamen Start (game-shell.js, live.los).
  function losGehts() {
    if (state.phase !== "bereit") return;
    state.phase = "spiel";
    state.rest = 0;
    shell.setPhase("play");
    gegner?.los();
    kulissenAn();
    ton("gluehwurm.start", { laut: 0.45 }, 0);
    kids()?.vibrate?.(8);
  }

  function lenkeNeu() {
    state.lenkung = finger.length ? finger[finger.length - 1].r : 0;
  }

  // Ein Finger (oder eine Taste) kommt: Er lenkt, bis er geht. Der erste
  // startet die Runde.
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
    lenkeNeu();
  }

  function alleWeg() {
    finger.length = 0;
    lenkeNeu();
  }

  // Für die Prüfskripte und die Vorführung: lenken wie mit einem Finger –
  // -1 links, 1 rechts, 0 loslassen.
  function lenke(r) {
    finger.length = 0;
    if (r) finger.push({ id: "auto", r: Math.sign(r) });
    lenkeNeu();
    if (r && !shell.live) losGehts();
  }

  // ---------------------------------------------------------------------------
  // Ablauf
  // ---------------------------------------------------------------------------
  function startRun() {
    clearStep();
    stopLoop();
    kulissenAus();
    shell.closeOverlay();
    zufall.neu();
    shell.setPhase("intro");
    state.S = kern.neuerLauf(kern.neueWelt(() => zufall.zahl()));
    state.phase = "bereit";
    state.punkte = 0;
    state.grund = "";
    state.endet = 0;
    state.dauer = 0;
    state.zeit = 0;
    state.rest = 0;
    state.pilotDir = 0;
    state.neuling = !(Number(store.read()?.runs) >= 3);
    state.hinweis = 0;
    state.hinweisBild = -1;
    state.schlag = 0;
    state.lichtSeit = -1;
    state.funken = [];
    state.wellen = [];
    state.glut = [];
    state.puls = 0;
    state.aus = null;
    alleWeg();
    shell.setCount(0);
    gegner?.runde();

    shell.clear();
    const prompt = shell.el("p", "cm-prompt glw-prompt", "Halte links oder rechts: Der Glühwurm fliegt einen Bogen. Sammle die Lichter – jedes macht deine Leuchtspur länger, jeder fünfte (ein Mondtropfen) brennt sie kürzer. Flieg nicht in die eigene Spur und nicht ins Schilf.");
    shell.play.append(prompt, buildPlatz());
    view.cssW = 0;
    view.cssH = 0;
    messen();

    last = performance.now();
    frame = window.requestAnimationFrame(loop);
  }

  function zaehleHoch(ziel) {
    const zahl = host.querySelector(".cm-result-score");
    if (!zahl) return;
    if (ruhig() || ziel <= 1) { zahl.textContent = String(ziel); return; }
    const dauer = Math.min(900, 200 + ziel * 12);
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
    spur: "In die eigene Spur geflogen",
    ufer: "Ins Schilf geflogen",
    zeit: "",
  };
  function finish() {
    if (state.phase === "zuschauen") return;
    clearStep();
    stopLoop();
    kulissenAus();
    if (state.phase === "ende") return;
    // Im Live-Modus endet die Runde auch, wenn die Zeit des Abends um ist.
    if (!state.grund) state.grund = "zeit";
    state.phase = "ende";
    alleWeg();
    const punkte = state.punkte;
    const geist = gegner?.ende(punkte) || null;
    store.update((old) => ({
      runs: (Number(old.runs) || 0) + 1,
      scores: [...(old.scores || []), punkte].sort((x, y) => y - x).slice(0, TOP_COUNT),
    }));
    const sekunden = `${Math.round(state.dauer || state.S.uhr)} Sekunden`;
    shell.showResult({
      label: "Deine Lichter",
      points: punkte,
      detail: [GRUND_TEXT[state.grund] || "", sekunden].filter(Boolean).join(" · "),
      geist,
    });
    zaehleHoch(punkte);
  }

  // ---------------------------------------------------------------------------
  // Start
  // ---------------------------------------------------------------------------
  shell = shellApi.mount({
    host,
    title: "Glühwurm",
    area: "geschwindigkeit",
    accent: "#C4F25A",
    accentDark: "#5f8a1e",
    clock: false,
    onRestart: () => (zuschauer ? zuschauenStarten() : startRun()),
    live: { los: losGehts, stopp: () => finish(), zuschauen: (quelle) => { zuschauer = quelle; zuschauenStarten(); }, halten: true },
  });
  zuschauer = window.LernappGeist?.zuschauer?.({
    host, spiel: "glowWorm", fassung: "g1", zufall, einheit: "Lichter", nochmal: zuschauenStarten,
  }) || null;
  if (!zuschauer) {
    gegner = window.LernappGeist?.fuer?.({ spiel: "glowWorm", host, art: "tempo", fassung: "g1", alle: true, zufall, uhr: () => (state.S ? state.S.uhr * 1000 : 0) }) || null;
  }

  startRun();
  zuschauer?.laden.then((da) => { if (da) zuschauenStarten(); });

  // Die linke Hälfte des Bildes lenkt nach links, die rechte nach rechts –
  // jeder Finger für sich (pointerdown je Zeiger). Ein Finger bleibt auf
  // seiner Seite, bis er geht. Nur Knöpfe bleiben Knöpfe.
  host.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button, a, input")) return;
    const rahmen = (feld || host).getBoundingClientRect();
    fingerAuf(event.pointerId, event.clientX < rahmen.left + rahmen.width / 2 ? -1 : 1);
  });
  window.addEventListener("pointerup", (event) => fingerWeg(event.pointerId));
  window.addEventListener("pointercancel", (event) => fingerWeg(event.pointerId));
  // Wer das Fenster verlässt, nimmt auch die Finger vom Bild.
  window.addEventListener("blur", alleWeg);

  // Pfeil links oder A, Pfeil rechts oder D. Leertaste und Enter starten nur.
  // Steht der Fokus auf einem Knopf, gilt die Taste dem Knopf.
  const seiteDerTaste = (event) => {
    if (event.key === "ArrowLeft" || event.code === "KeyA") return -1;
    if (event.key === "ArrowRight" || event.code === "KeyD") return 1;
    return 0;
  };
  document.addEventListener("keydown", (event) => {
    const r = seiteDerTaste(event);
    const start = event.key === " " || event.key === "Enter";
    if (!r && !start) return;
    if (document.activeElement?.tagName === "BUTTON") return;
    event.preventDefault();
    if (event.repeat) return;
    if (r) fingerAuf(r < 0 ? "taste-l" : "taste-r", r);
    else if (!shell.live) losGehts();
  });
  document.addEventListener("keyup", (event) => {
    const r = seiteDerTaste(event);
    if (r) fingerWeg(r < 0 ? "taste-l" : "taste-r");
  });

  window.addEventListener("resize", messen);
  window.addEventListener("orientationchange", messen);
  window.addEventListener("pagehide", () => { clearStep(); stopLoop(); kulissenAus(); });

  // Die Lichter als Text: je Licht der Ort (Hundertstel) und ob es ein
  // Mondtropfen ist – für die Prüfung «dieselbe Welt».
  function kursText(n = 40) {
    const W = state.S.W;
    const raus = [];
    for (let k = 0; k < n; k += 1) {
      const L = kern.lichtBei(W, k);
      raus.push(`${Math.round(L.x * 100)},${Math.round(L.y * 100)}${L.mond ? "m" : ""}`);
    }
    return raus.join(" ");
  }

  // Für die Prüfskripte und die Vorführung.
  window.LernappGluehwurm = {
    K, kern, state, view, takt, zeichnen, losGehts, lenke, kursText, bild,
    // Der eingebaute Pilot fliegt (true) oder die Finger (false).
    autopilot(an) { state.autopilot = Boolean(an); },
    halte: (saat) => zufall.halte?.(saat),
  };
})();
